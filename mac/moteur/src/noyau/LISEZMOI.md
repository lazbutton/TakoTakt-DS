# noyau : l'ossature du moteur Atelier

Ce que tous les modules du son suivent : le bloc de calcul, les réglages, les interfaces, le suréchantillonnage, la grille des modulations, les tranches, les fils. Écrit par S06. Les modules eux-mêmes sont ailleurs (`voix/`, `effets/`, `batterie/`, `mixage/`) : **pour en écrire un, lis le `LISEZMOI.md` de son dossier**, puis ce fichier pour le détail.

## Le calcul, du plus grand au plus petit

- **Le bloc de la carte** (128, 512… trames) : le moteur le découpe, aucun module ne le voit.
- **Le tour** (`TOUR`, 64 trames) : le pas du moteur. Au début d'un tour, un seul fil lit les ordres, rend les voix éteintes et donne aux pistes leurs événements. Puis les huit pistes se calculent, réparties entre les fils. Puis le fil du son fait les deux retours, le général et le mélange. Le rendu ne dépend ni de la taille du bloc de la carte ni du nombre de fils.
- **Le lot** (`Lot`, 1 à 16 trames) : ce qu'un module calcule d'un coup. Un lot ne contient aucun événement : une note, une frappe, un verrou tombent toujours à son début (`lot.debut`), à l'échantillon.

Deux fréquences : celle de la carte (les réglages, les modulations, les effets : une valeur par trame), et la **fréquence haute** où se calculent les voix : huit fois à 44,1 et 48 kHz, quatre à 88,2 et 96, deux au-delà (`facteur_pour`). À l'export (`Contexte::hors_ligne`), le double : un module qui peut calculer plus fin quand rien ne presse le lit dans `preparer()`. `lot.n` trames, `lot.nh = lot.n × facteur` échantillons hauts. Un téléphone peut choisir moins au lancement (`OptionsAtelier::facteur`, S404) : ce que le son y perd est dans `essais/mesures/LISEZMOI.md`, « La puissance ».

## Les huit pistes (S102)

Onze tranches, dans l'ordre du contrat : cinq pistes (0 à 4 ; la batterie est la 4), les retours (5, 6), le général (7), puis trois instruments de plus (8, 9, 10), posés à la fin pour qu'aucune adresse ne bouge. **« t < PISTES » ne dit donc pas qu'une tranche est une piste** : `est_piste(t)`, `est_instrument(t)`, et `for (const int t : LES_PISTES)` pour les parcourir (`bloc.h`). Un tableau par piste se range par tranche (`TRANCHES` places).

- **Une piste de plus est un instrument comme les quatre premières** : la même table, les mêmes fils, la même chaîne, le même fader. Au bit près avec les modules d'exemple (`pistes_de_plus_sonnent_comme_les_autres`) ; les vrais modules tirent leur hasard de la piste. Le général additionne les pistes, puis les retours : dans l'autre ordre, le dernier chiffre changerait.
- **Les cibles** (`CIBLES`, seize) sont ce qu'on coupe, ce qu'une scène fait jouer, ce qu'écoutent la pompe et le suiveur : les cinq premières pistes, les huit fûts, puis les trois de plus, dans l'ordre de `scene.*`. Un masque (`Meneur::jouent`, `forcent`) a un bit par **cible**, pas par tranche : `jouent >> cible_de_piste(t) & 1`.
- **Elles sont toujours du côté Atelier.** Leur `piste.cote` ne fait rien. Écoutée seule, l'une d'elles fait taire la console, qui ne la connaît pas : c'est la porte de la console qui se ferme (`Atelier::tour`), sauf si une des cinq premières est écoutée seule aussi.
- **Un projet de cinq pistes rend les mêmes octets qu'avant S102**, voix volées comprises. Pour le vérifier contre un moteur d'avant : « Comparer à un moteur d'avant », `essais/LISEZMOI.md`.

## Les places d'un plugin (S640)

`boutons.h` : les huit réglages `plugin.bouton1` à `plugin.bouton8`, qui tiennent des boutons d'un plugin. Pour la table, la grille et le séquenceur, ce sont des réglages d'effet comme les autres. Deux choses de plus : `Atelier::tenir` dit d'un seul ordre ce que tiennent les huit et ce que valent leurs réglages, et `Table::lisser` fait sauter, sans glisser, celui d'un bouton à crans. Tout le reste : `../plugins/LISEZMOI.md`, « Ses boutons ».

## Un instrument ou un kit (S116)

Toute piste peut être un kit : la batterie (la 4) l'est toujours, une autre quand `piste.sorte` le dit. **« La tranche 4 » ne dit donc plus « un kit »** : `Tranche::est_un_kit()` dans le moteur, `Morceau::est_un_kit(t)` au séquenceur ; `est_instrument(t)` dit seulement qu'une piste peut être un instrument. Ce qu'un kit porte, et ce que nomme un fût sans dire sa piste : `contrats/PROJET.md`, « Un kit ».

- **Un kit de plus sonne au bit près comme la batterie** à qui l'on dit la même chose, sur chacune des sept pistes, à 44,1, 48 et 96 kHz (`kits_sur_toute_piste_comme_la_batterie`) : la même table, les mêmes fils (vélocité, note, hasard de la dernière frappe, macros, molettes ; pas de LFO), la même chaîne, les envois propres de ses fûts.
- **Il se construit dans le fil des ordres** (`Atelier::changer_de_sorte`), tout entier : 32 coups, les tampons des sons de la DS, la ligne où attendent ses envois ; deux mégaoctets. Un projet sans kit de plus n'en paie rien. Il revient par la poubelle quand il ne sert plus. Autant de kits que de pistes : il n'y a pas de borne à eux, le coût d'un kit plein est celui d'une piste d'instrument pleine, ou moins.
- **Il ne prend aucune des 32 voix**, et n'ouvre pas la règle des parts (« Les voix ») : les instruments d'à côté sonnent au bit près comme s'il ne jouait pas (`kits_laissent_les_trente_deux_voix`).
- **Il est toujours à l'Atelier** (`Atelier::a_la_console`), quoi que dise son `piste.cote` : la console DS n'a qu'une batterie.
- **La pompe et le suiveur** : leurs choix Kick à Ride sont ceux de la batterie, et de personne d'autre (`Ecoutes::futs`). Un kit de plus s'écoute en entier, par le choix de sa piste. Leur donner ses fûts un à un ferait cinquante-six choix de plus ; un choix ne change jamais de sens, « Kick » ne peut pas devenir « le kick qui est là ».

**Changer de sorte en jouant.** Tous les réglages de la piste changent alors avec elle, au même tour : ce qui sonnait encore les lirait en s'éteignant. `Tranche::rendre_la_fin` rend donc la fin **tout de suite**, telle quelle : cinq millisecondes de son dans un tour, éteintes en S, jouées ensuite par-dessus ce qui remplace. Puis l'instrument rend ses voix (`Instrument::taire`), ou le kit s'en va. Aucune note ne reste, rien n'attend dans un filtre. Mesuré sur un son grave tenu, la piste changée à seize endroits de l'onde avec tous ses réglages (`atelier-essais --banc kits_changer`) :

| | La plus forte cassure, sous la crête | Au-dessus de 3,5 kHz |
|---|---|---|
| un instrument devient un kit, 48 kHz | −69,9 dB (le sinus seul : −74) | −115 dB |
| un kit redevient un instrument, 48 kHz | −69,2 dB | −106 dB |
| de même, à 96 kHz | −82,2 et −82,5 dB | −124 et −121 dB |

Ce tour-là prend plus de temps, une fois : 57 % de sa durée pour la piste la plus lourde (29 % d'ordinaire), 29 % pour un kit plein (16 %). Une note que le séquenceur a décidée avant que la piste ne devienne un kit ne lui est pas donnée : elle y ferait sonner le fût qui porte son numéro.

## Les fichiers

| Fichier | Quoi |
|---|---|
| `bloc.h` | les tailles, `Contexte` (fréquences, tempo, position, graine), `Lot`, `DebutNote`, `Ecoutes` |
| `modules.h` | **les interfaces, figées** : `Oscillateur`, `Filtre`, `SourceModulation`, `Effet`, `Instrument` ; la fabrique où un module s'inscrit |
| `ports.h` | la place de chaque réglage du registre dans la table d'une tranche |
| `table.h` | la table des réglages d'une tranche : une valeur par trame, lissée (10 ms) ; les verrous |
| `grille.h` | les fils de modulation rangés par réglage visé (`PlanGrille`), et `mener()` qui les applique à chaque trame |
| `surech.h` | monter et descendre : `Descente` (le retour des voix), `Surech` (pour un effet qui sature) |
| `outils.h` | `SansDenormaux`, `Hasard` (semé), `Empreinte`, `File` (entre deux fils, sans attente), `tops_horloge` |
| `tranche.h` | une tranche : sa table, son instrument, sa chaîne d'effets, son fader, ses fils ; le découpage en lots |
| `garde.h` | le garde-fou : ce qui n'est pas du son ne sort pas |
| `equipe.h` | les fils de piste, dans le groupe de travail audio de la carte (`os_workgroup`) |
| `atelier.h` | le moteur : les ordres, les tours, les 32 voix, le projet échangé, les relevés |
| `evenement.h` | ce que le séquenceur fait jouer (le contrat avec `sequence/`) |

## Les règles de tout module

1. **`preparer()` et le constructeur hors du fil du son** : c'est là qu'on alloue, qu'on calcule ses tables, qu'on demande ses ports. `preparer()` peut revenir (la carte change de fréquence) : il remet tout à neuf.
2. **Tout le reste porte `[[clang::nonblocking]]`** : ni allocation, ni verrou, ni appel système, ni journal, ni `std::function`, ni `std::vector::push_back`. Le compilateur le refuse (`-Wfunction-effects`, en erreur), RealtimeSanitizer le vérifie en tournant.
3. **Aucun état hors de soi** : ni variable globale, ni `static` qui change. Il y a un module par voix ou par emplacement, et deux pistes se calculent en même temps.
4. **Tout en `double`.** Les réglages arrivent dans leur unité, déjà lissés et menés par la grille : `lot.r[port][i]` pour la trame `i`. Un module ne les lisse pas une seconde fois ; il mène en ligne droite, d'une trame à la suivante, ce qui doit bouger à la fréquence haute (voir `voix/exemple/sinus.cpp`).
5. **Le hasard est semé** : un `Hasard` semé par `DebutNote::graine` (propre à chaque note) ou `Contexte::graine`. Jamais `rand()`, jamais l'horloge. Un même projet rend le même fichier.
6. **Les dénormaux** sont coupés pour tous par le moteur (`SansDenormaux`) : un module n'a rien à faire, sauf à ne pas compter dessus pour s'arrêter (une queue qui descend « jusqu'à zéro » doit avoir un seuil).
7. **Une piste ne lit jamais le son qu'une autre calcule dans le même tour.** Pour suivre une autre piste ou un fût (le suiveur, la pompe) : `lot.ecoutes->de(cible, côté)[lot.debut + i]`, le son d'il y a exactement 64 trames (la cible est le choix de `pompe.source` et de `suiveur.source`). C'est ce qui donne le même rendu en un fil et en cinq.

## Les réglages : du registre au module

Un réglage du registre (`reg::id::filtre1_coupure`) a un **port** : sa place dans la table de sa tranche.

```cpp
// Dans le constructeur (jamais dans le fil du son : ces fonctions comptent dans le registre) :
p_coupure_ = ports::piste(reg::id::filtre1_coupure);     // un réglage de rang 0 : l'instrument, la piste, la tranche
// Dans rendre() :
const double* coupure = lot.r[p_coupure_];               // lot.n valeurs, en Hz
```

- Un **effet** lit `lot.r[n]`, où `n = ports::effet(reg::id::saturation_gain)` est le rang du réglage dans son module ; `lot.r[ports::ACTIF]` est `emplacement.actif`.
- Un **fût** lit `lot.r[ports::futs(f) + ports::fut(reg::id::fut_corps_accord)]`.
- Une **macro** : `lot.r[ports::macro(rang)]`, de 0 à 100.
- Ce qui n'a pas de port (un pas, un accord, le tempo) n'est pas au son : le tempo est dans `lot.ctx->tempo`, la position dans `lot.ctx->noires` (si `lot.ctx->lecture`).

La valeur glisse en 10 ms si le registre dit `se_lisse` (tout réglage continu) ; un choix, un entier, une bascule sautent. Un verrou du séquenceur (`Sorte::Reglage`) saute à sa valeur et rend celle du projet (`Sorte::ReglageRendu`) : la note qui part avec lui doit l'avoir dès son premier échantillon. **Sauf sur un réglage continu d'un effet** (S35, `table.cpp`) : l'effet traite un son qui dure, et le multiplier d'un coup par une autre valeur claque ; le verrou y va en 4 ms, et en revient de même (mesuré : 43 des 179 réglages continus d'effets claquaient, le mélange de tous en tête ; plus aucun de ceux qui multiplient le son, `effets_un_verrou_ne_claque_pas`). Le fader s'en garde lui-même, en 2 ms.

## Les modulations

Les sources écrivent une valeur par trame sur un bus (`lot.bus[numéro][i]`, les numéros de `reg::source`). La grille (`grille.h`) part de la valeur du réglage dans la table et y ajoute ce que donnent ses fils :
- un réglage à `etendue_mod` (une hauteur) : 100 % valent cette étendue, dans son unité ;
- un réglage à courbe exponentielle (une fréquence) : 100 % valent toute sa course, en octaves ;
- les autres : 100 % valent toute la course, sur la jauge.

Un réglage mené reste dans sa course, sauf la coupure d'un filtre (`Cible::plancher`, `plafond`) : elle en sort, et c'est le filtre qui la borne, après son enveloppe (S35).

Un réglage de l'instrument (portée `son`) est mené **voix par voix** (`modulation::mener_voix`) ; les autres (un effet, la tranche, un fût) une fois par piste (`modulation::mener`, dans `Tranche::rendre`), avec les sources de la piste et celles de la dernière voix jouée. Un module n'y voit rien : il lit `lot.r`, mené ou non. Ce qu'un fil fait de sa source (la quantité, le sens, la courbe, le « via », les bornes, le décalage, le lissage) est dans `voix/modulation/` ; `mener()` de `grille.cpp` ne sert plus qu'à ses essais. Quand une autre voix mène la piste, ou plus aucune, les fils de la piste rattrapent le saut de leurs sources ; et pour qu'un LFO mène encore un effet entre deux notes, la piste a les siens (`Tranche::lfos_`, calculés seulement si un fil s'en sert et qu'aucune voix ne les donne).

**Quand le plan change** (S49). Le plan range ses cibles par port ; un fil de plus au milieu, et toutes les suivantes glissent d'un rang. La batterie et le LFO d'une voix lisent leurs réglages menés **avant** que la grille ne les refasse (leurs frappes et leurs LFO sont aussi ses sources) : ce sont ceux du lot d'avant. `modulation::Menes` les garde donc par réglage, et `ranger()` les remet à leur place au premier lot du nouveau plan ; un réglage qui n'était pas mené part de sa valeur sans la grille. Avant, un fût lisait pendant un lot le réglage d'un autre (3 400 pour un hasard de 100 % au plus) : un « pas un nombre » une fois sur trente au chargement d'un kit sur une machine chargée, et bien plus souvent une bouffée que seul le limiteur du général arrêtait (de 61 à 139 dB au pire selon le kit, 262 fois sur 678 quand une frappe tombait au moment du changement ; plus aucune). De même, un fil vers un effet ne mène que lui (`Tranche::suivre_la_grille`) : l'ordre qui pose un effet et celui du plan qui en tient compte peuvent tomber dans deux tours.

Un LFO dessiné à la main : `lot.dessins[lfo]` (un `Dessin`, ou nul).

Les sources toujours calculées dans une voix : `env_ampli` et `env_filtre`. Les autres ne le sont que si un fil s'en sert. Sans module inscrit, la voix fait elle-même `velocite`, `note` et `hasard`, la tranche `molette`, `toucher` et les huit macros ; une source que rien ne fait vaut zéro.

## Le suréchantillonnage

`surech.h` : une cascade de filtres (sinus cardinal sous fenêtre de Kaiser, phase linéaire). Mesuré par `essais/noyau/surech.cpp`, à 44,1, 48, 88,2 et 96 kHz : **plat à ±0,00001 dB jusqu'à 20 kHz, repliement et images sous −124 dB, à toute hauteur**. Entre 20 kHz et la moitié de la fréquence de la carte, il descend. Son retard est entier : 58 trames à 48 kHz, 97 à 44,1, 23 à 96.

**Rien ne se replie même au-dessus de 20 kHz**, où l'on n'entend rien : un effet qui sature mêlerait ces restes à ce qu'on entend et ramènerait leurs différences. C'était le cas jusqu'à S19 : −68 dB pour une Saturation sur une scie à C5, −35 pour un Pli, quelle que soit la qualité. `essais/mixage/repliement.cpp` le mesure avec la vraie scie des voix. La batterie garde une cascade plus douce et deux fois moins chère (33 trames à 48 kHz) : ce qu'elle replie là-haut reste sous −79 dB après un Pli.

Il ne retire que ce qui est au-dessus de la fréquence de la carte moins 20 kHz **à la fréquence haute**. Un oscillateur qui fabrique des harmoniques au-delà de la moitié de la fréquence haute (192 kHz à 48) se replie avant lui : à l'oscillateur de s'en garder.

Les voix d'une piste se somment à la fréquence haute et reviennent par une seule `Descente` (0,18 % d'un cœur par piste). Un effet qui crée des harmoniques monte et redescend lui-même avec `Surech` (voir `effets/LISEZMOI.md`).

**Sa queue est le double de son retard** (`queue()` : 117 trames à 48 kHz, pour un retard de 58). Qui garde une `Descente` d'un son au suivant ne l'arrête, quand plus rien n'y entre, qu'après toute sa queue : arrêtée au retard, elle n'en a rendu que la moitié, et la fin attend dans ses filtres pour sortir avec le son d'après. Le synthé le faisait : sous une note au volume 0, il sortait encore la fin de la note d'avant, jusqu'à −150 dB pour un sinus et −78 dB pour un bruit coupé court, selon l'endroit du tour où elle finissait (`surech_la_descente_est_vide_apres_sa_queue`, `synthe_au_repos_il_ne_garde_rien_de_la_note_finie`, `moteur_une_note_au_volume_verrouille_a_zero_ne_sort_rien`). Qui la vide à chaque son (un coup de la batterie) n'a rien à attendre.

**Ce que coûtent ces filtres, et comment ils sont écrits (S41).** Dans un morceau plein d'effets, ils prenaient 23 % du temps du moteur : chaque effet qui sature les traverse deux fois. Leurs sommes de produits se calculent maintenant plusieurs sorties de front (NEON, `surech.cpp`) : quatre pour un étage raide, huit pour un demi-bande. Ce qui pressait n'était pas l'attente entre deux additions mais les lectures en mémoire, deux par produit : quatre sorties voisines lisent leurs coefficients une fois et presque les mêmes échantillons. Mesuré (`atelier-essais --banc surech_cout`, 48 kHz, lots de 16 trames, stéréo) :

| | Avant | Après |
|---|---|---|
| `Surech`, monter et redescendre, 2 fois | 0,36 % d'un cœur | 0,19 % |
| 4 fois (la qualité par défaut d'une Saturation) | 0,59 % | 0,26 % |
| 8 fois | 0,96 % | 0,36 % |
| `Descente`, le retour des voix d'une piste, de 8 fois | 0,40 % | 0,18 % |

**Le son n'en change pas d'un bit**, et c'est une règle pour qui retouche ces boucles : chaque sortie fait les mêmes opérations, dans le même ordre, qu'une sortie calculée seule. Elles sont écrites une à une (`vfmaq_f64`, `std::fma`, `#pragma STDC FP_CONTRACT OFF` là où le produit s'arrondit avant l'addition), sans rien laisser au choix du compilateur. Ce n'était pas le cas : la boucle du demi-bande qui descend, toute simple, était rangée par le compilateur en huitaines dont les produits s'arrondissaient, et le reste non ; c'est cela qui est écrit, pour que le moteur rende ce qu'il rendait. `surech_les_etages_au_bit_pres` compare chaque étage de chaque cascade à un témoin écrit en clair. Les bibliothèques toutes faites (vDSP) ajoutent dans un autre ordre : le dernier chiffre changerait, donc toutes les empreintes.

**Une cascade n'est conçue qu'une fois** pour tout le moteur (`concevoir_cascade` garde celles qu'elle a faites : 5 à 10 ms la première fois, rien ensuite). Jamais dans le fil du son.

## Les fils, et ce qui ne bloque jamais

- **Le fil des ordres** (celui de la prise) appelle `Atelier::regler()`, `poser_effet()`, `poser_fil()`, `jouer()`… Chaque ordre part dans une file ; le fil du son la lit au début du tour. Ce qui s'alloue (un effet, un plan de modulation, un projet entier) l'est dans le fil des ordres ; ce que le fil du son n'emploie plus lui revient par une autre file, et `Atelier::ramasser()` le libère.
- **Un projet entier** (`projet_debut` … `projet_fin`) se construit à côté, parti des valeurs par défaut, sans toucher à ce qui joue ; à la fin il prend la place, le son d'avant s'éteint en 3 ms.
- **Le fil du son** (le rappel de la carte) fait les tours. L'équipe (`equipe.h`) : quatre fils, entrés dans le groupe de travail audio de la carte, prennent les pistes l'une après l'autre ; le fil du son en prend aussi, et n'attend jamais qu'un autre se réveille. Son seul appel au système est le réveil d'un fil (un sémaphore de Mach, qui ne bloque pas).
- **Combien de fils** (S102). Quatre et le fil du son, pour huit pistes comme pour cinq : chacun prend la suivante dès qu'il en a fini une. Calculé d'après le temps de chaque piste d'un morceau plein (`essais/mesures/LISEZMOI.md`, « Huit pistes pleines ») : à cinq fils, 99 tours sur 100 tiennent en 30,7 % de leur durée, à huit pistes comme à cinq, parce que c'est la piste la plus lourde qui fait la longueur du tour. Un fil par piste n'y gagnerait rien, et irait sur les cœurs économes d'une puce qui n'a que quatre cœurs rapides : 52,4 %.
- **Les réveils** (S41). Un fil n'est réveillé que pour une piste qui a du travail (`Tranche::au_repos`), la première restant au fil du son : à l'arrêt et pour une piste seule, aucun réveil ; trois pistes, deux par tour. Avant, quatre réveils à chaque tour, soit 3 000 appels au système par seconde même en silence. Le rendu n'en dépend pas (`equipe_ne_reveille_que_pour_les_pistes_qui_travaillent`).
- **Le groupe de travail** (S41). Un fil qui ne peut pas y entrer (`os_workgroup_join` refuse) calcule quand même, à la priorité du son, mais le système ne sait plus qu'il sert l'échéance de la carte. `Equipe::hors_du_groupe()` le compte, et le moteur le dit à l'app à l'ouverture de la carte (`fils_du_son`, `lien/LISEZMOI.md`). Essayé avec un vrai groupe de travail, sans carte (`equipe_dit_les_fils_hors_du_groupe_de_travail`).
- **Hors ligne** (les essais, le banc, l'export) : `Atelier` sans équipe (`fils = 0`), tout dans le fil qui appelle `rendre()`. La même empreinte, au bit près (`atelier_la_charge_rend_la_meme_empreinte…`).

## Le garde-fou (S49)

Un seul échantillon qui n'est pas un nombre suffit à faire taire tout le moteur : un filtre, un retard, le coupe-continu et le limiteur du général le gardent pour toujours, et le son de la console passe aussi par le général. À l'écran, rien ne le dit : une crête l'ignore, et les niveaux tombent à −200.

- **Où l'on juge** (`garde.h`, `Tranche::rendre`) : chaque lot, trois fois. Ce que rend l'instrument, ou ce qui entre dans un retour et dans le général ; ce qui sort des effets et du fader ; le bout du général. Une somme de valeurs absolues par canal, pas un test par échantillon. Un infini et un nombre démesuré (140 dB de trop) n'y passent pas non plus.
- **Ce qui se passe** : le lot devient du silence, donc rien n'en sort, ni vers le général, ni vers les retours, ni vers les pistes qui écoutent celle-là. Ce qui l'a fait est vidé et rejoue au lot suivant : `Instrument::repartir()` (la note tenue repart de son attaque, le fût en panne perd sa frappe), `Chaine::assainir()` (chaque effet se vide et revient comme on le pose, le son passant sans lui en attendant), `Maitre::assainir()`. Avec eux, ce que la tranche garde d'elle-même : molettes, LFO, fils.
- **Une panne qui dure** : chaque lot est écarté, mais ce qui l'a fait ne se vide que dix fois par seconde (`REPIT_S`). Une Réverbe, un Écho ont 4 à 6 Mo à effacer.
- **Qui l'apprend** : `Atelier::prendre_pannes()`, que le moteur dit à l'app (`son_ecarte`, `lien/LISEZMOI.md`). `Atelier::ecartes()` compte les lots depuis le début.
- **Un module n'a rien à faire**, sauf deux choses. Un effet : que `vider()` vide vraiment tout (`garde_chaque_effet_se_releve` le vérifie pour les vingt-cinq). Une source de piste qui garde quelque chose : `SourceModulation::repartir()`.
- **Il ne remplace pas une correction.** `banc::Etabli` et `Regie` font échouer l'essai s'il a joué.
- **Coût** : 2,4 ns par canal d'un lot (`atelier-essais --banc garde_le_cout`). Le projet de charge rendu hors ligne demande 0,7 % d'instructions de plus (comptées, donc sans le bruit de la machine), soit 0,15 point d'un cœur sur 22,5 ; au banc, en alternance, la différence se perd dans ce que fait la machine. Le son n'en change pas d'un bit.

## Les voix

32 voix à partager entre les pistes d'instrument, sept au plus (`voix/synthe.h`). Quand il n'en reste pas, l'une d'elles s'éteint en 2 ms, puis joue la nouvelle note (qui part donc 2 ms plus tard). **Laquelle** :

- tant que seules les quatre premières pistes jouent : la plus ancienne des relâchées, sinon la plus ancienne, d'où qu'elle vienne. C'est la règle d'avant S102, voix pour voix : un projet de cinq pistes ne doit pas changer d'un bit ;
- dès qu'une des trois de plus tient une voix ou en demande une, **chaque piste a droit à quatre voix que les autres ne lui prennent pas** (`Reserve::PART` ; sept fois quatre font vingt-huit). La plus ancienne des relâchées, parmi les pistes qui en tiennent plus de quatre ; sinon la plus ancienne de la piste qui en tient le plus. Une basse tenue sonne donc toujours à côté d'une piste qui en demande soixante, ce que la règle d'avant ne promet pas (`essais/voix/partage.cpp`).

Les fûts d'un kit n'en prennent pas, sur quelque piste qu'il soit. Une voix se rend d'elle-même quand son enveloppe d'ampli est finie (`SourceModulation::finie`).

Les effets d'une piste reçoivent la note : `lot.hauteur`, la hauteur de la dernière voix (`Instrument::hauteur()`, glissé et molette compris), qui reste quand la voix se tait (la queue d'un effet ne change pas de note). Nul avant la première note, et pour un kit, les retours et le général.

## Les deux côtés

`piste.cote` dit qui joue une piste : la console DS (0) ou le moteur Atelier (1, par défaut). La console mélange elle-même ses pistes ; son son, d'un bloc, entre dans le général de l'Atelier (`Atelier::ajouter`), avec les pistes de l'Atelier, au même instant (`Atelier::aligner`, et « Tout tombe ensemble » de `mixage/LISEZMOI.md`). Passer une piste d'un côté à l'autre ne coupe rien : ses notes en cours sont relâchées et finissent d'elles-mêmes, les suivantes vont à l'autre côté. Les événements du séquenceur pour une piste du côté DS sortent dans `Atelier::vers_la_ds()`, avec les scènes et les arrêts ; `lien/passage.*` les donne à la console.

Muet et écoute seule, des deux côtés pareil, comme sur la DS : dès qu'une piste est écoutée seule, seules celles-là s'entendent, **même coupées**. Une piste coupée qu'une scène rétablit s'entend (`Meneur::jouent`) ; une piste qu'une scène ne joue pas ne lance plus rien, et ce qui y sonne finit. Les retours et le général (S88) : « Couper, écouter seule » de `mixage/LISEZMOI.md`. `Tranche::rendre` reçoit les deux réponses : « entendue » (elle, et ce qu'elle envoie), « directe » (son son seulement).

## Le séquenceur dans le moteur

`Atelier::mener(Meneur*)` : `Meneur::tour(ctx, file)` est appelé au début de chaque tour, dans le fil du son. Il met dans `file` les événements des 64 trames qui viennent (`quand` de 0 à 63, triés) et dit dans `ctx` le tempo, `lecture` et `noires`. Les notes du clavier (`Atelier::jouer`) passent devant, à la trame 0 du tour. Le séquenceur Atelier y est branché par `sequence/conducteur.*`.

- **Deux files d'ordres, un seul ordre des choses** : le moteur a la sienne, le meneur aussi. `voir_les_ordres` est appelé avant que le moteur ne lise la sienne, `faire_les_ordres` après, et pas du tout tant qu'un projet attend de prendre la place, ni tant qu'un ordre du moteur attend (le plan sans un fil qu'on vient de ramener à zéro : 30 ms au plus, le temps qu'il glisse). « Lire », envoyé juste après un projet, ne part donc jamais dans les tranches de l'ancien.
- **Un événement** dit son échantillon (`quand`), et de quoi retrouver l'instant exact (`fraction`, `impulsion`) pour qui compte à une autre fréquence : la console DS.
- **Une note qui glisse** (`glisse`) part liée à celle qui sonne sur sa piste, quel que soit `melange.jeu` : la même voix va à la nouvelle hauteur en `melange.glisse` ms, aucune enveloppe ne repart, sa vélocité ne change pas. En Poly, un accord glisse voix par voix, de la plus ancienne à la dernière ; une note de plus part seule. Rien ne sonne : elle part comme une autre.
- **Carte fermée** : `Atelier::a_l_arret()` fait ce que le fil du son ne fait plus.

## Ce qui reste à faire ici, par d'autres fiches

- Une sortie par fût qui saute les effets de sa piste (S13 l'a décrite : un bus « direct » dans `SortieInstrument`, ajouté après la chaîne et retardé d'autant ; pour les pistes séparées de l'export, un bus par fût).
- Un fil frappe par frappe vers un fût : il faut à l'instrument la valeur d'un réglage avant la grille. Aujourd'hui un fil suit la dernière frappe, tous fûts confondus.
- La sonde « Oscillateurs » : elle demande aux oscillateurs de garder leur son d'avant le mélange.
- La Pompe et le suiveur entendent une piste après ses effets, donc en retard des leurs.
- La pompe n'entend pas une piste jouée par la console DS : `Ecoutes` ne porte que les pistes de l'Atelier.
- Les oscillateurs sont le premier poste d'un vrai morceau (un tiers du temps, S41) : une table d'ondes lit douze nombres par échantillon haut, une scie d'unisson joue chaque unité à huit fois la fréquence. Leur boucle porte la phase d'un échantillon au suivant : elle ne se range pas en parallèle sans changer d'arrondi, donc d'empreinte. À rouvrir le jour où l'on accepte de refaire les sons d'usine.
- Le bruit de la DS filtre à 192 kHz (S35) : un bruit né à 65 kHz ferait moins de calcul, pas le même son au bit près.
- `lfo.stereo` : sans effet, une source ne porte qu'une valeur.
