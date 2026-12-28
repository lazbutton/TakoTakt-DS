// Son : ENV, LFO, le phare, contre la maquette. Fiche P21. Inclus par commun.c, dont il prend les outils ; seul : ./commun env
//
// Les sept états de maquette/planche.mjs. Leur écran du haut se compare à la même page de la maquette, redessinée aux lois du synthé et
// aux valeurs du jeu (references-env.mjs dit lesquelles) ; ce que ces lois ne changent pas (la ligne d'état, la bande, le pied), à
// maquette/reference/ elle-même. Puis la démo et un vrai morceau, à l'arrêt et en lecture (captures/env-….png, à regarder).

static void env_page(int piste, int groupe, int sous, int champ)
{
    if (piste) toucher(W_PISTE, piste);
    toucher(W_ONGLET, 2); toucher(W_GROUPE, groupe); toucher(W_BOUTON, B_SOUS_PAGE + sous);
    if (champ >= 0) { toucher(W_CHAMP, F_PARAM + champ); attendre(200); }         // ce que le toucher fait entendre est éteint
    else attendre(200);
}
static void env_etat(const char *etat, int de)
{   // de : où commence ce que la bande a de pareil (un son retouché ici s'appelle CUSTOM ; dans la maquette il garde son nom)
    char t[64], f[96]; snprintf(t, sizeof t, "%s-haut", etat); snprintf(f, sizeof f, "reference/env-page-%s.png", etat);
    controles++; if (!conforme(t, &ecran_image[HAUT][0][0], accent_hote, f, 0, 17, 256, 127, MOYEN_DESSIN)) echecs++;
    snprintf(t, sizeof t, "%s-bande", etat); if (de < 256) compare(t, etat, HAUT, de, 145, 256 - de, 30, MOYEN_INTERFACE); snprintf(t, sizeof t, "%s-pied", etat); compare(t, etat, HAUT, 0, 178, 256, 14, MOYEN_INTERFACE);
    verifier(marge(HAUT, 0, 191), t); ecrans("env", etat); cadres(etat);
}
#include "../source/ui/lfo_vivant.h"
#define REGLE(piste, id, v) (P.pistes[piste].patch.p[id] = (v))

// Dans la maquette, toutes les pistes ont le son de la première, à quelques réglages près : le même ici.
static void env_son(int piste, int attaque)
{
    static const uint8_t R[][2] = { { P_AD, 70 }, { P_AS, 110 }, { P_AR, 60 }, { P_AT, 0 }, { P_AC, 64 }, { P_FA, 40 }, { P_FD, 70 }, { P_FS, 80 }, { P_FR, 60 }, { P_FT, 0 }, { P_FC, 64 }, { P_ENV_FILTRE, 70 },
        { P_LFO_FORME, ONDE_SINUS }, { P_LFO_TEMPO, 0 }, { P_LFO_HAUTEUR, 22 }, { P_LFO_FILTRE, 0 }, { P_TREMOLO, 0 }, { P_LFO_LARGEUR, 0 }, { P_LFO_DEPART, 0 }, { P_LFO2_DEPART, 0 } };
    for (int i = 0; i < (int)(sizeof R / sizeof R[0]); i++) REGLE(piste, R[i][0], R[i][1]);
    REGLE(piste, P_AA, attaque); REGLE(piste, P_LFO_VITESSE, P.pistes[0].patch.p[P_LFO_VITESSE]);
}

// Les huit formes, les réglages au bout, la croix ailleurs ; à l'arrêt et en lecture
static void env_vivant(const char *nom)
{
    static const struct { const char *nom; int piste, groupe, sous, champ; } PAGES_ENV[] = { { "amp", 0, GROUPE_ENV, 0, P_AA }, { "amp-courbe", 1, GROUPE_ENV, 0, P_AC }, { "filtre", 2, GROUPE_ENV, 1, P_FS }, { "hauteur", 3, GROUPE_ENV, 2, P_HD },
        { "lfo", 0, GROUPE_LFO, 0, P_LFO_FORME }, { "lfo-ailleurs", 1, GROUPE_LFO, 0, -1 }, { "lfo2", 2, GROUPE_LFO, 1, P_LFO2_VITESSE }, { "stereo", 2, GROUPE_PLUS, 1, P_STEREO }, { "pan", 0, GROUPE_PLUS, 1, P_PAN }, { "echo", 3, GROUPE_PLUS, 1, P_ECHO }, { "volume", 1, GROUPE_PLUS, 1, P_VOLUME } };
    char t[64];
    for (int i = 0; i < (int)(sizeof PAGES_ENV / sizeof PAGES_ENV[0]); i++)
    {
        toucher(W_PISTE, 0); env_page(PAGES_ENV[i].piste, PAGES_ENV[i].groupe, PAGES_ENV[i].sous, PAGES_ENV[i].champ);
        snprintf(t, sizeof t, "%s-arret", PAGES_ENV[i].nom); ecrans(nom, t); cadres(t); verifier(marge(HAUT, 0, 191), t);
        touche(KEY_START); attendre(137 + 11 * i); snprintf(t, sizeof t, "%s-joue", PAGES_ENV[i].nom); ecrans(nom, t); cadres(t); verifier(marge(HAUT, 0, 191), t); touche(KEY_START); attendre(60);
    }
}

// Le LFO montré est celui du synthé : calé, à la place du morceau (à un quart de pas près : le son est calculé d'avance) ; au hasard, ce
// qu'on voyait venir est ce qui vient
static void env_lfo_vrai(void)
{
    demarrer(); attendre(92); REGLE(1, P_LFO_TEMPO, 6); REGLE(1, P_LFO_HAUTEUR, 40); REGLE(1, P_LFO_FORME, ONDE_HASARD);
    REGLE(1, P_LFO2_TEMPO, 6); REGLE(1, P_LFO2_FILTRE, 40); REGLE(1, P_LFO2_FORME, ONDE_DERIVE); touche(KEY_START); attendre(60);
    int loin = 0, faux = 0, tours = 0; onde_lfo_t avant[2] = { 0 };
    for (int i = 0; i < 900; i++)
    {
        image(0, false, 0, 0);
        for (int n = 0; n < 2; n++)
        {
            onde_lfo_t O = { .forme = n ? ONDE_DERIVE : ONDE_HASARD }; lfo_vivant(1, n, &O);
            const int la = (int)((uint64_t)seq_impulsion() * 65536 / (4 * TICKS_PAS) & 65535), e = abs((int16_t)(uint16_t)(O.phase - la)); loin = maxi(loin, e);
            if (i && O.phase < avant[n].phase) { tours++; for (int k = 0; k < TIRAGES - 1; k++) faux += O.tirages[k] != avant[n].tirages[k + 1]; }
            else if (i) faux += memcmp(O.tirages, avant[n].tirages, sizeof O.tirages) != 0;
            avant[n] = O;
        }
    }
    char t[96]; snprintf(t, sizeof t, "le LFO calé s'écarte de %d / 65536 de tour", loin); verifier(loin < 65536 / 16, t);
    snprintf(t, sizeof t, "les tirages du LFO : %d faux en %d tours", faux, tours); verifier(!faux && tours > 20, t); touche(KEY_START);
}

static void essai_env(void)
{
    env_lfo_vrai();
    demarrer(); attendre(92); env_page(0, GROUPE_ENV, 0, P_AD); env_etat("son-env", 0);
    REGLE(0, P_AT, 68); REGLE(0, P_AC, 64 + 30); env_page(0, GROUPE_ENV, 0, P_AT); env_etat("son-env-tenue", 100);
    demarrer(); attendre(92); env_page(0, GROUPE_ENV, 1, P_FD); env_etat("son-env-filtre", 0);
    demarrer(); attendre(92); env_son(3, 51); REGLE(3, P_HA, 0); REGLE(3, P_HD, 76); REGLE(3, P_HR, 66); REGLE(3, P_ENV_MOD, 64 + 24); REGLE(3, P_HS, 0); REGLE(3, P_HC, 64 - 40); env_page(3, GROUPE_ENV, 2, P_ENV_MOD); env_etat("son-env-hauteur", 0);
    demarrer(); attendre(92); env_page(0, GROUPE_LFO, 0, -1); env_etat("son-lfo", 0);
    demarrer(); attendre(92); env_son(2, 53); REGLE(2, P_LFO2_FORME, 7); REGLE(2, P_LFO2_TEMPO, 9); REGLE(2, P_LFO2_FILTRE, 70); env_page(2, GROUPE_LFO, 1, P_LFO2_FILTRE); env_etat("son-lfo-2", 80);
    demarrer(); attendre(92); REGLE(2, P_PAN, 64 - 24); env_page(2, GROUPE_PLUS, 1, P_PAN); env_etat("son-plus-pan", 256);         // (les oscillateurs de cette piste : P20)

    // chaque forme de LFO, à sa vraie phase, l'autre derrière
    demarrer(); attendre(92); REGLE(0, P_LFO2_FILTRE, 50); env_page(0, GROUPE_LFO, 0, P_LFO_HAUTEUR); REGLE(0, P_LFO_HAUTEUR, 90); touche(KEY_START);
    for (int f = 0; f < 8; f++) { char t[32]; REGLE(0, P_LFO_FORME, f); REGLE(0, P_LFO_TEMPO, 5 + f); attendre(97); snprintf(t, sizeof t, "forme-%d", f); ecrans("env", t); cadres(t); verifier(marge(HAUT, 0, 191), t); }
    demarrer(); attendre(92); env_vivant("env-demo");
    static uint8_t octets[sizeof(projet_t) + 64];
    FILE *F = fopen("../../morceaux/red_blue.sds", "rb"); const size_t n = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
    demarrer(); if (!n || !projet_relire(octets, n, &P)) { verifier(false, "red_blue.sds ne se lit pas"); return; }
    seq_init(&P); attendre(92); env_vivant("env-red-blue");
}
#undef REGLE
