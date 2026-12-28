// TakoTakt avec la pieuvre. Ce qui est sur tous les écrans du haut : la ligne d'état, la bande des accords, les titres, le pied.

// Écran du haut : un afficheur. Une barre d'état d'une ligne, ce que montre
// la page du bas, et un pied (les voix, les niveaux ; les messages y passent).

// La barre d'état : lecture, tempo, position ; à droite l'horloge, le Wi-Fi,
// le MIDI et le processeur (en rouge s'il manque de marge ou que le son a
// décroché depuis peu).
static void barre_etat(void)
{
    bool joue = seq_joue();
    int tempo = seq_tempo_x10();
    uint32_t t = seq_impulsion();
    const rtp_t *r = reseau_rtp();
    int cpu = charge_totale();
    uint32_t mesure = t / (PPQN * 4) + 1, temps = (t / PPQN) % 4 + 1, pas = (t / TICKS_PAS) % 4 + 1;
    couleur_t cw = couleur_wifi(reseau_etat()), cm = r->etat == RTP_ARRET ? C_ETEINT : couleur_session(r);
    int role = seq_role();
    bool muet_vu = role == ENS_MIROIR
                   && (ensemble_etat() == ENS_E_PERDU || ens_chef_muet(ensemble(), horloge_tops64()));
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(joue, tempo), P->horloge), cw), cm), cpu),
                          joue ? (mesure << 8 | temps << 4 | pas) : 0), role << 1 | muet_vu);
    sg = sig(sig(sg, seq_horloge_recue()), audio_decrochage_recent());
    if (!zone(cle(W_DECOR, 100), sg))
        return;
    sous(0, 0, LARGEUR, 18);
    d_rect(0, 17, LARGEUR, 1, C_CASE);
    d_icone(3, 2, joue ? ICONE_LECTURE : ICONE_ARRET, joue ? C_OK : C_LEGENDE);
    int x = 19;
    x += txf(x, 14, &POLICE_TITRE, C_TEXTE, "%d,%d", tempo / 10, tempo % 10);
    x += 3 + tx(x + 3, 14, &POLICE_PETITE, C_LEGENDE, "BPM");
    if (joue)
    {
        x += 10 + txf(x + 10, 14, &POLICE_FORTE, C_TEXTE, "%lu", (unsigned long)mesure);
        txf(x, 14, &POLICE_FORTE, C_LEGENDE, ".%lu.%lu", (unsigned long)temps, (unsigned long)pas);
    }
    // À l'arrêt, ce qu'on attend : écrit après la droite, dans la place qui reste.
    const char *attente = NULL;
    couleur_t ca = C_LEGENDE;
    if (!joue && role == ENS_MEMBRE)
    {
        attente = "Attend";      // la case SUIT dit qui
    }
    else if (!joue && P->horloge && role == ENS_SEUL)
    {
        attente = seq_horloge_recue() ? "Horloge reçue" : "Attend le Mac";
        ca = seq_horloge_recue() ? C_BLEU : C_LEGENDE;
    }
    // À droite, de droite à gauche
    char c[12];
    snprintf(c, sizeof(c), "%d %%", cpu);
    int xd = 251 - tx_d(251, 13, &POLICE_PETITE, cpu > 85 || audio_decrochage_recent() ? C_ALERTE : C_SECOND, c);
    xd -= 3 + tx_d(xd - 3, 13, &POLICE_CAPITALE, C_LEGENDE, "CPU");
    xd -= 6 + 12;
    d_icone(xd, 4, ICONE_MIDI_12, cm);
    xd -= 3 + 12;
    d_icone(xd, 4, ICONE_WIFI_12, cw);
    // L'horloge suivie : la sienne, celle du Mac ; dans un ensemble, celle
    // que la DS donne (chef) ou celle qu'elle suit (membre).
    bool ext = P->horloge && role == ENS_SEUL;
    // Le miroir : sa case passe à l'alerte quand le chef se tait.
    const char *ie = role == ENS_CHEF ? "CHEF"
                     : (role == ENS_MEMBRE ? "SUIT" : (role == ENS_MIROIR ? "MIROIR" : (ext ? "EXT" : "INT")));
    couleur_t cb = muet_vu ? C_ALERTE : (role != ENS_SEUL ? C_OK : (ext ? C_BLEU : C_SECOND));
    int lb = d_largeur(&POLICE_CAPITALE, ie) + 6;
    xd -= 6 + lb;
    d_cadre(xd, 4, lb, 11, 2, cb != C_SECOND ? melange(C_CASE, cb, 6) : C_CREUX);
    tx(xd + 3, 13, &POLICE_CAPITALE, cb, ie);
    if (attente && xd - 6 > x + 10)
        tx_l(x + 10, 14, xd - 6 - (x + 10), &POLICE_PETITE, ca, attente);
    d_clip_tout();
}

static void degre_de(const accord_t *a, char *deg)
{
    deg[0] = 0;
    bool sept = QUALITES[a->qualite].n > 3;
    for (int d = 0; d < 7; d++)
    {
        accord_t x = *a;
        accord_degre(P->tonique, P->mode, d, sept, &x);
        if (x.fond == a->fond && x.qualite == a->qualite)
        {
            texte_degre(P->mode, d, sept, deg);
            return;
        }
    }
}

// La bande des accords : quatre mesures (16 temps) autour de la tête de
// lecture, aux noms entiers, et dessous la boucle entière en miniature, ce
// que montre la bande marqué d'un crochet.
static void bande_accords(uint32_t cle_zone, int y)
{
    const int h = 16, x0 = 4, L = 248;
    int total = 0;
    for (int i = 0; i < P->nb_accords; i++)
        total += P->accords[i].duree;
    if (total <= 0)
        return;
    bool joue = seq_joue();
    int courant = joue ? seq_accord() : -1;
    int choisi = U.page == PAGE_ACCORDS ? U.accord : -1;
    int fenetre = total < 16 ? total : 16;
    uint32_t tick = seq_impulsion() % (uint32_t)(total * PPQN);
    tick -= tick % TICKS_PAS;
    int debut;
    if (joue)
    {
        debut = (int)(tick / PPQN) / 16 * 16;
    }
    else
    {
        // À l'arrêt : les mesures de l'accord choisi (ou en cours)
        int k = choisi >= 0 ? choisi : seq_accord(), a0 = 0;
        for (int i = 0; i < k && i < P->nb_accords; i++)
            a0 += P->accords[i].duree;
        debut = a0 / 16 * 16;
    }
    if (fenetre < 16)
        debut = 0;
    int tete = joue ? x0 + (int)((tick - (uint32_t)debut * PPQN) * L / (uint32_t)(fenetre * PPQN)) : -1;
    uint32_t sg = sig(sig(sig(sig(sig(sig(total, courant), choisi), tete), debut), fenetre), y);
    for (int i = 0; i < P->nb_accords; i++)
    {
        const accord_t *a = &P->accords[i];
        sg = sig(sig(sig(sig(sig(sg, a->fond), a->qualite), a->duree), a->renv), a->voicing);
    }
    sg = sig(sig(sg, P->tonique), P->mode);
    if (!zone(cle_zone, sg))
        return;
    sous(0, y - 2, LARGEUR, h + 14);
    couleur_t ca = COUL[PISTE_ACCORDS];
    int acc = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        const accord_t *a = &P->accords[i];
        int da = acc, fa = acc + a->duree;
        acc = fa;
        if (fa <= debut || da >= debut + fenetre)
            continue;
        int xa = x0 + ((da > debut ? da : debut) - debut) * L / fenetre;
        int xb = x0 + ((fa < debut + fenetre ? fa : debut + fenetre) - debut) * L / fenetre;
        int bl = xb - xa - 2;
        couleur_t fond, enc, enc2;
        if (i == courant)
        {
            fond = ca;
            enc = C_FACADE;
            enc2 = melange(ca, C_FACADE, 9);
        }
        else if (i == choisi)
        {
            fond = melange(C_CASE, ca, 5);
            enc = ca;
            enc2 = C_SECOND;
        }
        else
        {
            fond = melange(C_PANNEAU, ca, 3);
            enc = ca;
            enc2 = C_SECOND;
        }
        d_arrondi(xa, y, bl, h, 3, fond);
        if (i == choisi && i != courant)
            d_cadre(xa, y, bl, h, 3, ca);
        // Le nom entier s'il tient, son degré aussi s'il reste de la place ;
        // sinon en petit, puis la fondamentale seule : jamais un nom coupé.
        char nom[24], deg[12];
        accord_nom(a, nom);
        degre_de(a, deg);
        int place = bl - 7, x = xa + 6;
        const police_t *pol = &POLICE_FORTE;
        if (d_largeur(pol, nom) > place)
            pol = &POLICE_PETITE;
        if (d_largeur(pol, nom) > place)
        {
            snprintf(nom, sizeof(nom), "%s", NOMS_NOTES[a->fond % 12]);
            deg[0] = 0;
            pol = &POLICE_FORTE;
            if (d_largeur(pol, nom) > bl - 2)
                pol = &POLICE_PETITE;
            if (d_largeur(pol, nom) > bl - 2)
                nom[0] = 0;
            x = xa + (bl - d_largeur(pol, nom)) / 2;
        }
        decoupe_t dc = d_clip_lire();
        d_clip_et(xa, y, bl, h);
        int w = tx(x, y + 12, pol, enc, nom);
        if (deg[0] && w + 4 + d_largeur(&POLICE_PETITE, deg) <= place)
            tx(x + w + 4, y + 12, &POLICE_PETITE, enc2, deg);
        d_clip_remettre(dc);
    }
    if (tete >= 0)
        d_rect(tete, y - 2, 1, h + 4, C_BLANC);
    // La boucle en miniature
    int ym = y + h + 5;
    acc = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        int xa = x0 + acc * L / total;
        acc += P->accords[i].duree;
        int xb = x0 + acc * L / total;
        d_rect(xa, ym, xb - xa - 1, 3, i == courant || i == choisi ? ca : melange(C_ECRAN, ca, 5));
    }
    int xa = x0 + debut * L / total, xb = x0 + (debut + fenetre) * L / total - 1;
    d_rect(xa, ym + 5, xb - xa, 1, C_SECOND);
    d_rect(xa, ym + 4, 1, 2, C_SECOND);
    d_rect(xb - 1, ym + 4, 1, 2, C_SECOND);
    d_clip_tout();
}

// Le titre : la pastille de la piste, son nom, puis ce qui suit (« sur »
// l'accord en cours, le préréglage) ; à droite, un détail. La zone a une
// signature en nombres (s) : les textes ne s'écrivent que pour redessiner.
static bool titre_zone(uint32_t cle_zone, uint32_t s)
{
    return zone(cle_zone, sig(sig(sig(sig(s, U.piste), *muet_de(U.piste)), P->solo), U.page));
}

static void titre_piste(const char *apres, couleur_t c_apres, const char *puce, const char *droite)
{
    bool muet = *muet_de(U.piste);
    const char *nom = U.page == PAGE_SON && P->solo && !batterie_choisie() ? "Instrument" : NOMS_PISTES[U.piste];
    sous(0, 18, LARGEUR, 19);
    int ld = droite ? d_largeur(&POLICE_PETITE, droite) : 0;
    d_arrondi(6, 24, 6, 6, 3, muet ? C_ETEINT : COUL[U.piste]);
    d_clip(0, 18, 245 - ld, 19);
    int x = 16 + tx(16, 31, &POLICE_FORTE, C_TEXTE, nom);
    if (muet)
        x += 6 + tx(x + 6, 31, &POLICE_PETITE, C_ALERTE, "coupée");
    else if (apres)
        x += 6 + tx(x + 6, 31, &POLICE_PETITE, c_apres, apres);
    if (puce && !muet)
    {
        couleur_t ca = COUL[PISTE_ACCORDS];
        int w = d_largeur(&POLICE_PETITE, puce);
        d_arrondi(x + 4, 22, w + 6, 11, 2, melange(C_ECRAN, ca, 3));
        tx(x + 7, 31, &POLICE_PETITE, ca, puce);
    }
    d_clip(0, 18, LARGEUR, 19);
    if (droite)
        tx_d(251, 31, &POLICE_PETITE, C_SECOND, droite);
    d_clip_tout();
}

// Page Son : quatre panneaux (oscillateurs, filtre, enveloppes, LFO) ;
// celui du groupe choisi en bas est éclairé de la couleur de la piste.

// Un panneau de l'afficheur : sa légende en capitales, un détail à droite.
static void panneau_haut(int x, int y, int l, int h, const char *legende, const char *droite, bool eclaire,
                         couleur_t c)
{
    sous(x, y, l, h);
    d_panneau(x, y, l, h, 4, C_FACADE, C_CASE);
    if (eclaire)
        d_cadre(x, y, l, h, 4, melange(C_FACADE, c, 7));
    tx(x + 6, y + 11, &POLICE_CAPITALE, eclaire ? c : C_LEGENDE, legende);
    if (droite && droite[0])
        tx_d(x + l - 6, y + 11, &POLICE_PETITE, C_SECOND, droite);
}

// Le pied : les voix (une case par voix permise, de la couleur de la piste
// qui la tient), les niveaux gauche et droite ; un message le prend, de la
// couleur de son sens.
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

// Le mode, au pied de l'écran du haut, à droite, juste au-dessus de la
// gâchette R : R, puis COMPO | LIVE, la moitié du mode allumée (l'accent en
// Compo, le blanc en Live).
static void pastille_mode(int y)
{
    d_cadre(166, y + 2, 10, 11, 2, C_CREUX);
    tx_c(166, y + 10, 10, &POLICE_CAPITALE, C_LEGENDE, "R");
    d_cadre(180, y + 2, 72, 11, 5, C_CREUX);
    if (live())
        d_arrondi(222, y + 2, 30, 11, 5, C_BLANC);
    else
        d_arrondi(180, y + 2, 42, 11, 5, C_ACCENT);
    tx_c(180, y + 10, 42, &POLICE_CAPITALE, live() ? C_LEGENDE : C_FACADE, "COMPO");
    tx_c(222, y + 10, 30, &POLICE_CAPITALE, live() ? C_FACADE : C_LEGENDE, "LIVE");
}

// Le pied de l'écran du haut : les voix et les niveaux de sortie, puis le
// mode ; un message prend toute la largeur le temps qu'il dure.
static void pied(void)
{
    const int y = HAUTEUR - 14;
    bool message = U.message_images > 0;
    int hg = hauteur_niveau(U.ng) * 16 / 33, hd = hauteur_niveau(U.nd) * 16 / 33;
    int par_piste[NB_PISTES];
    int voix = synthe_voix_par_piste(par_piste);
    int permises = synthe_voix_permises(), du_mode = synthe_voix_du_mode();
    uint32_t sg;
    if (message)
    {
        sg = sig_texte(sig(1, U.message_sorte), U.message);
    }
    else
    {
        sg = sig(sig(sig(sig(sig(sig(2, hg), hd), voix), permises), du_mode), U.mode);
        for (int t = 0; t < NB_PISTES; t++)
            sg = sig(sg, par_piste[t]);
    }
    if (!zone(cle(W_DECOR, 160), sg))
        return;
    sous(0, y, LARGEUR, 14);
    d_rect(0, y, LARGEUR, 1, C_CASE);
    if (message)
    {
        couleur_t c = U.message_sorte == MSG_ALERTE ? C_ALERTE : (U.message_sorte == MSG_ATTENTE ? C_ATTENTE : C_OK);
        d_rect(0, y + 1, LARGEUR, 13, melange(C_ECRAN, c, 3));
        d_arrondi(6, y + 5, 5, 5, 2, c);
        tx_l(16, y + 11, 236, &POLICE_TEXTE, C_TEXTE, U.message);
        d_clip_tout();
        return;
    }
    // Au-delà de 12 voix (un seul instrument), des cases plus serrées ; au-delà
    // de celles de la DS (l'iPhone au maximum), un trait par voix : le nombre
    // tient encore avant les niveaux (x = 98), sans « /32 » au-delà de neuf
    // voix. Selon le mode, pas selon le garde-fou : le pied ne bouge pas quand
    // il retire une voix.
    const int pas = du_mode > NB_VOIX_SOLO ? 2 : du_mode > 12 ? 4 : 5;
    const int large = du_mode > NB_VOIX_SOLO ? 1 : du_mode > 12 ? 3 : 4;
    int k = 0;
    for (int t = 0; t < NB_PISTES; t++)
        for (int j = 0; j < par_piste[t] && k < permises; j++)
            d_arrondi(6 + pas * k++, y + 4, large, 6, 1, COUL[t]);
    for (; k < permises; k++)
        d_arrondi(6 + pas * k, y + 4, large, 6, 1, C_CASE);
    int x = 6 + permises * pas + 3;
    char n[8], v[16];
    snprintf(n, sizeof(n), "%d", voix);
    int apres = x + d_largeur(&POLICE_PETITE, n) + 1;
    // Moins que le mode n'en permet : le garde-fou du processeur en a retiré.
    snprintf(v, sizeof(v), "/%d voix", permises);
    if (apres + d_largeur(&POLICE_PETITE, v) > 94)
        snprintf(v, sizeof(v), "/%d", permises);
    // Même court, il toucherait les niveaux (deux chiffres sur 32 voix) : le
    // nombre seul, qui prend alors la couleur du garde-fou.
    bool seul = apres + d_largeur(&POLICE_PETITE, v) > 96;
    couleur_t retire = permises < du_mode ? C_ATTENTE : C_LEGENDE;
    tx(x, y + 10, &POLICE_PETITE, seul && permises < du_mode ? C_ATTENTE : C_TEXTE, n);
    if (!seul)
        tx(apres, y + 10, &POLICE_PETITE, retire, v);
    for (int c = 0; c < 2; c++)
    {
        int n = c ? hd : hg;
        for (int i = 0; i < 16; i++)
        {
            couleur_t col = i >= 15 ? C_ALERTE : (i >= 12 ? C_ATTENTE : C_OK);
            d_rect(98 + i * 4, y + 4 + c * 4, 3, 2, i < n ? col : C_CASE);
        }
    }
    pastille_mode(y);
    d_clip_tout();
}
