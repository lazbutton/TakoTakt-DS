# Plan : TakoTakt Lab

Le Lab est une ROM de DS à part : un éditeur de sons. On y façonne un son avec les 40 réglages du synthé de TakoTakt DS, puis avec cinq modules que seul le Lab calcule ; on peut partir d'une prise au micro de la DS ; on l'enregistre sur la carte, où TakoTakt DS le reprend, en patch s'il tient dans ses 40 réglages, en sample sinon. Sombre, monochrome, minimal ; ses textes sont en anglais.

Ses écrans sont décidés : la toile « Maquettes TakoTakt Lab » (47 planches), faite par `outils/maquettes_labo.py`. **Les maquettes font foi.**

Ce plan le construit le plus vite possible : **24 fiches en quatre vagues, huit sessions à la fois au plus**. Chaque fiche est une session Claude Code : son worktree part de la branche `labo`, elle committe sur sa branche, le pilote vérifie, fusionne dans `labo` et lance la suite. Les fiches **L00 à L39** sont à ce plan.

## Où on en est (24 décembre 2026, 23 h 45)

- **Fusionnées dans `labo` : vingt-trois fiches sur vingt-quatre** : L00 à L05, L10 à L23, L30 à L32. Il reste L24. Toutes les pages du Lab sont là, et les deux parcours des planches vont au bout dans un essai (un son poussé, de « Pad chaud » à « Aurora » rouvert de la carte ; une prise, de Record à sa réouverture). Sur l'ensemble : `make -C labo` sans avertissement, `make -C labo/essais` à 0 échec (treize programmes ; `interface` : 2 585 920 vérifications, `parcours` : 1 539 651 sur 5 088 images).
  - `make` et `make -C labo` sans avertissement ; `make -C essais` à 0 échec (onze programmes, dont `samples_projet` : 2 294) ; `make -C labo/essais` à 0 échec (huit programmes : `interface` 617 405 vérifications sur 3 636 images, `vues` 339 946, `prise_cuite` 12 725, `rendu` 9 734…).
  - Après un changement d'options (`SAMPLES` allumé dans TakoTakt DS), `make` garde les objets d'avant et ne se lie plus : effacer `build/takotakt` d'abord.
- **Ce que la ROM du Lab fait** : tout ce que montrent les planches, page par page : charger un son d'usine ou celui d'une piste d'un projet, le façonner (SYNTH, PUSH), prendre une prise au micro et la boucler, écouter par une phrase ou au clavier, revenir en arrière, rendre en sample, écouter le sample contre le Lab, enregistrer sur la carte, rouvrir. Reste : le parcours de bout en bout (L23), puis la passe d'ensemble (L24).
- **TakoTakt DS a changé** (L30, L31, L32) : la famille Carte dans la vue des sons ; un patch du Lab se choisit, un sample aussi (son poids, ce qui reste au projet ; trop lourd ou illisible : dit, et refusé) ; une piste à sample a sa page Son (Osc devient Sample : l'onde, le début de la boucle, les zones) ; **le projet passe en version 8** (une ROM d'avant ne le relit pas) et **le miroir en version 2** (la DS, l'iPhone, la 3DS et la box doivent être de la même version). Sur l'ensemble : `make` sans avertissement, `make -C essais` à 0 échec (l'essai de l'iPhone, qui compte le temps réel, a échoué une fois sous la charge et passe seul). Restent : les zones et la boucle se lisent mais ne se règlent pas ; FM et la largeur du LFO se règlent sans effet sur un sample ; il ne reste que 3 octets dans la vue du miroir ; aucun `.son` écrit par la ROM du Lab n'a encore été lu par TakoTakt DS ; ni l'app Xcode ni la 3DS n'ont été construites. À voir avant de fusionner dans `main` : l'Atelier lit-il un `.sds` de version 8 ?
- **Mesuré dans melonDS** (L00, sur la vague 0, l'accord d'essai de trois notes) : rien d'allumé 29 % ; les trois effets ensemble +24 points (CHORUS 8, SPACE 14, TONE 7), MOTION 6 ; une voix de la pile 4,3 à 5 points. **Le direct tient 15 voix sans effet, 9 avec tout allumé** ; le garde-fou arrive après coup (31 décrochages en entrant dans STACK à 7 voix) : il faut au direct une limite fixe, d'après ces chiffres (L24).
- **Mesuré pour TakoTakt DS** (L31) : 14 voix de deux scies à 49,6 % comme avant ; la démo à 56,2 % pour le son et 78 % au pire (56,4 et 78 avant) ; une voix de sample 2,9 % en mono, 4,8 en stéréo. ITCM : 29,3 Ko sur 32 dans TakoTakt DS, 30,2 dans le Lab. `outils/mesurer.sh <rom>` lit le banc et la charge au journal d'un melonDS à part, sans l'écran.
- **Le plafond des samples** : 2 048 000 octets pour un projet de TakoTakt DS (`SAMPLES_OCTETS_MAX`, compté par L31) ; un sample du Lab reste à 1 024 000 (`SAMPLES_MAX`, ce que disent les planches).
- **Le temps d'un rendu** : 23 s estimées pour quatre zones de 1 + 4 s avec trois voix et SPACE (la planche dit 10) ; la page écrit ce que dit `rendu_duree_s`.
- **Pas vu** : rien sur la console, rien écouté.
- **En cours** : L24, la passe d'ensemble, depuis 23 h 45. C'est la dernière.

Ce que la vague 0 a tranché ou trouvé, pour les suivantes (les notes de passage des fiches sont dans le dossier de notes partagé des sessions : `L00-socle.md`, `L00-mesure-push.md`, `L01-lecteur.md`, `L02-fichier-son.md`, `L03-effets.md`, `L04-micro.md`, `L05-pile-mouvement.md`, `L13-vues.md`, `L20-prise-cuite.md`, `L22-rendu.md`, `L30-famille-carte.md`, `L31-tako-sample.md`) :

- **Le micro** : GAIN reste. L'ARM7 du Lab (`labo/arm7/`) règle les quatre gains ; micro ouvert, il lit le stylet une seule fois, là où celui de BlocksDS ferait perdre des échantillons à chaque image. Une ROM d'essai en texte : `labo/arm7/essai/`.
- **Une prise vide** (rien que du souffle, `p.vide`) : l'écran de la prise dit « Nothing heard. » et ne propose qu'AGAIN (L19).
- **LOOP de REC** : Off, On, Ping, cuits par L20 ; allumer LOOP avec la boucle proposée déplace aussi END.
- **SPACE › TYPE** : Room, Hall, Plate, Cloud. **TONE › LEVEL** : Auto, « As is ». SPACE calcule un bloc sur deux et sa queue s'arrête à 8 kHz.
- **Le rendu (L22)** : à DECAY long, passer d'abord `effets_memoire()` trames (deux boucles de 4 s ne suffisent pas à 12 s) ; `synthe_boucle` arrondit déjà le LFO du patch et dit de combien ; il n'accorde que les oscillateurs : pour une prise poussée, la boucle du rendu se cale sur un nombre entier de boucles de la prise, sinon le fondu.
- **Le fichier** : tout commence par `fson_` ; FROM (planche `Sound-Card`) se lit dans la recette, pas dans l'en-tête ; on écrit à côté puis on renomme.
- **Les voix** : le direct part de 14 (`VOIX_DIRECT`), à fixer d'après la mesure (L24). Quand elles manquent, chaque note en rend.
- **Défauts d'avant de TakoTakt DS, vus en passant, pas touchés** : une glisse vers le haut s'arrête sous la note (12 centièmes à GLISSE 80) ; un petit saut quand tout se tait sans écho ; `nom_borne` lit deux octets de trop après un nom coupé au milieu d'un caractère.
- **Hors du plan** : pendant L05, un autre défaut d'avant a été corrigé dans une session à part (passer de Poly à Mono sous un accord tenu laissait des notes sans fin) : `da24661`, arrivé dans le `main` local le 24 au soir. **Il est dans `labo`** depuis la fusion de `main` (22 h 55), avec deux retouches que git ne signalait pas, chacune gardée par un essai : la source d'un sample suit la note à laquelle on revient ; les octaves de la pile ne se taisent plus au changement de jeu.

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **1 · Un son** | Lancer la ROM du Lab, charger un son d'usine, le façonner avec les six pages de SYNTH, l'entendre, l'enregistrer en patch sur la carte. | L00, L02, L10 à L12, L14, L18 |
| **2 · Tout l'éditeur** | Les vues de l'écran du haut, l'historique, X, le tirage, les phrases et le clavier, les cinq modules de PUSH qu'on entend, une prise au micro qu'on découpe et qu'on boucle. | L01, L03 à L05, L13, L15 à L17, L19, L20 |
| **3 · Un sample** | Rendre un son poussé en sample, l'écouter contre le Lab, l'enregistrer, le rouvrir. | L21, L22, L23 |
| **4 · Dans TakoTakt DS** | La famille Carte dans la vue des sons : un patch du Lab se règle comme un autre, un sample se joue. | L30, L31, L32 |
| **5 · Fini** | La passe d'ensemble, puis ton écoute sur la console. La fusion dans `main` : sur ton mot. | L24 |

## Le bon modèle, le bon effort

Le barème des plans de l'Atelier, tel quel :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | L00 |
| Le moteur et le format, là où un cas oublié s'entend ou perd un son | Opus 5.6 | `xhigh` | L01 à L05, L22, L31 |
| Ce qu'il faut inventer, ce qu'aucune planche ne cadre | Opus 5.6 | `high` | L13, L15, L20, L23, L24, L30, L32 |
| Suivre une planche avec une logique qui existe déjà | Sonnet 5.6 | `high` | L10 à L12, L14, L16 à L19, L21 |

24 fiches : une en Fable, quatorze en Opus, neuf en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus. Le pilote est en Fable.

## Les vagues

Une vague part d'un coup, huit sessions au plus, et la suivante quand toutes ont fini et sont fusionnées : le pilote n'est réveillé qu'à ce moment-là. D'où quatre vagues, rangées pour que les deux chemins les plus longs n'attendent jamais.

| Vague | Fiche | Modèle | Effort | Taille | Après |
|---|---|---|---|---|---|
| **0** | L00 · Le socle | Fable 5.2 | `high` | L | rien |
| | L01 · Le lecteur de sample, dans le cœur | Opus 5.6 | `xhigh` | L | rien |
| | L05 · Stack et Motion | Opus 5.6 | `xhigh` | L | rien |
| | L03 · Chorus, Space, Tone | Opus 5.6 | `xhigh` | L | rien |
| | L02 · Le fichier `.son` | Opus 5.6 | `xhigh` | M | rien |
| | L04 · Le micro et la prise | Opus 5.6 | `xhigh` | M | rien |
| **1** | L22 · Le rendu en sample | Opus 5.6 | `xhigh` | L | L00, L01, L02, L03, L05 |
| | L31 · TakoTakt DS joue un sample | Opus 5.6 | `xhigh` | L | L01, L02 |
| | L13 · Les vues de l'écran du haut | Opus 5.6 | `high` | L | L00 |
| | L20 · Rec : la prise comme source | Opus 5.6 | `high` | M | L00, L01, L04 |
| | L30 · TakoTakt DS : la famille Carte | Opus 5.6 | `high` | M | L02 |
| | L15 · Rien ne se perd : History, X, Random | Opus 5.6 | `high` | M | L00 |
| | L18 · La carte : Card, Save, le clavier | Sonnet 5.6 | `high` | M | L00, L02 |
| | L21 · Export : Form, Sample, le rendu, l'écoute | Sonnet 5.6 | `high` | M | L00 |
| **2** | L23 · De bout en bout : un sample | Opus 5.6 | `high` | M | L18, L21, L22 |
| | L11 · Synth : Filter, Env | Sonnet 5.6 | `high` | M | L00 |
| | L10 · Synth : Osc, Mix | Sonnet 5.6 | `high` | M | L00 |
| | L12 · Synth : Lfo, Amp | Sonnet 5.6 | `high` | S | L00 |
| | L14 · Sound : Library, New, From a project | Sonnet 5.6 | `high` | M | L00 |
| | L17 · Push : les cinq pages | Sonnet 5.6 | `high` | M | L00 |
| | L16 · Play : Phrase, Keys | Sonnet 5.6 | `high` | M | L00 |
| | L19 · Record : les quatre écrans | Sonnet 5.6 | `high` | M | L00, L04 |
| **3** | L24 · La passe d'ensemble | Opus 5.6 | `high` | M | tout le Lab |
| | L32 · TakoTakt DS : la page Son d'un sample | Opus 5.6 | `high` | M | L30, L31 |

Deux chemins fixent la durée : L00 → L22 → L23 → L24 pour le Lab, L01 → L31 → L32 pour TakoTakt DS. La vague 1 porte donc tout ce dont L23 et L32 ont besoin ; les pages qui restent partent avec L23.

**Le temps** (une estimation, d'après le rythme de S100 à S112 le 24 décembre, pas une mesure) : deux à trois heures par vague si les fusions suivent aussitôt, soit une grosse journée, plus ce qui repart. Ce qui l'allonge : une fiche `xhigh` qui dépasse (toute sa vague l'attend), les mesures dans melonDS, le Mac qui dort.

## Les règles de ce plan

Celles de `CLAUDE.md` valent partout. De plus :

- **La branche `labo`** part de `main`. Une session committe sur sa branche et **ne pousse pas** ; le pilote fusionne dans `labo`, en local. Pousser `labo` (le dépôt est public) et fusionner dans `main` : sur ton mot.
- **TakoTakt DS ne change pas avant L30 et L31.** Ce qu'une fiche d'avant ajoute sous `source/` est sous `#if SAMPLES` (le lecteur, le fichier) ou `#if LABO` (la pile) : `make -C essais` reste à 0 échec et `build/takotakt.elf` garde le même code (`arm-none-eabi-objdump -d`, avant et après). Le Lab compile le cœur avec `-DLABO -DSAMPLES -DNB_VOIX_MAX=32`.
- **Aucun fichier commun à modifier** : le socle pose vide chaque fichier de page, de vue et d'essai, avec sa signature ; une fiche remplit les siens. Un défaut vu dans le fichier d'une autre se dit dans le dernier message, il ne se corrige pas en passant.
- **Une page porte le nom de sa planche.** Sa géométrie se recopie d'`outils/maquettes_labo.py`, dont les mesures sont en pixels de la DS ; sa capture (`labo/essais/captures/<Planche>.png`) se regarde contre la photo de la planche (`labo/maquettes/<Planche>.png`). Les polices ne sont pas les mêmes au pixel : on compare les places, les tailles, les textes, pas les pixels.
- **Les textes de l'écran en anglais**, tels que les planches les écrivent. Le code, ses commentaires et les commits en français.
- **Les essais** : une fiche passe les siens et `make -C labo/essais` ; celle qui touche `source/` ou `essais/` passe aussi `make` et `make -C essais`. Un essai nouveau se vérifie en cassant ce qu'il garde. Le pilote passe l'ensemble à la fusion, court.
- **melonDS** : seules les fiches qui le disent l'ouvrent (L00, L31, L24), une à la fois, la fenêtre devant ; si l'écran est pris ou si l'accès demande une approbation, la fiche n'attend pas : elle le dit, et le pilote mesure à la fusion. Les autres jugent sur la fausse DS et ses captures.
- **Le son calculé dans la boucle principale**, jamais dans une interruption ; aucune division ni appel dans une boucle chaude ; les `.arm.c` en ARM (le `Makefile` du Lab le force comme celui de la ROM).
- **Une fiche ne pose aucune question et n'attend aucune approbation** : elle tranche, et le dit dans son dernier message.
- **Ce qui ne se vérifie pas sans la console** (l'écoute, le micro, le toucher, la charge réelle) s'écrit en tête du dernier message de la fiche.

## Les noms convenus

```
labo/
  PLAN.md, CLAUDE.md, LISEZMOI.md     ce plan ; les règles du Lab ; le mode d'emploi du socle, qui fait foi (L00)
  Makefile                            takotakt-lab.nds (L00)
  arm7/                               l'ARM7 du Lab, s'il en faut un pour le gain du micro (L04)
  maquettes/<Planche>.png             les photos des planches (le pilote, pendant la vague 0)
  source/
    main.c, labo.h                    la boucle ; les types communs (L00)
    modele/                           sans libnds : le son en cours, la table des réglages, l'historique,
                                      la phrase, la prise, le fichier .son
    moteur/                           sans libnds : ce que le Lab calcule en plus du synthé
                                      (effets, mouvement, rendu en sample)
    ds/                               le matériel, compilé pour la DS seule : le son, le micro, la carte
    ui/kit.c, haut.c, pages.c         les éléments ; l'écran du haut ; la table des pages (L00)
    ui/pages/<page>.c                 une page de l'écran du bas
    ui/vues/<vue>.c                   une vue de l'écran du haut
  essais/
    Makefile                          chaque <nom>.c qui a un main est un programme d'essai (L00)
    faux_<nom>.c                      le faux de labo/source/ds/<nom>.c, pour le Mac
    pages/<page>.c                    l'essai d'une page sur la fausse DS
    captures/<Planche>.png            ce que la fausse DS dessine
source/coeur/sample.h (L01)           un sample en mémoire
source/coeur/fichier_son.c (L02)      le fichier .son, lu par les deux ROM
```

- **Les pages et leurs planches** :

| Lieu | Fichier de `ui/pages/` | Planches | Fiche |
|---|---|---|---|
| SOUND | `sound_library` | `Main` | L14 |
| | `sound_new`, `sound_projet` | `Sound-New`, `Sound-Project` | L14 |
| | `sound_history` | `Sound-History`, `Sound-Unsaved` | L15 |
| | `sound_card` | `Sound-Card`, `Sound-Delete`, `Sound-No-Card` | L18 |
| | `record` | `Record-Ready`, `Record-Recording`, `Record-Take`, `Record-Too-Loud` | L19 |
| SYNTH | `synth_osc`, `synth_mix` | `Synth-Osc`, `Synth-Mix`, `Synth-Mix-Take` | L10 |
| | `synth_filter`, `synth_env` | `Synth-Filter`, `Synth-Filter-Held`, `Synth-Compare`, `Synth-Env` | L11 |
| | `synth_lfo`, `synth_amp` | `Synth-Lfo`, `Synth-Amp` | L12 |
| | `synth_rec` | `Synth-Rec` | L20 |
| PUSH | `push_accueil`, `push_stack`, `push_motion`, `push_chorus`, `push_space`, `push_tone` | `Push-Off`, `Push-Stack`, `Push-Motion`, `Push-Chorus`, `Push-Space`, `Push-Tone` | L17 |
| PLAY | `play_phrase`, `play_keys` | `Play-Phrase`, `Play-Keys` | L16 |
| EXPORT | `export_form`, `export_sample` | `Export-Patch`, `Export-Sample`, `Export-Recording`, `Export-Settings`, `Export-Too-Big`, `Export-Render`, `Export-Listen` | L21 |
| | `export_save` | `Export-Name`, `Export-Replace`, `Export-Saved` | L18 |

- **Les vues** de `ui/vues/` : `onde`, `spectre`, `niveau`, `mouvement`, `champ`, `portrait`, `zones`, `rendu`, `prise` (L13). Une page demande sa vue par son nom ; vide tant que L13 n'est pas là.
- **Un réglage** a un numéro dans la table du socle : les 40 du synthé gardent leur `P_…`, ceux du Lab suivent, dans l'ordre de la planche « Où va quoi ». Une page est une liste de huit numéros au plus et un graphe. On n'écrit un réglage que par le chemin du socle (`son_regler`, entre le début et la fin d'un geste) : c'est lui que l'historique écoute.
- **La forme d'un son** se calcule, elle ne se choisit pas : un patch tant que la source est faite d'oscillateurs et qu'aucun module de PUSH n'est allumé ; sinon un sample.
- **Un sample en mémoire** (`sample_t`, L01) : sa fréquence (16 364 ou 32 728 Hz : le bus divisé par 2048 ou 1024), mono ou stéréo, une à huit zones ; par zone : la note à laquelle elle a été rendue ou prise, ses centièmes, la dernière note qu'elle joue, la tête et la boucle en trames (une boucle de 0 : le son finit), ses échantillons en 16 bits (stéréo : gauche et droite alternés). Le fichier (L02) garde les mêmes champs. Le poids se compte en octets des échantillons, dit en milliers (« 654 K ») ; le plafond d'un projet, `SAMPLES_OCTETS_MAX` de `sample.h`, vaut 1 024 000 tant que L31 ne l'a pas compté.
- **Un sample rendu sort avec un patch neutre** (filtre ouvert, enveloppe de l'ampli : attaque 0, tenue pleine, la relâche du son ; le volume, le pano, l'écho, la glisse et le jeu gardés) : il porte déjà le filtre et les enveloppes. **Une prise brute sort avec son patch entier** : c'est TakoTakt DS qui la filtre.
- **Le découpage d'une prise se cuit** : START, END, REVERSE, LOOP, LOOP AT et XFADE font un sample prêt à lire (L20). Le lecteur du cœur ne sait que lire une tête puis une boucle, vers l'avant.
- **Les drapeaux** : `SAMPLES` (le lecteur et le fichier), `LABO` (la pile). Ni `MESURE`, ni `BANC`, ni `RADIO` dans un nom du code.

## Les fiches

Pour toutes : lire ce plan, `CLAUDE.md`, et, sauf dans la vague 0, `labo/LISEZMOI.md`. Faire sa fiche et rien d'autre. Finir par un commit sur sa branche et un dernier message qui dit, dans l'ordre : ce qui n'a pas pu être vérifié, ce qui marche (avec le chiffre de l'essai), ce qui manque, ce qui est sorti de la fiche.

### La vague 0

### L00 · Le socle : Fable 5.2, `high`, L
- Après : rien.
- **La ROM** : `labo/Makefile` fait `takotakt-lab.nds` (BlocksDS, le cœur ARM7 `arm7_maxmod.elf`, pas de Wi-Fi), avec le cœur de `../source/coeur` tel quel, `dessin.c` et les six polices d'`images.c`. Elle s'ouvre sur SOUND › LIBRARY, « Pad chaud » chargé ; Y tenu joue l'accord d'essai, START une note tenue (la phrase vient de L16).
- **Le son** : la boucle du son reprise de `main.c` et d'`horloge_audio.c`, la charge du processeur lue comme dans TakoTakt DS. `moteur/moteur.h` : `labo_note_on`, `labo_note_off`, `labo_bloc`, et les prises de ce qui arrive (la pile et le mouvement de L05, les effets de L03, le lecteur de L01, le rendu de L22) : branchées quand leur fichier est là, sans effet sinon. Un faux rendu, qui rend un sinus par zone en une seconde, pour L21. Et, vides, ce que les pages s'appellent entre elles avant que sa fiche soit là : la question avant de perdre des changements et le tirage (L15), la carte (L18).
- **Le son en cours** (`labo.h`, `modele/`) : le patch, la source (oscillateurs ou prise), les réglages de REC, des cinq modules de PUSH, de PLAY et d'EXPORT, le nom ; la forme et le poids, calculés. **La table de tous les réglages** : pour chacun son nom anglais, ses bornes, son départ, sa jauge (pleine, autour du milieu, à crans), son texte (« 552 Hz », « 331 ms », « Saw ») et son aide (trois lignes de 24 caractères au plus) ; les 40 du synthé reprennent les lois de `synthe_texte_valeur`. Le chemin d'écriture, et les gestes.
- **Le kit** (`ui/kit.c`), d'après le générateur des maquettes : les huit gris, le rail, la barre des cinq lieux et son bouton de lecture, les cases (52 × 27 tous les 60 × 29, le cadre de la croix, le tiret d'une case sans objet), les trois jauges, le graphe et ses poignées (attraper, tenir, lâcher), les boutons (plein, en contour, en pointillé), les lignes de liste, la feuille (une question, deux boutons). Les gestes communs : la croix, A tenu + croix (±1, ±10), le stylet qui glisse sur une case, B, L et R (le module d'avant, d'après, dans l'ordre de la chaîne), SELECT, X et Y tenus, START.
- **L'écran du haut** (`ui/haut.c`) : le nom, PATCH ou SAMPLE et son poids, la place de la vue, le réglage tenu en grand, le bandeau de X, la chaîne (six carrés et cinq), le niveau.
- **Les pages et les vues** : `ui/pages.c` connaît toutes celles du tableau plus haut ; tu poses chaque fichier vide, avec sa signature finale (dessiner, toucher, les touches, ses cibles pour l'essai). Pareil pour `labo/essais/pages/`.
- **Le dessin ne fait jamais décrocher le son** : par zones et signatures comme `ui.c`, ou autrement si tu le mesures ; à toi de trancher, et de l'écrire.
- **Les essais** (`labo/essais/`) : le Makefile (chaque `<nom>.c` qui a un `main` devient un programme, lié au modèle, au moteur, au cœur et aux faux de `labo/source/ds/` ; `make` les passe tous) ; `modele.c` ; `interface.c` sur la fausse DS d'`essais/faux_ds.c` : chaque page ouverte au stylet et aux touches, chaque image égale à un dessin complet, aucune cible sous 24 × 22, les captures des deux écrans au nom de la planche.
- `labo/CLAUDE.md` et `labo/LISEZMOI.md`.
- À savoir : L01 à L05 travaillent en même temps que toi et posent leurs fichiers sous `labo/source/moteur/`, `labo/source/modele/prise*`, `labo/source/ds/micro*`, `labo/arm7/` et `labo/essais/` : n'y touche pas, ton Makefile doit les prendre tels quels. melonDS : oui, pour voir la ROM s'ouvrir et lire sa charge.
- Fichiers : tout `labo/`, sauf ce qui vient d'être dit.
- Fini quand : `make -C labo` sans avertissement ; `make -C labo/essais` à 0 échec ; la capture de `Main` regardée contre sa planche (le haut, le rail, la barre des lieux à leur place) ; une page vide et une vue vide se posent en un fichier sans rien changer d'autre (essayé) ; `make` et `make -C essais` comme avant.

### L01 · Le lecteur de sample, dans le cœur : Opus 5.6, `xhigh`, L
- Après : rien.
- **Une source de plus pour une voix**, sous `#if SAMPLES` : à la place de ses deux oscillateurs, la voix lit un sample ; le sub, le bruit, le filtre, les enveloppes, le LFO, l'unisson et la glisse agissent dessus comme avant. `synthe_sample(piste, const sample_t *)` ; nul, les oscillateurs reviennent.
- **La lecture** : la zone d'après la note (la première dont la dernière note la contient) ; le pas d'après la note, la racine et les centièmes de la zone, la glisse, le LFO de hauteur et l'écart de l'unisson ; interpolation linéaire ; la tête une fois, puis la boucle tant que la note vit ; sans boucle, la voix se libère à la fin ; mono et stéréo, aux deux fréquences. Des boucles spécialisées, comme le reste de `rendu.itcm.arm.c`.
- **Ce qu'il ne fait pas**, et qui se dit : aucun filtre contre le repliement quand on joue plus haut que la racine (les zones sont là pour ça).
- **Essais** (`essais/sample.c`, une cible de plus) : un sinus lu à sa racine redonne le sinus, une octave plus haut le double de sa fréquence ; la boucle passe sans saut ; chaque zone prend ses notes ; sans boucle la voix se libère ; sous AddressSanitizer, rien n'est lu hors du tampon, aux bords et aux pas extrêmes, sur des milliers de graines.
- À savoir : L05 change les mêmes fichiers pour autre chose (l'unisson) : garde tes ajouts groupés, le pilote fusionne les deux. La ROM de TakoTakt DS garde son code (voir les règles) ; c'est L31 qui allumera `SAMPLES` chez elle et qui mesurera.
- Fichiers : `source/coeur/sample.h`, `synthe.c`, `synthe.h`, `synthe_interne.h`, `rendu.itcm.arm.c`, `essais/sample.c`, `essais/Makefile`.
- Fini quand : les essais ci-dessus à 0 échec, `make -C essais` à 0 échec, le code de `build/takotakt.elf` inchangé, ce que le lecteur ajoute à l'ITCM compté (avec `-DSAMPLES`) et dit.

### L02 · Le fichier `.son` : Opus 5.6, `xhigh`, M
- Après : rien.
- **Un son sur la carte** : `takotakt/sons/<nom>.son`, nommé comme un projet (`projet_fichier_de` : `aurora.son`, une copie `aurora_2.son`).
- **Ce qu'il contient**, en morceaux étiquetés que saute qui ne les connaît pas : l'en-tête (la marque, la version, la forme, le nom) ; le patch (les 40 réglages dans l'ordre des `P_…`) ; la recette du Lab, opaque pour TakoTakt DS (la source, les réglages de PUSH, de PLAY et d'EXPORT) ; la prise brute s'il y en a une ; le sample (les champs de « Un sample en mémoire », zone par zone) ; un CRC par morceau.
- **`source/coeur/fichier_son.c`**, sous `#if SAMPLES` : écrire et lire morceau par morceau, à travers des fonctions de lecture et d'écriture qu'on lui donne (la DS, le Mac des essais, l'iPhone et la 3DS n'ont pas la même carte) ; lire l'en-tête seul (une liste), le patch seul (TakoTakt DS), une zone à la fois dans la mémoire qu'on lui prête. Tout ce qui vient du fichier est validé : un fichier coupé, abîmé ou d'une version à venir est refusé proprement.
- **Essais** (`essais/fichier_son.c`, une cible de plus) : écrire puis relire rend les mêmes octets (un patch, un sample de quatre zones, une prise) ; chaque coupure et chaque octet abîmé est refusé sans lecture hors bornes (AddressSanitizer, des milliers de graines) ; un morceau inconnu est sauté ; une version à venir est refusée.
- Fichiers : `source/coeur/fichier_son.c`, `fichier_son.h`, `essais/fichier_son.c`, `essais/Makefile`.
- Fini quand : ces essais à 0 échec, `make -C essais` à 0 échec, le code de `build/takotakt.elf` inchangé, le format écrit en clair en tête de `fichier_son.h`.

### L03 · Chorus, Space, Tone : Opus 5.6, `xhigh`, L
- Après : rien.
- **Trois effets sur le bloc du synthé** (`BLOC` trames stéréo, 16 bits), en entiers, en ARM : `labo/source/moteur/effets.arm.c`, `effets.h`. Les réglages : ceux des planches `Push-Chorus`, `Push-Space`, `Push-Tone`.
- **CHORUS** : trois retards modulés, à un tiers de tour l'un de l'autre (TYPE : Light, Rich, Wide). **SPACE** : une réverbe (TYPE, SIZE, DECAY de 0,3 à 12 s, DAMP, PRE, MIX). **TONE** : trois bandes (−12 à +12 dB, le milieu déplaçable), DRIVE (un grain doux), LEVEL.
- **Calés sur la boucle** : on leur donne la longueur d'une boucle, et les vitesses du chorus deviennent des tours entiers. Sur une entrée périodique, l'état en fin de boucle retrouve celui du début (le rendu, L22, rendra la boucle deux fois et gardera la seconde) : un essai le mesure.
- **Le prix** : la DS les calcule en direct. Visée : les trois ensemble sous un quart du processeur à 32 728 Hz. Compte les opérations par trame et dis-le ; la mesure dans melonDS vient à la fusion.
- **Essais** (`labo/essais/effets.c`, avec en tête la ligne `cc` qui le compile seul tant que le Makefile du socle n'est pas là) : un effet éteint rend le bloc à l'octet ; la réponse de TONE à 1 dB près ; la queue de SPACE à −60 dB au temps demandé, à 10 % près ; une entrée pleine sature sans jamais replier ; une heure de bruit simulée sans dérive, et une entrée nulle rend moins que −90 dB ; la périodicité.
- Fichiers : `labo/source/moteur/effets.arm.c`, `effets.h`, `labo/essais/effets.c`.
- Fini quand : ces essais à 0 échec, le compte des opérations écrit en tête du fichier.

### L04 · Le micro et la prise : Opus 5.6, `xhigh`, M
- Après : rien.
- **La prise, sans la DS** (`labo/source/modele/prise.c`) : d'un tampon mono 16 bits à 16 364 Hz, couper le silence des deux bouts en gardant l'attaque, remonter le niveau (et dire la crête d'avant), marquer l'écrêtage (où, combien), proposer la note (la racine et ses centièmes, ou « pas de note »), proposer un point de boucle et un fondu sans clic.
- **Le micro** (`labo/source/ds/micro.c`, `micro.h`) : ouvrir (le Lab se tait tant qu'il est ouvert), le niveau en direct pour l'écran, enregistrer 2, 4 ou 8 s au plus en 12 bits à 16 364 Hz (`soundMicRecord`), START Hold (tant qu'on tient) ou Sound (au premier son, avec le quart de seconde d'avant gardé), arrêter.
- **Le gain** : pour les quatre gains des planches, un ARM7 à nous (`labo/arm7/` : celui de BlocksDS avec maxmod, plus une commande de gain). S'il ne tient pas dans la fiche, garde le gain fixe et dis-le : le réglage GAIN partira des pages.
- **Un faux micro** (`labo/essais/faux_micro.c`) : une voix fabriquée (une note et ses harmoniques sous une enveloppe, du souffle, un silence avant et après), une frappe, un signal trop fort.
- **Essais** (`labo/essais/prise.c`, avec sa ligne `cc` en tête) : les bords à 10 ms près ; un La3 chanté 12 centièmes trop bas retrouvé à 3 centièmes près ; « pas de note » sur une frappe ; l'écrêtage marqué où il est ; la boucle proposée sans saut.
- Pas vérifiable sans la console : tout ce qui touche au vrai micro. Pas d'essai dans melonDS.
- Fichiers : `labo/source/modele/prise.c`, `prise.h`, `labo/source/ds/micro.c`, `micro.h`, `labo/arm7/`, `labo/essais/prise.c`, `faux_micro.c`.
- Fini quand : ces essais à 0 échec ; `micro.c` et l'ARM7 compilent pour la DS (un Makefile d'essai à toi suffit : celui du Lab arrive avec L00).

### L05 · Stack et Motion : Opus 5.6, `xhigh`, L
- Après : rien.
- **STACK**, dans le cœur sous `#if LABO` : l'unisson du synthé étendu à sept voix par note (VOICES), DETUNE (jusqu'à 50 centièmes, réparti), WIDTH, DRIFT (une dérive lente, propre à chaque voix), LOW OCT et HIGH OCT (une voix à l'octave du dessous, du dessus, à ce niveau), PHASE (Free, Locked). `synthe_pile(piste, const pile_t *)`. Une voix de la pile a le gain qui convient à leur nombre, comme `GAIN_UNISSON`.
- **Les voix** : le Lab a 32 voix (`-DNB_VOIX_MAX=32`, comme l'iPhone). En direct, le garde-fou du processeur garde ce qui tient ; hors du direct (le rendu), tout.
- **MOTION** (`labo/source/moteur/mouvement.c`) : deux mouvements lents (TO : Cutoff, Pan, Pitch, Width, Level ; SHAPE ; TURNS : 1, 2, 3, 4, 6 ou 8 tours par boucle ; DEPTH), appliqués à chaque bloc par ce que le synthé sait déjà changer sous une note tenue (ce que font les gestes du Live).
- **Fermer la boucle**, pour L22 : sur demande, la fréquence de chaque voix s'arrondit au tour entier le plus proche dans la boucle (à 4 s : un quart de hertz, 2 centièmes à 110 Hz), pour qu'un sample boucle sans battement cassé. Éteint en direct.
- **Essais** (`essais/pile.c`, une cible de plus ; `labo/essais/mouvement.c`, avec sa ligne `cc`) : une voix rend le son d'avant, à l'octet ; cinq voix, cinq raies aux écarts demandés ; la largeur mesurée (la corrélation de la gauche et de la droite) ; la boucle accordée est périodique (la fin contre le début sous −60 dB) ; MOTION à un tour ramène le filtre à sa place en fin de boucle.
- À savoir : L01 change les mêmes fichiers pour autre chose (la source d'une voix) : garde tes ajouts groupés. La ROM de TakoTakt DS garde son code.
- Fichiers : `source/coeur/synthe.c`, `synthe.h`, `synthe_interne.h`, `labo/source/moteur/mouvement.c`, `mouvement.h`, `essais/pile.c`, `essais/Makefile`, `labo/essais/mouvement.c`.
- Fini quand : ces essais à 0 échec, `make -C essais` à 0 échec, le code de `build/takotakt.elf` inchangé.

### Les vagues 1 et 2

Pour les fiches de pages (L10 à L12, L14, L16 à L19, L21) : remplir ses fichiers de `ui/pages/` et de `labo/essais/pages/`, rien d'autre. **Fini quand** : chaque planche de la fiche a sa capture, regardée contre sa photo (les places, les tailles, les textes) ; chaque case, chaque poignée et chaque bouton fait ce que dit la planche, au stylet et aux touches (un essai par geste) ; aucune cible sous 24 × 22 ; chaque image égale à un dessin complet ; `make -C labo` sans avertissement, `make -C labo/essais` à 0 échec.

### L10 · Synth : Osc, Mix : Sonnet 5.6, `high`, M
- Après : L00.
- `Synth-Osc` : les deux ondes dessinées d'après WAVE, WIDTH et MODE, leurs étiquettes, les huit cases ; WIDTH n'a d'objet que pour un carré, FM que dans le mode FM. La vue : `onde`.
- `Synth-Mix` : le dosage des deux oscillateurs (une poignée), SUB et NOISE (deux tirettes), UNISON (le champ). La vue : `champ`. `Synth-Mix-Take` : quand la source est une prise, le dosage n'a plus d'objet (un tiret, « THE TAKE ALONE »).

### L11 · Synth : Filter, Env : Sonnet 5.6, `high`, M
- Après : L00.
- `Synth-Filter`, `Synth-Filter-Held` : la courbe du filtre d'après les lois du synthé (la coupure, la résonance, le type), le carré qu'on tire (en travers : la coupure ; en hauteur : la résonance), le trait de l'enveloppe ; tenu, le haut dit la valeur d'avant. `Synth-Compare` : X tenu (le bandeau est au socle, le son d'avant à L15). La vue : `spectre`.
- `Synth-Env` : les deux enveloppes l'une sur l'autre, AMP | FILTER choisit celle que tirent les trois carrés (l'attaque ; la chute et la tenue ; la relâche). La vue : `niveau`.

### L12 · Synth : Lfo, Amp : Sonnet 5.6, `high`, S
- Après : L00.
- `Synth-Lfo` : la forme du LFO sur deux tours, ses quatre tirettes (PIT, FLT, WID, TRM). La vue : `mouvement`.
- `Synth-Amp` : le carré du volume et du pano, l'envoi à l'écho, GLIDE, PLAY. La vue : `niveau`.

### L13 · Les vues de l'écran du haut : Opus 5.6, `high`, L
- Après : L00.
- `onde` (l'oscilloscope, calé sur la période de la note la plus grave), `spectre` (une transformée courte, en entiers, de ce qui sort, la courbe du filtre par-dessus), `niveau` (l'enveloppe sur trois secondes), `mouvement` (le LFO, puis les deux mouvements de MOTION sur une boucle), `champ` (la gauche contre la droite), `portrait` (SOUND : l'onde et trois lignes), `zones`, `rendu`, `prise`.
- **Le prix** : une vue redessine peu (les colonnes qui changent) et ne prend jamais au son de quoi décrocher. Compte ce que coûte chacune et dis-le ; une vue trop chère se dessine moins souvent, pas moins bien.
- Essais : chaque vue devant un signal connu (un sinus : une raie au bon endroit du spectre ; un son mono : un trait droit dans le champ) ; les captures contre les planches qui les montrent.
- Fichiers : `labo/source/ui/vues/`, `labo/essais/vues.c`.

### L14 · Sound : Library, New, From a project : Sonnet 5.6, `high`, M
- Après : L00.
- `Main` : les 65 sons d'usine en sept familles (PADS, BASS, KEYS, LEADS, BELLS, PERC, FX : les familles de `FAMILLES`, `ui.c`), toucher charge et fait sonner.
- `Sound-New` : INIT, RANDOM (le tirage est à L15 : vide d'ici là), FROM A PROJECT, RECORD (la page de L19). `Sound-Project` : les projets de `takotakt/projets/`, lus par `projet_relire` sans rien y écrire, le son d'une piste.

### L15 · Rien ne se perd : History, X, Random : Opus 5.6, `high`, M
- Après : L00.
- **L'historique** (`modele/historique.c`) : chaque geste devient une ligne (« CUTOFF 552 > 780 Hz », « SPACE On », « Pad chaud loaded ») ; revenir à une ligne ; les 64 derniers gestes ; un geste fait après un retour coupe la suite. `Sound-History`.
- **X tenu** : le son tel qu'il a été chargé, sans clic à l'aller ni au retour.
- **RANDOM** : un tirage qui reste jouable, d'après la famille du son de départ (ce qu'on tire, ce qu'on garde ; jamais un son muet : le volume, l'enveloppe de l'ampli et la coupure gardent un plancher).
- **La question avant de perdre** : charger, tirer ou garder une prise par-dessus des changements (`Sound-Unsaved`).
- Essais : 200 gestes au hasard, puis revenir à chacun rend le son d'alors, à l'octet ; 1 000 tirages, aucun muet (la crête mesurée), aucun réglage hors de ses bornes.
- Fichiers : `labo/source/modele/historique.c`, `hasard.c`, `ui/pages/sound_history.c`, leurs essais.

### L16 · Play : Phrase, Keys : Sonnet 5.6, `high`, M
- Après : L00.
- **La phrase** (`modele/phrase.c`) : Chord, Chords (en Fa dièse mineur, la tonalité de départ : Dmaj7, C#m7, D#/F#, Dmaj7, une mesure chacun ; c'est toi qui as donné cette suite le 24 décembre, à la place d'Am, F, C, G), Arp, Bass, Lead ; KEY, OCTAVE, TEMPO, VELOCITY, LENGTH, HOLD ; comptée en trames du son, pas en images. START la lance et l'arrête d'où qu'on soit ; Y tenu joue l'accord d'essai.
- `Play-Phrase`, `Play-Keys` : deux octaves au stylet, plus haut sur la touche plus fort, HOLD, OCTAVE.

### L17 · Push : les cinq pages : Sonnet 5.6, `high`, M
- Après : L00.
- `Push-Off`, puis `Push-Stack`, `Push-Motion`, `Push-Chorus`, `Push-Space`, `Push-Tone` : le graphe de chacune (les voix de la pile en points, les deux courbes sur une boucle, les trois retards, les premiers échos et la queue, la courbe à trois poignées), l'interrupteur, le point au-dessus du nom dans le rail, la pastille du haut qui passe de PATCH à SAMPLE avec son poids.
- Les pages n'attendent pas le moteur : elles écrivent les réglages ; on les entend dès que L03 et L05 sont dans `labo`.

### L18 · La carte : Card, Save, le clavier : Sonnet 5.6, `high`, M
- Après : L00, L02.
- **La carte du Lab** (`labo/source/ds/carte.c`, son faux pour le Mac) : `takotakt/sons/`, lister (le nom, la forme, le poids), écrire, lire, supprimer, renommer. Sans carte, tout marche sauf enregistrer.
- `Sound-Card`, `Sound-Delete`, `Sound-No-Card` ; `Export-Name` (le clavier de TakoTakt DS redessiné avec le kit ; un nom tient dans `NOM_MAX`, comme celui d'un projet), `Export-Replace`, `Export-Saved`.
- **Un patch de bout en bout** : l'enregistrer, le retrouver dans CARD, le rouvrir. Un son rouvert retrouve sa recette (les zones d'un sample viendront de L22 et L23).
- Essais : sur un dossier du Mac, comme `essais/carte.c` : enregistrer, relire, renommer, supprimer, le nom déjà pris, la carte absente.

### L19 · Record : les quatre écrans : Sonnet 5.6, `high`, M
- Après : L00, L04.
- `Record-Ready`, `Record-Recording`, `Record-Take`, `Record-Too-Loud` : le bouton tenu (au stylet ou par A), LENGTH, START, GAIN (retiré si L04 l'a dit), le niveau et l'onde en direct en haut, la barre du temps, la prise coupée et remontée, Y la joue, AGAIN, KEEP (qui pose la question de L15 s'il y a des changements, puis ouvre la page de L20), la prise trop forte et ses marques.
- Sur la fausse DS, avec le faux micro de L04.

### L20 · Rec : la prise comme source : Opus 5.6, `high`, M
- Après : L00, L01, L04.
- **Cuire la prise** (`modele/prise_cuite.c`) : de la prise et des réglages de REC (START, END, ROOT, FINE, REVERSE, LOOP, LOOP AT, XFADE), le sample que lit le cœur ; recuit quand un réglage change, sans clic et sans faire décrocher le son.
- `Synth-Rec` : les poignées de START et END sur la prise, le crochet de la boucle, ROOT proposée par L04 ; le rail qui dit REC à la place d'OSC. Une prise sans rien de poussé sort telle quelle, avec son patch entier.
- **De bout en bout**, sur la fausse DS : le faux micro, la prise, KEEP, REC, un filtre, enregistrer, relire : le même son, à l'octet.
- Fichiers : `labo/source/modele/prise_cuite.c`, `ui/pages/synth_rec.c`, leurs essais.

### L21 · Export : Form, Sample, le rendu, l'écoute : Sonnet 5.6, `high`, M
- Après : L00.
- `Export-Patch`, `Export-Sample`, `Export-Recording` (ce que le son devient, et pourquoi : des réglages, un son rendu, ou une prise telle quelle) ; `Export-Settings` (le clavier de C0 à C5, LOW et HIGH qu'on tire, ZONES, HEAD, LOOP, STEREO, RATE, la ligne du poids et du temps) ; `Export-Too-Big` (le bouton en pointillé, de combien ça dépasse) ; `Export-Render` (zone par zone, CANCEL) ; `Export-Listen` (THE LAB contre THE SAMPLE, X échange).
- Contre le faux rendu du socle ; le vrai arrive avec L22, et L23 les branche.

### L22 · Le rendu en sample : Opus 5.6, `xhigh`, L
- Après : L00, L01, L02, L03, L05.
- **Rendre** (`labo/source/moteur/rendu_sample.c`) : pour chaque zone, une note en son milieu, la tête puis la boucle, hors du direct : la pile entière, le mouvement, les effets. Le Lab se tait pendant ce temps ; le calcul avance par tranches, pour que l'écran suive et que CANCEL réponde.
- **La boucle se referme** : les voix accordées (L05), MOTION et CHORUS en tours entiers, les LFO du patch arrondis au tour (la page le dit si la vitesse change de plus de 5 %), la boucle rendue deux fois et la seconde gardée (la queue de SPACE et l'écho tournent dedans) ; puis la couture mesurée, et, si elle saute encore, un fondu de la fin dans le début.
- **La forme** : 16 364 Hz par un filtre demi-bande et un échantillon sur deux, ou 32 728 Hz tel quel ; mono ou stéréo ; le patch neutre qui l'accompagne ; le poids exact, le temps qui reste.
- **LEVEL Auto** : mesurer le son rendu et le mettre au niveau des sons d'usine (leur niveau se mesure une fois, sur le Mac, dans un essai, et devient une constante).
- **Essais** : la boucle de chaque zone est périodique (le saut à la couture ne dépasse pas le plus grand saut d'ailleurs) ; relu par le lecteur de L01 à sa racine, le sample se superpose au son du Lab (une corrélation de plus de 0,99 sur la boucle) ; Auto à 0,5 dB de la cible sur dix sons ; annuler à tout moment laisse tout propre ; le poids annoncé est le poids écrit.
- Pas vérifiable sans écoute : si la couture s'entend, si la boucle « respire ». Le dire.

### L30 · TakoTakt DS : la famille Carte : Opus 5.6, `high`, M
- Après : L02.
- **La vue des sons gagne une famille, Carte** (`Tako-Sounds`) : les `.son` de `takotakt/sons/`, un point plein pour un sample, creux pour un patch. Choisir un patch le recopie dans la piste : c'est un son comme un autre (`Tako-Patch`). Un sample s'y voit mais ne se choisit pas encore (L32).
- `stockage.c` et `plateforme.h` : lister le dossier, lire un en-tête et un patch ; les mêmes fonctions dans `faux_ds.c`, sur l'iPhone et sur la 3DS (la règle de `CLAUDE.md`). `SAMPLES` s'allume dans les quatre constructions (la ROM, les essais, le projet Xcode, la 3DS) : **L31 le fait aussi et le mesure, vos deux branches se fusionnent ensemble.**
- La vue du miroir, `essai_cibles`, les captures, `LISEZMOI.md` et `README.md`.
- Fini quand : `make` sans avertissement, `make -C essais` à 0 échec (les six), un essai d'interface qui charge un patch de la carte, les captures regardées.

### L31 · TakoTakt DS joue un sample : Opus 5.6, `xhigh`, L
- Après : L01, L02.
- **Allumer `SAMPLES`** dans TakoTakt DS et **mesurer** : `make BANC=1` avant et après (une voix de chaque sorte, plus une voix de sample, mono et stéréo), puis `make MESURE=1` et `MESURE=2` : rien de ce qui existait ne coûte plus, la démo reste sous 80 %. melonDS : oui, la fenêtre devant.
- **La mémoire** : où vivent les samples d'un projet, et combien il en tient à côté du Wi-Fi ; `SAMPLES_OCTETS_MAX` prend la valeur comptée.
- **Le projet** : une piste garde le nom du fichier de son sample ; une version de projet de plus, la relecture de la 7 dans `projet_relire`, `morceaux/sds.py`, un essai. Charger un projet charge ses samples ; un fichier absent, ou trop lourd : la piste joue son patch et l'écran le dit.
- **L'ensemble** : un membre ou un miroir qui n'a pas le fichier joue la piste sans son sample ; les six essais restent à 0 échec (l'iPhone, la 3DS et la box compilent le même cœur).
- Fichiers : `Makefile`, `essais/Makefile`, le projet Xcode, `outils/trois_ds.sh`, `source/coeur/synthe.c`, `projet.c`, `projet.h`, `source/ds/stockage.c`, `plateforme.h` et ses ports, `banc.c`, `morceaux/sds.py`, `essais/`.
- Fini quand : les trois mesures écrites dans le dernier message, avant et après ; `make -C essais` à 0 échec ; un essai qui charge un projet à sample d'une carte du Mac et compare ce qu'il joue à la lecture directe du sample.

### La fin

### L23 · De bout en bout : un sample : Opus 5.6, `high`, M
- Après : L18, L21, L22.
- Brancher les pages d'EXPORT au vrai rendu ; l'écoute (le Lab contre le sample lu par le lecteur du cœur, au même niveau, X échange sans clic) ; enregistrer un sample et le rouvrir avec sa recette (dans CARD, LOAD retrouve STACK et SPACE allumés, et le son repart du calcul, pas du sample) ; le son trop lourd ; l'annulation.
- **Le parcours des planches en un essai** : Pad chaud, la coupure à 780 Hz, STACK à 5 voix, SPACE, EXPORT, rendre, écouter, « Aurora », SAVED, CARD.

### L32 · TakoTakt DS : la page Son d'un sample : Opus 5.6, `high`, M
- Après : L30, L31.
- Choisir un sample dans la famille Carte le charge (le poids qui reste ; trop lourd : dit, et refusé). La page Son d'une piste à sample (`Tako-Sample`) : le groupe Osc devient Sample, le panneau du haut montre l'onde et les zones ; le filtre, les enveloppes, le LFO et le reste comme avant.
- La vue du miroir, `essai_cibles`, les captures, la page « Interface actuelle » d'`outils/maquettes.py` (à la main), `LISEZMOI.md`, `README.md`.
- Fini quand : `make` sans avertissement, `make -C essais` à 0 échec, les captures regardées.

### L24 · La passe d'ensemble : Opus 5.6, `high`, M
- Après : tout le Lab (L10 à L23).
- **Chaque planche contre sa capture**, une à une : la liste des écarts, corrigés ou dits. Les textes de l'écran du haut aussi : la table des réglages ne dit pas toujours ce qu'écrit la planche (`Synth-Lfo` : « RATE », « One turn every 3 seconds. » ; la table : « LFO RATE », « How fast the LFO turns. »).
- **Les restes des fiches** : chaque note de passage (`L10-L12-synth.md`, `L11-filtre-enveloppes.md`, `L14-sound.md` à `L21-export.md`, dans le dossier de notes partagé) a ses écarts aux planches et ce qui manque. Les principaux : Record (le haut devrait dire « Take 1 · SAMPLE 69 K », la jauge du haut reste vide micro ouvert, un cadre de trop sur LENGTH, LENGTH, START et GAIN marquent le son « EDITED » alors que ce sont des réglages de la machine, START Sound sourd pendant la première demi-seconde) ; X tenu pendant qu'un autre son se charge garde l'ancien nom ; charger un son remet PLAY et le micro à leur départ ; pas de « Saving… » pendant l'écriture d'un gros sample ; la poignée HIGH de TONE à 6,3 kHz au lieu de 11 ; `make CHARGE=1` lance maintenant la phrase Chords.
- **Les touches seules ne mènent pas partout** (vu par L23) : ni CARD, ni HISTORY, ni NEW, ni les onglets de PLAY et d'EXPORT ne s'atteignent sans le stylet. Tranché par le pilote : **L et R passent à l'onglet d'avant et d'après du rail dans tous les lieux** ; dans SYNTH et PUSH ils continuent d'un lieu à l'autre, dans l'ordre de la chaîne, comme aujourd'hui. La planche « Les touches » (`outils/maquettes_labo.py`, `TOUCHES`) le dit alors ainsi.
- **Ce que L23 a laissé** (`L23-bout-en-bout.md`) : LOAD d'une prise et l'arrivée sur CARD figent l'écran sans un mot ; le nom se cherche deux fois par enregistrement ; « TOO BIG BY 1594 K » sans l'espace des milliers ; « Pad chaud » annonce « LFO –24 % TO CLOSE THE LOOP » à LOOP 4 s (à faire écouter) ; le temps d'un rendu, 27 s estimées, jamais mesuré.
- **Les règles communes tenues partout** : L et R dans l'ordre de la chaîne, SELECT, B, X, Y, START ; aucune cible sous 24 × 22 ; un seul bouton plein par écran ; un tiret pour ce qui n'a pas d'objet.
- **La charge** : elle est mesurée pour le son seul (« Où on en est » : 15 voix sans effet, 9 avec tout allumé, et un garde-fou qui arrive après coup). À faire : donner au direct une limite fixe d'après ces chiffres, qui baisse avec les modules allumés ; puis mesurer les pages et les vues qui se redessinent (`outils/mesurer.sh` lit la charge sans l'écran), et vérifier qu'aucune ne fait décrocher le son.
- L'icône et le titre de la ROM ; `labo/LISEZMOI.md`, la part du Lab dans `LISEZMOI.md`, `README.md` et la carte du code de `CLAUDE.md` ; la commande pour mettre la ROM sur la R4.
- Fini quand : `make`, `make -C essais`, `make -C labo`, `make -C labo/essais` : aucun avertissement, 0 échec ; les chiffres de charge dans le dernier message.

## Ce que toi seul peux vérifier

| Quand | Quoi |
|---|---|
| Jalon 1 | La ROM sur la R4 : le toucher des cases et des poignées, la lisibilité des gris les plus sombres sur l'écran de la DS. |
| Jalon 2 | Le son de chaque module de PUSH ; le micro (son souffle, le gain, la durée qui te va) ; si le direct suit quand tu joues un accord poussé. |
| Jalon 3 | La couture des boucles, le sample contre le Lab, le niveau Auto. |
| Jalon 4 | Un patch et un sample du Lab dans un de tes projets, à côté des autres pistes. |

## Lancer la suite (pour le pilote)

- **Avant la vague 0** : la branche `labo` depuis `main`, avec ce plan et `outils/maquettes_labo.py`. Pendant la vague 0 : les photos des planches dans `labo/maquettes/`.
- **Cinq ou huit** : sur un tour ouvert par un message de toi, huit sessions partent d'un coup ; sur un tour que l'app ouvre seule (la fin d'une vague), cinq au plus tournent à la fois, et le reste attend la fin de celles-là ou ton mot.
- **Une vague ne part que quand la précédente est toute fusionnée.** Lancer une fiche : une session neuve, son worktree coupé de `labo`, le modèle et l'effort de sa ligne ; sa consigne tient en une phrase (« Fais la fiche Lxx de `labo/PLAN.md` ») et rappelle ce qui a changé depuis que le plan est écrit. Les vagues sont lancées sur ton mot du 24 décembre (« fais toutes les vagues »).
- **À la fin d'une fiche** : lire son dernier message, son diff et ses captures ; fusionner dans `labo` ; une passe courte (`make -C labo`, `make -C labo/essais` ; `make` et `make -C essais` si `source/` ou `essais/` ont changé) ; lancer ce que la fusion débloque.
- **L01 et L05** se fusionnent l'une après l'autre, puis les essais des deux repassent ensemble. **L30 et L31** se fusionnent ensemble, après la mesure de L31.
- **Après la vague 0** : mesurer dans melonDS ce que coûtent en direct les effets et la pile. Trop cher : le direct joue moins de voix, ou les effets à demi-fréquence ; le rendu, lui, ne change pas. L'écrire ici.
- Tenir « Où on en est » à jour à chaque fusion ; cocher les fiches.
