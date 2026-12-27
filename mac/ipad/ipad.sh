#!/bin/sh
# TakoTakt Aquarium : signer l'app de l'iPad, et l'y mettre.
#
#   EQUIPE=<équipe Apple> mac/ipad/ipad.sh --signer [profil.mobileprovision]   mac/build/ipad/signee/Aquarium.app
#   mac/ipad/ipad.sh --installer        la met sur l'iPad branché en USB (IPAD=<son identifiant> s'il y en a plusieurs)
#   mac/ipad/ipad.sh --journal [s]      ce que l'app écrit au journal de l'iPad, pendant s secondes (10)
#
# Il faut un profil de l'équipe qui porte cet iPad (son identifiant enregistré chez Apple), et le certificat de ce profil
# dans le trousseau. Sans profil donné, le plus récent de ceux de Xcode et des Téléchargements qui va à l'app et à l'iPad
# branché. Rien de tout cela ne sert à la page : dans Safari, elle marche sans app (Réglages › iPad, dans l'Atelier).
set -e
cd "$(dirname "$0")"

IDENTIFIANT=com.takotakt.aquarium
sortie=../build/ipad
app=$sortie/signee/Aquarium.app

installeur() {
    mkdir -p "$sortie"
    cc -O1 -Wall -o "$sortie/installer" ../../outils/ipad_installer.c -framework CoreFoundation
}
case "$1" in
--installer)
    [ -d "$app" ] || { echo "Pas d'app signée : EQUIPE=XXXXXXXXXX $0 --signer d'abord." >&2; exit 1; }
    installeur
    # shellcheck disable=SC2086
    exec "$sortie/installer" "$app" $IPAD
    ;;
--journal)
    installeur
    # shellcheck disable=SC2086
    "$sortie/installer" --journal "${2:-10}" $IPAD | grep --line-buffered -i aquarium || true
    exit 0
    ;;
--signer) ;;
*)
    echo "Usage : $0 --signer [profil.mobileprovision] | --installer | --journal [secondes]" >&2
    exit 1
    ;;
esac

[ -n "$EQUIPE" ] || { echo "Donner l'équipe Apple qui signe : EQUIPE=XXXXXXXXXX $0 --signer" >&2; exit 1; }
travail=$(mktemp -d)
trap 'rm -rf "$travail"' EXIT

# Ce que dit un profil, et s'il va à cette app, à cet iPad, aujourd'hui.
convient() {
    security cms -D -i "$1" > "$travail/profil.plist" 2> /dev/null || return 1
    dit() { plutil -extract "$1" raw "$travail/profil.plist" 2> /dev/null; }
    [ "$(dit TeamIdentifier.0)" = "$EQUIPE" ] || return 1
    p_app=$(dit Entitlements.application-identifier)
    [ "$p_app" = "$EQUIPE.$IDENTIFIANT" ] || [ "$p_app" = "$EQUIPE.*" ] || return 1
    p_fin=$(dit ExpirationDate)
    [ "$p_fin" \> "$(date -u +%Y-%m-%dT%H:%M:%SZ)" ] || return 1
    plutil -extract ProvisionedDevices xml1 -o "$travail/appareils.plist" "$travail/profil.plist" 2> /dev/null || return 1
    [ -z "$IPAD" ] || grep -qi ">$IPAD<" "$travail/appareils.plist" || return 1
    p_debut=$(dit CreationDate)
}
# L'iPad branché, si on ne l'a pas nommé.
[ -n "$IPAD" ] || IPAD=$(ioreg -p IOUSB -l -w 0 | awk -F'"' '/"USB Serial Number"|"kUSBSerialNumberString"/ { print $4 }' | grep -E '^[0-9a-f]{40}$' | head -1)

profil=$2
if [ -n "$profil" ]; then
    convient "$profil" || { echo "Ce profil ne va pas : il en faut un de l'équipe $EQUIPE, pour $IDENTIFIANT ou toutes ses apps, encore valable, qui porte l'iPad ${IPAD:-branché}." >&2; exit 1; }
else
    meilleur=
    for f in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"/*.mobileprovision \
        "$HOME/Library/MobileDevice/Provisioning Profiles"/*.mobileprovision "$HOME/Downloads"/*.mobileprovision; do
        [ -f "$f" ] && convient "$f" || continue
        if [ -z "$meilleur" ] || [ "$p_debut" \> "$meilleur" ]; then
            meilleur=$p_debut
            profil=$f
        fi
    done
    [ -n "$profil" ] || { echo "Aucun profil de l'équipe $EQUIPE ne porte cet iPad${IPAD:+ ($IPAD)}. L'enregistrer sur developer.apple.com (Devices), refaire un profil de développement qui le porte, puis relancer." >&2; exit 1; }
    convient "$profil"
fi
echo "Profil valable jusqu'au $p_fin"

# Le certificat de ce profil qui est dans le trousseau.
identite=
n=0
connues=$(security find-identity -v -p codesigning)
while plutil -extract "DeveloperCertificates.$n" raw -o "$travail/cert.b64" "$travail/profil.plist" 2> /dev/null; do
    empreinte=$(base64 -d < "$travail/cert.b64" | shasum -a 1 | cut -c1-40 | tr a-f A-F)
    if echo "$connues" | grep -q "$empreinte"; then
        identite=$empreinte
        break
    fi
    n=$((n + 1))
done
[ -n "$identite" ] || { echo "Aucun certificat de ce profil n'est dans le trousseau." >&2; exit 1; }

make tout
rm -rf "$sortie/signee"
mkdir -p "$sortie/signee"
cp -R "$sortie/Aquarium.app" "$app"
cp "$profil" "$app/embedded.mobileprovision"
cat > "$travail/droits.plist" << FIN2
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>application-identifier</key><string>$EQUIPE.$IDENTIFIANT</string>
<key>com.apple.developer.team-identifier</key><string>$EQUIPE</string>
<key>get-task-allow</key><true/>
</dict></plist>
FIN2
codesign -f -s "$identite" --entitlements "$travail/droits.plist" "$app"
codesign --verify --strict "$app"
echo "Signée : $app. L'installer, iPad branché et déverrouillé : $0 --installer"
