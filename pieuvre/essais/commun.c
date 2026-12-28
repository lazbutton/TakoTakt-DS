// CE QUI EST SUR TOUTES LES PAGES, comparé à la maquette : l'interface entière tourne sur la fausse DS (../../essais/faux_ds.c), on
// l'amène dans l'état d'une planche de maquette/reference/, et la ligne d'état, le rail, les onglets, une case… sont comparés à la
// même place. Puis les textes, la cadence, la musique relevée, les moments.   ./commun
//
// Une fiche qui refait une page ajoute ici, ou dans son propre essai, ses états  : `toucher` et `touche` y mènent l'interface, puis `compare`.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/plateforme.h"
#include "../../source/ds/ui.h"
#include "../../source/ds/ui_ids.h"
#include "../../essais/faux_ds.h"
#include "../source/dessins/dessins.h"
#include "../source/moments/moments.h"
#include "../source/outils/outils.h"
#include "../source/ui/cadence.h"
#include "../source/ui/textes.h"
#include "comparer.h"
#include "ecran_hote.h"

void dessin_init(void);
void dessin_envoyer(void);
void zones_oublier(int e);
bool ui_essai_centre(int genre, int id, int *x, int *y);
const musique_t *ui_essai_musique(void);
int ui_essai_moment(void);
int ui_essai_page(void);

static projet_t P;
static config_t C;
static int echecs, controles;
static void verifier(bool ok, const char *quoi) { controles++; if (!ok) { echecs++; printf("ÉCHEC  %s\n", quoi); } }

static void image(uint32_t touches, bool stylet, int x, int y)
{
    static int16_t son[2 * 600];
    faux_entrees(touches, stylet, x, y); moteur_rendre(son, 546); faux_temps(16667); reseau_tache(); ui_tache();
    ui_dessiner(HAUT); ui_dessiner(BAS); dessin_envoyer();
}
static void attendre(int n) { while (n--) image(0, false, 0, 0); }
static void touche(uint32_t k) { image(k, false, 0, 0); image(0, false, 0, 0); }
static void toucher(int genre, int id)
{
    int x, y; char t[64]; snprintf(t, sizeof t, "élément %d/%d absent", genre, id);
    if (!ui_essai_centre(genre, id, &x, &y)) { verifier(false, t); return; }
    image(0, true, x, y); image(0, true, x, y); image(0, false, x, y);
}
static void demarrer(void)
{
    synthe_init(); projet_defaut(&P); config_defaut(&C); faux_carte(true); faux_reseau_init(); seq_init(&P); ensemble_init(&P);
    ui_init(&P, &C); dessin_init(); zones_oublier(HAUT); zones_oublier(BAS); attendre(2);
}

// La place (x, y, l, h) d'un écran contre la même planche de la maquette.
static void compare(const char *nom, const char *etat, int e, int x, int y, int l, int h, double moyen)
{
    char f[128]; snprintf(f, sizeof f, "../maquette/reference/%s-%s.png", etat, e == HAUT ? "haut" : "bas"); controles++;
    if (!conforme(nom, &ecran_image[e][0][0], accent_hote, f, x, y, l, h, moyen)) echecs++;
}
// Rien d'allumé à moins de quatre pixels d'un bord, de la rangée y0 à y1 comprises
static bool marge(int e, int y0, int y1)
{
    for (int y = y0; y <= y1; y++) for (int x = 0; x < 256; x++) if ((x < 4 || x >= 252 || y < 4 || y >= 188) && ecran_image[e][y][x] >> 3 > 1) return false;
    return true;
}
static void cadres(const char *ou)
{   // l'écran redessiné d'un coup : un cadre au plus en bas, aucun en haut
    char t[96]; zones_oublier(HAUT); zones_oublier(BAS); ui_dessiner(HAUT); ui_dessiner(BAS);
    snprintf(t, sizeof t, "%s : %d cadres en bas, %d en haut", ou, croix_cadres[BAS], croix_cadres[HAUT]); verifier(croix_cadres[BAS] <= 1 && !croix_cadres[HAUT], t);
    snprintf(t, sizeof t, "%s : quelque chose dans la marge", ou); verifier(marge(HAUT, 0, 16) && marge(HAUT, 178, 191), t);
}

static void pages(void)
{
    demarrer(); compare("accueil", "accueil", HAUT, 0, 0, 256, 192, MOYEN_DESSIN); verifier(marge(HAUT, 0, 191), "accueil : la marge"); cadres("accueil");
    attendre(92);
    compare("etat-arret", "pas-accords", HAUT, 0, 0, 256, 17, MOYEN_INTERFACE); compare("pied-arret", "pas-accords", HAUT, 0, 178, 256, 14, MOYEN_INTERFACE);
    compare("bande-progression", "pas-accords", HAUT, 0, 145, 256, 30, MOYEN_INTERFACE); compare("rail", "pas-accords", BAS, 0, 0, 256, 24, MOYEN_INTERFACE);
    compare("onglets-pas", "pas-accords", BAS, 0, 162, 256, 30, MOYEN_INTERFACE); compare("segments-pas", "pas-accords", BAS, 0, 89, 112, 22, MOYEN_INTERFACE);
    compare("cases-pas", "pas-accords", BAS, 66, 114, 190, 44, MOYEN_INTERFACE); cadres("pas");
    toucher(W_ONGLET, 1); toucher(W_ACCORD, 0); attendre(4); compare("onglets-accords", "accords", BAS, 0, 162, 256, 30, MOYEN_INTERFACE); cadres("accords");
    toucher(W_ONGLET, 2); touche(KEY_DOWN); touche(KEY_DOWN); attendre(4);
    compare("son-onglets", "son-osc", BAS, 0, 53, 256, 25, MOYEN_INTERFACE); compare("onglets-son", "son-osc", BAS, 46, 162, 210, 30, MOYEN_INTERFACE); cadres("son");
    image_t I = image_ecran(&ecran_image[BAS][0][0], accent_hote); image_ecrire(&I, "captures/son-bas.png"); free(I.o);
    toucher(W_ONGLET, 3); attendre(4); compare("onglets-reglages", "reglages-lecture", BAS, 0, 162, 256, 30, MOYEN_INTERFACE);
    compare("sections", "reglages-lecture", BAS, 0, 0, 256, 24, MOYEN_INTERFACE); cadres("réglages");
    for (int s = 0; s < NB_SECTIONS; s++) { char t[16]; toucher(W_SECTION, s); attendre(3); snprintf(t, sizeof t, "section %d", s); cadres(t); }
    touche(KEY_R); attendre(3); compare("onglets-live", "live-jouer", BAS, 0, 162, 214, 30, MOYEN_INTERFACE); compare("pied-live", "live-scenes", HAUT, 146, 178, 110, 14, MOYEN_INTERFACE);
    for (int k = 0; k < 4; k++) { char t[16]; toucher(W_ONGLET, k); attendre(3); snprintf(t, sizeof t, "live %d", k); cadres(t); }
}

static void filtre(void)
{
    // (le son de la maquette ; la coupure s'y compte de 0 à 100, ici de 0 à 127 : ni l'iris ni sa jauge ne tombent au même endroit)
    demarrer(); attendre(92); P.pistes[0].patch.p[P_BRUIT] = 18; P.pistes[0].patch.p[P_VEL_FILTRE] = 20; toucher(W_ONGLET, 2); toucher(W_GROUPE, GROUPE_FILTRE); toucher(W_CHAMP, F_PARAM + P_COUPURE); attendre(4);
    compare("case-choisie", "son-filtre", BAS, 66, 78, 62, 35, MOYEN_INTERFACE); compare("filtre-cases", "son-filtre", BAS, 128, 79, 128, 40, MOYEN_INTERFACE); compare("filtre-cases-2", "son-filtre", BAS, 0, 120, 256, 40, MOYEN_INTERFACE);
    { image_t I = image_ecran(&ecran_image[HAUT][0][0], accent_hote); image_ecrire(&I, "captures/filtre-haut.png"); free(I.o); }
 cadres("filtre");
    verifier(marge(HAUT, 0, 191), "filtre : la marge");
}

static void textes(void)
{
    const char *fr, *en, *avant = ""; char t[64]; int mots = 0, messages = 0;
    for (int i = 0, q; (q = textes_essai(i, &fr, &en)); i++)
    {
        for (const char *p = en; *p; p++) if ((*p >= 'a' && *p <= 'z') || (*p & 0x80 && strncmp(p, "·", 2) && (p == en || strncmp(p - 1, "·", 2)))) { printf("ÉCHEC  « %s » : pas en capitales sans accent\n", en); echecs++; break; }
        if (q == 1) { mots++; controles++; if (strcmp(avant, fr) >= 0) { echecs++; printf("ÉCHEC  la table n'est pas triée : « %s » après « %s »\n", fr, avant); } avant = fr; }
        else messages++;
    }
    printf("  ok   textes : %d mots, %d messages\n", mots, messages);
    #define DIT(f, e) do { dire_message(t, sizeof t, f, 48); controles++; if (strcmp(t, e)) { echecs++; printf("ÉCHEC  « %s » : « %s » au lieu de « %s »\n", f, t, e); } } while (0)
    DIT("Basse coupée", "BASS MUTED"); DIT("Kick coupé à la mesure", "KICK OUT ON THE BAR"); DIT("Tempo : 128 BPM", "TEMPO 128"); DIT("« Ma basse » enregistré", "Ma basse SAVED");
    DIT("« Couplet » : ce qui joue", "VERSE · WHAT PLAYS NOW"); DIT("Retour à « Pont » à la mesure", "BACK TO BRIDGE ON THE BAR"); DIT("Mélodie : octave -2", "MELODY · OCTAVE -2"); DIT("32 pas : le motif se répète", "32 STEPS · THE PATTERN REPEATS");
    DIT("Trop lourd : 1 024 Ko, il en reste 12 Ko", "TOO BIG · 1 024 KB, 12 LEFT"); DIT("Mac : 192.168.1.4", "MAC 192.168.1.4"); DIT("Inconnu au bataillon", "Inconnu au bataillon"); DIT("Miroir de Tako · SELECT tenu : quitter", "MIRROR OF Tako · HOLD SELECT TO LEAVE");
    { char m[48]; snprintf(m, sizeof m, "%s", "Casque : le synthé à gauche, la batterie à droite"); DIT(m, "PHONES · SYNTH LEFT, DRUMS RIGHT"); }       // coupé par U.message
    #define VAUT(f, p, e) do { dire_valeur(t, sizeof t, f, p); controles++; if (strcmp(t, e)) { echecs++; printf("ÉCHEC  « %s » : « %s » au lieu de « %s »\n", f, t, e); } } while (0)
    VAUT("3,2k", NULL, "3.2K"); VAUT("120ms", NULL, "120"); VAUT("1,2s", NULL, "1.2S"); VAUT("+7c", NULL, "+7"); VAUT("Bas", "filtre", "LP"); VAUT("Bas", NULL, "DOWN"); VAUT("G 12", NULL, "L12"); VAUT("6/16", NULL, "6/16");
    VAUT("2 voix", NULL, "2"); VAUT("Non", NULL, "OFF"); VAUT("1/4 T", NULL, "1/4 T"); VAUT("C#3", NULL, "C#3"); VAUT("100 %", NULL, "100"); VAUT("-12", NULL, "-12");
}

static void cadence(void)
{
    verifier(cadence_ecart(50, 0, 5000, false) == 100, "de la place : dix par seconde"); verifier(cadence_ecart(76, 6, 6000, false) == 100, "la démo : il tient dans sa part");
    verifier(cadence_ecart(76, 0, 6000, false) == 300, "la démo sans lui à 76 : deux centièmes, trois par seconde"); verifier(cadence_ecart(84, 4, 5000, false) == ECART_MAX, "plus de place : une par seconde");
    verifier(cadence_ecart(20, 5, 5000, true) == ECART_MAX, "un décrochage : une par seconde");
    for (int c = 0; c <= 100; c += 7) for (int p = 0; p <= c; p += 5) for (int u = 0; u < 20000; u += 1500)
    {
        int e = cadence_ecart(c, p, (uint32_t)u, false); controles++; if (e < ECART_MIN || e > ECART_MAX || (e < ECART_MAX && c - p + u / 10 / e > CHARGE_VISEE + 1)) { echecs++; printf("ÉCHEC  cadence : %d %d %d : %d\n", c, p, u, e); }
    }
    // en vrai : l'iris pendant la lecture, dix images par seconde au plus
    cadence_libre = false; demarrer(); attendre(92); toucher(W_ONGLET, 2); toucher(W_GROUPE, GROUPE_FILTRE); touche(KEY_START); attendre(30);
    static uint8_t avant[128][256]; int n = 0;
    for (int i = 0; i < 300; i++) { memcpy(avant, ecran_image[HAUT][17], sizeof avant); image(0, false, 0, 0); n += memcmp(avant, ecran_image[HAUT][17], sizeof avant) != 0; }
    printf("  ok   l'iris vit : %d images en cinq secondes\n", n); verifier(n >= 20 && n <= 51, "l'iris : entre quatre et dix images par seconde");
    cadence_libre = true;
}

static int notes[NB_PISTES], coups[NB_FUTS];
static void espion(int quoi, int a, int b, int c) { (void)b; (void)c; if (quoi == ESPION_ON && a < NB_PISTES) notes[a]++; if (quoi == ESPION_FRAPPE) coups[a]++; }
static void musique(void)
{   // chaque note et chaque coup du synthé, relevés à l'image près
    demarrer(); attendre(92); P.pistes[PISTE_BASSE].pas[4].prob = 0; synthe_espion = espion; touche(KEY_START);
    const musique_t *M = ui_essai_musique(); int vus[NB_PISTES] = { 0 }, joues[NB_PISTES] = { 0 }, frappes[NB_FUTS] = { 0 }, faux = 0; uint32_t position = 0;
    for (int i = 0; i < 960; i++)
    {
        int n[NB_PISTES], c[NB_FUTS]; memcpy(n, notes, sizeof n); memcpy(c, coups, sizeof c); image(0, false, 0, 0);
        for (int p = 0; p < NB_PISTES; p++) { joues[p] += notes[p] > n[p]; vus[p] += M->note[p].age == 0; if (M->note[p].age == 0 && (!M->note[p].note || !M->note[p].force)) faux++; }
        for (int f = 0; f < NB_FUTS; f++) { frappes[f] += M->coup[f].age == 0; if (M->coup[f].dans != JAMAIS && (M->coup[f].dans < 0 || M->coup[f].dans > PAS(64))) faux++; }
        if (M->position < position) faux++;
        position = M->position;
    }
    synthe_espion = NULL; char t[96];
    for (int p = 0; p < NB_PISTES; p++) { snprintf(t, sizeof t, "piste %d : %d départs vus pour %d joués", p, vus[p], joues[p]); verifier(joues[p] > 0 && abs(vus[p] - joues[p]) <= joues[p] / 10 + 1, t); }
    for (int f = 0; f < NB_FUTS; f++) { snprintf(t, sizeof t, "fût %d : %d coups vus pour %d", f, frappes[f], coups[f]); verifier(coups[f] > 0 && abs(frappes[f] - coups[f]) <= 1, t); }
    verifier(!faux, "la musique relevée sort de ses bornes"); touche(KEY_START); attendre(60);
    for (int p = 0; p < NB_PISTES; p++) verifier(M->note[p].age > PAS(2) && !M->note[p].tenue, "à l'arrêt, une note tient encore");
    printf("  ok   la musique : %d notes, %d coups\n", vus[0] + vus[1] + vus[2] + vus[3], frappes[0] + frappes[1] + frappes[2]);
}

static void passages(void)
{
    demarrer(); attendre(92); touche(KEY_X); verifier(ui_essai_moment() == CHUT, "X à l'arrêt : MUTE"); attendre(4); image_t I = image_ecran(&ecran_image[HAUT][0][0], accent_hote); image_ecrire(&I, "captures/chut.png"); free(I.o);
    verifier(marge(HAUT, 0, 191), "MUTE : la marge"); attendre(150); verifier(ui_essai_moment() < 0, "MUTE est passé"); touche(KEY_X); verifier(ui_essai_moment() < 0, "rétablir n'a pas de moment");
    toucher(W_PAGE, 1); verifier(ui_essai_moment() == ETIRE, "une page de plus : DOUBLE"); attendre(200);
    toucher(W_ONGLET, 1); toucher(W_BOUTON, B_INSERER); verifier(ui_essai_moment() == COPIE, "un accord de plus : COPY"); toucher(W_BOUTON, B_SUPPRIMER); verifier(ui_essai_moment() == BALAI, "un accord de moins : CLEAR"); attendre(200);
    toucher(W_ONGLET, 3); toucher(W_SECTION, SECTION_PROJET); toucher(W_BOUTON, B_ENREGISTRER); toucher(W_BOUTON, B_CLAVIER_OK); verifier(ui_essai_moment() == COFFRE, "enregistrer (la première fois, son nom d'abord) : SAVED"); attendre(200);
    toucher(W_SECTION, SECTION_MIDI); toucher(W_BOUTON, B_SESSION); verifier(ui_essai_moment() == OUPS, "sans Wi-Fi : OOPS"); attendre(200);
    touche(KEY_R); touche(KEY_START); attendre(20); verifier(ui_essai_moment() == INTRO, "la scène part : son carton"); touche(KEY_START); touche(KEY_START); attendre(200); verifier(ui_essai_moment() < 0, "l'arrêt efface le carton");
    toucher(W_BOUTON, B_GARDER); verifier(ui_essai_moment() == BOCAL, "garder : KEPT");
}

int main(void)
{
    cadence_libre = true;
    pages(); filtre(); textes(); cadence(); musique(); passages();
    printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0;
}
