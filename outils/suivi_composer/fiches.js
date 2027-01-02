// Fabriqué par fabriquer.py depuis mac/PLAN-COMPOSER.md : ne pas modifier à la main.
const GROUPES = [
 {
  "id": "g1",
  "titre": "Tout de suite, douze ensemble",
  "mot": "Personne n'y attend personne : lance-les d'un coup. Les trois premières posent un contrat dans la première demi-heure ; il ouvre le groupe 2."
 },
 {
  "id": "g2",
  "titre": "Dès qu'un contrat est posé",
  "mot": "Les pièces du nouvel écran, et ce qui manque au moteur. Chacune part à la minute où ce qu'elle attend est réuni, sans attendre les autres."
 },
 {
  "id": "g3",
  "titre": "À côté, sans retenir personne",
  "mot": "L'iPhone qui suit, et de la place pour plus de motifs."
 },
 {
  "id": "g4",
  "titre": "Une seule app",
  "mot": "Les pièces côte à côte, puis tout repasser une fois."
 },
 {
  "id": "g5",
  "titre": "La DS suit",
  "mot": "Demandé le 2 janvier 2027 à 17 h 20 : « Fais suivre le jeu ds pour le accords surtout pour que je puisse avoir plusieurs progressions d'accords selon les scenes ». À part du reste : rien d'ici n'entre dans la branche du plan tant que le lot du Mac n'est pas passé."
 }
];
const FICHES = [
 {
  "n": "S800",
  "titre": "Le socle de COMPOSE",
  "modele": "Opus 5.6",
  "effort": "xhigh",
  "taille": "L",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "La nouvelle page, vide mais en place : où va chaque pièce, à toutes les tailles, et LOOP ou SONG.",
  "fichiers": "mac/app/src/interface/bureau/page.ts, mac/app/src/interface/bureau/place.ts, mac/app/src/interface/bureau/ecran.svelte.ts, mac/app/src/interface/bureau/toile.ts, mac/app/src/interface/bureau/Fenetre.svelte, mac/app/src/interface/bureau/etat.svelte.ts, mac/app/src/interface/bureau/trouver.svelte.ts, mac/app/src/interface/bureau/clavier.ts, mac/app/src/interface/bureau/lieux/compo/, mac/app/src/interface/bureau/lieux/compose/, mac/app/src/interface/bureau/compose/place.ts, mac/app/src/interface/bureau/compose/piece.ts, mac/app/src/interface/bureau/compose/etat.svelte.ts, mac/app/src/interface/bureau/compose/lecture.svelte.ts, mac/app/src/interface/bureau/compose/LISEZMOI.md, mac/app/essais/app/bureau.ts",
  "choix": [
   "la-section"
  ],
  "fini": "COMPOSE s'ouvre, chaque pièce à sa place aux six tailles ; passer d'une section à l'autre tombe sur la barre, relevé dans le moteur ; COMPO, SOUND, MIX et LIVE n'ont pas bougé ; une corde qui vibre ne redessine qu'elle.",
  "ordre": "Fais la fiche S800 de mac/PLAN-COMPOSER.md (Le socle de COMPOSE). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S801",
  "titre": "Les lois des sections",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Dupliquer une section, séparer son motif quand on y touche, arranger un morceau : les règles, sans écran.",
  "fichiers": "mac/app/src/modele/sections.ts, mac/app/src/modele/oreille/forme.ts, mac/app/src/modele/essais/",
  "fini": "ces dix mille gestes passent, chacun se défait à l'octet près, et un arrangement de cinq sections se relit comme on l'a proposé.",
  "ordre": "Fais la fiche S801 de mac/PLAN-COMPOSER.md (Les lois des sections). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S802",
  "titre": "Le moteur apprend les sections",
  "modele": "Opus 5.6",
  "effort": "xhigh",
  "taille": "L",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Chaque section joue ses propres accords, et repart de son premier pas.",
  "fichiers": "mac/contrats/adresses.json, mac/contrats/messages.json, mac/contrats/reglages/morceau.json, mac/contrats/figes/, mac/contrats/vecteurs/trames.json, mac/moteur/src/sequence/, mac/moteur/src/lien/, mac/moteur/src/outils/rendre_projet.cpp, mac/moteur/src/impression/, mac/moteur/essais/",
  "fini": "sans autre suite ni repart, les vingt-cinq morceaux des essais rendent les mêmes octets ; avec, l'accord change à l'impulsion de la barre, en lecture, en boucle, sur une scène lancée et à l'export, et l'export rend ce qu'on entend.",
  "ordre": "Fais la fiche S802 de mac/PLAN-COMPOSER.md (Le moteur apprend les sections). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S803",
  "titre": "Les cinq mouvements",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Ce qui fait vivre l'écran : la corde, le courant, l'ambre, le trait, les bras.",
  "fichiers": "mac/app/src/interface/bureau/mouvement.ts, mac/app/src/interface/bureau/mouvement/, mac/app/src/interface/bureau/compose/fil/",
  "fini": "à côté de la maquette, chaque mouvement a la même durée et la même ampleur, mesurées ; « réduire les animations » les arrête tous ; dix cordes et trois courants à la fois restent sous 1 ms.",
  "ordre": "Fais la fiche S803 de mac/PLAN-COMPOSER.md (Les cinq mouvements). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S804",
  "titre": "La grille des notes",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "On lit les notes d'un coup d'œil : leur nom, leur force, celles de l'accord, et la batterie derrière.",
  "fichiers": "mac/app/src/interface/bureau/compo/grille.ts, mac/app/src/interface/bureau/compo/bande.ts, mac/app/src/interface/bureau/compo/reperes/, mac/app/src/interface/bureau/compo/forces.ts, mac/app/src/interface/bureau/compo/zoom.svelte.ts, mac/app/src/interface/bureau/compo/zones-grille.ts",
  "choix": [
   "n-accord",
   "n-force",
   "n-etat",
   "n-nom",
   "n-zoom",
   "au-fantome"
  ],
  "fini": "huit mesures pleines, le filigrane et les repères restent sous 4 ms en lecture ; peindre cent forces se défait en une fois ; rien ne se recouvre à 1180 × 760.",
  "ordre": "Fais la fiche S804 de mac/PLAN-COMPOSER.md (La grille des notes). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S805",
  "titre": "La batterie",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Chaque fût dit son son, son onde, s'il frappe, et chaque frappe dit sa force.",
  "fichiers": "mac/app/src/interface/bureau/compo/kit.ts, mac/app/src/interface/bureau/compo/energie.ts, mac/app/src/interface/bureau/compo/jeu.svelte.ts, mac/app/src/interface/bureau/compo/futs/, mac/app/src/interface/bureau/compo/zones-kit.ts",
  "choix": [
   "f-force",
   "f-tete",
   "f-onde",
   "f-nom",
   "f-regle"
  ],
  "fini": "huit fûts se lisent à 1180 × 760, aucun mot coupé ; la grille montre toujours, au pas près, ce que le moteur joue.",
  "ordre": "Fais la fiche S805 de mac/PLAN-COMPOSER.md (La batterie). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S806",
  "titre": "La barre du haut",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "La section qui joue, le temps, le niveau, la charge et le clic, toujours sous les yeux.",
  "fichiers": "mac/app/src/interface/bureau/barre.ts, mac/app/src/interface/bureau/barre/, mac/app/src/interface/etat/live.svelte.ts",
  "choix": [
   "h-scene",
   "h-sortie",
   "h-charge",
   "h-ton",
   "h-temps",
   "h-metro",
   "h-frise"
  ],
  "fini": "rien ne se chevauche aux six tailles, avec le nom de morceau le plus long ; la section et le temps dits sont ceux du moteur ; la barre coûte moins de 0,5 ms par image.",
  "ordre": "Fais la fiche S806 de mac/PLAN-COMPOSER.md (La barre du haut). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S807",
  "titre": "Les valeurs, et le dessin qui vit",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Chaque réglage dit son unité, sa course et ce qu'il vaut en musique ; son dessin bouge avec le son.",
  "fichiers": "mac/app/src/interface/bureau/panneaux/reglage/, mac/app/src/interface/bureau/panneaux/son/, mac/app/src/interface/bureau/taper.ts, mac/app/src/interface/bureau/dessin.ts, mac/app/essais/app/bureau-mots.ts",
  "choix": [
   "v-unite",
   "v-bornes",
   "v-musique",
   "v-module",
   "v-clic",
   "d-petit",
   "j-vivant"
  ],
  "fini": "aucun mot coupé aux six tailles, dans les trois lieux ; le point qui suit un LFO est à moins d'un centième de ce que dit le moteur ; à l'arrêt, rien ne se redessine.",
  "ordre": "Fais la fiche S807 de mac/PLAN-COMPOSER.md (Les valeurs, et le dessin qui vit). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S808",
  "titre": "Voir le son",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "L'onde, le filtre qu'on tire sur le spectre, l'enveloppe et les LFO qui bougent, et qui mène quoi.",
  "fichiers": "mac/app/src/interface/bureau/sound/voir/, mac/app/src/interface/bureau/sound/spectre.ts, mac/app/src/interface/bureau/sound/courbe.ts, mac/app/src/interface/bureau/sound/bouge.ts, mac/app/src/interface/bureau/sound/liens.ts, mac/app/src/interface/bureau/compose/mesures/",
  "choix": [
   "s-onde",
   "s-filtre",
   "s-env",
   "s-liens",
   "s-lfo"
  ],
  "fini": "la courbe du filtre et la réponse mesurée du moteur se suivent à 1 dB près ; les cinq vues ensemble restent sous 1,5 ms.",
  "ordre": "Fais la fiche S808 de mac/PLAN-COMPOSER.md (Voir le son). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S809",
  "titre": "La banque",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Choisir un son sans perdre ses notes de vue : la banque s'ouvre entre la grille et le son.",
  "fichiers": "mac/app/src/interface/bureau/banque/, mac/app/src/interface/bureau/feuilles/banque/, mac/app/src/interface/bureau/panneaux/banque/, mac/app/src/interface/bureau/compose/banque/",
  "choix": [
   "q-lignes",
   "q-fav",
   "q-tags",
   "vi-sons"
  ],
  "fini": "la liste s'ouvre en moins de 50 ms ; écouter vingt sons pendant que la boucle tourne n'écrit rien ; fermer rend le son d'avant.",
  "ordre": "Fais la fiche S809 de mac/PLAN-COMPOSER.md (La banque). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S810",
  "titre": "MIX et LIVE",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Des faders gradués, des noms entiers, et la section qui vient en grand.",
  "fichiers": "mac/app/src/interface/bureau/mix/, mac/app/src/interface/bureau/lieux/mix/, mac/app/src/interface/bureau/panneaux/mix/, mac/app/src/interface/bureau/live/scenes.ts, mac/app/src/interface/bureau/live/attente.svelte.ts, mac/app/src/interface/bureau/live/colonnes.ts, mac/app/src/interface/bureau/lieux/live/",
  "choix": [
   "m-echelle",
   "m-valeurs",
   "m-crete",
   "m-noms",
   "l-avance",
   "l-suite"
  ],
  "fini": "onze tranches se lisent à 1180 × 760 sans un nom coupé ; le compte des mesures est celui du moteur ; regarder MIX n'écrit toujours rien.",
  "ordre": "Fais la fiche S810 de mac/PLAN-COMPOSER.md (MIX et LIVE). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S811",
  "titre": "Les morceaux et l'export",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g1",
  "contrats": [],
  "apres": [],
  "quoi": "Chaque morceau a sa fiche, et l'export dit d'avance ce qu'il va faire.",
  "fichiers": "mac/app/src/interface/bureau/feuilles/songs/, mac/app/src/interface/bureau/feuilles/export/, mac/app/src/interface/bureau/appareils.ts",
  "choix": [
   "p-morceaux",
   "p-export"
  ],
  "fini": "cent morceaux défilent sans un à-coup ; le poids annoncé tombe à 5 % près, l'intensité à 1 LUFS.",
  "ordre": "Fais la fiche S811 de mac/PLAN-COMPOSER.md (Les morceaux et l'export). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S812",
  "titre": "Ce que le moteur doit encore dire",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g2",
  "contrats": [],
  "apres": [
   "S802"
  ],
  "quoi": "Quatre mesures qui manquent aux écrans : la charge de chaque bras, les niveaux le long de la chaîne, l'enveloppe, l'intensité d'un export.",
  "fichiers": "mac/moteur/src/mixage/, mac/moteur/src/effets/, mac/moteur/src/voix/, mac/moteur/src/lien/, mac/moteur/src/outils/, mac/moteur/essais/, mac/app/src/interface/etat/magasin.svelte.ts, mac/app/src/interface/etat/regards.svelte.ts",
  "fini": "personne ne regarde, mêmes octets et même charge qu'avant ; l'intensité dite est celle que mesure le fichier, à 0,1 LUFS.",
  "ordre": "Fais la fiche S812 de mac/PLAN-COMPOSER.md (Ce que le moteur doit encore dire). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S820",
  "titre": "La carte du morceau",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S800",
   "S801"
  ],
  "apres": [],
  "quoi": "En haut, tous les bras par toutes les sections : qui joue où, et la tête de lecture dessus.",
  "fichiers": "mac/app/src/interface/bureau/compose/carte/",
  "choix": [
   "fo-carte",
   "mo-seules",
   "vi-dupliquer",
   "vi-glisser"
  ],
  "fini": "dupliquer, ranger, nommer, copier, retirer se font à la souris seule et se défont en une fois ; huit bras et seize sections se lisent à 1180 × 760 ; une image reste sous 4 ms.",
  "ordre": "Fais la fiche S820 de mac/PLAN-COMPOSER.md (La carte du morceau). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S821",
  "titre": "Les bras et la pieuvre",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S800"
  ],
  "apres": [],
  "quoi": "Chaque bras est une petite console : M, S, volume en dB, niveau. Et elle les tient tous.",
  "fichiers": "mac/app/src/interface/bureau/compose/console/, mac/app/src/interface/bureau/compose/poulpe/, mac/app/src/interface/bureau/colonne.ts, mac/app/src/interface/bureau/gestes.ts",
  "choix": [
   "c-console",
   "b-joue",
   "b-actes",
   "b-niveau",
   "j-pieuvre"
  ],
  "fini": "chaque geste de la colonne d'avant se fait ici ; huit bras tiennent à 1180 × 760 ; « réduire les animations » l'immobilise ; une image reste sous 4 ms, les huit bras en mouvement.",
  "ordre": "Fais la fiche S821 de mac/PLAN-COMPOSER.md (Les bras et la pieuvre). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S822",
  "titre": "La règle d'accords",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S800",
   "S823"
  ],
  "apres": [],
  "quoi": "Les accords de la section, au-dessus de la grille, et la ligne HARMONY sur la carte.",
  "fichiers": "mac/app/src/interface/bureau/compose/accords/, mac/app/src/interface/bureau/harmonie/suite.ts, mac/app/src/interface/bureau/harmonie/accord.svelte.ts, mac/app/src/interface/bureau/harmonie/cote.svelte.ts, mac/app/src/interface/bureau/panneaux/accord/, mac/app/src/interface/bureau/panneaux/morceau/, mac/app/src/interface/bureau/feuilles/scene/",
  "choix": [
   "ac-section",
   "dr-surplace"
  ],
  "fini": "changer un accord dans VERSE laisse INTRO, BREAK et DROP à l'octet près ; chaque geste se défait en une fois ; ce que dit la règle est ce que joue le moteur, relevé en notes, d'une section à l'autre.",
  "ordre": "Fais la fiche S822 de mac/PLAN-COMPOSER.md (La règle d'accords). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S823",
  "titre": "Le morceau apprend les accords par section",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S802"
  ],
  "apres": [],
  "quoi": "Le morceau garde une suite d'accords par section, et tout ce qui lit un accord lit la bonne.",
  "fichiers": "mac/app/src/modele/suites.ts, mac/app/src/modele/lire.ts, mac/app/src/modele/ecrire.ts, mac/app/src/modele/operations.ts, mac/app/src/modele/projet.ts, mac/app/src/modele/imprimer.ts, mac/app/src/modele/versDs.ts, mac/app/src/interface/etat/suite.svelte.ts, mac/app/src/interface/ecrans/pas/partition.ts, mac/app/src/interface/bras/chords/loi.ts, mac/contrats/PROJET.md, mac/contrats/VERS-DS.md, mac/contrats/vecteurs/projets/",
  "fini": "un morceau d'avant garde sa version et ses octets ; un morceau à quatre suites s'écrit, se relit, se défait, et envoie au moteur ce qu'on lit à l'écran ; une prise de REC dans une section à part écrit les bons degrés.",
  "ordre": "Fais la fiche S823 de mac/PLAN-COMPOSER.md (Le morceau apprend les accords par section). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S824",
  "titre": "Écrire dans une section",
  "modele": "Opus 5.6",
  "effort": "xhigh",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S800",
   "S801"
  ],
  "apres": [],
  "quoi": "On n'écrit plus dans une lettre, mais dans la section qu'on regarde ; son motif devient le sien tout seul.",
  "fichiers": "mac/app/src/interface/bureau/compose/editeur/, mac/app/src/interface/bureau/compo/etat.svelte.ts, mac/app/src/interface/bureau/compo/souris.ts, mac/app/src/interface/bureau/compo/touches.ts, mac/app/src/interface/bureau/compo/actes.ts, mac/app/src/interface/bureau/compo/loi.ts, mac/app/src/interface/bureau/compo/entendre.ts, mac/app/src/interface/bureau/harmonie/idee.svelte.ts, mac/app/src/interface/bureau/boucle/tranches.ts",
  "fini": "écrire dans une section copiée laisse l'original à l'octet près ; cinq mille gestes au hasard, dans des sections au hasard, n'en changent jamais une autre sans que l'écran l'ait dit ; un « défaire » par geste.",
  "ordre": "Fais la fiche S824 de mac/PLAN-COMPOSER.md (Écrire dans une section). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S825",
  "titre": "Le son en entier, sur place",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S800"
  ],
  "apres": [
   "S808"
  ],
  "quoi": "Toute la chaîne du son s'ouvre à la place des notes, et se referme d'un Échap.",
  "fichiers": "mac/app/src/interface/bureau/compose/son/, mac/app/src/interface/bureau/sound/place.ts, mac/app/src/interface/bureau/sound/etat.svelte.ts, mac/app/src/interface/bureau/sound/chaine.ts, mac/app/src/interface/bureau/sound/cote.ts, mac/app/src/interface/bureau/sound/enLigne.ts, mac/app/src/interface/bureau/lieux/sound/",
  "choix": [
   "li-trois",
   "ch-cartes"
  ],
  "fini": "tout ce qui se règle dans SOUND se règle ici, à 1180 × 760 ; on entre et on sort sans que le son ni la section changent.",
  "ordre": "Fais la fiche S825 de mac/PLAN-COMPOSER.md (Le son en entier, sur place). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S826",
  "titre": "La bulle, les mots, le clic droit",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "L",
  "groupe": "g2",
  "contrats": [
   "S800"
  ],
  "apres": [],
  "quoi": "Partout, une phrase dit ce qu'on regarde, et le clic droit dit ce qu'on peut y faire.",
  "fichiers": "mac/app/src/interface/bureau/aide/, mac/app/src/interface/bureau/souris.ts, mac/app/src/interface/bureau/feuilles/reglages/raccourcis.ts",
  "choix": [
   "a-bulle",
   "a-mots",
   "t-droit"
  ],
  "fini": "chaque cible de COMPOSE, MIX et LIVE a sa phrase et son menu ; aucune bulle ne sort de la fenêtre ; rien de ce qu'elles disent n'est faux (relu réglage par réglage dans le registre).",
  "ordre": "Fais la fiche S826 de mac/PLAN-COMPOSER.md (La bulle, les mots, le clic droit). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S827",
  "titre": "ARRANGE, VARY et le dé",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g2",
  "contrats": [
   "S800"
  ],
  "apres": [
   "S801"
  ],
  "quoi": "Une boucle devient un morceau en un clic, un motif change un peu, et un dé surprend partout.",
  "fichiers": "mac/app/src/interface/bureau/compose/ligne/, mac/app/src/modele/oreille/des.ts, mac/app/src/modele/oreille/forme.ts",
  "choix": [
   "vi-arranger",
   "vi-varier",
   "j-de"
  ],
  "fini": "rien n'est écrit avant KEEP ; mille morceaux arrangés s'ouvrent et se jouent ; aucun dé ne sort de la gamme ni ne rend un bras muet.",
  "ordre": "Fais la fiche S827 de mac/PLAN-COMPOSER.md (ARRANGE, VARY et le dé). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S828",
  "titre": "REC, les pads et LIVE suivent la section",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g2",
  "contrats": [],
  "apres": [
   "S824"
  ],
  "quoi": "Enregistrer et jouer aux pads écrivent dans la section qu'on regarde, comme la souris.",
  "fichiers": "mac/app/src/interface/bureau/rec/, mac/app/src/interface/bureau/manettes/, mac/app/src/interface/bureau/live/loi.ts, mac/app/src/interface/bureau/bandes/jouer/, mac/app/src/interface/bureau/ds/choisir.ts",
  "fini": "une prise de quatre mesures faite dans DROP ne change que DROP ; les parcours des deux faux appareils passent dans COMPOSE.",
  "ordre": "Fais la fiche S828 de mac/PLAN-COMPOSER.md (REC, les pads et LIVE suivent la section). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S829",
  "titre": "Le tour en six gestes",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g2",
  "contrats": [],
  "apres": [
   "S826"
  ],
  "quoi": "Au premier lancement, l'app se montre toute seule : six gestes, à ton rythme.",
  "fichiers": "mac/app/src/interface/bureau/tour/, mac/app/src/interface/bureau/commandes.ts",
  "choix": [
   "t-tour"
  ],
  "fini": "on va au bout à la souris seule ; un morceau ouvert avant le tour revient tel qu'il était.",
  "ordre": "Fais la fiche S829 de mac/PLAN-COMPOSER.md (Le tour en six gestes). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S830",
  "titre": "L'iPhone et l'iPad suivent",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g3",
  "contrats": [],
  "apres": [
   "S823"
  ],
  "quoi": "Les accords par section s'ouvrent et s'écrivent aussi sur le téléphone.",
  "fichiers": "mac/app/src/interface/bras/chords/, mac/app/src/interface/bras/pages/chords/, mac/app/src/interface/bras/scenes/, mac/app/src/interface/bras/feuilles/scene/, mac/app/src/interface/etabli/sections/compose/chords/, mac/app/src/interface/textes/bras-chords.ts, mac/app/src/interface/textes/bras-scenes.ts",
  "fini": "un morceau à quatre suites écrit sur le Mac se lit, se change et revient ; un morceau d'avant ne change pas d'un octet.",
  "ordre": "Fais la fiche S830 de mac/PLAN-COMPOSER.md (L'iPhone et l'iPad suivent). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S831",
  "titre": "Deux fois plus de motifs",
  "modele": "Opus 5.6",
  "effort": "xhigh",
  "taille": "L",
  "groupe": "g3",
  "contrats": [],
  "apres": [
   "S812",
   "S823"
  ],
  "quoi": "Un bras garde huit motifs de deux mesures au lieu de quatre : assez pour que chaque section ait le sien.",
  "fichiers": "mac/contrats/adresses.json, mac/contrats/reglages/, mac/contrats/messages.json, mac/contrats/figes/, mac/moteur/src/sequence/, mac/moteur/src/lien/, mac/moteur/essais/, mac/app/src/modele/variations.ts, mac/app/src/modele/lire.ts, mac/app/src/modele/ecrire.ts, mac/app/src/modele/compiler.ts",
  "fini": "les morceaux d'avant rendent les mêmes octets et gardent leur version ; un morceau de seize sections, chacune son motif de deux mesures sur huit bras, se joue, s'enregistre et se rouvre.",
  "ordre": "Fais la fiche S831 de mac/PLAN-COMPOSER.md (Deux fois plus de motifs). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S832",
  "titre": "La bascule",
  "modele": "Opus 5.6",
  "effort": "xhigh",
  "taille": "L",
  "groupe": "g4",
  "contrats": [],
  "apres": [
   "S800",
   "S803",
   "S804",
   "S805",
   "S806",
   "S807",
   "S809",
   "S810",
   "S811",
   "S812",
   "S820",
   "S821",
   "S822",
   "S823",
   "S824",
   "S825",
   "S826",
   "S827",
   "S828",
   "S829"
  ],
  "quoi": "COMPOSE remplace COMPO et SOUND : l'app s'ouvre dessus.",
  "fichiers": "mac/app/src/interface/bureau/, mac/app/src/interface/textes/bureau-socle.ts, mac/app/src/interface/textes/menus.ts, mac/app/src/principal/menus.gabarit.ts, mac/app/essais/app/compose-bascule.test.ts, mac/app/essais/app/bureau-tour.test.ts, mac/app/essais/app/bureau-hasard.ts, mac/app/essais/unitaires/",
  "fini": "trente morceaux de la DS et ceux des essais s'ouvrent, se lisent et se regardent dans COMPOSE sans qu'un octet change ; vingt mille gestes au hasard, sans une erreur ; aucune image au-dessus de 4 ms.",
  "ordre": "Fais la fiche S832 de mac/PLAN-COMPOSER.md (La bascule). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S834",
  "titre": "Les essais d'avant : composer",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g4",
  "contrats": [],
  "apres": [
   "S820",
   "S821",
   "S822",
   "S823",
   "S824",
   "S825",
   "S826",
   "S827",
   "S828"
  ],
  "quoi": "Tout ce que l'ancienne page savait faire pour composer, essayé une fois dans la nouvelle.",
  "fichiers": "mac/app/essais/app/bureau-batterie.test.ts, mac/app/essais/app/bureau-boucle.test.ts, mac/app/essais/app/bureau-finir.test.ts, mac/app/essais/app/bureau-garder.test.ts, mac/app/essais/app/bureau-grille.test.ts, mac/app/essais/app/bureau-harmonie.test.ts, mac/app/essais/app/bureau-manettes.test.ts, mac/app/essais/app/bureau-prise.test.ts, mac/app/essais/app/bureau-prise-moteur.test.ts, mac/app/essais/app/bureau-rec.test.ts, mac/app/essais/app/bureau-rec-greffons.test.ts, mac/app/essais/app/bureau-socle.test.ts",
  "fini": "les douze fichiers passent dans COMPOSE, ou ce qui manque est écrit, fichier par fichier.",
  "ordre": "Fais la fiche S834 de mac/PLAN-COMPOSER.md (Les essais d'avant : composer). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S835",
  "titre": "Les essais d'avant : le son et le reste",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g4",
  "contrats": [],
  "apres": [
   "S809",
   "S810",
   "S811",
   "S820",
   "S821",
   "S822",
   "S823",
   "S824",
   "S825",
   "S826",
   "S828"
  ],
  "quoi": "Le son, la banque, le mixage, le live et les feuilles, essayés une fois dans la nouvelle page.",
  "fichiers": "mac/app/essais/app/bureau-banque.test.ts, mac/app/essais/app/bureau-ds.test.ts, mac/app/essais/app/bureau-ds-rom.test.ts, mac/app/essais/app/bureau-fichiers.test.ts, mac/app/essais/app/bureau-greffons.test.ts, mac/app/essais/app/bureau-import.test.ts, mac/app/essais/app/bureau-knobs.test.ts, mac/app/essais/app/bureau-live.test.ts, mac/app/essais/app/bureau-live-tenus.test.ts, mac/app/essais/app/bureau-mix.test.ts, mac/app/essais/app/bureau-reglages.test.ts, mac/app/essais/app/bureau-regler.test.ts, mac/app/essais/app/bureau-reste.test.ts, mac/app/essais/app/bureau-songs.test.ts, mac/app/essais/app/bureau-sound.test.ts, mac/app/essais/app/bureau-sound-moteur.test.ts",
  "fini": "les seize fichiers passent, le son ouvert dans COMPOSE au lieu du lieu SOUND, ou ce qui manque est écrit, fichier par fichier.",
  "ordre": "Fais la fiche S835 de mac/PLAN-COMPOSER.md (Les essais d'avant : le son et le reste). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S833",
  "titre": "La passe",
  "modele": "Sonnet 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g4",
  "contrats": [],
  "apres": [
   "S830",
   "S831",
   "S832",
   "S834",
   "S835"
  ],
  "quoi": "Tout repasser, une fois, et dire ce qui te reste à écouter.",
  "fichiers": "mac/app/essais/, mac/LISEZMOI.md, mac/CLAUDE.md, mac/app/src/interface/bureau/LISEZMOI.md, mac/app/src/interface/bureau/RESTE.md, PROJETS.md, REPRENDRE.md, README.md, LISEZMOI.md",
  "fini": "0 échec, ou chaque échec expliqué ; le paquet prêt à faire, sans le faire.",
  "ordre": "Fais la fiche S833 de mac/PLAN-COMPOSER.md (La passe). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S840",
  "titre": "La DS : des accords pour chaque scène",
  "modele": "Opus 5.6",
  "effort": "xhigh",
  "taille": "L",
  "groupe": "g5",
  "contrats": [],
  "apres": [],
  "quoi": "Chaque scène de la DS joue sa progression d'accords, et la page Accords dit laquelle on écrit.",
  "fichiers": "source/, pieuvre/, essais/, ios/, ipad/, 3ds/, box/, labo/",
  "fini": "huit scènes, huit progressions, se jouent, s'enregistrent et se rouvrent ; chaque temps porte l'accord que dit la règle, relevé dans ce que joue le séquenceur ; une scène lancée en avance ne lit jamais l'accord d'avant ; les morceaux d'avant rendent les mêmes notes ; interface, interface_32, duel, essais, carte, trois_ds, ipad, iphone et deux_jeux à 0 échec ; la ROM garde ses 2 800 000 octets libres ; pieuvre/LISEZMOI.md dit comment s'en servir, et ton message de fin ce qui va dans LISEZMOI.md, CLAUDE.md et PROJETS.md.",
  "ordre": "Fais la fiche S840 de mac/PLAN-COMPOSER.md (La DS : des accords pour chaque scène). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 },
 {
  "n": "S841",
  "titre": "Le Mac et la DS s'échangent les progressions",
  "modele": "Opus 5.6",
  "effort": "high",
  "taille": "M",
  "groupe": "g5",
  "contrats": [
   "S840"
  ],
  "apres": [
   "S831"
  ],
  "quoi": "Un morceau garde les accords de chaque section quand il passe du Mac à la DS, et au retour.",
  "fichiers": "mac/moteur/src/outils/, mac/moteur/essais/outils/, mac/app/src/modele/versDs.ts, mac/app/src/modele/versDs.test.ts, mac/contrats/IMPORT.md, mac/contrats/VERS-DS.md, mac/contrats/vecteurs/import/",
  "fini": "mille morceaux au hasard vont à la DS et en reviennent avec les mêmes accords à chaque temps ; les morceaux d'avant rendent les mêmes octets ; l'aperçu de la DS montre les accords de la scène.",
  "ordre": "Fais la fiche S841 de mac/PLAN-COMPOSER.md (Le Mac et la DS s'échangent les progressions). Lis d'abord « Pour chaque session » de ce plan, puis ta fiche, puis ce qu'elle nomme. Rien d'autre. Si ce plan manque à ton dossier, fusionne d'abord la branche claude/elated-lederberg-0ae7d9."
 }
];
