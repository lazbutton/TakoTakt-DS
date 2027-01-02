// TakoTakt avec la pieuvre. CE QUI EST SUR TOUS LES ÉCRANS DU HAUT : la ligne d'état, le dessin, la bande, le pied et ses messages.
//
// Une page dit seulement quel dessin elle montre et sa bande (`dessiner_haut`, ui.c, l'appelle entre la ligne d'état et le pied) :
//
//   etat_t E = { .v = { … }, .actif = -1, .piste = U.piste, .cachette = elle() };
//   if (haut_du(dessin_iris, &E, s, seq_joue()))
//   {
//       … E.dits[i], E.nom, E.plus : ce qui coûte à écrire (sprintf), seulement quand on redessine
//       haut_dessin(dessin_iris, &E);
//   }
//
// Le modèle, en vrai : `haut_filtre` de page_son.h.
//
// - `haut_du` dit s'il faut redessiner : l'état a changé (`v`, `actif`, `piste`, `cachette`), ou le dessin vit (le dernier argument)
//   et la cadence le permet (cadence.h ; une page qui arrive s'amortit d'abord). Son troisième argument : une signature de tout ce qu'il
//   montre d'autre (un nom, `plus`), et des vraies valeurs quand `v` les arrondit ; 0 s'il n'y a rien. `haut_dessin` vide la place (248 × 124 pixels) et lui donne la musique (MUSIQUE).
// - Ce qui coûte à relever (un motif) se relève après `if (haut_attend()) return;`.
// - `elle()` : la pieuvre se montre à l'arrêt, jamais plus d'une fois par écran.
// - Un moment (passages.h) prend la place du dessin une seconde ou deux ; la bande reste.
// - Marges : 4 pixels pour les traits, 6 pour les mots. Le dessin ne sort pas de sa place ; l'essai compte les pixels dans la marge.

#define G_HAUT 6                // les mots : de 6 à 250
#define D_HAUT 250
#define DESSIN_X 4              // le dessin : 248 × 124
#define DESSIN_Y 18
#define BANDE_Y 147             // la bande : 145 à 174
#define PIED_Y 180

// La ligne d'état, en cinq zones : la lecture n'en redessine que la position, le processeur que son nombre. À gauche, le tempo, et en
// lecture la position ; à droite l'horloge, le Wi-Fi, le MIDI et le processeur (en ambre s'il manque de marge ou que le son a décroché
// depuis peu).
static int teinte_etat(couleur_t c, int *gris)
{   // ce que disent les couleurs de page_midi.h : éteint, en cours, ouvert, en défaut
    *gris = c == C_ETEINT ? FAIBLE : BLANC;
    return c == C_ATTENTE || c == C_ALERTE ? AMBRE : ENCRE;
}

static void barre_etat(void)
{
    const bool joue = seq_joue();
    const int tempo = seq_tempo_x10(), role = seq_role(), cpu = charge_totale();
    const uint32_t t = seq_impulsion();
    const rtp_t *r = reseau_rtp();
    const bool serre = cpu > 85 || audio_decrochage_recent();
    const couleur_t cw = couleur_wifi(reseau_etat()), cm = r->etat == RTP_ARRET ? C_ETEINT : couleur_session(r);
    const bool muet_vu = role == ENS_MIROIR
                         && (ensemble_etat() == ENS_E_PERDU || ens_chef_muet(ensemble(), horloge_tops64()));
    // L'horloge suivie : la sienne, celle du Mac ; dans un ensemble, celle qu'elle donne ou celle qu'elle suit
    const bool ext = P->horloge && role == ENS_SEUL;
    const char *horloge = dire_pour(role == ENS_CHEF ? "CHEF" : role == ENS_MEMBRE ? "SUIT" : role == ENS_MIROIR ? "MIROIR" : ext ? "EXT" : "INT", "état");
    const int a_droite = 171 - largeur_mot(MOT_7, horloge) / PX(1) - 1;

    // Le tempo ; à côté, à l'arrêt, ce qu'on attend
    char b[24];
    snprintf(b, sizeof(b), "%d.%d", tempo / 10, tempo % 10);
    const char *attente = joue ? NULL : role == ENS_MEMBRE ? dire("Attend") : ext ? dire(seq_horloge_recue() ? "Horloge reçue" : "Attend") : NULL;
    const int x1 = 11 + largeur_mot(MOT_10, "888.8") / PX(1), x2 = x1 + largeur_mot(MOT_7, "BPM") / PX(1) + 5;
    if (zone(cle(W_DECOR, 100), sig(tempo, 1)))
    {
        const vue_t V = place_neuve(HAUT, 0, 0, x2, 17);
        const int l = mot(&V, MOT_10, PX(G_HAUT), PX(5), b, BLANC, GAUCHE);
        lib(&V, PX(G_HAUT + 5) + l, PX(7), "BPM", FAIBLE, GAUCHE);
    }
    if (zone(cle(W_DECOR, 96), sig(joue, x2)))
    {
        const vue_t V = place_neuve(HAUT, x2, 0, 13, 17), F = vue_gras(&V, PART(0.8));
        if (joue)
            trait(&F, (pt_t[4]){ pt(PX(x2 + 5), PX(7)), pt(PX(x2 + 10), PX(10.5)), pt(PX(x2 + 5), PX(14)), pt(PX(x2 + 5), PX(7)) }, 4, BLANC);
    }
    const uint32_t mesure = t / (PPQN * 4) + 1, temps = (t / PPQN) % 4 + 1, pas = (t / TICKS_PAS) % 4 + 1;
    if (zone(cle(W_DECOR, 98), sig(sig(sig(sig_texte(joue ? mesure << 8 | temps << 4 | pas : 0, attente ? attente : ""), seq_horloge_recue()), x2), a_droite)))
    {
        // (ce qu'on attend, à l'arrêt, commence à la place du triangle)
        const int de = joue ? x2 + 13 : x2;
        const vue_t V = place_neuve(HAUT, de, 0, a_droite - de, 17);
        if (joue)
        {
            snprintf(b, sizeof(b), "%lu.%lu.%lu", (unsigned long)mesure, (unsigned long)temps, (unsigned long)pas);
            lib(&V, PX(x2 + 15), PX(7), b, CLAIR, GAUCHE);
        }
        else if (attente)
        {
            const vue_t A = vue_teinte(&V, seq_horloge_recue() ? ENCRE : AMBRE);
            lib(&A, PX(x2 + 5), PX(7), attente, CLAIR, GAUCHE);
        }
    }
    if (zone(cle(W_DECOR, 97), sig(cpu, serre)))
    {
        const vue_t V = place_neuve(HAUT, 208, 0, LARGEUR - 208, 17), A = vue_teinte(&V, AMBRE);
        snprintf(b, sizeof(b), "CPU %d", mini(cpu, 99));       // (à 100, il toucherait le rond du MIDI)
        lib(serre ? &A : &V, PX(D_HAUT), PX(7), b, serre ? BLANC : FAIBLE, DROITE);
    }
    if (zone(cle(W_DECOR, 99), sig(sig(sig(sig(sig(cw, cm), role), ext), muet_vu), a_droite)))
    {
        const vue_t V = place_neuve(HAUT, a_droite, 0, 208 - a_droite, 17), A = vue_teinte(&V, AMBRE);
        int g;
        vue_t W = vue_teinte(&V, teinte_etat(cm, &g));
        anneau(&W, PX(202), PX(10.5), PX(3.5), g);
        W = vue_teinte(&V, teinte_etat(cw, &g));
        ondes_petites(&W, PX(186), PX(15), g);
        lib(muet_vu ? &A : &V, PX(171), PX(7), horloge, role == ENS_SEUL && !ext ? GRIS_MOT : BLANC, DROITE);
    }
}

// --- Le dessin --------------------------------------------------------------------------------------------------------------------

// La pieuvre cachée : elle se montre à l'arrêt.
static int elle(void)
{
    return seq_joue() ? 0 : 255;
}

static uint32_t sig_etat(const etat_t *E)
{
    uint32_t s = sig(sig(sig((uint32_t)E->actif, (uint32_t)E->piste), E->cachette), 7);
    for (int i = 0; i < 4; i++)
        s = sig(s, (uint32_t)E->v[i]);
    return s;
}

// L'image montrée : elle change quand l'état a changé ou que le dessin vit, et que la cadence le permet.
static struct
{
    uint32_t etat, image;
    bool demandee;                  // haut_attend a déjà demandé la zone à cette image, et il faut la redessiner
} HD;

static bool image_due(uint32_t s, bool vit)
{
#if defined(MESURE_PAGE) && MESURE_PAGE == 3
    vit = false;            // ce que coûte la page sans que rien ne vive en haut
#endif
    if ((s != HD.etat && cadence_prete()) || (vit && cadence_reposee()))
    {
        HD.etat = s;
        HD.image++;
    }
    const bool deja = HD.demandee;
    HD.demandee = false;
    return deja || zone(cle(W_DECOR, 101), sig(HD.image, 1));
}

// En lecture, tant que ce n'est pas l'heure de l'image suivante : rien à faire, pas même relever ce que le dessin montre (seize pas et leurs
// notes, soixante fois par seconde, coûteraient un centième du processeur). À appeler d'abord ; vrai : la page rend la main.
static bool haut_attend(void)
{
    // (sous le doigt ou sous A, l'état a pu changer : on n'attend que la cadence)
    if (!seq_joue() || (U.touche >= 0 || U.a_tenu ? cadence_prete() : cadence_reposee()))
        return false;
    // (l'écran vient d'être oublié : la même image, tout de suite. Une zone ne se demande qu'une fois par passage : deux, et tout l'écran se
    // referait sans fin)
    HD.demandee = zone(cle(W_DECOR, 101), sig(HD.image, 1));
    return !HD.demandee;
}

static bool haut_du(dessin_t *dessin, const etat_t *E, uint32_t s, bool vit)
{
    // Une note qu'on écoute à l'arrêt le fait vivre aussi, le temps qu'elle s'éteigne (l'iris en respire pendant seize pas)
    vit |= E->piste >= 0 && E->piste < NB_PISTES && MUSIQUE.note[E->piste].age < PAS(16);
    // (`vit` en est : quand la lecture s'arrête, le dessin prend son image de repos, même si rien d'autre n'a changé)
    return image_due(sig(sig(sig(sig_etat(E), s), (uint32_t)(uintptr_t)dessin), vit), vit);
}

static void haut_dessin(dessin_t *dessin, const etat_t *E)
{
    cadence_debut();
    vider(&(vue_t){ .x1 = LARGEUR, .y1 = HAUTEUR, .ecran = HAUT }, 0, 17, LARGEUR, 128);
    const vue_t V = vue_dessin(HAUT, DESSIN_X, DESSIN_Y);
    dessin(&V, E, &MUSIQUE);
    cadence_fin();
}

// --- La bande, sous le dessin -----------------------------------------------------------------------------------------------------

// « Bmaj7 » : BMAJ7 ; « Bm7 » : Bm7. Un « m » de mineur reste petit (les lettres fines ont le leur), le reste est en capitales.
static const char *nom_accord(const accord_t *a, char b[24])
{
    accord_nom(a, b);
    char *p = b + 1 + (b[1] == '#');
    if (*p == 'm' && strncmp(p, "maj", 3))
        p++;
    for (; *p; p++)
        if (*p >= 'a' && *p <= 'z')
            *p = (char)(*p - 32);
    return b;
}

// La progression : l'accord qui joue (à l'arrêt, celui qu'on a choisi) en blanc sur un trait rose, la boucle entière, et où on en est.
static void bande_progression(void)
{
    const bool joue = seq_joue();
    const accord_t *const A = les_accords();
    const int nb = nb_accords();
    const int ici = !joue && U.page == PAGE_ACCORDS ? U.accord : accord_joue(), l = D_HAUT - G_HAUT + 4;
    const int total = duree_du_morceau();
    uint32_t sg = sig(sig(ici, nb), 3);
    for (int i = 0; i < nb; i++)
    {
        const accord_t *a = &A[i];
        sg = sig(sig(sig(sig(sig(sg, a->fond), a->qualite), a->duree), a->renv), a->voicing);
    }
    if (total <= 0)
        return;
    const bool noms = zone(cle(W_DECOR, 102), sg);
    const int tete = joue ? (int)(seq_progression_impulsions() % (uint32_t)(total * PPQN)) / TICKS_PAS : -1;
    const bool traits = zone(cle(W_DECOR, 103), sig(sg, tete));
    if (noms)
        place_neuve(HAUT, 0, 145, LARGEUR, 21);
    vue_t V = vue_interface(HAUT);
    const vue_t R = vue_teinte(&V, ROSE), F = vue_gras(&V, PART(0.7));
    if (traits)
        place_neuve(HAUT, 0, 166, LARGEUR, 9);
    // Les noms trop longs pour leur place : en petites capitales, ou tous en petites lettres fines dès que l'un d'eux le demande (elles sont
    // plus étroites, et les capitales n'ont pas de « m » : Cm y serait CM)
    bool fines = false;
    for (int i = 0; noms && i < nb; i++)
    {
        char b[24];
        const int w = PX(l) * A[i].duree / total;
        nom_accord(&A[i], b);
        fines |= largeur_mot(FIN_18, b) > w - PX(8) && (strchr(b, 'm') || largeur_mot(MOT_10, b) > w - PX(6));
    }
    for (int i = 0, x = PX(G_HAUT); i < nb; i++)
    {
        const int w = PX(l) * A[i].duree / total, y = PX(BANDE_Y + 24), gris = i == ici ? BLANC : FAIBLE;
        char b[24];
        if (noms)
        {
            nom_accord(&A[i], b);
            const int taille = largeur_mot(FIN_18, b) <= w - PX(8) ? FIN_18 : !fines && largeur_mot(MOT_10, b) <= w - PX(6) ? MOT_10 : FIN_9;
            const int ln = largeur_mot(taille, b), haut = taille == FIN_18 ? 1 : taille == MOT_10 ? 8 : 9;
            if (taille != FIN_9 || ln <= w - PX(6))         // (le dernier, serré, ne touche pas la marge)
                mot(&V, taille, mini(x + PX(5), PX(D_HAUT + 1) - ln), PX(BANDE_Y + haut), b, gris, GAUCHE);
        }
        if (traits)
            trait(i == ici ? &R : &F, (pt_t[3]){ pt(x, y - PX(4)), pt(x, y), pt(maxi(x, x + w - PX(4)), y) }, 3, i == ici ? BLANC : FOND);
        x += w;
    }
    if (traits && tete >= 0)
        point_gris(&V, PX(G_HAUT) + PX(l - 4) * tete / (total * 4), PX(BANDE_Y + 24), BLANC, PART(1.1));
}

// Une piste (de sa teinte), le nom du son, et ce qu'il est en une ligne ; sans nom, tout sur la même ligne.
static void bande_son(int piste, const char *nom, const char *resume)
{
    if (!zone(cle(W_DECOR, 102), sig_texte(sig(sig_texte(sig(piste, 5), nom ? nom : ""), nom != NULL), resume)))
        return;
    const vue_t V = place_neuve(HAUT, 0, 145, LARGEUR, 30), T = vue_teinte(&V, TEINTES_PISTES[piste]);
    lib(&T, PX(G_HAUT), PX(nom ? BANDE_Y + 2 : BANDE_Y + 9), dire(NOMS_PISTES[piste]), BLANC, GAUCHE);
    if (nom)
        mot(&V, MOT_10, PX(G_HAUT), PX(BANDE_Y + 14), nom, BLANC, GAUCHE);
    // (un nom long : ce qu'il est monte d'une ligne, plutôt que de passer dessous)
    const bool large = nom && largeur_mot(MOT_10, nom) + largeur_mot(MOT_7, resume) > PX(D_HAUT - G_HAUT - 6);
    lib(&V, PX(D_HAUT), PX(!nom ? BANDE_Y + 9 : large ? BANDE_Y + 2 : BANDE_Y + 16), resume, FAIBLE, DROITE);
}

// Le morceau : son nom ; sa tonalité et ses voix.
static void bande_morceau(void)
{
    if (!zone(cle(W_DECOR, 102), sig_texte(sig(sig(sig(P->tonique, P->mode), synthe_voix_du_mode()), 6), P->nom)))
        return;
    const vue_t V = place_neuve(HAUT, 0, 145, LARGEUR, 30);
    char b[48];
    snprintf(b, sizeof(b), "%s %s · %d %s", NOMS_NOTES[P->tonique % 12], dire(NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)]), synthe_voix_du_mode(),
             dire("voix"));
    const int droite = lib(&V, PX(D_HAUT), PX(BANDE_Y + 9), b, FAIBLE, DROITE);
    char nom[sizeof(P->nom)];
    snprintf(nom, sizeof(nom), "%s", P->nom);
    const int taille = tenir(nom, sizeof(nom), D_HAUT - G_HAUT - droite / PX(1) - 6);      // un nom long ne passe pas sur le ton
    mot(&V, taille, PX(G_HAUT), PX(BANDE_Y + 8), nom, BLANC, GAUCHE);
}

// En Live : l'accord, le suivant, et dans combien de temps.
static void bande_live(void)
{
    const bool joue = seq_joue();
    const accord_t *const A = les_accords();
    const int nb = nb_accords(), i = accord_joue(), total = duree_du_morceau();
    int reste = A[i].duree, avant = 0;
    for (int k = 0; k < i; k++)
        avant += A[k].duree;
    if (joue && total)
        reste = borner(reste + avant - (int)(seq_progression_impulsions() / PPQN % (uint32_t)total), 1, reste);
    char a[24], b[24], c[24];
    nom_accord(&A[i], a);
    nom_accord(&A[(i + 1) % nb], b);
    if (!zone(cle(W_DECOR, 102), sig(sig(sig_texte(sig_texte(8, a), b), reste), joue)))
        return;
    const vue_t V = place_neuve(HAUT, 0, 145, LARGEUR, 30);
    const int x = PX(G_HAUT + 9) + mot(&V, FIN_18, PX(G_HAUT), PX(BANDE_Y + 1), a, BLANC, GAUCHE), y = PX(BANDE_Y + 10);
    ligne(&V, x, y, x + PX(10), y, GRIS_MOT);
    trait(&V, (pt_t[3]){ pt(x + PX(6), y - PX(4)), pt(x + PX(10), y), pt(x + PX(6), y + PX(4)) }, 3, GRIS_MOT);
    // (deux noms longs : le second en petit, plutôt que sur ce qui le suit)
    snprintf(c, sizeof(c), "%s %d %s", dire("dans"), reste, dire(reste > 1 ? "temps" : "un temps"));
    const bool large = x + PX(19) + largeur_mot(FIN_18, b) <= PX(D_HAUT - 8) - largeur_mot(MOT_7, c);
    mot(&V, large ? FIN_18 : FIN_9, x + PX(19), PX(BANDE_Y + (large ? 1 : 6)), b, GRIS_MOT, GAUCHE);
    lib(&V, PX(D_HAUT), PX(BANDE_Y + 7), c, FAIBLE, DROITE);
}

// --- Le pied ----------------------------------------------------------------------------------------------------------------------

static int seuils[33];

static int hauteur_niveau(int crete)
{
    if (!seuils[0])
    {
        for (int i = 0; i < 33; i++)
            seuils[i] = (int)(32767.0 * pow(10.0, (((i + 1) * 48.0 / 33.0) - 48.0) / 20.0));
    }
    int h = 0;
    while (h < 33 && crete >= seuils[h])
        h++;
    return h;
}

// Le pied change trente fois par seconde : chaque voix a sa zone, et les niveaux ne refont que ce qui a bougé.
//
// Les voix (chacune de la teinte de la piste qui la tient), les niveaux gauche et droit, le mode. Ce qu'on a à dire (U.message)
// prend la place du reste, en ambre s'il attend quelque chose.
static void pied(void)
{
    const int y = PIED_Y, haut_ = 12;
    if (U.message_images > 0)
    {
        if (!zone(cle(W_DECOR, 160), sig_texte(sig(1, U.message_sorte), U.message)))
            return;
        char t[64];
        dire_message(t, sizeof(t), U.message, sizeof(U.message));
        const vue_t V = place_neuve(HAUT, 0, y - 1, LARGEUR, haut_), T = vue_teinte(&V, U.message_sorte == MSG_ATTENTE ? AMBRE : ENCRE);
        // Une alerte : un rond ouvert, au lieu du point
        if (U.message_sorte == MSG_ALERTE)
            anneau(&T, PX(G_HAUT + 2), PX(y + 4), PX(2.5), BLANC);
        else
            point_gris(&T, PX(G_HAUT + 2), PX(y + 4), BLANC, PART(1.1));
        lib(&T, PX(G_HAUT + 9), PX(y), t, BLANC, GAUCHE);
        return;
    }
    int par_piste[NB_PISTES];
    const int voix = synthe_voix_par_piste(par_piste), permises = synthe_voix_permises(), du_mode = synthe_voix_du_mode();
    // Au-delà de douze voix (un seul instrument), elles se serrent ; au-delà de celles de la DS, une sur deux
    const int pas = du_mode > NB_VOIX_SOLO ? PX(1.5) : du_mode > 12 ? PX(3.4) : PX(4);
    // Chacune a sa zone ; celle que rien ne change ne se refait pas. (Serrées, elles se toucheraient : toutes d'un coup.)
    int k = 0, t = 0;
    uint32_t toutes = sig(sig(du_mode, permises), 2);
    for (int i = 0; pas != PX(4) && i < NB_PISTES; i++)
        toutes = sig(toutes, par_piste[i]);
    const bool neuves = zone(cle(W_DECOR, 161), toutes);
    if (neuves)
        place_neuve(HAUT, 0, y - 1, 58, haut_);
    const vue_t R = vue_interface(HAUT);
    for (; k < permises; k++)
    {
        while (t < NB_PISTES && !par_piste[t])
            t++;
        const int teinte = t < NB_PISTES ? TEINTES_PISTES[t] : -1;
        if (t < NB_PISTES)
            par_piste[t]--;
        const bool change = pas == PX(4) && zone(cle(W_DECOR, 600 + k), sig(sig(teinte, k), toutes));
        if (!neuves && !change)
            continue;
        const int x = PX(G_HAUT + 1) + pas * k;
        vue_t V = pas == PX(4) ? vue_coupe(&R, G_HAUT - 1 + 4 * k, y - 1, 4, haut_) : vue_coupe(&R, 0, y - 1, 58, haut_);
        if (!neuves)
            vider_vue(&V);
        if (teinte >= 0)
        {
            V.teinte = (uint8_t)teinte;
            ligne(&V, x, PX(y + 0.5), x, PX(y + 6.5), BLANC);
        }
        else
            point_gris(&V, x, PX(y + 4), FAIBLE, PART(0.8));
    }
    if (zone(cle(W_DECOR, 164), sig(sig(sig(voix, permises), du_mode), 2)))
    {
        const vue_t V = place_neuve(HAUT, 58, y - 1, 32, haut_), T = vue_teinte(&V, permises < du_mode ? AMBRE : ENCRE);
        char n[24];
        snprintf(n, sizeof(n), "%d/%d", voix, permises);
        // En ambre, moins que le mode n'en permet : le garde-fou du processeur en a retiré
        lib(&T, PX(59), PX(y), n, voix || permises < du_mode ? CLAIR : GRIS_MOT, GAUCHE);
    }
    static int vus[2];
    const int h[2] = { hauteur_niveau(U.ng) * 46 / 33, hauteur_niveau(U.nd) * 46 / 33 };
    const bool tout = zone(cle(W_DECOR, 165), 3), bouge = zone(cle(W_DECOR, 162), sig(sig(h[0], h[1]), 3));
    if (tout || bouge)
    {
        // Du plus court au plus long de ce qu'il était et de ce qu'il est, le bout du trait compris : le reste n'a pas bougé
        const int de = tout ? 90 : 92 + mini(mini(h[0], h[1]), mini(vus[0], vus[1])) - 3, a = tout ? 146 : 92 + maxi(maxi(h[0], h[1]), maxi(vus[0], vus[1])) + 4;
        const vue_t V = place_neuve(HAUT, de, y - 1, mini(a, 146) - de, haut_), F = vue_gras(&V, PART(0.6)), T = vue_gras(&V, PART(0.8));
        for (int c = 0; c < 2; c++)
        {
            const int yy = PX(y + 2 + c * 4), x = PX(92 + h[c]);
            // l'échelle, en points (le tiret coûterait six fois plus), là où le niveau ne passe pas
            for (int i = 0; i < 16; i++)
                if (i * 3 > h[c] && 92 + i * 3 > de - 3 && 92 + i * 3 < a + 3)
                    point_gris(&F, PX(92.5 + 0) + PX(i * 3), yy, ETEINT, PART(0.8));
            if (h[c])
                ligne(&T, PX(92), yy, x, yy, BLANC);
            vus[c] = h[c];
        }
    }
    if (zone(cle(W_DECOR, 163), sig(live(), 4)))
    {
        const vue_t V = place_neuve(HAUT, 146, y - 1, LARGEUR - 146, haut_);
        lib(&V, PX(160), PX(y), "R", FAIBLE, GAUCHE);
        lib(&V, PX(171), PX(y), "COMPO", live() ? GRIS_MOT : BLANC, GAUCHE);
        lib(&V, PX(D_HAUT), PX(y), "LIVE", live() ? BLANC : GRIS_MOT, DROITE);
    }
}

// --- Pour les pages d'avant leur fiche ----------------------------------------------------------------------------------------------

