# moteur : le moteur sonore de TakoTakt Atelier

C++20, un processus à part. Pour l'instant un squelette : il ouvre sa prise, répond au bonjour de l'app, note ce qu'il ne sait pas encore faire. Le son est les fiches suivantes de `mac/PLAN.md`.

- `make -C mac moteur` : `mac/build/moteur/atelier-moteur` et `atelier-essais`.
- `atelier-moteur --prise <chemin> [--sans-son]` : l'app le lance ainsi, lui écrit un secret (une ligne) sur l'entrée standard, et garde cette entrée ouverte. Le moteur écrit `pret` une fois sa prise ouverte, et s'arrête quand l'entrée se ferme. `--version` dit sa version (`src/noyau/version.h`).
- `CMakeLists.txt` : les sources de `src/` et de `essais/` se trouvent seules ; avertissements en erreurs, `-Wfunction-effects` ; `-DATELIER_SANITAIRE=adresse` (AddressSanitizer, UBSan) ou `=temps-reel` (RealtimeSanitizer, avec le clang de LLVM).
- `gen/` : le registre et le protocole fabriqués depuis `mac/contrats/` (non suivis par git).
- `essais/` : `essai.h` (`ESSAI`, `BANC`, `ECOUTE` : un fichier posé là s'inscrit seul), `contrats.cpp` (les vecteurs relus et réécrits à l'identique), `moteur.cpp` (le moteur lancé pour de vrai : sa prise, son secret, son arrêt).

Ce qui tourne dans le fil du son porte `[[clang::nonblocking]]` : le compilateur refuse qu'il appelle quoi que ce soit qui attende, et RealtimeSanitizer le vérifie en tournant.
