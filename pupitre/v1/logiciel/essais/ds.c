// Le Pupitre et la DS, sans la carte ni la DS : ./ds [graine] [dossier des images]. La carte est son vrai cœur (pont, ligne, session, pages),
// mené comme par pupitre.ino et radio.cpp ; en face, le vrai MIDI réseau et le vrai séquenceur de la DS (en_face.c). Entre les deux, un air
// qui perd, double, retarde et se coupe. Le temps est simulé : une heure de jeu tient en quelques secondes.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "../pupitre/src/coeur/pages.h"
#include "en_face.h"

static int controles, echecs;
#define VRAI(c, ...) do { controles++; if (!(c) && echecs++ < 25) { printf("  ÉCHEC %s:%d ", __func__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)
static uint32_t alea = 1;
static uint32_t h(void) { alea ^= alea << 13; alea ^= alea >> 17; alea ^= alea << 5; return alea; }
static int au_hasard(int n) { return (int)(h() % (uint32_t)n); }

// --- L'air, le câble, la maison : des trames qui arrivent un peu plus tard
enum { VERS_CARTE_AIR, VERS_CARTE_CABLE, VERS_CARTE_MAISON, VERS_DS, VERS_MAC, VERS_BOX };
typedef struct { uint32_t quand; int ou, n; uint8_t t[PONT_TRAME]; } trame_t;
#define EN_ROUTE 600
static trame_t route[EN_ROUTE]; static int nr_;
static uint32_t MS;
static struct { int pertes, doubles, desordre, retard; bool coupe; } air;      // en pour cent ; le retard au plus, en ms
static bool cable_mis, mac_a_la_maison;
static int de_nous;                     // les paquets que la carte elle-même envoie aux deux ports de la DS

static void poster(int ou, const uint8_t *t, int n, uint32_t dans)
{
    if (nr_ >= EN_ROUTE || n > PONT_TRAME) { VRAI(false, "trop de trames en route"); return; }
    trame_t *r = &route[nr_++]; r->quand = MS + dans; r->ou = ou; r->n = n; memcpy(r->t, t, (size_t)n);
}
static void par_l_air(int ou, const uint8_t *t, int n)
{
    static uint32_t derniere[2];            // dans l'ordre, sauf quand on veut du désordre
    if (air.coupe || au_hasard(100) < air.pertes) return;
    uint32_t d = 1 + (uint32_t)au_hasard(air.retard + 1), *avant = &derniere[ou == VERS_DS]; if ((int32_t)(*avant - (MS + d)) > 0 && *avant - MS < 20) d = *avant - MS; *avant = MS + d; poster(ou, t, n, d + (au_hasard(100) < air.desordre ? (uint32_t)au_hasard(40) : 0)); if (au_hasard(100) < air.doubles) poster(ou, t, n, d + (uint32_t)au_hasard(60));
}

// --- La carte, menée comme par pupitre.ino et radio.cpp
static const uint8_t MOI[6] = { 0xA0, 0x85, 0xE3, 0x11, 0x22, 0x33 }, MM[6] = { 0xA0, 0x85, 0xE3, 0x11, 0x22, 0x32 }, DS1[6] = { 0x00, 0x1B, 0xEA, 1, 2, 3 }, MACC[6] = { 0xA2, 0x85, 0xE3, 0x11, 0x22, 0x34 }, MW[6] = { 0x3C, 0x06, 0x30, 5, 5, 5 }, BOX[6] = { 0xB0, 0x5C, 0xDA, 1, 1, 1 };
static pages_t P; static pont_t N; static mains_t G; static machine_t *DS, *MAC;
static bool allumee, app_la; static uint32_t app_ms;
static void vers_l_air(const uint8_t *t, int n) { if (t[12] == 8 && !t[13] && t[23] == 17 && t[36] == 0x13 && (t[37] == 0x8C || t[37] == 0x8D) && !memcmp(t + 6, MOI, 6)) de_nous++; par_l_air(VERS_DS, t, n); }
static void carte_recoit(int cote, const uint8_t *t, int n)
{
    static uint8_t r[PONT_TRAME]; int nr; if (!allumee) return;
    const int ou = pont_trame(&N, cote, t, n, MS, MS * 1000, r, &nr);
    if (ou == PONT_CABLE && cable_mis) poster(VERS_MAC, t, n, 1);
    if (ou == PONT_AIR) vers_l_air(t, n);
    if (!nr) return;
    if (ou == PONT_R_MAISON) poster(r[0] & 1 || !memcmp(r, MW, 6) ? VERS_MAC : VERS_BOX, r, nr, 1);
    if (ou == PONT_R_MAISON && (r[0] & 1)) poster(VERS_BOX, r, nr, 1);
    if (ou != PONT_R_MAISON && cote == COTE_CABLE && cable_mis) poster(VERS_MAC, r, nr, 1);
    if (ou != PONT_R_MAISON && cote != COTE_CABLE) vers_l_air(r, nr);
}
static void tache_mains(void)
{
    static uint8_t t[LIGNE_TRAME + 8]; uint8_t m[3]; geste_t g; while (mains_geste(&G, &g)) pages_geste(&P, &g, MS);
    P.mac = cable_mis; N.ligne.app = P.app; N.ligne.cable = P.mac; memset(t + LIGNE_TRAME, 0xA5, 8);
    const int n = ligne_tic(&N, &P.son, MS, t); VRAI(n >= 0 && n <= LIGNE_TRAME && t[LIGNE_TRAME] == 0xA5, "une trame de %d octets", n);
    pages_ds(&P, ligne_ouverte(&N.ligne), MS); if (n) vers_l_air(t, n);
    P.radio = RADIO_ALLUMEE; pages_tic(&P, MS); while (pages_midi(&P, m)) { }
}
static void tache_pont(void)
{
    uint8_t t[128]; int n; while ((n = pont_ping(&N, MS, MS * 1000, t)) > 0) vers_l_air(t, n);
    if ((n = ligne_sonder(&N, MS, t)) > 0) { VRAI(!memcmp(t + 6, MM, 6), "la sonde part en notre nom"); poster(VERS_MAC, t, n, 1); poster(VERS_BOX, t, n, 1); }
    const int aid = pont_chasser(&N, MS); if (aid) { pont_part(&N, DS1, 8, MS); machine_branche(DS, true, MS); pont_arrive(&N, DS1, 1, MS); }
}
/** La carte s'allume : neuve, ou avec ce qu'elle avait retenu. */
static void allumer(const connu_t *connus, const uint8_t *valeurs)
{
    reglages_t r; reglages_defaut(&r); r.appris_fait = 1; r.reseau = 1; mains_init(&G, &r.appris); pont_init(&N, MOI, connus, connus ? PONT_CONNUS : 0); pages_init(&P, &r, &G, &N, MS); if (valeurs) memcpy(P.son.v, valeurs, NB_SONS_D_AVANT); allumee = true;
}
static void box_repond(const uint8_t *t, int n);

static uint32_t simule;
static void avancer(uint32_t ms)
{
    simule += ms;
    for (uint32_t k = 0; k < ms; k++)
    {
        MS++;
        for (int i = 0; i < nr_;)
        {
            if ((int32_t)(route[i].quand - MS) > 0) { i++; continue; }
            static trame_t r; r = route[i]; memmove(&route[i], &route[i + 1], sizeof(trame_t) * (size_t)(--nr_ - i));
            switch (r.ou)
            {
                case VERS_CARTE_AIR: carte_recoit(COTE_AIR, r.t, r.n); break;
                case VERS_CARTE_CABLE: if (cable_mis) carte_recoit(COTE_CABLE, r.t, r.n); break;
                case VERS_CARTE_MAISON: if (N.maison) carte_recoit(COTE_MAISON, r.t, r.n); break;
                case VERS_DS: machine_recevoir(DS, r.t, r.n); break;
                case VERS_MAC: if (MAC) machine_recevoir(MAC, r.t, r.n); break;
                default: box_repond(r.t, r.n); break;
            }
        }
        if (allumee && MS % 2 == 0) { if (app_la && MS - app_ms >= 1000) { dialogue_t d; memset(&d, 0, sizeof(d)); app_ms = MS; pages_app(&P, DIT_BONJOUR, &d, MS); } tache_mains(); }
        if (allumee && MS % 5 == 0) tache_pont();
        if (MS * 3 / 50 != (MS - 1) * 3 / 50) machine_tic(DS, MS);      // soixante images par seconde
        if (MAC && MS % 5 == 0) machine_tic(MAC, MS);
    }
}
/** Attendre que ce soit vrai ; rend le temps qu'il a fallu, ou −1. */
#define ATTENDRE(c, max) ({ const uint32_t d_ = MS; while (!(c) && MS - d_ < (max)) avancer(1); (c) ? (int)(MS - d_) : -1; })

// --- Les fils
static void fil_ds(const uint8_t *t, int n) { par_l_air(VERS_CARTE_AIR, t, n); }
static void fil_mac(const uint8_t *t, int n)
{
    if (!mac_a_la_maison) { if (cable_mis) poster(VERS_CARTE_CABLE, t, n, 1); return; }
    if ((t[0] & 1) || !memcmp(t, MM, 6)) poster(VERS_CARTE_MAISON, t, n, 1);
}
// La box : elle donne .77 à la DS (qu'elle connaît sous l'adresse radio de la carte), et répond à « qui est .1 ? ».
static void box_repond(const uint8_t *t, int n)
{
    const uint8_t ici[4] = { 192, 168, 1, 1 }; static uint8_t r[700]; (void)n;
    if (t[12] == 8 && t[13] == 6) { if (t[21] != 1 || memcmp(t + 38, ici, 4)) return; memset(r, 0, 60); memcpy(r, t + 6, 6); memcpy(r + 6, BOX, 6); memcpy(r + 12, t + 12, 8); r[21] = 2; memcpy(r + 22, BOX, 6); memcpy(r + 28, ici, 4); memcpy(r + 32, t + 22, 10); poster(VERS_CARTE_MAISON, r, 60, 2); return; }
    if (t[12] != 8 || t[13] || t[23] != 17 || t[37] != 67) return;
    int s = 0; const uint8_t *d = t + 42; for (int k = 240; k < 300 && d[k] != 255; k += 2 + d[k + 1]) if (d[k] == 53) s = d[k + 2];
    uint8_t *q = r + 14, *u = r + 34, *o = r + 42; memset(r, 0, 400); memset(r, 255, 6); memcpy(r + 6, BOX, 6); r[12] = 8; q[0] = 0x45; q[3] = 72; q[2] = 1; q[8] = 64; q[9] = 17; memcpy(q + 12, ici, 4); memset(q + 16, 255, 4); uint32_t c = 0; for (int i = 0; i < 20; i += 2) c += (uint32_t)(q[i] << 8 | q[i + 1]); while (c >> 16) c = (c & 65535) + (c >> 16); c = ~c; q[10] = (uint8_t)(c >> 8); q[11] = (uint8_t)c;
    u[1] = 67; u[3] = 68; u[4] = 1; u[5] = 52; memcpy(o, d, 240); o[0] = 2; const uint8_t elle[4] = { 192, 168, 1, 77 }; memcpy(o + 16, elle, 4); const uint8_t O[] = { 53, 1, (uint8_t)(s == 1 ? 2 : 5), 54, 4, 192, 168, 1, 1, 1, 4, 255, 255, 255, 0, 3, 4, 192, 168, 1, 1, 6, 4, 192, 168, 1, 1, 255 }; memcpy(o + 240, O, sizeof(O));
    c = 17 + 308; for (int i = 0; i < 8; i += 2) c += (uint32_t)(q[12 + i] << 8 | q[13 + i]); for (int i = 0; i < 308; i += 2) c += (uint32_t)(u[i] << 8 | u[i + 1]); while (c >> 16) c = (c & 65535) + (c >> 16); c = ~c & 65535; u[6] = (uint8_t)(c >> 8); u[7] = (uint8_t)c; poster(VERS_CARTE_MAISON, r, 42 + 300, 2);
}

// --- Les mains
static void geste(int quoi, int m, int c) { const geste_t g = { (uint8_t)quoi, (uint8_t)m, (int8_t)c }; pages_geste(&P, &g, MS); }
static void crans(int m, int combien, uint32_t ecart) { for (int i = 0; i < abs(combien); i++) { geste(GESTE_TOURNE, m, combien > 0 ? 1 : -1); avancer(ecart); } }
static bool reglable(int k) { return k != S_TIMBRE && (P.son.connus >> k & 1) && (P.son.bras != BRAS_BATTERIE || k >= S_DU_MORCEAU); }
static int un_reglage(void) { int k; do k = au_hasard(NB_SONS); while (!reglable(k)); return k; }
/** Aller à la page qui a ce réglage, par les gestes de la main, et rendre sa molette ; −1 : aucune ne l'a. */
static int aller(int k)
{
    for (int p = 0; p <= NB_PAGES_DS; p++)
    {
        avancer(2);
        for (int m = 0; m < 4; m++) if (regle_ds(&P.dessin, m) == REGLE_VERS)       // le bateau : ce qu'il emmène, puis libre ou calé
        {
            for (int i = 0; i < 4; i++) if (VERS[i] == k) while (P.son.vers != i) crans(3, P.son.vers < i ? 1 : -1, 2);
            if ((k == S_LFO_TEMPO && !P.son.v[S_LFO_TEMPO]) || (k == S_LFO_VITESSE && P.son.v[S_LFO_TEMPO])) { geste(GESTE_APPUIE, 1, 0); avancer(20); geste(GESTE_LACHE, 1, 0); avancer(2); }
        }
        for (int m = 0; m < 4; m++) if (regle_ds(&P.dessin, m) == k) return m;
        geste(GESTE_TOURNE, TAKO, 1);
    }
    return -1;
}
static int borne_(int k, int v) { return v < SONS[k].bas ? SONS[k].bas : v > SONS[k].haut ? SONS[k].haut : v; }
static bool pareils(int bras) { for (int k = 0; k < NB_SONS; k++) if (reglable(k) && (P.son.su >> k & 1) && ds_valeur(bras, k) != P.son.v[k]) return false; return true; }
static uint32_t dits_attendus; static int la_rom;

static const uint8_t AU_CABLE[4] = { 192, 168, 4, 2 }, A_LA_MAISON[4] = { 192, 168, 1, 35 };
/** Un départ : la carte sur un chargeur, la DS entrée, qui appelle le Mac à cette adresse. */
static void depart(const uint8_t *mac_ip, int port, bool maison)
{
    if (DS) machine_libre(DS);
    if (MAC) machine_libre(MAC);
    MAC = NULL; nr_ = 0; memset(&air, 0, sizeof(air)); air.retard = 3; cable_mis = mac_a_la_maison = app_la = false; de_nous = 0; MS += 1000; allumer(NULL, NULL); DS = ds_neuve(DS1, mac_ip, port, fil_ds); ds_bras(0);
    pont_arrive(&N, DS1, 1, MS); pont_accepter(&N, pont_frappe(&N, false), MS); if (maison) { pont_maison(&N, true, MM); N.presents[0].chasse = 0; } machine_branche(DS, true, MS); avancer(3100);
}
static void le_mac(bool maison, bool session) { mac_a_la_maison = maison; if (MAC) machine_libre(MAC); MAC = mac_neuf(maison ? MW : MACC, session, fil_mac); if (maison) machine_adresse(MAC, A_LA_MAISON); else { cable_mis = true; machine_branche(MAC, true, MS); } }
#define CONFIG_INTACTE(ip, port) do { uint8_t c_[4]; int p_; mac_au_reglage(DS, c_, &p_); VRAI(!memcmp(c_, ip, 4) && p_ == (port), "la DS a oublié l'adresse du Mac : %d.%d.%d.%d:%d", c_[0], c_[1], c_[2], c_[3], p_); } while (0)

// --- Un chargeur, la DS, et c'est tout : quelle que soit l'adresse du Mac dans ses réglages
static void essai_chargeur(void)
{
    const struct { uint8_t ip[4]; int port; } CAS[] = { { { 192, 168, 4, 2 }, 5004 }, { { 192, 168, 1, 10 }, 5004 }, { { 192, 168, 1, 35 }, 5006 }, { { 192, 168, 4, 1 }, 5004 }, { { 10, 0, 0, 7 }, 5004 }, { { 192, 168, 4, 200 }, 5004 } };
    for (unsigned c = 0; c < sizeof(CAS) / sizeof(CAS[0]); c++)
    {
        depart(CAS[c].ip, CAS[c].port, false); const int t = ATTENDRE(en_ligne(DS) && P.ds, 5000);
        VRAI(t == 0 && !strcmp(avec_qui(DS), "Pupitre") && invitations(DS) == 2, "%d.%d.%d.%d : en ligne après %d ms, %d appels, avec « %s »", CAS[c].ip[0], CAS[c].ip[1], CAS[c].ip[2], CAS[c].ip[3], t, invitations(DS), avec_qui(DS)); CONFIG_INTACTE(CAS[c].ip, CAS[c].port);
        // les neuf réglages, sur le bras montré à la DS, et sur lui seul
        for (int bras = 0; bras < 4; bras++)
        {
            ds_bras(bras); avancer(100); int avant[4][NB_SONS]; for (int b = 0; b < 4; b++) for (int k = 0; k < NB_SONS; k++) avant[b][k] = ds_valeur(b, k);
            for (int k = 0; k < NB_SONS; k++) { if (!reglable(k)) { VRAI(k == S_TIMBRE || aller(k) < 0, "%s : cette DS ne le comprend pas", SONS[k].nom); continue; } const int m = aller(k), v = P.son.v[k], sens = v > (SONS[k].bas + SONS[k].haut) / 2 ? -1 : 1; VRAI(m >= 0, "%s n'est sous aucune molette", SONS[k].nom); if (m < 0) continue; crans(m, 5 * sens, 90); VRAI(P.son.v[k] == borne_(k, v + 5 * sens), "%s, doucement : un cran vaut un (%d, %d)", SONS[k].nom, v, P.son.v[k]); }
            avancer(200); VRAI(P.son.connus == dits_attendus, "cette DS en comprend %x, pas %x", P.son.connus, dits_attendus); for (int k = 0; k < NB_SONS; k++) if (reglable(k)) VRAI(ds_valeur(bras, k) == P.son.v[k], "bras %d, %s : %d ici, %d là-bas", bras, SONS[k].nom, P.son.v[k], ds_valeur(bras, k)); for (int b = 0; b < 4; b++) for (int k = 0; b != bras && k < S_TIMBRE; k++) VRAI(ds_valeur(b, k) == avant[b][k], "le bras %d n'est pas montré", b);
        }
        ds_bras(4); avancer(100); const int av = ds_valeur(3, S_COUPURE); for (int i = 0; i < 24; i++) { crans(au_hasard(4), 2, 20); if (i % 4 == 3) crans(TAKO, 1, 20); } avancer(200); VRAI(ds_valeur(3, S_COUPURE) == av, "la batterie ne se règle pas encore ainsi"); ds_bras(0);
    }
    // dix minutes sans y toucher, puis dix minutes de musique : la ligne tient, sans une coupure
    depart(AU_CABLE, 5004, false); avancer(600000); VRAI(en_ligne(DS) && ouvertures(DS) == 1 && P.ds, "dix minutes de silence : %d ouvertures", ouvertures(DS)); ds_joue(DS, true); avancer(600000); VRAI(en_ligne(DS) && ouvertures(DS) == 1, "dix minutes de musique : %d ouvertures", ouvertures(DS));
    // elle s'endort : la page s'en va tout de suite ; elle se réveille : la page revient
    ds_veille(DS); int t = ATTENDRE(!P.ds, 2000); VRAI(t >= 0 && t < 50, "elle s'endort : la page s'en va en %d ms", t); avancer(5000); machine_redemarre(DS, MS); t = ATTENDRE(P.ds, 5000); VRAI(t >= 0 && t < 200, "elle se réveille : de retour en %d ms", t);
}

// --- Ne pas sauter : rien ne part sans un cran ; une molette enfoncée se cale en silence
static void essai_sauts(void)
{
    depart(AU_CABLE, 5004, false); for (int k = 0; k < NB_SONS_D_AVANT; k++) ds_regle(0, k, 30 + 7 * k); int c0 = ds_controles(); avancer(20000); VRAI(ds_controles() == c0 && P.son.su == 0, "rien ne part tout seul"); for (int k = 0; k < NB_SONS_D_AVANT; k++) VRAI(ds_valeur(0, k) == 30 + 7 * k, "la DS garde les siennes");
    // la caler : enfoncée, elle tourne sans rien envoyer ; lâchée, le premier cran part d'où est la DS
    for (int k = 0; k < NB_SONS_D_AVANT; k++) { const int m = aller(k), vise = 30 + 7 * k; avancer(1500); c0 = ds_controles(); geste(GESTE_APPUIE, m, 0); avancer(50); for (int i = 0; i < 128 && P.son.v[k] != vise; i++) crans(m, P.son.v[k] < vise ? 1 : -1, 75); geste(GESTE_LACHE, m, 0); avancer(600); VRAI(ds_valeur(0, k) == vise && ds_controles() == c0, "%s : calée sans un bruit", SONS[k].nom); crans(m, 1, 100); VRAI(ds_valeur(0, k) == vise + 1 && ds_controles() > c0 && ds_controles() <= c0 + 3, "%s : un cran, un seul pas (%d)", SONS[k].nom, ds_valeur(0, k)); }
    // au bout de sa course, et la DS ailleurs : le cran part quand même
    const int m = aller(S_VIBRATO); geste(GESTE_APPUIE, m, 0); for (int i = 0; i < 128 && P.son.v[S_VIBRATO] > 0; i++) crans(m, -1, 10); geste(GESTE_LACHE, m, 0); avancer(100); crans(m, -1, 100); VRAI(ds_valeur(0, S_VIBRATO) == 0, "au bout : %d", ds_valeur(0, S_VIBRATO));
    // vite : toute la course en un tour de main (vingt-quatre crans), et elle ne déborde pas
    crans(m, 24, 15); avancer(100); VRAI(P.son.v[S_VIBRATO] == 127 && ds_valeur(0, S_VIBRATO) == 127, "un tour vif : %d", P.son.v[S_VIBRATO]); crans(m, -3, 15); VRAI(P.son.v[S_VIBRATO] >= 110, "au retour, le premier cran est doux");
    // la DS s'en va et revient : ce qu'elle a changé entre-temps n'est pas écrasé
    ds_veille(DS); avancer(1000); ds_regle(0, S_VIBRATO, 17); machine_redemarre(DS, MS); ATTENDRE(P.ds, 5000); avancer(3000); VRAI(ds_valeur(0, S_VIBRATO) == 17 && !P.son.su, "au retour, rien ne lui est imposé");
    // ce que la carte a retenu, éteinte puis rallumée
    uint8_t v[NB_SONS_D_AVANT]; memcpy(v, P.son.v, sizeof(v)); connu_t connus[PONT_CONNUS]; memcpy(connus, N.connus, sizeof(connus)); allumer(connus, v); VRAI(!memcmp(P.son.v, v, sizeof(v)), "ses valeurs d'hier");
}

// --- La DS dit ses valeurs : tout part de là
static bool d_accord(int bras) { const uint32_t la = bras == BRAS_BATTERIE ? dits_attendus & ~((1u << S_DU_MORCEAU) - 1) : dits_attendus; if (P.son.bras != bras || P.son.su != la) return false; for (int k = 0; k < NB_SONS; k++) if ((la >> k & 1) && P.son.v[k] != ds_valeur(bras, k)) return false; return true; }
static void essai_dit(void)
{
    depart(AU_CABLE, 5004, false); int pire = 0, t = ATTENDRE(d_accord(0), 1000); VRAI(t >= 0 && t < 100 && P.dessin.bras == BRAS_ACCORDS, "à l'ouverture, elle dit tout en %d ms", t); const int mac0 = mac_reglages();
    // changer de bras, tourner un réglage à la main, charger un autre son : le Pupitre le montre aussitôt ; le premier cran part de là
    for (int i = 0; i < 600; i++)
    {
        const int bras = au_hasard(4); ds_bras(bras); if (au_hasard(3)) for (int n = 1 + au_hasard(9); n; n--) { const int q = au_hasard(NB_SONS); ds_regle(bras, q, SONS[q].bas + au_hasard(SONS[q].haut - SONS[q].bas + 1)); } t = ATTENDRE(d_accord(bras) && P.dessin.bras == bras, 1500); VRAI(t >= 0, "le bras %d ne s'est pas dit", bras); pire = t > pire ? t : pire;
        avancer(100); const int k = un_reglage(), sens = au_hasard(2) ? 1 : -1, m = aller(k); avancer(1100); const int v = ds_valeur(bras, k), w = borne_(k, v + sens); VRAI(P.dessin.v[k] == v, "%s : %d à l'écran, %d à la DS", SONS[k].nom, P.dessin.v[k], v); crans(m, sens, 60); VRAI(ds_valeur(bras, k) == w, "%s : de %d à %d au premier cran, attendu %d", SONS[k].nom, v, ds_valeur(bras, k), w); avancer(1100 + (uint32_t)au_hasard(700));      // on ne règle pas la même chose des deux mains dans la même seconde
    }
    VRAI(pire <= 80, "ce qui change sur la DS met %d ms à se voir", pire); printf("  ce qui change sur la DS se voit en %d ms au pire ; 600 premiers crans, aucun saut\n", pire);
    // tourner sans s'arrêter : ce que la DS dit entre-temps ne fait jamais reculer la main
    for (int passe = 0; passe < 40; passe++) { air.retard = passe % 2 ? 40 : 3; air.pertes = passe % 4 > 1 ? 15 : 0; ds_bras(0); avancer(300); const int k = un_reglage(), m = aller(k); ds_regle(0, k, SONS[k].bas); avancer(1100); ATTENDRE(d_accord(0), 8000); if (k == S_LFO_TEMPO) continue; int avant = P.son.v[k], recule = 0; for (int i = 0; i < 110 && P.son.v[k] < SONS[k].haut; i++) { geste(GESTE_TOURNE, m, 1); const int ici = P.son.v[k]; recule += ici <= avant; for (int q = 5 + au_hasard(260); q; q--) { avancer(1); recule += P.son.v[k] != ici; } avant = ici; } VRAI(!recule, "la main a reculé %d fois", recule); }
    // changer de bras en plein geste : le cran de trop ne va jamais au bras suivant
    memset(&air, 0, sizeof(air)); air.retard = 25; for (int i = 0; i < 400; i++) { const int a = au_hasard(4), b = (a + 1 + au_hasard(3)) % 4; ds_bras(a); avancer(200); int k; do k = un_reglage(); while (k >= S_DU_MORCEAU || k == S_LFO_TEMPO || k == S_LFO_VITESSE); const int m = aller(k); if (m < 0) continue; ATTENDRE(d_accord(a), 3000); const int v = ds_valeur(b, k); crans(m, au_hasard(2) ? 6 : -6, 4 + (uint32_t)au_hasard(12)); ds_bras(b); crans(m, 1, (uint32_t)(1 + au_hasard(3))); avancer(60); const int u = ds_valeur(b, k); t = ATTENDRE(d_accord(b), 3000); VRAI(t >= 0, "après le changement, d'accord"); VRAI(abs(u - v) <= 1, "le bras %d a pris les crans du bras %d : %d au lieu de %d", b, a, u, v); }
    // un air mauvais, des deux mains à la fois : au calme, tout le monde est d'accord
    for (int i = 0; i < 60; i++) { air.pertes = 10 + au_hasard(40); air.desordre = au_hasard(30); air.doubles = au_hasard(20); for (int n = 0; n < 12; n++) { if (au_hasard(2)) ds_bras(au_hasard(4)); if (au_hasard(2)) { const int q = au_hasard(NB_SONS); ds_regle(au_hasard(4), q, SONS[q].bas + au_hasard(SONS[q].haut - SONS[q].bas + 1)); } if (P.ds) crans(au_hasard(4), 1 + au_hasard(12), (uint32_t)au_hasard(40)); } ds_bras(i % 4); t = ATTENDRE(P.ds && d_accord(i % 4), 40000); VRAI(t >= 0, "%d %% de pertes : pas d'accord", air.pertes); avancer(2500); ATTENDRE(!P.ds || d_accord(i % 4), 40000); avancer(2500); VRAI(!P.ds || air.pertes > 30 || d_accord(i % 4), "et ils le restent, une fois l'air vidé de ce qui traînait"); }
    // la batterie : son nom, et rien à tourner ; un projet à un seul instrument : ses quatre bras ont le même son
    memset(&air, 0, sizeof(air)); air.retard = 3; ds_bras(4); avancer(200); VRAI(P.son.bras == BRAS_BATTERIE && P.dessin.bras == BRAS_BATTERIE, "la batterie"); VRAI(P.son.su == (dits_attendus & ~((1u << S_DU_MORCEAU) - 1)), "de la batterie, l'écho seulement"); while (P.dessin.page != DS_IRIS) crans(TAKO, 1, 20); const int c0 = ds_controles(); for (int i = 0; i < 20; i++) crans(au_hasard(4), 1, 20); avancer(500); VRAI(ds_controles() == c0 && P.dessin.actif < 0, "rien ne part vers la batterie");
    if (la_rom == ROM_NEUVE) { const int t0 = ds_valeur(4, S_ECHO_TEMPS), m = aller(S_ECHO_TEMPS); crans(m, t0 > 8 ? -2 : 2, 90); crans(aller(S_ECHO_RETOUR), 1, 90); avancer(200); VRAI(ds_valeur(4, S_ECHO_TEMPS) == t0 + (t0 > 8 ? -2 : 2) && d_accord(4), "l'écho se règle aussi devant la batterie"); } ds_solo(true); ds_bras(2); avancer(100); for (int k = 0; k < NB_SONS; k++) if (reglable(k)) VRAI(P.son.v[k] == ds_valeur(0, k), "un seul instrument"); crans(aller(S_RESO), P.son.v[S_RESO] > 60 ? -3 : 3, 90); avancer(100); VRAI(P.son.v[S_RESO] == ds_valeur(0, S_RESO), "et il se règle de n'importe quel bras"); ds_solo(false);
    // elle se tait (une console qui devient miroir) : on ne sait plus, sans rien inventer ; elle reparle : tout revient
    ds_bras(1); avancer(200); uint8_t v[NB_SONS]; memcpy(v, P.son.v, sizeof(v)); ds_rom(ROM_D_AVANT); avancer(SON_SILENCE + 1500); VRAI(P.ds && P.son.bras == BRAS_INCONNU && !P.son.su && !memcmp(v, P.son.v, sizeof(v)), "elle se tait : en gris"); ds_rom(la_rom); avancer(200); VRAI(d_accord(1), "elle reparle");
    // avec un Mac au bout, elle n'en dit pas un mot
    le_mac(false, true); ATTENDRE(en_ligne(MAC) && en_ligne(DS), 20000); avancer(5000); ds_bras(3); ds_regle(3, 2, 99); avancer(20000); VRAI(en_ligne(MAC) && mac_reglages() == mac0, "le Mac a reçu %d réglages", mac_reglages() - mac0);
}

// --- Un air mauvais : à la fin, la DS a toujours la dernière valeur
static void essai_air(void)
{
    const struct { int pertes, doubles, desordre; } A[] = { { 5, 0, 0 }, { 20, 20, 20 }, { 40, 10, 30 } }; int pire = 0;
    for (int a = 0; a < 3; a++)
    {
        depart(AU_CABLE, 5004, false); air.pertes = A[a].pertes; air.doubles = A[a].doubles; air.desordre = A[a].desordre; ds_joue(DS, true);
        for (int tour = 0; tour < 120; tour++)
        {
            const int o = ouvertures(DS); if (!P.ds) { VRAI(ATTENDRE(P.ds && en_ligne(DS), 120000) >= 0, "elle ne revient pas (%d %% de pertes)", air.pertes); continue; }
            const int k = un_reglage(), m = aller(k); crans(m, au_hasard(2) ? 1 + au_hasard(25) : -1 - au_hasard(25), 5 + (uint32_t)au_hasard(60)); const int t = ATTENDRE(pareils(0), 20000); const int sur_ = ATTENDRE(!P.son.a_dire, 20000); if (ouvertures(DS) != o || !P.ds) continue;
            VRAI(t >= 0 && sur_ >= 0 && pareils(0), "%d %% de pertes : %s %d ici, %d là-bas", air.pertes, SONS[k].nom, P.son.v[k], ds_valeur(0, k)); pire = t > pire ? t : pire; avancer((uint32_t)au_hasard(1500));
            // plusieurs à la fois, l'air coupé au premier cran : c'est la valeur de la main qui arrive, pas celle de la DS qui revient
            int q[3], veut[3]; const int o2 = ouvertures(DS); for (int i = 0; i < 3; i++) { q[i] = un_reglage(); son_tourner(&P.son, q[i], P.son.v[q[i]] > (SONS[q[i]].bas + SONS[q[i]].haut) / 2 ? -3 : 3, false, MS); veut[i] = P.son.v[q[i]]; for (int j = 0; j < i; j++) if (q[j] == q[i]) veut[j] = veut[i]; air.coupe = true; avancer(4); air.coupe = false; avancer((uint32_t)au_hasard(300)); }
            ATTENDRE(!P.son.a_dire, 20000); if (ouvertures(DS) == o2 && P.ds && en_ligne(DS)) for (int i = 0; i < 3; i++) VRAI(ds_valeur(0, q[i]) == veut[i], "%d %% de pertes : %s devait valoir %d, pas %d", air.pertes, SONS[q[i]].nom, veut[i], ds_valeur(0, q[i])); avancer(600);
        }
        // tous à la fois, l'air coupé : un seul paquet les porte ; puis douze secondes de silence, sans que la ligne se ferme : le cran d'avant arrive quand même
        air.pertes = air.doubles = air.desordre = 0; VRAI(ATTENDRE(P.ds && en_ligne(DS) && (la_rom == ROM_D_AVANT || P.son.bras == 0), 60000) >= 0, "en ligne"); avancer(1500);
        for (int tour = 0; tour < 2; tour++) { int veut[NB_SONS]; const int o = ouvertures(DS); air.coupe = true; for (int q = 0; q < NB_SONS; q++) if (reglable(q)) { son_tourner(&P.son, q, P.son.v[q] > (SONS[q].bas + SONS[q].haut) / 2 ? -1 : 1, false, MS); veut[q] = P.son.v[q]; } avancer(tour ? 12000 : 100); VRAI(!tour || P.son.bras == BRAS_INCONNU, "douze secondes : elle ne dit plus rien"); air.coupe = false; avancer(1500); if (ouvertures(DS) != o) { VRAI(tour, "cent millisecondes ont coupé la ligne"); continue; } for (int q = 0; q < NB_SONS; q++) if (reglable(q)) VRAI(ds_valeur(0, q) == veut[q], "%s, après %s : %d au lieu de %d", SONS[q].nom, tour ? "un silence" : "une coupure", ds_valeur(0, q), veut[q]); }
        VRAI(a || ouvertures(DS) == 1, "5 %% de pertes ne coupent pas la ligne : %d ouvertures", ouvertures(DS)); printf("  air à %d %% de pertes : %d ouverture(s) en %d gestes ; la dernière valeur arrivée en %d ms au pire\n", air.pertes, ouvertures(DS), 120, pire); pire = 0;
    }
}

// --- Des coupures, des redémarrages
static void essai_coupures(void)
{
    // cinq secondes sans air, en plein geste : la ligne tient, et la valeur arrive au retour
    depart(AU_CABLE, 5004, false); ds_joue(DS, true); int m = aller(S_COUPURE); crans(m, 8, 30); air.coupe = true; crans(m, -20, 30); avancer(4500); VRAI(!pareils(0), "rien n'a pu passer"); air.coupe = false; int t = ATTENDRE(pareils(0), 3000); VRAI(t >= 0 && t <= 600 && ouvertures(DS) == 1, "au retour de l'air : la valeur en %d ms", t);
    // une minute : chacun raccroche de son côté, et la ligne revient d'elle-même
    air.coupe = true; avancer(60000); VRAI(!P.ds && !en_ligne(DS), "une minute sans air"); air.coupe = false; t = ATTENDRE(P.ds && en_ligne(DS), 30000); VRAI(t >= 0, "la ligne ne revient pas"); printf("  une minute sans air : de retour en %d ms\n", t); crans(aller(S_RESO), 9, 40); avancer(200); VRAI(pareils(0), "et elle règle"); CONFIG_INTACTE(AU_CABLE, 5004);
    // la DS qu'on éteint d'un coup, et qu'on rallume ; puis une DS qui rappelle sans avoir raccroché
    for (int k = 0; k < 6; k++) { const uint32_t noir = (uint32_t)au_hasard(40000); machine_branche(DS, false, MS); pont_part(&N, DS1, 8, MS); avancer(20 + noir); VRAI(!P.ds, "éteinte, la page s'en va"); pont_arrive(&N, DS1, 1, MS); machine_redemarre(DS, MS); t = ATTENDRE(P.ds && en_ligne(DS), 20000); VRAI(t >= 0 && t < 300, "rallumée : en ligne en %d ms", t); }
    for (int k = 0; k < 20; k++) { avancer((uint32_t)au_hasard(900)); appeler(DS, MS); t = ATTENDRE(en_ligne(DS) && P.ds, 5000); VRAI(t >= 0 && t < 200, "rappelée : %d ms", t); } crans(aller(S_ECHO), 5, 40); avancer(200); VRAI(pareils(0), "et elle règle encore");
    // la carte redémarre sous elle : la DS croit la ligne ouverte
    int pire = 0; for (int k = 0; k < 8; k++)
    {
        ds_joue(DS, k & 1); avancer(2000 + (uint32_t)au_hasard(20000)); connu_t c[PONT_CONNUS]; uint8_t v[NB_SONS_D_AVANT]; memcpy(c, N.connus, sizeof(c)); memcpy(v, P.son.v, sizeof(v)); allumee = false; avancer(700 + (uint32_t)au_hasard(3000)); allumer(c, v); pont_arrive(&N, DS1, 1, MS);
        t = ATTENDRE(P.ds && en_ligne(DS) && ligne_ouverte(&N.ligne), 60000); VRAI(t >= 0 && t < 20000, "la carte redémarrée retrouve la DS : %d ms", t); pire = t > pire ? t : pire; crans(aller(un_reglage()), 7, 30); avancer(300); VRAI(pareils(0), "et elle règle toujours"); CONFIG_INTACTE(AU_CABLE, 5004);
    }
    printf("  la carte redémarre sous la DS : de retour en %d ms au pire\n", pire);
}

// --- Le Mac, au bout du câble
static void essai_cable(void)
{
    // il est là le premier : la DS est à lui, et la carte ne dit pas un mot
    depart(AU_CABLE, 5004, false); machine_branche(DS, false, MS); avancer(1000); le_mac(false, true); avancer(3000); uint8_t ip[4]; VRAI(a_une_adresse(MAC, ip) && ip[3] == 2, "le Mac est en .2"); de_nous = 0; machine_redemarre(DS, MS); int t = ATTENDRE(en_ligne(DS) && en_ligne(MAC), 5000); VRAI(t >= 0 && t < 300 && !strcmp(avec_qui(DS), "MacBook") && !P.ds, "la DS est au Mac en %d ms (%s)", t, avec_qui(DS));
    const int o = ouvertures(DS); ds_joue(DS, true); avancer(300000); VRAI(en_ligne(DS) && en_ligne(MAC) && ouvertures(DS) == o && !P.ds && !de_nous, "cinq minutes avec le Mac, sans un mot de la carte (%d)", de_nous); VRAI(P.page == PAGE_FICELLE && !ligne_ouverte(&N.ligne), "le Pupitre est comme avant"); CONFIG_INTACTE(AU_CABLE, 5004);
    // la carte redémarre pendant ce temps : la DS reste au Mac
    { connu_t c[PONT_CONNUS]; memcpy(c, N.connus, sizeof(c)); allumer(c, NULL); pont_arrive(&N, DS1, 1, MS); machine_branche(MAC, true, MS); avancer(60000); VRAI(en_ligne(DS) && ouvertures(DS) == o && !strcmp(avec_qui(DS), "MacBook") && !P.ds, "la carte redémarrée laisse la DS au Mac"); }
    // on débranche le Mac : trente secondes après, la DS l'a compris, et la carte décroche
    cable_mis = false; t = ATTENDRE(P.ds && en_ligne(DS), 60000); VRAI(t >= 0 && t < 45000 && !strcmp(avec_qui(DS), "Pupitre"), "le Mac débranché : au Pupitre en %d ms", t); printf("  le Mac débranché : la DS est au Pupitre en %.1f s\n", t / 1000.0); crans(aller(S_COUPURE), 6, 40); avancer(200); VRAI(pareils(0), "et il règle"); CONFIG_INTACTE(AU_CABLE, 5004);
    // on le rebranche : la carte lui rend la ligne
    for (int k = 0; k < 2; k++)
    {
        avancer(k ? 150000 : 5000); le_mac(false, true); t = ATTENDRE(en_ligne(DS) && en_ligne(MAC), 20000); VRAI(t >= 0 && !strcmp(avec_qui(DS), "MacBook"), "le Mac rebranché : à lui en %d ms (%s)", t, avec_qui(DS)); if (!k) printf("  le Mac rebranché : la DS est à lui en %.1f s\n", t / 1000.0); avancer(40000); VRAI(!P.ds && en_ligne(DS) && !strcmp(avec_qui(DS), "MacBook"), "et elle y reste"); CONFIG_INTACTE(AU_CABLE, 5004);
        cable_mis = false; t = ATTENDRE(P.ds && en_ligne(DS), 60000); VRAI(t >= 0, "puis au Pupitre");
    }
    // un Mac branché qui n'écoute pas (le courant, rien de plus) : la carte garde la ligne, ou la reprend
    avancer(150000); le_mac(false, false); avancer(30000); VRAI(P.ds && en_ligne(DS) && !strcmp(avec_qui(DS), "Pupitre"), "un Mac sans session ne prend pas la DS"); const int o2 = ouvertures(DS); avancer(400000); VRAI(P.ds && ouvertures(DS) == o2, "et la ligne ne bouge plus : %d de trop", ouvertures(DS) - o2);
    depart(AU_CABLE, 5004, false); machine_branche(DS, false, MS); le_mac(false, false); avancer(3000); machine_redemarre(DS, MS); t = ATTENDRE(P.ds && en_ligne(DS), 20000); VRAI(t >= 0 && t < 3500, "au troisième appel sans réponse, la carte décroche : %d ms", t);
    // sa session s'ouvre ensuite : on rappelle depuis la DS, c'est à lui d'abord ; et un Mac qui appelle la DS l'a tout de suite
    session_du_mac(MAC, true); avancer(1000); appeler(DS, MS); t = ATTENDRE(en_ligne(MAC), 5000); VRAI(t >= 0 && t < 300 && !strcmp(avec_qui(DS), "MacBook"), "rappelée, elle est à lui (%d ms)", t); avancer(3000); VRAI(!P.ds, "la page de la DS s'en va");
    depart(AU_CABLE, 5004, false); le_mac(false, false); avancer(8000); t = ATTENDRE(P.ds && en_ligne(DS), 20000); VRAI(t >= 0, "au Pupitre"); session_du_mac(MAC, true); { uint8_t elle[4]; a_une_adresse(DS, elle); appeler_a(MAC, elle, MS); } t = ATTENDRE(!P.ds && en_ligne(MAC), 3000); VRAI(t >= 0 && !strcmp(avec_qui(DS), "MacBook"), "le Mac l'appelle : elle est à lui (%d ms)", t); avancer(60000); VRAI(!P.ds && en_ligne(DS) && !strcmp(avec_qui(DS), "MacBook"), "et elle y reste");
}

// --- L'app du Mac : avec elle, le Pupitre est celui d'avant
static void essai_app(void)
{
    depart(AU_CABLE, 5004, false); VRAI(P.ds, "en ligne"); crans(aller(S_COUPURE), 5, 40); app_la = true; app_ms = MS - 1000; le_mac(false, true); int t = ATTENDRE(!P.ds, 2000); VRAI(t >= 0 && t < 100, "l'app arrive : la carte raccroche en %d ms", t); t = ATTENDRE(en_ligne(MAC), 12000); VRAI(t >= 0, "et la DS retrouve le Mac"); const int c0 = ds_controles(); crans(0, 10, 30); avancer(300); VRAI(ds_controles() == c0 && P.app, "les molettes sont à l'app");
    // l'app, et un Mac dont la session est fermée : la DS n'a personne, comme avant ; l'app partie, la carte la reprend
    session_du_mac(MAC, false); de_nous = 0; avancer(60000); VRAI(!en_ligne(DS) && !P.ds && !de_nous, "avec l'app, la carte ne décroche jamais (%d)", de_nous); app_la = false; t = ATTENDRE(P.ds && en_ligne(DS), 30000); VRAI(t >= 0, "l'app partie : au Pupitre en %d ms", t);
}

// --- Par la maison : la DS a une adresse de la box, le Mac est sur son Wi-Fi
static void essai_maison(void)
{
    const uint8_t *CAS[] = { A_LA_MAISON, AU_CABLE }; uint8_t ip[4];
    for (int c = 0; c < 2; c++)
    {
        depart(CAS[c], 5004, true); int t = ATTENDRE(P.ds && en_ligne(DS), 20000); VRAI(a_une_adresse(DS, ip) && ip[2] == 1 && ip[3] == 77, "elle a une adresse de la maison"); VRAI(t >= 0 && t < 4000, "le Mac éteint, la carte décroche (%d.%d.%d.%d, %d ms)", CAS[c][0], CAS[c][1], CAS[c][2], CAS[c][3], t); crans(aller(S_COUPURE), 6, 40); crans(aller(S_ECHO), -6, 40); avancer(200); VRAI(pareils(0), "et elle règle"); CONFIG_INTACTE(CAS[c], 5004); const int o = ouvertures(DS); avancer(900000); VRAI(P.ds && ouvertures(DS) == o, "un quart d'heure : %d ouvertures de plus", ouvertures(DS) - o); crans(aller(S_RESO), 6, 40); avancer(200); VRAI(pareils(0), "toujours");
    }
    // le Mac s'allume : la ligne lui est rendue ; il s'éteint : elle revient
    depart(A_LA_MAISON, 5004, true); ATTENDRE(P.ds, 20000); avancer(40000); le_mac(true, true); int t = ATTENDRE(en_ligne(MAC) && en_ligne(DS), 30000); VRAI(t >= 0 && !strcmp(avec_qui(DS), "MacBook"), "le Mac arrive à la maison : à lui en %d ms (%s)", t, avec_qui(DS)); printf("  le Mac arrive à la maison : la DS est à lui en %.1f s\n", t / 1000.0); de_nous = 0; const int o = ouvertures(DS); ds_joue(DS, true); avancer(300000); VRAI(en_ligne(DS) && ouvertures(DS) == o && !P.ds && !de_nous, "cinq minutes avec lui, sans un mot de la carte (%d)", de_nous); CONFIG_INTACTE(A_LA_MAISON, 5004);
    machine_branche(MAC, false, MS); t = ATTENDRE(P.ds && en_ligne(DS), 400000); VRAI(t >= 0 && t < 60000, "le Mac s'éteint : au Pupitre en %d ms", t); printf("  le Mac s'éteint à la maison : la DS est au Pupitre en %.1f s\n", t / 1000.0);
    // il arrive sans que la carte l'entende s'annoncer : elle le cherche de temps en temps
    avancer(130000); le_mac(true, true); nr_ = 0; t = ATTENDRE(en_ligne(MAC) && en_ligne(DS), 30000); VRAI(t >= 0 && !strcmp(avec_qui(DS), "MacBook"), "arrivé sans bruit : à lui en %d ms (%s)", t, avec_qui(DS));
    // un Mac allumé qui n'écoute pas
    depart(A_LA_MAISON, 5004, true); machine_branche(DS, false, MS); le_mac(true, false); avancer(1000); machine_redemarre(DS, MS); t = ATTENDRE(P.ds && en_ligne(DS), 20000); VRAI(t >= 0 && t < 5000, "il n'écoute pas : la carte décroche en %d ms", t); avancer(30000); const int o2 = ouvertures(DS); avancer(600000); VRAI(P.ds && ouvertures(DS) - o2 == 0, "et garde la ligne : %d ouvertures de plus", ouvertures(DS) - o2); crans(aller(S_COUPURE), -6, 40); avancer(200); VRAI(pareils(0), "et elle règle");
}

// --- Les pages : ses gestes
static void essai_pages(void)
{
    depart(AU_CABLE, 5004, false); VRAI(P.a_dessiner && P.dessin.page == DS_IRIS && P.film_la < 0, "la première page, d'elle-même");     // six pages ; une DS d'avant n'a ni le bateau ni les ricochets, et Tako les saute
    static const uint8_t SIX[6] = { DS_IRIS, DS_DIAPASON, DS_MONTAGNES, DS_BATEAU, DS_PHARE, DS_RICOCHETS }, QUATRE[4] = { DS_IRIS, DS_DIAPASON, DS_MONTAGNES, DS_PHARE }; const uint8_t *SUITE = la_rom == ROM_NEUVE ? SIX : QUATRE; const int n = la_rom == ROM_NEUVE ? 6 : 4;
    avancer(100); for (int k = 1; k <= 2 * n + 1; k++) { crans(TAKO, 1, 60); VRAI(P.dessin.page == SUITE[k % n] && P.a_dessiner, "Tako : la page %d", P.dessin.page); } crans(TAKO, -2, 60); VRAI(P.dessin.page == SUITE[n - 1], "et retour");
    if (la_rom == ROM_NEUVE)
    {
        // une molette sans réglage ne fait rien : la troisième des ricochets
        const int c1 = ds_controles(); crans(2, 5, 40); VRAI(ds_controles() == c1 && P.dessin.actif < 0, "la troisième des ricochets");
        // le bateau : il montre d'abord ce que le LFO pousse le plus ; TO choisit sans rien envoyer ; DEPTH mène ce que TO montre
        ds_bras(3); ds_regle(3, S_VIBRATO, 5); ds_regle(3, S_LFO_FILTRE, 20); ds_regle(3, S_LFO_VOLUME, 60); ds_regle(3, S_LFO_TIMBRE, 0); ds_bras(1); avancer(100); ds_bras(3); avancer(100); VRAI(P.son.vers == 2, "ce qu'il pousse le plus : %d", P.son.vers);
        crans(aller(S_LFO_FORME), 1, 40); VRAI(P.dessin.page == DS_BATEAU, "le bateau"); avancer(1200); const int c2 = ds_controles(); crans(3, 8, 40); VRAI(P.son.vers == 3 && ds_controles() == c2, "TO va au bout, et n'envoie rien"); crans(3, -2, 40); VRAI(P.son.vers == 1, "le filtre"); const int f = ds_valeur(3, S_LFO_FILTRE), w = ds_valeur(3, S_LFO_VOLUME); crans(2, 4, 90); avancer(100); VRAI(ds_valeur(3, S_LFO_FILTRE) == f + 4 && ds_valeur(3, S_LFO_VOLUME) == w, "DEPTH mène le filtre, et lui seul");
        // RATE : un clic le cale au tempo, un autre le libère ; il retrouve son temps, et sa vitesse n'a pas bougé. Tenu et tourné, ce n'est pas un clic
        ds_regle(3, S_LFO_TEMPO, 0); ds_regle(3, S_LFO_VITESSE, 50); avancer(1200); geste(GESTE_APPUIE, 1, 0); avancer(60); geste(GESTE_LACHE, 1, 0); avancer(60); VRAI(ds_valeur(3, S_LFO_TEMPO) > 0 && ds_valeur(3, S_LFO_VITESSE) == 50, "calé"); const int t0 = ds_valeur(3, S_LFO_TEMPO); crans(1, 2, 30); avancer(100); VRAI(ds_valeur(3, S_LFO_TEMPO) == t0 + 2, "deux crans, deux temps plus loin : %d", ds_valeur(3, S_LFO_TEMPO)); avancer(1200);
        for (int i = 0; i < 2; i++) { geste(GESTE_APPUIE, 1, 0); avancer(60); geste(GESTE_LACHE, 1, 0); avancer(60); VRAI(ds_valeur(3, S_LFO_TEMPO) == (i ? t0 + 2 : 0), "libre, puis le même temps : %d", ds_valeur(3, S_LFO_TEMPO)); } geste(GESTE_APPUIE, 1, 0); avancer(40); crans(1, -1, 40); geste(GESTE_LACHE, 1, 0); avancer(100); VRAI(ds_valeur(3, S_LFO_TEMPO) == t0 + 1, "tenu et tourné");
        // devant la batterie, le bateau reste, sans noms ; et on y est encore au bras d'après
        ds_bras(4); avancer(200); VRAI(P.dessin.page == DS_BATEAU && regle_ds(&P.dessin, 0) == REGLE_RIEN && regle_ds(&P.dessin, 3) == REGLE_RIEN, "le bateau devant la batterie"); ds_bras(3); avancer(200); VRAI(P.dessin.page == DS_BATEAU && regle_ds(&P.dessin, 0) == S_LFO_FORME, "et après elle");
        // l'air coupé, la DS qui revient : on reste sur le bateau ; puis une DS d'avant, qui n'en a pas : l'iris, dès qu'elle parle
        for (int i = 0; i < 2; i++) { int ailleurs = 0; if (i) ds_rom(ROM_DES_NEUF); ds_veille(DS); avancer(1000); machine_redemarre(DS, MS); for (int q = 0; q < 8000 && !(P.ds && P.son.bras != BRAS_INCONNU); q++) avancer(1); for (int q = 0; q < 300; q++) { avancer(1); ailleurs += P.dessin.page != (i ? DS_IRIS : DS_BATEAU); } VRAI(P.ds && ailleurs < 5, i ? "une DS d'avant n'a pas de bateau" : "elle revient, et la page a changé"); } ds_rom(la_rom); avancer(1200); while (P.dessin.page != DS_BATEAU) crans(TAKO, 1, 60);
        // ce que mène le timbre change de nom avec le son
        for (int q = 0; q < 3; q++) { ds_regle(3, S_TIMBRE, q); avancer(1200); VRAI(P.son.v[S_TIMBRE] == q, "ce que mène le timbre : %d", P.son.v[S_TIMBRE]); } ds_bras(0); avancer(100);
    }
    while (P.dessin.page != DS_IRIS) crans(TAKO, 1, 60);
    const int c0 = ds_controles(); if (la_rom != ROM_NEUVE) { crans(2, 5, 40); crans(3, 5, 40); VRAI(ds_controles() == c0 && P.dessin.actif < 0, "une molette sans réglage ne fait rien"); } avancer(100); const int reso = P.son.v[S_RESO]; crans(1, 2, 40); VRAI(P.dessin.actif == 1 && P.dessin.v[S_RESO] == P.son.v[S_RESO] && P.son.v[S_RESO] > reso, "celle qu'on tourne est en blanc"); avancer(1700); VRAI(P.dessin.actif < 0, "puis tout revient");
    // 1 et 4 tenues : les pages de la carte, par-dessus ; encore, et on y revient ; ou toutes seules au bout de vingt secondes
    geste(GESTE_APPUIE, 0, 0); geste(GESTE_APPUIE, 3, 0); avancer(900); VRAI(P.menu && P.page == PAGE_PONT && !P.a_dessiner, "les pages de la carte"); geste(GESTE_LACHE, 0, 0); geste(GESTE_LACHE, 3, 0); VRAI(P.r.reseau == 1, "sans rien éteindre"); crans(TAKO, 1, 50); VRAI(P.page == PAGE_ECRAN, "la lumière"); avancer(21000); VRAI(!P.menu && P.a_dessiner, "elles se referment");
    geste(GESTE_APPUIE, 0, 0); geste(GESTE_APPUIE, 3, 0); avancer(900); geste(GESTE_LACHE, 0, 0); geste(GESTE_LACHE, 3, 0); geste(GESTE_APPUIE, 0, 0); geste(GESTE_APPUIE, 3, 0); avancer(900); VRAI(!P.menu && P.a_dessiner, "encore : on y revient"); geste(GESTE_LACHE, 0, 0); geste(GESTE_LACHE, 3, 0); geste(GESTE_APPUIE, TAKO, 0); avancer(3000); VRAI(P.moment == MOMENT_RIEN, "Tako tenue n'ouvre pas l'apprentissage"); geste(GESTE_LACHE, TAKO, 0);
    // la DS partie : l'accueil, et les molettes redeviennent un contrôleur ordinaire
    ds_veille(DS); avancer(1000); uint8_t m[3]; VRAI(!P.ds && P.page == PAGE_FICELLE && !P.a_dessiner && P.film_la >= 0, "l'accueil"); geste(GESTE_TOURNE, 0, 1); VRAI(pages_midi(&P, m) && m[0] == 0xB0 && m[1] == 16 && m[2] == 65, "un contrôleur ordinaire"); crans(TAKO, 1, 40); VRAI(P.page == PAGE_PONT, "Tako : la page du réseau, comme avant");
}

// --- Ce qu'écrit la carte : les nombres de la DS, les dessins d'origine
static void essai_ecrit(const char *fichier, const char *dossier)
{
    int faux = 0, nb = 0; for (int k = 0; k < NB_SONS; k++) for (int v = SONS[k].bas; k != S_TIMBRE && v <= SONS[k].haut; v++) { char a[24], t[8], c[24]; const char *u; ds_texte(k, v, a); son_texte(k, v, t, &u); snprintf(c, sizeof(c), "%s%s", t, u); nb++; if (strcmp(a, c) && faux++ < 5) printf("  %s %d : « %s » à la DS, « %s » ici\n", SONS[k].nom, v, a, c); } VRAI(!faux, "%d valeurs sur %d écrites autrement que la DS", faux, nb); printf("  %d valeurs écrites comme sur la DS\n", nb);
    static const struct { int k; const char *nom; } NOMS[] = { { S_DRIVE, "DRIVE" }, { S_BRUIT, "NOISE" }, { S_MAINTIEN, "SUSTAIN" }, { S_STEREO, "STEREO" }, { S_LFO_FILTRE, "FILTER" }, { S_LFO_VOLUME, "VOLUME" }, { S_VIBRATO, "PITCH" }, { S_LFO_TIMBRE, "WIDTH" }, { S_ECHO_RETOUR, "RETURN" }, { S_ECHO_NIVEAU, "LEVEL" } }; for (unsigned i = 0; i < sizeof(NOMS) / sizeof(NOMS[0]); i++) { char t[24]; ds_nom(NOMS[i].k, t); VRAI(!strcmp(t, NOMS[i].nom), "« %s » à la DS, « %s » ici", t, NOMS[i].nom); }
    FILE *f = fopen(fichier, "rb"); VRAI(f != NULL, "pas de %s", fichier); if (!f) return;
    static uint8_t e[35], g[ECRAN_POINTS], vu[ECRAN_POINTS]; int n = 0, loin = 0, pres = 0, dehors = 0, lumiere = 0;
    while (fread(e, 1, sizeof(e), f) == sizeof(e) && fread(g, 1, sizeof(g), f) == sizeof(g))
    {
        
        #define L32(p) ((uint32_t)(p)[0] << 24 | (uint32_t)(p)[1] << 16 | (uint32_t)(p)[2] << 8 | (p)[3])
        page_ds_t d = { .page = e[0], .actif = (int8_t)e[1], .su = L32(e + 25), .connus = L32(e + 29), .bras = e[33], .vers = e[34] }; memcpy(d.v, e + 2, sizeof(d.v)); dessiner_ds(&d, vu); n++; const int l = ecran_lumiere(vu); lumiere = l > lumiere ? l : lumiere;
        for (int i = 0; i < ECRAN_POINTS; i++) { const int q = abs(vu[i] - g[i]), x = i % ECRAN_L, y = i / ECRAN_L; pres += q == 1; loin += q > 1; dehors += vu[i] && (x < MARGE || y < MARGE || x >= ECRAN_L - MARGE || y >= ECRAN_H_ - MARGE); }
    }
    fclose(f); VRAI(n >= 200 && loin <= n / 4 && pres <= n && !dehors, "%d images : %d points à un gris près, %d au-delà, %d dans la marge", n, pres, loin, dehors); VRAI(lumiere < 200, "trop de lumière : %d pour mille", lumiere); printf("  %d images comparées aux dessins d'origine : %d points sur %d à un gris près, %d au-delà ; %d ‰ de lumière au plus\n", n, pres, n * ECRAN_POINTS, loin, lumiere);
    if (!dossier) return;
    // une image de chaque page, au repos et tournée
    enum { K = 6, M = 8, NB = 12 }; static const uint8_t V[NB_SONS] = { 76, 30, 40, 96, 64, 50, 74, 98, 60, 40, 40, 60, 70, 4, 70, 6, 70, 0, 0, 0, 6, 70, 80 };
    static const struct { int8_t page, actif; uint8_t bras, vers; struct { int8_t k; uint8_t v; } t[3]; } D[NB] = { { DS_IRIS, -1, BRAS_BASSE, 0, { { -1, 0 } } }, { DS_IRIS, 2, BRAS_BASSE, 0, { { S_DRIVE, 90 }, { -1, 0 } } }, { DS_DIAPASON, -1, BRAS_MELODIE, 0, { { -1, 0 } } }, { DS_DIAPASON, 2, BRAS_MELODIE, 0, { { S_STEREO, 110 }, { -1, 0 } } }, { DS_MONTAGNES, -1, BRAS_ACCORDS, 0, { { -1, 0 } } }, { DS_MONTAGNES, 2, BRAS_ACCORDS, 0, { { S_MAINTIEN, 100 }, { -1, 0 } } }, { DS_BATEAU, -1, BRAS_BASSE, 1, { { -1, 0 } } }, { DS_BATEAU, 0, BRAS_BASSE, 2, { { S_LFO_FORME, 1 }, { S_LFO_VOLUME, 90 }, { -1, 0 } } }, { DS_PHARE, -1, BRAS_ACCORDS, 0, { { -1, 0 } } }, { DS_PHARE, 1, BRAS_ARPEGE, 0, { { S_STEREO, 110 }, { S_PAN, 40 }, { -1, 0 } } }, { DS_RICOCHETS, -1, BRAS_BASSE, 0, { { -1, 0 } } }, { DS_RICOCHETS, 0, BRAS_BASSE, 0, { { S_ECHO_TEMPS, 3 }, { -1, 0 } } } };
    const int l = 2 * (128 * K + M) + M, ht = NB / 2 * (64 * K + M) + M; uint8_t *p = malloc((size_t)(l * ht)); memset(p, 60, (size_t)(l * ht)); for (int i = 0; i < NB; i++) { page_ds_t d = { .page = (uint8_t)D[i].page, .actif = D[i].actif, .su = ~0u, .connus = ~0u, .bras = D[i].bras, .vers = D[i].vers }; memcpy(d.v, V, sizeof(V)); for (int q = 0; D[i].t[q].k >= 0; q++) d.v[D[i].t[q].k] = D[i].t[q].v; dessiner_ds(&d, vu); for (int y = 0; y < 64 * K; y++) for (int x = 0; x < 128 * K; x++) p[(M + i / 2 * (64 * K + M) + y) * l + M + i % 2 * (128 * K + M) + x] = (uint8_t)(vu[y / K * 128 + x / K] * 17); }
    char nom[600]; snprintf(nom, sizeof(nom), "%s/ds.pgm", dossier); f = fopen(nom, "wb"); if (f) { fprintf(f, "P5 %d %d 255\n", l, ht); fwrite(p, 1, (size_t)(l * ht), f); fclose(f); } free(p);
}

// --- N'importe quoi, d'une DS entrée ou de la maison : jamais d'écriture dehors, jamais deux réponses, et la ligne se rétablit
static void essai_hasard(void)
{
    static uint8_t t[PONT_TRAME], r[PONT_TRAME + 16]; const uint8_t *QUI[] = { MOI, MACC, MW, BOX, DS1, MM };
    for (int tour = 0; tour < 2; tour++)
    {
        depart(tour ? A_LA_MAISON : AU_CABLE, 5004, tour); ATTENDRE(P.ds, 20000);
        for (int k = 0; k < 400000; k++)
        {
            int n = 42 + au_hasard(au_hasard(6) ? 70 : 600); for (int i = 0; i < n; i++) t[i] = (uint8_t)h(); memcpy(t, QUI[au_hasard(6)], 6); const int cote = au_hasard(8) ? COTE_AIR : tour ? COTE_MAISON : COTE_CABLE; memcpy(t + 6, cote == COTE_AIR ? DS1 : cote == COTE_CABLE ? MACC : MW, 6); t[12] = 8; t[13] = au_hasard(8) ? 0 : 6;
            if (!t[13]) { t[14] = 0x45; t[16] = (uint8_t)((n - 14) >> 8); t[17] = (uint8_t)(n - 14); t[20] = t[21] = 0; t[23] = 17; t[34] = 0x13; t[35] = (uint8_t)(0x8C + au_hasard(3)); t[36] = 0x13; t[37] = (uint8_t)(0x8C + au_hasard(3)); const int l = au_hasard(9) ? n - 34 : au_hasard(700); t[38] = (uint8_t)(l >> 8); t[39] = (uint8_t)l; if (au_hasard(4)) { memcpy(t + 26, N.ligne.elle, 4); memcpy(t + 30, N.ligne.appelee, 4); } if (au_hasard(4) && n >= 60) { static const char MOTS[][3] = { "IN", "OK", "CK", "BY", "RS", "NO", "XX" }; t[42] = t[43] = 0xFF; memcpy(t + 44, MOTS[au_hasard(7)], 2); if (au_hasard(3)) { const uint32_t e = N.ligne.s.elle, j = N.ligne.s.jeton; const uint8_t E[4] = { (uint8_t)(e >> 24), (uint8_t)(e >> 16), (uint8_t)(e >> 8), (uint8_t)e }, J[4] = { (uint8_t)(j >> 24), (uint8_t)(j >> 16), (uint8_t)(j >> 8), (uint8_t)j }; memcpy(t + 46, E, 4); memcpy(t + 54, E, 4); memcpy(t + 50, J, 4); t[50] = au_hasard(2) ? t[50] : 0; } } }
            else { const uint8_t a[8] = { 0, 1, 8, 0, 6, 4, 0, (uint8_t)(1 + au_hasard(2)) }; memcpy(t + 14, a, 8); if (au_hasard(3)) memcpy(t + 22, t + 6, 6); if (au_hasard(2)) memcpy(t + 38, N.ligne.appelee, 4); }
            memset(r + PONT_TRAME, 0x5A, 16); int nr; pont_trame(&N, cote, t, n, MS, MS * 1000, r, &nr); VRAI(nr >= 0 && nr <= PONT_TRAME && r[PONT_TRAME] == 0x5A, "une réponse de %d octets", nr); if (!au_hasard(10)) { MS += (uint32_t)au_hasard(9); uint8_t o[LIGNE_TRAME]; N.ligne.app = !au_hasard(50); if (!au_hasard(5)) son_tourner(&P.son, un_reglage(), au_hasard(2) ? 1 : -1, !au_hasard(4), MS); const int q = ligne_tic(&N, &P.son, MS, o); VRAI(q >= 0 && q <= LIGNE_TRAME, "%d", q); ligne_sonder(&N, MS, o); for (int i = 0; i < NB_SONS; i++) VRAI(P.son.v[i] <= SONS[i].haut && P.son.v[i] >= SONS[i].bas, "%s : une valeur de %d", SONS[i].nom, P.son.v[i]); VRAI(P.son.vers < 4, "vers"); }
        }
        N.presents[0].chasse = 0; N.presents[0].pris = 1; avancer(10); const int u = ATTENDRE(P.ds && en_ligne(DS) && ligne_ouverte(&N.ligne), 120000); VRAI(u >= 0, "après n'importe quoi, la ligne revient"); avancer(12000); crans(aller(S_COUPURE), 4, 50); VRAI(ATTENDRE(ds_valeur(0, S_COUPURE) == P.son.v[S_COUPURE], 15000) >= 0, "et elle règle");
    }
}

// --- Le délai : ce que le logiciel de la carte ajoute, du contact qui se ferme à la trame prête pour l'antenne ; puis jusqu'à la DS
static int comparer(const void *a, const void *b) { return *(const int *)a - *(const int *)b; }
static void essai_delai(void)
{
    enum { FOIS = 20000 }; static int d[FOIS]; int n = 0; depart(AU_CABLE, 5004, false); const int m = aller(S_COUPURE); crans(m, 1, 400);
    // au demi-dixième de ms : les contacts lus toutes les 500 µs, les mains toutes les 2 ms, chacun avec sa phase ; un cran toutes les 8 à 200 ms
    uint32_t us = MS * 1000, lecture = us + (uint32_t)au_hasard(500), tache = us + (uint32_t)au_hasard(2000), passage = us + 3000, ferme = 0; uint32_t contacts = 0; int etape = 0, sens = 1, attendu = -1; static const uint8_t SUITE[4] = { 1, 3, 2, 0 }; static uint8_t t[LIGNE_TRAME]; mains_lire(&G, 0, lecture);
    while (n < FOIS)
    {
        us += 50;
        if ((int32_t)(us - passage) >= 0)           // le contact suivant ; au quatrième, c'est un cran
        {
            const uint8_t q = SUITE[sens > 0 ? etape : etape == 3 ? 3 : 2 - etape]; contacts = (contacts & ~3u) | (q & 1 ? 1u : 0) | (q & 2 ? 2u : 0); etape = (etape + 1) % 4; const int ecart = 8000 + au_hasard(192000); passage = us + (etape ? (uint32_t)(1000 + au_hasard(900)) : (uint32_t)ecart);
            if (!etape) { ferme = us; attendu = P.son.v[S_COUPURE]; }
        }
        if ((int32_t)(us - lecture) >= 0) { lecture += 500; mains_lire(&G, contacts, lecture); }
        if ((int32_t)(us - tache) >= 0)
        {
            tache += 2000; MS = us / 1000; geste_t g; while (mains_geste(&G, &g)) pages_geste(&P, &g, MS); N.ligne.s.vu_ms = MS; const int k = ligne_tic(&N, &P.son, MS, t);
            if (k) { N.ligne.s.accuse = true; N.ligne.s.recu = (uint16_t)(N.ligne.s.seq - 1); }
            if (k && attendu >= 0 && P.son.v[S_COUPURE] != attendu) { d[n++] = (int)(us - ferme); attendu = -1; if (P.son.v[S_COUPURE] > 110) sens = -1; if (P.son.v[S_COUPURE] < 20) sens = 1; }
        }
    }
    qsort(d, FOIS, sizeof(int), comparer); double s = 0; for (int i = 0; i < FOIS; i++) s += d[i]; const double moyen = s / FOIS / 1000; printf("  du contact à la trame : %.2f ms en moyenne, %.2f pour 99 %%, %.2f au pire (%d crans)\n", moyen, d[FOIS * 99 / 100] / 1000.0, d[FOIS - 1] / 1000.0, FOIS); VRAI(moyen < 1.6 && d[FOIS - 1] <= 2600, "la carte traîne");
    // jusqu'au réglage de la DS, l'air à 1 à 4 ms et sa boucle à soixante images par seconde compris
    depart(AU_CABLE, 5004, false); const int m2 = aller(S_COUPURE); int p = 0; s = 0; for (int i = 0; i < 400; i++) { const int v = P.son.v[S_COUPURE]; const uint32_t a = MS; geste(GESTE_TOURNE, m2, v < 64 ? 1 : -1); const int w = P.son.v[S_COUPURE]; ATTENDRE(ds_valeur(0, S_COUPURE) == w, 1000); const int q = (int)(MS - a); s += q; p = q > p ? q : p; avancer(80 + (uint32_t)au_hasard(90)); } printf("  du cran au son de la DS, l'air et son image compris : %.1f ms en moyenne, %d au pire\n", s / 400, p); VRAI(p < 30, "trop long");
    // ce que coûte au processeur de ce Mac une page, et un cran
    struct timespec a, b; static uint8_t vu[ECRAN_POINTS]; clock_gettime(CLOCK_MONOTONIC, &a); for (int i = 0; i < 400; i++) { page_ds_t q = { .page = (uint8_t)(i % 6), .actif = 0, .v = { 76, 40, 60, 96, 30, 50, 74, 98, 90, 60, 90, 40, 70, 4, 60, 6, 90, 9, 9, 0, 3, 100, 90 }, .su = ~0u, .connus = ~0u, .bras = BRAS_MELODIE }; dessiner_ds(&q, vu); } clock_gettime(CLOCK_MONOTONIC, &b); printf("  une page : %.2f ms de ce Mac, gardiens de mémoire compris\n", ((double)(b.tv_sec - a.tv_sec) * 1e3 + (double)(b.tv_nsec - a.tv_nsec) / 1e6) / 400);
}

int main(int c, char **v)
{
    alea = c > 1 ? (uint32_t)atoi(v[1]) * 2654435761u + 1 : 1; const char *dossier = c > 2 && v[2][0] != '-' ? v[2] : NULL; essai_ecrit("dessins-ds.bin", dossier);
    // ./ds 1 - maison : une partie seulement
    // Chaque partie avec la DS d'aujourd'hui ; celle qui n'en dit que neuf (4) ; celle d'avant, qui n'en dit rien (2)
    static const struct { const char *nom; void (*f)(void); int quelles; } PARTIES[] = { { "dit", essai_dit, 5 }, { "chargeur", essai_chargeur, 7 }, { "sauts", essai_sauts, 2 }, { "pages", essai_pages, 7 }, { "air", essai_air, 7 }, { "coupures", essai_coupures, 7 }, { "cable", essai_cable, 7 }, { "app", essai_app, 7 }, { "maison", essai_maison, 7 }, { "delai", essai_delai, 3 }, { "hasard", essai_hasard, 7 } };
    static const char *const ROM[3] = { "", "(une DS d'avant)", "(une DS à neuf)" }; static const uint32_t CONNUS[3] = { (1u << NB_SONS) - 1, 511, 511 };
    for (unsigned i = 0; i < sizeof(PARTIES) / sizeof(PARTIES[0]); i++) for (int d = 0; d < 3; d++)
    {
        bool oui = c < 4; for (int k = 3; k < c; k++) oui = oui || !strcmp(v[k], PARTIES[i].nom); if (!oui || !(PARTIES[i].quelles >> d & 1)) continue;
        struct timespec a, b; clock_gettime(CLOCK_MONOTONIC, &a); const int av = echecs; ds_rom(la_rom = d); dits_attendus = CONNUS[d]; PARTIES[i].f(); clock_gettime(CLOCK_MONOTONIC, &b); printf("%-9s %-18s %s, %.1f s\n", PARTIES[i].nom, ROM[d], echecs == av ? "bon" : "ÉCHEC", (double)(b.tv_sec - a.tv_sec) + (double)(b.tv_nsec - a.tv_nsec) / 1e9);
    }
    printf("%.1f h simulées, %d contrôles, %d échec%s\n", simule / 3.6e6, controles, echecs, echecs > 1 ? "s" : ""); return echecs != 0;
}
