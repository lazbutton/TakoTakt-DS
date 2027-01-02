# La ligne (S827)

Entre la règle d'accords et la grille : le bras et la section, IDEA, VARY, le dé, 1 2 4 8 BARS, PATTERN, SELECT, la corbeille. Les lettres n'y sont plus. Sur une boucle attrapée : SHUFFLE et CATCH à la place d'IDEA et de VARY.

| Fichier              | Quoi                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| `piece.ts`           | la ligne, ce qu'elle dit quand l'app propose, PATTERN sur place ; Échap rend, Entrée garde          |
| `tirage.svelte.ts`   | `tirage` : VARY et le dé. `demander('vary')` ou une sorte de dé, `autre()`, `garder()`, `revenir()` |
| `arranger.svelte.ts` | `arrangement` : ARRANGE. Pose `carte.arranger`, et sa proposition sur la carte (`../carte/`)        |
| `vue.svelte.ts`      | ce qu'elle montre, en valeurs simples (un fader qu'on tire ne la refait pas) ; ce qui s'y ouvre     |
| `dit.svelte.ts`      | le mot qui passe au bout : pourquoi rien ne s'est proposé                                           |

- **Un dé ailleurs** (la règle d'accords, la chaîne du son, le nom d'une section) : `tirage.demander('accords')`, `'effets'`, `'section'`. La ligne dit alors KEEP, ANOTHER, BACK, d'où que vienne la demande.
- **Une seule proposition à la fois** : VARY et le dé attendent où attend IDEA (`enAttente`) ; demander l'une rend l'autre. Une autre section, un autre bras, un autre lieu la rendent aussi.
- **KEEP** : les `etapes` dans l'ordre, sous un même numéro de geste. Pour ARRANGE, une seule opération, sans numéro.
- **ARRANGE ne s'entend pas** avant KEEP : il se dessine. Le morceau change pendant qu'il attend : il s'en va.
- **Des effets qui changent** passent par `atelier.enSourdine` : sinon une note tenue lâche une bouffée d'aigus.
- **Ce qui est au bras, pas à la section** (`../partout.svelte.ts`) : PATTERN, CATCH, l'énergie d'un kit changent toutes ses sections, et le disent, « IN EVERY SECTION », quand il joue ailleurs aussi. HITS et OVER n'écrivent que le motif de la section. Un réglage du bras de plus dans COMPOSE lit `partout.la`.
- **Un bras lancé à la main dans LIVE** revient à sa section quand KEEP y écrit son motif (`rendreALaSection`, `../../rec/section.ts`) : VARY et un rythme, le leur ; le dé d'une section, ceux qu'il récrit ; ARRANGE, tous. Proposer ne le reprend pas.
- **⌘Z** rend d'abord ce qui attend, ARRANGE compris (`annulation.suivre`, `etabli/defaire.ts`).
- **Sous 540 unités** (la banque est ouverte), la ligne se serre : le bras sans sa section, pas de BARS.

Essais : `essais/app/compose-ligne.test.ts` ; les lois, `essais/unitaires/compose-oreille.test.ts`.
