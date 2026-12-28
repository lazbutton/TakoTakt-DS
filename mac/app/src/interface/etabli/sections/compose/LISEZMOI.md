# compose : le morceau, l'accord, les notes

COMPOSE de l'établi (S430 à S432, `mac/PLAN-IPHONE.md`) ; planches `Compose…` de `mac/maquettes/etabli/`. Quatre places, deux rangées sur un téléphone : PARTS et la place qu'on partage (CHORDS, CHORD, LENGTH, ARP, THIS NOTE), puis la grille et ASK TAKO en colonne à sa droite. Un téléphone s'ouvre sur la grille (`depart` de `Lieu`).

| Fichier             | Quoi                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `Section.svelte`    | les places, les volets, ce que COMPOSE dit au plan ; CLEAR                                                |
| `attente.svelte.ts` | `enAttente` : ce que l'app propose pour la piste, qu'on entend sans qu'il soit écrit                      |
| `parts/`            | PARTS, le gué (S430)                                                                                      |
| `notes/`            | la grille (NOTES, PATTERN) et THIS NOTE                                                                   |
| `tako/Tako.svelte`  | ASK TAKO (S434) : se pose seul, dans la colonne à droite de la grille ; tant qu'il manque, elle est noire |

## Se poser à droite de la grille (S434)

Un fichier, `tako/Tako.svelte`, qui reçoit `{ pose }` : `pose.largeur` est celle d'un petit écran de deux sur un, `pose.hauteur` celle de la grille ; quatre y tiennent (`ou="petite"` sur leurs `Brique`). Rien à inscrire. Ce qu'on demande passe par la grille, qui le montre en pointillé avec BACK et KEEP :

```ts
import { enAttente } from '../attente.svelte';
import { laGrille } from '../notes/gestes.svelte';

const x = oreille.idee(atelier.projet, atelier.piste, graine); // toujours sur atelier.projet, jamais sur l'essai
if (x !== null) laGrille.proposer(x); // une autre demande prend la place de la précédente
if (enAttente.la) laGrille.revenir(); // UNDO, quand quelque chose est proposé ; sinon atelier.annuler()
```

`atelier.annuler()` (⌘Z, la flèche du haut) finit l'essai **et** défait le dernier geste : tant qu'une proposition est là, revenir se dit `laGrille.revenir()`. Changer de piste, ou quitter COMPOSE, la rend tout seul.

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

## Les parties (PARTS)

`parts/gestes.ts` : ce qu'on fait des scènes, sans écran, par les gestes du Mac (`modes/zones/scenes/gestes.ts`) et l'oreille. `parts/Parts.svelte` : le gué, le doigt. `parts/vignette.ts` : au plan.

- **Une pierre est une scène**, celles du morceau (`morceau.nb_scenes`, huit au plus) ; sa pile, la part des pistes qu'elle fait jouer ; son nombre, `scene.cycle`.
- **Elle est sur la scène qu'on entend** (`live.moment`) ; à l'arrêt, sur celle d'où le morceau repartira (`atelier.partirDe(scene)`, `atelier.reprise`). Toucher une pierre y va : tout de suite à l'arrêt, sinon à ce que dit `morceau.depart` ; la pierre qui attend s'allume. Toucher la sienne lit ou arrête.
- **Lire, quand on voit PARTS, lit le morceau** (`atelier.menerLeMorceau`), partie après partie. Sur un téléphone, devant la grille, lire lit la boucle, comme Compo sur le Mac : ce qu'on écrit s'entend, même si la partie en cours fait taire la piste. LOOP est alors allumé.
- **LOOP** (`etabli/boucle.svelte.ts`) relance la scène à sa dernière mesure : le moteur n'a rien de plus à savoir. Il tient dans toutes les sections. À COMPOSE, la dernière partie tourne d'elle-même. C'est la page qui relance : une page suspendue derrière une autre app laisse le morceau continuer.
- **Tirer une pile** compte depuis le morceau d'avant le geste : redescendre rend les pistes qu'on avait. Il en reste toujours une.
- **Le nombre** se touche sur toute la hauteur sous l'eau (38 points sur l'iPhone).

## Essayer

`npx vitest run essais/unitaires/etabli-notes.test.ts` (les gestes et leurs annulations, les verrous, les pages, les propositions, les touchers) ; `essais/app/etabli-notes.test.ts` devant le vrai moteur (la file de l'app), photos dans `mac/build/etabli-photos/compose-…`. Une case se trouve par `data-grille`, `data-lignes`, `data-pas` et `mesures()`. PARTS : `essais/unitaires/etabli-parts.test.ts`, `essais/app/etabli-parts.test.ts` (photos `parts-…`).
