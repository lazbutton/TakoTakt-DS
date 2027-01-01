// Le montage de la V1, étape par étape : le texte que reprennent le PDF (`gabarit.mjs`) et la page 3D. Une étape : un titre,
// ce qu'on fait, et `ok`, ce qu'on doit voir avant de passer à la suivante.
export const PIECES = [
  ['ESP32-S3-DevKitC-1, broches soudées', 'la tienne est une N16R8, à deux prises'],
  ['Écran Newhaven NHD-2.7-12864WDW3', 'tu l’as'],
  ['5 encodeurs à poussoir, leurs écrous M7, 5 boutons', 'un de plus que prévu'],
  ['Nappe de 20 contacts, pas de 1,0 mm, 10 cm', 'écran vers adaptateur'],
  ['Adaptateur de nappe, 20 contacts vers broches', 'du côté à 1,0 mm'],
  ['Fils femelle-femelle de 20 cm, encore collés', 'il en faut 23, un lot de 40'],
  ['Câble USB de données', 'pas un câble de charge seule'],
  ['Double-face fin, colle en bâton, étain', ''],
];
export const OUTILS = ['Fer à souder', 'multimètre', 'cutter à lame neuve', 'règle en métal', 'une épingle', 'un crayon (7 mm)', 'feutre noir', 'des livres'];
export const PARTIES = [
  { nom: 'Sur la table', mot: 'Tout s’essaie avant de toucher à la boîte.', etapes: [
    { titre: 'Mettre le logiciel', texte: ['Le câble sur la prise marquée USB. Dans le Terminal, dossier « logiciel » : ./flasher.sh', 'Une carte neuve attend ses boutons : tenir BOOT, un coup sur RST, lâcher BOOT.'], ok: 'Il finit par « C’est fait ».' },
    { titre: 'Souder trois fils par molette', texte: ['Décoller les fils par trois. Couper une seule prise de chaque fil : ce bout se soude.', 'Vu de dessous, trois pattes en haut : A à gauche, la masse au milieu, B à droite. En bas : le clic et l’autre masse.', 'Un petit pont relie les deux masses de la molette.'], ok: 'Cinq nappes de trois fils : A, B, clic.' },
    { titre: 'Relier les cinq masses', texte: ['Un fil noir de molette en molette, de patte M en patte M : 4, 3, 2, 1, Tako. Laisser 7 cm entre deux.', 'De la 4 part un dernier fil, avec sa prise : un seul pour les cinq, la carte n’a que quatre broches G.'], ok: 'Le multimètre sonne de la 4 à Tako.' },
    { titre: 'Essayer les cinq molettes', texte: ['Enficher les cinq nappes et la masse (page 4), brancher le câble sur la prise marquée USB.', 'Tourner, cliquer, une par une.'], ok: 'La lumière change de teinte à chaque cran et passe au blanc pendant le clic.' },
    { titre: 'Préparer l’adaptateur de l’écran', texte: ['Relier entre elles les broches 1, 5, 6, 10 à 14, 19 et 20 : c’est la masse.', 'Un fil sur cette masse, un sur la 2 (3V3), un sur chacune des 4, 7, 8, 16 et 17.', 'Rien sur les 3, 9, 15 et 18.'], ok: 'Sept fils.' },
    { titre: 'Vérifier le sens de la nappe', texte: ['Rien d’alimenté. Nappe branchée des deux côtés, multimètre sur « bip ».', 'Une pointe sur le contact 1 de la prise de l’écran, l’autre sur l’adaptateur : la 1 doit sonner.', 'Si c’est la 20, tout est inversé : souder chaque fil sur 21 moins son numéro.'], ok: 'La 1 (masse) et la 2 (3V3) sont sûres. C’est la seule erreur qui peut abîmer l’écran.' },
    { titre: 'Allumer l’écran', texte: ['Enficher ses sept fils : cinq à la suite, de la 9 à la 13, le 3V3 tout au bout, la masse à l’autre bout.', 'La masse est voisine du 5V : c’est la toute dernière. Brancher le câble.', 'Tenir une molette deux secondes et suivre l’écran : tourner chacune à droite, la cliquer.'], ok: 'La pieuvre apparaît ; à la fin, READY.' },
  ] },
  { nom: 'La boîte', mot: 'Couper le couvercle, sur du dur.', etapes: [
    { titre: 'Vider la boîte', texte: ['Garder la plateforme en carton : la plaque et les cales s’y taillent.'], ok: '' },
    { titre: 'Coller la façade', texte: ['Imprimer la page 1 à 100 %, sans « ajuster à la page » : une pièce de 2 € remplit le rond.', 'Marquer le milieu des quatre côtés du couvercle, coller les traits roses dessus.', 'Avec un film noir, la feuille sert seulement de gabarit, tenue au ruban de masquage.'], ok: 'Les quatre milieux tombent en face.' },
    { titre: 'Découper la fenêtre', texte: ['66 sur 33 mm : c’est le trou, l’écran se colle derrière. Des livres dans le couvercle.', 'Lame neuve, règle en métal, cinq passes légères, des coins vers le milieu.'], ok: 'L’image de l’écran se voit en entier.' },
    { titre: 'Percer les cinq trous', texte: ['7 mm. Piquer le centre à l’épingle, puis enfoncer un crayon en tournant, d’un côté et de l’autre.', 'Pas de perceuse : elle déchire le carton.'], ok: 'Le canon d’une molette passe sans forcer.' },
    { titre: 'Noircir les tranches', texte: ['Au feutre, la fenêtre et les trous.'], ok: '' },
  ] },
  { nom: 'Le montage', mot: 'Les molettes et l’écran en haut, la carte au fond.', etapes: [
    { titre: 'Coller l’écran', texte: ['Couvercle retourné, film retiré. Double-face sur le cadre en métal, jamais sur la dalle.', 'La prise de la nappe vers l’arrière. C’est la vitre qui se centre, pas le cadre.'], ok: 'L’image est bien au milieu de la fenêtre.' },
    { titre: 'Coller l’adaptateur derrière lui', texte: ['Une plaque de carton de 30 sur 27 mm entre les deux : elle isole les soudures.', 'La nappe fait une boucle, sans pli.'], ok: 'Rien n’appuie sur la languette orange de l’écran.' },
    { titre: 'Monter les cinq molettes', texte: ['Par dessous, déjà reliées, les trois pattes vers l’arrière. L’écrou dessus, serré à la main.', 'Celle de gauche, à côté de l’écran, est la molette Tako.'], ok: 'Elles tournent sans que leur corps bouge.' },
    { titre: 'Caler la carte au fond du bac', texte: ['Retournée : les broches vers le haut, ses deux prises contre la paroi du dos.', 'Deux épaisseurs de carton sous les prises, deux sous le module radio. Ne rien coller encore : elle ressort à l’étape suivante.'], ok: 'Les deux prises touchent la paroi.' },
    { titre: 'Ouvrir le dos', texte: ['Marquer la prise USB, pas UART, sur la paroi. Ressortir la carte, ouvrir 14 sur 9 mm dans le bac.', 'En face, dans le bord du couvercle, une encoche de 16 mm, haute de 13. Puis coller la carte au double-face.'], ok: 'Le câble s’enfonce à fond, couvercle posé.' },
    { titre: 'Enficher les nappes', texte: ['Couvercle debout derrière le bac, ouvert vers toi.', 'D’abord l’écran, puis les molettes 1, 2, 3, puis 4 et Tako, puis leur masse.'], ok: 'Vingt-trois fils, aucun sur 5V.' },
    { titre: 'Tout essayer, encore ouvert', texte: ['Brancher le câble. Tenir Tako deux secondes : elle redemande chaque molette, dans l’ordre.'], ok: 'READY, une seconde fois.' },
    { titre: 'Refermer et poser les boutons', texte: ['Descendre le couvercle tout droit, les fils repliés au milieu.', 'Enfoncer les boutons en laissant un millimètre dessous : la place du clic.'], ok: 'Tako passe au pont, puis au réverbère.' },
  ] },
];
/** Quand ça ne marche pas : ce qu'on voit, où regarder. */
export const PANNES = [
  ['La carte n’est pas trouvée', 'la prise USB, pas UART ni COM ; un câble de données'],
  ['Sa lumière ne change pas', 'pas reliée sur certaines cartes : suivre la maquette'],
  ['Une molette ne fait rien', 'sa masse, puis le pont entre ses deux masses'],
  ['Elle tourne à l’envers, ou une autre répond', 'tenir Tako deux secondes : elle les réapprend'],
  ['La cinquième vient du kit Elegoo', 'plus large : la monter en 2 ou 3, pas sur un bord. CLK : A, DT : B, SW : clic, « + » : 3V3'],
  ['L’écran reste noir', 'le 3V3, /RES (13), /CS (10), le sens de la nappe'],
  ['Il scintille ou montre de la neige', 'SCLK (12), SDIN (11), ou une masse qui manque'],
  ['L’image est à l’envers', 'page du réverbère : un clic sur la 4, FLIP'],
  ['LOW POWER : le Wi-Fi s’éteint', 'une autre prise USB ; ou 100 µF entre le 3V3 et la masse de l’écran, la patte longue au 3V3'],
];
