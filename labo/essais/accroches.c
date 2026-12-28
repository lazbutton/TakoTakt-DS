// TakoTakt Lab, essais : les accroches du sampler (PLAN-SAMPLER.md, fiche E02).
//
// Ce que la fiche a posé pour les suivantes, et ce qu'elle n'a pas le droit de
// changer : les réglages réservés (leurs bornes sont celles du bloc d'un
// nuage), la recette 2 et la 1 qui se relit (un son écrit par le Lab d'avant,
// gardé ici octet par octet), GRAIN qui ne change rien au son tant que son
// calcul n'est pas là, le tour d'un onglet (les sous-pages qui s'ouvriront de
// REC, de NEW et de SAMPLE), le pincement, micro_ecouter, la prise sans
// fréquence ni longueur fixes.

#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/grain.h"
#include "ds/carte.h"
#include "ds/micro.h"
#include "faux_carte.h"
#include "faux_micro.h"
#include "faux_pince.h"
#include "modele/historique.h"
#include "modele/prise.h"

#define BLANC_ (K_BLANC | 0x8000)
#define MARQUE_ (K_MARQUE | 0x8000)

static couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

static const char *texte(int id, int v)
{
    static char buf[TEXTE_CASE];
    reglage_texte_case(id, v, buf);
    return buf;
}

// ---------------------------------------------------------------------------
// Les réglages réservés

static void essai_reglages(void)
{
    banc_titre("les réglages réservés : GRAIN, le nuage de la prise, les tranches, les outils");
    banc_demarrer();
    // La recette 1 ne bouge plus : 59 réglages, de START de REC à RATE d'EXPORT.
    VERIFIER(NB_REGLAGES_RECETTE_1 == 59 && R_GRAIN_ON == R_EXPORT_RATE + 1, "la recette 1 : %d réglages", NB_REGLAGES_RECETTE_1);
    // (Les types, fiche T00, sont entre les deux : essais/types.c.)
    VERIFIER(R_TYPE == R_TAKES_LAYOUT + 1 && R_MICRO_LENGTH == R_JEU + BLOC_JEU && R_TOOL_STRETCH == R_MICRO_GAIN + 1
             && R_MICRO_TYPE == R_TOOL_SMEAR + 1, "le micro puis les outils, à la fin");
    // GRAIN : le sixième module, son interrupteur et huit réglages.
    VERIFIER(NB_MODULES_PUSH == 6 && reglage_inter(5) == R_GRAIN_ON && MODULE_GRAIN == MODULE_STACK + 5
             && R_GRAIN_MIX - R_GRAIN_ON == 8, "GRAIN, le sixième");
    for (int id = R_GRAIN_ON; id <= R_GRAIN_MIX; id++)
        VERIFIER(reglage_module(id) == MODULE_GRAIN, "%s : module %d", REGLAGES[id].nom, reglage_module(id));
    // Le nuage : un réglage par octet utile du bloc, dans son ordre, à ses bornes
    // (PLAN-SAMPLER.md, « Le bloc d'un nuage » ; source/coeur/grain.h).
    static const uint8_t MAX[] = { 2, 127, 127, 127, 200, 1, 127, 127, 127, 127, 3, 127, 127, 5, 100, 100, 6,
                                   127, 127, 127, 127, 1, 3, 127, 1 };
    VERIFIER(NB_REGLAGES_CLOUD == 25 && sizeof(MAX) == 25 && GRAIN_OCTETS == 32, "25 octets utiles sur %d", GRAIN_OCTETS);
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
    {
        const reglage_t *r = &REGLAGES[R_CLOUD_MODE + k];
        VERIFIER(r->min == 0 && r->max == MAX[k], "l'octet %d (%s) : de %d à %d, attendu 0 à %d", k, r->nom, r->min, r->max, MAX[k]);
        VERIFIER(reglage_module(R_CLOUD_MODE + k) == MODULE_OSC && reglage_de_rec(R_CLOUD_MODE + k)
                 && reglage_du_nuage(R_CLOUD_MODE + k), "%s est à REC", r->nom);
    }
    VERIFIER(R_CLOUD_SPEED - R_CLOUD_MODE == 4 && R_CLOUD_SHAPE - R_CLOUD_MODE == 10 && R_CLOUD_SYNC - R_CLOUD_MODE == 16
             && R_CLOUD_CLOUDS - R_CLOUD_MODE == 21 && R_CLOUD_FOLLOW - R_CLOUD_MODE == 24, "les octets nommés à leur place");
    VERIFIER(reglage_de_rec(R_SLICE_MODE) && reglage_de_rec(R_TAKES_LAYOUT) && !reglage_du_nuage(R_SLICE_MODE)
             && !reglage_de_rec(R_MICRO_LENGTH) && !reglage_de_rec(R_GRAIN_SIZE) && reglage_de_rec(R_REC_XFADE), "ce qui est à REC");
    // Les outils sont à la machine : ni dans la recette, ni « EDITED ».
    for (int id = R_TOOL_STRETCH; id <= R_TOOL_SMEAR; id++)
        VERIFIER(reglage_du_micro(id) && reglage_module(id) == MODULE_AUCUN, "%s est à la machine", REGLAGES[id].nom);
    son_regler(R_TOOL_STRETCH, 150);
    son_regler(R_TOOL_PITCH, -5);
    VERIFIER(!son_modifie() && son_valeur(R_TOOL_STRETCH) == 150, "un outil réglé ne marque pas le son");
    son_t s;
    son_usine(&s, 2);
    son_charger(&s, "x loaded");
    VERIFIER(son_valeur(R_TOOL_STRETCH) == 150 && son_valeur(R_TOOL_PITCH) == -5, "un autre son garde les outils");
    son_regler(R_GRAIN_SIZE, 80);
    VERIFIER(son_modifie(), "un réglage de GRAIN marque le son");

    banc_titre("les réglages réservés : leurs textes");
    static const struct
    {
        int id, v;
        const char *attendu;
    } T[] =
    {
        { R_GRAIN_ON, 1, "On" }, { R_GRAIN_SIZE, 64, "64" }, { R_GRAIN_INTERVAL, 3, "Fifth" }, { R_GRAIN_MIX, 50, "50" },
        { R_CLOUD_MODE, CLOUD_STRAIGHT, "Straight" }, { R_CLOUD_MODE, CLOUD_GRAINS, "Grains" }, { R_CLOUD_MODE, CLOUD_TABLE, "Table" },
        { R_CLOUD_SPEED, 150, "+100 %" }, { R_CLOUD_SPEED, 100, "0 %" }, { R_CLOUD_SPEED, 0, "–200 %" },
        { R_CLOUD_SPEED, 200, "+200 %" }, { R_CLOUD_SHAPE, 2, "Perc" }, { R_CLOUD_INTERVAL, 5, "Both oct" },
        { R_CLOUD_INT_PART, 50, "50 %" }, { R_CLOUD_SYNC, 0, "Free" }, { R_CLOUD_SYNC, 3, "1/8 T" }, { R_CLOUD_SYNC, 6, "1/32" },
        { R_CLOUD_LFO_POS, 64, "0" }, { R_CLOUD_LFO_POS, 0, "–64" }, { R_CLOUD_CLOUDS, 1, "One" }, { R_CLOUD_THICK, 2, "100" },
        { R_CLOUD_FOLLOW, 1, "On" }, { R_SLICE_MODE, SLICE_HITS, "Hits" }, { R_SLICE_COUNT, 8, "8" },
        { R_TAKES_LAYOUT, TAKES_KIT, "Kit" }, { R_MICRO_LENGTH, 3, "15 s" }, { R_MICRO_LENGTH, 5, "60 s" },
        { R_TOOL_STRETCH, 150, "150 %" }, { R_TOOL_PITCH, -3, "–3" }, { R_TOOL_BARS, 1, "2 bars" }, { R_TOOL_SMEAR, 20, "20 x" },
    };
    for (size_t i = 0; i < sizeof(T) / sizeof(T[0]); i++)
        VERIFIER(!strcmp(texte(T[i].id, T[i].v), T[i].attendu), "%s à %d : « %s » au lieu de « %s »", REGLAGES[T[i].id].nom,
                 T[i].v, texte(T[i].id, T[i].v), T[i].attendu);
    char val[TEXTE_VALEUR], unite[TEXTE_UNITE];
    reglage_texte(R_CLOUD_THICK, 3, val, unite);
    VERIFIER(!strcmp(val, "200") && !strcmp(unite, "grains"), "THICK en haut : « %s » « %s »", val, unite);
    VERIFIER(loi_micro_s(0) == 2 && loi_micro_s(2) == 8 && loi_micro_s(3) == 15 && loi_micro_s(5) == 60 && loi_epais(1) == 48
             && loi_mesures(3) == 8, "les choix à nombres");

    banc_titre("les bornes de la machine : la DS s'arrête à 8 s");
    VERIFIER(reglage_max(R_MICRO_LENGTH) == 2 && REGLAGES[R_MICRO_LENGTH].max == 5, "LENGTH : %d sur la DS, %d dans la table",
             reglage_max(R_MICRO_LENGTH), REGLAGES[R_MICRO_LENGTH].max);
    VERIFIER(reglage_max(R_REC_START) == 800 && reglage_max(R_REC_END) == 800 && reglage_max(R_REC_LOOP_AT) == 800
             && REGLAGES[R_REC_END].max == 6000, "START, END, LOOP AT : 8 s sur la DS, 60 dans la table");
    VERIFIER(reglage_max(P_COUPURE) == 127 && reglage_max(R_TONE_MID) == 12, "les autres : la table");
    son_regler(R_MICRO_LENGTH, 5);
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 2 && son_max(son(), R_MICRO_LENGTH) == 2, "LENGTH au-delà de 8 s : %d",
             son_valeur(R_MICRO_LENGTH));
    banc_prise(210);
    son_regler(R_REC_END, 6000);
    VERIFIER(son_valeur(R_REC_END) <= 210, "END au-delà de la prise : %d", son_valeur(R_REC_END));
    // La prise n'a plus de fréquence ni de longueur fixes : aujourd'hui, celles de la DS.
    VERIFIER(prise_freq() == 16364 && prise_secondes_max() == 8 && prise_avant() == 4091
             && prise_trames_max() == 8u * 16364u + 4091u && prise_trames_max() == PRISE_TRAMES_MAX,
             "la prise : %u Hz, %u s, %u trames", (unsigned)prise_freq(), (unsigned)prise_secondes_max(), (unsigned)prise_trames_max());

    banc_titre("ce qui est sans objet : le nuage d'un trait, les tranches éteintes");
    VERIFIER(!son_sans_objet(son(), R_CLOUD_MODE) && son_sans_objet(son(), R_CLOUD_SIZE) && son_sans_objet(son(), R_CLOUD_POSITION)
             && son_sans_objet(son(), R_SLICE_COUNT), "d'un trait : seul MODE a un objet");
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    VERIFIER(!son_sans_objet(son(), R_CLOUD_SIZE) && !son_sans_objet(son(), R_CLOUD_POSITION) && !son_sans_objet(son(), R_CLOUD_FOLLOW)
             && son_sans_objet(son(), R_CLOUD_INT_PART), "par grains : tout, sauf la part d'un intervalle éteint");
    son_regler(R_CLOUD_INTERVAL, 1);
    VERIFIER(!son_sans_objet(son(), R_CLOUD_INT_PART), "un intervalle : sa part");
    son_regler(R_CLOUD_MODE, CLOUD_TABLE);
    VERIFIER(son_sans_objet(son(), R_CLOUD_SIZE) && !son_sans_objet(son(), R_CLOUD_POSITION) && !son_sans_objet(son(), R_CLOUD_LFO_POS)
             && son_sans_objet(son(), R_CLOUD_LFO_SIZE), "en table d'ondes : le cycle et ce qui le pousse");
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    VERIFIER(!son_sans_objet(son(), R_SLICE_COUNT), "des tranches : leur nombre");

    banc_titre("l'historique range GRAIN sous PUSH, le nuage et les tranches sous REC");
    char quoi[HISTORIQUE_TEXTE];
    const char *ou;
    son_regler(R_SLICE_COUNT, 12);
    historique_ligne(1, quoi, &ou);
    VERIFIER(!strcmp(ou, "REC") && !strncmp(quoi, "COUNT 8 > 12", 12), "une tranche : « %s » sous %s", quoi, ou);
    son_regler(R_CLOUD_SPEED, 100);
    historique_ligne(1, quoi, &ou);
    VERIFIER(!strcmp(ou, "REC") && !strncmp(quoi, "SPEED +100 > 0 %", 16), "le nuage : « %s » sous %s", quoi, ou);
    son_regler(R_GRAIN_DENSITY, 90);
    historique_ligne(1, quoi, &ou);
    VERIFIER(!strcmp(ou, "PUSH") && !strncmp(quoi, "GRAIN Density 64 > 90", 21), "GRAIN : « %s » sous %s", quoi, ou);
    son_regler(R_GRAIN_ON, 1);
    historique_ligne(1, quoi, &ou);
    VERIFIER(!strcmp(ou, "PUSH") && !strcmp(quoi, "GRAIN On"), "son interrupteur : « %s » sous %s", quoi, ou);
}

// ---------------------------------------------------------------------------
// Le bloc d'un nuage

static void essai_nuage(void)
{
    banc_titre("le bloc du nuage : des zéros d'un trait, sinon un octet par réglage");
    banc_demarrer();
    uint8_t bloc[GRAIN_OCTETS], zeros[GRAIN_OCTETS] = { 0 };
    // Les départs sont ceux du moteur (grain_defaut), la lecture à part : une
    // prise part d'un trait. TakoTakt DS et le Lab ouvrent le même nuage.
    grain_defaut(bloc);
    VERIFIER(REGLAGES[R_CLOUD_MODE].depart == CLOUD_STRAIGHT && bloc[0] == CLOUD_GRAINS, "une prise part d'un trait");
    for (int k = 1; k < NB_REGLAGES_CLOUD; k++)
        VERIFIER(REGLAGES[R_CLOUD_MODE + k].depart == bloc[k], "%s part de %d, le moteur de %d", REGLAGES[R_CLOUD_MODE + k].nom,
                 REGLAGES[R_CLOUD_MODE + k].depart, bloc[k]);
    for (int k = NB_REGLAGES_CLOUD; k < GRAIN_OCTETS; k++)
        VERIFIER(bloc[k] == 0, "le moteur part d'une réserve vide (octet %d)", k);
    son_t s;
    son_init(&s);
    son_ecrire(&s, R_CLOUD_MODE, CLOUD_GRAINS);
    memset(bloc, 0xAA, sizeof(bloc));
    son_nuage(&s, bloc);
    VERIFIER(!memcmp(bloc, zeros, sizeof(bloc)), "des oscillateurs : pas de nuage");
    s.source = SOURCE_PRISE;
    s.prise_trames = 2 * prise_freq();
    son_ecrire(&s, R_CLOUD_MODE, CLOUD_STRAIGHT);
    son_ecrire(&s, R_CLOUD_SIZE, 99);
    memset(bloc, 0xAA, sizeof(bloc));
    son_nuage(&s, bloc);
    VERIFIER(!memcmp(bloc, zeros, sizeof(bloc)), "une prise lue d'un trait : des zéros, quoi que valent les autres");
    son_ecrire(&s, R_CLOUD_MODE, CLOUD_GRAINS);
    son_ecrire(&s, R_CLOUD_SPEED, 30);
    son_ecrire(&s, R_CLOUD_WINDOW_TO, 100);
    son_ecrire(&s, R_CLOUD_THICK, 3);
    son_ecrire(&s, R_CLOUD_FOLLOW, 1);
    memset(bloc, 0xAA, sizeof(bloc));
    son_nuage(&s, bloc);
    VERIFIER(bloc[0] == 1 && bloc[1] == 99 && bloc[4] == 30 && bloc[12] == 100 && bloc[17] == 64 && bloc[22] == 3 && bloc[24] == 1,
             "par grains : %d %d … %d", bloc[0], bloc[1], bloc[24]);
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        VERIFIER(bloc[k] == son_lire(&s, R_CLOUD_MODE + k), "l'octet %d vaut %d", k, bloc[k]);
    for (int k = NB_REGLAGES_CLOUD; k < GRAIN_OCTETS; k++)
        VERIFIER(bloc[k] == 0, "la réserve (octet %d) à zéro", k);
    // Et retour : un bloc lu d'un fichier, des octets hors des bornes compris.
    son_t r;
    son_init(&r);
    r.source = SOURCE_PRISE;
    r.prise_trames = s.prise_trames;
    son_nuage_poser(&r, bloc);
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        VERIFIER(son_lire(&r, R_CLOUD_MODE + k) == son_lire(&s, R_CLOUD_MODE + k), "%s relu", REGLAGES[R_CLOUD_MODE + k].nom);
    memset(bloc, 0xFF, sizeof(bloc));
    son_nuage_poser(&r, bloc);
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        VERIFIER(son_lire(&r, R_CLOUD_MODE + k) == REGLAGES[R_CLOUD_MODE + k].max, "%s borné", REGLAGES[R_CLOUD_MODE + k].nom);
}

// ---------------------------------------------------------------------------
// La recette

// Un son écrit par le Lab d'avant le sampler (le commit 6448109) : « Cordes »,
// la coupure à 77, VOICES de STACK à 5 (éteint), MID de TONE à −3, DECAY de
// SPACE à 80, TEMPO 123, la phrase Arp, six zones jusqu'à C4 ; nommé « Avant ».
#include "accroches_avant.h"

static bool ecrire_fichier(const char *chemin, const uint8_t *octets, size_t n)
{
    mkdir(FAUX_CARTE_RACINE, 0755);
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0755);
    mkdir(FAUX_CARTE_RACINE "/takotakt/sons", 0755);
    FILE *f = fopen(chemin, "wb");
    if (!f)
        return false;
    bool ok = fwrite(octets, 1, n, f) == n;
    return fclose(f) == 0 && ok;
}

static size_t lire_fichier(const char *chemin, uint8_t *octets, size_t max)
{
    FILE *f = fopen(chemin, "rb");
    if (!f)
        return 0;
    size_t n = fread(octets, 1, max, f);
    fclose(f);
    return n;
}

static void essai_recette(void)
{
    banc_titre("la recette : la 1 pour un son qui ne règle rien du sampler, la 2 sinon");
    banc_demarrer();
    son_t s, lu;
    son_usine(&s, 3);
    son_ecrire(&s, R_STACK_ON, 1);
    son_ecrire(&s, R_PLAY_TEMPO, 123);
    uint8_t buf[RECETTE_MAX + 16];
    int n = son_recette_ecrire(&s, buf, sizeof(buf));
    VERIFIER(n == 8 + 2 * 59 && buf[2] == 1, "rien du sampler : la recette %d, %d octets", buf[2], n);
    // Un réglage de la machine n'y change rien.
    son_ecrire(&s, R_TOOL_STRETCH, 150);
    VERIFIER(son_recette_ecrire(&s, buf, sizeof(buf)) == 8 + 2 * 59 && buf[2] == 1, "un outil réglé : toujours la 1");
    son_ecrire(&s, R_GRAIN_ON, 1);
    son_ecrire(&s, R_GRAIN_SIZE, 100);
    son_ecrire(&s, R_CLOUD_SPEED, 42);
    son_ecrire(&s, R_SLICE_COUNT, 12);
    son_ecrire(&s, R_TAKES_LAYOUT, TAKES_KIT);
    n = son_recette_ecrire(&s, buf, sizeof(buf));
    VERIFIER(n == 8 + 2 * NB_REGLAGES_RECETTE_2 && n <= RECETTE_MAX && buf[2] == 2, "GRAIN allumé : la recette %d, %d octets", buf[2], n);
    VERIFIER(son_recette_ecrire(&s, buf, n - 1) == 0, "trop peu de place : rien");
    son_usine(&lu, 3);
    VERIFIER(son_recette_lire(&lu, buf, n), "la 2 relue");
    for (int id = R_MICRO_LENGTH; id < NB_REGLAGES; id++)
        lu.lab[id - NB_PARAMS] = s.lab[id - NB_PARAMS];
    VERIFIER(!memcmp(&lu, &s, sizeof(s)), "le même son");
    // Coupée à la longueur de la 1 : ce qui manque reste au départ.
    son_usine(&lu, 3);
    VERIFIER(son_recette_lire(&lu, buf, 8 + 2 * 59) && son_lire(&lu, R_STACK_ON) == 1 && son_lire(&lu, R_GRAIN_ON) == 0
             && son_lire(&lu, R_CLOUD_SPEED) == 150, "une recette 2 plus courte");
    // Marquée 1, ce qui dépasse la 1 n'est pas à elle : ignoré.
    buf[2] = 1;
    son_usine(&lu, 3);
    VERIFIER(son_recette_lire(&lu, buf, n) && son_lire(&lu, R_STACK_ON) == 1 && son_lire(&lu, R_GRAIN_ON) == 0
             && son_lire(&lu, R_SLICE_COUNT) == 8 && son_lire(&lu, R_PLAY_TEMPO) == 123, "une recette 1 trop longue");
    buf[2] = 3;
    son_t temoin = lu;
    VERIFIER(!son_recette_lire(&lu, buf, n) && !memcmp(&lu, &temoin, sizeof(lu)), "une recette 3 : refusée, le son intact");
    // Des octets au hasard dans une recette 2 : refusée ou lue, jamais hors des bornes.
    buf[2] = 2;
    uint32_t graine = 20261225;
    int lues = 0;
    for (int k = 0; k < 3000; k++)
    {
        uint8_t b[RECETTE_MAX + 16];
        memcpy(b, buf, sizeof(b));
        for (int i = 1 + (int)(hasard_suivant(&graine) % 6); i > 0; i--)
            b[8 + hasard_suivant(&graine) % (uint32_t)(n - 8)] = (uint8_t)hasard_suivant(&graine);
        son_t r = temoin;
        if (!son_recette_lire(&r, b, n))
            continue;
        lues++;
        bool ok = true;
        for (int id = 0; id < NB_REGLAGES && ok; id++)
            ok = son_lire(&r, id) >= son_min(&r, id) && son_lire(&r, id) <= son_max(&r, id);
        VERIFIER(ok, "une recette 2 abîmée lue avec un réglage hors de ses bornes (essai %d)", k);
    }
    VERIFIER(lues > 1000, "des recettes abîmées se lisent (%d)", lues);

    banc_titre("un son d'avant (recette 1) : rouvert à l'identique, récrit à l'octet");
    faux_carte_vider();
    banc_demarrer();
    const char *chemin = FAUX_CARTE_RACINE "/takotakt/sons/avant.son";
    VERIFIER(sizeof(SON_AVANT) == 292 && ecrire_fichier(chemin, SON_AVANT, sizeof(SON_AVANT)), "le fichier d'avant posé sur la carte");
    VERIFIER(carte_regarder(), "la carte");
    VERIFIER(carte_charger("avant", &s), "il ne se rouvre pas");
    son_t cordes;
    son_usine(&cordes, prereglage_nomme("Cordes"));
    VERIFIER(!strcmp(s.nom, "Avant") && s.source == SOURCE_OSC && son_lire(&s, P_COUPURE) == 77, "son nom, sa coupure : %s, %d",
             s.nom, son_lire(&s, P_COUPURE));
    cordes.patch.p[P_COUPURE] = 77;
    VERIFIER(!memcmp(&s.patch, &cordes.patch, sizeof(patch_t)), "son patch");
    static const struct
    {
        int id, v;
    } ATTENDU[] = { { R_STACK_ON, 0 }, { R_STACK_VOICES, 5 }, { R_TONE_MID, -3 }, { R_SPACE_DECAY, 80 }, { R_PLAY_TEMPO, 123 },
                    { R_PLAY_PHRASE, PHRASE_ARP }, { R_EXPORT_ZONES, 5 }, { R_EXPORT_HIGH, 72 }, { R_EXPORT_LOW, 36 },
                    { R_REC_END, 800 }, { R_CHORUS_MIX, 35 } };
    for (size_t i = 0; i < sizeof(ATTENDU) / sizeof(ATTENDU[0]); i++)
        VERIFIER(son_lire(&s, ATTENDU[i].id) == ATTENDU[i].v, "%s vaut %d au lieu de %d", REGLAGES[ATTENDU[i].id].nom,
                 son_lire(&s, ATTENDU[i].id), ATTENDU[i].v);
    // Chacun des 59 réglages de sa recette, tel que le fichier l'écrit.
    for (int i = 0; i < NB_REGLAGES_RECETTE_1; i++)
    {
        int16_t v = (int16_t)(SON_AVANT[0x8C + 2 * i] | SON_AVANT[0x8D + 2 * i] << 8);
        VERIFIER(s.lab[i] == v, "%s vaut %d, le fichier dit %d", REGLAGES[NB_PARAMS + i].nom, s.lab[i], v);
    }
    // Ce que le sampler a ajouté : au départ.
    for (int id = R_GRAIN_ON; id <= R_TAKES_LAYOUT; id++)
        VERIFIER(son_lire(&s, id) == REGLAGES[id].depart, "%s à %d : pas à son départ", REGLAGES[id].nom, son_lire(&s, id));
    VERIFIER(son_forme(&s) == FORME_PATCH && son_poids(&s) == POIDS_PATCH, "un patch");
    // Rechargé puis enregistré sous son nom : le même fichier, dont le patch dit ses
    // réglages d'aujourd'hui (28 octets de plus depuis la version 10 des projets) ;
    // tout ce qui le suit, à l'octet.
    const size_t plus = NB_PARAMS - NB_PARAMS_V9;
    const size_t apres = FSON_ENTETE + 12 + NB_PARAMS_V9;        // la fin du patch d'avant
    son_charger(&s, "Avant loaded");
    char fichier[FICHIER_MAX];
    uint8_t recrit[512];
    VERIFIER(carte_enregistrer(son(), fichier) && !strcmp(fichier, "avant"), "récrit : « %s »", fichier);
    size_t lus = lire_fichier(chemin, recrit, sizeof(recrit));
    VERIFIER(lus == sizeof(SON_AVANT) + plus && !memcmp(recrit + apres + plus + 4, SON_AVANT + apres + 4,
                                                          sizeof(SON_AVANT) - apres - 4),
             "récrit : %u octets, la même suite ?", (unsigned)lus);
    // GRAIN allumé : un sample, à rendre ; éteint, de nouveau le même fichier.
    son_regler(R_GRAIN_SIZE, 90);
    VERIFIER(carte_enregistrer(son(), fichier), "avec un réglage de GRAIN");
    lus = lire_fichier(chemin, recrit, sizeof(recrit));
    // (Son morceau, de 155 octets arrondis à 156, en prend 2 par réglage de plus, arrondis de même.)
    size_t recette_2 = (155 + 2 * (size_t)(NB_REGLAGES_RECETTE_2 - NB_REGLAGES_RECETTE_1) + 3) / 4 * 4;
    VERIFIER(lus == sizeof(SON_AVANT) + plus - 156 + recette_2, "la recette 2 : %u octets", (unsigned)lus);
    VERIFIER(carte_charger("avant", &lu) && son_lire(&lu, R_GRAIN_SIZE) == 90 && son_lire(&lu, R_PLAY_TEMPO) == 123,
             "et relu : SIZE %d", son_lire(&lu, R_GRAIN_SIZE));
    faux_carte_vider();
}

// ---------------------------------------------------------------------------
// GRAIN : la DS ne le calcule pas, une machine forte si

static void jouer(int16_t *sortie, int blocs, bool grain, bool forte)
{
    banc_demarrer();
    labo_puissance(forte);
    son_regler(R_CHORUS_ON, 1);
    if (grain)
    {
        son_regler(R_GRAIN_ON, 1);
        son_regler(R_GRAIN_MIX, 100);
        son_regler(R_GRAIN_FREEZE, 1);
    }
    labo_silence();
    labo_note_on(57, 100);
    for (int k = 0; k < blocs; k++)
        labo_bloc(sortie + k * 2 * BLOC);
    labo_silence();
}

static void essai_grain(void)
{
    banc_titre("GRAIN : le sixième module s'allume, la forme devient un sample ; le son change sur une machine forte seulement");
    enum { BLOCS = 200 };
    static int16_t sans[BLOCS * 2 * BLOC], avec[BLOCS * 2 * BLOC];
    jouer(sans, BLOCS, false, false);
    VERIFIER(son_nb_pousses(son()) == 1 && labo_voix_direct(son()) == VOIX_DIRECT - 1, "CHORUS seul");
    jouer(avec, BLOCS, true, false);
    VERIFIER(son_pousse(son(), 5) && son_nb_pousses(son()) == 2 && son_forme(son()) == FORME_SAMPLE, "GRAIN allumé : un sample");
    VERIFIER(labo_voix_direct(son()) == VOIX_DIRECT - 1, "GRAIN ne prend pas de voix au direct : %d", labo_voix_direct(son()));
    int crete = 0;
    for (int i = 0; i < BLOCS * 2 * BLOC; i++)
        crete = abs(sans[i]) > crete ? abs(sans[i]) : crete;
    VERIFIER(crete > 1000, "la note s'entend : %d", crete);
    // La DS ne calcule pas GRAIN (fiche E15) : le son y sort sec. Une machine forte, si.
    VERIFIER(!memcmp(sans, avec, sizeof(sans)), "sur la DS, GRAIN allumé change le son");
    jouer(sans, BLOCS, false, true);
    jouer(avec, BLOCS, true, true);
    VERIFIER(memcmp(sans, avec, sizeof(sans)) != 0, "sur une machine forte, GRAIN allumé ne change rien au son");
    banc_demarrer();
    son_t s = *son();
    son_ecrire(&s, R_GRAIN_ON, 1);
    VERIFIER(labo_rendu_memoire(&s) == labo_rendu_memoire(son()) || labo_rendu_memoire(&s) > 0, "la mémoire du rendu");
}

// ---------------------------------------------------------------------------
// Le tour d'un onglet, le pincement : trois pages d'essai

static int dessins, pinces;
static pince_t vus[8];
static int touchers;

static void dessiner_essai(void)
{
    if (k_zone(K_CLE(1), 0x45535341u))
    {
        k_effacer(0, PAGE_Y, LARGEUR, BARRE_Y - PAGE_Y);
        k_texte(MARGE, 40, F_TITRE, K_BLANC, "A page of the tour");
    }
    k_cible(CIBLE_SURFACE, 0, GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H);
}

static void pincer_essai(const pince_t *p)
{
    if (pinces < 8)
        vus[pinces] = *p;
    pinces++;
    // Un pincement qui règle : une seule ligne d'historique, de la pose au levé.
    son_regler(P_COUPURE, 40 + p->echelle / 16);
}

static void toucher_essai(const stylet_t *s)
{
    (void)s;
    touchers++;
}

static void tache_essai(void)
{
    dessins++;
}

// Dans le tour de NEW, après sound_import (tour 1) : 2 et 3 ; la 4, sans dessin, n'en
// est pas.
static const page_t PAGE_TOUR_A = { .nom = "essai_tour_a", .lieu = LIEU_SOUND, .rang = 3, .rail = "TRY A", .tour = 2,
                                    .source = POUR_TOUTES, .module = MODULE_AUCUN, .vue = "onde", .tache = tache_essai,
                                    .dessiner = dessiner_essai, .toucher = toucher_essai, .pincer = pincer_essai };
static const page_t PAGE_TOUR_B = { .nom = "essai_tour_b", .lieu = LIEU_SOUND, .rang = 3, .rail = "TRY B", .tour = 3,
                                    .source = POUR_TOUTES, .module = MODULE_AUCUN, .vue = "onde", .dessiner = dessiner_essai };
static const page_t PAGE_TOUR_VIDE = { .nom = "essai_tour_vide", .lieu = LIEU_SOUND, .rang = 3, .rail = "NONE", .tour = 4,
                                       .source = POUR_TOUTES, .module = MODULE_AUCUN, .vue = "onde" };
static void __attribute__((constructor)) inscrire_pages_d_essai(void)
{
    pages_inscrire(&PAGE_TOUR_A);
    pages_inscrire(&PAGE_TOUR_B);
    pages_inscrire(&PAGE_TOUR_VIDE);
}

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static void essai_tour(void)
{
    banc_titre("le tour d'un onglet : l'onglet touché de nouveau, R et L, B, les traits sous le mot");
    banc_demarrer();
    VERIFIER(page_nommee("sound_import") && page_nommee("sound_import")->dessiner && page_nommee("sound_import")->tour == 1,
             "sound_import, première du tour de NEW");
    banc_toucher(CIBLE_LIEU, LIEU_SOUND);
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("sound_new"), "NEW : %s", ui_essai_page());
    banc_attendre(2);
    // Le rail de SOUND : quatre mots de 60 ; NEW au milieu de 218. Quatre pages
    // dans le tour (la vide n'y est pas) : quatre traits de 4, tous les 6, depuis 207.
    VERIFIER(point(207, 20) == BLANC_ && point(210, 21) == BLANC_ && point(213, 20) == MARQUE_ && point(219, 20) == MARQUE_
             && point(225, 20) == MARQUE_ && point(231, 20) != MARQUE_ && point(211, 20) != BLANC_ && point(206, 20) != BLANC_,
             "quatre traits, le premier en blanc");
    banc_capture("Tour-New");
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("sound_import"), "NEW touché de nouveau : %s", ui_essai_page());
    banc_attendre(2);
    VERIFIER(point(207, 20) == MARQUE_ && point(213, 20) == BLANC_ && point(219, 20) == MARQUE_, "le deuxième trait en blanc");
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("essai_tour_a"), "puis : %s", ui_essai_page());
    banc_attendre(2);
    banc_capture("Tour-New-A");
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("essai_tour_b"), "encore : %s", ui_essai_page());
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("sound_new"), "et retour à NEW : %s", ui_essai_page());
    // Un autre onglet, puis celui-ci : la page du rail, pas la suite du tour.
    banc_toucher(CIBLE_RAIL, 3);
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est("sound_library"), "LIBRARY : %s", ui_essai_page());
    banc_attendre(2);
    VERIFIER(point(28, 20) == BLANC_ && point(47, 21) == BLANC_ && point(38, 20) == BLANC_, "un onglet sans tour : son trait de 20");
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("sound_new"), "NEW depuis un autre onglet : %s", ui_essai_page());
    // R et L : à travers le tour, puis l'onglet voisin (en rond dans SOUND).
    static const char *const R_[] = { "sound_import", "essai_tour_a", "essai_tour_b", "sound_library" };
    for (int k = 0; k < 4; k++)
    {
        banc_touche(KEY_R);
        VERIFIER(page_est(R_[k]), "R : %s au lieu de %s", ui_essai_page(), R_[k]);
    }
    banc_touche(KEY_L);
    VERIFIER(page_est("sound_new"), "L depuis LIBRARY : la page du rail (%s)", ui_essai_page());
    for (int k = 0; k < 3; k++)
        banc_touche(KEY_R);
    static const char *const L_[] = { "essai_tour_a", "sound_import", "sound_new", "sound_history" };
    for (int k = 0; k < 4; k++)
    {
        banc_touche(KEY_L);
        VERIFIER(page_est(L_[k]), "L : %s au lieu de %s", ui_essai_page(), L_[k]);
    }
    // B : d'une page du tour comme d'une autre, à celle d'où l'on vient.
    banc_ouvrir("sound_new");
    banc_ouvrir("essai_tour_b");
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new"), "B : %s", ui_essai_page());
    // Record, sous NEW sans être du tour : son onglet y ramène, comme avant.
    banc_ouvrir("record");
    banc_attendre(2);
    VERIFIER(point(208, 20) == BLANC_ && point(227, 20) == BLANC_ && point(214, 20) == BLANC_, "Record : le trait de 20 de NEW");
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("sound_new"), "NEW depuis Record : %s", ui_essai_page());
    // Une page vide ouverte par son nom : son mot, pas de tour autour d'elle.
    banc_ouvrir("essai_tour_vide");
    banc_toucher(CIBLE_RAIL, 3);
    VERIFIER(page_est("sound_new"), "NEW depuis la page vide : %s", ui_essai_page());

    // (NOTE tient l'onglet d'une prise : avec REC et ses quatre sous-pages, le tour est
    // plein, TOUR_MAX.)
    banc_titre("le tour de la source : REC et ses sous-pages qui ont un dessin, les vides sautées");
    banc_demarrer();
    banc_prise(210);
    banc_ouvrir("synth_note");
    banc_attendre(2);
    banc_capture("Tour-Rec");
    // Six mots de 40 dans SYNTH ; NOTE au milieu de 28. Un trait de 4 par page du
    // tour, tous les 6.
    static uint16_t rec[HAUTEUR * LARGEUR];
    memcpy(rec, dessin_image(BAS), sizeof(rec));
    static char tour[8][32];
    int n = 0;
    do
    {
        snprintf(tour[n++], sizeof(tour[0]), "%s", ui_essai_page());
        banc_touche(KEY_R);
    } while (!page_est("synth_mix") && n < 8);
    VERIFIER(page_est("synth_mix") && n == TOUR_MAX && !strcmp(tour[0], "synth_note") && !strcmp(tour[1], "synth_rec")
             && !strcmp(tour[n - 1], "synth_rec_prises"),
             "R depuis NOTE : %d pages, la dernière %s, puis %s", n, tour[n - 1], ui_essai_page());
    int gauche = 28 - (n * 6 - 2) / 2;
    for (int k = 0; k < n; k++)
        VERIFIER((couleur_t)(rec[20 * LARGEUR + gauche + 6 * k] | 0x8000) == (k ? MARQUE_ : BLANC_), "NOTE : le trait %d sur %d",
                 k, n);
    banc_touche(KEY_L);
    VERIFIER(page_est("synth_note"), "L depuis MIX : NOTE (%s)", ui_essai_page());
    banc_touche(KEY_L);
    VERIFIER(page_est("push_grain"), "L depuis NOTE : le bout de la chaîne (%s)", ui_essai_page());
    banc_touche(KEY_R);
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est(tour[1]), "NOTE touché de nouveau : %s au lieu de %s", ui_essai_page(), tour[1]);
    // Le son redevient fait d'oscillateurs : la page du rail de son rang.
    son_t s;
    son_usine(&s, 1);
    son_charger(&s, "x loaded");
    banc_attendre(2);
    VERIFIER(page_est("synth_osc"), "plus de prise : %s", ui_essai_page());
    banc_touche(KEY_R);
    VERIFIER(page_est("synth_mix"), "OSC n'a pas de tour : %s", ui_essai_page());
}

static void essai_pince(void)
{
    banc_titre("le pincement : posé, glissé, levé ; le stylet d'avant ne sert plus ; un seul geste");
    banc_demarrer();
    banc_ouvrir("essai_tour_a");
    int lignes = historique_nb_lignes();
    pinces = touchers = 0;
    banc_attendre(3);
    VERIFIER(pinces == 0, "sans deux doigts, rien (%d)", pinces);
    faux_pince(true, 100, 60, 256);
    banc_attendre(1);
    VERIFIER(pinces == 1 && vus[0].phase == STYLET_POSE && vus[0].x == 100 && vus[0].y == 60 && vus[0].x0 == 100
             && vus[0].echelle == 256, "la pose : %d, phase %d, (%d, %d), %d", pinces, vus[0].phase, vus[0].x, vus[0].y, vus[0].echelle);
    faux_pince(true, 110, 66, 400);
    banc_attendre(1);
    VERIFIER(pinces == 2 && vus[1].phase == STYLET_GLISSE && vus[1].x == 110 && vus[1].y == 66 && vus[1].x0 == 100
             && vus[1].y0 == 60 && vus[1].echelle == 400, "glissé : phase %d, (%d, %d) depuis (%d, %d), %d", vus[1].phase, vus[1].x,
             vus[1].y, vus[1].x0, vus[1].y0, vus[1].echelle);
    banc_attendre(1);
    VERIFIER(pinces == 3 && vus[2].phase == STYLET_GLISSE, "à chaque image tant qu'ils sont posés");
    faux_pince(false, 0, 0, 0);
    banc_attendre(1);
    VERIFIER(pinces == 4 && vus[3].phase == STYLET_LEVE && vus[3].x == 110 && vus[3].echelle == 400, "levé : là où ils étaient");
    banc_attendre(2);
    VERIFIER(pinces == 4, "puis plus rien");
    VERIFIER(historique_nb_lignes() == lignes + 1 && son_valeur(P_COUPURE) == 40 + 400 / 16, "un seul geste : %d lignes de plus, CUTOFF %d",
             historique_nb_lignes() - lignes, son_valeur(P_COUPURE));
    // Un doigt posé, puis un second : le premier n'est plus un stylet.
    touchers = pinces = 0;
    banc_poser(120, 60);
    banc_poser(121, 60);
    int avant = touchers;
    VERIFIER(avant >= 2, "le stylet d'abord : %d", avant);
    faux_pince(true, 120, 60, 256);
    banc_poser(122, 61);
    banc_poser(123, 62);
    VERIFIER(touchers == avant && pinces == 2, "deux doigts : la page ne reçoit plus le stylet (%d, %d pincements)", touchers - avant,
             pinces);
    faux_pince(false, 0, 0, 0);
    banc_lever();
    banc_attendre(1);
    VERIFIER(touchers == avant, "ni son levé");
    // Une page sans pincement, une feuille : rien ne casse, rien n'arrive.
    pinces = 0;
    banc_ouvrir("essai_tour_b");
    faux_pince(true, 50, 50, 256);
    banc_attendre(2);
    faux_pince(false, 0, 0, 0);
    banc_attendre(1);
    VERIFIER(pinces == 0 && page_est("essai_tour_b"), "une page qui ne pince pas");
    // La page change sous les doigts : la suivante ne reçoit pas la fin du geste.
    banc_ouvrir("essai_tour_b");
    faux_pince(true, 50, 50, 256);
    banc_attendre(1);
    banc_ouvrir("essai_tour_a");
    banc_attendre(1);
    faux_pince(false, 0, 0, 0);
    banc_attendre(1);
    VERIFIER(pinces == 0, "un pincement commencé ailleurs : %d", pinces);
}

// ---------------------------------------------------------------------------
// micro_ecouter

static void essai_micro(void)
{
    banc_titre("micro_ecouter : ce que le micro entend, sans rien capturer");
    banc_demarrer();
    static int16_t pcm[4096];
    VERIFIER(micro_ecouter(pcm, 4096) == 0, "fermé : rien");
    faux_micro_son(FAUX_VOIX);
    VERIFIER(micro_ouvrir(), "le micro");
    uint32_t total = 0;
    int crete = 0;
    for (int image = 0; image < 60; image++)
    {
        uint32_t n = micro_ecouter(pcm, 4096);
        VERIFIER(n >= 272 && n <= 275, "une image : %u trames", (unsigned)n);
        for (uint32_t i = 0; i < n; i++)
            crete = abs(pcm[i] - 700) > crete ? abs(pcm[i] - 700) : crete;
        total += n;
    }
    VERIFIER(total > prise_freq() - 300 && total < prise_freq() + 300, "une seconde : %u trames", (unsigned)total);
    VERIFIER(crete > 0 && crete < 600, "du souffle seulement : %d", crete);
    const capture_t *c = micro_capture();
    VERIFIER(c->etat == CAPTURE_ECOUTE && c->nb == 0 && c->crete == 0, "la capture n'a rien vu : état %d, crête %d", c->etat, c->crete);
    // Pas plus que la place donnée : le reste attend.
    uint32_t n = micro_ecouter(pcm, 100);
    VERIFIER(n == 100, "au plus 100 : %u", (unsigned)n);
    n = micro_ecouter(pcm, 4096);
    VERIFIER(n > 400, "le reste, et l'image d'après : %u", (unsigned)n);
    // La voix du faux micro, lancée : elle s'entend.
    static int16_t prise[PRISE_TRAMES_MAX];
    micro_prendre(prise, 2 * prise_freq(), DEPART_TENU);
    crete = 0;
    for (int image = 0; image < 60; image++)
    {
        n = micro_ecouter(pcm, 4096);
        for (uint32_t i = 0; i < n; i++)
            crete = abs(pcm[i] - 700) > crete ? abs(pcm[i] - 700) : crete;
    }
    VERIFIER(crete > 8000, "la voix : %d", crete);
    micro_fermer();
    VERIFIER(micro_ecouter(pcm, 4096) == 0, "refermé : rien");
    VERIFIER(!labo_est_muet(), "le Lab ne s'est pas tu");
}

int main(void)
{
    labo_init();
    essai_reglages();
    essai_nuage();
    essai_recette();
    essai_grain();
    essai_tour();
    essai_pince();
    essai_micro();
    return banc_bilan("accroches");
}
