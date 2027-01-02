# Le tour en six gestes (S829)

Au premier lancement, l'app se montre : lire, écrire un pas, changer un son, tourner un réglage, lancer une section,
exporter. Chaque étape attend le geste, montre où le faire d'un trait, et passe à la suivante dès que la main est levée.
`SKIP` le quitte ; `Help › Take the tour` le reprend à l'étape où on l'a quitté (au début s'il est allé au bout).

- `loi.ts` : les étapes, les cibles de chacune (par leur nom, le premier à l'écran), quand le geste est fait, où se pose
  la carte. Sans écran : `essais/unitaires/compose-tour.test.ts`.
- `etat.svelte.ts` : `tour.commencer()`, `sauter()`, `finir()`. Il relève dix fois par seconde ; rien ne tourne hors
  d'un tour.
- `dessus.ts` : la carte et le trait, par-dessus tout (`../page.ts`, « dessus »).
- `exemple.ts` : le morceau d'exemple (House, une basse, les sections GROOVE et BREAK).

**Le morceau d'exemple est prêté** (`atelier.preter`) : le nôtre garde son fichier, ses annulations et l'endroit où l'on
en était, et revient tel quel. Rien de l'exemple ne s'écrit. Un autre morceau ouvert pendant le tour l'arrête.

**Premier lancement** : le tour part si `menu.tour` du pont est vrai et que `localStorage['tour.vu']` n'est pas posé.
Dans un essai, il faut `ATELIER_TOUR=1` : sans cela aucun essai ne le voit.

Une étape de plus ou une cible renommée se change dans `loi.ts` ; les mots, dans `textes/compose-tour.ts`.
