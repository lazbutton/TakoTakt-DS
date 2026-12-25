// TakoTakt Lab : la page export_grain (fiche E24 de PLAN-SAMPLER.md), CLOUD :
// les rendus du grain. Une page du tour de l'onglet SAMPLE d'EXPORT.
//
// Six boutons. Chacun fait de la prise un sample fini, le même objet que celui de
// SAMPLE (moteur/rendu_sample.h) : il s'écoute, s'enregistre, et la DS le joue. La
// prise, elle, ne change jamais.
//  - RENDER : le nuage réglé dans REC › GRAIN, tête puis boucle, zone par zone ;
//  - PAD : la même chose après avoir fait du son une nappe (le nuage tout fait
//    « Nappe », une attaque et une relâche douces), en un geste ;
//  - SMEAR : la prise étalée de 10 à 100 fois depuis START, HEAD et LOOP de long ;
//  - WAVETABLE : 64 cycles de la prise. Elle s'entend ici même, sous les notes :
//    POSITION se pose sur l'onde de la page ;
//  - VOICE GRAINS : la voix accordée à la note de chaque zone, son timbre gardé ;
//  - SECOND SOUND : un sample de la carte dont le nuage tire aussi ses grains.
//
// SMEAR, WAVETABLE et VOICE GRAINS partent de ce qui joue (la prise coupée,
// retournée, bouclée : prise_cuite ; de plusieurs prises, celle qu'on règle ; en
// tranches, la dernière entendue : prise_zone) et gardent le patch du son, filtre et
// enveloppes compris : ils ne passent pas par PUSH. Ils avancent par étapes, comme
// un rendu : CANCEL, ou B, ou quitter la page, les abandonne.
//
// Tout cela demande une machine forte. Sur la DS, la page le dit ; RENDER y reste
// pour un son poussé.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

#include <nds.h>

#include "coeur/fichier_son.h"
#include "coeur/grain.h"
#include "ds/carte.h"
#include "ds/plateforme.h"
#include "modele/historique.h"
#include "modele/outils_spectre.h"
#include "modele/outils_temps.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/attente.h"
#include "ui/pages.h"

// Les boutons, dans l'ordre de l'écran : deux rangées de trois.
enum { B_PAD, B_SMEAR, B_TABLE, B_VOIX, B_SECOND, B_RENDRE, NB_BOUTONS, B_ANNULER, B_PRENDRE };
// Où est la croix, en plus des boutons : l'onde de la table (la case est au socle).
#define SUR_L_ONDE NB_BOUTONS

#define BOUTON_X(i) (MARGE + ((i) % 3) * 81)
#define BOUTON_Y(i) (40 + ((i) / 3) * 29)
#define BOUTON_L 78
#define BOUTON_H 24
#define ONDE_X 72                   // à droite de la case, jusqu'au bord
#define ONDE_L 176
#define ONDE_Y 100
#define ONDE_H 30

enum { ETAT_CHOIX, ETAT_TRAVAIL, ETAT_LISTE };
// Le travail en cours : un rendu du moteur, ou un outil.
enum { T_RENDU, T_SMEAR, T_TABLE, T_VOIX };

#define CYCLES SPECTRE_CYCLES_MAX
// Une image prête tant de temps à un outil, et tant d'étapes au plus (là où
// l'horloge n'avance pas : les essais).
#define TRAVAIL_MS 8
#define ETAPES_IMAGE 64

#define LIGNES 4
#define LIGNE_Y 42
#define LIGNE_H 24

static int16_t cases[] = { R_TOOL_SMEAR };     // vide pendant un travail et devant la liste

static struct
{
    uint8_t etat, travail;
    uint8_t curseur;            // le bouton que tient la croix, ou SUR_L_ONDE
    bool jouait;                // la phrase jouait avant le rendu
    const char *dit;            // ce que la dernière tentative laisse à l'écran ; NULL : rien
    // Un outil en route : le son demandé, ses morceaux (une voie, une zone).
    son_t s;
    int fait, nb;
    int16_t *morceaux[SAMPLE_ZONES_MAX];
    uint32_t trames[SAMPLE_ZONES_MAX];
    float gains[SAMPLE_ZONES_MAX];
    int note;                   // la plus petite part de note trouvée (VOICE GRAINS)
    int zone;                   // celle dont il part : la prise choisie, ou la dernière tranche entendue
    // La liste des samples de la carte.
    fiche_son_t *liste;
    int nb_liste, sel, haut, haut_pose;
} U;
static outil_spectre_t spectre;
static outil_temps_t temps;

// ---------------------------------------------------------------------------
// Ce qui se peut

static const sample_t *lue(void)
{
    return prise_de(son()) ? prise_cuite() : NULL;
}

static bool la_table(void)
{
    return rendu_sample() && rendu_sample()->cycle && rendu_de(son());
}

// Un rendu à écouter dans SAMPLE (la table, elle, s'entend ici).
static bool rendu_pret(void)
{
    return rendu_sample() && !rendu_sample()->cycle && rendu_de(son());
}

// Pourquoi ce bouton ne peut rien, en deux lignes ; NULL : il peut.
static const char *const *empeche(int b)
{
    static const char *const FORTE[] = { "Needs the iPhone: the", "DS is not fast enough." };
    static const char *const PRISE[] = { "Needs a take: record", "one from NEW." };
    static const char *const PUSH[] = { "PUSH is on, and this one", "skips it: turn it off." };
    static const char *const NUAGE[] = { "REC, GRAIN: set MODE to", "Grains. Or touch PAD." };
    static const char *const LOURD[] = { "Too big: fewer zones or", "a shorter loop (SAMPLE)." };
    static const char *const DEPART[] = { "X is held: this is the", "start. Release it first." };
    if (historique_ecoute_depart())
        return DEPART;
    if (b == B_RENDRE)
    {
        if (rendu_pret() || la_table())
            return NULL;
        if (!rendu_se_rend(son()))
            return !labo_est_forte() ? FORTE : !lue() ? PRISE : NUAGE;
        return rendu_poids(son()) > rendu_poids_max() ? LOURD : NULL;
    }
    if (!labo_est_forte())
        return FORTE;
    if (!lue())
        return PRISE;
    if (b == B_PAD)
        return rendu_poids(son()) > rendu_poids_max() ? LOURD : NULL;
    if (b != B_SECOND && son_nb_pousses(son()))
        return PUSH;
    return NULL;
}

// ---------------------------------------------------------------------------
// Le travail

static void oublier_morceaux(void)
{
    outil_spectre_oublier(&spectre);
    outil_temps_oublier(&temps);
    for (int i = 0; i < SAMPLE_ZONES_MAX; i++)
    {
        free(U.morceaux[i]);
        U.morceaux[i] = NULL;
    }
}

static void rate(const char *pourquoi)
{
    oublier_morceaux();
    U.etat = ETAT_CHOIX;
    U.dit = pourquoi;
}

static void commencer_rendu(void)
{
    U.jouait = phrase_joue();
    phrase_arreter();
    if (!rendu_commencer(son()))
    {
        if (U.jouait)
            phrase_lancer();
        U.dit = "NOT ENOUGH MEMORY";
        return;
    }
    U.travail = T_RENDU;
    U.etat = ETAT_TRAVAIL;
    page_focus_lever();
}

// La nappe : le nuage « Nappe » de grain.h, une attaque et une relâche douces ; et
// de quoi tenir, si le son s'éteignait tout seul.
#define NAPPE_ATTAQUE 70            // 0,16 s
#define NAPPE_RELACHE 90            // 0,68 s
static void faire_nappe(void)
{
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    grain_prereglage(NUAGE_NAPPE, bloc);
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        son_regler(R_CLOUD_MODE + k, bloc[k]);
    if (son_valeur(P_AA) < NAPPE_ATTAQUE)
        son_regler(P_AA, NAPPE_ATTAQUE);
    if (son_valeur(P_AR) < NAPPE_RELACHE)
        son_regler(P_AR, NAPPE_RELACHE);
    if (!son_valeur(P_AS))
        son_regler(P_AS, 127);
    commencer_rendu();
}

// Les trames de la tête et de la boucle d'EXPORT, à la fréquence de la prise.
static uint32_t trames_export(bool boucle)
{
    int ms = boucle ? loi_boucle_ms(son_lire(&U.s, R_EXPORT_LOOP)) : loi_tete_ms(son_lire(&U.s, R_EXPORT_HEAD));
    return (uint32_t)((uint64_t)ms * prise_freq() / 1000);
}

// La hauteur de la prise, en centièmes de demi-ton.
static int hauteur_prise(const sample_zone_t *z)
{
    return z->racine * 100 + z->centiemes;
}

// La voix ne s'accorde qu'à une octave près ; au-delà, le lecteur transpose le reste.
static int ecart_de_zone(int zone, const sample_zone_t *z)
{
    return borner(rendu_note_zone(&U.s, zone) * 100 - hauteur_prise(z), -TEMPS_CENTIEMES_MAX, TEMPS_CENTIEMES_MAX);
}

// Le morceau suivant : une voie (SMEAR), la table, une zone (VOICE GRAINS).
static bool lancer_morceau(void)
{
    const sample_zone_t *z = &lue()->zones[U.zone];
    const uint32_t nb = z->tete + z->boucle;
    switch (U.travail)
    {
        case T_SMEAR:
            return outil_etaler(&spectre, z->ech, nb, prise_freq(), (float)son_lire(&U.s, R_TOOL_SMEAR),
                                trames_export(false) + trames_export(true), 1 + (uint32_t)U.fait);
        case T_TABLE:
            return outil_cycles(&spectre, z->ech, nb, prise_freq(), CYCLES);
        default:
            return outil_accorder(&temps, z->ech, nb, prise_freq(), 100, ecart_de_zone(U.fait, z));
    }
}

static const char *refus(void)
{
    bool court = U.travail == T_VOIX ? temps.etat == TEMPS_TROP_COURT : spectre.etat == SPECTRE_TROP_COURT;
    bool trop_long = U.travail == T_VOIX ? temps.etat == TEMPS_TROP_LONG : spectre.etat == SPECTRE_TROP_LONG;
    return court ? "THE TAKE IS TOO SHORT" : trop_long ? "THE TAKE IS TOO LONG" : "NOT ENOUGH MEMORY";
}

static void commencer_outil(int travail)
{
    U.s = *son();
    U.travail = (uint8_t)travail;
    U.fait = 0;
    U.note = 100;
    uint32_t de, a;
    U.zone = prise_zone(&de, &a);
    U.nb = travail == T_VOIX    ? loi_zones(son_lire(&U.s, R_EXPORT_ZONES))
           : travail == T_SMEAR ? 1 + son_lire(&U.s, R_EXPORT_STEREO)
                                : 1;
    const sample_zone_t *z = &lue()->zones[U.zone];
    const uint32_t octets = (z->tete + z->boucle) * 2 / (son_lire(&U.s, R_EXPORT_RATE) ? 1 : 2);
    if (travail == T_VOIX && (uint64_t)octets * (uint32_t)U.nb > rendu_poids_max())
    {
        rate("TOO BIG: FEWER ZONES, IN SAMPLE");
        return;
    }
    U.etat = ETAT_TRAVAIL;
    page_focus_lever();
    if (!lancer_morceau())
        rate(refus());
}

// À 16 kHz : un morceau réduit de moitié, ou lui-même.
static uint32_t a_sa_frequence(int i)
{
    if (son_lire(&U.s, R_EXPORT_RATE))
        return U.trames[i];
    uint32_t nb = (U.trames[i] + 1) / 2;
    int16_t *moitie = malloc(nb * sizeof(int16_t));
    if (!moitie)
        return 0;
    prise_reduire(U.morceaux[i], U.trames[i], 0, nb, moitie);
    free(U.morceaux[i]);
    U.morceaux[i] = moitie;
    U.trames[i] = nb;
    return nb;
}

static sample_t vide(int canaux)
{
    sample_t a;
    memset(&a, 0, sizeof(a));
    a.frequence = son_lire(&U.s, R_EXPORT_RATE) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
    a.canaux = (uint8_t)canaux;
    a.nb_zones = 1;
    a.zones[0].derniere = 127;
    return a;
}

// La nappe étalée : une zone, à la note de la prise ; en stéréo, deux nappes sœurs
// ramenées au même niveau.
static bool finir_smear(void)
{
    const int voies = U.nb;
    uint32_t nb = a_sa_frequence(0);
    float gain = U.gains[0];
    if (voies == 2)
    {
        uint32_t autre = a_sa_frequence(1);
        nb = autre < nb ? autre : nb;
        gain = U.gains[1] < gain ? U.gains[1] : gain;
    }
    int16_t *ech = nb ? malloc((size_t)nb * (size_t)voies * sizeof(int16_t)) : NULL;
    if (!ech)
        return false;
    for (int v = 0; v < voies; v++)
    {
        const float g = gain / U.gains[v];
        for (uint32_t i = 0; i < nb; i++)
            ech[i * (uint32_t)voies + (uint32_t)v] = (int16_t)((float)U.morceaux[v][i] * g);
    }
    const sample_zone_t *prise = &lue()->zones[U.zone];
    sample_t a = vide(voies);
    sample_zone_t *z = &a.zones[0];
    z->ech = ech;
    // Une prise courte n'en remplit pas tant : la même part de tête.
    const uint32_t tete = trames_export(false);
    z->tete = (uint32_t)((uint64_t)nb * tete / (tete + trames_export(true)));
    z->boucle = nb - z->tete;
    z->racine = prise->racine;
    z->centiemes = prise->centiemes;
    const int couture = rendu_refermer(ech, voies, a.frequence, &z->tete, &z->boucle);
    if (rendu_adopter(&U.s, &a, couture))
        return true;
    free(ech);
    return false;
}

// La table : ses cycles à la suite, à la hauteur d'un cycle (outils_spectre.h). La
// zone boucle sur le dernier : qui ne connaît pas les tables l'entend toute, puis
// tient sa note.
static bool finir_table(void)
{
    son_geste_debut();
    son_regler(R_CLOUD_MODE, CLOUD_TABLE);
    son_geste_fin();
    U.s = *son();
    sample_t a = vide(1);
    a.frequence = SAMPLE_FREQ_PLEINE;
    a.cycle = SPECTRE_CYCLE;
    a.nb_cycles = (uint16_t)(U.trames[0] / SPECTRE_CYCLE);
    a.zones[0].ech = U.morceaux[0];
    a.zones[0].tete = U.trames[0] - SPECTRE_CYCLE;
    a.zones[0].boucle = SPECTRE_CYCLE;
    a.zones[0].racine = SPECTRE_CYCLE_RACINE;
    a.zones[0].centiemes = SPECTRE_CYCLE_CENTIEMES;
    if (!rendu_adopter(&U.s, &a, COUTURE_FERMEE))
        return false;
    U.morceaux[0] = NULL;
    return true;
}

// La voix : une zone par note, d'une seule réserve ; la boucle de la prise, si elle
// en a une, au même endroit.
static bool finir_voix(void)
{
    const sample_zone_t *prise = &lue()->zones[U.zone];
    const uint32_t moitie = son_lire(&U.s, R_EXPORT_RATE) ? 1 : 2;
    uint32_t total = 0;
    for (int i = 0; i < U.nb; i++)
    {
        if (!a_sa_frequence(i))
            return false;
        total += U.trames[i];
    }
    int16_t *ech = malloc((size_t)total * sizeof(int16_t)), *ici = ech;
    if (!ech)
        return false;
    sample_t a = vide(1);
    a.nb_zones = (uint8_t)U.nb;
    int couture = prise->boucle ? COUTURE_FERMEE : COUTURE_AUCUNE;
    for (int i = 0; i < U.nb; i++)
    {
        sample_zone_t *z = &a.zones[i];
        const uint32_t nb = U.trames[i];
        memcpy(ici, U.morceaux[i], nb * sizeof(int16_t));
        z->ech = ici;
        z->boucle = prise->boucle / moitie;
        z->tete = nb - z->boucle;
        if (rendu_refermer(ici, 1, a.frequence, &z->tete, &z->boucle) == COUTURE_FONDUE)
            couture = COUTURE_FONDUE;
        const int hauteur = hauteur_prise(prise) + ecart_de_zone(i, prise);
        z->racine = (uint8_t)borner((hauteur + 50) / 100, 0, 127);
        z->centiemes = (int8_t)borner(hauteur - z->racine * 100, -SAMPLE_CENTIEMES_MAX, SAMPLE_CENTIEMES_MAX);
        z->derniere = (uint8_t)rendu_derniere_zone(&U.s, i);
        ici += nb;
    }
    a.zones[U.nb - 1].derniere = 127;
    if (rendu_adopter(&U.s, &a, couture))
        return true;
    free(ech);
    return false;
}

// Une étape de l'outil en route ; faux : il a fini, ou raté.
static bool avancer_outil(void)
{
    if (U.travail == T_VOIX ? outil_temps_avancer(&temps) : outil_spectre_avancer(&spectre))
        return true;
    const bool voix = U.travail == T_VOIX;
    U.gains[U.fait] = voix ? temps.gain : spectre.gain;
    U.note = voix && temps.part_note < U.note ? temps.part_note : U.note;
    if (!voix)
        U.note = spectre.part_note;
    int16_t *m = voix ? outil_temps_prendre(&temps, &U.trames[U.fait]) : outil_spectre_prendre(&spectre, &U.trames[U.fait]);
    if (!m)
    {
        rate(refus());
        return false;
    }
    U.morceaux[U.fait++] = m;
    if (U.fait < U.nb)
    {
        if (lancer_morceau())
            return true;
        rate(refus());
        return false;
    }
    const bool bon = U.travail == T_SMEAR ? finir_smear() : U.travail == T_TABLE ? finir_table() : finir_voix();
    if (!bon)
    {
        rate("NOT ENOUGH MEMORY");
        return false;
    }
    oublier_morceaux();
    U.etat = ETAT_CHOIX;
    U.curseur = B_RENDRE;
    U.dit = NULL;
    if (U.travail == T_TABLE)
    {
        U.curseur = SUR_L_ONDE;
        U.dit = U.note ? "WAVETABLE READY · PLAY A NOTE" : "WAVETABLE OF A NOISE: NO NOTE FOUND";
        rendu_jouer_table();
    }
    else if (voix && U.note < 30)
    {
        // À savoir avant d'écouter : ce n'est pas une voix seule.
        U.dit = "HARDLY A NOTE IN IT: IT MAY SOUND ROUGH";
    }
    else
    {
        page_ouvrir("export_sample");       // l'écoute
    }
    return false;
}

static void avancer(void)
{
    if (U.travail != T_RENDU)
    {
        const uint32_t t0 = horloge_tops(), part = horloge_frequence() / 1000 * TRAVAIL_MS;
        for (int i = 0; i < ETAPES_IMAGE && avancer_outil() && horloge_tops() - t0 < part; i++)
            ;
        return;
    }
    rendu_avancer();
    if (rendu()->etat == RENDU_EN_COURS)
        return;
    U.etat = ETAT_CHOIX;
    U.curseur = B_RENDRE;
    if (U.jouait)
        phrase_lancer();
    if (rendu()->etat == RENDU_FINI)
        page_ouvrir("export_sample");
}

static void annuler(void)
{
    if (U.etat != ETAT_TRAVAIL)
        return;
    if (U.travail == T_RENDU)
    {
        rendu_annuler();
        if (U.jouait)
            phrase_lancer();
    }
    rate(NULL);
}

static int pour_cent(void)
{
    if (U.travail == T_RENDU)
        return rendu()->pour_mille / 10;
    return (U.fait * 100 + (U.travail == T_VOIX ? temps.avance : spectre.avance)) / U.nb;
}

// ---------------------------------------------------------------------------
// Le second son : les samples de la carte

static void fermer_liste(void)
{
    free(U.liste);
    U.liste = NULL;
    U.nb_liste = 0;
    U.etat = ETAT_CHOIX;
}

// La première ligne : aucun ; puis les samples.
static void choisir(int i)
{
    U.sel = borner(i, 0, U.nb_liste);
    if (U.sel < U.haut)
        U.haut = U.sel;
    if (U.sel >= U.haut + LIGNES)
        U.haut = U.sel - LIGNES + 1;
}

static void lire_la_liste(void)
{
    U.liste = malloc(SONS_MAX * sizeof(fiche_son_t));
    if (!U.liste)
    {
        rate("NOT ENOUGH MEMORY");
        return;
    }
    int n = carte_lister(U.liste, SONS_MAX), k = 0;
    for (int i = 0; i < n; i++)
        if (U.liste[i].forme == FORME_SAMPLE)
            U.liste[k++] = U.liste[i];
    if (!k)
    {
        fermer_liste();
        U.dit = "NO SAMPLE ON THE CARD";
        return;
    }
    U.nb_liste = k;
    U.etat = ETAT_LISTE;
    U.haut = 0;
    page_focus_lever();
    choisir(1);
    for (int i = 0; i < k; i++)
        if (rendu_second_nom() && !strcmp(U.liste[i].nom, rendu_second_nom()))
            choisir(i + 1);
}

static void ouvrir_liste(void)
{
    if (!carte_prete() && !carte_regarder())
    {
        U.dit = "NO CARD";
        return;
    }
    if (carte_compter() > FICHIERS_VITE)
        attente_demander("Reading the card…", lire_la_liste);
    else
        lire_la_liste();
}

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    k_souffler();
    return fseek(ctx, (long)position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

// Le sample d'un fichier de la carte, toutes ses zones d'une seule réserve. (La
// carte sait rouvrir un son entier, mais il y remplace la prise gardée.)
static bool charger_sample(const char *fichier, sample_t *a)
{
    static fson_lecteur_t l;
    char chemin[160];
    struct stat st;
    const char *racine = carte_monter();
    if (!racine || snprintf(chemin, sizeof(chemin), "%stakotakt/" FSON_DOSSIER "/%s" FSON_EXTENSION, racine, fichier)
                       >= (int)sizeof(chemin)
        || stat(chemin, &st) != 0 || st.st_size <= 0)
        return false;
    FILE *f = fopen(chemin, "rb");
    if (!f)
        return false;
    memset(a, 0, sizeof(*a));
    int16_t *ech = NULL;
    bool bon = fson_ouvrir(&l, lire, f, (uint32_t)st.st_size) == FSON_OK && l.sample.nb_zones
               && fson_poids(&l.sample) <= SAMPLES_OCTETS_MAX && (ech = malloc(fson_poids(&l.sample))) != NULL;
    int16_t *ici = ech;
    for (int z = 0; bon && z < l.sample.nb_zones; z++)
    {
        const fson_zone_t *q = &l.sample.zones[z];
        const uint32_t octets = fson_octets_zone(&l.sample, z);
        bon = fson_lire_zone(&l, z, ici, octets) == FSON_OK;
        a->zones[z] = (sample_zone_t){ .ech = ici, .tete = q->tete, .boucle = q->boucle, .racine = q->racine,
                                       .centiemes = q->centiemes, .derniere = q->derniere };
        ici += octets / sizeof(int16_t);
    }
    fclose(f);
    a->frequence = l.sample.frequence;
    a->canaux = l.sample.canaux;
    a->nb_zones = l.sample.nb_zones;
    if (!bon)
        free(ech);
    return bon;
}

static void prendre_second(void)
{
    if (!U.sel)
    {
        rendu_second(NULL, NULL);
        fermer_liste();
        U.dit = NULL;
        return;
    }
    sample_t a;
    const bool lu = charger_sample(U.liste[U.sel - 1].fichier, &a);
    const bool bon = lu && rendu_second(&a, U.liste[U.sel - 1].nom);
    if (lu && !bon)
        free((int16_t *)a.zones[0].ech);
    fermer_liste();
    U.dit = bon ? NULL : "THIS SOUND CANNOT BE READ";
    if (!bon)
        return;
    // Il s'entend aussitôt : un nuage, la moitié de ses grains.
    son_geste_debut();
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    if (!son_valeur(R_CLOUD_BLEND))
        son_regler(R_CLOUD_BLEND, 64);
    son_geste_fin();
}

// ---------------------------------------------------------------------------
// L'écran du haut

static void dire(void)
{
    if (U.etat == ETAT_TRAVAIL)
    {
        static const char *const NOMS[] = { "RENDERING", "SMEARING", "CUTTING CYCLES", "TUNING THE VOICE" };
        char v[8];
        snprintf(v, sizeof(v), "%d", pour_cent());
        haut_dire(NOMS[U.travail], v, "%", U.travail == T_RENDU ? "The Lab is silent while" : "The take itself does",
                  U.travail == T_RENDU ? "it computes." : "not change.", "", pour_cent() * 10);
        return;
    }
    if (U.etat == ETAT_LISTE)
    {
        haut_dire("SECOND SOUND", U.sel ? U.liste[U.sel - 1].nom : "None", "", "The cloud takes grains",
                  "from it too. A render", "keeps it, SAVE does not.", -1);
        return;
    }
    if (page_focus() >= 0)
    {
        haut_taire();
        return;
    }
    if (U.curseur == SUR_L_ONDE)
    {
        char v[8];
        snprintf(v, sizeof(v), "%d", son_valeur(R_CLOUD_POSITION));
        haut_dire("POSITION", v, "", "Which cycle you hear.", "The LFO can move it:", "REC, GRAIN, LFO POS.",
                  son_valeur(R_CLOUD_POSITION) * 1000 / 127);
        return;
    }
    char v[NOM_MAX];
    static const struct { const char *nom, *a, *b, *c; } D[NB_BOUTONS] =
    {
        [B_PAD] = { "PAD", "Long, scattered grains,", "a soft attack: the take", "becomes a pad." },
        [B_SMEAR] = { "SMEAR", "The take from START,", "stretched into a still", "pad. HEAD + LOOP long." },
        [B_TABLE] = { "WAVETABLE", "Single cycles out of the", "take, held as long as", "the note." },
        [B_VOIX] = { "VOICE GRAINS", "The voice tuned to each", "zone, same length, same", "timbre. One note only." },
        [B_SECOND] = { "SECOND SOUND", "The cloud takes grains", "from it too. BLEND is in", "REC, GRAIN, PRESETS." },
        [B_RENDRE] = { "RENDER", "The cloud as a sample:", "a head, then a loop. The", "DS can play it." },
    };
    const int b = U.curseur;
    const char *const *non = empeche(b);
    switch (b)
    {
        case B_PAD: snprintf(v, sizeof(v), "One touch"); break;
        case B_SMEAR: snprintf(v, sizeof(v), "%d x", son_valeur(R_TOOL_SMEAR)); break;
        case B_TABLE: snprintf(v, sizeof(v), "%d cycles", CYCLES); break;
        case B_VOIX: snprintf(v, sizeof(v), "%d zones", loi_zones(son_valeur(R_EXPORT_ZONES))); break;
        case B_SECOND: snprintf(v, sizeof(v), "%s", rendu_second_nom() ? rendu_second_nom() : "None"); break;
        default: snprintf(v, sizeof(v), "%s", la_table() ? "Save" : rendu_pret() ? "Listen" : "Cloud"); break;
    }
    if (non)
        haut_dire(D[b].nom, "Not here", "", non[0], non[1], "", -1);
    else if (b == B_RENDRE && la_table())
        haut_dire("WAVETABLE", v, "", "TakoTakt DS holds one", "cycle and moves through", "the table.", -1);
    else
        haut_dire(D[b].nom, v, "", D[b].a, D[b].b, D[b].c, -1);
}

// ---------------------------------------------------------------------------
// La page

static void appuyer(int b)
{
    U.curseur = (uint8_t)b;
    U.dit = NULL;
    if (empeche(b))
        return;
    switch (b)
    {
        case B_PAD: faire_nappe(); break;
        case B_SMEAR: commencer_outil(T_SMEAR); break;
        case B_TABLE: commencer_outil(T_TABLE); break;
        case B_VOIX: commencer_outil(T_VOIX); break;
        case B_SECOND: ouvrir_liste(); break;
        default:
            if (la_table())
                export_enregistrer();
            else if (rendu_pret())
                page_ouvrir("export_sample");
            else
                commencer_rendu();
            break;
    }
}

static void ouvrir(void)
{
    oublier_morceaux();
    U.etat = ETAT_CHOIX;
    U.dit = NULL;
    U.curseur = la_table() ? SUR_L_ONDE : empeche(B_RENDRE) ? B_PAD : B_RENDRE;
    cases[0] = R_TOOL_SMEAR;
    page_focus_lever();
    dire();
}

static void fermer(void)
{
    annuler();
    attente_oublier();
    if (U.etat == ETAT_LISTE)
        fermer_liste();
    if (la_table())
        labo_son(historique_entendu());     // le direct retrouve la prise
    cases[0] = R_TOOL_SMEAR;
}

static void tache(void)
{
    if (attente_en_cours())
        attente_tache();
    else if (U.etat == ETAT_TRAVAIL)
    {
        const page_t *ici = page();
        avancer();
        if (page() != ici)
            return;                         // l'écoute s'est ouverte
    }
    cases[0] = U.etat == ETAT_CHOIX && !attente_en_cours() ? R_TOOL_SMEAR : R_AUCUN;
    rendu_jouer_table();
    if (U.curseur == SUR_L_ONDE && !la_table())
        U.curseur = B_TABLE;
    dire();
}

static void dessiner_travail(void)
{
    static const char *const TITRES[] = { "THE CLOUD", "SMEAR", "WAVETABLE", "VOICE GRAINS" };
    char compte[16], ligne[40] = "";
    snprintf(compte, sizeof(compte), "%d %%", pour_cent());
    if (U.travail == T_RENDU)
        snprintf(ligne, sizeof(ligne), "Zone %d of %d.", rendu()->zone + 1, rendu()->nb_zones ? rendu()->nb_zones : 1);
    else if (U.travail == T_VOIX)
        snprintf(ligne, sizeof(ligne), "Zone %d of %d.", U.fait + 1, U.nb);
    else if (U.travail == T_SMEAR && U.nb == 2)
        snprintf(ligne, sizeof(ligne), "%s side.", U.fait ? "Right" : "Left");
    if (k_zone(K_CLE(20), sig_texte(sig_texte(sig(4, U.travail), compte), ligne)))
    {
        k_effacer(0, 28, LARGEUR, 78);
        k_texte(MARGE, 34, F_CAP, K_SECOND, TITRES[U.travail]);
        k_texte(MARGE, 48, F_GRANDE, K_BLANC, compte);
        k_texte(MARGE, 80, F_TEXTE, K_TEXTE, ligne);
    }
    int fait = pour_cent() * LARGE / 100;
    if (k_zone(K_CLE(21), sig(5, (uint32_t)fait)))
    {
        k_effacer(0, 108, LARGEUR, 12);
        k_filet(MARGE, 114, LARGE);
        d_rect(MARGE, 113, fait, 3, K_BLANC);
    }
    k_bouton(B_ANNULER, 188, 140, 60, 20, "CANCEL", BOUTON_CONTOUR);
}

static void dessiner_liste(void)
{
    if (k_zone(K_CLE(22), sig(6, (uint32_t)U.nb_liste)))
    {
        char droite[24];
        snprintf(droite, sizeof(droite), "%d SAMPLE%s", U.nb_liste, U.nb_liste == 1 ? "" : "S");
        k_effacer(0, 24, LARGEUR, 16);
        k_texte(MARGE, 31, F_CAP, K_SECOND, "SECOND SOUND");
        k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, droite);
    }
    for (int i = 0; i < LIGNES && U.haut + i <= U.nb_liste; i++)
    {
        const int k = U.haut + i;
        char poids[12] = "";
        if (k)
            son_texte_poids(U.liste[k - 1].poids, poids);
        k_ligne(i, MARGE, LIGNE_Y + i * LIGNE_H, LARGE, LIGNE_H, k ? U.liste[k - 1].nom : "No second sound", NULL, poids,
                k ? MARQUE_PLEINE : MARQUE_AUCUNE, k == U.sel);
    }
    k_bouton(B_ANNULER, MARGE, 140, 60, 20, "CANCEL", BOUTON_CONTOUR);
    k_bouton(B_PRENDRE, 188, 140, 60, 20, "TAKE", BOUTON_PLEIN);
}

// À droite de la case : l'onde du cycle qu'on entend, ou ce que rendra EXPORT.
static void dessiner_onde(void)
{
    const bool focus = page_focus() < 0 && U.curseur == SUR_L_ONDE;
    if (la_table())
    {
        const sample_t *a = rendu_sample();
        const int place = son_valeur(R_CLOUD_POSITION);
        if (k_zone(K_CLE(23), sig(sig(sig(7, (uint32_t)place), focus), rendu()->octets + prise_version())))
        {
            k_effacer(ONDE_X, ONDE_Y, ONDE_L, ONDE_H);
            const int c = place * (a->nb_cycles - 1) / 127;
            const int16_t *x = a->zones[0].ech + c * a->cycle;
            int avant = 0;
            for (int i = 0; i < ONDE_L; i++)
            {
                int y = ONDE_Y + ONDE_H / 2 - x[i * a->cycle / ONDE_L] * 12 / 32768;
                if (i)
                    d_ligne(ONDE_X + i - 1, avant, ONDE_X + i, y, K_TEXTE);
                avant = y;
            }
            d_rect(ONDE_X + place * (ONDE_L - 1) / 127, ONDE_Y + 2, 1, ONDE_H - 4, K_BLANC);
            d_cadre(ONDE_X, ONDE_Y, ONDE_L, ONDE_H, 2, focus ? K_BLANC : K_FILET);
        }
        k_cible(CIBLE_SURFACE, 0, ONDE_X, ONDE_Y, ONDE_L, ONDE_H);
        return;
    }
    char duree[64], forme[48], poids[12];
    const int tete = loi_tete_ms(son_valeur(R_EXPORT_HEAD)), boucle = loi_boucle_ms(son_valeur(R_EXPORT_LOOP));
    const int zones = loi_zones(son_valeur(R_EXPORT_ZONES));
    son_texte_poids(rendu_poids(son()), poids);
    snprintf(duree, sizeof(duree), "HEAD %d.%d S · LOOP %d.%d S", tete / 1000, tete / 100 % 10, boucle / 1000, boucle / 100 % 10);
    snprintf(forme, sizeof(forme), "%d ZONE%s · %s · %s", zones, zones > 1 ? "S" : "",
             son_valeur(R_EXPORT_STEREO) ? "STEREO" : "MONO", poids);
    if (k_zone(K_CLE(23), sig_texte(sig_texte(8, duree), forme)))
    {
        k_effacer(ONDE_X, ONDE_Y, ONDE_L, ONDE_H);
        k_texte_droite(MARGE + LARGE, ONDE_Y + 5, F_CAP, K_SECOND, duree);
        k_texte_droite(MARGE + LARGE, ONDE_Y + 17, F_CAP, K_SECOND, forme);
    }
}

static const char *ligne_dite(void)
{
    if (!labo_est_forte())
        return "THESE NEED THE IPHONE";
    if (!lue())
        return "THESE NEED A TAKE";
    if (la_table())
        return "THE TAKE AS A WAVETABLE";
    if (rendu_pret())
        return "A RENDER IS READY";
    if (son_nb_pousses(son()))
        return "PUSH IS ON: ONLY PAD AND RENDER HEAR IT";
    return son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS ? "THE TAKE IS A CLOUD" : "MAKE SOMETHING ELSE OF THE TAKE";
}

static void dessiner(void)
{
    if (attente_en_cours())
    {
        attente_dessiner("SECOND SOUND");
        return;
    }
    if (U.etat == ETAT_TRAVAIL)
    {
        dessiner_travail();
        return;
    }
    if (U.etat == ETAT_LISTE)
    {
        dessiner_liste();
        return;
    }
    const char *dit = ligne_dite();
    if (k_zone(K_CLE(1), sig_texte(1, dit)))
    {
        k_effacer(0, 25, LARGEUR, 12);
        k_texte(MARGE, 28, F_CAP, K_SECOND, dit);
    }
    static const char *const NOMS[NB_BOUTONS] = { "PAD", "SMEAR", "WAVETABLE", "VOICE GRAINS", "2ND SOUND", "RENDER" };
    // Sur la case SMEAR, A lance SMEAR.
    const int tenu = page_focus() >= 0 ? B_SMEAR : U.curseur;
    for (int i = 0; i < NB_BOUTONS; i++)
    {
        const bool non = empeche(i) != NULL;
        const char *nom = i != B_RENDRE ? NOMS[i] : la_table() ? "SAVE" : rendu_pret() ? "LISTEN" : NOMS[i];
        // Le cadre de la croix, là où il n'y a pas de bouton plein pour la dire. (À
        // angles droits : un coin rond entrerait dans le bouton.)
        if (k_zone(K_CLE(2 + i), sig(2, non && tenu == i)))
            d_cadre(BOUTON_X(i) - 1, BOUTON_Y(i) - 1, BOUTON_L + 2, BOUTON_H + 2, 0, non && tenu == i ? K_BLANC : K_NOIR);
        k_bouton(i, BOUTON_X(i), BOUTON_Y(i), BOUTON_L, BOUTON_H, nom,
                 non ? BOUTON_POINTILLE : tenu == i ? BOUTON_PLEIN : BOUTON_CONTOUR);
    }
    dessiner_onde();
    char bas[64] = "";
    if (U.dit)
        snprintf(bas, sizeof(bas), "%s", U.dit);
    else if (rendu_second_nom())
        snprintf(bas, sizeof(bas), "SECOND SOUND: %s · BLEND %d", rendu_second_nom(), son_valeur(R_CLOUD_BLEND));
    if (k_zone(K_CLE(9), sig_texte(sig(3, U.dit != NULL), bas)))
    {
        k_effacer(0, 138, LARGEUR, 20);
        k_texte_l(MARGE, 144, LARGE, F_CAP, U.dit ? K_BLANC : K_SECOND, bas);
    }
}

static void toucher(const stylet_t *s)
{
    if (attente_en_cours())
        return;
    if (k_appui(s, CIBLE_BOUTON, B_ANNULER))
    {
        if (U.etat == ETAT_LISTE)
            fermer_liste();
        else
            annuler();
        return;
    }
    if (U.etat == ETAT_LISTE)
    {
        if (k_appui(s, CIBLE_BOUTON, B_PRENDRE))
        {
            attente_demander("Loading…", prendre_second);
            return;
        }
        if (s->genre != CIBLE_LIGNE)
            return;
        if (s->phase == STYLET_POSE)
            U.haut_pose = U.haut;
        // Glisser fait défiler ; un toucher choisit.
        const int max = U.nb_liste + 1 > LIGNES ? U.nb_liste + 1 - LIGNES : 0, dy = (s->y0 - s->y) / LIGNE_H;
        if (s->phase == STYLET_GLISSE && dy)
        {
            U.haut = borner(U.haut_pose + dy, 0, max);
            U.sel = borner(U.sel, U.haut, U.haut + LIGNES - 1);
        }
        else if (k_appui(s, CIBLE_LIGNE, s->id) && !dy)
            choisir(U.haut + s->id);
        return;
    }
    if (U.etat != ETAT_CHOIX)
        return;
    if (s->genre == CIBLE_SURFACE)
    {
        U.curseur = SUR_L_ONDE;
        page_focus_lever();
        if (s->phase != STYLET_LEVE)
            son_regler(R_CLOUD_POSITION, borner((s->x - ONDE_X) * 127 / (ONDE_L - 1), 0, 127));
        return;
    }
    for (int b = 0; b < NB_BOUTONS; b++)
        if (k_appui(s, CIBLE_BOUTON, b))
        {
            page_focus_lever();
            appuyer(b);
            return;
        }
}

#define CROIX (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN)

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    if (attente_en_cours())
        return KEY_TOUTES;
    if (U.etat == ETAT_TRAVAIL)
    {
        // Rien que CANCEL : ni notes, ni page qui change sous le doigt.
        if (appuyees & KEY_B)
            annuler();
        return KEY_TOUTES;
    }
    if (U.etat == ETAT_LISTE)
    {
        if (appuyees & KEY_B)
        {
            fermer_liste();
            return KEY_B;
        }
        if (appuyees & (KEY_UP | KEY_DOWN))
            choisir(U.sel + (appuyees & KEY_DOWN ? 1 : -1));
        return KEY_B | CROIX;               // A : TAKE, le bouton plein
    }
    const uint32_t croix = appuyees & CROIX;
    if (!croix)
        return 0;
    if (page_focus() >= 0)
    {
        if (tenues & KEY_A)
            return 0;                       // A tenu : la croix règle SMEAR
        if (croix & KEY_UP)
        {
            page_focus_lever();
            U.curseur = B_VOIX;
        }
        else if ((croix & KEY_RIGHT) && la_table())
        {
            page_focus_lever();
            U.curseur = SUR_L_ONDE;
        }
        return croix;
    }
    if (U.curseur == SUR_L_ONDE)
    {
        if (tenues & KEY_A)
            son_regler(R_CLOUD_POSITION, son_valeur(R_CLOUD_POSITION)
                                             + (croix & KEY_RIGHT ? 1 : croix & KEY_LEFT ? -1 : croix & KEY_UP ? 10 : -10));
        else if (croix & KEY_UP)
            U.curseur = B_RENDRE;
        else if (croix & KEY_LEFT)
            page_focus_poser(0);
        return croix;
    }
    if (tenues & KEY_A)
        return croix;
    const int rang = U.curseur / 3, colonne = U.curseur % 3;
    if (croix & (KEY_LEFT | KEY_RIGHT))
        U.curseur = (uint8_t)(rang * 3 + (colonne + (croix & KEY_RIGHT ? 1 : 2)) % 3);
    else if (croix & KEY_UP)
        U.curseur = (uint8_t)(rang ? colonne : U.curseur);
    else if (!rang)
        U.curseur = (uint8_t)(3 + colonne);
    else if (la_table() && colonne)
        U.curseur = SUR_L_ONDE;
    else
        page_focus_poser(0);
    return croix;
}

static const page_t PAGE_ =
{
    .nom = "export_grain",
    .lieu = LIEU_EXPORT,
    .rang = 1,
    .rail = "CLOUD",
    .tour = 1,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .quoi = { "Samples made from the", "take: a pad, a", "smear, a table." },
    .cases = cases,
    .nb_cases = 1,
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
