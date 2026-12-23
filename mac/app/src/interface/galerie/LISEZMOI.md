# galerie : les composants, à voir et à essayer

Une page à part, que l'app n'embarque pas. Depuis `mac/app/` :

- `node outils/galerie.ts --ouvrir` la construit et l'ouvre.
- `node outils/galerie.ts` la photographie fenêtre cachée et dit l'écart avec les maquettes, zone par zone. Photos et écarts : `mac/build/galerie/photos/`.

Ses vues : `#elements` (tout, branché), `#planche` (contre `Style.png`), `#Main`, `#Mixage`, `#Importer` (des composants à leur place exacte dans ces maquettes), `#cadence` (30 dessins animés), `#cadre-Main`, `#cadre-Importer`, `#cadre-Sonotheque` (et les autres écrans) (le vrai cadre et le vrai écran devant un faux moteur et une fausse carte, `EnVrai.svelte`, dans l'état des maquettes ; un écran nouveau s'y compare en ajoutant ses zones à `VUES_DU_CADRE` d'`outils/galerie.ts`).

## L'écart mesuré, et d'où il vient

La planche : 0,27 % des pixels du module agrandi, moins de 0,01 % ailleurs. Ce qui reste vient du registre, qui a raison sur la maquette : un unisson de 5 voix sur 7 est aux deux tiers de sa jauge (la maquette : 27 %), un demi-ton porte son unité (« 0 dt »), le LFO a huit formes et non six, une voyelle à 35 % s'écrit « É–I ». Les spectres (0,75 et 1,15 %) : les maquettes arrondissent leurs coordonnées au dixième de pixel (arrondies de même, 0,16 et 0,78 %), et les niveaux recopiés ici le sont au dixième de dB. Les captures de la DS de la planche ne sont pas des composants : leur place reste vide, et n'est pas comparée.

`donnees.ts` : les données des maquettes, par leurs formules. `etat.svelte.ts` : les valeurs montrées et le journal des changements, que lisent les essais (`window.galerie`).

## La nouvelle interface

`grille/` : `#grille-<nom>` montre une vue de la nouvelle interface, déclarée par un `vue.ts` dans le dossier d'un lieu, d'une feuille ou de la fenêtre (`grille/vues.ts` les trouve). `EnVraiGrille.svelte` pose la nouvelle fenêtre devant un faux moteur, avec le morceau des maquettes (`morceau.ts`, fait de `mac/maquettes/grille/donnees.json`) ; `Systeme.svelte` refait les éléments de la planche du système à leur place. `node outils/galerie.ts --grille` ne photographie qu'elles ; un nom de plus (`--grille Jouer`), celles qui commencent ainsi. Le mode d'emploi : `../fenetre/LISEZMOI.md`, « Déclarer une vue ».
