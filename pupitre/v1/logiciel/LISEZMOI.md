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

## La marge du prototype (à enlever pour la vraie version)

Les pages de la carte se tiennent à `MARGE` points de chaque bord (`pupitre/src/coeur/ecran.h`, 4). Pour l'enlever : la mettre à 0, `node outils/graver.mjs`, puis `./flasher.sh`. L'image de l'app n'est pas touchée : sa marge est dans la maquette (`../LISEZMOI.md`).
