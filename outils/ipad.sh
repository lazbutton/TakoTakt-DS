#!/bin/sh
# TakoTakt DS : l'app du premier iPad mini (iOS 9), la signer et l'installer.
#
#   outils/ipad.sh                  compile build/ipad/TakoTaktDS.ipa (make -C ipad), sans signature d'équipe
#   EQUIPE=<équipe Apple> outils/ipad.sh --signer [profil.mobileprovision]
#                                   la signe : build/ipad/TakoTaktDS-signee.ipa
#   outils/ipad.sh --installer      met l'app signée sur l'iPad branché en USB (IPAD=<son identifiant> s'il
#                                   y en a plusieurs), par la bibliothèque de macOS : outils/ipad_installer.c
#   outils/ipad.sh --journal [s]    le journal de l'iPad pendant s secondes (10) : pourquoi l'app ne
#                                   s'ouvre pas (« Illegal instruction », « Symbol not found »)
#
# Xcode ne sait plus rien d'iOS 9 : ni compiler pour lui, ni installer sur
# lui. L'app se compile donc à part (ipad/Makefile) et se signe ici, à la
# main : il faut un profil de l'équipe qui porte l'iPad (son identifiant
# enregistré chez Apple) et le certificat de ce profil dans le trousseau.
# Sans profil donné, le script prend le plus récent de ceux de Xcode qui va à
# l'app : le sien (IDENTIFIANT, celui de l'app iPhone par défaut : Xcode tient
# déjà son profil), ou un profil pour toutes les apps de l'équipe. IPAD=<son
# identifiant> : n'accepte qu'un profil qui le porte.
#
# L'IPA signée laisse lire ce que dit son profil : le nom de l'équipe et les
# identifiants de ses appareils. Voir LISEZMOI.md, « Sur l'iPad mini ».
set -e
cd "$(dirname "$0")/.."

IDENTIFIANT=${IDENTIFIANT:-com.takotakt.ds}
sortie=build/ipad
action=${1:-compiler}

case "$action" in
compiler)
    make -C ipad -j2 IDENTIFIANT="$IDENTIFIANT"
    echo "L'app est dans $sortie/TakoTaktDS.ipa, sans signature d'équipe."
    exit 0
    ;;
--installer)
    mkdir -p "$sortie"
    app=$sortie/signee/Payload/TakoTaktDS.app
    if [ ! -d "$app" ]; then
        echo "Pas d'app signée : EQUIPE=XXXXXXXXXX $0 --signer d'abord." >&2
        exit 1
    fi
    # Par la bibliothèque de macOS qui parle encore à iOS 9 (outils/ipad_installer.c).
    cc -O1 -Wall -o "$sortie/installer" outils/ipad_installer.c -framework CoreFoundation
    "$sortie/installer" "$app" $IPAD
    exit $?
    ;;
--journal)
    mkdir -p "$sortie"
    cc -O1 -Wall -o "$sortie/installer" outils/ipad_installer.c -framework CoreFoundation
    "$sortie/installer" --journal "${2:-10}" $IPAD
    exit $?
    ;;
--signer) ;;
*)
    echo "Usage : $0 [--signer [profil.mobileprovision] | --installer | --journal [secondes]]" >&2
    exit 1
    ;;
esac

if [ -z "$EQUIPE" ]; then
    echo "Donner l'équipe Apple qui signe l'app : EQUIPE=XXXXXXXXXX $0 --signer" >&2
    exit 1
fi
travail=$(mktemp -d)
trap 'rm -rf "$travail"' EXIT

# Ce que dit un profil : son équipe, l'app à laquelle il va, sa fin.
lire() {
    security cms -D -i "$1" > "$travail/profil.plist" 2>/dev/null || return 1
    p_equipe=$(plutil -extract TeamIdentifier.0 raw "$travail/profil.plist" 2>/dev/null) || return 1
    p_app=$(plutil -extract Entitlements.application-identifier raw "$travail/profil.plist" 2>/dev/null) || return 1
    p_fin=$(plutil -extract ExpirationDate raw "$travail/profil.plist" 2>/dev/null) || return 1
    p_debut=$(plutil -extract CreationDate raw "$travail/profil.plist" 2>/dev/null) || return 1
    p_nom=$(plutil -extract Name raw "$travail/profil.plist" 2>/dev/null) || return 1
}

# Va-t-il à cette app, sur cet iPad, aujourd'hui ?
convient() {
    [ "$p_equipe" = "$EQUIPE" ] || return 1
    [ "$p_app" = "$EQUIPE.$IDENTIFIANT" ] || [ "$p_app" = "$EQUIPE.*" ] || return 1
    [ "$p_fin" \> "$(date -u +%Y-%m-%dT%H:%M:%SZ)" ] || return 1
    # Un profil de développement ou « ad hoc » : il nomme ses appareils.
    plutil -extract ProvisionedDevices xml1 -o "$travail/appareils.plist" "$travail/profil.plist" 2>/dev/null || return 1
    [ -z "$IPAD" ] || grep -qi ">$IPAD<" "$travail/appareils.plist" || return 1
}

profil=$2
if [ -n "$profil" ]; then
    if ! lire "$profil" || ! convient; then
        echo "Ce profil ne va pas : il faut un profil de l'équipe $EQUIPE, pour $IDENTIFIANT (ou toutes ses apps), encore valable, qui nomme ses appareils${IPAD:+ dont $IPAD}." >&2
        exit 1
    fi
else
    meilleur=
    for f in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"/*.mobileprovision \
             "$HOME/Library/MobileDevice/Provisioning Profiles"/*.mobileprovision; do
        [ -f "$f" ] || continue
        lire "$f" && convient || continue
        # Le sien avant celui de toutes les apps, puis le plus récent.
        rang=0$p_debut
        [ "$p_app" != "$EQUIPE.$IDENTIFIANT" ] || rang=1$p_debut
        if [ -z "$meilleur" ] || [ "$rang" \> "$meilleur" ]; then
            meilleur=$rang
            profil=$f
        fi
    done
    if [ -z "$profil" ]; then
        echo "Aucun profil de l'équipe $EQUIPE ne va à $IDENTIFIANT${IPAD:+ sur $IPAD}." >&2
        echo "Enregistrer l'iPad chez Apple (son identifiant), refaire le profil (Xcode, en compilant l'app iPhone), puis relancer ; ou donner le profil : $0 --signer profil.mobileprovision" >&2
        exit 1
    fi
    lire "$profil"
    convient
fi
appareils=$(grep -c "<string>" "$travail/appareils.plist")
echo "Profil : $p_nom ($appareils appareils, valable jusqu'au $p_fin)"

# Le certificat du profil qui est dans le trousseau.
identite=
n=0
connues=$(security find-identity -v -p codesigning)
while plutil -extract "DeveloperCertificates.$n" raw -o "$travail/cert.b64" "$travail/profil.plist" 2>/dev/null; do
    empreinte=$(base64 -d < "$travail/cert.b64" | shasum -a 1 | cut -c1-40 | tr a-f A-F)
    if echo "$connues" | grep -q "$empreinte"; then
        identite=$empreinte
        break
    fi
    n=$((n + 1))
done
if [ -z "$identite" ]; then
    echo "Aucun certificat de ce profil n'est dans le trousseau." >&2
    exit 1
fi

make -C ipad -j2 IDENTIFIANT="$IDENTIFIANT" app
rm -rf "$sortie/signee"
mkdir -p "$sortie/signee/Payload"
cp -R "$sortie/TakoTaktDS.app" "$sortie/signee/Payload/"
app=$sortie/signee/Payload/TakoTaktDS.app

# Les droits de l'app : ceux du profil pour cette app (un profil de toutes les apps dit « * »), et iCloud
# (ipad/TakoTaktDS.entitlements) si le profil l'accorde ; sans lui, l'app tourne sans copie dans iCloud
# Drive ni sélecteur de fichiers.
python3 - "$travail/profil.plist" ipad/TakoTaktDS.entitlements "$EQUIPE.$IDENTIFIANT" "$travail/droits.plist" <<'FIN'
import plistlib
import sys

profil = plistlib.load(open(sys.argv[1], "rb"))["Entitlements"]
voulus = plistlib.load(open(sys.argv[2], "rb"))
droits = {c: profil[c] for c in ("com.apple.developer.team-identifier", "get-task-allow", "keychain-access-groups") if c in profil}
droits["application-identifier"] = sys.argv[3]


def accorde(cle, valeur):
    permis = profil.get(cle)
    if permis in ("*", ["*"]):
        return True
    if not isinstance(permis, list):
        return permis is not None and permis == valeur
    return all(v in permis for v in (valeur if isinstance(valeur, list) else [valeur]))


if all(accorde(c, v) for c, v in voulus.items()):
    droits.update(voulus)
    print("Droits : avec iCloud.")
else:
    print("Droits : sans iCloud (le profil ne l'accorde pas à cette app).")
plistlib.dump(droits, open(sys.argv[4], "wb"))
FIN
cp "$profil" "$app/embedded.mobileprovision"
codesign -f -s "$identite" --entitlements "$travail/droits.plist" "$app"
codesign --verify --strict "$app"
# iOS 9 ne lit que les empreintes SHA-1 de la signature.
if ! codesign -dvvv "$app" 2>&1 | grep -q "Hash choices=.*sha1"; then
    echo "La signature n'a pas d'empreintes SHA-1 : iOS 9 la refuserait." >&2
    exit 1
fi
(cd "$sortie/signee" && zip -qry ../TakoTaktDS-signee.ipa Payload)
echo "Signée : $sortie/TakoTaktDS-signee.ipa. L'installer, iPad branché : $0 --installer"
