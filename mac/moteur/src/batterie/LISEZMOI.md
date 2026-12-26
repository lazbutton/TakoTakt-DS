# batterie : les huit fûts

L'instrument de la piste 4 (S13), et de toute autre piste qui est un kit (S116 : `noyau/LISEZMOI.md`, « Un instrument ou un kit »). Rien d'ici ne sait sur quelle piste il joue : un kit y sonne pareil partout. Il s'inscrit au rang `VRAI` et remplace l'exemple de l'ossature (`exemple/futs.cpp`, gardé pour les essais de celle-ci).

Un fût joue l'une de ces deux choses, choisie **à chaque frappe** :

- **un son de la DS tel quel** (`fut.modele` de 0 à 3 et `fut.couches` à 0, la valeur par défaut) : les entiers de `source/coeur/batterie.arm.c`, réglés par `fut.ds_accord`, `ds_declin`, `ds_timbre`, `ds_volume` ;
- **un son en couches** (`fut.couches` à 1, ou un modèle de l'Atelier, 4 à 7) : le corps, la claque, le bruit.

La couleur (saturation, écrasement, graves, aigus, volume, pano, envois) est celle des couches. **Un son de la DS tel quel n'en prend que le pano et les envois** (S35) : c'est la console, exactement. Ses couches peuvent ainsi être écrites d'avance, leur saturation, leurs aigus et leur volume compris (`couches_de_la_ds`, ce que fait l'import et ce que pose `modeles.json`), sans le changer ; `fut.couches` à 1, un seul bouton, les fait entendre au même niveau. Pour colorer le son tel quel : `fut.ds_couleur` à 1, et toute la couleur vaut de nouveau pour lui.

## Les fichiers

| Fichier | Quoi |
|---|---|
| `batterie.h`, `batterie.cpp` | l'instrument : les frappes, les groupes, les reprises, les sons de la DS à calculer |
| `coup.h`, `coup.cpp` | un coup : une frappe d'un fût, de son début à sa fin. Tout le son est là |
| `son_ds.h`, `son_ds.cpp` | les douze sons de la DS, repris ligne à ligne, en entiers, et coupés en morceaux |
| `lecture_ds.h`, `lecture_ds.cpp` | les relire à la fréquence de la carte |
| `outils_son.h` | un sinus rapide, un carré et un triangle sans repliement, monter et redescendre d'un canal |
| `modeles.h`, `modeles.cpp` | les 64 modèles ; `couches_de_la_ds` (d'un son de la DS aux couches) ; `rendre_seul` (le son d'un fût, hors du moteur) |
| `ondes.h`, `ondes.cpp` | l'onde d'une frappe, pour l'écran (S303) : `rendre_seul` réduit en colonnes, dans un fil à lui, à basse priorité ; une demande d'une même clé remplace celle qui attend. Les 64 modèles : 300 ms de calcul en tout |
| `modeles.json` | les mêmes modèles, pour l'app. Fabriqué : voir plus bas |

## Le chemin du son

À la fréquence haute : corps + claque + bruit (ou le son de la DS), puis la saturation. À celle de la carte : l'écrasement, les graves et les aigus, le volume, le fondu, le pano, les envois. Retard : celui du retour, 33 trames à 48 kHz, le même pour un son de la DS et pour un son en couches.

Un « pas un nombre » sorti d'un fût (`noyau/garde.h`) : ses quatre coups se coupent, la frappe suivante repart de rien, les autres fûts continuent (`Batterie::repartir`).

Chaque fût a quatre coups. Une frappe en prend un ; celui d'avant s'éteint en 4 ms, avec les réglages qu'il avait (le verrou d'une frappe n'est que pour elle).

## Ce que veut dire chaque réglage

- **Les niveaux et le volume** (`*.niveau`, `fut_couleur.volume`) vont **au carré**, comme sur la DS : 50 % font −12 dB. Un corps à 100 %, le volume à 100 % et la vélocité à 127 culminent à −3,1 dB. Les envois sont droits.
- **Les déclins et la durée de la claque** : le temps pour perdre 60 dB. **La vitesse** de la chute : une constante de temps (il reste 37 % de la chute).
- **La chute** : la hauteur part de `chute` demi-tons au-dessus de l'accord ; c'est l'écart **en hertz** qui s'éteint : `f(t) = accord × (1 + (2^(chute/12) − 1) × e^(−t/vitesse))`.
- **La courbe** plie le temps du déclin : `10^(−3 × (t/déclin)^p)`, avec `p = 2^(1,5 × courbe/100)`. Négative, le son tombe vite puis traîne ; positive, il tient puis tombe.
- **Le second son** (`rapport`, `second`, `second_declin`) : un second partiel. `second` à 0 : le premier seul ; 50 : les deux pareils ; 100 : le second seul. **La FM** : il plie la phase du premier, de moins en moins.
- **La claque** : *Clic*, un sinus qui tombe ; *Bois*, deux modes ; *Métal*, une FM ; *Souffle*, du bruit sous `hauteur`. `durete` : l'attaque (molle, elle monte en un tiers de sa durée) et le mordant. `hasard` : jusqu'à deux demi-tons et 3 dB d'une frappe à l'autre, et un autre bruit. `velocite` : à 0, elle claque aussi fort quelle que soit la frappe.
- **Le bruit** : *Métal* est les six carrés de la TR-808 (`accord` les transpose, `mele` y ajoute du bruit blanc). `reso` : une Q de 0,25 × 2^(réso/12,5). `eclats` départs espacés de `ecart`, puis une traîne au niveau `traine`. `stereo` : à 100, les deux côtés n'ont rien en commun ; ouvert ou non à la frappe. `hasard` : à 0, le même bruit à chaque frappe, comme la DS.
- **La saturation** : un gain de 16 × s² (s de 0 à 1) ; ce qui entre à la crête en ressort à la crête. *Dure* est la courbe de la DS. `fut_couleur.velocite` : ce que la vélocité pousse dedans ; à 0, elle ne change que le volume.
- **L'écrasement** : plus le son faiblit, plus il est remonté (30 dB au plus). La frappe garde son niveau, sa queue gonfle.
- **`actif`** à 0 : la couche se tait ; pour la couleur, la saturation, l'écrasement, les graves et les aigus sont sautés, pas le volume ni le pano ni les envois.
- **`fut.ds_couleur`** : pour un son de la DS tel quel. À 0 (par défaut), ni saturation, ni écrasement, ni graves, ni aigus, ni volume de la couleur (`Coup::pur_`, pris à la frappe). À 1, tous.
- **`groupe`** : une frappe éteint en 10 ms les autres fûts de son groupe. Au même instant, le fût du plus petit rang l'emporte : le charley fermé (2) sur l'ouvert (3).
- **`fut_jeu.muet`** n'est pas lu ici : le séquenceur l'applique (une scène peut rendre un fût que ce réglage dit coupé).

## Les sons de la DS

`CalculDs` refait le calcul du cœur au lieu de l'appeler : celui-ci calcule un son d'un trait (jusqu'à 26 214 trames) et lit la table de sinus que la console remplit. Un son dont un réglage change se recalcule dans le fil du son, 2 048 trames par lot (une dizaine de microsecondes) ; une frappe qui n'attend pas le fait finir tout de suite (0,2 ms au plus). **Un son de la DS corrigé dans `source/coeur/batterie.arm.c` se reporte dans `son_ds.cpp`** : l'essai `batterie_ds_echantillon_pour_echantillon` le réclame.

Le gain est celui de la console, arrondis compris, son volume général à 100 et celui du kit à 100.

`couches_de_la_ds(fut, modele, son)` donne les réglages des couches qui refont ce son. Elle rend les deux et règle le volume pour qu'ils aient la même énergie : quelques millisecondes, hors du fil du son. Le même fût (modèle et réglages) donne toujours les mêmes couches : elles sont gardées (S41), un dossier de projets qui partagent un kit ne les calcule qu'une fois.

## Les modèles, et modeles.json

Les noms : `noms_modeles` de `contrats/reglages/batterie.json`. Un fût ouvert et une ride prennent les sons du charley de la DS, un clap et une percussion ceux de la caisse, un tom ceux du kick (`famille_de`). Pour refaire `modeles.json` après un changement :

```sh
MODELES=mac/moteur/src/batterie/modeles.json mac/build/moteur/atelier-essais batterie_modeles_json
```

Un réglage de couche qui n'y est pas revient à sa valeur par défaut, sauf `pano`, `echo` et `reverbe`, qui sont à l'utilisateur.

## Mesuré (`essais/batterie/`, à 48 kHz)

- **Tel quel** : le son du cœur, échantillon pour échantillon (480 sons, toutes tailles de morceaux). Dans le moteur, il ne s'écarte de ce son passé par `ds/reechantillonneur.h` que de −116 à −173 dB, passé les trois premières millisecondes ; avant, le filtre n'a pas le même passé.
- **En couches**, au pire de cinq réglages et deux vélocités :

| | Hauteur (cents) | Durée (%) | Niveau (dB) | Crête (dB) |
|---|---|---|---|---|
| Kick Rond | 0,00 | 0,06 | 0,13 | 0,14 |
| Kick 808 | 0,00 | 0,02 | 0,13 | 0,13 |
| Kick Sec | 0,11 | −0,25 | 0,13 | 1,34 |
| Kick Dur | 0,00 | 0,56 | 0,13 | 0,80 |
| Caisse Claire | 0,15 | 3,05 | 0,13 | 1,07 |
| Caisse Clap | sans | 2,61 | 0,13 | 1,36 |
| Caisse Rim | 0,00 | 1,13 | 0,13 | −3,33 |
| Caisse Grosse | 0,08 | 0,81 | 0,13 | 0,77 |
| Charley 808 | 0,02 | −2,05 | 0,44 | 3,30 |
| Charley Bruit | sans | −2,65 | 0,44 | 1,24 |
| Charley Shaker | sans | 2,02 | 0,44 | −1,57 |
| Charley Ride | 0,01 | −1,27 | 0,44 | 3,34 |

  Le niveau est l'énergie du son ; ses 0,13 et 0,44 dB sont les arrondis de la vélocité sur la DS. La crête n'est pas tenue : un bruit et un métal qui vont au-delà de 16 kHz n'ont pas la même pour la même énergie. La durée : quand il reste −30 dB de l'énergie.
- **Une frappe répétée** de 3 à 200 ms d'écart : sa plus forte cassure dépasse celle d'une seule frappe de 0,9 dB au plus.
- **Le repliement**, sur une note à 1 319 Hz : triangle −149 dB, carré −100, saturations à fond de −134 à −180.
- **Les cartes** : le même niveau à 0,01 dB près pour un kick, 0,6 pour un bruit, à 44,1, 48 et 96 kHz.
- **Le coût** (`atelier-essais --banc batterie`, MacBook Pro M4 chargé), quatre frappes de chaque fût par seconde : huit fûts de la DS 5,8 % d'un cœur, les mêmes en couches 5,3 %, huit fûts de l'Atelier 9 %, trois 3,5 %. Un corps seul 0,5 %, un bruit stéréo 1,2 %, un métal 0,8 %.

À écouter : `make -C mac ecoute`, puis `mac/build/ecoute/batterie/`.

## Ce qui manque

- **Un fil de modulation frappe par frappe.** `sources()` donne la vélocité, la note et le hasard de la dernière frappe, tous fûts confondus : un fil « vélocité vers l'accord du kick » suit aussi la caisse, et d'un lot en retard (0,3 ms). Pour les mener fût par fût, l'instrument aurait besoin de la valeur d'un réglage avant la grille (`Table::base`), que l'interface ne donne pas.
- **Une sortie par fût** : chacun a ses envois vers l'Écho et la Réverbe, et `fut(f)` donne son son au suiveur et à la pompe (de la batterie seulement ; d'un autre kit, il n'en vient que la crête, `niveaux_futs`) ; mais tous passent ensemble par les effets de la piste.
