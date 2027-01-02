# compose/editeur : écrire dans une section (S824)

La grille, la bande ou les fûts, et les réglages du pas, dans la boîte de COMPOSE. Ce sont les zones de COMPO (`../../compo/`), telles quelles. Ce qui change, c'est **où l'on écrit** : plus dans la lettre qui joue, mais dans la section qu'on regarde.

| Fichier            | Quoi                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `piece.ts`         | la pièce : les zones du bras, la ligne qui dit, les réglages du pas                          |
| `ou.ts`            | `sectionEcrite()` : `compose.section` dans COMPOSE, `null` ailleurs (la lettre qui joue)     |
| `ecrire.ts`        | la loi, sans écran : ce qu'une écriture fait au morceau, en étapes, et qui d'autre change    |
| `avis.svelte.ts`   | ce que vient de faire le dernier geste aux autres sections                                   |
| `tour.ts`          | LOOPS d'un fût : il fait ce tour dans toutes les sections, et chacune garde ses frappes      |
| `dire.ts`          | les mots de la ligne, sans écran ; les textes sont dans `textes/compose-ecrire.ts`           |
| `parole.svelte.ts` | `parole.ici` : ce qu'elle dit en ce moment ; ne se refait que si un bras ou une scène change |

## Écrire, d'où que ce soit

Jamais `atelier.faire` sur les pas d'un bras : la lettre est peut-être à trois sections. Deux portes, dans `compo/etat.svelte.ts` :

```ts
// un geste de la grille : « v » est la phrase où il a commencé, « motif » ce qu'elle devient
ecriture.ecrire(v, motif, numero);
// tout le reste (REC, un pad, une boucle) : « p » est le morceau où la section a déjà son motif, « depart » sa lettre
ecriture.dans(tranche, (p, depart) => operation, numero); // faux : rien à écrire
```

Dans COMPO, les deux écrivent comme avant, dans la lettre qui joue. **Lire** : `ecriture.depart(tranche)` dit la lettre de ce bras dans la section qu'on montre, `ecriture.section` laquelle, `ecriture.sEntend` si c'est elle qu'on entend (la tête de lecture n'y passe qu'alors).

## À savoir

- **Dans l'ordre, sous un même numéro** : la copie, la lettre, les notes, puis le bras qui se rallume. Jamais un ensemble : le moteur apprendrait la lettre avant ses pas. Un seul « défaire ».
- **Un geste repart de la phrase où il a commencé**, lue dans la lettre partagée. Au deuxième mouvement, la section a la sienne : `porter` (`compo/loi.ts`) y met la phrase, pas à pas. Il finit dans sa section même si l'on en regarde une autre avant de lâcher (SONG suit le morceau).
- **Revenu d'où il est parti** (la phrase d'avant sa première écriture : une note qu'il vient de poser n'y est pas), il n'a rien écrit : la copie et la lettre se défont avec lui (`Ecrit.retour`). Une valeur d'office écrite vaut celle qui ne l'est pas (`memePas`).
- **Une cible garde la phrase où elle s'est dessinée** (`Surface.v`, le « v » d'un réglage), et la relit au moment d'écrire : `ecriture.relire(v)`, jamais `ecriture.vue`. Entre le dessin et le clic, ou le temps de taper une valeur, la page a pu passer à une autre section.
- **Dessiner sur une proposition** (IDEA, VARY, le dé) ne l'écrit pas : `idee.retoucher`, `tirage.retoucher`. KEEP garde le tout. Une proposition qui s'en va au milieu d'un geste l'arrête (`Vue.propose`).
- **Ce qu'on tient est à la section**, pas à la lettre : les notes prises, et les lignes qu'on voit.
- **Plus de place** : on écrit quand même, et la ligne nomme d'avance les sections qui changent (`ALSO CHANGES …`). `quiChangent` compare ce qu'on entend avant et après, section par section : c'est elle qui fait foi, quelle que soit l'opération.
- **Une section où le bras se tait garde son motif** : elle compte comme les autres dans `chezElle`. Quand la place manque, c'est lui qui cède, et la ligne le dit (`IT WAITED IN …`), avec les lettres effacées (`REPLACES OLD PATTERN …`). `ceQuiSEfface` (`modele/sections.ts`) compare avant et après : c'est elle qui fait foi, pour une écriture, une longueur, VARY et le dé. Ce qui écrit un motif par un autre chemin l'appelle aussi.
- **LOOPS d'un fût** passe par `allongerLeFut`, comme la phrase par `allongerLeBras`. Sans la place, il s'arrête à la dernière mesure qui tient ; aucun mot ne le dit alors, la ligne n'est pas à l'écran quand tout le son est ouvert.
- **Écrire rallume** : une note posée ou changée dans une section où le bras se tait l'y fait jouer, et de même un fût que la section coupait. Ôter ne rallume rien.
- **La longueur est au bras**, pas à la section : `allongerLeBras` range ses motifs pour qu'aucun n'en lise un autre. Sans la place, rien ne bouge. Tirer la longueur repart du morceau d'avant le geste : aller loin et revenir ne laisse rien de rangé autrement.
- **Une idée** (`harmonie/idee.svelte.ts`) se compte dans la lettre écrite ; `porterDans` en fait ce qu'elle est pour cette section seule.
- **D'où se comptent les pas pendant la lecture** : `departDesMotifs(pas)` (`compo/reperes/depart.ts`), pour la tête, le tour de la phrase et le fil du son. Le début du morceau, ou celui de la section quand elles repartent (`morceau.repart`).
- **⌥ en tirant** copie les notes au lieu de les pousser, dans COMPOSE seulement.

Essais : `essais/unitaires/compose-ecrire.test.ts` (les gestes vrais sur le vrai état, cinq mille au hasard, un témoin qui lit les pas qu'on entend) ; `essais/app/compose-ecrire.test.ts` (devant le moteur, et ce que coûte une image).
