# maquettes_bureau : TakoTakt sur Mac, la nouvelle fenêtre

La maquette jouable, avec le son, de la fenêtre que construit `mac/PLAN-MAC.md` : la pieuvre, huit bras, quatre lieux (COMPO écrire, SOUND finir un son, MIX mettre ensemble, LIVE jouer), à la souris. Elle fait foi pour l'écran et les gestes ; là où le plan et elle se contredisent, le plan a raison (« Ce qui s'écarte de la maquette »). Une fiche la lit, aucune ne la modifie. Ses planches : `mac/maquettes/bureau/`, une par état, à 1440 × 900.

Aucun paquet : Node 22 au moins, et le Chrome du Mac (sans fenêtre et sans un son) pour les essais et les planches.

- `node outils/maquettes_bureau/construire.mjs` écrit la page dans `build/maquettes-bureau/`, à servir par un serveur de fichiers. Au clavier : espace, ⌘Z, ⌘1 à ⌘4.
- `node outils/maquettes_bureau/essai.mjs <ecrire|finir|jouer|mots|hasard|vitesse> [graine]` : 43, 34, 24, 7, 4 et 6 essais, avec une vraie souris et un vrai clavier. `mots` cherche, à six tailles de fenêtre, deux mots l'un sur l'autre, un mot dehors, une cible trop petite (deux minutes).
- `node outils/maquettes_bureau/essai-moteur.mjs` : 41 essais du son, sans navigateur.
- `node outils/maquettes_bureau/photos.mjs` refait les planches. `photos.mjs <dossier> <largeur> <hauteur> <finesse> [état…]` pour d'autres images ; `vif-<état>` : avec le son en marche. `planche.mjs <dossier> <colonnes> <largeur d'une vignette> <noms…>` les réunit en `_p.png`.
- `charges.mjs` : les fichiers que la page demande.

Deux essais à la fois au plus. Les essais et les planches prennent des ports fixes de Chrome (9391, 9477, 9498, 9501 à 9589) : deux sessions ne lancent pas la même série en même temps.

| Fichier de `source/` | Quoi |
|---|---|
| `pieces.js` | ce que toutes les pages partagent : un réglage, ce qui le fait bouger, les dessins |
| `actions.js` | ce que font les boutons |
| `compo.js`, `sound.js`, `mix.js`, `live.js` | une page chacun |
| `feuilles.js` | les morceaux, l'export, les réglages |
| `bureau.js` | la barre du haut, et qui dessine quoi |
| `souris.js` | la souris, le clavier, le fondu, la sauvegarde |
| `morceau.js`, `moteur-mac.js` | partis de ceux de l'iPhone : le morceau, le son |
| `rendre.js` | le morceau en WAV, rangé dans un zip |
| `plugins.js` | des plugins inventés, rangés par genre |
| `partage.js` | des morceaux inventés, et où chacun en est sur les trois appareils |

Pas à elle : la maquette de l'iPhone (`outils/maquettes_bras/` : écran, réglages, synthé, sons, effets du site, `emprunts/`), dont `construire.mjs` retouche `app.js` une chaîne à la fois ; les dessins du Pupitre, pris dans l'app par la construction de la maquette de l'établi.

**Les plugins sont inventés** : le dépôt est public, aucun nom de plugin ni d'éditeur d'une vraie machine n'y entre. L'app lira la vraie liste.

**Aucun contrôleur à l'écran**, ni dessiné ni nommé : ils se branchent, ils ne se montrent pas.

Pas repris de l'Atelier, exprès : les pages des contrôleurs, la ligne d'aide, la page Expert d'un fût (49 réglages).

## Ce que la maquette fait semblant d'avoir

Un plugin sonne par l'un de ses vingt-cinq effets, et un synthé en plugin par son synthé ; la banque a 62 sons de la DS et 8 kits, pas les 281 de l'app ; les réglages de l'app (sortie, horloge) ne font rien. Rien n'a été essayé avec un contrôleur branché. Ce qui n'existe pas encore dans l'app est dans le tableau « Ce qui existe déjà » de `mac/PLAN-MAC.md`.

## Vu en passant

- **Un essai instable** : `essai-moteur.mjs`, « la table 5 », rate deux à quatre fois sur dix (42 essais dont 1 échec au lieu de 41). Le troisième oscillateur démarre à une phase tirée au hasard (`Math.random`, `moteur-mac.js`), et avec cette table le volume ne monte pas toujours des 2 % que l'essai demande. La maquette d'origine fait de même.
- Le moteur de la maquette de l'iPhone s'arrête si on retire un bras puis qu'on lance une scène qui le jouait : ses notes restent, sans hauteur. Corrigé ici (première retouche du moteur) et gardé par un essai ; pas dans `outils/maquettes_bras/`.
