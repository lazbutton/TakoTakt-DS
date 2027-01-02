# outils : ce que le moteur fait sans l'app

- `atelier-moteur --rendre <x.sds> <x.wav>` : rend le projet hors ligne, comme l'app l'ouvre et l'entend. Options : `--frequence` (de 44100 à 96000 ; 48000), `--format 16|24|32` (16 et 24 bits avec bruit de dispersion, ou 32 bits flottants), `--mesures n` (sinon un tour : quand accords et motifs se retrouvent à leur début), `--depuis n` (la mesure du morceau d'où se compte la boucle ; 0) et `--tenue` (elle reprend ses accords à chaque tour de son cycle), pour la section d'un morceau à suites (S802), `--deroule` (le morceau entier, scène après scène, au lieu de ces mesures), `--pistes` (un fichier par tranche qui s'entend, dans le dossier `x.wav`), `--avance` (une ligne par centième fait). `-` : le projet vient de l'entrée standard.
- `--messages` : le projet n'est pas un `.sds` mais les trames du protocole, de `projet_debut` à `projet_fin` (`lien/projet.h`). C'est ainsi que l'export de l'app rend un projet de l'Atelier.
- `--sons <takotakt/sons>` : les sons du Lab que nomme le `.sds`, pris dans ce dossier. Sans lui, ou sans le fichier, la piste joue ses oscillateurs.
- `--ds` : la console DS seule, avec son propre séquenceur : la référence. Elle va de 8 000 à 384 000 Hz.
- `atelier-moteur --poser <cible> <pret> [empreinte]`, `--deplacer <de> <vers>`, `--conflits <dossier> <travail>`, `--resolus <morceau> <empreinte>…` : poser un morceau dans un dossier que d'autres écrivent aussi (`morceaux.*`, S650). Node ne sait ni échanger deux fichiers d'un coup, ni se coordonner avec iCloud. L'app seule s'en sert (`app/src/principal/morceaux.ts`) ; rien n'est lu du morceau. Hors du moteur embarqué.
- `atelier-moteur --imprimer <messages | -> <sortie> --tranche t --impulsions n --variations 0,2 [--avance]` (S642) : un bras en boucles d'AAC, écrites dans `sortie` en messages `piste_imprimee` (`impression/LISEZMOI.md`).
- `atelier-moteur --vers-ds <x.json | -> <dossier>` (S643) : l'import à l'envers, un `.sds` et ses sons du Lab, tel que le dit `mac/contrats/VERS-DS.md`.
- `atelier-moteur --poser-carte <dossier> <carte/takotakt>` (S652, `carte.*`) : pose ce dossier sur la carte d'une DS sans y rien remplacer ; la carte est comme avant s'il n'y arrive pas. Écrit « avance 0.42 », puis `{"fichier": "moon_2"}` ou `{"refus": "pleine", "detail": …}` ; SIGTERM l'arrête. L'app seule s'en sert (`app/src/principal/vers-ds.ts`). Hors du moteur embarqué.
- `atelier-moteur --importer <x.sds>` : le projet en JSON, tel que le dit `mac/contrats/IMPORT.md`.
- `atelier-moteur --demo <x.sds>` : écrit la démo de la DS.
- `atelier-moteur --sons <mac/sons> [--fils n] [nom…]`, `--mesurer-sons <mac/sons>`, `--niveler-sons <x.json>…`, `--recabler-sons [--fils n] <x.json>…`, `--ecouter-sons <mac/sons> <dossier>` : la sonothèque (S30). Quand s'en servir : `mac/sons/LISEZMOI.md`.
- `atelier-moteur --mesurer-futs <mac/sons> [--fils n]` : les 640 sons d'un fût, leurs mesures et leur place sur la carte (`futs.*`, S304), dans `mac/sons/futs.json`. À relancer quand un kit, un modèle ou le son d'un fût change : l'essai `futs_les_sons_sont_ceux_du_moteur` le réclame.
- `atelier-moteur --intensites [--fils n]` (S31) : l'intensité de sons donnés à l'entrée, sans rien écrire. Un son par ligne (son JSON sur une ligne) ; à la sortie, une ligne par son, dans le même ordre : `-23.004 -6.120` (LUFS, vraie crête en dB, avec un point), ou « illisible » et pourquoi. Code 1 si l'un d'eux l'est.
- `atelier-moteur --plugins [dossier…]` (S203) : cherche les plugins VST3 et les écrit, un par ligne, puis ceux qui ne se sont pas présentés. Sans dossier, ceux du Mac : chacun se charge alors dans un programme à part, `atelier-moteur --sonder-plugin <x.vst3>`. À lancer **à la main** : aucun essai ne le fait sans dossier. `src/plugins/LISEZMOI.md`.
- `atelier-apercu <x.sds> <x.png>` : **un autre programme**, à côté du moteur. Les deux écrans de la DS pour ce projet, à l'arrêt, page Pas : 512 × 780, l'écran du haut, 12 lignes noires, l'écran du bas. Il ne voit pas la carte : il ôte au projet les noms de ses samples, sinon la DS dirait par-dessus la page qu'ils manquent. 0 : écrit ; 1 : projet illisible ou image pas écrite ; 2 : mal appelé.
- `atelier-lab <carte> <fichier.wav> pluck|talk|pad|tape` : **un autre programme** encore, les calculs de TakoTakt Lab (S752, « Les calculs du Lab » plus bas). Il importe ce WAV de `<carte>/takotakt/import/`, choisit le type, et enregistre dans `<carte>/takotakt/sons/` ; le nom du son sort sur une ligne. 0 : écrit ; 1 : `short`, `full` ou `unreadable` sur la sortie d'erreur ; 2 : mal appelé.

`commandes.*` (la ligne de commande), `rendre_projet.cpp` (l'export), `rendre.cpp` (la console seule), `importer.*`, `wav.*` (écrit à côté, ne prend son nom qu'une fois complet).

`importer_son.*` (S14) : d'un son de la DS à ses réglages de l'Atelier, pour qu'il reste le même. `importer_son(patch, volume)` rend les réglages de l'instrument, ses fils et sa tranche ; `importer_echo` l'écho du projet sur le retour Écho ; `importer_kit` le volume et les envois du kit, et les couches qui refont chacun de ses fûts (`batterie::couches_de_la_ds` : elle rend chaque son deux fois, quelques millisecondes) ; `prereglage_proche` le son d'usine le plus proche ; `champ_atelier` le champ « atelier » de l'import. Chaque conversion refait le calcul en entiers de la console (`cuire`, `source/coeur/synthe.c`) : **un calcul changé là se reporte ici**, un essai compare les deux pour 257 sons. La table des conversions, la mesure contre la console et ce qui ne se traduit pas : `essais/tels_quels/LISEZMOI.md`.

## Les calculs du Lab (S752, `lab.c`, `lab_geste.*`)

`lab_geste.c` refait sans écran le geste du Lab : SOUND › IMPORT, le type à la grille « WHAT IS THIS FILE? », ce que la page du type fait à l'arrivée (MAKE pour un PAD, le WOW d'un TAPE, la phrase d'un TALK calée), puis SAVE. Les réglages sont ceux de départ de chaque type. Le code du Lab (`labo/source/modele/`, `moteur/`) et le cœur sont compilés tels quels, avec ses options (`LABO`, `NB_VOIX_MAX=32`, optimisé) : un programme à part, pour que ses variables globales ne croisent pas celles du moteur. L'app le lance par `app/src/principal/cuire.ts`, qui fait relire le `.son` par `--importer`.

**Les mêmes octets que le Lab** : `labo/essais/atelier.c` fait le geste au stylet sur la vraie interface et compare (`make -C labo/essais atelier`, son en-tête dit comment y joindre ce programme). Un geste du Lab changé (une page de type, ce que MAKE fait) se reporte dans `lab_geste.c`. Sans optimisation, une nappe s'arrondit autrement d'une unité sur quelques trames.

## Regarder un appareil MIDI (S61, `midi.*`)

À lancer **à la main**, l'appareil branché : il ouvre le vrai MIDI du Mac. Aucun essai ne le lance. L'app peut rester ouverte, mais elle aussi écoute l'appareil : mieux vaut la fermer. Après `make -C mac moteur`, depuis la racine du dépôt :

```bash
mac/build/moteur/atelier-moteur --midi
```

La liste des ports, avec leur nom exact et leur identifiant.

```bash
mac/build/moteur/atelier-moteur --midi ecouter 60
```

Pendant 60 secondes (20 sans rien dire), une ligne par message, de tous les appareils ou d'un seul (`--midi ecouter 60 minilab`) : `1,204 s  Minilab3 MIDI  canal 10  note 36 (C1) pressée, force 100  [99 24 64]`. Un appareil branché entre-temps s'y ajoute. Presser chaque bouton une fois, dans l'ordre, et garder le texte.

```bash
mac/build/moteur/atelier-moteur --midi allumer apc
```

Trois paliers de six secondes : les notes 0 à 63, chacune à la vélocité de son numéro (une palette de couleurs, s'il en a une) ; les mêmes, de 64 à 127 ; les notes 64 à 127 à la vélocité 1 (les boutons du tour). Puis tout s'éteint, aussi après Ctrl-C. Sans canal dit, il envoie sur le 1 puis sur le 7, où l'APC mini mk2 allume en plein ; `allumer apc 1` n'en prend qu'un.

```bash
mac/build/moteur/atelier-moteur --midi envoyer apc 96 00 05
```

Des octets en hexadécimal, pour ce qui ne s'allume pas par une note (un exclusif, de `F0` à `F7`). Un bout du nom suffit partout ; si plusieurs ports le portent, tous reçoivent.

## Écrire un morceau de la DS (S643)

- `patch_proche.*` : le patch de la DS qui s'approche le plus d'un son. **Aucune loi n'y est récrite** : il cherche, réglage par réglage, le patch dont `importer_son` rend ce son-là. Ce que la DS n'a pas s'y ramène d'abord (les molettes à ce qu'elles valent, une table à l'onde qui lui ressemble, deux oscillateurs sur trois, deux LFO sur quatre). `approcher` le retouche ensuite au son lui-même, effets compris, et rend le niveau à rattraper : une à six secondes par son.
- `son_du_lab.*` : changer de fréquence, et écrire un `.son` par le code de la DS.
- `vers_ds.*` : la demande, les pistes, la batterie, les niveaux, la réponse.

Mesuré le 29 décembre 2026 (`atelier-essais vers_ds`, `essais/unitaires/vers-ds-moteur.test.ts`) : les 65 sons de la DS et 300 patchs au hasard reviennent réglage pour réglage, avec ou sans sample ; dix morceaux du dépôt et quarante projets au hasard, à l'octet près. Un bras imprimé sort au même niveau à 0,2 dB près, à chaque pas. Seize sons de l'Atelier (`--banc vers_ds_les_sons_d_usine`) : 3,7 dB d'écart de timbre en moyenne, 9,2 au pire.

## La sonothèque (S30)

`son.*` (le fichier d'un son, `contrats/SON.md`), `json.*` (le JSON, écrit à l'octet près comme l'app), `mesurer_son.*` (jouer un son hors ligne ; ses mesures ; ce qui sépare deux sons), `huit.*` (**les huit molettes** de tous les sons, S212 : la règle, celle de `app/src/modele/macros.ts`, le volume qui la rattrape, le juge des bancs, et le recâblage d'un son écrit à la main), `fabriquer_sons.*` (les sons de la DS, **les règles de « Poussés »**), `sons.*` (les commandes, l'index).

- **Un son de la DS** : `importer_son`, sa fiche (la table `FICHES`, écrite à la main), huit macros qui ne changent rien au repos, et le volume de son ampli réglé pour −23 LUFS.
- **Un son poussé** : la règle de sa famille (`regles()`), une liste d'ingrédients dans l'ordre où ils comptent. Chacun a une pleine dose ; `pousser` garde la plus forte (1, 0,7, 0,5, 0,35, 0,25, 0,17, ou rien) qui laisse le son dans ses visées, les précédents posés. **Changer une règle, c'est changer cette liste**, puis relancer la commande.
- **Les visées se cherchent avec une marge** (`MARGE_…`), et se vérifient sans elle par les essais.
- Le même calcul au même moteur donne les mêmes fichiers. Un import ou un effet qui change les change : la commande se relance.

## L'export (`rendre_projet`)

Le moteur entier, sans carte ni équipe : le séquenceur Atelier, le moteur Atelier, et la console menée si une piste est de son côté.

- **Le même projet donne le même fichier**, octet pour octet. La première trame est la première de la lecture : aucun retard n'y reste. La dernière mesure s'arrête, à la trame près, où commencerait la suivante. Puis tout s'éteint : 30 s au plus, et un fondu.
- **Le calcul est plus fin qu'en jouant** : les voix et la batterie à seize fois la fréquence (à 88,2 et 96 kHz, huit : la même), les qualités au plus haut, et la Saturation, la Distorsion, le Pli et le Filtre à deux fois la fréquence, donc à seize fois en tout. Une voix y a le même spectre, à 0,02 dB près.
- **Chaque fichier se mesure en s'écrivant** (S812, `Rendus::fichiers_mesures`) : son intensité et sa vraie crête, pour le morceau comme pour chaque piste. Avec `--avance`, une ligne « mesure <LUFS> <crête> <chemin> » par fichier, que lit `lien/export.cpp`.
- **Les pistes séparées** sortent avant le général : ses effets, son volume, son limiteur et son muet n'y sont pas. Une piste ou un retour qu'on n'entend pas (coupé, ou un autre écouté seul) n'a pas de fichier ; le morceau entier, lui, suit aussi le général coupé, et sort muet (S88). Les retours ont leur fichier (« 6 Echo », « 7 Reverb »), l’écho de la console va dans le premier. Les noms des fichiers sont ceux du contrat, en anglais (`nom_de_tranche`, `rendre.h`) ; ceux de la console DS, en français, restent à la DS. Leur somme est le morceau, tant que le général n'y change rien.
- **Le déroulé** (`--deroule`, le message `exporter_deroule`, S62) : le séquenceur le lit et l'arrête lui-même, comme en jouant. Au même calcul, le fichier est **octet pour octet** ce que reçoit la carte : le morceau des maquettes en entier, et un morceau avec un chorus, une saturation, un écho et un LFO (`essais/lien/deroule.cpp`). En jouant, le calcul est moins fin (ci-dessus) : les notes sont les mêmes, le son non. Du côté DS, la console part d'un autre endroit de ses blocs : les mêmes notes aussi, à la trame près, pas les mêmes octets.
- **Un silence du morceau** (une scène où rien ne joue, une piste coupée) s'écrit à mesure ; seul celui de la fin attend, pour être ôté.
- **Les chances** : l'export part de la première mesure avec la graine du moteur. Il tire donc les mêmes notes qu'une lecture depuis le début.

| Promesse | Visée | Mesure |
|---|---|---|
| La somme des pistes, limiteur coupé (la démo côté DS ; un projet des deux côtés, avec effets et retours) | sous −100 dB | −149 et −150 dB |
| Repliement d'une scie à C5 poussée de 18 dB : Saturation, Distorsion, Pli | | −172, −172, −150 dB (en jouant, à la qualité par défaut : −89, −88, −86) |
| Deux exports de la démo | identiques | identiques |
| Dispersion en 24 bits | un souffle constant, au lieu d'une erreur qui suit le son | −144,5 dB |
| Dispersion en 16 bits (S63) | de même : un sinus à −100 dB, que l'arrondi seul efface, y reste à son niveau | −96,4 dB |
| Vitesse : la démo côté DS ; un projet plein | | 26 fois et 3,4 fois plus vite que la musique |

Pas fait : un fichier par fût. Il faudrait un bus par fût dans `SortieInstrument` ; rien ne le demande encore.

`apercu.c` compile l'interface que porte la DS (`pieuvre/source/`, et ses écrans sur le Mac, `pieuvre/essais/ecran_hote.c`), son cœur et la fausse DS de ses essais (`essais/faux_ds.c`, `png.c`, `hote/`), tels quels, sans `NB_VOIX_MAX` : l'aperçu est celui d'une DS, pas d'un iPhone. Un programme à part, parce que le cœur a ses variables globales et que celui du moteur est compilé pour 32 voix. Il refait les gestes de l'essai d'interface : pour la démo, son image est `pieuvre/essais/captures/interface/captures/pas.png`, octet pour octet (`contrats/vecteurs/apercu/`, qui dit comment refaire la référence). « CPU 62 % » vient de la fausse DS : ce n'est pas la charge du projet. Une fonction ajoutée à `plateforme.h` ou à `nds.h` s'y retrouve par `faux_ds.c` ; un fichier de `pieuvre/source/` y entre tout seul, un nouveau fichier de `source/ds/` dont l'interface a besoin s'ajoute à `CMakeLists.txt`. L'interface de `pieuvre/` changée sur la page Pas, la référence se refait.

Un champ ajouté à `projet_t` s'ajoute à `importer.cpp` : un essai lit les en-têtes de la DS et le réclame.
