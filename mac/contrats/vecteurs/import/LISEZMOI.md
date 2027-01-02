# import : la démo de la DS, et ce que l'import en dit

`demo.sds` : la démo, en version 10 : aucune scène n'y a ses accords à elle. `demo.json` : ce qu'en dit `atelier-moteur --importer demo.sds` (la règle : `mac/contrats/IMPORT.md`). Le moteur vérifie qu'il écrit toujours les deux à l'identique (`moteur/essais/outils/importer.cpp`) ; le modèle de l'app s'essaie sur eux.

`samples.sds`, `samples.json` : un morceau qui nomme des sons du Lab, et ce qu'en dit l'import ; `essai.son`, le son qu'il nomme (une onde fabriquée par `moteur/essais/ds/son_d_essai.h`). Il en nomme un autre, « absent », qui n'est nulle part : c'est exprès. Les refaire : `SAMPLES=<ce dossier> atelier-essais import_le_vecteur_des_samples`.

`progressions.sds`, `progressions.json` : un morceau de la version 11, quatre scènes qui jouent les progressions A, H, B et B, et la DS était à la deuxième ; C est écrite, et personne ne la joue. Les refaire : `PROGRESSIONS=<ce dossier> atelier-essais import_le_vecteur_des_progressions`.

Si la démo ou l'import change, les refaire d'ici :

```bash
../../../build/moteur/atelier-moteur --demo demo.sds && ../../../build/moteur/atelier-moteur --importer demo.sds > demo.json
```
