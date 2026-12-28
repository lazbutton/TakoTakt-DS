#!/bin/bash
# La nouvelle TakoTakt sur la carte de la DS, et le retour en arrière. Rien ne s'écrit sur la carte sans `poser` ou `revenir`.
#
#   pieuvre/outils/carte.sh sauver  [volume]     copie takotakt/ (morceaux, réglages, sons) et les deux ROM de la carte dans un dossier daté
#                                                du Mac, relue octet par octet. La carte n'est que lue.
#   pieuvre/outils/carte.sh essayer <sauvegarde> la nouvelle ROM sur une COPIE de cette sauvegarde, dans un melonDS à part : elle ouvre chaque
#                                                morceau et l'enregistre, puis passe au Lab et en revient (huit démarrages).
#   pieuvre/outils/carte.sh poser   [volume]     sauve d'abord ; puis les deux ROM d'avant deviennent takotakt-avant.nds et
#                                                takotakt-lab-avant.nds, les nouvelles prennent leur nom. Relues après remontage, et tout le
#                                                reste de la carte vérifié identique. Éjecte.
#   pieuvre/outils/carte.sh revenir [volume]     les ROM d'avant reprennent leur nom, les nouvelles s'en vont. Les morceaux restent comme ils
#                                                sont : ceux enregistrés par la nouvelle ne s'ouvrent pas dans l'ancienne, la sauvegarde a les
#                                                leurs.
#
# Volume : « /Volumes/NO NAME » d'ordinaire. SAUVEGARDES=<dossier> : où elles vont (d'ordinaire ~/Documents/DEV/Projects/TakoTakt-DS-archives).
# Les deux ROM vont ensemble : la nouvelle DS et le Lab du même code (un son fait dans le nouveau Lab ne s'ouvre pas dans l'ancienne DS).
set -euo pipefail
export COPYFILE_DISABLE=1
cd "$(dirname "$0")/../.."
racine=$PWD quoi=${1:-} cible=${2:-/Volumes/NO NAME}
SAUVEGARDES=${SAUVEGARDES:-$HOME/Documents/DEV/Projects/TakoTakt-DS-archives}
DS=pieuvre/takotakt.nds LAB=labo/takotakt-lab.nds

non() { echo "$*" >&2; exit 1; }
usage() { sed -n '2,20p' "$racine/pieuvre/outils/carte.sh" | sed 's/^# \{0,1\}//'; exit 1; }
somme() { shasum -a 256 "$1" | cut -d' ' -f1; }

# Le dossier des ROM : celui de takotakt.nds, à la racine de la carte ou dans un de ses dossiers.
dossier_des_rom() {
    [ -d "$cible" ] || non "La carte n'est pas là : $cible"
    local f
    for f in "$cible"/Games/takotakt.nds "$cible"/takotakt.nds "$cible"/*/takotakt.nds; do
        [ -f "$f" ] && { dirname "$f"; return; }
    done
    non "Pas de takotakt.nds sur $cible"
}

# Tout ce que porte un dossier, sauf ce que le Mac y laisse : une somme par fichier.
relever() { (cd "$1" && find . \( -name .Spotlight-V100 -o -name .Trashes -o -name .fseventsd -o -name .TemporaryItems \) -prune -o \
    -type f ! -name '._*' ! -name .DS_Store -print0 | sort -z | xargs -0 shasum -a 256); }       # (macOS interdit même de lire les premiers)

sauver() {
    local roms; roms=$(dossier_des_rom)
    [ -d "$cible/takotakt" ] || non "Pas de dossier takotakt/ sur $cible"
    vers="$SAUVEGARDES/carte-$(date +%Y-%m-%d-%Hh%M%S)"
    mkdir -p "$vers/Games"
    cp -RX "$cible/takotakt" "$vers/takotakt"
    find "$vers" \( -name '._*' -o -name .DS_Store \) -delete
    local r; for r in takotakt takotakt-lab takotakt-avant takotakt-lab-avant; do
        [ -f "$roms/$r.nds" ] && cp -X "$roms/$r.nds" "$vers/Games/"
    done
    diff <(relever "$cible/takotakt") <(relever "$vers/takotakt") > /dev/null || non "La sauvegarde n'est pas la même que la carte : $vers"
    for r in "$vers"/Games/*.nds; do cmp -s "$r" "$roms/$(basename "$r")" || non "Mal copiée : $r"; done
    echo "Sauvé et relu : $vers"
    echo "  $(find "$vers/takotakt" -name '*.sds' | wc -l | tr -d ' ') morceaux, $(find "$vers/takotakt" -name '*.son' | wc -l | tr -d ' ') sons, $(ls "$vers/Games" | wc -l | tr -d ' ') ROM"
}

compiler() {
    rm -rf pieuvre/build/takotakt labo/build/takotakt-lab      # de zéro : rien d'une variante d'essai ne doit y entrer
    make -C pieuvre -j2 > /dev/null && make -C labo -j2 > /dev/null || non "La compilation a échoué : make -C pieuvre, make -C labo"
    echo "Les ROM à poser, du commit $(git log -1 --format='%h « %s »') :"
    [ -z "$(git status --porcelain -- source pieuvre/source labo/source labo/arm7)" ] || echo "  (avec des changements qui ne sont pas committés)"
    echo "  takotakt.nds      $(somme $DS)"
    echo "  takotakt-lab.nds  $(somme $LAB)"
}

essayer() {
    [ -d "$cible/takotakt" ] || non "Donner le dossier d'une sauvegarde (carte.sh sauver)"
    local copie="$racine/pieuvre/build/essai-carte" b=pieuvre/build nb vus noms
    rm -rf "$racine/pieuvre/build/essai-carte" && mkdir -p "$copie"
    cp -R "$cible/takotakt" "$copie/takotakt"
    nb=$(find "$copie/takotakt/projets" -name '*.sds' 2> /dev/null | wc -l | tr -d ' ')
    # Les deux à la fois : un morceau par tour des pages (une demi-minute de la DS) ; huit démarrages entre les deux jeux
    pieuvre/outils/promenade.sh "$(( nb / 2 + 2 ))" "$copie" > $b/essai-carte.txt 2>&1 & local a=$!
    CARTE_DE="$copie/takotakt" pieuvre/outils/sauts.sh 8 > $b/essai-sauts.txt 2>&1 || { tail -5 $b/essai-sauts.txt; non "Le passage au Lab a échoué"; }
    wait $a || { tail -5 $b/essai-carte.txt; non "La promenade a échoué"; }
    echo "Chaque morceau ouvert, joué, enregistré :"
    grep -oE 'ouvert : .*, enregistre' $b/essai-carte.txt | sed 's/ouvert : //;s/, enregistre$//' | sort | uniq -c | sed 's/^/  /'
    grep -E '^Minute' $b/essai-carte.txt | tail -1 | sed 's/^/  /'
    vus=$(grep -oE 'Promenade : [0-9]+ projets' $b/essai-carte.txt | grep -oE '[0-9]+' | sort -n | tail -1)
    noms=$(grep -oE 'ouvert : .*, enregistre' $b/essai-carte.txt | sort -u | wc -l | tr -d ' ')
    [ "${vus:-0}" = "$nb" ] || non "La ROM voit ${vus:-0} morceaux, la carte en a $nb"
    [ "$noms" -ge "$nb" ] || echo "  À REGARDER : $noms noms différents pour $nb fichiers (deux du même nom, ou un qui ne s'ouvre pas)"
    echo "Le Lab, et retour :"
    grep -E '^TakoTakt' $b/essai-sauts.txt | sed 's/^/  /'
    [ "$(grep -cE '^TakoTakt' $b/essai-sauts.txt)" -ge 8 ] || non "Moins de huit démarrages"
}

# Remonte la carte, pour relire ce qui y est et non ce que le Mac en garde.
remonter() {
    local disque; disque=$(diskutil info -plist "$cible" | plutil -extract DeviceNode raw -)
    sync
    diskutil unmount "$cible" > /dev/null && diskutil mount "$disque" > /dev/null || non "La carte ne se remonte pas ($disque)"
}

# Tout le reste de la carte est comme avant : les ROM de TakoTakt mises à part.
reste() { relever "$cible" | grep -vE '/takotakt(-lab)?(-avant)?\.nds$'; }

poser() {
    dossier_des_rom > /dev/null
    compiler
    sauver
    local roms avant; roms=$(dossier_des_rom); avant=$(reste)
    local r f
    for r in takotakt takotakt-lab; do
        # Celles d'avant ne sont gardées qu'une fois : une deuxième pose remplace la nouvelle, pas l'ancienne
        [ -f "$roms/$r.nds" ] && { [ -f "$roms/$r-avant.nds" ] || mv "$roms/$r.nds" "$roms/$r-avant.nds"; }
        f=$DS; [ $r = takotakt-lab ] && f=$LAB
        cp -X "$f" "$roms/$r.nds"
    done
    dot_clean -m "$roms" 2> /dev/null || true
    remonter
    cmp -s "$DS" "$roms/takotakt.nds" && cmp -s "$LAB" "$roms/takotakt-lab.nds" || non "Relue après remontage, une ROM diffère. La sauvegarde : $vers"
    for r in takotakt takotakt-lab; do
        [ ! -f "$vers/Games/$r-avant.nds" ] && [ -f "$vers/Games/$r.nds" ] && { cmp -s "$vers/Games/$r.nds" "$roms/$r-avant.nds" || non "$r-avant.nds diffère de l'ancienne. La sauvegarde : $vers"; }
    done
    [ "$avant" = "$(reste)" ] || non "Autre chose a changé sur la carte. La sauvegarde : $vers"
    echo "Posées et relues dans $roms ; les $(echo "$avant" | wc -l | tr -d ' ') autres fichiers sont identiques."
    for r in "$roms"/takotakt*.nds; do echo "  $(basename "$r")  $(stat -f %z "$r") octets"; done
    diskutil eject "$cible" > /dev/null && echo "Carte éjectée."
}

revenir() {
    local roms r; roms=$(dossier_des_rom)
    [ -f "$roms/takotakt-avant.nds" ] || non "Pas de takotakt-avant.nds sur la carte : rien à défaire."
    sauver
    local avant; avant=$(reste)
    for r in takotakt takotakt-lab; do [ -f "$roms/$r-avant.nds" ] && mv -f "$roms/$r-avant.nds" "$roms/$r.nds"; done
    dot_clean -m "$roms" 2> /dev/null || true
    remonter
    for r in takotakt takotakt-lab; do
        [ -f "$vers/Games/$r-avant.nds" ] && { cmp -s "$vers/Games/$r-avant.nds" "$roms/$r.nds" || non "$r.nds n'est pas celle d'avant. La sauvegarde : $vers"; }
    done
    [ "$avant" = "$(reste)" ] || non "Autre chose a changé sur la carte. La sauvegarde : $vers"
    echo "Les ROM d'avant sont revenues, relues ; les nouvelles sont dans $vers/Games."
    diskutil eject "$cible" > /dev/null && echo "Carte éjectée."
}

case $quoi in
    sauver) sauver ;;
    essayer) [ $# -ge 2 ] || usage; cible=$(cd "$2" && pwd); essayer ;;
    poser) poser ;;
    revenir) revenir ;;
    *) usage ;;
esac
