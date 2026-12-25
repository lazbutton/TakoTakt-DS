# enveloppes : les trois enveloppes d'une voix

`enveloppe.cpp` (S12) : une seule classe pour `env_ampli`, `env_filtre` et `env_mod`. Une source de voix, de 0 à 1, une valeur par trame. `longueur.h` (S202) : la longueur du son, `ampli.longueur`, telle que l'entend une voix.

## Ce qu'elle fait

Délai → attaque → palier → déclin → maintien, puis la relâche quand la note est lâchée.

- **Les durées sont exactes.** Une étape finit entre deux trames, ce qui déborde commence la suivante : une boucle de 33,1 ms ne dérive pas en mille tours.
- **Aucune pente ne dure moins d'un quart de milliseconde**, même réglée à 0 : un volume qui saute claquerait à chaque note.
- **`courbe`** : le déclin et la relâche. 0 : une exponentielle, −60 dB à la durée réglée (la DS, et ce que dessine `composants/courbes.ts`) ; +100 : droits ; −100 : deux fois plus creusés.
- **`courbe_attaque`** : l'attaque. 0 : droite ; au-dessus, bombée (elle monte vite puis se pose) ; au-dessous, creusée (elle part lentement).
- **`boucle`** : tant que la note est tenue, attaque, palier, déclin, puis de nouveau l'attaque, depuis le maintien, dans toute sa durée. Un tour dure donc attaque + palier + déclin, quel que soit le maintien.
- **Une note reprise** (Mono) repart de la valeur en cours, sur la même courbe : il ne lui reste que le chemin à faire, comme sur la DS. Une note liée ne change rien.
- **Un verrou sur le maintien** met 5 ms à y aller.

## La longueur du son (S202)

`ampli.longueur` (« Decay » à l'écran), de ×0,25 à ×4, 1 au milieu de sa course : le seul réglage d'une enveloppe qu'un fil, donc une macro, peut mener. À 1, les mêmes octets qu'avant elle.

**Ce qu'elle multiplie** : le déclin et la relâche de `env_ampli` et de `env_filtre`. Pas l'attaque, le délai ni le palier, qui disent comment le son commence ; ni `env_mod`, qui mène surtout une hauteur ou une FM au début de la note (une chute de hauteur quatre fois plus longue est un autre son) ; ni **le déclin d'une enveloppe en boucle**, qui est une part de son tour : la pluie ou le güiro changeraient de rythme. Sa relâche, elle, la suit. Le quart de milliseconde au moins par pente vaut après la multiplication.

**Qui l'entend** (`Longueur`, une par voix, que la voix met à la place du réglage dans ce que lisent ses modules) :

- **La molette**, la sienne ou celle d'une macro qui la mène : toutes les notes qui sonnent, lâchées comprises. Seule la pente de ce qui reste change, jamais la valeur : rien ne claque.
- **Le verrou d'un pas**, posé sur elle ou sur une macro qui la mène : la note de ce pas, jusqu'au bout de sa queue, même quand le pas suivant l'a rendu. Les queues des notes d'avant n'en savent rien. Une note liée (Legato, un pas qui glisse) prend le verrou de son pas. Sur un pas sans note, il n'est pour personne.
- **Un LFO**, la vélocité ou toute autre source : à chaque lot.

Une voix ne voit que des valeurs, pas des verrous : elle les reconnaît à ce qu'ils sautent, là où la table mène une molette en 10 ms (`LISSAGE_S`). Un verrou qui changerait la longueur de moins d'un centième passe pour une molette ; il ne s'entendrait pas. Si la table se mettait à glisser vers un verrou de la voix, `longueur_un_verrou_n_est_que_pour_la_note_de_son_pas` le dirait.

La console DS ne la connaît pas : une piste de son côté la garde sans l'entendre. Un kit non plus : ses fûts ont leurs déclins.

## La loi, pour la dessiner (S20)

`u` va de 0 à 1 dans l'étape ; `chemin(u, k) = (1 − e^(−k·u)) / (1 − e^(−k))`, et `u` si `k` = 0 ; `K = ln 1000 = 6,9078`.

- attaque : `chemin(u, K × courbe_attaque / 100)`, de 0 à 1 ;
- déclin : `1 − (1 − maintien) × chemin(u, K × (1 − courbe / 100))` ;
- relâche : `valeur × (1 − chemin(u, K × (1 − courbe / 100)))` ;
- la durée du déclin (hors d'une boucle) et celle de la relâche, dans `env_ampli` et `env_filtre` : × `ampli.longueur`.

En C++ : `modulation/courbe.h`. `composants/courbes.ts` ne connaît encore ni `courbe`, ni `courbe_attaque`, ni la boucle.

## Les enveloppes de la DS (S14)

`modulation/ds.h`, `ds::enveloppe(attaque, declin, maintien, relache)` : des valeurs de la DS (0 à 127) aux réglages d'ici.

| DS | Ici |
|---|---|
| `P_AA`, `P_FA` | `attaque` = 1 ms × 10 000^(p/127) × 1,0012 ; `courbe_attaque` 0 |
| `P_AD`, `P_FD`, `P_AR`, `P_FR` | la même durée × 1,2, avec `courbe` = −20 : la même pente. Au-delà de 8,3 s, la durée s'arrête à 10 s et la courbe se creuse d'autant moins |
| `P_AS`, `P_FS` | `maintien` = p / 127 |

Le 1,0012 : la DS compte ses durées à 32 768 Hz et joue à 32 728,5. Le 1,2 : son exponentielle n'atteint jamais son but (elle coupe à −66 dB), la nôtre l'atteint. Contre son cœur, l'enveloppe lue dans son état : **0,30 dB d'écart au plus au-dessus de −40 dB, 0,79 dB de −40 à −50**.

Ce qui diffère : la DS avance par blocs d'une milliseconde ; une voix sans maintien s'y libère toute seule, ici elle attend que la note soit lâchée.

## Mesuré (`essais/voix/modulation/enveloppes.cpp`, `ds.cpp`)

Durées de 1 ms à 2 s, cinq courbes, à 44,1, 48 et 96 kHz : chaque étape finit à une trame près, et suit sa courbe à moins de 0,001 %. Dans le son d'une voix, de 100 ms à 1 s : à 0,75 % (le volume ne s'y lit qu'à 0,12 ms près). Coût : 0,019 % d'un cœur quand elle bouge, 0,007 % quand elle tient.

La longueur (`essais/voix/modulation/longueur.cpp`), MacBook Pro M4, le 25 décembre 2026. Un sinus de 4 186 Hz, 400 ms de déclin puis 400 ms de relâche ; sa durée jusqu'à −60 dB :

| | ×0,25 | ×1 | ×4 |
|---|---|---|---|
| La note tenue, qui s'éteint par son déclin | 91,9 ms | 362,0 ms | 1 441,7 ms |
| La note lâchée | 91,0 ms | 361,0 ms | 1 440,3 ms |

(À −60 dB, une descente en est à 90 % de sa durée ; l'attaque et le retard du filtre de retour ajoutent 2 ms.) Tournée d'un bout à l'autre toutes les 14 ms pendant un A1 : pas plus de cassure que sans y toucher (−73,7 dB sous la crête, celle du sinus). Une note verrouillée est, au bit près, celle d'une piste réglée ainsi d'un bout à l'autre ; celles d'avant et d'après, au bit près, celles d'une piste sans verrou. Elle coûte 0,4 % d'instructions de plus sur un projet qui a toujours 32 voix (79,3 milliards contre 79,0).

**Au plus court, une relâche déjà brève s'entend** (`--banc longueur_relaches_courtes`, un A1 lâché à seize endroits de son onde, la cassure sous la crête) : 31 ms (les basses de la DS) −37 dB, 15 ms (Clavinet) −32, 6 ms (8 bits, la plus brève des sons d'usine) −24, au-dessus des −30 que le banc tient pour un clic. C'est ce que ferait la même relâche écrite dans le son : rien ne la borne.
