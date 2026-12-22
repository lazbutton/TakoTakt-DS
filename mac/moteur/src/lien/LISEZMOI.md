# lien : la prise du moteur et le protocole de son côté

- `serveur.*` : la prise Unix, le secret, le bonjour, l'arrêt quand l'entrée standard se ferme. Il n'attend jamais l'app : ce qu'elle ne lit pas reste dans une file ; la position et les niveaux se jettent plutôt que de s'y ajouter.
- `moteur.*` : ce que le moteur fait de chaque message (`recu`), et ce qu'il dit de lui-même (`dire`). **Apprendre un message au moteur, c'est l'ajouter à `recu`** ; le reste répond `ignore`.
- `passage.*` : le moteur Atelier dans le fil du son. Il mêle ses pistes au son de la console, et lui passe ce que le séquenceur vient de décider pour elle.
- `claviers.*` : les claviers MIDI branchés, ce que joue chacun, sa pédale, ses notes tenues. Ses messages arrivent dans le fil de Core MIDI ; les notes et l'horloge partent droit au fil du son, le reste (molettes, boutons, un clavier qui arrive) attend la ronde, qu'un tuyau réveille.
- `moteur_midi.cpp` : la part du MIDI dans `Moteur` : ses messages, et ce que la ronde en porte.
- `export.*` : l'export, dans un autre processus (`--rendre`) : la musique continue, et le fichier est celui de `--rendre`.

## Qui mène

- **Un projet de l'app** (`projet_debut` … `projet_fin`, et un moteur neuf) : le séquenceur Atelier (`sequence/conducteur.*`). Il joue toutes les pistes ; celles du côté DS, par la console, qui n'emploie plus son propre séquenceur. `transport`, `scene` et la `position` sont les siens.
- **Un `.sds` seul** (`ds_projet` hors d'un projet : l'écoute d'Importer) : la console, avec son séquenceur. C'est la DS, telle quelle. Le séquenceur Atelier se tait jusqu'au prochain projet.
- **L'export** reste celui de la console seule, avec son séquenceur (S19 le refera) : ce qu'on a changé dans les pas de l'Atelier n'y est pas. Les coupures, l'écoute seule et le tempo (arrondi à l'entier), si.

**L'écart entre les deux côtés.** Le séquenceur tourne dans le fil du son, à la trame qui sort. Le moteur Atelier la rend 33 trames plus tard à 48 kHz (`Atelier::retard`) ; la console, qui calcule d'avance, `FilConsole::retard()` trames plus tard : deux blocs de la carte et une dizaine de millisecondes. Cet écart est fixe tant que la sortie est ouverte, à la trame près. Le côté DS sonne donc après l'autre de :

| Bloc de la carte | 44,1 kHz | 48 kHz | 96 kHz |
|---|---|---|---|
| 64 | 13,3 ms | 13,5 ms | 11,9 ms |
| 128 | 16,2 ms | 16,1 ms | 13,2 ms |
| 256 | 22,0 ms | 21,5 ms | 15,9 ms |
| 512 | 33,6 ms | 32,1 ms | 21,2 ms |

(`make -C mac banc`, `brancher_l_ecart_entre_les_deux_cotes`.) S19 l'annule en retardant le côté Atelier d'autant : les deux nombres sont là.

## Les claviers

- **Ce que joue un clavier** : la piste choisie dans l'app (`midi_piste`), une piste fixe, ou celle de son canal comme la DS (1 à 4, et 10 pour la batterie). Jamais vu, il joue la piste choisie ; une session MIDI réseau (la DS), celle du canal.
- **La batterie** : les notes General MIDI des fûts (Kick C1, Caisse D1, Charley F#1…, et leurs voisines) de B0 à B2 ; à partir de C3, une touche blanche par fût, comme au clavier du Mac ; plus bas, comme la DS.
- **La pédale** (contrôle 64) garde les notes. La molette (1), la hauteur et le toucher vont à la piste. Les autres boutons vont à l'app (`controle_midi`), qui sait lequel mène quelle macro : le réglage est ainsi dans le projet, et s'annule.
- **La carte fermée** : une note l'ouvre ; en EXT, une horloge qui bat aussi, et elle la garde ouverte.
- **Deux horloges à la fois** : la première garde la main, tant qu'elle ne se tait pas une seconde.
- **Une limite** : quand on suit une horloge, les effets de l'Atelier prennent son tempo ; l'écho de la console DS garde celui du morceau.
- **Pendant l'écoute d'un `.sds`**, la console mène : les notes y vont par le fil des ordres, l'horloge ne fait rien.

## Ce que fait chaque message

Deux côtés jouent : la console DS, et le moteur Atelier (`noyau/atelier.h`). `piste.cote` dit qui joue chaque piste (0 : la DS ; 1 : l'Atelier, par défaut). Un réglage va aux deux : chacun prend ce qu'il joue.

| Message | Ce qu'il fait |
|---|---|
| `projet_debut` … `projet_fin` | Un projet entier, des deux côtés. Le moteur Atelier le construit à côté et l'échange à la fin, sans bloquer le son. Rien ne change avant la fin ; alors le séquenceur Atelier prend son morceau, la console charge son `ds_projet` (vide s'il n'en a pas), puis prend les réglages ci-dessous, **partis de leurs valeurs par défaut** : une piste coupée dans le `.sds` et pas dans le projet s'entend. Répond `position` (au début, à l'arrêt) |
| `ds_projet` seul | Charge ce projet, tel que la DS le joue (l'écoute d'Importer) : la console mène, ses cinq pistes passent du côté DS. Arrête la lecture. Répond `position`, ou `erreur` 3 et rien ne change |
| `transport` | Lit depuis cette mesure (déjà en lecture : repart de là), ou arrête |
| `scene` | Attend selon `morceau.depart` (à l'arrêt : tout de suite) ; redemandée, s'annule |
| `verrou` | Un pas verrouille un réglage de sa piste, ou le relâche. Hors de sa portée, sur un pas qui n'existe pas, ou d'un réglage qui ne se verrouille pas : `erreur` 1. Une piste du côté DS n'en joue rien |
| `note`, `frappe` | Le clavier et les pads, au côté de leur piste. La DS a trois fûts : les autres ne font rien de son côté |
| `tout_relacher` | Des deux côtés |
| `effet`, `effet_deplacer` | Le moteur Atelier pose, retire (sorte 0), déplace un effet. Une sorte que personne ne fait encore : `ignore` (quoi 2, la tranche, l'emplacement, la sorte) |
| `fil`, puis `fil.*` par `reglage` | La table des fils de modulation de la piste, dans le moteur Atelier |
| `lfo_dessin` | Le dessin d'un LFO d'une piste, gardé par le moteur Atelier (`lot.dessins`) ; sans point : retiré |
| `molette` | La molette de hauteur, celle de modulation, le toucher d'une piste du côté Atelier |
| `reglage`, `reglages` | La console suit `tranche.muet` et `tranche.solo` (tranches 0 à 4 ; l'écoute seule l'emporte sur le muet), `piste.cote`, `morceau.tempo`, `morceau.swing`, `morceau.depart`, `fut_jeu.muet` (rangs 0 à 2). Le moteur Atelier prend tout ce qui a une place dans la table d'une tranche (l'instrument, les fûts, les effets posés, les macros, la tranche), `fil.*` et `morceau.tempo`. Le séquenceur prend le morceau, les accords, les scènes, les motifs, les pas, les frappes et les coupures ; ceux d'un même `reglages` sont pris au même tour. Un pas changé vaut au tour suivant (1,3 ms) |
| `midi_lire` | Ouvre le MIDI du Mac la première fois ; répond `midi_ports`, qui revient à chaque clavier branché ou débranché |
| `midi_entree` | Ce qu'on fait d'un clavier, même absent : l'écouter ou non, ce qu'il joue, si son horloge peut mener. Écarté ou débranché, ses notes tenues se relâchent |
| `midi_sortie`, `midi_piste` | Où part l'horloge du morceau ; la piste que jouent les claviers |
| `sorties_lire`, `sortie` | Répondent `sorties`. Une sortie qui ne s'ouvre pas : `erreur` 4, et celle d'avant reste |
| `exporter` | Le projet tel qu'on l'entend (coupures, écoute seule, tempo). `mesures` 0 : un tour. `frequence` 0 : 48 000. Un seul à la fois |

Ce qu'il dit, trente fois par seconde au plus, et seulement s'il y a du neuf : au repos il se tait. `position`, `niveaux` et `voix` sont ceux de ce qu'on **entend**, le retard de la carte compris.

- `position` : à l'arrêt, elle garde l'endroit où la lecture s'est arrêtée. Elle suit le retard du côté qui joue ; des deux côtés à la fois, celui de l'Atelier.
- `niveaux` : tranches 0 à 4 (les pistes ; du côté DS sans leur écho, du côté Atelier après leur fader), 5 et 6 (les retours : l'écho de la console et ce que l'Atelier y envoie), 7 (le général de l'Atelier, par où passe aussi le son de la console) ; les fûts (les trois de la DS, ou les huit de l'Atelier si la batterie est de son côté). L'intensité et la vraie crête valent −200 (S19). Un sinus au plus fort fait 0 dB de crête et −3 dB en RMS.
- `voix` : le total est celui des voix des deux côtés (32 chacun au plus) ; le cinquième nombre est celui des fûts qui sonnent, hors du total.
- `note_jouee` : chaque note jouée à la main, au clavier MIDI ou dans l'app (`note`, `frappe`), avec la place du morceau qu'on entendait. Rien pendant l'écoute d'un `.sds`.
- `horloge_midi` : l'horloge reçue, en EXT : aucune, elle bat, elle est suivie ; et son tempo. `position.tempo` est alors le sien.
- `charge` : deux fois par seconde, tant que ça joue. Le temps de calcul de la console, plus le temps passé par le moteur Atelier dans le fil du son.

Pas encore reçu : `ecoute` (S19).

Une sortie changée en jouant (un casque branché) : la lecture continue de là où elle en est, à la nouvelle fréquence. Carte fermée, rien ne lit les files du fil du son : le moteur les vide lui-même (`a_l_arret`), un réglage ne se perd jamais.

**Essayer** : `essais/lien/regie.h` fait tourner le moteur entier dans l'essai, par ses messages, l'essai donnant lui-même les blocs de la carte. Tout y est répétable, et `Espion` note ce que le séquenceur fait jouer.

La carte s'ouvre au premier son demandé et se ferme après une minute de repos : ouverte, elle empêcherait le Mac de dormir.
