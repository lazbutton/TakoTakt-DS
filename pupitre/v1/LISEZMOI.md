# Le Pupitre V1 : cinq molettes, l'écran, l'ESP32-S3, dans une boîte en carton

Fait le 29 décembre 2026. La demande : un encodeur cliquable à la place du bouton Shift, donc cinq en tout ; un plan de montage détaillé, d'abord dans une boîte de flash Godox X3 ; la meilleure utilité possible, en reprenant les dessins de Tako ; régler vite beaucoup de paramètres des sons, surtout pour le sound design, et aussi en live.

- **Le logiciel de la carte** : `logiciel/` (`./flasher.sh`). L'écran, les molettes, le MIDI, et un réseau ouvert entre les appareils.
- **La maquette jouable** : `node construire.mjs`, puis ouvrir `sortie/index.html` d'un double-clic dans Chrome. « Brancher le vrai » lui fait jouer le vrai Pupitre, branché en USB : ses molettes règlent le son, son écran montre celui de la page.
- **Le montage** : `montage-v1.pdf`, six pages à l'échelle 1 (`./gabarit.sh`), et une page 3D dont les sources sont dans `modele/`.
- **La façade seule** : `facade-noire.pdf` (`./gabarit.sh --noire`), `facade-blanche.pdf` (`--blanche`) ; la fenêtre et l'écran seuls, `fenetre-seule.pdf` (`python3 fenetre.py`). À imprimer à 100 %, sans « ajuster à la page » : l'écran posé sur son contour dit si l'échelle est bonne.

## L'usage (proposé, à valider)

| | Tourner | Cliquer | Tenir |
|---|---|---|---|
| **Tako**, à gauche de l'écran | l'écran d'après, dans l'ordre du son | SOUND ou LIVE | le plan ; et tournée : la piste ; et un clic dessous : avant/après, lecture, annuler, garder |
| **Les quatre** sous l'écran | ce qui est au-dessus | avant, après | et tournée : en SOUND, le réglage bouge tout seul (un LFO, la marionnette) ; en LIVE, le temps du geste |

La ligne SOUND suit le son : un écran de plus par effet posé, la table d'ondes seulement s'il en a une.

## Les fichiers

| Fichier | Quoi |
|---|---|
| `cotes.mjs` | toutes les cotes et les broches ; le reste en dépend |
| `etapes.mjs` | les vingt étapes, les pièces, les pannes : repris par le PDF et la page 3D |
| `gabarit.mjs`, `gabarit.sh`, `echelle.mjs`, `fenetre.py` | les PDF |
| `pages.js` | l'ordre des écrans de la V1 |
| `dessins/` | les deux écrans qui ne sont pas dans `../ecrans-trait` : `mime` (la pieuvre mime quatre sons) et `boulier` ; `node rendre.mjs <nom> [--travail f.png]` les contrôle |
| `page/` | la maquette : `coeur.js` (tout ce que font les molettes, sans la page), `appareil.js`, `son.js`, `moteur-v1.js` (le moteur du site, plus une chaîne d'effets par piste), `demo.js`, `vrai.js` (le vrai Pupitre en USB), `galerie.js` |
| `modele/` | les sources de la page 3D |

## Essayer

`node essai.mjs [graine]` : les gestes, puis 6 000 au hasard. `node essai-demo.mjs [sortie.wav]` : la démonstration entière, ses niveaux. `node essai-son.mjs` : le moteur. `cd logiciel/essais && make && ./essais && make radio && ./radio && node page.mjs` : le logiciel de la carte, et la maquette contre lui. `./photo.sh` : une photo de la page, servie sur le port 8141.

## Vérifié, pas vérifié

- Broches et prises : guide d'Espressif (DevKitC-1 v1.1) ; la prise USB est du côté de J3, l'UART du côté de J1. Écran : fiche Newhaven, et les réglages de U8g2 pour ce même écran. L'ESP32-S3 n'a que quatre compteurs d'encodeur : les cinq molettes se lisent par les contacts, deux mille fois par seconde.
- L'écran réel, relevé sur des photos : la vitre est au milieu du circuit vert, pas du cadre noir. Le modèle 3D la pose encore 2 mm trop en avant.
- Rien n'a été écouté ; l'écran n'a pas encore été allumé.
