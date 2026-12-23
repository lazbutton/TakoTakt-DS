# Sculpter › Effets (S78)

La planche `grille/SculpterEffets` : la chaîne des huit emplacements, l'effet choisi en grand, ses réglages.

- `Page.svelte` : la chaîne, l'écran, au plus trois rangées de huit réglages. L'emplacement choisi se garde avec le projet (`sculpter.emplacement`). Un emplacement vide propose les vingt-cinq effets, rangés par famille.
- `Emplacement.svelte`, `MiniEffet.svelte` : une carte. Un clic la choisit, on la traîne ; au clavier les flèches la déplacent et Suppr la retire ; le menu (clic droit, ou le chevron au survol) coupe, remplace, déplace, retire.
- `Egaliseur.svelte` : la courbe et ses quatre poignées (la molette règle la largeur). `EcranEffet.svelte` : les autres effets, avec les dessins de l'ancien écran Effets.
- `effets.ts` : les rangées d'un effet et les axes de l'Égaliseur.

Les gestes de la chaîne, le glissé, les familles et les dessins s'importent d'`ecrans/effets/`, qui n'est pas modifié.

Hors du premier emplacement, les cellules reçoivent leur valeur de la page : `Reglage.svelte` du lieu ne sait pas lire un fil posé sur « réglage@rang », elles n'ont donc pas leur bande de modulation.

Essais : `essais/unitaires/grille-sculpter-mouvement.test.ts`, `essais/app/grille-sculpter-mouvement.test.ts`.
