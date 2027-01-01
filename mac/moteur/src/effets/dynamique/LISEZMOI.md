# dynamique : Compresseur, Multi, Porte, Pompe, Limiteur

Écrits par S18 ; Multi, par le fil A de `PLAN-POSTS.md`. Chacun s'inscrit sous sa sorte et rend le son traité seul (voir `../LISEZMOI.md`). Les cœurs du compresseur et du limiteur ne savent rien de la table des réglages : **le mixage les pose sur le général sans les réécrire** (plus bas).

| Fichier | Quoi |
|---|---|
| `niveau.*` | le détecteur : l'enveloppe du son, droite sur un sinus, sans retard ; le coupe-bas de l'écoute ; `Constante`, `de_db`, `vers_db` |
| `volet.h` | l'ouverture de la porte et de la pompe : attaque, tenue, relâche, sans angle |
| `crete.*` | la vraie crête, huit points par trame |
| `compression.*`, `compresseur.cpp` | le cœur du compresseur ; l'effet |
| `multibande.cpp` | l'effet Multi : trois bandes, baissées et remontées |
| `limitation.*`, `limiteur.cpp` | le cœur du limiteur ; l'effet |
| `porte.cpp`, `pompe.cpp` | les deux effets |

Aucun réglage n'a été ajouté au registre.

## Ce que veulent dire les temps

- **Compresseur, relâche du Limiteur** : le temps de faire 63 % du chemin, **en dB**.
- **Porte, Pompe** : tout le chemin. Au bout de la relâche, la porte est fermée, la pompe est remontée.
- **Anticipation du Limiteur** : la baisse commence d'autant avant la crête, et y est entière. Jamais moins d'une milliseconde, même réglée à 0 : un volume qui saute ferait lui-même des crêtes et un clic.

## Le détecteur

La valeur absolue d'un sinus passe par zéro deux fois par période : un compresseur rapide y suit l'onde et déforme les basses. Ici, le son et sa copie décalée d'un quart de période donnent l'enveloppe, droite à 0,01 dB près. Le seuil se lit donc sur la crête d'un sinus. Les deux côtés sont liés : le plus fort commande.

- Quand un son s'arrête net, l'enveloppe met environ 1 ms à le suivre.
- Sur un front net, elle lit un peu trop haut pendant quelques trames, 3 dB au plus au-dessus de la crête des échantillons.
- L'écoute à 20 Hz, son minimum, coupe encore 0,1 dB à 50 Hz.

## Compresseur

La courbe a un genou parabolique, centré sur le seuil. Pas de gain automatique. Sous le seuil et sans gain, il rend le son au bit près.

## Multi, la compression multibande

Trois bandes (graves, milieu, aigus, coupées à SPLIT 1 et SPLIT 2). Chacune est baissée au-dessus d'un seuil et remontée au-dessous d'un autre : ce qui est fort recule, ce qui est faible avance. DEPTH dose le tout, TIME multiplie les durées, UPWARD dose la remontée seule. Sans gain automatique : à Depth 100 un morceau plein perd une dizaine de dB, OUTPUT les rattrape.

| | remontée sous | baissée au-dessus de | taux | attaque | relâche |
|---|---|---|---|---|---|
| graves | −26 dB | −24 dB | 5,7 | 27 ms | 430 ms |
| milieu | −29 dB | −24 dB | 6,5 | 13 ms | 430 ms |
| aigus | −34 dB | −29 dB | 6,5 | 8 ms | 200 ms |

Lus sur un réglage qu'on voit servir : les seuils et les taux des graves et du milieu, les temps du milieu. **Choisis, à juger à l'oreille : les aigus en entier, les temps des graves, les 4 dB d'arrondi à chaque seuil.**

- **Un silence reste un silence** : rien n'est remonté à −60 dB, tout à −48. Jamais plus de 24 dB dans un sens ou dans l'autre (en fait +16 au plus : la remontée s'éteint avant).
- **Ce qui est entendu n'est pas ce qui est coupé.** Les détecteurs entendent des bandes coupées franchement (24 dB par octave, 36 sous le milieu). Le son, lui, passe par deux plateaux en file, autour du gain du milieu : la somme des bandes est l'entrée, exactement, sans retard, et MIX ne creuse rien. Des bandes prises par simple différence (un passe-bas, ce qui reste, le milieu entre les deux) donnent la même somme mais fuient : le milieu baissé de 10 dB entre deux bandes remontées de 8 finissait à +2 dB vers 900 Hz ; il est à −9,5.
- **La phase tourne** autour des coupures quand deux bandes n'ont pas le même gain, comme dans un égaliseur ; à gain égal, rien ne tourne.
- **Les crêtes montent** : entre deux kicks, les graves remontent, et l'attaque du suivant passe avant qu'ils redescendent. À niveau moyen égal, 4 dB de crête en plus à Depth 50 sur un morceau plein, 8 à Depth 100. Un Limiteur derrière les retient.

## Porte

Elle s'ouvre au seuil et ne repart vers la fermeture que sous « seuil moins hystérésis », après la tenue. Fermée, elle laisse passer la « plage » ; à −90 dB, rien. Ouverte, elle rend le son au bit près.

## Pompe

Elle descend de la « quantité » (50 % : −6 dB ; 100 % : le silence) dès que la source passe le seuil, quelle que soit la force du coup. Elle reste en bas tant que la source est au-dessus, puis tient, puis remonte. « Courbe » place la moitié de la remontée au neuvième du temps (−100 %), à la moitié (0), ou aux huit neuvièmes (+100 %).

- La source s'entend 64 trames plus tard, après ses effets et **avant son volume** : un kick coupé la mène encore.
- Une piste jouée par la console DS ne la mène pas : son son n'est pas dans `lot.ecoutes`.

## Limiteur

Gain, arrondi du caractère, vraie crête, baisse voulue, pente, puis le son retardé multiplié par elle.

- **Pourquoi rien ne dépasse** : la pente est une moyenne, sur toute l'anticipation, d'une baisse tenue aussi longtemps. Quand la crête sort, la moyenne ne contient que des baisses au moins égales à la sienne.
- **La marge** : il vise 0,15 dB sous le plafond réglé, davantage quand la relâche est très courte (0,30 dB à 1 ms). Un plafond de −0,3 dB donne donc des crêtes vers −0,45.
- **La relâche** tient d'abord la baisse (un dixième du temps, 10 ms au plus) : le volume ne remonte pas entre deux crêtes d'une basse.
- **Caractère** : la part du dépassement qu'une saturation douce arrondit, avant que le limiteur ne baisse le reste. À 0, aucun harmonique. Calculé à huit fois la fréquence.
- **Vraie crête** coupée, seuls les échantillons tiennent le plafond : l'onde peut monter de 3 dB au-dessus.
- **Mélange** : au-dessous de 100 %, le son d'entrée revient, donc le plafond ne tient plus.
- **Son retard ne dépend pas de l'anticipation réglée** (il ne peut pas changer en jouant) : celui de la plus longue, 10 ms, plus 64 trames, plus l'aller et retour du suréchantillonnage. 699 trames à 44,1 kHz (15,9 ms), 660 à 48 (13,8 ms), 1 072 à 96 (11,2 ms).
- `Surech` ne sert pas à lire la vraie crête : il descend dès 20 kHz et lirait trop bas au-dessus.

## Les poser sur le général (S19)

`Compression` (la colle) et `Limitation` prennent leurs réglages par des adresses, une valeur par trame. Elles viennent de la table (`lot.r[…]`) ou d'une `Constante`. Rien ne s'alloue hors de `preparer()`.

```cpp
colle_.preparer(ctx.frequence);
bout_.preparer(ctx.frequence, 3, false);        // 3 ms d'anticipation au plus, sans caractère : 208 trames de retard à 48 kHz

ReglagesLimitation r;                           // ses sept champs sont à remplir, sauf « caractere » s'il n'est pas demandé
r.plafond = lot.r[p_plafond_];                  // general.plafond
r.anticipation = trois_.v;                      // const Constante trois_{3};
bout_.traiter(r, lot.n, gauche, droite);        // sur place, 16 trames au plus
bout_.retard();                                 // à compter dans celui du général
```

- Le limiteur se pose **après le fader** du général : un volume poussé ensuite dépasserait le plafond.
- `reduction_db()` donne la baisse du moment, pour un afficheur. Les quatre effets la disent aussi (`Effet::reduction_db()`) : elle part à l'app par le message `baisses`. Une Porte fermée ou une Pompe à fond : 90 dB au plus.
- L'essai `limiteur_et_compression_poses_sans_la_table` montre les deux.

## Mesuré (`essais/effets/dynamique/`)

| Promesse | Visée | Mesure |
|---|---|---|
| La courbe du compresseur, de 50 Hz à 15 kHz, cinq réglages | ±0,2 dB | 0,10 dB au plus |
| Attaque et relâche du compresseur, à 44,1, 48 et 96 kHz | 5 % | 2,1 % au plus (à 1 ms : une trame), 0,4 % au-dessus |
| Attaque et relâche de la porte | 5 % | 2,1 % au plus (à 2 ms) |
| Attaque et relâche de la pompe | 5 % | 0,9 % au plus |
| Anticipation et relâche du limiteur | 5 % | 4,2 % au plus (à 1 ms : une trame), 0,6 % au-dessus |
| Le limiteur, en vraie crête, par rapport au plafond | jamais au-dessus | −0,03 dB au pire (bruit blanc, 12 dB de trop) ; −0,11 dB quand on le règle sans cesse |
| Multi, trois bandes au même gain : ce qui reste contre l'entrée, à 44,1, 48 et 96 kHz | −120 dB | rien, au bit près |
| Multi, trois gains éloignés de 24 dB : le gain au milieu de chaque bande | 1 dB | 0,32 dB au plus ; ni bosse ni creux entre deux |
| Multi, la courbe de chaque bande, de −72 à +6 dB | 0,5 dB | 0,43 dB dans les graves, 0,01 ailleurs |
| Multi, attaque et relâche | 5 % | 3,3 % au plus |
| Multi, un grave 39 dB plus fort que le milieu | | il en retient 2,2 dB |
| Distorsion d'une basse : Multi au plus rapide, Depth 100 | sous −60 dB | −97 dB à 40 Hz |
| Distorsion d'une basse : compresseur au plus rapide, 12 dB de baisse | sous −60 dB | −79 dB à 40 Hz, −105 à 60 Hz |
| Distorsion d'une basse : limiteur, 6 dB de trop | sous −80 dB | sous −150 dB |
| Repliement du caractère à 100 %, 6 dB de trop | sous −90 dB | −138 dB |
| À 0 % de mélange ou coupé | sous −120 dB | l'entrée, au bit près |
| Le retard annoncé ; les nombres dénormaux | exact ; aucun | exact ; aucun |

Les temps du limiteur sont tenus tant que la relâche est nettement plus longue que l'anticipation : au-dessous, la pente elle-même prend plus de temps que la relâche demandée.

La vraie crête est jugée par une autre mesure que la sienne : 32 points par trame, une fenêtre deux fois plus longue (`outils_dynamique.*`). Aucun réglage ne casse le son plus que la rampe de 10 ms que fait la table des réglages.

Multi, le 1er janvier 2027, machine très chargée : 0,40 %, quand le Compresseur y prend 0,30 (`--banc multibande_cout`).

Coût, en part d'un cœur, à 48 kHz sur du bruit (machine chargée par d'autres sessions, le 22 décembre 2026) : Compresseur 0,2 %, Porte 0,1 à 0,2 %, Pompe 0,1 à 0,2 %, Limiteur 0,6 à 1 %, et 1,5 à 2 % avec du caractère.

## À écouter

`make -C mac ecoute` écrit un avant et un après de chacun dans `mac/build/ecoute/effets/`. Personne ne les a encore écoutés.
