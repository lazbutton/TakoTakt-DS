// Réglages › Lecture, Pistes, contre la maquette. Fiche P11. Inclus par commun.c, dont il prend les outils ; seul : ./commun lecture
//
// Les six états de maquette/planche.mjs, les deux écrans entiers ; puis la démo et un vrai morceau, à l'arrêt et en lecture
// (captures/lecture-….png, à regarder).

static void lecture_etat(const char *etat)
{
    char t[64];
    snprintf(t, sizeof t, "%s-haut", etat); compare(t, etat, HAUT, 0, 0, 256, 192, MOYEN_DESSIN);
    cadres(etat); ecrans("lecture", etat);
    if (!strcmp(etat, "reglages-pistes"))
    {   // le jeu a toujours sa croix : ici sur TRACKS, au rail, la maquette n'en a pas
        snprintf(t, sizeof t, "%s-bas", etat); compare(t, etat, BAS, 0, 25, 256, 167, MOYEN_INTERFACE); return;
    }
    // (RETURN, LEVEL et VOLUME vont jusqu'à 127 dans le jeu, 100 dans la maquette : le bout de leurs jauges)
    snprintf(t, sizeof t, "%s-bas", etat); compare(t, etat, BAS, 0, 0, 256, 110, MOYEN_INTERFACE);
    snprintf(t, sizeof t, "%s-bas-2", etat); compare(t, etat, BAS, 0, 118, 256, 74, MOYEN_INTERFACE);
    snprintf(t, sizeof t, "%s-bas-3", etat); compare(t, etat, BAS, 0, 84, 64, 34, MOYEN_INTERFACE);
}
// La croix sur une case : la toucher, puis remettre ce qu'un toucher a changé (une case à deux ou trois choix en prend le suivant)
static void lecture_case(int champ, int tours) { for (int i = 0; i < tours; i++) toucher(W_CHAMP, champ); attendre(200); }          // son message passé

static void lecture_vivant(const char *nom)
{
    static const struct { const char *nom; int champ, tours; } CASES[] = { { "tempo", F_TEMPO, 1 }, { "horloge", F_HORLOGE, 2 }, { "echo", F_ECHO_T, 1 }, { "casque", F_JACK, 3 }, { "cpu", F_PROC, 2 } };
    char t[64];
    for (int i = 0; i < 5; i++)
    {
        toucher(W_SECTION, SECTION_LECTURE); lecture_case(CASES[i].champ, CASES[i].tours);
        snprintf(t, sizeof t, "%s-arret", CASES[i].nom); ecrans(nom, t);
        touche(KEY_START); attendre(150); snprintf(t, sizeof t, "%s-joue", CASES[i].nom); ecrans(nom, t); verifier(marge(HAUT, 0, 191), t); cadres(t); touche(KEY_START); attendre(100);
    }
    toucher(W_SECTION, SECTION_PISTES); attendre(4); snprintf(t, sizeof t, "pistes-arret"); ecrans(nom, t); cadres(t);
    touche(KEY_START); attendre(150); ecrans(nom, "pistes-joue"); verifier(marge(HAUT, 0, 191), "pistes en lecture : la marge"); cadres("pistes en lecture");
    toucher(W_CHAMP, F_T_MUET + 1); attendre(40); ecrans(nom, "pistes-coupee"); cadres("pistes, une coupée");
    toucher(W_CHAMP, F_T_MUET + 1); touche(KEY_START); attendre(100);
}

static void essai_lecture(void)
{
    demarrer(); attendre(92); toucher(W_ONGLET, 3); lecture_case(F_TEMPO, 1); lecture_etat("reglages-lecture");
    lecture_case(F_HORLOGE, 2); lecture_etat("reglages-horloge");
    lecture_case(F_ECHO_T, 1); lecture_etat("reglages-echo");
    lecture_case(F_JACK, 3); lecture_etat("reglages-casque");
    lecture_case(F_PROC, 2); lecture_etat("reglages-cpu");
    toucher(W_SECTION, SECTION_PISTES); attendre(100); lecture_etat("reglages-pistes");

    demarrer(); attendre(92); toucher(W_ONGLET, 3); lecture_vivant("lecture-demo");
    static uint8_t octets[sizeof(projet_t) + 64];
    FILE *F = fopen("../../morceaux/red_blue.sds", "rb"); const size_t n = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
    demarrer(); if (!n || !projet_relire(octets, n, &P)) { verifier(false, "red_blue.sds ne se lit pas"); return; }
    seq_init(&P); attendre(92); toucher(W_ONGLET, 3); lecture_vivant("lecture-red-blue");
}
