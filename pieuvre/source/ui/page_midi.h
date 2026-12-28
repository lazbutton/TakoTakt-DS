// TakoTakt avec la pieuvre. Réglages › MIDI et ses Réseaux. Fiche P12.

// Vert : ouverte et synchronisée ; attente : en cours ; alerte : en défaut.
static couleur_t couleur_session(const rtp_t *r)
{
    switch (r->etat)
    {
        case RTP_ARRET:
            return C_ETEINT;
        case RTP_CONNECTE:
            return r->t_synchro ? C_OK : C_ATTENTE;
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES:
            return C_ATTENTE;
        default:
            return C_ALERTE;
    }
}

static couleur_t couleur_wifi(int e)
{
    switch (e)
    {
        case WIFI_ENSEMBLE: return couleur_ensemble(ensemble_etat());
        case WIFI_CONNECTE: return C_OK;
        case WIFI_RECHERCHE:
        case WIFI_CONNEXION: return C_ATTENTE;
        case WIFI_ECHEC: return C_ALERTE;
        default: return C_ETEINT;
    }
}

// L'adresse de la DS, « 192.168.1.42 ».
static void texte_ip(uint32_t ip, char *b, int n)
{
    snprintf(b, (size_t)n, "%lu.%lu.%lu.%lu", (unsigned long)(ip & 255), (unsigned long)((ip >> 8) & 255),
             (unsigned long)((ip >> 16) & 255), (unsigned long)(ip >> 24));
}

static void reglages_midi(void)
{
    const rtp_t *r = reseau_rtp();
    uint32_t ip = reseau_ip();
    int e = reseau_etat();
    char ligne[64], ligne2[64], ipt[20];
    if (ip)
    {
        texte_ip(ip, ipt, sizeof(ipt));
        snprintf(ligne2, sizeof(ligne2), "%s · DS %s", C->wifi == 2 && C->ssid[0] ? C->ssid : "WFC", ipt);
    }
    else if (e == WIFI_VEILLE)
    {
        strcpy(ligne2, "Déconnecté : rien n'est en MIDI");
    }
    else if (e == WIFI_ENSEMBLE)
    {
        strcpy(ligne2, "La radio sert à l'ensemble");
    }
    else
    {
        strcpy(ligne2, "Réseau ouvert, WEP, ou réglé en WFC");
    }
    if (zone(cle(W_DECOR, 60), sig_texte(sig_texte(e, reseau_texte()), ligne2)))
    {
        sous(4, 27, 184, 30);
        d_panneau(4, 27, 184, 30, 4, C_PANNEAU, C_RELEVE);
        couleur_t cw = couleur_wifi(e);
        d_icone(11, 35, ICONE_WIFI, cw == C_ETEINT ? C_LEGENDE : cw);
        int w = tx(31, 40, &POLICE_TEXTE, C_TEXTE, "Wi-Fi");
        tx(36 + w, 40, &POLICE_PETITE, cw == C_ETEINT ? C_LEGENDE : cw, reseau_texte());
        tx_l(31, 52, 154, &POLICE_PETITE, C_LEGENDE, ligne2);
        d_clip_tout();
    }
    bouton(B_WIFI, 192, 27, 60, 30, -1, "Réseaux", STYLE_NORMAL);

    entete(61, 4, 69, 248, "SESSION DU MAC", NULL, 0);
    static const int ADRESSE[5] = { F_IP0, F_IP1, F_IP2, F_IP3, F_PORT };
    static const uint8_t LARGEURS[5] = { 48, 48, 48, 48, 56 };
    rack_x(4, 73, 248, 30, 0, R_CENTRE | R_SANS_FILET | R_ADRESSE, C_ACCENT, ADRESSE, 5, LARGEURS, 4);

    bool session = rtp_actif(r);
    bouton(B_SESSION, 4, 107, 160, 22, ICONE_MIDI, session ? "Fermer la session" : "Connecter au Mac",
           session ? STYLE_NORMAL : STYLE_PLEIN);
    // Auto : le Wi-Fi se met en veille quand rien ne se sert du MIDI. Fixe :
    // toujours allumé (pour jouer la DS au clavier du Mac, par exemple).
    bascule(B_WIFI_FIXE, 168, 107, 84, 22, "Wi-Fi fixe", C->wifi_fixe);

    // La session (« Session ouverte · 2,3 ms »), puis les paquets : ce qui
    // part, ce qui arrive, ce qui est refusé.
    char detail[48];
    rtp_texte_detail(r, C->port, horloge_100us(), detail, sizeof(detail));
    const char *suite = "";
    if (reseau_etat() == WIFI_VEILLE && C->automatique)
    {
        strcpy(ligne, "Session en veille, reprend avec le MIDI");
    }
    else
    {
        char *sep = strstr(detail, " · ");
        if (sep)
        {
            *sep = 0;
            suite = sep + 1;
        }
        if (detail[0] >= 'A' && detail[0] <= 'Z')
            detail[0] = (char)(detail[0] - 'A' + 'a');
        snprintf(ligne, sizeof(ligne), "Session %s", detail);
    }
    paquets_t pq;
    reseau_paquets(&pq);
    if (r->etat == RTP_ARRET && !pq.envoyes)
        strcpy(ligne2, "Mac : Configuration audio et MIDI › Réseau");
    else if (pq.echecs || pq.rejetes)
        snprintf(ligne2, sizeof(ligne2), "Envoyés %lu · reçus %lu · refusés %lu (%d) · file %lu", (unsigned long)pq.envoyes,
                 (unsigned long)pq.recus, (unsigned long)(pq.echecs + pq.rejetes), pq.erreur, (unsigned long)pq.file);
    else
        snprintf(ligne2, sizeof(ligne2), "Envoyés %lu · reçus %lu · trames %lu · file %lu", (unsigned long)pq.envoyes,
                 (unsigned long)pq.recus, (unsigned long)pq.emis, (unsigned long)pq.file);
    couleur_t cs = couleur_session(r);
    if (zone(cle(W_DECOR, 62), sig_texte(sig_texte(sig_texte(cs, ligne), suite), ligne2)))
    {
        sous(0, 131, LARGEUR, 30);
        d_arrondi(6, 138, 5, 5, 2, cs);
        int w = tx(15, 143, &POLICE_PETITE, C_TEXTE, ligne);
        if (suite[0])
            tx_l(18 + w, 143, 234 - w, &POLICE_PETITE, C_SECOND, suite);
        tx_l(15, 155, 237, &POLICE_PETITE, C_LEGENDE, ligne2);
        d_clip_tout();
    }
}

// Page Wi-Fi (Réglages › MIDI › Réseaux) : Retour, Couper et Chercher sur la
// ligne du rail ; les réglages Wi-Fi de la console (WFC) ; les réseaux
// trouvés, quatre au plus, avec leur force et un badge (ouvert, ou la
// protection et un cadenas). Des cibles de 22 de haut au moins.

#define NB_RESEAUX 4
#define WFC_Y      28       // la ligne des réglages de la console : 28 à 50
#define RESEAUX_Y  54       // les réseaux : 54 à 156, un tous les 26

static void page_wifi(void)
{
    bouton(B_RETOUR, 4, 2, 30, RAIL_H, ICONE_GAUCHE, NULL, STYLE_DISCRET);
    int e = reseau_etat();
    if (zone(cle(W_DECOR, 80), sig_texte(e, reseau_texte())))
    {
        sous(36, 0, 102, 26);
        int w = tx(38, 17, &POLICE_FORTE, C_TEXTE, "Wi-Fi");
        couleur_t c = couleur_wifi(e);
        tx_l(44 + w, 17, 94 - w, &POLICE_PETITE, c == C_ETEINT ? C_LEGENDE : c, reseau_texte());
        d_clip_tout();
    }
    bouton(B_COUPER, 140, 2, 48, RAIL_H, -1, "Éteindre", STYLE_DISCRET);
    bouton(B_CHERCHER, 192, 2, 60, RAIL_H, -1, "Chercher", STYLE_NORMAL);

    // Les réglages Wi-Fi de la console (WFC) : une ligne qui y mène
    ajouter(W_BOUTON, B_WFC, 4, WFC_Y, 248, 22);
    bool fw = focus(W_BOUTON, B_WFC);
    if (zone(cle(W_BOUTON, B_WFC), sig(fw, 1)))
    {
        sous(4, WFC_Y, 248, 22);
        d_panneau(4, WFC_Y, 248, 22, 4, C_PANNEAU, C_RELEVE);
        if (fw)
            d_cadre(4, WFC_Y, 248, 22, 4, C_BLANC);
        tx(12, WFC_Y + 15, &POLICE_TEXTE, C_TEXTE, "Réglages Wi-Fi de la console");
        tx_d(226, WFC_Y + 15, &POLICE_PETITE, C_LEGENDE, "WFC");
        d_icone(234, WFC_Y + 4, ICONE_DROITE, C_LEGENDE);
        d_clip_tout();
    }

    // Les réseaux, sans titre au-dessus : quatre rangées de 24 n'en laissent
    // pas la place. Seulement ceux que la console peut rejoindre
    // (reseau_joignable) : ouverts, ou réglés en WFC.
    if (e == WIFI_RECHERCHE)
        U.nb_aps = reseau_liste(U.aps, NB_RESEAUX);
    for (int i = 0; i < NB_RESEAUX; i++)
    {
        int y = RESEAUX_Y + i * 26;
        const int h = 24;
        uint32_t sg;
        if (i < U.nb_aps)
        {
            sg = sig_texte(sig(sig(sig(U.aps[i].force / 20, U.aps[i].securite), U.aps[i].wfc), focus(W_AP, i)),
                           U.aps[i].ssid);
            ajouter(W_AP, i, 4, y, 248, h);
        }
        else
        {
            sg = sig(i, e);
        }
        if (!zone(cle(W_AP, i), sg))
            continue;
        sous(4, y, 248, h);
        if (i >= U.nb_aps)
        {
            if (i == 0)
                tx(10, y + 14, &POLICE_PETITE, C_LEGENDE,
                   e == WIFI_RECHERCHE ? "Recherche des réseaux…" : "Aucun réseau ouvert ni réglé en WFC");
            d_clip_tout();
            continue;
        }
        const point_acces_t *ap = &U.aps[i];
        bool f = focus(W_AP, i);
        d_panneau(4, y, 248, h, 4, f ? C_RELEVE : C_PANNEAU, f ? C_GRIS7 : C_RELEVE);
        if (f)
            d_cadre(4, y, 248, h, 4, C_BLANC);
        // La force : quatre barres
        int barres = ap->force > 75 ? 4 : (ap->force > 50 ? 3 : (ap->force > 25 ? 2 : (ap->force > 0 ? 1 : 0)));
        for (int b = 0; b < 4; b++)
            d_arrondi(13 + b * 4, y + 16 - b * 3, 3, 4 + b * 3, 1, b < barres ? C_TEXTE : C_CREUX);
        tx_l(36, y + 11, 160, &POLICE_TEXTE, C_TEXTE, ap->ssid);
        tx_l(36, y + 21, 160, &POLICE_PETITE, C_LEGENDE, ap->wfc ? "Réglé en WFC" : "Ouvert");
        // Le badge : ouvert, ou la protection et un cadenas
        static const char *const SECU[4] = { "OUVERT", "WEP", "WPA", "WPA2" };
        const char *sec = SECU[ap->securite & 3];
        int by = y + 7;
        if (ap->securite == 0)
        {
            int bl = d_largeur(&POLICE_CAPITALE, sec) + 8;
            d_arrondi(246 - bl, by, bl, 11, 2, melange(C_CASE, C_OK, 5));
            tx_c(246 - bl, by + 9, bl, &POLICE_CAPITALE, C_OK, sec);
        }
        else
        {
            int bl = 17 + d_largeur(&POLICE_CAPITALE, sec);
            d_arrondi(246 - bl, by, bl, 11, 2, C_CASE);
            d_icone(249 - bl, by, ICONE_CADENAS, C_SECOND);
            tx(260 - bl, by + 9, &POLICE_CAPITALE, C_SECOND, sec);
        }
        d_clip_tout();
    }
}

// Un nœud de la chaîne, ou une carte : sa légende, une pastille d'état, sa
// valeur et un détail.
static void carte_etat(int x, int y, int l, int h, const char *legende, couleur_t p, const char *valeur,
                       couleur_t cv, const char *sous_, bool contour)
{
    d_panneau(x, y, l, h, 4, C_FACADE, C_CASE);
    if (contour)
        d_cadre(x, y, l, h, 4, melange(C_FACADE, p, 6));
    tx(x + 6, y + 11, &POLICE_CAPITALE, C_LEGENDE, legende);
    d_arrondi(x + l - 11, y + 6, 5, 5, 2, p);
    decoupe_t dc = d_clip_lire();
    d_clip_et(x, y, l - 2, h);
    tx(x + 6, y + (h > 36 ? 23 : 22), &POLICE_TEXTE, cv, valeur);
    if (sous_[0])
        tx(x + 6, y + (h > 36 ? 33 : 32), &POLICE_PETITE, C_LEGENDE, sous_);
    d_clip_remettre(dc);
}

static void haut_connexion(void)
{
    // La chaîne : Wi-Fi → Mac → session, chaque nœud sa zone (le trait vers
    // le suivant avec lui).
    const char **legendes = CX.leg;
    const char *valeurs[3] = { CX.wifi, CX.mac, CX.session };
    const char *sous_[3] = { CX.wifi_sous, CX.mac_sous, CX.session_sous };
    couleur_t pastilles_[3] = { CX.p_wifi, CX.p_mac, CX.p_session };
    bool liens[2] = { CX.lien_mac, CX.lien_session };
    static const uint8_t L3[3] = { 74, 92, 68 };
    int x = 4;
    for (int i = 0; i < 3; i++)
    {
        int l = L3[i], lz = i < 2 ? l + 7 : l;
        uint32_t s = sig_texte(sig_texte(sig(sig(i, pastilles_[i]), i < 2 ? liens[i] : 0), valeurs[i]), sous_[i]);
        s = sig_texte(s, legendes[i]);
        if (zone(cle(W_DECOR, 150 + i), s))
        {
            sous(x, 20, lz, 40);
            bool eteint = pastilles_[i] == C_ETEINT;
            carte_etat(x, 22, l, 37, legendes[i], pastilles_[i], valeurs[i], !eteint || i == 1 ? C_TEXTE : C_SECOND,
                       sous_[i], !eteint);
            if (i < 2)
                d_rect(x + l, 40, 7, 1, liens[i] ? C_OK : C_CREUX);
            d_clip_tout();
        }
        x += l + 7;
    }

    // L'horloge et le MIDI
    const char **legendes2 = CX.leg2;
    const char *valeurs2[2] = { CX.horloge, CX.midi };
    const char *sous2[2] = { CX.horloge_sous, CX.midi_sous };
    couleur_t p2[2] = { CX.p_horloge, CX.p_midi };
    for (int i = 0; i < 2; i++)
    {
        if (!zone(cle(W_DECOR, 153 + i), sig_texte(sig_texte(sig_texte(sig(i, p2[i]), valeurs2[i]), sous2[i]), legendes2[i])))
            continue;
        int cx = 4 + i * 126;
        sous(cx, 62, 122, 36);
        carte_etat(cx, 62, 122, 36, legendes2[i], p2[i], valeurs2[i], C_TEXTE, sous2[i], false);
        d_clip_tout();
    }

    // Le dernier message MIDI, reçu ou envoyé
    uint32_t sj = sig(sig(CX.nj, CX.nj ? CX.j.envoye : 0), CX.vue_ensemble);
    if (CX.nj)
        sj = sig_texte(sj, CX.ligne);
    if (zone(cle(W_DECOR, 156), sj))
    {
        sous(0, 99, LARGEUR, 15);
        if (CX.nj)
        {
            bool env = CX.j.envoye;
            couleur_t ce = env ? C_ACCENT : C_BLEU;
            const char *etiquette = env ? "ENVOI" : "REÇU";
            int le = d_largeur(&POLICE_CAPITALE, etiquette) + 6;
            d_arrondi(6, 101, le, 11, 2, melange(C_CASE, ce, 5));
            tx_c(6, 110, le, &POLICE_CAPITALE, ce, etiquette);
            // « C3 · 100 · can 1 » : le premier mot en clair
            char l1[40];
            snprintf(l1, sizeof(l1), "%s", CX.ligne);
            char *sep = strstr(l1, " · ");
            const char *suite = "";
            if (sep)
            {
                *sep = 0;
                suite = sep + 1;
            }
            int w = tx(10 + le, 110, &POLICE_PETITE, C_TEXTE, l1);
            if (suite[0])
                tx(13 + le + w, 110, &POLICE_PETITE, C_LEGENDE, suite);
        }
        else
        {
            tx(6, 110, &POLICE_PETITE, C_ETEINT, CX.vue_ensemble ? "Pas de MIDI pendant l'ensemble" : "Aucun message MIDI");
        }
        d_clip_tout();
    }

    // Le processeur : une barre par poste, la part libre au bout
    uint32_t sp = sig(sig(sig(CX.decrochages, CX.total), CX.permises), CX.du_mode);
    for (int i = 0; i < NB_CHARGES; i++)
        sp = sig(sp, (uint32_t)CX.parts[i]);
    if (!zone(cle(W_DECOR, 155), sp))
        return;
    const int px = 4, py = 115;
    sous(px, py, 248, 60);
    d_panneau(px, py, 248, 60, 4, C_FACADE, C_CASE);
    tx(px + 6, py + 11, &POLICE_CAPITALE, C_LEGENDE, "PROCESSEUR");
    char tot[8];
    snprintf(tot, sizeof(tot), "%d", CX.total);
    int w = tx_d(px + 242, py + 12, &POLICE_PETITE, C_SECOND, "%");
    tx_d(px + 240 - w, py + 12, &POLICE_FORTE, CX.total > 85 ? C_ALERTE : C_TEXTE, tot);
    static const char *const NOMS[NB_CHARGES] = { "libre", "son", "écran", "réseau" };
    const couleur_t couleurs[NB_CHARGES] = { C_CASE, C_OK, C_BLEU, C_LILAS };
    int xb = px + 6;
    for (int q = 1; q < NB_CHARGES; q++)      // son, écran, réseau
    {
        int l = CX.parts[q] * 236 / 100;
        if (xb + l > px + 242)
            l = px + 242 - xb;
        if (l > 0)
            d_rect(xb, py + 19, l, 6, couleurs[q]);
        xb += l;
    }
    if (xb < px + 242)
        d_rect(xb, py + 19, px + 242 - xb, 6, C_CASE);
    for (int k = 0; k < NB_CHARGES; k++)
    {
        int q = (k + 1) % NB_CHARGES;       // son, écran, réseau, puis libre
        int xx = px + 6 + k * 60;
        d_arrondi(xx, py + 33, 5, 5, 1, couleurs[q]);
        int wn = tx(xx + 8, py + 39, &POLICE_PETITE, C_SECOND, NOMS[q]);
        txf(xx + 11 + wn, py + 39, &POLICE_PETITE, C_TEXTE, "%d", CX.parts[q]);
    }
    txf(px + 6, py + 53, &POLICE_PETITE, CX.decrochages ? C_ALERTE : C_LEGENDE,
        "Décrochages %lu · %d voix permises sur %d", (unsigned long)CX.decrochages, CX.permises, CX.du_mode);
    d_clip_tout();
}

// L'écran du haut : à refaire (P12)
static void haut_midi(void) { haut_connexion(); }
static void haut_wifi(void) { haut_connexion(); }
static void haut_cle(void) { if (live()) haut_live(); else haut_connexion(); }      // le clavier, quand il écrit la clé d'un réseau
