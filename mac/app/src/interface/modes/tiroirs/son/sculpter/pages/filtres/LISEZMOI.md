# modes/tiroirs/son/sculpter/pages/filtres : « Les filtres »

Les deux filtres et les deux enveloppes (S77), d'après `grille/SculpterFiltres`. Le fil du son y mène par « Filtres » et par « Ampli ».

| Fichier                  | Quoi                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `Page.svelte`            | les quatre rangées ; demande le spectre au moteur                                                  |
| `RangeeFiltre.svelte`    | la réponse d'un filtre seul sur le spectre du son, son point (coupure, voyelle ou bouche, et réso) |
| `RangeeEnveloppe.svelte` | l'enveloppe du volume ou du filtre, ses points ; son nom se glisse sur un réglage                  |
| `lois.ts`                | sans Svelte : les réglages de chaque face, ce que fait un type, les barres derrière                |
| `vue.ts`                 | la vue `SculpterFiltres`, contre `grille/SculpterFiltres`                                          |

La seconde face (« ⋯ n de plus ») est la `suite` de `Rangee.svelte`, gardée avec le projet (`sculpter.filtres.face.filtre1`…).

- Filtre 1, derrière : la part du son filtré (« Mélange »).
- Enveloppe du volume, derrière : la courbe de l'attaque, puis l'ampli de la voix (volume, pano, vélocité, molette, longueur du son).
- Enveloppe du filtre, derrière : la courbe de l'attaque. Elle est grisée tant que rien ne la suit.
- La troisième enveloppe (de modulation) et les LFO sont à la page Mouvement.

`barresDuSon` (`lois.ts`) est recopiée de `pages/essentiel/Page.svelte` : la mesure du moteur quand la piste sonne, sinon les raies calculées de la note après les filtres.
