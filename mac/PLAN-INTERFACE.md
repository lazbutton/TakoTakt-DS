# Plan : la nouvelle interface de TakoTakt Atelier

L'app construite par `mac/PLAN.md` marche. Ce plan refait son interface pour que composer y soit facile, autour de **quatre lieux** (Composer, Jouer, Sculpter, Mixer), en **deux modes** (Simple, Complet), avec deux contrôleurs qui gardent chacun leur rôle : **l'APC mini écrit, le MiniLab 3 joue**. La BCR32 vient après.

Chaque fiche est une session Claude Code, comme dans `mac/PLAN.md` : son worktree part d'`atelier`, elle committe et pousse sa branche, le pilote vérifie, fusionne dans `atelier` et lance la suite. Les règles sont celles de `mac/CLAUDE.md`. Les fiches **S60 à S99** sont à ce plan ; S50 à S59 restent à `mac/PLAN.md`.

Les maquettes : la toile « TakoTakt Atelier — la nouvelle interface » (`outils/maquettes_grille.py`). Leurs 29 photos de référence : `mac/maquettes/grille/`. Le morceau qu'elles montrent : `mac/maquettes/grille/donnees.json`. Les mesures et les teintes exactes : `outils/maquettes_grille_base.py`.

## Où on en est (25 décembre 2026)

- **Aujourd'hui** : la fenêtre que ce plan a construite, celle des quatre lieux (la boucle, le dock, Simple | Complet), n'est plus dans l'app. `mac/PLAN-COMPO.md` l'a remplacée par une fenêtre à deux modes, Compo et Live (S100 à S120), et sa fiche S115 a retiré `fenetre/`, `lieux/`, les rôles des contrôleurs de S64, leurs pages et leurs essais, le 25 décembre 2026. Il n'y a plus qu'une interface : `src/interface/modes/`.
- **Ce qui reste de ce plan dans l'app** : le moteur (les surfaces de contrôle, les scènes qui s'enchaînent, les douze effets du live, couper et écouter seul un retour) ; les éléments de `composants/grille/` ; les feuilles (les sons, le départ, Importer et ses écrans de la DS, Exporter, Réglages ; de Contrôleurs, les appareils dessinés et la page de la BCR32) ; les profils de l'APC mini et du MiniLab 3 ; et ce que la fenêtre à deux modes a repris des lieux : les pages de Sculpter (le son en grand), la palette des accords, les pièces de Mixer, de Jouer et de ses scènes, les lois de Composer, « Tout régler » (« Les noms convenus », « Les noms d'avant »).
- **Ce qui est parti sans être repris**, sur ton mot du 24 décembre 2026 (« Abandonne-les ») : de Composer complet, tracer un verrou pas à pas, les autres pistes derrière le rouleau, son clavier et ses trois outils ; de Jouer complet, le déroulé des scènes et les faders des huit fûts côte à côte ; de Mixer, le spectre et la courbe d'égaliseur des retours et du général, la crête tenue (`mac/PLAN-COMPO.md`, « Tes décisions »).
- **Ce qui la change ensuite** : `mac/PLAN-SIMPLE.md` (S200 à S230, lancé le 25 décembre 2026) part de cette fenêtre. L'écran y passe à l'anglais, et ce qui en sort se range derrière « Expert » (`mac/CLAUDE.md`, « Au plus simple ») : une fiche de ce plan-ci lancée après lui lit aussi ses règles.
- **Reste à ce plan** : S84, la BCR32, quand tu l'as. Sa page existe (`feuilles/manettes/Bcr.svelte`) ; son profil et ses rôles attendent.
- **Les lignes qui suivent sont l'histoire** : ce que chaque vague a fait, dans la fenêtre d'alors. Elles ne décrivent plus l'app, et les fiches faites, plus bas, nomment encore `fenetre/` et `lieux/`.
- Fait : les maquettes (29 écrans : le mode simple, les contrôleurs, le mode complet, le système), leurs photos de référence, ce plan.
- Fait le 23 décembre 2026 : **S60, S61, S62 et S64**, la première vague. La nouvelle fenêtre s'ouvre par le menu Présentation, à côté de l'ancienne : sa barre, sa boucle et son dock tiennent leurs planches à 0,07 % près, et jouent avec le vrai moteur. Le moteur sait qu'un appareil est une surface de contrôle, lui envoie des octets et ramène un clavier dans la gamme. Les scènes s'enchaînent, et le morceau entier s'exporte tel qu'on l'entend, octet pour octet. Les rôles de l'APC mini mk2 et du MiniLab 3 sont écrits et essayés ligne par ligne. Le protocole compte 55 messages. **Aucun appareil n'a été branché, rien n'a été écouté.** Le détail : `mac/PLAN-INTERFACE-FAIT.md`.
- Décidé le 23 décembre 2026 : ton APC mini est la mk2, celle aux pads en couleurs.
- Fait le 23 décembre 2026 : **S65 à S69, S74 et S76**, la deuxième vague. Composer a sa grille pour les cinq pistes, ses gestes, Idées et Doubler ; les accords, leur palette ; la feuille des sons, les 265 sons à écouter dans la boucle ; le départ et la reprise d'un morceau de la DS ; Jouer lit le morceau scène après scène, avec sa matrice, ses faders et le panneau du live (pas encore relié au moteur) ; le rouleau du mode complet ; Sculpter, son fil du son et la page L'essentiel. Chaque lieu tient sa planche, aux écarts dits dans `mac/PLAN-INTERFACE-FAIT.md`. **Rien n'a été écouté ni touché à la main.**
- Fait le 23 décembre 2026 : **S63, S70, S71, S75, S77 à S81, S85 et S86**, la troisième vague. Les douze effets du live sont dans le moteur, et le panneau de Jouer les mène. Exporter a sa feuille : le morceau entier, la boucle ou les pistes. L'APC mini et le MiniLab 3 sont branchés à la nouvelle fenêtre, devant de faux appareils. Le mode complet a tous ses lieux : Jouer et ses treize colonnes, les six pages de Sculpter, Mixer, les sons en grand. Un fût s'écoute seul comme une piste. Le protocole compte 58 messages, le registre 516 réglages. Les écarts : `mac/PLAN-INTERFACE-FAIT.md`. **Rien n'a été écouté, aucun appareil n'a été branché.**
- Fait le 23 décembre 2026 : **S72, S73, S87 et S88**, la quatrième vague. Les pages Contrôleurs, où les appareils dessinés vivent ; chaque geste des planches Contrôleurs joué de deux faux appareils jusqu'au son, par l'app entière et le vrai moteur ; la largeur et le WAV en 16 bits à l'écran ; couper et écouter seul un retour, couper le général, dans le moteur, l'export et Mixer. **Rien n'a été écouté, aucun vrai appareil n'a été branché.**
- Fait le 23 décembre 2026 : **S82**, la bascule. **La nouvelle interface est celle qui s'ouvre** ; le menu Présentation rend l'ancienne, et qui en avait choisi une la garde. L'app entière est essayée avec le vrai moteur, de la carte de la DS au WAV du morceau entier, à la souris et au clavier seul, et la passe complète, sanitaires et ancienne interface compris, est à 0 échec. Le protocole compte 59 messages. **Rien n'a été écouté, aucun vrai appareil n'a été branché.**
- Fait le 23 décembre 2026, sur ton mot : **S83**. L'ancienne interface est retirée (`cadre/`, les écrans d'`ecrans/`, leurs vues et leurs essais) ; `ecrans/` ne garde que la logique que plusieurs lieux partagent. L'interface construite pèse 1 300 Ko au lieu de 1 565, sous la borne de 1 500. **La nouvelle fenêtre n'a pas repris tout ce que l'ancienne faisait** (« Tes décisions »).
- Fait le 23 décembre 2026, à ta demande (« Affiche-le mais refonds-le ») : **S89**. La feuille Importer montre les deux écrans de la DS du projet regardé, côte à côte sous ses sons, à leur taille exacte (256 × 192) ou à la moitié quand la fenêtre est basse : les vrais, tels que la console les rend, sans console dessinée autour. **Pas vu sur un écran Retina ; la planche `grille/Importer` ne les dessine pas encore.**
- C'est à toi : essayer l'app. Ce qu'il y a à y faire à la main est maintenant dans `mac/PLAN-COMPO.md`, « À écouter, à faire à la main » : la liste de ce plan-ci, plus bas, a été écrite pour la fenêtre des quatre lieux. En valent encore ce qui se fait sans elle (`make -C mac midi` avec tes deux appareils, les WAV à écouter de S62, de S63 et de S88) et les écrans de la DS dans Importer (S89).

## Ce qui reste, ce qui change

- **Reste** : le moteur, les trois contrats, le modèle (`src/modele/`), l'état (`etat/atelier.svelte.ts`, le magasin), la coque, le pont, les composants et leurs gestes, les lois que dessinent les écrans. Un projet fait avant s'ouvre tel quel.
- **Change** : le cadre et les écrans. L'ancienne interface est retirée (S83) : il n'y en a plus qu'une.
- **S'ajoute au moteur** : les surfaces de contrôle (S61), les scènes qui s'enchaînent (S62), les effets du live (S63).

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **1 · Composer** | Ouvrir la nouvelle fenêtre et faire un morceau en mode simple : les accords, les cinq pistes, les sons. | S60, S65 à S68 |
| **2 · Jouer** | Les scènes s'enchaînent, les faders, les effets du live à la souris, le morceau entier en WAV. | S62, S63, S69, S70 |
| **3 · Le duo** | L'APC mini et le MiniLab 3 branchés : les pads écrivent et s'allument, le clavier joue, les pads tiennent le live. | S61, S64, S71 à S73 |
| **4 · Le mode complet** | Le rouleau, le déroulé, Sculpter, Mixer, les sons en grand. | S74 à S81 |
| **5 · La bascule** | La nouvelle interface est l'app. | S82, puis S83 sur ton mot |
| **Plus tard** | La BCR32. | S84, quand tu l'as |

## Le bon modèle, le bon effort

Le barème de `mac/PLAN.md`, tel quel. Ici :

| Travail | Modèle | Effort | Fiches |
|---|---|---|---|
| Ce dont toutes les autres dépendent | Fable 5.2 | `high` | S60 |
| Le moteur là où un cas oublié s'entend : le séquenceur, le général | Opus 5.6 | `xhigh` | S62, S63 |
| Ce qu'il faut inventer : les gestes d'un éditeur, les rôles des contrôleurs, ce qu'aucune maquette ne cadre | Opus 5.6 | `high` | S61, S64, S65, S66, S69, S71, S73, S74, S76, S82, S84 à S88 |
| Suivre une maquette avec une logique qui existe déjà | Sonnet 5.6 | `high` | S67, S68, S70, S72, S75, S77 à S81 |
| La mécanique | Sonnet 5.6 | `medium` | S83 |

29 fiches : une en Fable, dix-sept en Opus, onze en Sonnet. Au rythme mesuré jusqu'ici (une fiche moyenne : 1 % de la semaine), un tiers à une moitié de semaine de quota, pilote compris. La jauge fixe le rythme, comme avant ; jamais `max` ; une fiche qui échoue repart un cran au-dessus.

## Les noms convenus

Ce que les fiches attendent les unes des autres. **Depuis S115 (le 25 décembre 2026), ce sont ceux de la fenêtre à deux modes**, et ses modes d'emploi font foi : `src/interface/modes/LISEZMOI.md` (la fenêtre, ses zones, ses tiroirs), `modes/CADRE.md` (lire et changer le projet, poser une feuille, déclarer une vue, écrire un essai), puis `composants/grille/LISEZMOI.md`. Une fiche n'a **aucun fichier commun à modifier**. Les fiches faites, plus bas, gardent les noms d'avant : « Les noms d'avant », à la fin de cette section, dit où chacun est passé.

```
mac/app/src/interface/
  modes/                                   la fenêtre : la barre, les annonces, les actions, les commandes du menu (S100)
  modes/zones/<nom>/Zone.svelte            une zone, trouvée seule : grille, son, pistes, scenes, live
  modes/tiroirs/<nom>/Tiroir.svelte        un tiroir, déplié par-dessus : son (le son en grand), accords, mixage
  modes/tiroirs/son/sculpter/pages/<nom>/  une page du son en grand : essentiel, source, filtres, mouvement, effets, fut
  feuilles/<nom>/Feuille.svelte            une feuille par-dessus : sons, sons-complet, exporter, depart, importer,
                                           manettes, piste, reglages
  <dossier>/vue.ts                         ce qu'une zone, un tiroir ou une feuille compare à sa maquette :
                                           planche, zones, tolérances
  ecrans/<sujet>/                          la logique que plusieurs écrans partagent, sans aucun écran :
                                           batterie, modulation, morceau, pas, son, sonotheque
  etat/modes.svelte.ts (S100)  etat/lieux.svelte.ts (S60)  etat/live.svelte.ts (S69)
  etat/manettes.svelte.ts (S71)  etat/manettes/de-compo.svelte.ts (S111)
  textes/<fiche>.ts                        les textes d'une fiche
mac/app/src/modele/manettes/               les profils des contrôleurs, sans écran (S64)
mac/app/src/modele/manettes/compo/         leurs rôles (S103)
mac/app/essais/app/compo-<nom>.test.ts     les essais de la fenêtre
mac/app/essais/app/grille-<nom>.test.ts    ceux des feuilles et des pages du son
```

- **Ce qui se montre** : deux modes, Compo (la grille, le son, les pistes) et Live (les scènes, le live, les pistes), que Tab échange, et trois tiroirs par-dessus. `etat/modes.svelte.ts` (`modes`) dit le mode, le tiroir déplié et la mise en page ; `etat/lieux.svelte.ts` (`lieux`) garde ce que lisent les feuilles et les contrôleurs : la feuille ouverte, le pas tenu, la mesure regardée, l'accord choisi.
- **Les éléments** de l'interface et leurs teintes sont dans `composants/grille/` (on les importe de `composants/grille`), pas dans `composants/index.ts` ni dans `teintes.css`.
- **La place d'une zone**, à 1440 × 900 : la grille 1080 × 636 à (16, 66), le son 316 × 636 à (1108, 66), les pistes 1408 × 170 à (16, 714). La plus petite fenêtre a 1180 × 760 ; les autres tailles sont dans `modes/LISEZMOI.md`.
- **Dans un essai** : `ouvrirCompo` et `morceauCompo` d'`essais/app/compo.ts`, sur le morceau des planches `compo/…` ; `ouvrirLaGrille(nom)` et `morceau` d'`essais/app/grille.ts` ouvrent la même fenêtre sur le morceau des planches `grille/…`, pour les feuilles et les pages du son. Devant deux faux appareils : `ouvrirCompoDuo` d'`essais/app/compo-duo.ts`. Pour voir une vue : `node outils/galerie.ts --compo <nom>` ou `--grille <nom>`.
- **Un dossier par fiche.** Ce que plusieurs écrans partagent de logique (les lois, les dessins, les états) est dans `ecrans/<sujet>/`, sans aucun écran (son `LISEZMOI.md`).
- **Comparer** : une planche se nomme `grille/Main` (`mac/maquettes/grille/`, 29 photos) ou `compo/Compo` (`mac/maquettes/compo/`, 17). Une zone tient sous 1 % de pixels différents, ou sa tolérance porte sa raison. Toujours regarder l'image.
- **Les codes des messages** : cent fois le numéro de la fiche (S61 : 6100 à 6199).
- **Les textes** dans `textes/`, des mots courts ; les altérations s'écrivent `#` et `b`.
- **Pour la BCR32** (S84) : ses faits sont dans `mac/contrats/MANETTES.md`, « La BCR32 ». Son profil va dans `src/modele/manettes/`, à côté d'`apc.ts` et de `minilab.ts` ; ses rôles dans `src/modele/manettes/compo/` ; ce qui les branche à la fenêtre, dans `etat/manettes/de-compo.svelte.ts`. Sa page est `feuilles/manettes/Bcr.svelte` ; celles du duo, refaites par S112, sont dans `feuilles/manettes/compo/`. Sa seule planche est `grille/Bcr`, dessinée pour la fenêtre des quatre lieux : il n'y en a pas de `compo/…`.

**Les noms d'avant.** Ce que citent les fiches faites, et où c'est depuis S115 (la même table que `mac/CLAUDE.md`, « Compo, repensé », « Depuis S115 ») :

| Dans une fiche faite | Aujourd'hui |
|---|---|
| `fenetre/` : la barre, la boucle, le dock | Retirés. La fenêtre est `modes/` : sa barre, ses annonces, ses actions, les commandes du menu |
| `fenetre/gamme.ts`, `force.ts`, `silences.ts`, la loi de la boucle, la lecture au pas près, le clavier du Mac | `ecrans/morceau/` |
| `lieux/composer/` | `modes/zones/grille/lois/` |
| `lieux/composer-complet/` | `modes/zones/son/tout-regler/` |
| `lieux/accords/` | `modes/tiroirs/accords/palette/` |
| `lieux/jouer/`, `lieux/jouer-complet/` | `modes/zones/scenes/matrice/` et `modes/zones/live/pieces/` ; les colonnes des scènes, `src/modele/colonnes.ts` |
| `lieux/sculpter/`, ses pages | `modes/tiroirs/son/sculpter/` |
| `lieux/mixer/` | `modes/tiroirs/mixage/pieces/` |
| Les rôles de `src/modele/manettes/` (S64) | Retirés : ceux de `src/modele/manettes/compo/` (S103). Les profils sont restés |
| Simple et Complet | Il n'y a plus ces deux modes : Compo et Live |
| Les essais `grille-<lieu>` | Partis avec leur lieu. Ceux qui restent essaient les feuilles et les pages du son, dans la fenêtre à deux modes |

## Les fiches

### Le socle

### S60 · Le socle de la nouvelle interface : Fable 5.2, `high`, L
- Après : rien.
- **La fenêtre** (`fenetre/`) : la barre (le projet et son menu, annuler et refaire, les lieux, lire, garder ● ce qu'on vient de jouer, la position, le tempo, la tonalité, SIMPLE | COMPLET, la place des contrôleurs, Exporter), le lieu choisi, les feuilles par-dessus, le dock (le son et son dessin, précédent, suivant, Changer ; les huit macros en couronnes ; la tranche : Volume, Pano, Écho, Réverbe ; couper, écouter seule), les annonces, les touches du Mac comme dans `cadre/Cadre.svelte`. Un lieu ou une feuille qui manque a sa place vide.
- **La boucle** : la vue d'ensemble que montrent Composer, Accords et Composer complet (la progression, les cinq pistes en miniature, la loupe sur la mesure regardée, la tête de lecture). Choisir une piste ou la progression s'y fait.
- **L'état** (`etat/lieux.svelte.ts`) : le lieu, le mode (à l'app), la feuille ouverte, la mesure regardée, le pas tenu. Il s'ajoute à `atelier` sans rien lui retirer : la piste choisie reste `atelier.piste`, une seule pour l'écran et les contrôleurs.
- **Le choix de l'interface** : `App.svelte` montre l'ancien cadre ou la nouvelle fenêtre ; l'ancienne par défaut. Le menu Présentation en change, un essai aussi.
- **Les éléments** qui manquent à `composants/`, d'après `outils/maquettes_grille_base.py` et la planche `grille/Systeme` : la carte, la couronne, la glissière, le petit fader, le pad dans ses dix états, la touche, la feuille et son voile, le repère d'un contrôleur (les coins blancs et leur étiquette).
- **Les teintes** : `--kick`, `--caisse`, `--charley`, `--encre` de plus. `discret` et `legende` sont plus clairs dans les nouvelles maquettes : ils ne changent que dans la nouvelle fenêtre, pour que l'ancienne reste au pixel près. Un essai les compare à `K` de `maquettes_grille_base.py`.
- **Comparer aux maquettes** : `comparer.ts` connaît le second jeu ; une vue par fichier (`vue.ts`), trouvée seule par la galerie et par un seul essai ; la nouvelle fenêtre posée devant un faux moteur avec **le morceau des maquettes**, un `.atelier` fait de `mac/maquettes/grille/donnees.json`.
- Ce que l'ancienne barre montrait et que la nouvelle n'a pas (INT | EXT, la charge, les voix, la sortie) : rien tant que tout va bien ; un point rouge et sa bulle quand la charge déborde ou que des fils ne sont pas prioritaires ; le reste est dans Réglages.
- À savoir : `brancherReglages` se fait à l'import de `cadre/ecrans.ts` : la nouvelle fenêtre le garde. `document.documentElement.dataset.moteur` reste posé par `App.svelte`. Tu es propriétaire des fichiers communs de l'app pour cette vague.
- Fichiers : `src/interface/fenetre/`, `etat/lieux.svelte.ts`, `composants/` (les éléments neufs et `index.ts`), `teintes.css`, `App.svelte`, `galerie/` et `outils/galerie.ts`, `essais/captures/comparer.ts`, les trois fichiers du menu, `textes/fenetre.ts`, `essais/app/grille-socle.test.ts`.
- Fini quand : la nouvelle fenêtre s'ouvre par le menu et dans un essai ; la barre, la boucle et le dock tiennent leurs zones de `grille/Main` et de `grille/ComposerComplet`, les éléments celles de `grille/Systeme` ; avec le vrai moteur, lire, arrêter, changer le tempo et la tonalité, choisir une piste, tourner une macro et bouger un fader s'entendent et s'annulent ; rien ne sort de la fenêtre à 1180 × 760 ; l'ancienne interface et ses essais n'ont pas bougé ; `fenetre/LISEZMOI.md` dit comment poser un lieu, une feuille, une vue ; `make -C mac essais-app` à 0 échec.

### Le moteur

### S61 · Les surfaces de contrôle : Opus 5.6, `high`, M
- Après : rien. S44 et S49 touchent au moteur en ce moment : fusionne `origin/atelier` dans ta branche avant de finir.
- Aujourd'hui (S40) un clavier joue une piste, ses boutons vont à l'app (`controle_midi`), et l'app n'envoie à un appareil que l'horloge. Il manque :
  - **Une entrée peut être une surface** : ses notes ne jouent rien, elles vont à l'app telles quelles (canal, note, vélocité), avec la pression d'un pad et celle du canal. Un même appareil peut faire les deux : le clavier du MiniLab joue la piste, ses pads (un autre canal) vont à l'app.
  - **Envoyer à un appareil** : des octets MIDI vers la sortie nommée (une note pour allumer un pad, un SysEx court), plusieurs dizaines d'un coup, jamais depuis le fil du son.
  - **Ramener dans la gamme** : les notes d'une entrée ramenées dans la tonalité du morceau avant de jouer (« Hors de la gamme : Ramené »).
  - **Un outil à lancer à la main**, jamais dans un essai : il liste les ports, écrit ce qui arrive pendant quelques secondes, et allume les pads d'un appareil nommé. C'est par lui que tu vérifieras tes appareils.
- À savoir : `midi_coremidi.cpp` n'a jamais ouvert un vrai port. Les messages existants ne changent pas : il en faut de nouveaux (6100 à 6199). Les essais passent par `MidiALaMain` (`essais/lien/regie.h`), à étendre pour noter ce qui est envoyé. Rien dans l'app : `pont/valider.ts` vérifie seul un message ajouté à `messages.json`.
- Fichiers : `moteur/src/materiel/midi*`, `moteur/src/lien/claviers.*` et `moteur_midi.cpp`, `moteur/src/outils/` (l'outil), les contrats (à la fin), `moteur/essais/lien/`, les `LISEZMOI.md` de `materiel` et de `lien`.
- Fini quand : dans un essai, la note d'un pad arrive à l'app avec son heure et ne joue rien, pendant que le clavier du même appareil joue avec le retard mesuré par S40 ; 80 messages envoyés d'un coup arrivent au faux port dans l'ordre, RealtimeSanitizer muet ; les sept modes ramènent juste ; un appareil débranché en plein envoi ne fait rien tomber ; `make -C mac essais-moteur` à 0 échec.

### S62 · Le déroulé : les scènes s'enchaînent : Opus 5.6, `xhigh`, M
- Après : rien.
- Aujourd'hui une scène tourne sur son cycle jusqu'à ce qu'on en lance une autre, et l'export rend un tour de ce qui joue. Les maquettes supposent un morceau : les scènes dans l'ordre, chacune le temps de son cycle (`scene.cycle`), puis la fin.
  - **Lire le déroulé** : depuis une scène, chacune part seule à la fin de la précédente ; après la dernière, la lecture s'arrête, chaque note finie. Une scène lancée à la main part selon `morceau.depart`, et le déroulé continue de là. `transport` ne change pas : il lit la boucle, comme aujourd'hui (c'est ce que fait Composer).
  - **Exporter le déroulé** : le morceau entier, et ses pistes une par une, avec la queue des effets.
  - La position dit où on en est dans la scène et laquelle suit.
- À savoir : les coupures et la scène partagent un même état (`sequence/LISEZMOI.md`). L'égalité avec la DS (`essais/sequence/equivalence.cpp`) ne bouge pas : rien de neuf ne se passe sans le message nouveau (6200 à 6299). Les pistes du côté DS suivent, menées par le séquenceur Atelier.
- Fichiers : `moteur/src/sequence/`, `moteur/src/outils/rendre_projet.cpp`, `moteur/src/lien/` (les messages), les contrats (à la fin), `moteur/essais/sequence/`, leurs `LISEZMOI.md`.
- Fini quand : le déroulé du morceau des maquettes (six scènes, 72 mesures) dure ce que disent ses cycles, à l'échantillon ; son export est, octet pour octet, ce que rend la lecture ; une scène lancée en cours part à sa place et la suite reprend ; un verrou tenu passe une frontière de scène sans rester collé ; l'équivalence avec la DS est intacte ; `make -C mac essais-moteur` à 0 échec.

### S63 · Les effets du live : Opus 5.6, `xhigh`, L
- Après : S49 (elle pose un garde-fou dans le général), S62 (elle touche au séquenceur), S69 (le panneau du live). S86 écrit en même temps dans le séquenceur : garder ce qu'on y change petit et groupé.
- Douze gestes sur tout le morceau, chacun une dose de 0 à 1, jamais écrits dans le projet, jamais annulés, jamais exportés.
  - **Quatre dosés** (les faders) : Filtre, Écho, Réverbe, Distorsion. En bas, ils ne font rien.
  - **Huit tenus** (les pads, la pression dose) : Break (le kick et la basse coupés), Roulement (la caisse roule), Gel (le son se fige), Hachoir (haché en rythme), Bits (écrasé), Flanger (le jet qui passe), Grains (en éclats), Infini (l'écho tourne sans fin).
  - Break et Roulement sont au séquenceur, comme le roulement du Live de la DS (`source/coeur/sequenceur.c`, à lire d'abord) ; les dix autres sont un étage du général, après son fader et devant le coupe-continu et le limiteur, par où passe aussi le son de la console.
  - Les effets existent (`src/effets/`) : l'étage en pose des exemplaires à lui, hors des emplacements du projet, chacun mené par sa seule dose.
- En plus : **la largeur de ce qui sort** (ce que les deux voies ont de commun), dite à l'app pour l'écran Mixer, qui lui garde une place.
- En plus, dans l'app : **le live branché**. S69 a écrit l'état et le panneau (`etat/live.svelte.ts`) : poser `live.auMoteur`, appelé à chaque dose qui change, et `live.remettre()` quand le moteur tombe ; un essai où un pad tenu change le spectre du général et le rend en le lâchant.
- En plus : **le WAV en 16 bits**, que propose la feuille Exporter et que le moteur n'écrit pas (`src/outils/wav.*`) : `format` 2 d'`exporter` et d'`exporter_deroule`, avec un tramage.
- À savoir, de S62 (`S62-deroule.md`) : ce qui joue passe par `Sequenceur::voie_joue`, puis `pas_agit` ; une voie que Break fait taire pendant un déroulé rend ses verrous seule ; `Regie(…, comme_l_export = true)` donne le moteur entier au calcul de l'export : de quoi affirmer « au repos, au bit près ». De S64 : un pad tenu sans appuyer vaut une dose de 0,5, la pression mène à 1.
- À savoir, de S49 : un garde-fou juge chaque lot à la sortie de chaque tranche et au bout du général (`src/noyau/garde.h`, `src/noyau/tranche.cpp`, `src/mixage/maitre.*`) ; un effet neuf doit tout vider dans son `vider()`, et `garde_chaque_effet_se_releve` le vérifie d'office.
- À savoir : un fondu va en S (`mixage/fondu.h`) ; un claquement se cherche en refaisant le geste et en gardant le pire (S46) ; le général retarde tout de 208 trames ; ce qui suit le tempo suit aussi une horloge reçue. Messages : 6300 à 6399.
- Fichiers : `moteur/src/live/` (neuf), son branchement dans le général et le séquenceur (le moins de lignes possible), `moteur/src/lien/`, les contrats (à la fin), `moteur/essais/live/`.
- Fini quand : au repos, la sortie est la même au bit près et aucune empreinte ne change ; le coût au repos ne se mesure pas ; chaque geste, pris et rendu trente fois sous un sinus, claque sous −70 dB ; tout à fond, le plafond du limiteur tient ; les gestes calés tiennent à 87,3, 124 et 174 BPM ; RealtimeSanitizer muet ; un WAV par geste dans `build/ecoute/live/` ; `make -C mac essais-moteur` à 0 échec.

### Les contrôleurs, sans écran

### S64 · Les manettes : les profils et les rôles : Opus 5.6, `high`, L
- Après : rien. Du TypeScript pur (`src/modele/manettes/`), que S71 branche : ses entrées et ses sorties sont des fonctions.
- **Les faits d'abord** : `mac/contrats/MANETTES.md`, ce que chaque appareil envoie et accepte, avec sa source. Ce qui ne se vérifie pas dans une documentation officielle est marqué « à vérifier à la main », et s'apprend dans l'app.
- **Les profils** : l'APC mini mk2 et le MiniLab 3. Quel message est quel bouton ; comment allumer un pad, et la teinte de la palette de l'appareil la plus proche de celle d'une piste.
- **Les rôles**, ceux des planches `grille/Duo`, `Apc`, `Minilab`, `ComposerDuo`, `JouerDuo` et `Manettes`, ligne par ligne : de (ce que l'app montre, ce qui arrive d'une surface) vers (une action, les lumières).
  - L'APC : les pads sont la grille (les pas en Composer, les scènes en Jouer, les notes dans la gamme quand elle est seule) ; à droite, la page de huit pas ou lancer la scène ; en bas, choisir une des huit colonnes ; les neuf faders, les volumes des huit colonnes et le général ; Shift, ce qui est imprimé sur le bouton.
  - Le MiniLab : le clavier joue la piste choisie ; les huit molettes, les macros ; la molette et son écran, le son suivant (Shift : la piste) ; les quatre faders, les quatre effets dosés ; les pads A, les huit effets tenus ; les pads B, les huit scènes ; Shift et un pad : boucle, stop, lecture, garder ●, tap.
  - Ensemble : tenir un pas et jouer une touche pose la note et sa force ; tenir un pas et tourner une molette pose un verrou ; choisir une piste sur l'un, l'autre suit (liés) ou non (indépendants).
  - Sans contrôleur, un seul, les deux : chacun garde son rôle. Une valeur ne saute jamais quand on change de piste (un fader se reprend au passage).
- À savoir, vérifié dans le protocole de l'APC mini mk2 (Akai, v1.0) : les pads sont les notes 0x00 à 0x3F, la 0 en bas à gauche ; les boutons du bas 0x64 à 0x6B (voyants rouges), ceux de droite 0x70 à 0x77 (verts), Shift 0x7A ; les neuf faders sont les contrôles 0x30 à 0x38 ; la vélocité choisit la teinte, le canal la lumière (0 à 6 : de 10 à 100 %, 7 à 10 : pulsé, 11 à 15 : clignotant). **Pas vérifié** : les mots imprimés sous Shift, les modes Drum et Note propres à l'appareil, tous les numéros du MiniLab 3, les couleurs de ses pads et son écran par SysEx, les couronnes de la BCR32. Ton APC mini est la mk2 (confirmé le 23 décembre 2026) ; le profil dit à quel nom de port elle se reconnaît.
- Fichiers : `mac/app/src/modele/manettes/`, `mac/contrats/MANETTES.md`. Rien dans `modele/index.ts`.
- Fini quand : chaque ligne des six planches a son essai, nommé d'après elle ; chaque bouton des deux profils est couvert ; les lumières ne dépendent que de l'état (le même état donne les mêmes octets) ; aucun message, même absurde, ne lève ; la liste de ce qui reste à vérifier à la main est écrite ; `npm test` à 0 échec.

### Le mode simple

### S65 · Composer : Opus 5.6, `high`, L
- Après : S60.
- `lieux/composer/` : l'éditeur d'une piste sous la boucle. Seize pas par mesure ; les rangées selon la piste : les huit fûts (Batterie), huit notes de la gamme (Mélodie), les degrés de l'accord (Basse), les notes de l'accord plaqué (Accords), les pas qui jouent et le sens (Arpège). L'accord qui joue au-dessus. Le panneau : le pas (Force, Durée ou Répéter, Chance) et le motif (Longueur, Swing, Égrener, Sens, Octaves).
- Les gestes : un clic pose ou retire, glisser peint, Option règle la force, tirer un bord allonge ; les flèches, Suppr ; un geste, une annulation. Tout par `atelier.faire` et `atelier.regler`.
- **Idées** propose un motif pour la piste, dans la gamme et sur les accords, semé : le même clic rend la même idée, le suivant une autre ; une idée s'annule d'un coup. **Doubler** recopie le motif à sa suite.
- Aucune note du projet n'est cachée ni changée sans qu'on y touche : une note hors de la gamme ou hors des huit rangées se voit et se déplace (un projet venu de la DS en a). En simple, Swing règle celui du morceau.
- À savoir, de S60 (`S60-socle-interface.md`) : la force d'une note est sa vélocité sur 100 (`fenetre/force.ts` : doux 45, moyen 72, fort 100) ; la gamme est dans `fenetre/gamme.ts` ; le pas tenu s'écrit par `lieux.tenir({ pas, rangee })` ; une grille qui garde les flèches prend `<Pad garde>`. De S64 : les contrôleurs liront la grille d'une piste sous la forme `{ rangees, notes: [{ pas, rangee, duree, force }] }`, les rangées comptées du bas (celle de `miniatureDe`, `fenetre/boucle.ts`) : écris une fonction pure (le projet, la piste) → cette grille, et de quoi montrer une autre octave de la Mélodie.
- Fichiers : `lieux/composer/`, `textes/composer.ts`, `essais/app/grille-composer.test.ts`.
- Fini quand : les vues `grille/Main`, `ComposerMelodie`, `ComposerBasse`, `ComposerArpege` et `ComposerAccords` tiennent leurs zones ; chaque geste est essayé avec de vrais événements, et son annulation ; ce qu'on pose s'entend avec le vrai moteur ; 640 notes à l'écran : moins de 2 ms de calcul par image ; `make -C mac essais-app` à 0 échec.

### S66 · Les accords : Opus 5.6, `high`, M
- Après : S60.
- `lieux/accords/` : ce que montre Composer quand la progression est choisie (`grille/Accord`). Les sept accords de la tonalité ; ceux empruntés au mode parallèle ; « Autre accord » pour tous les autres ; la progression (glisser déplace, tirer un bord allonge, ajouter, retirer) ; la durée ; la couleur (Notes, Renversement, Étalé, Octave) ; le clavier qui montre les notes. Un clic écoute et pose, Option-clic écoute seulement.
- L'harmonie (`harmonie.ts`, sans écran) : les accords de chaque degré dans les sept modes, leurs noms (I, ii, bIII), ce qu'ils valent en `accord.fondamentale` et `accord.qualite`. Les noms d'accords sont ceux d'`etat/accords.ts`.
- À savoir, de S60 : `fenetre/gamme.ts` a déjà les sept modes (`GAMMES`) et `degreDe`, dont la boucle se sert : elle doit dire les mêmes degrés que toi. L'accord choisi : `lieux.accord`, `lieux.choisirAccord(rang)`.
- Fichiers : `lieux/accords/`, `textes/accords.ts`, `essais/app/grille-accords.test.ts`.
- Fini quand : la vue `grille/Accord` tient ses zones ; les sept modes et les douze toniques donnent les bons accords (un essai les écrit tous) ; poser, déplacer, allonger, retirer un accord s'entend et s'annule ; `make -C mac essais-app` à 0 échec.

### S67 · Les sons, la feuille : Sonnet 5.6, `high`, M
- Après : S60.
- `feuilles/sons/` (`grille/Sons`) : les familles et leur compte, la recherche, les caractères, les tuiles (la forme, le nom, deux mots), la fiche à droite (ses huit macros, huit variations et Encore), Annuler, Choisir. Flèches : écouter ; Entrée : choisir. On l'entend dans la boucle sans le charger.
- Tout existe : `modele/sons.ts`, `modele/varier.ts`, `ecrans/sonotheque/` (les sources, l'écoute par `atelier.essayer` et `finirEssai`), `mac/sons/index.json` (`caracteres`, `description`, `forme`). Un kit ne va qu'à la batterie.
- À savoir, de S60 : « Changer » appelle `lieux.ouvrirSons()`, le dé `lieux.ouvrirSons('varier')` ; `lieux.feuille.pour` dit lequel. Le dock montre déjà le son qu'on écoute.
- Fichiers : `feuilles/sons/`, `textes/sons-feuille.ts`, `essais/app/grille-sons.test.ts`.
- Fini quand : la vue `grille/Sons` tient ses zones ; écouter n'écrit rien dans le projet, Annuler rend le son d'avant, Choisir fait une seule annulation ; les 265 sons s'y trouvent ; « Mes sons » y sont ; `make -C mac essais-app` à 0 échec.

### S68 · Le départ et la reprise d'un morceau de la DS : Sonnet 5.6, `high`, L
- Après : S60.
- `feuilles/depart/` (`grille/Depart`) : ce qu'on voit sans projet. Nouveau morceau, Reprendre un morceau de la DS (la carte et son compte), Ouvrir un fichier ; les six derniers morceaux, avec leur tempo, leur tonalité et leur miniature.
- `feuilles/importer/` (`grille/Importer`) : la liste des projets de la carte ou d'un dossier, l'écoute avant de reprendre, ce qui arrive, Tels quels ou Poussés. L'état et les gestes sont ceux d'`etat/import.svelte.ts`, tels quels.
- À savoir : un projet neuf prend le kit de `modele/kit.ts`. Un chemin n'est lu que si l'app l'a donné (les récents en sont). Écouter un morceau récent sans l'ouvrir : si `atelier.essayer` n'y suffit pas, l'ouvrir à la place, et le dire.
- À savoir, de S60 : une feuille qui prend toute la fenêtre exporte `pleine = true` ; personne n'ouvre `depart`, c'est à toi de dire quand (`lieux.ouvrir('depart')`) ; les deux menus « Importer de la DS » ouvrent déjà la feuille `importer`. De S62 : la DS écrit la scène en cours dans les coupures de son fichier ; à l'ouverture d'un morceau qui a plusieurs scènes, remets `tranche.muet` et `fut_jeu.muet` à 0, sinon des pistes manquent partout.
- Fichiers : `feuilles/depart/`, `feuilles/importer/`, `textes/depart.ts`, `essais/app/grille-depart.test.ts`.
- Fini quand : les vues `grille/Depart` et `grille/Importer` tiennent leurs zones ; d'une fausse carte au morceau ouvert dans Composer, dans un essai, avec le vrai moteur ; un projet modifié demande avant de laisser sa place ; `make -C mac essais-app` à 0 échec.

### S69 · Jouer : Opus 5.6, `high`, L
- Après : S60, S62.
- `lieux/jouer/` (`grille/Jouer`) : la matrice (huit scènes, huit colonnes : les cinq pistes, puis Kick, Caisse, Charley), où un clic dit si la colonne joue dans la scène ; les scènes (lancer, nommer, ajouter, retirer, déplacer, leur durée) ; « En ce moment » (la scène, la mesure, celle qui suit, Suivante, quand elle part) ; les faders des huit colonnes et du général, avec Volumes, Panos, Écho, Réverbe, Macros, couper et écouter seule ; la durée du morceau.
- En Jouer, lire lit le déroulé (S62) ; en Composer, la boucle.
- `etat/live.svelte.ts` et le panneau du live (quatre faders, huit pads à tenir), en composant que Mixer et Jouer complet reprennent : l'état et l'image seulement, S70 le branche au moteur.
- À savoir : ce que joue une scène est dans `scene.accords` à `scene.fut8` ; le volume, le pano et les envois d'un fût, dans son module Couleur (`contrats/reglages/batterie.json`) ; ce qu'on entend vraiment, dans `atelier.entendues` et `futsEntendus`.
- À savoir, de S62 (`S62-deroule.md`, à lire en entier) : lire par `lire_deroule { scene, mesure }`, arrêter par `transport` ; `deroule` dit la scène, la mesure, celle qui suit et ce qui reste ; « Suivante » envoie `scene`, et la redemander l'annule ; à l'arrêt, `scene` choisit la scène de la boucle ; une piste coupée le reste d'une scène à l'autre ; propose des durées par multiples de quatre mesures ; ajoute `deroule` à `principal/telemetrie.ts`, à côté de `position`. De S60 : lire, dans la barre, appelle `atelier.basculerLecture()` : c'est là que se branche le déroulé ; le long fader d'une colonne et ses diodes sont à écrire chez toi ; le volume d'un fût est en % (`fut_couleur.volume`). De S64 : la banque des faders et la scène demandée doivent se lire hors du lieu ; isoler un fût n'a pas de réglage au registre.
- Fichiers : `lieux/jouer/`, `etat/live.svelte.ts`, ce qu'il faut d'`etat/atelier.svelte.ts` pour lire le déroulé (toi seule y touches dans cette vague), `textes/jouer.ts`, `essais/app/grille-jouer.test.ts`.
- Fini quand : la vue `grille/Jouer` tient ses zones ; avec le vrai moteur, une scène lancée part à sa mesure, la suivante part seule, couper et écouter seule s'entendent ; nommer, ajouter, retirer, déplacer une scène s'annulent ; `make -C mac essais-app` à 0 échec.

### S70 · Exporter : Sonnet 5.6, `high`, M
- Après : S62, S69. Le live branché est passé à S63 ; le WAV en 16 bits aussi : d'ici là, la feuille propose 24 bits et 32 bits flottants.
- `feuilles/exporter/` (`grille/Exporter`) : le morceau entier, la boucle, ou les pistes une par fichier ; WAV 24 ou 16 bits, 48 ou 44,1 kHz ; où ; la durée de chacun dite d'avance. L'export avance et se termine comme aujourd'hui (`atelier.exporter`, `fichiers.exporter`).
- À savoir, de S62 : le morceau entier est `exporter_deroule` (`quoi` 0 ; ses pistes : 1), la boucle `exporter` avec `mesures` 4 ; `exporter_deroule` nomme un chemin : il passe par `fichiers.exporter`, donc par `principal/canaux.ts`, à compléter ; un fichier par retour qui sonne s'ajoute à ceux des pistes ; le WAV en 16 bits vient de S63 (`format` 2). De S60 : Exporter ouvre la feuille dès qu'elle existe (`fenetre/actions.ts`).
- Fichiers : `feuilles/exporter/`, ce qu'il faut d'`etat/atelier.svelte.ts` et de `principal/canaux.ts` pour l'export du déroulé (S85 touche aussi au premier : y rester petit), `textes/exporter.ts`, `essais/app/grille-exporter.test.ts`.
- Fini quand : la vue `grille/Exporter` tient ses zones ; le WAV du morceau entier dure ce que dit la feuille et vaut celui du moteur, octet pour octet ; `make -C mac essais-app` à 0 échec.

### Les contrôleurs, dans l'app

### S71 · Brancher les manettes : Opus 5.6, `high`, L
- Après : S60, S61, S64, S65, S69.
- `etat/manettes.svelte.ts` : reconnaître un appareil à son port, dire au moteur ce qui est une surface, passer ce qui arrive aux rôles de S64, faire leurs actions par `atelier` (une annulation par geste), envoyer les lumières (seulement ce qui a changé, trente fois par seconde au plus). Sans, un seul, les deux ; liés ou indépendants ; « les pads suivent l'écran » ; la lumière des pads ; « le clavier joue ». À l'app, pas au projet (`localStorage`), redit à chaque moteur neuf, comme les claviers.
- À l'écran : les pastilles de la barre (branché, absent, liés) ; les repères autour de ce que tient chaque contrôleur (`grille/ComposerDuo`, `grille/JouerDuo`) ; la molette du MiniLab écoute le son suivant comme la feuille des sons.
- Tenir un pas et jouer : la note jouée arrive par `note_jouee`.
- À savoir, de S65 (`S65-composer.md`) : `composer.grilleDe(projet, piste)` rend la grille dans la forme de S64, `composer.changerOctave(sens, piste)` l'octave de la Mélodie, `composer.moitie` place le repère de l'APC ; pour l'arpège, ne pas prendre `miniatureDe`. De S69 (`S69-jouer.md`) : lire `live.banque`, `live.moment.scene`, `atelier.demandee` et `live.doses` ; agir par `atelier.lancerScene`, `live.doser` et `isoler` ; les repères de `ComposerDuo` et de `JouerDuo` sont déjà dessinés. De S66 : `poser(accord, seulement)` d'`lieux/accords/actions.ts` écoute et pose.
- À savoir, de S61 (`S61-surfaces.md`, à lire en entier) : `midi_surface`, `midi_gamme`, `midi_envoyer` et `surface_midi` (6100 à 6110), à redire à chaque moteur neuf, avant `midi_lire` ; une molette sans fin doit être dans `controles` ; `note_jouee` arrive jusqu'à 33 ms après le pad : garder le pas 50 ms après son relâché ; débranché, lâcher soi-même les pads, les effets et les pas tenus ; éteindre les pads avant de fermer l'app. De S64 (`modele/manettes/LISEZMOI.md`) : `reconnaitre`, `brancher`, `recevoir`, `suivre` après chaque changement, `lumieres` et `ecartDesLumieres`, `clavier` ; `PetiteApp` montre la boucle entière. De S60 : écrire `lieux.manettes` (`apc`, `minilab`, `bcr`, `lies`, `reperes`), et choisir une piste par `lieux.choisirPiste`.
- Fichiers : `etat/manettes.svelte.ts`, `fenetre/` (les pastilles, les repères : S60 dit où), `textes/manettes.ts`, `essais/app/grille-manettes.test.ts`.
- Fini quand : devant un faux moteur qui a les deux appareils, chaque rôle fait son action à l'écran et les lumières envoyées sont celles attendues, vue par vue ; débrancher et rebrancher en plein geste ne laisse ni note tenue ni pad allumé ; les vues `grille/ComposerDuo` et `JouerDuo` tiennent leurs zones ; `make -C mac essais-app` à 0 échec.

### S72 · Les pages Contrôleurs : Sonnet 5.6, `high`, L
- Après : S71.
- `feuilles/manettes/` : Le duo, APC mini, MiniLab 3, BCR32, Réglages (`grille/Duo`, `Apc`, `Minilab`, `Bcr`, `Manettes`). Les appareils dessinés vivent : un pad allumé sur l'appareil l'est sur le dessin, une touche jouée s'y enfonce.
- En plus des maquettes : sous chaque appareil branché, le dernier message reçu, en clair ; « Un autre appareil MIDI » mène à l'apprentissage d'un bouton, qui existe (Réglages › Claviers).
- À savoir, de S71 (`S71-brancher-manettes.md`, à lire en entier ; `etat/LISEZMOI.md`, « Les contrôleurs ») : lire `manettes.presents`, `utilise`, `reglages`, `reperes` ; changer par `utiliser`, `regler`, `montrerLesReperes`. Un appareil dessiné vit de `manettes.montrees[a]` (ses lumières telles qu'envoyées), de `manettes.etat` et d'`atelier.jeu.notes`. Le dernier message : `manettes.derniers[a]`. Le programme du MiniLab : `etat.minilab.programme` ; en Arturia, dire comment passer en DAW. Une molette du MiniLab n'arrive plus par `controle_midi` : l'apprentissage de Réglages › Claviers ne la voit pas dans la nouvelle fenêtre ; `Reglages.appris` existe pour cela, rien ne l'écrit. Essayer : `FAUX_DUO=1`, comme `grille-manettes.test.ts`, en attendant un fait du journal et pas seulement de l'écran.
- Fichiers : `feuilles/manettes/`, `textes/manettes-pages.ts`, `essais/app/grille-manettes-pages.test.ts`.
- Fini quand : les cinq vues tiennent leurs zones ; chaque réglage de la page Réglages change ce que fait S71, et se retrouve après un redémarrage ; `make -C mac essais-app` à 0 échec.

### S73 · Le duo à l'essai : Opus 5.6, `high`, M
- Après : S70, S71.
- L'app entière, le vrai moteur, deux faux appareils écrits d'avance (`MidiALaMain`) : composer une mesure aux pads, tenir un pas et jouer une touche, tenir un pas et tourner une molette, lancer une scène d'un pad, tenir un effet et le doser à la pression, changer de piste sur l'un et voir l'autre suivre, puis ne plus suivre. Le temps entre un pad et ce qu'il fait, compté en trames du moteur.
- Ce que l'essai trouve se corrige là où c'est, avec son essai ; ce qui dépasse la fiche se liste.
- À savoir, de S61 : `MidiALaMain` a `ports`, `vers_ou`, `jouer`, `jouer_exclusif`, `envois`, `a_chaque_envoi` ; `Regie::noter_les` garde ce que le moteur dit à l'app. Le moteur que lance l'app n'a aucun faux port : lui en donner un, pour le mode d'essai seulement.
- À savoir, de S71 : le relâché d'un pad attend 70 ms (`RETARD_DU_PAD`), calculé et jamais mesuré ; `midi_surface` avant `midi_lire`, et l'extinction des pads dans le même envoi que `au_revoir` (`principal/manettes.ts`), ont été lus dans `serveur.cpp`, pas essayés. `essais/unitaires/duo.ts` a les octets de chaque bouton, et `Lampes`, qui retient ce qu'un appareil montre. De S63 : `live.doser` mène le moteur ; tenir un effet et le doser doit s'entendre.
- Fichiers : `essais/app/grille-duo.test.ts`, `moteur/essais/lien/` (ce qu'il faut de plus aux faux ports), et ce que les corrections touchent.
- Fini quand : chaque geste des planches Contrôleurs est joué de bout en bout et s'entend ; le pire retard d'un pad est dit ; aucun défaut connu sans essai ; `make -C mac essais` à 0 échec.

### Le mode complet

### S74 · Composer complet : le rouleau : Opus 5.6, `high`, L
- Après : S60.
- `lieux/composer-complet/` (`grille/ComposerComplet`) : le rouleau des quatre mesures (les notes de chaque accord teintées sous lui, d'autres pistes derrière, la gamme ou toutes les notes, voir une, deux ou quatre mesures), les outils (choisir, dessiner, effacer), la voie de la force et celle d'un réglage verrouillé, le panneau (plusieurs pas à la fois, leurs verrous, le motif).
- La logique d'édition existe (`ecrans/pas/` : la partition, les gestes, les verrous) : l'importer. Rien en commun avec `lieux/composer/`.
- Fichiers : `lieux/composer-complet/`, `textes/composer-complet.ts`, `essais/app/grille-rouleau.test.ts`.
- Fini quand : la vue tient ses zones ; choisir plusieurs notes, les déplacer, les allonger, régler leur force et poser un verrou se font avec de vrais événements et s'annulent ; un morceau fait en simple s'y ouvre sans rien perdre, et l'inverse ; 640 notes : moins de 2 ms par image ; `make -C mac essais-app` à 0 échec.

### S75 · Jouer complet : le déroulé, treize colonnes : Sonnet 5.6, `high`, M
- Après : S69.
- À savoir, de S69 (`S69-jouer.md`) : `Matrice` (treize colonnes par `COLONNES`), `Tranche`, `General`, `Moment`, `PanneauLive` et `gestes.ts` s'importent de `lieux/jouer/` ; ton lieu doit appeler `atelier.menerLeMorceau()`, sinon lire y lirait la boucle.
- `lieux/jouer-complet/` (`grille/JouerComplet`) : le déroulé en haut (chaque scène à sa durée, glisser déplace), les treize colonnes (les cinq pistes et les huit fûts), la scène choisie (Nom, Mesures, quand elle part, Garder ici, doubler, retirer), les treize faders, le live. Les composants de `lieux/jouer/` s'importent.
- À savoir, de S62 : le moteur ne connaît une scène que par son rang ; déplacée pendant qu'elle joue, la scène en cours devient celle qui a pris ce rang, à la même mesure.
- Fichiers : `lieux/jouer-complet/`, `textes/jouer-complet.ts`, `essais/app/grille-deroule.test.ts`.
- Fini quand : la vue tient ses zones ; « Garder ici » écrit dans la scène ce qui joue à cet instant, en une annulation ; déplacer une scène change l'ordre qu'on entend ; `make -C mac essais-app` à 0 échec.

### S76 · Sculpter : le fil du son, l'essentiel : Opus 5.6, `high`, L
- Après : S60.
- `lieux/sculpter/` : les pistes, le son (précédent, suivant, Varier, Croiser, Garder, DS | ATELIER), **le fil du son** (L'essentiel, Source, Filtres, Ampli, Effets, Sortie, Mouvement : chaque étage montre ce que le moteur y mesure, et mène à sa page), les pages trouvées seules (`pages/<nom>/Page.svelte`), « Ce qui bouge » (les fils, glisser une source sur un réglage pour les lier), le clavier pour essayer.
- La page `essentiel` (`grille/Sculpter`) : les huit macros et ce que chacune fait bouger, puis la source, le filtre et l'enveloppe en une rangée de huit réglages chacun, sous leur dessin.
- La rangée de huit réglages sous un écran, que toutes les pages reprennent, s'écrit ici, avec son mode d'emploi.
- À savoir : `regarder(() => ({ sondes: atelier.piste }))` et `atelier.regards` pour les ondes du fil ; les lois des dessins sont dans `ecrans/son/` ; les gestes d'une cellule, dans `composants/`.
- À savoir, de S60 : les pages sont à trouver par ton lieu ; leurs `vue.ts` le sont déjà.
- Fichiers : `lieux/sculpter/` (sauf les pages des autres), `textes/sculpter.ts`, `essais/app/grille-sculpter.test.ts`.
- Fini quand : la vue `grille/Sculpter` tient ses zones ; chaque réglage de la page s'entend et s'annule ; lier une source à un réglage en glissant pose le fil ; une page qui manque a sa place vide ; `lieux/sculpter/LISEZMOI.md` dit comment écrire une page ; `make -C mac essais-app` à 0 échec.

### S77 · Sculpter : la source, les filtres : Sonnet 5.6, `high`, L
- Après : S76.
- À savoir, de S76 (`S76-sculpter.md`, `lieux/sculpter/LISEZMOI.md`) : la table d'ondes en relief et les harmoniques restent à dessiner ; les réglages des secondes faces de l'ancien écran Son n'ont pas encore de cellule.
- Les pages `source` (`grille/SculpterSource` : les trois oscillateurs et leur onde, la table d'ondes, les harmoniques, le mélange) et `filtres` (`grille/SculpterFiltres` : les deux filtres sur le spectre, avec leurs poignées, et les enveloppes). Les lois et les dessins sont ceux d'`ecrans/son/`.
- Fichiers : `lieux/sculpter/pages/source/`, `pages/filtres/`, `textes/sculpter-source.ts`, leur essai.
- Fini quand : les deux vues tiennent leurs zones ; chaque réglage du registre que montrait l'écran Son a sa cellule ici ou dans une page nommée ; `make -C mac essais-app` à 0 échec.

### S78 · Sculpter : le mouvement, les effets : Sonnet 5.6, `high`, L
- Après : S76.
- Les pages `mouvement` (`grille/SculpterMouvement` : les LFO, l'enveloppe, la table des fils) et `effets` (`grille/SculpterEffets` : la chaîne des huit emplacements, l'égaliseur en grand). La logique est celle d'`ecrans/modulation/` et d'`ecrans/effets/`.
- À savoir : il y a quatre LFO et un suiveur dans le moteur, la maquette en dessine trois : aucun ne doit devenir inaccessible. De S76 : la batterie a aussi ses pages `mouvement` et `effets`, sans LFO ni enveloppes.
- Fichiers : `lieux/sculpter/pages/mouvement/`, `pages/effets/`, `textes/sculpter-mouvement.ts`, leur essai.
- Fini quand : les deux vues tiennent leurs zones ; poser, déplacer, retirer un effet et un fil s'entendent et s'annulent ; les 25 effets se posent ; `make -C mac essais-app` à 0 échec.

### S79 · Sculpter : la batterie : Sonnet 5.6, `high`, M
- Après : S76.
- À savoir, de S76 : le fût choisi est `choix.fut` ; `lieux/sculpter/LISEZMOI.md` dit comment ouvrir ta page dans un `vue.ts`.
- La page `fut` (`grille/SculpterFut`) : le kit en bandeau, la frappe dessinée (le corps, la claque, le bruit, la chute de la note), ses quatre rangées. La logique est celle d'`ecrans/batterie/`.
- Fichiers : `lieux/sculpter/pages/fut/`, `textes/sculpter-fut.ts`, son essai.
- Fini quand : la vue tient ses zones ; les huit fûts et leurs modèles se règlent, un fût de la DS tel quel dit ce qui ne s'applique pas ; `make -C mac essais-app` à 0 échec.

### S80 · Mixer : Sonnet 5.6, `high`, L
- Après : S69. La largeur de la sortie attend S63 : sa place reste, vide et dite.
- À savoir, de S69 : `PanneauLive`, `LongFader` et `Diodes` s'importent de `lieux/jouer/` ; à toi de dire si lire y lit le morceau. De S76 : l'étage Sortie de Sculpter mène à ton lieu.
- `lieux/mixer/` (`grille/Mixer`) : les huit tranches (le spectre, la chaîne d'effets, les envois et le pano en couronnes, un long fader et ses crêtes, couper, écouter seule), le live, la sortie (l'intensité au fil du morceau, la crête, ce que retient le limiteur, la largeur), exporter. La logique est celle d'`ecrans/mixage/`.
- Fichiers : `lieux/mixer/`, `textes/mixer.ts`, `essais/app/grille-mixer.test.ts`.
- Fini quand : la vue tient ses zones ; chaque fader, envoi et bascule s'entend et s'annule ; l'intensité se trace pendant le déroulé ; `make -C mac essais-app` à 0 échec.

### S81 · Les sons, en grand : Sonnet 5.6, `high`, M
- Après : S67.
- À savoir, de S67 (`S67-sons.md`) : `ChoixDeSon` tient tout l'état, avec `choix.ts`, `formes.ts` et les composants `Forme`, `Familles`, `Tuiles` et `Fiche`, à importer de `feuilles/sons/`. De S76 : « Croiser », dans Sculpter, ouvre la feuille des sons avec `'croiser'`, que personne ne lit encore.
- `feuilles/sons-complet/` (`grille/SonsComplet`) : ce qu'ouvre « Changer » en mode complet. Les familles, les tuiles, la carte des sons, Varier et Croiser sur le même écran. Ce que `feuilles/sons/` a fait s'importe ; la carte et Croiser viennent d'`ecrans/sonotheque/`.
- Fichiers : `feuilles/sons-complet/`, `textes/sons-complet.ts`, son essai.
- Fini quand : la vue tient ses zones ; Varier, Croiser et Garder font ce qu'ils font dans la Sonothèque ; `make -C mac essais-app` à 0 échec.

### Ce que la deuxième vague demande

### S85 · Les retouches du socle : Opus 5.6, `high`, M
- Après : S65 à S69, S74, S76.
- Ce que les sept fiches ont demandé hors de leur dossier, dans les fichiers communs :
  - `fenetre/Barre.svelte` : une entrée du menu du projet qui ouvre le départ (`ouvrirLeDepart()`, de `feuilles/depart/`) ; sans elle, il ne s'ouvre qu'au lancement.
  - `etat/atelier.svelte.ts` : retenir un « abandonner », pour que le départ ne redemande pas. `principal/fichiers.ts` et `pont/api.ts` : la date des récents, et une lecture qui ne change pas leur ordre.
  - `fenetre/boucle.ts` : `miniatureDe` compte l'arpège comme le moteur (il n'avance que sur les pas qui jouent), pour que la boucle et la grille disent la même chose ; la loupe entoure une, deux ou quatre mesures, selon ce que montre le rouleau ; ses miniatures coûtent moins quand tout un motif change (1,6 ms par image aujourd'hui). La tête de lecture (`Boucle.svelte`, déplacée par `style:left`) coûte 0,7 ms par image à elle seule : la rendre moins chère ; la mener par `transform` n'a rien gagné à l'essai de S65.
  - `fenetre/gamme.ts` : le quatrième degré du lydien se dit « #iv ». `etat/prises.svelte.ts` : de quoi écouter une note ou un accord sans allumer ● pendant la lecture (S66 le contourne). Une piste coupée dont on écoute une note : le dire.
  - Les `LISEZMOI.md` d'`essais/app` et d'`essais/unitaires` : une ligne par essai de la vague.
- Fichiers : ceux-là, et leurs essais. S70 touche aussi à `etat/atelier.svelte.ts` : y rester petit.
- Fini quand : chaque point a son essai ; les vues de la vague tiennent toujours leurs zones ; `make -C mac essais-app` à 0 échec.

### S86 · Isoler un fût : Opus 5.6, `high`, S
- Après : S69.
- Une piste isolée joue même dans une scène qui ne la joue pas ; un fût isolé, non : il manque `fut_jeu.solo` au registre. L'ajouter (à la fin du module « Jeu du fût », puis `make -C mac figer`), l'apprendre au séquenceur (l'écoute seule l'emporte sur la scène et sur le muet, pour un fût comme pour une piste) et à la console DS pour ses trois fûts, puis s'en servir dans `lieux/jouer/gestes.ts`, où S69 isole aujourd'hui un fût en coupant les autres.
- En plus : les cinq messages vers le moteur de S61 et de S62 (`midi_surface`, `midi_gamme`, `midi_envoyer`, `lire_deroule`, `exporter_deroule`) manquent à `moteur/essais/fuzz/messages.cpp` (`un_message`) : les y ajouter, avec le tien s'il y en a un.
- À savoir : S63 écrit en même temps dans le séquenceur : garder ce qu'on y change petit et groupé. L'égalité avec la DS (`essais/sequence/equivalence.cpp`) ne bouge pas. De S44 : ni `{@html}` ni `innerHTML` dans la page ; l'environnement ne se lit que par `env()` de `src/principal/mode.ts`.
- Fichiers : `mac/contrats/reglages/pas.json` et ses `figes/`, `moteur/src/sequence/`, `moteur/src/lien/`, leurs essais, `lieux/jouer/gestes.ts` et son essai.
- Fini quand : un fût isolé s'entend seul dans une scène qui ne le joue pas, dans la boucle et dans le déroulé ; l'export le suit ; un projet d'avant s'ouvre tel quel ; `make -C mac essais-moteur` à 0 échec.

### Ce que la troisième vague demande

### S87 · Les raccords de la troisième vague : Opus 5.6, `high`, M
- Après : S63, S70, S71, S75 à S81, S85, S86.
- Ce que les fiches ont laissé hors de leur dossier, une fois ensemble. Chacun est petit ; un commit chacun.
  - **La largeur dans Mixer** : `live.commun` (`etat/live.svelte.ts`) existe depuis S63, −1 à 1, `null` tant que le moteur n'a rien dit (mono). La montrer dans `lieux/mixer/Sortie.svelte` : `S80-mixer.md`, « Brancher la largeur », en lisant `live.commun` au lieu du magasin ; l'essai « la sortie… » y attend encore « pas encore mesurée ». `largeur` se regroupe aussi dans `principal/telemetrie.ts`, à côté de `niveaux`.
  - **Le WAV en 16 bits**, `format` 2 : une ligne dans `textes/exporter.ts` (`EXPORTER.formats`), l'essai qui refuse le format 2 passe à 3 (`S70-exporter.md`) ; dans Mixer, ôter `grises={[1]}` ou le segment entier (`S80-mixer.md`).
  - **La bande de modulation** des pages Effets et Fût : `lieux/sculpter/Reglage.svelte` lit « @rang » depuis la suite de S76 ; retirer les contournements, `valeur` et `changer` dans `pages/effets/` (`S78-sculpter-mouvement.md`), `porteUnFil` dans `pages/fut/Page.svelte` (`S79-sculpter-fut.md`), et leurs essais.
  - **Isoler un fût** sur la page du fût : `fut_jeu.solo`, à la seconde face de la couleur, à côté de « Couper ».
  - **Écouter sans garder** : `lieux/accords/ecoute.ts` appelle `atelier.prises.ecarter` et perd son contournement, `prises.ts` compris ; la note qu'on entend en posant un pas, dans `lieux/composer/`, prend la même ligne. `feuilles/depart/recents.ts` lit par `fichiers.regarder` au lieu de `rouvrir` (`S85-retouches-socle.md`, « Ce que les lieux et les feuilles doivent changer »). Leurs `LISEZMOI.md` suivent.
  - **La seconde face d'une rangée** : `Rangee`, de Sculpter, n'a pas de place pour son bouton ; `pages/source/Suite.svelte` le pose sous le nom. Lui en donner une, et la prendre dans `source` et `filtres` (S77).
  - **Une page qui plante pendant qu'un effet du live est tenu** : elle se recharge, et l'effet reste tenu dans le moteur. Le remettre au repos dans le moteur, sans qu'un autre projet ouvert le fasse aussi : S63 a voulu qu'une dose passe d'un morceau à l'autre (`moteur/src/live/LISEZMOI.md`).
- Fichiers : ceux-là, et leurs essais.
- Fini quand : chaque point a son essai ; les vues touchées tiennent leurs zones, sans `permis` de plus ; `make -C mac essais-app` à 0 échec, et `make -C mac essais-moteur` pour le dernier point.

### S88 · Couper et écouter seule un retour ou le général : Opus 5.6, `high`, S
- Après : S80. À côté de S87 : elle ne touche à `lieux/mixer/` que dans `Tranche.svelte` et `gestes.ts`, S87 que dans `Sortie.svelte`.
- Le moteur ignore le muet et l'écoute seule des tranches 5 à 7 (`moteur/src/noyau/atelier.cpp` : `retour.rendre(ctx_, &ecoutes_, true)`, et de même le général) : l'Écho coupé sonne encore. Mixer grise donc ces six boutons ; l'ancienne interface les montre, sans effet.
- Couper un retour le fait taire, sa queue comprise, sans claquer. L'écouter seul fait taire le son direct des pistes, qui continuent de l'alimenter. Couper le général coupe tout ; l'écouter seul ne veut rien dire : dire dans la bulle pourquoi il reste grisé, ou retirer le bouton. L'export suit, comme pour une piste.
- Ensuite, dans l'app : ôter `disabled={!piste}` de `lieux/mixer/Tranche.svelte`, rendre `atelier.basculer` à `gestes.ts` pour ces tranches, et l'essai « bascules » (`S80-mixer.md`, « Manqué »).
- À savoir : une piste coupée et une piste écoutée seule ne changent pas de sens ; un fondu va en S (`mixage/fondu.h`) ; `EcouteDesFuts` (`lien/projet.h`, S86) passe avant le mixage.
- Fichiers : `moteur/src/noyau/`, `moteur/src/mixage/`, leurs essais et leurs `LISEZMOI.md`, `lieux/mixer/{Tranche.svelte,gestes.ts}`, `essais/app/grille-mixer.test.ts`.
- Fini quand : chaque retour coupé puis rendu s'entend au vrai moteur et s'annule, claque sous −70 dB sur trente gestes ; au repos, aucune empreinte ne change ; l'export le suit ; RealtimeSanitizer muet ; `make -C mac essais-moteur` à 0 échec.

### La fin

### S82 · L'app entière à l'essai, la bascule : Opus 5.6, `high`, L
- Après : tout ce qui précède.
- Les parcours de l'app entière (`essais/app/parcours.ts`) refaits pour la nouvelle fenêtre, avec le vrai moteur : de la carte au WAV du morceau entier, un geste dans chaque lieu, simple puis complet, fermer et rouvrir. Tout au clavier ; la plus petite fenêtre ; l'état d'écran gardé avec le projet ; Réglages (la sortie, l'horloge, les claviers) aux éléments nouveaux.
- Puis la bascule : la nouvelle interface s'ouvre par défaut, le menu Présentation rend l'ancienne. Le paquet : `make -C mac essais-paquet`.
- À savoir, de S60 : l'interface par défaut se change dans `etat/lieux.svelte.ts` ; ⌘1 à ⌘6 ne font rien dans la nouvelle fenêtre ; `essais/app/grille.ts` a les pendants de `piste`, `onglet` et `mixage` de `parcours.ts`. De S75 : une scène déplacée pendant qu'elle joue ne fait pas suivre la lecture, le moteur ne connaissant les scènes que par leur rang. De S85 : toute note jouée sur une piste qu'on n'entend pas s'annonce une fois (`fenetre/silences.ts`), à Jouer aussi ; à couper là si c'est trop en live. De S73 (`S73-duo-essai.md`) : `ouvrirLeDuo` d'`essais/app/faux-ports.ts` donne l'app entière, le vrai moteur et les deux faux appareils ; un pad met 32 ms au pire à atteindre le moteur, dont deux lots de 17 : laisser `surface_midi` partir sans attendre le sien (`principal/telemetrie.ts`, `pont/regroupeur.ts`) en ôterait jusqu'à 17, à essayer. De S72 : une touche jouée sur une autre piste que celle montrée ne s'enfonce pas sur le dessin du MiniLab.
- La passe complète n'a encore jamais tourné sur l'ensemble des vagues, la CI étant sans machine : `make -C mac essais`, sanitaires et ancienne interface compris, est à cette fiche. Un échec qui vient d'une fiche passée se corrige ici.
- Fichiers : `essais/app/`, `App.svelte`, `ecrans/reglages/`, ce que les défauts trouvés touchent.
- Fini quand : tous les parcours passent sur la nouvelle fenêtre ; chaque défaut trouvé est corrigé avec son essai, ou listé ; `make -C mac essais` à 0 échec.

### S83 · Retirer l'ancienne interface : Sonnet 5.6, `medium`, M
- Après : S82, et **sur ton mot seulement**, quand tu auras essayé la nouvelle.
- Retire `cadre/`, ce qui n'est plus importé d'`ecrans/`, leurs vues de la galerie et leurs essais ; garde ce que la nouvelle interface en importe, rangé à sa place. Le pilote retire les anciennes maquettes (`mac/maquettes/*.png`, `outils/maquettes_mac*.py`) et met à jour la carte de `mac/CLAUDE.md`.
- À savoir, de S60 : la nouvelle fenêtre importe de l'ancienne `cadre/Reglable.svelte`, `cadre/clavierMac.ts`, `cadre/ecrans.ts` (qui branche les réglages), `ecrans/sonotheque/` et `ecrans/reglages/`. De S82 : `feuilles/reglages/` importe `sortie.svelte.ts`, `ecriture.ts`, `claviers.ts` et `ouvert.svelte.ts` d'`ecrans/reglages/`, où `commandes.ts` reste commun ; le menu de l'ancienne (`A_L_ANCIENNE`) et le canal `menu:interface` partent avec elle. L'interface construite pèse 1 565 Ko, au-dessus de la borne de 1 500 d'`outils/construire.mjs` : elle porte les deux, à revoir ensuite.
- Fini quand : plus rien n'importe un fichier retiré ; `make -C mac essais` à 0 échec ; le paquet se construit.

### S84 · La BCR32 : Opus 5.6, `high`, M
- Après : S73, et **quand tu l'as sous la main**.
- Son profil et ses rôles (`grille/Bcr`) : la première rangée de boutons choisit, la seconde coupe, quatre pages, trente-deux molettes pour le son entier, par rangées de huit ; sa page dans Contrôleurs. Ce que ses couronnes acceptent de l'app n'est pas vérifié : l'outil de S61 le dira, l'appareil branché.

### S89 · Les écrans de la DS dans la feuille Importer : Fable 5.2, `xhigh`, S
- Après : S83. Ajoutée le 23 décembre 2026, à ta demande : l'aperçu de la console (S28) n'était montré que par l'ancien écran Importer, parti avec S83.
- `feuilles/importer/Apercu.svelte` : sous les cinq sons du projet regardé, « Sur la DS » et les deux écrans côte à côte, celui du haut à gauche, chacun dans un cadre de la nouvelle interface. Ce sont ceux que rend `atelier-apercu`, sans lissage : rien n'est redessiné. Deux tailles exactes, 256 × 192 ou 128 × 96 ; quand la place manque, les lignes des sons se tassent d'abord.
- Faite : le détail et les mesures sont dans `mac/PLAN-INTERFACE-FAIT.md`.

## À écouter, à faire à la main

Les sessions mesurent, elles n'entendent pas et ne branchent rien.

- Après S60 : `make -C mac lancer`. Lire, changer de piste, tourner une macro, bouger un fader ; les trois feux de macOS sur la nouvelle barre.
- Après S61 et S64, l'app fermée et tes deux appareils branchés : `make -C mac midi` (le nom exact des ports), `make -C mac midi QUOI="ecouter 60"` (presser chaque bouton une fois, et garder le texte), `make -C mac midi QUOI="allumer apc"` (les pads s'allument, puis s'éteignent). Ce qu'il faut y lire : les deux listes à la fin de `mac/contrats/MANETTES.md`, six points pour l'APC, neuf pour le MiniLab.
- Après S62 : `mac/build/ecoute/deroule-maquettes.wav`, le morceau des maquettes, ses six scènes à la suite.
- Après S63 : `mac/build/moteur/atelier-essais --ecoute mac/build/ecoute live` (deux à trois minutes) écrit treize WAV dans `mac/build/ecoute/live/`. Garder, régler ou changer chacun des douze gestes.
- Après S65 à S68 : faire un morceau en mode simple, à la souris.
- Après S71 : composer et jouer avec les deux appareils. La latence au doigt, les teintes des pads, un fader qui se reprend au passage. D'abord, les deux appareils branchés à la nouvelle fenêtre : sont-ils reconnus (les pastilles de la barre), le MiniLab est-il dans son programme DAW (sinon Shift et le pad 3), les pads s'éteignent-ils à ⌘Q, et un pas tenu pendant qu'on joue une touche prend-il sa note.
- Après S65 à S69, S74 et S76 : dans la nouvelle fenêtre, poser des notes dans chaque piste, cliquer Idées, changer un accord, choisir un son, passer à Jouer et lire le morceau ; en complet, le rouleau et Sculpter. Dire ce qui gêne.
- Après S88 : `mac/build/moteur/atelier-essais --ecoute mac/build/ecoute couper`, un retour coupé, rendu, écouté seul.
- Après S82, à faire en premier : `make -C mac lancer`, reprendre un morceau de la DS, passer à Jouer en complet, lire, puis déplacer la scène qui joue. Réglages › Son, ta carte ; Réglages › Claviers, EXT et une vraie horloge ; ⌘1 à ⌘5 au clavier (les essais choisissent les entrées du menu, ils ne pressent pas les touches).
- Après S89 : reprendre un morceau de la DS et regarder ses deux écrans sous ses sons, sur ton écran (les essais ne voient pas le Retina), dans une fenêtre haute puis dans la plus petite.

## Tes décisions

| Quoi | Avant | En attendant |
|---|---|---|
| Les quatre effets des faders, les huit des pads | L'écoute de S63 | Filtre, Écho, Réverbe, Distorsion ; Break, Roulement, Gel, Hachoir, Bits, Flanger, Grains, Infini |
| Ce que propose « Idées » | L'essai de S65 | Un motif semé, dans la gamme et sur les accords |
| En Jouer, lire joue le morceau, scène après scène | S69 | En Composer, lire joue la boucle ; un morceau venu de la DS s'enchaîne de même |
| Ce que fait la tonalité | Quand tu veux | Elle dit la gamme : les rangées, les accords proposés, le clavier ramené. Elle ne déplace pas ce qui est écrit ; tout transposer avec elle serait une fiche de plus |
| En Jouer, une piste coupée le reste d'une scène à l'autre | L'essai de S69 | Choix de S62 : sinon elle reviendrait seule à la scène suivante. Dans la boucle de Composer, une scène remplace les coupures, comme sur la DS |
| Écouter un des derniers morceaux, au départ | Quand tu veux | Choix de S68 : il s'ouvre, puis joue. L'écouter sans l'ouvrir serait une fiche de plus |
| Le volume d'un fût, en Jouer | Quand tu veux | En %, l'unité du registre ; la planche l'écrit en dB |
| Le Roulement, quand une autre piste du côté DS est écoutée seule | L'écoute de S63 | Il se tait : la console écarte elle-même la batterie. Du côté Atelier il s'entend, comme sur la DS |
| La durée du WAV du morceau entier | L'essai de S70 | La feuille annonce les scènes (2 min 19) ; le fichier dure quelques secondes de plus, la queue des échos et des réverbes (143,5 s pour 139,4) |
| La stéréo des oscillateurs 2 et 3, en unisson « Voix » | Quand tu veux | Elle ne fait rien (S77) : le moteur ne lit que celle du premier. La page La source les grise ; à confirmer que c'est voulu |
| Le WAV en 32 bits flottants | Quand tu veux | Choix de S87 : il ne se propose que pour les pistes, ou s'il est déjà choisi ; la planche n'a que 24 et 16 bits |
| Entendre un pas qu'on pose pendant la lecture | L'essai de Composer | Il se tait, la boucle le joue à son tour. Le faire sonner aussitôt est une ligne (S87) |
| Un projet où l'ancienne interface a coupé, ou écouté seul, l'Écho, la Réverbe ou le Général | Quand tu en rouvres un | Ces boutons ne faisaient rien ; ils font maintenant taire ce qu'ils disent (S88). Un clic les relâche |
| La place d'une annonce | L'essai de l'app | En haut, elle cache six secondes l'en-tête de Sculpter, ou le nom de quatre tranches de Mixer ; elle laisse passer les clics |
| « La DS joue ce son… », dans Sculpter | L'essai de Sculpter | Il couvre l'onde d'Ampli et une part de Filtres et d'Effets dans le fil du son |
| L'import de plusieurs projets d'un coup | Quand tu veux | Parti avec l'ancienne (S83) : la feuille Importer en prend un ; l'état sait encore en prendre plusieurs |
| Apprendre un bouton MIDI par clic droit sur une macro du dock | Quand tu veux | Parti avec l'ancienne : Réglages › Claviers l'apprend |
| Le compte des voix dans la barre | Quand tu veux | Parti avec l'ancienne : la barre n'en montre pas |
| La place des écrans de la DS dans Importer | L'essai de l'app | À 1440 × 900 c'est serré : 7 à 8 pixels au-dessus et en dessous des écrans (S89). Tasser un peu les lignes des sons dans la planche donnerait de l'air |
| Exporter « Morceau » | L'essai de S70 | Il rend le morceau déroulé ; l'ancien bouton rendait la boucle, que la feuille propose à part |
| La pastille d'alerte de la barre | Quand tu veux | Elle pousse des boutons de 10 px en apparaissant : noté en `it.fails` dans `essais/app/fils.test.ts` |
| La BCR32 | Quand tu l'as | Sa page existe, son profil attend |

## Lancer la suite

Le pilote de ce plan : la session qui l'a écrit, ou celle à qui tu dis « Lance la suite de `mac/PLAN-INTERFACE.md` ». Il suit « Lancer la suite » de `mac/PLAN.md`, avec ceci en plus :

- **Les essais, allégés** (ta demande du 23 décembre 2026 : aller plus vite). Une session ne passe que les essais de ce qu'elle touche. À la fusion, le pilote passe les contrats, les essais du moteur tels quels si le moteur a changé, `npm run verifier`, `npm test` et les essais `grille-*` de l'app, regarde les captures, puis pousse. La passe complète (les sanitaires, l'app entière) est celle de la CI de GitHub, à chaque push d'`atelier` : le pilote la relit à la fusion suivante, et ce qu'elle trouve se corrige alors.
- Dans un « Fini quand », « `make -C mac essais-app` à 0 échec » se lit donc : `npm run verifier`, `npm test`, tes essais `grille-*` et celui des vues ; « `make -C mac essais-moteur` à 0 échec » : `atelier-essais` tel quel, et tes propres essais sous RealtimeSanitizer si tu touches au fil du son.
- **Deux pilotes fusionnent dans `atelier`** (celui de `mac/PLAN.md` finit S44, S49, S48 et S45). Avant chaque fusion : `git fetch`, puis `git log origin/atelier..atelier` et l'inverse. Jamais `git branch -f atelier` : avancer par une fusion, et pousser aussitôt.
- Ce plan a ses fichiers : `mac/PLAN-INTERFACE.md` et, à faire à la première fusion, `mac/PLAN-INTERFACE-FAIT.md`. Il ne touche à `mac/PLAN.md` et à `mac/CLAUDE.md` que pour y ajouter.
- **La CI n'a rien jugé depuis la première vague**, faute de machine chez GitHub (« The job was not acquired by Runner »). La passe complète a été faite ici, par S82, sur le code fusionné. Tant que la CI est sans machine, elle se refait ici après une vague qui touche au moteur.
- Une maquette retouchée : `make -C mac maquettes-grille`, regarder, committer les photos. Deux sont à retoucher, d'après S65 : l'arpège, qui n'avance que sur les pas qui jouent (`grille/ComposerArpege`), et le degré « 5b », qui est la quinte grave, pas une quinte bémol. De S85 : l'accord de D n'a que trois notes ; refaite, la boucle doit revenir de 0,77 à 0,00 %. De S82 : dans `grille/ComposerComplet`, « 1,9 kHz » touche le bord du panneau, et l'app l'a suivie. De S89 : `grille/Importer` ne dessine pas les écrans de la DS ; ce qu'il faut y dessiner est dans `mac/PLAN-INTERFACE-FAIT.md`, et le `permis` de leur zone (3 %, `feuilles/importer/vue.ts`) redescend une fois la planche refaite.
- Les notes de passage (une par fiche, de `S60-socle-interface.md` à `S86-isoler-fut.md`) sont dans le dossier de notes que l'app partage entre les sessions liées : la consigne d'une fiche nomme celles qu'elle doit lire.
- La consigne d'une session : « Fais la fiche Sxx de `mac/PLAN-INTERFACE.md` », ce qu'il faut lire d'abord (`mac/CLAUDE.md`, sa fiche, « Les noms convenus », ses planches de `mac/maquettes/grille/`, `modes/LISEZMOI.md` et `modes/CADRE.md`), ses fichiers, son « Fini quand », la règle de git, ce que doit dire son message de fin.

- [x] S60 · [x] S61 · [x] S62 · [x] S64
- [x] S65 · [x] S66 · [x] S67 · [x] S68 · [x] S69 · [x] S74 · [x] S76
- [x] S63 · [x] S70 · [x] S71 · [x] S75 · [x] S77 · [x] S78 · [x] S79 · [x] S80 · [x] S81 · [x] S85 · [x] S86
- [x] S72 · [x] S73 · [x] S87 · [x] S88
- [x] S82
- [x] S83 · [ ] S84 · [x] S89
