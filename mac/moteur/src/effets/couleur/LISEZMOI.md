# couleur : les huit effets qui changent le timbre

Écrits par S15 contre l'interface `Effet` (`noyau/modules.h`). Chacun s'inscrit seul sous sa sorte. Aucun réglage n'a été ajouté au registre.

| Fichier | Quoi |
|---|---|
| `saturation.cpp`, `distorsion.cpp`, `pli.cpp`, `bits.cpp`, `anneau.cpp`, `filtre.cpp`, `egaliseur.cpp`, `exciteur.cpp` | les effets |
| `forme.*` | une courbe et son calcul sans repliement (ADAA d'ordre 2, par table) |
| `courbes.*` | les courbes de la Saturation, de la Distorsion et du Pli |
| `formeur.*` | monter, former, redescendre, toujours avec le même retard : le cœur des trois |
| `relais.h` | passer d'un genre, d'une qualité ou d'un type à l'autre sans clic |
| `marches.h` | des sauts et des angles sans repliement (l'onde de l'Anneau, les marches des Bits) |
| `bandes.*` | une bande d'égaliseur qui suit l'analogique ; `gain_theorique` en donne la courbe |
| `filtres.h` | les petits filtres à la fréquence de la carte, les gains, les fondus |
| `surech_partage.*` | un suréchantillonneur à la taille d'un lot ; ses filtres ne sont conçus qu'une fois pour tout le moteur, dans `noyau/surech.cpp` depuis S41 : poser un effet prend moins d'une milliseconde |

## Ce que fait chaque réglage

**Saturation.** Une courbe de pente 1 à zéro : un son faible sort au gain près, un son fort s'arrête vers ±1.
- `genre` : *Lampe* (s'écrase plus tôt d'un côté : des harmoniques paires sans biais) ; *Bande* (la courbe de Langevin, très ronde, et les aigus poussés de 8 dB avant puis rendus après : ils saturent les premiers) ; *Diode* (un coude net, le bas à 0,8) ; *Dure* (presque un angle).
- `gain` : ce qui entre dans la courbe. Rien ne le compense : `sortie` sert à cela. `biais` : le son se promène à côté du milieu de la courbe, des harmoniques paires. `graves` : ce qui est au-dessous passe à côté de la courbe, intact ; à 20 Hz, tout y passe. `aigus` : un plateau, après, centré sur 3 kHz.

**Distorsion.** La même chose jusqu'à +48 dB.
- `genre` et `forme` (0 → 100 %) : *Douce* (tangente hyperbolique → coude rond) ; *Dure* (coude → angle) ; *Fuzz* (le bas s'arrête à 0,6 → à 0,12 : une impulsion) ; *Redresse* (une alternance sur deux → les deux : l'octave au-dessus). Le redressement est fait avant le gain, sa composante continue retirée : poussé à fond, il reste un son plein.
- `ton` : bascule autour de 900 Hz, 9 dB de chaque côté à fond. `coupe_bas` : avant la courbe ; à 20 Hz il se retire.

**Pli.** Un sinus : au-delà du plafond, le son redescend. `etages` : le nombre de plis avant de s'arrêter (à +36 dB, un son à −12 dB en traverse cinq). `biais` : il part d'à côté, jusqu'au sommet. `symetrie` : à +100 % seul le haut se plie, le bas s'arrête à −1 ; à −100 %, l'inverse. `aigus` : comme la Saturation.

**Bits.** Un convertisseur.
- `bits` : des marches de 2^(1 − bits), entre ±1 : `gain` y pousse le son, qui s'y écrête. Le silence reste le silence. `tremblement` : le bruit de dispersion, une marche à 100 % ; il s'éteint avec le son.
- `frequence` : des échantillons pris à leur instant exact, entre les trames. **À 48 kHz (le bout de la course), rien n'est réduit.** `gigue` : cet instant tremble, d'une demi-période à fond. `lissage` : un filtre à 24 dB par octave, de très haut jusqu'à 0,45 fois la fréquence.

**Anneau.** `biais` : de l'anneau (l'onde de −1 à 1) au trémolo (de 0 à 1). `ecart` : l'écart entre les deux côtés, en cents. `suivi` : la fréquence réglée est celle du C3 et suit la note jouée. **Il attend `lot.hauteur`, que la tranche ne donne pas encore à ses effets** : d'ici là, il est sans effet.

**Filtre.** `type` : les sept d'une voix. `reso` : Q de 0,71 à 25 ; le niveau du reste baisse un peu quand elle monte. `saturation` : une tangente hyperbolique devant, un amortissement qui monte avec le niveau dedans ; le volume ne bouge guère.
- *Peigne* : `coupure` est sa note, `reso` ce qui revient. *Formant* : `coupure` parcourt OU, O, A, É, I de 200 à 4 000 Hz.
- Un LFO sinus (`vitesse`, ou `synchro` et `division`) et le `suiveur` (le niveau du son qui entre, quatre octaves à 100 %) mènent la coupure.

**Égaliseur.** Les courbes à dessiner (S24, S25) : `gain_theorique` de `bandes.h`, avec s = i f / fréquence et A = 10^(gain / 40).

| Type | H(s) | Largeur (octaves) |
|---|---|---|
| Cloche | (s² + s A/Q + 1) / (s² + s/(A Q) + 1) | 1/Q = 2 sh(ln 2 / 2 × largeur) |
| Plateau b. | A (s² + √A s/Q + A) / (A s² + √A s/Q + 1) | Q = 1 / √(2 × largeur) |
| Plateau h. | A (A s² + √A s/Q + 1) / (s² + √A s/Q + A) | pareil |
| Coupe-bas, Coupe-haut | s² / (s² + s/Q + 1), 1 / (s² + s/Q + 1) | pareil ; le gain ne sert pas |

À 1 octave, un plateau et une coupe sont de Butterworth ; plus étroits, ils font une bosse. `coupe_bas` : 12 dB par octave, retiré à 20 Hz.

**Exciteur.** Il ajoute, il n'écrase rien. `quantite` : les harmoniques de ce qui est au-dessus de `frequence`, *Paires* (la 2ᵉ), *Impaires* (la 3ᵉ) ou les deux ; à 100 %, 3,7 dB sous ce qui les fait naître, **que le son soit fort ou faible**. `graves` : celles (2 à 5) de ce qui est sous `sous`. `air` : un plateau à 9 kHz.

## Comment c'est fait

- **Sans repliement** : `former()` rend la moyenne exacte de la courbe entre deux échantillons, pas sa valeur à un instant. Ce qui se replierait depuis 384 kHz perd 51 dB de plus. La Distorsion et le Pli, à ×8, calculent en plus la courbe deux fois plus fin, entre deux filtres très courts : 20 dB de mieux pour le prix de la courbe seule.
- **Une autre courbe** : une ligne dans `courbes.cpp`. Elle coûte pareil.
- **La qualité** change en jouant : tous les crans ont le même retard, celui de ×8.
- **Un choix qui change** prépare le nouveau calcul à côté, puis s'y fond en 10 ms (`Relais`). Pendant ce temps l'effet coûte double.
- **Le Filtre** tourne à deux fois la fréquence sans saturation, à huit fois avec.

## Mesuré (`essais/effets/couleur/`, MacBook Pro M4, le 22 décembre 2026)

Pour les huit : à 0 % de mélange et coupé, la sortie est l'entrée au bit près ; aucun dénormal ; le retard annoncé est le vrai, à 44,1, 48 et 96 kHz et à chaque qualité ; aucun clic.

| Effet | Retard à 48 kHz | Coût (part d'un cœur, stéréo) |
|---|---|---|
| Saturation | 117 trames | ×1 0,15 %, ×2 0,55, **×4 0,88**, ×8 1,4 |
| Distorsion | 117 | ×1 0,17 %, ×2 0,61, **×4 1,0**, ×8 2,4 |
| Pli | 117 | ×1 0,13 %, ×2 0,54, **×4 0,86**, ×8 1,8 |
| Bits | 117 | 0,06 % ; 1,2 fréquence réduite |
| Anneau | 116 | 1,3 % |
| Filtre | 117 | 0,51 % ; saturé 1,8 (peigne 1,9) |
| Égaliseur | 112 | 0,61 % à plat ; 0,97 toutes bandes |
| Exciteur | 100 | 0,50 % |

**Le repliement**, à la qualité la plus haute et au plus fort de chaque réglage, sur des sinus et des scies de 110 à 4 186 Hz (visée : sous −90 dB) :

| Effet | Au pire |
|---|---|
| Saturation, +24 dB | Lampe −110, Bande −91, Diode −105, Dure −104 |
| Distorsion, +48 dB | Douce −111, Dure −99, Fuzz −101 |
| Distorsion Redresse | +36 dB : −94 ; +48 dB : −90 jusqu'à 1 046 Hz, **−85 sur une scie à 4 186 Hz** |
| Pli, +36 dB | 1 étage −108, 3 −102, 6 −96 |
| Filtre, saturation 100 % | de −93 (Bas 24) à −108 ; **peigne à 90 % de résonance, scie à 4 186 Hz : −85** |
| Exciteur, 100 % | −144 |
| Bits | rien d'autre que ses images au-dessus de −115 |
| Anneau | rien d'autre que ses bandes au-dessus de −125 |

À ×4 (la valeur par défaut), une scie à 1 046 Hz saturée de 18 dB : −92 ; à ×1, −39.

**Sur une scie des voix**, qui a du son jusqu'à 24 kHz (`essais/mixage/repliement.cpp`, à 48 kHz, 18 dB de gain) :

| Effet | C3 | C5 | C6 | C7 | C5, à ×8 |
|---|---|---|---|---|---|
| Saturation | −101 | −89 | −84 | −78 | −123 |
| Distorsion | −100 | −88 | −83 | −77 | −158 |
| Pli | −99 | −86 | −78 | −85 | −138 |
| Filtre, saturation 50 % | −179 | −170 | −164 | −157 | |
| Exciteur, 100 % | −169 | −157 | −152 | −145 | |

Avant S19, le Pli y repliait à −30 dB et l'Exciteur à −41, à toute qualité : `noyau/surech.h` dit pourquoi. **Un son aigu et très saturé gagne à passer en ×8.**

**L'Égaliseur** suit la théorie à 0,018 dB près de 20 Hz à 20 kHz (visée : 0,1), chaque type seul ou les quatre bandes ensemble, à 44,1, 48 et 96 kHz.

À écouter : `mac/build/ecoute/effets/` (`make -C mac ecoute`). Chaque « après » est ramené au volume de l'« avant ».
