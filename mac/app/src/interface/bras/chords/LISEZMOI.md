# bras/chords : la suite d'accords (S522)

L'onglet CHORDS de l'iPhone debout : la suite, un accord large de ce qu'il dure ; les sept degrés ; cinq couleurs ; BEATS, INVERT, KEY, SCALE ; LINK, MOVE LEFT, MOVE RIGHT, REMOVE. La page est `../pages/chords/page.ts`.

| Fichier          | Quoi                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| `loi.ts`         | sans écran : les degrés, les couleurs, ceux qui iraient bien, la tonalité qu'on change, la largeur de chacun |
| `cases.ts`       | les réglages en `Montre`, comme ceux de SOUND ; `actesDe` mène une case                                      |
| `lier.ts`        | sans écran : la loi de LINK, celle d'`accord_lier` de la DS                                                   |
| `enchainer.ts`   | le geste de LINK, le même sur le Mac : relier, faire entendre, passer au suivant                              |
| `poteau.ts`      | le poteau indicateur de la maquette : l'accord posé, et où aller ensuite                                     |
| `dire.ts`        | l'accord qu'on change s'entend, à l'arrêt seulement                                                          |
| `etat.svelte.ts` | le poteau levé ou non, le premier des huit accords qu'on voit ; rien ne s'en garde avec le morceau           |

## À savoir

- **L'accord qu'on règle** est celui de l'établi (`rangChoisi`) : il se garde avec le morceau.
- **Les trente et une qualités** sont sous cinq mots : retoucher le mot allumé passe à la suivante.
- **KEY emmène** les accords et les mélodies écrites, tout d'un seul « défaire » ; revenu au départ sans lever le doigt, les notes sont celles d'avant. **SCALE garde les degrés** des accords.
- **LINK** relie l'accord choisi à celui d'avant (le premier, au dernier) : renversement, octave et « +Bass » pour que les voix du haut bougent le moins ; puis il choisit le suivant.
- **En pointillé**, trois degrés au plus : ceux que l'oreille ne trouve pas à redire à cette place (`accordQuiIraitMieux`).
- **Le dessin du haut** : la flûte, qu'on règle (CHORD choisit, ROOT, TYPE, INVERT) ; en lecture, elle montre l'accord qui joue. Un degré posé montre le poteau : toucher une flèche écrit cet accord à la place suivante. KEY et SCALE ont le métronome.
- **Jusqu'à seize accords**, huit à la fois : un point au bord dit qu'il y en a d'autres.
- **Un nom d'accord s'écrit en lettres fines** (`nombre`), jamais en petites capitales : « m7 » s'y lirait « M7 ».
- **Laissé de côté** : l'octave et la disposition d'un accord, ceux d'emprunt.

Essais : `essais/unitaires/bras-grille.test.ts` (les lois), `essais/app/bras-chords.test.ts` (devant le vrai moteur : ce que joue une basse, au spectre ; ses photos et ses mesures dans `mac/build/bras-photos/`).
