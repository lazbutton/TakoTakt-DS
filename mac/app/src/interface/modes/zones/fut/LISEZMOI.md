# zones/fut : le panneau d'un fût et de son kit (S312)

À la place de `zones/son` quand la piste choisie est un kit. Deux onglets (`futs.onglet`) : le fût choisi, le kit entier. Planches `batterie/Drums`, `DrumsHit`, `DrumsMap`, `DrumsKits`.

| Fichier                          | Quoi                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `Zone.svelte`                    | les onglets, « Shape » (la pièce `forme` si elle est là, sinon le son en grand), « Tout régler », le volet des macros en Expert |
| `LeFut.svelte`                   | ‹ le son ›, la carte, « Vary », « Keep », les huit molettes, puis `LeBas` ou `LaFrappe`                                         |
| `LaCarte.svelte`, `noms.ts`      | la carte des sons ; où s'écrivent les noms des voisins                                                                          |
| `LeSample.svelte`                | à la place de la carte quand le fût joue un sample : son onde, ses deux bords, « Reverse » (S322)                               |
| `LesHuit.svelte`                 | les huit molettes (`modele/futs/huit.ts`) ; en citron, celles que verrouille la frappe tenue                                    |
| `LeBas.svelte`                   | Rumble et Ducks bass (le Kick), Pan et Choked by (les autres), Loops                                                            |
| `LaFrappe.svelte`                | « This hit » : la force, les coups, la chance                                                                                   |
| `LeKit.svelte`, `Epingle.svelte` | ‹ le kit ›, les épingles, les huit macros (celles de `zones/son`), Glue, Humanize, Effects                                      |
| `panneau.svelte.ts`              | `panneau` : tous les gestes, sans écran                                                                                         |
| `disposition.ts`                 | ce que le panneau serre quand la fenêtre est basse ; la carte prend ce qui reste, rien ne défile                                |

- **Glisser** : `panneau.glisser(x, y, geste)` pose le mélange (`sonALaPlace`), molettes gardées ; `lacher` prend le son quand on finit dessus. ‹ › et une case des kits remettent les molettes au repos.
- **Le niveau** : glisser et « Vary » gardent celui que le fût avait (`niveler`, `modele/futs/niveau.ts`), même en finissant sur un son. L'énergie d'un mélange ne se devine pas : il attend que le moteur la dise (`panneau.niveler`, une image ou deux), puis se pose, d'une annulation. Mesuré sur les huit fûts : `essais/unitaires/futs-carte-niveau.test.ts`. ‹ ›, eux, prennent le son à son niveau.
- **Une molette** écrit `fut_huit.*`, ou un verrou de la frappe tenue, qui nomme son fût (`cibleDuFut`). Un double-clic, Suppr ou Option-clic la rendent au son. Sur un son de la DS joué tel quel, la première molette le passe en couches et le dit.
- **Les épingles** valent partout où un kit se charge : `operationCharger` (`ecrans/sonotheque/charger.ts`) les lit, « Vary » compris.
- **MiniLab branché**, ses repères et la molette qu'on tourne se montrent sur l'onglet que mènent ses molettes : le fût (`lieux.manettes.molettesAuFut`), sinon « Kit ».
- **Glue et Ducks bass** passent par `grondement.quantite` pour leur jauge (de 0 à 100 %, 0 au repos) : ce n'est pas le réglage qu'elles écrivent.
- **Un sample** : ‹ › en sort vers un son d'usine, d'une annulation ; le nom du son ouvre un menu, avec « Load a sample… ». Il ne se mêle pas à ses voisins sur la carte. « Keep » le range avec ses octets dans « My drums » (`ecrans/batterie/miens.ts`) : le stockage de l'app tient cinq millions de signes en tout, soit cinq samples de quatre secondes en stéréo ; plein, elle dit « There is no room left to save this drum. » et ne change rien.
