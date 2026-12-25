# sonotheque : les sons, sans écran

Les feuilles de sons (`feuilles/sons/`, `feuilles/sons-complet/`), le dock et les contrôleurs s'en servent.

## Les fichiers

- `sonotheque.svelte.ts` : ce qui est ouvert, un seul pour toute l'app (toutes les vues s'en servent) : les filtres, ce qu'on écoute, les gestes (`ecouter`, `charger`, `rendre`, `garder`, `voisin`, `varier`, `faireVariations`, `croiserIci`), la liste d'une piste (`pourLaPiste`).
- `tri.svelte.ts` (S211) : le tri à l'oreille, `sonotheque.tri`. `variations.ts` (S211) : de quel son part chaque « Vary ».
- `catalogue.ts` (une ligne par son, les filtres, les comptes), `carte.ts` (les places, les voisins, les noms), `charger.ts` (le fader), `miens.ts` (« Mes sons »), `variation.ts` (les dessins), `melangeurs.ts` (ce que les vues demandent à `modele/varier.ts` et `modele/croiser.ts`). Des fonctions pures.
- `sources.ts` : les sons d'usine de `mac/sons/`, pris à la construction de l'interface (l'index tout de suite, chaque son à la demande) : l'app construite ne lit jamais le dépôt. Un son ajouté entre dans l'app à la construction suivante, rien à inscrire.

## Ce que les écrans appellent (S211)

Pour la piste choisie (`atelier.piste`), sauf quand une tranche se donne. Rien ici n'ouvre d'écran.

```ts
sonotheque.varier(); // une autre version du son de la piste, posée tout de suite ; une annulation par appui
await sonotheque.voisin(1); // « › » : le son d'à côté dans sa famille, chargé ; -1 : « ‹ »
sonotheque.aCote(1); // le même, sans le charger : Entree | null (null : ‹ › n'ont nulle part où aller)
sonotheque.aCote(1, id); // celui d'à côté de ce son-là : la molette du MiniLab, qui écoute sans charger
sonotheque.pourLaPiste(tranche); // les sons d'une feuille, triés pour la piste, sans les jetés
sonotheque.pourLaPiste(tranche, { montrer: 'gardes' }); // ou 'tous' : les jetés aussi
sonotheque.aTrier(tranche); // les mêmes, tous, dans un ordre que garder et jeter ne bougent pas
sonotheque.tri.garder(id); // jeter(id), oublier(id)
sonotheque.tri.etat(entreeOuId); // 'garde', 'jete' ou null
sonotheque.tri.comptes(sons); // { gardes, jetes, reste } ; sans rien : de tous les sons, kits compris
sonotheque.tri.noterIci(id); // on en est à ce son ; sonotheque.tri.ici le redit
sonotheque.tri.reprise(sons); // le son par où reprendre dans cette liste ; null : tout est trié
```

- **`varier`** part du son d'origine, jamais de la variation d'avant : dix appuis n'en éloignent pas plus qu'un. La graine avance d'un à chaque appui, même après une annulation : une version refusée ne revient pas. Son écart et ce qu'elle garde sont « Écart » et « Garde » de la feuille en grand (25 % et les enveloppes, sans y toucher). Elle s'appelle « Brume, variation 3 », et garde le fader. **Retouchée**, une variation est le son qu'on s'est fait : l'appui suivant part d'elle, réglages compris. D'un morceau rouvert, on ne sait plus d'où venait la sienne : l'appui part de ce que la piste a. Rien ne joue si la lecture est arrêtée.
- **`voisin`** ne regarde ni la recherche ni les filtres d'une feuille. La famille est celle du son de la piste, sinon la première de sa sorte (`FAMILLES_DE_LA_SORTE`, `modele/sons.ts`). Dès que le tri a gardé un son de cette famille, il ne passe que par les gardés, « Mes sons » compris : un son à soi qu'on n'a pas trié n'y sort plus. En revenant à un son, on retrouve la version (poussée ou non) que la piste en avait.
- **`pourLaPiste`** : une liste à plat, une famille après l'autre (`e.son.famille`), celles de la sorte de la piste d'abord. Chercher dedans : `filtrer` (`catalogue.ts`), qui garde l'ordre.
- **Le tri** est à l'app, dans son stockage (clé `tri-des-sons`), et ne s'annule pas. Une ligne vaut un son : la version poussée a l'état de sa ligne, et les comptes sont ceux des lignes (208 pour les 265 sons d'usine, dont 57 versions poussées). Effacer un son à soi efface son tri.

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
- Les calculer prend quelques dixièmes de seconde : les vues les font 150 ms après le dernier changement de départ (la liste ne les attend pas, une flèche tenue n'en calcule aucune), et seulement quand le module est là. En attendant, les pads d'avant s'effacent et ne se touchent pas.
- Chaque pad montre l'onde de la variation (ses oscillateurs dans ses filtres ; pour un kit, ses trois premiers fûts), et grossit quatre fois ce qui l'écarte du son de départ : à 25 %, les huit dessins seraient sinon presque les mêmes. Les enveloppes et les effets ne s'y voient pas.
- **Croiser** : le départ et ses trois voisins de la carte aux coins ; une cellule du bas y met le son écouté. La batterie ne propose que des kits, les autres pistes que des instruments : un coin posé ailleurs ne suit pas. En tirant le point, un mélange par image au plus ; au lâcher, tout de suite.

## La carte

La place d'un son vient de ses mesures (`modele/sons.ts`, `placesSurLaCarte`) : à gauche le percuté, à droite le lent, en bas le sombre. « Mes sons » n'ont pas de mesures : ils n'y sont pas. Les flèches vont au son de ce côté.
