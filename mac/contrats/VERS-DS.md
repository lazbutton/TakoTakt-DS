# Vers la DS : ce que l'app demande, ce que le moteur écrit

`atelier-moteur --vers-ds <demande.json | -> <dossier>` écrit un morceau que la DS ouvre : `<dossier>/projets/<fichier>.sds`, à la version 11 quand des scènes ont leurs accords à elles, à la 10 sinon (plus bas), et les sons du Lab dont il a besoin, `<dossier>/sons/<nom>.son`. C'est le dossier `takotakt/` d'une carte. La demande vient de `versDs` (`mac/app/src/modele/versDs.ts`), la réponse sort en JSON. C'est l'import à l'envers (`IMPORT.md`).

## Qui fait quoi

- **L'app** choisit les bras, leur place, leur variation, et met les pas à la mesure de la DS. Elle sait donc, avant d'écrire, tout ce qui se perd.
- **Le moteur** trouve les sons : le patch de la DS dont l'import tomberait le plus près de celui de l'Atelier (`moteur/src/outils/patch_proche.h`), les niveaux, et les sons du Lab.
- **Le code du jeu** a le dernier mot : `projet_valider` relit ce qui est écrit.

**Ce que la DS sait en revient à l'octet près.** Un morceau repris de la DS et laissé tel quel rend son `.sds`, à la version 10 ou 11 (`"pareil": 1`) ; un bouton tourné ne change que lui.

## La demande

```
{ "format": "takotakt-vers-ds", "version": 1,
  "base": "U1lEUw…",                       // le .sds d'où vient le morceau, en base 64 ; absent : un morceau neuf
  "nom": "Moon", "tempo": 124, "swing": 50, "tonique": 0, "mode": 1, "septiemes": 0,
  "horloge": 0, "envoi_horloge": 0, "depart": 0,
  "general": -2.5,                         // le fader du général, en dB
  "accords": [ { "fond": 0, "qualite": 1, "renv": 0, "voicing": 0, "octave": 3, "duree": 4 } ],
  "scenes": [ { "nom": "Intro", "cycle": 8, "jouent": 255, "progression": 1 } ],     // ses accords, 0 (A) à 7 (H)
  "progressions": [ [ { "fond": 9, … } ], [], … ],             // B à H ; une liste vide garde celle de la base
  "echo": { "temps": 3, "retour": 45, "volume": -6 },          // en pas, en %, en dB
  "pistes": [ …, …, …, … ],                // accords, basse, arpège, mélodie ; null : rien n'y joue
  "batterie": { … },
  "sons": { "aurora": "VFNPTg…" } }        // les sons du Lab que le morceau porte, par leur nom de fichier
```

- **Avec une base**, tout champ absent garde le sien ; ce que l'Atelier ne montre pas (le canal MIDI, le second sample d'un nuage, les pas d'après la fin) en vient. Le nuage d'un son du Lab part de ses réglages `nuage.*` (S751) : intouché, il revient au même octet près. `"de"` dit de quelle piste ; sans lui, la place part vide.
- **Les pas** sont ceux de `projet_t` : `{ "on", "val", "vel", "duree", "prob" }`. `val` : la note d'une mélodie, le degré d'une basse. Un champ absent garde celui de la base.

- **Les accords** : `accords` est la progression A, celle du morceau ; `progressions`, les sept autres (absent : aucune).

### Les accords de chaque scène (S841)

La DS a huit progressions, A à H, une par scène au plus ; l'Atelier, seize suites. Les deux les comptent pareil : A depuis le début du morceau, les autres depuis leur scène. `progressionsPourLaDs` (`versDs.ts`) donne sa lettre à chacune :

- Une suite de B à H garde la sienne : un morceau repris de la DS y retourne tel quel. Au-delà de H, elle prend la première libre, d'abord parmi celles où rien n'est écrit.
- **Quand les sections repartent** (`morceau.repart`), la suite A de l'Atelier commence aussi avec chacune : elle prend une lettre qui fait de même. Sauf si toutes les scènes la jouent et que son tour tombe juste au début de chacune : elle reste en A, on entend la même chose en jouant le morceau, et il reste à la version 10.
- **Huit suites à part pour sept lettres** : celle de la première scène va en A, puisqu'elle commence avec le morceau. Relancée à la main plus tard, cette scène seule prend ses accords où en est le morceau.
- Une suite écrite que personne ne joue n'y va que si le morceau demande déjà la version 11.

**La scène où l'on est** (`projet_t.scene`, celle d'où part la lecture de la DS) reste celle de la base : la section qu'on regarde ici n'y change rien. Si l'Atelier l'a ôtée, c'est la première. La version 10 ne la porte pas.

Aucun accord ne se perd donc. La perte `repart` ne dit plus que les motifs, que la DS compte d'un trait depuis le début du morceau.

### Une DS d'avant

- **Un morceau où tout joue A s'écrit en version 10** (`octets_du_projet`, `moteur/src/ds/relire.h`, par `projet_a_ecrire` du jeu, qui fait de même sur sa carte) : 3 632 octets, que toutes les DS et toutes les apps d'avant lisent. Rien n'y manque. Les autres sont en version 11, 4 312 octets, qu'un jeu d'avant refuse.
- **`VersDs.version`** dit laquelle, avant d'écrire.
- **Par le Wi-Fi**, la DS dit ce qu'elle lit en attendant (`R_PROJET`, `source/coeur/colis.c` ; `DestinationDs.lit`) : trop vieille, l'écran le dit, et SEND n'y est pas. `Consoles.envoyer` le vérifie encore sur les octets.
- **Par la carte**, rien ne dit quel jeu la lira : l'écran prévient, et laisse envoyer.

### Une piste

```
{ "de": 1, "canal": 1, "sortie": 3, "muet": 0, "volume": -12.4, "pano": 0,       // son fader, en dB
  "longueur": 16, "octave": 0, "pas": [ … ],
  "sens": 0, "octaves": 1,                 // d'un arpège
  "egrenage": 40,                          // d'un accord, en ms
  "son": { "format": "takotakt-son", … },  // le sien, tel que l'écrit SON.md, sans plugin ni effet qui dort
  "sample": { "nom": "aurora", "boucle": 0, "envers": 0 },     // il joue ce son du Lab, à la place de ses oscillateurs
  "nomme": "absent",                       // celui que nommait la DS et que l'import n'a pas trouvé
  "console": 1 }                           // à la place de « son » : la console le jouait, son patch reste celui de la base
```

Ou, à la mélodie et à la basse, un son du Lab que la piste rejoue :

- `"boucle"` : une boucle imprimée (les champs de `PROJET.md`, « Un bras imprimé »), quatre mesures au plus. Une zone par mesure, chacune à sa note, que la piste rejoue au premier temps. La basse dit ses notes par degrés : la suite d'accords doit tomber juste dans la boucle.
- `"tranches"` : une boucle attrapée, à la mélodie seulement : les fûts du kit (`reglages`, `echantillon`), et des `pas` dont `val` est le rang du fût.
- `"nom"` : celui que la DS montrera ; `"envoi_echo"`, en %.

### La batterie

`{ "de": 1, "canal", "sortie", "muet", "volume", "longueur", "futs": [ …, …, … ] }` : kick, caisse, charley. Un fût :

```
{ "fut": 4, "nom": "Moon Clap", "muet": 0, "force": 100, "pas": [ … ],     // son rang dans le kit ; la force qu'il joue le plus
  "reglages": { "fut.modele": 5, … }, "echantillon": { … },
  "lab": { "nom": "essai" }, "nomme": "absent" }
```

Un modèle de la DS à sa famille part tel quel. Tout autre fût part en sample : sa frappe, calculée une fois à sa force.

## La réponse

```
{ "fichier": "moon", "nom": "Moon",
  "pistes": [ { "ecart": 0.2, "timbre": 1.5 }, null, … ],
  "futs": [ { "sample": "moon_kick_6e545", "cran": 0 }, … ],
  "sons": [ "moon_kick_6e545" ], "empreintes": [ "abcdef01" ], "poids": 66108, "baisse": 1.6, "pareil": 0, "corrige": 0 }
```

- **`timbre`** : ce qui sépare encore les deux sons, en dB (la moyenne des écarts par tiers d'octave, sur la phrase des sons). 0 : la DS joue le même.
- **`ecart`** : ce qui sépare leurs réglages, en %, parmi ceux que la DS partage. `demi_tons` : ce que la DS n'a pas pu accorder.
- **`cran`** : 0, le sample est entier ; 1, en mono ; 2, à 16 kHz. La DS tient 2 048 000 octets de samples (`SAMPLES_OCTETS_DS`) : les plus lourds s'allègent d'abord.
- **`empreintes`** : de chaque son, ce que la DS en joue (`fson_empreinte`), en hexadécimal. Par le Wi-Fi, elle ne reprend pas ceux que sa carte a déjà.
- **`baisse`** : la DS ne monte pas aussi haut que l'Atelier. Quand un bras y manque de place, tout descend d'autant, en dB : l'équilibre reste.
- **`corrige`** : 1 si `projet_valider` a changé quelque chose. Ce serait un défaut d'ici.
- **`{ "refus": "lourd" }`** : rien n'est écrit, et le programme rend 1. `lourd` : les samples n'y tiennent pas, même allégés. Tout autre mot dit une demande mal faite.

Un son du Lab se nomme d'après le morceau, son rôle et l'empreinte de ses octets : le même son garde son nom d'un envoi à l'autre, un autre son n'écrase pas celui-là.

## Jusqu'à la carte

`atelier-moteur --poser-carte <dossier> <carte/takotakt>` y pose ce que `--vers-ds` a écrit. Rien n'est remplacé :

- **Le morceau** dont le nom est pris en prend un libre, comme sur la DS : `moon_2`.
- **Un son** déjà là sous le même nom, et que la DS jouerait pareil (`fson_empreinte`, `source/coeur/fichier_son.h`), sert tel quel. S'il joue autre chose, il reste ; celui qu'on porte prend un nom libre, et le morceau le nomme ainsi (`colis_renommer`). Libre : ni sur la carte, ni donné par le morceau à un autre son (`colis_nomme`), même à un son qu'on n'a pas ; sinon ses pistes joueraient l'un pour l'autre.
- **Le phrygien dominant** (`morceau.mode` 7) n'est pas à la DS : elle reçoit le mineur harmonique d'une quarte plus haut, les mêmes sept notes (`tonaliteDs`, `modele/versDs.ts`). B phrygien dominant s'y lit E mineur harmonique, et en revient ainsi ; aucune note écrite ne bouge.
- **Deux sons du même nom dans un morceau** (l'un vient de la DS, l'autre de la sonothèque) : l'app les sépare avant (`nomsDesSamples`, `modele/versDs.ts`), sans égard aux majuscules, qu'une carte ne distingue pas.

Les sons d'abord, le morceau en dernier, chacun écrit à côté puis nommé d'un coup : la DS ne voit jamais un morceau sans ses sons.

## Jusqu'à la DS, par le Wi-Fi

Le même dossier part vers une DS qui attend (`app/src/principal/consoles.ts`), sous les mêmes règles : c'est elle qui range, et qui dit le nom pris. Le protocole est dans `source/coeur/colis.h` (`arrivee_t`) ; ses paquets, à l'octet près, dans `colis.c` et dans `app/src/principal/colis.ts` : changés d'un côté, ils se reportent de l'autre. Une lettre de plus garde la version, qu'un ancien de l'autre côté passe sans la comprendre ; un paquet qui change de forme la monte.
