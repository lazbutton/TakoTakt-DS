# voir : le son qu'on règle, à l'œil (S808)

Des fonctions qui se dessinent dans la boîte qu'on leur donne, pour le bras de `son.tranche`. SOUND les montre en bas (`../spectre.ts` les range), COMPOSE en petit (`../../compose/mesures/piece.ts` : l'onde, le filtre, ce qui sort).

```ts
import { lOnde, leFiltre, lEnveloppe, lesLfo, quiBougeQuoi, leSpectreSeul, laSortie } from '../sound/voir';
{ nom: 'le filtre', ...boite, air: [3, 0, 3, 0], dessiner: (X, l, h) => leFiltre(X, l, h, 1) }
```

| Vue                        | Ce qu'on y voit                                                                                  | Au moins |
| -------------------------- | ------------------------------------------------------------------------------------------------ | -------- |
| `lOnde(X, l, h, étape?)`   | deux tours du son après cette étape ; sans étape, tout le son du bras                            | 84 × 40  |
| `leFiltre(X, l, h, page?)` | la courbe sur le spectre, une poignée par filtre allumé ; « page » : le filtre de la page FILTER | 150 × 70 |
| `lEnveloppe(X, l, h)`      | celle de la page ENV, le volume ailleurs ; chaque temps sous son segment                         | 180 × 60 |
| `lesLfo(X, l, h, aller?)`  | les quatre, avec ce qu'ils visent ; un clic mène à leur page                                     | 190 × 93 |
| `quiBougeQuoi(X, l, h, …)` | « LFO 2 → CUTOFF +25 » ; un clic mène au réglage                                                 | 120 × 53 |
| `leSpectreSeul(X, l, h)`   | avant et après les effets : d'un kit, d'une boucle, d'un effet                                   | 150 × 60 |
| `laSortie(X, l, h)`        | la crête de tout le morceau, et la plus haute depuis le début de la lecture                      | 80 × 26  |

- **Rien à demander au moteur.** Une vue qui se dessine regarde (`regarder`, `regarder.svelte.ts`) ; ôtée de l'écran, elle ne regarde plus, 300 ms après (`tenir.ts`). Qui la pose n'a rien à dire, et personne ne regarde pour rien.
- **Laisser 7 unités à gauche et 3 à droite** de `lesLfo` et de `quiBougeQuoi` : le filet du survol passe autour de leurs mots (`autour`, `communs.ts`). Au bord d'une zone, c'est son `air`.
- **« aller »** : où mène un clic. D'office, à la page de SOUND (`aller.ts`) ; posée ailleurs, la vue prend le chemin qu'on lui donne, `({ etape, page, id }) => …`.
- **La courbe du filtre est celle du moteur.** La loi est `../../../ecrans/son/filtre.ts`, comparée au même bruit rendu sans filtre puis avec (`mac/build/compose-voir-filtre.txt`) : 47 réglages, les onze types, 0,6 dB d'écart au pire, au fond d'un creux. Ce qu'elle ne montre pas, parce que cela change à chaque note : l'enveloppe, la note et la force qui déplacent la coupure. Ni la saturation, dont l'effet dépend du niveau.
- **Le spectre du filtre est celui d'avant les effets** : le filtre est avant eux. Une unité de haut vaut autant de décibels pour la courbe que pour le spectre.
- **Tirer** : de côté `coupure`, `voyelle` ou `bouche`, selon le type ; en hauteur la résonance. L'autre axe attend huit unités, pour une main qui tremble. De deux filtres, la poignée la plus proche ; un filtre éteint s'allume.
- **Une largeur qui n'est pas du temps** : sous l'enveloppe, un temps vingt fois plus long ne prend que deux à trois fois plus de place. Ses durées sont celles des réglages ; DECAY (`ampli.longueur`) les multiplie dans le son.
- **Un LFO** défile sous son point jusqu'à trois tours par seconde ; plus vite, ou quand macOS réduit les animations, c'est le point qui court. Au hasard, seul le tour en cours est vrai : on ne montre que lui. Sans fil, le moteur n'en dit rien : calé, il suit le morceau ; libre, il attend.
- **Qui bouge quoi** (`quiBouge`, `../liens.ts`) dit aussi ENV, VEL et KEY → CUTOFF et VEL → VOLUME, qui sont des réglages et non des fils. ENV 1, 2, 3 : VOLUME, FILTER, MOD. Les huit molettes n'y sont pas.
- **Un plateau sur l'onde** n'est pas dans le son : le moteur borne à la pleine échelle ce qu'il montre (`onde`, `mac/moteur/src/mixage/spectre.cpp`), et un filtre poussé la dépasse.
- **Ce que cela coûte** (`mac/build/compose-voir-image-*.txt`) : les cinq vues 0,9 à 1,1 ms, l'onde et la liste comptées trois fois, avec un relevé sur neuf à 1,53 ; celles de COMPOSE, 0,13 à 0,27 ms.
- **Le point de l'enveloppe** attend le message « enveloppes » (57304) de S812 : `ouEnEstLEnveloppe` (`communs.ts`) est un bouchon ; `dIci` (`loi.ts`) lit déjà ce message.

Essais : `essais/unitaires/compose-voir.test.ts`, `essais/app/compose-voir.test.ts`.
