// TakoTakt Lab : la page TOOLS (fiche E17), dans le tour de l'onglet REC.
//
// Quatre outils récrivent la prise gardée : STRETCH (sa longueur, à la même
// hauteur), PITCH (sa hauteur, à la même longueur), FIT TO TEMPO (sa boucle sur
// des mesures entières du tempo de PLAY) et CLEAN (souffle et grave). Chacun
// travaille par étapes, dans la tache ; HISTORY remet la prise d'avant
// (historique_outil_…). Sur une machine forte seulement (labo_est_forte).
//
// Ce que chacun repose après avoir récrit la prise (prise_remplacer ne le fait
// pas) :
//  - STRETCH : START, END et LOOP AT à la même place dans la musique, et le
//    tempo de la prise, s'il y en a un, ralenti d'autant ;
//  - PITCH : rien, ROOT non plus : la même touche sonne donc plus haut, ou plus
//    bas, et dure autant ;
//  - FIT : la prise n'est plus que la boucle, START au début, END à la fin,
//    LOOP AT à 0, LOOP allumée ; son tempo, celui de PLAY, et ses temps (ce que
//    le fichier écrit en « TEMP ») ;
//  - CLEAN : rien, chaque trame reste à sa place.
//
// FIT TO TEMPO : le battement de la prise est cherché dès qu'elle change. La
// boucle se compte en temps (/2 et ×2, quand le tempo trouvé l'est au double ou
// à la moitié) ; BARS dit combien de mesures en garder, depuis son premier
// temps.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "ds/plateforme.h"
#include "modele/historique.h"
#include "modele/outils_spectre.h"
#include "modele/outils_temps.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

// Rangée des outils à un réglage, puis BARS, TEMPO et le bouton de FIT.
static const int16_t CASES[] = { R_TOOL_STRETCH, R_TOOL_PITCH, R_TOOL_CLEAN, R_AUCUN, R_TOOL_BARS, R_PLAY_TEMPO };

// Les quatre boutons (leur numéro est celui de l'outil), puis /2 et ×2.
enum { OUTIL_STRETCH, OUTIL_PITCH, OUTIL_CLEAN, OUTIL_FIT, NB_OUTILS };
enum { BOUTON_MOITIE = NB_OUTILS, BOUTON_DOUBLE };
#define OUTIL_AUCUN (-1)
#define OUTIL_BATTEMENT NB_OUTILS       // chercher le tempo : en silence, sous FIT

#define BOUTONS_Y 74
#define FIT_Y (CASES_Y + 30)
#define FIT_X (MARGE + 2 * 60)
#define MOITIE_X 188
#define DOUBLE_X 218
#define TEXTE_L (MOITIE_X - MARGE - 4)
#define PAS_MAX 64              // d'étapes par image, et 8 ms au plus
#define ENTIER 0.01f            // à ce près, un nombre de temps est entier

static outil_temps_t temps_o;
static outil_spectre_t spectre_o;

static struct
{
    int outil;                  // celui qui travaille (OUTIL_AUCUN : aucun)
    // Ce qu'il a reçu au lancement.
    int pour_cent, demi_tons, force;
    int mesures, tempo;
    // La boucle trouvée, comptée comme on l'a dit (/2, ×2).
    bool battement;             // cherché, pour la prise « prise_lue »
    bool trouve;
    float bpm, temps;
    uint32_t debut;
    uint32_t prise_lue, cherchee;       // l'empreinte de la prise (0 : aucune)
    char mot[56];               // le résultat du dernier outil, ou son refus
    uint32_t reglages_du_mot;   // tels qu'ils étaient quand il a été dit
} P = { .outil = OUTIL_AUCUN };

// Les réglages des cases : le mot d'un outil s'efface dès que l'un d'eux bouge.
static uint32_t reglages(void)
{
    uint32_t h = 0x524547u;
    for (int i = 0; i < (int)(sizeof(CASES) / sizeof(CASES[0])); i++)
        if (CASES[i] != R_AUCUN)
            h = sig(h, (uint32_t)son_valeur(CASES[i]));
    return h;
}

static void dire(const char *mot)
{
    snprintf(P.mot, sizeof(P.mot), "%s", mot);
    P.reglages_du_mot = reglages();
}

// Une prise en remplace une autre sans que prise_version le dise bien : X tenu
// en met une, puis la remet. L'empreinte, elle, revient.
static uint32_t empreinte(void)
{
    uint32_t nb;
    if (!prise_gardee(&nb))
        return 0;
    const uint8_t *t = prise_traits();
    uint32_t h = sig(0x45313700u, nb);
    for (int i = 0; i < PRISE_TRAITS; i++)
        h = sig(h, t[i]);
    return h ? h : 1;
}

// Pourquoi aucun outil ne peut travailler ; NULL : ils peuvent.
static const char *empeche(void)
{
    if (!labo_est_forte())
        return "These tools need the iPhone.";
    if (!prise_de(son()))
        return historique_ecoute_depart() ? "Release X first." : "No recording in memory.";
    return historique_ecoute_depart() ? "Release X first." : NULL;
}

// ---------------------------------------------------------------------------
// FIT : ce qu'il ferait

// Les mesures à garder, et le nombre de temps.
static int mesures(void)
{
    return loi_mesures(son_valeur(R_TOOL_BARS));
}

// Le plus de mesures entières que la boucle contienne, dans BARS.
static void proposer_mesures(void)
{
    int choix = 0;
    while (choix < 3 && (float)(4 * loi_mesures(choix + 1)) <= P.temps + ENTIER)
        choix++;
    son_regler(R_TOOL_BARS, choix);
}

static bool doublable(void)
{
    return P.battement && P.bpm * 2.0f <= 999.0f && P.temps * 2.0f <= 4096.0f;
}

static bool divisible(void)
{
    return P.battement && P.bpm / 2.0f >= 20.0f && P.temps / 2.0f >= 4.0f - ENTIER;
}

// La part de la prise que FIT prendrait, à partir du premier temps, et pourquoi
// il ne peut pas (NULL : il peut). « sortie » : les trames qui en sortiraient.
static const char *fit(uint32_t *longueur, uint32_t *sortie)
{
    static char mot[48];
    uint32_t nb;
    *longueur = *sortie = 0;
    if (!P.battement || !prise_gardee(&nb))
        return "Listening for the beat...";
    const int n = mesures(), tempo = son_valeur(R_PLAY_TEMPO);
    if ((float)(4 * n) > P.temps + ENTIER)
    {
        snprintf(mot, sizeof(mot), "Less than %d bar%s here.", n, n > 1 ? "s" : "");
        return mot;
    }
    uint32_t l = (uint32_t)(4 * n * 60.0 / P.bpm * prise_freq() + 0.5);
    if (P.debut >= nb || l > nb - P.debut + prise_freq() / 50)
        return "The loop runs past the end.";
    *longueur = l < nb - P.debut ? l : nb - P.debut;
    const float rapport = P.bpm / tempo;
    if (rapport < 0.25f || rapport > 4.0f)
    {
        snprintf(mot, sizeof(mot), "Too far from %d BPM: /2 or ×2.", tempo);
        return mot;
    }
    *sortie = temps_trames(4 * n, (float)tempo, prise_freq());
    if (*sortie > prise_gardee_max() || *sortie < prise_gardee_min())
    {
        snprintf(mot, sizeof(mot), "It would pass %u s.", (unsigned)prise_secondes_max());
        return mot;
    }
    return NULL;
}

// Ce qui retient un outil, réglé comme il est ; NULL : il peut partir.
static const char *retient(int outil)
{
    const char *e = empeche();
    if (e)
        return e;
    uint32_t nb, l, s;
    prise_gardee(&nb);
    switch (outil)
    {
    case OUTIL_STRETCH:
    {
        const uint64_t sortie = ((uint64_t)nb * (unsigned)son_valeur(R_TOOL_STRETCH) + 50) / 100;
        if (son_valeur(R_TOOL_STRETCH) == 100)
            return "";
        if (sortie > prise_gardee_max())
            return "It would be too long.";
        return sortie < prise_gardee_min() ? "It would be too short." : NULL;
    }
    case OUTIL_PITCH:
        return son_valeur(R_TOOL_PITCH) ? NULL : "";
    case OUTIL_CLEAN:
        return son_valeur(R_TOOL_CLEAN) ? NULL : "";
    default:
        return fit(&l, &s);
    }
}

// ---------------------------------------------------------------------------
// Lancer, avancer, finir

static void abandonner(void)
{
    outil_temps_oublier(&temps_o);
    outil_spectre_oublier(&spectre_o);
    P.outil = OUTIL_AUCUN;
}

static void lancer(int outil)
{
    if (retient(outil))
        return;
    abandonner();
    uint32_t nb, l, s;
    const int16_t *pcm = prise_gardee(&nb);
    const double f = prise_freq();
    dire("");
    bool ok;
    switch (outil)
    {
    case OUTIL_STRETCH:
        P.pour_cent = son_valeur(R_TOOL_STRETCH);
        ok = outil_etirer(&temps_o, pcm, nb, f, (float)P.pour_cent);
        break;
    case OUTIL_PITCH:
        P.demi_tons = son_valeur(R_TOOL_PITCH);
        // Le timbre gardé : une voix reste la même personne.
        ok = outil_transposer(&temps_o, pcm, nb, f, 100 * P.demi_tons, true);
        break;
    case OUTIL_CLEAN:
        P.force = son_valeur(R_TOOL_CLEAN);
        ok = outil_nettoyer(&spectre_o, pcm, nb, f, P.force);
        break;
    default:
        if (fit(&l, &s))
            return;
        P.mesures = mesures();
        P.tempo = son_valeur(R_PLAY_TEMPO);
        ok = outil_caler(&temps_o, pcm + P.debut, l, f, 4 * P.mesures, (float)P.tempo);
        break;
    }
    if (ok)
        P.outil = outil;
    else if (outil == OUTIL_CLEAN ? spectre_o.etat == SPECTRE_TROP_COURT : temps_o.etat == TEMPS_TROP_COURT)
        dire("The take is too short.");
    else
        dire("Not enough memory.");
}

// Les places du découpage et le tempo, dans la prise récrite ; « avant » est le
// son d'avant elle, « ancien » et « neuf » ses longueurs.
static void reposer(int outil, const son_t *avant, uint32_t ancien, uint32_t neuf, uint32_t milli, uint16_t temps)
{
    son_t s = *son();
    switch (outil)
    {
    case OUTIL_STRETCH:
    {
        const int tout_avant = son_max(avant, R_REC_END), tout = son_max(&s, R_REC_END);
        const int fin = son_lire(avant, R_REC_END);
        static const int PLACES[] = { R_REC_START, R_REC_LOOP_AT };
        int ici[2];
        for (int k = 0; k < 2; k++)
            ici[k] = (int)(((uint64_t)son_lire(avant, PLACES[k]) * neuf + ancien / 2) / ancien);
        // START à 0 d'abord : il ne retient pas END, qui borne les deux autres.
        son_ecrire(&s, R_REC_START, 0);
        son_ecrire(&s, R_REC_END, fin >= tout_avant ? tout : (int)(((uint64_t)fin * neuf + ancien / 2) / ancien));
        son_ecrire(&s, R_REC_START, ici[0]);
        son_ecrire(&s, R_REC_LOOP_AT, ici[1]);
        if (milli)
            prise_tempo_poser((uint32_t)(((uint64_t)milli * ancien + neuf / 2) / neuf), temps);
        break;
    }
    case OUTIL_FIT:
        son_ecrire(&s, R_REC_START, 0);
        son_ecrire(&s, R_REC_END, son_max(&s, R_REC_END));
        son_ecrire(&s, R_REC_LOOP_AT, 0);
        if (son_lire(&s, R_REC_LOOP) == REC_LOOP_OFF)
            son_ecrire(&s, R_REC_LOOP, REC_LOOP_ON);
        prise_tempo_poser((uint32_t)P.tempo * 1000u, (uint16_t)(4 * P.mesures));
        break;
    default:                    // PITCH, CLEAN : tout reste où c'est
        return;
    }
    son_borner(&s);
    son_remettre(&s);           // sans ligne : celle de l'outil dit tout
    son_marquer(true);
}

// La ligne de l'historique.
static void nommer(int outil, char quoi[24])
{
    switch (outil)
    {
    case OUTIL_STRETCH:
        snprintf(quoi, 24, "STRETCH %d %%", P.pour_cent);
        break;
    case OUTIL_PITCH:
        snprintf(quoi, 24, "PITCH %+d", P.demi_tons);
        break;
    case OUTIL_CLEAN:
        snprintf(quoi, 24, "CLEAN %d", P.force);
        break;
    default:
        snprintf(quoi, 24, "FIT %d BAR%s AT %d", P.mesures, P.mesures > 1 ? "S" : "", P.tempo);
        break;
    }
}

static void finir(void)
{
    const int outil = P.outil;
    const bool spectre = outil == OUTIL_CLEAN;
    const bool appris = spectre_o.appris;
    uint32_t neuf = 0;
    int16_t *pcm = spectre ? outil_spectre_prendre(&spectre_o, &neuf) : outil_temps_prendre(&temps_o, &neuf);
    abandonner();
    if (!pcm || !historique_outil_debut())
    {
        free(pcm);
        dire("Not enough memory.");
        return;
    }
    const son_t avant = *son();
    uint32_t ancien, milli = 0;
    uint16_t temps = 0;
    prise_gardee(&ancien);
    prise_tempo(&milli, &temps);
    const bool remplacee = prise_remplacer(pcm, neuf);
    free(pcm);
    if (!remplacee)
    {
        dire("Not enough memory.");
        return;
    }
    reposer(outil, &avant, ancien, neuf, milli, temps);
    char quoi[24];
    nommer(outil, quoi);
    historique_outil_fin(quoi);
    char mot[56];
    snprintf(mot, sizeof(mot), "Done: %s. HISTORY undoes it.", quoi);
    dire(spectre && !appris ? "No silence to learn from: lows cut only." : mot);
}

// Quelques étapes de ce qui travaille : 8 ms d'une image au plus.
static void avancer(void)
{
    const uint32_t t0 = horloge_tops(), tranche = horloge_frequence() / 1000 * 8;
    for (int i = 0; i < PAS_MAX; i++)
    {
        if (!(P.outil == OUTIL_CLEAN ? outil_spectre_avancer(&spectre_o) : outil_temps_avancer(&temps_o)))
            break;
        if (horloge_tops() - t0 >= tranche)
            break;
    }
}

static void chercher_le_battement(void)
{
    const uint32_t h = empreinte();
    if (h == P.prise_lue || empeche())
        return;
    P.battement = false;
    P.prise_lue = 0;
    uint32_t nb;
    const int16_t *pcm = prise_gardee(&nb);
    if (outil_tempo(&temps_o, pcm, nb, prise_freq()))
    {
        P.outil = OUTIL_BATTEMENT;
        P.cherchee = h;
    }
    else
    {
        P.prise_lue = h;        // trop courte : rien à chercher de plus
    }
}

static void battement_trouve(void)
{
    const temps_boucle_t b = temps_o.boucle;
    abandonner();
    P.prise_lue = P.cherchee;
    P.battement = b.bpm > 0.0f && b.temps > 0;
    if (!P.battement)
        return;
    P.trouve = b.trouve;
    P.bpm = b.bpm;
    P.temps = (float)b.temps;
    P.debut = b.trouve ? b.debut : 0;
    // Moins d'une mesure : comptée au double, jusqu'à en faire une.
    while (P.temps < 4.0f - ENTIER && doublable())
    {
        P.temps *= 2.0f;
        P.bpm *= 2.0f;
    }
    proposer_mesures();
}

static void tache(void)
{
    vue_prise_tete(prise_tete());
    if (P.mot[0] && reglages() != P.reglages_du_mot)
        P.mot[0] = 0;
    if (P.outil == OUTIL_AUCUN)
    {
        chercher_le_battement();
        return;
    }
    avancer();
    if (P.outil == OUTIL_CLEAN ? spectre_o.etat == SPECTRE_EN_COURS : temps_o.etat == TEMPS_EN_COURS)
        return;
    // X tenu : la prise gardée est celle du départ ; le résultat attend.
    if (historique_ecoute_depart())
        return;
    if (P.outil == OUTIL_BATTEMENT)
        battement_trouve();
    else if (P.outil == OUTIL_CLEAN ? spectre_o.etat == SPECTRE_FINI : temps_o.etat == TEMPS_FINI)
        finir();
    else
    {
        abandonner();
        dire("Not enough memory.");
    }
}

// ---------------------------------------------------------------------------
// L'écran

static bool travaille(void)
{
    return P.outil != OUTIL_AUCUN && P.outil != OUTIL_BATTEMENT;
}

// L'outil de la case que tient la croix : son bouton est le plein, A le presse.
static int outil_du_cadre(void)
{
    static const int8_t DE[] = { OUTIL_STRETCH, OUTIL_PITCH, OUTIL_CLEAN, OUTIL_AUCUN, OUTIL_FIT, OUTIL_FIT };
    const int place = page_focus();
    return place >= 0 && place < (int)sizeof(DE) ? DE[place] : OUTIL_AUCUN;
}

static void bouton_outil(int outil, int x, int y, int l, int h, const char *mot)
{
    int style = retient(outil) ? BOUTON_POINTILLE : outil_du_cadre() == outil ? BOUTON_PLEIN : BOUTON_CONTOUR;
    if (travaille())
    {
        style = P.outil == outil ? BOUTON_PLEIN : BOUTON_POINTILLE;
        if (P.outil == outil)
            mot = "CANCEL";
    }
    k_bouton(outil, x, y, l, h, mot, style);
}

// Le battement, et ce que FIT en ferait ; rend vrai si /2 et ×2 ont leur place.
static bool lignes_de_fit(char l1[48], char l2[48], char l3[48])
{
    if (empeche())
    {
        snprintf(l1, 48, "%s", empeche());
        return false;
    }
    if (!P.battement)
    {
        strcpy(l1, P.outil != OUTIL_BATTEMENT && P.prise_lue ? "No beat to fit in this take." : "Listening for the beat...");
        return false;
    }
    char compte[12];
    const unsigned dixiemes = (unsigned)borner((int)(P.bpm * 10.0f + 0.5f), 0, 9999), quarts = (unsigned)borner((int)(P.temps * 4.0f + 0.5f), 0, 4 * 4096);
    if (quarts % 4)
        snprintf(compte, sizeof(compte), "%u.%02u", quarts / 4, quarts % 4 * 25);
    else
        snprintf(compte, sizeof(compte), "%u", quarts / 4);
    snprintf(l1, 48, "%s%u.%u BPM, %s beats", P.trouve ? "" : "No clear beat: ", dixiemes / 10, dixiemes % 10, compte);
    const int n = mesures(), tempo = son_valeur(R_PLAY_TEMPO);
    snprintf(l2, 48, "Fit %d bar%s of it to %d BPM", n, n > 1 ? "s" : "", tempo);
    uint32_t longueur, sortie;
    const char *refus = fit(&longueur, &sortie);
    if (refus)
    {
        snprintf(l3, 48, "%s", refus);
    }
    else
    {
        const unsigned de = (unsigned)(((uint64_t)longueur * 100 + prise_freq() / 2) / prise_freq());
        const unsigned a = (unsigned)(((uint64_t)sortie * 100 + prise_freq() / 2) / prise_freq());
        snprintf(l3, 48, "%u.%02u s becomes %u.%02u s", de / 100, de % 100, a / 100, a % 100);
    }
    return true;
}

static void dessiner(void)
{
    static const char *const EN_COURS[NB_OUTILS] = { "Stretching...", "Shifting pitch...", "Cleaning...", "Fitting..." };
    if (travaille())
    {
        const int avance = P.outil == OUTIL_CLEAN ? spectre_o.avance : temps_o.avance;
        if (k_zone(K_CLE(4), sig(sig(2, (uint32_t)P.outil), (uint32_t)avance)))
        {
            k_effacer(0, PAGE_Y, LARGEUR, BOUTONS_Y - PAGE_Y);
            k_texte(MARGE, 30, F_TITRE, K_BLANC, EN_COURS[P.outil]);
            d_rect(MARGE, 52, LARGE, 2, K_FILET);
            d_rect(MARGE, 52, LARGE * borner(avance, 0, 100) / 100, 2, K_BLANC);
            char pc[8];
            snprintf(pc, sizeof(pc), "%d %%", avance);
            k_texte(MARGE, 59, F_CAP, K_SECOND, pc);
            k_texte_droite(MARGE + LARGE, 59, F_CAP, K_SECOND, "B: CANCEL");
        }
    }
    else
    {
        char l1[48] = "", l2[48] = "", l3[48] = "";
        const bool compte = lignes_de_fit(l1, l2, l3);
        // La quatrième ligne : le dernier résultat, ou ce qui retient l'outil du cadre.
        const char *l4 = P.mot;
        const int cadre = outil_du_cadre();
        if (!l4[0] && cadre != OUTIL_AUCUN && cadre != OUTIL_FIT && !empeche())
            l4 = retient(cadre) ? retient(cadre) : "";
        // Deux zones : la première laisse leur place à /2 et ×2.
        if (k_zone(K_CLE(1), sig_texte(sig_texte(sig_texte(sig(3, compte), l1), l2), l3)))
        {
            k_effacer(0, PAGE_Y, MOITIE_X - 4, 62 - PAGE_Y);
            k_texte_l(MARGE, 28, TEXTE_L, F_TEXTE, compte ? K_BLANC : K_TEXTE, l1);
            k_texte_l(MARGE, 42, TEXTE_L, F_PETITE, K_TEXTE, l2);
            k_texte_l(MARGE, 52, TEXTE_L, F_PETITE, K_SECOND, l3);
        }
        if (k_zone(K_CLE(2), sig_texte(4, l4)))
        {
            k_effacer(0, 62, LARGEUR, BOUTONS_Y - 62);
            k_texte_l(MARGE, 63, LARGE, F_PETITE, K_TEXTE, l4);
        }
        if (compte)
        {
            k_bouton(BOUTON_MOITIE, MOITIE_X, 30, 28, 24, "/2", divisible() ? BOUTON_CONTOUR : BOUTON_POINTILLE);
            k_bouton(BOUTON_DOUBLE, DOUBLE_X, 30, 28, 24, "×2", doublable() ? BOUTON_CONTOUR : BOUTON_POINTILLE);
        }
    }
    bouton_outil(OUTIL_STRETCH, MARGE, BOUTONS_Y, 52, 24, "STRETCH");
    bouton_outil(OUTIL_PITCH, MARGE + 60, BOUTONS_Y, 52, 24, "PITCH");
    bouton_outil(OUTIL_CLEAN, MARGE + 120, BOUTONS_Y, 52, 24, "CLEAN");
    bouton_outil(OUTIL_FIT, FIT_X, FIT_Y, 112, 25, "FIT TO TEMPO");
}

// ---------------------------------------------------------------------------
// Les gestes

static void presser(int id)
{
    if (id == BOUTON_MOITIE || id == BOUTON_DOUBLE)
    {
        const bool deux = id == BOUTON_DOUBLE;
        if (travaille() || empeche() || !(deux ? doublable() : divisible()))
            return;
        P.bpm *= deux ? 2.0f : 0.5f;
        P.temps *= deux ? 2.0f : 0.5f;
        proposer_mesures();
        P.mot[0] = 0;
        return;
    }
    if (id < 0 || id >= NB_OUTILS)
        return;
    if (travaille())
    {
        if (id == P.outil)
        {
            abandonner();
            dire("Cancelled.");
        }
        return;
    }
    lancer(id);
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_BOUTON && k_appui(s, CIBLE_BOUTON, s->id))
        presser(s->id);
}

static void montrer(void)
{
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, pcm ? nb : 0, NULL);
}

static void ouvrir(void)
{
    P.mot[0] = 0;
    montrer();
}

// La page quittée : ce qui travaillait s'arrête, sans rien récrire.
static void fermer(void)
{
    abandonner();
}

static const page_t PAGE_ =
{
    .nom = "synth_rec_outils",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TOOLS",
    .tour = 2,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .quoi = { "Stretch, pitch, clean:", "they rewrite the take.", "HISTORY undoes them." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
