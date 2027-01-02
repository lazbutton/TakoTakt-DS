# La carte du morceau (S820)

Tous les bras par toutes les sections : qui joue où, et la tête de lecture dessus. La maquette fait foi (`outils/maquette_compose/vivant.js`, `carte` ; les planches 01, 04, 08 et 09).

| Fichier            | Quoi                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| `piece.ts`         | ses cinq zones, et leurs cibles                                                                                 |
| `loi.ts`           | sans écran : les colonnes, ce que montre une case, où l'on coupe, où tombe ce qu'on range                       |
| `entendu.ts`       | ce qu'on entend d'une section après un geste : où en sont ses motifs et ses accords ; quelles sections changent |
| `gestes.svelte.ts` | ce qu'on y fait, un « défaire » chacun ; le clic droit ; ce qu'on tient                                         |
| `vue.svelte.ts`    | ce qu'elle montre du morceau, tenu par son texte : un fader ne la refait pas                                    |
| `etat.svelte.ts`   | **le contrat** avec les autres pièces : la proposition d'ARRANGE, ce qu'on vise, ce qu'il y a sous la souris    |
| `tire.svelte.ts`   | un son, un effet, une suite tirés d'une autre pièce : la case dessous, et le lâcher                             |

## Ce que les autres y prennent

- **Les colonnes** : `colonnesDeLaCarte(mesures, C.carte.l)`, pas `colonnes` de `place.ts` ; elle garde au bout de quoi ajouter une section et en proposer. La ligne HARMONY prend les mêmes.
- **Proposer un morceau** (ARRANGE, le dé) : `carte.arranger = …` pose le mot ; `carte.proposer({ projet, de, garder, rendre })` le dessine en pointillé, avec KEEP et BACK, et dit de quelle section il part. `arranger` reçoit celle qu'on a touchée au clic droit ; rien : celle qu'on montre. Tant qu'il est là, rien d'autre ne se touche.
- **Où l'on lâche** : `ceQuiEstLa(C, x, y)` rend la section et le bras sous un point de la fenêtre, console comprise. Un son ou un effet amené sur une case éclaire tout son bras ; une suite, `carte.vise` dit sur quelle section. Au lever, la carte met `compose.tire` à null et appelle `lacher({ section, tranche })`, comme la console ; s'il y est encore après, personne ne l'a pris.
- **Les cordes** : `section 2` (son rang, de 0) et `rang 3` (la place du bras, de 1 : la même corde que la console) sont les noms à pincer.

## À savoir

- **Ranger, copier, retirer une section passe par `atelier.faire` sans numéro de geste.** Avec un, le « défaire » remettrait le morceau sans dire au moteur où est passée la section qui joue.
- **Après un geste, ce qui reste s'entend comme avant** (`justement`, `entendu.ts`) : copier, couper, ranger, retirer, allonger. Dans un morceau d'avant, il passe `morceau.repart` à 1 dans le même « défaire » si c'est ainsi que rien ne bouge : créer une section dès que c'est possible, les autres gestes seulement s'il le faut.
- **Couper** tombe où l'on a cliqué si cela s'entend pareil ; sinon à la reprise la plus proche des boucles qu'on y entend (`couperJuste`), et le menu dit cette mesure-là.
- **Quand ce n'est pas possible**, le geste se fait et la ligne le dit : « CHORUS: ITS LOOP MOVED ». Un bras qui se tait, un fût coupé ou vide n'y comptent pas. Restent hors de ce compte : le hasard d'un pas, et lequel des fills tout faits vient, qui suivent la mesure du morceau.
- **Une case** dit la phrase du bras en seize coups, quelle que soit sa longueur ; huit quand la colonne est trop étroite. La tête, elle, traverse la section entière.
- **Le trait continue** quand la section d'à gauche joue la même lettre.
- **Trop étroite**, une section n'a que trois lettres de son nom, ni son nombre de mesures ni son triangle ; son bord se tire alors entre les cases, et le clic droit la double ou la coupe en deux.
- **Le clic droit** reçoit le geste quand la fenêtre le donne (S826) : on coupe là où l'on a cliqué ; sans lui, au milieu.
- **Le cadre** s'efface quand un réglage est encadré ailleurs : il n'y en a qu'un.
