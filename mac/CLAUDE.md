# TakoTakt Atelier : consignes pour les sessions Claude

L'app Mac de TakoTakt DS : elle ouvre les projets de la DS et pousse leurs sons plus loin. Un moteur en C++ sur Core Audio, une interface en TypeScript et Svelte dans Electron, deux processus. Le pourquoi : `mac/TECHNOS.md`. Le plan et la fiche de chaque session : `mac/PLAN.md`. Ces règles s'ajoutent à celles du `CLAUDE.md` de la racine.

## Ta fiche

Tu fais une fiche de `mac/PLAN.md`, et seulement elle. Lis-la, puis les fichiers qu'elle nomme.

- **Ton périmètre** : les fichiers de ta fiche. Jamais `source/`, `essais/`, `ios/`, `3ds/`, `box/`, `outils/` ni les fichiers de la racine : le code de la DS se compile tel quel, sans en changer une ligne.
- **Les fichiers du pilote** : `mac/PLAN.md`, `mac/PLAN-FAIT.md`, `mac/CLAUDE.md`, `mac/LISEZMOI.md`, `mac/Makefile`, `mac/TIERS.md`. Tu ne les modifies pas (sauf S00, qui les crée). Ce qui doit y entrer, dis-le dans ton message de fin.
- **Fini** veut dire : `make -C mac essais` à 0 échec et sans avertissement ; une mesure pour chaque promesse de ta fiche ; les captures regardées pour toute interface ; le `LISEZMOI.md` de ton dossier à jour.
- **Une visée manquée se dit.** Jamais un essai affaibli, sauté, ou une référence refaite pour qu'il passe. Écris l'écart et sa raison.
- **Ton message de fin** : ce qui est fait, les mesures, ce que tu n'as pas pu vérifier (l'écoute, le toucher), ce que le pilote doit reporter dans ses fichiers.

## Git

L'utilisateur a demandé, le 22 décembre 2026, que les sessions du plan committent et poussent.

- Ta branche seulement. Committe, puis pousse-la. Jamais `main`, jamais `atelier` (le pilote fusionne), jamais de `--force`.
- Jamais de publication : pas de release, pas de `outils/publier_*.sh`, pas de signature ni de notarisation.
- Messages en français, qui disent pourquoi. L'adresse est celle du dépôt (`user.email`, l'anonyme de GitHub) : n'y touche pas. Le dépôt est public : aucun secret, aucun chemin de la machine, aucun gros fichier.

## La machine

L'utilisateur n'est pas devant l'écran, et d'autres sessions tournent en même temps.

- **Silence** : aucun essai ne joue de son, n'ouvre de fenêtre visible, ni ne demande le micro. Rendu hors ligne, fenêtre cachée, pas de vrai port MIDI.
- Rien d'installé hors de ton worktree : pas de `brew install`, pas de `npm -g`. `npm ci` dans `mac/app/` est permis. S'il te manque un outil, dis-le et arrête-toi.
- Rien d'écrit hors de ton worktree et de son `build/`. Des noms uniques pour les prises et les fichiers temporaires.
- Ne mesure pas le temps à l'horloge dans un essai : la machine est chargée. Compte le temps de calcul, ou des échantillons.

## Le son

- **Le fil du son n'attend jamais** : ni allocation, ni verrou, ni appel système, ni journal. Ce qui y tourne porte `[[clang::nonblocking]]` ; `-Wfunction-effects` et RealtimeSanitizer le vérifient.
- Tout en 64 bits. Tout réglage continu est lissé. Les nombres dénormaux sont coupés. Le hasard est semé : un même projet rend le même fichier.
- Toute nouveauté se mesure au banc (`mac/moteur/essais/mesures/`) avant de s'écouter, et écrit un WAV dans `mac/build/ecoute/`.
- Le calcul le plus fin là où naissent des harmoniques : suréchantillonnage, anti-repliement dans les saturations (ADAA), filtres sans retard dans leur boucle (ZDF).

## Les formats

- Un identifiant de réglage ne change jamais de sens et ne disparaît jamais : c'est la règle des `P_…` de la DS. Un réglage de trop reste, marqué « retiré ».
- Un format (projet, son, protocole) qui change prend une version de plus, et un essai relit l'ancienne.
- Le registre des réglages et le protocole sont dans `mac/contrats/` : le C++ et le TypeScript en sont fabriqués. Ne les écris jamais à la main des deux côtés.

## Le code

- En français, comme le reste du dépôt : noms, commentaires, textes. Les nombres à la française. Les textes de l'interface dans `mac/app/src/interface/textes/`, nulle part ailleurs.
- C++20, avertissements en erreurs, ni exception ni RTTI dans le fil du son. TypeScript strict, pas de `any`.
- Electron : `contextIsolation`, `sandbox`, pas de `nodeIntegration`, CSP stricte, aucun contenu distant, aucune connexion réseau.
- Aucune dépendance de plus sans raison écrite, et seulement sous licence MIT, BSD, ISC, zlib, Apache-2.0 ou OFL. Jamais GPL, AGPL ni LGPL. Versions figées.
- L'interface suit les maquettes : `mac/maquettes/*.png` pour comparer, `outils/maquettes_mac_base.py` pour les mesures et les teintes exactes.

## La carte

S00 complète cette section : les dossiers, les commandes, ce que chaque module fait.
