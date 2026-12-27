# captures : `comparer.ts` compare une capture de l'app à sa maquette (`mac/maquettes/*.png`), pixel par pixel (pngjs, pixelmatch) ; d'un terminal : `npm run comparer -- capture.png Main`.

Le second jeu : les 29 planches de la nouvelle interface, dans `mac/maquettes/grille/`, se nomment `grille/Main` (`comparerAMaquette(capture, 'grille/Main', { zone })`).

Le troisième : les 17 planches de la fenêtre à deux modes, dans `mac/maquettes/compo/`, se nomment `compo/Compo`. Elles ne sont pas toutes à 1440 × 900 : `compo/CompoMoyen` est à 1920 × 1080, `compo/CompoGrand`, `CompoGrandMelodie` et `CompoGrandQuatre` à 2560 × 1440. `tailleDeLaPlanche` (`src/interface/modes/vues.ts`) dit la taille où photographier la fenêtre, `tailleDeLaMaquette(planche)` la lit dans la photo ; d'un terminal : `npm run comparer -- capture.png compo/CompoGrand`.
