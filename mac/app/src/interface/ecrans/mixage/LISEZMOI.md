# ecrans/mixage : le morceau et sa console (S25)

`Ecran.svelte` se pose seul dans le cadre : une page sans piste, sans onglets ni dock. En haut : le côté de tout le
morceau (DS | ATELIER) et « Exporter les pistes ». Puis « Le morceau », et huit tranches : les cinq pistes, les deux
retours (Écho, Réverbe), le général.

## Une tranche

De haut en bas : l'écran (spectre et courbe de son égaliseur ; les répétitions de l'écho ou la traîne de la
réverbe ; au général, les spectres des pistes empilés), la chaîne d'effets, les envois (retours : temps et retour,
lieu et durée ; général : intensité et vraie crête), le pano et la largeur (général : plafond et largeur), le curseur
et son vumètre, le volume, couper et écouter seule.

## Les gestes

- **Curseurs et cellules** : ceux de partout (glisser, molette, flèches, double clic pour taper). Un geste vaut une
  annulation.
- **La chaîne** : un clic sur un effet le coupe, le monte, le descend, le retire, ou ouvre l'écran Effets (pistes).
  « + Effet » pose après le dernier. Au clavier (Tab jusqu'à l'effet) : Suppr retire, Option ↑ ↓ déplace.
- **Un retour sans son effet** dit « Vide » (ou le temps de l'écho de la DS) ; un clic le pose.
- **DS | ATELIER** met les cinq pistes du même côté, en une annulation ; ni l'un ni l'autre n'est allumé si elles
  sont partagées.
- **Côté DS**, la console ne suit que Muet et Écoute seule : envois, pano, largeur et curseur sont grisés (ils se
  règlent quand même, et valent dès qu'on repasse à l'Atelier).

## Les fichiers

- `Tranche.svelte`, `Chaine.svelte`, `Retour.svelte`, `Morceau.svelte`.
- `chaine.ts` (les emplacements et la bibliothèque), `courbe.ts` (la réponse de l'égaliseur), `profil.ts` (le dessin
  du morceau), `general.ts` (le spectre empilé) : des fonctions pures, `essais/unitaires/mixage-*.test.ts`.
- `exporter.ts` : « Exporter les pistes », par `fichiers.exporter` (`quoi` 1).
- Les essais de l'écran : `essais/app/mixage.test.ts` ; la scène de la maquette : `galerie/mixage.ts`.

## La place

La maquette est à 1440 × 900. Plus bas (1180 × 760), le morceau, les écrans et les curseurs se tassent, la chaîne
serre ses lignes et défile. Plus haut, la moitié de ce qu'on gagne va aux curseurs (380 au plus), le reste aux
chaînes.

## Ce que l'écran montre, et ne montre pas

- « Le morceau » est dessiné d'après les notes, les frappes et les volumes, pas d'après le son : le moteur ne rend
  pas le morceau d'avance. Seize mesures au plus. Une scène de Live qui coupe une piste ne s'y voit pas.
- Les muets d'une scène ne sont pas dits non plus aux tranches : elles montrent `tranche.muet`.
- Les spectres sont demandés au moteur en arrivant (`ecoute`, `spectres` 1) et rendus en partant. Tant que le moteur
  n'en envoie pas, les écrans restent vides.
- Le spectre du général est celui des pistes, chacune pour sa part, à la hauteur de celui du général s'il est dit.
- La baisse du limiteur n'est pas au protocole : rien ne la montre.

## L'écart avec Mixage.png

Mesuré par `essais/app/cadre.test.ts` (part des points qui diffèrent, à 1440 × 900) :

| Zone                                                  | Écart           | Pourquoi                                                                                  |
| ----------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------- |
| Titre et boutons, Basse, Mélodie, Écho, Réverbe       | moins de 0,05 % |                                                                                           |
| Accords, Batterie                                     | 0,13 et 0,16 %  | les spectres et les niveaux de la galerie sont arrondis au dixième                        |
| Arpège                                                | 0,30 %          | la maquette dessine une courbe d'égaliseur à une chaîne qui n'en a pas                    |
| Général                                               | 1,15 %          | les parts des pistes viennent de leurs spectres ; la maquette les pesait par leurs crêtes |
| Le morceau                                            | 14,7 %          | dessiné d'après les notes ; la maquette le tirait du son                                  |
| Barre (le moteur), colonne (les retours et le mixage) | 0,13 et 1,2 %   | la maquette y montre d'autres niveaux qu'aux tranches                                     |

La barre « ce qui joue » a l'écart des autres écrans (le bouton d'enregistrement).
