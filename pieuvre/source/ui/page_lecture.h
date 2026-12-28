// TakoTakt avec la pieuvre. Réglages › Lecture, Pistes. Fiche P11.
//
// En haut, un dessin suit la case où est la croix : le métronome (TEMPO, SWING), la pendule à coucou (CLOCK, SEND), le galet qui
// ricoche (l'écho), le casque (PHONES), la pieuvre en nœud (SOUNDS, CPU : la charge) ; sur Pistes, la pieuvre chef d'orchestre.

#include "../dessins/lecture.h"

// Page Réglages

// Un titre de colonne ou de groupe (un libellé au repos), de la rangée y à la neuvième, au-dessus du cadre d'une case
static void titre_lecture(int decor, int x, int y, const char *fr)
{
    if (!zone(cle(W_DECOR, decor), sig(sig_texte(sig(x, y), fr), 1)))
        return;
    const vue_t V = place_neuve(BAS, x, y - 1, largeur_mot(MOT_7, dire(fr)) / PX(1) + 2, 10);
    lib(&V, PX(x), PX(y), dire(fr), FAIBLE, GAUCHE);
}

static void reglages_lecture(void)
{
    static const int HORLOGE[4] = { F_TEMPO, F_SWING, F_HORLOGE, F_ENVOI };
    static const int ECHO[4] = { F_ECHO_T, F_ECHO_R, F_ECHO_N, F_VOLUME };
    // Le casque : stéréo ; le son à gauche et un clic à droite, pour qu'un
    // logiciel se cale sur la DS par une entrée de sa carte son ; ou séparé,
    // le synthé à gauche et la batterie à droite (un message le dit). Les
    // sons : un par piste, ou un seul instrument pour toutes, avec plus de
    // voix. Le processeur : léger (moins de voix, plus de marge), normal, ou
    // au maximum sur l'iPhone (toutes ses voix, le son le plus fin). À
    // droite, les voix qu'ils donnent.
    static const int CASQUE_[3] = { F_JACK, F_SOLO, F_PROC };
    static const uint8_t LARGEURS[3] = { 62, 62, 62 };
    titre_lecture(40, 6, 28, "HORLOGE");
    panneau_reglages(4, 38, 248, 32, HORLOGE, 4, 0, NULL);
    titre_lecture(41, 6, 74, "ÉCHO ET SORTIE");
    panneau_reglages(4, 84, 248, 32, ECHO, 4, 0, NULL);
    titre_lecture(43, 6, 120, "CASQUE, SONS ET PROCESSEUR");
    panneau_reglages(4, 130, 186, 32, CASQUE_, 3, 0, LARGEURS);
    const int voix = synthe_voix_du_mode();
    if (zone(cle(W_DECOR, 42), sig(voix, 3)))
    {
        char t[24];
        snprintf(t, sizeof(t), "%d %s", voix, dire("voix"));
        const vue_t V = place_neuve(BAS, 192, 139, 60, 10);
        lib(&V, PX(221), PX(139), t, GRIS_MOT, MILIEU);
    }
}

// Les cinq pistes, batterie comprise : canal, sortie, muet.
static void reglages_pistes(void)
{
    if (zone(cle(W_DECOR, 49), 1))
    {
        const vue_t V = place_neuve(BAS, 4, 27, 248, 10);
        static const char *const TITRES[4] = { "PISTE", "Canal", "Sortie", "Muet" };
        static const uint8_t PLACE[4] = { 6, 84, 142, 206 };
        for (int i = 0; i < 4; i++)
            lib(&V, PX(PLACE[i]), PX(28), dire(TITRES[i]), FAIBLE, GAUCHE);
    }
    for (int t = 0; t <= NB_PISTES; t++)
    {
        const int y = 38 + t * 24;
        const bool muet = *muet_de(t);
        if (zone(cle(W_DECOR, 50 + t), sig(sig(t, muet), 7)))
        {
            const vue_t V = place_neuve(BAS, 4, y - 1, 76, 23), T = vue_teinte(&V, TEINTES_PISTES[t]);
            point_gris(&T, PX(10), PX(y + 10), BLANC, PART(1));
            if (muet)
                mot_barre(&V, MOT_10, PX(18), PX(y + 5), dire(NOMS_PISTES[t]), GRIS_MOT, GAUCHE);
            else
                mot(&V, MOT_10, PX(18), PX(y + 5), dire(NOMS_PISTES[t]), BLANC, GAUCHE);
        }
        case_reglage(F_T_CANAL + t, 80, y, 54, 22, R_SANS_NOM, COUL[t]);
        case_reglage(F_T_SORTIE + t, 136, y, 60, 22, R_SANS_NOM, COUL[t]);
        case_reglage(F_T_MUET + t, 198, y, 54, 22, R_SANS_NOM, COUL[t]);
    }
}

// L'écran du haut ---------------------------------------------------------------------------------------------------------------

// La bande du morceau ; quand le processeur manque de marge ou que le son a décroché, ce qu'il reste de voix sur celles du mode et
// le nombre de décrochages à la place de la tonalité (le pied ne dit que les voix qui jouent sur celles qui sont permises)
static void bande_lecture(void)
{
    const int rates = (int)audio_decrochages(), permises = synthe_voix_permises(), du_mode = synthe_voix_du_mode();
    if (!rates && permises >= du_mode)
    {
        bande_morceau();
        return;
    }
    const bool alerte = audio_decrochage_recent() || permises < du_mode;
    if (!zone(cle(W_DECOR, 102), sig_texte(sig(sig(sig(sig(permises, rates), alerte), 9), 1), P->nom)))
        return;
    const vue_t V = place_neuve(HAUT, 0, 145, LARGEUR, 30), A = vue_teinte(&V, AMBRE);
    char b[48];
    snprintf(b, sizeof(b), "%d/%d %s · %s %d", permises, du_mode, dire("voix"), dire("Décrochages"), rates);
    mot(&V, MOT_10, PX(G_HAUT), PX(BANDE_Y + 8), P->nom, BLANC, GAUCHE);
    lib(alerte ? &A : &V, PX(D_HAUT), PX(BANDE_Y + 9), b, alerte ? BLANC : FAIBLE, DROITE);
}

// Le casque : un moment qui ne finit pas (moments.h), son image arrêtée à l'arrêt
static void dessin_casque(const vue_t *V, const etat_t *E, const musique_t *M)
{
    moment(V, CASQUE, seq_joue() ? (int32_t)M->horloge : REPOS, &(moment_t){ .mot = E->nom });
}

static void haut_metronome(int i)
{
    const bool joue = seq_joue();
    lecture_t L = { .joue = joue };
    etat_t E = { .v = { (int16_t)((seq_tempo_x10() + 5) / 10), P->swing, P->tonique % 12, (int16_t)borner(P->mode, 0, NB_MODES - 1) },
                 .actif = (int8_t)(i == 0 || i == 1 ? i : -1), .piste = -1, .plus = &L };
    if (haut_du(dessin_metronome, &E, 0, joue))
    {
        E.dits[2] = NOMS_NOTES[E.v[2]];
        E.dits[3] = dire(NOMS_MODES[E.v[3]]);
        haut_dessin(dessin_metronome, &E);
    }
}

static void haut_coucou(int i)
{
    const bool joue = seq_joue(), recue = seq_horloge_recue();
    lecture_t L = { .joue = joue, .recue = recue };
    etat_t E = { .v = { (int16_t)P->horloge, (int16_t)P->envoi_horloge, 0, (int16_t)P->envoi_horloge },
                 .actif = (int8_t)(i - 2), .piste = -1, .plus = &L };
    if (haut_du(dessin_coucou, &E, sig(recue, 1), joue))
    {
        char horloge[NOM_MAX + 8], envoi[NOM_MAX + 8];
        champ_valeur(F_HORLOGE, P->horloge, horloge, sizeof(horloge));
        champ_valeur(F_ENVOI, P->envoi_horloge, envoi, sizeof(envoi));
        E.dits[0] = horloge;
        E.dits[1] = envoi;
        E.dits[2] = "0";
        E.dits[3] = P->envoi_horloge ? "MIDI" : "OFF";
        haut_dessin(dessin_coucou, &E);
    }
}

static void haut_ricochets(int i)
{
    const bool joue = seq_joue();
    const int tempo = maxi((seq_tempo_x10() + 5) / 10, 1);
    // les pistes qui envoient à l'écho et qu'on entend : ce sont leurs notes qui lancent le galet
    int envoient = 0;
    for (int t = 0; t < NB_PISTES; t++)
        envoient |= (P->pistes[t].patch.p[P_ECHO] && sonne_encore(t) && !P->pistes[t].muet) << t;
    envoient |= (P->batterie.envoi && sonne_encore(PISTE_BATTERIE) && !P->batterie.muet) << 4;
    lecture_t L = { .joue = joue, .tempo = (uint16_t)tempo };
    etat_t E = { .v = { (int16_t)(P->echo_temps * 15000 / tempo), P->echo_retour, (int16_t)envoient, P->echo_niveau },
                 .actif = (int8_t)(i == 4 ? 0 : i == 5 ? 1 : i == 6 ? 3 : -1), .piste = -1, .plus = &L };
    if (haut_du(dessin_ricochets, &E, sig(tempo, P->echo_temps), joue))
    {
        char temps[NOM_MAX + 8], retour[NOM_MAX + 8], niveau[NOM_MAX + 8];
        champ_valeur(F_ECHO_T, P->echo_temps, temps, sizeof(temps));
        champ_valeur(F_ECHO_R, P->echo_retour, retour, sizeof(retour));
        champ_valeur(F_ECHO_N, P->echo_niveau, niveau, sizeof(niveau));
        E.dits[0] = temps;
        E.dits[1] = retour;
        E.dits[3] = niveau;
        haut_dessin(dessin_ricochets, &E);
    }
}

static void haut_casque(void)
{
    const int jack = champ_lire(F_JACK);
    const int image = seq_joue() ? moment_image(CASQUE, (int32_t)MUSIQUE.horloge) + 1 : 0;
    etat_t E = { .v = { (int16_t)jack }, .actif = -1, .piste = -1 };
    if (haut_du(dessin_casque, &E, sig(image, 2), false))
    {
        char t[NOM_MAX + 8];
        champ_valeur(F_JACK, jack, t, sizeof(t));
        E.nom = t;
        haut_dessin(dessin_casque, &E);
    }
}

// La charge : elle ne bouge pas avec la musique, elle ne se refait que quand le nombre change
static void haut_noeud(void)
{
    const etat_t E = { .v = { (int16_t)mini(charge_totale(), 100) }, .actif = -1, .piste = -1 };
    if (haut_du(dessin_noeud, &E, 0, false))
        haut_dessin(dessin_noeud, &E);
}

static void haut_lecture(void)
{
    static const int16_t CHAMPS[11] = { F_TEMPO, F_SWING, F_HORLOGE, F_ENVOI, F_ECHO_T, F_ECHO_R, F_ECHO_N, F_VOLUME, F_JACK, F_SOLO, F_PROC };
    int i = -1;
    for (int k = 0; k < 11; k++)
        if (U.focus_haut == cle(W_CHAMP, CHAMPS[k]))
            i = k;
    if (i == 2 || i == 3)
        haut_coucou(i);
    else if (i >= 4 && i <= 7)
        haut_ricochets(i);
    else if (i == 8)
        haut_casque();
    else if (i >= 9)
        haut_noeud();
    else
        haut_metronome(i);
    bande_lecture();
}

static void haut_pistes(void)
{
    const bool joue = seq_joue();
    int muets = 0;
    for (int t = 0; t <= NB_PISTES; t++)
        muets |= (*muet_de(t) || !sonne_encore(t)) << t;
    lecture_t L = { .joue = joue, .muets = (uint8_t)muets };
    const etat_t E = { .actif = -1, .piste = -1, .plus = &L };
    if (haut_du(dessin_chef, &E, sig(muets, 4), joue))
        haut_dessin(dessin_chef, &E);
    bande_lecture();
}
