#!/bin/sh
# L'Atelier sur l'iPhone et l'iPad : préparer, essayer dans le simulateur, signer, installer.
#
#   mac/iphone/iphone.sh --preparer      le moteur pour iOS, la page et la démo (mac/build/) : à faire avant d'ouvrir Xcode
#                                        (« --preparer iphoneos » : sans le moteur du simulateur)
#   mac/iphone/iphone.sh --compiler      la même chose, puis l'app pour un iPhone, sans la signer (make -C mac iphone)
#   mac/iphone/iphone.sh --essais        les essais du tuyau, du dossier, de la vie de l'app et de la mise à jour, sur le Mac
#   mac/iphone/iphone.sh --simulateur    l'app dans un simulateur sans fenêtre et sans un son : elle ouvre la démo, la joue,
#                                        se ferme, repart, passe derrière, revient, est tuée là et repart ; ce qu'elle dit et
#                                        ses captures dans mac/build/iphone/
#   mac/iphone/iphone.sh --marges        l'app dans ce simulateur : les marges sûres, encoche d'un côté puis de l'autre, le
#                                        clavier d'un nom (S450) ; captures dans mac/build/iphone/marges-*.png
#   mac/iphone/iphone.sh --imprime       un morceau du Mac à plugins, ses bras imprimés : le moteur embarqué sur le Mac et dans ce
#                                        simulateur rend le même son, puis l'app l'ouvre, le joue, l'exporte ; la mémoire
#                                        qu'elle prend ; captures dans mac/build/iphone/imprime-*.png
#   mac/iphone/iphone.sh --lab           les sons à soi et TakoTakt Lab dans ce simulateur (S710, S711) : chaque format de fichier
#                                        lu par la page, une boucle, un son du Lab ; le Lab ouvert, le moteur endormi, puis le
#                                        retour ; captures dans mac/build/iphone/lab-*.png. Ni micro, ni un son
#   mac/iphone/iphone.sh --banc          le banc de la charge (S404) dans ce simulateur : il tourne et écrit son fichier
#   mac/iphone/iphone.sh --maj           l'écran de mise à jour dans ce simulateur : il lit les releases publiques du dépôt
#                                        (une connexion à api.github.com), dit ce qu'il trouve ; capture maj.png
#   EQUIPE=<équipe Apple> mac/iphone/iphone.sh --signer      l'app signée pour l'iPhone de l'équipe
#   mac/iphone/iphone.sh --installer     la met sur l'iPhone branché (APPAREIL=<son identifiant> s'il y en a plusieurs)
#
# SIMULATEUR : le nom de l'appareil simulé (« iPhone 14 Pro »). FILS : les compilations à la fois (2). VITE=1 : --simulateur
# ne refait ni le moteur ni la page. Un seul simulateur à la fois sur la machine : s'il y en a un de démarré, attendre.
set -e
cd "$(dirname "$0")"

FILS=${FILS:-2}
SIMULATEUR=${SIMULATEUR:-iPhone 14 Pro}
IDENTIFIANT=$(sed -n 's/^PRODUCT_BUNDLE_IDENTIFIER *= *//p' Reglages.xcconfig)
sortie=../build/iphone
mkdir -p "$sortie"

# Pour quelles machines le moteur se refait : les deux, sauf si l'on n'en nomme qu'une.
preparer() {
    make -C .. moteur-ios FILS="$FILS" ${1:+SORTES="$1"}
    make -C .. lab-ios FILS="$FILS" ${1:+SORTES="$1"}
    make -C .. app
    node demo.mjs "$sortie/Demo.atelier"
}

# xcodebuild se tait, sauf s'il échoue ou s'il avertit d'un de nos fichiers.
construire() {
    journal=$sortie/xcodebuild.log
    if ! xcodebuild -project Atelier.xcodeproj -scheme Atelier -derivedDataPath "$sortie/xcode" \
        -jobs "$FILS" "$@" build > "$journal" 2>&1; then
        grep -E 'error:|Undefined symbols|ld: ' -A4 "$journal" | head -60 >&2
        echo "La compilation a échoué : mac/build/iphone/xcodebuild.log" >&2
        exit 1
    fi
    if grep -E '/mac/iphone/.*warning:' "$journal" >&2; then
        echo "La compilation avertit." >&2
        exit 1
    fi
}

dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    trap 'xcrun simctl shutdown "$id"' EXIT
    trap 'exit 1' INT TERM
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    bilan=0
    for tour in 1 2 3; do
        dit=$sortie/simulateur-$tour.txt
        : > "$dit"
        SIMCTL_CHILD_ATELIER_ESSAI=$(cat essais/parcours.js) SIMCTL_CHILD_ATELIER_TOUR=$tour \
            xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" > "$dit" 2>&1 &
        lance=$!
        n=0
        while ! grep -q '^essai : fini' "$dit" && [ $n -lt 360 ] && kill -0 "$lance" 2> /dev/null; do
            # Ce que le parcours demande au-dehors : une capture, une autre app devant puis la nôtre.
            if grep -q '^essai : capture ?' "$dit" && [ ! -f "$sortie/simulateur-$tour.png.fait" ]; then
                xcrun simctl io "$id" screenshot "$sortie/simulateur-$tour.png" > /dev/null 2>&1
                touch "$sortie/simulateur-$tour.png.fait"
            fi
            # S411 : un morceau posé dans le dossier de l'app, comme on le ferait dans Fichiers ; la feuille de partage.
            if grep -q '^essai : fichier ?' "$dit" && [ ! -f "$sortie/fichier.fait" ]; then
                touch "$sortie/fichier.fait"
                cp "$sortie/Demo.atelier" "$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)/Documents/Posé.atelier"
            fi
            if grep -q '^essai : capture export ?' "$dit" && [ ! -f "$sortie/export.fait" ]; then
                touch "$sortie/export.fait"
                xcrun simctl io "$id" screenshot "$sortie/simulateur-export.png" > /dev/null 2>&1
            fi
            if grep -q '^essai : derrière ?' "$dit" && [ ! -f "$sortie/derriere.fait" ]; then
                touch "$sortie/derriere.fait"
                xcrun simctl launch "$id" com.apple.Preferences > /dev/null
                sleep 3
                xcrun simctl launch "$id" "$IDENTIFIANT" > /dev/null
            fi
            # S452 : longtemps derrière, le temps que l'écran verrouillé arrête et relance ; puis devant.
            if grep -q '^essai : verrouillé ?' "$dit" && [ ! -f "$sortie/verrouille.fait" ]; then
                touch "$sortie/verrouille.fait"
                xcrun simctl launch "$id" com.apple.Preferences > /dev/null
            fi
            if grep -q '^essai : tombée derrière ?' "$dit" && [ ! -f "$sortie/tombee.fait" ]; then
                touch "$sortie/tombee.fait"
                xcrun simctl launch "$id" com.apple.Preferences > /dev/null
            fi
            if grep -q '^essai : tombée derrière, vue' "$dit" && [ ! -f "$sortie/relever.fait" ]; then
                touch "$sortie/relever.fait"
                xcrun simctl launch "$id" "$IDENTIFIANT" > /dev/null
            fi
            if grep -q '^essai : verrouillé, vu' "$dit" && [ ! -f "$sortie/retour.fait" ]; then
                touch "$sortie/retour.fait"
                xcrun simctl launch "$id" "$IDENTIFIANT" > /dev/null
            fi
            sleep 0.5
            n=$((n + 1))
        done
        # S452 : le deuxième lancement finit derrière, où le système tue l'app ; le troisième doit repartir de là.
        if [ "$tour" = 2 ]; then
            xcrun simctl launch "$id" com.apple.Preferences > /dev/null
            sleep 2
        fi
        xcrun simctl terminate "$id" "$IDENTIFIANT" || true
        wait "$lance" || true
        rm -f "$sortie"/*.fait
        echo "Lancement $tour :"
        grep -E '^(essai|page|coque) : ' "$dit" || true
        grep -q '^essai : fini, 0 échec' "$dit" || bilan=1
        # Ce que Fichiers montrerait : les morceaux, et l'export arrivé là.
        dossier=$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)/Documents
        echo "Le dossier de l'app :"
        ls -l "$dossier" | sed -n '2,$p' | awk '{ printf "  %10d  ", $5; for (i = 9; i <= NF; i++) printf "%s ", $i; print "" }'
        if [ "$tour" = 1 ] && ! ls "$dossier"/*.wav > /dev/null 2>&1; then
            echo "Aucun export dans le dossier de l'app." >&2
            bilan=1
        fi
    done
    echo "Captures : mac/build/iphone/simulateur-1.png, simulateur-export.png (la feuille de partage), -2.png et -3.png"
    [ $bilan = 0 ] || { echo "Le parcours a échoué." >&2; exit 1; }
}

# Les marges sûres et le clavier (S450) : un lancement, le parcours essais/marges.js, une capture à chaque demande.
marges_dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    trap 'xcrun simctl shutdown "$id"' EXIT
    trap 'exit 1' INT TERM
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    dit=$sortie/marges.txt
    : > "$dit"
    rm -f "$sortie"/marges-*.png
    SIMCTL_CHILD_ATELIER_ESSAI=$(cat essais/marges.js) \
        xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" > "$dit" 2>&1 &
    lance=$!
    data=$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)
    n=0
    while ! grep -q '^essai : fini' "$dit" && [ $n -lt 900 ] && kill -0 "$lance" 2> /dev/null; do
        # Le parcours attend sa capture : on la prend, puis on le lui dit.
        nom=$(grep -oE '^essai : capture [a-z-]+ \?' "$dit" | tail -1 | sed 's/^essai : capture \(.*\) ?$/\1/')
        if [ -n "$nom" ] && [ ! -f "$sortie/marges-$nom.png" ]; then
            xcrun simctl io "$id" screenshot "$sortie/marges-$nom.png" > /dev/null 2>&1
            touch "$data/tmp/capture-$nom"
        fi
        sleep 0.5
        n=$((n + 1))
    done
    xcrun simctl terminate "$id" "$IDENTIFIANT" || true
    wait "$lance" || true
    grep -E '^(essai|page|coque) : ' "$dit" || true
    ls "$sortie"/marges-*.png
    grep -q '^essai : fini, 0 échec' "$dit" || { echo "Le parcours a échoué." >&2; exit 1; }
}

# Un morceau du Mac, ses bras imprimés (S642). D'abord sans app : le même témoin (moteur/essais/embarque/temoin_imprime.cpp) sur
# le Mac et sous l'iOS du simulateur, et leurs fichiers comparés. Puis l'app entière, par essais/imprime.js.
temoin_imprime() {
    mac=$(cd .. && pwd)
    set -- -std=c++20 -O1 -Wall -Wextra -Werror -I"$mac/moteur/gen" -I"$mac/moteur/src/embarque" \
        "$mac/moteur/essais/embarque/temoin_imprime.cpp" "$mac/moteur/gen/protocole_gen.cpp" "$mac/moteur/gen/registre_gen.cpp" \
        -framework AudioToolbox -framework CoreFoundation -framework Accelerate -framework CoreMIDI
    clang++ "$@" -o "$sortie/imprime/temoin-mac" "$mac/build/moteur/libatelier-embarque.a" -framework CoreAudio -framework AppKit
    xcrun --sdk iphonesimulator clang++ -target arm64-apple-ios17.0-simulator "$@" -o "$sortie/imprime/temoin-ios" \
        "$mac/build/moteur-ios/iphonesimulator/libatelier-embarque.a" -framework AVFAudio -framework Foundation
}
imprime_dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    # Des chemins entiers : iOS les lit et les écrit tels quels. Rien d'un passage d'avant.
    morceaux=$(cd "$sortie/imprime" && pwd)
    rm -rf "$morceaux/mac" "$morceaux/ios"
    ds=$(cd .. && pwd)/contrats/vecteurs/import/demo.sds
    bilan=0
    echo "Le moteur embarqué, sur le Mac :"
    "$morceaux/temoin-mac" "$morceaux" "$morceaux/mac" "$ds" > "$morceaux/mac.txt" || bilan=1
    grep -v ' se lit$' "$morceaux/mac.txt"
    trap 'xcrun simctl shutdown "$id"' EXIT
    trap 'exit 1' INT TERM
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    echo "Sous l'iOS du simulateur, par sa vraie sortie, sans un son :"
    xcrun simctl spawn "$id" "$morceaux/temoin-ios" "$morceaux" "$morceaux/ios" "$ds" --carte > "$morceaux/ios.txt" || bilan=1
    grep -v ' se lit$' "$morceaux/ios.txt"
    echo "Ce que l'un et l'autre ont écrit :"
    python3 -I essais/comparer.py "$morceaux/mac" "$morceaux/ios" || bilan=1
    # Et la démo, contre le programme du Mac.
    ../build/moteur/atelier-moteur --rendre - "$morceaux/demo-moteur.wav" --messages --mesures 8 < "$morceaux/demo.trames" > /dev/null
    cmp "$morceaux/demo-moteur.wav" "$morceaux/ios/demo.wav" && echo "  la démo : les octets du moteur du Mac" || bilan=1

    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    dit=$sortie/imprime.txt
    : > "$dit"
    rm -f "$sortie"/imprime-*.png
    SIMCTL_CHILD_ATELIER_ESSAI=$(cat essais/imprime.js) \
        xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" > "$dit" 2>&1 &
    lance=$!
    data=$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)
    n=0
    echo "L'app :"
    while ! grep -q '^essai : fini' "$dit" && [ $n -lt 900 ] && kill -0 "$lance" 2> /dev/null; do
        if grep -q '^essai : fichiers ?' "$dit" && [ ! -f "$data/Documents/Plein.atelier" ]; then
            cp "$ds" "$data/Documents/Carte.sds"
            cp "$morceaux/plein.atelier" "$data/Documents/.plein" && mv "$data/Documents/.plein" "$data/Documents/Plein.atelier"
        fi
        nom=$(grep -oE '^essai : capture [a-z-]+ \?' "$dit" | tail -1 | sed 's/^essai : capture \(.*\) ?$/\1/')
        if [ -n "$nom" ] && [ ! -f "$sortie/imprime-$nom.png" ]; then
            xcrun simctl io "$id" screenshot "$sortie/imprime-$nom.png" > /dev/null 2>&1
            # Ce que compte iOS (phys_footprint) : l'app, où est le moteur ; et le programme de la page, le plus gros des siens.
            echo "  $nom : l'app $(memoire "$(pgrep -f "$id.*/Atelier.app/Atelier$" | head -1)") Mo, la page $(for p in $(pgrep -f 'iOS.*com.apple.WebKit.WebContent'); do memoire "$p"; done | sort -n | tail -1) Mo"
            touch "$data/tmp/capture-$nom"
        fi
        sleep 0.3
        n=$((n + 1))
    done
    xcrun simctl terminate "$id" "$IDENTIFIANT" || true
    wait "$lance" || true
    grep -E '^(essai|page|coque) : ' "$dit" | grep -v ' ?$' || true
    grep -q '^essai : fini, 0 échec' "$dit" || bilan=1
    [ $bilan = 0 ] || { echo "Le parcours a échoué." >&2; exit 1; }
}
memoire() {
    footprint "$1" 2> /dev/null | grep -oE 'phys_footprint: [0-9.]+ [KMG]B' | head -1 | awk '{ print int($2 * ($3 == "GB" ? 1024 : $3 == "KB" ? 1 / 1024 : 1) + 0.5) }'
}

# Les sons à soi et le Lab (S710, S711) : des fichiers posés dans le dossier de l'app comme depuis Fichiers, un lancement, le
# parcours essais/lab.js, une capture à chaque demande.
lab_dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    trap 'xcrun simctl shutdown "$id"' EXIT
    trap 'exit 1' INT TERM
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    data=$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)
    node essais/sons.mjs "$data/Documents"
    dit=$sortie/lab.txt
    : > "$dit"
    find "$sortie" -maxdepth 1 -name 'lab-*.png' -delete
    SIMCTL_CHILD_ATELIER_ESSAI=$(cat essais/lab.js) \
        xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" > "$dit" 2>&1 &
    lance=$!
    n=0
    while ! grep -q '^essai : fini' "$dit" && [ $n -lt 600 ] && kill -0 "$lance" 2> /dev/null; do
        nom=$(grep -oE '^essai : capture [a-z-]+ \?' "$dit" | tail -1 | sed 's/^essai : capture \(.*\) ?$/\1/')
        if [ -n "$nom" ] && [ ! -f "$sortie/lab-$nom.png" ]; then
            xcrun simctl io "$id" screenshot "$sortie/lab-$nom.png" > /dev/null 2>&1
            touch "$data/tmp/capture-$nom"
        fi
        sleep 0.5
        n=$((n + 1))
    done
    xcrun simctl terminate "$id" "$IDENTIFIANT" || true
    wait "$lance" || true
    grep -E '^(essai|page|coque|lab) : ' "$dit" || true
    (cd "$data/Documents" && find Samples Loops takotakt -type f | sort)
    grep -q '^essai : fini, 0 échec' "$dit" || { echo "Le parcours a échoué." >&2; exit 1; }
}

# Le banc de la charge (Atelier/Banc), sans un son. Ses nombres sont ceux du Mac : il prouve qu'il tourne et qu'il écrit son
# fichier, rien d'autre. SECONDES : de chaque morceau (3).
banc_dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    trap 'xcrun simctl shutdown "$id"' EXIT
    trap 'exit 1' INT TERM
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    dit=$sortie/banc.txt
    : > "$dit"
    xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" --banc --secondes "${SECONDES:-3}" > "$dit" 2>&1 &
    lance=$!
    n=0
    while ! grep -q '^banc : fini' "$dit" && [ $n -lt 600 ] && kill -0 "$lance" 2> /dev/null; do
        sleep 1
        n=$((n + 1))
    done
    sleep 1
    xcrun simctl io "$id" screenshot "$sortie/banc.png" > /dev/null 2>&1
    dossier=$(xcrun simctl get_app_container "$id" "$IDENTIFIANT" data)/Documents
    ls -l "$dossier"
    cat "$dossier"/Bench*.txt
    xcrun simctl terminate "$id" "$IDENTIFIANT" || true
    wait "$lance" || true
    echo "La capture : mac/build/iphone/banc.png"
    grep -q '^banc : fini, écrit' "$dit" || { echo "Le banc a échoué : mac/build/iphone/banc.txt" >&2; exit 1; }
}

# La mise à jour (Atelier/Maj) : un lancement qui cherche, ce qu'il dit, une capture. Une vraie requête à GitHub, pour
# les releases publiques du dépôt ; rien ne s'installe.
maj_dans_le_simulateur() {
    app=$sortie/xcode/Build/Products/Debug-iphonesimulator/Atelier.app
    ligne=$(xcrun simctl list devices available | grep -F "    $SIMULATEUR (" | head -1)
    id=$(echo "$ligne" | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}')
    [ -n "$id" ] || { echo "Pas de simulateur « $SIMULATEUR » : xcrun simctl list devices available" >&2; exit 1; }
    case "$ligne" in
    *Booted*) echo "« $SIMULATEUR » est déjà démarré : il sert à quelqu'un d'autre. En choisir un : SIMULATEUR=…" >&2; exit 1 ;;
    esac
    trap 'xcrun simctl shutdown "$id"' EXIT
    trap 'exit 1' INT TERM
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id" > /dev/null
    xcrun simctl uninstall "$id" "$IDENTIFIANT"
    xcrun simctl install "$id" "$app"
    dit=$sortie/maj.txt
    : > "$dit"
    xcrun simctl launch --console-pty --terminate-running-process "$id" "$IDENTIFIANT" --maj --maj-chercher > "$dit" 2>&1 &
    lance=$!
    n=0
    while ! grep -q '^maj : fini' "$dit" && [ $n -lt 120 ] && kill -0 "$lance" 2> /dev/null; do
        sleep 0.5
        n=$((n + 1))
    done
    sleep 2
    xcrun simctl io "$id" screenshot "$sortie/maj.png" > /dev/null 2>&1
    xcrun simctl terminate "$id" "$IDENTIFIANT" || true
    wait "$lance" || true
    grep -E '^maj : ' "$dit" || true
    echo "La capture : mac/build/iphone/maj.png"
    grep -q '^maj : fini' "$dit" || { echo "La recherche n'a rien dit : mac/build/iphone/maj.txt" >&2; exit 1; }
}

case "$1" in
--preparer)
    preparer "$2"
    ;;
--compiler)
    preparer
    construire -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO
    echo "mac/build/iphone/xcode/Build/Products/Release-iphoneos/Atelier.app (pas signée)"
    ;;
--essais)
    swiftc -parse-as-library -warnings-as-errors -o "$sortie/essais" essais/essais.swift Atelier/Tuyau.swift Atelier/Dossier.swift \
        Atelier/Fichiers/DossierDePlus.swift Atelier/Vie/Loi.swift Atelier/Maj/Versions.swift
    # Le manifeste que publier.sh écrirait, pour que l'app le reconnaisse (essais.swift).
    ./publier.sh --manifeste lazbutton/TakoTakt-DS atelier-iphone-7 "$IDENTIFIANT" 0.1 > "$sortie/manifeste-essai.plist"
    exec "$sortie/essais" "$sortie/manifeste-essai.plist" "$IDENTIFIANT"
    ;;
--simulateur)
    [ -n "$VITE" ] || preparer iphonesimulator
    construire -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO
    dans_le_simulateur
    ;;
--marges)
    [ -n "$VITE" ] || preparer iphonesimulator
    construire -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO
    marges_dans_le_simulateur
    ;;
--lab)
    [ -n "$VITE" ] || preparer iphonesimulator
    construire -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO
    lab_dans_le_simulateur
    ;;
--imprime)
    if [ -z "$VITE" ]; then
        make -C .. moteur FILS="$FILS"
        preparer iphonesimulator
        construire -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO
        node essais/morceaux.mjs "$sortie/imprime"
        temoin_imprime
    fi
    imprime_dans_le_simulateur
    ;;
--banc)
    [ -n "$VITE" ] || preparer
    construire -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO
    banc_dans_le_simulateur
    ;;
--maj)
    [ -n "$VITE" ] || preparer iphonesimulator
    construire -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO
    maj_dans_le_simulateur
    ;;
--signer)
    [ -n "$EQUIPE" ] || { echo "Donner l'équipe Apple qui signe : EQUIPE=XXXXXXXXXX $0 --signer" >&2; exit 1; }
    preparer
    # L'app d'avant s'en va : si seule la page a changé depuis, Xcode pourrait garder sa signature, qui ne vaut plus.
    rm -rf "$sortie/xcode/Build/Products/Release-iphoneos/Atelier.app"
    # Xcode demande à Apple le profil qui manque (l'identifiant de l'app, l'iPhone) : au nom de cette équipe.
    construire -configuration Release -destination 'generic/platform=iOS' -allowProvisioningUpdates DEVELOPMENT_TEAM="$EQUIPE"
    rm -rf "$sortie/signee"
    mkdir -p "$sortie/signee"
    cp -R "$sortie/xcode/Build/Products/Release-iphoneos/Atelier.app" "$sortie/signee/"
    codesign --verify --deep --strict "$sortie/signee/Atelier.app"
    echo "Signée : mac/build/iphone/signee/Atelier.app. L'installer, iPhone branché et déverrouillé : $0 --installer"
    ;;
--installer)
    [ -d "$sortie/signee/Atelier.app" ] || { echo "Pas d'app signée : EQUIPE=XXXXXXXXXX $0 --signer d'abord." >&2; exit 1; }
    if [ -z "$APPAREIL" ]; then
        xcrun devicectl list devices --json-output "$sortie/appareils.json" > /dev/null
        APPAREIL=$(python3 - "$sortie/appareils.json" << 'FIN'
import json, sys
for a in json.load(open(sys.argv[1]))['result']['devices']:
    lien, sorte = a.get('connectionProperties', {}), a.get('hardwareProperties', {})
    if sorte.get('platform') == 'iOS' and lien.get('transportType') == 'wired':
        print(a['identifier'])
        break
FIN
        )
        rm -f "$sortie/appareils.json"
        [ -n "$APPAREIL" ] || { echo "Aucun iPhone branché par câble, déverrouillé et en mode développeur : xcrun devicectl list devices. Par le Wi-Fi : APPAREIL=<son identifiant> $0 --installer" >&2; exit 1; }
    fi
    exec xcrun devicectl device install app --device "$APPAREIL" "$sortie/signee/Atelier.app"
    ;;
*)
    echo "Usage : $0 --preparer | --compiler | --essais | --simulateur | --marges | --imprime | --banc | --maj | --signer | --installer" >&2
    exit 1
    ;;
esac
