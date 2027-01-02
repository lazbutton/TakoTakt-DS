# Ce que se disent l'app et le Pupitre

Par le MIDI de sa prise USB, port « Pupitre ». L'app dessine, le Pupitre affiche et rend les gestes. Un exemple complet : `../page/vrai.js` ; le codeur des images : `outils/suites.mjs` ; le lecteur : `pupitre/src/coeur/dialogue.c`.

## Ses gestes

| Message | Quoi |
|---|---|
| contrôle 16 à 20, canal 1 | la molette 1 à 4, Tako : 64 plus ou moins les crans (un cran : 65 ou 63) |
| note 0 à 4, canal 1 | leur clic : vélocité 127 enfoncée, 0 levée |

Les crans sont bruts : à l'app d'aller plus loin quand on tourne vite. « Tenir » se déduit des deux notes. Les molettes 1 et 4 tenues ensemble presque une seconde ouvrent les pages de la carte (réseau, lumière) par-dessus l'app ; l'app les voit alors se lever, et plus rien n'arrive tant qu'on y est.

## Les messages

`F0 7D 54 4B <mot> … F7`, tous les octets sous 128. La réponse porte le mot plus 0x40.

| Mot | De l'app | Réponse |
|---|---|---|
| 1 | bonjour, `01` (la version) : à redire chaque seconde ; trois secondes sans un mot, et la carte reprend son écran | `41`, `01`, version du logiciel sur deux octets (100 : 1.0), 5 molettes, 16 × 8 et 8 × 8 points, son adresse en douze demi-octets |
| 2 | une image : première ligne, nombre de lignes moins un, les suites | |
| 3 | la lumière, de 5 à 100 | |
| 4 | adieu : la carte reprend son écran tout de suite | |
| 5 | `FLASH` en cinq lettres : elle redémarre pour recevoir un logiciel | |
| 6 | son état | `46`, un texte : version, durée, mémoire, radio, trames passées et perdues, qui est là, qui frappe |
| 7 | le réseau : `01` l'allume, `00` l'éteint | |
| 8 | la porte : `01` laisse entrer celui qui frappe, `00` le renvoie | |
| 9 | le Wi-Fi de la maison : la longueur du nom (0 à 32), le nom, la longueur du mot de passe (0 à 64), le mot de passe ; chaque octet en deux moitiés, la haute d'abord. Un nom vide l'oublie | rien ne le redit ; l'état porte `home` : 1 il cherche, 2 relié, 3 mot de passe refusé, 4 pas trouvée, puis la force du signal |
| 10 | le chemin : `00` la maison d'abord, le câble sinon ; `01` toujours le câble | |

## Une image

128 × 64 points, seize gris. Seulement les lignes qui changent, trente fois par seconde suffisent. Ligne après ligne, des suites de points du même gris :

- gris de 1 à 15, de 1 à 8 points : `gris × 8 + (n − 1)`
- noir, de 1 à 4 points : `n − 1`
- noir, de 5 à 516 points : `4 + (n − 5) / 128`, puis `(n − 5) % 128`

Une image qui ne remplit pas exactement ses lignes est ignorée en entier. Mesuré sur 565 images des dessins : 1 414 octets en moyenne, 3 068 au plus.

## Avec la DS, sans l'app

Rien ne change ici : la carte ne parle à la DS que si l'app se tait, et raccroche au premier bonjour (`LISEZMOI.md`, « La DS, sans Mac »). L'état (mot 6) porte en plus, dès que la DS a été en ligne une fois : `ds`, 2 si elle l'est (1 : elle arrive, 0 : non), combien de fois elle l'a été, l'adresse qu'elle appelle. La carte dit 130 comme version.

### Ce que se disent la DS et le Pupitre

Dans une session MIDI réseau ordinaire (`session.h`, `source/coeur/rtpmidi.h`), et seulement là : avec un Mac au bout, la DS n'en dit rien.

| De la DS (`seq_dire_son`, `source/coeur/sequenceur.c`) | |
|---|---|
| programme 0 à 4, canal 1 | le bras montré : accords, basse, arpège, mélodie, batterie |
| contrôles 1, 7, 10, 71 à 75, 91, canal du bras plus un (2 à 5) | les neuf premiers réglages, de 0 à 127 ; pas pour la batterie |
| contrôles 70, 94, 79, 93, mêmes canaux | la saturation, le bruit, le maintien, la largeur stéréo |
| contrôles 80, 76, 81, 77, 92, 95, mêmes canaux | le premier LFO : sa forme (0 à 7), sa vitesse, son temps (0 : libre ; 1 à 13), ce qu'il pousse du filtre, du volume, du timbre (de la hauteur : le contrôle 1) |
| contrôle 83, mêmes canaux | ce que le contrôle 95 pousse dans ce son : 0 la largeur, 1 la FM, 2 le panoramique. Il se dit, il ne se règle pas |
| contrôles 12, 13, 14, canal 2 à 6 | l'écho du morceau : son temps (1 à 16 doubles croches), son retour, son niveau ; pour la batterie aussi (canal 6) |

Toujours tout, dans un seul paquet : à l'ouverture, quand le bras ou un réglage change (trente fois par seconde au plus), et une fois par seconde, ce qui rattrape un paquet perdu. Elle ne répète pas ce que le Pupitre vient de régler.

| Du Pupitre (`son.h`) | |
|---|---|
| les mêmes contrôles, canal 2 à 6 | pour le bras 1 à 4, ou la batterie, montrés ou non |
| les mêmes, canal 1 | pour le bras montré : tant que la DS n'a pas dit lequel |

Les valeurs sont celles de la DS, sans conversion : un rang, pour une liste. D'un Mac ou d'un clavier, la DS n'écoute que les neuf premiers, comme toujours.

Un réglage que la DS n'a pas dit, elle ne le comprend pas : le Pupitre ne le montre pas (`connus`, `son.h`). Celle qui ne dit rien comprend les neuf premiers. Un réglage de plus s'ajoute donc aux deux listes, `CONTROLES` (`sequenceur.c`) et `SONS` (`son.c`), et les versions se mélangent sans rien casser.
