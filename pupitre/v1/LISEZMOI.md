# Le Pupitre V1 : cinq molettes, l'écran, l'ESP32-S3, dans une boîte en carton

Fait le 29 décembre 2026. La demande : un encodeur cliquable à la place du bouton Shift, donc cinq en tout ; un plan de montage détaillé, d'abord dans une boîte de flash Godox X3 ; la meilleure utilité possible, en reprenant les dessins de Tako ; régler vite beaucoup de paramètres des sons, surtout pour le sound design, et aussi en live.

- **Le logiciel de la carte** : `logiciel/` (`./flasher.sh`). L'écran, les molettes, le MIDI, et un réseau ouvert entre les appareils.
- **La maquette jouable** : `node construire.mjs`, puis ouvrir `sortie/index.html` d'un double-clic dans Chrome. « Brancher le vrai » lui fait jouer le vrai Pupitre, branché en USB : ses molettes règlent le son, son écran montre celui de la page.
- **Le montage** : `montage-v1.pdf`, six pages à l'échelle 1 (`./gabarit.sh`), et une page 3D dont les sources sont dans `modele/`.
- **La façade seule** : `facade-noire.pdf` (`./gabarit.sh --noire`), `facade-blanche.pdf` (`--blanche`) ; la fenêtre et l'écran seuls, `fenetre-seule.pdf` (`python3 fenetre.py`). À imprimer à 100 %, sans « ajuster à la page » : l'écran posé sur son contour dit si l'échelle est bonne.

## L'usage (proposé, à valider)

Refait le 1er janvier 2027 d'après l'app et ses branches en cours. Les lieux sont les siens, dans son ordre : COMPO, SOUND, MIX, LIVE, et SONG pour le morceau. Huit écrans au plus par lieu, et derrière chacun ses autres réglages.

| Les quatre, sous l'écran | Tourner | Cliquer | Tenir et tourner |
|---|---|---|---|
| COMPO | règle | pose, retire | toutes les notes, ou toutes les pistes |
| SOUND | règle | avant, après | il bouge tout seul (un LFO) |
| MIX | règle | coupe, rend | toutes les pistes ; tenue seule : elle seule |
| LIVE | règle | lance, coupe | le temps du geste |

| **Tako**, à gauche | |
|---|---|
| Tourner | l'écran d'après |
| Cliquer | ce qu'il y a derrière, puis de nouveau devant |
| Deux clics (0,28 s) | l'autre lieu : le son, le live |
| Enfoncer et tourner | la piste, puis chaque fût du kit |
| Tenir | le plan : lieu, écran, piste, tempo, et les huit commandes |

| Tako tenue, sous le signe gravé | Cliquer | Tenir |
|---|---|---|
| ◐ | le son entier : avant, après | cette piste seule |
| ▶ | lire, arrêter | enregistrer la main dans les pas |
| ↶ | annuler ; puis tourner la même molette : annuler, refaire | revenir au drapeau |
| ✧ | garder le son | poser le drapeau |

- **MINE** : une molette tenue, un clic sur Tako, et ce réglage est à toi (huit places). Le même geste là-bas l'en retire.
- **MOUSE** : ce qu'on touche à la souris dans l'app vient sous les molettes ; sur son écran s'il en a un, sinon sur un fil de quatre. En LIVE, rien ne saute.
- **Les bords** : à gauche, un tiret par écran de la pile ; à droite, un point par piste, celle qu'on règle allumée.
- Les réglages sont lus dans `mac/contrats/reglages` à la construction ; ce que l'app prépare sans l'avoir encore dans ses contrats d'ici est dans `EN_COURS` (`pages.js`).

## La marge du prototype (à enlever pour la vraie version)

La fenêtre découpée dans le carton mange les bords de l'écran. La page rentre donc l'image de quatre points de chaque côté (2 mm), du noir autour ; « Marge noire du prototype », sous l'appareil, la règle de 0 à 12 en regardant le vrai écran. Les pages que la carte dessine seule (Wi-Fi, attente) ont la leur : `MARGE`, dans `logiciel/pupitre/src/coeur/ecran.h`.

Pour s'en défaire : mettre la marge à 0. Pour l'ôter du code : `page/marge.js`, sa ligne et `#marge` dans `index.html`, `#marge` dans `style.css`, le bloc « la marge du prototype » et `ToileRentree` (redevient `Toile`) dans `appareil.js`, la retouche `lettres` de `construire.mjs`.

## Les fichiers

| Fichier | Quoi |
|---|---|
| `cotes.mjs` | toutes les cotes et les broches ; le reste en dépend |
| `etapes.mjs` | les vingt étapes, les pièces, les pannes : repris par le PDF et la page 3D |
| `gabarit.mjs`, `gabarit.sh`, `echelle.mjs`, `fenetre.py` | les PDF |
| `pages.js` | les lieux, leurs écrans et ce qu'il y a derrière ; les 27 effets ; où vit chaque réglage de l'app |
| `dessins/` | les écrans qui ne sont pas dans `../ecrans-trait` : `mime`, `boulier`, `fils` (quatre réglages sur un fil), `variations` (un bras par piste), `idee`, `drapeau` ; `node rendre.mjs <nom> [--travail f.png]` les contrôle |
| `page/` | la maquette : `motifs.js` (les variations, les accords, les idées), `coeur.js` (le document, lire et écrire un réglage), `ecran.js` (ce que reçoit chaque dessin), `gestes.js` (un clic, deux, tenue : décidé là et nulle part ailleurs), `dits.js` (les mots sous les molettes), `appareil.js`, `chercher.js`, `son.js`, `moteur-v1.js` (le moteur du site, plus les effets, le séquenceur et les retours), `demo.js`, `vrai.js` (le vrai Pupitre en USB), `galerie.js` |
| `modele/` | les sources de la page 3D |

## Essayer

`node essai.mjs [graine] [gestes]` : chaque règle, chaque réglage de l'app sous une molette, puis des gestes au hasard. `node essai-demo.mjs [sortie.wav]` : la démonstration entière, ses niveaux. `node essai-son.mjs` : le moteur joue ce que la page règle (notes comptées, niveaux mesurés). `cd logiciel/essais && make && ./essais && make radio && ./radio && node page.mjs` : le logiciel de la carte, et la maquette contre lui. `./photo.sh` : une photo de la page, servie sur le port 8141.

## Vérifié, pas vérifié

- Broches et prises : guide d'Espressif (DevKitC-1 v1.1) ; la prise USB est du côté de J3, l'UART du côté de J1. Écran : fiche Newhaven, et les réglages de U8g2 pour ce même écran. L'ESP32-S3 n'a que quatre compteurs d'encodeur : les cinq molettes se lisent par les contacts, deux mille fois par seconde.
- L'écran réel, relevé sur des photos : la vitre est au milieu du circuit vert, pas du cadre noir. Le modèle 3D la pose encore 2 mm trop en avant.
- Dans la maquette, des réglages bougent sans s'entendre (« muet ici ») : son petit synthé est celui de la DS, pas celui de l'app.
- Rien n'a été écouté ; l'écran n'a pas encore été allumé.
