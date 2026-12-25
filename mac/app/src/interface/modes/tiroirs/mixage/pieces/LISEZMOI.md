# modes/tiroirs/mixage/pieces : Mixer (S80)

D'après `mixer()` de `outils/maquettes_grille.py` ; la planche est `grille/Mixer`. À gauche les huit tranches (les cinq pistes, l'écho, la réverbe, le général), à droite le live et la sortie. La chaîne et le spectre du général sont dans `chaine.ts` et `general.ts` (`essais/unitaires/mixage-*.test.ts`), les gestes d'une piste ceux de Jouer : tout s'écrit par l'atelier, donc s'annule.

| Fichier             | Quoi                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Lieu.svelte`       | la place : les tranches, le live (`PanneauLive` de Jouer) et la sortie                                      |
| `Tranche.svelte`    | le nom, le spectre, la chaîne, quatre molettes, le long fader et ses crêtes, couper, seule                  |
| `Spectre.svelte`    | les 30 barres et la courbe de l'égaliseur (`egaliseur.ts`)                                                  |
| `Chaine.svelte`     | les effets d'une tranche : couper, déplacer, retirer, ajouter ; « Ouvrir dans Sculpter » (pistes)           |
| `Rond.svelte`       | une molette serrée                                                                                          |
| `Bascule.svelte`    | le limiteur et le continu                                                                                   |
| `Sortie.svelte`     | l'intensité au fil du morceau, la crête, le limiteur, la largeur (`largeur.ts`), exporter                   |
| `egaliseur.ts`      | sans écran : la réponse de l'égaliseur                                                                      |
| `chaine.ts`         | sans écran : les emplacements d'une chaîne et la bibliothèque                                               |
| `general.ts`        | sans écran : le spectre empilé du général, et les bandes qu'on montre                                       |
| `courbe.ts`         | sans écran : où l'on est dans le morceau, et le tracé                                                       |
| `trace.svelte.ts`   | l'intensité mesurée, une case par 1/120 du morceau                                                          |
| `mesures.svelte.ts` | la crête tenue de chaque tranche, depuis le début de la lecture                                             |
| `gestes.ts`         | couper et écouter seule : une piste par `modes/zones/scenes/matrice/gestes.ts`, un retour et le général ici |
| `place.ts`          | sans écran : qui cède quand la fenêtre est basse                                                            |
| `tranches.ts`       | sans écran : les teintes, les barres d'un spectre                                                           |
| `vue.ts`            | la vue contre sa planche                                                                                    |

Ses textes : `../../textes/mixer.ts`.

## Ce qui se passe

- **Lire, à Mixer, lit le morceau** (comme à Jouer) : la courbe de la sortie a besoin qu'il se déroule.
- **Les spectres** ne sont demandés au moteur que tant que le lieu est montré.
- **La courbe** garde l'intensité à court terme (trois secondes) de chaque case du morceau. Elle se trace aussi quand on lit le morceau ailleurs, à Jouer par exemple, même si Mixer n'a pas encore été montré ; elle reste après l'arrêt et repart de zéro quand la lecture reprend du début. Le grand nombre est l'intensité depuis le début de la lecture, limiteur compris ; la ligne verte est à −14 LUFS.
- **Le limiteur** : le trait citron est plein à 10 dB.
- **Couper et écouter seul un retour** (S88), couper le général : la règle est dans `moteur/src/mixage/LISEZMOI.md`, « Couper, écouter seule ». Un retour écouté seul éteint l'autre et les pistes, qui l'alimentent toujours ; une piste écoutée seule avec lui reste allumée. Écouter seul le général ne voudrait rien dire : ce bouton est grisé, sa bulle le dit. Côté DS, l'écho des pistes reste à la console : la bulle de l'Écho le dit.
- **Côté DS**, une piste n'a que Couper et Écouter seule : le reste de sa tranche est grisé.

## La sortie

- **La largeur** : `live.commun` (`etat/live.svelte.ts`), de −1 à 1, dit ce que les deux voies ont de commun ; la barre montre l'inverse, ouverte du milieu (`largeur.ts`). `null` : le moteur n'en a rien dit, donc mono. En dessous de 0, elle passe en citron : « hors phase », le son s'efface en mono.
- **Le format du WAV** : celui de la feuille Exporter (`feuilles/exporter/format.svelte.ts`). Le choisir ici le choisit là-bas ; le 32 bits n'y paraît que s'il est déjà choisi.
- **Exporter** : « Exporter le morceau » ouvre la feuille Exporter ; « les pistes » l'ouvre sur les pistes. Sans la feuille, les deux demandent le WAV directement.

## La plus petite fenêtre

À 1180 × 760, les tranches font 102 de large : le pied, l'en-tête et la chaîne se resserrent, et tous leurs mots se lisent en entier. Plus bas, le fader, puis le spectre, puis la chaîne cèdent (la chaîne défile).

## L'écart à la planche (grille/Mixer)

Toutes les zones passent sous 1 %.
