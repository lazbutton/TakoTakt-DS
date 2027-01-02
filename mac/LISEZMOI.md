# TakoTakt Atelier

L'app Mac de TakoTakt DS : elle ouvre les projets de la DS (`.sds`) et pousse leurs sons plus loin. En construction, session par session : le plan est dans `PLAN.md`, les technos et leurs raisons dans `TECHNOS.md`, les règles des sessions dans `CLAUDE.md`.

Aujourd'hui (23 décembre 2026) : **l'app joue un projet de la DS, et ce qu'on y change s'entend**. Elle lit la carte de la R4 ou un dossier, fait écouter un projet, l'importe, le joue avec le son exact de la DS, coupe ou isole une piste, enregistre un `.atelier`, le rouvre, exporte un WAV du morceau ou de ses pistes. On y compose, on joue le morceau scène après scène, on sculpte le son et on mixe ; les écrans montrent ce que le moteur mesure : l'onde du son à chaque étage, les LFO qui tournent, la baisse d'un compresseur, le spectre derrière l'égaliseur. DS | ATELIER passe une piste de la console au nouveau moteur, avec le son que l'import lui a traduit. On joue au clavier du Mac ou à un clavier MIDI, et le bouton rouge garde dans les pas ce qu'on vient de jouer. Les réglages (la sortie son, les claviers) et les menus de macOS sont là. La sonothèque a ses 200 sons (`mac/sons/` : les 57 de la DS et 143 neufs), une version poussée de chaque son de la DS et huit kits ; l'app les cherche, les filtre, les fait écouter dans la boucle sans les charger, les charge et garde les tiens. Varier en tire huit variations, Croiser en mêle quatre. L'app est essayée de bout en bout avec son vrai moteur, de la carte au WAV. Elle prévient, dans la barre et dans Réglages › Son, quand des fils de calcul du son ne sont pas prioritaires. Elle s'empaquette : un DMG pour puce Apple et macOS 13 ou plus, signé « ad hoc » (`app/ressources/LISEZMOI.md` : le construire, l'ouvrir une première fois, le signer). Publiée, elle n'écoute ni son environnement ni aucune option, ne fait aucune connexion, et refuse avec ses mots un fichier abîmé ou hostile (`app/src/principal/LISEZMOI.md`). Un calcul qui ne rend plus du son est écarté le temps d'un bloc, et l'app le dit.

En dessous, le séquenceur Atelier mène le moteur (tempo au dixième, horloge MIDI reçue ou envoyée) et la console DS, qui joue les pistes restées de son côté ; les deux côtés sont alignés. Le moteur Atelier (64 bits, huit fois la fréquence de la carte, 32 voix, un fil par piste) a ses oscillateurs (huit tables d'ondes), ses filtres (dix types, dont celui de la DS), ses enveloppes, ses LFO et sa grille, sa batterie (huit fûts, les sons de la DS ou des couches), ses 25 effets, et un général avec son limiteur. Un projet importé garde ses cinq pistes du côté DS. Sur les 57 sons d'usine de la DS, 42 sonnent pareil dans le moteur Atelier, à la mesure ; les 15 autres s'en écartent encore, dont onze par la seule console du moteur (`mac/moteur/essais/tels_quels/LISEZMOI.md`). **Presque rien de ce moteur n'a encore été écouté** : `make -C mac ecoute` écrit de quoi le faire dans `mac/build/ecoute/`.

L'interface a été refaite ce même jour, et l'ancienne retirée : quatre lieux (Composer, Jouer, Sculpter, Mixer), en deux modes (Simple, Complet), et deux contrôleurs, l'APC mini mk2 et le MiniLab 3. Son plan : `PLAN-INTERFACE.md` ; ce qui est fait : `PLAN-INTERFACE-FAIT.md`. Cette fenêtre des quatre lieux est retirée à son tour depuis le 25 décembre 2026 : ses feuilles, ses pages du son, sa palette d'accords, ses scènes et son mixage vivent dans la fenêtre à deux modes du plan suivant. Aucun vrai contrôleur n'a encore été branché.

Un troisième plan refait l'écran où l'on écrit : `PLAN-COMPO.md`. Deux modes (Compo, Live), jusqu'à huit pistes, l'écran rangé comme les deux contrôleurs, une fenêtre qui s'adapte du portable au 27 pouces. Ses maquettes sont faites, et ses 21 fiches aussi : c'est la fenêtre de l'app, la seule depuis le 25 décembre 2026. On y écrit dans la grille, on y règle le son, et la bande du bas montre jusqu'à huit pistes (sept instruments et la batterie), qu'on choisit, coupe, écoute seules, ajoute, retire, déplace, renomme et teinte. « Sculpter » y déplie le son en grand à la place de la grille et du panneau ; la bande des pistes reste, on y change de piste. La bande d'accords, au-dessus de la grille, déplie à sa place la palette, la couleur et la progression ; Échap ou « Replier » rend la grille. En Live (Tab), la grille laisse sa place à huit scènes et aux pistes du projet : on lance une scène, on dit case par case ce qui y joue, « Garder ici » y écrit ce qui joue à cet instant ; à droite, la scène en cours et les effets du live, et « lire » lit le morceau, scène après scène. L'APC mini et le MiniLab 3 mènent cette fenêtre avec leurs nouveaux rôles, devant de faux appareils seulement : aucun vrai n'y a été branché. La pastille des contrôleurs, dans la barre, ouvre leurs pages : « Le duo », « APC mini » et « MiniLab 3 » disent chaque geste et dessinent les appareils tels qu'ils s'allument, en Compo comme en Live. « Mixage » déplie le mixage par-dessus : chaque piste y devient sa tranche (ses effets, ses envois, son pano, son fader), à côté des deux retours et du général ; dans une fenêtre de 1920 × 1080 et plus, il reste sous les yeux, dans la bande. Cliquer sur « Écho », « Réverbe » ou « Général » y ouvre leurs réglages à côté de la tranche ; le général y montre l'intensité, la crête et ce que retient le limiteur. ⌘ +, ⌘ − et ⌘ 0 grossissent toute l'interface, et l'app se rouvre où on l'a laissée, à sa taille. L'export piste par piste donne un fichier par piste, à son nom, numéroté comme sa place. Un morceau repris de la DS y reçoit ses huit macros d'office, et chacune se réassigne depuis le panneau du son. Une deuxième batterie s'ajoute par « Nouvelle piste » : elle s'écrit, prend son kit, se règle fût par fût et se joue comme la première.

Depuis le 26 décembre 2026, elle ouvre aussi les morceaux que la DS a écrits avec des sons du Lab : le sample vient avec le morceau et se joue dans l'Atelier, avec son volume, ses molettes et ses effets. Les sons Tek et Zap de la batterie et les frappes doublées ou triplées arrivent tels quels (avant, ils se perdaient sans un mot). Restent à la console, et le disent : une piste qui lit son sample par grains, ou en table d'ondes. Ne se reprend pas : l'écho granulaire.

Le même jour, **la DS envoie son morceau par le Wi-Fi**, ses samples avec lui, sans sortir la carte : « Import from the DS » › « Wi-Fi » sur le Mac, Réglages › Projet › Mac sur la DS (`LISEZMOI.md` de la racine, « Envoyer son morceau à TakoTakt Atelier »). Il s'ouvre dans la feuille d'import, prêt à être repris. L'app n'écoute le réseau que si on l'a demandé, et s'en souvient. Essayé avec la vraie ROM dans melonDS (700 Ko en 3,5 s, au bit près), **pas avec une vraie DS**.

Un quatrième plan, le 25 décembre 2026, rend tout cela plus simple : `PLAN-SIMPLE.md`, ses dix-neuf fiches faites. **L'écran parle anglais**, registre compris, avec le point des décimales. Au lancement l'app rouvre le dernier morceau ; « New song » propose quatre styles (Tekno 170, Techno 132, House 124, Ambient 90) et « Empty », chacun avec de vrais sons, et un écho et une réverbe dans ses deux retours. Les 265 sons d'usine ont **les mêmes huit molettes** (Cutoff, Reso, Drive, Noise, Vibrato, Decay, Width, Space ; pour un kit : Tune, Tone, Drive, Noise, Snap, Decay, Width, Space), à l'écran comme sur le MiniLab. Le panneau du son montre ‹ le nom du son ›, « Vary » (une autre version, sur place) et « Keep » ; le nom ouvre la seule feuille des sons, triée pour la piste, où l'on trie aussi à l'oreille (→ garde, ← jette). « Shape » règle un son sur une page, « Essentials », avec sa chaîne d'effets. Les faders de la bande sont des volumes ; une tranche du mixage n'a que son nom, deux envois, son pano, son fader, M et S ; « ··· » ouvre le menu d'une piste ou d'une scène. Une grille vide propose trois idées, et une ligne de la barre dit les gestes de ce qu'on survole. Un morceau repris de la DS arrive du côté du moteur Atelier ; « DS original », au menu du morceau, rend la console, et l'export d'un morceau repris, qui passe maintenant par le moteur Atelier, est dix fois plus long. Un écho ou une réverbe posé sur un retour est à 100 % de mélange. **Tout le reste existe toujours, derrière l'interrupteur « Expert »** (⌥⌘E) : les cinq pages du son, la modulation, la grande feuille des sons, les chaînes et les volets du mixage, les banques des faders, DS | ATELIER. Enfin l'app héberge des **plugins d'effet VST3** dans une chaîne d'effets (« Your plugins… » dans la liste des effets, « Open » pour leur fenêtre, Settings › Plugins) : le moteur les charge, leur état est gardé au morceau, un plugin absent se dit « Missing ». La passe entière du 25 décembre est à 0 échec (777 cas dans l'app, 1 943 essais sans fenêtre, 709 du moteur, 693 sous chaque sanitaire). **Rien de cela n'a été écouté, aucun vrai plugin n'a été chargé, aucun contrôleur branché** : `PLAN-SIMPLE.md`, « À écouter, à faire à la main ».

Un cinquième plan repense la batterie, le 26 décembre 2026 : `PLAN-BATTERIE.md`, ses dix-sept fiches faites. Un kit s'ouvre sur **huit lignes, une par fût**, toujours à la même place : son pad, ses pas, son niveau. Le fût qu'on touche est celui qu'on voit et celui qu'on règle.

- **Sous les lignes, la loupe** montre l'onde de chaque frappe à sa place dans le temps, telle que le moteur la rend : on la tire pour changer sa force, ses roulements, sa chance, son avance ou sa note, on balaye pour les changer toutes.
- **À droite, la carte des sons** : on glisse d'un son à l'autre, et tout ce qui est entre deux s'entend. Dessous, les huit mêmes molettes que le kit (Tune, Tone, Drive, Noise, Snap, Decay, Width, Space), pour ce fût ou pour une seule frappe. Puis « Rumble » (la queue du kick), « Ducks bass » (la basse s'efface sous lui) et « Loops » : chaque fût peut boucler à sa longueur.
- **Les kits** s'ouvrent en huit par huit : on prend un kit entier ou un seul de ses fûts, et une épingle garde un fût quand le kit change. **Un fichier de son** (WAV, AIFF, MP3, M4A, FLAC) se pose sur une ligne et y joue, une minute au plus ; il est dans le morceau.
- **« Energy »** allège ou charge le rythme sans le réécrire (« Write it » l'écrit) ; **« Fill »** joue un fill tant qu'on le tient, ou à la fin de toutes les 4, 8 ou 16 mesures.
- **« Shape »** montre une frappe en grand, et la règle par ses poignées. Les 49 réglages d'un fût restent derrière « Expert ».
- **En Live**, « Drums » montre les scènes fût par fût, avec l'énergie de chacune, et huit pads à rouler. **Au mixage**, « Drums » montre une tranche par fût, avec « Glue » pour tout le kit.
- **Le duo** : DRUM fait entrer l'APC dans le kit (ses huit lignes sur les pads) ; les huit molettes du MiniLab sont celles du fût, et sa bande mène Energy.

La grille de pads d'un kit a disparu, en Expert aussi. Un morceau d'avant s'ouvre et sonne comme avant. La passe de ce plan est courte, sur la demande de l'utilisateur : 2 069 essais sans fenêtre, 733 du moteur, les douze parcours de la batterie dans l'app et une vingtaine d'avant, à 0 échec. **Rien n'a été écouté, aucun contrôleur branché** : `PLAN-BATTERIE.md`, « Où on en est ».

**Sur l'iPhone et l'iPad** (`PLAN-IPHONE.md`, fini le 28 décembre 2026) : le même moteur, compilé en bibliothèque, tourne dans une app (`iphone/`), et la page lui parle par `app/src/pont-coque/`, qui fournit `window.atelier` hors d'Electron. Sur l'iPad, la page est l'**établi** : tout en noir, les pistes à gauche, les sections en haut (SONG, COMPOSE, SOUND et ses dix étapes, MIX, LIVE), deux écrans à régler, la bande à jouer en bas. « + » ajoute une piste parmi huit instruments, la double ou l'ôte ; le nom du morceau ouvre le plan des pages ; ce qu'on vient de faire s'annonce un instant par un dessin. L'iPhone a son interface à lui, debout (plus bas). L'établi se tient dans les deux sens sur l'iPad (debout, les quatre écrans l'un sous l'autre ; en fenêtre réduite, la ligne des noms du téléphone) ; à 2100 points de large, une étagère ; un clavier branché a 1 à 5 et les flèches. Derrière une autre app, elle joue encore si la lecture tourne, sinon le moteur s'endort ; un appel arrête la lecture. Une app installée à la main saura se mettre à jour depuis GitHub (appui long sur son icône, « Update ») ; aucune version n'est encore publiée. Sur le Mac, View › Pocket layout ouvre l'établi par-dessus la fenêtre. Tout passe dans le simulateur ; sur un iPhone 14 Pro, la démo a joué et le banc dit que la qualité du Mac tient ; le toucher et le casque ne sont pas jugés. Le détail : `iphone/LISEZMOI.md`.

**L'iPhone debout** (`PLAN-IPHONE-DEBOUT.md`, fini le 29 décembre 2026) : tenu debout, il s'ouvre sur huit bras, un par piste (`app/src/interface/bras/`) ; couché, il montre le morceau en plein écran (LIVE › VIEW choisit la vue). L'iPhone ne montre jamais l'établi. Le nom du morceau, en haut, ouvre sa feuille : ouvrir, nommer, copier, partager, reprendre un morceau de la DS, le dossier que voit aussi le Mac. Tourner le téléphone n'arrête pas la musique. TRACKS règle, coupe, ajoute, copie et ôte les pistes ; SOUND règle un son par son dessin (on glisse le doigt dessus) ; en bas, le clavier, les accords ou les pads, à plusieurs doigts. STEPS écrit les pas d'un bras, quatre mesures de A à D, et se peint au doigt pour une mélodie et un kit ; tenir un pas et tourner le dessin règle le son de ce pas seul. IDEA propose une phrase qu'on garde (KEEP) ou qu'on rend (BACK). CHORDS montre la suite d'accords : les sept degrés, cinq couleurs, BEATS, INVERT, KEY et SCALE. REC écrit ce qu'on joue et ce qu'on tourne ; un seul « défaire » retire la prise. LOOP attrape les deux dernières mesures et en fait une piste, en huit tranches qu'on déplace, mélange, retourne. LIVE se joue au doigt : SCENES lance une scène, ou un seul bras, à la mesure, et KEEP l'écrit ; TOUCH (FILTER, ECHO, CRUSH, SPACE) prend les bras qu'on vise ; BREAK, ROLL, STUTTER et WASH se tiennent sous toutes les pages ; MIX a huit tranches, et MASTER y règle le général et les deux retours, avec leurs effets.

**Quatre variations par piste** (28 décembre 2026) : les 64 pas d'une piste en font quatre, A à D ; une scène dit laquelle joue chaque piste, et on en lance une seule en jouant. **Une piste change de type** et garde ses pas ; le son qu'elle avait dans un type s'y retrouve. Les deux se font sur l'iPhone debout. Sur le Mac, COMPOSE écrit chaque section dans son propre motif (plus bas) ; l'établi, lui, montre toujours les pas depuis A.

**La mini-fenêtre** (26 décembre 2026) : la pieuvre en haut à gauche, View › Mini screen ou ⌘6 ouvrent une petite fenêtre toujours devant, où passent les 190 dessins du Pupitre en haute définition. On touche un réglage, son dessin paraît avec sa vraie valeur ; on ne touche à rien, une vue danse avec le morceau, et chaque scène a son carton. Un clic change de vue, deux la mettent en grand. Comment c'est fait : `app/src/interface/pupitre/LISEZMOI.md`.

**L'écran de l'iPad** (27 décembre 2026) : les mêmes dessins, en grand et sans fil. On range soi-même ce qu'il montre, un écran pour Compo et un pour Live : la phrase qu'on écrit, le son et ses huit molettes, les accords, qui joue, où l'on en est, ou ce qu'on touche. View › iPad screen… ou ⌘7, puis « Turn on » : l'Atelier sert une page sur le Wi-Fi, qu'un iPad ouvre dans Safari (un code QR y mène) ou dans son app, qui trouve le Mac toute seule. En haut ce qui passe dans la mini-fenêtre ; dessous, la pieuvre qui tient les pistes et la grande roue des scènes. Fait pour un iPad mini 2, qui s'arrête à iOS 12.5.8. Comment c'est fait : `app/src/aquarium/LISEZMOI.md` ; l'app de l'iPad : `ipad/LISEZMOI.md`.

**Des pas qui vivent, un morceau plus grand, le Lab dans les bras** (`PLAN-PAS-ET-PRISES.md`, fini le 31 décembre 2026), sur le Mac et l'iPhone :
- **Un pas peut ne sortir que parfois** (WHEN : une fois sur quatre, au dernier tour, pendant un fill) ; un métronome et son décompte ; REC au pas ou libre.
- **Huit variations de 128 pas par piste, seize scènes**, chacune avec son tempo et le son de ses pistes. Un tel morceau ne s'ouvre pas dans une app d'avant.
- **Un sample dure une minute**, et un morceau en porte 16 Mo.
- **Un sample se lit aussi par grains ou en table d'ondes** (SOUND, page GRAINS).
- **Sur l'iPhone** : garder le son d'un pas, le point de retour, SPREAD ; un break coupé à ses coups (CHOP) ou plusieurs samples sur le clavier (KEYS), que le Mac joue.
- **Sur le Mac** : MAKE tire d'un sample une corde, une voix, une nappe ou une bande, par les calculs du Lab.
- **Sur le Mac** : tes samples et tes boucles, lus dans les dossiers que tu choisis (FILES, dans les sons d'un bras ou sous un fût) ; CHOP et KEYS, et la découpe retouchée à la souris dans SOUND.

**Ce que disent ses posts, enregistrer, ses machines** (`PLAN-POSTS.md` à la racine, 1er janvier 2027), sur le Mac et l'iPhone :
- **Dix sortes d'accords de plus** (31 en tout), et LINK, qui renverse un accord pour le mener au suivant, comme sur la DS.
- **Une note plus courte qu'un pas** (LENGTH descend à 0.1), un fût qui boucle à sa longueur, en avance ou en retard (LOOPS, LATE, CHOKE), un LFO ou un effet sur 5/16, 7/16 ou seize mesures, un écho dont le côté droit a son temps.
- **Dix motifs prêts** derrière IDEA : sept batteries et trois basses, relevés sur des posts.
- **Le kick, couche par couche** (BODY, SNAP, NOISE, COLOR), et TUNE TO KEY, qui l'accorde à la tonique du morceau.
- **Multi**, un vingt-sixième effet : trois bandes baissées quand elles sont fortes, remontées quand elles sont faibles.
- **KNOBS**, dans LIVE : une molette tourne tous les bras visés à la fois, chacun depuis sa valeur.
- **CATCH reprend jusqu'à huit mesures**, du morceau ou d'un seul bras.
- **REC SAMPLE**, dans FILES : le micro, une entrée de la carte son, le morceau ou un bras, sur 1, 2, 4 ou 8 mesures. Une prise garde son niveau. Sur le Mac elle se range dans `Musique/TakoTakt/Samples` ; l'entrée se choisit dans SETTINGS.
- **Un bras joue une machine** (MACHINE, PLAY A MACHINE) : ses notes et ses huit molettes partent par le MIDI, datées comme l'horloge ; aucune ne reste tenue.
- **Une machine dans les effets** (INPUT) : un bras prend pour son ce qui entre par la carte, avec ses filtres, ses effets, ses scènes. Le même bras peut jouer la machine et reprendre son son : ses notes partent alors en avance du retard mesuré. Au micro de l'iPhone sans casque, il se tait.
- **Sur le Mac** : taper une valeur (Entrée), reprendre ce qu'on a joué sans REC (CAPTURE), la chaîne d'effets de l'écho, de la réverbe et de ALL, un fichier lâché du Finder sur un bras.

Essayé devant le moteur et par de fausses entrées ; **rien n'a été écouté, aucun vrai micro ouvert, aucune machine branchée**.

## Composer

Depuis le 2 janvier 2027, l'app s'ouvre sur **COMPOSE**. La fenêtre a trois lieux : COMPOSE, MIX, LIVE (⌘1, ⌘2, ⌘3). L'ancienne page, avec COMPO et SOUND, reste à View › Classic page.

- **En haut, la carte du morceau** : les pistes en lignes, les sections en colonnes. Un clic sur une section la montre dessous, et c'est elle qu'on écrit. LOOP la fait tourner, SONG joue le morceau.
- **Chaque section peut avoir ses accords et son motif** : écrire dans l'une la met à part. Quand cela en change d'autres (on l'a demandé, ou la place manque), l'écran les nomme.
- **À droite, le son de la piste** : son nom ouvre la banque. ALL SETTINGS montre tout le son à la place des notes ; Échap ou NOTES les rend.
- **Des propositions** : IDEA, VARY, DICE et ARRANGE. Rien n'est écrit avant KEEP ; BACK rend ce qu'il y avait.
- **En LIVE**, la scène qui va partir s'annonce. **Au MIX**, des repères en décibels et un point rouge quand la sortie sature (un clic l'éteint).
- **Les morceaux** : une carte chacun ; on tape pour chercher, on trie. **L'export** annonce le poids, le temps qu'il prendra et l'intensité avant d'écrire (ABOUT quand c'est une estimation).
- **Une visite** se montre une fois, même à qui avait déjà l'app ; elle revient par Help › Take the tour.

Un morceau où une section a ses accords à elle ne s'ouvre pas sur l'iPhone tant que son app n'est pas réinstallée. Vers la DS, une seule suite d'accords passe (la plus jouée), et l'écran le dit. **Rien n'a été écouté, aucun contrôleur branché.** Le détail de la fenêtre : `app/src/interface/bureau/LISEZMOI.md`.

Un double-clic sur un `.atelier` l'ouvre dans l'app, et mène un `.sds` à la reprise. À la reprise, la feuille montre les deux écrans de la DS du projet regardé, tels que la console les rend.

Pour l'essayer sans carte : `make -C mac lancer`, « Import from the DS », choisir un dossier, puis `mac/contrats/vecteurs/import/`, qui contient la démo.

## Il faut

Un Mac à puce Apple, les outils de ligne de commande de Xcode (clang 17 ou plus), CMake 3.24 ou plus, Python 3.9 ou plus, Node 24 et npm. Le clang de LLVM (`brew install llvm`) ajoute les essais sous RealtimeSanitizer ; sans lui ils sont sautés, et dits sautés. Pour l'app de l'iPhone : Xcode 26 ou plus, en entier.

## Compiler, lancer, essayer

```bash
make -C mac
```

```bash
make -C mac lancer
```

```bash
make -C mac essais
```

- `make -C mac` : les contrats (vérifiés, le C++ et le TypeScript fabriqués), le moteur (`mac/build/moteur/atelier-moteur`), l'app (`mac/build/app/`). La première fois, `npm ci` installe les dépendances de l'app dans `mac/app/node_modules/`, et Electron se télécharge.
- `make -C mac lancer` : ouvre l'app, avec le son. Espace lit et arrête ; la rangée du milieu du clavier joue la piste choisie ; ⌘S enregistre, ⌘Z annule, ⌘E exporte.
- `make -C mac essais` : tout, à 0 échec et sans avertissement. Les essais du générateur des contrats ; ceux du moteur, trois fois (tel quel, avec AddressSanitizer et UBSan, avec RealtimeSanitizer) ; les types, ESLint et Prettier de l'app ; ses essais unitaires ; l'app entière, fenêtre cachée. Aucun essai ne joue de son ni n'ouvre de fenêtre visible.
- `make -C mac essais-moteur` ou `essais-app` : un seul côté. `make -C mac cadence` : les images sautées de l'interface, à compter quand rien d'autre ne tourne sur la machine. `FILS=2` borne le nombre de compilations à la fois.
- `make -C mac paquet` : l'app et son DMG, dans `mac/build/paquet/publier/`. `make -C mac essais-paquet` : construit les trois formes du paquet (celle à publier ; la même avec un témoin dans son archive, qui permet le mode d'essai ; et une forme gardée, qui finit avant d'ouvrir sa fenêtre), puis les essaie : la première regardée sans la lancer, les deux autres lancées sans rien montrer. Hors de `essais` : le premier DMG fait télécharger un outil à electron-builder.
- `make -C mac fuzz` : des fichiers et des messages hostiles, inventés dix minutes par cible, pour le moteur (il y faut le clang de LLVM) puis pour le modèle de l'app. Une heure et demie, hors de `essais`.
- `make -C mac contrats`, `figer`, `moteur`, `app`, `ecoute`, `banc`, `maquettes`, `propre` : voir `Makefile`.
- `make -C mac moteur-ios` : le moteur en bibliothèque pour l'iPhone et son simulateur (`mac/build/moteur-ios/`). `make -C mac iphone` : l'app de l'iPhone et de l'iPad, pas signée ; la lancer, la passer au simulateur ou au banc de la charge : `iphone/LISEZMOI.md`.

## Ce qu'il y a

```
mac/
  contrats/     le registre des réglages, le protocole, leurs vecteurs, le générateur (LISEZMOI.md)
  moteur/       le moteur sonore, C++20 (LISEZMOI.md)
  app/          l'app, Electron, TypeScript et Svelte (LISEZMOI.md)
  iphone/       l'app de l'iPhone et de l'iPad : une vue web sur la même page, le même moteur dedans (LISEZMOI.md)
  maquettes/    les photos de référence des maquettes
  sons/         les sons d'usine, un JSON par son (LISEZMOI.md) ; les tables d'ondes, fabriquées par des formules (tables/)
  build/        ce que les compilations écrivent (non suivi par git)
```

Deux processus. L'app lance le moteur, lui écrit un secret sur son entrée standard, se connecte à sa prise Unix (un chemin unique par lancement, dans le dossier temporaire de l'utilisateur) et lui dit bonjour avec ce secret. Le moteur s'arrête quand son entrée standard se ferme : que l'app se ferme ou plante, aucun moteur ne reste.

Le moteur ne lit jamais de JSON. C'est l'app qui tient le projet, et le lui envoie en messages : les réglages par leur code, leur valeur dans leur unité. Un réglage ou un message que le moteur ne connaît pas encore est ignoré et noté, jamais une erreur.

## Les dépendances

Chacune, sa version et sa licence : `TIERS.md`.
