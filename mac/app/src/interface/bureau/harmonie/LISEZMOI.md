# harmonie : la suite d'accords, l'idée, et ce que montre le panneau de droite (S612)

| Fichier            | Quoi                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `suite.ts`         | la suite de la section qu'on entend, en haut de COMPO, seize au plus, sur deux rangées au-delà de huit ; la tonalité au bout |
| `accord.svelte.ts` | l'accord qu'on règle : IN KEY ou ANY CHORD, le poteau ; choisir, poser, déplacer, et le faire entendre                       |
| `nom.ts`           | un nom d'accord tel que les grandes lettres savent l'écrire                                                                  |
| `cote.svelte.ts`   | `cote.nom` : `son`, `accord`, `motif` ou `morceau`, le panneau de droite ; Échap                                             |
| `idee.svelte.ts`   | l'idée qui attend : `demander`, `tourner` (les motifs prêts), `garder`, `revenir`, `retoucher`, `tient`                      |
| `proposer.ts`      | ce qu'elle propose, sans écran                                                                                               |
| `idee.ts`          | IDEA et PATTERN dans la ligne de COMPO, et cette ligne tant qu'une idée attend                                               |

Les panneaux : `../panneaux/accord/`, `motif/`, `morceau/`. Chacun n'a que son `Groupe` et ses zones ; la pièce est `../panneaux/reglage/`.

## À savoir

- **Rien n'est écrit avant KEEP.** Une idée vit dans `atelier.essai`. Ce qui écrit dans le motif passe d'abord par `idee.retoucher(tranche, operation)` : s'il rend vrai, l'opération est devenue l'idée, et il ne faut pas la faire. L'opération part toujours du morceau écrit.
- **Une idée se rend** d'elle-même quand on va ailleurs : un autre bras, une autre lettre, un autre lieu, une feuille. « Défaire » la rend aussi, sans rien défaire d'autre.
- **Une idée ne touche qu'une mesure** : celle du dernier pas touché. ANOTHER reste sur la même.
- **Une mesure d'une seule note** n'a rien à varier, la loi de l'iPhone n'y trouve rien : `proposer` en fait une neuve.
- **Choisir un autre bras** ramène à son son.
- **IN KEY ou ANY CHORD** se décide d'après l'accord : celui que la tonalité n'a pas s'ouvre parmi tous.
- **Un nom d'accord** s'écrit par `nombre(…, enLettres(nom))`, jamais par `lib` : « m7 » et « M7 » s'y confondraient.
- **SPREAD** a les quatre écarts du registre (CLOSE, DROP 2, OPEN, +BASS), pas les trois de la maquette.
- **Pas de RATE** sur un arpège : c'est SPEED, le même réglage. **ORDER** n'a que ses quatre premiers sens : les deux autres changeraient le bras de type.
- **TAP** compte dès l'appui, à partir de trois ; deux secondes de pause en recommencent une série. Toute la série ne fait qu'un « défaire ».

Essais : `essais/unitaires/bureau-harmonie.test.ts` ; `essais/app/bureau-harmonie.test.ts` (les trente et une sortes relevées en notes dans le son rendu : `mac/build/bureau-accords.txt`).
