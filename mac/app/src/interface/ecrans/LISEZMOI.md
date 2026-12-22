# ecrans : un dossier par écran

`<nom>/Ecran.svelte` se pose seul dans le cadre (`../cadre/LISEZMOI.md`). `importer` (S05), `son` (S20), `modulation` (S22), `effets` (S24), `pas` (S21), `batterie` (S23), `mixage` (S25) : chacun a son `LISEZMOI.md` ; à venir : `sonotheque` (S26), `reglages` (S27). Les lois que dessinent ces écrans (les ondes, les filtres, les enveloppes, les LFO, les courbes des effets) sont recopiées du moteur en TypeScript : une loi changée dans le moteur s'y reporte.

## importer

`Ecran.svelte` (la mise en page), `Projets.svelte` (la carte ou le dossier, la liste), `Console.svelte` (la DS dessinée ; ses deux écrans attendent S28 : 224 × 168 dans `.ecran`), `Fils.svelte`, `Arrivees.svelte` (ce qui est repris), `CarteR4.svelte`. L'état et les gestes : `../etat/import.svelte.ts`.

- Cocher sert à en importer plusieurs. Rien de coché : le bouton importe celui qu'on regarde, sans fichier (il reste à enregistrer). Plusieurs : un dossier est demandé, chacun y a son `.atelier`, aucun fichier n'est remplacé, et celui qu'on regardait s'ouvre.
- Écouter joue le `.sds` à la place du projet ouvert ; arrêter, choisir une autre ligne ou quitter l'écran rend le moteur au projet ouvert.
- Sous 1440 px de large, la console laisse sa place.
- Une seule carte à la fois : la première, si deux sont branchées.
