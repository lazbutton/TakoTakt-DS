# Le Pupitre : tout tient-il dans ton installation ?

Oui, sur le papier : aucun écran ne dépasse ce que la dalle, la carte, le câble et l'app savent faire. Rien n'a encore été essayé sur le vrai écran.

**Le choix qui rend tout possible : l'app dessine, le Pupitre affiche.** L'app connaît tout le morceau, elle fabrique l'image et l'envoie ; la carte la pose sur la dalle. Un écran de plus, ou retouché, ne demande donc jamais de reprogrammer la carte. Les fichiers `.js` de ce dossier n'ont besoin d'aucune bibliothèque : l'app peut les prendre tels quels.

## Mesuré sur les cent quatre-vingt-un écrans (26 décembre 2026)

| Quoi | Mesuré | Ce que ton installation permet |
|---|---|---|
| Le calcul d'une image, sur ton Mac | 1,3 ms au pire, mesuré au calme | 40 ms, à 25 images par seconde |
| Le poids d'une image compressée, tous réglages poussés à fond | 3208 octets au plus (les ronds dans l'eau) ; 2974 pour tous les autres | |
| La même, habillée en MIDI (SysEx, 7 bits) | 3679 octets au plus | 4096 : ce que `midi_envoyer` du moteur accepte déjà d'un coup |
| À 25 images par seconde, sur le câble | 115 Ko/s au pire | l'USB de l'ESP32-S3 (12 Mbit/s) en passe plusieurs fois plus |
| Poser l'image sur la dalle | environ 7 ms, calculé : 8192 octets à 10 MHz | 40 ms |
| La lumière | 14 % de la dalle au plus | elle chauffe et vieillit à 100 % |
| Les écrans gravés dans la carte (six allumages, deux au revoir, attente, repos) | 529 Ko | la mémoire d'un ESP32-S3 DevKitC-1 : 8 Mo, selon le modèle |

`node donnees.mjs` et `node controle.mjs` refont ces mesures. La pieuvre cachée ajoute quelques centaines d'octets : si, tout à fond, une image dépassait 3500 octets, l'app l'envoie sans elle.

## Ce qu'il faut savoir de ta dalle

- **Un point sur deux est branché.** Sur la NHD-2.7-12864WDW3, chaque point prend deux colonnes de la puce : 8192 octets par image, pas 4096. Première colonne : `0x1C`. La bibliothèque U8g2 connaît cet écran (`u8g2_Setup_ssd1322_nhd_128x64`), mais seulement en noir et blanc : pour les seize gris, il faut lui parler directement.
- **Les gris sont à régler, sinon tout sera trop clair.** Au démarrage la puce les espace également, et l'œil verrait les traits sombres presque blancs. La table qui donne les images de ce dossier (commande `0xB8`, quinze valeurs, puis `0x00`) : 1, 2, 5, 10, 16, 24, 34, 45, 59, 74, 91, 110, 131, 155, 180.
- Le contraste (`0xC1`) peut descendre dans le noir d'une salle : la dalle en vivra plus longtemps.

## Ce qui reste à coder

1. **Dans la carte** : lire les molettes et Shift, les envoyer en MIDI ; recevoir une image et la poser ; jouer seule `pieuvre`, `ficelle` et `veille`.
2. **Dans l'app** : un profil « Pupitre » à côté de l'APC et du MiniLab ; dessiner la page en cours et l'envoyer par `midi_envoyer`, seulement quand elle change ; réunir les données de chaque écran. `DONNEES.md` les donne une par une, avec la course de chaque molette et le réglage qu'elle mène.

## Ce que l'app doit adapter

- **Les noms longs** : un nom de piste, de scène, de son ou de morceau peut avoir la longueur qu'on veut dans l'app. Les écrans le raccourcissent ou l'écrivent plus petit : six ou sept lettres sous une bougie, cinq dans le cadre de NEXT, quatorze pour un morceau.
- **La flûte de Pan** : en changeant d'accord, l'app doit envoyer aussi sa fondamentale, sa sorte et son renversement.
- **Les disques** : quinze à la fois, ceux qui entourent le morceau choisi.

## À essayer en main

- **Tenir une molette enfoncée en la tournant** (LIVE · HOLD) : possible avec tes encodeurs EC11, mais à sentir. Si c'est dur, un clic pour tenir et un autre pour lâcher feront la même chose.
- **La lecture à bout de bras** : un petit texte fait 2,4 mm de haut.
- Les actions des clics sont des propositions : rien n'est figé avant que tu les aies essayées sur le prototype.
