# Reprendre un morceau de la DS (S68)

La planche `grille/Importer`. S'ouvre depuis le départ, ou par le menu « Importer de la DS… » (`modes/actions.ts`). Un `.sds` double-cliqué dans le Finder y mène aussi, seul dans sa liste, côté « Un dossier » (`etat/recus.ts`). Ouverte depuis le départ, Échap et « Fermer » y reviennent.

## Par le Wi-Fi (26 décembre 2026)

Un troisième choix, à côté de la carte et du dossier : ce que la DS envoie (Réglages › Projet › Mac, sur elle). Y venir allume l'écoute ; l'en-tête de la liste dit où elle en est et l'adresse du Mac, « Turn off » l'éteint. Pendant qu'un morceau arrive, une barre au-dessus de la liste ; arrivé, il y est, choisi. Sous la liste, toujours, où toucher sur la DS, et ce que macOS doit permettre s'il refuse. Textes : `textes/wifi.ts` ; le chemin du bouton y est écrit comme la DS l'écrit, en français. L'état : `etat/LISEZMOI.md`, « Un morceau envoyé par la DS » ; la réception : `principal/LISEZMOI.md`.

## Ce qui sert de l'ancien écran

`etat/import.svelte.ts` (la carte, les lectures, l'écoute), `sons.svelte.ts` (tels quels ou poussés) et `pousses.ts`, dans ce dossier. Recopié de `sons.svelte.ts` : reprendre un projet (les sons poussés, puis l'ouverture), parce que le morceau entier se fait entre les deux. Laissés de côté : les coches et « tout choisir » (on reprend celui qu'on regarde) : la planche ne les montre pas. Les écrans de la DS sont revenus, refondus (plus bas).

## À l'Atelier dès la reprise (S217)

Le morceau repris est joué par l'Atelier sur ses cinq pistes, ses sons traduits (« As is ») ou poussés (« Pushed »), huit macros par piste, le coupe-continu allumé ; le `.sds` reste dans le morceau. La console ne le joue plus que par « DS original », au menu du morceau (`etat/original.svelte.ts`), que l'explication sous les deux choix nomme (`textes/simple-reprise.ts`). « Écouter », avant la reprise, reste la console, avec son séquenceur.

La démo, à l'Atelier contre la console (25 décembre 2026, `essais/app/simple-reprise.test.ts`, qui réécrit `mac/build/simple-reprise.txt`) : le niveau sur tout le morceau, le pire d'un seul temps, la pire des octaves de 63 Hz à 8 kHz à moins de 40 dB de la plus forte.

| Piste    | Tout le morceau | Pire temps | Pire octave        |
| -------- | --------------- | ---------- | ------------------ |
| Accords  | −0,12 dB        | −0,34 dB   | −0,12 dB à 500 Hz  |
| Basse    | +0,03 dB        | +1,42 dB   | −0,52 dB à 63 Hz   |
| Arpège   | +0,43 dB        | −1,06 dB   | +1,00 dB à 250 Hz  |
| Mélodie  | −0,02 dB        | +0,36 dB   | −1,92 dB à 63 Hz   |
| Batterie | 0,00 dB         | −0,01 dB   | −0,03 dB à 4000 Hz |
| Écho     | −0,15 dB        | −0,48 dB   | −1,58 dB à 500 Hz  |

## Les samples du Lab (26 décembre 2026)

Un morceau peut nommer des sons du Lab (`takotakt/sons/*.son`). L'app les prend sur la carte en même temps que lui (`principal/LISEZMOI.md`, « La carte de la DS ») ; il les emporte dans son fichier, et la carte peut partir. La puce de la piste dit ce qu'il en est (`arrivees.ts`, textes de `simple-reprise.ts`) :

- rien de plus : l'Atelier joue le sample ;
- **« no sample »** : son fichier n'est pas là, la piste joue le son qu'elle a dessous, comme sur la DS. La bulle le nomme. Le morceau se relit quand on revient à la feuille ou au départ : le fichier a pu arriver ;
- **« DS »** : elle le lit par des grains qui puisent dans deux samples, ce que la voix de l'Atelier ne sait pas (un seul sample, ou une table d'ondes : elle le sait depuis S751). La console la joue : ni ses réglages, ni son fader, ni ses effets n'y font rien, et l'écran le dit (« The DS plays this sound: these settings aren't heard »).

Une piste qui joue un sample ne se pousse pas : le préréglage qu'on lui trouverait est celui d'oscillateurs qui se taisent.

## Le morceau entier

La DS écrit dans son fichier les coupures de la scène en cours. À la reprise d'un morceau qui a **plusieurs scènes**, `toutEntendre` (`arrivees.ts`) remet `tranche.muet` et `fut_jeu.muet` à 0, en une opération, avant l'ouverture (elle ne s'annule donc pas : le projet s'ouvre ainsi). Avec une scène ou aucune, les coupures sont gardées.

« Écouter », avant la reprise, fait entendre le fichier comme la DS le jouerait, coupures comprises.

## Les écrans de la DS (S89)

Ajoutés après la planche, à la demande de l'utilisateur (le 23 décembre 2026) : avec l'ancien écran Importer partait le seul endroit qui les montrait. `Apercu.svelte`, dans la carte du projet regardé, entre ses sons et son pied : « Sur la DS », une ligne, puis l'écran du haut et celui du bas **côte à côte**, chacun dans un cadre (filet `--filet`, coins de 9, fond `--ecran`), sans console dessinée autour.

- **Ce sont les vrais** : l'image que rend `atelier-apercu` (512 × 780 : deux écrans de 256 × 192 au double, l'un sur l'autre, douze lignes entre eux), dont chaque cadre montre sa part. Rien n'est redessiné, rien n'est lissé (`image-rendering: pixelated`).
- **L'état** est celui d'`etat/import.svelte.ts`, tel quel : `imports.apercu` (l'image, `undefined` pendant le calcul, `null` si le programme n'en rend pas) et `imports.dessinerApercu()`, que le composant appelle quand le projet regardé est lu.
- **Deux tailles, exactes** : 256 × 192, ou la moitié, 128 × 96. À la moitié, un écran à deux pixels par point (Retina) montre les pixels de la DS un pour un ; un écran à un pixel par point les fond quatre par quatre, faute de mieux.
- **Le partage de la place** : les sons et les écrans se partagent ce qui reste de la carte sous l'explication (`.suite` d'`Arrivees.svelte`) : 491 de haut à 1440 × 900. Il en faut 488 pour les lignes de la planche (282) et les écrans à leur taille (206 : leur filet, et six pixels de part et d'autre) ; à 1440 × 900 il reste donc 7 au-dessus des cadres et 8 en dessous. Avec moins, les lignes des sons se tassent (50 → 38, leur écart 8 → 6 : 214 en tout) et les écrans gardent leur taille ; sous 420, ils passent à la moitié. C'est la place qui le dit (deux requêtes de conteneur, `suite` et `place`), pas la fenêtre : une fenêtre plus haute ne donne jamais des écrans plus petits.
- **En fenêtres** : large, la planche tient à partir de 897 de haut, les écrans à leur taille à partir de 829 ; 17 de plus quand la carte est assez étroite pour que l'explication prenne deux lignes. À 1180 × 760, la plus petite : lignes tassées, écrans à 128 × 96 (11 au-dessus, 11 en dessous), rien ne défile et « Reprendre ce morceau » reste en vue. Sous 1300 de large, le nom de la DS et celui d'ici se partagent les 260 qui restent ; un nom plus long que sa place se lit dans sa bulle.
- **Rien ne saute** : les deux cadres sont là, à leur taille, pendant le calcul comme après. Pas d'image pour un projet qui se lit : les cadres restent, vides et sans fond, et la ligne le dit (« Pas d'aperçu pour ce morceau. Il se reprend quand même. »). Un fichier illisible n'a rien du tout.
- **Jamais les écrans d'un projet sous le nom d'un autre** : l'image est celle du fichier regardé, et son `<img>` est refait à chaque image (`{#key}`), décodé dans le dessin même : un `<img>` dont on change la source garderait l'ancienne le temps de charger la nouvelle.
- Les cadres se posent sur des pixels entiers (`round()` sur la marge) : à cheval sur deux lignes, un écran serait flou.

**Contre la planche** : la carte du projet se compare en trois zones. `projet` (ce qui précède les écrans) et `pied` tiennent sans tolérance de plus ; `les écrans de la DS` a la sienne, avec sa raison : la planche laisse cette place vide. Devant le faux moteur de la galerie, les cadres restent vides (une vue n'importe rien, donc pas l'image).

## Les fichiers

`Feuille.svelte`, `Projets.svelte` (la liste, l'écoute du Wi-Fi), `Arrivees.svelte` (le projet regardé), `Apercu.svelte` (ses écrans sur la DS), `arrivees.ts` (sans écran), `sons.svelte.ts`, `pousses.ts`, `vue.ts`. Textes : `textes/depart.ts`, `textes/importer-apercu.ts`, `textes/simple-reprise.ts`. Essais : `essais/app/grille-depart.test.ts`, `essais/app/grille-apercu.test.ts`, `essais/app/simple-reprise.test.ts`.

Clavier : ↑ ↓ choisissent, Entrée reprend, Espace écoute, Échap ferme.

## L'écart mesuré (23 décembre 2026, à 1440 × 900)

| Zone                  | Pixels différents | Permis |
| --------------------- | ----------------- | ------ |
| `entete`              | 0,00 %            | 1 %    |
| `carte`               | 0,02 %            | 1 %    |
| `projet`              | 0,41 %            | 1 %    |
| `les écrans de la DS` | 1,54 %            | 3 %    |
| `pied`                | 0,00 %            | 1 %    |
| `barre`               | 4,44 %            | 6 %    |

Avant S89, `projet` couvrait toute la carte et mesurait 0,26 % : ce sont les mêmes pixels, comptés sur une zone plus petite.
