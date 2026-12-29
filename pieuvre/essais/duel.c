// LE DUEL : l'interface d'aujourd'hui et la nouvelle, l'une contre l'autre. Deux programmes entiers (le cœur, le séquenceur, le synthé, une
// interface) reliés par le vrai protocole de l'ensemble, paquet par paquet : l'un mène, l'autre en est le miroir, ou un membre.
//
//   ./duel                tous les duels, dans les deux sens (ce que fait make)
//   ./duel <gestes> <graine>
//   ./duel_<interface>_<voix> <rôle> …     une console : lancée par duel, avec son fil
//
// - miroir : le chef passe par toutes ses pages, puis fait des gestes au hasard, joue, change de projet, se tait, revient. Après chaque
//   geste ou presque, les deux consoles disent ce que montre leur écran (duel_regard, duel_ui.h) : la même page, la même piste, la même
//   case, les mêmes valeurs. Les écrans du miroir sont ceux d'un dessin complet ; ses touches ne font rien ; et la vue de son chef,
//   abîmée au hasard, ne le fait pas planter.
// - groupe : un chef et un membre, par la box et sans box ; ils jouent ensemble, le projet part et s'ouvre.
// - jumelles : les deux interfaces, chacune de son côté, reçoivent les mêmes gestes ; à chaque fois, la vue qu'elles écriraient pour un
//   miroir est la même à l'octet près.
// Une console de 32 voix est une machine forte (l'iPhone) ; de 16, une DS. Les écrans des miroirs : captures/duel/.
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <unistd.h>

#ifdef CONSOLE
#include <nds.h>
#include "duel.h"
#include "../../essais/faux_ds.h"
#include "../../source/coeur/envoi.h"
#include "../../source/coeur/fichier_son.h"
#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/plateforme.h"
#include "../../source/ds/rendu_projet.h"
#include "../../source/ds/ui.h"
#include "../../source/ds/ui_ids.h"

void dessin_init(void);
void dessin_envoyer(void);
void zones_oublier(int e);
bool ui_essai_centre(int genre, int id, int *x, int *y);
int ui_essai_nb_elements(void);
void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h);
int ui_essai_page(void);
int ui_essai_section(void);

static projet_t P; static config_t C;
static int echecs, controles, images; static const char *NOM = ""; static char contexte[128];
#define VERIFIER(ok, ...) do { controles++; if (!(ok)) { if (echecs++ < 12) { printf("  ÉCHEC %s, %s : ", NOM, contexte); printf(__VA_ARGS__); printf("\n"); fflush(stdout); } } } while (0)
static uint32_t graine = 1;
static uint32_t hasard(uint32_t n) { graine = graine * 1664525u + 1013904223u; return (graine >> 8) % n; }

// --- Ce que les deux consoles se disent, à côté du protocole ---
enum { REGARD = 16, FENETRE, VUE, GESTE, BILAN, PROJET };
#define REGARD_MAX 8192
#define REGARDS 48
typedef struct { char t[REGARDS][REGARD_MAX]; int n; } regards_t;
static regards_t A, B;                                      // le chef ; ici
static bool regarde, fini; static char fenetre[48]; static uint8_t geste[16]; static bool geste_la; static uint8_t vue_recue[ENS_VUE]; static bool vue_la;
static projet_t projet_recu; static bool projet_la;
static void garder(regards_t *R, const char *t, int n) { if (R->n < REGARDS) { memcpy(R->t[R->n], t, (size_t)n); R->t[R->n++][n] = 0; } }
static void entendre(int sorte, const uint8_t *o, int n)
{
    switch (sorte)
    {
        case REGARD: garder(&A, (const char *)o, n); regarde = true; break;
        case FENETRE: snprintf(fenetre, sizeof fenetre, "%.*s", n, (const char *)o); break;
        case GESTE: memcpy(geste, o, (size_t)n); geste_la = true; break;
        case VUE: memcpy(vue_recue, o, ENS_VUE); vue_la = true; break;
        case PROJET: memcpy(&projet_recu, o, sizeof projet_recu); projet_la = true; break;
        case BILAN: fini = true; break;
    }
}

// Une image, en quatre sous-pas : le réseau y tourne plus vite que l'écran, comme pour de vrai.
static void image(uint32_t touches, bool stylet, int x, int y)
{
    static int16_t son[2 * 200]; static uint64_t trames, passe;
    faux_entrees(touches, stylet, x, y);
    for (int k = 0; k < 4; k++)
    {
        const int n = k & 1 ? 136 : 137; moteur_rendre(son, n); trames += (uint64_t)n; const uint64_t us = trames * 1023 * 1000000 / 33513982; faux_temps((uint32_t)(us - passe)); passe = us;
        radio_tour(); if (k == 3) { ui_tache(); ui_dessiner(0); ui_dessiner(1); dessin_envoyer(); }
        radio_echanger();
    }
    images++;
}
static void attendre(int n) { while (n-- > 0) image(0, false, 0, 0); }
static void touche(uint32_t k) { image(k, false, 0, 0); image(0, false, 0, 0); }
static void stylet(int x, int y) { image(0, true, x, y); image(0, true, x, y); image(0, false, x, y); }
static bool toucher(int genre, int id) { int x, y; if (!ui_essai_centre(genre, id, &x, &y)) return false; stylet(x, y); return true; }

// Les écrans d'ici, gardés pour être regardés.
void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int echelle);
static void capture(const char *nom)
{
    static uint16_t h[256 * 192], b[256 * 192]; char f[160]; duel_image(0, h); duel_image(1, b); snprintf(f, sizeof f, "captures/duel/%s-%s.png", NOM, nom); png_ecrire(f, h, b, 1);
}

// --- La carte du chef : des sons du Lab que l'autre n'a pas ---
static uint8_t octets[400000]; static uint32_t nb_octets;
static bool ecrire(void *ctx, const void *o, uint32_t n) { (void)ctx; if (nb_octets + n > sizeof octets) return false; memcpy(octets + nb_octets, o, n); nb_octets += n; return true; }
static void poser(const char *nom, const patch_t *patch, uint32_t tete, uint32_t boucle, const fson_table_t *table)
{
    const uint32_t trames = tete + boucle; int16_t *e = calloc(trames ? trames : 1, sizeof *e); for (uint32_t i = 0; i < trames; i++) e[i] = (int16_t)(((int)(i % 512) - 256) * 90);
    const fson_sample_t s = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1, .zones = { { .racine = 60, .derniere = 127, .tete = tete, .boucle = boucle } } };
    const fson_son_t f = { .nom = nom, .patch = patch ? patch : &PREREGLAGES[0].patch, .sample = patch ? NULL : &s, .zones = { e }, .table = table };
    char fichier[FICHIER_MAX]; nb_octets = 0; VERIFIER(fson_ecrire(&f, ecrire, NULL) == FSON_OK, "« %s » ne s'écrit pas", nom); projet_fichier_de(nom, fichier); faux_son(fichier, octets, nb_octets); free(e);
}
static void demarrer(bool sons)
{
    synthe_init(); projet_defaut(&P); config_defaut(&C); faux_carte(true); stockage_vivant = true; faux_reseau_init();
    if (sons)
    {
        static const fson_table_t T = { .cycle = 512, .nb_cycles = 63 }; patch_t p = PREREGLAGES[3].patch; p.p[P_COUPURE] ^= 5;
        poser("Verre doux", &PREREGLAGES[20].patch, 0, 0, NULL); poser("Brume large", &p, 0, 0, NULL); poser("Boréale", NULL, 12000, 30000, NULL); poser("Kick sec", NULL, 6000, 0, NULL); poser("Tables", NULL, 0, 512 * 63, &T);
    }
    seq_init(&P); ensemble_init(&P); ui_init(&P, &C); dessin_init(); zones_oublier(0); zones_oublier(1); attendre(96);
    C.wifi = 2; strcpy(C.ssid, "Box"); memcpy(C.chef_ip, (uint8_t[4]){ 192, 168, 1, 42 }, 4); C.ens_box = 1; C.wifi_fixe = 1; C.automatique = 0; reseau_wfc(); attendre(2);
}

// Un geste au hasard : des éléments de l'écran, des touches, la croix, du MIDI. Pas ce qui coupe la radio, ferme le groupe ou quitte la ROM.
static bool interdit(int genre, int id)
{
    static const int NON[] = { B_QUITTER, B_COUPER, B_WFC, B_CHERCHER, B_AUTRE_JEU, B_WIFI, B_AU_MAC, B_DU_MAC, B_MAJ, B_SESSION, B_WIFI_FIXE, B_PAR_BOX };
    if (genre == W_AP || genre == W_CHEF) return true;
    for (int i = 0; genre == W_BOUTON && i < (int)(sizeof NON / sizeof NON[0]); i++) if (id == NON[i]) return true;
    return false;
}
static void geste_au_hasard(int numero)
{
    static const uint32_t K[] = { KEY_A, KEY_B, KEY_X, KEY_Y, KEY_L, KEY_R, KEY_SELECT, KEY_START, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT };
    const uint32_t r = hasard(100); const int n = ui_essai_nb_elements(); int genre, id, x, y, l, h; if (!n) { attendre(2); return; }
    ui_essai_element_n((int)hasard((uint32_t)n), &genre, &id, &x, &y, &l, &h);
    if (r < 65 && interdit(genre, id)) return;
    if (r < 50) { const int px = x + (int)hasard((uint32_t)l), py = y + (int)hasard((uint32_t)h), tenu = hasard(8) ? 1 + (int)hasard(3) : 30; snprintf(contexte, sizeof contexte, "geste %d, toucher %d/%d", numero, genre, id); for (int k = 0; k < tenu; k++) image(0, true, px, py); image(0, false, px, py); }
    else if (r < 65)
    {
        const int px = x + l / 2, py = y + h / 2, dx = (int)hasard(81) - 40, dy = (int)hasard(81) - 40; snprintf(contexte, sizeof contexte, "geste %d, glisser %d/%d", numero, genre, id);
        for (int k = 0; k <= 4; k++) { const int a = px + dx * k / 4, b = py + dy * k / 4; image(0, true, a < 0 ? 0 : a > 255 ? 255 : a, b < 0 ? 0 : b > 191 ? 191 : b); }
        image(0, false, px, py);
    }
    else if (r < 88)
    {   // (A sur un élément interdit : la croix y est peut-être)
        uint32_t k = K[hasard(12)]; if (k == KEY_A) for (int i = 0; i < n; i++) { ui_essai_element_n(i, &genre, &id, &x, &y, &l, &h); if (interdit(genre, id)) k = KEY_DOWN; }
        snprintf(contexte, sizeof contexte, "geste %d, touche %x", numero, k); if (hasard(8)) touche(k); else { for (int i = 0; i < 30; i++) image(k, false, 0, 0); image(0, false, 0, 0); }
    }
    else { const uint8_t m[3] = { (uint8_t)(0x90 | hasard(16)), (uint8_t)hasard(128), (uint8_t)hasard(128) }; snprintf(contexte, sizeof contexte, "geste %d, MIDI", numero); seq_midi_recu(m, 3); image(0, false, 0, 0); }
    if (rendu_projet_en_cours() && rendu_projet_octets() > 1024 * 1024) rendu_projet_annuler();
}

// --- Le miroir ------------------------------------------------------------------------------------------------------------------------
// Le chef dit ce qu'il montre, quatorze images de suite ; le miroir garde ce qu'il montre pendant ce temps : l'une doit être la même (il a
// quelques images de retard, et le morceau avance).
static void regarder(const char *nom)
{
    static char t[REGARD_MAX]; attendre(10); radio_dire(REGARD, t, duel_regard(t, REGARD_MAX));
    for (int i = 0; i < 14; i++) { image(0, false, 0, 0); radio_dire(REGARD, t, duel_regard(t, REGARD_MAX)); }
    radio_dire(FENETRE, nom, (int)strlen(nom)); image(0, false, 0, 0);
}
static void lignes_en_plus(const char *a, const char *b, const char *de)
{   // les lignes de a qui ne sont pas dans b
    int dites = 0; for (const char *p = a; *p; ) { const size_t n = strcspn(p, "\n"); char l[256]; snprintf(l, sizeof l, "\n%.*s\n", (int)(n > 250 ? 250 : n), p); const bool la = !strncmp(b, l + 1, strlen(l) - 1) || strstr(b, l); if (!la && dites++ < 6) printf("      %s : %.*s\n", de, (int)n, p); p += n + (p[n] == '\n'); }
}
static void juger(void)
{
    snprintf(contexte, sizeof contexte, "%s", fenetre); int i = 0, k = 0; bool meme = false;
    for (i = 0; i < A.n && !meme; i++) for (k = 0; k < B.n && !meme; k++) meme = !strcmp(A.t[i], B.t[k]);
    VERIFIER(meme, "le miroir ne montre pas ce que montre son chef"); if (!meme && echecs <= 12 && A.n && B.n) { lignes_en_plus(A.t[A.n - 1], B.t[B.n - 1], "chef  "); lignes_en_plus(B.t[B.n - 1], A.t[A.n - 1], "miroir"); }
    const int faux = duel_ecrans(); VERIFIER(!faux, "ses écrans : %d pixels ou cadres en faute", faux); if (fenetre[0] != '#') capture(fenetre); else if (faux) capture(fenetre + 1);
    A.n = B.n = 0; regarde = false; fenetre[0] = 0;
}
static void chef_miroir(int gestes)
{
    demarrer(true); toucher(W_ONGLET, 3); toucher(W_SECTION, SECTION_ENSEMBLE); toucher(W_BOUTON, B_MENER); VERIFIER(ensemble_etat() == ENS_E_CHEF, "ne mène pas : %s", ensemble_texte());
    for (int i = 0; i < 600 && !(ens_nb_miroirs(ensemble()) && ensemble()->membres[1].recu); i++) image(0, false, 0, 0);
    VERIFIER(ens_nb_miroirs(ensemble()) == 1, "personne ne le suit"); attendre(200); regarder("groupe"); char nom[48];
    // Compo, toutes ses pages
    toucher(W_ONGLET, 0); for (int p = 0; p <= NB_PISTES; p++) { if (p) toucher(W_PISTE, p); snprintf(nom, sizeof nom, "pas-%d", p); regarder(nom); if (toucher(W_BOUTON, B_ONGLET_PISTE)) { snprintf(nom, sizeof nom, "pas-%d-piste", p); regarder(nom); toucher(W_BOUTON, B_ONGLET_PAS); } }
    toucher(W_ONGLET, 1); toucher(W_ACCORD, 2); regarder("accords"); toucher(W_BOUTON, B_TONALITE); regarder("accords-tonalite"); toucher(W_BOUTON, B_TONALITE);
    toucher(W_ONGLET, 2); toucher(W_PISTE, 0);
    for (int k = 0; k <= GROUPE_PIANO; k++) for (int s = 0; !s || duel_present(W_BOUTON, B_SOUS_PAGE + s); s++) { toucher(W_GROUPE, k); if (s) toucher(W_BOUTON, B_SOUS_PAGE + s); snprintf(nom, sizeof nom, "son-%d-%d", k, s); regarder(nom); if (k == GROUPE_PIANO) break; }
    // la vue des sons, d'un bout à l'autre ; ceux de la carte, un par un : un patch, un sample, une table d'ondes
    toucher(W_GROUPE, 0); toucher(W_BOUTON, B_SONS); regarder("sons"); toucher(W_BOUTON, B_PRE_PREC); regarder("sons-carte"); VERIFIER(duel_present(W_PREREGLAGE, 4), "la vue des sons ne montre pas les cinq de la carte");
    for (int i = 0; i < 5; i++)
    {
        if (!toucher(W_PREREGLAGE, i)) continue;
        attendre(20); snprintf(nom, sizeof nom, "sons-ecoute-%d", i); regarder(nom); toucher(W_PREREGLAGE, i); attendre(20); snprintf(nom, sizeof nom, "sons-choisi-%d", i); regarder(nom);
        toucher(W_BOUTON, B_SONS); if (duel_present(W_GROUPE, 0)) { toucher(W_GROUPE, 0); snprintf(nom, sizeof nom, "son-carte-%d", i); regarder(nom); if (duel_present(W_GROUPE, GROUPE_GRAIN)) { toucher(W_GROUPE, GROUPE_GRAIN); regarder("#grain"); toucher(W_GROUPE, 0); } }
        if (!duel_present(W_PREREGLAGE, i)) { toucher(W_BOUTON, B_SONS); if (!duel_present(W_PREREGLAGE, i)) regarder("#vue"); }
    }
    if (duel_present(W_PREREGLAGE, 0)) toucher(W_BOUTON, B_SONS);
    // la batterie : ses trois fûts, l'un sur un sample
    toucher(W_PISTE, PISTE_BATTERIE); for (int f = 0; f < NB_FUTS; f++) { toucher(W_FUT, f); snprintf(nom, sizeof nom, "futs-%d", f); regarder(nom); }
    if (toucher(W_BOUTON, B_FUT_SAMPLE)) { attendre(20); regarder("futs-sample"); for (int i = 0; i < 4 && !duel_present(W_PREREGLAGE, 2); i++) attendre(2); toucher(W_PREREGLAGE, 2); toucher(W_PREREGLAGE, 2); attendre(20); regarder("futs-sample-choisi"); if (duel_present(W_BOUTON, B_SONS)) toucher(W_BOUTON, B_SONS); regarder("futs-sample-page"); }
    toucher(W_ONGLET, 3); for (int s = 0; s <= SECTION_RENDUS; s++) if (toucher(W_SECTION, s)) { snprintf(nom, sizeof nom, "reglages-%d", s); regarder(nom); }
    if (duel_present(W_BOUTON, B_RENDUS)) { toucher(W_BOUTON, B_RENDUS); attendre(6); regarder("rendus-en-cours"); toucher(W_BOUTON, B_RENDUS + 1); attendre(4); regarder("rendus-annule"); }
    toucher(W_SECTION, SECTION_PROJET); toucher(W_BOUTON, B_ENREG_SOUS); regarder("clavier"); toucher(W_BOUTON, B_CLAVIER_ANNULER);
    // Live, en jouant
    touche(KEY_R); touche(KEY_START); for (int k = 0; k < 4; k++) { toucher(W_ONGLET, k); snprintf(nom, sizeof nom, "live-%d", k); regarder(nom); }
    toucher(W_ONGLET, 2); { int x, y; if (ui_essai_centre(W_XY, 0, &x, &y)) { for (int i = 0; i < 30; i++) image(0, true, x + 20, y - 10); static char t[REGARD_MAX]; for (int i = 0; i < 14; i++) { image(0, true, x + 20, y - 10); radio_dire(REGARD, t, duel_regard(t, REGARD_MAX)); } radio_dire(FENETRE, "live-filtre-tenu", 16); image(0, true, x + 20, y - 10); image(0, false, 0, 0); } }
    touche(KEY_START); touche(KEY_START); touche(KEY_R); attendre(20);
    // un autre projet
    toucher(W_ONGLET, 3); toucher(W_SECTION, SECTION_PROJET); toucher(W_BOUTON, B_SUITE); toucher(W_BOUTON, B_NOUVEAU); toucher(W_BOUTON, B_NOUVEAU); attendre(30); regarder("projet-neuf");
    if (!duel_present(W_BOUTON, B_DEMO)) toucher(W_BOUTON, B_SUITE);
    toucher(W_BOUTON, B_DEMO); toucher(W_BOUTON, B_DEMO); attendre(30); regarder("projet-demo");
    for (int e = 0; e < gestes && echecs < 5 && radio_vivant(); e++) { geste_au_hasard(e); if (e % 3 == 0) { snprintf(nom, sizeof nom, "#%.40s", contexte); regarder(nom); } }
    // il quitte le groupe ; le miroir le cherche, puis le retrouve
    snprintf(contexte, sizeof contexte, "la fin"); if (seq_joue()) touche(KEY_START);
    ensemble_quitter(); attendre(200); ensemble_mener(true); for (int i = 0; i < 400 && !ens_nb_miroirs(ensemble()); i++) image(0, false, 0, 0);
    VERIFIER(ens_nb_miroirs(ensemble()) == 1, "le miroir ne revient pas"); attendre(120); regarder("revenu"); radio_dire(BILAN, NULL, 0); image(0, false, 0, 0);
}
static void suivre_miroir(void)
{
    demarrer(false); snprintf(contexte, sizeof contexte, "au départ"); toucher(W_ONGLET, 3); toucher(W_SECTION, SECTION_ENSEMBLE); toucher(W_BOUTON, B_MIROIR); VERIFIER(seq_role() == ENS_MIROIR, "pas miroir : %s", ensemble_texte());
    static char t[REGARD_MAX]; bool perdu = false; int muet = 0;
    while (!fini && radio_vivant())
    {
        image(0, false, 0, 0); if (regarde) garder(&B, t, duel_regard(t, REGARD_MAX));
        if (fenetre[0])
        {
            juger();
            if (hasard(4) == 0)
            {   // (un sample que sa carte n'a pas se dit aussi) ses touches ne font rien : la fenêtre d'après le dira ; ici, il le dit
                static const uint32_t K[] = { KEY_A, KEY_B, KEY_X, KEY_Y, KEY_L, KEY_R, KEY_START, KEY_UP, KEY_RIGHT }; const projet_t avant = P; const bool jouait = seq_joue(); if (hasard(2)) touche(K[hasard(9)]); else stylet((int)hasard(256), (int)hasard(192));
                VERIFIER(strstr(duel_message(), "SELECT") || strstr(duel_message(), "sample"), "touché, il ne dit pas qu'il est un miroir : « %s »", duel_message()); if (!jouait && !seq_joue()) VERIFIER(!memcmp(avant.nom, P.nom, sizeof P.nom), "toucher le miroir a changé le projet");
                if (!perdu && controles % 7 == 0) capture("aide");
            }
        }
        // son chef se tait, puis il le perd
        if (ensemble_etat() == ENS_E_MEMBRE && ens_chef_muet(ensemble(), horloge_tops64()) && !muet++) { capture("chef-muet"); VERIFIER(!duel_ecrans(), "chef muet : ses écrans"); }
        if (ensemble_etat() == ENS_E_PERDU && !perdu) { perdu = true; attendre(4); capture("chef-perdu"); VERIFIER(!duel_ecrans(), "chef perdu : ses écrans"); }
    }
    VERIFIER(perdu, "il n'a pas vu son chef partir"); VERIFIER(ensemble()->mir.sauts > 0, "il n'a jamais reçu l'état entier");
    // SELECT tenu : il le quitte, et garde son projet
    for (int i = 0; i < 70; i++) image(KEY_SELECT, false, 0, 0);
    attendre(4); VERIFIER(seq_role() == ENS_SEUL && ui_essai_section() == SECTION_ENSEMBLE, "SELECT tenu : rôle %d", seq_role()); capture("quitte"); VERIFIER(!duel_ecrans(), "quitté : ses écrans");
    // la dernière vue, abîmée : n'importe quel octet n'importe où, il reste debout, dans ses bornes
    ensemble_rejoindre_adresse(C.chef_ip, true); attendre(2); static uint8_t v[ENS_VUE]; snprintf(contexte, sizeof contexte, "vue abîmée");
    const char *combien = getenv("ABIMEES");             // ABIMEES=40000 ./duel … : plus de vues
    for (int i = 0; i < (combien ? atoi(combien) : 1500) && echecs < 5; i++)
    {
        memcpy(v, ensemble()->mir.etat + (sizeof ensemble()->mir.etat - ENS_VUE), ENS_VUE); const int k = i % 3 ? 1 + (int)hasard(12) : ENS_VUE; for (int j = 0; j < k; j++) v[k == ENS_VUE ? (uint32_t)j : hasard(ENS_VUE)] = (uint8_t)hasard(256);
        duel_vue_lire(v); VERIFIER(duel_bornes(), "une vue abîmée le met hors de ses bornes"); ui_dessiner(0); ui_dessiner(1); duel_regard(t, REGARD_MAX); if (i % 10 == 0) { const int faux = duel_ecrans(); VERIFIER(faux < 1000, "ses écrans : %d", faux); }
    }
}

// --- Le groupe ------------------------------------------------------------------------------------------------------------------------
static void groupe_chef(bool box)
{
    demarrer(false); C.ens_box = box; toucher(W_ONGLET, 3); toucher(W_SECTION, SECTION_ENSEMBLE); toucher(W_BOUTON, B_MENER); attendre(8); VERIFIER(ensemble_etat() == ENS_E_CHEF && ensemble_par_box() == box, "ne mène pas : %s", ensemble_texte());
    for (int i = 0; i < 900 && !ens_nb_membres(ensemble()); i++) image(0, false, 0, 0);
    VERIFIER(ens_nb_membres(ensemble()) == 1, "personne"); attendre(120); capture("chef"); VERIFIER(!duel_ecrans(), "ses écrans"); VERIFIER(ensemble()->membres[1].etat & ENS_CALE, "le membre n'est pas calé");
    // le projet part
    strcpy(P.nom, "Pour deux"); P.pistes[1].pas[7].on = 1; toucher(W_BOUTON, B_ENVOYER); image(0, false, 0, 0); capture("chef-envoie"); attendre(90); VERIFIER(ensemble_envoi()->membres[1].etat == ENVOI_RECU, "l'envoi : état %d", ensemble_envoi()->membres[1].etat); capture("chef-envoye"); radio_dire(PROJET, &P, sizeof P); attendre(60);
    // ils jouent ; le tempo change en route ; le membre demande l'arrêt
    touche(KEY_START); attendre(300); capture("chef-joue"); VERIFIER(!duel_ecrans(), "en jouant : ses écrans"); P.tempo = 138; int pire = 0;
    for (int i = 0; i < 240; i++) { image(0, false, 0, 0); if (i > 120) { const int e = abs(ensemble()->membres[1].ecart_us); pire = e > pire ? e : pire; } }
    VERIFIER(seq_joue() && ensemble()->membres[1].etat & ENS_JOUE, "le membre ne joue pas"); VERIFIER(pire < 4200, "le membre s'écarte de %d µs (un sous-pas en dure 4170)", pire); radio_dire(FENETRE, "arret", 5);
    for (int i = 0; i < 120 && seq_joue(); i++) image(0, false, 0, 0);
    VERIFIER(!seq_joue(), "l'arrêt demandé par le membre n'arrête rien"); attendre(30); toucher(W_BOUTON, B_QUITTER); toucher(W_BOUTON, B_QUITTER); attendre(20); VERIFIER(seq_role() == ENS_SEUL, "pas quitté : %s", ensemble_texte()); attendre(200); radio_dire(BILAN, NULL, 0); image(0, false, 0, 0);
}
static void groupe_membre(bool box)
{
    demarrer(false); C.ens_box = box; attendre(20); toucher(W_ONGLET, 3); toucher(W_SECTION, SECTION_ENSEMBLE); toucher(W_BOUTON, B_REJOINDRE); attendre(8);
    if (!box) { VERIFIER(ensemble_etat() == ENS_E_RECHERCHE && duel_present(W_CHEF, 0), "aucun chef : %s", ensemble_texte()); capture("membre-cherche"); toucher(W_CHEF, 0); }
    snprintf(contexte, sizeof contexte, "membre"); for (int i = 0; i < 600 && !(ensemble_etat() == ENS_E_MEMBRE && ensemble()->cale); i++) image(0, false, 0, 0);
    VERIFIER(ensemble()->cale && seq_role() == ENS_MEMBRE, "pas calé : %s", ensemble_texte()); attendre(30); capture("membre"); VERIFIER(!duel_ecrans(), "ses écrans"); bool ouvert = false, joue = false;
    while (!fini && radio_vivant())
    {
        image(0, false, 0, 0);
        if (ensemble_envoi()->pret && !ouvert && projet_la)
        {
            ouvert = true; attendre(4); capture("membre-recu"); VERIFIER(!duel_ecrans(), "un projet reçu : ses écrans"); VERIFIER(!memcmp(&ensemble_envoi()->recu, &projet_recu, sizeof(projet_t)), "le projet reçu n'est pas celui du chef");
            toucher(W_BOUTON, B_RECU_OUVRIR); toucher(W_BOUTON, B_RECU_OUVRIR); attendre(4); VERIFIER(!strcmp(P.nom, "Pour deux") && P.pistes[1].pas[7].on, "ouvert : « %s »", P.nom); capture("membre-ouvert");
        }
        if (seq_joue() && !joue && images % 60 == 0) { joue = true; capture("membre-joue"); VERIFIER(!duel_ecrans(), "en jouant : ses écrans"); }
        if (fenetre[0]) { VERIFIER(P.tempo == 138, "le tempo du chef : %d", P.tempo); fenetre[0] = 0; touche(KEY_START); VERIFIER(strstr(duel_message(), "demandé au chef"), "START : « %s »", duel_message()); }
    }
    VERIFIER(ouvert && joue, "projet ouvert %d, joué %d", ouvert, joue); VERIFIER(ensemble_etat() == ENS_E_PERDU, "le chef parti : %s", ensemble_texte()); capture("membre-perdu"); VERIFIER(!duel_ecrans(), "chef perdu : ses écrans");
}

// --- Les jumelles : les mêmes gestes, la même vue, à l'octet près -----------------------------------------------------------------------
static void executer(const uint8_t *q)
{
    const int genre = q[1], id = q[2] | q[3] << 8, dx = (int8_t)q[4], tenu = q[5]; const uint32_t k = (uint32_t)(q[6] | q[7] << 8); int x, y;
    if (q[0] == 0) { if (!ui_essai_centre(genre, id, &x, &y)) { VERIFIER(false, "l'élément %d/%d n'y est pas", genre, id); attendre(tenu + 1); return; } for (int i = 0; i < tenu; i++) image(0, true, x, y); image(0, false, x, y); }
    else if (q[0] == 1) { if (!ui_essai_centre(genre, id, &x, &y)) { VERIFIER(false, "l'élément %d/%d n'y est pas", genre, id); attendre(6); return; } for (int i = 0; i <= 4; i++) { const int a = x + dx * i / 4; image(0, true, a < 0 ? 0 : a > 255 ? 255 : a, y); } image(0, false, x, y); }
    else if (q[0] == 2) { for (int i = 0; i < tenu; i++) image(k, false, 0, 0); image(0, false, 0, 0); }
    else { image(KEY_A, false, 0, 0); image(KEY_A | k, false, 0, 0); image(KEY_A, false, 0, 0); image(0, false, 0, 0); }
}
static void comparer_vues(void)
{
    static uint8_t v[ENS_VUE]; duel_vue_ecrire(v); radio_dire(VUE, v, ENS_VUE); image(0, false, 0, 0); image(0, false, 0, 0); if (!vue_la) { VERIFIER(false, "pas de vue en face"); return; }
    vue_la = false; int faux = 0, premier = -1; const char *dit = duel_message();
    // (une piste coupée se dit en ambre dans l'interface d'aujourd'hui, en blanc dans la nouvelle, où l'ambre attend : l'octet de la sorte)
    if (!dit[0] || strstr(dit, " coupé")) v[21] = vue_recue[21];
    for (int i = 0; i < ENS_VUE; i++) if (v[i] != vue_recue[i]) { faux++; if (premier < 0) premier = i; }
    VERIFIER(!faux, "%d octets de la vue diffèrent, le premier est l'octet %d : %d ici, %d en face", faux, premier, premier < 0 ? 0 : v[premier], premier < 0 ? 0 : vue_recue[premier]);
    if (faux) printf("      ici « %s »\n", duel_message());
}
static void jumelle(bool mene, int gestes)
{
    static const uint16_t K[] = { KEY_B, KEY_X, KEY_Y, KEY_L, KEY_R, KEY_SELECT, KEY_START }; demarrer(true); comparer_vues();
    for (int e = 0; e < gestes && echecs < 4 && radio_vivant() && !fini; e++)
    {
        uint8_t q[8] = { 0 };
        if (mene)
        {   // elle choisit, dit le geste, et le fait en même temps que l'autre
            int genre, id, x, y, l, h; for (;;) { ui_essai_element_n((int)hasard((uint32_t)ui_essai_nb_elements()), &genre, &id, &x, &y, &l, &h); if (!interdit(genre, id) && !(genre == W_BOUTON && (id == B_MIROIR || id == B_MENER || id == B_REJOINDRE)) && !(genre == W_CHAMP && id >= F_MIX_VOLUME && id < F_LOTS)) break; }     // (une tranche du mixage se règle à la hauteur du doigt : les deux n'ont pas la même taille)
            const uint32_t r = hasard(100); q[1] = (uint8_t)genre; q[2] = (uint8_t)id; q[3] = (uint8_t)(id >> 8); q[5] = (uint8_t)(hasard(8) ? 2 : 30); q[4] = (uint8_t)(int8_t)((int)hasard(61) - 30);
            q[0] = r < 60 ? 0 : r < 72 && genre == W_CHAMP ? 1 : r < 90 ? 2 : 0; const uint16_t k = K[hasard(7)]; q[6] = (uint8_t)k; q[7] = (uint8_t)(k >> 8); radio_dire(GESTE, q, 8);
        }
        image(0, false, 0, 0); image(0, false, 0, 0); if (!mene) { if (!geste_la) { VERIFIER(fini, "pas de geste"); break; } geste_la = false; memcpy(q, geste, 8); }
        snprintf(contexte, sizeof contexte, "geste %d (%d), %d/%d, touche %x", e, q[0], q[1], q[2] | q[3] << 8, q[6] | q[7] << 8); executer(q);
        if (rendu_projet_en_cours()) rendu_projet_annuler();
        attendre(2); comparer_vues();
    }
    if (mene) { radio_dire(BILAN, NULL, 0); image(0, false, 0, 0); }
}

int main(int argc, char **argv)
{   // rôle, nom, fil, gestes, graine, perte
    if (argc < 7) { printf("lancée par ./duel\n"); return 2; }
    const char *role = argv[1]; NOM = argv[2]; const int fil = atoi(argv[3]), gestes = atoi(argv[4]); graine = (uint32_t)atoi(argv[5]) * 7919u + (uint32_t)role[0]; radio_relier(1, &fil, atoi(argv[6])); radio_entendre = entendre;
    if (!strcmp(role, "chef")) { faux_temps(5000000); chef_miroir(gestes); } else if (!strcmp(role, "miroir")) suivre_miroir();
    else if (!strcmp(role, "chef-box")) { faux_temps(3000000); groupe_chef(true); } else if (!strcmp(role, "membre-box")) groupe_membre(true); else if (!strcmp(role, "chef-sans")) { faux_temps(3000000); groupe_chef(false); } else if (!strcmp(role, "membre-sans")) groupe_membre(false);
    else if (!strcmp(role, "jumelle-a")) jumelle(true, gestes); else jumelle(false, gestes);
    printf("  %s %s, %s : %d images, %d contrôles, %d échecs\n", echecs ? "ÉCHEC" : "ok  ", NOM, role, images, controles, echecs); fflush(stdout); return echecs ? 1 : 0;
}

#else
// Le lanceur : deux consoles, un fil entre elles, un duel à la fois (deux programmes).
typedef struct { const char *nom, *a, *role_a, *b, *role_b; int perte; bool gestes; } duel_t;
static const duel_t DUELS[] = {
    { "iphone-vers-nouvelle", "duel_ancienne_32", "chef", "duel_nouvelle_16", "miroir", 0, true }, { "nouvelle-vers-iphone", "duel_nouvelle_16", "chef", "duel_ancienne_32", "miroir", 0, true },
    { "ds-vers-nouvelle", "duel_ancienne_16", "chef", "duel_nouvelle_16", "miroir", 20, true }, { "nouvelle-vers-ds", "duel_nouvelle_16", "chef", "duel_ancienne_16", "miroir", 20, true },
    { "nouvelle-vers-nouvelle", "duel_nouvelle_16", "chef", "duel_nouvelle_16", "miroir", 0, true }, { "jumelles", "duel_ancienne_16", "jumelle-a", "duel_nouvelle_16", "jumelle-b", 0, true },
    { "groupe-box", "duel_nouvelle_16", "chef-box", "duel_nouvelle_16", "membre-box", 0, false }, { "groupe-sans", "duel_nouvelle_16", "chef-sans", "duel_nouvelle_16", "membre-sans", 0, false },
    { "groupe-box-ancien", "duel_ancienne_16", "chef-box", "duel_nouvelle_16", "membre-box", 0, false }, { "groupe-sans-ancien", "duel_nouvelle_16", "chef-sans", "duel_ancienne_16", "membre-sans", 0, false } };
#define NB_DUELS ((int)(sizeof DUELS / sizeof DUELS[0]))
static pid_t lancer(const char *prog, const char *role, const duel_t *d, int fil, int autre, const char *gestes, const char *graine)
{
    const pid_t p = fork(); if (p) return p;
    char f[16], q[16], chemin[64]; close(autre); snprintf(f, sizeof f, "%d", fil); snprintf(q, sizeof q, "%d", d->perte); snprintf(chemin, sizeof chemin, "./%s", prog); execl(chemin, prog, role, d->nom, f, gestes, graine, q, (char *)NULL); _exit(3);
}
int main(int argc, char **argv)
{
    const char *gestes = argc > 1 ? argv[1] : "300", *graine = argc > 2 ? argv[2] : "1", *lequel = argc > 3 ? argv[3] : NULL; int echecs = 0, faits = 0, enfants = 0; mkdir("captures", 0755); mkdir("captures/duel", 0755);
    for (int i = 0; i < NB_DUELS || enfants; )
    {
        if (i < NB_DUELS && lequel && strcmp(lequel, DUELS[i].nom)) { i++; continue; }
        if (i < NB_DUELS && !enfants)
        {
            int f[2]; const int grand = 1 << 20; if (socketpair(AF_UNIX, SOCK_STREAM, 0, f)) return 2;
            for (int k = 0; k < 2; k++) { setsockopt(f[k], SOL_SOCKET, SO_SNDBUF, &grand, sizeof grand); setsockopt(f[k], SOL_SOCKET, SO_RCVBUF, &grand, sizeof grand); }
            lancer(DUELS[i].a, DUELS[i].role_a, &DUELS[i], f[0], f[1], gestes, graine); lancer(DUELS[i].b, DUELS[i].role_b, &DUELS[i], f[1], f[0], gestes, graine); close(f[0]); close(f[1]); enfants += 2; i++; continue;
        }
        int etat; if (wait(&etat) < 0) break;
        enfants--; faits++; echecs += !WIFEXITED(etat) || WEXITSTATUS(etat) != 0;
    }
    printf("%d consoles, %d en échec\n", faits, echecs); return echecs ? 1 : 0;
}
#endif
