// TakoTakt Lab, essais : les parcours de bout en bout (fiche L23), sur la fausse DS.
//
//   make -C labo/essais parcours && (cd labo/essais && ./parcours)
//
// Celui des planches : « Pad chaud », la coupure remontée, STACK à 5 voix, SPACE,
// EXPORT, rendre, écouter, « Aurora », SAVED, puis CARD et LOAD. Celui d'une prise :
// Record, KEEP, REC, un filtre, enregistrer, rouvrir ; puis la même, poussée. Celui du
// sampler (l'iPhone) : un WAV importé, coupé en tranches, mis en nuage, rendu,
// enregistré, rouvert. Ceux des types : NOTE, KIT et LOOP, choisis dans la grille,
// pris au micro, joués par START, enregistrés, rouverts, changés de type et revenus ; de
// même WAVE, PLUCK, TAPE, TALK, CLOUD et PAD (leurs réglages, eux, se posent par
// son_regler). Chacun au stylet, puis aux touches, sans jamais poser le stylet. Puis ce qui rate en route : l'annulation, le son trop
// lourd, la mémoire qui manque, le rendu périmé, l'écriture ; et SAVE FIRST.
//
// Rien n'est appelé à la place de l'utilisateur : on touche ce qui est à l'écran.
// Les captures : captures/Parcours-….png.

#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "coeur/wav.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "faux_micro.h"
#include "modele/cuire_kit.h"
#include "modele/cuire_pad.h"
#include "modele/historique.h"
#include "modele/motif.h"
#include "modele/parole.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/clavier.h"
#include "ui/pages/sound_type.h"

// Les boutons des pages, par leur numéro chez elles.
enum { FORM_SAVE = 1, FORM_NEXT };
enum { S_RENDER = 1, S_CANCEL, S_LAB, S_SAMPLE, S_AGAIN, S_SAVE };
enum { SAVED_SHAPING = 1, SAVED_NEW, SAVE_LOOK, SAVE_RENDER, SAVED_CONTINUE };
enum { PAD_MAKE };
enum { CARD_DELETE = 1, CARD_RENAME, CARD_LOAD };
enum { REC_MICRO, REC_BACK, REC_AGAIN, REC_KEEP };
enum { FEUILLE_NON = 0xF00, FEUILLE_OUI = 0xF01 };
// Les places dans les rails et les cases.
enum { RAIL_LIBRARY, RAIL_CARD, RAIL_HISTORY, RAIL_NEW };
enum { RAIL_FORM, RAIL_SAMPLE, RAIL_SAVE };
#define RAIL_FILTER 2
#define CASE_CUTOFF 1
#define NEW_RECORD 3

static bool aux_touches;        // ce parcours se fait aux touches
static const char *mode;

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static bool en_haut(int quoi, const char *texte)
{
    return !strcmp(ui_essai_lecture(quoi), texte);
}

static void photo(const char *nom)
{
    char t[64];
    snprintf(t, sizeof(t), "Parcours-%s-%s", nom, mode);
    banc_capture(t);
}

static void touches(uint32_t k, int fois)
{
    for (int i = 0; i < fois; i++)
        banc_touche(k);
}

// Régler la case que tient la croix : A tenu, la croix tant de fois.
static void regler_aux_touches(uint32_t croix, int fois)
{
    banc_tenir(KEY_A, 1);
    for (int i = 0; i < fois; i++)
    {
        banc_tenir(KEY_A | croix, 1);
        banc_tenir(KEY_A, 1);
    }
    banc_attendre(1);
}

// Aux touches, tant de lieux plus loin : la carte, SELECT de lieu en lieu, A sur sa
// dernière page.
static void avancer_de_lieux(int n)
{
    touches(KEY_SELECT, 1 + n);
    banc_touche(KEY_A);
}

// Un onglet d'un lieu : au stylet, ou par la carte jusqu'au lieu puis R jusqu'à lui.
static void aller_onglet(int lieu, int rang)
{
    if (!aux_touches)
    {
        banc_toucher(CIBLE_LIEU, lieu);
        banc_toucher(CIBLE_RAIL, rang);
        return;
    }
    if (ui_essai_lieu() != lieu)
        avancer_de_lieux((lieu - ui_essai_lieu() + NB_LIEUX) % NB_LIEUX);
    for (int k = 0; k < RAIL_MAX && !(page()->rail && page()->rang == rang); k++)
        banc_touche(KEY_R);
    VERIFIER(ui_essai_lieu() == lieu && page()->rang == rang, "aux touches : %s", ui_essai_page());
}

static void glisser_case(int place, int pixels)
{
    int x, y;
    VERIFIER(kit_centre(CIBLE_CASE, place, &x, &y), "la case %d n'est pas là", place);
    banc_glisser(x, y, x + pixels, y);
}

// Le bouton plein de l'écran : au stylet, ou A.
static void appuyer_plein(int id)
{
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, id);
}

static bool case_dit(int id, const char *texte)
{
    char t[TEXTE_CASE];
    reglage_texte_case(id, son_valeur(id), t);
    return !strcmp(t, texte);
}

// Le synthé lit-il un sample ? (Sinon il calcule les oscillateurs.)
static const int16_t *lu_par_le_synthe(void)
{
    const sample_t *s = &S.pistes[PISTE_LABO].sample;
    return s->nb_zones ? s->zones[0].ech : NULL;
}

// Le même son : le patch, la source, ses réglages (le micro est à la machine).
static bool meme_son(const son_t *a, const son_t *b)
{
    return a->source == b->source && a->prise_trames == b->prise_trames && !memcmp(a->patch.p, b->patch.p, NB_PARAMS)
           && !memcmp(a->lab, b->lab, NB_REGLAGES_RECETTE * sizeof(a->lab[0]));
}

static bool forte;           // comme l'iPhone (labo_puissance) : la prise à 32 kHz

static void repartir(void)
{
    faux_carte_vider();
    rendu_sans_memoire = false;
    banc_demarrer();
    labo_puissance(forte);
}

// ---------------------------------------------------------------------------
// Les gestes communs aux parcours

// Un sample gardé de côté, pour le comparer à la carte ou à un autre rendu.
typedef struct
{
    int16_t *ech;
    uint32_t octets;
    sample_t s;
} garde_t;

static void garder(garde_t *g, const sample_t *s)
{
    free(g->ech);
    memset(g, 0, sizeof(*g));
    VERIFIER(s != NULL, "pas de sample à garder");
    if (!s)
        return;
    g->s = *s;
    g->octets = sample_octets(s);
    g->ech = malloc(g->octets);
    uint32_t place = 0;
    for (int z = 0; z < s->nb_zones; z++)
    {
        uint32_t n = (s->zones[z].tete + s->zones[z].boucle) * s->canaux;
        memcpy(g->ech + place, s->zones[z].ech, n * sizeof(int16_t));
        place += n;
    }
}

static bool pareil(const garde_t *g, const sample_t *s)
{
    if (!g->ech || !s || s->nb_zones != g->s.nb_zones || sample_octets(s) != g->octets || s->frequence != g->s.frequence)
        return false;
    uint32_t place = 0;
    for (int z = 0; z < s->nb_zones; z++)
    {
        const sample_zone_t *a = &s->zones[z], *b = &g->s.zones[z];
        uint32_t n = (a->tete + a->boucle) * s->canaux;
        if (a->racine != b->racine || a->derniere != b->derniere || a->tete != b->tete || a->boucle != b->boucle
            || memcmp(g->ech + place, a->ech, n * sizeof(int16_t)))
            return false;
        place += n;
    }
    return true;
}

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    return fseek(ctx, (long)position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

// Ce que TakoTakt DS prendra de ce fichier : le patch et les échantillons. « nappe » : les
// octets que la carte met derrière (un CLOUD de l'iPhone), où la note doit tourner.
static void carte_porte_avec(const char *fichier, const patch_t *patch, const garde_t *g, uint32_t nappe)
{
    char ch[128];
    snprintf(ch, sizeof(ch), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", fichier);
    struct stat st;
    FILE *f = fopen(ch, "rb");
    VERIFIER(f != NULL && stat(ch, &st) == 0, "%s n'est pas sur la carte", ch);
    if (!f)
        return;
    static fson_lecteur_t l;
    static uint8_t tampon[FSON_BLOC];
    patch_t p;
    VERIFIER(fson_ouvrir(&l, lire, f, (uint32_t)st.st_size) == FSON_OK && fson_verifier(&l, tampon, sizeof(tampon)) == FSON_OK,
             "%s ne se relit pas", ch);
    VERIFIER(fson_lire_patch(&l, &p) == FSON_OK && !memcmp(p.p, patch->p, NB_PARAMS), "%s : pas le patch attendu", fichier);
    VERIFIER(l.sample.nb_zones == g->s.nb_zones && fson_poids(&l.sample) == g->octets + nappe, "%s : %d zones, %u octets", fichier,
             l.sample.nb_zones, (unsigned)fson_poids(&l.sample));
    VERIFIER(!nappe || (l.sample.zones[0].boucle && l.sample.zones[0].tete * sizeof(int16_t) >= g->octets), "%s : la nappe tourne sur la prise",
             fichier);
    int16_t *zone = malloc(g->octets + nappe);
    const int16_t *la = g->ech;
    for (int z = 0; z < l.sample.nb_zones && z < g->s.nb_zones; z++)
    {
        uint32_t n = fson_octets_zone(&l.sample, z);
        VERIFIER(fson_lire_zone(&l, z, zone, g->octets + nappe) == FSON_OK && !memcmp(zone, la, n - nappe),
                 "%s, zone %d : pas les échantillons qu'on a entendus", fichier, z);
        la += n / sizeof(int16_t);
    }
    free(zone);
    fclose(f);
}

static void carte_porte(const char *fichier, const patch_t *patch, const garde_t *g)
{
    carte_porte_avec(fichier, patch, g, 0);
}

// Le bouton plein de la page SAMPLE, et le rendu jusqu'au bout.
static void appuyer_render(void)
{
    if (aux_touches)
    {
        // LOW sous la croix : A seul appuie sur le bouton plein.
        for (int i = 0; i < 8 && page_focus() > 0; i++)
            banc_touche(KEY_LEFT);
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_BOUTON, S_RENDER);
    }
}

static void attendre_le_rendu(void)
{
    for (int i = 0; i < 4000 && rendu()->etat == RENDU_EN_COURS; i++)
        banc_attendre(1);
    banc_attendre(25);
    VERIFIER(rendu()->etat == RENDU_FINI && banc_presente(CIBLE_BOUTON, S_SAVE), "le rendu ne finit pas (%d)", rendu()->etat);
}

// Le nom, au clavier de l'écran.
static int c_r, c_k;            // la touche que tient la croix

static void aller_touche(int r, int k)
{
    for (; c_r < r; c_r++)
        banc_touche(KEY_DOWN);
    for (; c_r > r; c_r--)
        banc_touche(KEY_UP);
    for (; c_k < k; c_k++)
        banc_touche(KEY_RIGHT);
    for (; c_k > k; c_k--)
        banc_touche(KEY_LEFT);
}

static void taper(const char *nom)
{
    static const char *const RANGS[3] = { "azertyuiop", "qsdfghjklm", "_wxcvbn" };
    VERIFIER(page_est("export_save") && clavier_ouvert(), "pas de clavier (%s)", ui_essai_page());
    c_r = c_k = 0;
    int a_oter = 0;
    for (const char *t = clavier_nom(); *t; t++)
        a_oter += ((unsigned char)*t & 0xC0) != 0x80;
    if (aux_touches)
    {
        aller_touche(2, 9);
        touches(KEY_A, a_oter);
    }
    for (int i = 0; !aux_touches && i < a_oter; i++)
        banc_toucher(CIBLE_TOUCHE, 29);
    VERIFIER(!clavier_nom()[0], "DEL laisse « %s »", clavier_nom());
    for (const char *t = nom; *t; t++)
        for (int r = 0; r < 3; r++)
        {
            const char *la = strchr(RANGS[r], *t);
            if (!la)
                continue;
            int k = (int)(la - RANGS[r]);
            if (aux_touches)
            {
                aller_touche(r, k);
                banc_touche(KEY_A);
            }
            else
            {
                banc_toucher(CIBLE_TOUCHE, r * 10 + k);
            }
        }
}

// SAVE au clavier : « Saving… » se montre, puis le fichier est là.
static void enregistrer(const char *fichier, bool photos)
{
    bool la = carte_existe(fichier);
    if (aux_touches)
    {
        aller_touche(0, 0);
        touches(KEY_UP, 1);
        touches(KEY_RIGHT, 1);
        banc_tenir(KEY_A, 1);
        banc_attendre(1);
    }
    else
    {
        banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK);
        banc_attendre(1);
    }
    VERIFIER(!banc_presente(CIBLE_TOUCHE, 0) && (la || !carte_existe(fichier)), "« Saving… » avant d'écrire %s", fichier);
    if (photos)
        photo("7-saving");
    banc_attendre(2);
    if (la)
    {
        VERIFIER(feuille_ouverte(), "%s est déjà là : pas de question", fichier);
        if (aux_touches)
            banc_touche(KEY_A);
        else
            banc_toucher(CIBLE_BOUTON, FEUILLE_OUI);
        banc_attendre(3);
    }
    VERIFIER(carte_existe(fichier) && !clavier_ouvert() && banc_presente(CIBLE_BOUTON, SAVED_SHAPING) && !son_modifie(),
             "%s pas enregistré", fichier);
    banc_attendre(25);
}

// L'onglet de la première famille est le choisi : son trait blanc.
static bool premiere_famille(void)
{
    int x = 0, y = 0;
    kit_centre(CIBLE_ONGLET, 0, &x, &y);
    for (int k = 0; k < 14; k++)
        if ((dessin_image(BAS)[(y + k) * LARGEUR + x] | 0x8000) == K_BLANC && (dessin_image(BAS)[(y + k) * LARGEUR + x + 6] | 0x8000) == K_BLANC)
            return true;
    return false;
}

// SOUND › LIBRARY, un son d'usine de la première famille (sa rangée).
static void charger_usine(int ligne)
{
    aller_onglet(LIEU_SOUND, RAIL_LIBRARY);
    if (aux_touches)
    {
        // Le premier son de la première famille (← au bout d'une rangée : la
        // famille d'avant), puis celui qu'on veut, sur deux colonnes.
        for (int k = 0; k < 20 && !premiere_famille(); k++)
            banc_touche(KEY_LEFT);
        touches(KEY_UP, 12);
        touches(KEY_RIGHT, 1);
        touches(KEY_LEFT, 1);
        VERIFIER(premiere_famille(), "aux touches, pas la première famille");
        touches(KEY_DOWN, ligne / 2);
        touches(KEY_RIGHT, ligne % 2);
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_ONGLET, 0);
        banc_toucher(CIBLE_LIGNE, ligne);
    }
    banc_attendre(2);
}

// CARD, le son, LOAD.
static void rouvrir(int ligne, const char *nom)
{
    aller_onglet(LIEU_SOUND, RAIL_CARD);
    banc_attendre(2);
    if (aux_touches)
    {
        touches(KEY_UP, 6);
        touches(KEY_DOWN, ligne);
        VERIFIER(en_haut(0, "ON THE CARD") && en_haut(1, nom), "la ligne visée : %s", ui_essai_lecture(1));
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_LIGNE, ligne);
        VERIFIER(en_haut(0, "ON THE CARD") && en_haut(1, nom), "la ligne visée : %s", ui_essai_lecture(1));
        banc_toucher(CIBLE_BOUTON, CARD_LOAD);
    }
    banc_attendre(2);
    VERIFIER(!strcmp(son()->nom, nom) && !son_modifie() && !feuille_ouverte(), "LOAD : %s", son()->nom);
}

// ---------------------------------------------------------------------------
// Le parcours des planches

static void faconner(void)
{
    if (aux_touches)
    {
        banc_touche(KEY_A);                     // le son que tient la croix : « Pad chaud »
        VERIFIER(!strcmp(son()->nom, "Pad chaud"), "%s", son()->nom);
        avancer_de_lieux(1);
        touches(KEY_R, 2);
        VERIFIER(page_est("synth_filter"), "SYNTH, R, R : %s", ui_essai_page());
        banc_touche(KEY_RIGHT);
        regler_aux_touches(KEY_RIGHT, 7);
        VERIFIER(case_dit(P_COUPURE, "788 Hz"), "CUTOFF : %d", son_valeur(P_COUPURE));
        touches(KEY_R, 4);
        VERIFIER(page_est("push_stack"), "R ×4 : %s", ui_essai_page());
        touches(KEY_A, 2);                      // VOICES : 3, 4, 5
        banc_touche(KEY_RIGHT);
        banc_touche(KEY_A);                     // sur une case à course, l'interrupteur
        touches(KEY_R, 3);
        VERIFIER(page_est("push_space"), "R ×3 : %s", ui_essai_page());
        banc_touche(KEY_RIGHT);
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_LIGNE, 0);
        VERIFIER(!strcmp(son()->nom, "Pad chaud"), "%s", son()->nom);
        banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
        banc_toucher(CIBLE_RAIL, RAIL_FILTER);
        glisser_case(CASE_CUTOFF, 7);
        VERIFIER(case_dit(P_COUPURE, "788 Hz"), "CUTOFF : %d", son_valeur(P_COUPURE));
        banc_toucher(CIBLE_LIEU, LIEU_PUSH);
        banc_toucher(CIBLE_RAIL, 0);
        banc_toucher(CIBLE_INTER, 0);
        glisser_case(0, 24);                    // VOICES : deux crans
        banc_toucher(CIBLE_RAIL, 3);
        banc_toucher(CIBLE_INTER, 3);
    }
    VERIFIER(son_valeur(R_STACK_ON) && son_valeur(R_STACK_VOICES) == 5 && son_valeur(R_SPACE_ON), "STACK %d à %d, SPACE %d",
             son_valeur(R_STACK_ON), son_valeur(R_STACK_VOICES), son_valeur(R_SPACE_ON));
    VERIFIER(son_forme(son()) == FORME_SAMPLE && son_poids(son()) / 1000 == 654 && son_modifie(), "le poids : %u",
             (unsigned)son_poids(son()));
}

// De PUSH à l'écoute.
static void aller_a_sample(void)
{
    if (aux_touches)
        avancer_de_lieux(2);
    else
        banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    banc_attendre(2);
    VERIFIER(page_est("export_form") && en_haut(0, "FORM") && en_haut(1, "Sample"), "EXPORT : %s, %s", ui_essai_page(),
             ui_essai_lecture(1));
    banc_tenir(KEY_Y, 30);
    photo("1-form");
    banc_attendre(1);
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, FORM_NEXT);
    banc_attendre(2);
    VERIFIER(page_est("export_sample") && banc_presente(CIBLE_BOUTON, S_RENDER), "NEXT : %s", ui_essai_page());
}

static void parcours_des_planches(void)
{
    static garde_t entendu, second;
    char titre[80];
    snprintf(titre, sizeof(titre), "le parcours des planches, %s", aux_touches ? "aux touches" : "au stylet");
    banc_titre(titre);
    repartir();
    faconner();
    aller_a_sample();
    photo("2-settings");

    appuyer_render();
    VERIFIER(rendu()->etat == RENDU_EN_COURS && banc_presente(CIBLE_BOUTON, S_CANCEL), "RENDER");
    for (int i = 0; i < 4000 && rendu()->etat == RENDU_EN_COURS && rendu()->zone < 1; i++)
        banc_attendre(1);
    banc_attendre(25);
    VERIFIER(en_haut(0, "TIME LEFT") && en_haut(3, "5 voices and a hall:"), "pendant : %s, « %s »", ui_essai_lecture(0),
             ui_essai_lecture(3));
    photo("3-render");
    attendre_le_rendu();

    // L'écoute : le sample, X, le Lab, X, le sample.
    VERIFIER(phrase_joue() && en_haut(1, "The sample") && lu_par_le_synthe() == rendu_sample()->zones[0].ech, "on entend le sample");
    photo("4-listen");
    banc_touche(KEY_X);
    banc_attendre(10);
    VERIFIER(phrase_joue() && en_haut(1, "The Lab") && !lu_par_le_synthe() && labo_voix() > 0, "X : le Lab");
    banc_touche(KEY_X);
    VERIFIER(en_haut(1, "The sample") && lu_par_le_synthe() == rendu_sample()->zones[0].ech, "X : le sample");
    garder(&entendu, rendu_sample());
    patch_t neutre = *rendu_patch();

    // « Aurora ».
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, S_SAVE);
    banc_attendre(2);
    VERIFIER(page_est("export_save") && !lu_par_le_synthe() && !strcmp(haut_vue_nom(), "rendu"), "SAVE : %s", ui_essai_page());
    taper("aurora");
    banc_attendre(25);
    VERIFIER(!strcmp(clavier_nom(), "Aurora") && en_haut(0, "SAVE AS") && en_haut(4, "aurora.son"), "« %s », %s", clavier_nom(),
             ui_essai_lecture(4));
    photo("5-name");
    son_t avant = *son();
    enregistrer("aurora", true);
    VERIFIER(!strcmp(son()->nom, "Aurora") && en_haut(0, "ON THE CARD") && en_haut(1, "654") && en_haut(3, "4 zones · G1 to G4"),
             "SAVED : %s, %s, %s", son()->nom, ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(meme_son(son(), &avant), "enregistrer a touché au son");
    photo("8-saved");
    carte_porte("aurora", &neutre, &entendu);

    // NEW SOUND, puis un son d'usine : rien n'est à perdre, pas de question.
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, SAVED_NEW);
    VERIFIER(page_est("sound_new"), "NEW SOUND : %s", ui_essai_page());
    charger_usine(2);
    VERIFIER(!feuille_ouverte() && son_forme(son()) == FORME_PATCH && !son_valeur(R_STACK_ON) && strcmp(son()->nom, "Aurora"),
             "un son d'usine : %s", son()->nom);
    VERIFIER(rendu()->etat == RENDU_REPOS && !rendu_sample(), "le rendu d'Aurora est oublié");

    // CARD : LOAD retrouve la recette, et le son se calcule.
    rouvrir(0, "Aurora");
    photo("9-card");
    VERIFIER(meme_son(son(), &avant), "le son rouvert n'est pas celui qu'on a enregistré");
    VERIFIER(son_valeur(R_STACK_ON) && son_valeur(R_STACK_VOICES) == 5 && son_valeur(R_SPACE_ON) && case_dit(P_COUPURE, "788 Hz"),
             "STACK, SPACE et la coupure");
    VERIFIER(!lu_par_le_synthe() && !memcmp(synthe_lire_patch(PISTE_LABO)->p, avant.patch.p, NB_PARAMS),
             "le son repart du calcul, pas du sample");
    labo_silence();
    labo_note_on(60, 100);
    banc_attendre(4);
    VERIFIER(labo_voix() == 5, "une note : %d voix, la pile en a 5", labo_voix());
    labo_note_off(60);

    // Rendu de nouveau, c'est le même sample.
    aller_onglet(LIEU_EXPORT, RAIL_SAMPLE);
    VERIFIER(banc_presente(CIBLE_BOUTON, S_RENDER), "à rendre de nouveau");
    appuyer_render();
    attendre_le_rendu();
    VERIFIER(pareil(&entendu, rendu_sample()), "le son rouvert ne rend pas le même sample");
    garder(&second, rendu_sample());

    // Enregistré sous le même nom : la question, puis le même fichier.
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, S_SAVE);
    banc_attendre(2);
    c_r = c_k = 0;
    enregistrer("aurora", false);
    carte_porte("aurora", &neutre, &second);
    static fiche_son_t liste[8];
    VERIFIER(carte_lister(liste, 8) == 1 && !strcmp(liste[0].origine, "Pad chaud"), "un seul Aurora, venu de « %s »",
             liste[0].origine);
}

// ---------------------------------------------------------------------------
// Celui d'une prise

// La grille des types : ← et → les lisent dans l'ordre ; la croix est sur le dernier pris.
static void choisir_un_type(int type)
{
    VERIFIER(page_est("sound_type"), "la grille des types : %s", ui_essai_page());
    if (aux_touches)
    {
        for (int k = 0; k < NB_TYPES; k++)
            banc_touche(KEY_LEFT);
        for (int k = 0; k < NB_TYPES && !en_haut(1, type_un_grand(type)); k++)
            banc_touche(KEY_RIGHT);
        VERIFIER(en_haut(1, type_un_grand(type)), "la croix sur %s : %s", type_mot(type), ui_essai_lecture(1));
        banc_touche(KEY_A);
    }
    else
        banc_toucher(CIBLE_LIGNE, type);
    banc_attendre(2);
}

static void ouvrir_record(int type)
{
    aller_onglet(LIEU_SOUND, RAIL_NEW);
    if (aux_touches)
    {
        touches(KEY_DOWN, NEW_RECORD);
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_LIGNE, NEW_RECORD);
    }
    banc_attendre(2);
    choisir_un_type(type);
    VERIFIER(page_est("record"), "RECORD : %s", ui_essai_page());
}

// Le bouton tenu tant d'images (la voix finit à 2,1 s), jusqu'à la prise.
static void prendre_un_type(int type, faux_son_t quoi, int images)
{
    faux_micro_gain(true);
    faux_micro_son(quoi);
    ouvrir_record(type);
    banc_attendre(20);
    if (aux_touches)
    {
        banc_tenir(KEY_A, images);
        banc_attendre(1);
    }
    else
    {
        int x = 0, y = 0;
        kit_centre(CIBLE_BOUTON, REC_MICRO, &x, &y);
        for (int i = 0; i < images; i++)
            banc_poser(x, y);
        banc_lever();
    }
    // (Une LOOP compte ses clics, puis s'arrête seule au bout de ses mesures.)
    for (int i = 0; i < (type == TYPE_LOOP ? 1200 : 120) && !banc_presente(CIBLE_BOUTON, REC_KEEP); i++)
        banc_attendre(1);
    VERIFIER(banc_presente(CIBLE_BOUTON, REC_KEEP), "pas de prise à garder");
}

static void prendre(faux_son_t quoi, int images)
{
    prendre_un_type(TYPE_NOTE, quoi, images);
}

static void keep(void)
{
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, REC_KEEP);
    banc_attendre(2);
}

static void parcours_d_une_prise(void)
{
    static garde_t cuite, pousse;
    static int16_t prise[2 * GARDEE_MAX];
    char titre[80];
    snprintf(titre, sizeof(titre), "une prise, de Record à CARD, %s%s", aux_touches ? "aux touches" : "au stylet", forte ? ", sur l'iPhone" : "");
    banc_titre(titre);
    repartir();
    prendre(FAUX_VOIX, 156);
    keep();
    VERIFIER(page_est("synth_note") && son()->source == SOURCE_PRISE && prise_cuite(), "KEEP : %s", ui_essai_page());
    VERIFIER(prise_cuite()->frequence == (forte ? 32728 : 16364), "la prise à %u Hz", prise_cuite()->frequence);
    char nom[NOM_MAX];
    snprintf(nom, sizeof(nom), "%s", son()->nom);

    // NOTE : START plus loin ; FILTER : la coupure plus basse.
    int depart = son_valeur(R_REC_START), coupure = son_valeur(P_COUPURE);
    if (aux_touches)
    {
        banc_touche(KEY_RIGHT);             // de TYPE à START
        regler_aux_touches(KEY_RIGHT, 6);
        // R : REC et les pages du tour, puis MIX, puis FILTER.
        for (int k = 0; k < 8 && !page_est("synth_filter"); k++)
            banc_touche(KEY_R);
        banc_touche(KEY_RIGHT);
        regler_aux_touches(KEY_DOWN, 4);
    }
    else
    {
        int x, y;
        VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "le carré de START");
        banc_glisser(x, y, x + 12, y);
        photo("prise-1-rec");
        banc_toucher(CIBLE_RAIL, RAIL_FILTER);
        glisser_case(CASE_CUTOFF, -40);
    }
    VERIFIER(page_est("synth_filter") && son_valeur(R_REC_START) > depart && son_valeur(P_COUPURE) == coupure - 40,
             "%s : START %d, CUTOFF %d", ui_essai_page(), son_valeur(R_REC_START), son_valeur(P_COUPURE));
    VERIFIER(son_modifie() && lu_par_le_synthe() == prise_cuite()->zones[0].ech, "le Lab joue la prise");

    // EXPORT : telle quelle, SAVE.
    if (aux_touches)
        avancer_de_lieux(3);
    else
        banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    banc_attendre(2);
    VERIFIER(page_est("export_form") && en_haut(1, "Sample") && en_haut(3, "Nothing in PUSH is on:"), "FORM : %s", ui_essai_lecture(3));
    photo("prise-2-form");
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, FORM_SAVE);
    banc_attendre(2);
    taper("voix");
    son_t avant = *son();
    garder(&cuite, prise_cuite());
    uint32_t nb = 0, nb2 = 0;
    memcpy(prise, prise_gardee(&nb), nb * sizeof(int16_t));
    enregistrer("voix", false);
    photo("prise-3-saved");
    // Une prise brute part avec son patch entier : TakoTakt DS la filtre.
    carte_porte("voix", &avant.patch, &cuite);

    // Une autre prise, plus courte, prend sa place dans la mémoire.
    prendre(FAUX_FRAPPE, 90);
    VERIFIER(!feuille_ouverte(), "enregistré : KEEP ne demande rien");
    keep();
    VERIFIER(prise_gardee(&nb2) && nb2 < nb && strcmp(son()->nom, nom),
             "une autre prise : %s", son()->nom);
    rouvrir(0, "Voix");
    VERIFIER(meme_son(son(), &avant), "la prise rouverte n'a pas ses réglages");
    VERIFIER(prise_gardee(&nb2) && nb2 == nb && !memcmp(prise_gardee(NULL), prise, nb * 2), "les échantillons de la prise");
    VERIFIER(pareil(&cuite, prise_cuite()) && lu_par_le_synthe() == prise_cuite()->zones[0].ech, "recuite, la même, et jouée");
    aller_onglet(LIEU_SYNTH, 0);
    for (int k = 0; k < TOUR_MAX && !page_est("synth_note"); k++)
        banc_touche(KEY_L);             // l'onglet retouché a fait son tour : L en remonte
    VERIFIER(page_est("synth_note"), "NOTE à la place d'OSC : %s", ui_essai_page());

    banc_titre(aux_touches ? "la même prise, poussée, aux touches" : "la même prise, poussée, au stylet");
    if (aux_touches)
    {
        touches(KEY_L, 3);                      // de NOTE à GRAIN, TONE, puis SPACE
        VERIFIER(page_est("push_space"), "L ×3 : %s", ui_essai_page());
        banc_touche(KEY_RIGHT);
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_LIEU, LIEU_PUSH);
        banc_toucher(CIBLE_RAIL, 3);
        banc_toucher(CIBLE_INTER, 3);
    }
    VERIFIER(son_valeur(R_SPACE_ON), "SPACE");
    aller_onglet(LIEU_EXPORT, RAIL_SAMPLE);
    appuyer_render();
    attendre_le_rendu();
    VERIFIER(rendu_sample() && lu_par_le_synthe() == rendu_sample()->zones[0].ech, "on entend le rendu");
    garder(&pousse, rendu_sample());
    patch_t neutre = *rendu_patch();
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_BOUTON, S_SAVE);
    banc_attendre(2);
    taper("nef");
    avant = *son();
    enregistrer("nef", false);
    carte_porte("nef", &neutre, &pousse);

    charger_usine(0);
    VERIFIER(!lu_par_le_synthe(), "un son d'usine : les oscillateurs");
    rouvrir(0, "Nef");
    VERIFIER(meme_son(son(), &avant) && son_valeur(R_SPACE_ON), "la prise poussée n'a pas sa recette");
    VERIFIER(lu_par_le_synthe() == prise_cuite()->zones[0].ech && pareil(&cuite, prise_cuite()), "le Lab rejoue la prise, pas le rendu");
    aller_onglet(LIEU_EXPORT, RAIL_SAMPLE);
    appuyer_render();
    attendre_le_rendu();
    VERIFIER(pareil(&pousse, rendu_sample()), "rouverte, elle ne rend pas le même sample");
}

// ---------------------------------------------------------------------------
// Celui des types : de la grille à la carte SD, tous ceux qui sont livrés

const char *export_form_essai(int quoi);    // EXPORT › FORM ; 4 : la ligne du poids

typedef struct
{
    int type;
    const char *pages[4];           // la sienne, puis d'autres de SYNTH et de PLAY
    const char *fichier, *nom;      // sur la carte
    const char *vue;                // ce que montre EXPORT › FORM
    faux_son_t son;
    int images;                     // le bouton tenu
    int autre;                      // le type où l'on passe, et d'où l'on revient
} parcours_t;
static const parcours_t PARCOURS[] =
{
    { TYPE_NOTE, { "synth_note", "synth_rec", "play_phrase", "play_keys" }, "note", "Note", "prise", FAUX_VOIX, 156, TYPE_KIT },
    { TYPE_KIT, { "synth_kit", "synth_rec_tranches", "play_beat", "play_pads" }, "kit", "Kit", "decoupe", FAUX_COUPS, 156, TYPE_LOOP },
    { TYPE_LOOP, { "synth_loop", "synth_rec_tranches", "play_loop", "play_slices" }, "boucle", "Boucle", "loop_mesures", FAUX_COUPS, 2, TYPE_KIT },
    { TYPE_WAVE, { "synth_wave", "synth_rec", "play_phrase", "play_keys" }, "vague", "Vague", "table", FAUX_VOIX, 156, TYPE_PLUCK },
    { TYPE_PLUCK, { "synth_pluck", "synth_rec", "play_phrase", "play_keys" }, "corde", "Corde", "corde", FAUX_FRAPPE, 100, TYPE_WAVE },
    { TYPE_TAPE, { "synth_tape", "synth_rec", "play_tape", "play_keys" }, "bande", "Bande", "tape", FAUX_VOIX, 156, TYPE_PLUCK },
    { TYPE_TALK, { "synth_talk", "synth_rec", "play_phrase", "play_talk" }, "mots", "Mots", "parole", FAUX_VOIX, 156, TYPE_PLUCK },
    { TYPE_CLOUD, { "synth_cloud", "synth_rec_grain", "play_phrase", "play_touch" }, "nuage", "Nuage", "cloud", FAUX_VOIX, 156, TYPE_PLUCK },
    { TYPE_PAD, { "synth_pad", "synth_rec_outils", "play_phrase", "play_keys" }, "nappe", "Nappe", "nappe", FAUX_VOIX, 156, TYPE_PLUCK },
};
#define NB_PARCOURS ((int)(sizeof(PARCOURS) / sizeof(PARCOURS[0])))

// « corde-page », pour les captures.
static void photo_de(const parcours_t *t, const char *quoi)
{
    char nom[40];
    snprintf(nom, sizeof(nom), "%s%s%s", t->fichier, quoi[0] ? "-" : "", quoi);
    photo(nom);
}

// Une corde, une table se calculent en route, sur la DS, et la nappe de MAKE sur l'iPhone :
// jusqu'à ce qu'elles jouent.
static void laisser_cuire(void)
{
    for (int i = 0; i < 900 && type_avance() >= 0; i++)
        banc_attendre(1);
    VERIFIER(type_avance() < 0, "la cuisson ne finit pas : %d", type_avance());
}

// La première ligne de l'écran du haut : le mot du type, et ce que la carte écrira. (D'un
// nuage, la prise ; sa nappe pour la DS ne s'y ajoute que dans EXPORT.)
static void ligne_du_haut(int type)
{
    char fin[40], poids[12];
    const bool sort = ui_essai_lieu() == LIEU_EXPORT;
    son_texte_poids(type == TYPE_NOTE || type == TYPE_KIT || type == TYPE_LOOP || (type == TYPE_CLOUD && !sort)
                        ? son_poids(son()) : carte_poids(son(), NULL), poids);
    snprintf(fin, sizeof(fin), " · %s %s", type_etiquette(type) && !(sort && type_sort_en_sample(type)) ? type_etiquette(type) : "SAMPLE",
             poids);
    const char *l = ui_essai_lecture(6);
    VERIFIER(strlen(l) > strlen(fin) && !strcmp(l + strlen(l) - strlen(fin), fin), "la première ligne : « %s », pas « …%s »", l, fin);
}

static uint32_t parties[128];       // les notes que le Lab a fait partir
static void compter(int quoi, int piste, int note, int velocite)
{
    (void)piste;
    (void)velocite;
    if (quoi == ESPION_ON)
        parties[note & 127]++;
}

static int notes_parties(void)
{
    int n = 0;
    for (int k = 0; k < 128; k++)
        n += parties[k] != 0;
    return n;
}

// La carte du son (SELECT) montre ces pages, et y mène.
static void la_carte_mene_a(const char *const *noms, int nb)
{
    for (int k = 0; k < nb; k++)
    {
        const page_t *p = page_nommee(noms[k]);
        banc_touche(KEY_SELECT);
        const int id = p ? plan_essai_id(p) : -1;
        VERIFIER(plan_ouvert() && id >= 0, "%s n'est pas dans la carte du son", noms[k]);
        if (id >= 0)
            banc_toucher(CIBLE_ONGLET, id);
        banc_attendre(2);
        VERIFIER(page_est(noms[k]), "la carte mène à %s, pas à %s", ui_essai_page(), noms[k]);
        if (!strcmp(noms[k], "synth_rec_tranches"))
        {
            // SLICE dit les touches que la page du type joue.
            photo(son_valeur(R_TYPE) == TYPE_KIT ? "kit-slice" : "boucle-slice");
            VERIFIER(prise_tranche_note(0) == prise_cuite()->zones[0].derniere, "SLICE commence sur %d, le sample sur %d",
                     prise_tranche_note(0), prise_cuite()->zones[0].derniere);
        }
    }
}

static void parcours_d_un_type(const parcours_t *t)
{
    const int type = t->type;
    static garde_t cuite;
    static int16_t prise[2 * GARDEE_MAX];
    char titre[80];
    snprintf(titre, sizeof(titre), "%s, de la grille à CARD, %s%s", type_mot(type), aux_touches ? "aux touches" : "au stylet",
             forte ? ", sur l'iPhone" : "");
    banc_titre(titre);
    repartir();
    prendre_un_type(type, t->son, t->images);
    photo_de(t, "");
    // (Le Lab propose peut-être un autre type : KEEP AS LOOP n'est qu'au stylet.)
    const int seul = banc_presente(CIBLE_BOUTON, REC_KEEP + 1) ? banc_au_stylet : -1;
    if (seul >= 0)
        banc_toucher(CIBLE_BOUTON, REC_KEEP);
    else
        keep();
    banc_attendre(4);
    if (seul >= 0)
        banc_au_stylet = seul;
    VERIFIER(page_est(t->pages[0]) && son_valeur(R_TYPE) == type && prise_cuite() && !son_modifie(), "KEEP : %s, %s",
             ui_essai_page(), type_mot(son_valeur(R_TYPE)));

    // Sa page : le réglage qui lui est propre.
    if (type == TYPE_KIT)
    {
        VERIFIER(prise_cuite()->nb_zones == 6, "%d coups", prise_cuite()->nb_zones);
        son_regler(R_KIT_HIT, 2);
        son_regler(R_KIT_TUNE, 3);
        son_regler(R_KIT_LEVEL, -4);
        son_regler(R_KIT_CHOKE, 1);
    }
    else if (type == TYPE_LOOP)
    {
        VERIFIER(prise_cuite()->nb_zones == 8 && prise_tempo(NULL, NULL), "%d tranches", prise_cuite()->nb_zones);
        son_regler(R_PLAY_PITCH, 2);
        son_regler(R_PLAY_TEMPO, 150);
    }
    else if (type == TYPE_WAVE)
    {
        laisser_cuire();
        VERIFIER(prise_cuite()->cycle == 256 && prise_cuite()->nb_cycles == 64, "%d cycles de %d", prise_cuite()->nb_cycles,
                 prise_cuite()->cycle);
        son_regler(R_WAVE_POSITION, 38);
        son_regler(R_WAVE_SCAN, 1);
        son_regler(R_WAVE_DEPTH, 60);
        son_regler(R_WAVE_CYCLES, 1);
    }
    else if (type == TYPE_PLUCK)
    {
        laisser_cuire();
        VERIFIER(prise_cuite()->nb_zones == 4, "%d zones", prise_cuite()->nb_zones);
        son_regler(R_PLUCK_DECAY, 45);
        son_regler(R_PLUCK_DAMP, 50);
    }
    else if (type == TYPE_TAPE)
    {
        son_regler(R_TAPE_SPEED, 80);
        son_regler(R_TAPE_SPIN, 3);
        son_regler(R_TAPE_WOW, 30);
        son_regler(R_REC_LOOP, REC_LOOP_ON);
    }
    else if (type == TYPE_TALK)
    {
        VERIFIER(prise_cuite()->nb_zones == 1 && (parole_jouee() != NULL) == forte && parole_lire()->nb > 0, "%d syllabes", parole_lire()->nb);
        son_regler(R_TALK_FLATTEN, 90);
        son_regler(R_TALK_FORMANT, 2);
        son_regler(R_TALK_GLIDE, 60);
        son_regler(R_TALK_CUTS, PAROLE_EQUAL);
    }
    else if (type == TYPE_CLOUD)
    {
        son_regler(R_CLOUD_PRESET, 3);
        son_regler(R_CLOUD_POSITION, 50);
        son_regler(R_CLOUD_WINDOW, 40);
    }
    else if (type == TYPE_PAD)
    {
        son_regler(R_PAD_SPAN, 45);
        son_regler(R_PAD_TONE, 8);
        son_regler(R_PAD_LENGTH, 1);
        banc_attendre(2);
        // Sur la DS, MAKE demande l'iPhone, et la prise se joue comme une note.
        VERIFIER(banc_presente(CIBLE_BOUTON, PAD_MAKE) == forte, "MAKE");
        if (forte)
        {
            // Lancée, elle se fait aussi hors de la page, et l'écran d'EXPORT le dit.
            banc_toucher(CIBLE_BOUTON, PAD_MAKE);
            VERIFIER(type_avance() >= 0, "MAKE ne part pas");
            banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
            banc_attendre(2);
            VERIFIER(type_avance() >= 0 && !strcmp(export_form_essai(4), "MAKING THE PAD"), "à %d %%, EXPORT dit « %s »", type_avance(),
                     export_form_essai(4));
            photo_de(t, "form-en-route");
            laisser_cuire();
            banc_attendre(2);
            VERIFIER(!strncmp(export_form_essai(4), "4.0 S LOOP", 10), "faite, EXPORT dit « %s »", export_form_essai(4));
            banc_ouvrir("synth_pad");
            VERIFIER(prise_cuite()->nb_zones == 1 && prise_cuite()->zones[0].boucle > 3 * SAMPLE_FREQ_PLEINE && pad_a_jour(), "la nappe : %u",
                     (unsigned)prise_cuite()->zones[0].boucle);
        }
    }
    else
        son_regler(R_REC_START, son_valeur(R_REC_START) + 6);
    banc_attendre(4);
    laisser_cuire();
    photo_de(t, "page");
    ligne_du_haut(type);

    // START : le motif d'un kit, les tranches d'une boucle, la phrase d'une note.
    memset(parties, 0, sizeof(parties));
    synthe_espion = compter;
    banc_touche(KEY_START);
    banc_attendre(type == TYPE_LOOP ? 200 : 120);
    VERIFIER(phrase_joue() && notes_parties() >= (type == TYPE_LOOP ? 8 : 2), "START : %d notes différentes", notes_parties());
    if (type == TYPE_KIT)
        for (int k = 0; k < 128; k++)
            VERIFIER(!parties[k] || (k >= kit_note(0) && k <= kit_note(5)), "le motif joue %d", k);

    // Les pages de PLAY : ce qu'on y tape reste au son.
    if (!aux_touches)
        la_carte_mene_a(t->pages, 4);
    if (type == TYPE_KIT && !aux_touches)
    {
        VERIFIER(phrase_joue(), "le motif s'est arrêté en route");
        banc_toucher(CIBLE_BOUTON, 0);              // RECORD de PADS
        for (int k = 0; k < 4; k++)
        {
            banc_toucher(CIBLE_TOUCHE, k);
            banc_attendre(11);
        }
        banc_toucher(CIBLE_BOUTON, 0);
        VERIFIER(son_valeur(R_PLAY_BEAT) == BEAT_YOURS && !beat_vide((const beat_yours_t *)type_detail()->motif), "YOURS est vide");
    }
    else if (type == TYPE_LOOP && !aux_touches)
    {
        banc_toucher(CIBLE_BOUTON, 0);              // RECORD de SLICES
        int x, y;
        VERIFIER(kit_centre(CIBLE_TOUCHE, 6, &x, &y), "le pad 7");
        for (int i = 0; i < 60; i++)
            banc_poser(x, y);
        banc_lever();
        banc_toucher(CIBLE_BOUTON, 0);
        int sept = 0;
        for (int k = 0; k < 8; k++)
            sept += type_detail()->ordre[k] == 7;
        VERIFIER(son_valeur(R_PLAY_ORDER) == ORDRE_YOURS && sept >= 2, "YOURS : la tranche 7 %d fois", sept);
    }
    else if (type == TYPE_TAPE && !aux_touches)
    {
        // La bande tirée par le stylet, à rebours : la tête recule. PLAY ne change pas le son.
        banc_touche(KEY_START);
        banc_attendre(90);
        const son_t son_avant = *son();
        banc_ouvrir("play_tape");
        // (Lancée d'abord, qu'elle soit loin de START : tirée au-delà, la boucle la ramène à END.)
        banc_poser(70, 60);
        banc_lever();
        banc_attendre(50);
        for (int i = 0; i < 6; i++)
            banc_poser(70, 60);
        const int tete = prise_tete();
        for (int i = 1; i <= 12; i++)
            banc_poser(70 + 2 * i, 60);
        VERIFIER(tete > 0 && prise_tete() >= 0 && prise_tete() < tete, "la bande tirée : de %d à %d", tete, prise_tete());
        banc_lever();
        photo_de(t, "play");
        VERIFIER(meme_son(son(), &son_avant), "PLAY › TAPE a changé le son");
        banc_ouvrir("play_keys");
        banc_touche(KEY_START);
        VERIFIER(phrase_joue(), "la phrase ne repart pas");
    }
    else if (type == TYPE_CLOUD && !aux_touches)
    {
        // TOUCH : l'endroit et la taille sous le stylet, sans rien écrire au son.
        const son_t son_avant = *son();
        banc_ouvrir("play_touch");
        for (int i = 0; i < 20; i++)
            banc_poser(60 + 4 * i, 90 - i);
        VERIFIER(jeu_cloud_etat().touche && (!forte || synthe_grain_tete(PISTE_LABO, NULL) >= 0), "le stylet ne tient pas le nuage");
        photo_de(t, "play");
        banc_lever();
        VERIFIER(!jeu_cloud_etat().tenu && meme_son(son(), &son_avant), "le stylet levé, le nuage ne revient pas");
    }
    banc_touche(KEY_START);
    VERIFIER(!phrase_joue() && !beat_joue() && !boucle_joue(), "START n'arrête pas");
    synthe_espion = NULL;

    // EXPORT : sa forme, SAVE, et ce qui est sur la carte.
    if (aux_touches)
        while (ui_essai_lieu() != LIEU_EXPORT)
            avancer_de_lieux(1);
    else
        banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    banc_attendre(2);
    VERIFIER(page_est("export_form"), "FORM : %s", ui_essai_page());
    VERIFIER(!strcmp(haut_vue_nom(), t->vue), "FORM d'%s montre « %s »", type_un(type), haut_vue_nom());
    photo_de(t, "form");
    ligne_du_haut(type);
    appuyer_plein(FORM_SAVE);
    banc_attendre(2);
    taper(t->fichier);
    const son_t avant = *son();
    const detail_types_t detail = *type_detail();
    garder(&cuite, prise_cuite());
    uint32_t nb = 0, nb2 = 0;
    memcpy(prise, prise_gardee(&nb), nb * sizeof(int16_t));
    uint32_t nappe = 0;
    const uint32_t poids = carte_poids(son(), &nappe);
    VERIFIER((nappe > 0) == (type == TYPE_CLOUD && forte), "%u octets de nappe", (unsigned)nappe);
    enregistrer(t->fichier, false);
    carte_porte_avec(t->fichier, &avant.patch, &cuite, nappe);
    VERIFIER(poids == cuite.octets + nappe, "annoncé %u octets, %u écrits", (unsigned)poids, (unsigned)(cuite.octets + nappe));

    // Un autre son, puis celui-ci rouvert : tout y est.
    charger_usine(0);
    VERIFIER(!lu_par_le_synthe() && son()->source == SOURCE_OSC, "un son d'usine");
    rouvrir(0, t->nom);
    laisser_cuire();
    VERIFIER(meme_son(son(), &avant) && son_valeur(R_TYPE) == type && !memcmp(type_detail(), &detail, sizeof(detail)),
             "rouvert, il n'a pas ses réglages");
    VERIFIER(prise_gardee(&nb2) && nb2 == nb && !memcmp(prise_gardee(NULL), prise, nb * 2), "les échantillons de la prise");
    VERIFIER(pareil(&cuite, prise_cuite()) && lu_par_le_synthe() == prise_cuite()->zones[0].ech, "recuit, le même, et joué");

    // Changé de type et revenu, par la case TYPE : le même son.
    aller_onglet(LIEU_SYNTH, 0);
    for (int k = 0; k < TOUR_MAX && !page_est(t->pages[0]); k++)
        banc_touche(KEY_L);
    VERIFIER(page_est(t->pages[0]), "sa page : %s", ui_essai_page());
    banc_attendre(30);
    // (Hors de sa page : START et END d'un coup ne sont au son que pendant qu'elle est ouverte.)
    banc_ouvrir("sound_history");
    const son_t rouvert = *son();
    banc_ouvrir(t->pages[0]);
    banc_attendre(30);
    const int autre = t->autre;
    if (aux_touches)
    {
        while (page_focus() > 0)
            banc_touche(KEY_LEFT);
        regler_aux_touches(autre > type ? KEY_RIGHT : KEY_LEFT, 1);
    }
    else
        glisser_case(0, autre > type ? 8 : -8);
    if (son_valeur(R_TYPE) != autre)        // combien de pixels font un cran n'est pas l'affaire de cet essai
        son_regler(R_TYPE, autre);
    banc_attendre(30);
    laisser_cuire();
    VERIFIER(son_valeur(R_TYPE) == autre && page_est(type_page(autre)) && !pareil(&cuite, prise_cuite()), "changé en %s : %s",
             type_mot(son_valeur(R_TYPE)), ui_essai_page());
    banc_ouvrir("sound_history");           // (hors de sa page, qui cale une boucle une fois posée)
    while (historique_ici() + 1 < historique_nb_lignes() - 1 && historique_revenir(historique_ici() + 1))
        ;
    banc_attendre(2);
    laisser_cuire();
    VERIFIER(meme_son(son(), &rouvert) && pareil(&cuite, prise_cuite()), "défait, %s ne revient pas : %s", type_mot(type),
             type_mot(son_valeur(R_TYPE)));
    type_changer(autre);
    type_changer(type);
    laisser_cuire();
    VERIFIER(son_valeur(R_TYPE) == type && pareil(&cuite, prise_cuite()), "revenu à %s, un autre sample", type_mot(type));
}

// ---------------------------------------------------------------------------
// Celui du sampler, sur l'iPhone : importer, couper, mettre en nuage, rendre, enregistrer

enum { TOUR_GRAIN = 1, TOUR_TOOLS, TOUR_SLICE };
#define FEUILLE_PRESETS 3
#define CLOUD_RENDER 5

// Quatre coups d'une demi-seconde, à 44,1 kHz, en stéréo : un fichier de l'ordinateur.
#define NB_COUPS 4
static void deposer_un_break(void)
{
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    mkdir(FAUX_CARTE_RACINE "/takotakt/import", 0777);
    wav_ecrit_t w;
    VERIFIER(wav_creer(&w, FAUX_CARTE_RACINE "/takotakt/import/break.wav", 44100, 2), "le WAV ne s'écrit pas");
    for (int i = 0; i < NB_COUPS * 22050; i++)
    {
        const double t = (i % 22050) / 44100.0;
        const double v = 14000 * exp(-t / 0.12) * sin(2 * M_PI * (i / 22050 % 2 ? 330 : 110) * t);
        const int16_t e[2] = { (int16_t)v, (int16_t)(v * 0.8) };
        wav_ecrire(&w, e, 1);
    }
    VERIFIER(wav_finir(&w), "l'en-tête du WAV");
}

// La page « nom » du tour de l'onglet ouvert : l'onglet touché de nouveau, ou R.
static void tourner(int rang, const char *nom)
{
    for (int k = 0; k < 6 && !page_est(nom); k++)
    {
        if (aux_touches)
            banc_touche(KEY_R);
        else
            banc_toucher(CIBLE_RAIL, rang);
        banc_attendre(2);
    }
    VERIFIER(page_est(nom), "le tour ne mène pas à %s : %s", nom, ui_essai_page());
}

static void parcours_du_sampler(void)
{
    static garde_t rendu_, second;
    char titre[80];
    snprintf(titre, sizeof(titre), "un WAV importé, coupé, mis en nuage, rendu, %s", aux_touches ? "aux touches" : "au stylet");
    banc_titre(titre);
    repartir();
    deposer_un_break();

    // NEW › IMPORT : le fichier devient la prise d'un son neuf, NOTE s'ouvre.
    aller_onglet(LIEU_SOUND, RAIL_NEW);
    tourner(RAIL_NEW, "sound_import");
    banc_attendre(6);
    VERIFIER(en_haut(1, "break"), "le fichier choisi : %s", ui_essai_lecture(1));
    photo("sampler-1-import");
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_LIGNE, 0);
    for (int i = 0; i < 1200 && !page_est("sound_type"); i++)
        banc_attendre(1);
    choisir_un_type(TYPE_NOTE);
    banc_attendre(2);
    VERIFIER(page_est("synth_note") && prise_de(son()) && !strcmp(son()->nom, "break"), "importé : %s, %s", ui_essai_page(),
             son()->nom);

    // SLICE : Hits, une touche par coup.
    tourner(0, "synth_rec_tranches");
    if (aux_touches)
        banc_touche(KEY_A);
    else
        banc_toucher(CIBLE_CASE, 0);
    banc_attendre(2);
    uint32_t bords[TRANCHES_MAX + 1];
    VERIFIER(son_valeur(R_SLICE_MODE) == SLICE_HITS && prise_tranches(bords) == NB_COUPS && prise_cuite()->nb_zones == NB_COUPS,
             "SLICES %d : %d tranches", son_valeur(R_SLICE_MODE), prise_tranches(bords));
    photo("sampler-2-slice");

    // GRAIN : le nuage tout fait « Rain ». (R, ou l'onglet, fait le tour jusqu'à lui.)
    if (aux_touches)
    {
        for (int k = 0; k < 3; k++)
            banc_touche(KEY_L);
        VERIFIER(page_est("synth_rec_grain") || page_est("synth_rec_outils") || page_est("synth_rec"), "L : %s", ui_essai_page());
        while (page_est("synth_rec_outils"))
            banc_touche(KEY_L);
    }
    tourner(0, "synth_rec_grain");
    if (aux_touches)
    {
        // De feuille en feuille, jusqu'à PRESETS et sa rangée de nuages.
        for (int k = 0; k < 8 && !en_haut(0, "CLOUD PRESET"); k++)
            banc_touche(KEY_DOWN);
        for (int k = 0; k < NB_NUAGES && !en_haut(1, "Rain"); k++)
            banc_touche(KEY_RIGHT);
        VERIFIER(en_haut(0, "CLOUD PRESET") && en_haut(1, "Rain"), "la croix sur les nuages : %s, %s", ui_essai_lecture(0),
                 ui_essai_lecture(1));
        banc_touche(KEY_A);
    }
    else
    {
        banc_toucher(CIBLE_ONGLET, FEUILLE_PRESETS);
        banc_toucher(CIBLE_BOUTON, NUAGE_PLUIE);
    }
    banc_attendre(2);
    VERIFIER(son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS && son_valeur(R_SLICE_MODE) == SLICE_HITS, "Rain : MODE %d",
             son_valeur(R_CLOUD_MODE));
    photo("sampler-3-grain");
    // Chaque touche joue le nuage de sa tranche.
    for (int k = 0; k < NB_COUPS; k++)
    {
        labo_silence();
        labo_note_on(prise_tranche_note(k), 100);
        int crete = 0;
        for (int i = 0; i < 20; i++)
        {
            int fin;
            banc_attendre(1);
            const int16_t *e = labo_ecoute(&fin);
            for (int j = 0; j < 2048; j++)
                crete = abs(e[j]) > crete ? abs(e[j]) : crete;
        }
        VERIFIER(crete > 500, "la tranche %d ne s'entend pas en nuage : %d", k, crete);
        labo_note_off(prise_tranche_note(k));
    }
    labo_silence();

    // EXPORT › CLOUD : RENDER, puis l'écoute.
    aller_onglet(LIEU_EXPORT, RAIL_FORM);
    banc_attendre(2);
    photo("sampler-4-form");
    aller_onglet(LIEU_EXPORT, RAIL_SAMPLE);
    VERIFIER(banc_presente(CIBLE_BOUTON, S_RENDER), "SAMPLE ne propose pas de rendre le nuage");
    photo("sampler-5-sample");
    tourner(RAIL_SAMPLE, "export_grain");
    appuyer_plein(CLOUD_RENDER);
    VERIFIER(rendu()->etat == RENDU_EN_COURS, "RENDER");
    attendre_le_rendu();
    VERIFIER(page_est("export_sample") && lu_par_le_synthe() == rendu_sample()->zones[0].ech, "on entend le rendu : %s",
             ui_essai_page());
    garder(&rendu_, rendu_sample());
    patch_t neutre = *rendu_patch();

    // SAVE.
    appuyer_plein(S_SAVE);
    banc_attendre(2);
    taper("pluie");
    const son_t avant = *son();
    enregistrer("pluie", false);
    photo("sampler-6-saved");
    carte_porte("pluie", &neutre, &rendu_);

    // Rouvert : la prise, ses tranches et son nuage ; rendu de nouveau, le même sample.
    charger_usine(0);
    rouvrir(0, "Pluie");
    VERIFIER(meme_son(son(), &avant) && prise_cuite() && prise_cuite()->nb_zones == NB_COUPS
             && son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS, "le son rouvert n'a pas ses tranches ou son nuage");
    aller_onglet(LIEU_EXPORT, RAIL_SAMPLE);
    appuyer_render();
    attendre_le_rendu();
    VERIFIER(pareil(&rendu_, rendu_sample()), "rouvert, il ne rend pas le même sample");
    garder(&second, rendu_sample());
}

static int nb_sons(void)
{
    static fiche_son_t liste[8];
    return carte_lister(liste, 8);
}

// X tenu, on entend le départ : ni rendu, ni enregistrement de ce son-là.
static void essai_sous_x(void)
{
    banc_titre("X tenu : RENDER et SAVE attendent, puis enregistrent le bon son");
    repartir();
    deposer_un_break();
    aller_onglet(LIEU_SOUND, RAIL_NEW);
    tourner(RAIL_NEW, "sound_import");
    banc_attendre(6);
    banc_toucher(CIBLE_LIGNE, 0);
    for (int i = 0; i < 1200 && !page_est("sound_type"); i++)
        banc_attendre(1);
    choisir_un_type(TYPE_NOTE);
    son_regler(R_TOOL_PITCH, 5);
    tourner(0, "synth_rec_outils");
    banc_attendre(2);
    uint32_t nb, nb2;
    int16_t *depart = malloc(prise_gardee_max() * sizeof(int16_t)), *haute = malloc(prise_gardee_max() * sizeof(int16_t));
    memcpy(depart, prise_gardee(&nb), nb * sizeof(int16_t));
    for (int i = 0; i < 2000 && !banc_presente(CIBLE_BOUTON, 1); i++)
        banc_attendre(1);
    banc_toucher(CIBLE_BOUTON, 1);              // PITCH
    for (int i = 0; i < 3000 && !historique_changements(); i++)
        banc_attendre(1);
    memcpy(haute, prise_gardee(&nb2), nb2 * sizeof(int16_t));
    VERIFIER(historique_changements() == 1 && nb2 == nb && memcmp(depart, haute, nb * sizeof(int16_t)), "PITCH");

    char fichier[FICHIER_MAX];
    banc_tenir(KEY_X, 3);
    VERIFIER(historique_prise_ailleurs() && !memcmp(prise_gardee(NULL), depart, nb * sizeof(int16_t)), "X : la prise du départ");
    VERIFIER(!carte_enregistrer(son(), fichier) && nb_sons() == 0, "X tenu, un son s'enregistre");
    son_t nuage = *son();
    son_ecrire(&nuage, R_CLOUD_MODE, CLOUD_GRAINS);
    VERIFIER(!rendu_commencer(&nuage), "X tenu, un rendu commence");
    banc_attendre(2);
    VERIFIER(!historique_prise_ailleurs() && !memcmp(prise_gardee(NULL), haute, nb * sizeof(int16_t)), "X lâché : la sienne");

    // Par la page : SAVE touché, X encore tenu. « Saving… » lâche X, et le bon son part.
    aller_onglet(LIEU_EXPORT, RAIL_SAVE);
    banc_attendre(2);
    int x = 0, y = 0;
    kit_centre(CIBLE_BOUTON, B_CLAVIER_OK, &x, &y);
    banc_tenir(KEY_X, 3);
    for (int i = 0; i < 3; i++)
        banc_image(KEY_X, true, x, y);
    for (int i = 0; i < 8; i++)
        banc_image(KEY_X, false, 0, 0);
    banc_attendre(3);
    son_t lu;
    VERIFIER(nb_sons() == 1 && carte_charger("break", &lu) && !memcmp(prise_gardee(NULL), haute, nb * sizeof(int16_t)),
             "X tenu pendant SAVE : %d sons, ou la prise du départ", nb_sons());
    free(depart);
    free(haute);
}

// ---------------------------------------------------------------------------
// Ce qui rate en route

// Un son poussé, court à rendre : TONE, une zone. Sur EXPORT › SAMPLE.
static void preparer_court(void)
{
    repartir();
    banc_toucher(CIBLE_LIEU, LIEU_PUSH);
    banc_toucher(CIBLE_RAIL, 4);
    banc_toucher(CIBLE_INTER, 4);
    banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    banc_toucher(CIBLE_RAIL, RAIL_SAMPLE);
    glisser_case(2, -60);
    VERIFIER(son_valeur(R_TONE_ON) && son_valeur(R_EXPORT_ZONES) == 0 && page_est("export_sample"), "TONE, une zone");
}

// La ligne du poids et du temps, en bas de la page SAMPLE : une empreinte.
static uint32_t ligne_du_poids(void)
{
    uint32_t h = 1;
    for (int y = 133; y < 160; y++)
        for (int x = 0; x < LARGEUR; x++)
            h = sig(h, dessin_image(BAS)[y * LARGEUR + x]);
    return h;
}

// L'onglet SAVE sans rendu : il le dit, et mène au rendu ; rien ne s'écrit.
static void save_refuse(const char *pourquoi)
{
    banc_toucher(CIBLE_RAIL, RAIL_SAVE);
    banc_attendre(2);
    VERIFIER(page_est("export_save") && !clavier_ouvert() && banc_presente(CIBLE_BOUTON, SAVE_RENDER), "%s : SAVE propose un nom",
             pourquoi);
}

static void essai_rates(void)
{
    mode = "stylet";
    aux_touches = false;
    banc_titre("annuler le rendu, puis SAVE par le rail : pas encore rendu");
    preparer_court();
    appuyer_render();
    banc_attendre(8);
    son_t avant = *son();
    banc_toucher(CIBLE_BOUTON, S_CANCEL);
    VERIFIER(rendu()->etat == RENDU_ANNULE && !labo_est_muet() && !rendu_sample() && banc_presente(CIBLE_BOUTON, S_RENDER)
             && meme_son(son(), &avant), "CANCEL");
    save_refuse("annulé");
    VERIFIER(en_haut(0, "SAVE") && en_haut(1, "Render"), "en haut : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    banc_toucher(CIBLE_BOUTON, SAVE_RENDER);
    VERIFIER(page_est("export_sample") && banc_presente(CIBLE_BOUTON, S_RENDER), "RENDER y mène");
    appuyer_render();
    attendre_le_rendu();

    banc_titre("un réglage retouché après le rendu : oublié, SAVE ne l'écrit pas");
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    banc_toucher(CIBLE_RAIL, RAIL_FILTER);
    VERIFIER(rendu_de(son()) && rendu_sample(), "changer de page garde le rendu");
    uint32_t poids = son_poids(son());
    glisser_case(CASE_CUTOFF, 9);
    VERIFIER(son_poids(son()) == poids && rendu()->etat == RENDU_REPOS && !rendu_sample(), "le même poids, et pourtant oublié");
    banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    save_refuse("retouché");
    VERIFIER(nb_sons() == 0, "un rendu périmé est sur la carte");
    // Un retour dans HISTORY aussi.
    banc_toucher(CIBLE_BOUTON, SAVE_RENDER);
    appuyer_render();
    attendre_le_rendu();
    banc_toucher(CIBLE_LIEU, LIEU_SOUND);
    banc_toucher(CIBLE_RAIL, RAIL_HISTORY);
    banc_toucher(CIBLE_LIGNE, 1);
    VERIFIER(historique_ici() == 1 && rendu()->etat == RENDU_REPOS, "HISTORY : la ligne %d, le rendu %d", historique_ici(),
             rendu()->etat);
    banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    save_refuse("revenu en arrière");

    banc_titre("trop lourd : ni rendu, ni enregistré ; plus léger, il se rend");
    banc_toucher(CIBLE_BOUTON, SAVE_RENDER);
    glisser_case(2, 60);                        // ZONES : 8
    banc_toucher(CIBLE_CASE, 5);                // STEREO
    banc_attendre(2);
    VERIFIER(son_poids(son()) > SAMPLES_MAX && !banc_presente(CIBLE_BOUTON, S_RENDER) && en_haut(0, "SIZE"), "%u octets",
             (unsigned)son_poids(son()));
    photo("trop-lourd");
    save_refuse("trop lourd");
    VERIFIER(en_haut(1, "Too big"), "en haut : %s", ui_essai_lecture(1));
    photo("trop-lourd-save");
    banc_toucher(CIBLE_BOUTON, SAVE_RENDER);
    banc_toucher(CIBLE_CASE, 5);
    glisser_case(2, -84);
    VERIFIER(banc_presente(CIBLE_BOUTON, S_RENDER) && son_valeur(R_EXPORT_ZONES) == 0, "plus léger : RENDER");

    banc_titre("la mémoire manque : la page le dit, le son n'a rien");
    banc_attendre(2);
    uint32_t sans = ligne_du_poids();
    avant = *son();
    rendu_sans_memoire = true;
    appuyer_render();
    banc_attendre(2);
    VERIFIER(rendu()->etat != RENDU_EN_COURS && !labo_est_muet() && banc_presente(CIBLE_BOUTON, S_RENDER) && meme_son(son(), &avant),
             "RENDER sans mémoire");
    VERIFIER(ligne_du_poids() != sans, "la page ne le dit pas");
    photo("sans-memoire");
    save_refuse("sans mémoire");
    banc_toucher(CIBLE_BOUTON, SAVE_RENDER);
    appuyer_render();
    banc_toucher(CIBLE_CASE, 3);                // HEAD : un autre son
    banc_attendre(2);
    glisser_case(3, -12);
    banc_attendre(2);
    VERIFIER(meme_son(son(), &avant) && ligne_du_poids() == sans, "le son changé : le refus s'efface");
    rendu_sans_memoire = false;
    appuyer_render();
    attendre_le_rendu();

    banc_titre("la carte refuse d'écrire, ou la page se quitte avant : rien d'écrit, rien de perdu");
    banc_toucher(CIBLE_BOUTON, S_SAVE);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK);
    banc_toucher(CIBLE_RAIL, RAIL_FORM);
    banc_attendre(4);
    VERIFIER(page_est("export_form") && nb_sons() == 0 && son_modifie(), "quittée avant d'écrire : %d sons", nb_sons());
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    fclose(fopen(FAUX_CARTE_RACINE "/takotakt/sons", "w"));
    banc_toucher(CIBLE_RAIL, RAIL_SAVE);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK);
    banc_attendre(3);
    VERIFIER(clavier_ouvert() && banc_presente(CIBLE_TOUCHE, 0) && en_haut(1, "Failed") && son_modifie() && rendu_de(son()),
             "l'échec : %s", ui_essai_lecture(1));
    remove(FAUX_CARTE_RACINE "/takotakt/sons");
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK);
    banc_attendre(3);
    VERIFIER(nb_sons() == 1 && !son_modifie(), "la carte revenue : SAVE écrit");
}

// SAVE FIRST : enregistrer, puis reprendre ce qu'on avait demandé.
static void essai_save_first(void)
{
    for (int k = 0; k < 2; k++)
    {
        aux_touches = k == 1;
        mode = k ? "touches" : "stylet";
        banc_titre(k ? "SAVE FIRST puis CONTINUE, aux touches" : "SAVE FIRST puis CONTINUE, au stylet");
        repartir();
        son_regler(P_COUPURE, 70);
        charger_usine(2);
        VERIFIER(feuille_ouverte(), "pas de question");
        if (k)
            banc_touche(KEY_A);
        else
            banc_toucher(CIBLE_BOUTON, FEUILLE_OUI);
        banc_attendre(2);
        taper("doux");
        enregistrer("doux", false);
        VERIFIER(banc_presente(CIBLE_BOUTON, SAVED_CONTINUE) && !banc_presente(CIBLE_BOUTON, SAVED_NEW) && !strcmp(son()->nom, "Doux"),
                 "CONTINUE à la place de NEW SOUND");
        photo("save-first");
        if (k)
            banc_touche(KEY_A);
        else
            banc_toucher(CIBLE_BOUTON, SAVED_CONTINUE);
        banc_attendre(2);
        VERIFIER(page_est("sound_library") && !strcmp(son()->nom, PREREGLAGES[2].nom) && !son_modifie() && !feuille_ouverte()
                 && !sound_attente(), "repris : %s, %s", ui_essai_page(), son()->nom);

        // CARD : le même chemin, par LOAD.
        son_regler(P_COUPURE, 60);
        aller_onglet(LIEU_SOUND, RAIL_CARD);
        appuyer_plein(CARD_LOAD);
        VERIFIER(feuille_ouverte(), "LOAD : pas de question");
        appuyer_plein(FEUILLE_OUI);
        banc_attendre(2);
        taper("autre");
        enregistrer("autre", false);
        appuyer_plein(SAVED_CONTINUE);
        banc_attendre(2);
        VERIFIER(page_est("sound_card") && !strcmp(son()->nom, "Doux") && son_valeur(P_COUPURE) == 70 && nb_sons() == 2,
                 "LOAD repris : %s, %s", ui_essai_page(), son()->nom);
    }

    banc_titre("SAVE FIRST sur LOAD, le fichier abîmé entre-temps : CARD le dit");
    son_regler(P_COUPURE, 50);
    banc_toucher(CIBLE_BOUTON, CARD_LOAD);
    banc_toucher(CIBLE_BOUTON, FEUILLE_OUI);
    banc_attendre(2);
    taper("tiers");
    enregistrer("tiers", false);
    fclose(fopen(FAUX_CARTE_RACINE "/takotakt/sons/doux.son", "w"));
    banc_toucher(CIBLE_BOUTON, SAVED_CONTINUE);
    banc_attendre(2);
    VERIFIER(page_est("sound_card") && en_haut(1, "Unreadable") && !strcmp(son()->nom, "Tiers"), "%s : %s, %s", ui_essai_page(),
             ui_essai_lecture(1), son()->nom);

    // Une prise pas gardée n'existe que là : SAVE FIRST ne la perd pas, même
    // si le son d'avant doit d'abord se rendre.
    aux_touches = false;
    mode = "stylet";
    banc_titre("SAVE FIRST sur KEEP : le son d'avant se rend, s'enregistre, et la prise est gardée");
    preparer_court();
    prendre(FAUX_VOIX, 156);
    keep();
    VERIFIER(feuille_ouverte(), "KEEP : pas de question");
    banc_toucher(CIBLE_BOUTON, FEUILLE_OUI);
    banc_attendre(2);
    VERIFIER(page_est("export_save") && banc_presente(CIBLE_BOUTON, SAVE_RENDER), "à rendre d'abord : %s", ui_essai_page());
    banc_toucher(CIBLE_BOUTON, SAVE_RENDER);
    appuyer_render();
    attendre_le_rendu();
    banc_toucher(CIBLE_BOUTON, S_SAVE);
    banc_attendre(2);
    taper("grain");
    enregistrer("grain", false);
    photo("save-first-prise");
    banc_toucher(CIBLE_BOUTON, SAVED_CONTINUE);
    banc_attendre(2);
    VERIFIER(page_est("synth_note") && son()->source == SOURCE_PRISE && prise_cuite() && lu_par_le_synthe() == prise_cuite()->zones[0].ech,
             "la prise gardée : %s", ui_essai_page());

    banc_titre("SAVE FIRST abandonné : rien ne se reprend plus tard");
    repartir();
    son_regler(P_COUPURE, 70);
    charger_usine(2);
    banc_toucher(CIBLE_BOUTON, FEUILLE_OUI);
    banc_attendre(2);
    VERIFIER(sound_attente() && !strncmp(sound_attente(), "LOADING ", 8), "en attente : %s", sound_attente() ? sound_attente() : "rien");
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_ANNULER);
    VERIFIER(page_est("sound_library") && !sound_attente() && son_modifie(), "CANCEL : %s", ui_essai_page());
    banc_toucher(CIBLE_LIEU, LIEU_EXPORT);
    banc_toucher(CIBLE_RAIL, RAIL_SAVE);
    banc_attendre(2);
    taper("seul");
    enregistrer("seul", false);
    VERIFIER(banc_presente(CIBLE_BOUTON, SAVED_NEW) && !banc_presente(CIBLE_BOUTON, SAVED_CONTINUE), "SAVED ordinaire : NEW SOUND");
}

int main(void)
{
    for (int k = 0; k < 2; k++)
    {
        aux_touches = k == 1;
        mode = k ? "touches" : "stylet";
        banc_au_stylet = 0;
        parcours_des_planches();
        parcours_d_une_prise();
        for (int t = 0; t < NB_PARCOURS; t++)
            parcours_d_un_type(&PARCOURS[t]);
        VERIFIER(!k || banc_au_stylet == 0, "aux touches, le stylet a servi %d fois", banc_au_stylet);
    }
    // La prise de l'iPhone : le même parcours, au stylet, à 32 kHz.
    aux_touches = false;
    mode = "iphone";
    forte = true;
    parcours_d_une_prise();
    for (int t = 0; t < NB_PARCOURS; t++)
        parcours_d_un_type(&PARCOURS[t]);
    essai_sous_x();
    for (int k = 0; k < 2; k++)
    {
        aux_touches = k == 1;
        mode = k ? "iphone-touches" : "iphone";
        banc_au_stylet = 0;
        parcours_du_sampler();
        VERIFIER(!k || banc_au_stylet == 0, "le sampler aux touches, le stylet a servi %d fois", banc_au_stylet);
    }
    aux_touches = false;
    mode = "iphone";
    essai_save_first();
    forte = false;
    aux_touches = true;
    mode = "touches";
    essai_rates();
    essai_save_first();
    faux_carte_vider();
    return banc_bilan("parcours");
}
