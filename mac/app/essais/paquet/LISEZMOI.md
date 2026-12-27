# essais/paquet : l'app empaquetée

`npm run essai:paquet` construit les trois formes du paquet (`ressources/LISEZMOI.md`), puis les essaie. Hors de `make -C mac essais`.

- `forme.test.ts` : sans rien lancer. Les trois formes sont les mêmes, à un fichier de leur archive et à la signature près : la comparaison descend dans l'archive (`formes.ts` la lit), octet pour octet ; signature, fusibles, droits, `Info.plist`, UUID du programme (pas celui d'Electron), empreintes de l'archive et de ses fichiers, architecture, version visée, dépendances, aucun chemin de la machine ; le DMG se monte et contient l'app ; Gatekeeper la refuse.
- `parcours.test.ts` : la forme d'essai lancée, fenêtre cachée, sans carte son : le départ, la carte, les sons ; le parcours entier (`essais/app/compo-parcours-entier.test.ts`), les deux programmes embarqués, un son de la sonothèque, le paquet sans `atelier-apercu`, un environnement vidé. `ATELIER_PAQUET` dit à `essais/app/lancer.ts` de lancer cette app-là.

- `ecoute.test.ts` : ce qu'un paquet écoute du dehors (S44). Sans témoin : aucune variable d'essai, aucune option, pas de `ELECTRON_RUN_AS_NODE`, de `NODE_OPTIONS` ni de débogueur ; une archive retouchée ne se lance pas ; le cache de code de Node n'est pas lu par une app que macOS lance ; le temps d'exécution durci avec le seul droit de `droits.plist`.
- `coque.test.ts` : `essais/app/securite.test.ts`, tel quel, sur la forme d'essai.
- `double-clic.test.ts` : un fichier que macOS donne (S48). Sur la forme gardée (`GARDE_FICHIER`) : l'app publiée s'en charge avant d'être prête et n'en lit rien ; un chemin dans sa ligne de commande ou son environnement est ignoré. Puis `essais/app/double-clic.test.ts`, tel quel, sur la forme d'essai.
- `formes/` : ce que chaque forme a de plus dans son archive.
- `oublier.ts` : après le dernier essai, macOS oublie les deux formes d'essai. Il retient toute app lancée et ce qu'elle dit ouvrir : sans cela, un double-clic sur un morceau ouvrait une forme d'essai au lieu de l'app installée.

**Le paquet à publier n'est jamais lancé** : sans le témoin, il n'écoute pas les variables d'essai, et ouvrirait une vraie fenêtre. Ce qu'il écoute se regarde sur la **forme gardée** (`lancerGardee`, `essais/app/gardee.ts`) : la même, dont le garde finit à l'instant où l'app créerait sa fenêtre, avant de la montrer et avant de lancer le moteur, que la règle tienne ou non. La forme d'essai, elle, se lance toujours avec une option (`--force-device-scale-factor=1`) : si elle ne reconnaissait plus son témoin, elle refuserait de s'ouvrir.
