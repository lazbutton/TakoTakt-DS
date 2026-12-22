# outils : ce que le moteur fait sans l'app

- `atelier-moteur --rendre <x.sds> <x.wav>` : rend le projet hors ligne. Options : `--frequence` (48000), `--format 24|32` (24 bits, ou 32 bits flottants), `--mesures n` (sinon un tour : quand accords, pistes et batterie se retrouvent à leur début), `--pistes` (un fichier par piste qui s'entend, dans le dossier `x.wav` ; ils partent ensemble, et chacun dure jusqu'à son silence), `--avance` (une ligne par centième fait). `-` : le projet vient de l'entrée standard. Le même projet donne le même fichier, octet pour octet. Après la dernière mesure, tout s'éteint (30 s au plus, puis un fondu).
- `atelier-moteur --importer <x.sds>` : le projet en JSON, tel que le dit `mac/contrats/IMPORT.md`.
- `atelier-moteur --demo <x.sds>` : écrit la démo de la DS.

`commandes.*` (la ligne de commande), `rendre.*`, `importer.*`, `wav.*` (écrit à côté, ne prend son nom qu'une fois complet).

`importer_son.*` (S14) : d'un son de la DS à ses réglages de l'Atelier, pour qu'il reste le même. `importer_son(patch, volume)` rend les réglages de l'instrument, ses fils et sa tranche ; `importer_echo` l'écho du projet sur le retour Écho ; `importer_kit` le volume et les envois du kit ; `prereglage_proche` le son d'usine le plus proche ; `champ_atelier` le champ « atelier » de l'import. Chaque conversion refait le calcul en entiers de la console (`cuire`, `source/coeur/synthe.c`) : **un calcul changé là se reporte ici**, un essai compare les deux pour 257 sons. La table des conversions, la mesure contre la console et ce qui ne se traduit pas : `essais/tels_quels/LISEZMOI.md`.

Un champ ajouté à `projet_t` s'ajoute à `importer.cpp` : un essai lit les en-têtes de la DS et le réclame.
