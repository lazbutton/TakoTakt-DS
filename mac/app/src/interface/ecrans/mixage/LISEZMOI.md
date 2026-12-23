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
- **Le bout du général** (`Bout.svelte`), sous sa chaîne : le coupe-continu (`general.continu`) et le limiteur (`general.limiteur`), chacun une bascule. L'app allume et coupe le premier selon le côté des pistes (`modele/continu.ts`) ; entre les deux il est à l'utilisateur.
- **« Avant pano »** (`AvantPano.svelte`), sous les envois de chaque piste : `tranche.envois_avant`. Allumé (l'import l'allume pour les instruments de la DS), l'écho et la réverbe d'une piste décentrée gardent leur niveau ; sa bulle est la note du registre. La maquette ne l'a pas : il tient dans l'écart entre les envois et le pano, et les cellules restent en face de celles des autres tranches.
- **DS | ATELIER** met les cinq pistes du même côté, en une annulation ; ni l'un ni l'autre n'est allumé si elles
  sont partagées.
- **Côté DS**, la console ne suit que Muet et Écoute seule : envois, « Avant pano », pano, largeur et curseur sont grisés (ils se
  règlent quand même, et valent dès qu'on repasse à l'Atelier).

## Les fichiers

- `Tranche.svelte`, `Chaine.svelte`, `AvantPano.svelte`, `Bout.svelte`, `Retour.svelte`, `Morceau.svelte`.
- `chaine.ts` (les emplacements et la bibliothèque), `courbe.ts` (la réponse de l'égaliseur), `profil.ts` (le dessin
  du morceau), `general.ts` (le spectre empilé, et les bandes qu'on montre) : des fonctions pures, `essais/unitaires/mixage-*.test.ts`.
- « Exporter les pistes » : `atelier.exporter('pistes')`. Les pistes sont prises avant le général : la bulle du bouton
  et l'annonce de la fin le disent.
- Les essais de l'écran : `essais/app/mixage.test.ts` ; la scène de la maquette : `galerie/mixage.ts`.

## La place

La maquette est à 1440 × 900. Plus bas (1180 × 760), le morceau, les écrans et les curseurs se tassent, la chaîne
serre ses lignes et défile. Plus haut, la moitié de ce qu'on gagne va aux curseurs (380 au plus), le reste aux
chaînes.

## Ce que l'écran montre, et ne montre pas

- « Le morceau » est dessiné d'après les notes, les frappes et les volumes, pas d'après le son : le moteur ne rend
  pas le morceau d'avance. Seize mesures au plus. Une piste ou un fût que la scène coupe n'y est pas.
- Une tranche que la scène coupe s'éteint (`atelier.entendues`), et sa bulle le dit ; son bouton Couper montre le muet
  du projet.
- Les spectres sont demandés au moteur en arrivant et rendus en partant (`regarder`). Des 64 bandes du moteur, on
  montre celles de 40 Hz à 16 kHz : la courbe de l'égaliseur tombe dessus.
- Le spectre du général est celui des pistes, chacune pour sa part, à la hauteur de celui du général s'il est dit.
- Le rail citron à gauche du vumètre du général : de combien son limiteur retient le son (plein à 24 dB).

## L'écart avec Mixage.png

Mesuré par `essais/app/cadre.test.ts` (part des points qui diffèrent, à 1440 × 900) :

| Zone                                                  | Écart           | Pourquoi                                                                                |
| ----------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------- |
| Titre et boutons, Écho, Réverbe                       | moins de 0,05 % |                                                                                         |
| Basse, Mélodie                                        | 0,20 et 0,21 %  | « Avant pano » (0,17 % à chaque piste)                                                  |
| Accords, Batterie                                     | 0,30 et 0,31 %  | « Avant pano » ; les spectres et les niveaux de la galerie sont arrondis au dixième     |
| Arpège                                                | 0,47 %          | « Avant pano » ; la maquette dessine une courbe d'égaliseur à une chaîne qui n'en a pas |
| Général                                               | 1,48 %          | les parts des pistes viennent de leurs spectres ; les deux bascules du bout (0,3 %)     |
| Le morceau                                            | 14,7 %          | dessiné d'après les notes ; la maquette le tirait du son                                |
| Barre (le moteur), colonne (les retours et le mixage) | 0,13 et 1,2 %   | la maquette y montre d'autres niveaux qu'aux tranches                                   |

La barre « ce qui joue » a l'écart des autres écrans (le bouton d'enregistrement).
