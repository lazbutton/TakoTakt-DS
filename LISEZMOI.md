# TakoTakt DS

Un synthétiseur, un éditeur d'accords et un séquenceur pour Nintendo DS,
synchronisé en MIDI avec le Mac par le Wi-Fi (le « MIDI réseau » intégré à
macOS, sans logiciel à installer). La ROM s'appelle **TakoTakt** (`takotakt.nds`),
avec le logo de TakoTakt : en icône dans le menu de la R4 (`icon.gif`, 32 × 32,
le T en rose, redessiné au pixel par `python3 outils/icone.py`), et en grand à
l'écran du haut pendant 1,5 s au démarrage. Le Mac voit la DS dans sa session sous le nom
« TakoTakt DS ».

![TakoTakt DS en lecture, page Pas (capture de l'essai d'interface : les pixels que dessine la DS)](docs/capture-lecture.jpg)

- **Synthé** : 12 voix partagées par 4 pistes, chacune avec son son, ou un
  seul instrument pour les 4 pistes et 14 voix. 2 oscillateurs sans
  repliement (scie, carré à largeur variable, triangle, sinus, bruit),
  mélangés, synchronisés, en FM ou en anneau ; sous-oscillateur, saturation
  (douce, dure ou en pli), lo-fi, filtre résonant passe-bas (12 ou 24 dB) /
  passe-bande / passe-haut / coupe-bande, 3 enveloppes (volume, filtre, et
  hauteur ou indice de FM : percussions, balayages de synchro, cloches),
  chacune avec sa tenue et sa courbe, 2 LFO libres ou calés au tempo (hauteur,
  filtre, volume, et largeur, FM ou pano selon le son), glisse, jeu poly /
  mono / legato, unisson de 1 à 4 voix par note, désaccordées et étalées en
  stéréo, écho ping-pong. Réglés en jouant, ils ne craquent pas : le volume,
  le pano, l'étalement et l'envoi d'écho d'un son, le volume général, le
  retour et le niveau de l'écho glissent vers leur valeur en 15 ms environ ;
  l'écho passe de l'ancien temps au nouveau par un fondu de 31 ms (un temps
  changé pendant un fondu attend sa fin). Une piste peut aussi jouer un
  **sample** fait dans TakoTakt Lab à la place de ses oscillateurs (voir
  « Les samples »). 159 préréglages, par dix familles ; les premiers :
  - nappes : pad chaud, cordes, brume, super scie, pad FM, chœur, pad PWM
    (la largeur qui ondule), aube (le filtre s'ouvre en 3 s), pad octave
    (une scie et un sinus à l'octave, qui battent lentement), pad large (le
    même, deux voix par note, à gauche et à droite), pad pulsé (deux scies
    à l'octave, larges, dont chaque frappe retombe de moitié : relancé à
    chaque croche, il bat) ;
  - basses : ronde, acide, sub, reese, FM, sync, boom (un sinus long qui
    tombe à l'attaque), wobble (le LFO dans un filtre résonant, 4 Hz),
    contrebasse, tenue (une scie et sa sous-octave, sans déclin), sub glissé
    (presque un sinus, pour tout en bas, qui glisse d'une note à l'autre) ;
  - claviers : pluck, piano FM, clavecin, marimba, vibraphone, stab quinte,
    piano élec. (FM et trémolo), clavinet, kalimba, harpe, stab doux (des
    accords en coups courts, plus clairs à la vélocité), stab large (le
    même, deux voix par note, à gauche et à droite) ;
  - solos : lead carré, lead chant, voix (un formant et un peu de souffle ;
    chaque note arrive par en dessous, comme une chanteuse), sync lead, lead
    FM, cuivres, flûte, orgue, accordéon (deux voix qui battent), thérémine,
    violon, clarinette, 8 bits ;
  - cloches : verre, cloche, cloche FM, métal, gong, bol (bol chantant) ;
  - percussions, à jouer sur une note choisie : kick, caisse, charley, tom,
    conga, clave, cloche vache, laser ;
  - bruitages : oiseau.

  Et quatre-vingt-dix-sept depuis le 30 décembre 2026, choisis à l'oreille parmi
  cent trente-huit écrits pour l'occasion (l'écran les nomme en anglais) :
  - nappes : Velours, Aurore, Océan, Verre chanté, Cathédrale, Neige, Chaleur,
    Cordes graves, Cordes vives, Tutti, Nuit, Nappe hachée, Nappe pompée,
    Balayage, Fantôme, Froid, Éther, Vieille bande, Lever du jour ;
  - basses : Acide carré, Acide sale, Acide lent, Reese large, Grognement,
    Wobble croche, Wobble trio, Basse house, Médiator, Fretless, 808 tenue,
    Basse tek, Basse tribe, Basse psy, Basse dub, Détroit, Sync grave, Basse
    console, Grenouille ;
  - claviers et cordes pincées : Piano doux, Wurli, Piano DX, Piano jouet,
    Bastringue, Piano house, Orgue rock, Célesta, Boîte mus., Nylon, Guitare
    muet, Koto, Steel drum, Xylophone, Pizzicato, Pluck sombre, Pluck trance,
    Pluck bulle, Pluck verre ;
  - accords courts : Rave, Hoover, Orchestre, Accord dub, Cordes disco, Stab
    house, Orgue house, Stab métal, Stab tek, Stab crié, Cuivres secs ;
  - solos : Solo acide, Glissé, West coast, Sifflet, Carré doux, Guitare sat.,
    Mental, Violoncelle, Flûte de pan ;
  - cloches et métal : Glockenspiel, Cristal, Glas, Gamelan, Harm. verre,
    Horloge ;
  - voix : Chœur ah, Chœur oh, Soprano, Moines, Vocodeur, Voix parlée ;
  - textures : Bourdon, Essaim, Usine ;
  - bruitages : Montée, Descente, Sirène, Impact, Rembobinage.

  Un son retiré de la liste (Souffle, Vagues, Robot) ne change aucun projet : une
  piste garde ses réglages, pas un rang ; l'écran l'appelle seulement « Modifié ».
  Ceux qui ont été écrits et pas pris sont dans `essais/instruments_reserve.h`,
  hors de la ROM (`essais/reserve_instruments`).

  Ils ne demandent aucun calcul de plus : rien que des réglages du synthé
  (l'accordéon, l'aube, le bol, le pad large, le pad pulsé et le stab large
  prennent deux voix par note, par l'unisson).
  Le pad octave, le pad large, la basse tenue, le stab doux et le stab large
  ont été ajustés sur un morceau (« Rëd Blue », de MANARËM) : chaque son
  rendu par le synthé comparé à l'instrument isolé de l'enregistrement, en
  stéréo (le milieu et le côté), jusqu'au plus petit écart de spectre. Dans
  ce morceau, les accords et la nappe sont très larges : la gauche et la
  droite n'y ont presque rien de commun (corrélation 0,05), ce que seules
  deux voix désaccordées, une de chaque côté, rendent. Les sons larges
  coûtent donc le double de voix : un accord de trois notes en prend six sur
  les douze.
  Le pad pulsé, le sub glissé et la voix l'ont été sur un autre (« Moon (And
  It Went Like) », de Julia Minkin et Kid Francescoli) : la nappe en stéréo,
  sur trois passages (lisse au début, elle bat ensuite quatre fois par
  temps) ; la basse et la voix sur leurs harmoniques, mesurées note par
  note ; pour la voix encore, la montée de chaque note (90 ms), sa hauteur à
  l'entrée (deux demi-tons en dessous, rattrapés en un dixième de seconde)
  et son souffle. Ce son-là ne chante pas de paroles : il tient la place de
  la voix, avec son timbre et ses inflexions.
  `./essais prereglages` (dans `essais/`) les écrit chacun dans un fichier
  pour les écouter (voir « Essais »).
- **Batterie** : trois fûts dont le son est calculé d'avance, puis rejoué tel
  quel à chaque frappe. Ils ne prennent aucune voix du synthé ; une frappe coûte
  une multiplication et deux additions par trame : 0,8 % du processeur par
  fût qui sonne (banc, dans melonDS). Soixante et un kicks, cinquante
  et une caisses et cinquante-quatre charleys au choix (Son), rangés par
  familles, choisis à l'oreille parmi près de trois cents. Les premiers, la
  famille Base :
  - Kick : Rond (une sinusoïde qui tombe vers l'Accord), 808 (long, la
    hauteur glisse lentement), Sec (court, un clic à l'attaque), Dur
    (saturé), Tek (le kick de la tekno : une chute brève, puis une note
    saturée et son grain, tenue pleine le premier quart de sa durée), Zap
    (une longue chute, le « piou » des kicks de tribe, tenue pleine le
    premier tiers) ;
  - Caisse : Claire (un corps et un bruit entre 1 et 8 kHz), Clap (trois
    éclats de bruit puis une traîne), Rim (deux sinusoïdes et un clic, très
    courts), Grosse (deux corps plus graves, un bruit plus sombre), Tek (du
    bruit dans une bande, de 2,8 à 11 kHz, et un corps bref ; elle ne
    s'éteint pas, elle est coupée net) ;
  - Charley : 808 (six carrés métalliques et du bruit), Bruit (du bruit
    seul), Shaker (du bruit en bande, attaque douce), Ride (long, avec une
    cloche ; plus au choix, mais un projet qui le joue le garde), Tek (du bruit dans une bande, de 2 à 11 kHz, large ou étroite,
    rien dessous ; net).

  Les autres :

  | Fût | Famille | Ses sons |
  |---|---|---|
  | Kick | Boîte | 909, 707, Numérique, 8 bits, DMX, SP-12, Hexagone, Jouet, Salon |
  | | Grave | Sub, Trap, Plongeon, Boum, 808 sale, 808 brève, Sous-sol |
  | | Techno | Club, Hangar, Minimal, Électro, Psy, House, Berlin, Dub techno, Peak, Caoutchouc, Moteur, Deep, Verre |
  | | Tek | Teuf, Mental, Acide, Raggatek, Pompe, Boule, Mur, Acidcore, Tribecore, Laser, Free, Ressort |
  | | Hard | Gabber, Frenchcore, Hardstyle, Tribe, Broyé, Piep, Millénium, Hurlant |
  | | Acoustique | Jazz, Rock, Feutre |
  | | Bruitage | Envers, Double, Bulle |
  | Caisse | Boîte | 808, 909, 606, 78, 8 bits, Linn, DMX, SP-12, 707, Hexagone, Jouet, Cassette |
  | | Acoustique | Balai, Rock, Rimshot, Marche, Studio, Funk, Cercle, Break |
  | | Électro | Trap, Jungle, Crunch, House, Teuf, Mental, DnB |
  | | Mains | Clap 909, Doigts, Gifle, Clap 808, Clap sec, Clap sale, Clap caisse |
  | | Percu. | Tom grave, Tom aigu, Conga, Bongo, Claves, Tom médium, Tabla, Bloc grave |
  | | Bruitage | Envers, Fouet, Radio, Goutte |
  | Charley | Boîte | 909, 909 ouvert, 808 ouvert, 606, 78, Numérique, 8 bits, Linn, Linn ouv., 707, SP-12, 505, Jouet, Console, Cassette |
  | | Acoustique | Fermé, Pédale, Serré, Sombre, Balai, Baguette, Au pied |
  | | Électro | Trap, Pointe, Poussière, Cristal, Techno, House ouv., Teuf, Mental, Ciseaux, Laser, Tube, DnB, Limaille, Écrasé |
  | | Cymbales | Splash, Crash sec, Crash 909, Cymb. envers |
  | | Percu. | Tambourin, Maracas, Cabasa, Œuf, Gros shaker, Baguettes |
  | | Bruitage | Étincelle, Train, Vent, Briquet |

  Ceux-là sortent d'une fabrique commune (`source/coeur/fabrique.h`) : un
  corps et ses partiels, un bruit, un clic, une saturation, moins de bits,
  d'après une recette chacun (`fabrique_recettes.h`, qui dit aussi ce que
  mène son Timbre). Leurs noms disent l'allure qu'on a visée, pas une copie
  de la machine : ils ont été réglés à la mesure (`essais/fabrique`), pas
  encore à l'oreille.

  Chacun se règle par Accord (la hauteur du kick, de 30 à 120 Hz ; le corps
  de la caisse, la bande du clap, la hauteur du rim ; la coupure du charley,
  la bande du shaker, la cloche du ride), Déclin (20 à 800 ms, plus ou moins
  long selon le son), Timbre (ce que dit la liste de `batterie.h` : de
  combien la hauteur tombe, la part du bruit, le clic, la saturation, la
  traîne…) et Volume. Le premier son de chaque fût est celui d'avant : un
  projet qui n'en choisit pas sonne comme avant. Le Tek et le Zap sortent
  de la même fabrique, réglée sur quatre kicks de hardtek et de tribe
  mesurés (leur chute de hauteur par les passages par zéro du kick moyen de
  chaque morceau ; le reste par la carte de leurs bandes toutes les 10 ms) :
  un sinus dont la hauteur tombe, saturé avant son enveloppe par une
  tangente hyperbolique (le Timbre change sa couleur sans changer sa tenue,
  le Déclin sa durée sans changer sa couleur), plus un grain, une part du
  sinus écrêté net, qui met des harmoniques jusque dans le médium (sans
  lui, ces kicks sont trop propres : il leur manquait 10 à 15 dB entre
  500 Hz et 2 kHz pendant la tenue) ; l'attaque est en retrait, la fin
  s'arrête à −48 dB. Le Tek : sa hauteur part de 5,6 fois l'Accord
  au-dessus de lui et y tombe en 8,3 ms de constante de temps (230 Hz
  après 5,5 ms, 88 Hz après 20 ms, pour un Accord de 61 Hz), après un clac
  de 1 ms ; son Timbre va du sinus presque pur à la saturation (au tiers :
  l'harmonique 3 vers −15 dB), puis ajoute le grain, de plus en plus, en
  l'arrondissant ; le niveau part du quart et monte en 26 ms. Le Zap : sa
  hauteur tombe de plusieurs fois l'Accord en 22 ms ; son Timbre va d'un
  kick mesuré à l'autre, d'une chute ample (de sept fois l'Accord
  au-dessus), d'un sinus presque pur dont le grain s'éteint en 37 ms et
  dont le niveau monte lentement, à une chute plus courte (quatre fois) qui
  commence par un clac, saturée, au grain qui reste. Contre les kicks
  moyens des quatre morceaux, l'écart de leurs cartes (pondéré par le
  niveau) est de 1,3 dB, 3,7 dB (un kick tenu tout le temps, aux
  harmoniques irrégulières), 2,7 dB et 1,8 dB ; pour les deux premiers, il
  était de 2,3 et 4,6 dB avec la saturation cubique et sans grain. La caisse
  Tek et le charley Tek
  sont réglés de même sur la caisse et les charleys de ces morceaux : une
  caisse en bruit autour de 5,6 kHz (−5 dB à 4 kHz, −6 à 8 kHz) qui ne
  tombe que de 10 dB puis se coupe ; des charleys en bande, l'un large
  autour de 6 kHz, l'autre étroit vers 7 kHz, presque sans rien entre 1 et
  2 kHz. Un
  réglage changé
  recalcule le son : au plus long déclin, 53 ms pour un kick simple, 123
  pour le Tek, 147 pour le plus lourd de tous (le 909 ouvert) ; aux réglages
  de départ, 114 au plus (banc, dans melonDS) ; le flux du son continue pendant ce
  temps, l'écran attend. Le volume seul ne recalcule rien. Chaque fût a
  aussi son envoi vers l'écho du projet (Écho, 0 à 127 : 0 par défaut, le
  fût reste sec) : 0,3 % de plus par fût envoyé qui sonne. Le volume et
  l'envoi d'un fût se prennent à la frappe : changés pendant qu'il sonne,
  ils valent pour la suivante. En MIDI : canal 10, Kick C1, Caisse D1, Charley F#1 (les
  notes General MIDI) ; au clavier MIDI, C et C# frappent le kick, de D à F la
  caisse, de F# à B le charley.
- **Accords** : une progression de 16 accords au plus, chacun avec sa durée ;
  31 qualités (maj, m, 7, maj7, m7, m7b5, dim7, sus2, sus4, 9, add9, m11, 13,
  7#9, 7alt, maj7#11, 69…), renversements, voicings (serré, drop 2, ouvert, + basse), tonalité et mode
  (majeur, mineur, dorien…), boutons de degrés (I, ii, iii… avec ou sans
  septième) et **apprentissage** : joue un accord sur ton clavier MIDI, la DS le
  reconnaît et l'écrit.
- **Séquenceur** : 4 pistes de 1 à 64 pas, chacune sa longueur (16 dans un
  projet neuf), qui suivent la progression :
  - *Accords* joue l'accord en cours (avec égrenage) ;
  - *Basse* joue la fondamentale, la tierce, la quinte, la septième, l'octave
    ou la quinte grave de l'accord ;
  - *Arpège* parcourt l'accord (haut, bas, haut-bas, hasard, sur 1 à 3 octaves),
    et repart au début de chaque accord (un accord seul : à chaque tour) ;
  - *Mélodie* joue des notes libres, réglées dans la gamme ;
  - *Batterie* : kick, caisse claire et charley, une rangée de pas chacun
    (vélocité, chance, et une à trois frappes dans le pas, à parts égales :
    à deux, des triples croches, de quoi faire un roulement), sur une même
    longueur (1 à 64 pas).
  Les pas se montrent par pages de 16 (une mesure), quatre au plus ; une
  page ajoutée reprend le motif (voir « Les pages de pas »).
  Chaque pas a sa vélocité, sa durée et sa chance de jouer ; swing de 50 à
  75 %, au pour-cent près (le pas impair tombe à sa trame, entre deux
  impulsions de l'horloge s'il le faut).
- **Deux modes**, que la gâchette R échange : **Compo** écrit le morceau
  (Pas, Accords, Son, Réglages) ; **Live** le joue en set (Jouer, Scènes,
  Gestes, Mixage). Un set : jusqu'à huit scènes (ce qui joue, un cycle de
  mesures) qui tournent en boucle jusqu'à Suivante, et partent au premier
  temps d'une mesure ; des pads pour couper et rétablir, tenus pour le solo ;
  des gestes à tenir (Break, Roulement, Écho, le filtre en XY ; sur l'iPhone,
  le nuage au doigt, Gel et Bégaiement) ; une table de mixage ; à l'écran du haut, un tableau de bord (voir « Live »).
- **MIDI** : chaque piste sort sur son canal (1 à 4 par défaut) vers le Mac ;
  horloge interne (la DS envoie l'horloge et le départ) ou externe (la DS suit
  l'horloge, le départ et l'arrêt du Mac) ; le clavier MIDI joue la piste
  choisie ; quelques CC (74 coupure, 71 réso, 1 vibrato, 7 volume, 10 pano,
  73/75/72 attaque/déclin/relâche, 91 écho).
- **Ensemble** : plusieurs DS jouent ensemble, sans box (le sans-fil local
  des jeux à plusieurs) ou par la box (le Wi-Fi : un émulateur sur un
  téléphone peut alors suivre une vraie DS). Une DS mène : son tempo, ses
  départs et arrêts, sa progression d'accords et sa tonalité ; jusqu'à 15
  autres la suivent, à la trame près, chacune avec ses pas et ses sons (voir
  « Jouer à plusieurs DS »). Elle leur envoie aussi son projet, en entier :
  chacune l'ouvre, le garde sur sa carte ou l'ignore. Par la box, une DS (un
  téléphone) peut aussi être son **miroir** : elle rejoue tout ce que fait la
  DS, à la même heure, et montre son écran (voir « Le miroir »).
- **Sons du Lab** : les sons faits dans TakoTakt Lab, dans `takotakt/sons/`
  de la carte (un fichier `.son` chacun), sont la famille Carte de la vue des
  sons, triés par nom, 200 au plus. Un point creux : des réglages, qu'on
  choisit comme un préréglage. Ils sont recopiés dans la piste, donc dans le
  projet, qui n'a plus besoin du fichier ; tant qu'ils ne sont pas retouchés,
  la page Son et les pads de Live disent leur nom. Un point plein : un
  sample, qui se choisit pareil (voir « Les samples »). La carte est lue au
  démarrage ; l'iPhone, où l'app Fichiers peut en poser pendant qu'on joue,
  la relit chaque fois que la vue des sons s'ouvre (sur une carte SD, le son
  décrocherait à chaque fichier). Favoris, étiquettes, recherche, renommer :
  voir « Le sampler ». Un fichier coupé, abîmé ou d'une version à venir n'y est pas. Un miroir montre les
  sons de la carte du chef, pas les siens.
- **Projets** : jusqu'à 500 projets nommés sur la carte de la R4
  (`takotakt/projets/`, un fichier `.sds` chacun), triés par nom ; un clavier
  à l'écran pour les nommer. Le fichier porte le nom du projet en snake_case,
  sans accents : « Mon morceau » dans `mon_morceau.sds`, « L'été 2 » dans
  `l_ete_2.sds`, une copie du même nom dans `mon_morceau_2.sds` ; renommer
  le projet renomme son fichier. Les fichiers numérotés d'avant (`0001.sds`)
  prennent le nom de leur projet au démarrage. Les projets d'avant se rouvrent : leur swing
  devient 50, 58, 67 ou 75 %, leurs sons gardent leurs réglages (les nouveaux
  sont à zéro : Mix, sans unisson). Depuis la version 4, un projet a sa
  batterie ; ceux de la version 3 se rouvrent avec une batterie vide. La
  version 5 ajoute le son choisi de chaque fût et les fûts coupés : ceux de
  la version 4 se rouvrent avec les premiers sons, rien de coupé. La
  version 6 passe de 16 à 64 pas par piste et par fût : les projets d'avant
  se rouvrent avec leurs 16 pas et leur longueur, les pas d'après éteints.
  La version 7 ajoute le set de Live (les scènes, quand elles partent) et un
  volume et un écho pour toute la batterie : un projet d'avant se rouvre
  avec une scène, « Scène 1 », qui joue ce qu'il jouait, et sa batterie
  telle quelle. La version 8 ajoute le sample de chaque piste, par le nom de
  son fichier : un projet d'avant n'en a pas. La version 9 ajoute le sampler :
  le nuage de chaque piste, la place de chaque pas, le second sample, le sens
  de lecture, les samples et les groupes d'étouffement de la batterie, l'écho
  en grains ; un projet d'avant se rouvre avec tout cela éteint, et sonne
  pareil. La version 10 passe de 40 à 68 réglages par son (la troisième
  enveloppe, les tenues et les courbes, le tempo du LFO, le second LFO…) : un
  projet d'avant se rouvre avec le même son, sa saturation et son bruit
  convertis à leur nouvelle course. Une ROM d'avant ne l'ouvre pas. Les frappes d'un pas de batterie et les deux nouveaux sons
  du kick (Tek, Zap) n'ont pas demandé de nouvelle version : les frappes se gardent là où
  un pas de batterie gardait une durée, qui valait toujours 1 ; une ROM
  d'avant ouvre un tel projet avec une frappe par pas et le kick Dur. Les
  sons venus après eux non plus : une ROM d'avant joue à leur
  place le dernier son qu'elle connaît (le Zap au kick, le Tek ailleurs).
- **Les samples** : un son fait dans TakoTakt Lab (`labo/`) et trop poussé
  pour les réglages du synthé s'enregistre en sample, dans
  `takotakt/sons/` sur la carte (`aurora.son`). Une piste le joue à la place
  de ses deux oscillateurs ; son filtre, ses enveloppes, son LFO, son écho
  agissent dessus comme avant. Par grains, à l'envers, à la batterie : voir
  « Le sampler ».
  - Le projet ne garde que le nom du fichier, pas le son : pour jouer le
    même projet sur une autre console (l'iPhone, la 3DS, une DS de
    l'ensemble), y copier aussi le `.son`. Ouvrir un projet charge ses
    samples ; un projet reçu d'un chef aussi, et un miroir charge ceux du
    projet de son chef.
  - Un sample qui manque, qui ne se lit pas ou qui ne tient pas : la piste
    joue son patch, et l'écran le dit (« Basse : sample absent de la carte »,
    « trop lourd », « illisible », ou « 2 pistes sans leur sample »). Le
    projet garde le nom.
  - Ils se chargent dans la mémoire de la console : 2 048 K en tout pour un
    projet, un fichier que jouent deux pistes compté une fois. Les places se
    donnent dans l'ordre des pistes. 983 K se lisent en 0,7 s dans melonDS,
    sans décrochage du son ; l'écran attend pendant ce temps, et la carte
    d'une R4 peut être plus lente (pas mesuré). Sur la 3DS (dans son
    émulateur), ouvrir un fichier suffit à couper un son qui joue : charger à
    l'arrêt. Le garde-fou n'ôte pas de voix pour autant.
  - **Le choisir** : dans la famille Carte, le toucher le fait entendre, le
    toucher de nouveau (ou A) le donne ; ou y passer par
    ‹ › et L tenu + ‹ ›. Il se charge aussitôt, avec les réglages gardés dans
    son fichier, et sonne tant qu'on le tient ; un message dit son poids et ce
    qui reste au projet. Trop lourd pour ce qui reste (« Trop lourd :
    1 648 Ko, il en reste 1 393 Ko »), ou illisible : c'est dit, et la piste
    garde son son ; ‹ › passent ces fichiers-là. Choisir un préréglage ou un
    patch le retire, et rend sa place.
  - **Sa page Son** : l'onglet Osc devient Sample. La case Sample (A tenu +
    ← → : le sample d'avant ou d'après ; la toucher : la vue des sons), ses
    zones et la durée de sa boucle, qui se lisent sans se régler ; les
    demi-tons et le désaccord, qui le transposent en entier (la zone jouée et
    le sub avec) ; le départ, de sa tête ou droit dans la boucle ; la glisse et
    le jeu. Les autres onglets comme avant ; le mode, FM et la largeur (Plus)
    n'ont pas d'effet sur lui, et sont en gris ; la quatrième case d'un LFO y
    mène le pano. En haut, son onde (la zone du C3), un trait
    pointillé où commence la boucle, ses zones et leurs notes, son poids. Un
    sample garde son nom quand on change ses réglages : le retoucher dans la
    vue des sons lui rend ceux de son fichier.
- **Démo** (au premier démarrage, et Réglages › Projet › Démo) : un projet
  fait sur la console, repris tel quel. Si majeur, 124 BPM, swing de 51 %,
  quatre mesures en boucle : Bmaj7 (deux mesures), Bm7, D. Les accords :
  sept coups par mesure (pas 1, 3, 4, 6, 9, 12 et 15), une octave plus bas,
  par « Flûte » à mi-volume. La basse : la fondamentale à chaque croche (la
  tierce au premier pas) et quatre notes fantômes, par « Reese » en
  triangles, mono, le filtre presque fermé et résonant. L'arpège : seize
  doubles croches qui montent sur deux octaves, par « Chœur » sans écho,
  plus sombre. La mélodie : une note par mesure, prise dans l'accord qui
  sonne (A#5 deux fois, A5, F#5 : un essai le vérifie), par « Caisse »
  (triangles et bruit) à l'attaque lente, avec beaucoup d'écho. La batterie,
  sur quatre mesures : kick à chaque temps, caisse claire sur les 2 et 4,
  charley entre les temps et un petit avant le dernier, trois fois sur
  quatre ; des relances à la 2e et à la 4e mesure ; le kick au plus fort.
  L'écho dure une noire et demie. Son set, en cycles de deux ou quatre
  tours : Intro (les accords et l'arpège, 8 mesures), Couplet (sans la
  mélodie ni la caisse, 16), Refrain (tout, 16), Pont (les accords et la
  mélodie, 8), Refrain, Fin (les accords seuls, 8).
- **Sur l'iPhone** (prototype) : la même app, sans émulateur, le code de la
  DS compilé pour l'iPhone (`ios/`). La démo, toute l'interface, la session
  avec le Mac et l'ensemble par la box, le miroir compris ; la mise à jour
  depuis GitHub, sans câble. Voir « Sur l'iPhone, sans émulateur ».
- **Sur le premier iPad mini** (iOS 9, prototype) : la même app encore, pour
  un iPad de 2012 (`ipad/`), avec ses deux jeux (TakoTakt DS et le Lab) et la
  copie dans iCloud Drive. Ses pixels agrandis d'un nombre entier, couché ou
  debout. Voir « Sur l'iPad mini (iOS 9) ».
- **Sur la 3DS** (prototype) : la même app, native elle aussi (`3ds/`), pour
  toutes les 3DS et 2DS avec le Homebrew Launcher. Voir « Sur la 3DS ».

## La nouvelle interface de la DS

La ROM de la DS a une seconde interface : la même, page par page et geste par geste,
dessinée au trait fin avec la pieuvre, et en anglais. Elle est dans `pieuvre/`
(`make -C pieuvre` : `pieuvre/takotakt.nds`) et compile tout le reste d'ici. Son mode
d'emploi, ses mots et comment la mettre sur la carte sans perdre l'ancienne :
[`pieuvre/LISEZMOI.md`](pieuvre/LISEZMOI.md). L'iPhone, l'iPad et la 3DS gardent celle
que décrit ce document.

## Compiler et essayer

Il faut BlocksDS (par l'installateur Wonderful : `/opt/wonderful`, BlocksDS dans
`/opt/wonderful/thirdparty/blocksds/core`) et melonDS pour essayer. Dans un
terminal où `~/.zprofile` est chargé :

```bash
cd ~/Documents/DEV/Projects/TakoTakt-DS
```

```bash
make
```

```bash
open -a melonDS takotakt.nds
```

Pour enregistrer des projets, melonDS doit avoir une carte : Config › Emu
settings › DLDI, cocher « Enable DLDI (for homebrew) », donner une image (SD
card image, créée si elle n'existe pas ; 256 Mo suffisent) et, pour voir les
projets depuis le Mac, « Sync SD to folder » avec un dossier (`takotakt/` y
paraît quand la ROM s'arrête). Sans carte, la ROM le dit : « Pas de carte ».
Le réglage vaut pour toutes les fenêtres et n'est modifiable qu'avec une
seule ouverte ; il relance la ROM.

Les essais tournent sur le Mac, sans la DS :

```bash
make -C essais
```

- `essais/essais` : le cœur (synthé, accords, séquenceur, horloge externe, MIDI
  réseau), puis sa robustesse (modifications au hasard pendant la lecture sans
  note MIDI tenue, horloge du Mac irrégulière et groupée, hésitations du
  Wi-Fi, tempo sur une minute, l'avance du séquenceur, l'égrenage des
  accords, 200 patchs au hasard,
  20 000 paquets RTP-MIDI abîmés, fichiers de projet abîmés et version 1, les
  morceaux transcrits de `morceaux/` relus tels quels, tous les accords, les
  notes montrées en haut contre celles qui jouent : accords
  de deux mesures, changeant au milieu d'une mesure, accord seul ; la
  batterie ; l'ensemble : un membre qui suit un chef, le protocole entre les
  DS, deux horloges qui dérivent ; le miroir : un chef et un miroir de
  paquet en paquet, des paquets perdus, un miroir dans un émulateur, 20 000
  paquets abîmés ; le processeur léger, normal). Écrit `essais/demo.wav` (16 s du morceau de démonstration) et
  `essais/batterie.wav` (chaque fût seul, puis deux mesures de la démo).
  `essais/fabrique` essaie les cent cinquante et un sons de la fabrique : aux
  réglages extrêmes, chacun sonne, culmine et s'éteint ; ses trois réglages se
  mesurent ; aucun ne ressemble à un autre. `./fabrique voir` écrit leurs
  mesures, `./fabrique ecouter` chacun en WAV (`essais/fabrique-sons/`). `essais/reserve`
  garde les sons écrits mais pas pris, hors de la ROM, essayés de même.
  `cd essais && ./essais tekno` n'essaie rien : il écrit quatre projets de
  tekno (`essais/tekno-1.sds` à `tekno-4.sds`, à copier dans
  `takotakt/projets/` de la carte pour les ouvrir sur la console) et huit
  mesures de chacun (`essais/tekno-1.wav` à `tekno-4.wav`). Chacun recopie
  quatre mesures précises d'un morceau de hardtek, sans rien y inventer :
  chaque son et sa place viennent d'un relevé de ces quatre mesures (le
  niveau de 27 bandes d'un tiers d'octave, de 40 Hz à 16 kHz, par huitième
  de double croche, sans moyenne ; les raies du spectre aux instants où un
  son joue seul, pour sa hauteur et ses harmoniques ; le kick moyen du
  morceau), comparé au même relevé du rendu. Les morceaux ne sont pas au
  diapason : chaque son accordé l'est au centième (l'oscillateur 2 seul,
  désaccordé).
  1. 163 BPM, mesures 49 à 52 du premier morceau : un kick Tek long (57 Hz)
     qui fait aussi la basse, tenu jusqu'au suivant ou coupé net après deux
     doubles croches (une frappe de vélocité 1 le coupe) ; trois kicks en
     3 + 3 + 2 à la fin de la 2e mesure ; son harmonique 4 (228 Hz), forte
     sur ce kick-là, jouée par la basse avec chaque kick ; une caisse en
     bruit de médium sur les temps 2 et 4 et à chaque contretemps, sous le
     charley ; un bruit grave bref à contretemps ; un bip carré en Mi
     (334 Hz) à cheval sur le début de la phrase.
  2. 177 BPM, mesures 49 à 52 du deuxième : un kick Tek (62 Hz), avec trois
     kicks de plus à contretemps et deux roulements (×2 puis ×3) ; à
     contretemps, une basse en sinus à peine saturé (63 Hz), aussi forte
     que le kick, et une scie à l'octave, 19 dB dessous, claire ou sombre
     selon le coup ; la caisse Tek un temps sur deux, sur le kick ; le
     charley Tek large à contretemps ; dans les mesures paires, un carré en
     Mi (167 Hz) dans un passe-bande qui monte ; un bruit bref de médium
     dans les mesures impaires.
  3. 165 BPM, mesures 49 à 52 du troisième : un kick Zap pur (50 Hz) ; à
     contretemps, une basse carrée en Fa (43 Hz) dans un passe-bas ; dans la
     1re mesure, un son tenu à l'octave ; une caisse en bruit de médium sur
     les temps 2 et 4, plus forte sur certains premiers temps ; le charley
     Tek vers 5,9 kHz ; un bip carré modulé et un roulement de kick à la fin
     de la 4e mesure.
  4. 175 BPM, mesures 57 à 60 du quatrième : un kick Zap saturé, court
     (45 Hz), et un de plus dans les mesures paires ; à contretemps, une
     basse carrée en Mi (42 Hz) dans un passe-haut très résonant sur son
     harmonique 3 (127 Hz, le son le plus fort du morceau), sa fondamentale
     en sinus dessous ; un clap sur les temps 2 et 4 et à la fin de chaque
     mesure ; le charley Tek étroit (6,5 kHz) à contretemps, et tout bas sur
     chaque kick (son souffle) ; un second charley plus grave (5,4 kHz, un
     bruit filtré que joue l'arpège).

  Sur ces quatre mesures, l'écart moyen entre le relevé du morceau et celui
  du rendu, pondéré par le niveau, est de 2,5 dB pour le 1 (1,4 dans le
  grave), 1,4 dB pour le 2 (1,0), 3,0 dB pour le 3 (2,1) et 2,2 dB pour le 4
  (1,7). Ce qui s'en écarte encore : la boucle n'a que quatre mesures quand
  les morceaux tournent sur huit (leur relance des mesures 7 et 8, leurs
  variations n'y sont pas) ; le 1 n'a que le Mi de son bip (le morceau
  l'alterne avec un Ré) et pas le petit son de fin de phrase ; le médium du
  3 (les coups de caisse, plus sombres dans le morceau que le clap de la
  DS) ; l'aigu au-dessus de 14 kHz, que la sortie de la DS (32,7 kHz) n'a
  pas ; et tout ce qui ne se mesure pas ainsi : l'écoute reste à faire.
  `cd essais && ./essais prereglages` n'essaie rien : il écrit
  `essais/prereglages/` (`01_pad_chaud.wav` à `65_oiseau.wav`, 4 s chacun,
  35 Mo en tout), chaque préréglage sur la même phrase (un arpège montant,
  puis l'accord tenu et sa relâche), en C3, en C1 pour les basses, avec de
  l'écho : pour les écouter sans la DS.

- `essais/carte` : `stockage.c` tel qu'il tourne sur la DS, sur un dossier du
  Mac (`essais/carte-essai/`, effacé à la fin) : les fichiers nommés d'après
  leur projet, une copie du même nom, un projet renommé, un fichier venu du
  Mac avec son nom à lui, un nom qui sortirait du dossier ; les sons du Lab
  (un patch et ses réglages, un sample et son poids, ceux coupés, abîmés ou
  d'une version à venir, qui n'y sont pas) ; la reprise des
  fichiers numérotés, des 8 emplacements et des réglages d'avant (le projet
  en cours suit).
- `essais/samples_projet` : les samples d'un projet (`samples.c` et
  `stockage.c` tels qu'ils tournent sur la DS, sur le dossier
  `essais/samples-essai/`). Un projet à deux samples, chargé de la carte, joue
  la démo au bit près comme si on les donnait soi-même au synthé ; un fichier
  absent, coupé, faussé, d'une autre version, sans sample ou trop lourd laisse
  jouer le patch au bit près ; la mémoire comptée, partagée, rendue, refusée
  en route ; la piste qui attend se tait en 20 ms, sans claquer ; puis 400
  projets au hasard pendant que ça joue.
- `essais/colis` : l'envoi d'un morceau à TakoTakt Atelier, contre un Atelier
  écrit là, sur un chemin qui perd, double et mélange les paquets (jusqu'à trois
  sur dix) : tout arrive au bit près ; personne, un Atelier qui se tait, un
  envoi arrêté, un refus ; 200 000 paquets au hasard. `./colis ds <port>
  <x.sds> <dossier des sons> [pertes]` est une fausse DS, en vrai UDP, pour les
  essais de l'app Mac.
- `essais/recevoir` : dans l'autre sens, un morceau et deux sons du Lab de
  l'Atelier à la carte (`vers_atelier.c` et `stockage.c` tels qu'ils tournent sur
  la DS), jusqu'à trois paquets perdus sur dix. La carte coupée, pleine ou retirée
  à chacun de ses accès, l'un après l'autre : elle est ensuite comme avant, ou
  porte le morceau entier, jamais entre les deux ; un nom pris, le même son, un
  autre du même nom, deux sons qui voudraient le même ; l'arrêt, l'Atelier qui se tait, personne ; des fichiers
  faussés, un projet à venir, des paquets au hasard. `./recevoir ds <port>
  <carte> [pertes] [arrêt] [nom]` est une vraie DS qui attend, pour les essais de
  l'app Mac.
- `essais/reglages` et `essais/reglages_32` : les réglages du son de la version 10,
  mesurés sur le son du synthé (aux voix de la DS, puis à celles de l'iPhone) :
  aucun cran de la saturation ni du bruit ne saute ; un son d'avant garde sa
  saturation à 0,16 dB près et son bruit à 0,7 ; la tenue, à 4 ms, et la courbe de chaque
  enveloppe ; chaque forme de LFO, les treize divisions du tempo qui ne dérivent pas
  de plus de 3 millièmes de tour, le départ à la note, le fondu ; 24 dB par
  octave, la même pointe de résonance, le creux ; les subs, les saturations, le
  lo-fi, la claque, la dérive, le départ calé ; chaque texte dans sa case ;
- `essais/fichier_son`, `essais/sample`, `essais/sample_32` et `essais/pile` :
  le fichier `.son`, le lecteur de sample du synthé (aux voix de la DS, puis à
  32) et l'unisson étendu de TakoTakt Lab. `essais/sample` lit aussi à
  l'envers et en table d'ondes.
- `essais/grain` : le moteur de grains, seul puis dans le synthé, au spectre et
  à l'échantillon (un sinus gelé reste un sinus, un nuage à la vitesse du son
  le redonne, rien ne se lit hors du sample), et l'écho en grains (des zéros :
  l'écho d'avant, à l'échantillon ; chaque intervalle à sa place).
  `./grain voir` dit ses mesures, `make cout_grain` ce que coûtent 16 à 200
  grains sur ce Mac.
- `essais/wav` : le WAV écrit et relu par blocs, abîmé, coupé, sous toutes les
  formes qu'on peut importer.
- `essais/interface_32` et `essais/liste_32` : l'essai d'interface et sa liste,
  compilés comme l'app iPhone, pour ce qui ne vit que là (l'onglet Grain, le
  nuage au doigt, les rendus). Ils passent les essais du sampler, les cibles et
  les gestes au hasard ; leurs captures commencent par « 32- ». Après
  `interface`, dont ils relisent les écrans du miroir.
- `essais/interface` : l'interface entière sur une fausse DS (`essais/hote/`),
  par des parcours écrits puis des milliers de gestes au hasard (stylet,
  touches, MIDI reçu, lecture). Après chaque image, l'écran dessiné par
  morceaux doit être celui d'un dessin complet, et la mémoire vidéo celle du
  dessin ; le projet reste dans ses bornes. Chaque page de Compo (ses
  panneaux, Réseaux, le clavier) ne doit avoir aucune cible sous 24 × 22
  pixels. La ligne de l'app de l'iPhone (Réglages › Écran) : chacun de ses
  états dessiné, Chercher et Installer demandés une fois, jamais pendant une
  recherche ou une installation ; la DS ne l'a pas. Sur la page Son, › fait le tour des 159 préréglages : chacun
  nommé, joué au synthé tel quel, et le tour revient au départ ; L tenu + ‹ ›
  va du premier son d'une famille à celui de la suivante (ou de celle
  d'avant). La vue des sons s'ouvre à la page du son de la piste, montre
  huit sons par page (vingt pages de préréglages), ‹ › en tournent les pages ; un
  son touché est celui de la piste et sonne tant qu'on le tient ; une autre
  piste montre la page de son son ; la croix y mène du nom, A donne le son
  choisi ; le nom, B ou une autre page la referment. La famille Carte : un
  patch du Lab choisi au stylet et à A, joué au synthé tel quel, nommé sur la
  page Son et en Live, encore après un volume changé, plus après un filtre
  retouché ; ‹ › et L tenu + ‹ › qui y passent, samples compris, sans tourner
  en rond sur un préréglage enregistré tel quel ; un sample choisi (lu tout de
  suite, joué avec les réglages de son fichier), un trop lourd et un abîmé
  refusés sans rien changer, un fichier sur deux pistes compté une fois ; sa
  page (les demi-tons, le départ, la case Sample, ce qui ne se règle pas), son
  fichier absent, puis le sample retiré par un préréglage ; la carte relue à l'ouverture sur l'iPhone, pas sur la
  DS ; deux pages, un nom long, aucun son, pas de carte ; le
  miroir, dont la carte a d'autres sons, montre ceux du chef, l'onde et les
  zones de son sample comprises. Les écrans
  des parcours sont dans `essais/captures/`, ceux d'un échec dans
  `ECHEC-…png`. Plus long, avec une
  autre suite au hasard :

```bash
cd essais && ./interface 8000 7
```

- `pieuvre/essais/interface_fin` : l'essai d'interface entier sur l'interface de
  l'app iPhone, tracée à sa définition (voir « Sur l'iPhone, sans émulateur »).
  À chaque écran redessiné d'un coup, l'image fine doit être celle qu'on
  avait par morceaux, et rien ne doit y manquer ni y être de trop contre
  celle de la DS (`FIN_LARGEUR=1179 FIN_CAPTURES=futs` : ses captures, à la
  définition d'un iPhone 14 Pro).
- `essais/liste` : l'essai d'interface entier, compilé avec la liste de
  dessin de l'app iPhone (`ios/TakoTaktDS/liste.c`, celle du Lab depuis que
  TakoTakt DS y a sa nouvelle interface) à la place de `dessin.c`. À chaque image, la liste gardée de
  chaque écran (zone par zone, comme l'interface redessine) est rejouée en
  pixels sur une image vide : elle doit redonner l'écran, et ce qui en est
  publié pour la coque doit suffire à le refaire. Son bilan s'écrit après
  celui de l'essai d'interface (« 0 écarts »).
- `essais/ipad` : l'app de l'iPad mini (`ipad/`, voir « Sur l'iPad mini »)
  sans sa coque : la disposition et les doigts (`ipad/source/disposition.c`).
  Les deux planches, couchée et debout : les écrans agrandis d'un nombre
  entier de fois, l'un sur l'autre, dans l'écran de l'iPad ; les douze
  touches d'au moins 40 points, sans chevauchement, chacune sous son dessin
  et jamais loin de lui ; aucun point d'un écran ne tient une touche. Puis
  les doigts : tenir L en touchant l'écran, un seul stylet (il le reste sorti
  de l'écran), le pouce qui glisse d'un bras de la croix à l'autre, l'iPad
  qui tourne sous les doigts ; l'écran du haut glissé d'un jeu à l'autre (où
  sont les écrans, où ils se posent : assez loin, ou d'un geste vif) ; le
  pincement du Lab (son milieu, son écart, son plancher, sa fin) ; enfin
  800 000 gestes au hasard contre un modèle écrit à part (`./ipad <graine>`).
- `essais/trois_ds` : la version 3DS (`3ds/source/`, voir « Sur la 3DS ») sans
  libctru, sur un matériel d'essai au temps simulé. L'image agrandie (un aplat
  reste un aplat, les coins à leur place, les rangs refaits seuls valent
  l'image entière), puis la console entière : START lance la démo, aucun
  décrochage, l'heure des trames juste à 1,1 ms près, y compris après le menu
  HOME et après un trou de 80 ms ; la même chose sans DSP.
- `essais/iphone` : l'app de l'iPhone (`ios/TakoTaktDS/`, voir « Sur
  l'iPhone, sans émulateur ») sans sa coque Swift. Les touches et le stylet
  tels que la coque les donne (un appui plus court qu'une image compte, le
  stylet reste dans l'écran, une touche tenue se répète comme avec libnds).
  Puis l'ensemble par la box en vrai UDP sur le Mac : trois consoles dans
  trois processus, un chef, un miroir et un membre, au processeur normal
  (au maximum, compilées pour l'essai, elles chargeraient trop le Mac). Ceux qui suivent ont une
  sortie lente, comme sur un vrai iPhone : le miroir un casque Bluetooth
  (250 ms), le membre l'écran verrouillé. Le chef voit ses deux membres, dont
  un miroir ; il lance la démo, les deux autres jouent avec lui, sans
  décrocher, et au moins 80 % de ses notes (le miroir en jetait toutes,
  arrivées trop tard, avant qu'il compte comme une DS) ; le miroir montre
  l'écran du chef (sa barre d'onglets est la même). Les trois écrans vont
  dans `essais/captures/iphone-*.png`.
  Puis la mise à jour de l'app (`maj.c`), la coque faite par l'essai :
  chaque demande, chaque réponse, et celles qui arrivent à contretemps.
  Puis le processeur au maximum (compilé comme l'app, `-DNB_VOIX_MAX=32`) :
  32 voix, et une FM aiguë au processeur normal puis au maximum, dont le
  spectre de la sortie doit montrer 20 dB de repliement en moins, les
  harmoniques au même niveau.
  Enfin la console entière dans son fil, le son tiré comme par l'iPhone (349
  trames toutes les 10,7 ms) : la démo muette à l'arrêt, qui joue après
  START, sans décrochage, rendue au rythme où on la tire, les écrans publiés,
  à la définition de l'iPhone aussi (rien avant qu'elle soit dite, tout à la
  première lecture ; en lecture, ce qui a changé) ;
  la session avec un faux Mac (ses deux OK, une synchro, des paquets MIDI) ;
  puis l'écran verrouillé (l'avance demandée, puis des appels de 2 793
  trames) sans décrochage, et l'avance qui redescend une fois revenu ;
  Réglages › Écran touché au stylet : Chercher, puis Installer, demandés à
  la coque ; Réglages › Lecture, la console à 32 voix pendant la démo
  (`essais/captures/iphone-lecture-maximum.png`). Les cartes sont dans `essais/iphone-essai/`, effacé à la fin.
- `essais/deux_jeux` : les deux jeux de l'app iPhone dans un même programme,
  comme dans l'app (le Lab compilé à part, symboles cachés, fondu en un seul
  objet : la règle refuse qu'il en dépasse autre chose que `lab_…`). On passe
  de l'un à l'autre : la lecture de TakoTakt DS s'arrête, sa console ne
  calcule plus rien, le Lab joue (Y) ; au retour chacun est tel qu'on l'a
  laissé, sans décrochage, six allers et retours d'affilée compris. **Le son
  partagé, de bout en bout** : le Lab enregistre un patch, un sample rendu et
  une prise au micro de l'app (l'essai lui donne une voix) ; revenue dans
  TakoTakt DS, la vue des sons restée ouverte les montre dans la famille
  Carte, et chacun, touché, est donné à la piste et s'entend (le patch égal à
  celui du Lab, les samples à l'octet près en poids et en zones). Un sample
  refait sous le même nom est celui de la piste au retour ; le micro ouvert
  se ferme quand le Lab sort de scène et se rouvre ; la liste de dessin de
  chaque jeu, rejouée en pixels, redonne son écran. La carte est
  `essais/deux-jeux-essai/`, effacée à la fin ; les écrans du Lab vont dans
  `essais/captures/deux-jeux-lab.png`.
- `./iphone sample` (dans `essais/`, et dans `essais/iphone`) : le lecteur fin
  des samples, mesuré au spectre contre celui de la DS (voir « Les samples à
  la puissance de l'iPhone »).
- `labo/essais/puissance` : le Lab sur une machine forte (`labo_puissance`,
  ce que fait l'app iPhone) : 32 voix en direct tout PUSH allumé, le calcul
  fin, un sample de 12 568 K que la DS refuserait, deux rendus fins identiques
  et au niveau de celui de la DS ; `labo_init` remet la DS.

Des ROM de mesure, à ouvrir dans melonDS **au premier plan** (macOS ralentit
l'émulateur caché derrière d'autres fenêtres) : `make BANC=1` fait
`takotakt-banc.nds`, qui affiche ce que coûte une voix de chaque sorte et la
batterie ; `make MESURE=1` fait `takotakt-mesure1.nds`, la démo en un seul
instrument (« Super scie ») lancée au démarrage, page Réglages ouverte ;
`make MESURE=2` fait `takotakt-mesure2.nds`, la démo telle quelle ;
`make MESURE=3` fait `takotakt-mesure3.nds`, la démo sans son ici, comme
quand un miroir la joue (« Le miroir », « Son ici ») ; `make MESURE=4` fait
`takotakt-mesure4.nds`, le projet en cours d'une carte, ses samples compris
(`CARTE=<dossier> outils/mesurer.sh takotakt-mesure4.nds`) ; `make MESURE=5`
fait `takotakt-mesure5.nds`, le même envoyé à TakoTakt Atelier par le Wi-Fi de
melonDS (`node mac/app/outils/recevoir.ts <dossier>` la lance et compare ce qui
arrive à la carte, octet par octet) ; `make MESURE=6` fait `takotakt-mesure6.nds`,
qui attend un morceau de l'Atelier (`node mac/app/outils/envoyer.ts <x.sds>
[pertes] [couper]` : l'app le lui envoie, des paquets perdus en route, la DS
éteinte au milieu si l'on veut, puis sa carte relue). Ces deux-là parlent au port
5019 : l'Atelier de tous les jours tient peut-être 5009. `cd essais &&
./deux_jeux garder` laisse une telle carte, faite par l'app de l'iPhone, dans
`essais/deux-jeux-essai/Documents`. Chaque ROM
a son dossier `build/` : passer de l'une à l'autre recompile ce qu'il faut.

Ces ROM écrivent aussi leurs chiffres au journal de l'émulateur. Pour les
lire sans toucher à l'écran, en une dizaine de secondes chacune :

```bash
outils/mesurer.sh takotakt-banc.nds
```

```bash
outils/mesurer.sh takotakt-mesure2.nds
```

`outils/mesurer.sh` lance un melonDS à part (sans son, ses réglages et sa
carte dans `build/melonds/` : les tiens ne bougent pas), plus vite que la DS,
et le ferme. Les chiffres sont en temps de la DS : la vitesse du Mac n'y
change rien. La démo est moyennée sur vingt secondes, et dit aussi la mémoire
qui reste.

Et une épreuve : les deux ROM qui se lancent l'une l'autre toutes seules (« Passer
d'un jeu à l'autre »), huit démarrages d'affilée. Chacune dit ce qu'elle a
retrouvé : le tempo de TakoTakt DS doit monter d'un à chaque retour, le Lab garder
son kit de six prises.

```bash
outils/sauts.sh
```

### Deux pièges de BlocksDS sur macOS

- Le `make` de macOS (3.81) compile les fichiers `.arm.c` en Thumb au lieu
  d'ARM : la boucle du son serait bien plus lente. Le `Makefile` le corrige
  (dernières lignes).
- Le `find` de macOS ne fait pas ce qu'attend la recherche des sons de
  BlocksDS : sans importance ici, le projet n'a pas de dossier `audio/`.

## Mettre sur la R4

Carte microSD branchée sur le Mac :

```bash
cp -X takotakt.nds "/Volumes/NO NAME/Games/" && dot_clean -m "/Volumes/NO NAME" && diskutil eject "/Volumes/NO NAME"
```

L'ancienne `synthe-ds.nds` peut être effacée de la carte. Au premier
lancement, le dossier `synthe-ds/` de la carte devient `takotakt/` : les projets
et les réglages suivent. Les projets numérotés (`0001.sds`) prennent alors le
nom de leur projet (`mon_morceau.sds`), et le projet en cours le reste.

La ROM à la nouvelle interface se pose avec `pieuvre/outils/carte.sh`, qui sauve la
carte d'abord et garde l'ancienne à côté (`pieuvre/LISEZMOI.md`, « Sur la carte »).

Mettre aussi le Lab de la même version à côté (« Mettre le Lab sur la R4 ») :
les deux se lancent l'un l'autre.

### Passer d'un jeu à l'autre

Sur la DS, TakoTakt DS et TakoTakt Lab sont deux ROM. On passe de l'une à l'autre
sans revenir au menu de la carte :

- **de TakoTakt DS au Lab** : Réglages › Écran, en bas, « TakoTakt Lab », *Ouvrir*.
  En lecture, dans un ensemble ou pendant un envoi à l'Atelier, il demande
  d'appuyer encore : la musique et l'envoi s'arrêtent, l'ensemble et la session
  du Mac se quittent ;
- **du Lab à TakoTakt DS** : SELECT (la carte du son), puis *TAKOTAKT DS*, en haut à
  droite (à la croix : ↑ jusqu'en haut, A). Un son qui a des changements se
  demande d'abord, comme partout dans le Lab (*SAVE FIRST*, *DROP*, B : rester).

Au retour, TakoTakt DS retrouve **son projet tel qu'on l'a laissé, enregistré ou
non** (gardé dans `takotakt/reprise.sds`, une fois ; il faut encore l'enregistrer
pour le garder), sur sa première page ; le Lab rouvre le son de la carte, ou le son
d'usine, qu'on y avait (`takotakt/reprise.lab`). Un son fait dans le Lab est tout de
suite dans la famille *Carte*. La DS éteinte entre les deux, c'est pareil : la
reprise attend le prochain lancement de ce jeu.

Les deux ROM gardent leur nom, `takotakt.nds` et `takotakt-lab.nds`, dans le même
dossier, à la racine de la carte ou dans un dossier de la racine (`Games/`). Une
ROM absente ou abîmée se dit, et rien n'est quitté. Une version d'avant celle-ci
s'ouvre, mais ne sait pas revenir. Sur l'iPhone, on glisse l'écran du haut (voir
« Deux jeux ») ; la 3DS n'a pas le Lab.

Comment (`source/ds/autre_jeu.c`) : la ROM qui tourne lit l'autre en entier en
mémoire, lui donne le pilote de la carte (DLDI) que le menu lui avait donné, garde
de quoi revenir, fait redémarrer l'ARM7 et lui cède la console, comme si on l'avait
lancée du menu. Il lui faut 0,8 Mo : TakoTakt DS rend ses samples, le Lab son rendu,
puis ses prises si elles prennent trop de place (elles sont sur la carte, ou
laissées tomber). `outils/sauts.sh` l'essaie dans melonDS (« Compiler et essayer »).

### Publier les deux ROM

`outils/publier_roms.sh` recompile `takotakt.nds` (la nouvelle interface,
`pieuvre/`) et `takotakt-lab.nds` de zéro et les publie ensemble dans la release `roms-N` du dépôt GitHub (N : le
nombre de commits de HEAD, comme l'app iPhone et la version 3DS ; HEAD propre
et poussé). `--essai` les prépare dans `build/publier-roms/` sans rien
publier. Publier est public : seulement à la demande.

## Dans Delta (iPhone)

Delta n'a pas de réglage pour la carte SD d'un homebrew : sans elle, la ROM
dit « Pas de carte » et rien ne s'enregistre (Delta ne garde pas non plus de
sauvegarde `.sav` pour un homebrew). Mais le melonDS de Delta lit un fichier
caché, `Cores/melonDS/melonDS.ini` dans les documents de Delta : il y
allume la carte, l'image `dldi.bin` à côté. Delta ne sait pas créer l'image :
on la fait sur le Mac.

```bash
sh outils/carte_delta.sh
```

Il écrit `build/delta/melonDS.ini` et `build/delta/dldi.bin` (une carte FAT
de 64 Mo, vide ; il refuse d'écraser une image déjà faite). Puis :

1. Copier les deux fichiers dans le dossier de Delta, `Cores/melonDS/` (à
   côté des BIOS, s'il y en a ; le créer s'il n'existe pas). Sur l'iPhone :
   app Fichiers, Sur mon iPhone › Delta, si Delta y paraît (les fichiers
   envoyés par AirDrop s'y déplacent). Sinon depuis le Mac : iPhone branché,
   Finder › l'iPhone › Fichiers › Delta.
2. Quitter Delta tout à fait (le balayer vers le haut dans le sélecteur
   d'apps) : il ne lit `melonDS.ini` qu'une fois, au premier jeu DS lancé.
3. Rouvrir Delta, lancer TakoTakt : Réglages › Projet doit dire « 0 projet
   sur la carte ».

Les projets restent dans `dldi.bin`. Pour les lire sur le Mac, recopier
l'image et l'ouvrir :

```bash
hdiutil attach -imagekey diskimage-class=CRawDiskImage dldi.bin
```

(le volume TAKOTAKT, avec `takotakt/projets/`). Lu dans le code de Delta
(son cœur melonDS 0.9.5 : `Config::Load`, `CartHomebrew`) et essayé dans
melonDS sur le Mac avec la même image sans synchro (un projet s'y écrit) ;
pas encore essayé sur l'iPhone.

**Le son dans Delta** (lu dans son code, pas vérifié à l'oreille). Son
melonDS n'a pas de JIT : l'iPhone imite le processeur de la DS instruction
par instruction. Delta fait tourner la DS à 60 images par seconde (la vraie :
59,83), mais joue ses trames à 32 768 par seconde : il en reçoit 56 de trop
chaque seconde, son tampon gonfle (le retard grandit de 1,7 ms par seconde)
et, plein, il le vide d'un coup : environ ¼ s de musique jeté toutes les deux
minutes. Aucun réglage de Delta n'y change rien. L'app de la section
suivante n'a pas ce défaut.

## Sur l'iPhone, sans émulateur (prototype)

Le dossier `ios/` est une app iPhone qui fait tourner le code de la DS
lui-même, sans l'émuler : le même synthé, le même séquenceur, et depuis le
29 décembre 2026 la même interface que la nouvelle ROM, au trait, avec la
pieuvre, en anglais (`source/coeur/`, `source/ds/`, `pieuvre/source/`). Ses mots
et ses signes : [`pieuvre/LISEZMOI.md`](pieuvre/LISEZMOI.md) ; là où ce chapitre dit Réglages › Écran
ou Chercher, l'écran dit SETUP › SCREEN et SEARCH.
Seule la couche du matériel (`plateforme.h`) est refaite, dans
`ios/TakoTaktDS/`. Le son est celui de la DS, calculé pareil ; c'est la sortie
de l'iPhone qui demande les trames, au rythme où elle les joue : rien ne
dérive, rien ne se jette, et le retard entre le calcul et le haut-parleur
reste court : 31 ms d'avance comme la DS, plus la sortie.

Le prototype : la démo, l'interface entière au doigt, les projets gardés dans
l'app, la session avec le Mac et l'ensemble par la box (mener, rejoindre,
miroir). Pas l'ensemble sans box : le sans-fil local des jeux de la DS
n'existe pas sur l'iPhone (« Par la box seulement »).

**Deux jeux : TakoTakt DS et TakoTakt Lab.** L'app contient aussi l'éditeur
de sons (voir « TakoTakt Lab »), côte à côte avec TakoTakt DS, comme deux
pages. **On passe de l'un à l'autre en glissant l'écran du haut** vers la
gauche (le Lab) ou vers la droite (TakoTakt DS) : les deux écrans suivent le
doigt, et lâchés au-delà du quart de la largeur, ou lancés d'un geste vif, ils
laissent la place à l'autre jeu. L'écran du haut ne sert à rien d'autre sous
le doigt, et les touches ne bougent pas. Un seul jeu tourne à la fois : celui
qu'on quitte attend tel qu'on l'a laissé (le projet, la page et les réglages
de TakoTakt DS ; le son en cours du Lab, sa page, sa phrase), et l'app
rouvre au lancement le jeu où on l'a quittée. En quittant TakoTakt DS, sa
lecture s'arrête et les notes tenues se lâchent (le Mac ne garde aucune note
sans fin) ; il faut la relancer au retour. Un chef d'ensemble qui passe au
Lab ne mène plus pendant ce temps.

**Les sons passent tout de suite de l'un à l'autre** : les deux jeux ont la
même carte (les documents de l'app, `takotakt/sons/`). Un son enregistré dans
le Lab (EXPORT › SAVE) est dans la famille *Carte* de la vue des sons de
TakoTakt DS dès qu'on y revient, sans rien relancer, la vue déjà ouverte
comprise ; un sample refait dans le Lab sous le même nom est celui que joue
la piste au retour (un patch, lui, est copié dans le projet : le redonner à
la piste). **Le micro** du Lab (SOUND › NEW › RECORD) est celui de l'iPhone :
iOS demande l'autorisation la première fois ; refusée, la page dit « The
microphone does not answer » (à redonner dans Réglages › TakoTakt DS). Il
n'est ouvert que dans cette page, et se ferme quand on passe à TakoTakt DS.
GAIN y règle les nombres : Low la moitié, Mid tel quel, High le double, Max
le quadruple.

**Son dessin.** L'app ne montre pas les pixels de la DS agrandis : elle trace
l'interface à la définition exacte de l'iPhone. Tout ce que la nouvelle
interface dessine passe par un seul crayon (`pieuvre/source/trait/`), dont les
places sont au 1/64 de point. Compilé avec `CRAYON_FIN`, il trace chaque chose
deux fois (`trait/fin.h`) : aux 256 × 192 pixels de la DS, pour les essais, et
sur une image qui a les pixels de l'iPhone (`crayon.c` : 1 179 × 884 par écran
sur un iPhone 14 Pro). Ce qui est une image toute faite sur la DS, une lettre ou
une petite forme, s'y trace pour de bon. Les lois du trait sont celles de la
maquette en haute définition (`pieuvre/maquette/dessins/toile-hd.js`) : un trait
plus fin quand il y a plus de pixels, les courbes arrondies, les vrais angles
gardés. Un dessin y bouge trente fois par seconde (dix sur la DS). `EcranFin.swift`
dit combien de pixels prend un écran, puis pose les bandes qui ont changé, un
pixel pour un pixel. Une page changée sur la DS (`pieuvre/`) change donc aussi
sur l'iPhone, sans rien reporter. Les deux écrans prennent toute la largeur,
l'un sur l'autre sans charnière, sous un haut noir où l'encoche se perd ; sur un
petit iPhone, ils rétrécissent pour laisser leur place aux touches. **La
coque** (`Touches.swift`) : les touches de la DS, seules, en verre sombre,
de 44 points (31 avant), jusqu'en bas de l'écran ; tenues, elles s'allument,
de l'accent en Compo, en blanc en Live.

**Son icône** est le logo, le T de pads roses, en verre : un document d'Icon
Composer (`ios/TakoTaktDS/AppIcon.icon`, écrit par `python3 outils/icone.py`,
à ne pas modifier à la main). iOS 26 en tire les versions sombre, claire et
teintée ; Xcode (26 au moins) l'aplatit pour les iOS d'avant.

**L'installer** (iOS 17 au moins, l'iPhone branché au Mac) :

1. Ouvrir `ios/TakoTaktDS.xcodeproj` dans Xcode.
2. Cible TakoTaktDS › Signing & Capabilities : choisir son équipe ; Xcode
   fait alors chez Apple le profil qui accorde iCloud. Avec un identifiant
   Apple gratuit, ou une autre équipe que celle de `com.takotakt.ds` : mettre
   un autre identifiant et retirer iCloud de cette page. L'app marche pareil,
   sans sa copie dans iCloud Drive.
3. Choisir l'iPhone en haut de la fenêtre, puis Run (⌘R). La première fois,
   l'iPhone demande le mode développeur (Réglages › Confidentialité et
   sécurité › Mode développeur), puis de faire confiance au développeur
   (Réglages › Général › VPN et gestion de l'appareil).

Avec un identifiant Apple gratuit, l'app s'ouvre 7 jours, puis il faut la
réinstaller ; avec le compte développeur (99 €/an), un an.

**Le processeur au maximum** (Réglages › Lecture › Processeur : *Max*, le
réglage de l'iPhone au départ) : 32 voix au lieu de 12, et un son plus fin.
Les oscillateurs de chaque voix se calculent à deux fois la fréquence de la
DS (65 kHz), puis y reviennent par un filtre demi-bande de 95 coefficients :
ce qu'une FM, une synchro, un anneau, une scie ou un carré font au-delà de
16 kHz ne se replie plus dans ce qu'on entend, et leurs sinus lisent une
table seize fois plus fine. Le filtre, la saturation et le gain restent ceux
de la DS : un son garde sa couleur. Sur une FM aiguë (un C6), le repliement
passe de −35 à −60 dB, les harmoniques au même niveau à 0,01 dB près. Le
bruit, deux fois plus large au calcul, est rehaussé de 3 dB pour revenir au
même niveau. *Normal* et *Léger* calculent comme la DS.

**Les samples à la puissance de l'iPhone.** Au processeur *Max*, une piste
qui joue un sample ne le lit plus par une droite entre deux trames, comme la
DS, mais par un sinus cardinal fenêtré : 32 trames autour de chaque trame
qui sort, davantage au-dessus de la racine, où le noyau s'étire pour couper
ce qui se replierait. Mesuré au spectre (`cd essais && ./iphone sample`) :
les images d'un sample à 16 kHz (ce qu'il n'a pas, au-delà de 8 kHz, et
qu'on entend en grain) passent de −23 à −82 dB ; les aigus d'un sample joué
huit demi-tons au-dessus de sa racine, qui se repliaient à −7 dB, à −71 dB ;
à sa racine, un sample à 32 kHz sort tel quel, à l'échantillon près. Le son
perd donc le grain de la DS, qui reste au processeur *Normal*. Ce que cela
coûte sur le Mac : moins de 0,2 % d'un cœur par voix stéréo à la racine,
0,7 % deux octaves au-dessus ; pas mesuré sur l'iPhone. Un projet y tient
aussi bien plus de samples : 64 000 Ko au lieu de 2 048. Un projet fait là
peut donc ne pas tenir sur une DS, qui dit alors ses samples trop lourds et
joue leurs patchs à la place. Et l'iPhone est seul à calculer les nuages, le
bégaiement, l'écho en grains et les rendus en WAV (voir « Le sampler »).

**Le Lab à la puissance de l'iPhone.** Dans l'app, le Lab ne compte plus ses
voix : le direct a les 32 du rendu, quoi qui soit allumé (la DS en garde 15,
et 9 avec tout PUSH). Ses oscillateurs se calculent finement et une prise se
lit finement, en direct comme au rendu : le sample reste le son qu'on a
réglé, et il est plus propre que celui que rendrait la DS (le même, à moins
de 1 dB, sans le repliement). Un rendu avance aussi vite que l'iPhone le
peut : quatre zones de 5 s à 32 kHz en moins de deux secondes dans le
simulateur, une vingtaine sur la DS. Un son neuf s'y rend à 32 kHz (RATE),
et un sample peut peser tout ce que permettent les réglages d'EXPORT : huit
zones de 12 s, stéréo, à 32 kHz, soit 12 568 K (16 000 K au plus, 1 024 K
sur la DS). Au-delà de 1 024 K, la ROM du Lab ne le rendrait pas, et au-delà
de 2 048 K un projet ne le charge pas sur une DS : c'est un son pour
l'iPhone. Une prise au micro y est à 32 kHz et dure jusqu'à 60 s. Ce qui reste
de la DS : un sample est à 32 kHz au plus, sur 16 bits.

**Mettre l'app à jour.** Installée une fois depuis le Mac, l'app se met à
jour depuis GitHub, sans câble. SETUP › SCREEN, en bas (sur l'iPhone
seulement) : la version de l'app et **SEARCH** ; quand une version plus
récente est publiée, **INSTALL** (jusqu'à la version 1264 : Réglages › Écran,
Chercher, Installer). iOS demande s'il faut l'installer, la télécharge et remplace
l'app : les projets et les réglages restent. Elle ne s'installe que sur les
appareils du profil qui l'a signée (ceux de l'équipe, en mode développeur).
Une app compilée par Xcode est une « WORKING VERSION » : toute version
publiée passe pour plus récente.

Publier une version : HEAD committé et poussé sur GitHub, avec l'équipe Apple
qui signe (son identifiant de 10 caractères : Xcode › Settings › Accounts) :

```bash
EQUIPE=XXXXXXXXXX outils/publier_iphone.sh
```

La version est le nombre de commits de HEAD : elle monte avec main. Le
script compile l'app en Release, en fait une IPA avec le manifeste d'iOS et
les publie dans la release `iphone-N` du dépôt (`TakoDepot` dans
`ios/Info.plist`). `--essai` prépare tout dans `build/publier/` sans rien
publier. Le dépôt est public : n'importe qui peut télécharger l'IPA, sans
pouvoir l'installer, et lire dans son profil le nom de l'équipe et les
identifiants de ses appareils.

L'app porte les droits d'iCloud : il faut un profil de développement de
`com.takotakt.ds` qui les accorde et qui contient l'iPhone. S'il manque, la
signature échoue (« doesn't include the iCloud capability »). Xcode le fait
chez Apple quand on y choisit l'équipe ; `xcodebuild` aussi, avec
`-allowProvisioningUpdates`.

**Jouer.** Sur l'écran du bas, le doigt est le stylet ; les touches de la DS
sont dessinées dessous : L, R, SELECT, START, la croix, X Y A B. Plusieurs
doigts à la fois : L tenu en touchant l'écran, A tenu avec la croix. Un appui
plus court qu'une image compte pour une image. L'écran ne s'éteint pas tout
seul.

**Les projets** sont dans l'app : Fichiers › Sur mon iPhone › TakoTakt DS ›
`takotakt/projets/`, les mêmes fichiers `.sds` que sur la carte de la DS : ils
passent de l'une à l'autre. Les sons du Lab vont dans `takotakt/sons/`,
à côté.

**iCloud.** Ce dossier se copie dans iCloud Drive quand il change (Fichiers ›
iCloud Drive › TakoTakt DS, un dossier par installation), et une app neuve
reprend le plus récent avant de démarrer : les règles sont celles de l'iPad
mini, plus bas. Sans compte iCloud, ou si iCloud Drive est coupé pour l'app,
rien ne se passe. Pas encore vu sur un vrai iPhone.

**Le réseau.** Le Wi-Fi est celui de l'iPhone : « Connecté » dès qu'il a une
adresse sur le réseau local, rien à choisir (Réglages › MIDI › Réseaux ne
propose que « Wi-Fi de l'iPhone »). La première fois que l'app parle au
réseau local, iOS demande la permission : l'accepter. Au premier lancement,
le Wi-Fi ne se met pas en veille (Wi-Fi fixe) et l'ensemble passe par la box.

- **Le Mac** : comme avec la DS (Réglages › MIDI : l'adresse du Mac, Session).
  Les ports 5004 et 5005 ; s'ils sont pris (sur le Mac, le simulateur les
  trouve tenus par la session de macOS), l'iPhone invite quand même le Mac,
  mais le Mac ne peut plus l'inviter.
- **Le miroir de la DS** : la DS mène par la box (Réglages › Ensemble, Par la
  box, Mener ; son adresse est sous « Cette DS ») ; sur l'iPhone, Réglages ›
  Ensemble, régler l'adresse du chef (glisser sur chaque case, ou A tenu avec
  la croix : ← → ±1, ↑ ↓ ±10), puis **Miroir**. L'iPhone montre l'écran de la
  DS et joue ce qu'elle joue. SELECT tenu une seconde : quitter le miroir.
  Rejoindre (un membre qui joue son propre projet) et Mener marchent de même.
- **Un peu après la DS, sans perdre une note.** Quand il suit (miroir ou
  membre), l'iPhone sonne 50 ms après la DS, plus le retard de sa sortie :
  quelques ms au haut-parleur, 150 à 250 ms de plus avec un casque Bluetooth,
  150 ms l'écran verrouillé. Il ne cherche pas à sonner avec elle : le chef
  envoie chaque note 62 ms avant de la calculer, et une sortie lente la
  recevrait trop tard ; le miroir la jetterait (c'est ce que faisait la
  première version : un miroir muet au casque).

Pour essayer sans DS, un chef sur le Mac (la démo, muette, menée par la box,
lancée dès qu'un membre arrive) ; dans le simulateur, l'adresse du chef est
127.0.0.1, sur l'iPhone celle du Mac :

```bash
cd essais && make iphone && ./iphone chef 120
```

**Comment.** `console.c` fait tourner la boucle de `source/main.c` dans un fil
à elle, réveillé chaque milliseconde, avec une image toutes les 16,7 ms (59,83
par seconde, comme la DS). La fausse libnds des essais (`essais/hote/nds.h`) y
devient vraie : les touches et le stylet viennent de la coque Swift, et ce
que l'interface dessine lui est donné par bandes (`crayon.c`, plus haut ; les
pixels de la DS sont toujours dessinés, pour les essais). `son.c` compte l'heure en tops du bus de la DS (tirés
de l'horloge de l'iPhone) et remplit un anneau où puise le fil du son de
l'iPhone : 31 ms d'avance, comme le flux de la DS. Quand l'app passe derrière
(l'écran verrouillé), l'avance monte à 150 ms avant qu'iOS ne tire le son par
gros morceaux (85 ms) ; revenue devant, elle redescend en quelques secondes.
AVAudioEngine passe les 32 728,5 trames par seconde à la fréquence de la
sortie. `reseau_iphone.c` reprend les prises UDP de `source/ds/reseau.c` (la
session, l'ensemble par la box, le miroir, l'envoi du projet) ; le protocole
reste dans `source/coeur`, commun aux deux. Un membre écoute sur le port 5008
s'il est libre, sinon ailleurs (le chef répond d'où on lui écrit). L'heure
des trames vient de la sortie : à chaque appel, le fil du son note quelle
trame part et quand. Elle s'entend après le retard de la sortie : c'est
l'heure du MIDI envoyé au Mac, et de l'iPhone quand il mène. Quand il suit,
l'ensemble compte comme sur une DS : une trame entendue 31 ms après son
calcul, moins 50 ms de marge pour le réseau ; le calcul a au plus l'anneau
et un appel d'avance sur la sortie, et cette avance, quand elle baisse, ne
redescend que lentement. La coque
(`App.swift`, `Console.swift`, `Ecran.swift`, `Touches.swift`, `Son.swift`)
dessine les écrans et les touches, et ouvre le son ; `Icones.swift`, les
icônes en vecteurs, est écrit par `outils/images.swift`. `MiseAJour.swift` lit les releases du dépôt (l'API de
GitHub) et ouvre le lien `itms-services` du manifeste : le lien d'une release
mène au stockage de GitHub, iOS reçoit l'adresse où il arrive. `maj.c` garde
l'état de la mise à jour entre l'interface, dans le fil de la console, et la
coque.

**Le Lab dans l'app.** Les deux jeux compilent le même cœur (`source/coeur`)
avec des options différentes (le Lab ajoute `LABO`), et chacun a son état :
deux copies dans un même programme se confondraient. Le Lab est donc une
bibliothèque à part (la cible `TakoTaktLab` du projet Xcode) : `labo/source/`
(moins `ds/` et `main.c`), le cœur et `images.c` compilés pour lui, symboles
cachés, le tout fondu en un seul objet dont rien ne dépasse que ce que la
coque appelle (`lab_…` de `Pont.h` ; une étape de la construction le
vérifie). Son matériel est celui de l'app : `console.c`, `son.c` et `liste.c`
y sont compilés une seconde fois (`ios/TakoTaktLab/`), avec la boucle de
`labo/source/main.c`, son anneau du son et sa liste de dessin ; `micro.c` y
est le micro de l'iPhone (`Micro.swift` demande l'autorisation, `Son.swift`
passe en « jouer et enregistrer » et donne les trames à la fréquence que
demande le Lab, 32 728,5 Hz sur l'iPhone). Le
Lab est donc lui aussi à la définition de l'iPhone : son kit demande des
rectangles, des traits, des icônes et des textes, `liste.c` les garde zone par
zone, `Ecran.swift` les redessine en vecteurs (Inter, le rendu « lumière » des
maquettes), en gris, ce qui est blanc éclairant. `jeux.c` passe de l'un à l'autre : le fil du son
finit son appel sur un fondu et tire l'autre jeu dès le suivant, puis celui
qu'on quitte sort de scène et attend entre deux tours de sa boucle.

## Sur l'iPad mini (iOS 9)

Le dossier `ipad/` est une app pour le premier iPad mini (2012 : processeur
A5, armv7, iOS 9.3.5 au plus), et pour tout iPad sous iOS 9. Ce sont les
consoles de l'app iPhone (`ios/TakoTaktDS/console.c`, `son.c`,
`reseau_iphone.c`, `jeux.c` : le code de la DS lui-même, sans émulateur) sous
une autre coque, en Objective-C (`ipad/source/`) : Swift et l'app iPhone
demandent iOS 17. Comme elle, **deux jeux** : TakoTakt DS et TakoTakt Lab,
l'éditeur de sons et son sampler (voir « TakoTakt Lab »). La démo, toute
l'interface, les projets gardés dans l'app (`takotakt/projets/`, visibles par
le partage de fichiers du Finder), la session avec le Mac et l'ensemble par
la box (mener, rejoindre, miroir), comme sur l'iPhone ; le processeur au
maximum (32 voix) par défaut, à baisser dans Réglages › Lecture si l'A5 ne
suit pas. Pas la mise à jour depuis GitHub.

**L'écran.** Celui du premier iPad mini fait 1024 × 768 : quatre écrans de DS
de large, quatre de haut. Les écrans de la DS s'y montrent donc en pixels,
agrandis d'un nombre entier de fois, chaque pixel en un carré net (pas le
dessin refait de l'app iPhone). Deux planches, selon la façon de tenir
l'iPad :

- **couché** : les deux écrans l'un sur l'autre au milieu, × 2 (512 × 768,
  toute la hauteur) ; les touches de chaque côté, sous les pouces : L et la
  croix à gauche, R et X Y A B à droite, SELECT et START en bas ;
- **debout** (posé sur une table) : l'écran du bas × 3 sur toute la largeur
  (768 × 576 : une cible de la DS y fait 11 mm), l'écran du haut × 2
  au-dessus, les touches de part et d'autre de lui.

Le doigt est le stylet sur l'écran du bas (le premier posé ; les autres
tiennent des touches : tenir L en touchant l'écran, tenir A sur la croix). La
croix se lit à l'angle autour de son centre : le pouce glisse d'un bras à
l'autre. Les touches sont celles de la DS, sans rien d'autre ; tenues, elles
s'allument de la teinte de ce qui est choisi à l'écran (en blanc dans le
Lab). Sur l'iPad, mieux vaut éteindre les gestes à quatre et cinq doigts
(Réglages › Général › Multitâche) : ils prennent des doigts à l'app.

**D'un jeu à l'autre.** Comme sur l'iPhone, on **glisse l'écran du haut** :
vers la gauche pour le Lab, vers la droite pour TakoTakt DS. Chaque écran
glisse dans sa fenêtre et suit le doigt ; lâché au-delà du quart de sa
largeur, ou lancé d'un geste vif, il laisse la place à l'autre jeu. Les
touches ne bougent pas. Un seul jeu tourne à la fois, l'autre attend tel
qu'on l'a laissé, et l'app rouvre le jeu où on l'a quittée. Les deux ont la
même carte : un son enregistré dans le Lab est dans la famille *Carte* de
TakoTakt DS dès qu'on y revient. Dans le Lab, deux doigts sur l'écran du bas
pincent, et sa page Record prend le micro de l'iPad (iOS demande
l'autorisation la première fois ; le micro n'est ouvert que là, et le son
s'arrête un instant quand il s'ouvre et se ferme).

**Importer et partager.** Ce que les jeux demandent à la coque passe par
iOS : son sélecteur de fichiers pour importer un son (WAV, AIFF, MP3, M4A :
il est récrit en WAV 16 bits dans `takotakt/import/`), sa feuille de partage
pour un fichier de la carte. Un son envoyé à l'iPad (AirDrop, « Ouvrir
avec ») s'importe de même, et une alerte le dit. Moins que l'iPhone : un
fichier à la fois (iOS 9 n'en laisse choisir qu'un, et pas de dossier), pas
de zip.

**iCloud.** Le dossier de l'app (projets, réglages, sons, rendus) se copie
dans iCloud Drive quand il change : toutes les trente secondes et quand
l'app passe derrière, dans un dossier propre à cette installation
(« TakoTakt DS/2026-12-25 14h32 a1b2/takotakt »). Rien n'y écrase ce qu'une
autre installation a écrit ; un fichier effacé ou renommé y disparaît au
deuxième passage. Sur une app neuve (carte vide), avant que les jeux ne
démarrent, le dossier le plus récent des autres revient, sans rien recouvrir
(« Passer » l'arrête). C'est une copie de sauvegarde et de reprise, pas un
projet ouvert à deux endroits à la fois. Le conteneur
(`iCloud.com.takotakt.ds`) est celui de l'app iPhone : leurs dossiers s'y
retrouvent côte à côte. Il faut que l'iPad ait un compte iCloud avec iCloud
Drive, et que l'app soit signée avec iCloud (plus bas) ; sinon rien ne se
passe, et le sélecteur de fichiers d'iOS 9 se refuse à l'app (elle le dit).
À son premier passage, l'app écrit au journal de l'iPad ce qu'elle a copié,
ou ce qui l'en empêche (`outils/ipad.sh --journal 60`, en la lançant).

**Compiler.** Xcode ne compile plus pour armv7 ni pour iOS 9, mais son
compilateur et son éditeur de liens le savent encore :

```sh
make -C ipad                # build/ipad/TakoTaktDS.app et TakoTaktDS.ipa (armv7, iOS 9)
```

Il ne manque que les bibliothèques d'iOS 9 à lier (le SDK d'aujourd'hui n'a
plus que de l'arm64) : l'app se lie à des souches faites sur place
(`ipad/souches.py`), d'après la liste de ce qu'elle prend à iOS 9
(`ipad/souches.txt`, un peu plus de trois cents fonctions et classes, toutes là dans
iOS 9). Les en-têtes sont ceux du SDK d'aujourd'hui, et le compilateur
refuse ce qu'iOS 9 n'avait pas (`-Werror=unguarded-availability`). Un
symbole ajouté à la liste doit exister sur l'iPad : rien ne le vérifie sur
le Mac, et un symbole absent empêche l'app de s'ouvrir. `make -C ipad
simulateur` compile le même code pour le simulateur d'iOS (arm64).

Tout est compilé en mode ARM (`-marm`), pas en Thumb, le choix du compilateur
pour armv7 : l'éditeur de liens d'aujourd'hui ne marque plus les adresses du
code Thumb (l'entrée du programme, les méthodes, les fonctions données à
iOS), et iOS 9 l'exécutait en ARM : « Illegal instruction » dès le
lancement. Le `Makefile` refuse une app où il reste du Thumb. C'est aussi le
mode du calcul du son sur la DS : `rendu.itcm.arm.c` y retrouve son SMULWB.

Le Lab est compilé comme dans l'app iPhone : son code, le cœur et les images
avec `LABO`, symboles cachés, le tout fondu en un seul objet (`ld -r`) dont
rien ne dépasse que `lab_…` ; le `Makefile` le vérifie. Sans cela l'éditeur
de liens confondrait le cœur du Lab et celui de TakoTakt DS.

**Signer et installer.** Xcode n'installe plus rien sur iOS 9 non plus.
Il faut que l'iPad soit enregistré chez Apple (son identifiant, dans les
appareils de l'équipe : developer.apple.com, « Devices ») et qu'un profil de
développement le porte (« Profiles » : *iOS App Development*, le certificat
de ce Mac, l'iPad). Pour iCloud, ce profil est celui de l'identifiant d'app
`com.takotakt.ds`, qui a la capacité iCloud et le conteneur
`iCloud.com.takotakt.ds` (« Identifiers ») ; un profil de toutes les apps de
l'équipe signe aussi, sans iCloud.

```sh
EQUIPE=XXXXXXXXXX outils/ipad.sh --signer profil.mobileprovision
outils/ipad.sh --installer  # iPad branché en USB, déverrouillé, qui se fie à ce Mac
```

`--signer` sans profil prend le plus récent de ceux de Xcode qui va à l'app
(`IPAD=<identifiant>` : seulement s'il porte cet iPad). Il met dans la
signature les droits d'iCloud (`ipad/TakoTaktDS.entitlements`) quand le
profil les accorde, et le dit. La signature garde les empreintes SHA-1
qu'iOS 9 lit. `--installer` passe par la bibliothèque de macOS qui
synchronise encore les vieux iPad (`outils/ipad_installer.c` : pas d'outil à
installer). L'IPA signée laisse lire le nom de l'équipe et l'identifiant de
l'iPad. Sur un iPad débridé, `build/ipad/TakoTaktDS.ipa` (sans signature
d'équipe) s'installe telle quelle. Si l'app ne s'ouvre pas, `outils/ipad.sh
--journal 30` montre ce que l'iPad en dit pendant 30 secondes (la relancer
pendant ce temps).

**Comment c'est fait.** `ipad/source/disposition.c` place les écrans et les
touches et range les doigts (le stylet, les touches, le glissé d'un jeu à
l'autre, le pincement du Lab), sans UIKit : les essais du Mac le passent
(`essais/ipad`). `Coque.m` montre les écrans des deux jeux, chacun dans une
couche agrandie sans lissage, d'après les pixels que leurs consoles publient
(`tako_ecrans`, `lab_ecrans`), et les fait glisser dans la fenêtre de chaque
écran ; `Touches.m` dessine les touches et ne redessine que celle qui
change ; `Sortie.m` ouvre la sortie de l'iPad (RemoteIO) à 32 728,5 trames
par seconde, qui tire le son du jeu en scène (`jeux_son`), et la refait avec
son entrée ouverte quand le Lab demande le micro ; `Fichiers.m` importe et
partage ; `Nuage.m` copie dans iCloud Drive et reprend. `dessin_ipad.c`
contient `dessin.c` pour lire la teinte des touches tenues ;
`lab/dessin_lab.c` est le dessin du Lab.

**Vérifié, et pas.** Sur un iPad mini (iPad2,5, iOS 9.3.5), le 25 décembre :
l'app s'installe (iOS accepte sa signature, droits d'iCloud compris) et
s'ouvre sur TakoTakt DS, l'interface à l'écran ; START lance la démo et le
son sort ; glisser l'écran du haut amène le Lab, et ramène TakoTakt DS. La
copie dans iCloud Drive arrive sur un Mac du même compte : les projets, les
réglages et une prise enregistrée dans le Lab (`sons/take_1.son`), dans le
dossier de l'installation ; les serveurs d'Apple servent donc encore iOS 9.
Au tout premier lancement, iOS ne donnait pas encore de compte à l'app (elle
l'a écrit au journal) ; elle redemande toutes les trente secondes, et la
copie est partie ensuite. Le journal de l'iPad ne montre ni plantage ni
refus de la sortie du son ; iOS y note un rapport de ressources sur l'app
une minute après le lancement, sans la fermer (pas lu : la mémoire, ou les
réveils du processeur). La toute première version, en Thumb, se fermait au
lancement (voir « Compiler »). `essais/ipad` passe. **Pas vérifié** : la
reprise d'iCloud sur une app neuve, un fichier effacé qui disparaît de la
copie ; ce que le micro enregistre (une prise existe, pas écoutée), le
pincement, le sélecteur de fichiers et le partage ; la charge de l'A5 avec
le Lab et à 32 voix, les décrochages ; la justesse du son et son retard, le
toucher, le réseau, l'app derrière l'écran verrouillé. L'app compile pour le
simulateur d'iOS mais n'y a pas tourné.

## Sur la 3DS (prototype)

`takotakt.nds` marche déjà sur une 3DS par TWiLight Menu++, comme sur une
DSi. Le dossier `3ds/` fait mieux : une app 3DS native, le code de la DS
(`source/coeur/`, `ui.c`, `dessin.c`, `images.c`, `stockage.c`) sur une couche
du matériel à elle.

**La compiler** : avec Docker lancé, sans rien d'autre à installer (l'image
officielle de devkitPro, 519 Mo la première fois) :

```bash
outils/trois_ds.sh
```

Elle donne `takotakt.3dsx`, à la racine.

Compilée d'avance : les releases `3ds-N` du dépôt GitHub (N, le nombre de
commits), que `outils/publier_3ds.sh` publie après chaque push vers `main`.

**L'installer** : copier `takotakt.3dsx` dans le dossier `3ds/` de la carte
SD de la console, puis l'ouvrir depuis le Homebrew Launcher. Le son demande le
fichier `3ds/dspfirm.cdc`, que chaque console fabrique une fois pour toutes
(le menu Rosalina de Luma3DS, L + bas + SELECT › Miscellaneous options › Dump
DSP firmware ; ou l'app DSP1). Sans lui, l'app marche et le dit (« Pas de son :
il manque dspfirm.cdc »), le séquenceur et le MIDI compris.

**Les écrans** : l'image de la DS agrandie de 5/4, 320 × 240. Elle remplit
l'écran du bas, et toute la hauteur de celui du haut, au milieu. Pas de relief.

**Les touches** : celles de la DS ; le stick vaut la croix, ZL et ZR valent L
et R. Capot fermé, l'app continue de jouer. On la quitte par le menu HOME (qui
arrête le son tant qu'il est devant).

**Le processeur** (Réglages › Lecture) : *Max* au départ sur une New 3DS ou
New 2DS (32 voix, le son fin de l'iPhone), *Normal* sur les autres modèles, où
*Max* est trop lourd : le garde-fou y retire des voix.

**Les projets** sont dans `takotakt/projets/` sur la carte SD, au même format
que ceux de la DS et de l'iPhone ; les sons du Lab, dans `takotakt/sons/`.

**Le réseau** est celui de la console (Paramètres de la console › Paramètres
Internet), WPA2 compris. La session du Mac et l'ensemble par la box (mener,
rejoindre, miroir) marchent comme sur la DS ; pas l'ensemble sans box : le
sans-fil local de la 3DS ne parle pas à celui de la DS.

**Comment ça marche.** `materiel.c` est seul à appeler libctru. Le DSP de la
3DS joue à 16 756 991 / 512 = 32 728,5 Hz, la fréquence exacte du flux de la
DS : rien n'est rééchantillonné. Le compteur de la console bat huit fois le
bus de la DS : il donne l'heure en tops. `son.c` tient huit morceaux de 160
trames d'avance (39 ms) et date chaque trame d'après la fin des morceaux.
`agrandir.c` fait l'image : cinq pixels pour quatre, chacun la moyenne de ce
qu'il couvre, et seulement les rangs changés. Le réseau est
`reseau_iphone.c`, le même fichier que l'iPhone.

**Mesurer sa console** : `outils/trois_ds.sh MESURE=1` donne
`takotakt-mesure.3dsx`, qui joue la démo dix secondes à chaque réglage du
processeur, écrit la charge dans `takotakt/mesure.txt` sur la carte, et se
ferme.

## TakoTakt Lab : l'éditeur de sons

Une deuxième ROM, à part (`labo/takotakt-lab.nds`), pour fabriquer des sons et
les donner à TakoTakt DS par la carte. Ses écrans sont en anglais, sombres et
en gris : ce qui est choisi ou allumé est blanc.

![TakoTakt Lab, SYNTH › FILTER, le stylet sur le carré du graphe (capture de l'essai d'interface)](docs/capture-labo.png)

- **SOUND** : d'où l'on part. LIBRARY (les 159 sons d'usine), CARD (les sons
  enregistrés), HISTORY (chaque geste, pour y revenir), NEW : INIT, RANDOM,
  FROM A PROJECT (la piste d'un projet de TakoTakt DS), RECORD (on choisit
  d'abord ce qu'on va prendre, voir « Les types de sampling » ; puis une prise
  au micro, de 2, 4 ou 8 s sur la DS, jusqu'à 60 s à 32 kHz sur l'iPhone,
  coupée, remontée). NEW touché de nouveau : IMPORT,
  les WAV de `takotakt/import/`, un par un ou tous (la DS ne prend que du 16
  et du 32 kHz). CARD a une étoile par son, un tri, une recherche, des
  étiquettes.
- **SYNTH** : les 40 réglages du synthé de TakoTakt DS, module par module (OSC,
  ou la page de son type si le son part d'une prise : NOTE, KIT, LOOP, WAVE,
  PLUCK, TALK, CLOUD, PAD, TAPE ; MIX, FILTER, ENV, LFO, AMP). Un son
  façonné ici s'enregistre en **patch** : TakoTakt DS le joue et le règle comme
  un préréglage. L'onglet du type touché de nouveau (ou R) ouvre le sampler (voir
  « Le sampler »).
- **PUSH** : six modules que seul le Lab calcule. STACK (jusqu'à 7 voix par
  note et deux octaves), MOTION (deux mouvements lents), CHORUS, SPACE (une
  réverbération), TONE (trois bandes et un grain), GRAIN (sur l'iPhone : ce qui
  joue, ou le micro, passe en nuage). Un seul allumé, et le son sort en
  **sample**.
- **PLAY** : ce qui joue pendant qu'on règle. Cinq phrases (START les lance ;
  Chords joue Dmaj7, C#m7, D#/F#, Dmaj7), leur tonalité, leur tempo ; ou un
  clavier au stylet. D'une prise, trois phrases de plus : YOURS (ce qu'on joue
  au clavier, sur 1, 2 ou 4 mesures, au clic, calé ou non), TRACK (la piste
  d'un projet de la carte, lue sans l'écrire), DRONE (un accord tenu). Un KIT,
  une LOOP, une TAPE, un TALK et un CLOUD ont leurs propres pages. Ces réglages restent quand on charge un autre son, sauf
  un son du Lab, qui apporte les siens.
- **EXPORT** : FORM dit ce que le son devient, SAMPLE le rend (l'étendue, les
  zones, l'attaque, la boucle, le poids : 1 024 K au plus), le fait écouter
  contre le Lab (X échange les deux), SAVE le nomme et l'écrit. SAMPLE touché
  de nouveau : CLOUD, ce qu'on peut rendre d'une prise.

SELECT ouvre **la carte du son** : chaque page a sa case, à un toucher, celles
des onglets à plusieurs pages comprises ; sur la DS, *TAKOTAKT DS* y passe à l'autre
jeu (« Passer d'un jeu à l'autre »). B ramène à la page d'où l'on vient, et de
nouveau B à celle qu'on a quittée.

#### Les types de sampling

RECORD ouvre une grille : on dit ce qu'on va enregistrer, et le micro, la page de
la prise, ce que START joue et ce que reçoit TakoTakt DS suivent. Il y en a neuf.
Le type se change après coup (la case TYPE) sans rien perdre : chaque type garde ses
réglages, et la prise ne change jamais.

- **NOTE** : une note tenue, jouée sur tout le clavier. Le micro dit la note qu'il
  entend, Y tenu en donne une à imiter (GUIDE). La page a START, END, la boucle,
  la note et TAKES (les autres prises du son).
- **KIT** : des coups, un par touche à partir de C1 (16 au plus). Le micro les
  compte ; la page les coupe (à leurs attaques, en parts égales, ou au stylet) et
  règle chacun : ses bords, TUNE, LEVEL, et CHOKE (un coup fait taire ceux de son
  groupe, dans le Lab seulement). PLAY a BEAT (quatre motifs tout faits, dont TEK,
  et le tien, en 8, 16 ou 32 pas) et PADS (un pad par coup, plus fort en haut ;
  RECORD garde ce qu'on tape ; un pad vide ouvre le micro et ajoute ses coups).
- **LOOP** : une boucle prise au clic : une mesure de décompte, puis 1, 2, 4 ou 8
  mesures au tempo de PLAY, et l'arrêt seul. Elle suit ensuite le tempo de trois
  façons (FOLLOW) : par tranches jouées sur leur temps, étirée (l'iPhone), ou
  accélérée comme une bande. PLAY a LOOP (l'ordre : telle quelle, à demi, doublée,
  à l'envers, le tien ; PITCH, GATE, SWING) et SLICES (un pad par tranche :
  toucher fait sauter la boucle, tenir la fait bégayer, RECORD garde l'ordre).
- **WAVE** : un oscillateur tiré de la prise. Le Lab y coupe 16 à 128 cycles, justes
  sur chaque touche ; POSITION dit lequel on entend, SCAN fait voyager la table
  (par l'enveloppe à chaque note, par le LFO, ou en boucle). TakoTakt DS la joue
  comme un oscillateur, sur la DS aussi.
- **PLUCK** : la prise frappe une corde, que les touches accordent. HIT dit combien
  de la prise la frappe, DECAY combien elle sonne, puis DAMP, PICK, STIFF, BODY ;
  FEED la frotte de toute la prise, comme un archet. Sur la DS la corde se calcule en
  une à quatre secondes, l'ancienne joue en attendant (« TUNING 40 % ») ; plus, si
  la musique tourne.
- **TALK** : des mots sur les touches. Le Lab trouve les syllabes (CUTS : Auto, en
  parts égales, ou à la main) et la note de la voix ; FLATTEN ramène la phrase sur
  cette note, FORMANT change sa couleur, BREATH laisse plus ou moins de souffle et de
  consonnes. ADVANCE : chaque note dit la syllabe suivante (Step), la tient (Hold), ou
  la phrase file (Run), à la même vitesse sur toutes les touches. PLAY a KEYS avec les
  syllabes au-dessus du clavier. C'est l'iPhone qui calcule : sur la DS, la phrase se
  joue comme une note, plus vite en montant.
- **CLOUD** : un nuage de grains tirés de la prise : d'où (PLACE, WINDOW), de quelle
  taille, combien, avec quel écart ; PRESET en pose cinq tout faits, DRIFT fait bouger
  la place. PLAY a TOUCH : la place et la taille sous le stylet, FREEZE les garde.
  L'iPhone seul calcule les grains : sur la DS, le Lab joue la prise d'un trait.
- **PAD** : une nappe sans fin. FROM et SPAN choisissent un morceau de la prise, SMEAR
  l'étale, TONE l'éclaire, TUNE l'accorde ; MAKE en fait une boucle de 2, 4 ou 8 s sans
  couture, en une seconde ou deux, même si l'on change de page (CANCEL ou B
  l'arrêtent ; SAVE l'attend). MAKE demande l'iPhone ; faite, la nappe se joue sur la DS.
- **TAPE** : la prise comme une bande. SPEED (à l'envers aussi), SPIN (le temps de
  se lancer et de s'arrêter), WOW, AGE. PLAY a TAPE : la bande sous le stylet, qu'on
  tire et qu'on lance, REVERSE, HALF, BRAKE tenu, LOOP ; aux touches, ↑ et ↓ la
  tirent. TakoTakt DS reçoit la vitesse et le pleurage, pas SPIN ni AGE.

La prise finie, le Lab l'écoute : s'il entend un autre type, il le dit et propose
les deux, sans décider. (Aux touches, A prend ce qu'il propose ; garder le type
demandé se fait au stylet, ou par la case TYPE ensuite.) Dans TakoTakt DS, un coup
ou une tranche est une note de la piste, et la vue des sons dit le type (Note, Kit,
Boucle, Table, Corde, Parole, Nuage, Nappe, Bande).

Ce que TakoTakt DS reçoit de chacun, et ce que la DS n'en calcule pas :

| Type | Dans le fichier | Sur l'iPhone | Sur la DS |
|---|---|---|---|
| NOTE | la prise et sa boucle | la note | pareil |
| KIT, LOOP | une zone par coup ou par tranche, le tempo d'une boucle | une touche chacun | pareil |
| WAVE | une table de cycles | un oscillateur | pareil |
| PLUCK | la corde, en quatre zones | des samples | pareil |
| TALK | la phrase à plat, et son nuage | les mots gardent leur vitesse ; ADVANCE et GLIDE restent au Lab | la phrase comme une note, plus vite en montant |
| CLOUD | la prise, puis une nappe rendue du nuage ; le nuage | les grains | la nappe, dès le début de la note (Départ › Boucle ; au Début, la prise d'abord) |
| PAD | la nappe | un sample en boucle | pareil |
| TAPE | la prise à sa vitesse | la bande, sans SPIN ni AGE | pareil |

Un CLOUD enregistré par la DS n'a pas sa nappe : une DS y joue la prise d'un trait.
Rouvert et enregistré par l'iPhone, il l'a.

#### Le sampler

Les pages du tour du premier onglet de SYNTH, pour un son qui part d'une prise. Ce qui est marqué
(iPhone) demande sa puissance : sur la DS la page le dit, et rien ne se perd.

- **REC** : START, END, la note, l'envers, la boucle ; deux doigts agrandissent
  l'onde (iPhone).
- **GRAIN** : la prise lue par grains (iPhone), quatre feuilles de réglages et
  cinq nuages tout faits. Sur la DS, elle se lit d'un trait.
- **TOOLS** (iPhone) : STRETCH (la durée, pas la hauteur), PITCH (la hauteur,
  pas la durée), FIT TO TEMPO (la boucle sur des mesures entières du tempo de
  PLAY), CLEAN (le souffle appris sur le silence). HISTORY les défait.
- **SLICE** : la prise coupée à ses attaques ou en parts égales, 2 à 16
  tranches, une par touche à partir de ROOT (C1 pour un KIT) ; une coupe se tire au stylet.
- **TAKES** : jusqu'à seize prises dans un son, rangées par leur note, ou en kit,
  une par touche à partir de C3. Plusieurs prises de la même note se rangent sur
  des touches voisines : trois A3 jouent jusqu'à G#3, sur A3, et à partir de A#3.
- **CLOUD** (EXPORT, iPhone) : le nuage rendu en sample, pour que la DS le joue ;
  PAD (une nappe d'un geste), SMEAR (la prise étirée de 10 à 100 fois),
  WAVETABLE (64 cycles de la prise), VOICE GRAINS (la voix accordée à chaque
  zone), SECOND SOUND (un autre son de la carte dans le même nuage).

Un rendu suit les zones d'EXPORT, pas les tranches ni les touches d'un kit : la
page le dit. X tenu, on n'enregistre pas : ce qu'on entend est le départ.

Un son enregistré va dans `takotakt/sons/<nom>.son`, avec sa recette : le Lab
le rouvre et le reprend là où il en était. Dans TakoTakt DS, il est dans la
famille *Carte* de la vue des sons (voir « Les samples », en tête, et « Jouer »).

Le Lab est aussi dans l'app iPhone, à côté de TakoTakt DS : on glisse l'écran
du haut pour passer de l'un à l'autre, et un son enregistré se retrouve
aussitôt (voir « Sur l'iPhone, sans émulateur », « Deux jeux »).

### Construire et ouvrir

```bash
make -C labo
```

```bash
open -a melonDS labo/takotakt-lab.nds
```

Il faut la carte de melonDS (voir « Compiler et essayer ») pour enregistrer ;
la même que celle de TakoTakt DS, pour que les sons passent de l'un à l'autre.
Les essais du Lab, sur le Mac, sans la DS (tous à 0 échec) :

```bash
make -C labo/essais
```

### Les touches

Les gestes de TakoTakt DS : la croix choisit, A tenu règle, Y fait entendre.

| Touche | Ce qu'elle fait |
|---|---|
| Stylet | Tout : toucher une case à choix passe au suivant, glisser sur une case la règle (à droite ou en haut : plus), attraper un carré du graphe |
| Croix | D'une case, d'une ligne ou d'un bouton à l'autre |
| A tenu + croix | Régler la case : ← → ±1, ↑ ↓ ±10. A seul : le choix suivant, l'interrupteur, le bouton plein. Dans RECORD, A tenu enregistre |
| B | La page d'où l'on vient ; de nouveau B : retour. Dans la carte : la refermer. Dans une question : non |
| X tenu | Le son de départ, tel qu'il a été chargé |
| Y tenu | Un accord d'essai, où qu'on soit |
| L, R | L'onglet d'avant, d'après ; de SYNTH à PUSH, dans l'ordre de la chaîne |
| SELECT | La carte du son : toutes les pages, lieu par lieu. On touche une case, ou la croix puis A ; SELECT, L et R y sautent d'un lieu à l'autre. En haut à droite, *TAKOTAKT DS* : passer à l'autre jeu |
| START | Lancer, arrêter la phrase |

### Mettre le Lab sur la R4

Carte microSD branchée sur le Mac, après `make -C labo` :

```bash
cp -X labo/takotakt-lab.nds "/Volumes/NO NAME/Games/" && dot_clean -m "/Volumes/NO NAME" && diskutil eject "/Volumes/NO NAME"
```

Mettre aussi la TakoTakt DS de la même version (« Mettre sur la R4 ») : une
plus ancienne ne connaît pas les sons du Lab. Son icône est un L en gris, celle
de TakoTakt DS un T en rose.

### Ce que joue le direct

(Sur la DS. Dans l'app iPhone, le direct a les 32 voix du rendu, quoi qui
soit allumé : voir « Le Lab à la puissance de l'iPhone ».)

En direct, le Lab joue 15 voix au plus, moins avec PUSH : MOTION, CHORUS et
TONE en prennent une chacun, SPACE trois (9 voix avec tout). STACK à 7 voix en
demande 21 pour trois notes : chaque note en perd, et l'écran le dit (« Live
plays 15 of them. »). Une bande (TAPE, ou LOOP en Speed) en a la moitié, une table (WAVE)
les deux tiers : leurs voix coûtent plus. **Le sample rendu les a toutes.**

Mesuré dans melonDS le 25 décembre, le sampler compris, la phrase Chords (quatre
notes) : 45 % du processeur sans PUSH ; 83 à 85 avec STACK (15 voix), 83 à 90 avec
un module de plus, 89 avec tout (9 voix) ; le son en prend 80 au plus. Puis chaque page
ouverte avec tout allumé, une case réglée à chaque image : le processeur est
plein, **aucun décrochage** nulle part et les 9 voix gardées (huit, une fois sur deux, à TONE et à GRAIN d'une prise) ; c'est l'écran qui
ralentit, de 60 images par seconde à une trentaine sur TONE, ENV, MOTION et
SAMPLE, une vingtaine sur PHRASE, 40 et plus ailleurs (les deux écrans se
dessinent tour à tour). Les pages du sampler, une prise de deux secondes dessous,
ne font pas décrocher non plus : 43 images par seconde sur GRAIN, 54 à 59 sur
SLICE, TAKES et TOOLS ; REC tombe à 18 quand START change à chaque image, parce
que la prise se recoupe à chaque fois. Avec les pages des types (le soir du 25
décembre, même mesure) : toujours aucun décrochage ; 56 images par seconde sur
PADS et BEAT, 47 sur SLICES, 39 sur KIT, 16 à 18 sur NOTE, sur les deux pages
LOOP. Puis TAPE, PLUCK et WAVE : 36 images par seconde sur leurs pages de SYNTH,
42 sur PLAY › TAPE pendant que la bande défile, aucun décrochage (REC et GRAIN y
gagnent : 26 et 43). Sans y toucher, tout PUSH allumé : 85 % du processeur pour une
NOTE (9 voix), 84 pour une corde, 88 pour une table (6 voix), 87 pour une bande (5).
Une corde de 2,4 s est prête en une seconde au silence, deux sous la phrase
et tout PUSH ; nourrie (FEED), en quatre et quatorze ; une table de 64 cycles en 0,6 et
deux secondes, de 128 en trois. Le son et l'écran continuent pendant ce temps. Enfin
TALK, CLOUD et PAD : 53, 23 et 54 images par seconde sur leurs pages de SYNTH (CLOUD
quand PLACE change à chaque image), 54 et 57 sur KEYS de TALK et sur TOUCH ; tout PUSH
allumé, 85 à 90 % du processeur et 9 voix, comme une NOTE. **D'un bout à l'autre du
déroulé, plus aucun décrochage**, entre deux étapes non plus. Une nappe de 8 s faite sur l'iPhone, sous une prise de 8 s
(1 572 K de fichier), s'ouvre sur la DS en trois secondes et tient dans sa mémoire. Un
déroulé de trois minutes et demie donne ces chiffres, étape par étape :

```bash
make -C labo CHARGE=1 && outils/mesurer.sh labo/takotakt-lab-charge.nds
```

(Aucun autre melonDS ouvert à ce moment-là.) Sur la console, la même ROM
montre à la fin sa pire étape et le nombre de décrochages.

### Vérifié, et pas

Vérifié sur le Mac, par les essais : toute l'interface sur une fausse DS (à
chaque image, l'écran égal à un dessin complet) ; deux parcours complets au
stylet puis aux touches seules, un son poussé de LIBRARY à CARD et une prise de
RECORD à sa réouverture ; un troisième, comme sur l'iPhone, un WAV importé, coupé
en tranches, mis en nuage, rendu, enregistré et rouvert ; chacun des neuf
types, de la grille à la carte, joué, rouvert, changé de type et revenu ; le sample rendu comparé à ce que le Lab a joué ; ce
qui rate (carte absente, pleine ou abîmée, mémoire courte, rendu annulé) ;
chaque planche des maquettes contre sa capture.

Pas vérifié, faute de console :

- l'écoute : les modules de PUSH, la couture des boucles, le sample contre le
  Lab, ce que LOOP fait au LFO (« Pad chaud » à 4 s ralentit son LFO d'un
  quart, la page le dit) ;
- le micro : son souffle, ses gains, START Sound juste après AGAIN, le compte des
  coups d'un vrai kit, et le calage d'une boucle prise au clic (39 ms de retard,
  calculés et pas mesurés) ;
- les types : aucun n'a été écouté, et TALK n'a eu que des voix de synthèse (les
  consonnes à BREATH 20, la voyelle tenue, une octave plus haut) ;
- le sampler : aucun de ses sons n'a été écouté (les outils, les nuages, leurs
  rendus), ni ce que 200 grains coûtent à l'iPhone ;
- le toucher, et la lisibilité des gris les plus sombres ;
- la carte de la R4 : le temps de lister beaucoup de sons, de relire une prise,
  d'écrire un sample d'un mégaoctet ;
- la charge sur la vraie console, et le temps d'un rendu (la page dit une estimation, 23 à
  27 s pour quatre zones de 5 s) ;
- un `.son` écrit par la ROM du Lab, relu par la ROM de TakoTakt DS : sur le
  Mac, le Lab et TakoTakt DS de l'app iPhone le font dans un même programme
  (`essais/deux_jeux` : un patch, un sample rendu, une prise, un kit, une
  boucle, donnés à une piste et entendus), pas encore les deux ROM sur une console ;
- dans l'app iPhone : le micro de l'iPhone (son niveau, ses gains, l'iPhone
  qui joue et enregistre à la fois), le toucher, le son.

## La box : un vieux téléphone Android

Un téléphone Android peut servir de box à la DS et à l'iPhone : son point
d'accès Wi-Fi, ouvert, en 2,4 GHz, et sur son écran, les appareils qui
y sont ; dès qu'un chef joue, ce qu'il joue (l'écran de scène), et chaque
jam gardé en fichier MIDI (la boîte noire). Essayé avec un Logicom Aero (Android 14 Go, puce Unisoc SC9863A, qui
ne fait que le 2,4 GHz) : une DS s'y connecte et répond en 3 à 6 ms.

**Le point d'accès, une fois, dans les Réglages** : Réseau et Internet ›
Point d'accès et partage de connexion › Point d'accès Wi-Fi : nom
**TakoTakt**, sécurité **Aucune**, « Désactiver le point d'accès
automatiquement » coupé ; dans « Plus de paramètres Hotspot », Confidentialité
› **MAC de l'appareil** (le point d'accès garde la même adresse). Une appli ne
peut pas écrire ces réglages : l'écran affiche « TakoTakt · ouvert ·
2,4 GHz » sans les lire.

**L'appli** (`box/`, sans Gradle : le SDK Android, son NDK et un JDK 17) :

```bash
outils/box.sh              # les essais sur le Mac, puis build/box/box.apk
outils/box.sh --installer  # et sur le téléphone branché (adb, débogage USB)
outils/box.sh --jams       # ramène les jams de la boîte noire dans ~/Music/TakoTakt
outils/box.sh --chef 40    # sans DS : un chef d'essai sur le téléphone, 40 s
outils/box.sh --miroir non # la box ne suit plus le chef (« oui » : de nouveau)
```

`--installer` l'installe et en fait l'écran d'accueil, lui permet d'allumer le
point d'accès (`appops … WRITE_SETTINGS allow` et `settings put global
hidden_api_policy 1` : l'allumage passe par `TetheringManager`, une API du
système), la sort de l'économie d'énergie, garde l'écran allumé tant que le
téléphone est branché, ôte le verrou de l'écran, coupe le Bluetooth (il
partage la radio 2,4 GHz du Wi-Fi) et la recherche de réseaux en fond, et
lui permet d'écrire dans Musique (les jams).

**L'écran** : en haut l'heure et la pile ; le réseau (allumé, éteint, combien
d'appareils) ; une carte pour la DS et une pour l'iPhone, même absents
(« en attente », avec le chemin pour les connecter), puis les autres
appareils. Chaque carte donne l'adresse en gros (celle de la DS est à taper
sur l'iPhone), le ping médian des 10 dernières secondes, les pings perdus, et
une courbe d'une minute (une barre par seconde, vert sous 20 ms, jaune sous
80 ms, rouge au-delà ou perdu). En bas, ce qu'il reste à faire (« DS :
Ensemble › Par la box › Mener », « iPhone : Ensemble › Par la box » et
l'adresse de la DS). En portrait tout en colonne ; couché, le réseau à
gauche et les cartes à droite. Toucher le réseau éteint le rallume ; un appui
long ouvre la page du point d'accès des Réglages ; le bouton Retour ne fait
rien. L'appli rallume seule le point d'accès s'il s'éteint (au démarrage du
téléphone, 3 s après l'écran d'accueil, puis toutes les 30 s au plus).

**Reconnaître les appareils.** Android 14 ne laisse pas une appli lire la
table ARP (les adresses MAC) : l'appli essaie tour à tour les adresses du
réseau par un ping (12 par seconde, 3 quand la DS et l'iPhone répondent),
puis pingue chaque appareil trouvé, elle-même (une prise ICMP « ping »
d'Android, le temps au dixième de ms) : la DS deux fois par seconde,
l'iPhone dix fois tant qu'une DS répond (voir plus bas), les autres une
fois. `/system/bin/ping` ne sert qu'à la durée de vie des réponses. La DS (lwIP de
DSWiFi) répond aux pings avec une durée de vie de 255, iOS, macOS et Android
avec 64. L'iPhone se reconnaît en mDNS (la question lui est posée à lui seul,
port 5353) : il dit son nom (« laz button ») et annonce la synchro Wi-Fi
d'iOS (`_apple-mobdev2._tcp`), que n'annonce pas un Mac. Là où la table ARP
est lisible, une MAC de Nintendo dit la DS et une MAC privée l'iPhone. Un
appareil sans réponse depuis 15 s est « hors ligne », oublié au bout de 2 min.

**L'iPhone tenu éveillé.** Un iPhone qui ne reçoit qu'un paquet par seconde
endort sa radio entre les balises du point d'accès : il répond en 60 à
140 ms. Dès qu'il en reçoit plusieurs par seconde, il la garde éveillée (au
bout de 3 à 4 s) et répond en 3,5 à 5 ms, autant que la DS. Pendant un
ensemble, les trames du chef (toutes les 20 ms) le tiennent éveillé ; mais
avant (rejoindre, miroir) et après une pause, il dort. La box le pingue donc
dix fois par seconde tant qu'une DS répond : sur le Logicom, de 80 ms à
4,4 ms. Sans DS, une fois par seconde : il dort, sa batterie dure.

**Les paquets « voix ».** Sur la DS, les prises de la session et de
l'ensemble marquent leurs paquets DSCP EF (`IP_TOS` 0xB8) ; sur l'iPhone,
elles sont de la voix interactive (`SO_NET_SERVICE_TYPE`,
`NET_SERVICE_TYPE_VO`), que le Wi-Fi d'Apple envoie par la file voix du
WMM. Un point d'accès qui suit le WMM les fait passer avant le reste quand
l'air est chargé. La DS (802.11b, sans WMM) envoie ses trames sans file ;
c'est le point d'accès qui peut les reclasser à leur DSCP en les renvoyant à
l'iPhone. Côté DS, la boucle lit le réseau chaque milliseconde (pendant le
dessin d'un écran, ~3 ms par image, un paquet attend) : 0,3 ms de plus en
moyenne ; le reste est la radio, en 802.11b à 2 Mbit/s.

### La box en miroir sourd

La box suit le chef comme le miroir de l'iPhone, sans en jouer le son. Tant
qu'aucun chef ne répond, elle dit bonjour, deux fois par seconde, sur le
port 5008 de chaque DS et chaque iPhone du réseau (celui qui ne mène pas
l'ignore) ; le premier qui répond par une trame de chef est suivi. Rien à
régler sur la DS : elle mène par la box (Réglages › Ensemble, Par la box,
Mener), et la box la rejoint d'elle-même ; elle apparaît dans ses membres
(« Box », un miroir).

Le protocole est celui de `source/coeur/ensemble.c`, tel quel, compilé pour
Android (le NDK, `box/jni`) : ses trames, le flot du miroir, ses reçus,
l'heure du chef apprise échange par échange. Ce qu'il demande au séquenceur
et au synthé pour jouer (`seq_miroir_jouer`, `seq_suivre`, `seq_appliquer`…)
est remplacé par `box/jni/spectateur.c`, qui le note : chaque décision avec
l'heure où on l'entend ici (l'heure du chef convertie, comme pour un
miroir), le projet, l'état du Live, le repère du chef. `jni.c` le donne à
Java (`Coeur.java`) ; `Miroir.java` fait le réseau ; `Scene.java` garde
chaque décision jusqu'à son heure, puis l'écran la montre et la boîte noire
la garde.

**Sourd.** Ses réponses le disent (le bit 2 de leur octet du miroir) : un
chef qui se tait tant qu'un miroir le suit (Son ici éteint) ne la compte
pas (`ens_nb_miroirs_sonores`). Une ROM d'avant ce bit la compte : si
l'iPhone part et que la box reste, la DS se tairait. Remettre la ROM sur la
R4.

**L'éteindre** : `outils/box.sh --miroir non` (l'extra « miroir » de son
lancement, gardé) ; elle ne rejoint plus aucun chef, l'écran reste celui du
réseau ; `--miroir oui` la remet.

**Ce qu'elle coûte au chef** : un membre de plus, donc une trame de plus
toutes les 20 ms et une copie du flot du miroir (quelques Ko/s en jouant) :
du temps de radio et de processeur sur la DS, pas mesurés.

### Le visualiseur

Dès qu'un chef est suivi, le téléphone passe en paysage et montre le
visualiseur (`Visualiseur.java`) : noir et blanc, rien que du gris sur le
noir, chaque élément dans sa figure, à l'heure où on l'entend, à chaque
image de l'écran.

- **Rythme** : une horloge de la mesure, seize places, trois anneaux (le
  kick au centre, la caisse, le charley dehors). Chaque frappe s'allume à
  sa place, d'autant plus fort qu'elle est forte, d'un cercle qui s'ouvre,
  et s'éteint en une mesure : on lit le motif de la batterie. Une aiguille
  fait le tour de la mesure ; le cœur bat au kick.
- **Harmonie** : les douze notes en cercle (do en haut). L'accord tenu y
  trace son polygone : un accord majeur, un mineur, une septième ont chacun
  leur forme ; l'accord d'avant s'efface derrière en 0,4 s. Son nom au
  centre. L'arpège y court en constellation (ses dernières notes reliées,
  éteintes en 1,4 s), plus loin du centre à chaque octave.
- **Mélodie** : une plume qui écrit son contour en paliers sur deux
  mesures, coupé par les silences ; chaque attaque y laisse un point, la
  note tenue une tête.
- **Basse** : une onde sur toute la largeur, d'autant plus longue que la
  note est grave (un do grave : deux ondes), qui gonfle à l'attaque et
  s'apaise au relâché.

En haut, le projet ; le tempo et la mesure. Un toucher passe à l'écran de
scène, un autre au réseau, un autre revient au visualiseur. Il tient une
cinquantaine d'images par seconde sur le Logicom, le chef d'essai tournant
sur le même téléphone.

### L'écran de scène

Un toucher sur le visualiseur montre l'écran de scène, trente fois par
seconde, à l'heure où on l'entend :

- le réseau en une ligne (le chef, les pings) ;
- le projet, et la boîte noire qui enregistre (« REC 3:21 · 412 », le
  nombre de notes) ;
- le tempo en gros, la mesure et le temps (« 14.2 »), quatre pastilles où
  s'allume le temps qu'on entend (le premier en rose), « joue » ou « à
  l'arrêt » ;
- la scène du Live et celle qui attend (« puis Refrain », « puis la fin ») ;
- l'accord qu'on entend en très gros, le suivant, et la progression, une
  case par accord, celle qui joue en rose ;
- une ligne par piste (Accords, Basse, Arpège, Mélodie), à ses teintes, qui
  s'allume à chaque note et s'éteint en 0,4 s, avec ses notes tenues
  (« D3 F#3 A3 ») ; la batterie, trois fûts qui s'allument à chaque frappe,
  plus fort quand elle est forte.

Couché, sur deux colonnes : le tempo à gauche, l'accord et les pistes à
droite. Toucher l'écran montre le réseau, un autre toucher le visualiseur ;
sans chef, le réseau revient seul.

### La boîte noire

Chaque jam du chef, de son départ à son arrêt, devient un fichier MIDI sans
rien demander : `Musique/TakoTakt/2026-12-21_21-35_jam_du_soir.mid` (la
date, l'heure, le projet en snake_case ; `_2` s'il existe). Format 1, 480
divisions par noire : le tempo (et ses changements), 4/4, le nom du projet,
puis une piste par piste qui a joué (Accords, Basse, Arpège, Mélodie) et la
batterie (kick, caisse et charley : C1, D1 et F#1, une triple croche chacun),
sur leurs canaux du projet. Les notes sont en temps musical : chaque position
du chef (une impulsion du séquenceur et l'heure où on l'entend) ancre la
mesure, et le fichier commence au premier temps de la mesure de la première
note ; dans Logic ou Ableton, il tombe sur la grille. Trois pièges : le
séquenceur décide sa position après chaque impulsion, son compte déjà
avancé (`Q.tick++` puis `montrer_position`) : elle dit l'impulsion suivante,
la box en ôte une ; une frappe est datée de sa trame dans le bloc du son
(son décalage), les notes et la position du début du bloc : la boîte noire
prend la frappe au début de son bloc (au plus 1 ms plus tôt) ; et cette
frappe peut alors tomber 1 ns avant le repère de son impulsion (les
arrondis) : un repère jusqu'à 0,5 ms après l'événement compte encore (sinon,
celui d'avant et son tempo font l'erreur d'un bloc, une division). Un jam
de moins de 3 s ne se garde pas. Un arrêt se garde une
seconde après (les derniers relâchés), un chef perdu aussitôt ; un jam sans
note ne se garde pas. `outils/box.sh --jams [dossier]` les ramène sur le Mac.

### Essayer sans DS

`outils/box.sh --chef [secondes]` compile `box/essais/chef_essai.c` pour le
téléphone et l'y lance : un chef d'`ensemble.c` qui joue la progression de
la démo à 120 BPM (l'accord à chaque mesure, la basse à chaque temps,
l'arpège en doubles croches, une mélodie en croches, la batterie), décide
62 ms en avance et date comme le séquenceur (une position par impulsion,
les décisions au début du bloc du son, les frappes dans le bloc), et
s'arrête 5 s avant la fin. L'appli le suit à 127.0.0.1 (l'extra
« chef » de son lancement).

### Les essais

`outils/box.sh` les lance avant de fabriquer l'appli :
`box/essais/EssaiAppareils.java` (la table ARP, les pings et leur cadence,
les questions et réponses mDNS, la sorte de chaque appareil, les cartes de
l'écran), `box/essais/EssaiJam.java` (les décisions faites à leur heure,
dans l'ordre, l'oubli et le relâché ; un jam en MIDI relu événement par
événement : divisions, tempo et ses changements, canaux, notes redites,
frappes ; la boîte noire du départ à l'arrêt, deux jams à la même minute, un
jam sans note) et `box/essais/essai_spectateur.c` (la box contre un chef
d'`ensemble.c` à l'heure décalée de 7 s : bonjour sourd, l'heure du chef,
l'état entier, le projet et son changement, le Live, cinq décisions dont
une note entendue à moins de 1 ms de son heure, le chef muet puis revenu).
Pour revenir en arrière sur le téléphone : une appli du système retirée
revient par `adb shell cmd package install-existing <paquet>`.

## Jouer

Tout se fait au stylet ; les touches font la même chose plus vite.

| Touche | Action |
|---|---|
| START | lecture / arrêt (aussi le bouton ▶ en bas à droite). En Live : la scène choisie ; en lecture, l'arrêt au premier temps de la mesure suivante (encore : tout de suite). Dans un ensemble, la DS qui suit le demande au chef |
| R | Compo ⇄ Live (au stylet : R ⇅, dans la barre d'onglets). Tenu, l'autre mode le temps de le tenir : relâché (ou l'écran touché pendant), on revient |
| L | onglet suivant du mode (au relâcher) |
| L tenu + toucher | l'autre geste. Compo : une pastille ou un fût se coupe ou se rétablit au premier temps de la mesure suivante, d'un seul toucher, sans être choisi ; page Son, ‹ › sautent d'une famille de sons à l'autre. Live : un pad, une tranche ou Revenir, tout de suite plutôt qu'à la mesure |
| SELECT | piste suivante (batterie comprise). En miroir, tenu une seconde : quitter le miroir |
| Croix | aller d'un élément à l'autre ; au bord d'une page de pas, la page voisine. En Live : ← rejoue la scène, → la suivante |
| A | activer : allumer un pas, choisir, appuyer |
| A tenu + croix | régler : ← → ±1, ↑ ↓ ±10 (la longueur : ±16, une page). Sur un pas de mélodie : ↑ ↓ la note dans la gamme, ← → l'octave ; de batterie : ← → la vélocité, ↑ ↓ la chance |
| B | éteindre le pas choisi ; retour (la vue des sons se referme). En Live, tenu : Écho |
| X | couper / rétablir la piste. En Live, tenu : Roulement |
| Y | écouter (page Son : tenir Y joue un C ; batterie : le fût choisi). En Live, tenu : Break |

Au stylet : toucher un pas l'allume ou l'éteint ; glisser verticalement sur un
pas change sa note ; glisser sur une case de réglage la change (vers la droite
ou vers le haut : plus) ; toucher une case à choix court passe au choix
suivant ; toucher un accord le fait entendre, glisser dessus change son
octave ; toucher la pastille de la piste déjà choisie la coupe, ou la
rétablit (pages Pas et Son), et de même pour le fût déjà choisi. En Compo,
aucune cible ne fait moins de 24 × 22 pixels (6 mm), sous-pages comprises
(Réseaux, le clavier) : un essai d'interface le vérifie, page par page.

**Les pages de pas.** Une piste (et la batterie) a de 1 à 64 pas, montrés
par pages de 16, une mesure. Sous les pas, à droite, des cases de 24 × 22 :

- **1 à 4** : les pages de la piste. La page vue est pleine, de la couleur
  de la piste ; celle qui joue porte un point blanc qui avance avec la tête
  de lecture. La toucher, c'est y aller (le pas choisi garde sa place dans
  la page). Les deux écrans montrent toujours la même page.
- **+** : la page d'après, tant qu'il y en a moins de quatre. La toucher
  allonge la piste d'une page et y va. Si les pas ajoutés sont tous éteints,
  ils reprennent le motif (le pas 17 est le pas 1, etc.) : la piste sonne
  comme avant, il reste à la varier. Des pas déjà écrits là (une longueur
  raccourcie puis rallongée) restent tels quels. La case Longueur (segment
  Piste) règle la longueur au pas près, sans rien recopier.
- **Suivre** : en lecture, la page vue suit celle qui joue (au départ). Aller
  soi-même à une autre page (la toucher, ou la croix au bord d'une page)
  l'arrête : la page reste là où on écrit pendant que la lecture continue
  (« La page reste, la lecture continue »). Toucher la page qui joue, celle
  au point blanc, la fait suivre de nouveau (« La page suit la lecture »). La page ne tourne
  pas pendant qu'on touche l'écran ou qu'on tient A.

Une autre piste choisie, ou une longueur raccourcie : la page vue revient
dans la longueur. Un pas allumé dessine sa durée jusque dans la page
suivante ; à l'écran du haut, une note de la page d'avant y entre par la
gauche.

**Couper en jouant** : tenir L (l'index gauche) et toucher les pastilles et
les fûts à couper ou à rétablir, autant qu'on veut, un toucher chacun. En
lecture, chacun prend un cadre citron (la couleur de l'attente) et attend : tous se font ensemble au
premier temps de la mesure suivante, avant ses notes. Retoucher un élément
encadré annule son attente ; à l'arrêt, ou si la lecture s'arrête, tout se
fait aussitôt. Tout de suite : toucher la pastille de la piste déjà choisie
(ou le fût déjà choisi). Relâché après avoir servi, L ne change pas
d'onglet. (R le faisait tout de suite ; R change maintenant de mode.)

**L'écran du haut** est un afficheur, sur un fond plus noir ; il suit la page
du bas :

- en tête, toujours, une barre d'une ligne : lecture ou arrêt, le tempo et la
  position (mesure.temps.pas), l'horloge (INT ou EXT ; dans un ensemble,
  CHEF ou SUIT), le Wi-Fi et le MIDI
  (vert : connecté ; citron : en cours ; rouge : en défaut), la charge du
  processeur (en rouge au-delà de 85 % ou après un décrochage du son) ;
- en pied, toujours (14 pixels) : les voix, une case par voix permise, de la
  couleur de la piste qui la tient (« 5/12 voix », en citron quand le
  garde-fou en a retiré ; avec un seul instrument, quatorze cases plus
  serrées ; au processeur maximum de l'iPhone, 32 traits fins, et le nombre
  seul, sans « /32 », au-delà de neuf voix), les
  niveaux de sortie gauche et droite (16
  segments), et à droite, juste au-dessus de la gâchette R, le mode : R,
  puis une pastille COMPO | LIVE, la moitié du mode allumée (l'accent en
  Compo, le blanc en Live). Les
  messages y passent un moment, sur toute la largeur, de la couleur de leur sens : vert, fait
  (« « Final » enregistré », « Basse rétablie ») ; citron, une question ou
  une attente (« Appuie encore », « coupée à la mesure ») ; rouge, un échec ;
- **Pas** : la piste choisie en piano-roll agrandi, des bandes par temps,
  des notes en relief, plus claires quand plus fortes (les notes que joue
  chaque pas, accords et arpèges compris, l'arpège tel qu'il continue sur un
  accord de plusieurs mesures), la tête de lecture en blanc, sur la page de
  16 pas de l'écran du bas. Dessous, la
  bande des accords : quatre mesures autour de la tête (à l'arrêt, celles de
  l'accord choisi), aux noms entiers avec leur degré (un nom trop long pour
  sa case s'écrit plus petit, puis réduit à la fondamentale ; jamais coupé),
  et la boucle entière en miniature, ce que montre la bande marqué d'un
  crochet. La batterie : ses trois fûts sur les 16 pas de la page vue,
  colonne sur colonne avec les pas du bas, chaque pas à la hauteur de sa
  vélocité (en contour : une chance sous 100 % ; en deux ou trois barres :
  ses frappes), le fût choisi en clair, le
  pas choisi marqué, la tête de lecture en blanc ; à gauche, un voyant par
  fût, allumé tant qu'il sonne, son nom (barré de rouge s'il est coupé) et
  son son ;
- **Accords** : l'accord choisi en grand avec son degré, sa durée (en temps
  et en mesures), ses intervalles en pastilles et leurs noms, ses notes sur
  un clavier de trois octaves aux touches en relief (à sa gauche, la note de
  sa première touche), et les accords qui le suivent souvent dans sa
  tonalité. En lecture, c'est l'accord qui joue ; un accord touché ou réglé
  s'y montre à sa place jusqu'au changement d'accord suivant ;
- **Son** : quatre panneaux, oscillateurs (leurs formes), filtre (sa
  réponse, la coupure), enveloppes (celle qu'on règle, pleine ; les autres que
  le son entend, derrière), LFO (la forme de celui qu'on règle, ses quatre
  destinations ; l'autre derrière) ; celui du groupe choisi en bas est éclairé de la
  couleur de la piste. Pour la batterie, la forme du son calculé du fût
  choisi sur toute sa durée, son son entre ses voisins, et ses cinq valeurs (celle
  que règle le curseur en bas éclairée) ;
- **Réglages** : la chaîne Wi-Fi → Mac → session, un nœud chacun avec son
  état ; l'horloge et le MIDI (compteurs) en cartes, le dernier message MIDI
  reçu ou envoyé, et la charge par poste (son, écran, réseau, libre) avec
  les décrochages et les voix permises.

### Les réglages d'un son

Huit cases par page. Une case **en gris** est un réglage que ce son n'entend
pas, tel qu'il est (l'indice de FM hors de la FM, l'écart d'un unisson éteint, une
enveloppe sans effet) : elle se règle quand même. Un toucher passe au choix
suivant d'une forme, d'un filtre, d'un mode ; glisser règle.

- **Osc** : les deux oscillateurs, l'écart du second (demi-tons, désaccord), leur
  mélange, la glisse, le jeu. La sixième case est **ce qui sert à ce son** : le
  sub ; la largeur, si un oscillateur est un carré ; l'indice, en FM.
- **Filtre** : sa forme (Bas, Bande, Haut, **Bas 24**, deux fois plus raide,
  **Creux**, qui n'ôte que la coupure), la coupure, la résonance, ce qu'y font
  l'enveloppe, le clavier (Suivi) et la vélocité, la saturation et le bruit. La
  saturation et le bruit **montent doucement** : aucun cran ne saute (la
  saturation part d'un son presque intact ; le bruit est à −55 dB à 10, −15 dB à
  64). Jusqu'à la version 9 des projets, ils montaient tout droit, et leur
  premier cran s'entendait d'un coup ; un son d'avant y est converti, et sonne
  pareil.
- **Env** : trois enveloppes, à gauche **Volume**, **Filtre**, **Hauteur**, et les
  mêmes huit cases pour chacune : Attaque, Déclin, Maintien, Relâche ; **Tenue**
  (le temps qu'elle reste en haut avant le déclin), **Courbe** (vers le haut,
  ronde : elle garde du corps avant de tomber ; vers le bas, sèche : elle tombe
  d'abord), Vélo. et ce qu'elle fait : le volume du son, l'effet sur le filtre,
  l'effet sur la hauteur (±48 demi-tons ; en Sync, celle de l'osc 2 seul, et
  l'onglet s'appelle Sync ; en FM, l'indice, et il s'appelle FM). Un point sous
  un nom : le son s'en sert.
- **LFO** : deux, **LFO 1** et **LFO 2**, pareils. En haut, comment il tourne : sa
  forme (triangle, carré, scie, hasard, sinus, **Rampe**, qui monte, **Dérive**, un
  hasard lissé, **Pompe**, qui tombe d'un coup et remonte), sa vitesse, ou
  son **Tempo** (de 4 mesures à 1/32, pointées et triolets compris ; en lecture, il
  tombe sur les pas), et son **Départ** : libre, à chaque note, ou en fondu d'entrée (de 20 ms à
  10 s, un vibrato qui vient). En bas, ce qu'il mène : la hauteur, le filtre, le
  volume, et selon le son la largeur, l'indice de FM ou le pano. Pompe, à 1/4,
  sur le volume : le son s'écarte à chaque temps, comme sous un kick.
- **Plus** : **Timbre** (le mode : Mix, Sync : l'osc 2 repart à chaque cycle de
  l'osc 1 ; FM : l'osc 2 module la phase d'une sinusoïde ; Anneau : leur produit,
  que dose Mix 1·2 ; l'indice de FM ; la largeur des carrés ; **Lo-fi**, moins de
  bits et moins de trames ; le sub et son type, carré ou sinus, une octave ou deux
  sous l'osc 1 ; le type de la saturation, **Douce**, **Dure** ou **Pli**, qui
  replie l'onde ; **Claque**, la part du bruit qui suit l'enveloppe du filtre) et
  **Voix** (l'unisson, de 1 à 4 voix par note, leur écart jusqu'à 50 centièmes,
  leur étalement ; **Dérive**, chaque note un peu à côté, 30 centièmes au plus ;
  Départ calé, toutes les notes la même attaque ; le volume, le pano, l'écho).

Ce qu'ils coûtent (banc dans melonDS, le 28 décembre 2026) : une voix prend 2,9 à 4,8 %
du processeur, comme avant ; Bas 24 en ajoute 1,3, la saturation (Douce ou Pli) et Lo-fi 0,8 chacun, l'enveloppe
de la hauteur 0,1 à 0,2 ; les deux LFO, 0,5 en tout, quel que soit le nombre de voix. La démo
telle quelle : 76 % en tout, 78 au pire, 12 voix, aucun décrochage.

L'onglet choisi, touché de nouveau, passe à sa page suivante ; chacun retient la
sienne. TakoTakt Lab joue tous ces réglages et garde ceux d'un son qu'il ouvre ; il
n'a pas de page pour ceux de la version 10, sauf les formes de LFO et de filtre.

Les notes s'écrivent en lettres (MIDI 60 = C3 ; accords « Am7 », « Fmaj7 »).
Un nom de note ne s'affiche que là où il sert : la case Note d'un pas, la
fondamentale et la tonalité, l'octave des claviers (à côté d'eux), celles du
piano-roll et le journal MIDI. Les pas et les touches n'en portent pas.

**Les pages du bas** sont une façade : en haut, les pistes (ou les sections
des Réglages) sur un rail de 22 pixels ; les réglages en panneaux à
colonnes, chacun son nom, sa valeur et son unité, une jauge fine (en
segments pour un choix court, depuis le centre pour un réglage qui va des
deux côtés). En Compo, un seul panneau à la fois, plus haut (42 pixels), la
valeur en grand : celui de ce qu'on a choisi (le pas ou la piste, l'accord
ou la tonalité). Les Réglages gardent leurs titres de groupe en capitales
(HORLOGE, ÉCHO ET SORTIE…). L'élément choisi à la croix porte un contour
blanc, partout. En bas,
la barre d'onglets : les quatre onglets du mode (44 pixels de large ; un
voyant de la couleur d'accent sur la page choisie, blanc en Live), R ⇅ pour
changer de mode, et le bouton de lecture, vert en lecture (citron en Live
quand l'arrêt attend la mesure). Les pages de Compo sont décrites ici ;
celles de Live, plus bas.

- **Pas** : une page de 16 pas de la piste choisie, de 29 × 27 pixels,
  groupés par temps (quatre pas) : le numéro en haut, la note d'un pas de
  mélodie (le choix d'un pas de basse) en bas, un « ? » quand sa chance est
  sous 100 % ; un pas allumé dessine sa durée sur les suivants. Dessous, deux
  segments, PAS (et le numéro du pas choisi) | PISTE, et les pages à droite.
  Puis un seul panneau : celui du pas (note, vélocité, durée, chance) ou, par
  le segment Piste, celui de la piste (longueur, octave, égrenage ou sens
  d'arpège, étendue, canal, sortie), avec Effacer à la place des pages
  (toucher deux fois : les pas de la piste, toutes pages). La batterie, une
  boîte à rythmes : un fût à la fois, en pas aussi grands que ceux des
  pistes, l'écran du haut montrant les trois. La hauteur de la barre d'un
  pas dit sa vélocité ; en contour, sa chance est sous 100 % ; en deux ou
  trois barres, il frappe deux ou trois fois. Les fûts sont
  des segments sous les pas (Kick | Caisse | Charley) : toucher un fût le
  choisit ; le retoucher le coupe ou le rétablit (son nom se barre de rouge,
  ses pas passent en gris). Ici, la batterie se tait quand on l'écrit (pas
  touché ou réglé, segment), pour la programmer en jouant sans frappe de
  trop : Y fait entendre le fût choisi. Puis un panneau : la
  vélocité, la chance et les frappes du pas choisi (×1, ×2 ou ×3, trois
  segments à toucher : à ×2 le pas frappe deux triples croches, à ×3 trois
  fois ; avec du swing, elles se partagent le pas tel qu'il dure), la
  longueur de la batterie ; la corbeille à côté efface les pas du fût
  choisi (deux fois).
- **Accords** : en haut, la tonalité, un bouton (« A mineur ») : touché, le
  panneau du bas montre en grand la tonalité et la gamme à la place de
  l'accord (le retoucher, ou changer de page, rend l'accord) ; puis
  **Lier** (LINK sur la nouvelle interface), apprendre (●), insérer,
  supprimer. Lier place l'accord choisi au plus près de celui d'avant (le
  premier : du dernier) : il change son renversement, son octave et passe
  en « + Basse », jamais sa fondamentale ni sa qualité ; on l'entend, puis
  le suivant est choisi. Appuyer plusieurs fois parcourt donc toute la
  suite. La progression (toucher un accord le
  choisit et le fait entendre ; glisser dessus, vers le haut ou le bas,
  change son octave ; la case « + » ajoute un accord), les degrés de la
  tonalité (« 7e » pour les septièmes), puis un panneau de cinq réglages de
  l'accord choisi : fondamentale, qualité, renversement, voicing, durée.
- **Son** : le préréglage (‹ ›, sa famille : nappe, basse, clavier, solo,
  cloche, percu., bruitage ; L tenu + ‹ › : le premier son de la famille
  suivante, ou de celle d'avant ; après les bruitages, la carte : les
  réglages faits dans TakoTakt Lab), puis six onglets : les 68 réglages du synthé de
  la piste en 5 groupes (Osc, Filtre, Env, LFO, Plus : « Les réglages d'un
  son », plus bas), en deux panneaux de quatre, et ♪, un piano de deux octaves en grand, aux touches en relief,
  pour essayer le son, avec son octave (− et +) ; l'onglet choisi souligné
  de la couleur de la piste. Toucher le nom du son (▾) ouvre la vue des
  sons à la place des onglets : huit sons par page, en deux colonnes, celui
  de la piste dans sa couleur, la famille au premier de chacune ; ‹ › en
  tournent les pages (« Sons 3 / 10 ») ; les dernières sont la famille
  *Carte* (‹ depuis la première y mène). Un son touché sonne tant qu'on le
  tient (le C le plus grave du piano) ; touché de nouveau, il devient celui de
  la piste ; une
  autre piste montre la page de son son. Le nom (▴), B ou un autre onglet
  la referment. Les voix d'un unisson se prennent dans les 12 (ou 14) : en
  unisson de 3, quatre notes à la fois au plus. La batterie : un fût à la
  fois, comme sa page Pas ; l'afficheur montre le fût choisi (la forme de son
  son, ses voisins, ses cinq valeurs). Les fûts en segments (Kick |
  Caisse | Charley : toucher, le choisir et l'entendre ; le fût déjà choisi,
  le couper ou le rétablir ; L tenu : à la mesure suivante), puis la ligne
  de son son, celle des autres pistes : ‹ et › passent à celui d'avant ou
  d'après, recalculé puis entendu (L tenu : à la famille d'à côté), et le nom
  ouvre la vue des sons à sa page : quatre pages de huit pour ses modèles,
  puis celles de la carte, où il prend un sample (le bouton Sample y va tout
  droit) ; un toucher donne le son et le fait entendre, B ou le nom referme.
  Puis son timbre
  (Accord, Déclin, Timbre), son volume, son envoi vers l'écho, et Couper
  (rouge, « Coupé », quand il l'est, les jauges en gris ; citron quand il
  attend la mesure ; L tenu : à la mesure suivante). Avec un seul
  instrument, la batterie garde ses sons.
- **Réglages** : Lecture (tempo, swing, horloge, écho, volume, casque, sons :
  par piste ou un seul ; avec un seul, la page Son règle l'instrument, le son
  d'Accords, quelle que soit la piste choisie), Pistes (canal,
  sortie synthé / MIDI / les deux, muet, des cinq pistes, batterie
  comprise), MIDI (Wi-Fi, adresse et port
  de la session du Mac, la session, « Wi-Fi fixe » en interrupteur ;
  Réseaux : Retour, Couper et Chercher en haut, les réglages Wi-Fi de la
  console (WFC), puis quatre réseaux trouvés au plus, ceux seulement que la
  console peut rejoindre (ouverts, ou réglés en WFC, et qu'elle sait parler :
  le 802.11b), chacun avec sa force et un badge : ouvert, ou sa protection et
  un cadenas),
  Projet
  (le projet en cours, la liste des projets de la carte en rangées de 22 ;
  Enregistrer, Ouvrir, Copie… sous un autre nom, Mac, qui l'envoie à TakoTakt
  Atelier par le Wi-Fi, et ⋯, qui montre à leur place Nouveau, Démo, Du Mac
  (en attendre un de lui), Renommer, Supprimer ; ⋯ encore, ou une autre page, les rend), Écran (la couleur d'accent),
  Rendus (sur l'iPhone : voir « Le sampler »),
  Ensemble (mener, rejoindre, quitter, par la box ou non ; par la box, le
  miroir ; l'adresse du chef ; les chefs trouvés, les membres ; le chef
  envoie son projet, un membre ouvre, garde ou ignore celui reçu ; le chef
  par la box, Son ici).
  Le clavier à l'écran : Annuler et Valider en haut (pour une scène,
  Supprimer la scène entre les deux), le nom, puis des touches de 24 × 24 en
  relief (une tous les 25 pixels) : AZERTY, Maj, accents (123 éô) ; 23
  caractères au plus (un nom trop large pour le titre s'écrit plus petit).

**Live** joue le morceau en set, au doigt ; le bas y est aussi noir que
l'afficheur. Le déroulé : préparer ses scènes (Scènes), START lance la
scène choisie, Suivante enchaîne, les pads et les gestes varient, Suivante
sur la dernière scène finit.

- **Le set** : huit scènes au plus. Une scène dit ce qui joue (les quatre
  pistes, la batterie, ses trois fûts) et la longueur de son cycle (1 à 64
  mesures). Elle tourne en boucle jusqu'à ce qu'une autre parte, toujours au
  premier temps d'une mesure, avant ses notes : la mesure suivante, aux 4
  mesures de la scène qui joue, ou à la fin de son cycle (Scènes, en haut à
  droite). Partir, c'est donner aux pistes et aux fûts ce que la scène joue
  (les coupures qui attendaient se font d'abord) ; les pistes, elles,
  continuent leurs pas et la progression ses accords. Les écrans changent de
  scène quand on l'entend (avec l'avance du MIDI, 62 ms après la décision).
- **Jouer** : Rejouer (←) et, en grand, Suivante (→) : la scène d'après et
  quand elle partirait. Touchée, elle attend (citron, « dans 2 temps ») ;
  touchée encore, elle s'annule. Sur la dernière scène, c'est la fin du set :
  plus aucune note dès le premier temps, puis l'arrêt, et la première scène
  se remet en place. Rejouer fait repartir la scène au début de son cycle,
  telle qu'elle est gardée. Huit pads : les quatre pistes, la batterie, le
  kick, la caisse, le charley. Un pad s'éclaire quand sa cible sonne, et
  montre les 16 pas de la page qui joue, la tête en blanc ; hors de la
  scène, il est sombre ; coupé alors que la scène le joue, barré de rouge
  (« COUPÉE »). Le toucher le coupe ou le rétablit au premier temps de la
  mesure suivante (« DANS 3 », cadre citron), L tenu : tout de suite ; le
  tenir 0,4 s, c'est le solo : lui seul joue, même coupé, le temps de le
  tenir. Quand une scène attend, les pads disent ce qu'elle changera
  (« ENTRE », « SORT »). Dessous : Revenir à la scène (ses écarts, comptés,
  se défont à la mesure ; L tenu : tout de suite) et Garder dans la scène
  (ce qui jouera à la mesure suivante devient la scène).
- **Scènes** : le tempo (− et +, glisser sur sa valeur, ou Taper : l'écart
  moyen des dernières frappes, cinq au plus ; une pause de deux secondes
  recommence), quand une scène part (1 mes., 4 mes., Fin), puis les scènes
  en cartes : leur numéro, ce qu'elles jouent (un point par piste), leur
  nom, leur cycle ; celle qui joue en clair, celle qui attend encadrée de
  citron, celle qu'on a choisie de blanc. Toucher une scène la choisit (à
  l'arrêt, elle se met en place) ; la retoucher en lecture la lance, à son
  départ. Une case « + » ajoute une scène, qui garde ce qui joue. Dessous,
  la scène choisie : son cycle (‹ › : 1, 2, 4, 8, 12, 16, 24, 32, 48 ou 64
  mesures), Garder ici (ce qui jouera à la mesure suivante), Renommer (le
  clavier, 11 octets ; Supprimer la scène y est aussi, à toucher deux fois,
  à l'arrêt : le set garde au moins une scène).
- **Gestes** : le filtre en XY, sur les pistes choisies dessous (Accords
  et Arpège au départ) : vers la droite la coupure s'ouvre (jusqu'à ±50),
  vers le haut la résonance monte (jusqu'à ±77), par-dessus leur son, sans
  changer le projet ; lâché, il revient au centre en quelques images. Break
  (Y tenu) coupe le kick et la basse tout de suite ; lâché, ils reviennent
  au premier temps de la mesure suivante (ce qui était déjà coupé le
  reste) ; l'afficheur le dit en grand (« Lâche sur le 1 », les temps de la
  mesure). Roulement (X tenu) : la caisse à chaque double croche, de 50 à
  127 de vélocité, même coupée ou hors de la scène. Écho (B tenu) : l'envoi
  d'écho des pistes choisies au plus fort. Quand une piste joue par grains, la
  page se serre et gagne un second carré et deux gestes (voir « Le sampler »).
- **Mixage** : six tranches, les quatre pistes, toute la batterie et le
  général. L'écho (pour le général, le niveau de l'écho) à glisser sur sa
  pilule, le volume sur sa course (le curseur suit le doigt), et Couper (à
  la mesure ; L tenu : tout de suite ; « Hors » quand la piste n'est pas dans
  la scène). Le volume et l'écho d'une piste sont ceux de son son (Son ›
  LFO) ; ceux de toute la batterie sont nouveaux : ils s'appliquent à chaque
  frappe, par-dessus ceux de chaque fût (100 : tels quels ; aucun calcul de
  plus par échantillon). Le général montre aussi les niveaux de sortie.
- **L'afficheur** de Live est un tableau de bord : la scène (son numéro,
  « MODIFIÉE » quand ce qui jouera n'est pas elle, son nom, sa mesure dans
  le cycle, le cycle en segments ; à l'arrêt, « PRÊTE » et sa longueur), ce
  qui vient ensuite et quand, l'accord avec son degré, le suivant et dans
  combien de temps, le set entier (la scène qui joue en clair, la tête à sa
  place dans le cycle) et ce qui joue (en solo, lui seul).

Avec l'horloge externe, c'est le Mac qui lance (START n'y fait rien) ; les
scènes partent sur ses mesures, et la fin du set arrête la DS, pas le Mac.
Dans un ensemble, c'est le chef : START d'une DS qui suit lui demande de
lancer ou d'arrêter, et son tempo reste celui du chef (boutons et Taper
compris) ; chaque DS joue son propre set.

**La couleur d'accent** se choisit dans Réglages › Écran, en quatre cartes :
rose (par défaut), lilas, menthe ou citron. Elle colore l'interface (le
voyant de la page, le bouton principal, les jauges des Accords et des
Réglages) et la piste Accords ; les autres pistes gardent le bleu, le vert,
le violet et le cyan de TakoTakt, sauf celle qui prendrait la teinte de
l'accent : en lilas, la Mélodie passe en rose ; en menthe, l'Arpège passe en
lilas et la Mélodie en rose. Le choix redessine les deux écrans et se garde
sur la carte (`reglages.bin`), pour tous les projets ; des réglages d'avant
démarrent en rose. Sous les cartes, sur la DS, *Ouvrir* passe à TakoTakt Lab
(« Passer d'un jeu à l'autre »). Toutes les teintes sont sur la grille 15 bits de la DS :
des fonds « encre » (des gris à peine bleutés), ni dégradé ni transparence.

**La charge du processeur** est mesurée à l'horloge du bus (33,5 MHz), par
poste : le son (dans le remplissage du flux), l'écran, le réseau, et le temps
libre (l'attente de l'image suivante). Un décrochage est compté quand le flux
du son a failli se vider. Pendant un long dessin, le son est rempli avant
chaque zone redessinée : un changement de page ne le coupe pas.

**Le garde-fou** : toutes les demi-secondes, s'il reste moins de 12 % de temps
libre alors que le son en prend plus d'un tiers (ou après un décrochage), le
synthé s'autorise une voix de moins (deux après un décrochage), jamais moins
de 4 ; la voix en trop la plus faible se tait en une milliseconde. Avec plus
de 28 % de temps libre, il en reprend une. Le nombre de voix permises est au
pied de l'écran du haut (« /12 voix », en citron quand le garde-fou en a
retiré) et dans la carte du processeur des Réglages.

**Le processeur** : Réglages › Lecture › **Processeur**, gardé dans les
réglages de la machine (chacune le sien : la DS et l'iPhone ne se le
prennent pas), les voix qu'il donne à droite :

- *Léger* : 8 voix (10 avec un seul instrument). Moins de calcul, plus de
  marge contre les décrochages : quand la DS mène un miroir, par exemple ;
- *Normal* : 12 voix (14), réglées pour rester sous 80 % du processeur de
  la DS. Celui de la DS au départ ;
- *Max*, sur l'iPhone seulement, et son réglage au départ : 32 voix, et
  chaque voix calculée plus finement (voir « Sur l'iPhone, sans émulateur »).

Changé en jouant, les voix en trop se taisent en un bloc ; le garde-fou ne
dépasse pas celles du réglage. Des réglages venus de l'iPhone (Max) donnent
à la DS le sien.

**Ce que coûte une voix** (banc du moteur, `make BANC=1`, dans melonDS 1.1, en
part du processeur) : 2,9 % pour deux scies, 3,1 % en FM, 3,2 % en
passe-haut, 3,5 % en synchro, 3,4 % en sinus, 3,7 % en anneau, 3,8 % avec du
bruit et la saturation, 4,5 % pour une scie et un carré, 4,8 % pour deux
carrés étroits ou avec le sous-oscillateur et la saturation. Un sample :
2,9 % en mono, 4,8 % en stéréo (deux fois le filtre). Dès qu'un son
joue, l'écho, le mélange et la sortie en prennent 9 %. Quatorze voix de
deux scies : 49,6 %, moins que douze avant ce moteur (54 %). La batterie :
10,4 % avec trois fûts qui sonnent sans cesse (l'écho compris), soit 0,8 %
par fût, 1,1 % quand il est envoyé à l'écho ; 4 voix du « Pad chaud » et
les trois fûts envoyés à l'écho : 23,7 % en stéréo, 25,1 % en son + clic,
25,0 % en séparé (la batterie y est sèche ; 22,6 % avant les fûts en samples,
sa batterie n'y est plus dans la mémoire rapide) ; le calcul du plus long son (le
kick à 0,8 s), 50 ms (41,9 relevés autrefois, 52 au même banc avant ces
changements : melonDS varie). Il en prenait 71,3
quand le fichier était compilé en Thumb, où chaque produit de 64 bits
appelait une fonction de bibliothèque (`__aeabi_lmul`) : il est en ARM
(`batterie.arm.c`), où c'est une instruction (SMULL).

D'où 12 voix pour quatre sons et 14 pour un seul instrument (8 et 12 avant).
Seize ont été essayées : la démo en un seul instrument prenait alors 78 à
79 % sur la page Réglages et 83 à 85 % sur la page Pas, et après des
changements de page rapides le garde-fou retirait une voix et la gardait.
Au même banc, avant : 3,5 % pour deux scies, 4,3 % en sinus, 3,6 % en FM,
5 % pour deux carrés, et 12 % pour l'écho, le mélange et la sortie. Ce qui
a changé, au même son au bit près (la sortie de 485 réglages, préréglages,
formes, modes, casques, comparée avant et après sur le Mac) :

- les deux oscillateurs en Mix (scie, triangle, sinus) sont calculés dans
  une seule boucle, sans écrire puis relire le premier. Pas avec un carré :
  ses deux sauts et sa largeur ne tiennent plus dans les registres, deux
  boucles vont plus vite (mesuré) ;
- la sortie n'appelle plus la division de la saturation douce dans sa
  boucle : l'appel lui prenait la moitié de ses registres, une dizaine de
  valeurs relues sur la pile à chaque trame (4,4 % → 2,4 %). Elle écrit le
  bloc tel quel ; une seconde boucle l'adoucit s'il a dépassé le seuil, et
  la crête se déduit du plus fort ;
- l'écho garde la gauche et la droite dans un seul mot, lit et écrit par
  pointeurs tant que le bloc ne fait pas le tour du tampon, et ne compte
  plus ses trames muettes une à une ;
- les voix, la table du sinus et celle du filtre sont en mémoire rapide
  (DTCM, `RAPIDE` de `commun.h` : un cycle par accès ; sa part pour les
  données passe de 4 à 6 Ko, `Makefile`) ;
- une voix garde son avance de phase tant que sa hauteur ne bouge pas, et
  les coefficients du filtre divisent par la réciproque (une table et un
  pas de Newton, juste pour chaque dénominateur possible) au lieu de la
  division de la bibliothèque ;
- le filtre et le gain multiplient par des coefficients de 16 bits (une
  instruction SMULWB de l'ARM9 au lieu de trois), les corrections des sauts
  d'onde ne se calculent qu'à leur voisinage (une scie coûtait 4,6 % avant
  ce premier changement).

Dérouler les boucles par deux a été essayé : plus lent, faute de registres.

Le lecteur de sample n'a rien ajouté au prix des autres voix. Branché dans le
même chemin, il leur prenait 0,13 % chacune (la démo : 1,3 à 2,1 % de plus).
Le rendu d'une voix est maintenant compilé deux fois (`rendre` de
`rendu.itcm.arm.c`) : une voix d'oscillateurs, d'un seul tenant dans la boucle
des voix, et une voix à sample ; ce qui sert rarement est hors de la mémoire
rapide. Mesuré à la même date, avant et après : quatorze voix de deux scies
49,6 % et 49,6 %, de deux carrés 78,2 % et 77,6 %, en sinus 58,6 % et 58,0 % ;
le son de la démo, 56,4 % et 56,2 % (en un seul instrument, 55,4 % et
55,4 %) ; sans son ici, 4,0 % et 4,1 %. Les 65 préréglages sortent les mêmes,
au bit près.

## Le sampler

Un son du Lab enregistré en sample se joue d'un trait, comme avant ; sur
l'iPhone, il se joue aussi **par grains** : de courts morceaux du son, tirés
ici ou là, qui se recouvrent en nuage. La règle : l'iPhone d'abord, la DS lit
ce qu'elle peut. Un projet fait sur l'iPhone s'ouvre sur la DS, qui joue d'un
trait ce qu'elle ne sait pas calculer et le dit une fois (« Nuage : joué d'un
trait sur cette console »).

| | iPhone | DS et 3DS |
|---|---|---|
| Un nuage (onglet Grain) | oui | non : d'un trait |
| À l'envers, un pas sur deux | oui | oui (le fichier et le projet le disent, l'onglet n'y est pas) |
| Une table d'ondes du Lab | oui | oui |
| La batterie en samples, l'étouffement | oui | oui |
| Live : le nuage au doigt, Gel | oui | une table d'ondes seulement |
| Live : Bégaiement | oui | non |
| L'écho granulaire, les rendus en WAV | oui | non |
| La vue des sons : écouter, ranger, renommer | oui | oui, sauf ouvrir un sample pendant la lecture |

### L'onglet Grain

Sur la page Son d'une piste qui joue un sample, un septième onglet : **Grain**.
Le toucher de nouveau passe à la page suivante (quatre petits traits disent
laquelle).

1. **La lecture** : d'un trait (à l'endroit, à l'envers, ou un pas sur deux),
   par grains, ou en table d'ondes si le son en est une ; un nuage par note ou
   un seul pour la piste ; un second sample, dont le nuage tire une part de ses
   grains. Dessous, cinq nuages tout faits : Gel, Pluie, Essaim, Nappe,
   Bégaiement.
2. **Le jeu** : la taille d'un grain (5 à 500 ms), la densité, la place dans le
   son, la vitesse à laquelle elle avance (de −200 à +200 %), le gel, la
   dispersion, le désaccord, la largeur.
3. **La matière** : les nuances, la forme d'un grain, la fenêtre du son d'où
   ils sortent, une part à l'octave, à la quinte ou à la quarte, une part à
   rebours, l'épaisseur (16 à 200 grains à la fois).
4. **Le temps** : les grains calés sur une division du tempo, swing compris ;
   **Boucle**, la vitesse suit le tempo du projet (si le son dit le sien :
   TOOLS du Lab), et la tête revient au premier temps de la boucle ; ce que le
   LFO, l'enveloppe et la vélocité poussent.

En haut, l'onde, la fenêtre, la place et la tête de lecture. Une case qui
n'aurait pas d'effet se lit « — » et garde sa valeur ; revenir à « d'un trait »
garde le nuage. Un son du Lab réglé en nuage (REC › GRAIN) l'apporte avec lui :
le donner à la piste suffit.

**La place d'un pas** : sur la page Pas d'une piste en nuage, une cinquième
case, *Place* (*Cycle* pour une table d'ondes) : d'où part cette note dans le
son. Tout en bas, « Piste » : celle de l'onglet Grain. Un point au bas du pas
la montre. Effacer la piste les efface aussi.

### La batterie en samples

Page Son de la batterie, après les sons du fût, le segment **Sample** : il
ouvre la famille Carte, et un son touché devient celui du fût. Il en joue la
première zone, d'un coup, à sa fréquence ; son volume, son écho et ses frappes
multiples restent, ses cases Accord, Déclin et Timbre s'éteignent (elles ne
règlent que le son calculé, qui revient dès qu'on en touche un, ou si le
fichier manque). Un kit du Lab donné à un fût n'y joue que sa première prise.

**Étouffe** (la quatrième case) : une frappe coupe en 4 ms les fûts du même
groupe, sample ou non. Le charley fermé qui coupe l'ouvert, par exemple.

Sur la DS, un sample mono à 32 kHz ne coûte pas plus qu'un son calculé (0,8 %
du processeur) ; à 16 kHz ou en stéréo, autant qu'une voix (3 à 5 %).

### La vue des sons, une bibliothèque

- **Un premier toucher fait entendre** le son sans rien donner à la piste ;
  **le toucher de nouveau (ou A) le donne**. Fermer la vue rend à la piste le
  sien. (La vue d'un fût donne au premier toucher.)
- **L'étoile** du son choisi en fait un favori : les favoris viennent d'abord,
  puis les sons rangés par étiquette (Kick, Caisse, Voix, Nappe…). *Nom* ou
  *Date*, en haut, dit l'ordre ; **la loupe** cherche dans les noms et les
  étiquettes, sans accents ni majuscules.
- **Le type** d'un sample, s'il a été choisi dans le Lab, est écrit à côté de
  son nom, ici et sur la page Son de la piste : Note, Kit, Boucle, Table (un
  oscillateur tiré de la prise), Corde, Parole, Nuage, Nappe ou Bande. Il ne
  change rien au son ; un fichier d'avant n'en dit pas. Un miroir montre ceux
  de son chef.
- **⋯** : Favori, Étiquette, Renommer, Dupliquer, Supprimer (à toucher deux
  fois). Le projet en cours suit un son renommé (l'enregistrer ensuite) ; **les
  autres projets de la carte nomment encore l'ancien fichier**, et diront leur
  sample absent.
- Sur la DS et la 3DS, un sample ne s'ouvre pas pour l'écouter pendant la
  lecture (le son décrocherait), et rien ne s'écrit sur la carte non plus.

### Live : le nuage au doigt, Gel, Bégaiement

La page Gestes se serre : le filtre à gauche, **le nuage** à droite, sur les
pistes choisies dessous. De gauche à droite la place dans le son, de bas en
haut la taille des grains ; le doigt posé tient le nuage, levé il le rend.
**Gel** le tient sans rien d'autre. **Bégaiement** répète la dernière double
croche sortie, puis son début en triolets, puis en triples croches, tant qu'on
le tient. Rien n'est écrit au projet. Un miroir iPhone joue ces gestes ; un
miroir DS les montre.

### Réglages › Rendus (l'iPhone)

- **Rendre en WAV** : le set de Live entier, ses scènes dans l'ordre, puis ce
  qui résonne, dans `takotakt/rendus/` (`demo.wav`, `demo_2.wav`… : rien n'est
  écrasé, rien ne s'efface tout seul) ; à la fin, **Partager**.
- **Reprendre dans le Lab** : tout, une piste ou la batterie, sur 1, 2 ou
  4 mesures, coupé net pour boucler, dans `takotakt/import/` ; il est alors dans
  SOUND › NEW › IMPORT du Lab.
- La lecture s'arrête et la console se tait pendant un rendu ; Annuler ne garde
  rien. Deux rendus du même projet sont les mêmes, à l'échantillon.
- **L'écho en grains** : les répétitions repassent par un nuage. Un intervalle
  et sa part (chaque répétition monte encore), la taille des grains, le gel (il
  tient l'écho sans fin, l'arrêt compris). Tout à zéro : l'écho d'avant.

### Apporter ses sons (l'iPhone)

Un fichier audio (WAV, AIFF, MP3, M4A) ou un zip de sons envoyé à l'app, par
AirDrop ou depuis Fichiers › Partager, arrive en WAV dans `takotakt/import/` :
une alerte le dit, et la page IMPORT du Lab le montre. IMPORT ouvre aussi le
sélecteur de fichiers d'iOS, pour un son ou un dossier entier. Un zip chiffré ou
abîmé est refusé en entier ; ce qui n'est pas un son est sauté.

## Relier la DS au Mac en MIDI

La DS n'a pas de prise MIDI : elle parle le MIDI réseau d'Apple (RTP-MIDI) par
le Wi-Fi. Sur le Mac, la session apparaît comme un port MIDI ordinaire (« Session
1 ») dans TakoTakt, Logic, Ableton…

**1. Le Wi-Fi.** Une DS ou DS Lite ne se connecte qu'à un réseau **ouvert ou
WEP**, en **2,4 GHz**, qui accepte le 802.11b. Une box récente en WPA2 ne
convient pas. Le plus simple : un petit routeur ou point d'accès de voyage
réglé ainsi, réservé à la DS et au Mac, ou un vieux téléphone Android (voir
« La box : un vieux téléphone Android »). (Une DSi en mode DSi accepte le
WPA2.)
Sur la DS : Réglages › MIDI › **Réseaux**, puis choisir un réseau ouvert, ou
« Réglages Wi-Fi de la console (WFC) » pour un réseau WEP déjà réglé dans la
console avec un jeu Wi-Fi Nintendo. La liste ne montre que les réseaux que la
console peut rejoindre : ouverts, ou réglés en WFC ; les autres (une box en
WPA2 sur une DS, un réseau qui n'accepte pas le 802.11b) n'y paraissent pas.

**2. La session sur le Mac.** Configuration audio et MIDI › Fenêtre › Afficher
le studio MIDI › double-clic sur **Réseau** : créer une session (+), la cocher,
et régler « Qui peut se connecter » sur **Tout le monde**. Noter son port
(5004 d'habitude) et l'adresse IP du Mac (Réglages Système › Wi-Fi › Détails).

**3. Sur la DS.** Réglages › MIDI : régler l'IP du Mac (4 cases) et le port,
puis **Connecter au Mac**. La DS apparaît dans la liste des participants de la
session. Au démarrage suivant, la DS se reconnecte seule. Le Mac peut aussi
inviter la DS (bouton + de l'annuaire, avec l'adresse IP de la DS affichée dans
Réglages › MIDI, port 5004) : son adresse est alors retenue, et l'IP tapée se
corrige seule.

**La session.** La DS synchronise les horloges (CK) six fois toutes les 1,5 s,
puis toutes les 10 s : sans synchro pendant une minute, macOS ferme la session.
Une session coupée (refusée, fermée par le Mac, Mac muet pendant 30 s) se
relance seule jusqu'à « Fermer la session ». L'état se lit en haut de
Réglages (ligne Session) et en bas de la page MIDI :

| État | Ce que ça veut dire |
|---|---|
| Invitation 5004 · 3/12 | la DS invite le port de contrôle (puis 5005, les données) |
| Ouverte · 2,3 ms | ouverte et synchronisée ; latence d'un aller |
| Ouverte · synchro muette 30 s | le Mac ne répond plus aux synchros |
| 5005 muet · essai dans 3 s | le port de données n'a pas répondu ; nouvel essai |
| Refusée, Fermée par le Mac, Coupée | idem, avec le prochain essai |

Sous l'état, les paquets : envoyés et reçus par la DS, refusés (avec l'erreur),
et ce que dit la puce Wi-Fi (trames émises, file d'envoi). Si « Envoyés »
monte et que « trames » ne bouge plus, c'est le Wi-Fi de la console qui
n'émet plus, pas la session.

**Synchroniser.** Réglages › Lecture › Horloge :

- *Interne* : la DS donne le tempo ; elle envoie l'horloge MIDI, le départ et
  l'arrêt (si « Envoi » est sur Oui). Régler le logiciel du Mac pour qu'il suive
  l'horloge MIDI de la session. Chaque message part avec l'heure où il sonne
  sur la DS (l'impulsion d'horloge à sa trame exacte), et bien avant : le Mac
  le délivre à cette heure-là, et les à-coups du calcul du son et du Wi-Fi ne
  s'entendent plus, tant que le message arrive à temps. Pour lui en laisser
  le temps, la DS décide sa musique **62 ms en avance** dès qu'une session
  est ouverte et que le projet sort en MIDI (une piste, la batterie ou
  l'horloge) : ses messages partent environ 93 ms avant de sonner (62 ms
  d'avance et les 31 ms du tampon du son) au lieu de 31, et une hésitation
  du Wi-Fi de moins de 90 ms ne se sent plus chez le Mac ni chez ce qui suit
  son horloge. Le synthé de la DS joue chaque note à sa trame, comme sans
  avance (le son est le même, à l'échantillon près) ; l'écran montre le pas
  qu'on entend. Ce qui change : un geste sur la musique (départ, pas allumé,
  piste coupée tout de suite, tempo) s'entend 62 ms plus tard. L'arrêt coupe
  le son de la DS aussitôt ; il part en MIDI après les impulsions déjà
  envoyées, et aucune note ne reste tenue sur le Mac. Le piano, le clavier
  MIDI et l'écoute ne passent pas par l'avance. Pendant le dessin d'un écran,
  les messages partent dès que le son est calculé (ils attendaient la fin du
  dessin, autant de pris sur le temps du Wi-Fi).
- *Externe* : la DS suit l'horloge MIDI du Mac (24 impulsions par noire) et son
  départ, son arrêt et sa position. Lancer la lecture sur le Mac. Le Mac date
  ses paquets (et en groupe souvent six impulsions) : la DS convertit ces
  heures dans la sienne grâce aux synchros (l'écart des deux horloges et la
  différence de vitesse de leurs quartz), et joue chaque impulsion à son heure
  plus une marge, **la même pour toutes** : la DS reste à la même distance du
  Mac et de tout ce qui suit son horloge. La marge part de 60 ms et se lit
  sur la ligne Horloge (« retard 60 ms ») : la DS joue d'autant après le Mac
  (pour la caler sur une autre machine, décaler d'autant l'horloge MIDI
  envoyée à la DS, ou retarder l'autre). À l'arrêt, elle s'apprend : une
  impulsion arrivée trop tard la fait grandir de son retard et de 5 ms, et
  elle se réduit doucement quand tout arrive en avance. En lecture, une
  hésitation du Wi-Fi ne la change plus : les impulsions en retard sont
  jouées au plus tôt, jamais à moins d'une demi-période l'une de l'autre (pas
  de fla), et la DS retrouve sa place dès qu'elles arrivent à temps. Elle ne
  grandit (du pire retard, et de 5 ms) que si les hésitations reviennent :
  trois en deux secondes. Avant, une seule impulsion en retard la faisait
  grandir d'autant, pendant la lecture : la DS ralentissait un instant, puis
  restait derrière le Mac, et ne revenait qu'au rythme de 0,2 ms par
  seconde (plusieurs minutes pour une hésitation de 50 ms). Sans heure (un
  logiciel qui ne date pas), les impulsions qui arrivent groupées sont
  étalées.

**Le tempo juste.** Le son de la DS sort à 32 728,5 Hz, pas à 32 768 : maxmod
cadence son flux sur l'horloge du bus (33 513 982 Hz) divisée par 1024. Le
séquenceur comptait le temps à 32 768 trames par seconde : la DS jouait
0,12 % trop lentement (119,86 BPM pour 120, 70 ms de retard par minute sur
une autre machine au même tempo), et son horloge MIDI aussi. Tout ce qui
compte le temps (tempo, horloge MIDI, marges, heure des trames) compte
maintenant en vraies trames (`HORLOGE_BUS` et `TOPS_PAR_TRAME`, `commun.h`) :
à 120 BPM, la 2 880e impulsion tombe à 60 s, à la trame près (30 µs). Le
synthé, lui, calcule toujours comme à 32 768 Hz : ses notes sortent
2 centièmes de demi-ton plus bas que le La 440, ce qui ne s'entend pas.

## Envoyer son morceau à TakoTakt Atelier

TakoTakt Atelier, l'app Mac (`mac/`), reprend un morceau de la DS et
pousse ses sons plus loin. Il lui arrive par le Wi-Fi, ses samples avec lui,
sans sortir la carte :

1. Sur le Mac, « Import from the DS » › **Wi-Fi**. La première fois, macOS
   demande si l'app peut joindre le réseau local : oui. Ensuite elle écoute
   toute seule, dès qu'elle est ouverte.
2. Sur la DS, Réglages › Projet › **Mac**. Le Wi-Fi s'allume s'il était en
   veille, la DS cherche l'Atelier, puis montre où elle en est ; « Arrêter »
   l'interrompt. On peut continuer de jouer : ce qui part est le morceau tel
   qu'il était au toucher, enregistré ou non.
3. Le morceau s'ouvre dans l'Atelier, prêt à être repris.

La DS et le Mac doivent être sur le même Wi-Fi (« Relier la DS au Mac en
MIDI » dit lesquels une DS peut rejoindre) : celui de la box, par exemple. La DS
appelle à la fois l'adresse du Mac réglée dans Réglages › MIDI et tout le
réseau : d'ordinaire, il n'y a donc rien à régler. L'iPhone, à qui iOS interdit
d'appeler tout le réseau, a besoin de cette adresse (l'Atelier la montre) ;
dans melonDS, le Mac est à 10.64.0.1. Sans box, l'ensemble prend la radio : on
le quitte d'abord.

| La DS dit | Ce que ça veut dire |
|---|---|
| Choisis un réseau : Réglages › MIDI | aucun Wi-Fi n'est réglé |
| Aucun Atelier : ouvre son onglet Wi-Fi | personne n'a répondu en 15 s : l'app fermée, son onglet jamais ouvert, ou un autre Wi-Fi |
| L'Atelier ne répond plus | il s'est tu pendant 8 s |
| L'Atelier ne sait pas le lire : mets-le à jour | la DS est plus récente que lui |

**Comment.** Un protocole à nous, en UDP, port 5009 (`source/coeur/colis.c`, ses
paquets y sont décrits ; `mac/app/src/principal/colis.ts` en face). La DS offre :
le nom du morceau, ceux de ses samples, leurs tailles. L'Atelier vient prendre :
il demande des morceaux de 1 Ko, trente-deux à la fois, redemande ceux qui se
sont perdus, et dit l'écart qu'il veut entre deux. La DS ne compte aucune perte
et ne garde rien à renvoyer ; elle lit la carte au fur et à mesure, ses fichiers
ouverts une fois pour toutes au départ. Un morceau de 700 Ko prend 3,5 s dans
melonDS.

## Recevoir un morceau de TakoTakt Atelier

Dans l'autre sens, un morceau fait ou repris sur le Mac vient se ranger sur la
DS, à côté des siens. Rien n'y est jamais remplacé : un nom déjà pris en donne un
autre (`moon`, puis `moon_2`).

**Par la carte**, branchée au Mac : l'Atelier y copie le morceau et ses sons.

**Par le Wi-Fi**, sans sortir la carte :

1. Sur la DS, Réglages › Projet › **⋯** › **Du Mac** (à l'écran de la nouvelle
   interface : SETUP › SONG › ••• › **IMPORT**). Elle attend, cinq minutes au
   plus ; on peut continuer de jouer.
2. Dans l'Atelier, choisir cette DS, par le nom qu'elle porte.
3. La lecture s'arrête, le morceau arrive, se vérifie, se range, et se trouve
   choisi dans la liste : **Ouvrir** l'ouvre. Celui en cours n'a pas bougé.

La DS ne reçoit que si on le lui demande ainsi, et une fois ; l'Atelier n'écrit
qu'à celle qu'on a choisie. Il faut le même Wi-Fi, comme pour envoyer. En
ensemble, on le quitte d'abord : la lecture de tous s'arrêterait.

| La DS dit | Ce que ça veut dire |
|---|---|
| Rien n'est venu du Mac | cinq minutes ont passé |
| L'Atelier ne répond plus | il s'est tu pendant 8 s, ou l'a arrêté |
| Cette DS ne sait pas le lire | la ROM est plus ancienne que l'app, ou les sons trop lourds pour elle |
| La carte est pleine | la place manque : il en faut autant que pèsent le morceau et ses sons |
| Échec de l'écriture | la carte retirée, ou protégée |

Dans tous ces cas, la carte est comme avant.

**Comment.** Le même port, les mêmes morceaux de 1 Ko, et c'est encore à qui
reçoit de demander (`arrivee_t`, `source/coeur/colis.h`). La DS dit qu'elle
attend, avec un jeton tiré pour cette fois ; l'Atelier propose un morceau sous ce
jeton ; elle en demande les octets, trente-deux morceaux à la fois, et n'en
demande d'autres qu'une fois ceux-là écrits. Rien de ce qui vient du réseau n'est
cru : ni une taille, ni un nom (aucun chemin), ni une place ; chaque fichier a sa
somme, chaque son est relu sur la carte, le projet passe par `projet_valider`.
Les sons s'écrivent à part, dans `takotakt/arrive/`, et ne prennent leur nom
qu'une fois tout arrivé, le projet en dernier. Un journal dit ce qui vient d'être
rangé : coupée là, la DS défait tout au démarrage suivant. Un son du Lab que la
carte a déjà (il joue pareil : `fson_empreinte`) ne revient pas ; un autre du même
nom garde sa place, et le morceau nomme le nouveau, d'un nom qu'il ne donne à aucun
autre son (`colis_nomme`).

Une ROM d'avant envoie toujours à l'app d'aujourd'hui, et celle d'aujourd'hui à
une app d'avant, qui ne voit pas les paquets nouveaux.

## Jouer à plusieurs DS : l'ensemble

Plusieurs DS jouent ensemble. Une DS **mène** (le chef), jusqu'à 15 la
**rejoignent** (les membres). Elles se parlent de deux façons, au choix
(Réglages › Ensemble, l'interrupteur **Par la box**) :

- **sans box** : le sans-fil local des jeux à plusieurs (celui de
  PictoChat), de DS à DS, partout, sans réglage ;
- **par la box** : le réseau Wi-Fi (le même que pour le Mac). Il faut une
  box ou un routeur ouvert ou en WEP, en 2,4 GHz, comme pour le Mac ; la
  session du Mac continue pendant l'ensemble. C'est la façon de faire suivre
  une vraie DS par un **émulateur** (Delta sur un téléphone, melonDS sur le
  Mac), qui ne sait pas parler le sans-fil local d'une vraie console.

Le chef donne à tous :

- son **tempo**, ses **départs** et ses **arrêts**, sa **position** : chaque
  membre joue chaque impulsion à l'heure où le chef l'entend, à la trame près ;
- sa **progression d'accords** et sa **tonalité** (fondamentale, gamme,
  septièmes) : les pistes Accords, Basse et Arpège des membres jouent sur ses
  accords, et rien ne frotte.

Chaque DS garde ses pas, ses sons, sa batterie, son swing et son volume : le
chef peut tenir les accords et la batterie, une autre la basse, une troisième
la mélodie. Le son de chaque DS sort de sa prise casque (un mélangeur, ou
plusieurs casques).

**Mener** : Réglages › **Ensemble** › **Mener**. Sans box, la DS
s'annonce « TakoTakt » sous le nom de la console (celui des réglages de la
DS) ; par la box, elle affiche son adresse (« ton adresse 192.168.1.42 »),
que les membres tapent. La ligne Membres liste ceux qui la rejoignent, avec
leur aller-retour et leur écart au chef (ce que chacun mesure de sa place,
en ms). START lance et arrête pour tous.

**Rejoindre** : Réglages › Ensemble › **Rejoindre**. Sans box, les chefs
trouvés s'affichent avec le nombre de DS (« 2/16 DS », « Complet ») : toucher
celui à rejoindre. Par la box, régler d'abord l'**adresse du chef** (les
quatre cases sous l'interrupteur, gardées sur la carte), puis Rejoindre : la
DS écrit au chef (« Écrit à 192.168.1.42… ») jusqu'à ce qu'il réponde. La DS
prend aussitôt le tempo et les accords du chef. START
**demande** au chef de lancer ou d'arrêter (« Départ demandé au chef ») :
c'est lui qui le fait, pour tous. Le tempo, les accords et la tonalité ne se
changent pas sur un membre (« Accords du chef de l'ensemble ») ; ils
changent quand le chef les change.

**Quitter** : Réglages › Ensemble › **Quitter l'ensemble** (chez le chef,
**Quitter**, à côté d'Envoyer le projet ; s'il a des membres, appuyer deux
fois). Un membre qui quitte garde la lecture en
cours, au tempo du chef, et les accords du chef dans son projet (à
enregistrer ou non). Le Wi-Fi revient comme au démarrage, s'il sert.

**Envoyer le projet** (du chef à ses membres) : Réglages › Ensemble ›
**Envoyer le projet**. Le projet en cours part tel quel (ce qui n'est pas
enregistré compris) vers chaque membre. La ligne de chacun dit où il en est
(« projet 8/15 », « projet reçu », « projet pas reçu »), et un message
quand tous ont fini (« Démo » reçu par 3 DS). Pour donner un projet à
une autre DS : celle qui l'a mène, l'autre la rejoint (sans box ou par la
box), Envoyer le projet, puis Quitter.

Chez le membre : « Projet reçu de Laz » (ailleurs que sur la page Ensemble :
« Projet reçu : Réglages › Ensemble »). En bas de la page, son nom, puis :

- **Ouvrir** (appuyer deux fois) : il remplace le projet en cours, pas
  encore enregistré (Réglages › Projet › Enregistrer pour le garder) ;
- **Garder** : il va sur la carte, dans un fichier à son nom
  (`boucle_de_laz.sds`, `boucle_de_laz_2.sds` si le nom est pris) ; le
  projet en cours ne change pas ;
- **Ignorer**.

Il attend tant qu'on n'a pas choisi, même l'ensemble quitté ; un nouveau le
remplace. Seul le chef envoie : le projet d'un membre a les accords du chef.
Un miroir ne le reçoit pas (il montre l'écran du chef, ses touches ne font
rien).
Un projet d'une version plus récente de TakoTakt ne se relit pas : « Projet
reçu illisible (autre version) », et le chef voit « projet illisible ».
Ouvert pendant l'ensemble, chaque DS joue les mêmes pistes : chacune coupe
ce qu'elle ne joue pas (Live › Jouer).

Comment il passe : en 15 morceaux de 200 octets, un paquet toutes les 4 ms
(tous membres confondus) ; sans box, des trames de données de DS à DS, à
part des trames du chef (elles n'attendent pas de réponse : l'aller-retour
n'en est pas faussé) ; par la box, des paquets UDP sur le port 5008. Chaque
membre accuse chaque morceau ; le chef renvoie ce qui manque toutes les
200 ms, au moins 4 paquets par tour (s'il manque un ou deux morceaux, chacun
repart plusieurs fois), et abandonne un membre qui n'a rien reçu de nouveau
depuis 5 s. Un CRC-32 vérifie le tout (faux : tout se redemande), puis le
projet se relit comme un fichier de la carte. Dans les essais : 0,1 s pour
deux membres sans perte, 1 s avec 30 % des paquets perdus dans chaque sens
(au pire 2 s). Pas essayé sur deux consoles (voir plus bas).

À l'écran du haut, la page Réglages montre alors la chaîne radio → chef →
membres, l'horloge (« Mène · 118 BPM », « Suit · 118 BPM, écart 0,1 ms ») et
les accords partagés ; la barre d'état montre **CHEF** ou **SUIT** à la place
de INT ou EXT.

**Le MIDI pendant l'ensemble.** Sans box, la radio de la DS ne fait pas les
deux à la fois : pas de Wi-Fi, donc pas de MIDI réseau vers le Mac
(Réglages › MIDI le dit : « La radio sert à l'ensemble ») ; pour caler un
logiciel du Mac sur l'ensemble, il suit le clic du casque du chef (Réglages ›
Lecture › Casque › *Son + clic*), que TakoTakt sait lire sur une entrée de sa
carte son. Par la box, chaque DS garde sa session avec le Mac ; le Wi-Fi ne
se met pas en veille tant que dure l'ensemble. L'horloge externe d'un projet
ne compte pas dans un ensemble : le chef donne le tempo, un membre suit le
chef (et ne décide pas en avance, même avec une session ouverte).

**Une vraie DS et Delta (ou un autre émulateur).** Pas essayé. La vraie DS
mène, l'émulateur suit (il est derrière le partage de connexion de
l'émulateur : il peut écrire au chef, le chef ne peut pas lui écrire le
premier). Le téléphone sur le même réseau Wi-Fi que la DS (la box ouverte
ou WEP).

1. Sur la DS : Réglages › MIDI › Réseaux, rejoindre la box ; Réglages ›
   Ensemble, allumer **Par la box**, **Mener** ; noter son adresse.
2. Dans Delta, avec la ROM : Réglages › MIDI › Réseaux, rejoindre le réseau
   que propose l'émulateur (ou « Réglages Wi-Fi de la console (WFC) ») ; le
   serveur WFC choisi dans Delta ne compte pas. Puis Réglages › Ensemble,
   **Par la box**, taper l'adresse de la DS, **Rejoindre**.

Le port est le 5008 (UDP), sur le réseau local : rien à ouvrir sur la box,
sauf si elle isole ses appareils les uns des autres (un réseau « invités »).
Un émulateur ne tient pas toujours le tempo d'une console (le son du
téléphone, les images sautées) : le membre se recale sur le chef, il saute
à sa place s'il s'en écarte de plus de 20 ms.

**Comment ils restent ensemble.** Le chef envoie une trame toutes les 20 ms
(aussitôt à un départ, un arrêt, un tempo changé) : l'heure de son envoi (en
tops du bus, 33,5 MHz), son tempo, sa dernière impulsion décidée et l'heure
où il l'entendra, celle d'où vaut son tempo s'il a changé, ses accords, son
nom, et pour chaque membre l'aller-retour du dernier échange (une trame et sa
réponse). Chaque membre répond à chaque trame (son nom, son état, son écart,
ses demandes ; par la box, aussi la trame à laquelle il répond et le temps
qu'il l'a gardée, que l'aller-retour ne compte pas). Un membre apprend
l'écart entre l'horloge du chef et la sienne, comme NTP : pour un échange,
l'heure d'arrivée de la trame moins l'heure de son envoi, moins la moitié de
l'aller-retour de cet échange. Chaque demi-seconde fait un point : les trois
quarts les plus rapides de ses échanges, sans le quart le plus haut ni le
plus bas de leurs écarts, en moyenne (un seul échange, même le plus rapide,
peut tomber loin) ; un échange impossible n'y entre pas (sa trame a attendu
chez le membre sans que l'aller-retour le compte : son arrivée moins tout
l'aller-retour dépasse l'arrivée la moins retardée). Une droite passe par
les seize derniers points (les deux quartz ne vont pas tout à fait à la même
vitesse) ; sa pente est ramenée vers zéro selon le bruit des points (a
priori, deux quartz ne s'écartent que de 100 ppm) : elle vient dès que les
points couvrent assez de temps, plus tôt s'ils sont justes. Il convertit l'heure de chaque impulsion du chef dans la sienne,
puis dans la trame de son propre son, et y ramène son impulsion suivante d'un
huitième de l'écart par milliseconde (au-delà de 20 ms, il y saute). Le chef
décide 62 ms en avance, comme avec une session MIDI : un départ arrive chez
les membres avant qu'ils aient à le jouer, et ils partent sur la même
première impulsion que lui. Ce que cela coûte : un geste du chef (départ, pas,
tempo) s'entend 62 ms plus tard, comme avec le Mac ; l'arrêt est immédiat.
Un arrêt, ou un redépart qui tait ce que le chef avait décidé, ne peut pas
s'annoncer d'avance : sa trame perdue, un membre jouerait ce que le chef a
tu jusqu'à la suivante, 20 ms plus tard. Le chef la redit donc trois fois,
toutes les 4 ms (celle d'un départ aussi ; pas celle d'un tempo changé, que
les 62 ms d'avance couvrent). Un
chef qui se tait plus d'une seconde : « Chef muet » ; perdu, le membre
continue à son tempo et le cherche pour le rejoindre.

### Le miroir

Par la box, une DS (le plus souvent un émulateur sur un téléphone) peut être
le **miroir** d'une autre : la même chose, au même moment.

- **Le son** : tout ce que la DS fait jouer à son synthé. Les pas, avec leur
  chance et l'arpège Hasard tels que la DS les a tirés, les scènes, le solo,
  le roulement et Break, les coupures ; les notes jouées à la main (piano,
  Y, clavier MIDI) ; le filtre en XY et l'écho tenus, le son de chaque piste
  tel qu'il est réglé, la batterie, le tempo, l'écho, le volume.
- **Le projet** : le projet entier de la DS (un autre projet ouvert sur la
  DS l'est aussi sur le miroir). Les samples de ses pistes aussi, si la carte
  du miroir a leurs fichiers ; sinon ces pistes jouent leur patch (l'écran,
  lui, montre le sample du chef).
- **L'écran** : la page de la DS et ce qui y est choisi (la piste, le pas,
  l'accord, la scène, le groupe du son, la section des Réglages), ce que le
  doigt y tient (une touche, un pad, le pavé XY, un geste), son message, le
  nom qu'elle tape, sa couleur. Les deux écrans du miroir montrent donc ceux
  de la DS. Sauf ce qui est propre à chaque console : la liste des projets
  de sa carte, les réseaux Wi-Fi, l'état de son MIDI et de son ensemble, sa
  charge du processeur.

Ce qu'on touche sur le miroir ne fait rien (un message le rappelle) :
**SELECT tenu une seconde** le quitte. Il garde alors le projet de la DS (à
enregistrer ou non), la lecture s'arrête, et la page Réglages › Ensemble
revient.

1. Sur la DS : Réglages › Ensemble, **Par la box**, **Mener** (comme pour un
   membre, voir plus haut).
2. Sur le téléphone : Réglages › Ensemble, **Par la box**, l'adresse de la
   DS, puis **Miroir** (le troisième bouton, à côté de Mener et Rejoindre).
   La case de la barre d'état dit **MIROIR** (rouge si la DS se tait).

La DS voit son miroir dans la liste des membres (« miroir · 1,2 ms ») ; le
miroir, son chef (« à l'heure », ou « en retard » si des notes lui sont
arrivées trop tard). La box (un téléphone Android, voir « La box : un vieux
téléphone Android ») peut aussi la suivre en miroir sourd : elle montre et
enregistre ce que joue le chef, sans son, et Son ici ne la compte pas.

**Son ici.** Quand on n'écoute que le téléphone, le son de la DS ne sert
à rien : sur la DS qui mène par la box, Réglages › Ensemble, l'interrupteur
**Son ici** (entre Envoyer et Quitter). Éteint, tant qu'au moins un miroir
la suit, la DS ne calcule plus son son (les voix, l'écho, le mélange) et se
tait ; sans miroir, ou le dernier parti, elle rejoue d'elle-même. Le
réglage est gardé sur la carte (allumé par défaut, et pour les réglages
d'avant).

- **Ce qui ne change pas** : le flux du son continue, muet, à la même
  cadence : l'heure de la DS, ses décisions en avance et l'heure donnée aux
  membres et aux miroirs en dépendent. Les notes, les frappes et le clic
  passent toujours par le synthé, et ses décisions vont au miroir telles
  quelles. Les voix avancent comme si elles sonnaient (une voix relâchée se
  libère à son heure) : le compte des voix et les fûts qui s'allument à
  l'écran sont les mêmes. Le MIDI vers le Mac aussi.
- **Ce qui change** : les niveaux de sortie restent à zéro sur la DS. Le
  clic de la sortie *Son + clic* continue à droite (pour l'app Mac), la
  gauche se tait. Rallumé, le son repart du silence, l'écho d'avant vidé.
- **Le gain** (dans melonDS, la démo telle quelle, page Réglages) : 71 à
  76 % du processeur avec le son (son 52 à 57 %, `make MESURE=2`), 20 à
  21 % sans (son 3 %, écran 10 à 11 %, `make MESURE=3`), aucun décrochage.
  De la marge pour l'écran, le réseau et le miroir lui-même ; peut-être de
  la batterie. Pas plus de voix : le son entendu est celui du téléphone,
  qui fait tourner le même jeu avec ses 12 et 14 voix.

**Le moins de latence possible.** La DS décide ses notes 62 ms avant de les
jouer (comme pour un membre). Elle les envoie aussitôt décidées, par lots
de 10 ms au plus, chacune datée de l'heure où elle l'entendra ; le miroir,
qui connaît l'écart entre son horloge et celle de la DS (comme un membre),
la joue à cette heure-là, au bloc de son près (moins d'une demi-milliseconde
de part et d'autre). Ce que la DS fait sur le moment (une note jouée à la
main, le filtre en XY, un arrêt, une page changée) part tout de suite : le
miroir l'entend le temps d'un trajet plus tard (quelques ms sur la box).
Ce que le miroir ajoute lui-même n'y est pas compté : un émulateur sur un
téléphone joue son son avec son propre retard (celui de Delta n'est pas
mesuré, et un casque Bluetooth en ajoute beaucoup).

**Comment.** La DS écrit pour ses miroirs un flot, numéroté à l'octet :
l'état (le projet, le son de chaque piste tel que le synthé le joue, l'état
du Live, la vue de l'écran) par morceaux de 64 octets, chaque morceau quand
il change (comparé après chaque image de l'interface) ; et ses décisions
(une note, une frappe, un clic, le pas, la position et la scène qu'on
entend, l'oubli de ce qui attendait, le relâché de toutes les notes).
Chaque paquet porte des enregistrements entiers et leur place dans le flot :
tout ce que le miroir n'a pas encore dit avoir reçu, si cela tient dans un
paquet (en jouant, presque toujours : quelques centaines d'octets au plus),
sinon la suite (l'état entier). Un paquet perdu, ou arrivé après le
suivant, est ainsi refait par le suivant. Le miroir les prend dans l'ordre,
dit dans chacune de ses réponses jusqu'où il a reçu le flot, et la DS
reprend de là si ce reçu n'avance pas à temps sans rien de nouveau à
envoyer (15 ms et une fois et demie l'aller-retour). Un miroir qui arrive,
ou que le flot a trop distancé (16 Ko), reçoit l'état entier (un saut). Un
paquet de saut retardé, arrivé après un saut plus récent, ne se refait pas ;
une demande de l'état entier faite avant le dernier saut et arrivée après
lui non plus (les réponses se doublent sur le réseau). Une note arrivée
plus de 20 ms trop tard (le réseau s'est tu) ne se joue plus, sa fin si ;
pendant ses 80 premières ms, le miroir ne connaît pas encore l'heure de la
DS et se tait. Dans un émulateur, l'heure de la DS recule d'un coup chez le
miroir à chaque image que le téléphone calcule trop tard : il la suit (voir
plus bas). La DS ne se sert pas de ce flot sans miroir ; avec un, elle
compare son état une fois par image et envoie de l'ordre d'une centaine de
petits paquets par seconde en jouant : ce que cela coûte à son processeur
n'est pas mesuré.

**Des notes perdues (corrigé le 19 décembre 2026).** Essayé sur la console,
le miroir suivait bien et vite, mais perdait parfois des notes ou des pas en
jouant. Trois causes, retrouvées dans les essais. Un paquet perdu, ou
dépassé par le suivant, faisait jeter au miroir les paquets suivants (un
trou) jusqu'à ce que la DS reprenne, au bout de son délai : deux ou trois
paquets perdus de suite, et des notes arrivaient plus de 20 ms trop tard,
que le miroir ne jouait pas. Un paquet de saut retardé, arrivé après un saut
plus récent, ramenait le miroir en arrière dans le flot, où la DS ne le
cherchait plus : sourd jusqu'à ce que le flot déborde (3,3 s dans un
essai). Une demande de l'état entier arrivée après le saut qui l'avait
servie en faisait un de plus : ce qui attendait d'être joué s'oubliait.

**Des coupures dans Delta (corrigé le 20 décembre 2026).** Avec cette
correction, essayé avec Delta (un iPhone) pour miroir : encore de brèves
coupures, un instrument à la fois, seulement sur le téléphone ; une note
manquait, et le miroir disait « 1185 en retard ». Un émulateur ne tient pas
l'heure d'une console : le téléphone calcule la console image par image, et
quand il en calcule une trop tard, la console émulée s'arrête un moment (il
ne rattrape pas ensuite). Chez le miroir, l'heure de la DS recule alors
d'un coup. Au-delà de 10 ms, il l'oubliait, comme si la DS était repartie :
pendant les 80 ms qu'il lui fallait pour la retrouver, aucune note ne se
jouait, et celles qui attendaient venaient trop tard. Maintenant, un recul
de moins de 250 ms se suit : l'heure de la DS recule d'autant chez lui, et
ce qui attendait d'être joué aussi ; une note que ce recul met en retard se
joue aussitôt, jusqu'à 50 ms (au-delà, après un long arrêt, elle s'oublie :
ce qui s'est tu ne se rejoue pas d'un coup). Une console ne recule jamais
ainsi : sur une DS, rien ne change. Le compte « en retard » du miroir dit
les notes qui ne se sont pas jouées à leur heure.

**Pas sur une DSi en mode DSi** (la bibliothèque Wi-Fi n'y a pas le sans-fil
local) ; une DSi qui lance la R4 est en mode DS, ce qui suffit. Passer au
sans-fil local la première fois démarre la radio : un décrochage du son est
possible à ce moment-là (comme au premier Wi-Fi).

## Économie

- **Le silence ne se calcule pas.** Sans voix qui joue et l'écho éteint dans
  tout son tampon (une seconde), un bloc de son ne coûte presque rien : à
  l'arrêt, le son passe de 8–9 % à 2 % du processeur (89 % de temps libre au
  lieu de 82–83 %, mesuré dans melonDS). La queue de l'écho s'entend jusqu'au
  bout ; le clic du casque continue. (L'écho ne retombait pas tout à fait à
  zéro : un reste de −3 se nourrissait de lui-même, un léger décalage continu
  qui empêchait aussi le repos. Il s'éteint maintenant.)
- **Le Wi-Fi en veille quand rien ne se sert du MIDI.** Le projet se sert du
  MIDI si une piste sort en MIDI (Réglages › Pistes › Sortie : MIDI ou Les 2),
  si l'horloge est externe, ou si elle est envoyée au Mac (Réglages › Lecture
  › Envoi). Sans rien de tout cela pendant 10 s, la DS ferme la session (BY au
  Mac) et se déconnecte du réseau : « Wi-Fi en veille ». Le besoin revenu, elle
  se reconnecte d'elle-même au réseau choisi (cherché par son nom) et réinvite
  le Mac, si une session avait été ouverte. Rien ne se coupe tant qu'on est
  dans Réglages › MIDI ou la page Wi-Fi. Le bouton **Wi-Fi auto / Wi-Fi fixe**
  (Réglages › MIDI) garde le Wi-Fi toujours allumé : pour jouer la DS au
  clavier du Mac, par exemple. Un projet neuf sort en MIDI sur ses quatre
  pistes : pour profiter de la veille, mettre les pistes sur « Synthé » et
  l'envoi de l'horloge sur Non.
- La veille déconnecte la DS, sans éteindre la radio : dans melonDS, une radio
  éteinte (`Wifi_DisableWifi`) ne retrouvait plus aucun réseau une fois
  rallumée, même après une pause, et fermer la bibliothèque (`Wifi_Deinit`)
  figeait la DS. Pas essayé sur la console.

### La ROM d'essai : la radio éteinte

`make RADIO=1` fait `takotakt-radio.nds` (dans la R4 : « TakoTakt radio »), où
la veille et « Couper » éteignent aussi la radio ; le prochain besoin la
rallume et attend une demi-seconde avant de chercher. L'écran dit ce qui se
passe : « Éteint · radio éteinte », « En veille · radio éteinte », et
« Radio muette » si, rallumée, elle ne voit aucun réseau en 10 s (ce que fait
melonDS). Pour l'essayer sur la console, la copier à côté de la ROM normale :

```bash
make RADIO=1 && cp -X takotakt-radio.nds "/Volumes/NO NAME/Games/" && dot_clean -m "/Volumes/NO NAME" && diskutil eject "/Volumes/NO NAME"
```

Puis, dans « TakoTakt radio » :

1. Réglages › MIDI › Réseaux : rejoindre le réseau. Puis **Couper** : « Éteint ·
   radio éteinte ».
2. Attendre 5 s, puis **Chercher** : si les réseaux réapparaissent, la radio
   revient ; si « Radio muette » s'affiche après 10 s, elle ne revient pas
   (redémarrer la DS).
3. Si elle revient : rejoindre le réseau, Connecter au Mac, mettre les pistes
   sur « Synthé » et l'envoi de l'horloge sur Non, quitter Réglages › MIDI.
   Après 10 s : « En veille · radio éteinte ». Remettre une piste en MIDI : le
   Wi-Fi et la session reviennent d'eux-mêmes.

Si tout revient, la ROM normale peut éteindre la radio à son tour.

## Le casque : stéréo, son + clic, séparé

Réglages › Lecture › **Casque**, trois choix :

- *Stéréo* : le mélange, comme dans un casque ;
- *Son + clic* (pour TakoTakt) : le son de la DS en mono à gauche, et à
  droite un clic qu'un logiciel suit par une entrée de sa carte son
  (TakoTakt : l'entrée 2) ;
- *Séparé* (pour enregistrer la batterie à part) : le synthé (ses quatre
  pistes, ou l'instrument seul) et son écho en mono à gauche, la batterie
  seule en mono à droite.

Un message dit ce que fait le choix quand on le change (« Casque : le synthé
à gauche, la batterie à droite »).

La DS ne sait pas si un jack est branché (seule la DSi le dit, et pas à ce
programme) : le choix se fait à la main, et reste d'un démarrage à l'autre.
Un câble jack stéréo vers deux jacks mono : la **pointe** (gauche) vers une
entrée pour le son (en *Séparé* : le synthé), l'**anneau** (droite) vers
l'entrée 2 (le clic) ou vers une autre entrée (en *Séparé* : la batterie).

L'écho est un seul ping-pong, partagé par le synthé et la batterie : ses
répétitions mêleraient les deux côtés. En *Séparé*, la batterie sort donc
**sèche** : l'écho de ses fûts (page Son de la batterie) est ignoré, et
revient tel quel en *Stéréo*. Le synthé garde son écho, replié en mono à
gauche. Pour un écho sur la batterie enregistrée, l'ajouter dans le
logiciel qui l'enregistre. Les niveaux de sortie (gauche, droite) montrent
alors le synthé et la batterie. Ce mode ne coûte rien de plus :
27,6 % au banc contre 28,7 % en stéréo (4 voix et 3 fûts sans cesse
relancés, avec l'écho), puisque la batterie n'est plus envoyée à l'écho ; le
son + clic, 30 %.

Le clic, que l'autre logiciel lit :

- une impulsion **par double croche** (4 par noire), seulement pendant la
  lecture, au premier échantillon de la double croche (à 30 µs près) ;
- un créneau positif de **2 ms** (66 échantillons à 32 728,5 Hz), front montant
  net ;
- **plein** (32 000 sur 32 767) à la première double croche de chaque mesure
  (4/4), **à moitié** (16 000) aux autres : un niveau, pas une durée, parce
  que le condensateur de sortie du casque déforme la durée d'un créneau, pas
  sa hauteur ;
- au même retard que le son (le tampon de la DS) : se caler sur le clic, c'est
  se caler sur le son. Le curseur de volume de la console règle les deux ; le
  Volume des Réglages, seulement le son.

## Ce qui a été vérifié, et ce qui ne l'a pas été

- **Vérifié** : 50 669 essais du cœur sur le Mac (accords, degrés, reconnaissance ;
  le set de Live : une scène qui part au premier temps de la mesure
  suivante (la mélodie y entre sur le 1), aux 4 mesures de la scène qui
  joue, à la fin de son cycle, et pas avant ; redemandée, elle s'annule, une
  autre la remplace ; la fin du set, plus aucune note dès son premier temps ;
  l'arrêt qui oublie la scène qui attend ; le solo d'une piste coupée (ses
  notes de la mesure, rien d'autre), d'un fût seul ; le roulement (16
  caisses par mesure de 50 à 127, même coupée) ; avec l'avance du MIDI, la
  scène qui change à l'écran 64 blocs (62 ms) après la décision ; toute la
  batterie à 50 : un quart de son niveau, et sans envoi, aucun écho ; un
  projet de la version 6 relu avec une scène, ce qu'il jouait ;
  l'ensemble : un membre qui suit les repères d'un chef (envoyés quand le
  chef les envoie, arrivés de 1 à 16 ms après, un sur dix perdu) joue
  chacune de ses impulsions à la trame près, et les mêmes notes aux mêmes
  trames, à travers un départ, deux tempos changés, un redépart et un arrêt,
  sans jouer ce que le chef a tu ; sur 2 000 tirages du hasard de cet essai
  seul, 8 en échec :
  six fois trois trames de suite perdues juste après un tempo changé (la
  suivante arrive après la première impulsion au nouveau tempo, décidée
  62 ms plus tôt), deux fois les quatre trames d'un redépart ; quand le chef
  ne disait qu'une fois un départ ou un arrêt, 150 en échec, dont 146 où le
  membre jouait encore une impulsion après l'arrêt ou le redépart, sa trame
  perdue. Le chef redit trois fois, toutes les 4 ms, la trame d'un départ ou
  d'un arrêt, pas celle d'un tempo changé ; rejoint en pleine lecture, le
  membre se cale à la première impulsion ;
  deux DS par le protocole entier, des horloges à +37 et −52 ppm et des
  trajets au hasard de 0,4 à 26 ms, sur quatre tirages du hasard (celui des
  essais, puis trois graines fixes) : les impulsions du membre s'entendent
  au pire à 144 µs de celles du chef (90 µs après un redépart), ses accords,
  sa tonalité et son tempo pris ; par la box, des trajets de 1 à 28 ms, des
  trames lues jusqu'à 1 ms et des réponses faites jusqu'à 5 ms plus tard :
  au pire 327 µs, 177 µs après un redépart. Sur 116 autres graines de tout
  l'essai du cœur, aucune au-delà de 250 µs sans box ni de 400 µs par la box
  (au pire 195 et 376 µs), quand l'ancien calcul de l'écart (le seul échange
  le plus rapide de chaque demi-seconde, sans pente avant 3 s) les dépassait
  20 fois sans box (jusqu'à 2,9 ms) et 49 fois par la box (3,2 ms) ; sur 400
  tirages de ces deux essais seuls, sans box au pire 196 µs, par la box 2
  au-delà de 400 µs (406 et 437 µs ; sans les trames redites, 229 µs, et 2
  au-delà de 400 µs, jusqu'à 413 µs) ; l'écart d'un lot juste à 2 µs
  près malgré huit trames qui ont attendu chez le membre (leur échange le
  plus rapide de tous) et cinq échanges lents ; par la box, un premier
  échange de 31 ms qui ne fait pas oublier l'heure du chef ; un membre ne
  décide pas en avance, même avec une session ; les noms, les demandes de départ et
  d'arrêt (une seule fois chacune), l'aller-retour, le chef muet ; 20 000
  trames abîmées sans un projet hors de ses bornes ni un nom illisible ;
  le miroir : un chef qui joue la démo (des pas à 55 % de chance, l'arpège
  au hasard), une note à la main, le filtre, des pas changés, une scène, le
  solo, le roulement, un autre tempo, deux arrêts, et son miroir, chacun son
  horloge (+37 et −52 ppm), des trajets de 1 à 28 ms et 5 % des paquets
  perdus dans chaque sens : chacune des 414 notes, frappes et relâchés du
  chef se retrouve chez le miroir, aucune de plus, celles décidées en avance
  au pire à 0,52 ms de leur heure chez le chef, celles jouées sur le moment
  au plus un trajet après ; à la fin, son projet, le son de chaque piste et
  la vue sont ceux du chef ; arrivé en pleine lecture puis 0,6 s sans
  réseau : l'état entier en quelques ms, puis la suite, sans note de trop ;
  le chef sans son ici (Son ici éteint) : pas un bloc calculé, pas un
  échantillon entendu, autant de trames sorties, et les 414 notes,
  frappes et relâchés se retrouvent chez le miroir comme avec le son ;
  la démo jouée deux fois, avec et sans son ici, sortie *Son + clic* :
  sans son, la gauche muette et aucun bloc calculé, mais les mêmes 391
  notes et frappes au synthé à la même trame, et bloc après bloc, sur
  8,8 s (lecture puis arrêt), les mêmes voix prises piste par piste, les
  mêmes fûts en cours, le même pas et le même clic (un bloc muet qui
  oublierait de libérer les voix relâchées est vu au 123e bloc) ; une
  note relâchée sans son se libère sans rien faire entendre, le son
  rallumé ne fait pas entendre l'écho d'avant, et une note tenue sans son
  s'entend dès le bloc qui suit ;
  Sur 2 000 autres tirages de cet essai seul, 3 en échec, aucun où une note
  manque : deux fois un peu plus d'une sur cent à plus de 0,9 ms (au pire
  1 ms), une fois l'arrêt arrivé 54 ms après le chef (trois paquets perdus
  de suite : quatre notes de trop). Avant la correction des notes perdues,
  22 en échec, dont deux où des notes manquaient (7, et 135 : le miroir
  sourd 3,3 s après un vieux paquet de saut) ; le même essai avec 15 % des
  paquets perdus dans chaque sens, sur 200 tirages : 32 en échec, dont 4 où
  des notes manquaient, contre aucun maintenant (sur 1 000 tirages, 4 en
  échec, une heure à plus de 0,9 ms ou l'arrêt en retard, aucune note
  perdue) ; paquet par paquet : un paquet perdu, un autre dépassé par le
  suivant, que le suivant refait aussitôt ; un vieux paquet de saut arrivé
  après un saut plus récent, qui ne se refait pas (la suite arrive) ; une
  vieille demande de l'état entier, sans saut de plus, une nouvelle servie
  aussitôt, celle d'un miroir reparti de rien une fois passées 250 ms ;
  le miroir dans un émulateur (Delta) : la console calculée à 60 images par
  seconde (0,29 % trop vite) et 30 images ratées, de 12 à 18 ms (la console
  émulée s'arrête autant) : aucune note perdue ni en retard, au pire à 31 ms
  du chef (à une image et un arrêt près), l'heure de la DS suivie 32 fois ;
  avant la correction des coupures, 23 notes manquaient et 29 venaient en
  retard. Sur 100 autres tirages de ce scénario, aucun échec (au pire à
  41 ms du chef) ; avant, les 100 en échec, 3 146 notes perdues ; avec des
  images ratées de 5 à 25 ms, ou de 3 à 10 ms, de même aucun échec sur 100
  (avant : 2 898 et 1 630 notes perdues) ; sur 300 tirages de tous les
  essais du miroir, aucun échec, comme avant ;
  l'état entier redit à un saut reçu deux fois (rien ne se refait), au flot
  débordé, à un chef reparti ; 20 000 paquets abîmés, sans un projet ni un état du Live hors de
  leurs bornes (ils ont trouvé que la relecture d'un projet laissait les
  septièmes à 245 : ramenées à 0 ou 1) ;
  l'envoi d'un projet : à deux membres, 28 paquets en 102 ms, le projet
  reçu identique octet pour octet ; 30 % des paquets et des accusés perdus,
  un morceau faussé (celui qui complète l'envoi : le CRC le voit, tout se
  redemande) et un membre qui part : reçu par les deux autres en 1,4 s, le
  parti abandonné (sur 10 000 tirages de cet essai seul, 1 s en médiane,
  1,6 s au 99e centile, au pire 2 s ; avant les tours d'au moins 4 paquets,
  le dernier morceau repartait seul toutes les 200 ms, passé avec son
  accusé une fois sur deux, et 6 tirages sur 2 000 dépassaient 3 s ;
  l'essai a son propre hasard, que les essais d'avant ne déplacent pas) ;
  deux morceaux qui manquent : 5, 9, 5, 9 dans un tour ; un membre
  muet abandonné au bout de 5 s, repris s'il revient ; un nouvel envoi qui
  remplace l'ancien, un morceau en retard ou renvoyé qui ne change rien ;
  un projet d'une version plus récente dit illisible au chef ; 20 000
  paquets au hasard sans effet ;
  les raccourcis du calcul du son : la division des coefficients du filtre
  par réciproque, juste pour chacun des 8,3 millions de dénominateurs de
  2^16 à 2^23, la crête égale au plus fort de la sortie (saturation douce
  comprise), la hauteur gardée d'un bloc à l'autre qui suit une note liée,
  à l'aller et au retour ;
  le casque séparé : une note sans batterie laisse la droite muette, une
  frappe sans note la gauche, même envoyée à l'écho, et la batterie y a le
  niveau qu'elle a, sèche, en stéréo ;
  la démo : ses 3 accords, 4 mesures, 124 BPM, chaque note de sa mélodie
  dans l'accord qui sonne ; l'arpège qui repart à
  chaque tour d'un accord seul ; la batterie : chaque fût aux réglages
  extrêmes (81 sons) sonne, culmine au même niveau et s'éteint sans clic, le
  kick tombe de 100 à 30 Hz, une frappe part à sa trame et sans voix, le
  volume seul ne recalcule rien, jamais deux calculs l'un dans l'autre,
  l'écho d'un fût (rien à 0, sa répétition au-delà : +27 dB), deux
  mesures de la démo donnent 10 kicks, 4 caisses et 8 à 10 charleys sur le
  canal 10 sans note tenue, coupée elle se tait, le clavier MIDI frappe les
  fûts sans toucher au synthé, un fût coupé se tait et pas les autres ;
  les coupures à la mesure : demandées au milieu d'une mesure, la mélodie
  et le kick jouent jusqu'au bout de celle-ci puis plus une note dès son
  premier temps, une coupure redemandée s'annule, à l'arrêt tout se fait ; les
  16 sons aux réglages extrêmes (432), dont les deux plus proches ne se
  ressemblent qu'à 0,64 (corrélation) ; le premier son de chaque fût
  identique à celui d'avant, à l'échantillon près, sur 1 575 réglages ; le
  kick Tek (accordé à 57 Hz : 188 Hz après 5 ms, 60 Hz après 20 ms, l'accord
  atteint en 60 ms ; son attaque à 30 % du niveau de sa note ; tenu à moins
  de 1 dB près son premier quart quel que soit le Timbre, fini à −45 dB ;
  l'harmonique 3 au même niveau pour un son de 588 ms et un de 800, de
  −21 dB au Timbre 20 à −13 dB au Timbre 100 ; son grain : 3 puis 4 dB de
  plus entre 500 Hz et 2 kHz du Timbre 30 au 69 puis au 110) ; la caisse Tek
  (son bruit suit l'Accord, son corps le Timbre, elle n'a perdu que 9 dB
  aux trois quarts de sa durée) et le charley Tek (sa bande suit l'Accord,
  le Timbre la resserre, 27 dB dessous sous 1 kHz) ; les
  frappes d'un pas de batterie (deux ou trois à parts égales du pas, à
  1 trame près, au synthé comme en MIDI ; avec du swing de 51 à 75 %,
  entre deux impulsions ; décidées 62 ms en avance, session ouverte ; la
  chance pour le pas entier ; un fût coupé en plein pas qui se tait ;
  bornées à la relecture) ; le kick Zap (accordé à 50 Hz : encore à
  106 Hz après 35 ms au Timbre le plus bas, 74 Hz au plus haut, quand le
  Tek y est à son accord ; l'harmonique 3 à −30 dB puis −11 dB) ; les
  quatre projets tekno (inchangés par la relecture ; le 2e : 29 kicks en
  quatre mesures, ses deux roulements, ×2 et ×3, à 2 trames près) ; les
  projets des versions 1 à 5 (16 pas), écrits octet par octet d'après leur
  format, repris tels quels, les pas d'après le 16e éteints ; des pistes de
  64, 37 et 48 pas sur deux tours : chaque pas joue à son tour, rien au-delà
  de la longueur ; les notes montrées page par page sont celles qui jouent
  (arpège de 40 pas, mélodie de 64, basse de 23) ;
  l'égrenage (accords de 3 à 6 notes, de 0 à 3 impulsions entre elles) :
  chaque note finit avec son pas, ou une impulsion après son départ quand
  elle part après cette fin (avant, elle tenait jusqu'à être rejouée, ou
  jusqu'à l'arrêt) ; aucune en retard quand les pas se recouvrent (avant,
  une note due attendait parfois l'impulsion suivante) ; la même note due
  deux fois à la même impulsion, d'un accord et du suivant : celle du
  suivant reste ;
  réglés d'un coup en jouant, le volume général, le volume, le pano et
  l'envoi d'écho d'un son, le niveau et le retour de l'écho, en stéréo et
  en casque séparé : le gain entendu (le rapport à un rendu sans
  changement) varie de moins de 1 % par trame (avant : 6 à 18 %), il est à
  sa valeur 200 ms après, et la démo, partie d'un synthé remis à zéro et où
  rien ne bouge, sort identique à l'échantillon près ; le temps de l'écho
  changé cinq fois en jouant, une fois pendant un fondu : sur un sinus,
  l'écho ne bouge pas plus d'une trame à l'autre qu'au plus fort des temps
  fixes (255 contre 253 en stéréo, 257 contre 257 en séparé ; 11 293 et
  5 567 avant), et finit au dernier temps demandé ;
  l'envoi d'un fût changé pendant une frappe attend la suivante ;
  les préréglages ont chacun leur nom, leurs réglages dans leurs bornes, et
  aucun n'a le son d'un autre (volume, pano et écho à part : l'écran les
  reconnaît ainsi) ;
  chaque préréglage sonne sans saturer ni composante continue, et s'éteint ;
  filtre stable à toute coupure, résonance au maximum ; les quatre modes avec
  chaque paire de formes, bornés et sans composante continue ; la synchro à
  1:1 identique à la scie seule (à 2 % près : les sauts adoucis sont justes) ;
  l'unisson de 1 à 4 voix, en mono et legato ;
  le jeu changé sous un accord tenu (par le réglage ou par un autre son, sur
  la piste ou dans un seul instrument) : vers mono ou legato, la dernière note
  continue sans attaque et les autres se relâchent, puis reviennent quand on
  la lâche avant elles ; vers poly, la note entendue continue seule ; aucune
  note ne sonne sans sa touche, même quand une autre piste a pris une voix de
  son unisson, ni dans 36 000 gestes au hasard ; un seul instrument à 14 voix,
  le son de la première piste ; le garde-fou qui retire et rend les voix ;
  horloge interne au millième près, et en vraies trames : 2 880 impulsions à
  120 BPM en 60 s à la trame près ; swing de 50 à 75 % à deux trames près ;
  l'horloge externe datée : une hésitation du Wi-Fi de 120 ms (deux fois la
  marge) laisse la marge telle quelle, une ou deux notes en retard sans fla,
  puis la DS à sa place, à la trame près ; trois hésitations en 1,2 s la font
  grandir une fois, de 65 ms ; à l'arrêt, une impulsion en retard de 40 ms la
  fait grandir de 45 ms ; l'avance : la démo et le clic sonnent à
  l'échantillon près comme sans avance, chaque message MIDI à la même trame,
  parti 62 ms plus tôt ; arrêtée n'importe quand (40 fois, la session qui va
  et vient), aucune note ne reste tenue chez le Mac et aucune impulsion n'est
  datée après l'arrêt ; la session qui s'ouvre et se ferme en lecture ne perd
  ni ne double aucune impulsion ; l'écran montre le pas qu'on entend ;
  les projets de la version 2 (swing en impulsions, patchs de 32 réglages) et
  de la version 1 repris ; horloge externe, départ et arrêt du Mac ; deux sessions
  RTP-MIDI reliées l'une à l'autre, avec statut courant, durées delta et journal
  de reprise ; les essais de robustesse ci-dessus ; la session contre un faux
  Mac écrit d'après la RFC 6295, qui coupe sans synchro pendant une minute :
  cinq minutes sans coupure, 300 notes reçues intactes, retour de la session
  après un Mac redémarré, un BY, un refus, un réseau coupé ; l'horloge de la
  DS sur 200 s). La carte : 60 essais de `stockage.c` sur un dossier du
  Mac (dont Son ici éteint relu, et allumé dans les réglages d'avant).
  L'interface sur la fausse DS : 23 497 essais, dont des suites de gestes au hasard sans écart (et
  161 679 avec 20 000 gestes, sur deux autres suites ; des touchers et des
  touches tenus une demi-seconde y font le solo, R tenu, les gestes) : les
  écrans de Compo (un seul panneau, celui du pas ; le segment Piste et ses
  réglages, l'octave à A tenu, Effacer à toucher deux fois, une autre piste
  qui garde le segment ; la mélodie écrite sur sa première page pendant que
  la seconde joue ; « + », une page à la fois ; la page qui joue touchée,
  qui se remet à suivre ; un fût à la fois, choisi par son segment, et sa
  corbeille qui n'efface que lui ; la tonalité ouverte en grand à la place
  de l'accord, réglée, refermée ; l'octave d'un accord au glisser, vers le
  haut et le bas ; l'onglet ♪, son octave, une touche tenue qui sonne et
  s'éteint lâchée ; la vue des sons, ses pages, un son tenu qui sonne, une
  autre piste, la croix, refermée par le nom, B ou une autre page ; la
  famille Carte, ses patchs et ses samples ; ⋯ des projets, Nouveau et Démo à toucher deux fois,
  refermé par une autre section), un
  set de bout en bout (préparer : choisir, ajouter, nommer, supprimer une
  scène, le tempo, Taper à 120, le départ, le cycle ; lancer ; enchaîner par
  Suivante et →, deux fois : annulé ; couper un pad à la mesure, un autre
  avec L, Revenir, Garder ; le solo tenu ; Break, Roulement et le filtre
  ensemble, puis Break lâché qui revient sur le 1 et le filtre au centre ;
  l'Écho ; le volume au mixage, toute la batterie, Couper ; la fin du set et
  la première scène remise ; START qui arrête à la mesure, deux fois tout
  de suite), R et L, R tenu, les quatre pages de Live dans les quatre
  couleurs ; la nouvelle interface dessinée par morceaux
  est, à chaque image, celle d'un dessin complet, dans les quatre couleurs
  d'accent (choisies au hasard aussi) ; la couleur gardée sur la carte et
  reprise au démarrage, rose si elle est inconnue ; les voix comptées par
  piste pour le pied de l'écran du haut ; la batterie en boîte à rythmes
  (un pas touché choisit son fût, sa vélocité réglée dans sa rangée, sans
  frappe : pas et segments se taisent, Y fait entendre le fût), sa
  page Son, un fût à la fois (ses seuls réglages ; un son touché, recalculé
  et entendu, le même retouché entendu sans calcul ; le volume sans recalcul ;
  Couper, et L tenu + Couper qui attend la mesure), sa rangée dans Réglages ›
  Pistes ; aucune cible de Compo sous 24 × 22, page par page (les panneaux
  qu'on ouvre, Réseaux, le clavier et ses deux couches, celui d'une
  scène) ; les pages de pas (« + » qui allonge en répétant le motif, sur
  une piste et sur les trois fûts ; un pas touché sur la page 2 qui est le
  sien ; la page 1 retrouvée au même pas ; la croix
  qui passe d'une page à l'autre au bord sans sortir de la longueur ; 64 pas
  puis raccourcie, la page vue revenue dans la longueur ; des pas gardés
  au-delà de la longueur pas écrasés ; une piste plus courte choisie ; en
  lecture, la page qui suit la tête, puis figée par une page touchée) ;
  l'onglet Plus, le swing au pour-cent, le
  passage à un seul instrument et retour, le Casque qui fait le tour de ses
  trois choix (gardé sur la carte ; une valeur inconnue relue en stéréo), la batterie (piste, fûts, pas,
  déclin recalculé, le fût choisi qui se coupe et se rétablit, sur les pages
  Pas et Son, ses sons d'un toucher (le cinquième et le sixième du kick,
  Tek et Zap ; le cinquième de la caisse, Tek, et pas de sixième), les frappes d'un pas par
  leur champ (son
  milieu touché : deux ; A tenu + haut jusqu'à trois, bas jusqu'à une) et
  leurs barres sur les deux écrans, lecture, X,
  clavier MIDI, SELECT par les cinq pistes), les coupures (L tenu : trois
  pistes en attente, une annulée, les autres faites à la mesure ; la
  pastille choisie retouchée : tout de suite ; L seul change d'onglet ; les
  fûts ; à l'arrêt) ;
  l'ensemble sur une fausse radio (mener, trois faux membres, START pour
  tous, quitter en confirmant ; chercher, un chef complet refusé, rejoindre,
  le tempo et les accords du chef pris et non modifiables, START qui demande
  au chef, en Live aussi, où ses boutons de tempo et Taper
  n'y touchent pas ; la page MIDI qui attend la fin de l'ensemble ; par la box :
  refusé sans Wi-Fi, mener en gardant la session du Mac, rejoindre refusé
  sans adresse, l'adresse réglée à la croix, le nom du chef d'après sa
  trame ; le miroir : le bouton Miroir par la box, le chef qui voit son
  miroir et lui écrit sa vue ; Son ici chez le chef par la box seulement,
  éteint sans miroir (la DS joue encore), éteint avec un miroir (elle se
  tait), le son revenu l'ensemble quitté, le réglage gardé ; le miroir,
  parti d'un autre projet, qui
  montre l'écran du bas du chef au pixel près sur cinq pages (Pas, Son,
  Jouer, Gestes, Mixage), le projet du chef, ses touches et START qui ne
  font rien, SELECT tenu qui le quitte en gardant le projet ;
  le chef qui envoie son projet à trois faux membres, reçu tel quel
  par chacun, un membre sourd abandonné au bout de 5 s ; un membre qui le
  reçoit, le garde sur la carte, l'ouvre en appuyant deux fois, le reçoit
  sur une autre page, l'ignore, et le retrouve l'ensemble quitté ; par la
  box, un miroir qui ne le reçoit pas, le membre à côté oui). La
  ROM tourne dans melonDS : les quatre pages, le toucher, la lecture ; la démo
  d'avant (110 BPM, quatre accords d'une mesure) prenait 62 % au total (son
  42 %, écran 14 %) à 8 voix (68 à 73 % avant le nouveau moteur) ; en un
  seul instrument avec « Super scie » (unisson de 3),
  12 voix sur 12 et 77 % (son 57 %, écran 14 %), sans décrochage. La démo
  Hometown, avec sa batterie, en un seul instrument (`make MESURE=1`) : 77 à
  78 % (son 58 %, écran 14 à 16 %), 12 voix sur 12, aucun décrochage sur 22
  mesures (quatre relevés) ; telle quelle, 8 voix, un son par piste
  (`make MESURE=2`) : 63 à 66 % (son 41 à 46 %, écran 11 à 17 %) avec
  l'ancien « Lead carré » à la mélodie, 60 à 68 % (son 40 à 46 %, écran 13 à
  17 %) avec « Lead chant », aucun décrochage (trois et quatre relevés sur
  16 à 21 mesures), contre 62 % pour la démo d'avant ; la page Pas, dont le dessin coûte plus, affichait 69 à 78 %.
  La démo d'aujourd'hui (Bmaj7 Bm7 D, 124 BPM), telle quelle (`make
  MESURE=2`) : 67 à 69 % (son 50 à 51 %, écran 11 à 12 %) sur les pages
  Réglages, Accords et Son, 72 à 77 % sur la page Pas, 8 voix sur 8
  permises, aucun décrochage sur 49 mesures ; en un seul instrument (`make
  MESURE=1`) : 75 à 77 % (son 59 %, écran 11 à 14 %) sur Réglages, mais 81
  à 84 % sur la page Pas, autant que la démo Hometown dans les mêmes
  conditions (83 %) ; 12 voix sur 12 permises après six changements de
  page, aucun décrochage sur 46 mesures.
  Aucun
  décrochage en changeant six fois de page en deux secondes. Avec 14 et 12
  voix et le moteur allégé (dans melonDS 1.1, au premier plan, sur
  l'interface d'avant les deux modes), la démo en un seul instrument prend 71 à 73 % (son
  55 %, écran 10 à 13 %) sur la page Réglages, 14 voix sur 14 prises, 72 %
  sur Accords, 71 % sur Son, 77 à 78 % sur Pas ; aucun décrochage, et 14
  voix permises sur 14 après six changements de page en deux secondes. La
  ROM d'avant, mesurée de même : 75 à 76 % (son 59 %) à 12 voix sur 12, et
  81 à 83 % sur Pas. La démo telle quelle :
  58 à 62 % (son 40 à 43 %, écran 11 à 13 %) sur Réglages comme sur Pas, 6 à
  9 voix prises sur 12, aucun décrochage, 12 sur 12 après les changements de
  page. Avec Compo, Live et l'ensemble (melonDS 1.1, au premier plan, la
  démo Bmaj7 Bm7 D) : en un seul instrument, 73 à 75 % (son 55 %, écran 12 à
  16 %) sur Réglages et 79 à 81 % sur Pas (81 à 84 % avant, à 12 voix), 14
  voix sur 14 permises et aucun décrochage après six changements de page en
  deux secondes ; telle quelle, 73 % (son 55 %, écran 13 %) sur Réglages et
  80 % sur Pas (72 à 77 % avant, à 8 voix), 12 voix sur 12 permises. La page
  Pas reste à la limite des 80 % ; Accords, Son et les pages de Live n'y ont
  pas été relevés. Son ici (melonDS 1.1, au premier plan, le 20 décembre
  2026, la démo telle quelle sur Réglages, six relevés et trois) : avec le
  son (`make MESURE=2`), 71 à 76 % (son 52 à 57 %, écran 13 à 15 %) ; sans
  (`make MESURE=3`, comme sous un miroir), 20 à 21 % (son 3 %, écran 10 à
  11 %, réseau 1 %), 12 voix sur 12 permises et prises à l'écran, les
  niveaux à zéro, aucun décrochage dans les deux cas. Le calcul du son, lui,
  n'a pas changé (le bloc muet est à part, `synthe_bloc` garde son code et
  sa pile) : pas de banc à refaire. Une vraie
  session avec macOS, depuis melonDS (son Wi-Fi émulé passe par le Mac) :
  invitation acceptée sur les deux ports, synchros dans les deux sens au
  rythme prévu, 250 notes et l'horloge reçues par CoreMIDI sur « Réseau
  Session RTP 1 ». La régularité de l'horloge reçue par le Mac (15 s à
  110 BPM) : écart type de 6,5 ms (pire 25 ms) quand les paquets portaient
  l'heure d'envoi, 0,34 ms (pire 5,8 ms) avec l'heure où ils sonnent ; macOS
  délivre chaque message à l'heure qu'il porte (à 0,2 ms près). En horloge
  externe, la DS suivant l'horloge de TakoTakt (six impulsions par paquet),
  ses notes sur la grille des doubles croches : écart type de 8,5 ms (pire
  25 ms) quand elle suivait l'arrivée des paquets, 0,52 ms (pire 1,1 ms) en
  suivant leur heure.
- **Pas vérifié, Live** : rien de Live n'a tourné sur la console ni dans
  melonDS. Le doigt sur les pads de 59 × 43 et sur Suivante ; R tenu pour
  regarder l'autre mode ; à l'oreille, le filtre en XY (la coupure ne glisse
  pas : elle change à chaque image, par petits pas ; un saut au toucher ou
  au retour pourrait s'entendre), Break, Roulement, l'Écho, le volume de
  toute la batterie ; ce que le dessin de Live coûte au processeur
  (`make MESURE=2`, ci-dessous : les pads se redessinent à chaque double
  croche, l'afficheur à chaque mesure et quand la tête du set avance d'un
  pixel). Le calcul du son, lui, n'a pas changé (le volume et l'envoi de la
  batterie se prennent à la frappe) : pas de banc à refaire.
- **L'ensemble dans melonDS** (deux fenêtres, System › Multiplayer ›
  Launch new instance) : la DS qui mène passe en mode chef et s'annonce, la
  seconde la trouve (« melonDS 1/16 DS ») ; mais elle reste à « Associating »
  et n'entre jamais : l'exemple « local multiplayer » de BlocksDS fait
  exactement de même dans ces deux fenêtres (le chef compte le membre, le
  membre attend toujours). L'échange des trames, l'écart d'horloge mesuré et
  le jeu ensemble ne sont donc pas vérifiés hors des essais : **à essayer sur
  deux consoles** (avec ceci : la radio laisse-t-elle partir les trois
  trames redites d'un départ ou d'un arrêt, à 4 ms l'une de l'autre ? Une
  qu'elle refuse est seulement perdue). Par la box, seul le miroir a été essayé hors des essais
  (voir plus bas) : un membre, ni sur deux consoles, ni sur une console et
  Delta, ni ce que fait le partage de connexion d'un émulateur. L'envoi d'un projet non plus, d'aucune des deux façons :
  les trames de données de DS à DS, leur cadence (un paquet toutes les
  4 ms) et le CRC calculé sur la console (une fois par envoi, quelques
  millisecondes) sont à essayer sur deux consoles. melonDS fige aussi la fenêtre d'un membre dont le chef
  disparaît, jusqu'à ce qu'un chef revienne.
- **Le miroir, sur la console** : essayé le 19 décembre 2026 (la version
  d'avant la correction des notes perdues) : il suit bien et vite, mais
  perdait parfois des notes ou des pas en jouant ; puis le 20 décembre, avec
  Delta pour miroir et cette correction : encore de brèves coupures, un
  instrument à la fois, seulement sur le téléphone (« 1185 en retard »).
  **Pas vérifié** : les deux corrections (voir « Le miroir », « Des notes
  perdues », « Des coupures dans Delta »), seulement dans les essais : qu'aucune
  note ne se perde plus en jouant, sur une console ou dans Delta ; la façon
  dont Delta tient vraiment l'heure (à quelle vitesse il calcule la console,
  combien d'images il rate et de combien) n'est pas mesurée, l'essai en suit
  un modèle ; ce que
  coûtent les paquets un peu plus gros (ce que le miroir n'a pas encore dit
  avoir reçu, redit à chaque paquet) au Wi-Fi et au processeur de la DS qui
  mène ; ni ce que le miroir coûte à ce processeur (une comparaison de son
  état par image, une centaine de paquets par seconde en jouant, les
  réponses du miroir), ni le retard propre au son d'un émulateur sur un
  téléphone. Le calcul du son n'a pas changé : pas de banc à refaire.
  **Son ici** : seulement dans les essais et dans melonDS sans miroir
  (`make MESURE=3` le force) ; pas sur la console : que la DS qui mène se
  taise et reprenne avec un vrai miroir (Delta), le gain sur la vraie DS
  (dans melonDS, de 71 à 76 % à 20 à 21 %), ni la batterie qu'il fait
  gagner ; la DS qui mène avec un vrai miroir n'a été mesurée nulle part
  (deux fenêtres de melonDS n'ont pas été reliées par la box).
- **Les samples** : essayés sur le Mac (`essais/samples_projet`) et, chargés
  d'une carte, dans melonDS : la démo avec deux samples (983 K) et deux
  refusés, le Wi-Fi connecté, aucun décrochage pendant la lecture ni ensuite.
  La mémoire libre y est de 3 001 000 octets, Wi-Fi connecté et session
  ouverte, sans sample. Avec des samples stéréo, la démo entière demande plus
  que la DS n'a : le garde-fou l'a ramenée de 12 à 7 voix. **Pas vérifié** :
  rien sur la console (le temps de lecture d'une R4, la mémoire du Wi-Fi sous
  une vraie charge) ; rien écouté ; sur l'iPhone et la 3DS, l'app se construit
  et passe ses essais, mais aucun `.son` n'y a été chargé ; un miroir ou un
  membre avec ses samples, seulement sur la fausse DS ; choisir un sample et sa
  page Son, seulement sur la fausse DS aussi : le temps d'attente entre deux
  ‹ › sur une vraie carte, et le décrochage à l'ouverture du fichier si ça joue.
- **L'envoi à TakoTakt Atelier** (26 décembre) : la vraie ROM, dans melonDS, a
  envoyé à l'app Mac un morceau et son sample de 700 Ko pendant qu'il jouait :
  3,5 s, au bit près, aucun décrochage (son 30 %, écran 10 %, réseau 18 %,
  73 % au pire). La démo ne coûte rien de plus (56,3 % de son), la mémoire
  libre a 15 Ko de moins. Le protocole avec trois paquets perdus sur dix, le bouton et
  ses messages sur la fausse DS, les prises de l'iPhone sur le Mac
  (`./iphone atelier`). **Pas vérifié** : une vraie DS, donc le débit de sa radio
  et la lecture de la carte d'une R4 (si le morceau joue, l'ouverture de ses
  samples au départ peut faire un accroc) ; un vrai iPhone, une 3DS ;
  l'autorisation que demande macOS.
- **Un morceau de TakoTakt Atelier** (29 décembre) : la vraie ROM, dans melonDS, a
  reçu de l'app Mac un morceau et son sample de 530 Ko, au bit près : 3,1 s, et
  12 à 15 s avec un paquet perdu sur cinq dans les deux sens ; sa carte montée sur
  le Mac le montre, à côté de celui du même nom, qui n'a pas bougé. Éteinte à 50
  ou à 70 %, puis rallumée, elle retrouve sa carte comme avant. La mémoire libre a
  9 Ko de moins (2 878 632 octets ; 2 839 632 avec la nouvelle interface), la
  démo ne coûte rien de plus. **Pas vérifié** : une vraie DS, le débit de sa radio
  pendant qu'elle écrit la carte d'une R4 ; un vrai iPhone, une 3DS.
- **Le sampler** (25 décembre), sur le Mac : l'onglet Grain, la place des pas,
  la batterie en samples, la vue des sons, Rendus et les gestes de Live, au
  stylet et aux touches, chaque image égale à un dessin complet, un miroir au
  pixel près de son chef (une DS en miroir d'un iPhone comprise). Au son : une
  boucle de 120 jouée à 90 garde sa hauteur et tombe sur les temps à 0,8 ms
  près ; quatre pas prennent chacun leur endroit du son ; le bégaiement répète la
  double croche à la trame, sans clic ; un rendu est le direct à l'échantillon,
  les fûts en samples et l'écho en grains compris ; l'écho en grains à une octave
  n'a plus rien de sa hauteur d'avant. Entre les deux jeux : un nuage et un kit
  du Lab, une prise à 32 kHz, un rendu repris par IMPORT. **Pas vérifié** : rien
  n'a été écouté ; sur un vrai iPhone, ce que coûtent 200 grains, le toucher du
  carré, AirDrop ; sur une vraie DS, tout (melonDS seulement).
  Dans melonDS, rien ne coûte plus, sauf la sortie séparée (22,6 à 25,0 % au
  banc) : une voix de deux scies 2,90 %, un sample
  2,91 % en mono et 4,81 % en stéréo ; la démo, 56,3 % de son, 77 % au pire
  (en un seul instrument, 55,5 % et 76 %), aucun décrochage, 2 926 048 octets
  libres. Un projet enregistré par l'app de l'iPhone (un kit sur les accords et
  la caisse, un nuage à la basse) s'y ouvre avec ses samples et joue : 50,4 %
  de son, 73 % au pire, aucun décrochage (`make MESURE=4`). Dans le simulateur
  (iPhone 17) : un nuage du Lab donné à une piste et montré par l'onglet Grain,
  Live › Gestes serrée pendant que la démo joue, la vue des sons d'un fût ; le set
  entier (2 min 19) rendu en quelques secondes, la feuille de partage ; un WAV et
  un zip ouverts « avec » l'app, déjà là ou fermée, retrouvés dans IMPORT.
- **Pas vérifié** : la nouvelle interface sur la console (ses couleurs sur
  l'écran de la DS, le toucher des écrans de Compo, des cibles de 24 × 22
  pixels au moins, dont les touches du clavier, à un pixel l'une de l'autre)
  et ce que son dessin
  coûte au processeur, dans melonDS comme sur la DS : à mesurer (ci-dessous ;
  une page qui tourne en lecture redessine ses 16 pas et le piano-roll ; la
  batterie, ses trois fûts à l'écran du haut) ;
  l'écoute des nouveaux sons et du swing fin sur la
  console ; le casque *Séparé* à l'oreille et enregistré par un câble jack
  stéréo vers deux jacks mono (la diaphonie de la sortie casque de la DS
  entre gauche et droite n'est pas mesurée) ; le kick Tek, le kick Zap, la
  caisse Tek, le charley Tek et les frappes répétées à l'oreille, sur la
  console comme sur le Mac (ils sont réglés sur des mesures de morceaux de
  hardtek, pas à l'écoute, comme les quatre projets tekno : les
  `essais/tekno-N.wav` sont là pour ça), et le temps de calcul du Tek sur
  la DS (le banc l'affiche, « Calcul Tek », pas encore relevé ; il a
  maintenant une table de tangente à remplir la première fois, et deux
  lectures de table par trame) ; la batterie à l'oreille, dont ses
  neuf nouveaux sons (les sons
  sont vérifiés par les nombres : hauteur, durée, niveau, comparés aux
  préréglages Kick, Caisse et Charley du synthé), son coût et le temps de
  calcul d'un son sur la vraie DS (le banc les a mesurés dans melonDS) ; la charge du processeur sur la vraie DS (le garde-fou s'y règle
  seul), donc combien des 14 voix y restent permises en lecture : le gain des
  boucles allégées et de la mémoire rapide n'est mesuré que dans melonDS ; la console elle-même (son, toucher, carte de la R4 ;
  dans melonDS avec une carte DLDI, un projet s'enregistre, se retrouve
  après un redémarrage de la ROM et paraît dans le dossier synchronisé ; un
  `0001.sds` d'avant y est devenu `demo.sds` au démarrage, le projet en
  cours avec lui, et sa copie `demo_2.sds`), et
  une session qui tient plus d'une minute : dans melonDS, le Wi-Fi émulé cesse
  d'émettre une cinquantaine de secondes après avoir rejoint le réseau, même
  sans session (les trames émises ne bougent plus) ; le Mac ferme alors la
  session, comme prévu. À essayer sur la console. La synchronisation avec
  TakoTakt reste à essayer à l'oreille.
- **L'horloge et le Wi-Fi** : la pile Wi-Fi de BlocksDS (lwIP) prend TIMER3 de
  l'ARM9 dès qu'elle démarre. L'horloge de la DS s'appuyait sur TIMER2 et
  TIMER3 en cascade : avec le Wi-Fi allumé, elle sautait de 128 s à chaque
  milliseconde, ce qui affolait la session (synchros en rafale, réinvitations
  sans fin) et la mesure du processeur. Elle est maintenant sur TIMER1 et
  TIMER2.
- **Mesurer la charge de l'interface** : `make MESURE=1` et `make MESURE=2`,
  puis ouvrir `takotakt-mesure1.nds` (la démo en un seul instrument, 14
  voix), puis `takotakt-mesure2.nds` (la démo telle quelle), dans melonDS
  **au premier plan** et sans autre fenêtre devant (caché, macOS le
  ralentit). La démo part seule, page Réglages ouverte : relever le total et
  la part de l'écran dans la carte Processeur de l'écran du haut, et les
  décrochages (doivent rester à 0), sur une vingtaine de mesures. Puis passer
  par les pages Pas (la plus chère à dessiner ; aussi la batterie, SELECT),
  Accords et Son (L ; son onglet ♪), y
  rester quelques mesures chacune, et changer six fois de page en deux
  secondes. Puis R : Live, ses pages Jouer et Mixage, et Suivante. Visée : moins de 80 % au total partout, aucun décrochage, les
  voix permises à 14 sur 14 (MESURE=1) et 12 sur 12 (MESURE=2). Avant la
  nouvelle interface (12 et 8 voix) : 77 à 78 % (écran 14 à 16 %) et 60 à
  68 % (écran 13 à 17 %). Avec 14 et 12 voix, sur l'interface d'avant les
  deux modes : 71 à 78 % et 58 à 62 % ; avec Compo et Live : 73 à 81 % et
  73 à 80 %, la page Pas à la limite (plus haut). `make MESURE=3` : la
  démo sans son ici, comme sous un miroir (Son ici éteint).
- **Latence** : le son a 31 ms de tampon, et le Wi-Fi ajoute la sienne. En
  horloge externe, la DS joue donc après le Mac, de la marge (« retard » de la
  ligne Horloge) : décaler l'horloge MIDI côté Mac d'autant si besoin ; ce
  retard ne bouge plus pendant la lecture.
- **Pas vérifié sur la console** : la tenue du tempo avec le vrai Wi-Fi (les
  hésitations qui reviennent, la marge apprise, l'avance de 62 ms), et ce
  que fait macOS d'un message daté 93 ms à l'avance (mesuré à 31 ms dans
  melonDS : délivré à son heure, à 0,2 ms près). Le coût de l'avance n'est
  pas mesuré au banc : elle ne touche pas au calcul du son, seulement au
  séquenceur (une file de décisions, quelques comparaisons par bloc).
- **L'app de l'iPhone** (prototype, `ios/`) : dans le simulateur (iPhone 17,
  Xcode 27.3), la démo joue, 0 décrochage, le processeur à 1 à 3 % ; le
  doigt sur les pas et les onglets, START et R dessinés répondent, A tenu
  avec la croix (deux doigts) règle une case. En miroir d'un chef du Mac
  (`./iphone chef`, adresse 127.0.0.1) : « MIROIR », la page du chef, la
  démo qui joue avec lui ; SELECT tenu une seconde : « Miroir quitté ».
  `essais/iphone` passe (l'ensemble en trois processus, le faux Mac). Sur un
  iPhone 14 Pro, avec la DS : la première version se connectait (le projet
  de la DS arrivé, son Live) mais le miroir ne jouait pas, ses notes jetées
  comme arrivées trop tard ; corrigé en le faisant compter comme une DS,
  l'essai reproduit la panne (0 note sur 111 au casque Bluetooth).
  Le dessin à la définition de l'iPhone et la nouvelle coque : dans le
  simulateur (iPhone 14 Pro, iOS 26.5), les pages Pas, Son, Jouer et Mixage,
  à l'arrêt et en lecture ; le doigt sur la lecture, les onglets et R ⇅ ;
  Y tenu (Break, la touche allumée en blanc) ; l'app y prend 10 à 20 % d'un
  cœur du Mac en jouant. `essais/liste` passe (chaque liste rejouée redonne
  l'écran, sur les 30 556 images de l'essai d'interface). Sur l'iPhone 14
  Pro : installée en version de travail, elle démarre ; ni regardée ni
  mesurée.
  **Pas vérifié** : le miroir corrigé, avec la vraie DS ; une vraie session
  avec le Mac ; sur un vrai iPhone (le son, son retard,
  le toucher, la permission du réseau local, ce que le nouveau dessin
  coûte au processeur et à la batterie) ; la musique l'iPhone
  verrouillé.
- **La version 3DS** (prototype, `3ds/`) : dans l'émulateur Azahar 2127.1.1,
  la démo joue sans décrochage, au stylet ; la session avec un faux Mac
  s'ouvre (1 106 paquets de MIDI, partis 85 à 127 ms avant leur heure) ; en
  miroir d'un chef du Mac (`./iphone chef`), l'écran du chef et la démo avec
  lui. La charge (`MESURE=1`), l'horloge de l'émulateur réglée sur celle de
  chaque modèle : New 3DS à *Max*, 68 % en moyenne et 75 % au pire, 32 voix ;
  3DS à *Normal*, 45 % et 47 %. Azahar compte les instructions, pas les
  attentes de la mémoire : une vraie console sera plus chargée.
  `essais/trois_ds` passe. **Pas vérifié** : tout sur une vraie console (le
  son et son retard, estimé à 10 ms, le toucher, la charge, le Wi-Fi, le menu
  HOME, le capot fermé) ; une vraie session avec le Mac, une vraie DS ; si la
  box reconnaît une 3DS.
- **Passer d'un jeu à l'autre sur la DS** (26 décembre) : dans melonDS
  (`outils/sauts.sh`), les deux ROM se lancent l'une l'autre, jusqu'à douze
  démarrages d'affilée ; TakoTakt DS part son Wi-Fi connecté et se reconnecte au
  retour, son tempo retouché sans l'enregistrer est là à chaque fois ; le Lab part
  avec un kit de six prises (le plus lourd qu'il tienne), le lâche faute de place et
  le rouvre au retour. L'autre ROM s'y lit en 0,2 s, sur une carte imitée. Sur le
  Mac, les essais d'interface des deux jeux (le bouton, la case, la question, chaque
  refus) et ceux de la carte (la recherche, l'en-tête, les reprises) passent. **Pas
  vérifié** : tout sur la console. Le pilote DLDI d'une vraie R4, recopié d'une ROM à
  l'autre, est ce qui a le plus de chances de surprendre ; et le temps de lecture de
  sa carte.
- **Les deux jeux de l'app de l'iPhone** (TakoTakt DS et TakoTakt Lab, 25
  décembre) : dans le simulateur (iPhone 17), l'app se construit avec ses
  deux cibles, on glisse l'écran du haut de TakoTakt DS au Lab et retour, le
  Lab est redessiné à la définition de l'iPhone et répond au doigt ; « Brume »
  enregistré dans le Lab (EXPORT › SAVE) est dans la famille Carte de
  TakoTakt DS au retour ; l'app relancée rouvre le jeu où on l'a quittée ; la
  page Record demande le micro, et refusé, dit « The microphone does not
  answer ». Sur le Mac, `essais/deux_jeux` passe (74 vérifications : le son
  partagé de bout en bout, un patch, un sample rendu, une prise). **Pas
  vérifié** : tout sur un vrai iPhone (le son, le toucher du glissé, ce que
  coûte le second jeu en mémoire). **Le micro** : sur l'iPhone 14 Pro, une
  prise s'enregistrait mais plus rien ne jouait ensuite (le moteur du son
  avait ouvert l'entrée lui-même, et ne repartait plus une fois l'iPhone
  revenu à « jouer » seul) ; le micro a maintenant son moteur à lui, et le
  son se refait à neuf s'il ne repart pas. Dans le simulateur, le micro
  autorisé : le niveau bouge, une prise de 2 s s'enregistre, Y la joue, KEEP
  la garde et la phrase tourne dessus, TakoTakt DS joue au retour. Pas
  revérifié sur l'iPhone, où la panne ne se voyait que là ; ni les niveaux
  et les gains, ni un casque Bluetooth. Un ensemble mené ou suivi
  pendant qu'on passe au Lab ; l'app derrière (l'écran verrouillé) pendant
  que le Lab joue.
- **La nouvelle interface dans l'app de l'iPhone** (29 décembre) : dans le
  simulateur (iPhone 14 Pro), STEPS, SETUP, LIVE en lecture (30 voix, CPU à
  7 %, l'app non optimisée), la ligne de mise à jour, le glissé vers le Lab et
  le retour. Sur le Mac, `pieuvre/essais/interface_fin` (65 000 images, l'image
  fine contre celle de la DS), `essais/iphone` et `essais/deux_jeux`. La ROM de
  la DS est restée la même à l'octet près. **Pas vérifié** : tout sur un vrai
  iPhone (ce que ce tracé coûte, la fluidité, la chaleur, les petits mots sous
  le doigt).
- **La mise à jour de l'app de l'iPhone** : dans le simulateur (iPhone 17),
  Réglages › Écran montre « APP · Version de travail » et Chercher ; touché,
  l'app lit les releases du dépôt par l'API de GitHub et répond « Aucune
  version publiée » (le dépôt n'en a pas encore). Les structures de Swift
  décodent les releases d'un autre dépôt public, et le lien d'un de leurs
  fichiers mène bien au stockage de GitHub
  (`release-assets.githubusercontent.com`, en `application/octet-stream`).
  `outils/publier_iphone.sh --essai` fait l'IPA signée (version 51) et son
  manifeste. Les essais : chaque état dessiné, chaque demande et réponse de
  `maj.c` (celles à contretemps comprises), le stylet sur la console qui
  tourne ; cinq erreurs mises exprès dans le code, toutes vues. **Pas
  vérifié** : l'installation elle-même, sur un vrai iPhone, depuis une
  release (aucune n'est encore publiée), en particulier qu'iOS accepte un
  manifeste que le stockage de GitHub sert en `application/octet-stream`.
  Sinon, le servir d'ailleurs (GitHub Pages). Vérifié depuis : sur un iPhone
  14 Pro, une version de travail a trouvé la version 53 publiée, et
  Installer l'a fait installer par iOS (le manifeste du stockage de GitHub
  accepté) ; l'app est restée sur « Installation par iOS… » le temps de
  l'installation : elle revient maintenant à Installer au bout de 5 s.
- **La box (un téléphone Android)** : le 21 décembre 2026, sur un Logicom Aero
  (Android 14 Go) : le point d'accès ouvert « TakoTakt » sur le canal 1
  (802.11n, 20 MHz) ; une DS (MAC de Nintendo 00:21:47) s'y connecte (il
  accepte donc le 802.11b) et répond aux pings en 3 à 6 ms, avec une durée
  de vie de 255 ; un iPhone en 30 à 120 ms, avec 64, reconnu à son
  nom et à `_apple-mobdev2` ; l'écran les montre, en portrait et couché
  (`wm size 1600x720`). L'appli atteint `TetheringManager` (Android répond
  « déjà actif » quand il l'est). La table ARP est refusée par Android
  (SELinux, même en visant l'API 28) : d'où la recherche par pings. L'essai :
  80 vérifications. Puis le pingueur dans l'appli : l'iPhone pingué dix fois
  par seconde passe de 80 ms à 4,4 ms en 3 s (de 70–140 ms à 3,5–4 ms avec
  `ping -i 0.2` lancé à la main), la DS à 4,2 ms ; l'essai : 90
  vérifications. **Pas vérifié** : le point d'accès rallumé par l'appli
  après un redémarrage du téléphone ; l'ensemble joué par cette box ; des
  heures de suite ; l'effet des paquets « voix » (DS et iPhone : la ROM et
  l'app n'ont pas été remises sur la console et l'iPhone).
  L'écran de scène et la boîte noire, le même soir, sur le Logicom, contre
  le chef d'essai (`--chef 40`, sur le téléphone, 127.0.0.1) : la box le
  rejoint, l'écran montre le projet, 120 BPM, la mesure et ses temps,
  l'accord et la progression, les pistes et les fûts qui s'allument, « REC
  0:26 · 480 », en portrait et couché ; le chef la voit « 1 miroir, 0
  sonore » ; à l'arrêt, le jam est gardé (5 Ko) et `--jams` le ramène : 5
  pistes, 16 mesures, 579 notes, toutes sur la grille des doubles croches,
  sur les canaux 1, 2, 3 et 10. Les essais : 90, 37 et 29 vérifications,
  et le miroir sourd dans l'essai du cœur.
  Puis avec la vraie DS (la ROM de ce soir sur la R4) qui mène par la box :
  la box la suit d'elle-même ; l'écran (couché) montre « Pluie voiture »,
  120 BPM, la mesure, D# puis A# et la progression de quatre accords, les
  quatre pistes allumées avec leurs notes, le kick ; la DS à 4,8–6 ms,
  l'iPhone tenu éveillé à 4,5 ms. Deux jams gardés (51 mesures et
  2 579 notes ; 1 989 notes), sur les canaux du projet, mais toutes les
  notes une impulsion trop tard (20 divisions) et un tiers des frappes une
  division de plus : la position dit l'impulsion suivante, et les frappes
  sont datées dans leur bloc (voir « La boîte noire »). Corrigé dans la box
  (le chef d'essai annonce maintenant sa position comme le séquenceur), et
  les deux fichiers reculés d'autant : toutes leurs notes sur la grille. Le
  chef d'essai rejoué : 222 notes, toutes sur la grille.
  Trois jams de plus avec la box corrigée (140, 90 et 61 mesures ; 6 967,
  4 495 et 2 904 notes) : les quatre pistes toutes sur la grille, mais 2 à
  3 % des frappes une division trop tôt (le troisième piège) ; corrigé, et
  les trois fichiers aussi. Le chef d'essai date maintenant comme le
  séquenceur (une position par impulsion, les décisions au début du bloc,
  les frappes dans le bloc) : 309 notes, toutes sur la grille, la batterie
  comprise. Observé : à chaque arrêt de la DS (quatre fois), la box ne
  reçoit plus de trame du chef pendant un peu plus d'une seconde (elle le
  perd puis le retrouve aussitôt) ; un jam y fut coupé en deux (un morceau
  d'une seconde, `21-56_pluie_voiture_2`, que la durée minimale écarte
  maintenant). Ni carte ni attente à l'arrêt dans `ui.c` : la cause n'est
  pas trouvée (le miroir de l'iPhone doit voir le même trou). Le miroir de
  l'iPhone n'a pas pu rejoindre la DS un moment, la box retirée comprise
  (`--miroir non`), puis il est reparti, avec la ROM de ce soir : les
  paquets « voix » ne l'en empêchent pas ; la cause du raté n'est pas
  connue. Puis l'iPhone et la box ensemble en miroir de la DS : le miroir
  de l'iPhone tient. **Pas
  vérifié** : un jam de la vraie DS avec la dernière box ; ce que la box coûte au chef
  (radio et processeur) ; si la DS garde son son pendant que la box la
  suit (Son ici éteint, sans l'iPhone) ; une scène du Live qui change, un
  changement de tempo, du swing, un chef qui recule (un émulateur :
  `seq_miroir_reculer` ne fait rien dans la box).
- **Le processeur** : les essais (le léger et le normal du synthé, ses
  réglages sur la carte et ceux d'avant lui, le champ de Réglages › Lecture
  sur la fausse DS, ses cibles et ses captures ; sur l'iPhone, 32 voix et
  le repliement : −35,4 dB au normal, −60,4 au maximum, sur une FM au C6).
  Le calcul fin n'existe pas dans la ROM de la DS (`#if VOIX_EN_PLUS`) : ses
  boucles du son ne changent pas. **Pas vérifié** : le léger mesuré dans
  melonDS (il ne fait que retirer des voix) ; l'app au maximum dans le
  simulateur, dont le service du son ne répondait plus ce jour-là (l'app
  s'arrêtait en ouvrant le son, avant le code de la DS : AVAudioEngine) ;
  sur un vrai iPhone, sa charge à 32 voix et l'écoute du son plus fin.

## Maquettes

Les écrans de l'interface, en maquettes à retoucher, sont sur une toile Design
de Claude (« Maquettes TakoTakt DS ») : les deux écrans de la DS l'un sur
l'autre à l'échelle 2, avec le contenu de la démo, sur trois pages ; une
quatrième montre l'app iPhone.

- **Interface d'avant** : les treize écrans tels que la ROM les dessinait avant
  la nouvelle interface, et
  trois états (coupures en attente, fût coupé, casque séparé), sortis de
  `outils/maquettes.py`, qui recopie à la main la géométrie de `ui.c`, les
  teintes de `dessin.h` et les icônes de `images.swift` : une interface changée
  dans `ui.c` n'y passe pas seule.
- **Proposition** : la nouvelle interface, dans la ROM jusqu'aux deux modes
  (`outils/maquettes_proposition.py` ; ce qui en diffère est dit dans
  « Jouer » et dans le message de son commit ; la bande des pages de pas n'y
  est pas ; la barre d'onglets, le pied de l'afficheur et les écrans du bas
  de Compo sont depuis ceux de « Compo et Live »), avec deux écrans de plus (Réglages ›
  Écran, Batterie · coupures) et sa planche « Système » (teintes, polices,
  éléments). L'écran du haut devient un afficheur (une barre d'état
  d'une ligne, un pied de 14 pixels pour les voix, les niveaux et les messages),
  celui du bas une façade (réglages en panneaux à colonnes sous un titre de
  groupe : le pas, la piste, le fût). Une piste ou un fût coupé a son nom barré
  de rouge, un cadre citron quand la coupure attend la mesure suivante. Les pas
  dessinent leur durée, la bande des
  accords montre quatre mesures aux noms entiers et la boucle en miniature, la
  page Son a quatre panneaux. La batterie devient une boîte à rythmes. Sa page
  Pas montre les trois fûts à la fois sur 16 pas, chaque pas à la hauteur de sa
  vélocité (en contour si sa chance est sous 100 %) ; l'afficheur y montre la
  vélocité du fût choisi, colonne sur colonne avec les pas du bas, et un
  voyant par fût, allumé tant qu'il sonne (ce que la ROM sait déjà dire). Sa
  page Son est une table de mixage (son, volume, écho,
  couper), puis le timbre du fût choisi. Son canal et sa sortie passent dans
  Réglages › Pistes, avec ceux des autres pistes. Les couleurs : plus d'orange ; des fonds « encre »
  (gris à peine bleutés), un accent rose pour l'interface et la piste Accords,
  les autres pistes gardant les couleurs de TakoTakt. L'accent se choisit dans
  une nouvelle section, Réglages › Écran : rose (par défaut), lilas, menthe ou
  citron ; une planche « Couleurs » montre l'écran Pas dans chacune. Dans la
  ROM, un octet de `config_t` (`accent`, pris dans `reserve`) garde ce choix,
  0 voulant dire rose, et changer de couleur redessine les deux écrans. Tout
  y est faisable sur la DS : teintes sur la grille 15 bits, Inter
  en bitmap (une police de plus, les capitales 9 SemiBold), arrondis de 8 au
  plus, ni dégradé ni transparence. Pas encore mesuré : ce que son dessin
  coûte au processeur (`make MESURE=1` et `MESURE=2`, plus haut).
- **Compo et Live** : l'interface de la ROM (`outils/maquettes_modes.py`),
  pour un écran du bas moins chargé : **Live et les écrans de Compo sont
  dans la ROM** (voir « Jouer »), avec les deux modes, R, R ⇅, L et la
  pastille du mode. Ses
  éléments se partagent en deux modes, et la gâchette R passe de l'un à
  l'autre ; tenue, elle montre l'autre mode le temps de la tenir. Au stylet,
  R ⇅ fait de même : un bouton de la barre d'onglets, entre les quatre
  onglets (44 de large) et la lecture. L fait l'onglet suivant ; tenue +
  toucher, elle coupe tout de suite. **Compo**,
  l'atelier, au stylet : Pas, Accords, Son, Réglages, sans cible sous 24 × 22
  pixels (avant, la bande des pages, la corbeille et Suivre faisaient 12 de
  haut, les boutons des projets 15, ceux de Réseaux et du clavier 18, les ‹ ›
  de la table de mixage de la batterie 14, son Couper 13, les touches du
  clavier 23 de large). Un seul panneau de réglages, celui du
  pas, ou celui de la piste par un onglet (la corbeille y passe) ; la
  batterie s'écrit un fût à la fois, en pas aussi grands que ceux des
  pistes, l'afficheur montrant les trois ; sa page Son aussi, un fût à la
  fois (les fûts, ses sons d'un toucher, son timbre, puis son volume,
  son écho et Couper) ; le piano de la page Son devient un
  onglet, en grand ; les projets ont quatre boutons de 24, le reste sous
  « ⋯ » ; Réseaux et le clavier ont leurs boutons sur 22, comme le rail, et
  le clavier des touches de 24 × 24 ; la famille Carte de la vue des sons et
  la page d'un sample du Lab y sont aussi. **Live**, la scène, au doigt, suit le
  déroulé d'un set. Un set est fait de scènes, huit au plus : ce qui joue,
  la page de chaque piste, la longueur de son cycle. On les prépare
  (Scènes : Garder ici range l'état du moment dans la scène choisie ; le tempo, Taper ; quand une scène part : à
  la mesure, aux 4 mesures ou à la fin du cycle), START lance la première.
  Une scène tourne en boucle jusqu'à Suivante (→), en grand sur Jouer ; sur
  la dernière, Suivante arrête le set. Huit pads de 59 × 43 coupent et
  rétablissent pistes et fûts (un pad tenu, solo ; ce qui n'est pas dans la
  scène reste sombre, sans rouge ; quand une scène attend, ce qui va entrer
  le dit), puis Revenir à la scène ou Garder dans la scène. Gestes : Break
  (Y tenu : le kick et la basse coupés, rendus sur le 1), Roulement (X : la
  caisse à la double croche), Écho (B), le filtre en XY sur les pistes
  choisies, qui revient au relâcher. Mixage : six tranches (volume, écho,
  couper), qui suivent la scène. En Live, l'afficheur est un tableau de
  bord : la scène, sa mesure, la suivante et quand, l'accord et le suivant,
  le set entier. Une planche raconte le déroulé d'un set en cinq étapes
  (préparer, lancer, enchaîner, varier, finir), puis les écrans dans cet
  ordre, sur la démo découpée en six scènes. Le mode se voit au pied de
  l'afficheur, juste au-dessus de R (R, puis une pastille COMPO | LIVE) ; le
  bas de Live est noir, son onglet marqué de blanc. Une planche compte les
  cibles de l'écran Pas, avant et en Compo ; une autre dit où va chaque
  fonction. Dans la ROM : les scènes dans le projet (version 7), qui partent
  à la mesure, aux 4 mesures ou à la fin du cycle, le solo, le roulement, un
  volume et un écho pour toute la batterie ; les écrans de Compo, la page
  Son de la batterie, Réseaux et le clavier compris. Ce qui en
  diffère : l'écran du haut de Pas garde son titre (« sur Am », « Pas 5 /
  16 ») ; le sens de l'arpège s'écrit court (« H-B ») ; Écouter, le bouton de
  la page Accords, n'y est plus (toucher un accord le fait entendre, Y
  aussi). Pas dans la ROM : la page de chaque
  piste dans une scène (rien ne dit encore comment la choisir), une boucle
  d'accords par scène, le tempo au dixième (L tenu : ±0,1 ; le projet garde
  des BPM entiers), le « 118,0 » des maquettes s'écrivant « 118 BPM ». Pas
  vérifié sans la console : le doigt sur Suivante, sur les pads et sur les
  cibles de Compo, ce que coûte le dessin.
- **App iPhone** : l'app telle qu'elle pourrait être dessinée, sur un iPhone
  14 Pro (393 × 852 points), par `outils/maquettes_iphone.py`. **Le rendu
  « lumière » et la coque sont dans l'app** (voir « Sur l'iPhone, sans
  émulateur ») ; la page en reste la référence. Ses écrans ne sont pas
  recopiés : l'essai d'interface est compilé avec `essais/vecteur.c` à la
  place de `dessin.c`, c'est-à-dire avec la liste de dessin de l'app
  (`ios/TakoTaktDS/liste.c`), et chaque capture écrit ce que l'app reçoit de
  `ui.c` (rectangles, arrondis, textes, icônes, potentiomètres, en pixels de
  la DS), que le script redessine en vecteurs : une interface changée dans
  `ui.c` y passe seule.
  Le même écran en trois états : *Aujourd'hui* (les pixels agrandis au plus
  proche, la coque de `Console.swift`) ; *Net* (le même dessin à la
  définition de l'iPhone, en Inter, les écrans sur toute la largeur, sans
  charnière, sous un haut noir où l'encoche se perd) ; *Lumière* (ce que
  l'iPhone sait faire et pas la DS : ce qui est allumé éclaire, par un
  dégradé et un halo, les pas, les notes, les voyants, la lecture ; les
  surfaces prennent la lumière par le haut, les filets sont fins : le
  langage de l'icône). Une loupe montre le même coin quatre fois plus grand
  dans les trois. Puis des écrans de Compo et de Live en lumière, le miroir,
  l'accueil et les quatre couleurs d'accent. La coque : les touches de la DS
  seules, sans aide ni libellé, en verre sombre, de 44 points (31
  aujourd'hui), jusqu'en bas de l'écran ; tenues, elles s'allument (l'accent
  en Compo, le blanc en Live). Les règles du rendu sont écrites deux fois,
  ici (`lire()` et la classe `Ecran` du script) et dans l'app
  (`Ecran.swift`) : un changement de l'un se reporte dans l'autre. Le rendu
  « net » et l'état « Aujourd'hui » (l'app d'avant) ne sont que sur la page.

```bash
make -C essais && python3 outils/maquettes.py
```

Le script écrit `build/maquettes/project/` (un fichier `.dc.html` par écran et
`canvas.json`, à envoyer sur la toile) et `build/maquettes/apercu.html` : chaque
écran actuel, sa proposition et sa capture de l'essai d'interface. Sur une toile déjà
retouchée, n'envoyer que les écrans changés : `canvas.json` remettrait les
écrans à leur place de départ.

```bash
python3 outils/maquettes_iphone.py
```

Celui de l'app iPhone compile et lance lui-même l'essai d'interface avec
`essais/vecteur.c` (qui doit finir à 0 échec), puis écrit
`build/maquettes-iphone/project/` (un `.dc.html` par maquette) et
`build/maquettes-iphone/apercu.html`. Avec l'index de la toile en argument
(son `project/canvas.json`, relu juste avant), il écrit aussi cet index avec
sa page en plus, sans toucher aux autres pages. Les deux images de
« Aujourd'hui » sont des pièces jointes de la toile.

### Une version Mac : TakoTakt Atelier

En construction (le nom est provisoire) : une app Mac, en Electron, qui
ouvre les projets de la DS (`.sds`) et pousse leurs sons bien plus loin, avec un
moteur du même genre. Ce qu'elle ajoute est neutre à l'import : un projet y
arrive avec le son de la DS, et la pastille DS | ATELIER compare les deux. Les
technos choisies, pourquoi, et ce qui a été mesuré : `mac/TECHNOS.md` (un moteur
en C++ sur Core Audio, une interface en TypeScript dans Electron). Le plan pour
la construire, session par session : `mac/PLAN.md` ;
ce qui est fait : `mac/PLAN-FAIT.md`. Elle se compile déjà : `make -C mac`, puis
`make -C mac lancer` (elle importe un projet de la DS, les sons du Lab qu'il
nomme compris, et le joue avec son son exact ; ses écrans Son, Modulation,
Effets, Pas, Batterie et Mixage changent ce qu'on entend, un clavier MIDI la
joue ; l'écran Sonothèque fait écouter et charge les sons de `mac/sons/`, les
65 de la DS et 151 neufs) et
`make -C mac essais` ; `make -C mac paquet` en fait un DMG pour puce Apple,
signé « ad hoc » ; le mode d'emploi est dans `mac/LISEZMOI.md`. Les maquettes
sont sur une autre toile Design (« TakoTakt Atelier — maquettes de la version
Mac »), des fenêtres de 1440 × 900 reliées entre elles :

- **Écrans** : Son (trois oscillateurs dont une table d'ondes, deux filtres,
  trois enveloppes, quatre LFO ; le fil, en haut, montre l'onde à chaque étage),
  Modulation (une grille, comme les pas : une ligne par source, une colonne par
  réglage), Effets (huit emplacements par piste), Sonothèque (la liste, la carte
  des sons, Varier, Croiser), Batterie (un fût en trois couches), Pas (quatre
  mesures, des réglages verrouillés par pas, les scènes), Mixage, Importer (la
  carte de la R4).
- **Le style** : celui de la DS, agrandi. Un module est une petite DS, son écran
  au-dessus de sa façade ; la piste choisie donne sa couleur à la fenêtre, le
  citron est ce qui fait bouger le son, le blanc ce qu'on tient, l'ivoire ce
  qu'on attrape.

```bash
make -C essais && python3 outils/maquettes_mac.py
```

Le script écrit `build/maquettes-mac/project/` (la toile) et
`build/maquettes-mac/apercu/` (les mêmes écrans, dans un navigateur) ;
`python3 outils/maquettes_mac.py Pas` n'en refait qu'un. La démo, ses notes, le
spectre et le niveau de chaque piste, l'onde du kick et la place des 57 sons de
la DS sur la carte viennent du cœur, que `outils/maquettes_mac_faits.c` fait
jouer. Inventés : les réglages, les effets et les sons nouveaux (200 sons, une
visée), les projets de la carte sauf la démo, l'intensité du général, le
processeur.

**La nouvelle interface** de l'app (`mac/PLAN-INTERFACE.md`) a sa toile, « TakoTakt
Atelier — la nouvelle interface », et son script, `outils/maquettes_grille.py` :
quatre lieux (Composer, Jouer, Sculpter, Mixer), deux modes (Simple, Complet),
et les contrôleurs (l'APC mini écrit, le MiniLab 3 joue, la BCR32 plus tard).
Il écrit `build/maquettes-grille/` ; `--photos` photographie chaque écran par
Chrome sans fenêtre, pour le regarder. Les photos de référence de l'app :
`make -C mac maquettes-grille` (`mac/maquettes/grille/`).

## Organisation

```
source/main.c          la boucle (son, réseau, écrans)
source/coeur/          sans la DS : se compile aussi sur le Mac
  synthe.c             patchs, préréglages, voix, unisson, garde-fou
  rendu.itcm.arm.c     le calcul du son (ARM, mémoire rapide ITCM) : modes,
                       filtre en SMULWB, sortie sans composante continue ;
                       le bloc muet (Son ici éteint : rien ne se calcule)
  accords.c            qualités, voicings, degrés, reconnaissance
  sequenceur.c         pas, horloge interne et externe, file MIDI, le set
                       (scènes, solo, roulement) ; le miroir (les décisions
                       gardées par le chef, rejouées par le miroir)
  batterie.arm.c       les sons de la batterie, calculés d'avance (en ARM)
  rtpmidi.c            le MIDI réseau d'Apple (session et paquets)
  ensemble.c           plusieurs DS : trames du chef et des membres, écart
                       d'horloge échange par échange, accords partagés, demandes ;
                       le flot du miroir (l'état, les décisions, les reçus)
  envoi.c              le projet du chef envoyé aux membres : morceaux,
                       accusés, renvois, CRC
  colis.c              un projet et ses samples envoyés à TakoTakt Atelier (la
                       DS offre, l'Atelier demande les morceaux), ou qui en
                       viennent (la DS attend, et demande)
  projet.c             le projet, la démo et son set, la relecture
  sample.h             un sample en mémoire, ce que lit une voix
  fichier_son.c        le fichier .son de TakoTakt Lab (un patch ou un sample)
  grain.c              le moteur de grains (l'iPhone) : un nuage lu dans un
                       sample ou dans un anneau (l'écho en grains, GRAIN du Lab)
  wav.c                le WAV, écrit et lu par blocs
source/ds/             la DS
  ui.c                 les deux écrans et les commandes, Compo et Live
  ui_….h               ses fragments, un par lot du sampler : l'onglet Grain,
                       Live › Gestes, les fûts, la page Pas, Rendus, la vue
                       des sons
  rendu_projet.c       le projet rendu en WAV sans l'entendre (l'iPhone)
  dessin.c             dessin 16 bits, texte lissé, zones redessinées au besoin,
                       les palettes (Réglages › Écran)
  images.c             police Inter et icônes (fabriqué, ne pas modifier)
  reseau.c             Wi-Fi et prises UDP ; l'ensemble (sans-fil local, ou
                       par la box : UDP 5008)
  vers_atelier.c       l'envoi à TakoTakt Atelier (UDP 5009), et ce qui en vient :
                       le Wi-Fi, les fichiers de la carte, à qui écrire
  horloge_audio.c      horloge (TIMER1 et TIMER2), flux audio maxmod
  horloge_calcul.h     l'heure longue tirée des deux timers (essayée sur le Mac)
  autre_jeu.c          passer à l'autre ROM (TakoTakt Lab, ou TakoTakt DS) : la
                       trouver sur la carte, la lire, lui laisser la console
  stockage.c           projets (un fichier nommé d'après chacun), sons du Lab
                       (listés, lus) et réglages sur la carte
  samples.c            les samples du projet : lus sur la carte, gardés en
                       mémoire, donnés au synthé
  banc.c               le banc du moteur (make BANC=1) : le coût d'une voix,
                       de la batterie
essais/                essais sur le Mac : le cœur (essais.c), la carte sur un
                       dossier du Mac (carte.c, hote/fat.h), l'interface sur
                       une fausse DS (interface.c, faux_ds.c, hote/), le même
                       essai avec la liste de dessin de l'app (liste), l'app de
                       l'iPhone sans sa coque (iphone.c)
labo/                  TakoTakt Lab, la ROM qui fabrique des sons (voir
                       labo/LISEZMOI.md, son mode d'emploi)
  source/modele/       le son en cours, ses réglages, l'historique, la phrase,
                       la prise, la carte (sans la DS)
  source/moteur/       ce que le Lab calcule en plus : les effets, le
                       mouvement, le rendu en sample (sans la DS)
  source/ui/           le kit, les pages de l'écran du bas, les vues du haut
  source/ds/           l'horloge, le son, la carte et le micro de la DS
  arm7/                l'ARM7 du Lab : le gain du micro
  essais/              les essais sur le Mac ; captures/, une par planche
  maquettes/           les photos des planches (outils/maquettes_labo.py)
ios/                   l'app de l'iPhone, sans émulateur (prototype)
  TakoTaktDS.xcodeproj le projet Xcode : la coque, le code de la DS (sauf
                       main.c, horloge_audio.c, reseau.c, banc.c, ui.c et
                       dessin.c), la nouvelle interface (pieuvre/source, sauf
                       trait/ecrans.c) ; les polices Inter
  TakoTaktDS/crayon.c  la nouvelle interface tracée à la définition de
                       l'iPhone, et donnée à la coque par bandes
  TakoTaktDS/liste.c   la liste de dessin du Lab : ce que son interface dessine,
                       gardé zone par zone et publié pour la coque (contient
                       dessin.c)
  TakoTaktDS/console.c la boucle de main.c dans son fil, touches et stylet,
                       écrans, la carte dans les documents de l'app
  TakoTaktDS/son.c     horloge en tops du bus, l'anneau du son, la charge
  TakoTaktDS/reseau_iphone.c le Wi-Fi de l'iPhone, les prises de reseau.c :
                       la session du Mac, l'ensemble par la box, le miroir
  TakoTaktDS/coque.c   ce que les jeux demandent à la coque (importer,
                       partager)
  TakoTaktDS/maj.c     la mise à jour de l'app : l'état entre l'interface et
                       la coque
  TakoTaktDS/jeux.c    les deux jeux de l'app : lequel est en scène, à qui
                       vont les touches, le stylet et le fil du son
  TakoTaktDS/*.swift   la coque : les écrans de TakoTakt DS (EcranFin.swift),
                       ceux du Lab redessinés d'après leur liste
                       (Ecran.swift ; Icones.swift, fabriqué), les
                       deux jeux côte à côte et le glissé de l'un à l'autre
                       (Console.swift), les touches (Touches.swift),
                       AVAudioEngine (Son.swift), le micro du Lab
                       (Micro.swift), les fichiers importés, partagés ou
                       ouverts « avec » l'app, les zips, la copie dans iCloud
                       Drive (Coque.swift), la mise à jour depuis GitHub
                       (MiseAJour.swift)
  TakoTaktLab/         la bibliothèque du Lab (la cible TakoTaktLab : labo/source,
                       le cœur compilé avec LABO, symboles cachés) : console.c,
                       son.c et liste.c de TakoTaktDS/ compilés pour lui
                       (console_lab.c, son_lab.c, liste_lab.c), micro.c (le
                       micro de l'iPhone), coque_lab.c (deux doigts, un casque)
  TakoTaktDS/AppIcon.icon  l'icône (fabriquée par outils/icone.py)
3ds/                   la version 3DS, native (prototype)
  Makefile             takotakt.3dsx (MESURE=1 : takotakt-mesure.3dsx)
  source/console.c     la boucle de main.c, la fausse libnds rendue vraie
  source/son.c         les morceaux donnés au DSP, l'heure des trames, la charge
  source/agrandir.c    l'image de la DS en 320 × 240 (sans libctru, essayé)
  source/materiel.c    libctru : écrans, touches, DSP, compteur, Wi-Fi
mac/TECHNOS.md         les technos choisies pour l'app Mac, TakoTakt Atelier
mac/PLAN.md            le plan pour la construire, une fiche par session
mac/CLAUDE.md          les règles que suivent ces sessions
box/                   la box : l'appli d'un téléphone Android devenu le
                       point d'accès de la DS et de l'iPhone
  src/…/Box.java       l'écran d'accueil : écran allumé, point d'accès relancé
  src/…/Partage.java   l'état du point d'accès, son allumage (TetheringManager)
  src/…/Sonde.java     chaque seconde : la recherche, la cadence des pings, les
                       durées de vie, les noms mDNS
  src/…/Pingueur.java  les pings dans l'appli (prise ICMP), l'iPhone éveillé
  src/…/Appareils.java les appareils et leurs cartes (sans Android, essayé)
  src/…/Vue.java       le dessin, aux couleurs de TakoTakt : le réseau, la scène
  src/…/Visualiseur.java  le visualiseur, en paysage, noir et blanc
  src/…/Coeur.java     le miroir sourd en C, vu de Java
  src/…/Miroir.java    le réseau du miroir : chercher le chef, le suivre
  src/…/Scene.java     les décisions faites à leur heure, pour l'écran et la boîte
  src/…/Jam.java       un jam et son fichier MIDI
  src/…/BoiteNoire.java  chaque jam gardé, du départ à l'arrêt
  jni/spectateur.c     le miroir sourd : ensemble.c tel quel, ses appels au
                       séquenceur et au synthé notés au lieu d'être joués
  jni/jni.c            le même, pour Java
  essais/              les essais sur le Mac (Java et C) ; chef_essai.c, un
                       chef pour essayer sans DS
ipad/                  l'app du premier iPad mini (iOS 9, armv7), sans Xcode :
                       TakoTakt DS et TakoTakt Lab
  Makefile             compile et lie pour armv7 (make -C ipad), ou le simulateur ;
                       le Lab dans un objet à part, symboles cachés
  souches.txt          ce que l'app prend à iOS 9 ; souches.py en fait les
                       souches à lier
  TakoTaktDS.entitlements  les droits d'iCloud, signés si le profil les accorde
  source/disposition.c les deux planches (couchée, debout) et les doigts : le
                       stylet, les touches, le glissé d'un jeu à l'autre, le pincement
  source/dessin_ipad.c le dessin de la DS (il contient dessin.c) ; lab/dessin_lab.c,
                       celui du Lab
  source/*.m           la coque : l'app (main.m), les écrans des deux jeux
                       (Coque.m), les touches (Touches.m), le son et le micro
                       (Sortie.m), importer et partager (Fichiers.m), la copie
                       dans iCloud Drive et la reprise (Nuage.m)
outils/box.sh          fabrique l'appli de la box (--installer : sur le téléphone ;
                       --jams : les jams sur le Mac ; --chef : un chef d'essai)
outils/mesurer.sh      le banc, la charge de la démo et celle du Lab, lus au journal de
                       melonDS
outils/sauts.sh        les deux ROM de la DS se lancent l'une l'autre dans melonDS
outils/trois_ds.sh     compile la version 3DS, dans l'image Docker de devkitPro
outils/ipad.sh         l'app de l'iPad mini : la signer (--signer), l'installer
                       sur l'iPad branché (--installer), lire son journal
                       (--journal), par ipad_installer.c
outils/images.swift    fabrique source/ds/images.c (swift outils/images.swift) et
                       ios/TakoTaktDS/Icones.swift, les mêmes icônes en vecteurs
outils/carte_delta.sh  la carte SD pour Delta (build/delta/)
outils/publier_3ds.sh  publie la version 3DS sur GitHub (release 3ds-N)
outils/publier_roms.sh publie les deux ROM de la DS sur GitHub (release roms-N)
outils/publier_iphone.sh  publie l'app de l'iPhone sur GitHub (release iphone-N)
outils/maquettes.py    les maquettes de l'interface (build/maquettes/)
outils/maquettes_proposition.py   la nouvelle interface proposée, en maquettes
outils/maquettes_modes.py         Compo et Live : deux modes, la gâchette R
outils/maquettes_mac.py           une version Mac, en maquettes (build/maquettes-mac/)
outils/maquettes_mac_base.py      ses éléments : teintes, modules, cellules, fenêtre
outils/maquettes_mac_faits.c      ce que le cœur de la DS dit de la démo et des sons
outils/maquettes_grille.py        la nouvelle interface de la version Mac (build/maquettes-grille/)
outils/maquettes_grille_base.py   ses éléments : teintes, pads, couronnes, fenêtre, le morceau montré
outils/maquettes_grille_manettes.py  ses contrôleurs dessinés : APC mini, MiniLab 3, BCR32
outils/maquettes_labo.py          TakoTakt Lab (build/maquettes-labo/ ; --photos :
                       labo/maquettes/), la carte du son et les neuf types
                       de sampling compris (le plan : labo/PLAN-TYPES.md)
outils/maquettes_iphone.py        l'app iPhone, d'après l'interface elle-même
                       (build/maquettes-iphone/) ; essais/vecteur.c écrit à
                       chaque capture la liste de dessin de l'app (liste.c)
morceaux/              des morceaux transcrits en projets, à copier dans
                       takotakt/projets/ sur la carte
  sds.py               écrit un projet (.sds) : l'image de projet_t
  red_blue.py          « Rëd Blue » (MANARËM) relevé sur l'enregistrement :
                       écrit red_blue.sds (python3 morceaux/red_blue.py)
  see_you_soon.py      « See You Soon » (boisha), de la techno, avec des sons à
                       lui (pas des préréglages) : écrit see_you_soon.sds
  moon.py              « Moon (And It Went Like) » (Julia Minkin et Kid
                       Francescoli), à demi-tempo : écrit
                       moon_and_it_went_like.sds (python3 morceaux/moon.py)
```

## Licences

La police Inter est sous SIL Open Font License 1.1
(`outils/polices/Inter-LICENSE-OFL.txt`) ; l'appli de la box l'emporte avec
sa licence. La ROM contient libnds (zlib, avec FatFs), maxmod
(ISC) et DSWiFi (MIT, avec lwIP sous licence BSD) de BlocksDS.
