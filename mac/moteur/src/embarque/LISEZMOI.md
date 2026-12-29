# embarque : le moteur dans l'app d'un téléphone

Écrit par S400 ; le banc et la puissance par S404. Sur le Mac, le moteur est un programme à part, `atelier-moteur`, que l'app lance. Un téléphone n'en lance pas : le même code se compile donc aussi en bibliothèque, `libatelier-embarque.a`, qui tourne dans l'app. Elle parle le même protocole, sur une prise que l'app lui donne.

| Fichier | Quoi |
|---|---|
| `atelier_embarque.h` | **l'entrée, en C** : lancer, arrêter, la veille, où il en est, importer un `.sds`. Elle dit ce que promet chaque fonction |
| `atelier_embarque.cpp` | ce que fait `principal.cpp` pour le Mac, dans des fils à lui |
| `export_ici.*` | l'export dans le même programme, par un second moteur |
| `sans_plugins.cpp` | ce que le moteur demande à `plugins/`, sans plugins |
| `fil.*` | un fil avec la pile d'un programme (8 Mo) |
| `un_seul.h` | la place du seul moteur : à l'app, ou au banc |
| `banc.h` | **le banc, en C** : ce téléphone tient-il un morceau ? |
| `banc.cpp`, `donnees.*` | ses mesures ; la démo et les sons qu'il porte dans le programme (fabriqués par `donnees.py`) |
| `morceaux.*` | la démo, la démo poussée, huit pistes pleines : les mêmes que `essais/mesures/morceau.*`, qui les prend ici |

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
- **Derrière** (`ATELIER_DERRIERE`, S452) : ce qui joue joue encore ; arrêté, le moteur s'endort de lui-même une seconde après que plus rien ne s'entend (−80 dB : la queue d'une réverbe met une demi-minute à rejoindre le zéro). Une démo pleine d'effets : huit secondes de son après l'arrêt. **La page d'un téléphone est figée quand on ne la voit pas** : rien de ce qui doit marcher là ne passe donc par la prise. `atelier_lecture` lit ou arrête (l'écran verrouillé), et réveille un moteur endormi ; lire refait ce que l'app a lu en dernier, la boucle, ou le morceau d'où il s'est arrêté. `atelier_options.lecture` prévient l'app chaque fois que la lecture part ou s'arrête, et `atelier_etat.lecture` dit où elle en est, même si plus personne ne lit la prise.
- **La partie qui tourne** : LOOP est tenu par le moteur, devant comme derrière (`partie_tenue`, 45200, que la page n'envoie que quand cela change) : une page figée ne relancerait rien.
- **Un plugin** du Mac garde sa place, son état et ce que tiennent ses huit places dans le morceau, l'app apprend qu'il manque (`plugin_dit`, présence 0), et le son passe. Un synthé (S641) de même : la piste joue ses voix, ou ses boucles si le bras est imprimé (S642, `src/impression/`) ; l'app ne parle alors pas du plugin au moteur. Ce qu'on demande de ses boutons (64000 à 64003) reste sans réponse. L'export s'en passe sans se plaindre.
- **Relire un `.sds`** passe par `ds::relire_projet`, un fil à la fois : pour une ancienne version, le cœur travaille dans une mémoire commune à tout le programme.

## La puissance et les fils (S404)

`atelier_options.facteur` : combien de fois la fréquence de la carte calculent les voix, 8 (le Mac), 4 ou 2. `atelier_options.fils` : ceux qui aident le fil du son (4 sur un Mac, qui a quatre cœurs rapides ; un iPhone en a deux). Les deux se donnent au lancement et valent pour ce moteur ; ce sont des réglages de l'app, jamais du morceau. Au-dessus de 60 kHz la carte en demande moins, et le choix n'y ajoute rien (`facteur_choisi`, `noyau/bloc.h`). L'export prend toujours le plus fin. `atelier_regarder` dit ceux qui jouent.

Ce que perd le son à 4, puis à 2 (`atelier-essais --banc embarque_la_puissance`) : `essais/mesures/LISEZMOI.md`, « La puissance ».

## Le banc (S404)

`atelier_banc_lancer` joue, par la vraie sortie et dans les fils du son, comme l'app :

1. **le morceau plein, à 8, avec deux, trois puis quatre fils** (vingt secondes chacun). Il garde ceux qui laissent le moins de trous, puis la moindre charge ; à deux centièmes près, les moins nombreux ;
2. **la démo, la démo poussée et le morceau plein, à 8 puis à 4**, une minute chacun, avec ces fils-là ;
3. **le même morceau plein, dix gestes du live tenus à fond, chacun sur trois pistes** (« Live », S513), de même : le plus lourd qu'on puisse lui demander. Une boucle à la place d'une piste l'allège, elle n'a pas de voix à calculer (`essais/mesures/LISEZMOI.md`, « L'iPhone debout »). Il n'entre pas dans le verdict.

Pour chacun : la part du temps d'un bloc que prend le rappel, en moyenne, pour 99 blocs sur 100, et au pire ; les trous ; la chaleur du téléphone. Le temps est celui de l'horloge, l'attente des autres fils comprise : c'est lui que la carte attend. Le verdict suit la règle du plan : 8 si 99 blocs sur 100 du morceau plein tiennent sous 70 %, sans un trou ; sinon 4. En tout, un peu plus de neuf minutes. Les fils retenus se gardent dans l'app et valent au lancement suivant ; la puissance reste à 8 tant que l'utilisateur n'a pas lu le banc. Un moteur neuf pour chaque mesure, et aucun autre dans l'app pendant ce temps.

Les essais : `atelier-essais embarque` (`essais/embarque/`). `essais/embarque/lien.c` est le petit programme qui prouve que la bibliothèque se lie pour iOS.
