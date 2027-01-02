// Les choix d'écran de TakoTakt Atelier (la fenêtre du Mac, app/src/interface/bureau/), relevés le 1er janvier 2027.
//
// Une famille : ce que j'ai vu (« vu »), un croquis (trait.js, APERCUS[id]), parfois un groupe où l'on ne prend
// qu'une ligne (« un », dont la première est « comme aujourd'hui »), puis des lignes à cocher (« choix »).
// Une ligne : id (ne change plus une fois publiée : le choix enregistré les nomme), t le titre, q ce que ça change,
// ampleur de 1 (petit) à 4 (très gros), conseil, pret (ce qui existe déjà pour elle), garde (ce qu'elle coûte),
// hors (le croquis de la famille ne la montre pas).
// Les mots en capitales sont ceux de l'écran, en anglais.
"use strict";

const REGLES = [
  {
    id: "cap",
    titre: "Le cap : combien remplir l'écran",
    mot: "Il donne le ton à tout le reste. Le noir reste le fond, les dessins restent les tiens.",
    choix: [
      { id: "cap-aere", t: "Aéré, comme aujourd'hui", q: "Rien ne change de place. Seules les lignes que tu coches s'ajoutent." },
      { id: "cap-rempli", t: "Rempli", q: "Chaque zone vide reçoit un rôle : la fiche sous les réglages, la console à gauche, l'état dans la barre. Les dessins gardent leur taille.", conseil: true },
      { id: "cap-dense", t: "Dense", q: "Tout rapetisse d'un cran (textes et dessins à 85 %) pour montrer plus de lignes, de pas et de réglages à la fois." },
    ],
  },
  {
    id: "langue",
    titre: "Les phrases qui expliquent s'écrivent",
    mot: "Les mots de l'écran restent en anglais, en capitales. Il ne s'agit que des phrases d'aide.",
    choix: [
      { id: "lg-en", t: "En anglais, comme l'écran" },
      { id: "lg-fr", t: "En français" },
    ],
  },
  {
    id: "ou",
    titre: "Où",
    mot: "L'iPhone partage les dessins et les mots du Mac, pas ses pages.",
    choix: [
      { id: "ou-mac", t: "Le Mac d'abord, l'iPhone ensuite", q: "Ce qui vaut aussi pour l'iPhone (les unités, les mots, les dessins qui vivent) y arrive dans un second temps.", conseil: true },
      { id: "ou-deux", t: "Le Mac et l'iPhone ensemble" },
      { id: "ou-seul", t: "Le Mac seulement" },
    ],
  },
  {
    id: "rythme",
    titre: "À quel rythme",
    mot: "",
    choix: [
      { id: "ry-lots", t: "Par petits lots, installés l'un après l'autre", q: "Tu juges chaque lot dans l'app avant le suivant.", conseil: true },
      { id: "ry-tout", t: "Tout d'un coup, à la fin" },
    ],
  },
];

// La structure : des questions où l'on ne prend qu'une réponse (la première est « comme aujourd'hui »). Toutes redessinent
// le même écran (structure.js, APERCUS.ecran) ; « zone » dit la part qu'une question en montre, « mode » si ses deux
// dessins vont côte à côte ou l'un sous l'autre.
const STRUCTURE = [
  {
    id: "chanson",
    titre: "Où se bâtit le morceau",
    zone: "haut",
    mode: "pile",
    vu: "COMPO écrit une lettre d'un bras ; les sections sont dans LIVE. Rien dans COMPO ne dit quelle section on écrit, ni qui joue où.",
    choix: [
      { id: "fo-auj", t: "Dans LIVE, comme aujourd'hui" },
      { id: "fo-carte", t: "La carte du morceau, en haut de la page", q: "Une ligne par bras, une colonne par section, large comme elle dure. Un clic sur une case l'ouvre dessous ; la séparation se tire pour voir plus de carte ou plus de notes. Les bras et leurs volumes sont sur les mêmes lignes.", ampleur: 4, conseil: true, pret: "ta maquette du 29 décembre" },
      { id: "fo-onglets", t: "Des onglets de sections", q: "Une seule ligne au-dessus des accords : INTRO · VERSE · BREAK · DROP · +. On écrit dans la section choisie. Moins de place prise, mais on ne voit pas qui joue où.", ampleur: 3 },
    ],
  },
  {
    id: "ecoute",
    titre: "Ce qu'on entend quand on écrit",
    zone: "barre",
    mode: "pile",
    vu: "Choisir une lettre la lance : elle attend la mesure, puis elle joue. On ne regarde pas une variation pendant qu'une autre tourne, et lire le morceau en entier se fait dans LIVE.",
    choix: [
      { id: "la-auj", t: "Une lettre se lance, comme aujourd'hui" },
      { id: "la-section", t: "On écrit une section, elle tourne", q: "LOOP fait tourner la section choisie, SONG lit le morceau d'un bout à l'autre : un mot dans la barre. Cliquer une autre section la montre et, en LOOP, y passe à la mesure. Plus de lettre à lancer bras par bras en composant ; LIVE garde ce jeu-là.", ampleur: 3, conseil: true },
    ],
  },
  {
    id: "motifs",
    titre: "Les lettres A à H",
    zone: "haut",
    mode: "pile",
    vu: "Une variation se copie à la main : tout prendre, copier, cliquer une autre lettre, coller. Puis il faut dire à chaque scène quelle lettre joue chaque bras.",
    choix: [
      { id: "mo-auj", t: "On les choisit soi-même, comme aujourd'hui" },
      { id: "mo-seules", t: "Les motifs se rangent tout seuls", q: "Une section copiée joue les mêmes motifs : sur la carte, le trait continue d'une section à l'autre. Dès qu'on y retouche un bras, son motif devient le sien, sans rien copier. Les lettres existent toujours dessous, pour LIVE, l'iPhone et la DS.", ampleur: 3, conseil: true },
    ],
  },
  {
    id: "accords",
    titre: "Les accords",
    zone: "accords",
    mode: "pile",
    vu: "Une seule suite d'accords, seize au plus, que tous les bras suivent d'un bout à l'autre du morceau. Une section dit quels bras jouent et quelle lettre, pas quels accords : impossible d'en donner d'autres au BREAK ou au DROP.",
    choix: [
      { id: "ac-auj", t: "Une seule suite pour tout le morceau, comme aujourd'hui" },
      { id: "ac-section", t: "Chaque section a ses accords", q: "Au-dessus de la grille, ce sont ceux de la section choisie : en changer un ne touche qu'elle, ou aussi celles qui jouent les mêmes si tu le demandes. Sur la carte, une ligne les montre section par section : mêmes accords, et le trait continue ; on la tire sur une autre section pour qu'elle joue les mêmes. La basse et l'arpège suivent.", ampleur: 3, conseil: true, pret: "ta demande du 2 janvier", garde: "le morceau change : l'iPhone doit suivre, la DS n'a qu'une suite" },
    ],
  },
  {
    id: "autres",
    titre: "Voir les autres bras en écrivant",
    zone: "grille",
    mode: "pile",
    vu: "Un seul bras est à l'écran. Pour caler une basse sur le kick, on passe de l'un à l'autre (touches 2 et 5) et on retient.",
    choix: [
      { id: "au-auj", t: "Un seul bras, comme aujourd'hui" },
      { id: "au-fantome", t: "Un autre bras en filigrane", q: "Derrière la grille, à sa teinte et en pâle : la batterie sous la basse, les accords sous la mélodie. On choisit lequel, ou aucun.", ampleur: 2, conseil: true },
      { id: "au-deux", t: "Deux bras l'un sous l'autre", q: "On épingle un second bras sous le premier : les deux s'écrivent. La grille du premier perd un tiers de sa hauteur.", ampleur: 3 },
      { id: "au-lignes", t: "Tous les bras en lignes fines", q: "Au-dessus de la grille, une ligne par bras : tout le rythme d'un coup d'œil, sans y écrire.", ampleur: 2 },
    ],
  },
  {
    id: "droite",
    titre: "Le panneau de droite",
    zone: "droite",
    mode: "cote",
    vu: "Il change de rôle : le son, puis l'accord qu'on retouche, puis le motif, puis le morceau. Les huit molettes disparaissent dès qu'on touche un accord. Le dessin montre ce moment : on retouche le deuxième accord.",
    choix: [
      { id: "dr-auj", t: "Il change de rôle, comme aujourd'hui" },
      { id: "dr-surplace", t: "Le son reste, le reste s'ouvre sur place", q: "Un accord, le motif, la tonalité : leurs choix s'ouvrent là où l'on a cliqué, et se referment au clic d'après. Moins de chemin pour la souris, et le son du bras ne quitte jamais l'écran.", ampleur: 3, conseil: true },
      { id: "dr-pile", t: "Le son reste, le reste s'empile au-dessus", q: "Ce qu'on retouche vient en haut du panneau ; le son se serre dessous, sans son dessin.", ampleur: 2 },
    ],
  },
  {
    id: "gd",
    titre: "Le grand dessin",
    zone: "ecrire",
    mode: "cote",
    vu: "Au milieu de COMPO, le grand dessin (les oiseaux sur les fils, les tulipes, la grenouille) prend 42 % de la hauteur et montre un pas à la fois. La grille du dessous n'a que neuf notes de haut.",
    choix: [
      { id: "d-auj", t: "Comme aujourd'hui" },
      { id: "d-petit", t: "Il va à droite, la grille prend la place", q: "En haut du panneau de droite, là où sont déjà les dessins des réglages : il montre ce qu'on touche, une note comme une molette. Le milieu est tout à l'écriture.", ampleur: 2, conseil: true },
      { id: "d-bascule", t: "Au choix, d'une touche", q: "D échange le grand dessin et une grille deux fois plus haute. L'app s'en souvient, bras par bras.", ampleur: 2 },
      { id: "d-phrase", t: "Il devient la carte de la phrase", q: "Une bande fine au-dessus de la grille : les fils courent sur toutes les mesures, un oiseau par note. Un clic sur une mesure y mène.", ampleur: 3, garde: "un dessin à refaire par sorte de bras" },
    ],
  },
  {
    id: "forme",
    titre: "La ligne d'un bras",
    zone: "bras",
    mode: "cote",
    vu: "Le volume d'un bras est le trait sous son nom : on tire le bras de côté, sans repère ni valeur. Le rond coupe ; pour écouter seul, le bouton droit sur le rond, ou SOLO tout en bas.",
    choix: [
      { id: "c-auj", t: "Comme aujourd'hui" },
      { id: "c-console", t: "Une console", q: "Sur chaque bras : M, S, un fader avec sa valeur en dB et un niveau qui vit. Toujours visibles, jamais au survol. Le son est nommé en entier.", ampleur: 3, conseil: true, pret: "ta demande du 30 décembre" },
      { id: "c-cartes", t: "Des cartes", q: "Des lignes plus hautes : les deux noms en entier, le motif en large, M, S, le volume, le niveau.", ampleur: 3, garde: "huit bras défilent sur un portable" },
    ],
  },
  {
    id: "lieux",
    titre: "Les lieux",
    zone: "barre",
    mode: "pile",
    vu: "Quatre lieux, un par métier : COMPO, SOUND, MIX, LIVE. Composer fait passer de l'un à l'autre.",
    choix: [
      { id: "li-auj", t: "Quatre lieux, comme aujourd'hui" },
      { id: "li-trois", t: "Trois : COMPOSE, MIX, LIVE", q: "SOUND n'est plus un lieu : le son en entier (sa chaîne, ses étapes, ses effets) s'ouvre à la place des notes du bras choisi, et se referme d'un Échap. On ne quitte ni la page ni le bras.", ampleur: 3, conseil: true, pret: "ta maquette du 29 décembre" },
      { id: "li-deux", t: "Deux : COMPOSE et LIVE", q: "MIX aussi se range dans la page : un mot déplie les lignes des bras en tranches entières, avec leurs envois et leurs effets.", ampleur: 4 },
    ],
  },
  {
    id: "bande",
    titre: "Ce qu'on joue en bas",
    zone: "bas",
    mode: "pile",
    vu: "Le clavier, les accords ou les pads gardent toujours leur bande en bas, qu'on en joue ou non.",
    choix: [
      { id: "ba-auj", t: "Toujours là, comme aujourd'hui" },
      { id: "ba-repli", t: "Repliée, elle s'ouvre quand on joue", q: "Un trait et un mot. Elle se déplie d'un clic, ou dès qu'on joue une note au clavier du Mac ou sur un clavier branché. La grille gagne sa hauteur.", ampleur: 1, conseil: true },
    ],
  },
  {
    id: "clavier",
    titre: "Les touches du Mac",
    zone: "grille",
    mode: "pile",
    vu: "Les lettres jouent des notes : aucune ne commande. Hors de ⌘, il reste l'espace, Tab, 1 à 8, Entrée et Échap.",
    choix: [
      { id: "cl-auj", t: "Les lettres jouent, comme aujourd'hui" },
      { id: "cl-commandes", t: "Les lettres commandent", q: "M coupe, S isole, D double, V varie, I propose, ← → changent de section, ↑ ↓ de bras. Chaque touche est écrite à côté de son mot. Pour jouer des notes au clavier du Mac : ⇪, ou la bande du bas ouverte.", ampleur: 2 },
    ],
  },
];

// Aller vite : des gestes en plus, à cocher.
const VITE = {
  id: "vite",
  titre: "Aller vite",
  vu: "IDEA propose des notes et VARY des sons, mais rien ne propose une forme, et copier reste un travail à la main.",
  choix: [
    { id: "vi-arranger", t: "ARRANGE : un morceau à partir d'une boucle", q: "Comme IDEA, pour la forme. D'une section qui tourne, l'app propose INTRO, BUILD, DROP, BREAK et OUTRO : qui entre, qui se tait, où vont les roulements. En pointillé tant que tu n'as pas dit KEEP.", ampleur: 3, conseil: true },
    { id: "vi-varier", t: "VARY : une variation du motif", q: "Un geste, et le motif du bras change un peu dans cette section : un fill à la fin, une note de moins, une octave. Un autre geste, une autre proposition ; un seul défaire.", ampleur: 3, conseil: true },
    { id: "vi-dupliquer", t: "Dupliquer une section d'un geste", q: "⌘D, ou tirer son nom en tenant ⌥ : la copie vient juste après, prête à être retouchée.", ampleur: 1, conseil: true },
    { id: "vi-sons", t: "Changer de son sans perdre la grille", q: "La banque s'ouvre entre les bras et le son, au lieu de remplacer la grille : on voit ses notes en écoutant chaque son.", ampleur: 2, conseil: true, pret: "ta maquette du 29 décembre", hors: true },
    { id: "vi-glisser", t: "Tirer pour copier", q: "Une case de la carte sur une autre, une note en tenant ⌥, un son de la banque sur un bras, un effet d'un bras à l'autre.", ampleur: 2, conseil: true, hors: true },
    { id: "vi-palette", t: "Une barre de commande", q: "⌘K, puis quelques lettres : « drop », « bass reese », « double », « mute drums ». Tout ce que l'app sait faire, par son nom.", ampleur: 3 },
    { id: "vi-peindre", t: "Peindre la forme", q: "Sur la carte, tirer d'une case à travers les sections : le bras y joue, ou s'y tait.", ampleur: 2, hors: true },
    { id: "vi-sourdine", t: "Couper un bras dans une section", q: "Un clic au début de sa case : il se tait là, son motif reste. La variation la plus rapide qui soit.", ampleur: 1, hors: true },
  ],
};


const FAMILLES = [
  {
    id: "valeurs",
    titre: "Les valeurs",
    lieu: "Partout",
    mode: "pile",
    vu: "L'écran écrit CUTOFF 98, DECAY 56, VOLUME −12.6 : le nombre seul. 389 des 622 réglages ont pourtant une unité au registre (Hz, ms, dB, %, demi-tons). Elle ne paraît que lorsqu'on tape la valeur.",
    choix: [
      { id: "v-unite", t: "L'unité à côté du nombre", q: "98 HZ, 56 MS, −12.6 DB, +7 ST. Plus petite que le nombre, toujours là.", ampleur: 1, conseil: true, pret: "déjà au registre" },
      { id: "v-bornes", t: "Les bornes et le repos sur le trait", q: "Le plus bas et le plus haut aux deux bouts du trait, un cran là où le réglage est au repos. On voit où l'on est dans la course.", ampleur: 1, conseil: true, pret: "déjà au registre" },
      { id: "v-musique", t: "L'équivalent musical", q: "Sous une fréquence, sa note (98 HZ · G2). Sous un temps, sa division au tempo (56 MS · ≈ 1/32). Sous des demi-tons, l'intervalle (+7 · A FIFTH UP).", ampleur: 2, conseil: true },
      { id: "v-module", t: "La course d'un réglage qu'on fait bouger", q: "Quand un LFO ou une enveloppe mène un réglage, un trait plus large dit d'où à où il va, et un point le suit en direct.", ampleur: 2, conseil: true, pret: "le moteur le mesure déjà" },
      { id: "v-change", t: "Ce qui a bougé se voit", q: "Un point à côté d'un réglage qui n'est plus au repos, un point sur l'onglet qui en contient. Deux clics le rendent, le point s'en va.", ampleur: 2 },
      { id: "v-pas", t: "Un réglage écrit dans les pas", q: "Un petit escalier sous le réglage qui change d'un pas à l'autre. Sa valeur suit le pas qui joue.", ampleur: 2 },
      { id: "v-clic", t: "Taper un nombre d'un clic", q: "Un clic sur n'importe quel nombre ouvre le champ. Aujourd'hui : Entrée, sur le réglage encadré seulement.", ampleur: 1 },
    ],
  },
  {
    id: "aide",
    titre: "Comprendre un réglage",
    lieu: "Partout",
    mode: "pile",
    vu: "La règle d'aujourd'hui est « pas de phrase, pas d'aide » : WHEN, NUDGE, KEY, VELO, LINK, CHOKE ou LATE ne s'expliquent nulle part. Le registre a pourtant un nom long pour 202 réglages et une note pour 192, que l'écran ne montre jamais. La fenêtre d'avant avait une ligne d'aide.",
    choix: [
      { id: "a-fiche", t: "Une fiche sous les réglages", q: "Dans le bas du panneau de droite, vide aujourd'hui : le nom en entier, une phrase sur ce que ça fait, la course, ce qui le fait bouger, ses gestes. Elle suit ce qu'on survole ou ce qu'on encadre. Les phrases sont en minuscules, dans la police de texte de l'app : le trait n'a que des capitales, sans virgule.", ampleur: 3, conseil: true, pret: "202 noms longs et 192 notes déjà écrits", garde: "revient sur « pas de phrase »" },
      { id: "a-carte", t: "Tenir « ? » : toute la page s'explique", q: "Tant qu'on tient la touche, chaque zone porte son nom et ses gestes, comme une carte. On lâche, tout redevient net.", ampleur: 3, conseil: true },
      { id: "a-ligne", t: "Une ligne en bas de la fenêtre", q: "Une seule ligne : ce qu'est la chose survolée, et ses gestes. Comme dans la fenêtre d'avant.", ampleur: 2 },
      { id: "a-bulle", t: "Une bulle près de la souris", q: "Après une demi-seconde sans bouger, une phrase à côté du réglage. Elle s'en va au premier geste.", ampleur: 2 },
      { id: "a-mots", t: "Les mots obscurs en clair", q: "WHEN devient PLAYS, NUDGE devient EARLY · LATE, ROLL devient REPEATS, VEL devient VELOCITY, KEY devient KEY TRACK, LINK devient SMOOTH VOICES. Une douzaine de mots, que je te soumets avant de les changer.", ampleur: 1, garde: "le même mot change sur l'iPhone" },
    ],
  },
  {
    id: "bras",
    titre: "Les bras, à gauche",
    lieu: "COMPO · SOUND",
    mode: "cote",
    vu: "Un bras montre son nom, son son coupé à dix lettres (FROM CHOEU, ROUND · BRIG), un aperçu du motif, sa lettre et un rond. Le trait sous son nom est son volume : on tire le bras de côté, sans repère ni valeur. Le rond le coupe, le bouton droit sur le rond l'écoute seul : rien ne le dit. TYPE, NAME, SOLO, COPY et REMOVE sont cinq mots tout en bas, qui visent le bras choisi.",
    choix: [
      { id: "b-joue", t: "Ce qui joue, ce qui attend", q: "La lettre qui joue, et en ambre celle qui attend, avec les mesures qui restent (A → B IN 2).", ampleur: 1, conseil: true },
      { id: "b-actes", t: "Les actes sur le bras", q: "TYPE, NAME, COPY, REMOVE quittent le bas de la colonne : un « ··· » au bout du bras, et le clic droit.", ampleur: 1, conseil: true },
      { id: "b-niveau", t: "Un niveau sous le nom", q: "Si tu gardes la ligne d'aujourd'hui : un second trait, sous celui du volume, suit ce que joue le bras.", ampleur: 1, pret: "le moteur le mesure déjà" },
      { id: "b-voix", t: "Les voix prises", q: "Un petit compte par bras (3 VOICES), en ambre quand des notes sont volées.", ampleur: 2, pret: "le moteur le mesure déjà" },
      { id: "b-pieuvre", t: "La pieuvre plus petite", q: "Elle monte dans le coin. La colonne gagne la place de deux bras.", ampleur: 1, garde: "elle ne tient plus les pistes" },
    ],
  },
  {
    id: "barre",
    titre: "La barre du haut",
    lieu: "Partout",
    mode: "pile",
    vu: "La barre dit le nom du morceau, les quatre lieux, le drapeau, défaire, REC, le tempo et « 1.3 » (la mesure et le temps). Hors de LIVE on ne sait pas quelle scène joue. La charge du processeur ne se lit que dans SETTINGS ; ce qui sort ne se mesure que dans MIX.",
    choix: [
      { id: "h-scene", t: "La scène qui joue", q: "Son nom, où elle en est (VERSE · 3/16) sur un trait qui avance, et en ambre celle qui attend.", ampleur: 1, conseil: true },
      { id: "h-sortie", t: "Le niveau de ce qui sort", q: "Deux traits fins et l'intensité, dans tous les lieux. Un point rouge quand le limiteur travaille.", ampleur: 1, conseil: true, pret: "le moteur le mesure déjà" },
      { id: "h-charge", t: "La charge du processeur", q: "Une jauge fine, ambre au-dessus de 70 %, et le nombre de décrochages. Un clic la détaille bras par bras.", ampleur: 1, conseil: true, pret: "le moteur le mesure déjà" },
      { id: "h-ton", t: "La tonalité", q: "B MAJOR à côté du tempo. Un clic ouvre le panneau du morceau.", ampleur: 1 },
      { id: "h-temps", t: "Le temps", q: "Le temps écoulé et la durée du morceau (0:42 / 3:12), à côté de la mesure.", ampleur: 1 },
      { id: "h-metro", t: "Le métronome", q: "CLICK dans la barre. Aujourd'hui il est dans SETTINGS › CLOCK AND KEYS.", ampleur: 1 },
      { id: "h-garde", t: "L'état du fichier", q: "SAVED · ICLOUD, discret, sous le nom. Aujourd'hui seule une panne s'écrit.", ampleur: 1 },
      { id: "h-frise", t: "La frise du morceau", q: "Sous la barre, les scènes à leur longueur et la tête de lecture. Un clic y mène.", ampleur: 3 },
    ],
  },
  {
    id: "notes",
    titre: "COMPO : la grille des notes",
    lieu: "COMPO",
    mode: "cote",
    vu: "La grille montre les sept notes de la gamme par octave, neuf lignes à la fois, leurs noms à gauche, la tonique soulignée. La force d'une note ne se lit que dans le nombre du dessous, et rien ne dit où tombent les notes de l'accord.",
    choix: [
      { id: "n-accord", t: "Les notes de l'accord", q: "Un repère sur les lignes de l'accord qui joue. Il se déplace avec la suite d'accords.", ampleur: 2, conseil: true },
      { id: "n-force", t: "La force dans la note", q: "Une note forte est pleine, une note douce est pâle. Sous la grille, une bande où l'on peint les forces.", ampleur: 2, conseil: true },
      { id: "n-etat", t: "Ce que vaut la sélection", q: "Une ligne au-dessus : 3 NOTES · C#4 TO F#4 · VEL 60–100.", ampleur: 1, conseil: true },
      { id: "n-clavier", t: "Des touches à gauche", q: "Chaque nom de note devient une touche : un clic la fait entendre, celle qu'on joue s'allume.", ampleur: 2 },
      { id: "n-degres", t: "Le degré à côté du nom", q: "I, II, III… devant chaque note. On lit la mélodie en degrés, comme les accords.", ampleur: 1 },
      { id: "n-nom", t: "Le nom dans la note", q: "G#4 écrit dans une note assez longue.", ampleur: 1 },
      { id: "n-fantome", t: "Un autre bras en filigrane", q: "La basse ou les accords en pâle derrière la mélodie, pour écrire contre eux.", ampleur: 2 },
      { id: "n-regle", t: "Une règle des temps", q: "1.1, 1.2, 1.3… au-dessus de la grille, et l'accolade de la boucle. Un clic y place la lecture.", ampleur: 2 },
      { id: "n-hors", t: "Les douze notes", q: "Les notes hors de la gamme reviennent, en plus pâle. On choisit : sept notes ou douze.", ampleur: 2 },
      { id: "n-zoom", t: "Zoomer", q: "⌘ molette de côté, ⌥ molette en hauteur, et une petite carte pour s'y retrouver.", ampleur: 3 },
    ],
  },
  {
    id: "futs",
    titre: "COMPO : la batterie",
    lieu: "COMPO",
    mode: "cote",
    vu: "Un kit montre huit lignes de ronds tous pareils : la force d'une frappe, sa chance ou sa condition ne se lisent que dans les nombres du dessous, un pas à la fois. Un fût ne se coupe que par le clic droit sur son nom.",
    choix: [
      { id: "f-force", t: "La frappe dit sa force", q: "Un grand rond plein pour une frappe forte, petit et pâle pour une douce ; deux points pour un roulement ; un rond en tirets pour une chance.", ampleur: 2, conseil: true },
      { id: "f-tete", t: "M, S et un témoin sur chaque fût", q: "Devant chaque ligne, toujours visibles. Le témoin s'allume quand le fût frappe.", ampleur: 2, conseil: true, pret: "le moteur mesure chaque fût" },
      { id: "f-onde", t: "L'onde du fût", q: "À côté du nom, la forme du son tel que le moteur le rend : on voit un kick long, un charley sec.", ampleur: 2, pret: "le moteur la rend déjà" },
      { id: "f-nom", t: "Le son du fût sous son nom", q: "KICK · 909 LONG. Aujourd'hui il faut aller dans SOUND pour le lire.", ampleur: 1 },
      { id: "f-regle", t: "Les temps numérotés", q: "1, 2, 3, 4 au-dessus de la grille.", ampleur: 1 },
    ],
  },
  {
    id: "chaine",
    titre: "SOUND : la chaîne du son",
    lieu: "SOUND",
    mode: "pile",
    vu: "En haut de SOUND, la chaîne est une suite de petits dessins et de noms (OSC, FILTER, ENV, LFO, puis les effets). Rien n'y dit si une étape est allumée, ce qu'elle vaut, ni où le son devient trop fort.",
    un: {
      id: "ch",
      titre: "La chaîne",
      choix: [
        { id: "ch-auj", t: "Comme aujourd'hui" },
        { id: "ch-cartes", t: "Des étapes qui disent leur état", q: "Sous chaque nom, ses deux valeurs (DS LP · 98 HZ), un point allumé ou éteint, et entre deux étapes un petit niveau : on voit où ça monte, où ça sature.", ampleur: 3, conseil: true, pret: "le moteur mesure l'onde à chaque étage" },
        { id: "ch-schema", t: "Le trajet du son", q: "Les oscillateurs qui se rejoignent, les deux filtres, les envois vers ECHO et REVERB, ce qu'un LFO vise : un plan où l'on clique.", ampleur: 4 },
      ],
    },
    choix: [
      { id: "ch-glisser", t: "Ranger un effet en le tirant", q: "On le glisse le long de la chaîne. Aujourd'hui : SWAP.", ampleur: 2 },
    ],
  },
  {
    id: "voir",
    titre: "SOUND : voir le son",
    lieu: "SOUND",
    mode: "pile",
    vu: "SOUND montre le spectre avant et après. Le moteur mesure aussi l'onde à chaque étage de la chaîne et ce que font les LFO à chaque instant : la fenêtre ne s'en sert presque pas.",
    choix: [
      { id: "s-onde", t: "L'onde", q: "À côté du spectre, un oscilloscope : le son après l'étape qu'on regarde.", ampleur: 2, conseil: true, pret: "le moteur la mesure déjà" },
      { id: "s-filtre", t: "La courbe du filtre sur le spectre", q: "On voit ce qu'il coupe. On tire la courbe : de côté la coupure, en hauteur la résonance.", ampleur: 2, conseil: true },
      { id: "s-env", t: "L'enveloppe qui se joue", q: "Un point court sur la courbe à chaque note, et chaque temps s'écrit sous son segment.", ampleur: 2, conseil: true },
      { id: "s-liens", t: "Qui bouge quoi", q: "Une liste courte : LFO 2 → CUTOFF +25, ENV 2 → CUTOFF +9, VEL → VOLUME. Un clic y mène.", ampleur: 2, conseil: true },
      { id: "s-lfo", t: "Les LFO en marche", q: "Chacun des quatre en petite onde qui avance, avec ce qu'il vise.", ampleur: 2, pret: "le moteur le mesure déjà" },
      { id: "s-avant", t: "Avant, après, et l'écart", q: "Ce que l'étape ajoute ou retire, dit en décibels entre les deux courbes.", ampleur: 1 },
      { id: "s-notes", t: "Le clavier montre ce qui joue", q: "Les notes du séquenceur s'allument sur les touches du bas, pas seulement celles qu'on joue.", ampleur: 2 },
    ],
  },
  {
    id: "banque",
    titre: "La banque de sons",
    lieu: "COMPO · SOUND",
    mode: "cote",
    vu: "La banque liste 294 sons par leur nom, en colonnes. Chacun porte déjà deux mots qui le décrivent (« woody, plucked »), ses caractères, sa durée, sa brillance et la forme de son volume : rien de cela n'est à l'écran. Un kit est une ligne de huit points.",
    un: {
      id: "bq",
      titre: "La liste",
      choix: [
        { id: "q-auj", t: "Des noms en colonnes, comme aujourd'hui" },
        { id: "q-lignes", t: "Des lignes qui décrivent", q: "Un son par ligne : une étoile, son nom, ses deux mots, la forme de son volume, sa durée. Le croquis montre les vraies mesures des basses.", ampleur: 3, conseil: true, pret: "déjà dans chaque son" },
        { id: "q-ciel", t: "Le ciel en grand", q: "Chaque son est une étoile : sombre à gauche, brillant à droite, pincé en bas, tenu en haut. On survole pour entendre, on clique pour prendre.", ampleur: 3, pret: "déjà dans chaque son" },
      ],
    },
    choix: [
      { id: "q-tags", t: "Chercher par caractère", q: "DARK, BRIGHT, SOFT, DIRTY, WOOD, METAL, WIDE, BREATH : huit mots qu'on allume.", ampleur: 2, conseil: true, pret: "déjà dans chaque son" },
      { id: "q-fav", t: "Des étoiles et des récents", q: "FAVORITES et RECENT en tête des familles.", ampleur: 2, conseil: true },
      { id: "q-survol", t: "Entendre au survol", q: "Le morceau tourne ; on s'arrête sur un nom, il joue à la place du son. Aujourd'hui : un clic.", ampleur: 1 },
      { id: "q-proche", t: "Les sons proches", q: "CLOSE TO REESE : la liste rangée par ressemblance avec le son du bras.", ampleur: 2 },
      { id: "q-kits", t: "Un kit montre ses huit fûts", q: "Huit petites ondes par ligne au lieu de huit points, et le style du kit.", ampleur: 2, hors: true },
      { id: "q-files", t: "Tes fichiers avec leur onde", q: "Dans FILES : l'onde, la durée et le tempo de chaque fichier, et tes dossiers en arbre à gauche.", ampleur: 3, hors: true },
    ],
  },
  {
    id: "mix",
    titre: "MIX",
    lieu: "MIX",
    mode: "cote",
    vu: "Les noms sont coupés (WARM, MAMMO, WHISTLI), les faders n'ont qu'un repère, PAN, ECHO et REVERB sont de petits traits sans valeur. Le moteur mesure aussi la largeur de ce qui sort et ce que retient chaque compresseur : la page ne montre que le limiteur.",
    choix: [
      { id: "m-echelle", t: "Une échelle en décibels", q: "0, −6, −12, −24, −48 le long des faders.", ampleur: 1, conseil: true },
      { id: "m-valeurs", t: "PAN, ECHO, REVERB avec leur valeur", q: "L30, −12 : un nombre à côté de chaque trait, et des cibles plus larges.", ampleur: 1, conseil: true },
      { id: "m-crete", t: "La crête et le rouge", q: "Le niveau le plus haut reste marqué. Un point rouge reste allumé quand ça a saturé, jusqu'au clic.", ampleur: 1, conseil: true, pret: "le moteur le mesure déjà" },
      { id: "m-noms", t: "Les noms en entier", q: "Sur deux lignes, au lieu de WARM et MAMMO.", ampleur: 1, conseil: true },
      { id: "m-baisse", t: "Ce que retient chaque compresseur", q: "Un trait ambre qui descend à côté du fader, pour COMP, GLUE et PUMP.", ampleur: 1, pret: "le moteur le mesure déjà" },
      { id: "m-largeur", t: "La largeur de ce qui sort", q: "Un trait sous ALL : étroit, large, ou en opposition.", ampleur: 1, pret: "le moteur le mesure déjà" },
      { id: "m-cible", t: "Une cible d'intensité", q: "L'intensité en LUFS, et une zone à viser que tu choisis (−14 pour l'écoute en ligne, −9 pour jouer fort).", ampleur: 2 },
      { id: "m-chaine", t: "Les effets de chaque tranche", q: "Leurs noms au-dessus du fader. Aujourd'hui : ceux de la tranche choisie seulement, à droite.", ampleur: 2 },
      { id: "m-spectres", t: "Les spectres superposés", q: "Chaque bras à sa teinte par-dessus celui de ALL : on voit qui couvre qui.", ampleur: 2, pret: "le moteur les mesure déjà" },
      { id: "m-futs", t: "La batterie fût par fût", q: "Une vue DRUMS : une tranche par fût. La fenêtre d'avant l'avait.", ampleur: 3, hors: true },
    ],
  },
  {
    id: "live",
    titre: "LIVE",
    lieu: "LIVE",
    mode: "cote",
    vu: "LIVE montre les scènes en lettres (A, B) et un chiffre ambre pour ce qui attend. Rien ne dit où en est la scène qui joue. Les huit effets à tenir n'ont pas de touche au clavier.",
    choix: [
      { id: "l-avance", t: "La scène avance", q: "Un trait sous la scène qui joue, et 3/16 à la place du nombre de mesures.", ampleur: 1, conseil: true },
      { id: "l-suite", t: "Ce qui vient, en grand", q: "DROP IN 2 BARS, en ambre, au-dessus de la grille.", ampleur: 1, conseil: true },
      { id: "l-effets", t: "Des touches pour les huit effets", q: "Q W E R et A S D F, écrites sur les effets. Tenu, l'effet dit sa dose et les bras qu'il touche.", ampleur: 2, conseil: true },
      { id: "l-cases", t: "Des cases qui montrent le motif", q: "La forme du motif dans la case, sa lettre en petit. Elle s'allume quand le bras sonne.", ampleur: 2 },
      { id: "l-energie", t: "L'énergie de chaque scène", q: "Un petit trait au bout de la ligne : combien de bras, avec quelle densité.", ampleur: 1 },
      { id: "l-grand", t: "Un mode scène", q: "Pour jouer devant des gens : les scènes, le compte à rebours et les effets en plein écran, rien d'autre.", ampleur: 3 },
    ],
  },
  {
    id: "pages",
    titre: "Morceaux, départs, export, réglages",
    lieu: "Les feuilles",
    mode: "cote",
    vu: "La feuille des morceaux est une liste de noms sur un écran vide aux quatre cinquièmes. Les cinq départs d'un morceau neuf sont cinq mots. L'export ne dit ni le poids ni la durée du fichier.",
    choix: [
      { id: "p-morceaux", t: "Les morceaux en fiches", q: "Pour chacun : tempo, tonalité, durée, ses bras à leur teinte, la forme du morceau, la dernière ouverture. On trie, on cherche.", ampleur: 3, conseil: true },
      { id: "p-export", t: "L'export dit ce qu'il va faire", q: "Le poids du fichier, le temps qu'il faudra, l'intensité du résultat.", ampleur: 1, conseil: true },
      { id: "p-neuf", t: "Des départs qui s'écoutent", q: "TEKNO, TECHNO, HOUSE, AMBIENT : ce qu'il y a dedans, et quatre mesures à l'écoute avant de choisir.", ampleur: 2 },
      { id: "p-type", t: "NEW TRACK montre un exemple", q: "Chaque sorte de bras joue une mesure d'exemple et montre sa grille en petit.", ampleur: 2, hors: true },
      { id: "p-reglages", t: "Des réglages qui montrent l'état", q: "La sortie par son nom, le retard et la charge en direct, un témoin quand un clavier envoie une note.", ampleur: 2, hors: true },
    ],
  },
  {
    id: "main",
    titre: "Prendre l'app en main",
    lieu: "Partout",
    mode: "pile",
    vu: "L'app s'ouvre sur le dernier morceau. Rien ne montre les gestes : 8 clics droits, 22 doubles clics, 47 molettes, ⇧ pour affiner, Entrée pour taper. La seule liste est dans SETTINGS › SHORTCUTS.",
    choix: [
      { id: "t-tour", t: "Un tour en six gestes", q: "Au premier lancement, sur un morceau d'exemple : lire, écrire un pas, changer un son, tourner un réglage, lancer une scène, exporter. Chaque étape attend ton geste. On le passe quand on veut, on le retrouve au menu.", ampleur: 3, conseil: true },
      { id: "t-droit", t: "Le clic droit dit tout en mots", q: "Partout, un menu : ce qu'on peut faire ici, avec son raccourci. Le filet de sécurité de tous les gestes.", ampleur: 3, conseil: true },
      { id: "t-vide", t: "Des pages vides qui disent quoi faire", q: "Une phrase et un bouton là où il n'y a rien : aucun effet, aucune scène, aucun fichier.", ampleur: 2, conseil: true },
      { id: "t-missions", t: "Des missions", q: "Un clic sur la pieuvre ouvre une douzaine de petits défis : MAKE A BEAT, WRITE A BASS, MOVE THE FILTER… Chacun se coche tout seul et montre le geste si on le demande.", ampleur: 3 },
      { id: "t-antiseche", t: "L'antisèche", q: "Une page avec tous les gestes dessinés, lieu par lieu.", ampleur: 2 },
      { id: "t-curseur", t: "Le curseur montre le geste", q: "Deux flèches sur ce qui se tire, un crayon dans la grille.", ampleur: 1 },
      { id: "t-premier", t: "Un coup de pouce, une seule fois", q: "Quand tu fais un geste par le chemin long, la pieuvre montre le court. Une fois par geste, jamais pendant que tu règles.", ampleur: 3 },
      { id: "t-demo", t: "Trois morceaux à démonter", q: "Un par style, à ouvrir et à regarder : comment il est fait, scène par scène.", ampleur: 2 },
    ],
  },
  {
    id: "jeu",
    titre: "Le jeu",
    lieu: "Partout",
    mode: "pile",
    vu: "Le jeu est déjà là : la pieuvre, un dessin par réglage, IDEA pour les notes, VARY pour les sons. Mais les dessins suivent la valeur, pas ce qu'on entend, et les surprises s'arrêtent aux notes et aux sons.",
    choix: [
      { id: "j-vivant", t: "Des dessins qui vivent avec le son", q: "L'iris respire avec le filtre qu'un LFO ouvre, l'arc-en-ciel s'étire avec la queue de la réverbe : menés par ce que le moteur mesure, pas par un décor.", ampleur: 2, conseil: true, pret: "le moteur le mesure déjà" },
      { id: "j-de", t: "Un dé partout", q: "Un geste, une surprise qui reste musicale, un seul défaire : un rythme, une suite d'accords, une chaîne d'effets, une scène.", ampleur: 3, conseil: true },
      { id: "j-clavier", t: "Les lettres sur les touches", q: "Le clavier du Mac joue déjà la bande du bas : chaque touche, chaque pad porte sa lettre.", ampleur: 1, conseil: true },
      { id: "j-rythme", t: "Tout bat au tempo", q: "Le triangle de lecture, la lettre qui joue, le nom de la scène : un léger battement sur le temps.", ampleur: 1 },
      { id: "j-pieuvre", t: "La pieuvre réagit", q: "Ses bras vibrent avec le niveau de chaque piste, elle regarde ce qu'on touche, elle s'endort quand rien ne joue.", ampleur: 2, pret: "le moteur le mesure déjà" },
      { id: "j-traces", t: "Ce qu'on joue laisse une trace", q: "Les notes jouées à la main restent deux mesures en pointillé dans la grille. Un clic les garde.", ampleur: 2 },
      { id: "j-duel", t: "Un morceau en dix secondes", q: "JAM : un rythme, une basse et des accords dans la tonalité. On garde ou on relance chaque bras.", ampleur: 3 },
      { id: "j-bravo", t: "De petites annonces", q: "La pieuvre salue une première (premier export, première scène lancée) d'un de ses dessins d'une seconde. Jamais par-dessus ce qu'on règle.", ampleur: 1 },
    ],
  },
];

// Des lots tout prêts : un toucher les coche. « structure », « conseil » et ceux qui nomment des familles se calculent (page.js).
const LOTS = [
  { id: "structure", t: "Ma proposition de structure", q: "Une seule page pour composer : la carte du morceau en haut, la grille dessous, le son toujours à droite. Cochée d'avance à la première visite." },
  {
    id: "essentiel",
    t: "L'essentiel des finitions",
    q: "Lire chaque page sans deviner : les unités, les noms en entier, le clic droit, ce qui joue et ce qui attend.",
    choix: ["v-unite", "v-bornes", "b-joue", "b-actes", "h-scene", "h-sortie", "n-etat", "f-force", "m-echelle", "m-valeurs", "m-noms", "m-crete", "l-avance", "l-suite", "p-export", "t-droit", "t-vide"],
  },
  { id: "conseil", t: "Tous mes conseils", q: "Toutes les lignes que je conseille : la structure, et les finitions de chaque famille." },
  {
    id: "info",
    t: "Tout ce qui informe",
    q: "Le plus d'informations possible sur chaque page : toutes les finitions, sauf la prise en main et le jeu.",
    sauf: ["main", "jeu"],
    moins: ["b-niveau", "b-pieuvre"], // l'un ne vaut que sans la console, l'autre ôte plus qu'il ne montre
  },
  { id: "amuse", t: "Tout ce qui guide et amuse", q: "Les deux dernières familles en entier : prendre l'app en main, et le jeu.", familles: ["main", "jeu"] },
];
