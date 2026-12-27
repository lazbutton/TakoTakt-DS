# futs : écrire un kit, huit lignes (S300, S310)

La zone du centre en Compo quand la piste choisie est un kit. Planches `batterie/Drums`, `DrumsHat`, `DrumsGrand`. Poser une pièce de plus, ce qu'elle lit : `../../LISEZMOI.md`, « Poser une pièce d'un kit ».

| Fichier                              | Quoi                                                                                                             |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `Zone.svelte`                        | met chaque pièce à sa place ; ne se modifie pas                                                                  |
| `jeu.svelte.ts`                      | `jeuMontre.du(f)` : ce que joue ce fût, pas par pas, énergie et fill compris ; le seul endroit qui le calcule    |
| `PetiteOnde.svelte`                  | l'onde d'un fût en petit, dans la teinte de ce qui l'entoure ; une `place` par endroit de l'écran                |
| `lignes/Piece.svelte`                | les huit lignes, tassées ou non, les numéros, la colonne qui joue                                                |
| `lignes/Tuile.svelte`                | le pad d'un fût : le choisir, l'entendre (plus fort en haut), le rouler en le tenant, M et S                     |
| `lignes/Cases.svelte`, `cases.ts`    | les pas : ce que dit chaque case (sans écran), et son dessin                                                     |
| `lignes/Depot.svelte`                | un fichier du Finder au-dessus des lignes : celles qu'il prendra s'éclairent, et le disent                       |
| `samples.svelte.ts`                  | `samples` : poser des fichiers sur les fûts, d'une annulation ; « Load a sample… »                               |
| `lignes/Boucles.svelte`              | la poignée au bout de la boucle d'un fût ; au bord droit de ce qu'on voit, elle ne se montre que sous la main    |
| `lignes/Niveau.svelte`               | la réglette d'un fût, et ce qu'il joue (`atelier.niveaux.futs[tranche][f]`)                                      |
| `tenue.svelte.ts`                    | `Tenue` : ce qu'on tient du doigt (« Fill », un fût qui roule), et tout ce qui le lâche                          |
| `tete/Piece.svelte`, `Milieu.svelte` | le nom, le kit, « Ideas », vider ; `Milieu` : Energy et Fill, à la place desquels vient l'invite d'un motif vide |
| `pied/Piece.svelte`                  | la vitesse du pas, les mesures (`../grille/Mesures.svelte`), le swing, « Show »                                  |

- **Les gestes des pas sont ceux de la grille** : la surface est `../grille/Surface.svelte`, à qui l'on donne un autre dessin, et l'état `ecriture`. Dans un kit, `ecriture.disposition` a la place des huit lignes (`modes.taille.futs`), et toucher une frappe choisit son fût.
- **Une case ne se redessine que si elle dit autre chose** : une liste par fût (`poseListe`). Ce qui s'ajoute à une case va dans `CaseDeFut`.
- **Le nom d'une case** est celui de la grille (« Kick, step 5 ») : un lecteur d'écran et les essais la trouvent comme avant.
- **Energy et Fill** (S321) : `jeuMontre` montre l'énergie qu'on entend, soit la piste, la scène qui joue et la main ; la réglette ne règle que la piste, et un point citron dit où l'on en est vraiment. « Write it » écrit ce total et rend les trois. Un fill se voit quand on le tient, ou dès le début de la mesure qu'il finira ; le bouton « Fill » se cercle alors, même si l'on regarde une autre mesure.
- **Un fichier de son** (S322) se lit et se taille dans `ecrans/batterie/sample.ts` : décodé à sa propre fréquence, le silence du début ôté, quatre secondes au plus, 16 bits. Chromium lit le WAV, le MP3, l'AAC et le FLAC ; l'AIFF se lit à la main. La page n'a que les octets du fichier, jamais son chemin. Un fichier de plus de 32 Mo (16 s'il est comprimé), vide, muet ou illisible donne un mot, et rien ne change.
- **Le calcul par image** (26 décembre 2026, machine calme, 512 frappes, deux mesures à 1/32) : à 1440 × 900, la lecture et les niveaux coûtent 0,9 ms, une frappe posée 2,9, une molette menée 2,1 ; à 2560 × 1440, la bande en tranches, 1,4, 3,5 et 2,6. L'ancienne grille d'un kit prenait 0,6, 2,3 et 1,3 ; 1,1, 2,5 et 1,4. Un écran à 120 images par seconde en laisse 8,3. Les ondes venaient de la galerie, pas du moteur.
- **Une onde sait de quel sample elle vient** : `ondes` le lit dans le morceau, un écran ne lui en dit rien. `tranche` seulement, si le fût n'est pas sur la piste choisie.
