# ds : la console DS

Le code de la DS (`source/coeur`), compilé tel quel : son séquenceur, son synthé, sa batterie, à sa fréquence exacte (32 728,498 Hz : le bus divisé par 1024).

- `console.*` : `ConsoleDS`. Charge un `.sds` (`projet_relire`, toutes ses versions), lit depuis une mesure, arrête, rend des blocs de 32 trames en 16 bits. Son rendu est celui du cœur seul, échantillon pour échantillon (`essais/temoin/coeur_temoin.c`). Au processeur maximum, comme l'iPhone : 32 voix, oscillateurs à deux fois la fréquence.
- `niveaux.*` : le niveau de chaque piste, de chaque fût et de l'écho. Le cœur ne sort que le mélange : après chaque bloc, son état est noté, il recalcule chaque piste seule, puis tout est remis. À l'export, `separer` le fait avant le bloc, avec les mêmes voix et les mêmes phases, et `repartir` rend à chaque piste sa part de ce que le mélange adoucit : **la somme des pistes est le mélange, au bit près**. `PriseDS` garde le son de chaque piste pour son spectre à l'écran.
- `reechantillonneur.*` : de la DS à la carte, en 64 bits. Sinus cardinal sous fenêtre de Kaiser, 204 coefficients, 512 phases. Plat jusqu'à 15 kHz, rien au-dessus de 16 364 Hz (la moitié de la fréquence de la DS) ; entre les deux, il descend (−6 dB à 15,7 kHz).
- `partition.*` : ce que le séquenceur Atelier lui fait jouer, d'un fil à l'autre et d'une fréquence à l'autre.
- `fil_console.*` : le fil qui la fait jouer. Il est seul à toucher la console : les ordres lui viennent par une file (`faire`, `demander`). Il remplit l'anneau de `materiel/` et note ce qu'on entendra (`Instantane`).

À savoir :

- **Une seule console par processus** : le cœur garde son état dans des variables globales. Une seconde arrête le programme. Un export passe donc par un autre processus (`lien/export.*`).
- **Un projet chargé remet tout à neuf** : le même projet rend toujours le même son.
- **Menée** (`menee`, `FilConsole::charger_menee`) : son séquenceur se tait, et le séquenceur Atelier la joue par `jouer`. **Elle rend alors le même son qu'avec le sien, au bit près** (`essais/ds/menee.cpp` : la démo, 24 projets au hasard, swing compris, chances tranchées). Trois règles de la DS y sont reproduites : une impulsion est du bloc où tombe son instant exact ; les notes partent au début de leur bloc de 32, les frappes à leur trame ; un pas que le swing retarde se compte en trames entières depuis son impulsion. Seule différence : la DS coupe la durée d'une impulsion à 1/65536 de trame et joue à 124,000002 BPM ce qu'on règle à 124. Sans en tenir compte, une frappe tombe parfois une trame plus tard : −44 dB sur la démo.
- **Quand** : la console ne rend un bloc que si le séquenceur est allé jusque-là. Ce qu'il décide sort `FilConsole::retard()` trames plus tard, toujours les mêmes. Un événement porte le rang du projet qui l'a décidé : ceux d'un projet parti s'oublient.
- **Menée, elle ne joue pas** ce que la DS n'a pas (les fûts 4 à 8, les verrous, le glissé), ni une piste dont la sortie, dans le `.sds`, n'a pas le synthé. Son écho suit le tempo au dixième.
- **Partir d'une mesure** : la DS ne le fait que menée par un Mac. La console lui envoie une position MIDI puis « reprise », le temps de ces deux messages sur l'horloge externe. Au plus la mesure 1023.
- **L'écoute seule** ôte la sortie synthé des autres pistes au lieu de les couper : les chances se tirent pareil, et les scènes gardent la main sur les coupures. **Comme sur la DS, elle l'emporte sur le muet** : la coupure d'une piste écoutée seule est levée le temps de l'écoute, et revient après (vérifié à chaque bloc : une scène peut couper entre-temps).
- **Une piste passée au moteur Atelier** (`cote_atelier`, d'après `piste.cote`) se tait ici de la même façon : sa sortie synthé est ôtée, ses notes en cours sont relâchées et finissent d'elles-mêmes. Rien d'autre ne change : c'est le son de la console, cette piste coupée.
- **Le tempo** de la DS est entier : quand elle mène, un tempo au dixième est arrondi, et la position dit celui qui joue. Un projet à l'horloge externe joue sur la sienne.
- Un champ ajouté à `synthe_t` se retrouve de lui-même dans `niveaux.cpp`, sauf s'il devient un grand tampon : l'essai du témoin le dirait.
