#!/bin/sh
# TakoTakt DS : publier la version 3DS sur GitHub (Docker lancé).
#
#   outils/publier_3ds.sh [--essai]
#
# La version est le nombre de commits de HEAD, comme l'app iPhone. L'app est
# recompilée de zéro (outils/trois_ds.sh), puis takotakt.3dsx va dans la
# release « 3ds-N » du dépôt (ios/Info.plist : TakoDepot), sur le commit de
# HEAD, qui doit être propre et déjà sur GitHub. Elle n'est jamais la
# « Latest » : c'est celle de l'iPhone, qui ignore les « 3ds-N ». --essai
# compile sans rien publier.
set -e
cd "$(dirname "$0")/.."

essai=0
[ "$1" = "--essai" ] && essai=1
depot=$(sed -n '/<key>TakoDepot</{n;s/.*<string>\(.*\)<.*/\1/p;}' ios/Info.plist)
version=$(git rev-list --count HEAD)
commit=$(git rev-parse HEAD)
etiquette="3ds-$version"
if [ -z "$depot" ]; then
    echo "Le dépôt manque (ios/Info.plist : TakoDepot)." >&2
    exit 1
fi

if [ $essai = 0 ]; then
    # Un fichier pas suivi compte aussi : le Makefile prend tous les .c.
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
journal=build/publier-3ds.log
if ! { outils/trois_ds.sh clean && outils/trois_ds.sh; } > "$journal" 2>&1 || [ ! -s takotakt.3dsx ]; then
    tail -20 "$journal" >&2
    echo "La compilation a échoué : $journal" >&2
    exit 1
fi
somme=$(shasum -a 256 takotakt.3dsx | cut -d' ' -f1)

if [ $essai = 1 ]; then
    echo "Version $version prête : takotakt.3dsx, $somme (rien de publié dans $depot)."
    exit 0
fi
gh release create "$etiquette" -R "$depot" --target "$commit" --latest=false \
    --title "Version 3DS, $version (prototype)" \
    --notes "$(git log -1 --format=%s HEAD)

TakoTakt pour Nintendo 3DS et 2DS, une app native (homebrew). **Prototype** : voir LISEZMOI.md, « Sur la 3DS (prototype) », pour ce qui a été vérifié.

1. Copier \`takotakt.3dsx\` dans le dossier \`3ds/\` de la carte SD, puis l'ouvrir depuis le Homebrew Launcher.
2. Pour le son, il faut \`3ds/dspfirm.cdc\`, à extraire de sa propre console (menu Rosalina de Luma3DS, ou l'app DSP1). Sans lui, l'app marche en silence.

SHA-256 : \`$somme\`" \
    takotakt.3dsx
echo "Version $version publiée : https://github.com/$depot/releases/tag/$etiquette"
