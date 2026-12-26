# Plan : la batterie, repensée

La batterie de l'Atelier a un bon moteur et un écran qui ne le montre pas. Relevé le 26 décembre 2026 : un kit est une grille de pads comme une mélodie ; changer le son d'un seul fût demande d'ouvrir le son en grand, puis de choisir un modèle parmi huit ; les 49 réglages d'un fût s'étalent sur deux faces ; l'onde d'une frappe ne se voit nulle part ; les huit fûts bouclent ensemble, sur une seule longueur ; seule la caisse sait rouler en live ; aucun sample n'entre dans l'app. Ce plan en fait **l'endroit où l'on bat un rythme sans quitter l'écran** :

- **le fût qu'on touche est celui qu'on voit et celui qu'on règle** : huit lignes qui ne bougent jamais, sa frappe en grand dessous, ses réglages à droite ;
- **on dessine dans l'onde vraie** : la force, les roulements, la chance, l'avance, la note de chaque frappe se tirent à la souris, dans le son que joue le moteur ;
- **huit molettes par fût**, les mêmes que celles du kit, et la même molette ne règle qu'une frappe quand on en tient une ;
- **un son se cherche en glissant** : la carte des sons d'un fût, tout ce qu'il y a entre deux, et huit kits par huit fûts où l'on prend le kick de l'un et le charley de l'autre ;
- **le rythme se charge et s'allège d'un geste** : Energy et Fill changent ce qu'on entend, jamais ce qui est écrit ;
- **tes WAV** se posent sur une ligne ;
- **sur scène**, huit scènes par huit fûts, l'énergie, le fill et les roulements sous les doigts, à l'écran comme sur l'APC mini et le MiniLab.

Chaque fiche est une session Claude Code, comme dans les plans d'avant : son worktree part d'`atelier`, elle committe et pousse sa branche, le pilote vérifie, fusionne dans `atelier` et lance la suite. Les règles sont celles de `mac/CLAUDE.md`. Les fiches **S300 à S399** sont à ce plan.

**Les maquettes** : douze planches dans `mac/maquettes/batterie/` (une planche se nomme `batterie/Drums`), et la même batterie, jouable : `node outils/maquettes_batterie/construire.js` écrit `build/maquettes-batterie/index.html`, à ouvrir dans un navigateur. Leur morceau et leur mise en page à six tailles : `mac/maquettes/batterie/donnees.json`. Les lois de la maquette (la carte, les huit molettes, Energy, Fill) sont dans `outils/maquettes_batterie/` : une fiche les lit, aucune ne les modifie. Là où ce plan et une planche se contredisent, le plan a raison, et dit pourquoi.

## Ce que tu as demandé

« je veux que tu réinvente complètement la partie batterie rends ça puissant et facile à manier commence par des maquettes », puis, devant les maquettes, « Écris le plan » (le 26 décembre 2026). Tu n'as encore rien dit du détail : ce que les planches proposent est de moi, et « Tes décisions », à la fin, dit ce qui attend ton mot.

## Où on en est (26 décembre 2026)

- Fait : les maquettes, ce plan, et **le contrat entier** (les réglages, les gestes et les messages de toutes les fiches, posés d'un coup par le pilote). Le plan part de `df32f0b`.
- Le 26 décembre 2026 à 3 h 15, l'utilisateur : « Lance le dev complet , met le maximum de sessions et fais le mloins de tests possibles, avance en autonomie ». Le pilote committe, fusionne et lance toutes les vagues sans redemander ; les essais se réduisent à ce que dit « Le moins d'essais possible ».
- **Le 26 décembre 2026 vers 4 h** : S300 à S304, S310 à S313, S321, S323 et S324 sont dans `atelier`, avec l'essentiel de S330. Un kit s'ouvre sur ses huit lignes, regardé sur photos contre `Drums`, `DrumsHit`, `DrumsKits`, `DrumsMixer` et `DrumsLive`. Quatre essais de l'app (`futs-lignes`, `futs-panneau`, `futs-loupe`, `futs-mixage`) verts sur l'ensemble, devant le moteur de S301 et de S302. S300 est faite en Opus, pas en Fable. Les files ont été redistribuées en route : S323 à celle du modèle, S322 à celle du séquenceur, la première moitié de S340 à celle de l'écran.
- **Vers 4 h 10** : les seize premières fiches sont dans `atelier`, et S340 est en cours dans quatre sessions. Le pilote a fait le tour à l'œil, d'un morceau vide à un fill, à la vraie souris ; il en a tiré sept défauts, dont deux corrigés aussitôt (« Show 4 » sur un portable, une mesure seule sur un 27 pouces). Deux fiches ont été écrites deux fois, S322 et S323 : les messages du pilote arrivaient en retard, à la fin d'une étape. **Une fiche ne change de file que si sa session l'a confirmé.**
- **Fini à 4 h 45, le même jour** : les dix-sept fiches sont dans `atelier`.
- **Installée à 9 h 58**, sur le « Oui, installe-la » de l'utilisateur : l'app construite de `dae44552`, l'ancienne à la corbeille. Les 58 essais du paquet passent (deux dataient de la fenêtre des quatre lieux), et le parcours d'un kit aussi, sur l'app empaquetée. Trouvé en chemin : macOS ouvrait un morceau, au double-clic, avec une forme d'essai restée dans le dossier de construction d'une session ; les essais du paquet font maintenant oublier les leurs. La marche à suivre : `mac/app/ressources/LISEZMOI.md`, « L'installer sur ce Mac ». Pas lancée par une session.
- **La passe courte**, tout réuni : types, ESLint et Prettier sans un mot ; 2 069 essais sans fenêtre ; les 733 du moteur tel quel ; RealtimeSanitizer sur la batterie, le séquenceur, le live et le lien ; les douze `futs-*` de l'app, dont `futs-parcours`, le parcours entier d'un kit à la vraie souris ; `compo-parcours-entier`, `compo-grille`, `compo-duo`, `compo-live`, les contrôleurs et une vingtaine d'autres d'avant qui touchaient un kit. 0 échec. La CI passe le reste à chaque poussée d'`atelier`.
- **Ce que seules les mesures ont montré, et qui est corrigé** : Glue faisait perdre 5 LU au kit ; Ducks bass ne laissait pas la basse revenir avant le kick suivant ; glisser sur la carte faisait sauter le niveau de 10 à 15 dB ; une intro sans fût lourd se taisait quand on baissait Energy ; le séquenceur oubliait des verrous au-delà de 512 ; une pompe servait à deux kits.
- **Pas essayé** : l'écoute, tout entière ; un vrai contrôleur (la bande du MiniLab garde-t-elle sa valeur quand le doigt la quitte ? les teintes des pads se distinguent-elles ?) ; un vrai glissé depuis le Finder et la vraie boîte de macOS ; AddressSanitizer et le fuzz sur ce que ce plan ajoute ; les cartes son à 44,1 et 96 kHz ; les images sautées à l'écran (le calcul d'une image, lui, est mesuré : `zones/futs/LISEZMOI.md`) ; un second kit ailleurs qu'à la sixième piste.
- **Vers 7 h, ce que la CI de GitHub a dit de `e268c2e8`** : le moteur est vert (tel quel, RealtimeSanitizer, AddressSanitizer et UBSan) ; l'app a 40 échecs sur 814 essais, que la passe courte n'avait pas passés. 37 étaient des essais d'avant, qui cherchaient encore une grille, un nom, un tiroir ou une ligne d'aide là où il y a maintenant ceux d'un kit. Deux sont plus vieux que ce plan : `compo-grossir` (l'écran de la CI est plus petit que la fenêtre) et `grille-sculpter-source` (depuis S212, la quatrième molette d'un son souffle du bruit, que l'essai oubliait). Un seul montrait un défaut de l'écran, à 1180 × 760 : au mixage des fûts, le nom d'un fût passait sous son fader et Reverb sortait de sa tranche. La photo en a montré un autre, à la même taille : Shape débordait sur les motifs. Tout est corrigé, et les 40 repassés un à un sur ce Mac.
- **Vers 8 h 20, ce qu'elle a dit de `0cf6f344`** : le moteur vert, sanitaires compris ; l'app, 813 essais sur 815. Les deux derniers étaient déjà rouges à `82ebe923`, avant ce plan, et ne montraient aucun défaut de l'app. `compo-sons` comparait le son choisi à un relevé pris pendant qu'un son en remplaçait un autre. Le calcul d'une image, dans la grille, se mesurait au hasard d'un cœur rapide ou d'un cœur économe, et s'arrêtait avant que ses bornes en millisecondes tiennent. Les deux sont corrigés sans toucher à une borne, et passés trois fois. Mesuré au passage, à tour de rôle avec `df32f0b` : ce plan n'a rien alourdi dans la grille d'une mélodie.
- **À 10 h 55, ce qu'elle a dit de `dae44552`**, le code de l'app installée : l'app entière verte, 815 essais sur 815, et le moteur vert sous AddressSanitizer et UBSan. **Vers 13 h 30, de `6ed9987e`**, où seuls des essais avaient changé : le moteur vert tel quel, sous RealtimeSanitizer, AddressSanitizer et UBSan ; l'app, 814 sur 815. Le dernier se jouait à quelques millisecondes : `compo-manettes-pages` lisait une seule fois les lumières de l'APC, juste après un pad lâché, parfois avant qu'elles n'y arrivent, puis attendait un dessin qui ne reviendrait plus. L'appareil et son dessin se relisent maintenant ensemble. Vérifié devant un appareil retardé exprès de 150 ms : l'ancien essai tombe trois fois sur trois, le nouveau passe trois fois sur trois ; un dessin faux échoue toujours.
- **Des visées manquées** : Noise à fond change le niveau de −7,4 à +6,8 LU sur deux fûts des 64 (6 visés) ; Noise tout à gauche tait un fût qui n'est que du bruit ; en glissant sur la carte, le pire saut est de 2,7 dB, là où un son est au bout de son volume.
- Vérifié dans la maquette : le kick de trois kits, refait en JavaScript, contre celui du vrai moteur (corrélation de 0,95 à 1,00). Les sept autres fûts ne sont pas comparés, et **personne n'a écouté**.
- Vérifié dans le code, pour ce plan : les fichiers, les réglages et les messages que nomment les fiches existent à `df32f0b`, et les numéros qu'elles prennent sont libres. Ce que coûtera chaque fiche ne l'est pas : le « Fini quand » donne des visées, et une visée manquée se dit.

## Ce qui reste, ce qui change, ce qui s'ajoute

- **Reste tel quel** : une piste qui n'est pas un kit (sa grille, son panneau, son Live), les gestes d'écriture des pas (`ecriture`), les huit macros d'un kit et leur règle, les huit kits et les 64 modèles, les douze gestes du live. Un morceau d'avant s'ouvre, se réécrit et sonne comme avant : tout réglage neuf est neutre par défaut.
- **Change** : l'écran d'un kit en Compo (le centre et le panneau de droite), « Shape » pour un kit, le mixage et le Live quand on y ouvre la batterie, le rôle des deux contrôleurs quand la piste choisie est un kit.
- **Se retire** : la grille de pads d'un kit (S340, quand la nouvelle a pris tous ses essais). La page « Drum » et ses 49 réglages restent, en Expert.
- **S'ajoute au moteur** : une longueur par fût, Energy, Fill, le roulement de n'importe quel fût (S301) ; les huit molettes d'un fût et Rumble (S302) ; l'onde d'un fût, à la demande (S303) ; lire un sample (S305).

## Les vagues

Chaque vague laisse une app qui marche : tant que les lignes de S310 manquent, un kit garde la grille d'aujourd'hui. Une installation est prévue à la fin ; tu peux en demander une après la vague 1 ou la vague 2.

| Vague | Fiches | Part quand | Ce que tu y gagnes |
|---|---|---|---|
| **0 · Les socles** | S300 à S304 | Ton mot | Rien à l'écran ; des WAV à écouter : les huit molettes, Rumble, Energy, les fills |
| **1 · Le nouvel écran** | S310 à S313, et S305 | La vague 0 fusionnée (S305 : S302) | Les huit lignes, la loupe, le panneau, la carte, les kits en huit par huit. S'arrêter là (neuf fiches, S305 à part) donne déjà un écran entier |
| **2 · Aller plus loin** | S320 à S324 | S310, S311 et S312 (S322 : S305 aussi) | Shape, Energy et Fill, tes WAV, le Live et le mixage des fûts |
| **3 · Les mains** | S330 | La vague 2 | L'APC mini et le MiniLab dans le kit |
| **La fin** | S340 | Tout | La seule passe, courte ; puis le paquet et l'installation, sur ton mot |

## Les files

L'app laisse cinq sessions d'un pilote travailler à la fois. Les fiches vont donc par files : une session en fait plusieurs, à la suite, sans attendre qu'on le lui dise.

| File | Ses fiches, dans l'ordre |
|---|---|
| **Le séquenceur** | S301, S321, S323 |
| **Le son** | S302, S305, S322 |
| **L'onde** | S303, S311, S320 |
| **Le modèle** | S304, S312, S313 |
| **L'écran** | S300, S310, S324 |
| **Les mains** | S330 (une sixième session si l'app l'accepte, sinon la première file qui finit) |
| **La fin** | S340, quand tout est fusionné |

- **Une fiche finie se committe et se pousse aussitôt**, puis la suivante commence, sur la même branche. Dis au pilote d'un message (`SendMessage`) laquelle est poussée : il fusionne dans `atelier` au fil de l'eau.
- **Ce dont tu dépends** : `git merge atelier` au début de chaque fiche, et chaque fois que tu en as besoin. S'il n'y est pas encore, prends-le dans la branche de sa file (toutes les branches du dépôt se voient d'un worktree à l'autre : `git branch --list 'claude/futs-*'`) ; s'il n'y est pas non plus, code contre les noms convenus et reviens-y.
- **Tu n'attends personne** : une pièce qui manque se remplace par un bouchon de trois lignes, que tu ôtes quand elle arrive.

## Le moins d'essais possible

Consigne de l'utilisateur, le 26 décembre 2026. Pour ce plan, elle passe avant « La machine », avant les « Fini quand » et avant les habitudes de `mac/CLAUDE.md` :

- **Une loi** (le moteur, le modèle) : ses essais à elle, une fois, avant de pousser. Avec eux, pour le moteur, un seul essai de plus : au repos, les mêmes octets qu'avant.
- **Un écran** : les types une fois à la fin de la fiche (`npm run verifier`), et **un seul essai de l'app, court**, qui fait le geste principal devant le vrai moteur. Une photo à 1440 × 900, une à 2560 × 1440, regardées.
- **Rien d'autre** : ni essais d'avant, ni sanitaires, ni bancs, ni mesures de cadence, ni les six tailles, ni la passe entière. Un « Fini quand » qui en demande plus dit ce qu'il faut viser en écrivant, pas ce qu'il faut essayer.
- **Un essai d'avant que ta fiche casse** ne se répare pas : son nom et la raison, dans ton message ; S340 les prend tous.
- **Ce qui n'a pas été essayé se dit**, en une ligne par fiche. C'est le prix, et il doit se voir.

## La machine

Ta consigne du 25 décembre 2026, telle qu'elle est dans `mac/CLAUDE.md` (« La machine »), passe avant le « Fini quand » de chaque fiche. En bref : une fiche n'essaie que ce qui touche ses fichiers ; deux fils au plus ; un essai qui ouvre l'app ou la galerie par l'un des trois verrous `takotakt-atelier-N.verrou` ; une compilation du moteur par `takotakt-essais.verrou`, une à la fois ; les types et les essais sans fenêtre partent directement ; la passe entière une fois, à la fin ; pas de paquet sans ta demande ; un texte ou un style ne se teste pas.

Trois files compilent le moteur, et attendent leur tour : S303 commence donc par l'app (le faux moteur, le cache des ondes) pendant que S301 et S302 compilent.

## Le bon modèle, le bon effort

Le barème de `mac/PLAN.md`, tel quel :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | S300 |
| Le moteur et le format, là où un cas oublié s'entend ou perd un morceau | Opus 5.6 | `xhigh` | S301, S302, S305 |
| Ce qu'il faut inventer : des gestes neufs, des lois neuves | Opus 5.6 | `high` | S303, S304, S310, S311, S312, S320, S322, S323, S330 |
| Suivre ce plan avec une logique qui existe déjà | Sonnet 5.6 | `high` | S313, S321, S324, S340 |

17 fiches : une en Fable, douze en Opus, quatre en Sonnet. Jamais `max` ; une fiche qui échoue repart un cran au-dessus.

## Les noms convenus

Sauf mention, un chemin part de `mac/app/src/interface/`. S300 pose les premiers ; `modes/LISEZMOI.md` fera foi.

- **Un kit** se demande par `aUnKit(p, tranche)`, jamais par `tranche === BATTERIE`. Tout ce plan vaut pour toute piste qui est un kit. Seuls restent à la batterie de la tranche 4 : les fûts d'une scène, l'énergie d'une scène, le Fill et l'Energy qu'on tient en live (comme `scene.fut1` et le Roulement aujourd'hui).
- **Les zones** : `modes/zones/futs/` (le centre) et `modes/zones/fut/` (le panneau) prennent la place de `grille` et de `son` quand la piste choisie est un kit ; `modes/zones/scenes-futs/` et `modes/zones/live-futs/` celle de `scenes` et de `live`. Le centre est fait de pièces qui se posent seules : `zones/futs/<pièce>/Piece.svelte`, où la pièce est `tete`, `lignes`, `loupe`, `pied`, `kits` ou `forme`.
- **L'état** (S300) : `etat/futs.svelte.ts`, `futs`. `futs.choisi` (0 à 7, gardé avec le projet), `futs.toucher(f, { entendre })`, `futs.vue` (`'lignes'`, `'kits'`, `'forme'`), `futs.voie` (`'force'`, `'coups'`, `'chance'`, `'avance'`, `'note'`), `futs.onglet` (`'fut'`, `'kit'`), `futs.epingles`, `futs.scenes` et `futs.panneau` (le Live montre les fûts à gauche, à droite). La frappe tenue reste `lieux.pasTenu`, les frappes choisies `ecriture.choisis`.
- **Les huit d'un fût** (S302) : le module `fut_huit` (code 61) : `accord`, `couleur`, `saturation`, `bruit`, `claque`, `declin`, `largeur`, `espace`, que l'écran nomme Tune, Tone, Drive, Noise, Snap, Decay, Width, Space (`HUIT_D_UN_KIT`, dans cet ordre). **Des écarts autour du son, pas des valeurs** : au repos, rien ne change.
- **Le séquenceur** (S301) : `fut_jeu.longueur` (0 : celle du motif), `motif.energie`, `motif.relance`, `scene.energie`, les gestes 12 `relance` et 13 `energie`, le message `fut_rouler`.
- **Les messages** : `fut_rouler` (30100), `fut_onde_lire` (30300) et `fut_onde` (30310), `fut_echantillon` (30500) ; l'erreur 9, `echantillon`. Leurs champs, et ce que veut dire chacun : `contrats/messages.json`.
- **Rumble** (S302) : le module `grondement` (code 13, portée `piste`). **Un sample** (S305) : le module `fut_echantillon` (code 62) et le message `fut_echantillon`.
- **L'onde** (S303) : `etat/ondes.svelte.ts`, `ondes.de(fut, reglages, { force, couche, colonnes, ms })` : ses colonnes, sa durée, sa crête, son énergie ; `null` tant qu'elle n'est pas arrivée. Aucune fiche ne redessine une onde d'après des lois recopiées.
- **Le modèle** (S301, S302, S304) : `src/modele/futs/`, du TypeScript pur, tout s'importe de `modele/index`.
- **Les textes** : `textes/futs-<fiche>.ts`, en anglais, avec leur export `AIDE` (`data-aide="futs-…"`). **Les essais** : `essais/app/futs-<nom>.test.ts`, `essais/unitaires/futs-<nom>.test.ts`. Un élément se trouve par sa constante de texte ou par `data-…`.
- **Les planches ne jugent pas** : un `vue.ts` relève l'écart contre `batterie/…` sans échouer. L'écran se photographie aux six tailles et se regarde.
- **Les codes des messages** : cent fois le numéro de la fiche (S301 : 30100 à 30199 ; S303 : 30300 à 30399 ; S305 : 30500 à 30599).
- **Le contrat est déjà dans `atelier`**, en entier, posé par le pilote : le moteur et l'app l'ignorent tant que ta fiche ne le lui apprend pas. S'il y manque quelque chose, ajoute-le à la fin et dis-le.

**Les mots de l'écran**, en plus du glossaire de `mac/PLAN-SIMPLE.md` : Rolls (les coups d'une frappe ; « Repeat » reste aux notes), Timing (son avance ou son retard), Loops (la longueur d'un fût), Energy, as written, Write it, Fill, Rumble, Ducks bass, Choked by, Glue, This hit, Stay when the kit changes, Back to the beat, your mix, your sample.

## Les fiches

### Vague 0 · Les socles

### S300 · Le socle de l'écran : Fable 5.2, `high`, M
- Après : rien. **Pousse d'abord l'état et les places** (`futs`, les zones, `taille().futs`), avant tes essais : quatre files les attendent.
- **Quand la piste choisie est un kit**, la fenêtre pose `futs` et `fut` à la place de `grille` et de `son` : `ZONES_DU_MODE` (`etat/modes.svelte.ts`), `ZONES` (`modes/taille.ts`), les noms des zones (`textes/modes.ts`). En Live, `scenes-futs` et `live-futs` d'après `futs.scenes` et `futs.panneau`. **Tant qu'une zone neuve manque** (pas de `lignes/Piece.svelte`, pas de `fut/Zone.svelte`…), celle d'aujourd'hui reste : `atelier` marche après chaque fusion.
- **La mise en page** : `disposer()` d'`outils/maquettes_batterie/ecrans.js`, recopiée dans `modes/taille.ts` (`taille().futs`), un seul calcul pour toutes les pièces, jugée contre `tailles` de `donnees.json` : la colonne des fûts, les pas, les niveaux, la loupe, le pied, et la forme où les lignes se tassent (`futs.vue === 'forme'`). Un pad de 32 suffit dans un kit (34 ailleurs) : à 1920 × 1080 les deux mesures d'aujourd'hui restent.
- **L'état `futs`** (« Les noms convenus »). `futs.choisi` est la garde qui existe (`ecrans/batterie/choix.ts`), pour que la page « Drum » suive. Toute frappe jouée à la main choisit son fût : une ligne, une touche du Mac, un pad de l'APC, une touche du MiniLab (`note_jouee` le dit) ; jamais une frappe du séquenceur.
- **Une teinte par fût**, celles des planches : grave (Kick, Tom), médium (Snare, Clap, Perc), aigu (Hat, Open, Ride), dans `teintes.css`, sous un nom.
- **Les pièces d'avant qui nomment la grille** apprennent la nouvelle zone : `Fenetre.svelte` (dupliquer), `grille/Surface.svelte`, `son/ToutRegler.svelte`, `aide/sortes.ts`.
- **La galerie et les essais** : `galerie/futs/morceau.ts`, le morceau des planches fait de `donnees.json` ; `ouvrirFuts(nom, taille)` (`essais/app/futs.ts`) ; une vue contre `batterie/…` ; les textes `futs-*.ts` sous les règles de `simple-*.ts` (l'anglais, la ligne d'aide). Le mode d'emploi, dans `modes/LISEZMOI.md` : poser une pièce d'un kit.
- Tu es propriétaire des fichiers communs de l'app pour ce plan (`package.json`, `tsconfig.json`, `eslint.config.js`).
- Fichiers : ceux nommés ci-dessus, `etat/futs.svelte.ts`, `modes/trouver.ts`, `modes/zones/futs/Zone.svelte`, `textes/futs.ts`, `essais/unitaires/futs-socle.test.ts`, `essais/app/futs-socle.test.ts`.
- Fini quand : choisir un kit, puis une mélodie, échange les zones sans perdre le focus ni un geste en cours, avec des pièces d'essai puis sans elles ; `futs.choisi` suit une ligne, une touche et un pad, et revient avec le projet ; la mise en page tombe sur `donnees.json` aux six tailles ; `compo-socle` passe ; tes essais à 0 échec (« La machine »).

### S301 · Le séquenceur : une longueur par fût, Energy, Fill, rouler n'importe quel fût : Opus 5.6, `xhigh`, L
- Après : rien, le contrat est là.
- **Une longueur par fût** : `fut_jeu.longueur` (n 2, de 0 à 64, 0 par défaut : celle du motif). Un fût de 12 pas tourne contre un kick de 64. Tout passe par `Sequenceur::pas_de` : rien d'autre ne doit lire `motifs[…].longueur` pour un fût.
- **Energy**, de −50 à +50, 0 : comme c'est écrit. Trois s'additionnent, bornés ensemble : la piste (`motif.energie`, n 10), la scène (`scene.energie`, n 17, pour la batterie de la tranche 4), la main (le geste 13 du live, `energie`, de −1 à 1 : le seul geste qui descende sous 0, là où `Moteur::doser` et l'app bornent aujourd'hui toute dose de 0 à 1 ; son repos reste 0). En dessous de 0, les frappes les moins lourdes se taisent ; au-dessus viennent des fantômes et des roulements. La loi est celle de la maquette (`jouer` de `musique.js` : le poids d'un fût, sa place dans la mesure, sa force ; les tables des fantômes et des roulements), à trois précisions près : les places se comptent dans la mesure, pas en pas (un motif à 1/32 ou en triolets n'a que celles qui tombent sur un pas) ; le poids d'une frappe se compare à celles des fûts que la scène fait jouer, et une coupure à la main ne change rien aux autres ; un fût sans aucune frappe écrite ne joue rien de plus.
- **Fill** : tenu (le geste 12, `relance`), il part au pas suivant et redit sa demi-mesure, calée sur le temps, jusqu'à ce qu'on lâche ; seul (`motif.relance`, n 11 : Off, 4, 8, 16), il prend la fin de chaque quatrième, huitième ou seizième mesure, comptées depuis le début de la scène. **Quatre fills écrits**, à tour de rôle, sans hasard : celui de la maquette, et trois tirés de `RELANCES` (`modes/zones/grille/lois/idees.ts`). Rien ne se compose ici.
- **Rouler un fût** : `fut_rouler` (30100 : la tranche, le fût, le pas, la force). 1/16, 1/24, 1/32, 1/64 ; 0 : lâché. Sur la grille du morceau, avec le swing de la piste ; son motif se tait le temps du roulement ; plusieurs à la fois ; il s'entend même coupé, comme le Roulement. À l'arrêt, une seule frappe. Le Roulement d'aujourd'hui ne change pas, et Break l'emporte toujours.
- **Rien de tout cela n'est écrit au motif**, et l'export prend la piste et la scène, pas la main.
- **La loi existe deux fois**, en C++ et en TypeScript (`src/modele/futs/jeu.ts`), pour que l'écran montre ce qu'on entendra : `jeuDuKit(p, tranche, { scene, main, fill })` rend, fût par fût et pas par pas, ce qui joue et d'où ça vient (écrit, ajouté, retiré, fill). Les deux lisent les mêmes vecteurs, `contrats/vecteurs/futs/jeu.json`.
- **Dans l'app, sans écran** : `live.energie`, `live.relancer(oui)`, `live.rouler(tranche, fut, pas)` (`etat/live.svelte.ts`), rendus au repos comme les autres gestes quand la page tombe ou qu'un contrôleur se débranche.
- `frappe.roulement` et `frappe.decalage` prennent leur nom d'écran, « Rolls » et « Timing » (le nom seulement).
- Fichiers : `contrats/reglages/pas.json`, `morceau.json`, `contrats/adresses.json`, `messages.json`, `figes/`, `vecteurs/` ; `moteur/src/sequence/`, `src/live/jeu.h`, `src/live/LISEZMOI.md`, `src/lien/moteur.cpp`, `essais/sequence/`, `essais/live/`, `essais/fuzz/messages.cpp` ; `src/modele/futs/jeu.ts`, `etat/live.svelte.ts`, `src/principal/rechargement.ts` (un fût qui roule quand la page tombe), leurs essais.
- Fini quand : sans aucun de ces réglages, les mêmes événements qu'avant, à l'échantillon (l'équivalence avec la DS et le déroulé, sans y toucher un mot) ; un fût de 12 contre 64 tombe juste au bout d'une heure de morceau ; les vecteurs donnent la même chose des deux côtés, à chaque énergie de −50 à +50 ; tourner Energy d'un bout à l'autre en jouant ne laisse aucune note tenue et ne coûte rien de mesurable au repos ; un fill tenu à cheval sur une barre, sur un changement de scène et sur la fin du déroulé finit là où on le lâche ; un roulement à 1/64 reste calé à l'échantillon à 87, 124 et 174 BPM ; quatre WAV dans `build/ecoute/futs/` (Energy de −50 à +50, les quatre fills, un roulement, un kick de 64 contre une perc de 12) ; RealtimeSanitizer muet ; tes essais à 0 échec (« La machine »).

### S302 · Le moteur : les huit molettes d'un fût, et Rumble : Opus 5.6, `xhigh`, L
- Après : rien, le contrat est là.
- **Les huit** : le module `fut_huit` (code 61, portée `fut`), tout se module et se verrouille. Elles s'appliquent là où les réglages d'un fût arrivent à ses frappes (`Batterie::vue_du_fut`), et dans `rendre_seul` : un verrou de frappe suit ainsi le son quand il change, au lieu de garder les valeurs d'un ancien. La loi, celle de la maquette (`reglagesDe` de `musique.js`) :

| Molette | Réglage | Au repos | Ce qu'elle fait |
|---|---|---|---|
| Tune | `accord`, ±24 st | 0 | l'accord du corps et du métal ; la claque, de moitié ; un fût sans corps, la coupure de son bruit |
| Tone | `couleur`, ±100 | 0 | la coupure du bruit, la hauteur de la claque, les aigus, et un peu les graves à l'envers |
| Drive | `saturation`, ±100 | 0 | s'ajoute à `fut_couleur.saturation` |
| Noise | `bruit`, ±100 | 0 | s'ajoute au niveau du bruit |
| Snap | `claque`, ±100 | 0 | s'ajoute au niveau de la claque |
| Decay | `declin`, ×0,25 à ×4 | ×1 | multiplie les déclins du corps et du bruit ; la claque, de la racine |
| Width | `largeur`, ±100 | 0 | s'ajoute à `fut_bruit.stereo` |
| Space | `espace`, ±100 | 0 | s'ajoute à l'envoi vers la réverbe |

- Chaque somme reste dans les bornes du réglage qu'elle mène. Une couche éteinte compte pour un niveau de 0 : la monter l'allume. Un son de la DS joué tel quel les ignore : l'app le passe en couches au premier tour (`passerEnCouches`). Un fût sans bruit n'a pas de côté : Width n'y fait rien, l'app le dira.
- **Rumble** : le module `grondement` (code 13, portée `piste` ; il attend, sur un instrument) : `quantite` (0 par défaut), `coupure`, `duree`, `creux`. La queue du Kick dans une grande salle, gardée dans le grave, salie, qui s'efface sous chaque kick et revient (`son.js` de la maquette). Un par kit, dans l'instrument, avant les effets de la piste. À 0, rien n'est alloué ni calculé.
- **La même loi des huit en TypeScript** (`src/modele/futs/huit.ts`), pour écrire à l'écran la valeur qui en résulte (« 330 ms », « A1 ») ; les mêmes vecteurs des deux côtés, `contrats/vecteurs/futs/huit.json`.
- Fichiers : `contrats/reglages/futs-huit.json` et `grondement.json` (deux fichiers neufs), `figes/`, `vecteurs/` ; `moteur/src/batterie/`, `essais/batterie/`, `essais/fuzz/` s'il le faut ; `src/modele/futs/huit.ts`, `essais/unitaires/futs-huit.test.ts`.
- Fini quand : au repos, un kit rend les mêmes octets qu'avant, les huit kits et les kits de la DS compris ; chaque molette, d'un bout à l'autre de sa course, change la mesure que dit son nom sur les 64 fûts des kits (la liste de ceux où elle ne peut rien, Width surtout) et de 6 LU au plus, sinon une compensation est écrite dans la loi (Decay à part : allonger un son le rend plus fort, c'est son métier) ; tournée pendant une queue, elle ne claque pas ; verrouillée sur une frappe, la suivante n'en garde rien ; Rumble mesuré : ce qui reste au-dessus de 150 Hz, de combien il s'efface sous le kick, 1,5 % d'un cœur au plus ; RealtimeSanitizer muet ; des WAV dans `build/ecoute/futs/` (chaque molette sur trois fûts, Rumble à 20, 50 et 80 % sur les kicks de Béton et de Forge) ; tes essais à 0 échec (« La machine »).

### S303 · L'onde vraie d'un fût : Opus 5.6, `high`, M
- Après : rien, le contrat est là. Commence par l'app.
- Aujourd'hui aucun message ne porte l'onde d'un fût : l'écran refait les lois du moteur pour l'œil (`ecrans/batterie/dessins.ts`), sans ses filtres. Le moteur sait pourtant rendre un fût seul (`rendre_seul`, `src/batterie/modeles.cpp`).
- **Deux messages** : `fut_onde_lire` (30300 : un jeton, une clé, le fût, la force, la couche, les millisecondes, les colonnes, les réglages) et `fut_onde` (30310 : le jeton, la durée, la crête, l'énergie, la hauteur, le bas et le haut de chaque colonne en octets). Elle ne lit rien du morceau qui joue : on peut lui demander un son qu'on n'a pas encore pris.
- **Calculée dans un fil à elle**, à basse priorité, ni dans celui du son ni dans celui des ordres : un pad tapé pendant qu'on ouvre les kits n'attend pas. Une demande d'une même clé remplace celle qui attend : un glissé n'en laisse pas soixante derrière lui.
- **Une couche seule** (le corps, la claque, le bruit), pour Shape.
- **Dans l'app** : `ondes` (« Les noms convenus ») : ce qui est demandé deux fois n'est calculé qu'une ; ce qu'on ne regarde plus s'oublie ; un moteur neuf refait ce qui est à l'écran. Le faux moteur de la galerie et celui des essais répondent aussi, d'après `dessins.ts`.
- Fichiers : `contrats/messages.json`, `figes/`, `vecteurs/trames.json` ; `moteur/src/batterie/ondes.*`, `src/lien/moteur.cpp`, `essais/batterie/`, `essais/lien/`, `essais/fuzz/messages.cpp` ; `etat/ondes.svelte.ts`, `etat/faux.ts`, `essais/app/faux-moteur.ts`, `src/pont/`, `src/principal/telemetrie.ts` s'il le faut.
- Fini quand : l'onde reçue est celle du son que rend le moteur, colonne par colonne, sur les 64 fûts des kits et un fût de la DS ; pendant un glissé, une onde revient en deux images au plus (l'app regroupe ses envois par 17 ms : presse celui-là s'il le faut) ; les 64 formes des kits, en moins de 300 ms de calcul ; mille demandes de suite, morceau lancé, à la priorité d'une vraie carte : aucun lot du son en retard, aucun ping manqué ; un essai rejoue la recette d'un glissé et compte ce qui a été calculé pour rien ; tes essais à 0 échec (« La machine »).

### S304 · Les fûts dans le modèle : la carte, le mélange, prendre, varier, épingler : Opus 5.6, `high`, L
- Après : rien, le contrat est là. Du TypeScript sans écran, et un outil du moteur.
- **Les 128 sons d'usine** : seize par fût, les huit kits et les huit modèles. `atelier-moteur --mesurer-futs` les rend et écrit `mac/sons/futs.json` : la durée, la brillance, l'énergie, la hauteur, et la place sur la carte (court à gauche, long à droite, sombre en bas, brillant en haut ; la loi : `sons.js` de la maquette, voisins écartés compris). Un essai réclame qu'on le refasse quand un kit, un modèle ou le moteur change.
- **Entre les sons** : `autourDe(fut, x, y)` (les trois plus proches, chacun pour sa part ; passer d'un voisin à l'autre ne saute jamais) et `melerLesFuts(parts)`, sur la loi qui existe : `futMele` de `modele/croiser.ts`, que tu partages sans changer un croisement d'aujourd'hui d'un bit. Le modèle dit l'énergie visée, la moyenne pesée des voisins ; S312 la compare à celle que rend l'onde (S303) et pose le volume.
- **Prendre** : `prendreUnFut(p, tranche, f, son)` remplace le son d'un fût et lui seul ; son muet, sa note, son groupe, sa longueur, son pano et ses envois restent (comme `reglagesDuModele`), et ses huit molettes reviennent au repos. `prendreUnKit(p, tranche, kit, epingles)` : `chargerSon`, les fûts épinglés gardés, et la colle aussi, que les effets du nouveau kit effaceraient. **Le nom et la place d'un fût** (« Sheet », « from Béton », « your mix ») se rangent avec lui dans le fichier, sous une clé de plus que le moteur ne reçoit pas ; un morceau d'avant n'en a pas, le nom se retrouve alors d'après ses réglages, sinon celui de son modèle.
- **Varier un fût** : `varierUnFut(reglages, graine)`, dans `BORNES_DES_FUTS` de `modele/varier.ts` ; chaque appui part du son d'origine, comme `sonotheque.varier()`. **Garder un fût** : « My drums », dans le stockage de l'app, à côté de « Mes sons », et sur la carte.
- **Trois petites lois** : `etoufferPar` (« Choked by » : les deux fûts partagent un groupe, le premier libre) ; `pousserLaBasse` (« Ducks bass » : une Pompe au bout de la chaîne de la piste Basse, sa source le Kick, dosée ; à 0, retirée) ; `coller` (« Glue » : un Compresseur au bout de la chaîne du kit, d'une seule quantité). Une Pompe ou un Compresseur que l'utilisateur a posés lui-même ne se touchent pas : dis à quoi tu reconnais les tiens (une clé de plus sur l'effet).
- **Un niveau de fût en dB** : `niveauDuFut` et son inverse, d'après `fut_couleur.volume` (qui va au carré), ou `fut.ds_volume` pour un son de la DS tel quel. 100 % vaut 0 dB : un fût ne monte pas plus haut.
- **La longueur d'un fût, partout où une frappe se lit** : `Partition` (`ecrans/pas/partition.ts`), la miniature (`ecrans/morceau/boucle.ts`), la grille et ses gestes (`modes/zones/grille/lois/`, `grille.ts`, `gestes.ts`), une prise (`etat/capture.ts`), « Tout régler » (`frappes.svelte.ts`), ce qu'on exporte (`feuilles/exporter/plan.ts`), les pads de l'APC (`etat/manettes/grille-de-compo.ts`).
- Fichiers : ceux nommés, `src/modele/futs/`, `src/modele/lire.ts` et `ecrire.ts` (la clé de plus), `contrats/PROJET.md`, `moteur/src/outils/` (l'outil), `mac/sons/futs.json` et son mode d'emploi, `ecrans/batterie/miens.ts`, leurs essais.
- Fini quand : chaque fonction a son essai, et chacune s'annule d'un coup, à l'octet près ; un croisement d'avant rend les mêmes réglages ; glisser sur la carte d'un bout à l'autre ne fait jamais sauter un réglage continu ; un kit pris avec deux épingles ne change pas ces deux fûts d'un réglage ; un projet d'avant s'ouvre et se réécrit au même octet ; un fût de 12 se lit pareil dans la grille, la miniature, une prise, l'export et sur les pads ; tes essais à 0 échec (« La machine »).

### Vague 1 · Le nouvel écran

### S305 · Les samples, dans le moteur et dans le morceau : Opus 5.6, `xhigh`, L
- Après : S302 (le même fichier, la même file). S322 posera l'écran.
- Le moteur ne lit aujourd'hui aucun sample. **Un fût peut en jouer un** : le module `fut_echantillon` (code 62) : `actif`, `debut`, `fin`, `sens` (à l'endroit, à l'envers), `niveau` ; le message `fut_echantillon` (30500) porte ses octets, un par fût, vide pour le retirer. Il prend la place du corps ; la claque, le bruit, la couleur et les huit molettes valent pour lui : Tune le lit plus vite ou moins vite, Decay l'éteint plus tôt, Snap et Noise ajoutent leur couche.
- **Lu sans repliement** : une interpolation par sinus cardinal, des copies filtrées pour les notes montées. À sa hauteur et à la fréquence de la carte, il sort comme il est entré, aux filtres du chemin près.
- **Rien ne s'alloue dans le fil du son** : le sample arrive par le fil des ordres, l'ancien revient par la même voie que les projets, une frappe qui sonne finit sur le sien.
- **Dans le morceau** : son nom, sa fréquence, ses canaux, ses octets (16 bits, en base 64) avec le fût. Quatre secondes au plus. Le format prend une version de plus, seulement pour un morceau qui en porte un ; un essai relit les précédentes. **Le poids** : un fichier de plus de 8 Mo ne se rouvre pas ; les états des plugins en prennent déjà jusqu'à 6. Les deux partagent cette borne, et ce qui dépasserait est refusé avant d'entrer, avec un mot.
- Un kit gardé et un kit de `contrats/SON.md` peuvent en porter. L'export, `--rendre`, l'onde de S303 et un moteur relancé les ont.
- Fichiers : `contrats/reglages/echantillon.json` (neuf), `messages.json`, `figes/`, `vecteurs/`, `PROJET.md`, `SON.md` ; `moteur/src/batterie/`, `src/lien/`, `src/outils/`, `essais/batterie/`, `essais/fuzz/` ; `src/modele/` (`projet.ts`, `lire.ts`, `ecrire.ts`, `compiler.ts`, `operations.ts`), leurs essais.
- Fini quand : un sample à sa hauteur ressort à −110 dB de l'original, le retard ôté (un son de la DS joué tel quel y est de −116 à −173) ; monté de deux octaves, son repliement est sous −80 dB ; changer de sample, de début, de fin ou de sens en jouant ne claque pas ; huit samples stéréo de quatre secondes coûtent moins que huit fûts en couches ; enregistré, rouvert, exporté, le même son ; un fichier abîmé, un sample trop long, un morceau trop lourd sont refusés avec un mot ; le fuzz des messages le prend ; RealtimeSanitizer muet ; tes essais à 0 échec, tels quels puis une fois sous chaque sanitaire (« La machine »).

### S310 · Les huit lignes : Opus 5.6, `high`, L
- Après : la vague 0. Planches `batterie/Drums`, `DrumsHat`, `DrumsGrand`.
- **Une ligne par fût, toujours à la même place** : son pad (le nom, le son, sa petite onde), ses pas, son niveau. Le fût choisi montre M et S à la place de l'onde ; un fût coupé le dit en rouge. Toucher un pad le choisit et le fait entendre, plus fort en haut ; le tenir, morceau lancé, le roule, et glisser à droite serre les coups.
- **Les pas** se voient comme sur les planches : la force remplit le pad, un roulement le coupe en deux, trois ou quatre, une chance n'en remplit qu'une part, l'avance le décale, un verrou met un point citron. Un fantôme, une frappe retirée et un fill ont leur dessin (`jeuDuKit` de S301), qu'Energy ait ou non son curseur.
- **Les gestes des pas sont ceux d'aujourd'hui**, pas ceux de la maquette : `ecriture` (poser, peindre, mener, ⌥ et la force, le clic droit qui tient, Maj, ⌘C, ⌘V, ⌘D, les flèches), la ligne d'aide et l'APC compris. Ce qui lui manque pour un kit, tu l'y ajoutes sans rien changer pour un instrument.
- **La boucle d'un fût** : une poignée blanche au bout de sa longueur, avec son compte ; tirée, elle allonge ou raccourcit au pas près ; après elle, les pas redisent les premiers, plus pâles. Allonger redit ce qu'on entendait : rien ne change à l'oreille.
- **Le niveau** : une réglette en dB, et sous elle ce que le fût joue (`niveaux`, `niveaux_futs`).
- **La tête et le pied** : le nom de la piste, celui du kit (« Béton + 1 » quand un fût vient d'ailleurs), une place pour Energy et Fill (S321), « Ideas », vider ; la vitesse du pas (les quatre d'aujourd'hui : les planches n'en montrent que deux), les mesures, le swing (celui du motif s'il en a un, sinon celui du morceau, comme `LeMotif.svelte`), « Show 1 · 2 · 4 ». Pas de bande d'accords : un kit n'en joue pas. L'invite d'un motif vide (S215) y trouve sa place.
- **Les lignes tassées** de Shape (13 points de haut) sont la même pièce.
- **Les essais d'avant qui écrivaient un kit dans la grille** (`compo-grille`, `compo-kits`, `simple-grille`, `grille-retouches`, `compo-duo`, `compo-parcours-clavier` au moins) attendent S340.
- Fichiers : `modes/zones/futs/tete/`, `lignes/`, `pied/`, `modes/zones/grille/ecriture.svelte.ts`, `modes/aide/sortes.ts`, `textes/futs-lignes.ts`, `essais/app/futs-lignes.test.ts`.
- Fini quand : aux six tailles, tout se touche (24 points au moins pour ce qui se tire) et rien ne bouge quand on change de fût ; chaque geste d'un pas fait dans la nouvelle zone écrit le même projet que dans l'ancienne, à l'octet ; un fût de 12 tourne sous l'œil au pas qu'on entend ; une frappe posée et la lecture ne coûtent pas plus que dans la grille d'aujourd'hui (`zones/grille/LISEZMOI.md`, « Le calcul par image », en étalons) ; avec le vrai moteur et deux faux contrôleurs, l'APC écrit toujours les mêmes pas ; tes essais à 0 échec (« La machine »).

### S311 · La loupe : Opus 5.6, `high`, M
- Après : la vague 0. Planches `batterie/Drums`, `DrumsHat`, `DrumsHit`, `DrumsEnergy`.
- **Sous les lignes, le fût choisi en grand** : chaque frappe à sa place dans le temps, avec son onde à elle (sa force, ses coups, sa note, ses verrous), qui traverse les pas suivants jusqu'à ce qu'elle meure ou qu'une autre la reprenne. Sur la même échelle que les pas d'au-dessus, swing compris.
- **Cinq voies** : Velocity, Rolls, Chance, Timing, Tune (un verrou de `fut_huit.accord`). Une barre dit la valeur de chaque frappe, un nombre dessous.
- **Un seul geste** : tirer vers le haut ou le bas. Balayer règle toutes les frappes qu'on traverse, **et n'en crée aucune** ; un clic dans le vide en pose une ; un clic sur une frappe la tient (les molettes ne règlent plus qu'elle) ; tirée jusqu'à rien, elle s'en va ; la molette de la souris change ses coups. Une annulation par geste. Plusieurs frappes choisies bougent ensemble.
- **La poignée blanche** au bout de l'onde mène Decay ; pendant qu'on la tire, elle dit sa longueur en pas.
- **Shape, Idea, Clear** : ouvrir la forme ; une autre ligne pour ce fût seul (`ideeDuFut`, à la fin de `lois/idees.ts`, d'après les styles qui y sont) ; vider ce fût.
- Une toile (`composants/Toile.svelte`), pas des centaines d'éléments ; les ondes viennent d'`ondes`, celles qui ne sont pas arrivées gardent l'ancienne. Au clavier : ← → d'une frappe à l'autre, ↑ ↓ sa valeur, Suppr.
- Fichiers : `modes/zones/futs/loupe/`, `modes/zones/grille/lois/idees.ts` (à la fin), `textes/futs-loupe.ts`, `essais/app/futs-loupe.test.ts`.
- Fini quand : ce qu'on voit est l'onde que rend le moteur pour cette frappe, verrous compris ; chaque voie, chaque geste et son annulation ont leur essai, avec le vrai moteur ; balayer un vide n'écrit rien ; à 1180 × 760 (91 points de haut) une valeur se règle encore au point près, le réglage fin aidant ; pendant un glissé, l'image tient sous 4 ms à 2560 × 1440 ; un lecteur d'écran dit la frappe et sa valeur ; tes essais à 0 échec (« La machine »).

### S312 · Le panneau du fût et du kit : Opus 5.6, `high`, M
- Après : la vague 0. Planches `batterie/Drums`, `DrumsHit`, `DrumsMap`, `DrumsKits`, `DrumsEnergy`.
- **Deux onglets** : le fût (à son nom) et « Kit ». Toucher un fût ramène au sien.
- **Le fût**, de haut en bas : ‹ son son ›, d'où il vient ; **la carte** : ses seize sons et les siens, on glisse, on entend, tout ce qui est entre deux se joue ; lâché tout près d'un son, c'est lui. « Vary » et « Keep ». **Les huit molettes**, qui écrivent la valeur qui en résulte ; un double-clic rend celle du son. Puis, pour le Kick : Rumble, Ducks bass, Loops ; pour les autres : Pan, Choked by, Loops.
- **Prendre un son remet ses huit au repos** (une case, ‹ ›, un kit) ; glisser sur la carte les garde.
- **Une frappe tenue** : les molettes deviennent des verrous, en citron, et « This hit » prend le bas : Velocity, Rolls, Chance. « Done », Échap ou un autre fût la lâchent. « Tout régler » s'ouvre toujours, pour le reste.
- **Le kit** : ‹ son nom › (qui ouvre les kits), les huit épingles « Stay when the kit changes », « Vary » et « Keep » (`sonotheque`), ses huit macros d'aujourd'hui, Glue, Humanize (`motif.humain`, que les planches oublient), et « Effects », qui ouvre le tiroir du son sur sa rangée d'effets.
- **Un son de la DS joué tel quel** : la première molette tournée le passe en couches, d'une annulation, et on le dit.
- Une molette qui ne peut rien le dit dans sa bulle (Width sur un fût sans bruit ; Ducks bass sans piste Basse). Jusqu'à S320, « Shape » ouvre le son en grand d'aujourd'hui. Jusqu'à S330, les molettes du MiniLab mènent toujours les macros du kit : leurs repères ne se posent que sur l'onglet « Kit ».
- Fichiers : `modes/zones/fut/`, `textes/futs-panneau.ts`, `essais/app/futs-panneau.test.ts`.
- Fini quand : aux trois largeurs (316, 348, 392) tout tient sans défiler, frappe tenue comprise ; avec le vrai moteur, glisser sur la carte s'entend dans la boucle, ne fait jamais de trou ni de saut de plus de 3 dB, et vaut une annulation ; chaque molette s'entend, se verrouille sur une frappe et s'en délivre ; « Ducks bass » baisse la basse de ce qu'il écrit ; tout ce que le panneau d'un kit savait faire hier se fait encore, ici ou dans le tiroir (la liste, dans ton message de fin) ; tes essais à 0 échec (« La machine »).

### S313 · Les kits en huit par huit : Sonnet 5.6, `high`, S
- Après : la vague 0. Planche `batterie/DrumsKits`.
- Le nom du kit, dans la tête, ouvre les kits **à la place des lignes et de la loupe** : une ligne par kit, une colonne par fût, chaque case à sa vraie onde. Une case prend ce fût et lui seul ; le nom d'une ligne prend le kit entier, les fûts épinglés restent ; la tête d'une colonne l'épingle. Les cases d'où vient ce qui joue sont allumées.
- Pris aussitôt, dans la boucle, d'une annulation ; à l'arrêt, le fût se fait entendre une fois. Les flèches vont d'une case à l'autre, Entrée prend, Échap revient au rythme, comme le nom du kit.
- « My sounds » : tes kits gardés, sous les huit, en défilant.
- Fichiers : `modes/zones/futs/kits/`, `textes/futs-kits.ts`, `essais/app/futs-kits.test.ts`.
- Fini quand : ouvrir les kits ne coûte pas plus d'une image, les 64 ondes arrivant après sans rien retarder ; avec le vrai moteur, prendre un fût ne change que lui, deux épingles tiennent quand on passe huit kits, et tout s'annule ; la page tient aux six tailles ; tes essais à 0 échec (« La machine »).

### Vague 2 · Aller plus loin

### S320 · Shape : la frappe en grand, par ses poignées : Opus 5.6, `high`, M
- Après : S310, S311, S312. Planche `batterie/DrumsShape`.
- « Shape » tasse les huit lignes et donne la place à la forme : l'onde du fût, étalée au début (là où tout se joue), chaque couche dans sa teinte, et des poignées. **Length** (sa longueur, sa courbe), **Drop** et **Fall** (d'où part la hauteur, en combien de temps elle tombe), **Note**, **Snap**, **Noise**. Dessous, quatre cartes, Body, Snap, Noise, Drive : leur niveau et leur matière. Le rythme continue, et on le voit.
- Les poignées écrivent les réglages du fût (`fut_corps`, `fut_claque`, `fut_bruit`, `fut_couleur`) ; elles montrent ce qu'on entend, les huit molettes comprises : on tire le résultat, la base se déduit. Un fût sans corps n'a que Length, Snap et Noise ; un sample a son début et sa fin.
- **« Shape » d'un kit n'ouvre plus que cela**, sauf en Expert, où « All controls » ouvre la page « Drum » d'aujourd'hui sur le fût choisi. « Back to the beat », Échap ou « Shape » encore reviennent aux lignes.
- Fichiers : `modes/zones/futs/forme/`, `modes/tiroirs/son/` (ce qui s'ouvre pour un kit), `textes/futs-forme.ts`, `essais/app/futs-forme.test.ts`.
- Fini quand : chaque poignée s'entend, dit sa valeur, s'annule, et se mène au clavier ; tirée à fond puis ramenée, elle rend la valeur exacte ; deux poignées ne se recouvrent jamais au point de ne plus se prendre, sur les 128 sons d'usine ; un fût de la DS passe en couches sans saut de niveau (dis l'écart) ; tes essais à 0 échec (« La machine »).

### S321 · Energy et Fill à l'écran : Sonnet 5.6, `high`, S
- Après : S310, S311. Planche `batterie/DrumsEnergy`.
- Dans la tête : **Energy**, une réglette dont le milieu dit « as written » (elle s'y arrête, un double-clic y revient) ; « Write it » paraît dès qu'elle n'y est plus et écrit au motif ce qu'on entend, d'une annulation, puis la ramène au milieu. **Fill**, à tenir, et tous les combien : – 4 8 16.
- Les fantômes, les frappes retirées et le fill se voient sur les lignes et dans la loupe, et un fill qui vient se voit dès le début de sa mesure.
- Fichiers : `modes/zones/futs/tete/`, `textes/futs-energie.ts`, `essais/app/futs-energie.test.ts`.
- Fini quand : ce que montrent les lignes est ce que joue le moteur, frappe par frappe, à sept énergies et pendant un fill (les notes entendues, comptées) ; après « Write it », on entend la même chose qu'avant, Energy à 0 ; un Fill tenu puis perdu (la fenêtre quittée, une feuille ouverte) se lâche ; tes essais à 0 échec (« La machine »).

### S322 · Un WAV sur une ligne : Opus 5.6, `high`, M
- Après : S305, S310, S312. Planche `batterie/DrumsSample`.
- **Poser un fichier du Finder sur une ligne** : elle s'éclaire et dit « Snare plays this sound » ; lâché, il joue. Plusieurs d'un coup : les lignes suivantes, dans l'ordre. Sans la souris : « Load a sample… », dans le menu du son, par une boîte de dialogue.
- **La page ne lit que ce qu'on lui donne** : les octets du fichier lâché, jamais son chemin. WAV, MP3, AAC, FLAC par le décodeur de Chromium (`OfflineAudioContext`, sans ouvrir la carte son) ; l'AIFF, qu'il ne connaît pas, se lit à la main. Le silence du début s'ôte, quatre secondes au plus, 16 bits ; ce qui dépasse le dit.
- **Dans le panneau**, l'onde du sample prend la place de la carte : son début et sa fin se tirent, à l'endroit ou à l'envers. ‹ › et « Kits » en sortent vers un son d'usine, d'une annulation. « Keep » le garde dans « My drums » : le stockage de l'app est petit, dis sa borne et ce que l'app dit quand il est plein.
- Fichiers : `modes/zones/futs/lignes/` (le dépôt), `modes/zones/fut/`, `ecrans/batterie/sample.ts` (décoder, tailler), `src/principal/` et `src/pont/` (la boîte), `textes/futs-sample.ts`, `essais/app/futs-sample.test.ts`.
- Fini quand : un fichier de chaque format, fabriqué par l'essai, joue avec le vrai moteur, s'enregistre, se rouvre, s'exporte ; un fichier qui n'est pas du son, vide, énorme ou abîmé donne un mot et ne change rien ; la page n'apprend aucun chemin ; `securite` passe ; tes essais à 0 échec (« La machine »).

### S323 · Le Live des fûts : Opus 5.6, `high`, M
- Après : S310. Planche `batterie/DrumsLive`.
- **À gauche**, toucher la tête de la batterie ouvre huit scènes par ses huit fûts (`scene.fut1` à `fut8`) : une case dit s'il joue, dans sa teinte ; la tête d'une colonne le coupe ; l'énergie de chaque scène se règle à côté d'elle. « ‹ Tracks » revient aux pistes. Lancer une scène, sa durée, son menu : ceux d'aujourd'hui (`zones/scenes/gestes.ts`, `matrice/Scene.svelte`).
- **À droite**, « Song | Drums » : le panneau du live d'aujourd'hui, ou celui des fûts : un grand fader **Energy** (la main : rien n'est au projet, un double-clic rend le milieu), **Fill** à tenir, **huit pads à rouler** (tenu il roule, glisser à droite serre les coups, de 1/16 à 1/64), et quatre molettes du kit, Tune, Drive, Decay, Space.
- Les deux côtés s'ouvrent séparément : on peut garder les pistes à gauche et les fûts à droite.
- Fichiers : `modes/zones/scenes-futs/`, `modes/zones/live-futs/`, `modes/zones/scenes/matrice/Matrice.svelte` (l'entrée), `modes/zones/live/Zone.svelte` (l'entrée), `textes/futs-live.ts`, `essais/app/futs-live.test.ts`.
- Fini quand : avec le vrai moteur, une case, une énergie de scène, le fader, Fill et un roulement s'entendent au moment promis ; un pad quitté, la fenêtre perdue ou le mode changé ne laissent rien rouler ; le panneau tient à 1180 × 760 ; les essais d'avant du Live passent, « Song » et « ‹ Tracks » rendant l'écran d'aujourd'hui ; tes essais à 0 échec (« La machine »).

### S324 · Le mixage des fûts : Sonnet 5.6, `high`, M
- Après : S310, S312. Planches `batterie/DrumsMixer`, `DrumsGrand`.
- En tête du mixage, « Tracks | Drums » quand la piste choisie est un kit : une tranche par fût (son numéro, son onde, Echo, Reverb, Pan, son fader en dB, son niveau, M et S), puis « Kit » (Glue, Drive, son fader) et le général. Le même dans le tiroir et dans la bande des grandes fenêtres.
- Toucher une tranche choisit son fût. Les gestes de couper et d'écouter seul sont ceux de la matrice (`fut_jeu.muet`, `fut_jeu.solo`).
- Fichiers : `modes/tiroirs/mixage/futs/`, `Tiroir.svelte`, `modes/zones/pistes/Zone.svelte` et `Tete.svelte`, `textes/futs-mixage.ts`, `essais/app/futs-mixage.test.ts`.
- Fini quand : aux six tailles, dans le tiroir et dans la bande, chaque commande s'entend et s'annule ; ce qui se répète passe par `pose`, et une note posée ne coûte pas plus qu'avec les tranches des pistes ; choisir une autre piste ramène « Tracks » sans rien perdre ; tes essais à 0 échec (« La machine »).

### Vague 3 · Les mains

### S330 · L'APC mini et le MiniLab 3 dans le kit : Opus 5.6, `high`, L
- Après : la vague 2. Planche `batterie/DrumsDuo`, sauf un point, dit plus bas.
- **Rien ne change pour une piste qui n'est pas un kit**, ni pour les pads A et B et les quatre faders du MiniLab : ils restent au live et aux scènes, comme l'utilisateur l'a décidé. Les faders de l'APC restent des volumes.
- **L'APC, quand la piste choisie est un kit** :
  - ses pads : les huit lignes, huit pas, comme aujourd'hui, chacune à sa longueur (`Image.grille` n'en a qu'une pour tous) ; le fût du dernier pad touché devient celui qu'on règle ;
  - **DRUM entre dans le kit et en sort** (il clignote tant qu'on y est ; depuis NOTE, il ramène d'abord aux pas) : les boutons du bas et les huit faders sont alors les huit fûts, le neuvième le volume du kit, et MUTE ou SOLO tenus valent pour eux. La planche dit « Track 5 again », ce qui ne marche pas : une fois dans le kit, ce bouton est le Clap ;
  - NOTE : une rangée par fût ; à gauche quatre forces, à droite, tenus, quatre roulements de 1/16 à 1/64 ;
  - Shift + NOTE : les kits, une rangée par kit, une colonne par fût ; l'appareil passe dans son mode à lui, l'app le reprend, comme aujourd'hui (`REPRENDRE_LES_PADS`) ;
  - un pad tenu et une molette du MiniLab : un verrou, sur les huit du fût ; un pad tenu et une touche : la note de la frappe ;
  - en Live : l'APC suit l'écran ; Shift + DRUM, qui mène aujourd'hui en Compo, ouvre et ferme les scènes par fût ; Shift + NOTE mène toujours en Compo.
- **Le MiniLab** : ses huit molettes règlent le fût choisi, ou le kit quand le panneau est à « Kit » (toucher la piste sur l'APC y mène, toucher un pad ramène au fût), et leurs repères à l'écran les suivent ; la molette centrale passe au son suivant du fût, ou au kit suivant, et l'appui le garde ; **la bande de droite mène Energy** (au milieu, comme c'est écrit) ; son écran dit le fût et son son.
- La bande arrive par le contrôle 1, que le moteur donne aujourd'hui à la piste : elle devient une commande de la surface (`midi_surface`) tant que la piste choisie est un kit, et la rend ensuite.
- **Les pages Contrôleurs** disent ces rôles, et rien de faux.
- Fichiers : `src/modele/manettes/compo/`, `etat/manettes/`, `etat/manettes.svelte.ts`, `feuilles/manettes/compo/`, `textes/compo-manettes-pages.ts`, `contrats/MANETTES.md` s'il le faut, leurs essais, `essais/app/futs-duo.test.ts`.
- Fini quand : chaque ligne de la planche a son essai, sans moteur, puis devant le vrai moteur et deux faux appareils ; débrancher un appareil au milieu d'un roulement ou d'un verrou ne laisse rien tenu ; aucun rôle d'avant n'a changé sur les autres pistes (`compo-duo-*`, `compo-manettes`) ; les lumières ne dépendent que de l'état et de l'image ; tes essais à 0 échec (« La machine »). **Personne n'aura branché les vrais** : dis ce qui reste à faire à la main.

### La fin

### S340 · La passe, les raccords, ce qui se retire : Sonnet 5.6, `high`, M
- Après : tout.
- **Ce que la nouvelle batterie remplace s'en va** : le dessin d'un kit dans `modes/zones/grille/` et dans `modes/zones/son/`, les lois recopiées de `ecrans/batterie/dessins.ts` que plus rien ne lit. Chaque essai qui part a son pareil dans `futs-*` : la liste, dans ton message de fin.
- **La seule passe du plan, et elle est courte** : les types, les essais sans fenêtre, ceux du moteur tels quels, une fois sous RealtimeSanitizer pour les fichiers que ce plan a touchés, les `futs-*`, et trois parcours d'avant de l'app (`compo-parcours-entier`, `compo-grille`, `compo-duo`), une seule fois chacun. Chaque échec corrigé à sa cause, un commit chacun, jamais un essai affaibli ; après une correction, seul l'essai corrigé se repasse.
- **Les essais d'avant que les fiches ont cassés** suivent la nouvelle zone, un à un.
- **Les raccords** que les fiches ont laissés dans leurs messages de fin, un commit et un essai chacun ; `partoutEnCompo` et l'essai d'anglais passent par les kits, Shape, le Live et le mixage des fûts ; la ligne d'aide n'a aucun trou.
- **Un tour à l'œil** : le même rythme, du morceau vide au fill, à 1440 × 900 et à 2560 × 1440, photographié étape par étape.
- Les modes d'emploi, et ce que le pilote doit reporter dans `mac/LISEZMOI.md` et `mac/CLAUDE.md`.
- Fini quand : cette passe est à 0 échec et sans avertissement, et ce qui n'y est pas (le reste des essais de l'app, AddressSanitizer, les bancs, le fuzz, la cadence) est dit. Pas de paquet : le pilote ne le construit que sur le mot de l'utilisateur, pour l'installer.

## À écouter, à faire à la main

Les sessions mesurent ; elles n'entendent pas, et ne branchent rien.

- **Après la vague 0**, les WAV de `mac/build/ecoute/futs/` : chaque molette fait-elle le geste que dit son nom ? Rumble : est-ce une queue de kick de tekno, ou de la boue ? Energy à +25, puis à +50 : est-ce un rythme qu'on garderait ? Les quatre fills.
- **Après la vague 1** : refaire un de tes rythmes de hardtek en entier, sans ouvrir autre chose ; glisser sur la carte du kick pendant que ça joue ; mélanger trois kits. Ce que tu cherches et ne trouves pas vaut plus que le reste.
- **Après la vague 2** : tes WAV à toi. Shape sur un kick, à la souris. Le Live des fûts sur un morceau entier.
- **Après la vague 3** : les deux appareils branchés. DRUM pour entrer dans le kit : est-ce le bon bouton ? La bande du MiniLab pour l'énergie : assez précise ? Les roulements sous les doigts, à 170.

## Tes décisions

Ce que ce plan décide sans que tu l'aies tranché ; il part de la colonne de droite. Un mot de toi change la fiche avant qu'elle parte.

| Quoi | En attendant ton mot |
|---|---|
| La grille de pads d'un kit | Elle disparaît, en Expert aussi : deux écrans pour la même chose se contrediraient. Les 49 réglages d'un fût restent en Expert |
| Les huit molettes d'un fût | Celles du kit, dans le même ordre. Des écarts autour du son : prendre un autre son les remet au repos, glisser sur la carte les garde |
| Jouer un fût le choisit | Toujours, même pendant une prise : l'écran suit la main. Une frappe du séquenceur, jamais |
| Energy | La piste, la scène et la main s'additionnent ; la main ne s'enregistre pas et ne s'exporte pas |
| Le niveau d'un son qu'on change | La carte, Vary et ‹ › gardent celui que le fût avait : entre deux sons d'usine d'un même fût, il y a jusqu'à 40 dB. Un kit entier, ou une case des kits, vient à son niveau à lui |
| Couper un fût | À la main, cela ne change pas ce qu'Energy fait des autres. Mais Energy ne compte que les fûts que la scène fait jouer : sinon une intro de charley et de perc, à une énergie négative, se taisait en entier (vu par S301 dans l'app) |
| Fill | Quatre fills écrits, à tour de rôle (la maquette n'en a qu'un) ; tenu, il part tout de suite |
| Ce qu'une scène dit | Ses fûts et son énergie, pour la batterie seulement, pas pour un second kit |
| Rumble | Sur le Kick, un par kit |
| Ducks bass, Glue | Une Pompe sur la Basse, un Compresseur sur le kit : de vrais effets, que tu retrouves en Expert |
| Le volume d'un fût | 0 dB au plus : c'est la course du moteur |
| Tes samples | Dans le morceau, quatre secondes au plus. Pas de découpe d'une boucle en tranches, pas de prise au micro |
| Les sons | Les huit kits et les 64 modèles d'aujourd'hui. Aucun kit neuf : ce serait un autre plan, avec ton oreille |
| L'APC | DRUM entre dans le kit, Shift + DRUM en Live. NOTE joue par rangées : aujourd'hui, c'est une colonne par fût |
| La bande du MiniLab | Energy, sur un kit seulement |
| Les noms | Rolls, Timing, Loops, Rumble, Ducks bass, Choked by, This hit |
| Les essais | Ta consigne du 26 décembre 2026, « le moins possible » : un par écran, ceux d'une loi, une passe courte à la fin. La passe entière reste à faire si tu la veux |
| L'installation | Une, à la fin, sur ton mot ; ou après la vague 1 ou 2 si tu la demandes |

## Lancer la suite

Le pilote de ce plan : la session qui l'a écrit, ou celle à qui tu dis « Lance la suite de `mac/PLAN-BATTERIE.md` ». Il suit « Lancer la suite » de `mac/PLAN.md` et de `mac/PLAN-SIMPLE.md` (cinq sessions à la fois par pilote, huit sur la machine, tous plans confondus ; une session ne part que sur ton mot ou ton clic ; jamais `--force`), avec ceci en plus :

- **Le pilote pose le contrat entier avant de lancer**, puis lance les files (« Les files »), et fusionne chaque fiche dès qu'elle est poussée : les types de l'ensemble, le moteur compilé s'il a changé, rien d'autre.
- **Une fiche qui empêche l'app de s'ouvrir** sur un kit ou sur une mélodie se corrige avant toute autre chose.
- **Les conflits attendus**, à garder des deux côtés : `contrats/messages.json`, `figes/`, `vecteurs/trames.json` ; `src/lien/moteur.cpp` (S301, S303, S305) ; `src/batterie/batterie.cpp` et `coup.cpp` (S302, puis S305) ; `src/modele/futs/index.ts` ; `src/modele/lire.ts` et `ecrire.ts` (S304, S305) ; `modes/zones/futs/tete/` (S310, S321) ; `modes/zones/futs/lignes/` (S310, S322) ; `modes/zones/fut/` (S312, S322) ; `modes/LISEZMOI.md`.
- **Des WAV à chaque vague** : les fiches du moteur les laissent dans leur `build/` ; le pilote les copie dans le sien et te dit lesquels écouter.
- La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN-BATTERIE.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, « Les noms convenus », « Tes décisions », ses planches, `modes/LISEZMOI.md`, le `LISEZMOI.md` de ses dossiers), ses fichiers, son « Fini quand », la règle de git, ce que doit dire son message de fin.

- [x] Le plan, les maquettes et les planches dans `atelier`
- [x] Le contrat entier (543 réglages, 82 messages)
- [x] S300 · [x] S301 · [x] S302 · [x] S303 · [x] S304
- [x] S305 · [x] S310 · [x] S311 · [x] S312 · [x] S313
- [x] S320 · [x] S321 · [x] S322 · [x] S323 · [x] S324
- [x] S330
- [x] S340
- [x] La CI, passe entière, verte sur `b9fbe97f` (26 décembre 2026) : le moteur, l'app et les sanitaires, quatre travaux sur quatre
