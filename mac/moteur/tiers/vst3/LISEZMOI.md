# tiers/vst3 : les interfaces VST3 de Steinberg

La seule chose d'un tiers que le moteur embarque : de quoi parler à un plugin VST3 (`src/plugins/`).

- **D'où** : `https://github.com/steinbergmedia/vst3_pluginterfaces`, l'étiquette `v3.8.1_build_84`, le commit `4f547e8e102b47de4a8b8aaf343c73b700786372`. Le SDK VST3 3.8.1 (build 84).
- **Licence** : MIT (`LICENSE.txt`, tel quel). Steinberg a mis tout le SDK sous MIT à la version 3.8.0 ; **jamais une version d'avant**, qui serait sous GPLv3 ou sous un contrat à signer.
- **Ce qui est pris** : 28 fichiers de `pluginterfaces/`, recopiés à l'octet près : les interfaces et leurs identifiants. Ni `public.sdk`, ni `base`, ni VSTGUI : l'hôte est écrit ici, parce que celui du SDK alloue dans le fil du son. `gui/iplugview.h` est la vue d'un plugin, que pose `src/plugins/fenetre.mm`.
- **Rien ne se télécharge** à la compilation. Ces fichiers ne se modifient pas ; ils se compilent sans nos avertissements (`moteur/CMakeLists.txt`, la cible `vst3`).

**Changer de version** : relire sa licence d'abord. Puis recopier les mêmes fichiers, refaire cette page, et passer `atelier-essais plugins`.

**Le nom « VST »** est une marque de Steinberg. La licence MIT ne demande rien de l'écrire ; l'écrire à l'écran, sur un site ou dans une notice demande leur logo à côté et cette phrase, dans les crédits (`VST3_Usage_Guidelines.pdf` du SDK) : « VST is a registered trademark of Steinberg Media Technologies GmbH. » L'écran dit donc « plugin », pas « VST ».
