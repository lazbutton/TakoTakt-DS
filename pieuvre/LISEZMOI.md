# TakoTakt DS, l'interface

Le jeu, dessiné au trait fin, avec la pieuvre. Les pages, les places, les gestes et les touches sont ceux de TakoTakt DS : le [`LISEZMOI.md`](../LISEZMOI.md) de la racine reste le mode d'emploi, « Jouer » compris. Ici : ce qui se lit autrement, les mots (l'écran est en anglais), et comment la mettre sur la carte.

Dans le menu de la DS, son icône est la pieuvre.

C'est aussi l'interface de l'app iPhone, tracée à la définition du téléphone ([`LISEZMOI.md`](../LISEZMOI.md), « Sur l'iPhone, sans émulateur »), et, depuis le 1er janvier 2027, celle de l'iPad mini et de la 3DS. Celle d'avant n'existe plus.

## Lire l'écran

| Ce qu'on voit | Ce que ça dit |
|---|---|
| Un cadre | la croix est ici. Un seul, toujours en bas |
| Un trait dessous | choisi, ou allumé |
| L'ambre, des tirets | ça attend la mesure, ou ça attend ta réponse |
| Un mot barré | coupé |
| Du gris | pas choisi, ou un réglage que ce son n'entend pas |
| Une couleur | la piste : rose CHORDS, bleu BASS, menthe ARP, lilas MELODY, aqua DRUMS. L'accent choisi dans SETUP › SCREEN prend la place du rose |

**En haut** : une ligne d'état (tempo, position, horloge, Wi-Fi, MIDI, processeur), un dessin, une bande (les accords, le son, le morceau), un pied (les voix, le niveau, le mode ; un message quand il y en a un). Le dessin suit la croix d'en bas et montre ce qui joue vraiment. Après un geste qui fait quelque chose (couper, effacer, enregistrer, ouvrir…), un autre passe une seconde ou deux.

Un dessin bouge dix fois par seconde au plus, moins quand le processeur est chargé : le son passe avant. Celui d'une page qui arrive s'affiche tout de suite, puis attend un peu avant de bouger.

## Les dessins

| Page | En haut |
|---|---|
| **STEPS** | CHORDS : les tulipes, une par coup. BASS, MELODY : les oiseaux, à la hauteur des notes. ARP : la grenouille, sur les notes de l'accord. DRUMS : la vague, un fil par fût. TRACK, ou la longueur de la batterie : l'escargot, la piste entière |
| **CHORD** | la flûte, ses tuyaux sont l'accord ; sur un degré, le poteau : ce qui vient souvent ensuite ; la tonalité ouverte, le carillon |
| **SOUND** | OSC : la balance ; GLIDE et MODE, le patineur. FILTER : l'iris. ENV : les montagnes, à la vraie forme du son. LFO : le bateau. MORE : le spirographe (les voix), la colline (LO-FI), l'ampoule (CLIP), le phare (PAN, STEREO, ECHO, VOLUME). La liste des sons : le ciel, une constellation par famille. ♪ : la pieuvre au piano. Un fût : la goutte. Un sample : les ciseaux |
| **SETUP** | PLAY : le métronome, le coucou (l'horloge), le galet (l'écho), le casque, le nœud (la charge du processeur). TRACKS : la cheffe d'orchestre. MIDI : la ficelle jusqu'au Mac ; les réseaux, les coquillages. SONG : les disques ; un morceau qui part au Mac, la bouteille à la mer, et un qui en vient, la même, qui arrive. SCREEN : les crayons. GROUP : les canetons. Le clavier : la plume |
| **LIVE** | PLAY, SCENES, MIX : la grande roue, une cabine par scène. HOLD : le ruban ; un nuage au doigt, le kaléidoscope |

**Les sons d'un fût.** Soixante et un kicks, cinquante et une caisses, cinquante-quatre charleys. DRUMS › SOUND les donne comme ceux des autres pistes : ‹ et › sous KICK, SNARE et HAT, L tenu pour passer à la famille d'à côté ; le nom ouvre la liste, sept ou huit pages puis la carte ; SMPL va droit à la carte. Leurs noms français, famille par famille, sont dans le [`LISEZMOI.md`](../LISEZMOI.md) de la racine (« Batterie ») ; à l'écran : BASIC, MACHINE, SUB, TECHNO, HARD, ACOUSTIC, ELECTRO, HANDS, CYMBALS, PERC.

## Les mots

Les noms des sons d'usine sont traduits à l'écran seulement ; tes noms à toi restent, en capitales et sans accents. Les notes ne changent pas (C3 : le Do du milieu).

| Avant | Ici | | Avant | Ici |
|---|---|---|---|---|
| Pas, Accords, Son, Réglages | STEPS, CHORD, SOUND, SETUP | | Coupure, Réso, Satur., Bruit | CUTOFF, RESO, DRIVE, NOISE |
| Jouer, Scènes, Gestes, Mixage | PLAY, SCENES, HOLD, MIX | | Attaque, Déclin, Maintien, Relâche | ATTACK, DECAY, SUSTAIN, RELEASE |
| Vélocité, Durée, Chance | VEL, LENGTH, CHANCE | | Tenue, Courbe, Effet | HOLD, CURVE, AMOUNT |
| Frappes, Place | ROLLS, PLACE | | Forme, Vitesse, Tempo (LFO) | SHAPE, RATE, SYNC |
| Fondam., Qualité, Renvers. | ROOT, TYPE, INVERT | | Glisse, Jeu | GLIDE, MODE |
| Demi-t., Désacc. | SEMI, DETUNE | | Écart, Dérive, Pano | SPREAD, DRIFT, PAN |
| Étouffe, Accord (d'un fût) | CHOKE, TUNE | | Grain, Nuage | CLOUD |
| Projet, Enregistrer, Ouvrir | SONG, SAVE, OPEN | | Bégaiement, Gel | STUTTER, FREEZE |
| Ensemble, Mener, Rejoindre, Miroir | GROUP, LEAD, JOIN, MIRROR | | Revenir à la scène, Garder | REVERT SCENE, KEEP |
| Mac (l'envoyer à l'Atelier), Du Mac (en attendre un) | MAC, IMPORT | | | |

La table entière : `source/ui/textes.c`.

## Ce qui a changé de place

- Sur les réseaux, CONSOLE SETTINGS et OFF sont en bas.
- Sur GROUP, MIRROR est toujours affiché.
- La flûte écrit l'octave d'un accord quand ce n'est pas la 3 (OCT 4).
- Sur CHORD, LINK place l'accord choisi au plus près de celui d'avant (renversement, octave, + BASS ; le premier : du dernier), le fait entendre, puis choisit le suivant. Le compte d'accords, à côté, n'est plus qu'un nombre ; quand le morceau a plusieurs scènes, le nom de celle qu'on entend prend sa place, et la tonalité passe en petites lettres (« Des accords pour chaque scène »).
- TYPE a dix sortes de plus : m11, 13, 13sus, 7b9, 7#9, 7alt, maj7#11, mMaj9, 69 et m69. Dans les cases : MI11, 13, 13SU, 7B9, 7#9, 7ALT, M#11, -MA9, 69, MI69.
- Dans LIVE, ce qui attend se lit aussi en haut, avec le compte à rebours.

La liste des morceaux ne dit ni leur tempo ni leur ton, que la maquette montrait : le jeu ne les connaît qu'une fois le morceau ouvert.

## Des accords pour chaque scène

Un morceau a huit suites d'accords, de **A** à **H**, de seize accords au plus. Chaque scène joue la sienne ; plusieurs scènes peuvent jouer la même. Un morceau d'avant a tout en A et joue comme avant.

- **CHORD montre et écrit les accords de la scène qu'on entend** ; à l'arrêt, ceux de la scène d'où l'on repartira. En haut, à droite de la tonalité : son nom. Souligné de rose : elle a les siens. Sans trait : elle joue ceux du morceau, A.
- **Toucher ce nom** ouvre les scènes à la place des cinq réglages de l'accord. Toucher un accord, un degré ou la tonalité les referme ; le nom aussi.
  - **OWN CHORDS** : la scène prend des accords à elle, copiés de ceux qu'elle avait ; ce qu'on y change ne touche plus les autres. En jouant, l'accord qu'on entend ne change pas. Éteint : elle est déjà seule à jouer les siens.
  - **‹ et ›** : elle joue ceux d'avant ou d'après, parmi ceux que le morceau a. Ceux qu'elle quitte y restent, on y revient de même.
  - **Une scène, avec sa lettre** : la toucher montre ses accords. En lecture, elle part comme depuis LIVE › SCENES, à la mesure (ou ce que dit BAR, 4 BARS, END) : en tirets d'ambre, elle attend ; la retoucher l'annule.
  - **À la croix** : sur le nom, A les ouvre ; puis bas, des degrés à ‹, › et OWN CHORDS, et encore bas, aux scènes. A fait ce que fait le stylet.
- **LIVE › SCENES** : la lettre de chaque scène à côté de son numéro, dès que l'une n'est plus en A. Une scène qu'on ajoute garde les accords qui jouent.
- **Un morceau d'une seule scène** garde la page CHORD d'avant : la tonalité en grand, et le nombre d'accords.
- **Un morceau se rouvre dans la scène où on l'a enregistré**, avec ses accords. Un morceau tout en A, dans la première, comme avant.
- **D'où ils se comptent** : A continue d'une scène à l'autre, depuis le début du morceau. Les autres commencent avec leur scène, sur son premier temps, et tournent tant qu'elle dure.
- **En lecture**, une scène qui part amène ses accords à l'écran : ce qu'on réglait du doigt se lâche, pour ne pas écrire dans les siens.
- **À plusieurs** : un membre joue et montre les accords de la scène de son chef, avec leur nombre à la place du nom ; les siens ne changent pas. Un miroir montre tout. Un membre d'une version d'avant joue A sous toutes les scènes : le chef le dit (« ANA ONLY PLAYS CHORDS A »).
- **Avec une version d'avant** (l'iPhone, la 3DS, l'iPad, le Lab, l'Atelier pas encore mis à jour) : un morceau resté tout en A s'y ouvre toujours. Dès qu'une scène a ses accords, il y est illisible : mettre la console à jour d'abord.

## Sur la carte

Une fois, carte branchée au Mac :

```bash
pieuvre/outils/carte.sh sauver
```

Elle copie tes morceaux, tes réglages, tes sons et tes ROM dans un dossier daté de `TakoTakt-DS-archives/`, et relit la copie. Rien ne s'écrit sur la carte. Avec le dossier qu'elle donne, `carte.sh essayer <dossier>` ouvre, joue et enregistre chaque morceau sur une copie, dans l'émulateur.

```bash
pieuvre/outils/carte.sh poser
```

Elle sauve encore, puis met `takotakt.nds` et `takotakt-lab.nds` à la place de celles d'avant, qui restent à côté : `takotakt-avant.nds`, `takotakt-lab-avant.nds`. Elle remonte la carte, relit tout, vérifie que rien d'autre n'a bougé, et éjecte. `carte.sh revenir` remet celles d'avant.

**Les deux ROM vont ensemble** : le Lab du même code écrit des sons que l'ancienne DS ne lit pas.

**Un morceau enregistré ici ne s'ouvre plus dans l'ancienne** (projets en version 10). L'ouvrir et le jouer ne change rien au fichier. La sauvegarde a tes morceaux d'avant.

**Le miroir et l'ensemble** demandent la même version partout. L'iPhone, la 3DS et la box à la version 1264 ne suivent pas cette ROM en miroir, et elle ne les suit pas ; un morceau envoyé d'ici ne s'ouvre pas chez eux. Cela se règle à la prochaine publication, qui les met tous à jour ensemble.

## La compiler, l'essayer

- `make -C pieuvre` : `pieuvre/takotakt.nds`. À la racine, `make` fait toujours celle d'avant, du même nom : regarder le dossier.
- `make -C pieuvre/essais` : 0 échec, une minute et demie. Ce que fait chaque essai : [`essais/LISEZMOI.md`](essais/LISEZMOI.md).
- `essais/passe.sh` : chaque planche de la maquette à côté de l'écran de la ROM, à regarder.
- Le code, ses règles et ses pièges : [`CLAUDE.md`](CLAUDE.md). Le plan et ses mesures : [`PLAN.md`](PLAN.md).

## Vérifié, et pas

**Vérifié, sur le Mac et dans melonDS** : l'essai d'interface du jeu, tous ses gestes et des dizaines de milliers au hasard, chaque image contre un écran redessiné ; les 86 états de la maquette ; l'ancienne interface et la nouvelle en miroir l'une de l'autre, dans les deux sens ; toutes les pages en jouant, dix minutes, 78 % du processeur au pire (79 avec le Wi-Fi allumé), aucun décrochage avec la démo ; trente vrais morceaux, des versions 4 à 9, ouverts, joués, enregistrés (le plus chargé monte à 83 % en changeant de page sans arrêt) ; huit démarrages de suite entre elle et le Lab ; la ROM elle-même, ouverte et jouée à l'écran.

**Un accroc qui reste** : ouvrir, pendant que ça joue, un morceau qui charge un gros sample coupe le son un instant. (Ouvrir la liste des morceaux et enregistrer le faisaient aussi, dans l'ancienne ROM comme dans la première posée ; corrigé le 28 décembre 2026.)

**Vérifié sur la vraie DS** (28 décembre 2026) : elle démarre, joue, enregistre, et tout s'y lit.

**Pas vérifié** : la charge réelle sur la console (melonDS ne compte pas les ratés du cache), l'écoute, le Wi-Fi quand il transporte quelque chose, deux vraies consoles, un sample qui joue pendant qu'on mesure.
