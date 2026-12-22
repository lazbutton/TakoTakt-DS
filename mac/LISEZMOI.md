# TakoTakt Atelier

L'app Mac de TakoTakt DS : elle ouvre les projets de la DS (`.sds`) et pousse leurs sons plus loin. En construction, session par session : le plan est dans `PLAN.md`, les technos et leurs raisons dans `TECHNOS.md`, les règles des sessions dans `CLAUDE.md`.

Aujourd'hui (après la vague 1) : le moteur joue, importe et exporte les projets de la DS avec leur son exact (`make -C mac ecoute` écrit la démo en WAV) ; l'app lance et surveille le moteur, lit la carte de la R4 et tient un projet `.atelier` ; les composants des maquettes sont faits (`npm run galerie -- --ouvrir`, dans `mac/app/`). La fenêtre de l'app est encore vide : le cadre et l'écran Importer sont la fiche suivante.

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
- `make -C mac lancer` : ouvre la fenêtre. Elle lance le moteur et affiche sa version.
- `make -C mac essais` : tout, à 0 échec et sans avertissement. Les essais du générateur des contrats ; ceux du moteur, trois fois (tel quel, avec AddressSanitizer et UBSan, avec RealtimeSanitizer) ; les types, ESLint et Prettier de l'app ; ses essais unitaires ; l'app entière, fenêtre cachée. Aucun essai ne joue de son ni n'ouvre de fenêtre visible.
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
