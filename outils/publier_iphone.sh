#!/bin/sh
# TakoTakt DS : publier l'app iPhone sur GitHub, d'où elle se met à jour
# (SETUP › SCREEN : SEARCH, puis INSTALL ; jusqu'à la 1264 : Réglages › Écran, Chercher, Installer).
#
#   EQUIPE=<équipe Apple> outils/publier_iphone.sh [--essai]
#
# La version est le nombre de commits de HEAD : elle monte avec main. L'app
# est compilée en Release, signée par l'équipe avec son profil de
# développement (elle ne s'installe que sur les appareils de ce profil), mise
# dans une IPA à côté du manifeste d'iOS, puis publiée dans la release
# « iphone-N » du dépôt (Info.plist : TakoDepot), sur le commit de HEAD. HEAD
# doit être propre et déjà sur GitHub. --essai prépare tout dans
# build/publier/ sans rien publier.
#
# L'IPA laisse lire ce que dit son profil : le nom de l'équipe et les
# identifiants de ses appareils. Voir LISEZMOI.md, « Mettre l'app à jour ».
set -e
cd "$(dirname "$0")/.."

essai=0
[ "$1" = "--essai" ] && essai=1
if [ -z "$EQUIPE" ]; then
    echo "Donner l'équipe Apple qui signe l'app : EQUIPE=XXXXXXXXXX $0" >&2
    exit 1
fi
depot=$(plutil -extract TakoDepot raw ios/Info.plist)
version=$(git rev-list --count HEAD)
commit=$(git rev-parse HEAD)
etiquette="iphone-$version"
sortie=build/publier

if [ $essai = 0 ]; then
    if ! git diff --quiet || ! git diff --cached --quiet; then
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
if ! xcodebuild -project ios/TakoTaktDS.xcodeproj -scheme TakoTaktDS -configuration Release \
        -destination 'generic/platform=iOS' -derivedDataPath build/ios-publier \
        DEVELOPMENT_TEAM="$EQUIPE" CODE_SIGN_STYLE=Automatic \
        TAKO_VERSION="$version" CURRENT_PROJECT_VERSION="$version" \
        build > "$sortie/xcodebuild.log" 2>&1; then
    tail -20 "$sortie/xcodebuild.log" >&2
    echo "La compilation a échoué : $sortie/xcodebuild.log" >&2
    exit 1
fi
app=build/ios-publier/Build/Products/Release-iphoneos/TakoTaktDS.app
if ! codesign --verify --deep --strict "$app"; then
    echo "L'app n'est pas signée." >&2
    exit 1
fi
if [ "$(plutil -extract TakoVersion raw "$app/Info.plist")" != "$version" ]; then
    echo "L'app ne porte pas la version $version (Info.plist : TakoVersion)." >&2
    exit 1
fi
cp -R "$app" "$sortie/Payload/"
(cd "$sortie" && zip -qry TakoTaktDS.ipa Payload)
rm -rf "$sortie/Payload"

# Le manifeste : où iOS prend l'IPA, et ce qu'il installe.
identifiant=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
courte=$(plutil -extract CFBundleShortVersionString raw "$app/Info.plist")
cat > "$sortie/manifest.plist" <<FIN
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
					<string>https://github.com/$depot/releases/download/$etiquette/TakoTaktDS.ipa</string>
				</dict>
			</array>
			<key>metadata</key>
			<dict>
				<key>bundle-identifier</key>
				<string>$identifiant</string>
				<key>bundle-version</key>
				<string>$courte</string>
				<key>kind</key>
				<string>software</string>
				<key>title</key>
				<string>TakoTakt DS</string>
			</dict>
		</dict>
	</array>
</dict>
</plist>
FIN
plutil -lint -s "$sortie/manifest.plist"

if [ $essai = 1 ]; then
    echo "Version $version prête dans $sortie/ : TakoTaktDS.ipa et manifest.plist (rien de publié)."
    exit 0
fi
gh release create "$etiquette" -R "$depot" --target "$commit" --title "App iPhone, version $version" \
    --notes "$(git log -1 --format=%s HEAD)

Sur l'iPhone : SETUP › SCREEN, SEARCH, puis INSTALL (depuis une version jusqu'à 1264 : Réglages › Écran, Chercher, Installer). Sur un appareil du profil de l'équipe seulement, en mode développeur." \
    "$sortie/TakoTaktDS.ipa" "$sortie/manifest.plist"
echo "Version $version publiée : https://github.com/$depot/releases/tag/$etiquette"
