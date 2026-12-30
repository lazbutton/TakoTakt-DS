# motion : les LFO et les liens (S423)

À gauche le bateau, un des quatre LFO ; à droite la marionnette, un des quatre liens. Les deux dessins sont ceux du Pupitre, tels quels.

| Fichier     | Quoi                                                                                                        |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| `liens.ts`  | un lien : les fils d'une même source vers un même but ; en poser, changer, doser (des opérations du modèle) |
| `lfo.ts`    | la forme et la vitesse d'un LFO ; où il en est entre deux mots du moteur (`Suite`)                          |
| `pages.ts`  | ce que lisent les deux dessins ; `Mouvement`, ce que le moteur dit des modulations                          |
| `gestes.ts` | les huit molettes, REMOVE                                                                                   |

- **Un lien n'est pas un fil.** Un vibrato, dans le morceau, a trois fils (la hauteur de chaque oscillateur) ; ici, c'est un lien, « LFO 2 TO PITCH », et ses trois fils se règlent d'un bloc. Les fils des huit molettes (`macro1` à `macro8`) n'en sont pas : BODY les règle.
- **Quatre au plus.** Environ un son d'usine sur six en a davantage : les quatre premiers se montrent, les autres restent dans le morceau et s'entendent. Quand les quatre sont pris, rien ne se pose, et elle montre son plateau.
- **Jamais deux fois la même source au même but** : en tournant FROM ou TO, on saute ce qui ferait double.
- **Un but qui ne ferait rien ne se propose pas** : WAVE sans table ni torsion, WIDTH d'une voix seule (`ciblesDe`). Un but que l'écran ne propose pas (la FM, le réglage d'un effet, posé sur le Mac) se lit sous son nom, se dose et se retire. CUTOFF mène ce qui ouvre le filtre : la voyelle d'un Formant ou la bouche d'un AOU, sous leur nom, quand il n'a pas de coupure.
- **AMOUNT et DEPTH** vont d'un point par cran ; vers PITCH, d'un dixième jusqu'à 5 : cent pour cent y font des octaves. Changer de but garde la quantité, sauf en passant à une hauteur ou en en revenant ; dans un même glissé, y revenir la rend.
- **RATE, touchée**, passe de calée (des divisions) à libre (des hertz), à la même vitesse ; tournée, elle reste de son côté. Libre et rapide (« Fast », seize fois), elle dit les hertz qu'on entend ; les trois allures passent par `allerA` (`lfo.ts`).
- **Le moteur mène les dessins** : `regarder({ sondes })`, puis `atelier.regards.modulations`. Le bateau reçoit un pas où ses vagues en sont là (`pasDuBateau`), la marionnette un pas où son premier LFO vaut cela (`pasDeLaMarionnette`). Le moteur ne dit que les LFO et le suiveur : une enveloppe, une vélocité, une molette bougent d'après la partition, comme dans la mini-fenêtre. Un LFO dont aucun fil ne se sert ne tourne pas dans le moteur : le bateau suit alors le morceau.
- **Un mot que le dessin n'a pas** (LFO 3, DECAY pour le bateau, « 5.2 HZ ») passe par `Page.dits` (`pupitre/pages.ts`) : `pupitre/dessin.ts` le glisse dans la liste du dessin le temps d'une image.

Essais : `essais/unitaires/etabli-motion.test.ts`, `essais/app/etabli-motion.test.ts` (la coupure mesurée au spectre).
