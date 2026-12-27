# moteur : le moteur sonore de TakoTakt Atelier

C++20, un processus à part. Deux côtés y jouent, piste par piste (`piste.cote`) : la **console DS** (`src/ds/`), le code de la DS tel quel, avec son son exact ; et le **moteur Atelier** (`src/noyau/` et les modules de `src/voix/`, `src/effets/`, `src/batterie/`, `src/mixage/`), en 64 bits, à huit fois la fréquence de la carte. Le son de la console entre dans le général de l'Atelier.

Le **séquenceur Atelier** (`src/sequence/`) joue les pas, les accords, les scènes et les verrous à l'échantillon, et pour un projet de la DS exactement ce que joue la sienne ; ce qu'il joue sort en événements datés (`src/noyau/evenement.h`). Il se livre seul : rien ne le branche encore au moteur (fiche S08). Son mode d'emploi : `src/sequence/LISEZMOI.md`.

**Pour écrire un module du son** (un oscillateur, un filtre, une source de modulation, un effet, la batterie) : le `LISEZMOI.md` de son dossier, l'interface de `src/noyau/modules.h`, l'exemple du dossier, et `essais/mesures/LISEZMOI.md` pour le mesurer. Le reste de l'ossature : `src/noyau/LISEZMOI.md`.

Les fils : celui de la prise reçoit les messages de l'app et lui dit ce qu'on entend (`src/lien/`) ; celui de la console calcule le son de la DS un peu d'avance (`src/ds/fil_console.*`) ; celui de la carte (`src/materiel/rappel.*`) prend ce son et y fait passer le moteur Atelier, aidé de quatre fils de piste entrés dans le groupe de travail audio de la carte (`src/noyau/equipe.*`).

- `make -C mac moteur` : `mac/build/moteur/atelier-moteur` et `atelier-essais`.
- `atelier-moteur --prise <chemin> [--sans-son]` : l'app le lance ainsi, lui écrit un secret (une ligne) sur l'entrée standard, et garde cette entrée ouverte. Le moteur écrit `pret` une fois sa prise ouverte, et s'arrête quand l'entrée se ferme, après avoir lu ce que l'app avait déjà écrit dans la prise. `--version` dit sa version (`src/noyau/version.h`). `--sans-son` : aucune carte ne s'ouvre, tout avance à la même heure.
- `atelier-moteur --rendre`, `--importer`, `--demo` : sans l'app (`src/outils/LISEZMOI.md`).
- `CMakeLists.txt` : les sources de `src/` et de `essais/` se trouvent seules (une bibliothèque d'objets : un module qui s'inscrit par une variable de son fichier n'est pas jeté à l'édition de liens) ; avertissements en erreurs, `-Wfunction-effects` ; `-DATELIER_SANITAIRE=adresse` (AddressSanitizer, UBSan) ou `=temps-reel` (RealtimeSanitizer, avec le clang de LLVM). `coeur-ds` : le C de la DS, tel quel, avec `NB_VOIX_MAX=32` ; tout ce qui lit ses en-têtes reçoit la même valeur.
- `src/plugins/` : les plugins d'effet VST3 du Mac (S203). `tiers/` : ce qui vient d'ailleurs, avec sa licence ; les interfaces VST3 seules (`tiers/vst3/LISEZMOI.md`).
- `gen/` : le registre et le protocole fabriqués depuis `mac/contrats/` (non suivis par git).
- `essais/` : `essai.h` (`ESSAI`, `BANC`, `ECOUTE` : un fichier posé là s'inscrit seul), `contrats.cpp` (les vecteurs relus et réécrits à l'identique), `moteur.cpp` (la prise, le secret, l'arrêt), `moteur_lance.h` (le moteur lancé pour de vrai et une app d'essai qui lui parle), puis un dossier par dossier de `src/`. `temoin/` : le cœur de la DS seul, la référence de la console.

Ce qui tourne dans le fil du son porte `[[clang::nonblocking]]` : le compilateur refuse qu'il appelle quoi que ce soit qui attende, et RealtimeSanitizer le vérifie en tournant.
