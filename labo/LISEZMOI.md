# TakoTakt Lab : le socle, mode d'emploi

Le Lab est une ROM de DS à part : un éditeur de sons, qui enregistre sur la carte des patchs et des samples que TakoTakt DS reprend. Ce qu'il fait, comment le jouer, le mettre sur la R4, et ce qui a été vérifié : `LISEZMOI.md` à la racine, « TakoTakt Lab ». Le plan est dans `labo/PLAN.md`, les écrans dans `outils/maquettes_labo.py` (leurs photos : `labo/maquettes/`). Ce fichier dit comment le socle (fiche L00) est fait et comment y poser le reste : **il fait foi** pour les fiches qui remplissent les pages, les vues et les modules. Les en-têtes qu'il cite disent le détail.

Tout est en français (code, commentaires, commits), sauf les textes de l'écran, en anglais, tels que les planches les écrivent.

## Commandes

- `make -C labo` : `labo/takotakt-lab.nds`. `open -a melonDS labo/takotakt-lab.nds`.
- `make -C labo CHARGE=1` : `takotakt-lab-charge.nds`, un déroulé de trois minutes et demie (`ds/deroule.c`) : la phrase Chords avec chaque module de PUSH, puis chaque page avec tout allumé, la case de la croix réglée à chaque image ; enfin, une prise de synthèse posée, REC et les pages de son tour (SLICE coupée en tranches), puis la page et le PLAY de chaque type livré (une LOOP par la bande, sur sa page LOOP) ; ce que coûte un type quand on n'y touche pas ; ce que durent une corde et une table. La charge du processeur est écrite en bas de l'écran du haut, entre la chaîne et le niveau : le tout, `S` le son, `E` l'écran (en %), `D` les décrochages ; à la fin, la pire étape. Au journal, « sans son » est le plus long temps passé sans remplir le son, en microsecondes, et d'où à où (`arm-none-eabi-addr2line -f -e labo/build/takotakt-lab-charge.elf`) : au-delà d'une quinzaine de millisecondes, un son chargé décroche, tôt ou tard ; ce qui décroche entre deux étapes a sa ligne. `outils/mesurer.sh labo/takotakt-lab-charge.nds` lit une ligne par étape dans un melonDS à part (aucun autre ouvert). `CHARGE=2` (`takotakt-lab-charge2.nds`) : les pages d'une prise et la suite ; `CHARGE=3` (`…charge3.nds`) : la suite seule, en une minute.
- `make -C labo/essais` : les essais sur le Mac, tous, 0 échec attendu. `make -C labo/essais interface && (cd labo/essais && ./interface)` : un seul. Les captures : `labo/essais/captures/<Planche>.png`.
- `make -C labo/essais COEUR=<un autre source/coeur>` : contre le cœur d'une branche pas encore fusionnée.

Aucun des deux Makefile n'a de liste à tenir : un fichier posé sous `labo/source/` est dans la ROM, un `<nom>.c` de `labo/essais/` qui a un `main` est un programme d'essai, un autre est lié à tous. Un fichier retiré disparaît de même.

## Où est quoi

```
labo/
  Makefile                 la ROM : tout labo/source/, ../source/coeur tel quel (-DLABO -DSAMPLES
                           -DNB_VOIX_MAX=32), ../source/ds/dessin.c et images.c ; l'ARM7 de labo/arm7/ s'il est là
  source/
    main.c                 la boucle (celle de TakoTakt DS, sans réseau)
    labo.h                 les numéros des réglages (R_…), les modules de la chaîne, son_t
    modele/                sans libnds
      son.h, son.c         le son en cours, le chemin d'écriture, les gestes, la forme, le poids, la recette
      reglages.c           la table de tous les réglages
      historique.*         les gestes, revenir à une ligne, le son de départ (X), ce qu'on perdrait
      hasard.*             le tirage (RANDOM), dans la famille du son de départ
      phrase.*             ce que START joue, l'accord d'essai (Y), le clavier ; Chords : Dmaj7, C#m7,
                           D#/F#, Dmaj7 en Fa dièse mineur
      motif.*, phrase_plus.*  les motifs d'un kit, l'ordre d'une boucle ; YOURS, TRACK, DRONE (sans rien jouer
                           eux-mêmes : phrase.c joue ce qu'ils rendent)
      prise.*, prise_cuite.*  la prise : la capture, son traitement ; la prise gardée et son sample
      type.*               le type de sampling d'un son : ses mots, le type déduit, ce qui est livré, le détail des types
      cuire_kit.h          les coups d'un KIT : leurs bords, leur touche (kit_note), leur groupe
      cuire_loop.h         la boucle d'une LOOP : son tempo, ses mesures, ses tranches
      cuire_wave.h         la table d'une WAVE : ses cycles, ce qui la parcourt
      cuire_pluck.h        la corde d'un PLUCK : sa cuisson par étapes, ce que l'écran en montre
      cuire_tape.h         WOW d'une TAPE : le LFO du patch
      ecoute.*             ce que le Lab entend d'une prise : la note, les coups, le tempo, le type proposé
      parole.*             les mots d'un TALK : ses syllabes, la phrase remise sur sa note
      cuire_cloud.h        le nuage d'un CLOUD : PRESET, WINDOW, DRIFT
      cuire_pad.h          la nappe d'un PAD : MAKE par étapes, sa boucle, ce qui l'a faite
      cuire_<type>.c       un par type : ce qu'il fait du sample cuit (cuire_<type>) et du nuage (nuage_<type>)
      carte_sons.c         la carte : les sons lus et écrits, les projets lus (ds/carte.h)
      importer.*           les WAV de takotakt/import/ : les lister, en faire une prise (page IMPORT)
      outils_temps.*       étirer, transposer, accorder, le tempo, rééchantillonner (E05 ; la page TOOLS, CLOUD, IMPORT)
      outils_spectre.*     nettoyer, étaler, la table d'ondes (E06 ; TOOLS, CLOUD)
    moteur/                sans libnds
      moteur.h, moteur.c   labo_note_on, labo_bloc… ; les prises
      jeu.h, jeu_<type>.c  un par type : ce qu'il fait quand une note part, finit, à chaque bloc ; les gestes de ses pages
      bande.*              la bande de TAPE et de LOOP › Speed : la vitesse, SPIN, le stylet (le calcul est dans le cœur)
      corde.*              la corde de PLUCK, par étapes, en zones
      nuage.*              GRAIN, le sixième module de PUSH, et le micro dans le nuage (une machine forte)
      rendu_sample.*       le rendu en sample : une zone après l'autre, la boucle refermée, le niveau, le patch neutre
    ds/                    pour la DS seule
      audio.c              l'horloge, le flux du son, la charge du processeur
      carte.*              la carte : la monter (fatInitDefault) ; le reste est dans modele/carte_sons.c
      micro.*              le micro : la file remplie sous interruption, vidée par micro_avancer (ou micro_ecouter)
      coque.*              ce que la coque de l'app iPhone sait faire et que la DS n'a pas : le pincement, importer, partager
      deroule.*            make CHARGE=1 : le déroulé qui mesure la charge
    ui/
      kit.h, kit.c         les éléments, les cibles, les zones
      pages.h, pages.c     page_t, vue_t ; le rail, la barre, les touches, le stylet, la feuille, le retour (B)
      plan.c               la carte du son (SELECT) ; « plan » dans le code : la carte y est la carte SD
      tako.c               passer à TakoTakt DS, l'autre ROM (la DS seulement ; ../source/ds/autre_jeu.h)
      haut.c               l'écran du haut
      attente.*            un mot à l'écran avant ce qui le fige (lire la carte)
      clavier.*            le clavier : un nom, deux boutons (les pages qui nomment)
      pages/<page>.c       une page de l'écran du bas
      vues/<vue>.c         une vue de l'écran du haut
  essais/
    Makefile, banc.h, banc.c     le banc : la fausse DS, les invariants, les captures
    modele.c, interface.c        les essais du socle
    historique.c                 200 gestes et revenir à chacun ; X sans clic, les voix de chaque son, une prise
    hasard.c                     5 000 tirages, aucun muet ; `./hasard ecouter` : seize par famille en WAV dans captures/
    rendu.c                      le rendu en sample ; `./rendu voir` : ses chiffres ; `./rendu ecouter` : en WAV dans captures/
    carte.c                      la carte, sur build/carte/ (vidée par `faux_carte_vider`, `faux_carte.h`)
    parcours.c                   de bout en bout, au stylet puis aux touches : le parcours des planches, une prise,
                                 ce qui rate en route, SAVE FIRST ; chaque type livré, de la grille à la carte (PARCOURS) ; sur l'iPhone, un WAV importé, coupé, mis en
                                 nuage, rendu, enregistré, rouvert, et X tenu devant SAVE
    navigation.c                 la carte du son et B : de chaque page à chaque autre et retour, ce que la page tenait
    deroule.c                    le déroulé de la charge va au bout
    pages/<page>.c               l'essai d'une page
    tranches.c                   les tranches, les prises d'un son, leur fichier (E23), comme la DS puis comme l'iPhone
    nuage.c                      GRAIN : gelé, rendu, au micro sans casque ; `./nuage cout` : ce qu'il coûte sur le Mac
    outils_temps.c, outils_spectre.c   les outils de la prise, au centième et au décibel près
    accroches.c                  ce que le sampler a posé (E02) : les réglages réservés, la recette 2 et un son d'avant
                                 rouvert à l'octet, le tour d'un onglet, le pincement, micro_ecouter
    kit.c                        les coups d'un KIT : TUNE au spectre, LEVEL aux échantillons, CHOKE voix par voix, les coupes,
                                 l'historique et X, rouvert à l'octet
    loop.c                       LOOP : TEMPO, BARS, START et END d'accord, les tranches à la trame, FOLLOW à 150 et à 96
    wave.c                       WAVE : chaque cycle contre la prise, la justesse, SCAN contre l'enveloppe et le LFO, rouvert à l'octet
    pluck.c                      PLUCK : la corde donnée est celle de corde.c, à l'octet ; X, l'historique, la carte en pleine cuisson
    tape.c                       TAPE : la bande sous la main, SPIN, WOW
    pad.c                        PAD : la couture, deux MAKE à l'octet, SMEAR, TONE et TUNE à la mesure, rouverte, sur la DS ;
                                 `./pad cout` : ce qu'elle coûte sur le Mac
    parole.c                     TALK : les syllabes, FLATTEN, FORMANT et BREATH au spectre, Run, Step et Hold, l'iPhone puis
                                 la DS ; `./parole cout`, `./parole ecouter`
    cloud.c                      CLOUD : PRESET, WINDOW, DRIFT, TOUCH et FREEZE
    motif.c, phrase_plus.c       BEAT et l'ordre d'une boucle ; YOURS, TRACK, DRONE, sans écran
    ecoute.c, bande.c, corde.c, clic.c   ce que le Lab entend, la bande, la corde, le clic
    phrase_types.c               ce que START joue, type par type (T22) : le motif d'un kit, l'ordre d'une boucle, YOURS
                                 prise au clavier et rouverte, TRACK sans changer le projet, le fondu de DRONE
    types.c                      le socle des types (T00) : les numéros et la table, le type déduit et la recette d'avant
                                 récrite à l'octet, neuf changements de type et retour, la recette 4, « TYPE », la prise
                                 faite, les rails par type
    faux_<nom>.c                 le faux de labo/source/ds/<nom>.c (faux_pince.c : celui du pincement de coque.c)
```

Les `#include` s'écrivent depuis `labo/source/` (`"labo.h"`, `"modele/son.h"`, `"moteur/moteur.h"`, `"ui/pages.h"`, `"ds/carte.h"`) et, pour TakoTakt DS, depuis `source/` (`"coeur/synthe.h"`, `"ds/dessin.h"`). Les essais ont en plus `"banc.h"`, `<nds.h>` et `"faux_ds.h"` (la fausse DS de `essais/`).

## Les réglages et le son en cours (`modele/son.h`)

**Un réglage a un numéro** (`labo.h`) : ceux du synthé gardent leur `P_…` (68 depuis la version 10 des projets ; les pages du Lab en montrent 40, les 28 autres viennent d'un projet, se jouent et se gardent, et l'enveloppe de la hauteur suit celle du filtre : `son_compagnon`), ceux du Lab suivent (`R_REC_…`, `R_STACK_…`, `R_MOTION_…`, `R_CHORUS_…`, `R_SPACE_…`, `R_TONE_…`, `R_PLAY_…`, `R_EXPORT_…`), dans l'ordre de la planche « Où va quoi », puis ceux du sampler (`R_GRAIN_…`, `R_CLOUD_…`, `R_SLICE_…`, `R_TAKES_LAYOUT`), puis ceux de la machine (`R_MICRO_…`, `R_TOOL_…`). Les six interrupteurs de PUSH sont des réglages (`R_STACK_ON`… `R_GRAIN_ON` ; `reglage_inter(0 à 5)`). Leur ordre ne change jamais : la recette d'un fichier les garde ainsi.

**Ce que le sampler a réservé** (`PLAN-SAMPLER.md`, fiche E02), pour que ses fiches n'aient à toucher ni à `labo.h` ni à la table : GRAIN, le sixième module de PUSH (`R_GRAIN_ON` et ses huit réglages : SIZE, DENSITY, SPRAY, INTERVAL, WIDTH, FREEZE, FEEDBACK, MIX) ; le nuage de la prise (`R_CLOUD_MODE` à `R_CLOUD_FOLLOW` : un réglage par octet utile du bloc d'un nuage, dans l'ordre du bloc et à ses bornes, l'octet k étant `R_CLOUD_MODE + k` ; `son_nuage(s, bloc)` fait le bloc, des zéros partout pour une prise lue d'un trait, et `son_nuage_poser` l'inverse) ; les tranches et les prises (`R_SLICE_MODE` : Off, Hits, Equal ; `R_SLICE_COUNT` : 2 à 16 ; `R_TAKES_LAYOUT` : Pitch, Kit) ; les outils de la prise (`R_TOOL_STRETCH`, `R_TOOL_PITCH`, `R_TOOL_BARS`, `R_TOOL_CLEAN`, `R_TOOL_SMEAR`), qui sont à la machine comme le micro. SIZE et DENSITY se lisent de 0 à 127, sans unité : la loi du moteur de grains (`source/coeur/grain.h`) n'était pas là quand la table a été écrite.

**La table** (`REGLAGES[]`, `reglages.c`) donne à chacun son nom de case (« CUTOFF »), son titre pour l'écran du haut (« AMP ATTACK »), ses bornes, son départ (celui d'INIT), sa jauge (`JAUGE_PLEINE`, `JAUGE_MILIEU` autour de `centre`, `JAUGE_CRANS`), la loi de son texte et son aide (trois lignes de 24 caractères). `reglage_texte` rend la valeur et l'unité à part (« 552 », « Hz »), `reglage_texte_case` les deux comme dans une case (« 552 Hz », « +8 c »). Les 40 du synthé reprennent les lois de `synthe_texte_valeur`, écrites à l'anglaise ; elles lisent les tables que `synthe_init` calcule : `labo_init()` passe avant tout. Le moins s'écrit « – » (U+2013, que les polices ont).

**Les bornes de la machine** : `reglage_max(id)` est la borne haute d'un réglage sur cette machine, celle de la table sauf pour les temps de la prise (START, END, LOOP AT) et LENGTH, qui s'arrêtent à la plus longue prise (`prise_secondes_max()` : 8 s sur la DS ; la table va à 60). Les jauges, le stylet et `son_max` la lisent : ne plus lire `REGLAGES[id].max` pour dessiner ou régler.

Les unités de ce qui n'est pas de 0 à 100 : les temps de REC en centièmes de seconde, XFADE et PRE en ms, DETUNE en centièmes, LOW, MID et HIGH en dB signés, les notes en MIDI (60 = C3), TEMPO en BPM ; DECAY, MID AT et la vitesse du CHORUS de 0 à 100 avec une loi (`loi_decay_ms`, `loi_milieu_hz`, `loi_chorus_chz`) ; les choix à nombres par `loi_tours`, `loi_zones`, `loi_tete_ms`, `loi_boucle_ms`, `loi_micro_s`. Les choix sont dans l'ordre des en-têtes des moteurs (`mouvement.h`, `effets.h`).

**Lire** : `son()` (le son en cours), `son_valeur(id)`, `son_lire(s, id)`. **Écrire** : `son_regler(id, valeur)`, et rien d'autre. Il borne (`son_min`, `son_max` : certaines bornes se resserrent d'après le son, la fin d'une prise, LOW sous HIGH), prévient le moteur, marque le son « EDITED » et note le changement pour l'historique. Rend vrai si la valeur a changé.

**Un geste** est tout ce qui change entre `son_geste_debut()` et `son_geste_fin()` : il fait une seule ligne de l'historique (`historique_geste`, appelée à la fin, avec jusqu'à 8 réglages et leurs valeurs d'avant et d'après ; rien si tout est revenu à sa valeur). Le socle ouvre et ferme les gestes lui-même : du stylet posé au stylet levé, et de A appuyé à A lâché. **Une page n'appelle donc que `son_regler`.** Hors d'un geste, `son_regler` en fait un à lui seul. `son_avant(id)` : la valeur d'avant le geste en cours.

`son_sans_objet(s, id)` dit les réglages qui n'ont pas d'objet pour ce son (le tiret de la case) : la largeur sans carré, FM hors du mode FM, MIX sur une prise, l'écart sans unisson, le point de boucle sans boucle, le nombre de tranches sans tranches, le nuage d'une prise lue d'un trait (en table d'ondes, seuls POSITION et ce qui le pousse ont un objet). Une règle de plus s'y ajoute, pas dans une page.

**La forme et le poids se calculent** : `son_forme(s)` (un patch tant que la source est faite d'oscillateurs et qu'aucun module de PUSH n'est allumé), `son_poids(s)` en octets (un patch : 64 ; un sample rendu : zones × (tête + boucle) × fréquence × voies × 2 ; une prise brute : ce qui reste entre START et END, et ce que cuisent les autres prises du son), `son_texte_poids` (« 654 K », « 1 309 K »).

**Ce qui n'est pas du son** : le micro (LENGTH, START, GAIN) et les outils de la prise (`R_TOOL_…`) sont à la machine, PLAY à qui écoute (`reglage_du_micro`, qui dit vrai pour les outils aussi, `reglage_de_play`). Ni l'un ni l'autre ne marque le son « EDITED ». `son_charger` garde toujours le micro en cours ; PLAY aussi, si l'appelant passe d'abord par `son_garder_play(&s)` (un son d'usine, INIT, une piste, une prise) : un fichier du Lab, lui, apporte les siens.

**Changer de son** : préparer un `son_t` à part (`son_init`, `son_usine(s, prereglage)`, `son_ecrire` qui borne sans prévenir personne, `son_borner`), puis `son_charger(&s, "Cordes loaded")` : le moteur le reçoit, l'historique repart, « EDITED » s'éteint. `son_remettre(&s)` le remplace sans toucher à l'historique (c'est lui qui revient en arrière). `son_nommer`, `son_marquer(false)` une fois enregistré. Une prise gardée : `prise_garder(&prise, &s)` (`modele/prise_cuite.h` : elle garde les échantillons et écrit la source et les réglages de REC proposés), puis `son_charger` ; relue de la carte : `prise_place`, `prise_posee`, la recette, `son_charger`. Une source « prise » dont les échantillons ne sont pas là joue les oscillateurs.

### L'historique, X, le tirage (`modele/historique.h`, `modele/hasard.h`)

**L'historique** garde des sons entiers : revenir à une ligne (`historique_revenir`) rend le son d'avant ce geste, à l'octet, sauf le nom et les réglages du micro, qui n'en sont pas (un réglage du micro ne fait ni ligne, ni « EDITED »). Les 64 derniers gestes, et le départ toujours ; un geste après un retour coupe la suite. Il est celui d'**un** son : `son_charger` le fait repartir. D'où la règle pour qui met une autre prise (`prise_garder`, `prise_place`) : `sound_perdre` d'abord, `son_charger` aussitôt après, rien entre les deux.

**Une prise récrite au milieu d'un historique** (TOOLS) passe par `historique_outil_debut()` avant (faux : plus de mémoire, ou X tenu ; ne rien récrire) et `historique_outil_fin("STRETCH 150 %")` après avoir tout posé (par `son_ecrire` et `son_remettre`, sans `son_regler`). Chaque moment sait alors quelle prise il joue : y revenir, ou tenir X, remet la sienne avec son tempo. Les huit derniers outils se défont, et le départ reste ; au-delà, les plus vieilles lignes s'en vont. Tout autre chemin ferait remettre une vieille prise par-dessus la neuve.

**Sous X tenu**, ce qui est cuit est le départ, et la prise gardée aussi si un outil l'a récrite (`historique_prise_ailleurs`) : rien ne se rend ni ne s'enregistre (`rendu_commencer` et `carte_enregistrer_dans` rendent faux ; « Saving… » lâche X avant d'écrire), aucune prise ne se choisit, ne s'ajoute ni ne s'ôte, aucune coupe ne se pose tant que la prise est ailleurs.

**« EDITED »** compare le son en cours, sans PLAY ni le micro, à celui qui a été chargé, ou enregistré depuis : après un enregistrement, `son_marquer(false)`, et l'historique continue (revenir avant l'enregistrement rallume « EDITED »).

**La question avant de perdre** : `sound_perdre("LOADING CORDES", suite)` avant tout `son_charger` que demande l'utilisateur (un son d'usine, un fichier, un tirage, KEEP). Rien à perdre : `suite` est appelée tout de suite. DROP l'appelle ; SAVE FIRST ouvre l'enregistrement et la garde en attente : une fois le son enregistré (et rendu d'abord s'il le faut), le bouton plein de SAVED, CONTINUE à la place de NEW SOUND, la reprend, puis ramène à la page qui la demandait ; sortir d'EXPORT l'abandonne (`sound_attente`, `sound_reprendre`, `sound_abandonner`). `suite` peut donc être appelée d'une autre page que la sienne : elle l'ouvre si elle y tient ; **B referme la feuille sans rien perdre** (la feuille dit « non » pour B comme pour son bouton : une feuille dont le « non » détruit quelque chose regarde `keysDown() & KEY_B`). PLAY changé seul ne pose pas la question. Une feuille qui écrit autre chose en haut entoure ses `haut_dire` et `haut_vue` de `haut_garder()` et, dans sa réponse, `haut_rendre()`.

**X tenu** (un autre son chargé pendant ce temps devient le départ, et le bandeau le dit) : `historique_entendu()` est le son qu'on entend (le départ sous X, sinon `son()`) ; qui fait rejouer le direct lui donne celui-là. Un réglage changé sous X change le son en cours et s'entend au lâcher.

**Le tirage** : `son_t s = *son(); hasard_tirer(&s, &graine); son_charger(&s, "Random rolled");`, la graine gardée par la page (et semée d'une horloge). Il croise des sons d'usine de la famille du départ et les écarte un peu ; il garde le jeu, la glisse, le pano, PLAY, EXPORT et le micro, éteint PUSH et revient aux oscillateurs. Ses planchers sont en tête de `hasard.c`.

**La recette** (`son_recette_ecrire`, `son_recette_lire`) : ce que le fichier `.son` garde du Lab en plus du patch et du nom, soit la source, la longueur de la prise et les réglages de REC, PUSH, PLAY et EXPORT (pas ceux du micro, qui sont à la machine). Versionnée ; une recette abîmée est refusée sans toucher au son, une plus courte laisse le reste à son départ. **La version 2** ajoute les réglages du sampler (de `R_GRAIN_ON` à `R_TAKES_LAYOUT`) ; un son qui n'en règle aucun s'écrit encore en version 1, à l'octet comme avant, parce qu'un Lab d'avant refuse une version qu'il ne connaît pas (`essais/accroches.c` garde un fichier écrit par le Lab d'avant, le rouvre et le récrit à l'octet). **La version 3** (E23) ne s'écrit que pour un son à plusieurs prises, ou aux coupes retouchées.

**La version 4** (T00, les types) : les réglages jusqu'au micro (`R_TYPE`, les blocs des types, ce que PLAY y gagne), le détail des prises, puis le détail des types (`detail_types_t`). Elle ne s'écrit que pour un son qui dit quelque chose de ses types ; sinon la 1, la 2 ou la 3, à l'octet comme avant. Voir « Les types de sampling ».

**Ajouter un réglage** : son `R_…` à la fin de ceux de la recette dans `labo.h` (avant ceux du micro : alors `RECETTE_VERSION` monte et l'ancienne se relit), ou tout à la fin s'il est à la machine ; sa ligne dans `REGLAGES[]`, son module dans `reglage_module` ; l'essai du modèle vérifie la ligne. C'est un fichier commun : à demander au pilote, pas à faire dans une fiche de page.

## Les types de sampling (`modele/type.h`, `moteur/jeu.h`)

Le socle des types (`PLAN-TYPES.md`, fiche T00). Neuf types disent ce qu'on fait de la prise : NOTE, KIT, LOOP, WAVE, PLUCK, TALK, CLOUD, PAD, TAPE (`TYPE_…`). Les en-têtes font foi ; ceci dit où poser quoi.

**Le type est un réglage**, `R_TYPE`, qui se lit par `son_valeur(R_TYPE)` comme les autres. **Tant qu'on ne l'a pas choisi, il se déduit du son** (`type_deduire` : des tranches aux attaques, KIT ; des parts égales et un tempo, LOOP ; une table, WAVE ; des grains, CLOUD ; sinon NOTE) : un son d'avant les types garde son sens, et se récrit à l'octet. Dans le son, `R_TYPE` vaut donc 0 (pas dit) ou le type plus un : ne jamais lire `lab[]` à la main. **Changer de type ne change que lui** : `type_changer(type)` (une ligne de l'historique, le sample se recuit) ; chaque type garde ses réglages, la prise ne bouge pas. La case TYPE (la première de la page de chaque type) passe par `son_regler` comme toute case, et n'offre que les types livrés.

**Un type est livré quand sa page de SYNTH a un dessin** (`type_livre` ; NOTE l'est toujours). Rien d'autre à faire pour le livrer, rien à faire pour le cacher : la grille (`sound_type`) et le micro (`R_MICRO_TYPE`) lisent `type_livre`.

**Les numéros** (`labo.h`) : après `R_TAKES_LAYOUT`, `R_TYPE`, puis un bloc de seize par type (`R_NOTE`, `R_KIT`, `R_LOOP`, `R_WAVE`, `R_PLUCK`, `R_TALK`, `R_CLOUD`, `R_PAD`, `R_TAPE` ; `reglage_bloc(type)`), puis un bloc de vingt-quatre pour PLAY (`R_JEU` : `R_PLAY_BEAT` … `R_PLAY_FADE`), puis le micro. Les cases des planches ont leur nom et leur ligne dans la table (mots, bornes, départs : ceux des planches) ; le reste de chaque bloc est sa réserve (`RESERVE`, à zéro). **Il manque un réglage à une fiche** : elle prend le premier numéro libre de la réserve de son type, lui donne son nom dans `labo.h` et sa ligne dans `reglages.c`, et le dit ; rien d'autre ne bouge. À la machine, avec le micro : `R_MICRO_TYPE`, `R_MICRO_BARS`, `R_MICRO_COUNT`, `R_MICRO_GUIDE`.

| Bloc | Ses cases, dans l'ordre | Avec, du sampler |
|---|---|---|
| NOTE | TAKE (`R_NOTE_TAKE` : la prise choisie ; la régler la choisit, `prises_choisir`) | START, END, ROOT, LOOP, LOOP AT, XFADE de REC |
| KIT | HIT, START, END, TUNE, LEVEL, CHOKE, CUTS : ceux du coup choisi | les coupes de la prise (`prise_coupe_poser`) |
| LOOP | TEMPO (en dixièmes de BPM), BARS, CUTS, FOLLOW | START, END, REVERSE de REC |
| WAVE | POSITION, SCAN, DEPTH, RATE (`loi_wave_ms`), CYCLES, SMOOTH | ROOT de REC |
| PLUCK | HIT (2 ms par cran ; 100 : tout le coup), DECAY (`loi_pluck_ms`), DAMP, PICK, STIFF, BODY, FEED | |
| TALK | FLATTEN, FORMANT, ADVANCE, SPEED, GLIDE, BREATH, CUTS, HAND (huit numéros : les coupes à la main) | START, END de REC |
| CLOUD | PRESET (les cinq nuages du cœur), WINDOW, DRIFT | POSITION, SIZE, DENSITY, SPRAY du nuage (`R_CLOUD_POSITION`…) |
| PAD | FROM, SPAN (centièmes de seconde), SMEAR, LENGTH, TONE, TUNE | ROOT de REC |
| TAPE | SPEED (−200 à +200 %), SPIN (dixièmes de seconde), WOW, AGE | START, END, LOOP de REC |
| PLAY | BEAT, SWING, STEPS, ORDER, GATE, PITCH, GRID, BARS, CLICK, PROJECT, TRACK, CHORD, FADE | `R_PLAY_PHRASE` gagne Yours, Track, Drone (`reglage_phrases_poser`) |

Les réglages des types recuisent comme ceux de REC (`reglage_de_rec`, `reglage_de_type`) ; ceux du bloc de PLAY sont à qui écoute (`reglage_de_play`) : ni « EDITED », ni rendu à refaire.

**Un type tient dans trois fichiers**, posés par le socle, que sa fiche remplit sans ouvrir `prise_cuite.c`, `son.c` ni `moteur.c` :

- `modele/cuire_<type>.c` : `cuire_<type>(cuisson_t *c)` reçoit le sample que le socle a cuit comme le sampler le fait (la note, ses tranches, une zone par prise) et le retouche ou le refait : ses zones, sa table (`cycle`, `nb_cycles`), les bords des tranches. Appelée quand le son arrive et à chaque réglage qui recuit (`c->id`). `nuage_<type>(s, bloc)` reçoit le bloc du nuage de la prise et y écrit ce que le type en fait ; `son_nuage` rend ce bloc-là au moteur, à la carte (« GRAI ») et au rendu.
- `moteur/jeu_<type>.c` : `jeu_<type>_note` (une note part : vrai, le type l'a jouée lui-même), `jeu_<type>_fin`, `jeu_<type>_bloc` (avant chaque bloc du direct), et **les gestes de ses pages**, déclarés dans `moteur/jeu.h`, dans la part de son type. Les pages ne parlent pas au synthé.
- `ui/pages/synth_<type>.c` : sa page, posée vide avec sa signature et les cases de sa planche. Lui donner un dessin la met au premier onglet de SYNTH pour les prises de son type, sous le mot du type, et livre le type.

Ce que les accroches rendent d'abord : ce que le sampler sait déjà faire de plus proche. KIT et LOOP se coupent comme leur case CUTS le dit (aux attaques, en parts égales) même si SLICES est à Off (`type_tranches`) ; WAVE se lit en table d'ondes et CLOUD par grains même si MODE est à Straight (`type_lecture`, `nuage_wave`, `nuage_cloud`) ; les autres jouent la note. Pour couper autrement d'après ses réglages : `prise_decouper(mode, compte, bords)`.

Des coupes qui ne viennent pas d'un calcul (les coups que PADS ajoute) se posent d'un bloc : `prise_coupes_poser(bords, n)`, COUNT déjà à n.

**Ce qui est long ne se fait pas dans `cuire_<type>`** (elle passe à chaque réglage) : par étapes, ailleurs, l'écran disant où on en est (`attente`), puis `prise_recuire()`. **Ce qu'un type garde d'un calcul** (la nappe de PAD, la phrase aplatie de TALK) est **la prise faite** : `prise_faite_poser(pcm, nb, type)`, `prise_faite(&nb, &type)`, `prise_faite_oter()`. C'est une prise de plus du son, la dernière : elle s'écrit et se relit avec les autres (« PRnn »), mais personne ne la règle ni ne la choisit, et `prises_nb`, TAKES et le sample d'un instrument ne la comptent pas. Une prise neuve l'oublie.

**Le détail des types** (`detail_types_t`, `son.h` ; `type_detail`, `type_detail_ecrire` puis `type_detail_change`) : ce qu'un son garde pour ses types et qui n'est pas un réglage. Par coup, l'accord, le niveau et le groupe d'étouffement (les cases TUNE, LEVEL et CHOKE sont ceux du coup choisi : `cuire_kit` les y porte quand HIT change) ; le motif YOURS de BEAT, l'ordre YOURS d'une boucle et la phrase YOURS (les octets de `beat_yours_t`, `ordre_yours_t`, `phrase_yours_t`) ; le projet et la piste de TRACK ; pour quel type la prise faite l'a été. Il est au son en cours, l'historique ne le défait pas (comme une coupe posée au stylet), la recette 4 le garde, une prise neuve le vide.

**Le fichier** : un son dont le type est choisi a un morceau « TYPE » d'un octet, le premier après l'en-tête (`carte_sons.c` ; une ROM d'avant le saute). Un type déduit n'en a pas : le fichier est celui d'avant, à l'octet. Un CLOUD choisi, écrit par l'iPhone, a sa nappe derrière la prise dans le même sample (`carte_sons.c`, « La nappe de CLOUD ») ; TakoTakt DS y fait partir ses notes (`depart_du_sample`, `../source/ds/ui_grain.h`) ; SPEED d'une TAPE est dans la racine de ses zones ; « TEMP » d'une LOOP suit TEMPO et BARS. SPIN, AGE et CHOKE restent au Lab. Un kit ou une boucle rendus par EXPORT portent « TYPE » NOTE : la recette garde leur vrai type. « GRAI » ne se relit que si la recette ne dit rien du nuage : il est ce que le type en a fait.

**Avant la prise** (T10). RECORD de NEW ouvre la grille (`sound_type`) : une tuile par type, ceux qui ne sont pas livrés éteints, et en haut ce que le Lab fera de la prise. `record_pour(type)` (`ui/pages/sound_type.h`) ouvre le micro réglé pour lui (`R_MICRO_TYPE`) : la consigne, les cases, leurs valeurs de départ (posées en changeant de type, gardées en reprenant le même), ce que dit l'écran du haut : une ligne de `TYPES` dans `record.c`. NOTE et WAVE écrivent la note entendue, et Y tenu joue GUIDE ; KIT compte ses coups. Un fichier importé passe par la même grille, sa prise déjà faite (`sound_type_importee`) ; en KIT, personne n'a compté ses coups : COUNT part à 16.

**LOOP se prend au clic** : COUNT IN mesures de clics (`labo_clic`), puis BARS mesures au tempo de PLAY, où les temps ne font que se voir, et l'arrêt seul ; toucher de nouveau, ou A, annule. Les temps se comptent en trames du son ; la prise commence au premier temps tel qu'on l'entend (`RETARD` : l'avance du flux et la moitié d'un paquet du micro) et dure ses mesures à la trame près (la fréquence exacte de la prise, le bus divisé par 2048 ou 1024). Gardée, elle dit son tempo (`R_LOOP_TEMPO`, `R_LOOP_BARS`, `prise_tempo`). Plus longue que ce que la machine enregistre, la page le dit et rien ne part.

**Après la prise**, le Lab l'écoute (`modele/ecoute.h`) ; s'il entend un autre type livré, il le dit et propose les deux (KEEP AS NOTE, KEEP AS KIT), sans décider. KEEP garde une NOTE avec sa boucle proposée, les autres types entiers et sans boucle (rallumer LOOP la retrouve), un KIT avec autant de tranches que de coups comptés ; puis la page du premier rang de SYNTH s'ouvre.

**KIT** (T12, `modele/cuire_kit.h`, qui fait foi) : une zone par coup, telle quelle, son accord dans sa racine (la touche, elle, se lit par `kit_note(k)`, jamais dans la racine), son niveau cuit dans ses échantillons ; un coup monté au-delà de 16 bits fait baisser tout le kit, l'écart entre les coups reste celui de LEVEL. Le premier coup est sur C1 ; un son d'avant, que SLICES coupe, garde ROOT : des projets enregistrés le jouent là. CUTS Hits s'arrête aux COUNT attaques les plus fortes (COUNT de SLICE, 8 au départ), Equal fait COUNT parts, dont les bords du dedans ne se tirent pas. HIT échange TUNE, LEVEL et CHOKE avec le détail, de n'importe quelle page ; START et END se lisent des coupes : la page les accorde sans rien noter et les rend à leur départ en se fermant, le son n'en garde rien. L'historique défait l'accord, le niveau et le groupe du coup de la ligne où l'on revient (les autres coups gardent les leurs), pas la place d'une coupe. CHOKE (`moteur/jeu_kit.c`) coupe en un bloc, dans le Lab seulement.

**WAVE** (T16, `modele/cuire_wave.h`, qui fait foi) : la prise devient une table de CYCLES périodes, juste sur chaque touche. SCAN passe par l'enveloppe du filtre ou par le LFO du patch, que RATE règle et que SCAN à Off rend (`R_WAVE_KEPT`) : TakoTakt DS joue ce qu'on entend ici. SMOOTH à Off répète chaque cycle dans la table (elle pèse quatre fois plus) : `wave_table()->cycles` dit ceux qu'on a tirés de la prise. Sur la DS la table se coupe d'image en image, une fois les réglages au repos : celle d'avant joue en attendant (d'une prise neuve : la prise, d'un trait, et la page dit « CUTTING THE CYCLES ») ; sur une machine forte, sur-le-champ. Seuls START, END, REVERSE, CYCLES, SMOOTH et ROOT la recoupent. Une WAVE déduite (MODE à Table, un son d'avant les types) se lit d'un trait tant qu'aucune de ses cases n'a bougé.

**PLUCK** (T17, `modele/cuire_pluck.h`, qui fait foi) : la prise de START à END frappe une corde (`moteur/corde.c`), cuite en quatre zones. Sur la DS la corde se calcule un peu à chaque image, l'ancienne joue en attendant, et la page dit « TUNING 40 % » ; sur une machine forte, d'un trait. Deux cordes se gardent, comme deux tables (un réglage remis, X tenu puis lâché n'attendent pas) ; dès que le son n'est plus un PLUCK, leur mémoire est rendue (jusqu'à un mégaoctet).

**TAPE** (T21, `moteur/bande.h`, `moteur/jeu_tape.c`) : rien ne se cuit, la prise se lit à la vitesse de la bande. WOW s'écrit sur le LFO du patch ; à l'arrivée d'une bande au LFO vierge, sa page l'y pose, une ligne de l'historique. PLAY › TAPE tient sa propre note, qui reste après le levé : START la lâche.

**Un type qui calcule par étapes** (`modele/type.h`, quatre fonctions de `type.c` où il s'ajoute ; PLUCK, WAVE et PAD en sont les modèles) :

- `type_avancer()`, une fois par image (`ui_tache`), quelle que soit la page : une tranche de quelques millisecondes, moins quand des notes sonnent, le son rempli après chacune. **Jamais dans un bloc du son** (`jeu_<type>_bloc`), qu'elle ferait décrocher, **ni d'un trait dans `cuire_<type>`** : quand un son chargé a vidé son tampon, chaque pause du calcul en refait un entier, et il n'avance plus (mesuré : quarante secondes d'écran figé pour une table). Un réglage qu'on tire en demande une autre à chaque cran : attendre qu'il se repose (six images).
- `type_avance()` : où il en est, pour la page et pour EXPORT. `type_finir()` : le finir d'un trait ; **qui lit ce qui part sur la carte l'appelle d'abord** (`carte_enregistrer_dans`, SAVE). Un essai qui veut le résultat tout de suite aussi.
- `type_recuit(s, id)` : faux pour un réglage qui se joue sans rien changer à ce qui est cuit (SPEED, SPIN, AGE ; POSITION, DEPTH). Une cuisson pour rien coûte des millisecondes à chaque cran.
- **Entre deux remplissages du son, moins de dix millisecondes sur la DS**, ce qui se calcule d'un trait compris (chercher une période, écouter une prise, reconnaître ses échantillons) : `souffler()` (`synthe_attente`) dans la boucle. Mesuré : seize retards d'affilée, 14 ms, faisaient décrocher un son chargé une fois sur deux.
- Un produit de 64 bits se calcule dans une fonction en ARM (`EN_ARM` : `corde.c`, `cuire_wave.c`) : le Thumb de la DS y passe par un appel.

**Ce qu'un type fait de la prise n'est plus la prise** : `prise_tete()` rend −1 quand la note joue une table ou une corde (leur place : `jeu_wave_place`), et la première ligne du haut dit le poids de ce que la carte écrira (`carte_poids`) pour WAVE, PLUCK, TALK, PAD et TAPE ; pour CLOUD, celui de la prise, et dans EXPORT la nappe de la DS en plus. PLUCK et PAD y ont leur mot, sauf dans EXPORT, où ils sortent en SAMPLE (`type_sort_en_sample`).

**PAD** (T20, `modele/cuire_pad.h`, qui fait foi) : la nappe est la prise faite, et rien ne la refait que MAKE. Une boucle de LENGTH, en morceaux d'une seconde qui se recouvrent de moitié et en rond : il n'y a pas de couture à refermer. FROM et SPAN se comptent depuis START, dans ce que REC garde. Tout y est cuit, l'éclat et l'accord compris : sa zone est sur ROOT, telle quelle. Ses premières trames sont un en-tête, jamais joué, qui dit les réglages et la prise dont elle vient (`pad_a_jour` : AGAIN plein) : l'historique ne la défait pas, et un son rouvert le sait encore. `pad_boucle` rend la boucle seule ; ne pas jouer `prise_faite` telle quelle. MAKE avance par `type_avancer`, quelle que soit la page ; un réglage changé en route ne l'arrête pas (AGAIN reste plein), une autre prise ou un autre type l'abandonnent, SAVE la finit. La DS ne fait que jouer celle de l'iPhone.

**TALK** (T18, `modele/parole.h`, qui fait foi) : sur une machine forte, la phrase est cuite d'un trait (4 ms pour 2,6 s), le son rempli en route, et se lit par grains, la place par syllabe (`moteur/jeu_talk.c` : Run, Step, Hold). Le geste fini, elle est la prise faite (`parole_garder`, de `type_avancer` et `type_finir`), sans marquer le son « EDITED » : la DS qui rouvre le son la joue à plat, comme une note. La vue `parole` (`ui/vues/parole.h`) sert aussi à la page.

**CLOUD** (T19, `modele/cuire_cloud.h`, qui fait foi) : PRESET pose les réglages du nuage du sampler, WINDOW et DRIFT s'y traduisent dans `nuage_cloud`. PLAY › TOUCH tient une place et une taille par-dessus, sans écrire un réglage (`moteur/jeu_cloud.c`). La vue `cloud` montre la fenêtre et les grains, et dans PHRASE l'accord de DRONE. Sur la DS, la prise d'un trait.

**Les rails** (`pages.h`) : `page_t.source` dit pour quels sons une page est là : `POUR_TOUTES`, `POUR_OSC`, `POUR_PRISE` (une prise de tout type), ou des types (`POUR(TYPE_KIT)`, `POUR(TYPE_NOTE) | POUR(TYPE_WAVE)`). À un même rang, la plus précise a l'onglet ; une autre page de ce rang qui est aux prises passe la première dans le tour de l'onglet (REC, derrière la page de chaque type) ; une page sans dessin n'est dans aucun rail ni aucun tour. Au premier rang de SYNTH, le mot de l'onglet d'une prise est celui de son type (`page_mot`), que la page soit celle du type ou encore REC. Dans PLAY, les pages d'un type (BEAT et PADS, LOOP et SLICES, TOUCH, TAPE, les KEYS de TALK) prennent de même le rang de PHRASE et de KEYS pour leurs prises. L'écran du haut écrit le mot du type à la place de SAMPLE pour une prise que rien ne pousse : KIT, LOOP, WAVE, PLUCK… (SAMPLE reste pour NOTE, et pour PLUCK et PAD dans EXPORT).

### Ce que START joue (`modele/phrase.h`, fiche T22)

`phrase_lancer`, `phrase_arreter` et `phrase_bloc` choisissent d'après le son qu'on entend : une prise de type **KIT** joue son motif (BEAT), une **LOOP** ses tranches dans leur ordre (ORDER), quelle que soit PHRASE ; tout autre son, la phrase réglée : YOURS, TRACK, DRONE, ou l'une des cinq d'avant. Changé en jouant (le type, la phrase, le son), l'un se tait et l'autre part de son début.

- **Une page n'appelle ni `beat_bloc` ni `boucle_bloc`**, et ne joue pas ce qu'ils rendent : `phrase.c` le fait, au nom de la phrase (une hauteur se partage avec Y et le clavier), et donne leurs clics à `labo_clic`. Elle lit `beat_place`, `boucle_place`…, appelle les gestes (`beat_taper`, `boucle_toucher`, `boucle_lever`), et écrit YOURS dans `type_detail_ecrire()`. Un motif lancé d'un pad (`beat_taper`) compte comme lancé par START.
- **Les coups et les tranches sont ceux de ce qui est cuit** (`prise_cuite()` : une zone chacun, le premier à la dernière touche de sa zone), de quelque façon que le type ait coupé. Une boucle dure ses BARS ; une boucle d'avant les types, les temps de son tempo.
- **RECORD de SLICES** : la page écrit l'ordre YOURS elle-même, case par case, d'après `boucle_place` : c'est ce qu'on a entendu qui se garde.
- **RECORD de PADS** : `beat_taper` lance le motif du premier coup tapé, au premier pas ; la page n'appelle pas `phrase_lancer` (à 240, le coup tomberait au pas d'avant).
- **YOURS** : `phrase_enregistrer()` arme la prise ; tout ce que joue le clavier (`clavier_poser`…) s'y écrit, d'où que vienne la page. Elle est au son (« EDITED »), et la carte la garde avec une prise. Elle se rejoue comme elle a été jouée, sans LENGTH.
- **TRACK** : le son garde le nom du fichier du projet ; PROJECT n'est que son rang dans la liste d'aujourd'hui (`reglage_projets_poser` donne les noms à la case tant que la page les montre). `phrase_piste_ouvrir()` lit la carte : quand on choisit, et à START (le projet a pu être récrit depuis).
- **Le fondu de DRONE** (`phrase_gain`) est un gain sur tout ce que joue le synthé, avant les effets : une touche jouée pendant l'entrée de l'accord y passe aussi. Arrêté en plein fondu, il reste où il est tant que la relâche sonne.

## Le moteur (`moteur/moteur.h`)

Le Lab joue la piste 0 du synthé (`PISTE_LABO`), en un seul instrument, au processeur normal. **Les pages ne parlent pas au synthé** : elles écrivent le son en cours, qui appelle `labo_son` (tout un son) ou `labo_regler` (un réglage). Pour jouer : `labo_note_on(note, vélocité)`, `labo_note_off`, `labo_relacher`, `labo_silence`. `labo_muet(true)` fait taire le Lab (le micro ouvert, le rendu) : c'est à qui ouvre le micro ou lance le rendu de l'appeler.

Faire entendre un autre son sans toucher au son en cours (X tenu, l'écoute d'EXPORT) : `labo_son(&autre)`, puis `labo_son(son())`.

**`labo_son` ne claque pas** : si quelque chose sonne, il calcule d'avance 8 ms de l'ancien son, remet le synthé où il en était et passe au nouveau par un fondu (le même sur ce que garde l'écho). Les notes tenues prennent les voix du nouveau son (la pile, l'unisson, Poly ou Mono) sans repartir de leur attaque. Un `labo_sample` donné juste après `labo_son` est dans le fondu. Le prix : 8 blocs du synthé calculés d'un coup, et 35 Ko.

`labo_bloc` calcule un bloc (`BLOC` trames stéréo, 16 bits), dans cet ordre : la phrase (`phrase_bloc`), ce qui écarte le son pour ce bloc (le mouvement), `synthe_bloc`, ce qui passe sur le bloc (les effets), puis l'écoute et le niveau pour l'écran. Pour l'écran : `labo_niveau()` (la crête depuis la dernière lecture), `labo_ecoute(&fin)` (les 1024 dernières trames sorties, en anneau), `labo_voix()`.

**Les prises.** Ce que d'autres fichiers ajoutent au calcul est branché dans `moteur.c`, et nulle part ailleurs, d'après ce que leur fichier définit ; sans lui, le socle se compile et la prise ne fait rien :

| Prise | Fiche | Reconnue à | Ce que fait le moteur |
|---|---|---|---|
| STACK | L05 | `PILE_MAX` (`synthe.h`, sous `LABO`) | `synthe_pile` à chaque réglage de STACK |
| MOTION | L05 | `moteur/mouvement.h` | `mouvement_regler` (la boucle : EXPORT › LOOP), `mouvement_bloc` avant chaque bloc |
| CHORUS, SPACE, TONE | L03 | `moteur/effets.h` | `effets_regler`, `effets_boucle`, `effets_bloc` après chaque bloc, `effets_vider` quand le Lab se tait |
| Le lecteur de sample | L01 | `SAMPLE_ZONES_MAX` (`sample.h`) | `labo_sample(sample)` ; les oscillateurs reviennent pour une source d'oscillateurs |
| La prise cuite | L20 | `labo_cuire` (un pointeur, que pose `modele/prise_cuite.c`) | appelée quand un son à prise arrive et quand un réglage de REC change : à elle d'appeler `labo_sample` |
| La phrase | L16, T22 | `modele/phrase.c` | `phrase_bloc` avant chaque bloc ; `phrase_gain` (le fondu de DRONE) après le synthé, avant les effets |
| LEVEL Auto | L22 | | `labo_gain_auto(gain)` : le gain mesuré, sur 4096 ; le rendu l'appelle lui-même |
| GRAIN | E15 | `moteur/nuage.h` | `nuage_regler` à chaque réglage de GRAIN, `nuage_bloc` après le synthé et avant les effets, `nuage_vider` quand le Lab se tait et avant chaque note du rendu, `nuage_memoire` pour le rendu. Ce que `nuage.h` doit définir, au mot près, est écrit en tête de `moteur.c` (« Les prises ») |
| Les types | T00 | `moteur/jeu.h` | `jeu_<type>_note` avant `synthe_note_on`, `jeu_<type>_fin` avant `synthe_note_off`, `jeu_<type>_bloc` avant chaque bloc du direct, pour le type du son qu'on entend ; pas pendant un rendu |

Le micro (L04) n'a pas de prise : la page Record appelle `labo_muet` et, dans sa `tache`, `micro_avancer()`.

**Les voix** : le direct a une limite fixe, `labo_voix_direct(son)` : `VOIX_DIRECT` (15), moins ce que prennent les modules allumés (MOTION, CHORUS, TONE une chacun, SPACE trois : 9 avec tout ; de ce qui reste, la moitié pour une bande, TAPE ou LOOP en Speed, dont une voix coûte 8 % au lieu de 4, et les deux tiers pour une table, 6,5 % ; GRAIN, rien tant que son calcul n'est pas mesuré sur la DS), d'après la mesure de L00. Elle est posée avec le son ou l'interrupteur, avant la note. Le garde-fou du processeur (`labo_garde_fou`, chaque demi-seconde, de `ds/audio.c`) ôte encore des voix dessous et les rend, jamais au-delà ; ce que prend l'écran compte comme libre (le son passe avant chaque zone) : une page qui se redessine ralentit, sans amaigrir le son ; il ne juge pas la demi-seconde où la carte se lit. Un module de plus, ou un module qui coûte plus : sa ligne dans `VOIX_PRISES` (`moteur.c`). Le rendu les prend toutes (`synthe_limiter_voix(NB_VOIX_MAX)`).

**Le rendu** (`moteur/rendu_sample.h`, qui fait foi) : `rendu_commencer(&son)`, `rendu_avancer()` à chaque image tant que `rendu()->etat == RENDU_EN_COURS`, `rendu_annuler()`, `rendu_oublier()` ; `rendu()` dit la zone, la note, l'avancée, le temps qui reste, le poids ; `rendu_note_zone` et `rendu_derniere_zone` donnent les zones d'après LOW, HIGH et ZONES (de C1 à B4 en quatre : G1, G2, G3, G4).

- **Ce qui se rend** (`rendu_se_rend`) : un son poussé, et, sur une machine forte, une prise lue en nuage (MODE Grains). Faux pour un patch, une prise d'un trait que rien ne pousse (elle sort telle quelle), un son trop lourd (`rendu_poids`, pas `son_poids`, qui d'une prise dit le sien), X tenu, ou si la mémoire manque.
- **Un nuage** (E24) ne finit pas : une prise sans boucle, lue en nuage, donne quand même une boucle, refermée par `rendu_refermer`. La page CLOUD (`export_grain`) rend aussi ce que des outils font de la prise (SMEAR, WAVETABLE, VOICE GRAINS : `rendu_adopter`), avec le patch entier ; la prise ne change jamais. D'un son à plusieurs zones, les outils prennent la prise choisie, ou la dernière tranche entendue (`prise_zone`).
- **Fini** : `rendu_sample()` et `rendu_patch()` vont ensemble. Le patch est neutre ; il garde du son le volume, le pano, l'écho, la glisse, le jeu, la relâche et la vélocité, qui ne sont donc pas dans le sample. Le volume monte si les crêtes ne tenaient pas dans 16 bits. `rendu_couture()` : la boucle s'est refermée seule, par un fondu, ou il n'y en a pas.
- **Il ne vaut que pour le son rendu** : `rendu_de(&son)` le dit (le patch, la source et sa prise, REC, PUSH, EXPORT, la vélocité ; ni le nom, ni le reste de PLAY). Dès que le son en cours n'est plus celui-là (un réglage, un retour dans l'historique, un autre son), le socle l'oublie, à l'image même (`ui_tache`) : une page n'a pas à y penser.
- **Pas toujours de boucle** : un son qui s'éteint tout seul (AMP S à 0, une prise sans boucle) donne des zones à `boucle` 0, la tête prend toute la place ; une page qui dit « loops at 4.0 s » lit `zones[0].boucle`.
- **La boucle s'écarte d'un rien de LOOP** (3 % au plus ; pour une prise, de la moitié à un peu plus), pour que la note y tombe juste ; la tête prend la différence, et le poids reste celui de `son_poids`, à l'octet.
- **Avant de rendre** : `rendu_duree_s(&son)` (« ABOUT 10 S TO RENDER » : une estimation) et `rendu_lfo(&son)` (la vitesse du LFO dans la boucle, en millièmes : à dire hors de 950 à 1050). **Pendant** : `rendu_barres()`, l'onde de la zone en 120 traits.
- **LEVEL Auto** : à la fin, le rendu donne au direct le gain qu'il a mesuré (`labo_gain_auto`) ; `rendu_oublier()` le reprend. Le socle le fait dès que le son change ; une page, si le sample ne sert plus avant.
- **Pendant un rendu, le synthé est à lui** : `labo_son`, `labo_regler`, les notes et `labo_silence` ne font rien, et le direct reprend `son()` à la fin. Il a ses propres fonctions dans `moteur.h` (`labo_rendu_…`), que rien d'autre n'appelle.
- **Par tranches** : sur la DS, une tranche dure 20 ms ; sur le Mac, 240 blocs. Les trois premières ne calculent rien (le flux se vide du dernier son).

## La carte (`ds/carte.h`)

`modele/carte_sons.c` est la même sur la DS et sur le Mac ; seul le montage diffère (`ds/carte.c`, `essais/faux_carte.c` : `build/carte/`, absente avec `faux_carte(false)`).

- **Lister, rouvrir** : `carte_lister` lit les en-têtes de `takotakt/sons/`, triés par nom ; `carte_charger(fichier, &s)` prépare un `son_t` sans toucher au son en cours (la prise gardée, elle, est remplacée). Une page qui charge par-dessus des changements passe par `sound_perdre`, puis `rendu_oublier`, puis `son_charger`.
- **Enregistrer** : `carte_ecriture(&s)` dit ce qui partirait (un patch, la prise telle quelle, le sample d'un rendu fini, ou « à rendre ») ; `carte_enregistrer` l'écrit à côté puis le renomme. Un son de ce nom est remplacé : `carte_cible` le dit avant, pour demander, et `carte_enregistrer_dans` prend son fichier sans le chercher de nouveau (chercher ouvre chaque fichier de la carte).
- **La recette** : après celle du modèle, la carte ajoute d'où vient le son (FROM) et, pour un sample rendu, le patch d'origine (le fichier porte le patch neutre) : un sample rouvert se recalcule comme avant.
- **Le poids** : `carte_poids(s, &nappe)` dit, avant d'écrire, ce que TakoTakt DS chargera ; `carte_tempo`, le tempo du fichier.
- **Un rendu fini** ne s'écrit que s'il est celui du son (`rendu_de`) : retouché depuis, il est « à rendre », même au même poids.
- **Écrire fige l'écran**, et chercher si un nom est pris aussi (chaque fichier s'ouvre) : la page SAVE montre « Saving… » trois images avant (la ROM dessine un écran par image et l'envoie à la suivante). Le son, lui, se remplit entre deux blocs.
- **Lire aussi** : lister plus de `FICHIERS_VITE` (8) sons ou projets, relire un sample (une prise se vérifie en entier). Le mot d'abord : `attente_demander("Loading…", faire)` (`ui/attente.h`), et `faire` part trois images plus tard ; la page passe la main tant que `attente_en_cours()`. `carte_compter()` dit combien de fichiers il y aurait à ouvrir.
- **Lire des fichiers peut faire décrocher le son** : on liste à l'arrivée sur la page et après un geste qui change la liste, jamais à chaque image.
- **Les projets de TakoTakt DS** : `carte_projets`, `carte_projet`, en lecture seule.
- **Importer un WAV** (`modele/importer.h`, page `sound_import`, sous NEW) : les fichiers de `takotakt/import/`. Un fichier devient une prise mono à `prise_freq()`, traitée comme une prise au micro (silence, niveau, note, boucle), par étapes, une par image, le Lab muet. La DS ne prend que 16 364 Hz (tel quel) et 32 728 Hz (réduit de moitié), et les 8 premières secondes ; l'iPhone, toute fréquence, et 60 s. Une boucle qui ne garderait pas la moitié du fichier (la première note d'une phrase, d'un break accordé) ne s'allume pas (`prise_garder_entiere`) : tout le fichier joue, et LOOP y mène quand même. La coque dépose les fichiers d'un coup, entiers : la page relit le dossier toutes les demi-secondes.

**Le clavier** (`ui/clavier.h`) : `clavier_ouvrir(nom, &demande)` ; la page lui passe `dessiner`, `toucher` et `touches` tant que `clavier_ouvert()`. Ses boutons : CANCEL (B) et le plein (`valider`), qui n'a pas de cible tant que le nom est vide.

## L'écran du bas

```
  0 – 21     le rail : les pages du lieu (un mot chacune, la page ouverte soulignée ;
             dans PUSH, un point au-dessus d'un module allumé)
 23 – 161    la page (PAGE_Y à BARRE_Y − 1) : en général un graphe en haut
             (GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H : 8, 28, 240 × 68) et des cases en bas
162 – 191    la barre : les cinq lieux (SOUND, SYNTH, PUSH, PLAY, EXPORT), le bouton de lecture
```

Le socle dessine le rail, les cases et la barre, et tient les gestes communs, pour que toutes les pages les aient pareils :

| Geste | Ce qu'il fait |
|---|---|
| La croix | d'une case à l'autre ; le cadre blanc suit |
| A tenu + croix | règle la case : ← → ±1, ↑ ↓ ±10 (un seul geste jusqu'à A lâché) |
| A seul | sur une case à crans : le choix suivant ; sinon l'interrupteur de la page ; sinon son bouton plein |
| Le stylet sur une case | la donne à la croix ; sans glisser sur une case à crans : le choix suivant ; en glissant : la règle (à droite ou en haut : plus) |
| B | la page d'avant ; de nouveau B : celle d'où l'on vient. D'une sous-page (Record), la page du rail qui a son rang. Dans une question : non ; dans la carte : la referme |
| L, R | l'onglet d'avant, d'après, du rail, en rond ; SYNTH et PUSH n'ont qu'un rail à eux deux, la chaîne (OSC … AMP, STACK … TONE, GRAIN). Une sous-page compte pour son onglet. Un onglet qui a un tour : R passe d'abord par ses pages, L les remonte |
| L'onglet de la page, touché de nouveau | la page suivante de son tour, puis de nouveau la page du rail ; sans tour : `encore()` |
| Deux doigts (l'app iPhone) | le pincement, donné à la page (`pincer`) ; le doigt posé le premier ne règle plus rien |
| SELECT | la carte du son : toutes les pages, à un toucher (plus bas) |
| X tenu | le son de départ (`historique_ecouter_depart`), et le bandeau du haut |
| Y tenu | l'accord d'essai (`phrase_essai`) |
| START, le bouton de lecture | la phrase (`phrase_lancer`, `phrase_arreter`) |

Une page qui veut une touche pour elle la prend dans `touches` (voir plus bas) : le socle ne la voit plus.

**La carte du son** (`ui/plan.c`, planches Map-Open, Map-Hidden, Map-Back) prend la place du rail, de la page et de la barre. Ses rangées se lisent dans la table des pages (`pages_onglet`) : SOUND, la source de SYNTH (son premier onglet et son tour), le reste de sa chaîne, PUSH, PLAY et EXPORT. Y est toute page d'un rail ou d'un tour qui a un dessin et qui est là pour ce son ; ni les sous-pages sans mot (Record, From a project), ni l'accueil de PUSH. Une page qui s'inscrit y entre seule. Un trait blanc : la page où l'on est ; gris : celle où mène B (`page_retour`) ; un point : un module de PUSH allumé.

- Le stylet sur une case y va ; la croix, d'une case à l'autre, en rond dans une ligne ; A y va ; SELECT et R au lieu suivant, L à celui d'avant, la croix sur sa dernière page (SELECT, SELECT, A : le lieu suivant) ; B la referme.
- **La page reste ouverte dessous** : sa `tache` avance (le micro, l'écoute d'EXPORT), et elle voit encore X, Y, START et ce qui se lâche, rien d'autre. À l'ouverture, ce qu'elle tenait se lève : `toucher` reçoit `STYLET_LEVE` avec `dedans` faux, `pincer` de même. Une page qui change, une feuille qui s'ouvre ferment la carte.
- **TAKOTAKT DS**, dans le titre, n'est pas une page (`plan_autre`) : elle passe à l'autre ROM (`ui/tako.c`), là où `tako_ici()` est vrai (la DS ; pas l'iPhone, dont le titre reste celui d'avant). La croix y monte de SOUND, SELECT, L et R n'y passent pas. `tako_demander` : la ROM est-elle sur la carte, puis `sound_perdre`, puis le bandeau et huit images (`tako_tache`, au début de `ui_tache` : plus rien ne se touche). La ROM ne tient pas toujours à côté du son : il est alors lâché (`prises_rendre`), puis rouvert par `carte_reprise`, au retour ou si le départ échoue. Une mémoire qu'une page ou un type réserve et garde s'ajoute à ce qui se rend là.
- L'écran du haut lit la case que tient la croix : son mot, son lieu, et ce qu'on y fait, **`page_t.quoi`** (trois lignes de 24 caractères au plus ; les deux dernières plus courtes à côté d'un nom large : `navigation` les mesure).

**Ce que B retient** : les deux dernières pages d'un rail ou d'un tour. Une sous-page et l'accueil de PUSH n'en sont pas : B ne les rouvre pas. Une page qui n'est plus là pour ce son (OSC, une prise gardée) laisse sa place à celle de son rang. SAVE garde B pour le CANCEL de son clavier, GRAIN de PUSH pour son micro (sur une machine forte), et une page qui travaille (un rendu, une prise de TAKES) pour l'arrêter.

## Le kit (`ui/kit.h`)

Les huit gris (`K_NOIR`, `K_NUIT`, `K_FOND`, `K_FILET`, `K_MARQUE`, `K_SECOND`, `K_TEXTE`, `K_BLANC`), les six polices sous leur lettre des maquettes (`F_CAP` 'c', `F_PETITE` 'p', `F_TEXTE` 't', `F_FORTE` 'f', `F_TITRE` 'ti', `F_GRANDE` 'g'). Rien d'autre : ni couleur, ni police hors de là.

**Recopier une planche** : les mesures d'`outils/maquettes_labo.py` sont en pixels de la DS et se reprennent telles quelles. `t(x, y, 'c', SECOND, "…")` devient `k_texte(x, y, F_CAP, K_SECOND, "…")` : y est **le haut des capitales**, comme là-bas (`tc` : `k_texte_centre`, `td` : `k_texte_droite`). Attention : `P.tx(x, yb, …)` compte depuis la ligne de base ; le plus souvent il est écrit `P.tx(x, y + CAP['c'], …)`, soit `k_texte(x, y, …)`. `hl` : `k_filet` ; `P.rect` : `d_rect` ; `cadre` : `d_cadre` ; un trait en tirets : `k_tirets` ; un tracé : `d_ligne` de point en point. Dans un graphe (`P.dessin(8, 28, 240, 68, …)`), les points sont comptés depuis son coin : ajouter `GRAPHE_X` et `GRAPHE_Y`.

**Les éléments**, chacun avec sa zone et sa cible :

- `k_cases(ids, n, y0, focus)` : les cases (52 × 27 tous les 60 × 29, quatre par rangée, huit au plus), le cadre de la croix, la jauge, le tiret d'une case sans objet. **Le socle les dessine et les règle pour toute page qui donne sa liste** (`page_t.cases`) : une page n'a rien à faire pour ses cases.
- `k_jauge` : une jauge seule (pleine, autour du milieu, à crans).
- `k_poignee(id, x, y, plein)` dans la zone du graphe, et `k_poignee_cible(id, x, y)` à chaque passage : un carré de 7 qu'on attrape (9 et un cadre en pointillés tant que le stylet le tient) ; plein pour celui qu'on règle.
- `k_bouton(id, x, y, l, h, texte, style)` : `BOUTON_PLEIN` (un seul par écran : ce qui engage), `BOUTON_CONTOUR`, `BOUTON_POINTILLE` (impossible ici : pas de cible).
- `k_inter(id, x, y, allumé)` : l'interrupteur d'un module de PUSH (28 × 22, à 220, 27).
- `k_ligne(id, x, y, l, h, gauche, sous, droite, marque, focus)` : une ligne de liste ; `MARQUE_PLEINE` (un sample, ou ce qui est chargé), `MARQUE_CREUSE` (un patch).
- `k_onglet(id, x, y, l, h, texte, choisi)` : un choix au-dessus de la page (les familles, les phrases, AMP | FILTER).
- La feuille (`feuille_ouvrir`, `pages.h`) : une question, trois lignes, deux boutons ; elle prend la place de la page jusqu'à la réponse (au stylet, A : oui, B : non), puis appelle `reponse(oui)`.

**Les cibles.** Tout ce qui se touche est une cible (`k_cible(genre, id, x, y, l, h)` ; les éléments du kit déclarent la leur). Elle fait au moins 24 × 22 : le kit l'agrandit autour d'un dessin plus petit (un bouton de 18 de haut), sans sortir de la page. Deux cibles ne se recouvrent pas, sauf les carrés d'un graphe (le plus proche du stylet gagne) et une `CIBLE_SURFACE` (une surface où le stylet glisse, sous ce qu'elle porte). Les genres : `CIBLE_BOUTON`, `CIBLE_INTER`, `CIBLE_LIGNE`, `CIBLE_ONGLET`, `CIBLE_POIGNEE`, `CIBLE_TOUCHE`, `CIBLE_SURFACE` ; `CIBLE_RAIL`, `CIBLE_LIEU`, `CIBLE_LECTURE` et `CIBLE_CASE` sont au socle. Les cibles se déclarent **à chaque passage de dessin**, redessiné ou non.

**Les zones.** Un élément ne se redessine que si sa signature a changé : `if (k_zone(K_CLE(n), signature)) { k_effacer(x, y, l, h); … }`. `n` est un numéro propre à la page ou à la vue (ceux des éléments du kit et du socle sont ailleurs) ; la signature se fait avec `sig(h, v)` et `sig_texte(h, t)` de `dessin.h`, de nombres seulement : un texte ne se fabrique (sprintf) que pour redessiner. Le fond est noir partout : un élément efface son rectangle puis se dessine, et ne dessine rien hors de lui. `dessin.c` garde 192 zones par écran : au-delà, celles de trop se redessinent à chaque image.

## Remplir une page

Un fichier `ui/pages/<page>.c`, posé par le socle avec sa signature (`page_t`, `pages.h`) et inscrit par `PAGE()`. Ce qu'il porte déjà et qui ne change pas : son nom, son lieu, son rang dans le rail et son mot, la source pour laquelle elle y est (`POUR_OSC` et `POUR_PRISE` : OSC et REC se partagent le premier rang de SYNTH), son module dans la chaîne, sa vue du haut, ce qu'on y fait (`quoi`, pour la carte du son), la liste de ses cases. Une sous-page (`rail` nul : Record, From a project) s'ouvre par `page_ouvrir("record")` sous le mot de la page du rail qui a son rang ; B en revient. `push_accueil` est hors du rail (`RANG_AUCUN`).

**Le tour d'un onglet** (`page_t.tour` : 1, 2, 3…) : une sous-page que le socle ouvre lui-même, sans que la page du rail ait à lui faire une place. L'onglet de son rang touché de nouveau, ou R, mène de la page du rail à la première du tour, puis à la suivante, puis revient ; L remonte. Elle a sa case dans la carte du son, et B en revient comme d'une autre page. Son mot (`rail`) remplace celui de l'onglet tant qu'elle est ouverte, et des traits sous le mot comptent les pages du tour, celui d'ici en blanc. **Une page du tour qui n'a pas de dessin (`dessiner` nul) n'est d'aucun tour** : rien ne la montre, seul `page_ouvrir` l'ouvre. C'est ainsi que le sampler a posé ses pages vides : `synth_rec_grain` (GRAIN), `synth_rec_outils` (TOOLS), `synth_rec_tranches` (SLICE) et `synth_rec_prises` (TAKES) dans le tour de REC, `sound_import` (IMPORT) dans celui de NEW, `export_grain` (CLOUD) dans celui de SAMPLE. Remplir l'une d'elles, c'est lui donner un dessin : elle entre dans le tour, sans rien changer d'autre. `push_grain`, elle, est dans le rail de PUSH (le sixième mot), posée avec ses cases et son interrupteur.

Ce que la fiche écrit, tout facultatif :

- `ouvrir()`, `fermer()` : la page arrive, s'en va. `encore()` : son onglet touché alors qu'elle est là.
- `page_focus_lever()` dans `ouvrir` : pas de cadre à l'arrivée (Record, où A enregistre) ; la croix le repose.
- `tache()` : à chaque image, avant le dessin. **Tout ce qui avance est ici** (un compteur, une animation, le micro, le rendu), jamais dans `dessiner`.
- `dessiner()` : son dessin entre `PAGE_Y` et `BARRE_Y − 1` (le socle l'y découpe), par zones et par les éléments du kit. Appelée à chaque passage, et deux fois de suite par l'essai : elle ne change aucun état.
- `toucher(const stylet_t *s)` : le stylet sur une cible qui n'est pas au socle, ou dans le vide de la page. `s->phase` (`STYLET_POSE`, `STYLET_GLISSE`, `STYLET_LEVE`), `s->genre` et `s->id` (la cible prise au posé, qui le reste jusqu'au levé), `s->x`, `s->y`, `s->x0`, `s->y0`, `s->dedans`. Un bouton : `if (k_appui(s, CIBLE_BOUTON, MON_BOUTON)) …` (levé là où il s'était posé ; A seul fait le même appui sur l'interrupteur ou sur le bouton plein). Une poignée : régler à chaque `STYLET_POSE` et `STYLET_GLISSE` (envoyé à chaque image tant que le stylet est posé, qu'il ait bougé ou non) d'après `s->x`, `s->y` ; le geste est déjà ouvert, et se ferme tout seul au levé. Si la page change ou si une feuille s'ouvre pendant le contact, la page n'en reçoit plus rien.
- `touches(appuyées, tenues, lâchées)` : avant le socle ; rend le masque des touches qu'elle prend (`KEY_…`). « appuyées » compte la répétition de la croix. Une page de liste y prend la croix et A ; les autres n'en ont pas besoin.
- `pincer(const pince_t *p)` : deux doigts sur l'écran du bas, que seule la coque de l'app iPhone sait dire (`pince_lire`, `ds/coque.h` ; sur la DS, jamais ; dans un essai, `faux_pince(tenu, x, y, echelle)` de `faux_pince.h`). `p->phase` comme le stylet (posés, glissés à chaque image, levés), `p->x`, `p->y` leur milieu, `p->x0`, `p->y0` où il était à la pose, `p->echelle` leur écart sur 256 (256 à la pose). Le socle ouvre un geste à la pose et le ferme au levé ; le stylet posé avant le second doigt ne sert plus. Si la page change ou si une feuille s'ouvre entre-temps, elle n'en reçoit plus rien.

L'exemple le plus court est une page de PUSH posée par le socle (`ui/pages/push_stack.c`) : ses cases, son interrupteur dessiné par `k_inter`, basculé dans `toucher` par `k_appui`.

Le dessin d'un graphe tient en une ou deux zones : la courbe (signature : les réglages qui la font, et `k_tenu(CIBLE_POIGNEE, id)` pour chaque carré), et ce qui bouge sans cesse à part (une tête de lecture). Les carrés se dessinent dans la zone, leurs cibles se déclarent hors du `if` :

```c
static void dessiner(void)
{
    int x = GRAPHE_X + place(son_valeur(P_COUPURE)), y = GRAPHE_Y + …;
    uint32_t g = sig(sig(sig(1, son_valeur(P_COUPURE)), son_valeur(P_RESO)), k_tenu(CIBLE_POIGNEE, 0));
    if (k_zone(K_CLE(1), g))
    {
        k_effacer(GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H);
        …                               // la courbe
        k_poignee(0, x, y, true);
    }
    k_poignee_cible(0, x, y);
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_POIGNEE && s->id == 0 && s->phase != STYLET_LEVE)
    {
        son_regler(P_COUPURE, valeur(s->x - GRAPHE_X));
        son_regler(P_RESO, …);
    }
}
```

Ce qu'une page ne fait pas : écrire un réglage autrement que par `son_regler`, parler au synthé, dessiner hors de sa place, garder une couleur en dur, tenir un compteur dans `dessiner`, changer `pages.c`, `kit.c`, `haut.c` ou la table. Ce qui manque au socle se dit dans le dernier message de la fiche.

## L'écran du haut (`ui/haut.c`)

```
  0 – 17     le nom du son (« EDITED » s'il a changé), sa forme et son poids
 19 – 125    la vue
127 – 175    le réglage tenu, écrit en grand, ou le bandeau de X
177 – 191    la chaîne (six carrés et six) et le niveau
```

Il ne se touche pas, et le socle le tient presque seul. **Le réglage en grand est la case que tient la croix** : son titre, sa valeur, son unité, son aide, sa barre ; pendant que le stylet règle, « Was 552 Hz. / Lift the stylus: / it stays. ». Une page sans case, ou qui a mieux à dire, appelle `haut_dire(nom, valeur, unité, note1, note2, note3, pour_mille)` (les textes sont recopiés ; −1 : pas de barre) : cela reste jusqu'à `haut_taire()` ou à la page suivante. `haut_bandeau(ligne1, ligne2)` est le bandeau blanc de X (le socle le pose ; EXPORT s'en sert pour son écoute). La valeur passe de la police de 24 à celle de 16 au-delà de 9 caractères. L'aide vient de la table ; ce qu'elle dit de ce son-ci (« 3 notes: 15 voices. », « One turn every 3 seconds. ») est dans `aide_du_son`.

**La première ligne** dit le son en cours ; une page qui en montre un autre (la prise pas encore gardée : « Take 1 · SAMPLE 59 K ») le dit par `haut_nommer`, jusqu'à la page suivante. **La jauge** montre ce qui sort du Lab, ou le micro quand il est ouvert.

**La vue** : chaque page nomme la sienne (`page_t.vue`) ; une page qui en change en route appelle `haut_vue("zones")`. Une vue qui n'est pas encore là laisse la place vide.

## Remplir une vue

Un fichier `ui/vues/<vue>.c`, posé avec sa signature (`vue_t`) et inscrit par `VUE()`. Sa place : `VUE_X`, `VUE_Y`, `VUE_L`, `VUE_H` (8, 19, 240 × 107) ; son titre et sa précision à droite par `vue_titre("SPECTRUM", "20 HZ – 20 K")` ; son dessin dessous (`VUE_DESSIN_Y`, `VUE_DESSIN_H` : 34, 88). `ouvrir()`, `tache()` (à chaque image : ce qu'elle mesure du son, par `labo_ecoute`, `labo_niveau`, `son()`), `dessiner()` (par zones ; le socle a vidé sa place à son arrivée et l'y découpe).

Une vue redessine peu : plusieurs zones étroites (des bandes de colonnes) dont la signature est ce qu'elles montrent, plutôt qu'une grande ; ce qu'elle mesure se calcule dans `tache`, et pas plus souvent qu'il ne faut.

### Les vues, et ce que les pages leur disent

Les vues lisent le son seules ; une page n'a qu'à nommer la sienne. Cinq attendent quelque chose d'une page :

- **`prise`** (`ui/vues/prise.h`) : le micro ouvert, elle lit la capture. Fermé, qui tient la prise la lui donne : `vue_prise_montrer(pcm, nb, p)` (à rappeler quand les échantillons changent ; rien n'est recopié ; `NULL` : plus de prise), et `vue_prise_tete(trame)` à chaque image pour la tête de lecture. Sur la page `record` elle montre ce que garde `p` ; ailleurs, START, END, LOOP et LOOP AT du son, et, sous l'onde, la part que REC montre de près (`vue_prise_fenetre(de, a)`).
- **`decoupe`** (`ui/vues/decoupe.h`) : la prise d'un KIT et ses coups ; PADS dit lequel est en blanc (`vue_decoupe_choisir`). `grille` (BEAT), `coup` (KIT) et `note` (NOTE, plusieurs prises) lisent le son seules.
- **`loop_coups`** (`ui/vues/loop_coups.h`) : la prise d'une LOOP et ses tranches ; LOOP et SLICES de PLAY les relèvent (`loop_coupes_tache`) et disent son titre.
- **`coupes`** (`ui/vues/coupes.h`) : une prise en traits et ce qui la coupe, les coups numérotés ou les mesures d'une boucle. Elle ne lit rien : la page la remplit dans sa tache (`vue_coupes_neuve`, ses champs, `vue_coupes_place`, `vue_coupes_mesures`), quinze fois par seconde au plus.
- **`portrait`** (`ui/vues/portrait.h`) : elle décrit le son en cours ; une page qui montre autre chose (un fichier de la carte : « PADS · CARD », FORM, FROM, SAVED) le dit par `portrait_dire(titre, noms, valeurs)`, qui tient tant que la page est à l'écran.

Quand rien ne joue : `onde` montre en gris le son au repos, calculé d'après ses réglages, et `niveau` son enveloppe, avec la queue de SPACE s'il est allumé. Ce que les vues partagent (l'écoute plus longue que l'anneau du moteur, la note la plus grave, le LFO, le tracé par bandes) est dans `ui/vues/mesure.h`, avec ce que coûte chacune : c'est le seul endroit des vues qui lit l'état du synthé, sans jamais l'écrire. `labo/essais/vues.c` met chacune devant un signal connu ; `./vues cout` compte ce qu'elles redessinent.

## Le dessin et le son

Tranché : **le dessin se fait par zones et signatures, avec `dessin.c` de TakoTakt DS tel quel**, comme `ui.c`. La ROM dessine un écran par image (le haut, puis le bas : 30 images par seconde chacun). Avant chaque zone redessinée, `zone()` appelle `dessin_pause`, que `main.c` branche sur le remplissage du son (au plus toutes les 2 ms). Le son ne peut donc manquer que le temps d'**une** zone : c'est elle qui doit rester courte.

- Une zone : au plus un tiers d'écran de traits, ou quelques lignes de texte. Un graphe de 240 × 68 est une zone ; une vue de 240 × 88 pleine de traits se coupe en bandes.
- Dans un dessin long (une boucle de 240 colonnes avec un calcul par colonne), `k_souffler()` toutes les quelques dizaines de colonnes : il remplit le son.
- Une courbe se calcule sans division de 64 bits par point (une centaine de microsecondes chacune sur la DS) : `tone_courbe`, `exp2_q16`, `log2_q8` (`vues/mesure.h`), `mouvement_tracer`. Dans l'écran du haut, un réglage qu'on tire ne redessine que sa valeur et sa barre. `make -C labo CHARGE=1` dit, page par page, les microsecondes de chaque part.
- Aucun calcul lourd dans `dessiner` : une transformée, une mesure, se font dans `tache`, par tranches.
- Une page changée, ou d'autres éléments qu'au passage d'avant : tout l'écran se redessine (`zones_oublier`), zone par zone, le son rempli entre deux.

Ce que l'essai d'interface garde, à chaque image : chaque écran égal au pixel près à un dessin complet, la mémoire vidéo à jour. Ce qu'il ne mesure pas : le temps. La charge réelle se lit sur la console ou dans melonDS (`make -C labo CHARGE=1`).

## Les essais

`make -C labo/essais` compile chaque `<nom>.c` du dossier qui a un `main` et les passe tous. Un programme est lié à ce qui s'inscrit tout seul (les pages, les vues, les essais de pages) et à une archive d'où l'éditeur de liens ne prend que ce qui sert : le modèle, le moteur, l'interface, le cœur de TakoTakt DS, `dessin.c`, `images.c`, la fausse DS (`essais/faux_ds.c`, `png.c`) et tout `<nom>.c` du dossier sans `main` (le banc, les faux). Options : `-O1 -g`, AddressSanitizer et UBSan, `-DESSAI_HOTE -DLABO -DSAMPLES -DNB_VOIX_MAX=32`. `labo/source/ds/` n'est compilé que pour la DS : un fichier qu'on y pose a son faux, `labo/essais/faux_<nom>.c`, qui définit les mêmes fonctions. (La fausse DS de TakoTakt DS prend déjà `faux_carte`, `faux_entrees`, `faux_temps`, `faux_vram` et les `stockage_…`, `reseau_…`, `ensemble_…` : ne pas reprendre ces noms.)

**Le banc** (`banc.h`) : `VERIFIER(condition, "message", …)`, `banc_titre`, `banc_bilan` (ce que `main` rend) ; `banc_demarrer()` (tout repart : « Pad chaud », SOUND › LIBRARY) ; `banc_image`, `banc_attendre`, `banc_touche`, `banc_tenir`, `banc_stylet`, `banc_glisser`, `banc_poser`, `banc_lever` ; `banc_toucher(CIBLE_BOUTON, id)` (une cible par son genre et son id), `banc_presente` ; `banc_ouvrir("synth_filter")` ; `banc_prise(210)` (une prise de 2,1 s gardée comme source) ; `banc_capture("Synth-Filter")`. À chaque image, il vérifie : chaque écran égal à un dessin complet, la mémoire vidéo à jour, aucune cible sous 24 × 22, hors de l'écran ou sur une autre.

**Essayer une page** : `labo/essais/pages/<page>.c`, posé par le socle (la page s'ouvre, sa première planche est capturée) et inscrit par `ESSAI_PAGE()` ; `interface` les passe tous après les siens. La fiche y ajoute un essai par geste (au stylet **et** aux touches) et une capture par planche, au nom de la planche (`banc_capture("Synth-Filter-Held")`), puis regarde chaque capture contre sa photo (`labo/maquettes/<Planche>.png`) : les places, les tailles, les textes, pas les pixels. Un essai nouveau se vérifie en cassant ce qu'il garde.

Les captures du socle finissent par `-socle` (`Synth-Filter-socle.png`…) pour ne pas prendre le nom d'une planche.

**Ce que l'Atelier demande au Lab** (`essais/atelier.c`) : TakoTakt Atelier, sur le Mac, compile `source/modele/` et `source/moteur/` dans un programme à part, et refait sans écran IMPORT, le choix du type, MAKE et SAVE (`mac/moteur/src/outils/lab_geste.c`). L'essai fait ces gestes au stylet et compare les deux `.son`, octet pour octet : un geste changé là se reporte dans `lab_geste.c`.

## Ce qui a été tranché, et qui peut se rediscuter

- **LOOP de REC a trois choix** (la planche montre trois crans, « On » au milieu) : Off, On, Ping (aller et retour, cuit : le lecteur ne sait lire que vers l'avant ; XFADE n'y fait rien).
- **LOOP et END** : une prise dont la note est trouvée part en boucle, END au bout de la boucle proposée ; sans note, LOOP part à Off, et l'allumer y mène END (l'éteindre le ramène), dans le même geste. START et END poussent LOOP AT devant eux.
- **REVERSE** : les places restent celles de la prise dessinée ; on lit de END à START, et la boucle va de LOOP AT à START.
- **LOOP AT** se cale tout seul à 10 ms près, là où la boucle se referme en phase : la case garde la valeur posée.
- **LEVEL de TONE** : Auto, « As is ». **TYPE de SPACE** : Room, Hall, Plate, Cloud (les noms de L03).
- **La note rendue d'une zone** est juste au-dessus de son milieu (de C1 à B1 : G1, comme la planche).
- **UNISON à une voix** se lit « 1 voice ». **16,7 kHz** se lit « 17 kHz » dans la case (la loi du synthé arrondit), l'aide dit « 26 Hz to 16.7 kHz ».
- **L'écho** du synthé suit TEMPO : trois doubles croches, le retour et le niveau d'un projet neuf.
- **« ≈ » devant un poids** (planches) : les polices ne l'ont pas, et il n'a pas lieu d'être : le poids écrit avant le rendu est celui du sample, à l'octet.
- **Les réglages du micro** (LENGTH, START, GAIN) sont dans la table, pas dans la recette.
- **A seul** suit l'ordre de la planche « Les touches » : sur une case à crans, c'est le choix suivant, même si la page a un interrupteur (il faut alors une case à course sous la croix, ou le stylet).
- **GRAIN est au bout de la chaîne** (E02), après TONE, bien que le moteur le calcule avant CHORUS et SPACE : les cinq modules d'avant gardent leur rang (0 à 4), GRAIN est le 5. Le rail de PUSH a six mots, tous les 40 ; l'accueil de PUSH, six boutons ; EXPORT › FORM serre ses pastilles tous les 40 quand les six sont allumés.
- **Les sous-pages du sampler s'ouvrent par le tour de leur onglet** (E02) : REC, NEW et la page SAMPLE d'EXPORT sont pleines, et rien ne devait y changer. Une ligne IMPORT dans NEW, ou un bouton dans REC, demanderait de refaire ces pages.
- **La prise suit la machine** (E14) : 16 364 Hz et 8 s sur la DS, 32 728 Hz et 60 s sur une machine forte. Tout la demande à `prise_freq()`, `prise_secondes_max()`, `prise_avant()` et `prise_trames_max()` (`modele/prise.h`), et à `prise_gardee_max()` et `prise_gardee_min()` pour celle qu'on garde ; `PRISE_…` et `GARDEE_…` ne sont plus que la taille des tampons de la DS. L'analyse compte en temps, et cherche la note à 16 kHz des deux côtés : la même voix a la même note, les mêmes bords, la même boucle. `micro_ecouter(pcm, max)` (`ds/micro.h`) lit ce que le micro entend sans rien capturer.
- **La prise gardée est toujours à `prise_freq()`** : un fichier fait à l'autre fréquence en change en entrant (`prise_a_lire`, `prise_lue`). Ses tampons sont fixes sur la DS, réservés à la taille de chaque prise sur une machine forte : son adresse change, ne pas la garder.
- **Son fichier** : « PRIS » pour une prise à 16 kHz de 8 s au plus (celles de la DS, et une telle prise rouverte sur l'iPhone que rien n'a retouchée : à l'octet), « PR01 » sinon. Une prise de l'iPhone de 8 s au plus s'ouvre sur la DS, réduite à 16 kHz ; plus longue, la DS la refuse et CARD le dit (`carte_trop_longue`).
- **Un outil qui récrit la prise** passe par `prise_remplacer(pcm, nb)` ; il pose le tempo d'une boucle par `prise_tempo_poser` (« TEMP » dans le fichier ; une prise neuve l'oublie). C'est la seule façon de changer la prise au milieu d'un historique : l'historique n'en sait rien, à l'outil de l'y noter.
- **Plusieurs prises dans un son** (E23, `modele/prise_cuite.h`, qui fait foi) : seize au plus. `son_t` ne dit que celle qu'on règle, la prise gardée ; les autres dorment dans `prise_cuite.c`, chacune avec ses réglages de REC, son tempo, ses coupes et ce qui en est cuit. Le sample a une zone par prise : autour de sa note (LAYOUT Pitch), ou une par touche à partir de C3, telle quelle (Kit). En Pitch, deux zones voisines se partagent le clavier à mi-chemin de leurs notes ; des prises de la même note, ou presque, gardent chacune au moins une touche (`partager_clavier`), autant en dessous qu'au-dessus : trois A3 jouent jusqu'à G#3, sur A3, et à partir de A#3. Le format `.son` refuse une zone sans touche. `prise_vue_t.note` dit la touche où chacune s'entend. `prises_ajouter`, `prises_choisir` et `prises_oter` chargent le son et font repartir l'historique, qui ne sait pas changer de prise ; ce qui n'était pas enregistré reste à perdre (`son_changer_de_prise`). `prise_garder`, `prise_posee` et `prise_lue` font un son neuf, à une prise. RECORD de TAKES n'arme le micro qu'une fois posé (`capture_prete`, une demi-seconde) : avant, un premier coup se perdrait.
- **Les tranches** (E23) : la prise qu'on règle, coupée à ses attaques ou en parts égales, une zone par tranche à partir de ROOT, telle quelle et sans boucle ; les autres prises se taisent alors. Une coupe posée au stylet n'est pas un réglage : elle vaut pour les SLICES et COUNT où elle a été posée, l'historique ne la défait pas (BACK TO AUTO CUTS le fait), et `son_alterer` dit au son qu'il a changé.
- **Leur fichier** : dès qu'il y a plusieurs prises ou une coupe retouchée, la recette passe en version 3 (la 2, puis le détail des prises : `detail_prises_t`, `son_recette_ecrire_prises`) et chaque prise a son « PR01 » à « PR16 ». Sinon rien ne change, à l'octet. TakoTakt DS n'en lit que le sample cuit.
- **Un son rendu l'est par les zones d'EXPORT**, pas par ses tranches ni ses touches : SLICE et TAKES le disent (« PUSH ON: EXPORT SETS THE KEYS » ; en nuage, « A RENDER LOSES THESE KEYS »). Enregistré sans être rendu, un nuage garde ses tranches : TakoTakt DS le joue en nuage sur l'iPhone, d'un trait sur la DS.
- **PITCH de TOOLS** fait sonner la prise plus haut à la même touche : ROOT ne suit pas. STRETCH déplace START, END, LOOP AT et le tempo avec la longueur ; FIT TO TEMPO ne garde que la boucle, sur des mesures entières du tempo de PLAY ; CLEAN ne bouge rien.
- **GRAIN de PUSH** (E15) ne se calcule que sur une machine forte : sur la DS le son sort sec, la page le dit, et un rendu fait sur la DS le perd. B, sur sa page, ouvre et ferme le micro, comme MIC ; sans casque, MIX s'arrête à 25. FOLLOW (REC › GRAIN) ne fait rien dans le Lab : il est pour TakoTakt DS.
- **Un rendu n'est pas dans la recette** : un son rouvert a sa prise et ses réglages, pas le SMEAR ni la table qu'on en avait faits ; le second son de CLOUD n'est dans aucun fichier.
- **CARD rangée** (E26) : les favoris d'abord, le tri par nom ou par date (gardé jusqu'à ce qu'on quitte le Lab), la recherche dans le nom et l'étiquette. L'étoile et l'étiquette sont au fichier (« ETIQ »), pas au son : `carte_marquer` ; les écrire, ou renommer, rend le son le plus récent.

- **L'historique** (L15) : toucher une ligne rend le son d'**avant** ce geste (« Before cutoff », la planche) ; le point plein marque où l'on est ; une ligne dit le réglage qui a le plus bougé, les autres à sa suite (« RESO 20 > 70, CUTOFF »). « 3 changes » compte des gestes dans HISTORY, des réglages différents dans la question. Au départ avec des gestes encore devant soi, charger ne pose pas de question : le son est celui qu'on a chargé.
- **Le rendu** (L22) : les oscillateurs de la DS, pas le calcul fin du processeur au maximum, pour que le sample soit le son qu'on a réglé ; la note se rend à la vélocité de PLAY ; la vélocité reste au patch, sinon toutes les notes d'un sample sortiraient à la même force ; le LFO part de son milieu à chaque note ; un sample mono est la moyenne des deux côtés ; à 16 kHz, les aigus que la lecture émousse sont relevés d'avance.

- **SELECT ouvre la carte** (T05) au lieu de passer au lieu suivant, et **B revient partout**, d'une page du tour aussi (avant : à la page du rail).

## Les écarts aux planches

Chaque planche a été mise à côté de sa capture (L24). Ce qui diffère encore, et pourquoi :

- **Les notes** : la planche écrit « A3 · 220 HZ », l'écran « A2 · 220 HZ ». Dans tout le projet, MIDI 60 = C3 : 220 Hz est le La 2.
- **Les valeurs entre deux crans** : la coupure saute de 747 à 788 Hz (780 sur la planche), MID AT de 784 à 819 Hz (800), l'attaque du filtre vaut 476 ms (475).
- **Les poids** se coupent au millier : 392 K et non 393. Le budget d'un projet est passé à 2 048 K : SAVED dit « 1 393 K left », pas 370. Le nom a 23 caractères : « 17 LEFT », pas 18.
- **Le temps d'un rendu** : 23 à 27 s estimées, pas 10.
- **« LFO –24 % TO CLOSE THE LOOP »** sous le clavier de SAMPLE : aucune planche ne le montre ; c'est ce que la boucle fait au son, il faut le dire avant.
- **TONE** : la poignée HIGH est à 6,3 kHz (à 11, son carré passerait sous l'interrupteur), et le graphe a 2,75 pixels par décibel (à 3,4, ±12 dB n'y tiendraient pas).
- **MOTION** : la courbe suit la racine de DEPTH, comme la vue du haut : 14 pixels à 30, pas 20.
- **CARD** (Sound-Card) : quatre lignes de 22 et non 24, une étoile devant chacune, SEARCH et le tri en haut, TAG en bas ; le nombre de sons et leur poids à la place de « ON THE CARD ».
- **Les pages du sampler** (GRAIN, TOOLS, SLICE, TAKES dans REC ; IMPORT dans NEW ; CLOUD dans SAMPLE ; GRAIN dans PUSH) n'ont pas de planche.
- **REC au pincement** (l'iPhone, aucune planche) : deux doigts agrandissent l'onde autour d'eux, jusqu'à une trame par pixel, et la déplacent. START, END et LOOP AT restent au centième de seconde (le pas de la table) : de près, un carré avance d'un pas tous les 16 pixels et reste sous le stylet, c'est l'onde qui passe dessous ; une marque sous l'onde à chaque centième. À la trame près, il faudrait un décalage de plus dans la recette, lu par la cuisson.
- **La carte du son** : EXPORT a quatre mots depuis CLOUD, la planche trois ; à 44 pixels la case, ils n'y tiennent plus : PLAY et EXPORT se partagent alors la ligne, chaque mot à sa largeur. « You are here… » se lit à l'arrivée, « B goes back to… » quand la croix revient sur la page (les planches montrent les deux sans dire quand) ; à côté d'un nom large, les deux dernières lignes sont plus courtes. La case TAKOTAKT DS a suivi les planches (26 décembre) : elles la montrent, telle que la DS.
- **PHRASE** (T22) : une prise a les onglets des planches Note-Phrase-… et Cloud-Phrase ; des oscillateurs gardent les cinq de Play-Phrase, parce que la carte ne garde YOURS et TRACK qu'avec une prise. DRONE Minor 9 a sa neuvième (cinq notes, quatre sur la planche). La case PROJECT a une jauge pleine (à crans, soixante projets n'y tiendraient pas) ; OCTAVE garde ses cinq crans et se lit « 0 » dans TRACK ; la piste se dit « Bass », pas « Basse ». Sur KEYS, un bouton RECORD de plus quand la phrase est YOURS.
- **KEYS** : les touches blanches sont en `K_SECOND` ; la planche prend un gris de plus, qui n'est pas des huit du kit.
- **Le clavier des noms** : ses rangées ont 22 pixels, la cible la plus petite permise ; elles tombent à un ou deux pixels de celles de la planche.
- **CLOUD, PAD, TALK** : les poids sont ceux de l'iPhone, à 32 kHz (521 K là où la planche, à 16, dit 224 K). PRESET porte les noms du cœur (Freeze, Rain, Swarm, Pad, Stutter), pas le « Mist » de la planche. Pendant MAKE, EXPORT dit « MAKING THE PAD » à la place du poids.
- **WAVE, PLUCK, TAPE** : la première ligne dit le poids de la corde (324 K), là où la planche Pluck-Page dit celui du coup (12 K) et Export-Pluck celui de la corde : c'est elle qui part. EXPORT dit « 4 ZONES OF 2.4 S », la durée que règle DECAY ; les zones graves sonnent plus longtemps. TAPE compte de START à END (79 K, pas les 86 de la prise entière). Pendant qu'une corde se calcule, EXPORT dit « THE STRING IS TUNING » à la place des zones et du poids. PLAY › TAPE allume chaque bouton actif : plusieurs peuvent être pleins.
- **Un mot n'a pas de barre** sous la lecture (On, Wood, Env), un nombre au choix en a une (ZONES) : les planches le font partout.
- **La jauge et les vues** dépendent de ce qui joue : vides au repos, là où la planche montre un exemple.
