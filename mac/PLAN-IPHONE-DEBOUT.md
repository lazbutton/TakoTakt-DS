# Plan : TakoTakt sur iPhone, debout, huit bras

L'interface à la pieuvre, tenue d'une main, sur le moteur de l'Atelier. 19 fiches (S500 à S550), quatre vagues, quatre versions à installer.

## Où on en est (29 décembre 2026)

- **La vague 0 est faite** (S500, S501, S502, S510, S512), installée le 28 décembre sur le « Oui, installe-la » de l'utilisateur. Son avis au doigt : « Bien, continue ».
- **La vague 1 est faite** (S511, S513, S520 à S523), installée le même soir : STEPS, la grille, IDEA, CHORDS, REC.
- **La vague 2 est faite** (S530 à S534 ; trois sessions, une nuit), fusionnée dans la branche du pilote sur son « Oui, installe-la » et installée le 29 : SCENES, LOOP, TOUCH, MIX, VIEW, le téléphone couché. Son avis : « c'est super ». Le moteur a reçu un message de plus que prévu, pour lancer ou taire un seul bras à la mesure (`piste_case`, 51001).
- **La fin est faite** le 29 décembre (« c'est super fini tout ! »), réunie dans la branche du pilote et installée le même jour sur son « Oui, installe-la » : S540 (la feuille du morceau, MORE, les scènes), S541 (les six tailles, le banc de l'app entière, le général), le moteur vérifié en entier (fuzz, sanitaires, charge), S550 (la passe). Tout est à 0 échec : 2 677 essais sans fenêtre, 807 du moteur, 122 fichiers de l'app une fois en entier puis 40 après les dernières fusions, le simulateur, les marges, la coque et le dossier commun.
- **L'établi a quitté l'iPhone** : S540 a fait la liste de ce que lui seul y savait encore faire ; l'utilisateur a dit « Remplace-la ». Le volume général, les retours et leurs effets sont dans MIX (MASTER), debout. Les petits réglages laissés (le swing d'une seule piste, HUMAN, douze vues sans la pieuvre…) restent sur l'iPad et le Mac.
- **Repassé par le pilote, tout réuni** : les types ; 387 essais sans fenêtre (`bras-*`, `etabli-*`, `pont-coque*`) ; devant le vrai moteur, la feuille du morceau, le général, le spectacle, la coque, les deux socles, la vie de l'app et l'étagère de l'iPad ; dans le simulateur, les trois lancements, les marges, la coque et le dossier commun. À 0 échec. La démo rend les mêmes octets qu'avant le plan. Trouvé en l'essayant, et corrigé : un morceau d'une app plus neuve ne disait plus que « Cannot open », et empêchait d'ôter celui qu'on avait.
- **Les morceaux du Mac à plug-in** (versions 7 et 8), sur le « Oui, vas-y » de l'utilisateur, le 29 au soir : l'app part désormais du code commun, celui du Mac, qui contient `main` et ce plan. Un bras imprimé se joue, ses voix à défaut, et l'écran dit lequel. Un projet de la DS en version 10 se reprend aussi. Installée le même soir à 20 h 13 (`0da89b90`), sur son « Oui, installe-la ». Pas essayé : l'écoute, un vrai plug-in.
- **La réunion des deux plans**, le 29 au soir : la version de fin du Mac (`b1f50213`) et celle de l'iPhone, sur une seule branche locale. Un second toucher plus rapide que le moteur ne se perd plus (▶ deux fois, une scène puis une case), ni ▶ touché juste après l'ouverture d'un morceau. Installée le même soir à 23 h (`57e4ffbb`), sur son « Oui, installe-la ».
- **Ce qui a été tranché en route** :
  - Une lettre lancée en jouant ne s'écrit pas au morceau ; une lettre touchée à l'arrêt, si. KEEP, dans SCENES, écrit ce qu'on entend.
  - Dans SCENES, toucher joue, tenir ouvre la feuille où l'on écrit. La maquette faisait les deux d'un toucher.
  - CATCH coupe les autres bras du même geste. Un vrai kit ne devient pas une boucle : elle va dans un autre bras.
  - Changer de page lâche BREAK et les autres gestes tenus. L'utilisateur le sait ; à inverser s'il préfère.
  - Couché, le spectacle. L'établi s'y choisissait par TOOLS jusqu'à S541, qui l'a retiré de l'iPhone.
  - REC s'éteint avec la lecture et quand on tourne le téléphone ; une piste d'accords n'enregistre que le coup.
- **Mesuré** : une image, 0,3 à 1,6 ms de calcul sur ce Mac ; 60 images par seconde dans le simulateur pour la vue couchée la plus lourde ; du doigt à la réponse du moteur, 7 à 9 ms au milieu ; REC se trompe de 5 ms sur l'heure du doigt. Sur l'iPhone : rien de mesuré.
- **Pas vérifié** : l'écoute, le toucher, la charge sur l'iPhone, les 30 Mo que prend TOUCH à sa première ouverture, iOS 17.
- **À reprendre** :
  - Ranger un effet qu'un LFO mène peut claquer (−41 dB), si le fil du son passe entre les deux messages : rare, et il faudrait changer le protocole.
  - La grille du Mac et de l'établi montre toujours les pas depuis A, donc pas la variation qui joue.
  - Dans l'établi, un son pris juste avant de changer de piste (30 ms) peut tomber sur la mauvaise.
  - TRACKS et SOUND écrivent à chaque mouvement : deux doigts qui y alternent laissent plusieurs « défaire ». MIX a la solution (`live/volumes.svelte.ts`).
- **La fenêtre du Mac** (`mac/PLAN-MAC.md`, une autre session) reprend des lois de `bras/`. Son dossier commun dans iCloud Drive (S651) est entré ici le 29 décembre, sur le « Oui, ajoute-le » de l'utilisateur : `mac/contrats/DOSSIER.md`. Le pilote l'a relu, essayé à part, et a fait cesser la surveillance du dossier quand l'app passe derrière. Le choix du dossier debout est à S540. Pas vérifié : un vrai iCloud, un vrai conflit.
- **`main` est reprise** depuis le 29 décembre au soir, par le code commun : elle est publique depuis ce jour-là. Le plan du Mac, lui, ne l'est pas : la branche qui le porte ne se pousse pas.
- **S501 est en Opus** : l'app ne laisse pas lancer plus fort que la session qui pilote.

## Ce que tu as demandé

Le 28 décembre 2026, dans l'ordre :

1. « La nouvelle version ds est quand même super bien faite et fonctionnelle, il n'y aurait pas moyen de l'adapter pour un usage iphone, créer quelques maquettes pour faire ce que ça pourrait donner » ; « Debout » ; « C'est parfait ».
2. Devant un plan qui reprenait la DS telle quelle : « Je veux que tu adaptes vraiment à l'iphone et à la pieuvre, fais quelque chose de quali avec la possibilité de mettre 8 pistes, de changer le type de piste etc... Des fonctionnalités plus avancées que sur ds ».
3. Devant la maquette jouable : « Oui, fais le plan ».

**La maquette fait foi** : la page jouable « TakoTakt sur iPhone » (artefact privé), ses sources (`outils/maquettes_bras/`) et ses planches (`mac/maquettes/bras/`). Là où ce plan et elle se contredisent, ce plan a raison : c'est dit dans « Ce qui s'écarte de la maquette ».

## Ce qui existe déjà

Relevé dans le code le 28 décembre 2026, sur la branche du plan de l'iPhone.

| Dans la maquette | Dans le moteur et l'app | Il reste |
|---|---|---|
| Huit pistes, en ajouter, en copier, en ôter | Oui (`ajouter_piste`, `dupliquer_piste`, `retirer_piste`) | L'écran |
| Accords, basse, arpège, mélodie, batterie | Oui, les cinq (`SORTES`) | L'écran |
| Changer le type d'une piste sans perdre ses pas | Non : une piste naît avec le sien | **S512** |
| Un réglage pour un seul pas | **Oui** (`verrou`). Je t'avais dit le contraire. | L'écran |
| Chance, roulement, avance d'un pas | Oui | L'écran |
| Deux effets par piste | Huit, parmi vingt-cinq | L'écran |
| Quatre variations par piste | Non : une piste a un motif, de 64 pas | **S510** |
| Une scène dit la variation de chaque piste | À moitié : elle dit qui joue | **S510** |
| LOOP attrape deux mesures | Non. Mais un fût sait jouer un son de quatre secondes | **S511** |
| BREAK, ROLL, STUTTER, WASH ; FILTER, ECHO, CRUSH, SPACE | Oui, douze gestes, sur tout le son | L'écran |
| … sur les pistes qu'on vise, à deux axes | Non | **S513** |
| IDEA | Oui (`modele/oreille/`) | L'écran |
| REC | Non, mais tout ce qu'il écrit existe | **S523**, dans l'app seule |
| Les dessins, chacun avec ses vrais réglages | Oui (`interface/pupitre/pages.ts`, `effets.ts`) | Les poser |
| Le son sur l'iPhone, les fichiers, la vibration, la vie de l'app | Oui (`mac/iphone/`, `pont-coque/`) | Rien |

Le moteur tient : sur ton iPhone 14 Pro, un morceau plein à la qualité du Mac prenait 51 à 63 % du temps, sans un trou (ton banc du 28 décembre).

## Ce qui s'écarte de la maquette

- **Les variations se partagent 64 pas.** A, B, C et D font une mesure chacune ; une phrase de deux mesures en prend deux. Dans la maquette, chacune pouvait en faire deux. C'est ce qui évite de changer le format des morceaux.
- **Quand les huit pistes sont prises, l'une est une batterie.** Le moteur a sept places d'instrument et une de batterie. Les sept autres prennent le type qu'on veut, batterie comprise.
- **LOOP se coupe en huit tranches**, pas en seize : une par fût. Elle suit le tempo, puisque chaque tranche tombe sur la grille.
- **SOUND s'ouvre sur les huit molettes de l'Atelier** (Cutoff, Reso, Drive, Noise, Vibrato, Decay, Width, Space), les mêmes pour ses sons d'usine. OSC, FILTER, ENV, LFO et FX viennent derrière.
- **SHARE et SETTINGS marchent** : ils ne faisaient rien dans la maquette.

## Comment ça tient

- **La même app** que celle qui est sur ton iPhone (`com.takotakt.atelier`). La nouvelle interface y remplace l'établi, sur l'iPhone seulement. L'iPad et le Mac gardent l'établi.
- **Un seul morceau** : le même `.atelier`, ouvert sur l'iPhone, l'iPad ou le Mac. Un morceau à huit pistes ne se rouvre pas sur la DS.
- **Une seule toile** : l'écran entier se dessine en vecteurs, comme dans la maquette. `interface/bras/`, en TypeScript. Elle lit le projet et écrit par les opérations du modèle : jamais d'état à elle qui serait du morceau.
- **Les dessins viennent du Pupitre**, tels quels, par `pages.ts` et `effets.ts`. Rien dans `interface/pupitre/ecrans/` ne se change.
- **L'établi prête** ses doigts (`etabli/bande/doigts.ts`), sa vibration, ses annonces, sa lumière.

## Les règles de l'écran

- Noir, sans bord. Un seul cadre : ce qu'on a choisi. Un trait dessous : choisi ou allumé. Barré : coupé.
- **Ambre et tirets : ça attend la mesure.** Rien d'autre n'est ambre. En pointillé blanc : elle propose.
- Une teinte par bras, sur un trait fin. Les dessins restent blancs.
- De haut en bas, toujours : le morceau ; le dessin ; défaire, refaire, REC, COMPO, LIVE ; les huit bras ; la page ; ce qu'on joue ; les onglets.
- 44 points au moins pour ce qui se touche, sauf les cases d'une grille, où l'on peint.
- L'écran est en anglais. Aucun texte d'aide.

## Les vagues

| Vague | Fiches | Ce que tu installes |
|---|---|---|
| **0 · Dans la main** | S500, S501, S502, S510, S512 | Tes vrais morceaux, debout : les huit bras, le son qu'on règle sur son dessin, le clavier. **Arrêt : tu dis si ça se tient et si ça répond.** |
| **1 · Écrire** | S511, S513, S520 à S523 | Les pas, la grille, les accords, les idées, REC |
| **2 · Jouer** | S530 à S534 | Les scènes, le doigt sur le son, le mixage, la boucle, le téléphone couché |
| **La fin** | S540, S541, S550 | L'app complète |

Trois sessions à la fois au plus, chacune ses fichiers :

| File | Vague 0 | Vague 1 | Vague 2 |
|---|---|---|---|
| **Le moteur** | S510, puis S512 | S511, puis S513 | |
| **Écrire** | S500, puis S501 | S520, puis S523 | S530, puis S534 |
| **Régler** | S502 (après S501) | S521, puis S522 | S531, puis S532, S533 |

## Les fiches

### S500 · La base : Sonnet 5.6, `high`, S
- Après : S460 (la fin du plan de l'iPhone) reçue et fusionnée.
- `main` reprise dans la branche, une fois poussée par l'utilisateur : un seul conflit à blanc, `PROJETS.md`.
- La maquette dans le dépôt : `outils/maquettes_bras/` (ce qu'elle emprunte se rassemble à la construction, rien n'est copié), ses planches dans `mac/maquettes/bras/`.
- L'iPhone se tient debout ou couché ; la page choisit son interface d'après l'appareil. L'iPad ne change pas.
- Fini quand : les essais de la maquette passent depuis le dépôt ; l'app s'ouvre debout dans le simulateur, sur une page vide ; l'établi de l'iPad passe ses essais.

### S501 · Le socle : Opus 5.6, `high`, L
- Après : S500. **Pousse d'abord la toile et les doigts**, avant tes essais : tout le reste les attend.
- `interface/bras/` : la toile, la place de chaque chose (`besoins`, `composer` de la maquette), les doigts (toucher, tenir, glisser, plusieurs à la fois), les huit bras, les onglets, défaire et refaire.
- **TRACKS** entière : la pieuvre qui tient les pistes, une ligne par bras, le volume qu'on glisse, couper, seul, ajouter, copier, ôter.
- La bande : le clavier, les accords, les pads, sur `etabli/bande/`.
- Fini quand : tes trente morceaux repris de la DS s'ouvrent et se lisent sur cette page ; trois doigts jouent ensemble et aucune note ne reste ; les gestes au hasard de la maquette passent sur le vrai pont.

### S502 · Le dessin qu'on règle : Opus 5.6, `high`, L
- Après : S501.
- Le dessin du haut : celui du réglage qu'on tient, sinon ce qui joue. On glisse dessus, et il se règle.
- **SOUND** : la liste des sons, les huit molettes, OSC, FILTER, ENV, LFO, et FX avec ses vingt-cinq effets et leurs quatre molettes.
- Fini quand : chaque réglage montré est vrai dans le moteur (un essai les passe tous) ; un geste sur le dessin fait un seul « défaire ».

### S510 · Quatre variations : Opus 5.6, `xhigh`, M
- Après : rien. File du moteur.
- `motif.depart` : la mesure où commence ce que joue la piste, parmi ses quatre. Un réglage par piste dans la scène : quelle variation. Un message lance la variation d'une seule piste, à la mesure (`morceau.depart`).
- Fini quand : un morceau qui ne s'en sert pas rend les mêmes octets qu'avant, sur le Mac ; un projet avec des variations garde sa version de format ; RealtimeSanitizer sur ses essais.

### S511 · Attraper ce qui vient de passer : Opus 5.6, `xhigh`, M
- Après : S510. File du moteur.
- Le moteur garde toujours les deux dernières mesures de ce qui sort ; un message les rend, coupées juste à la mesure. Aujourd'hui, il ne garde qu'une seconde (`live/souvenir.h`).
- Le modèle en fait un kit de huit tranches (`fut_echantillon`), un pas par tranche.
- Son poids : autour d'un mégaoctet par boucle, sur les six qu'un morceau peut porter. Au-delà, il le dit.
- Fini quand : la boucle attrapée, rejouée au même tempo, rend le son d'origine à la jointure des tranches près ; aucune mémoire prise dans le fil du son.

### S512 · Changer de type : Opus 5.6, `high`, M
- Après : rien. File du moteur (le modèle seulement).
- Une opération de plus : la piste change de type et garde ses pas, leur force, leur durée. Le son laissé dans un type s'y retrouve quand on y revient. Vers et depuis la batterie, la piste change de place dans le moteur, pas à l'écran.
- Les verrous qui ne visent plus rien s'en vont avec elle, et reviennent par « défaire ».
- Fini quand : les vingt passages d'un type à un autre, aller et retour, rendent le même morceau.

### S513 · Viser des pistes : Opus 5.6, `xhigh`, M
- Après : S511. File du moteur.
- Un geste du live sait ne prendre que certaines pistes, et a un second axe (la résonance, les répétitions).
- Fini quand : tout visé, il rend les octets d'aujourd'hui ; rien de visé, le son ne bouge pas.

### S520 · Les pas : Opus 5.6, `high`, L
- Après : S502, S510.
- **STEPS** pour les accords, la basse et l'arpège : seize pas, A à D, les réglages du pas et ceux de la piste.
- **Tenir un pas et tourner le dessin** : le réglage n'est qu'à lui (`verrouiller`). Un petit rond dit qu'il en a un.
- Fini quand : verrouiller, relâcher, défaire se font d'un doigt et de l'autre, contre le vrai moteur.

### S521 · La grille : Opus 5.6, `high`, M
- Après : S502, S510.
- **STEPS** pour une mélodie et un kit : on peint du doigt, partir d'une note l'efface. Huit pads sous le kit.
- Fini quand : un trait du doigt fait un seul « défaire », et le retard entre le doigt et la note posée est mesuré.

### S522 · Les accords, les idées : Sonnet 5.6, `high`, M
- Après : S521.
- **CHORDS** : la suite, les degrés, les couleurs ; en pointillé, ce qui viendrait bien après. **IDEA** : AGAIN, KEEP, BACK, sur `modele/oreille/`.
- Fini quand : rien n'est écrit au morceau avant KEEP.

### S523 · REC : Opus 5.6, `high`, M
- Après : S520, S521.
- Ce qu'on joue s'écrit au pas le plus proche ; ce qu'on tourne s'écrit en verrous, pas après pas. Une prise fait un seul « défaire ».
- Fini quand : une prise de quatre mesures, notes et réglages, se rejoue comme on l'a faite, au pas près.

### S530 · Les scènes : Opus 5.6, `high`, M
- Après : S510.
- **SCENES** : une ligne par scène, une colonne par bras, huit scènes au plus. Le nom lance la ligne ; une case, ce bras seul.
- Fini quand : ce que l'écran dit en attente part à la mesure annoncée, contre le vrai moteur.

### S531 · Le doigt sur le son : Opus 5.6, `high`, M
- Après : S513.
- **TOUCH**, et les quatre gestes tenus (BREAK, ROLL, STUTTER, WASH) sous toutes les pages de LIVE.
- Fini quand : un appel, une notification ou un doigt qui sort de l'écran ne laisse aucun geste tenu.

### S532 · Le mixage : Sonnet 5.6, `high`, S
- Après : S531. **MIX** : huit tranches, leur niveau, M et S.
- Fini quand : huit doigts sur huit tranches les tiennent toutes.

### S533 · Le téléphone couché : Sonnet 5.6, `high`, S
- Après : S532. Couché, la scène en grand ; un toucher passe à la vue suivante. **VIEW** la choisit.
- Fini quand : tourner le téléphone ne coupe ni le son ni ce qui attend la mesure (ce qu'un doigt tenait se lâche proprement), et soixante images par seconde tiennent au simulateur.

### S534 · La boucle : Opus 5.6, `high`, M
- Après : S511, S530. **LOOP** : CATCH, les tranches, SHUFFLE, à l'envers, la hauteur.
- Fini quand : une boucle attrapée, enregistrée, rouverte sur le Mac, y sonne pareil.

### S540 · Le morceau : Sonnet 5.6, `high`, M
- Après : la vague 2. Le nom du morceau ouvre : tempo, swing, tonalité ; NEW, OPEN, SAVE, SHARE ; reprendre un morceau de la DS ; les réglages. Tout existe dans `etabli/sections/song/` : seul l'écran change.
- Fini quand : rien de ce que l'établi faisait des fichiers sur l'iPhone ne manque.

### S541 · Dans la main : Sonnet 5.6, `high`, M
- Après : S540. Les petits et les grands iPhone, les marges sûres, la vibration, la lumière, la charge et la batterie sur ton téléphone.
- Fini quand : le tableau des cibles sous 44 points est fait, et le banc a de quoi mesurer l'app entière.

### S550 · La passe : Sonnet 5.6, `high`, M
- Après : tout. L'établi ne se charge plus sur l'iPhone ; les documents, `PROJETS.md`, la CI ; la suite entière, une fois.
- Fini quand : 0 échec, et l'app prête à installer, sans rien publier.

## Le modèle et l'effort

Le barème de `PLAN.md`. Douze fiches en Opus, dont trois en `xhigh` (le moteur), et sept en Sonnet. S501, dont tout dépend, irait en Fable si l'app le permettait. Une fiche qui échoue repart un cran au-dessus.

## Les essais et la machine

Ceux de `PLAN-IPHONE.md`, avec trois différences :

- Les tailles de l'iPhone : 393 × 852 debout, 375 × 667 pour le plus petit, 852 × 393 couché.
- Plus de verrou commun : tout se lance directement (ton mot du 28 décembre). Deux fils au plus, un seul simulateur, tout refermer.
- Les gestes au hasard de la maquette (4 000 par série) passent sur chaque page neuve.

Une fiche ne dit jamais « ça sonne » : elle dit ce qu'elle a mesuré. Sur ton iPhone, c'est toi.

## Ce que je te propose de trancher

1. **Cette interface remplace l'établi sur l'iPhone.** Tu avais voulu l'Atelier à l'horizontal seul ; depuis, tu as choisi « Debout » pour celle-ci. Garder les deux ferait deux apps à apprendre et à tenir à jour. L'établi reste sur l'iPad et le Mac.
2. **Couché, c'est le spectacle**, pas une seconde façon de travailler.
3. **Quatre variations d'une mesure**, plutôt que de changer le format des morceaux.

Sans un mot de toi là-dessus, je pars avec ces trois choix.

## Ce qui peut coincer

- **Ton adhésion Apple** finit le 31 décembre 2026, vu sur ton compte le 27. Sans elle, pas de nouvelle version à installer.
- **S460 est finie** et fusionnée, avec la vague 0.
- **Le retard du doigt.** Ton avis sur l'app d'aujourd'hui n'est jamais venu. La vague 0 s'arrête pour cela.
- **Une toile entière à redessiner** : 1,5 à 5 ms par image sur ce Mac dans la maquette ; pas mesuré sur l'iPhone. S501 le mesure en premier.
- **La maquette sonne avec le synthé de la DS.** L'app sonnera avec celui de l'Atelier : les noms des sons changeront, et leur couleur.

## Hors du plan

Les plugins, une version Android.

Le Lab y était aussi : il est entré dans l'app le 30 décembre 2026, avec tes fichiers (S710, FILES ; S711, le Lab), sur ta demande : « Je veux mettre le lab dans l'app takotakt iphone, je veux pouvoir importer des samples de mes fichiers » ; « que l'onglet instruments intègre des loops et samples simples de mes fichiers ». Le micro n'est qu'au Lab : le moteur n'a toujours pas d'entrée son. Puis, le même jour, « Je veux plus de contrôle quand j'ai importé des samples » (S712) : SAMPLE dans SOUND, et l'allure d'une boucle.
