# ecrans/batterie : les fûts, sans écran

| Fichier      | Quoi                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `fut.ts`     | ce qui s'écrit dans le projet : choisir un modèle, passer un son de la DS en couches, poser une frappe ; sans Svelte |
| `dessins.ts` | les dessins, calculés d'après les réglages ; sans Svelte                                                             |
| `choix.ts`   | le fût choisi, gardé avec le projet                                                                                  |
| `miens.ts`   | « My drums » : les fûts gardés, leur sample compris                                                                  |
| `sample.ts`  | d'un fichier de son à ce que joue un fût : le décoder, le tailler (S322)                                             |

Essais : `essais/unitaires/batterie-fut.test.ts`, `futs-sample.test.ts`.

## D'un fichier à un sample (`sample.ts`, S322)

`sampleDuFichier(nom, octets)` ne reçoit que des octets et un nom, jamais un chemin. WAV, MP3, AAC, FLAC et OGG passent par le décodeur de Chromium (`OfflineAudioContext` : aucune carte ne s'ouvre), à la fréquence que dit le fichier, 48 kHz au plus : un WAV de 16 bits ressort au bit près. L'AIFF et l'AIFF-C sans compression, que Chromium ne lit pas, se lisent à la main. Puis `tailler` : le silence du début s'ôte (sous −50 dB de la crête, 1 ms gardée avant l'attaque), celui de la fin aussi, quatre secondes au plus, 16 bits, un seul canal si les deux sont pareils.

Refusé (`SampleRefuse`) : plus de 64 Mo (8 s'il est compressé), vide, illisible, muet. Le morceau, lui, refuse ce qui le rendrait trop lourd (`SamplesTropLourds`).

Le poser : `samples.poser(fichiers, fut)` (`modes/zones/fut/samples.svelte.ts`), une annulation pour tous.

## Les fûts

- **Choisir un modèle** pose son son ; le muet, la note, le groupe, le pano et les envois restent (`modele/kit.ts`, tiré de `modeles.json`). Recliquer le modèle en place ne fait rien.
- **Un son de la DS** (les quatre premiers modèles) joue tel quel. Tourner un réglage de couche passe le fût en couches (`fut.couches` à 1) et le règle, en une annulation ; « Tel quel » y revient, les couches réglées restent.
- **La couleur d'un son de la DS tel quel** (S35) : il n'en prend que le pano et les envois. Allumer la Couleur la lui donne (`fut.ds_couleur` à 1) ; l'éteindre rend le son de la console.
- **L'onde exacte d'un fût** : aucun message ne la porte. Le dessin suit les lois du moteur (enveloppe, chute, FM, saturation), pas ses filtres ni son suréchantillonnage.
