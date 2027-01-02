# compose : le morceau, l'accord, les notes

COMPOSE de l'établi (S430 à S432, `mac/PLAN-IPHONE.md`) ; planches `Compose…` de `mac/maquettes/etabli/`. Quatre places, deux rangées sur un téléphone : PARTS et la place qu'on partage (CHORDS, CHORD, LENGTH, ARP, THIS NOTE), puis la grille et ASK TAKO en colonne à sa droite. Un téléphone s'ouvre sur la grille (`depart` de `Lieu`).

| Fichier             | Quoi                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `Section.svelte`    | les places, les volets, ce que COMPOSE dit au plan ; CLEAR                                                |
| `attente.svelte.ts` | `enAttente` : ce que l'app propose pour la piste, qu'on entend sans qu'il soit écrit                      |
| `parts/`            | PARTS, le gué (S430)                                                                                      |
| `chords/`           | CHORDS (l'arc), CHORD (la flûte), LENGTH (l'escargot), ARP (la grenouille) (S431)                         |
| `notes/`            | la grille (NOTES, PATTERN) et THIS NOTE                                                                   |
| `tako/Tako.svelte`  | ASK TAKO (S434) : se pose seul, dans la colonne à droite de la grille ; tant qu'il manque, elle est noire |

## ASK TAKO (S434)

Quatre petits écrans à droite de la grille, ses annonces telles quelles : IDEAS, VARY, DOUBLE, UNDO. On en touche un, son dessin se joue une fois.

| Fichier                   | Quoi                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------- |
| `tako/demandes.svelte.ts` | `Demandes` : ce que fait chacune, celles qui feraient quelque chose, les dés. Sans écran                 |
| `tako/pages.ts`           | ce que montre chaque dessin, au repos et pendant qu'il se joue                                           |
| `tako/Tako.svelte`        | la colonne (un carré, debout) ; chaque bouton prend toute sa part de la hauteur : 44 points sur l'iPhone |

- **La grille montre la phrase qui joue** : partie de C, son premier pas est le trente-troisième du motif (`notes/tour.ts`). Ce qu'on demande (une idée, une phrase jouée, un pas) se calcule sur `laGrille.phrase` (ce qu'on a joué aux touches, sur `laGrille.phraseEcrite`) et se compte dans cet ordre ; `laGrille.proposer` le remet à sa place. `laGrille.place` est l'adresse d'un pas dans la piste, `laGrille.reglee` son rang dans la phrase.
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

## Les parties (PARTS)

`parts/gestes.ts` : ce qu'on fait des scènes, sans écran, par les gestes du Mac (`modes/zones/scenes/gestes.ts`) et l'oreille. `parts/Parts.svelte` : le gué, le doigt. `parts/vignette.ts` : au plan.

- **Une pierre est une scène**, celles du morceau (`morceau.nb_scenes`, huit au plus) ; sa pile, la part des pistes qu'elle fait jouer ; son nombre, `scene.cycle`.
- **Elle est sur la scène qu'on entend** (`live.moment`) ; à l'arrêt, sur celle d'où le morceau repartira (`atelier.partirDe(scene)`, `atelier.reprise`). Toucher une pierre y va : tout de suite à l'arrêt, sinon à ce que dit `morceau.depart` ; la pierre qui attend s'allume. Toucher la sienne lit ou arrête.
- **Lire, quand on voit PARTS, lit le morceau** (`atelier.menerLeMorceau`), partie après partie. Sur un téléphone, devant la grille, lire lit la boucle, comme Compo sur le Mac : ce qu'on écrit s'entend, même si la partie en cours fait taire la piste. LOOP est alors allumé.
- **LOOP** (`etabli/boucle.svelte.ts`) garde le morceau sur la scène qui joue, dans toutes les sections. À COMPOSE, la dernière partie tourne d'elle-même. C'est le moteur qui rejoue la scène (`partie_tenue`), devant comme derrière : la page ne lui dit que ce qui change. Sur un téléphone, LOOP tient quoi que montre l'écran ; sur le Mac, il s'en va avec l'établi.
- **Tirer une pile** compte depuis le morceau d'avant le geste : redescendre rend les pistes qu'on avait. Il en reste toujours une.
- **Le nombre** se touche sur toute la hauteur sous l'eau (38 points sur l'iPhone).

## Les accords et le motif (CHORDS, CHORD, LENGTH, ARP)

- **L'arc et la flûte règlent le même accord du morceau** : `rangChoisi()` de `chords/accords.ts`, sa place gardée avec le morceau (`etabli.quelDe('arc')`). C'est celui de la section qu'on entend ; à gauche de l'arc, dès que le morceau en a plusieurs, son nom, avec qui elle partage ses accords, et OWN CHORDS, qui lui donne les siens (S830). Le changer d'un côté le montre de l'autre. À l'arrêt, on l'entend, comme dans la palette du Mac.
- **La corde** pose l'accord de la tonalité dont la tension est la plus proche (`oreille.accordALaTension`) : deux accords de même tension n'en font qu'un sous le doigt, CHORD donne l'autre. Le renversement, l'octave et la durée restent.
- **Plus de quatre accords** : ils vont par quatre, « 2/3 » en haut à droite ; glisser le long de la ligne passe de l'un à l'autre. En ajouter, en ôter, changer leur durée : sur le Mac.
- **TYPE** : le dessin a douze types, l'app trente et une qualités (`typeDeLaQualite`, `qualiteDuType` de `pupitre/pages.ts`). Un accord garde la sienne tant qu'on ne tourne pas TYPE.
- **LENGTH** : tourner change la longueur pas par pas, la toucher va à la mesure d'après. Ce que le motif gagne redit ce qu'on y entendait.
- **ARP** n'a rien à régler sur un kit, et le dit.

## Essayer

`npx vitest run essais/unitaires/etabli-notes.test.ts` (les gestes et leurs annulations, les verrous, les pages, les propositions, les touchers) ; `essais/app/etabli-notes.test.ts` devant le vrai moteur (la file de l'app), photos dans `mac/build/etabli-photos/compose-…`. Une case se trouve par `data-grille`, `data-lignes`, `data-pas` et `mesures()`. PARTS : `essais/unitaires/etabli-parts.test.ts`, `essais/app/etabli-parts.test.ts` (photos `parts-…`). Les accords : `essais/unitaires/etabli-chords.test.ts`, `essais/app/etabli-chords.test.ts` (au spectre, la basse joue l'accord tiré ; photos `chords-…`).
