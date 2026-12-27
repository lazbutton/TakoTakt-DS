# embarque : le moteur dans l'app d'un téléphone

Écrit par S400. Sur le Mac, le moteur est un programme à part, `atelier-moteur`, que l'app lance. Un téléphone n'en lance pas : le même code se compile donc aussi en bibliothèque, `libatelier-embarque.a`, qui tourne dans l'app. Elle parle le même protocole, sur une prise que l'app lui donne.

| Fichier | Quoi |
|---|---|
| `atelier_embarque.h` | **l'entrée, en C** : lancer, arrêter, la veille, où il en est, importer un `.sds`. Elle dit ce que promet chaque fonction |
| `atelier_embarque.cpp` | ce que fait `principal.cpp` pour le Mac, dans des fils à lui |
| `export_ici.*` | l'export dans le même programme, par un second moteur |
| `sans_plugins.cpp` | ce que le moteur demande à `plugins/`, sans plugins |
| `fil.*` | un fil avec la pile d'un programme (8 Mo) |

## La construire, la lier

`make -C mac moteur-ios` : `mac/build/moteur-ios/iphoneos/libatelier-embarque.a` et `mac/build/moteur-ios/iphonesimulator/libatelier-embarque.a` (arm64, iOS 17). `SORTES=iphonesimulator` : l'une des deux. Dans un projet Xcode :

- `LIBRARY_SEARCH_PATHS = $(SRCROOT)/../build/moteur-ios/$(PLATFORM_NAME)`, `HEADER_SEARCH_PATHS = $(SRCROOT)/../moteur/src/embarque` ;
- `OTHER_LDFLAGS = -latelier-embarque -lc++`, et les bibliothèques du système : AudioToolbox, AVFAudio, Accelerate, CoreFoundation, CoreMIDI, Foundation.

**Rien de plus** : ni `-force_load`, ni `-all_load`, ni `-ObjC`. Les modules du son s'inscrivent seuls, par une variable de leur fichier, et d'une archive ordinaire l'éditeur de liens jetterait ces fichiers sans rien dire : le moteur serait muet. Ici l'archive ne contient qu'**un seul objet**, fondu par `ld -r` : elle est prise entière ou pas du tout, et l'éditeur de liens garde les inscriptions quand il élague. `atelier_regarder` dit combien de modules sont là (`modules`) ; un essai le compare au programme du Mac.

Rien n'en dépasse que `atelier_…` : la construction échoue sinon. Elle peut donc vivre à côté d'un autre cœur de la DS dans la même app, et `atelier-essais` la lie telle quelle à côté du moteur du Mac.

## Ce qu'elle a de moins que le programme du Mac

| Ce qui n'y est pas | Pourquoi |
|---|---|
| `principal.cpp` | l'entrée standard, les signaux, le secret : à un programme, pas à une app |
| `materiel/sortie_coreaudio.*` (sur iOS seulement) | `AudioHardware.h` n'existe pas sur iOS. Avec `materiel/sortie.cpp`, qui choisit la sortie, c'est le seul code qui n'y compile pas |
| `plugins/cocoa.mm`, `plugins/fenetre.mm` | AppKit |
| `plugins/recherche.cpp`, `lien/export.cpp` | `posix_spawn` : le SDK d'iOS le déclare, mais une app n'a pas le droit de lancer un programme |
| le reste de `plugins/` | se compile, et ne servirait à rien : iOS n'a pas de VST3, et ne charge pas le code d'un autre |
| `outils/commandes.cpp`, les outils de la sonothèque, `outils/midi.cpp`, `materiel/midi_essai.cpp` | les commandes d'un terminal et les essais |

Construite pour macOS (par les essais), elle garde `sortie_coreaudio`. Le programme `atelier-apercu` (l'image de la console dans Importer) n'est pas dedans non plus.

## À savoir

- **Un seul moteur à la fois.** `atelier_lancer` refuse le second au lieu d'arrêter l'app : le cœur de la DS n'a qu'un état par programme (`ds/console.h`).
- **L'export joue avec la musique, ou à sa place.** Un morceau sans piste du côté de la DS s'exporte pendant que l'autre moteur joue. Un morceau qui en a une a besoin de la console : la lecture s'arrête (`position` le dit), la console est prêtée au rendu puis revient comme elle était. Pendant ce prêt rien ne joue : lire ou toucher une note répond `erreur` 4, un second export `export_fini` à 0, un réglage se fait au retour ; ouvrir un autre morceau abandonne l'export (`export_fini` à 0). Un morceau repris de la DS par l'import est, lui, du côté de l'Atelier : il ne s'arrête pas.
- **Aucun export ne peut fermer l'app.** Le rendu prend la console qu'on lui prête ; sans elle, si le programme en a déjà une, il refuse (`ConsoleDS::une_la`) au lieu d'en faire une seconde. Ce qui manquerait de mémoire en route est rendu comme un échec.
- **La veille** ferme la sortie et ne laisse tourner aucun fil : ils attendent tous, sans réveil périodique. Du côté de l'Atelier, ce qui joue reprend à l'échantillon près ; du côté de la DS, les notes que la console avait reçues d'avance (une trentaine de millisecondes) se perdent, comme quand on change de carte sur le Mac. Ce qui a sonné il y a plus d'une seconde ne rouvre pas la sortie au réveil.
- **Un plugin** du Mac garde sa place et son état dans le morceau, l'app apprend qu'il manque (`plugin_dit`, présence 0), et le son passe. L'export s'en passe sans se plaindre.
- **Relire un `.sds`** passe par `ds::relire_projet`, un fil à la fois : pour une ancienne version, le cœur travaille dans une mémoire commune à tout le programme.

Les essais : `atelier-essais embarque` (`essais/embarque/`). `essais/embarque/lien.c` est le petit programme qui prouve que la bibliothèque se lie pour iOS.
