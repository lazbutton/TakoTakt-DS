# sonotheque : l'écran des sons (S26)

`Ecran.svelte` se pose seul dans le cadre (`../../cadre/LISEZMOI.md`). Contre `Sonotheque.png` : `galerie/sonotheque.ts` pose la scène (deux cents sons inventés autour des 57 de la DS), `essais/app/cadre.test.ts` la compare.

## Les fichiers

- `sonotheque.svelte.ts` : ce qui est ouvert, un seul pour toute l'app (l'écran et l'en-tête de piste s'en servent) : les filtres, ce qu'on écoute, les gestes (`ecouter`, `charger`, `rendre`, `garder`, `voisin`, `varier`, `croiser`).
- `catalogue.ts` (une ligne par son, les filtres, les comptes), `carte.ts` (les places, les voisins, les noms), `charger.ts` (le fader), `miens.ts` (« Mes sons »), `forme.ts` et `variation.ts` (les dessins), `melangeurs.ts` (Varier et Croiser, en attente). Des fonctions pures.
- `sources.ts` : les sons d'usine de `mac/sons/`, pris à la construction de l'interface (l'index tout de suite, chaque son à la demande) : l'app construite ne lit jamais le dépôt. Un son ajouté entre dans l'app à la construction suivante, rien à inscrire.
- `Filtres.svelte`, `Liste.svelte` (virtualisée), `Carte.svelte`, `Varier.svelte`, `Croiser.svelte`, `Reglette.svelte`.

## Écouter sans charger

`atelier.essayer(operation)` (`../../etat/atelier.svelte.ts`) envoie au moteur la différence entre le projet et ce qu'il deviendrait, sans le changer ; `finirEssai` renvoie celle d'avant. Ni le projet ni son historique ne la voient ; toute autre action sur le projet la défait d'abord. La boucle fait entendre le son ; à l'arrêt, ou en « La note », une note tenue 0,8 s, plus longtemps si le son monte lentement (2 s au moins pour une texture, 4 s au plus) ; un kick pour la batterie.

Ce que le moteur ne sait pas encore faire : un canal d'écoute à part. Changer un son sur la piste elle-même coupe la queue des effets dont la sorte change, et les voix qui sonnent changent en route ; une piste du côté DS passe du côté Atelier le temps de l'écoute.

## Charger, garder

- Une piste importée de la DS a au fader le niveau de son son (−24 dB dans la démo) : un son de la sonothèque, réglé pour 0 dB, sortirait bas. Au premier chargement le fader revient à 0 dB et on le dit. Une variation ou un croisement de ce son garde son fader.
- « Garder » range le son écouté, sinon celui de la piste, dans « Mes sons » : dans le stockage local de l'app (son dossier de données), au format d'un son (`contrats/SON.md`), clé `mes-sons`. Le projet n'est pas touché. La croix d'un son à soi l'efface (deux coups).
- La préférence « La note » / « Dans la boucle », les versions poussées choisies : au même endroit. La famille, les voisins, le rayon, l'écart, « Garde » : avec le projet (`etat/garder.ts`).

## La version poussée

C'est une version de sa ligne (le bouton « DS / Poussé »), pas un son de plus : elle ne compte pas dans les totaux ni sur la carte.

## Varier et Croiser

`melangeurs.ts` dit ce que l'écran attend (`Melangeurs`) et en donne une version d'attente (`ATTENTE`) qui ne touche qu'aux huit macros. Les modèles de S31 la remplacent : `sonotheque.melangeurs = …`.

- `varier(depart, graine, ecart, garde)` : huit `FichierSon` ; `ecart` de 0 à 1 ; `garde` est `rien`, `enveloppes`, `filtres` ou `effets` (les noms de S31) ; la même graine redonne les mêmes.
- `croiser(coins, x, y)` : quatre `FichierSon` (haut gauche, haut droit, bas gauche, bas droit), un point de 0 à 1 ; au coin, exactement son son.

Varier part du son écouté, sinon de celui de la piste, et ne change pas quand on écoute l'une d'elles. Les coins : le départ et ses trois voisins de la carte ; une cellule du bas y met le son écouté.

## La carte

La place d'un son vient de ses mesures (`modele/sons.ts`, `placesSurLaCarte`) : à gauche le percuté, à droite le lent, en bas le sombre. « Mes sons » n'ont pas de mesures : ils n'y sont pas. Les flèches vont au son de ce côté.

## Ce qui diffère de `Sonotheque.png`

- La recherche est le composant commun : son exemple est d'un autre gris et 2 px à gauche.
- « DS » est centré dans sa ligne (la maquette le pose 2 px plus bas), et la liste a une barre de défilement.
- Les formes et les points de la carte sont ceux des vrais sons, mesurés par le moteur.
- Les ondes de Varier sont dessinées d'après les réglages de chaque variation ; aucune n'est écoutée dans la scène.
- La Flûte d'un projet de la DS ne vient pas de la sonothèque : l'en-tête ne la dit pas « modifié ». Dans une fenêtre de moins de 1300 px, « modifié » s'efface pour laisser le nom.
