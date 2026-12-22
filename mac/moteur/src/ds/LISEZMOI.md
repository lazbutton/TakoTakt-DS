# ds : la console DS

Le code de la DS (`source/coeur`), compilé tel quel : son séquenceur, son synthé, sa batterie, à sa fréquence exacte (32 728,498 Hz : le bus divisé par 1024).

- `console.*` : `ConsoleDS`. Charge un `.sds` (`projet_relire`, toutes ses versions), lit depuis une mesure, arrête, rend des blocs de 32 trames en 16 bits. Son rendu est celui du cœur seul, échantillon pour échantillon (`essais/temoin/coeur_temoin.c`). Au processeur maximum, comme l'iPhone : 32 voix, oscillateurs à deux fois la fréquence.
- `niveaux.*` : le niveau de chaque piste, de chaque fût et de l'écho. Le cœur ne sort que le mélange : après chaque bloc, son état est noté, il recalcule chaque piste seule, puis tout est remis.
- `reechantillonneur.*` : de la DS à la carte, en 64 bits. Sinus cardinal sous fenêtre de Kaiser, 204 coefficients, 512 phases. Plat jusqu'à 15 kHz, rien au-dessus de 16 364 Hz (la moitié de la fréquence de la DS) ; entre les deux, il descend (−6 dB à 15,7 kHz).
- `fil_console.*` : le fil qui la fait jouer. Il est seul à toucher la console : les ordres lui viennent par une file (`faire`, `demander`). Il remplit l'anneau de `materiel/` et note ce qu'on entendra (`Instantane`).

À savoir :

- **Une seule console par processus** : le cœur garde son état dans des variables globales. Une seconde arrête le programme. Un export passe donc par un autre processus (`lien/export.*`).
- **Un projet chargé remet tout à neuf** : le même projet rend toujours le même son.
- **Partir d'une mesure** : la DS ne le fait que menée par un Mac. La console lui envoie une position MIDI puis « reprise », le temps de ces deux messages sur l'horloge externe. Au plus la mesure 1023.
- **L'écoute seule** ôte la sortie synthé des autres pistes au lieu de les couper : les chances se tirent pareil, et les scènes gardent la main sur les coupures. **Comme sur la DS, elle l'emporte sur le muet** : la coupure d'une piste écoutée seule est levée le temps de l'écoute, et revient après (vérifié à chaque bloc : une scène peut couper entre-temps).
- **Une piste passée au moteur Atelier** (`cote_atelier`, d'après `piste.cote`) se tait ici de la même façon : sa sortie synthé est ôtée, ses notes en cours sont relâchées et finissent d'elles-mêmes. Rien d'autre ne change : c'est le son de la console, cette piste coupée.
- **Le tempo** de la DS est entier : un tempo au dixième est arrondi, et la position dit celui qui joue. Un projet à l'horloge externe joue sur la sienne.
- Un champ ajouté à `synthe_t` se retrouve de lui-même dans `niveaux.cpp`, sauf s'il devient un grand tampon : l'essai du témoin le dirait.
