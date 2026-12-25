// TakoTakt Lab : la page synth_rec_prises (TAKES, fiche E23 de PLAN-SAMPLER.md),
// les prises d'un son. Une page du tour de REC.
//
// Seize places. Une prise touchée s'entend et devient celle que règlent REC, GRAIN,
// TOOLS et SLICE. RECORD en ajoute une sans quitter la page : le micro attend le
// premier son, STOP (ou LENGTH) finit la prise, et elle rejoint les autres avec sa
// note, son découpage et sa boucle, comme KEEP les proposerait. Chanter Do, Mi, Sol :
// trois fois RECORD. LAYOUT les range par hauteur, ou en kit, une par touche.
//
// Aux touches : à l'arrivée la croix est sur les prises (gauche et droite en
// choisissent une, A enregistre), et descend aux cases.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "ds/micro.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

// (ROOT et FINE d'une prise ont leur case dans REC, LENGTH et GAIN dans Record.)
static int16_t cases[1] = { R_TAKES_LAYOUT };

#define PLACE_L 30
#define PLACE_H 26
#define PLACES_Y 25
#define LIGNE_INFO 83
#define ENTRE 8                     // au moins, entre ses deux textes
#define BOUTONS_Y 133
#define BOUTON_L 114
#define DIT_X (MARGE + CASE_PAS_X)

enum { B_RECORD, B_REMOVE };
enum { ETAT_REPOS, ETAT_PREND, ETAT_TRAITE };

static struct
{
    uint8_t etat;
    bool arme;                      // le micro s'est posé, la prise attend le premier son
    int note;                       // la prise qu'on fait entendre, −1 : aucune
    const char *mot;                // ce qu'il est advenu de la dernière prise, "" : rien à dire
    int16_t *tampon;
} U = { .note = -1, .mot = "" };
static prise_t prise;

static void taire(void)
{
    if (U.note >= 0)
        labo_note_off(U.note);
    U.note = -1;
}

static void choisir(int i, bool entendre)
{
    prise_vue_t v;
    taire();
    U.mot = "";
    if (!prises_choisir(i) || !entendre || !prises_vue(i, &v))
        return;
    U.note = v.note;
    labo_note_on(v.note, son_valeur(R_PLAY_VELOCITY));
}

// ---------------------------------------------------------------------------
// Enregistrer

static void poser_cases(bool la)
{
    cases[0] = la ? R_TAKES_LAYOUT : R_AUCUN;
}

// Le micro se ferme, le Lab se fait entendre, la page revient à ses prises.
static void reposer(const char *mot)
{
    micro_fermer();
    if (labo_est_muet())
    {
        labo_silence();
        labo_muet(false);
    }
    U.etat = ETAT_REPOS;
    U.mot = mot;
    poser_cases(true);
}

static void rendre_tampon(void)
{
    free(U.tampon);
    U.tampon = NULL;
}

// LENGTH, en trames.
static uint32_t longueur(void)
{
    return (uint32_t)loi_micro_s(son_valeur(R_MICRO_LENGTH)) * prise_freq();
}

static void enregistrer(void)
{
    taire();
    U.mot = "";
    if (prises_nb(son()) >= PRISES_MAX)
    {
        U.mot = "16 TAKES AT MOST";
        return;
    }
    const uint32_t trames = longueur();
    U.tampon = malloc((trames + prise_avant()) * sizeof(int16_t));
    if (!U.tampon)
    {
        U.mot = "NO MEMORY LEFT";
        return;
    }
    phrase_arreter();
    labo_muet(true);
    micro_fermer();                 // tout repart de zéro, s'il était ouvert
    if (!micro_ouvrir())
    {
        rendre_tampon();
        reposer("THE MICROPHONE DOES NOT ANSWER");
        return;
    }
    micro_regler_gain(son_valeur(R_MICRO_GAIN));
    // Il ne s'arme qu'une fois posé (tache) : avant, un premier coup se perdrait,
    // l'écran disant déjà qu'on l'attend.
    U.arme = false;
    U.etat = ETAT_PREND;
    poser_cases(false);
    page_focus_lever();
}

static void abandonner(const char *mot)
{
    reposer(mot);
    rendre_tampon();
}

// STOP, ou pleine : la traiter, une étape par image.
static void finir(void)
{
    micro_arreter();
    const capture_t *c = micro_capture();
    if (c->etat != CAPTURE_FINIE || c->nb < prise_freq() / 10)
    {
        abandonner("NOTHING WAS RECORDED");
        return;
    }
    const uint32_t nb = c->nb;
    micro_fermer();
    U.etat = ETAT_TRAITE;
    prise_commencer(&prise, U.tampon, nb, DEPART_SON);
}

static void traitee(void)
{
    static const char *const REFUS[] =
    {
        [PRISE_AJOUTEE] = "", [PRISE_COURTE] = "TOO SHORT", [PRISES_PLEINES] = "16 TAKES AT MOST",
        [PRISES_LOURDES] = "TOO HEAVY: REMOVE A TAKE FIRST", [PRISES_IMPOSSIBLE] = "NOT NOW",
    };
    const char *mot = "ONLY NOISE CAME IN";
    reposer("");
    if (!prise.vide)
    {
        mot = REFUS[prises_ajouter(&prise)];
        if (!mot[0] && prise.trop_forte)
            mot = "CLIPPED: IT WILL SOUND HARSH";
    }
    U.mot = mot;
    rendre_tampon();
}

static void oter(bool oui)
{
    if (oui)
        prises_oter();
}

static void demander_a_oter(void)
{
    char sur[24], titre[32];
    snprintf(sur, sizeof(sur), "TAKE %d", prises_choisie() + 1);
    snprintf(titre, sizeof(titre), "Remove take %d?", prises_choisie() + 1);
    taire();
    feuille_ouvrir(&(feuille_t){
        .sur = sur,
        .titre = titre,
        .lignes = { "It leaves this sound for good.", "A sound saved on the card keeps its own.", "" },
        .non = "CANCEL",
        .oui = "REMOVE",
        .reponse = oter,
    });
}

// ---------------------------------------------------------------------------
// Le dessin

static void dessiner_place(int i, int nb)
{
    const int x = MARGE + i % 8 * PLACE_L, y = PLACES_Y + i / 8 * (PLACE_H + 2);
    prise_vue_t v;
    const bool la = i < nb && prises_vue(i, &v), choisie = la && i == prises_choisie();
    const bool kit = son_valeur(R_TAKES_LAYOUT) == TAKES_KIT && nb > 1;
    char nom[8] = "";
    uint32_t g = sig(sig(10, (uint32_t)(la * 2 + choisie)), (uint32_t)(U.note >= 0 && choisie));
    if (la)
    {
        k_cible(CIBLE_ONGLET, i, x, y, PLACE_L, PLACE_H);
        texte_note(kit ? KIT_NOTE + i : v.racine, nom);
        g = sig_texte(g, nom);
        for (int k = 0; k < PRISE_PETITS; k++)
            g = sig(g, v.traits[k]);
    }
    if (!k_zone(K_CLE(10 + i), g))
        return;
    k_effacer(x, y, PLACE_L, PLACE_H);
    d_cadre(x + 1, y + 1, PLACE_L - 2, PLACE_H - 2, 2, choisie ? K_BLANC : la ? K_MARQUE : K_FILET);
    if (!la)
        return;
    k_texte_centre(x, y + 4, PLACE_L, F_CAP, choisie ? K_BLANC : K_SECOND, nom);
    for (int k = 0; k < PRISE_PETITS; k++)
    {
        int h = (v.traits[k] * 4 + 127) / 255;
        d_rect(x + 4 + 2 * k, y + 18 - h, 1, 2 * h + 1, choisie ? K_BLANC : K_SECOND);
    }
}

static int dixiemes(uint32_t trames)
{
    uint32_t d = (uint32_t)(((uint64_t)trames * 10u + prise_freq() / 2) / prise_freq());
    return d > 999 ? 999 : (int)d;
}

static void dessiner_info(int nb)
{
    char gauche[40];
    const char *droite = U.mot;
    prise_vue_t v;
    const capture_t *c = micro_capture();
    if (U.etat == ETAT_PREND && !U.arme)
        strcpy(gauche, "THE MICROPHONE OPENS");
    else if (U.etat == ETAT_PREND && c->etat == CAPTURE_ATTEND)
        strcpy(gauche, "WAITING FOR THE FIRST SOUND");
    else if (U.etat == ETAT_PREND)
        snprintf(gauche, sizeof(gauche), "RECORDING %d.%d S", dixiemes(c->nb) / 10, dixiemes(c->nb) % 10);
    else if (U.etat == ETAT_TRAITE)
        strcpy(gauche, "READING THE TAKE");
    else if (!prises_vue(prises_choisie(), &v))
        strcpy(gauche, "THE TAKE IS NOT HERE");
    else
    {
        snprintf(gauche, sizeof(gauche), "TAKE %d OF %d · %d.%d S", prises_choisie() + 1, nb, dixiemes(v.trames) / 10,
                 dixiemes(v.trames) % 10);
        if (!droite[0] && nb > 1)
            droite = son_valeur(R_SLICE_MODE) != SLICE_OFF ? "SLICED: IT PLAYS ALONE"
                     : son_nb_pousses(son()) ? "PUSH ON: EXPORT SETS THE KEYS"
                     : rendu_se_rend(son()) ? "A RENDER LOSES THESE KEYS" : "";
        else if (!droite[0])
            droite = "RECORD ADDS ANOTHER";
        // Les deux ne tiennent pas toujours : la durée s'en va.
        if (k_largeur(F_CAP, gauche) + k_largeur(F_CAP, droite) + ENTRE > LARGE)
            snprintf(gauche, sizeof(gauche), "TAKE %d OF %d", prises_choisie() + 1, nb);
    }
    if (!k_zone(K_CLE(1), sig_texte(sig_texte(1, gauche), droite)))
        return;
    k_effacer(0, LIGNE_INFO - 2, LARGEUR, 13);
    k_texte(MARGE, LIGNE_INFO, F_CAP, K_TEXTE, gauche);
    k_texte_droite(MARGE + LARGE, LIGNE_INFO, F_CAP, K_SECOND, droite);
}

// À côté de LAYOUT : ce qu'il fait des touches, ou ce que fait le micro.
static void dessiner_mot(void)
{
    const char *haut = "EACH TAKE, AROUND ITS NOTE:", *bas = "ROOT, IN REC";
    if (U.etat != ETAT_REPOS)
    {
        haut = "FROM THE FIRST SOUND";
        bas = "UNTIL YOU STOP";
    }
    else if (son_valeur(R_TAKES_LAYOUT) == TAKES_KIT)
    {
        haut = "ONE TAKE A KEY, FROM C3 UP,";
        bas = "AS IT WAS RECORDED";
    }
    if (!k_zone(K_CLE(2), sig_texte(sig_texte(2, haut), bas)))
        return;
    k_effacer(DIT_X, CASES_Y, LARGEUR - DIT_X, CASE_H);
    k_texte(DIT_X, CASES_Y + 5, F_CAP, K_SECOND, haut);
    k_texte(DIT_X, CASES_Y + 16, F_CAP, K_SECOND, bas);
}

static void dessiner(void)
{
    const int nb = prises_nb(son());
    const bool repos = U.etat == ETAT_REPOS;
    for (int i = 0; i < PRISES_MAX; i++)
        dessiner_place(i, nb);
    dessiner_info(nb);
    dessiner_mot();
    k_bouton(B_RECORD, MARGE, BOUTONS_Y, BOUTON_L, 24, U.etat == ETAT_PREND ? "STOP" : "RECORD A TAKE",
             !nb || U.etat == ETAT_TRAITE ? BOUTON_POINTILLE : BOUTON_PLEIN);
    k_bouton(B_REMOVE, MARGE + LARGE - BOUTON_L, BOUTONS_Y, BOUTON_L, 24, repos ? "REMOVE" : "CANCEL",
             repos ? nb > 1 ? BOUTON_CONTOUR : BOUTON_POINTILLE : BOUTON_CONTOUR);
}

// Ce que dit l'écran du haut : la prise, tant que la croix n'est pas sur une case.
static void dire(void)
{
    static bool disait;
    prise_vue_t v;
    bool dit = !feuille_ouverte() && page_focus() < 0 && prises_vue(prises_choisie(), &v);
    if (dit)
    {
        char nom[40], note[8], fin[20];
        snprintf(nom, sizeof(nom), "TAKE %d OF %d", prises_choisie() + 1, prises_nb(son()));
        texte_note(v.racine, note);
        snprintf(fin, sizeof(fin), "%s%d c", v.centiemes < 0 ? "–" : "+", abs(v.centiemes));
        if (U.etat == ETAT_REPOS)
            haut_dire(nom, note, fin, "Left, right: another.", "A: record one more.", "Down: the layout.", -1);
        else
            haut_dire("RECORD", "...", "", "Sing or hit. Stop when", "it is done: it joins", "the others.", -1);
    }
    else if (disait)
        haut_taire();
    disait = dit;
}

// ---------------------------------------------------------------------------
// Les gestes

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_ONGLET && U.etat == ETAT_REPOS)
    {
        if (s->phase == STYLET_POSE)
        {
            page_focus_lever();
            choisir(s->id, true);
        }
        else if (s->phase == STYLET_LEVE)
            taire();
    }
    else if (k_appui(s, CIBLE_BOUTON, B_RECORD))
    {
        if (U.etat == ETAT_PREND)
            finir();
        else if (U.etat == ETAT_REPOS)
            enregistrer();
    }
    else if (k_appui(s, CIBLE_BOUTON, B_REMOVE))
    {
        if (U.etat != ETAT_REPOS)
            abandonner("");
        else
            demander_a_oter();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    const uint32_t croix = appuyees & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (U.etat != ETAT_REPOS)
    {
        // Pendant la prise, A arrête (le bouton plein), B abandonne.
        if (appuyees & KEY_B)
            abandonner("");
        return croix | (appuyees & KEY_B);
    }
    if (!croix || (tenues & KEY_A))
        return 0;
    const int nb = prises_nb(son());
    if (page_focus() >= 0)
    {
        if (!(croix & KEY_UP))
            return 0;
        page_focus_lever();
        return croix;
    }
    if (nb > 1 && (croix & (KEY_LEFT | KEY_RIGHT)))
        choisir((prises_choisie() + (croix & KEY_RIGHT ? 1 : nb - 1)) % nb, false);
    else if (croix & KEY_DOWN)
        page_focus_poser(0);
    return croix;
}

static void tache(void)
{
    if (U.etat == ETAT_PREND)
    {
        // Le bouton de lecture : la phrase ne s'entendrait pas, et elle
        // reprendrait toute seule au retour du son.
        if (phrase_joue())
        {
            phrase_arreter();
            labo_silence();
        }
        micro_avancer();
        if (!U.arme && capture_prete(micro_capture()))
        {
            U.arme = true;
            micro_prendre(U.tampon, longueur(), DEPART_SON);
        }
        if (micro_capture()->etat == CAPTURE_FINIE)
            finir();
    }
    else if (U.etat == ETAT_TRAITE && !prise_avancer(&prise))
        traitee();
    vue_prise_tete(prise_tete());
    dire();
}

static void ouvrir(void)
{
    // Record a pu montrer une autre prise, qu'on n'a pas gardée.
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, nb, NULL);
    U.etat = ETAT_REPOS;
    U.note = -1;
    U.mot = "";
    poser_cases(true);
    page_focus_lever();             // A enregistre
}

static void fermer(void)
{
    taire();
    if (U.etat != ETAT_REPOS)
        abandonner("");
}

static const page_t PAGE_ =
{
    .nom = "synth_rec_prises",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TAKES",
    .tour = 4,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .quoi = { "Up to sixteen takes,", "spread by pitch", "or one on each key." },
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
