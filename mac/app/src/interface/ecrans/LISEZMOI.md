# ecrans : un dossier par écran

`<nom>/Ecran.svelte` se pose seul dans le cadre (`../cadre/LISEZMOI.md`). `importer` (S05), `son` (S20), `modulation` (S22), `effets` (S24), `pas` (S21), `batterie` (S23), `mixage` (S25), `sonotheque` (S26) : chacun a son `LISEZMOI.md`. `reglages` (S27 : `reglages/LISEZMOI.md`) n'est pas une page du cadre. Les lois que dessinent ces écrans (les ondes, les filtres, les enveloppes, les LFO, les courbes des effets) sont recopiées du moteur en TypeScript : une loi changée dans le moteur s'y reporte.

## importer

`Ecran.svelte` (la mise en page), `Projets.svelte` (la carte ou le dossier, la liste), `Console.svelte` (la DS dessinée, et ses deux vrais écrans, en 224 × 168), `Fils.svelte`, `Arrivees.svelte` (ce qui est repris), `CarteR4.svelte`. L'état et les gestes : `../etat/import.svelte.ts`.

- Cocher sert à en importer plusieurs. Rien de coché : le bouton importe celui qu'on regarde, sans fichier (il reste à enregistrer). Plusieurs : un dossier est demandé, chacun y a son `.atelier`, aucun fichier n'est remplacé, et celui qu'on regardait s'ouvre.
- Écouter joue le `.sds` à la place du projet ouvert ; arrêter, choisir une autre ligne ou quitter l'écran rend le moteur au projet ouvert.
- Les écrans de la DS (S28) : `imports.apercu`, l'image des deux l'un sous l'autre ; `undefined` tant qu'elle se dessine (l'écran du haut porte le nom du projet), `null` s'il n'y en a pas (« Pas d'aperçu »). La console les demande quand on regarde un projet lu : un dessin à la fois, le dernier regardé ensuite, huit gardés.
- Sous 1440 px de large, la console laisse sa place, et rien ne se dessine.
- Une seule carte à la fois : la première, si deux sont branchées.
- « Les sons arrivent » : « Poussés » (S26, `pousses.ts`, `sons.svelte.ts`) donne à chaque piste dont le son est un préréglage de la DS, ou en vient (« d'après Chœur »), sa version poussée : du côté Atelier, fader à 0 dB. La batterie arrive telle quelle (la DS n'a pas de kit poussé), comme une piste sans version poussée. Le choix est à l'app, pas au projet.
