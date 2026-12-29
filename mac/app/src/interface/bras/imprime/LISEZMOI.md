# bras/imprime : les bras du Mac

Un bras joué par un plug-in n'a pas le sien sur un téléphone. Il joue ce que le Mac en a imprimé (`contrats/PROJET.md`, « Un bras imprimé »), ou à défaut ses propres voix. L'écran dit lequel, sous le nom du bras dans TRACKS et sous celui du son dans SOUND. Un bras ordinaire ne dit rien.

| Ce qu'on lit         | Ce qu'on entend                                                              |
| -------------------- | ---------------------------------------------------------------------------- |
| `PRINTED`            | l'impression, effets compris                                                 |
| `PRINTED, CHANGED`   | l'impression encore ; son son ou le tempo ont changé depuis                  |
| `PRINTED: NOT HEARD` | la même, trois secondes durant : ce qu'on vient de régler ne s'y entend pas  |
| `OWN SOUND`          | ses voix : ses notes ont changé, ou la variation qui joue n'est pas imprimée |
| `NO PLUG-IN`         | ses voix : il n'a pas d'impression                                           |

- `loi.ts`, sans écran : le cas d'un bras (`casDuBras`), ce qui ne s'y entend pas (`estMuet`), son plug-in parti (`plugInParti`).
- `imprime.svelte.ts` suit le morceau et l'annonce : un bocal, à la place du dessin du haut. « Défaire » ne s'annonce pas.
- **Un geste muet** : le bocal dit `PRINTED`, et le toucher ôte l'impression (`imprime.sortir`), en un « défaire ». Une fois par passage sur ce bras ; ensuite, seuls les mots sous le nom le redisent. MORE a la même sortie, `OWN SOUND`. Rien ne s'ôte jamais tout seul.
- **Un autre son, une variante** s'entendent, mais emportent le plug-in posé sur le Mac : le bocal le dit (`PLUG-IN OUT`).
- **Un autre tempo que celui de l'impression** : la hauteur reste juste, mais le son hache à chaque double croche. Le bocal le dit une fois par morceau (`NEW TEMPO`) ; OWN SOUND, dans MORE, rend au bras ses voix, qui suivent le tempo.
- **COMPARE s'éteint** sur un bras qui joue son impression : le son d'avant, sans son plug-in, ferait entendre autre chose que ce qu'on entendait.
- **Un geste qui ne change pas le morceau** et ne s'entendrait pas se dit par `imprime.direMuet(tranche)`. Il n'y en a pas aujourd'hui (mesuré geste par geste par la session du moteur, `moteur/essais/embarque/imprime.cpp`) : FILTER, ECHO, CRUSH, SPACE, STUTTER, WASH et BREAK agissent sur les boucles comme sur des voix, ROLL ne fait rouler que la caisse.
- **Le clavier** joue les voix du bras, imprimé ou non.

Essais : `essais/unitaires/bras-imprime.test.ts`, `essais/app/bras-imprime.test.ts` (devant le vrai moteur) ; les photos, `mac/build/bras-photos/imprime-…`.
