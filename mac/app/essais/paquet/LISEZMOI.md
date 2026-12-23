# essais/paquet : l'app empaquetée

`npm run essai:paquet` construit les deux formes du paquet (`ressources/LISEZMOI.md`), puis les essaie. Hors de `make -C mac essais`.

- `forme.test.ts` : sans rien lancer. Les deux formes sont les mêmes au témoin et à la signature près ; signature, fusibles, `Info.plist`, architecture, version visée, dépendances, aucun chemin de la machine ; le DMG se monte et contient l'app ; Gatekeeper la refuse.
- `parcours.test.ts` : la forme d'essai lancée, fenêtre cachée, sans carte son : le parcours de `essais/app/parcours-projet.test.ts`, les deux programmes embarqués, un son de la sonothèque, le paquet sans `atelier-apercu`, un environnement vidé. `ATELIER_PAQUET` dit à `essais/app/lancer.ts` de lancer cette app-là.

**Le paquet à publier n'est jamais lancé** : sans le témoin, il ne doit pas écouter les variables d'essai, et ouvrirait une vraie fenêtre.
