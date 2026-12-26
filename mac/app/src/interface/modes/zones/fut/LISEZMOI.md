# zones/fut : le panneau d'un fût et de son kit (S312)

À la place de `zones/son` quand la piste choisie est un kit. Deux onglets (`futs.onglet`) : le fût choisi, le kit entier. Planches `batterie/Drums`, `DrumsHit`, `DrumsMap`, `DrumsKits`.

| Fichier                          | Quoi                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `Zone.svelte`                    | les onglets, « Shape » (la pièce `forme` si elle est là, sinon le son en grand), « Tout régler », le volet des macros en Expert |
| `LeFut.svelte`                   | ‹ le son ›, la carte, « Vary », « Keep », les huit molettes, puis `LeBas` ou `LaFrappe`                                         |
| `LaCarte.svelte`, `noms.ts`      | la carte des sons ; où s'écrivent les noms des voisins                                                                          |
| `LeSample.svelte`                | l'onde du sample, à la place de la carte : son début, sa fin, à l'envers (S322)                                                 |
| `samples.svelte.ts`              | `samples` : des fichiers aux fûts, lâchés sur une ligne ou choisis dans une boîte                                               |
| `LesHuit.svelte`                 | les huit molettes (`modele/futs/huit.ts`) ; en citron, celles que verrouille la frappe tenue                                    |
| `LeBas.svelte`                   | Rumble et Ducks bass (le Kick), Pan et Choked by (les autres), Loops                                                            |
| `LaFrappe.svelte`                | « This hit » : la force, les coups, la chance                                                                                   |
| `LeKit.svelte`, `Epingle.svelte` | ‹ le kit ›, les épingles, les huit macros (celles de `zones/son`), Glue, Humanize, Effects                                      |
| `panneau.svelte.ts`              | `panneau` : tous les gestes, sans écran                                                                                         |
| `disposition.ts`                 | ce que le panneau serre quand la fenêtre est basse ; la carte prend ce qui reste, rien ne défile                                |

- **Glisser** : `panneau.glisser(x, y, geste)` pose le mélange (`sonALaPlace`), molettes gardées ; `lacher` prend le son quand on finit dessus. ‹ › et une case des kits remettent les molettes au repos.
- **Le niveau d'un mélange** se corrige quand l'énergie vraie arrive avec l'onde (`niveler`), dans la même annulation.
- **Un sample** (S322) : le dossier, à côté de « Keep », ouvre la boîte (« Load a sample… ») ; le premier fichier va au fût choisi, les suivants aux lignes d'après. ‹ › et une case des kits en sortent, d'une annulation. « Keep » cuit Tune et Decay dans le sample (`sampleCuit`) et le range dans « My drums », avec ses octets : le stockage de l'app tient cinq samples de quatre secondes en stéréo ; plein, il le dit et ne garde rien. Sur la carte, un sample a sa place et ne se mêle à rien (`SUR_UN_SAMPLE`).
- **Une molette** écrit `fut_huit.*`, ou un verrou de la frappe tenue, qui nomme son fût (`cibleDuFut`). Un double-clic, Suppr ou Option-clic la rendent au son. Sur un son de la DS joué tel quel, la première molette le passe en couches et le dit.
- **Les épingles** valent partout où un kit se charge : `operationCharger` (`ecrans/sonotheque/charger.ts`) les lit, « Vary » compris.
- **MiniLab branché**, ses repères et la molette qu'on tourne se montrent sur l'onglet que mènent ses molettes : le fût (`lieux.manettes.molettesAuFut`), sinon « Kit ».
- **Glue et Ducks bass** passent par `grondement.quantite` pour leur jauge (de 0 à 100 %, 0 au repos) : ce n'est pas le réglage qu'elles écrivent.
