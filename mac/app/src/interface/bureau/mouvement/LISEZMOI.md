# Les cinq mouvements

La corde, le courant, l'ambre, le trait, les bras (S803). Chacun dit quelque chose ; aucun n'est un décor. Leurs durées et leurs ampleurs sont celles de la maquette (`outils/maquette_compose/vivant.js`), à la même heure, au même point. Tout s'importe de `../mouvement`.

| Fichier           | Quoi                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `../mouvement.ts` | ce qu'une zone appelle                                                                                     |
| `lois.ts`         | les lois, sans écran ni horloge : un âge en secondes entre, une place ou une part sort                     |
| `registre.ts`     | ce qui bouge en ce moment, et depuis quand ; `Contexte.age` le lit. `calme()` : « réduire les animations » |
| `crayon.ts`       | un trait à l'épaisseur et à la clarté exactes de la maquette                                               |

## S'en servir

Un geste lance, le dessin lit. Un même nom des deux côtés ; un nom par trait, unique dans la fenêtre (`volume 3`, pas `3`).

| Ce qui se passe                | Dans le geste                       | Dans le dessin                                                                                                                                                      |
| ------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| un réglage bouge               | `pincer('volume 3', 0.6)`           | `corde(X, 'volume 3', x1, x2, y, gris, { teinte })` ; debout, pour un fader, `cordeDebout(X, nom, x, y1, y2, gris)`                                                 |
| une note frappe sa ligne       | `pincer('ligne 7', velocite / 110)` | `cordeFrappee(X, 'ligne 7', x1, x2, y, teinte)` : elle n'est là que le temps de sonner                                                                              |
| la même, en lecture            | rien                                | `{ age: ageEnLecture(…), force }` en dernier argument                                                                                                               |
| le bras choisi sonne           | rien en lecture                     | `courant(X, fil, notes, teinte)` : le fil, et une traîne par note                                                                                                   |
| ça attend la mesure            | rien                                | `ambre(X, x1, x2, y)`, et `tempsAvant(pas)` pour le compte                                                                                                          |
| on ouvre, on varie une section | `tracer('section', dernierPas)`     | `trace(X, 'section', pas)`, de 0 à 1, multiplie la longueur ou la clarté ; `ACCORDS`, `SECTIONS`, `EVEIL` pour une autre allure, la même des deux côtés             |
| une note se pose               | `poser('note 12 60')`               | `pousse(X, 'note 12 60')` multiplie sa taille                                                                                                                       |
| un panneau s'ouvre             | `ouvrir('bulle')`                   | `contour(X, 'bulle', x, y, l, h)`, et `ouvert(X, 'bulle')` pour la clarté de ce qu'il porte                                                                         |
| quelque chose change de place  | rien                                | `vers(X, 'cadre x', cible, 0.07)` au lieu de la place                                                                                                               |
| un bras                        | rien                                | `bras(X, cou, main, { niveau, long, rang, combien, la, teinte })` ; `long` : `vers(X, nom, coupe ? RANGE : 1, 0.16)` ; `niveau` : `vers(X, nom, X.niveau(t), 0.05)` |

Les forces de la maquette : 0,6 pour un volume qu'on tire, 0,7 pour une molette, 1 pour un choix, 1,4 pour une section qui part.

## À savoir

- **L'unité** en vaut un point et demi à 1440 × 900 : les sept points d'une corde font 4,7 unités.
- **L'air** : une corde sort de son trait. `debord(longueur, force)` dit de combien ; c'est l'air à laisser à sa zone, sinon elle est coupée.
- **Le gras** : les traits de la maquette sont plus fins que ceux de l'app. `corde` et `ambre` prennent `FIN` (0,6) d'office ; `{ gras: 1 }` rend l'épaisseur de `trait`.
- **En lecture, rien ne se lance** : l'âge d'une note se calcule de la place du moteur (`ageEnLecture(X.pas, pas de la note, longueur de la phrase, secondes par pas, pas écoulés depuis le départ)`). Lancer ne sert qu'à la main.
- **Rien ne tourne quand rien ne bouge** : une zone se refait tant que ce qu'elle a lu vit, une corde 1,8 s. `ambre` ne suit l'image que si la lecture tourne. `bras` ne demande rien : c'est `X.niveau` qui la fait vivre en lecture ; à l'arrêt elle ne respire que si l'on tient le battement (`battement.tenir`).
- **Une zone étroite** pour ce qui bouge, et `dessus` s'il passe devant une grille.
- **« Réduire les animations »** : rien ne part, et chacun est à sa forme au repos ; ni le courant, ni l'ambre, ni les bras ne bougent, même en lecture. Changé app ouverte, il vaut tout de suite. Ce qui ne passe pas par ici (une tête de lecture, un niveau) n'est pas arrêté.

## Mesuré

- Point par point contre le code de la maquette : `essais/unitaires/compose-mouvement.test.ts` (la corde, le courant, l'ambre, le tracé des notes, la note posée, le contour, les bras).
- Peints côte à côte : `essais/app/compose-mouvement.test.ts`. La course d'une corde de 700 points : 10,65 pixels des deux côtés, 0,19 d'écart au pire d'un instant.
- Dix cordes et trois courants à la fois, en treize zones, dans l'app à 2560 × 1440 : 0,15 ms par image ; peints pour de bon sur une toile de 5120 × 2880, 0,8 ms.
- Une corde pincée à l'arrêt : 110 images de sa zone, aucune d'une autre, puis plus rien.
- Les photos : `mac/build/compose-photos/mouvements-1.png` à `-3`, la maquette à gauche.
