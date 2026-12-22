# tels_quels : les sons de la DS dans le moteur Atelier

Écrit par S14. `src/outils/importer_son.*` traduit un son de la DS (ses 40 réglages `P_…`), son écho et son kit en réglages de l'Atelier ; ce dossier le prouve à la mesure, la console DS d'un côté, le moteur Atelier de l'autre.

| Fichier | Quoi |
|---|---|
| `comparaison.h`, `comparaison.cpp` | jouer un son des deux côtés, mesurer ce qui les sépare, les raisons d'un écart |
| `tels_quels.cpp` | les essais courants (une trentaine de secondes) ; `tels_quels_un` et `tels_quels_volume` pour chercher ; les WAV à écouter |
| `tableau.cpp` | la comparaison entière : 57 sons d'usine et 200 au hasard (cent tels qu'ils tombent, cent sans ce qui ne se traduit pas), six jeux chacun |

```sh
mac/build/moteur/atelier-essais tels_quels                      # les essais
mac/build/moteur/atelier-essais --banc tels_quels_tableau       # mac/build/tels-quels.html et les WAV de mac/build/tels-quels/ (17 minutes, trois processus, 240 Mo)
TELS_QUELS_SONS=usine mac/build/moteur/atelier-essais --banc tels_quels_tableau     # les sons d'usine seulement (2 minutes)
TELS_QUELS_SON=Reese TELS_QUELS_NOTE=60 TELS_QUELS_CHANGE="35=0,14=0" TELS_QUELS_DETAIL=1 mac/build/moteur/atelier-essais --banc tels_quels_un
make -C mac ecoute                                              # mac/build/ecoute/tels-quels/ : chaque son d'usine, la DS puis l'Atelier
```

`TELS_QUELS_SON` : un son d'usine par son nom, `hasard:12` (le douzième tirage) ou `depouille:112` (le même genre, sans ce qui ne se traduit pas). `TELS_QUELS_CHANGE` : des réglages posés par leur rang dans `P_…` (35 : `P_SUB`, 14 : `P_SATURATION`).

## D'un réglage de la DS à ceux de l'Atelier

`importer_son` refait le calcul en entiers de `cuire` (`source/coeur/synthe.c`), arrondis compris ; un essai compare chaque conversion à ce que le cœur tire des mêmes réglages, pour 257 sons.

| DS | Atelier |
|---|---|
| `P_FORME1`, `P_FORME2` | `osc1.onde`, `osc2.onde`, mêmes rangs. Deux exceptions, comme la console les joue : en FM une porteuse « Bruit » est un sinus, en Sync un esclave « Bruit » est une scie |
| `P_DEMITONS`, `P_DESACCORD` | `osc2.demi_tons`, `osc2.fin` (au 256e de demi-ton) |
| la fréquence de la console | `osc1.fin` et `osc2.fin` : **−2,09 centièmes**. Elle calcule ses notes pour 32 768 Hz et joue à 32 728,5 |
| `P_MIX`, `P_MODE`, `P_FM` | `melange.osc1`, `melange.osc2`, `melange.mode`, `melange.fm` |
| `P_LARGEUR`, `P_LFO_LARGEUR` | la torsion Largeur des oscillateurs en carré (sauf la porteuse d'une FM), et un fil LFO → `osc.quantite` |
| `P_SUB`, `P_BRUIT` | `melange.sub` (Carré, −1 oct.), `melange.bruit` (Blanc). Sous un unisson : le niveau de la somme des voix de la DS, de chaque côté |
| `P_UNISSON`, `P_ECART`, `P_STEREO` | `osc1` et `osc2` : `unisson`, `ecart`, `stereo` |
| la phase | `osc1.phase` Recalée ; `osc2.phase` Libre, Recalée en FM |
| `P_GLISSE`, `P_JEU` | `melange.glisse` (deux constantes de temps de la glisse de la DS), `melange.jeu` |
| `P_FILTRE` … `P_SATURATION` | `filtre1.*`, type DS (`voix/filtres/depuis_ds.h`) ; `filtre2.actif` 0 |
| `P_FA` … `P_AR` | `env_filtre.*`, `env_ampli.*` (`voix/modulation/ds.h`), **et un `palier` d'un bloc de la console (0,98 ms)** |
| `P_ENV_MOD` | un fil `env_filtre` → `osc1.fin` et `osc2.fin` (Mix, Anneau), `osc2.fin` (Sync), `melange.fm` (FM) |
| `P_LFO_FORME`, `P_LFO_VITESSE` | `lfo1.*` (`voix/modulation/ds.h`), départ Libre |
| `P_LFO_HAUTEUR`, `P_LFO_FILTRE`, `P_TREMOLO` | des fils `lfo1` → `osc1.fin` et `osc2.fin`, `filtre1.coupure` (Autour), `ampli.volume` (Haut, décalage −100) |
| `P_VELOCITE` | `filtre1.velocite` et `ampli.velocite` |
| `P_VOLUME`, et le volume du projet | `tranche.volume`, en dB |
| `P_PAN`, `P_ECHO` | `tranche.pano` (la même balance), `tranche.envoi_echo` |
| l'écho du projet | sur le retour Écho : l'effet `echo` (calé, `temps_pas`, `retour`, `croise`, `coupe_haut` 5,6 kHz, `melange` 100) et `tranche.volume` (`echo_niveau`) |
| le kit | `tranche.volume` de la batterie (le volume du kit, au carré, et celui du projet), `fut_couleur.echo` de chaque fût |

Le palier : sur la console une enveloppe avance d'un bloc à la fois, et reste un bloc en haut avant de décliner. Sans lui, une hauteur ou un indice de FM qui tombe en quelques millisecondes (un kick, une lame de kalimba) part une milliseconde trop tôt, et le son percute moins : c'est ce qui manquait aux percussions.

## Comment on compare

Chaque son est joué par le cœur de la DS **tel que la console du moteur le règle** (32 voix, oscillateurs fins), ramené à 48 kHz par son rééchantillonneur, puis par un moteur Atelier hors ligne réglé par `importer_son`. Sans son écho (celui de l'Atelier : S17). Une seconde tenue, puis relâchée ; la note part et finit au même instant des deux côtés (quinze blocs de la console durent onze tours du moteur).

Six jeux par son : E1, C3 et C5 (40, 60, 84), aux vélocités 110 et 50. Chaque mesure est l'Atelier moins la console, et un son vaut par son pire jeu.

| Mesure | Visée | Comment |
|---|---|---|
| Hauteur | ±2 centièmes | la plus forte raie de la tenue (`banc::hauteur_hz`) ; pour un unisson, le centre de la grappe de ses voix. « Sans » pour un bruit ou une tenue de moins de 170 ms |
| Niveau | ±0,5 dB | la puissance de la tenue, côté par côté |
| Enveloppe | ±1 dB | le volume par tranches de 20 ms (40 sous C2, 100 pour un bruit), tout le long de la note et de sa fin, sur 30 dB sous la tranche la plus forte, **à deux millisecondes près** |
| Harmoniques | ±1,5 dB | raie par raie jusqu'à 12 kHz, celles de l'Atelier à moins de 40 dB de la plus forte, lues des deux côtés à la même fréquence. Un son dont la hauteur ou l'indice de FM bouge : par tiers d'octave ; un bruit : par octave ; les bandes à moins de 20 dB de la plus forte |
| En plus dans la console | (sans visée) | sa plus forte raie que l'Atelier n'a pas : son repliement et son souffle |

Ce que la mesure fait pour comparer les sons et non deux tirages ou deux sorties :

- **Les phases sont calées.** La console tire au hasard la phase de l'oscillateur 2 et celles des voix d'un unisson ; l'Atelier aussi, mais pas les mêmes. Deux oscillateurs désaccordés ne battraient pas au même moment. La mesure pose dans les voix de la console les phases de départ d'un oscillateur recalé de l'Atelier, et recale l'oscillateur 2 de l'Atelier. C'est un tirage possible de la console, le même des deux côtés.
- **Un bruit se mesure sur trois tirages**, dont on garde l'écart moyen. Sur un seul, le niveau d'une bande ne se lit qu'à un ou deux dB près.
- **Le passe-haut de la sortie de la console** (5 Hz, `sortir` de `rendu.itcm.arm.c`) est posé sur le rendu de l'Atelier. Il n'est pas dans un son : il est à la sortie. Le général de l'Atelier n'en a pas ; voir « Ce qu'il manque au moteur ».
- **De 20 Hz à 14 kHz.** Au-dessus de 16,4 kHz la console n'a rien, l'Atelier continue : un bruit blanc y prend 1,7 dB de plus à pleine bande.
- **Jusqu'au silence de la console.** Dès qu'elle n'a plus de voix, elle sort du silence d'un coup et remet son passe-haut à zéro.
- **L'enveloppe à deux millisecondes près** : c'est le grain de la console. Ses enveloppes et son LFO avancent d'un bloc à la fois (1 ms), son volume va en ligne droite d'un bloc au suivant, et dans la console du moteur l'onde a 0,7 ms de retard sur son enveloppe. Quand le volume tombe de plusieurs dB par milliseconde, une tranche de 20 ms pèse surtout son début, et sa mesure dépend de la phase de l'onde à cet instant. La tranche de l'Atelier est lue à tous les décalages de −2 à +2 ms : l'écart est ce qui dépasse.
- **Rien sous −55 dB de la pleine échelle** : le souffle de la console (ses 16 bits, l'arrondi de son filtre) y pèse. Le côté presque muet d'un son tout à gauche, le creux d'un trémolo à fond.
- **Les bandes à poids égal dans le temps** : des fenêtres de 85 ms qui se recouvrent aux trois quarts, depuis avant l'attaque. Une seule grande fenêtre pèse le milieu de la tenue : un son qui tombe de quatre octaves en 50 ms s'y lit mal.

## Mesuré

`atelier-essais --banc tels_quels_tableau`, MacBook Pro M4, le 22 décembre 2026 (17 minutes). Le tableau, son par son : `mac/build/tels-quels.html`.

| | Sons | Dans les quatre visées | Hors, expliqués | Hors, inexpliqués |
|---|---|---|---|---|
| Sons d'usine | 57 | **37** | 20 | 0 |
| Au hasard, tels qu'ils tombent | 100 | 2 | 92 | 6 |
| Au hasard, sans ce qui ne se traduit pas | 100 | **71** | 19 | 10 |

- **Les 37 sons d'usine dans les visées**, au pire de leurs six jeux : hauteur à 0,38 centième, niveau à 0,24 dB, enveloppe à 0,91 dB, harmoniques à 1,03 dB. Dans les sons regardés bande par bande (Gong, Lead chant, 8 bits, Piano élec.), celles qui portent le son s'accordent à 0,1 dB.
- **Les conversions** : exactes contre ce que le cœur tire des mêmes réglages (`cuire`), pour 257 sons (l'essai `tels_quels_les_conversions_retombent_sur_le_coeur`).
- **Les sons au hasard tels qu'ils tombent** ont presque tous à la fois un unisson (trois sur quatre), une saturation, un sous-oscillateur et du bruit : ce qui ne se traduit pas s'y empile, et deux seulement tiennent. Les cent suivants sont les mêmes tirages sans cela : 71 tiennent.
- **Le kit** : une frappe rejouée telle quelle, le volume du kit et celui du projet dans la tranche, sort au niveau de la console à 0,45 dB près (0,3 : la marge de l'essai de la batterie ; 0,15 : la console arrondit le gain d'une frappe après le volume du kit).

Les 20 sons d'usine hors des visées (le pire jeu de chacun ; l'Atelier moins la console) :

| Son | Hauteur (c) | Niveau (dB) | Enveloppe (dB) | Harmoniques (dB) | Jeu | Pourquoi |
|---|---|---|---|---|---|---|
| Reese | −10,5 | +1,0 | +12,6 | +71 | C3, 110 | sous-oscillateur et saturation de l'unisson |
| Accordéon | +5,1 | +0,7 | +5,0 | +33 | C5, 110 | saturation de l'unisson |
| Stab quinte | – | +2,2 | +1,9 | +3,1 | E1, 50 | saturation de l'unisson |
| Caisse | – | −2,5 | −2,5 | −5,2 | E1, 50 | bruit saturé ; retard des oscillateurs fins ; enveloppe sur la hauteur |
| Conga | – | +0,3 | −0,1 | −9,2 | E1, 110 | bruit, saturation, retard des oscillateurs fins |
| Contrebasse | −0,6 | +0,2 | −0,1 | +2,5 | E1, 50 | bruit, saturation, retard des oscillateurs fins |
| Clave | – | +0,6 | 0,0 | −13,4 | C5, 110 | retard des oscillateurs fins |
| Marimba | – | 0,0 | 0,0 | −2,7 | E1, 110 | retard des oscillateurs fins |
| Kalimba | – | 0,0 | +0,1 | −2,0 | C3, 110 | retard des oscillateurs fins |
| Cloche vache | – | −0,6 | −0,6 | – | E1, 110 | retard des oscillateurs fins |
| Laser | – | −0,5 | −0,6 | −4,2 | C5, 110 | enveloppe sur la hauteur (elle part 48 demi-tons au-dessus de C5 : hors de ce que la console sait jouer) |
| Kick | – | −0,1 | −0,1 | −2,4 | C5, 110 | enveloppe sur la hauteur |
| Wobble | +0,4 | 0,0 | +0,2 | +1,7 | C5, 50 | saturation |
| Clavinet | 0,0 | −0,1 | −0,2 | +2,0 | C5, 110 | saturation |
| Lead carré | 0,0 | 0,0 | −1,1 | +0,2 | C5, 110 | saturation |
| Brume | −0,1 | 0,0 | −0,7 | +2,2 | C3, 110 | bruit |
| Tom | – | 0,0 | 0,0 | −1,6 | E1, 110 | bruit |
| Charley | – | +1,0 | 0,0 | +0,3 | E1, 110 | bruit |
| Souffle | – | +0,2 | +1,1 | +0,5 | E1, 110 | bruit |
| Robot | – | 0,0 | −0,2 | −2,6 | C5, 50 | hasard du LFO |

Ce qui s'entendra le plus : **Reese, Accordéon et Stab quinte** (une saturation sous un unisson), puis **Caisse** (2,5 dB plus bas : son bruit sature davantage). Les autres sont des écarts de quelques millisecondes dans une attaque, ou d'un tirage de bruit à l'autre.

**Les 16 inexpliqués** (aucun n'est un son d'usine) : dix sons dépouillés et six tels qu'ils tombent, que le retrait d'aucune raison ne ramène dans les visées. Ce que j'en ai regardé : le son 131 (−10,7 dB d'enveloppe) est presque muet des deux côtés (−55 à −75 dB : son filtre coupe sa note), et le filtre de la console laisse passer 11 dB de plus que celui de l'Atelier à ce niveau-là ; le 181 a un vibrato de onze demi-tons à 20 Hz ; le 140 un anneau dont le second oscillateur passe 3 kHz. Les autres (126, 139, 147, 151, 172, 187, 189, 190 ; 4, 6, 26, 60, 61, 72) restent à chercher : `TELS_QUELS_SON=depouille:151 TELS_QUELS_NOTE=60 TELS_QUELS_VELOCITE=50 TELS_QUELS_DETAIL=1 … --banc tels_quels_un`.

## Ce qui ne se traduit pas tel quel

Un son hors des visées est rejoué sans ce qu'il a qui ne se traduit pas, une chose à la fois (`raisons()` de `comparaison.cpp`) : ce dont le retrait le ramène dans les visées est sa raison. Le tableau la donne son par son.

| Raison | Sons (sur 257) | Ce que c'est |
|---|---|---|
| sous-oscillateur de l'unisson | 60 | la DS a un sous-oscillateur par voix d'unisson, désaccordé et étalé avec elle ; l'Atelier un seul, au centre : il ne bat pas |
| saturation de l'unisson | 59 | la DS sature chaque voix à part ; l'Atelier leur somme, devant un seul filtre |
| bruit | 62 | chaque côté tire le sien (trois tirages, l'écart moyen) ; et un bruit saturé sature plus fort dans l'Atelier, où il est plus large |
| retard des oscillateurs fins | 22 | dans la console du moteur, l'onde a 0,7 ms de retard sur ses enveloppes ; un clic de quelques millisecondes y sonne autrement. **Contre la console réglée comme la DS elle-même, ces sons sont dans les visées** |
| saturation | 18 | la saturation de la DS, en entiers, se replie sur les notes aiguës ; celle de l'Atelier non |
| hasard du LFO | 17 | le LFO au hasard ne tire pas les mêmes valeurs |
| enveloppe sur la hauteur | 17 | l'enveloppe mène la hauteur ou l'indice de FM de plusieurs demi-tons par milliseconde : le moindre écart déplace le spectre |
| unisson | 14 | l'écart des voix se compte au 256e de demi-ton sur la DS ; quatre voix n'y sont pas tout à fait au tiers |
| coupure menée hors de sa course | 9 | la grille borne la coupure menée par le LFO de 20 Hz à 20 kHz avant d'y ajouter l'enveloppe ; la console borne leur somme |
| coupure très basse | 6 | sous 40 de coupure, le filtre de la console calcule avec des coefficients de quelques unités (S11) |
| enveloppe rapide sur la coupure | 3 | la console recalcule sa coupure un bloc à la fois, d'après l'enveloppe à la fin du bloc |

Un son peut en avoir plusieurs. « Synchro aux extrêmes » (un esclave plus grave que son maître, un maître de bruit) n'a expliqué aucun son à elle seule.

## Ce qu'il manque au moteur pour aller plus loin

Hors du périmètre de S14 (`voix/`, `batterie/`, `mixage/`) : à reprendre par leurs fiches.

- **Un passe-haut à 5 Hz sur le général** (S19). La console en a un à sa sortie. Sans lui, un son qui a une composante continue (une saturation sur une onde qui n'est pas symétrique, une FM, une synchro) la garde pendant toute la note dans l'Atelier, et la rend en un coup sourd quand la note finit.
- **Un sous-oscillateur et un bruit par unité d'unisson**, ou une phase « ensemble » : sur la DS chaque voix d'un unisson a les siens, désaccordés et étalés avec elle. Ici ils sont seuls, au centre, au niveau de la somme.
- **Une saturation par unité d'unisson** : la DS sature chaque voix à part ; ici leur somme, devant un seul filtre. C'est le plus grand écart (Reese, Accordéon, Stab quinte).
- **Une glisse en exponentielle** : celle de la DS approche sa note de plus en plus lentement ; celle de l'Atelier y va tout droit. `melange.glisse` prend deux constantes de temps de celle de la DS (le même retard moyen). Aucune mesure ici : la comparaison joue une note à la fois.
- **L'écho d'une piste qui n'est pas au centre** : l'envoi de la DS part avant le pano, celui d'une tranche après.
- **Les couches d'un fût** : `batterie::couches_de_la_ds` donne les couches qui refont un son de la DS, mais le volume, la saturation et les aigus de `fut_couleur.*` valent aussi pour le son rejoué tel quel. L'import ne les écrit donc pas (un essai le garde) : le kit reste celui de la DS, exactement.
- **Un bruit saturé** : le bruit de l'Atelier est plus large que celui de la DS (192 kHz contre 16), et entre plus fort dans la saturation du filtre.

## À vérifier une fois S17 fusionnée

L'écho de la DS est posé d'après le registre de l'effet (`contrats/reglages/effets/echo.json`), sans l'effet : aucun son n'a été comparé avec son écho. À mesurer contre le cœur : le temps (calé, en pas), le retour (`echo_retour × 115 / 127`, sur 128), le passe-bas des répétitions (un pôle, −3 dB à 5,58 kHz : `echo.coupe_haut` suppose la même pente), le ping-pong (sur la DS l'entrée va à gauche, la gauche nourrit la droite, la droite la gauche : `echo.croise`), le niveau (`echo_niveau` sur 128 : le volume du retour).
