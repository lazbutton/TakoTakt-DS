# tels_quels : les sons de la DS dans le moteur Atelier

Écrit par S14, repris par S35 (ce qui manquait au moteur : « Ce que S35 a donné au moteur »). `src/outils/importer_son.*` traduit un son de la DS (ses 40 réglages `P_…`), son écho et son kit en réglages de l'Atelier ; ce dossier le prouve à la mesure, la console DS d'un côté, le moteur Atelier de l'autre.

| Fichier | Quoi |
|---|---|
| `comparaison.h`, `comparaison.cpp` | jouer un son des deux côtés, mesurer ce qui les sépare, les raisons d'un écart |
| `tels_quels.cpp` | les essais courants (une trentaine de secondes) ; `tels_quels_un` et `tels_quels_volume` pour chercher ; les WAV à écouter |
| `tableau.cpp` | la comparaison entière : 57 sons d'usine et 200 au hasard (cent tels qu'ils tombent, cent sans ce que S14 ne traduisait pas), six jeux chacun |
| `moteur_s35.cpp` | ce que S35 a ajouté, dans le moteur lui-même : les voix entières, le bruit de la DS, la glisse et l'écho contre la console, la coupure ; `--banc s35_couts` |

```sh
mac/build/moteur/atelier-essais tels_quels                      # les essais
mac/build/moteur/atelier-essais --banc tels_quels_tableau       # mac/build/tels-quels.html et les WAV de mac/build/tels-quels/ (17 minutes, trois processus, 240 Mo)
TELS_QUELS_SONS=usine mac/build/moteur/atelier-essais --banc tels_quels_tableau     # les sons d'usine seulement (2 minutes)
TELS_QUELS_SON=Reese TELS_QUELS_NOTE=60 TELS_QUELS_CHANGE="35=0,14=0" TELS_QUELS_DETAIL=1 mac/build/moteur/atelier-essais --banc tels_quels_un
TELS_QUELS_SON=Clave TELS_QUELS_NOTE=84 TELS_QUELS_FINS=0 mac/build/moteur/atelier-essais --banc tels_quels_un     # contre la console réglée comme la DS elle-même
mac/build/moteur/atelier-essais --banc s35_couts                # ce que coûtent les ajouts de S35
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
| `P_SUB`, `P_BRUIT` | `melange.sub` (Carré, −1 oct.), `melange.bruit`, à leur niveau ; `melange.bruit_sorte` **DS** (le blanc de la console, qui s'arrête à 16,4 kHz) |
| `P_UNISSON`, `P_ECART`, `P_STEREO` | `osc1` et `osc2` : `unisson`, `ecart`, `stereo` ; `melange.unisson` **Voix** : chaque voix a son sous-oscillateur, son bruit, sa saturation et son filtre |
| la phase | `osc1.phase` Recalée ; `osc2.phase` Libre, Recalée en FM |
| `P_GLISSE`, `P_JEU` | `melange.glisse` (deux constantes de temps de la glisse de la DS) et `melange.glisse_loi` **Expo**, `melange.jeu` |
| `P_FILTRE` … `P_SATURATION` | `filtre1.*`, type DS (`voix/filtres/depuis_ds.h`) ; `filtre2.actif` 0 |
| `P_FA` … `P_AR` | `env_filtre.*`, `env_ampli.*` (`voix/modulation/ds.h`), **et un `palier` d'un bloc de la console (0,98 ms)** |
| `P_ENV_MOD` | un fil `env_filtre` → `osc1.fin` et `osc2.fin` (Mix, Anneau), `osc2.fin` (Sync), `melange.fm` (FM) |
| `P_LFO_FORME`, `P_LFO_VITESSE` | `lfo1.*` (`voix/modulation/ds.h`), départ Libre |
| `P_LFO_HAUTEUR`, `P_LFO_FILTRE`, `P_TREMOLO` | des fils `lfo1` → `osc1.fin` et `osc2.fin`, `filtre1.coupure` (Autour), `ampli.volume` (Haut, décalage −100) |
| `P_VELOCITE` | `filtre1.velocite` et `ampli.velocite` |
| `P_VOLUME`, et le volume du projet | `tranche.volume`, en dB |
| `P_PAN`, `P_ECHO` | `tranche.pano` (la même balance), `tranche.envoi_echo` |
| l'écho du projet | sur le retour Écho : l'effet `echo` (calé, `temps_pas`, `retour`, `croise`, `coupe_haut` 5,6 kHz, `melange` 100) et `tranche.volume` (`echo_niveau`) |
| le kit | `tranche.volume` de la batterie (le volume du kit, au carré, et celui du projet), `fut_couleur.echo` de chaque fût, et les couches qui refont chaque fût (`batterie::couches_de_la_ds`), qui attendent `fut.couches` |
| la sortie de la console | rien : `general.continu` (son passe-haut à 5 Hz, sur le général) reste coupé, la console a déjà le sien |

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
- **Le passe-haut de la sortie de la console** (5 Hz, `sortir` de `rendu.itcm.arm.c`) est posé sur le rendu de l'Atelier. Il n'est pas dans un son : il est à la sortie. Le général de l'Atelier l'a depuis S35 (`general.continu`, le même filtre à 10⁻¹³ près : `essais/mixage/general.cpp`) ; l'établi de la mesure n'a pas de général, d'où cette copie.
- **De 20 Hz à 14 kHz.** Au-dessus de 16,4 kHz la console n'a rien, l'Atelier continue : un bruit blanc y prend 1,7 dB de plus à pleine bande.
- **Jusqu'au silence de la console.** Dès qu'elle n'a plus de voix, elle sort du silence d'un coup et remet son passe-haut à zéro.
- **L'enveloppe à deux millisecondes près** : c'est le grain de la console. Ses enveloppes et son LFO avancent d'un bloc à la fois (1 ms), son volume va en ligne droite d'un bloc au suivant, et dans la console du moteur l'onde a 0,7 ms de retard sur son enveloppe. Quand le volume tombe de plusieurs dB par milliseconde, une tranche de 20 ms pèse surtout son début, et sa mesure dépend de la phase de l'onde à cet instant. La tranche de l'Atelier est lue à tous les décalages de −2 à +2 ms : l'écart est ce qui dépasse.
- **Rien sous −55 dB de la pleine échelle** : le souffle de la console (ses 16 bits, l'arrondi de son filtre) y pèse. Le côté presque muet d'un son tout à gauche, le creux d'un trémolo à fond.
- **Les bandes à poids égal dans le temps** : des fenêtres de 85 ms qui se recouvrent aux trois quarts, depuis avant l'attaque. Une seule grande fenêtre pèse le milieu de la tenue : un son qui tombe de quatre octaves en 50 ms s'y lit mal.

## Mesuré

`atelier-essais --banc tels_quels_tableau`, MacBook Pro M4, le 22 décembre 2026 (17 minutes). Le tableau, son par son : `mac/build/tels-quels.html`. Entre parenthèses : ce que S14 avait mesuré, avant S35.

| | Sons | Dans les quatre visées | Hors, expliqués | Hors, inexpliqués |
|---|---|---|---|---|
| Sons d'usine | 57 | **42** (37) | 15 (20) | 0 (0) |
| Au hasard, tels qu'ils tombent | 100 | **21** (2) | 75 (92) | 4 (6) |
| Au hasard, sans ce que S14 ne traduisait pas | 100 | **71** (71) | 24 (19) | 5 (10) |

- **Les 42 sons d'usine dans les visées**, au pire de leurs six jeux : hauteur à 0,35 centième (Violon), niveau à 0,24 dB (Vagues), enveloppe à 0,94 dB (Chœur), harmoniques à 1,43 dB (Tom).
- **Un unisson saturé**, au pire des six jeux : Reese était à 12,6 dB d'enveloppe et 71 dB d'harmoniques de la console ; il en est à 0,18 et 0,89 dB. Accordéon : de 5,0 et 33 dB à 0,21 et 1,37. Stab quinte : de 2,2 dB de niveau et 3,1 d'harmoniques à 0,15 et 0,82. Brume et Tom (du bruit) tiennent aussi.
- **La Caisse** : de −2,5 dB de niveau à −0,42 (son bruit saturé, borné à 16,4 kHz comme sur la console). Ce qui reste est le retard des oscillateurs fins.
- **Avec son écho** (S17 fusionnée) : une note brève et cinq répétitions, l'envoi du son vers le retour Écho réglé par `importer_echo`, contre l'écho du cœur : l'enveloppe à 0,19 dB au pire, le niveau à 0,11 dB (Pluck, Kalimba, Flûte ; `tels_quels_un_son_avec_son_echo`).
- **La glisse**, douze demi-tons entre deux notes liées (`tels_quels_la_glisse_suit_la_console`) : en exponentielle, la hauteur suit celle de la console à 13, 16 et 28 centièmes au pire (`P_GLISSE` 60, 80, 110), au grain de la console près ; tout droit, comme avant S35 : 121 à 209 centièmes d'écart en chemin.
- **Les conversions** : exactes contre ce que le cœur tire des mêmes réglages (`cuire`), pour 257 sons (l'essai `tels_quels_les_conversions_retombent_sur_le_coeur`).
- **Le kit** : une frappe rejouée telle quelle sort au niveau de la console à 0,45 dB près ; les couches que l'import écrit ne la changent pas, au bit près, et la remplacent au même niveau à 0,5 dB près quand `fut.couches` passe à 1.

Les 15 sons d'usine hors des visées (le pire jeu de chacun ; l'Atelier moins la console) :

| Son | Hauteur (c) | Niveau (dB) | Enveloppe (dB) | Harmoniques (dB) | Jeu | Pourquoi | Contre la DS elle-même, sur ce jeu : son plus grand écart |
|---|---|---|---|---|---|---|---|
| Clave | – | +0,6 | 0,0 | −13,4 | C5, 110 | retard des oscillateurs fins | tient (+0,7 dB) |
| Conga | – | +0,5 | 0,0 | −9,2 | E1, 110 | retard des oscillateurs fins | tient (+0,5 dB) |
| Caisse | – | −0,4 | −0,4 | −3,3 | E1, 110 | retard des oscillateurs fins | tient (−0,5 dB) |
| Marimba | – | 0,0 | 0,0 | −2,7 | E1, 110 | retard des oscillateurs fins | tient (+0,3 dB) |
| Contrebasse | −0,6 | +0,2 | 0,0 | +2,6 | E1, 50 | retard des oscillateurs fins | tient (+1,5 dB) |
| Kalimba | – | 0,0 | +0,1 | −2,0 | C3, 110 | retard des oscillateurs fins | tient (+0,1 dB) |
| Lead carré | 0,0 | 0,0 | −1,1 | +0,2 | C5, 110 | retard des oscillateurs fins | tient (+0,6 dB d'enveloppe) |
| Charley | – | +1,0 | 0,0 | +0,3 | E1, 110 | retard des oscillateurs fins | tient (−0,6 dB) |
| Cloche vache | – | −0,6 | −0,6 | – | E1, 110 | retard des oscillateurs fins | tient (0,0 dB) |
| Laser | – | −0,5 | −0,6 | −4,2 | C5, 110 | enveloppe sur la hauteur | hors (−4,0 dB) |
| Kick | – | −0,1 | −0,1 | −2,4 | C5, 110 | enveloppe sur la hauteur | hors (−1,9 dB) |
| Robot | – | 0,0 | −0,2 | −2,6 | C5, 50 | hasard du LFO | pas mesuré |
| Clavinet | 0,0 | −0,1 | −0,2 | +2,0 | C5, 110 | saturation | hors (+3,0 dB : son repliement y est plus fort) |
| Wobble | +0,4 | 0,0 | +0,2 | +1,7 | C5, 50 | saturation | hors (+1,7 dB) |
| Souffle | – | +0,2 | +1,1 | +0,5 | E1, 110 | bruit | hors (+1,0 dB d'enveloppe) |

Ce qui reste, et ce qu'il coûterait de le fermer :

- **Neuf sons : le retard des oscillateurs fins.** La console du moteur calcule ses oscillateurs à deux fois la fréquence et les ramène par un filtre demi-bande de 95 coefficients (`oscillateurs_fins`, `rendu.itcm.arm.c`) : l'onde y sort 0,72 ms après ses enveloppes. Un clic de quelques millisecondes (une Clave, la claque d'une Conga, un Charley de 30 ms) y perd son début le plus fort. **Contre la console réglée comme la DS elle-même, ces neuf sons tiennent les quatre visées** (dernière colonne ; `TELS_QUELS_FINS=0`) : c'est la console du moteur qui s'écarte de la DS, pas l'Atelier. Le fermer : retarder les oscillateurs de l'Atelier de 0,72 ms sur leurs enveloppes pour les sons de la DS, une ligne à retard par voix, presque gratuite en calcul. Pas fait : ce serait copier dans le moteur propre un défaut que la DS n'a pas.
- **Clavinet, Wobble : la saturation sur C5.** La console sature un son déjà borné à 16,4 kHz par ce même filtre demi-bande, à phase linéaire, puis échantillonne à 32,7 kHz : ce que sa saturation fabrique au-dessus se replie (30 et 38 dB sous la plus forte raie, « en plus dans la console »). L'Atelier sature un son large, sans repliement. Les harmoniques à 20 dB sous la fondamentale s'en écartent de 2 dB. Le fermer : le même filtre devant la saturation du type DS, soit 557 coefficients à la fréquence haute, ou un passage par 96 kHz : de l'ordre de 1 % d'un cœur par voix d'unisson, et le retard de 0,72 ms avec. Une garde plus basse (un passe-bas à quatre pôles, 20 kHz au lieu de 36) ramène Clavinet et Lead carré dans les visées mais en éloigne Wobble (+2,6 dB) : sa phase n'est pas celle du demi-bande. Pas retenue.
- **Kick, Laser : l'enveloppe sur la hauteur, sur C5.** La hauteur tombe de 48 demi-tons en quelques millisecondes ; la console la mène par 256es de demi-ton, un bloc d'une milliseconde à la fois, et le Laser part au-dessus de ce qu'elle sait jouer. Sur E1 et C3, les deux tiennent. Le fermer : une enveloppe qui avance par blocs d'une milliseconde, soit rendre l'Atelier moins fin.
- **Robot : le hasard du LFO.** Chaque côté tire ses valeurs. Le fermer : le générateur de la console dans le LFO « Hasard » de l'Atelier, et ses graines.
- **Souffle : du bruit**, 1,09 dB d'enveloppe pour une visée de 1 : trois tirages de chaque côté, sur des tranches de 100 ms.

**Les 9 inexpliqués** (16 avant S35 ; aucun n'est un son d'usine) : quatre tels qu'ils tombent (4, 6, 60, 94) et cinq dépouillés (131, 139, 147, 187, 190), que le retrait d'aucune raison, seule ou avec les autres, ne ramène dans les visées. **La fiche en voulait zéro : ce n'est pas tenu.** Ce qu'on en sait :

- **131** (−10,7 dB d'enveloppe) : presque muet des deux côtés (−55 à −75 dB : son filtre coupe sa note), et à ce niveau le filtre de la console laisse passer 11 dB de plus que celui de l'Atelier (l'arrondi de ses produits).
- **147** : une FM à la résonance maximale, à 0,54 dB de niveau pour une visée de 0,5.
- **139** : une synchro dont l'enveloppe mène l'esclave ; −1,7 dB d'enveloppe sur C5, que ni l'enveloppe ni la synchro ôtées seules ne ramènent.
- **187, 190** : leur coupure est à 40, juste au seuil de « coupure très basse », et leur vélocité la mène dessous sur les notes douces ; le 190 tient si on lui ôte à la fois sa vélocité sur la coupure et son LFO, le 187 non (une FM, +1,7 dB sur C5).
- **4, 6, 60, 94** : un unisson, une saturation, un sous-oscillateur et du bruit à la fois, hors des visées sur C5 à la vélocité 110 ; le 94 était « expliqué » avant S35 sur un autre jeu (C3, 50), où il tient maintenant.

Des seize de S14, onze ont trouvé leur raison ou tiennent : 126, 151, 172, 181 et 189 par le **LFO rapide** (une raison de plus : ralenti, le même son tient), 26, 61 et 72 par les voix entières et le bruit de la DS (ce qui leur reste a une raison connue). Pour chercher : `TELS_QUELS_SON=depouille:139 TELS_QUELS_NOTE=84 TELS_QUELS_VELOCITE=110 TELS_QUELS_DETAIL=1 … --banc tels_quels_un`.

## Ce qui écarte un son

Un son hors des visées est rejoué sans ce qu'il a de délicat, une chose à la fois (`raisons()` de `comparaison.cpp`) : ce dont le retrait le ramène dans les visées est sa raison. La première essayée ne retire rien au son : elle règle la console comme la DS elle-même. Le tableau la donne son par son.

| Raison | Sons (sur 257) | Avant S35 | Ce que c'est |
|---|---|---|---|
| sous-oscillateur de l'unisson | 38 | 60 | un sous-oscillateur par voix d'unisson, des deux côtés depuis S35 : des carrés graves qui battent, et que la saturation mêle au reste |
| retard des oscillateurs fins | 33 | 22 | dans la console du moteur, l'onde a 0,72 ms de retard sur ses enveloppes. **Contre la console réglée comme la DS elle-même, ces sons sont dans les visées.** Essayée la première depuis S35, d'où son compte |
| bruit | 33 | 62 | chaque côté tire le sien (trois tirages, l'écart moyen) ; borné à 16,4 kHz des deux côtés depuis S35 |
| saturation de l'unisson | 31 | 59 | chaque voix a sa saturation, des deux côtés depuis S35 ; celle de la DS se replie, et les écarts de chaque voix s'ajoutent |
| hasard du LFO | 17 | 17 | le LFO au hasard ne tire pas les mêmes valeurs |
| enveloppe sur la hauteur | 14 | 17 | l'enveloppe mène la hauteur ou l'indice de FM de plusieurs demi-tons par milliseconde : le moindre écart déplace le spectre |
| saturation | 13 | 18 | la saturation de la DS, en entiers, se replie sur les notes aiguës ; celle de l'Atelier non |
| unisson | 11 | 14 | l'écart des voix se compte au 256e de demi-ton sur la DS ; leurs phases en Sync |
| LFO rapide | 9 | – | un LFO de plus de 12 Hz : sur la console il avance d'un bloc d'une milliseconde à la fois, et une tranche de la mesure n'en couvre qu'un cycle ou moins. Ralenti, le même son tient (S35) |
| coupure très basse | 4 | 6 | sous 40 de coupure, le filtre de la console calcule avec des coefficients de quelques unités (S11) |
| coupure menée hors de sa course | 3 | 9 | le LFO mène la coupure au-delà de sa course ; bornée après l'enveloppe des deux côtés depuis S35 |
| enveloppe rapide sur la coupure | 2 | 3 | la console recalcule sa coupure un bloc à la fois, d'après l'enveloppe à la fin du bloc |

Un son peut en avoir plusieurs. Les sons au hasard tels qu'ils tombent ont presque tous à la fois un unisson, une saturation, un sous-oscillateur et du bruit, sur six jeux : il suffit d'un jeu hors des visées. Depuis S35 ces quatre choses se traduisent (un unisson saturé à sous-oscillateur tient : Reese), mais leurs écarts s'ajoutent à ceux de la console elle-même (son retard, son repliement).

## Ce que S35 a donné au moteur

Chaque ajout se choisit par un réglage, à 0 par défaut, ou ne joue que pour un filtre de type DS : un son qui ne s'en sert pas rend la même empreinte qu'avant (`voix_entieres_une_seule_ne_change_rien`, et le tableau des sons d'usine refait sans toucher à l'import : les mêmes écarts au centième).

| Ce qui manquait | Ce qui est fait | Où |
|---|---|---|
| un sous-oscillateur et un bruit par voix d'unisson ; une saturation par voix | `melange.unisson` « Voix » : chaque unité est une voix entière, avec son filtre DS | `voix/oscillateurs/`, `voix/filtres/`, `noyau/modules.h` (`VoixEntieres`) |
| un bruit saturé comme sur la console | `melange.bruit_sorte` « DS » : le blanc, coupé à 16,4 kHz | `voix/oscillateurs/bruit.h` |
| une glisse en exponentielle | `melange.glisse_loi` « Expo » | `voix/synthe.cpp` |
| la coupure bornée après l'enveloppe | la grille laisse sortir de sa course la coupure d'un filtre ; le type DS borne le tout | `noyau/grille.cpp`, `voix/filtres/filtres.cpp` |
| un passe-haut à 5 Hz sur le général | `general.continu`, **coupé par défaut, et que l'import n'allume pas** (plus bas) | `mixage/maitre.*` |
| les couches d'un fût | un son tel quel ne passe plus par la saturation, les aigus ni le volume de la couleur (sauf `fut.ds_couleur`) ; l'import écrit les couches | `batterie/coup.*`, `outils/importer_son.cpp` |
| l'écho d'un projet entier | mesuré contre le cœur, l'envoi et le retour compris | `moteur_s35.cpp` |
| un verrou qui claque | un verrou sur un réglage continu d'un effet y va en 4 ms | `noyau/table.*`, `essais/effets/verrous.cpp` |
| des Grains gelés qu'on croyait éteints | ils disent qu'ils ne finissent pas | `effets/espace/grains.cpp`, `effets/chaine.*` |

**Ce que coûtent les ajouts** (`atelier-essais --banc s35_couts`, huit notes tenues, par note ; MacBook Pro M4) :

| Quoi | Avant S35 | Avec | De plus |
|---|---|---|---|
| Reese (unisson de deux, saturé), une note en voix entières | 0,43 % d'un cœur | 0,45 % | **0,02 %** |
| Accordéon (deux voix, étalées) | 2,16 % | 2,21 % | 0,05 % |
| Stab quinte (deux voix, tout à fait étalées) | 2,06 % | 2,13 % | 0,07 % |
| Reese à quatre voix, au centre | 0,45 % | 0,71 % | **0,26 %** |
| Reese à quatre voix, étalées | 0,52 % | 0,72 % | 0,20 % |
| Souffle (deux oscillateurs de bruit), le bruit de la DS | 0,62 % | 0,90 % | **0,27 %** |
| Caisse (un bruit), le bruit de la DS | 1,27 % | 1,37 % | 0,10 % |
| Pluck (ni unisson ni bruit), avec les trois choix | 0,869 % | 0,869 % | rien |
| le coupe-continu du général | | | 0,02 % |

Une voix entière de plus coûte un filtre DS d'un seul côté (0,06 à 0,13 %) : deux voix étalées en coûtaient déjà deux côtés devant un seul filtre. Le bruit de la DS : quatre filtres à deux pôles par bruit, à la moitié de la fréquence haute (0,10 à 0,13 %). La glisse en exponentielle, la coupure bornée après l'enveloppe, le verrou qui glisse et les Grains gelés ne coûtent rien de mesurable. La mémoire, comptée à la main : une quarantaine de Ko de plus par voix (les tampons de sept voix entières, la mémoire de leurs filtres, leurs bruits), soit 1,2 Mo pour les 32. L'import d'un projet rend maintenant chaque fût deux fois (les couches) : 27 ms pour la démo, contre moins de 10.

**Le coupe-continu du général reste coupé.** Allumé par défaut, ou par l'import, il change tout ce qui passe par le général : cinq vérifications « au bit près » d'autres fiches échouent alors (`export.cpp:112`, `general.cpp:66` et `:81`, `brancher.cpp:217` et `:401`), et l'export d'un projet importé n'est plus celui de la console, octet pour octet (`app/essais/app/atelier.test.ts`). Tant qu'il est coupé, un son de la DS joué par le moteur Atelier garde son continu pendant la note (une saturation sur une onde dissymétrique, une FM, une synchro). **Décidé par l'utilisateur le 22 décembre 2026 : c'est l'app qui l'allume, dès qu'une piste est du côté Atelier (`piste.cote` à 1), et pas le moteur ni l'import.** Un projet importé, toutes pistes du côté DS, s'exporte donc toujours comme la console le rend. Reste à le faire dans l'app.

**Ce qui ne se traduit toujours pas :**

- **L'écho d'une piste qui n'est pas au centre** : l'envoi de la DS part avant le pano, celui d'une tranche après. Au centre (la mesure), les deux sont les mêmes.
- **En Sync, les voix d'unisson 2 à 4** de la DS partent de phases au hasard ; « Recalée », celles de l'Atelier partent toujours pareil.
- **La saturation de la console se replie** sur les notes aiguës ; celle de l'Atelier non (plus haut).

## Un défaut de la console, trouvé en mesurant

**Sur la DS, une glisse qui monte n'arrive pas à sa note.** `rendre_voix` (`source/coeur/rendu.itcm.arm.c`) garde à chaque bloc une part de l'écart : `(hauteur − cible) × glisse >> 24`. Pour un écart négatif (la note monte), le décalage arrondit vers le bas, donc loin de zéro : dès que la part retirée ne vaut plus une unité entière, l'écart ne bouge plus. La voix reste sous sa note, de `1 / (1 − glisse)` 256es de demi-ton : 5 centièmes à `P_GLISSE` 60, 13 à 80, 52 à 110, plus d'un demi-ton au réglage le plus long (116 centièmes à 127). En descendant, le même arrondi la fait arriver (et un peu plus tôt). Mesuré : `tels_quels_la_glisse_suit_la_console` (la console finit à −5,1, −12,5 et −52,0 centièmes ; l'Atelier à 0,00). L'Atelier ne le copie pas. À corriger dans le cœur de la DS, hors de cette fiche.
