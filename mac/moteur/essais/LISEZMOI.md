# essais : les essais du moteur, sans dépendance

`essai.h` : `ESSAI(nom)`, `BANC(nom)`, `ECOUTE(nom)`, `VERIFIER`, `VERIFIER_PROCHE` ; un fichier `.cpp` posé ici s'inscrit seul. `atelier-essais <début de nom>` n'en lance qu'une partie.

- `contrats.cpp` : le registre et les vecteurs. `moteur.cpp` : la prise, le secret, l'arrêt.
- `moteur_lance.h` : le moteur lancé pour de vrai (toujours `--sans-son`), et une app d'essai (`envoyer`, `attendre`, `guetter`).
- `ds/` : la console contre le cœur seul, le rééchantillonneur contre ses visées. `materiel/` : l'anneau, le rappel, les tampons d'une carte. `outils/` : l'import, le rendu, le WAV (`lecture.h` : de quoi les relire). `lien/` : jouer, régler, exporter par les messages.
- `temoin/coeur_temoin.c` : le cœur de la DS seul, compilé comme les essais de la DS. Un programme à part, `coeur-temoin`.
- `noyau/` : l'ossature du moteur Atelier. `surech.cpp` (le filtre de retour contre ses visées), `ossature.cpp` (les ports, la table, le hasard, la file, l'équipe, la grille), `atelier.cpp` (les notes et les voix, les effets, les faders, un projet changé, les deux côtés, la même empreinte en un fil et en cinq). `lien/atelier.cpp` : le même par les messages.
- `sequence/` : le séquenceur Atelier. `equivalence.cpp` (la démo et 200 projets au hasard contre le séquenceur de la DS, note par note), `hasard.cpp` (les chances, sur 1 000 mesures), `jeu.cpp`, `morceau.cpp`, `robustesse.cpp` ; `outils_sequence.h` (jouer un projet des deux côtés, comparer). Dans un essai, `essai.h` a sa propre `Sorte` : écrire `using Fait = atelier::Sorte;` pour celle des événements.
- `lien/brancher.cpp`, `ds/menee.cpp`, `noyau/glisse.cpp` : le séquenceur Atelier qui mène le moteur et la console (S08). `lien/regie.h` : le moteur entier dans l'essai, mené par ses messages, l'essai donnant lui-même les blocs de la carte : répétable, sans horloge ; `Espion` note ce que le séquenceur fait jouer. Une seule `Regie` à la fois (une seule console DS par processus). `lien/projet_par_messages.h` : un `.sds` dit comme l'app le dit.
- `voix/` : `oscillateurs/` (les ondes, la hauteur, le repliement, les tables et le bruit, la voix entière ; `outils_osc.h`), `filtres/` (la réponse contre la théorie, l'auto-oscillation, le balayage, la saturation, le filtre de la DS ; `paillasse.h` : le filtre seul, sa réponse par l'impulsion, un repliement dont on donne la note), `modulation/` (enveloppes, LFO, grille, les fils de la piste, les réglages d'un son de la DS ; `outils_modulation.h` : `voix_nue`, `enveloppe`, `plus_grand_pas`), `synthe.cpp` (une voix reprise ne claque pas).
- `batterie/` : `tels_quels.cpp` (les sons de la DS, échantillon pour échantillon), `couches.cpp`, `jeu.cpp`, `modeles.cpp` ; `outils_batterie.h`.
- `effets/couleur/` : les huit effets de couleur ; `outils_couleur.h` (`EffetNu` : l'effet sans moteur, lots de toutes tailles, note, tempo ; `clics()` ; `repliement_exact()`, bien plus rapide que `banc::repliement` ; `reponse_db()`). `effets/dynamique/` : compresseur, porte, pompe, limiteur ; `outils_dynamique.h` (`cassure_en_reglant`, `vraie_crete_db`, le gain au fil du temps).
- `noyau/hauteur.cpp` : la note que suivent les effets d'une piste.
- `mixage/` : l'alignement des pistes et des deux côtés, le général, l'intensité contre la norme, le spectre et les sondes, l'export (S19).
- `mesures/` : **le banc** (`banc.h`, son mode d'emploi dans `mesures/LISEZMOI.md`), ses essais, le projet de charge, le coût de la console DS.

Un essai qui écrit un fichier prend un `Dossier` (`outils/lecture.h`), sous `build/`, retiré à la fin.
