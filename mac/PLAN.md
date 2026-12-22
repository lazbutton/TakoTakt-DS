# Plan : de rien à TakoTakt Atelier

Chaque fiche ci-dessous est une session Claude Code. Elle part de la branche `atelier` dans son propre worktree, travaille sur sa branche, committe et la pousse. Le pilote (la session qui lance les autres) vérifie son travail, le fusionne dans `atelier`, pousse, puis lance ce qui en dépend. `main` ne bouge pas : c'est toi qui y fusionnes `atelier`, quand tu veux. Ce qui est fait passe dans `mac/PLAN-FAIT.md`.

Les technos et leurs raisons : `mac/TECHNOS.md`. Les maquettes : la toile « TakoTakt Atelier — maquettes de la version Mac » (`outils/maquettes_mac.py`). Les règles que suit toute session : `mac/CLAUDE.md`.

## Où on en est (22 décembre 2026)

- Fait : les maquettes (huit écrans et la planche de style), le choix des technos, mesuré sur un prototype jetable.
- Décidé le 22 décembre 2026 : construire toute l'app, les sessions lancées à mesure, en committant et en poussant.
- Rien de l'app n'est encore codé.

## Les jalons

| Jalon | Ce que tu peux faire | Après |
|---|---|---|
| **A · Elle joue** | L'app se lance, lit la carte de la R4, importe un projet et le joue avec le son exact de la DS. Enregistrer, exporter un WAV. | S00 à S05 |
| **B · Le son Atelier** | Le nouveau moteur joue les sons de la DS, plus propres. Le bouton DS / Atelier compare. L'écran Son règle tout. | S06, S07, S10 à S14, S20 |
| **C · Effets et mixage** | Les 25 effets, les retours, le général, l'export fin. Les écrans Pas, Modulation, Batterie, Effets, Mixage. | S15 à S19, S21 à S25 |
| **D · Les sons** | La sonothèque : 200 sons, la carte, Varier, Croiser. | S26, S30 à S34 |
| **E · Prête à sortir** | Claviers MIDI, charge tenue, app essayée de bout en bout, DMG, dépôt prêt à s'ouvrir. | S27, S28, S40 à S45 |

Le jalon A arrive vite parce qu'il reprend le code de la DS tel quel. Il reste utile ensuite : c'est le côté DS du bouton DS / Atelier, et la référence de tous les essais.

## Combien ça coûte

D'après le barème de l'app TakoTakt (S : 1 à 2 % du quota de la semaine, M : 3 à 5 %, L : 6 à 10 %), les 38 fiches pèsent **deux à trois semaines de quota**. C'est une estimation : le pilote relève la jauge avant et après chaque vague, et la première vague donnera le vrai barème.

**C'est la jauge qui fixe le rythme.** Le pilote ne lance une fiche que si la jauge de la semaine laisse sa taille plus 10 %. Sinon il s'arrête et le dit.

### Le bon modèle, le bon effort

| Travail | Modèle | Effort |
|---|---|---|
| Ce dont tout dépend (les contrats, l'ossature du moteur) ; le cœur du son, là où il faut l'état de l'art ; la tenue du temps réel | Fable 5.2 | `high` |
| Le moteur, module par module ; le socle de l'interface ; ce qu'il faut inventer | Opus 5.6 | `high` |
| Là où tout tient à des cas faciles à oublier : le rappel du son, l'équivalence avec la DS, le limiteur, la sécurité | Opus 5.6 ou Fable 5.2 | `xhigh` |
| Suivre une maquette validée | Sonnet 5.6 | `high` |
| La mécanique : le paquet, les menus, la documentation | Sonnet 5.6 | `medium` |

Pourquoi, d'après la documentation de Claude Code :
- **Fable** est fait pour les tâches les plus dures et les plus longues, et coûte le double d'Opus par token : il va aux sept fiches qui en ont besoin. La documentation conseille de le lancer en `high` : au-dessus, le gain est inégal.
- **Opus** est le point de départ conseillé pour le code complexe. **Sonnet** convient aux tâches bien cadrées, et une maquette validée cadre bien.
- L'effort par défaut est `medium`. Ici personne ne regarde par-dessus l'épaule des sessions : `high` leur fait relire, lancer les essais et vérifier davantage.
- **Jamais `max`** : sur une tâche ordinaire il réfléchit trop, pour un résultat qui n'est pas meilleur.
- Une fiche dont la session a échoué repart un cran au-dessus : Sonnet `high`, puis Opus `high`, puis Opus `xhigh`, puis Fable `high`.

## L'architecture en bref

Deux processus. Le **moteur** (`mac/moteur/`, C++20) fait tout le son et tient le séquenceur ; il ne lit jamais de JSON et n'attend jamais l'interface. L'**app** (`mac/app/`, Electron, TypeScript, Svelte) tient le projet : c'est elle qui l'ouvre, l'enregistre, l'annule, et qui l'envoie au moteur sous forme de messages.

Trois contrats, dans `mac/contrats/`, écrits avant tout le reste :
- **le registre des réglages** : un fichier par module ; chaque réglage a un identifiant qui ne change jamais, son nom à l'écran, son unité, ses bornes. Le C++ et le TypeScript en sont fabriqués ;
- **le protocole** : les messages entre l'app et le moteur, fabriqués des deux côtés depuis un seul fichier, avec des trames d'essai communes ;
- **le projet** (`.atelier`) : un JSON versionné, que l'app relit de version en version.

Le **côté DS** : `source/coeur` compilé tel quel, sans en changer une ligne. C'est la console entière, à sa fréquence exacte (32 728,5 Hz), ramenée à celle de la carte son.

```
mac/
  contrats/     reglages/, messages.json, generer.py, vecteurs/, PROJET.md
  moteur/src/   noyau/ ds/ voix/ batterie/ effets/ mixage/ sequence/ materiel/ lien/ outils/
  moteur/essais/  les essais et le banc de mesure
  app/src/      principal/ pont/ modele/ interface/{composants,cadre,ecrans,etat,textes}/
  app/essais/   unitaires ; l'app entière, fenêtre cachée ; captures contre maquettes
  maquettes/    les photos de référence des maquettes
  sons/         les sons d'usine et les tables d'ondes
```

## Les fiches

Une ligne de titre donne le modèle, l'effort et la taille. « Après » dit ce qui doit être fusionné avant. Les seuils chiffrés sont des visées : une visée manquée se dit et s'explique, elle ne se contourne pas.

### Vague 0 : le socle

### S00 · Le socle et les contrats : Fable 5.2, `high`, L
- Après : rien. Seule : tout le reste en dépend.
- `mac/CLAUDE.md` complété : la carte des dossiers et les commandes (les règles y sont déjà).
- `mac/Makefile` : `make -C mac` (tout), `essais`, `contrats`, `moteur`, `app`, `ecoute`, `banc`, `propre`. Sorties dans `mac/build/`. `mac/.gitignore`.
- Les contrats, dans `mac/contrats/` :
  - le registre des réglages : un JSON par module (`reglages/osc.json`, `filtre.json`, `effets/saturation.json`…). Un réglage : son identifiant stable (`osc1.demi_tons`), son nom à l'écran, son unité, ses bornes, sa valeur par défaut, sa courbe, ses choix, et s'il se module, se verrouille par pas, se lisse. Rempli d'après les maquettes : chaque cellule de `outils/maquettes_mac.py` est un réglage. Les 25 effets y sont tous, avec huit réglages chacun ;
  - le protocole (`messages.json`) : bonjour et versions, projet, réglage, note, transport, scène ; en retour position, niveaux, voix, charge, sondes, spectres, erreurs. Des trames binaires préfixées par leur longueur. Un réglage que le moteur ne connaît pas encore est ignoré et noté, jamais une erreur ;
  - `generer.py` (Python sans dépendance) en fabrique le C++ (`mac/moteur/gen/`) et le TypeScript (`mac/app/src/gen/`), non suivis par git. L'écriture d'une valeur (« 3,3 kHz », « +12 dt ») est fabriquée aussi, la même des deux côtés ;
  - `vecteurs/` : des trames et des valeurs écrites d'avance, que les deux côtés lisent et écrivent pareil ;
  - `PROJET.md` : les grandes lignes du fichier `.atelier` (S04 l'écrit en entier).
- Deux squelettes qui se lancent :
  - `mac/moteur/` : CMake, C++20, avertissements en erreurs, `-Wfunction-effects`, un exécutable `atelier-moteur` qui répond « bonjour » sur sa prise, un exécutable d'essais sans dépendance, et la configuration RealtimeSanitizer avec le LLVM de Homebrew s'il est là (`/opt/homebrew/opt/llvm` : le clang d'Apple ne l'a pas) ;
  - `mac/app/` : Electron, Vite, Svelte 5, TypeScript strict, ESLint, Prettier, Vitest. Une fenêtre vide aux teintes des maquettes, qui lance le moteur et affiche sa version. `npm start`, et le mode d'essai : fenêtre cachée, sans carte son, captures par `capturePage`.
- Les photos de référence : `mac/maquettes/*.png`, les neuf planches à 1440 de large, avec l'outil qui compare une capture de l'app à sa maquette (`pngjs`, `pixelmatch`) et la commande qui les refait.
- Tous les dossiers de l'arborescence créés, chacun avec un `LISEZMOI.md` d'une ligne : chaque session remplit le sien.
- `.github/workflows/atelier.yml` : `make -C mac essais` sur macOS à chaque push de `atelier`.
- `mac/TIERS.md` : chaque dépendance, sa version, sa licence. `mac/LISEZMOI.md` : compiler, lancer, essayer.
- Fichiers : tout `mac/` sauf `PLAN.md`, `PLAN-FAIT.md` et `TECHNOS.md` ; `.github/workflows/atelier.yml`.
- Fini quand : dans un worktree neuf, `make -C mac essais` passe à 0 échec et sans avertissement (chaque vecteur relu à l'identique en C++ et en TypeScript ; un identifiant en double ou retiré fait échouer) ; `npm start` ouvre la fenêtre et affiche la version du moteur ; le moteur s'arrête quand l'app se ferme ou plante.

### Vague 1 : quatre socles en parallèle

### S01 · Le moteur : la console DS, la sortie, le rendu : Opus 5.6, `xhigh`, L
- Après : S00.
- `src/ds/` : `source/coeur` compilé tel quel (la recette d'`essais/Makefile`, `-DNB_VOIX_MAX=32` comme l'iPhone). `ConsoleDS` : charger un `.sds` (`projet_relire`), lire, arrêter, tirer des trames (`moteur_rendre`) à 32 728,5 Hz, comme `ios/TakoTaktDS/son.c`.
- Le passage à la fréquence de la carte : un rééchantillonneur à nous (sinus cardinal fenêtré, polyphasé), en 64 bits.
- `src/materiel/` : la sortie Core Audio (la carte, sa fréquence, la taille du bloc). Rien ne bloque dans son rappel ; un anneau sans verrou le nourrit.
- `src/outils/` : `atelier-moteur --rendre x.sds x.wav` (hors ligne, le même fichier à chaque fois) ; `--importer x.sds`, qui écrit le projet en JSON (tempo, swing, accords, pistes et pas, sons tels que la DS les garde, batterie, scènes, écho) ; l'écriture WAV (24 bits et 32 bits flottants).
- `src/lien/` : le protocole côté moteur : charger, lire, arrêter, position, niveaux, voix.
- Fichiers : `mac/moteur/src/{ds,materiel,outils,lien}/` et leurs essais.
- Fini quand : le rendu de la démo, avant rééchantillonnage, est celui du cœur seul, échantillon pour échantillon ; le rééchantillonneur tient ses visées (images sous −120 dB, ondulation sous 0,01 dB jusqu'à 15 kHz, retard connu) ; l'import relit toutes les versions que `projet_relire` relit, et un fichier abîmé sans planter ; RealtimeSanitizer ne signale rien dans le rappel ; aucun essai n'ouvre la carte son.

### S02 · L'app : la coque : Opus 5.6, `high`, M
- Après : S00.
- `principal/` : la fenêtre (barre de titre cachée, feux à leur place, 1440 × 900 au départ) ; le moteur lancé, relancé s'il tombe, arrêté avec l'app (son secret par l'entrée standard) ; les fichiers : ouvrir, enregistrer, récents ; lire un dossier de `.sds` et la carte de la R4 (`/Volumes/*/takotakt/projets/*.sds`), sans jamais y écrire.
- `pont/` : le pont typé d'après le protocole fabriqué ; chaque message validé.
- Sécurité : `contextIsolation`, `sandbox`, pas de `nodeIntegration`, une CSP stricte, aucun contenu distant, aucune connexion réseau.
- `etat/` : le magasin (Svelte 5) et la liaison au moteur : envois regroupés, 60 par seconde au plus ; télémétrie reçue ; « le moteur ne répond plus » montré. Un faux moteur pour les essais, qui rejoue une télémétrie écrite d'avance.
- Fichiers : `mac/app/src/{principal,pont,interface/etat}/`.
- Fini quand : `npm test` et le mode d'essai verts ; tuer le moteur le relance et l'app le dit ; fermer l'app ne laisse aucun processus ; une carte retirée en cours de lecture ne plante rien.

### S03 · L'interface : les composants : Opus 5.6, `high`, L
- Après : S00.
- La planche « Style » devient vivante. Chaque élément de `outils/maquettes_mac_base.py` devient un composant Svelte, aux mêmes mesures et aux mêmes teintes (`K`) : module (écran, charnière, façade), cellule (légende, valeur, jauge ; au repos, tenue, modulée), bouton, segment, onglets, pastille, liste et tableau, fader, niveaux, clavier, pads, courbes (onde, enveloppe et filtre à points qu'on attrape), icônes.
- La cellule, une fois pour toutes : glisser pour régler, Maj pour le fin, double clic pour taper, Option-clic pour la valeur par défaut, les flèches au clavier. Elle prend un identifiant de réglage et rien d'autre ; sa valeur s'écrit par la fonction fabriquée du registre.
- Les dessins animés (ondes, spectres, niveaux) sur `<canvas>`, dans une seule boucle d'image.
- Accessibilité : tout se fait au clavier, anneau de focus, `aria-label` sur les boutons sans texte, contraste d'au moins 4,5.
- `textes/` : tous les textes de l'interface dans un seul fichier.
- Fichiers : `mac/app/src/interface/{composants,textes}/`, la page galerie, leurs essais.
- Fini quand : la galerie photographiée se compare à `mac/maquettes/Style.png`, captures regardées ; les gestes de la cellule ont leurs essais ; `svelte-check` sans erreur ; 30 dessins animés tiennent 60 images par seconde.

### S04 · Le modèle : le projet : Opus 5.6, `high`, M
- Après : S00.
- `modele/`, en TypeScript pur (ni écran ni Electron) : le projet `.atelier` version 1. Le morceau (tempo au dixième, swing, tonalité, progression d'accords) ; cinq pistes (Accords, Basse, Arpège, Mélodie, Batterie) ; par piste le son, les pas (note, vélocité, durée, chance, roulement, décalage, verrous), le motif, huit emplacements d'effets, la tranche ; huit fûts ; les scènes ; les retours ; le général ; les macros.
- Sa validation à la lecture et ses migrations : la version 1 relue par un essai, la place de la 2 prête.
- Les opérations : chaque changement est une opération nommée qui s'inverse. Annuler et rétablir ; un glissé fait une seule annulation. `compiler` donne les messages du protocole, pour un projet entier ou pour une opération.
- L'import : du JSON de `atelier-moteur --importer` à un projet « de la DS », sons tels quels.
- Fichiers : `mac/app/src/modele/`, `mac/contrats/PROJET.md`, `mac/contrats/vecteurs/projets/`.
- Fini quand : une suite d'opérations au hasard (graine fixe) puis tout annuler rend le projet de départ, octet pour octet ; les messages d'opérations successives valent ceux d'un rechargement complet ; un fichier abîmé est refusé sans planter.

### Vague 2 : le jalon A, et le moteur Atelier commence

### S05 · Le cadre, Importer, jouer : Opus 5.6, `high`, L
- Après : S01, S02, S03, S04. **Donne le jalon A.**
- Le cadre commun des maquettes (`fenetre`, `colonne`, `dock`) : l'en-tête (projet, transport, position, tempo, swing, accord et suivant, horloge, charge, voix, sortie, Exporter) ; les cinq cartes de piste (nom, son, motif en miniature, muet, écoute seule, niveau) ; Écho, Réverbe, Mixage ; les onglets, chaque écran à sa place, vide pour l'instant ; le dock (macros, molettes, clavier ; les pads pour la batterie).
- L'écran Importer, d'après `Importer.png` : la carte ou un dossier, la liste (projet, tempo, tonalité, modifié), Écouter, ce qui arrive (progression, pistes, set, écho), Tels quels / Poussés (Poussés grisé jusqu'à S30), Importer.
- Jouer : lecture, arrêt, la position et les niveaux qui bougent, muet et écoute seule, le clavier de l'écran et celui du Mac qui jouent la piste choisie. Enregistrer et rouvrir un `.atelier`. Exporter un WAV.
- Tout passe par la console DS de S01 : le son est celui de la DS.
- Fichiers : `mac/app/src/interface/{cadre,ecrans/importer}/`, ce qu'il faut de `principal/`.
- Fini quand : l'essai de l'app importe `demo.sds`, le joue sans carte son, enregistre, rouvre, exporte ; le WAV exporté est celui de `--rendre` ; les captures du cadre et d'Importer sont comparées aux maquettes et regardées.

### S06 · Le moteur Atelier : l'ossature et le banc de mesure : Fable 5.2, `high`, L
- Après : S01.
- L'ossature que tous les modules suivent : le bloc de calcul, les 64 bits, le suréchantillonnage (huit fois à 44,1 et 48 kHz, quatre à 88,2 et 96), le lissage des réglages, les nombres dénormaux coupés, le hasard semé.
- Une piste : un instrument (32 voix à partager entre les pistes, vol de voix), sa chaîne d'effets, sa tranche. Un fil par piste, dans le groupe de travail audio de la carte (`os_workgroup`) ; le mélange dans le rappel. Un projet changé sans bloquer : construit à côté, échangé, libéré ailleurs.
- Les interfaces, figées : `Oscillateur`, `Filtre`, `Source de modulation`, `Effet`, `Instrument`. Un module d'exemple de chaque (un sinus, un passe-bas, une enveloppe, un gain), à sa place dans le registre.
- Les modulations à chaque échantillon : les sources d'une voix écrivent sur un bus, la grille les mène aux réglages.
- Les deux côtés : une piste joue par l'Atelier ou par la console DS, qui reçoit alors ses notes du même séquenceur. Le bouton DS / Atelier passe de l'un à l'autre sans clic.
- Le banc (`moteur/essais/mesures/`) : spectre, part du repliement, réponse en fréquence, distorsion, niveaux, enveloppe, essai du nul, dénormaux, empreinte du rendu, coût d'un module. `make -C mac banc` rend le projet de charge et donne la part d'un cœur.
- Fichiers : `mac/moteur/src/noyau/`, `mac/moteur/essais/mesures/`, les squelettes de `voix/`, `effets/`, `mixage/`.
- Fini quand : le filtre de retour du suréchantillonnage coupe sous −120 dB et reste plat à ±0,01 dB jusqu'à 20 kHz ; le projet de charge rend la même empreinte en un fil et en un fil par piste ; RealtimeSanitizer ne signale rien ; le banc retrouve à 0,1 dB près un signal connu ; la charge est notée.

### S07 · Le séquenceur Atelier : Opus 5.6, `xhigh`, L
- Après : S01, S04.
- `sequence/`, dans le fil du son, à l'échantillon : pas, durée, vélocité, chance, roulement, décalage, swing ; verrous par pas, pour tout réglage qui se verrouille ; motif et arpège qui suivent les accords (`accords.c` de la DS, tel quel) ; scènes (départ à la mesure, aux 4 mesures, à la fin du cycle) ; solo, coupures ; tempo au dixième ; horloge interne.
- Ce qu'il joue va aux instruments par une file datée. Il n'attend jamais l'interface.
- Fichiers : `mac/moteur/src/sequence/` et ses essais.
- Fini quand : l'essai d'équivalence passe. Pour la démo et 200 projets tirés au hasard (graine fixe, passés par `projet_valider`), sur 16 mesures, les notes, leurs instants (au pas de calcul de la DS près) et leurs vélocités sont ceux de `sequenceur.c`, pour tout ce qui ne dépend pas du hasard ; pour les chances, les mêmes proportions sur 1 000 mesures. Les verrous et les scènes ont leurs propres essais.

### Vagues 3 à 5 : le son Atelier, les premiers écrans

### S10 · Les oscillateurs : Fable 5.2, `high`, L
- Après : S06.
- Les ondes classiques et les tables d'ondes (une table par octave, sans une harmonique de trop ; une position qu'on balaie) ; la torsion (pli, synchro, courbure, miroir) ; l'unisson jusqu'à 7 voix, son écart et sa largeur ; la phase, libre ou recalée ; les quatre modes de la DS entre oscillateurs (Mix, Sync, FM, Anneau) ; le sous-oscillateur ; le bruit (blanc, rose, en bande).
- Les tables d'usine sont fabriquées par le code du projet, sans aucun échantillon d'un tiers : `mac/sons/tables/`, avec le programme qui les refait.
- Fichiers : `mac/moteur/src/voix/oscillateurs/`, `mac/sons/tables/`, `mac/contrats/reglages/{osc,melange}.json`.
- Fini quand, au banc : le repliement d'une FM sur C6 est sous −110 dB, celui d'une scie sur C7 sous −100 dB, celui d'une synchro dure sous −80 dB ; la hauteur est juste à 0,1 cent de C0 à C8 ; un balayage de table ne clique pas ; le coût d'une voix est noté. À écouter : `mac/build/ecoute/oscillateurs/`.

### S11 · Les filtres : Fable 5.2, `high`, L
- Après : S06.
- Deux filtres par voix, en série ou en parallèle, sans retard dans leur boucle (ZDF) : passe-bas 12 et 24, passe-haut, passe-bande, coupe-bande, peigne, formant (les voyelles, qu'on balaie). La résonance jusqu'à l'auto-oscillation. La saturation dans la boucle, anti-repliée (ADAA). Suivi du clavier, enveloppe, vélocité.
- Le filtre de la DS (celui de `rendu.itcm.arm.c`) refait en flottants, comme un type à part, pour S14.
- Fichiers : `mac/moteur/src/voix/filtres/`, `mac/contrats/reglages/filtre.json`.
- Fini quand, au banc : la réponse mesurée suit la théorie à ±0,1 dB jusqu'à 18 kHz ; l'auto-oscillation est juste à 2 cents de 50 Hz à 10 kHz ; une coupure balayée de 20 Hz à 20 kHz en 1 ms reste stable et sans clic ; le repliement de la saturation à fond est sous −90 dB ; le type DS suit le filtre de la DS à ±0,5 dB.

### S12 · Ce qui fait bouger le son : Opus 5.6, `high`, L
- Après : S06.
- Trois enveloppes (délai, attaque, palier, déclin, maintien, relâche ; courbe ; boucle). Quatre LFO (formes, dessin à la main, lissage, synchro au tempo, départ, montée, phase). Le suiveur : le niveau d'une autre piste, pour la pompe sur le kick. Vélocité, note, molette, toucher, hasard. Les huit macros. La grille : 11 sources, 16 réglages, avec quantité, courbe, sens et bornes. Tout à chaque échantillon.
- Les enveloppes et le LFO de la DS, tels qu'elle les calcule, pour S14.
- Fichiers : `mac/moteur/src/voix/{enveloppes,lfo,modulation}/`, `mac/contrats/reglages/{enveloppe,lfo,modulation,macros}.json`.
- Fini quand, au banc : les temps d'enveloppe sont justes à 1 % ; un réglage mené par un LFO lent ne laisse aucune raie au-dessus de −100 dB (pas de crans) ; un LFO synchronisé ne dérive pas en 10 minutes ; le coût de la grille pleine est noté.

### S13 · La batterie : Opus 5.6, `high`, L
- Après : S06.
- Huit fûts, chacun en couches : le corps (un sinus qui chute : accord, chute, durée, déclin), la claque, le bruit, la couleur. Les quatre modèles de la DS par fût (les sons de `batterie.arm.c` rejoués tels quels, puis refaits en couches) et quatre modèles neufs. Le charley ouvert étouffé par le fermé. Une sortie par fût vers les effets.
- Fichiers : `mac/moteur/src/batterie/`, `mac/contrats/reglages/batterie.json`.
- Fini quand : un modèle de la DS rejoué tel quel est celui de la DS, échantillon pour échantillon avant rééchantillonnage ; sa version en couches a la même hauteur (±5 cents), la même durée (±5 %) et le même niveau (±0,5 dB) ; une frappe répétée ne clique pas. À écouter : `mac/build/ecoute/batterie/`, chaque fût, DS puis Atelier.

### S14 · Tels quels : les sons de la DS dans le moteur Atelier : Fable 5.2, `xhigh`, L
- Après : S10, S11, S12. **Donne le jalon B, avec S20.**
- `importer_son` : des 40 réglages d'un son de la DS (`P_…`) à ceux de l'Atelier, pour que le son reste le même, sans le repliement ni le souffle du calcul en entiers : oscillateurs et modes, filtre de type DS, enveloppes et LFO de la DS, unisson, glissé, et l'écho de la DS sur le retour Écho.
- La comparaison, pour les 57 sons d'usine et 200 sons tirés au hasard, sur 3 notes et 2 vélocités : hauteur, niveau, enveloppe du volume, harmoniques jusqu'à 12 kHz. La console DS d'un côté, l'Atelier de l'autre. Un tableau des écarts (`mac/build/tels-quels.html`), et les deux WAV de chaque son.
- Fichiers : `mac/moteur/src/outils/importer_son.*`, `mac/moteur/essais/tels_quels.*`.
- Fini quand (visées, son par son) : hauteur à ±2 cents, niveau à ±0,5 dB, enveloppe à ±1 dB, harmoniques à ±1,5 dB. Les sons qui s'en écartent sont listés, avec la raison. C'est ton oreille qui tranche.

### S20 · L'écran Son : Sonnet 5.6, `high`, L
- Après : S05.
- D'après `Main.png` : le fil (l'onde à chaque étage), les trois oscillateurs, le mélange, les filtres (la courbe et ses points), les enveloppes (leurs points), les LFO ; la barre du son (précédent, suivant, DS / Atelier, Varier grisé jusqu'à S31, Garder).
- Chaque cellule est un réglage du registre : elle l'écrit dans le projet, qui l'envoie au moteur.
- Fichiers : `mac/app/src/interface/ecrans/son/`.
- Fini quand : la capture se compare à `Main.png` avec le faux moteur, et se regarde ; chaque cellule change le projet et s'annule ; l'essai de l'app règle une coupure et retrouve le message parti.

### S21 · L'écran Pas : Opus 5.6, `high`, L
- Après : S05.
- D'après `Pas.png` : le rouleau de quatre mesures, éclairé par les accords ; les pistes fantômes ; poser, déplacer, étirer, choisir plusieurs notes, copier, coller, annuler ; les voies (vélocité, et un réglage verrouillé par pas) ; le pas choisi et ses réglages ; Verrouiller ; le motif ; les scènes en pads.
- Fichiers : `mac/app/src/interface/ecrans/pas/`.
- Fini quand : la capture se compare à `Pas.png` et se regarde ; chaque geste a son essai et s'annule ; 500 notes à l'écran restent fluides.

### S22 · L'écran Modulation : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Modulation.png` : la grille (une ligne par source, une colonne par réglage, un pad par fil : cliquer pose, glisser dose), le LFO dessiné à la main, le suiveur, le détail d'un fil.
- Fichiers : `mac/app/src/interface/ecrans/modulation/`.
- Fini quand : la capture se compare à `Modulation.png` et se regarde ; poser, doser et retirer un fil ont leurs essais.

### S23 · L'écran Batterie : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Batterie.png` : l'onde du fût, ses quatre couches, les huit fûts et leurs pas, les modèles, les pads.
- Fichiers : `mac/app/src/interface/ecrans/batterie/`.
- Fini quand : la capture se compare à `Batterie.png` et se regarde ; poser un pas, changer de modèle et frapper un pad ont leurs essais.

### Vagues 5 à 7 : les effets, le mixage, les écrans qui vont avec

Pour les quatre fiches d'effets, « fini » veut dire, pour chaque effet : à 0 % de mélange la sortie est l'entrée (sous −120 dB) ; changer un réglage ne clique pas ; pas de nombres dénormaux ; le retard annoncé est le vrai ; le coût est noté ; `mac/build/ecoute/effets/` en écrit un avant et un après.

### S15 · Les effets : la couleur : Opus 5.6, `high`, L
- Après : S06.
- Saturation (lampe, bande, diode, dure ; qualité de 1 à 8 fois), Distorsion, Pli, Bits, Anneau, Filtre, Égaliseur à 4 bandes, Exciteur.
- Fichiers : `mac/moteur/src/effets/couleur/`, `mac/contrats/reglages/effets/` pour ces huit.
- Fini quand, en plus : à la qualité la plus haute, le repliement de chaque effet qui sature est sous −90 dB ; la réponse de l'égaliseur suit la théorie à ±0,1 dB.

### S16 · Les effets : le mouvement : Opus 5.6, `high`, M
- Après : S06.
- Chorus, Flanger, Phaser, Trémolo, Vibrato, Rotatif, Hachoir. Les vitesses se synchronisent au tempo.
- Fichiers : `mac/moteur/src/effets/mouvement/`, leurs réglages.
- Fini quand, en plus : les lignes à retard modulées ne font ni clic ni souffle (bruit sous −100 dB) ; une vitesse synchronisée ne dérive pas en 10 minutes.

### S17 · Les effets : l'espace : Fable 5.2, `high`, L
- Après : S06.
- Écho (temps en pas ou en millisecondes, croisé, dérive, filtres dans la boucle, effacement sous le signal), Réverbe (les lieux : salle, nef, plaque, ressort ; durée, taille, avance, amorti, ondulation), Grains, Gel, Résonateur, Largeur.
- Fichiers : `mac/moteur/src/effets/espace/`, leurs réglages.
- Fini quand, en plus : le temps de l'écho est juste à l'échantillon ; la durée de la réverbe est celle demandée à ±5 %, bande par bande ; sa queue décroît sans palier ni battement mesurable ; un son mono reste compatible mono après Largeur.

### S18 · Les effets : la dynamique : Opus 5.6, `high`, M
- Après : S06.
- Compresseur, Porte, Pompe (menée par une autre piste), Limiteur (anticipation, vraie crête).
- Fichiers : `mac/moteur/src/effets/dynamique/`, leurs réglages.
- Fini quand, en plus : la courbe du compresseur suit la théorie à ±0,2 dB ; rien ne dépasse le plafond du limiteur, mesuré en vraie crête ; les temps d'attaque et de relâche sont justes à 5 %.

### S19 · Le mixage, les mesures, l'export : Opus 5.6, `xhigh`, L
- Après : S15, S18. **Donne le jalon C, avec les écrans.**
- Les tranches (volume, pano, largeur, muet, écoute seule), les envois vers les deux retours, le général (égaliseur, colle, limiteur, plafond), la compensation des retards.
- Les mesures : crête, RMS, intensité en LUFS (la norme ITU-R BS.1770, écrite par nous), le spectre par tranche (Accelerate), les sondes du fil (l'onde à chaque étage de la piste choisie). La télémétrie part 30 fois par seconde, et se jette plutôt que d'attendre.
- L'export : hors ligne, seize fois la fréquence là où ça sature ; le morceau ou les pistes séparées ; 24 bits (avec bruit de dispersion) ou 32 bits flottants ; de 44,1 à 96 kHz.
- Fichiers : `mac/moteur/src/mixage/`, ce qu'il faut d'`outils/` et de `lien/`.
- Fini quand : l'intensité des signaux d'essai de la norme, refaits par le code, est juste à ±0,1 LU ; la somme des pistes séparées vaut le morceau (sous −100 dB, limiteur coupé) ; deux exports de la démo donnent le même fichier.

### S24 · L'écran Effets : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Effets.png` : les huit emplacements reliés par le fil, chaque effet en module, la bibliothèque par familles ; glisser un effet dans un emplacement, le déplacer, le retirer, le couper.
- Fichiers : `mac/app/src/interface/ecrans/effets/`.
- Fini quand : la capture se compare à `Effets.png` et se regarde ; ajouter, déplacer et retirer un effet ont leurs essais et s'annulent ; les 25 effets s'affichent d'après le registre, sans code propre à chacun.

### S25 · L'écran Mixage : Sonnet 5.6, `high`, M
- Après : S05.
- D'après `Mixage.png` : le morceau en une vue, les huit tranches (spectre, effets, envois, pano, largeur, volume, niveaux, muet, écoute seule), les retours, le général, Exporter les pistes.
- Fichiers : `mac/app/src/interface/ecrans/mixage/`.
- Fini quand : la capture se compare à `Mixage.png` et se regarde ; un fader bouge le projet et s'annule ; les niveaux suivent la télémétrie du faux moteur.

### Vagues 6 à 8 : les sons

### S30 · La sonothèque : le format, les sons de la DS, Poussés : Opus 5.6, `high`, L
- Après : S14.
- Un son : un JSON dans `mac/sons/` (ses réglages par identifiant, son nom, sa famille, ses caractères, son auteur, ses huit macros). Les 57 sons de la DS importés, dans leurs familles.
- « Poussés » : des règles par famille (unisson, largeur, second filtre, effets) qui donnent une version plus riche et encore reconnaissable.
- Les mesures de chaque son (brillance, durée, attaque, niveau) dans `mac/sons/index.json` : elles placent les sons sur la carte.
- Fichiers : `mac/sons/`, `mac/moteur/src/outils/` pour les mesures, `mac/app/src/modele/sons.*`.
- Fini quand : chaque son se rend sans saturer, sans silence et sans valeur folle ; tous sont à la même intensité à ±1 LU ; un son poussé garde la hauteur, le niveau et l'enveloppe de l'original aux visées de S14. À écouter : `mac/build/ecoute/sons/`.

### S31 · Varier et Croiser : Opus 5.6, `high`, M
- Après : S30.
- Varier : huit variations d'un son, semées, dans des bornes musicales (la hauteur et le niveau ne bougent pas). Croiser : quatre sons aux coins, un point entre eux ; les réglages continus se mélangent selon leur courbe, les choix prennent ceux du coin le plus proche.
- Fichiers : `mac/app/src/modele/{varier,croiser}.*`, leurs essais.
- Fini quand : un coin de Croiser rend exactement son son ; mille points au hasard donnent tous un son valide, à ±3 LU ; une même graine redonne les mêmes variations.

### S32 · Les sons d'usine : nappes, claviers, cloches : Opus 5.6, `high`, L
### S33 · Les sons d'usine : basses, solos, voix : Opus 5.6, `high`, L
### S34 · Les sons d'usine : percussions, bruitages, textures, kits : Opus 5.6, `high`, L
- Après : S19, S30 (les trois en parallèle, chacune ses familles).
- Une cinquantaine de sons chacune, pour arriver à 200 avec ceux de la DS. Chaque son a ses huit macros nommées et ses caractères. Ils se servent de ce que la DS n'a pas : tables d'ondes, second filtre, grille, effets.
- Fichiers : `mac/sons/<famille>/`.
- Fini quand : les essais de S30 passent sur chaque son ; les sons d'une famille ne se ressemblent pas (leurs mesures s'étalent sur la carte) ; `mac/build/ecoute/sons/` écrit chacun sur la même phrase. **C'est toi qui gardes ou jettes** : une IA mesure un son, elle ne l'entend pas.

### S26 · L'écran Sonothèque : Sonnet 5.6, `high`, L
- Après : S05, S30.
- D'après `Sonotheque.png` : les familles, l'origine (DS, Atelier, Mes sons), les caractères, la recherche, la liste avec ses ondes, la carte des sons, le détail, Varier, Croiser ; écouter un son dans la boucle sans le charger.
- Fichiers : `mac/app/src/interface/ecrans/sonotheque/`.
- Fini quand : la capture se compare à `Sonotheque.png` et se regarde ; chercher, filtrer, écouter et charger ont leurs essais ; la liste de 200 sons défile sans à-coup.

### Vagues 8 à 10 : prête à sortir

### S27 · Réglages, menus, raccourcis : Sonnet 5.6, `medium`, M
- Après : S05.
- Les réglages de l'app : la sortie son, sa fréquence, la taille du bloc, les claviers MIDI. Les menus de macOS, les raccourcis, À propos (version, licences des tiers).
- Fichiers : `mac/app/src/interface/ecrans/reglages/`, `mac/app/src/principal/menus.*`.
- Fini quand : changer de carte en cours de lecture ne plante rien ; chaque entrée de menu a son essai.

### S28 · L'aperçu de la console : Sonnet 5.6, `high`, S
- Après : S05.
- Importer montre les vrais écrans de la DS pour le projet choisi : `source/ds/ui.c` et la fausse DS des essais (`essais/faux_ds.c`, `essais/hote/`), compilés tels quels, dessinent les deux écrans en PNG.
- Fichiers : `mac/moteur/src/outils/apercu.*`, sa place dans Importer.
- Fini quand : pour la démo, l'aperçu est celui de `essais/captures/pas.png`.

### S40 · Les claviers et l'horloge : Opus 5.6, `high`, M
- Après : S07, S12.
- Core MIDI : notes datées à l'échantillon, molettes, toucher ; apprendre une macro à un bouton d'un clavier ; l'horloge MIDI reçue et envoyée (INT ou EXT, comme la DS). La DS reliée au Mac en MIDI réseau joue l'Atelier et peut le mener.
- Fichiers : `mac/moteur/src/materiel/midi.*`, ce qu'il faut de `sequence/`.
- Fini quand : une suite de messages datés est jouée à l'échantillon près ; l'horloge reçue tient le tempo à 0,1 BPM près sur 5 minutes ; aucun essai n'ouvre un vrai port.

### S41 · La charge et le temps réel : Fable 5.2, `high`, L
- Après : S14, S19.
- Mesurer d'abord, puis tenir : le profil de la démo poussée avec huit effets par piste ; vectoriser là où la mesure le dit (NEON, Accelerate) ; le vol de voix ; les réveils des fils ; des blocs de 64 à 1 024 trames.
- Fichiers : là où la mesure mène, dans `mac/moteur/src/`.
- Fini quand : le projet de charge tient sous la moitié du temps disponible à 128 trames, sur la machine des mesures de `mac/TECHNOS.md` ; aucune empreinte de rendu ne change ; dix minutes sur une sortie muette (BlackHole, s'il est installé) sans un seul décrochage.

### S42 · L'app entière à l'essai : Opus 5.6, `high`, L
- Après : tous les écrans, S19.
- Les parcours complets, fenêtre cachée, avec le vrai moteur : importer, régler, jouer, enregistrer, exporter. Chaque écran contre sa maquette. La robustesse : le moteur tué en lecture, la carte retirée, un fichier abîmé, un projet énorme. Une heure de morceau rendue sans que la mémoire monte.
- Fichiers : `mac/app/essais/`.
- Fini quand : tout est vert trois fois de suite ; ce qui s'écarte encore des maquettes est listé.

### S44 · La sécurité : Opus 5.6, `xhigh`, M
- Après : S42.
- La coque Electron relue (CSP, pont, navigation bloquée, aucun réseau). Les fichiers hostiles (`.sds`, `.atelier`, sons) passés au fuzz dix minutes chacun, avec le LLVM de Homebrew. La prise du moteur : ses droits, son secret.
- Fichiers : ce que la revue trouve.
- Fini quand : aucun plantage au fuzz ; chaque trouvaille est corrigée avec son essai, ou listée.

### S43 · Le paquet : Sonnet 5.6, `medium`, M
- Après : S42.
- `electron-builder` : un DMG pour puce Apple, le moteur dans les ressources, l'icône, les types de fichier `.atelier` et `.sds`, une signature « ad hoc ». La signature et la notarisation avec tes identifiants sont documentées, et jamais lancées par une session.
- Fichiers : `mac/app/electron-builder.*`, `mac/app/ressources/`.
- Fini quand : le DMG s'ouvre, l'app s'installe, se lance et joue la démo, sur un compte sans outils de développement.

### S45 · Ouvrir le projet : Sonnet 5.6, `medium`, M
- Après : S43.
- La section Atelier du `README.md` (en anglais), `mac/LISEZMOI.md` complet, `CONTRIBUTING.md`, un modèle de ticket, `mac/TIERS.md` vérifié et repris dans À propos, le journal des versions, la version 0.1.0. Le fichier de licence se prépare ; c'est toi qui choisis la licence.
- Fichiers : la documentation.
- Fini quand : quelqu'un qui clone le dépôt compile et lance l'app en suivant le `README.md`, sans rien d'autre.

## À écouter, à faire à la main

Les sessions mesurent, elles n'entendent pas. `make -C mac ecoute` écrit tout dans `mac/build/ecoute/`.

- Après S01 : la démo par la console DS, contre ta DS.
- Après S10, S11, S13 : les oscillateurs, les filtres, chaque fût.
- Après S14 : les 57 sons, DS puis Atelier. C'est l'écoute la plus importante.
- Après S15 à S18 : chaque effet, avant et après.
- Après S30 à S34 : les sons d'usine. Garder ou jeter.
- À la main : jouer au clavier MIDI (la latence au doigt), brancher la carte de la R4, essayer le DMG.

## Tes décisions

| Quoi | Avant | En attendant |
|---|---|---|
| La licence du projet | S45 | Aucune dépendance sous GPL, AGPL ou LGPL, pour garder le choix |
| Le nom définitif | S43 | « TakoTakt Atelier », identifiant `com.takotakt.atelier` |
| Fusionner `atelier` dans `main` | Quand tu veux | Ce push vers `main` appellera tes publications iPhone et 3DS |
| Signer et notariser | La première sortie | Signature « ad hoc » |
| Une retouche des maquettes | À tout moment | Elle se reporte par une fiche de plus |

## Conseils

**Pour que le son soit le meilleur possible**
- Mesurer avant d'écouter. Chaque module a son essai chiffré au banc. Ensuite seulement, ton oreille.
- Écouter à chaque jalon, pas à la fin. Un défaut d'oscillateur trouvé après les 200 sons coûte les 200 sons.
- Garder la DS comme étalon. Son code n'est jamais modifié : c'est ce qui permet de dire « pareil » avec un chiffre.
- Ne jamais affaiblir un essai pour qu'il passe. Une visée manquée s'écrit, avec sa raison.

**Pour que le code tienne**
- Les contrats d'abord. Une fois le registre et le protocole fixés, moteur et interface avancent sans se parler.
- Un dossier par session. Deux sessions n'écrivent jamais le même fichier : pas de conflit, des fusions simples.
- Les formats ont une version dès le premier jour, et un identifiant ne change jamais de sens. C'est la règle des `P_…` de la DS.
- Peu de dépendances, toutes notées dans `mac/TIERS.md` avec leur licence, versions figées.
- Les textes de l'interface dans un seul fichier : l'anglais viendra sans tout rouvrir.
- Rien ne bloque le fil du son. Le compilateur le vérifie (`-Wfunction-effects`), RealtimeSanitizer aussi.

**Avec Claude**
- Une fiche, une session neuve. Une session courte reste précise ; une longue relit tout à chaque message.
- Donner à chaque session de quoi se vérifier seule : c'est le « Fini quand » de sa fiche.
- Si une session se trompe en ayant tout lu et vraiment essayé, monter le modèle. Si elle a sauté un fichier ou un essai, monter l'effort. Si la fiche était floue, réécrire la fiche.
- Quatre sessions à la fois au plus : au-delà, leurs essais se gênent sur une même machine.
- Faire relire par un autre modèle ce qui compte, dans une session neuve : tape `/code-review high` sur le moteur, `/security-review` sur la coque.
- Si la conversation du pilote devient lourde, en ouvrir une neuve : « Lance la suite de `mac/PLAN.md` ». L'état est dans ce fichier et dans git, pas dans la conversation.

**Pour l'ouvrir un jour**
- Un dépôt public sans licence n'est pas open source : tant que tu n'en choisis pas une, personne n'a le droit de réutiliser le code. MIT est la plus simple ; GPL v3 oblige les versions modifiées à rester libres. Pour les sons d'usine, CC0.
- Tout ce que l'app embarque doit être fait par le projet ou venir d'une source notée : les tables d'ondes et les sons sont fabriqués par le code, la police Inter est sous OFL.
- Un historique propre dès maintenant : des commits qui disent pourquoi, l'adresse anonyme, aucun secret, aucun gros fichier.
- Une compilation en une commande, et une CI qui la refait à chaque push : c'est ce qui permet à un inconnu de contribuer.
- Signer et notariser reste ton geste, avec tes identifiants.

## Lancer la suite

Le pilote, dans le dossier du projet : « Lance la suite de `mac/PLAN.md` ».

1. Il lit l'état : les cases ci-dessous, les branches `…atelier-sNN-…` poussées, les sessions en cours.
2. Pour chaque session finie et pas encore fusionnée, il vérifie : les fichiers touchés sont ceux de la fiche ; la fusion dans `atelier` passe ; `make -C mac essais` est à 0 échec sur le tout ; les captures sont regardées. Puis il fusionne (« Fusion de S01 : … »), pousse `atelier`, coche la case, et note les mesures dans `PLAN-FAIT.md`. Il reporte dans `mac/CLAUDE.md` et `mac/LISEZMOI.md` ce que la session a demandé d'y mettre.
3. Si la vérification échoue, il renvoie à la session ce qui casse. Si elle échoue encore, la fiche repart un cran au-dessus.
4. Il lance les fiches prêtes (tout leur « Après » est fusionné), dans l'ordre des cases, quatre à la fois au plus, si la jauge le permet. Chacune dans son worktree coupé d'`atelier`, sur une branche `atelier-sNN-…`, avec le modèle et l'effort de sa fiche, et sa fiche pour consigne.
5. Il dit ce qui est lancé, ce qui attend et pourquoi.

- [ ] S00
- [ ] S01 · [ ] S02 · [ ] S03 · [ ] S04
- [ ] S05 · [ ] S06 · [ ] S07
- [ ] S10 · [ ] S11 · [ ] S12 · [ ] S20
- [ ] S13 · [ ] S15 · [ ] S21 · [ ] S22
- [ ] S14 · [ ] S16 · [ ] S17 · [ ] S23
- [ ] S18 · [ ] S24 · [ ] S25 · [ ] S30
- [ ] S19 · [ ] S26 · [ ] S31 · [ ] S27
- [ ] S32 · [ ] S33 · [ ] S34 · [ ] S40
- [ ] S28 · [ ] S41 · [ ] S42
- [ ] S44 · [ ] S43 · [ ] S45
