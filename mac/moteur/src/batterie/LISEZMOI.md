# batterie : les huit fûts

L'instrument de la piste 4 (S13), et de toute autre piste qui est un kit (S116 : `noyau/LISEZMOI.md`, « Un instrument ou un kit »). Rien d'ici ne sait sur quelle piste il joue : un kit y sonne pareil partout. Il s'inscrit au rang `VRAI` et remplace l'exemple de l'ossature (`exemple/futs.cpp`, gardé pour les essais de celle-ci).

Un fût joue l'une de ces trois choses, choisie **à chaque frappe** :

- **un son de la DS tel quel** (`fut.modele` de 0 à 3 et `fut.couches` à 0, la valeur par défaut) : les entiers de `source/coeur/batterie.arm.c`, réglés par `fut.ds_accord`, `ds_declin`, `ds_timbre`, `ds_volume` ;
- **un son en couches** (`fut.couches` à 1, ou un modèle de l'Atelier, 4 à 7) : le corps, la claque, le bruit ;
- **un sample** (`fut_echantillon.actif` à 1, quel que soit le modèle), à la place du corps ; la claque, le bruit et la couleur s'y ajoutent.

La couleur (saturation, écrasement, graves, aigus, volume, pano, envois) est celle des couches. **Un son de la DS tel quel n'en prend que le pano et les envois** (S35) : c'est la console, exactement. Ses couches peuvent ainsi être écrites d'avance, leur saturation, leurs aigus et leur volume compris (`couches_de_la_ds`, ce que fait l'import et ce que pose `modeles.json`), sans le changer ; `fut.couches` à 1, un seul bouton, les fait entendre au même niveau. Pour colorer le son tel quel : `fut.ds_couleur` à 1, et toute la couleur vaut de nouveau pour lui.

## Les fichiers

| Fichier | Quoi |
|---|---|
| `batterie.h`, `batterie.cpp` | l'instrument : les frappes, les groupes, les reprises, les sons de la DS à calculer |
| `coup.h`, `coup.cpp` | un coup : une frappe d'un fût, de son début à sa fin. Tout le son est là |
| `echantillon.h`, `echantillon.cpp` | un sample : ses copies par octave, et sa lecture (S305) |
| `huit.h`, `huit.cpp` | les huit molettes d'un fût : des écarts autour de son son (S302) |
| `grondement.h`, `grondement.cpp` | Rumble : la queue du Kick dans une grande salle (S302) |
| `son_ds.h`, `son_ds.cpp` | les sons de la DS, en entiers, coupés en morceaux : les seize premiers repris ligne à ligne, les autres par la fabrique de la DS |
| `lecture_ds.h`, `lecture_ds.cpp` | les relire à la fréquence de la carte |
| `outils_son.h` | un sinus rapide, un carré et un triangle sans repliement, monter et redescendre d'un canal |
| `modeles.h`, `modeles.cpp` | les 288 modèles ; `couches_de_la_ds` (d'un son de la DS aux couches) ; `rendre_seul` (le son d'un fût, hors du moteur) |
| `ondes.h`, `ondes.cpp` | l'onde d'une frappe, pour l'écran (S303) : `rendre_seul` réduit en colonnes, dans un fil à lui, à basse priorité ; une demande d'une même clé remplace celle qui attend. Les 288 modèles : 300 à 350 ms de calcul en tout, selon ce que fait la machine |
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

## Les huit molettes (S302)

Tune, Tone, Drive, Noise, Snap, Decay, Width, Space : le module `fut_huit`. Des **écarts autour du son**, pas des valeurs. `Huit::mener` change la vue qu'un coup a de ses réglages, après la grille et les verrous, dans `Batterie::frapper`, `Batterie::rendre` et `rendre_seul` ; un coup ne les connaît pas, et fige le résultat quand un autre le remplace. Au repos, elle rend la vue reçue : les mêmes octets. Un son de la DS joué tel quel les ignore, un coup d'avant qui finit en couches les garde.

| Molette | Ce qu'elle mène |
|---|---|
| Tune | `corps.accord` et `bruit.accord` d'autant ; `claque.hauteur` de moitié ; sans corps (éteint, sous 20 % ou au-dessus de 1 200 Hz), `bruit.coupure` à la puissance 0,6 |
| Tone | `bruit.coupure` (1,4 octave à fond), `claque.hauteur` (1,2), `aigus` (12 dB), `graves` (4 dB à l'envers) |
| Drive, Noise, Snap | s'ajoutent à `saturation`, `bruit.niveau`, `claque.niveau`. Une couche éteinte compte pour 0, la monter l'allume ; de même la couleur, sous Drive et Tone |
| Decay | multiplie `corps.declin` et `bruit.declin` ; `claque.duree`, de la racine |
| Width, Space | s'ajoutent à `bruit.stereo`, `couleur.reverbe` |

Chaque résultat reste dans les bornes de son réglage. **La compensation** : ce que les cinq premières font gagner ou perdre de force se rend aux quatre cinquièmes au volume, d'après une énergie estimée (chaque couche, son filtre, l'oreille, la saturation) ; 3 dB de mieux au plus, jamais au-dessus de 100 %. Decay n'est pas compensée.

La même loi est dans `app/src/modele/futs/huit.ts`, pour l'écran : l'une changée, l'autre aussi, puis `FUTS_HUIT=1 npx vitest run essais/unitaires/futs-huit.test.ts` refait les vecteurs que lisent les deux (`contrats/vecteurs/futs/huit.json`).

Mesuré sur les 64 fûts des kits d'usine, chaque molette à ses deux bouts (`atelier-essais --banc futs_huit`) :

| | À fond à gauche (LU) | À fond à droite (LU) | Ce qu'elle ne peut pas |
|---|---|---|---|
| Tune | −5,7 à +2,1 | −2,3 à +1,8 | |
| Tone | −3,9 à +1,4 | −2,8 à +2,6 | assombrir deux toms (Crypte, Néon) déjà sans rien au-dessus du grave |
| Drive | −3,8 à +0,9 | −0,9 à +5,7 | à gauche, 39 fûts qui ne saturent pas |
| Noise | le bruit s'en va | −7,4 à +6,8 | à gauche, 15 fûts sans bruit ; un fût qui n'a que lui se tait |
| Snap | −0,1 à +1,2 | −1,9 à +3,1 | à gauche, 39 fûts sans claque |
| Decay | −15,9 à −1,1 | +2,2 à +9,7 | |
| Width | 0 | 0 | 25 fûts sans bruit, ou dont le bruit ne s'entend pas |

## Un sample (S305)

Le message `fut_echantillon` porte ses octets, un sample par fût. `echantillon_de` le prépare **hors du fil du son** : l'original en 32 bits, puis quatre copies, chacune d'une octave de moins. Il arrive par la file des ordres (`Atelier::echantillon`), la tranche le garde, que sa piste soit un kit ou le devienne. **Une frappe qui sonne finit sur le sien** : l'ancien attend dans `Tranche::partis_`, et repart par la poubelle des projets quand plus aucune ne le lit (`lit_echantillon`) ; au dix-septième en attente, le plus vieux se coupe net. Sans sample, un fût qui l'allume se tait.

`LectureEchantillon` le lit à la fréquence de la carte par un sinus cardinal de 64 coefficients, puis il monte à la fréquence haute avec le reste. À sa hauteur, chaque trame est une des siennes. Plus aigu, le filtre s'élargit par quarts d'octave jusqu'au double, puis la lecture passe à la copie d'en dessous.

- **`debut`, `fin`, `sens`** se prennent à la frappe : les tourner ne touche pas à ce qui sonne. Un début qui n'est pas celui du fichier entre en 1 ms ; une fin qui n'est pas la sienne, ou un fichier qui finit à vif, sort en 2 ms.
- **`niveau`** va au carré ; à 100 %, le sample sort 3,1 dB sous le fichier, comme un corps à fond. **`gain`** (S511), de 0 à 24 dB, s'y ajoute : une boucle attrapée vient d'un mélange qui dépassait la pleine échelle, et le fader d'une piste ne monte que de 6 dB. À 0, le son est celui d'avant, au bit près.
- **Tune** le lit plus vite ou moins vite. **Decay**, sous ×1, l'éteint plus tôt (60 dB à la fin, puis d'autant plus vite) ; au-dessus, elle ne peut rien : il n'a pas de queue à lui rendre. **Noise** et **Snap** ajoutent leur couche, **Width** n'écarte que ce bruit.

Mesuré (`atelier-essais futs_sample`, `--banc futs_sample`, à 48 kHz) : à sa hauteur, il ressort à −130 dB de l'original sous 18 kHz ; monté de deux octaves, sa plus forte raie étrangère est à −179 dB, de sept demi-tons à −127, descendu d'une octave à −176. Huit samples stéréo de quatre secondes coûtent 5,7 % d'un cœur, montés 6,2 ; huit fûts en couches, 7,4 au même moment. En préparer un : 25 ms, hors du fil du son ; une minute (S731), 0,36 s.

## Rumble (S302)

Le module `grondement`, à la piste du kit. Le Kick (`fut(0)`, sa vélocité et son volume compris) entre dans une grande salle, deux passe-bas (105 et 120 Hz pour une coupure de 95) et une saturation, puis s'efface sous chaque kick : il plonge en 4 ms, tient 1,1 pas et revient en 0,75. Au centre, ajouté à la sortie du kit : les effets de la piste le prennent, pas les envois. Tout est sous 300 Hz, la salle se calcule donc une trame sur seize (3 kHz) : seize retards de 31 à 130 ms, 30 Ko. `quantite` règle ce qui entre dans la saturation : à 20 % il est propre, à 80 % il est plein et sale. À 0, il ne se calcule pas et se vide.

Mesuré sur les kicks de Béton et de Forge, à 170 BPM : sa crête est à 5 dB sous celle du kick à 20 %, 4 dB au-dessus à 50 et à 80 % ; il s'efface de 52 dB sous le kick ; ce qui reste au-dessus de 150 Hz est de 15 à 21 dB sous le tout ; 0,05 % d'un cœur (`--banc futs_rumble`).

À écouter : `mac/build/moteur/atelier-essais --ecoute mac/build/ecoute futs_`.

## Les sons de la DS

`CalculDs` refait le calcul du cœur au lieu de l'appeler : celui-ci calcule un son d'un trait (jusqu'à 26 214 trames) et lit la table de sinus que la console remplit. Un son dont un réglage change se recalcule dans le fil du son, 2 048 trames par lot (une dizaine de microsecondes) ; une frappe qui n'attend pas le fait finir tout de suite (0,2 ms au plus). **Un son de la DS corrigé dans `source/coeur/batterie.arm.c` se reporte dans `son_ds.cpp`** : l'essai `batterie_ds_echantillon_pour_echantillon` le réclame.

**Ils sont soixante et un au kick, cinquante et un à la caisse, cinquante-cinq au charley** depuis le 30 décembre 2026 (`modeles_ds`), choisis à l'oreille. Les premiers (six pour le Kick et le Tom, cinq ailleurs, « Tek » et « Zap » compris) ont leur calcul dans `son_ds.cpp` ; les autres sont des recettes de la fabrique de la DS (`source/coeur/fabrique.h`, `fabrique_recettes.h`), que `son_ds.cpp` compile telle quelle : une recette corrigée là-bas l'est ici sans rien faire. Dans `fut.modele`, un rang déjà écrit dans un morceau ne change pas de sens : 0 à 3 sont les quatre premiers de la DS, 4 à 7 ceux de l'Atelier, à partir de 8 ceux de la DS venus après. `est_de_la_ds(modele)` et `modele_de(son)` (`son_ds.h`) disent lequel est à qui, et `modele/futs/ds.ts` la même chose dans l'app : ne jamais comparer à 4. Tous sont ceux de la console, échantillon pour échantillon (3 840 sons tirés au hasard) ; rejoués à la fréquence de la carte, ils s'en tiennent à −119 dB passé les trois premières millisecondes.

Le gain est celui de la console, arrondis compris, son volume général à 100 et celui du kit à 100.

`couches_de_la_ds(fut, modele, son)` donne les réglages des couches qui refont ce son. D'une recette, elles gardent la hauteur, la chute, le plus fort partiel, le bruit et sa bande, le clic, la saturation, le niveau ; pas les autres partiels, ni les bits, ni plus de quatre éclats, ni une coupure nette. Elle rend les deux et règle le volume pour qu'ils aient la même énergie : quelques millisecondes, hors du fil du son. Le même fût (modèle et réglages) donne toujours les mêmes couches : elles sont gardées (S41), un dossier de projets qui partagent un kit ne les calcule qu'une fois.

## Les modèles, et modeles.json

Les noms : `noms_modeles` de `contrats/reglages/batterie.json`. Un fût ouvert et une ride prennent les sons du charley de la DS, un clap et une percussion ceux de la caisse, un tom ceux du kick (`famille_de`). Pour refaire `modeles.json` après un changement :

```sh
MODELES=mac/moteur/src/batterie/modeles.json mac/build/moteur/atelier-essais batterie_modeles_json
```

Un réglage de couche qui n'y est pas revient à sa valeur par défaut, sauf `pano`, `echo` et `reverbe`, qui sont à l'utilisateur.

## Mesuré (`essais/batterie/`, à 48 kHz)

- **Tel quel** : le son du cœur, échantillon pour échantillon (tous les sons, quarante réglages chacun, toutes tailles de morceaux). Dans le moteur, il ne s'écarte de ce son passé par `ds/reechantillonneur.h` que de −116 à −173 dB, passé les trois premières millisecondes ; avant, le filtre n'a pas le même passé.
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
