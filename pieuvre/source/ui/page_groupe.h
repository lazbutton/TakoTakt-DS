// TakoTakt avec la pieuvre. Réglages › Ensemble. Fiche P12.

// Réglages › Ensemble : plusieurs DS sans box. Une mène (le chef : son
// tempo, ses départs, ses accords), les autres la rejoignent. En haut l'état,
// puis les boutons, puis les chefs trouvés, les membres du chef, ou le chef
// d'un membre.

// « 1,2 ms » d'une durée en µs.
static void texte_ms(uint32_t us, char *b, int n)
{
    uint32_t d = (us + 50) / 100;
    snprintf(b, (size_t)n, "%lu,%lu ms", (unsigned long)(d / 10), (unsigned long)(d % 10));
}

static couleur_t couleur_ensemble(int e)
{
    switch (e)
    {
        case ENS_E_CHEF:
        case ENS_E_MEMBRE: return C_OK;
        case ENS_E_PREPARATION:
        case ENS_E_RECHERCHE:
        case ENS_E_CONNEXION: return C_ATTENTE;
        case ENS_E_PERDU:
        case ENS_E_IMPOSSIBLE: return C_ALERTE;
        default: return C_ETEINT;
    }
}

// En bas : l'état du groupe, ce qu'on peut faire, puis qui en est. Un écart ou un trajet ne se relèvent que cinq fois par seconde.
#define GROUPE_LIGNES 3
static struct { int16_t ecart, trajet; } MS[GROUPE_LIGNES];      // ceux de chaque ligne, en dixièmes de ms
#define TRAJET_LONG 200         // au-delà de vingt ms, la radio va mal : il se dit

static void relever_ms(int rang, uint32_t ecart_us, uint32_t aller_retour)
{
    if (!releve_frais())
        return;
    MS[rang].ecart = (int16_t)mini((int)((ecart_us + 50) / 100), 9999);
    MS[rang].trajet = (int16_t)mini((int)((ens_us(aller_retour) + 50) / 100), 9999);
}

// Une ligne de la liste : un nom, et ce qu'il en est, à droite ; `n` dixièmes de ms après lui (-1 : rien).
static void ligne_groupe(int rang, const char *nom, const char *droite, int n, bool alerte)
{
    const int y = 98 + rang * 20;
    if (!zone(cle(W_DECOR, 202 + rang), sig_texte(sig_texte(sig(sig(n, alerte), rang), nom), droite)))
        return;
    const vue_t V = place_neuve(BAS, 24, y - 1, 228, 19), A = vue_teinte(&V, alerte ? AMBRE : ENCRE);
    char t[48];
    snprintf(t, sizeof(t), "%s", nom);
    const int taille = tenir(t, sizeof(t), 110);
    mot(&V, taille, PX(32), PX(y + (taille == MOT_7)), t, CLAIR, GAUCHE);
    snprintf(t, sizeof(t), n < 0 ? "%s" : "%s · %d.%d MS", dire(droite), n / 10, n % 10);
    lib(&A, PX(248), PX(y + 2), t, alerte ? BLANC : GRIS_MOT, DROITE);
}

// Un membre, vu par celui qui mène : le projet qu'on lui envoie, où il en est ; sinon s'il est à l'heure, et de combien.
static void ligne_membre(int rang, int aid)
{
    const ens_membre_t *m = &ensemble()->membres[aid];
    static const char *const ENVOIS[] = { [ENVOI_EN_COURS] = "Reçoit", [ENVOI_RECU] = "Reçu", [ENVOI_ILLISIBLE] = "Illisible", [ENVOI_PERDU] = "Pas reçu" };
    const int envoi = ensemble_envoi()->membres[aid].etat;
    relever_ms(rang, (uint32_t)abs(m->ecart_us), m->aller_retour);
    const char *quoi = ENVOIS[envoi];
    bool alerte = envoi == ENVOI_ILLISIBLE || envoi == ENVOI_PERDU;
    int n = -1;
    if (!quoi && !(m->etat & ENS_CALE))
    {
        quoi = m->repond ? "Se cale" : "Connexion…";
        alerte = true;
    }
    else if (!quoi)
    {
        alerte = MS[rang].trajet >= TRAJET_LONG;
        quoi = alerte ? "Trajet" : m->miroir ? "Miroir" : "À l'heure";
        n = alerte || m->miroir ? MS[rang].trajet : MS[rang].ecart;
    }
    ligne_groupe(rang, m->nom, quoi, n, alerte);
}

// Chez un membre, sous le chef : comment on le suit, et le trajet d'un message, l'aller et le retour.
static void ligne_suit(int rang, bool miroir)
{
    const ens_t *en = ensemble();
    const int32_t ec = seq_ecart_chef();
    relever_ms(rang, (uint32_t)(((int64_t)abs(ec) * 1000000 * TOPS_PAR_TRAME) / ((int64_t)HORLOGE_BUS * 65536)), en->aller_retour);
    const int cas = !en->cale ? 0 : miroir && !en->mir.pret ? 1 : miroir && en->mir.tard ? 2 : 3, trajet = MS[rang].trajet, n = cas == 3 && !miroir && seq_joue() ? MS[rang].ecart : -1;
    if (!zone(cle(W_DECOR, 202 + rang), sig(sig(sig(cas, n), rang), trajet)))
        return;
    static const char *const DIT[4] = { "Se cale", "Reçoit le morceau", "En retard", "À l'heure" };
    const int y = 98 + rang * 20;
    const vue_t V = place_neuve(BAS, 24, y - 1, 228, 19), A = vue_teinte(&V, AMBRE);
    char t[32];
    snprintf(t, sizeof(t), n < 0 ? "%s" : "%s · %d.%d MS", dire(DIT[cas]), n / 10, n % 10);
    lib(cas < 3 ? &A : &V, PX(32), PX(y + 2), t, cas < 3 ? BLANC : GRIS_MOT, GAUCHE);
    if (trajet)
    {
        snprintf(t, sizeof(t), "%s · %d.%d MS", dire("Trajet"), trajet / 10, trajet % 10);
        lib(trajet >= TRAJET_LONG ? &A : &V, PX(248), PX(y + 2), t, trajet >= TRAJET_LONG ? BLANC : GRIS_MOT, DROITE);
    }
}

// Un projet reçu : l'ouvrir, le garder sur la carte, l'ignorer ; `seule` : sous son nom, tout en bas.
static void boutons_recu(bool seule)
{
    static const mot_touche_t B[2][3] =
    {
        {
            { B_RECU_OUVRIR, 24, 62, 66, 30, MOT_10, 32, 73, GAUCHE, "Ouvrir", BLANC, M_NU }, { B_RECU_GARDER, 92, 62, 46, 30, MOT_7, 104, 75, GAUCHE, "Garder", CLAIR, M_NU },
            { B_RECU_IGNORER, 140, 62, 56, 30, MOT_7, 150, 75, GAUCHE, "Ignorer", CLAIR, M_NU },
        },
        {
            // (Garder sous l'interrupteur de la box : c'est par lui que la croix y monte)
            { B_RECU_OUVRIR, 24, 136, 54, 24, MOT_10, 32, 143, GAUCHE, "Ouvrir", BLANC, M_NU }, { B_RECU_GARDER, 80, 136, 48, 24, MOT_7, 104, 145, MILIEU, "Garder", CLAIR, M_NU },
            { B_RECU_IGNORER, 140, 136, 56, 24, MOT_7, 150, 145, GAUCHE, "Ignorer", CLAIR, M_NU },
        },
    };
    for (int i = 0; i < 3; i++)
        mot_touche(&B[seule][i], false);
}

// Seule : mener, rejoindre, ou se faire le miroir d'une autre ; de DS à DS, ou par la box (le Wi-Fi), à l'adresse de celle qui mène.
static void groupe_seul(bool recu)
{
    MOT_TOUCHE(B_MENER, 24, 62, 60, 30, MOT_10, 32, 73, GAUCHE, "Mener", CLAIR, M_NU);
    MOT_TOUCHE(B_REJOINDRE, 88, 62, 80, 30, MOT_10, 128, 73, MILIEU, "Rejoindre", CLAIR, M_NU);
    MOT_TOUCHE(B_MIROIR, 172, 62, 80, 30, MOT_10, 212, 73, MILIEU, "Miroir", CLAIR, M_NU);
    bascule(B_PAR_BOX, 26, 96, 124, 24, "Par la box", C->ens_box);
    // Par la box, l'adresse de cette DS : celle que les autres ont à donner
    if (zone(cle(W_DECOR, 206), sig(C->ens_box, reseau_ip())) && C->ens_box)
    {
        const vue_t V = place_neuve(BAS, 152, 96, 100, 24), A = vue_teinte(&V, AMBRE);
        char t[20];
        texte_ip(reseau_ip(), t, sizeof(t));
        lib(&V, PX(248), PX(98), dire("CETTE DS"), FAIBLE, DROITE);
        lib(reseau_ip() ? &V : &A, PX(248), PX(110), reseau_ip() ? t : dire("Pas de Wi-Fi"), CLAIR, DROITE);
    }
    if (recu)
    {
        const envoi_t *v = ensemble_envoi();
        if (zone(cle(W_DECOR, 208), sig_texte(sig_texte(1, v->recu.nom), v->de)))
        {
            const vue_t V = place_neuve(BAS, 24, 121, 228, 14);
            char t[NOM_MAX + 16];
            snprintf(t, sizeof(t), "%s", v->recu.nom);
            const int taille = tenir(t, sizeof(t), 120);
            mot(&V, taille, PX(32), PX(123), t, CLAIR, GAUCHE);
            snprintf(t, sizeof(t), "%s %s", dire("de"), v->de);
            lib(&V, PX(248), PX(125), t, GRIS_MOT, DROITE);
        }
        boutons_recu(true);
    }
    else if (C->ens_box)
    {
        if (zone(cle(W_DECOR, 207), 1))
        {
            const vue_t V = place_neuve(BAS, 4, 126, 56, 32), P_ = vue_interface(BAS);
            lib(&V, PX(12), PX(134), dire("ADRESSE DU CHEF"), FAIBLE, GAUCHE);
            for (int i = 0; i < 3; i++)
                point_gris(&P_, PX(107 + i * 48), PX(144), GRIS_MOT, PART(0.8));
        }
        for (int i = 0; i < 4; i++)
            case_reglage(F_CHEF0 + i, 60 + i * 48, 126, 46, 30, R_SANS_NOM, C_ACCENT);
    }
}

// On cherche qui mène : ceux qu'on entend, à toucher ; on peut aussi mener soi-même, ou chercher de nouveau.
static void groupe_cherche(void)
{
    if (zone(cle(W_DECOR, 201), U.nb_chefs))
    {
        const vue_t V = place_neuve(BAS, 24, 62, 87, 29);
        char t[24];
        snprintf(t, sizeof(t), "%d %s", U.nb_chefs, dire(U.nb_chefs > 1 ? "chefs" : "chef"));
        lib(&V, PX(32), PX(73), U.nb_chefs ? t : dire("Aucun chef"), GRIS_MOT, GAUCHE);
        dessous_attend(&V, PX(32), PX(110), PX(86));
    }
    MOT_TOUCHE(B_REJOINDRE, 112, 62, 48, 29, MOT_7, 136, 73, MILIEU, "Chercher", CLAIR, M_NU);
    MOT_TOUCHE(B_MENER, 166, 62, 38, 29, MOT_7, 185, 73, MILIEU, "Mener", CLAIR, M_NU);
    for (int i = 0; i < U.nb_chefs && i < GROUPE_LIGNES; i++)
    {
        const chef_trouve_t *c = &U.chefs[i];
        const int y = 92 + i * 24, h = i < 2 ? 24 : 22;      // la troisième s'arrête aux onglets
        ajouter(W_CHEF, i, 24, y, 228, h);
        const bool f = focus(W_CHEF, i), faible = c->ouvert && c->force <= 20;
        if (!zone(cle(W_CHEF, i), sig_texte(sig(sig(sig(i, f), c->ouvert), faible), c->nom)))
            continue;
        const vue_t V = place_neuve(BAS, 24, y, 228, h), A = vue_teinte(&V, faible ? AMBRE : ENCRE);
        if (f)
            croix_cadre(&V, 24, y, 228, h);
        mot(&V, MOT_10, PX(32), PX(y + 6), c->nom, c->ouvert ? BLANC : GRIS_MOT, GAUCHE);
        lib(&A, PX(242), PX(y + 8), dire(!c->ouvert ? "Complet" : faible ? "Loin" : "Rejoindre"), c->ouvert ? GRIS_MOT : FAIBLE, DROITE);
    }
}

static void reglages_ensemble(void)
{
    const int e = ensemble_etat();
    const ens_t *en = ensemble();
    const envoi_t *v = ensemble_envoi();
    const bool box = ensemble_par_box(), miroir = ens_est_miroir(en), chef = e == ENS_E_CHEF, seule = e == ENS_E_AUCUN || e == ENS_E_IMPOSSIBLE, membre = e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION;
    const bool muet = e == ENS_E_PERDU || (e == ENS_E_MEMBRE && ens_chef_muet(en, horloge_tops64())), alerte = muet || e == ENS_E_IMPOSSIBLE;
    const bool attend = e == ENS_E_PREPARATION || e == ENS_E_RECHERCHE || e == ENS_E_CONNEXION, recu = !miroir && v->pret;
    const int nb = chef ? ens_nb_membres(en) : 0;
    if (e == ENS_E_RECHERCHE)
        U.nb_chefs = ensemble_liste(U.chefs, 4);

    // L'état
    if (zone(cle(W_DECOR, 200), sig_texte(sig_texte(sig(sig(sig(e, nb), miroir), muet), membre ? en->chef : ""), ensemble_texte())))
    {
        const vue_t V = place_neuve(BAS, 4, 27, 190, 33);
        char t[64];
        if (chef)
            snprintf(t, sizeof(t), nb ? "%s · %d %s" : "%s", dire("Mène"), nb + 1, dire("joueurs"));
        else if (membre)
            snprintf(t, sizeof(t), "%s %s", dire(e == ENS_E_PERDU ? "Cherche" : e == ENS_E_CONNEXION ? "Connexion…" : miroir ? "Miroir de" : "Suit"), en->chef);
        else
            snprintf(t, sizeof(t), "%s", dire(ensemble_texte()));
        entete_reseau(&V, e == ENS_E_AUCUN ? GRIS_MOT : BLANC, dire("Ensemble"), serrer(t, sizeof(t), 158), e == ENS_E_AUCUN ? FAIBLE : CLAIR, attend || alerte ? AMBRE : ENCRE);
    }

    if (seule)
    {
        groupe_seul(recu);
        return;
    }
    // Partir : sur la ligne de ce qu'on peut faire, ou à droite de l'état
    static const mot_touche_t PARTIR[3] =
    {
        { B_QUITTER, 204, 62, 48, 30, MOT_7, 248, 75, DROITE, "Quitter", CLAIR, M_NU },
        { B_QUITTER, 204, 62, 48, 29, MOT_7, 248, 73, DROITE, "Quitter", CLAIR, M_NU },
        { B_QUITTER, 196, 28, 56, 32, MOT_7, 248, 45, DROITE, "Quitter", CLAIR, M_NU },
    };
    if (chef || e == ENS_E_RECHERCHE || (membre && recu))
        mot_touche(&PARTIR[e == ENS_E_RECHERCHE], false);
    else
        mot_touche(&PARTIR[2], false);
    if (e == ENS_E_RECHERCHE)
    {
        groupe_cherche();
        return;
    }
    if (chef)
    {
        static const mot_touche_t ENVOYER = { B_ENVOYER, 24, 62, 96, 30, MOT_10, 32, 73, GAUCHE, "Envoyer le projet", BLANC, M_NU };
        mot_touche(&ENVOYER, v->actif);
        if (box)
        {
            // Par la box, un miroir (un téléphone) peut jouer le son à sa place : éteint, cette DS se tait tant qu'un miroir la suit.
            bascule(B_SON_ICI, 122, 63, 80, 28, "Son ici|court", !C->muet_miroir);
            // Son adresse : les membres en ont besoin.
            if (zone(cle(W_DECOR, 206), reseau_ip()))
            {
                const vue_t V = place_neuve(BAS, 176, 43, 76, 12), A = vue_teinte(&V, AMBRE);
                char t[20];
                texte_ip(reseau_ip(), t, sizeof(t));
                lib(reseau_ip() ? &V : &A, PX(248), PX(45), reseau_ip() ? t : dire("Pas de Wi-Fi"), CLAIR, DROITE);
            }
        }
        if (!nb && zone(cle(W_DECOR, 205), 1))
        {
            const vue_t V = place_neuve(BAS, 24, 100, 228, 16);
            lib(&V, PX(32), PX(104), dire("Personne encore"), FAIBLE, GAUCHE);
        }
        for (int aid = 1, i = 0; aid <= ENS_MEMBRES_MAX && i < GROUPE_LIGNES; aid++)
            if (en->membres[aid].present)
                ligne_membre(i++, aid);
        return;
    }
    if (!membre)
        return;                 // la radio change de mode
    if (recu)
        boutons_recu(false);
    else if (e != ENS_E_CONNEXION && zone(cle(W_DECOR, 205), miroir))
    {
        const vue_t V = place_neuve(BAS, 24, 70, 228, 16);
        lib(&V, PX(32), PX(75), dire(miroir ? "SELECT tenu : quitter" : "Tes pas et tes sons restent les tiens"), FAIBLE, GAUCHE);
    }
    if (e == ENS_E_CONNEXION)
        return;
    int rang = 0, recus, morceaux;
    ligne_groupe(rang++, en->chef, e == ENS_E_PERDU ? "Perdu" : muet ? "Muet|réseau" : "Mène|chef", -1, muet);
    if (recu)
        ligne_groupe(rang++, v->recu.nom, "Reçu", -1, false);
    if (!recu && !miroir && envoi_arrive(v, horloge_tops64(), &recus, &morceaux))
    {   // il arrive : combien de morceaux, sur combien
        if (zone(cle(W_DECOR, 230), sig(sig(recus, morceaux), 1)))
        {
            const vue_t V = place_neuve(BAS, 4, 143, 248, 16), A = vue_teinte(&V, AMBRE);
            char t[NOM_MAX + 24];
            point_gris(&A, PX(13.5), PX(150.5), BLANC, PART(1.6));
            snprintf(t, sizeof(t), "%s %s", dire("Un projet de"), v->r_de);
            lib(&A, PX(32), PX(147), t, BLANC, GAUCHE);
            snprintf(t, sizeof(t), "%d/%d", recus, morceaux);
            lib(&V, PX(248), PX(147), t, GRIS_MOT, DROITE);
        }
    }
    else if (!muet)
        ligne_suit(rang, miroir);
}

// --- L'écran du haut --------------------------------------------------------------------------------------------------------------

// La cane et ses canetons : qui mène, qui suit, qui l'on cherche encore.
static void dessin_groupe(void)
{
    if (haut_attend())
        return;
    const int e = ensemble_etat();
    const ens_t *en = ensemble();
    const bool chef = e == ENS_E_CHEF, muet = e == ENS_E_MEMBRE && ens_chef_muet(en, horloge_tops64()), cherche = e == ENS_E_PREPARATION || e == ENS_E_RECHERCHE || e == ENS_E_CONNEXION || e == ENS_E_PERDU || muet;
    const bool entendu = e == ENS_E_MEMBRE || e == ENS_E_PERDU;
    file_t Q = { .temps = temps_reseau(cherche), .cherche = cherche, .autres = (uint8_t)(chef ? ens_nb_membres(en) : entendu ? maxi(en->nb_chef - 1, 1) : 0) };
    Q.role = chef ? MENE : e == ENS_E_AUCUN || e == ENS_E_IMPOSSIBLE || e == ENS_E_PREPARATION ? SEUL : ens_est_miroir(en) ? REFLET : SUIT;
    static const char *const ROLES[4] = { "Seule", "CHEF|état", "SUIT|état", "MIROIR|état" };
    const bool box = ensemble_par_box();
    const etat_t E = { .actif = -1, .piste = -1, .cachette = cherche && e != ENS_E_RECHERCHE ? 0 : (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_canetons, &E, sig(sig(sig(sig(sig(e, muet), Q.role), Q.autres), box), ensemble_texte()[0]), cherche || seq_joue()))
    {
        char t[40];
        const char *dit_ = e == ENS_E_AUCUN ? NULL : muet ? "Muet|réseau" : e != ENS_E_CHEF && e != ENS_E_MEMBRE ? ensemble_texte() : chef && !Q.autres ? "Attend" : "";
        if (dit_)
        {
            if (dit_[0])
                snprintf(t, sizeof(t), "%s%s", dire(dit_), box ? dire(" · par la box") : "");
            else
                snprintf(t, sizeof(t), "%d %s%s", Q.autres + 1, dire("joueurs"), box ? dire(" · par la box") : "");
            Q.dit = t;
        }
        Q.titre = dire(ROLES[Q.role]);
        haut_dessin(dessin_canetons, &E);
    }
}

static void haut_groupe(void)
{
    dessin_groupe();
    bande_morceau();
}
