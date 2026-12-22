# ecrans/modulation : les modulations d'une piste (S22)

`Ecran.svelte` se pose seul dans le cadre. En haut : un LFO (`Lfo`, `Dessin`), le suiveur (`Suiveur`) et le fil
choisi (`Lien`). Dessous : la grille (`Grille`), une ligne par source, une colonne par réglage. La batterie n'a ni
LFO ni grille (le moteur ne mène pas ses fûts) : il lui reste le suiveur.

## Les gestes

**La grille.** Un clic sur une case vide pose un fil (25 %, 1 % pour une hauteur) ; glisser dose (200 points pour
toute la course, Maj pour le dixième), et pose à partir de zéro sur une case vide ; Option-clic ou Suppr retire ;
double clic ou Entrée tape la quantité. Au clavier : les flèches, Début, Fin ; + et −, Page ; la molette dose la
case tenue. « Sources | Macros » change les lignes. Les fils hors des seize colonnes sont dits sous la grille.
Un geste vaut une seule annulation.

**Le dessin d'un LFO.** Quand sa forme est « Dessin » : un clic pose un point sur la grille de l'aimant, on le
glisse, Option-clic ou Suppr le retire, glisser un segment le courbe. « Dessiner » peint des paliers, case par case.
Au clavier : Tab jusqu'à un point, les flèches, Page pour la courbure, Entrée ajoute. Passer au dessin part de la
forme qu'on avait.

**Retirer un fil pendant qu'une note sonne** ramène d'abord sa quantité à zéro, attend que le moteur y glisse
(le lissage du fil plus 30 ms, 50 au moins), puis l'ôte, du même geste (`fils.ts`).

## Les fichiers

- `lois.ts` : ce que l'écran calcule, sans Svelte : les lois du moteur (formes, segments, courbes et sens d'un fil,
  suiveur), la grille (lignes, colonnes, noms), les gestes sur les points. `essais/unitaires/modulation-lois.test.ts`.
- `fils.ts` : poser, doser, retirer, dessiner, par `atelier`. `essais/unitaires/modulation.test.ts`.
- `ecoute.ts` : les frappes que le suiveur écoute, tirées du projet.
- `Vers`, `Borne`, `Reglette`, `Trace`, `traces.ts` : les cellules et les petits dessins propres à l'écran.

Tout vient du registre : un réglage ajouté au LFO, au suiveur ou aux fils apparaît sans toucher à l'écran (au LFO,
sur la ligne sous les cellules), une colonne ou une ligne ajoutée à la grille aussi.

## Ce que les écrans montrent, et ne montrent pas

- La courbe du suiveur et celle du fil sont calculées ici d'après le projet et les lois du moteur : ce ne sont pas
  des mesures. Elles ne comptent ni le lissage, ni le décalage d'une autre source.
- Les éclats du suiveur sont une illustration des frappes, pas l'onde du son.
- La forme « Hasard » est un exemple : le moteur tire au sort à chaque note.
- La tête de lecture d'un LFO ne se montre que s'il est calé sur le morceau (départ « Libre » avec synchro, ou
  « Mesure ») : parti d'une note, sa place n'est pas connue de l'interface.
- « Stéréo » est sans effet dans le moteur pour l'instant ; le registre fabriqué ne le dit pas.

## L'écart avec Modulation.png

Mesuré par `essais/app/cadre.test.ts` (part des points qui diffèrent, à 1440 × 900) : LFO 1,3 %, suiveur 2,1 %,
fil 2,0 %, grille 1,0 %.

- **LFO** : une ligne « Phase » que la maquette ne montre pas ; « Vitesse » montre les divisions (synchro) et non
  une jauge.
- **Suiveur** : les éclats sont dessinés d'après les frappes, pas d'après l'onde d'un kick.
- **Fil** : la courbe suit la loi du moteur : avec « via Mac. 1 » à 64 %, elle monte à 526 Hz et non à 810, sa
  borne ; « Via » montre ses seize sources.
- **Grille** : les noms des colonnes et quelques lignes, à un point près (arrondis de mise en page).
