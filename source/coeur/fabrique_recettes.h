// TakoTakt DS : les recettes de la fabrique (fabrique.h), un son de batterie chacune, dans l'ordre de NOMS_MODELES après les
// premiers sons de chaque fût. Un projet garde le rang d'un son : une recette neuve va à la fin de son fût, jamais au milieu.
//
// Une recette sonne telle qu'écrite aux réglages d'un projet neuf. Ce qui n'y est pas dit vaut zéro : pas cette couche-là.
// Les durées de départ, avant « duree » : 285 ms pour le kick, 191 pour la caisse, 68 pour le charley ; 800 ms au plus.
// Réglées à la mesure (essais/fabrique.c : durée, brillance, attaque, ressemblances), pas à l'oreille.

#ifndef FABRIQUE_RECETTES_H
#define FABRIQUE_RECETTES_H

// --- Kick : 55 -----------------------------------------------------------------------------------------------------------------------

static const fab_recette_t FAB_KICKS[] =
{
    // Les boîtes à rythmes
    {   // 909 : une chute franche vers 50 Hz, un claquement, un peu de saturation
        .duree = 1.4f,
        .corps = { .hz = 50, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 4.4f, .chute_ms = 24, .clac_hz = 400, .clac_ms = 2 },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 2000, 2.4f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f },
        .graine = 6, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 4,
    },
    {   // 707 : court, plein, le carton d'une puce
        .duree = 0.7f,
        .corps = { .hz = 63, .octaves = 1, .niveau = 1, .chute = 2.2f, .chute_ms = 11 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.5f, .octaves = 0.5f, .bande = 1500, .q = 0.8f, .declin = 0.14f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.3f, .bits = 9, .coupe = 7000 },
        .graine = 7, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3,
    },
    {   // Numérique : la prise d'une vraie grosse caisse, en huit bits
        .duree = 0.8f,
        .corps = { .hz = 58, .octaves = 1, .niveau = 1, .chute = 2.8f, .chute_ms = 7, .partiels = { { 1.6f, 0.3f, 0.4f }, { 2.7f, 0.2f, 0.2f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.9f, .octaves = 0.4f, .bande = 3200, .q = 1.2f, .declin = 0.1f },
        .couleur = { .bits = 8, .tient = 2 },
        .graine = 10, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3,
    },
    {   // 8 bits : le carré d'une console de poche
        .duree = 0.78f,
        .corps = { .onde = FAB_CARRE, .hz = 49, .octaves = 1, .niveau = 0.9f, .tenu = 0.2f, .chute = 11, .chute_ms = 30 },
        .couleur = { .bits = 4, .tient = 3 },
        .graine = 11, .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2.2f,
    },
    {   // DMX : le pied du hip-hop des débuts, mat, un clou devant
        .duree = 0.62f,
        .corps = { .hz = 66, .octaves = 1, .niveau = 1, .tenu = 0.15f, .chute = 2.4f, .chute_ms = 6 },
        .clic = { FAB_CLIC_SINUS, 0.6f, 1500, 2.5f },
        .couleur = { .satur = FAB_TANH, .pousse = 2, .bits = 7, .tient = 2, .coupe = 5000 },
        .graine = 41, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 3,
    },
    {   // SP-12 : pris dans un vieil échantillonneur, trop fort
        .duree = 0.9f,
        .corps = { .hz = 53, .octaves = 1, .niveau = 1, .tenu = 0.2f, .chute = 3, .chute_ms = 10, .partiels = { { 2.4f, 0.35f, 0.25f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.8f, .octaves = 0.4f, .bande = 1100, .q = 0.7f, .declin = 0.25f },
        .couleur = { .satur = FAB_NET, .pousse = 2.2f, .bits = 6, .tient = 4 },
        .graine = 42, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 3,
    },
    {   // Hexagone : le pad électronique à six côtés : un sinus qui plonge, un souffle
        .duree = 1.25f,
        .corps = { .hz = 50, .octaves = 1, .niveau = 1, .chute = 4.5f, .chute_ms = 62 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.7f, .octaves = 0.5f, .haut = 500, .bas = 3500, .declin = 0.22f },
        .graine = 44, .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2.4f,
    },
    {   // Jouet : un clavier pour enfants
        .duree = 0.38f,
        .corps = { .onde = FAB_CARRE, .hz = 88, .octaves = 1, .niveau = 0.8f, .chute = 1.6f, .chute_ms = 14 },
        .couleur = { .bits = 5, .tient = 4, .coupe = 2600 },
        .graine = 45, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 2,
    },
    {   // Salon : l'accompagnement d'un orgue de famille
        .duree = 0.7f,
        .corps = { .hz = 71, .octaves = 1, .niveau = 1, .chute = 0.4f, .chute_ms = 5, .partiels = { { 3, 0.22f, 0.5f } } },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f, .biais = 0.5f, .coupe = 1500 },
        .graine = 47, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 4,
    },
    // Le grave
    {   // Sub : un sinus, long, presque sans attaque
        .duree = 2.5f,
        .corps = { .hz = 41, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 0.9f, .chute_ms = 30 },
        .couleur = { .satur = FAB_TANH, .pousse = 0.7f },
        .graine = 12, .timbre = FAB_T_POUSSE, .t_bas = 0.5f, .t_haut = 6,
    },
    {   // Trap : la 808 longue et saturée
        .duree = 2.7f,
        .corps = { .hz = 45, .octaves = 1, .niveau = 1, .tenu = 0.25f, .chute = 5.5f, .chute_ms = 9 },
        .clic = { FAB_CLIC_BRUIT, 0.3f, 4000, 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 3.4f, .biais = 0.25f, .coupe = 6000 },
        .graine = 13, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 3,
    },
    {   // Plongeon : la hauteur descend tout du long
        .duree = 1.9f,
        .corps = { .hz = 38, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 5, .chute_ms = 95 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f },
        .graine = 14, .timbre = FAB_T_CHUTE, .t_bas = 0.25f, .t_haut = 2.6f,
    },
    {   // Boum : très grave, le sol gronde dessous
        .duree = 2.7f,
        .corps = { .hz = 35, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 3.2f, .chute_ms = 26 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 5, .octaves = 1, .haut = 30, .bas = 95, .declin = 0.9f, .attaque_ms = 14 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f },
        .graine = 15, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.8f,
    },
    {   // 808 sale : la 808 poussée jusqu'à grogner
        .duree = 2.6f,
        .corps = { .hz = 48, .octaves = 1, .niveau = 1, .tenu = 0.45f, .chute = 3, .chute_ms = 14 },
        .couleur = { .satur = FAB_PLI, .pousse = 1.9f, .biais = 0.3f, .coupe = 2600 },
        .graine = 48, .timbre = FAB_T_POUSSE, .t_bas = 0.35f, .t_haut = 1.9f,
    },
    {   // 808 brève : la 808, coupée aux ciseaux
        .duree = 1.0f,
        .corps = { .hz = 47, .octaves = 1, .niveau = 1, .tenu = 0.75f, .chute = 4.5f, .chute_ms = 7 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.7f, .porte = 0.1f },
        .graine = 49, .timbre = FAB_T_POUSSE, .t_bas = 0.4f, .t_haut = 6,
    },
    {   // Sous-sol : une basse derrière un mur
        .duree = 2.2f,
        .corps = { .onde = FAB_SCIE, .hz = 41, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 2.2f, .chute_ms = 20 },
        .couleur = { .balai = 95, .balai_chute = 5, .balai_ms = 40, .balai_q = 1.6f },
        .graine = 55, .timbre = FAB_T_BALAI, .t_bas = 0.2f, .t_haut = 3,
    },
    // La techno
    {   // Club : la même famille, plus longue, tenue, le bas en avant
        .duree = 1.7f,
        .corps = { .hz = 47, .octaves = 1, .niveau = 1, .tenu = 0.22f, .chute = 6, .chute_ms = 15, .clac_hz = 900, .clac_ms = 1.5f },
        .clic = { FAB_CLIC_SINUS, 0.35f, 2600, 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.4f, .biais = 0.1f },
        .graine = 16, .timbre = FAB_T_POUSSE, .t_bas = 0.45f, .t_haut = 3,
    },
    {   // Hangar : un coup sec, puis la salle
        .duree = 2.1f,
        .corps = { .hz = 49, .octaves = 1, .niveau = 1, .declin = 0.55f, .tenu = 0.2f, .chute = 5, .chute_ms = 13, .clac_hz = 700, .clac_ms = 2 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.1f, .octaves = 0.7f, .haut = 90, .bas = 420, .attaque_ms = 45 },
        .couleur = { .satur = FAB_TANH, .pousse = 2.6f, .biais = 0.12f },
        .graine = 17, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3.2f,
    },
    {   // Minimal : à peine un coup
        .duree = 0.36f,
        .corps = { .hz = 51, .octaves = 1, .niveau = 1, .chute = 1.8f, .chute_ms = 5 },
        .clic = { FAB_CLIC_SINUS, 0.9f, 2300, 1.4f },
        .graine = 18, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 3,
    },
    {   // Électro : un triangle qui tombe de haut
        .duree = 0.95f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 53, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 9.5f, .chute_ms = 17 },
        .clic = { FAB_CLIC_BRUIT, 0.3f, 3000, 1.5f },
        .graine = 20, .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2.2f,
    },
    {   // Psy : le point d'attaque de la trance, très haut et très bref, puis une basse courte
        .duree = 0.72f,
        .corps = { .hz = 55, .octaves = 1, .niveau = 1, .tenu = 0.35f, .chute = 11, .chute_ms = 7.5f, .clac_hz = 5200, .clac_ms = 0.9f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.8f },
        .graine = 22, .timbre = FAB_T_CHUTE, .t_bas = 0.3f, .t_haut = 2.4f,
    },
    {   // House : rond et franc, celui qu'on mixe
        .duree = 1.15f,
        .corps = { .hz = 53, .octaves = 1, .niveau = 1, .tenu = 0.12f, .chute = 3, .chute_ms = 18, .clac_hz = 260, .clac_ms = 4 },
        .clic = { FAB_CLIC_BRUIT, 0.35f, 5000, 1.5f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.1f },
        .graine = 56, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 5,
    },
    {   // Berlin : lourd, saturé, sans aigu
        .duree = 1.6f,
        .corps = { .hz = 45, .octaves = 1, .niveau = 1, .tenu = 0.25f, .chute = 7, .chute_ms = 11 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.5f, .octaves = 0.8f, .haut = 60, .bas = 260, .declin = 0.7f, .attaque_ms = 25 },
        .couleur = { .satur = FAB_TANH, .pousse = 4.5f, .biais = 0.2f, .coupe = 1100 },
        .graine = 59, .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 2.4f,
    },
    {   // Dub techno : le coup, puis son écho qui s'enfonce
        .duree = 2.7f,
        .corps = { .hz = 49, .octaves = 1, .niveau = 1, .declin = 0.2f, .chute = 4, .chute_ms = 12 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f, .echo_ms = 118, .echo = 0.55f, .echo_coupe = 380 },
        .graine = 60, .timbre = FAB_T_ECHO, .t_bas = 0, .t_haut = 1.6f,
    },
    {   // Peak : énorme, tenu, fait pour trois heures du matin
        .duree = 1.5f,
        .corps = { .hz = 49, .octaves = 1, .niveau = 1, .tenu = 0.45f, .chute = 9, .chute_ms = 13, .clac_hz = 2200, .clac_ms = 1 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.4f, .octaves = 0.3f, .haut = 3000, .declin = 0.05f },
        .couleur = { .satur = FAB_TANH, .pousse = 5 },
        .graine = 62, .timbre = FAB_T_POUSSE, .t_bas = 0.2f, .t_haut = 4,
    },
    {   // Caoutchouc : il rebondit
        .duree = 0.8f,
        .corps = { .hz = 57, .octaves = 1, .niveau = 1, .tenu = 0.2f, .chute = 2, .chute_ms = 35, .fm = 2.2f, .fm_rapport = 0.5f, .fm_ms = 90 },
        .graine = 63, .timbre = FAB_T_FM, .t_bas = 0, .t_haut = 3.2f,
    },
    {   // Moteur : un grave qui ronfle
        .duree = 1.2f,
        .corps = { .onde = FAB_SCIE, .hz = 52, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 5, .chute_ms = 14 },
        .couleur = { .satur = FAB_TANH, .pousse = 2, .balai = 160, .balai_chute = 9, .balai_ms = 30, .balai_q = 1.4f },
        .graine = 64, .timbre = FAB_T_BRILLANCE, .t_bas = -0.8f, .t_haut = 2,
    },
    {   // Deep : doux et large, pour les morceaux lents
        .duree = 1.35f,
        .corps = { .hz = 46, .octaves = 1, .niveau = 1, .tenu = 0.05f, .chute = 1.6f, .chute_ms = 24, .partiels = { { 3, 0.5f, 0.6f } } },
        .clic = { FAB_CLIC_SINUS, 0.25f, 420, 5 },
        .couleur = { .coupe = 900 },
        .graine = 65, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.4f,
    },
    {   // Verre : un kick avec un verre dessus
        .duree = 0.9f,
        .corps = { .hz = 52, .octaves = 1, .niveau = 1, .chute = 3.2f, .chute_ms = 10, .partiels = { { 27.3f, 0.3f, 0.5f }, { 33.7f, 0.2f, 0.4f }, { 45.1f, 0.12f, 0.3f } } },
        .couleur = { .satur = FAB_TANH, .pousse = 1.3f },
        .graine = 66, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.5f,
    },
    // Le tek
    {   // Teuf : le pied d'une teuf : chute raide, corps plein, un clou devant
        .duree = 1.0f,
        .corps = { .hz = 54, .octaves = 1, .niveau = 1, .tenu = 0.4f, .chute = 10, .chute_ms = 21, .clac_hz = 1800, .clac_ms = 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 4, .biais = 0.15f },
        .graine = 67, .timbre = FAB_T_CHUTE, .t_bas = 0.25f, .t_haut = 1.9f,
    },
    {   // Mental : creux, froid, il résonne dans la tête
        .duree = 0.9f,
        .corps = { .onde = FAB_CARRE, .hz = 50, .octaves = 1, .niveau = 1, .tenu = 0.35f, .chute = 9, .chute_ms = 24 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f, .balai = 210, .balai_chute = 7, .balai_ms = 34, .balai_q = 5 },
        .graine = 68, .timbre = FAB_T_BALAI, .t_bas = 0.15f, .t_haut = 2.4f,
    },
    {   // Acide : le filtre couine en se fermant
        .duree = 1.1f,
        .corps = { .onde = FAB_SCIE, .hz = 52, .octaves = 1, .niveau = 1, .tenu = 0.4f, .chute = 6, .chute_ms = 18 },
        .couleur = { .satur = FAB_TANH, .pousse = 2.2f, .balai = 180, .balai_chute = 18, .balai_ms = 48, .balai_q = 8 },
        .graine = 69, .timbre = FAB_T_BALAI, .t_bas = 0.15f, .t_haut = 1.8f,
    },
    {   // Raggatek : court et bondissant
        .duree = 0.62f,
        .corps = { .hz = 58, .octaves = 1, .niveau = 1, .tenu = 0.55f, .chute = 8, .chute_ms = 15 },
        .clic = { FAB_CLIC_BRUIT, 0.6f, 4500, 1.5f },
        .couleur = { .satur = FAB_TANH, .pousse = 3.2f, .porte = 0.15f },
        .graine = 70, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 3.4f,
    },
    {   // Pompe : il aspire avant de relâcher
        .duree = 1.3f,
        .corps = { .hz = 51, .octaves = 1, .niveau = 1, .declin = 0.4f, .chute = 9, .chute_ms = 17 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 5, .octaves = 1, .bande = 105, .q = 3, .tenu = 0.5f, .attaque_ms = 130 },
        .couleur = { .satur = FAB_TANH, .pousse = 3.6f },
        .graine = 71, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Boule : une grosse boule de grave, sans pointe
        .duree = 1.05f,
        .corps = { .hz = 56, .octaves = 1, .niveau = 1, .tenu = 0.5f, .chute = 3.2f, .chute_ms = 34 },
        .couleur = { .satur = FAB_TANH, .pousse = 3, .coupe = 650 },
        .graine = 72, .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 3,
    },
    {   // Mur : comme entendu à dix mètres des caissons
        .duree = 1.6f,
        .corps = { .hz = 48, .octaves = 1, .niveau = 1, .declin = 0.65f, .tenu = 0.3f, .chute = 10, .chute_ms = 19 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.6f, .octaves = 0.6f, .bande = 330, .q = 0.8f, .attaque_ms = 18 },
        .couleur = { .satur = FAB_NET, .pousse = 2.6f, .coupe = 2600, .echo_ms = 31, .echo = 0.35f, .echo_coupe = 1200 },
        .graine = 73, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.8f,
    },
    {   // Acidcore : la scie saturée, le filtre qui hurle
        .duree = 0.95f,
        .corps = { .onde = FAB_SCIE, .hz = 60, .octaves = 1, .niveau = 1, .tenu = 0.6f, .chute = 7, .chute_ms = 25 },
        .couleur = { .satur = FAB_NET, .pousse = 5, .balai = 420, .balai_chute = 9, .balai_ms = 70, .balai_q = 6 },
        .graine = 74, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1.4f,
    },
    {   // Tribecore : plus haut, plus vite, plus sec
        .duree = 0.7f,
        .corps = { .hz = 67, .octaves = 1, .niveau = 1, .tenu = 0.6f, .chute = 11, .chute_ms = 17 },
        .couleur = { .satur = FAB_NET, .pousse = 7, .biais = 0.1f, .coupe = 5000, .porte = 0.12f },
        .graine = 75, .timbre = FAB_T_POUSSE, .t_bas = 0.12f, .t_haut = 3,
    },
    {   // Laser : il tombe de si haut qu'on entend la chute
        .duree = 0.8f,
        .corps = { .hz = 50, .octaves = 1, .niveau = 1, .tenu = 0.25f, .chute = 42, .chute_ms = 13 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f },
        .graine = 77, .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2,
    },
    {   // Free : brut et poussiéreux, une cassette de 97
        .duree = 0.88f,
        .corps = { .hz = 45, .octaves = 1, .niveau = 1, .tenu = 0.35f, .chute = 7, .chute_ms = 28 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.4f, .bande = 1600, .q = 0.5f, .tenu = 0.2f, .declin = 0.7f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.8f, .bits = 5, .tient = 3, .coupe = 3200 },
        .graine = 78, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3,
    },
    {   // Ressort : la hauteur ondule en tombant
        .duree = 1.1f,
        .corps = { .hz = 50, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 7, .chute_ms = 26, .fm = 9, .fm_rapport = 0.31f, .fm_ms = 60 },
        .couleur = { .satur = FAB_TANH, .pousse = 2 },
        .graine = 79, .timbre = FAB_T_FM, .t_bas = 0, .t_haut = 2.4f,
    },
    // Le dur
    {   // Gabber : saturé à fond, tenu, presque un carré
        .duree = 1.45f,
        .corps = { .hz = 56, .octaves = 1, .niveau = 1, .tenu = 0.5f, .chute = 5.5f, .chute_ms = 24, .clac_hz = 1200, .clac_ms = 1.5f },
        .clic = { FAB_CLIC_BRUIT, 0.4f, 2500, 2 },
        .couleur = { .satur = FAB_TANH, .pousse = 11, .biais = 0.35f, .coupe = 7500 },
        .graine = 23, .timbre = FAB_T_POUSSE, .t_bas = 0.2f, .t_haut = 3,
    },
    {   // Frenchcore : la chute longue et l'écrêtage net
        .duree = 1.1f,
        .corps = { .hz = 62, .octaves = 1, .niveau = 1, .tenu = 0.6f, .chute = 7.5f, .chute_ms = 31 },
        .couleur = { .satur = FAB_NET, .pousse = 5, .biais = 0.2f, .coupe = 9000 },
        .graine = 24, .timbre = FAB_T_POUSSE, .t_bas = 0.25f, .t_haut = 4,
    },
    {   // Hardstyle : le toc devant, la queue qui crie derrière
        .duree = 2.2f,
        .corps = { .hz = 55, .octaves = 1, .niveau = 1, .tenu = 0.55f, .chute = 3.4f, .chute_ms = 42 },
        .clic = { FAB_CLIC_SINUS, 0.9f, 950, 6 },
        .couleur = { .satur = FAB_PLI, .pousse = 2.7f, .coupe = 6500 },
        .graine = 25, .timbre = FAB_T_POUSSE, .t_bas = 0.35f, .t_haut = 2.2f,
    },
    {   // Tribe : une longue chute, un grain de carré
        .duree = 0.95f,
        .corps = { .onde = FAB_CARRE, .hz = 51, .octaves = 1, .niveau = 0.55f, .tenu = 0.3f, .chute = 8, .chute_ms = 27, .partiels = { { 0.999f, 0, 0 } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.3f, .octaves = 0.4f, .haut = 1200, .declin = 0.08f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f, .coupe = 1300 },
        .graine = 26, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 2.6f,
    },
    {   // Broyé : replié, puis écrasé sur quelques bits
        .duree = 0.9f,
        .corps = { .hz = 54, .octaves = 1, .niveau = 1, .tenu = 0.25f, .chute = 5, .chute_ms = 19 },
        .couleur = { .satur = FAB_PLI, .pousse = 4.2f, .bits = 4, .tient = 5 },
        .graine = 27, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 2.4f,
    },
    {   // Piep : la distorsion siffle au-dessus
        .duree = 1.4f,
        .corps = { .hz = 58, .octaves = 1, .niveau = 1, .tenu = 0.6f, .chute = 6, .chute_ms = 26, .partiels = { { 14, 0.45f, 0.9f } } },
        .couleur = { .satur = FAB_TANH, .pousse = 8, .coupe = 7000 },
        .graine = 83, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Millénium : le gabber mélodique, la note bien tenue
        .duree = 1.8f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 60, .octaves = 1, .niveau = 1, .tenu = 0.7f, .chute = 4.5f, .chute_ms = 20 },
        .couleur = { .satur = FAB_TANH, .pousse = 7, .biais = 0.6f, .coupe = 2400 },
        .graine = 87, .timbre = FAB_T_POUSSE, .t_bas = 0.12f, .t_haut = 2.5f,
    },
    {   // Hurlant : le filtre crie sur toute la longueur
        .duree = 1.5f,
        .corps = { .onde = FAB_CARRE, .hz = 58, .octaves = 1, .niveau = 1, .tenu = 0.65f, .chute = 6, .chute_ms = 24 },
        .couleur = { .satur = FAB_PLI, .pousse = 3, .balai = 1100, .balai_chute = 3, .balai_ms = 160, .balai_q = 9 },
        .graine = 88, .timbre = FAB_T_BRILLANCE, .t_bas = -1.8f, .t_haut = 1.4f,
    },
    // Les vrais
    {   // Jazz : la peau sonne, le fût ouvert, la mailloche
        .duree = 1.25f,
        .corps = { .hz = 76, .octaves = 1, .niveau = 0.8f, .chute = 0.18f, .chute_ms = 30, .partiels = { { 1.59f, 0.55f, 0.7f }, { 2.14f, 0.35f, 0.5f }, { 2.92f, 0.2f, 0.3f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.2f, .octaves = 0.3f, .haut = 150, .bas = 1100, .declin = 0.12f, .attaque_ms = 2 },
        .couleur = { .coupe = 5000 },
        .graine = 28, .timbre = FAB_T_PARTIELS, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Rock : la batte de bois sur une peau amortie
        .duree = 0.92f,
        .corps = { .hz = 60, .octaves = 1, .niveau = 1, .chute = 1.3f, .chute_ms = 9, .partiels = { { 1.59f, 0.3f, 0.45f }, { 2.65f, 0.2f, 0.25f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.5f, .octaves = 0.4f, .haut = 1800, .bas = 7000, .declin = 0.07f },
        .clic = { FAB_CLIC_SINUS, 0.5f, 3400, 1.6f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f },
        .graine = 29, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.4f,
    },
    {   // Feutre : sourd, sans attaque
        .duree = 0.8f,
        .corps = { .hz = 61, .octaves = 1, .niveau = 1, .chute = 0.5f, .chute_ms = 22, .partiels = { { 1.5f, 0.3f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.5f, .haut = 150, .bas = 330, .declin = 0.45f, .attaque_ms = 9 },
        .couleur = { .coupe = 520 },
        .graine = 30, .timbre = FAB_T_BRILLANCE, .t_bas = -1, .t_haut = 3.2f,
    },
    // Les étranges
    {   // Envers : il arrive à reculons
        .duree = 1.5f,
        .corps = { .hz = 50, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 5, .chute_ms = 24 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.8f, .envers = 1 },
        .graine = 97, .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2.4f,
    },
    {   // Double : deux pieds collés
        .duree = 1.1f,
        .corps = { .hz = 58, .octaves = 1, .niveau = 1, .declin = 0.3f, .chute = 6, .chute_ms = 9 },
        .couleur = { .satur = FAB_TANH, .pousse = 2, .echo_ms = 62, .echo = 0.8f },
        .graine = 98, .timbre = FAB_T_ECHO, .t_bas = 0.2f, .t_haut = 1.18f,
    },
    {   // Bulle : une bulle qui crève en montant
        .duree = 0.5f,
        .corps = { .hz = 190, .octaves = 1, .niveau = 1, .tenu = 0.2f, .chute = -0.62f, .chute_ms = 30 },
        .graine = 100, .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 1.12f,
    },
};

// --- Caisse : 46 ---------------------------------------------------------------------------------------------------------------------

static const fab_recette_t FAB_CAISSES[] =
{
    // Les boîtes à rythmes
    {   // 808 : deux sinus et un souffle court
        .duree = 0.95f,
        .corps = { .hz = 186, .octaves = 0.8f, .niveau = 0.8f, .declin = 0.75f, .partiels = { { 1.88f, 0.75f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 2700, .bas = 11000, .declin = 0.85f },
        .graine = 5, .timbre = FAB_T_BRUIT, .t_bas = 0.05f, .t_haut = 2.2f,
    },
    {   // 909 : le corps tombe, le souffle dure
        .duree = 1.15f,
        .corps = { .hz = 164, .octaves = 0.8f, .niveau = 1, .declin = 0.45f, .chute = 1.3f, .chute_ms = 13, .partiels = { { 1.62f, 0.5f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.5f, .haut = 420, .bas = 4800, .tenu = 0.25f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.2f },
        .graine = 6, .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 1.9f,
    },
    {   // 606 : mince et claire
        .duree = 0.65f,
        .corps = { .hz = 236, .octaves = 0.8f, .niveau = 0.3f, .declin = 0.4f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.6f, .octaves = 0.6f, .haut = 1500, .bande = 5200, .q = 0.6f },
        .graine = 7, .timbre = FAB_T_CORPS, .t_bas = 2.8f, .t_haut = 0,
    },
    {   // 78 : un petit bruit rond de salon
        .duree = 0.55f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 262, .octaves = 0.8f, .niveau = 0.6f, .declin = 0.6f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.9f, .octaves = 0.6f, .bande = 2300, .q = 1.8f, .attaque_ms = 1.5f },
        .couleur = { .coupe = 5500 },
        .graine = 8, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 0.9f,
    },
    {   // 8 bits : le hasard d'une console de poche
        .duree = 0.85f,
        .corps = { .onde = FAB_CARRE, .hz = 214, .octaves = 0.8f, .niveau = 0.6f, .declin = 0.35f, .chute = 1.8f, .chute_ms = 14 },
        .bruit = { .sorte = FAB_TENU, .niveau = 0.85f, .octaves = 0.5f, .grain = 6200 },
        .couleur = { .bits = 4 },
        .graine = 10, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 1.1f,
    },
    {   // Linn : la caisse des tubes de 1983, sèche et brillante
        .duree = 0.92f,
        .corps = { .hz = 226, .octaves = 0.8f, .niveau = 0.9f, .declin = 0.5f, .chute = 0.2f, .chute_ms = 10, .partiels = { { 1.74f, 0.9f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.4f, .haut = 1200, .bande = 4600, .q = 0.6f },
        .couleur = { .bits = 8, .coupe = 9000 },
        .graine = 40, .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // DMX : épaisse et courte, le hip-hop des débuts
        .duree = 0.8f,
        .corps = { .hz = 172, .octaves = 0.8f, .niveau = 1, .declin = 0.7f, .tenu = 0.15f, .chute = 0.7f, .chute_ms = 8 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.6f, .octaves = 0.4f, .bande = 2100, .q = 0.6f, .tenu = 0.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 2, .bits = 7, .tient = 2 },
        .graine = 41, .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 2.4f,
    },
    {   // SP-12 : échantillonnée deux fois de trop
        .duree = 0.88f,
        .corps = { .hz = 204, .octaves = 0.8f, .niveau = 1, .declin = 0.6f, .chute = 0.4f, .chute_ms = 9, .partiels = { { 1.5f, 0.6f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.8f, .octaves = 0.4f, .haut = 900, .bas = 5000 },
        .couleur = { .satur = FAB_NET, .pousse = 3, .bits = 6, .tient = 5 },
        .graine = 42, .timbre = FAB_T_POUSSE, .t_bas = 0.2f, .t_haut = 3,
    },
    {   // 707 : nette, droite, sans queue
        .duree = 0.7f,
        .corps = { .hz = 222, .octaves = 0.8f, .niveau = 0.7f, .declin = 0.55f, .partiels = { { 1.62f, 0.8f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.4f, .haut = 2100, .bas = 8496, .tenu = 0.2f },
        .couleur = { .bits = 7 },
        .graine = 43, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Hexagone : le pad à six côtés : une chute et un souffle
        .duree = 1.6f,
        .corps = { .hz = 150, .octaves = 0.9f, .niveau = 1, .declin = 0.8f, .chute = 1.7f, .chute_ms = 48 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.5f, .haut = 500, .bas = 4200, .declin = 0.7f },
        .graine = 44, .timbre = FAB_T_CHUTE, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Jouet : un clavier pour enfants
        .duree = 0.6f,
        .corps = { .onde = FAB_CARRE, .hz = 310, .octaves = 0.8f, .niveau = 0.4f, .declin = 0.4f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.6f, .octaves = 0.5f, .haut = 1500, .bas = 4000 },
        .couleur = { .bits = 4, .tient = 4 },
        .graine = 45, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3,
    },
    {   // Cassette : la bande sature et avale l'aigu
        .duree = 1.0f,
        .corps = { .hz = 184, .octaves = 0.8f, .niveau = 1, .declin = 0.6f, .partiels = { { 1.6f, 0.5f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.4f, .bande = 1500, .q = 0.5f },
        .couleur = { .satur = FAB_TANH, .pousse = 3.4f, .biais = 0.3f, .coupe = 2600 },
        .graine = 47, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 2,
    },
    // Les vrais
    {   // Balai : il frotte avant de frapper
        .duree = 1.45f,
        .corps = { .hz = 188, .octaves = 0.6f, .niveau = 0.2f, .declin = 0.35f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 4, .octaves = 0.6f, .bande = 3300, .q = 0.6f, .bas = 7500, .attaque_ms = 34 },
        .graine = 11, .timbre = FAB_T_ATTAQUE, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Rock : la peau, le fût, le timbre large
        .duree = 1.35f,
        .corps = { .hz = 214, .octaves = 0.8f, .niveau = 0.9f, .declin = 0.8f, .chute = 0.25f, .chute_ms = 14, .partiels = { { 1.59f, 0.5f, 0.75f }, { 2.14f, 0.4f, 0.55f }, { 2.65f, 0.25f, 0.4f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.4f, .haut = 1700, .bas = 10000, .declin = 0.8f },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 3500, 1.5f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f },
        .graine = 12, .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 1.8f,
    },
    {   // Rimshot : la baguette sur la peau et le cercle à la fois
        .duree = 0.75f,
        .corps = { .hz = 415, .octaves = 0.8f, .niveau = 1, .declin = 0.5f, .chute = 0.1f, .chute_ms = 5, .partiels = { { 2.31f, 0.7f, 0.6f }, { 3.89f, 0.5f, 0.45f }, { 0.46f, 0.7f, 1.2f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.9f, .octaves = 0.4f, .haut = 1800, .bas = 9000, .declin = 0.8f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.6f },
        .graine = 14, .timbre = FAB_T_PARTIELS, .t_bas = 0.15f, .t_haut = 1.8f,
    },
    {   // Marche : un court roulement
        .duree = 1.75f,
        .corps = { .hz = 226, .octaves = 0.8f, .niveau = 0.35f, .declin = 0.25f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.4f, .haut = 1100, .bas = 6500, .declin = 0.6f, .eclats = 5, .ecart_ms = 27, .eclat_ms = 12, .traine = 0.75f },
        .graine = 15, .timbre = FAB_T_ECART, .t_bas = 0.45f, .t_haut = 1.9f,
    },
    {   // Studio : bien réglée, deux micros, rien de trop
        .duree = 1.05f,
        .corps = { .hz = 168, .octaves = 0.8f, .niveau = 0.9f, .declin = 0.7f, .chute = 0.18f, .chute_ms = 12, .partiels = { { 1.59f, 0.45f, 0.6f }, { 2.3f, 0.3f, 0.4f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.3f, .bande = 3200, .q = 0.5f, .tenu = 0.12f },
        .clic = { FAB_CLIC_BRUIT, 0.5f, 2500, 1.2f },
        .graine = 48, .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 2.4f,
    },
    {   // Funk : haute, serrée, elle claque
        .duree = 0.68f,
        .corps = { .hz = 254, .octaves = 0.8f, .niveau = 1, .declin = 0.5f, .chute = 0.15f, .chute_ms = 8, .partiels = { { 1.59f, 0.6f, 0.6f }, { 2.65f, 0.4f, 0.4f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.8f, .octaves = 0.4f, .bande = 2900, .q = 0.6f, .declin = 0.6f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.9f },
        .graine = 49, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.2f,
    },
    {   // Cercle : la baguette couchée sur le cercle
        .duree = 0.48f,
        .corps = { .hz = 820, .octaves = 0.7f, .niveau = 1, .declin = 0.5f, .partiels = { { 0.42f, 0.7f, 1.3f }, { 2.17f, 0.45f, 0.4f }, { 3.4f, 0.2f, 0.3f } } },
        .clic = { FAB_CLIC_BRUIT, 0.6f, 2000, 0.9f },
        .graine = 51, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 1.8f,
    },
    {   // Break : la caisse d'un break de soul, compressée
        .duree = 1.0f,
        .corps = { .hz = 226, .octaves = 0.8f, .niveau = 1, .declin = 0.6f, .chute = 0.2f, .chute_ms = 10, .partiels = { { 1.5f, 0.5f, 0.7f }, { 2.4f, 0.3f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.4f, .bande = 2900, .q = 0.5f, .tenu = 0.25f },
        .couleur = { .satur = FAB_TANH, .pousse = 3, .tient = 2, .coupe = 7000 },
        .graine = 56, .timbre = FAB_T_POUSSE, .t_bas = 0.2f, .t_haut = 3,
    },
    // L'électronique
    {   // Trap : sèche, tout en haut
        .duree = 0.85f,
        .corps = { .hz = 246, .octaves = 0.8f, .niveau = 0.65f, .declin = 0.35f, .chute = 1.6f, .chute_ms = 6 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.4f, .octaves = 0.4f, .haut = 3000, .bas = 12000, .declin = 0.7f, .eclats = 2, .ecart_ms = 8, .eclat_ms = 3, .traine = 1 },
        .couleur = { .satur = FAB_NET, .pousse = 1.6f },
        .graine = 17, .timbre = FAB_T_BRUIT, .t_bas = 0.15f, .t_haut = 2.2f,
    },
    {   // Jungle : la caisse d'un vieux disque, accélérée
        .duree = 0.72f,
        .corps = { .hz = 292, .octaves = 0.8f, .niveau = 1, .declin = 0.55f, .chute = 0.45f, .chute_ms = 10, .partiels = { { 1.71f, 0.5f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.5f, .bande = 4100, .q = 0.9f, .declin = 0.9f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.2f, .bits = 8, .tient = 3 },
        .graine = 18, .timbre = FAB_T_BRUIT, .t_bas = 0.15f, .t_haut = 2,
    },
    {   // Crunch : écrêtée jusqu'à la corde
        .duree = 0.95f,
        .corps = { .hz = 182, .octaves = 0.8f, .niveau = 1, .declin = 0.7f, .tenu = 0.2f, .chute = 1.2f, .chute_ms = 14 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.1f, .octaves = 0.4f, .haut = 500, .bas = 6000, .tenu = 0.15f },
        .couleur = { .satur = FAB_NET, .pousse = 6, .coupe = 8000 },
        .graine = 20, .timbre = FAB_T_POUSSE, .t_bas = 0.15f, .t_haut = 3,
    },
    {   // House : un claquement et un souffle bien rangés
        .duree = 1.0f,
        .corps = { .hz = 236, .octaves = 0.8f, .niveau = 0.7f, .declin = 0.3f, .chute = 0.8f, .chute_ms = 7 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.5f, .haut = 1100, .bande = 2400, .q = 0.7f, .eclats = 2, .ecart_ms = 7, .eclat_ms = 3, .traine = 0.8f },
        .graine = 59, .timbre = FAB_T_TRAINE, .t_bas = 0.1f, .t_haut = 2,
    },
    {   // Teuf : la caisse du hardtek : une claque haute et sale
        .duree = 0.78f,
        .corps = { .hz = 330, .octaves = 0.8f, .niveau = 1, .declin = 0.5f, .chute = 2.2f, .chute_ms = 9 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.8f, .octaves = 0.9f, .bande = 2900, .q = 0.8f, .tenu = 0.15f },
        .couleur = { .satur = FAB_NET, .pousse = 3.4f },
        .graine = 61, .timbre = FAB_T_POUSSE, .t_bas = 0.2f, .t_haut = 3,
    },
    {   // Mental : creuse, elle résonne sur une note
        .duree = 1.1f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 9, .octaves = 0.9f, .bande = 780, .q = 9, .tenu = 0.05f },
        .clic = { FAB_CLIC_BRUIT, 0.9f, 1500, 2 },
        .couleur = { .satur = FAB_TANH, .pousse = 2 },
        .graine = 62, .timbre = FAB_T_BRILLANCE, .t_bas = -1, .t_haut = 1.6f,
    },
    {   // DnB : un coup de fouet à 174
        .duree = 0.86f,
        .corps = { .hz = 212, .octaves = 0.8f, .niveau = 1, .declin = 0.7f, .tenu = 0.1f, .chute = 1.4f, .chute_ms = 6, .partiels = { { 2, 0.35f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.8f, .octaves = 0.4f, .haut = 3200, .declin = 0.75f },
        .clic = { FAB_CLIC_BRUIT, 1, 3000, 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 3 },
        .graine = 64, .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    // Les mains
    {   // Clap 909 : quatre mains serrées, et la salle
        .duree = 1.25f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.8f, .haut = 500, .bande = 1450, .q = 1.6f, .eclats = 4, .ecart_ms = 8.5f, .eclat_ms = 3.2f, .traine = 0.55f },
        .graine = 22, .timbre = FAB_T_TRAINE, .t_bas = 0.1f, .t_haut = 2,
    },
    {   // Doigts : un claquement de doigts
        .duree = 0.6f,
        .corps = { .hz = 1750, .octaves = 0.7f, .niveau = 0.35f, .declin = 0.25f, .partiels = { { 1.47f, 0.7f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.6f, .octaves = 0.7f, .bande = 2700, .q = 3.2f, .declin = 0.8f, .eclats = 2, .ecart_ms = 6.5f, .eclat_ms = 2.2f, .traine = 0.35f },
        .graine = 24, .timbre = FAB_T_TRAINE, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Gifle : une main, une seule
        .duree = 0.5f,
        .corps = { .hz = 330, .octaves = 0.7f, .niveau = 0.4f, .declin = 0.35f, .chute = 1.5f, .chute_ms = 5 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.7f, .bande = 2000, .q = 1 },
        .couleur = { .satur = FAB_TANH, .pousse = 3 },
        .graine = 25, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 3,
    },
    {   // Clap 808 : les trois éclats et la traîne sombre
        .duree = 1.6f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.8f, .haut = 350, .bande = 1050, .q = 2.1f, .eclats = 3, .ecart_ms = 11, .eclat_ms = 4, .traine = 0.7f },
        .graine = 76, .timbre = FAB_T_TRAINE, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Clap sec : une seule paire de mains, tout près
        .duree = 0.45f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.8f, .bande = 1650, .q = 1.3f, .haut = 700, .eclats = 2, .ecart_ms = 5, .eclat_ms = 2, .traine = 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f },
        .graine = 77, .timbre = FAB_T_BRILLANCE, .t_bas = -1, .t_haut = 1.4f,
    },
    {   // Clap sale : le clap du hardtek, saturé
        .duree = 1.0f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.7f, .bande = 1250, .q = 1.2f, .haut = 500, .eclats = 4, .ecart_ms = 10, .eclat_ms = 4, .traine = 0.42f },
        .couleur = { .satur = FAB_NET, .pousse = 7, .coupe = 6000 },
        .graine = 80, .timbre = FAB_T_POUSSE, .t_bas = 0.12f, .t_haut = 3,
    },
    {   // Clap caisse : les deux ensemble, déjà mélangés
        .duree = 1.2f,
        .corps = { .hz = 188, .octaves = 0.8f, .niveau = 1, .declin = 0.4f, .chute = 0.5f, .chute_ms = 10, .partiels = { { 1.6f, 0.5f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.5f, .haut = 800, .bas = 7000, .eclats = 4, .ecart_ms = 9, .eclat_ms = 4, .traine = 0.6f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f },
        .graine = 82, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.8f,
    },
    // Les percussions
    {   // Tom grave
        .duree = 2.6f,
        .corps = { .hz = 94, .octaves = 1, .niveau = 1, .chute = 0.55f, .chute_ms = 55, .partiels = { { 1.59f, 0.35f, 0.5f }, { 2.14f, 0.2f, 0.35f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.8f, .octaves = 0.4f, .haut = 300, .bas = 2600, .declin = 0.06f },
        .graine = 26, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Tom aigu
        .duree = 2.1f,
        .corps = { .hz = 168, .octaves = 1, .niveau = 1, .chute = 0.65f, .chute_ms = 45, .partiels = { { 1.59f, 0.4f, 0.45f }, { 2.3f, 0.25f, 0.3f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.8f, .octaves = 0.4f, .haut = 600, .bas = 4200, .declin = 0.05f },
        .graine = 27, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Conga : la paume sur la peau
        .duree = 1.15f,
        .corps = { .hz = 268, .octaves = 0.8f, .niveau = 1, .chute = 0.09f, .chute_ms = 18, .partiels = { { 1.51f, 0.45f, 0.4f }, { 2.42f, 0.5f, 0.3f }, { 3.6f, 0.35f, 0.2f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.4f, .bande = 1100, .q = 1, .declin = 0.05f },
        .graine = 28, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.4f,
    },
    {   // Bongo : petit et sec
        .duree = 0.85f,
        .corps = { .hz = 398, .octaves = 0.8f, .niveau = 1, .chute = 0.12f, .chute_ms = 9, .partiels = { { 1.7f, 0.35f, 0.4f }, { 2.9f, 0.3f, 0.25f } } },
        .clic = { FAB_CLIC_BRUIT, 0.7f, 1800, 1.4f },
        .graine = 29, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Claves : deux bâtons
        .duree = 0.42f,
        .corps = { .hz = 2380, .octaves = 0.7f, .niveau = 1, .partiels = { { 1.003f, 0.35f, 1 }, { 1.53f, 0.2f, 0.7f }, { 2.6f, 0.25f, 0.5f } } },
        .graine = 31, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 4,
    },
    {   // Tom médium : entre les deux autres
        .duree = 2.3f,
        .corps = { .hz = 126, .octaves = 1, .niveau = 1, .chute = 0.5f, .chute_ms = 50, .partiels = { { 1.59f, 0.45f, 0.45f }, { 2.2f, 0.3f, 0.3f } } },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 1200, 2 },
        .graine = 85, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 3.4f,
    },
    {   // Tabla : la note claire et le grave qui remonte
        .duree = 1.8f,
        .corps = { .hz = 292, .octaves = 0.8f, .niveau = 1, .chute = -0.14f, .chute_ms = 55, .partiels = { { 2, 0.7f, 0.8f }, { 3, 0.5f, 0.6f }, { 0.34f, 0.8f, 0.7f } } },
        .clic = { FAB_CLIC_SINUS, 0.5f, 1900, 1.5f },
        .graine = 91, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2,
    },
    {   // Bloc grave : un gros bloc de bois creux
        .duree = 0.75f,
        .corps = { .hz = 236, .octaves = 0.8f, .niveau = 1, .chute = 0.06f, .chute_ms = 5, .partiels = { { 3.3f, 0.7f, 0.45f }, { 4.1f, 0.2f, 0.2f } } },
        .clic = { FAB_CLIC_BRUIT, 0.7f, 1200, 1.2f },
        .graine = 93, .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 3,
    },
    // Les étranges
    {   // Envers : elle s'ouvre et s'arrête net
        .duree = 1.8f,
        .corps = { .hz = 190, .octaves = 0.8f, .niveau = 0.8f, .declin = 0.4f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.8f, .octaves = 0.5f, .haut = 900, .bas = 7000 },
        .couleur = { .envers = 1 },
        .graine = 98, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3,
    },
    {   // Fouet : le sifflement, puis la pointe
        .duree = 1.0f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 7, .octaves = 0.8f, .bande = 1100, .q = 2.4f, .declin = 1, .glisse = 7, .glisse_ms = 70 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f, .envers = 1 },
        .graine = 99, .timbre = FAB_T_GLISSE, .t_bas = 0.1f, .t_haut = 1.5f,
    },
    {   // Radio : une caisse au téléphone
        .duree = 0.9f,
        .corps = { .hz = 410, .octaves = 0.7f, .niveau = 1, .declin = 0.4f, .chute = 0.4f, .chute_ms = 9 },
        .bruit = { .sorte = FAB_TENU, .niveau = 1.6f, .octaves = 0.6f, .bande = 1350, .q = 1.8f, .grain = 7000 },
        .couleur = { .satur = FAB_PLI, .pousse = 1.8f, .tient = 3 },
        .graine = 102, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 2.4f,
    },
    {   // Goutte : une goutte dans une grotte
        .duree = 2.3f,
        .corps = { .hz = 1450, .octaves = 0.8f, .niveau = 1, .declin = 0.12f, .chute = -0.6f, .chute_ms = 14 },
        .couleur = { .echo_ms = 71, .echo = 0.42f, .echo_coupe = 2500 },
        .graine = 103, .timbre = FAB_T_ECHO, .t_bas = 0, .t_haut = 1.9f,
    },
};

// --- Charley : 50 --------------------------------------------------------------------------------------------------------------------

static const fab_recette_t FAB_CHARLEYS[] =
{
    // Les boîtes à rythmes
    {   // 909 : du métal pris en six bits
        .duree = 1.3f,
        .corps = { .hz = 4152, .octaves = 0.5f, .niveau = 0.4f, .declin = 0.8f, .partiels = { { 1.31f, 1, 0.9f }, { 1.71f, 0.9f, 0.8f }, { 2.13f, 0.9f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 7600, .tenu = 0.25f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f, .bits = 6 },
        .graine = 5, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // 909 ouvert
        .duree = 5.4f,
        .corps = { .hz = 4152, .octaves = 0.5f, .niveau = 0.32f, .declin = 0.9f, .partiels = { { 1.31f, 1, 0.9f }, { 1.71f, 0.9f, 1 }, { 2.13f, 0.9f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 7600, .tenu = 0.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f, .bits = 6 },
        .graine = 6, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // 808 ouvert
        .duree = 6.2f,
        .bruit = { .sorte = FAB_METAL, .niveau = 9, .octaves = 0.6f, .haut = 6200, .grain = 1 },
        .graine = 7, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 0.9f,
    },
    {   // 606 : fin comme une épingle
        .duree = 0.9f,
        .bruit = { .sorte = FAB_METAL, .niveau = 28, .octaves = 0.6f, .haut = 5000, .bande = 9600, .q = 1.8f, .grain = 2.37f },
        .graine = 8, .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 0.5f,
    },
    {   // 78 : une boîte de salon
        .duree = 1.0f,
        .corps = { .hz = 3300, .octaves = 0.5f, .niveau = 0.7f, .declin = 0.7f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.5f, .bande = 4300, .q = 2.6f, .attaque_ms = 1 },
        .graine = 9, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Numérique : quelques bits, et ça grince
        .duree = 1.15f,
        .bruit = { .sorte = FAB_METAL, .niveau = 6, .octaves = 0.9f, .haut = 2300, .grain = 1.71f },
        .couleur = { .bits = 5, .tient = 3 },
        .graine = 10, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1.3f,
    },
    {   // 8 bits
        .duree = 0.95f,
        .bruit = { .sorte = FAB_TENU, .niveau = 1, .octaves = 0.5f, .haut = 1200, .grain = 9200 },
        .couleur = { .bits = 4 },
        .graine = 11, .timbre = FAB_T_BRILLANCE, .t_bas = -1.5f, .t_haut = 0.7f,
    },
    {   // Linn : le charley des tubes de 1983, un peu carton
        .duree = 1.3f,
        .corps = { .hz = 4448, .octaves = 0.7f, .niveau = 0.8f, .declin = 0.8f, .partiels = { { 1.39f, 1, 0.8f }, { 1.83f, 0.8f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.9f, .bande = 6100, .q = 2.2f, .tenu = 0.35f },
        .couleur = { .bits = 6 },
        .graine = 40, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3,
    },
    {   // Linn ouv. : le même, la pédale levée
        .duree = 4.4f,
        .corps = { .hz = 3950, .octaves = 0.7f, .niveau = 0.6f, .declin = 0.8f, .partiels = { { 1.39f, 1, 0.9f }, { 1.83f, 0.8f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.9f, .bande = 6100, .q = 2.2f, .tenu = 0.4f },
        .couleur = { .bits = 6 },
        .graine = 41, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3.2f,
    },
    {   // 707 : net et plein, sans poussière
        .duree = 1.05f,
        .bruit = { .sorte = FAB_METAL, .niveau = 9, .octaves = 0.5f, .bande = 5600, .q = 1.6f, .grain = 1.55f, .tenu = 0.3f },
        .couleur = { .bits = 7 },
        .graine = 42, .timbre = FAB_T_BRILLANCE, .t_bas = -1.5f, .t_haut = 0.7f,
    },
    {   // SP-12 : gros grain, le repliement en prime
        .duree = 1.0f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.9f, .bande = 3700, .q = 0.7f, .tenu = 0.1f },
        .couleur = { .satur = FAB_NET, .pousse = 1.8f, .bits = 4, .tient = 2 },
        .graine = 43, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 0.9f,
    },
    {   // 505 : petit et droit
        .duree = 0.7f,
        .corps = { .onde = FAB_CARRE, .hz = 5100, .octaves = 0.4f, .niveau = 0.35f, .partiels = { { 1.27f, 1, 1 }, { 1.61f, 0.8f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.4f, .haut = 6500 },
        .couleur = { .bits = 6 },
        .graine = 44, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3.4f,
    },
    {   // Jouet : un clavier pour enfants
        .duree = 0.6f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.8f, .bande = 2900, .q = 1.2f },
        .couleur = { .bits = 4, .tient = 2 },
        .graine = 45, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1.2f,
    },
    {   // Console : le tic d'une console de salon
        .duree = 0.42f,
        .bruit = { .sorte = FAB_TENU, .niveau = 1, .octaves = 0.4f, .haut = 2600, .grain = 14000 },
        .couleur = { .bits = 3 },
        .graine = 46, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 0.3f,
    },
    {   // Cassette : l'aigu mangé par la bande
        .duree = 1.6f,
        .corps = { .hz = 2600, .octaves = 0.5f, .niveau = 0.25f, .partiels = { { 1.5f, 1, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 4, .octaves = 0.5f, .haut = 2500, .bas = 3200 },
        .couleur = { .satur = FAB_TANH, .pousse = 2.5f, .coupe = 3200 },
        .graine = 47, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1.3f,
    },
    // Les vrais
    {   // Fermé : deux cymbales serrées
        .duree = 0.95f,
        .corps = { .hz = 2850, .octaves = 0.4f, .niveau = 0.34f, .declin = 0.7f, .partiels = { { 1.47f, 1, 0.8f }, { 1.94f, 0.9f, 0.6f }, { 2.61f, 0.8f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.4f, .octaves = 0.5f, .haut = 4200, .bas = 9000 },
        .graine = 12, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.8f,
    },
    {   // Pédale : elles se referment
        .duree = 1.35f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.6f, .haut = 1500, .bande = 4300, .q = 0.8f, .attaque_ms = 9 },
        .graine = 14, .timbre = FAB_T_ATTAQUE, .t_bas = 0.1f, .t_haut = 2.6f,
    },
    {   // Serré : les deux cymbales bien collées, la pointe de la baguette
        .duree = 0.62f,
        .corps = { .hz = 3420, .octaves = 0.4f, .niveau = 0.4f, .declin = 0.6f, .partiels = { { 1.52f, 1, 0.8f }, { 2.07f, 0.8f, 0.6f }, { 2.71f, 0.7f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.6f, .octaves = 0.4f, .haut = 6500, .declin = 0.8f },
        .clic = { FAB_CLIC_BRUIT, 0.6f, 4000, 0.7f },
        .graine = 48, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3,
    },
    {   // Sombre : de grandes cymbales anciennes
        .duree = 2,
        .corps = { .hz = 1720, .octaves = 0.4f, .niveau = 0.6f, .declin = 0.8f, .partiels = { { 1.41f, 1, 0.8f }, { 1.97f, 0.9f, 0.7f }, { 2.83f, 0.8f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.8f, .octaves = 0.4f, .haut = 1800, .bas = 5000 },
        .graine = 51, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3,
    },
    {   // Balai : un balai qui frotte la cymbale
        .duree = 2.4f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.5f, .haut = 3000, .bande = 6000, .q = 0.6f, .attaque_ms = 38 },
        .graine = 52, .timbre = FAB_T_ATTAQUE, .t_bas = 0.05f, .t_haut = 2,
    },
    {   // Baguette : le bois plus que le métal
        .duree = 0.72f,
        .corps = { .hz = 1980, .octaves = 0.5f, .niveau = 0.8f, .declin = 0.4f, .partiels = { { 1.36f, 0.6f, 0.7f }, { 2.9f, 0.4f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.5f, .octaves = 0.4f, .haut = 5000 },
        .graine = 53, .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 4,
    },
    {   // Au pied : la pédale seule, au fond du temps
        .duree = 0.85f,
        .corps = { .hz = 640, .octaves = 0.5f, .niveau = 0.4f, .declin = 0.5f, .partiels = { { 2.6f, 0.8f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 3.6f, .octaves = 0.5f, .bande = 2700, .q = 1, .attaque_ms = 5 },
        .graine = 54, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3.2f,
    },
    // L'électronique
    {   // Trap : très court, très haut
        .duree = 0.5f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 4, .octaves = 0.8f, .haut = 8800 },
        .clic = { FAB_CLIC_SINUS, 0.25f, 8800, 0.8f },
        .graine = 15, .timbre = FAB_T_BRILLANCE, .t_bas = -1.3f, .t_haut = 0.4f,
    },
    {   // Pointe : un trait
        .duree = 0.42f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.5f, .bande = 9400, .q = 5, .declin = 0.8f },
        .graine = 17, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 0.6f,
    },
    {   // Poussière : le craquement d'un disque
        .duree = 3,
        .bruit = { .sorte = FAB_RARE, .niveau = 9, .octaves = 0.6f, .haut = 1200, .bande = 5200, .q = 1.1f, .grain = 260 },
        .graine = 18, .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 1.2f,
    },
    {   // Cristal : trois pointes de cristal
        .duree = 2.1f,
        .corps = { .hz = 5232, .octaves = 0.5f, .niveau = 0.6f, .partiels = { { 1.392f, 0.8f, 0.8f }, { 1.767f, 0.6f, 0.6f }, { 2.31f, 0.4f, 0.4f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.5f, .octaves = 0.4f, .haut = 8000, .declin = 0.12f },
        .graine = 20, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 1.9f,
    },
    {   // Techno : sec, dur, tout devant
        .duree = 0.78f,
        .bruit = { .sorte = FAB_METAL, .niveau = 9, .octaves = 0.5f, .haut = 8000, .grain = 2.7f, .tenu = 0.35f },
        .couleur = { .satur = FAB_TANH, .pousse = 3 },
        .graine = 55, .timbre = FAB_T_POUSSE, .t_bas = 0.15f, .t_haut = 4,
    },
    {   // House ouv. : clair et soyeux, à contretemps
        .duree = 4,
        .corps = { .hz = 4720, .octaves = 0.5f, .niveau = 0.2f, .declin = 0.8f, .partiels = { { 1.33f, 1, 0.9f }, { 1.74f, 0.9f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 7000, .tenu = 0.3f, .attaque_ms = 14 },
        .graine = 57, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3.4f,
    },
    {   // Teuf : le charley du hardtek : bref et criard
        .duree = 0.66f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 5, .octaves = 0.6f, .bande = 7200, .q = 2, .tenu = 0.25f },
        .couleur = { .satur = FAB_NET, .pousse = 5 },
        .graine = 58, .timbre = FAB_T_BRILLANCE, .t_bas = -1.5f, .t_haut = 0.8f,
    },
    {   // Mental : il résonne sur une note, froid
        .duree = 1.5f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 9, .octaves = 0.8f, .bande = 4100, .q = 12 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f },
        .graine = 59, .timbre = FAB_T_BRILLANCE, .t_bas = -1, .t_haut = 1,
    },
    {   // Ciseaux : deux coups de lame
        .duree = 1.25f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3.4f, .octaves = 0.6f, .haut = 6000, .bande = 8800, .q = 1.4f, .eclats = 2, .ecart_ms = 29, .eclat_ms = 5, .traine = 0.5f },
        .graine = 60, .timbre = FAB_T_ECART, .t_bas = 0.4f, .t_haut = 1.8f,
    },
    {   // Laser : un petit rayon
        .duree = 0.75f,
        .corps = { .hz = 2100, .octaves = 0.6f, .niveau = 1, .chute = 5, .chute_ms = 9 },
        .graine = 61, .timbre = FAB_T_CHUTE, .t_bas = 0.1f, .t_haut = 1.5f,
    },
    {   // Tube : un souffle dans un tuyau très court
        .duree = 1.3f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.9f, .bande = 3600, .q = 0.8f, .declin = 0.4f },
        .couleur = { .echo_ms = 1.5f, .echo = 0.88f },
        .graine = 67, .timbre = FAB_T_ECHO, .t_bas = 0, .t_haut = 1.08f,
    },
    {   // DnB : fin, rapide, très haut
        .duree = 0.56f,
        .corps = { .hz = 6152, .octaves = 0.4f, .niveau = 1.6f, .partiels = { { 1.29f, 1, 0.8f }, { 1.67f, 0.8f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.6f, .octaves = 0.5f, .bande = 8200, .q = 3, .declin = 0.6f },
        .couleur = { .satur = FAB_TANH, .pousse = 2 },
        .graine = 68, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3.4f,
    },
    {   // Limaille : du métal en poudre
        .duree = 3,
        .bruit = { .sorte = FAB_RARE, .niveau = 11, .octaves = 0.6f, .bande = 3300, .q = 1.2f, .grain = 1100 },
        .graine = 69, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 1,
    },
    {   // Écrasé : trois bits et de la mauvaise foi
        .duree = 1.4f,
        .bruit = { .sorte = FAB_METAL, .niveau = 1.5f, .octaves = 0.6f, .haut = 1400, .grain = 0.93f },
        .couleur = { .satur = FAB_PLI, .pousse = 3, .bits = 3, .tient = 5 },
        .graine = 71, .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 2.6f,
    },
    // Les cymbales
    {   // Splash : la petite
        .duree = 5,
        .corps = { .hz = 4360, .octaves = 0.8f, .niveau = 0.12f, .declin = 0.8f, .partiels = { { 1.27f, 1, 0.9f }, { 1.71f, 1, 0.8f }, { 2.2f, 0.8f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.8f, .haut = 5600, .declin = 0.85f, .attaque_ms = 1 },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 6000, 2.5f },
        .graine = 22, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3.2f,
    },
    {   // Crash sec : attrapée à la main
        .duree = 3.4f,
        .corps = { .hz = 3020, .octaves = 0.4f, .niveau = 0.14f, .partiels = { { 1.35f, 1, 0.9f }, { 1.79f, 1, 0.8f }, { 2.37f, 0.8f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.5f, .haut = 3400, .tenu = 0.3f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f, .porte = 0.2f },
        .graine = 73, .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1,
    },
    {   // Crash 909 : la cymbale de toutes les techno
        .duree = 11,
        .corps = { .hz = 3560, .octaves = 0.5f, .niveau = 0.12f, .partiels = { { 1.31f, 1, 0.9f }, { 1.62f, 1, 0.8f }, { 2.24f, 0.9f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.5f, .haut = 4700 },
        .couleur = { .satur = FAB_TANH, .pousse = 3, .bits = 5 },
        .graine = 74, .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 4,
    },
    {   // Cymb. envers : elle monte et s'arrête
        .duree = 9,
        .corps = { .hz = 2900, .octaves = 0.4f, .niveau = 0.1f, .partiels = { { 1.37f, 1, 1 }, { 1.91f, 1, 0.9f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.4f, .octaves = 0.6f, .haut = 3300 },
        .couleur = { .envers = 1 },
        .graine = 80, .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 1.1f,
    },
    // Les percussions
    {   // Tambourin : ses cymbalettes
        .duree = 2.6f,
        .bruit = { .sorte = FAB_METAL, .niveau = 11, .octaves = 0.5f, .haut = 5200, .bande = 8200, .q = 1.6f, .grain = 2.71f, .declin = 0.9f, .eclats = 3, .ecart_ms = 13, .eclat_ms = 5, .traine = 0.6f },
        .graine = 25, .timbre = FAB_T_TRAINE, .t_bas = 0.1f, .t_haut = 2,
    },
    {   // Maracas : un coup de graines
        .duree = 0.9f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 9, .octaves = 0.6f, .haut = 5600, .bas = 11000, .attaque_ms = 13 },
        .graine = 26, .timbre = FAB_T_ATTAQUE, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Cabasa : les perles tournent
        .duree = 1.9f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.6f, .bande = 6900, .q = 1.7f, .declin = 0.5f, .eclats = 6, .ecart_ms = 9.5f, .eclat_ms = 5, .traine = 0.4f, .attaque_ms = 14 },
        .graine = 27, .timbre = FAB_T_ECART, .t_bas = 0.4f, .t_haut = 1.8f,
    },
    {   // Œuf : un petit œuf plein de grains
        .duree = 0.72f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.6f, .bande = 8304, .q = 1.8f, .attaque_ms = 7 },
        .graine = 82, .timbre = FAB_T_ATTAQUE, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Gros shaker : l'aller, le retour
        .duree = 2.2f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 10, .octaves = 0.6f, .haut = 2700, .bande = 4700, .q = 0.9f, .declin = 0.4f, .attaque_ms = 18 },
        .couleur = { .echo_ms = 61, .echo = 0.6f, .echo_coupe = 7000 },
        .graine = 83, .timbre = FAB_T_ECHO, .t_bas = 0, .t_haut = 1.5f,
    },
    {   // Baguettes : un, deux, trois, quatre
        .duree = 0.8f,
        .corps = { .hz = 1270, .octaves = 0.6f, .niveau = 1, .declin = 0.7f, .partiels = { { 1.77f, 0.6f, 0.6f }, { 2.63f, 0.4f, 0.4f } } },
        .clic = { FAB_CLIC_BRUIT, 0.7f, 3500, 0.8f },
        .graine = 93, .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.4f,
    },
    // Les étranges
    {   // Étincelle : un faux contact
        .duree = 1.7f,
        .bruit = { .sorte = FAB_RARE, .niveau = 9, .octaves = 0.5f, .haut = 1500, .grain = 520 },
        .couleur = { .satur = FAB_NET, .pousse = 8, .hache_hz = 100, .hache = 0.8f },
        .graine = 97, .timbre = FAB_T_POUSSE, .t_bas = 0.05f, .t_haut = 3,
    },
    {   // Train : un train à vapeur qui démarre
        .duree = 4.6f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.6f, .bande = 1500, .q = 0.7f, .declin = 0.35f, .attaque_ms = 24, .glisse = 1.4f, .glisse_ms = 60 },
        .couleur = { .echo_ms = 118, .echo = 0.55f, .echo_coupe = 3000 },
        .graine = 99, .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 1.5f,
    },
    {   // Vent : une rafale sous la porte
        .duree = 8,
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.6f, .bande = 1250, .q = 5, .declin = 2, .tenu = 0.2f, .attaque_ms = 120, .glisse = 1.3f, .glisse_ms = 160 },
        .couleur = { .porte = 0.35f },
        .graine = 100, .timbre = FAB_T_GLISSE, .t_bas = 0, .t_haut = 2.4f,
    },
    {   // Briquet : la molette, puis la flamme
        .duree = 3.2f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.6f, .haut = 2600, .bas = 7000, .declin = 0.8f, .eclats = 7, .ecart_ms = 5.5f, .eclat_ms = 1.6f, .traine = 0.22f },
        .graine = 101, .timbre = FAB_T_TRAINE, .t_bas = 0, .t_haut = 4,
    },
};

#define FAB_NB(t) ((int)(sizeof(t) / sizeof(t[0])))

#endif
