# import : la démo de la DS, et ce que l'import en dit

`demo.sds` : la démo, telle que la DS l'écrit sur sa carte. `demo.json` : ce qu'en dit `atelier-moteur --importer demo.sds` (la règle : `mac/contrats/IMPORT.md`). Le moteur vérifie qu'il écrit toujours les deux à l'identique (`moteur/essais/outils/importer.cpp`) ; le modèle de l'app s'essaie sur eux.

Si la démo ou l'import change, les refaire d'ici :

```bash
../../../build/moteur/atelier-moteur --demo demo.sds && ../../../build/moteur/atelier-moteur --importer demo.sds > demo.json
```
