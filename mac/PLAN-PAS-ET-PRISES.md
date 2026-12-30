# Plan : des pas qui vivent, un morceau plus grand, tes prises dedans

L'app TakoTakt (iPhone et Mac) face à la Digitakt II, d'après la comparaison du 30 décembre 2026 (session « A FAIRTE ENSUITE »). Vingt fiches (S720 à S790), cinq étapes et une réunion de branches avant tout. Chaque étape se termine par une version à installer.

**Rien n'est commencé.** Aucune étape ne part sans ton mot.

## Ce que tu as demandé

« Renseigne-toi profondément sur comment fonctionne la Digitakt 2 », « Où en est TakoTakt par rapport à tout ça ? », « Fais un tableau de ce qu'il faudrait et ce qu'il y a, je compte ajouter le Lab au projet », puis, le soir : « que tu me fasses un plan détaillé de ce qu'il y a à faire ».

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
| Enregistrer dans l'app | Le moteur n'a pas d'entrée son | 3 |
| Plusieurs prises sur le clavier | Le moteur en lit seize ; l'app n'en écrit qu'une | 4 |
| Nuages de grains, tables d'ondes | La voix ne les lit pas ; seul le côté DS du moteur les joue | 4 |
| Notes MIDI vers tes machines | L'horloge part, les notes non | 5 |

## Les étapes

| Étape | Fiches | Ce que tu installes | Mon temps |
|---|---|---|---|
| **0 · Une seule app** | S720 | Tout ce qui est éparpillé, au même endroit, iPhone et Mac | 20 min |
| **1 · Des pas qui vivent** | S721 à S725 | Conditions, REC libre, métronome, garder un pas, CHOP | 3 h |
| **2 · Un morceau plus grand** | S730 à S733 | 8 variations, 16 scènes, un son par scène, des samples d'une minute | 2 h 45 |
| **3 · Enregistrer** | S740 à S743 | Micro, entrée ou ce qui joue, calé sur le morceau | 2 h 30 |
| **4 · Le Lab dans les bras** | S750 à S752 | Plusieurs prises sur le clavier, grains, tables d'ondes, cordes, voix | 2 h 10 |
| **5 · Tes machines** | S760, S761, S790 | Un bras joue une machine en MIDI, une machine entre dans les effets, la passe finale | 1 h 45 |

Les temps sont les miens, une fiche après l'autre : S, 20 minutes ; M, 35 ; L, une heure. Repère : S710 et S711 ensemble ont pris 36 minutes. Ils ne comptent ni ton écoute, ni une visée manquée. **Douze heures et demie en tout.** À deux sessions (une au moteur, une aux écrans), moins, mais pas moitié moins : les écrans attendent souvent leur moteur, et les essais de l'app se gênent sur une même machine.

**Pourquoi cet ordre.** L'étape 1 ne touche pas au format des morceaux et sert tout de suite. L'étape 2 le change une seule fois, pour tout ce qui vient. L'étape 3 a besoin de la place que fait la 2. S760 (le MIDI) ne dépend de rien : elle peut passer devant si tu veux jouer ta TD-3 plus tôt.

## Les fiches

### S720 · Une seule base : Opus 5.6, `high`, S
- Trois branches à prendre dans `claude/nifty-rubin-89659b` : `claude/moteur-mental` (4 commits : gamme « Phryg. dom. », filtre AOU, LFO rapide ou en une passe), `claude/iphone-mac` et `claude/dossier-commun-iphone` (1 chacune).
- Essayé à blanc : deux fichiers en conflit avec la première, un essai et un mode d'emploi ; aucun avec les autres.
- Fini quand : la démo rend les mêmes octets qu'avant ; tes morceaux acid s'ouvrent dans l'app iPhone ; la suite entière passe une fois.

### S721 · Conditions par pas, le moteur : Opus 5.6, `xhigh`, M
- `pas.condition` et `frappe.condition`, à la fin de leurs modules. Toujours (au repos) ; First, Not first, Last ; Fill, No fill ; 1:2 à 2:2, 1:3 à 3:3, 1:4 à 4:4, 1:8 à 8:8. Se combine avec la chance.
- **Ce qu'on compte** : les tours de la boucle depuis le départ de la scène (`tour(k) − tour(k au départ)`), avec la longueur de la piste, ou celle du fût s'il a la sienne. Les pas, eux, se comptent toujours depuis le début du morceau : le hasard d'aujourd'hui ne bouge pas.
- **Last** : dans le morceau, le dernier tour de la scène. En la lançant à la main, le moteur ne le sait qu'une fois la suivante demandée : le tour qui reste avant qu'elle parte.
- **Fill** : dès qu'un kit a un pas « Fill », c'est lui que joue le fill, à la place des quatre tout faits.
- Au passage, dans les mêmes modules : roulements de 4 à 8, décalage de ±50 à ±125 ms (`prevoir` compte avec 50 : à changer avec lui).
- Un bras imprimé fige un tour : sa boucle s'allonge du cycle des conditions, et l'app refuse au-delà de seize mesures.
- Fini quand : un morceau sans condition rend les mêmes octets ; quarante morceaux au hasard donnent les mêmes notes que leurs tours écrits à la main, l'un derrière l'autre ; RealtimeSanitizer.

### S722 · Conditions par pas, les écrans : Opus 5.6, `high`, M
- Après : S721. iPhone : une case WHEN dans STEPS, à côté de CHANCE, pour les notes comme pour les frappes ; un signe discret sur le pas. Mac : sous la grille de COMPO.
- L'écran montre le tour où l'on est, sinon « 3:4 » ne se comprend pas en écoutant.
- Vers la DS, qui n'a pas de conditions : une perte de plus dans `versDs`, dite avant l'envoi.
- Le début, la fin et le sens d'un sample posé sur un fût, sur le Mac (`bureau/RESTE.md`).
- Fini quand : poser, changer, ôter et défaire se font d'un doigt et à la souris, devant le vrai moteur.

### S723 · REC libre et le métronome : Opus 5.6, `high`, M
- Après : S721. REC : AT STEP (aujourd'hui) ou FREE, où la note garde son avance ou son retard.
- Le métronome vient du moteur, daté à l'échantillon, après le général : ni l'export, ni CATCH, ni une prise ne l'entendent. Une mesure de décompte avant REC.
- Fini quand : une prise FREE se rejoue à 3 ms de ce qui a été joué dans l'essai ; le retard du doigt sur l'iPhone, lui, reste à mesurer sur le tien.

### S724 · Garder et revenir : Opus 5.6, `high`, M
- L'app seule, rien au moteur.
- **Garder un pas comme son** : le son du bras avec les réglages de ce pas, dans tes sons. C'est l'astuce la plus appréciée des propriétaires de la Digitakt II.
- **Le point de retour** : un geste le pose, un autre y ramène tout le morceau, en jouant, d'un seul « défaire ».
- **SPREAD** : tant de coups étalés sur tant de pas (l'euclidien), dans la ligne des lettres. Il écrit des pas ordinaires.
- Fini quand : le son gardé et le pas d'origine rendent le même son ; revenir ne fait pas sauter la lecture.

### S725 · CHOP : Opus 5.6, `high`, M
- Un fichier coupé à ses coups, seize tranches au plus, **chacune sur une touche** du bras. STEPS montre une ligne par tranche.
- Rien de neuf au moteur : un `.son` porte déjà seize zones et la voix les lit. L'app sait trouver les coups et écrire le fichier.
- Sur le ruban : glisser une coupe, en ajouter une, en ôter une ; EVEN pour des parts égales ; SHUFFLE pour rebattre les pas.
- Seize et pas soixante-quatre : c'est ce que lisent le `.son`, le Lab et la DS. Un CHOP part donc sur ta DS tel quel.
- Fini quand : un break rejoué dans l'ordre redonne le break ; chaque tranche part à moins de 2 ms de son coup.

### S730 · Le format 9 et le moteur : Opus 5.6, `xhigh`, L
- **Pas** : 128 par piste, variations A à H. Les pas 65 à 128 d'un instrument suivent les siens ; ceux d'un fût vont après les 512 frappes d'aujourd'hui, dont aucune ne change d'adresse.
- **Deux pièges relevés** : une boucle qui passe le pas 64 reprend aujourd'hui au premier (32 pas depuis D jouent D puis A), et doit continuer de le faire dans les morceaux d'avant ; `piste_case` dit déjà 4 pour « se taire », E à H y prennent 5 à 8.
- **Scènes** : 16.
- **Un son par scène** : une scène retient des réglages d'un bras, comme un pas le fait. L'ordre : le pas l'emporte sur la scène, la scène sur le bras. Tout ce qui se verrouille y va (filtre, enveloppes, dosage des effets, volume), pas le choix de l'instrument ni du sample.
- **Un tempo par scène**, 0 : celui du morceau.
- Un morceau qui ne s'en sert pas garde sa version et ses octets. Les codes de messages : les règles d'avant (cent fois la fiche) dépassent 65 535 ; ce plan prend 57 200 à 57 999.
- Fini quand : tous les morceaux des essais rendent les mêmes octets ; un morceau de 16 scènes et 128 pas se joue, s'enregistre et se rouvre.

### S731 · La place des samples : Opus 5.6, `high`, M
- Après : S730. Un sample court reste tel quel. **Au-delà de quatre secondes, il se range en AAC à 256 kbit/s**, comme un bras imprimé : le code est là, sur le Mac et l'iPhone, et une boucle y tient sans couture.
- La limite d'un morceau passe de 6 à 16 Mo : environ six minutes de son en stéréo, contre 25 à 36 secondes aujourd'hui. Un sample ou un fût peut durer une minute.
- À mesurer d'abord sur l'iPhone : enregistrer un morceau de 16 Mo quand l'app passe derrière (iOS laisse cinq secondes ; sur le Mac, 5 Mo en prennent 0,17).
- Fini quand : un morceau plein s'enregistre en moins de deux secondes sur l'iPhone, sinon la limite descend.

### S732 · Les écrans de l'iPhone : Opus 5.6, `high`, M
- Après : S730. Huit lettres dans STEPS, seize scènes dans SCENES, sans cible sous 44 points.
- Dans la feuille d'une scène, SOUND : ce qu'on tourne alors n'est qu'à elle. Un rond le dit, comme pour un pas.
- Fini quand : les gestes au hasard passent sur un petit et un grand iPhone.

### S733 · Les écrans du Mac : Opus 5.6, `high`, M
- Après : S732. Les mêmes, dans COMPO et LIVE. L'APC mini a huit rangées : il montre les scènes huit par huit.
- Fini quand : le même morceau passe de l'iPhone au Mac et en revient à l'octet près.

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

### S750 · Plusieurs prises sur le clavier : Opus 5.6, `high`, M
- Plusieurs fichiers pour un seul instrument, seize au plus, chacun posé à sa note : celle de son nom (« Piano C3 »), sinon celle qu'on y entend.
- Fini quand : un piano de huit notes joue chaque note juste, sans saut de volume d'une zone à l'autre.

### S751 · Grains et tables d'ondes : Opus 5.6, `xhigh`, L
- La voix apprend à lire un nuage, avec les réglages du Lab (`source/coeur/grain.h`), et une table d'ondes tirée d'un fichier.
- Un bras qui en joue un n'a plus à rester du côté de la DS : il prend les filtres, les LFO et les effets de l'app.
- Fini quand : le même nuage, joué par la DS et par l'app, se ressemble au spectre ; le banc sur ton iPhone reste sous 80 % (14 Pro, huit pistes pleines aujourd'hui : 61 %).

### S752 · Cordes, voix, nappes, bandes : Opus 5.6, `high`, M
- Les calculs du Lab dans une bibliothèque pour le Mac aussi. Depuis un sample : MAKE, puis PLUCK, TALK, PAD ou TAPE ; le résultat est un sample comme un autre.
- Sur l'iPhone, OPEN LAB le fait déjà : cette fiche sert surtout au Mac.
- Fini quand : le même geste rend les mêmes octets que le Lab.

### S760 · Un bras joue une machine : Opus 5.6, `high`, M
- Un bras envoie ses notes : le port, le canal, et ses molettes en CC. Datées comme l'horloge, qui part déjà. iPhone (par un câble) et Mac.
- Un pas qui glisse envoie deux notes liées, un accent une note forte : ce qu'attend une TD-3. À vérifier sur la tienne.
- Fini quand : les notes et l'horloge restent ensemble à 1 ms près sur dix minutes, sur un port d'essai.

### S761 · Une machine dans les effets : Opus 5.6, `high`, M
- Après : S740. Un bras dont le son vient de l'entrée, avec ses effets, sa place dans le mixage et dans les scènes.
- Fini quand : le retard de l'entrée à la sortie est mesuré et dit à l'écran.

### S790 · La passe : Opus 5.6, `high`, M
- La suite entière, une fois. Le banc sur ton iPhone. Les modes d'emploi, `mac/CLAUDE.md`, `PROJETS.md`, `contrats/PROJET.md`.
- Fini quand : 0 échec, et les deux apps prêtes à installer.

## Comment on travaille

- Tout part de `claude/nifty-rubin-89659b`, qui porte la version de ton iPhone. **Rien n'est poussé** : la branche contient le plan du Mac, pas publié.
- Une session, ou deux : le moteur d'un côté, les écrans de l'autre. Deux fils au plus, une seule app à la fois, seulement les essais de ce qu'on a touché, la suite entière en fin d'étape.
- Tout réglage neuf ne fait rien au repos : un morceau d'avant sonne pareil, à l'octet.
- Une fiche ne dit jamais « ça sonne » : elle dit ce qu'elle a mesuré. L'écoute, c'est toi, à la fin de chaque étape.

## Ce que je te propose de trancher

1. **Une scène change les réglages d'un bras, pas son instrument.** Changer d'instrument demanderait deux synthés par piste. Pour un tout autre son, un autre bras que les scènes font entrer.
2. **Les longs samples compressés**, à la qualité que tu as choisie pour les bras imprimés. Sans perte, il faudrait refaire la forme du fichier : une fiche de plus.
3. **Un pas « Fill » remplace les fills tout faits** dans son kit.
4. **Les calculs du Lab dans les écrans de l'app**, plutôt que ses écrans de DS. OPEN LAB reste sur l'iPhone.

Sans un mot de toi là-dessus, je pars avec ces quatre choix.

## Ce qui peut coincer

- **Ton adhésion Apple** : ton compte annonçait le 27 qu'elle finit le 31 décembre 2026. Je n'ai pas vérifié depuis. Le profil de l'app court jusqu'au 16 décembre 2027, mais sans adhésion une nouvelle signature peut échouer.
- **Le format 9** : un morceau qui s'en sert ne s'ouvre plus dans une app d'avant. iPhone et Mac s'installent le même jour.
- **La DS** ne prend ni les conditions, ni les pas au-delà de 64, ni le son par scène. L'app le dit avant l'envoi.
- **Le processeur de l'iPhone** : les grains et l'entrée son s'ajoutent à 61 %. Le banc dit s'il faut baisser la qualité quand tout joue.

## Hors du plan

- 128 patterns et 16 morceaux par projet : seize scènes et huit variations par bras suffisent à un morceau, et un autre morceau est un autre fichier.
- 64 tranches par sample, les pistes séparées en direct vers un ordinateur (l'export le fait), dix-sept vitesses de roulement.
- La suite de l'acid (compresseur multibande, filtre par oscillateur, accent de 303 par pas) : elle attend ton choix, à part.
- La ROM de la DS : environ 3 Ko de marge, d'après la même session.
