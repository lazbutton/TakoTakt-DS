# live : les effets du live

Douze gestes sur tout ce qui sort (S63), chacun une dose de 0 à 1 (le message `live_dose`, les numéros de `gestes` dans `contrats/adresses.json`, `reg::geste::…`). Quatre se dosent (les faders), huit se tiennent (les pads : 0,5 sans appuyer, la pression mène à 1).

Deux gestes de plus sont au séquenceur (S301), et ne sont pas des effets : `relance` (« Fill » tenu ; sa dose dit lequel des quatre fills, par quarts) et `energie` (la main sur l'énergie de la batterie, de −1 à 1 : le seul geste signé). Ce qu'ils font : `../sequence/LISEZMOI.md`, « Les fûts d'un kit ».

**Rien n'est au projet** : ni enregistré, ni annulé, ni exporté (l'export n'a pas cet étage, `OptionsAtelier::live`). Les doses restent d'un projet au suivant, à l'arrêt comme en jouant, et ce qui tourne ou dure (l'Infini, le Gel) passe de l'un à l'autre. Un moteur neuf les a toutes à zéro. Une page qui plante ne peut plus rendre ce qu'elle tenait : le processus principal, qui la voit mourir, remet les quatorze à zéro, rend tout le son à ceux qui visaient des pistes, remet les doigts au repos et lâche les fûts qui roulaient (`app/src/principal/rechargement.ts`). Le moteur n'y est pour rien : une page neuve lui dit la même chose qu'un autre projet ouvert.

| Fichier | Quoi |
|---|---|
| `jeu.h` | Break, Roulement, Fill et Energy : ce que le séquenceur retient, ce qu'il ajoute |
| `live.*` | les dix autres : l'étage du général, et celui des pistes visées (« Viser des pistes »). **Ce que fait chaque dose est dans `regler()`** |
| `valeurs.h` | les réglages d'un effet du live, menés par sa seule dose |
| `souvenir.h` | la dernière seconde du son, pour les deux effets qui en ont besoin |
| `filet.*` | les neuf dernières mesures de ce qui joue, et de chaque piste, à attraper (« Attraper ») |

## Ce que fait chaque geste

| Geste | Tenu à 0,5, ou le fader au milieu | À fond |
|---|---|---|
| **Filtre** | passe-bas de 24 dB par octave, à 1,4 kHz, un peu de résonance | 110 Hz : il ne reste que le kick |
| **Écho** | le morceau part, à moitié, dans un écho pointé (trois doubles croches), d'un côté puis de l'autre, sans ses graves | il y part en entier |
| **Réverbe** | de même, dans une grande salle de 3,2 s, sans graves | |
| **Distorsion** | un mur « Dure », +18 dB | +36 dB. La force perçue ne monte que de 2 à 3 dB, pour un morceau autour de −14 dB |
| **Break** | ni kick ni basse (la tranche 1 ; une basse sur une autre piste joue toujours), le kick de tous les kits (S116 : un second qui battrait encore, et il n'y a pas de break) : le séquenceur ne les joue plus, la basse tenue finit aussitôt, le reste ne bouge pas | pareil : la dose n'y change rien |
| **Roulement** | la caisse à chaque double croche, de 50 à 127 en trois temps, même coupée ; son motif se tait. Celle de la batterie seulement (S116) : deux caisses qui roulent ensemble se brouillent ; un autre kit continue son motif | au-delà de 0,75 : la triple croche (jusqu'à ce qu'on redescende sous 0,65) |
| **Gel** | la double croche d'avant le geste tourne, à la place du son | elle se dissout en nappe |
| **Hachoir** | le son ouvert une moitié de chaque double croche | au-delà de 0,75 : la triple croche |
| **Bits** | 8 bits, 7,6 kHz | 4 bits, 2,4 kHz |
| **Flanger** | un peigne qui passe une fois par mesure, 64 % de retour | 85 % de retour : le jet |
| **Grains** | les six derniers dixièmes de seconde en éclats, à l'endroit ou à l'envers | plus courts, plus nombreux, plus épars |
| **Infini** | ce qui passe pendant trois doubles croches entre dans un écho qui ne s'éteint plus, par-dessus le morceau | le son direct s'efface : il ne reste que l'écho |

Rendu, un effet inséré s'en va en 5 ms ; l'Écho, la Réverbe et l'Infini finissent leur queue, le son direct ne bouge pas.

## Le doigt (S513)

Quatre gestes ont deux axes en plus de leur dose (le message `live_axe`), de −1 à 1. À 0, au repos, le geste est celui du tableau, au bit près. Ils glissent comme la dose, en 30 ms.

| Geste | En travers (0) | En hauteur (1) |
|---|---|---|
| **Filtre** | son côté : jusqu'à 0, il se ferme par le haut ; au-dessus, par le bas, de 20 Hz à 4,8 kHz. Deux filtres, l'un s'en va quand l'autre vient : on passe de l'un à l'autre la dose à 0 | la résonance : rien, 30 %, 80 % |
| **Écho** | le temps, par crans : 1, 2, **3**, 4, 6, 8 doubles croches (à −1, −0,5, 0, un tiers, deux tiers, 1). Il y glisse comme une bande : la hauteur des répétitions suit | les répétitions : 10, **55**, 96 % de retour |
| **Bits** | la fréquence : deux octaves au-dessus ou au-dessous de ce que dit la dose | la finesse : quatre bits de plus (−1) ou de moins (1) |
| **Réverbe** | la durée : 0,4 s, **3,2 s**, 14 s | la quantité : rien, **ce que dit la dose**, le double |

Les quatre de la maquette de l'iPhone (`AXES`, `outils/maquettes_bras/app.js`), le doigt en (u, v) de 0 à 1 : `FILTER`, la dose 1 − 2u à gauche et x = 0, 2u − 1 à droite et x = 1 ; `ECHO`, la dose tenue et x = 2u − 1 ; `CRUSH`, la dose u ; `SPACE`, la dose tenue et x = 2u − 1. Partout y = 2v − 1.

## Viser des pistes (S513)

`live_viser` dit, pour un geste, les pistes qu'il prend : un bit chacune, dans l'ordre des tranches (`rang_de_piste`). **255, comme au départ : tout ce qui sort**, la console DS et les retours compris, au général, à l'octet près le son d'avant. 0 : rien. Entre les deux, **un second étage, le même**, prend ces pistes-là.

- **Où elles quittent le mélange** : après leur fader et leur attente, à l'entrée du général (`Atelier::passer_par_les_gestes`). Ce que les gestes en font y revient aussitôt : les effets du général, son volume et les gestes qui prennent tout passent ensuite dessus.
- **Ce qu'elles envoient aux retours ne bouge pas** : une piste fermée par le Filtre garde l'écho et la réverbe qu'elle avait. Un retour est à toutes.
- **Coupée, écoutée seule** : le geste reçoit ce que rend le fader. Une piste qu'on coupe n'y entre plus ; ce qui y tourne déjà (un Écho, un Infini) finit, ou dure tant qu'on le tient.
- **Les autres pistes ne bougent pas d'un octet.** Le retard d'un effet inséré (117 trames, 2,4 ms) est donc pour les pistes visées seules, le temps du geste : le compenser ferait bouger celles qu'on n'a pas touchées.
- **Entrer, sortir** : 5 ms, en S, étage par étage. Ce qui n'est pas encore entré passe à côté, et les deux font la piste. Viser d'autres pistes le geste tenu, tout reprendre, tout lâcher : c'est le même chemin.
- **Deux gestes, des pistes différentes** : chacun prend les siennes. Quand ils en ont en commun, ce que le premier a mêlé reste mêlé, et le second le prend entier.
- **Le Gel et les Grains** tiennent ce qui vient de passer de ces pistes-là : ils écoutent dès qu'on les vise, et oublient quand on en vise d'autres. Viser avant de prendre.
- **Break** ne retient que les pistes visées (le kick des kits, la basse) ; **Roulement** ne roule que si la batterie en est. Fill et Energy ne se visent pas.
- **Une piste du côté DS ne se vise pas** : son son est dans celui de la console, mêlé.
- **Il ne se construit que la première fois qu'on vise** (30 Mo, 9 ms, dans le fil des ordres), et reste. Le Mac, qui ne vise pas, ne le paie jamais.

## L'étage

Après le fader du général (et ses effets), devant le coupe-continu et le limiteur : `Tranche::rendre` l'appelle, il est à `Atelier`. Le son de la console DS y passe aussi.

`le son → Gel → Grains → Bits → Distorsion → Flanger → Filtre → Hachoir → + Écho → + Infini → + Réverbe`

- **Les sept premiers sont insérés**, chacun dans un emplacement (`effets/chaine.h`) à part de ceux du projet : posé quand le geste est pris, retiré quand il est rendu, avec les fondus et le retard qu'il sait déjà faire. Un effet qui a du retard (Bits, Distorsion, Filtre : 117 trames ; Flanger : 100) retarde donc le son de 2,4 ms tant qu'il est là.
- **Les trois derniers s'ajoutent** : la dose est ce qui y part. Ils s'endorment après 2,5 s sous −140 dB.
- **Au repos**, seul le Souvenir travaille : deux copies par trame. Sans lui, le Gel n'aurait rien à tenir, puisqu'aucun effet ne tourne avant le geste. Pris, il fait entendre d'un trait à son effet ce qu'il lui faut (le Gel : deux doubles croches ; les Grains : 0,8 s).
- **Calé** : la place du morceau est celle du son qui arrive ici, le retard des pistes, des retours et des effets d'avant ôté (`Live::tour`). Le Hachoir s'ouvre avec les notes, pas avec leur décision. Le tempo est celui du moteur : une horloge reçue mène aussi le live.
- `au_repos()` : un geste tenu sur du silence n'empêche pas la carte de se fermer ; un Infini qui tourne, si.
- **Le garde-fou** (`noyau/garde.h`) : ce qui n'est pas du son et naît ici s'écarte au bout du général ; `assainir()` vide tout, et les gestes tenus reprennent.

## Au séquenceur

`Sequenceur::doser` ; ce qu'il en fait tient dans un bloc de `sequenceur.cpp` (« Le live »), une ligne de `voie_joue` et trois d'`avancer`. Break l'emporte sur l'écoute seule. Le roulement tombe sur la grille du morceau, avec le swing de la batterie, et repart au premier coup qui n'est pas passé. Il s'entend même si la batterie est coupée ou si une autre piste est écoutée seule (`Meneur::forcent`), comme sur la DS. **Sauf du côté DS** : la console écarte elle-même la batterie dès qu'une autre piste est écoutée seule.

## Mesures

`essais/live/` ; `atelier-essais live`, `atelier-essais --banc live_cout`.

| Promesse | Visée | Mesure |
|---|---|---|
| Au repos, la sortie est la même | au bit près | tenu : l'étage seul, le moteur entier, l'export contre la lecture (`deroule_l_export_est_la_lecture…`) ; de même après chaque geste, sa queue finie |
| Le coût au repos | ne se mesure pas | 0,008 % d'un cœur, la copie que fait l'essai comprise |
| Pris et rendu trente fois sous un sinus, entre 3,5 et 20 kHz | −70 dB | −89 dB au pire (le Gel) ; les autres de −102 à −145 |
| La Distorsion et les Bits, qui font de l'aigu d'eux-mêmes | rien de plus | ils y mettent −49 et −37 dB tenus, autant pris et rendus ; la Distorsion sous un son trop faible pour l'écraser : −102 dB |
| Une dose jetée d'un bout à l'autre, une pression qui tremble | −70 dB | −105 dB au pire |
| Les dix à fond : le plafond, à −0,3 dB | tenu | −0,44 dB de vraie crête |
| Le Hachoir, à 87,3, 124 et 174 BPM, une minute | calé | 0,02 ms au pire |
| Le Roulement, de même | calé | à l'échantillon |
| L'Écho et l'Infini : leur répétition | trois doubles croches | à trois échantillons |
| L'Infini tenu une minute | sans fin | le même niveau, au centième de dB |
| Tout visé, les axes au repos : les douze gestes, l'un après l'autre, contre le moteur d'avant S513 | les mêmes octets | tenu (`viser_a_l_octet…` ; `--banc live_empreintes` des deux moteurs) |
| Rien de visé, le geste tenu | les octets d'aucun geste | tenu, les douze |
| Une piste visée, seule à sonner, contre le geste sur tout | le même son | sous −318 dB ; l'Écho, −107 : son temps d'arrivée |
| Viser l'une, l'autre, deux, huit, le geste tenu ; le rendre | −70 dB, ou ce que l'effet y met de lui-même | −91 dB au pire pour ceux qui n'y mettent rien ; le Gel, les Grains, la Distorsion et les Bits : 2 dB au plus au-dessus d'eux-mêmes |
| Trois gestes qui se croisent, dont une seule piste en commun | −70 dB | −98 dB |
| Dans le moteur entier : de tout à une piste, à deux, à rien, et retour ; la piste visée se coupe, une autre s'écoute seule | −70 dB | −92 dB au pire |
| Un doigt en cercle, soixante fois par seconde ; jeté d'un bout à l'autre d'un axe, dix fois par seconde | −70 dB | −78 et −86 dB au pire. Le temps de l'Écho jeté avec 96 % de retour monte plus haut : ses répétitions se relisent jusqu'à quatre fois plus vite, à chaque passage. C'est la bande, pas un claquement |

Éveillés, en part d'un cœur : Réverbe 1,1 %, Gel 0,9, Distorsion 0,8, Bits 0,7, Flanger 0,5, Filtre 0,4, Grains 0,2, Infini et Écho 0,1, Hachoir 0,06 ; les dix à fond, 6,8 %. Sur des pistes visées, autant, et 0,02 % quand on vise sans rien prendre ; les dix à fond, chacun sur trois pistes à lui, 5,4 % (4,8 le même jour, sur tout) : un geste n'est jamais aux deux étages à la fois, le temps d'un fondu près. Le tour où se prend le Gel ou les Grains prend 0,4 ms de plus (4 Mo à vider, le Souvenir à relire), pour 1,33 ms de son.

## Attraper (`filet.*`, S511)

Le message `attraper` rend les une, deux, quatre ou huit dernières mesures entières de ce que joue le morceau, coupées en huit samples qu'un kit rejoue (huit mesures : une par tranche, un motif de 128 pas) ; `attraper_piste` (57260), celles d'une seule piste. Demandé en pleine mesure : celles d'avant. À l'arrêt : les dernières qu'il a jouées, aussi longtemps qu'on veut (une seconde après l'arrêt, plus rien ne s'écrit). La suite, hors du fil du son : `../lien/boucle.*` ; dans l'app, `modele/boucle.ts`.

- **Où il écoute.** La boucle repassera par le général : attrapée à la sortie, elle en prendrait deux fois les effets et l'intensité. Attrapée à l'entrée, elle perdrait les gestes, qui sont après. Le filet a donc deux oreilles : **l'entrée du général tant qu'aucun geste ne sonne ; la sortie des gestes, le volume du général défait, dès qu'il y en a un**, avec un fondu de 5 ms. Un général sans effet, celui d'un morceau neuf : les deux disent le même son.
- **D'une seule piste**, il garde ce qu'elle donne au mélange : après ses effets, son volume et son côté ; coupée, du silence. Ni les retours (la boucle reprend les envois de la piste, `app/…/bras/boucle/capture.svelte.ts`), ni les gestes du live, même ceux qui la visent, ni ce que le général en fait. Une piste n'attend pas les effets du général : chaque croche note de combien elle y est en avance.
- **Où il coupe.** Il note la trame où tombe chaque croche, retards compris, comme le séquenceur compte les siennes (la première trame qui n'est pas avant). Un effet posé en jouant décale le morceau de quelques millisecondes : ce n'est pas un saut, jusqu'à 20 ms.
- **D'où elle vient.** `attrapee_mesure` dit la mesure du morceau où elle commence, celle que compte `position.mesure` : dans la boucle, dans le déroulé, à l'arrêt.
- **Ce qu'il refuse.** Un départ, un saut, un autre tempo commencent une autre série, et une boucle est d'une seule : `trop_tot`, avec les noires qui manquent, comptées depuis la première barre de mesure de la série. Rien n'a joué, ou pas assez avant l'arrêt : `a_l_arret`. Un tempo reçu sous 40 : `trop_lent`.
- **La couture.** Une tranche déborde d'une milliseconde sur la suivante ; elles s'y croisent, et leur somme est l'original. Les huit fûts s'arrêtent l'un l'autre (`fut.groupe`), pour qu'un tempo plus rapide coupe les tranches au lieu de les empiler ; plus lent, il laisse un silence entre elles.
- **Le niveau.** Un mélange dépasse souvent la pleine échelle devant le limiteur (13 dB au-dessus, pour le morceau des maquettes aux sons par défaut). Les seize bits sont pleins, et `fut_echantillon.gain` rend le niveau ; le fader de la piste reste à 0.
- **La mémoire** : neuf tampons (les huit pistes, et tout), réservés au lancement pour neuf mesures à 40 à la noire. Ils font le tour au bout de neuf mesures **au tempo d'aujourd'hui**, et une piste qui n'a jamais sonné n'écrit rien : la machine ne donne que les pages où l'on écrit. `devancer()`, à chaque ronde du moteur, les lui demande une demi-seconde avant que le fil du son n'y arrive ; lui n'y fait que des écritures.
- **Le poids dans le morceau** : la stéréo toujours (un seul canal quand les deux côtés sont pareils, au bit près), à la fréquence de la carte, 48 kHz au plus ; à 32 kHz quand elle pèserait plus de 1,5 Mo pour deux mesures (3 pour quatre, 6 pour huit : elles sonnent comme deux), c'est-à-dire sous 82 à la noire. Huit mesures à 120 pèsent 4,1 Mo en stéréo, la moitié d'un bras au milieu ; un morceau porte 16 Mo. Une tranche de plus de quatre secondes se range en AAC.

| Mesuré (`atelier-essais attraper`, `--banc attraper`) | |
|---|---|
| Rejouée au même tempo (120, 124 et 173,4), sous l'original : loin des coutures | −66 dB (une mesure à 173,4 : −59) |
| Quatre mesures, huit mesures, aux mêmes tempos | −66 dB ; −58 sur les coutures. À 32 kHz, elles seraient à −23 : il y manquerait les aigus |
| **Un seul bras** (deux et huit mesures ; quatre bras, leurs effets, leur volume, leur côté ; un effet au général et un geste tenu), contre ce bras écouté seul | −66 à −73 dB ; −41 au pire sur les coutures, celles du kit |
| Ce que coûte le filet, les huit pistes comprises | 0,009 milliard d'instructions par seconde, 0,05 % d'un cœur ; dans le morceau plein, +0,02 % |
| Ce qu'il prend à la machine, tout et huit bras qui sonnent : à 174, 120, 60 et 40 à la noire | 49, 68, 130 et 192 Mo ; rien au lancement ; 14 Mo à 120 si aucun bras ne sonne |
| Attraper huit mesures, dans le fil des messages | 0,7 ms à 120, 2,7 au pire |
| Sur les coutures, deux millisecondes autour de chacune | −55 dB au pire |
| Où elle se referme : elle y croise ce qui a vraiment suivi avec son début | −11 à −21 dB, une milliseconde ; pas un claquement, l'original n'a pas cet endroit |
| La coupe, contre l'attaque d'un coup sur chaque noire (97,3, 120 et 124) | à une trame |
| Une carte à 44,1, 48 ou 96 kHz, une boucle rendue à la sienne, à 48 ou à 32 kHz, contre deux sinus | −93 dB ; 19 kHz, que 32 kHz ne porte pas, s'en va sans se replier |
| Un geste tenu (le Filtre), rejoué sans lui | −86 dB de l'original |
| Un compresseur au général (4:1) : le filet ; et si l'on prenait la sortie | −37 dB, le même niveau ; −7 dB, 4,7 dB trop bas |
| Le même, et un geste tenu : le filet prend alors la sortie | −12 dB, 2,3 dB trop bas : le seul cas où il en coûte |
| Le limiteur seul, deux fois sur la boucle seule | rien : son niveau est déjà sous le plafond |
| À 60, 82, 124, 180 à la noire, deux mesures | 1,37 Mo (32 kHz), 1,50, 0,99, 0,68 Mo |
| Ce qu'on perdrait en mono ; à 32 kHz | le côté, à −13 dB du milieu ; ce qui est au-dessus de 14,7 kHz, à −22 dB du tout |
| Par la vraie prise | un quart de mégaoctet en 1 ms ; entre deux « niveaux », 34 ms, avec comme sans |

**Pas vérifié : l'écoute**, et le même chemin sur un iPhone.

## Changer un geste

Sa loi est une ligne ou deux de `regler()` (ou les valeurs fixes du constructeur). Puis `atelier-essais live`, et `atelier-essais --ecoute build/ecoute live` pour l'entendre : un WAV par geste dans `build/ecoute/live/`, sur le morceau des maquettes à 145 BPM, avec de vrais sons ; `montee.wav` en enchaîne plusieurs.

**Pas vérifié : l'écoute.** Les doses sont réglées par principe et par mesure.
