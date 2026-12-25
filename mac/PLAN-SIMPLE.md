# Plan : au plus simple

L'app fait beaucoup, et le montre en entier. Relevé le 25 décembre 2026 : un morceau neuf ouvre ses quatre instruments sur une scie nue, et ses deux retours sont vides ; chaque son nomme ses huit macros à sa façon (480 noms pour 265 sons) ; « Sculpter » étale 139 réglages par piste derrière sept onglets ; deux feuilles des sons s'ouvrent par quatre entrées ; une vingtaine de gestes ne sont écrits nulle part. Ce plan fait de l'Atelier **l'endroit où l'on fait du son le plus vite possible** :

- **on ouvre, ça sonne** : le dernier morceau revient au lancement, un morceau neuf part d'un style, avec ses sons, sa boucle de batterie, son écho et sa réverbe ;
- **huit molettes, les mêmes sur tous les sons** : les mains apprennent une fois, sur l'écran comme sur le MiniLab ;
- **un son se choisit, se change et se garde sans quitter l'écran** : une seule feuille, triée pour la piste, « Vary » sur place, et un tri à l'oreille des 265 sons ;
- **l'écran ne montre que l'essentiel** : une page pour régler un son, des faders qui sont des volumes, un mixage à cinq commandes par tranche. Tout le reste existe toujours, derrière un interrupteur, « Expert » ;
- **l'écran parle anglais**, comme le Lab, et dit ses gestes dans une ligne d'aide ;
- **tes plugins d'effet VST3** (Soundtoys, Arturia) se posent dans une chaîne d'effets.

Chaque fiche est une session Claude Code, comme dans les trois autres plans : son worktree part d'`atelier`, elle committe et pousse sa branche, le pilote vérifie, fusionne dans `atelier` et lance la suite. Les règles sont celles de `mac/CLAUDE.md`. Les fiches **S200 à S299** sont à ce plan.

Il n'y a pas de maquettes : la page « Atelier au plus simple, les choix » (un artifact de l'utilisateur) dessine chaque choix en petit, et ce plan dit le reste. L'écran garde ses mesures, ses teintes et ses éléments (`modes/`, `composants/grille/`).

## Tes choix (enregistrés le 25 décembre 2026)

| Question | Ton choix | Fiche |
|---|---|---|
| « Nouveau morceau » | Un départ par style | S210 |
| Au lancement | Ton dernier morceau | S210 |
| Les huit molettes | Les mêmes huit partout | S212 |
| Jusqu'où descend-on dans un son | Une page, l'essentiel | S213 |
| Une autre version d'un son | Sur place | S211, S220 |
| Choisir un son | Une feuille, triée pour la piste | S211, S221 |
| Le rangement de l'écran | Le même, allégé | S200, S220 |
| Les faders de la bande | Le volume, toujours | S214 |
| Le mixage | Fader, pano, deux envois | S214 |
| DS ou Atelier | L'Atelier, dès la reprise | S217 |
| Ce qui sort de l'écran | Caché derrière « Expert » | S200 |
| La langue | En anglais, comme le Lab | S201, S204, S205 |
| Le rythme | Tout d'un coup | « Lancer la suite » |
| Petits plus | Trier les sons à l'oreille ; une ligne d'aide ; un bouton « ··· » ; un seul mot par chose ; une grille vide qui propose ; un écho et une réverbe dès le départ ; une molette pour la longueur | S221, S216, S214, S204, S215, S210, S202 |
| « Autre chose » | « Je veux pouvoir mettre mes plugins d'effet VST3 surtout les soundtoys et arturia » | S203, S222, S223 |

## Où on en est (25 décembre 2026)

- Fait : le relevé de l'app, la page de choix, ce plan.
- **S115 est dans `atelier`** depuis le 25 décembre 2026 (`41d20ae`) : il n'y a plus qu'une fenêtre, celle à deux modes. Toutes les fiches d'ici nomment les fichiers d'après elle (`modes/tiroirs/son/sculpter/pages/`, par exemple).
- Le 25 décembre 2026 à 11 h 40, l'utilisateur a dit « Lances les vagues » : le pilote lance la vague 0, puis les suivantes à mesure qu'elles sont prêtes.
- Fait le 25 décembre 2026 (fusionnées à 13 h ; S201 à 13 h 40, il lui reste des essais de l'app à passer) : **S200, S202, S203, S204 et S205**. « Expert » est dans la barre et au menu (⌥⌘E), la place de l'aide est gardée, les huit noms sont dans `src/modele/huit.ts`, les planches ne jugent plus. Le moteur a `ampli.longueur` (« Decay ») : à 1 rien ne bouge, quatre projets rendent les mêmes octets. Il héberge un plugin VST3 dans un emplacement d'effet (le SDK de Steinberg, sous licence MIT, recopié dans `moteur/tiers/vst3/`) : seul le plugin d'essai a été chargé, aucun vrai plugin. L'écran est en anglais dans ses 47 fichiers de textes, le menu et les dialogues. Le registre compte 522 réglages, le protocole 74 messages. Vérifié à la fusion, sur l'ensemble : les contrats (36 essais), les types (1 036 fichiers), 126 essais des fichiers touchés. **Rien n'a été vu à l'écran ni écouté.**
- Le 25 décembre 2026 à 13 h 08, sur « Lance la vague 1 » : S211, S212, S213, S214 et S222 (prête dès la fusion de S203) travaillent, toutes parties d'`atelier` à `e26a8b5`. L'utilisateur a cliqué dans le quart d'heure les cartes de S210, S216 et S217 : huit fiches travaillent à 13 h 30. S215 a sa carte. Le moteur de la tête d'`atelier` est compilé dans le worktree du pilote (13 h 14).
- **Le verrou est le goulot** (13 h 27) : dix-sept attentes, la plus vieille de quinze minutes ; une compilation du moteur le tient douze minutes à basse priorité. S212 ne passe donc pas sous les sanitaires (des outils hors ligne et des données : S230 les passe pour elle) ; S222 les garde, une fois, à la fin. Mesuré : un calcul de 2 s en prend 9 sous `taskpolicy -b` (les six cœurs lents au lieu des quatre rapides). À 13 h 30, sur le « Oui, retire-le » de l'utilisateur, la basse priorité est retirée de tout ce qui passe sous le verrou, pour tous les plans.
- **Décidé pour S212** (sa question du 25 décembre à 13 h 20) : « Decay » d'un kit mène le déclin de ses fûts par trois réglages qui s'ouvrent aux fils, `fut_corps.declin`, `fut_bruit.declin` et `fut_claque.duree` (`"se_module": true` dans `contrats/reglages/batterie.json`, rien d'autre). Elle les pose après la fusion de S201, qui traduit ces lignes, prouve au banc que le moteur suit, et s'arrête s'il fallait toucher à `moteur/src/batterie/`.
- Le 25 décembre 2026 à 13 h 42, l'utilisateur : « Lance la vague 2 dès que la 1 est fusionnée ». Le pilote ne redemande pas : S220 et S221 partent dès que S211 est fusionnée, S223 dès que S213, S214 et S222 le sont, S230 quand tout y est. Si l'app refuse un lancement sur un tour qu'elle ouvre, la fiche part en carte. S215 est partie de sa carte à 13 h 30 : les neuf fiches (S210 à S217, S222) travaillent. S201 est fusionnée (le registre et les nombres en anglais).
- Le verrou, encore : à 14 h, à vitesse normale, quatorze commandes en file, des passages de cinq à dix minutes, jusqu'à vingt-cinq minutes d'attente. Vers 14 h 05, sur le « Oui, deux files » de l'utilisateur : une file pour ce qui ouvre l'app (`takotakt-app.verrou`), une pour le reste (`takotakt-essais.verrou`), pour tous les plans. S220 et S221 sont parties de leurs cartes à 14 h 05.
- Le 25 décembre 2026 à 14 h 25, l'utilisateur : « Merge tout tout de suite et passe a la suite ». Le pilote a demandé à chaque fiche de pousser son état, vérifié ou non, et l'a fusionné sans attendre : **S210, S213, S214, S216, S217 et S222** (le contrat de sa fenêtre et son code, qui compile) sont dans `atelier` depuis 14 h 30, avec S201 et S211 ; **S215** et **une étape de S212** (la règle des huit molettes et ses outils, les trois réglages des fûts ouverts aux fils, sans les sons) à 14 h 33. S223 est lancée à 14 h 31. Chaque commit de fiche dit ce qui était passé, corrigé sans être repassé, ou pas tourné. **Rien de cela n'est vérifié sur l'ensemble** au-delà des contrats (36 essais, 522 réglages, 78 messages) : les types, le moteur et les essais passent ensuite, et chaque fiche continue sur sa branche, ses corrections fusionnées à leur tour. Les sons d'usine ne changent que d'un bloc, quand S212 les aura jugés : d'ici là la règle est en avance sur eux, et deux essais de `src/modele/macros.test.ts` et trois essais du moteur (`huit_chaque_son_les_porte_dans_l_ordre`, `huit_recabler_laisse_un_son_qui_les_a`, `sons_ceux_de_la_ds_suivent_l_import`) échouent, avec les bancs `s32`, `s33`, `s34` et `sons_tous`. Un kit de la DS tel quel garde ses macros d'avant : ses huit molettes par trois effets sont écrites, éteintes, et attendent le choix de l'utilisateur.
- **Pour S230, relevé par S213 et S214** : des essais de l'app d'avant le plan échouent sur des mots français écrits en dur depuis que l'écran est en anglais : `compo-duo` (« PAS 9 À 16 »), `compo-parcours-entier` (« , vi : »), `compo-parcours-tailles` (« pas 1 »), `compo-parcours-clavier` (« Mesure 3 »), `parcours-jouer` (« EXT »), `compo-live` contre sa planche. Ce qu'ils vérifient après ces mots n'est pas su.
- Le 25 décembre 2026 à 14 h 37, l'utilisateur : « Merges tout et lance la suite / archive ce qui est terminé ». Rien de neuf n'était poussé depuis 14 h 33. **S230 est lancée à 14 h 40, en deux temps** : tout de suite ce qui n'est à aucune fiche en cours (les essais d'avant le plan qui échouent sur un mot français, dont elle a seule la main ; l'écran du MiniLab, `etat/vues.ts`, le tri de la sonothèque, « Sans son » ; le tour d'anglais ; les libellés qui débordent ; `IMPORT.md` et `PROJET.md`, que S217 dit faux) ; la passe entière seulement sur le mot du pilote, quand les fiches auront poussé leurs dernières corrections. Les sessions de S200, S202, S203, S204 et S205 sont archivées ; les WAV d'écoute de S202 et de S203 sont gardés dans `mac/build/ecoute/` du worktree du pilote.
- **S211 est finie** (son message de fin, le 25 décembre à 14 h 45) : « Vary » reste à 0,8 LU du son d'origine sur quatre sons mesurés par le vrai moteur, trois appuis donnent trois sons, trois annulations rendent le même fichier à l'octet. Ses choix : une variation retouchée devient le son d'origine de l'appui suivant ; après une annulation la version refusée ne revient pas ; les enveloppes ne varient pas ; à l'arrêt « Vary » ne joue pas de note ; « Mes sons » se trient comme les autres. Pas écouté. Le MiniLab ne suit pas encore ‹ › : c'est donné à S220.
- Le 25 décembre 2026 à 14 h 45, l'utilisateur : « Lance la passe entière dès que les fiches ont fini » ; à 14 h 48 : « Et installe l'app dès que la passe est verte ». Le pilote dira donc à S230 de lancer `make -C mac essais` quand chaque fiche aura rendu son message de fin et que son dernier commit sera dans `atelier` ; puis, la passe verte, il construira le paquet et installera l'app, sans redemander.
- **S213 et S215 sont finies** (15 h) ; leurs derniers commits sont dans `atelier`. De S213 : hors Expert la page ne défile qu'à 1180 × 760 (24 points pour un instrument, 20 pour un kit, 48 pour un fût) ; `ampli.longueur` a sa cellule, « Length », à la page Filters ; le petit clavier passe dans la tête du tiroir. De S215 : l'invite se pose dans l'en-tête, entre le nom du son et les boutons, et la grille ne bouge pas.
- **La tête où tout est fusionné, vérifiée le 25 décembre à 15 h** (`7c27a40`) : le moteur se compile sans avertissement ; `protocole`, `registre`, `vecteurs`, `moteur` (42), `modeles`, `longueur`, `plugins` (36) et `effets_poser` à 0 échec ; les types, ESLint et Prettier passent (1 074 fichiers) ; 944 essais sans fenêtre sur 948. Les quatre échecs : deux de `macros.test.ts`, attendus tant que S212 n'a pas refait les sons ; deux de `src/modele/importer.test.ts` (« DS original » d'un morceau tout juste repris, octet pour octet), nés de la rencontre de S217 et de la règle de S212, renvoyés à S217. `sons_ceux_de_la_ds_suivent_l_import` échoue (S212) ; les essais `huit_…` du moteur jugent les 265 sons et prennent plus de huit minutes.
- Le 25 décembre à 15 h 07 : le correctif de S217 (les deux essais d'`importer.test.ts` venaient des noms de piste que S201 a passés en anglais et que l'import écrit ; l'essai garantit maintenant les octets que reçoit le moteur). **L'export d'un morceau repris de la DS est dix fois plus lent** : la démo (3 min 37) demande 64 s à l'Atelier, contre 6,6 s à la console (mesuré par S217). À 15 h 12 : **une étape de S223**, le code entier des plugins dans l'app (le format du morceau à sa version 4, seulement pour un morceau qui porte un plugin), entrée dès que ses types ont passé ; ESLint, Prettier et ses essais de l'app restent dus.
- **S210 et S214 sont finies** (15 h 35) ; leur code est dans `atelier`. De S210 : les quatre styles et leurs sons, que personne n'a écoutés (Tekno 170 : Super scie, Bitume, Vipère, Rasoir, Béton ; Techno 132 : Stab quinte, Rondin, Lead FM, Comète, Forge ; House 124 : Ivoire, Gomme, Marimba, Orgue, Néon ; Ambient 90 : Brume, Cachemire, Harpe, Ondes, Velours), à changer dans `src/modele/departs.ts` ; « Empty » ne se met pas en lecture ; après un plantage de la page l'app ouvre « Empty ». De S214 : « ··· » au bout de la ligne du son, à la place du chevron sur une scène ; le spectre ne se calcule pas hors Expert ; quitter Expert referme le volet ouvert. **Décidé par le pilote** sur le conseil de S210 : l'écho et la réverbe des retours d'un morceau neuf sont à 100 % de mélange, pas à leurs 50 et 30 % d'office, sinon un envoi renvoie aussi du son direct et monte le volume de la piste (S210 le fait avant d'être archivée). **Raccords** : dans le menu du morceau, « New song » crée encore « Empty » au lieu d'ouvrir le départ (`modes/Barre.svelte`, à S217) ; `bande-scene` dit « name, double » là où le menu des scènes dit « Rename, Duplicate » (`textes/simple-bande.ts`, à S230) ; « ··· » d'une tranche en colonne n'a pas d'essai (aucune des six tailles ne la produit).
- **S216, à son quatrième passage** : 71 essais sur 72, aucun élément sans ligne parmi ceux des autres fiches. **S222** : le son ne prend aucun retard pendant l'ouverture d'une fenêtre, à la priorité d'une vraie carte (4 450 blocs, 1 307 ouvertures) ; un vrai défaut trouvé et corrigé chez elle, pas encore poussé (un bouton tourné dans la fenêtre juste avant une annulation la défaisait).
- Le 25 décembre 2026 à 15 h 55, l'utilisateur : « Acceelere considerablement les tests ». La file de l'app comptait onze commandes, la plus ancienne depuis 34 minutes, derrière un essai d'export devenu long. **Ce que le pilote a fait aussitôt, sans changer la règle de la machine** : chaque fiche finit sur l'essentiel (ses types, ses essais sans fenêtre, son propre essai `simple-*`), et les essais d'avant le plan qu'elle touche passent à la passe entière de S230, une fois ; S201 arrête ses 21 fichiers de l'app ; S222 laisse ses deux passes sous sanitaires à S230 ; S212 va au plus court (`sons_tous` et le banc des kits, les six « Decay » muets dans un second commit s'il le faut). La passe entière partira dès les messages de fin, sans doute avant les sons refaits de S212 : les essais des sons se repasseront seuls à leur entrée. **Ce qu'il n'a pas fait sans le mot de l'utilisateur** : élargir les files (trois apps de l'Atelier à la fois, plus de verrou pour les types et les essais sans fenêtre).
- La tête `c5e06ac`, le 25 décembre à 15 h 58 : le moteur se compile sans avertissement ; `protocole` 3, `moteur` 42, `plugins` 36, `longueur` 10, `export` 23, `batterie` 23, tous à 0 échec.
- Le 25 décembre 2026 à 16 h 05, l'utilisateur : « Oui, élargis » (trois apps de l'Atelier à la fois, plus de verrou pour les types et les essais sans fenêtre, S212 sans attente à quatre fils). **Finies depuis** : S201 (15 fichiers de l'app jamais lancés, laissés à la passe entière), S210 (`simple-depart` 4 sur 4, les retours à 100 % de mélange), S216 (71 essais sur 72, le dernier corrigé ; 2,5 µs par pad traversé ; aucun élément sans ligne), S221 (une seule feuille hors Expert, le tri à l'oreille ; `simple-sons` 10 sur 10). **Pour la passe entière** : des essais attendus rouges, qui passaient par « Changer » ou le dé (`compo-son`, `compo-kits`, `compo-parcours-clavier`, `sonotheque` de l'app, `robustesse`, `securite`, `essais/paquet/parcours`) ; un échec de `compo-sons` devant le vrai moteur après « Choose » dans la grande feuille, vu une fois ; un écho ou une réverbe posé à la main sur un retour prend encore 50 et 30 % de mélange (`VoletDuRetour.svelte`, `Effets.svelte`) ; `modes/CADRE.md` dit encore que « Changer » et « Varier » ouvrent la grande feuille ; des textes que plus rien ne lit (`COMPOSER.gestes`, `COMPOSER.choisir`, `COMPOSER.aide`, `COMPO_PISTES.placeDit`). S222 a passé ses deux sanitaires : 52 essais sous chacun, 0 échec.
- **Le 25 décembre 2026 à 16 h 15, toutes les fiches sont finies sauf S212 et S230.** S217 : `simple-reprise` 6 sur 6 devant le vrai moteur ; sur la démo, l'écart entre l'Atelier et la console reste sous 0,5 dB sur tout le morceau, piste par piste (au pire +1,42 dB sur un temps de la basse, −1,92 dB à 63 Hz sur la mélodie) ; « DS original » rend le même WAV qu'un import d'avant, à l'octet. S220 : `simple-son` 13 sur 13 ; le panneau tient à ses trois largeurs ; « Change » et le dé restent en Expert. S222 : 36 essais des plugins, 102 du lien, 52 sous chaque sanitaire, 0 échec ; aucun lot du son en retard sur 4 450 pendant 1 307 ouvertures de fenêtre, à la priorité d'une vraie carte. S223 : `simple-plugins` 13 sur 13 ; le gain du plugin d'essai à ×0,5 s'entend à −6,021 dB et sort pareil à l'export, à 0,005 dB près ; un état pèse 128 octets, borné à 3 Mo, 4,5 Mo pour tout le morceau. **Aucun vrai plugin n'a été chargé, aucune fenêtre vue à l'écran, rien écouté.**
- **Pour la passe entière, relevé par S220** : `robustesse`, « Mes sons abîmés », dépasse 120 s (à regarder en premier) ; un échec de `compo-duo` sur les pads ; `compo-son` cherche « Step », que porte aussi la rangée du motif ; `compo-socle` cherche encore « B majeur » ; la ligne d'aide « right-click: what it drives » est fausse hors Expert (le clic droit sur une molette n'y fait rien) ; `modes/CADRE.md`, ligne 57. Par S223 : `grille-exporter` (une ligne de plus quand un plugin manque) et `grille-sculpter-mouvement` (26 lignes d'effets) pas repassés.
- **Pour S212, encore en cours** : les 151 sons sont recâblés (un « Decay » faible sur ferraille, guiro et murmure), les kits de la DS ont leurs huit molettes par trois effets (32 sur 32 au banc), les 114 et l'index se refont ; le bloc des sons n'est pas poussé.
- **Le 25 décembre 2026 à 17 h, les dix-huit fiches sont dans `atelier`** : le bloc des sons de S212 y est entré (`3c96dec`). Les 265 sons d'usine portent les huit molettes de leur sorte, dans l'ordre, et leurs deux mots en anglais ; au repos chaque son mesure comme avant. Les kits de la DS tels quels ont leurs huit molettes par trois effets muets au repos (32 sur 32 au banc) : un morceau repris de la DS a donc trois effets de plus sur sa batterie. **Huit molettes restent trop faibles** : Decay sur guiro, ferraille, murmure et 8 bits poussé (rien de mesurable sur guiro et 8 bits poussé) ; Drive sur Kalimba, Charley et Laser poussés ; Width sur Sub poussé. Les molettes des 114 sons de la DS sont jugées par `sons_tous` (907 sur 912) ; celles des 151 autres par l'outil qui les recâble, et par les bancs `s32`, `s33`, `s34`. Aucun essai qui ouvre l'app n'a tourné chez S212. S230 a poussé treize corrections de la moitié de l'app de la passe entière ; la moitié du moteur part à ce moment.
- **S212 est finie** (le 25 décembre à 18 h, son dernier commit `bbc311e`) : les 265 sons sont refaits une seconde fois, parce que 36 du premier bloc se taisaient les huit molettes à fond ; chacun garde maintenant au moins un quart de son volume quoi qu'on tourne. Toutes à fond, un son monte de 7 LU en médiane, 17 au plus (Chœur). **Deux molettes restent faibles** : Decay de Guiro (346 ms au repos, 368 à fond : son enveloppe tourne en boucle, la règle n'y peut pas plus ; sa bulle devrait le dire, « This sound loops ») et Decay de Murmure (950 à 1 150 ms, sous le seuil du banc). **Ce que les sons ont perdu** : 585 des 1 208 anciennes macros perdent tout ou partie de ce qu'elles menaient, surtout des oscillateurs dosés, le Résonateur et la position dans une table ; la liste son par son est dans sa note `S212-huit-molettes.md`. Aucun essai qui ouvre l'app ni aucun sanitaire chez elle : c'est à la passe entière.
- **La passe entière, à 18 h 15** : la moitié du moteur tourne ; S230 a poussé dix-sept corrections, dont une vraie dans l'app (à l'export, ce qui attendait dans le lot des envois part maintenant avant la demande). La liste des tiers passe en anglais dans ses trois colonnes que l'écran lit, sans écrire « VST ».
- **La passe entière est verte, le 25 décembre 2026 à 19 h 25** (S230, tête `3d20af8`) : l'app, 777 cas sur 67 fichiers ; sans fenêtre, 1 943 essais sur 106 fichiers ; les contrats, 36 ; le moteur, 709 tels quels, 693 sous AddressSanitizer et UBSan, 693 sous RealtimeSanitizer (16 essais de mesure laissés) ; `huit_`, `sons_`, `s32_`, `s33_`, `s34_` en entier sous les deux. 0 échec. Dans l'app, seuls les fichiers qui chargent un son d'usine ont été repassés après la dernière réfection des sons. **Pas passé** : les bancs, le paquet et ses essais, le fuzz, la cadence. Une vraie correction en est sortie : à l'export, les réglages en attente partent avant la demande (`magasin.presser()`). `compo-macros` : au bit près là où la règle ne pose que des fils, sous −150 dB là où elle pose un effet muet (la mélodie de la démo s'écarte de −413 dB) : tranché par le pilote. Les commandes visibles hors Expert, à titre indicatif : la barre 12 (10 le matin), le panneau du son 21 (17), la bande 30 (27), le mixage 55 (une soixantaine) : la façon de compter n'était pas écrite, et la barre a gagné « Expert » et la ligne d'aide. Sur le mot de l'utilisateur (« Et installe l'app dès que la passe est verte »), le pilote construit le paquet et l'installe.
- **L'app est installée, le 25 décembre 2026 à 19 h 38** : `/Applications/TakoTakt Atelier.app`, construite de la tête d'`atelier` (`8ee3fa8`), signée « ad hoc », l'ancienne à la corbeille. Regardée sans être lancée : sa signature se vérifie, elle embarque `atelier-moteur`, `atelier-apercu` et le texte de la licence MIT des interfaces de Steinberg, son archive porte les textes de ce plan. Le premier essai de `make -C mac paquet` avait échoué sans rapport avec le code : un `npm ci` relancé par le `Makefile` laisse `node_modules/electron/dist` vide (les scripts d'installation ne sont pas approuvés) ; `npx electron --version`, ou la copie de ce dossier d'un worktree voisin, le remet. **Les essais du paquet (`essais-paquet`) n'ont pas été passés, et l'app n'a pas été lancée par le pilote.** Le plan est fini ; reste ce que personne n'a pu faire d'ici : « À écouter, à faire à la main ».
- **Laissé à S223** : `app/electron-builder.cjs`, `extraResources` : `{ from: '../moteur/tiers/vst3/LICENSE.txt', to: 'moteur/LICENCE-VST3.txt' }`, parce que la MIT veut que son texte parte avec l'app.
- **Laissé à S230 par ces fiches** : les libellés anglais plus longs que le français (les listes sont dans les notes de S204 et de S205) ; ce qui se lit encore en français hors des textes : le moteur (« Sans son », les noms de piste à l'export), l'écran du MiniLab (`modele/manettes/compo/` : « Piste N », Batterie, Basse), `etat/vues.ts` (les dB, les dates, le tempo et la tonalité à la française), `CeQuiSort.svelte`, `sculpter/noms.ts`, `Arrivees.svelte`, le tri `'fr'` de la sonothèque ; `essais/app/galerie.test.ts`, qui juge encore des planches en français ; un échec d'`essais-paquet` venu de S115 (`parcours.test.ts:44`) ; ⌥⌘E au clavier et la fermeture d'un tiroir réservé à Expert, pas essayés. **Le paquet devra embarquer** `moteur/tiers/vst3/LICENSE.txt` ; avec une vraie signature Apple, `atelier-moteur` aura besoin du droit `com.apple.security.cs.disable-library-validation` pour charger les plugins d'autres éditeurs.

## Ce qui reste, ce qui change, ce qui se cache

- **Reste tel quel** : la grille et ses gestes, les accords, le Live, les rôles de l'APC mini et du MiniLab 3, le moteur et ses 520 réglages, les identifiants des contrats. Un morceau d'avant s'ouvre et sonne comme avant : il garde ses macros, ses pistes du côté où elles sont, ses retours comme ils sont.
- **Change** : le départ, le panneau du son, les macros des sons d'usine, la feuille des sons, la bande, le mixage, la reprise d'un morceau de la DS, la langue de tout ce qui se lit.
- **Se cache derrière « Expert »**, à l'identique : quatre des cinq pages du son en grand, son fil et « Ce qui bouge » ; la grande feuille des sons (la carte, « Cross », « Vary » à huit) ; les chaînes d'effets et les volets du mixage ; les cinq banques des faders ; DS | ATELIER ; le volet qui réassigne une macro.
- **S'ajoute au moteur** : un réglage, la longueur d'un son (`ampli.longueur`) ; trois réglages des fûts qui s'ouvrent aux fils (les deux déclins et la durée de la claque : S212) ; l'hôte de plugins VST3, sa première dépendance.

## Les vagues

« Tout d'un coup » : chaque vague part en entier dès que la précédente est fusionnée, huit sessions à la fois au plus sur cette machine, tous plans confondus. Une seule installation, à la fin.

| Vague | Fiches | Part quand | Ce que tu y gagnes |
|---|---|---|---|
| **0 · Les socles** | S200, S201, S202, S203, S204, S205 | S115 fusionnée | « Expert », l'anglais, la longueur dans le moteur, un plugin d'essai qui sonne |
| **1 · L'écran** | S210 à S217 | S200 fusionnée (S212 : le contrat de S202 aussi) | Le départ, les huit molettes, une page pour le son, la bande et le mixage allégés, la grille vide, l'aide, la reprise |
| **2 · Ce qui attendait** | S220, S221, S222, S223 | S211 pour les deux premières ; S203 pour S222 ; le contrat de S203, S213 et S214 pour S223 | Le panneau du son, la feuille et le tri, la fenêtre d'un plugin, tes plugins dans un morceau |
| **La fin** | S230 | Tout | La seule passe entière ; puis le paquet et l'installation, sur ton mot |

## La machine

Le 25 décembre 2026, la vague 0 à peine partie, six fiches passaient chacune la batterie entière d'essais : la machine était à 30 de charge et échangeait sur disque. La consigne de l'utilisateur, pour tout le projet (`CLAUDE.md`, « Ressources de la machine » ; `mac/CLAUDE.md`, « La machine »), passe avant le « Fini quand » de chaque fiche :

- **Une fiche n'essaie que ce qui touche ses fichiers.** La passe entière se fait une fois, à la fin : S230.
- **Trois files pour l'app de l'Atelier, plus de verrou pour le reste léger** (le 25 décembre 2026 à 16 h 05, sur le « Oui, élargis » de l'utilisateur ; une file jusqu'à 14 h 05, deux jusqu'à 16 h 05). Un essai qui ouvre l'app ou la galerie : `lockf -k -t 3600 "${TMPDIR:-/tmp}/takotakt-atelier-N.verrou" <commande>`, N de 1 à 3 ; trois apps au plus à la fois. Les types et les essais sans fenêtre partent directement, à deux fils. Une compilation du moteur garde `lockf -k -t 3600 "${TMPDIR:-/tmp}/takotakt-essais.verrou" <commande>`. S212, la pièce la plus longue, n'attend aucun verrou et calcule ses sons à quatre fils.
- **Deux fils au plus**, jamais de mode watch, une seule instance de l'app, tout processus fermé dès la vérification finie.
- **Pas de paquet** sans demande explicite : ni `essais-paquet` dans une fiche, ni paquet à la fin sans le mot de l'utilisateur.
- **Un changement de texte ou de style ne se teste pas** (S204, S205, les textes des autres fiches).
- **Le moteur se compile une fois par vague, par le pilote**, dans son worktree, à la tête d'`atelier` : une fiche qui ne change pas le moteur clone `mac/build/moteur/atelier-moteur` au lieu de le compiler (sa consigne dit d'où).

## Le bon modèle, le bon effort

Le barème de `mac/PLAN.md`, tel quel :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | S200 |
| Le moteur et le format, là où un cas oublié s'entend ou perd un morceau | Opus 5.6 | `xhigh` | S202, S203, S212, S222 |
| Ce qu'il faut inventer : ce qu'aucune maquette ne cadre | Opus 5.6 | `high` | S210, S211, S213, S216, S217, S223 |
| Suivre ce plan avec une logique qui existe déjà | Sonnet 5.6 | `high` | S201, S204, S205, S214, S215, S220, S221, S230 |

19 fiches : une en Fable, dix en Opus, huit en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus.

## Les noms convenus

Sauf mention, un chemin part de `mac/app/src/interface/`. Ce que les fiches attendent les unes des autres ; S200 pose les premiers, et `modes/LISEZMOI.md` fera foi.

- **Une seule fenêtre** : `modes/` (S115). Les zones `grille`, `son`, `pistes`, `scenes`, `live` ; les tiroirs `son`, `mixage`, `accords` ; les feuilles de `feuilles/`.
- **« Expert »** (S200) : `modes.expert`, gardé avec l'app. Ce qu'une fiche cache s'écrit `{#if modes.expert}` : pas de CSS qui masque. Dans un essai : `ouvrirCompo(nom, taille, { expert: true })`, et `app.expert(oui)` en cours de route. Un essai d'aujourd'hui qui touche ce qu'une fiche cache allume Expert d'abord ; il ne se retire pas.
- **Les textes** : tout texte neuf est en anglais, d'après le glossaire, dans un fichier à soi, `textes/simple-<fiche>.ts`. **Seules S204 et S205 modifient un fichier de textes qui existe**, et elles n'en changent que les valeurs : une clé ne change ni de nom ni de forme.
- **Les essais** : `essais/app/simple-<nom>.test.ts`. Un élément se trouve par sa constante de texte ou par `data-…`, jamais par un mot écrit en dur dans l'essai.
- **Les planches ne jugent plus** (S200) : `compo-vues` et `grille-vues` relèvent l'écart sans échouer. Une interface se photographie (`node outils/galerie.ts`) et se regarde, aux six tailles.
- **Les huit noms** (S200) : `src/modele/huit.ts`, `HUIT_D_UN_INSTRUMENT` et `HUIT_D_UN_KIT`, dans l'ordre des molettes.
- **La sonothèque** (S211) : `sonotheque.varier()`, `voisin(sens)`, `aCote(sens, de?)` (le voisin sans le charger, `null` s'il n'y en a pas : de quoi griser ‹ ›), `tri`, `pourLaPiste(tranche, { montrer })` et `aTrier(tranche)` (les mêmes sons dans un ordre que garder et jeter ne bougent pas : c'est là qu'on trie). La seule feuille des sons est `'sons'` ; `'sons-complet'` ne s'ouvre qu'en Expert.
- **L'aide** (S216) : rien à faire pour être décrit, la ligne reconnaît les éléments à leur sorte ; un élément neuf qui a des gestes à lui porte `data-aide="<clé>"`, et sa clé va dans son fichier de textes.
- **Les codes des messages** : cent fois le numéro de la fiche (S203 : 20300 à 20399 ; S222 : 22200 à 22299 ; S223 : 22300 à 22399).
- **Un morceau d'avant ne change jamais sous l'utilisateur** : ce que ce plan change vaut pour ce qu'on crée, charge ou importe après lui.

## Le glossaire

Les mots de l'écran. À gauche, ce qui ne doit plus se lire nulle part (la liste noire des essais) ; à droite, le seul mot qui le remplace. Ce qui manque ici : le mot des synthés, dit dans le message de fin.

| Aujourd'hui | Ensuite | | Aujourd'hui | Ensuite |
|---|---|---|---|---|
| morceau, projet | Song | | Sculpter, Le son en grand | Shape |
| piste | Track | | L'essentiel | Essentials |
| Accords, Basse, Arpège, Mélodie, Batterie | Chords, Bass, Arp, Melody, Drums | | La source, Les filtres, Mouvement, Effets, Le fût | Source, Filters, Motion, Effects, Drum |
| Nouveau morceau | New song | | Onde (Scie, Carré, Tri., Sinus) | Wave (Saw, Square, Tri, Sine) |
| Reprendre, Importer de la DS | Import from the DS | | Demi-tons, Fin, Torsion, Unisson, Écart | Semi, Fine, Warp, Unison, Detune |
| Ouvrir, Enregistrer, Exporter | Open, Save, Export | | Mélange, Bruit, Jeu, Glisse | Mix, Noise, Mode, Glide |
| Lire, Arrêter | Play, Stop | | Coupure, Réso, Suivi, Vélo., Satur. | Cutoff, Reso, Key track, Velo, Drive |
| Garder ce que je joue (●) | Capture | | Délai, Attaque, Palier, Déclin, Maintien, Relâche | Delay, Attack, Hold, Decay, Sustain, Release |
| Garder (un son) | Keep | | Courbe, Boucle | Curve, Loop |
| Garder ici (une scène) | Store here | | Forme, Vitesse, Synchro, Montée, Lissage, Sens | Shape, Rate, Sync, Fade in, Smooth, Polarity |
| Changer (le son) | le nom du son | | Fil, Lier, Ce qui bouge | Route, Link, Modulation |
| Varier, le dé | Vary | | Force (Doux, Moyen, Fort) | Velocity (Soft, Mid, Hard) |
| Croiser | Cross | | Durée (d'un pas), Chance, Répéter | Length, Chance, Repeat |
| Idées, Doubler, Vider | Ideas, Double, Clear | | Le motif, Un pas, Humain | Pattern, Step, Humanize |
| Les pistes, Nouvelle piste | Tracks, New track | | mesure, mes., pas | bar, bars, step |
| Mixage, Replier | Mixer, Close | | Tonalité, majeur, mineur | Key, major, minor |
| Général | Master | | Accord, Renvers., Étalé, La progression | Chord, Inversion, Spread, Progression |
| Écho, Réverbe, Pano, Largeur | Echo, Reverb, Pan, Width | | Scène, En ce moment, Ensuite | Scene, Now, Next |
| Tout rendre | Unmute all | | à la mesure, aux 4 mes., à la fin | next bar, next 4 bars, at end |
| Couper, Écouter seule | Mute, Solo | | À tenir (Roulement, Gel, Hachoir, Infini) | Hold (Roll, Freeze, Chop, Infinite) |
| Nappes, Claviers, Solos, Cloches | Pads, Keys, Leads, Bells | | Distorsion, Pli, Anneau, Égaliseur, Exciteur | Distortion, Fold, Ring, EQ, Exciter |
| Bruitages, Voix, Mes sons | FX, Voices, My sounds | | Trémolo, Rotatif, Résonateur | Tremolo, Rotary, Resonator |
| Doux, Sombre, Brillant, Large | Soft, Dark, Bright, Wide | | Compresseur, Porte, Pompe, Limiteur | Compressor, Gate, Pump, Limiter |
| Sale, Métal, Bois, Souffle | Dirty, Metal, Wood, Air | | Caisse, Charley, Ouvert | Snare, Hat, Open |
| Réglages, Contrôleurs, Le duo | Settings, Controllers, The duo | | Oui, Non, Libre, Calé | On, Off, Free, Synced |

Restent tels quels : COMPO | LIVE, Expert, Swing, Sub, Chorus, Flanger, Phaser, Vibrato, Bits, Grains, Kick, Clap, Tom, Perc, Ride, Break, les noms des sons (Siffleur, Ambre, Gomme…), le nom de l'app, l'extension `.atelier`. Les nombres prennent le point (120.0 BPM, 2.4 kHz) ; « dt » devient « st ». **Le code, les commentaires, les commits et les `LISEZMOI.md` restent en français.**

## Les fiches

### Vague 0 · Les socles

### S200 · Le socle : « Expert », la place de l'aide, les huit noms : Fable 5.2, `high`, M
- Après : la fusion de S115.
- **« Expert »** : `modes.expert` (`etat/modes.svelte.ts`), faux au premier lancement, gardé avec l'app (`localStorage`), jamais avec le morceau. Un interrupteur dans la barre, à gauche des contrôleurs ; View › Expert (⌥⌘E) ; une annonce quand il change. Ce qui est caché ne prend ni focus ni calcul : `{#if modes.expert}`, rien d'autre. Un tiroir ou une feuille réservés à Expert se referment quand on le quitte.
- **La place de l'aide** : la fenêtre pose `modes/aide/Aide.svelte` s'il existe (trouvé seul, comme une zone), dans la barre, entre la tonalité et l'interrupteur ; sous 1250 de large elle se cache. S216 la remplit.
- **Les huit noms** : `src/modele/huit.ts` (« Les noms convenus »), avec ceux de « Tes décisions ».
- **Les planches ne jugent plus** : `compo-vues` et `grille-vues` relèvent toujours l'écart de chaque zone, sans échouer. Les règles de `compo-socle` restent (aucun mot dans un `.svelte`, aucune couleur en dur).
- **Dans un essai** : `ouvrirCompo(…, { expert: true })` et `app.expert(oui)` (`essais/app/compo.ts`).
- **Les règles du plan** dans `modes/LISEZMOI.md` : cacher derrière Expert, écrire ses textes, nommer un essai, se faire décrire par l'aide.
- Tu es propriétaire des fichiers communs de l'app pour ce plan (`package.json`, `tsconfig.json`, `eslint.config.js`).
- Fichiers : `etat/modes.svelte.ts`, `modes/Barre.svelte`, `modes/Fenetre.svelte`, `modes/trouver.ts`, `modes/commandes.ts`, `principal/menus.gabarit.ts`, `textes/menus.ts` (une ligne, à la fin), `textes/simple.ts`, `src/modele/huit.ts`, `essais/app/compo.ts`, `compo-vues.test.ts`, `grille-vues.test.ts`, `simple-socle.test.ts`, `modes/LISEZMOI.md`.
- Fini quand : l'interrupteur, le menu et le raccourci changent `modes.expert`, qui revient au lancement suivant ; un élément posé sous `{#if modes.expert}` paraît et disparaît, focus compris ; la barre tient aux six tailles, avec et sans l'aide ; les deux essais de vues relèvent sans échouer ; tes essais à 0 échec (« La machine »).

### S201 · Le registre et les nombres en anglais : Sonnet 5.6, `high`, L
- Après : la fusion de S115.
- **Ce qui se lit** dans `contrats/reglages/**` et `contrats/adresses.json` passe en anglais, d'après le glossaire : `nom`, `nom_long`, `note`, `choix`, `texte_min`, `texte_max`, les unités écrites, les noms des tranches, des sources et des gestes ; les fûts et leurs modèles (`moteur/src/batterie/modeles.json`).
- **Aucun `id`, aucun `n`, aucun code, aucun ordre de choix ne change** : `make -C mac figer` ne trouve rien de neuf, et un morceau d'avant s'ouvre et se réécrit au bit près.
- **Les nombres** : le point pour les décimales partout où le code fabriqué écrit une valeur (`generer.py`, `reg::ecrire`, `ecrire` côté TypeScript).
- Ce que cela casse : les essais du moteur et de l'app qui citent une valeur écrite (« Scie », « Non », « 20 kHz »). Les corriger un à un, sans en affaiblir un seul.
- Tu ne touches ni à `app/src/interface/textes/` (S204, S205) ni à `mac/sons/` (S212).
- Fichiers : `mac/contrats/reglages/**`, `contrats/adresses.json`, `contrats/generer.py`, `contrats/essais.py`, `contrats/LISEZMOI.md` (ses exemples), `moteur/src/batterie/modeles.json`, les essais qui citent ces noms.
- Fini quand : plus un nom français ne sort du registre (un essai parcourt le TypeScript fabriqué et refuse une lettre accentuée) ; `figer` sans rien de neuf ; aucune empreinte du moteur ne bouge ; les essais qui citent une valeur écrite à 0 échec (« La machine »).

### S202 · Le moteur : la longueur d'un son se module : Opus 5.6, `xhigh`, M
- Après : la fusion de S115. S212 prendra ton premier commit.
- Aujourd'hui aucun fil ne peut mener une enveloppe (`se_module`) : une macro ne peut ni raccourcir ni allonger un son. Il en faut **un seul réglage de plus**, pas neuf : `ampli.longueur` (« Decay »), à la fin du module « Ampli » de `contrats/reglages/melange.json` : de ×0,25 à ×4, 1 par défaut au milieu d'une course exponentielle, `se_module`, `se_verrouille`, lissé.
- **Ton premier commit, à pousser dès qu'il est vert** : le contrat seul (`make -C mac figer`), que le moteur ignore encore. Dis-le au pilote, qui le fusionne aussitôt.
- **Puis le moteur** : il multiplie le déclin et la relâche de l'enveloppe du volume et de celle du filtre (si tu en décides autrement, dis pourquoi). Lu à chaque lot, il vaut pour les notes qui sonnent déjà ; verrouillé sur un pas, pour la note de ce pas. À 1 rien ne change : un morceau d'aujourd'hui rend les mêmes octets.
- Fichiers : `contrats/reglages/melange.json` (une ligne), `contrats/figes/`, `moteur/src/voix/enveloppes/`, ce qui lui porte le réglage dans `moteur/src/voix/`, leurs essais et leur `LISEZMOI.md`.
- Fini quand : mesurée au banc, la durée d'une note à −60 dB à ×0,25, ×1 et ×4 ; aucune empreinte ne bouge à 1 ; tourné pendant une note, il ne claque pas (`sans_clic`) ; un verrou par pas s'entend au pas près ; RealtimeSanitizer muet ; un WAV dans `build/ecoute/` ; tes essais à 0 échec (« La machine »).

### S203 · VST3 dans le moteur : Opus 5.6, `xhigh`, L
- Après : la fusion de S115. S222 prend ta suite ; S223 part de ton premier commit.
- L'utilisateur veut poser ses plugins d'effet VST3 (Soundtoys, Arturia) dans une chaîne d'effets. Le moteur n'embarque aujourd'hui rien d'un tiers.
- **D'abord la licence.** Le SDK VST3 de Steinberg, dans une version dont la licence est de celles que l'app peut embarquer (`mac/TIERS.md`) : lis le fichier de licence de la version que tu prends, pas un souvenir. Si elle n'en est pas, **arrête-toi et dis-le** : les mêmes plugins existent en Audio Unit, que macOS charge sans SDK tiers, et le pilote le demandera à l'utilisateur. Ne prends que ce qu'il faut pour héberger, recopié dans `moteur/tiers/vst3/` avec sa licence et sa version figée ; rien ne se télécharge à la compilation.
- **Ton premier commit : le contrat seul.** Un effet de plus à la fin des choix d'un emplacement (« Plugin ») ; ses messages (20300 à 20399) : poser un plugin par son identifiant, lui donner son état, lire son état, ce qu'il dit de lui (son nom, son retard, s'il manque) ; `contrats/PROJET.md` : où le morceau garde l'identité et l'état d'un plugin.
- **Puis l'hôte** (`moteur/src/plugins/`) : un plugin dans un emplacement d'une piste, d'un retour ou du général ; il traite le son de sa tranche, à la fréquence de la carte, par lots de la taille qu'il accepte ; son retard entre dans l'alignement (`Effet::retard`) ; son état se lit et se rend ; `atelier-moteur --rendre` le fait sonner hors ligne ; couper l'emplacement le contourne.
- **Ce qu'on ne vérifie pas se borne** : le code d'un plugin n'est pas `nonblocking` : l'appel passe par une seule barrière, dite et commentée ; le garde-fou (`noyau/garde.h`) vaut pour lui ; un plugin absent ou qui refuse de se charger laisse passer le son et se dit manquant, jamais une erreur. Dis ce qui se passe quand un plugin fait tomber le moteur, et ce que l'utilisateur perd.
- **Trouver les plugins** : les paquets `.vst3` des dossiers habituels, présentés un par un par un programme à part (`atelier-moteur --sonder-plugin`), pour qu'un plugin qui plante en se présentant ne tue rien ; un cache, refait sur demande.
- **Un plugin d'essai**, écrit ici et compilé par CMake dans `build/` (un gain et un retard connus) : les essais ne chargent que lui. Aucun essai ne charge un plugin de la machine, n'ouvre de fenêtre ni ne demande une licence.
- Fichiers : `moteur/tiers/vst3/`, `moteur/CMakeLists.txt`, `moteur/src/plugins/`, `src/effets/` (l'effet « Plugin »), `src/lien/moteur.cpp`, `src/outils/rendre_projet.cpp`, `mac/contrats/` (à la fin des fichiers communs), `moteur/essais/plugins/`, `essais/fuzz/messages.cpp`, leurs `LISEZMOI.md`. Ce qui doit entrer dans `mac/TIERS.md` : dans ton message de fin.
- Fini quand : la licence est citée, avec la version ; le plugin d'essai se charge, traite (le gain attendu, mesuré), dit son retard et reste aligné avec une piste voisine ; son état survit à un aller-retour ; l'export le contient ; absent, il se dit manquant et le son passe ; un plugin qui rend n'importe quoi est écarté ; la liste des plugins de la machine s'écrit sans en charger aucun dans le moteur ; RealtimeSanitizer muet hors de la barrière ; tes essais à 0 échec (« La machine »).

### S204 · L'écran en anglais, première moitié : Sonnet 5.6, `high`, L
- Après : la fusion de S115.
- Les valeurs des textes passent en anglais, d'après le glossaire. **Les clés, les fonctions et leurs paramètres ne changent pas** : aucun fichier hors de `textes/` n'a besoin de toi pour compiler. Les nombres écrits là prennent le point.
- **Un seul mot par chose** : le glossaire tranche, et tu refuses ses mots de gauche.
- Tes fichiers de `textes/` : `cadre`, `fenetre`, `modes`, `composants`, `compo-grille`, `composer`, `composer-complet`, `compo-pistes`, `compo-son`, `compo-macros`, `son`, `compo-son-en-grand`, `sculpter`, `sculpter-source`, `sculpter-mouvement`, `sculpter-fut`, `modulation`, `effets`, `batterie`, `compo-kits`, `mixer`, `compo-mixage`, `compo-sorties`, `accords`, `jouer`, `jouer-complet`, `compo-live`.
- Un essai qui cite un de tes textes en dur : fais-lui lire la constante.
- Fini quand : un essai refuse, dans tes fichiers, toute lettre accentuée et tout mot de gauche du glossaire ; les types passent ; la liste des libellés plus longs qu'en français d'un quart ou plus est dans ton message de fin (S230 les regardera à l'écran). Aucun essai de l'app : c'est un changement de textes (« La machine »).

### S205 · L'écran en anglais, seconde moitié : Sonnet 5.6, `high`, L
- Après : la fusion de S115. Les règles de S204.
- Tes fichiers de `textes/` : `depart`, `importer-apercu`, `exporter`, `reglages`, `reglages-grille`, `claviers`, `manettes`, `manettes-pages`, `compo-manettes`, `compo-manettes-pages`, `menus`, `coque`, `charge`, `garde`, `recus`, `sons`, `sons-feuille`, `sons-complet`, `sonotheque`, `textes`.
- **Puis ce qui se lit hors de `textes/`** : `app/src/principal/**` (les dialogues, les refus, le menu de macOS), `app/src/modele/**` sauf `macros.ts` (les familles et les caractères des sons, les annonces des opérations), `app/ressources/` (À propos), `lang="en"`.
- Les pages Contrôleurs sont longues : chaque geste y reste vrai (`modele/manettes/compo/` ne change pas).
- Tu ne touches ni au registre (S201) ni à `mac/sons/` (S212).
- Fini quand : comme S204, pour tes fichiers ; le menu de macOS, les dialogues d'enregistrement et les refus d'un fichier abîmé se lisent en anglais (leurs essais) ; aucun essai de l'app : c'est un changement de textes (« La machine »).

### Vague 1 · L'écran

### S210 · Partir : un départ par style, le dernier morceau, les retours équipés : Opus 5.6, `high`, M
- Après : S200.
- **Au lancement**, l'app rouvre le dernier morceau, là où on l'a laissé. La feuille de départ ne s'ouvre que s'il n'y en a pas, s'il a disparu ou s'il refuse de s'ouvrir ; elle reste sous ⌘N et sous le nom du morceau.
- **« New song » montre cinq cartes** : quatre styles et « Empty ». Un style (`src/modele/departs.ts`) : un nom, un tempo, ses pistes, un son d'usine pour chacune, une boucle de batterie d'une mesure tirée des « Idées » (`modes/zones/grille/lois/idees.ts` : rien ne se compose ici), les autres pistes vides. Un clic crée le morceau et le lit. Les quatre styles : « Tes décisions ».
- **« Empty »** : les cinq pistes d'aujourd'hui, chacune avec le premier son d'une piste ajoutée (`PREMIERS_SONS`). Plus aucun « Son neuf » à la création.
- **Les deux retours arrivent équipés** dans tout morceau neuf : un Écho dans le premier, une Réverbe dans le second, à leurs valeurs par défaut.
- À savoir : `projetNeuf` sert à beaucoup d'essais ; garde-leur un projet nu, ou corrige-les un à un, sans en retirer. Tu es la seule fiche de la vague à toucher `etat/atelier.svelte.ts` (`nouveau`).
- Fichiers : `feuilles/depart/`, `src/modele/departs.ts`, `src/modele/projet.ts`, `etat/atelier.svelte.ts` (`nouveau`), `src/principal/principal.ts` et `place.ts` (le dernier morceau), `textes/simple-depart.ts`, `essais/app/simple-depart.test.ts`.
- Fini quand : avec le vrai moteur, chaque style sonne dès sa création sans rien toucher (la batterie joue, aucune piste n'est une scie nue) ; un envoi vers l'écho, puis vers la réverbe, s'entend dans un morceau neuf ; relancée, l'app rouvre le morceau quitté, et la feuille de départ quand il manque ; la feuille tient aux six tailles ; tes essais à 0 échec (« La machine »).

### S211 · La sonothèque : une autre version sur place, les voisins de la famille, le tri : Opus 5.6, `high`, M
- Après : S200. Sans écran : S220 et S221 posent les leurs sur tes fonctions.
- **`sonotheque.varier()`** : une variation du son de la piste, posée tout de suite (elle s'entend dans la boucle), une annulation par appui. Chaque appui part du son d'origine, pas de la variation d'avant, avec une graine de plus ; son écart est celui d'« Écart » (25 %).
- **`sonotheque.voisin(sens)`** reste dans la famille du son de la piste (un kit parmi les kits), dans l'ordre du nom, et tourne. Quand le tri a gardé des sons de cette famille, il ne passe que par eux.
- **`sonotheque.tri`** : garder, jeter, oublier un son ; l'état d'un son (`'garde'`, `'jete'`, rien) ; les comptes ; où l'on s'est arrêté. Gardé avec l'app, à côté de « Mes sons ». Un son jeté ne sort plus dans `voisin` ; une liste le montre encore si on le lui demande.
- **`sonotheque.pourLaPiste(tranche)`** : la liste d'une feuille triée pour la piste. La famille de sa sorte d'abord (Bass : les basses ; Chords : les nappes puis les claviers ; Arp : les claviers puis les cloches ; Melody : les solos puis les voix ; un kit : les kits), puis le reste ; les gardés en tête de chaque famille.
- Fichiers : `ecrans/sonotheque/`, `src/modele/sons.ts` (l'ordre des familles d'une sorte), `src/modele/varier.ts` si la graine le demande, leurs essais sans fenêtre, `ecrans/sonotheque/LISEZMOI.md`.
- Fini quand : chaque fonction a son essai ; avec le vrai moteur, trois appuis de `varier` donnent trois sons mesurés différents, au niveau du son d'origine, et trois annulations le rendent ; `voisin` fait le tour d'une famille et revient ; le tri survit à un relancement ; tes essais à 0 échec (« La machine »).

### S212 · Les huit molettes, les mêmes partout : Opus 5.6, `xhigh`, L
- Après : S200 (les noms), le premier commit de S202 (le réglage) pour commencer, S202 entière pour mesurer.
- **La règle.** Sur tout instrument, dans cet ordre : Cutoff (la coupure, et le volume qui la compense), Reso, Drive (la saturation), Noise (le bruit), Vibrato, Decay (`ampli.longueur`), Width, Space (la réverbe et l'écho du son, sinon ses envois). Sur tout kit : Tune, Tone, Drive, Noise, Snap, Decay (le déclin de ses fûts), Width, Space. Une molette dont le son n'a pas l'organe l'allume plutôt que de ne rien faire : **aucune des huit n'est muette, sur aucun son**.
- **Trois endroits disent la règle, et doivent dire la même** : `src/modele/macros.ts` (les macros d'office) ; `moteur/src/outils/fabriquer_sons.cpp` (les 57 sons de la DS et leurs 57 poussés, refaits par `atelier-moteur --sons`) ; les 151 fichiers écrits à la main de `mac/sons/`, recâblés par un outil que tu écris. Il garde le fil d'une macro qui faisait déjà ce rôle, avec sa course, et pose les autres d'après la règle. Ce qu'une macro faisait d'unique et que la règle ne reprend pas est perdu : liste-le, son par son, dans ton message de fin.
- **Les deux mots de chaque son** (`description`) passent en anglais au passage, la table `FICHES` aussi. Les noms des sons ne changent pas.
- Puis `--niveler-sons`, `--mesurer-sons` (`index.json`), et les bancs des sons (`s32`, `s33`, `s34`, `sons_tous`) récrits pour juger les huit rôles d'un bout à l'autre, sur chaque son.
- À savoir : un morceau enregistré garde ses macros comme elles étaient. `mac/sons/LISEZMOI.md` dit comment refaire les sons. Les kits de la DS tels quels n'ont que le pano et les envois : dis ce que tu leur donnes.
- Fichiers : `src/modele/macros.ts` et ses essais, `moteur/src/outils/fabriquer_sons.cpp`, l'outil de recâblage (`moteur/src/outils/`), `mac/sons/**`, `moteur/essais/sons/`, `mac/sons/LISEZMOI.md`, `src/modele/LISEZMOI.md` (le tableau de la règle) ; `contrats/reglages/batterie.json` pour trois drapeaux `se_module` (« Où on en est »), après S201.
- Fini quand : les 265 fichiers portent les huit noms de leur sorte, dans l'ordre (un essai) ; chaque molette de chaque son change une mesure du son d'un bout à l'autre de sa course (le banc le juge, et nomme ceux qui échouent) ; le niveau reste dans les bornes que les bancs tenaient déjà ; `--sons` refait les 114 sans différence ; macros au repos, les sons de la DS sonnent comme avant (les tels-quels) ; tes essais du moteur et du modèle à 0 échec (« La machine »).

### S213 · Le son en grand : une page, et les effets dedans : Opus 5.6, `high`, M
- Après : S200.
- **Hors Expert, « Shape » n'ouvre que « Essentials »** : ni fil du son en tête, ni onglets. Les quatre autres pages, le fil, « Modulation » et « Link » reviennent avec Expert, à l'identique.
- **Une rangée « Effects » de plus dans « Essentials »** : la chaîne de la piste (ses huit emplacements, « + » pour poser, couper, ranger, retirer), et sous elle les huit premiers réglages de l'effet choisi. C'est le seul endroit où l'on pose un effet hors Expert : le mixage perd ses chaînes (S214), et S223 y ajoutera les plugins. Reprends `modes/tiroirs/mixage/Effets.svelte` tel quel, sans le modifier.
- **Un kit** : « Essentials » et « Drum » restent ; « Motion » et « Effects » en Expert ; la même rangée d'effets.
- **DS | ATELIER** ne se montre plus qu'en Expert, et dans un morceau qui a des sons de la DS (`aUnSonDs`).
- Dans la tête du tiroir, le nom du son ouvre `'sons'` ; « Vary » à huit et « Cross » n'y sont plus hors Expert.
- Fichiers : `modes/tiroirs/son/**`, `textes/simple-sculpter.ts`, `essais/app/simple-sculpter.test.ts`.
- Fini quand : hors Expert, tout ce qui se touche dans le tiroir est sur la page, et rien de caché ne prend le focus ; poser, couper, déplacer et retirer un effet depuis « Essentials » s'entend avec le vrai moteur et s'annule ; la page ne défile pas à 1440 × 900 (dis ce qui défile à 1180 × 760) ; Expert rend les cinq pages (leurs essais d'aujourd'hui passent, Expert allumé) ; tes essais à 0 échec (« La machine »).

### S214 · La bande et le mixage : le volume, deux envois, le bouton « ··· » : Sonnet 5.6, `high`, M
- Après : S200.
- **Les faders de la bande sont des volumes.** Hors Expert, « Les faders » ne se montre plus. Si l'APC change de banque (Shift et un bouton du bas), la tête de la bande dit laquelle, avec de quoi revenir aux volumes, tant qu'elle n'y est pas. Expert rend le sélecteur.
- **Le mixage** : chaque tranche garde son nom, ses deux envois, son pano, son fader, M et S. La chaîne d'effets, la lettre de la largeur et les volets des retours et du général ne se montrent qu'en Expert. La même tranche sert au tiroir et à la bande des grandes fenêtres : les deux changent ensemble. Ne modifie pas `Effets.svelte` : S213 le reprend tel quel.
- **Un bouton « ··· »** sur la piste choisie, dans les deux formes de la bande, ouvre son menu (celui du clic droit, qui reste). Le même sur la scène qui joue et sur celle qu'on survole (`modes/zones/scenes/matrice/Scene.svelte`).
- Fichiers : `modes/zones/pistes/**`, `modes/tiroirs/mixage/**` sauf `Effets.svelte`, `modes/zones/scenes/matrice/Scene.svelte`, `textes/simple-bande.ts`, `essais/app/simple-bande.test.ts`.
- Fini quand : aux six tailles, le bouton se touche, ouvre le menu et ne recouvre ni le nom ni le fader ; hors Expert une tranche n'a plus que ses commandes, alignées d'une tranche à l'autre, et rien de caché ne prend le focus ; devant de faux appareils, Shift et une banque font paraître son nom, le retour aux volumes le retire, et rien de ce que fait l'APC n'a changé (`compo-duo-*`) ; Expert rend tout (`compo-mixage-*`, Expert allumé) ; tes essais à 0 échec (« La machine »).

### S215 · La grille vide qui propose : Sonnet 5.6, `high`, S
- Après : S200.
- Un motif sans aucune note montre **trois idées** (trois tirages d'`idees.ts` pour la sorte de la piste, dessinés en petit) : survoler ou flécher une idée la fait entendre dans la boucle sans l'écrire (`atelier.essayer`), un clic ou Entrée l'écrit, d'une annulation. Et une ligne qui dit les deux autres chemins : poser un pad, jouer au clavier du Mac (ses touches) ou au MiniLab.
- Les pads restent touchables : l'invite ne couvre pas la grille, elle se pose dans ce qu'elle laisse (dis où, aux six tailles). Tout disparaît à la première note, et ne revient que si le motif redevient vide.
- Fichiers : `modes/zones/grille/**`, `textes/simple-grille.ts`, `essais/app/simple-grille.test.ts`.
- Fini quand : sur chaque sorte de piste, les trois idées se montrent, s'entendent avec le vrai moteur sans que le morceau change, s'écrivent et s'annulent ; un pad posé à la main les retire ; la cadence de la grille n'a pas bougé (`compo-grille`) ; l'APC n'en voit rien ; tes essais à 0 échec (« La machine »).

### S216 · La ligne d'aide : Opus 5.6, `high`, M
- Après : S200.
- Dans la barre, à la place que le socle lui garde : **ce que fait ce qu'on survole (ou ce qui a le focus), puis ses gestes**, en une ligne : « Step · click: add or remove · drag: paint · ⌥ drag: velocity · right-click: hold ». Vide quand rien n'est survolé.
- **Sans toucher aux zones** : un seul écouteur sur la fenêtre remonte de l'élément survolé jusqu'à ce qu'il reconnaît : un `data-aide`, sinon sa sorte (un réglage par `data-reglage`, un pad de la grille, une place, une case de scène, un pad du live, un fader, un bouton par son `aria-label`). Les gestes viennent d'une table par sorte, écrite d'après le code de chaque zone (`zones/grille/ecriture.svelte.ts`, `composants/manette.svelte.ts`, `zones/pistes/Zone.svelte`, `matrice/Scene.svelte`…).
- **Chaque geste écrit est vrai** : un essai joue chacun et vérifie ce qu'il fait. Les légendes déjà écrites et jamais montrées (`COMPOSER.gestes`, `COMPOSER.choisir`, `placeDit`, l'aide cachée de la grille) y trouvent leur place.
- Fichiers : `modes/aide/**`, `textes/simple-aide.ts`, `essais/app/simple-aide.test.ts`.
- Fini quand : chaque élément touchable de chaque zone, de chaque tiroir et de chaque feuille donne une ligne (un essai les parcourt tous, comme `compo-parcours-clavier`, et nomme ceux qui n'en ont pas) ; la ligne ne coûte rien quand la souris ne bouge pas, et ne fait pas bouger la cadence de la grille quand elle bouge ; elle ne déplace rien dans la barre ; tes essais à 0 échec (« La machine »).

### S217 · La reprise : à l'Atelier dès l'import : Opus 5.6, `high`, M
- Après : S200.
- Un morceau repris de la DS arrive **du côté de l'Atelier sur ses cinq pistes** (`piste.cote` à 1) : ses sons traduits, tels quels ou poussés comme le dit la feuille, ses huit macros posées d'office. Le `.sds` reste dans le morceau.
- **« DS original »**, dans le menu du morceau, seulement pour un morceau qui vient de la DS : tant qu'il est coché, la console joue ses cinq pistes à la place de l'Atelier, sans rien écrire au morceau ni à l'annulation. C'est le seul chemin vers la console hors Expert.
- Le coupe-continu suit (`src/modele/continu.ts`). Un morceau importé avant ce plan ne change pas : ses pistes restent où elles sont.
- Fichiers : `src/modele/importer.ts`, `src/modele/continu.ts`, `etat/import.svelte.ts`, `feuilles/importer/**`, `modes/Barre.svelte` (le menu du morceau : tu es la seule fiche de la vague à y toucher), `textes/simple-reprise.ts`, leurs essais.
- Fini quand : la démo de la DS importée sonne du côté de l'Atelier dès « lire », macros comprises, et son rendu est comparé à celui de la console (dis l'écart, piste par piste) ; « DS original » rend le son de la console tel qu'un import d'aujourd'hui le joue, puis le rend à l'Atelier sans une note pendue ; un `.atelier` d'avant s'ouvre et se réécrit sans changer d'un octet ; tes essais à 0 échec (« La machine »).

### Vague 2 · Ce qui attendait

### S220 · Le panneau du son, allégé : Sonnet 5.6, `high`, M
- Après : S211.
- De haut en bas : **‹ le nom du son ›** (le nom ouvre la feuille, ‹ et › passent au voisin de la famille) et ses deux mots ; **« Vary »** (une autre version, sur place) et **« Keep »** (dans tes sons) ; **les huit molettes**, sous les noms de `huit.ts` quand le son suit la règle, sous les siens sinon ; puis « Pattern » ou « Step », comme aujourd'hui. « Shape » reste en tête. Plus de « Changer » ni de dé.
- Le volet des macros (assigner, ajouter, vider) et le bouton qui paraît au survol d'une molette ne se montrent qu'en Expert. La bulle d'une molette dit toujours ce qu'elle mène.
- Le son d'à côté du MiniLab suit la même liste que ‹ › : vérifie-le, sans toucher aux rôles.
- Fichiers : `modes/zones/son/**`, `textes/simple-son.ts`, `essais/app/simple-son.test.ts`.
- Fini quand : aux trois largeurs du panneau (316, 348, 392), tout tient sans défiler, pas tenu compris ; avec le vrai moteur, « Vary » s'entend à chaque appui et s'annule, « Keep » range le son, ‹ › font le tour de la famille ; les repères du MiniLab tombent toujours sur les molettes ; tes essais à 0 échec (« La machine »).

### S221 · La feuille des sons : une seule, et le tri à l'oreille : Sonnet 5.6, `high`, M
- Après : S211.
- **Une seule feuille** (`'sons'`), « A sound for Bass » : la liste de `pourLaPiste`, la famille de la piste d'abord ; chercher ; les familles et les huit caractères en filtres ; un clic ou une flèche fait entendre dans la boucle, Entrée ou « Choose » charge, Échap rend le son d'avant. Plus de variations dans la feuille : c'est « Vary », dans le panneau.
- **Trier** : un bouton de la feuille. Chaque son joue dans la boucle ; → le garde et passe au suivant, ← le jette et passe au suivant, ↑ ↓ passent sans décider ; un compte (« 34 kept · 12 out · 162 to hear » : 208 lignes pour les 265 sons d'usine, un son et sa version poussée n'en font qu'une) ; « Show: all | kept ». On reprend où l'on s'était arrêté.
- **La grande feuille** (`'sons-complet'`) ne s'ouvre plus qu'en Expert, par « The map », dans la feuille. « New track » ouvre la seule feuille.
- Fichiers : `feuilles/sons/**`, `feuilles/sons-complet/**`, `feuilles/piste/Feuille.svelte`, `textes/simple-sons.ts`, `essais/app/simple-sons.test.ts`.
- Fini quand : hors Expert la feuille s'ouvre par ses trois entrées (le nom dans la grille, le nom dans le panneau, « New track ») et par aucune autre ; trier vingt sons au clavier, quitter, rouvrir : le tri est là et reprend au vingt et unième ; avec le vrai moteur, un son écouté puis refusé rend l'ancien au moteur (`compo-sons`) ; la feuille tient à 1180 × 760 ; tes essais à 0 échec (« La machine »).

### S222 · VST3 : la fenêtre du plugin : Opus 5.6, `xhigh`, L
- Après : S203.
- Un plugin se règle dans sa propre fenêtre, que le moteur ouvre lui-même (c'est son processus qui tient le plugin) : une fenêtre de macOS au nom du plugin et de la piste, qui s'ouvre et se ferme sur un message (22200 à 22299), se ferme avec l'emplacement, le morceau ou l'app, et retient sa place. Le fil principal du moteur ne fait tourner la boucle de Cocoa que lorsqu'une fenêtre le demande ; le fil du son n'attend jamais après elle.
- **Ce qu'on y tourne revient à l'app** : le moteur dit que l'état d'un plugin a changé (quelques fois par seconde au plus), l'app le relit et le garde au morceau. Sans cela, rien de ce qu'on règle dans la fenêtre ne s'enregistrerait.
- Le moteur reste sans icône dans le Dock et sans menu ; sa fenêtre passe devant celle de l'app quand on l'ouvre.
- Le plugin d'essai de S203 reçoit une vue (une case). **Aucun essai n'ouvre une fenêtre visible** : la vue s'attache à une fenêtre hors écran. Ce qui ne s'essaie pas ainsi (la vraie fenêtre, le premier plan) se dit dans ton message de fin.
- Fichiers : `moteur/src/plugins/` (la fenêtre, en Objective-C++), `moteur/src/principal.cpp`, `src/lien/moteur.cpp`, `moteur/CMakeLists.txt` (AppKit), `mac/contrats/` (à la fin), `moteur/essais/plugins/`, `essais/fuzz/messages.cpp` ; `app/outils/paquet.mjs` et `app/ressources/` seulement si la signature doit permettre de charger un plugin (dis pourquoi).
- Fini quand : ouvrir, fermer, rouvrir cent fois ne fuit ni ne bloque ; un réglage changé dans la vue d'essai arrive à l'app en moins d'une seconde et revient au rechargement ; retirer l'emplacement pendant que la fenêtre est ouverte ne plante pas ; aucun lot du son n'arrive en retard pendant qu'une fenêtre s'ouvre (mesuré) ; tes essais à 0 échec, tels quels puis une fois sous chaque sanitaire (« La machine »).

### S223 · VST3 dans l'app : poser un plugin, le garder dans le morceau : Opus 5.6, `high`, L
- Après : le premier commit de S203 (le contrat) pour commencer ; S203, S213 et S214 pour finir ; S222 pour la fenêtre.
- **Poser** : dans la liste des effets (`modes/tiroirs/mixage/Effets.svelte`), « Your plugins » en tête, par éditeur, avec la recherche. Un plugin posé est un emplacement comme un autre (couper, monter, descendre, retirer), avec « Open » pour sa fenêtre. Sur une piste, depuis « Essentials » ; sur un retour ou sur le général, en Expert.
- **Le garder** : le morceau garde l'identité du plugin (son identifiant, son nom, son éditeur) et son état ; le format prend une version de plus, et un essai relit l'ancienne. L'état rapporté par S222 entre dans l'annulation par gestes (une rafale de changements vaut une annulation). « Lire » et l'export donnent l'état au moteur avant de jouer.
- **Quand il manque** (un autre Mac, un plugin retiré) : l'emplacement dit « Missing: son nom », garde l'état sans y toucher et laisse passer le son. Rien ne se perd à l'enregistrement.
- **Settings › Plugins** : les dossiers lus, « Scan again », la liste, ce qui a refusé de se présenter.
- À savoir : un état peut peser ; dis la taille de ceux que tu vois et la borne que tu poses (un `.atelier` reçu de macOS est refusé au-delà de 8 Mo). Une macro ne mène pas un réglage de plugin dans ce plan.
- Fichiers : `app/src/modele/` (`projet.ts`, `lire.ts`, `ecrire.ts`, `compiler.ts`, `operations.ts`), `src/pont/`, `etat/` (ce que le moteur dit des plugins), `modes/tiroirs/mixage/Effets.svelte`, `modes/tiroirs/son/sculpter/pages/effets/` et la rangée d'effets d'« Essentials », `feuilles/reglages/` (une page), `feuilles/exporter/` si l'export le demande, `contrats/PROJET.md`, `textes/simple-plugins.ts`, `essais/app/simple-plugins.test.ts`.
- Fini quand, avec le vrai moteur et le plugin d'essai : le poser, l'entendre (son gain, mesuré), le couper, annuler, enregistrer, rouvrir : le même son ; exporter : il est dans le WAV ; le retirer du disque : « Missing », et le morceau se rouvre et se réenregistre sans perdre l'état ; un `.atelier` d'avant s'ouvre et se réécrit à l'identique ; tes essais à 0 échec (« La machine »).

### La fin

### S230 · La passe entière, les raccords, le paquet : Sonnet 5.6, `high`, M
- Après : tout.
- **La seule passe entière du plan** : `make -C mac essais`, une fois, sous le verrou, rien d'autre ne tournant sur la machine. Chaque échec corrigé à sa cause, un commit chacun, jamais un essai affaibli ; après une correction, seul l'essai corrigé se repasse. Ce qui est à une autre fiche lui est renvoyé par le pilote.
- **Les libellés anglais qui débordent** : ceux que S204 et S205 ont listés, regardés à l'écran aux six tailles, raccourcis s'il le faut.
- **Les raccords** que les fiches ont laissés dans leurs messages de fin (le pilote te les donne), un commit et un essai chacun.
- **Le dernier tour d'anglais** : un essai parcourt toute l'app (`partout`), Expert éteint puis allumé, et refuse une lettre accentuée ou un mot de gauche du glossaire dans ce qui se lit et dans les `aria-label`.
- **Le compte, hors Expert** : le nombre de commandes visibles de chaque zone, dans ton message de fin, à côté de celui du 25 décembre 2026 (la barre 10, le panneau du son 17, la bande 27, le mixage une soixantaine).
- Les modes d'emploi des essais (`essais/app/LISEZMOI.md`), et ce que le pilote doit reporter dans `mac/LISEZMOI.md`, `mac/CLAUDE.md` et `mac/TIERS.md`.
- Fini quand : `make -C mac essais` à 0 échec et sans avertissement. Pas de paquet : le pilote ne le construit que sur le mot de l'utilisateur, pour l'installer.

## À écouter, à faire à la main

Les sessions mesurent, elles n'entendent pas, ne branchent rien et n'ouvrent aucun de tes plugins.

- Après S202 : le WAV de `mac/build/ecoute/` : la même note à ×0,25, ×1 et ×4.
- Après S210 : les quatre styles, l'un après l'autre : aucun de leurs sons n'a été écouté à cette place. Quitter et relancer : le morceau revient-il ?
- Après S212, le MiniLab branché : dix sons de familles différentes, la même molette sous la main : fait-elle le même geste partout ? Les kits. La liste de ce que les sons ont perdu d'unique.
- Après S217 : reprendre un morceau de la DS, puis cocher « DS original » : l'écart s'entend-il ?
- Après S220 et S221 : « Vary » dix fois de suite sur une basse ; le tri des 265 sons, qui est une heure d'oreille.
- Après S222 et S223 : **tes plugins**. Soundtoys (leur licence iLok) et Arturia se présentent-ils dans la liste ? Leur fenêtre s'ouvre-t-elle, passe-t-elle devant ? Leur état revient-il à la réouverture, sort-il à l'export ? Un EchoBoy sur le retour de l'écho, en Expert.
- La ligne d'aide : aide-t-elle, ou gêne-t-elle ? Les mots anglais qui sonnent faux.
- Les deux contrôleurs : leurs rôles n'ont pas changé, aucun n'a été branché depuis ce plan.

## Tes décisions

Ce que ce plan décide sans que tu l'aies tranché ; il part de la colonne de droite. Un mot de toi change la fiche avant qu'elle parte.

| Quoi | En attendant ton mot |
|---|---|
| Les huit molettes d'un instrument | Cutoff, Reso, Drive, Noise, Vibrato, Decay, Width, Space. La page disait Brillance, Mordant, Grain, Souffle, Vibrato, Battement, Largeur, Espace : ce sont les mêmes, en anglais, la longueur à la place du battement |
| Les huit d'un kit | Tune, Tone, Drive, Noise, Snap, Decay, Width, Space : cinq places communes avec un instrument |
| Ce que les sons perdent | Lèvres, Dents, Rue, Décharge, la FM de « Métal » : ce que la règle ne reprend pas disparaît des molettes des sons d'usine ; S212 en donne la liste |
| Les quatre styles des départs | Tekno 170, Techno 132, House 124, Ambient 90 : tu devais me les nommer, ils attendent tes mots |
| « Empty » | Les cinq pistes d'aujourd'hui, chacune avec un vrai son |
| Jusqu'où va l'anglais | Tout ce qui se lit : l'écran, le menu, les dialogues, le registre, les familles, les caractères, les deux mots d'un son. Les noms des sons restent ; le code et ses modes d'emploi restent en français |
| Les mots | Song, Track, Shape, Vary, Keep, Capture, Store, Master : le glossaire |
| La longueur | « Decay » multiplie le déclin et la relâche du volume et du filtre, de ×0,25 à ×4 ; elle se verrouille par pas |
| Les effets hors Expert | Une rangée « Effects » dans « Essentials » : le mixage n'a plus ses chaînes, il fallait un endroit. Sur un retour ou le général : en Expert |
| VST3 seulement | Tes mots. Les mêmes plugins existent en Audio Unit, que macOS charge sans SDK tiers : si la licence du SDK ou un plugin résiste, S203 s'arrête et je te le demande |
| Un plugin tourne dans le moteur | Le seul moyen de le faire sonner sans retard de plus. S'il plante, le moteur tombe avec lui : S203 dit ce que l'app fait alors |
| La fenêtre d'un plugin | Une fenêtre de macOS à part, ouverte par le moteur |
| Le mot à l'écran | « Plugins », jamais « VST » : c'est une marque de Steinberg, qui demanderait son logo et une mention dans les crédits (relevé par S203) |
| Les réglages d'un plugin et les macros | Pas dans ce plan : une molette ne mène pas un plugin |
| Réassigner une macro | En Expert (tu l'avais demandé le 24 décembre 2026 : il reste, un cran plus loin) |
| « Expert » | Éteint au premier lancement ; gardé avec l'app, pas avec le morceau |
| « DS original » | Dans le menu du morceau, pour un morceau qui vient de la DS |
| Le tri des sons | À l'app, pas au morceau ; ‹ › ne passent que par les gardés dès qu'une famille en a un |
| Les planches | Elles ne jugent plus : l'écran d'après ce plan n'est plus le leur, et les refaire en anglais coûterait deux fiches |
| Les essais | Ta consigne du 25 décembre 2026 (« La machine ») : chaque fiche ne passe que ce qui touche ses fichiers, un essai lourd à la fois sur la machine ; à la fusion, les types et les essais unitaires de ce qui a changé ; tout, une fois, à la fin (S230) |
| Un morceau d'avant | Il garde ses macros, ses pistes du côté de la DS, ses retours vides : rien ne change sous lui |

## Lancer la suite

Le pilote de ce plan : la session qui l'a écrit, ou celle à qui tu dis « Lance la suite de `mac/PLAN-SIMPLE.md` ». Il suit « Lancer la suite » de `mac/PLAN.md` (plusieurs pilotes sur `atelier`, jamais `--force`), avec ceci en plus :

- **Huit sessions à la fois au plus, tous plans confondus** : un autre plan (le sampler) tourne sur la même machine. Une vague de plus de places qu'il n'en reste part dans l'ordre des cases.
- **Ce que l'app permet** (constaté le 25 décembre 2026) : cinq sessions lancées par un même pilote travaillent à la fois, la sixième part en carte, que l'utilisateur clique ; sur un tour que l'app ouvre (la fin d'une fiche), aucun lancement ne passe : le pilote prépare la suite en cartes, ou attend un mot. Une carte part de la branche de départ du pilote, pas d'`atelier` : sa consigne commence par s'y recaler.
- **Les premiers commits de S202 et de S203** (les contrats) se fusionnent dès qu'ils sont poussés : S212 et S223 les attendent.
- **À la fusion** : les fichiers touchés sont ceux de la fiche, les types (`npm run verifier`), les essais unitaires de ce qui a changé, sous le verrou comme tout le monde ; la passe entière est à S230. Les fiches parties ensemble ne se sont pas vues : leurs essais `simple-*` se passent ensemble, un fichier à la fois.
- **Les conflits attendus**, à garder des deux côtés : `contrats/messages.json`, `figes/` et `vecteurs/trames.json` (S203, S222, S223) ; `contrats/reglages/melange.json` (S201 et S202) ; `textes/menus.ts` (S200 et S205) ; `src/modele/sons.ts` (S205 et S211) ; `modes/LISEZMOI.md`.
- **Une seule installation**, après S230 et sur le mot de l'utilisateur, qu'il a donné d'avance le 25 décembre 2026 (« Et installe l'app dès que la passe est verte ») : `make -C mac paquet`, l'ancienne app à la corbeille, la nouvelle dans Applications.
- La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN-SIMPLE.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, « Les noms convenus », le glossaire, « Tes décisions », `modes/LISEZMOI.md`, le `LISEZMOI.md` de ses dossiers), ses fichiers, son « Fini quand », la règle de git, ce que doit dire son message de fin.

- [x] S115 fusionnée
- [x] S200 · [x] S201 (finie) · [x] S202 · [x] S203 · [x] S204 · [x] S205
- [x] S210 (finie) · [x] S211 (finie) · [x] S212 (finie) · [x] S213 (finie) · [x] S214 (finie) · [x] S215 (finie) · [x] S216 (finie) · [x] S217 (finie) (fusionnées avant la fin de leurs vérifications, le 25 décembre vers 14 h 30 : leurs corrections suivent)
- [x] S220 (finie) · [x] S221 (finie) · [x] S222 (finie) · [x] S223 (finie)
- [x] S230 (la passe entière verte, le 25 décembre 2026)
