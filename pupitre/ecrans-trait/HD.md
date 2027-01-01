# La haute définition

Le 26 décembre 2026 au soir, l'utilisateur a écrit : « je veux que tu adaptes tous les visuels en meilleure qualité, en plus, pour l'intégrer dans une mini-fenêtre de l'Atelier ou sur mon iPhone ». Les 181 écrans se dessinent donc aussi sur une seconde toile, `toile-hd.js` : les mêmes gestes, en courbes lisses, à toute taille, à 60 images par seconde. **La version du Pupitre (128 × 64) reste ce qu'elle est, au point près.**

- **Regarder** : `node rendre-hd.mjs <sortie.png> 8 2 nom nom:tourne nom:cachette nom@1.5` (8 points d'image par point, 2 colonnes, `@` : des secondes plus tard).
- **Vérifier** : `node empreintes.mjs <noms>` dit si la version du Pupitre a bougé ; elle ne doit pas. `node rendre-hd.mjs --tous` dessine tout en haute définition et dit ce qui s'arrête. `node textes.mjs` compare ce qui s'écrit sur les deux toiles, à des valeurs quelconques : un `grille()` dans un nombre affiché y laisse ses décimales, il faut `Math.round`.
- `T.hd` vaut `true` sur cette toile : `if (T.hd) { … } else { … }` quand un dessin a besoin de deux façons.
- `grille(x)` (`toile.js`) arrondit sur le Pupitre et ne fait rien en haute définition : c'est lui qu'il faut pour une place. `Math.round` reste pour un compte ou un nombre écrit.
- `T.carre(x, y, cote, n)` pose un petit carré aux coins adoucis à sa vraie place ; `T.contour(distance, n, zone, pas)` suit le bord d'une forme donnée par sa distance (le chat, le pigeon).

## Ce qui trahit encore les points

- Une perle, une étoile, un losange faits de quelques `T.pt` en croix : un vrai rond (`T.rond`), une vraie étoile à branches fines.
- Une ligne posée point par point : un `T.trait`.
- Un petit dessin pensé pour cinq points (un bonhomme, une fleur, une lettre, une main) : redessiné en courbes, à la même place et à la même taille.
- Une courbe faite de trop peu de points, qui se voit en facettes : plus de points.
- Un trait qui dépasse, un bout qui ne rejoint pas, un trou d'un point laissé exprès pour la dalle : ajusté.
- Un détail qu'on n'avait pas la place de dire : on peut l'ajouter, s'il reste discret. Même trait fin, mêmes gris, même composition.

## Dans l'app Mac

Les dessins sont aussi dans la mini-fenêtre de l'Atelier : `node outils/pupitre.mjs <ce dossier>`, depuis `mac/app` de la branche `atelier`, les y recopie. Là, ils lisent le vrai morceau à la place de `musique.js` (`mac/app/src/interface/pupitre/`). Un vrai morceau n'est pas la démonstration : une piste peut avoir une note par mesure, seize, ou aucune.

- Ne pas compter sur quatre notes de mélodie, huit d'arpège, un kick : `NOTES.MELODY.length`, `i % 8`.
- Ne rien calculer d'avance avec `NOTES`, `RYTHME` ou `SCENES` au chargement : le motif change. Les lire dans `dessiner`.
- `essais/unitaires/pupitre.test.ts`, là-bas, les passe tous sur des morceaux au hasard : il dit lequel tombe, et sur quoi.

