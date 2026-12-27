# ecrans/son : les lois du son, sans écran

| Fichier                                                                                | Quoi                                     |
| -------------------------------------------------------------------------------------- | ---------------------------------------- |
| `ondes.ts`, `tables.ts`, `filtre.ts`, `loiEnveloppe.ts`, `modulations.ts`, `glisse.ts` | les lois des dessins, sans Svelte        |
| `piste.ts`                                                                             | lire et changer les réglages d'une piste |
| `Glisse.svelte`                                                                        | le dessin de la glisse                   |

Essais : `essais/unitaires/son-*.test.ts`.

## Ce qu'il faut savoir

- **Les dessins sont calculés d'après les réglages**, pas mesurés : les ondes (`voix/oscillateurs/unite.h`, sans anti-repliement), les tables (les recettes de `mac/sons/tables/usine.h`, à 64 harmoniques), la réponse des filtres (`voix/filtres/lois.h`), la loi des enveloppes (`voix/enveloppes/LISEZMOI.md`). Changer une de ces lois du moteur, c'est la reporter ici.
- **La glisse** (`glisse.ts`, `Glisse.svelte`) se dessine sur sa face, et sur la première tant qu'on tient sa cellule : une note qui monte d'une octave, et l'instant où elle arrive. L'axe fait quatre fois la durée, pour comparer les deux lois : « Droite » arrive au bout de la durée, « Expo » (celle de la DS) à 3,7 fois.
- **Un temps sous 1 ms** (l'import de la DS en écrit) n'a pas de place à lui sur sa jauge : `versNorme` puis `deNorme` le rendraient à zéro. Une cellule ou un point revenu à son départ rend donc la valeur exacte, et un point à deux axes ne règle que ceux où le doigt est allé (`composants/gestes.ts`).
- **La jauge d'une cellule modulée** montre ce que balaient les fils autour de la valeur ; son point est là où ils la mènent en ce moment (`../modulation/sources.ts`). Une source que le moteur ne dit pas (une enveloppe, la vélocité, la note) : pas de point.
