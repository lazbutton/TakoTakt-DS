# compose : le morceau, l'accord, les notes

COMPOSE de l'établi (S430 à S432, `mac/PLAN-IPHONE.md`) ; planches `Compose…` de `mac/maquettes/etabli/`. Quatre places, deux rangées sur un téléphone : PARTS et la place qu'on partage (CHORDS, CHORD, LENGTH, ARP, THIS NOTE), puis la grille et ASK TAKO en colonne à sa droite. Un téléphone s'ouvre sur la grille (`depart` de `Lieu`).

| Fichier             | Quoi                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------ |
| `Section.svelte`    | les places, les volets, ce que COMPOSE dit au plan ; CLEAR                           |
| `attente.svelte.ts` | `enAttente` : ce que l'app propose pour la piste, qu'on entend sans qu'il soit écrit |
| `notes/`            | la grille (NOTES, PATTERN) et THIS NOTE                                              |
| `tako/`             | ASK TAKO (S434), dans la colonne à droite de la grille                               |

## ASK TAKO (S434)

Quatre petits écrans à droite de la grille, ses annonces telles quelles : IDEAS, VARY, DOUBLE, UNDO. On en touche un, son dessin se joue une fois.

| Fichier                   | Quoi                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------- |
| `tako/demandes.svelte.ts` | `Demandes` : ce que fait chacune, celles qui feraient quelque chose, les dés. Sans écran                 |
| `tako/pages.ts`           | ce que montre chaque dessin, au repos et pendant qu'il se joue                                           |
| `tako/Tako.svelte`        | la colonne (un carré, debout) ; chaque bouton prend toute sa part de la hauteur : 44 points sur l'iPhone |

- **Rien ne s'écrit avant KEEP** : une demande passe par `laGrille.proposer(x)`, qui la montre en pointillé et la fait entendre. Elle part toujours d'`atelier.projet`, jamais de l'essai : une autre demande prend la place de la précédente.
- **UNDO** rend ce qui est proposé (`laGrille.revenir()`), sinon défait le dernier geste, quel qu'il soit. `atelier.annuler()` (⌘Z, la flèche du haut), lui, finit l'essai **et** défait le dernier geste. Changer de piste, ou quitter COMPOSE, rend la proposition tout seul.
- **Ce qui ne ferait rien est éteint** : VARY sans note, DOUBLE sur un kit, UNDO sans histoire.
- **DOUBLE** dit la longueur qu'il donnerait ; à 64 pas, il revient à une mesure, et le dessin écrit alors « 1 BARS » : le mot est dans le dessin.
- Rien ne lance la lecture : à l'arrêt, on voit la proposition, on ne l'entend qu'en jouant.

Ses essais : `essais/unitaires/etabli-tako.test.ts`, `essais/app/etabli-tako.test.ts`.

## Poser la grille ailleurs (SOUND › FEEL, S425)

```svelte
<Grille largeur={pose.largeur} hauteur={pose.hauteur} />
```

`notes/Grille.svelte` montre la piste choisie, kit ou instrument, à la taille qu'on lui donne (deux sur un, ou plus large). Son nom : `ETABLI_NOTES.rythme` de `textes/etabli-notes.ts`. Une seule à la fois sur la page.

## La grille

| Fichier                  | Quoi                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `notes/lignes.ts`        | sans écran : les lignes, les pages, où tombe chaque note, ce qu'il y a sous un doigt |
| `notes/gestes.svelte.ts` | `laGrille` : la page, la note choisie, tous les gestes, ce qu'on propose. Sans écran |
| `notes/phrase.ts`        | ce qu'on vient de jouer sur les touches, en pas du motif                             |
| `notes/Grille.svelte`    | la toile, le doigt, la tête de lecture                                               |
| `notes/Note.svelte`      | THIS NOTE, le nid : la note qu'on tient, sinon la première du motif                  |
| `notes/vignette.ts`      | la grille en petit, dans le plan                                                     |

Elle dessine par `etabli/ecrans/grille.ts` et écrit par les lois de la grille du Mac (`modes/zones/grille/lois/`) ; pas par son état `ecriture`, qui se règle sur la fenêtre du Mac (ses huit rangées, ses mesures côte à côte).

- **Les lignes d'une mélodie** : la gamme du morceau, une de plus que ses notes en haut et en bas, huit au moins. Elles ne bougent pas pendant un geste ; une note au bord en ajoute une ensuite. Elles ne se resserrent que si la phrase change autrement (une idée, une annulation). Une note hors de la gamme est entre deux lignes. Une mélodie de trois octaves a donc vingt-deux lignes, trop fines pour un doigt.
- **Une basse** écrit un degré de l'accord : six lignes, à leur hauteur. **Un accord** : une ligne par note, et la colonne entière est la même. **Un arpège** choisit sa note lui-même : on n'y pose que le pas.
- **Toucher** pose ou ôte, tirer déplace, tirer le bout droit allonge ou raccourcit, tenir 0,42 s choisit. Une note qu'on déplace ne prend jamais la place d'une autre. Un geste, une annulation.
- **Ce qu'on ne voit pas** : une note déplacée emporte ses verrous, sa chance, son avance ; un pas sans note qui porte des verrous les garde sous celle qu'on y pose ou qu'on y mène ; une note ôtée part avec les siens, comme sur le Mac.
- **Les pages** : seize pas (douze en triolets), trente-deux dès 700 points de large. En lecture, la page suit ; celle qu'on demande reste jusqu'à ce que la lecture y passe.
- **Les cibles** : une ligne fait 17,8 points sur l'iPhone à huit lignes (15,8 à neuf), sous les 44 de la règle ; le mot d'une suggestion en a 22 de haut, BACK, KEEP et le numéro de la page 42. La part des touchers à côté, au doigt simulé : `mac/build/etabli-notes-touchers.txt`, refaite par l'essai.

## Essayer

`npx vitest run essais/unitaires/etabli-notes.test.ts` (les gestes et leurs annulations, les verrous, les pages, les propositions, les touchers) ; `essais/app/etabli-notes.test.ts` devant le vrai moteur (la file de l'app), photos dans `mac/build/etabli-photos/compose-…`. Une case se trouve par `data-grille`, `data-lignes`, `data-pas` et `mesures()`.
