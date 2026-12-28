# bras/sound : SOUND, et le dessin qu'on règle (S502)

L'iPhone debout règle un son par ses dessins : un doigt posé sur l'iris tourne la coupure. Ici, d'abord des lois sans écran ; elles se lisent sur un projet et rendent des opérations du modèle, jamais un message au moteur.

| Fichier                                   | Quoi                                                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `course.ts`                               | le doigt : une demi-course d'un bord à l'autre du dessin, huit choix par traversée ; au bout, le réglage l'attend                  |
| `montre.ts`                               | un réglage tel qu'on le montre (`Montre`) : son mot, sa place, ce qu'on lit, ce qu'il écrit, son dessin et la molette qui s'allume |
| `groupes.ts`                              | les groupes d'une piste, leurs cases (`casesDe`), le réglage que mène le dessin (`mene`), ce que SOUND laisse de côté (`LAISSES`)  |
| `instrument.ts`, `mouvement.ts`, `kit.ts` | les cases : MAIN, OSC, FILTER, ENV ; les LFO et l'enveloppe MOD ; un kit et un fût                                                 |
| `chaine.ts`                               | les huit places de la chaîne d'effets, les quatre molettes de l'effet choisi                                                       |
| `sons.ts`                                 | la liste des sons : douze par page, comme les étoiles du ciel                                                                      |

## À savoir

- **Une `Montre` est une photo** du projet : on la redemande à chaque image. Un geste garde celle du départ et la repasse à `ecrire(place, depart)` : revenir où l'on était rend la valeur exacte, le lien ou les couches d'alors compris. Le même numéro de geste tout du long : un seul « défaire ».
- **Des hertz, des millisecondes** avancent par rapports sans que `course.ts` le sache : la place suit la courbe du registre.
- **Quel dessin** : celui de `pageDe` (`pupitre/pages.ts`), sauf où il n'écrivait pas la valeur. L'enveloppe, le suivi et la force d'un filtre, la FM, ce que mène l'enveloppe MOD se voient sur la marionnette (« FILT ENV TO CUTOFF +36 ») ; l'accord et le niveau d'un oscillateur sur le boulier, qui n'est pas au Pupitre (`Dessin.dessin`). L'iris compte en centièmes : `Dessin.ecrits` donne ses hertz.
- **Plusieurs pages dans un groupe** : OSC a ses trois oscillateurs et la voix, FILTER deux, ENV deux (volume et filtre, puis MOD), LFO quatre. Le mot reste, on le touche une seconde fois.
- **Une case éteinte** (`vain`) ne ferait rien : FM hors du mélange FM, DETUNE d'une voix seule.
- **Un lien ne s'ôte pas ici** : DEPTH ou AMOUNT à zéro le fait taire, sans claquement. TO passe d'un but à l'autre et rend la quantité si l'on revient.
- **La chaîne** : huit places sur une rangée, chacune large comme un bras, l'effet en quatre lettres. Les noms viennent de `textes/bras-sound.ts`, dans l'ordre de la liste. Un plugin posé sur le Mac se montre et ne se touche pas.
- **Un réglage de plus au registre** (portée « son ») doit être montré, ou entrer dans `LAISSES` avec sa raison : l'essai le réclame.

Essai : `essais/unitaires/bras-sound.test.ts`.
