// TakoTakt avec la pieuvre. Compo › Son : l'écran du haut d'une piste qui joue un sample. Fiche P23 (avec lot_grain.h).

// Les ciseaux : l'onde de sa zone du milieu, sa boucle entre les deux paires. Une note qui part de la boucle laisse tomber la tête ; une
// note qui commence par elle garde tout le ruban. En lecture, le trait avance à la vitesse de la dernière note ; à l'arrêt il ne bouge
// pas, même quand on l'écoute (un miroir, qui n'entend pas toujours cette note, montre l'écran de son chef). Une table d'ondes : les
// ciseaux n'en gardent qu'un cycle. Dessous, la rangée de réglages où est la croix. S'il manque : la loupe, et ce qui joue à sa place.

// (Le moteur a sa propre grain_lire, que l'interface n'appelle pas ; celle de lot_grain.h tient son nom de l'autre interface.)
#define grain_lire grain_lire_du_moteur
#include "../../../source/coeur/grain.h"
#undef grain_lire
static int sequence_cycles(void), sequence_lecture(void);        // lot_sequence.h
static int grain_cycle_de(int place, int n);            // lot_grain.h

// Un sample qui ne joue pas : MISSING et son nom ; trop lourd, ou abîmé, c'est écrit à la place. Un moment qui ne finit pas (moments.h).
static void dessin_loupe(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const char *quoi = E->v[0] == SAMPLE_LOURD ? dire("Trop lourd") : E->v[0] == SAMPLE_ILLISIBLE ? dire_pour("Illisible", "titre") : NULL;
    moment(V, LOUPE, seq_joue() ? (int32_t)M->horloge : REPOS, &(moment_t){ .mot = E->nom, .quoi = quoi });
}

static void haut_loupe(int etat, const char *nom)
{
    const int image = seq_joue() ? moment_image(LOUPE, (int32_t)MUSIQUE.horloge) + 1 : 0;
    const etat_t E = { .v = { (int16_t)etat }, .actif = -1, .piste = -1, .nom = nom };
    if (haut_du(dessin_loupe, &E, sig_texte(sig(image, 5), nom), false))
        haut_dessin(dessin_loupe, &E);
}

// Le temps du morceau en millisecondes : un âge de MUSIQUE (en 1/256 de pas), au tempo qu'on entend.
static int age_ms(int32_t age)
{
    return (int)((int64_t)age * 150000 / 256 / maxi(seq_tempo_x10(), 1));
}

// À l'arrêt, l'instant que montre la maquette : le quatrième pas d'une note, d'une coupe à l'autre (en LU).
static int lecture_au_repos(int de, int a)
{
    return de + (a - de) * 340 / (900 * (a - de) / LU + 50);
}

// Où la dernière note de la piste choisie lit son sample ; −1 : il se tait. `de` : là où commence la boucle (LU sans boucle).
static int lecture_du_sample(const sample_vu_t *v, int de, bool sans_tete)
{
    const note_jouee_t *N = &MUSIQUE.note[U.piste];
    const int t = piste_son();
    if (N->age >= JAMAIS || (!N->tenue && MUSIQUE.niveau[U.piste] < 10))
        return -1;
    // Ce que dure sa zone, à sa vitesse : par sa boucle ; sans boucle, par ses échantillons (chez un miroir, qui n'a pas le fichier de
    // son chef, d'après son poids)
    const sample_t *s = est_miroir() ? NULL : samples_lire(t);
    int ms;
    if (v->boucle && de < LU)
        ms = v->boucle * LU / (LU - de);
    else if (s)
        ms = (int)((uint64_t)(s->zones[sample_zone_de(s, 60)].tete + s->zones[sample_zone_de(s, 60)].boucle) * 1000 / s->frequence);
    else
        ms = v->ko * 1000 / 65 / maxi(v->zones, 1);
    // Plus vite plus haut : de combien de demi-tons la note s'écarte de la racine la plus proche
    static const uint16_t RAPPORTS[12] = { 1024, 1085, 1149, 1218, 1290, 1367, 1448, 1534, 1625, 1722, 1825, 1933 };
    int racine_ = v->grave;
    for (int z = 1; z < v->zones; z++)
    {
        const int r = v->grave + (v->aigu - v->grave) * z / (v->zones - 1);
        if (absolu(N->note - r) < absolu(N->note - racine_))
            racine_ = r;
    }
    const int ecart = borner(N->note - racine_ + patch_son()->p[P_DEMITONS] - 24, -48, 48) + 48, octave = ecart / 12 - 4;
    int64_t lu = (int64_t)age_ms(N->age) * RAPPORTS[ecart % 12] / maxi(ms, 1);
    lu = octave < 0 ? lu >> -octave : lu << octave;
    lu += sans_tete ? de : 0;
    if (lu < LU)
        return (int)lu;
    return v->boucle && de < LU ? de + (int)((lu - de) % (LU - de)) : -1;
}

// Les cycles, quand la piste lit son sample en table d'ondes ; 0 sinon.
static int cycles_lus(void)
{
    return sequence_lecture() == LECTURE_TABLE ? sequence_cycles() : 0;
}

// La place d'un cycle que joue la table de la piste : celle du pas qui passe, sinon celle de la piste.
static int cycle_joue(int nb)
{
    const int i = seq_joue() ? seq_pas(U.piste) : -1, place = i >= 0 && P->places[U.piste][i] ? P->places[U.piste][i] - 1 : P->grains[piste_son()][G_PLACE];
    return grain_cycle_de(place, nb) - 1;
}

// Ce que la case en dit : « - » quand il n'y a rien à y choisir ; d'un nom, ce qu'elle en garde.
static void valeur_du_ruban(int id, char *t, int taille)
{
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    if (mx <= mn && id != F_SAMPLE && id != F_ZONES && id != F_BOUCLE)
        snprintf(t, (size_t)taille, "-");
    else
        champ_valeur(id, champ_lire(id), t, taille);
    if (id == F_SAMPLE)
        tenir(t, taille, 56);
}

static void haut_ruban(const int *ids, int n, int croix)
{
    const sample_vu_t *v = sample_vu();
    const int t = piste_son(), cycles = cycles_lus();
    const bool vit = seq_joue(), boucle = v->boucle && v->debut < ONDE_L, sans_tete = boucle && patch_son()->p[P_MIX] == DEPART_BOUCLE;
    const int de = boucle ? v->debut * LU / ONDE_L : LU;
    ruban_t R = { .onde = v->onde, .nb = ONDE_L, .haut = ONDE_MAX, .entier = boucle && !sans_tete };
    etat_t E = { .v = { (int16_t)(boucle ? v->debut * 100 / ONDE_L : 0), 100, P->envers[t] == ENVERS_OUI }, .actif = (int8_t)(croix < 0 ? -1 : n == 2 ? 2 * croix : croix % 4), .piste = -1, .plus = &R };
    if (cycles)
    {   // un cycle de la table, entre deux coupes ; tant qu'elle sonne, il est lu en entier
        const int c = cycle_joue(cycles);
        E.v[0] = (int16_t)mini(c * 100 / cycles, 96);
        E.v[1] = (int16_t)(E.v[0] + maxi(4, 100 / cycles));
        E.v[2] = 0;
        R.entier = false;
        R.lecture = (int16_t)(vit && MUSIQUE.niveau[U.piste] < 10 ? -1 : (E.v[0] + E.v[1]) * LU / 200);
    }
    else
        R.lecture = (int16_t)(vit ? lecture_du_sample(v, de, sans_tete) : lecture_au_repos(sans_tete ? de : 0, LU));
    if (E.v[2] && R.lecture >= 0)
        R.lecture = (int16_t)(LU - R.lecture);
    uint32_t s = sig(sig(R.entier, n), (uint32_t)ids[0]);
    for (int i = 0; !vit && i < ONDE_L; i++)
        s = sig(s, v->onde[i]);
    for (int i = 0; i < n; i++)
        s = sig(sig(s, (uint32_t)champ_lire(ids[i])), lot_du_champ(ids[i]) >= 0 ? lot_sig(ids[i]) : 0);
    if (haut_du(dessin_ciseaux, &E, sig(sig(s, v->ko), croix >= 4), vit))
    {
        char dits[4][NOM_MAX + 8];
        for (int i = 0; i < 4; i++)
        {
            const int k = i + (croix >= 4 ? 4 : 0);
            if (k >= n)
                continue;
            const int ou = n == 2 ? 2 * i : i;          // deux cases : elles se partagent la ligne
            R.noms[ou] = champ_dit(ids[k]);
            valeur_du_ruban(ids[k], dits[ou], sizeof(dits[ou]));
            E.dits[ou] = dits[ou];
        }
        haut_dessin(dessin_ciseaux, &E);
    }
}

// Ce qu'il est : ses zones, ou les cycles d'une table ; son poids. Absent, trop lourd, abîmé : les oscillateurs qui jouent à sa place.
static void bande_sample(void)
{
    const sample_vu_t *v = sample_vu();
    if (v->etat != SAMPLE_PRET)
    {
        bande_resume();
        return;
    }
    const int cycles = cycles_lus(), n = cycles ? cycles : v->zones;
    char t[64];
    snprintf(t, sizeof(t), "%d %s · %d KB", n, dire(cycles ? (n > 1 ? "cycles" : "cycle") : n > 1 ? "zones" : "zone"), v->ko);
    bande_avec(t);
}

static void haut_sample(void)
{
    int ids[8];
    if (haut_attend())
        ;
    else if (sample_vu()->etat != SAMPLE_PRET)
        haut_loupe(sample_vu()->etat, nom_son_ecran(piste_son()));
    else if (cases_du_son(ids))
        haut_ruban(ids, 8, croix_du_son(ids));
    bande_sample();
}

// (l'ancien écran, haut_son_avant de page_son.h, l'appelle encore pour les onglets d'avant leur fiche)
POUR_LES_FICHES static void haut_son_sample(const uint8_t *p, couleur_t c, bool eclaire) { (void)p; (void)c; (void)eclaire; }
