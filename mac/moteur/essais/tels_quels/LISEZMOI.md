# tels_quels : les sons de la DS dans le moteur Atelier

Écrit par S14. `src/outils/importer_son.*` traduit un son de la DS (ses 40 réglages `P_…`), son écho et son kit en réglages de l'Atelier ; ce dossier le prouve à la mesure, la console DS d'un côté, le moteur Atelier de l'autre.

| Fichier | Quoi |
|---|---|
| `comparaison.h`, `comparaison.cpp` | jouer un son des deux côtés, mesurer ce qui les sépare, les raisons d'un écart |
| `tels_quels.cpp` | les essais courants (une trentaine de secondes) ; les bancs pour chercher (`tels_quels_un`, `_volume`, `_chercher`, `_reduire`) ; les WAV à écouter |
| `tableau.cpp` | la comparaison entière : 57 sons d'usine et 200 au hasard (cent tels qu'ils tombent, cent sans ce qui ne se traduit pas), six jeux chacun |

```sh
mac/build/moteur/atelier-essais tels_quels                      # les essais
mac/build/moteur/atelier-essais --banc tels_quels_tableau       # mac/build/tels-quels.html et les WAV de mac/build/tels-quels/ (11 minutes, trois processus, 240 Mo)
TELS_QUELS_SONS=usine mac/build/moteur/atelier-essais --banc tels_quels_tableau     # les sons d'usine seulement (2 minutes)
TELS_QUELS_SON=Reese TELS_QUELS_NOTE=60 TELS_QUELS_CHANGE="35=0,14=0" TELS_QUELS_DETAIL=1 mac/build/moteur/atelier-essais --banc tels_quels_un
make -C mac ecoute                                              # mac/build/ecoute/tels-quels/ : chaque son d'usine, la DS puis l'Atelier
```

Pour chercher ce qui écarte un son :

```sh
TELS_QUELS_SON=depouille:151 TELS_QUELS_NOTE=60 TELS_QUELS_VELOCITE=50 mac/build/moteur/atelier-essais --banc tels_quels_chercher   # chaque réglage remis seul à sa valeur neutre
TELS_QUELS_SON=depouille:151 TELS_QUELS_NOTE=60 TELS_QUELS_VELOCITE=50 mac/build/moteur/atelier-essais --banc tels_quels_reduire    # le plus petit jeu de réglages qui s'écarte encore
```

`tels_quels_reduire` remet les réglages à leur valeur neutre un par un tant que le son reste hors des visées, et écrit ce qui reste, avec de quoi le rejouer (`TELS_QUELS_CHANGE`). C'est lui qui a trouvé le palier des enveloppes, l'avance de la coupure et le front du trémolo : trois ou quatre réglages disent mieux une cause que quarante.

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
| `P_FA` … `P_AR` | `env_filtre.*`, `env_ampli.*` (`voix/modulation/ds.h`), **calées sur les blocs de la console** (plus bas) |
| `P_ENV_MOD` | une enveloppe à part, `env_mod`, aux réglages de celle du filtre, et un fil `env_mod` → `osc1.fin` et `osc2.fin` (Mix, Anneau), `osc2.fin` (Sync), `melange.fm` (FM) |
| `P_LFO_FORME`, `P_LFO_VITESSE` | `lfo1.*` (`voix/modulation/ds.h`), départ Libre ; sa phase avancée d'un demi-bloc |
| `P_LFO_HAUTEUR`, `P_LFO_FILTRE`, `P_TREMOLO` | des fils `lfo1` → `osc1.fin` et `osc2.fin`, `filtre1.coupure` (Autour), `ampli.volume` (Haut, décalage −100, lissage 1,6 ms) |
| `P_VELOCITE` | `filtre1.velocite` et `ampli.velocite` |
| `P_VOLUME`, et le volume du projet | `tranche.volume`, en dB |
| `P_PAN`, `P_ECHO` | `tranche.pano` (la même balance), `tranche.envoi_echo` |
| l'écho du projet | sur le retour Écho : l'effet `echo` (calé, `temps_pas`, `retour`, `croise`, `coupe_haut` 5,6 kHz, `melange` 100) et `tranche.volume` (`echo_niveau`) |
| le kit | `tranche.volume` de la batterie (le volume du kit, au carré, et celui du projet), `fut_couleur.echo` de chaque fût |

### Le grain de la console

La console calcule ses enveloppes et son LFO **un bloc à la fois** (32 trames, 0,98 ms), et ne joue pas tout de la même façon entre deux blocs. L'import le reporte, parce qu'un son percussif tient à une milliseconde :

- **L'attaque** monte d'un pas entier par bloc et n'arrive en haut qu'à la fin d'un bloc : elle y reste jusque-là. `palier` = ce reste (0,95 ms pour l'attaque la plus courte). Sans lui un kick ou une lame part une milliseconde trop tôt.
- **Le volume et l'indice de FM** vont en ligne droite d'un bloc au suivant : `env_ampli`, et `env_mod` en FM, suivent l'enveloppe telle quelle.
- **La coupure et la hauteur** prennent pour tout un bloc la valeur de sa fin : `env_filtre`, et `env_mod` hors FM, ont un bloc d'avance au départ (une attaque d'un bloc est déjà en haut : `attaque` moins un bloc) et un demi ensuite (`palier` plus un demi-bloc).
- **Un déclin ou une relâche de moins de 24 blocs** (23 ms) n'est plus une exponentielle : la console n'en connaît que la valeur à la fin de chaque bloc. L'import cherche la durée et la courbe de l'Atelier qui passent au plus près de ce qu'elle joue (une droite ou une marche entre deux blocs). L'enveloppe n'a qu'une courbe pour son déclin et sa relâche : celle du déclin s'il est court, sauf si la relâche est longue.
- **Le LFO** : ce qu'il mène par marches (hauteur, coupure, largeur) a un demi-bloc d'avance, que `lfo1.phase` porte. Le trémolo, lui, va en ligne droite : son fil est lissé de 1,6 ms, ce qui fait le même demi-bloc de retard, et le front d'un LFO carré n'y claque plus.

Ce qui ne se reporte pas : dans la console **du moteur**, ce que jouent les oscillateurs fins sort 0,72 ms après leurs enveloppes (leur filtre demi-bande). Sur la DS elle-même, non. Retarder l'enveloppe qui mène les oscillateurs, ou allonger son palier, a été essayé : les clics de FM (Clave, Kalimba) n'y gagnent rien.

## Comment on compare

Chaque son est joué par le cœur de la DS **tel que la console du moteur le règle** (32 voix, oscillateurs fins), ramené à 48 kHz par son rééchantillonneur, puis par un moteur Atelier hors ligne réglé par `importer_son`. Sans son écho (celui de l'Atelier : S17). Une seconde tenue, puis relâchée ; la note part et finit au même instant des deux côtés (quinze blocs de la console durent onze tours du moteur).

Six jeux par son : E1, C3 et C5 (40, 60, 84), aux vélocités 110 et 50. Chaque mesure est l'Atelier moins la console, et un son vaut par son pire jeu.

| Mesure | Visée | Comment |
|---|---|---|
| Hauteur | ±2 centièmes | la plus forte raie de la tenue (`banc::hauteur_hz`) ; pour un unisson, le centre de la grappe de ses voix. « Sans » pour un bruit ou une tenue de moins de 170 ms |
| Niveau | ±0,5 dB | la puissance de la tenue, côté par côté |
| Enveloppe | ±1 dB | le volume par tranches de 20 ms (40 sous C2, 100 pour un bruit), tout le long de la note et de sa fin, sur 30 dB sous la tranche la plus forte, **à deux millisecondes près** |
| Harmoniques | ±1,5 dB | raie par raie jusqu'à 12 kHz, celles de l'Atelier à moins de 40 dB de la plus forte, lues des deux côtés à la même fréquence. Un son qui bouge vite (un vibrato, l'enveloppe sur la hauteur ou l'indice, un LFO de plus de 2 Hz sur le volume, la coupure ou la largeur) : par tiers d'octave ; un bruit : par octave ; les bandes à moins de 20 dB de la plus forte |
| En plus dans la console | (sans visée) | sa plus forte raie que l'Atelier n'a pas : son repliement et son souffle |

Ce que la mesure fait pour comparer les sons et non deux tirages ou deux sorties :

- **Les phases sont calées.** La console tire au hasard la phase de l'oscillateur 2 et celles des voix d'un unisson ; l'Atelier aussi, mais pas les mêmes. Deux oscillateurs désaccordés ne battraient pas au même moment. La mesure pose dans les voix de la console les phases de départ d'un oscillateur recalé de l'Atelier, et recale l'oscillateur 2 de l'Atelier. C'est un tirage possible de la console, le même des deux côtés.
- **Un bruit se mesure sur trois tirages**, dont on garde l'écart moyen. Sur un seul, le niveau d'une bande ne se lit qu'à un ou deux dB près.
- **Le passe-haut de la sortie de la console** (5 Hz, `sortir` de `rendu.itcm.arm.c`) est posé sur le rendu de l'Atelier. Il n'est pas dans un son : il est à la sortie. Le général de l'Atelier n'en a pas ; voir « Ce qu'il manque au moteur ».
- **De 20 Hz à 14 kHz.** Au-dessus de 16,4 kHz la console n'a rien, l'Atelier continue : un bruit blanc y prend 1,7 dB de plus à pleine bande.
- **Jusqu'au silence de la console.** Dès qu'elle n'a plus de voix, elle sort du silence d'un coup et remet son passe-haut à zéro.
- **L'enveloppe à deux millisecondes près** : c'est le grain de la console. Ses enveloppes et son LFO avancent d'un bloc à la fois (1 ms), son volume va en ligne droite d'un bloc au suivant, et dans la console du moteur l'onde a 0,7 ms de retard sur son enveloppe. Quand le volume tombe de plusieurs dB par milliseconde, une tranche de 20 ms pèse surtout son début, et sa mesure dépend de la phase de l'onde à cet instant. La tranche de l'Atelier est lue à tous les décalages de −2 à +2 ms : l'écart est ce qui dépasse.
- **Rien sous −55 dB de la pleine échelle** : le souffle de la console (ses 16 bits, l'arrondi de son filtre) y pèse. Le côté presque muet d'un son tout à gauche, le creux d'un trémolo à fond.
- **Pas sous le repliement de la console.** Ses raies que l'Atelier n'a pas (la colonne « en plus ») sont son repliement : un anneau de deux ondes riches, un carré très étroit en laissent à −34 dB. Une raie qui ne le dépasse pas de 16 dB ne s'y lit plus à 1,5 dB près : elle n'est pas comparée. Celles qui le dépassent s'accordent alors à 0,1 dB. Mais une raie de la console absente de l'Atelier et à moins de 30 dB de sa plus forte est un écart, pas du repliement. Ni sous −66 dB : seize pas de sa sortie en 16 bits.
- **Un côté à plus de 20 dB sous l'autre** (un son presque tout à gauche) ne se mesure pas.
- **Les bandes à poids égal dans le temps** : des fenêtres de 85 ms qui se recouvrent aux trois quarts, depuis avant l'attaque. Une seule grande fenêtre pèse le milieu de la tenue : un son qui tombe de quatre octaves en 50 ms s'y lit mal.

## Mesuré

`atelier-essais --banc tels_quels_tableau`, MacBook Pro M4, le 23 décembre 2026 (11 minutes). Le tableau, son par son : `mac/build/tels-quels.html`.

| | Sons | Dans les quatre visées | Hors, expliqués | Hors, inexpliqués |
|---|---|---|---|---|
| Sons d'usine | 57 | **39** | 18 | 0 |
| Au hasard, tels qu'ils tombent | 100 | 2 | 98 | 0 |
| Au hasard, sans ce qui ne se traduit pas | 100 | **92** | 7 | 1 |

- **Les 39 sons d'usine dans les visées**, au pire de leurs six jeux : hauteur à 0,36 centième, niveau à 0,24 dB, enveloppe à 0,91 dB, harmoniques à 1,31 dB. Dans les sons regardés bande par bande (Gong, Lead chant, 8 bits, Piano élec.), celles qui portent le son s'accordent à 0,1 dB ; de même les raies qui dépassent le repliement de la console (un anneau de deux ondes riches : 27 raies à 0,13 dB).
- **Les conversions** : exactes contre ce que le cœur tire des mêmes réglages (`cuire`), pour 257 sons (l'essai `tels_quels_les_conversions_retombent_sur_le_coeur`).
- **Un déclin de quelques blocs** suit le volume de la console à 0,05 près sur 1 de course (l'essai `tels_quels_les_declins_courts_suivent_la_console`).
- **Les sons au hasard tels qu'ils tombent** ont presque tous à la fois un unisson (trois sur quatre), une saturation, un sous-oscillateur et du bruit : ce qui ne se traduit pas s'y empile, et deux seulement tiennent. Les cent suivants sont les mêmes tirages sans cela : 92 tiennent.
- **Le kit** : une frappe rejouée telle quelle, le volume du kit et celui du projet dans la tranche, sort au niveau de la console à 0,45 dB près (0,3 : la marge de l'essai de la batterie ; 0,15 : la console arrondit le gain d'une frappe après le volume du kit).

Les 18 sons d'usine hors des visées (le pire jeu de chacun ; l'Atelier moins la console) :

| Son | Hauteur (c) | Niveau (dB) | Enveloppe (dB) | Harmoniques (dB) | Jeu | Pourquoi |
|---|---|---|---|---|---|---|
| Reese | −10,5 | +1,0 | +12,6 | +71 | C3, 110 | sous-oscillateur et saturation de l'unisson |
| Accordéon | +5,1 | +0,7 | +5,0 | +5,2 | C3, 50 | saturation de l'unisson |
| Stab quinte | – | +2,2 | +1,9 | +2,9 | E1, 50 | saturation de l'unisson |
| Caisse | – | −2,6 | −2,6 | −6,3 | E1, 50 | bruit saturé ; retard des oscillateurs fins |
| Conga | – | +0,2 | −0,1 | −8,9 | E1, 110 | bruit, saturation, retard des oscillateurs fins |
| Contrebasse | −0,6 | +0,2 | −0,1 | +1,9 | E1, 50 | bruit, saturation |
| Clave | – | +0,5 | 0,0 | −12,7 | C5, 110 | retard des oscillateurs fins |
| Marimba | – | 0,0 | 0,0 | −2,7 | E1, 110 | retard des oscillateurs fins |
| Kalimba | – | 0,0 | +0,1 | −2,0 | C3, 110 | retard des oscillateurs fins |
| Oiseau | – | 0,0 | +0,1 | −1,6 | C5, 50 | retard des oscillateurs fins |
| Cloche vache | – | −0,6 | −0,6 | – | E1, 110 | retard des oscillateurs fins |
| Laser | – | −0,5 | −0,5 | −4,3 | C5, 110 | hauteur hors de portée (elle part 48 demi-tons au-dessus de C5) |
| Kick | – | −0,1 | −0,1 | −2,6 | C5, 110 | enveloppe sur la hauteur |
| Clavinet | 0,0 | −0,1 | −0,2 | −1,5 | C3, 110 | saturation |
| Lead carré | 0,0 | 0,0 | −1,1 | +0,2 | C5, 110 | saturation |
| Charley | – | +1,0 | 0,0 | +0,3 | E1, 110 | bruit |
| Souffle | – | +0,2 | +1,1 | +0,5 | E1, 110 | bruit |
| Robot | – | 0,0 | −0,2 | −2,6 | C5, 50 | hasard du LFO |

Ce qui s'entendra le plus : **Reese, Accordéon et Stab quinte** (une saturation sous un unisson), puis **Caisse** (2,6 dB plus bas : son bruit sature davantage). Les autres sont des écarts de quelques millisecondes dans une attaque, ou d'un tirage de bruit à l'autre.

**L'inexpliqué** : le son dépouillé 126 (−2,1 dB sur une tranche de 20 ms, C3). Réduit, il lui reste deux sinus à 48 centièmes l'un de l'autre, qui battent 25 fois par seconde, et une hauteur menée de 21 demi-tons en 3 ms : −1,1 dB sur une tranche. Le battement et la tranche ont presque la même durée ; je n'ai pas trouvé mieux.

## Les seize sons que la première passe laissait inexpliqués

Chacun a été réduit au plus petit jeu de réglages qui s'écarte encore (`tels_quels_reduire`). Trois ou quatre réglages suffisaient chaque fois, et disaient la cause.

| Ce qui restait | Sons | La cause | Ce qui a été fait |
|---|---|---|---|
| un LFO carré ou en scie et un trémolo | 151, 190, une part de 126 | le volume de la console va en ligne droite d'un bloc au suivant : le front d'un LFO carré y prend 1 ms. Celui de l'Atelier claquait (10 dB de plus sur les raies lointaines) | **import** : le fil du trémolo lissé de 1,6 ms, la phase du LFO avancée d'un demi-bloc |
| l'enveloppe sur la hauteur, une attaque d'un bloc | 187, 26 | la console prend pour tout un bloc la hauteur de sa fin : une attaque d'un bloc y est déjà en haut. L'Atelier glissait d'une octave et demie pendant la première milliseconde | **import** : `env_filtre` et `env_mod` avec un bloc d'avance au départ, un demi ensuite |
| un déclin de 1,4 ms | 181 | plus court que deux blocs, il devient une droite d'un bloc sur la console | **import** : le palier exact, les déclins courts ajustés |
| une coupure à 63 et une enveloppe qui la ferme ; un passe-haut au-dessus de la note ; un passe-bande à 14 kHz | 131, 139, 147, 172 | le filtre retire presque tout : le son est à −55 dB et au-dessous, où celui de la console laisse passer 12 dB de plus | **raison** « filtre presque fermé » (elle remplace « coupure très basse », qui ne regardait que la coupure réglée) |
| la hauteur menée de +36 ou −41 demi-tons | 61, 72 | au-delà de ce que la console sait jouer (8 Hz à 12,5 kHz) | **raison** « hauteur hors de portée » |
| une saturation et un unisson ; un unisson de quatre voix à un centième | 4, 60, 6 | les raisons déjà connues : il fallait en ôter plusieurs à la fois, et d'autres causes de cette table s'y ajoutaient | expliqués une fois les autres causes nommées |
| un anneau d'un carré et d'une scie ; un carré très étroit | 189, puis 122, 152, 155, 157 | le repliement de la console (ses raies à −34 dB que l'Atelier n'a pas) noie ses raies faibles | **mesure** : pas sous son repliement ; au-dessus, elles s'accordent à 0,1 dB |
| un son presque tout à gauche | 132 | le côté droit, 36 dB sous l'autre, ne porte que le souffle de la console | **mesure** : ce côté ne se mesure pas |
| un trémolo, une largeur ou une coupure menés à 19 Hz | 172, 190 | leurs raies sont des grappes que la fenêtre ne sépare pas | **mesure** : par bandes, comme un vibrato |

Les corrections de l'import ont aussi fait entrer deux sons d'usine de plus dans les visées (39 au lieu de 37 : Wobble, Tom et Brume y entrent, Oiseau en sort de 0,1 dB).

## Ce qui ne se traduit pas tel quel

Un son hors des visées est rejoué sans ce qu'il a qui ne se traduit pas, une chose à la fois (`raisons()` de `comparaison.cpp`) : ce dont le retrait le ramène dans les visées est sa raison. Le tableau la donne son par son.

| Raison | Sons (sur 257) | Ce que c'est |
|---|---|---|
| bruit | 67 | chaque côté tire le sien (trois tirages, l'écart moyen) ; et un bruit saturé sature plus fort dans l'Atelier, où il est plus large |
| sous-oscillateur de l'unisson | 63 | la DS a un sous-oscillateur par voix d'unisson, désaccordé et étalé avec elle ; l'Atelier un seul, au centre : il ne bat pas |
| saturation de l'unisson | 62 | la DS sature chaque voix à part ; l'Atelier leur somme, devant un seul filtre |
| saturation | 19 | la saturation de la DS, en entiers, se replie sur les notes aiguës ; celle de l'Atelier non |
| hasard du LFO | 17 | le LFO au hasard ne tire pas les mêmes valeurs |
| unisson | 15 | l'écart des voix se compte au 256e de demi-ton sur la DS ; quatre voix n'y sont pas tout à fait au tiers |
| retard des oscillateurs fins | 13 | dans la console du moteur, l'onde a 0,7 ms de retard sur ses enveloppes ; un clic de quelques millisecondes y sonne autrement. **Contre la console réglée comme la DS elle-même, ces sons sont dans les visées** |
| filtre presque fermé | 11 | le filtre retire presque tout le son (la note plus de 24 dB sous sa crête), ou sa coupure passe sous 200 Hz : la console y calcule avec des coefficients de quelques unités, et son filtre ne descend pas sous −40 dB (S11) |
| coupure menée hors de sa course | 9 | la grille borne la coupure menée par le LFO de 20 Hz à 20 kHz avant d'y ajouter l'enveloppe ; la console borne leur somme |
| hauteur hors de portée | 6 | l'enveloppe ou le vibrato mènent la hauteur hors de ce que la console sait jouer (de 8 Hz à 12,5 kHz) : elle s'y arrête, l'Atelier continue |
| enveloppe sur la hauteur | 3 | l'enveloppe mène la hauteur ou l'indice de FM de plusieurs demi-tons par milliseconde : le moindre écart déplace le spectre |

Un son peut en avoir plusieurs. « Synchro aux extrêmes » (un esclave plus grave que son maître, un maître de bruit) et « enveloppe rapide sur la coupure » n'ont expliqué aucun son à elles seules.

## Ce qu'il manque au moteur pour aller plus loin

Hors du périmètre de S14 (`voix/`, `batterie/`, `mixage/`) : à reprendre par leurs fiches.

- **Un passe-haut à 5 Hz sur le général** (S19). La console en a un à sa sortie. Sans lui, un son qui a une composante continue (une saturation sur une onde qui n'est pas symétrique, une FM, une synchro) la garde pendant toute la note dans l'Atelier, et la rend en un coup sourd quand la note finit.
- **Un filtre de type DS qui s'arrête où s'arrête celui de la console** : presque fermé (la note plus de 24 dB sous sa crête, ou une coupure sous 200 Hz), le filtre de la console laisse passer jusqu'à 12 dB de plus que celui de l'Atelier, qui descend sans fin. Ce sont des sons presque muets.
- **La hauteur bornée comme sur la console** (de 8 Hz à 12,5 kHz) : au-delà elle s'y arrête, l'Atelier continue.
- **Un sous-oscillateur et un bruit par unité d'unisson**, ou une phase « ensemble » : sur la DS chaque voix d'un unisson a les siens, désaccordés et étalés avec elle. Ici ils sont seuls, au centre, au niveau de la somme.
- **Une saturation par unité d'unisson** : la DS sature chaque voix à part ; ici leur somme, devant un seul filtre. C'est le plus grand écart (Reese, Accordéon, Stab quinte).
- **Une glisse en exponentielle** : celle de la DS approche sa note de plus en plus lentement ; celle de l'Atelier y va tout droit. `melange.glisse` prend deux constantes de temps de celle de la DS (le même retard moyen). Aucune mesure ici : la comparaison joue une note à la fois.
- **L'écho d'une piste qui n'est pas au centre** : l'envoi de la DS part avant le pano, celui d'une tranche après.
- **Les couches d'un fût** : `batterie::couches_de_la_ds` donne les couches qui refont un son de la DS, mais le volume, la saturation et les aigus de `fut_couleur.*` valent aussi pour le son rejoué tel quel. L'import ne les écrit donc pas (un essai le garde) : le kit reste celui de la DS, exactement.
- **Un bruit saturé** : le bruit de l'Atelier est plus large que celui de la DS (192 kHz contre 16), et entre plus fort dans la saturation du filtre.

## À vérifier une fois S17 fusionnée

L'écho de la DS est posé d'après le registre de l'effet (`contrats/reglages/effets/echo.json`), sans l'effet : aucun son n'a été comparé avec son écho. À mesurer contre le cœur : le temps (calé, en pas), le retour (`echo_retour × 115 / 127`, sur 128), le passe-bas des répétitions (un pôle, −3 dB à 5,58 kHz : `echo.coupe_haut` suppose la même pente), le ping-pong (sur la DS l'entrée va à gauche, la gauche nourrit la droite, la droite la gauche : `echo.croise`), le niveau (`echo_niveau` sur 128 : le volume du retour).
