# modulation : la grille, et les sources sans dossier

Écrit par S12. Le plan des fils (qui mène quoi) est dans `noyau/grille.*` ; ici, ce que fait un fil, et les sources qui ne sont ni une enveloppe ni un LFO.

| Fichier | Quoi |
|---|---|
| `fil.h` | une valeur de la source, telle que le fil la prend : sens, courbe, décalage, quantité (`doser`) ; la source d'un « via » |
| `mener.*` | mener les fils d'une voix, avec leur état (`EtatsFils`) : via, bornes, lissage, et aucun saut |
| `courbe.h` | la loi des courbes, le lissage à deux étages, un sinus rapide |
| `suiveur.cpp` | le suiveur (une source de piste) |
| `jeu.cpp` | la note ; la molette et le toucher, adoucis |
| `ds.h` | des enveloppes et du LFO de la DS à ceux d'ici (S14) |

## Ce que fait un fil, dans l'ordre

1. **`sens`** : *Haut*, la source va de 0 à 1 ; *Autour*, de −1 à 1. Celles qui ont deux signes d'elles-mêmes : les LFO, la note, le hasard.
2. **`courbe`** : *Expo* `x³`, *Log* `1 − (1 − x)³`, pareilles des deux côtés de zéro : « Autour » garde son milieu.
3. **`decalage`** : il s'ajoute à la source. −100 % en sens *Haut* : la source ne fait plus que retirer (le trémolo de la DS).
4. **`quantite`**, multipliée par le **`via`** : une macro, la vélocité, la molette ou le toucher.
5. **`lissage`** : un saut est fait à 99 % au bout de la durée.
6. **`minimum`, `maximum`** : ce fil ne pousse pas le réglage au-delà. Un réglage déjà hors des bornes de lui-même y reste ; le fil ne l'éloigne pas davantage. Chaque fil a les siennes, par rapport à la valeur du réglage : l'ordre des fils ne compte pas.

Les bornes sont en part de la course du réglage. Pour l'écrire dans son unité (S22) : `de_norme(réglage, borne / 100)` ; pour une hauteur (un réglage à `etendue_mod`), `min − étendue + borne / 100 × (max − min + 2 × étendue)`, soit −4 900 à 4 900 cents pour `osc1.fin`.

**Rien ne saute** : les réglages d'un fil ne passent pas par la table, donc c'est ici qu'ils glissent (3 ms). Un fil posé pendant une note monte de zéro. Quand une voix Mono reprend une autre note, la vélocité et le hasard y vont en 5 ms. Un fil **retiré** pendant qu'une note sonne, lui, rend le réglage d'un coup : l'écran ramène d'abord sa quantité à zéro, puis l'ôte. Les deux ordres peuvent arriver ensemble sur une machine chargée : le fil du son laisse alors 30 ms au premier avant de prendre le second (`Atelier::servir`), et les ordres d'après attendent avec lui.

## Les fils vers la piste : ce qui manque

Un fil qui vise un effet, un fût ou la tranche est mené par `noyau/tranche.cpp`, que S12 ne devait pas toucher : il y a la quantité, le sens, la courbe et le décalage, mais **ni via, ni bornes, ni lissage**, et un LFO n'y mène rien quand aucune voix ne sonne. La retouche est écrite et essayée ; le pilote l'a dans la note de passage de S12. Les seize colonnes de l'écran Modulation visent toutes la voix : elles ont tout.

## Les sources

- **Le suiveur** : le niveau d'une piste ou d'un fût, de 0 à 1. Il vaut 1 dès que le son atteint le `seuil`, d'autant moins au-dessous : la profondeur d'une pompe ne dépend que de la quantité du fil. Il monte en `attaque` (tout droit), tient `tient` après le dernier son aussi fort, et redescend à un centième en `relache`. Il entend le son d'avant le volume de la tranche, 64 trames plus tôt.
- **La note** : −1 à C-2, 0 à C3, 1 à C8. Elle suit la voix : glissé, note liée et molette de hauteur compris.
- **La molette et le toucher** : un clavier les envoie en 128 marches ; elles sont adoucies (99 % en 30 ms). Le module lit la valeur brute que `Tranche` pose sur le bus juste avant.
- **La vélocité et le hasard** : ceux que la voix pose à chaque note (`voix/synthe.cpp`), rien à y ajouter. **Les macros** : la table les fait déjà glisser en 10 ms.

## Mesuré (`essais/voix/modulation/`, MacBook Pro M4, le 22 décembre 2026)

- **Aucun cran** : un LFO à 0,5 Hz sur le volume, la hauteur, la coupure ou le pano d'un sinus à 1 046,5 Hz ne laisse aucune raie étrangère au-dessus de −180 dB (visée : −100).
- La molette d'un clavier, marche par marche, vers un volume : −153 dB dans les aigus.
- **La grille pleine** (11 sources, 16 réglages, 176 fils) sur 32 voix : 22 % d'un cœur, soit 0,69 % par voix ; avec courbe, via, borne et lissage sur chaque fil, 55 %. Un fil sur une voix : 0,004 %. Une ligne (seize fils) sur 32 voix : 3,9 %.
- À écouter : `mac/build/ecoute/modulations/` (les enveloppes, un wobble dessiné, une pompe, un vibrato).
