# TakoTakt Atelier : ce qui vient d'ailleurs

Chaque dépendance, sa version figée, sa licence, et pourquoi elle est là. Ce que l'app embarque : seulement MIT, BSD, ISC, zlib, Apache-2.0 ou OFL. Un outil qui n'est pas embarqué peut aussi être sous MPL-2.0 ou BlueOak. Jamais GPL, AGPL ni LGPL. Les versions exactes de tout l'arbre sont dans `app/package-lock.json`.

## Ce que l'app embarque

| Quoi | Version | Licence | Pourquoi |
|---|---|---|---|
| Electron (with Chromium and Node) | 45.8.2 | MIT (Chromium: BSD and others, listed by Electron) | La fenêtre : les maquettes sont en HTML |
| Svelte | 5.63.0 | MIT | L'interface |
| Inter, by `@fontsource-variable/inter` | 5.3.2 | OFL-1.1 | La police des maquettes, avec ses deux axes (graisse, taille optique) ; aucun contenu distant |
| Steinberg plug-in interfaces | 3.8.1 (build 84) | MIT | Charger les plugins d'effet de l'utilisateur (S203) : le dépôt `vst3_pluginterfaces` de Steinberg, au commit `4f547e8e` ; les interfaces seules, 28 fichiers recopiés dans `moteur/tiers/vst3/`, rien ne se télécharge à la compilation |

Les trois premières colonnes de ce tableau se lisent à l'écran (Settings, les licences : `feuilles/reglages/ecriture.ts` les relit) : elles sont en anglais, comme l'écran, et n'écrivent pas « VST », qui est une marque. La quatrième n'est que pour nous.

Le moteur n'embarque qu'une chose d'un tiers, les interfaces VST3 ; le reste est la bibliothèque standard du C++ et les cadres de macOS. Tout le SDK VST3 est sous MIT depuis sa version 3.8.0 : **jamais une version d'avant**, qui serait sous GPLv3 ou sous un contrat à signer (`moteur/tiers/vst3/LISEZMOI.md` dit comment en changer). La MIT demande que son texte accompagne l'app : `moteur/tiers/vst3/LICENSE.txt` part dans le paquet (`extraResources` d'`app/electron-builder.cjs`, sous `moteur/LICENCE-VST3.txt` ; ajouté par S223, avec l'essai du paquet qui l'attend ; aucun paquet n'avait encore été construit le 25 décembre 2026 pour le vérifier). « VST » est une marque de Steinberg : l'écran écrit « plugin ».

## Les outils (pour compiler et essayer ; rien d'eux n'est embarqué)

| Quoi | Version | Licence | Pourquoi |
|---|---|---|---|
| vite | 8.4.5 | MIT | Compile l'app |
| @sveltejs/vite-plugin-svelte | 7.4.0 | MIT | Svelte dans Vite |
| typescript | 7.1.2 | Apache-2.0 | Les types |
| svelte-check | 4.8.2 | MIT | Les types des fichiers Svelte |
| @sveltejs/ts-content-mapper | 0.2.2 | MIT | Ce qu'il faut à svelte-check pour TypeScript 7 (il le demande) |
| vitest | 5.1.2 | MIT | Les essais |
| eslint | 10.17.0 | MIT | Le lint |
| @eslint/js | 10.0.1 | MIT | Les règles de base d'ESLint |
| typescript-eslint | 8.77.0 | MIT | ESLint sur du TypeScript (la règle « pas de any ») |
| typescript-6 (typescript 6.0.3) | 6.0.3 | Apache-2.0 | typescript-eslint ne lit pas encore TypeScript 7 : il lui faut l'ancienne API. Pour l'analyse d'ESLint seulement (`app/eslint.config.js`) ; à retirer dès qu'il lira TypeScript 7 |
| eslint-plugin-svelte | 3.24.1 | MIT | ESLint sur les fichiers Svelte |
| globals | 17.15.1 | MIT | Les noms globaux connus d'ESLint |
| prettier | 3.10.3 | MIT | La mise en forme |
| prettier-plugin-svelte | 4.2.0 | MIT | Prettier sur les fichiers Svelte |
| pngjs | 7.0.0 | MIT | Lire et écrire les captures |
| pixelmatch | 8.0.0 | ISC | Comparer une capture à sa maquette |
| @types/node | 24.19.5 | MIT | Les types de Node |
| @types/pngjs | 6.0.5 | MIT | Les types de pngjs |
| electron-builder | 26.18.0 | MIT | Le paquet : l'app montée, ses fusibles, l'empreinte de son archive, son `Info.plist`, le DMG |
| @electron/fuses | 2.1.3 | MIT | Les essais du paquet relisent les fusibles avec |

`typescript-eslint` déclare ne marcher qu'avec TypeScript sous 6.1 : `overrides` de `app/package.json` lui fait accepter le TypeScript 7 du projet, et `app/eslint.config.js` lui donne en réalité `typescript-6`.

## Dans l'arbre, hors de la liste permise

Quatre licences de dépendances indirectes ne sont pas dans la liste de ce que l'app embarque, sans être GPL, AGPL ni LGPL. Ce sont des outils : rien d'eux n'est dans l'app, qui n'a aucune dépendance à l'exécution (son archive ne contient que le code construit).

| Quoi | Licence | D'où |
|---|---|---|
| lightningcss 1.33.0 | MPL-2.0 | vite |
| minimatch 10.2.6 et 11.0.21, graceful-fs 4.2.12, @isaacs/nonrecursive-glob-match 1.1.9, chownr 3.0.0, isexe 3.1.5 et 4.0.0, minipass 7.1.3, sax 1.8.1, tar 7.5.24, yallist 5.0.0 | BlueOak-1.0.0 | eslint, typescript-eslint, electron-builder |
| argparse 2.0.1 | Python-2.0 | electron-builder, par js-yaml |
| truncate-utf8-bytes 1.0.2 | WTFPL | electron-builder, par sanitize-filename |

Python-2.0 et WTFPL sont permissives ; elles ne sont tolérées que pour ces deux outils-là, pas ajoutées à la règle. Trois paquets laissent le choix, et c'est la licence permise qui est prise : sanitize-filename (ISC), type-fest (MIT), utf8-byte-length (MIT). Le reste de l’arbre (490 paquets en tout) est sous MIT, Apache-2.0, BSD, ISC ou OFL.

npm refuse les scripts d'installation qui ne sont pas approuvés (`allowScripts` de `app/package.json`) : ceux de `fsevents` et d'`electron-winstaller` (Windows seulement) ne le sont pas, et rien n'en a besoin.

## Pour compiler

Les outils de la machine, qui ne sont pas dans le dépôt : le clang d'Apple, CMake, Python 3, Node et npm ; le clang de LLVM (Homebrew) pour RealtimeSanitizer.

Pour le paquet seulement : `codesign`, `plutil`, `hdiutil`, `sips` et `iconutil` de macOS ; et `dmgbuild` (MIT, livré avec son Python, sous la licence de la PSF), qu'electron-builder télécharge au premier DMG depuis `electron-userland/electron-builder-binaries` (la version `dmg-builder@1.2.5`, dont il vérifie l'empreinte) et garde dans le cache de l'utilisateur. Il écrit le DMG ; rien de lui n'est dans l'app.
