# TakoTakt Atelier

L'app Mac de TakoTakt DS : elle ouvre les projets de la DS (`.sds`) et pousse leurs sons plus loin. En construction, session par session : le plan est dans `PLAN.md`, les technos et leurs raisons dans `TECHNOS.md`, les règles des sessions dans `CLAUDE.md`.

Aujourd'hui (après la vague 2) : **l'app joue un projet de la DS**. Elle lit la carte de la R4 ou un dossier, fait écouter un projet avant de l'importer, l'importe, le joue avec le son exact de la DS, coupe ou isole une piste, joue la piste choisie au clavier du Mac, enregistre un `.atelier`, le rouvre, exporte un WAV. Les écrans Son, Modulation, Effets, Pas, Sonothèque et Mixage sont encore vides.

En dessous, le moteur Atelier a son ossature (64 bits, huit fois la fréquence de la carte, 32 voix, un fil par piste), ses interfaces et son banc de mesure, avec des modules d'exemple ; le séquenceur Atelier joue ce que joue celui de la DS, note par note, sans être encore branché. Les vrais oscillateurs, filtres et modulations sont les fiches suivantes.

Pour l'essayer sans carte : `make -C mac lancer`, « Importer de la DS », « Choisir un dossier », puis `mac/contrats/vecteurs/import/`, qui contient la démo.

## Il faut

Un Mac à puce Apple, les outils de ligne de commande de Xcode (clang 17 ou plus), CMake 3.24 ou plus, Python 3.9 ou plus, Node 24 et npm. Le clang de LLVM (`brew install llvm`) ajoute les essais sous RealtimeSanitizer ; sans lui ils sont sautés, et dits sautés.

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
- `make -C mac essais-moteur` ou `essais-app` : un seul côté. `make -C mac cadence` : les images sautées de l'interface, à compter quand rien d'autre ne tourne sur la machine. `FILS=3` borne le nombre de compilations à la fois.
- `make -C mac contrats`, `figer`, `moteur`, `app`, `ecoute`, `banc`, `maquettes`, `propre` : voir `Makefile`.

## Ce qu'il y a

```
mac/
  contrats/     le registre des réglages, le protocole, leurs vecteurs, le générateur (LISEZMOI.md)
  moteur/       le moteur sonore, C++20 (LISEZMOI.md)
  app/          l'app, Electron, TypeScript et Svelte (LISEZMOI.md)
  maquettes/    les photos de référence des maquettes
  sons/         les sons d'usine et les tables d'ondes (à venir)
  build/        ce que les compilations écrivent (non suivi par git)
```

Deux processus. L'app lance le moteur, lui écrit un secret sur son entrée standard, se connecte à sa prise Unix (un chemin unique par lancement, dans le dossier temporaire de l'utilisateur) et lui dit bonjour avec ce secret. Le moteur s'arrête quand son entrée standard se ferme : que l'app se ferme ou plante, aucun moteur ne reste.

Le moteur ne lit jamais de JSON. C'est l'app qui tient le projet, et le lui envoie en messages : les réglages par leur code, leur valeur dans leur unité. Un réglage ou un message que le moteur ne connaît pas encore est ignoré et noté, jamais une erreur.

## Les dépendances

Chacune, sa version et sa licence : `TIERS.md`.
