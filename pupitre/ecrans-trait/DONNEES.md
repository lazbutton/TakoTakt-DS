# Le Pupitre : ce que l’app envoie

Fabriqué par `node donnees.mjs` d’après la `FICHE` de chaque écran. C’est l’app qui dessine : ces données lui servent à elle, rien d’autre ne passe sur le câble que l’image finie.

**Les noms** (son, piste, scène, morceau, plugin, réglage) passent d’abord par `court()` de `lettres.js` : des capitales sans accent, douze signes au plus, coupés au mot. « Moon (And It Went Like) » devient MOON, « Piano élec. » PIANO ELEC.

## `iris` — SOUND · TONE — l’iris d’un objectif

Page : SOUND · TONE. Une image : 2388 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. CUTOFF | 0 à 100 | macro 1 de la piste choisie | revient à la valeur du son |
| 2. RESO | 0 à 100 | macro 2 de la piste choisie | revient à la valeur du son |
| 3. DRIVE | 0 à 100 | macro 3 de la piste choisie | revient à la valeur du son |
| 4. NOISE | 0 à 100 | macro 4 de la piste choisie | revient à la valeur du son |

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du son | quand il change |
| `piste` | le nom de la piste choisie | quand elle change |
| `t` | les notes de la piste (l’iris respire à chacune) | message note_jouee |

## `diapason` — SOUND · BODY — un diapason

Page : SOUND · BODY. Une image : 1549 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. VIBRATO | 0 à 100 | macro 5 de la piste choisie | revient à la valeur du son |
| 2. DECAY | 0 à 100 | macro 6 de la piste choisie | revient à la valeur du son |
| 3. WIDTH | 0 à 100 | macro 7 de la piste choisie | revient à la valeur du son |
| 4. SPACE | 0 à 100 | macro 8 de la piste choisie | revient à la valeur du son |

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du son | quand il change |
| `piste` | le nom de la piste choisie | quand elle change |
| `t` | les notes de la piste et leur force (chacune frappe le diapason) | message note_jouee |

## `ciel` — SOUND · PICK — une carte du ciel

Page : SOUND · PICK. Une image : 1295 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FAMILY | PADS, BASSES, KEYS, LEADS, BELLS, PERC, FX, TEXTURES, VOICES | la famille de la bibliothèque de sons | revient à la famille du son gardé |
| 2. SOUND | 0 à 11 | le son choisi dans la famille (son rang) | le garder sur la piste |
| 3. VARY | 0 à 9 | la variation du son (0 : l’original) | revient à l’original |
| 4. LEVEL | -60 à 6 | le volume du son, en dB | revient à 0 dB |

| Donnée | Quoi | Quand |
|---|---|---|
| `familles` | les noms des familles et le nombre de sons de chacune | une fois, à l’ouverture |
| `nom` | le nom du son choisi | quand il change |
| `piste` | le nom de la piste qui l’essaie | quand elle change |
| `t` | les notes de la piste (l’étoile scintille à chacune), la position | messages note_jouee et position |

## `spirographe` — SOUND · SOURCE — un spirographe

Page : SOUND · SOURCE. Une image : 1808 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. WAVE | SAW, SQUARE, TRI, SINE, NOISE, TABLE | la forme d’onde de l’oscillateur | revient à SAW |
| 2. UNISON | 1 à 7 | le nombre de voix de l’unisson | revient à 1 |
| 3. DETUNE | 0 à 50 | le désaccord de l’unisson | revient à 0 |
| 4. SUB | 0 à 100 | le niveau du sub, une octave plus bas | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `table` | la place dans la table d’ondes (0 à 1), si l’onde est TABLE | quand elle change |
| `t` | la position du morceau (le crayon fait un tour par mesure) | message position |

## `kaleidoscope` — SOUND · TABLE — un kaléidoscope

Page : SOUND · TABLE. Une image : 2111 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TABLE | VOWELS, GLASS, SHAPES, HARMONICS, RESONANCE, ORGAN, PULSE, BELL | osc.table | la table suivante |
| 2. POSITION | 0 à 100 | osc.position (0 à 1) | revient à 0 |
| 3. WARP | OFF, BEND, FOLD, SYNC, MIRROR, WIDTH | osc.deformation | revient à OFF |
| 4. AMOUNT | 0 à 100 | osc.deformation_dose (0 à 1) | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `onde` | l’onde à cette position, déformée : 32 valeurs, de −1 à 1. Pour l’essai, l’écran la calcule | quand la table, la position ou la déformation change |
| `niveau` | le niveau de la piste, de 0 à 1 | 25 fois par seconde |

## `montagnes` — SOUND · ENV — des montagnes russes

Page : SOUND · ENV. Une image : 1988 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. ATTACK | 0 à 10000 | enveloppe.attaque (ms, exponentiel) | revient à la valeur du son |
| 2. DECAY | 0 à 10000 | enveloppe.declin (ms, exponentiel) | revient à la valeur du son |
| 3. SUSTAIN | 0 à 100 | enveloppe.maintien | revient à la valeur du son |
| 4. RELEASE | 0 à 10000 | enveloppe.relache (ms, exponentiel) | revient à la valeur du son |

| Donnée | Quoi | Quand |
|---|---|---|
| `t` | les notes de la piste, et quand elles se lâchent (les wagons) | message note_jouee |

## `bateau` — SOUND · LFO — un bateau en papier

Page : SOUND · LFO. Une image : 1382 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SHAPE | SINE, TRI, SQUARE, SAW, DOWN, RANDOM, STAIRS | lfo.forme | LFO 1, 2, 3, 4 |
| 2. RATE | 8 BARS, 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | lfo.division, ou lfo.vitesse (0.05 à 20 Hz) s’il n’est pas calé | calé sur le tempo, ou libre |
| 3. DEPTH | 0 à 100 | la quantité de son premier fil | revient à 0 |
| 4. TO | CUTOFF, RESO, PITCH, WAVE, VOLUME, PAN, WIDTH, DRIVE | ce que vise son premier fil | le retirer |

| Donnée | Quoi | Quand |
|---|---|---|
| `phase` | où en est le LFO (0 à 1), sinon calculé d’après la position | message modulations |
| `lfo` | lequel des quatre | quand il change |

## `marionnette` — SOUND · LINK — une marionnette

Page : SOUND · LINK. Une image : 1508 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FROM | LFO 1, LFO 2, FILT ENV, MOD ENV, VELOCITY, NOTE, WHEEL, TOUCH, RANDOM | la source du fil | le fil d’après |
| 2. TO | 10 choix | le réglage que vise le fil | le fil d’avant |
| 3. AMOUNT | -100 à 100 | fil.quantite | revient à 0 |
| 4. CURVE | LIN, EXPO, LOG | fil.courbe | le retirer |

| Donnée | Quoi | Quand |
|---|---|---|
| `source` | la valeur du moment de la source, de −1 à 1 | message modulations |
| `fils` | les fils du son : source, réglage, quantité, courbe | quand l’un change |

## `patineur` — SOUND · VOICE — un patineur et sa trace

Page : SOUND · VOICE. Une image : 1202 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. MODE | POLY, MONO, LEGATO | voix.mode | poly, mono |
| 2. GLIDE | 0 à 5000 | voix.glisse, en ms (exponentiel) | revient à 0 |
| 3. VELO | 0 à 100 | voix.velocite | revient à 100 |
| 4. BEND | 0 à 24 | voix.pitchbend, en demi-tons | revient à 2 |

| Donnée | Quoi | Quand |
|---|---|---|
| `notes` | les dernières notes de la piste : p le pas, n la note, l la durée, f la force | à chaque note |
| `t` | la position | message position |

## `lampions` — SOUND · EFFECTS — une guirlande de huit lampions

Page : SOUND · EFFECTS, SOUND · EFFECTS (kit). Une image : 1868 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SLOT | 1 à 8 | la place choisie | l’allumer, l’éteindre |
| 2. EFFECT | 14 choix | la sorte d’effet de cette place | vider la place |
| 3. AMOUNT | 0 à 100 | le réglage principal de l’effet | revient à la valeur de l’effet |
| 4. MIX | 0 à 100 | la part de l’effet | revient à la valeur de l’effet |

| Donnée | Quoi | Quand |
|---|---|---|
| `chaine` | les huit places : la sorte d’effet (0 : vide), la dose, la part, allumée ou non | quand l’une change |
| `piste` | la piste : son rang, d’où son nom | quand elle change |
| `niveau` | le niveau de la piste, de 0 à 1 | 25 fois par seconde |
| `t` | la position du morceau (le balancement) | message position |

## `parapluie` — DRUMS · KIT — un parapluie sous la pluie

Page : SOUND · KIT (kit). Une image : 2191 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. ENERGY | -50 à 50 | live_dose(13, −1 à 1) | revient à 0, comme c’est écrit |
| 2. FILL | -, 4, 8, 16 | motif.relance | tenu : un fill joue jusqu’à ce qu’on lâche (live_dose 12) |
| 3. TUNE | -24 à 24 | macro 1 du kit | revient à 0 |
| 4. DECAY | 0 à 100 | macro 6 du kit | revient à la valeur du kit |

| Donnée | Quoi | Quand |
|---|---|---|
| `coups` | les coups de chaque fût, et les prochains : le motif, avec ce qu’Energy y ajoute | quand le motif change, puis la position |
| `t` | la position du morceau | message position |

## `verres` — DRUMS · PICK — huit verres sur une tablette

Page : SOUND · PICK (kit). Une image : 1967 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. DRUM | KICK, SNARE, HAT, OPEN, CLAP, TOM, PERC, RIDE | futs.choisi | le faire sonner |
| 2. KIT | TEK, 808, 909, BETON, FORGE, ACID, DUST, GLASS | le modèle de ce fût, pris dans un autre kit | reprendre celui du kit |
| 3. LEVEL | -60 à 6 | le niveau du fût, en dB | le couper, le rendre |
| 4. PAN | -100 à 100 | le panoramique du fût | revient au milieu |

| Donnée | Quoi | Quand |
|---|---|---|
| `futs` | pour chacun des huit fûts : [son kit, son niveau en dB] ; ceux du choisi, et son panoramique, sont dans v | quand l’un d’eux change |
| `kits` | les noms des kits | une fois |
| `coups` | les coups de chaque fût, leur force | message coup_joue |
| `t` | la position du morceau | message position |

## `ciseaux` — SOUND · SAMPLE — des ciseaux dans un ruban

Page : SOUND · SAMPLE (kit). Une image : 1942 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. START | 0 à 100 | sample.debut (0 à 1) | revient à 0 |
| 2. END | 0 à 100 | sample.fin (0 à 1) | revient à 100 |
| 3. WAY | FORWARD, REVERSE | sample.envers | le retourne |
| 4. LEVEL | 0 à 100 | sample.niveau | revient à 100 |

| Donnée | Quoi | Quand |
|---|---|---|
| `forme` | les crêtes du sample entier : 56 valeurs, de 0 à 1 | quand on change de sample |
| `lecture` | où en est la lecture entre les deux coupes, de 0 à 1 ; −1 quand il se tait | 25 fois par seconde |

## `goutte` — DRUM · HIT — une goutte et sa couronne

Page : SOUND · HIT (kit). Une image : 1967 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TUNE | -24 à 24 | l’accord du fût choisi, en demi-tons | revient à 0 |
| 2. TONE | 0 à 100 | le timbre du fût choisi | revient à la valeur du kit |
| 3. DRIVE | 0 à 100 | le mordant du fût choisi | revient à la valeur du kit |
| 4. NOISE | 0 à 100 | le bruit du fût choisi | revient à la valeur du kit |

| Donnée | Quoi | Quand |
|---|---|---|
| `fut` | le rang du fût choisi (son nom : FUTS) | quand il change |
| `coups` | les coups de ce fût, leur force : le dernier et le prochain | quand le motif change, puis la position |
| `t` | la position du morceau | message position |

## `ronds` — DRUM · TAIL — des ronds dans l’eau

Page : SOUND · TAIL (kit). Une image : 2420 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SNAP | 0 à 100 | l’attaque du fût choisi | revient à la valeur du kit |
| 2. DECAY | 0 à 100 | le déclin du fût choisi | revient à la valeur du kit |
| 3. WIDTH | 0 à 100 | la largeur du fût choisi | revient à la valeur du kit |
| 4. SPACE | 0 à 100 | l’espace du fût choisi | revient à la valeur du kit |

| Donnée | Quoi | Quand |
|---|---|---|
| `fut` | le rang du fût choisi (son nom : FUTS) | quand il change |
| `coups` | les coups de ce fût, leur force | quand le motif change |
| `t` | la position du morceau | message position |

## `oiseaux` — STEPS · NOTES — des oiseaux sur les fils

Page : STEPS · NOTES. Une image : 1156 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. STEP | 1 à 16 | le pas choisi ; après 16, la mesure suivante ; s’il porte plusieurs notes, un cran pour chacune, de la plus grave à la plus aiguë | pose une note, ou la retire |
| 2. NOTE | 0 à 127 | note.hauteur | la fait entendre |
| 3. LENGTH | 1 à 16 | note.duree, en pas | revient à 1 pas |
| 4. VELOCITY | 1 à 127 | note.velocite | revient à 100 |

| Donnée | Quoi | Quand |
|---|---|---|
| `notes` | les notes de la mesure montrée : p le pas (0 à 15), n la note, l la durée en pas, f la force (0 à 1) | quand le motif change |
| `rang` | la place de la note choisie dans `notes` ; −1 si le pas est vide | quand on en change |
| `mesure, mesures` | la mesure montrée (1 à 4), et combien le motif en a | quand on en change |
| `gamme` | les notes de la gamme du morceau (0 : C, 11 : B) | quand la tonalité change |
| `t` | la position dans le motif | message position |

## `nid` — STEPS · STEP — un oiseau, de près

Page : STEPS · STEP. Une image : 1756 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. CHANCE | 0 à 100 | note.chance | revient à 100 |
| 2. REPEAT | 1 à 4 | note.repetitions | revient à 1 |
| 3. TIMING | -50 à 50 | note.decalage, en centièmes de pas | revient à 0 |
| 4. GLIDE | OFF, ON | note.glisse | l’allume, l’éteint |

| Donnée | Quoi | Quand |
|---|---|---|
| `step, n, l` | le pas choisi (1 à 16), sa note, sa durée en pas | quand on en change |
| `suivante` | la note qui la suit | quand le motif change |
| `joue` | faux si la chance l’a fait taire cette fois | quand son tour vient |
| `t` | la position dans le motif | message position |

## `flute` — STEPS · CHORDS — une flûte de Pan

Page : STEPS · CHORDS. Une image : 1783 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. CHORD | 1 à 16 | l’accord choisi dans la suite | en ajoute un après ; tenu, le retire |
| 2. ROOT | 12 choix | accord.fondamentale | le fait entendre |
| 3. TYPE | 12 choix | accord.sorte | majeur, mineur |
| 4. INVERSION | 0 à 3 | accord.renversement | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `suite` | les accords de la suite : [fondamentale 0 à 11, sorte, renversement], un par mesure | quand la suite change |
| `coups` | les pas où l’accord est frappé dans la mesure, et leur force | quand le motif change |
| `t` | la position dans la suite | message position |

## `grenouille` — STEPS · ARP — une grenouille sur les nénuphars

Page : STEPS · ARP. Une image : 1449 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. ORDER | UP, DOWN, UP-DOWN, RANDOM, CHORD, PLAYED | arpege.ordre | allume, éteint l’arpège |
| 2. OCTAVES | 1 à 4 | arpege.octaves | revient à 1 |
| 3. STEP | 1/4, 1/8, 1/8 T, 1/16, 1/32 | arpege.pas | revient à 1/16 |
| 4. HUMANIZE | 0 à 100 | arpege.humain | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `tenues` | les notes tenues, dans l’ordre où elles ont été jouées | à chaque note tenue ou lâchée |
| `t` | la position, pour le saut en cours | message position |

## `escargot` — STEPS · PATTERN — un escargot

Page : STEPS · PATTERN, STEPS · PATTERN (kit). Une image : 1407 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. LENGTH | 1 à 64 | la longueur du motif, en pas | la mesure entière suivante : 16, 32, 48, 64 |
| 2. SPEED | 1/4, 1/8, 1/8 T, 1/16, 1/32 | ce que dure un pas | revient à 1/16 |
| 3. SWING | 50 à 75 | le swing de la piste | revient à 50 |
| 4. OCTAVE | -3 à 3 | l’octave de la piste | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `notes` | les pas joués du motif : le pas (0 à 63), la durée en pas, la force (0 à 1) | quand le motif change |
| `t` | la position du morceau, d’où celle du motif | message position |

## `vague` — DRUMS · STEPS — une vague sur l’eau

Page : STEPS · STEPS (kit). Une image : 1530 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. STEP | 1 à 16 | le pas choisi ; plus loin, la mesure d’après | pose le coup, ou le retire |
| 2. DRUM | KICK, SNARE, HAT, OPEN, CLAP, TOM, PERC, RIDE | futs.choisi | le faire sonner |
| 3. VELOCITY | 1 à 127 | la force du coup choisi | revient à 100 |
| 4. ROLLS | 1 à 4 | les coups de cette frappe | revient à 1 |

| Donnée | Quoi | Quand |
|---|---|---|
| `motif` | la mesure montrée : huit fûts, seize pas, une force de 1 à 9 ou un point | quand le motif change, ou la mesure montrée |
| `rolls` | les frappes de plus d’un coup : { « fût-pas » : 2 à 4 } | avec le motif |
| `mesure` | la mesure montrée, et combien le motif en a (4 au plus) | quand elle change |
| `t` | la position du morceau : où est la vague | message position |

## `bougies` — MIX · 1-4, MIX · 5-8 — quatre bougies

Page : MIX · 1-4, MIX · 5-8. Une image : 1387 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. VOLUME 1 | -60 à 6 | volume de la piste 1 (ou 5), en dB | souffle la bougie (coupe la piste), la rallume |
| 2. VOLUME 2 | -60 à 6 | volume de la piste 2 (ou 6), en dB | souffle la bougie (coupe la piste), la rallume |
| 3. VOLUME 3 | -60 à 6 | volume de la piste 3 (ou 7), en dB | souffle la bougie (coupe la piste), la rallume |
| 4. VOLUME 4 | -60 à 6 | volume de la piste 4 (ou 8), en dB | souffle la bougie (coupe la piste), la rallume |

| Donnée | Quoi | Quand |
|---|---|---|
| `premiere` | la page : 0 pour les pistes 1 à 4, 4 pour les pistes 5 à 8 | quand on change de page |
| `pistes` | le nom de chaque piste du morceau, dans l’ordre (huit au plus) | quand la liste change |
| `v` | le volume des quatre pistes de la page, en dB | quand il change |
| `coupees` | les quatre pistes de la page : coupée ou non | quand cela change |
| `niveaux` | le niveau de chaque piste de la page, après son volume, de 0 à 1 | 25 fois par seconde |

## `phare` — MIX · SPACE — un phare, la nuit

Page : MIX · SPACE. Une image : 1203 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. PAN | -100 à 100 | panoramique de la piste choisie | revient au milieu |
| 2. WIDTH | 0 à 200 | largeur de la piste choisie | revient à 100 |
| 3. ECHO | 0 à 100 | départ de la piste vers l’écho | revient à 0 |
| 4. REVERB | 0 à 100 | départ de la piste vers la réverbe | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste choisie | quand elle change |
| `force` | son niveau, de 0 à 1 (la lanterne brille) | 25 fois par seconde |
| `t` | la position du morceau (les éclats avancent au temps) | message position |

## `plafond` — MIX · MASTER — un ballon sous un plafond

Page : MIX · MASTER. Une image : 1441 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. VOLUME | -60 à 6 | volume général, en dB | revient à 0 |
| 2. CEILING | -12 à 0 | plafond du limiteur, en dB | revient à −0.3 |
| 3. ECHO | -60 à 6 | volume du retour d’écho, en dB | coupe le retour, le remet |
| 4. REVERB | -60 à 6 | volume du retour de réverbe, en dB | coupe le retour, le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | le volume, le plafond, les volumes des deux retours, en dB | quand ils changent |
| `niveaux` | les niveaux avant leur volume, de 0 à 1 : la sortie, l’écho, la réverbe | 25 fois par seconde |
| `t` | la position du morceau (les fils se balancent) | message position |

## `bras-mixage` — MIX · ALL — la pieuvre en chandelier

Page : MIX · ALL. Une image : 1752 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TRACK | CHORDS, BASS, ARP, MELODY, DRUMS, VOICE, PERC, NOISE | la piste choisie | coupe la piste, ou la rallume |
| 2. VOLUME | -60 à 6 | mixage.volume de la piste choisie, en dB | revient à 0 dB |
| 3. PAN | -100 à 100 | mixage.pano de la piste choisie | revient au milieu |
| 4. ALL | -12 à 12 | tous les volumes ensemble, en dB | revient à 0 dB |

| Donnée | Quoi | Quand |
|---|---|---|
| `noms` | les noms des pistes, huit au plus | quand l’une change |
| `volumes` | le volume de chaque piste, en dB | quand l’un change |
| `panos` | le pano de chaque piste, de −100 à 100 | quand l’un change |
| `coupees` | pour chaque piste : coupée ou non | quand l’une change |
| `niveaux` | le niveau de chaque piste | à chaque image |

## `mobile` — LIVE · EFFECTS — un mobile

Page : LIVE · EFFECTS. Une image : 2096 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FILTER | 0 à 100 | live_dose(0, 0 à 1) | revient à zéro |
| 2. ECHO | 0 à 100 | live_dose(1, 0 à 1) | revient à zéro |
| 3. REVERB | 0 à 100 | live_dose(2, 0 à 1) | revient à zéro |
| 4. DIST | 0 à 100 | live_dose(3, 0 à 1) | revient à zéro |

| Donnée | Quoi | Quand |
|---|---|---|
| `scene` | le nom de la scène qui joue | quand elle change |
| `suite` | le nom de la scène qui vient | quand elle change |
| `reste` | les mesures avant elle | à chaque mesure |
| `t` | la position du morceau (le temps de la mesure, le balancement) | message position |

## `roue` — LIVE · SCENES — une grande roue

Page : LIVE · SCENES. Une image : 2050 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. NEXT | INTRO, VERSE, BUILD, DROP, BREAK, RISE, PEAK, OUTRO | la scène qui suit | la lancer |
| 2. WHEN | BAR, 4 BARS, END | quand elle part | revient à END |
| 3. BARS | 1 à 64 | scene.mesures, celle qui joue | revient à 16 |
| 4. ENERGY | -50 à 50 | l’énergie de la batterie dans la scène qui joue | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `noms` | le nom des scènes, huit au plus, dans l’ordre | quand la liste change |
| `joue` | le rang de la scène qui joue | quand elle change |
| `fait` | les mesures déjà jouées de cette scène | message position |
| `t` | la position du morceau, et les coups du kick (les ampoules, la cabine qui attend) | message position |

## `bras-pistes` — LIVE · TRACKS — la pieuvre, un bras par piste

Page : LIVE · TRACKS. Une image : 1755 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TRACK | CHORDS, BASS, ARP, MELODY, DRUMS, VOICE, PERC, NOISE | la piste choisie | coupe la piste, ou la rallume |
| 2. LEVEL | -60 à 6 | mixage.volume de la piste choisie, en dB | revient à 0 dB |
| 3. SOLO | OFF, ON | mixage.solo de la piste choisie | écoute cette piste seule, ou toutes |
| 4. ARMS | 1 à 8 | combien de pistes jouent, dans leur ordre ; les suivantes sont coupées | toutes |

| Donnée | Quoi | Quand |
|---|---|---|
| `noms` | les noms des pistes, huit au plus : leur nombre dit combien de bras se tendent | quand l’une change |
| `coupees` | pour chaque piste : coupée ou non | quand l’une change |
| `niveaux` | le niveau de chaque piste (la danse des bras) | à chaque image |
| `kick` | l’âge du dernier kick (elle bat la mesure de la tête) | à chaque coup |

## `ruban` — LIVE · HOLD — un ruban

Page : LIVE · HOLD. Une image : 1438 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. ROLL | 0 à 100 | le roulement | tenue enfoncée et tournée ; lâchée, revient à zéro |
| 2. FREEZE | 0 à 100 | le gel de la réverbe | tenue enfoncée et tournée ; lâchée, revient à zéro |
| 3. CHOP | 0 à 100 | le hachoir | tenue enfoncée et tournée ; lâchée, revient à zéro |
| 4. INFINITE | 0 à 100 | l’écho sans fin | tenue enfoncée et tournée ; lâchée, revient à zéro |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | la dose des quatre effets tenus ; zéro : lâché | à chaque cran, et quand on lâche |
| `niveau` | le niveau de la sortie (l’ondulation) | à chaque image |
| `t` | la position du morceau (les boucles, les tirets) | message position |

## `ruban2` — LIVE · HOLD 2 — un ruban qui se défait

Page : LIVE · HOLD 2. Une image : 968 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. BREAK | 0 à 100 | la coupure | tenue enfoncée et tournée ; lâchée, revient à zéro |
| 2. BITS | 0 à 100 | les bits | tenue enfoncée et tournée ; lâchée, revient à zéro |
| 3. FLANGER | 0 à 100 | le flanger | tenue enfoncée et tournée ; lâchée, revient à zéro |
| 4. GRAINS | 0 à 100 | les grains | tenue enfoncée et tournée ; lâchée, revient à zéro |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | la dose des quatre effets tenus ; zéro : lâché | à chaque cran, et quand on lâche |
| `niveau` | le niveau de la sortie (l’ondulation) | à chaque image |
| `t` | la position du morceau (le peigne, les grains) | message position |

## `aurore` — LIVE · VIEW — une aurore boréale

Page : LIVE · VIEW. Une image : 2826 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `spectre` | le spectre de la sortie en trente-deux bandes, de 40 Hz à 16 kHz, en octaves égales, chacune de 0 à 1 (la démonstration le calcule d’après les notes et les coups) | 25 fois par seconde |
| `t` | la position du morceau : les rideaux dérivent avec elle | message position |

## `metronome` — SONG · TIME — un métronome

Page : SONG · TIME. Une image : 1446 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TEMPO | 40 à 240 | morceau.tempo | taper le tempo |
| 2. SWING | 50 à 75 | morceau.swing | revient à 50, droit |
| 3. KEY | 12 choix | morceau.tonique | revient à C |
| 4. SCALE | MAJOR, MINOR, DORIAN, PHRYGIAN, LYDIAN, MIXOLYD., HARM. MIN. | morceau.gamme | majeur, mineur |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | le tempo, le swing, la tonique, la gamme | quand ils changent |
| `t` | la position du morceau (le bras est à un bout à chaque temps) | message position |

## `disques` — SONG · OPEN — une étagère de disques

Page : SONG · OPEN. Une image : 2603 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SONG | 0 à 14 | le rang du morceau dans la liste triée | l’ouvrir |
| 2. SORT | RECENT, NAME, TEMPO | l’ordre de la liste ; le morceau choisi reste le même | revient à RECENT |
| 3. sans rôle | | | |
| 4. sans rôle | | | |

| Donnée | Quoi | Quand |
|---|---|---|
| `morceaux` | les morceaux du dossier, du plus récent au plus ancien : le nom, le tempo, la tonalité, la durée en minutes ; quinze à la fois, autour du choisi | à l’ouverture de l’écran |
| `ouvert` | le nom du morceau ouvert | quand il change |
| `t` | le temps : le disque tourne au tempo du morceau choisi | l’app compte |

## `gue` — SONG · ARRANGE — un gué

Page : SONG · ARRANGE. Une image : 1375 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. PLACE | 1 à 16 | la place choisie dans l’arrangement | jouer d’ici |
| 2. SCENE | -, INTRO, VERSE, BUILD, DROP, BREAK, RISE, PEAK, OUTRO | arrangement.scene | l’ajoute, la retire |
| 3. TIMES | 1 à 8 | arrangement.fois | revient à 1 |
| 4. BARS | 1 à 64 | scene.mesures | l’arrondit : 4, 8, 16, 32 |

| Donnée | Quoi | Quand |
|---|---|---|
| `ordre` | l’arrangement : [le rang de la scène, les fois, les mesures], seize places au plus | quand il change |
| `scenes` | les noms des scènes | quand ils changent |
| `ici` | la place qui joue (1 à 16) ; 0 à l’arrêt | quand elle change |
| `fois` | combien de fois elle s’est déjà jouée | à chaque reprise |
| `part` | vrai pendant la dernière mesure de la place : la balle va partir | à la mesure |
| `t` | la position, pour les rebonds | message position |

## `plume` — SONG · NAME — une plume et son encrier

Page : SONG · NAME. Une image : 1153 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. PLACE | 1 à 12 | la lettre qu’on écrit | garde le nom |
| 2. LETTER | 37 choix | nom[place] : espace, A à Z, 0 à 9 | passe à la place suivante |
| 3. CASE | AB, ab | majuscule, minuscule | tout le nom d’un coup |
| 4. WHAT | SONG, SCENE, TRACK, SOUND | ce qu’on nomme : le morceau, la scène, la piste, le son | reprend le nom d’avant |

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom, douze signes au plus | à chaque lettre |
| `t` | la position, pour le balancement | message position |

## `coucou` — SONG · CLOCK — une pendule à coucou

Page : SONG · CLOCK. Une image : 1545 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. CLOCK | INT, EXT | d’où vient l’horloge : du Mac, ou d’une machine branchée | change |
| 2. SEND | OFF, ON | envoyer l’horloge | change |
| 3. OFFSET | -100 à 100 | le décalage de l’horloge envoyée, en ms | revient à 0 |
| 4. OUT | OFF, MIDI | la sortie qui l’envoie | change |

| Donnée | Quoi | Quand |
|---|---|---|
| `t` | la position du morceau | message position |
| `recue` | vrai si une horloge arrive vraiment (EXT) | quand cela change |

## `reverbere` — SONG · SCREEN — un réverbère

Page : SONG · SCREEN. Une image : 1474 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. BRIGHT | 0 à 100 | la lumière de la dalle, du Pupitre | revient à 80 |
| 2. DIM | 0 à 100 | sa lumière au repos | revient à 20 |
| 3. SLEEP | 1 à 60 | les minutes avant qu’il s’éteigne | revient à 10 |
| 4. sans rôle | | | |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les trois réglages, gardés par l’app | quand on les change |

## `metro` — SHIFT TENU — un plan de métro

Une image : 1661 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. MODE | SOUND, STEPS, MIX, LIVE, SONG | à elle : quel écran elle dessine | la page d’avant |
| 2. PAGE | 10 choix | à elle ; autant de choix que la ligne a de stations | lecture, arrêt |
| 3. TRACK | CHORDS, BASS, ARP, MELODY, DRUMS | la piste choisie | annuler |
| 4. TEMPO | 40 à 240 | morceau.tempo | la page d’après |

| Donnée | Quoi | Quand |
|---|---|---|
| `pistes` | le nom des huit pistes, et lesquelles sont des kits | quand l’une change |
| `page` | la dernière page de chaque mode : on y revient en changeant de ligne | à elle |
| `t` | la position du morceau | message position |

## `pieuvre` — À L’ALLUMAGE — la pieuvre du logo, l’onde d’un coup

Une image : 946 octets au plus.

## `ficelle` — SANS LE MAC — un téléphone à ficelle

Une image : 1044 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `lien` | 0 : aucun Mac ; 1 : un Mac, l’app fermée ; 2 : l’app répond | elle le sait seule : la prise USB, puis un bonjour de l’app toutes les deux secondes |

## `veille` — AU REPOS — une méduse, la nuit

Une image : 503 octets au plus.

## `ricochets` — EFFECT · ECHO — un galet qui ricoche

Une image : 1898 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TIME | 1 à 4000 | le temps de l’écho, en ms (exponentiel), ou 1/16 à 1/1 s’il suit le tempo | suivre le tempo, ou non |
| 2. FEEDBACK | 0 à 100 | le retour | revient à 0 : une seule répétition |
| 3. DRIFT | 0 à 100 | la dérive de l’écho | revient à 0 |
| 4. MIX | 0 à 100 | la part de l’effet | coupe l’effet, ou le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `mot` | le temps en toutes lettres (1/8) si l’écho suit le tempo ; vide sinon | quand il change |
| `age` | le temps depuis la dernière note de la piste, en pas ; l’essai en lance une par mesure | à chaque note |

## `cathedrale` — EFFECT · REVERB — la nef d’une cathédrale

Une image : 2061 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TYPE | ROOM, CHAMBER, HALL, PLATE, CHURCH, SPRING | la sorte de réverbe | revient à HALL |
| 2. SIZE | 0 à 100 | la taille | revient à la valeur du type |
| 3. DECAY | 0.1 à 30 | le déclin, en secondes (exponentiel) | tenu : le déclin sans fin |
| 4. MIX | 0 à 100 | la part de l’effet | coupe l’effet, ou le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste | quand elle change |
| `t` | la position, et les notes de la piste (l’âge de la dernière, sa force) | message position, et à chaque note |

## `poissons` — EFFECT · CHORUS — un banc de poissons

Une image : 1751 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. VOICES | 2, 3, 4 | le nombre de voix | revient à 3 |
| 2. RATE | 0.01 à 20 | la vitesse, en Hz (exponentiel) | revient à la valeur de l’effet |
| 3. DEPTH | 0 à 100 | la profondeur | revient à la valeur de l’effet |
| 4. MIX | 0 à 100 | la part de l’effet | coupe l’effet, ou le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `phase` | où en est la modulation, de 0 à 1 ; l’essai la calcule | 25 fois par seconde |
| `niveau` | le niveau de la piste, de 0 à 1 : les queues battent plus fort | 25 fois par seconde |

## `eventail` — EFFECT · FLANGER — un éventail

Une image : 2134 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. RATE | 0.01 à 20 | la vitesse, en Hz (exponentiel) | revient à la valeur de l’effet |
| 2. DEPTH | 0 à 100 | la profondeur | revient à la valeur de l’effet |
| 3. FEEDBACK | -100 à 100 | le retour | revient à 0 |
| 4. MIX | 0 à 100 | la part de l’effet | coupe l’effet, ou le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `phase` | où en est la modulation, de 0 à 1 ; l’essai la calcule | 25 fois par seconde |
| `niveau` | le niveau de la piste, de 0 à 1 : les plis brillent | 25 fois par seconde |

## `lune` — EFFECT · PHASER — les phases de la lune

Une image : 2086 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. STAGES | 2, 4, 6, 8, 12 | le nombre d’étages | revient à 4 |
| 2. RATE | 0.01 à 20 | la vitesse, en Hz (exponentiel) | revient à la valeur de l’effet |
| 3. DEPTH | 0 à 100 | la profondeur | revient à la valeur de l’effet |
| 4. MIX | 0 à 100 | la part de l’effet | coupe l’effet, ou le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `phase` | où en est la modulation, de 0 à 1 ; l’essai la calcule | 25 fois par seconde |
| `niveau` | le niveau de la piste, de 0 à 1 : l’éclat des lunes | 25 fois par seconde |

## `papillon` — EFFECT · TREMOLO — un papillon

Une image : 2085 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. RATE | 0.01 à 20 | la vitesse, en Hz (exponentiel) | revient à la valeur de l’effet |
| 2. DEPTH | 0 à 100 | la profondeur | revient à la valeur de l’effet |
| 3. SHAPE | SINE, TRI, SQUARE, SAW, DOWN | la forme de la modulation | revient à SINE |
| 4. MIX | 0 à 100 | la part de l’effet | coupe l’effet, ou le remet |

| Donnée | Quoi | Quand |
|---|---|---|
| `phase` | où en est la modulation, de 0 à 1 ; l’essai la calcule | 25 fois par seconde |

## `ressort` — EFFECT · VIBRATO — un poids au bout d’un ressort

Une image : 1561 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. RATE | 0.01 à 20 | la vitesse, en Hz (exponentielle) | revient à 5 Hz |
| 2. DEPTH | 0 à 200 | la profondeur, en centièmes de demi-ton | revient à 0 |
| 3. SHAPE | SINE, TRI, SQUARE, SAW, DOWN | la forme | revient à SINE |
| 4. MIX | 0 à 100 | la part de l’effet | l’allume, l’éteint |

| Donnée | Quoi | Quand |
|---|---|---|
| `t` | la position du morceau (le poids oscille, ralenti : au plus trois fois par seconde) | message position |

## `toupie` — EFFECT · ROTARY — une toupie

Une image : 1732 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SPEED | SLOW, FAST, STOP | la vitesse du rotor | SLOW, FAST |
| 2. RAMP | 0.1 à 10 | le temps pour changer de vitesse, en secondes (exponentiel) | revient à 1 s |
| 3. BALANCE | -100 à 100 | l’équilibre entre le grave et l’aigu | revient à 0 |
| 4. MIX | 0 à 100 | la part de l’effet | l’allume, l’éteint |

| Donnée | Quoi | Quand |
|---|---|---|
| `vitesse` | la vitesse du moment (0 : arrêtée, 0.4 : lente, 1 : vite), pour la voir changer | pendant qu’elle change |
| `t` | la position du morceau (elle tourne) | message position |

## `anneaux` — EFFECT · RING — deux anneaux de magicien

Une image : 1736 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FREQ | 0.5 à 5000 | la fréquence de la porteuse, en Hz (exponentielle) | revient à 440 Hz |
| 2. WAVE | SINE, TRI, SQUARE, SAW | l’onde de la porteuse | revient à SINE |
| 3. DETUNE | 0 à 100 | l’écart entre la gauche et la droite | revient à 0 |
| 4. MIX | 0 à 100 | la part de l’effet | l’allume, l’éteint |

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste choisie | quand elle change |
| `t` | les notes de la piste (chacune fait courir une lueur dans les cordes) | message note_jouee |

## `cloche` — EFFECT · RESONATOR — une cloche

Une image : 1809 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TYPE | STRING, TUBE, BAR, MEMBRANE | ce qui résonne | revient à STRING |
| 2. NOTE | 24 à 96 | la note du résonateur (60 : C3) | la tonique du morceau |
| 3. DECAY | 10 à 20000 | la durée de la résonance, en ms (exponentielle) | revient à 1 s |
| 4. MIX | 0 à 100 | la part de l’effet | l’allume, l’éteint |

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste choisie | quand elle change |
| `t` | les notes de la piste (chacune balance la cloche) | message note_jouee |

## `flocon` — EFFECT · FREEZE — un flocon de neige

Une image : 1855 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SIZE | 10 à 2000 | la durée du son gelé, en ms (exponentielle) | geler, dégeler |
| 2. DIFFUSE | 0 à 100 | la diffusion | geler, dégeler |
| 3. PITCH | -24 à 24 | la hauteur, en demi-tons | geler, dégeler |
| 4. MIX | 0 à 100 | la part de l’effet | geler, dégeler |

| Donnée | Quoi | Quand |
|---|---|---|
| `gele` | depuis combien de pas le son est gelé (−1 : il ne l’est pas) ; le flocon pousse en deux temps, puis se fige | quand on gèle, quand on dégèle |
| `t` | la position du morceau (le scintillement, la neige) | message position |

## `pissenlit` — EFFECT · GRAINS — un pissenlit au vent

Une image : 1727 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. SIZE | 5 à 1000 | la durée d’un grain, en ms (exponentielle) | revient à 80 ms |
| 2. DENSITY | 1 à 200 | le nombre de grains par seconde (exponentiel) | revient à 20 |
| 3. SPRAY | 0 à 100 | la dispersion des grains | revient à 0 |
| 4. PITCH | -24 à 24 | la hauteur des grains, en demi-tons | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste choisie | quand elle change |
| `t` | la position du morceau (les graines), les notes de la piste (la tige plie) | messages position et note_jouee |

## `cafe` — EFFECT · FILTER — un filtre à café

Une image : 1330 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TYPE | LP 12, LP 24, HP, BP, NOTCH, COMB, FORM | fx_filtre.type (LP 12, LP 24, HP, BP, NOTCH, COMB, FORMANT) | revient à LP 12 |
| 2. CUTOFF | 20 à 20000 | fx_filtre.coupure, en Hz (exponentiel) | revient à 2 kHz |
| 3. RESO | 0 à 100 | fx_filtre.reso | revient à 0 |
| 4. DRIVE | 0 à 100 | fx_filtre.saturation | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages de l’effet | quand l’un change |
| `piste` | la piste qui porte l’effet | quand elle change |
| `t` | les notes de la piste (une goutte par note) | message note_jouee |

## `arbres` — EFFECT · EQ — quatre arbres et leurs racines

Une image : 1339 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. LOW | -12 à 12 | egaliseur.bande1_gain, en dB | revient à 0 |
| 2. LO MID | -12 à 12 | egaliseur.bande2_gain, en dB | revient à 0 |
| 3. HI MID | -12 à 12 | egaliseur.bande3_gain, en dB | revient à 0 |
| 4. HIGH | -12 à 12 | egaliseur.bande4_gain, en dB | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | le gain des quatre bandes, en dB | quand il change |
| `bandes` | le niveau du son dans chacune des quatre bandes, de 0 à 1 | 25 fois par seconde |
| `t` | la position du morceau (le vent) | message position |

## `cierge` — EFFECT · EXCITER — un cierge magique

Une image : 1564 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FREQ | 500 à 16000 | exciteur.frequence, en Hz (exponentiel) | revient à 3 kHz |
| 2. AMOUNT | 0 à 100 | exciteur.quantite | revient à 30 |
| 3. HARM | EVEN, ODD, ALL | exciteur.harmoniques | revient à EVEN |
| 4. AIR | 0 à 12 | exciteur.air, en dB | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages de l’effet | quand l’un change |
| `eclat` | le niveau de l’aigu de la piste, au-dessus de la fréquence choisie, de 0 à 1 | 25 fois par seconde |
| `t` | la position du morceau (les étincelles se renouvellent) | message position |

## `ampoule` — EFFECT · SATURATION — une ampoule à filament

Une image : 1717 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TYPE | TUBE, TAPE, DIODE, HARD | saturation.genre | revient à TUBE |
| 2. GAIN | 0 à 24 | saturation.gain, en dB | revient à +6 |
| 3. BIAS | 0 à 100 | saturation.biais | revient à 0 |
| 4. MIX | 0 à 100 | saturation.melange | éteint l’effet, le rallume |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages de l’effet | quand l’un change |
| `force` | le niveau de la piste, de 0 à 1 (le filament chauffe) | 25 fois par seconde |

## `herisson` — EFFECT · DISTORTION — un hérisson

Une image : 1850 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. TYPE | SOFT, HARD, FUZZ, RECT | distorsion.genre (SOFT, HARD, FUZZ, RECTIFY) | revient à SOFT |
| 2. GAIN | 0 à 48 | distorsion.gain, en dB | revient à +12 |
| 3. TONE | -100 à 100 | distorsion.ton | revient à 0 |
| 4. MIX | 0 à 100 | distorsion.melange | éteint l’effet, le rallume |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages de l’effet | quand l’un change |
| `force` | le niveau de la piste, de 0 à 1 (il se hérisse) | 25 fois par seconde |
| `t` | la position du morceau (il marche au pas) | message position |

## `origami` — EFFECT · FOLD — un origami

Une image : 1451 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. GAIN | 0 à 36 | pli.gain, en dB | revient à +6 |
| 2. STAGES | 1 à 6 | pli.etages | revient à 2 |
| 3. SYMMETRY | -100 à 100 | pli.symetrie | revient à 0 |
| 4. MIX | 0 à 100 | pli.melange | éteint l’effet, le rallume |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages de l’effet | quand l’un change |
| `force` | le niveau de la piste, de 0 à 1 (le pli bat) | 25 fois par seconde |

## `colline` — EFFECT · BITS — une colline qui devient un escalier

Une image : 1140 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. BITS | 16 à 1 | bits de l’effet | revient à 16 |
| 2. FREQ | 48000 à 100 | fréquence d’échantillonnage de l’effet, en Hz (exponentiel) | revient à 48 K |
| 3. JITTER | 0 à 100 | gigue de l’effet | revient à 0 |
| 4. MIX | 0 à 100 | part de l’effet | l’éteint, le rallume |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages | quand ils changent |
| `force` | le niveau de la piste, de 0 à 1 (la colline respire) | 25 fois par seconde |
| `t` | la position du morceau (les marches tremblent à chaque double croche) | message position |

## `rideau` — EFFECT · WIDTH — un rideau de théâtre

Une image : 2605 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. WIDTH | 0 à 200 | largeur.largeur, en % | revient à 100 |
| 2. PIVOT | -100 à 100 | largeur.pivot | revient au milieu |
| 3. BELOW | 20 à 2000 | largeur.sous, en Hz (exponentiel) ; au-dessus de 20, largeur.graves passe à Mono | graves : Stereo, Mono |
| 4. OFFSET | 0 à 30 | largeur.decalage, en ms | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages de l’effet | quand l’un change |
| `force` | le niveau de la piste, de 0 à 1 (l’étoffe ondule) | 25 fois par seconde |
| `t` | la position du morceau | message position |

## `persienne` — EFFECT · CHOP — une persienne devant la lune

Une image : 2347 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. RATE | 1/4, 1/8, 1/8T, 1/16, 1/16T, 1/32 | vitesse de l’effet | revient à 1/16 |
| 2. PATTERN | 1 à 16 | motif de l’effet | revient au premier |
| 3. DEPTH | 0 à 100 | profondeur de l’effet | revient à 100 |
| 4. MIX | 0 à 100 | part de l’effet | l’éteint, le rallume |

| Donnée | Quoi | Quand |
|---|---|---|
| `motif` | les seize pas du motif choisi : passe ou coupé | quand il change |
| `v` | les quatre réglages | quand ils changent |
| `t` | la position du morceau (la lame qui joue) | message position |

## `porte` — EFFECT · GATE — une porte entrouverte

Une image : 2084 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. THRESH | -80 à 0 | seuil de la porte, en dB | revient à −40 |
| 2. RANGE | -90 à 0 | ce qui reste, porte fermée, en dB | revient à −90 |
| 3. HOLD | 0 à 2000 | le temps qu’elle reste ouverte, en ms (exponentiel) | revient à 0 |
| 4. RELEASE | 5 à 5000 | le temps qu’elle met à se fermer, en ms (exponentiel) | revient à 100 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages | quand ils changent |
| `passe` | le niveau à l’entrée de l’effet, de 0 à 1 (les trente dernières valeurs s’affichent) | 25 fois par seconde |
| `ouverte` | ce que la porte laisse passer, de 0 à 1 | 25 fois par seconde |

## `accordeon` — EFFECT · PUMP — un accordéon qui respire

Une image : 2217 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FROM | 12 choix | ce qui commande l’effet : un fût ou une piste | revient au kick |
| 2. AMOUNT | 0 à 100 | profondeur de l’effet | revient à 60 |
| 3. HOLD | 0 à 1000 | le temps qu’il reste serré, en ms (exponentiel) | revient à 0 |
| 4. RELEASE | 5 à 2000 | le temps qu’il met à se rouvrir, en ms (exponentiel) | revient à 200 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages | quand ils changent |
| `sources` | les noms de ce qui peut le presser : les fûts, les pistes | quand la liste change |
| `age` | depuis combien de temps la source a frappé, en secondes, et sa force | à chaque coup |

## `diable` — EFFECT · COMPRESSOR — un diable à ressort sous son couvercle

Une image : 1546 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. THRESH | -60 à 0 | seuil du compresseur, en dB | revient à −18 |
| 2. RATIO | 1 à 20 | taux du compresseur (4 : quatre pour un) | revient à 4 |
| 3. ATTACK | 0.1 à 300 | temps d’attaque, en ms (exponentiel) | revient à 10 |
| 4. GAIN | 0 à 24 | gain de rattrapage, en dB | revient à 0 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages | quand ils changent |
| `entree` | le niveau à l’entrée du compresseur, de 0 à 1 | 25 fois par seconde |
| `retenu` | ce que le compresseur retient, en dB (0 : rien) | 25 fois par seconde |

## `girafe` — EFFECT · LIMITER — une girafe dans une pièce trop basse

Une image : 1207 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. GAIN | 0 à 24 | gain d’entrée du limiteur, en dB | revient à 0 |
| 2. CEILING | -12 à 0 | plafond du limiteur, en dB | revient à −0.3 |
| 3. RELEASE | 1 à 2000 | temps de relâchement, en ms (exponentiel) | revient à 100 |
| 4. CHAR | 0 à 100 | caractère du limiteur | revient à 50 |

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | les quatre réglages | quand ils changent |
| `entree` | le niveau à l’entrée, de 0 à 1 | 25 fois par seconde |
| `retenu` | ce que le limiteur retient, de 0 à 1 (la tête baisse) | 25 fois par seconde |

## `prise` — PLUGIN — une fiche et sa prise

Une image : 1735 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. PARAM 1 | 0 à 100 | le réglage 1 du plugin ; son nom vient de lui | revient à sa valeur de départ |
| 2. PARAM 2 | 0 à 100 | le réglage 2 du plugin ; son nom vient de lui | revient à sa valeur de départ |
| 3. PARAM 3 | 0 à 100 | le réglage 3 du plugin ; son nom vient de lui | revient à sa valeur de départ |
| 4. PARAM 4 | 0 à 100 | le réglage 4 du plugin ; son nom vient de lui | revient à sa valeur de départ |

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du plugin, dix lettres au plus | quand on ouvre sa page |
| `noms` | ceux de ses quatre premiers réglages, dix lettres au plus ; vide s’il en a moins | avec lui |
| `v` | leurs valeurs, de 0 à 100 | quand elles changent |
| `fort` | son niveau de sortie, de 0 à 1 | 25 fois par seconde |
| `depuis` | l’instant où l’on a ouvert sa page | avec lui |

## `ville` — LIVE · VIEW — une ville la nuit

Une image : 1566 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (un immeuble chacune, la batterie au milieu ; 5 dans la démonstration) | quand il change |
| `niveaux` | le niveau de chaque piste, de 0 à 1 | 25 fois par seconde |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa force | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `feux` — LIVE · VIEW — un feu d’artifice

Une image : 2023 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (5 dans la démonstration) | quand il change |
| `coups` | les coups de chaque fût, et les prochains : le motif (la fusée part deux pas avant) | quand le motif change, puis la position ; un coup joué à la main éclate sans fusée |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa force | à la note |
| `t` | la position du morceau | message position |

## `aquarium` — LIVE · VIEW — un aquarium

Une image : 1839 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (5 dans la démonstration) | quand il change |
| `jouent` | celles qui jouent (un poisson chacune ; celle qui se tait dort près du fond, à peine visible) | quand elles changent |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `niveau` | le niveau général, de 0 à 1 : la houle de la surface | 25 fois par seconde |
| `t` | la position du morceau : la traversée des poissons | message position |

## `ble` — LIVE · VIEW — un champ de blé au vent

Une image : 2358 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `niveau` | le niveau général, de 0 à 1 : le vent | 25 fois par seconde |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `hauteurs` | les notes que joue la scène, toutes pistes mêlées, rangées de la plus grave à la plus aiguë : un épi chacune ; plus de neuf, deux voisines partagent le leur | quand un motif ou la scène change |
| `notes` | chaque note jouée : sa hauteur, sa durée, sa force | à la note |
| `t` | la position du morceau | message position |

## `orage` — LIVE · VIEW — un orage sur la mer

Une image : 2544 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `notes` | chaque note jouée : le rôle de sa piste (basse, accords, arpège, mélodie), sa hauteur, sa durée, sa force | à la note |
| `basse` | le niveau de la basse, de 0 à 1 : la houle | 25 fois par seconde |
| `t` | la position du morceau | message position |

## `cerfs-volants` — LIVE · VIEW — des cerfs-volants

Une image : 1269 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus ; cinq si rien n’est dit | quand il change |
| `jouent` | les pistes qui jouent dans la scène (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la hauteur du vol | quand elle change |
| `notes` | chaque note des quatre instruments : piste, hauteur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse, de clap et de charley, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `voyage` — LIVE · VIEW — un voyage entre les étoiles

Une image : 1078 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus ; cinq si rien n’est dit | quand il change |
| `jouent` | les pistes qui jouent dans la scène (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : le nombre d’étoiles, la force des bonds | quand elle change |
| `notes` | les notes des quatre instruments, une mesure d’avance : piste, hauteur, force, pas | à chaque mesure |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau, le tempo | message position |

## `fenetre` — LIVE · VIEW — le paysage par la fenêtre d’un train

Une image : 2052 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus ; cinq si rien n’est dit | quand il change |
| `jouent` | les pistes qui jouent dans la scène (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la hauteur du relief, la secousse du kick | quand elle change |
| `notes` | les notes des quatre instruments, deux mesures autour de la position : piste, hauteur, longueur, force, pas | à chaque mesure |
| `coups` | les coups de kick, de caisse et de charley, deux mesures autour de la position | à chaque mesure |
| `t` | la position du morceau, le tempo | message position |

## `lanternes` — LIVE · VIEW — des lanternes qui montent dans la nuit

Une image : 976 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus ; cinq si rien n’est dit | quand il change |
| `jouent` | les pistes qui jouent dans la scène (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la taille des lanternes, le temps qu’elles restent, la force du souffle | quand elle change |
| `notes` | les notes des quatre instruments depuis deux mesures : piste, hauteur, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `pont` — LIVE · VIEW — un pont suspendu

Une image : 1777 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus ; cinq si rien n’est dit | quand il change |
| `jouent` | les pistes qui jouent dans la scène (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : l’ampleur des cordes, du tablier et des vagues | quand elle change |
| `notes` | chaque note des quatre instruments : piste, hauteur, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `manege` — LIVE · VIEW — un manège de chaises volantes

Une image : 1849 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus ; cinq si rien n’est dit | quand il change |
| `jouent` | les pistes qui jouent dans la scène (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : l’écart des chaises, la force du bond | quand elle change |
| `notes` | chaque note des quatre instruments : piste, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau (un demi-tour en deux mesures) | message position |

## `aube` — SCENE · INTRO — l’aube

Une image : 1478 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (le soleil monte, un cercle par temps) | message position |

## `sentier` — SCENE · VERSE — un marcheur sur un sentier

Une image : 1461 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (ses pas) | message position |

## `echelle` — SCENE · BUILD — une échelle vers une étoile

Une image : 1167 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (les barreaux, puis l’étoile au temps) | message position |

## `plongeoir` — SCENE · BEFORE THE DROP — un plongeur au bout de sa planche

Une image : 881 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `reste` | les mesures avant le drop, celle qui joue comprise : 4, 3, 2, 1 (sans lui, compté d’après t) | à chaque mesure |
| `t` | la position du morceau, 0 au début de ces quatre mesures (les pas, les rebonds, le saut) | message position |

## `meteore` — SCENE · DROP — une météorite

Une image : 1576 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (la chute, puis les kicks) | message position |

## `duvet` — SCENE · BREAK — une plume de duvet

Une image : 1094 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (la plume se balance, deux temps d’un bord à l’autre) | message position |

## `montgolfiere` — SCENE · RISE — une montgolfière

Une image : 1621 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (un coup de brûleur par temps) | message position |

## `sommet` — SCENE · PEAK — un sommet, un drapeau

Une image : 1266 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (les pas, puis le drapeau sur les kicks) | message position |

## `voilier` — SCENE · OUTRO — un voilier qui s’en va

Une image : 772 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (le voilier s’éloigne, la houle au temps) | message position |

## `yoyo` — ANNULER, REFAIRE — un yo-yo

Une image : 946 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `sens` | −1 : défait ; 1 : refait | à chaque annulation |
| `quoi` | ce qui change, en deux mots | avec elle |

## `bocal` — GARDÉ — une luciole dans un bocal

Une image : 734 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | CAPTURED : ce qu’on vient de jouer ; SAVED : le morceau ; KEPT : le son | à chaque fois qu’on garde |
| `nom` | son nom, court | avec lui |

## `chat` — MOMENT · PLAY, STOP — un chat

Une image : 1183 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `joue` | 1 : le morceau joue ; 0 : il est arrêté | quand cela change |
| `depuis` | l’instant où cela a changé, en secondes | avec lui |
| `ou` | la scène qui part, ou la mesure où l’on s’est arrêté | avec lui |

## `pigeon` — MOMENT · FROM DS — un pigeon voyageur

Une image : 1081 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du morceau reçu | quand il arrive |
| `depuis` | l’instant où il est arrivé, en secondes | avec lui |

## `bouteille` — MOMENT · EXPORT — une bouteille à la mer

Une image : 1108 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `fait` | ce qui est écrit, de 0 à 100 | dix fois par seconde pendant l’export |
| `nom` | le nom du fichier, court | au début |

## `volcan` — MOMENT · CLIP — un volcan

Une image : 1484 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `trop` | ce qui dépasse 0 dB, en dB : la plus forte crête depuis une seconde | 25 fois par seconde tant que ça sature |
| `ou` | ce qui sature : MASTER, ou le nom de la piste | avec lui |
| `coup` | l’âge de la dernière crête, en pas | à chaque crête |

## `cactus` — MOMENT · NO TRACK — un cactus dans le désert

Une image : 1476 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `v` | rien : l’écran paraît quand le morceau n’a aucune piste | quand la liste des pistes devient vide |

## `pieuvre-tape` — MOMENT · TAP — la pieuvre bat la mesure

Une image : 1274 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `bpm` | le tempo qu’on tape | à chaque coup |
| `t` | l’âge du dernier coup | à chaque image |

## `pieuvre-enregistre` — MOMENT · REC — la pieuvre écoute, ses bras sont l’onde

Une image : 1914 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `mesures` | les mesures déjà prises | à chaque mesure |
| `piste` | le rang de la piste enregistrée | au début |
| `niveaux` | son niveau, et celui de la seconde passée | à chaque image |

## `pieuvre-chut` — MOMENT · MUTE — la pieuvre s’étale, un œil fermé

Une image : 1649 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de ce qui est coupé | quand on coupe |

## `pieuvre-seule` — MOMENT · SOLO — la pieuvre seule dans un rond de lumière

Une image : 1560 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste écoutée seule | quand on l’isole |
| `bpm` | le tempo, pour danser dessus | quand il change |

## `pieuvre-encre` — MOMENT · PANIC — la pieuvre disparaît dans son encre

Une image : 1478 octets au plus.

## `pieuvre-noeud` — MOMENT · LOAD — la pieuvre, ses bras en nœud

Une image : 1468 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `charge` | la charge du moteur audio, 0 à 100 | dix fois par seconde, au-dessus de 90 |

## `pieuvre-apprend` — MOMENT · LEARN — la pieuvre de près, une molette au bout d’un bras

Une image : 1224 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `cible` | ce que la molette va mener | quand on commence |

## `pieuvre-attend` — MOMENT · LOADING — la pieuvre jongle en attendant

Une image : 1156 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `morceau` | le nom de ce qui se charge | au début |

## `bras-relance` — LIVE · FILL — la pieuvre joue la relance

Une image : 1242 octets au plus.

| Molette | Course | Dans l’app | Clic |
|---|---|---|---|
| 1. FILL | 1 à 4 | le geste « relance » : laquelle des quatre | tenue enfoncée et tournée ; lâchée, le motif revient |
| 2. sans rôle | | | |
| 3. sans rôle | | | |
| 4. sans rôle | | | |

| Donnée | Quoi | Quand |
|---|---|---|
| `coups` | les coups de la relance qui joue : leur pas, leur fût, leur force | quand elle change |
| `t` | la position du morceau | message position |

## `joue-piano` — TRACK · KEYS — la pieuvre au piano

Une image : 1948 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `joue-contrebasse` — TRACK · BASS — la pieuvre à la contrebasse

Une image : 1938 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `joue-harpe` — TRACK · PLUCKS — la pieuvre à la harpe

Une image : 2568 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `joue-trompette` — TRACK · LEAD — la pieuvre à la trompette

Une image : 1656 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `joue-violon` — TRACK · STRINGS — la pieuvre au violon

Une image : 1877 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `joue-micro` — TRACK · VOICE — la pieuvre au micro

Une image : 1575 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `joue-batterie` — TRACK · DRUMS — la pieuvre à la batterie

Une image : 2315 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom du kit | quand on en change |
| `coups` | les coups de chaque fût : le motif | quand on en change |
| `t` | la position du morceau | message position |

## `joue-platine` — TRACK · SAMPLES — la pieuvre à la platine

Une image : 2709 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | le nom de la piste où l’on arrive | quand on en change |
| `son` | le nom de son son | quand on en change |
| `notes` | les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1) | quand on en change |
| `t` | la position du morceau | message position |

## `vue-danse` — LIVE · VIEW — la pieuvre danse, un bras par piste

Une image : 1444 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (la démonstration : 5) | quand il change |
| `jouent` | celles qui jouent dans la scène (celle qui se tait s’endort) | quand la scène change, ou un mute |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `vue-platines` — LIVE · VIEW — la pieuvre aux platines, vue de la foule

Une image : 2974 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (la démonstration : 5) | quand il change |
| `jouent` | celles qui jouent dans la scène (celle qui se tait s’endort) | quand la scène change, ou un mute |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `vue-fleur` — LIVE · VIEW — la pieuvre en fleur, vue d’en haut

Une image : 2023 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (la démonstration : 5) | quand il change |
| `jouent` | celles qui jouent dans la scène (celle qui se tait s’endort) | quand la scène change, ou un mute |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `vue-geante` — LIVE · VIEW — une pieuvre géante derrière un petit port

Une image : 2125 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (la démonstration : 5) | quand il change |
| `jouent` | celles qui jouent dans la scène (celle qui se tait s’endort) | quand la scène change, ou un mute |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `vue-surf` — LIVE · VIEW — la pieuvre surfe sur le morceau

Une image : 2189 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (la démonstration : 5) | quand il change |
| `jouent` | celles qui jouent dans la scène (celle qui se tait s’endort) | quand la scène change, ou un mute |
| `motifs` | les notes et les coups à venir, sept pas d’avance : les vagues arrivent de la droite | quand un motif ou la scène change, puis la position |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `vue-corde` — LIVE · VIEW — la pieuvre saute à la corde

Une image : 2065 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, de 1 à 8 (la démonstration : 5) | quand il change |
| `jouent` | celles qui jouent dans la scène (celle qui se tait s’endort) | quand la scène change, ou un mute |
| `notes` | chaque note jouée : sa piste, sa hauteur, sa durée, sa force ; sur une piste de batterie, chaque coup | à la note |
| `coups` | chaque coup de batterie : son fût, sa force | au coup |
| `t` | la position du morceau | message position |

## `vue-nage` — LIVE · VIEW — la pieuvre nage

Une image : 1215 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus | quand il change |
| `jouent` | les pistes qui jouent (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la force des poussées, sa taille | quand elle change |
| `notes` | les notes de chaque piste, une mesure d’avance : hauteur, longueur, force, pas | à chaque mesure |
| `coups` | les coups de kick, de caisse et de charley, une mesure d’avance | à chaque mesure |
| `t` | la position du morceau | message position |

## `vue-funambule` — LIVE · VIEW — la pieuvre funambule

Une image : 1138 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus : autant d’immeubles | quand il change |
| `jouent` | les pistes qui jouent (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la pente du fil, les sauts, la hauteur de la ville | quand elle change |
| `notes` | les notes de chaque piste, une mesure d’avance pour la basse : hauteur, longueur, force, pas | à chaque mesure |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `vue-chef` — LIVE · VIEW — la pieuvre chef d’orchestre

Une image : 1517 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus : autant de pupitres | quand il change |
| `jouent` | les pistes qui jouent (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : l’ampleur des gestes | quand elle change |
| `notes` | chaque note de chaque piste : hauteur, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau : le temps de la mesure | message position |

## `vue-espace` — LIVE · VIEW — la pieuvre dans l’espace

Une image : 1610 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus | quand il change |
| `jouent` | les pistes qui jouent (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : au-dessus de la moitié, elle tourne sur elle-même | quand elle change, au début d’une mesure |
| `notes` | chaque note de chaque piste : hauteur, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `vue-fanfare` — LIVE · VIEW — la fanfare des petites pieuvres

Une image : 1754 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus : autant de musiciennes | quand il change |
| `jouent` | les pistes qui jouent (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la hauteur des sauts, les confettis | quand elle change |
| `notes` | chaque note de chaque piste : hauteur, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick, de caisse et de charley, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `vue-tunnel` — LIVE · VIEW — la pieuvre, à l’infini

Une image : 1595 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nb` | le nombre de pistes, huit au plus : autant de têtes | quand il change |
| `jouent` | les pistes qui jouent (vrai ou faux, une par piste) | quand la scène change |
| `energie` | l’énergie de la scène, de 0 à 1 : la vivacité des bonds, la torsion du tunnel | quand elle change |
| `notes` | chaque note de chaque piste : hauteur, longueur, force, pas | à chaque note |
| `coups` | chaque coup de kick et de caisse, sa force | à chaque coup |
| `t` | la position du morceau | message position |

## `carton-intro` — SCENE · INTRO — la pieuvre colle son œil à la vitre

Une image : 994 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (une brasse par temps, cinq en tout) | message position |

## `carton-verse` — SCENE · VERSE — la pieuvre et son baluchon

Une image : 1154 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (un pas par temps) | message position |

## `carton-build` — SCENE · BUILD — la pieuvre gonfle un ballon

Une image : 1422 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (les coups, de plus en plus serrés) | message position |

## `carton-compte` — SCENE · COUNT — la pieuvre se tord en chiffres

Une image : 705 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `reste` | les mesures avant le drop, celle qui joue comprise : 4, 3, 2, 1, puis 0 au premier temps (sans lui, compté d’après t) | à chaque mesure |
| `t` | la position du morceau, 0 au début de ces quatre mesures ; deux temps de plus après le drop, pour la voir revenir | message position |

## `carton-drop` — SCENE · DROP — la pieuvre saute en bombe

Une image : 1226 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (le saut, puis les kicks) | message position |

## `carton-break` — SCENE · BREAK — la pieuvre fait la planche

Une image : 1679 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (sa dérive, un rond tous les deux temps) | message position |

## `carton-rise` — SCENE · RISE — la pieuvre décolle comme une fusée

Une image : 1052 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (le compte, le départ au quatrième temps) | message position |

## `carton-peak` — SCENE · PEAK — la pieuvre, tous les bras en l’air

Une image : 2432 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (un saut par kick, les confettis) | message position |

## `carton-outro` — SCENE · OUTRO — la pieuvre salue et descend par la trappe

Une image : 977 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de la scène qui commence, neuf lettres au plus | quand elle change |
| `t` | la position, 0 au premier temps de la scène (deux saluts, la trappe, l’au revoir) | message position |

## `annonce-oeuf` — MOMENT · NEW SONG — la pieuvre sort d’un œuf

Une image : 1480 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du morceau neuf | quand on l’ouvre |
| `depuis` | l’instant où on l’a ouvert, en secondes | avec lui |

## `annonce-pousse` — MOMENT · NEW TRACK — un bras de plus lui pousse

Une image : 1820 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `rang` | la place de la piste ajoutée, de 1 à 8 | quand on l’ajoute |
| `depuis` | l’instant où on l’a ajoutée, en secondes | avec lui |

## `annonce-copie` — MOMENT · COPY — la pieuvre se dédouble

Une image : 1340 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qu’on a copié : la mesure, la scène, la piste | quand on copie |
| `depuis` | l’instant où on l’a fait, en secondes | avec lui |

## `annonce-tampon` — MOMENT · PASTE — la pieuvre tamponne

Une image : 1329 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qu’on a collé, ou là où on l’a collé | quand on colle |
| `depuis` | l’instant où on l’a fait, en secondes | avec lui |

## `annonce-balai` — MOMENT · CLEAR — la pieuvre balaie les notes

Une image : 1376 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qu’on a vidé | quand on vide |
| `depuis` | l’instant où on l’a fait, en secondes | avec lui |

## `annonce-coffre` — MOMENT · SAVED — la pieuvre assise sur un coffre

Une image : 1278 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du morceau enregistré | à chaque enregistrement |
| `depuis` | l’instant où il l’a été, en secondes | avec lui |

## `annonce-refait` — MOMENT · REDO — la pieuvre fait la roue

Une image : 962 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qui est refait, en deux mots | à chaque fois qu’on refait |
| `depuis` | l’instant où on l’a fait, en secondes | avec lui |

## `annonce-bravo` — MOMENT · DONE — la pieuvre applaudit de tous ses bras

Une image : 1420 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qui est fini : l’export, l’import, l’envoi | à la fin |

## `annonce-oups` — MOMENT · OOPS — la pieuvre hausse les épaules

Une image : 1205 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qui n’a pas marché, en deux ou trois mots | à chaque erreur |
| `depuis` | l’instant où c’est arrivé, en secondes | avec lui |

## `annonce-loupe` — MOMENT · MISSING — la pieuvre cherche à la loupe

Une image : 1189 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du sample ou du plugin introuvable | à l’ouverture du morceau |

## `annonce-chapeau` — MOMENT · IDEAS — la pieuvre tire une idée d’un chapeau

Une image : 1229 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `piste` | la piste pour laquelle on demande une idée | au début |
| `t` | l’âge de l’annonce | à chaque image |

## `annonce-des` — MOMENT · VARY — la pieuvre jette deux dés

Une image : 1364 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom de ce qu’on varie (un son, un motif) | au début |
| `des` | deux chiffres de 1 à 6, tirés avec la variation | au début |
| `t` | l’âge de l’annonce | à chaque image |

## `annonce-etire` — MOMENT · DOUBLE — la pieuvre étire le motif

Une image : 1141 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `mesures` | la nouvelle longueur du motif, en mesures | au début |
| `piste` | le motif doublé : ses notes | au début |
| `t` | l’âge de l’annonce | à chaque image |

## `annonce-cerceau` — MOMENT · LOOP — la pieuvre et son cerceau

Une image : 1395 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `mesures` | la longueur de la boucle, en mesures (0 : on l’éteint, le cerceau tombe) | au début |
| `t` | la position dans la mesure | à chaque image |

## `annonce-cymbales` — MOMENT · CLICK — la pieuvre aux cymbales

Une image : 1273 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `allume` | le clic : allumé ou non | au début |
| `t` | la position dans le temps | à chaque image |

## `annonce-casque` — MOMENT · LISTEN — la pieuvre sous un casque trop grand

Une image : 1447 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `nom` | le nom du son qu’on écoute | quand il change |
| `t` | la position dans le temps (elle hoche la tête), les notes du son | à chaque image |

## `annonce-carillon` — MOMENT · KEY — la pieuvre au carillon

Une image : 1601 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `ton` | la tonique (F#) | au début |
| `gamme` | la gamme (MINOR) | au début |
| `t` | la position dans la mesure | à chaque image |

## `annonce-plateau` — MOMENT · 8 OF 8 — la pieuvre et ses huit plateaux

Une image : 1594 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `quoi` | ce qui est plein (TRACKS, SCENES, SLOTS) | au début |
| `t` | l’âge de l’annonce | à chaque image |

## `veille-dort` — VEILLE — la pieuvre dort dans un coquillage trop petit

Une image : 912 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `ou` | où elle se met, de −1 à 1 : autre part à chaque fois | quand la veille commence |

## `veille-peche` — VEILLE — la pieuvre pêche des notes

Une image : 995 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `notes` | quatre notes de la dernière piste jouée (leur hauteur) | quand la veille commence |

## `veille-tricot` — VEILLE — la pieuvre tricote le motif de la batterie

Une image : 984 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `motif` | le motif de la batterie : seize pas pour chacun des huit fûts, la force de chaque coup (0 à 9) | quand la veille commence |
| `ou` | où elle se met, de −1 à 1 : autre part à chaque fois | quand la veille commence |

## `veille-livre` — VEILLE — la pieuvre lit

Une image : 792 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `ou` | où elle se met, de −1 à 1 : autre part à chaque fois | quand la veille commence |

## `veille-the` — VEILLE — la pieuvre prend son bain dans une tasse de thé

Une image : 1015 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `ou` | où elle se met, de −1 à 1 : autre part à chaque fois | quand la veille commence |

## `veille-yoga` — VEILLE — la pieuvre fait son yoga

Une image : 639 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `ou` | où elle se met, de −1 à 1 : autre part à chaque fois | quand la veille commence |

## `veille-savon` — VEILLE — la pieuvre fait des bulles de savon

Une image : 955 octets au plus.

## `veille-peint` — AU REPOS — la pieuvre peint son autoportrait

Une image : 1343 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | où elle s’installe, de −1 à 1, au hasard à chaque arrêt (la dalle vieillit moins) | au début |

## `veille-arrose` — AU REPOS — la pieuvre arrose une fleur

Une image : 1220 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | où elle s’installe, de −1 à 1, au hasard à chaque arrêt | au début |

## `veille-pot` — AU REPOS — la pieuvre se cache dans un pot

Une image : 612 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | où le pot se pose, de −1 à 1, au hasard à chaque arrêt | au début |

## `veille-camoufle` — AU REPOS — la pieuvre se camoufle

Une image : 1187 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | de combien le mur est décalé, de −1 à 1, au hasard à chaque arrêt | au début |

## `veille-crepe` — AU REPOS — la pieuvre fait sauter une crêpe

Une image : 748 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | où elle s’installe, de −1 à 1, au hasard à chaque arrêt | au début |

## `veille-telescope` — AU REPOS — la pieuvre et une étoile se répondent

Une image : 921 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | où est sa colline, de −1 à 1, au hasard à chaque arrêt | au début |

## `veille-dominos` — AU REPOS — la pieuvre et ses dominos

Une image : 1075 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | à quelle hauteur est le sol, de −1 à 1, au hasard à chaque arrêt | au début |

## `veille-balancoire` — AU REPOS — la pieuvre se balance au bord de l’écran

Une image : 773 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `place` | où elle se pend, de −1 à 1, au hasard à chaque arrêt | au début |

## `passe-encre` — PASSAGE · INK — la pieuvre crache son encre

Une image : 2532 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `avant` | l’image de la page qu’on quitte | une fois, au départ |
| `apres` | l’image de la page qui vient | à chaque image |
| `k` | où en est le passage, de 0 à 1 ; sept images | à chaque image |

## `passe-tire` — PASSAGE · PULL — la pieuvre tire la page suivante

Une image : 2889 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `avant` | l’image de la page qu’on quitte | une fois, au départ |
| `apres` | l’image de la page qui vient | à chaque image |
| `k` | où en est le passage, de 0 à 1 ; sept images | à chaque image |

## `passe-nage` — PASSAGE · SWIM — la pieuvre traverse à la nage

Une image : 2511 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `avant` | l’image de la page qu’on quitte | une fois, au départ |
| `apres` | l’image de la page qui vient | à chaque image |
| `k` | où en est le passage, de 0 à 1 ; sept images | à chaque image |

## `passe-essuie` — PASSAGE · WIPE — un bras essuie la vitre

Une image : 2604 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `avant` | l’image de la page qu’on quitte | une fois, au départ |
| `apres` | l’image de la page qui vient | à chaque image |
| `k` | où en est le passage, de 0 à 1 ; sept images | à chaque image |

## `passe-page` — PASSAGE · TURN — la pieuvre tourne la page

Une image : 2800 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `avant` | l’image de la page qu’on quitte | une fois, au départ |
| `apres` | l’image de la page qui vient | à chaque image |
| `k` | où en est le passage, de 0 à 1 ; sept images | à chaque image |

## `passe-ventouses` — PASSAGE · GRAB — des bras emportent la page

Une image : 2733 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `avant` | l’image de la page qu’on quitte | une fois, au départ |
| `apres` | l’image de la page qui vient | à chaque image |
| `k` | où en est le passage, de 0 à 1 ; sept images | à chaque image |

## `allume-encre` — À L’ALLUMAGE · INK — une tache d’encre se retire et la laisse

Une image : 1034 octets au plus.

## `allume-pelote` — À L’ALLUMAGE · YARN — une pelote roule, son fil la dessine

Une image : 976 octets au plus.

## `allume-parachute` — À L’ALLUMAGE · CHUTE — elle atterrit en parachute

Une image : 1123 octets au plus.

## `allume-vitre` — À L’ALLUMAGE · GLASS — elle se cogne à la vitre, l’essuie, nous voit

Une image : 1398 octets au plus.

## `allume-reveil` — À L’ALLUMAGE · ALARM — elle dort, un réveil sonne, une tape

Une image : 1109 octets au plus.

## `adieu-lumiere` — À L’EXTINCTION · LAMP — elle tire le cordon de la lampe

Une image : 1068 octets au plus.

## `adieu-bulle` — À L’EXTINCTION · BUBBLE — elle s’en va dans une bulle

Une image : 934 octets au plus.

## `etape-heure` — MILESTONE · 1 HOUR — elle apporte un gâteau

Une image : 1260 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `heures` | depuis combien d’heures on joue (1 à 9) | à chaque heure |
| `mesures` | les mesures jouées depuis | avec elles |

## `etape-minuit` — MILESTONE · MIDNIGHT — elle met son bonnet de nuit

Une image : 1422 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `heure` | l’heure de l’horloge | à chaque minute |

## `etape-mille` — MILESTONE · 1000 BARS — elle monte sur le podium

Une image : 1345 octets au plus.

| Donnée | Quoi | Quand |
|---|---|---|
| `mesures` | le compte rond qu’on vient de passer | toutes les mille mesures |
