# La feuille des sons, en grand

`grille/SonsComplet`, **qui n'est qu'à Expert** (`export const expert = true`, S221) : la fenêtre la referme quand on quitte Expert. Elle s'ouvre par « The map », dans la petite feuille, et par « Varier » et « Croiser » du son en grand (`lieux.ouvrir('sons-complet', 'varier')`). Les familles et les caractères, les tuiles, la carte des sons, Varier et Croiser sur le même écran. Elle prend toute la place sous la barre, qui reste entière : la boucle se lance et s'arrête d'ici. La petite feuille, la seule hors Expert, est `feuilles/sons/`.

- **Écouter n'écrit rien** dans le projet. **Fermer** et Échap rendent le son d'avant. **Choisir** (ou Entrée, ou deux clics sur la carte, un pad ou une tuile) charge ce qu'on écoute : une seule annulation.
- **Varier, Croiser et « Garder dans mes sons »** sont ceux de la Sonothèque : mêmes coins, même graine, même écart, mêmes parts gardées (celles que l'écran Sonothèque a réglées), même « Mes sons ».
- Ouverte avec `'varier'`, la carte Varier est entourée et les flèches vont d'une variation à l'autre ; avec `'croiser'`, le point a la main.
- **La carte** montre un point par son de la piste : les versions poussées suivent leur son (le choix DS | Poussé en haut), les kits ne vont qu'aux pistes qui en sont. Sur une piste d'instrument : 200 points pour les 265 sons. Le cercle « autour de lui » entoure exactement les voisins de la Sonothèque (il s'étire avec le dessin) ; huit d'entre eux au plus ont leur nom. Son dessin ne prend pas la souris (`pointer-events: none`) : un son qu'on écoute change de cercle, et un clic dont l'élément pressé a disparu ne se dit pas. De même pour l'étiquette d'une tuile.

## Les fichiers

- `Feuille.svelte` : les quatre zones, les touches, le focus (la recherche le garde, sauf sur ce qui porte `data-garde-focus`).
- `LeSon.svelte` : le son regardé, sa version, « Garder », « Choisir ».
- `CarteDesSons.svelte` et `carte.ts` : la carte ; `Croiser.svelte` et `croiser.ts`, `Varier.svelte` : les mélanges ; `Curseur.svelte` : « autour de lui » et « Écart » (la glissière des composants n'accepte qu'un réglage du registre).
- `vue.ts` : la vue « SonsComplet ».

## Ce qui est importé, ce qui est recopié

- Importés : `ChoixDeSon`, les familles, les tuiles et le dessin des formes de `feuilles/sons/` (la colonne et la grille sont resserrées par des règles `:global` de `Feuille.svelte`) ; `sonotheque` et la logique de la carte d'`ecrans/sonotheque/`.
- Recopiés : les puces de caractère et le champ de recherche (petite feuille), les pads de variation, les gestes du point et des réglettes (`ecrans/sonotheque/Croiser.svelte`, `Reglette.svelte`), la place des noms (`etiquettes()`), avec un cadre à soi.
- Une différence avec la Sonothèque : aux flèches, le point de Croiser s'arrondit au millième (`auMillieme`), pour que les coins rendent exactement leur son.

## Contre la planche

`node outils/galerie.ts --grille SonsComplet` : l'en-tête 0,00 %, les familles 0,11 %, la recherche 0,74 %, les tuiles 0,00 %, la ligne de la carte 0,60 %. Au-dessus de 1 %, avec `permis` : le son et ses boutons 2,44 % (la planche pousse « Choisir » 6 px au-delà de la marge), la carte 3,27 %, Varier 1,52 %, Croiser 2,90 % (les vrais sons contre des dessins inventés).

Les essais : `essais/unitaires/grille-sons-complet.test.ts` (la carte et le point) et `essais/app/grille-sons-complet.test.ts` (la galerie, puis le vrai moteur) ; dans la fenêtre à deux modes, `essais/app/compo-sons.test.ts` (le son choisi est celui que le moteur tient et qu'on entend, une fois la feuille fermée).
