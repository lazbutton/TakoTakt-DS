# bras/morceau : la feuille du morceau (S540)

Le nom, en haut à gauche, l'ouvre (`../feuilles/song/feuille.ts`, `../cadre.ts`). Sept vues, une à la fois : `morceau.aller(vue)`. Les lois et les états sont ceux de l'établi (`etabli/sections/song/` : `etagere`, `plume`, `lois.ts`) ; seul l'écran est ici.

| Fichier                                  | Quoi                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| `etat.svelte.ts`                         | `morceau` : la vue, la question de REMOVE, le morceau qu'on a devant soi                    |
| `vues/morceau.ts`                        | TEMPO, SWING, KEY, SCALE ; TAP, NAME, NEW, OPEN, COPY, REMOVE, SHARE, SETTINGS              |
| `vues/neuf.ts`                           | quatre styles, qui jouent aussitôt, et un vide                                              |
| `vues/ouvrir.ts`, `defiler.svelte.ts`    | la liste, qui défile et garde son élan ; `LES_SOURCES`, d'où viennent ceux qui n'y sont pas |
| `vues/dossier.ts`                        | le dossier que voit aussi le Mac : sa ligne dans OPEN, en changer, y renoncer               |
| `vues/un.ts`                             | un seul morceau de la liste, sans l'ouvrir                                                  |
| `vues/partager.ts`, `partager.svelte.ts` | le morceau, son WAV, un WAV par piste                                                       |
| `vues/reglages.ts`, `lumiere.ts`         | la lumière, la vibration, l'horloge                                                         |
| `clavier.ts`, `Saisie.svelte`            | un nom tapé au clavier du téléphone : `nommer(titre, nom, cible)`                           |
| `ds.ts`                                  | FROM THE DS : un ou plusieurs `.sds`, et leurs `.son`                                       |
| `mots.ts`                                | des mots qui agissent, en colonnes                                                          |

- **Tout s'enregistre seul** : il n'y a pas de SAVE. Un morceau neuf a son fichier dès qu'on y touche, trente secondes au plus, ou dès que l'app passe derrière.
- **Le dossier commun** (S651, `contrats/DOSSIER.md`) : une ligne dans OPEN, au-dessus des sources, et rien d'autre tant qu'on n'en a pas choisi ; sur le Mac, qui n'a pas `Pont.morceaux`, pas même elle. Choisi, ses morceaux sont dans la liste (« SHARED », « STILL IN ICLOUD » pour celui qui n'est pas descendu), et ceux que le Mac y met arrivent pendant qu'on la regarde. REMOVE dit alors que le Mac le perd aussi. Tout ce que cela fait est à l'`etagere` de l'établi.
- **Le clavier** s'ouvre dans le geste même : le champ se pose et prend la main pendant que le doigt se lève (`flushSync`). Si WebKit ne l'accorde pas là, le `click` qui suit le lui redonne. Pas vérifié sur un iPhone.
- **Le nom du morceau est celui de son fichier** : « défaire » ne le rend pas. Celui d'une scène ou d'une piste s'écrit au morceau, et se défait.
- **KEY et SCALE** sont ceux de CHORDS : ils emmènent les accords et les notes écrites. Ceux de l'établi ne changent que l'étiquette.
- **WAV et TRACKS** rendent le morceau entier, scène après scène ; ce qui est coupé n'y est pas, une piste qui ne joue jamais n'a pas de fichier. Le rendu prend à peu près la durée du morceau (relevé sur ce Mac, pendant l'essai) : la ligne dit où il en est, sur cent. On peut quitter la feuille pendant ce temps.
- **CLOCK et SEND** sont au morceau : un morceau réglé sur une horloge du dehors l'attendrait sans fin sur un téléphone. C'est pour en sortir qu'ils sont ici.
- **LOOP, en LIVE** (`etabli/boucle.svelte.ts`, comme dans l'établi) : reste sur la scène qui joue. C'est le moteur qui la tient, quoi que montre le téléphone, et l'app derrière.

Essai : `essais/app/bras-song.test.ts`, d'un iPhone neuf jusqu'à l'app tuée puis rouverte ; ses photos dans `mac/build/bras-photos/song-…`.
