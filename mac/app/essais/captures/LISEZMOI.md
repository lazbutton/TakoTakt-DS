# captures : `comparer.ts` compare une capture de l'app à sa maquette (`mac/maquettes/*.png`), pixel par pixel (pngjs, pixelmatch) ; d'un terminal : `npm run comparer -- capture.png Main`.

Le second jeu : les 29 planches de la nouvelle interface, dans `mac/maquettes/grille/`, se nomment `grille/Main` (`comparerAMaquette(capture, 'grille/Main', { zone })`).
