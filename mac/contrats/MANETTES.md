# Les manettes : ce que chaque appareil envoie et accepte

Les faits sur lesquels l'app est codée, chacun avec sa source. Le code qui s'en sert : `mac/app/src/modele/manettes/` (`apc.ts` et `minilab.ts` : un fait y tient en un seul endroit). Relevé le 23 décembre 2026, **sans aucun appareil branché** : ce qui reste à vérifier à la main est à la fin.

Les canaux se comptent ici de 0 à 15, comme dans les octets (le « canal 10 » d'un manuel est le 9). `0x` : hexadécimal ; `n°` : décimal.

## Les sources

| Signe   | Quoi                                                                                                                                                                                                                                                                          | Valeur                                          |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **[A]** | [APC mini mk2, Communications Protocol v1.0](https://cdn.inmusicbrands.com/akai/attachments/APC%20mini%20mk2%20-%20Communication%20Protocol%20-%20v1.0.pdf), Akai                                                                                                             | officielle                                      |
| **[F]** | [APC mini mk2, Frequently Asked Questions](https://support.akaipro.com/en/support/solutions/articles/69000826280-akai-pro-apc-mini-mk2-frequently-asked-questions), l'assistance d'Akai                                                                                       | officielle                                      |
| **[M]** | [MiniLab 3 & MiniLab 37, manuel 1.0.5 (anglais)](https://dl.arturia.net/products/minilab-3/manual/minilab-3_37_Manual_1_0_5_EN.pdf), Arturia                                                                                                                                  | officielle                                      |
| **[S]** | [Le script FL Studio 1.0.1 du MiniLab 3](https://www.arturia.com/products/hybrid-synths/minilab-3/resources), publié par Arturia : ses messages, lus dans son texte                                                                                                           | officielle, mais ce n'est pas une documentation |
| **[B]** | [bitwig-extensions](https://github.com/bitwig/bitwig-extensions/tree/a9417192096f6d178a02accbb927b2ae98f3a15c/src/main/java/com/bitwig/extensions/controllers), dossiers `akai/apcmk2` et `arturia/minilab3`, le code ouvert de Bitwig ; Arturia distribue celui du MiniLab 3 | du code qui marche avec les appareils           |

Aucun code n'en est repris : seulement des numéros. Le guide de l'utilisateur de l'APC mini mk2 n'a pas été trouvé en ligne.

## L'APC mini mk2

C'est le modèle de l'utilisateur, confirmé le 23 décembre 2026. La première APC mini est un autre appareil : l'assistance d'Akai demande de ne pas confondre « APC Mini » et « APC mini mk2 » dans Live [F]. L'app ne la prend pas en charge ; ses numéros et ses couleurs n'ont pas été cherchés.

### Ses ports

| Fait                                                                                                                                                        | Source                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Deux entrées sur le Mac : « APC mini mk2 Control » (le port 0 du protocole) et « APC mini mk2 Notes » (le port 1) ; les lumières partent vers « … Control » | [B] pour les noms, [A] p. 16 pour les deux ports |

### Ce qu'elle envoie

| Commande                                   | Message                                                      | Source         |
| ------------------------------------------ | ------------------------------------------------------------ | -------------- |
| Les 64 pads                                | notes `0x00` à `0x3F`, la 0 en bas à gauche, huit par rangée | [A] p. 2, 16   |
| Les pads ne sentent pas la force           | aucune vélocité utile, aucune pression                       | [F]            |
| Les huit boutons du bas                    | notes `0x64` à `0x6B`, canal 0                               | [A] p. 2, 15   |
| Les huit boutons de droite, de haut en bas | notes `0x70` à `0x77`, canal 0                               | [A] p. 2, 16   |
| Shift                                      | note `0x7A`, canal 0, sans lumière                           | [A] p. 16      |
| Les neuf faders                            | contrôles `0x30` à `0x38`, canal 0, la position absolue      | [A] p. 16      |
| En mode Drum, les pads                     | canal 9, port 0                                              | [A] p. 16      |
| … leurs notes                              | `0x40` à `0x7F`, dans l'ordre des pads                       | [B]            |
| En mode Note, les pads                     | canal 0, port 1 : des notes à jouer telles quelles           | [A] p. 16, [F] |

### Ce qui est imprimé sous Shift

| Boutons        | Mots                                   | Source                                                    |
| -------------- | -------------------------------------- | --------------------------------------------------------- |
| Droite, 1 à 5  | CLIP STOP, SOLO, MUTE, REC ARM, SELECT | [F]                                                       |
| Droite, 6 et 7 | DRUM, NOTE                             | [F]                                                       |
| Droite, 8      | STOP ALL (CLIPS)                       | [B] : c'est ce qu'il fait ; le mot, à lire sur l'appareil |
| Bas, 1         | VOLUME                                 | [A] p. 6                                                  |
| Bas, 2 à 4     | PAN, SEND, DEVICE                      | [B] : c'est ce qu'ils font, dans cet ordre                |
| Bas, 5 à 8     | ▲ ▼ ◄ ►                                | [B] ; [F] dit que les quatre de droite déplacent la vue   |

### Ses modes

L'appareil a trois modes à lui : Session, Note, Drum.

- `F0 47 7F 4F 62 00 01 <mode> F7` : 0 Session, 1 Note, 2 Drum. L'appareil l'envoie quand on lui demande un mode, et l'ordinateur le lui renvoie [B].
- Shift + NOTE le fait passer en mode Note, où il allume ses pads lui-même [F] et les envoie sur l'autre port [A] p. 16. Le mode Drum ne s'ouvre que si l'ordinateur y consent [F].
- **L'app garde la main** : à la connexion, et après chaque Shift + NOTE ou Shift + DRUM, elle redemande le mode Session et rallume tout. Si l'appareil passe quand même dans un de ses modes, ses pads restent compris (les deux dernières lignes de « Ce qu'elle envoie »).

### Ses lumières

| Fait                                                                                                                                                                                                                | Source                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Un pad : une note (`0x9c`, le pad, la teinte). Le canal `c` est la lumière : 0 à 6, fixe, à 10, 25, 50, 65, 75, 90 et 100 % ; 7 à 10, pulsé (1/16, 1/8, 1/4, 1/2) ; 11 à 15, clignotant (1/24, 1/16, 1/8, 1/4, 1/2) | [A] p. 3                                  |
| La vélocité choisit la teinte parmi 128, qui ne changent pas ; 0 : éteint                                                                                                                                           | [A] p. 4, 5 (recopiées dans `palette.ts`) |
| Un bouton du bas (rouge) ou de droite (vert) : note au canal 0 ; 0 éteint, 1 allumé, 2 clignote                                                                                                                     | [A] p. 6                                  |
| Une couleur libre : `F0 47 7F 4F 24 <taille> <premier pad> <dernier pad> R R V V B B F7`                                                                                                                            | [A] p. 9 ; l'app ne s'en sert pas         |

### Dire bonjour

`F0 47 7F 4F 60 00 04 00 <majeure> <mineure> <retouche> F7`, « avant tout autre message propre à l'appareil » [A] p. 13. Il répond par `F0 47 7F 4F 61 00 04 …` et la place de ses neuf faders [A] p. 14 (la page dit « 4 octets » et en montre neuf). L'app s'en sert si elle arrive, et marche sans : un fader inconnu se reprend au passage.

## Le MiniLab 3

### Ses ports

Le manuel nomme « MiniLab MIDI », « DIN Thru », « MCU/HUI » et « ALV » [M] p. 23 ; Bitwig cherche « Minilab3 MIDI » sur le Mac [B]. L'app prend un port qui contient « minilab3 » ou « minilab 3 », quelles que soient les majuscules, sauf les trois autres. Le MiniLab 37 (« Minilab37 MIDI », ses pads sur deux rangées) n'est pas pris en charge.

### Ses programmes

Trois sortes, que Shift + pad 3 fait défiler : Arturia, DAW, et ceux de l'utilisateur [M] p. 12, 30. Les numéros en dépendent. **L'app se sert du programme DAW**, le seul où Shift + pad 4 à 8 et la molette centrale ont des numéros connus.

- `F0 00 20 6B 7F 42 02 02 40 6A 21 F7` : l'ordinateur est là ; `… 6A 20 F7` : il s'en va [S] [B]. À lui seul, ce message ne dit pas s'il change le programme de l'appareil.
- L'appareil annonce ses changements : `… 02 00 40 62 01 F7` (Arturia), `… 62 02 F7` (DAW), `… 63 00 F7` et `… 63 01 F7` (pads A, pads B) [B]. L'app retient le programme, pour dire lequel il lui faut ; elle allume toujours les deux banques.

### Ce qu'il envoie

| Commande                     | Programme DAW                                                                | Programme Arturia                 | Source                              |
| ---------------------------- | ---------------------------------------------------------------------------- | --------------------------------- | ----------------------------------- |
| Les huit molettes            | contrôles n° 86, 87, 89, 90, 110, 111, 116, 117                              | n° 74, 71, 76, 77, 93, 18, 19, 16 | DAW [S] [B] ; Arturia [M] p. 27, 28 |
| Les quatre faders            | n° 14, 15, 30, 31                                                            | n° 82, 83, 85, 17                 | les mêmes                           |
| La molette centrale, tournée | n° 28 : au-dessus de 64, vers la droite ; en dessous, vers la gauche         | inconnu                           | [S] [B]                             |
| … tournée avec Shift         | n° 29, pareil                                                                | inconnu                           | [S] [B]                             |
| … appuyée                    | n° 118 (127, puis 0)                                                         | inconnu                           | [S] [B]                             |
| … appuyée avec Shift         | n° 119                                                                       | inconnu                           | [S] [B]                             |
| Shift                        | n° 27 (127, puis 0)                                                          | inconnu                           | [S] [B]                             |
| Shift + pad 4 à 8            | n° 105 boucle, 106 stop, 107 lecture, 108 enregistrer, 109 tap (127, puis 0) | inconnu                           | [S] [B]                             |
| Les pads A                   | notes 36 à 43, canal 9                                                       | les mêmes                         | [M] p. 12, 29                       |
| Les pads B                   | notes 44 à 51, canal 9                                                       | les mêmes                         | [M] p. 12, 29                       |
| La force d'un pad            | sa vélocité, puis la pression de chaque pad (polyphonique)                   | pareil                            | [M] p. 12                           |
| La bande de droite           | contrôle 1                                                                   | pareil                            | [M] p. 11                           |
| Le clavier                   | des notes, sur le canal choisi par Shift + une touche (1 à 16)               | pareil                            | [M] p. 10                           |

- **La bande de droite est au clavier** (la modulation de la piste), sauf devant un kit : l'app la prend alors par `midi_surface`, et la rend ensuite (S330). Pas vérifié sur l'appareil : qu'elle garde sa valeur quand le doigt la quitte, sans revenir au milieu.
- **Les huit molettes envoient une place** de 0 à 127, pas un sens [B] (lu en programme DAW). L'app n'en prend que l'écart : une macro part de sa valeur, et arrive au bout en même temps que la molette. Rien ne saute quand on change de piste.
- **Shift + pad 1, 2, 3** (Arp, Pads A et B, Programme), **Hold**, **Oct − et Oct +** sont à l'appareil : il n'en dit rien par ces messages [M] p. 10.

### Ses lumières

Tout passe par `F0 00 20 6B 7F 42 … F7`.

| Fait                                                                                                                                                                | Source    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Un pad : `02 02 16 <pad> <rouge> <vert> <bleu>`, chaque couleur de 0 à 127                                                                                          | [S] [B]   |
| `<pad>` : `0x34` à `0x3B` (pads A), `0x44` à `0x4B` (pads B), `0x57` boucle, `0x58` stop, `0x59` lecture, `0x5A` enregistrer, `0x5B` tap (vus quand Shift est tenu) | [S] [B]   |
| Le deuxième octet est le programme : 2 pour DAW, 1 pour Arturia                                                                                                     | [B]       |
| Shift tenu, l'appareil allume lui-même les pads 1 à 3 en bleu                                                                                                       | [M] p. 12 |

### Son écran

Deux lignes : `04 02 60 1F 02 01 00 01 <ligne 1> 00 02 <ligne 2> 00`, en ASCII, 31 caractères au plus par ligne [S]. Les accents n'y passent pas : « Mélodie » s'y écrit « Melodie ».

## La BCR32

Rien n'est vérifié, rien n'est codé : S84, quand elle sera là. Ce que ses couronnes acceptent de l'app est la première chose à regarder.

## À vérifier à la main

Appareils branchés, avec l'outil du moteur (S61) : `atelier-moteur --midi ecouter` écrit ce qui arrive, `--midi allumer <nom>` allume les pads, `--midi envoyer <nom> <octets en hexadécimal>` essaie un message d'ici. En face, l'endroit à corriger si le fait est faux.

### L'APC mini

|     | Quoi                                                                                                                                   | Où le corriger                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1   | Le nom exact de ses deux ports                                                                                                         | `reconnaitre`, `profils.ts`                   |
| 2   | Les mots imprimés sous Shift : droite 8, bas 2 à 8                                                                                     | rien dans le code, seulement la page de l'app |
| 3   | Shift + NOTE, puis Shift + DRUM : l'appareil change-t-il d'allure tout seul ? Le message `F0 47 7F 4F 62 00 01 00 F7` le ramène-t-il ? | `SESSION`, `apc.ts`                           |
| 4   | Un pad arrive au canal 0, hors de ses modes Note et Drum                                                                               | `commandeApc`, `apc.ts`                       |
| 5   | Les huit teintes, à l'œil : Kick, Batterie et Caisse, Charley se distinguent-elles ? Le rose est-il rose ?                             | `TEINTES_FORCEES`, `apc.ts`                   |
| 6   | La lumière à 10, 50 et 100 % : l'écart entre une note et sa tenue se voit-il ?                                                         | `niveau`, `apc.ts`                            |
| 7   | Compo (S103) : un bouton de droite tenu dit quand il se lâche, même après d'autres boutons ; vert et menthe se distinguent             | `roles-apc.ts`, `teintes.ts` de `compo/`      |

### Le MiniLab 3

|     | Quoi                                                                                                          | Où le corriger                                                  |
| --- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | Son nom de port exact                                                                                         | `reconnaitre`, `profils.ts`                                     |
| 2   | Le message d'accueil le met-il en programme DAW, ou faut-il Shift + pad 3 ?                                   | `ACCUEIL_MINILAB`, `minilab.ts` ; sinon la page de l'app le dit |
| 3   | En programme Arturia : les numéros de la molette centrale, de Shift, de Shift + pad 4 à 8                     | `CONTROLES`, `minilab.ts`                                       |
| 4   | Une molette au bout de sa course : répète-t-elle 127 (ou 0), ou se tait-elle ?                                | rien à corriger si elle se tait : revenir en arrière suffit     |
| 5   | La pression d'un pad est bien envoyée, et pad par pad                                                         | `commandeMinilab`, `minilab.ts`                                 |
| 6   | Les pads prennent les couleurs de l'app, et les gardent quand on les frappe                                   | `lumieresMinilab`, `minilab.ts`                                 |
| 7   | L'écran montre les deux lignes, et les garde                                                                  | `ecranMinilab`, `minilab.ts`                                    |
| 8   | Le clavier n'est pas au canal 10 (Shift + une touche le change) : ses notes 36 à 51 passeraient pour des pads | à dire dans la page de l'app                                    |
| 9   | Un effet tenu : la dose de départ (la moitié) et la course de la pression, au doigt                           | `DOSE_AU_REPOS_DU_DOIGT`, `minilab.ts`                          |

Un numéro faux se corrige aussi sans toucher au code : `Reglages.appris` dit qu'un message vaut telle commande, et l'emporte sur le profil.
