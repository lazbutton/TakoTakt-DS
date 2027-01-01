# Plan : des pas qui vivent, un morceau plus grand, le Lab dans les bras

L'app TakoTakt (iPhone et Mac) face à la Digitakt II, d'après la comparaison du 30 décembre 2026 (session « A FAIRTE ENSUITE »). Quatorze fiches en onze sessions, trois versions à installer, **150 € de Claude au plus**.

**Session 1 faite** (30 décembre 2026) : les ajouts acid et la version de ton iPhone sont dans une seule branche, rien n'est installé. **Session 2 faite** (sous S721) : le moteur joue les conditions, le métronome bat et compte une mesure, l'app ne perd rien. **Session 3 faite** : la case WHEN, REC au pas ou libre, CLICK et COUNT IN, sur l'iPhone et le Mac ; rien n'est installé. **Session 4 faite** : garder le son d'un pas, le point de retour et SPREAD sur l'iPhone, les coupes d'un sample de fût sur le Mac ; rien n'est installé. **Session 5 faite** : un break coupé à ses coups (CHOP) et plusieurs samples sur le clavier (KEYS), pris sur l'iPhone, joués par les deux ; **installation 1 faite** le 30 décembre 2026 à 22 h 46, sur l'iPhone et le Mac. **Session 6 faite** : le moteur et le format 9 ont 128 pas, 16 scènes, un son et un tempo par scène ; aucun écran ne les montre encore, rien n'est installé. Aucune session ne part sans ton mot. **Session 7 faite** : un sample ou un fût dure jusqu'à une minute, rangé en AAC au-delà de quatre secondes, et un morceau en porte 16 Mo ; rien n'est installé. **Session 8 faite** : les écrans de l'iPhone et du Mac montrent les huit lettres, les seize scènes, leur tempo et leur son ; **installation 2 faite** le 31 décembre 2026, sur l'iPhone et le Mac. **Session 9 faite** : un sample se lit aussi par grains, ou en table d'ondes, sur l'iPhone et le Mac ; rien n'est installé. **Session 10 faite** : sur le Mac, MAKE tire d'un sample une corde, une voix, une nappe ou une bande, par les calculs du Lab ; rien n'est installé. **Session 11 faite** (31 décembre) : l'installation 3 est sur l'iPhone et le Mac, avec 19 essais à fenêtre du Mac encore en échec ; le banc sur l'iPhone reste à passer.

## Ce que tu as demandé

« Où en est TakoTakt par rapport à tout ça ? », « je compte ajouter le Lab au projet », « que tu me fasses un plan détaillé de ce qu'il y a à faire », puis, devant la première version : « je veux que ça tienne dans 150 € de dépenses Claude, pour l'instant je ne veux pas de 3 · Enregistrer et 5 · Tes machines, sinon je veux tout le reste ».

L'enregistrement et les machines sont donc à la fin, sous « Plus tard » : rien de ce plan n'en dépend.

## Ce qui a changé depuis le tableau

Le tableau a été fait à 15 h 34, sur la branche `claude/moteur-mental`. S710, S711 et S712 sont arrivées après, sur une autre. Relu dans le code le soir même :

| Le tableau disait | Aujourd'hui |
|---|---|
| Étirer au tempo : à brancher | **Fait** pour une boucle : prise au tempo du morceau, /2, X2, FIT ; aucune attaque perdue |
| Boucle par fondu : à brancher | **Fait** : LOOP, FROM, SMOOTH |
| Début, fin, envers : à compléter | **Fait** pour un sample joué par un bras (iPhone et Mac) et pour un fût (iPhone). Reste le fût sur le Mac |
| Enregistrer : rien dans l'app | **À moitié** : par OPEN LAB, sur l'iPhone, au micro. Rien sur le Mac, rien au tempo du morceau |
| Ouvrir un son du Lab seul | **Fait** sur l'iPhone (FILES › LAB) |
| Découper aux attaques : à brancher | Le calcul est là (`coups`, `bras/fichiers/onde.ts`), il ne sert encore qu'à étirer |
| Autre son sur un pas | START et END se règlent déjà pas par pas : il manque seulement les tranches |

Le reste du tableau tient.

## Ce qu'il reste, par ordre d'utilité

| Manque | Ce que dit le code | Étape |
|---|---|---|
| Conditions par pas | Rien : ni « une fois sur quatre », ni « dernier passage », ni « seulement pendant un fill » | 1 |
| Garder un pas comme son | Rien | 1 |
| Enregistrer sans caler | REC écrit au pas près ; le décalage d'un pas s'arrête à ±50 ms, moins qu'un demi-pas à 120 (62 ms) | 1 |
| Métronome | Rien, dans aucune des deux apps | 1 |
| Découper un sample aux coups | Une boucle se coupe en huit parts égales | 1 |
| Plus de pas, plus de scènes | 64 pas par piste, 8 scènes | 2 |
| Un son différent selon la scène | Un seul son par piste, du début à la fin | 2 |
| La place des samples | 6 Mo par morceau, 4 s par fût, 12 s par sample | 2 |
| Plusieurs samples sur le clavier | Le moteur en lit seize ; l'app n'en écrit qu'un | 1 |
| Nuages de grains, tables d'ondes | La voix ne les lit pas ; seul le côté DS du moteur les joue | 3 |

## Le budget

Les prix sont ceux de l'API, hors taxes, au cours du 30 décembre 2026 (1 € = 1,0597 $).

| Session | Fiches | Modèle | Plafond | Cumul | Réel |
|---|---|---|---|---|---|
| 1 | S720 | Opus 5.6, `high` | 5 € | 5 € | 2,10 € |
| 2 | S721 | Opus 5.6, `xhigh` | 14 € | 19 € | 10,20 € (deux sessions) |
| 3 | S722, S723 | Sonnet 5.6, `high` | 10 € | 29 € | 6,7 € |
| 4 | S724 | Sonnet 5.6, `high` | 8 € | 37 € | 3,3 € |
| 5 | S725, S750 | Opus 5.6, `high` | 13 € | **50 €** · installation 1 | 9,5 € |
| 6 | S730 | Opus 5.6, `xhigh` | 19 € | 69 € | 17 € |
| 7 | S731 | Opus 5.6, `high` | 8 € | 77 € | 8,3 € |
| 8 | S732, S733 | Sonnet 5.6, `high` | 13 € | **90 €** · installation 2 | 5,5 € |
| 9 | S751 | Opus 5.6, `xhigh` | 15 € | 105 € | 12,4 € |
| 10 | S752 | Sonnet 5.6, `high` | 8 € | 113 € | 4,5 € |
| 11 | S790 | Sonnet 5.6, `high` | 8 € | **121 €** · installation 3 | 9,3 € |

Reste 29 € pour ce qui déborde. Avec 20 % de TVA, 121 € en font 145.

**D'où viennent ces plafonds.** De ce qu'ont coûté tes sessions de décembre, relu dans leurs journaux :

| Session d'avant | Coût | Contexte moyen, en jetons |
|---|---|---|
| S420, S421, S422 : trois fiches d'écran, Opus | 14 $ | 510 000 |
| S425, S426, S442 : trois fiches, Opus | 16 $ | 530 000 |
| S413, S414 : deux fiches, Sonnet | 9 $ | 280 000 |
| S450 : une fiche, Sonnet | 7 $ | 270 000 |
| La file du moteur de l'iPhone debout (S510 à S513), Opus | 81 $ | 540 000 |
| Le panneau de droite du Mac (S602 et suite), Opus | 90 $ | 590 000 |

Ce qui coûte n'est pas ce que Claude écrit (13 à 20 % du prix), c'est ce qu'il **relit** à chaque pas. Les sessions à 81 et 90 $ sont restées ouvertes des heures : à chaque réveil après une pause, elles repayaient tout leur contexte. Rien que cela a coûté 24 $ à la première, 16 $ à la seconde.

**Les règles qui tiennent le budget :**

1. **Une session neuve par ligne du tableau**, qui committe et se ferme. Jamais de réveil après une heure de pause : recharger 500 000 jetons de contexte coûte 4 $ avant d'avoir rien fait.
2. **Une seule session à la fois**, sans sous-agent. Rien ne s'attend, rien ne se refait.
3. **Chaque fiche dit quels fichiers ouvrir** (« Ouvrir »). On ne parcourt pas le dépôt pour les trouver.
4. **Le contexte reste sous 300 000 jetons.** Au-delà, la session committe ce qu'elle a et la suivante reprend de là.
5. **Les essais** : ceux des fichiers touchés. La suite entière, une seule fois, en S790. Leur sortie va dans un fichier, on n'en lit que la fin.
6. **Le coût réel se relève à la fin de chaque session** et s'écrit dans la dernière colonne. Une session qui passe une fois et demie son plafond s'arrête et te le dit.
7. **Les 8 € de S790 sont mis de côté dès le début.** Aucune session ne part si elle peut mener le cumul au-dessus de 142 €.

**Si l'argent manque, on coupe dans ce qui n'est pas encore fait, dans cet ordre** : S752 (8 €, OPEN LAB le fait déjà sur l'iPhone) ; les tables d'ondes de S751 (environ 5 €) ; le tempo par scène et SPREAD (environ 3 €). L'app reste entière à chaque installation : s'arrêter à 50 ou à 90 € laisse une version finie.

**Le temps** : environ 8 h 45 du mien, une session après l'autre (S, 20 minutes ; M, 35 ; L, une heure ; S710 et S711 ensemble en ont pris 36). Sans ton écoute, ni les reprises.

## Les étapes

| Étape | Sessions | Ce que tu installes | Budget | Mon temps |
|---|---|---|---|---|
| **1 · Des pas qui vivent** | 1 à 5 | Tes ajouts acid sur l'iPhone ; les conditions par pas ; REC libre et métronome ; garder un pas, revenir en arrière ; CHOP, plusieurs samples sur le clavier | 50 € | 3 h 50 |
| **2 · Un morceau plus grand** | 6 à 8 | 8 variations, 16 scènes, un son et un tempo par scène, des samples d'une minute | 40 € | 2 h 45 |
| **3 · Le Lab dans les bras** | 9 à 11 | Les nuages de grains, les tables d'ondes ; cordes, voix, nappes et bandes sur le Mac ; la passe finale | 31 € | 2 h 10 |

L'étape 1 ne touche pas au format des morceaux. L'étape 2 le change une seule fois. Plusieurs samples sur le clavier (S750) passe de la dernière étape à la première : c'est le même code que CHOP.

## Étape 1 · Des pas qui vivent

### Session 1 · S720 · Une seule base (S)
- Trois branches à prendre dans `claude/nifty-rubin-89659b` : `claude/moteur-mental` (4 commits : gamme « Phryg. dom. », filtre AOU, LFO rapide ou en une passe), `claude/iphone-mac` et `claude/dossier-commun-iphone` (1 chacune).
- Essayé à blanc : deux conflits avec la première, aucun avec les autres.
- **Ouvrir** : `app/essais/unitaires/bras-sound.test.ts` et `app/src/interface/bras/sound/LISEZMOI.md`, les deux en conflit ; `contrats/figes/` si `generer.py` se plaint.
- **Essayer** : `make -C mac contrats`, types, `bras-sound` (sans fenêtre et dans l'app), le rendu de `demo.sds`.
- Fini quand : la démo rend les mêmes octets qu'avant ; un de tes morceaux acid s'ouvre et se rend avec sa gamme et son filtre.

### Session 2 · S721 · Conditions par pas et métronome, le moteur (M)
- De S720 : un réglage de plus change les tirages des essais au hasard ; s'il en tombe un (`sortes.test.ts`, `kits-de-plus.test.ts`), lire d'abord ce que le tirage a fait. `morceaux_deplacer` d'`atelier-essais` échoue déjà avant la réunion (un fichier renommé d'une capitale).
- `pas.condition` et `frappe.condition`, à la fin de leurs modules. Toujours (au repos) ; First, Not first, Last ; Fill, No fill ; 1:2 à 2:2, 1:3 à 3:3, 1:4 à 4:4, 1:8 à 8:8. Se combine avec la chance.
- **Ce qu'on compte** : les tours de la boucle depuis le départ de la scène, avec la longueur de la piste, ou celle du fût s'il a la sienne. Les pas se comptent toujours depuis le début du morceau : le hasard d'aujourd'hui ne bouge pas.
- **Last** : dans le morceau, le dernier tour de la scène. Lancée à la main, la suivante ne se sait qu'une fois demandée : c'est alors le tour qui reste avant qu'elle parte.
- **Fill** : dès qu'un kit a un pas « Fill », c'est lui que joue le fill, à la place des quatre tout faits.
- Au passage : roulements de 4 à 8 ; décalage de ±50 à ±125 ms (`prevoir` compte avec 50, à changer avec lui).
- **Le métronome** : un clic daté à l'échantillon, après le général, avec une mesure de décompte. Ni l'export, ni CATCH ne l'entendent.
- Un bras imprimé fige un tour : sa boucle s'allonge du cycle des conditions, et l'app refuse au-delà de seize mesures.
- **Ouvrir** : `contrats/reglages/pas.json`, `contrats/messages.json` ; `moteur/src/sequence/sequenceur.cpp` (`pas_sort`, `pas_agit`, `prevoir`, `voir_les_kits`), `morceau.*`, `futs.h`, `conducteur.*` ; `moteur/essais/sequence/hasard.cpp` et `variations.cpp`, dont l'essai prend la forme ; `app/src/modele/imprimer.ts`.
- **Essayer** : `atelier-essais` sur `sequence`, puis sous RealtimeSanitizer.
- Fini quand : un morceau sans condition rend les mêmes octets ; quarante morceaux au hasard donnent les mêmes notes que leurs tours écrits à la main, l'un derrière l'autre.

### Session 3 · S722 · Conditions par pas, les écrans (M)
- iPhone : une case WHEN dans STEPS, à côté de CHANCE, pour les notes comme pour les frappes ; un signe discret sur le pas. Mac : sous la grille de COMPO.
- L'écran montre le tour où l'on est, sinon « 3:4 » ne se comprend pas en écoutant.
- Vers la DS, qui n'a pas de conditions : une perte de plus, dite avant l'envoi.
- **Ouvrir** : `bras/pas/panneau.ts`, `case.ts`, `pas.ts` ; `bras/grille/loi.ts`, `grille.ts` ; `bureau/compo/ligne.ts`, `loi.ts`, `dessin.ts` ; `modele/versDs.ts`, `textes/bras-pas.ts`, `textes/bureau-ds.ts`.
- **Essayer** : `bras-pas`, `bras-grille`, `bureau-grille`, `versDs`.
- Fini quand : poser, changer, ôter et défaire se font d'un doigt et à la souris, devant le vrai moteur.

### Session 3 · S723 · REC libre et le bouton du métronome (M)
- REC : AT STEP (aujourd'hui) ou FREE, où la note garde son avance ou son retard. CLICK et le décompte, dans la feuille du morceau.
- **Ouvrir** : `bras/rec/lois.ts`, `rec.svelte.ts` ; `bureau/rec/prise.svelte.ts`, `rec.ts` ; `bras/feuilles/song/`.
- **Essayer** : `bras-rec`, `bureau-rec`.
- Fini quand : une prise FREE se rejoue à 3 ms de ce qui a été joué dans l'essai. Le retard du doigt, lui, se mesure sur ton iPhone.

**Ce que laisse la session 3** (S723 faite dans un second temps) :
- *Les trois essais tombés de S721* passent. `sortes.test.ts` montrait un vrai défaut : une source (suiveur, Pompe) qui visait une tranche libre se mettait à entendre la piste qui y déménageait, et ne revenait pas (`demenager`, `operations.ts`). Les deux autres supposaient trop : un morceau tiré au sort avait deux pistes de la même teinte, et l'« instrument » d'un autre était devenu un kit.
- *S722* : la case WHEN est dans STEPS (iPhone) et sous la grille (Mac) ; `bras/pas/tours.ts` la porte pour les deux, `modele/conditions.ts` tient la loi du tour (la même que `Sequenceur::condition_tenue`), `magasin.tours` le message. Le décompte (`tours.decompte`) n'est encore lu par aucun écran. `essais/app/bras-pas.test.ts`, « un pas tenu », tombe une fois sur deux ou plus sur cette machine, avec ou sans les changements de S722 : une mesure de niveau, à 6 dB près.
- *S723* : les trois réglages sont à l'app, pas au morceau (`interface/etat/metronome.svelte.ts`) ; dans SETTINGS sur l'iPhone, en bas à gauche de SETTINGS › CLOCK AND KEYS sur le Mac, pas sur l'iPad. REC libre écrit `pas.decalage` (`frappe.decalage` pour un kit), borné à 125 ms. Les 3 ms se jugent sur ce que la prise écrit, contre l'instant qu'elle retient du doigt ; le son rejoué et le retard du doigt sur l'iPhone ne sont pas mesurés. Aucun écran ne montre le décompte : il s'entend.

### Session 4 · S724 · Garder et revenir (M)
- L'app seule, rien au moteur.
- **Garder un pas comme son** : le son du bras avec les réglages de ce pas, dans tes sons. C'est l'astuce la plus appréciée des propriétaires de la Digitakt II.
- **Le point de retour** : un geste le pose, un autre y ramène tout le morceau, en jouant, d'un seul « défaire ».
- **SPREAD** : tant de coups étalés sur tant de pas (l'euclidien), dans la ligne des lettres. Il écrit des pas ordinaires.
- **Le début, la fin et le sens d'un sample posé sur un fût, sur le Mac** : ce que S712 a fait pour l'iPhone.
- **Ouvrir** : `bras/pas/verrous.ts` (`entendu` donne déjà le son avec les réglages d'un pas), `ligne.ts` ; `modele/sons.ts`, `historique.ts`, `operations.ts` ; `bras/sound/sample.ts` (les coupes d'un fût), `bureau/sound/etapes.ts`, `bureau/RESTE.md`.
- **Essayer** : `bras-pas`, `sons`, `historique`, `bureau-sound`, `bureau-reste`.
- Fini quand : le son gardé et le pas d'origine rendent le même son ; revenir ne fait pas sauter la lecture.

**Ce que laisse la session 4** :
- *Les trois premiers points sont sur l'iPhone seul* (la fiche n'ouvrait que ses fichiers) : le Mac n'a ni KEEP, ni point de retour, ni SPREAD. Leur loi est sans écran (`modele/etaler.ts`, `modele/retour.ts`, `sonotheque.garderDe`) : le Mac n'aurait que les boutons à faire.
- *KEEP* prend la place de SPREAD quand le pas tenu ou choisi a ses réglages. Le son gardé et le pas d'origine rendent le même son au bit près devant le moteur, pour des réglages du son ; un verrou sur le volume ou le panoramique de la piste ne tient pas dans un fichier de son.
- *Le point de retour* est un drapeau entre REC et COMPO : toucher le pose puis y ramène, tenir le repose. Il n'est pas écrit avec le morceau : fermer l'app ou ouvrir un autre morceau l'oublie.
- *SPREAD* s'entend avant de s'écrire, comme IDEA.
- *Pas vérifié* : l'écoute, et les gestes sous de vrais doigts sur l'iPhone (ils le sont sous les doigts de l'essai).
- *Un défaut d'avant, vu en passant* : `essais/app/bureau-tour.test.ts` tombe, avec ou sans cette session, sur COMPO à 1180 × 760 (le cadre de `pas.degre` passe sur ROOT).

### Session 5 · S725 · CHOP (M)
- Un fichier coupé à ses coups, seize tranches au plus, **chacune sur une touche** du bras. STEPS montre une ligne par tranche.
- Rien de neuf au moteur : un `.son` porte déjà seize zones et la voix les lit. L'app sait trouver les coups (`coups`) et écrire le fichier (`ecrireSonLab`).
- Sur le ruban : glisser une coupe, en ajouter une, en ôter une ; EVEN pour des parts égales ; SHUFFLE pour rebattre les pas.
- Seize et pas soixante-quatre : c'est ce que lisent le `.son`, le Lab et la DS. Un CHOP peut donc partir sur ta DS.
- **On le fait sur l'iPhone** : la feuille FILES n'est pas sur le Mac, qui l'ouvre, le joue et règle ses coupes dans SOUND. L'y mettre demanderait une fiche de plus (S743, plus bas, la contient).
- **Ouvrir** : `bras/fichiers/onde.ts`, `loi.ts`, `fichiers.svelte.ts` ; `modele/sonLab.ts` ; `bras/sound/sample.ts`, `ruban.ts`, `groupes.ts` ; `bras/grille/loi.ts` (les lignes).
- **Essayer** : `bras-fichiers`, `bras-grille`.
- Fini quand : un break rejoué dans l'ordre redonne le break ; chaque tranche part à moins de 2 ms de son coup.

### Session 5 · S750 · Plusieurs samples sur le clavier (M)
- Plusieurs fichiers pour un seul instrument, seize au plus, chacun posé à sa note : celle de son nom (« Piano C3 »), sinon celle qu'on y entend.
- **Ouvrir** : les mêmes que S725.
- Fini quand : un piano de huit notes joue chaque note juste, sans saut de volume d'une zone à l'autre.
- **Puis l'installation 1**, iPhone et Mac.

**Ce que laisse la session 5** :
- *CHOP* : dans FILES, en bas de SAMPLES et de LOOPS. Le bras devient MELODY et ses quatre variations sont remplacées. Un break d'essai rejoué par le moteur ressemble au fichier à 0,999, à une trame près d'un tour à l'autre. Une découpe est un `.son` ordinaire, sans rien de neuf au format ni au moteur (`bras/fichiers/decoupe.ts`).
- *Rien ne s'étire* : plus vite que le fichier, une tranche coupe la précédente ; plus lent, il y a des trous. L'étirement serait une fiche à part.
- *Le Mac* a SLICE, CUT, WAY et LEVEL dans SOUND ; SPLIT, JOIN, EVEN, HITS et SHUFFLE ne sont que sur l'iPhone, comme prendre un fichier par CHOP ou KEYS. Leur loi est sans écran.
- *Le dessin en haut de STEPS* dit la tranche, 1 à 16, comme les lignes de la grille (`enTranches`, `bras/pas/vue.ts`). Celui de CHANCE et de ROLL garde la note, en tout petit.
- *KEYS* : huit notes rendues par le moteur, chacune à moins de 0,06 demi-ton, 0,65 dB d'écart au plus. Une fois pris, on n'ajoute pas un fichier à l'instrument : on le refait. SOUND montre l'onde de la zone du milieu.
- *Pas vérifié* : l'écoute, de vrais breaks et de vrais pianos (les fichiers d'essai sont calculés), les gestes sous de vrais doigts, la vitesse d'un glissé sur l'iPhone (13 ms par recoupe pour douze secondes, sur le Mac).

## Étape 2 · Un morceau plus grand

### Session 6 · S730 · Le format 9 et le moteur (L)
- **Pas** : 128 par piste, variations A à H. Les pas 65 à 128 d'un instrument suivent les siens ; ceux d'un fût vont après les 512 frappes d'aujourd'hui, dont aucune ne change d'adresse.
- **Deux pièges relevés** : une boucle qui passe le pas 64 reprend aujourd'hui au premier (32 pas depuis D jouent D puis A), et doit continuer de le faire dans les morceaux d'avant ; `piste_case` dit déjà 4 pour « se taire », E à H y prennent 5 à 8.
- **Scènes** : 16.
- **Un son par scène** : une scène retient des réglages d'un bras, comme un pas le fait. Le pas l'emporte sur la scène, la scène sur le bras. Tout ce qui se verrouille y va (filtre, enveloppes, dosage des effets, volume), pas le choix de l'instrument ni du sample.
- **Un tempo par scène**, 0 : celui du morceau.
- Les codes de messages : la règle d'avant (cent fois la fiche) dépasse 65 535 ; ce plan prend 57 200 à 57 999.
- **Ouvrir** : `contrats/adresses.json`, `reglages/morceau.json`, `PROJET.md` (« Une version de plus ») ; `moteur/src/sequence/morceau.*`, `sequenceur.*` (`pas_ecrit`, `SILENCE`, les verrous) ; `app/src/modele/lire.ts`, `ecrire.ts`, `compiler.ts`, `variations.ts`, `operations.ts`. `NOMBRES.pas` se lit à 116 endroits de l'app : les relever d'abord.
- **Essayer** : `sequence`, `contrats`, les essais de `modele/`, RealtimeSanitizer.
- Fini quand : tous les morceaux des essais rendent les mêmes octets et gardent leur version ; un morceau de 16 scènes et 128 pas se joue, s'enregistre et se rouvre.

**Ce que laisse la session 6** :
- *Rien n'a bougé* : 25 morceaux des essais et deux `.sds` rendent les mêmes octets, gardent leur version et envoient les mêmes messages. `v9_seize.atelier` (seize scènes, 128 pas, un son et un tempo chacune) se joue par le vrai moteur, s'enregistre et se rouvre.
- *Pour S731* : la version 9 n'est lue par aucune app installée ; un long sample en AAC peut y ajouter sa clé sans version 10. Il faut alors l'ajouter à `depasseLaHuitieme` (`modele/ecrire.ts`), sinon le morceau s'écrirait dans une version qui ne le lit pas. La limite de 16 Mo ne touche pas au format, mais une app d'avant refuse un fichier de plus de 8 Mo : un morceau qui les passe doit aussi être en version 9.
- *Pour S732 et S733* : `interface/etendue.ts` tient les écrans à 64 pas, quatre lettres et huit scènes. Chaque endroit qui s'en sert est à revoir (`grep etendue`) ; les constantes ôtées une à une, le fichier s'en va. Une frappe s'adresse par `rangDeFrappe`, une boucle se lit avec `tourDe`.
- *Pour l'écran SOUND d'une scène* : écrire par l'opération `retenir`. Tourner un bouton que la scène retient ne s'entend pas tant qu'on écrit au bras : c'est la valeur de la scène qu'il faut changer. Une case lancée seule ne prend que la lettre, pas le son.
- *Un morceau de seize scènes devant les écrans d'aujourd'hui* : le Mac en montre huit, l'iPhone les seize, serrées ; rien ne casse. Nos écrans ne savent pas encore en faire un.
- *Limites* : une boucle imprimée ne s'étire pas au tempo d'une scène, et l'impression ignore ce que la scène retient. Un effet remplacé quand un bras change de type perd ce que les scènes en retenaient. La DS garde 64 pas et huit scènes, et le dit (« THE FIRST 8 SCENES », « ONE SOUND FOR ALL SCENES »).
- *Deux essais à reprendre* : `compo-tout-regler` attend −50 ms au décalage d'un pas, qui va à −125 depuis S723 ; `metronome_sort_avec_la_noire…` tombe environ une fois sur quatre : le son comparé est le même, c'est le relevé, lu d'un autre fil, qui varie. Sans doute là avant S730, pas vérifié.
- *Pas vérifié* : l'écoute, et ce que coûtent seize scènes au processeur de l'iPhone.

### Session 7 · S731 · La place des samples (M)
- Un sample court reste tel quel. **Au-delà de quatre secondes, il se range en AAC à 256 kbit/s**, comme un bras imprimé : le code est là, sur le Mac et l'iPhone, et une boucle y tient sans couture.
- La limite d'un morceau passe de 6 à 16 Mo : environ six minutes de son en stéréo, contre 25 à 36 secondes aujourd'hui. Un sample ou un fût peut durer une minute.
- **D'abord mesurer** : enregistrer un morceau de 16 Mo quand l'app passe derrière (iOS laisse cinq secondes ; sur le Mac, 5 Mo en prennent 0,17).
- **Ouvrir** : `moteur/src/impression/aac.*`, `boucle.*` ; `voix/oscillateurs/sample.*` ; `modele/projet.ts` (`ETATS_MAX`, `SAMPLE_SECONDES_MAX`), `lire.ts` (`TAILLE_MAX`) ; `bras/fichiers/loi.ts` (`SECONDES`).
- **Essayer** : `osc_sample`, `impression`, `lire`, `bras-fichiers`, `pont-coque-lourd`.
- Fini quand : un morceau plein s'enregistre en moins de deux secondes sur l'iPhone, sinon la limite descend.

**Ce que laisse la session 7** :
- *Mesuré d'abord* : un morceau de 17,6 Mo s'enregistre en 0,2 s dans un vrai WebKit avec le `Dossier.swift` de l'app, sur le Mac (0,7 s dans la coque d'essai, 15,4 Mo). La limite de 16 Mo reste donc.
- *Rien n'a bougé* pour un morceau d'avant : les seize projets des essais rendent le même fichier, à l'octet, par le moteur d'avant et par celui-ci, et gardent leur version. Un sample de quatre secondes ou moins reste au bit près.
- *Le poids* : une minute en stéréo fait 2,1 Mo sur un bras (32,7 kHz) et 2,6 sur un fût à 48 kHz ; un morceau en tient six ou sept. **Le débit n'est pas toujours 256** : le codeur du système refuse plus de 192 kbit/s à 32 kHz, la fréquence d'un bras, et un sample mono en prend 128, autant par voie.
- *Pour S732 et S733* : rien à dessiner de plus. Un écran qui lit l'onde d'un sample passe par `etat/serre.svelte.ts` (`echantillonsDuFut`, `zoneDuMilieu`), jamais par `octets` : un long sample est plat un instant, le temps que le moteur le déplie, puis se redessine. Les huit fûts, les tranches de CHOP et leurs gestes n'ont pas changé.
- *Pour S740* : ce que rend un bras rééchantillonné se pose par `serrerLeFut` ou `serrerLeSon` avant l'opération, comme FILES (`faconner`, puis `preparer`) ; ne pas compter ses quatre secondes. Le micro, de même.
- *`LUE_PAR_L_IPHONE` reste à 8* : à monter à 9 avec l'installation 2, comme prévu.
- *Un défaut trouvé en route* : le moteur lâchait l'app dès que plus de 4 Mo attendaient de partir ; déplier une minute le faisait redémarrer. Sa file en tient 20, une réponse à la fois.
- *Limites* : prendre une minute en stéréo demande 2,9 s sur le Mac, la page occupée une bonne seconde. Un fût d'une minute se prépare en 0,4 s, pendant lesquelles le moteur n'écoute pas l'app (le son, lui, continue). Une boucle (LOOP, CATCH) ne se serre pas. L'étagère des fûts gardés (Keep) ne tient que cinq millions de signes en tout.
- *À mesurer sur l'iPhone, à l'installation 2* : enregistrer un morceau plein en passant derrière (iOS laisse cinq secondes) ; le rouvrir ; prendre une minute ; la mémoire de six fûts d'une minute ; et l'écoute : l'AAC d'un long sample, sa boucle, ses coupes. Rien n'a été écouté.

### Session 8 · S732 · Les écrans de l'iPhone (M)
- Huit lettres dans STEPS, seize scènes dans SCENES, sans cible sous 44 points.
- Dans la feuille d'une scène, SOUND : ce qu'on tourne alors n'est qu'à elle. Un rond le dit, comme pour un pas.
- **Ouvrir** : `bras/pas/ligne.ts`, `ici.svelte.ts`, `jouee.ts` ; `bras/pages/scenes/page.ts`, `bras/scenes/*`, `bras/feuilles/scene/feuille.ts` ; `bras/sound/mener.ts`.
- **Essayer** : `bras-pas`, `bras-scenes`, `bras-tailles`.
- Fini quand : les gestes au hasard passent sur un petit et un grand iPhone.

### Session 8 · S733 · Les écrans du Mac (M)
- Les mêmes, dans COMPO et LIVE. L'APC mini a huit rangées : il montre les scènes huit par huit.
- **Ouvrir** : `bureau/compo/ligne.ts`, `bureau/live/scenes.ts`, `colonnes.ts`, `loi.ts` ; `bureau/manettes/suivre.ts`.
- **Essayer** : `bureau-grille`, `bureau-live`, `bureau-manettes`.
- Fini quand : le même morceau passe de l'iPhone au Mac et en revient à l'octet près.
- **Puis l'installation 2**, iPhone et Mac le même jour : un morceau au format 9 ne s'ouvre pas dans une app d'avant.

**Ce que laisse la session 8** :
- *Les lettres* : quatre à la fois, A à D ou E à H (la moitié de celle qu'on regarde), sur les deux appareils. Sur l'iPhone, retoucher la lettre qu'on regarde montre sa pareille ; sur le Mac, un chevron. Ni l'un ni l'autre ne lance rien.
- *Les scènes* : par pages (huit lignes au plus ; sur l'iPhone, tout tient s'il y en a neuf ou moins et que la place y est). La page suit la scène qui joue. L'APC mini montre la page de l'écran : on ne la tourne pas depuis l'appareil.
- *Le son d'une scène* : une feuille sur chacun (`bras/feuilles/scene-son/`, `bureau/feuilles/scene/`), la loi dans `bras/scenes/son.svelte.ts`. Elle ne tient que ce qui se verrouille : pas le kit.
- *`interface/etendue.ts` reste* pour les deux écrans qu'on ne montre plus au quotidien : l'ancienne fenêtre du Mac (`modes/`) et l'établi de l'iPad (`etabli/`), à 64 pas, quatre lettres et huit scènes.
- *Les pads* (APC, Launchkey) montrent soixante-quatre pas d'un motif, depuis la variation qu'on regarde : au-delà de quatre mesures, le reste s'écrit à l'écran.
- *`LUE_PAR_L_IPHONE` vaut 9.*
- *Pour S751 et S752* : les cases d'une scène viennent de `casesDe` (SOUND) : un réglage neuf qui se verrouille y arrive sans rien faire ; une page GRAIN s'ajoute aux groupes de `groupesDeScene`.
- *Pour S790* : les deux essais d'avant restent à reprendre (session 6). La suite entière n'a pas été passée.
- *Pas vérifié* : rien n'a été touché ni écouté sur l'iPhone installé, ni l'APC à la main ; ce que coûtent seize scènes au processeur. Et ce que la session 7 laissait à mesurer sur l'iPhone.

## Étape 3 · Le Lab dans les bras

### Session 9 · S751 · Grains et tables d'ondes (L)
- La voix apprend à lire un nuage, avec les réglages du Lab, et une table d'ondes tirée d'un fichier. Le moteur de grains existe en C (`grain_nuage_t`) : on l'appelle, on ne le réécrit pas.
- Un bras qui en joue un n'a plus à rester du côté de la DS : il prend les filtres, les LFO et les effets de l'app.
- Dans SOUND, le groupe SAMPLE prend une page GRAIN : taille, densité, place, vitesse, gel, dispersion.
- **Ouvrir** : `source/coeur/grain.h`, `grain.c` ; `voix/oscillateurs/sample.*`, `tables.*`, `oscillateurs.cpp` ; `modele/importer.ts` (`PAR_GRAINS`, `EN_TABLE`), `sonLab.ts` ; `bras/sound/sample.ts`.
- **Essayer** : `osc`, `import`, `bras-sound`, RealtimeSanitizer.
- Fini quand : le même nuage, joué par la DS et par l'app, se ressemble au spectre ; le banc sur ton iPhone reste sous 80 % (14 Pro, huit pistes pleines aujourd'hui : 61 %).

**Ce que laisse la session 9** :
- *Le son* : `nuage.lecture` (module `nuage`, 17 réglages) dit comment se lit le sample d'un bras : d'un trait, par grains, en table d'ondes. Les grains sont ceux de la DS (`grain.c`, appelé, pas récrit), un nuage par note ; `source/` n'a pas bougé, les ROM non plus.
- *Contre la DS* : sans hasard, note à note, 0,02 centième et 0,02 dB ; les cinq nuages tout faits, à 0,43 dB près au total et 2,5 dB par tiers d'octave ; une table d'ondes, 0,15 centième et 0,75 dB par harmonique au pire.
- *Un morceau de la DS* qui lit un son du Lab ainsi n'est plus tenu à la console, et y retourne avec les mêmes octets (seize nuages au hasard). Reste à la console : un nuage qui puise dans deux samples. Un nuage que les notes se partagent devient un nuage par note.
- *À l'écran* : sur l'iPhone, deux pages de plus sous SAMPLE ; sur le ruban, le doigt y mène PLACE. Sur le Mac, une page GRAINS après BODY. WAVES ne se propose que d'un fichier fait de cycles : un WAV de cycles de 2048 trames se reconnaît à la prise (chaque cycle ressemble au suivant), et un son du Lab le dit.
- *Le format ne change pas* (version 9 au plus) : au repos, un morceau garde sa version et ses octets. **L'iPhone installé ouvre un morceau à grains et garde ses réglages, mais joue le sample d'un trait** jusqu'à l'installation 3 : `LUE_PAR_L_IPHONE` n'en prévient pas.
- *Ce que ça coûte*, calculé sur le Mac : un bras qui lit son sample par grains coûte 1,6 fois le même d'un trait, une nappe 2 fois, tout à fond 2,5 fois. Au repos, rien de plus (15,4 s de calcul pour la démo, avant comme après).
- *Pour S752* : un sample rendu par le Lab entre par `ecrireSonLab` ; `cycle` en fait une table d'ondes. PAD ou TAPE peuvent se régler ensuite par grains sans rien de plus.
- *Pour S790* : le banc de l'iPhone n'a aucun morceau à grains ; en ajouter un (deux bras en nappe) avant de dire « sous 80 % ». `futs_sample_se_refuse_ou_se_redit` (`echantillon.cpp:168`) échoue depuis qu'un fût dure une minute : il attend encore un refus à quatre secondes. À reprendre dans `mac/CLAUDE.md` : « lus par grains ou en table d'ondes, ils restent à la console » n'est plus vrai ; 595 réglages.
- *Pas vérifié* : rien n'a été écouté, ni touché sur un téléphone ; la charge sur l'iPhone n'est pas mesurée (il faudrait y installer l'app) ; de vraies tables d'ondes du commerce, seulement des fichiers fabriqués.

### Session 10 · S752 · Cordes, voix, nappes, bandes (M)
- Les calculs du Lab dans une bibliothèque pour le Mac aussi. Depuis un sample : MAKE, puis PLUCK, TALK, PAD ou TAPE ; le résultat est un sample comme un autre.
- Sur l'iPhone, OPEN LAB le fait déjà : cette fiche sert surtout au Mac. C'est donc la première à sauter si l'argent manque.
- **Ouvrir** : `mac/iphone/lab/Makefile` (la même bibliothèque, pour macOS), `labo/source/modele/cuire_*.c`, `labo/source/moteur/rendu_sample.c`, `labo/essais/rendu.c`.
- **Essayer** : le rendu contre celui de `labo/essais`, `bras-fichiers`.
- Fini quand : le même geste rend les mêmes octets que le Lab.

**Ce que laisse la session 10** :
- *À l'écran*, sur le Mac seulement : SOUND › OSC, sous les réglages d'un bras qui joue un fichier, MAKE puis PLUCK, TALK, PAD ou TAPE, avec les réglages de départ de chaque type. Un « défaire » rend le fichier. Offert d'un seul son (ni tranches, ni table d'ondes). Ce qui est fait devient le son d'« avant » de COMPARE.
- *Comment* : un programme à part, `atelier-lab`, à côté du moteur, et non une bibliothèque dans le moteur : les variables globales du Lab n'y croisent rien. Le code du Lab est compilé tel quel ; `source/` et `labo/source/` n'ont pas bougé. Aucun message ni format neuf : le résultat est le `.son` du Lab, relu comme les autres. `--importer` accepte un `.son` de plus d'un mégaoctet.
- *Les octets* : `labo/essais/atelier.c` compare, pour les quatre types, le geste au stylet dans le Lab et le programme de l'Atelier : identiques quand les deux sont optimisés. Sans optimisation, une nappe diffère d'une unité sur 58 trames des 261 728 : l'essai ordinaire du Lab saute cette comparaison-là.
- *Essayé* : `labo/essais/atelier` compilé en `-O2`, `essais/unitaires/pas-lab`, `bureau-sound` en entier, `atelier-essais import`, les types et la forme. `bras-fichiers`, que la fiche nomme, n'a pas été passé : rien de l'iPhone n'est touché.
- *Pour S790* : le paquet du Mac embarque `atelier-lab` (`electron-builder.cjs`, `paquet.mjs`), mais aucun paquet n'a été fait depuis. La CI ne part pas d'un changement de `labo/` seul, qui peut pourtant casser `atelier-lab` : à ajouter à `atelier.yml`. `mac/CLAUDE.md` dit « trois programmes » : ils sont quatre.
- *Pas vérifié* : rien n'a été écouté ; l'égalité avec le Lab **de l'iPhone**, compilé par Xcode en `-Os` ; un son ainsi fait envoyé à la DS.

### Session 11 · S790 · La passe (M)
- La suite entière, une fois. Le banc sur ton iPhone. Les modes d'emploi, `mac/CLAUDE.md`, `PROJETS.md`, `contrats/PROJET.md`.
- Fini quand : 0 échec, puis **l'installation 3**.

**Ce que laisse la session 11** :
- *À zéro échec* : le moteur (normal, AddressSanitizer, RealtimeSanitizer), les contrats, les types, la forme et les essais sans fenêtre.
- *19 échecs sur 1 271 dans les essais à fenêtre*, installés quand même sur ta réponse : la règle « 0 échec » n'est pas tenue. Dix sur l'établi de l'iPad (une rangée qui dépasse au kit : sans doute les vingt et un kits pour huit places) ; `futs-panneau`, `futs-parcours`, `futs-sample`, `parcours-ecrans` et `sonotheque-moteur` (huit kits attendus) suivent aussi les sons et les kits de batterie des 29 et 30 décembre, cause non vérifiée sauf pour le dernier ; `coque` (le pont « lab » en plus) et `double-clic` (8 Mo attendus) sont des attentes d'avant ; `bureau-tour` : à 1180 × 760, COMPO 2, le réglage `pas.degre` passe sur ROOT ; `wifi` : « as is » au lieu de « DS » sur un sample reçu de la console, pas regardé.
- *Réparé en route* : la carte des fûts se rangeait autrement d'une compilation à l'autre ; ses points ont bougé une fois, les sons non. Le métronome, les frappes, le refus d'un fût et le banc suivent ce qui a changé exprès.
- *Installé* : l'iPhone 14 Pro (l'app s'ouvre) ; le Mac (signature vérifiée, `atelier-lab` dans le paquet, l'app pas ouverte).
- *Le banc* : un cinquième morceau, « Grains » (deux bras en nappe), pas encore lancé sur l'iPhone : appui long sur l'icône, Bench, le moteur seul.
- *Pas vérifié* : rien n'a été touché ni écouté.
- *Ensuite* : poussé et réuni dans `main` le 31 décembre. La suite à donner : `REPRENDRE.md`.

Les chemins sans racine partent de `mac/app/src/interface/` (`bras/`, `bureau/`, `textes/`), de `mac/app/src/` (`modele/`) ou de `mac/moteur/src/` (`voix/`).

## Comment on travaille

- Tout part de `claude/nifty-rubin-89659b`, qui porte la version de ton iPhone. **Rien n'est poussé** : la branche contient le plan du Mac, pas publié.
- Une session à la fois, deux fils au plus, une seule app à la fois.
- Tout réglage neuf ne fait rien au repos : un morceau d'avant sonne pareil, à l'octet.
- Une fiche ne dit jamais « ça sonne » : elle dit ce qu'elle a mesuré. L'écoute, c'est toi, à la fin de chaque étape.

## Ce que je te propose de trancher

1. **Une scène change les réglages d'un bras, pas son instrument.** Changer d'instrument demanderait deux synthés par piste. Pour un tout autre son, un autre bras que les scènes font entrer.
2. **Les longs samples compressés**, à la qualité que tu as choisie pour les bras imprimés. Sans perte, il faudrait refaire la forme du fichier : une fiche de plus.
3. **Un pas « Fill » remplace les fills tout faits** dans son kit.
4. **Les calculs du Lab dans les écrans de l'app**, plutôt que ses écrans de DS. OPEN LAB reste sur l'iPhone.

Sans un mot de toi là-dessus, je pars avec ces quatre choix.

## Ce qui peut coincer

- **Le budget est une estimation**, tirée de sessions semblables : une fiche peut coûter le double. C'est pour cela que chaque session a un plafond et que l'ordre des coupes est écrit d'avance. Ni les 29 € de réserve ni ces règles ne comptent ce que tu demandes en plus en route.
- **Ton adhésion Apple** : ton compte annonçait le 27 qu'elle finit le 31 décembre 2026. Je n'ai pas vérifié depuis. Le profil de l'app court jusqu'au 16 décembre 2027, mais sans adhésion une nouvelle signature peut échouer.
- **Le format 9** : un morceau qui s'en sert ne s'ouvre plus dans une app d'avant. iPhone et Mac s'installent le même jour.
- **La DS** ne prend ni les conditions, ni les pas au-delà de 64, ni le son par scène. L'app le dit avant l'envoi.
- **Le processeur de l'iPhone** : les grains s'ajoutent à 61 %. Le banc dit s'il faut baisser la qualité quand tout joue.

## Plus tard, sur ton mot

**Repris le 1er janvier 2027** dans `PLAN-POSTS.md`, à la racine : S740 y est la session 12, S741 et S742 la 13, S743 la 14, S760 la 15, S761 la 16. Ce qui suit est l'idée d'origine ; l'entrée son de l'iPhone y a changé de chemin.

Mis de côté le 30 décembre 2026. Hors du budget. S740 demande la place que fait S731 ; S760 ne demande rien.

### S740 · L'entrée son : Opus 5.6, `xhigh`, L
- Après : S731. iPhone : l'entrée de l'unité audio qui sort déjà le son (`sortie_ios.mm`), ouverte seulement pendant qu'on enregistre. Mac : l'entrée choisie, et l'autorisation du micro dans l'app signée.
- Le départ : au doigt, au premier son, ou à la mesure ; une, deux, quatre ou huit mesures, une minute au plus.
- Le retard de l'entrée et de la sortie se retire : une prise de quatre mesures tombe sur la grille.
- Fini quand : ce que joue l'app, repris par l'entrée, revient à moins de 2 ms de sa place ; aucune mémoire prise dans le fil du son ; une app qui n'enregistre pas rend les octets d'avant.
- **Le risque** : avec un casque Bluetooth, iOS change la qualité ou la sortie dès que le micro s'ouvre. À voir sur le tien.

### S741 · Reprendre ce qui joue : Opus 5.6, `high`, S
- CATCH va de deux à huit mesures, et peut ne prendre qu'un bras.
- Fini quand : la boucle d'un bras, rejouée, redonne ce bras à la jointure près.

### S742 · L'écran REC SAMPLE, iPhone : Opus 5.6, `high`, M
- Après : S740, S741. FILES › RECORD : le niveau, d'où ça vient, combien de mesures. La prise arrive sur le ruban, on la taille, puis SAMPLE, DRUM, LOOP ou CHOP.
- Elle va dans `Samples/`, donc aussi dans Fichiers. Le niveau ne se corrige pas d'office : c'est un reproche fait à la Digitakt II.
- Fini quand : du micro à un bras qui joue, sans arrêter le morceau.

### S743 · L'écran REC SAMPLE, Mac : Opus 5.6, `high`, M
- Après : S742. Le même, à la souris. FILES entier vient avec lui : le Mac n'a pas encore tes dossiers `Samples` et `Loops`.
- Fini quand : une prise faite sur l'iPhone s'ouvre sur le Mac, et l'inverse.

### S760 · Un bras joue une machine : Opus 5.6, `high`, M
- Un bras envoie ses notes : le port, le canal, et ses molettes en CC. Datées comme l'horloge, qui part déjà. iPhone (par un câble) et Mac.
- Un pas qui glisse envoie deux notes liées, un accent une note forte : ce qu'attend une TD-3. À vérifier sur la tienne.
- Fini quand : les notes et l'horloge restent ensemble à 1 ms près sur dix minutes, sur un port d'essai.

### S761 · Une machine dans les effets : Opus 5.6, `high`, M
- Après : S740. Un bras dont le son vient de l'entrée, avec ses effets, sa place dans le mixage et dans les scènes.
- Fini quand : le retard de l'entrée à la sortie est mesuré et dit à l'écran.

## Hors du plan

- 128 patterns et 16 morceaux par projet : seize scènes et huit variations par bras suffisent à un morceau, et un autre morceau est un autre fichier.
- 64 tranches par sample, les pistes séparées en direct vers un ordinateur (l'export le fait), dix-sept vitesses de roulement.
- La suite de l'acid (compresseur multibande, filtre par oscillateur, accent de 303 par pas) : elle attend ton choix, à part.
- La ROM de la DS : environ 3 Ko de marge, d'après la même session.
