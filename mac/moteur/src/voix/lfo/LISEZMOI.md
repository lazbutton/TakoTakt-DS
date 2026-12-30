# lfo : les quatre LFO d'une voix

`lfo.cpp` (S12) : une source de voix, de −1 à 1. Chaque voix a les siens ; un LFO libre est pourtant le même pour toutes.

## Les réglages

- **`forme`** (à la phase 0) : Tri. et Sinus partent de zéro vers le haut ; Carré commence en haut ; Scie monte, Descente descend ; Escalier monte en huit marches ; Hasard tire une valeur par cycle ; Dessin suit `lot.dessins`.
- **`rapide`** (« Fast », S700) : la vitesse en Hz compte seize fois, de 0,8 à 320 Hz. Le LFO s'entend alors comme un son : sur la hauteur, c'est une FM. Calé sur le tempo, sans effet.
- **`vitesse`** en Hz, ou `synchro` et `division` : un cycle de 8 mesures à 1/32, triolets (T) et pointées (p.). Une mesure vaut quatre noires.
- **`depart`** :
  - *Libre* : la phase vient de l'horloge du moteur (en Hz, ou calé à l'arrêt), ou de la place dans le morceau (calé, pendant la lecture). Toutes les voix ont la même ; une noire pointée roule par-dessus les mesures.
  - *Note* : chaque note le fait repartir de sa phase, et a sa suite de hasard.
  - *Une fois* (« Once », S700) : chaque note le fait partir comme *Note*, mais il ne trace qu'un tour et tient son bout ; calé, ce tour dure la division. Avec un dessin, c'est une enveloppe de la forme qu'on veut. Son hasard : une valeur par note.
  - *Mesure* : il repart à chaque mesure (les cycles de plus d'une mesure se calent sur le morceau).
- **`montee`** : de rien à toute sa course depuis le début de la note, tout droit.
- **`phase`** : un décalage, en degrés. **`lissage`** : un saut est fait à 99 % au bout de cette durée.
- **`stereo`** : **sans effet**. Une source ne porte qu'une valeur par trame, la même des deux côtés : il faudrait un second bus, et des modules qui lisent leurs réglages par côté. À décider par le pilote.

**Ce qui saute, et ce qui ne saute pas.** Les sauts d'un carré ou d'une scie sont de leur forme : nets sans lissage, et ils claquent dans un volume (un lissage de 2 à 8 ms suffit). Ceux qui ne le sont pas se rattrapent en 5 ms : une note Mono qui le fait repartir, la lecture déplacée, une mesure qui coupe un cycle, une autre forme choisie, « une fois » choisi ou quitté.

**La vitesse menée par la grille** se lit un lot plus tard (0,3 ms) : une source se calcule avant la grille.

## Le dessin à la main (S22)

Les points sont triés par place, de 0 à 1 ; la valeur va de 0 à 1 (−1 à 1 sur le bus). Avant le premier point et après le dernier, il **tient** leur valeur : un dessin qui finit avant 1 a un plateau. Deux points à la même place : un saut. Pas de dessin : rien ne bouge.

La courbure d'un segment, de −1 à 1 : au-dessus de 0 il passe au-dessus de la droite, au-dessous il se creuse. Avec `chemin` et `K` de `enveloppes/LISEZMOI.md` : `y = a + (b − a) × chemin(u, K × courbure × signe(b − a))`.

## Le LFO de la DS (S14)

`modulation/ds.h`, `ds::lfo(forme, vitesse)` : à 0,0065 près (sur 2 de course) du LFO de son cœur, sur 5 s.

| DS (`P_LFO_FORME`) | Ici |
|---|---|
| Tri. (part d'en haut) | Tri., phase 90° |
| Carré, Hasard, Sinus | les mêmes |
| Scie (elle descend) | Descente |

`P_LFO_VITESSE` : 0,05 Hz × 400^(p/127) / 1,0012. Départ Libre, sans synchro, ni montée, ni lissage. Son hasard ne tire pas les mêmes valeurs. Ce qu'il mène passe par des fils « Autour » ; le trémolo : un fil « Haut » vers `ampli.volume`, décalage −100.

## Mesuré (`essais/voix/modulation/lfo.cpp`, `grille.cpp`)

- **Calé, dix minutes à 124,7 BPM en triolets de croche** : au plus 10⁻¹² cycle d'écart. Parti de la note (il compte ses trames) : 10⁻⁷ cycle.
- **Rapide** : à 45 Hz sur la hauteur d'un sinus de 440 Hz (48 centièmes), les raies à 395 et 485 Hz sont à −17,27 et −17,28 dB de la porteuse, là où Bessel les attend (−17,28), et rien n'est au-dessus de −100 dB entre les raies.
- **Aucun cran** : le LFO seul n'a rien au-dessus de −180 dB ; le même tenu par lots de seize trames en laisse à −63.
- Coût, par voix : sinus 0,010 % d'un cœur, carré lissé 0,016 %, dessiné 0,032 %. Il n'est calculé que si un fil s'en sert.
