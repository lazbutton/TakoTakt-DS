// Le duel : l'ensemble d'une console, relié pour de vrai à une autre. Le protocole est celui de la DS (../../source/coeur/ensemble.c,
// envoi.c) ; ce qui l'entoure (qui écrit à qui, quand on est perdu) est recopié de ../../source/ds/reseau.c, par la box comme sans box.
// La radio est un fil (une paire de prises) : chaque console y écrit ses paquets, puis « fin » ; l'autre lit jusqu'à « fin ». Les
// consoles avancent ainsi du même pas, à temps simulé : un essai refait donne le même résultat.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "duel.h"
#include "../../source/coeur/envoi.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/plateforme.h"

#define FILS_MAX 3
enum { FIN = 1, PAQUET, ASSOCIE, PARTI };               // les sortes de la radio ; à partir de 16, celles de l'essai
static int fils[FILS_MAX], nb_fils, perte;
static uint32_t g = 77;
typedef struct { int fil, n; uint8_t o[MIR_PAQUET + 32]; } recu_t;
static recu_t FILE_[64]; static int nb_recus;
void (*radio_entendre)(int, const uint8_t *, int);

static ens_t ens; static envoi_t envoi_pj; static projet_t *projet;
static int etat = ENS_E_AUCUN, voulu, attente; static bool box, pret;
static struct { bool la; uint32_t vu_ms; } M[ENS_MEMBRES_MAX + 1];
static uint32_t bonjour_ms, trame_ms; static uint8_t reponse[ENS_TAILLE_MEMBRE]; static int n_reponse;

void faux_reseau_tache(void);

static void ecrire(int f, const void *o, size_t n) { const uint8_t *p = o; while (n && fils[f] >= 0) { const ssize_t k = write(fils[f], p, n); if (k <= 0) { close(fils[f]); fils[f] = -1; return; } p += k; n -= (size_t)k; } }
static void dire(int f, int sorte, const void *o, int n) { uint8_t t[3] = { (uint8_t)sorte, (uint8_t)n, (uint8_t)(n >> 8) }; ecrire(f, t, 3); if (n) ecrire(f, o, (size_t)n); }
static bool lire(int f, void *o, size_t n) { uint8_t *p = o; while (n) { const ssize_t k = fils[f] < 0 ? -1 : read(fils[f], p, n); if (k <= 0) { if (fils[f] >= 0) close(fils[f]); fils[f] = -1; return false; } p += k; n -= (size_t)k; } return true; }
static void envoyer(int f, const uint8_t *o, int n) { g = g * 1664525u + 1013904223u; if (f < nb_fils && (int)((g >> 8) % 1000) >= perte) dire(f, PAQUET, o, n); }
void radio_relier(int nb, const int *f, int p) { nb_fils = nb; perte = p; memcpy(fils, f, sizeof(int) * (size_t)nb); }
void radio_dire(int sorte, const void *o, int n) { for (int f = 0; f < nb_fils; f++) dire(f, sorte, o, n); }
bool radio_vivant(void) { for (int f = 0; f < nb_fils; f++) if (fils[f] >= 0) return true; return false; }

void radio_echanger(void)
{
    for (int f = 0; f < nb_fils; f++) dire(f, FIN, NULL, 0);
    for (int f = 0; f < nb_fils; f++)
        for (;;)
        {
            static uint8_t o[65536]; uint8_t t[3]; if (!lire(f, t, 3)) break;
            const int n = t[1] | t[2] << 8; if (n && !lire(f, o, (size_t)n)) break;
            if (t[0] == FIN) break;
            if (t[0] == ASSOCIE || t[0] == PARTI) M[f + 1].la = t[0] == ASSOCIE;
            else if (t[0] == PAQUET && nb_recus < 64 && n <= (int)sizeof FILE_[0].o) { recu_t *r = &FILE_[nb_recus++]; r->fil = f; r->n = n; memcpy(r->o, o, (size_t)n); }
            else if (t[0] >= 16 && radio_entendre) radio_entendre(t[0], o, n);
        }
}

// --- L'ensemble, comme reseau.c ------------------------------------------------------------------------------------------------------
static uint16_t membres_la(void) { uint16_t m = 0; for (int a = 1; a <= ENS_MEMBRES_MAX; a++) if (ens.membres[a].present && !ens.membres[a].miroir) m |= (uint16_t)(1u << a); return m; }
static void preparer(void)
{
    static const ens_horloge_t h = { audio_tops_trame, audio_trame_tops }; if (pret) return;
    char nom[24]; reseau_nom_console(nom, sizeof nom); pret = true; ens_init(&ens, projet, &h, nom, (uint16_t)(getpid() | 1));
}
static void miroir_chef(void)
{
    const bool actif = ens.role == ENS_CHEF && ens_nb_miroirs(&ens) > 0; seq_miroir_capter(actif); if (!actif) return;
    static uint32_t perdues; if (seq_miroir_perdues() != perdues) { perdues = seq_miroir_perdues(); ens_miroir_perte(&ens); }
    seq_miroir_t d; while (seq_miroir_lire(&d)) ens_miroir_decision(&ens, &d);
    uint8_t patchs[NB_PISTES * NB_PARAMS], s[SEQ_MIROIR_ETAT]; for (int t = 0; t < NB_PISTES; t++) memcpy(patchs + t * NB_PARAMS, synthe_lire_patch(t)->p, NB_PARAMS);
    const uint64_t t = horloge_tops64(); seq_miroir_etat(s); ens_miroir_etat(&ens, t, patchs, s);
    static uint8_t p[MIR_PAQUET]; for (int a = 1; a <= nb_fils; a++) { const int n = M[a].la ? ens_miroir_paquet(&ens, a, t, p) : 0; if (n) envoyer(a - 1, p, n); }
}
static void recevoir(const recu_t *r)
{
    const uint64_t t = horloge_tops64(); const int sorte = envoi_sorte(r->o, r->n), aid = r->fil + 1; uint8_t a[ENVOI_TAILLE_ACCUSE], q[ENS_TAILLE_MEMBRE];
    if (ens.role == ENS_CHEF && sorte == PAQUET_ACCUSE) envoi_accuse(&envoi_pj, aid, r->o, r->n, t);
    else if (ens.role == ENS_MEMBRE && sorte == PAQUET_MORCEAU) { const int n = envoi_recevoir(&envoi_pj, r->o, r->n, t, ens.chef, a); if (n) envoyer(r->fil, a, n); }
    else if (ens.role == ENS_CHEF)
    {
        if (r->n < ENS_REPONSE_MIN || sorte != PAQUET_ENSEMBLE) return;
        if (box) { M[aid].la = true; M[aid].vu_ms = horloge_ms(); }
        ens_recevoir_membre(&ens, aid, r->o, r->n, t);
    }
    else if (ens.role == ENS_MEMBRE && box && r->n >= 2 && r->o[0] == 'T' && r->o[1] == 'M') { if (ens_miroir_recevoir(&ens, r->o, r->n, t)) envoyer(r->fil, q, ens_trame_membre_a(&ens, q, ens.t_vu ? t - ens.t_vu : 0)); }
    else if (ens.role == ENS_MEMBRE)
    {   // sans box, la réponse est prête d'avance : la radio l'envoie d'elle-même ; par la box, elle dit le temps où la trame a attendu
        if (!box && n_reponse) envoyer(r->fil, reponse, n_reponse);
        const uint32_t avant = ens.recues; ens_recevoir_chef(&ens, r->o, r->n, t); if (ens.recues == avant) return;
        trame_ms = horloge_ms(); if (box || etat == ENS_E_PERDU) etat = ENS_E_MEMBRE;
        if (box) envoyer(r->fil, q, ens_trame_membre_a(&ens, q, 0)); else n_reponse = ens_trame_membre(&ens, reponse);
    }
}
void radio_tour(void)
{
    faux_reseau_tache();
    if (attente && !--attente)
    {   // sans box, la radio a changé de mode
        if (etat == ENS_E_PREPARATION && voulu == ENS_E_CHEF) { ens_mener(&ens, false); etat = ENS_E_CHEF; }
        else if (etat == ENS_E_PREPARATION) etat = voulu;
        else if (etat == ENS_E_CONNEXION) { char nom[NOM_MAX]; snprintf(nom, sizeof nom, "%s", ens.chef); ens_rejoindre(&ens, nom, false); n_reponse = ens_trame_membre(&ens, reponse); etat = ENS_E_MEMBRE; trame_ms = horloge_ms(); radio_dire(ASSOCIE, NULL, 0); }
    }
    for (int i = 0; i < nb_recus; i++) recevoir(&FILE_[i]);
    nb_recus = 0;
    const uint32_t ms = horloge_ms();
    if (etat == ENS_E_CHEF)
    {
        uint16_t masque = 0; for (int a = 1; a <= nb_fils; a++) { if (box && M[a].la && ms - M[a].vu_ms > 3000) M[a].la = false; if (M[a].la) masque |= (uint16_t)(1 << a); }
        ens_associes(&ens, masque); static uint8_t c[ENS_TAILLE_CHEF], m[ENVOI_TAILLE_PAQUET]; int aid;
        if (ens_nb_membres(&ens) > 0 && ens_a_envoyer(&ens, horloge_tops64())) { const int n = ens_trame_chef(&ens, horloge_tops64(), c); for (int a = 1; a <= nb_fils; a++) if (M[a].la) envoyer(a - 1, c, n); }
        for (int k = 0, n; k < ENVOI_RAFALE && (n = envoi_paquet(&envoi_pj, horloge_tops64(), membres_la(), &aid, m)) > 0; k++) envoyer(aid - 1, m, n);
    }
    else if (ens.role == ENS_MEMBRE && etat != ENS_E_AUCUN)
    {
        if (etat == ENS_E_MEMBRE && ms - trame_ms > 2000) etat = ENS_E_PERDU;
        if (box && ((etat == ENS_E_CONNEXION && ms - bonjour_ms >= 200) || (etat == ENS_E_PERDU && ms - bonjour_ms >= 500))) { uint8_t r[ENS_TAILLE_MEMBRE]; bonjour_ms = ms; envoyer(0, r, ens_trame_membre(&ens, r)); }
    }
    miroir_chef();
}
void reseau_tache(void) { }                 // (c'est radio_tour, quatre fois par image)

void ensemble_init(projet_t *p) { projet = p; envoi_init(&envoi_pj); }
static bool libre(void) { return etat == ENS_E_AUCUN || etat == ENS_E_IMPOSSIBLE; }
static bool vers(int quoi) { if (!libre() && !(quoi == ENS_E_CHEF && etat == ENS_E_RECHERCHE)) return false; preparer(); box = false; voulu = quoi; attente = 12; etat = ENS_E_PREPARATION; return true; }
bool ensemble_mener(bool par_box)
{
    envoi_arreter(&envoi_pj); if (!par_box) return vers(ENS_E_CHEF);
    if (!libre() || reseau_etat() != WIFI_CONNECTE) return false;
    preparer(); memset(M, 0, sizeof M); box = true; ens_mener(&ens, true); etat = ENS_E_CHEF; return true;
}
bool ensemble_chercher(void) { return etat == ENS_E_RECHERCHE || vers(ENS_E_RECHERCHE); }
int ensemble_liste(chef_trouve_t *l, int max) { if (etat != ENS_E_RECHERCHE || max < 1) return 0; l[0] = (chef_trouve_t){ .nom = "Tako", .membres = 1, .max = 16, .ouvert = true, .force = 80 }; return 1; }
bool ensemble_rejoindre(const chef_trouve_t *c) { if (etat != ENS_E_RECHERCHE || !c->ouvert) return false; snprintf(ens.chef, sizeof ens.chef, "%s", c->nom); attente = 12; etat = ENS_E_CONNEXION; return true; }
bool ensemble_rejoindre_adresse(const uint8_t ip[4], bool miroir)
{
    if (!libre() || reseau_etat() != WIFI_CONNECTE || !ip[0]) return false;
    char nom[20]; snprintf(nom, sizeof nom, "%u.%u.%u.%u", ip[0], ip[1], ip[2], ip[3]); preparer(); box = true;
    if (miroir) ens_rejoindre_miroir(&ens, nom); else ens_rejoindre(&ens, nom, true);
    bonjour_ms = horloge_ms() - 1000; trame_ms = 0; etat = ENS_E_CONNEXION; return true;
}
void ensemble_quitter(void)
{
    if (etat == ENS_E_AUCUN) return;
    envoi_arreter(&envoi_pj); if (!box && ens.role == ENS_MEMBRE) radio_dire(PARTI, NULL, 0);
    ens_quitter(&ens); memset(M, 0, sizeof M); if (box) { box = false; etat = ENS_E_AUCUN; return; }
    voulu = ENS_E_AUCUN; attente = 12; etat = ENS_E_PREPARATION;
}
bool ensemble_par_box(void) { return box && etat != ENS_E_AUCUN; }
int ensemble_etat(void) { return etat; }
ens_t *ensemble(void) { return &ens; }
envoi_t *ensemble_envoi(void) { return &envoi_pj; }
bool ensemble_envoyer(void) { const uint16_t m = membres_la(); if (etat != ENS_E_CHEF || !m) return false; envoi_projet(&envoi_pj, projet, m, horloge_tops64()); return true; }
const char *ensemble_texte(void)
{
    static const char *const T[] = { "Seule", "Préparation…", "Chef", "Recherche…", "Connexion…", "Membre", "Chef perdu", "Radio refusée" };
    return etat == ENS_E_MEMBRE && ens_chef_muet(&ens, horloge_tops64()) ? "Chef muet" : T[etat];
}
