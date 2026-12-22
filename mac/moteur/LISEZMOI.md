# moteur : le moteur sonore de TakoTakt Atelier

C++20, un processus à part. Il joue les projets de la DS avec le son exact de la DS (`src/ds/`) ; le son de l'Atelier est les fiches suivantes de `mac/PLAN.md`.

Trois fils : celui de la prise reçoit les messages de l'app et lui dit ce qu'on entend (`src/lien/`) ; celui de la console calcule le son un peu d'avance (`src/ds/fil_console.*`) ; celui de la carte vide l'anneau et ne fait rien d'autre (`src/materiel/rappel.*`).

- `make -C mac moteur` : `mac/build/moteur/atelier-moteur` et `atelier-essais`.
- `atelier-moteur --prise <chemin> [--sans-son]` : l'app le lance ainsi, lui écrit un secret (une ligne) sur l'entrée standard, et garde cette entrée ouverte. Le moteur écrit `pret` une fois sa prise ouverte, et s'arrête quand l'entrée se ferme. `--version` dit sa version (`src/noyau/version.h`). `--sans-son` : aucune carte ne s'ouvre, tout avance à la même heure.
- `atelier-moteur --rendre`, `--importer`, `--demo` : sans l'app (`src/outils/LISEZMOI.md`).
- `CMakeLists.txt` : les sources de `src/` et de `essais/` se trouvent seules ; avertissements en erreurs, `-Wfunction-effects` ; `-DATELIER_SANITAIRE=adresse` (AddressSanitizer, UBSan) ou `=temps-reel` (RealtimeSanitizer, avec le clang de LLVM). `coeur-ds` : le C de la DS, tel quel, avec `NB_VOIX_MAX=32` ; tout ce qui lit ses en-têtes reçoit la même valeur.
- `gen/` : le registre et le protocole fabriqués depuis `mac/contrats/` (non suivis par git).
- `essais/` : `essai.h` (`ESSAI`, `BANC`, `ECOUTE` : un fichier posé là s'inscrit seul), `contrats.cpp` (les vecteurs relus et réécrits à l'identique), `moteur.cpp` (la prise, le secret, l'arrêt), `moteur_lance.h` (le moteur lancé pour de vrai et une app d'essai qui lui parle), puis un dossier par dossier de `src/`. `temoin/` : le cœur de la DS seul, la référence de la console.

Ce qui tourne dans le fil du son porte `[[clang::nonblocking]]` : le compilateur refuse qu'il appelle quoi que ce soit qui attende, et RealtimeSanitizer le vérifie en tournant.
