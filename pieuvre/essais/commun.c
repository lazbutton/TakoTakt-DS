// CE QUI EST SUR TOUTES LES PAGES, comparé à la maquette : l'interface entière tourne sur la fausse DS (../../essais/faux_ds.c), on
// l'amène dans l'état d'une planche de maquette/reference/, et la ligne d'état, le rail, les onglets, une case… sont comparés à la
// même place. Puis les textes, la cadence, la musique relevée, les moments.   ./commun
//
// Une fiche qui refait une page met ses états dans son commun_….h : `toucher` et `touche` y mènent l'interface, puis `compare` (l'exemple : `pas`).
#include <dirent.h>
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

// Ce qui a été comparé de chaque planche de la maquette, pixel par pixel : `couverture`, à la fin, dit ce qui ne l'a pas été.
#define ETATS_MAX 256
static struct { char nom[96]; uint8_t vu[192][256]; } VUS[ETATS_MAX]; static int nb_vus;
static void noter(const char *f, int x, int y, int l, int h)
{
    int k = 0; while (k < nb_vus && strcmp(VUS[k].nom, f)) k++;
    if (k == nb_vus && nb_vus < ETATS_MAX) snprintf(VUS[nb_vus++].nom, sizeof VUS[0].nom, "%s", f);
    for (int j = y; k < nb_vus && j < y + h; j++) memset(&VUS[k].vu[j][x], 1, (size_t)l);
}

// La place (x, y, l, h) d'un écran contre la même planche de la maquette.
static void compare(const char *nom, const char *etat, int e, int x, int y, int l, int h, double moyen)
{
    char f[128]; snprintf(f, sizeof f, "../maquette/reference/%s-%s.png", etat, e == HAUT ? "haut" : "bas"); controles++; noter(f, x, y, l, h);
    if (getenv("PASSE"))
    {   // l'écran entier dans cet état : à regarder à côté de sa planche (./passe.sh)
        char p[160]; snprintf(p, sizeof p, "captures/passe/%s-%s.png", etat, e == HAUT ? "haut" : "bas"); FILE *deja = fopen(p, "rb");
        if (deja) fclose(deja); else { image_t I = image_ecran(&ecran_image[e][0][0], accent_hote); image_ecrire(&I, p); free(I.o); }
    }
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

// La page Pas, ses sept états (planche.mjs), en haut et en bas. À côté : la case NOTE des accords (un seul choix, pas de jauge : la règle
// écrite) et celle d'un pas vide (la maquette n'y a pas de note, le jeu la garde) ; où est la croix, quand un geste l'y a menée ; la
// cinquième case de `pas-place`, à P23 ; la jauge de RANGE (trois octaves au plus dans le jeu, quatre dans la maquette). Les pas, les pages et le panneau, une place à la fois : on lit laquelle s'écarte.
#define GRILLE 0, 26, 256, 62
#define PANNEAU_SANS_NOTE 66, 114, 190, 44
static void haut_pas(const char *etat) { char t[64]; snprintf(t, sizeof t, "%s-haut", etat); compare(t, etat, HAUT, 0, 17, 256, 158, MOYEN_DESSIN); verifier(marge(HAUT, 0, 191), t); }
static void piste_pas(int piste, int pas)
{   // la piste, puis le pas, touché deux fois (éteint, rallumé) ; le temps que ce qu'il fait entendre s'éteigne
    if (piste) toucher(W_PISTE, piste);
    toucher(W_PAS, pas); toucher(W_PAS, pas); attendre(200);
}
static void pas(void)
{
    demarrer(); attendre(92); haut_pas("pas-accords"); compare("pas-accords-grille", "pas-accords", BAS, GRILLE, MOYEN_INTERFACE); compare("pas-accords-ligne", "pas-accords", BAS, 0, 88, 256, 25, MOYEN_INTERFACE); compare("pas-accords-panneau", "pas-accords", BAS, PANNEAU_SANS_NOTE, MOYEN_INTERFACE);
    P.pistes[0].pas[4].on = 1; piste_pas(0, 4); haut_pas("pas-place"); compare("pas-place-grille", "pas-place", BAS, 0, 26, 129, 62, MOYEN_INTERFACE); compare("pas-place-grille-2", "pas-place", BAS, 160, 26, 96, 62, MOYEN_INTERFACE); P.pistes[0].pas[4].on = 0;
    piste_pas(1, 2); compare("pas-basse-bande", "pas-basse", HAUT, 0, 145, 256, 30, MOYEN_INTERFACE);
    // (la maquette range la gamme à partir de sa tonique et compte mal ses degrés d'une octave à l'autre : la tierce y sort des fils. La même
    // planche, la gamme dans l'ordre : references-pas.mjs)
    controles++; if (!conforme("pas-basse-haut", &ecran_image[HAUT][0][0], accent_hote, "reference/oiseaux-demo-basse.png", 0, 17, 256, 127, MOYEN_DESSIN)) echecs++;
    compare("pas-basse", "pas-basse", BAS, 0, 26, 256, 132, MOYEN_INTERFACE); cadres("pas, basse");
    toucher(W_PAS, 0); toucher(W_PAS, 0); toucher(W_BOUTON, B_ONGLET_PISTE); toucher(W_CHAMP, F_LONGUEUR); attendre(200); haut_pas("pas-longueur"); compare("pas-longueur", "pas-longueur", BAS, 0, 26, 256, 132, MOYEN_INTERFACE); cadres("pas, longueur");
    piste_pas(2, 4); toucher(W_BOUTON, B_ONGLET_PISTE); attendre(4); haut_pas("pas-arpege"); compare("pas-arpege-grille", "pas-arpege", BAS, GRILLE, MOYEN_INTERFACE); compare("pas-arpege-ligne", "pas-arpege", BAS, 110, 88, 146, 25, MOYEN_INTERFACE); compare("pas-arpege-panneau", "pas-arpege", BAS, 0, 114, 190, 44, MOYEN_INTERFACE); compare("pas-arpege-etendue", "pas-arpege", BAS, 190, 114, 66, 37, MOYEN_INTERFACE); cadres("pas, arpège");
    piste_pas(4, 4); toucher(W_FUT, 1); toucher(W_PAS, 4); toucher(W_PAS, 4); attendre(60); haut_pas("pas-batterie"); compare("pas-batterie", "pas-batterie", BAS, 0, 26, 256, 132, MOYEN_INTERFACE); cadres("pas, batterie");
    // en lecture, au quatrième pas de la deuxième page
    demarrer(); attendre(92); P.pistes[3].pas[3].val = 94; piste_pas(3, 3); P.pistes[3].pas[3].on = 0; toucher(W_BOUTON, B_ONGLET_PAS); toucher(W_CHAMP, F_PAS_VAL); touche(KEY_START);
    for (int i = 0; i < 600 && seq_impulsion() < 19 * TICKS_PAS + 2; i++) image(0, false, 0, 0);
    toucher(W_PAGE, 0); toucher(W_CHAMP, F_PAS_VAL);
    compare("pas-melodie-haut", "pas-melodie", HAUT, 0, 17, 256, 127, MOYEN_DESSIN); compare("pas-melodie-grille", "pas-melodie", BAS, GRILLE, MOYEN_INTERFACE); compare("pas-melodie-ligne", "pas-melodie", BAS, 0, 88, 256, 25, MOYEN_INTERFACE); compare("pas-melodie-panneau", "pas-melodie", BAS, PANNEAU_SANS_NOTE, MOYEN_INTERFACE); cadres("pas, mélodie en lecture");
    // les moments : le bas de la page est celui de la piste
    demarrer(); attendre(92); piste_pas(1, 0); touche(KEY_X); attendre(4); compare("moment-coupe-bas", "moment-coupe", BAS, 0, 0, 256, 158, MOYEN_INTERFACE); attendre(200); touche(KEY_X); attendre(4);
    toucher(W_BOUTON, B_ONGLET_PISTE); toucher(W_BOUTON, B_EFFACER); toucher(W_BOUTON, B_EFFACER); attendre(4); verifier(ui_essai_moment() == BALAI, "effacer la piste : CLEAR"); compare("moment-efface-panneau", "moment-efface", BAS, 0, 114, 256, 44, MOYEN_INTERFACE); compare("moment-efface-grille", "moment-efface", BAS, 34, 26, 222, 62, MOYEN_INTERFACE); cadres("pas, vide"); attendre(200);
    { image_t I = image_ecran(&ecran_image[HAUT][0][0], accent_hote); image_ecrire(&I, "captures/pas-vide-haut.png"); free(I.o); }
}

// Un vrai morceau, sur les cinq pistes : à l'arrêt, puis en lecture à la cadence de la DS. Rien dans la marge, un cadre, dix images par
// seconde au plus. Ses écrans : captures/<nom>-….png.
static void ecrans(const char *nom, const char *quoi)
{
    char f[96]; image_t H = image_ecran(&ecran_image[HAUT][0][0], accent_hote), B = image_ecran(&ecran_image[BAS][0][0], accent_hote), D = image_neuve(256, 384);
    memcpy(D.o, H.o, 256 * 192 * 3); memcpy(D.o + 256 * 192 * 3, B.o, 256 * 192 * 3); snprintf(f, sizeof f, "captures/%s-%s.png", nom, quoi); image_ecrire(&D, f); free(H.o); free(B.o); free(D.o);
}
static void morceau(const char *fichier, const char *nom)
{
    static uint8_t octets[sizeof(projet_t) + 64], avant[128][256]; char t[96]; FILE *F = fopen(fichier, "rb"); const size_t n = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
    demarrer(); snprintf(t, sizeof t, "%s ne se lit pas", fichier); if (!n || !projet_relire(octets, n, &P)) { verifier(false, t); return; }
    seq_init(&P); attendre(92);
    for (int piste = 0; piste < 5; piste++)
    {
        if (piste) toucher(W_PISTE, piste);
        attendre(4); snprintf(t, sizeof t, "arret-%d", piste); ecrans(nom, t); snprintf(t, sizeof t, "%s, piste %d", nom, piste); cadres(t);
    }
    cadence_libre = false; touche(KEY_START); int pire = 0;
    for (int piste = 0; piste < 5; piste++)
    {
        toucher(W_PISTE, piste); int vus = 0; attendre(45 + 7 * piste);
        for (int i = 0; i < 240; i++) { memcpy(avant, ecran_image[HAUT][17], sizeof avant); image(0, false, 0, 0); vus += memcmp(avant, ecran_image[HAUT][17], sizeof avant) != 0; if (i == 100) { snprintf(t, sizeof t, "joue-%d", piste); ecrans(nom, t); } verifier(marge(HAUT, 0, 191), "la marge, en lecture"); }
        pire = maxi(pire, vus);
    }
    touche(KEY_START); cadence_libre = true; printf("  ok   %s : %d images en quatre secondes, au plus (tempo %d)\n", nom, pire, P.tempo); verifier(pire <= 41, "plus de dix images par seconde");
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
    verifier(cadence_ecart(50, 0, 5000, false) == 100, "de la place : dix par seconde"); verifier(cadence_ecart(76, 6, 6000, false) == 120, "la démo : cinq pour cent, pas plus");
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
    // l'écran oublié entre deux images : le dessin revient tout de suite, et une fois seulement (sur la page Pas, qui rend la main d'abord)
    toucher(W_ONGLET, 0); attendre(40); int noirs = 0, encore = 0;
    for (int i = 0; i < 60; i++)
    {
        zones_oublier(HAUT); image(0, false, 0, 0); int allumes = 0; for (int y = 18; y < 142; y++) for (int x = 0; x < 256; x++) allumes += ecran_image[HAUT][y][x] >> 3 > 1; noirs += allumes < 500;
        for (int k = 0; k < 5; k++) { extern int dessins_faits; const int avant_ = dessins_faits; image(0, false, 0, 0); encore += dessins_faits - avant_; }
    }
    verifier(!noirs, "l'écran oublié : le dessin ne revient pas"); verifier(encore <= 60, "l'écran oublié : le dessin se refait sans arrêt");
    // une page qui a coûté vingt millisecondes : la suivante attend quatre dixièmes de seconde ; ce qu'on touche, non
    cadence_oublier(); verifier(cadence_prete() && cadence_reposee(), "une page neuve se dessine tout de suite"); cadence_debut(); cadence_fin(); cadence_payer(20000);
    faux_temps(150000); verifier(cadence_prete() && !cadence_reposee(), "à moitié amortie : ce qu'on touche répond, le reste attend"); faux_temps(260000); verifier(cadence_reposee(), "amortie : le dessin reprend");
    cadence_payer(9000000); faux_temps(410000); verifier(cadence_reposee(), "jamais plus de quatre dixièmes");
    printf("  ok   l'iris vit : %d images en cinq secondes\n", n); verifier(n >= 20 && n <= 51, "l'iris : entre quatre et dix images par seconde");
    cadence_libre = true;
}

// Les étages d'un écran : une page qui change ne redessine ni le rail, ni la barre, ni la ligne d'état, ni le pied. Un pixel posé là y reste.
static void etages(void)
{
    demarrer(); attendre(100); toucher(W_ONGLET, 0); attendre(4); uint8_t *const P_[4] = { &ecran_image[BAS][1][255], &ecran_image[BAS][191][255], &ecran_image[HAUT][1][120], &ecran_image[HAUT][191][255] };
    for (int i = 0; i < 4; i++) *P_[i] = 0xf8;
    toucher(W_ONGLET, 2); attendre(4); verifier(*P_[1] && *P_[2] && *P_[3], "une autre page : la barre, l'état et le pied n'ont pas à se refaire"); toucher(W_GROUPE, GROUPE_FILTRE); attendre(4); verifier(*P_[0] && *P_[1], "un autre onglet : le rail non plus");
    touche(KEY_R); attendre(4); verifier(!*P_[0] && !*P_[1], "l'autre mode : tout le bas se refait"); demarrer(); attendre(2);
}

// Un réglage passe par toutes ses valeurs, la croix dessus : l'écran du haut suit chacune. (Un dessin prend ses valeurs de 0 à 100 : deux crans
// voisins s'y confondent, et sans la vraie valeur dans sa signature le texte du haut restait en arrière de celui du bas.)
static int suivis;
static void suivre(const char *nom, uint8_t *valeur, int max)
{
    static uint8_t avant[128][256], ici[128][256]; const uint8_t garde = *valeur; int fautes = 0, ou = -1; char t[96]; suivis++;
    for (int v = 0; v <= max; v++)
    {
        memcpy(avant, ecran_image[HAUT][17], sizeof avant); *valeur = (uint8_t)v; image(0, false, 0, 0); memcpy(ici, ecran_image[HAUT][17], sizeof ici);
        if (memcmp(avant, ici, sizeof ici)) continue;       // refait : il montre ce qui est
        zones_oublier(HAUT); ui_dessiner(HAUT); if (memcmp(ici, ecran_image[HAUT][17], sizeof ici)) { fautes++; ou = v; }
    }
    *valeur = garde; snprintf(t, sizeof t, "%s : l'écran du haut n'a pas suivi %d fois (la dernière à %d)", nom, fautes, ou); verifier(!fautes, t);
}
static void valeurs(void)
{
    int x, y; demarrer(); attendre(100); toucher(W_ONGLET, 2); uint8_t *p = P.pistes[0].patch.p;
    for (int g = 0; g < 5; g++) for (int e = 0; e < 3; e++)
    {
        toucher(W_GROUPE, g); if (e && !ui_essai_centre(W_BOUTON, B_SOUS_PAGE + e, &x, &y)) continue; if (e) toucher(W_BOUTON, B_SOUS_PAGE + e);
        for (int i = 0; i < NB_PARAMS; i++) if (ui_essai_centre(W_CHAMP, F_PARAM + i, &x, &y)) { toucher(W_CHAMP, F_PARAM + i); suivre(PARAMS[i].nom, &p[i], PARAMS[i].max); }
    }
    toucher(W_PISTE, PISTE_BATTERIE);
    for (int i = 0; i < NB_SONS_FUT; i++) { const int id = i == SON_VOLUME ? F_F_VOLUME : F_SON + i; toucher(W_CHAMP, id); suivre(NOMS_SONS_FUT[i], &P.batterie.son[0][i], 127); }
    printf("  ok   l'écran du haut suit %d réglages, valeur par valeur\n", suivis); verifier(suivis >= 50, "trop peu de réglages suivis"); demarrer(); attendre(2);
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

// Une page, un fichier : chaque fiche a le sien.
#include "commun_accords.h"
#include "commun_lecture.h"
#include "commun_midi.h"
#include "commun_projet.h"
#include "commun_jouer.h"
#include "commun_tenir.h"
#include "commun_son.h"
#include "commun_env.h"
#include "commun_sons.h"
#include "commun_futs.h"
#include "commun_miroir.h"
static const struct { const char *nom; void (*essai)(void); } PAGES[] = { { "accords", essai_accords }, { "lecture", essai_lecture }, { "midi", essai_midi }, { "projet", essai_projet }, { "jouer", essai_jouer }, { "tenir", essai_tenir }, { "son", essai_son }, { "env", essai_env }, { "sons", essai_sons }, { "futs", essai_futs }, { "miroir", essai_miroir } };
#define NB_PAGES_ESSAI ((int)(sizeof PAGES / sizeof PAGES[0]))

// Chaque planche de la maquette, et la part de ce qui y est allumé qu'un essai a comparée. COUVERTURE=1 : toutes, sinon celles sous la moitié.
static int par_nom(const void *a, const void *b) { return strcmp(a, b); }
static void couverture(void)
{
    static char noms[ETATS_MAX][64]; int nb = 0, maigres = 0; DIR *d = opendir("../maquette/reference"); struct dirent *q;
    while (d && (q = readdir(d))) { size_t n = strlen(q->d_name); if (n > 4 && !strcmp(q->d_name + n - 4, ".png") && nb < ETATS_MAX) snprintf(noms[nb++], sizeof noms[0], "%s", q->d_name); }
    if (d) closedir(d);
    qsort(noms, (size_t)nb, sizeof noms[0], par_nom); long tout = 0, vus = 0;
    for (int i = 0; i < nb; i++)
    {
        char f[128]; snprintf(f, sizeof f, "../maquette/reference/%s", noms[i]); image_t I; if (!image_lire(&I, f)) continue;
        int k = 0, allumes = 0, la = 0; while (k < nb_vus && strcmp(VUS[k].nom, f)) k++;
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) { const uint8_t *o = I.o + (y * I.l + x) * 3; if (o[0] + o[1] + o[2] > 60) { allumes++; la += k < nb_vus && VUS[k].vu[y][x]; } }
        free(I.o); tout += allumes; vus += la; const int part = allumes ? la * 100 / allumes : 100;
        if (part < 50) maigres++;
        if (part < 50 || getenv("COUVERTURE")) printf("  %3d %%  %s\n", part, noms[i]);
    }
    printf("  la maquette : %d planches, %ld %% de ce qui y est allumé est comparé, %d sous la moitié\n", nb, tout ? vus * 100 / tout : 0, maigres);
}

int main(int argc, char **argv)
{   // ./commun un.sds autre.sds : ces morceaux seulement ; ./commun accords : cette page seulement
    cadence_libre = true;
    for (int i = 0; argc == 2 && i < NB_PAGES_ESSAI; i++) if (!strcmp(argv[1], PAGES[i].nom)) { PAGES[i].essai(); printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0; }
    if (argc == 2 && !strcmp(argv[1], "valeurs")) { valeurs(); printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0; }
    if (argc > 1) { for (int i = 1; i < argc; i++) { char nom[16]; snprintf(nom, sizeof nom, "morceau%d", i); morceau(argv[i], nom); } return echecs ? 1 : 0; }
    morceau("../../morceaux/moon_and_it_went_like.sds", "moon"); morceau("../../morceaux/red_blue.sds", "red_blue");
    pages(); pas(); filtre(); for (int i = 0; i < NB_PAGES_ESSAI; i++) PAGES[i].essai();
    textes(); cadence(); etages(); valeurs(); musique(); passages(); couverture();
    printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0;
}
