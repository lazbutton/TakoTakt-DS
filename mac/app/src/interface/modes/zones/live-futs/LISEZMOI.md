# live-futs : ce qu'on tient sur la batterie (S323)

La droite du Live quand « Song | Drums » est à « Drums » (`futs.panneau`), planche `batterie/DrumsLive`. Rien ici n'est au morceau, sauf les quatre molettes.

| Fichier          | Quoi                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `Zone.svelte`    | « En ce moment » (`../live/pieces/EnCeMoment.svelte`), puis Energy, « Fill », Tune, Drive, Decay, Space |
| `Rouleau.svelte` | un fût à rouler : `live.rouler` ; glisser à droite serre les coups, 36 points par cran                  |
| `Choix.svelte`   | « Song \| Drums », posé aussi dans le panneau de tous (`../live/pieces/PanneauLive.svelte`)             |
| `place.ts`       | la course du fader, « Fill » et les pads, d'après la hauteur de la zone                                 |

- **Le fader est la main** (`live.energie`) ; dessous se lit l'énergie qu'on entend, avec celle du motif et de la scène.
- **Ce qui se tient se lâche** : `Tenue` (`../futs/tenue.svelte.ts`) rend « Fill » et un roulement quand la souris sort, que la fenêtre perd la main, qu'une feuille s'ouvre ou que le panneau s'en va.
- **Les quatre molettes** sont les macros 1, 3, 6 et 8 du kit ; un kit qui ne suit pas la règle des huit montre les noms des siennes.
