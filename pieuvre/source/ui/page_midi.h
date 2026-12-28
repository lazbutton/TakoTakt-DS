// TakoTakt avec la pieuvre. Réglages › MIDI et ses Réseaux. Fiche P12.
#include "../dessins/reseaux.h"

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

// En bas, un mot qu'on touche est à sa place de la maquette, pas au milieu de sa cible : ni panneau, ni cadre (sauf la croix).

// Ce que cinq relevés par seconde suffisent à dire (un compteur, un écart) : ui_tache vient de les refaire (connexion.h).
static bool releve_frais(void)
{
    return U.releve_images == 11 || !U.releve_images;
}

// Un texte raccourci pour tenir dans l pixels, en petites capitales.
static const char *serrer(char *t, int taille, int l)
{
    for (int n = (int)strlen(t); n > 1 && largeur_mot(MOT_7, t) > PX(l); n--)
        court(t, taille, t, n);
    return t;
}

// Un mot touchable, écrit en (xt, yt). M_MENE : un chevron le suit ; M_RETOUR : un chevron le précède. Sa fiche est une constante :
// MOT_TOUCHE(id, x, y, l, h, taille, xt, yt, côté, texte, gris, signe).
enum { M_NU, M_MENE, M_RETOUR };
typedef struct { int16_t id; uint8_t x, y, l, h, taille, xt, yt, cote; const char *texte; uint8_t gris, signe; } mot_touche_t;
#define MOT_TOUCHE(...) do { static const mot_touche_t M_ = { __VA_ARGS__ }; mot_touche(&M_, false); } while (0)
static void mot_touche(const mot_touche_t *M, bool attend)
{
    ajouter(W_BOUTON, M->id, M->x, M->y, M->l, M->h);
    const bool f = focus(W_BOUTON, M->id);
    if (!zone(cle(W_BOUTON, M->id), sig(sig(f, attend), (uint32_t)(uintptr_t)M)))
        return;
    const vue_t V = place_neuve(BAS, M->x, M->y, M->l, M->h);
    if (f)
        croix_cadre(&V, M->x, M->y, M->l, M->h);
    const int x = PX(M->xt), y = PX(M->yt);
    const char *t = dire(M->texte);
    if (M->signe == M_MENE)
    {
        mene(&V, x, y, t, M->gris);
        return;
    }
    const int w = mot(&V, M->taille, x, y, t, M->gris, M->cote);
    if (M->signe == M_RETOUR)
        chevron(&V, x - PX(9), y + PX(3.5), -1, M->gris);
    if (attend)
        dessous_attend(&V, x, x + w, y + PX(14));
}

// Le Wi-Fi ou le groupe : ses ondes, son nom, son état dessous.
static void entete_reseau(const vue_t *V, int gris, const char *nom, const char *etat, int gris_etat, int teinte)
{
    const vue_t T = vue_teinte(V, teinte);
    ondes(V, PX(16), PX(48), gris);
    mot(V, MOT_10, PX(32), PX(31), nom, BLANC, GAUCHE);
    lib(&T, PX(32), PX(45), etat, gris_etat, GAUCHE);
}

// Le réseau rejoint : le nom de celui qu'on a choisi ; par les réglages de la console, elle ne dit pas lequel.
static const char *reseau_rejoint(void)
{
    return C->wifi == 2 && C->ssid[0] ? C->ssid : "WFC";
}

// Le Wi-Fi est en train de changer, ou n'y arrive pas : son état est en ambre.
static bool wifi_bouge(int e)
{
    return e == WIFI_RECHERCHE || e == WIFI_CONNEXION;
}

// Où en est la session du Mac ; ce qu'en disent l'écran du bas et le téléphone à ficelle.
enum { S_ARRET, S_REPOS, S_INVITE, S_SYNCHRO, S_OUVERTE, S_MUETTE, S_REFUS, S_SANS, S_FERMEE, S_PERDUE };
static const struct { const char *bas, *haut; } SESSIONS[] =
{
    [S_ARRET] = { "Session arrêtée", "Pas de session" }, [S_REPOS] = { "Session en veille", "En veille" },
    [S_INVITE] = { "Appelle", "Appelle" }, [S_SYNCHRO] = { "Session ouverte", NULL }, [S_OUVERTE] = { "Session ouverte", NULL },
    [S_MUETTE] = { "Muet|réseau", "Muet|réseau" }, [S_REFUS] = { "Refusée", "Refusée" }, [S_SANS] = { "Sans réponse", "Sans réponse" },
    [S_FERMEE] = { "Fermée par le Mac", "Fermée par le Mac" }, [S_PERDUE] = { "Perdu", "Perdu" },
};

static int cas_session(void)
{
    const rtp_t *r = reseau_rtp();
    switch (r->etat)
    {
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES: return S_INVITE;
        case RTP_CONNECTE: return !r->t_synchro ? S_SYNCHRO : horloge_100us() > r->t_synchro + 250000 ? S_MUETTE : S_OUVERTE;
        case RTP_REFUSE: return S_REFUS;
        case RTP_SANS_REPONSE: return S_SANS;
        case RTP_FERME: return S_FERMEE;
        case RTP_PERDU: return S_PERDUE;
        default: return reseau_etat() == WIFI_VEILLE && C->automatique ? S_REPOS : S_ARRET;
    }
}

// La session en une ligne ; à droite, le nombre qui aide à comprendre une panne : le port et l'essai, le trajet d'un message, depuis
// quand le Mac se tait, dans combien de temps on l'appelle de nouveau.
static void ligne_session(void)
{
    const rtp_t *r = reseau_rtp();
    const int cas = cas_session(), port = C->port + (r->etat == RTP_INVITE_DONNEES || (cas == S_SANS && r->canal_muet != RTP_CTRL));
    const uint64_t t = horloge_100us();
    const int relance = r->voulu && r->t_relance > t ? (int)((r->t_relance - t + 9999) / 10000) : 0;
    const int nombre_ = cas == S_INVITE ? r->essais : cas == S_OUVERTE ? r->latence : cas == S_MUETTE ? (int)((t - r->t_synchro) / 10000) : cas >= S_REFUS ? relance : 0;
    if (!zone(cle(W_DECOR, 62), sig(sig(cas, nombre_), port)))
        return;
    const bool ouverte = cas == S_OUVERTE || cas == S_SYNCHRO, calme = ouverte || cas == S_ARRET || cas == S_REPOS;
    const vue_t V = place_neuve(BAS, 4, 138, 248, 20), T = vue_teinte(&V, calme ? ENCRE : AMBRE);
    point_gris(&T, PX(16), PX(146), calme && !ouverte ? FAIBLE : BLANC, 256);
    char b[48] = "";
    snprintf(b, sizeof(b), cas == S_SANS ? "%s · %d" : "%s", dire(SESSIONS[cas].bas), port);
    lib(&T, PX(32), PX(142), b, calme && !ouverte ? GRIS_MOT : CLAIR, GAUCHE);
    b[0] = 0;
    if (cas == S_INVITE)
        snprintf(b, sizeof(b), "%d · %s %d", port, dire("essai"), nombre_);
    else if (cas == S_OUVERTE)
        snprintf(b, sizeof(b), "%d.%d MS", nombre_ / 10, nombre_ % 10);
    else if (cas == S_SYNCHRO)
        snprintf(b, sizeof(b), "%s", dire("synchro…"));
    else if (cas == S_MUETTE)
        snprintf(b, sizeof(b), "%d S", nombre_);
    else if (relance)
        snprintf(b, sizeof(b), "%s %d S", dire("essai dans"), relance);
    lib(&V, PX(248), PX(142), b, GRIS_MOT, DROITE);
}

static void reglages_midi(void)
{
    const int e = reseau_etat();
    const char *ou = e == WIFI_CONNECTE ? reseau_rejoint() : dire_pour(reseau_texte(), "MIDI");
    if (zone(cle(W_DECOR, 60), sig_texte(e, ou)))
    {
        const vue_t V = place_neuve(BAS, 4, 27, 172, 33);
        const bool attend = wifi_bouge(e) || e == WIFI_ECHEC;
        char t[40];
        snprintf(t, sizeof(t), "%s", ou);
        entete_reseau(&V, attend || e == WIFI_CONNECTE ? BLANC : GRIS_MOT, "WI-FI", serrer(t, sizeof(t), 140), attend || e == WIFI_CONNECTE ? CLAIR : FAIBLE, attend ? AMBRE : ENCRE);
    }
    MOT_TOUCHE(B_WIFI, 176, 26, 76, 34, MOT_7, 250, 37, DROITE, "Réseaux", CLAIR, M_MENE);

    // L'adresse du Mac et son port ; un point entre deux nombres, dans les deux pixels qui séparent les cases
    entete(61, 4, 73, 248, "SESSION DU MAC", NULL, 0);
    if (zone(cle(W_DECOR, 63), 1))
    {
        const vue_t V = vue_interface(BAS);
        for (int i = 0; i < 3; i++)
            point_gris(&V, PX(49 + i * 46), PX(96), GRIS_MOT, PART(0.8));
    }
    static const int16_t ADRESSE[5] = { F_IP0, F_IP1, F_IP2, F_IP3, F_PORT };
    for (int i = 0; i < 5; i++)
        case_reglage(ADRESSE[i], i < 4 ? 4 + i * 46 : 206, 74, i < 4 ? 44 : 46, 32, 0, C_ACCENT);

    // Ouvrir la session, ou la fermer : un rond, plein quand on y est
    ajouter(W_BOUTON, B_SESSION, 4, 108, 160, 28);
    const rtp_t *r = reseau_rtp();
    const bool f = focus(W_BOUTON, B_SESSION), ouverte = r->etat == RTP_CONNECTE, active = rtp_actif(r);
    if (zone(cle(W_BOUTON, B_SESSION), sig(sig(f, ouverte), active)))
    {
        const vue_t V = place_neuve(BAS, 4, 108, 160, 28), A = vue_teinte(&V, ouverte ? ENCRE : AMBRE);
        if (f)
            croix_cadre(&V, 4, 108, 160, 28);
        anneau(&V, PX(16), PX(121), PX(5), BLANC);
        if (active)
            point_gris(&A, PX(16), PX(121), BLANC, PART(1.4));
        mot(&V, MOT_10, PX(32), PX(116), dire(ouverte ? "Session du Mac ouverte" : active ? "Appelle" : "Connecter au Mac"), BLANC, GAUCHE);
    }
    // Éteint : le Wi-Fi se met en veille quand rien ne se sert du MIDI. Allumé : toujours là (pour jouer la DS au clavier du Mac).
    bascule(B_WIFI_FIXE, 170, 107, 82, 28, "Wi-Fi fixe", C->wifi_fixe);
    ligne_session();
}

// Réglages › MIDI › Réseaux : ceux que la console peut rejoindre (reseau_joignable), ouverts ou réglés dans ses paramètres (WFC), avec leur
// force. Quatre au plus : à trois, les rangées de la maquette ; à quatre, elles se serrent. Dessous, à une place qui ne bouge pas, ce que
// la maquette n'a pas : se connecter par les réglages de la console, et éteindre le Wi-Fi.
#define NB_RESEAUX 4
#define RESEAUX_Y  30

// Celui de la liste qu'on a rejoint ; -1 : aucun, ou il n'y est pas.
static int rang_rejoint(void)
{
    if (reseau_etat() == WIFI_CONNECTE)
        for (int i = 0; i < U.nb_aps; i++)
            if (U.aps[i].wfc == (C->wifi == 1) && !strcmp(U.aps[i].ssid, C->ssid))
                return i;
    return -1;
}

static int force_vue(const point_acces_t *ap)
{
    return ap->force > 66 ? 3 : ap->force > 33 ? 2 : 1;
}

// Pendant la recherche, la liste se relève à chaque image ; l'écran du haut, qui se dessine d'abord, la veut aussi à jour que celui du bas.
static void relever_reseaux(void)
{
    if (reseau_etat() == WIFI_RECHERCHE)
        U.nb_aps = reseau_liste(U.aps, NB_RESEAUX);
}

static void page_wifi(void)
{
    const int e = reseau_etat();
    relever_reseaux();
    MOT_TOUCHE(B_RETOUR, 4, 0, 60, 26, MOT_7, 18, 9, GAUCHE, "Retour|page", CLAIR, M_RETOUR);
    if (zone(cle(W_DECOR, 80), sig_texte(sig(e, U.nb_aps), reseau_texte())))
    {
        const bool attend = wifi_bouge(e), alerte = e == WIFI_ECHEC;
        const vue_t V = place_neuve(BAS, 64, 0, 120, 25), T = vue_teinte(&V, attend || alerte ? AMBRE : ENCRE);
        char t[32];
        if (e == WIFI_CONNECTE)
            snprintf(t, sizeof(t), "%d %s", U.nb_aps, dire(U.nb_aps > 1 ? "réseaux" : "réseau"));
        const int w = lib(&T, PX(124), PX(9), e == WIFI_CONNECTE && U.nb_aps ? t : dire_pour(reseau_texte(), "réseau"), attend || alerte ? BLANC : GRIS_MOT, MILIEU);
        if (attend)
            dessous_attend(&V, PX(124) - w / 2, PX(124) + w / 2, PX(20.5));
    }
    MOT_TOUCHE(B_CHERCHER, 184, 0, 68, 26, MOT_7, 248, 9, DROITE, "Chercher", CLAIR, M_NU);

    const int nb = U.nb_aps, pas = nb > 3 ? 24 : 32, h = nb > 3 ? 23 : 28, dy = nb > 3 ? 6 : 9, la = rang_rejoint();
    if (!nb && e != WIFI_CONNECTE && zone(cle(W_DECOR, 81), 1))
    {
        const vue_t V = place_neuve(BAS, 4, RESEAUX_Y, 248, 28);
        lib(&V, PX(14), PX(RESEAUX_Y + 11), dire("Les réseaux ouverts, ou réglés dans la console"), FAIBLE, GAUCHE);
    }
    for (int i = 0; i < nb; i++)
    {
        const point_acces_t *ap = &U.aps[i];
        const int y = RESEAUX_Y + i * pas, force = force_vue(ap);
        ajouter(W_AP, i, 4, y, 248, h);
        const bool f = focus(W_AP, i), joint = i == la, vif = f || joint, cle_ = ap->securite != 0;
        if (!zone(cle(W_AP, i), sig_texte(sig(sig(sig(sig(sig(i, force), cle_), f), joint), y), ap->ssid)))
            continue;
        const vue_t V = place_neuve(BAS, 4, y, 248, h), R = vue_teinte(&V, ROSE), F = vue_gras(&R, PART(0.6));
        if (f)
            croix_cadre(&V, 4, y, 248, h);
        char t[33];
        snprintf(t, sizeof(t), "%s", ap->ssid);
        const int taille = tenir(t, sizeof(t), 140), w = mot(&V, taille, PX(14), PX(y + dy + (taille == MOT_7)), t, vif ? BLANC : CLAIR, GAUCHE);
        if (joint)
            ligne(&F, PX(14), PX(y + dy + 13.5), PX(14) + w, PX(y + dy + 13.5), BLANC);
        lib(&V, PX(204), PX(y + dy + 2), dire(joint ? "Rejoint" : cle_ ? "Clé" : "Ouvert"), joint ? BLANC : GRIS_MOT, DROITE);
        for (int b = 0; b < 3; b++)
        {
            pt_t P[24];
            trait(&V, P, arc(P, PX(228), PX(y + dy + 13), PX(4 + b * 4), PX(4 + b * 4), -TOUR(0.125), TOUR(0.125), 0), b < force ? (vif ? BLANC : CLAIR) : ETEINT);
        }
    }
    MOT_TOUCHE(B_WFC, 4, 130, 160, 28, MOT_7, 14, 140, GAUCHE, "Réglages Wi-Fi de la console", GRIS_MOT, M_NU);
    MOT_TOUCHE(B_COUPER, 196, 130, 56, 28, MOT_7, 224, 140, MILIEU, "Éteindre", GRIS_MOT, M_NU);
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

// --- L'écran du haut --------------------------------------------------------------------------------------------------------------

// L'instant d'un dessin : celui du morceau en lecture, l'horloge pendant qu'on attend, toujours le même au repos.
static uint32_t temps_reseau(bool attend)
{
    return seq_joue() ? MUSIQUE.position : attend ? MUSIQUE.horloge : 0;
}

// La session du Mac : le téléphone à ficelle. Il pend tant que le Wi-Fi n'est pas là, se tend quand il l'est, et vibre quand un message
// MIDI passe, dans un sens ou dans l'autre. Le mot dit pourquoi on ne se parle pas.
static void dessin_midi(void)
{
    static struct { uint32_t messages, quand; bool su; } VU;
    if (haut_attend())
        return;
    const int e = reseau_etat(), cas = cas_session(), lien = e != WIFI_CONNECTE ? 0 : cas == S_OUVERTE || cas == S_SYNCHRO ? 2 : 1;
    const bool attend = wifi_bouge(e) || (lien == 1 && cas == S_INVITE);
    uint32_t recus, envoyes, hr, he;
    seq_compteurs(&recus, &envoyes, &hr, &he);
    if (recus + envoyes != VU.messages)
    {
        VU.quand = MUSIQUE.horloge;
        VU.su = VU.messages != 0 || recus + envoyes == 1;       // (la première fois qu'on regarde : ils sont vieux)
        VU.messages = recus + envoyes;
    }
    const uint32_t age = MUSIQUE.horloge - VU.quand;
    const int force = lien == 2 && VU.su && age < PAS(8) ? decroit((int)age / 2) : lien == 1 && attend ? 80 : 0;
    // (deux tours en cinq pas : à dix images par seconde, on le voit battre)
    const fil_t F = { .temps = attend ? MUSIQUE.horloge : REPOS_FICELLE, .vibre = (int16_t)(force * (sinus((int)(MUSIQUE.horloge * 102)) >> 6) / 256),
                      .mot = lien == 2 ? NULL : dire(lien ? SESSIONS[cas].haut : e == WIFI_ETEINT ? "Pas de Mac" : reseau_texte()) };
    const etat_t E = { .v = { (int16_t)lien }, .actif = -1, .piste = -1, .plus = &F };
    if (haut_du(dessin_ficelle, &E, sig_texte(e, F.mot ? F.mot : ""), attend || force))
        haut_dessin(dessin_ficelle, &E);
}

// Le Wi-Fi rejoint, la bande dit ce qui aide à comprendre une panne : l'adresse de la DS, le nom de la session du Mac (ou où en est son
// horloge, si on la suit), le dernier message MIDI, combien il en est passé, combien le Mac ou la radio en ont refusé.
static void bande_midi(void)
{
    static struct { uint32_t recus, envoyes, refus; midi_vu_t j; int nj, marge, ecart; bool horloge; } B;
    const uint32_t ip = reseau_ip();
    if (!ip)
    {
        bande_morceau();
        return;
    }
    if (releve_frais())
    {
        uint32_t hr, he;
        paquets_t pq;
        seq_compteurs(&B.recus, &B.envoyes, &hr, &he);
        reseau_paquets(&pq);
        B.refus = pq.echecs + pq.rejetes;
        B.nj = seq_journal(&B.j, 1);
        B.horloge = seq_horloge_recue();
        B.marge = seq_horloge_marge_ms();
        B.ecart = seq_horloge_ecart_us() / 100;
    }
    const rtp_t *r = reseau_rtp();
    const char *mac = r->etat == RTP_CONNECTE ? r->nom_distant : "";
    uint32_t sg = sig(sig(sig(sig(ip, B.recus), B.envoyes), B.refus), P->horloge ? sig(sig(B.horloge, B.marge), B.marge < 0 ? B.ecart : 0) : 9);
    if (B.nj)
        sg = sig(sg, (uint32_t)B.j.msg[0] << 24 | (uint32_t)(B.j.msg[1] << 16 | B.j.msg[2] << 8 | B.j.envoye << 4 | B.j.len));
    if (!zone(cle(W_DECOR, 102), sig_texte(sig(sg, r->etat == RTP_CONNECTE), mac)))
        return;
    const vue_t V = place_neuve(HAUT, 0, 145, LARGEUR, 30), A = vue_teinte(&V, AMBRE);
    char t[48], l[40];
    const int y1 = PX(BANDE_Y + 2), y2 = PX(BANDE_Y + 16);
    texte_ip(ip, l, sizeof(l));
    lib(&V, PX(G_HAUT) + lib(&V, PX(G_HAUT), y1, "DS", FAIBLE, GAUCHE) + PX(5), y1, l, CLAIR, GAUCHE);
    if (P->horloge)
    {
        if (B.marge >= 0)
            snprintf(t, sizeof(t), "%s +%d MS", dire("Horloge"), B.marge);
        else if (B.horloge)
            snprintf(t, sizeof(t), "%s %d.%d MS", dire("Horloge"), B.ecart / 10, B.ecart % 10);
        else
            snprintf(t, sizeof(t), "%s", dire("Pas d'horloge"));
        lib(B.horloge ? &V : &A, PX(D_HAUT), y1, t, B.horloge ? CLAIR : BLANC, DROITE);
    }
    else
    {
        snprintf(t, sizeof(t), "%s", mac);
        lib(&V, PX(D_HAUT), y1, serrer(t, sizeof(t), 130), CLAIR, DROITE);
    }
    if (B.nj)
    {
        // « C3 · 100 · can 1 » : C3 · 100 · CH 1 ; « Fin C3 · can 1 » : la note seule
        texte_midi(&B.j, l);
        char *can = strstr(l, "can ");
        const char *de = l + (strncmp(l, "Fin ", 4) ? 0 : 4);
        snprintf(t, sizeof(t), "%s", can ? "" : dire(de));
        if (can)
            snprintf(t, sizeof(t), "%.*sCH %s", (int)(can - de), de, can + 4);
        lib(&V, PX(G_HAUT) + lib(&V, PX(G_HAUT), y2, dire(B.j.envoye ? "ENVOI|MIDI" : "REÇU|MIDI"), FAIBLE, GAUCHE) + PX(5), y2, t, CLAIR, GAUCHE);
    }
    else
        lib(&V, PX(G_HAUT), y2, dire(r->etat == RTP_CONNECTE ? "Aucun message MIDI" : "Mac : Configuration audio et MIDI › Réseau"), FAIBLE, GAUCHE);
    if (B.refus)
    {
        snprintf(t, sizeof(t), "%lu %s", (unsigned long)B.refus, dire("refusés"));
        lib(&A, PX(D_HAUT), y2, t, BLANC, DROITE);
    }
    else if (B.nj)
    {
        snprintf(t, sizeof(t), "%lu %s · %lu %s", (unsigned long)B.envoyes, dire("ENVOI|MIDI"), (unsigned long)B.recus, dire("REÇU|MIDI"));
        lib(&V, PX(D_HAUT), y2, t, FAIBLE, DROITE);
    }
}

static void haut_midi(void)
{
    dessin_midi();
    bande_midi();
}

// Le réseau dont le clavier écrit la clé. Aucun, toujours : la DS prend les clés dans les réglages de la console, elle n'en tape pas. Le
// jour où elle le ferait, son dessin est prêt.
static int cle_de = -1;
#ifdef ESSAI_HOTE
void ui_essai_cle(int ap) { cle_de = ap; }
int ui_essai_focus(void) { return U.focus; }
#endif

// Les réseaux : des coquillages. `cle_` : le clavier écrit la clé de l'un d'eux.
static void dessin_reseaux(bool cle_)
{
    if (haut_attend())
        return;
    const int e = reseau_etat();
    relever_reseaux();
    const bool cherche = !cle_ && wifi_bouge(e), eteint = !cle_ && (e == WIFI_ETEINT || e == WIFI_VEILLE || e == WIFI_ENSEMBLE);
    plage_t Q = { .temps = temps_reseau(cherche), .choisi = -1, .rejoint = cle_ ? -1 : (int8_t)rang_rejoint(), .cherche = cherche, .eteint = eteint, .titre = "WI-FI" };
    uint32_t s = 0;
    for (int i = 0; i < U.nb_aps && i < NB_RESEAUX && !eteint; i++)
    {
        const point_acces_t *ap = &U.aps[i];
        Q.C[Q.nb++] = (coquillage_t){ (uint8_t)force_vue(ap), ap->securite == 0 };
        s = sig_texte(sig(sig(s, force_vue(ap)), ap->securite), ap->ssid);
        if (cle_ ? i == cle_de : U.focus_haut == cle(W_AP, i))
            Q.choisi = (int8_t)i;
    }
    char dit_[24];
    if (Q.choisi >= 0)
    {
        const point_acces_t *ap = &U.aps[Q.choisi];
        Q.titre = ap->ssid;
        Q.dit = Q.choisi == Q.rejoint ? dire("Rejoint") : cle_ ? dire("Fermé|réseau") : dire(ap->securite ? "Clé connue" : "Ouvert");
    }
    else if (!cle_ && e == WIFI_CONNECTE)
    {   // (rejoint avant qu'on cherche : la liste ne l'a pas)
        Q.titre = reseau_rejoint();
        Q.dit = dire("Rejoint");
        if (!Q.nb)
        {
            Q.C[Q.nb++] = (coquillage_t){ 3, C->wifi == 2 };
            Q.rejoint = 0;
        }
    }
    else if (cherche || eteint || e == WIFI_ECHEC)
        Q.dit = dire_pour(reseau_texte(), "réseau");
    s = sig_texte(sig_texte(sig(sig(sig(sig(s, Q.nb), e), Q.choisi), Q.rejoint), Q.titre), Q.dit ? Q.dit : "");
    const etat_t E = { .actif = -1, .piste = -1, .cachette = cherche ? 0 : (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_coquillages, &E, s, cherche || seq_joue()))
    {
        if (!Q.dit)
        {
            snprintf(dit_, sizeof(dit_), "%d %s", Q.nb, dire("trouvés"));
            Q.dit = Q.nb ? dit_ : dire("Aucun trouvé");
        }
        haut_dessin(dessin_coquillages, &E);
    }
}

static void haut_wifi(void)
{
    dessin_reseaux(false);
    bande_midi();
}

// Le clavier, quand il écrit la clé d'un réseau : son coquillage, fermé. Sinon, ce qu'il montrait avant sa fiche (P13).
static void haut_cle(void)
{
    if (cle_de < 0)
    {
        if (live()) haut_live(); else haut_connexion();
        return;
    }
    dessin_reseaux(true);
    if (zone(cle(W_DECOR, 102), 1))
        place_neuve(HAUT, 0, 145, LARGEUR, 30);
}
