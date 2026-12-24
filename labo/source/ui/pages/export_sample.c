// TakoTakt Lab : la page export_sample (fiche L21).
//
// Planches : Export-Settings, Export-Too-Big, Export-Render, Export-Listen. Une
// seule page, trois états :
//  - les réglages : le clavier de C0 à C5 (LOW et HIGH qu'on tire), sept cases,
//    le poids et le temps ; RENDER, en pointillés quand c'est trop lourd ou
//    qu'il n'y a rien à rendre (un patch, une prise que rien ne pousse) ;
//  - le rendu : zone par zone, CANCEL (ou B). Quitter la page l'annule ;
//  - l'écoute : THE LAB contre THE SAMPLE (X échange), RENDER AGAIN (ou B),
//    SAVE (ou A). La phrase repart à chaque entrée.
// Pendant le rendu et l'écoute, les cases sont vides (R_AUCUN) : le socle n'en
// dessine ni n'en règle aucune.
//
// Quitter l'écoute rend au direct le son en cours et son niveau. RENDER AGAIN
// oublie le rendu avant de laisser régler. Quitter la page le garde : la page
// Save l'enregistre et revenir ici rouvre l'écoute, tant que le son est le même
// (export_rendu_valable) ; s'il a changé, il est oublié en revenant.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/sample.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/effets.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"
#include "ui/pages/export.h"

enum { ETAT_REGLAGES, ETAT_RENDU, ETAT_ECOUTE };
enum { BOUTON_RENDRE = 1, BOUTON_ANNULER, BOUTON_LAB, BOUTON_SAMPLE, BOUTON_ENCORE, BOUTON_ENREGISTRER };
enum { POIGNEE_BAS, POIGNEE_HAUT };
#define NB_CASES 7
#define CASE_LOW 0
#define CASE_HIGH 1
#define CASE_ZONES 2

// Le clavier : C0 à C5, 36 blanches sur 240.
#define NOTE_BAS 24
#define NOTE_HAUT 84
#define NB_BLANCHES 36
#define CLAVIER_Y 34
#define CLAVIER_H 24
#define BARRE_ETENDUE_Y 29

static const int16_t REGLAGES_PAGE[NB_CASES] =
{
    R_EXPORT_LOW, R_EXPORT_HIGH, R_EXPORT_ZONES, R_EXPORT_HEAD, R_EXPORT_LOOP, R_EXPORT_STEREO, R_EXPORT_RATE,
};
static int16_t CASES[NB_CASES];     // les mêmes, ou vides pendant le rendu et l'écoute

static struct
{
    uint8_t etat;
    bool echantillon;       // on écoute le sample (sinon le Lab)
    bool jouait;            // la phrase jouait avant : elle continuera après l'écoute
    bool refus;             // le rendu n'a pas pu commencer (la mémoire)
    bool glisse;            // le carré tenu a bougé
    uint32_t estime_de;     // l'empreinte de l'estimation du temps
    int estime;             // secondes
    int lfo;                // millièmes
} E;

// Le son du dernier rendu lancé d'ici : il survit à la page. Un rendu que
// cette page n'a pas lancé, elle n'y touche pas.
static uint32_t rendu_empreinte, rendu_prise;
static bool rendu_d_ici;

// ---------------------------------------------------------------------------
// Le son rendu est-il toujours le son en cours ?

// Ce qui change le sample (ou le patch qui l'accompagne) : le patch, la source,
// les réglages de REC, de PUSH et d'EXPORT, la vélocité. Pas le nom ; de PLAY,
// rien d'autre.
static uint32_t empreinte_son(void)
{
    const son_t *s = son();
    uint32_t h = sig(1, s->source);
    for (int i = 0; i < NB_PARAMS; i++)
        h = sig(h, s->patch.p[i]);
    for (int id = NB_PARAMS; id < R_MICRO_LENGTH; id++)
        if (id < R_PLAY_PHRASE || id > R_PLAY_HOLD || id == R_PLAY_VELOCITY)
            h = sig(h, (uint32_t)son_lire(s, id));
    return sig(h, s->prise_trames);
}

// Les échantillons de la prise gardée : une autre prise aux mêmes réglages.
static uint32_t empreinte_prise(void)
{
    if (son()->source != SOURCE_PRISE)
        return 0;
    uint32_t nb = 0, h = 7;
    const int16_t *p = prise_gardee(&nb);
    for (uint32_t i = 0; p && i < nb; i++)
        h = h * 31u + (uint16_t)p[i];
    return h;
}

bool export_rendu_valable(void)
{
    return rendu()->etat == RENDU_FINI && empreinte_son() == rendu_empreinte && empreinte_prise() == rendu_prise;
}

// ---------------------------------------------------------------------------
// Les états

static void cases_montrer(bool montrer)
{
    for (int i = 0; i < NB_CASES; i++)
        CASES[i] = montrer ? REGLAGES_PAGE[i] : (int16_t)R_AUCUN;
}

static bool niveau_auto(void)
{
    return son_valeur(R_TONE_ON) && son_valeur(R_TONE_LEVEL) == TONE_AUTO;
}

// Faire entendre le sample (lu par le synthé, avec son patch neutre) ou le Lab,
// au même niveau (labo/LISEZMOI.md, « Le rendu » ; la note de L22).
static void ecouter(bool echantillon)
{
    E.echantillon = echantillon;
    // Le gain d'abord : il repose les effets d'après le son en cours.
    labo_gain_auto(niveau_auto() ? rendu_gain() : 4096);
    if (echantillon && rendu_sample() && rendu_patch())
    {
        son_t s;
        son_init(&s);
        s.patch = *rendu_patch();
        son_ecrire(&s, R_PLAY_TEMPO, son_valeur(R_PLAY_TEMPO));     // l'écho suit le même tempo
        labo_son(&s);
        labo_sample(rendu_sample());
    }
    else
    {
        labo_son(son());
    }
}

static void ecoute_entrer(void)
{
    E.etat = ETAT_ECOUTE;
    cases_montrer(false);
    haut_vue("rendu");
    ecouter(true);
    phrase_arreter();
    phrase_lancer();
}

// Le direct retrouve le son en cours et son niveau. Le rendu reste.
static void ecoute_quitter(void)
{
    labo_gain_auto(4096);
    labo_son(son());
    if (!E.jouait)
        phrase_arreter();
}

static void reglages_entrer(void)
{
    E.etat = ETAT_REGLAGES;
    cases_montrer(true);
    haut_vue("zones");
}

static void rendre(void)
{
    E.jouait = phrase_joue();
    phrase_arreter();
    rendu_empreinte = empreinte_son();
    rendu_prise = empreinte_prise();
    E.refus = !rendu_commencer(son());
    rendu_d_ici = !E.refus;
    if (E.refus)
    {
        if (E.jouait)
            phrase_lancer();
        return;
    }
    E.etat = ETAT_RENDU;
    cases_montrer(false);
    haut_vue("rendu");
}

static void annuler(void)
{
    rendu_annuler();
    reglages_entrer();
    if (E.jouait)
        phrase_lancer();
}

static void ouvrir(void)
{
    memset(&E, 0, sizeof(E));
    E.lfo = 1000;
    if (export_rendu_valable())
    {
        E.jouait = phrase_joue();
        ecoute_entrer();
        return;
    }
    // Un rendu d'un son d'avant : il ne sert plus.
    if (rendu_d_ici && rendu()->etat == RENDU_FINI)
        rendu_oublier();
    reglages_entrer();
}

static void fermer(void)
{
    if (E.etat == ETAT_RENDU)
        annuler();
    else if (E.etat == ETAT_ECOUTE)
        ecoute_quitter();
    E.etat = ETAT_REGLAGES;
    cases_montrer(true);
}

// ---------------------------------------------------------------------------
// Ce qu'on dit

static bool trop_lourd(void)
{
    return son_forme(son()) == FORME_SAMPLE && son_nb_pousses(son()) && son_poids(son()) > SAMPLES_MAX;
}

static bool a_rendre(void)
{
    return son_forme(son()) == FORME_SAMPLE && son_nb_pousses(son());
}

// « 1 309 » de 1 309 440 octets, en milliers.
static void milliers(uint32_t octets, char buf[12])
{
    if (octets < 1000000)
        snprintf(buf, 12, "%u", (unsigned)(octets / 1000));
    else
        snprintf(buf, 12, "%u %03u", (unsigned)(octets / 1000000), (unsigned)(octets / 1000 % 1000));
}

// En milliers, comme les poids (coupés, pas arrondis) ; au moins 1.
static unsigned depassement_k(void)
{
    uint32_t k = (son_poids(son()) - SAMPLES_MAX) / 1000;
    return (unsigned)(k ? k : 1);
}

// L'écran du haut pendant les réglages : la case tenue (le socle), sauf le
// poids quand il dépasse, et les notes rendues sous ZONES.
static void dire_reglages(void)
{
    // Le stylet règle : la case, avec « Was … ».
    if (k_stylet() && son_geste_en_cours())
    {
        haut_taire();
        return;
    }
    if (trop_lourd())
    {
        char valeur[12], sur[40], conseil[40];
        milliers(son_poids(son()), valeur);
        snprintf(sur, sizeof(sur), "%u K over the budget.", depassement_k());
        snprintf(conseil, sizeof(conseil), "%s, fewer zones or",
                 son_valeur(R_EXPORT_STEREO) ? "Mono" : son_valeur(R_EXPORT_RATE) ? "16 k" : "Shorter head");
        haut_dire("SIZE", valeur, "K", sur, conseil, "a shorter loop.", 1000);
        return;
    }
    int n = loi_zones(son_valeur(R_EXPORT_ZONES));
    if (page_focus() == CASE_ZONES && n <= 4)
    {
        char valeur[12], notes[40] = "zone:";
        snprintf(valeur, sizeof(valeur), "%d", n);
        for (int z = 0; z < n; z++)
        {
            char nom[8];
            texte_note(rendu_note_zone(son(), z), nom);
            snprintf(notes + strlen(notes), sizeof(notes) - strlen(notes), " %s%s", nom, z + 1 < n ? "," : ".");
        }
        haut_dire("ZONES", valeur, "", "One note rendered a", notes, "The rest: transposed.",
                  (son_valeur(R_EXPORT_ZONES) + 1) * 1000 / 6);
        return;
    }
    haut_taire();
}

static void dire_rendu(void)
{
    const son_t *s = son();
    char valeur[8], voix[40];
    snprintf(valeur, sizeof(valeur), "%d", rendu()->reste_s);
    int n = son_valeur(R_STACK_ON) ? son_valeur(R_STACK_VOICES) : s->patch.p[P_UNISSON] + 1;
    static const char *const SALLES[] = { "a room", "a hall", "a plate", "a cloud" };
    if (son_valeur(R_SPACE_ON))
        snprintf(voix, sizeof(voix), "%d voice%s and %s:", n, n > 1 ? "s" : "", SALLES[son_valeur(R_SPACE_TYPE) & 3]);
    else
        snprintf(voix, sizeof(voix), "%d voice%s:", n, n > 1 ? "s" : "");
    // Plus lent que la musique : le calcul prend plus que ce qu'il rend.
    int rendues_ms = (loi_tete_ms(son_valeur(R_EXPORT_HEAD)) + loi_boucle_ms(son_valeur(R_EXPORT_LOOP)))
                     * loi_zones(son_valeur(R_EXPORT_ZONES));
    haut_dire("TIME LEFT", valeur, "s", voix, E.estime * 1000 > rendues_ms ? "slower than the music."
                                                                          : "faster than the music.", NULL, -1);
}

// Le temps et la vitesse du LFO : un compte, refait quand le son change.
static void estimer(void)
{
    uint32_t h = empreinte_son();
    if (h == E.estime_de)
        return;
    E.estime_de = h;
    E.estime = a_rendre() ? rendu_duree_s(son()) : 0;
    E.lfo = a_rendre() ? rendu_lfo(son()) : 1000;
}

static void tache(void)
{
    switch (E.etat)
    {
        case ETAT_REGLAGES:
            estimer();
            dire_reglages();
            break;
        case ETAT_RENDU:
            rendu_avancer();
            if (rendu()->etat == RENDU_FINI)
                ecoute_entrer();
            else if (rendu()->etat != RENDU_EN_COURS)
                reglages_entrer();
            else
                dire_rendu();
            break;
        default:
            break;
    }
    if (E.etat == ETAT_ECOUTE)
        haut_dire("LISTENING TO", E.echantillon ? "The sample" : "The Lab", "", "X swaps the two while",
                  "the phrase plays.", NULL, -1);
}

// ---------------------------------------------------------------------------
// Les réglages

static int blanche(int note)    // son rang parmi les blanches ; une noire : celle d'avant elle
{
    static const uint8_t RANG[12] = { 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6 };
    note = borner(note, NOTE_BAS, NOTE_HAUT) - NOTE_BAS;
    return note / 12 * 7 + RANG[note % 12];
}

static bool noire(int note)
{
    return 0x54A >> (note % 12) & 1;
}

// Les bords d'une touche, en pixels de l'écran.
static int gauche(int note)
{
    return MARGE + (blanche(note) * LARGE * 16 + (noire(note) ? LARGE * 11 : 0)) / NB_BLANCHES / 16;
}

static int droite(int note)
{
    return noire(note) ? gauche(note) + 4 : MARGE + (blanche(note) + 1) * LARGE / NB_BLANCHES;
}

static void dessiner_clavier(void)
{
    int bas = son_valeur(R_EXPORT_LOW), haut = son_valeur(R_EXPORT_HIGH), n = loi_zones(son_valeur(R_EXPORT_ZONES));
    int x0 = gauche(bas), x1 = droite(haut);
    bool plein_haut = page_focus() == CASE_HIGH || k_tenu(CIBLE_POIGNEE, POIGNEE_HAUT);
    uint32_t g = sig(sig(sig(1, (uint32_t)(bas * 256 + haut)), (uint32_t)n),
                     (uint32_t)(plein_haut + k_tenu(CIBLE_POIGNEE, POIGNEE_BAS) * 2 + k_tenu(CIBLE_POIGNEE, POIGNEE_HAUT) * 4));
    if (k_zone(K_CLE(1), g))
    {
        k_effacer(0, PAGE_Y, LARGEUR, 60 - PAGE_Y);
        d_cadre(MARGE, CLAVIER_Y, LARGE, CLAVIER_H, 0, K_FILET);
        for (int k = NOTE_BAS + 1; k <= NOTE_HAUT; k++)
            if (!noire(k))
                d_rect(gauche(k), CLAVIER_Y, 1, CLAVIER_H, K_FILET);
        for (int k = NOTE_BAS; k < NOTE_HAUT; k++)
            if (noire(k))
                d_rect(gauche(k), CLAVIER_Y, 4, 14, K_MARQUE);
        d_rect(x0, BARRE_ETENDUE_Y - 1, x1 - x0, 2, K_BLANC);
        for (int k = 1; k < n; k++)
        {
            int x = x0 + (x1 - x0) * k / n;
            k_tirets(x, CLAVIER_Y - 4, x, CLAVIER_Y + CLAVIER_H - 1, 2, 4, K_BLANC);
        }
        k_poignee(POIGNEE_BAS, x0, BARRE_ETENDUE_Y, !plein_haut);
        k_poignee(POIGNEE_HAUT, x1, BARRE_ETENDUE_Y, plein_haut);
    }
    k_poignee_cible(POIGNEE_BAS, x0, BARRE_ETENDUE_Y);
    k_poignee_cible(POIGNEE_HAUT, x1, BARRE_ETENDUE_Y);
}

// Les bouts du clavier, et, entre eux, le LFO quand la boucle change sa
// vitesse de plus de 5 %.
static void dessiner_bouts(void)
{
    char lfo[40] = "";
    if (E.lfo < 950 || E.lfo > 1050)
        snprintf(lfo, sizeof(lfo), "LFO %s%d %% TO CLOSE THE LOOP", E.lfo > 1000 ? "+" : "–",
                 ((E.lfo > 1000 ? E.lfo - 1000 : 1000 - E.lfo) + 5) / 10);
    if (!k_zone(K_CLE(2), sig_texte(2, lfo)))
        return;
    k_effacer(0, 60, LARGEUR, 12);
    k_texte(MARGE, 63, F_CAP, K_SECOND, "C0");
    k_texte_droite(MARGE + LARGE, 63, F_CAP, K_SECOND, "C5");
    k_texte_centre(MARGE, 63, LARGE, F_CAP, K_TEXTE, lfo);
}

// Le poids contre le plafond, et le temps du rendu.
static void dessiner_poids(void)
{
    uint32_t poids = son_poids(son());
    bool lourd = trop_lourd();
    char gauche_[40] = "", droite_[32] = "";
    int large = 0;
    if (!a_rendre())
    {
        snprintf(gauche_, sizeof(gauche_), son_forme(son()) == FORME_PATCH ? "A PATCH · NOTHING TO RENDER"
                                                                             : "THE TAKE GOES OUT AS IT IS");
    }
    else
    {
        char a[12], b[12];
        son_texte_poids(poids, a);
        son_texte_poids(SAMPLES_MAX, b);
        snprintf(gauche_, sizeof(gauche_), "%s OF %s", a, b);
        large = lourd ? LARGE : (int)((uint64_t)poids * LARGE / SAMPLES_MAX);
        if (lourd)
            snprintf(droite_, sizeof(droite_), "TOO BIG BY %u K", depassement_k());
        else if (E.refus)
            snprintf(droite_, sizeof(droite_), "NOT ENOUGH MEMORY");
        else
            snprintf(droite_, sizeof(droite_), "ABOUT %d S TO RENDER", E.estime);
    }
    int repere = lourd ? MARGE + (int)((uint64_t)SAMPLES_MAX * LARGE / poids) : 0;
    if (!k_zone(K_CLE(3), sig(sig(sig_texte(sig_texte(3, gauche_), droite_), (uint32_t)large), (uint32_t)repere)))
        return;
    k_effacer(0, 133, LARGEUR, 27);
    k_texte(MARGE, 137, F_CAP, lourd ? K_BLANC : K_TEXTE, gauche_);
    k_texte_droite(MARGE + LARGE, 137, F_CAP, lourd ? K_BLANC : K_SECOND, droite_);
    if (large)
    {
        k_filet(MARGE, 152, LARGE);
        d_rect(MARGE, 151, large, 3, K_BLANC);
        if (repere)
            d_rect(repere, 147, 1, 11, K_BLANC);
    }
}

// ---------------------------------------------------------------------------
// Le rendu

static void dessiner_rendu(void)
{
    const rendu_t *r = rendu();
    int n = r->nb_zones ? r->nb_zones : 1, zone = r->zone;
    char nom[8], ligne[48], compte[16];
    texte_note(r->note, nom);
    snprintf(compte, sizeof(compte), "%d of %d", zone + 1, n);
    snprintf(ligne, sizeof(ligne), "Zone %s: %s", nom,
             son()->patch.p[P_AS] == 0 ? "the sound, once." : "head, then the loop.");
    if (k_zone(K_CLE(20), sig_texte(sig_texte(4, compte), ligne)))
    {
        k_effacer(0, 28, LARGEUR, 78);
        k_texte(MARGE, 34, F_CAP, K_SECOND, "RENDERING");
        k_texte(MARGE, 48, F_GRANDE, K_BLANC, compte);
        k_texte(MARGE, 80, F_TEXTE, K_TEXTE, ligne);
        k_texte(MARGE, 93, F_TEXTE, K_SECOND, "The sound stops while the Lab computes.");
    }
    int fait = r->pour_mille * LARGE / 1000;
    if (k_zone(K_CLE(21), sig(sig(sig(5, (uint32_t)fait), (uint32_t)n), (uint32_t)zone)))
    {
        k_effacer(0, 108, LARGEUR, 26);
        k_filet(MARGE, 114, LARGE);
        d_rect(MARGE, 113, fait, 3, K_BLANC);
        for (int k = 1; k < n; k++)
            d_rect(MARGE + k * LARGE / n, 110, 1, 9, K_MARQUE);
        for (int k = 0; k < n; k++)
        {
            char z[8];
            texte_note(rendu_note_zone(son(), k), z);
            k_texte(MARGE + k * LARGE / n, 122, F_CAP, k == zone ? K_BLANC : K_SECOND, z);
        }
    }
    k_bouton(BOUTON_ANNULER, 188, 140, 60, 20, "CANCEL", BOUTON_CONTOUR);
}

// ---------------------------------------------------------------------------
// L'écoute

static void dessiner_choix(int id, int x, const char *nom, const char *sous, bool choisi)
{
    bool enfonce = k_tenu(CIBLE_BOUTON, id) && k_stylet()->dedans;
    k_cible(CIBLE_BOUTON, id, x, 42, 118, 34);
    if (!k_zone(K_CLE(30 + id), sig(sig_texte(6, nom), (uint32_t)(choisi * 2 + enfonce))))
        return;
    k_effacer(x, 42, 118, 34);
    d_cadre(x, 42, 118, 34, 2, choisi || enfonce ? K_BLANC : K_MARQUE);
    k_texte(x + 8, 49, F_FORTE, choisi ? K_BLANC : K_TEXTE, nom);
    k_texte(x + 8, 63, F_PETITE, K_SECOND, sous);
}

static void dessiner_ecoute(void)
{
    const sample_t *s = rendu_sample();
    if (k_zone(K_CLE(30), 7))
    {
        k_effacer(0, 28, LARGEUR, 14);
        k_texte(MARGE, 32, F_CAP, K_SECOND, "LISTEN TO");
    }
    dessiner_choix(BOUTON_LAB, MARGE, "THE LAB", "computed now", !E.echantillon);
    dessiner_choix(BOUTON_SAMPLE, MARGE + 122, "THE SAMPLE", "as TakoTakt DS plays", E.echantillon);

    char resume[64] = "", couture[48] = "";
    bool moins_fort = !niveau_auto() && rendu_gain() < 4096;
    if (s)
    {
        char poids[12], boucle[40] = "no loop";
        int zones = s->nb_zones;
        son_texte_poids(rendu()->octets, poids);
        if (s->zones[0].boucle)
        {
            int dixiemes = (int)(((uint64_t)s->zones[0].boucle * 10 + s->frequence / 2) / s->frequence);
            snprintf(boucle, sizeof(boucle), "loops at %d.%d s", dixiemes / 10, dixiemes % 10);
        }
        snprintf(resume, sizeof(resume), "%d zone%s · %s · %s", zones, zones > 1 ? "s" : "", poids, boucle);
        snprintf(couture, sizeof(couture), "%s",
                 rendu_couture() == COUTURE_FERMEE    ? "Seam checked: no click at the loop."
                 : rendu_couture() == COUTURE_FONDUE ? "Seam checked: crossfaded at the loop."
                                                     : "No loop: the sound ends by itself.");
    }
    if (k_zone(K_CLE(31), sig(sig_texte(sig_texte(8, resume), couture), moins_fort)))
    {
        k_effacer(0, 80, LARGEUR, 50);
        k_texte(MARGE, 86, F_CAP, K_SECOND, moins_fort ? "THE SAME CHORD, THE SAMPLE QUIETER"
                                                       : "THE SAME CHORD, THE SAME LEVEL");
        k_texte(MARGE, 100, F_TEXTE, K_TEXTE, resume);
        k_texte(MARGE, 114, F_TEXTE, K_SECOND, couture);
    }
    k_bouton(BOUTON_ENCORE, MARGE, 140, 84, 20, "RENDER AGAIN", BOUTON_CONTOUR);
    k_bouton(BOUTON_ENREGISTRER, 188, 140, 60, 20, "SAVE", BOUTON_PLEIN);
}

// ---------------------------------------------------------------------------
// La page

static void dessiner(void)
{
    if (E.etat == ETAT_RENDU)
    {
        dessiner_rendu();
        return;
    }
    if (E.etat == ETAT_ECOUTE)
    {
        dessiner_ecoute();
        return;
    }
    dessiner_clavier();
    dessiner_bouts();
    dessiner_poids();
    k_bouton(BOUTON_RENDRE, 188, 106, 60, 20, "RENDER",
             a_rendre() && !trop_lourd() ? BOUTON_PLEIN : BOUTON_POINTILLE);
}

static void encore(void)
{
    ecoute_quitter();
    rendu_oublier();        // avant de laisser régler
    reglages_entrer();
}

// La note dont le bord est le plus près du stylet.
static int note_sous(int x, bool bord_droit)
{
    int meilleure = NOTE_BAS, mieux = 1 << 20;
    for (int n = NOTE_BAS; n <= NOTE_HAUT; n++)
    {
        int d = (bord_droit ? droite(n) : gauche(n)) - x;
        d = d < 0 ? -d : d;
        if (d < mieux)
        {
            mieux = d;
            meilleure = n;
        }
    }
    return meilleure;
}

static void toucher(const stylet_t *s)
{
    if (E.etat == ETAT_REGLAGES && s->genre == CIBLE_POIGNEE && s->phase != STYLET_LEVE)
    {
        bool h = s->id == POIGNEE_HAUT;
        page_focus_poser(h ? CASE_HIGH : CASE_LOW);
        // Le carré ne saute pas au posé : il suit une fois qu'on glisse.
        if (s->phase == STYLET_POSE)
            E.glisse = false;
        E.glisse |= s->x > s->x0 + 2 || s->x < s->x0 - 2;
        if (E.glisse)
            son_regler(h ? R_EXPORT_HIGH : R_EXPORT_LOW, note_sous(s->x, h));
        return;
    }
    if (k_appui(s, CIBLE_BOUTON, BOUTON_RENDRE))
        rendre();
    else if (k_appui(s, CIBLE_BOUTON, BOUTON_ANNULER))
        annuler();
    else if (k_appui(s, CIBLE_BOUTON, BOUTON_LAB))
        ecouter(false);
    else if (k_appui(s, CIBLE_BOUTON, BOUTON_SAMPLE))
        ecouter(true);
    else if (k_appui(s, CIBLE_BOUTON, BOUTON_ENCORE))
        encore();
    else if (E.etat == ETAT_ECOUTE && k_appui(s, CIBLE_BOUTON, BOUTON_ENREGISTRER))
        export_enregistrer();
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    if (E.etat == ETAT_RENDU)
    {
        // Rien que CANCEL : ni notes, ni page qui change sous le doigt.
        if (appuyees & KEY_B)
            annuler();
        return KEY_B | KEY_X | KEY_Y | KEY_START | KEY_SELECT | KEY_L | KEY_R;
    }
    if (E.etat == ETAT_ECOUTE)
    {
        if (appuyees & KEY_X)
            ecouter(!E.echantillon);
        if (appuyees & KEY_B)
            encore();
        return KEY_X | KEY_B;
    }
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "export_sample",
    .lieu = LIEU_EXPORT,
    .rang = 1,
    .rail = "SAMPLE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "zones",
    .cases = CASES,
    .nb_cases = NB_CASES,
    .cases_y = 74,
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};

static void __attribute__((constructor)) preparer(void)
{
    cases_montrer(true);        // l'essai lit la liste avant d'ouvrir la page
}
PAGE(PAGE_)
