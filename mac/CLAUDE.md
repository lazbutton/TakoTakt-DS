# TakoTakt Atelier : consignes pour les sessions Claude

L'app Mac de TakoTakt DS : elle ouvre les projets de la DS et pousse leurs sons plus loin. Un moteur en C++ sur Core Audio, une interface en TypeScript et Svelte dans Electron, deux processus. Le pourquoi : `mac/TECHNOS.md`. Le plan et la fiche de chaque session : `mac/PLAN.md` ; pour la nouvelle interface (S60 et après), `mac/PLAN-INTERFACE.md`. Ces règles s'ajoutent à celles du `CLAUDE.md` de la racine.

## Ta fiche

Tu fais une fiche de `mac/PLAN.md`, et seulement elle. Lis-la, puis les fichiers qu'elle nomme.

- **Ton périmètre** : les fichiers de ta fiche. Jamais `source/`, `essais/`, `ios/`, `3ds/`, `box/`, `outils/` ni les fichiers de la racine : le code de la DS se compile tel quel, sans en changer une ligne. Un défaut que tu trouves dans le code de la DS : dis-le dans ton message de fin (le fichier, ce qui le montre), ne le corrige pas.
- **Les fichiers du pilote** : `mac/PLAN.md`, `mac/PLAN-FAIT.md`, `mac/CLAUDE.md`, `mac/LISEZMOI.md`, `mac/Makefile`, `mac/TIERS.md`. Tu ne les modifies pas (sauf S00, qui les crée). Ce qui doit y entrer, dis-le dans ton message de fin.
- **Fini** veut dire : `make -C mac essais` à 0 échec et sans avertissement ; une mesure pour chaque promesse de ta fiche ; les captures regardées pour toute interface ; le `LISEZMOI.md` de ton dossier à jour. Si ta consigne le dit (une fiche qui n'écrit qu'un module du son, ou qu'un écran), `make -C mac essais-moteur` ou `make -C mac essais-app` à la place : le pilote passe tout à la fusion.
- **Une visée manquée se dit.** Jamais un essai affaibli, sauté, ou une référence refaite pour qu'il passe. Écris l'écart et sa raison.
- **Ton message de fin** : ce qui est fait, les mesures, ce que tu n'as pas pu vérifier (l'écoute, le toucher), ce que le pilote doit reporter dans ses fichiers.

## La nouvelle interface (S60 et après)

Ta fiche est dans `mac/PLAN-INTERFACE.md` ; lis aussi ses « Noms convenus ». Tout ce qui est écrit ici vaut pour toi, avec ceci en plus :

- **Les maquettes** sont celles de `mac/maquettes/grille/*.png` (une planche se nomme `grille/Main`), pas celles de `mac/maquettes/*.png`. Les mesures et les teintes exactes : `outils/maquettes_grille_base.py`. Le morceau qu'elles montrent : `mac/maquettes/grille/donnees.json`.
- **L'ancienne interface ne se modifie pas** (`src/interface/cadre/`, `src/interface/ecrans/`, leurs vues de la galerie, leurs essais) : elle reste celle qui s'ouvre jusqu'à la bascule, et ses essais restent verts. Importe ce qui s'en importe, recopie le reste dans ton dossier, et dis-le.
- **Un dossier par fiche, aucun fichier commun** : un lieu, une feuille, une page, une vue, un fichier de textes et un essai se posent seuls. Ce qu'il te faudrait ailleurs, dis-le dans ton message de fin. Dès qu'il existe : `mac/app/src/interface/fenetre/LISEZMOI.md`.
- Le pilote de ce plan tient `mac/PLAN-INTERFACE.md` : tu ne le modifies pas.
- **Depuis S60** : la nouvelle fenêtre est dans `src/interface/fenetre/`, son état dans `etat/lieux.svelte.ts`. Ses éléments et leurs teintes sont dans `composants/grille/` (on les importe de `composants/grille`), pas dans `composants/index.ts` ni dans `teintes.css`. La place d'un lieu à 1440 × 900 : 1408 × 428 à (16, 340) en simple, 1408 × 476 à (16, 292) en complet, 1408 × 818 à (16, 66) hors de Composer ; à 1180 × 760, 1156 × 386.
- **Une vue** : un `vue.ts` n'importe que des types ; une zone tient sous 1 %, sinon `permis` et sa `raison` ; `node outils/galerie.ts --grille <nom>` pour la voir. `essais/unitaires/grille-regles.test.ts` parcourt `lieux/` et `feuilles/` : un mot écrit dans un `.svelte`, une couleur en dur ou une teinte inconnue le font échouer.
- **Dans un essai** : `ouvrirLaGrille(nom)` de `essais/app/grille.ts`, et `morceau()` pour le morceau des maquettes. La force d'une note est sa vélocité sur 100 (`fenetre/force.ts` : doux 45, moyen 72, fort 100).
- **Depuis S61 et S62**, dans le moteur : les surfaces de contrôle (`src/lien/LISEZMOI.md`), le déroulé (`src/sequence/LISEZMOI.md` ; `atelier-moteur --rendre … --deroule`), `Regie::noter_les` et `Regie(…, comme_l_export)` pour les essais, `essais/sequence/maquettes.h` (le morceau des maquettes). `atelier-moteur --midi` ouvre de vrais ports : c'est l'outil de l'utilisateur, aucun essai ni aucune session ne le lance. Le protocole compte 55 messages.
- **Les contrôleurs** : leurs faits dans `mac/contrats/MANETTES.md`, leurs profils et leurs rôles dans `src/modele/manettes/` (du TypeScript pur, son `LISEZMOI.md`).

## Git

L'utilisateur a demandé, le 22 décembre 2026, que les sessions du plan committent et poussent.

- Ta branche seulement. Committe, puis pousse-la. Jamais `main`, jamais `atelier` (le pilote fusionne), jamais de `--force`.
- Jamais de publication : pas de release, pas de `outils/publier_*.sh`, pas de signature ni de notarisation.
- Messages en français, qui disent pourquoi. L'adresse est celle du dépôt (`user.email`, l'anonyme de GitHub) : n'y touche pas. Le dépôt est public : aucun secret, aucun chemin de la machine, aucun gros fichier.

## La machine

L'utilisateur n'est pas devant l'écran, et d'autres sessions tournent en même temps.

- **Silence** : aucun essai ne joue de son, n'ouvre de fenêtre visible, ni ne demande le micro. Rendu hors ligne, fenêtre cachée, pas de vrai port MIDI.
- Rien d'installé hors de ton worktree : pas de `brew install`, pas de `npm -g`. `npm ci` dans `mac/app/` est permis. S'il te manque un outil, dis-le et arrête-toi.
- Rien d'écrit hors de ton worktree et de son `build/`, sauf la prise du moteur (un dossier unique dans le dossier temporaire, retiré à l'arrêt) et les caches de npm et d'Electron. Des noms uniques pour les prises et les fichiers temporaires.
- Ne mesure pas le temps à l'horloge dans un essai : la machine est chargée. Compte le temps de calcul, ou des échantillons. La CI de GitHub refait `make -C mac essais` à chaque push d'`atelier`, sur une machine virtuelle sans carte graphique : un essai qui compte sur la cadence de l'écran y échoue.
- **Jusqu'à huit sessions compilent en même temps** sur une machine de 16 Go : ajoute `FILS=3` à tes `make -C mac …` (trois compilations à la fois au lieu de dix). Un essai qui échoue une fois sur une machine chargée : relance-le seul avant de conclure, et dis-le ; ne l'affaiblis pas.
- **N'arrête que les processus que tu as lancés, par leur numéro.** Jamais `pkill`, `killall` ni rien qui vise `atelier-moteur` ou Electron par leur nom : les autres sessions ont les leurs, et l'utilisateur essaie peut-être l'app au même moment.

## Le son

- **Le fil du son n'attend jamais** : ni allocation, ni verrou, ni appel système, ni journal. Ce qui y tourne porte `[[clang::nonblocking]]` ; `-Wfunction-effects` et RealtimeSanitizer le vérifient.
- Tout en 64 bits. Tout réglage continu est lissé. Les nombres dénormaux sont coupés. Le hasard est semé : un même projet rend le même fichier.
- Toute nouveauté se mesure au banc (`mac/moteur/essais/mesures/`) avant de s'écouter, et écrit un WAV dans `mac/build/ecoute/`.
- Le calcul le plus fin là où naissent des harmoniques : suréchantillonnage, anti-repliement dans les saturations (ADAA), filtres sans retard dans leur boucle (ZDF).

## Les formats

- Un identifiant de réglage ne change jamais de sens et ne disparaît jamais : c'est la règle des `P_…` de la DS. Un réglage de trop reste, marqué « retiré ».
- Un format (projet, son, protocole) qui change prend une version de plus, et un essai relit l'ancienne.
- Après la première sortie de l'app, la valeur par défaut d'un réglage ne change plus : un projet n'écrit que ses écarts, donc son son changerait sans que rien ne le signale.
- Le registre des réglages et le protocole sont dans `mac/contrats/` : le C++ et le TypeScript en sont fabriqués. Ne les écris jamais à la main des deux côtés.
- Un message nouveau prend son code dans la plage de ta fiche : cent fois son numéro, plus 0 à 99 (S07 : de 700 à 799). `messages.json`, `figes/messages.json` et `vecteurs/trames.json` sont communs : ajoute à la fin, et nomme tes messages dans ton message de fin, le pilote arrange la fusion.

## Le code

- En français, comme le reste du dépôt : noms, commentaires, textes. Les nombres à la française. Les textes de l'interface dans `mac/app/src/interface/textes/`, nulle part ailleurs.
- C++20, avertissements en erreurs, ni exception ni RTTI dans le fil du son. TypeScript strict, pas de `any`.
- Chaque fichier C++ inclut lui-même l'en-tête standard de ce qu'il nomme : `<algorithm>` pour `std::fill` ou `std::min`, `<cstring>` pour `std::memcpy`, `<cmath>`, `<numeric>`… Le moteur se compile sans les inclusions de courtoisie de la bibliothèque standard (`_LIBCPP_REMOVE_TRANSITIVE_INCLUDES`), parce que la CI prend un clang plus récent, qui en inclut moins.
- La CI compile aussi avec le clang d'Xcode 16, plus ancien que celui de la machine. Il refuse à tort (`-Wfunction-effects`) qu'on lise par un indice un tableau de pointeurs de fonction `[[clang::nonblocking]]` : range le pointeur dans une structure (`Joue`, dans `src/voix/oscillateurs/oscillateurs.cpp`), ou passe par un `switch`.
- Electron : `contextIsolation`, `sandbox`, pas de `nodeIntegration`, CSP stricte, aucun contenu distant, aucune connexion réseau.
- Aucune dépendance de plus sans raison écrite. Ce que l'app embarque : seulement MIT, BSD, ISC, zlib, Apache-2.0 ou OFL. Un outil qui n'est pas embarqué peut aussi être sous MPL-2.0 ou BlueOak. Jamais GPL, AGPL ni LGPL. Versions figées.
- Les fichiers communs de l'app (`package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.js`, `outils/construire.mjs`) n'ont qu'un propriétaire par vague : ta consigne dit si c'est toi. Sinon, dis dans ton message de fin ce qu'il t'y faudrait.
- Tes textes d'interface dans un fichier à toi sous `textes/` (un par fiche) : deux sessions n'écrivent pas le même.
- L'interface suit les maquettes : `mac/maquettes/*.png` pour comparer, `outils/maquettes_mac_base.py` pour les mesures et les teintes exactes.

## La carte

### Les commandes

- `make -C mac` : les contrats, le moteur, l'app, dans `mac/build/`. `make -C mac lancer` ouvre l'app. Le moteur fait trois programmes : `atelier-moteur`, `atelier-essais` et `atelier-apercu`.
- `make -C mac essais-moteur` (le moteur seul : ses essais, puis sous les sanitaires), `make -C mac essais-app` (l'app seule, avec le moteur tel quel), `make -C mac cadence` (les images sautées de l'interface : à l'heure de l'écran, donc sur une machine calme, par le pilote). `FILS=3` borne les compilations à la fois.
- `make -C mac essais` : tout ; 0 échec et aucun avertissement (un avertissement de compilation ou de l'éditeur de liens est un échec). Dans l'ordre : `contrats/essais.py` ; `atelier-essais` tel quel, puis avec AddressSanitizer et UBSan, puis avec RealtimeSanitizer si le clang de LLVM est là ; `npm run verifier` (svelte-check, ESLint, Prettier) ; `npm test` ; `npm run essai:app`.
- `make -C mac contrats` : vérifie les contrats et fabrique `moteur/gen/` et `app/src/gen/`. `make -C mac figer` : note les identifiants nouveaux dans `contrats/figes/` (à committer avec le réglage).
- `make -C mac banc` (les mesures), `make -C mac ecoute` (les WAV dans `build/ecoute/`), `make -C mac maquettes` (refait `mac/maquettes/*.png`), `make -C mac propre`.
- `make -C mac paquet` (l'app et son DMG, dans `build/paquet/publier/`), `make -C mac essais-paquet` (les deux formes du paquet, puis `app/essais/paquet/` ; hors de `essais`).
- Dans `mac/app/` : `npm run forme` (Prettier), `npm run comparer -- capture.png Main`, `npm run icone` (refait `ressources/icone.icns`).

### Les dossiers

- `contrats/` : `reglages/*.json` et `reglages/effets/*.json` (le registre, un fichier par module), `adresses.json` (tranches, portées, sources, grille), `messages.json` (le protocole), `vecteurs/`, `figes/`, `generer.py`, `essais.py`, `PROJET.md` (le projet), `IMPORT.md` (ce que rend l'import), `SON.md` (un son de la sonothèque). Le mode d'emploi : `contrats/LISEZMOI.md`.
- `moteur/` : `CMakeLists.txt` (les sources se trouvent seules), `src/principal.cpp` (le programme), `src/lien/serveur.*` (la prise, le secret, le bonjour), `src/noyau/version.h`, puis un dossier par fiche (`ds`, `voix`, `batterie`, `effets`, `mixage`, `sequence`, `materiel`, `outils`) ; `essais/` (`essai.h`, `contrats.cpp`, `moteur.cpp`, `mesures/`) ; `gen/` (fabriqué).
- `app/` : `src/principal/` (Electron : `principal.ts`, `moteur.ts`, `essai.ts`), `src/pont/` (`api.ts`, `pont.ts`), `src/modele/`, `src/interface/` (`App.svelte`, `teintes.css`, `polices.css`, `base.css`, `composants/`, `cadre/`, `ecrans/`, `etat/`, `textes/textes.ts`), `src/gen/` (fabriqué) ; `essais/` (`unitaires/`, `app/`, `captures/comparer.ts`) ; `outils/` (`construire.mjs`, `photographier.mjs`, `comparer.ts`).
- `maquettes/` : les neuf photos de référence. `sons/` : les sons d'usine, un JSON par son, rangés par famille, et leur `index.json` (son `LISEZMOI.md`). `build/` : tout ce qui se refait.
- Chaque dossier a son `LISEZMOI.md` : la session qui le remplit le tient à jour.

### Les contrats, en bref

- Un réglage : `préfixe.id` (`filtre1.coupure`), une valeur **dans son unité** (Hz, ms, dB, le rang d'un choix), un code pour le protocole. Dans le code : `reglage('filtre1.coupure')` en TypeScript, `reg::id::filtre1_coupure` en C++. Sa place sur une jauge et son écriture viennent du code fabriqué (`deNorme`, `versNorme`, `ecrire` ; `reg::de_norme`, `reg::vers_norme`, `reg::ecrire`), jamais d'un calcul refait à la main.
- Ajouter un réglage : dans le fichier de son module, un `n` jamais pris, puis `make -C mac figer`. Ne touche que les fichiers de tes modules et leurs `figes/`. Retirer : `"retire": true`, jamais une ligne en moins. Un choix s'ajoute à la fin.
- Une adresse : (tranche, rang, identifiant). Tranches 0 à 4 : les pistes ; 5 et 6 : les retours Écho et Réverbe ; 7 : le général ; 255 : le morceau. Le rang selon la portée : l'emplacement d'un effet, le fût, le pas, la place d'un fil (`adresses.json`).
- Un message nouveau : dans `messages.json` avec un code jamais pris, une trame dans `vecteurs/trames.json`, puis `make -C mac figer`. Un message existant ne change pas : il en faut un autre.
- Le moteur répond `ignore` à ce qu'il ne sait pas encore faire. Quand ta fiche lui apprend un message, retire-le de ce qui est ignoré (`src/lien/moteur.cpp` ; `essais/moteur.cpp` nomme celui qui l'est encore).

### Écrire un essai

- Moteur : un fichier `.cpp` sous `moteur/essais/`, avec `ESSAI(nom) { VERIFIER(…); }` ; il s'inscrit seul. `BANC(nom)` pour une mesure, `ECOUTE(nom)` pour un WAV dans `dossier_ecoute()`. `chemin_moteur()` donne `atelier-moteur` (toujours lancé avec `--sans-son`).
- App, sans fenêtre : `essais/unitaires/*.test.ts` ou `src/**/*.test.ts` (Vitest).
- App entière : `essais/app/*.test.ts`, avec `lancerApp` de `essais/app/lancer.ts` : fenêtre cachée, moteur sans carte son, données dans `build/essais-app/`, capture à 1440 × 900.
- Une interface contre sa maquette : `comparerAMaquette(capture, 'Main', { zone, ecarts })` de `essais/captures/comparer.ts`. Dis l'écart mesuré, et regarde l'image.

### À savoir

- Les teintes : `var(--rose)`, `var(--panneau)`… de `src/interface/teintes.css`, les mêmes que `K` des maquettes (un essai le vérifie). Aucune couleur en dur. La police est Inter, embarquée (`polices.css`).
- La prise du moteur est dans le dossier temporaire de l'utilisateur (un chemin de prise Unix ne dépasse pas 103 octets, celui d'un worktree si) : un dossier unique par lancement, retiré à l'arrêt.
- Electron ne prend `--force-device-scale-factor=1` qu'à la ligne de commande : `lancerApp` et `npm run maquettes` le passent. Sans lui, une capture sur un écran Retina fait le double.
- TypeScript 7 pour les types ; ESLint lit le code avec TypeScript 6 (`eslint.config.js`), parce que typescript-eslint n'a pas suivi. Ne « répare » pas ce montage sans avoir vérifié que typescript-eslint lit TypeScript 7.
- npm refuse les scripts d'installation non approuvés (`allowScripts` de `package.json`).

### Depuis la vague 1

- **Le moteur** : `atelier-moteur --rendre x.sds x.wav`, `--importer x.sds` (le JSON de `contrats/IMPORT.md`), `--demo x.sds` ; toujours `--sans-son` dans un essai. Ce qu'il reçoit est dans `src/lien/moteur.cpp`. Une seule console DS par processus (`src/ds/`). Un champ ajouté à `projet_t` s'ajoute à `src/outils/importer.cpp` : un essai le réclame. Un essai qui écrit un fichier prend un `Dossier` (`essais/outils/lecture.h`). `make -C mac ecoute` écrit la démo et ses pistes.
- **La coque** : `src/principal/` (le moteur surveillé, les fichiers, la carte), `src/pont/`, `src/interface/etat/` (`magasin`, les envois regroupés). Dans un essai : `ATELIER_VOLUMES` désigne de faux volumes, `lancerApp` prend des ordres, `FAUX_MOTEUR` et `FauxPont` rejouent une télémétrie écrite d'avance. La fenêtre n'envoie pas `exporter` : elle passe par `fichiers.exporter`.
- **Les composants** : `src/interface/composants/` (tout s'importe d'`index.ts`, le mode d'emploi dans son `LISEZMOI.md`), `galerie/`, `outils/galerie.ts` (`npm run galerie`), `essais/app/galerie.test.ts`. Trois règles : `--piste` donne la teinte de la piste ; une cellule se règle par `changer(valeur, geste)`, et un même numéro de geste vaut une seule annulation ; `suivre` de `boucle.ts` est la seule boucle d'image.
- **Le modèle** : `src/modele/` (son `LISEZMOI.md` : s'en servir, les opérations), `contrats/PROJET.md` (le fichier, ce que joue une piste, ce que les messages supposent du moteur). `Historique` tient le projet ouvert.
- Les notes de passage des fiches finies sont dans le dossier de notes que l'app partage entre les sessions (`S01-console-ds.md`, `S02-coque.md`, `S03-composants.md`, `S04-modele.md`) : lis celles dont ta fiche dépend.

### Depuis la vague 2

- **Écrire un module du son** (un oscillateur, un filtre, une source de modulation, un effet, la batterie) : le `LISEZMOI.md` de son dossier (`src/voix/`, `src/batterie/`, `src/effets/`, `src/mixage/`), son interface dans `src/noyau/modules.h` (figée), l'exemple du dossier, puis `essais/mesures/LISEZMOI.md`. Le reste de l'ossature : `src/noyau/LISEZMOI.md`. Un module s'inscrit seul (`fabrique::Inscription`, une variable de son `.cpp`), au rang `VRAI` pour remplacer l'exemple : aucun fichier commun à modifier. Toute méthode du fil du son, redéfinitions comprises, porte `[[clang::nonblocking]]`. Les réglages arrivent dans leur unité, lissés et menés par la grille, une valeur par trame (`lot.r[port][i]`) : un module ne les lisse pas une seconde fois.
- **Le banc** : `banc::Etabli` (un moteur hors ligne : régler, jouer, rendre), une mesure par promesse (`essais/mesures/banc.h`), `banc::mesurer_effet` pour les cinq vérifications de tout effet. `banc.h` est commun : une mesure qui lui manque s'écrit dans ton dossier d'essais, et se dit dans ton message de fin. `make -C mac banc` donne la charge.
- **Les deux côtés** : `piste.cote` dit qui joue une piste. 1, la valeur par défaut : le moteur Atelier, et la console DS se tait ; un projet importé de la DS dit 0 pour ses cinq pistes. Le son de la console entre dans le général de l'Atelier (la tranche 7 de `niveaux`). L'écoute seule l'emporte sur le muet, partout.
- **Le séquenceur Atelier** : `src/sequence/` (son `LISEZMOI.md`), ce qu'il joue sort en événements de `src/noyau/evenement.h`. Dans un essai, `essai.h` a sa propre `Sorte` : `using Fait = atelier::Sorte;` pour celle des événements. `#include <sequenceur.h>`, entre chevrons, pour celui de la DS.
- **Poser un écran** : écrire `src/interface/ecrans/<nom>/Ecran.svelte`, que le cadre trouve seul (`son`, `modulation`, `effets`, `pas`, `sonotheque`, `batterie`, `mixage`) ; aucun fichier commun à toucher. Sa place, à 1440 × 900 : 1200 × 642 sous les onglets, 1200 × 780 pour Mixage ; la plus petite fenêtre fait 1180 × 760. Racine en `flex: 1; min-height: 0`. L'écran n'est pas refait quand on change de piste : lire `atelier.piste` dans un `$derived`. Les modes d'emploi : `cadre/LISEZMOI.md`, `etat/LISEZMOI.md`, `ecrans/LISEZMOI.md`.
- **Changer le projet** : toujours par `atelier.regler(adresse, valeur, geste)` ou `atelier.faire(operation, geste)` (`etat/atelier.svelte.ts`), jamais par `magasin.envoyer` : sinon rien ne s'enregistre ni ne s'annule.
- **Un écran contre sa maquette** : ajouter ses zones à `VUES_DU_CADRE` (`outils/galerie.ts`) ; `galerie/EnVrai.svelte` pose le vrai cadre devant un faux moteur, avec la vraie démo. `essais/app/cadre.test.ts` compare, `essais/app/atelier.test.ts` fait le jalon avec le vrai moteur. Dans un essai de l'app, un bouton se trouve par son `aria-label`, sinon par la première ligne de son texte.
- Les notes de passage de la vague : `S05-cadre-importer.md`, `S06-ossature.md`, `S07-sequenceur.md`.

### Depuis la vague 3

- **Qui mène** (S08) : un projet de l'app (entre `projet_debut` et `projet_fin`) est joué par le séquenceur Atelier, toutes pistes ; la console DS joue celles du côté DS, menée par lui. Un `.sds` seul (l'écoute d'Importer) : la console, avec son séquenceur. Les deux côtés sont alignés (S19). Le détail : `src/lien/LISEZMOI.md`.
- **Le son** : les oscillateurs (`src/voix/oscillateurs/`, huit tables d'ondes fabriquées au lancement), les filtres (`src/voix/filtres/`, dix types dont les trois de la DS), les modulations (`src/voix/enveloppes/`, `lfo/`, `modulation/`), la batterie (`src/batterie/`, ses modèles dans `modeles.json`), les 25 effets (`src/effets/couleur/`, `mouvement/`, `espace/`, `dynamique/`). Chaque dossier a son `LISEZMOI.md`, avec ses mesures et ce qu'il dit de la DS (`oscillateurs/` : la table « DS → Atelier » ; `filtres/depuis_ds.h` ; `modulation/ds.h` ; `batterie/modeles.h` ; `effets/espace/depuis_ds.h`).
- **Les sons de la DS dans ce moteur** (S14, S35) : `src/outils/importer_son.*` ; la comparaison avec la console dans `essais/tels_quels/` (`atelier-essais --banc tels_quels_tableau` écrit `build/tels-quels.html`, en 5 minutes). Ce qu'il a fallu donner au moteur pour les rejoindre se choisit, et vaut 0 par défaut : `melange.unisson` (chaque voix de l'unisson entière), le bruit « DS » de `melange.bruit_sorte`, `melange.glisse_loi` (la glisse de la console), `fut.ds_couleur`, `general.continu` (le passe-haut de la sortie de la console). L'import les pose pour les sons de la DS, sauf `general.continu` : c'est l'app qui l'allume. Ce qui s'en écarte encore : son `LISEZMOI.md`.
- **Le mixage** (S19) : `src/mixage/` (l'alignement, le général et son limiteur, l'intensité, la vraie crête, les spectres, les sondes). L'export rend le projet entier (`src/outils/rendre_projet.cpp`, `atelier-moteur --rendre - x.wav --messages`). La télémétrie de plus : `jouent`, `baisses`, `modulations` ; `sondes` et `spectres` ne se calculent que sur demande (`ecoute`).
- **Écrire un effet** : `src/effets/LISEZMOI.md` dit ce que les familles faites laissent à reprendre tel quel. `lot.hauteur` donne aux effets la note de la piste. `banc::mesurer_effet(…).sans_clic()` dit si changer un réglage clique. Une borne de coût ne s'affirme pas sous un sanitaire : `banc::sous_sanitaire()`. Un effet dit `reduction_db()` s'il baisse le son, `silence_s()` s'il peut se taire plus de huit secondes avant de sonner encore.
- **Suréchantillonner** : `Surech` (`src/noyau/surech.h`) est plat jusqu'à 20 kHz et ne garde rien de sûr au-dessus : une comparaison se fait dans cette bande. Son retard se lit (`surech_->retard()`), il ne s'écrit jamais en dur : il a déjà changé une fois.
- **Un fil** vers la voix, un effet, un fût ou la tranche a sa courbe, son « via », ses bornes, son décalage et son lissage. `lfo.stereo` est sans effet. Un verrou fait sauter sans glisser un réglage continu de la voix ou d'un fût (`src/noyau/table.h`) ; celui d'un effet y va en 4 ms (S35), le fader en 2 ms, et les effets de mouvement s'en gardent (`Pente`, dans `src/effets/mouvement/horloge.h`).
- **Les claviers** (S40) : Core MIDI derrière une interface (`src/materiel/midi.*`), `src/lien/claviers.*`, `src/sequence/direct.*` ; dans l'app, `atelier.claviers` et `atelier.capturer` (`etat/LISEZMOI.md`). Aucun essai n'ouvre un vrai port.
- **Les réglages et les menus** (S27) : `ecrans/reglages/` (une fenêtre par-dessus l'écran, pas une page du cadre), `principal/menus.gabarit.ts`. Une commande de menu : `textes/menus.ts` (`COMMANDES`), son entrée dans le gabarit, son cas dans `executer` (`ecrans/reglages/commandes.ts`) ; elle s'essaie par `app.demander({ faire: 'menu', id })`.
- **L'aperçu de la console** (S28) : `atelier-apercu x.sds x.png`, un programme à côté du moteur (`src/outils/apercu.c` : l'interface de la DS et sa fausse console, compilées telles quelles) ; `principal/apercu.ts`. Sa référence : `contrats/vecteurs/apercu/` ; elle se refait si la page Pas de la DS ou la démo change.
- **Essayer le moteur entier** dans un essai : `essais/lien/regie.h` (mené par ses messages, l'essai donne les blocs de la carte, une heure simulée, des ports MIDI écrits d'avance ; une seule `Regie` à la fois ; elle a le vrai général, qui retarde tout de 208 trames). `atelier-essais <début de nom>` ne lance qu'une partie des essais ; tous prennent six minutes.
- **Un écran** : Son, Modulation, Effets, Pas, Batterie, Mixage et Sonothèque sont faits (`ecrans/<nom>/`, chacun avec son `LISEZMOI.md`) : ce sont les exemples. Les lois qu'ils dessinent sont recopiées du moteur en TypeScript : une loi changée dans le moteur s'y reporte. Une vue ajoutée à `VUES_DU_CADRE` est comparée d'office à sa maquette par `essais/app/cadre.test.ts` ; ses tolérances vont dans `PERMIS`, avec leur raison. Le cadre ôte le focus à tout `<button>` cliqué : un pad qui doit garder les flèches, Suppr ou la molette est un `div role="button"` avec `tabindex`. ESLint refuse `Set` et `Map` dans un `.svelte.ts` : les mettre dans un `.ts`. `.tete` de `Module` couvre toute la ligne du titre : ce qu'on pose à droite passe par `outils`.
- **Regarder le moteur** (S29) : un écran qui montre une mesure (l'onde du fil, les modulations, un spectre) la demande par `regarder(() => ({ sondes: atelier.piste }))` à sa création et la lit dans `atelier.regards` ; il n'envoie jamais `ecoute` lui-même, une seule demande vaut pour toute l'app. Ce qu'un écran garde avec le projet (une page, une voie, une vue) passe par `Garde` (`etat/garder.ts`) ; ce qui est à l'app et non au projet va dans `localStorage`. Le mode d'emploi : `etat/LISEZMOI.md`.
- **Le registre dit plus** (S29) : `texte_min` et `texte_max` écrivent le bas et le haut d'une course (« Non »), et la `note` d'un réglage arrive dans le TypeScript fabriqué : une cellule s'en sert pour dire ce qu'un réglage ne fait pas encore.
- **Les sons** (S30) : un son est un fichier de `mac/sons/<famille>/`, au format de `contrats/SON.md` ; aucun ne s'écrit à la main sans passer par les commandes de `mac/sons/LISEZMOI.md` (`atelier-moteur --sons`, `--mesurer-sons`, `--niveler-sons`, `--ecouter-sons` ; `atelier-essais --banc sons_tous` juge tout). Les sons de la DS et leur version poussée se refont par `--sons` dès que l'import ou le moteur change de son : l'essai `sons_ceux_de_la_ds_suivent_l_import` le réclame. Dans l'app : `modele/sons.ts`.
- **Écrire un son neuf** (S32 à S34) : « Ajouter un son » de `mac/sons/LISEZMOI.md` (l'écrire, `--niveler-sons`, `--mesurer-sons`), puis le banc de sa famille (`atelier-essais --banc s32`, `s33` ou `s34`), qui juge chaque macro d'un bout à l'autre. Deux sons ne portent jamais le même nom, toutes familles confondues : `s34_le_compte_y_est` le refuse. Un kit est un son de la famille `kits` : il ne va qu'à la batterie.
- **La Sonothèque** (S26) : `ecrans/sonotheque/`. Les sons entrent dans l'app à la construction de l'interface (`sources.ts`, un fichier chacun, à la demande) : un son ajouté à `mac/sons/` y est à la construction suivante, et l'app construite ne lit pas le dépôt. Écouter sans charger : `atelier.essayer(operation)` et `finirEssai()` (`etat/atelier.svelte.ts`) ; `faire`, `annuler`, `refaire`, `choisirPiste`, `aller`, `ecouter` et `exporter` défont l'essai d'abord, et une action nouvelle sur le projet passe par eux ou appelle `finirEssai()`. « Mes sons » sont dans le `localStorage` de l'app (clé `mes-sons`).
- **Varier et Croiser** (S31) : `modele/varier.ts` (huit variations semées d'un son) et `modele/croiser.ts` (quatre sons aux coins, un point entre eux), tout s'importe de `modele/index`. `varier.niveau.ts` prévoit le niveau d'un son par une voix réduite, qui recopie les lois de `moteur/src/voix/` : une loi changée dans le moteur s'y reporte, un essai le réclame. `atelier-moteur --intensites` mesure des sons à la chaîne.
- **Le coupe-continu** (la suite de S29) : `modele/continu.ts`. Un changement de côté passe par `atelier.faire` ou `atelier.essayer`, sinon le coupe-continu ne suit pas ; un essai qui compte les messages d'un changement de côté en trouve un de plus. `pourquoi="…"` grise une `Cellule` et met la raison dans sa bulle ; un glissé revenu à son départ rend la valeur exacte, un temps sous 1 ms compris.
- **Un défaut connu a son essai** (S42) : écrit avec `it.fails` dans `essais/app/`, il passe tant que le défaut est là et se plaint quand il est corrigé ; il devient alors un `it`. Les parcours de l'app entière, avec le vrai moteur : `essais/app/LISEZMOI.md`. `ATELIER_HEURE=1` y rend une heure entière de morceau, en quarante minutes.
- **Les essais du moteur** (S41) : `ESSAI_DE_MESURE(nom)` pour un essai de précision, que `--court` saute (les passes sous sanitaires) ; `atelier-essais --durees` donne les trente plus longs. Rien ne dépend de l'heure ni du premier message venu : pour débusquer un essai fragile, `taskpolicy -b <le programme d'essai>`, vingt fois. Un essai lance le moteur par `essais/moteur_lance.h` (`posix_spawn`, jamais `fork` : sous AddressSanitizer le fils meurt dans un verrou).
- **Un claquement** (S42, S46) se cherche en refaisant le geste plusieurs fois et en gardant le pire : sa hauteur dépend de l'endroit de l'onde où il tombe. Dans le moteur : `atelier-essais --banc effets_poser`, effet par effet. Un fondu va en S (`doux()`, `src/mixage/fondu.h`) : en ligne droite, il laisse à lui seul −70 à −87 dB.
- **Les filtres de `src/noyau/surech.cpp`** (S41) sont écrits pour NEON, plusieurs sorties de front : chaque sortie fait les mêmes opérations dans le même ordre qu'une sortie seule, et `surech_les_etages_au_bit_pres` le garde. Pas de vDSP là : l'ordre des additions changerait toutes les empreintes.
- Un essai de l'app qui laisse un projet modifié ferme l'app par `kill('SIGKILL')` : un arrêt poli demande s'il faut enregistrer, et l'app reste ouverte derrière l'essai.
- **Le paquet** (S43) : `app/electron-builder.cjs`, `app/outils/paquet.mjs`, `app/ressources/` (son `LISEZMOI.md` : construire, ouvrir, signer). Deux formes, pareilles au fichier témoin `essais-permis` près : `build/paquet/publier/`, avec le DMG, et `build/paquet/essai/`, jamais publiée. **Aucun essai ne lance la forme à publier** : sans mode d'essai, elle ouvrirait une vraie fenêtre et la carte son ; elle se regarde sans se lancer (`essais/paquet/forme.test.ts`). La forme d'essai se lance par `lancerApp`, quand `ATELIER_PAQUET` la désigne. Ce qui s'embarque de plus s'ajoute à `electron-builder.cjs` ; un programme de plus va à côté d'`atelier-moteur` (`extraResources`), et `paquet.mjs` le signe. Il ne se construit pas depuis un dépôt posé sous `/tmp` ou `/private` : electron-builder refuse d'y prendre des fichiers hors de `mac/app/`, et l'app construite est dans `mac/build/app/`. La signature d'un compte Apple et la notarisation ne se lancent jamais.
- **Rien de la machine ne part dans le paquet** (S43) : le moteur se compile pour macOS 13.0 (`moteur/CMakeLists.txt`, la même version que dit `electron-builder.cjs`) et sans chemin de la machine (`-ffile-prefix-map`) ; l'essai du paquet cherche le dossier personnel et le dépôt dans tout ce qu'il contient. Un chemin absolu donné au moteur par une définition de compilation s'y verrait : il reste dans `atelier-essais`, qui n'est pas embarqué.
- **Les fils du son hors du groupe de travail** (S47) : `etat/fils.ts` (`magasin.fils`), que la barre et Réglages › Son montrent. `REPOS` de `moteur/src/lien/moteur.cpp` y est recopié : changé d'un côté, il se reporte de l'autre. `FAUX_FILS=1` donne une carte au faux moteur. Un dessin d'effet neuf passe par `zone` et `ampleur` de `ecrans/effets/dessins.ts`, pour rester lisible dans la plus petite fenêtre.
- Le tempo se règle au dixième. Le registre compte 515 réglages, le protocole 48 messages.
- Les notes de passage de la vague, dans le dossier de notes partagé : une par fiche, de `S08-brancher.md` à `S40-claviers-horloge.md` ; celles des sons : `S26-ecran-sonotheque.md`, `S30-sonotheque.md`, `S32-sons-nappes-claviers-cloches.md`, `S31-varier-croiser.md`, `S33-sons-basses-solos-voix.md`, `S34-sons-percussions-textures-kits.md`, `S35-tels-quels-suite.md` ; celles de la fin : `S41-charge-temps-reel.md`, `S42-app-a-l-essai.md`, `S46-defauts-app.md`, `S47-ecrans.md`, `S43-paquet.md`.
