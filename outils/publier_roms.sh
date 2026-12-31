#!/bin/sh
# TakoTakt DS : publier les deux ROM de la DS sur GitHub (BlocksDS installé).
#
#   outils/publier_roms.sh [--essai]
#
# takotakt.nds (TakoTakt DS, avec la nouvelle interface : pieuvre/) et
# takotakt-lab.nds (TakoTakt Lab, l'éditeur de sons) vont ensemble : le Lab enregistre les sons que TakoTakt DS reprend. La
# version est le nombre de commits de HEAD, comme l'app iPhone et la version
# 3DS. Les deux ROM sont recompilées de zéro, puis vont dans la release
# « roms-N » du dépôt (ios/Info.plist : TakoDepot), sur le commit de HEAD, qui
# doit être propre et déjà sur GitHub. Elle n'est jamais la « Latest » : c'est
# celle de l'iPhone, qui ignore les « roms-N ». --essai compile sans rien
# publier.
set -e
cd "$(dirname "$0")/.."

essai=0
[ "$1" = "--essai" ] && essai=1
depot=$(sed -n '/<key>TakoDepot</{n;s/.*<string>\(.*\)<.*/\1/p;}' ios/Info.plist)
version=$(git rev-list --count HEAD)
commit=$(git rev-parse HEAD)
etiquette="roms-$version"
if [ -z "$depot" ]; then
    echo "Le dépôt manque (ios/Info.plist : TakoDepot)." >&2
    exit 1
fi

if [ $essai = 0 ]; then
    # Un fichier pas suivi compte aussi : les Makefile prennent tous les .c.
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

echo "Compilation de la version $version…"
mkdir -p build
journal=build/publier-roms.log
# De zéro, sans « make clean » : à la racine, il viderait tout build/ (les
# maquettes, les autres publications).
rm -rf pieuvre/build/takotakt pieuvre/takotakt.nds labo/build/takotakt-lab labo/arm7/build labo/takotakt-lab.nds
if ! { make -C pieuvre && make -C labo; } > "$journal" 2>&1 || [ ! -s pieuvre/takotakt.nds ] || [ ! -s labo/takotakt-lab.nds ]; then
    tail -20 "$journal" >&2
    echo "La compilation a échoué : $journal" >&2
    exit 1
fi
if grep -qi 'warning' "$journal"; then
    grep -i 'warning' "$journal" | head -10 >&2
    echo "La compilation a des avertissements : $journal" >&2
    exit 1
fi
sortie=build/publier-roms
rm -rf "$sortie"
mkdir -p "$sortie"
cp pieuvre/takotakt.nds "$sortie/takotakt.nds"
cp labo/takotakt-lab.nds "$sortie/takotakt-lab.nds"
somme_ds=$(shasum -a 256 "$sortie/takotakt.nds" | cut -d' ' -f1)
somme_lab=$(shasum -a 256 "$sortie/takotakt-lab.nds" | cut -d' ' -f1)

if [ $essai = 1 ]; then
    echo "Version $version prête dans $sortie/ (rien de publié dans $depot) :"
    echo "  takotakt.nds      $somme_ds"
    echo "  takotakt-lab.nds  $somme_lab"
    exit 0
fi
gh release create "$etiquette" -R "$depot" --target "$commit" --latest=false \
    --title "ROM de la DS, version $version" \
    --notes "$(git log -1 --format=%s HEAD)

Les deux ROM de TakoTakt pour Nintendo DS, à copier sur une carte (une R4, par exemple) ou à ouvrir dans melonDS :

- \`takotakt.nds\` : **TakoTakt DS**, le synthé, l'éditeur d'accords et le séquenceur.
- \`takotakt-lab.nds\` : **TakoTakt Lab**, l'éditeur de sons. Il enregistre ses sons dans \`takotakt/sons/\` sur la carte ; TakoTakt DS les retrouve dans sa vue des sons, famille Carte.

Les deux vont ensemble : prendre les deux ROM de la même version. Voir LISEZMOI.md pour le mode d'emploi et ce qui a été vérifié.

SHA-256 :
- \`takotakt.nds\` : \`$somme_ds\`
- \`takotakt-lab.nds\` : \`$somme_lab\`" \
    "$sortie/takotakt.nds" "$sortie/takotakt-lab.nds"
echo "Version $version publiée : https://github.com/$depot/releases/tag/$etiquette"
