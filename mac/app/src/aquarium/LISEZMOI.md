# aquarium : l'écran de l'Atelier sur un iPad

Ce que joue l'Atelier, sur un iPad, sans fil. Trois dessins du Pupitre, tels quels : en grand ce qui passe dans la mini-fenêtre (le réglage qu'on touche, une vue, une annonce, le carton d'une scène) ; dessous, à moitié taille, la pieuvre qui tient les pistes et la roue des scènes. Deux fois plus larges que hauts, ils remplissent à eux trois un écran de quatre sur trois.

**Rien n'est dessiné pour l'iPad.** Une première version avait sa pieuvre à elle, aux bras en tubes, et une bande de cordes : l'utilisateur n'en a pas voulu (« ça dénature complètement par rapport aux autres », 27 décembre 2026). Le trait, la pieuvre, les passages d'un dessin à l'autre sont ceux du Pupitre ; un détail de plus se fait à la source, chez eux tous.

| Fichier                | Quoi                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `page.html`, `page.ts` | la page : la taille, le doigt, la boucle d'images ; elle baisse sa finesse si l'iPad ne suit pas |
| `ecran.ts`             | ce qu'on voit : trois cases, et le morceau qui avance entre deux nouvelles                       |
| `toile-lumiere.ts`     | la troisième toile des dessins (WebGL), au trait de la mini-fenêtre                              |
| `lien.ts`              | la prise vers le Mac, qui se rebranche seule                                                     |
| `nouvelle.ts`          | ce que le Mac dit, soixante fois par seconde, et les deux choses que l'iPad répond               |
| `demo.ts`              | un morceau et des gestes pour rien : la page sans Mac                                            |
| `secours.ts`           | ce qu'iOS 12 n'a pas                                                                             |

- **La fabriquer** : `npm run construire` la met dans `build/app/aquarium/`, en un seul fichier ; `node outils/aquarium.mjs --demo <fichier>`, celle qui joue seule. Elle est ramenée à la syntaxe de 2018, et relue par un analyseur qui n'en connaît pas plus : l'iPad mini 2 s'arrête à iOS 12.5.8 (Safari 12).
- **Qui dit quoi** : `../interface/etat/aquarium.svelte.ts` fait tourner la régie de la mini-fenêtre et écrit les nouvelles ; `../principal/aquarium.ts` les envoie. L'iPad ne reçoit que des nombres et des mots, et dessine lui-même.
- **Le temps** : une image n'attend jamais une nouvelle. Chacune porte l'heure du Mac ; l'iPad garde l'écart de la plus rapide, et fait avancer le morceau tout seul, au tempo. Le Wi-Fi peut hésiter, l'image non.
- **La toile** : chaque bout de trait est une capsule, que la carte graphique remplit ; un contour noir (`cacher`) passe par le pochoir. `essais/app/aquarium-page.test.ts` dessine tout sur les deux toiles et compare.
- **Le doigt** : un, la vue suivante ; deux, le grand dessin seul ou les trois ; trois, la cadence, écrite en haut.
- **Pas vérifié** : la cadence sur un vrai iPad mini 2. Sa puce est environ dix fois plus lente que celle du Mac où elle a été écrite, qui met 0,6 ms par image.

L'app de l'iPad (`mac/ipad/`) est une vitre autour de cette page : elle trouve le Mac et la charge chez lui. Une page changée n'y demande donc rien de neuf.
