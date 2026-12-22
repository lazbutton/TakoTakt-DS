# TakoTakt Atelier : ce qui vient d'ailleurs

Chaque dépendance, sa version figée, sa licence, et pourquoi elle est là. Ce que l'app embarque : seulement MIT, BSD, ISC, zlib, Apache-2.0 ou OFL. Un outil qui n'est pas embarqué peut aussi être sous MPL-2.0 ou BlueOak. Jamais GPL, AGPL ni LGPL. Les versions exactes de tout l'arbre sont dans `app/package-lock.json`.

## Ce que l'app embarque

| Quoi | Version | Licence | Pourquoi |
|---|---|---|---|
| Electron (avec Chromium et Node) | 45.8.2 | MIT (Chromium : BSD et autres, listées par Electron) | La fenêtre : les maquettes sont en HTML |
| Svelte | 5.63.0 | MIT | L'interface |
| Inter, par `@fontsource-variable/inter` | 5.3.2 | OFL-1.1 | La police des maquettes, avec ses deux axes (graisse, taille optique) ; aucun contenu distant |

Le moteur n'embarque rien d'un tiers : la bibliothèque standard du C++ et les cadres de macOS.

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

`typescript-eslint` déclare ne marcher qu'avec TypeScript sous 6.1 : `overrides` de `app/package.json` lui fait accepter le TypeScript 7 du projet, et `app/eslint.config.js` lui donne en réalité `typescript-6`.

## Dans l'arbre, hors de la liste permise

Deux licences de dépendances indirectes ne sont pas dans la liste, sans être GPL, AGPL ni LGPL. Ce sont des outils : rien d'eux n'est dans l'app.

| Quoi | Licence | D'où |
|---|---|---|
| lightningcss 1.33.0 | MPL-2.0 | vite |
| minimatch 11.0.21, graceful-fs 4.2.12, @isaacs/nonrecursive-glob-match 1.1.9 | BlueOak-1.0.0 | eslint, typescript-eslint |

Le reste de l’arbre est sous MIT, Apache-2.0, BSD, ISC ou OFL.

## Pour compiler

Les outils de la machine, qui ne sont pas dans le dépôt : le clang d'Apple, CMake, Python 3, Node et npm ; le clang de LLVM (Homebrew) pour RealtimeSanitizer.
