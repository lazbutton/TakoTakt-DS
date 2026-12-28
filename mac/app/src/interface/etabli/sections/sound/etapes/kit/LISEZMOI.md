# Les étapes d'un kit : KIT, HIT, FEEL (S425), SAMPLE (S426)

Quatre dossiers voisins, `../kit/`, `../hit/`, `../sample/`, `../feel/`, une page chacun (`<Lieu page="kit:<nom>">`), pour toute piste qui est un kit. Chacune rend à son `Lieu`, sans y toucher, le fil que lui passe la section SOUND (`../../LISEZMOI.md`) et dit ses pages au plan. EFFECTS est l'étape commune (S424).

| Étape  | Ses écrans                                                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| KIT    | les huit verres (`verres`) et elle à la batterie (`joue`) ; au-dessus, les huit kits d'usine                                                 |
| HIT    | HIT, la goutte : TUNE, TONE, DRIVE, NOISE ; TAIL, les ronds dans l'eau : SNAP, DECAY, WIDTH, SPACE                                           |
| SAMPLE | CUT, les ciseaux ; LOAD (`../sample/`)                                                                                                       |
| FEEL   | ALL DRUMS, le parapluie : ENERGY, FILL (`motif.energie`, `motif.relance`), TUNE et DECAY du kit (ses macros 1 et 6) ; à côté, PATTERN (S432) |

- **Le fût choisi** est `futs.choisi` (`etat/futs.svelte.ts`), le même partout : le verre qu'on touche (`verreSous`, `lois.ts`), le rond de la bande, une note d'un clavier le choisissent ; les écrans le lisent.
- **Les gestes** sont dans `gestes.svelte.ts`, d'après les opérations de la fenêtre du Mac. Une des huit molettes écrit l'écart (`fut_huit.*`) qui la mène un cran plus loin **sur ce qu'elle montre** ; un son de la DS joué tel quel passe d'abord en couches, dans la même annulation. KIT prend ce seul fût dans un autre kit (`prendreLaCase`) ; un nom de la rangée, le kit entier (`avant.prendre`, fûts épinglés gardés).
- **À l'arrêt, ce qu'on change s'entend** (`redire`), au plus six fois par seconde ; en lecture, la boucle le joue.
- `tinter()`, appelée en créant un écran : un fût frappé à la main fait tinter son verre et tomber sa goutte.
- **SPACE est un envoi** : il ne change pas l'onde du fût (`ondes.de` se calcule sans les retours), il s'entend au retour Réverbe.
- Un verre se touche sur 39 points de large et 88 de haut sur l'iPhone ; le même fût se prend sur la bande, à 85.
- PATTERN est la grille de COMPOSE (`../../../compose/notes/Grille.svelte`), à la taille d'un écran ; CLEAR la vide.
- **SAMPLE** : charger est celui de la fenêtre du Mac (`modes/zones/futs/samples.svelte.ts` : le sélecteur du système, quatre secondes au plus, plusieurs fichiers vont aux fûts d'après). START et END s'arrêtent l'un devant l'autre et comptent en centièmes entiers. Un fût sans sample montre un ruban vide, qui ne se règle pas. Ce qui ne s'est pas posé se dit sous LOAD (« Not a sound », « No room left »), tant qu'on reste sur ce fût. Pas de micro.

Essais : `essais/unitaires/etabli-kit.test.ts`, `essais/app/etabli-kit.test.ts`, `essais/app/etabli-sample.test.ts`.
