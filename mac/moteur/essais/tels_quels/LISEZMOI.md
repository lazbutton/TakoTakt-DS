# tels_quels : les sons de la DS dans le moteur Atelier

Écrit par S14 (et sa suite : l'import cale ses enveloppes sur les blocs de la console, « Le grain de la console »), repris par S35 (ce qui manquait au moteur : « Ce que S35 a donné au moteur »). Les nombres sont ceux des deux ensemble. `src/outils/importer_son.*` traduit un son de la DS (ses 40 réglages `P_…`), son écho et son kit en réglages de l'Atelier ; ce dossier le prouve à la mesure, la console DS d'un côté, le moteur Atelier de l'autre.

| Fichier | Quoi |
|---|---|
| `comparaison.h`, `comparaison.cpp` | jouer un son des deux côtés, mesurer ce qui les sépare, les raisons d'un écart |
| `tels_quels.cpp` | les essais courants (une trentaine de secondes) ; les bancs pour chercher (`tels_quels_un`, `_volume`, `_chercher`, `_reduire`) ; les WAV à écouter |
| `tableau.cpp` | la comparaison entière : 57 sons d'usine et 200 au hasard (cent tels qu'ils tombent, cent sans ce que S14 ne traduisait pas), six jeux chacun |
| `moteur_s35.cpp` | ce que S35 a ajouté, dans le moteur lui-même : les voix entières, le bruit de la DS, la glisse et l'écho contre la console, la coupure ; `--banc s35_couts` |

```sh
mac/build/moteur/atelier-essais tels_quels                      # les essais
mac/build/moteur/atelier-essais --banc tels_quels_tableau       # mac/build/tels-quels.html et les WAV de mac/build/tels-quels/ (5 minutes, trois processus, 240 Mo)
TELS_QUELS_SONS=usine mac/build/moteur/atelier-essais --banc tels_quels_tableau     # les sons d'usine seulement (2 minutes)
TELS_QUELS_SON=Reese TELS_QUELS_NOTE=60 TELS_QUELS_CHANGE="35=0,14=0" TELS_QUELS_DETAIL=1 mac/build/moteur/atelier-essais --banc tels_quels_un
TELS_QUELS_SON=Clave TELS_QUELS_NOTE=84 TELS_QUELS_FINS=0 mac/build/moteur/atelier-essais --banc tels_quels_un     # contre la console réglée comme la DS elle-même
mac/build/moteur/atelier-essais --banc s35_couts                # ce que coûtent les ajouts de S35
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
| `P_SUB`, `P_BRUIT` | `melange.sub` (Carré, −1 oct.), `melange.bruit`, à leur niveau ; `melange.bruit_sorte` **DS** (le blanc de la console, qui s'arrête à 16,4 kHz) |
| `P_UNISSON`, `P_ECART`, `P_STEREO` | `osc1` et `osc2` : `unisson`, `ecart`, `stereo` ; `melange.unisson` **Voix** : chaque voix a son sous-oscillateur, son bruit, sa saturation et son filtre |
| la phase | `osc1.phase` Recalée ; `osc2.phase` Libre, Recalée en FM |
| `P_GLISSE`, `P_JEU` | `melange.glisse` (deux constantes de temps de la glisse de la DS) et `melange.glisse_loi` **Expo**, `melange.jeu` |
| `P_FILTRE` … `P_SATURATION` | `filtre1.*`, type DS (`voix/filtres/depuis_ds.h`) ; `filtre2.actif` 0 |
| `P_FA` … `P_AR` | `env_filtre.*`, `env_ampli.*` (`voix/modulation/ds.h`), **calées sur les blocs de la console** (plus bas) |
| `P_ENV_MOD` | une enveloppe à part, `env_mod`, aux réglages de celle du filtre, et un fil `env_mod` → `osc1.fin` et `osc2.fin` (Mix, Anneau), `osc2.fin` (Sync), `melange.fm` (FM) |
| `P_LFO_FORME`, `P_LFO_VITESSE` | `lfo1.*` (`voix/modulation/ds.h`), départ Libre ; sa phase avancée d'un demi-bloc |
| `P_LFO_HAUTEUR`, `P_LFO_FILTRE`, `P_TREMOLO` | des fils `lfo1` → `osc1.fin` et `osc2.fin`, `filtre1.coupure` (Autour), `ampli.volume` (Haut, décalage −100, lissage 1,6 ms) |
| `P_VELOCITE` | `filtre1.velocite` et `ampli.velocite` |
| `P_VOLUME`, et le volume du projet | `tranche.volume`, en dB |
| `P_PAN`, `P_ECHO` | `tranche.pano` (la même balance), `tranche.envoi_echo`, `tranche.envois_avant` (la console envoie avant son pano) ; dans un projet, l'envoi porte aussi ce que l'étalement de l'unisson lui retirerait (`envoyer_les_voix_entieres`) |
| l'écho du projet | sur le retour Écho : l'effet `echo` (calé, `temps_pas`, `retour`, `croise`, `coupe_haut` 5,6 kHz, `melange` 100) et `tranche.volume` (`echo_niveau`) |
| le kit | `tranche.volume` de la batterie (le volume du kit, au carré, et celui du projet), `fut_couleur.echo` de chaque fût, et les couches qui refont chaque fût (`batterie::couches_de_la_ds`), qui attendent `fut.couches` |
| la sortie de la console | rien : `general.continu` (son passe-haut à 5 Hz, sur le général) reste coupé, la console a déjà le sien |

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
- **Le passe-haut de la sortie de la console** (5 Hz, `sortir` de `rendu.itcm.arm.c`) est posé sur le rendu de l'Atelier. Il n'est pas dans un son : il est à la sortie. Le général de l'Atelier l'a depuis S35 (`general.continu`, le même filtre à 10⁻¹³ près : `essais/mixage/general.cpp`) ; l'établi de la mesure n'a pas de général, d'où cette copie.
- **De 20 Hz à 14 kHz.** Au-dessus de 16,4 kHz la console n'a rien, l'Atelier continue : un bruit blanc y prend 1,7 dB de plus à pleine bande.
- **Jusqu'au silence de la console.** Dès qu'elle n'a plus de voix, elle sort du silence d'un coup et remet son passe-haut à zéro.
- **L'enveloppe à deux millisecondes près** : c'est le grain de la console. Ses enveloppes et son LFO avancent d'un bloc à la fois (1 ms), son volume va en ligne droite d'un bloc au suivant, et dans la console du moteur l'onde a 0,7 ms de retard sur son enveloppe. Quand le volume tombe de plusieurs dB par milliseconde, une tranche de 20 ms pèse surtout son début, et sa mesure dépend de la phase de l'onde à cet instant. La tranche de l'Atelier est lue à tous les décalages de −2 à +2 ms : l'écart est ce qui dépasse.
- **Rien sous −55 dB de la pleine échelle** : le souffle de la console (ses 16 bits, l'arrondi de son filtre) y pèse. Le côté presque muet d'un son tout à gauche, le creux d'un trémolo à fond.
- **Pas sous le repliement de la console.** Ses raies que l'Atelier n'a pas (la colonne « en plus ») sont son repliement : un anneau de deux ondes riches, un carré très étroit en laissent à −34 dB. Une raie qui ne le dépasse pas de 16 dB ne s'y lit plus à 1,5 dB près : elle n'est pas comparée. Celles qui le dépassent s'accordent alors à 0,1 dB. Mais une raie de la console absente de l'Atelier et à moins de 30 dB de sa plus forte est un écart, pas du repliement. Ni sous −66 dB : seize pas de sa sortie en 16 bits.
- **Un côté à plus de 20 dB sous l'autre** (un son presque tout à gauche) ne se mesure pas.
- **Les bandes à poids égal dans le temps** : des fenêtres de 85 ms qui se recouvrent aux trois quarts, depuis avant l'attaque. Une seule grande fenêtre pèse le milieu de la tenue : un son qui tombe de quatre octaves en 50 ms s'y lit mal.

## Mesuré

`atelier-essais --banc tels_quels_tableau`, MacBook Pro M4, le 22 décembre 2026 (5 minutes). Le tableau, son par son : `mac/build/tels-quels.html`. Quatre états : S14 à sa fusion ; la suite de S14 seule (l'import calé sur les blocs, quatre règles de mesure de plus, sans S19 ni S35) ; S35 seule (ce qui manquait au moteur) ; les deux ensemble, ce que le dépôt contient.

| Dans les quatre visées | Sons | S14 | Suite de S14 | S35 seule | **Ensemble** |
|---|---|---|---|---|---|
| Sons d'usine | 57 | 37 | 39 | 42 | **42** |
| Au hasard, tels qu'ils tombent | 100 | 2 | 2 | 21 | **23** |
| Au hasard, dépouillés | 100 | 71 | 92 | 71 | **92** |
| Inexpliqués, sur 257 | | 16 | 1 | 9 | **1** |

Les sons dépouillés de la suite de S14 ne sont pas tout à fait ceux de S14 : la raison « filtre presque fermé » en retire davantage que « coupure très basse », qu'elle remplace.

- **Les 42 sons d'usine dans les visées**, au pire de leurs six jeux : hauteur à 0,33 centième (Violon), niveau à 0,24 dB (Vagues), enveloppe à 0,94 dB (Chœur), harmoniques à 1,30 dB (Tom).
- **Un unisson saturé**, au pire des six jeux : Reese était à 12,6 dB d'enveloppe et 71 dB d'harmoniques de la console ; il en est à 0,18 et 0,89 dB. Accordéon : de 5,0 et 33 dB à 0,21 et 0,53 (1,36 raie par raie). Stab quinte : de 2,2 dB de niveau et 3,1 d'harmoniques à 0,12 et 0,80. Brume et Tom (du bruit) tiennent aussi.
- **La Caisse** : de −2,5 dB de niveau à −0,49 (son bruit saturé, borné à 16,4 kHz comme sur la console). Ce qui reste est le retard des oscillateurs fins.
- **Un seul son que l'une des deux fiches faisait tenir ne tient pas ensemble : Oiseau.** Il tenait avec S35 seule ; l'import de la suite de S14 (sa hauteur menée par marches d'un bloc) le sort de 0,1 dB (−1,62 dB d'harmoniques sur C5, 50, pour une visée de 1,5), comme S14 l'avait mesuré ; il tient contre la console réglée comme la DS elle-même. Wobble (que cet import fait entrer : +0,84 dB raie par raie) et les cinq de S35 tiennent ensemble.
- **L'écho d'une piste décentrée, ou d'un unisson étalé** (S46) : l'écho seul, chaque côté, à 0,02 dB de la console sans unisson, à 0,14 dB de deux à quatre voix (`tels_quels_l_echo_d_une_piste_decentree`). La démo entière, deux pistes loin du centre : moins de 0,6 dB (`app/essais/app/deux-cotes.test.ts`), 4 dB avant.
- **Avec son écho** (S17 fusionnée) : une note brève et cinq répétitions, l'envoi du son vers le retour Écho réglé par `importer_echo`, contre l'écho du cœur : l'enveloppe à 0,20 dB au pire, le niveau à 0,11 dB (Pluck, Kalimba, Flûte ; `tels_quels_un_son_avec_son_echo`).
- **La glisse**, douze demi-tons entre deux notes liées (`tels_quels_la_glisse_suit_la_console`) : en exponentielle, la hauteur suit celle de la console à 13, 16 et 28 centièmes au pire (`P_GLISSE` 60, 80, 110), au grain de la console près ; tout droit, comme avant S35 : 121 à 209 centièmes d'écart en chemin.
- **Un déclin de quelques blocs** suit le volume de la console à 0,05 près sur 1 de course (`tels_quels_les_declins_courts_suivent_la_console`).
- **Les conversions** : exactes contre ce que le cœur tire des mêmes réglages (`cuire`), pour 257 sons (`tels_quels_les_conversions_retombent_sur_le_coeur`).
- **Le kit** : une frappe rejouée telle quelle sort au niveau de la console à 0,45 dB près ; les couches que l'import écrit ne la changent pas, au bit près, et la remplacent au même niveau à 0,5 dB près quand `fut.couches` passe à 1.

Les 15 sons d'usine hors des visées (le pire jeu de chacun ; l'Atelier moins la console) :

| Son | Hauteur (c) | Niveau (dB) | Enveloppe (dB) | Harmoniques (dB) | Jeu | Pourquoi |
|---|---|---|---|---|---|---|
| Clave | – | +0,5 | 0,0 | −12,7 | C5, 110 | retard des oscillateurs fins |
| Conga | – | +0,4 | 0,0 | −8,5 | E1, 110 | retard des oscillateurs fins |
| Caisse | – | −0,5 | −0,5 | −4,2 | E1, 110 | retard des oscillateurs fins |
| Marimba | – | 0,0 | 0,0 | −2,7 | E1, 110 | retard des oscillateurs fins |
| Kalimba | – | 0,0 | +0,1 | −2,0 | C3, 110 | retard des oscillateurs fins |
| Contrebasse | −0,6 | +0,2 | 0,0 | +1,9 | E1, 50 | retard des oscillateurs fins |
| Oiseau | – | 0,0 | +0,1 | −1,6 | C5, 50 | retard des oscillateurs fins |
| Clavinet | 0,0 | −0,1 | −0,2 | −1,5 | C3, 110 | retard des oscillateurs fins |
| Lead carré | 0,0 | 0,0 | −1,1 | +0,2 | C5, 110 | retard des oscillateurs fins |
| Charley | – | +1,0 | 0,0 | +0,3 | E1, 110 | retard des oscillateurs fins |
| Cloche vache | – | −0,6 | −0,6 | – | E1, 110 | retard des oscillateurs fins |
| Laser | – | −0,5 | −0,5 | −4,3 | C5, 110 | hauteur hors de portée (elle part 48 demi-tons au-dessus de C5) |
| Kick | – | −0,1 | −0,1 | −2,6 | C5, 110 | enveloppe sur la hauteur |
| Robot | – | 0,0 | −0,2 | −2,6 | C5, 50 | hasard du LFO |
| Souffle | – | +0,2 | +1,1 | +0,5 | E1, 110 | bruit |

Ce qui reste, et ce qu'il coûterait de le fermer :

- **Onze sons : le retard des oscillateurs fins.** La console du moteur calcule ses oscillateurs à deux fois la fréquence et les ramène par un filtre demi-bande de 95 coefficients (`oscillateurs_fins`, `rendu.itcm.arm.c`) : l'onde y sort 0,72 ms après ses enveloppes. Un clic de quelques millisecondes (une Clave, la claque d'une Conga, un Charley de 30 ms) y perd son début le plus fort. Le tableau ne donne cette raison que si le son **tient les quatre visées contre la console réglée comme la DS elle-même**, sur ce jeu (`TELS_QUELS_FINS=0`) : c'est la console du moteur qui s'écarte de la DS, pas l'Atelier. Le fermer : retarder les oscillateurs de l'Atelier de 0,72 ms sur leurs enveloppes pour les sons de la DS, une ligne à retard par voix, presque gratuite en calcul. Pas fait : ce serait copier dans le moteur propre un défaut que la DS n'a pas (la suite de S14 l'a essayé par l'import, en retardant l'enveloppe : les clics de FM n'y gagnent rien).
- **Clavinet : la saturation, sur C5 aussi.** Raie par raie sans la règle du repliement, il est à +1,97 dB sur C5 (des raies à 20 dB sous la fondamentale) ; cette règle ne les compare plus (le repliement de la console est à −30 dB), et son pire jeu devient C3. La console sature un son déjà borné à 16,4 kHz par son filtre demi-bande, à phase linéaire, puis échantillonne à 32,7 kHz ; l'Atelier sature un son large, sans repliement. Mesuré : une garde plus basse devant la saturation du type DS (20 kHz au lieu de 36) déplace cette raie de 4 dB. Le fermer : le même filtre demi-bande devant la saturation, de l'ordre de 1 % d'un cœur par voix d'unisson (estimé), et son retard de 0,72 ms avec.
- **Kick, Laser : l'enveloppe sur la hauteur, sur C5.** La hauteur tombe de 48 demi-tons en quelques millisecondes ; la console la mène par 256es de demi-ton, un bloc à la fois, et le Laser part au-dessus de ce qu'elle sait jouer. Sur E1 et C3, les deux tiennent.
- **Robot : le hasard du LFO.** Chaque côté tire ses valeurs. Le fermer : le générateur de la console dans le LFO « Hasard » de l'Atelier, et ses graines.
- **Souffle : du bruit**, 1,09 dB d'enveloppe pour une visée de 1 : trois tirages de chaque côté, sur des tranches de 100 ms.

**L'inexpliqué** : le son au hasard 94 (C5, 110 : −2,8 dB de niveau, −4,0 d'enveloppe). Aucune raison ôtée, seule ou avec les autres, ne le ramène. Réduit (`tels_quels_reduire`), il lui reste un sous-oscillateur carré saturé dans un passe-bande (`FILTRE=1 SATURATION=51 SUB=52`), à −0,8 dB de niveau : la console y a une raie de repliement à 11 dB sous sa plus forte, que l'Atelier n'a pas. C'est la saturation de la console qui se replie, sur un son que la raison « saturation » ne suffit pas à dire. Le dépouillé 126, que la suite de S14 laissait inexpliqué, a sa raison : le LFO rapide (ralenti, il tient).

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

Ces corrections de l'import ont aussi fait entrer Wobble dans les visées, et en ont sorti Oiseau de 0,1 dB (son trille descend de 20 demi-tons en 55 ms ; il tient contre la console réglée comme la DS elle-même).

## Ce qui écarte un son

Un son hors des visées est rejoué sans ce qu'il a de délicat, une chose à la fois (`raisons()` de `comparaison.cpp`) : ce dont le retrait le ramène dans les visées est sa raison. La première essayée ne retire rien au son : elle règle la console comme la DS elle-même. Le tableau la donne son par son.

| Raison | Sons (sur 257) | Ce que c'est |
|---|---|---|
| bruit | 41 | chaque côté tire le sien (trois tirages, l'écart moyen) ; borné à 16,4 kHz des deux côtés depuis S35 |
| sous-oscillateur de l'unisson | 36 | un sous-oscillateur par voix d'unisson, des deux côtés depuis S35 : des carrés graves qui battent, et que la saturation mêle au reste |
| saturation de l'unisson | 34 | chaque voix a sa saturation, des deux côtés depuis S35 ; celle de la DS se replie, et les écarts de chaque voix s'ajoutent |
| retard des oscillateurs fins | 28 | dans la console du moteur, l'onde a 0,72 ms de retard sur ses enveloppes. **Contre la console réglée comme la DS elle-même, ces sons sont dans les visées** |
| hasard du LFO | 17 | le LFO au hasard ne tire pas les mêmes valeurs |
| unisson | 16 | l'écart des voix se compte au 256e de demi-ton sur la DS ; leurs phases en Sync |
| filtre presque fermé | 13 | le filtre retire presque tout le son (la note plus de 24 dB sous sa crête), ou sa coupure passe sous 200 Hz : la console y calcule avec des coefficients de quelques unités, et son filtre ne descend pas sous −40 dB (S11) |
| saturation | 12 | la saturation de la DS, en entiers, se replie sur les notes aiguës ; celle de l'Atelier non |
| hauteur hors de portée | 4 | l'enveloppe ou le vibrato mènent la hauteur hors de ce que la console sait jouer (de 8 Hz à 12,5 kHz) : elle s'y arrête, l'Atelier continue |
| coupure menée hors de sa course | 3 | le LFO mène la coupure au-delà de sa course ; bornée après l'enveloppe des deux côtés depuis S35 |
| enveloppe sur la hauteur | 2 | l'enveloppe mène la hauteur ou l'indice de FM de plusieurs demi-tons par milliseconde : le moindre écart déplace le spectre |
| LFO rapide | 2 | un LFO de plus de 12 Hz : sur la console il avance d'un bloc d'une milliseconde à la fois, et une tranche de la mesure n'en couvre qu'un cycle ou moins. Ralenti, le même son tient (S35) |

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

- **Un filtre de type DS qui s'arrête où s'arrête celui de la console** : presque fermé, le filtre de la console laisse passer jusqu'à 12 dB de plus que celui de l'Atelier, qui descend sans fin. Ce sont des sons presque muets.
- **La hauteur bornée comme sur la console** (de 8 Hz à 12,5 kHz) : au-delà elle s'y arrête, l'Atelier continue.
- **L'envoi d'un unisson étalé, quand l'écho est fort** : la console envoie chaque voix entière, avant son étalement ; l'envoi d'une tranche en porte la compensation, en énergie, jusqu'à 100 %. Au-delà (deux voix tout étalées et `P_ECHO` au-dessus de 63), il en manque : 6 dB au pire, à 127. Aucun son d'usine n'y arrive. Et un son de la sonothèque, chargé sur une piste, garde l'envoi écrit dans son fichier, sans compensation.
- **En Sync, les voix d'unisson 2 à 4** de la DS partent de phases au hasard ; « Recalée », celles de l'Atelier partent toujours pareil.
- **La saturation de la console se replie** sur les notes aiguës ; celle de l'Atelier non (plus haut).

## Un défaut de la console, trouvé en mesurant

**Sur la DS, une glisse qui monte n'arrive pas à sa note.** `rendre_voix` (`source/coeur/rendu.itcm.arm.c`) garde à chaque bloc une part de l'écart : `(hauteur − cible) × glisse >> 24`. Pour un écart négatif (la note monte), le décalage arrondit vers le bas, donc loin de zéro : dès que la part retirée ne vaut plus une unité entière, l'écart ne bouge plus. La voix reste sous sa note, de `1 / (1 − glisse)` 256es de demi-ton : 5 centièmes à `P_GLISSE` 60, 13 à 80, 52 à 110, plus d'un demi-ton au réglage le plus long (116 centièmes à 127). En descendant, le même arrondi la fait arriver (et un peu plus tôt). Mesuré : `tels_quels_la_glisse_suit_la_console` (la console finit à −5,1, −12,5 et −52,0 centièmes ; l'Atelier à 0,00). L'Atelier ne le copie pas. À corriger dans le cœur de la DS, hors de cette fiche.
