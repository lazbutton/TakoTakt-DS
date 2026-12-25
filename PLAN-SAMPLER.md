# Plan : le sampler

Le sampler de TakoTakt, c'est le Lab (prendre un son, le façonner, le rendre) et TakoTakt DS (le jouer). Ce plan lui donne ce que tu as coché le 25 décembre dans « Sampler TakoTakt, les choix » : **48 choix**, dont 25 pour le grain (le sampler granulaire). Tes deux règles : **l'iPhone d'abord, la DS lit ce qu'elle peut** ; **des lots publiés**, que tu essaies entre deux.

Il le construit le plus vite possible : **26 fiches en quatre vagues de huit sessions** (cinq que le pilote lance, trois que tu démarres d'un clic sur leur carte : l'app ne fait pas travailler plus de cinq sessions à la fois sans toi). Chaque fiche est une session Claude Code : son worktree part de la branche `sampler`, elle committe sur sa branche, le pilote vérifie, fusionne dans `sampler` et lance la suite. Les fiches **E00 à E39** sont à ce plan.

## Où on en est (25 décembre 2026, 16 h 50)

- **Le plan est fini : ses vingt-six fiches sont dans `sampler`.** Les deux passes d'ensemble (E30, E31) ont lié et exécuté pour la première fois les dix fiches fusionnées sans essai, corrigé ce qui n'allait pas, dans le code comme dans les essais, mesuré la DS dans melonDS et regardé l'app au simulateur : « Ce que les deux passes ont fait, et ce qui reste ». Du second commit d'E27 (iCloud, `1b958a2` sur `claude/sampler-e27-coque-suite-32a6d6`), rien n'est fusionné : il attend que tu aies allumé la capacité dans ton compte Apple, et ton mot.
- **La passe entière du pilote, les deux passes réunies** (16 h, `aa50b350` ; depuis, seuls des commentaires, la documentation et le déroulé de charge du Lab ont changé, et les deux ROM sortent identiques au bit près) : `make` et `make -C labo` sans avertissement ; tout `essais/` à 0 échec (`essais` 50 354, `carte` 92, `interface` 24 914, `liste` 13 682 listes sans écart, `interface_32` 23 045, `liste_32` 9 343 listes sans écart, `trois_ds`, `sample`, `sample_32`, `fichier_son`, `samples_projet`, `pile`, `grain`, `wav`, et au temps réel `iphone` et `deux_jeux`) ; les vingt programmes de `labo/essais` à 0 échec (`interface` 12 004 975 vérifications, `parcours` 2 651 350, `deroule` 1 107 509) ; la box à 0 échec. L'app se construit pour le simulateur sans avertissement de notre code, et les deux jeux y ont été vus sur l'ensemble réuni (TakoTakt DS ; le Lab : NEW, IMPORT, CARD ; le retour).
- **Sur la DS, dans melonDS** : la démo à 56,3 % de son, 77 % au pire, aucun décrochage (56,2 % et 78 % avant le plan) ; un projet fait par l'app de l'iPhone s'ouvre et joue (50,4 %, 73 % au pire, aucun décrochage) ; le prix d'une voix n'a pas bougé, seule la sortie séparée coûte plus (25,0 % contre 22,6 : E13 a sorti sa batterie de la mémoire rapide) ; 2 926 048 octets libres (3 019 600 avant le plan), le plafond des samples reste à 2 048 000. Le Lab, tout allumé : 89 % (88 avant), aucun décrochage ; sa page REC tombe à 18 images par seconde quand START change à chaque image (elle n'avait jamais été mesurée).
- **La version 263 est publiée**, depuis le commit `594f007f` : l'app (`iphone-263`) et les deux ROM (`roms-263`) à 16 h 25, sur ton « Envoie les roms et mets l'app à jour » ; la 3DS (`3ds-263`) à 16 h 47, sur ton « Publie la 3DS ». Chaque fichier publié est, à l'octet près, celui construit et essayé ici : « Les versions à essayer ».
- **Rien n'a été écouté ni touché**, et rien n'a tourné sur un vrai iPhone ni sur une vraie DS : « Ce que toi seul peux vérifier ».
- **Ce qui attend ton mot** : iCloud ; les deux files du verrou dans `CLAUDE.md` (« Ressources de la machine » ne dit encore que la première, `takotakt-essais.verrou` ; ce qui ouvre une fenêtre, le simulateur et melonDS, prend `takotakt-app.verrou`) ; la fusion dans `main` ; la box, pas refaite (`outils/box.sh --installer`, le téléphone branché : le miroir a changé de version, elle ne suit plus un chef de cette version).
- Ce que le sampler faisait avant ce plan : une prise au micro de 2, 4 ou 8 s, mono, à 16 kHz ; son début, sa fin, sa note, sa boucle ; le filtre, les enveloppes, le LFO, les cinq modules de PUSH ; un rendu jusqu'à 8 zones ; dans TakoTakt DS, une piste du synthé joue un sample, d'un trait. Sur l'iPhone : lecture fine au processeur Max, le Lab à 32 voix.
- **Hors du plan**, parce que tu ne l'as pas coché : la prise stéréo, figer la phrase du Lab en prise, la prise calée sur le tempo, la capture rétroactive, le choix de l'entrée, s'entendre au casque, le seuil réglable, le limiteur ; les bords aux passages à zéro, les fondus, rogner, le niveau au choix, frotter, trois boucles au choix, la justesse, les couches de vélocité ; la piste Kit, une tranche par pas, le départ modulé, coup entier ou tenu, jamais deux fois pareil, les pads de Live, la lecture fine au choix ; les pistes séparées, le son en WAV, 24 bits, 48 kHz, PUSH fin, le lecteur à 64 trames, l'arrondi propre, mesurer sur l'iPhone ; l'onde dans la liste, le projet emballé, l'envoi des samples à l'ensemble ; un lieu Sampler, l'onde sur deux écrans, les crans, Record à portée de main, le Lab en français ; voir le nuage.

## Les versions à essayer

| Version | Quand | Ce qu'elle porte | Ce qui n'y est pas |
|---|---|---|---|
| **263** (`roms-263`, `iphone-263`, `3ds-263`) | 25 décembre 2026, après les deux passes, sur ton « Envoie les roms et mets l'app à jour » | **Tout le plan.** Dans TakoTakt DS, sur l'iPhone : l'onglet Grain d'une piste à sample, la place d'un pas, les grains et les boucles sur le tempo, Live › Gestes (le nuage au doigt, Gel, Bégaiement), l'écho granulaire, Réglages › Rendus (le projet en WAV, à partager ou à reprendre dans le Lab), apporter ses sons (un fichier, un dossier, un zip, « Ouvrir avec ») ; sur la DS aussi : la lecture à l'envers, les tables d'ondes, la batterie en samples et l'étouffement, la vue des sons qui fait entendre avant de donner, range et renomme. Dans le Lab : la prise à 32 kHz jusqu'à 60 s (sur l'iPhone), la prise lue par grains, GRAIN dans PUSH et le micro dans le nuage, TOOLS (étirer, transposer, accorder, le tempo, nettoyer, étaler, la table d'ondes), SLICE et TAKES (les tranches, plusieurs prises, le kit), le nuage rendu en sample, IMPORT et le zoom au pincement, CARD rangée (étoiles, SEARCH, le tri, TAG). Le projet est en version 9 et le miroir en version 3 : la ROM et l'app de cette version vont ensemble. | iCloud (il attend ta capacité et ton mot). La box n'est pas refaite : elle ne suit plus un chef de cette version. La 3DS est publiée, mais n'a été ouverte ni dans Azahar ni sur une console. Rien n'a été écouté ni touché ; rien n'a tourné sur un vrai iPhone ni sur une vraie DS (le coût de 200 grains, le micro, AirDrop). |

## Ce qui le rend rapide

- **Le moins de vagues possible.** L'app ne réveille le pilote que quand toutes les sessions lancées ont fini, et une vague tient huit sessions (cinq lancées par le pilote, trois par leurs cartes) : 26 fiches font trois vagues pleines et une passe de deux. Le Lab (24 fiches, quatre vagues) a pris trois heures dix ; compter **quatre à cinq heures** ici (une estimation, pas une mesure), plus ce qui repart.
- **Les socles et les moteurs en même temps.** La vague 0 pose les trois socles (les formats, les accroches de l'interface, celles du Lab) pendant que cinq autres fiches écrivent ce qui ne dépend de rien : le moteur de grains, les outils du temps et du spectre, le rendu hors temps réel, la coque. Elles s'accordent sur « Les noms convenus », plus bas.
- **Aucune ligne commune.** Chaque fiche a ses fichiers. Les socles réservent tout ce que deux fiches ajouteraient au même endroit (identifiants, octets du projet et de la vue du miroir, réglages du Lab, pages vides), et l'interface de TakoTakt DS, qui tient dans un seul fichier, reçoit un fragment par lot (`source/ds/ui_<lot>.h`).
- **Pas de maquettes.** Une page neuve prend la forme de celles qui existent : dans le Lab, un graphe et huit cases que le kit dessine seul ; dans TakoTakt DS, les panneaux de réglages de la page Son.
- **Des essais courts.** Une fiche passe les siens et ceux de ce qu'elle touche. Le pilote passe l'ensemble une fois par vague, la machine calme, avec les essais au temps réel (`essais/iphone`, `essais/deux_jeux`).
- **Le modèle qu'il faut, pas plus.** Opus `high` par défaut ; `xhigh` pour le seul moteur de grains ; Sonnet là où il s'agit de suivre un moule ; Fable pour les trois socles et le pilote. Une vague dure ce que dure sa fiche la plus longue : les grosses fiches sont coupées en deux plutôt que montées d'un cran.
- **Une version publiée par vague** (tes lots) : après les vagues 1, 2 et 3. Le mot peut se donner d'avance (« fais toutes les vagues et publie à chaque fois »).
- **Encore plus vite, à toi de voir** : le mode rapide de l'app (`/fast`) accélère la sortie des modèles qui l'offrent, à son tarif.

## Les jalons

| Jalon | Ce que tu peux faire sur l'iPhone | Après | Version |
|---|---|---|---|
| **0 · Les fondations** | Rien de neuf à l'écran. Un projet et un son d'avant se relisent ; les essais des moteurs passent. | Vague 0 | aucune |
| **1 · Le grain** | Dans TakoTakt DS : une piste à sample lue par grains (taille, densité, place, vitesse, gel, dispersion, forme, fenêtre, intervalles), à l'envers, en table d'ondes ; en Live, le nuage au doigt et le bégaiement ; la batterie en samples. Dans le Lab : une prise à 32 kHz jusqu'à 60 s, GRAIN dans PUSH, le micro dans le nuage, la prise lue par grains, étirée, transposée, nettoyée. | Vague 1 | publiée |
| **2 · Tout le reste** | Les grains calés sur le tempo et la place par pas, les boucles qui suivent le tempo ; le morceau en WAV, la reprise dans le Lab, l'écho granulaire ; la bibliothèque (pré-écoute, favoris, étiquettes, renommer) ; les tranches, plusieurs prises, le kit ; le nuage rendu en sample, la nappe, l'étirement extrême, la table d'ondes ; importer un fichier ou un dossier, le zoom au pincement. | Vague 2 | publiée |
| **3 · Fini** | La passe d'ensemble : les deux jeux essayés ensemble, la DS mesurée, la documentation. iCloud, si ton compte le permet. | Vague 3 | publiée, avec les ROM, la 3DS et la box |

## Le bon modèle, le bon effort

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | E00, E01, E02 |
| Le moteur que tout le grain appelle | Opus 5.6 | `xhigh` | E04 |
| Du calcul du son, des formats, de l'invention | Opus 5.6 | `high` | E03, E05 à E07, E10 à E15, E20, E21, E23, E24, E30, E31 |
| Suivre un moule avec une logique qui existe | Sonnet 5.6 | `high` | E16, E17, E22, E25, E27 |
| Une page de plus dans une liste | Sonnet 5.6 | `medium` | E26 |

26 fiches : trois en Fable, dix-sept en Opus, six en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus. Le pilote est en Fable.

## Les vagues

Une vague part sur un message de toi : le pilote lance cinq sessions (l'app n'en fait pas travailler plus à la fois sans carte), celles du chemin le plus long d'abord, et pose les trois autres en cartes, que tu démarres d'un clic ; sans clic, il les lance quand les cinq premières ont fini. La vague suivante part quand toutes ont fini et sont fusionnées.

| Vague | Fiche | Modèle | Effort | Taille | Après |
|---|---|---|---|---|---|
| **0** | E00 · Les formats : le projet 9, le `.son` 2, le miroir 3 | Fable 5.2 | `high` | L | rien |
| | E01 · Les accroches de l'interface de TakoTakt DS | Fable 5.2 | `high` | L | rien |
| | E02 · Les accroches du Lab | Fable 5.2 | `high` | L | rien |
| | E04 · Le moteur de grains | Opus 5.6 | `xhigh` | L | rien |
| | E05 · Les outils du temps : étirer, transposer, accorder, le tempo | Opus 5.6 | `high` | L | rien |
| | E06 · Les outils du spectre : nettoyer, étaler, la table d'ondes | Opus 5.6 | `high` | M | rien |
| | E07 · TakoTakt DS rendu hors temps réel, et le WAV | Opus 5.6 | `high` | M | rien |
| | E03 · La coque : pincer, le micro à 32 kHz, importer, partager | Opus 5.6 | `high` | M | rien |
| **1** | E10 · TakoTakt DS : l'onglet Grain | Opus 5.6 | `high` | L | E00, E01, E04 |
| | E14 · La prise à la mesure de l'iPhone : 32 kHz, 60 s | Opus 5.6 | `high` | L | E00, E02, E03 |
| | E15 · GRAIN, sixième module de PUSH, et le micro dans le nuage | Opus 5.6 | `high` | L | E02, E04 |
| | E11 · Le lecteur : à l'envers, la table d'ondes | Opus 5.6 | `high` | M | E00, E04 |
| | E12 · Live : le nuage au doigt, le gel, le bégaiement | Opus 5.6 | `high` | M | E01, E04 |
| | E13 · La batterie en samples, l'étouffement | Opus 5.6 | `high` | M | E00, E01, E04 |
| | E16 · Le Lab : la source en grains | Sonnet 5.6 | `high` | M | E00, E02, E04 |
| | E17 · Le Lab : les outils de la prise | Sonnet 5.6 | `high` | M | E02, E05, E06 |
| **2** | E23 · Le Lab : tranches, plusieurs prises, kit | Opus 5.6 | `high` | L | E00, E02, E14 |
| | E24 · Le Lab : les rendus du grain | Opus 5.6 | `high` | L | E05, E06, E11, E16 |
| | E20 · Le grain dans le séquenceur | Opus 5.6 | `high` | M | E10, E17 |
| | E21 · Rendre et reprendre, l'écho granulaire | Opus 5.6 | `high` | M | E01, E04, E07 |
| | E22 · La bibliothèque dans TakoTakt DS | Sonnet 5.6 | `high` | M | E00, E01 |
| | E25 · Le Lab : importer, le zoom au pincement | Sonnet 5.6 | `high` | M | E03, E05, E07, E14 |
| | E27 · La coque, suite : iCloud, « Ouvrir avec », le zip | Sonnet 5.6 | `high` | M | E03 |
| | E26 · Le Lab : CARD rangée | Sonnet 5.6 | `medium` | S | E00, E02 |
| **3** | E30 · La passe d'ensemble : TakoTakt DS et l'app | Opus 5.6 | `high` | M | tout |
| | E31 · La passe d'ensemble : le Lab | Opus 5.6 | `high` | M | tout |

Le chemin le plus long : E04 → E10 → E20 → E30 pour le grain, E00 → E14 → E23 → E31 pour la prise. La vague 1 porte donc tout ce dont la vague 2 a besoin.

## Où va chaque choix

| Choix | Fiches |
|---|---|
| Le moteur de grains ; la tête de lecture à sa vitesse ; dispersion ; forme du grain ; fenêtre du nuage ; grains en intervalles ; grains à l'envers ; le LFO et l'enveloppe sur le grain ; un nuage par note ; nuages épais ; nuages tout faits | E04 (le moteur), E10 (TakoTakt DS), E16 (le Lab) |
| Geler | E04, E10, E12 (le geste), E16 |
| Grains calés sur le tempo ; la place par pas ; boucles qui suivent le tempo | E04 (l'entrée), E20 |
| Le nuage au doigt, en XY ; bégaiement | E12 |
| GRAIN, sixième module de PUSH ; le micro dans le nuage | E15 |
| Le nuage rendu pour la DS ; une nappe depuis une prise | E24 |
| Écho granulaire | E21 |
| Des grains de deux sons | E00 (le projet), E04, E10, E24 |
| Grains accordés sur la voix | E05 (l'outil), E24 |
| Étirement extrême | E06 (l'outil), E24 |
| Table d'ondes tirée d'une prise | E06 (les cycles), E11 (le lecteur), E10, E24 |
| Prise à 32 kHz | E03 (le micro), E14 |
| Prises longues | E14 |
| Importer un fichier audio ; importer un dossier de sons | E03 (la coque), E07 (le WAV), E25, E27 (le zip) |
| Reprendre ce que joue TakoTakt DS ; rendre le morceau en WAV | E07 (le rendu), E21 (les boutons), E25 (l'arrivée dans le Lab), E03 (partager) |
| Tranches ; plusieurs prises dans un son ; kit | E23 |
| Zoom au pincement | E03 (le geste), E02 (la page le reçoit), E25 |
| Étirer le temps ; changer la hauteur sans la durée ; caler une boucle sur le tempo | E05, E17 |
| Nettoyer la prise | E06, E17 |
| La batterie en samples ; groupes d'étouffement | E00 (le projet, le chargement), E13 |
| À l'envers en jouant | E11 (le lecteur), E10 (la case) |
| Pré-écoute ; favoris, tri et recherche ; étiquettes ; renommer et supprimer | E00 (la carte), E22 (TakoTakt DS), E26 (le Lab) |
| Sauvegarde iCloud | E27 |

## Les règles de ce plan

Celles de `CLAUDE.md` et de `labo/CLAUDE.md` valent partout. De plus :

- **La branche `sampler`.** Une session committe sur sa branche et **ne pousse pas** ; le pilote fusionne dans `sampler`, en local. Pousser et publier : sur ton mot.
- **Une fiche ne touche que ses fichiers** (sa ligne « Fichiers »). Un défaut vu ailleurs se dit dans le dernier message, il ne se corrige pas en passant. Dans un fichier que deux fiches de la même vague se partagent (c'est dit dans la fiche), les ajouts restent groupés en un seul endroit, sans rien réordonner.
- **L'iPhone d'abord.** Le grain, les outils et tout ce qui demande du calcul flottant ou de la mémoire ne se compilent que sur une machine forte (`MACHINE_FORTE` de `commun.h`) ; dans le Lab, ce qui dépend de la machine passe par `labo_est_forte()`, jamais par un `#if`. La DS lit ce qu'elle peut : un projet ou un son fait sur l'iPhone s'ouvre sur la DS, qui joue d'un trait ce qu'elle ne sait pas calculer et le dit une fois.
- **Ce que la DS suit** (c'est écrit dans la fiche) se compile pour elle sans rien ajouter à sa mémoire rapide : ce qui sert rarement se marque `RAREMENT`. Seules E11, E13 et les deux passes ouvrent melonDS (`make BANC=1`, `outils/mesurer.sh`), une à la fois, la fenêtre devant ; si l'écran est pris, la fiche le dit et le pilote mesure.
- **Les formats se décident une fois**, dans E00. Une fiche d'après n'ajoute ni champ au projet, ni morceau au `.son`, ni octet à la vue du miroir : s'il lui en manque, elle le dit, et le pilote le fait ajouter.
- **Les textes de l'écran** : en français dans TakoTakt DS, courts ; en anglais dans le Lab. Le code, ses commentaires et les commits en français.
- **Pas de maquettes** : une page du Lab suit `labo/LISEZMOI.md` (un fichier, `PAGE()`, ses cases dans la table des réglages) ; une page de TakoTakt DS suit la page Son (panneaux de quatre cases, aucune cible sous 24 × 22). Chaque fiche regarde ses captures.
- **La machine passe avant « fini »** (ta règle du 25 décembre, pour tout le projet et toutes les sessions ; la mémoire du projet la garde, `ressources-machine.md`). Une fiche n'essaie que ce que ses fichiers touchent : son essai, les programmes d'essai qui compilent ce qu'elle a changé, la construction de la ROM. **Jamais la suite entière** (`make -C essais`, `make -C essais court`, `make -C labo/essais`, `outils/box.sh`) : le pilote la passe une seule fois, à la fin d'une vague, rien d'autre ne tournant. Là où une fiche dit « `make -C essais` à 0 échec » ou « `make -C labo/essais` à 0 échec », lire : les programmes qui compilent ce qu'elle a changé. Tout build ou essai lourd passe par le verrou commun des sessions, un seul à la fois sur la machine : `lockf -k -t 3600 "${TMPDIR:-/tmp}/takotakt-essais.verrou" <commande>` (sans `taskpolicy -b` depuis ta décision du 25 décembre à 13 h 30 : en priorité basse, chaque travail tenait le verrou quatre à six fois plus longtemps). Deux fils au plus (`make -j2`, `xcodebuild -jobs 2`) ; jamais d'essai en boucle ni laissé en arrière-plan ; une seule app, un seul simulateur, un seul melonDS à la fois ; fermer ce qu'on a lancé dès que la vérification est finie ; ni IPA ni paquet sans demande ; un changement de texte ou de style : pas d'essai. Un essai au temps réel (`iphone`, `deux_jeux`) ou une mesure dans melonDS ne valent rien sur une machine chargée : ils prennent le verrou comme le reste, la fiche les passe une fois, et s'ils décrochent elle le dit au lieu de les repasser ; le pilote les refait au calme.
- **Les essais** : un essai pour toute logique neuve, vérifié en cassant ce qu'il garde. Le son se juge au spectre ou à l'échantillon, comme `./iphone sample`, pas à l'oreille.
- **Le son calculé dans la boucle principale**, jamais dans une interruption ni dans le fil du son de l'iPhone ; rien n'y dort, rien n'y prend de verrou.
- **Une fiche ne pose aucune question et n'attend aucune approbation** : elle tranche, et le dit dans son dernier message. Elle ne lance pas le simulateur, sauf E03, E27 et les deux passes (un seul simulateur pour tous).
- **Ce qui ne se vérifie pas sans l'iPhone** (l'écoute, le micro, le toucher, ce que coûtent 200 grains) s'écrit en tête du dernier message de la fiche.

## Les noms convenus

Ce que les fiches de la vague 0 se doivent les unes aux autres. Le reste, chaque socle le fixe et l'écrit en tête de ses en-têtes : les fiches d'après le lisent là.

**Le bloc d'un nuage** : `GRAIN_OCTETS` (32) octets, les mêmes dans le projet, dans le fichier `.son` (« GRAI ») et dans le Lab. Des zéros partout : la lecture d'un trait, comme aujourd'hui. `source/coeur/grain.h` (E04) nomme les octets :

| Octet | Nom | Valeurs | Ce que c'est |
|---|---|---|---|
| 0 | `G_LECTURE` | 0 à 2 | d'un trait, par grains, en table d'ondes |
| 1 | `G_TAILLE` | 0 à 127 | la taille d'un grain, de 5 à 500 ms |
| 2 | `G_DENSITE` | 0 à 127 | de 1 à 100 grains par seconde |
| 3 | `G_PLACE` | 0 à 127 | d'où partent les grains, dans la fenêtre (la table d'ondes : quel cycle) |
| 4 | `G_VITESSE` | 0 à 200 | la tête de lecture, de −200 à +200 % ; 100 : à l'arrêt ; 150 : la vitesse du son |
| 5 | `G_GEL` | 0, 1 | la place ne bouge plus |
| 6 à 9 | `G_D_PLACE`, `G_D_HAUTEUR`, `G_D_PAN`, `G_D_NIVEAU` | 0 à 127 | les quatre hasards |
| 10 | `G_FORME` | 0 à 3 | cloche, triangle, percussive, à l'envers |
| 11, 12 | `G_FENETRE_DE`, `G_FENETRE_A` | 0 à 127 | la part du son d'où le nuage ne sort pas |
| 13, 14 | `G_INTERVALLE`, `G_INT_PART` | 0 à 5, 0 à 100 | aucun, octave au-dessus, en dessous, quinte, quarte, les deux octaves ; la part des grains qui sautent |
| 15 | `G_ENVERS` | 0 à 100 | la part des grains lus à rebours |
| 16 | `G_TEMPO` | 0 à 6 | libre, noire, croche, croche de triolet, double, double de triolet, triple |
| 17 à 20 | `G_LFO_PLACE`, `G_LFO_TAILLE`, `G_ENV_PLACE`, `G_VEL_PLACE` | 0 à 127 | 64 : rien |
| 21 | `G_NUAGE` | 0, 1 | un nuage par note, ou un seul pour la piste |
| 22 | `G_EPAIS` | 0 à 3 | 16, 48, 100 ou 200 grains à la fois |
| 23 | `G_MELANGE` | 0 à 127 | la part du second sample |
| 24 | `G_SUIVRE` | 0, 1 | la vitesse suit le tempo du projet |
| 25 à 31 | réserve | 0 | |

**Les entrées du synthé** (`synthe.h`). E04 les déclare toutes et les pose vides, sans effet ; chacune est remplie par la fiche nommée :

```
synthe_grain(piste, bloc)                 le nuage d'une piste (E04)
synthe_grain_geste(piste, place, taille, gel)   par-dessus, sans toucher au projet ; −1 : rien (E04)
synthe_grain_place(piste, place)          la place des notes à venir ; −1 : celle du bloc (E04)
synthe_grain_tempo(trames_par_pas)        pour G_TEMPO et G_SUIVRE (E04)
synthe_sample2(piste, sample)             le second sample d'une piste (E04)
synthe_envers(piste, mode)                0 à l'endroit, 1 à l'envers, 2 un pas sur deux (E11)
synthe_fut_sample(fut, sample)            un sample à la place du modèle d'un fût (E13)
synthe_etouffe(fut, groupe)               0 : aucun (E13)
synthe_begayer(trames)                    répéter les dernières trames sorties ; 0 : arrêter (E12)
synthe_echo_grain(reglages)               quatre octets, des zéros : l'écho d'avant (E21)
```

Le moteur lui-même (`grain.h`) lit un nuage dans **un sample** (les voix du synthé) ou dans **un anneau** qu'on remplit à mesure (GRAIN de PUSH, le micro, l'écho, le bégaiement) : les deux sources sont à E04.

**Le projet, version 9** (E00) :

```
uint8_t grains[NB_PISTES][GRAIN_OCTETS]    le nuage de chaque piste
uint8_t places[NB_PISTES][PAS_MAX]         la place à chaque pas : 0 celle de la piste, sinon place + 1
char samples2[NB_PISTES][FICHIER_MAX]      le second sample d'une piste, "" : aucun
uint8_t envers[NB_PISTES]                  0, 1, 2 (synthe_envers)
char samples_futs[NB_FUTS][FICHIER_MAX]    le sample d'un fût, "" : son modèle
uint8_t etouffe[NB_FUTS]                   son groupe, 0 : aucun
uint8_t echo_grain[4]                      l'écho granulaire
```

**Le fichier `.son`** (E00). Un son qui tient dans la version 1 s'écrit en version 1 : les ROM d'aujourd'hui le relisent. La version 2 : jusqu'à 16 zones. Des morceaux de plus, qu'un lecteur d'avant saute : « GRAI » (le bloc du nuage), « TEMP » (le tempo d'une boucle et son nombre de temps), « ETIQ » (un favori, une étiquette), « TABL » (une table d'ondes : les trames d'un cycle, leur nombre), « PR01 » à « PR16 » (les prises d'un son, chacune avec sa fréquence et sa longueur ; une seule prise de 8 s à 16 kHz reste « PRIS »).

**Les dossiers de la carte** : `takotakt/import/` (des WAV que le Lab peut prendre : ce que la coque a converti, ce que TakoTakt DS a rendu pour lui) ; `takotakt/rendus/` (les morceaux rendus en WAV). `source/coeur/wav.h` (E07) lit et écrit le WAV.

**La coque** : `coque_demander(quoi, fichier)` dans `plateforme.h` (E00 le déclare, sans effet sur la DS et la 3DS ; E03 le fait sur l'iPhone, pour les deux jeux) : `COQUE_IMPORTER` (choisir un fichier audio : il arrive en WAV dans `takotakt/import/`), `COQUE_IMPORTER_DOSSIER`, `COQUE_PARTAGER` (la feuille de partage d'iOS pour un fichier de la carte). Deux doigts sur l'écran du bas du Lab : la coque appelle `lab_pince(bool tenu, int x, int y, int echelle)` (leur milieu en pixels de la DS, leur écart sur 256 : 256 à la pose), et le Lab le lit par `bool pince_lire(int *x, int *y, int *echelle)` (E03 écrit les deux sur l'iPhone ; E02, `pince_lire` sans effet pour la DS et le faux des essais, et l'appel dans le socle des pages). Le micro livre ce que demande `double lab_micro_freq(void)` (E02 l'écrit dans la bibliothèque du Lab, E03 l'appelle) ; `lab_casque(bool)` dit au Lab si un casque est branché (E03 ; E15 le lit).

**L'interface de TakoTakt DS** : un fragment par lot, inclus par `ui.c` (pas un `.c` : le projet Xcode et le `Makefile` compilent tout `.c` de `source/`), avec son essai inclus par `essais/interface.c` :

| Fragment | Essai | Lot | Fiche |
|---|---|---|---|
| `source/ds/ui_grain.h` | `essais/interface_grain.h` | l'onglet Grain de la page Son | E10 |
| `ui_nuage_live.h` | `interface_nuage_live.h` | Live › Gestes : le nuage, le gel, le bégaiement | E12 |
| `ui_futs.h` | `interface_futs.h` | la batterie : le sample d'un fût, l'étouffement | E13 |
| `ui_sequence.h` | `interface_sequence.h` | la page Pas : la place d'un pas | E20 |
| `ui_rendus.h` | `interface_rendus.h` | Réglages : rendre, reprendre, l'écho granulaire | E21 |
| `ui_sons.h` | `interface_sons.h` | la vue des sons : pré-écoute, favoris, étiquettes, renommer | E22 |

**Le Lab** : la prise n'a plus de fréquence ni de longueur fixes : `prise_freq()` et `prise_trames_max()` (16 364 Hz et 8 s sur la DS ; E14 les fait suivre la machine). `micro_ecouter()` lit ce que le micro entend sans rien capturer (E15). Les outils travaillent par étapes, comme `prise_commencer` et `prise_avancer`, pour que l'écran suive : `labo/source/modele/outils_temps.h` (E05 : `outil_etirer`, `outil_transposer`, `outil_accorder`, `outil_tempo`, `outil_reechantillonner`) et `outils_spectre.h` (E06 : `outil_nettoyer`, `outil_etaler`, `outil_cycles`). Les pages neuves : `synth_rec_grain` (le nuage de la prise), `synth_rec_outils` (TOOLS), `synth_rec_tranches` (SLICE), `synth_rec_prises` (TAKES), `push_grain` (GRAIN), `sound_import` (IMPORT), `export_grain` (les rendus du grain).

## Ce que la vague 0 a tranché

À lire avant une fiche des vagues 1 et 2 : là où ce qui suit s'écarte du texte d'une fiche, c'est ceci qui vaut. Le détail est dans les notes de passage (`E00-formats.md`, `E01-accroches-ds.md`, `E02-accroches-lab.md`, `E04-grains.md`, `E05-outils-temps.md`), dans le dossier de notes partagé des sessions du pilote (hors du dépôt).

- **Le nuage** (E04, `source/coeur/grain.h`, qui fait foi) : un nuage ne se commence jamais par des zéros (`grain_defaut` ou `grain_prereglage` : à zéro la fenêtre est vide) ; `G_EPAIS` multiplie aussi la densité (par 1, 3, 6, 12) ; tout le synthé est plafonné à 400 grains (`GRAINS_SYNTHE`) ; les lois des octets : `grain_taille_dms`, `grain_densite_c`, `grain_hauteur_c`. Quatre entrées de plus que la liste des noms convenus : `synthe_grain_pas` et `synthe_grain_boucle` (E20), `synthe_grain_graine` (E24, E07 : à reposer pour que deux rendus soient les mêmes), `synthe_grain_tete` (la tête et le nombre de grains, pour les écrans d'E10 et d'E16). Sur un anneau : `grain_effet` (E12, E15, E21). Les départs du nuage sont les mêmes dans le Lab et dans le moteur, un essai le garde.
- **Les formats** (E00) : le projet 9 fait 3 520 octets ; `GRAIN_OCTETS` et `grain_octets_borner` sont dans `commun.h` ; le `.son` reste en version 1 sauf au-delà de huit zones ; l'envoi d'un projet change de version (une DS d'avant et une nouvelle ne s'envoient plus de projet). **Rien n'est donné au synthé** pour les seconds samples et ceux des fûts : le contrat (`samples_second_retire`, `samples_fut_retire`, `samples_version`) est dans la note, pour E10 et E13. Celui qui donne un son à une piste copie `samples_grain(piste)` dans `P->grains[piste]` (E10, E22) : un son du Lab joue alors en nuage sans rien régler. La carte : `stockage_son_renommer`, `_dupliquer`, `_supprimer`, `_marquer`, `stockage_chemin` ; `COQUE_PRESENTE` en plus des trois demandes.
- **L'interface de TakoTakt DS** (E01) : un fragment fournit treize fonctions au préfixe de son lot, son mode d'emploi est en tête du fichier ; ses états vont dans un `static struct` à lui ; ce que son écran montre hors du projet passe par sa zone de la vue du miroir. Les places : E10, **un septième onglet** « Grain » ; E12, la page des gestes se serre (deux carrés, cinq gestes en une rangée) ; E13, le segment « Sample » après les modèles et un second état de la vue des sons (`U.sons_fut`) ; E20, une cinquième case au panneau du pas ; **E21, une septième section de Réglages, « Rendus »**, au lieu de lignes dans Projet et Lecture, qui sont pleines ; E22, `toucher_son` et `ligne_du_son` en plus de `vue_sons`, `lister_sons`, `donner_son`.
- **Le Lab** (E02) : ne toucher ni à `labo.h` ni à `modele/reglages.c` (tout y est) ; une sous-page s'ouvre par le « tour » de son onglet dès qu'elle a un `dessiner` (l'onglet touché de nouveau, ou R) ; GRAIN est au bout de la chaîne à l'écran, bien que calculé avant CHORUS ; neuf réglages pour GRAIN, cinq `R_TOOL_…` pour les outils (à la machine, comme le micro) ; la recette reste en version 1 tant que rien du sampler n'est réglé ; les coupes des tranches ne sont pas des réglages (E23 les garde dans la recette, en trames) ; `prise_secondes_max()` et `prise_avant()` en plus de `prise_freq()` et `prise_trames_max()` ; la prise de GRAIN est branchée dans `moteur.c`, qui attend `moteur/nuage.h` au mot près (la note d'E02 donne les signatures).
- **Posé par le pilote avant la vague 1** : `ui.c` appelle `grain_donne(piste)` (fragment `ui_grain.h`, E10) quand `donner_son` vient de donner un son à une piste : c'est là que le nuage du fichier (« GRAI ») entre dans le projet. Le Lab lit `bool casque_lire(void)` (`labo/source/ds/coque.h`) : faux dans la ROM, `faux_casque` dans les essais, écrit pour l'iPhone par E03 d'après `lab_casque`. **L'essai d'interface a deux constructions de plus, `interface_32` et `liste_32`**, compilées comme l'app iPhone (`-DNB_VOIX_MAX=32`) : elles passent les essais des lots, les cibles et les gestes au hasard (les essais d'avant comptent les voix et la mémoire de la DS), leurs captures portent « 32- » ; ce qui ne vit que sur une machine forte s'essaie là, et un essai de lot lit `MACHINE_FORTE` pour savoir où il tourne. **`seq_appliquer` donne au synthé tout ce que le projet 9 porte sans la carte** (E10) : le nuage, le sens, l'étouffement (`synthe_etouffe`, la même ligne chez E13) et l'écho granulaire (`synthe_echo_grain`) : E13 et E21 n'ont pas à toucher `sequenceur.c`.
- **La coque** (E03, `ios/TakoTaktDS/Coque.swift`, `coque.c`, `ios/TakoTaktLab/coque_lab.c`) : une demande part et **rien ne revient au jeu** (ni fin, ni nombre, ni annulation ; un échec s'affiche dans une alerte d'iOS) : une page qui attend un fichier relit `takotakt/import/` tant qu'elle est ouverte (E25). Les sons arrivent en WAV 16 bits, à leur fréquence, un ou deux canaux, toujours entiers. `casque_lire` dit vrai pour un casque filaire, Bluetooth ou USB (iOS ne distingue pas une enceinte Bluetooth d'un casque). Deux doigts : le second lève le stylet, dans toutes les pages. `Coque.importer` fait tout pour E27. `LAB_MICRO_FREQ` n'existe plus : `lab_micro_freq()`.
- **Les outils du spectre** (E06, `labo/source/modele/outils_spectre.h`, qui fait foi) : la même forme que ceux du temps, avec leurs noms (`outil_spectre_avancer`, `_finir`, `_prendre`, `_oublier`). CLEAN prend **toute la prise**, pas seulement de START à END : le souffle s'apprend sur le silence d'avant ; `o.appris` faux, il n'y avait pas de silence, à dire à l'écran. SMEAR : une prise longue demande `trames`, la sortie ne boucle pas d'elle-même. **Une table d'ondes** : `cycles × 256` trames mono, la zone à la fréquence pleine, racine 48, −38 centièmes, `son.table = { 256, cycles }` ; tous les cycles ont les mêmes phases (le mélange du lecteur d'E11 est juste) ; `o.part_note` à 0 : du bruit, à dire à l'écran.
- **Le rendu hors temps réel et le WAV** (E07, `source/ds/rendu_projet.h` et `source/coeur/wav.h`, qui font foi) : `rendu_projet_lancer(P, cible, mesures, dossier)`, `rendu_projet_avancer(10)` à chaque image, `_etat`, `_part`, `_octets`, `_fichier`, `_annuler` ; hors d'une machine forte tout existe sans effet (aucun `#if` dans `ui_rendus.h`). Le rendu a son séquenceur et une copie du synthé, échangés par tranches de 4 ms : **un état qui avance en jouant se remet à neuf dans `synthe_neuf()` de `rendu_projet.c`, et un état gardé hors de `S` ne suit pas l'échange** (c'est le cas de `FUTS`, la batterie en samples d'E13 : ses réglages sont les mêmes des deux côtés, mais la frappe en cours d'un fût y est partagée entre le rendu et le direct ; E21 l'essaie, un projet à fût en sample rendu deux fois et contre le direct, et ajoute `FUTS` à `echanger_tout` si l'essai le demande). Le WAV : `wav_creer`, `wav_ecrire`, `wav_finir` ; `wav_ouvrir`, `wav_lire` (du 16 bits, un ou deux canaux, à sa fréquence : la mise en mono et le rééchantillonnage sont à l'appelant). `./iphone rendu` passe le rendu seul.
- **Les outils du temps** (E05) : `outil_caler` en plus des noms convenus ; plusieurs étapes par image (une seule serait trop lent) ; le tempo peut se compter au double ou à la moitié : TOOLS (E17) offre ×2 et ÷2 ; `outil_accorder` ne vaut que pour une note à la fois.

## Ce que la vague 1 a tranché

Comme la section d'avant : à lire avant une fiche qui suit, et là où cela s'écarte du texte d'une fiche, c'est ceci qui vaut. Le détail est dans les notes de passage du même dossier (`E10-onglet-grain.md`, `E11-lecteur.md`, `E15-grain-push.md`).

- **L'onglet Grain** (E10) : quatre pages (la lecture, le jeu, la matière, le temps). « D'un trait » se lit sur `G_LECTURE`, pas sur un bloc à zéro : revenir au trait garde le bloc. Une case sans effet se lit « — » et garde sa valeur. Le second sample se choisit dans sa case, pas dans la vue des sons (E22 peut appeler `grain_donner_second`, et garde l'appel de `grain_donne` dans `donner_son`). `seq_appliquer` donne au synthé le nuage, le sens, l'étouffement et l'écho granulaire. `grain.h` déclare une `grain_lire` qui se heurte à celle du fragment : `ui_grain.h` l'inclut sous un autre nom, les fragments d'après s'en servent tel quel. L'essai a deux faces : passer `interface` avant `interface_32` (l'ordre du `Makefile`), qui relit `captures/grain-miroir.bin`.
- **Le lecteur** (E11) : le sens se prend à la note (une note tenue garde le sien) ; avec une boucle, l'envers part de la fin de la boucle et y reste ; un nuage et une table n'écoutent pas `synthe_envers`. Une table d'ondes : `grain_defaut`, puis `G_LECTURE = LECTURE_TABLE` ; `G_PLACE` et ses trois poussées mènent le cycle, le gel le tient, tous les autres octets n'y font rien ; sa hauteur vient de la première zone ; la racine à écrire est la note de la fréquence divisée par le cycle. **La DS joue les tables** (et la place d'une note, le doigt et le gel y agissent) : une voix en table y coûte 5 % en mono, 8 % en stéréo. La mémoire rapide des données n'a plus que 120 octets libres.
- **La batterie en samples** (E13) : un fût joue la première zone de son sample, d'un coup, à sa fréquence ; Accord, Déclin et Timbre ne règlent que le modèle (leurs cases s'éteignent), qui reste calculé dessous et revient si le fichier manque. Sur la DS, un fût en sample mono à 32 kHz coûte comme un modèle (0,8 %), à 16 kHz ou en stéréo comme une voix (3 à 5 %). L'étouffement : trois groupes, une rampe de 4 ms, à la trame de la frappe. La vue des sons d'un fût donne au premier toucher, sans pré-écoute (E22). Le nom affiché d'un sample de fût vient du fichier.
- **La source en grains du Lab** (E16) : quatre feuilles (CLOUD, SHAPE, MOTION, PRESETS) ; le bloc part au synthé de `regler_grain` (`moteur.c`), sur une machine forte seulement ; « GRAI » ne s'écrit que si le sample est la prise telle quelle ou un rendu fait sur la DS (un rendu d'une machine forte a déjà le nuage dans ses échantillons). Pour E24 : la boucle d'un rendu ne se referme pas d'elle-même avec des grains ; `labo_rendu_memoire` ne compte pas la queue des grains ; FOLLOW n'a pas d'effet dans le Lab.
- **La prise à la mesure de l'iPhone** (E14, `labo/source/modele/prise.h` et `prise_cuite.h`) : sur une machine forte la prise est à 32 728 Hz et dure 60 s (`prise_freq()`, `prise_secondes_max()`, `prise_gardee_max()`), ses tampons se réservent à sa taille et **l'adresse de `prise_gardee()` change à chaque prise : ne pas la garder** ; la prise gardée est toujours à `prise_freq()`. Le fichier : « PRIS » pour une prise de la DS, « PR01 » avec sa fréquence pour tout le reste ; la recette d'un fichier compte en trames du fichier. La DS ouvre une prise de l'iPhone de 8 s au plus, réduite à 16 kHz, et refuse les autres (« Too long » dans CARD : E26 le garde). **Pour E17** : `prise_remplacer(pcm, nb)` (START, END, LOOP AT, ROOT, FINE, le nuage et le tempo ne bougent pas : à l'outil de les reposer), `prise_tempo_poser`, `prise_tempo` ; l'historique ne sait pas encore revenir à la prise d'avant. **Pour E25** : `prise_neuve(nb)` et `prise_posee(nb)` ; les places de REC restent au centième de seconde. **Pour E23** : `reserver` et `rendre` sont le modèle pour seize prises.
- **Le moteur de grains, corrigé** (E04, après le rapport d'E15) : un anneau se lit au présent sans claquer (`G_PLACE` 127 : 17 trames derrière le présent), et un gel puis un dégel aussi, si l'anneau est au moins deux fois plus long que les grains. Le moteur ne fond pas la couture d'un dégel : à l'appelant, comme `nuage.c` (8 ms). `./grain present`.
- **GRAIN de PUSH** (E15) : la DS ne le calcule pas, le son y sort sec et la page le dit (un son à GRAIN rendu sur la DS perd son nuage) ; la tête suit le son d'un demi-grain (16 ms au moins) ; DENSITY vaut 3 à 300 grains par seconde ; FREEZE ne tient jamais du silence ; le micro s'ouvre par MIC ou par B, n'entre pas dans un rendu, et sans casque MIX s'arrête à 25. Ses restes pour E31 sont dans sa note.

## Ce que les deux passes ont fait, et ce qui reste

Dix fiches de la vague 2 avaient committé sans rien exécuter (« Merge tout sans tests », 14 h 40). E30 et E31 ont été les premières à lier et à faire tourner leur code. Le détail, essai par essai, est dans leurs notes de passage (`E30-passe-ds.md`, `E31-passe-lab.md`, et `E30-E31-croises.md` pour ce que l'une a dit à l'autre) ; un essai changé y est justifié, aucun n'est retiré.

**E30 (TakoTakt DS et l'app)** : à 0 échec après ces corrections.
- **E22, la vue des sons** : → depuis le premier son passait au nom, juste au-dessus, et A fermait la vue au lieu de donner le son (`deplacer`).
- **E21, l'écho en grains** (`rendu.itcm.arm.c`) : le gel partait dès l'attaque et ne tenait qu'elle ; son dégel faisait un petit clic (`echo_suite` raccorde aussi la pente). Les rendus sont bons : un projet à fût en sample rendu deux fois, puis contre le direct, donne les mêmes trames.
- **E20** : « Effacer » ôte les places des pas par une accroche (`sequence_effacer`), il ne le devine plus. **E13** : `futs_champs` n'écrit plus avant son tableau. **E10** : la DS et la 3DS ne chargent plus les seconds samples, qu'elles ne jouent jamais (`AVEC_SECONDS`, `samples.h`). **E12** et la fusion d'E12 avec E21 : bonnes du premier coup.
- **Ajouté** : `make MESURE=4` mesure le projet en cours d'une carte ; `./deux_jeux garder` laisse une carte faite par l'app, à donner à la DS ; `essais/deux_jeux` joue le nuage et le kit du Lab, la prise à 32 kHz, et reprend un rendu dans IMPORT.

**E31 (le Lab)** : à 0 échec après ces corrections.
- **E24** : rendre un son à boucle de moins de 32 trames divisait par zéro (`mener`, `rendu_sample.c`) ; SAMPLE refusait de rendre une prise en nuage, FORM dit maintenant ce qui part.
- **E23** : RECORD de TAKES perdait un coup frappé dans la première demi-seconde (le micro n'était pas posé : `capture_prete`).
- **E25** : une phrase importée était coupée à la boucle de sa première note (`prise_garder_entiere` : sous la moitié du fichier, LOOP ne s'allume plus seul) ; au zoom, le carré quittait le stylet.
- **E17** : PITCH ne déplace plus ROOT, comme tranché. **X tenu** : ni rendu, ni enregistrement, aucune prise ne se choisit ni ne se coupe. La page GRAIN et les outils de CLOUD suivent la prise choisie, ou la dernière tranche entendue.
- **Ajouté** : le déroulé de charge (`make -C labo CHARGE=1`) passe aussi par les pages d'une prise (REC, GRAIN, TOOLS, SLICE, TAKES), que rien ne mesurait.

**Ce qui reste**, sans rien qui empêche d'essayer :
- **TakoTakt DS** : une boucle au nuage de départ étale une attaque de ±13 ms (un nuage tout fait « Boucle » y répondrait) ; après un renommage, les autres projets de la carte nomment encore l'ancien fichier ; `takotakt/rendus/` ne se vide pas seul ; une DS ou une 3DS en miroir d'un iPhone montre les gestes du grain sans les jouer ; la page « Interface actuelle » d'`outils/maquettes.py` n'est pas refaite (elle date d'avant Compo et Live : un travail à part).
- **Le Lab** : un nuage rendu suit les zones d'EXPORT et perd les tranches ou le kit (SLICE et TAKES le disent) ; au zoom, une poignée se pose au centième de seconde, pas à la trame ; un son rouvert n'a plus son rendu (SMEAR, la table d'ondes) et le second son n'est dans aucun fichier ; FOLLOW est sans effet dans le Lab ; GRAIN reste au bout de la chaîne à l'écran, bien que calculé avant CHORUS ; un son à GRAIN rendu sur la DS perd son nuage ; sur l'iPhone, la ligne RECORD de NEW dit encore « A take from the DS microphone ».
- **La 3DS** : sa compilation donne 52 avertissements de paramètres inutilisés (`-Wunused-parameter`) dans les six fragments de l'interface (`ui_grain.h`, `ui_nuage_live.h`, `ui_futs.h`, `ui_sequence.h`, `ui_rendus.h`, `ui_sons.h`), sans effet sur le programme ; `essais/trois_ds` passe, mais le `.3dsx` publié n'a été ouvert ni dans Azahar ni sur une console.
- **Pas vérifié** : l'écoute, le toucher, le micro, ce que 200 grains coûtent à l'iPhone ; « Ouvrir avec » n'a été essayé que par une commande du simulateur, pas depuis Fichiers ni AirDrop ; la charge est mesurée dans melonDS, pas sur la console.

## Les fiches

Pour toutes : lire ce plan, `CLAUDE.md` et, pour le Lab, `labo/CLAUDE.md` et `labo/LISEZMOI.md` ; à partir de la vague 1, les notes de passage des fiches dont on dépend (`E00-formats.md`… dans le dossier de notes partagé des sessions). Faire sa fiche et rien d'autre. Finir par un commit sur sa branche, une note de passage (ce que les suivantes doivent savoir), et un dernier message qui dit, dans l'ordre : ce qui n'a pas pu être vérifié, ce qui marche (avec le chiffre de l'essai), ce qui manque, ce qui est sorti de la fiche.

### La vague 0

### E00 · Les formats : le projet 9, le `.son` 2, le miroir 3 : Fable 5.2, `high`, L
- Après : rien.
- **Le projet** passe en version 9 avec les champs des noms convenus ; la 8 se relit (`projet_relire`), un essai le montre ; `morceaux/sds.py` écrit la 9 ; `GRAIN_OCTETS` dans `commun.h`.
- **Le fichier `.son`** : 16 zones (`SAMPLE_ZONES_MAX`, la version 2 seulement quand il en faut plus de 8), `sample_t` gagne le cycle d'une table d'ondes ; les morceaux « GRAI », « TEMP », « ETIQ », « TABL », « PR01 » à « PR16 », lus et écrits par `fson_…`, chacun avec son essai (abîmé, coupé, d'avant, d'après).
- **Les samples d'un projet** (`samples.c`) : le second sample de chaque piste et celui de chaque fût se chargent comme le premier, comptés dans le même plafond ; `samples_second(piste)`, `samples_fut(fut)`, `samples_tempo(piste)`. Rien n'est encore donné au synthé : E10 et E13 le feront.
- **La carte** (`stockage.c`, `plateforme.h`) : la liste des sons donne aussi l'étiquette, le favori et la date ; renommer, dupliquer, supprimer un son ; marquer un favori, écrire une étiquette ; `coque_demander`, sans effet hors de l'iPhone. Les ports : `faux_ds.c`, la 3DS.
- **L'ensemble** : le miroir passe en version 3 ; l'état du chef porte le projet 9. Un miroir qui n'est pas une machine forte joue d'un trait. `box/jni/spectateur.c` suit, `box/essais` à 0 échec.
- À savoir : E04 change `synthe.h` et le rendu en même temps que toi : n'y touche pas, et n'appelle aucune de ses entrées. E01 change `ui.c` : n'y touche pas non plus.
- Fichiers : `source/coeur/commun.h`, `sample.h`, `fichier_son.*`, `projet.*`, `ensemble.*`, `envoi.*` ; `source/ds/samples.*`, `stockage.c`, `plateforme.h` ; `essais/essais.c`, `carte.c`, `fichier_son.c`, `samples_projet.c`, `faux_ds.c` ; `3ds/source/` ; `box/jni/spectateur.c` ; `morceaux/sds.py`.
- Fini quand : `make`, `make -C labo` sans avertissement ; `make -C essais` et `make -C labo/essais` à 0 échec ; un projet 8 et un `.son` 1 d'avant relus à l'identique ; un `.son` 1 écrit par le nouveau code relu par l'ancien (l'essai garde un fichier de référence) ; ce que la ROM de TakoTakt DS a gagné en mémoire, dit.

### E01 · Les accroches de l'interface de TakoTakt DS : Fable 5.2, `high`, L
- Après : rien.
- **Rien ne change à l'écran.** Tu prépares `ui.c` pour que six fiches y travaillent sans se croiser : les six fragments des noms convenus, vides, chacun avec son mode d'emploi en tête (les fonctions qu'il doit fournir : les bornes, la lecture, l'écriture, le nom et le texte de ses champs ; son dessin ; son toucher ; ses boutons ; sa tâche à chaque image ; sa part de la vue du miroir), et leurs appels posés aux bons endroits de `ui.c`.
- **Tout ce qu'elles ajouteraient au même endroit, réservé** : dans `ui_ids.h`, les champs (une plage par lot, dont `GRAIN_OCTETS` champs pour le nuage), les boutons, les genres d'éléments (le second carré XY), les gestes (le gel, le bégaiement) ; dans la vue du miroir, une zone par lot (`ENS_VUE` grandit d'un multiple de 64) ; dans `appuyer`, `bornes`, `champ_lire`, `champ_ecrire`, `champ_nom`, `champ_texte`, le renvoi vers le fragment.
- **Les places** : où l'onglet Grain entre dans la page Son d'une piste à sample (un septième onglet, ou une seconde page de Sample : à toi de trancher, aucune cible sous 24 × 22) ; où le fût choisit son sample ; où la page Pas montre la place d'un pas ; où Live › Gestes loge un second carré et deux gestes ; où Réglages loge trois lignes de plus. Chaque place est posée vide, avec son appel.
- **Les essais** : `essais/interface.c` inclut les six `interface_<lot>.h`, vides ; `essai_cibles` passe par eux.
- Fichiers : `source/ds/ui.c`, `ui_ids.h`, `ui.h`, les six fragments, `essais/interface.c`, les six essais ; `source/coeur/ensemble.h` pour la seule ligne d'`ENS_VUE` (E00 a le reste du fichier : dis-le dans ta note).
- Fini quand : `make` sans avertissement ; `essais/interface` et `essais/liste` aux mêmes chiffres qu'avant, 0 échec, 0 écart ; les captures inchangées ; un champ et un bouton d'essai posés dans un fragment marchent sans toucher `ui.c` (essayé, puis retirés).

### E02 · Les accroches du Lab : Fable 5.2, `high`, L
- Après : rien.
- **Rien ne change à l'écran ni au son.** Tu réserves dans `labo.h` et dans la table des réglages tout ce que les fiches d'après règlent : le nuage de la prise (un réglage par octet utile du bloc, mêmes noms en anglais : SIZE, DENSITY, POSITION, SPEED, FREEZE, les quatre SPRAY, SHAPE, WINDOW…), les huit réglages du module GRAIN de PUSH (son interrupteur compris), SLICES (leur nombre, aux attaques ou en parts égales), LENGTH qui va jusqu'à 60 s sur une machine forte. Chacun a son nom, ses bornes, son départ, son texte, son aide. La recette passe en version 2 ; la 1 se relit.
- **Un sixième module de PUSH** : `MODULE_GRAIN`, six interrupteurs dans PUSH, six carrés en haut, « six » dans EXPORT › FORM, sa ligne dans `VOIX_PRISES`, sa prise dans `moteur.c` (branchée quand `moteur/nuage.h` est là, sans effet sinon). Éteint, tout est comme avant.
- **Les pages** des noms convenus, posées vides avec leur signature et leur essai vide ; les sous-pages de REC s'ouvrent de REC, celles d'EXPORT et de NEW de leur lieu. `page_t` reçoit le pincement (`pincer`), que le socle appelle quand la coque le dit ; sur la DS, jamais.
- **La prise** : `prise_freq()` et `prise_trames_max()` remplacent `PRISE_FREQ` et `PRISE_TRAMES_MAX` partout où une page, une vue ou le modèle comptent en trames (elles rendent les valeurs d'aujourd'hui) ; `micro_ecouter()` dans `micro.h`, la DS, le faux micro et l'iPhone ; `lab_micro_freq()` dans la bibliothèque du Lab ; `pince_lire` et `coque_demander` sans effet pour la ROM (`labo/source/ds/`) et, pour le pincement, un faux dans les essais.
- Fichiers : `labo/source/labo.h`, `modele/reglages.c`, `modele/son.*`, `modele/historique.c`, `moteur/moteur.*`, `ui/pages.*`, `ui/haut.c`, `ui/pages/push_accueil.c`, `export_form.c`, les pages neuves et leurs essais, `ds/micro.h`, `ds/micro.c`, un `ds/coque.c` neuf, `labo/essais/faux_micro.c`, un `faux_pince.c` neuf, `ios/TakoTaktLab/micro.c` ; dans les pages et les vues de la prise, seulement le remplacement des deux constantes.
- À savoir : E03 écrit en même temps que toi `pince_lire` et l'appel de `lab_micro_freq` pour l'iPhone : l'app ne se lie qu'une fois vos deux branches fusionnées, c'est le pilote qui le vérifie.
- Fini quand : `make -C labo` sans avertissement ; `make -C labo/essais` à 0 échec, aux mêmes chiffres ; les captures inchangées, sauf PUSH et le haut (six modules), regardées ; un son d'avant (recette 1) rouvert à l'identique.

### E03 · La coque : pincer, le micro à 32 kHz, importer, partager : Opus 5.6, `high`, M
- Après : rien.
- **Pincer** : deux doigts sur l'écran du bas, dans le Lab seulement, ne sont plus un stylet et une touche : `lab_pince` suit leur écart et leur milieu, `pince_lire` les donne au Lab (les signatures des noms convenus) ; un seul doigt reste le stylet. `lab_casque` : un casque est-il branché.
- **Le micro** livre la fréquence que demande `lab_micro_freq()` (16 364,25 ou 32 728,5 Hz ; E02 l'écrit dans la bibliothèque du Lab en même temps que toi : d'ici la fusion, ton essai en pose une), toujours par son propre moteur (ne pas revenir sur le correctif du 25 décembre).
- **Importer** (`coque_demander`) : le sélecteur de fichiers d'iOS pour un son, ou pour un dossier ; chaque fichier (WAV, AIFF, MP3, M4A) est récrit en WAV 16 bits dans `takotakt/import/`, à sa fréquence, les deux canaux gardés. **Partager** : la feuille de partage pour un fichier de la carte.
- La demande vient du fil de la console ; elle passe au fil principal sans attendre, comme la mise à jour (`maj.c`).
- Fichiers : `ios/TakoTaktDS/Console.swift`, `Son.swift`, `Micro.swift`, `App.swift`, un `Coque.swift` et un `coque.c` neufs, `Pont.h`, `console.c`, `console.h`, `ios/Info.plist`. Le simulateur : oui.
- Fini quand : l'app se construit et s'ouvre dans le simulateur, les deux jeux comme avant ; `essais/iphone` et `essais/deux_jeux` à 0 échec, avec un essai de la demande (la coque faite par l'essai, comme pour la mise à jour) ; dans le simulateur, un WAV choisi arrive dans `takotakt/import/`.

### E04 · Le moteur de grains : Opus 5.6, `xhigh`, L
- Après : rien.
- **Un nuage** : des grains tirés d'une source, chacun avec sa place, sa taille, sa hauteur, son côté, son niveau, sa forme et son sens, d'après le bloc des noms convenus : tous ses octets, la tête de lecture à sa vitesse, le gel, la fenêtre, les intervalles, les hasards (une graine qu'on peut reposer : deux rendus du même nuage sont les mêmes à l'échantillon), la densité libre ou donnée par le tempo, jusqu'à 200 grains. Lus finement, comme `lire_fin`.
- **Deux sources** : un sample (et un second, mêlé grain par grain) ; un anneau qu'on remplit à mesure.
- **Dans le synthé**, sur une machine forte seulement : une voix d'une piste en `G_LECTURE` 1 lit son sample par un nuage (un par note, ou un seul pour la piste) ; le filtre, les enveloppes, le LFO et l'écho agissent dessus comme avant ; le LFO, l'enveloppe de modulation et la vélocité poussent la place et la taille. Les entrées des noms convenus : les cinq tiennes faites, les cinq autres posées vides.
- **Les cinq nuages tout faits** (Gel, Pluie, Essaim, Nappe, Bégaiement) : `grain_prereglage(n, bloc)`, et `grain_defaut(bloc)`.
- **Essais** (`essais/grain.c`, compilé avec `-DNB_VOIX_MAX=32`) : un sinus gelé reste un sinus à sa fréquence ; à vitesse 150 et sans hasard, le nuage redonne le son à moins de 1 dB ; la densité et la taille se retrouvent dans l'enveloppe ; la dispersion de hauteur dans le spectre ; aucune trame hors des bornes sur des milliers de graines ; rien n'est lu hors du sample ; ce que coûtent 16, 48, 100 et 200 grains sur le Mac, dit.
- À savoir : E00 change `sample.h` en même temps que toi (seize zones, le cycle d'une table) : n'y touche pas. La ROM de TakoTakt DS ne calcule rien de plus : son code ne change que par les entrées vides (`arm-none-eabi-objdump -d build/takotakt.elf` avant et après ; dis ce qui a bougé).
- Fichiers : `source/coeur/grain.h`, `grain.c`, `synthe.c`, `synthe.h`, `synthe_interne.h`, `rendu.itcm.arm.c`, `essais/grain.c`, et son bloc dans `essais/Makefile`, juste avant la règle de `sample`.
- Fini quand : les essais ci-dessus à 0 échec, `make -C essais court` à 0 échec, `make` et `make -C labo` sans avertissement.

### E05 · Les outils du temps : étirer, transposer, accorder, le tempo : Opus 5.6, `high`, L
- Après : rien.
- Des fonctions qui prennent une prise (16 bits, mono, sa fréquence) et en rendent une autre, par étapes : **étirer** (50 à 200 %, la hauteur gardée), **transposer** (±12 demi-tons, la durée gardée, le timbre d'une voix gardé), **accorder** (des grains posés sur les périodes de la note : étirer et transposer une voix sans flou), **le tempo** d'une boucle (ses battements par minute, son nombre de temps) et l'étirement qui la met sur un nombre entier de mesures, **rééchantillonner** d'une fréquence à une autre (finement).
- Essais (`labo/essais/outils_temps.c`) : un sinus étiré garde sa fréquence à un centième près et prend la durée voulue ; transposé, l'inverse ; une suite de clics à 120 par minute est retrouvée à ±0,5 ; une voix de synthèse garde ses formants ; rien hors des bornes.
- Fichiers : `labo/source/modele/outils_temps.h`, `outils_temps.c`, `labo/essais/outils_temps.c`.
- Fini quand : ses essais à 0 échec, `make -C labo` sans avertissement (le fichier se compile pour la DS, vide hors d'une machine forte).

### E06 · Les outils du spectre : nettoyer, étaler, la table d'ondes : Opus 5.6, `high`, M
- Après : rien.
- **Nettoyer** : le souffle appris sur le silence du début, ôté sans abîmer le son ; un coupe-bas pour ce qui ronfle. **Étaler** : une prise étirée de 10 à 100 fois par son spectre, en nappe immobile. **La table d'ondes** : une prise découpée en cycles d'une période (256 trames chacun, jusqu'à 64), qui se suivent sans saut.
- Essais (`labo/essais/outils_spectre.c`) : un sinus dans du bruit ressort avec 12 dB de bruit en moins et son niveau gardé à 1 dB ; un son étalé garde son spectre moyen ; chaque cycle de la table commence et finit au même point.
- Fichiers : `labo/source/modele/outils_spectre.h`, `outils_spectre.c`, `labo/essais/outils_spectre.c`.
- Fini quand : comme E05.

### E07 · TakoTakt DS rendu hors temps réel, et le WAV : Opus 5.6, `high`, M
- Après : rien.
- **Le WAV** (`source/coeur/wav.h`) : écrire (16 bits, un ou deux canaux, la fréquence qu'on donne) et lire (8, 16, 24 bits et flottant, toute fréquence), par blocs.
- **Rendre le projet sans l'entendre** (`source/ds/rendu_projet.h`, machine forte seulement) : une piste, la batterie ou tout le morceau, sur 1, 2 ou 4 mesures, ou le morceau entier (le set de Live : ses scènes, dans l'ordre), calculé aussi vite que la machine peut, par tranches pour que l'écran suive, dans un WAV de `takotakt/rendus/` ou de `takotakt/import/`. La lecture en cours s'arrête d'abord ; le son en direct se tait pendant ce temps et reprend après, sans décrochage, l'heure des trames juste (voir `audio_reprise`).
- Essais : dans `essais/iphone.c`, un rendu de quatre mesures de la démo égale, à l'échantillon, ce que la même démo joue en direct ; après lui, la lecture repart, 0 décrochage, la session du faux Mac tient.
- Fichiers : `source/coeur/wav.h`, `wav.c`, `source/ds/rendu_projet.h`, `rendu_projet.c`, `ios/TakoTaktDS/son.c`, `essais/iphone.c`, `essais/wav.c` et son bloc dans `essais/Makefile`, juste après celui de `fichier_son` ; `rendu_projet.c` dans les exceptions de la cible `TakoTaktLab` du projet Xcode.
- Fini quand : ses essais à 0 échec, `make` sans avertissement.

### La vague 1

### E10 · TakoTakt DS : l'onglet Grain : Opus 5.6, `high`, L
- Après : E00, E01, E04.
- **Une piste à sample choisit sa lecture** : d'un trait, par grains, en table d'ondes (si son fichier en est une) ; et son sens (à l'endroit, à l'envers, un pas sur deux). Par grains, l'onglet Grain montre le nuage : tous les réglages du bloc, par pages de huit cases, les plus joués d'abord (taille, densité, place, vitesse, gel, les quatre hasards) ; les cinq nuages tout faits ; le second sample (choisi dans la vue des sons) et son mélange. En haut : l'onde, la fenêtre, la tête de lecture.
- **Le projet joue** : `seq_appliquer` donne au synthé le nuage, le sens et le second sample de chaque piste (un membre et un miroir aussi) ; la tâche du fragment donne au synthé les samples que `samples.c` a chargés.
- **Sur la DS** : l'onglet n'existe pas ; un projet à nuages joue d'un trait, et un message le dit une fois à l'ouverture.
- À savoir : E12 ajoute aussi à `sequenceur.c` dans cette vague (ses décisions du miroir) : toi, seulement `seq_appliquer`.
- Fichiers : `source/ds/ui_grain.h`, `essais/interface_grain.h`, `source/coeur/sequenceur.c`.
- Fini quand : `make` sans avertissement ; `make -C essais` à 0 échec ; un essai d'interface qui règle un nuage au stylet et aux touches et l'entend (plus de voix, un autre son qu'un trait) ; le miroir montre le même onglet ; les captures regardées.

### E11 · Le lecteur : à l'envers, la table d'ondes : Opus 5.6, `high`, M
- Après : E00, E04.
- **À l'envers** (`synthe_envers`) : la voix lit son sample depuis sa fin, la boucle aussi ; un pas sur deux : le sens change à chaque note. **La table d'ondes** (`G_LECTURE` 2) : la voix tient un cycle de la table et passe au voisin sans saut ; `G_PLACE` dit lequel, le LFO et l'enveloppe le poussent. **La DS suit** les deux, hors de sa mémoire rapide (`RAREMENT`) ; sur une machine forte, lecture fine.
- Essais (`essais/sample.c`, `essais/grain.c`) : un sample lu à l'envers est le même, retourné, à l'échantillon ; une table de sinus et de carrés passe de l'un à l'autre sans marche ; rien hors des bornes.
- À savoir : E12 (le bégaiement, à la sortie) et E13 (la batterie) ajoutent aux deux mêmes fichiers du cœur dans cette vague : toi, le lecteur seul, tes ajouts groupés.
- melonDS : oui (`make BANC=1` avant et après : une voix de sample ne coûte pas plus ; la mémoire rapide n'a pas grandi).
- Fichiers : `source/coeur/rendu.itcm.arm.c`, `synthe.c`, `synthe_interne.h`, `essais/sample.c`.
- Fini quand : ses essais et `make -C essais` à 0 échec ; `make` et `make -C labo` sans avertissement ; les mesures dites.

### E12 · Live : le nuage au doigt, le gel, le bégaiement : Opus 5.6, `high`, M
- Après : E01, E04.
- **Live › Gestes** gagne un second carré, à côté du filtre : de gauche à droite la place dans le son, de bas en haut la taille des grains, sur les pistes visées ; le doigt posé gèle, levé il relâche (`synthe_grain_geste`, sans toucher au projet). Deux gestes à tenir : **Gel**, et **Bégaiement** (les dernières trames sorties se répètent, de la double croche à la triple ; `synthe_begayer`, que tu écris dans le cœur, sur une machine forte).
- **Le miroir** les entend : ces gestes passent par `decider`, comme le roulement ; la box ignore une décision qu'elle ne connaît pas (`box/essais`).
- Fichiers : `source/ds/ui_nuage_live.h`, `essais/interface_nuage_live.h`, `source/coeur/sequenceur.c` (tes décisions, groupées), `rendu.itcm.arm.c` et `synthe.c` (le bégaiement seul).
- Fini quand : `make -C essais` à 0 échec ; un essai qui tient le carré, puis Bégaiement, et compare le son au spectre ; l'écran du miroir égal à celui du chef.

### E13 · La batterie en samples, l'étouffement : Opus 5.6, `high`, M
- Après : E00, E01, E04.
- **Un fût joue un sample** (`synthe_fut_sample`) à la place de son modèle : sa première zone, d'un coup, à sa fréquence ; son volume, son envoi vers l'écho, ses frappes multiples comme avant. La page Son de la batterie : après les modèles du fût, « Sample », qui ouvre la vue des sons. **L'étouffement** (`synthe_etouffe`) : une frappe coupe, en quelques millisecondes, les fûts du même groupe. **La DS suit.**
- Fichiers : `source/ds/ui_futs.h`, `essais/interface_futs.h`, `source/coeur/rendu.itcm.arm.c` et `synthe.c` (la batterie seule), `batterie.h`.
- melonDS : oui (`make MESURE=2` : la démo ne coûte pas plus).
- Fini quand : `make` sans avertissement ; `make -C essais` à 0 échec ; un essai où un kick de la carte remplace le modèle et s'entend, à l'échantillon ; un charley fermé coupe l'ouvert ; un projet d'avant joue comme avant.

### E14 · La prise à la mesure de l'iPhone : 32 kHz, 60 s : Opus 5.6, `high`, L
- Après : E00, E02, E03.
- Sur une machine forte, **la prise est à 32 728 Hz et dure jusqu'à 60 s** (LENGTH : 2, 4, 8, 15, 30, 60 s) : ses tampons se réservent à sa taille, plus rien n'est fixe ; l'analyse (le silence, la note, la boucle, l'écrêtage) compte en secondes, pas en trames ; la cuisson donne un sample à 32 kHz ; START, END et LOOP AT vont jusqu'au bout. Le fichier : « PR01 » dès que la prise sort de ce que « PRIS » sait dire. Sur la DS, rien ne change : 16 kHz, 8 s, et une prise trop longue pour elle se refuse en le disant.
- Essais : ceux de la prise (`prise`, `prise_cuite`, `parcours`, `carte`) repassent tels quels à 16 kHz, puis à 32 kHz avec un faux micro à 32 kHz : la même note à 3 centièmes près, la même boucle à 2 ms près, le même silence coupé ; une prise de 60 s enregistrée, rouverte, à l'octet.
- Fichiers : `labo/source/modele/prise.*`, `prise_cuite.*`, `carte_sons.c` (la prise seule), `ui/pages/record.c`, `synth_rec.c`, `ui/vues/prise.c`, `ios/TakoTaktLab/micro.c`, `labo/essais/faux_micro.*`, `prise*.c`.
- Fini quand : `make -C labo` sans avertissement ; `make -C labo/essais` à 0 échec ; `essais/deux_jeux` : la prise de l'app est à 32 kHz et TakoTakt DS la joue.

### E15 · GRAIN, sixième module de PUSH, et le micro dans le nuage : Opus 5.6, `high`, L
- Après : E02, E04.
- **GRAIN** (`moteur/nuage.h`) : ce que joue le Lab, oscillateurs compris, entre dans un anneau et en ressort en nuage (ses huit réglages : la taille, la densité, la dispersion, l'intervalle, la largeur, le gel, le retour, le mélange), avant CHORUS et SPACE ; au rendu aussi, deux fois le même à l'octet. Sa page : un graphe du nuage, ses cases.
- **Le micro dans le nuage** : dans la page GRAIN, une source de plus, le micro (`micro_ecouter`), tant qu'on la tient allumée ; le Lab ne se tait pas. Au haut-parleur, le son reviendrait dans le micro : le mélange reste sous un plafond tant qu'aucun casque n'est branché (`lab_casque`), et c'est écrit à l'écran.
- Fichiers : `labo/source/moteur/nuage.h`, `nuage.c`, `ui/pages/push_grain.c`, `labo/essais/pages/push_grain.c`, `labo/essais/nuage.c`.
- Fini quand : `make -C labo/essais` à 0 échec ; un essai où GRAIN gelé tient une note après qu'elle est lâchée ; le rendu d'un son à GRAIN relu contre le direct (comme `essais/rendu.c`) ; la capture regardée.

### E16 · Le Lab : la source en grains : Sonnet 5.6, `high`, M
- Après : E00, E02, E04.
- **Une prise se lit par grains** dans le Lab comme dans TakoTakt DS : la page `synth_rec_grain` (ouverte de REC) règle le bloc du nuage, par pages de huit cases ; la fenêtre et la place se posent au stylet sur l'onde ; les cinq nuages tout faits. Le moteur du Lab donne le bloc au synthé (`synthe_grain`) ; enregistré, le son porte « GRAI » : TakoTakt DS le joue en nuage sans rien régler.
- Fichiers : `labo/source/ui/pages/synth_rec_grain.c`, son essai, `modele/carte_sons.c` (« GRAI » seul), `moteur/moteur.c` (le bloc donné au synthé, groupé).
- Fini quand : `make -C labo/essais` à 0 échec ; un essai qui règle un nuage, enregistre, rouvre, retrouve le bloc ; la capture regardée.

### E17 · Le Lab : les outils de la prise : Sonnet 5.6, `high`, M
- Après : E02, E05, E06.
- **TOOLS** (`synth_rec_outils`, ouverte de REC) : STRETCH, PITCH, FIT TO TEMPO (le tempo trouvé, le nombre de mesures, le tempo de PLAY), CLEAN. Chacun récrit la prise gardée, par étapes, l'écran disant où il en est (`attente`) ; HISTORY revient en arrière ; FIT TO TEMPO note le tempo de la boucle pour « TEMP ». Hors d'une machine forte, la page dit que l'outil demande l'iPhone.
- Fichiers : `labo/source/ui/pages/synth_rec_outils.c`, son essai, `modele/historique.c` (la prise d'avant gardée pour y revenir, groupé).
- Fini quand : `make -C labo/essais` à 0 échec ; un essai par outil, de la page à la prise récrite et retour par HISTORY ; la capture regardée.

### La vague 2

### E20 · Le grain dans le séquenceur : Opus 5.6, `high`, M
- Après : E10, E17.
- **Calé sur le tempo** : `G_TEMPO` range les grains sur une division du pas, swing compris ; le tempo qui change les suit (`synthe_grain_tempo`). **La place par pas** : la page Pas d'une piste à nuage gagne une case, la place du pas ; le séquenceur la donne avec la note (`synthe_grain_place`), par `decider` : un miroir et une session ouverte l'entendent à l'heure. **Les boucles qui suivent le tempo** : une piste dont le sample porte « TEMP » et `G_SUIVRE` règle la vitesse du nuage sur le tempo du projet, et repart au premier temps.
- Fichiers : `source/ds/ui_sequence.h`, `essais/interface_sequence.h`, `source/coeur/sequenceur.c`, `essais/essais.c`.
- Fini quand : `make -C essais` à 0 échec ; un essai où une boucle de 120 jouée à 90 garde sa hauteur et tombe sur les temps à 2 ms près ; les places des pas retrouvées dans le son.

### E21 · Rendre et reprendre, l'écho granulaire : Opus 5.6, `high`, M
- Après : E01, E04, E07.
- **Réglages › Projet** : « Rendre en WAV » (le morceau entier ; la barre du rendu, Annuler ; à la fin, le poids, et Partager par `coque_demander`) ; « Reprendre dans le Lab » (une piste, la batterie ou tout, sur 1, 2 ou 4 mesures : le WAV va dans `takotakt/import/`, et un message dit de glisser vers le Lab). **Réglages › Lecture** : l'écho granulaire, quatre cases (l'intervalle, la part, la taille, le gel) ; `synthe_echo_grain`, que tu écris dans le cœur : les répétitions de l'écho repassent par un nuage. Sur la DS, ces lignes n'existent pas.
- Fichiers : `source/ds/ui_rendus.h`, `essais/interface_rendus.h`, `source/coeur/rendu.itcm.arm.c` et `synthe.c` (l'écho seul).
- Fini quand : `make -C essais` à 0 échec ; un essai qui rend la démo au stylet et relit le WAV ; l'écho à une octave retrouvé au spectre ; des zéros dans les quatre octets : l'écho d'avant, à l'échantillon.

### E22 · La bibliothèque dans TakoTakt DS : Sonnet 5.6, `high`, M
- Après : E00, E01.
- **La vue des sons** : un premier toucher fait entendre sans rien donner à la piste, un second (ou A) donne ; une étoile par son, les favoris d'abord ; le tri par nom ou par date ; la recherche au clavier ; la famille Carte rangée par étiquette ; ⋯ sur un son de la carte : renommer, dupliquer, supprimer (à toucher deux fois), changer d'étiquette. Le miroir montre la liste de son chef.
- Fichiers : `source/ds/ui_sons.h`, `essais/interface_sons.h` ; dans `ui.c`, la vue des sons seule (`vue_sons`, `lister_sons`, `donner_son`).
- Fini quand : `make -C essais` à 0 échec ; un essai par geste ; un son renommé garde sa piste ; les captures regardées.

### E23 · Le Lab : tranches, plusieurs prises, kit : Opus 5.6, `high`, L
- Après : E00, E02, E14.
- **Tranches** (`synth_rec_tranches`) : la prise coupée aux attaques ou en parts égales (2 à 16), les coupes à retoucher au stylet ; cuite, chaque tranche est une zone sur sa note, jouée telle quelle. **Plusieurs prises** (`synth_rec_prises`) : un son garde jusqu'à 16 prises ; rangées par hauteur, chacune une zone transposée (chanter Do, Mi, Sol) ; ou en kit, chacune sur sa touche. REC règle la prise choisie. Le fichier : « PR01 » à « PR16 », la recette dit le rôle de chacune. TakoTakt DS joue le sample cuit sans rien savoir de plus, la DS aussi s'il tient dans sa mémoire.
- Fichiers : `labo/source/modele/prise_cuite.*`, `carte_sons.c` (les prises), `modele/son.*` (la recette des prises), `ui/pages/synth_rec_tranches.c`, `synth_rec_prises.c`, leurs essais.
- Fini quand : `make -C labo/essais` à 0 échec ; un break de synthèse de huit coups coupé en huit, chaque coupe à 3 ms près ; un kit de quatre prises enregistré, rouvert à l'octet, joué par TakoTakt DS (`essais/deux_jeux`, que le pilote passe).

### E24 · Le Lab : les rendus du grain : Opus 5.6, `high`, L
- Après : E05, E06, E11, E16.
- **EXPORT rend un nuage** : une tête, puis une boucle qui se referme (la graine reposée, le fondu de couture qui existe), sur ses zones : la DS joue le résultat. **CLOUD** (`export_grain`) : **PAD**, un bouton qui fait d'une prise une nappe (grains longs, dispersion, boucle sans couture) ; **SMEAR**, l'étirement extrême d'E06 ; **WAVETABLE**, la prise en table d'ondes, enregistrée avec « TABL » ; **VOICE GRAINS**, les grains accordés d'E05 ; **SECOND SOUND**, un autre son de la carte dont le nuage tire aussi ses grains.
- Fichiers : `labo/source/moteur/rendu_sample.*`, `ui/pages/export_grain.c`, son essai, `labo/essais/rendu.c`.
- Fini quand : `make -C labo/essais` à 0 échec ; deux rendus d'un nuage identiques à l'octet, la couture sans saut ; une nappe rendue relue par TakoTakt DS contre ce que le Lab a calculé ; la capture regardée.

### E25 · Le Lab : importer, le zoom au pincement : Sonnet 5.6, `high`, M
- Après : E03, E05, E07, E14.
- **IMPORT** (`sound_import`, sous NEW) : les WAV de `takotakt/import/` (ceux que la coque a convertis, ceux que TakoTakt DS a rendus), « Choose a file » et « Choose a folder » par `coque_demander` ; un fichier touché devient la prise d'un son neuf, mono, à la fréquence de la prise (`outil_reechantillonner`), et REC s'ouvre ; ALL : chaque fichier devient un son de la carte. **Le zoom** : dans REC, pincer agrandit l'onde autour des doigts (jusqu'à une trame par pixel), deux doigts qui glissent la déplacent, les poignées se posent à la trame près.
- Fichiers : `labo/source/ui/pages/sound_import.c`, son essai, `ui/pages/synth_rec.c` (le zoom), `ui/vues/prise.c`.
- Fini quand : `make -C labo/essais` à 0 échec ; un WAV de 44,1 kHz stéréo importé garde sa note à 2 centièmes près ; un pincement d'essai agrandit et une poignée se pose à la trame.

### E26 · Le Lab : CARD rangée : Sonnet 5.6, `medium`, S
- Après : E00, E02.
- CARD : l'étoile, les favoris d'abord, le tri par nom ou par date, la recherche au clavier, l'étiquette d'un son (une liste courte : Kick, Snare, Hat, Perc, Bass, Voice, Pad, Texture, Loop) écrite dans « ETIQ ».
- Fichiers : `labo/source/ui/pages/sound_card.c`, son essai, `modele/carte_sons.c` (la liste seule).
- Fini quand : `make -C labo/essais` à 0 échec ; la capture regardée.

### E27 · La coque, suite : iCloud, « Ouvrir avec », le zip : Sonnet 5.6, `high`, M
- Après : E03.
- **« Ouvrir avec »** : l'app s'annonce pour les fichiers audio ; un son envoyé par AirDrop ou depuis Fichiers arrive dans `takotakt/import/`. **Le zip** : un dossier compressé de sons s'y déplie. **iCloud** : le dossier de l'app (projets, sons, rendus) copié dans iCloud Drive quand il change, repris sur un iPhone neuf.
- **Ta branche ne se fusionne pas toute seule** : iCloud touche à la signature de l'app. Deux commits : le premier sans iCloud, que le pilote fusionne ; le second avec, qui attend que tu aies allumé iCloud pour l'app dans ton compte Apple et que `outils/publier_iphone.sh --essai` passe.
- Fichiers : `ios/TakoTaktDS/Coque.swift`, `App.swift`, `ios/Info.plist`, le projet Xcode, un fichier de droits neuf. Le simulateur : oui.
- Fini quand : l'app se construit ; un WAV ouvert « avec » l'app dans le simulateur arrive dans `import/` ; ce qui n'a pas pu être essayé d'iCloud, dit.

### La fin

### E30 · La passe d'ensemble : TakoTakt DS et l'app : Opus 5.6, `high`, M
- Après : tout.
- **Les deux jeux ensemble** (`essais/deux_jeux`) : un nuage réglé dans le Lab joué en nuage par TakoTakt DS ; une prise à 32 kHz ; un kit donné à un fût ; ce que TakoTakt DS rend arrive dans IMPORT. **La DS** : `make BANC=1`, `MESURE=1`, `MESURE=2` : rien ne coûte plus, la démo sous 80 % ; le plafond des samples recompté (`SAMPLES_OCTETS_DS`, la ligne « Memoire ») ; un projet 9 fait sur l'iPhone s'ouvre et joue. Les repères de `MESURE=2` dans melonDS : avant le plan, 56,2 % de son, 78 % au pire, 3 019 600 octets libres ; après la vague 0 (cinq fiches), 56,2 %, 77 %, 2 979 496 octets, aucun décrochage. **Les restes** des notes de passage E10 à E13, E20 à E22.
- `LISEZMOI.md`, `README.md`, `CLAUDE.md` (la carte du code, les règles neuves : le bloc du nuage, les fragments de l'interface), la page « Interface actuelle » d'`outils/maquettes.py`.
- Fini quand : `make`, `make -C essais` : aucun avertissement, 0 échec ; les mesures dans le dernier message.

### E31 · La passe d'ensemble : le Lab : Opus 5.6, `high`, M
- Après : tout.
- **Chaque page neuve** contre les règles du kit (cibles, un seul bouton plein, les gris), au stylet et aux touches seules ; les textes ; **les restes** des notes de passage E14 à E17, E23 à E26 ; un parcours de bout en bout dans `parcours.c` : importer, couper en tranches, mettre en nuage, rendre, enregistrer. `make -C labo CHARGE=1` : la DS ne décroche pas plus qu'avant.
- `labo/LISEZMOI.md`, `labo/CLAUDE.md`, la part du Lab dans `LISEZMOI.md` et `README.md`.
- Fini quand : `make -C labo`, `make -C labo/essais` : aucun avertissement, 0 échec ; les chiffres de charge dans le dernier message.

## Ce que toi seul peux vérifier

Les trois jalons sont dans la même version, la 263 : tout s'essaie d'un coup.

| Quand | Quoi |
|---|---|
| Jalon 1 | Le son des grains (le gel, la dispersion, les intervalles), le nuage au doigt, le bégaiement ; la prise à 32 kHz contre celle d'avant ; GRAIN dans PUSH ; le micro dans le nuage, au casque ; tes kicks dans la batterie. Si l'iPhone tient 200 grains sans décrocher. |
| Jalon 2 | Les grains sur le tempo, une boucle qui suit le tempo ; le WAV d'un morceau ; un fichier importé, le pincement ; les tranches d'un break ; une nappe faite d'une prise ; l'écho granulaire. |
| Jalon 3 | Sur la DS : un projet fait sur l'iPhone, la batterie en samples, un sample à l'envers, une table d'ondes. iCloud. La box, à refaire (`outils/box.sh --installer`) : le miroir a changé de version. |

## Lancer la suite (pour le pilote)

- **Le plan est fini** (25 décembre 2026) : ce qui suit reste pour mémoire, et pour un plan suivant.
- **Avant la vague 0** : la branche `sampler` depuis `claude/iphone-deux-jeux-56621e` ; dans `essais/Makefile`, `SRC_COEUR` prend tout `source/coeur/*.c` (sinon E04 et E07 ajoutent à la même ligne) et une cible `court` passe tout sauf `iphone` et `deux_jeux` ; ce plan committé.
- **Ce que l'app laisse lancer** (constaté le 25 décembre) : sur un message **tapé** par l'utilisateur, cinq sessions à la fois (dix par message) ; sur un clic d'un bouton du pilote, ou sur un tour que l'app ouvre, rien, pas même une carte que le pilote démarrerait par son numéro (« at most 10 sessions without a card after each message from the user, 5 of them working at once »), et une session finie archivée n'y change rien. Au-delà de cinq, et sur ces tours-là : une carte par fiche, que l'utilisateur démarre d'un clic.
- **Lancer une fiche** : seulement sur un tour ouvert par un message de toi (sur un tour que l'app ouvre, elle refuse tout lancement : il ne reste que les cartes). Une session neuve, son worktree coupé de `sampler`, le modèle et l'effort de sa ligne ; sa consigne tient en une phrase (« Fais la fiche Exx de `PLAN-SAMPLER.md` ») et rappelle ce qui a changé depuis que le plan est écrit. Cinq à la fois sans carte (dix par message de toi), celles du chemin le plus long d'abord ; les trois autres en cartes (`own_initiative`). Une carte ne garde pas `source_branch` : son worktree part de la branche de départ du pilote (`labo`), sa consigne commence donc par `git merge --ff-only sampler`. Sans clic, le pilote retire la carte et lance la fiche à son réveil suivant.
- **À la fin d'une vague** : lire les derniers messages et les notes de passage ; fusionner dans le worktree du pilote, puis `git branch -f sampler HEAD` (`sampler` n'est sortie dans aucun worktree : elle suit la branche du pilote), les socles d'abord (E00, puis E04, puis E01 et E02) ; à chaque fusion, seulement ce que la fusion touche, pas à pas sous le verrou commun (« La machine passe avant « fini » ») ; la passe entière une seule fois, toutes les fiches de la vague fusionnées et plus rien ne tournant (`make`, `make -C labo`, `make -C essais`, `make -C labo/essais`, la box, l'app dans le simulateur, la ROM dans melonDS) ; puis la vague suivante.
- **Après les vagues 1, 2 et 3**, sur ton mot : pousser `sampler`, publier l'app (`outils/publier_iphone.sh`) ; après la 3, les ROM, la 3DS et la box aussi.
- Une fiche qui échoue repart un cran d'effort au-dessus, seule, pendant que le reste avance si rien ne l'attend.
- Tenir « Où on en est » à jour à chaque fusion.
