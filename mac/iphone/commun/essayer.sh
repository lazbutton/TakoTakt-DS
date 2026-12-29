#!/bin/sh
# Le dossier que les appareils partagent (S651) : ses essais à lui, à côté de ceux de l'app (iphone.sh).
#
#   mac/iphone/commun/essayer.sh --essais       Commun.swift sur le Mac, sans app : un dossier ordinaire tient lieu d'iCloud
#   mac/iphone/commun/essayer.sh --simulateur   l'app dans un simulateur sans fenêtre et sans un son : un morceau écrit par le Mac
#                                               s'ouvre, se change et revient ; captures dans mac/build/iphone/commun-*.png
#
# SIMULATEUR : le nom de l'appareil simulé (« iPhone 14 Pro »). FILS : les compilations à la fois (2). VITE=1 : --simulateur
# ne refait ni le moteur ni la page. Un seul simulateur à la fois sur la machine. Aucun vrai dossier d'iCloud Drive n'est lu ni
# écrit : celui d'ici est jetable, dans le dossier temporaire.
set -e
cd "$(dirname "$0")/.."

FILS=${FILS:-2}
SIMULATEUR=${SIMULATEUR:-iPhone 14 Pro}
IDENTIFIANT=$(sed -n 's/^PRODUCT_BUNDLE_IDENTIFIER *= *//p' Reglages.xcconfig)
sortie=../build/iphone
mkdir -p "$sortie"

construire() {
    [ -n "$VITE" ] || ./iphone.sh --preparer iphonesimulator
    journal=$sortie/xcodebuild.log
    if ! xcodebuild -project Atelier.xcodeproj -scheme Atelier -derivedDataPath "$sortie/xcode" -jobs "$FILS" \
        -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build > "$journal" 2>&1; then
        grep -E 'error:|Undefined symbols|ld: ' -A4 "$journal" | head -60 >&2
        echo "La compilation a échoué : mac/build/iphone/xcodebuild.log" >&2
        exit 1
    fi
    if grep -E '/mac/iphone/.*warning:' "$journal" >&2; then
        echo "La compilation avertit." >&2
        exit 1
    fi
}

# Deux lancements, le parcours parcours.js. mac.mjs écrit à la place de l'app du Mac.
dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    # Hors de Documents : macOS en demanderait l'accès.
    icloud=$(mktemp -d "${TMPDIR:-/tmp}/atelier-commun.XXXXXX")
    trap 'xcrun simctl shutdown "$id"; rm -rf "$icloud"' EXIT
    trap 'exit 1' INT TERM
    node commun/mac.mjs "$icloud" "$sortie/Demo.atelier"
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    rm -f "$sortie"/commun-*.png
    for tour in 1 2; do
        dit=$sortie/commun-$tour.txt
        : > "$dit"
        # Au second, plus rien ne lui dit le dossier : l'app s'en souvient.
        [ $tour = 1 ] && ou=$icloud/TakoTakt || ou=
        SIMCTL_CHILD_ATELIER_ESSAI=$(cat commun/parcours.js) SIMCTL_CHILD_ATELIER_TOUR=$tour \
            xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" ${ou:+--commun "$ou"} > "$dit" 2>&1 &
        lance=$!
        data=$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)
        n=0
        while ! grep -q '^essai : fini' "$dit" && [ $n -lt 600 ] && kill -0 "$lance" 2> /dev/null; do
            # Le parcours attend : une capture, puis ce que fait le Mac à ce moment-là.
            nom=$(grep -oE '^essai : capture [a-z-]+ \?' "$dit" | tail -1 | sed 's/^essai : capture \(.*\) ?$/\1/')
            if [ -n "$nom" ] && [ ! -f "$sortie/commun-$nom.png" ]; then
                xcrun simctl io "$id" screenshot "$sortie/commun-$nom.png" > /dev/null 2>&1
                node commun/mac.mjs "$icloud" "$sortie/Demo.atelier" "$nom" || { echo "Le Mac n'a pas trouvé ce qu'il attendait." >&2; exit 1; }
                touch "$data/tmp/capture-$nom"
                if [ "$nom" = ouvert ]; then
                    # On quitte l'app, on y revient : c'est là qu'elle regarde ce qui a changé sans elle.
                    xcrun simctl launch "$id" com.apple.Preferences > /dev/null
                    sleep 2
                    xcrun simctl launch "$id" "$IDENTIFIANT" > /dev/null
                fi
            fi
            sleep 0.5
            n=$((n + 1))
        done
        xcrun simctl terminate "$id" "$IDENTIFIANT" || true
        wait "$lance" || true
        grep -E '^(essai|page|coque) : ' "$dit" || true
        grep -q '^essai : fini, 0 échec' "$dit" || { echo "Le parcours a échoué." >&2; exit 1; }
    done
    ls "$icloud/TakoTakt" "$sortie"/commun-*.png
}

case "$1" in
--essais)
    swiftc -parse-as-library -warnings-as-errors -o "$sortie/essais-commun" commun/essais.swift Atelier/Dossier.swift \
        Atelier/Fichiers/DossierDePlus.swift Atelier/Fichiers/Commun.swift
    exec "$sortie/essais-commun"
    ;;
--simulateur)
    construire
    dans_le_simulateur
    ;;
*)
    echo "Usage : $0 --essais | --simulateur" >&2
    exit 1
    ;;
esac
