# essais : les essais du moteur, sans dépendance

`essai.h` : `ESSAI(nom)`, `BANC(nom)`, `ECOUTE(nom)`, `VERIFIER`, `VERIFIER_PROCHE` ; un fichier `.cpp` posé ici s'inscrit seul. `atelier-essais <début de nom>` n'en lance qu'une partie.

- `contrats.cpp` : le registre et les vecteurs. `moteur.cpp` : la prise, le secret, l'arrêt.
- `moteur_lance.h` : le moteur lancé pour de vrai (toujours `--sans-son`), et une app d'essai (`envoyer`, `attendre`, `guetter`).
- `ds/` : la console contre le cœur seul, le rééchantillonneur contre ses visées. `materiel/` : l'anneau, le rappel, les tampons d'une carte. `outils/` : l'import, le rendu, le WAV (`lecture.h` : de quoi les relire). `lien/` : jouer, régler, exporter par les messages.
- `temoin/coeur_temoin.c` : le cœur de la DS seul, compilé comme les essais de la DS. Un programme à part, `coeur-temoin`.
- `noyau/` : l'ossature du moteur Atelier. `surech.cpp` (le filtre de retour contre ses visées), `ossature.cpp` (les ports, la table, le hasard, la file, l'équipe, la grille), `atelier.cpp` (les notes et les voix, les effets, les faders, un projet changé, les deux côtés, la même empreinte en un fil et en cinq). `lien/atelier.cpp` : le même par les messages.
- `sequence/` : le séquenceur Atelier. `equivalence.cpp` (la démo et 200 projets au hasard contre le séquenceur de la DS, note par note), `hasard.cpp` (les chances, sur 1 000 mesures), `jeu.cpp`, `morceau.cpp`, `robustesse.cpp` ; `outils_sequence.h` (jouer un projet des deux côtés, comparer). Dans un essai, `essai.h` a sa propre `Sorte` : écrire `using Fait = atelier::Sorte;` pour celle des événements.
- `mesures/` : **le banc** (`banc.h`, son mode d'emploi dans `mesures/LISEZMOI.md`), ses essais, le projet de charge, le coût de la console DS.

Un essai qui écrit un fichier prend un `Dossier` (`outils/lecture.h`), sous `build/`, retiré à la fin.
