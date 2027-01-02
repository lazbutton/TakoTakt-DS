# Le logiciel du Pupitre V1

Pour l'ESP32-S3-DevKitC-1. Un seul câble USB : un contrôleur MIDI et une carte réseau. Et un réseau Wi-Fi ouvert entre la DS, l'iPhone, l'iPad et le Mac.

```
./flasher.sh            # le met sur la carte branchée (prise USB) ; il se met à jour seul ensuite, boîte fermée
./compiler.sh           # pupitre.bin, avec le paquet ESP32 d'arduino-cli
cd essais && make && ./essais [graine] [dossier] && make radio && ./radio && node page.mjs
.compile/parler maison  # le Wi-Fi de chez soi : à taper dans le Terminal, le mot de passe ne s'affiche pas
```

N'installer une autre version sur la carte que si son propriétaire le demande.

## Ce qu'il fait

- **Sans app** : les dessins de Tako, gravés dans la carte. NO MAC ou OPEN ATELIER (la ficelle) ; un cran de Tako, WIFI (le pont) ; un autre, SCREEN (le réverbère) : lumière, repos, sommeil, image retournée. Les molettes 1 à 4 sont un contrôleur MIDI ordinaire.
- **Avec une app** (la maquette aujourd'hui, l'Atelier plus tard) : elle dessine, il affiche. `PROTOCOLE.md`.
- **Il apprend ses molettes** : la première fois, en tenir une deux secondes ; ensuite Tako, sur l'accueil. Il demande chacune : la tourner à droite, la cliquer. Un fil échangé, A et B inversés, l'image à l'envers : corrigés là, sans ressouder.
- **Le réseau** « Pupitre », 2,4 GHz, sans mot de passe (la DS ne sait pas faire autre chose), sur le plus calme des canaux 1, 6 et 11, gardé d'un démarrage à l'autre. Les appareils se voient entre eux, et voient le Mac par le câble USB. Le Mac garde son Wi-Fi et Internet ; il est toujours 192.168.4.2, la carte .1, chaque appareil garde la sienne à partir de .10.
  - Isolé : il ne mène ni à la box de la maison, ni à Internet.
  - Un appareil inconnu frappe : NO (molette 1) ou YES (molette 4). Sans réponse, il reste connecté et attend sur la page WIFI (IN ?) ; seul NO le renvoie, pour cinq minutes. Tant qu'il n'est pas entré, rien ne passe entre lui et le Mac. Du Mac : `.compile/parler porte oui`. Un clic, puis un autre, sur un appareil de la page WIFI l'oublie. Laisser entrer un appareil, ou ouvrir la porte à tous, est au propriétaire.
  - L'iPhone est tenu éveillé tant qu'une DS est là (dix pings par seconde), comme le fait la box : 4 ms au lieu de 60 à 140.
  - Un morceau qui part de la DS vers l'Atelier : le pigeon, avec son nom.
- **Par la maison** : si la carte connaît le Wi-Fi de la maison et le trouve, la DS sur « Pupitre » y passe à travers elle. Le Mac reste sur son Wi-Fi, sans câble ; la carte n'a besoin que d'un chargeur.
  - La règle : la maison d'abord ; sans elle, par le câble. `parler chemin cable` force le câble, `chemin auto` y revient.
  - `parler maison` demande le nom et le mot de passe. Ils vont dans la mémoire de la carte et n'en ressortent pas : ni dans `parler etat`, ni à l'écran. Ils y sont en clair : `parler maison oublie` avant de la prêter.
  - La DS reçoit son adresse de la box, dans la minute si elle était déjà là. Chez la box, une seule machine se voit : la carte.
  - La page WIFI : HOME quand elle y est, HOME... quand elle cherche, WRONG PASS, NO HOME. « Pupitre » prend le canal de la box : après `parler maison`, relancer la connexion sur la DS.
  - La box s'éteint : la carte la rappelle 45 secondes sans bouger personne, puis passe par le câble ; elle la cherche ensuite toutes les deux minutes, seulement quand personne n'est dans l'air.
  - La porte vaut aussi pour la maison. Mais le réseau est ouvert et une adresse radio s'imite : une DS n'a donc pas le droit d'ouvrir de connexion TCP vers la maison (elle n'en a pas besoin), et mieux vaut éteindre le réseau quand on ne s'en sert pas.
  - Ne passent pas : l'IPv6, et vers une DS seule le Bonjour des autres machines.

## Où est quoi

`pupitre/src/coeur` : du C pur, sans la puce, essayé sur le Mac (`ecran`, `mains`, `dialogue`, `pont`, `pages` ; `films.c` est fabriqué par `outils/graver.mjs` d'après les dessins). `pupitre/src/puce` : la dalle, le câble, la radio. `pupitre/pupitre.ino` : les tâches. `outils/parler.swift` : lui parler depuis le Mac (`.compile/parler etat | reseau oui|non | porte oui|non | maison | chemin auto|cable | ecoute 20`) ; `outils/direct.c`, le même sans le MIDI du Mac. `.compile/` se refait par `./flasher.sh` ou `./outils.sh`.

`essais/essais.c` : le cœur, devant une fausse box, une fausse DS, un faux Mac. `essais/radio.cpp` : la vraie tâche radio au temps simulé, avec une fausse puce. `essais/page.mjs` : la maquette dans un Chrome sans fenêtre, contre le code de la carte. `essais/reel.mjs` : la même contre la carte branchée.

## Ce qu'il a fallu apprendre

- La DS ne se dit connectée (`Wifi_AssocStatus` de dswifi) qu'avec une adresse et un serveur DNS. Elle seule en reçoit un : la carte, qui n'y répond pas.
- Quand la carte redémarre sous elle, la DS se raccroche à l'air sans rien demander. La carte lui fait redemander son adresse toutes les minutes ; si elle reste muette, relancer la connexion sur la DS.
- La puce nue se présente un quart de seconde avec le numéro USB 303A:1001, qu'Arduino donne d'office à tout croquis : en la rangeant, le serveur MIDI de macOS emportait le Pupitre avec elle. D'où son numéro à lui (303A:4028), et 0,8 seconde débranché avant d'arriver.
- « Es-tu là ? » (ARP) ne se demande pas à un appareil qui vérifie encore que son adresse est libre : il la rendrait.
- Le point d'accès de la puce passe lui-même les trames d'un appareil sans fil à un autre : ne jamais les réinjecter.

## Vérifié, pas vérifié

- Sur le Mac : 1 336 000 contrôles par passage, sous les gardiens de mémoire du compilateur, 0 échec ; 565 images de dessins relues point par point ; les trames relues par `tcpdump` ; la radio, 36 contrôles ; onze sabotages, tous vus. Compilé sans avertissement.
- Sur la vraie carte, le 29 décembre 2026 : écrite sans un bouton en quinze secondes ; un bonjour MIDI revient en 2 ms, 250 images de la maquette en 8 s ; la carte réseau du Mac à 1 ms, sa route et Internet inchangés ; une vraie DS entrée, connectée, jointe en 5 ms.
- Les cinq molettes, tournées et cliquées sur la vraie carte le 1er janvier 2027 (`../../essai-molettes.html`).
- Pas vérifié : l'écran, un envoi de la DS au Mac par ce réseau, un iPhone, le passage par une vraie box, le MIDI après un débranchement (corrigé, pas constaté), le courant que demandent ensemble l'écran et la radio.

## La DS, sans Mac (version 1.3, 2 janvier 2027)

Le Pupitre sur un chargeur, la DS sur son Wi-Fi : quatre molettes règlent le son de la DS, Tako change de page. La DS dit le bras qu'elle montre et ses valeurs, et les molettes partent de là. Rien à changer dans ses réglages ; une ROM d'avant marche aussi, sans dire ses valeurs.

| Page | Molette 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| l'iris | CUTOFF (74) | RESO (71) | DRIVE (70) | NOISE (94) |
| le diapason | VIBRATO (1) | DECAY (75) | STEREO (93) | ECHO (91) |
| les montagnes russes | ATTACK (73) | DECAY (75) | SUSTAIN (79) | RELEASE (72) |
| le bateau | SHAPE (80) | RATE (76, 81) | DEPTH (1, 77, 92, 95) | LFO 1 TO |
| le phare | PAN (10) | STEREO (93) | ECHO (91) | VOLUME (7) |
| les ricochets | TIME (12) | RETURN (13) | | LEVEL (14) |

![Les six pages, au repos et tournées](ds-pages.png)

Entre parenthèses, le contrôle MIDI. Le bateau et les ricochets demandent la ROM qui va avec la 1.3 : avec une plus ancienne, Tako les saute, et DRIVE, NOISE, SUSTAIN et STEREO n'ont pas de nom.

- **Le bateau** : le premier LFO du bras. TO choisit ce qu'il mène, PITCH, FILTER, VOLUME ou son timbre (WIDTH, FM ou PAN, selon le son) ; il n'envoie rien, il dit de quoi DEPTH est la dose. À un changement de bras, il montre ce que le LFO pousse le plus. Un clic sur RATE : calé au tempo (de 4 BARS à 1/32), ou libre, en tours par seconde.
- **Les ricochets** : l'écho du morceau entier, le même pour tous les bras ; il se règle aussi quand la DS montre la batterie. TIME se compte en doubles croches, de 1 à 16. Combien chaque bras en prend, c'est ECHO, sur le diapason et le phare.
- **Le bras** : celui que montre la DS, son nom en haut à droite (sur le phare, en grand à gauche ; les montagnes n'ont pas la place). On en change sur la DS, le Pupitre suit à l'image même. Un cran de trop à ce moment-là reste au bras d'avant : la carte dit à qui elle parle. Sur la batterie, rien à régler encore que l'écho : les autres pages n'ont ni noms, ni nombres.
- **Qui décroche** (`ligne.h`) : la DS appelle toujours le Mac, à l'adresse de ses réglages. S'il n'y a personne, la carte répond à cette adresse-là. La carte n'appelle jamais la DS : elle oublierait l'adresse du Mac (`source/ds/reseau.c`, une invitation reçue remplace l'adresse gardée).
  - Personne n'a l'adresse : au premier appel. Quelqu'un l'a peut-être : au troisième, deux secondes après.
  - Le Mac arrive, par le câble ou à la maison : la carte raccroche, la DS le rappelle cinq secondes après. Il s'en va : elle revient en une demi-minute, le temps que la DS le comprenne.
  - L'app du Mac est là : la carte ne décroche jamais, et raccroche aussitôt si elle tenait la ligne. Tout est comme en 1.0.
  - Un Mac branché sans l'app, mais dont la session MIDI du réseau est ouverte, garde la DS : ses molettes n'y vont donc pas.
- **Les valeurs** (`son.h`) : celles de la DS, de 0 à 127, ou leur rang dans une liste. Un cran vaut un, jusqu'à six quand on tourne vite ; dans une liste, toujours un. Les nombres sont écrits comme sur la DS. Un réglage touché sur la DS, un autre son, un autre morceau : le Pupitre le montre, et le premier cran part de là, sans saut.
- **En gris** : la DS ne dit rien (une ROM d'avant le 2 janvier 2027, une console en miroir), le nombre n'est qu'une supposition. Une molette **tenue enfoncée** tourne alors sans rien envoyer : on y met le nombre que montre la DS, on la lâche, et le cran suivant part de là.
- **Rien ne se perd** : une valeur est redite deux fois dans le dixième de seconde, puis jusqu'à l'accusé de la DS.
- **Les pages de la carte** (réseau, lumière) : les molettes 1 et 4 tenues ensemble, comme avec l'app. Tako n'y mène pas : un tour de trop, et un clic coupait le réseau en plein jeu.
- **Sur la DS** : SETUP, MIDI, NETWORKS, « Pupitre » ; puis CONNECT ; puis FIXED allumé. Sans FIXED, la DS endort son Wi-Fi dix secondes après qu'on a quitté cette page, si le morceau ne se sert pas du MIDI (`economie`, `pieuvre/source/ui/ui.c`).

Où : `session` (le MIDI réseau de celui qu'on appelle), `ligne` (qui décroche, et les trames), `son` (les réglages ; ce qu'ils se disent : `PROTOCOLE.md`) ; `dessins` (les six dessins, recopiés du JavaScript et tracés par la carte, hors du verrou : ils suivent les molettes, un film gravé ne le pourrait pas). `cd essais && make ds && ./ds [graine] [dossier d'une image des pages, ou -] [parties]`.

**Vérifié, sur le Mac** : contre le vrai `rtpmidi.c`, le vrai séquenceur et le vrai synthé de la DS, huit heures de jeu simulées par passage, avec la DS d'aujourd'hui, celle de la 1.2 (neuf réglages) et celle d'avant : toutes les adresses, un quart d'heure de suite sans une coupure, 40 % de pertes, des doublons, du désordre, une minute sans air, tous les réglages tournés à la fois, la DS ou la carte redémarrées, le Mac qui arrive, part, appelle ou n'écoute pas, par le câble et par la maison. Six cents premiers crans après un autre bras, un autre son ou un réglage touché sur la DS : aucun saut. Une main qui tourne ne recule jamais, même quand la DS parle. Quatre cents changements de bras en plein geste : aucun cran au mauvais bras. Trente sabotages : tous vus, sauf un qui ne change rien. 2 470 valeurs écrites comme sur la DS. 540 images comparées aux dessins d'origine : soixante points sur quatre millions à plus d'un gris, presque tous sur une seule ligne, l'eau des ricochets.

**Le délai** : ce qui change sur la DS se voit en une à quatre images (70 ms au pire). Du contact de la molette à la trame prête, 1 à 1,5 ms, 2,5 au pire. Jusqu'au réglage de la DS, environ 12 ms, 22 au pire, avec un air à 1 à 4 ms et sa boucle à soixante images par seconde (simulés). Elle calcule ensuite son son en avance : pas compté.

**Sur la vraie carte**, le 2 janvier 2027 : la 1.1 puis la 1.2, avec sa vraie DS, « Ça marche » ; le Mac toujours en .2, à 1 ms, son Internet par son Wi-Fi ; 64 Ko de mémoire libres (89 en 1.0), sans DS.

**Pas vérifié** : la 1.3, ni sur la carte ni avec la vraie DS ; le délai réel, mesuré ; la vitesse du dessin sur la puce (les molettes ne l'attendent pas) ; la mémoire qui reste quand la DS est là (`parler etat`, `min`) ; le retour du Mac avec un vrai macOS ; le passage par une vraie box.

### La suite (proposée, rien n'est codé)

Tout demande de changer la DS (`source/`, `pieuvre/`). Les dessins existent déjà.

1. **La batterie** : la DS montre un fût, le Pupitre montre la goutte (TUNE, TONE, DRIVE, NOISE), puis les ronds dans l'eau.
2. **Le live** : une molette tenue, un geste tenu (break, roulement, écho) ; tourner, la scène d'après ; le filtre sur deux molettes. À faire en dernier : il faut d'abord choisir les gestes.
3. Plus petit : les dessins respirent avec les notes du bras (la DS doit les dire même quand le morceau ne sort pas en MIDI) ; changer de bras depuis le Pupitre ; le second LFO.

## La marge du prototype (à enlever pour la vraie version)

Les pages de la carte se tiennent à `MARGE` points de chaque bord (`pupitre/src/coeur/ecran.h`, 4). Pour l'enlever : la mettre à 0, `node outils/graver.mjs`, puis `./flasher.sh`. L'image de l'app n'est pas touchée : sa marge est dans la maquette (`../LISEZMOI.md`).
