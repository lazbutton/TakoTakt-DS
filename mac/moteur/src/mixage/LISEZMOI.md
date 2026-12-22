# mixage : les tranches, les retours, le général, les mesures, l'export (S19)

L'ossature (S06) a posé le squelette : huit tranches qui sonnent déjà, avec le minimum.

## Ce qui existe

- `noyau/tranche.h` : une tranche entière (sa table de réglages, son instrument ou son entrée, sa chaîne d'effets, son fader). Les huit sont faites par `Atelier` : les cinq pistes (0 à 4), les retours Écho (5) et Réverbe (6), le général (7).
- `fader.*` : le bout d'une tranche. `tranche.volume` (en dB ; tout en bas, −90, il est fermé), `tranche.pano` (une balance : elle baisse un côté), `tranche.largeur` (les côtés plus ou moins), le muet et l'écoute seule (5 ms, sans clic), `tranche.envoi_echo` et `tranche.envoi_reverbe` (après le fader), et ses niveaux (crête et somme des carrés, relevés par `Atelier::relever`).
- Le chemin du son (`Atelier::tour`) : chaque piste → sa chaîne → son fader → le général, et ses envois → les retours ; chaque retour → sa chaîne → son fader → le général ; le général → sa chaîne → son fader → la carte. **Le son de la console DS entre dans le général** avec les pistes de l'Atelier : le général (et son limiteur à venir) vaut pour tout.
- Un instrument peut aussi envoyer lui-même aux retours, avant les effets de sa piste (`SortieInstrument::echo`, `::reverbe`) : les envois propres à chaque fût.
- Muet et écoute seule : comme sur la DS, l'écoute seule l'emporte (`Atelier::tour`).
- Les relevés (`Releve`) : toutes les 512 trames, les niveaux des huit tranches, la crête de chaque fût, les voix. `lien/moteur.cpp` en fait les messages `niveaux` et `voix`.

## Ce qui reste à S19

- Les lois définitives du pano et de la largeur ; `general.plafond`, la colle, le limiteur du général.
- **La compensation des retards** : chaque tranche a le sien (`Tranche::retard()` : celui du filtre de retour des voix, 33 trames à 48 kHz, plus ceux de ses effets) ; la console DS a celui de son rééchantillonneur et de son avance. Rien n'est encore aligné.
- L'intensité (LUFS), la vraie crête, le spectre par tranche, les sondes du fil (`reg::sonde` : l'onde à chaque étage). Les étages « oscillateurs », « mélange » et « filtres » sont dans les voix : il faudra une méthode de plus aux interfaces de `noyau/modules.h`, avec un corps par défaut.
- La queue des effets : une chaîne tourne 30 s après la fin de son entrée (`QUEUE_S` de `noyau/tranche.cpp`).
- L'export hors ligne par le moteur Atelier : `Atelier` sans équipe, `rendre()`. Aujourd'hui `--rendre` et le message `exporter` ne rendent que la console DS (`outils/rendre.cpp`).

Mesurer : `essais/mesures/LISEZMOI.md`. L'établi (`banc::Etabli`) joue des notes sur un moteur hors ligne et règle une tranche par l'identifiant de ses réglages.
