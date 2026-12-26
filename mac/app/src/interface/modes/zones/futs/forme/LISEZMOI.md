# forme : « Shape », la frappe en grand

La pièce `forme` du centre d'un kit (S320 ; planche `batterie/DrumsShape`), quand `futs.vue === 'forme'` : les huit lignes se tassent, et le fût choisi prend la place. De haut en bas : ses pas, qui jouent toujours ; l'onde d'une frappe, couche par couche, telle que le moteur la rend ; quatre cartes (Body, Snap, Noise, Drive : leur niveau, leur matière). À droite, « Vary » et « Keep » du panneau (`zones/fut/panneau.svelte.ts`), et le niveau.

| Fichier           | Quoi                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `lois.ts`         | sans écran : l'échelle du temps (étalée au début), la place de chaque poignée (`poigneesDe`), ce qu'écrit un geste (`tirer`) |
| `forme.svelte.ts` | `forme` : les ondes des couches, les poignées, les cartes ; un geste, une annulation                                         |
| `dessin.ts`       | la toile : les pas du morceau, les couches, le contour du corps, la note qui tombe                                           |
| `Piece.svelte`    | la page, et Échap                                                                                                            |

- **On tire ce qu'on entend, la base s'en déduit** (`baseDe`) : les huit molettes du fût gardent leur écart. Une molette de `modele/futs/huit.ts` qui changerait de loi s'y reporte (`parLesHuit`).
- Revenue à sa place, une poignée rend la valeur exacte. Celle qui tomberait sur une autre s'écarte, sans que son réglage bouge ; son étiquette se met à droite, à gauche, plus haut ou plus bas, là où elle n'en recouvre aucune. Maj : dix fois plus fin. Au clavier, les flèches la mènent comme la main ; Note va de demi-ton en demi-ton.
- **Un fût sans corps** n'a que Length (celle de son bruit) et Snap ; **un sample**, son début, sa fin, Snap et Noise.
- **Un son de la DS joué tel quel** passe en couches au premier geste, dans la même annulation, et on le dit.
- Le dessin garde son échelle tant qu'on tire.
- **La hauteur se partage par `partager`** (`lois.ts`) : dans une petite fenêtre, le bandeau du rythme cède le premier (de 70 à 34), jamais le dessin où l'on tire, qui garde de quoi écrire quatre étiquettes l'une sous l'autre. Les cartes y sont étroites : chaque matière prend la place de son mot.
- **« Sculpter » du menu** ouvre la forme sur un kit ; en Expert, le tiroir du son, que « All controls » ouvre aussi d'ici.

Essais : `essais/unitaires/futs-forme.test.ts` (les 128 sons d'usine, à trois tailles), `essais/app/futs-forme.test.ts`.
