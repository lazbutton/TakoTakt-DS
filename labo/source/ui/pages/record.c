// TakoTakt Lab : la page record (fiche L19), le micro à l'écran.
//
// Planches : Record-Ready, Record-Recording, Record-Take, Record-Too-Loud.
// Sous NEW, dans SOUND. Quatre états :
//
//   prêt      le micro est ouvert, le Lab se tait. LENGTH, START, GAIN (absent
//             si le gain ne se règle pas), le bouton qu'on tient au stylet ou
//             par A, BACK. La croix ne tient d'abord aucune case ; ← → en
//             choisissent une, ↑ ↓ la changent.
//   en cours  la barre du temps ; lâcher arrête, la prise pleine aussi. START
//             Sound : la prise part au premier son ; lâcher avant l'annule.
//   prise     coupée et remontée (prise.h). Y la joue, AGAIN recommence, KEEP
//             la garde (après la question de sound_perdre) et ouvre REC.
//   trop fort la même, qui écrête : AGAIN, le bouton plein, baisse GAIN d'un
//             cran ; KEEP ANYWAY la garde.
//
// Une prise vide (rien que du souffle) ne propose qu'AGAIN.
//
// La prise qui n'est pas gardée est perdue quand on quitte la page. Le micro
// se ferme dès qu'elle est finie, et quand on sort.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "ds/micro.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

enum { ETAT_PRET, ETAT_PREND, ETAT_TRAITE, ETAT_PRISE, ETAT_SANS_MICRO };
enum { B_MICRO, B_RETOUR, B_ENCORE, B_GARDER };

// La prise la plus courte qu'on traite : en dessous, c'était un toucher.
#define COURTE (prise_freq() / 10)
// Le bouton d'enregistrement, et le graphe de la prise (planche Record-Take).
#define BOUTON_MIC_X 96
#define BOUTON_MIC_Y 44
#define BOUTON_MIC_L 64
#define BOUTON_MIC_H 44
#define ONDE_Y 42
#define ONDE_H 48
#define ONDE_AXE (ONDE_Y + 24)
#define ONDE_DEMI 22
// Le temps (en images) où le réglage qu'on vient de toucher remplace LEVEL.
#define MONTRE_CASE 90

// La liste change avec l'état : les cases ne sont là que prêt (et hors de la
// page, les trois : c'est là que vivent les réglages du micro).
static int16_t CASES[3] = { R_MICRO_LENGTH, R_MICRO_START, R_MICRO_GAIN };

// La prise, avant KEEP. Sur la DS, un tampon fixe (270 Ko) ; sur une machine
// forte, réservé à la longueur demandée quand le bouton s'enfonce (60 s : 3,9 Mo),
// rendu quand la prise est gardée, abandonnée, ou à la suivante.
static int16_t tampon_ds[PRISE_TRAMES_MAX];
static int16_t *tampon = tampon_ds;
static prise_t prise;
static bool prise_prete;                    // « prise » est celle de tampon
static uint8_t onde[CAPTURE_BARRES];        // son onde en traits, pour l'écran du bas

static struct
{
    uint8_t etat;
    bool par_a;             // le bouton est tenu par A, pas par le stylet
    depart_t depart;
    int numero;             // « Take 1 », puis 2…
    int essai;              // une prise de plus traitée (la signature de l'onde)
    // Prêt : LEVEL, ou le réglage qu'on vient de toucher.
    int images, db;
    int montre_case, focus, valeurs;
    bool sans_memoire;      // LENGTH ne tient pas dans la mémoire : la page le dit
    // Y : la prise qu'on écoute
    bool ecoute;
    uint32_t ecoute_blocs;
    sample_t sample;
} R = { .numero = 1 };

static void rendre_tampon(void)
{
    if (tampon != tampon_ds)
        free(tampon);
    tampon = tampon_ds;
}

// De la place pour tant de trames et le quart de seconde d'avant ; faux : la
// mémoire manque.
static bool reserver_tampon(uint32_t trames)
{
    rendre_tampon();
    if (!labo_est_forte())
        return true;
    int16_t *p = malloc((trames + prise_avant()) * sizeof(int16_t));
    if (p)
        tampon = p;
    return p != NULL;
}

static void poser_cases(bool toutes)
{
    CASES[0] = toutes ? R_MICRO_LENGTH : R_AUCUN;
    CASES[1] = toutes ? R_MICRO_START : R_AUCUN;
    CASES[2] = toutes && micro_gain_reglable() ? R_MICRO_GAIN : R_AUCUN;
}

static int valeurs_des_cases(void)
{
    return son_valeur(R_MICRO_LENGTH) | son_valeur(R_MICRO_START) << 4 | son_valeur(R_MICRO_GAIN) << 8;
}

// ---------------------------------------------------------------------------
// Y : la prise, jouée telle quelle, à sa fréquence

static void finir_ecoute(void)
{
    if (!R.ecoute)
        return;
    R.ecoute = false;
    phrase_arreter();
    labo_silence();
    labo_sample(NULL);
    labo_son(son());            // le son en cours reprend sa source
    vue_prise_tete(-1);
}

static void ecouter(void)
{
    finir_ecoute();
    phrase_arreter();
    labo_silence();
    son_t s;
    son_init(&s);
    labo_son(&s);
    R.sample = (sample_t){ .frequence = prise_freq() > SAMPLE_FREQ_DEMI ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI,
                           .canaux = 1, .nb_zones = 1 };
    R.sample.zones[0] = (sample_zone_t){ .ech = tampon + prise.debut, .tete = prise.fin - prise.debut, .racine = 60,
                                         .derniere = 127 };
    if (!labo_sample(&R.sample))
    {
        labo_son(son());
        return;
    }
    labo_note_on(60, 127);
    R.ecoute = true;
    R.ecoute_blocs = labo_blocs();
}

// ---------------------------------------------------------------------------
// Les états

// Prêt : le micro s'ouvre, le Lab se tait, la phrase s'arrête.
static void pret(void)
{
    finir_ecoute();
    phrase_arreter();
    labo_muet(true);
    micro_fermer();             // tout repart de zéro, s'il était ouvert
    R.etat = micro_ouvrir() ? ETAT_PRET : ETAT_SANS_MICRO;
    if (R.etat == ETAT_PRET)
        micro_regler_gain(son_valeur(R_MICRO_GAIN));
    else
        labo_muet(false);
    poser_cases(R.etat == ETAT_PRET);
    page_focus_lever();         // A enregistre : aucune case n'est à lui
    haut_nommer(NULL, 0, 0);
    vue_prise_montrer(NULL, 0, NULL);
    R.images = 0;
    R.db = prise_db(0);
    R.sans_memoire = false;
    R.montre_case = 0;
    R.focus = -1;
    R.valeurs = valeurs_des_cases();
}

static void commencer(bool par_a)
{
    const uint32_t trames = (uint32_t)loi_micro_s(son_valeur(R_MICRO_LENGTH)) * prise_freq();
    prise_prete = false;
    R.sans_memoire = !reserver_tampon(trames);
    if (R.sans_memoire)
        return;                 // on reste prêt, et la page le dit
    R.par_a = par_a;
    R.depart = son_valeur(R_MICRO_START) == MICRO_SOUND ? DEPART_SON : DEPART_TENU;
    R.etat = ETAT_PREND;
    poser_cases(false);
    micro_prendre(tampon, trames, R.depart);
}

// La capture est arrêtée ou pleine : la traiter, ou revenir à prêt.
static void finir(void)
{
    const capture_t *c = micro_capture();
    if (c->etat != CAPTURE_FINIE || c->nb < COURTE)
    {
        // Lâché avant le premier son, ou un simple toucher : pas de prise.
        pret();
        return;
    }
    uint32_t nb = c->nb;
    micro_fermer();
    R.etat = ETAT_TRAITE;
    prise_commencer(&prise, tampon, nb, R.depart);
    vue_prise_montrer(tampon, nb, NULL);
}

static void arreter(void)
{
    micro_arreter();
    finir();
}

static bool trop_forte(void)
{
    return prise.trop_forte && !prise.vide;
}

static void traitee(void)
{
    prise_prete = true;
    R.essai++;
    R.etat = ETAT_PRISE;
    prise_barres(tampon, prise.nb, onde, CAPTURE_BARRES);
    vue_prise_montrer(tampon, prise.nb, &prise);
    // En haut, la prise telle que KEEP la garderait : mono, 16 bits.
    if (!prise.vide)
    {
        char nom[NOM_MAX];
        snprintf(nom, sizeof(nom), "Take %d", R.numero);
        haut_nommer(nom, FORME_SAMPLE, (prise.fin - prise.debut) * 2);
    }
    labo_silence();             // ce qu'on a demandé pendant qu'il se taisait
    labo_muet(false);
}


// AGAIN : une prise trop forte recommence un cran de GAIN plus bas.
static void encore(void)
{
    if (trop_forte() && micro_gain_reglable() && son_valeur(R_MICRO_GAIN) > 0)
        son_regler(R_MICRO_GAIN, son_valeur(R_MICRO_GAIN) - 1);
    pret();
}

// KEEP, une fois la question des changements répondue : la prise devient la
// source d'un son neuf, et REC s'ouvre.
static void garder(void)
{
    if (!prise_prete)
        return;
    finir_ecoute();
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "Take %d", R.numero);
    if (!prise_garder(&prise, &s))
        return;
    prise_prete = false;
    rendre_tampon();            // la prise gardée est une copie
    char quoi[32];
    snprintf(quoi, sizeof(quoi), "%s kept", s.nom);
    R.numero++;
    son_garder_play(&s);
    son_charger(&s, quoi);
    page_ouvrir("synth_rec");
}

// ---------------------------------------------------------------------------
// La page

static void ouvrir(void)
{
    R.ecoute = false;
    pret();
}

static void fermer(void)
{
    finir_ecoute();
    micro_fermer();
    if (labo_est_muet())
    {
        labo_silence();
        labo_muet(false);
    }
    // La vue retrouve la prise gardée, pas celle qu'on abandonne.
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, nb, NULL);
    // Plus rien ne le lit : ni le micro, ni le synthé, ni la vue. Mais une prise
    // qu'on allait garder attend peut-être que le son d'avant soit enregistré
    // (SAVE FIRST) : elle reste jusqu'à la suivante.
    if (!prise_prete)
        rendre_tampon();
    poser_cases(true);          // hors de la page, ses trois réglages
}

// Des dixièmes de seconde.
static int dixiemes(uint32_t trames)
{
    // (Borné : la fréquence n'est plus une constante, le compilateur ne sait plus que les textes tiennent.)
    uint32_t d = (trames * 10u + prise_freq() / 2) / prise_freq();
    return d > 9999 ? 9999 : (int)d;
}

static void dire_prise(void)
{
    char t[12], n1[32];
    if (prise.vide)
    {
        haut_dire("TAKE", "–", "", "Only noise came in.", micro_gain_reglable() ? "Get closer, or raise" : "Get closer to the",
                  micro_gain_reglable() ? "GAIN." : "microphone.", -1);
        return;
    }
    if (trop_forte())
    {
        haut_dire("PEAK", "Clipped", "", "The top of the wave is", "cut flat where marked:", "it will sound harsh.", -1);
        return;
    }
    int d = dixiemes(prise.fin - prise.debut), db = prise_db(prise.crete);
    snprintf(t, sizeof(t), "%d.%d", d / 10, d % 10);
    snprintf(n1, sizeof(n1), "Peak %s%d dB before,", db < 0 ? "–" : "", db < 0 ? -db : db);
    haut_dire("TAKE", t, "s", n1, "full level now.", "KEEP: shape it.", -1);
}

// Ce que l'écran du haut écrit en grand, selon l'état.
static void dire(void)
{
    char v[24], n1[32];
    const capture_t *c = micro_capture();
    switch (R.etat)
    {
        case ETAT_PRET:
        {
            if (R.montre_case > 0)
            {
                haut_taire();   // le réglage qu'on vient de toucher
                return;
            }
            int db = R.db;
            snprintf(v, sizeof(v), "%s%d", db < 0 ? "–" : "", db < 0 ? -db : db);
            haut_dire("LEVEL", v, "dB", "Sing, speak, hit", "something. Stay under", "the top of the meter.",
                      borner((db + 40) * 25, 0, 1000));
            return;
        }
        case ETAT_PREND:
        {
            uint32_t max = (uint32_t)loi_micro_s(son_valeur(R_MICRO_LENGTH)) * prise_freq();
            uint32_t nb = c->etat == CAPTURE_PREND || c->etat == CAPTURE_FINIE ? c->nb : 0;
            int d = dixiemes(nb < max ? nb : max), m = dixiemes(max);
            snprintf(v, sizeof(v), "%d.%d", d / 10, d % 10);
            snprintf(n1, sizeof(n1), "of %d.%d s", m / 10, m % 10);
            if (c->etat == CAPTURE_ATTEND)
                haut_dire("RECORDING", v, "s", "Waiting for the first", "sound. Release to", "cancel.", 0);
            else
                haut_dire("RECORDING", v, "s", n1, "The phrase stops", "while the mic is open.",
                          (int)((uint64_t)(nb < max ? nb : max) * 1000u / max));
            return;
        }
        case ETAT_TRAITE:
            haut_dire("TAKE", "...", "", "Reading the take.", "", "", -1);
            return;
        case ETAT_PRISE:
            dire_prise();
            return;
        default:
            haut_dire("RECORD", "–", "", "The microphone does", "not answer.", "", -1);
            return;
    }
}

static void tache(void)
{
    if (R.etat == ETAT_PRET || R.etat == ETAT_PREND)
    {
        // Le bouton de lecture : la phrase ne s'entendrait pas, et elle
        // reprendrait toute seule au retour du son.
        if (phrase_joue())
        {
            phrase_arreter();
            labo_silence();
        }
        micro_avancer();
    }
    if (R.etat == ETAT_PRET)
    {
        if (micro_gain_reglable() && micro_gain() != son_valeur(R_MICRO_GAIN))
            micro_regler_gain(son_valeur(R_MICRO_GAIN));
        if (R.images++ % 6 == 0)
            R.db = prise_db(micro_capture()->crete);
        // Un réglage touché : il s'écrit en grand, le temps de le lire.
        const stylet_t *s = k_stylet();
        int focus = page_focus(), valeurs = valeurs_des_cases();
        if (R.montre_case > 0)
            R.montre_case--;
        if ((focus >= 0 && focus != R.focus) || valeurs != R.valeurs || (s && s->genre == CIBLE_CASE))
            R.montre_case = MONTRE_CASE;
        R.focus = focus;
        R.valeurs = valeurs;
    }
    if (R.etat == ETAT_PREND && micro_capture()->etat == CAPTURE_FINIE)
        finir();                // pleine
    else if (R.etat == ETAT_TRAITE && !prise_avancer(&prise))
        traitee();
    if (R.ecoute)
    {
        // Deux trames de son pour une de la prise, à 16 kHz ; une, à 32.
        uint32_t t = prise.debut + (labo_blocs() - R.ecoute_blocs) * BLOC / (prise_freq() > SAMPLE_FREQ_DEMI ? 1 : 2);
        vue_prise_tete(t < prise.fin ? (int32_t)t : -1);
        if (t >= prise.fin + prise_freq() / 10)
            finir_ecoute();
    }
    if (!feuille_ouverte())     // la question de KEEP a le sien
        dire();
}

// ---------------------------------------------------------------------------
// Le dessin

static void dessiner_titre(const char *gauche, const char *droite)
{
    if (!k_zone(K_CLE(1), sig_texte(sig_texte(sig(1, R.etat), gauche), droite)))
        return;
    k_effacer(MARGE, 29, LARGE, 12);
    k_texte(MARGE, 31, F_CAP, K_SECOND, gauche);
    k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, droite);
}

// Le bouton qu'on tient : un rond qu'on enfonce en carré.
static void dessiner_micro(bool en_cours)
{
    k_cible(CIBLE_BOUTON, B_MICRO, BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H);
    if (!k_zone(K_CLE(2), sig(2, en_cours)))
        return;
    k_effacer(BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H);
    if (en_cours)
    {
        d_arrondi(BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H, 8, K_BLANC);
        d_arrondi(BOUTON_MIC_X + 25, BOUTON_MIC_Y + 15, 14, 14, 2, K_NOIR);
    }
    else
    {
        d_cadre(BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H, 8, K_BLANC);
        d_arrondi(BOUTON_MIC_X + 25, BOUTON_MIC_Y + 15, 14, 14, 7, K_BLANC);
    }
}

static void dessiner_consigne(const char *texte, couleur_t c)
{
    if (!k_zone(K_CLE(3), sig_texte(sig(3, c), texte)))
        return;
    k_effacer(MARGE, 91, LARGE, 12);
    k_texte_centre(MARGE, 93, LARGE, F_CAP, c, texte);
}

static void dessiner_barre_du_temps(void)
{
    const capture_t *c = micro_capture();
    int secondes = loi_micro_s(son_valeur(R_MICRO_LENGTH));
    uint32_t max = (uint32_t)secondes * prise_freq();
    uint32_t nb = c->etat == CAPTURE_PREND || c->etat == CAPTURE_FINIE ? c->nb : 0;
    int w = (int)((uint64_t)(nb < max ? nb : max) * LARGE / max);
    if (k_zone(K_CLE(4), sig(4, (uint32_t)w)))
    {
        k_effacer(MARGE, 115, LARGE, 3);
        k_filet(MARGE, 116, LARGE);
        d_rect(MARGE, 115, w, 3, K_BLANC);
    }
    if (k_zone(K_CLE(5), sig(5, (uint32_t)secondes)))
    {
        char t[12];
        snprintf(t, sizeof(t), "%d.0 S", secondes);
        k_effacer(MARGE, 120, LARGE, 11);
        k_texte(MARGE, 122, F_CAP, K_SECOND, "0");
        k_texte_droite(MARGE + LARGE, 122, F_CAP, K_SECOND, t);
    }
}

// La prise entière : claire ce qu'on garde, grise ce qu'on coupe.
static void dessiner_onde(bool bords)
{
    if (!k_zone(K_CLE(6), sig(sig(6, (uint32_t)R.essai), (uint32_t)bords)))
        return;
    k_effacer(MARGE, ONDE_Y, LARGE, ONDE_H);
    d_rect(MARGE, ONDE_AXE, LARGE, 1, K_FILET);
    for (int i = 0; i < CAPTURE_BARRES; i++)
    {
        uint32_t milieu = (uint32_t)((uint64_t)prise.nb * (unsigned)(2 * i + 1) / (2 * CAPTURE_BARRES));
        bool garde = !prise.vide && milieu >= prise.debut && milieu < prise.fin;
        int h = (onde[i] * ONDE_DEMI + 127) / 255;
        d_rect(MARGE + i * LARGE / CAPTURE_BARRES, ONDE_AXE - h, 1, 2 * h + 1, garde ? K_TEXTE : K_MARQUE);
    }
    if (bords)
    {
        int debut = (int)((uint64_t)prise.debut * LARGE / prise.nb), fin = (int)((uint64_t)prise.fin * LARGE / prise.nb);
        fin = fin > LARGE - 1 ? LARGE - 1 : fin;
        k_tirets(MARGE + debut, ONDE_Y, MARGE + debut, ONDE_Y + ONDE_H - 1, 2, 4, K_BLANC);
        k_tirets(MARGE + fin, ONDE_Y, MARGE + fin, ONDE_Y + ONDE_H - 1, 2, 4, K_BLANC);
    }
}

static void dessiner_phrases(const char *une, couleur_t c, const char *deux)
{
    if (!k_zone(K_CLE(7), sig_texte(sig_texte(sig(7, c), une), deux)))
        return;
    k_effacer(MARGE, 97, LARGE, 30);
    k_texte_l(MARGE, 100, LARGE, F_TEXTE, c, une);
    k_texte_l(MARGE, 113, LARGE, F_TEXTE, K_SECOND, deux);
}

static void dessiner_la_prise(void)
{
    if (prise.vide)
    {
        dessiner_titre("THE TAKE", "");
        dessiner_onde(false);
        dessiner_phrases("Nothing heard.", K_BLANC, "Only noise came in: try again.");
        k_bouton(B_ENCORE, 188, 140, 60, 18, "AGAIN", BOUTON_PLEIN);
        return;
    }
    dessiner_titre("THE TAKE", "Y PLAYS IT");
    if (trop_forte())
    {
        bool baisse = micro_gain_reglable() && son_valeur(R_MICRO_GAIN) > 0;
        dessiner_onde(false);
        dessiner_phrases("Too loud: the take clips.", K_BLANC,
                         baisse ? "AGAIN records with GAIN one step lower." : "AGAIN, further from the microphone.");
        k_bouton(B_GARDER, 8, 140, 84, 18, "KEEP ANYWAY", BOUTON_CONTOUR);
        k_bouton(B_ENCORE, 188, 140, 60, 18, "AGAIN", BOUTON_PLEIN);
        return;
    }
    char une[40];
    int garde = dixiemes(prise.fin - prise.debut), de = dixiemes(prise.nb);
    snprintf(une, sizeof(une), "%d.%d s kept of %d.%d s.", garde / 10, garde % 10, de / 10, de % 10);
    dessiner_onde(true);
    dessiner_phrases(une, K_TEXTE, "Silence cut at both ends, level brought up.");
    k_bouton(B_ENCORE, 8, 140, 60, 18, "AGAIN", BOUTON_CONTOUR);
    k_bouton(B_GARDER, 188, 140, 60, 18, "KEEP", BOUTON_PLEIN);
}

static void dessiner(void)
{
    const char *TITRE = labo_est_forte() ? "RECORD · THE MICROPHONE" : "RECORD · THE DS MICROPHONE";
    switch (R.etat)
    {
        case ETAT_PRET:
            dessiner_titre(TITRE, "");
            dessiner_micro(false);
            dessiner_consigne(R.sans_memoire ? "NO MEMORY FOR THAT: A SHORTER LENGTH" : "HOLD TO RECORD · A HELD RECORDS TOO",
                              R.sans_memoire ? K_BLANC : K_TEXTE);
            k_bouton(B_RETOUR, 188, 140, 60, 18, "BACK", BOUTON_CONTOUR);
            return;
        case ETAT_PREND:
            dessiner_titre(TITRE, "");
            dessiner_micro(true);
            dessiner_consigne(micro_capture()->etat == CAPTURE_ATTEND ? "WAITING FOR SOUND · RELEASE TO CANCEL"
                                                                     : "RECORDING · RELEASE TO STOP",
                              K_BLANC);
            dessiner_barre_du_temps();
            return;
        case ETAT_TRAITE:
            dessiner_titre("THE TAKE", "");
            dessiner_phrases("Reading the take...", K_TEXTE, "");
            return;
        case ETAT_PRISE:
            dessiner_la_prise();
            return;
        default:
            dessiner_titre(TITRE, "");
            dessiner_phrases("The microphone does not answer.", K_BLANC, "");
            k_bouton(B_RETOUR, 188, 140, 60, 18, "BACK", BOUTON_CONTOUR);
            return;
    }
}

// ---------------------------------------------------------------------------
// Le stylet et les touches

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_BOUTON)
        return;
    if (s->id == B_MICRO)
    {
        // Tenu : il enregistre dès le posé, jusqu'au levé, où qu'il soit.
        if (s->phase == STYLET_POSE && R.etat == ETAT_PRET)
            commencer(false);
        else if (s->phase == STYLET_LEVE && R.etat == ETAT_PREND && !R.par_a)
            arreter();
        return;
    }
    if (k_appui(s, CIBLE_BOUTON, B_RETOUR))
    {
        page_rail(LIEU_SOUND, 3);
    }
    else if (R.etat == ETAT_PRISE && k_appui(s, CIBLE_BOUTON, B_ENCORE))
    {
        encore();
    }
    else if (R.etat == ETAT_PRISE && !prise.vide && k_appui(s, CIBLE_BOUTON, B_GARDER))
    {
        char quoi[32];
        snprintf(quoi, sizeof(quoi), "KEEPING TAKE %d", R.numero);
        sound_perdre(quoi, garder);
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    switch (R.etat)
    {
        case ETAT_PRET:
            if (appuyees & KEY_A)
            {
                commencer(true);
            }
            // A enregistre : ce sont ↑ ↓ qui règlent la case. Sans case, la
            // croix pose le cadre (le socle).
            else if (page_focus() < 0)
            {
                return KEY_A | KEY_Y | KEY_START;
            }
            else if (appuyees & (KEY_UP | KEY_DOWN))
            {
                int place = page_focus();
                son_regler(CASES[place], son_valeur(CASES[place]) + (appuyees & KEY_UP ? 1 : -1));
            }
            return KEY_A | KEY_UP | KEY_DOWN | KEY_Y | KEY_START;
        case ETAT_PREND:
            if (R.par_a && ((lachees & KEY_A) || !(tenues & KEY_A)))
                arreter();
            return KEY_A | KEY_Y | KEY_START;
        case ETAT_TRAITE:
            return KEY_A | KEY_Y | KEY_START;
        case ETAT_PRISE:
            if ((appuyees & KEY_Y) && !prise.vide)
                ecouter();
            return KEY_Y | (R.ecoute ? KEY_START : 0);
        default:
            return KEY_A | KEY_Y | KEY_START;
    }
}

static const page_t PAGE_ =
{
    .nom = "record",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = NULL,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "prise",
    .quoi = { "The microphone: hold", "to record, release,", "keep the take." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .cases_y = 107,
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
