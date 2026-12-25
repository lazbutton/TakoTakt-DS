// TakoTakt Lab : l'essai de la page TOOLS (fiche E17), sur la fausse DS, puis sur
// une machine forte : chaque outil de la page à la prise récrite, et retour par
// HISTORY. Les prises sont fabriquées ici : une boucle à 128 (grosse caisse et
// charleston, deux mesures), et un son tenu entre deux silences qui soufflent.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "modele/historique.h"
#include "modele/outils_temps.h"
#include "modele/prise_cuite.h"

enum { B_STRETCH, B_PITCH, B_CLEAN, B_FIT, B_MOITIE, B_DOUBLE };
#define PAGE_OUTILS "synth_rec_outils"
#define FREQ 32728u
#define BOUCLE_NB (FREQ * 15u / 4u)     // huit temps à 128 : 3,75 s

static uint32_t graine = 1;

static int bruit(int force)
{
    graine = graine * 1103515245u + 12345u;
    return (int)((graine >> 16) % (unsigned)(2 * force + 1)) - force;
}

static void boucle(int16_t *p)
{
    const double temps = FREQ * 60.0 / 128.0;
    for (uint32_t i = 0; i < BOUCLE_NB; i++)
    {
        const double t = fmod(i, temps) / FREQ, demi = fmod(i + temps / 2, temps) / FREQ;
        const double v = 20000.0 * exp(-t / 0.08) * sin(2 * M_PI * 70.0 * t) + bruit(5000) * exp(-demi / 0.02);
        p[i] = (int16_t)v;
    }
}

static void tenu(int16_t *p, uint32_t nb)
{
    for (uint32_t i = 0; i < nb; i++)
    {
        const bool son = i > nb / 4 && i < 3 * nb / 4;
        p[i] = (int16_t)((son ? 9000.0 * sin(2 * M_PI * 440.0 * i / FREQ) : 0.0) + bruit(250));
    }
}

// « Take 1 », gardée : ces échantillons, et le son tel que le départ le verra.
static void poser(const int16_t *pcm, uint32_t nb, int debut, int fin, int reprise)
{
    int16_t *place = prise_neuve(nb);
    VERIFIER(place != NULL, "pas de place pour %u trames", (unsigned)nb);
    if (!place)
        return;
    memcpy(place, pcm, nb * sizeof(int16_t));
    prise_posee(nb);
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "Take 1");
    s.source = SOURCE_PRISE;
    s.prise_trames = nb;
    son_ecrire(&s, R_REC_END, fin);
    son_ecrire(&s, R_REC_START, debut);
    son_ecrire(&s, R_REC_LOOP_AT, reprise);
    son_borner(&s);
    son_charger(&s, "Take 1 kept");
}

// La prise gardée est-elle celle-ci, à la trame près ?
static bool gardee_est(const int16_t *pcm, uint32_t nb)
{
    uint32_t n;
    const int16_t *p = prise_gardee(&n);
    return p && n == nb && !memcmp(p, pcm, nb * sizeof(int16_t));
}

static int16_t *copie(uint32_t *nb)
{
    const int16_t *p = prise_gardee(nb);
    int16_t *c = malloc(*nb * sizeof(int16_t));
    memcpy(c, p, *nb * sizeof(int16_t));
    return c;
}

// Le battement cherché : FIT a sa cible.
static bool attendre_fit(void)
{
    for (int i = 0; i < 2000 && !banc_presente(CIBLE_BOUTON, B_FIT); i++)
        banc_attendre(1);
    return banc_presente(CIBLE_BOUTON, B_FIT);
}

// Toucher un outil et attendre sa ligne d'historique.
static bool outil(int bouton)
{
    const int lignes = historique_nb_lignes();
    if (!banc_toucher(CIBLE_BOUTON, bouton))
        return false;
    for (int i = 0; i < 3000 && historique_nb_lignes() == lignes; i++)
        banc_attendre(1);
    banc_attendre(2);
    return historique_nb_lignes() == lignes + 1;
}

// La page HISTORY, la ligne touchée, et de retour aux outils.
static void revenir(int rangee)
{
    VERIFIER(banc_ouvrir("sound_history"), "HISTORY ne s'ouvre pas");
    banc_toucher(CIBLE_LIGNE, rangee);
    banc_attendre(2);
}

static void ligne_est(int rangee, const char *voulu)
{
    char quoi[HISTORIQUE_TEXTE];
    const char *ou;
    historique_ligne(rangee, quoi, &ou);
    VERIFIER(!strcmp(quoi, voulu) && !strcmp(ou, "TOOLS"), "la ligne %d : « %s » sous « %s », voulu « %s »", rangee, quoi, ou,
             voulu);
}

static uint32_t milli_bpm(void)
{
    uint32_t m;
    uint16_t t;
    prise_tempo(&m, &t);
    return m;
}

static int temps_poses(void)
{
    uint32_t m;
    uint16_t t;
    prise_tempo(&m, &t);
    return t;
}

static void essai_ds(const int16_t *son_boucle)
{
    banc_titre("TOOLS sur la DS : rien à toucher, la prise ne bouge pas");
    banc_demarrer();
    const uint32_t nb = prise_freq() * 2;
    poser(son_boucle, nb, 0, 10000, 0);
    VERIFIER(banc_ouvrir(PAGE_OUTILS), "la page ne s'ouvre pas");
    son_regler(R_TOOL_STRETCH, 150);
    son_regler(R_TOOL_PITCH, 3);
    banc_attendre(20);
    for (int b = B_STRETCH; b <= B_DOUBLE; b++)
        VERIFIER(!banc_presente(CIBLE_BOUTON, b), "sur la DS, le bouton %d se touche", b);
    page_focus_poser(0);
    banc_touche(KEY_A);
    banc_attendre(10);
    VERIFIER(gardee_est(son_boucle, nb) && historique_nb_lignes() == 2, "sur la DS, la prise a changé");
    banc_capture("Synth-Rec-Tools-DS");
}

static void essai_stretch(const int16_t *son_boucle)
{
    banc_titre("STRETCH : la prise récrite, ses places et son tempo suivent ; HISTORY et X la remettent");
    banc_demarrer();
    labo_puissance(true);
    poser(son_boucle, BOUCLE_NB, 50, 300, 100);
    prise_tempo_poser(128000, 8);
    VERIFIER(banc_ouvrir(PAGE_OUTILS) && attendre_fit(), "la page, et son battement");
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_STRETCH) && !banc_presente(CIBLE_BOUTON, B_PITCH), "à 100 %% et 0, rien à faire");
    banc_capture("Synth-Rec-Tools");
    son_regler(R_TOOL_STRETCH, 150);
    banc_attendre(2);
    VERIFIER(outil(B_STRETCH), "STRETCH ne finit pas");
    const uint32_t long_ = (uint32_t)(((uint64_t)BOUCLE_NB * 150 + 50) / 100);
    VERIFIER(son()->prise_trames == long_ && prise_de(son()) && prise_cuite(), "%u trames, voulu %u", (unsigned)son()->prise_trames,
             (unsigned)long_);
    VERIFIER(abs(son_valeur(R_REC_START) - 75) <= 1 && abs(son_valeur(R_REC_END) - 450) <= 1
                 && abs(son_valeur(R_REC_LOOP_AT) - 150) <= 1,
             "les places : %d, %d, %d", son_valeur(R_REC_START), son_valeur(R_REC_END), son_valeur(R_REC_LOOP_AT));
    VERIFIER(milli_bpm() == 85333 && temps_poses() == 8, "le tempo : %u, %d temps", (unsigned)milli_bpm(), temps_poses());
    VERIFIER(son_modifie(), "la prise récrite ne marque pas le son");
    ligne_est(1, "STRETCH 150 %");
    uint32_t nb_long;
    int16_t *etiree = copie(&nb_long);

    revenir(1);
    VERIFIER(gardee_est(son_boucle, BOUCLE_NB) && son()->prise_trames == BOUCLE_NB, "HISTORY ne remet pas la prise");
    VERIFIER(son_valeur(R_REC_START) == 50 && son_valeur(R_REC_END) == 300 && son_valeur(R_REC_LOOP_AT) == 100,
             "les places revenues : %d, %d, %d", son_valeur(R_REC_START), son_valeur(R_REC_END), son_valeur(R_REC_LOOP_AT));
    VERIFIER(milli_bpm() == 128000 && temps_poses() == 8, "le tempo revenu : %u", (unsigned)milli_bpm());
    VERIFIER(!son_modifie() && prise_cuite(), "revenu au départ, le son reste marqué");

    revenir(0);
    VERIFIER(gardee_est(etiree, nb_long) && milli_bpm() == 85333 && son_modifie(), "NOW ne remet pas la prise étirée");

    banc_titre("X tenu : la prise du départ, puis de nouveau la sienne");
    banc_ouvrir(PAGE_OUTILS);
    banc_tenir(KEY_X, 3);
    VERIFIER(gardee_est(son_boucle, BOUCLE_NB) && son()->prise_trames == nb_long && son_modifie(),
             "X tenu : la prise du départ, le son en cours inchangé");
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_STRETCH), "X tenu, un outil se lance");
    banc_attendre(3);
    VERIFIER(gardee_est(etiree, nb_long) && prise_de(son()) && prise_cuite() && milli_bpm() == 85333, "X lâché : la prise étirée");
    free(etiree);
}

static void essai_pitch_et_clean(void)
{
    banc_titre("PITCH : la même touche sonne plus haut, ROOT ne suit pas ; CLEAN : même longueur, rien à reposer");
    banc_demarrer();
    labo_puissance(true);
    const uint32_t nb = 2 * FREQ;
    static int16_t son_tenu[2 * FREQ];
    tenu(son_tenu, nb);
    poser(son_tenu, nb, 20, 180, 60);
    VERIFIER(banc_ouvrir(PAGE_OUTILS), "la page");
    const int racine = son_valeur(R_REC_ROOT);
    son_regler(R_TOOL_PITCH, 3);
    banc_attendre(2);
    VERIFIER(outil(B_PITCH), "PITCH ne finit pas");
    VERIFIER(son()->prise_trames == nb && !gardee_est(son_tenu, nb) && son_valeur(R_REC_ROOT) == racine,
             "PITCH : %u trames, ROOT %d, était %d", (unsigned)son()->prise_trames, son_valeur(R_REC_ROOT), racine);
    VERIFIER(son_valeur(R_REC_START) == 20 && son_valeur(R_REC_END) == 180 && son_valeur(R_REC_LOOP_AT) == 60,
             "PITCH a bougé les places");
    ligne_est(1, "PITCH +3");
    uint32_t n;
    int16_t *haute = copie(&n);

    VERIFIER(outil(B_CLEAN), "CLEAN ne finit pas");
    VERIFIER(son()->prise_trames == nb && !gardee_est(haute, n) && son_valeur(R_REC_ROOT) == racine
                 && son_valeur(R_REC_END) == 180,
             "CLEAN : %u trames, ROOT %d", (unsigned)son()->prise_trames, son_valeur(R_REC_ROOT));
    ligne_est(1, "CLEAN 50");
    revenir(1);
    VERIFIER(gardee_est(haute, n) && son_valeur(R_REC_ROOT) == racine, "avant CLEAN : la prise transposée");
    revenir(2);
    VERIFIER(gardee_est(son_tenu, nb) && son_valeur(R_REC_ROOT) == racine && !son_modifie(), "avant PITCH : la prise du départ");
    free(haute);

    banc_titre("une prise nettoyée seule : la question avant de la perdre la compte");
    poser(son_tenu, nb, 0, 10000, 0);
    VERIFIER(banc_ouvrir(PAGE_OUTILS) && outil(B_CLEAN), "CLEAN");
    char noms[64];
    const int perdus = historique_a_perdre(noms, sizeof(noms), 33);
    VERIFIER(perdus == 1 && !strcmp(noms, "Take."), "à perdre : %d « %s »", perdus, noms);
    // Enregistrée : plus rien ; revenir avant : de nouveau quelque chose.
    son_marquer(false);
    VERIFIER(historique_a_perdre(noms, sizeof(noms), 33) == 0, "enregistrée, encore à perdre");
    revenir(1);
    VERIFIER(son_modifie() && historique_a_perdre(noms, sizeof(noms), 33) == 1, "revenu avant CLEAN, enregistré : rien à perdre");
}

static void essai_fit(const int16_t *son_boucle)
{
    banc_titre("FIT TO TEMPO : la boucle sur des mesures entières du tempo de PLAY, et son « TEMP »");
    banc_demarrer();
    labo_puissance(true);
    poser(son_boucle, BOUCLE_NB, 0, 10000, 0);
    son_regler(R_PLAY_TEMPO, 96);
    son_regler(R_REC_LOOP, REC_LOOP_OFF);
    VERIFIER(banc_ouvrir(PAGE_OUTILS) && attendre_fit(), "la page, et son battement");
    VERIFIER(son_valeur(R_TOOL_BARS) == 1 && milli_bpm() == 0, "huit temps : 2 mesures (%d)", son_valeur(R_TOOL_BARS));
    // Comptée à la moitié : quatre temps, une mesure ; puis de nouveau au double.
    VERIFIER(banc_toucher(CIBLE_BOUTON, B_MOITIE), "/2");
    banc_attendre(2);
    VERIFIER(son_valeur(R_TOOL_BARS) == 0 && !banc_presente(CIBLE_BOUTON, B_MOITIE), "/2 : %d mesures", son_valeur(R_TOOL_BARS));
    banc_toucher(CIBLE_BOUTON, B_DOUBLE);
    banc_attendre(2);
    VERIFIER(son_valeur(R_TOOL_BARS) == 1, "×2 : %d mesures", son_valeur(R_TOOL_BARS));
    // Plus de mesures qu'elle n'en a : FIT attend.
    son_regler(R_TOOL_BARS, 2);
    banc_attendre(2);
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_FIT), "quatre mesures d'une boucle de deux");
    son_regler(R_TOOL_BARS, 1);
    banc_attendre(2);
    // A sur la case TEMPO presse le bouton plein : FIT.
    const int lignes = historique_nb_lignes();
    page_focus_poser(5);
    banc_touche(KEY_A);
    for (int i = 0; i < 3000 && historique_nb_lignes() == lignes; i++)
        banc_attendre(1);
    banc_attendre(2);
    const uint32_t voulu = temps_trames(8, 96.0f, FREQ);
    VERIFIER(son()->prise_trames == voulu, "FIT : %u trames, voulu %u", (unsigned)son()->prise_trames, (unsigned)voulu);
    VERIFIER(son_valeur(R_REC_START) == 0 && son_valeur(R_REC_END) == 500 && son_valeur(R_REC_LOOP_AT) == 0
                 && son_valeur(R_REC_LOOP) == REC_LOOP_ON,
             "la boucle entière : %d, %d, %d, LOOP %d", son_valeur(R_REC_START), son_valeur(R_REC_END),
             son_valeur(R_REC_LOOP_AT), son_valeur(R_REC_LOOP));
    VERIFIER(milli_bpm() == 96000 && temps_poses() == 8, "TEMP : %u, %d temps", (unsigned)milli_bpm(), temps_poses());
    ligne_est(1, "FIT 2 BARS AT 96");
    revenir(1);
    VERIFIER(gardee_est(son_boucle, BOUCLE_NB) && milli_bpm() == 0 && son_valeur(R_REC_LOOP) == REC_LOOP_OFF,
             "HISTORY ne remet pas la boucle d'avant");
}

static void essai_abandon_et_plafond(void)
{
    banc_titre("CANCEL, ou la page quittée : rien n'est récrit");
    banc_demarrer();
    labo_puissance(true);
    const uint32_t nb = 50 * FREQ;          // assez long pour l'arrêter en route
    int16_t *longue = malloc(nb * sizeof(int16_t));
    tenu(longue, nb);
    poser(longue, nb, 0, 10000, 0);
    son_regler(R_TOOL_PITCH, 12);
    VERIFIER(banc_ouvrir(PAGE_OUTILS) && banc_toucher(CIBLE_BOUTON, B_PITCH), "PITCH part");
    banc_attendre(1);
    banc_capture("Synth-Rec-Tools-Running");
    VERIFIER(banc_presente(CIBLE_BOUTON, B_PITCH) && !banc_presente(CIBLE_BOUTON, B_CLEAN), "en marche : CANCEL seul");
    banc_toucher(CIBLE_BOUTON, B_PITCH);
    banc_attendre(300);
    VERIFIER(gardee_est(longue, nb) && historique_nb_lignes() == 2, "CANCEL n'a pas arrêté PITCH");
    banc_toucher(CIBLE_BOUTON, B_PITCH);
    banc_attendre(1);
    banc_ouvrir("synth_rec");
    banc_attendre(300);
    VERIFIER(gardee_est(longue, nb) && historique_nb_lignes() == 2, "la page quittée, PITCH a fini");
    free(longue);

    banc_titre("plus d'outils que de prises gardées : les plus vieilles lignes s'en vont, le départ reste");
    static int16_t son_tenu[FREQ];
    tenu(son_tenu, FREQ);
    poser(son_tenu, FREQ, 0, 10000, 0);
    VERIFIER(banc_ouvrir(PAGE_OUTILS), "la page");
    int16_t *apres[HISTORIQUE_PRISES + 3];
    uint32_t n;
    for (int i = 0; i < HISTORIQUE_PRISES + 3; i++)
    {
        son_regler(R_TOOL_PITCH, i & 1 ? -1 : 1);
        banc_attendre(2);
        VERIFIER(banc_toucher(CIBLE_BOUTON, B_PITCH), "PITCH %d", i);
        const uint32_t v = prise_version();
        for (int k = 0; k < 3000 && prise_version() == v; k++)
            banc_attendre(1);
        banc_attendre(2);
        apres[i] = copie(&n);
    }
    // Now, huit outils, le départ.
    VERIFIER(historique_nb_lignes() == HISTORIQUE_PRISES + 2, "%d lignes", historique_nb_lignes());
    VERIFIER(historique_revenir(HISTORIQUE_PRISES) && gardee_est(apres[2], n), "la plus vieille ligne : la prise après le 3e outil");
    VERIFIER(historique_revenir(1) && gardee_est(apres[HISTORIQUE_PRISES + 1], n), "l'avant-dernière");
    VERIFIER(historique_revenir(HISTORIQUE_PRISES + 1) && gardee_est(son_tenu, FREQ), "le départ");
    VERIFIER(historique_revenir(0) && gardee_est(apres[HISTORIQUE_PRISES + 2], n), "Now");
    // Un outil après un retour : ce qui suivait n'existe plus.
    historique_revenir(HISTORIQUE_PRISES);
    banc_ouvrir(PAGE_OUTILS);
    VERIFIER(outil(B_CLEAN) == false && historique_nb_lignes() == 3, "après un retour : %d lignes", historique_nb_lignes());
    VERIFIER(historique_revenir(1) && gardee_est(apres[2], n), "avant CLEAN : la prise où l'on était revenu");
    for (int i = 0; i < HISTORIQUE_PRISES + 3; i++)
        free(apres[i]);
}

static void essai(void)
{
    static int16_t son_boucle[BOUCLE_NB];
    boucle(son_boucle);
    essai_ds(son_boucle);
    essai_stretch(son_boucle);
    essai_pitch_et_clean();
    essai_fit(son_boucle);
    essai_abandon_et_plafond();
}

ESSAI_PAGE("synth_rec_outils", essai)
