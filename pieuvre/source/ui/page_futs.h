// TakoTakt avec la pieuvre. Compo › Son : la batterie. Fiche P23 (avec lot_futs.h).

// La batterie : un fût à la fois, comme sa page Pas. Les fûts en segments (le toucher : le choisir et l'entendre ; le retoucher : le
// couper ; L tenu : à la mesure), la ligne de son son, son timbre, puis son volume, son envoi vers l'écho et Couper (L tenu : à la mesure). Son
// canal et sa sortie sont dans Réglages › Pistes. En haut : la goutte, qui bat à ses coups ; les ciseaux, quand il joue un sample.
#include "../dessins/futs.h"

#define FUTS_Y    28        // les fûts : 28 à 50
#define SONS_Y    54        // la ligne de son son : 54 à 76
#define TIMBRE_Y  80        // Accord, Déclin, Timbre, Étouffe : 80 à 118
#define MIX_FUT_Y 120       // Volume, Écho, Couper : 120 à 158

// Couper le fût : un interrupteur, à la place d'une case de réglage. Ce qui attend la mesure est en ambre.
static void interrupteur_fut(int f)
{
    const int x = 194, y = MIX_FUT_Y, l = 58, h = 39;
    ajouter(W_BOUTON, B_COUPER_FUT + f, x, y, l, h);
    const bool croix = focus(W_BOUTON, B_COUPER_FUT + f), coupe = fut_coupe(f), attend = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
    if (!zone(cle(W_BOUTON, B_COUPER_FUT), sig(sig(sig(sig(f, croix), coupe), attend), 3)))
        return;
    vue_t V = place_neuve(BAS, x, y - 1, l, h + 1);
    if (croix)
        croix_cadre(&V, x + 1, y - 1, l - 2, h + 1);
    if (attend)
        V.teinte = AMBRE;
    const int w = lib(&V, PX(x + 29), PX(y + 3), dire("Couper"), croix || coupe || attend ? BLANC : GRIS_MOT, MILIEU);
    curseur(&V, x + 18, y + 17, coupe);
    if (attend)
        dessous_attend(&V, PX(x + 29) - w / 2, PX(x + 29) + w / 2, PX(y + 34.5));
}

// La ligne du son d'un fût : celle d'une piste (ligne_du_son), sous les fûts. ‹ et › : son modèle d'avant ou d'après, recalculé puis
// entendu (L tenu : la famille d'à côté) ; le nom ouvre la vue des sons, à la page du sien ; SMPL, à droite, la même vue à la carte.
// Sa famille est en petit après son nom ; d'un sample, rien : SMPL est allumé.
static void ligne_du_fut(int f)
{
    const int y = SONS_Y, x0 = 37, l = 136;
    const bool sample = futs_au_sample(f);
    const int m = borner(P->batterie.modele[f], 0, nb_modeles_fut(f) - 1);
    fleche_a(B_PRE_PREC, 4, y, 12, -1);
    ajouter(W_BOUTON, B_SONS, x0, y, l, 22);
    const bool croix = focus(W_BOUTON, B_SONS);
    const char *nom = sample ? futs_nom_sample(f) : dire_modele(f, m);
    if (zone(cle(W_BOUTON, B_SONS), sig_texte(sig(sig(sig(sig(f, croix), 3), sample), m), nom)))
    {
        const vue_t V = place_neuve(BAS, x0, y, l, 22);
        if (croix)
            croix_cadre(&V, x0, y, l, 22);
        const char *famille_ = sample ? "" : dire(batterie_famille(f, m));
        int lf = famille_[0] ? largeur_mot(MOT_7, famille_) + PX(6) : 0;
        char t[NOM_MAX + 8];
        snprintf(t, sizeof(t), "%s", nom);
        if (largeur_mot(MOT_10, t) + lf > PX(l - 22))
            lf = 0;                             // à l'étroit, le nom seul
        const int taille = tenir(t, sizeof(t), l - 22 - lf / PX(1)), w = largeur_mot(taille, t), x = PX(x0) + (PX(l - 14) - w - lf) / 2;
        mot(&V, taille, x, PX(y + 6), t, BLANC, GAUCHE);
        if (lf)
            lib(&V, x + w + PX(6), PX(y + 8), famille_, FAIBLE, GAUCHE);
        chevron_debout(&V, x + w + lf + PX(9), PX(y + 11), 1, CLAIR);
    }
    fleche_a(B_PRE_SUIV, 176, y, 198, 1);
    if (futs_segment())
        segment(W_BOUTON, B_FUT_SAMPLE, 210, y, 42, 22, dire("Smpl"), &(segment_t){ .choisi = sample, .teinte = TEINTES_PISTES[PISTE_BATTERIE] });
}

static void page_son_batterie(void)
{
    const int f = U.fut;
    segments_futs(4, FUTS_Y, 248);
    ligne_du_fut(f);
    // (la quatrième case, et celles d'un fût en sample : lot_futs.h)
    int timbre[4] = { F_SON + SON_ACCORD, F_SON + SON_DECLIN, F_SON + SON_TIMBRE };
    panneau_reglages(4, TIMBRE_Y, 248, 39, timbre, 3 + futs_champs(timbre), 0, NULL);
    // Le volume et l'écho : leurs jauges sans sa teinte quand il est coupé
    const couleur_t c = fut_coupe(f) ? ENCRE : couleur_champs();
    case_reglage(F_F_VOLUME + f, 4, MIX_FUT_Y, 93, 39, 0, c);
    case_reglage(F_F_ECHO + f, 98, MIX_FUT_Y, 93, 39, 0, c);
    interrupteur_fut(f);
}

// --- L'écran du haut ----------------------------------------------------------------------------------------------------------------

// Un fût de son groupe l'a-t-il fait taire depuis son dernier coup (CHOKE) ? Depuis quand ; JAMAIS : non.
static int32_t fut_etouffe(int f)
{
    int32_t depuis = JAMAIS;
    for (int g = 0; g < NB_FUTS; g++)
        if (g != f && P->etouffe[f] && P->etouffe[g] == P->etouffe[f] && MUSIQUE.coup[g].age < MUSIQUE.coup[f].age)
            depuis = depuis >= JAMAIS ? MUSIQUE.coup[g].age : maxi(depuis, MUSIQUE.coup[g].age);
    return depuis;
}

// Ses coups le font vivre, à l'arrêt aussi quand on l'écoute, le temps que l'eau se calme.
static bool fut_vit(int f)
{
    return seq_joue() || MUSIQUE.coup[f].age < PAS(6);
}

// Où est la croix parmi ces quatre champs (−1 : ailleurs)
static int8_t croix_du_fut(const int16_t champs[4])
{
    for (int i = 0; i < 4; i++)
        if (U.focus_haut == cle(W_CHAMP, champs[i]))
            return (int8_t)i;
    return -1;
}

// La durée d'un modèle, pour la hauteur de sa couronne : elle se calcule avec des virgules, donc une fois.
static int fut_duree(int f)
{
    static uint32_t su;
    static int ms;
    const uint32_t s = sig(sig(f + 1, P->batterie.modele[f]), P->batterie.son[f][SON_DECLIN]);
    if (s != su)
    {
        su = s;
        ms = batterie_duree_ms(f, P->batterie.modele[f], P->batterie.son[f][SON_DECLIN]);
    }
    return ms;
}

static void haut_goutte(void)
{
    const int f = U.fut;
    const uint8_t *son = P->batterie.son[f];
    const int16_t CHAMPS[4] = { F_SON + SON_ACCORD, F_SON + SON_TIMBRE, F_SON + SON_DECLIN, (int16_t)(F_F_VOLUME + f) };
    const bool vit = fut_vit(f);
    const fut_t Q = { .fut = (uint8_t)f, .joue = vit, .etouffe = fut_etouffe(f) };
    const int accord = (son[SON_ACCORD] - 64) * 24 / 63;
    etat_t E = { .v = { (int16_t)accord, (int16_t)(son[SON_TIMBRE] * 100 / 127), (int16_t)mini(100, (fut_duree(f) + 4) / 8), (int16_t)((son[SON_VOLUME] * 200 + 127) / 254) },
                 .actif = croix_du_fut(CHAMPS), .piste = PISTE_BATTERIE, .nom = dire(NOMS_FUTS[f]), .plus = &Q };
    // (ses quatre valeurs telles quelles : arrondies, deux voisines se confondent, et le texte change)
    const uint32_t s = sig(sig(sig(f, P->batterie.modele[f]), son[SON_ACCORD] << 8 | son[SON_DECLIN]), son[SON_TIMBRE] << 8 | son[SON_VOLUME]);
    if (haut_du(dessin_goutte, &E, s, vit))
    {
        char dits[4][16];
        for (int i = 0; i < 4; i++)
        {
            champ_valeur(CHAMPS[i], champ_lire(CHAMPS[i]), dits[i], sizeof(dits[i]));
            E.dits[i] = dits[i];
        }
        haut_dessin(dessin_goutte, &E);
    }
}

// Ce qu'il joue, et sur quelle note ; le fût qu'il coupe, s'ils sont d'un même groupe ; son sample absent, le modèle qui le remplace.
static void bande_fut(void)
{
    const int f = U.fut;
    const char *sample = futs_nom_sample(f), *modele = dire_modele(f, P->batterie.modele[f]);
    char t[96], note[8];
    int n = 0;
    if (!sample)
        n = snprintf(t, sizeof(t), "%s", modele);
    else if (futs_etat(f) == SAMPLE_PRET)
        n = snprintf(t, sizeof(t), "%s", sample);
    else
        n = snprintf(t, sizeof(t), "%s %s", modele, dire("joue"));
    for (int g = 0; g < NB_FUTS; g++)
        if (g != f && P->etouffe[f] && P->etouffe[g] == P->etouffe[f])
            n += snprintf(t + n, sizeof(t) - (size_t)n, " · %s %s", dire("coupe"), dire(NOMS_FUTS[g]));
    texte_note(NOTES_FUTS[f], note);
    snprintf(t + n, sizeof(t) - (size_t)n, " · MIDI %s", note);
    bande_son(U.piste, NULL, t);
}

static void haut_fut(void)
{
    if (!haut_attend() && !futs_haut(couleur_piste()))
        haut_goutte();
    bande_fut();
}
