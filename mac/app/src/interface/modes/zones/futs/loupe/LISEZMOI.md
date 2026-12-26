# loupe : le fût choisi, en grand

La pièce `loupe` du centre d'un kit (S311 ; planches `batterie/Drums`, `DrumsHat`, `DrumsHit`). Sous les huit lignes, à la même échelle qu'elles (`ecriture.disposition`, `ecriture.debut`) : chaque frappe du fût choisi à sa place dans le temps, avec l'onde que le moteur en rend (`etat/ondes.svelte.ts`).

| Fichier           | Quoi                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lois.ts`         | sans écran : ce que règle chaque voie (`LOIS`), la hauteur d'une valeur et l'inverse, où tombe chaque coup (swing, roulement, élan, avance : les lois de `Sequenceur`) |
| `loupe.svelte.ts` | `loupe` : ce qu'on voit, et tous les gestes                                                                                                                            |
| `dessin.ts`       | la toile : les colonnes, les ondes, la voie et ses nombres                                                                                                             |
| `Piece.svelte`    | les voies à gauche, la toile et la poignée, Shape, Idea et Clear à droite. `Tete.svelte` : le trait de lecture, seul à bouger à chaque image                           |

- **Tirer** règle la frappe, et toutes celles qu'on traverse ; rien ne se crée, même en partant d'une case vide (de côté : on balaie ; vers le haut ou le bas : on règle la frappe qu'on vient de poser). Un trait rapide ne fait pas de marches : chaque case prend la valeur de la main à son passage. Maj : dix fois plus fin. Plusieurs frappes choisies (`ecriture.choisis`) bougent ensemble, chacune gardant son écart. Un clic dans le vide pose une frappe à 100 ; un clic sur une frappe la tient, un autre la lâche ; sous 7 de force, elle s'en va quand la main se lève.
- **La molette de la souris** change ses coups, quelle que soit la voie. **Au clavier** : ← → d'une frappe à l'autre, ↑ ↓ sa valeur (Maj : d'un point), Suppr, Échap.
- **Tune** est un verrou de `fut_huit.accord`, d'une octave de part et d'autre de la molette du fût. **La poignée** écrit `fut_huit.declin`. Un son de la DS joué tel quel passe d'abord en couches, dans la même annulation, et on le dit.
- **La hauteur d'une onde est la force de sa frappe**, pas sa crête : un verrou qui la rend plus forte change sa forme, pas sa hauteur.
- Ce qu'Energy et un fill changent vient de `../jeu.svelte.ts` : ajouté, l'onde est pâle ; retiré, sa place est en pointillé ; un fill est citron. La barre et le nombre disent ce qui se joue (un roulement qu'Energy ajoute, la hauteur que donne un fill) ; seul ce qui est écrit se règle. À voir : la vue de galerie `FutsEnergie`.

Essais : `essais/unitaires/futs-loupe.test.ts`, `essais/app/futs-loupe.test.ts`.
