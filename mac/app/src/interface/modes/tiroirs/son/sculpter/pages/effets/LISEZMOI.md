# Sculpter › Effets (S78)

La planche `grille/SculpterEffets` : la chaîne des huit emplacements, l'effet choisi en grand, ses réglages.

- `Page.svelte` : la chaîne, l'écran, au plus trois rangées de huit réglages. L'emplacement choisi se garde avec le projet (`sculpter.emplacement`). Un emplacement vide propose les vingt-cinq effets, rangés par famille.
- `Emplacement.svelte`, `MiniEffet.svelte` : une carte. Un clic la choisit, on la traîne ; au clavier les flèches la déplacent et Suppr la retire ; le menu (clic droit, ou le chevron au survol) coupe, remplace, déplace, retire.
- `Egaliseur.svelte` : la courbe et ses quatre poignées (la molette règle la largeur). `EcranEffet.svelte` : les autres effets, avec les dessins de l'ancien écran Effets.
- `effets.ts` : les rangées d'un effet et les axes de l'Égaliseur ; `montres.ts` : les réglages d'une rangée tels qu'ils s'écrivent, pour cette page et pour la rangée d'effets de L'essentiel.

Dans ce dossier aussi, ce qui se décide sans écran : `facade.ts` (les familles, les cases d'un effet, les bascules sans case : tout vient du registre), `chaine.ts` (poser, déplacer, retirer, couper, en opérations du modèle), `glisser.svelte.ts`, `dessins.ts` et `traces.ts` avec `Traces.svelte` (le dessin de chaque effet), `courbes.ts` (les lois recopiées du moteur), `Baisse.svelte` et `baisse.ts` (le rail d'une baisse), `SpectreDerriere.svelte` (le spectre derrière l'Égaliseur).

**Un effet du registre s'affiche seul** : sa façade vient du registre (`facade` du module), et un essai vérifie qu'aucun réglage des 25 effets n'est hors d'atteinte. Un effet sans dessin à lui montre ses huit places en barres.

## Les dessins

Couleur et dynamique : les lois du moteur (`courbes.ts`), sans lissage ni suréchantillonnage. Mouvement et espace : des illustrations qui suivent les réglages. Trois mesures du moteur s'y ajoutent :

- **la baisse** (Compresseur, Porte, Pompe, Limiteur) : le rail de droite se remplit de haut en bas ; plein à 24 dB, sa moitié à 6 ;
- **le spectre derrière l'Égaliseur** : celui de la piste à sa sortie, après tous ses effets et son volume, pas celui qui entre dans l'Égaliseur (le moteur ne le donne pas) ;
- **la place des LFO et du suiveur** sur les cellules qu'ils mènent.

## « Non », au bout d'une course

Les coupe-bas à 20 Hz, les coupe-haut à 20 kHz, `saturation.graves` à 20 Hz et `bits.frequence` à 48 kHz ne font rien : la cellule écrit « Non » (`texte_min`, `texte_max` du registre). L'écoute du Compresseur et de la Porte garde « 20 Hz » : leur coupe-bas y filtre encore.

Essais : `essais/unitaires/effets-chaine`, `-facade`, `-courbes`, `essais/unitaires/grille-sculpter-mouvement.test.ts`, `essais/app/grille-sculpter-mouvement.test.ts`.
