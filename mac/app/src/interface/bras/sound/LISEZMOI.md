# bras/sound : SOUND, et le dessin qu'on règle (S502)

L'iPhone debout règle un son par ses dessins : un doigt posé sur l'iris tourne la coupure. Des lois sans écran, qui se lisent sur un projet et rendent des opérations du modèle, jamais un message au moteur ; puis ce qu'en font la page (`../pages/sound/`) et ses deux feuilles (`../feuilles/sons/`, `../feuilles/effets/`).

| Fichier                                   | Quoi                                                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `course.ts`                               | le doigt : une demi-course d'un bord à l'autre du dessin, huit choix par traversée ; au bout, le réglage l'attend                  |
| `montre.ts`                               | un réglage tel qu'on le montre (`Montre`) : son mot, sa place, ce qu'on lit, ce qu'il écrit, son dessin et la molette qui s'allume |
| `groupes.ts`                              | les groupes d'une piste, leurs cases (`casesDe`), le réglage que mène le dessin (`mene`), ce que SOUND laisse de côté (`LAISSES`)  |
| `instrument.ts`, `mouvement.ts`, `kit.ts` | les cases : MAIN, OSC, FILTER, ENV ; les LFO et l'enveloppe MOD ; un kit et un fût                                                 |
| `chaine.ts`                               | les huit places de la chaîne d'effets, les quatre molettes de l'effet choisi                                                       |
| `sons.ts`                                 | la liste des sons : douze par page, comme les étoiles du ciel                                                                      |
| `etat.svelte.ts`, `parcours.svelte.ts`    | où l'on est : le groupe, sa page, la place de la chaîne ; la famille qu'on parcourt. Rien ne s'en garde avec le morceau            |
| `mener.ts`                                | un doigt qui règle, d'une case ou du dessin : un seul numéro, un seul « défaire »                                                  |
| `haut.ts`                                 | le dessin du haut et le doigt dessus ; `case.ts` : une case                                                                        |
| `epure.ts`                                | un dessin du Pupitre sans ses cadres, et qui écrit des hertz à la place de ses centièmes                                           |
| `essayer.ts`                              | un doigt dans la liste des sons ou dans le ciel : il entend, et prend en se levant                                                 |

## À savoir

- **Une case sert ailleurs** : `dessinerUneCase` prend en dernier les gestes de qui l'emprunte (CHORDS lui donne les siens).
- **Une `Montre` est une photo** du projet : on la redemande à chaque image. Un geste garde celle du départ et la repasse à `ecrire(place, depart)` : revenir où l'on était rend la valeur exacte, le lien ou les couches d'alors compris. Le même numéro de geste tout du long : un seul « défaire ».
- **Des hertz, des millisecondes** avancent par rapports sans que `course.ts` le sache : la place suit la courbe du registre.
- **Quel dessin** : celui de `pageDe` (`pupitre/pages.ts`), sauf où il n'écrivait pas la valeur. L'enveloppe, le suivi et la force d'un filtre, la FM, ce que mène l'enveloppe MOD se voient sur la marionnette (« FILT ENV TO CUTOFF +36 ») ; l'accord et le niveau d'un oscillateur sur le boulier, qui n'est pas au Pupitre (`Dessin.dessin`). L'iris compte en centièmes : `Dessin.ecrits` donne ses hertz.
- **Plusieurs pages dans un groupe** : OSC a ses trois oscillateurs et la voix, FILTER deux, ENV deux (volume et filtre, puis MOD), LFO quatre. Le mot reste, on le touche une seconde fois.
- **Une case éteinte** (`vain`) ne ferait rien : FM hors du mélange FM, DETUNE d'une voix seule.
- **Le doigt sur le dessin** : glisser règle ce qu'on a choisi, sinon la première case du groupe (CUTOFF pour FILTER, RATE pour LFO) ; un toucher choisit la molette de la colonne touchée. La liste des effets a le même doigt.
- **Un seul cadre à l'écran** : les cartouches des dessins (le nom de la piste, celui du son) sont ôtés par `epure.ts`, sans rien changer dans `pupitre/ecrans/`.
- **La liste des sons** n'écrit rien tant que le doigt ne s'est pas levé sur un nom ou une étoile. Repris par le système, il rend le son d'avant. Prendre un son passe par `prendre.ts` : en sourdine, et pour le bras où était le doigt, même si l'on en touche un autre pendant que le son arrive. Le bras a pu changer de type entre-temps : ni `prendre.ts` ni `essayer.ts` ne donnent alors un instrument à un kit.
- **La chaîne se touche** : choisir, retoucher ouvre la liste, tenir éteint, tirer emmène.
- **Un lien ne s'ôte pas ici** : DEPTH ou AMOUNT à zéro le fait taire, sans claquement. TO passe d'un but à l'autre et rend la quantité si l'on revient.
- **La chaîne** : huit places sur une rangée, chacune large comme un bras, l'effet en quatre lettres. Les noms viennent de `textes/bras-sound.ts`, dans l'ordre de la liste. Un plugin posé sur le Mac se montre et ne se touche pas.
- **Un filtre qui parle** (Formant, AOU) n'a pas de coupure : la seconde case de FILTER est alors VOWEL ou MOUTH, et l'iris s'ouvre comme une bouche. Changer de type garde ce qui menait l'ouverture : un LFO ou une molette passe de la coupure à la bouche, et en revient (`garderLesFils`). Un pas qui verrouille la coupure, lui, ne suit pas : des hertz ne disent pas une bouche.
- **SYNC a trois places** : Off, On, Fast (`lfo.rapide` : seize fois la vitesse, assez pour s'entendre). RATE dit toujours les hertz qu'on entend. START › Once : une seule passe par note.
- **Un réglage de plus au registre** (portée « son ») doit être montré, ou entrer dans `LAISSES` avec sa raison : l'essai le réclame.

Essais : `essais/unitaires/bras-sound.test.ts` (les lois), `essais/app/bras-sound.test.ts` (devant le vrai moteur ; ses photos dans `mac/build/bras-photos/`).
