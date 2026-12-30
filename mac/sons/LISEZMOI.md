# sons : les sons d'usine

Un JSON par son, rangé par famille : `<famille>/<nom>.json`. Son format : `mac/contrats/SON.md`. Rien d'un tiers : tout est fabriqué par le code du projet. Les tables d'ondes : `tables/LISEZMOI.md`.

## Ce qu'il y a

- **Les 65 sons de la DS**, tels que l'import les traduit (S14), à une même intensité et avec huit macros (`"ds": "Chœur"`).
- **Leur version poussée**, à côté : `<nom>_pousse.json` (`"pousse_de": "nappes/choeur"`).
- **Les sons neufs**, sans `ds` ni `pousse_de` : nappes, claviers et cloches (S32), basses, solos et voix (S33), percussions, bruitages, textures et kits (S34). Ce que S33 et S34 ont appris est plus bas.
- **`index.json`** : la fiche, les mesures et la forme de chaque son. C'est ce que lit l'app pour la liste et la carte.
- **`futs.json`** : les 640 sons d'un fût seul (S304), près de quatre-vingts par fût, ceux des vingt et un kits et de ses modèles : leurs réglages, leurs mesures, leur place sur la carte. Fabriqué par `--mesurer-futs`.

**Aucun des sons de la DS ni de leurs versions poussées ne s'écrit à la main.** Les règles sont dans `mac/moteur/src/outils/fabriquer_sons.cpp`.

## Les commandes

```sh
make -C mac moteur
mac/build/moteur/atelier-moteur --sons mac/sons                    # refait les sons de la DS, les poussés, l'index
mac/build/moteur/atelier-moteur --sons mac/sons Reese Kick         # seulement ceux-là (pour régler une règle), puis l'index
mac/build/moteur/atelier-moteur --mesurer-sons mac/sons            # l'index seul, sans toucher à un son
mac/build/moteur/atelier-moteur --mesurer-futs mac/sons            # les 640 sons d’un fût et leur carte (futs.json)
mac/build/moteur/atelier-moteur --niveler-sons mac/sons/voix/x.json   # ramène un son écrit à la main à −23 LUFS
mac/build/moteur/atelier-moteur --recabler-sons mac/sons/voix/x.json   # donne à un son écrit à la main les huit molettes de tous
mac/build/moteur/atelier-moteur --ecouter-sons mac/sons mac/build/ecoute/sons    # les WAV, seuls
mac/build/moteur/atelier-essais --banc sons_tous                   # tout rendre et tout juger
```

Trois fils par défaut ; `--fils 5` en prend cinq. `--sons` en entier : quatre minutes à cinq fils, sept à trois.

**Quand relancer `--sons`** : dès que l'import (`outils/importer_son.*`), un oscillateur, un filtre, une enveloppe ou un effet change de son. L'essai `sons_ceux_de_la_ds_suivent_l_import` échoue et le dit quand l'import a changé ; un changement du moteur seul ne se voit qu'au banc (`sons_tous`). Puis committer `mac/sons`.

**L'envoi vers l'écho d'un son de la DS** est celui de la console, qui y envoie chaque voix de l'unisson entière, avant son étalement stéréo (S46, `envoyer_les_voix_entieres`) : pour les huit sons étalés (Aube, Brume, Chœur, Super scie, Pad FM, Bol, Stab quinte, Accordéon), il est plus haut que `P_ECHO`, de 2,3 à 6 dB. Leur version poussée le garde. Un unisson que la règle d'une famille ajoute à un son qui n'en avait pas ne le change pas.

## Ajouter un son (S32 à S34)

1. Écrire `<famille>/<nom>.json` (le nom du fichier est celui du son, sans accents : `nom_de_fichier`), avec ses caractères, sa `note`, ses deux mots en anglais, et sans `ds`. Sans macros : l'étape 3 les pose. Une macro écrite à la main qui fait déjà le rôle d'une molette (`filtre1.coupure`, `reverbe.melange`…) garde son fil et sa course.
2. `--niveler-sons` sur ce fichier : il le réécrit dans sa forme exacte, à la bonne intensité. S'il manque du volume, il le dit.
3. `--recabler-sons` sur ce fichier : ses huit molettes. Il dit ce que ses macros faisaient et que la règle ne reprend pas, et une molette muette ou trop forte.
4. `--mesurer-sons mac/sons`, puis le banc de sa famille (`s32`, `s33`, `s34`).
5. Écouter : `--ecouter-sons`, ou `make -C mac ecoute`.

Un son qui a une Largeur dans sa chaîne se nivelle à sa sortie ; sinon, au volume de son ampli ; un kit, au volume de ses fûts.

## Les huit molettes (S212)

**Les mêmes sur les 294 sons, dans le même ordre** : Cutoff, Reso, Drive, Noise, Vibrato, Decay, Width, Space ; sur un kit : Tune, Tone, Drive, Noise, Snap, Decay, Width, Space. Ce que mène chacune, en tableau : `mac/app/src/modele/LISEZMOI.md`, « La règle ». Au repos, le son ne dépend pas d'elles (sous −120 dB) : un son recâblé sonne comme avant.

- **Les sons de la DS et leurs versions poussées** : la règle les pose (`poser_les_huit`, `mac/moteur/src/outils/huit.cpp`), `--sons` les refait.
- **Les sons écrits à la main** : `--recabler-sons`. Une macro qui faisait déjà le rôle d'une molette, dans le même sens, garde son fil et sa course ; l'écho d'un son qui avait sa macro à lui rejoint sa pièce, dans Space ; le reste suit la règle. Un son qui a déjà les huit ne bouge pas.
- **Le volume rattrape** ce qu'une molette ôte ou ajoute : un fil de la même macro vers `ampli.volume`, mesuré à chaque bout (`equilibrer`). Plus faible, le son revient à sa place ; plus fort, il garde 2 LU. Quand le volume est au bout de sa course, c'est celle de la molette qui raccourcit, d'un quart à la fois.
- **Ces retraits s'additionnent** : les huit ensemble ne retirent jamais plus des trois quarts du volume (de la moitié, à un fût), sinon le son se tairait. Celle qui retire le plus prend alors une course plus courte ; de même si, toutes à fond, la crête passe 5,5 dB. Les essais `huit_ensemble_ne_font_pas_taire_un_son` et celui de `macros.test.ts` le lisent dans les fichiers. Un fil vers `ampli.volume` ajouté à la main compte aussi.
- **Deux sons ont un « Decay » trop faible pour le juge** : Guiro (son enveloppe tourne en boucle, et la longueur ne mène pas une boucle : S202) et Murmure (elle change la première centaine de millisecondes après la note, peu le moment où le son passe sous −40 dB). Quand la voix ne peut pas s'allonger, la molette mène aussi la durée de la Réverbe du son.
- **Le juge** (`juger_la_molette`), le même pour l'outil et pour les bancs : la phrase, une molette à un bout, contre le son au repos. Elle doit changer ce que dit son nom : le timbre ou le volume au fil du temps (Cutoff, Reso, Drive, Noise, Vibrato, Tune, Tone, Snap, Space), la largeur de deux points (Width), la durée d'une note lâchée, ×1,3 d'un bout à l'autre (Decay). Et rester à ±3 LU, sous 0 dB ; Decay excepté, dont c'est le métier de changer l'intensité. Un envoi se juge avec un Écho et une Réverbe sur les deux retours.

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

| Famille     | Sons | Les ingrédients, du premier servi au dernier                                                                                                          |
| ----------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nappes      | 8    | halo (table Harmoniques, qui bouge ; Voyelles pour Chœur), réverbe Salle 2,4 s, largeur, second filtre (bande ; formant pour Chœur), chorus, exciteur |
| Basses      | 9    | exciteur, second filtre (bande à 700 Hz), halo à l'unisson, largeur au-dessus de 110 Hz, saturation Bande, réverbe Pièce au-dessus de 300 Hz          |
| Claviers    | 10   | unisson (une voix de chaque côté), halo (table Verre), réverbe Plaque 1,4 s, largeur, saturation Lampe, exciteur, chorus                              |
| Solos       | 12   | halo (scie), écho croisé de 3 pas, second filtre (bande à 1,8 kHz), largeur, réverbe Plaque 1,3 s, saturation Lampe, exciteur                         |
| Cloches     | 6    | unisson, halo (table Cloche), réverbe Nef 3,4 s, largeur, phaser lent, exciteur                                                                       |
| Percussions | 8    | exciteur, saturation Lampe, largeur, réverbe Pièce 0,45 s                                                                                             |
| Bruitages   | 4    | largeur, réverbe Nef 3 s, phaser lent, écho de 6 pas, exciteur                                                                                        |

- **Le halo** : le troisième oscillateur, que la DS n'a pas, une octave au-dessus et loin derrière, à plusieurs voix étalées en stéréo.
- **L'unisson** ne va qu'aux sons à un seul oscillateur ou en FM : deux oscillateurs déjà désaccordés battraient autrement.
- **La largeur** fabrique un côté avec le milieu retardé : il s'annule en mono. Un son déjà stéréo garde le sien, un peu plus écarté. C'est aussi à sa sortie que se règle le niveau.
- `osc.fin` à −2,09 centièmes et le `palier` de 0,98 ms de l'import sont gardés : le son poussé est au diapason de la console, avec ses attaques.

## Mesuré

`atelier-essais --banc sons_tous`, le 25 décembre 2026, avec les huit molettes (S212). **Les 265 sons sont sains** (ni silence, ni valeur folle, vraie crête sous 0 dB) et **les 57 poussés tiennent toutes leurs visées**. (Les seize d'après, huit sons de la DS et leurs versions poussées, ont été faits le 26 décembre par les mêmes règles : aucun hors des visées, d'après l'outil ; le banc entier n'a pas été repassé.) Au pire de chaque famille ; le timbre est la moyenne des écarts par tiers d'octave, le côté ce que gagne sa part dans la puissance (médianes) :

| Famille     | Intensité, importés (LUFS) | Intensité, poussés | Hauteur        | Niveau  | Enveloppe | Timbre | Côté  |
| ----------- | -------------------------- | ------------------ | -------------- | ------- | --------- | ------ | ----- |
| Nappes      | −23,0 à −22,9              | −23,4 à −22,3      | 1,38 c         | 0,45 dB | 0,90 dB   | 1,3 dB | +13 % |
| Basses      | −23,0                      | −23,4 à −23,0      | 1,43 c         | 0,45 dB | 0,90 dB   | 1,4 dB | +1 %  |
| Claviers    | −23,0                      | −23,4 à −22,2      | 1,24 c         | 0,45 dB | 0,90 dB   | 2,4 dB | +33 % |
| Solos       | −23,0                      | −23,1 à −22,4      | 0,75 c         | 0,45 dB | 0,90 dB   | 1,4 dB | +10 % |
| Cloches     | −23,0 à −22,8              | −23,9 à −22,7      | 0,33 c         | 0,45 dB | 0,90 dB   | 5,7 dB | +42 % |
| Percussions | −23,8 à −23,0              | −23,5 à −22,2      | – (trop brefs) | 0,45 dB | 0,90 dB   | 1,6 dB | +9 %  |
| Bruitages   | −23,0                      | −23,4 à −22,8      | 0,09 c         | 0,44 dB | 0,90 dB   | 2,7 dB | +24 % |

**Sept sons poussés ont à peine changé** (moins de 1 dB de timbre et de 5 % de côté, ou tout près) : Basse acide, Basse FM, Contrebasse, Clavinet, 8 bits, Accordéon, Conga. Leur niveau ou leur enveloppe sortent des visées dès la petite dose de presque chaque ingrédient (Basse acide : l'exciteur à 17 %, ni halo ni second filtre). Il leur reste surtout une pièce ou un écho. Les pousser vraiment demanderait de lâcher une visée, à l'oreille : l'enveloppe, ou le niveau sur C5 pour une basse.

La fabrication dit, son par son, la dose de chaque ingrédient. Les visées laissent passer le second filtre dans 17 sons sur 29, la saturation dans 14 sur 39 (elle tasse le son, donc son enveloppe).

## Basses, solos, voix (S33)

Des sons neufs, écrits pour ce que la DS n'a pas. Chacun se juge par `atelier-essais --banc s33` (`S33_SONS=basses/bitume,voix/moine` : seulement ceux-là) : sa hauteur, ses huit molettes d'un bout à l'autre, ce qu'il perd en mono, le côté de ses graves, ce que mènent la vélocité, la molette et le toucher, son coût, son voisin le plus proche sur la carte.

Ce qu'il a fallu apprendre, et qui sert à un autre son :

- **Une macro garde le niveau** (`--recabler-sons` s'en charge depuis S212). Un filtre qui se ferme, une distorsion qu'on pousse, une réverbe qu'on noie changent le volume de 3 à 10 LU. Un fil de la même macro vers `ampli.volume` le rattrape ; quand elle va des deux côtés, il y en a deux, l'un borné par `fil.minimum`, l'autre par `fil.maximum`, au volume du son.
- **Ces bornes sont au volume du son** : `--niveler-sons` change `ampli.volume` d'un son sans Largeur, pas ses bornes. Mettre une Largeur dans la chaîne (le niveau se règle alors à sa sortie), ou reposer les bornes après avoir nivelé.
- **Un effet entend le son après l'ampli**, à −20 dB environ : une saturation y demande 12 dB de gain et plus. Régler `ampli.volume` haut (30 à 40 %) et laisser la Largeur redescendre.
- **La torsion Courbure laisse une composante continue** (jusqu'à −11 dB sous le son) ; la Largeur, non.
- **Une voix** : une scie adoucie par le premier filtre (la glotte), puis le Formant en série, à 85 ou 95 % de mélange. Ses formants ne bougent pas avec la note : c'est ce qui fait une bouche. `filtre2.env`, avec une enveloppe du filtre tenue à 100 %, les décale tous ensemble : la taille de la personne. La table Voyelles, elle, monte avec la note : une voix de dessin animé.
- **Une syllabe** : `env_mod` mène `filtre2.voyelle`, et la hauteur de quelques centièmes par-dessous.

## Les sons neufs de S34

Écrits à la main, puis nivelés par `--niveler-sons` : 10 percussions, 6 bruitages, 16 textures, 8 kits. (Treize kits de plus depuis le 30 décembre 2026, choisis à l'oreille par l'utilisateur parmi vingt-six : ils sont partis des sons de batterie de la fabrique de la DS, mis en couches. Certains viennent d'un son que la DS n'a plus : `fut.modele` y nomme son plus proche voisin, ce sont les couches qui sonnent. Ils se changent à la main, puis `--niveler-sons` et `--recabler-sons` sur le fichier, `--mesurer-sons` et `--mesurer-futs`.) Aucun n'a été écouté : chacun part d'une intention (sa description) et se juge à la mesure.

### Percussions

| Son     | Description          | Attaque | Durée  | Brillance | Largeur | Intensité | Ce que la DS n'a pas                                                      |
| ------- | -------------------- | ------- | ------ | --------- | ------- | --------- | ------------------------------------------------------------------------- |
| Acier   | sheet steel, singing | 0 ms    | 448 ms | 561 Hz    | 19,3 %  | −23,0     | table Cloche, troisième oscillateur, l’octave qui s’ouvre après l’attaque |
| Caillou | stone, dry           | 0 ms    | 48 ms  | 2589 Hz   | 14,3 %  | −23,0     | Résonateur (barre)                                                        |
| Cajon   | box, woody           | 0 ms    | 104 ms | 975 Hz    | 4,2 %   | −23,0     | deux filtres côte à côte, le grave et le bois                             |
| Goutte  | water, rising        | 0 ms    | 304 ms | 559 Hz    | 3,3 %   | −23,0     | une attaque de hauteur creusée ; Tube et Écho en réserve                  |
| Guiro   | wood, scraped        | 24 ms   | 312 ms | 4823 Hz   | 20,1 %  | −23,0     | une enveloppe en boucle (28 ms) : une dent par tour                       |
| Maracas | seeds, shaken        | 32 ms   | 104 ms | 7898 Hz   | 26,6 %  | −23,0     | une attaque creusée, des Grains de 7 ms                                   |
| Ressort | springy, limping     | 0 ms    | 600 ms | 565 Hz    | 9,8 %   | −23,0     | filtre Peigne, LFO dont la vitesse change, réverbe Ressort                |
| Tabla   | skin, bending        | 0 ms    | 256 ms | 496 Hz    | 0,2 %   | −23,0     | une montée de hauteur creusée, puis le Résonateur (membrane)              |
| Taïko   | huge, skin           | 0 ms    | 840 ms | 115 Hz    | 1,3 %   | −23,0     | Résonateur (membrane, suit la note), réverbe Salle                        |
| Tôle    | iron, crumpled       | 0 ms    | 376 ms | 1478 Hz   | 23,9 %  | −23,0     | Anneau inharmonique à côté de celui des oscillateurs, Distorsion          |

### Bruitages

| Son     | Description          | Attaque | Durée   | Brillance | Largeur | Intensité | Ce que la DS n'a pas                                                |
| ------- | -------------------- | ------- | ------- | --------- | ------- | --------- | ------------------------------------------------------------------- |
| Chute   | plunging, bottomless | 0 ms    | 2008 ms | 414 Hz    | 8,4 %   | −23,0     | 44 demi-tons de chute sur une courbe tenue, réverbe Nef             |
| Impact  | huge, distant        | 0 ms    | 1984 ms | 225 Hz    | 12,2 %  | −23,0     | réverbe Nef, saturation Bande                                       |
| Montée  | tense, rising        | 848 ms  | 1456 ms | 302 Hz    | 25,2 %  | −23,0     | un LFO qui accélère, un second filtre qui monte derrière le premier |
| Radio   | searching, crackling | 64 ms   | 1056 ms | 3017 Hz   | 0,1 %   | −23,0     | bruit en bande mené par un LFO au hasard, Bits                      |
| Sonar   | underwater, far      | 0 ms    | 3064 ms | 783 Hz    | 13,3 %  | −23,0     | Écho de six pas qui dérive, réverbe Nef                             |
| Turbine | machine, at speed    | 176 ms  | 1400 ms | 1265 Hz   | 27,8 %  | −23,0     | LFO dessiné, table Impulsion, Résonateur (tube), Rotatif            |

### Textures

| Son       | Description       | Attaque | Durée   | Brillance | Largeur | Intensité | Ce que la DS n'a pas                                                 |
| --------- | ----------------- | ------- | ------- | --------- | ------- | --------- | -------------------------------------------------------------------- |
| Abysse    | deep, sunken      | 752 ms  | 3528 ms | 98 Hz     | 5,5 %   | −23,0     | table Harmoniques à deux voix étalées, Nef de douze secondes         |
| Blizzard  | whistling, icy    | 752 ms  | 1552 ms | 6451 Hz   | 44,9 %  | −23,0     | deux bandes résonantes côte à côte, chacune son LFO                  |
| Boréale   | light, rippling   | 824 ms  | 2704 ms | 1231 Hz   | 34,7 %  | −23,0     | deux tables Harmoniques qui se croisent, Phaser à douze étages       |
| Braise    | warm, crackling   | 400 ms  | 1440 ms | 4640 Hz   | 26,1 %  | −23,0     | deux filtres côte à côte : le feu, les craquements                   |
| Caverne   | drops, deep       | 0 ms    | 2272 ms | 706 Hz    | 34,7 %  | −23,0     | boucle, Résonateur (membrane), Nef de sept secondes                  |
| Éole      | wind, singing     | 800 ms  | 2472 ms | 2593 Hz   | 35,5 %  | −23,0     | un bruit rose dans un Résonateur (corde) qui suit la note            |
| Essaim    | tight, swarming   | 992 ms  | 1272 ms | 1681 Hz   | 42,5 %  | −23,0     | onze voix dont l’écart respire                                       |
| Grillons  | night, chirping   | 792 ms  | 2528 ms | 2341 Hz   | 5,7 %   | −23,0     | LFO dessinés, Hachoir libre                                          |
| Lave      | thick, stirring   | 304 ms  | 1472 ms | 169 Hz    | 0,3 %   | −23,0     | table Résonance tordue (Courbure) par des LFO lents                  |
| Mobile    | bars, in the wind | 0 ms    | 1112 ms | 1056 Hz   | 39,6 %  | −23,0     | une mélodie de huit marches dessinée dans un LFO, Résonateur (barre) |
| Mosaïque  | shards, in pieces | 984 ms  | 2640 ms | 1105 Hz   | 37,6 %  | −23,0     | tables Verre et Cloche, Grains à l’octave, à l’endroit et à l’envers |
| Pluie     | drops, dense      | 744 ms  | 1880 ms | 1790 Hz   | 45,8 %  | −23,0     | enveloppe en boucle et LFO au hasard au même pas, puis des Grains    |
| Rouille   | iron, creaking    | 216 ms  | 1728 ms | 580 Hz    | 17,2 %  | −23,0     | torsion Synchro, Anneau, réverbe Ressort                             |
| Sable     | dry, flowing      | 776 ms  | 2000 ms | 4857 Hz   | 43,2 %  | −23,0     | Grains de 11 ms sur un bruit rose                                    |
| Satellite | signals, lost     | 48 ms   | 4528 ms | 1822 Hz   | 31,4 %  | −23,0     | signaux dessinés dans un LFO, Bits, Écho de sept pas                 |
| Tuyaux    | hollow, breathing | 672 ms  | 2280 ms | 839 Hz    | 38,7 %  | −23,0     | enveloppes en boucle (2,1 s), Résonateur (tube)                      |

**Une texture se juge sur dix secondes tenues**, pas sur une. `duree` dit ici combien de temps elle s'éteint après une note d'une seconde, rien de sa vie. Le banc de S34 mesure : quand elle est pleine (à 3 dB de son plus fort), de combien bougent son volume et le centre de son spectre d'un quart de seconde à l'autre, ce qui sépare deux de ses instants à deux secondes d'écart (le renouveau : un son figé donnerait 0), et sa queue.

| Texture   | Pleine en | Volume  | Couleur    | Renouveau | Queue  |
| --------- | --------- | ------- | ---------- | --------- | ------ |
| Abysse    | 1,00 s    | ±1,8 dB | ±0,08 oct. | 3,3 dB    | 1,50 s |
| Blizzard  | 9,00 s    | ±2,1 dB | ±0,28 oct. | 5,0 dB    | 0,50 s |
| Boréale   | 7,75 s    | ±3,0 dB | ±0,47 oct. | 8,3 dB    | 1,50 s |
| Braise    | 8,25 s    | ±6,0 dB | ±1,35 oct. | 8,9 dB    | 0,50 s |
| Caverne   | 0,00 s    | ±5,7 dB | ±0,39 oct. | 7,8 dB    | 3,00 s |
| Éole      | 1,25 s    | ±1,7 dB | ±0,81 oct. | 7,4 dB    | 1,00 s |
| Essaim    | 0,75 s    | ±1,4 dB | ±0,22 oct. | 2,6 dB    | 0,50 s |
| Grillons  | 0,75 s    | ±2,7 dB | ±0,12 oct. | 3,3 dB    | 1,25 s |
| Lave      | 1,75 s    | ±2,3 dB | ±0,19 oct. | 6,3 dB    | 0,50 s |
| Mobile    | 0,00 s    | ±6,6 dB | ±0,29 oct. | 7,3 dB    | 0,50 s |
| Mosaïque  | 1,00 s    | ±0,9 dB | ±0,31 oct. | 4,4 dB    | 2,00 s |
| Pluie     | 1,75 s    | ±2,8 dB | ±0,25 oct. | 6,5 dB    | 0,75 s |
| Rouille   | 0,25 s    | ±2,4 dB | ±0,72 oct. | 6,7 dB    | 0,75 s |
| Sable     | 0,75 s    | ±3,1 dB | ±0,46 oct. | 5,8 dB    | 0,75 s |
| Satellite | 0,25 s    | ±0,7 dB | ±0,26 oct. | 7,3 dB    | 3,50 s |
| Tuyaux    | 0,75 s    | ±5,0 dB | ±0,22 oct. | 2,3 dB    | 0,75 s |

### Kits

Huit fûts chacun, tous des modèles de l'Atelier. Le nombre : le niveau du fût, en LU contre le kick du même kit, frappé seul chaque demi-seconde à la vélocité 110. Charley et Ouvert sont toujours du groupe 1 : l'un étouffe l'autre.

| Kit                          | Kick     | Caisse     | Charley    | Ouvert     | Clap      | Tom        | Perc        | Ride       |
| ---------------------------- | -------- | ---------- | ---------- | ---------- | --------- | ---------- | ----------- | ---------- |
| Béton (hard, crushed)        | Tôle     | Ruelle 0   | Fil −11    | Rouille −9 | Gifle −2  | Sol −2     | Bloc −9     | Crash −9   |
| Cabane (wood, dry)           | Carton   | Planche −1 | Verre −14  | Soie −13   | Doigts −4 | Tambour −2 | Bois −4     | Cloche −14 |
| Crypte (stone, immense)      | Tonnerre | Ruelle −1  | Verre −13  | Marée −11  | Foule −5  | Sol −2     | Goutte −8   | Gong −8    |
| Forge (anvil, sparks)        | Tôle     | Acier −1   | Verre −12  | Rouille −9 | Gifle −4  | Laser −3   | Cencerro −5 | Gong −7    |
| Néon (electric, crisp)       | Cœur     | Acier −1   | Fil −11    | Long −9    | Gifle −1  | Laser −3   | Bloc −6     | Disque −10 |
| Orage (heavy, rumbling)      | Tonnerre | Planche −2 | Vapeur −13 | Marée −9   | Foule −5  | Tambour −2 | Goutte −9   | Crash −7   |
| Poussière (worn, old record) | Carton   | Papier −1  | Sable −9   | Rouille −9 | Salle −5  | Peau −3    | Cencerro −8 | Crash −9   |
| Velours (felted, warm)       | Cœur     | Papier −2  | Sable −12  | Soie −11   | Doigts −6 | Peau −3    | Goutte −8   | Disque −10 |

| Kit       | Durée d'un fût | Brillance | Crête   | Intensité |
| --------- | -------------- | --------- | ------- | --------- |
| Béton     | 248 ms         | 2293 Hz   | −5,2 dB | −23,0     |
| Cabane    | 76 ms          | 4165 Hz   | −0,4 dB | −23,8     |
| Crypte    | 736 ms         | 1154 Hz   | −5,0 dB | −23,0     |
| Forge     | 196 ms         | 1799 Hz   | −4,1 dB | −23,0     |
| Néon      | 192 ms         | 2899 Hz   | −3,5 dB | −23,0     |
| Orage     | 348 ms         | 1020 Hz   | −4,6 dB | −23,0     |
| Poussière | 148 ms         | 3012 Hz   | −2,5 dB | −23,0     |
| Velours   | 164 ms         | 2168 Hz   | −2,4 dB | −23,0     |

Deux choses propres aux kits, dans l'outil : `--niveler-sons` monte tous les fûts d'autant et s'arrête quand le plus haut est à 100 % (l'équilibre ne bouge pas) ; l'attaque et la durée d'un kit sont celles de son fût du milieu, frappé seul (celles de sa phrase le mettraient parmi les nappes sur la carte).

**Un kit qui a des sons de la DS tels quels** (`fut.modele` de 0 à 3, `fut.couches` et `fut.ds_couleur` à 0) : le moteur les joue au niveau de la console, sans leur `fut_couleur.volume` (S35). `--niveler-sons` compte un tel fût comme à 100 %. S'il doit baisser, il lui pose `fut.ds_couleur` à 1, pour que son volume agisse. S'il porte la saturation, l'écrasement, les graves ou les aigus de ses couches, il pose aussi `fut_couleur.actif` à 0 : ces réglages restent écrits, et on n'entend que le son de la console, plus bas. S'il faudrait monter, le kit reste comme il est et la commande dit ce qui manque : la console n'a rien au-dessus de 100 %. Pour monter un tel fût : `fut.ds_volume`.

### Les juger

```sh
mac/build/moteur/atelier-essais --banc s34                        # les quarante, trois fils : plusieurs minutes
S34_SONS=pluie,impact mac/build/moteur/atelier-essais --banc s34   # seulement ceux-là
```

Pour chaque son : ses mesures, ce que change chacune de ses huit molettes d'un bout à l'autre (« Les huit molettes », plus haut), ce qu'il perd en mono, le son dont il est le plus près, sa hauteur s'il est accordé, son coût. Une molette qui ne fait pas ce que dit son nom, ou qui sort le son de ±3 LU, est un échec.

**Le coût**, sur la phrase (jusqu'à neuf voix à la fois, relâches comprises), en part d'un cœur, moteur vide déduit et machine chargée : Boréale 15 %, Abysse 15 %, Chute 14 %, Blizzard 13 %, Lave et Rouille 13 %, Turbine 12 % ; le kit le plus lourd, Poussière, 11 % ; les autres de 5 à 11 %.

**Où mettre la Largeur.** `--niveler-sons` règle le niveau à sa sortie, où qu'elle soit dans la chaîne : `effet()` de `fabriquer_sons.cpp` rend l'effet déjà présent (corrigé par S32). Avant, une Largeur placée après des Grains ou un Anneau n'était pas trouvée : l'outil en ajoutait une seconde en tête, tous les effets reculaient d'un emplacement et les macros visaient à côté. Le signe, si cela revenait : une macro vers un effet qui ne fait plus rien.

## Pas vérifié

**L'écoute.** Ces règles sont réglées à la mesure : elle dit qu'un son poussé reste à sa hauteur, à son niveau, dans son enveloppe, et qu'il a changé de timbre ou de largeur. Elle ne dit pas s'il est plus beau. Les sons de S34 non plus n'ont été écoutés par personne : leurs spectres et leurs volumes suivent leur description, c'est tout ce qu'on en sait.
