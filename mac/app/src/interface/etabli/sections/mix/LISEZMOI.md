# mix : les niveaux (S440)

La section MIX, d'après les planches `etabli/Mix…`. Quatre places : TRACKS 1-4 et 5-8 (les bougies), SPACE (le phare), ALL TRACKS (elle en chandelier), et MASTER, qui partage la sienne avec les deux retours, ECHO et REVERB.

| Fichier              | Quoi                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `Section.svelte`     | les places, ce que montre et règle chaque écran, ses pages au plan                                                               |
| `ensemble.svelte.ts` | ALL : tous les volumes d'un geste, chacun gardant son écart, même après une butée ; une piste au silence y reste                 |
| `retours.ts`         | l'écho et la réverbe des retours : le premier effet de leur sorte dans leur chaîne ; un morceau qui ne l'a pas se le voit offrir |

- **Une bougie** se tire (son volume) ou se touche (elle est soufflée : la piste est coupée). Deux touchers ne remettent donc pas 0 dB, ⌘Z si.
- **Elle en chandelier** : TRACK choisit la piste en glissant, la coupe en la touchant (c'est ce que dit la fiche du dessin). ALL écrit son décalage le temps du geste, puis revient à zéro : les volumes, eux, sont écrits.
- **TIME d'un écho calé** se règle en doubles croches (`echo.temps_pas`), libre en millisecondes : c'est la loi de la chaîne (`molettesDe`).
- **La bande** (`../../bande/pistes.ts`) : toucher une piste la coupe, la tenir l'écoute seule tant que le doigt reste. Couper se fait au lever : c'est là qu'on sait lequel des deux.
- Couper, écouter seule, l'annonce qui va avec et la molette qui choisit la piste sont dans `../../pieces/pistes.ts`, que LIVE prend aussi.
- **CHAIN**, à droite de MASTER, ECHO et REVERB, ouvre la chaîne d'effets de cette sortie à la place de la seconde rangée : la guirlande et l'effet de la place choisie (`../../pieces/chaine/`, S424, la même pièce qu'à SOUND › EFFECTS). TRACKS et SPACE restent où ils sont ; BACK revient. Chaque sortie garde sa place choisie avec le morceau (`lampions.general`, `lampions.echo`, `lampions.reverbe`) ; quelle chaîne est ouverte ne se garde pas, quitter MIX la referme.
- L'écran ECHO et l'effet de sa chaîne sont le même effet : l'un se règle, l'autre suit.

Ses essais : `essais/unitaires/etabli-mix.test.ts` ; `essais/app/etabli-mix.test.ts`, devant le vrai moteur.
