# sonotheque : l'écran des sons (S26)

`Ecran.svelte` se pose seul dans le cadre (`../../cadre/LISEZMOI.md`). Contre `Sonotheque.png` : `galerie/sonotheque.ts` pose la scène (deux cents sons inventés autour des 57 de la DS), `essais/app/cadre.test.ts` la compare.

## Les fichiers

- `sonotheque.svelte.ts` : ce qui est ouvert, un seul pour toute l'app (l'écran et l'en-tête de piste s'en servent) : les filtres, ce qu'on écoute, les gestes (`ecouter`, `charger`, `rendre`, `garder`, `voisin`, `varier`, `faireVariations`, `croiserIci`).
- `catalogue.ts` (une ligne par son, les filtres, les comptes), `carte.ts` (les places, les voisins, les noms), `charger.ts` (le fader), `miens.ts` (« Mes sons »), `forme.ts` et `variation.ts` (les dessins), `melangeurs.ts` (ce que l'écran demande à `modele/varier.ts` et `modele/croiser.ts`). Des fonctions pures.
- `sources.ts` : les sons d'usine de `mac/sons/`, pris à la construction de l'interface (l'index tout de suite, chaque son à la demande) : l'app construite ne lit jamais le dépôt. Un son ajouté entre dans l'app à la construction suivante, rien à inscrire.
- `Filtres.svelte`, `Liste.svelte` (virtualisée), `Carte.svelte`, `Varier.svelte`, `Croiser.svelte`, `Reglette.svelte`.

## Écouter sans charger

`atelier.essayer(operation)` (`../../etat/atelier.svelte.ts`) envoie au moteur la différence entre le projet et ce qu'il deviendrait, sans le changer ; `finirEssai` renvoie celle d'avant. Ni le projet ni son historique ne la voient ; toute autre action sur le projet la défait d'abord. La boucle fait entendre le son ; à l'arrêt, ou en « La note », une note tenue 0,8 s, plus longtemps si le son monte lentement (2 s au moins pour une texture, 4 s au plus) ; pour un kit, ses huit fûts, un par quart de seconde.

Ce que le moteur ne sait pas encore faire : un canal d'écoute à part. Changer un son sur la piste elle-même coupe la queue des effets dont la sorte change, et les voix qui sonnent changent en route ; une piste du côté DS passe du côté Atelier le temps de l'écoute.

## Charger, garder

- Une piste importée de la DS a au fader le niveau de son son (−24 dB dans la démo) : un son de la sonothèque, réglé pour 0 dB, sortirait bas. Au premier chargement le fader revient à 0 dB et on le dit. Une variation ou un croisement de ce son garde son fader.
- « Garder » range le son écouté, sinon celui de la piste, dans « Mes sons » : dans le stockage local de l'app (son dossier de données), au format d'un son (`contrats/SON.md`), clé `mes-sons`. Le projet n'est pas touché. Deux sons ne portent jamais le même nom, ceux de l'app compris : un Reese gardé s'appelle « Reese 2 ». La croix d'un son à soi l'efface (deux coups).
- La préférence « La note » / « Dans la boucle », les versions poussées choisies : au même endroit. La famille, les voisins, le rayon, l'écart, « Garde » : avec le projet (`etat/garder.ts`).

## La version poussée

C'est une version de sa ligne (le bouton « DS / Poussé »), pas un son de plus : elle ne compte pas dans les totaux ni sur la carte.

## Varier et Croiser

Les modèles de S31 (`modele/LISEZMOI.md`), passés par `melangeurs.ts` : `sonotheque.melangeurs`, qu'un essai remplace pour compter les appels.

- **Varier** part du son écouté, sinon de celui de la piste, et ne change pas quand on écoute l'une de ses variations. « Écart » est leur `ampleur`, « Garde » leur `garde`, « Encore » une autre graine : la même redonne les mêmes. Une variation écoutée s'appelle « Brume, variation 3 » ; chargée, la piste prend ce nom (dans le projet aussi) et garde l'identifiant de Brume ; elle se dit « modifié » une fois retouchée, si c'est depuis le chargement (d'un projet rouvert, on ne peut plus le savoir). Les variations d'une variation repartent du nom du son : « Brume, variation 5 ».
- Les calculer prend quelques dixièmes de seconde : `Varier.svelte` les fait 150 ms après le dernier changement de départ (la liste ne les attend pas, une flèche tenue n'en calcule aucune), et seulement quand le module est là. En attendant, les pads d'avant s'effacent et ne se touchent pas.
- Chaque pad montre l'onde de la variation (ses oscillateurs dans ses filtres ; pour un kit, ses trois premiers fûts), et grossit quatre fois ce qui l'écarte du son de départ : à 25 %, les huit dessins seraient sinon presque les mêmes. Les enveloppes et les effets ne s'y voient pas.
- **Croiser** : le départ et ses trois voisins de la carte aux coins ; une cellule du bas y met le son écouté. La batterie ne propose que des kits, les autres pistes que des instruments : un coin posé ailleurs ne suit pas. En tirant le point, un mélange par image au plus ; au lâcher, tout de suite.

## La carte

La place d'un son vient de ses mesures (`modele/sons.ts`, `placesSurLaCarte`) : à gauche le percuté, à droite le lent, en bas le sombre. « Mes sons » n'ont pas de mesures : ils n'y sont pas. Les flèches vont au son de ce côté.

## Ce qui diffère de `Sonotheque.png`

- La liste a une barre de défilement (0,65 % de sa zone), et plus de seize nappes : 2,1 % en tout, avec les formes.
- La ligne qu'on regarde n'a pas de trait et fait 33 points : celles d'après remontent d'un point, comme dans le tableau de la maquette.
- Les formes et les points de la carte sont ceux des vrais sons, mesurés par le moteur.
- Les ondes de Varier sont celles des vraies variations, et aucune n'est écoutée dans la scène ; Croiser n'a pas la trace d'un glissé.
- Sur la batterie, la maquette écrit le modèle du fût plus pâle que son nom.
- La Flûte d'un projet de la DS ne vient pas de la sonothèque : l'en-tête ne la dit pas « modifié ». Dans une fenêtre de moins de 1300 px, « modifié » s'efface pour laisser le nom.
