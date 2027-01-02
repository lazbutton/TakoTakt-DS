// TakoTakt avec la pieuvre. Live, ce qui se joue : les scènes, le tempo tapé, les gestes. Ce qu'on en montre : page_jouer.h, page_tenir.h.

// ---------------------------------------------------------------------------
// Live : le set
//
// Des scènes (ce qui joue, un cycle) qui tournent en boucle jusqu'à
// Suivante ; des pads pour couper (à la mesure ; L tenu : tout de suite) et,
// tenus, le solo ; Revenir à la scène et Garder dans la scène ; des gestes à
// tenir pour monter et lâcher sur le 1 ; une table de mixage. Le séquenceur
// fait partir les scènes au premier temps d'une mesure (seq_scene).

#define MESURE_I (PPQN * 4)     // impulsions d'une mesure
#define SOLO_IMAGES 24          // un pad tenu 0,4 s : le solo
#define R_TENU_IMAGES 20        // R tenu 1/3 s : au relâcher, revenir à l'autre mode
#define PAD_L 59
#define PAD_H 43

static int scene_jouee(void)
{
    int s = seq_scene_jouee();
    return s >= 0 && s < P->nb_scenes ? s : 0;
}

// La scène de référence : celle qu'on entend, ou à l'arrêt celle qu'on a
// choisie.
static int scene_courante(void)
{
    return seq_joue() ? scene_jouee() : borner(U.scene, 0, P->nb_scenes - 1);
}

// Ce qui jouera à la mesure suivante : les coupures du projet, et celles
// qui l'attendent.
static uint8_t jouent_apres(void)
{
    return (uint8_t)(projet_jouent(P) ^ (seq_coupures_en_attente() & JOUENT_TOUT));
}

// Les écarts à la scène : les cibles qui ne joueront pas comme elle.
static int ecarts(void)
{
    uint8_t e = (uint8_t)(jouent_apres() ^ P->scenes[scene_courante()].jouent);
    int n = 0;
    for (; e; e &= (uint8_t)(e - 1))
        n++;
    return n;
}

// D'où part une scène : la mesure suivante, les 4 mesures ou la fin du cycle
// de celle qui joue.
static int mesures_depart(void)
{
    if (P->depart == DEPART_4)
        return 4;
    if (P->depart == DEPART_CYCLE)
        return P->scenes[scene_jouee()].cycle;
    return 1;
}

// Celle que lancerait Suivante : la prochaine du set ; sur la dernière, en
// lecture, la fin du set (à l'arrêt, la première).
static int scene_suivante(void)
{
    int s = scene_courante() + 1;
    if (s < P->nb_scenes)
        return s;
    return seq_joue() ? SCENE_FIN : 0;
}

// Les temps entendus avant tant d'impulsions (au moins un), et leur texte à
// l'écran : « IN 2 BEATS », « IN 3 BARS ».
static int temps_avant(uint32_t impulsions)
{
    int t = (int)((impulsions + PPQN - 1) / PPQN);
    return t < 1 ? 1 : t;
}

static void texte_dans(char *b, int n, uint32_t impulsions)
{
    const int t = temps_avant(impulsions), m = t > 4 ? (t + 3) / 4 : t;
    snprintf(b, (size_t)n, "%s %d %s", dire("dans"), m, dire(t > 4 ? "mesures" : t > 1 ? "temps" : "un temps"));
}

// Lancer une scène (ou la fin du set) : à l'arrêt, tout de suite ; en
// lecture, à son départ. Redemandée en attente, elle s'annule.
static void lancer(int scene)
{
    if (!seq_joue())
    {
        if (scene == SCENE_FIN)
            return;
        U.scene = scene;
        seq_scene(scene, 1);
        return;
    }
    U.fin_du_set = scene == SCENE_FIN && seq_scene_en_attente() != SCENE_FIN;
    seq_scene(scene, mesures_depart());
}

// Suivante (→) : la scène d'après. Ce qui attend (sauf la scène rejouée),
// touché encore, s'annule.
static void suivante(void)
{
    int a = seq_scene_en_attente();
    if (seq_joue() && a != SCENE_AUCUNE && a != scene_courante())
    {
        seq_scene_annuler();
        U.fin_du_set = false;
        message(MSG_ATTENTE, "Suivante annulée");
        return;
    }
    lancer(scene_suivante());
}

// Rejouer (←) : la scène repart au début de son cycle, telle qu'elle est
// gardée ; à l'arrêt, elle se remet en place.
static void rejouer(void)
{
    lancer(scene_courante());
}

// Aller vers ce que joue une scène : à la mesure suivante (en lecture), ou
// tout de suite.
static void aller_vers(uint8_t voulu, bool a_la_mesure)
{
    a_la_mesure = a_la_mesure && seq_joue();
    for (int c = 0; c < NB_COUPURES; c++)
    {
        bool veut = voulu >> c & 1, attend = seq_coupures_en_attente() >> c & 1, joue = !est_coupe(c);
        if (a_la_mesure)
        {
            if ((joue != attend) != veut)
                seq_couper(c, true);
        }
        else
        {
            if (attend)
                seq_couper(c, true);
            if (joue != veut)
                seq_couper(c, false);
        }
    }
}

// Revenir à la scène : ses écarts se défont à la mesure (L tenu : tout de suite).
static void revenir(void)
{
    const scene_t *sc = &P->scenes[scene_courante()];
    if (!ecarts())
    {
        message(MSG_OK, "« %s » joue telle quelle", sc->nom);
        return;
    }
    bool a_la_mesure = !U.l_tenu && seq_joue();
    aller_vers(sc->jouent, a_la_mesure);
    passer(YOYO, dire("Scène"), NULL, -1);
    if (a_la_mesure)
        message(MSG_ATTENTE, "Retour à « %s » à la mesure", sc->nom);
    else
    {
        message(MSG_OK, "Retour à « %s »", sc->nom);
    }
}

// Garder dans une scène ce qui jouera à la mesure suivante.
static void garder(int scene)
{
    P->scenes[scene].jouent = jouent_apres();
    message(MSG_OK, "Gardé dans « %s »", P->scenes[scene].nom);
    passer(BOCAL, scene_dite(scene), dire("Gardé"), 0);
}

// Toucher une scène : la choisir (à l'arrêt, elle se met en place) ; la
// retoucher en lecture, la lancer ; au-delà du set, en ajouter une, qui
// garde ce qui joue.
static void toucher_scene(int k)
{
    if (k >= P->nb_scenes)
    {
        if (P->nb_scenes >= NB_SCENES)
            return;
        const int avec = projet_progression(P, scene_courante()), n = P->nb_scenes++;
        scene_nouvelle(&P->scenes[n], n + 1, jouent_apres());
        P->scenes[n].progression = (uint8_t)avec;       // les accords aussi sont ceux qui jouent
        U.scene = n;
        if (!seq_joue())
            seq_scene(n, 1);
        message(MSG_OK, "« %s » : ce qui joue", P->scenes[n].nom);
        return;
    }
    if (k != U.scene || !seq_joue())
    {
        U.scene = k;
        if (!seq_joue())
            seq_scene(k, 1);
        return;
    }
    lancer(k);
}

static void supprimer_scene(void)
{
    if (P->nb_scenes <= 1)
    {
        message(MSG_ATTENTE, "Le set garde au moins une scène");
        return;
    }
    if (seq_joue())
    {
        message(MSG_ATTENTE, "Arrête la lecture pour supprimer une scène");
        return;
    }
    if (!confirmer(B_SUPPR_SCENE, "Supprimer cette scène ? Appuie encore"))
        return;
    int k = borner(U.scene, 0, P->nb_scenes - 1);
    memmove(&P->scenes[k], &P->scenes[k + 1], (size_t)(P->nb_scenes - k - 1) * sizeof(scene_t));
    P->nb_scenes--;
    memset(&P->scenes[P->nb_scenes], 0, sizeof(scene_t));
    U.scene = borner(k, 0, P->nb_scenes - 1);
    seq_scene(U.scene, 1);
    changer_page(PAGE_SCENES);
    message(MSG_OK, "Scène supprimée");
}

// Les accords d'une scène (coeur/projet.h, « Les progressions »). On lui donne une lettre : celle d'une progression déjà écrite,
// ou la première qui ne l'est pas, tant qu'elle partage la sienne ; elle y trouve alors une copie de ses accords.
static bool lettre_offerte(int s, int g)
{
    if (*projet_nb_accords(P, g))
        return true;
    for (int h = 0; h < g; h++)
        if (!*projet_nb_accords(P, h))
            return false;
    return projet_scenes_de(P, projet_progression(P, s)) > 1;
}

// Où elle a commencé, si c'est elle qu'on entend : ses accords neufs partent de là (projet_detacher_a).
static uint32_t depart_de(int s)
{
    return s == scene_jouee() ? seq_scene_depart() : 0;
}

static void donner_lettre(int v)
{
    const int s = borner(U.scene, 0, P->nb_scenes - 1), ici = projet_progression(P, s), sens = v > ici ? 1 : -1;
    // Celle qu'on demande ; sinon la plus proche de ce côté-là, plus loin d'abord.
    int g = v;
    while (g >= 0 && g < NB_PROGRESSIONS && !lettre_offerte(s, g))
        g += sens;
    for (; g < 0 || g >= NB_PROGRESSIONS || !lettre_offerte(s, g); v -= sens)
        g = v;
    v = g;
    if (v == ici)
        return;
    projet_donner_progression(P, s, v, depart_de(s));
    message(MSG_OK, "« %s » joue les accords %c", P->scenes[s].nom, 'A' + v);
}

static void lettre_suivante(void)
{
    const int s = borner(U.scene, 0, P->nb_scenes - 1), ici = projet_progression(P, s);
    for (int k = 1; k < NB_PROGRESSIONS; k++)
        if (lettre_offerte(s, (ici + k) % NB_PROGRESSIONS))
        {
            donner_lettre((ici + k) % NB_PROGRESSIONS);
            return;
        }
}

// Accords : la scène qu'on entend prend les siens, copiés de ceux qu'elle partageait. Tant qu'elle n'y a rien changé, la même
// touche les remet ensemble.
static void prendre_les_siens(void)
{
    const int s = scene_jouee(), g = projet_progression(P, s);
    if (projet_detacher_a(P, s, depart_de(s)))
    {
        message(MSG_OK, "« %s » a ses accords : %c", P->scenes[s].nom, 'A' + projet_progression(P, s));
        passer(COPIE, dire("Ses accords"), NULL, 0);
        return;
    }
    for (int h = 0; h < NB_PROGRESSIONS; h++)
        if (h != g && projet_scenes_de(P, h) && projet_memes_accords(P, g, h))
        {
            projet_donner_progression(P, s, h, 0);
            message(MSG_OK, "« %s » joue les accords %c", P->scenes[s].nom, 'A' + h);
            return;
        }
    message(MSG_ATTENTE, "« %s » est seule à les jouer", P->scenes[s].nom);
}

// Le cycle d'une scène : les longueurs les plus courantes d'une phrase.
static void changer_cycle(int d)
{
    static const uint8_t CYCLES[] = { 1, 2, 4, 8, 12, 16, 24, 32, 48, 64 };
    const int n = (int)sizeof(CYCLES);
    scene_t *sc = &P->scenes[borner(U.scene, 0, P->nb_scenes - 1)];
    int v = sc->cycle;
    if (d > 0)
    {
        for (int i = 0; i < n; i++)
            if (CYCLES[i] > v)
            {
                v = CYCLES[i];
                break;
            }
    }
    else
    {
        for (int i = n - 1; i >= 0; i--)
            if (CYCLES[i] < v)
            {
                v = CYCLES[i];
                break;
            }
    }
    sc->cycle = (uint8_t)v;
}

// Taper le tempo : l'écart moyen des dernières frappes (jusqu'à cinq ; une
// pause de deux secondes recommence).
static void taper_tempo(void)
{
    if (du_chef("Tempo"))
        return;
    if (P->horloge && seq_role() == ENS_SEUL)
    {
        message(MSG_ATTENTE, "Horloge externe : le tempo vient du Mac");
        return;
    }
    uint32_t t = moteur_trames_sorties();
    if (U.nb_tapes && t - U.tapes[U.nb_tapes - 1] > TRAMES_MS(2000))
        U.nb_tapes = 0;
    if (U.nb_tapes == 5)
    {
        memmove(U.tapes, U.tapes + 1, 4 * sizeof(U.tapes[0]));
        U.nb_tapes = 4;
    }
    U.tapes[U.nb_tapes++] = t;
    if (U.nb_tapes < 2)
    {
        message(MSG_ATTENTE, "Tape encore, en mesure");
        return;
    }
    uint64_t d = (uint64_t)(t - U.tapes[0]) * TOPS_PAR_TRAME;
    int bpm = (int)(((uint64_t)HORLOGE_BUS * 60 * 2 * (uint64_t)(U.nb_tapes - 1) / d + 1) / 2);
    champ_ecrire(F_TEMPO, bpm);
    message(MSG_OK, "Tempo : %d BPM", P->tempo);
    passer(TAPE, NULL, NULL, P->tempo);
}

// Les gestes

// Break : le kick et la basse se coupent tout de suite ; lâché, ils
// reviennent au premier temps de la mesure suivante. Ce qu'une coupure
// attendait s'annule ; ce qui était déjà coupé le reste.
static const uint8_t BREAK_CIBLES[2] = { PISTE_BASSE, COUPURE_FUT + FUT_KICK };

static void geste_break(bool tenu)
{
    uint32_t attente = seq_coupures_en_attente();
    if (tenu)
        U.break_coupes = 0;
    for (int k = 0; k < 2; k++)
    {
        int c = BREAK_CIBLES[k];
        uint8_t b = (uint8_t)(1u << c);
        if (tenu)
        {
            bool attendait = attente & b;
            if (attendait)
                seq_couper(c, true);
            if (!est_coupe(c))
            {
                seq_couper(c, false);
                U.break_coupes |= b;
            }
            else if (attendait)
            {
                U.break_coupes |= b;
            }
        }
        else if ((U.break_coupes & b) && est_coupe(c) && !(attente & b))
        {
            seq_couper(c, true);
        }
    }
}

static void geste(int g, bool tenu)
{
    if (g == GESTE_BREAK)
        geste_break(tenu);
    else if (g == GESTE_ROULEMENT)
        seq_roulement(tenu);
    else if (g >= NB_GESTES)
        nuage_geste(g, tenu);   // le gel, le bégaiement (lot_nuage.h)
    // L'écho : appliquer_gestes.
}

// Le filtre en XY et l'écho, sur les pistes visées : le synthé les reçoit
// par-dessus leur son, le projet ne change pas. Lâché, le filtre revient au
// centre en quelques images.
static void appliquer_gestes(void)
{
    if (!U.xy_tenu)
    {
        U.xy_x = U.xy_x * 2 / 3;
        U.xy_y = U.xy_y * 2 / 3;
    }
    bool actif = U.xy_x || U.xy_y || U.geste[GESTE_ECHO];
    if (!actif && !U.gestes_appliques)
        return;
    int dc = U.xy_x * 2 / 3, dr = -U.xy_y * 4 / 3;
    for (int t = 0; t < NB_PISTES; t++)
    {
        // Un seul instrument : c'est le son de la première piste.
        bool vise = P->solo ? t == 0 && (U.cibles & 15) : (U.cibles >> t & 1);
        const uint8_t *p = P->pistes[t].patch.p, *s = synthe_lire_patch(t)->p;
        int c = borner(p[P_COUPURE] + (vise ? dc : 0), 0, PARAMS[P_COUPURE].max);
        int r = borner(p[P_RESO] + (vise ? dr : 0), 0, PARAMS[P_RESO].max);
        int e = vise && U.geste[GESTE_ECHO] ? PARAMS[P_ECHO].max : p[P_ECHO];
        if (s[P_COUPURE] != c)
            synthe_param(t, P_COUPURE, c);
        if (s[P_RESO] != r)
            synthe_param(t, P_RESO, r);
        if (s[P_ECHO] != e)
            synthe_param(t, P_ECHO, e);
    }
    U.gestes_appliques = actif;
}

// Le pavé du filtre touché en (px, py) : le décalage depuis son centre, de
// ±69 et ±51 quelle que soit sa taille (sa place : nuage_place_xy).
static void toucher_xy(int px, int py)
{
    const place_t c = nuage_place_xy(0);
    U.xy_x = borner((px - (c.x + c.l / 2)) * 69 / (c.l / 2 - 7), -69, 69);
    U.xy_y = borner((py - (c.y + c.h / 2)) * 51 / (c.h / 2 - 7), -51, 51);
}
