# oscillateurs : tout ce qui fabrique l'onde d'une voix avant ses filtres

Écrit par S10. Un seul module (`Oscillateur` de `noyau/modules.h`), inscrit au rang `VRAI` : trois oscillateurs et leur unisson, les quatre modes de la DS entre les deux premiers, le sous-oscillateur, le bruit, leur mélange. Il écrit à la fréquence haute, avec deux échantillons hauts de retard (5 µs).

## Les fichiers

| Fichier | Quoi |
|---|---|
| `oscillateurs.cpp` | le module : ses ports, ce qu'il garde d'un lot à l'autre, les modes, le mélange, l'inscription |
| `unite.h` | une unité d'oscillateur (un oscillateur en joue de 1 à 7) : la torsion, l'onde, les « faits » corrigés |
| `corrections.h` | le résidu qui remplace un saut ou une cassure par leur version sans repliement |
| `tables.h`, `tables.cpp` | la banque de tables d'ondes, fabriquée au lancement ; sa lecture |
| `bruit.h` | le bruit : blanc, rose, en bande |
| `sinus.h` | sin(2π·x) par un polynôme, juste à −224 dB |
| `sample.h`, `sample.cpp` | un son du Lab à la place de l'oscillateur 1 : `SonDePiste` (ses zones en flottants, la suite de la boucle derrière elle, une version à rebours), `LectureSample` (une voix qui le lit) |
| `nuage.h`, `nuage.cpp` | le même son lu par grains : `LectureNuage` appelle le moteur de grains de la DS (`source/coeur/grain.c`) |
| `../../../../sons/tables/usine.h` | les recettes des tables d'usine (le seul endroit où une table se décrit) |

Les essais : `mac/moteur/essais/voix/oscillateurs/`. Le module y est mesuré **seul** (`outils_osc.h` : ni filtre, ni enveloppe), sauf `voix_entiere.cpp`, qui passe par l'établi et règle lui-même le filtre et l'enveloppe.

## Comment rien ne se replie

Le filtre de retour ne retire que ce qui dépasse la bande à la fréquence haute (384 kHz à 48 kHz) : ce qu'une onde fabrique à moins de 20 kHz d'un multiple de 384 kHz retombe dans ce qu'on entend.

- **Les ondes classiques** sont calculées telles quelles, puis corrigées. Partout où le chemin d'une unité saute ou casse (le tour de sa phase, le coude d'une torsion, un bord de l'onde, un retour à zéro commandé par la synchro), `unite.h` calcule la valeur et la pente juste avant et juste après, et `corrections.h` ajoute sur quatre échantillons la différence entre le saut lissé (une spline cubique) et le saut brut. Le spectre devient celui de l'onde idéale fois sinc⁴(f / 384 kHz) : 101 dB de moins là où cela se replierait, pour 0,04 dB de moins à 10 kHz et 0,15 dB à 20 kHz.
- Aucune sorte de fait n'a son code à elle : **toute onde prend toute torsion**, et la synchro, la FM (les sauts du modulant sont des sauts de la porteuse) et l'anneau (le produit saute là où l'une des deux ondes saute) passent par les mêmes corrections.
- **Les tables** ont une onde par octave (un « étage »), lue à l'étage dont la plus haute harmonique tombe entre 21,5 et 43 kHz : tout ce qu'on entend, sans une harmonique de trop. Lecture par une spline d'ordre 5 (six points), dont l'atténuation est compensée d'avance en fabriquant la table. La position passe d'un cadre au suivant en fondu, à chaque échantillon.
- **Ce qui reste** : là où la courbure aussi saute (une table ou un sinus coupés en plein vol par une synchro, un miroir), un repliement en 1 / rang³ que rien ne corrige. C'est ce qui borne les tables tordues, plus bas.

## Les mesures (MacBook Pro M4, 22 décembre 2026 ; `make -C mac banc`)

Les notes sont celles du projet : **60 = C3**, comme la DS. C6 = 96 (2 093 Hz), C7 = 108 (4 186 Hz), C0 à C8 = 24 à 120.

| Visée de la fiche | Mesure |
|---|---|
| Repliement d'une scie sur C7 sous −100 dB | **−140,1 dB** (−139,9 à 44,1 kHz, −140,1 à 96 kHz) ; sur C6 : −146,1 |
| Repliement d'une FM sur C6 sous −110 dB | **−172,7 dB** à 8 radians (le plus fort réglage de la DS), **−135,9 dB** à 4π ; modulant en scie : −113,6 ; en carré : −128,9 |
| Repliement d'une synchro dure sous −80 dB | **−115,8 dB** pour la pire de 48 (maître de C4 à C6, esclave en scie, carré, triangle, sinus, quatre écarts) ; scie sur C5, 19 demi-tons au-dessus : −144,7 |
| Hauteur juste à 0,1 cent de C0 à C8 | **0,000002 cent** au pire (cinq ondes ; 44,1, 48 et 96 kHz) |
| Un balayage de table ne clique pas | les huit tables, d'un bout à l'autre en 50 ms puis en 5 ms : **pas plus de cassure que la table tenue** (essai : à 3 dB près ; mesuré : +0,1 dB au plus) ; dans le moteur entier, la position posée d'un coup : pareil |

Le reste, sur C6 :

| Quoi | Repliement |
|---|---|
| carré, triangle, sinus | −150,2, −180,4, −180,4 dB |
| une table (Voyelles) | −139,2 dB sur C6, −126,3 sur C7 |
| anneau de deux scies à la quinte (C5) | −148,8 dB |
| torsions sur scie, carré, triangle, sinus (la pire de 30, 65 et 90 %) | de −114,4 à −166,6 dB |
| torsions sur une table : courbure, pli, synchro, miroir, largeur | −107,9, −163,1, **−95,9**, −101,6, −99,1 dB |

Les harmoniques des ondes classiques suivent leur série de Fourier à 0,01 dB jusqu'à 20 kHz ; la FM suit les fonctions de Bessel à 0,02 dB ; la synchro et chaque torsion suivent l'onde dessinée à 0,02 dB (`ondes.cpp`).

## Le coût d'une voix (une voix tenue sur C3, 48 kHz, le module seul)

| Quoi | Part d'un cœur |
|---|---|
| une scie (le son par défaut) | 0,19 % (0,25 avec ce que coûte le module à vide : 0,06) |
| un carré, un triangle, un sinus | 0,14 à 0,20 % |
| une table | 0,33 % |
| une scie à 7 unités | 1,25 % |
| trois scies à 7 unités (21 scies) | 3,8 % |
| trois tables à 7 unités | 6,9 % |
| Sync, FM, Anneau (deux oscillateurs) | 0,37 à 0,41 % |
| le sous-oscillateur ; le bruit blanc, rose, en bande | 0,20 % ; 0,04, 0,23, 0,11 % |

Dans le moteur entier, une voix de plus d'une scie (avec le filtre et les enveloppes d'exemple) : 0,61 % ; 32 voix : 20,7 % d'un cœur. Les tables : 17 Mo, fabriquées en 88 ms au lancement du moteur.

## Les réglages (`mac/contrats/reglages/osc.json`, `melange.json`)

Par oscillateur (`osc1`, `osc2`, `osc3`) :

- `actif` ; `onde` : Scie, Carré, Tri., Sinus, Bruit (blanc), Table.
- `demi_tons`, `fin` : la hauteur. La grille mène `fin` jusqu'à ±48 demi-tons : c'est la destination « Hauteur ».
- `phase` : **Libre** (chaque note tire ses phases au hasard, semé par la note) ou **Recalée** (toute note commence pareil : la première unité à zéro, les autres étalées, les mêmes pour les trois oscillateurs).
- `torsion` et `quantite` : Courbure (l'onde serrée vers son début, jusqu'à 8 fois), Pli (la valeur passe par un sinus, jusqu'à quatre plis), Synchro (l'onde relue 1 à 8 fois par cycle), Miroir (l'onde rebrousse chemin, à fond elle va et revient), Largeur (la première moitié de l'onde dure de 50 % à 5 % du cycle : la largeur du carré de la DS ; la composante continue est retirée). À 0 %, aucune ne fait rien, au bit près.
- `table`, `position` : la table d'ondes et où on la lit.
- `unisson` (1 à 7), `ecart` (les unités réparties de −écart à +écart), `stereo` (une unité de gauche garde la gauche entière et perd la droite, comme sur la DS).

Le mélange : `melange.osc1`, `osc2`, `osc3` (les niveaux), `sub`, `sub_octave`, `sub_onde`, `bruit`, `bruit_sorte` (Blanc, Rose, Bande, **DS** : le blanc coupé à 16,4 kHz, que prend aussi un oscillateur en onde Bruit), `bruit_frequence`, `mode`, `fm`, **`unisson`** (Oscillateurs, ou Voix : chaque unité sort seule avec son sous-oscillateur et son bruit, voir `voix/LISEZMOI.md`).

**Les modes** lient les oscillateurs 1 et 2 (il faut les deux allumés) ; le troisième, le sous-oscillateur et le bruit s'y ajoutent toujours.

| Mode | `melange.osc1` | `melange.osc2` |
|---|---|---|
| Mix | l'oscillateur 1 | l'oscillateur 2 |
| Sync | le maître (il tourne même muet) | l'esclave, qui repart à chaque tour du maître |
| FM | la porteuse : un sinus quelle que soit l'onde, ou la table si l'onde est Table | le modulant, entendu aussi |
| Anneau | l'oscillateur 1 seul | le produit des deux |

Avec l'unisson, les unités vont par paires : l'unité u de l'un avec l'unité (u modulo n) de l'autre. `melange.fm` : l'indice en ligne droite, 100 % = 4π radians.

## Pour S14 : retrouver les sons de la DS

| DS | Atelier |
|---|---|
| `P_FORME1`, `P_FORME2` (scie, carré, triangle, sinus, bruit) | `osc1.onde`, `osc2.onde` : mêmes rangs, mêmes ondes, mêmes phases (la scie part de −1, le carré de +1, le triangle de +1, le sinus de 0) |
| `P_DEMITONS` (24 = 0), `P_DESACCORD` (50 = 0) | `osc2.demi_tons` = p − 24, `osc2.fin` = p − 50 |
| `P_MIX` | `melange.osc1` = 100·(1 − p/127), `melange.osc2` = 100·p/127 (la DS : m2 = p·128/127 sur 128, m1 = 128 − m2) |
| `P_LARGEUR` | `osc1.torsion` et `osc2.torsion` = Largeur, `quantite` = 100·p/127 (la DS a une largeur pour les deux carrés). Sans carré, laisser Non : la Largeur tord aussi les autres ondes. |
| `P_LFO_LARGEUR` | un fil LFO → `osc.quantite` : la quantité accepte de passer sous 0 (jusqu'à −100 : 95 % du cycle), comme la DS |
| `P_MODE` | `melange.mode`, mêmes rangs. En FM la DS ignore `P_FORME1` : l'Atelier aussi (sinus), sauf Table. |
| `P_FM` | `melange.fm` = 63,66·(p/127)² (la DS : 8 radians à fond, au carré). `P_ENV_MOD` en FM : un fil vers `melange.fm`, qui s'ajoute à l'indice (±8 radians = ±63,66 %), borné de 0 à 100 % comme la DS borne à 4π. |
| `P_SUB` | `melange.sub` = 100·p/127, `sub_onde` = Carré, `sub_octave` = −1 oct. |
| `P_BRUIT` | `melange.bruit` = 100·p/127, `bruit_sorte` = Blanc (même densité que le bruit de la DS dans ce qu'on entend) |
| `P_UNISSON` (0 à 3), `P_ECART`, `P_STEREO` | `osc1.unisson` = `osc2.unisson` = p + 1, `ecart` = 50·p/127 (centièmes), `stereo` = 100·p/127 sur les deux : mêmes écarts, mêmes côtés, mêmes gains (128, 96, 80, 70 sur 128) |
| la phase | `osc1.phase` = Recalée. `osc2.phase` = Libre, sauf en FM : Recalée (le modulant part avec la porteuse) |

**Un son du Lab** (`piste_son`) prend la place de l'oscillateur 1, qui garde sa hauteur, son unisson, son étalement et son niveau ; le mode est alors « Mix ». L'import lui donne `P_DEMITONS` et `P_DESACCORD`, sans l'écart de 2,09 centièmes : la DS relit un sample à sa hauteur exacte. Contre la console (`essais/tels_quels/samples.cpp`, quatre zones, 16 et 32 kHz, stéréo, transposé, unisson, filtre et enveloppes, sans boucle, à l'envers) : 0,03 centième, 0,04 dB, 0,02 dB par harmonique au pire ; l'enveloppe à 0,43 dB près là où le son finit seul. Sur deux vraies prises du Lab, note par note : 0,05 centième et 0,06 dB. Une boucle ne s'entend pas : sous −85 dB, le grain de ses 16 bits. Un écart reste : le sous-oscillateur d'un sample est, sur la DS, 2,09 centièmes trop bas ; ici il est juste. **Ce qu'elle ne sait pas** : un nuage qui puise dans deux samples ; cette piste reste à la console.

**Ce qu'on garde d'un son du Lab** (S712, le module `sample`, `contrats/reglages/sample.json`) : Start et End en centièmes de sa zone ; Loop (As made : la boucle que le Lab lui a donnée, ou une fois ; Once ; Loop ; Bounce, d'un bout à l'autre et retour) ; From, où la boucle revient, jamais avant Start ; Smooth, son croisement, jusqu'à la moitié de la boucle et autant qu'il y a de son avant son retour (après sa fin, à l'envers) ; Direction ; Keys (éteint : chaque note le joue à sa propre hauteur, l'accord, le vibrato et la molette comptant encore). Tout se lit au départ de la note (`Coupe`, `LectureSample::couper`), en trames entières : à sa hauteur, un son coupé reste lu tel quel. Un bord coupé monte en 1 ms et descend en 2 ms, comme un fût. Le retour d'une boucle croisée se cherche à 8 ms près, là où les 20 ms qui le précèdent ressemblent le plus à celles qui précèdent la fin (`accorder`), et le croisement garde le niveau entre deux bouts semblables comme entre deux étrangers ; sans croisement, le saut s'efface en un raccord, plus court que la moitié d'un tour. Les voix d'un unisson reprennent ce que la première a cherché (`commencer_comme`). **Au repos, rien ne change** : le chemin d'avant, au bit près (la démo et `contrats/vecteurs/import/samples.sds` rendent les mêmes octets par `--rendre`, avant et après). Essais : `osc_sample_coupe_*` (`essais/voix/oscillateurs/sample.cpp`) : les attaques là où on les attend, à l'endroit, à l'envers, en boucle, en aller-retour ; aucun saut plus grand que 1,6 fois la plus forte pente du son entier, la boucle croisée à 1 dB près ; des coupes et des vitesses tirées au hasard, sans une lecture hors du son ni un nombre fou ; la boucle du Lab gardée sans couture, sous −85 dB. Rien de cela n'a été écouté.

**Un nuage** (S751, le module `nuage`, `contrats/reglages/nuage.json`) : `nuage.lecture`, lu au départ de la note, dit d'un trait, par grains ou en table d'ondes ; tout le reste se tourne en jouant. Les grains sont ceux de la DS : `grain_bloc` (`source/coeur/grain.c`), appelé à 32 728,5 Hz par blocs de 32, un nuage par voix d'unisson (quatre au plus), puis monté à la fréquence haute par le filtre des samples. Place, taille et vitesse glissent entre les crans d'un octet. La fenêtre est celle de Start et End, à la trame près ; Direction retourne le nuage entier. 64 grains à la fois par note, partagés entre les voix d'unisson (la console en tient 200 pour la piste) : à Layers 12 et de longs grains, il y en a moins que sur la DS, au même niveau. Contre la console (`essais/tels_quels/nuages.cpp`) : sans hasard, note à note, 0,02 centième et 0,02 dB ; les cinq nuages tout faits, dispersés, à 0,43 dB près au total et 2,5 dB par tiers d'octave, sur douze notes. Un sinus étiré garde sa hauteur à 5 centièmes près au pire (une octave plus bas), là comme sur la DS : ses grains se calent à une trame. **Un nuage que les notes se partagent** (`G_NUAGE`) devient un nuage par note.

**Une table d'ondes tirée d'un son** (S751) : un fichier qui a un morceau « TABL » a sa `Banque` à lui (`Banque::d_un_son`, `tables.h`), 64 cadres au plus, un étage par octave comme celles d'usine : rien ne se replie. L'oscillateur 1 redevient alors une onde, son cadre est `nuage.place`. Contre la console : 0,15 centième (la DS relit à sa racine, écrite au centième), 0,02 dB, 0,75 dB par harmonique au pire dans l'aigu, où elle adoucit.

Ce qui diffère, à savoir avant de comparer :
- La DS désaccorde la **voix entière** (un filtre par voix d'unisson) et a un **sous-oscillateur et un bruit par voix** : c'est `melange.unisson` « Voix » (S35), que l'import pose. En « Oscillateurs » (par défaut), l'Atelier désaccorde chaque oscillateur devant un seul sous-oscillateur, un seul bruit et un seul filtre.
- Le bruit de la DS s'arrête à 16,4 kHz : `melange.bruit_sorte` « DS ». Le Blanc va jusqu'à 192 kHz, et entre 10,7 dB plus fort dans une saturation.
- En Sync, les voix d'unisson 2 à 4 de la DS partent de phases au hasard ; en Recalée les nôtres partent toujours pareil.
- Le haut du spectre : la DS a son propre creux (polyBLEP à 32,7 kHz) ; l'Atelier perd 0,04 dB à 10 kHz.
- La composante continue : retirée pour la Largeur seulement, comme la DS. La synchro en garde une, sur la DS aussi.

## À savoir pour toucher à ce dossier

- **Ajouter une table** : sa recette à la fin de `TABLES` (`mac/sons/tables/usine.h`), son nom à la fin des choix de `osc.table`, puis `make -C mac figer`. Un essai compare les deux listes.
- **Ajouter une torsion** : un choix de plus à `osc.torsion`, puis ses cas dans `deformer`, `inverser`, `pente`, `elargit`, `fin_morceau` et `morceaux` (`unite.h`), sa quantité dans `planifier` (`oscillateurs.cpp`), sa ligne dans `ATELIER_LIGNE`. Les corrections viennent seules.
- **Ajouter une onde** : sa valeur dans `jouer` et dans `onde_au_bord`, ses bords dans `bords`.
- Les réglages à choix (onde, torsion, table, unisson, mode) sont lus une fois par lot et sautent : pas de fondu d'une onde à l'autre.
- **En voix entières** (`entieres_`), les unités écrivent dans `b.voix[u modulo voix]` au lieu de la somme, sans gain d'unisson ni côté (`sortie_g`, `cote_de`) ; `placer_les_voix` donne les gains d'après. Le tirage des bruits de plus vient après tous les autres : un son qui n'en a pas garde le sien.
- Un lot de 16 trames ou de 5 rend le même son à l'arrondi près (−350 dB), pas au bit près : une correction qui déborde sur le lot suivant s'y ajoute avant les autres unités.
- La torsion sur une table choisit l'étage d'après la vitesse de lecture : une Courbure forte rend la fin du cycle plus sourde. La Largeur lit un étage par moitié.
- La composante continue des torsions autres que la Largeur n'est pas retirée.
- Le son n'a jamais été écouté : `make -C mac ecoute` écrit 24 fichiers dans `mac/build/ecoute/oscillateurs/`.
