# lieux/mixer : Mixer (S80)

D'après `mixer()` de `outils/maquettes_grille.py` ; la planche est `grille/Mixer`. À gauche les huit tranches (les cinq pistes, l'écho, la réverbe, le général), à droite le live et la sortie. La logique est celle d'`ecrans/mixage/`, les gestes d'une piste ceux de Jouer : tout s'écrit par l'atelier, donc s'annule.

| Fichier             | Quoi                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `Lieu.svelte`       | la place : les tranches, le live (`PanneauLive` de Jouer) et la sortie                            |
| `Tranche.svelte`    | le nom, le spectre, la chaîne, quatre molettes, le long fader et ses crêtes, couper, seule        |
| `Spectre.svelte`    | les 30 barres et la courbe de l'égaliseur (`ecrans/mixage/courbe.ts`)                             |
| `Chaine.svelte`     | les effets d'une tranche : couper, déplacer, retirer, ajouter ; « Ouvrir dans Sculpter » (pistes) |
| `Rond.svelte`       | une molette serrée                                                                                |
| `Bascule.svelte`    | le limiteur et le continu                                                                         |
| `Sortie.svelte`     | l'intensité au fil du morceau, la crête, le limiteur, la place de la largeur, exporter            |
| `courbe.ts`         | sans écran : où l'on est dans le morceau, et le tracé                                             |
| `trace.svelte.ts`   | l'intensité mesurée, une case par 1/120 du morceau                                                |
| `mesures.svelte.ts` | la crête tenue de chaque tranche, depuis le début de la lecture                                   |
| `gestes.ts`         | couper et écouter seule : une piste par `lieux/jouer/gestes.ts`, un retour et le général ici      |
| `place.ts`          | sans écran : qui cède quand la fenêtre est basse                                                  |
| `tranches.ts`       | sans écran : les teintes, les barres d'un spectre                                                 |
| `vue.ts`            | la vue contre sa planche                                                                          |

Ses textes : `../../textes/mixer.ts`.

## Ce qui se passe

- **Lire, à Mixer, lit le morceau** (comme à Jouer) : la courbe de la sortie a besoin qu'il se déroule.
- **Les spectres** ne sont demandés au moteur que tant que le lieu est montré.
- **La courbe** garde l'intensité à court terme (trois secondes) de chaque case du morceau. Elle se trace aussi quand on lit le morceau ailleurs, à Jouer par exemple, même si Mixer n'a pas encore été montré ; elle reste après l'arrêt et repart de zéro quand la lecture reprend du début. Le grand nombre est l'intensité depuis le début de la lecture, limiteur compris ; la ligne verte est à −14 LUFS.
- **Le limiteur** : le trait citron est plein à 10 dB.
- **Couper et écouter seul un retour** (S88), couper le général : la règle est dans `moteur/src/mixage/LISEZMOI.md`, « Couper, écouter seule ». Un retour écouté seul éteint l'autre et les pistes, qui l'alimentent toujours ; une piste écoutée seule avec lui reste allumée. Écouter seul le général ne voudrait rien dire : ce bouton est grisé, sa bulle le dit. Côté DS, l'écho des pistes reste à la console : la bulle de l'Écho le dit.
- **Côté DS**, une piste n'a que Couper et Écouter seule : le reste de sa tranche est grisé.

## Ce qui manque

- **La largeur** : le moteur ne la dit pas encore (message `largeur` de S63, 6310). Sa place est là, vide, et le dit.
- **WAV 16 bits** : grisé, le moteur ne l'écrit pas encore ; il se choisira à la feuille Exporter (S70).
- **Exporter** : « Exporter le morceau » ouvre la feuille Exporter ; « les pistes » l'ouvre sur les pistes. Sans la feuille, les deux demandent le WAV directement.

## La plus petite fenêtre

À 1180 × 760, les tranches font 102 de large : le pied, l'en-tête et la chaîne se resserrent, et tous leurs mots se lisent en entier. Plus bas, le fader, puis le spectre, puis la chaîne cèdent (la chaîne défile).

## L'écart à la planche (grille/Mixer)

Toutes les zones passent sous 1 %. Le choix 16 bits est grisé, et la largeur est vide là où la planche la dessine pleine : ni l'un ni l'autre ne dépasse le seuil de la zone « la sortie ».
