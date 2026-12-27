# mouvement : Chorus, Flanger, Phaser, Trémolo, Vibrato, Rotatif, Hachoir

Écrits par S16 contre l'interface `Effet`. Chacun s'inscrit seul sous sa sorte et rend le son traité seul (voir `../LISEZMOI.md`). Aucun réglage n'a été ajouté au registre.

| Fichier | Quoi |
|---|---|
| `chorus.cpp`, `flanger.cpp`, `phaser.cpp`, `tremolo.cpp`, `vibrato.cpp`, `rotatif.cpp`, `hachoir.cpp` | les effets |
| `ligne.*` | une ligne à retard dont le retard bouge, sans souffle |
| `horloge.h` | l'horloge (Hz ou tempo), les formes, et de quoi changer d'avis sans clic |
| `motifs.h` | les seize motifs du Hachoir |

## Ce que fait chaque réglage

**Les vitesses.** En Hz, l'horloge compte ses trames. Calée (`synchro`), un cycle dure la `division` ; pendant la lecture elle relit à chaque lot la place du morceau (`lot.ctx->noires`), à l'arrêt elle continue au même tempo. Le Rotatif ne se cale pas : une cabine a de l'inertie, et le registre ne lui donne pas de division.

**Chorus.** Deux à quatre copies, réparties dans le cycle (un tiers de tour entre trois voix).
- Le retard de chacune va de `retard` à `retard + profondeur`, et revient. Jamais moins de 0,1 ms.
- `stereo` range les voix de gauche à droite. Une voix lit les deux côtés au même instant : en mono, aucune ne s'annule.
- `retour` : la moyenne des voix revient dans la ligne, à 96 % au plus. `coupe_bas` : sur le son traité seul ; retiré à 20 Hz.

**Flanger.** Une copie, de `retard` à `retard + profondeur`. Son retour, de −100 à 100 %, creuse le peigne ; il est juste dès 0,1 ms. `stereo` : à 100 %, la droite est un demi-cycle derrière la gauche. `forme` : le retard va en sinus ou en triangle (les pointes un peu arrondies).

**Phaser.** Deux à douze étages, un trou pour deux étages.
- `frequence` : le centre. `largeur` : la course du centre, en octaves, à 100 % de profondeur, moitié au-dessus, moitié au-dessous ; `profondeur` en prend une part.
- `stereo` : comme le Flanger. `retour` : jusqu'à 96 %, exact à chaque trame.

**Trémolo.** Le volume va de 1 à 1 − `profondeur`.
- `forme`, `phase` et `stereo` (l'écart entre les côtés, en degrés ; à 180°, le son passe d'un côté à l'autre).
- `lissage` arrondit les sauts et les angles : à 100 %, un saut prend la moitié du cycle. La forme garde toute sa course. Sans effet sur le sinus.
- Le volume ne saute jamais : même un carré à 0 % met 3 ms.

**Vibrato.** `forme` est celle de la **hauteur** : un carré fait deux notes tenues.
- `profondeur` : de chaque côté de la note. À 200 cents, 190 au-dessus et 213 au-dessous : la même part de la fréquence des deux côtés, sinon la note dériverait.
- **Une vitesse lente demande un long retard** : la profondeur s'arrête à ce que `retard` permet, de part et d'autre de lui. En sinus, avec 5 ms : 50 cents dès 0,94 Hz, 200 cents dès 3,8 Hz ; avec 20 ms, dès une vitesse quatre fois plus lente.
- Le son sort `retard` plus tard, en plus du retard annoncé. C'est un réglage : il ne se compense pas.

**La montée** (Trémolo, Vibrato) : le temps de prendre toute la profondeur. Un effet n'entend pas les notes partir : elle repart quand le son revient après 50 ms sous −70 dB.

**Rotatif.** Un pavillon au-dessus de 800 Hz, un tambour pour le reste, en sens contraires devant deux micros. Le son entre en mono.
- `allure` : Lent, Rapide, Arrêt. `elan` : le temps de faire 95 % du chemin d'une allure à l'autre, pour le pavillon ; le tambour, plus lourd, met deux fois et demie plus. Le tambour tourne à 0,85 fois l'allure.
- `equilibre` : 0 % le tambour seul, 100 % le pavillon seul. `ecart` : l'angle entre les micros, 180° à 100 % ; à 0 %, le son est mono.
- `saturation` : l'ampli, avant les rotors.

**Hachoir.** Un pas dure un cycle de l'horloge : `vitesse` est en pas par seconde.
- `motif` : 1 à 16, seize pas chacun (`motifs.h`). Pendant la lecture, le premier pas tombe sur le premier temps du morceau.
- `largeur` : la part ouverte du pas ; à 100 %, deux pas ouverts de suite se lient. `swing` : la part que prend le premier de deux pas. `stereo` : à 100 %, la droite suit d'un demi-pas.
- `lissage` : le temps d'ouvrir, et celui de fermer ; jamais moins de 0,5 ms.

## Comment c'est fait

- **Lire entre deux échantillons** : seize points d'un sinus cardinal sous une fenêtre de Kaiser, la ligne à deux fois la fréquence de la carte (quatre fois pour le Rotatif, qui sature). C'est ce qui ôte le souffle. La boucle du Flanger et du Chorus tourne à cette fréquence : elle n'a pas à traverser le suréchantillonnage, d'où un peigne juste à 0,1 ms.
- **Des formes sans marche** : tout vient de la scie et de ses primitives. Arrondir une forme, ou passer d'une hauteur à un retard, s'écrit exactement, sans filtre ni mémoire.
- **Rien ne saute** : un retard ne se déplace pas plus vite que 0,5 ms par milliseconde (0,25 pour le Vibrato) quand on tourne un bouton : la hauteur glisse. Quand la lecture part ou se déplace, le mouvement rejoint sa place en 30 à 100 ms ; le Trémolo en 3 ms, le Hachoir tout de suite.
- **Un pas qui verrouille un réglage le fait sauter** (`noyau/table.h`) : `Pente` borne ces sauts, sans toucher au glissement de la table.

## Les courbes à dessiner (S24)

`m` : le mélange, `r` = 0,96 × retour, `F` : la fréquence de la carte.

- **Flanger**, à un retard D : H = 1 − m + m √(1 − r²) z / (1 − r z), avec z = e^(−2iπ f D).
- **Phaser**, à N étages et un centre fc : la même, avec z = e^(−2iN a), a = atan(tan(π f / F) / tan(π fc / F)).
- **Trémolo, Vibrato** : `onde()` de `horloge.h`. **Hachoir** : `DESSINS_MOTIFS`.

## Mesuré (`essais/effets/mouvement/`, MacBook Pro M4, le 22 décembre 2026)

Pour les sept : à 0 % de mélange et coupé, la sortie est l'entrée au bit près ; aucun dénormal ; le retard annoncé est le vrai ; deux rendus sont les mêmes ; la taille des lots ne change rien.

| Effet | Retard à 44,1 / 48 / 96 kHz | Coût (part d'un cœur, stéréo, 48 kHz) | Souffle | Cassure | Verrou |
|---|---|---|---|---|---|
| Chorus | 90 / 52 / 0 trames | 2 voix 0,51 %, **3 voix 0,57**, 4 voix 0,62 | −143 dB | −48 dB | −40 dB |
| Flanger | 90 / 52 / 0 | 0,46 % | −142 ; triangle −139 | −40 | −34 |
| Phaser | 0 | 2 étages 0,16 %, **4 étages 0,19**, 12 étages 0,31 | sans ligne | −46 | −33 |
| Trémolo | 0 | 0,04 % ; triangle en stéréo 0,07 | sans ligne | −60 | −54 |
| Vibrato | 90 / 52 / 0 | 0,47 % | −143 ; carré sans lissage −119 | −48 | −54 |
| Rotatif | 130 / 94 / 84 | 1,0 % ; saturé 1,1 | −158 | −48 | −39 |
| Hachoir | 0 | 0,03 % | sans ligne | −41 | −41 |

La cassure : la plus forte quand un réglage va d'un bout à l'autre, choix et bascules compris, sous la crête du son (un saut franc de 0,3 dB fait −30). Le verrou : le même réglage qui saute, sans glisser.

| Promesse | Visée | Mesure |
|---|---|---|
| Le souffle des lignes, tout ce qui n'est pas le mouvement, jusqu'à 20 kHz, sinus de 110 Hz à 15 kHz | −100 dB | −119 dB au pire (un carré sans lissage), −139 ailleurs |
| Une vitesse calée au bout de dix minutes (le vrai séquenceur, six divisions) | ne dérive pas | moins de 10⁻⁹ s |
| Les pas du Hachoir au bout de ces dix minutes, swing compris | leur trame | à 1,5 trame près |
| Le retard du Flanger, entre deux échantillons, à 44,1, 48 et 96 kHz | | −118 dB d'erreur |
| Le peigne du Flanger et le retour du Phaser contre la théorie | | 0,01 dB |
| Les cents du Vibrato | | moins de 0,001 cent |
| Le repliement de la saturation du Rotatif, à 100 % | | −85 dB au pire |

Le volume du Rotatif change de −1 dB sur un bruit, de +2,3 à 100 % de saturation.

À écouter : `mac/build/ecoute/effets/` (`make -C mac ecoute`), deux « avant » et quinze « après » au même volume. Personne ne les a encore écoutés.
