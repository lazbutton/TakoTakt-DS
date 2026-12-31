// La réserve des instruments : des sons du synthé que la ROM n'a pas encore, à choisir à l'oreille (reserve_instruments.c).
// { nom, nom à l'écran, famille, phrase qui l'essaie, ce que c'est, ses réglages } : ce qui n'est pas dit est neutre (NEUTRE).

static const instrument_t INSTRUMENTS[] =
{
    // --- Basses
    I("Neuro", "NEURO", "BASSES", BASSE, "repliée, vivante, elle mâche", OSC(SCIE, CARRE, 24, 9, 64), F(BANDE, 62, 70, 64, 20), EA(0, 0, 127, 40), L1(SIN, 64, 0, 70, 40), T1(7, 0), SUBO(100, SUB_SINUS), SAT(100, SATUR_PLI), G(20, LEG), VOL(124)),
    I("Donk", "DONK", "BASSES", BASSE, "le tuyau qu'on tape, la bouncy", OSC(SIN, SIN, 24, 0, 0), FM(20, 118), EH(0, 38, 0, 38), EA(0, 66, 0, 45), VOL(127)),
    I("Basse orgue", "ORGAN BASS", "BASSES", BASSE, "la house des années 90, ronde et creuse", OSC(SIN, SIN, 43, 0, 40), F(BAS, 98, 0, 64, 0), EA(0, 78, 60, 38), SUBO(60, SUB_SINUS), SAT(40, SATUR_DOUCE), G(0, MONO), VOL(115)),
    I("Basse garage", "UK GARAGE", "BASSES", BASSE, "un sinus et une pointe, très court", OSC(SIN, CARRE, 36, 0, 55), F(BAS, 74, 25, 90, 30), EF(0, 45, 0, 35), EA(0, 74, 30, 40), PITCH(74), EH(0, 34, 0, 30), SAT(55, SATUR_DOUCE), G(0, MONO), VOL(127)),
    I("Slap", "SLAP", "BASSES", BASSE, "le pouce sur la corde", OSC(SCIE, TRI, 24, 0, 64), F(BAS, 56, 35, 118, 50), EF(0, 42, 12, 40), EA(0, 84, 20, 34), VF(100), BR(30), CLAQUE_(70), PITCH(70), EH(0, 25, 0, 25), G(0, MONO), VOL(127)),
    I("Grosse basse", "FAT BASS", "BASSES", BASSE, "trois ondes à l'unisson, le filtre à l'ancienne", OSC(SCIE, CARRE, 24, 6, 64), F(BAS24, 54, 35, 92, 40), EF(0, 70, 20, 50), EA(0, 80, 90, 40), SUBO(90, SUB_CARRE), SAT(60, SATUR_DOUCE), G(22, LEG), VF(40), VOL(107)),
    I("808 sale", "808 FUZZ", "BASSES", BASSE, "la même, saturée, avec des glissés", OSC(SIN, SIN, 24, 0, 0), EA(0, 110, 20, 60), PITCH(84), EH(0, 38, 0, 30), SAT(112, SATUR_PLI), F(BAS, 100, 0, 64, 20), G(60, LEG), VOL(80)),
    I("FM dure", "FM HARD", "BASSES", BASSE, "l'indice à fond, du métal dans le grave", OSC(SIN, CARRE, 24, 0, 0), FM(60, 112), EH(0, 66, 20, 45), EA(0, 85, 80, 35), SAT(70, SATUR_DURE), F(BAS, 90, 10, 64, 20), G(20, LEG)),
    I("Fuzz", "FUZZ", "BASSES", BASSE, "une pédale à neuf volts, pile morte", OSC(CARRE, SCIE, 24, 2, 40), SAT(125, SATUR_DURE), F(BANDE, 78, 30, 64, 40), EA(0, 0, 127, 35), LOFI_(45), G(18, LEG), VOL(127)),
    // --- Claviers et cordes pincées
    I("Orgue jazz", "DRAWBAR", "KEYS", CLAVIER, "trois tirettes et le clic de la touche", OSC(SIN, SIN, 43, 1, 55), SUBO(90, SUB_SINUS), EA(0, 0, 127, 25), BR(20), CLAQUE_(90), EF(0, 20, 0, 20), L1(SIN, 98, 6, 0, 0), L2(SIN, 98, 0, 0, 22, 0), SAT(35, SATUR_DOUCE), ECHO(15), VOL(76)),
    I("Clavinet funk", "FUNK CLAV", "KEYS", CLAVIER, "le filtre s'ouvre à chaque coup", OSC(CARRE, SCIE, 24, 2, 40), LARG(90), F(BANDE, 66, 70, 106, 60), EF(0, 52, 10, 30), EA(0, 78, 40, 25), VF(110), SAT(50, SATUR_DOUCE), VOL(127)),
    I("Épinette", "SPINET", "KEYS", CLAVIER, "un clavecin de poche, tout en aigu", OSC(CARRE, SCIE, 48, 3, 45), LARG(80), F(HAUT, 55, 5, 64, 40), EA(0, 80, 0, 62), ECHO(30), VOL(127)),
    I("Banjo", "BANJO", "KEYS", ARPEGE, "une peau sous les cordes", OSC(CARRE, SCIE, 36, 4, 50), LARG(95), F(BAS, 88, 40, 92, 64), EF(0, 40, 0, 40), EA(0, 76, 0, 50), SAT(40, SATUR_DOUCE), VF(60), ECHO(15), VOL(110)),
    I("Sitar", "SITAR", "KEYS", MELODIE, "la corde bourdonne et se tord", OSC(SCIE, CARRE, 24, 7, 60), LARG(100), F(BAS, 78, 70, 92, 60), EF(0, 78, 30, 60), EA(0, 108, 0, 80), PITCH(61), EH(0, 50, 0, 40), L1(SIN, 92, 8, 25, 0), T1(0, 80), G(0, MONO), SAT(40, SATUR_DOUCE), ECHO(40), VOL(101)),
    // --- Accords courts
    I("Stab détroit", "DETROIT STB", "STABS", STAB, "une quinte et une septième dans la brume", OSC(SCIE, SCIE, 34, 4, 60), F(BAS, 64, 25, 94, 30), EF(0, 64, 0, 55), EA(0, 78, 0, 62), UNI(1, 25, 110), SAT(25, SATUR_DOUCE), ECHO(75), VOL(109)),
    // --- Solos
    I("Super solo", "SUPER LEAD", "LEADS", MELODIE, "trois scies par note, large comme un stade", OSC(SCIE, SCIE, 24, 12, 64), F(BAS, 104, 10, 64, 40), EA(4, 0, 127, 62), UNI(3, 62, 127), G(22, MONO), ECHO(60), VOL(127)),
    I("Cri", "SCREECH", "LEADS", MELODIE, "le hurlement du hardstyle", OSC(CARRE, SCIE, 24, 6, 60), LARG(70), F(BANDE, 88, 100, 76, 60), EF(10, 70, 40, 50), EA(0, 0, 127, 40), SAT(118, SATUR_DURE), PITCH(74), EH(0, 45, 0, 30), L1(SIN, 104, 14, 20, 0), T1(0, 70), G(40, LEG), ECHO(45), VOL(95)),
    I("Trance", "TRANCE LEAD", "LEADS", MELODIE, "deux scies serrées et beaucoup d'air", OSC(SCIE, SCIE, 36, 6, 45), F(BAS, 94, 20, 74, 40), EF(0, 76, 60, 60), EA(2, 80, 110, 66), UNI(2, 40, 120), ECHO(85), VOL(126)),
    I("Console aiguë", "CHIP LEAD", "LEADS", MELODIE, "un héros de jeu vidéo qui court", OSC(CARRE, CARRE, 24, 0, 0), LARG(100), EA(0, 80, 100, 18), PITCH(70), EH(0, 20, 0, 15), L1(TRIA, 104, 20, 0, 40), T1(0, 60), LOFI_(30), G(0, MONO), ECHO(35), VOL(89)),
    I("Sync hurlant", "SYNC SCREAM", "LEADS", MELODIE, "l'oscillateur esclave monte jusqu'à déchirer", OSC(SCIE, SCIE, 36, 0, 110), SYNC(118), EH(20, 84, 40, 60), F(BAS, 98, 10, 64, 40), EA(2, 0, 127, 52), G(38, LEG), SAT(55, SATUR_DOUCE), ECHO(55), VOL(70)),
    I("Pulse fin", "THIN PULSE", "LEADS", MELODIE, "à peine une ligne, très nasale", OSC(CARRE, CARRE, 36, 4, 40), LARG(118), F(HAUT, 50, 5, 64, 40), EA(3, 0, 127, 45), L1(SIN, 98, 9, 0, 0), T1(0, 80), G(20, LEG), ECHO(55), VOL(105)),
    I("FM sale", "DIRTY FM", "LEADS", MELODIE, "deux opérateurs qui se disputent", OSC(CARRE, SIN, 36, 5, 0), FM(48, 90), EH(0, 80, 50, 55), EA(2, 0, 127, 48), SAT(80, SATUR_PLI), G(26, LEG), ECHO(50), VOL(83)),
    I("Anneau", "RING LEAD", "LEADS", MELODIE, "chaque note sonne à côté d'elle-même", OSC(SCIE, SIN, 29, 0, 110), RING, F(BAS, 94, 15, 64, 40), EA(2, 0, 127, 50), G(22, LEG), ECHO(60), VOL(122)),
    I("Trompette", "TRUMPET", "LEADS", MELODIE, "le son s'ouvre après l'attaque", OSC(SCIE, CARRE, 24, 2, 30), LARG(50), F(BAS, 72, 45, 96, 70), EF(28, 66, 70, 45), EA(18, 70, 118, 40), PITCH(60), EH(0, 30, 0, 25), L1(SIN, 96, 8, 4, 0), T1(0, 95), G(12, LEG), VF(60), ECHO(35), VOL(105)),
    I("Hautbois", "OBOE", "LEADS", MELODIE, "l'anche double, étroite et triste", OSC(CARRE, SCIE, 24, 2, 45), LARG(95), F(BANDE, 82, 35, 70, 60), EF(20, 70, 90, 50), EA(26, 0, 127, 44), L1(SIN, 96, 10, 5, 0), T1(0, 85), G(10, LEG), ECHO(45), VOL(127)),
    I("Harmonica", "HARMONICA", "LEADS", MELODIE, "deux anches qui battent, un train au loin", OSC(CARRE, CARRE, 24, 9, 60), LARG(60), F(BANDE, 86, 25, 64, 50), EA(26, 0, 127, 44), BR(26), L2(SIN, 96, 0, 15, 30, 0), PITCH(61), EH(0, 45, 0, 30), G(16, LEG), ECHO(40), VOL(127)),
    I("Cornemuse", "BAGPIPE", "LEADS", MELODIE, "elle ne reprend jamais son souffle", OSC(CARRE, SCIE, 24, 6, 50), LARG(100), SUBO(60, SUB_CARRE), F(BAS, 90, 30, 64, 40), EA(6, 0, 127, 30), UNI(1, 20, 50), G(0, LEG), ECHO(30), VOL(98)),
    I("Mandoline", "TREMOLO GTR", "LEADS", MELODIE, "une corde qu'on répète très vite", OSC(SCIE, CARRE, 24, 5, 50), LARG(60), F(BAS, 82, 15, 76, 60), EA(0, 0, 118, 48), L2(SCIED, 118, 0, 30, 90, 0), G(0, MONO), ECHO(45), VOL(127)),
    // --- Cloches
    I("Tubulaire", "TUBULAR", "BELLS", CLOCHE, "les grands tubes de l'orchestre", OSC(SIN, SIN, 38, 6, 0), FM(24, 82), EH(0, 100, 10, 95), EA(0, 114, 0, 108), ECHO(70), VOL(61)),
    I("Enclume", "ANVIL", "BELLS", CLOCHE, "du fer froid", OSC(CARRE, SIN, 42, 7, 100), RING, F(HAUT, 72, 10, 64, 30), EA(0, 84, 0, 80), ECHO(45), VOL(127)),
    // --- Voix
    I("Murmure", "WHISPER", "VOICES", NAPPE, "du souffle qui a presque une note", OSC(BRUIT, TRI, 24, 0, 50), F(BANDE, 82, 92, 64, 100), EA(58, 80, 110, 84), L1(DERIVE, 80, 0, 25, 0), VOL(96), ECHO(90)),
    // --- Textures
    I("Radio", "RADIO", "TEXTURES", NAPPE, "une station qu'on n'attrape pas", OSC(SIN, BRUIT, 24, 0, 60), F(BANDE, 82, 70, 64, 30), EA(20, 0, 127, 60), L1(HASARD, 84, 30, 60, 0), L2(DERIVE, 90, 0, 0, 60, 0), LOFI_(60), VOL(108), ECHO(35)),
    I("Vent", "DRAFT", "TEXTURES", NAPPE, "il siffle sous la porte", OSC(BRUIT, BRUIT, 24, 0, 0), F(BANDE, 72, 105, 64, 30), EA(80, 0, 127, 100), L1(DERIVE, 62, 0, 70, 0), VOL(69), ECHO(55)),
    I("Bulles", "BUBBLES", "TEXTURES", NAPPE, "un aquarium, des notes au hasard", OSC(SIN, SIN, 36, 0, 40), EA(4, 0, 127, 60), L1(HASARD, 64, 110, 0, 0), T1(11, 0), L2(SCIED, 64, 0, 0, 120, 0), T2(11, 0), VOL(82), ECHO(80)),
    I("Néon", "NEON", "TEXTURES", NAPPE_BASSE, "un tube qui grésille dans un couloir", OSC(CARRE, SCIE, 48, 3, 50), LARG(110), F(HAUT, 60, 30, 64, 10), EA(20, 0, 127, 50), L2(HASARD, 112, 0, 0, 80, 0), BR(30), VOL(118), ECHO(45)),
    I("Pluie", "RAIN", "TEXTURES", NAPPE, "des gouttes serrées, sans note", OSC(BRUIT, BRUIT, 24, 0, 0), F(HAUT, 98, 10, 64, 0), EA(70, 0, 127, 90), L2(HASARD, 122, 0, 50, 100, 0), VOL(111), ECHO(40)),
    // --- Bruitages
    I("Alarme", "ALARM", "FX", TENUE, "deux notes, à la croche", OSC(CARRE, CARRE, 24, 0, 0), LARG(40), F(BAS, 96, 5, 64, 0), EA(0, 0, 127, 25), L1(CAR, 64, 90, 0, 0), T1(9, 1), VOL(39), ECHO(35)),
    I("Soucoupe", "UFO", "FX", TENUE, "elle hésite, puis repart", OSC(SIN, SIN, 31, 0, 40), RING, EA(20, 0, 127, 80), L1(SIN, 104, 60, 0, 0), L2(SIN, 50, 80, 0, 0, 0), VOL(56), ECHO(90)),
    I("Téléphone", "PHONE", "FX", TENUE, "il sonne chez quelqu'un d'autre", OSC(CARRE, SIN, 28, 0, 50), F(BANDE, 88, 30, 64, 0), EA(0, 0, 127, 30), L1(CAR, 118, 40, 0, 0), L2(CAR, 64, 0, 0, 127, 0), T2(4, 1), LOFI_(40), VOL(104), ECHO(20)),
    I("Hélico", "CHOPPER", "FX", TENUE, "des pales, juste au-dessus", OSC(BRUIT, SCIE, 12, 0, 35), F(BAS, 62, 40, 64, 0), EA(30, 0, 127, 70), L2(SCIED, 64, 0, 60, 125, 0), T2(13, 0), SAT(50, SATUR_DOUCE), VOL(85), ECHO(25)),
    I("Mitraillette", "LASER GUN", "FX", TENUE, "un rayon à chaque double croche", OSC(SCIE, SIN, 24, 0, 60), F(BAS, 100, 10, 64, 0), EA(0, 0, 127, 25), L1(SCIED, 64, 127, 0, 0), T1(11, 1), L2(SCIED, 64, 0, 0, 90, 0), T2(11, 1), VOL(73), ECHO(40)),
};
