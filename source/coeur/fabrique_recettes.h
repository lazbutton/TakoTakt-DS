// TakoTakt DS : les recettes de la fabrique (fabrique.h), un son de batterie chacune, dans l'ordre de NOMS_MODELES après les
// premiers sons de chaque fût. Un projet garde le rang d'un son : une recette neuve va à la fin de son fût, jamais au milieu.
//
// Une recette sonne telle qu'écrite aux réglages d'un projet neuf. Ce qui n'y est pas dit vaut zéro : pas cette couche-là.
// Les durées de départ, avant « duree » : 285 ms pour le kick, 191 pour la caisse, 68 pour le charley ; 800 ms au plus.
// Réglées à la mesure (essais/fabrique.c : durée, brillance, attaque, ressemblances), pas à l'oreille.

#ifndef FABRIQUE_RECETTES_H
#define FABRIQUE_RECETTES_H

// --- Kick : 26 ----------------------------------------------------------------------------------------------------------------------

static const fab_recette_t FAB_KICKS[] =
{
    // Les boîtes à rythmes
    {   // 909 : une chute franche vers 50 Hz, un claquement, un peu de saturation
        .duree = 1.4f,
        .corps = { .hz = 50, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 4.4f, .chute_ms = 24, .clac_hz = 400, .clac_ms = 2 },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 2000, 2.4f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f },
        .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 4,
    },
    {   // 707 : court, plein, le carton d'une puce
        .duree = 0.7f,
        .corps = { .hz = 63, .octaves = 1, .niveau = 1, .chute = 2.2f, .chute_ms = 11 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.5f, .octaves = 0.5f, .bande = 1500, .q = 0.8f, .declin = 0.14f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.3f, .bits = 9, .coupe = 7000 },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3,
    },
    {   // 606 : maigre et sec, deux sons à l'octave
        .duree = 0.52f,
        .corps = { .hz = 64, .octaves = 1, .niveau = 0.8f, .chute = 0.6f, .chute_ms = 8, .partiels = { { 2.02f, 1, 0.6f } } },
        .clic = { FAB_CLIC_BRUIT, 0.7f, 3500, 1 },
        .couleur = { .coupe = 9000 },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.5f,
    },
    {   // 78 : tout rond, une boîte de salon
        .duree = 0.55f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 86, .octaves = 1, .niveau = 1, .chute = 0.25f, .chute_ms = 14, .partiels = { { 2, 0.35f, 0.4f } } },
        .couleur = { .coupe = 900 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.5f, .t_haut = 3,
    },
    {   // Numérique : la prise d'une vraie grosse caisse, en huit bits
        .duree = 0.8f,
        .corps = { .hz = 58, .octaves = 1, .niveau = 1, .chute = 2.8f, .chute_ms = 7, .partiels = { { 1.6f, 0.3f, 0.4f }, { 2.7f, 0.2f, 0.2f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.9f, .octaves = 0.4f, .bande = 3200, .q = 1.2f, .declin = 0.1f },
        .couleur = { .bits = 8, .tient = 2 },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3,
    },
    {   // 8 bits : le carré d'une console de poche
        .duree = 0.78f,
        .corps = { .onde = FAB_CARRE, .hz = 49, .octaves = 1, .niveau = 0.9f, .tenu = 0.2f, .chute = 11, .chute_ms = 30 },
        .couleur = { .bits = 4, .tient = 3 },
        .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2.2f,
    },
    // Le grave
    {   // Sub : un sinus, long, presque sans attaque
        .duree = 2.5f,
        .corps = { .hz = 41, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 0.9f, .chute_ms = 30 },
        .couleur = { .satur = FAB_TANH, .pousse = 0.7f },
        .timbre = FAB_T_POUSSE, .t_bas = 0.5f, .t_haut = 6,
    },
    {   // Trap : la 808 longue et saturée
        .duree = 2.7f,
        .corps = { .hz = 45, .octaves = 1, .niveau = 1, .tenu = 0.25f, .chute = 5.5f, .chute_ms = 9 },
        .clic = { FAB_CLIC_BRUIT, 0.3f, 4000, 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 3.4f, .biais = 0.25f, .coupe = 6000 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 3,
    },
    {   // Plongeon : la hauteur descend tout du long
        .duree = 1.9f,
        .corps = { .hz = 38, .octaves = 1, .niveau = 1, .tenu = 0.3f, .chute = 5, .chute_ms = 95 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f },
        .timbre = FAB_T_CHUTE, .t_bas = 0.25f, .t_haut = 2.6f,
    },
    {   // Boum : très grave, le sol gronde dessous
        .duree = 2.7f,
        .corps = { .hz = 35, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 3.2f, .chute_ms = 26 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 5, .octaves = 1, .haut = 30, .bas = 95, .declin = 0.9f, .attaque_ms = 14 },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.8f,
    },
    // La techno
    {   // Club : la même famille, plus longue, tenue, le bas en avant
        .duree = 1.7f,
        .corps = { .hz = 47, .octaves = 1, .niveau = 1, .tenu = 0.22f, .chute = 6, .chute_ms = 15, .clac_hz = 900, .clac_ms = 1.5f },
        .clic = { FAB_CLIC_SINUS, 0.35f, 2600, 1.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.4f, .biais = 0.1f },
        .timbre = FAB_T_POUSSE, .t_bas = 0.45f, .t_haut = 3,
    },
    {   // Hangar : un coup sec, puis la salle
        .duree = 2.1f,
        .corps = { .hz = 49, .octaves = 1, .niveau = 1, .declin = 0.55f, .tenu = 0.2f, .chute = 5, .chute_ms = 13, .clac_hz = 700, .clac_ms = 2 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.1f, .octaves = 0.7f, .haut = 90, .bas = 420, .attaque_ms = 45 },
        .couleur = { .satur = FAB_TANH, .pousse = 2.6f, .biais = 0.12f },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 3.2f,
    },
    {   // Minimal : à peine un coup
        .duree = 0.36f,
        .corps = { .hz = 51, .octaves = 1, .niveau = 1, .chute = 1.8f, .chute_ms = 5 },
        .clic = { FAB_CLIC_SINUS, 0.9f, 2300, 1.4f },
        .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 3,
    },
    {   // Rumble : le coup, et sa basse qui revient derrière lui
        .duree = 2.75f,
        .corps = { .hz = 48, .octaves = 1, .niveau = 1, .declin = 0.34f, .tenu = 0.15f, .chute = 5.5f, .chute_ms = 11 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 4, .octaves = 1, .haut = 35, .bande = 62, .q = 2.2f, .bas = 170, .declin = 1, .tenu = 0.55f, .attaque_ms = 210 },
        .couleur = { .satur = FAB_TANH, .pousse = 2.2f, .coupe = 3500 },
        .timbre = FAB_T_BRUIT, .t_bas = 0.15f, .t_haut = 2.6f,
    },
    {   // Électro : un triangle qui tombe de haut
        .duree = 0.95f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 53, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 9.5f, .chute_ms = 17 },
        .clic = { FAB_CLIC_BRUIT, 0.3f, 3000, 1.5f },
        .timbre = FAB_T_CHUTE, .t_bas = 0.2f, .t_haut = 2.2f,
    },
    {   // Usine : du métal frappé
        .duree = 1.05f,
        .corps = { .hz = 52, .octaves = 1, .niveau = 1, .tenu = 0.1f, .chute = 3.5f, .chute_ms = 15, .fm = 3.2f, .fm_rapport = 6.73f, .fm_ms = 55 },
        .bruit = { .sorte = FAB_METAL, .niveau = 0.35f, .octaves = 0.5f, .bande = 1900, .q = 2.5f, .declin = 0.35f, .grain = 1.7f },
        .couleur = { .satur = FAB_NET, .pousse = 2.4f },
        .timbre = FAB_T_FM, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Psy : le point d'attaque de la trance, très haut et très bref, puis une basse courte
        .duree = 0.72f,
        .corps = { .hz = 55, .octaves = 1, .niveau = 1, .tenu = 0.35f, .chute = 11, .chute_ms = 7.5f, .clac_hz = 5200, .clac_ms = 0.9f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.8f },
        .timbre = FAB_T_CHUTE, .t_bas = 0.3f, .t_haut = 2.4f,
    },
    // Le dur
    {   // Gabber : saturé à fond, tenu, presque un carré
        .duree = 1.45f,
        .corps = { .hz = 56, .octaves = 1, .niveau = 1, .tenu = 0.5f, .chute = 5.5f, .chute_ms = 24, .clac_hz = 1200, .clac_ms = 1.5f },
        .clic = { FAB_CLIC_BRUIT, 0.4f, 2500, 2 },
        .couleur = { .satur = FAB_TANH, .pousse = 11, .biais = 0.35f, .coupe = 7500 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.2f, .t_haut = 3,
    },
    {   // Frenchcore : la chute longue et l'écrêtage net
        .duree = 1.1f,
        .corps = { .hz = 62, .octaves = 1, .niveau = 1, .tenu = 0.6f, .chute = 7.5f, .chute_ms = 31 },
        .couleur = { .satur = FAB_NET, .pousse = 5, .biais = 0.2f, .coupe = 9000 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.25f, .t_haut = 4,
    },
    {   // Hardstyle : le toc devant, la queue qui crie derrière
        .duree = 2.2f,
        .corps = { .hz = 55, .octaves = 1, .niveau = 1, .tenu = 0.55f, .chute = 3.4f, .chute_ms = 42 },
        .clic = { FAB_CLIC_SINUS, 0.9f, 950, 6 },
        .couleur = { .satur = FAB_PLI, .pousse = 2.7f, .coupe = 6500 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.35f, .t_haut = 2.2f,
    },
    {   // Tribe : une longue chute, un grain de carré
        .duree = 0.95f,
        .corps = { .onde = FAB_CARRE, .hz = 51, .octaves = 1, .niveau = 0.55f, .tenu = 0.3f, .chute = 8, .chute_ms = 27, .partiels = { { 0.999f, 0, 0 } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.3f, .octaves = 0.4f, .haut = 1200, .declin = 0.08f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.6f, .coupe = 1300 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 2.6f,
    },
    {   // Broyé : replié, puis écrasé sur quelques bits
        .duree = 0.9f,
        .corps = { .hz = 54, .octaves = 1, .niveau = 1, .tenu = 0.25f, .chute = 5, .chute_ms = 19 },
        .couleur = { .satur = FAB_PLI, .pousse = 4.2f, .bits = 4, .tient = 5 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 2.4f,
    },
    // Les vraies
    {   // Jazz : la peau sonne, le fût ouvert, la mailloche
        .duree = 1.25f,
        .corps = { .hz = 76, .octaves = 1, .niveau = 0.8f, .chute = 0.18f, .chute_ms = 30, .partiels = { { 1.59f, 0.55f, 0.7f }, { 2.14f, 0.35f, 0.5f }, { 2.92f, 0.2f, 0.3f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.2f, .octaves = 0.3f, .haut = 150, .bas = 1100, .declin = 0.12f, .attaque_ms = 2 },
        .couleur = { .coupe = 5000 },
        .timbre = FAB_T_PARTIELS, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Rock : la batte de bois sur une peau amortie
        .duree = 0.92f,
        .corps = { .hz = 60, .octaves = 1, .niveau = 1, .chute = 1.3f, .chute_ms = 9, .partiels = { { 1.59f, 0.3f, 0.45f }, { 2.65f, 0.2f, 0.25f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.5f, .octaves = 0.4f, .haut = 1800, .bas = 7000, .declin = 0.07f },
        .clic = { FAB_CLIC_SINUS, 0.5f, 3400, 1.6f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.4f,
    },
    {   // Feutre : sourd, sans attaque
        .duree = 0.8f,
        .corps = { .hz = 61, .octaves = 1, .niveau = 1, .chute = 0.5f, .chute_ms = 22, .partiels = { { 1.5f, 0.3f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.5f, .haut = 150, .bas = 330, .declin = 0.45f, .attaque_ms = 9 },
        .couleur = { .coupe = 520 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1, .t_haut = 3.2f,
    },
    {   // Carton : une boîte qu'on tape du pied
        .duree = 0.5f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 92, .octaves = 1, .niveau = 0.8f, .chute = 0.7f, .chute_ms = 8, .partiels = { { 2.4f, 0.5f, 0.5f }, { 3.9f, 0.3f, 0.35f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.6f, .octaves = 0.6f, .bande = 780, .q = 1.6f, .declin = 0.4f },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 2.6f,
    },
};

// --- Caisse : 27 --------------------------------------------------------------------------------------------------------------------

static const fab_recette_t FAB_CAISSES[] =
{
    // Les boîtes à rythmes
    {   // 808 : deux sinus et un souffle court
        .duree = 0.95f,
        .corps = { .hz = 186, .octaves = 0.8f, .niveau = 0.8f, .declin = 0.75f, .partiels = { { 1.88f, 0.75f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 2700, .bas = 11000, .declin = 0.85f },
        .timbre = FAB_T_BRUIT, .t_bas = 0.05f, .t_haut = 2.2f,
    },
    {   // 909 : le corps tombe, le souffle dure
        .duree = 1.15f,
        .corps = { .hz = 164, .octaves = 0.8f, .niveau = 1, .declin = 0.45f, .chute = 1.3f, .chute_ms = 13, .partiels = { { 1.62f, 0.5f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.5f, .haut = 420, .bas = 4800, .tenu = 0.25f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.2f },
        .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 1.9f,
    },
    {   // 606 : mince et claire
        .duree = 0.65f,
        .corps = { .hz = 236, .octaves = 0.8f, .niveau = 0.3f, .declin = 0.4f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.6f, .octaves = 0.6f, .haut = 1500, .bande = 5200, .q = 0.6f },
        .timbre = FAB_T_CORPS, .t_bas = 2.8f, .t_haut = 0,
    },
    {   // 78 : un petit bruit rond de salon
        .duree = 0.55f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 262, .octaves = 0.8f, .niveau = 0.6f, .declin = 0.6f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.9f, .octaves = 0.6f, .bande = 2300, .q = 1.8f, .attaque_ms = 1.5f },
        .couleur = { .coupe = 5500 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 0.9f,
    },
    {   // Numérique : prise en huit bits, sa salle comprise
        .duree = 1.0f,
        .corps = { .hz = 168, .octaves = 0.8f, .niveau = 1, .declin = 0.45f, .chute = 0.35f, .chute_ms = 9, .partiels = { { 1.5f, 0.45f, 0.7f }, { 2.31f, 0.3f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 3.4f, .octaves = 0.4f, .haut = 700, .bande = 2600, .q = 0.7f },
        .couleur = { .bits = 6, .tient = 3 },
        .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 2,
    },
    {   // 8 bits : le hasard d'une console de poche
        .duree = 0.85f,
        .corps = { .onde = FAB_CARRE, .hz = 214, .octaves = 0.8f, .niveau = 0.6f, .declin = 0.35f, .chute = 1.8f, .chute_ms = 14 },
        .bruit = { .sorte = FAB_TENU, .niveau = 0.85f, .octaves = 0.5f, .grain = 6200 },
        .couleur = { .bits = 4 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 1.1f,
    },
    // Les vraies
    {   // Balai : il frotte avant de frapper
        .duree = 1.45f,
        .corps = { .hz = 188, .octaves = 0.6f, .niveau = 0.2f, .declin = 0.35f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 4, .octaves = 0.6f, .bande = 3300, .q = 0.6f, .bas = 7500, .attaque_ms = 34 },
        .timbre = FAB_T_ATTAQUE, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Rock : la peau, le fût, le timbre large
        .duree = 1.35f,
        .corps = { .hz = 214, .octaves = 0.8f, .niveau = 0.9f, .declin = 0.8f, .chute = 0.25f, .chute_ms = 14, .partiels = { { 1.59f, 0.5f, 0.75f }, { 2.14f, 0.4f, 0.55f }, { 2.65f, 0.25f, 0.4f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.4f, .haut = 1700, .bas = 10000, .declin = 0.8f },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 3500, 1.5f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.5f },
        .timbre = FAB_T_BRUIT, .t_bas = 0.1f, .t_haut = 1.8f,
    },
    {   // Piccolo : haute et tendue
        .duree = 0.8f,
        .corps = { .hz = 335, .octaves = 0.8f, .niveau = 1, .declin = 0.6f, .chute = 0.12f, .chute_ms = 8, .partiels = { { 1.93f, 0.5f, 0.6f }, { 2.92f, 0.35f, 0.45f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.4f, .haut = 2600 },
        .timbre = FAB_T_BRUIT, .t_bas = 0.05f, .t_haut = 2.2f,
    },
    {   // Rimshot : la baguette sur la peau et le cercle à la fois
        .duree = 0.75f,
        .corps = { .hz = 415, .octaves = 0.8f, .niveau = 1, .declin = 0.5f, .chute = 0.1f, .chute_ms = 5, .partiels = { { 2.31f, 0.7f, 0.6f }, { 3.89f, 0.5f, 0.45f }, { 0.46f, 0.7f, 1.2f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.9f, .octaves = 0.4f, .haut = 1800, .bas = 9000, .declin = 0.8f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.6f },
        .timbre = FAB_T_PARTIELS, .t_bas = 0.15f, .t_haut = 1.8f,
    },
    {   // Marche : un court roulement
        .duree = 1.75f,
        .corps = { .hz = 226, .octaves = 0.8f, .niveau = 0.35f, .declin = 0.25f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.4f, .haut = 1100, .bas = 6500, .declin = 0.6f, .eclats = 5, .ecart_ms = 27, .eclat_ms = 12, .traine = 0.75f },
        .timbre = FAB_T_ECART, .t_bas = 0.45f, .t_haut = 1.9f,
    },
    // L'électronique
    {   // Gated : la salle tenue pleine, puis coupée net (les années 80)
        .duree = 1.5f,
        .corps = { .hz = 172, .octaves = 0.8f, .niveau = 1, .declin = 0.4f, .chute = 0.5f, .chute_ms = 12 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.95f, .octaves = 0.4f, .haut = 420, .bas = 5200, .declin = 2.2f, .tenu = 0.36f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.8f, .porte = 0.07f },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.6f, .t_haut = 1,
    },
    {   // Trap : sèche, tout en haut
        .duree = 0.85f,
        .corps = { .hz = 246, .octaves = 0.8f, .niveau = 0.65f, .declin = 0.35f, .chute = 1.6f, .chute_ms = 6 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.4f, .octaves = 0.4f, .haut = 3000, .bas = 12000, .declin = 0.7f, .eclats = 2, .ecart_ms = 8, .eclat_ms = 3, .traine = 1 },
        .couleur = { .satur = FAB_NET, .pousse = 1.6f },
        .timbre = FAB_T_BRUIT, .t_bas = 0.15f, .t_haut = 2.2f,
    },
    {   // Jungle : la caisse d'un vieux disque, accélérée
        .duree = 0.72f,
        .corps = { .hz = 292, .octaves = 0.8f, .niveau = 1, .declin = 0.55f, .chute = 0.45f, .chute_ms = 10, .partiels = { { 1.71f, 0.5f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.5f, .bande = 4100, .q = 0.9f, .declin = 0.9f },
        .couleur = { .satur = FAB_TANH, .pousse = 2.2f, .bits = 8, .tient = 3 },
        .timbre = FAB_T_BRUIT, .t_bas = 0.15f, .t_haut = 2,
    },
    {   // Dub : grave et sombre, et son écho
        .duree = 2.9f,
        .corps = { .hz = 152, .octaves = 0.8f, .niveau = 0.9f, .declin = 0.3f, .chute = 0.3f, .chute_ms = 16 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.7f, .octaves = 0.5f, .haut = 300, .bas = 2300, .declin = 0.5f, .eclats = 3, .ecart_ms = 92, .eclat_ms = 24, .traine = 0.3f },
        .couleur = { .coupe = 5000 },
        .timbre = FAB_T_ECART, .t_bas = 0.4f, .t_haut = 1.7f,
    },
    {   // Crunch : écrêtée jusqu'à la corde
        .duree = 0.95f,
        .corps = { .hz = 182, .octaves = 0.8f, .niveau = 1, .declin = 0.7f, .tenu = 0.2f, .chute = 1.2f, .chute_ms = 14 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.1f, .octaves = 0.4f, .haut = 500, .bas = 6000, .tenu = 0.15f },
        .couleur = { .satur = FAB_NET, .pousse = 6, .coupe = 8000 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.15f, .t_haut = 3,
    },
    {   // Pistolet : la chute d'un laser
        .duree = 0.95f,
        .corps = { .hz = 168, .octaves = 0.8f, .niveau = 1, .tenu = 0.1f, .chute = 11, .chute_ms = 21 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.35f, .octaves = 0.4f, .haut = 3200, .declin = 0.6f },
        .timbre = FAB_T_CHUTE, .t_bas = 0.15f, .t_haut = 1.9f,
    },
    // Les mains
    {   // Clap 909 : quatre mains serrées, et la salle
        .duree = 1.25f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.8f, .haut = 500, .bande = 1450, .q = 1.6f, .eclats = 4, .ecart_ms = 8.5f, .eclat_ms = 3.2f, .traine = 0.55f },
        .timbre = FAB_T_TRAINE, .t_bas = 0.1f, .t_haut = 2,
    },
    {   // Public : beaucoup de mains, pas ensemble
        .duree = 2.1f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.8f, .octaves = 0.8f, .haut = 700, .bande = 1900, .q = 0.8f, .bas = 6500, .declin = 0.9f, .eclats = 9, .ecart_ms = 12.7f, .eclat_ms = 9, .traine = 0.9f },
        .timbre = FAB_T_ECART, .t_bas = 0.4f, .t_haut = 2,
    },
    {   // Doigts : un claquement de doigts
        .duree = 0.6f,
        .corps = { .hz = 1750, .octaves = 0.7f, .niveau = 0.35f, .declin = 0.25f, .partiels = { { 1.47f, 0.7f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.6f, .octaves = 0.7f, .bande = 2700, .q = 3.2f, .declin = 0.8f, .eclats = 2, .ecart_ms = 6.5f, .eclat_ms = 2.2f, .traine = 0.35f },
        .timbre = FAB_T_TRAINE, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Gifle : une main, une seule
        .duree = 0.5f,
        .corps = { .hz = 330, .octaves = 0.7f, .niveau = 0.4f, .declin = 0.35f, .chute = 1.5f, .chute_ms = 5 },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.7f, .bande = 2000, .q = 1 },
        .couleur = { .satur = FAB_TANH, .pousse = 3 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 3,
    },
    // Les toms et les percussions
    {   // Tom grave
        .duree = 2.6f,
        .corps = { .hz = 94, .octaves = 1, .niveau = 1, .chute = 0.55f, .chute_ms = 55, .partiels = { { 1.59f, 0.35f, 0.5f }, { 2.14f, 0.2f, 0.35f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.8f, .octaves = 0.4f, .haut = 300, .bas = 2600, .declin = 0.06f },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Tom aigu
        .duree = 2.1f,
        .corps = { .hz = 168, .octaves = 1, .niveau = 1, .chute = 0.65f, .chute_ms = 45, .partiels = { { 1.59f, 0.4f, 0.45f }, { 2.3f, 0.25f, 0.3f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.8f, .octaves = 0.4f, .haut = 600, .bas = 4200, .declin = 0.05f },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Conga : la paume sur la peau
        .duree = 1.15f,
        .corps = { .hz = 268, .octaves = 0.8f, .niveau = 1, .chute = 0.09f, .chute_ms = 18, .partiels = { { 1.51f, 0.45f, 0.4f }, { 2.42f, 0.5f, 0.3f }, { 3.6f, 0.35f, 0.2f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.2f, .octaves = 0.4f, .bande = 1100, .q = 1, .declin = 0.05f },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.4f,
    },
    {   // Bongo : petit et sec
        .duree = 0.85f,
        .corps = { .hz = 398, .octaves = 0.8f, .niveau = 1, .chute = 0.12f, .chute_ms = 9, .partiels = { { 1.7f, 0.35f, 0.4f }, { 2.9f, 0.3f, 0.25f } } },
        .clic = { FAB_CLIC_BRUIT, 0.7f, 1800, 1.4f },
        .timbre = FAB_T_CLIC, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Temple : un bloc de bois
        .duree = 0.62f,
        .corps = { .hz = 590, .octaves = 0.8f, .niveau = 1, .chute = 0.12f, .chute_ms = 4, .partiels = { { 1.97f, 0.45f, 0.5f }, { 3.3f, 0.2f, 0.3f } } },
        .clic = { FAB_CLIC_BRUIT, 0.5f, 2500, 0.8f },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.2f,
    },
    {   // Claves : deux bâtons
        .duree = 0.42f,
        .corps = { .hz = 2380, .octaves = 0.7f, .niveau = 1, .partiels = { { 1.003f, 0.35f, 1 }, { 1.53f, 0.2f, 0.7f }, { 2.6f, 0.25f, 0.5f } } },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 4,
    },
};

// --- Charley : 27 -------------------------------------------------------------------------------------------------------------------

static const fab_recette_t FAB_CHARLEYS[] =
{
    // Les boîtes à rythmes
    {   // 909 : du métal pris en six bits
        .duree = 1.3f,
        .corps = { .hz = 4150, .octaves = 0.5f, .niveau = 0.4f, .declin = 0.8f, .partiels = { { 1.31f, 1, 0.9f }, { 1.71f, 0.9f, 0.8f }, { 2.13f, 0.9f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 7600, .tenu = 0.25f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f, .bits = 6 },
        .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // 909 ouvert
        .duree = 5.4f,
        .corps = { .hz = 4150, .octaves = 0.5f, .niveau = 0.32f, .declin = 0.9f, .partiels = { { 1.31f, 1, 0.9f }, { 1.71f, 0.9f, 1 }, { 2.13f, 0.9f, 0.8f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2, .octaves = 0.5f, .haut = 7600, .tenu = 0.2f },
        .couleur = { .satur = FAB_TANH, .pousse = 1.4f, .bits = 6 },
        .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // 808 ouvert
        .duree = 6.2f,
        .bruit = { .sorte = FAB_METAL, .niveau = 9, .octaves = 0.6f, .haut = 6200, .grain = 1 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 0.9f,
    },
    {   // 606 : fin comme une épingle
        .duree = 0.9f,
        .bruit = { .sorte = FAB_METAL, .niveau = 28, .octaves = 0.6f, .haut = 5000, .bande = 9600, .q = 1.8f, .grain = 2.37f },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 0.5f,
    },
    {   // 78 : une boîte de salon
        .duree = 1.0f,
        .corps = { .hz = 3300, .octaves = 0.5f, .niveau = 0.7f, .declin = 0.7f },
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.5f, .bande = 4300, .q = 2.6f, .attaque_ms = 1 },
        .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.6f,
    },
    {   // Numérique : quelques bits, et ça grince
        .duree = 1.15f,
        .bruit = { .sorte = FAB_METAL, .niveau = 6, .octaves = 0.9f, .haut = 2300, .grain = 1.71f },
        .couleur = { .bits = 5, .tient = 3 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1.3f,
    },
    {   // 8 bits
        .duree = 0.95f,
        .bruit = { .sorte = FAB_TENU, .niveau = 1, .octaves = 0.5f, .haut = 1200, .grain = 9200 },
        .couleur = { .bits = 4 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.5f, .t_haut = 0.7f,
    },
    // Les vrais
    {   // Fermé : deux cymbales serrées
        .duree = 0.95f,
        .corps = { .hz = 2850, .octaves = 0.4f, .niveau = 0.34f, .declin = 0.7f, .partiels = { { 1.47f, 1, 0.8f }, { 1.94f, 0.9f, 0.6f }, { 2.61f, 0.8f, 0.5f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.4f, .octaves = 0.5f, .haut = 4200, .bas = 9000 },
        .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 2.8f,
    },
    {   // Ouvert : deux cymbales qui frisent
        .duree = 5.6f,
        .corps = { .hz = 2790, .octaves = 0.4f, .niveau = 0.3f, .declin = 0.9f, .partiels = { { 1.43f, 1, 0.8f }, { 1.89f, 0.9f, 0.9f }, { 2.53f, 0.8f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.1f, .octaves = 0.5f, .haut = 3000, .bas = 9000, .tenu = 0.05f, .attaque_ms = 4 },
        .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3,
    },
    {   // Pédale : elles se referment
        .duree = 1.35f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 6, .octaves = 0.6f, .haut = 1500, .bande = 4300, .q = 0.8f, .attaque_ms = 9 },
        .timbre = FAB_T_ATTAQUE, .t_bas = 0.1f, .t_haut = 2.6f,
    },
    // L'électronique
    {   // Trap : très court, très haut
        .duree = 0.5f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 4, .octaves = 0.8f, .haut = 8800 },
        .clic = { FAB_CLIC_SINUS, 0.25f, 8800, 0.8f },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.3f, .t_haut = 0.4f,
    },
    {   // Disco : ouvert puis coupé net
        .duree = 2.7f,
        .bruit = { .sorte = FAB_METAL, .niveau = 6, .octaves = 0.5f, .haut = 7200, .grain = 1.87f, .declin = 2.6f, .tenu = 0.2f, .attaque_ms = 4 },
        .couleur = { .porte = 0.12f },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.1f, .t_haut = 0.7f,
    },
    {   // Pointe : un trait
        .duree = 0.42f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.5f, .bande = 9400, .q = 5, .declin = 0.8f },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 0.6f,
    },
    {   // Poussière : le craquement d'un disque
        .duree = 3,
        .bruit = { .sorte = FAB_RARE, .niveau = 9, .octaves = 0.6f, .haut = 1200, .bande = 5200, .q = 1.1f, .grain = 260 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.4f, .t_haut = 1.2f,
    },
    {   // Crunch : du métal écrêté
        .duree = 1.5f,
        .bruit = { .sorte = FAB_METAL, .niveau = 1.6f, .octaves = 0.5f, .haut = 2500, .grain = 1.23f, .tenu = 0.1f },
        .couleur = { .satur = FAB_NET, .pousse = 7 },
        .timbre = FAB_T_POUSSE, .t_bas = 0.12f, .t_haut = 3,
    },
    {   // Cristal : trois pointes de cristal
        .duree = 2.1f,
        .corps = { .hz = 5230, .octaves = 0.5f, .niveau = 0.6f, .partiels = { { 1.392f, 0.8f, 0.8f }, { 1.767f, 0.6f, 0.6f }, { 2.31f, 0.4f, 0.4f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 0.5f, .octaves = 0.4f, .haut = 8000, .declin = 0.12f },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 1.9f,
    },
    // Les cymbales
    {   // Cymbale
        .duree = 11,
        .corps = { .hz = 2710, .octaves = 0.4f, .niveau = 0.1f, .declin = 0.9f, .partiels = { { 1.31f, 1, 1 }, { 1.83f, 1, 0.9f }, { 2.47f, 0.9f, 0.7f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.2f, .octaves = 0.5f, .haut = 2900, .bas = 12000, .attaque_ms = 2 },
        .clic = { FAB_CLIC_BRUIT, 0.7f, 5000, 4 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.1f, .t_haut = 0.9f,
    },
    {   // Splash : la petite
        .duree = 5,
        .corps = { .hz = 4360, .octaves = 0.8f, .niveau = 0.12f, .declin = 0.8f, .partiels = { { 1.27f, 1, 0.9f }, { 1.71f, 1, 0.8f }, { 2.2f, 0.8f, 0.6f } } },
        .bruit = { .sorte = FAB_BLANC, .niveau = 1.3f, .octaves = 0.8f, .haut = 5600, .declin = 0.85f, .attaque_ms = 1 },
        .clic = { FAB_CLIC_BRUIT, 0.8f, 6000, 2.5f },
        .timbre = FAB_T_CORPS, .t_bas = 0, .t_haut = 3.2f,
    },
    {   // Chinoise : sale, retournée
        .duree = 8,
        .bruit = { .sorte = FAB_METAL, .niveau = 1.8f, .octaves = 0.5f, .haut = 900, .bande = 3300, .q = 0.7f, .grain = 0.83f, .attaque_ms = 5 },
        .couleur = { .satur = FAB_PLI, .pousse = 2.6f },
        .timbre = FAB_T_POUSSE, .t_bas = 0.3f, .t_haut = 2.2f,
    },
    {   // Dôme : le dôme de la cymbale
        .duree = 8.5f,
        .corps = { .hz = 1080, .octaves = 0.5f, .niveau = 0.7f, .declin = 0.95f, .partiels = { { 2.76f, 0.6f, 0.8f }, { 4.07f, 0.5f, 0.6f }, { 5.4f, 0.35f, 0.4f } } },
        .bruit = { .sorte = FAB_METAL, .niveau = 3, .octaves = 0.4f, .haut = 5000, .grain = 1.6f },
        .timbre = FAB_T_BRUIT, .t_bas = 0, .t_haut = 4,
    },
    // Les petites percussions
    {   // Tambourin : ses cymbalettes
        .duree = 2.6f,
        .bruit = { .sorte = FAB_METAL, .niveau = 11, .octaves = 0.5f, .haut = 5200, .bande = 8200, .q = 1.6f, .grain = 2.71f, .declin = 0.9f, .eclats = 3, .ecart_ms = 13, .eclat_ms = 5, .traine = 0.6f },
        .timbre = FAB_T_TRAINE, .t_bas = 0.1f, .t_haut = 2,
    },
    {   // Maracas : un coup de graines
        .duree = 0.9f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 9, .octaves = 0.6f, .haut = 5600, .bas = 11000, .attaque_ms = 13 },
        .timbre = FAB_T_ATTAQUE, .t_bas = 0.1f, .t_haut = 2.2f,
    },
    {   // Cabasa : les perles tournent
        .duree = 1.9f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 2.4f, .octaves = 0.6f, .bande = 6900, .q = 1.7f, .declin = 0.5f, .eclats = 6, .ecart_ms = 9.5f, .eclat_ms = 5, .traine = 0.4f, .attaque_ms = 14 },
        .timbre = FAB_T_ECART, .t_bas = 0.4f, .t_haut = 1.8f,
    },
    {   // Guiro : la baguette sur les stries
        .duree = 3.4f,
        .bruit = { .sorte = FAB_BLANC, .niveau = 3, .octaves = 0.7f, .bande = 3300, .q = 3.4f, .declin = 0.3f, .eclats = 14, .ecart_ms = 11.5f, .eclat_ms = 2.6f, .traine = 0.3f },
        .timbre = FAB_T_ECART, .t_bas = 0.45f, .t_haut = 1.7f,
    },
    {   // Cloche : la cloche à vache des boîtes à rythmes, deux carrés
        .duree = 3.8f,
        .corps = { .onde = FAB_CARRE, .hz = 545, .octaves = 0.7f, .niveau = 0.7f, .partiels = { { 1.481f, 1, 1 } } },
        .couleur = { .coupe = 3600 },
        .timbre = FAB_T_BRILLANCE, .t_bas = -1.2f, .t_haut = 1.8f,
    },
    {   // Triangle : il sonne longtemps
        .duree = 11,
        .corps = { .hz = 4480, .octaves = 0.6f, .niveau = 0.6f, .partiels = { { 1.63f, 0.55f, 0.9f }, { 2.42f, 0.4f, 0.6f }, { 0.503f, 0.12f, 0.9f } } },
        .timbre = FAB_T_PARTIELS, .t_bas = 0, .t_haut = 2.2f,
    },
    {   // Agogo : une cloche double
        .duree = 4.2f,
        .corps = { .onde = FAB_TRIANGLE, .hz = 905, .octaves = 0.7f, .niveau = 0.9f, .fm = 0.9f, .fm_rapport = 1.414f, .fm_ms = 60, .partiels = { { 2.63f, 0.5f, 0.6f }, { 4.21f, 0.3f, 0.35f } } },
        .clic = { FAB_CLIC_BRUIT, 0.3f, 4000, 1 },
        .timbre = FAB_T_FM, .t_bas = 0, .t_haut = 3.4f,
    },
};

#define FAB_NB(t) ((int)(sizeof(t) / sizeof(t[0])))

#endif
