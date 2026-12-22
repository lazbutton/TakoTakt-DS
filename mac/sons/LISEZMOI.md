# sons : les sons d'usine

Un JSON par son, rangé par famille : `<famille>/<nom>.json`. Son format : `mac/contrats/SON.md`. Rien d'un tiers : tout est fabriqué par le code du projet. Les tables d'ondes : `tables/LISEZMOI.md`.

## Ce qu'il y a

- **Les 57 sons de la DS**, tels que l'import les traduit (S14), à une même intensité et avec huit macros (`"ds": "Chœur"`).
- **Leur version poussée**, à côté : `<nom>_pousse.json` (`"pousse_de": "nappes/choeur"`).
- **Les sons neufs** : basses, solos et voix (S33, plus bas).
- **`index.json`** : la fiche, les mesures et la forme de chaque son. C'est ce que lit l'app pour la liste et la carte.

**Aucun des sons de la DS ni de leurs versions poussées ne s'écrit à la main.** Les règles sont dans `mac/moteur/src/outils/fabriquer_sons.cpp`.

## Les commandes

```sh
make -C mac moteur
mac/build/moteur/atelier-moteur --sons mac/sons                    # refait les sons de la DS, les poussés, l'index
mac/build/moteur/atelier-moteur --sons mac/sons Reese Kick         # seulement ceux-là (pour régler une règle), puis l'index
mac/build/moteur/atelier-moteur --mesurer-sons mac/sons            # l'index seul, sans toucher à un son
mac/build/moteur/atelier-moteur --niveler-sons mac/sons/voix/x.json   # ramène un son écrit à la main à −23 LUFS
mac/build/moteur/atelier-moteur --ecouter-sons mac/sons mac/build/ecoute/sons    # les WAV, seuls
mac/build/moteur/atelier-essais --banc sons_tous                   # tout rendre et tout juger
```

Trois fils par défaut ; `--fils 5` en prend cinq. `--sons` en entier : quatre minutes à cinq fils, sept à trois.

**Quand relancer `--sons`** : dès que l'import (`outils/importer_son.*`), un oscillateur, un filtre, une enveloppe ou un effet change de son. L'essai `sons_ceux_de_la_ds_suivent_l_import` échoue et le dit quand l'import a changé ; un changement du moteur seul ne se voit qu'au banc (`sons_tous`). Puis committer `mac/sons`.

## Ajouter un son (S32 à S34)

1. Écrire `<famille>/<nom>.json` (le nom du fichier est celui du son, sans accents : `nom_de_fichier`), avec ses huit macros nommées, ses caractères, sa `note`, et sans `ds`.
2. `--niveler-sons` sur ce fichier : il le réécrit dans sa forme exacte, à la bonne intensité. S'il manque du volume, il le dit.
3. `--mesurer-sons mac/sons`, puis `make -C mac essais`.
4. Écouter : `--ecouter-sons`, ou `make -C mac ecoute`.

Un son qui a une Largeur dans sa chaîne se nivelle à sa sortie ; sinon, au volume de son ampli ; un kit, au volume de ses fûts.

## Comment un son se mesure

Au sortir de sa tranche, le fader à 0 dB, sans général ni limiteur, à 48 kHz, à la `note` du son.

- **La phrase**, la même pour tous : un accord mineur égrené et tenu, puis six notes, à 120. Elle donne l'intensité (−23 LUFS ± 1), la vraie crête (sous 0 dB), la largeur, et c'est elle qu'on écoute. Un kit a la sienne : deux mesures, ses huit fûts.
- **La note**, tenue une seconde : l'attaque, la durée, la brillance, la forme. Elles placent le son sur la carte.
- **Un son poussé contre le sien** : E1, C3 et C5, aux vélocités 110 et 50, comme S14. Hauteur à ±2 centièmes, niveau à ±0,5 dB, enveloppe à ±1 dB (sur 30 dB, à 2 ms près), intensité à ±1 LU.

Deux choses à savoir de cette comparaison :

- **Elle se fait sur le son direct**, sans ce que rendent sa réverbe et son écho, comme S14 compare la DS sans son écho : une réverbe allonge la fin d'une note, c'est son métier. L'intensité, elle, compte tout.
- **Les deux côtés sont pris ensemble** (leur puissance). S14 les prend un par un ; élargir un son déplace sa puissance d'un côté à l'autre, sans la changer.

Le hasard est le même des deux côtés (la même graine) : les battements d'un son désaccordé tombent au même moment.

## Poussés : les règles

Un ingrédient a une pleine dose. La fabrication garde la plus forte qui laisse le son dans ses visées, dans cet ordre.

| Famille | Sons | Les ingrédients, du premier servi au dernier |
|---|---|---|
| Nappes | 8 | halo (table Harmoniques, qui bouge ; Voyelles pour Chœur), réverbe Salle 2,4 s, largeur, second filtre (bande ; formant pour Chœur), chorus, exciteur |
| Basses | 9 | exciteur, second filtre (bande à 700 Hz), halo à l'unisson, largeur au-dessus de 110 Hz, saturation Bande, réverbe Pièce au-dessus de 300 Hz |
| Claviers | 10 | unisson (une voix de chaque côté), halo (table Verre), réverbe Plaque 1,4 s, largeur, saturation Lampe, exciteur, chorus |
| Solos | 12 | halo (scie), écho croisé de 3 pas, second filtre (bande à 1,8 kHz), largeur, réverbe Plaque 1,3 s, saturation Lampe, exciteur |
| Cloches | 6 | unisson, halo (table Cloche), réverbe Nef 3,4 s, largeur, phaser lent, exciteur |
| Percussions | 8 | exciteur, saturation Lampe, largeur, réverbe Pièce 0,45 s |
| Bruitages | 4 | largeur, réverbe Nef 3 s, phaser lent, écho de 6 pas, exciteur |

- **Le halo** : le troisième oscillateur, que la DS n'a pas, une octave au-dessus et loin derrière, à plusieurs voix étalées en stéréo.
- **L'unisson** ne va qu'aux sons à un seul oscillateur ou en FM : deux oscillateurs déjà désaccordés battraient autrement.
- **La largeur** fabrique un côté avec le milieu retardé : il s'annule en mono. Un son déjà stéréo garde le sien, un peu plus écarté. C'est aussi à sa sortie que se règle le niveau.
- `osc.fin` à −2,09 centièmes et le `palier` de 0,98 ms de l'import sont gardés : le son poussé est au diapason de la console, avec ses attaques.

## Mesuré

`atelier-essais --banc sons_tous`, le 22 décembre 2026, avec l'import de S14. **Les 114 sons sont sains** (ni silence, ni valeur folle, vraie crête sous 0 dB) et **les 57 poussés tiennent toutes leurs visées**. Au pire de chaque famille ; le timbre est la moyenne des écarts par tiers d'octave, le côté ce que gagne sa part dans la puissance (médianes) :

| Famille | Intensité, importés (LUFS) | Intensité, poussés | Hauteur | Niveau | Enveloppe | Timbre | Côté |
|---|---|---|---|---|---|---|---|
| Nappes | −23,0 à −22,9 | −23,3 à −22,2 | 1,47 c | 0,45 dB | 0,90 dB | 1,6 dB | +12 % |
| Basses | −23,0 | −23,4 à −22,9 | 1,42 c | 0,45 dB | 0,90 dB | 2,3 dB | +1 % |
| Claviers | −23,0 | −23,4 à −22,2 | 1,23 c | 0,45 dB | 0,90 dB | 2,5 dB | +34 % |
| Solos | −23,0 | −23,0 à −22,4 | 0,51 c | 0,45 dB | 0,90 dB | 1,8 dB | +12 % |
| Cloches | −23,0 à −22,8 | −23,9 à −22,8 | 0,45 c | 0,45 dB | 0,90 dB | 5,8 dB | +42 % |
| Percussions | −23,8 à −23,0 | −23,6 à −22,2 | – (trop brefs) | 0,45 dB | 0,90 dB | 1,6 dB | +5 % |
| Bruitages | −23,0 | −23,4 à −22,8 | 0,09 c | 0,44 dB | 0,90 dB | 3,9 dB | +30 % |

**Six sons poussés ont à peine changé** (moins de 1 dB de timbre et de 5 % de côté, ou tout près) : Basse acide, Basse FM, Contrebasse, Clavinet, 8 bits, Conga. Leur niveau ou leur enveloppe sortent des visées dès la petite dose de presque chaque ingrédient (Basse acide : l'exciteur à 17 %, ni halo ni second filtre). Il leur reste surtout une pièce ou un écho. Les pousser vraiment demanderait de lâcher une visée, à l'oreille : l'enveloppe, ou le niveau sur C5 pour une basse.

La fabrication dit, son par son, la dose de chaque ingrédient. Les visées laissent passer le second filtre dans 17 sons sur 29, la saturation dans 14 sur 39 (elle tasse le son, donc son enveloppe).

## Basses, solos, voix (S33)

Des sons neufs, écrits pour ce que la DS n'a pas. Chacun se juge par `atelier-essais --banc s33` (`S33_SONS=basses/bitume,voix/moine` : seulement ceux-là) : sa hauteur, ses huit macros d'un bout à l'autre, ce qu'il perd en mono, le côté de ses graves, ce que mènent la vélocité, la molette et le toucher, son coût, son voisin le plus proche sur la carte.

Ce qu'il a fallu apprendre, et qui sert à un autre son :

- **Une macro garde le niveau.** Un filtre qui se ferme, une distorsion qu'on pousse, une réverbe qu'on noie changent le volume de 3 à 10 LU. Un fil de la même macro vers `ampli.volume` le rattrape ; quand elle va des deux côtés, il y en a deux, l'un borné par `fil.minimum`, l'autre par `fil.maximum`, au volume du son.
- **Ces bornes sont au volume du son** : `--niveler-sons` change `ampli.volume` d'un son sans Largeur, pas ses bornes. Mettre une Largeur dans la chaîne (le niveau se règle alors à sa sortie), ou reposer les bornes après avoir nivelé.
- **Un effet entend le son après l'ampli**, à −20 dB environ : une saturation y demande 12 dB de gain et plus. Régler `ampli.volume` haut (30 à 40 %) et laisser la Largeur redescendre.
- **La torsion Courbure laisse une composante continue** (jusqu'à −11 dB sous le son) ; la Largeur, non.
- **Une voix** : une scie adoucie par le premier filtre (la glotte), puis le Formant en série, à 85 ou 95 % de mélange. Ses formants ne bougent pas avec la note : c'est ce qui fait une bouche. `filtre2.env`, avec une enveloppe du filtre tenue à 100 %, les décale tous ensemble : la taille de la personne. La table Voyelles, elle, monte avec la note : une voix de dessin animé.
- **Une syllabe** : `env_mod` mène `filtre2.voyelle`, et la hauteur de quelques centièmes par-dessous.

## Pas vérifié

**L'écoute.** Ces règles sont réglées à la mesure : elle dit qu'un son poussé reste à sa hauteur, à son niveau, dans son enveloppe, et qu'il a changé de timbre ou de largeur. Elle ne dit pas s'il est plus beau.
