# enveloppes : les trois enveloppes d'une voix

`enveloppe.cpp` (S12) : une seule classe pour `env_ampli`, `env_filtre` et `env_mod`. Une source de voix, de 0 à 1, une valeur par trame.

## Ce qu'elle fait

Délai → attaque → palier → déclin → maintien, puis la relâche quand la note est lâchée.

- **Les durées sont exactes.** Une étape finit entre deux trames, ce qui déborde commence la suivante : une boucle de 33,1 ms ne dérive pas en mille tours.
- **Aucune pente ne dure moins d'un quart de milliseconde**, même réglée à 0 : un volume qui saute claquerait à chaque note.
- **`courbe`** : le déclin et la relâche. 0 : une exponentielle, −60 dB à la durée réglée (la DS, et ce que dessine `composants/courbes.ts`) ; +100 : droits ; −100 : deux fois plus creusés.
- **`courbe_attaque`** : l'attaque. 0 : droite ; au-dessus, bombée (elle monte vite puis se pose) ; au-dessous, creusée (elle part lentement).
- **`boucle`** : tant que la note est tenue, attaque, palier, déclin, puis de nouveau l'attaque, depuis le maintien, dans toute sa durée. Un tour dure donc attaque + palier + déclin, quel que soit le maintien.
- **Une note reprise** (Mono) repart de la valeur en cours, sur la même courbe : il ne lui reste que le chemin à faire, comme sur la DS. Une note liée ne change rien.
- **Un verrou sur le maintien** met 5 ms à y aller.

## La loi, pour la dessiner (S20)

`u` va de 0 à 1 dans l'étape ; `chemin(u, k) = (1 − e^(−k·u)) / (1 − e^(−k))`, et `u` si `k` = 0 ; `K = ln 1000 = 6,9078`.

- attaque : `chemin(u, K × courbe_attaque / 100)`, de 0 à 1 ;
- déclin : `1 − (1 − maintien) × chemin(u, K × (1 − courbe / 100))` ;
- relâche : `valeur × (1 − chemin(u, K × (1 − courbe / 100)))`.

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
