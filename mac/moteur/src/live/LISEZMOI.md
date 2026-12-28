# live : les effets du live

Douze gestes sur tout ce qui sort (S63), chacun une dose de 0 à 1 (le message `live_dose`, les numéros de `gestes` dans `contrats/adresses.json`, `reg::geste::…`). Quatre se dosent (les faders), huit se tiennent (les pads : 0,5 sans appuyer, la pression mène à 1).

Deux gestes de plus sont au séquenceur (S301), et ne sont pas des effets : `relance` (« Fill » tenu ; sa dose dit lequel des quatre fills, par quarts) et `energie` (la main sur l'énergie de la batterie, de −1 à 1 : le seul geste signé). Ce qu'ils font : `../sequence/LISEZMOI.md`, « Les fûts d'un kit ».

**Rien n'est au projet** : ni enregistré, ni annulé, ni exporté (l'export n'a pas cet étage, `OptionsAtelier::live`). Les doses restent d'un projet au suivant, à l'arrêt comme en jouant, et ce qui tourne ou dure (l'Infini, le Gel) passe de l'un à l'autre. Un moteur neuf les a toutes à zéro. Une page qui plante ne peut plus rendre ce qu'elle tenait : le processus principal, qui la voit mourir, remet les quatorze à zéro et lâche les fûts qui roulaient (`app/src/principal/rechargement.ts`). Le moteur n'y est pour rien : une page neuve lui dit la même chose qu'un autre projet ouvert.

| Fichier | Quoi |
|---|---|
| `jeu.h` | Break, Roulement, Fill et Energy : ce que le séquenceur retient, ce qu'il ajoute |
| `live.*` | l'étage du général : les dix autres. **Ce que fait chaque dose est dans `regler()`** |
| `valeurs.h` | les réglages d'un effet du live, menés par sa seule dose |
| `souvenir.h` | la dernière seconde du son, pour les deux effets qui en ont besoin |
| `filet.*` | les trois dernières mesures de ce qui joue, à attraper (« Attraper ») |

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

Éveillés, en part d'un cœur : Réverbe 1,1 %, Gel 0,9, Distorsion 0,8, Bits 0,7, Flanger 0,5, Filtre 0,4, Grains 0,2, Infini et Écho 0,1, Hachoir 0,06 ; les dix à fond, 6,8 %. Le tour où se prend le Gel ou les Grains prend 0,4 ms de plus (4 Mo à vider, le Souvenir à relire), pour 1,33 ms de son.

## Attraper (`filet.*`, S511)

Le message `attraper` rend les une ou deux dernières mesures entières de ce que joue le morceau, coupées en huit samples qu'un kit rejoue. Demandé en pleine mesure : celles d'avant. À l'arrêt : les dernières qu'il a jouées, aussi longtemps qu'on veut (une seconde après l'arrêt, plus rien ne s'écrit). La suite, hors du fil du son : `../lien/boucle.*` ; dans l'app, `modele/boucle.ts`.

- **Où il écoute.** La boucle repassera par le général : attrapée à la sortie, elle en prendrait deux fois les effets et l'intensité. Attrapée à l'entrée, elle perdrait les gestes, qui sont après. Le filet a donc deux oreilles : **l'entrée du général tant qu'aucun geste ne sonne ; la sortie des gestes, le volume du général défait, dès qu'il y en a un**, avec un fondu de 5 ms. Un général sans effet, celui d'un morceau neuf : les deux disent le même son.
- **Où il coupe.** Il note la trame où tombe chaque croche, retards compris, comme le séquenceur compte les siennes (la première trame qui n'est pas avant). Un effet posé en jouant décale le morceau de quelques millisecondes : ce n'est pas un saut, jusqu'à 20 ms.
- **Ce qu'il refuse.** Un départ, un saut, un autre tempo commencent une autre série, et une boucle est d'une seule : `trop_tot`, avec les noires qui manquent, comptées depuis la première barre de mesure de la série. Rien n'a joué, ou pas assez avant l'arrêt : `a_l_arret`. Un tempo reçu sous 40 : `trop_lent`.
- **La couture.** Une tranche déborde d'une milliseconde sur la suivante ; elles s'y croisent, et leur somme est l'original. Les huit fûts s'arrêtent l'un l'autre (`fut.groupe`), pour qu'un tempo plus rapide coupe les tranches au lieu de les empiler ; plus lent, il laisse un silence entre elles.
- **Le niveau.** Un mélange dépasse souvent la pleine échelle devant le limiteur (13 dB au-dessus, pour le morceau des maquettes aux sons par défaut). Les seize bits sont pleins, et `fut_echantillon.gain` rend le niveau ; le fader de la piste reste à 0.
- **La mémoire** est prise au lancement, pour trois mesures à 40 à la noire (18,5 s) : 7,1 Mo à 48 kHz, 14,2 à 96, sur le Mac comme sur l'iPhone. Le fil du son n'y fait que des écritures.
- **Le poids dans le morceau** : la stéréo toujours (un seul canal quand les deux côtés sont pareils, au bit près), à la fréquence de la carte, 48 kHz au plus ; à 32 kHz quand elle pèserait plus de 1,5 Mo (sous 82 à la noire, deux mesures). Le morceau en porte six à 124, quatre au moins dès 55.

| Mesuré (`atelier-essais attraper`, `--banc attraper`) | |
|---|---|
| Rejouée au même tempo (120, 124 et 173,4), sous l'original : loin des coutures | −66 dB (une mesure à 173,4 : −59) |
| Sur les coutures, deux millisecondes autour de chacune | −55 dB au pire |
| Où elle se referme : elle y croise ce qui a vraiment suivi avec son début | −11 à −21 dB, une milliseconde ; pas un claquement, l'original n'a pas cet endroit |
| La coupe, contre l'attaque d'un coup sur chaque noire (97,3, 120 et 124) | à une trame |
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
