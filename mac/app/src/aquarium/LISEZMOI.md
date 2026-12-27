# aquarium : l'écran de l'Atelier sur un iPad

Ce que joue l'Atelier, sur un iPad, sans fil. Trois dessins du Pupitre, tels quels : en grand ce qui passe dans la mini-fenêtre (le réglage qu'on touche, une vue, une annonce, le carton d'une scène) ; dessous, à moitié taille, la pieuvre qui tient les pistes et la roue des scènes. Deux fois plus larges que hauts, ils remplissent à eux trois un écran de quatre sur trois.

**Rien n'est dessiné pour l'iPad.** Une première version avait sa pieuvre à elle, aux bras en tubes, et une bande de cordes : l'utilisateur n'en a pas voulu (« ça dénature complètement par rapport aux autres », 27 décembre 2026). Le trait et la pieuvre sont ceux du Pupitre ; un détail de plus se fait à la source, chez eux tous.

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
- **La toile** : chaque bout de trait est une capsule, que la carte graphique remplit. Les dessins cachent sans cesse ce qui est derrière (`cacher`), et s'arrêter à chaque cache coûterait plus que tracer : une image part d'un coup, à sa fin : les photos, les caches, chacun à son rang dans la profondeur, puis tous les traits. `essais/app/aquarium-page.test.ts` dessine tout sur les deux toiles et compare.
- **D'un dessin à l'autre** : d'un coup. La pieuvre y passait comme dans la mini-fenêtre (l'encre, la page tournée…) ; l'utilisateur a fait retirer ces passages de l'iPad (27 décembre 2026), pas de la mini-fenêtre. La toile sait encore les peindre, et l'essai les compare toujours : celui qui s'en va est une photo, prise une fois, celui qui vient se trace à l'écran, caché là où le geste n'est pas encore passé (peindre dans une image à part à chaque image, ou envoyer un masque en route, fait attendre dix millisecondes à cette puce).
- **Le moteur d'iOS 12** : lent là où celui du Mac ne l'est plus. `outils/ios12.mjs` réécrit le programme de la page (un tableau s'y lit par ses rangs, sans itérateur) ; les dessins, eux, ne changent pas d'un mot. Ce qui sert à tous est écrit pour lui : un tableau de moins par point (`toile-lumiere.ts`), rien qui se recalcule (`tete`, `adoucir`, `bezier`, `arc` dans `ecrans/`). Un dessin neuf qui rame : c'est presque toujours son calcul, pas la carte graphique.
- **Le doigt** : un, la vue suivante ; à l'arrêt, la pieuvre le suit des yeux (`viser`, sur l'iPad même : le Mac ne sait pas où il est) et rit quand on touche (c'est le Mac qui le dit, comme pour la vue suivante) ; deux, le grand dessin seul ou les trois ; trois, la cadence, écrite en haut.
- **La cadence, sur un vrai iPad mini 2** (27 décembre 2026, écran entier, 2048 × 1536, les trois dessins) : soixante images par seconde. Le calcul d'une image prend 7 ms au milieu, et 57 images par seconde au moins sortent pour 174 dessins sur 175 mis en grand ; le chat, qui ne passe que deux secondes, en sort 49. Avant la réécriture, 13 ms au milieu, 18 dessins sous 50, et 14 images par seconde pour le tunnel. Branché à l'Atelier par le Wi-Fi, un morceau en lecture : de 54 à 60, les messages n'y prennent que 0,3 ms chacun. Trois doigts sur l'écran l'écrivent.

L'app de l'iPad (`mac/ipad/`) est une vitre autour de cette page : elle trouve le Mac et la charge chez lui. Une page changée n'y demande donc rien de neuf.
