# fuzz : des octets hostiles, inventés sans fin (S44)

Un `.sds` d'une carte prêtée, un `.atelier` reçu, une trame de la prise : rien de ce qui vient d'ailleurs ne doit faire tomber le moteur, le faire sortir d'un tableau, ni lui faire rendre une valeur folle. libFuzzer invente des octets, guidé par ce qu'ils font parcourir du code, sous AddressSanitizer, UBSan et la bibliothèque standard qui vérifie ses indices.

```bash
mac/moteur/essais/fuzz/lancer.py --secondes 600
```

Il faut le clang de LLVM (`LLVM=/opt/homebrew/opt/llvm`) : celui d'Apple n'a pas libFuzzer. Une cible à la fois, sur un seul fil (le moteur entier a les siens). La construction est à part, `mac/build/moteur-fuzz/` ; les corpus et les journaux, dans `mac/build/fuzz/<cible>/`. Rien de tout cela n'est dans la construction ordinaire.

| Cible      | Ce qui entre                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| `importer` | un `.sds` tel qu'il vient, de toutes ses versions : l'import (`--importer`), et le projet redit au moteur       |
| `console`  | un `.sds` accepté, joué par la console DS pendant qu'on le manie                                                 |
| `apercu`   | un `.sds` accepté, dessiné par l'interface de la DS (`atelier-apercu`, un programme à part)                      |
| `prise`    | les octets de la prise, par le vrai serveur, avec et sans bonjour ; chaque message relu se réécrit à l'identique |
| `moteur`   | des messages bien formés aux valeurs hostiles, au moteur entier (`lien/regie.h`), qui joue entre eux             |
| `rendre`   | les mêmes, par l'export (`--rendre - x.wav --messages`)                                                          |
| `trames`   | des trames brutes à la même porte                                                                                |
| `son`      | un son en JSON, tel que le moteur le lit                                                                         |

Celui du modèle de l'app (TypeScript) : `mac/app/essais/unitaires/fuzz.test.ts`.

- **Un défaut** s'écrit dans `mac/build/fuzz/<cible>/trouve-…`. Le réduire (`lancer.py --reduire <fichier> <cible>`), le corriger, puis le ranger dans `trouves/<cible>/` sous un nom qui dit ce qu'il montre : `rejouer.cpp` le rejoue à chaque `make -C mac essais-moteur`, sous les sanitaires aussi. (`apercu` n'y est pas : c'est un autre programme ; `essais/outils/apercu.cpp` le lance.)
- **Une cible de plus** : sa fonction et sa ligne dans `CIBLES` (`cibles.cpp`), sa longueur et sa patience dans `lancer.py`. Les graines de `lancer.py` sont de vrais fichiers : sans elles, presque rien ne passe la porte.
- « Accepté » : les octets recouvrent un projet neuf, sauf son en-tête. C'est la relecture de la DS qui les ramène dans leurs bornes ; ce qu'elle laisse passer se joue.
- `un_message` (`messages.cpp`) tire des octets un message bien formé. Un message nouveau du protocole s'y ajoute.
