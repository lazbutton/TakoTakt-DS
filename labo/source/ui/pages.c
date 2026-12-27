// TakoTakt Lab : la table des pages et le socle de l'écran du bas.
//
//   0 – 21    le rail : les pages du lieu
//   23 – 161  la page : un graphe qu'on attrape, des cases
//   162 – 191 les cinq lieux, et la lecture
//
// Les gestes communs sont ici, pour que toutes les pages les aient pareils :
// la croix d'une case à l'autre ; A tenu + croix règle la case (← → ±1, ↑ ↓
// ±10) ; A seul : le choix suivant, l'interrupteur, le bouton plein ; le
// stylet qui glisse sur une case la règle (à droite ou en haut : plus) ; B
// ramène à la page d'avant ; L et R : l'onglet d'avant, d'après, du rail (de
// SYNTH à PUSH et retour, dans l'ordre de la chaîne) ; SELECT : la carte de
// toutes les pages (plan.c) ; X tenu : le son de départ ; Y tenu : l'accord
// d'essai ; START : la phrase.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ds/coque.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/type.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"

// Les pages attendues : celles du tableau de labo/PLAN.md. L'essai
// d'interface vérifie que chacune est là ; une page de plus s'inscrit sans
// passer par ici.
const char *const PAGES_DU_PLAN[] =
{
    "sound_library", "sound_new", "sound_projet", "sound_history", "sound_card", "record",
    "synth_osc", "synth_mix", "synth_filter", "synth_env", "synth_lfo", "synth_amp", "synth_rec",
    "push_accueil", "push_stack", "push_motion", "push_chorus", "push_space", "push_tone",
    "play_phrase", "play_keys",
    "export_form", "export_sample", "export_save",
    // Celles de PLAN-SAMPLER.md (fiche E02) : GRAIN dans le rail de PUSH ; les
    // autres dans le tour de leur onglet (REC, NEW, SAMPLE), vides d'ici leur fiche.
    "push_grain", "synth_rec_grain", "synth_rec_outils", "synth_rec_tranches", "synth_rec_prises",
    "sound_import", "export_grain",
    // Celles de PLAN-TYPES.md (fiche T00), vides d'ici leur fiche : la grille des
    // types ; la page de chaque type au premier rang de SYNTH ; ce que PLAY y gagne.
    "sound_type", "synth_note", "synth_kit", "synth_loop", "synth_wave", "synth_pluck", "synth_talk", "synth_cloud",
    "synth_pad", "synth_tape", "play_beat", "play_pads", "play_loop", "play_slices", "play_talk", "play_touch", "play_tape",
    NULL
};

static const char *const LIEUX[NB_LIEUX] = { "SOUND", "SYNTH", "PUSH", "PLAY", "EXPORT" };

#define PAGES_MAX 80
static const page_t *PAGES[PAGES_MAX];
static int nb_pages;

#define B_FEUILLE_NON 0xF00
#define B_FEUILLE_OUI 0xF01
#define FEUILLE_TEXTE 48

static struct
{
    int page;                   // celle qui est à l'écran (son rang dans PAGES), −1 avant ui_init
    int page_dessinee;
    int derniere[NB_LIEUX];     // la dernière page de chaque lieu
    int8_t focus[PAGES_MAX];    // la case que tient la croix, page par page
    bool a_tenu, a_servi;       // A est tenu ; la croix a réglé pendant ce temps
    bool pose, ignore;          // le stylet est posé ; ce contact a déjà servi (le rail, un lieu)
    stylet_t st;
    int case_depart;            // la valeur de la case au posé
    bool case_glisse;
    bool x_tenu;
    bool pince;                 // deux doigts sont posés
    int pince_page;             // la page qui les a reçus
    pince_t pi;
    // Le retour et la carte du son
    int avant[2];               // les deux dernières pages d'un rail : celle-ci, celle d'avant (−1 : aucune)
    bool plan_dessine;
    // La feuille
    bool feuille, feuille_dessinee;
    char f_sur[FEUILLE_TEXTE], f_titre[FEUILLE_TEXTE], f_lignes[3][FEUILLE_TEXTE], f_non[16], f_oui[16];
    void (*f_reponse)(bool oui);
} U = { .page = -1 };

void pages_inscrire(const page_t *p)
{
    // Un type est livré quand sa page de SYNTH a un dessin (modele/type.h) : c'est
    // ici qu'on le sait.
    static uint32_t livres;
    for (int t = 0; t < NB_TYPES; t++)
        if (p->dessiner && !strcmp(p->nom, type_page(t)))
            livres |= 1u << t;
    type_livres_poser(livres);
    if (nb_pages < PAGES_MAX)
        PAGES[nb_pages++] = p;
}

int pages_nb(void)
{
    return nb_pages;
}

const page_t *pages_n(int i)
{
    return i >= 0 && i < nb_pages ? PAGES[i] : NULL;
}

const page_t *page(void)
{
    return U.page >= 0 ? PAGES[U.page] : NULL;
}

static int rang_de(const char *nom)
{
    for (int i = 0; i < nb_pages; i++)
        if (!strcmp(PAGES[i]->nom, nom))
            return i;
    return -1;
}

const page_t *page_nommee(const char *nom)
{
    int i = rang_de(nom);
    return i < 0 ? NULL : PAGES[i];
}

// Les rails (fiche T00 : une page est là pour des sources et des types, POUR_…).

static bool pour_ce_son(const page_t *p)
{
    const son_t *s = son();
    if (p->source == POUR_TOUTES)
        return true;
    if (s->source != SOURCE_PRISE)
        return (p->source & POUR_OSC) != 0;
    return (p->source >> son_lire(s, R_TYPE) & 1) != 0;
}

bool page_pour_ce_son(const page_t *p)
{
    return pour_ce_son(p);
}

// À combien de sortes de sons une page est : moins il y en a, plus elle est précise.
static int largeur_de(const page_t *p)
{
    int n = 0;
    for (int b = 0; b < 16; b++)
        n += p->source >> b & 1;
    return p->source == POUR_TOUTES ? 17 : n;
}

// Une page qui peut tenir l'onglet de son rang pour ce son : inscrite dans un
// rail, avec un dessin (posée vide, elle n'y est pas).
static bool du_rail(const page_t *p, int lieu)
{
    return p->lieu == lieu && p->rail && !p->tour && p->dessiner && p->rang >= 0 && p->rang < RAIL_MAX && pour_ce_son(p);
}

// Les pages du rail d'un lieu, rang par rang (−1 : personne) ; rend leur nombre.
// À un même rang, la plus précise.
static int rail_de(int lieu, int pages[RAIL_MAX])
{
    int n = 0;
    for (int r = 0; r < RAIL_MAX; r++)
        pages[r] = -1;
    for (int i = 0; i < nb_pages; i++)
    {
        const page_t *p = PAGES[i];
        if (!du_rail(p, lieu))
            continue;
        if (pages[p->rang] < 0 || largeur_de(p) < largeur_de(PAGES[pages[p->rang]]))
            pages[p->rang] = i;
        if (p->rang + 1 > n)
            n = p->rang + 1;
    }
    return n;
}

const char *page_mot(const page_t *p)
{
    const son_t *s = son();
    if (p->lieu == LIEU_SYNTH && p->rang == 0 && p->rail && !p->tour && s->source == SOURCE_PRISE && p->source != POUR_TOUTES
        && !(p->source & POUR_OSC))
    {
        int rail[RAIL_MAX];
        rail_de(LIEU_SYNTH, rail);
        if (rail[0] >= 0 && PAGES[rail[0]] == p)
            return type_mot(son_lire(s, R_TYPE));
    }
    return p->rail ? p->rail : "";
}

// Le tour d'un onglet : la page du rail, puis celles de son tour qui ont un
// dessin, dans leur ordre ; rend leur nombre (1 : pas de tour).
static int tour_de(int lieu, int rang, int pages[TOUR_MAX])
{
    int rail[RAIL_MAX], n = 0;
    rail_de(lieu, rail);
    if (rang < 0 || rang >= RAIL_MAX || rail[rang] < 0)
        return 0;
    pages[n++] = rail[rang];
    // Les pages de ce rang qui sont aux prises et n'ont pas eu l'onglet (REC, quand
    // la page du type a le sien) : les premières du tour, la plus précise d'abord.
    for (int l = 1; l <= 16 && n < TOUR_MAX; l++)
        for (int i = 0; i < nb_pages && n < TOUR_MAX; i++)
        {
            const page_t *p = PAGES[i];
            if (i != rail[rang] && p->rang == rang && du_rail(p, lieu) && largeur_de(p) == l)
                pages[n++] = i;
        }
    for (int t = 1; t < TOUR_MAX && n < TOUR_MAX; t++)
        for (int i = 0; i < nb_pages; i++)
        {
            const page_t *p = PAGES[i];
            if (p->tour == t && p->lieu == lieu && p->rang == rang && p->dessiner && pour_ce_son(p) && n < TOUR_MAX)
                pages[n++] = i;
        }
    return n;
}

// Où en est la page à l'écran dans le tour de son onglet (−1 : elle n'en est pas).
static int place_du_tour(const int pages[TOUR_MAX], int n)
{
    for (int k = 0; k < n; k++)
        if (pages[k] == U.page)
            return k;
    return -1;
}

// Le retour (B)

static int page_du_rail(int lieu, int rang)
{
    int pages[RAIL_MAX];
    int n = rail_de(lieu, pages);
    return rang >= 0 && rang < n ? pages[rang] : -1;
}

// La page qui vient de s'ouvrir. Celles hors d'un rail (Record, l'accueil de PUSH) ne
// se retiennent pas : B ne les rouvre pas.
static void retenir(int i)
{
    const page_t *p = PAGES[i];
    if (!p->rail || p->rang < 0 || i == U.avant[0])
        return;
    // Celle d'avant n'est plus là pour ce son (OSC, une prise gardée) : la neuve prend sa place.
    if (U.avant[0] >= 0 && pour_ce_son(PAGES[U.avant[0]]))
        U.avant[1] = U.avant[0];
    U.avant[0] = i;
}

static int ou_mene_b(void)
{
    const page_t *p = page();
    if (!p)
        return -1;
    if (!p->rail && p->rang >= 0)
        return page_du_rail(p->lieu, p->rang);
    int i = p->rail ? U.avant[1] : U.avant[0];
    if (i >= 0 && !pour_ce_son(PAGES[i]))
        i = page_du_rail(PAGES[i]->lieu, PAGES[i]->rang);
    return i == U.page ? -1 : i;
}

const page_t *page_retour(void)
{
    int i = ou_mene_b();
    return i < 0 ? NULL : PAGES[i];
}

// Ce que la carte du son lit de la table

int pages_onglet(int lieu, int rang, const page_t *pages[TOUR_MAX])
{
    int tour[TOUR_MAX], n = tour_de(lieu, rang, tour);
    for (int k = 0; k < n; k++)
        pages[k] = PAGES[tour[k]];
    return n;
}

const page_t *lieu_derniere(int lieu)
{
    int i = lieu >= 0 && lieu < NB_LIEUX ? U.derniere[lieu] : -1;
    return i < 0 ? NULL : PAGES[i];
}

const char *lieu_nom(int lieu)
{
    return LIEUX[lieu];
}

// Les cases

static bool case_la(const page_t *p, int place)
{
    return p && p->cases && place >= 0 && place < p->nb_cases && place < CASES_MAX && p->cases[place] != R_AUCUN;
}

int page_focus(void)
{
    const page_t *p = page();
    return p && case_la(p, U.focus[U.page]) ? U.focus[U.page] : -1;
}

void page_focus_poser(int place)
{
    if (case_la(page(), place))
        U.focus[U.page] = (int8_t)place;
}

void page_focus_lever(void)
{
    if (U.page >= 0)
        U.focus[U.page] = -1;
}

static void aller(int i)
{
    if (i < 0 || i >= nb_pages || i == U.page)
        return;
    plan_fermer();
    const page_t *avant = page();
    // Le stylet encore posé sur la page qui s'en va : ce contact ne sert plus.
    if (U.pose && !U.ignore)
    {
        U.ignore = true;
        son_geste_fin();
    }
    if (avant && avant->fermer)
        avant->fermer();
    U.page = i;
    const page_t *p = PAGES[i];
    U.derniere[p->lieu] = i;
    // Hors d'EXPORT, on fait autre chose : ce que SAVE FIRST avait laissé en attente ne vaut plus.
    if (p->lieu != LIEU_EXPORT)
        sound_abandonner();
    haut_taire();
    haut_nommer(NULL, 0, 0);
    if (p->vue)
        haut_vue(p->vue);
    if (!case_la(p, U.focus[i]))
    {
        U.focus[i] = 0;
        for (int k = 0; k < p->nb_cases && k < CASES_MAX; k++)
        {
            if (case_la(p, k))
            {
                U.focus[i] = (int8_t)k;
                break;
            }
        }
    }
    if (p->ouvrir)
        p->ouvrir();
    // (« ouvrir » a pu mener ailleurs, l'accueil de PUSH : l'autre s'est retenue elle-même.)
    if (U.page == i)
        retenir(i);
}

bool page_ouvrir(const char *nom)
{
    int i = rang_de(nom);
    if (i < 0)
        return false;
    aller(i);
    return true;
}

void page_rail(int lieu, int rang)
{
    int pages[RAIL_MAX];
    int n = rail_de(lieu, pages);
    if (rang >= 0 && rang < n && pages[rang] >= 0)
        aller(pages[rang]);
}

void lieu_ouvrir(int lieu)
{
    if (lieu < 0 || lieu >= NB_LIEUX)
        return;
    int i = U.derniere[lieu];
    if (i >= 0 && i < nb_pages && PAGES[i]->lieu == lieu && pour_ce_son(PAGES[i]))
    {
        aller(i);
        return;
    }
    // La première fois : PUSH s'ouvre sur son accueil, les autres sur le
    // début de leur rail.
    if (lieu == LIEU_PUSH && page_ouvrir("push_accueil"))
        return;
    page_rail(lieu, 0);
}

void module_ouvrir(int module)
{
    // La page du rail de ce module (celle qui a l'onglet, pour ce son).
    for (int lieu = LIEU_SYNTH; lieu <= LIEU_PUSH; lieu++)
    {
        int pages[RAIL_MAX], n = rail_de(lieu, pages);
        for (int r = 0; r < n; r++)
            if (pages[r] >= 0 && PAGES[pages[r]]->module == module)
            {
                aller(pages[r]);
                return;
            }
    }
}

// L et R : l'onglet d'avant, d'après. SYNTH et PUSH n'ont qu'un rail à eux deux,
// la chaîne (d'AMP à STACK, de TONE à OSC) ; ailleurs, celui du lieu, en rond.
// Une sous-page (Record) est à la place de son onglet ; l'accueil de PUSH, juste
// avant STACK.
static void onglet_voisin(int sens)
{
    const page_t *p = page();
    if (!p)
        return;
    // D'abord le tour de l'onglet : R de la page du rail à ses sous-pages, L à rebours.
    int tour[TOUR_MAX], nt = tour_de(p->lieu, p->rang, tour), ici = place_du_tour(tour, nt);
    if (ici >= 0 && ici + sens >= 0 && ici + sens < nt)
    {
        aller(tour[ici + sens]);
        return;
    }
    if (p->lieu == LIEU_SYNTH || p->lieu == LIEU_PUSH)
    {
        int m = p->module != MODULE_AUCUN ? p->module + sens : sens > 0 ? MODULE_STACK : MODULE_STACK - 1;
        module_ouvrir((m + NB_MODULES) % NB_MODULES);
        return;
    }
    int pages[RAIL_MAX], n = rail_de(p->lieu, pages), r = p->rang;
    for (int k = 0; k < n; k++)
    {
        r = (r + sens + n) % n;
        if (pages[r] >= 0)
        {
            aller(pages[r]);
            return;
        }
    }
}

// La feuille

void feuille_ouvrir(const feuille_t *f)
{
    // Ouverte sous le stylet : ce contact n'y répond pas.
    if (U.pose && !U.ignore)
    {
        U.ignore = true;
        son_geste_fin();
    }
    plan_fermer();
    U.feuille = true;
    snprintf(U.f_sur, FEUILLE_TEXTE, "%s", f->sur ? f->sur : "");
    snprintf(U.f_titre, FEUILLE_TEXTE, "%s", f->titre ? f->titre : "");
    for (int k = 0; k < 3; k++)
        snprintf(U.f_lignes[k], FEUILLE_TEXTE, "%s", f->lignes[k] ? f->lignes[k] : "");
    snprintf(U.f_non, sizeof(U.f_non), "%s", f->non ? f->non : "CANCEL");
    snprintf(U.f_oui, sizeof(U.f_oui), "%s", f->oui ? f->oui : "OK");
    U.f_reponse = f->reponse;
}

bool feuille_ouverte(void)
{
    return U.feuille;
}

static void feuille_repondre(bool oui)
{
    void (*reponse)(bool) = U.f_reponse;
    U.feuille = false;
    U.f_reponse = NULL;
    if (reponse)
        reponse(oui);
}

// Le démarrage

void ui_init(void)
{
    memset(&U, 0, sizeof(U));
    U.page = U.page_dessinee = U.avant[0] = U.avant[1] = -1;
    plan_fermer();
    for (int l = 0; l < NB_LIEUX; l++)
        U.derniere[l] = -1;
    keysSetRepeat(20, 4);
    kit_stylet(NULL);
    haut_oublier();
    lieu_ouvrir(LIEU_SOUND);
}

// Les touches

static void croix(uint32_t rep, uint32_t tenues)
{
    const page_t *p = page();
    int place = page_focus();
    if (place < 0)
    {
        // Une page qui a levé le cadre (page_focus_lever) : il revient sur la
        // première case.
        for (int k = 0; p && k < p->nb_cases && page_focus() < 0; k++)
            page_focus_poser(k);
        return;
    }
    if ((tenues & KEY_A) && U.a_tenu)
    {
        // A tenu : régler la case.
        int d = rep & KEY_RIGHT ? 1 : rep & KEY_LEFT ? -1 : rep & KEY_UP ? 10 : rep & KEY_DOWN ? -10 : 0;
        int id = p->cases[place];
        if (d && !son_sans_objet(son(), id))
        {
            son_regler(id, son_valeur(id) + d);
            U.a_servi = true;
        }
        return;
    }
    // Sinon : d'une case à l'autre.
    int n = p->nb_cases < CASES_MAX ? p->nb_cases : CASES_MAX, vers = place;
    if (rep & KEY_RIGHT)
    {
        do
            vers = (vers + 1) % n;
        while (!case_la(p, vers));
    }
    else if (rep & KEY_LEFT)
    {
        do
            vers = (vers + n - 1) % n;
        while (!case_la(p, vers));
    }
    else if ((rep & KEY_DOWN) && case_la(p, place + 4))
    {
        vers = place + 4;
    }
    else if ((rep & KEY_UP) && case_la(p, place - 4))
    {
        vers = place - 4;
    }
    U.focus[U.page] = (int8_t)vers;
}

// Un appui fait par une touche : comme le stylet posé puis levé sur la cible.
static void appui(int genre, int id)
{
    const page_t *p = page();
    stylet_t s = { .phase = STYLET_LEVE, .dedans = true, .genre = (int16_t)genre, .id = (int16_t)id };
    int x = 0, y = 0;
    kit_centre(genre, id, &x, &y);
    s.x = s.x0 = (int16_t)x;
    s.y = s.y0 = (int16_t)y;
    if (p && p->toucher)
        p->toucher(&s);
}

// A seul : le choix suivant de la case, sinon l'interrupteur, sinon le bouton plein.
static void a_seul(void)
{
    const page_t *p = page();
    int place = page_focus();
    if (place >= 0)
    {
        int id = p->cases[place];
        if (REGLAGES[id].jauge == JAUGE_CRANS && !son_sans_objet(son(), id))
        {
            int v = son_valeur(id) + 1;
            son_regler(id, v > son_max(son(), id) ? son_min(son(), id) : v);
            return;
        }
    }
    int x, y;
    for (int i = 0; i < kit_nb_cibles(); i++)
    {
        int genre, id, l, h;
        kit_cible_n(i, &genre, &id, &x, &y, &l, &h);
        if (genre == CIBLE_INTER)
        {
            appui(CIBLE_INTER, id);
            return;
        }
    }
    if (kit_cible_pleine() >= 0)
        appui(CIBLE_BOUTON, kit_cible_pleine());
}

// SELECT : la carte par-dessus la page, qui reste ouverte. Ce que la page tenait se
// lâche d'abord : le stylet se lève hors de sa cible (une note de KEYS, la prise de
// Record), les doigts aussi, A ne règle plus rien.
static void ouvrir_le_plan(void)
{
    const page_t *p = page();
    if (U.pose && !U.ignore)
    {
        U.ignore = true;
        U.st.phase = STYLET_LEVE;
        U.st.dedans = false;
        if (U.st.genre != CIBLE_CASE && p && p->toucher)
            p->toucher(&U.st);
    }
    if (U.pince && U.pince_page == U.page)
    {
        U.pi.phase = STYLET_LEVE;
        if (p && p->pincer)
            p->pincer(&U.pi);
        U.pince_page = -1;
    }
    U.a_tenu = false;
    son_geste_fin();
    // (Ce lever a pu ouvrir autre chose.)
    if (!U.feuille && p == page())
        plan_ouvrir();
}

static void touches(uint32_t appuyees, uint32_t rep, uint32_t tenues, uint32_t lachees)
{
    const page_t *p = page();
    const uint32_t CROIX = KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN;
    if (U.feuille)
    {
        // Une question : A répond oui, B non, rien d'autre ne passe.
        if (appuyees & KEY_A)
            feuille_repondre(true);
        else if (appuyees & KEY_B)
            feuille_repondre(false);
        return;
    }
    // La page d'abord : ce qu'elle prend, le socle ne le voit pas. Sous la carte, elle
    // garde X, Y et START (l'écoute d'EXPORT, le micro ouvert), et ce qu'on lâche.
    if (p && p->touches)
    {
        const uint32_t vues = plan_ouvert() ? KEY_X | KEY_Y | KEY_START : ~0u;
        uint32_t prises = p->touches((appuyees | (rep & CROIX)) & vues, tenues & vues, lachees) & vues;
        appuyees &= ~prises;
        rep &= ~prises;
        lachees &= ~prises;
        tenues &= ~prises;
        p = page();
    }
    // X tenu : le son de départ, et le bandeau qui le dit.
    // Un autre son chargé pendant ce temps : c'est lui, le départ.
    bool x = (tenues & KEY_X) != 0;
    if (x != U.x_tenu || (x && !historique_ecoute_depart()))
    {
        U.x_tenu = x;
        historique_ecouter_depart(x);
        if (x)
        {
            char ligne[FEUILLE_TEXTE];
            snprintf(ligne, sizeof(ligne), "%s, as loaded", historique_son_depart()->nom);
            haut_bandeau("X HELD · YOU HEAR THE START", ligne);
        }
        else
        {
            haut_bandeau(NULL, NULL);
        }
    }
    phrase_essai((tenues & KEY_Y) != 0);
    if (appuyees & KEY_START)
    {
        if (phrase_joue())
            phrase_arreter();
        else
            phrase_lancer();
    }
    if (plan_ouvert())
    {
        plan_touches(appuyees, rep);
        return;
    }
    if (appuyees & KEY_SELECT)
    {
        ouvrir_le_plan();
        return;
    }
    if (appuyees & (KEY_L | KEY_R))
    {
        onglet_voisin(appuyees & KEY_R ? 1 : -1);
        return;
    }
    if (appuyees & KEY_B)
    {
        aller(ou_mene_b());
        return;
    }
    if (appuyees & KEY_A)
    {
        U.a_tenu = true;
        U.a_servi = false;
        son_geste_debut();
    }
    if (rep & CROIX)
        croix(rep, tenues);
    if ((lachees & KEY_A) && U.a_tenu)
    {
        U.a_tenu = false;
        if (!U.a_servi)
            a_seul();
        son_geste_fin();
    }
}

// Le stylet

static void regler_case(int place, const stylet_t *s)
{
    const page_t *p = page();
    if (!case_la(p, place))
        return;
    int id = p->cases[place];
    if (son_sans_objet(son(), id))
        return;
    const reglage_t *r = &REGLAGES[id];
    // À droite ou en haut : plus.
    int d = (s->x - s->x0) - (s->y - s->y0);
    if (d >= 4 || d <= -4)
        U.case_glisse = true;
    if (s->phase == STYLET_LEVE && !U.case_glisse)
    {
        // Un toucher sans glisser : le choix suivant d'une case à crans.
        if (r->jauge == JAUGE_CRANS)
        {
            int v = son_valeur(id) + 1;
            son_regler(id, v > son_max(son(), id) ? son_min(son(), id) : v);
        }
        return;
    }
    if (!U.case_glisse)
        return;
    int etendue = reglage_max(id) - r->min, v;
    if (r->jauge == JAUGE_CRANS)
        v = U.case_depart + d / 12;             // un cran tous les 12 pixels
    else if (etendue < 48)
        v = U.case_depart + d / 3;
    else if (etendue <= 128)
        v = U.case_depart + d;                  // un pixel, un pas
    else
        v = U.case_depart + d * ((etendue + 64) / 128);
    son_regler(id, v);
}

static void stylet_socle(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    const page_t *p = page();
    if ((appuyees & KEY_TOUCH) && !U.pose)
    {
        touchPosition t;
        touchRead(&t);
        int genre = CIBLE_AUCUNE, id = 0;
        kit_cible_sous(t.px, t.py, &genre, &id);
        U.pose = true;
        U.ignore = false;
        // Sous deux doigts, un contact de plus n'est pas un stylet.
        if (U.pince)
        {
            U.ignore = true;
            return;
        }
        U.st = (stylet_t){ .phase = STYLET_POSE, .dedans = true, .genre = (int16_t)genre, .id = (int16_t)id,
                           .x = (int16_t)t.px, .y = (int16_t)t.py, .x0 = (int16_t)t.px, .y0 = (int16_t)t.py };
        if (U.feuille)
        {
            // Seuls ses deux boutons répondent.
            U.ignore = !(genre == CIBLE_BOUTON && (id == B_FEUILLE_NON || id == B_FEUILLE_OUI));
        }
        else if (plan_ouvert())
        {
            U.ignore = true;
            if (genre == CIBLE_ONGLET)
                plan_toucher(id);
        }
        else if (genre == CIBLE_RAIL)
        {
            // Son propre onglet : la page suivante de son tour, s'il en a un.
            int tour[TOUR_MAX], nt = p && p->rang == id ? tour_de(p->lieu, id, tour) : 0, ici = place_du_tour(tour, nt);
            if (nt > 1 && ici >= 0)
                aller(tour[(ici + 1) % nt]);
            else
                page_rail(p ? p->lieu : 0, id);
            if (p == page() && p && p->rang == id && p->encore)
                p->encore();
            U.ignore = true;
        }
        else if (genre == CIBLE_LIEU)
        {
            lieu_ouvrir(id);
            U.ignore = true;
        }
        else if (genre == CIBLE_LECTURE)
        {
            if (phrase_joue())
                phrase_arreter();
            else
                phrase_lancer();
            U.ignore = true;
        }
        else if (genre == CIBLE_CASE)
        {
            page_focus_poser(id);
            son_geste_debut();
            U.case_depart = case_la(p, id) ? son_valeur(p->cases[id]) : 0;
            U.case_glisse = false;
        }
        else
        {
            son_geste_debut();
            if (p && p->toucher)
                p->toucher(&U.st);
        }
    }
    else if (U.pose)
    {
        bool leve = (lachees & KEY_TOUCH) || !(tenues & KEY_TOUCH);
        if (!leve)
        {
            touchPosition t;
            touchRead(&t);
            U.st.x = (int16_t)t.px;
            U.st.y = (int16_t)t.py;
        }
        U.st.phase = leve ? STYLET_LEVE : STYLET_GLISSE;
        U.st.dedans = U.st.genre != CIBLE_AUCUNE && kit_cible_contient(U.st.genre, U.st.id, U.st.x, U.st.y);
        if (leve)
            U.pose = false;
        if (U.ignore)
            return;
        if (U.feuille)
        {
            if (leve && U.st.dedans && U.st.genre == CIBLE_BOUTON
                && (U.st.id == B_FEUILLE_NON || U.st.id == B_FEUILLE_OUI))
                feuille_repondre(U.st.id == B_FEUILLE_OUI);
            return;
        }
        if (U.st.genre == CIBLE_CASE)
            regler_case(U.st.id, &U.st);
        else if (p && p->toucher)
            p->toucher(&U.st);
        if (leve)
            son_geste_fin();
    }
}

// Le pincement : deux doigts, que seule la coque de l'app iPhone sait dire
// (pince_lire ; sur la DS, jamais). La page à l'écran les reçoit comme un
// stylet de plus : posés, glissés, levés.
static void pince_socle(void)
{
    int x = 0, y = 0, echelle = 256;
    bool tenu = pince_lire(&x, &y, &echelle);
    if (!tenu && !U.pince)
        return;
    const page_t *p = page();
    if (tenu && !U.pince)
    {
        // Le doigt posé le premier n'est plus un stylet.
        if (U.pose && !U.ignore)
        {
            U.ignore = true;
            son_geste_fin();
        }
        U.pi = (pince_t){ .phase = STYLET_POSE, .x = (int16_t)x, .y = (int16_t)y, .x0 = (int16_t)x, .y0 = (int16_t)y,
                          .echelle = (int16_t)echelle };
        U.pince = true;
        U.pince_page = U.page;
        // Dans la carte, deux doigts ne pincent rien.
        if (plan_ouvert())
            U.pince_page = -1;
        else if (p && p->pincer && !U.feuille)
            son_geste_debut();
    }
    else
    {
        U.pi.phase = tenu ? STYLET_GLISSE : STYLET_LEVE;
        if (tenu)
        {
            U.pi.x = (int16_t)x;
            U.pi.y = (int16_t)y;
            U.pi.echelle = (int16_t)echelle;
        }
        U.pince = tenu;
    }
    // Une autre page, ou une feuille, depuis la pose : elle n'en reçoit plus rien.
    if (p && p->pincer && !U.feuille && U.page == U.pince_page)
    {
        p->pincer(&U.pi);
        if (!tenu)
            son_geste_fin();
    }
}

void ui_tache(void)
{
    scanKeys();
    uint32_t appuyees = keysDown(), rep = keysDownRepeat(), tenues = keysHeld(), lachees = keysUp();
    if (tako_tache())
    {
        U.pose = U.a_tenu = false;
        haut_tache();
        return;
    }
    // Le son a changé de source (une prise gardée, un son chargé) : la page
    // qui n'est plus dans le rail laisse sa place à celle de son rang.
    const page_t *p = page();
    if (p && !pour_ce_son(p))
    {
        page_rail(p->lieu, p->rang);
        if (page() == p)
            page_rail(p->lieu, 0);      // personne à ce rang pour ce son : le début du rail
    }
    // Il a changé de type : l'onglet de ce rang est peut-être à une autre page (celle
    // du type, plus précise que REC).
    static int sorte = -1;
    const int ici = son()->source == SOURCE_PRISE ? 1 + son_valeur(R_TYPE) : 0;
    p = page();
    if (ici != sorte && sorte >= 0 && p && p->rail && !p->tour && p->rang >= 0)
        page_rail(p->lieu, p->rang);
    sorte = ici;
    // Le pincement d'abord : le doigt posé avant le second ne règle plus rien,
    // dès cette image.
    pince_socle();
    stylet_socle(appuyees, tenues, lachees);
    touches(appuyees, rep, tenues, lachees);
    kit_stylet(U.pose && !U.ignore ? &U.st : NULL);
    // Le son a changé depuis son rendu (un réglage, un retour, un autre son) : ce
    // sample n'est plus le sien, il ne s'enregistrera pas. Sa mémoire est rendue.
    if (rendu()->etat == RENDU_FINI && !rendu_de(son()))
        rendu_oublier();
    type_avancer();
    p = page();
    if (p && p->tache)
        p->tache();
    haut_tache();
}

// Le dessin

enum { Z_RAIL = 1, Z_RAIL_FILET = 16, Z_LIEU = 17, Z_BARRE_BORD = 24, Z_LECTURE = 25, Z_FEUILLE = 26 };
#define CLE(z) (0x53000000u + (z))

// Les places des mots du rail : à largeurs égales tant que chacun y a ses trois
// pixels de marge de chaque côté ; sinon (les six de PUSH : MOTION et CHORUS se
// toucheraient) chacun la largeur de son mot, et une part égale du reste. Les
// largeurs des mots ne se mesurent que si le rail a changé.
static void places_du_rail(const int pages[RAIL_MAX], int n, int x[RAIL_MAX], int w[RAIL_MAX])
{
    static int vu[RAIL_MAX], vu_n = -1, vu_x[RAIL_MAX], vu_w[RAIL_MAX], vu_type = -1;
    // (Le mot du premier onglet de SYNTH est celui du type : il change sans que la page change.)
    const int type = son()->source == SOURCE_PRISE ? son_valeur(R_TYPE) : -1;
    bool pareil = n == vu_n && type == vu_type;
    vu_type = type;
    for (int r = 0; r < n && pareil; r++)
        pareil = pages[r] == vu[r];
    if (!pareil)
    {
        int mot[RAIL_MAX], somme = 0, large = 0, egal = LARGE / n;
        for (int r = 0; r < n; r++)
        {
            mot[r] = pages[r] >= 0 ? k_largeur(F_CAP, page_mot(PAGES[pages[r]])) : 0;
            somme += mot[r];
            large = mot[r] > large ? mot[r] : large;
        }
        int reste = (LARGE - somme) / n;
        bool serre = large > egal - 6 && reste >= 0;
        int ici = MARGE + (serre ? (LARGE - somme - reste * n) / 2 : 0);
        for (int r = 0; r < n; r++)
        {
            vu_x[r] = ici;
            vu_w[r] = serre ? mot[r] + reste : egal;
            ici += vu_w[r];
            vu[r] = pages[r];
        }
        vu_n = n;
    }
    for (int r = 0; r < n; r++)
    {
        x[r] = vu_x[r];
        w[r] = vu_w[r];
    }
}

static void dessiner_rail(void)
{
    const page_t *p = page();
    int pages[RAIL_MAX];
    int n = rail_de(p->lieu, pages);
    if (k_zone(CLE(Z_RAIL_FILET), (uint32_t)n))
    {
        k_effacer(0, 0, MARGE, RAIL_H);
        k_effacer(MARGE + LARGE, 0, MARGE, RAIL_H);
        k_filet(0, RAIL_H, LARGEUR);
    }
    if (n == 0)
        return;
    int xs[RAIL_MAX], ws[RAIL_MAX];
    places_du_rail(pages, n, xs, ws);
    // Le tour de l'onglet choisi : ses pages en traits sous le mot (un seul,
    // de 20, sans tour), et le mot de la page du tour à la place du sien.
    int tour[TOUR_MAX], nt = tour_de(p->lieu, p->rang, tour), ici = place_du_tour(tour, nt);
    if (ici < 0)
        nt = 1;                 // une sous-page hors du tour (Record) : comme la page du rail
    for (int r = 0; r < n; r++)
    {
        int x = xs[r], w = ws[r];
        const page_t *q = pages[r] >= 0 ? PAGES[pages[r]] : NULL;
        bool choisie = p->rang == r;
        // Le mot de l'onglet : celui du type au premier rang de SYNTH (page_mot) ; une
        // page du tour y met le sien tant qu'elle est ouverte.
        const char *mot = q ? (choisie && p != q && p->rail && ici >= 0 ? p->rail : page_mot(q)) : "";
        // Dans PUSH, un point au-dessus du nom : ce module est allumé.
        bool allume = q && q->module >= MODULE_STACK && son_pousse(son(), q->module - MODULE_STACK);
        if (q)
            k_cible(CIBLE_RAIL, r, x, 0, w, RAIL_H);
        uint32_t g = sig((uint32_t)(n * 4 + choisie * 2 + allume), (uint32_t)(r + x * 8));
        if (choisie && nt > 1)
            g = sig(g, (uint32_t)(nt * TOUR_MAX + ici));
        if (!k_zone(CLE(Z_RAIL + r), sig_texte(g, mot)))
            continue;
        k_effacer(x, 0, w, RAIL_H);
        k_texte_centre(x, 8, w, F_CAP, choisie ? K_BLANC : allume ? K_TEXTE : K_SECOND, mot);
        if (allume)
            d_rect(x + w / 2 - 1, 2, 3, 3, K_BLANC);
        if (choisie && nt > 1)
        {
            // Un trait de 4 par page du tour, celui d'ici en blanc.
            int x0 = x + w / 2 - (6 * nt - 2) / 2;
            for (int k = 0; k < nt; k++)
                d_rect(x0 + 6 * k, 20, 4, 2, k == ici ? K_BLANC : K_MARQUE);
        }
        else if (choisie)
        {
            d_rect(x + w / 2 - 10, 20, 20, 2, K_BLANC);
        }
    }
}

static void dessiner_barre(void)
{
    const page_t *p = page();
    if (k_zone(CLE(Z_BARRE_BORD), 1))
    {
        k_effacer(0, BARRE_Y, 4, HAUTEUR - BARRE_Y);
        k_filet(0, BARRE_Y, 4);
    }
    for (int l = 0; l < NB_LIEUX; l++)
    {
        int x = 4 + l * 44;
        bool choisi = p->lieu == l;
        k_cible(CIBLE_LIEU, l, x, BARRE_Y, 44, HAUTEUR - BARRE_Y);
        if (!k_zone(CLE(Z_LIEU + l), (uint32_t)choisi))
            continue;
        k_effacer(x, BARRE_Y, 44, HAUTEUR - BARRE_Y);
        k_filet(x, BARRE_Y, 44);
        k_texte_centre(x, BARRE_Y + 12, 44, F_CAP, choisi ? K_BLANC : K_SECOND, LIEUX[l]);
        if (choisi)
            d_rect(x + 12, BARRE_Y, 20, 2, K_BLANC);
    }
    // La lecture : un triangle ; pendant qu'elle joue, un carré noir sur blanc.
    bool joue = phrase_joue();
    k_cible(CIBLE_LECTURE, 0, 228, 166, 24, 22);
    if (k_zone(CLE(Z_LECTURE), (uint32_t)joue))
    {
        k_effacer(224, BARRE_Y, 32, HAUTEUR - BARRE_Y);
        k_filet(224, BARRE_Y, 32);
        if (joue)
        {
            d_arrondi(228, 166, 24, 22, 3, K_BLANC);
            d_rect(236, 173, 8, 8, K_NOIR);
        }
        else
        {
            for (int k = 0; k <= 10; k++)
                d_rect(237, 172 + k, 1 + (k <= 5 ? k : 10 - k) * 8 / 5, 1, K_BLANC);
        }
    }
}

static void dessiner_feuille(void)
{
    uint32_t g = sig_texte(sig_texte(2, U.f_sur), U.f_titre);
    for (int k = 0; k < 3; k++)
        g = sig_texte(g, U.f_lignes[k]);
    if (k_zone(CLE(Z_FEUILLE), g))
    {
        k_effacer(0, PAGE_Y, LARGEUR, 140 - PAGE_Y);
        k_texte(MARGE, 34, F_CAP, K_SECOND, U.f_sur);
        k_texte_l(MARGE, 50, LARGE, F_TITRE, K_BLANC, U.f_titre);
        for (int k = 0; k < 3; k++)
            k_texte_l(MARGE, 78 + k * 13, LARGE, F_TEXTE, k ? K_SECOND : K_TEXTE, U.f_lignes[k]);
    }
    k_bouton(B_FEUILLE_NON, 8, 140, 70, 20, U.f_non, BOUTON_CONTOUR);
    k_bouton(B_FEUILLE_OUI, 178, 140, 70, 20, U.f_oui, BOUTON_PLEIN);
}

static void dessiner_bas(void)
{
    const page_t *p = page();
    kit_cibles_debut();
    if (plan_ouvert())
    {
        plan_dessiner();
        return;
    }
    dessiner_rail();
    d_clip(0, PAGE_Y, LARGEUR, BARRE_Y - PAGE_Y);
    if (U.feuille)
    {
        dessiner_feuille();
    }
    else
    {
        if (p->dessiner)
            p->dessiner();
        if (p->cases)
            k_cases(p->cases, p->nb_cases, p->cases_y ? p->cases_y : CASES_Y, page_focus());
    }
    d_clip_tout();
    dessiner_barre();
}

void ui_dessiner(int ecran)
{
    if (!page())
        return;
    dessin_ecran(ecran);
    if (ecran == HAUT)
    {
        // Une autre vue : ses zones ne sont pas celles de la précédente.
        if (haut_vue_changee())
            zones_oublier(HAUT);
        zones_debut();
        haut_dessiner();
        if (zones_changees())
        {
            zones_oublier(HAUT);
            zones_debut();
            haut_dessiner();
            zones_changees();
        }
        return;
    }
    // Une autre page, une feuille ou la carte qui arrive ou s'en va : tout redessiner.
    if (U.page != U.page_dessinee || U.feuille != U.feuille_dessinee || plan_ouvert() != U.plan_dessine)
    {
        U.plan_dessine = plan_ouvert();
        U.page_dessinee = U.page;
        U.feuille_dessinee = U.feuille;
        zones_oublier(BAS);
    }
    zones_debut();
    dessiner_bas();
    // D'autres éléments qu'au passage d'avant (une liste qui change de
    // longueur, un bouton qui apparaît) : tout redessiner.
    if (zones_changees())
    {
        zones_oublier(BAS);
        zones_debut();
        dessiner_bas();
        zones_changees();
    }
}

int ui_essai_lieu(void)
{
    return page() ? page()->lieu : -1;
}

const char *ui_essai_page(void)
{
    return page() ? page()->nom : "";
}
