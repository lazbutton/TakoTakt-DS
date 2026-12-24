# galerie : les composants, à voir et à essayer

Une page à part, que l'app n'embarque pas. Depuis `mac/app/` :

- `node outils/galerie.ts --ouvrir` la construit et l'ouvre.
- `node outils/galerie.ts` la photographie fenêtre cachée et dit l'écart avec les maquettes, zone par zone. Photos et écarts : `mac/build/galerie/photos/`.

Ses vues : `#elements` (tout, branché), `#planche` (contre `Style.png`), `#Main`, `#Mixage`, `#Importer` (des composants à leur place exacte dans ces maquettes), `#cadence` (30 dessins animés).

## L'écart mesuré, et d'où il vient

La planche : 0,27 % des pixels du module agrandi, moins de 0,01 % ailleurs. Ce qui reste vient du registre, qui a raison sur la maquette : un unisson de 5 voix sur 7 est aux deux tiers de sa jauge (la maquette : 27 %), un demi-ton porte son unité (« 0 dt »), le LFO a huit formes et non six, une voyelle à 35 % s'écrit « É–I ». Les spectres (0,75 et 1,15 %) : les maquettes arrondissent leurs coordonnées au dixième de pixel (arrondies de même, 0,16 et 0,78 %), et les niveaux recopiés ici le sont au dixième de dB. Les captures de la DS de la planche ne sont pas des composants : leur place reste vide, et n'est pas comparée.

`donnees.ts` : les données des maquettes, par leurs formules. `etat.svelte.ts` : les valeurs montrées et le journal des changements, que lisent les essais (`window.galerie`).

## La fenêtre

`grille/` : `#grille-<nom>` montre une vue de la fenêtre, déclarée par un `vue.ts` dans le dossier d'un lieu, d'une feuille ou de la fenêtre (`grille/vues.ts` les trouve). `EnVraiGrille.svelte` pose la fenêtre devant un faux moteur, avec le morceau des maquettes (`morceau.ts`, fait de `mac/maquettes/grille/donnees.json`) ; `Systeme.svelte` refait les éléments de la planche du système à leur place. `node outils/galerie.ts --grille` ne photographie qu'elles ; un nom de plus (`--grille Jouer`), celles qui commencent ainsi. Le mode d'emploi : `../fenetre/LISEZMOI.md`, « Déclarer une vue ».

## La fenêtre à deux modes

`compo/` : `#compo-<nom>` montre une vue de la fenêtre à deux modes (`../modes/`), déclarée par un `vue.ts` qui exporte `VUES_COMPO`, dans le dossier d'une zone, d'un tiroir, d'une feuille ou de la fenêtre (`compo/vues.ts` les trouve). `EnVraiCompo.svelte` pose la fenêtre devant un faux moteur, avec le morceau des planches (`compo/morceau.ts`, fait de `mac/maquettes/compo/donnees.json`), et donne `window.compo` (`atelier`, `modes`, `lieux`, `pont`) aux essais ; `Places.svelte` assemble en places les éléments neufs de `composants/grille/`, là où `compo/Compo` les dessine. `node outils/galerie.ts --compo` ne photographie qu'elles, chacune à la taille de sa planche ; un nom de plus (`--compo Socle`), celles qui commencent ainsi. Le mode d'emploi : `../modes/LISEZMOI.md`, « Déclarer une vue ».
