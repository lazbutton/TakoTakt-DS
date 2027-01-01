# espace : les effets d'espace

Écho, Réverbe, Grains, Gel, Résonateur, Largeur (S17). Chacun s'inscrit seul sous sa sorte et rend le son traité seul : le mélange, la coupure et la pose sans clic sont à l'emplacement (`../LISEZMOI.md`). **Aucun ne retarde le son d'entrée : tous annoncent un retard de 0.**

Les mesures sont celles du 22 décembre 2026 (MacBook Pro M4, 48 kHz sauf mention), refaites par `make -C mac essais-moteur` et `make -C mac banc`. À écouter : `make -C mac ecoute`, dans `mac/build/ecoute/effets/` (trois « espace - avant », 27 « après »).

## Les fichiers

| Fichier | Ce qu'il fait |
|---|---|
| `lecture.h`, `lecture.cpp` | Lire une ligne à retard entre deux échantillons : les noyaux (`Noyaux`), un tampon qui tourne (`Tampon`), un retard qui glisse comme une bande (`Glisseur`). Tout ce qui bouge ici passe par eux. |
| `doux.h` | Les filtres qui vivent dans une boucle : `CoupeDouce` (un pôle, qui se retire au bout de sa course), `Absorbe` (ce que perd une ligne, aigus compris), `garder` (le garde-fou d'une boucle). |
| `echo.cpp` | L'Écho. |
| `depuis_ds.h` | Les réglages qui refont l'écho de la DS, pour S14. |
| `reverbe.cpp`, `lieux.h` | La Réverbe : le réseau, ses six lieux, la loi de sa durée (`duree_a`). |
| `nuage.h` | Un nuage de grains, commun aux Grains et au Gel. |
| `grains.cpp`, `gel.cpp` | Les Grains, le Gel. |
| `resonateur.cpp` | Le Résonateur. |
| `largeur.cpp` | La Largeur. |
| `queues.h` | La queue de chaque effet d'après ses réglages, pour le mixage (S19). |

Les essais : `mac/moteur/essais/effets/espace/` (`outils_espace.h` : la décroissance d'une queue bande par bande, une cassure sur un réglage donné).

## Ce que tous tiennent

| | Écho | Réverbe | Grains | Gel | Résonateur | Largeur |
|---|---|---|---|---|---|---|
| À 0 % de mélange, et coupé : la sortie moins l'entrée | −400 dB | −400 dB | −400 dB | −400 dB | −400 dB | −400 dB |
| Le retard annoncé, et le vrai | 0 | 0 | 0 | 0 | 0 | 0 |
| La pire cassure qu'ajoute un réglage qui change | −62 dB | −44 dB | −53 dB | −57 dB | −51 dB | −40 dB |
| Dénormaux, dix secondes après une impulsion | 0 | 0 | 0 | 0 | 0 | 0 |
| Le coût, part d'un cœur | 0,07 à 0,19 % | 0,47 à 0,78 % (ressort : 1,7 %) | 0,15 à 1,9 % | 0,03 % ; gelé 0,7 à 1,2 % | 0,08 à 0,11 % | 0,02 à 0,11 % |
| La queue (`queues.h`) | le temps × (1 + les tours pour perdre 100 dB) ; sans fin à 100 % | l'avance + 0,7 s + la durée × 100 / 60 | position + écart + taille ; sans fin gelés | le fondu ; sans fin gelé | la durée × 100 / 60 | le décalage + 0,1 s |

- Les cassures se mesurent par `clics()` de la couleur, sur un sinus grave qui ne s'arrête pas, tous réglages confondus (les choix et les bascules aussi). La note du Résonateur se juge à part (voir plus bas).
- **Le même son quels que soient les lots** (`espace_lots_de_toutes_tailles`, sous −200 dB) et à 44,1, 48 et 96 kHz.
- **Le même rendu deux fois** : le hasard (la dérive de l'Écho, l'ondulation de la Réverbe, les Grains, le Gel) est semé de la graine du moteur, de la sorte et de la tranche. Deux effets de la même sorte sur une même tranche ont donc le même hasard.
- `vider()` remet à zéro des tampons de plusieurs mégaoctets (4 Mo pour l'Écho et les Grains à 48 kHz, 6 pour la Réverbe) : quelques dixièmes de milliseconde, dans le fil du son, au moment où l'effet revient.

## La lecture fine (`lecture.h`)

Un retard qui ne bouge pas tombe sur une trame et se lit tel quel. Un retard qui bouge se lit entre deux trames par un sinus cardinal de 16 points sous une fenêtre de Kaiser (256 phases, en ligne droite entre deux).

| Un sinus lu entre deux trames | Son niveau | Ce qui s'ajoute |
|---|---|---|
| 110 Hz | 0,0000 dB | −98 dB |
| 1 kHz à 10 kHz | ±0,0007 dB | −76 à −80 dB |
| 15 kHz | −0,003 dB | −71 dB |
| 19 kHz | −0,3 dB | −29 dB |

À la phase 0 le noyau vaut exactement 1 en un point : passer de la lecture exacte à la lecture fine ne change pas le son. Lu plus vite que la vitesse 1 (un grain transposé vers le haut, un temps qui raccourcit), le noyau s'élargit (24, 32, 48, 64 points pour 1,5, 2, 3 et 4 fois) : ce qui se replierait à 15 kHz sort à −73 dB, à 18 kHz à −50 dB (la pente du noyau). **Au-dessus de 17 kHz, à 48 kHz, une ligne lue finement perd des aigus** : la queue d'une réverbe sans amorti, ondulation ouverte, y est plus courte que la loi.

## L'Écho

Deux lignes à retard de 4 s, une par côté.

- **Le temps est juste à l'échantillon.** `temps` (en ms) ou `temps_pas` (en doubles croches du morceau, si `synchro`) est ramené à une trame entière : une impulsion revient à la trame dite, puis à deux fois, à trois fois, et chaque répétition est la précédente fois le retour, **au bit près**, à 44,1, 48 et 96 kHz. Jamais moins de 16 trames. Au-delà de 4 s (seize pas sous 60 BPM), le temps est divisé par deux.
- **Deux temps** : le côté droit vaut une part du gauche (`droite`, de ×1/4 à ×2), plus ou moins un `ecart` de 5 %. Six pas et ×1/4 : six contre un et demi. Lui aussi tombe sur une trame, et se divise par deux au-delà de 4 s. Croisé, les deux temps alternent. À « Same » et 0 %, l'écho d'avant, au bit près.
- **Quand le temps change, il glisse comme une bande** : il va vers sa cible en 80 ms, sans lire moins vite que le quart de la vitesse ni plus vite que quatre fois. La hauteur des répétitions monte ou descend, rien ne claque, puis le nouveau temps est exact. Un grand saut prend du temps : de 4 s à rien, 1,3 s ; de rien à 4 s, 5,3 s.
- **Croisé** (par défaut) : l'entrée, les deux côtés ensemble, va à gauche ; la gauche nourrit la droite, la droite la gauche. Sinon chaque côté se nourrit lui-même.
- **Les filtres sont dans la boucle**, un pôle chacun (6 dB par octave) : la répétition de rang k y est passée k fois. Mesuré sur cinq répétitions, de 100 Hz à 8 kHz : à 0,0000 dB de la théorie. À 20 kHz et à 20 Hz ils se retirent, et la boucle redevient exacte.
- **Dérive** : le temps flotte, chaque côté à sa façon (trois sinus lents) : ±3 ms à 100 %, la hauteur s'écarte de 1,7 % au plus (0,5 % en moyenne sur un dixième de seconde), le niveau ne bouge pas.
- **S'efface** : ce qu'on entend de l'écho baisse tant que le son d'entrée est là (de 27,5 dB sous un son à −6 dB, à 100 %), et revient en 0,3 s. La boucle, elle, continue.
- **À 100 % de retour** la boucle tient ce qu'elle a (dix secondes plus tard : +0,0000 dB). Nourrie sans fin, elle s'arrête à un garde-fou (rien jusqu'à +12 dB, plafond à +18) : il crée des harmoniques, mais seulement là.

### Refaire l'écho de la DS (`depuis_ds.h`)

| Réglage | Valeur |
|---|---|
| `echo.synchro`, `echo.temps_pas` | 1, `echo_temps` |
| `echo.croise` | 1 |
| `echo.retour` | `ds_vers_retour(echo_retour)` : `echo_retour × 115 / 127` (division entière), sur 128, en % (50 → 35,2 %) |
| `echo.coupe_haut` | 5 579 Hz (`ECHO_DS_COUPE_HAUT_HZ`) |
| `echo.coupe_bas`, `echo.derive`, `echo.efface` | 20 Hz, 0, 0 |
| `echo.melange` | 100 % (sur le retour Écho) |
| le volume du retour Écho | `ds_vers_niveau_db(echo_niveau)` : `echo_niveau / 128`, en dB |
| l'envoi d'une piste | `ds_vers_niveau_db(P_ECHO × 128 / 127)` |

Mesuré contre le cœur de la console (`essais/effets/espace/echo_ds.cpp` : le « Pluck » de la piste Arpège, envoyé tout entier à l'écho ; l'écho de la console est ce qu'elle rend, moins ce qu'elle rend l'écho à zéro) :

- **à la fréquence de la DS, trame pour trame** : les répétitions tombent aux mêmes trames ; le niveau de chacune est le même à 0,15 dB près ; la différence des deux échos est à −19 dB (gauche) et −18 dB (droite) sous l'écho. Ce reste est celui des deux passe-bas : celui de la DS (`y += (x − y) × 5 / 8`) et le coupe-haut de l'Écho n'ont ni la même pente dans les aigus ni la même phase ;
- **à 48 kHz, calé sur le morceau** : le niveau de chaque répétition à 0,11 dB près ; par bande, sur six répétitions :

| Bande | Par tour | Au sixième tour |
|---|---|---|
| 100 Hz à 2 kHz | +0,00 à +0,02 dB | +0,09 dB |
| 2 à 4 kHz | +0,12 dB | +0,70 dB |
| 4 à 8 kHz | −0,03 à +0,07 dB | +0,41 dB |
| 8 à 12 kHz | −1,3 à −1,0 dB | −6,2 dB |
| 12 à 16 kHz | −3,7 à −3,2 dB | −13 dB |

**Jusqu'à 8 kHz l'écho est celui de la DS ; au-dessus, celui de l'Atelier est plus sombre.** Un coupe-haut plus ouvert (6 à 7 kHz) rapproche le haut et écarte le milieu : 5 579 Hz est la fréquence où les deux filtres perdent 3 dB.

- **Le temps** : la DS compte une double croche en trames entières, arrondie vers le bas, puis multiplie. Son écho est donc en avance sur la grille (0,006 ms par tour à 120 BPM et trois pas, 0,5 ms au pire), celui de l'Atelier tombe dessus. Pour le refaire à la trame : `echo.synchro` 0 et `echo.temps` = `ds_temps_ms(tempo, echo_temps)`.
- La DS garde sa boucle en 16 bits, arrondit vers zéro et s'éteint d'elle-même ; son temps change par un fondu de 31 ms, celui de l'Atelier en glissant.

## La Réverbe

Un réseau de seize lignes à retard, mélangées par une matrice de Hadamard (elle ne change pas l'énergie). **La seule perte est celle qu'on choisit**, sur chaque ligne, en proportion (en dB) de sa longueur : toutes les résonances du réseau s'éteignent alors à la même vitesse à une fréquence donnée. Rien d'autre que des retards dans la boucle. Devant elle : l'avance, les premières réflexions du lieu, ses diffuseurs, qui obéissent à la même loi (sinon, à durée courte, ce sont eux qu'on mesure).

### La loi (`lieux.h`, `duree_a`)

`duree` est le temps de perdre 60 dB dans les graves. Les aigus durent `10^(amorti / 100)` fois moins (1 fois à 0 %, 3,2 à 50 %, 10 à 100 %). Entre les deux, autour du pivot du lieu :

```
durée(f) = durée / (1 + (rapport − 1) × u² / (1 + u²)),   u = tan(π f / F) / tan(π pivot / F)
```

`duree_a(hz, duree_s, amorti, lieu, frequence)` la donne : c'est la courbe que l'écran peut dessiner.

### Les lieux

| Lieu | Lignes (taille à 50 %) | Pivot | Ce qui le distingue |
|---|---|---|---|
| Pièce | 9 à 31 ms | 5 kHz | des premières réflexions fortes et serrées |
| Chambre | 14 à 47 ms | 6 kHz | dense, claire |
| Salle | 27 à 93 ms | 4 kHz | des premières réflexions jusqu'à 80 ms |
| Plaque | 11 à 43 ms | 7 kHz | six diffuseurs, pas de premières réflexions : dense tout de suite |
| Nef | 47 à 151 ms | 2,5 kHz | lente à venir, sombre |
| Ressort | 31 à 49 ms | 3,2 kHz | 80 étages de dispersion (les aigus arrivent après les graves : le sifflement d'un ressort), des lignes presque égales (il bat à ses débuts), rien au-dessus de 4,5 kHz |

- **Taille** : la longueur des lignes, de la moitié (0 %) au double (100 %). Elle ne change pas la durée. Elle glisse (en 150 ms, la hauteur de la queue bouge d'un tiers au plus).
- **Un lieu n'est jamais plus grand que sa durée ne le permet** (`echelle_permise`) : sa plus longue ligne ne perd pas plus de 30 dB par tour, ni plus de 12 dB d'aigus de plus que de graves. Au-delà ce ne serait plus une queue mais quelques échos : le lieu rapetisse de lui-même. À 1,8 s et 50 % d'amorti, la borne est à 167 ms : la Nef la touche au-dessus de 57 % de taille, la Salle à partir de 92 %.
- **Avance** : de 0 à 100 ms, à la trame (jamais moins de 8 trames). Elle glisse.
- **Ondulation** : une ligne sur deux flotte, chacune à sa vitesse (0,3 à 1,1 Hz), de ±0,6 ms à 100 % dans la Salle. Elle ne change pas la durée.
- **Coupe-bas** : sur le son traité, hors de la boucle, 12 dB par octave.
- **Changer de lieu** : le nouveau s'emplit pendant que l'ancien, qui ne reçoit plus rien, s'en va en 0,3 s. Deux réseaux tournent pendant ce temps.
- **Le volume** : il ne dépend pas de la taille (0 % : −5,2 dB ; 100 % : −4,4 dB sous un bruit), et peu de la durée (3 dB quand elle quadruple : 0,45 s −8,9 dB ; 7,2 s −2,5 dB). Les six lieux sont à 0,4 dB les uns des autres (−4,7 à −5,1 dB). Les premières réflexions d'un lieu suivent son niveau : la décroissance ne fait pas de coude là où la queue prend leur relais.

### La durée, bande par bande

La réponse à une impulsion, dans chaque octave ; la décroissance (l'intégrale de Schroeder) lue entre −5 et −35 dB ; comparée à celle que la loi promet à cette bande (toutes les fréquences de la bande ensemble : là où la durée change dans la bande, la fréquence qui dure le plus finit par dominer).

| Mesurée / promise, en s | 125 Hz | 250 | 500 | 1 k | 2 k | 4 k | 8 k | Écart | Palier |
|---|---|---|---|---|---|---|---|---|---|
| Salle, 1,8 s, amorti 50 % | 1,79 / 1,80 | 1,77 / 1,78 | 1,74 / 1,74 | 1,59 / 1,59 | 1,28 / 1,29 | 0,89 / 0,90 | 0,65 / 0,65 | 0,9 % | 1,1 dB |
| Salle, 2,5 s, sans amorti | 2,50 / 2,50 | 2,49 / 2,50 | 2,48 / 2,50 | 2,51 / 2,50 | 2,51 / 2,50 | 2,50 / 2,50 | 2,50 / 2,50 | 0,8 % | 0,8 dB |
| Nef, 4 s, amorti 30 % | 3,96 / 3,99 | 3,99 / 3,96 | 3,86 / 3,84 | 3,52 / 3,50 | 2,92 / 2,90 | 2,33 / 2,34 | 2,08 / 2,08 | 0,7 % | 1,0 dB |
| Plaque, 1,5 s, amorti 20 % | 1,52 / 1,50 | 1,49 / 1,50 | 1,45 / 1,50 | 1,50 / 1,48 | 1,44 / 1,44 | 1,33 / 1,32 | 1,12 / 1,12 | 3,2 % | 1,3 dB |
| Salle, à 44,1 et à 96 kHz | | | | | | | | 0,9 %, 0,8 % | 1,1 dB |
| Taille 0 %, 100 % ; ondulation 100 % | | | | | | | | 1,4 %, 1,5 %, 1,7 % | 1,0 dB |

« Palier » : la plus grande distance, sur ces 30 dB, entre la décroissance mesurée et celle promise.

**Ce qui est tenu, et ce qui ne l'est pas** (`make -C mac banc` : six lieux, neuf réglages chacun) :

- **dans toute bande où la durée promise est d'au moins 0,5 s : à 5 % près** dans les 54 cas (4,9 % au pire, le plus souvent 1 ou 2 %), de 12 s à 0,5 s, avec ou sans amorti ;
- **la visée est manquée sous 0,5 s** : dans une bande où la loi promet moins, la mesure s'en écarte de 5 à 20 %, presque toujours par excès (0,22 s mesurées pour 0,19 promises). La raison : à cette durée, ce qu'on mesure n'est plus une queue mais une poignée de réflexions (les premières, les diffuseurs, un ou deux tours des lignes), qui ne décroissent pas comme une exponentielle. Le lieu rapetisse déjà pour s'en approcher ; faire mieux demanderait des lignes de quelques millisecondes, et ce ne serait plus le lieu.

### La queue

- **Sans palier** : à 1,3 dB au plus de la décroissance promise, sur 30 dB, dans les cas du tableau (2,8 dB au pire des 54, dans les durées les plus courtes).
- **Sans battement** : le niveau de la queue, par tranches de 20 ms, s'écarte de sa décroissance de 0,19 dB (0,23 à 100 % d'ondulation). Un bruit qui s'éteint, sur toute la largeur du son, fait 0,2 dB : c'est le hasard, pas un rythme.

## Les Grains et le Gel (`nuage.h`)

Un tampon de 5 s, et des grains qui en relisent un morceau, finement, sous une fenêtre.

**Les Grains** :

- `densite` grains par seconde, à intervalles exacts (l'écart les dérègle, de moitié au plus) ; chacun dure `taille`. Vingt par seconde, d'un dixième de seconde : ils se relaient, et le son traité est le son d'entrée neuf trames plus tard, à −195 dB près.
- `position` : d'où part un grain, de tout de suite (0 %) à 2 s en arrière. `ecart` : jusqu'à 1 s de plus, au hasard, et chaque grain plus ou moins d'un côté.
- `hauteur`, `sens` : la vitesse de relecture, prise à la naissance du grain. Deux octaves plus haut, un sinus de 9 kHz, qui se replierait à 12 kHz, y sort à −79 dB.
- Le volume reste celui du son, de 2 à 48 grains à la fois : −2,4 à −3,2 dB sous un bruit.
- **Au plus 48 grains à la fois**, moins s'ils sont transposés vers le haut (12 à +24 demi-tons) : au-delà, un grain de plus ne naît pas. Une densité de 200 par seconde ne tient donc qu'avec des grains de moins de 240 ms.
- `geler` : l'écriture s'arrête en 5 ms (le son gardé finit à zéro) et reprend de même. Les grains tournent alors sans fin dans ce qu'ils ont. **Gelés sur un tampon où il y a du son, ils disent à la chaîne qu'ils ne finissent pas** (`silence_s()`, S35) : courts et rares (5 ms, un par seconde), ils peuvent se taire bien plus de huit secondes entre deux grains qui tombent sur du son (17,8 s mesurées dans `grains_geles_ne_s_eteignent_pas`), et la chaîne les croyait éteints. Gelés sur cinq secondes de silence, ou pas gelés, rien de plus : la piste se rendort. Si on monte la hauteur après avoir gelé, rien ne change dans le tampon : le repliement reste tenu par le noyau du grain.

**Le Gel** :

- Tant qu'il n'est pas gelé, **le son traité est le son d'entrée**, au bit près : le mélange ne change rien. Gelé, le son traité est le son tenu seul : à 100 % de mélange il remplace le son d'entrée, à 50 % (par défaut) il s'y ajoute, et le son d'entrée baisse de 6 dB.
- Ce qui est tenu : les derniers instants avant le gel (deux fois la taille, fois la vitesse si la hauteur monte).
- **Diffusion à 0 %** : une boucle de la longueur dite, exacte (le son se répète toutes les 200 ms à −200 dB près), dont le raccord ne s'entend pas : pas de cassure de plus que le son n'en a, rien hors de l'accord tenu au-dessus de −96 dB. Tenu dix secondes : le même niveau, à 0,6 dB de celui du son d'avant.
- **Diffusion à 100 %** : une douzaine de grains pris au hasard dans le son retenu, un peu désaccordés (6 centièmes au plus), un peu de côté. Plus de boucle qu'on reconnaît ; le niveau tient à 1,1 dB près, par demi-secondes. Entre les deux, la boucle et la nappe se mêlent.
- `fondu` : le temps que le son tenu met à arriver, et à partir (jamais moins de 5 ms). Regelé pendant qu'il part, il revient avec le même son.
- `hauteur`, `coupe_haut`, `largeur` : sur le son tenu.
- **Posé déjà gelé** (un projet qu'on rouvre), il n'a rien à tenir : il tient du silence jusqu'à ce qu'on dégèle et regèle.

## Le Résonateur

| Sorte | Ce que c'est | Ses résonances |
|---|---|---|
| Corde | une ligne à retard d'une période, qui se nourrit elle-même | tous les harmoniques |
| Tube | une demi-période, renvoyée à l'envers | les impairs (les pairs à plus de 40 dB dessous) |
| Barre | huit résonances une à une | 1 ; 2,756 ; 5,404 ; 8,933 ; 13,35 ; 18,64 ; 24,81 ; 31,87 |
| Membrane | douze résonances | 1 ; 1,594 ; 2,136 ; 2,296 ; 2,653 ; 2,918 ; 3,156 ; 3,501 ; 3,600 ; 3,652 ; 4,060 ; 4,154 |

- **Il est juste** : la note qu'il sonne est celle réglée à 0,03 centième de demi-ton près, de C0 à C5, pour les quatre corps, à 44,1, 48 et 96 kHz (la ligne se lit finement, et le retard de son filtre est retiré). La corde ne monte pas au-dessus de la fréquence de la carte divisée par 11 (4,4 kHz à 48 kHz), le tube de la moitié.
- **La durée** est le temps que la note met à perdre 60 dB : 1,465 s mesurées pour 1,5 s demandées (la loi, à cet amorti : 1,466). **La même loi que la Réverbe** pour l'amorti, autour de huit fois la note (entre 1,5 et 12 kHz) : le septième harmonique d'un C3 dure 0,911 s (la loi : 0,907).
- **Suivi** : `lot.hauteur` donne la note de la piste. La note réglée est alors celle que donne C3 : jouer G3 monte le corps de sept demi-tons. Sans note à suivre (la batterie, les retours, le général, ou avant la première note), il garde la note réglée.
- **D'une note à l'autre** la corde et le tube glissent comme une bande (une octave plus haut ou plus bas au plus, le temps d'arriver) ; la barre et la membrane vont à la nouvelle note en 8 ms, en gardant ce qui sonnait. Cassure : −51 à −63 dB de G0 à C3. Quatre octaves d'un coup : −39 à −41 dB, −30 pour la membrane quand le son d'entrée tombait sur une de ses résonances (on entend un son qui monte, rien ne claque).
- `ecart` : la gauche plus bas, la droite plus haut, de la moitié chacune (à 0,5 centième près). `brillance` : penche le son traité autour de 1,5 kHz, de 9 dB de part et d'autre aux deux bouts.
- **Son volume**, aux réglages par défaut :

| | Sous un bruit | Sur une note tenue juste sur lui |
|---|---|---|
| Corde | −9,5 dB | +11,2 dB |
| Tube | −11,0 dB | +12,9 dB |
| Barre | −14,0 dB | +24,5 dB |
| Membrane | −12,9 dB | +21,2 dB |

  C'est le propre d'un corps qui résonne : il rend peu d'un son large et beaucoup d'un son juste. **Avec le suivi, la note jouée tombe juste sur lui** : le son traité monte alors bien au-dessus de l'entrée, d'autant plus que la durée est longue. Un garde-fou l'arrête à +18 dB.

## La Largeur

Le son est pris en deux parts : le milieu (la somme des deux côtés) et le côté (leur différence). **Tout se fait sur le côté ; le milieu n'est touché que par le pivot, qui le déplace sans rien lui ôter.**

- **Un son mono reste compatible mono** : écouté en mono, c'est le son d'entrée (fois la sortie). Mesuré sur 40 réglages tirés au hasard (largeur, pivot, graves, décalage) : la différence est à −322 dB. Telle qu'on la pose, la Largeur rend le son d'entrée au bit près.
- `largeur` : le volume du côté, de 0 (mono) à 200 %.
- `decalage` : un côté fabriqué avec le milieu retardé, pour élargir un son mono. À gauche il s'ajoute, à droite il se retranche : en mono il s'annule exactement. À la trame près ; entier à partir de 1 ms ; il glisse d'une demi-trame par trame au plus.
- `phase` : le côté tourne par rapport au milieu (à 0,7° près de 100 Hz à 20 kHz, son niveau à 0,05 dB près) ; à 180°, gauche et droite s'échangent. Le milieu passe alors par la même chaîne de passe-tout que le côté : **son spectre ne bouge pas (0,00000 dB), sa forme d'onde si**. Avec la phase, garder le mélange à 100 % : mêlé au son d'entrée, le milieu se creuserait.
- `graves` Mono : plus de côté sous `sous` (12 dB par octave : −3 dB à la fréquence dite).
- `pivot` : le milieu va vers un côté, l'autre en perd autant. À 100, il est tout à droite, deux fois plus fort : la somme ne change pas.

## Pour S19

- **Les queues** : `queues.h` les donne en secondes d'après les réglages (`queues::echo(temps_s, retour)`, `reverbe(duree_ms, avance_ms)`, `grains(…)`, `gel(…)`, `resonateur(duree_ms)`, `largeur(decalage_ms)`), `SANS_FIN` quand l'effet ne s'arrête pas de lui-même. Les essais les vérifient contre le son (100 dB plus bas au bout du temps dit, pas avant la moitié). Rien ne les branche encore : il y faut une méthode de plus à `Effet`.
- **Les retours** : un Écho ou une Réverbe sur un retour se règle à 100 % de mélange. Aucun ne retarde : rien à compenser.
- Un Écho à 100 % de retour, un Gel ou des Grains gelés ne finissent jamais : l'export doit s'arrêter de lui-même.

## Ce qui reste

- **La durée de la Réverbe sous 0,5 s** dans une bande : 5 à 20 % d'écart (voir plus haut).
- **Les aigus au-dessus de 17 kHz** d'une ligne lue finement (voir « La lecture fine »).
- **Le Ressort** n'a de dispersion que devant le réseau : un vrai ressort disperse à chaque aller-retour. Sa queue est donc plus lisse que celle d'un ressort.
- **Le temps de l'Écho ne saute pas** : il glisse toujours. Un verrou qui change le temps d'un pas à l'autre s'entend comme une bande qu'on accélère.
- Deux réseaux par Réverbe, deux corps par Résonateur (pour changer de lieu ou de sorte sans clic) : de la mémoire, pas du calcul.

## Pas vérifié

**L'écoute.** Tout ce qui précède est mesuré, rien n'a été entendu : le caractère des six lieux (leurs longueurs, leurs diffuseurs, leurs premières réflexions sont réglés par principe), le sifflement du ressort, la dérive de l'Écho, le grain des Grains, la nappe du Gel, le volume du Résonateur sur une vraie piste.
