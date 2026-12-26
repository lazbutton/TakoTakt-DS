# Plan : la carte, puis les neuf types de sampling

Deux choses, dans TakoTakt Lab :

- **Une navigation meilleure.** SELECT ouvre la carte de tout le son : chaque page y a sa case, les six qui étaient cachées derrière un onglet comprises. B ramène à la page d'où l'on vient. Tu les as choisies le 25 décembre.
- **Neuf types de sampling.** On dit d'abord ce qu'on va enregistrer, et le micro, la page de la prise, ce qui joue dans PLAY et ce que reçoit TakoTakt DS suivent ce choix : la prise jouée telle quelle (**NOTE, KIT, LOOP**), devenue un instrument de synthèse (**WAVE, PLUCK, TALK**), devenue une matière ou un geste (**CLOUD, PAD, TAPE**).

Ses écrans sont décidés : la page « Les types de sampling » de la toile « Maquettes TakoTakt Lab » (46 planches), faite par `outils/maquettes_labo.py`. **Les planches font foi.**

Tout arrive en **quatre livraisons, chacune installable sur la DS et sur l'iPhone**, le plus intéressant d'abord : la carte, puis le rythme (KIT et LOOP), puis la bande, la corde et la table, puis ce qui demande l'iPhone. **24 fiches** en cinq lancements, et une à part. Chaque fiche est une session Claude Code : son worktree part de la branche `types`, elle committe sur sa branche, le pilote vérifie, fusionne dans `types` et lance la suite. Les fiches **T00 à T49** sont à ce plan.

## Où on en est (25 décembre 2026, 22 h 50)

- **Le plan est fini.** Les quatre livraisons sont publiées (versions 275, 336, 352 et 364) : la carte et les neuf types vont de la grille à la carte SD, sur la DS et sur l'iPhone. 24 fiches en cinq lancements, du 25 décembre à 16 h 55 à 22 h 10. Rien n'a été écouté ni touché : « Ce que toi seul peux vérifier ». Reste, sur ton mot seulement : pousser `main`, T31 (la bande dans Live), la correction des accords arpégés de TakoTakt DS (`5b5b6539`, sur sa branche `claude/practical-blackwell-c1d791`, ni dans `types` ni dans `main`), la version 3DS, la R4.
- **`types` est fusionnée dans `main`** depuis le 25 décembre à 22 h 41, sur ton « Fusionne dans main » (`0ebb3901`, dans le dépôt local ; **`main` n'est pas poussée**). Sans conflit : l'arbre de `main` est celui de `types`, ce que `main` avait de son côté (les consignes de la machine, les fusions du Lab et de l'app à deux jeux) y était déjà. `main` contient donc aussi tout le plan du sampler. Les deux ROM construites de `main`, sans avertissement, sont identiques au bit près à celles que la passe a préparées pour `roms-364`. Sur GitHub, `main` a près de 300 commits de retard sur le dépôt local : la pousser est public, et ta règle la fait suivre de l'app iPhone et de la version 3DS.
- **La livraison 1 est publiée : la carte**, version 275 (`iphone-275`, `roms-275`, depuis `5c993ec3`, le 25 décembre à 17 h 40). T05 a fini la première, en vingt-six minutes. Sa passe : les vingt et un programmes de `labo/essais` à 0 échec (`navigation` 5 757 945 vérifications, `interface` 12 096 645, `parcours` 2 670 518), `essais/deux_jeux` à 0 échec, les deux ROM sans avertissement, la ROM de charge du Lab dans melonDS sans décrochage (89 tout allumé, comme avant). Pas vérifié : rien n'a été touché sur une DS ni sur un iPhone, et l'app n'a pas été ouverte dans le simulateur.
- **La vague 1 est fusionnée** (T00, T01, T03 et T04 après T05), sans conflit, le 25 décembre à 18 h. Après la fusion : les vingt-quatre programmes de `labo/essais` à 0 échec, `deux_jeux`, `pile`, `sample`, `sample_32` et `fichier_son` aussi, les deux ROM sans avertissement, `takotakt.nds` identique au bit près à celle de la version 275. Deux raccords du pilote : le moteur éteint la bande hors de TAPE et de LOOP, et il a un clic de métronome (`labo_clic`).
- **La livraison 2 est publiée : le rythme**, version 336 (`iphone-336`, `roms-336`, depuis `66ac097f`, le 25 décembre à 19 h 53) : le choix du type et le micro réglé pour lui, NOTE, KIT (BEAT, PADS), LOOP (LOOP, SLICES), YOURS et TRACK, EXPORT, le type dit par TakoTakt DS. La vague 2 (dix fiches) était arrivée avec huit programmes d'essai en échec sur trente et un et dix avertissements : cinq fiches n'avaient jamais eu le verrou. La passe T42 les a repris (la plupart des échecs venaient d'essais périmés ; dans le code : HIT d'un kit rouvert, les coupes posées par PADS, les touches que dit SLICE, EXPORT, les jauges de TAKES et de HIT, RENDER d'un CLOUD). Revérifié par le pilote avant de publier : les trente et un programmes de `labo/essais` à 0 échec, les deux ROM sans avertissement, `deux_jeux` (90 essais), `fichier_son`, `carte`, `interface` et `interface_32` à 0 échec ; T42 a vu la ROM de charge dans melonDS sans décrochage et l'app dans le simulateur. Pas vérifié : rien n'a été écouté ni touché sur une DS ou un iPhone.
- **Ce que la livraison 2 laisse** : aux touches, quand le Lab propose un autre type, A prend sa proposition (garder le type demandé se fait au stylet) ; LOOP en FOLLOW Speed, tout PUSH allumé, descend à 6 voix sur la DS ; NOTE et les deux pages de LOOP tombent à 16–18 images par seconde quand un réglage change à chaque image ; le calage d'une boucle au clic (39 ms) est calculé, pas mesuré.
- **La livraison 3 est publiée : la bande, la corde, la table**, version 352 (`iphone-352`, `roms-352`, depuis `f761302a`, le 25 décembre à 21 h 01) : TAPE, PLUCK et WAVE, de la grille à la carte SD. La passe T43 a posé leurs raccords (enregistrer pendant que la corde se calcule écrit bien la neuve, l'écran du haut dit le bon type et le bon poids) et corrigé trois défauts que seul melonDS montrait : WAVE figeait l'écran en coupant sa table, PLUCK faisait décrocher le son en calculant sa corde dans le bloc du son, TAPE recuisait la prise pour ce qui ne fait que se jouer. Un type qui calcule longtemps passe maintenant par `type_avancer` et `type_finir`. Revérifié par le pilote : les trente-quatre programmes de `labo/essais` à 0 échec, les deux ROM sans avertissement, `deux_jeux` (113 essais), `fichier_son`, `carte`, `interface` et `interface_32` à 0 échec ; la ROM de charge entière dans melonDS : aucun décrochage sur aucune page ni aucune cuisson, mais deux au total, entre deux étapes du déroulé (à trouver : T44).
- **Mesuré dans melonDS** (tout PUSH allumé) : WAVE 6 voix, PLUCK 9, TAPE 5 ; une corde de 2,4 s prête en 0,9 s au silence et 2,2 s sous la phrase, une corde nourrie en 3,7 s et 13,8 s, une table de 64 cycles en 0,6 s et 2,0 s. Le son et l'écran continuent pendant une cuisson.
- **La vague 4 est fusionnée** (CLOUD, PAD, TALK, le 25 décembre à 21 h 05 ; un conflit dans `labo/LISEZMOI.md`, committé par erreur avec ses marques puis corrigé). Les neuf types ont leur page. Après la fusion : la ROM du Lab sans avertissement, les trente-sept programmes de `labo/essais` à 0 échec (une vérification de `types` reprise : chaque type a maintenant sa page). Pas encore publiée : « Ce que la vague 4 laisse à la passe ».
- **La livraison 4 est publiée : la matière**, version 364 (`iphone-364`, `roms-364`, depuis `de2f501b`, le 25 décembre à 22 h 10) : TALK, CLOUD et PAD. La passe T44 (lancée à 21 h 45 sur ton « Lance-la ») a fait passer MAKE de PAD et la phrase à plat de TALK par `type_avancer` et `type_finir` (MAKE continue quand on quitte la page, SAVE le finit avant d'écrire), remis le bon type et le bon poids sur l'écran du haut, montré le nuage dans PLAY › PHRASE d'un CLOUD, et trouvé les deux décrochages : la recherche de la période de WAVE laissait 14 ms sans remplir le son. Dans TakoTakt DS, un CLOUD qui porte sa nappe est donné avec Départ › Boucle (`depart_du_sample`, `source/ds/ui_grain.h`) : `takotakt.nds` a donc changé, par l'interface seule ; `source/coeur` n'a pas bougé.
- **Publiée par la session de la passe**, sur ton « fusionne dans types et publie la livraison 4 » tapé chez elle : `types` avancée à `de2f501b` et poussée, puis les deux releases, avant que le pilote ait revérifié. Revérifié ensuite par le pilote, sur le même code (sa branche n'en diffère que par ce plan) : les deux ROM sans avertissement, les trente-sept programmes de `labo/essais` à 0 échec, `deux_jeux` (157 essais : un son de chacun des neuf types, écrit par le Lab, joué par TakoTakt DS), `fichier_son`, `carte`, `interface` et `interface_32` à 0 échec, et la ROM de charge entière dans melonDS : 0 décrochage en tout. Passés par T44 seule : `make -C essais` en entier (3DS comprise), l'app dans le simulateur, les captures contre leurs planches.
- **Mesuré dans melonDS par T44** (tout PUSH allumé) : TALK 90 %, CLOUD 86 %, PAD 85 %, 9 voix chacun ; la page de TALK à 53 images par seconde, celle de PAD à 54, celle de CLOUD à 23 quand PLACE change à chaque image ; une nappe de 8 s sous une prise de 8 s s'ouvre sur la DS en 3 s. La démo de TakoTakt DS : 76 % au pire, aucun décrochage.
- **Ce que la livraison 4 laisse** : la page CLOUD à 23 images par seconde sous un réglage qui change sans cesse ; un CLOUD enregistré par la DS n'a pas de nappe (TakoTakt DS y joue la prise d'un trait) ; TALK n'a entendu que des voix de synthèse.
- **Toutes les vagues sont autorisées** : ton « Fais toutes les vagues » du 25 décembre. Mais l'app ne laisse démarrer une session que sur un message de toi ou un clic sur sa carte : chaque lancement t'attend.
- **La base** : `types` part de `sampler` (`44bce09e`, son plan fini, la version 263 publiée par son pilote), avec la branche du pilote : les planches, leurs 93 photos, ce plan. Les types et la carte se posent sur le Lab du sampler, pas sur celui de `main` : ils rangent ce qu'il a écrit (les prises, les tranches, le kit, le nuage, la table d'ondes, les outils).
- **Publier** : ton « Oui, publie » du 25 décembre vaut pour les quatre livraisons, sans te redemander : la branche `types` poussée, l'app iPhone et les deux ROM en release. Rien d'autre ne se publie sans ton mot.
- Les trois types que tu n'as pas cochés (LAYERS, IMITATE, SHAPE) n'y sont pas.

## Les livraisons

Après chacune, les deux ROM (`labo/takotakt-lab.nds`, `takotakt.nds`) et l'app iPhone se construisent de la branche `types`, et tout ce qu'elles montrent marche : un type pas encore livré est éteint dans la grille, sa page n'existe nulle part.

| Livraison | Ce que tu installes | Sur la DS | Fiches | Sa passe |
|---|---|---|---|---|
| **1 · La carte** | SELECT ouvre la carte de tout le son, B ramène d'où l'on vient. Avec elle arrive tout ce que le sampler a ajouté au Lab et à TakoTakt DS. | entière | T05 | le pilote |
| **2 · Le rythme** | Le choix du type avant la prise, le micro réglé pour lui, ce que le Lab entend. **KIT** : un coup par touche, un motif de seize pas, des pads. **LOOP** : la prise au clic, la boucle en mesure, ses tranches. NOTE, avec ta propre phrase (YOURS) et celle d'une piste d'un projet (TRACK). EXPORT et TakoTakt DS disent le type. | entière (Stretch de LOOP : l'iPhone) | T10 à T15, T22, T23, T30 | T42 |
| **3 · La bande, la corde, la table** | **TAPE** : la bande sous le stylet. **PLUCK** : une corde frappée par la prise. **WAVE** : un oscillateur tiré de la prise. | entière | T16, T17, T21 | T43 |
| **4 · La matière** | **TALK** : des mots sur les touches. **CLOUD** : le nuage au stylet. **PAD** : une nappe sans fin. | en partie : la page le dit | T18, T19, T20 | T44 |

**Publiées**, le 25 décembre 2026 : la 1 en version 275, la 2 en 336, la 3 en 352, la 4 en 364 (les releases `iphone-N` et `roms-N` du dépôt).

**Installer** : sur la DS, les deux ROM dans `Games/` de la R4, carte branchée ; sur l'iPhone, l'app se met à jour d'une release du dépôt (`outils/publier_iphone.sh`, depuis la branche `types` poussée). Pousser et publier sont publics : tu as dit oui pour ces quatre livraisons (`outils/publier_roms.sh` fait la release des deux ROM).

## Ce que ce plan tranche

Tes choix : la carte et le retour par B (pas de second rang d'onglets, pas de gestes à part pour l'iPhone) ; le rythme d'abord.

Les miens, à corriger si l'un te gêne :

- **La carte prend SELECT.** Un appui ne passe plus au lieu suivant : il ouvre la carte, où SELECT, L et R sautent d'un lieu à l'autre et A y va. La barre mène toujours à un lieu d'un toucher.
- **B fait l'aller et retour** : la page d'avant, puis de nouveau celle d'où l'on vient. Dans une question B répond non, dans la carte il la referme.
- **Le type est un réglage du son**, `R_TYPE`, dans la recette (version 4 : la 3 est celle des prises). Le projet (version 9) et le miroir (version 3) ne changent pas de version. Le fichier `.son` gagne un seul morceau, « TYPE », d'un octet, qu'une ROM d'avant saute.
- **Chaque type a ses propres réglages**, qui restent dans le son : changer de type ne perd rien, et la prise gardée ne change jamais. Ce qu'un type en tire (des zones, une table, une corde, une nappe) se recuit à chaque réglage ; quand c'est long (la nappe de PAD, la phrase aplatie de TALK), le résultat se garde comme une prise de plus du son.
- **Rien du sampler n'est retiré.** Ses pages (TAKES, SLICES, TOOLS, les feuilles du nuage) restent derrière l'onglet de chaque type, et la carte les montre toutes.
- **Un son d'avant garde son sens** : son type se déduit de ce qu'il réglait (des tranches aux attaques : KIT ; des parts égales et un tempo : LOOP ; des grains : CLOUD ; une table : WAVE ; sinon NOTE).
- **Le clic de LOOP se voit pendant la prise** et ne s'entend que pendant le décompte : le micro de la DS prendrait le haut-parleur.
- **TakoTakt DS joue déjà ce que les types cuisent** (des zones, un nuage, une table, un tempo, trois coups pour la batterie). Ce plan y ajoute le nom du type (T30), rien d'autre.
- **La bande au XY de Live n'y est pas.** La planche Export-Tape l'annonce ; c'est le seul endroit où ce plan toucherait au son de TakoTakt DS (sa mémoire rapide, sa charge). C'est la fiche T31, à part, sur ton mot ; d'ici là la phrase de la planche est corrigée.

Ce que chaque type fait de la prise, et où :

| Type | En direct, dans le Lab | Ce qui se cuit | Le Lab sur la DS | TakoTakt DS reçoit |
|---|---|---|---|---|
| NOTE | le lecteur d'un trait | une tête et une boucle (comme aujourd'hui) | tout | des zones |
| KIT | une zone par coup, telle quelle | les coups, avec l'accord et le niveau de chacun | tout | des zones : une note, un coup |
| LOOP | Slices : une zone par tranche, jouée sur son temps. Stretch : le nuage calé sur le tempo. Speed : la bande, à la vitesse du tempo | les tranches égales | Slices et Speed ; Stretch demande l'iPhone | des zones et le tempo |
| WAVE | la table d'ondes du cœur | la table (les cycles de la prise) | tout | une table, que la DS joue elle-même |
| PLUCK | des zones cuites | la corde, quatre zones | tout, en plus de temps | des zones |
| TALK | le nuage accordé sur la voix, la place par syllabe | la phrase aplatie sur sa note | la prise comme une note, sans les mots qui suivent : la page le dit | des zones, et le nuage pour l'iPhone |
| CLOUD | le nuage | rien | la prise d'un trait : la page le dit | le nuage, et une nappe rendue pour la DS |
| PAD | une zone | la nappe (MAKE), gardée | joue une nappe faite ; MAKE demande l'iPhone | une zone |
| TAPE | le lecteur à vitesse variable | rien | tout | des zones (la prise) |

## Le bon modèle, le bon effort

Le barème des plans d'avant, tel quel :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | T00 |
| Le moteur, l'écoute et le format, là où un cas oublié s'entend ou perd un son | Opus 5.6 | `xhigh` | T01, T02, T04, T18, T23 (et T31) |
| Ce qu'il faut inventer, ce qu'une planche ne cadre pas en entier, les passes | Opus 5.6 | `high` | T03, T05, T10, T12, T14, T16, T20, T22, T30, T42, T43, T44 |
| Suivre une planche avec une logique qui existe déjà | Sonnet 5.6 | `high` | T11, T13, T15, T17, T19, T21 |

24 fiches : une en Fable, dix-sept en Opus dont cinq `xhigh`, six en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus. Le pilote est en Fable.

## Les vagues

Une vague part d'un coup, dès que la précédente est fusionnée (ton « Fais toutes les vagues »). La passe d'une livraison tourne pendant que la vague suivante code : rien n'attend.

| Vague | Fiche | Modèle | Effort | Taille | Après |
|---|---|---|---|---|---|
| **1** | T05 · La carte et le retour | Opus 5.6 | `high` | M | rien |
| | T00 · Le socle des types | Fable 5.2 | `high` | L | rien |
| | T01 · Ce que le Lab entend | Opus 5.6 | `xhigh` | M | rien |
| | T04 · La bande | Opus 5.6 | `xhigh` | M | rien |
| | T03 · Les motifs et les phrases de plus | Opus 5.6 | `high` | L | rien |
| **2** | T23 · EXPORT, type par type | Opus 5.6 | `xhigh` | M | T00 |
| | T10 · Le choix et le micro | Opus 5.6 | `high` | L | T00, T01 |
| | T12 · KIT : la page | Opus 5.6 | `high` | M | T00 |
| | T14 · LOOP : la page | Opus 5.6 | `high` | M | T00, T04 |
| | T30 · TakoTakt DS dit le type | Opus 5.6 | `high` | S | T00 |
| | T13 · KIT : BEAT et PADS | Sonnet 5.6 | `high` | M | T00, T03 |
| | T15 · LOOP : LOOP et SLICES | Sonnet 5.6 | `high` | M | T00, T03 |
| | T22 · PLAY › PHRASE : YOURS, TRACK, DRONE | Opus 5.6 | `high` | M | T00, T03 |
| | T11 · NOTE | Sonnet 5.6 | `high` | S | T00 |
| | T02 · La corde | Opus 5.6 | `xhigh` | M | rien |
| **3** | T42 · La passe de la livraison 2 | Opus 5.6 | `high` | L | la vague 2 |
| | T16 · WAVE | Opus 5.6 | `high` | M | T00 |
| | T17 · PLUCK : la page | Sonnet 5.6 | `high` | M | T00, T02 |
| | T21 · TAPE : la page et la bande sous le stylet | Sonnet 5.6 | `high` | M | T00, T04 |
| **4** | T43 · La passe de la livraison 3 | Opus 5.6 | `high` | M | la vague 3 |
| | T18 · TALK | Opus 5.6 | `xhigh` | L | T00, T01 |
| | T19 · CLOUD : la page et TOUCH | Sonnet 5.6 | `high` | M | T00 |
| | T20 · PAD | Opus 5.6 | `high` | M | T00 |
| **5** | T44 · La passe de la livraison 4 | Opus 5.6 | `high` | L | la vague 4 |
| **À part** | T31 · La bande dans Live (TakoTakt DS) | Opus 5.6 | `xhigh` | M | T44, sur ton mot |

La livraison 1 sort à la fin de la vague 1 : le pilote fusionne T05 la première, la passe lui-même et la publie, avant de fusionner le socle. Les livraisons 2, 3 et 4 sortent quand le lancement qui porte leur passe (T42, T43, T44) a fini. La corde (T02) part une vague en avance, pour que PLUCK n'attende pas.

**Le temps** (une estimation, pas une mesure) : le Lab a pris trois heures dix pour 24 fiches, la machine à lui ; le sampler une demi-journée pour 24 autres, retenues par la file du verrou. Ici : la carte vers trois heures après le départ, le rythme vers neuf, la bande vers onze et demie, la matière vers treize ; plus si l'Atelier tourne en même temps, ou si l'app ne laisse partir que cinq sessions à la fois (la vague 2 se fait alors en deux temps).

## Les règles de ce plan

Celles de `CLAUDE.md` et de `labo/CLAUDE.md` valent partout. De plus :

- **La branche `types`** part de `sampler`, une fois la session qui le pilote finie, avec la branche du pilote (les planches, leurs photos, ce plan). Une session committe sur sa branche et **ne pousse pas** ; le pilote fusionne dans `types`, en local, et lui seul pousse `types` et publie, à chaque livraison. Fusionner dans `sampler` ou `main` : sur ton mot.
- **`types` reste installable.** Ce qui n'est pas fini ne se montre pas : une page posée vide n'est dans aucun rail ni dans la carte, un type dont la page n'a pas encore de dessin est éteint dans la grille et absent de la case TYPE. Aucune fiche ne laisse un bouton qui ne fait rien.
- **Les planches font foi.** Une page porte le nom de sa planche ; sa géométrie se recopie d'`outils/maquettes_labo.py`, dont les mesures sont en pixels de la DS ; sa capture (`labo/essais/captures/<Planche>.png`) se regarde contre la photo (`labo/maquettes/<Planche>.png`). Les textes de l'écran en anglais, tels que les planches les écrivent.
- **Une planche et le code du sampler qui se contredisent** sur un détail (une note, un nom, une borne : le kit part de C1 sur les planches, de C3 dans `KIT_NOTE`) : la planche gagne tant que rien d'enregistré n'en dépend ; sinon le code, et la fiche le dit.
- **Une fiche ne touche que ses fichiers** (sa ligne « Fichiers », et les trois fichiers de son type). T00 pose vide chaque fichier de page, de vue et d'essai, avec sa signature ; une fiche remplit les siens. Un défaut vu ailleurs se dit dans le dernier message, il ne se corrige pas en passant.
- **Un type tient dans trois fichiers** : ce qu'il cuit et son nuage (`modele/cuire_<type>.c`), ce qu'il fait quand une note part (`moteur/jeu_<type>.c`), sa page (`ui/pages/synth_<type>.c`). T00 les branche une fois, dans `prise_cuite.c`, `son.c` et `moteur.c` ; aucune fiche d'après n'ouvre ces trois-là. Les pages ne parlent pas au synthé : un geste passe par `jeu_<type>.c`.
- **Une page dit ce qu'elle est** : ses trois lignes pour la carte (`page_t.quoi`, 24 caractères chacune au plus) s'écrivent dans son fichier. Rien d'autre à faire pour y paraître : la carte lit la liste des pages.
- **Les numéros se décident une fois**, dans T00 : chaque type reçoit un bloc de seize réglages (ceux des planches, puis une réserve à zéro). Une fiche à qui il en manque prend le suivant de la réserve de son type et le dit ; elle n'ajoute ni morceau au `.son` ni version de recette.
- **Une cuisson ne dépend que de la prise et des réglages** : les mêmes redonnent les mêmes échantillons, à l'octet. Ce qui est long avance par étapes, l'écran disant où il en est (`attente`).
- **L'iPhone d'abord**, comme dans le plan du sampler : ce qui demande du calcul flottant ou de la mémoire ne se compile que sur une machine forte ; dans le Lab, ce qui dépend de la machine passe par `labo_est_forte()`, jamais par un `#if`. La DS joue ce qu'elle peut, et la page dit une fois ce qui lui manque (le tableau plus haut).
- **TakoTakt DS ne change pas**, sauf dans T30, les passes et T31. Ce que T04 ajoute au cœur est sous `#if LABO`, hors de la boucle chaude : `build/takotakt.elf` garde le même code (`arm-none-eabi-objdump -d`, avant et après), et la mémoire rapide du Lab ne grossit pas.
- **La machine passe avant « fini »** (`CLAUDE.md`, « Ressources de la machine »). Une fiche n'essaie que ce que ses fichiers touchent : son programme d'essai ; pour une page, `interface`, une seule fois. Tout passe par le verrou commun, deux fils au plus. **Si le verrou ne vient pas en dix minutes**, la fiche vérifie la syntaxe de ses fichiers (`cc -fsyntax-only`, léger, sans verrou), committe, et dit en tête de son dernier message ce qu'elle n'a pas passé : la passe le passera. Jamais la suite entière, ni melonDS, ni le simulateur : ils sont aux passes.
- **Un essai pour toute logique neuve**, vérifié en cassant ce qu'il garde quand le verrou l'a permis. Le son se juge au spectre ou à l'échantillon, pas à l'oreille.
- **Le son calculé dans la boucle principale**, jamais dans une interruption ni dans le fil du son de l'iPhone ; aucune division ni appel dans une boucle chaude.
- **Une fiche ne pose aucune question et n'attend aucune approbation** : elle tranche, et le dit dans son dernier message, avec ce qui ne se vérifie pas sans la console ou l'iPhone (l'écoute, le micro, le toucher, la charge).
- **Aucune fiche n'écrit au pilote** : son dernier message suffit. Un message entre sessions réveillerait le pilote hors de la chaîne des vagues, et l'app refuserait ensuite les lancements suivants.

## Les noms convenus

```
La carte (T05). Dans le code elle s'appelle « plan » : « carte » y est déjà la carte SD.
  ui/plan.c             la carte : ses rangées d'après la liste des pages, la croix, ce que disent les cases
  ui/pages.c, pages.h   SELECT (ouvrir ; dans la carte, le lieu suivant), B (la page d'avant), page_t.quoi
  ui/haut.c             l'écran du haut lit la case que tient la croix
  planches              Map-Open, Map-Hidden, Map-Back

labo/source/labo.h (T00) : la recette 4, entre R_TAKES_LAYOUT et le micro. R_TYPE, puis un bloc de seize par type
(R_<TYPE>_<CASE> : les cases des planches, le reste en réserve) :
  R_TYPE    TYPE_NOTE, TYPE_KIT, TYPE_LOOP, TYPE_WAVE, TYPE_PLUCK, TYPE_TALK, TYPE_CLOUD, TYPE_PAD, TYPE_TAPE
  NOTE      TAKE (la prise choisie)                        avec R_REC_START, END, ROOT, LOOP, LOOP_AT, XFADE du socle
  KIT       HIT, START, END, TUNE, LEVEL, CHOKE, CUTS      les cases du coup choisi ; le son garde celles de chaque coup
  LOOP      TEMPO, BARS, CUTS, FOLLOW                      avec R_REC_START, END, REVERSE
  WAVE      POSITION, SCAN, DEPTH, RATE, CYCLES, SMOOTH    avec R_REC_ROOT
  PLUCK     HIT, DECAY, DAMP, PICK, STIFF, BODY, FEED
  TALK      FLATTEN, FORMANT, ADVANCE, SPEED, GLIDE, BREATH, CUTS
  CLOUD     PRESET, WINDOW, DRIFT                          avec R_CLOUD_POSITION, SIZE, DENSITY, SPRAY_POS du sampler
  PAD       FROM, SPAN, SMEAR, LENGTH, TONE, TUNE
  TAPE      SPEED, SPIN, WOW, AGE                          avec R_REC_START, END, LOOP
  PLAY      (un bloc de vingt-quatre) BEAT, SWING, STEPS, ORDER, GATE, PITCH, GRID, BARS, CLICK, PROJECT, TRACK, CHORD, FADE
  la machine (avec le micro, hors de la recette) : R_MICRO_TYPE, R_MICRO_BARS, R_MICRO_COUNT, R_MICRO_GUIDE

labo/source/modele/
  type.h, type.c        T00   le mot d'un type, ses pages, son tour ; type_changer ; type_deduire (un son d'avant) ;
                              type_livre (sa page a un dessin)
  son.h                 T00   detail_types_t : par coup (accord, niveau, étouffement), l'ordre d'une boucle, le motif et
                              la phrase YOURS, le projet et la piste de TRACK, la prise « faite » ; dans la recette
  cuire_<type>.c        T00 les pose, la fiche du type remplit le sien : cuire_<type> (les zones), nuage_<type> (le bloc du nuage)
  ecoute.h, ecoute.c    T01   la note tenue, les attaques, le tempo, le type proposé
  motif.*, phrase_plus.*  T03 BEAT, l'ordre d'une boucle ; YOURS, TRACK, DRONE
  parole.*              T18   les syllabes, l'avance

labo/source/moteur/
  jeu_<type>.c          T00 les pose, la fiche du type remplit le sien : jeu_note (une note part), jeu_fin (elle finit),
                              jeu_bloc (avant chaque bloc), les gestes de ses pages
  corde.h, corde.c      T02   la corde, hors du direct
  bande.h, bande.c      T04   la vitesse, le lancement, l'arrêt, le geste (le cœur sous #if LABO)

labo/source/ui/pages/     (le mot du rail est celui du type ; POUR_… dit pour quels types la page est là)
  sound_type.c          T10   Types-Choose, Types-Heard
  record.c              T10   les neuf planches …-Record
  synth_note.c          T11   Note-Page             (synth_rec.c reste : la première page du tour)
  synth_kit.c           T12   Kit-Page                      vues/coup.c
  play_beat.c, play_pads.c        T13   Kit-Beat, Kit-Pads
  synth_loop.c          T14   Loop-Page
  play_loop.c, play_slices.c      T15   Loop-Play, Loop-Slices
  synth_wave.c          T16   Wave-Page, Wave-Scan          vues/table.c
  synth_pluck.c         T17   Pluck-Page, Pluck-Feed        vues/corde.c
  synth_talk.c, play_talk.c       T18   Talk-Page, Talk-Keys          vues/parole.c
  synth_cloud.c, play_touch.c     T19   Cloud-Page, Cloud-Touch
  synth_pad.c           T20   Pad-Page, Pad-Made
  synth_tape.c, play_tape.c       T21   Tape-Page, Tape-Play
  play_phrase.c, play_keys.c      T22   Note-Phrase-Yours, Note-Phrase-Track, Cloud-Phrase
  export_form.c         T23   Export-Note … Export-Tape

Le fichier .son : « TYPE », un octet, près de l'en-tête (T00 l'écrit et le relit, T30 le lit dans TakoTakt DS).
Les essais : labo/essais/<module>.c pour un module, labo/essais/pages/<page>.c pour une page.
Les notes de passage : T<nn>-<mot>.md dans le dossier de notes des sessions du pilote.
```

## Ce que la vague 1 a posé

Les en-têtes font foi ; `labo/LISEZMOI.md`, « Les types de sampling », est le mode d'emploi du socle.

- **Le socle** (T00 : `modele/type.h`, `moteur/jeu.h`, `modele/prise_cuite.h`) : `son_lire(s, R_TYPE)` rend toujours le type, déduit tant qu'on ne l'a pas choisi. Les numéros : `R_<TYPE>_<CASE>` de `labo.h` ; une case de plus prend le premier libre du bloc de son type. Une borne qui dépend de la prise (un coup, la part d'une nappe) se tient dans la cuisson du type, pas dans la table. `R_NOTE_TAKE` choisit la prise tout seul. Le tour du premier onglet de SYNTH est plein à six pages (`TOUR_MAX`). PRESET de CLOUD porte les cinq noms de la page GRAIN (Freeze, Rain, Swarm, Pad, Stutter) ; BODY de PLUCK : None, Wood, Box, Tube. Les cases SIZE, DENSITY, SPRAY et PLACE de Cloud-Page sont les réglages du nuage, de 0 à 127. Les accroches du jeu ne passent pas pendant un rendu en sample.
- **Une page qui arrive** : dès qu'elle a un dessin, son type est livré et elle entre dans la carte ; l'essai `navigation` exige alors ses lignes `.quoi`.
- **L'écoute** (T01 : `modele/ecoute.h`) : `ecoute_ouvrir`, puis `ecoute_micro` à chaque image à la place de `micro_avancer`, `ecoute_tempo` ; sur la prise finie, `ecoute_commencer`, `ecoute_avancer`, `ecoute_proposer` ; `ecoute_attaques` pour les syllabes. Sur la DS le tempo se lit sur les coups : une boucle lente y est souvent comptée au double. Plusieurs notes d'un instrument jouées à la suite passent pour des syllabes.
- **Les motifs et les phrases** (T03 : `modele/motif.h`, `modele/phrase_plus.h`) : chaque `…_bloc` rend des `a_jouer_t`, que `a_jouer_faire` joue ; un clic (`JOUER_CLIC`, `JOUER_CLIC_FORT`) se donne à `labo_clic`. START ne choisit pas encore entre le motif, la boucle et la phrase : T22 le branche, dans `phrase.c`. BEAT à 32 pas : la page n'a que seize boutons, T13 montre la bonne moitié.
- **La bande** (T04 : `moteur/bande.h`) : `bande_regler` dans le `jeu_<type>_bloc` de TAPE et de LOOP (pour LOOP en Speed : `bande_tempo(joue, pris)`) ; pour tout autre son le moteur l'éteint. Le rendu d'une bande en boucle à une autre vitesse que ±100 % se refermerait mal (`rendu_sample.c` ne connaît pas cette vitesse) ; AGE et SPIN ne partent pas dans le `.son`.
- **Le clic** (le pilote : `labo_clic(fort)` de `moteur/moteur.h`) : un tic de 16 ms, plus aigu pour le premier temps, qui s'entend même quand le Lab se tait.

## Ce que la vague 2 laisse à la passe (T42)

Les notes de passage de chaque fiche (`T10-micro.md`, `T11-note.md`, `T12-kit.md`, `T13-pads.md`, `T14-boucle.md`, `T15-boucle.md`, `T22-phrase.md`, `T23-export.md`, `T30-type-ds.md`, `T02-corde.md`) donnent le détail.

- **Les échecs, par cause probable** : une prise de type NOTE s'ouvre maintenant sur `synth_note`, REC est la première page de son tour : les essais de `synth_rec` (24 dans `interface`), `prise_cuite` (4) et `parcours` (13) l'attendent encore au premier rang. `kit` (92) : « le coup ne sonne pas » dans l'essai de CHOKE, jamais exécuté. `motif` (2) et `phrase_types` (1) : les notes d'un kit (le premier coup est sur C1, `kit_note(k)`), les voix tenues après l'arrêt. `carte` (1) : CLOUD, « la DS ne joue pas d'abord la prise ». `types` (1) : « les pages de SYNTH ». `play_pads` (4, dans `interface`). `interface` : « toutes les pages du plan sont là, chacune a sa vue ».
- **Les raccords demandés par les fiches** : `premiere_note` (`prise_cuite.c`) répond encore ROOT pour un kit neuf, et la page SLICE y écrit « ONE PIECE » (T12) ; une prise de KIT devrait compter jusqu'à seize coups (T12, pour `record.c`) ; la cuisson du kit doit partir des bords posés à la main par PADS (T13) ; START depuis PADS ne doit pas relancer un motif qui tourne, et l'arrêt doit l'arrêter (T13, T22) ; RECORD de SLICES doit appeler `phrase_boucle_prise`, et la boucle se couper comme le sample cuit, d'après `R_LOOP_CUTS` et non `R_SLICE_COUNT` (T15, T22) ; après KEEP ou un import, on arrive sur la page du type (T10, T11) ; la jauge de TAKES et de HIT montre seize crans (T11, dans `kit.c`) ; `rendu_sample.c` lit MODE au lieu du type : RENDER refuse un CLOUD choisi à la grille, et `export_save.c` et `haut.c` disent le poids sans la nappe (T23).
- **Déjà posé par le pilote** : `type_tranches` suit CUTS d'une boucle (aux attaques), et le moteur oublie la durée de la boucle hors de LOOP (les deux lignes de T14) ; la bande éteinte hors de TAPE et de LOOP ; `labo_clic`, dont l'essai passe.
- **À trancher par toi, hors de ce plan** : T03 a fait corriger à part deux défauts des accords égrenés du séquenceur de TakoTakt DS (`5b5b6539`, branche `claude/practical-blackwell-c1d791`, dans aucune autre branche).

## Ce que la vague 3 laisse à la passe (T43)

Les notes de passage : `T16-table.md`, `T17-pluck.md`, `T21-tape.md`, et `T42-passe.md` pour ce que la livraison 2 a tranché.

- **PLUCK** : enregistrer pendant que la corde se calcule écrit celle d'avant, ou la note du socle : `carte_sons.c` doit finir la cuisson avant d'écrire (`pluck_finir`). L'en-tête du haut dit « SAMPLE 16 K » au lieu du type et du poids de la corde (les planches Pluck-… et Pad-… écrivent le type sur leurs pages). La lecture dit « STRING DECAY », la planche « DECAY ». La note s'écrit A2 · 220 HZ (la planche dit A3).
- **WAVE** : recuire aussi quand `R_CLOUD_MODE` change (`prises_regler`) ; le tiret de DEPTH et de RATE quand SCAN est à Off ; le poids affiché en haut est celui de la prise ; le nombre de cycles que dit EXPORT quand SMOOTH est à Off. Un numéro de la réserve de WAVE est pris (`R_WAVE_KEPT`).
- **TAPE** : le haut écrit « TAPE SPIN », la planche « SPIN » ; la page PLAY redessine toute la bande à chaque image tant qu'elle bouge : sa charge sur la DS est à mesurer.
- **Pas passés par les fiches** : `parcours` pour les trois types (de la grille à la carte SD, rouvert, changé de type et revenu), `essais/deux_jeux` avec une table et une corde jouées par TakoTakt DS, la ROM de charge dans melonDS avec les pages neuves, le temps d'une cuisson (la corde, la table) sur la DS.

## Ce que la vague 4 laisse à la passe (T44)

Les notes de passage : `T18-talk.md`, `T19-cloud.md`, `T20-pad.md`, et `T43-passe.md` (un type qui calcule par étapes, les mesures dans melonDS).

- **Le calcul par étapes** : MAKE de PAD et la phrase aplatie de TALK ont été écrits avant `type_avancer` et `type_finir` (T43) : les y faire passer s'ils calculent ailleurs, et finir avant d'écrire sur la carte.
- **PAD** : l'en-tête du haut dit « SAMPLE 136 K », le poids de la prise, au lieu du type et du poids de la nappe ; la lecture dit « PAD SMEAR », la planche « SMEAR » ; sur REC, la tête de lecture suit la note et non la nappe ; la mémoire de la DS quand elle rouvre une nappe de 8 s (524 K et 262 K à la fois).
- **CLOUD** : la première ligne de l'écran du haut ne compte pas la nappe rendue pour la DS ; dans TakoTakt DS, un CLOUD ne part pas dans sa nappe (« Départ ») ; `reglages.c` : POSITION s'appelle maintenant PLACE, et la page GRAIN affiche aussi les nouvelles unités : à regarder contre les planches.
- **TALK** : deux raccords facultatifs dans sa note ; ce que joue la DS (la phrase à plat si un iPhone l'a laissée dans le son, sinon la prise comme une note).
- **Les deux décrochages** du déroulé de charge entier, entre deux étapes : les trouver.
- **Pas passés par les fiches** : `parcours` pour TALK, CLOUD et PAD ; `essais/deux_jeux` avec un son de chacun des neuf types ; la suite entière de TakoTakt DS ; l'app dans le simulateur ; les captures des six pages contre leurs photos.

**Ce que T44 en a fait** (sa note : `T44-passe.md`) : le calcul par étapes de PAD et de TALK ; l'en-tête et le poids du haut ; « SMEAR » comme sur la planche ; la nappe de 8 s rouverte sur la DS (3 s) ; le poids d'un CLOUD (sa prise, et le total avec la nappe dans EXPORT) ; un CLOUD de l'iPhone qui part dans sa nappe sur TakoTakt DS ; les deux décrochages ; `parcours` et `deux_jeux` pour les neuf types, la suite entière de TakoTakt DS, le simulateur, les captures. Sa note ne dit rien de trois points : la tête de lecture d'un PAD sur REC, PLACE et les unités de la page GRAIN contre les planches, les deux raccords facultatifs de TALK.

## Les fiches

### La vague 1 · la livraison 1 et le socle

### T05 · La carte et le retour : Opus 5.6, `high`, M
- Après : rien. C'est la livraison 1.
- **La carte** (`ui/plan.c`, les trois planches Map-…) : SELECT l'ouvre à la place du rail, de la page et de la barre. Ses rangées viennent de la liste des pages : SOUND ; SYNTH en deux rangées (la source : la page du premier rang et celles de son tour ; puis le reste de la chaîne) ; PUSH ; PLAY et EXPORT côte à côte. Y entrent les pages qui sont là pour ce son, tour compris ; pas les sous-pages (RECORD) ni les pages sans dessin. Soulignée en blanc, la page où l'on est ; en gris, celle où mène B ; un point, un module de PUSH allumé.
- **Ses gestes** : le stylet sur une case y va ; la croix d'une case à l'autre, A y va ; SELECT, L et R sautent d'un lieu à l'autre (la croix sur sa dernière page) ; B la referme. START, X et Y gardent leur sens. L'écran du haut lit la case que tient la croix : son mot, son lieu, sa phrase (`page_t.quoi`, écrite ici pour chaque page d'aujourd'hui).
- **B revient** : partout, B mène à la page d'avant, et de nouveau B à celle d'où l'on vient. Une sous-page revient à sa page, comme avant, et ne se rouvre pas par B. Une page qui prend B elle-même (le clavier d'un nom) le garde ; dans une question, B répond non.
- Fichiers : `ui/plan.c`, `ui/pages.c`, `ui/pages.h`, `ui/haut.c`, une ligne (`.quoi`) dans chaque `ui/pages/*.c`, `labo/LISEZMOI.md` (les gestes), `labo/essais/navigation.c`, et les essais qui passaient d'un lieu à l'autre par SELECT.
- Fini quand : les trois captures contre leurs photos ; de chaque page, la carte mène à chaque autre en deux gestes, et B en revient ; les six pages du tour y sont ; aucune cible sous 24 × 22 ; `interface` et `parcours` à 0 échec ; `make -C labo` sans avertissement.

### T00 · Le socle des types : Fable 5.2, `high`, L
- Après : rien. Les vagues 2 à 4 en dépendent. Rien de ce qu'il pose ne se voit encore : seul NOTE est livré.
- **Les numéros** : `R_TYPE` et les blocs des types, réservés d'un coup (la recette 3), avec leur ligne dans la table (nom, bornes, départ, jauge, texte, aide : les mots des planches) ; `detail_types_t` ; le morceau « TYPE ». Un son d'avant (recette 1 ou 2) se rouvre à l'octet, son type déduit.
- **Le type** (`modele/type.*`) : le changer recuit et ne perd rien. Une prise « faite » (la nappe de PAD, la phrase aplatie de TALK) est une prise de plus du son, marquée, que les prises d'un instrument ne comptent pas. Un type est livré quand sa page a un dessin : la grille et la case TYPE n'offrent que ceux-là.
- **Les accroches**, branchées une fois : `cuire_<type>` (dans `prise_cuite.c`), `nuage_<type>` (dans `son.c`, à la place de `son_nuage`), `jeu_note`, `jeu_fin`, `jeu_bloc` (dans `moteur.c`). Chacune rend d'abord ce que le sampler sait déjà faire de plus proche (KIT : les tranches aux attaques ; LOOP : les parts égales ; WAVE : la table ; CLOUD : le nuage ; les autres : la note).
- **Le socle des pages** : `POUR_…` devient la liste des types pour qui une page est là (le premier rang de SYNTH, dont le mot est celui du type ; les deux rangs de PLAY), le tour de chaque type, la case TYPE, l'étiquette de l'écran du haut (kit, loop, wave, talk, cloud, tape ; sample pour les autres). Chaque fichier des fiches d'après, posé vide. Dans `pages.c`, il laisse SELECT et B à T05.
- Fichiers : `labo/source/labo.h`, `modele/reglages.c`, `modele/son.*`, `modele/type.*`, `modele/prise_cuite.*`, `modele/carte_sons.c`, `moteur/moteur.c`, `ui/pages.*`, `ui/haut.c`, les fichiers vides, `labo/LISEZMOI.md`, `labo/essais/types.c`.
- Fini quand : un son de recette 1 et un de recette 2 rouverts à l'octet, avec leur type ; neuf changements de type et retour rendent les mêmes réglages et le même sample cuit ; à l'écran rien n'a changé pour un son d'avant, sauf le mot de son onglet ; `make -C labo` sans avertissement ; `types`, `modele` et `carte` à 0 échec.

### T01 · Ce que le Lab entend : Opus 5.6, `xhigh`, M
- Après : rien.
- **`modele/ecoute.*`** : sur une prise, et sur ce que le micro entend pendant qu'il écoute : la note tenue et son écart ; les attaques (les coups, les syllabes) et leur compte à mesure ; le tempo et le nombre de temps ; puis le type que cela ressemble le plus, et pourquoi. Il reprend ce qui existe (la note de `prise.c`, les attaques des tranches, `outil_tempo`) sans le recopier. En entiers pour ce que la DS fait en écoutant.
- Fichiers : `labo/source/modele/ecoute.*`, `labo/essais/ecoute.c`.
- Fini quand, sur des prises de synthèse : une note tenue donne NOTE, à 10 centièmes près ; six coups donnent KIT, six coupes à 3 ms ; deux mesures à 124 donnent LOOP, le tempo à 0,5 près ; cinq syllabes donnent TALK ; un souffle donne CLOUD.

### T03 · Les motifs et les phrases de plus : Opus 5.6, `high`, L
- Après : rien.
- **`modele/motif.*`** : BEAT (seize pas par coup, quatre motifs tout faits dont TEK, et YOURS : ce qu'on tape, calé au pas) ; l'ordre d'une boucle (telle quelle, à demi, doublée, à l'envers, le tien) et le bégaiement d'une tranche tenue.
- **`modele/phrase_plus.*`** : YOURS (les notes jouées sur KEYS pendant BARS mesures, au clic, calées sur GRID) ; TRACK (les pas d'une piste d'un projet de la carte, lu sans jamais l'écrire) ; DRONE (un accord tenu, qui entre en fondu).
- Des modules sans écran : ils reçoivent les coups, les tranches et le tempo, et rendent des notes à jouer, comme `phrase.c`. T13, T15 et T22 les branchent.
- Fichiers : `labo/source/modele/motif.*`, `phrase_plus.*`, `labo/essais/motif.c`, `phrase_plus.c`.
- Fini quand : TEK joue ses pas à la trame près à 150 ; YOURS rejoue ce qui a été tapé, calé ; TRACK relit une piste de la démo note pour note, et le fichier du projet n'a pas changé.

### T04 · La bande : Opus 5.6, `xhigh`, M
- Après : rien.
- **Le lecteur d'un trait apprend la bande**, sous `#if LABO` : une vitesse par-dessus la note (de −200 à +200 %, négative : à l'envers), le lancement et l'arrêt (SPIN : la vitesse monte à la note et retombe au lâcher), un geste (la bande suit le stylet, file, ralentit, revient à sa vitesse). Au rythme du bloc, hors de la boucle chaude. WOW passe par le LFO du patch ; AGE est un passe-bas et un souffle.
- **`moteur/bande.*`** : ce que T21 et T14 appellent (la vitesse, le geste, le frein), sans rien brancher lui-même.
- Fichiers : `source/coeur/synthe.c`, `synthe.h`, `synthe_interne.h`, `rendu.itcm.arm.c` (sous `#if LABO`), `labo/source/moteur/bande.*`, `labo/essais/bande.c`.
- Fini quand : une note à SPIN 0,6 s atteint sa hauteur en 0,6 s ; à −100 % la prise se relit à l'envers, à l'échantillon ; le geste change la vitesse sans clic ; `build/takotakt.elf` garde le même code ; la mémoire rapide du Lab ne grossit pas.

### La vague 2 · la livraison 2 : le rythme

### T10 · Le choix et le micro : Opus 5.6, `high`, L
- Après : T00, T01.
- **La grille** (`sound_type.c`, Types-Choose) : RECORD de NEW l'ouvre ; l'écran du haut dit ce que le Lab fera de la prise. Un type pas encore livré y est éteint et ne se choisit pas. Un fichier importé passe par elle.
- **Le micro par type** (`record.c`, les neuf planches) : la consigne, les cases et leurs valeurs de départ ; la note entendue et GUIDE pour NOTE et WAVE ; les coups comptés pour KIT ; le clic pour LOOP (`labo_clic` : une mesure de décompte, BARS mesures, l'arrêt seul).
- **Ce que le Lab entend** (Types-Heard) : après la prise, s'il entend un autre type livré, il le dit et propose les deux ; il ne décide pas.
- Fichiers : `ui/pages/sound_type.c`, `record.c`, une ligne dans `sound_new.c` et `sound_import.c`, leurs essais.
- Fini quand : les onze captures contre leurs photos ; six coups enregistrés en NOTE proposent KIT, et KEEP AS NOTE garde NOTE ; LOOP à deux mesures à 124 donne une prise de deux mesures, à la trame.

### T11 · NOTE : Sonnet 5.6, `high`, S
- Après : T00.
- **`synth_note.c`** (Note-Page) : TYPE, les cases de REC qui comptent, TAKES ; la vue des zones quand le son a plusieurs prises. REVERSE, FINE et les outils restent dans le tour (`synth_rec`).
- Fini quand : la capture ; TAKES passe d'une prise à l'autre ; un son d'avant s'ouvre sur cette page.

### T12 · KIT : la page : Opus 5.6, `high`, M
- Après : T00.
- **`synth_kit.c`** (Kit-Page) : le coup choisi (HIT, ou le stylet sur l'onde), ses bords, TUNE, LEVEL, CHOKE, CUTS (aux attaques, en parts égales, à la main). **`cuire_kit`** : une zone par coup, avec son accord et son niveau. **`jeu_kit.c`** : un coup fait taire ceux de son groupe (dans le Lab ; le fichier ne le porte pas).
- Fichiers : les trois du type, `ui/vues/coup.c`, leurs essais.
- Fini quand : la capture ; un coup accordé de trois demi-tons sonne à 5 centièmes ; LEVEL à 0,2 dB ; deux coups d'un même groupe ne sonnent jamais ensemble ; rouvert à l'octet.

### T13 · KIT : BEAT et PADS : Sonnet 5.6, `high`, M
- Après : T00, T03.
- **`play_beat.c`** (Kit-Beat) : les motifs, les seize pas du coup choisi, le motif entier en haut. **`play_pads.c`** (Kit-Pads) : un pad par coup, plus fort en haut ; RECORD garde ce qu'on tape (YOURS) ; un pad vide ouvre le micro, et la prise ajoute ses coups au kit.
- Fini quand : les deux captures ; quatre coups tapés se retrouvent dans YOURS ; aucune cible sous 24 × 22.

### T14 · LOOP : la page : Opus 5.6, `high`, M
- Après : T00, T04.
- **`synth_loop.c`** (Loop-Page) : le tempo (celui du clic, ou trouvé), les mesures, les coupes, le début et la fin calés sur les mesures. FOLLOW : Slices (**`cuire_loop`** : une zone par tranche), Stretch (**`nuage_loop`** : le nuage calé sur le tempo, machine forte), Speed (**`jeu_loop.c`** : la bande de T04, à la vitesse du tempo).
- Fini quand : la capture ; à 150 pour une boucle à 124, chaque tranche part à la trame de son temps ; Stretch suit la durée à 1 % sur une machine forte ; sur la DS la page le dit et joue Slices.

### T15 · LOOP : LOOP et SLICES : Sonnet 5.6, `high`, M
- Après : T00, T03.
- **`play_loop.c`** (Loop-Play) : la boucle au tempo de PLAY, son ordre, PITCH, GATE, SWING. **`play_slices.c`** (Loop-Slices) : un pad par tranche ; toucher fait sauter la boucle, tenir fait bégayer, RECORD garde l'ordre.
- Fini quand : les deux captures ; un ordre tapé se rejoue ; le saut tombe sur le temps.

### T22 · PLAY › PHRASE : YOURS, TRACK, DRONE : Opus 5.6, `high`, M
- Après : T00, T03.
- **Ce que START joue** (`modele/phrase.c`) : d'après le type et la phrase choisie, le motif de T03 (KIT), l'ordre de la boucle (LOOP), YOURS, TRACK, DRONE, ou la phrase d'aujourd'hui ; leurs clics vont à `labo_clic`. Le fondu de DRONE est un gain de la phrase : la seule addition permise dans `moteur/moteur.c`, groupée.
- **`play_phrase.c`** : les onglets (CHORDS, ARP, BASS, LEAD, YOURS, TRACK ; DRONE en tête pour CLOUD et PAD ; l'accord tenu reste à Y). **`play_keys.c`** : RECORD de YOURS, le clic.
- Fichiers : `ui/pages/play_phrase.c`, `play_keys.c`, `modele/phrase.c`, `moteur/moteur.c` (le gain du fondu, rien d'autre), leurs essais.
- Fini quand : les trois captures ; deux mesures jouées se rejouent, calées, et se rouvrent avec le son ; TRACK lit un projet sans l'écrire ; START joue le motif d'un kit et l'ordre d'une boucle, sans leurs pages.

### T23 · EXPORT, type par type : Opus 5.6, `xhigh`, M
- Après : T00.
- **`export_form.c`** (les neuf planches Export-…) : le mot, ce que TakoTakt DS en fera, le poids. **Ce que le fichier garde** par type, d'après ce que rendent les accroches : les zones cuites, le tempo, le nuage, la table, « TYPE » ; pour CLOUD et TALK, ce que la DS jouera à côté de ce que joue l'iPhone. Trop lourd : dit avant d'écrire.
- Fichiers : `ui/pages/export_form.c`, `modele/carte_sons.c`, leurs essais.
- Fini quand : les neuf captures ; pour chaque type, écrit puis rouvert à l'octet ; relu par le lecteur du cœur (`essais/fichier_son`) ; un lecteur d'avant saute « TYPE ».

### T30 · TakoTakt DS dit le type : Opus 5.6, `high`, S
- Après : T00.
- La vue des sons et la page Son d'une piste à sample disent le type à côté du nom, en français, court. Chez un miroir, il passe par la vue (un octet de sa réserve) ; s'il n'en reste pas, la fiche ne montre rien et le dit. Rien d'autre ne change.
- Fichiers : `source/coeur/fichier_son.*`, `source/ds/ui_sons.h`, `source/ds/stockage.c`, leur part d'`essais/interface.c`.
- Fini quand : sa capture ; la DS, l'app et la 3DS se compilent ; l'écran du miroir est celui du chef.

### T02 · La corde : Opus 5.6, `xhigh`, M
- Après : rien. Elle part avec la vague 2 pour que PLUCK (T17) soit de la livraison 3.
- **`moteur/corde.*`** : une corde frappée par un bout de prise (une ligne à retard accordée au centième, l'amorti, l'endroit frappé, la raideur, le corps), calculée hors du direct, par étapes, en zones d'un sample. FEED : toute la prise nourrit la corde. En entiers, pour que la DS la cuise aussi.
- Fichiers : `labo/source/moteur/corde.*`, `labo/essais/corde.c`.
- Fini quand : chaque zone à 3 centièmes de sa note, au spectre ; la durée demandée tenue à 10 % ; deux cuissons identiques à l'octet ; le temps d'une cuisson mesuré sur le Mac.

### La vague 3 · la livraison 3 : la bande, la corde, la table

### T42 · La passe de la livraison 2 : Opus 5.6, `high`, L
- Après : la vague 2, fusionnée.
- **Le Lab** : sa suite entière une fois, seule sous le verrou. `parcours` : de la grille à la carte SD pour NOTE, KIT et LOOP, rouvert, changé de type et revenu ; la carte (SELECT) montre leurs pages. Chaque capture contre sa photo. La ROM démarre dans melonDS ; la charge des trois types (`make -C labo CHARGE=1`, `outils/mesurer.sh`).
- **TakoTakt DS et l'app** : `make` sans avertissement, `make -C essais` à 0 échec, une fois ; `essais/deux_jeux` : un kit et une boucle écrits par le Lab, joués par TakoTakt DS ; l'app iPhone construite, les deux jeux dans le simulateur ; la 3DS se compile.
- `labo/LISEZMOI.md`, `LISEZMOI.md` et `README.md` à jour. Ce qu'elle corrige reste dans les fichiers de la vague 2.
- Fini quand : tout cela, et ce qui ne se vérifie pas sans la console ou l'iPhone est écrit.

### T16 · WAVE : Opus 5.6, `high`, M
- Après : T00.
- **`synth_wave.c`** (Wave-Page, Wave-Scan). **`cuire_wave`** : la table, partout : en entiers sur la DS (période par période, d'après la note trouvée), par `outil_cycles` sur une machine forte. **`nuage_wave`** : POSITION, et SCAN, qui se sert de ce que le bloc du nuage sait déjà (l'enveloppe et le LFO sur la place, la tête à sa vitesse) ; SMOOTH fond un cycle dans son voisin. **`vues/table.c`** : la table entière, le cycle en cours en blanc.
- Fini quand : les deux captures ; chaque cycle à la période près ; POSITION à 0 et à 100 rend le premier et le dernier ; SCAN Env suit l'enveloppe ; rouvert à l'octet.

### T17 · PLUCK : la page : Sonnet 5.6, `high`, M
- Après : T00, T02.
- **`synth_pluck.c`** (Pluck-Page, Pluck-Feed) et **`cuire_pluck`** : quatre zones par la corde de T02, recuites à chaque réglage sans figer l'écran. **`vues/corde.c`**.
- Fini quand : les deux captures ; DECAY changé s'entend à la mesure ; FEED : DECAY sans objet ; rouvert, mêmes échantillons.

### T21 · TAPE : la page et la bande sous le stylet : Sonnet 5.6, `high`, M
- Après : T00, T04.
- **`synth_tape.c`** (Tape-Page), **`play_tape.c`** (Tape-Play) et **`jeu_tape.c`**, sur la bande de T04 : elle défile sous la tête ; on la tire, elle suit ; on la lance, elle file ; REVERSE, HALF, BRAKE, LOOP.
- Fini quand : les deux captures ; la vitesse lue suit le stylet, à la mesure ; lâchée, la bande revient à sa vitesse en SPIN.

### La vague 4 · la livraison 4 : la matière

### T43 · La passe de la livraison 3 : Opus 5.6, `high`, M
- Après : la vague 3, fusionnée.
- La suite entière du Lab une fois ; `parcours` pour TAPE, PLUCK et WAVE ; chaque capture contre sa photo ; dans melonDS, la charge de la bande et de la table, le temps de cuisson d'une corde sur la DS. `essais/deux_jeux` : une table et une corde jouées par TakoTakt DS ; l'app construite une fois. La suite de TakoTakt DS ne repasse pas : rien n'y a changé.
- Fini quand : tout cela, les modes d'emploi à jour, ce qui reste à écouter écrit.

### T18 · TALK : Opus 5.6, `xhigh`, L
- Après : T00, T01.
- **`modele/parole.*`** : les syllabes (CUTS) ; FLATTEN (la phrase aplatie sur sa note, gardée comme une prise de plus) ; FORMANT, SPEED, GLIDE (le passage d'une note à l'autre), BREATH (ce qui reste du souffle et des consonnes).
- **`jeu_talk.c`** : ADVANCE. Run : la phrase file ; Step : chaque note part de la syllabe suivante ; Hold : la syllabe tient. **`nuage_talk`** : sur une machine forte, le nuage accordé sur la voix : les mots gardent leur vitesse à toute hauteur. Sur la DS : la prise comme une note, et la page le dit.
- **`synth_talk.c`** (Talk-Page), **`play_talk.c`** (Talk-Keys : les syllabes au-dessus du clavier, HOLD), **`vues/parole.c`**.
- Fini quand : les deux captures ; en Step, cinq notes disent les cinq syllabes dans l'ordre, puis reprennent ; la note jouée à 10 centièmes à FLATTEN 100 ; d'une octave à l'autre, la durée d'une syllabe ne change pas de 3 % (machine forte).

### T19 · CLOUD : la page et TOUCH : Sonnet 5.6, `high`, M
- Après : T00.
- **`synth_cloud.c`** (Cloud-Page) : huit cases sur les réglages du nuage qui existent ; PRESET pose un des cinq nuages tout faits (`grain_prereglage`) ; WINDOW et DRIFT se traduisent dans **`nuage_cloud`** ; SHAPE et MOTION restent dans le tour. **`play_touch.c`** (Cloud-Touch) et **`jeu_cloud.c`** : la place et la taille par-dessus, sans toucher aux réglages ; FREEZE.
- Fini quand : les deux captures ; le stylet levé, tout revient, sauf sous FREEZE.

### T20 · PAD : Opus 5.6, `high`, M
- Après : T00.
- **`synth_pad.c`** (Pad-Page, Pad-Made) et **`cuire_pad`** : MAKE étire la part choisie (`outil_etaler`), referme la boucle, règle l'éclat et l'accord, par étapes ; la nappe est gardée comme une prise de plus. Sur la DS : MAKE demande l'iPhone, une nappe faite là-bas se joue.
- Fini quand : les deux captures ; la couture sans saut ; deux MAKE identiques à l'octet ; rouvert sans recalcul.

### La vague 5 · la fin

### T44 · La passe de la livraison 4 : Opus 5.6, `high`, L
- Après : la vague 4, fusionnée.
- **Tout, une dernière fois** : les suites entières du Lab et de TakoTakt DS, `parcours` pour chacun des neuf types, chaque capture contre sa photo, les deux ROM dans melonDS (la charge de chaque type, le temps de chaque cuisson), `essais/deux_jeux` avec un son de chaque type, l'app dans le simulateur, la 3DS. Les modes d'emploi à jour.
- Fini quand : `make` et `make -C labo` sans avertissement, toutes les suites à 0 échec ; ce qui reste à écouter est écrit.

### À part

### T31 · La bande dans Live (TakoTakt DS) : Opus 5.6, `xhigh`, M
- Après : T44, et **seulement sur ton mot** : c'est la seule fiche qui change le son de TakoTakt DS.
- Une piste dont le son est une bande : en Live, le XY la fait défiler (la bande de T04, passée de `#if LABO` à `#if SAMPLES`) ; le geste s'écrit au synthé seul, comme le filtre en XY, et passe par `capter` pour qu'un miroir l'entende. La planche Export-Tape retrouve sa phrase.
- Fichiers : `source/coeur/synthe.c`, `rendu.itcm.arm.c`, `source/ds/ui.c` (Live), `essais/`.
- Fini quand : `make BANC=1` avant et après (une voix d'oscillateurs ne paie rien), la mémoire rapide tient, la démo sous 80 %, `make -C essais` à 0 échec. L'écoute sur la console est à toi.

## Hors du plan

- Les deux idées de navigation que tu n'as pas cochées : les sous-pages écrites sous leur onglet, des gestes à part pour l'iPhone.
- Les trois types pas cochés : LAYERS (un looper), IMITATE (un patch qui imite la prise), SHAPE (un geste devenu mouvement).
- Dans TakoTakt DS : l'étouffement d'un kit joué sur une piste, le lancement et l'arrêt d'une bande, les syllabes pas à pas. Le Lab les joue ; TakoTakt DS joue ce qui est cuit.
- La version Mac (l'Atelier).

## Ce que toi seul peux vérifier

Rien n'a été écouté ni touché, sur la console comme sur l'iPhone. À essayer d'abord : TALK avec ta vraie voix (il n'a entendu que des voix de synthèse), un CLOUD enregistré sur l'iPhone puis joué par TakoTakt DS sur la console, la couture d'un PAD de 8 s.

- **La carte sous les doigts** : SELECT puis une case, B aller et retour, sur la DS et sur l'iPhone.
- **NOTE** : la note entendue pendant qu'on chante, la boucle proposée.
- **KIT** : le compte des coups d'un vrai kit, les pads, les seize pas.
- **LOOP** : le calage au clic (39 ms, calculés et pas mesurés), le clic qu'on suit des yeux, les tranches sous le stylet.
- **WAVE** : la table qui voyage (SCAN), sa justesse à l'oreille.
- **PLUCK** : le timbre et l'accord de la corde, l'attente pendant la cuisson.
- **TALK** : une vraie voix, les consonnes à BREATH 20, la voyelle tenue, une octave plus haut ; sur la DS, la phrase à plat.
- **CLOUD** : les grains, TOUCH et FREEZE au doigt ; sur la DS, l'entrée directe dans la nappe.
- **PAD** : la couture, SMEAR et TONE, la durée de MAKE sur l'iPhone.
- **TAPE** : la bande tirée et lancée au stylet.
- **Pour tous** : la charge réelle de chaque type en direct, le micro de l'iPhone, la grille de neuf sous les doigts, la carte de la R4, ce que la DS dit quand un type demande l'iPhone.

## Lancer la suite (pour le pilote)

- **Fait avant la vague 1** : la session qui pilote le sampler avait fini ; sur la branche du pilote, `--photos` prend les 46 planches de la page des types (elles font foi), la seconde ligne d'Export-Tape ne promet plus le XY de Live, les photos et ce plan sont committés ; `sampler` y est fusionnée, et `types` est cette branche (`git branch -f types HEAD`).
- **Toutes les vagues sont autorisées** (« Fais toutes les vagues »), mais l'app ne laisse démarrer une session que sur un message de toi (vu à la fin des vagues 1 et 2, même quand rien d'autre ne s'était passé depuis ton dernier message : « Start sessions only on the user's own words »). À chaque fin de lancement : fusionner, vérifier, poser trois cartes (pas plus d'un tour que tu n'as pas ouvert), et te demander un mot ; sur ce mot, lancer le reste. Chaque session : `source_branch: "types"`, son worktree, le modèle et l'effort de sa fiche. Une carte peut partir d'une autre branche : sa consigne commence par `git merge --ff-only types`.
- **Ne rien envoyer aux autres sessions** tant que la chaîne tourne : une réponse réveillerait le pilote par un message, et l'app refuserait les lancements d'après. Si elle refuse un lancement, ou ne réveille plus : le dire, des cartes, et un mot de toi relance.
- **La livraison 1** : à la fin de la vague 1, fusionner T05 seule dans `types`, passer une fois la suite du Lab sous le verrou, construire les deux ROM, les ouvrir dans melonDS, construire l'app ; pousser et publier ; puis te le dire. Le socle (T00) et les trois autres se fusionnent ensuite par-dessus : `pages.c` est à T05 et T00, les gestes à l'une, les rails à l'autre.
- **À la fin d'une vague** : lire les derniers messages et les notes de passage ; fusionner dans le worktree du pilote, puis `git branch -f types HEAD` ; construire une fois (`make -C labo`) avant de lancer la suite : la vague d'après part d'un `types` qui compile. Ce que les fiches n'ont pas pu passer est noté pour la passe.
- **À chaque livraison** : fusionner sa passe, mettre « Où on en est » à jour ; pousser `types`, publier l'app (`EQUIPE=<équipe> outils/publier_iphone.sh`) et les deux ROM (`outils/publier_roms.sh`), HEAD propre ; te dire ce qui est prêt et ce qui n'a pas été vérifié. La R4 : quand tu la branches.
- **Après T44 (on y est depuis le 25 décembre à 22 h 10)** : plus rien à lancer. `types` est dans `main` (local, pas poussée). Attendre ton mot pour le reste : pousser `main`, T31, la correction des accords arpégés, la version 3DS.
