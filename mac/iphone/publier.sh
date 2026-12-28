#!/bin/sh
# L'Atelier sur iPhone et iPad : publier l'app sur GitHub, d'où elle se met à jour (appui long sur son icône, « Update »).
#
#   EQUIPE=<équipe Apple> mac/iphone/publier.sh [--essai]
#
# La version est le nombre de commits de HEAD : elle monte avec le dépôt. L'app est compilée en Release (le moteur, la page
# et la démo refaits), signée par l'équipe avec son profil de développement (elle ne s'installe que sur les appareils de ce
# profil), mise dans une IPA à côté du manifeste d'iOS, puis publiée dans la release « atelier-iphone-N » du dépôt
# (Info.plist : AtelierDepot), sur le commit de HEAD. HEAD doit être propre et déjà sur GitHub. --essai prépare tout dans
# mac/build/iphone/publier/ sans rien publier.
#
# Une IPA est un paquet et publier est public : seulement à la demande de l'utilisateur, « --essai » compris. L'IPA laisse
# lire ce que dit son profil : le nom de l'équipe et les identifiants de ses appareils. Voir LISEZMOI.md, « Mettre à jour ».
#
# FILS : les compilations à la fois (2).
#
# « --manifeste <dépôt> <étiquette> <identifiant> <version courte> » n'écrit que le manifeste, sur la sortie : les essais
# (iphone.sh --essais) vérifient que l'app le reconnaît.
set -e
cd "$(dirname "$0")"

# Le manifeste : où iOS prend l'IPA, et ce qu'il installe.
manifeste() {
    cat <<FIN
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>items</key>
	<array>
		<dict>
			<key>assets</key>
			<array>
				<dict>
					<key>kind</key>
					<string>software-package</string>
					<key>url</key>
					<string>https://github.com/$1/releases/download/$2/Atelier.ipa</string>
				</dict>
			</array>
			<key>metadata</key>
			<dict>
				<key>bundle-identifier</key>
				<string>$3</string>
				<key>bundle-version</key>
				<string>$4</string>
				<key>kind</key>
				<string>software</string>
				<key>title</key>
				<string>Atelier</string>
			</dict>
		</dict>
	</array>
</dict>
</plist>
FIN
}

essai=0
case "$1" in
--manifeste)
    manifeste "$2" "$3" "$4" "$5"
    exit 0
    ;;
--essai) essai=1 ;;
"") ;;
*)
    echo "Usage : EQUIPE=<équipe Apple> $0 [--essai]" >&2
    exit 1
    ;;
esac
if [ -z "$EQUIPE" ]; then
    echo "Donner l'équipe Apple qui signe l'app : EQUIPE=XXXXXXXXXX $0" >&2
    exit 1
fi

FILS=${FILS:-2}
depot=$(plutil -extract AtelierDepot raw Info.plist)
version=$(git rev-list --count HEAD)
commit=$(git rev-parse HEAD)
etiquette="atelier-iphone-$version"
sortie=../build/iphone/publier
derives=../build/iphone/publier-xcode

if [ $essai = 0 ]; then
    if [ -n "$(git status --porcelain)" ]; then
        echo "Des changements ne sont pas committés : la version ne dirait pas ce qu'elle contient." >&2
        exit 1
    fi
    git fetch -q origin
    if [ -z "$(git branch -r --contains HEAD)" ]; then
        echo "HEAD n'est pas sur GitHub : le pousser d'abord." >&2
        exit 1
    fi
    if gh release view "$etiquette" -R "$depot" >/dev/null 2>&1; then
        echo "La version $version est déjà publiée ($etiquette)." >&2
        exit 1
    fi
fi

rm -rf "$sortie"
mkdir -p "$sortie/Payload"
echo "Compilation de la version $version…"
# Le moteur de l'iPhone, la page et la démo, à neuf : Xcode ne les refait pas.
./iphone.sh --preparer iphoneos > "$sortie/preparer.log" 2>&1 || {
    tail -20 "$sortie/preparer.log" >&2
    echo "La préparation a échoué : mac/build/iphone/publier/preparer.log" >&2
    exit 1
}
# L'app d'avant s'en va : si seule la page a changé depuis, Xcode pourrait garder sa signature.
rm -rf "$derives/Build/Products/Release-iphoneos/Atelier.app"
# Xcode demande à Apple le profil qui manque, au nom de cette équipe.
if ! xcodebuild -project Atelier.xcodeproj -scheme Atelier -configuration Release \
        -destination 'generic/platform=iOS' -derivedDataPath "$derives" -jobs "$FILS" \
        -allowProvisioningUpdates DEVELOPMENT_TEAM="$EQUIPE" CODE_SIGN_STYLE=Automatic \
        ATELIER_VERSION="$version" CURRENT_PROJECT_VERSION="$version" \
        build > "$sortie/xcodebuild.log" 2>&1; then
    grep -E 'error:|Undefined symbols|ld: ' -A4 "$sortie/xcodebuild.log" | head -60 >&2
    echo "La compilation a échoué : mac/build/iphone/publier/xcodebuild.log" >&2
    exit 1
fi
app=$derives/Build/Products/Release-iphoneos/Atelier.app
if ! codesign --verify --deep --strict "$app"; then
    echo "L'app n'est pas signée." >&2
    exit 1
fi
if [ "$(plutil -extract AtelierVersion raw "$app/Info.plist")" != "$version" ]; then
    echo "L'app ne porte pas la version $version (Info.plist : AtelierVersion)." >&2
    exit 1
fi
cp -R "$app" "$sortie/Payload/"
(cd "$sortie" && zip -qry Atelier.ipa Payload)
rm -rf "$sortie/Payload"

identifiant=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
courte=$(plutil -extract CFBundleShortVersionString raw "$app/Info.plist")
manifeste "$depot" "$etiquette" "$identifiant" "$courte" > "$sortie/manifest.plist"
plutil -lint -s "$sortie/manifest.plist"

if [ $essai = 1 ]; then
    echo "Version $version prête dans mac/build/iphone/publier/ : Atelier.ipa et manifest.plist (rien de publié)."
    exit 0
fi
# « --latest=false » : la dernière release du dépôt reste celle de la DS.
gh release create "$etiquette" -R "$depot" --target "$commit" --latest=false --title "Atelier iPhone, version $version" \
    --notes "$(git log -1 --format=%s HEAD)

Sur l'iPhone ou l'iPad : appui long sur l'icône de l'app, « Update », « Check », puis « Install ». Sur un appareil du profil de l'équipe seulement, en mode développeur." \
    "$sortie/Atelier.ipa" "$sortie/manifest.plist"
echo "Version $version publiée : https://github.com/$depot/releases/tag/$etiquette"
