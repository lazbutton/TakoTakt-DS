#include "en_face.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../../../../pieuvre/source/ui/textes.h"
#include "../../../../source/coeur/projet.h"
#include "../../../../source/coeur/rtpmidi.h"
#include "../../../../source/coeur/sequenceur.h"
#include "../../../../source/coeur/synthe.h"

// Le réseau d'une machine, à la façon de lwIP : dix adresses connues, oubliées au bout de cinq minutes ; une question redite chaque seconde,
// cinq fois, pendant laquelle un seul paquet attend ; sans passerelle, rien ne part vers un autre réseau.
typedef struct { uint8_t ip[4], mac[6], etat; int age, fois; uint8_t paquet[700]; int n; } arp_t;
typedef struct { uint8_t de[4], o[600]; int port_de, n; } recu_t;
struct machine
{
    bool ds, branche, pret;
    uint8_t mac[6], ip[4], masque[4], passerelle[4], dns;
    fil_f fil;
    arp_t arp[10];
    uint32_t arp_ms, dhcp_ms, tic_ms, joue_ms, ms, veille_ms, renouvelle_ms;
    int dhcp;                       // 0 : rien ; 1 : elle cherche ; 2 : elle demande ; 3 : elle l'a
    uint8_t offerte[4], serveur[4];
    recu_t file[2][24];
    int nf[2];
    // la session, et comme reseau.c : à qui on écrit, l'adresse du Mac que gardent les réglages
    rtp_t rtp;
    uint8_t a_qui[2][4], config[4];
    int port_de_qui[2], port_config, invitations;
    bool session, voulue, joue;
};

static int l16(const uint8_t *b) { return b[0] << 8 | b[1]; }
static void e16(uint8_t *b, int v) { b[0] = (uint8_t)(v >> 8); b[1] = (uint8_t)v; }
static uint16_t som(const uint8_t *b, int n, uint32_t s) { for (int i = 0; i + 1 < n; i += 2) s += (uint32_t)l16(b + i); if (n & 1) s += (uint32_t)b[n - 1] << 8; while (s >> 16) s = (s & 65535) + (s >> 16); return (uint16_t)s; }
static const uint8_t TOUS[6] = { 255, 255, 255, 255, 255, 255 }, ZERO[6] = { 0 };

static void arp_dire(machine_t *m, int op, const uint8_t *vers, const uint8_t *cible)
{
    uint8_t t[60] = { 0 };
    memcpy(t, vers ? vers : TOUS, 6); memcpy(t + 6, m->mac, 6);
    const uint8_t q[10] = { 8, 6, 0, 1, 8, 0, 6, 4, 0, (uint8_t)op }; memcpy(t + 12, q, 10);
    memcpy(t + 22, m->mac, 6); memcpy(t + 28, m->ip, 4); if (vers) memcpy(t + 32, vers, 6); memcpy(t + 38, cible, 4);
    m->fil(t, 60);
}

static void partir(machine_t *m, const uint8_t *vers, uint8_t *t, int n) { memcpy(t, vers, 6); memcpy(t + 6, m->mac, 6); m->fil(t, n); }

static bool udp(machine_t *m, const uint8_t *ip, int de, int vers, const uint8_t *d, int n)
{
    uint8_t t[700]; static uint16_t numero;
    memset(t, 0, 42); t[12] = 8; uint8_t *q = t + 14, *u = t + 34;
    q[0] = 0x45; q[1] = 0xB8; e16(q + 2, 28 + n); e16(q + 4, ++numero); q[8] = 255; q[9] = 17; memcpy(q + 12, m->ip, 4); memcpy(q + 16, ip, 4); e16(q + 10, (uint16_t)~som(q, 20, 0));
    e16(u, de); e16(u + 2, vers); e16(u + 4, 8 + n); memcpy(u + 8, d, (size_t)n); const uint16_t c = (uint16_t)~som(u, 8 + n, som(q + 12, 8, 17 + 8 + (uint32_t)n)); e16(u + 6, c ? c : 0xFFFF);
    n += 42;
    if (memcmp(ip, TOUS, 4) == 0) { partir(m, TOUS, t, n); return true; }
    bool ici = true; for (int i = 0; i < 4; i++) ici = ici && (ip[i] & m->masque[i]) == (m->ip[i] & m->masque[i]);
    const uint8_t *saut = ici ? ip : m->passerelle;
    if (!ici && memcmp(saut, ZERO, 4) == 0) return false;       // ERR_RTE
    int k = -1, vieux = 0;
    for (int i = 0; i < 10; i++) { if (m->arp[i].etat && memcmp(m->arp[i].ip, saut, 4) == 0) k = i; if (!m->arp[i].etat || (m->arp[vieux].etat && m->arp[i].age > m->arp[vieux].age)) vieux = i; }
    if (k >= 0 && m->arp[k].etat == 2)
    {
        if (m->arp[k].age > 285) arp_dire(m, 1, m->arp[k].age < 292 ? m->arp[k].mac : NULL, saut);      // bientôt oubliée : elle la redemande
        partir(m, m->arp[k].mac, t, n); return true;
    }
    if (k < 0) { k = vieux; memset(&m->arp[k], 0, sizeof(arp_t)); m->arp[k].etat = 1; memcpy(m->arp[k].ip, saut, 4); arp_dire(m, 1, NULL, saut); }
    memcpy(m->arp[k].paquet, t, (size_t)n); m->arp[k].n = n; return true;
}

static void arp_recu(machine_t *m, const uint8_t *a)
{
    const uint8_t *lui = a + 14, *cible = a + 24; const bool pour_moi = memcmp(cible, m->ip, 4) == 0 && m->ip[0];
    if (memcmp(lui, ZERO, 4) != 0)
    {
        int k = -1, libre = -1; for (int i = 0; i < 10; i++) { if (m->arp[i].etat && memcmp(m->arp[i].ip, lui, 4) == 0) k = i; if (!m->arp[i].etat) libre = i; }
        if (k < 0 && pour_moi) k = libre;       // elle ne retient un inconnu que s'il lui parle
        if (k >= 0)
        {
            arp_t *e = &m->arp[k]; memcpy(e->ip, lui, 4); memcpy(e->mac, a + 8, 6); e->etat = 2; e->age = 0;
            if (e->n) { const int n = e->n; e->n = 0; partir(m, e->mac, e->paquet, n); }
        }
    }
    if (pour_moi && l16(a + 6) == 1) arp_dire(m, 2, a + 8, lui);
}

static void dhcp_dire(machine_t *m, int sorte)
{
    uint8_t b[300] = { 1, 1, 6, 0, 1, 2, 3, 4 }; memcpy(b + 28, m->mac, 6); b[236] = 99; b[237] = 130; b[238] = 83; b[239] = 99; int k = 240; b[k++] = 53; b[k++] = 1; b[k++] = (uint8_t)sorte;
    const bool prolonge = m->dhcp == 3; if (prolonge) memcpy(b + 12, m->ip, 4);
    if (sorte == 3 && !prolonge) { b[k++] = 50; b[k++] = 4; memcpy(b + k, m->offerte, 4); k += 4; b[k++] = 54; b[k++] = 4; memcpy(b + k, m->serveur, 4); k += 4; }
    const char *nom = m->ds ? "nintendods-001bea010203" : "MacBook"; b[k++] = 12; b[k++] = (uint8_t)strlen(nom); memcpy(b + k, nom, strlen(nom)); k += (int)strlen(nom); b[k++] = 255;
    udp(m, prolonge ? m->serveur : TOUS, 68, 67, b, 300);
}
static void appel(machine_t *m, uint32_t ms) { if (m->rtp.nom[0]) rtp_connecter(&m->rtp, (uint64_t)ms * 10); }
static void adresse_prise(machine_t *m)
{
    arp_dire(m, 1, NULL, m->ip);        // « me voilà » : lwIP et macOS l'annoncent
    m->pret = !m->ds || m->dns; if (m->pret && m->ds && m->voulue) appel(m, m->ms);
}
static void dhcp_recu(machine_t *m, const uint8_t *b, int n)
{
    if (n < 244 || memcmp(b + 28, m->mac, 6)) return;
    int s = 0; uint8_t masque[4] = { 255, 255, 255, 0 }, gw[4] = { 0 }, dns = 0, srv[4] = { 0 };
    for (int k = 240; k < n && b[k] != 255; k += 2 + b[k + 1]) { if (b[k] == 53) s = b[k + 2]; if (b[k] == 1) memcpy(masque, b + k + 2, 4); if (b[k] == 3) memcpy(gw, b + k + 2, 4); if (b[k] == 6) dns = 1; if (b[k] == 54) memcpy(srv, b + k + 2, 4); }
    if (s == 2 && m->dhcp == 1) { memcpy(m->offerte, b + 16, 4); memcpy(m->serveur, srv, 4); m->dhcp = 2; dhcp_dire(m, 3); }
    else if (s == 5 && m->dhcp >= 2) { const bool neuve = m->dhcp == 2 || memcmp(m->ip, b + 16, 4); memcpy(m->ip, b + 16, 4); memcpy(m->masque, masque, 4); memcpy(m->passerelle, gw, 4); m->dns = dns; m->dhcp = 3; m->renouvelle_ms = m->ms; if (neuve) adresse_prise(m); }
    else if (s == 6) { m->dhcp = 1; m->pret = false; memset(m->ip, 0, 4); dhcp_dire(m, 1); }
}

void machine_recevoir(machine_t *m, const uint8_t *t, int n)
{
    if (!m->branche || (memcmp(t, m->mac, 6) && !(t[0] & 1))) return;
    if (l16(t + 12) == 0x0806) { arp_recu(m, t + 14); return; }
    const uint8_t *q = t + 14, *u = t + 34; if (l16(t + 12) != 0x0800 || n < 34 || som(q, 20, 0) != 0xFFFF) return;
    const int l = l16(u + 4), vers = l16(u + 2);
    if (q[9] == 1 && u[0] == 8 && memcmp(q + 16, m->ip, 4) == 0) { uint8_t r[200]; if (n > 200) return; memcpy(r, t, (size_t)n); memcpy(r + 26, m->ip, 4); memcpy(r + 30, q + 12, 4); r[34] = 0; r[36] = r[37] = 0; const int c = l16(q + 2) - 20; const uint16_t s = (uint16_t)~som(r + 34, c, 0); e16(r + 36, s); r[22] = 255; r[24] = r[25] = 0; e16(r + 24, (uint16_t)~som(r + 14, 20, 0)); partir(m, t + 6, r, n); return; }
    if (q[9] != 17 || 34 + l > n || som(u, l, som(q + 12, 8, 17 + (uint32_t)l)) != 0xFFFF) { if (q[9] == 17) { fprintf(stderr, "  une somme UDP fausse\n"); abort(); } return; }
    if (vers == 68 && m->dhcp) { dhcp_recu(m, u + 8, l - 8); return; }
    if (memcmp(q + 16, m->ip, 4) && q[19] != 255) return;
    const int c = vers - 5004; if (c < 0 || c > 1 || !m->pret || !m->session || l - 8 > 600 || m->nf[c] >= 24) return;
    recu_t *r = &m->file[c][m->nf[c]++]; memcpy(r->de, q + 12, 4); r->port_de = l16(u); r->n = l - 8; memcpy(r->o, u + 8, (size_t)r->n);
}

// --- La session : ce que fait source/ds/reseau.c autour de rtpmidi.c
static projet_t PROJET; static int nb_controles, rom;
// Les neuf contrôles que toutes les ROM comprennent
static bool des_neuf(int cc) { return cc == 1 || cc == 7 || cc == 10 || (cc >= 71 && cc <= 75) || cc == 91; }
static void envoi(void *ctx, int canal, const uint8_t *b, int n) { machine_t *m = ctx; if (n > 3 && b[2] == 'I' && b[3] == 'N') m->invitations++; udp(m, m->a_qui[canal], 5004 + canal, m->port_de_qui[canal], b, n); }
static void midi_ds(void *ctx, const uint8_t *msg, int n) { (void)ctx; if ((msg[0] & 0xF0) == 0xB0) { nb_controles++; if (rom != ROM_NEUVE && !des_neuf(msg[1])) return; } seq_midi_recu(msg, n); }
static int nb_au_mac;
static void midi_mac(void *ctx, const uint8_t *msg, int n) { (void)ctx; (void)n; nb_au_mac += (msg[0] & 0xF0) == 0xB0 || (msg[0] & 0xF0) == 0xC0; }
static void vers(machine_t *m, const uint8_t *ip, int port) { for (int i = 0; i < 2; i++) { memcpy(m->a_qui[i], ip, 4); m->port_de_qui[i] = port + i; } }

static uint32_t numero_ssrc = 0x12345678;
static machine_t *neuve(const uint8_t mac[6], fil_f fil) { machine_t *m = calloc(1, sizeof(*m)); memcpy(m->mac, mac, 6); m->fil = fil; m->session = true; numero_ssrc = numero_ssrc * 2654435761u + 77; return m; }
machine_t *ds_neuve(const uint8_t mac[6], const uint8_t ip[4], int port, fil_f fil)
{
    static bool fait; if (!fait) { synthe_init(); projet_defaut(&PROJET); seq_init(&PROJET); seq_appliquer(); fait = true; }
    machine_t *m = neuve(mac, fil); m->ds = true; rtp_init(&m->rtp, numero_ssrc, "TakoTakt DS", envoi, midi_ds, m); memcpy(m->config, ip, 4); m->port_config = port; m->voulue = true; vers(m, ip, port); return m;
}
machine_t *mac_neuf(const uint8_t mac[6], bool session, fil_f fil) { machine_t *m = neuve(mac, fil); rtp_init(&m->rtp, numero_ssrc, "MacBook", envoi, midi_mac, m); m->session = session; return m; }
void machine_libre(machine_t *m) { free(m); }
void machine_branche(machine_t *m, bool oui, uint32_t ms) { m->ms = ms; m->branche = oui; m->pret = false; m->dhcp = oui ? 1 : 0; m->dhcp_ms = ms; memset(m->ip, 0, 4); memset(m->arp, 0, sizeof(m->arp)); m->nf[0] = m->nf[1] = 0; if (oui) dhcp_dire(m, 1); }
void machine_adresse(machine_t *m, const uint8_t ip[4]) { m->branche = true; m->dhcp = 0; memcpy(m->ip, ip, 4); const uint8_t k[4] = { 255, 255, 255, 0 }; memcpy(m->masque, k, 4); memset(m->arp, 0, sizeof(m->arp)); adresse_prise(m); }
void machine_redemarre(machine_t *m, uint32_t ms)
{
    numero_ssrc = numero_ssrc * 2654435761u + 77; rtp_init(&m->rtp, numero_ssrc, m->ds ? "TakoTakt DS" : "MacBook", envoi, m->ds ? midi_ds : midi_mac, m); m->voulue = true; vers(m, m->config, m->port_config); machine_branche(m, true, ms);
}

void machine_tic(machine_t *m, uint32_t ms)
{
    m->ms = ms; if (!m->branche) return;
    if (ms - m->arp_ms >= 1000) { m->arp_ms = ms; for (int i = 0; i < 10; i++) { arp_t *e = &m->arp[i]; if (!e->etat) continue; if (++e->age >= 300 || (e->etat == 1 && e->age >= 5)) memset(e, 0, sizeof(*e)); else if (e->etat == 1) arp_dire(m, 1, NULL, e->ip); } }
    if ((m->dhcp == 1 || m->dhcp == 2) && ms - m->dhcp_ms > 2000) { m->dhcp_ms = ms; m->dhcp = 1; dhcp_dire(m, 1); }
    if (m->dhcp == 3 && m->ds && ms - m->renouvelle_ms > 60000) { m->renouvelle_ms = ms; dhcp_dire(m, 3); }
    if (m->veille_ms && ms - m->veille_ms > 300) { m->veille_ms = 0; m->branche = m->pret = false; return; }
    if (!m->pret || !m->session) return;
    const uint64_t t = (uint64_t)ms * 10 + 3;
    for (int c = 0; c < 2; c++)
    {
        const int combien = m->nf[c] < 16 ? m->nf[c] : 16;          // seize paquets par image, pas plus (reseau_tache)
        for (int i = 0; i < combien; i++)
        {
            recu_t *r = &m->file[c][i];
            if (r->n >= 4 && r->o[0] == 0xFF && r->o[1] == 0xFF && r->o[2] == 'I' && r->o[3] == 'N')
            {
                memcpy(m->a_qui[c], r->de, 4); m->port_de_qui[c] = r->port_de;
                if (!c) { memcpy(m->a_qui[1], r->de, 4); m->port_de_qui[1] = r->port_de + 1; memcpy(m->config, r->de, 4); m->port_config = r->port_de; }    // l'adresse est retenue
            }
            rtp_recevoir(&m->rtp, c, r->o, r->n, t);
        }
        memmove(m->file[c], m->file[c] + combien, sizeof(recu_t) * (size_t)(m->nf[c] - combien)); m->nf[c] -= combien;
    }
    rtp_tache(&m->rtp, t);
    if (m->ds)
    {
        // L'ordre de la boucle de la DS (source/main.c) : reseau_envoyer_midi, qui met dans un même paquet les messages de la même trame ;
        // puis le son d'une image, et ui_tache. Ce qu'elle dit d'elle part donc à l'image d'après, derrière l'accusé d'un cran plus neuf.
        uint8_t lot[256]; int n = 0; uint32_t trame = 0; midi_horodate_t e;
        while (seq_midi_horodate(&e)) { if (rom == ROM_DES_NEUF && (e.m[0] & 0xF0) == 0xB0 && !des_neuf(e.m[1])) continue; if (n && (e.trame != trame || n + e.n > 256)) { rtp_envoyer_midi(&m->rtp, lot, n, t); n = 0; } trame = e.trame; memcpy(lot + n, e.m, e.n); n += e.n; }
        if (n) rtp_envoyer_midi(&m->rtp, lot, n, t);
        for (int i = 0; i < 17; i++) seq_bloc();
        if (rom != ROM_D_AVANT) seq_dire_son(m->rtp.etat == RTP_CONNECTE && !strcmp(m->rtp.nom_distant, "Pupitre"));
    }
    if (m->joue && ms - m->joue_ms >= 20) { m->joue_ms = ms; const uint8_t n[7] = { 0x90, (uint8_t)(40 + ms / 20 % 30), 100, 0xF8, 0x80, 50, 0 }; rtp_envoyer_midi(&m->rtp, n, 7, t); }
}

bool en_ligne(const machine_t *m) { return m->pret && m->session && m->rtp.etat == RTP_CONNECTE; }
const char *avec_qui(const machine_t *m) { return m->rtp.nom_distant; }
int ouvertures(const machine_t *m) { return (int)m->rtp.ouvertures; }
int invitations(const machine_t *m) { return m->invitations; }
void mac_au_reglage(const machine_t *m, uint8_t ip[4], int *port) { memcpy(ip, m->config, 4); *port = m->port_config; }
bool a_une_adresse(const machine_t *m, uint8_t ip[4]) { memcpy(ip, m->ip, 4); return m->pret; }
void session_du_mac(machine_t *m, bool oui) { if (!oui) rtp_fermer(&m->rtp); m->session = oui; m->nf[0] = m->nf[1] = 0; }
void appeler(machine_t *m, uint32_t ms) { if (m->ds) vers(m, m->config, m->port_config); appel(m, ms); }
void appeler_a(machine_t *m, const uint8_t ip[4], uint32_t ms) { vers(m, ip, 5004); appel(m, ms); }
void ds_joue(machine_t *m, bool oui) { m->joue = oui; }
void ds_veille(machine_t *m) { rtp_fermer(&m->rtp); m->voulue = false; m->veille_ms = m->ms | 1; }

// L'ordre de son.h ; au-delà des réglages d'un patch : ce que mène le timbre, et l'écho du morceau.
enum { TIMBRE = 200, E_TEMPS, E_RETOUR, E_NIVEAU };
static const uint8_t QUI[23] = { P_COUPURE, P_RESO, P_LFO_HAUTEUR, P_VOLUME, P_PAN, P_AA, P_AD, P_AR, P_ECHO, P_SATURATION, P_BRUIT, P_AS, P_STEREO, P_LFO_FORME, P_LFO_VITESSE, P_LFO_TEMPO, P_LFO_FILTRE, P_TREMOLO, P_LFO_LARGEUR, TIMBRE, E_TEMPS, E_RETOUR, E_NIVEAU };
void ds_bras(int piste) { seq_piste_clavier(piste); }
static uint8_t *de_l_echo(int q) { return q == E_TEMPS ? &PROJET.echo_temps : q == E_RETOUR ? &PROJET.echo_retour : &PROJET.echo_niveau; }
int ds_valeur(int piste, int k)
{
    const int q = QUI[k]; if (q >= E_TEMPS) return *de_l_echo(q); if (piste > 3) return -1;
    return q == TIMBRE ? patch_timbre(&PROJET.pistes[piste].patch, PROJET.samples[piste][0]) : PROJET.pistes[piste].patch.p[q];
}
void ds_regle(int piste, int k, int v)
{
    const int q = QUI[k]; if (q >= E_TEMPS) { *de_l_echo(q) = (uint8_t)v; seq_appliquer(); return; } if (piste > 3) return;
    if (q == TIMBRE) /* formes 1 et 0 : carré et scie (synthe_interne.h) */ { PROJET.pistes[piste].patch.p[P_MODE] = v == TIMBRE_FM ? MODE_FM : MODE_MIX; PROJET.pistes[piste].patch.p[P_FORME1] = PROJET.pistes[piste].patch.p[P_FORME2] = v == TIMBRE_LARGEUR ? 1 : 0; synthe_patch(piste, &PROJET.pistes[piste].patch); return; }
    PROJET.pistes[piste].patch.p[q] = (uint8_t)v; synthe_param(piste, q, v);
}
int ds_controles(void) { return nb_controles; }
void ds_rom(int laquelle) { rom = laquelle; if (rom == ROM_D_AVANT) seq_dire_son(false); }
void ds_solo(bool oui) { PROJET.solo = oui; seq_appliquer(); }
int mac_reglages(void) { return nb_au_mac; }
void ds_texte(int k, int v, char t[24])
{
    static bool fait; if (!fait) synthe_init(); fait = true; char fr[24]; const int q = QUI[k];
    if (q == E_TEMPS) sprintf(fr, "%d/16", v); else if (q >= TIMBRE) sprintf(fr, "%d", v); else synthe_texte_valeur(q, v, fr);      // champ_texte, pieuvre/source/ui/champs.h
    dire_valeur(t, 24, fr, NULL);
}
void ds_nom(int k, char t[24]) { const int q = QUI[k]; snprintf(t, 24, "%s", dire(q == E_TEMPS ? "Écho" : q == E_RETOUR ? "Retour" : q == E_NIVEAU ? "Niveau" : q == TIMBRE ? "" : PARAMS[q].nom)); }
