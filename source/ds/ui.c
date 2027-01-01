// TakoTakt DS : l'interface.
//
// Deux modes, que la gâchette R échange : Compo, l'atelier (quatre pages :
// Pas, Accords, Son, Réglages), et Live, la scène (Jouer, Scènes, Gestes,
// Mixage). En Compo, l'écran du haut montre la piste, les accords ou le son
// (le transport, la frise des accords, le grand nom de l'accord, un clavier
// de cinq octaves) ; en Live, un tableau de bord : la scène, sa mesure, la
// suivante et quand, l'accord, le set entier. En bas, la page et la barre
// d'onglets ; le bas de Live est aussi noir que le haut.
//
// Chaque image refait la liste des éléments de la page (la croix, A et
// l'écran tactile s'en servent) ; un élément ne se redessine que si ce qu'il
// montre a changé.
//
//   Croix            aller d'un élément à l'autre (au bord d'une page de
//                    pas : la page voisine)
//   A                activer (allumer un pas, choisir, appuyer)
//   A tenu + croix   régler : ← → ±1, ↑ ↓ ±10 (sur un pas : la note)
//   B                éteindre le pas ; retour
//   X                couper la piste       Y   écouter
//   R                Compo ⇄ Live ; tenu : l'autre mode, le temps de le tenir
//   L                onglet suivant (au relâcher)      SELECT  piste suivante
//   L tenu + toucher l'autre geste : une pastille ou un fût se coupe ou se
//                    rétablit à la mesure suivante (Live : un pad, une
//                    tranche, Revenir, tout de suite plutôt qu'à la mesure)
//   START            lecture / arrêt (Live : la scène choisie ; l'arrêt à la mesure)
//
// En Live, ← rejoue la scène et → passe à la suivante ; Y, X et B tenus font
// Break, Roulement et Écho.

#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#include <nds.h>

#include "../coeur/batterie.h"
#include "../coeur/sequenceur.h"
#include "../coeur/synthe.h"
#include "autre_jeu.h"
#include "dessin.h"
#include "samples.h"
#include "ui.h"
#include "ui_ids.h"

static void changer_page(int page);
static void appuyer(int id);
static void entre_deux(void);

// Les onglets de chaque mode
static const char *const NOMS_ONGLETS[2][NB_PAGES] =
{
    { "Pas", "Accords", "Son", "Réglages" },
    { "Jouer", "Scènes", "Gestes", "Mixage" },
};
static const int ICONES_ONGLETS[2][NB_PAGES] =
{
    { ICONE_PAS, ICONE_ACCORDS, ICONE_SON, ICONE_REGLAGES },
    { ICONE_JOUER, ICONE_SCENES, ICONE_GESTES, ICONE_MIXAGE },
};
static const char *const NOMS_SECTIONS[NB_SECTIONS] = { "Lecture", "Pistes", "MIDI", "Projet", "Écran", "Ensemble" };

// Boutons : second (relevé), primaire (l'accent), allumé, fantôme, danger,
// et en attente (relevé, l'encre d'attente : ce qui se fera à la mesure)
enum { STYLE_NORMAL, STYLE_PLEIN, STYLE_ALLUME, STYLE_DISCRET, STYLE_DANGER, STYLE_ATTENTE };

// Le sens d'un message (le pied de l'écran du haut en prend la couleur)
enum { MSG_OK, MSG_ATTENTE, MSG_ALERTE };

typedef struct
{
    int16_t x, y, l, h;
    uint8_t genre;
    int16_t id;
} widget_t;

#define W_MAX 80
static widget_t W[W_MAX];
static int nbW;

static projet_t *P;
static config_t *C;
static fiche_projet_t liste_projets[PROJETS_MAX];

// Les couleurs des pistes, batterie comprise : celles de la palette.
#define COUL (PAL.piste)

// Géométrie de l'écran du bas : la barre d'onglets en dessous de BARRE_Y.
// En Compo, des cibles d'au moins 24 × 22 pour le stylet : le rail des
// pistes (ou des sections), les pas, une ligne (segments et pages), un
// panneau de réglages.
#define BARRE_Y   162
#define RAIL_H    22        // le rail : 2 à 24
#define GRILLE_Y  28        // les pas : 28 à 55 et 57 à 84
#define PAS_H     27
#define LIGNE_Y   89        // segments et pages : 89 à 111
#define PANNEAU_Y 115       // le panneau de réglages : 115 à 157
#define PANNEAU_H 42

// Huit colonnes de 29 (les pas, les accords, les degrés), les quatre d'un
// temps groupées
static const uint8_t X8[8] = { 4, 35, 66, 97, 130, 161, 192, 223 };

static struct
{
    int page, piste, pas, accord, groupe, octave_clavier, section;
    uint8_t sous[NB_GROUPES];   // Son : la sous-page de chaque groupe (Env, LFO, Plus)
    int fut;                    // le fût choisi de la batterie
    bool suivre;                // la page des pas suit la lecture
    int onglet_pas;             // Pas : le panneau du pas (0) ou celui de la piste (1)
    bool ton_ouvert;            // Accords : le panneau montre la tonalité et la gamme
    // Accords, l'écran du haut en lecture : il suit l'accord qui joue, ou
    // montre l'accord choisi (touché, réglé) jusqu'au prochain accord
    bool accord_montre;
    int accord_joue;            // l'accord qui jouait à la dernière image, −1 à l'arrêt
    uint32_t accord_vu;         // la signature de l'accord choisi à la dernière image
    bool sons_ouverts;          // Son : la vue des sons, au lieu des réglages
    bool sons_fut;              // Son, la batterie : la même, ouverte pour le fût choisi (ui_futs.h)
    int page_sons;              // sa page, de huit sons
    bool suite;                 // Réglages › Projet : ⋯, les autres actions
    int focus;                  // clé de l'élément choisi : genre × 1000 + id
    int focus_haut;             // le même, relevé par ui_tache pour l'écran du haut (l'écran du bas peut
                                // le changer en se dessinant : le haut reste celui de l'image commencée)
    bool apprendre;
    char message[48];
    int message_images;
    int message_sorte;          // MSG_OK, MSG_ATTENTE ou MSG_ALERTE
    int releve_images;
    int sans_besoin;        // images de suite sans besoin du MIDI (la veille du Wi-Fi)
    int accueil;            // images restantes du logo à l'écran du haut, au démarrage
    int page_haut;          // la page que montre l'écran du haut      // avant le prochain relevé du panneau Réglages
    int confirmer, confirmer_images;
    bool a_tenu, a_utilise;
    bool epaule_utilisee;       // L ou R a servi à couper : pas de changement de page au relâcher
    int touche;                 // clé de l'élément touché, −1 sinon
    bool glisse;
    int tx0, ty0, v0, note_piano, note_y;
    point_acces_t aps[8];
    int nb_aps;
    chef_trouve_t chefs[4];     // Réglages › Ensemble : les chefs trouvés
    int nb_chefs;
    bool envoi_suivi;           // le chef a envoyé son projet : le dire quand c'est fini
    uint32_t recus_vus, illisibles_vus;     // les projets reçus déjà dits
    uint8_t notes[128];
    int page_dessinee;
    int ng, nd;                 // niveaux de sortie affichés (crêtes qui retombent)

    // Projets
    int nb_liste, liste_haut;
    char choix[FICHIER_MAX];    // le fichier du projet choisi dans la liste ("" : aucun)
    bool liste_valide;
    int clavier_but;            // ce que fera le clavier : B_ENREG_SOUS, B_RENOMMER ou B_RENOMMER_SCENE
    char nom_edite[NOM_MAX];
    bool maj, chiffres;

    // Les deux modes
    int mode;                   // MODE_COMPO ou MODE_LIVE
    int page_autre;             // la page où l'on était dans l'autre mode
    int r_images;               // R tenu depuis tant d'images (−1 : relâché)
    bool r_utilisee;            // l'écran touché pendant R : revenir au relâcher
    bool l_tenu;                // L tenu à cette image : l'autre geste

    // Live
    int scene;                  // la scène choisie (elle suit celle qu'on entend)
    int scene_vue;              // la dernière scène entendue
    bool fin_du_set;            // Suivante a demandé la fin du set : après, la première scène
    int pad_images;             // un pad tenu depuis tant d'images
    bool solo;                  // le pad tenu fait le solo
    bool geste[NB_GESTES_TOUS]; // tenus, au doigt ou par Y, X, B
    int geste_doigt;            // le geste tenu au doigt, −1 sinon
    uint8_t break_coupes;       // les cibles que Break a coupées, à rendre sur le 1
    uint8_t cibles;             // les pistes que visent le filtre et l'écho (bits 0 à 3)
    int xy_x, xy_y;             // le décalage du filtre, en pixels du pavé (0 : le centre)
    bool xy_tenu;
    bool gestes_appliques;      // le synthé a reçu un filtre ou un écho décalés
    uint32_t tapes[5];          // Taper : les trames du son des dernières frappes
    int nb_tapes;

    // Le miroir
    uint16_t message_n;         // les messages montrés (un miroir en voit ainsi un nouveau)
    uint16_t message_n_vu;      // le miroir : le dernier du chef qu'il a montré
    uint32_t vues_lues;         // le miroir : la dernière vue du chef reprise
    int select_images;          // le miroir : SELECT tenu depuis tant d'images
    int aide_images;            // le miroir : son aide se montre (la vue n'y touche pas)
    int accent_miroir;          // le miroir : la couleur du chef (−1 : la sienne)

    uint32_t sans_sample;       // les pistes dont le sample vient d'être refusé, pas encore dit (bits)
    int depart_images;          // vers le Lab : les images à attendre encore (0 : on ne part pas)
} U;

static int cle(int genre, int id)
{
    return genre * 1000 + id;
}

static bool batterie_choisie(void)
{
    return U.piste == PISTE_BATTERIE;
}

// La piste du synthé choisie. Jamais la batterie, qui a ses pas et ses
// réglages à part (pas_de, longueur_choisie, muet_de) : l'essai d'interface
// s'arrête si on s'y trompe.
static piste_t *piste(void)
{
#ifdef ESSAI_HOTE
    if (batterie_choisie())
    {
        fprintf(stderr, "piste() appelée sur la batterie\n");
        abort();
    }
#endif
    return &P->pistes[batterie_choisie() ? 0 : U.piste];
}

// La piste dont la page Son règle le son : la sienne, ou la première quand
// le projet n'a qu'un instrument.
static int piste_son(void)
{
    return P->solo ? 0 : piste() - P->pistes;
}

static patch_t *patch_son(void)
{
    return &P->pistes[piste_son()].patch;
}

// Les pas de la piste choisie : pour la batterie, ceux du fût choisi.
static pas_t *pas_de(int i)
{
    return batterie_choisie() ? &P->batterie.pas[U.fut][i] : &piste()->pas[i];
}

static int longueur_choisie(void)
{
    return batterie_choisie() ? P->batterie.longueur : piste()->longueur;
}

// Les pages de pas : une par 16 pas (une mesure) de la longueur de la piste
// choisie. Les deux écrans montrent celle du pas choisi ; y aller, c'est y
// choisir le pas à la même place.
#define PAGES_MAX (PAS_MAX / NB_PAS)

static int pages_choisies(void)
{
    return (longueur_choisie() + NB_PAS - 1) / NB_PAS;
}

static int page_vue(void)
{
    return U.pas / NB_PAS;
}

static int debut_vue(void)
{
    return page_vue() * NB_PAS;
}

// La page p (dans la longueur : au plus la dernière, au plus son dernier pas).
static void voir_page(int p)
{
    int i = p * NB_PAS + U.pas % NB_PAS, l = longueur_choisie();
    U.pas = borner(i < l ? i : l - 1, 0, PAS_MAX - 1);
}

// Aller soi-même à une page : elle ne suit plus la lecture.
static void aller_page(int p)
{
    voir_page(p);
    U.suivre = false;
}

// La piste nomme un sample : il joue à la place de ses oscillateurs, ou il
// manque (samples_etat le dit) et elle joue son patch.
static bool a_sample(int t)
{
    return P->samples[t][0] != 0;
}

// Ce que l'écran dit du sample de la piste choisie (sample_vu, avec la vue des
// sons ; chez un miroir, celui du chef).
#define ONDE_L 55               // son onde, en colonnes
typedef struct
{
    uint8_t etat;               // SAMPLE_…
    uint8_t zones;              // 0 tant qu'il ne joue pas, comme les cinq suivants
    uint8_t grave, aigu;        // les racines de la première et de la dernière
    uint8_t debut;              // la colonne où commence la boucle, ONDE_L sans boucle
    uint16_t boucle;            // en ms, 0 sans boucle
    uint8_t onde[ONDE_L];       // sa crête à chaque colonne, de 0 à ONDE_MAX
    uint16_t ko;                // son poids, en milliers d'octets
    uint8_t nb, rang;           // les samples de la carte ; sa place parmi eux + 1, 0 s'il n'y est pas
} sample_vu_t;
#define ONDE_MAX 14
static const sample_vu_t *sample_vu(void);

static uint8_t *muet_de(int t)
{
    return t == PISTE_BATTERIE ? &P->batterie.muet : &P->pistes[t].muet;
}

static pas_t *pas_choisi(void)
{
    return pas_de(U.pas);
}

static accord_t *accord_choisi(void)
{
    return &P->accords[U.accord];
}

#define MESSAGE_IMAGES 150      // un message se montre 2,5 s

static void message_va(int sorte, const char *format, va_list va)
{
    vsnprintf(U.message, sizeof(U.message), format, va);
    U.message_images = MESSAGE_IMAGES;
    U.message_sorte = sorte;
    U.message_n++;
}

void ui_message(const char *format, ...)
{
    va_list va;
    va_start(va, format);
    message_va(MSG_OK, format, va);
    va_end(va);
}

// Un message d'un sens donné : ok (fait), attente (une question, une
// coupure à venir), alerte (un échec).
static void message(int sorte, const char *format, ...) __attribute__((format(printf, 2, 3)));

static void message(int sorte, const char *format, ...)
{
    va_list va;
    va_start(va, format);
    message_va(sorte, format, va);
    va_end(va);
}

static bool confirmer(int id, const char *question)
{
    if (U.confirmer == id && U.confirmer_images > 0)
    {
        U.confirmer = -1;
        return true;
    }
    U.confirmer = id;
    U.confirmer_images = 180;
    message(MSG_ATTENTE, "%s", question);
    return false;
}

static void appliquer_projet(void)
{
    seq_arret();
    for (int t = 0; t < NB_PISTES; t++)
        synthe_patch(t, &P->pistes[t].patch);
    seq_appliquer();
    samples_oublier();  // ui_tache relit ceux de ce projet
    U.accord = borner(U.accord, 0, P->nb_accords - 1);
    U.scene = 0;        // le set repart de sa première scène
}

// Un membre d'un ensemble joue le tempo et les accords de son chef : il ne
// les change pas (le chef les remettrait aussitôt). Rend vrai, avec un
// message, si c'est le cas.
static bool du_chef(const char *quoi)
{
    if (seq_role() != ENS_MEMBRE)
        return false;
    message(MSG_ATTENTE, "%s du chef de l'ensemble", quoi);
    return true;
}

// « mineur », « dorien » : le nom du mode au milieu d'une phrase.
static void mode_minuscule(char *b)
{
    strcpy(b, NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)]);
    if (b[0] >= 'A' && b[0] <= 'Z')
        b[0] = (char)(b[0] - 'A' + 'a');
}

// Écouter

static void ecouter_pas(void)
{
    if (batterie_choisie())
    {
        seq_frapper(U.fut, pas_choisi()->vel);
        return;
    }
    const piste_t *pi = piste();
    const pas_t *s = pas_choisi();
    const accord_t *a = &P->accords[seq_accord()];
    switch (U.piste)
    {
        case PISTE_MELODIE:
            seq_ecouter_note(U.piste, s->val + pi->octave * 12, s->vel);
            break;
        case PISTE_BASSE:
            seq_ecouter_note(U.piste, seq_note_basse(a, s->val, pi->octave), s->vel);
            break;
        case PISTE_ACCORDS:
            seq_ecouter_accord(a);
            break;
        default:
        {
            uint8_t n[NOTES_ACCORD_MAX];
            accord_notes(a, n);
            seq_ecouter_note(U.piste, n[0] + pi->octave * 12, s->vel);
            break;
        }
    }
}

// Un pas écrit (allumé, réglé) se fait entendre, sauf à la batterie : on
// l'écrit en jouant, et une frappe de plus casserait le rythme. Y l'écoute.
static void entendre_pas_ecrit(void)
{
    if (!batterie_choisie())
        ecouter_pas();
}

static int note_decaler(int n, int k)
{
    while (k > 0)
    {
        n = gamme_proche(borner(n + 1, 0, 127), P->tonique, P->mode, 1);
        k--;
    }
    while (k < 0)
    {
        n = gamme_proche(borner(n - 1, 0, 127), P->tonique, P->mode, -1);
        k++;
    }
    return borner(n, 0, 127);
}

// Les lots du sampler (PLAN-SAMPLER.md). Chacun écrit sa part de l'interface
// dans un fragment, inclus plus bas (juste avant ui_tache : il voit tout ce
// fichier), son mode d'emploi en tête :
//   ui_grain.h        l'onglet Grain de la page Son (E10)
//   ui_nuage_live.h   Live › Gestes : le nuage, le gel, le bégaiement (E12)
//   ui_futs.h         la batterie : le sample d'un fût, l'étouffement (E13)
//   ui_sequence.h     la page Pas : la place d'un pas (E20)
//   ui_rendus.h       Réglages › Rendus : rendre, reprendre, l'écho granulaire (E21)
//   ui_sons.h         la vue des sons : pré-écoute, favoris, étiquettes, renommer (E22)
// Ses champs, ses boutons et sa zone de la vue du miroir lui sont réservés
// dans ui_ids.h. Ce fichier-ci lui renvoie tout ce qui les touche (les six
// fonctions des champs, appuyer, le clavier, la tâche, la vue), et l'appelle
// là où sa place est faite ; un fragment vide ne change rien à l'écran.

// Une place à l'écran.
typedef struct
{
    int16_t x, y, l, h;
} place_t;

// Les moments de la tâche d'un lot : ui_init (tout remettre à zéro) ; à
// chaque image, les samples du projet tout juste accordés (chez un miroir
// aussi) ; puis, sauf chez un miroir, après les touches et les gestes de
// l'image, juste avant que la vue du miroir s'écrive.
enum { TACHE_INIT, TACHE_DEBUT, TACHE_FIN };
// Le clavier ouvert pour un bouton d'un lot (ouvrir_clavier, puis écrire
// U.nom_edite) : son titre, puis Valider (le texte est dans U.nom_edite) ou
// Annuler ; le fragment revient lui-même à sa page (changer_page).
enum { CLAVIER_TITRE, CLAVIER_VALIDE, CLAVIER_ANNULE };

// Une zone de décor d'un lot (zone(DECOR_LOT(LOT_…, n), signature)), n de 0 à 49.
#define DECOR_LOT(lot, n) cle(W_DECOR, 400 + (lot) * 50 + (n))

#define POUR_LES_LOTS(X) \
    X(GRAIN, grain) X(NUAGE, nuage) X(FUTS, futs) X(SEQUENCE, sequence) X(RENDUS, rendus) X(BIBLIO, biblio)

// Ce que chaque fragment fournit (le lot « grain » : grain_bornes, grain_lire…).
#define X(L, l)                                                             \
    static void l##_bornes(int id, int *mn, int *mx, int *grand);          \
    static int l##_origine(int id, int mn);                                 \
    static int l##_lire(int id);                                            \
    static void l##_ecrire(int id, int v);                                  \
    static const char *l##_nom(int id);                                     \
    static void l##_texte(int id, int v, char *b);                          \
    static uint32_t l##_sig(int id);                                        \
    static void l##_appuyer(int id);                                        \
    static const char *l##_clavier(int but, int moment);                    \
    static void l##_lacher(void);                                           \
    static void l##_tache(int moment);                                      \
    static void l##_vue_ecrire(uint8_t *v);                                 \
    static void l##_vue_lire(const uint8_t *v);
POUR_LES_LOTS(X)
#undef X

// Et ce que ui.c demande à un seul, là où sa place est faite.
// L'onglet Grain de la page Son (page_son, haut_son, activer)
static bool grain_onglet(void);
static void grain_ouvrir(bool deja);
static void grain_dessiner(void);
static bool grain_haut(const uint8_t *p, couleur_t c, bool eclaire);
static void grain_donne(int piste);     // donner_son : la piste vient de recevoir un son
static int depart_du_sample(int type, const uint8_t *grain, const sample_t *s);     // et d'où partent ses notes
// Live › Gestes (pave_xy, geste_pad, page_gestes, tactile, geste)
static bool nuage_la(void);
static place_t nuage_place_xy(int n);
static place_t nuage_place_geste(int g);
static void nuage_dessiner(void);
static void nuage_toucher(int px, int py);
static void nuage_geste(int g, bool tenu);
// La batterie (ligne_du_fut, choisir_son, nom_son_fut, page_son_batterie, haut_son_batterie, la vue des sons)
static bool futs_segment(void);
static bool futs_au_sample(int fut);
static void futs_modele(int fut);
static int futs_champs(int ids[4]);
static bool futs_vue(void);
static int futs_place(void);
static bool futs_donner(int k);
static const char *futs_nom_sample(int fut);
static bool futs_haut(couleur_t c);
// La page Pas (page_pas, dessiner_pas)
static int sequence_champs(int *ids);
static void sequence_effacer(void);
static uint32_t sequence_sig_pas(int i);
static void sequence_pas(int i, int x, int y, int l, int h);
// Réglages › Rendus (sections, page_reglages)
static bool rendus_section(void);
static void rendus_dessiner(void);
// La vue des sons (toucher_son)
static bool biblio_toucher(int k, bool stylet);

// Le lot d'un champ ou d'un bouton, −1 s'il n'est à aucun.
static int lot_de(int id, const int16_t debuts[NB_LOTS + 1])
{
    if (id < debuts[0] || id >= debuts[NB_LOTS])
        return -1;
    int k = 0;
    while (id >= debuts[k + 1])
        k++;
    return k;
}

static int lot_du_champ(int id)
{
    static const int16_t F[NB_LOTS + 1] = { F_GRAIN, F_NUAGE, F_FUTS, F_SEQUENCE, F_RENDUS, F_BIBLIO, F_LOTS_FIN };
    return lot_de(id, F);
}

static int lot_du_bouton(int id)
{
    static const int16_t B[NB_LOTS + 1] = { B_GRAIN, B_NUAGE, B_FUTS, B_SEQUENCE, B_RENDUS, B_BIBLIO, B_LOTS_FIN };
    return lot_de(id, B);
}

// Les renvois : le champ ou le bouton d'un lot, à son fragment.
static void lot_bornes(int id, int *mn, int *mx, int *grand)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: l##_bornes(id, mn, mx, grand); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static int lot_origine(int id, int mn)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_origine(id, mn);
        POUR_LES_LOTS(X)
#undef X
        default: return mn;
    }
}

static int lot_lire(int id)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_lire(id);
        POUR_LES_LOTS(X)
#undef X
        default: return 0;
    }
}

static void lot_ecrire(int id, int v)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: l##_ecrire(id, v); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static const char *lot_nom(int id)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_nom(id);
        POUR_LES_LOTS(X)
#undef X
        default: return "";
    }
}

static void lot_texte(int id, int v, char *b)
{
    b[0] = 0;
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: l##_texte(id, v, b); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static uint32_t lot_sig(int id)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_sig(id);
        POUR_LES_LOTS(X)
#undef X
        default: return 0;
    }
}

static void lot_appuyer(int id)
{
    switch (lot_du_bouton(id))
    {
#define X(L, l) case LOT_##L: l##_appuyer(id); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static const char *lot_clavier(int but, int moment)
{
    switch (lot_du_bouton(but))
    {
#define X(L, l) case LOT_##L: return l##_clavier(but, moment);
        POUR_LES_LOTS(X)
#undef X
        default: return "";
    }
}

// Ce que le stylet tenait se lâche (le stylet levé, une autre page, le
// miroir quitté).
static void lots_lacher(void)
{
#define X(L, l) l##_lacher();
    POUR_LES_LOTS(X)
#undef X
}

static void lots_tache(int moment)
{
#define X(L, l) l##_tache(moment);
    POUR_LES_LOTS(X)
#undef X
}

// Champs : lire, écrire, bornes, nom, texte

// Réglages › Pistes : cinq pistes, batterie comprise (F_T_… + 4).
static int piste_du_champ(int id)
{
    if (id >= F_T_CANAL && id < F_T_MUET + NB_PISTES + 1)
        return (id - F_T_CANAL) % (NB_PISTES + 1);
    return U.piste;
}

// Le fût d'un champ de la table de mixage (F_F_… + fût), ou le fût choisi.
static int fut_du_champ(int id)
{
    if (id >= F_F_VOLUME && id < F_F_VOLUME + NB_FUTS)
        return id - F_F_VOLUME;
    if (id >= F_F_ECHO && id < F_F_ECHO + NB_FUTS)
        return id - F_F_ECHO;
    return U.fut;
}

// Les champs d'une piste nommée (F_T_…) se comportent comme ceux de la
// piste choisie ; ceux d'un fût nommé (F_F_…), comme ceux du fût choisi.
static void sauver_config(void);
static void son_ailleurs(void);

static int champ_genre(int id)
{
    if (id >= F_SON && id < F_SON + NB_SONS_FUT)
        return F_SON;
    if (id >= F_T_CANAL && id < F_T_CANAL + NB_PISTES + 1)
        return F_CANAL;
    if (id >= F_T_SORTIE && id < F_T_SORTIE + NB_PISTES + 1)
        return F_SORTIE;
    if (id >= F_T_MUET && id < F_T_MUET + NB_PISTES + 1)
        return F_MUET;
    if (id >= F_F_VOLUME && id < F_F_VOLUME + NB_FUTS)
        return F_F_VOLUME;
    if (id >= F_F_ECHO && id < F_F_ECHO + NB_FUTS)
        return F_F_ECHO;
    if (id >= F_MIX_VOLUME && id < F_MIX_VOLUME + NB_PISTES + 1)
        return F_MIX_VOLUME;
    if (id >= F_MIX_ECHO && id < F_MIX_ECHO + NB_PISTES + 1)
        return F_MIX_ECHO;
    return id;
}

static void bornes(int id, int *mn, int *mx, int *grand)
{
    *mn = 0;
    *grand = 1;
    if (lot_du_champ(id) >= 0)
    {
        *mx = 0;
        lot_bornes(id, mn, mx, grand);
        return;
    }
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            if (U.piste == PISTE_MELODIE)
            {
                *mx = 127;
                *grand = 12;
            }
            else
            {
                *mx = U.piste == PISTE_BASSE ? NB_CHOIX_BASSE - 1 : 0;
            }
            break;
        case F_PAS_VEL: *mn = 1; *mx = 127; *grand = 10; break;
        case F_SON:
        case F_F_VOLUME:
        case F_F_ECHO:
        case F_MIX_VOLUME:
        case F_MIX_ECHO: *mx = 127; *grand = 10; break;
        case F_PAS_DUREE:
            // Un pas de batterie : ses frappes
            *mn = 1;
            *mx = batterie_choisie() ? FRAPPES_MAX : 16;
            *grand = batterie_choisie() ? 1 : 4;
            break;
        case F_PAS_PROB: *mx = 100; *grand = 10; break;
        case F_LONGUEUR: *mn = 1; *mx = PAS_MAX; *grand = NB_PAS; break;
        case F_OCTAVE: *mn = -3; *mx = 3; break;
        case F_MODE: *mx = U.piste == PISTE_ARPEGE ? NB_MODES_ARP - 1 : 3; break;
        case F_ETENDUE: *mn = 1; *mx = 3; break;
        case F_CANAL: *mx = 15; *grand = 4; break;
        case F_SORTIE: *mn = 1; *mx = 3; break;
        case F_MUET: *mx = 1; break;
        case F_FOND: *mx = 11; *grand = 7; break;
        case F_QUALITE: *mx = NB_QUALITES - 1; *grand = 4; break;
        case F_RENV: *mx = 3; break;
        case F_VOICING: *mx = NB_VOICINGS - 1; break;
        case F_ACC_OCTAVE: *mx = 6; break;
        case F_ACC_DUREE: *mn = 1; *mx = 16; *grand = 4; break;
        case F_TONIQUE: *mx = 11; *grand = 7; break;
        case F_GAMME: *mx = NB_MODES - 1; break;
        case F_CLAVIER: *mx = 6; break;
        case F_TEMPO: *mn = 40; *mx = 240; *grand = 10; break;
        case F_SWING: *mn = SWING_DROIT; *mx = SWING_MAX; *grand = 5; break;
        case F_HORLOGE:
        case F_SOLO:
        case F_ENVOI: *mx = 1; break;
        case F_JACK: *mx = NB_CASQUES - 1; break;
        case F_PROC: *mn = PROC_LEGER; *mx = PROC_HAUT; break;
        case F_ECHO_T: *mn = 1; *mx = 16; *grand = 4; break;
        case F_ECHO_R:
        case F_ECHO_N:
        case F_VOLUME: *mx = 127; *grand = 10; break;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3:
        case F_CHEF0:
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: *mx = 255; *grand = 10; break;
        case F_PORT: *mn = 1024; *mx = 65534; *grand = 100; break;
        case F_SAMPLE: *mx = sample_vu()->nb ? sample_vu()->nb - 1 : 0; break;
        case F_ZONES: *mn = *mx = sample_vu()->zones; break;
        case F_DEPART: *mx = sample_vu()->boucle ? 1 : 0; break;
        default:
            if (id >= F_PARAM)
            {
                *mx = PARAMS[id - F_PARAM].max;
                *grand = *mx > 20 ? 10 : (*mx > 10 ? 3 : 1);
            }
            else
            {
                *mx = 0;
            }
            break;
    }
}

static int champ_lire(int id)
{
    if (lot_du_champ(id) >= 0)
        return lot_lire(id);
    // La piste du champ, ou la batterie (pi nul) : sa longueur, son canal…
    int t = piste_du_champ(id);
    const piste_t *pi = t < NB_PISTES ? &P->pistes[t] : NULL;
    const batterie_t *b = &P->batterie;
    const pas_t *s = pas_choisi();
    const accord_t *a = accord_choisi();
    switch (champ_genre(id))
    {
        case F_PAS_VAL: return s->val;
        case F_PAS_VEL: return s->vel;
        case F_PAS_DUREE: return s->duree;
        case F_PAS_PROB: return s->prob;
        case F_LONGUEUR: return pi ? pi->longueur : b->longueur;
        case F_OCTAVE: return pi ? pi->octave : 0;
        case F_MODE: return pi ? pi->mode : 0;
        case F_ETENDUE: return pi ? pi->etendue : 1;
        case F_CANAL: return pi ? pi->canal : b->canal;
        case F_SORTIE: return pi ? pi->sortie : b->sortie;
        case F_MUET: return pi ? pi->muet : b->muet;
        case F_SON: return b->son[U.fut][id - F_SON];
        case F_F_VOLUME: return b->son[fut_du_champ(id)][SON_VOLUME];
        case F_F_ECHO: return b->echo[fut_du_champ(id)];
        case F_MIX_VOLUME:
            return id - F_MIX_VOLUME < NB_PISTES ? P->pistes[id - F_MIX_VOLUME].patch.p[P_VOLUME] : b->volume;
        case F_MIX_ECHO:
            return id - F_MIX_ECHO < NB_PISTES ? P->pistes[id - F_MIX_ECHO].patch.p[P_ECHO] : b->envoi;
        case F_FOND: return a->fond;
        case F_QUALITE: return a->qualite;
        case F_RENV: return a->renv;
        case F_VOICING: return a->voicing;
        case F_ACC_OCTAVE: return a->octave;
        case F_ACC_DUREE: return a->duree;
        case F_TONIQUE: return P->tonique;
        case F_GAMME: return P->mode;
        case F_CLAVIER: return U.octave_clavier;
        case F_TEMPO: return P->tempo;
        case F_SWING: return P->swing;
        case F_HORLOGE: return P->horloge;
        case F_ENVOI: return P->envoi_horloge;
        case F_ECHO_T: return P->echo_temps;
        case F_ECHO_R: return P->echo_retour;
        case F_ECHO_N: return P->echo_niveau;
        case F_VOLUME: return P->volume;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: return C->ip[id - F_IP0];
        case F_CHEF0:
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: return C->chef_ip[id - F_CHEF0];
        case F_PORT: return C->port;
        case F_JACK: return C->sortie_jack;
        case F_SOLO: return P->solo;
        case F_PROC: return config_processeur(C);
        case F_SAMPLE: return sample_vu()->rang - 1;
        case F_ZONES: return sample_vu()->zones;
        case F_DEPART: return patch_son()->p[P_MIX] == DEPART_BOUCLE;
        case F_BOUCLE: return sample_vu()->boucle;
        default:
            return id >= F_PARAM ? patch_son()->p[id - F_PARAM] : 0;
    }
}

static void champ_ecrire(int id, int v)
{
    if ((id == F_TEMPO && du_chef("Tempo")) || (id >= F_FOND && id <= F_GAMME && du_chef("Accords")))
        return;
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    v = borner(v, mn, mx);
    if (lot_du_champ(id) >= 0)
    {
        lot_ecrire(id, v);
        return;
    }
    int t = piste_du_champ(id);
    piste_t *pi = t < NB_PISTES ? &P->pistes[t] : NULL;
    batterie_t *b = &P->batterie;
    pas_t *s = pas_choisi();
    accord_t *a = accord_choisi();
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            s->val = (uint8_t)v;
            if (s->on)
                entendre_pas_ecrit();
            break;
        case F_PAS_VEL: s->vel = (uint8_t)v; break;
        case F_PAS_DUREE: s->duree = (uint8_t)v; break;
        case F_PAS_PROB: s->prob = (uint8_t)v; break;
        case F_LONGUEUR: *(pi ? &pi->longueur : &b->longueur) = (uint8_t)v; break;
        case F_OCTAVE: if (pi) pi->octave = (int8_t)v; break;
        case F_MODE: if (pi) pi->mode = (uint8_t)v; break;
        case F_ETENDUE: if (pi) pi->etendue = (uint8_t)v; break;
        case F_CANAL: *(pi ? &pi->canal : &b->canal) = (uint8_t)v; break;
        case F_SORTIE: *(pi ? &pi->sortie : &b->sortie) = (uint8_t)v; break;
        case F_MUET: *(pi ? &pi->muet : &b->muet) = (uint8_t)v; break;
        case F_SON:
            // Le son est recalculé (quelques ms), puis on l'entend.
            b->son[U.fut][id - F_SON] = (uint8_t)v;
            synthe_batterie(U.fut, b->modele[U.fut], b->son[U.fut]);
            seq_frapper(U.fut, 100);
            break;
        case F_F_VOLUME:
        {
            // Le volume seul ne recalcule pas le son.
            int f = fut_du_champ(id);
            b->son[f][SON_VOLUME] = (uint8_t)v;
            synthe_batterie(f, b->modele[f], b->son[f]);
            seq_frapper(f, 100);
            break;
        }
        case F_F_ECHO:
        {
            int f = fut_du_champ(id);
            b->echo[f] = (uint8_t)v;
            synthe_batterie_echo(f, v);
            seq_frapper(f, 100);
            break;
        }
        case F_MIX_VOLUME:
        case F_MIX_ECHO:
        {
            // Live › Mixage : le volume ou l'écho d'une piste (son patch,
            // glissé par le synthé), ou de toute la batterie.
            bool vol = champ_genre(id) == F_MIX_VOLUME;
            int k = id - (vol ? F_MIX_VOLUME : F_MIX_ECHO);
            if (k < NB_PISTES)
            {
                P->pistes[k].patch.p[vol ? P_VOLUME : P_ECHO] = (uint8_t)v;
                synthe_param(k, vol ? P_VOLUME : P_ECHO, v);
            }
            else
            {
                *(vol ? &b->volume : &b->envoi) = (uint8_t)v;
                synthe_batterie_kit(b->volume, b->envoi);
            }
            message(MSG_OK, "%s : %s %d", NOMS_PISTES[k], vol ? "volume" : "écho", v);
            break;
        }
        case F_FOND:
            a->fond = (uint8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_QUALITE:
            a->qualite = (uint8_t)v;
            if (a->renv >= QUALITES[v].n)
                a->renv = (uint8_t)(QUALITES[v].n - 1);
            seq_ecouter_accord(a);
            break;
        case F_RENV:
            a->renv = (uint8_t)borner(v, 0, QUALITES[a->qualite].n - 1);
            seq_ecouter_accord(a);
            break;
        case F_VOICING:
            a->voicing = (uint8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_ACC_OCTAVE:
            a->octave = (int8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_ACC_DUREE: a->duree = (uint8_t)v; break;
        case F_TONIQUE: P->tonique = (uint8_t)v; break;
        case F_GAMME: P->mode = (uint8_t)v; break;
        case F_CLAVIER: U.octave_clavier = v; break;
        case F_TEMPO:
            P->tempo = (uint16_t)v;
            seq_appliquer();
            break;
        case F_SWING: P->swing = (uint8_t)v; break;
        case F_HORLOGE:
            if (v != P->horloge)
            {
                seq_arret();
                P->horloge = (uint8_t)v;
                seq_appliquer();
            }
            break;
        case F_ENVOI: P->envoi_horloge = (uint8_t)v; break;
        case F_ECHO_T: P->echo_temps = (uint8_t)v; seq_appliquer(); break;
        case F_ECHO_R: P->echo_retour = (uint8_t)v; seq_appliquer(); break;
        case F_ECHO_N: P->echo_niveau = (uint8_t)v; seq_appliquer(); break;
        case F_VOLUME: P->volume = (uint8_t)v; seq_appliquer(); break;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: C->ip[id - F_IP0] = (uint8_t)v; break;
        case F_CHEF0:
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: C->chef_ip[id - F_CHEF0] = (uint8_t)v; break;
        case F_PORT: C->port = (uint16_t)v; break;
        case F_JACK:
            C->sortie_jack = (uint8_t)v;
            synthe_casque((casque_t)v);
            sauver_config();
            ui_message("%s", v == CASQUE_SEPARE ? "Casque : le synthé à gauche, la batterie à droite"
                             : v == CASQUE_CLIC ? "Casque : le son à gauche, le clic à droite" : "Casque : stéréo");
            break;
        case F_PROC:
            C->processeur = (uint8_t)v;
            synthe_processeur(v);
            sauver_config();
            ui_message("Processeur %s : %d voix", v == PROC_LEGER ? "léger" : v == PROC_MAX ? "au maximum" : "normal",
                       synthe_voix_du_mode());
            break;
        case F_SOLO:
            P->solo = (uint8_t)v;
            seq_appliquer();
            break;
        case F_DEPART:
            // La place du mélange des oscillateurs, sans objet ici (synthe_sample)
            patch_son()->p[P_MIX] = v ? DEPART_BOUCLE : 0;
            synthe_param(piste_son(), P_MIX, patch_son()->p[P_MIX]);
            break;
        default:
            if (id >= F_PARAM)
            {
                patch_son()->p[id - F_PARAM] = (uint8_t)v;
                synthe_param(piste_son(), id - F_PARAM, v);
            }
            break;
    }
}

static const char *nom_reglage(int id);

static const char *champ_nom(int id)
{
    if (lot_du_champ(id) >= 0)
        return lot_nom(id);
    switch (champ_genre(id))
    {
        case F_PAS_VAL: return "Note";
        case F_PAS_VEL: return "Vélocité";
        case F_PAS_DUREE: return batterie_choisie() ? "Frappes" : "Durée";
        case F_PAS_PROB: return "Chance";
        case F_SON: return NOMS_SONS_FUT[id - F_SON];
        case F_F_VOLUME:
        case F_MIX_VOLUME: return "Volume";
        case F_F_ECHO:
        case F_MIX_ECHO: return "Écho";
        case F_LONGUEUR: return "Longueur";
        case F_OCTAVE: return "Octave";
        case F_MODE: return U.piste == PISTE_ARPEGE ? "Sens" : "Égrenage";
        case F_ETENDUE: return "Étendue";
        case F_CANAL: return "Canal";
        case F_SORTIE: return "Sortie";
        case F_MUET: return "Muet";
        case F_FOND: return "Fondam.";
        case F_QUALITE: return "Qualité";
        case F_RENV: return "Renvers.";
        case F_VOICING: return "Voicing";
        case F_ACC_OCTAVE: return "Octave";
        case F_ACC_DUREE: return "Durée";
        case F_TONIQUE: return "Tonalité";
        case F_GAMME: return "Gamme";
        case F_CLAVIER: return "Clavier";
        case F_TEMPO: return "Tempo";
        case F_SWING: return "Swing";
        case F_HORLOGE: return "Horloge";
        case F_ENVOI: return "Envoi";
        case F_ECHO_T: return "Écho";
        case F_ECHO_R: return "Retour";
        case F_ECHO_N: return "Niveau";
        case F_VOLUME: return "Volume";
        case F_IP0: return "Adresse";
        case F_IP1:
        case F_IP2:
        case F_IP3: return "";
        case F_CHEF0: return "Chef";
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: return "";
        case F_PORT: return "Port";
        case F_JACK: return "Casque";
        case F_SOLO: return "Sons";
        case F_PROC: return "Processeur";
        case F_SAMPLE: return "Sample";
        case F_ZONES: return "Zones";
        case F_DEPART: return "Départ";
        case F_BOUCLE: return "Boucle";
        default:
            return id >= F_PARAM ? nom_reglage(id - F_PARAM) : "";
    }
}

static const char *nom_son_de(int t);

static void champ_texte(int id, int v, char *b)
{
    static const char *const SORTIES[4] = { "Aucune", "Synthé", "MIDI", "Les 2" };
    static const char *const BASSES[NB_CHOIX_BASSE] = { "Fond.", "Tierce", "Quinte", "7e", "Octave", "5te bas" };
    if (lot_du_champ(id) >= 0)
    {
        lot_texte(id, v, b);
        return;
    }
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            if (U.piste == PISTE_MELODIE)
                texte_note(v, b);
            else if (U.piste == PISTE_BASSE)
                strcpy(b, BASSES[borner(v, 0, NB_CHOIX_BASSE - 1)]);
            else
                strcpy(b, "Accord");
            break;
        case F_PAS_DUREE:
            if (batterie_choisie())
            {
                sprintf(b, "×%d", v);
                break;
            }
            // fallthrough
        case F_LONGUEUR:
            sprintf(b, "%d pas", v);
            break;
        case F_ECHO_T: sprintf(b, "%d/16", v); break;
        case F_TEMPO: sprintf(b, "%d BPM", v); break;
        case F_PAS_PROB: sprintf(b, "%d %%", v); break;
        case F_SON: batterie_texte(U.fut, P->batterie.modele[U.fut], id - F_SON, v, b); break;
        case F_OCTAVE:
            if (v)
                sprintf(b, "%+d", v);
            else
                strcpy(b, "0");
            break;
        case F_MODE:
            if (U.piste == PISTE_ARPEGE)
                strcpy(b, NOMS_MODES_ARP[borner(v, 0, NB_MODES_ARP - 1)]);
            else if (v == 0)
                strcpy(b, "Non");
            else
                sprintf(b, "%d", v);
            break;
        case F_ETENDUE: sprintf(b, "%d oct.", v); break;
        case F_CANAL: sprintf(b, "%d", v + 1); break;
        case F_SORTIE: strcpy(b, SORTIES[v & 3]); break;
        case F_MUET:
        case F_ENVOI: strcpy(b, v ? "Oui" : "Non"); break;
        case F_JACK: strcpy(b, v == CASQUE_SEPARE ? "Séparé" : v == CASQUE_CLIC ? "Son + clic" : "Stéréo"); break;
        case F_FOND:
        case F_TONIQUE: strcpy(b, NOMS_NOTES[borner(v, 0, 11)]); break;
        case F_QUALITE:
            strcpy(b, QUALITES[borner(v, 0, NB_QUALITES - 1)].nom[0] ? QUALITES[v].nom : "maj");
            break;
        case F_RENV:
            if (v)
                sprintf(b, "%d", v);
            else
                strcpy(b, "Non");
            break;
        case F_VOICING: strcpy(b, NOMS_VOICINGS[borner(v, 0, NB_VOICINGS - 1)]); break;
        case F_ACC_OCTAVE: sprintf(b, "%d", v); break;
        case F_ACC_DUREE: sprintf(b, "%d temps", v); break;
        case F_GAMME: strcpy(b, NOMS_MODES[borner(v, 0, NB_MODES - 1)]); break;
        case F_CLAVIER: texte_note(12 * (v + 2), b); break;
        case F_SWING:
            if (v <= SWING_DROIT)
                strcpy(b, "Non");
            else
                sprintf(b, "%d %%", v);
            break;
        case F_SOLO: strcpy(b, v ? "Un seul" : "Par piste"); break;
        case F_PROC: strcpy(b, v == PROC_LEGER ? "Léger" : v == PROC_MAX ? "Max" : "Normal"); break;
        case F_HORLOGE: strcpy(b, v ? "Externe" : "Interne"); break;
        case F_SAMPLE:
        {
            const char *nom = nom_son_de(piste_son());
            snprintf(b, NOM_MAX, "%s", nom ? nom : "");
            break;
        }
        case F_DEPART: strcpy(b, v ? "Boucle" : "Tête"); break;
        case F_BOUCLE:
            if (!v)
                strcpy(b, "Non");
            else if (v < 1000)
                sprintf(b, "%d ms", v);
            else
                sprintf(b, "%d,%d s", v / 1000, v / 100 % 10);
            break;
        default:
            if (id >= F_PARAM)
                synthe_texte_valeur(id - F_PARAM, v, b);
            else
                sprintf(b, "%d", v);
            break;
    }
}

// L'origine d'un potentiomètre : le zéro d'un réglage bipolaire.
static int champ_origine(int id, int mn)
{
    if (lot_du_champ(id) >= 0)
        return lot_origine(id, mn);
    if (id >= F_PARAM)
    {
        int c = synthe_param_centre(id - F_PARAM);
        return c >= 0 ? c : mn;
    }
    if (id == F_OCTAVE)
        return 0;
    return mn;
}

// Éléments

static void ajouter(int genre, int id, int x, int y, int l, int h)
{
    if (nbW == W_MAX)
        return;
    widget_t *w = &W[nbW++];
    w->genre = (uint8_t)genre;
    w->id = (int16_t)id;
    w->x = (int16_t)x;
    w->y = (int16_t)y;
    w->l = (int16_t)l;
    w->h = (int16_t)h;
}

static bool focus(int genre, int id)
{
    return U.focus == cle(genre, id);
}

static couleur_t couleur_piste(void)
{
    return COUL[U.piste];
}

// La couleur des jauges : celle de la piste, l'accent dans Accords et Réglages.
static couleur_t couleur_champs(void)
{
    if (U.page == PAGE_ACCORDS)
        return COUL[PISTE_ACCORDS];
    return U.page == PAGE_REGLAGES ? C_ACCENT : couleur_piste();
}

// Plus clair quand plus fort : une note, un pas allumé (13 à partir de 100).
static int teinte_velocite(int vel)
{
    return 7 + (vel > 100 ? 100 : vel) * 6 / 100;
}

// Texte placé par sa ligne de base yb, comme dans les maquettes ; rend la
// largeur.
static int tx(int x, int yb, const police_t *p, couleur_t c, const char *t)
{
    return d_texte(x, yb - p->ascendante, p, c, t);
}

static int txf(int x, int yb, const police_t *p, couleur_t c, const char *f, ...)
    __attribute__((format(printf, 5, 6)));

static int txf(int x, int yb, const police_t *p, couleur_t c, const char *f, ...)
{
    char b[80];
    va_list va;
    va_start(va, f);
    vsnprintf(b, sizeof(b), f, va);
    va_end(va);
    return tx(x, yb, p, c, b);
}

static int tx_d(int xd, int yb, const police_t *p, couleur_t c, const char *t)
{
    int w = d_largeur(p, t);
    tx(xd - w, yb, p, c, t);
    return w;
}

static void tx_c(int x, int yb, int l, const police_t *p, couleur_t c, const char *t)
{
    tx(x + (l - d_largeur(p, t)) / 2, yb, p, c, t);
}

// Au plus l pixels de large (coupé) ; rend la largeur dessinée.
static int tx_l(int x, int yb, int l, const police_t *p, couleur_t c, const char *t)
{
    d_texte_l(x, yb - p->ascendante, l, p, c, t);
    int w = d_largeur(p, t);
    return w < l ? w : l;
}

// La ligne de base d'un texte centré dans une boîte de hauteur h (comme une
// ligne de hauteur 1 en CSS ; l'ascendante de ces polices est leur taille).
static int base_centree(int y, int h, const police_t *p)
{
    int a = p->ascendante;
    return y + ((h - a) * 500 + a * 864 + 500) / 1000;
}

// Le panneau sous les éléments qu'on dessine (actif faux : le fond de
// l'écran). Un élément redessiné seul efface son rectangle, puis y remet la
// part du panneau qui est dessous : dessiné par morceaux ou en entier,
// l'écran est le même.
static struct
{
    bool actif;
    int16_t x, y, l, h;
    uint8_t r;
    couleur_t fond, relief;
} support;

static void support_debut(int x, int y, int l, int h, int r, couleur_t fond, couleur_t relief)
{
    support.actif = true;
    support.x = (int16_t)x;
    support.y = (int16_t)y;
    support.l = (int16_t)l;
    support.h = (int16_t)h;
    support.r = (uint8_t)r;
    support.fond = fond;
    support.relief = relief;
}

static void support_fin(void)
{
    support.actif = false;
}

// Efface un rectangle (le fond, puis le panneau qui le porte) et y découpe
// le dessin. d_clip_tout() après.
static void sous(int x, int y, int l, int h)
{
    d_clip_tout();
    d_rect(x, y, l, h, d_fond());
    d_clip(x, y, l, h);
    if (support.actif)
        d_panneau(support.x, support.y, support.l, support.h, support.r, support.fond, support.relief);
}

// Une touche en relief : la face, et une ombre plus sombre sur les ho
// pixels du bas (dans la découpe en cours).
static void touche_relief(int x, int y, int l, int h, int r, couleur_t face, couleur_t ombre, int ho)
{
    decoupe_t d = d_clip_lire();
    d_clip_et(x, y, l, h - ho);
    d_arrondi(x, y, l, h, r, face);
    d_clip_remettre(d);
    d_clip_et(x, y + h - ho, l, ho);
    d_arrondi(x, y, l, h, r, ombre);
    d_clip_remettre(d);
}

// Un interrupteur de 18 × 10.
static void interrupteur(int x, int y, bool allume, couleur_t c)
{
    d_arrondi(x, y, 18, 10, 5, allume ? c : C_CREUX);
    d_arrondi(x + (allume ? 9 : 1), y + 1, 8, 8, 4, allume ? C_TEXTE : C_SECOND);
}

// Un titre de groupe en capitales (« PAS 1 sur Am »), suivi de morceaux en
// petit, et prolongé d'un filet jusqu'au bout de sa largeur.
typedef struct
{
    const char *t;
    couleur_t c;
    int8_t marge;
} morceau_t;

static void entete(int cle_decor, int x, int yb, int l, const char *caps, const morceau_t *m, int n)
{
    uint32_t s = sig(sig(sig(x, yb), l), n);
    s = sig_texte(s, caps);
    for (int i = 0; i < n; i++)
        s = sig(sig(sig_texte(s, m[i].t), m[i].c), m[i].marge);
    if (!zone(cle(W_DECOR, cle_decor), s))
        return;
    sous(x, yb - 9, l, 12);
    int xx = x + tx(x, yb, &POLICE_CAPITALE, C_TEXTE, caps);
    for (int i = 0; i < n; i++)
        xx += m[i].marge + tx(xx + m[i].marge, yb, &POLICE_PETITE, m[i].c, m[i].t);
    if (x + l - 4 > xx + 5)
        d_rect(xx + 5, yb - 6, x + l - 4 - xx - 5, 1, C_RELEVE);
    d_clip_tout();
}

// Panneaux de réglages : des colonnes, chacune un champ (une case qui se
// dessine seule) avec son nom, sa valeur forte et son unité, une jauge fine
// (en segments pour un choix court, depuis le centre pour un réglage
// bipolaire). Au curseur : un contour blanc.
enum
{
    R_CENTRE = 1,       // nom et valeur centrés
    R_SANS_FILET = 2,   // pas de filet entre les colonnes
    R_SANS_NOM = 4,     // la valeur seule, plus haut (Réglages › Pistes)
    R_ADRESSE = 8,      // l'adresse du Mac : des points entre les colonnes
    R_HAUT = 16,        // un panneau haut (Compo, 38 ou 42) : le nom en haut, la valeur et la jauge en bas
    R_TITRE = 32,       // (avec R_HAUT) la valeur en titre (16) plutôt qu'en fort (12)
};

// « 3 pas » : la valeur « 3 », et rend l'unité « pas ». Seulement pour un
// texte qui commence par un nombre (« Par piste » reste entier).
static const char *separer_unite(char *t)
{
    bool nombre = (t[0] >= '0' && t[0] <= '9') || ((t[0] == '+' || t[0] == '-') && t[1] >= '0' && t[1] <= '9');
    char *e = nombre ? strchr(t, ' ') : NULL;
    if (!e)
        return "";
    *e = 0;
    return e + 1;
}

static void jauge(int x, int y, int l, int v, int mn, int mx, int o, couleur_t c)
{
    int n = mx - mn + 1;
    if (n <= 8)
    {
        for (int i = 0; i < n; i++)
        {
            int xa = x + i * (l + 2) / n, xb = x + (i + 1) * (l + 2) / n - 2;
            d_arrondi(xa, y, xb - xa, 2, 1, mn + i == v ? c : C_CREUX);
        }
        return;
    }
    d_arrondi(x, y, l, 2, 1, C_CREUX);
    int pv = (v - mn) * l / (mx - mn), po = (o - mn) * l / (mx - mn);
    if (pv != po)
        d_rect(x + (pv < po ? pv : po), y, abs(pv - po), 2, c);
    if (o != mn)
        d_rect(x + (o - mn) * (l - 1) / (mx - mn), y - 1, 1, 4, C_SECOND);
    d_rect(x + (v - mn) * (l - 1) / (mx - mn), y - 1, 1, 4, C_BLANC);
}

static bool sans_effet(int id);

static void colonne(int id, int cx, int y, int cw, int h, int options, bool filet, couleur_t c)
{
    ajouter(W_CHAMP, id, cx, y, cw, h);
    bool f = focus(W_CHAMP, id);
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    bool actif = mx > mn;
    int v = champ_lire(id);
    int o = champ_origine(id, mn);
    const char *nom = (options & R_SANS_NOM) ? "" : champ_nom(id);
    // Ce qui se lit sans se régler, ou n'a qu'un choix : le sample et ce qu'il est
    if (id == F_SAMPLE || ((id == F_ZONES || id == F_BOUCLE) && sample_vu()->etat == SAMPLE_PRET))
        actif = true;
    // Le texte d'une valeur ne dépend que d'elle, de la piste et du fût (et
    // de son son) : il n'est écrit (sprintf, flottants) que pour redessiner.
    uint32_t s = sig(sig(sig(sig(sig(sig(sig(id, v), f), actif), c), filet), mn), mx);
    s = sig(sig(sig(sig(sig(sig(sig(s, o), cx), cw), y), h), options), support.actif ? support.fond : 0);
    s = sig(sig(sig(s, U.piste), U.fut), P->batterie.modele[U.fut]);
    s = sig_texte(s, nom);
    if (id == F_SAMPLE)
    {
        const char *lui = nom_son_de(piste_son());
        s = sig_texte(s, lui ? lui : "");
    }
    // Un réglage que ce son n'entend pas (l'indice de FM hors de la FM…) : il se
    // règle, mais en gris.
    const bool vain = id >= F_PARAM && id < F_PARAM + NB_PARAMS && sans_effet(id - F_PARAM);
    s = sig(s, vain);
    if (lot_du_champ(id) >= 0)
        s = sig(s, lot_sig(id));
    if (!zone(cle(W_CHAMP, id), s))
        return;
    char t[24];
    if (actif)
        champ_texte(id, v, t);
    else
        strcpy(t, "—");

    sous(cx, y, cw, h);
    if (f)
    {
        d_arrondi(cx + 1, y + 1, cw - 2, h - 2, 3, C_RELEVE);
        d_cadre(cx + 1, y + 1, cw - 2, h - 2, 3, C_BLANC);
    }
    else if (filet)
    {
        if (options & R_HAUT)
            d_rect(cx, y + 8, 1, h - 16, C_RELEVE);
        else if (h < 26)
            d_rect(cx, y + 5, 1, 13, C_RELEVE);
        else
            d_rect(cx, y + 7, 1, h - 14, C_RELEVE);
    }
    bool centre = options & R_CENTRE, haut = options & R_HAUT;
    int lt = cw - 12, yn = haut ? y + 13 : y + 10, yv = haut ? y + h - 11 : y + 22, yj = haut ? y + h - 7 : y + 25;
    const police_t *pv = (options & R_TITRE) ? &POLICE_TITRE : &POLICE_FORTE;
    if (nom[0])
    {
        couleur_t cn = f ? C_TEXTE : C_LEGENDE;
        if (centre)
            tx_c(cx, yn, cw, &POLICE_PETITE, cn, nom);
        else
            tx_l(cx + 6, yn, haut ? cw - 8 : lt, &POLICE_PETITE, cn, nom);
    }
    else if (options & R_SANS_NOM)
    {
        yv = y + (h * 3 + 2) / 5;       // 17 sur 29 pixels, 14 sur 23
        yj = yv + (h < 26 ? 4 : 5);
    }
    if (options & R_ADRESSE)
    {
        // Les points de l'adresse et les deux-points du port tombent sur le
        // bord de deux colonnes : chacune en dessine sa part.
        // L'adresse du chef (Réglages › Ensemble) : des points, sans port.
        bool ip = (id > F_IP0 && id <= F_IP3) || (id > F_CHEF0 && id <= F_CHEF3);
        const char *gauche = id == F_PORT ? ":" : (ip ? "." : NULL);
        const char *droite = id == F_IP3 ? ":" : ((id >= F_IP0 && id < F_IP3) || (id >= F_CHEF0 && id < F_CHEF3) ? "." : NULL);
        if (gauche)
            tx_c(cx - 3, y + 24, 6, &POLICE_FORTE, C_LEGENDE, gauche);
        if (droite)
            tx_c(cx + cw - 3, y + 24, 6, &POLICE_FORTE, C_LEGENDE, droite);
    }
    if (!actif)
    {
        tx(cx + 6, yv, pv, C_ETEINT, t);
        d_clip_tout();
        return;
    }
    const char *u = separer_unite(t);
    int lu = u[0] ? 2 + d_largeur(&POLICE_PETITE, u) : 0;
    const police_t *p = pv;
    if (d_largeur(p, t) + lu > lt)
        p = &POLICE_FORTE;
    if (d_largeur(p, t) + lu > lt)
        p = &POLICE_TEXTE;
    if (d_largeur(p, t) + lu > lt)
        p = &POLICE_PETITE;
    int xv = centre ? cx + (cw - d_largeur(p, t) - lu) / 2 : cx + 6;
    int w = tx_l(xv, yv, lt, p, vain ? C_LEGENDE : C_TEXTE, t);
    if (u[0])
        tx(xv + w + 2, yv, &POLICE_PETITE, vain ? C_LEGENDE : C_SECOND, u);
    if (vain)
        c = C_LEGENDE;
    if (id == F_ZONES)
        jauge(cx + 6, yj, lt, v, 1, v, 1, c);
    else if (id == F_BOUCLE)
        jauge(cx + 6, yj, lt, v ? 127 : 0, 0, 127, 0, c);
    else if (id == F_SAMPLE && v < 0 && mx > 7)
        d_arrondi(cx + 6, yj, lt, 2, 1, C_CREUX);       // il n'est pas dans la liste
    else
        jauge(cx + 6, yj, lt, v, mn, mx, o, c);
    d_clip_tout();
}

// Un panneau de n colonnes (largeurs données, ou égales, le reste aux
// dernières) ; elles commencent en x0 (x, sauf une étiquette avant).
static void rack_x(int x, int y, int l, int h, couleur_t fond, int options, couleur_t c, const int *ids, int n,
                   const uint8_t *largeurs, int x0)
{
    support_debut(x, y, l, h, 4, fond ? fond : C_PANNEAU, C_RELEVE);
    int foc = -1;
    for (int i = 0; i < n; i++)
        if (focus(W_CHAMP, ids[i]))
            foc = i;
    int place = x + l - x0, base = place / n, plus = place - base * n, cx = x0;
    for (int i = 0; i < n; i++)
    {
        int cw = largeurs ? largeurs[i] : base + (i >= n - plus ? 1 : 0);
        bool filet = i > 0 && i != foc && i - 1 != foc && !(options & R_SANS_FILET);
        colonne(ids[i], cx, y, cw, h, options, filet, c);
        cx += cw;
    }
    support_fin();
}

static void rack(int x, int y, int l, const int *ids, int n)
{
    rack_x(x, y, l, 30, 0, 0, couleur_champs(), ids, n, NULL, x);
}

// Un panneau de réglages de Compo, plus haut (38 ou 42) : le nom en haut,
// la valeur plus bas, en titre (R_TITRE) ou en fort, la jauge dessous.
static void panneau_reglages(int x, int y, int l, int h, const int *ids, int n, int options, const uint8_t *largeurs)
{
    rack_x(x, y, l, h, 0, R_HAUT | options, couleur_champs(), ids, n, largeurs, x);
}

// Boutons : primaire (l'accent), second (relevé), fantôme, danger, allumé.
static void bouton_p(int id, int x, int y, int l, int h, int icone, const char *texte, int style,
                     const police_t *pol, int r)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    uint32_t s = sig(sig(sig(sig(sig(id, f), style), icone), r), pol->ascendante);
    s = sig(sig(sig(sig(s, x), y), l), h);
    s = sig(s, support.actif ? support.fond : 0);
    s = sig_texte(s, texte ? texte : "");
    if (!zone(cle(W_BOUTON, id), s))
        return;
    couleur_t fond = 0, encre = C_TEXTE, haut = 0;
    switch (style)
    {
        case STYLE_PLEIN: fond = C_ACCENT; encre = C_FACADE; break;
        case STYLE_ALLUME: fond = melange(C_CASE, C_ACCENT, 5); encre = C_ACCENT; break;
        case STYLE_DISCRET: encre = C_SECOND; break;
        case STYLE_DANGER: fond = C_CASE; encre = C_ALERTE; haut = C_GRIS6; break;
        case STYLE_ATTENTE: fond = melange(C_CASE, C_ATTENTE, 2); encre = C_ATTENTE; haut = C_GRIS7; break;
        default: fond = C_RELEVE; haut = C_GRIS7; break;
    }
    sous(x, y, l, h);
    if (fond)
        d_panneau(x, y, l, h, r, fond, haut);
    if (f)
        d_cadre(x, y, l, h, r, C_BLANC);
    int li = icone >= 0 ? ICONES[icone].l : 0;
    int lt = texte ? d_largeur(pol, texte) : 0;
    int total = lt + li + (lt && li ? 5 : 0);
    int x0 = x + (l - total) / 2;
    if (icone >= 0)
        d_icone(x0, y + (h - ICONES[icone].h) / 2, icone, encre);
    if (texte)
        tx(x0 + li + (li ? 5 : 0), base_centree(y, h, pol), pol, encre, texte);
    d_clip_tout();
}

static void bouton(int id, int x, int y, int l, int h, int icone, const char *texte, int style)
{
    bouton_p(id, x, y, l, h, icone, texte, style, &POLICE_TEXTE, 4);
}

// Un réglage oui/non en panneau : son nom et un interrupteur.
static void bascule(int id, int x, int y, int l, int h, const char *texte, bool allume)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig_texte(sig(sig(id, f), allume), texte)))
        return;
    sous(x, y, l, h);
    d_panneau(x, y, l, h, 4, C_PANNEAU, C_RELEVE);
    if (f)
        d_cadre(x, y, l, h, 4, C_BLANC);
    tx(x + 6, base_centree(y, h, &POLICE_PETITE), &POLICE_PETITE, C_TEXTE, texte);
    interrupteur(x + l - 24, y + (h - 10) / 2, allume, C_ACCENT);
    d_clip_tout();
}

// Les deux modes : Live a ses pages (et le clavier, quand il nomme une
// scène) ; chaque mode garde la page où l'on était.
static bool live(void)
{
    return U.mode == MODE_LIVE;
}

static bool page_live(int page)
{
    return page >= PAGE_JOUER && page <= PAGE_MIXAGE;
}

// L'onglet d'une page dans son mode (une sous-page : celui d'où elle vient).
static int onglet_de(int page)
{
    if (page_live(page))
        return page - PAGE_JOUER;
    if (page == PAGE_CLAVIER && live())
        return PAGE_SCENES - PAGE_JOUER;
    return page >= NB_PAGES ? PAGE_REGLAGES : page;
}

static int page_de_l_onglet(int i)
{
    return live() ? PAGE_JOUER + i : i;
}

static void basculer_mode(void)
{
    int p = U.page;
    U.mode = live() ? MODE_COMPO : MODE_LIVE;
    changer_page(U.page_autre);
    U.page_autre = p;
    U.page_dessinee = -1;       // tout redessiner (le clavier sert aux deux)
    U.page_haut = -1;
}

static void onglet_suivant(void)
{
    changer_page(page_de_l_onglet((onglet_de(U.page) + 1) % NB_PAGES));
}

// Barre d'onglets : les quatre pages du mode (un voyant sur la page choisie :
// l'accent en Compo, le blanc en Live), R ⇅ pour changer de mode, et la
// lecture (verte en lecture ; en Live, de la couleur d'attente quand l'arrêt
// attend la mesure).

static void barre_onglets(void)
{
    int choisi_i = onglet_de(U.page), m = U.mode;
    const int y = BARRE_Y, h = HAUTEUR - BARRE_Y;
    support_debut(0, y, LARGEUR, h, 0, C_PANNEAU, C_RELEVE);
    if (zone(cle(W_DECOR, 1), 1))
    {
        sous(0, y, LARGEUR, h);
        d_clip_tout();
    }
    for (int i = 0; i < NB_PAGES; i++)
    {
        int x = 2 + i * 44, l = 44;
        ajouter(W_ONGLET, i, x, y, l, h);
        bool choisi = choisi_i == i;
        bool f = focus(W_ONGLET, i);
        if (!zone(cle(W_ONGLET, i), sig(sig(choisi, f), m)))
            continue;
        sous(x, y, l, h);
        couleur_t c = choisi ? C_TEXTE : C_LEGENDE;
        if (f)
            d_cadre(x + 1, y + 3, l - 2, h - 4, 5, C_BLANC);
        d_icone(x + 15, y + 3, ICONES_ONGLETS[m][i], c);
        tx_c(x, y + 26, l, &POLICE_PETITE, c, NOMS_ONGLETS[m][i]);
        if (choisi)
            d_arrondi(x + 14, y, 16, 2, 1, m == MODE_LIVE ? C_BLANC : C_ACCENT);
        d_clip_tout();
    }

    // R ⇅ : changer de mode au stylet
    ajouter(W_BOUTON, B_MODE, 180, y, 36, h);
    bool fm = focus(W_BOUTON, B_MODE);
    if (zone(cle(W_BOUTON, B_MODE), sig(fm, 1)))
    {
        sous(180, y, 36, h);
        const int bx = 182, by = y + 3, bl = 32, bh = 24;
        d_panneau(bx, by, bl, bh, 6, C_RELEVE, C_GRIS7);
        if (fm)
            d_cadre(bx, by, bl, bh, 6, C_BLANC);
        tx(bx + 6, by + 16, &POLICE_CAPITALE, C_SECOND, "R");
        d_icone(bx + 15, by + 6, ICONE_ECHANGER_12, C_TEXTE);
        d_clip_tout();
    }

    // Lecture
    bool joue = seq_joue();
    bool arret_attend = joue && live() && seq_scene_en_attente() == SCENE_FIN;
    ajouter(W_BOUTON, B_LECTURE, 216, y, LARGEUR - 216, h);
    bool f = focus(W_BOUTON, B_LECTURE);
    if (zone(cle(W_BOUTON, B_LECTURE), sig(sig(sig(joue, f), P->horloge), arret_attend)))
    {
        sous(216, y, LARGEUR - 216, h);
        const int bx = 218, by = y + 3, bl = 34, bh = 24;
        bool vert = joue && !P->horloge;
        d_panneau(bx, by, bl, bh, 6, arret_attend ? C_ATTENTE : (vert ? C_OK : C_RELEVE), C_GRIS7);
        if (f)
            d_cadre(bx, by, bl, bh, 6, C_BLANC);
        if (P->horloge)
            tx_c(bx, base_centree(by, bh, &POLICE_CAPITALE), bl, &POLICE_CAPITALE, C_BLEU, "EXT");
        else
            d_icone(bx + (bl - 14) / 2, by + (bh - 14) / 2, joue ? ICONE_ARRET : ICONE_LECTURE,
                    joue ? C_FACADE : C_TEXTE);
        d_clip_tout();
    }
    support_fin();
}

// Coupures : une piste (0 à 3), la batterie, ou un fût (COUPURE_FUT + fût)

static bool est_coupe(int cible)
{
    if (cible < NB_PISTES)
        return P->pistes[cible].muet;
    if (cible == PISTE_BATTERIE)
        return P->batterie.muet;
    return (P->batterie.muets >> (cible - COUPURE_FUT)) & 1;
}

// Tout de suite, ou au premier temps de la mesure suivante (en lecture).
static void couper(int cible, bool a_la_mesure)
{
    seq_couper(cible, a_la_mesure);
    const char *nom = cible < COUPURE_FUT ? NOMS_PISTES[cible] : NOMS_FUTS[cible - COUPURE_FUT];
    // Les pistes (et la caisse) au féminin ; le kick et le charley au masculin.
    bool m = cible == COUPURE_FUT + FUT_KICK || cible == COUPURE_FUT + FUT_CHARLEY;
    bool c = est_coupe(cible);
    if (a_la_mesure && seq_joue())
    {
        // En attente, ce qui se fera ; annulée, ce qui ne se fera pas.
        if (seq_coupures_en_attente() >> cible & 1)
            message(MSG_ATTENTE, "%s %s à la mesure", nom,
                    c ? (m ? "rétabli" : "rétablie") : (m ? "coupé" : "coupée"));
        else
            message(MSG_ATTENTE, "%s : %s", nom, c ? "retour annulé" : "coupure annulée");
        return;
    }
    message(c ? MSG_ATTENTE : MSG_OK, "%s %s", nom, c ? (m ? "coupé" : "coupée") : (m ? "rétabli" : "rétablie"));
}

static bool batterie_sonne(void)
{
    for (int f = 0; f < NB_FUTS; f++)
        if (synthe_frappe_en_cours(f))
            return true;
    return false;
}

// Les rails : un panneau de 22 en haut de l'écran du bas, cinq cases (les
// pistes, batterie comprise, ou les sections des Réglages). Une case se
// touche de 0 à 25 (le haut de l'écran compris).
static const uint8_t LARG5[5] = { 50, 49, 50, 49, 50 };

// Les pistes (en-tête des pages Pas et Son) : une pastille qui s'allume
// quand la piste sonne, le nom barré de rouge quand elle est coupée, un
// cadre de la couleur d'attente quand une coupure attend la mesure suivante.
static void pastilles(void)
{
    support_debut(4, 2, 248, RAIL_H, 5, C_PANNEAU, 0);
    int x = 4;
    for (int t = 0; t <= NB_PISTES; t++)
    {
        int l = LARG5[t];
        ajouter(W_PISTE, t, x, 0, l, 26);
        bool muet = *muet_de(t);
        bool choisi = U.piste == t, f = focus(W_PISTE, t);
        bool sonne = t == PISTE_BATTERIE && batterie_sonne();
        bool attente = seq_coupures_en_attente() >> t & 1;
        for (int n = 0; n < 128; n++)
            sonne |= U.notes[n] == t + 1;
        if (zone(cle(W_PISTE, t), sig(sig(sig(sig(choisi, f), muet), sonne), attente)))
        {
            sous(x, 0, l, 25);
            if (choisi)
                d_arrondi(x + 1, 3, l - 2, RAIL_H - 2, 4, melange(C_CASE, COUL[t], 4));
            if (attente)
                d_cadre(x + 1, 3, l - 2, RAIL_H - 2, 4, C_ATTENTE);
            else if (f)
                d_cadre(x + 1, 3, l - 2, RAIL_H - 2, 4, C_BLANC);
            d_arrondi(x + 5, 10, 5, 5, 2, muet ? C_ETEINT : (sonne ? C_BLANC : COUL[t]));
            int w = tx_l(x + 12, 17, l - 13, &POLICE_PETITE,
                         choisi ? C_TEXTE : (muet ? C_LEGENDE : C_SECOND), NOMS_PISTES[t]);
            if (muet)
                d_rect(x + 12, 13, w, 1, C_ROUGE);      // barré

            d_clip_tout();
        }
        x += l;
    }
    support_fin();
}

// Les six sections des Réglages ; une septième, Rendus, quand le fragment
// des rendus la donne (ui_rendus.h) : elles se serrent.
static const uint8_t LARG6[NB_SECTIONS] = { 40, 37, 33, 38, 36, 64 };
static const uint8_t LARG7[NB_SECTIONS + 1] = { 38, 34, 30, 35, 33, 44, 34 };

static void sections(void)
{
    support_debut(4, 2, 248, RAIL_H, 5, C_PANNEAU, 0);
    int x = 4;
    const int nb = NB_SECTIONS + rendus_section();
    for (int s = 0; s < nb; s++)
    {
        int l = nb > NB_SECTIONS ? LARG7[s] : LARG6[s];
        ajouter(W_SECTION, s, x, 0, l, 26);
        bool choisi = U.section == s && U.page == PAGE_REGLAGES, f = focus(W_SECTION, s);
        if (zone(cle(W_SECTION, s), sig(sig(choisi, f), x)))
        {
            sous(x, 0, l, 25);
            if (choisi)
            {
                d_arrondi(x + 1, 3, l - 2, RAIL_H - 2, 4, C_RELEVE);
                d_rect(x + 5, 3, l - 10, 1, C_CREUX);
            }
            if (f)
                d_cadre(x + 1, 3, l - 2, RAIL_H - 2, 4, C_BLANC);
            tx_c(x, 17, l, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, s < NB_SECTIONS ? NOMS_SECTIONS[s] : "Rendus");
            d_clip_tout();
        }
        x += l;
    }
    support_fin();
}

// Un choix en segments (Pas | Piste, les fûts) : le segment choisi en relief,
// un contour blanc au curseur (ou de la couleur d'attente).
static void fond_segment(int x, int y, int l, int h, bool choisi, couleur_t cadre)
{
    if (choisi)
    {
        d_arrondi(x + 1, y + 1, l - 2, h - 2, 4, C_RELEVE);
        d_rect(x + 5, y + 1, l - 10, 1, C_CREUX);
    }
    if (cadre)
        d_cadre(x + 1, y + 1, l - 2, h - 2, 4, cadre);
}

// La batterie, une boîte à rythmes. Page Pas : un fût à la fois, en pas
// aussi grands que ceux des pistes ; les fûts en segments sous les pas (le
// toucher le choisit, sans le faire entendre ; retouché, il se coupe ou se
// rétablit) ; l'écran du haut montre les trois. La hauteur de la barre d'un
// pas dit sa vélocité ; en contour, sa chance est sous 100 %.

// Une barre de vélocité de 10 de large, dans une hauteur h (l'écran du
// haut). Un pas à plusieurs frappes : autant de barres, plus étroites (deux
// de 4, trois de 2).
static void barre_pas(int x, int y, int h, int vel, int prob, int frappes, couleur_t c)
{
    int hp = (h * vel * 2 + 127) / 254;
    if (hp < 3)
        hp = 3;
    if (frappes > 1)
    {
        int l = frappes == 2 ? 4 : 2, ecart = frappes == 2 ? 6 : 4;
        for (int q = 0; q < frappes; q++)
        {
            if (prob < 100 && l > 2)
                d_cadre(x + q * ecart, y + h - hp, l, hp, 1, c);
            else
                d_rect(x + q * ecart, y + h - hp, l, hp, prob < 100 ? melange(C_FACADE, c, 8) : c);
        }
        return;
    }
    if (prob < 100)
    {
        d_cadre(x, y + h - hp, 10, hp, 2, c);
        return;
    }
    d_arrondi(x, y + h - hp, 10, hp, 2, c);
    d_rect(x + 2, y + h - hp, 6, 1, melange(c, C_BLANC, 6));
}

static bool fut_coupe(int f)
{
    return (P->batterie.muets >> f) & 1;
}

// « Caisse Claire » : le fût et son son.
static void nom_son_fut(int f, char *b, int n)
{
    // (son sample, s'il en joue un : ui_futs.h)
    const char *sample = futs_nom_sample(f);
    snprintf(b, (size_t)n, "%s %s", NOMS_FUTS[f],
             sample ? sample : NOMS_MODELES[f][borner(P->batterie.modele[f], 0, nb_modeles_fut(f) - 1)]);
}

// Ce nom dans une signature (le modèle y est déjà : le sample en plus).
static uint32_t sig_son_fut(uint32_t s, int f)
{
    const char *sample = futs_nom_sample(f);
    return sig_texte(s, sample ? sample : "");
}

// Les fûts en segments (W_FUT), sous les pas : une pastille qui s'allume
// quand il sonne, le nom barré de rouge quand il est coupé, un cadre de la
// couleur d'attente quand une coupure attend la mesure suivante. Le toucher
// le choisit (sur la page Son, il le fait aussi entendre ; sur la page Pas,
// il se tait, comme ses pas : Y l'écoute) ; retoucher le fût choisi le coupe
// ou le rétablit ; L tenu + toucher : à la mesure suivante.
static void segments_futs(int x, int y, int l)
{
    const int h = 22;
    couleur_t c = COUL[PISTE_BATTERIE];
    support_debut(x, y, l, h, 5, C_PANNEAU, 0);
    for (int f = 0; f < NB_FUTS; f++)
    {
        int xa = x + f * l / NB_FUTS, sl = x + (f + 1) * l / NB_FUTS - xa;
        ajouter(W_FUT, f, xa, y, sl, h);
        bool choisi = U.fut == f, foc = focus(W_FUT, f), coupe = fut_coupe(f);
        bool sonne = !coupe && synthe_frappe_en_cours(f), attente = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
        if (!zone(cle(W_FUT, f), sig(sig(sig(sig(sig(sig(sig(f, choisi), foc), coupe), sonne), attente), xa), sl)))
            continue;
        sous(xa, y, sl, h);
        fond_segment(xa, y, sl, h, choisi, attente ? C_ATTENTE : (foc ? C_BLANC : 0));
        // La pastille et le nom, centrés ensemble
        int ln = d_largeur(&POLICE_PETITE, NOMS_FUTS[f]), gx = xa + (sl - 9 - ln) / 2;
        d_arrondi(gx, y + 9, 5, 5, 2, coupe ? C_CREUX : (sonne ? C_BLANC : (choisi ? c : melange(C_PANNEAU, c, 8))));
        int w = tx(gx + 9, base_centree(y, h, &POLICE_PETITE), &POLICE_PETITE, choisi && !coupe ? C_TEXTE : C_LEGENDE,
                   NOMS_FUTS[f]);
        if (coupe)
            d_rect(gx + 9, y + 11, w, 1, C_ROUGE);      // barré
        d_clip_tout();
    }
    support_fin();
}

// Le pas de la place j de la page vue, pour le fût choisi : la hauteur de
// sa barre dit sa vélocité ; en contour, une chance sous 100 % ; en deux ou
// trois barres, ses frappes.
static void pas_fut(int j)
{
    const int l = 29, h = PAS_H;
    int x = X8[j % 8], y = GRILLE_Y + (j / 8) * (PAS_H + 2), i = debut_vue() + j;
    ajouter(W_PAS, j, x, y, l, h);
    const batterie_t *b = &P->batterie;
    const pas_t *s = &b->pas[U.fut][i];
    bool f = focus(W_PAS, j), dans = i < b->longueur, joue = seq_pas(PISTE_BATTERIE) == i;
    bool gris = fut_coupe(U.fut) || b->muet, on = s->on && dans;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(sig(sig(i, U.fut), on), s->vel), s->prob), f), dans), joue), gris), j);
    sg = sig(sg, s->duree);
    if (!zone(cle(W_PAS, j), sg))
        return;
    couleur_t c = COUL[PISTE_BATTERIE];
    sous(x, y, l, h);
    couleur_t fond = !dans ? C_PANNEAU : (on ? melange(C_CASE, gris ? C_CREUX : c, 3) : C_CASE);
    d_arrondi(x, y, l, h, 3, fond);
    if (dans)
        d_rect(x + 3, y, 23, 1, on ? melange(fond, C_BLANC, 3) : C_RELEVE);
    if (joue)
        d_arrondi(x + 4, y + 1, 21, 2, 1, C_BLANC);
    txf(x + 4, y + 10, &POLICE_PETITE, !dans ? C_ETEINT : (on ? C_SECOND : C_LEGENDE), "%d", i + 1);
    if (on)
    {
        couleur_t cb = gris ? C_CREUX : c;
        int hb = (14 * s->vel * 2 + 127) / 254;
        if (hb < 3)
            hb = 3;
        int yb = y + h - 4 - hb, nf = borner(s->duree, 1, FRAPPES_MAX);
        // Les 21 de large en une barre, deux de 10 ou trois de 6 (la dernière de 7)
        for (int q = 0; q < nf; q++)
        {
            int xa = x + 4 + q * 22 / nf, la = x + 4 + (q + 1) * 22 / nf - 1 - xa;
            if (s->prob < 100)
            {
                d_cadre(xa, yb, la, hb, 2, cb);
            }
            else
            {
                d_arrondi(xa, yb, la, hb, 2, cb);
                d_rect(xa + 2, yb, la - 4, 1, melange(cb, C_BLANC, 6));
            }
        }
    }
    if (f)
        d_cadre(x, y, l, h, 3, C_BLANC);
    d_clip_tout();
}

// Les pages de la piste choisie, à droite de la ligne y : 1 à n, puis « + »
// tant qu'il y en a moins de quatre. La page vue est pleine, de la couleur de
// la piste ; celle qui joue a un point blanc qui avance avec la tête de
// lecture. Toucher une page, c'est y aller (elle ne suit plus la lecture) ;
// toucher celle qui joue, la suivre ; « + » allonge la piste (allonger()).
static void bande_pages(int y)
{
    const int l = 24, h = 22;
    int n = pages_choisies(), vue = page_vue(), c = seq_pas(U.piste);
    int cases = n < PAGES_MAX ? n + 1 : n, x0 = 252 - cases * l - (cases - 1) * 3;
    couleur_t coul = couleur_piste();
    for (int p = 0; p < cases; p++)
    {
        int px = x0 + p * (l + 3);
        ajouter(W_PAGE, p, px, y, l, h);
        bool f = focus(W_PAGE, p), plus = p == n, vu = p == vue;
        int tete = c >= 0 && c / NB_PAS == p ? c % NB_PAS : -1;
        if (!zone(cle(W_PAGE, p), sig(sig(sig(sig(sig(sig(p, f), plus), vu), tete), coul), px)))
            continue;
        sous(px, y, l, h);
        if (plus)
        {
            d_cadre(px, y, l, h, 4, C_RELEVE);
            d_icone(px + (l - 14) / 2, y + (h - 14) / 2, ICONE_PLUS, C_LEGENDE);
        }
        else
        {
            d_arrondi(px, y, l, h, 4, vu ? melange(C_CASE, coul, 8) : C_CASE);
            char t[4];
            snprintf(t, sizeof(t), "%d", p + 1);
            tx_c(px, y + 15, l, &POLICE_FORTE, vu ? C_FACADE : C_SECOND, t);
            if (tete >= 0)
                d_rect(px + 3 + (tete * (l - 8) + 7) / (NB_PAS - 1), y + h - 4, 2, 2, C_BLANC);
        }
        if (f)
            d_cadre(px, y, l, h, 4, C_BLANC);
        d_clip_tout();
    }
}

// Le pas i de la rangée f : pour la batterie, celle d'un fût ; pour une
// piste du synthé, sa seule rangée.
static pas_t *pas_rangee(int f, int i)
{
    return batterie_choisie() ? &P->batterie.pas[f][i] : &piste()->pas[i];
}

// Allonge la piste choisie (ou la batterie) jusqu'au bout de la page p, et
// y va. Les pas ajoutés reprennent le motif (le pas i, celui de i modulo
// l'ancienne longueur) s'ils sont tous éteints : la piste sonne comme
// avant ; sinon (une longueur raccourcie puis rallongée) ils restent tels
// quels.
static void allonger(int p)
{
    int l0 = longueur_choisie(), l1 = (p + 1) * NB_PAS;
    if (l1 <= l0 || l1 > PAS_MAX)
        return;
    int rangees = batterie_choisie() ? NB_FUTS : 1;
    bool vides = true;
    for (int f = 0; f < rangees; f++)
        for (int i = l0; i < l1; i++)
            vides = vides && !pas_rangee(f, i)->on;
    if (vides)
        for (int f = 0; f < rangees; f++)
            for (int i = l0; i < l1; i++)
                *pas_rangee(f, i) = *pas_rangee(f, i % l0);
    champ_ecrire(F_LONGUEUR, l1);
    aller_page(p);
    message(MSG_OK, vides ? "%d pas : le motif se répète" : "%d pas", l1);
}

// Une page touchée : y aller ; si c'est celle qui joue, la suivre (la page
// vue tournera avec la lecture). Le message dit quand cela change.
static void toucher_page(int p)
{
    int joue = seq_pas(U.piste);
    if (joue >= 0 && joue / NB_PAS == p)
    {
        voir_page(p);
        if (!U.suivre)
            message(MSG_OK, "La page suit la lecture");
        U.suivre = true;
        return;
    }
    if (U.suivre && joue >= 0)
        message(MSG_OK, "La page reste, la lecture continue");
    aller_page(p);
}

// Les pas du fût choisi, les fûts et les pages, puis un panneau : la
// vélocité, la chance et les frappes du pas (une, deux ou trois dans le pas),
// la longueur de la batterie ; la corbeille à côté (elle efface les pas du
// fût, toutes pages).
static void page_pas_batterie(void)
{
    for (int j = 0; j < NB_PAS; j++)
        pas_fut(j);
    segments_futs(4, LIGNE_Y, 138);
    bande_pages(LIGNE_Y);
    static const int PAS[4] = { F_PAS_VEL, F_PAS_PROB, F_PAS_DUREE, F_LONGUEUR };
    panneau_reglages(4, PANNEAU_Y, 214, PANNEAU_H, PAS, 4, R_TITRE, NULL);
    bouton_p(B_EFFACER, 222, PANNEAU_Y, 30, PANNEAU_H, ICONE_CORBEILLE, NULL, STYLE_DANGER, &POLICE_TEXTE, 4);
}

// Un son du fût choisi : recalculé s'il change (quelques ms), puis entendu.
static void choisir_son(int m)
{
    batterie_t *b = &P->batterie;
    futs_modele(U.fut);         // son sample s'en va (ui_futs.h)
    if (b->modele[U.fut] != m)
    {
        b->modele[U.fut] = (uint8_t)m;
        synthe_batterie(U.fut, m, b->son[U.fut]);
    }
    seq_frapper(U.fut, 100);
}

// Page Pas : deux rangées de huit pas (une page de 16), les quatre pas d'un
// temps groupés ; un pas allumé dessine sa durée sur les suivants, jusque
// dans la page d'après.

// Les pas couverts par la durée d'un pas allumé plus tôt : 1, et 2 pour le
// dernier ; 0 sinon. La couverture s'arrête au pas allumé suivant.
static void couvertures(uint8_t cv[PAS_MAX])
{
    memset(cv, 0, PAS_MAX);
    if (batterie_choisie())
        return;
    int lg = longueur_choisie();
    for (int i = 0; i < lg; i++)
    {
        const pas_t *s = pas_de(i);
        if (!s->on)
            continue;
        int fin = i + s->duree, dernier = -1;
        if (fin > lg)
            fin = lg;
        for (int j = i + 1; j < fin && !pas_de(j)->on; j++)
        {
            cv[j] = 1;
            dernier = j;
        }
        if (dernier >= 0)
            cv[dernier] = 2;
    }
}

// Le pas de la place j de la page vue (cv : sa couverture) : son numéro en
// haut, la note (ou le choix de la basse) en bas, le « ? » d'une chance sous
// 100 % en haut à droite.
static void dessiner_pas(int j, int cv)
{
    const int l = 29, h = PAS_H;
    int x = X8[j % 8], y = GRILLE_Y + (j / 8) * (PAS_H + 2), i = debut_vue() + j;
    int g = j % 8 ? X8[j % 8] - X8[j % 8 - 1] - l : 0;      // l'écart à gauche, où passe la durée
    ajouter(W_PAS, j, x, y, l, h);
    const pas_t *s = pas_de(i);
    bool f = focus(W_PAS, j);
    bool dans = i < longueur_choisie();
    bool joue = seq_pas(U.piste) == i;
    int octave = batterie_choisie() ? 0 : piste()->octave;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(i, s->on), s->vel), s->prob), f), joue), dans), cv);
    sg = sig(sig(sig(sig(sg, U.piste), U.fut), s->val), octave);
    sg = sig(sg, sequence_sig_pas(i));
    if (!zone(cle(W_PAS, j), sg))
        return;
    // La basse : son choix ; la mélodie : sa note.
    char t[12] = "";
    if (s->on && dans)
    {
        if (U.piste == PISTE_BASSE)
            strcpy(t, NOMS_CHOIX_BASSE[borner(s->val, 0, NB_CHOIX_BASSE - 1)]);
        else if (U.piste == PISTE_MELODIE)
            texte_note(s->val + octave * 12, t);
    }

    couleur_t c = couleur_piste();
    sous(x - g, y, l + g, h);
    couleur_t fond, num, hl;
    if (!dans)
    {
        fond = C_PANNEAU;
        num = C_ETEINT;
        hl = 0;
    }
    else if (s->on)
    {
        fond = melange(C_CASE, c, teinte_velocite(s->vel));
        num = melange(fond, C_FACADE, 9);
        hl = melange(fond, C_BLANC, 6);
    }
    else if (cv)
    {
        fond = melange(C_CASE, c, 2);
        num = C_LEGENDE;
        hl = melange(C_CASE, c, 3);
    }
    else
    {
        fond = C_CASE;
        num = C_LEGENDE;
        hl = C_RELEVE;
    }
    d_arrondi(x, y, l, h, 3, fond);
    if (hl)
        d_rect(x + 3, y, 23, 1, hl);
    if (joue)
        d_arrondi(x + 4, y + 1, 21, 2, 1, C_BLANC);
    txf(x + 4, y + 10, &POLICE_PETITE, num, "%d", i + 1);
    if (t[0])
        tx_c(x, y + h - 6, l, d_largeur(&POLICE_FORTE, t) <= l - 2 ? &POLICE_FORTE : &POLICE_PETITE, C_FACADE, t);
    if (s->on && dans && s->prob < 100)
        tx_d(x + 25, y + 10, &POLICE_PETITE, C_FACADE, "?");
    if (f)
        d_cadre(x, y, l, h, 3, C_BLANC);
    // La durée d'un pas allumé plus tôt, depuis le bord du pas d'avant
    if (cv)
    {
        int debut = j % 8 ? x - g : x, fin = cv == 2 ? x + l - 5 : x + l;
        couleur_t cq = melange(C_CASE, c, 10);
        if (cv == 2)
            d_arrondi(debut, y + h - 7, fin - debut, 3, 1, cq);
        else
            d_rect(debut, y + h - 7, fin - debut, 3, cq);
    }
    sequence_pas(i, x, y, l, h);        // ce que le fragment de la séquence y ajoute (ui_sequence.h)
    d_clip_tout();
}

// Pas | Piste : le panneau de réglages montre celui du pas choisi (son
// numéro dans le segment), ou celui de la piste.
static void segments_pas(void)
{
    const int x = 4, y = LIGNE_Y, l = 52, h = 22;
    support_debut(x, y, 2 * l, h, 5, C_PANNEAU, 0);
    for (int k = 0; k < 2; k++)
    {
        int sx = x + k * l, id = B_ONGLET_PAS + k;
        ajouter(W_BOUTON, id, sx, y, l, h);
        bool choisi = U.onglet_pas == k, f = focus(W_BOUTON, id);
        if (!zone(cle(W_BOUTON, id), sig(sig(sig(id, choisi), f), k ? 0 : U.pas)))
            continue;
        sous(sx, y, l, h);
        fond_segment(sx, y, l, h, choisi, f ? C_BLANC : 0);
        char t[16] = "PISTE";
        if (!k)
            snprintf(t, sizeof(t), "PAS %d", U.pas + 1);
        tx_c(sx, y + 15, l, &POLICE_CAPITALE, choisi ? C_TEXTE : C_LEGENDE, t);
        d_clip_tout();
    }
    support_fin();
}

static void page_pas(void)
{
    pastilles();
    if (batterie_choisie())
    {
        page_pas_batterie();
        return;
    }
    uint8_t cv[PAS_MAX];
    couvertures(cv);
    for (int j = 0; j < NB_PAS; j++)
        dessiner_pas(j, cv[debut_vue() + j]);
    segments_pas();
    if (U.onglet_pas == 0)
    {
        // Le pas choisi, et les pages ; une cinquième case quand le fragment
        // de la séquence la donne (la place du pas : ui_sequence.h)
        bande_pages(LIGNE_Y);
        int pas[5] = { F_PAS_VAL, F_PAS_VEL, F_PAS_DUREE, F_PAS_PROB };
        panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, pas, 4 + sequence_champs(pas + 4), R_TITRE, NULL);
        return;
    }
    // La piste, et la corbeille (elle efface les pas de la piste, toutes pages)
    bouton_p(B_EFFACER, 172, LIGNE_Y, 80, 22, ICONE_CORBEILLE_12, "Effacer", STYLE_DANGER, &POLICE_PETITE, 4);
    int ids[4] = { F_LONGUEUR, F_OCTAVE, F_CANAL, F_SORTIE };
    switch (U.piste)
    {
        case PISTE_ACCORDS:
            ids[2] = F_MODE;
            ids[3] = F_CANAL;
            break;
        case PISTE_ARPEGE:
            ids[2] = F_MODE;
            ids[3] = F_ETENDUE;
            break;
        default:
            break;
    }
    panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, ids, 4, 0, NULL);
}

// Page Accords

static const char *qualite_courte(int q)
{
    const char *n = QUALITES[borner(q, 0, NB_QUALITES - 1)].nom;
    if (!strcmp(n, "7sus4"))
        return "7sus";
    if (!strcmp(n, "mMaj7"))
        return "mM7";
    if (!strcmp(n, "13sus"))
        return "13su";
    if (!strcmp(n, "maj7#11"))
        return "ma#11";
    if (!strcmp(n, "mMaj9"))
        return "mM9";
    return n;
}

// Un accord de la progression : sa fondamentale, puis le reste de son nom.
// Le toucher le choisit et le fait entendre ; glisser dessus (vers le haut ou
// le bas) change son octave.
static void dessiner_accord(int i)
{
    const int l = 29, h = 23;
    int x = X8[i % 8], y = 28 + (i / 8) * 25;
    ajouter(W_ACCORD, i, x, y, l, h);
    bool f = focus(W_ACCORD, i);
    const accord_t *a = &P->accords[i];
    bool dans = i < P->nb_accords;
    bool joue = seq_joue() && seq_accord() == i;
    uint32_t sg = sig(sig(sig(sig(sig(sig(i, dans), f), joue), a->fond), a->qualite), a->duree);
    sg = sig(sig(sig(sig(sig(sg, i == P->nb_accords), U.accord == i), a->renv), a->voicing), (uint32_t)a->octave);
    if (!zone(cle(W_ACCORD, i), sg))
        return;
    char nom[24];
    accord_nom(a, nom);       // la basse change avec le renversement et le voicing
    sous(x, y, l, h);
    if (!dans)
    {
        if (i == P->nb_accords)
        {
            // La case où ajouter un accord
            d_pointilles(x, y, l, h, C_CREUX);
            d_icone(x + (l - 14) / 2, y + (h - 14) / 2, ICONE_PLUS, C_LEGENDE);
        }
        else
        {
            d_arrondi(x, y, l, h, 3, C_PANNEAU);
        }
        if (f)
            d_cadre(x, y, l, h, 3, C_BLANC);
        d_clip_tout();
        return;
    }
    couleur_t ca = COUL[PISTE_ACCORDS];
    couleur_t fond = joue ? ca : melange(C_CASE, ca, U.accord == i ? 6 : 3);
    couleur_t encre = joue ? C_FACADE : ca, encre2 = joue ? melange(ca, C_FACADE, 9) : C_SECOND;
    d_arrondi(x, y, l, h, 3, fond);
    d_rect(x + 3, y, 23, 1, melange(fond, C_BLANC, 3));
    // La fondamentale, puis le reste du nom (qualité, basse) ; abrégé s'il
    // ne tient pas.
    const char *racine = NOMS_NOTES[a->fond % 12];
    const char *reste = strncmp(nom, racine, strlen(racine)) ? qualite_courte(a->qualite) : nom + strlen(racine);
    if (d_largeur(&POLICE_PETITE, reste) > l - 5)
        reste = qualite_courte(a->qualite);
    tx_l(x + 4, y + 11, l - 5, &POLICE_FORTE, encre, racine);
    tx_l(x + 4, y + 20, l - 5, &POLICE_PETITE, encre2, reste);
    if (f)
        d_cadre(x, y, l, h, 3, C_BLANC);
    d_clip_tout();
}

// La tonalité en haut, un bouton : touchée, le panneau du bas la montre en
// grand avec sa gamme, à la place de l'accord choisi (encore : l'accord).
// Puis apprendre, insérer, supprimer ; la progression ; les degrés pour
// l'écrire ; l'accord choisi en un panneau (son octave : glisser sur lui).
// Le texte de la tonalité (« A mineur ») et sa police, pour un bouton de 92 :
// refaits seulement quand elle change.
static const char *texte_tonalite(const police_t **pol)
{
    static char ton[24];
    static const police_t *pt;
    static int vu = -1;
    int k = P->tonique * NB_MODES + P->mode;
    if (k != vu)
    {
        char mode[16];
        mode_minuscule(mode);
        snprintf(ton, sizeof(ton), "%s %s", NOMS_NOTES[borner(P->tonique, 0, 11)], mode);
        pt = &POLICE_FORTE;
        if (d_largeur(pt, ton) + 15 > 84)
            pt = &POLICE_TEXTE;
        if (d_largeur(pt, ton) + 15 > 84)
            pt = &POLICE_PETITE;
        vu = k;
    }
    *pol = pt;
    return ton;
}

static void page_accords(void)
{
    couleur_t ca = COUL[PISTE_ACCORDS];
    const police_t *pt;
    const char *ton = texte_tonalite(&pt);
    bool ouvert = U.ton_ouvert;
    bouton_p(B_TONALITE, 4, 2, 92, 22, ouvert ? ICONE_HAUT_10 : ICONE_BAS_10, ton, ouvert ? STYLE_ALLUME : STYLE_NORMAL,
             pt, 4);

    // Le nombre d'accords, et leurs temps s'il y a la place
    int temps = 0;
    for (int i = 0; i < P->nb_accords; i++)
        temps += P->accords[i].duree;
    const char *s = P->nb_accords > 1 ? "s" : "";
    if (zone(cle(W_DECOR, 20), sig(sig(1, P->nb_accords), temps)))
    {
        char info[40];
        snprintf(info, sizeof(info), "%d accord%s · %d temps", P->nb_accords, s, temps);
        if (d_largeur(&POLICE_PETITE, info) > 49)
            snprintf(info, sizeof(info), "%d accord%s", P->nb_accords, s);
        if (d_largeur(&POLICE_PETITE, info) > 49)
            snprintf(info, sizeof(info), "%d acc.", P->nb_accords);
        sous(98, 2, 50, 22);
        tx(99, 16, &POLICE_PETITE, C_LEGENDE, info);
        d_clip_tout();
    }
    bouton(B_LIER, 150, 2, 24, 22, -1, "Lier", STYLE_DISCRET);
    bouton(B_APPRENDRE, 176, 2, 24, 22, ICONE_ROND, NULL, U.apprendre ? STYLE_ALLUME : STYLE_DISCRET);
    bouton(B_INSERER, 202, 2, 24, 22, ICONE_PLUS, NULL, STYLE_DISCRET);
    bouton(B_SUPPRIMER, 228, 2, 24, 22, ICONE_CORBEILLE, NULL, STYLE_DISCRET);

    for (int i = 0; i < NB_ACCORDS; i++)
        dessiner_accord(i);

    // Les degrés de la tonalité
    const accord_t *a = accord_choisi();
    for (int d = 0; d < 7; d++)
    {
        const int x = X8[d], y = 81, l = 29, h = 25;
        ajouter(W_DEGRE, d, x, y, l, h);
        accord_t x_a = *a;
        accord_degre(P->tonique, P->mode, d, P->septiemes, &x_a);
        bool egal = x_a.fond == a->fond;
        bool f = focus(W_DEGRE, d);
        if (!zone(cle(W_DEGRE, d), sig(sig(sig(sig(sig(egal, f), x_a.fond), x_a.qualite), P->septiemes), P->mode)))
            continue;
        char t[12];
        texte_degre(P->mode, d, P->septiemes, t);
        sous(x, y, l, h);
        couleur_t fond = egal ? melange(C_CASE, ca, 5) : C_CASE;
        d_arrondi(x, y, l, h, 3, fond);
        d_rect(x + 3, y, 23, 1, egal ? melange(fond, C_BLANC, 3) : C_RELEVE);
        const police_t *pd = d_largeur(&POLICE_FORTE, t) <= 27 ? &POLICE_FORTE : &POLICE_PETITE;
        tx_c(x, y + 12, l, pd, egal ? ca : C_TEXTE, t);
        char n[16];
        snprintf(n, sizeof(n), "%s%s", NOMS_NOTES[x_a.fond], qualite_courte(x_a.qualite));
        tx_c(x, y + 21, l, &POLICE_PETITE, C_LEGENDE, n);
        if (f)
            d_cadre(x, y, l, h, 3, C_BLANC);
        d_clip_tout();
    }
    bouton_p(B_SEPT, X8[7], 81, 29, 25, -1, "7e", P->septiemes ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_FORTE, 4);

    // Un seul panneau : l'accord choisi, ou la tonalité et la gamme
    if (ouvert)
    {
        static const int TON[2] = { F_TONIQUE, F_GAMME };
        rack_x(4, 113, 248, PANNEAU_H, melange(C_PANNEAU, ca, 1), R_HAUT | R_TITRE, ca, TON, 2, NULL, 4);
    }
    else
    {
        static const int ACCORD[5] = { F_FOND, F_QUALITE, F_RENV, F_VOICING, F_ACC_DUREE };
        static const uint8_t LARGEURS[5] = { 46, 46, 50, 50, 56 };
        panneau_reglages(4, 113, 248, PANNEAU_H, ACCORD, 5, 0, LARGEURS);
    }
}

// Page Son

static const int BLANCHES[7] = { 0, 2, 4, 5, 7, 9, 11 };

// Le piano de l'onglet ♪ : deux octaves, en grand
#define PIANO_X 9
#define PIANO_Y 107
#define PIANO_H 51
#define PIANO_NOIRE_H 31
#define PIANO_TOUCHE 17

static int base_clavier(void)
{
    return 12 * (U.octave_clavier + 2);
}

// La note sous un point du piano de la page Son.
static int note_piano(int px, int py)
{
    int base = base_clavier();
    if (py < PIANO_Y + PIANO_NOIRE_H)
    {
        for (int k = 0; k < 13; k++)
        {
            if (k % 7 == 2 || k % 7 == 6)
                continue;
            int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 5;
            if (px >= bx && px < bx + 10)
                return base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        }
    }
    int k = borner((px - PIANO_X) / PIANO_TOUCHE, 0, 13);
    return base + 12 * (k / 7) + BLANCHES[k % 7];
}

// Le piano : touches ivoire en relief, noires avec un reflet ; celles qui
// sonnent de la couleur de la piste.
static void piano(void)
{
    ajouter(W_PIANO, 0, PIANO_X, PIANO_Y, 14 * PIANO_TOUCHE, PIANO_H);
    int base = base_clavier();
    uint32_t sg = sig(base, U.piste);
    for (int n = base; n < base + 24; n++)
        sg = sig(sg, U.notes[n] == U.piste + 1);
    if (!zone(cle(W_PIANO, 0), sg))
        return;
    couleur_t c = couleur_piste(), co = melange(c, C_FACADE, 4);
    sous(0, PIANO_Y, LARGEUR, PIANO_H);
    for (int k = 0; k < 14; k++)
    {
        int n = base + 12 * (k / 7) + BLANCHES[k % 7];
        bool actif = U.notes[n] == U.piste + 1;
        touche_relief(PIANO_X + k * PIANO_TOUCHE, PIANO_Y, PIANO_TOUCHE - 1, PIANO_H, 3, actif ? c : C_IVOIRE,
                      actif ? co : C_IVOIRE_OMBRE, 5);
    }
    for (int k = 0; k < 13; k++)
    {
        if (k % 7 == 2 || k % 7 == 6)
            continue;
        int n = base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        bool actif = U.notes[n] == U.piste + 1;
        int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 5;
        d_arrondi(bx, PIANO_Y, 10, PIANO_NOIRE_H, 2, actif ? c : C_PANNEAU);
        d_rect(bx + 1, PIANO_Y + PIANO_NOIRE_H - 4, 8, 3, actif ? co : C_GRIS7);
    }
    d_clip_tout();
}

// Les sons qu'une piste peut prendre, chacun à sa place : les préréglages (de
// 0 à NB_PREREGLAGES − 1), puis ceux de la carte (la famille Carte : les .son
// faits dans TakoTakt Lab), lus au démarrage et, sur l'iPhone, relus chaque
// fois que la vue des sons s'ouvre (stockage_vivant). Les réglages d'un patch de la carte sont gardés avec la
// liste : le choisir, ou reconnaître celui d'une piste, ne lit rien.
#define SONS_PAGE 8         // la vue des sons : huit par page
static fiche_lab_t sons_carte[SONS_LAB_MAX];
static int nb_sons_carte;
static bool sons_refuses[SONS_LAB_MAX];     // un sample qui ne se lit pas : ‹ › le passent

// Un miroir montre la liste du chef, pas celle de sa propre carte : ce que
// son écran en dit arrive par la vue (vue_lire).
static struct
{
    int nb;                             // les sons de sa carte
    bool pas_de_carte;
    uint8_t samples;                    // la page montrée : ceux qui sont des samples (bits)
    char page[SONS_PAGE][NOM_MAX];      // et ses noms
    int place[NB_PISTES];               // le son de chaque piste, tel quel (−1 : retouché)
    char piste[NB_PISTES][NOM_MAX];     // son nom, s'il vient de la carte
    sample_vu_t sample;                 // celui de la piste choisie
} DU_CHEF;

static bool est_miroir(void)
{
    return seq_role() == ENS_MIROIR;
}

static int nb_sons_lab(void)
{
    return est_miroir() ? DU_CHEF.nb : nb_sons_carte;
}

// Les pages de la vue des sons : les préréglages, puis la carte, qui en a
// toujours une (vide, elle dit où ranger les sons).
static int pages_usine(void)
{
    return (NB_PREREGLAGES + SONS_PAGE - 1) / SONS_PAGE;
}

static int nb_pages_sons(void)
{
    int n = (nb_sons_lab() + SONS_PAGE - 1) / SONS_PAGE;
    return pages_usine() + (n ? n : 1);
}

// Elle s'ouvre pour une piste du synthé ou pour le fût choisi (ui_futs.h),
// chacun la sienne : la batterie choisie garde sa page tant qu'on n'ouvre
// pas celle du fût, et la vue d'une piste revient avec elle.
static bool *vue_des_sons(void)
{
    return batterie_choisie() ? &U.sons_fut : &U.sons_ouverts;
}

static bool vue_ouverte(void)
{
    return *vue_des_sons() && (!batterie_choisie() || futs_vue());
}

// Les places d'avant la carte : pour un fût, ses sons au choix (batterie.h).
static int nb_usine(void)
{
    return batterie_choisie() ? batterie_rang(U.fut, nb_modeles_fut(U.fut)) : NB_PREREGLAGES;
}

// Sa première page : pour un fût, celle de ses sons à lui (ses modèles), qui
// prennent la place des derniers préréglages (il y en a plus : essais.c le
// vérifie) ; la carte garde les siennes.
static int premiere_page_sons(void)
{
    return batterie_choisie() ? pages_usine() - (nb_usine() + SONS_PAGE - 1) / SONS_PAGE : 0;
}

// La place du son i de la page, −1 s'il n'y en a pas ; et la page d'une place.
// (La batterie choisie, une place d'avant la carte est un modèle du fût.)
static int place_dans_page(int page, int i)
{
    const int u = pages_usine() * SONS_PAGE;
    int k = page * SONS_PAGE + i;
    if (k >= u)
        return k - u < nb_sons_lab() ? NB_PREREGLAGES + k - u : -1;
    k -= premiere_page_sons() * SONS_PAGE;
    return batterie_choisie() ? batterie_au_rang(U.fut, k) : k < nb_usine() ? k : -1;
}

static int page_de_place(int k)
{
    if (k >= NB_PREREGLAGES)
        return pages_usine() + (k - NB_PREREGLAGES) / SONS_PAGE;
    return premiere_page_sons() + (batterie_choisie() ? batterie_rang(U.fut, k) : k) / SONS_PAGE;
}

// Le nom d'une place d'avant la carte.
static const char *nom_d_usine(int k)
{
    return batterie_choisie() ? NOMS_MODELES[U.fut][borner(k, 0, nb_modeles_fut(U.fut) - 1)] : PREREGLAGES[k].nom;
}

// Les réglages du son à cette place ; NULL pour un sample (les siens sont dans
// son fichier : donner_sample).
static const patch_t *patch_de_place(int k)
{
    if (k < NB_PREREGLAGES)
        return &PREREGLAGES[k].patch;
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    return s->entete.forme == FSON_PATCH ? &s->patch : NULL;
}

// La place du sample de ce fichier, −1 s'il n'est pas dans la liste. (La carte
// ne distingue pas Aurora d'aurora.)
static int place_du_sample(const char *fichier)
{
    for (int i = 0; i < nb_sons_carte; i++)
        if (sons_carte[i].entete.forme == FSON_SAMPLE && !strcasecmp(sons_carte[i].fichier, fichier))
            return NB_PREREGLAGES + i;
    return -1;
}

// Une piste le joue déjà : le donner ne coûte aucune place.
static bool sample_charge(const char *fichier)
{
    for (int t = 0; t < NB_PISTES; t++)
        if (samples_etat(t) == SAMPLE_PRET && !strcasecmp(P->samples[t], fichier))
            return true;
    return false;
}

// Ce son peut devenir celui de la piste : ‹ ›, L tenu et la case Sample
// s'arrêtent à ceux-là. Pas à un sample trop lourd pour ce qui reste, ni à un
// fichier qui ne s'est pas lu ; touchés dans la vue, ceux-là disent pourquoi.
static bool se_choisit(int k)
{
    if (patch_de_place(k))
        return true;
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    return !sons_refuses[k - NB_PREREGLAGES]
           && (s->entete.poids <= samples_reste(piste_son()) || sample_charge(s->fichier));
}

// Ce que joue chaque piste, cherché une fois par changement de son : sa
// place (−1 : retouché) et, son volume, son pano et son écho à part (ils se
// règlent au mixage), le préréglage et le patch de la carte les plus proches.
// Une piste à sample se reconnaît à son fichier : ses réglages ne sont que ce
// qui le joue, il garde son nom quand on les change.
static struct
{
    bool su;
    patch_t patch;
    char fichier[FICHIER_MAX];
    int donne;                  // la dernière place donnée à la piste, + 1
    int exact, usine, lab;
} SU[NB_PISTES];

static bool pareil_au_mixage_pres(const uint8_t *p, const uint8_t *q)
{
    for (int k = 0; k < NB_PARAMS; k++)
        if (k != P_VOLUME && k != P_PAN && k != P_ECHO && p[k] != q[k])
            return false;
    return true;
}

static void chercher_son(int t)
{
    const patch_t *p = &P->pistes[t].patch;
    if (SU[t].su && !memcmp(&SU[t].patch, p, sizeof(patch_t)) && !strcmp(SU[t].fichier, P->samples[t]))
        return;
    SU[t].su = true;
    SU[t].patch = *p;
    memcpy(SU[t].fichier, P->samples[t], FICHIER_MAX);
    SU[t].exact = SU[t].usine = SU[t].lab = -1;
    if (a_sample(t))
    {
        SU[t].exact = place_du_sample(P->samples[t]);
        return;
    }
    for (int k = NB_PREREGLAGES + nb_sons_carte - 1; k >= 0; k--)
    {
        const patch_t *q = patch_de_place(k);
        if (!q || !pareil_au_mixage_pres(p->p, q->p))
            continue;
        if (k < NB_PREREGLAGES)
            SU[t].usine = k;
        else
            SU[t].lab = k;
        // Le même son deux fois (un préréglage enregistré tel quel dans le
        // Lab) : celui qu'on a donné, sinon le premier.
        if ((SU[t].exact < 0 || SU[t].exact != SU[t].donne - 1) && !memcmp(p, q, sizeof(patch_t)))
            SU[t].exact = k;
    }
}

// La place du son d'une piste, −1 s'il est retouché (ou un sample qui n'est pas
// sur la carte).
static int son_de(int t)
{
    if (est_miroir())
        return DU_CHEF.place[t];
    chercher_son(t);
    return SU[t].exact;
}

static int son_courant(void)
{
    return son_de(piste_son());
}

// Le nom du son d'une piste : le sien tel quel, ou celui dont seul le mixage
// diffère ; NULL s'il est retouché. D'un sample absent de la carte, son fichier.
static const char *nom_son_de(int t)
{
    int k = son_de(t);
    if (est_miroir() && (k >= NB_PREREGLAGES || (k < 0 && DU_CHEF.piste[t][0])))
        return DU_CHEF.piste[t];
    if (k < 0 && a_sample(t))
        return P->samples[t];
    if (k < 0)
    {
        chercher_son(t);
        k = SU[t].usine >= 0 || est_miroir() ? SU[t].usine : SU[t].lab;
    }
    if (k < 0)
        return NULL;
    return k < NB_PREREGLAGES ? PREREGLAGES[k].nom : sons_carte[k - NB_PREREGLAGES].entete.nom;
}

// Le sample de la piste choisie, relevé quand il change : son onde se lit dans
// ses échantillons, 64 par colonne (3 520 en tout, moins d'une milliseconde).
static struct
{
    bool su;
    char fichier[FICHIER_MAX];
    sample_t sample;
    sample_vu_t vu;
} SV;

static void relever_onde(const sample_t *s, sample_vu_t *v)
{
    // La zone du Do du milieu : celle qu'on joue le plus souvent.
    const sample_zone_t *z = &s->zones[sample_zone_de(s, 60)];
    const uint32_t trames = z->tete + z->boucle;
    int crete[ONDE_L], haut = 1;
    for (int i = 0; i < ONDE_L; i++)
    {
        uint32_t de = (uint32_t)((uint64_t)trames * (unsigned)i / ONDE_L);
        uint32_t a = (uint32_t)((uint64_t)trames * (unsigned)(i + 1) / ONDE_L);
        uint32_t saut = ((a - de) / 64) | 1;    // impair : jamais au pas d'une onde courte
        crete[i] = 0;
        for (uint32_t k = de; k < a; k += saut)
            for (int cote = 0; cote < s->canaux; cote++)
            {
                int x = abs(z->ech[k * s->canaux + (unsigned)cote]);
                crete[i] = x > crete[i] ? x : crete[i];
            }
        haut = crete[i] > haut ? crete[i] : haut;
    }
    for (int i = 0; i < ONDE_L; i++)
        v->onde[i] = (uint8_t)((crete[i] * ONDE_MAX + haut / 2) / haut);
    if (!z->boucle)
        return;
    v->debut = (uint8_t)((uint64_t)z->tete * ONDE_L / trames);
    uint64_t ms = (uint64_t)z->boucle * 1000 / s->frequence;
    v->boucle = ms > 65535 ? 65535 : ms < 1 ? 1 : (uint16_t)ms;
}

static const sample_vu_t *sample_vu(void)
{
    if (est_miroir())
        return &DU_CHEF.sample;
    int t = piste_son();
    const sample_t *s = samples_lire(t);
    int etat = samples_etat(t);
    if (SV.su && SV.vu.etat == etat && !strcmp(SV.fichier, P->samples[t])
        && (!s || !memcmp(&SV.sample, s, sizeof(sample_t))))
        return &SV.vu;
    SV.su = true;
    memcpy(SV.fichier, P->samples[t], FICHIER_MAX);
    memset(&SV.vu, 0, sizeof(SV.vu));
    sample_vu_t *v = &SV.vu;
    v->etat = (uint8_t)etat;
    v->debut = ONDE_L;
    for (int i = 0, k = place_du_sample(P->samples[t]); i < nb_sons_carte; i++)
        if (sons_carte[i].entete.forme == FSON_SAMPLE)
        {
            v->nb++;
            if (NB_PREREGLAGES + i == k)
            {
                v->rang = v->nb;
                v->ko = (uint16_t)(sons_carte[i].entete.poids / 1000 > 65535 ? 65535 : sons_carte[i].entete.poids / 1000);
            }
        }
    if (s)
    {
        memcpy(&SV.sample, s, sizeof(sample_t));
        v->ko = (uint16_t)(sample_octets(s) / 1000);
        v->zones = s->nb_zones;
        v->grave = s->zones[0].racine;
        v->aigu = s->zones[s->nb_zones - 1].racine;
        relever_onde(s, v);
    }
    return v;
}

// « 654 Ko », « 1 024 Ko »
static const char *texte_ko(uint32_t ko, char b[16])
{
    if (ko < 1000)
        snprintf(b, 16, "%u Ko", (unsigned)ko);
    else
        snprintf(b, 16, "%u %03u Ko", (unsigned)(ko / 1000), (unsigned)(ko % 1000));
    return b;
}

static void biblio_retenir(void);       // l'ordre de la liste (ui_sons.h)
static void biblio_ranger(void);

static void lister_sons(void (*entre)(void))
{
    biblio_retenir();
    memset(sons_refuses, 0, sizeof(sons_refuses));
    SV.su = false;
    nb_sons_carte = stockage_lister_sons(sons_carte, SONS_LAB_MAX, entre);
    for (int t = 0; t < NB_PISTES; t++)
        SU[t].su = false;
    biblio_ranger();
}

// Les familles des préréglages : synthe.c les range ainsi, chacune à partir
// du préréglage nommé ici. Une de plus après elles : la carte.
static const char *const FAMILLES[][2] =
{
    { "Pad chaud", "Nappe" }, { "Basse ronde", "Basse" }, { "Pluck", "Clavier" }, { "Stab quinte", "Stab" },
    { "Lead carré", "Solo" }, { "Chœur ah", "Voix" }, { "Verre", "Cloche" }, { "Kick", "Percu." },
    { "Oiseau", "Bruitage" }, { "Bourdon", "Texture" },
};
#define FAMILLE_CARTE ((int)(sizeof(FAMILLES) / sizeof(FAMILLES[0])))
#define NB_FAMILLES (FAMILLE_CARTE + 1)

// Le premier son de la famille f qui se choisit ; −1 s'il n'y en a pas.
static int debut_famille(int f)
{
    if (f == FAMILLE_CARTE)
    {
        for (int k = NB_PREREGLAGES; k < NB_PREREGLAGES + nb_sons_carte; k++)
            if (se_choisit(k))
                return k;
        return -1;
    }
    int k = prereglage_nomme(FAMILLES[f][0]);
    return strcmp(PREREGLAGES[k].nom, FAMILLES[f][0]) ? -1 : k;
}

// La famille du son à la place p : la dernière qui commence avant lui (−1 : aucune).
static int famille_de(int p)
{
    if (p >= NB_PREREGLAGES)
        return FAMILLE_CARTE;
    int f = -1;
    for (int i = 0; i < FAMILLE_CARTE; i++)
    {
        int k = debut_famille(i);
        if (k >= 0 && k <= p)
            f = i;
    }
    return f;
}

static const char *famille(int p)
{
    int i = famille_de(p);
    if (i == FAMILLE_CARTE)
        return "Carte";
    const char *f = i >= 0 ? FAMILLES[i][1] : "";
    // « Basse ronde · Basse » : la famille est déjà dans le nom.
    return strncmp(PREREGLAGES[p].nom, f, strlen(f)) ? f : "";
}

// L tenu + ‹ › : le premier son de la famille d'avant ou d'après (sens −1 ou
// 1). D'un son retouché, › mène à la première, ‹ à la dernière.
static int saut_de_famille(int p, int sens)
{
    int f = p >= 0 ? famille_de(p) : -1;
    if (f < 0)
        f = sens > 0 ? -1 : NB_FAMILLES;
    for (int n = 0; n < NB_FAMILLES; n++)
    {
        f = (f + sens + NB_FAMILLES) % NB_FAMILLES;
        if (debut_famille(f) >= 0)
            return debut_famille(f);
    }
    return p >= 0 ? p : 0;
}

// ‹ › : le son d'avant ou d'après qui se choisit.
static int son_voisin(int p, int sens)
{
    const int n = NB_PREREGLAGES + nb_sons_carte;
    if (p < 0)
        p = sens > 0 ? -1 : 0;
    do
        p = (p + sens + n) % n;
    while (!se_choisit(p));
    return p;
}

// La case Sample : le sample d'avant ou d'après de la carte ; −1 s'il n'y en a
// pas d'autre qui se choisisse.
static int sample_voisin(int sens)
{
    int ici = son_courant(), i = ici >= NB_PREREGLAGES ? ici - NB_PREREGLAGES : (sens > 0 ? -1 : 0);
    for (int n = 0; n < nb_sons_carte; n++)
    {
        i = (i + sens + nb_sons_carte) % nb_sons_carte;
        int k = NB_PREREGLAGES + i;
        if (k != ici && !patch_de_place(k) && se_choisit(k))
            return k;
    }
    return -1;
}

// La batterie : un fût à la fois, comme sa page Pas ; l'écran du haut montre
// le fût choisi en détail. Les fûts en segments (le toucher : le choisir et
// l'entendre ; le retoucher : le couper ; L tenu : à la mesure), la ligne de
// son son, son timbre, puis son volume, son envoi vers l'écho et Couper (L
// tenu : à la mesure). Son canal et sa sortie sont dans Réglages › Pistes.
#define FUTS_Y    28        // les fûts : 28 à 50
#define SONS_Y    54        // la ligne de son son : 54 à 76
#define TIMBRE_Y  80        // Accord, Déclin, Timbre : 80 à 118
#define MIX_FUT_Y 120       // Volume, Écho, Couper : 120 à 158

// La vue des sons : quatre rangées de deux, de 54 à 156
#define VUE_SONS_Y 54

// La ligne du son d'un fût : celle d'une piste (ligne_du_son), sous les fûts.
// ‹ et › : son modèle d'avant ou d'après, recalculé puis entendu (L tenu : la
// famille d'à côté) ; le nom ouvre la vue des sons, à la page du sien ;
// Sample, à droite, la même vue à la carte (allumé quand le fût joue le sien).
static void ligne_du_fut(int f)
{
    const int y = SONS_Y, x0 = 37, l = 136;
    const bool sample = futs_au_sample(f);
    const int m = borner(P->batterie.modele[f], 0, nb_modeles_fut(f) - 1);
    bouton(B_PRE_PREC, 4, y, 30, 22, ICONE_GAUCHE, NULL, STYLE_NORMAL);
    ajouter(W_BOUTON, B_SONS, x0, y, l, 22);
    const bool fs = focus(W_BOUTON, B_SONS);
    const char *nom = sample ? futs_nom_sample(f) : NOMS_MODELES[f][m];
    if (zone(cle(W_BOUTON, B_SONS), sig_texte(sig(sig(sig(sig(f, fs), 3), sample), m), nom)))
    {
        sous(x0, y, l, 22);
        d_arrondi(x0, y, l, 22, 4, C_PANNEAU);
        if (fs)
            d_cadre(x0, y, l, 22, 4, C_BLANC);
        const int ic = ICONE_BAS_10, libre = l - 16 - ICONES[ic].l;
        d_icone(x0 + l - 8 - ICONES[ic].l, y + (22 - ICONES[ic].h) / 2, ic, C_LEGENDE);
        const char *fa = sample ? "Carte" : batterie_famille(f, m);
        int ln = d_largeur(&POLICE_TEXTE, nom), lf = 5 + d_largeur(&POLICE_PETITE, fa);
        if (ln + lf > libre)
            lf = 0;
        if (ln > libre)
            ln = libre;
        int x = x0 + 5 + (libre - ln - lf) / 2;
        x += tx_l(x, y + 15, libre, &POLICE_TEXTE, C_TEXTE, nom);
        if (lf)
            tx(x + 5, y + 15, &POLICE_PETITE, C_LEGENDE, fa);
        d_clip_tout();
    }
    bouton(B_PRE_SUIV, 176, y, 30, 22, ICONE_DROITE, NULL, STYLE_NORMAL);
    if (!futs_segment())
        return;
    const int xs = 209, ls = 43;
    ajouter(W_BOUTON, B_FUT_SAMPLE, xs, y, ls, 22);
    const bool foc = focus(W_BOUTON, B_FUT_SAMPLE);
    if (!zone(cle(W_BOUTON, B_FUT_SAMPLE), sig(sig(f, sample), foc)))
        return;
    sous(xs, y, ls, 22);
    fond_segment(xs, y, ls, 22, sample, foc ? C_BLANC : 0);
    tx_c(xs, base_centree(y, 22, &POLICE_PETITE), ls, &POLICE_PETITE, sample ? C_TEXTE : C_LEGENDE, "Sample");
    d_clip_tout();
}

static void page_son_batterie(void)
{
    segments_futs(4, FUTS_Y, 248);
    ligne_du_fut(U.fut);
    // (une quatrième case quand le fragment des fûts la donne : l'étouffement, ui_futs.h)
    int timbre[4] = { F_SON + SON_ACCORD, F_SON + SON_DECLIN, F_SON + SON_TIMBRE };
    panneau_reglages(4, TIMBRE_Y, 248, 38, timbre, 3 + futs_champs(timbre), 0, NULL);
    // Le volume et l'écho (les jauges en gris quand il est coupé), Couper à côté
    int f = U.fut;
    bool coupe = fut_coupe(f), attend = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
    const int mix[2] = { F_F_VOLUME + f, F_F_ECHO + f };
    rack_x(4, MIX_FUT_Y, 186, 38, 0, R_HAUT, coupe ? C_LEGENDE : couleur_champs(), mix, 2, NULL, 4);
    bool m = f == FUT_KICK || f == FUT_CHARLEY;
    bouton(B_COUPER_FUT + f, 194, MIX_FUT_Y, 58, 38, -1, coupe ? (m ? "Coupé" : "Coupée") : "Couper",
           attend ? STYLE_ATTENTE : (coupe ? STYLE_DANGER : STYLE_NORMAL));
}

// Ce que la vue demande à son fragment (ui_sons.h, E22).
static int biblio_place(int page, int i);
static int biblio_case_outils(int page);
static uint8_t biblio_marque(int k, int i);
static const char *biblio_groupe(uint8_t marque);
static int biblio_type(int k, int i);
static int biblio_type_piste(void);
static const char *biblio_nom_type(int type);
static void biblio_etoile(int x, int y, couleur_t c, bool pleine);
static void biblio_outils(int i, int x, int y, bool favori);
static bool biblio_panneau_ouvert(void);
static void biblio_panneau(void);
static void biblio_ligne(void);
static void biblio_titre(char t[64]);
static uint32_t biblio_sig_titre(void);
static int biblio_fleche(int bouton_usuel);
static void biblio_oublier_ecoute(void);

// La vue des sons : huit par page, en deux colonnes de quatre ; celui de la
// piste dans sa couleur, sa famille (pour la carte, son groupe : favoris,
// étiquette) au premier de chacune et en haut de la page. Le toucher le fait
// entendre, le second le donne (ui_sons.h). Ceux de la carte ont un point :
// plein, un sample ; creux, des réglages ; et à côté du nom d'un sample, son
// type, si le Lab l'a dit. Celui qu'on écoute (sinon celui de
// la piste), s'il est de la carte, a son étoile et son ⋯.
static void vue_sons(int p, couleur_t c)
{
    if (biblio_panneau_ouvert())
    {
        biblio_panneau();
        return;
    }
    int nb = 0;                 // les sons de la page
    const int outils = biblio_case_outils(U.page_sons);
    for (int i = 0; i < SONS_PAGE; i++)
    {
        int k = biblio_place(U.page_sons, i);
        const int x = i % 2 ? 130 : 4, y = VUE_SONS_Y + i / 2 * 26, l = i == outils ? 74 : 122, h = 24;
        bool la = k >= 0, lab = k >= NB_PREREGLAGES, choisi = la && k == p, f = la && focus(W_PREREGLAGE, i);
        const char *nom = !la ? "" : (!lab ? nom_d_usine(k)
                              : (est_miroir() ? DU_CHEF.page[i] : sons_carte[k - NB_PREREGLAGES].entete.nom));
        bool sample = lab && (est_miroir() ? DU_CHEF.samples >> i & 1 : !patch_de_place(k));
        nb += la;
        if (la)
            ajouter(W_PREREGLAGE, i, x, y, l, h);
        // La famille, ou le groupe de la carte, au premier de chacun ; rien à
        // côté de l'étoile et du ⋯.
        const uint8_t marque = lab && la ? biblio_marque(k, i) : 0;
        const bool favori = marque >> 7;
        const int type = lab && la ? biblio_type(k, i) : 0;
        const char *fa = "";
        if (la && !lab && batterie_choisie())
            fa = i == 0 || batterie_famille(U.fut, k) != batterie_famille(U.fut, k - 1) ? batterie_famille(U.fut, k) : "";
        else if (la && !lab && (i == 0 || famille_de(k) != famille_de(k - 1)))
            fa = famille(k);
        else if (la && lab
                 && (i == 0 || k == NB_PREREGLAGES
                     || strcmp(biblio_groupe(marque), biblio_groupe(biblio_marque(k - 1, i - 1)))))
            fa = biblio_groupe(marque);
        if (i == outils && lab)
        {
            fa = "";
            biblio_outils(i, x + l, y, favori);
        }
        if (!zone(cle(W_PREREGLAGE, i),
                  sig(sig_texte(sig(sig_texte(sig(sig(sig(sig(k, la), choisi), f), U.piste), nom), sample), fa),
                      sig(sig(marque, l), type))))
            continue;
        sous(x, y, l, h);
        if (la)
        {
            d_panneau(x, y, l, h, 4, choisi ? melange(C_CASE, c, 4) : C_PANNEAU, C_RELEVE);
            if (f)
                d_cadre(x, y, l, h, 4, C_BLANC);
            int b = base_centree(y, h, &POLICE_TEXTE), xn = 6;
            if (lab)
            {
                if (sample)
                    d_arrondi(x + 6, y + 9, 6, 6, 3, C_TEXTE);
                else
                    d_cadre(x + 6, y + 9, 6, 6, 3, C_SECOND);
                xn = 16;
            }
            // Le type (un groupe du même mot le dit déjà). À l'étroit, « Carte »
            // et « Favoris » lui laissent leur place (le point et l'étoile les
            // disent), puis le nom se coupe ; à côté de l'étoile et du ⋯, c'est
            // le type qui s'en va.
            const char *ty = biblio_nom_type(type);
            if (!strcmp(ty, fa))
                ty = "";
            int lt = ty[0] ? 4 + d_largeur(&POLICE_PETITE, ty) : 0;
            const int libre = l - 6 - xn - lt - (favori && i != outils ? 12 : 0) - d_largeur(&POLICE_TEXTE, nom);
            if (lt && fa[0] && 5 + d_largeur(&POLICE_PETITE, fa) > libre && (favori || !strcmp(fa, biblio_groupe(0))))
                fa = "";
            if (lt && i == outils && libre < 0)
                lt = 0;
            int lf = fa[0] ? tx_d(x + l - 6, b, &POLICE_PETITE, C_LEGENDE, fa) + 5 : 0;
            if (favori && i != outils)
            {
                biblio_etoile(x + l - 6 - lf - 9, y + 7, C_ACCENT, true);
                lf += 12;
            }
            const int ln = tx_l(x + xn, b, l - 6 - xn - lf - lt, &POLICE_TEXTE, C_TEXTE, nom);
            if (lt)
                tx(x + xn + ln + 4, b, &POLICE_PETITE, C_LEGENDE, ty);
        }
        d_clip_tout();
    }
    // La carte : ce que disent les points, s'il reste deux rangées ; sans
    // aucun son, où les ranger.
    if (U.page_sons < pages_usine() || nb > 4)
        return;
    bool sans = est_miroir() ? DU_CHEF.pas_de_carte : !stockage_pret();
    if (!zone(cle(W_DECOR, nb ? 34 : 35), sig(sans, U.piste)))
        return;
    const int y = nb ? 118 : 68;
    sous(4, y - 12, 248, 30);
    tx(6, y, &POLICE_PETITE, C_LEGENDE, nb ? "Les sons faits dans le Lab, lus sur la carte."
                                          : (sans ? "Pas de carte." : "Aucun son du Lab sur la carte."));
    if (nb || !sans)
        tx(6, y + 13, &POLICE_PETITE, C_LEGENDE, nb ? "Un point plein : un sample. Un point creux : des réglages."
                                                   : "Ils se rangent dans takotakt/sons/.");
    d_clip_tout();
}

// La vue des sons montre la page du son de la piste choisie (un son
// retouché : la page ne change pas).
static void page_du_son(void)
{
    int p = batterie_choisie() ? futs_place() : son_courant();
    if (p >= 0)
        U.page_sons = page_de_place(p);
    else if (batterie_choisie() && futs_vue())
        U.page_sons = borner(U.page_sons, premiere_page_sons(), nb_pages_sons() - 1);
}

// Les réglages gardés avec un sample, dans son fichier.
static bool patch_du_sample(const char *fichier, patch_t *patch)
{
    son_ouvert_t o;
    synthe_garde_fou_passer();      // ouvrir un fichier peut dépasser l'avance du son (samples.c)
    if (!stockage_son_ouvrir(fichier, &o))
        return false;
    fson_lecteur_t l;
    bool ok = fson_ouvrir(&l, stockage_son_lire, &o, o.octets) == FSON_OK && fson_lire_patch(&l, patch) == FSON_OK;
    stockage_son_fermer(&o);
    synthe_garde_fou_passer();
    return ok;
}

// Le sample à la place k devient celui de la piste, avec les réglages de son
// fichier. Lu tout de suite : la note qui suit le joue. Refusé, et dit, s'il
// pèse plus que ce qui reste au projet ou s'il ne se lit pas : la piste garde
// alors ce qu'elle jouait.
static bool donner_sample(int t, int k)
{
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    const bool charge = sample_charge(s->fichier);
    const uint32_t reste = samples_reste(t), ko = s->entete.poids / 1000;
    char a[16], b[16];
    if (!charge && s->entete.poids > reste)
    {
        // (Le même nombre des deux côtés ne se comprendrait pas.)
        message(MSG_ALERTE, "Trop lourd : %s, il en reste %s", texte_ko(ko + (ko == reste / 1000), a),
                texte_ko(reste / 1000, b));
        return false;
    }
    patch_t q;
    char avant[FICHIER_MAX];
    memcpy(avant, P->samples[t], FICHIER_MAX);
    int etat = SAMPLE_ILLISIBLE;
    if (patch_du_sample(s->fichier, &q))
    {
        memset(P->samples[t], 0, FICHIER_MAX);      // rien après son nom : le projet se compare à l'octet
        strcpy(P->samples[t], s->fichier);
        U.sans_sample |= samples_accorder(P);
        etat = samples_etat(t);
    }
    if (etat != SAMPLE_PRET)
    {
        if (strcmp(P->samples[t], avant))
        {
            memcpy(P->samples[t], avant, FICHIER_MAX);
            U.sans_sample |= samples_accorder(P);
        }
        U.sans_sample &= ~(1u << t);
        sons_refuses[k - NB_PREREGLAGES] = true;
        message(MSG_ALERTE, etat == SAMPLE_LOURD ? "Pas assez de mémoire pour ce sample" : "Ce sample ne se lit pas");
        return false;
    }
    // Ce que le Lab n'écoutait pas pour un sample, et qui le mène ici
    // (synthe_sample) : au neutre, pour qu'il sonne comme là-bas.
    q.p[P_DEMITONS] = 24;
    q.p[P_DESACCORD] = 50;
    q.p[P_MIX] = (uint8_t)depart_du_sample(s->type, samples_grain(t), samples_lire(t));
    P->pistes[t].patch = q;
    synthe_patch(t, &q);
    if (!charge)
        message(MSG_OK, "%s chargés, il en reste %s", texte_ko(ko, a),
                texte_ko((SAMPLES_OCTETS_MAX - samples_poids()) / 1000, b));
    return true;
}

// Le son à la place k devient celui de la piste ; faux s'il est refusé.
static bool donner_son(int k)
{
    if (k < 0)
        return false;
    biblio_oublier_ecoute();    // la pré-écoute se défait avant que la piste change
    int t = piste_son();
    const patch_t *q = patch_de_place(k);
    if (!q)
    {
        // Un sample de la carte : le nuage de son fichier vient avec lui
        // (le lot du grain).
        if (!donner_sample(t, k))
            return false;
        grain_donne(t);
        return true;
    }
    *patch_son() = *q;
    SU[t].donne = k + 1;
    SU[t].su = false;
    synthe_patch(t, patch_son());
    if (a_sample(t))
    {
        // Le sample s'en va, et rend sa place.
        memset(P->samples[t], 0, FICHIER_MAX);
        U.sans_sample |= samples_accorder(P);
    }
    grain_donne(t);
    return true;
}

// Un son de la vue des sons touché (i : sa place dans la page ; au stylet, ou
// par A). Rend vrai si la piste le joue désormais : une note le fait alors
// entendre tant que le stylet le tient. La batterie choisie, c'est le fût qui
// prend son sample (ui_futs.h) ; sinon le fragment de la vue des sons peut le
// garder pour lui (la pré-écoute : ui_sons.h).
static bool toucher_son(int i, bool stylet)
{
    int k = biblio_place(U.page_sons, i);
    if (batterie_choisie())
    {
        futs_donner(k);
        return false;
    }
    if (biblio_toucher(k, stylet))
        return false;
    return donner_son(k);
}

// L'onglet Grain de la page Son est-il là : la piste choisie est du synthé,
// elle nomme un sample, et le fragment du grain le donne (ui_grain.h).
static bool onglet_grain(void)
{
    return !batterie_choisie() && a_sample(piste_son()) && grain_onglet();
}

// La ligne du son : ‹, son nom et sa famille, › (p : sa place, −1 retouché ;
// sample : il vient d'un fichier de la carte, son type à côté de lui). Le toucher ouvre la vue des
// sons : la ligne dit alors sa page (ou la recherche), que ‹ › tournent, et
// laisse la place du tri et de la loupe (ui_sons.h).
static void ligne_du_son(int p, bool sample, const char *nom)
{
    const bool vue = vue_ouverte();
    const int ls = vue ? 122 : 182, type = biblio_type_piste();
    bouton(vue ? biblio_fleche(B_PRE_PREC) : B_PRE_PREC, 4, 28, 30, 22, ICONE_GAUCHE, NULL, STYLE_NORMAL);
    ajouter(W_BOUTON, B_SONS, 37, 28, ls, 22);
    bool fs = focus(W_BOUTON, B_SONS);
    if (zone(cle(W_BOUTON, B_SONS), sig_texte(sig(sig(sig(sig(sig(p, U.piste), fs), vue ? biblio_sig_titre() : 0),
                                                       nb_pages_sons()), sig(sample, type)), nom)))
    {
        sous(37, 28, ls, 22);
        d_arrondi(37, 28, ls, 22, 4, vue ? melange(C_CASE, C_ACCENT, 5) : C_PANNEAU);
        if (fs)
            d_cadre(37, 28, ls, 22, 4, C_BLANC);
        int ic = vue ? ICONE_HAUT_10 : ICONE_BAS_10;
        d_icone(37 + ls - 8 - ICONES[ic].l, 28 + (22 - ICONES[ic].h) / 2, ic, vue ? C_ACCENT : C_LEGENDE);
        if (vue)
        {
            char t[64];
            biblio_titre(t);
            const int libre = ls - 16 - ICONES[ic].l, lt = d_largeur(&POLICE_TEXTE, t);
            tx_l(37 + 5 + (lt < libre ? (libre - lt) / 2 : 0), 43, libre, &POLICE_TEXTE, C_ACCENT, t);
        }
        else
        {
            const char *fa = p >= 0 ? famille(p) : sample ? "Carte" : "";
            char deux[32];
            if (type)
            {
                snprintf(deux, sizeof(deux), "%s · %s", fa, biblio_nom_type(type));
                fa = deux;
            }
            int ln = d_largeur(&POLICE_TEXTE, nom), lf = fa[0] ? 5 + d_largeur(&POLICE_PETITE, fa) : 0;
            const int large = type ? 142 : 158;     // le type s'arrête avant le chevron
            if (type && ln + lf > large)
            {
                fa = biblio_nom_type(type);     // le type seul, et le nom se coupe avant lui
                lf = 5 + d_largeur(&POLICE_PETITE, fa);
            }
            else if (ln + lf > large)
                lf = 0;
            const int lm = type ? large - lf : 146;
            if (ln > lm)
                ln = lm;        // un nom de la carte peut être plus long que la place : avant le chevron
            int x = 37 + (182 - ln - lf) / 2;
            x += tx_l(x, 43, lm, &POLICE_TEXTE, p >= 0 || sample ? C_TEXTE : C_SECOND, nom);
            if (lf)
                tx(x + 5, 43, &POLICE_PETITE, C_LEGENDE, fa);
        }
        d_clip_tout();
    }
    if (vue)
        biblio_ligne();
    bouton(vue ? biblio_fleche(B_PRE_SUIV) : B_PRE_SUIV, 222, 28, 30, 22, ICONE_DROITE, NULL, STYLE_NORMAL);
}

// Les réglages de la page Son, huit par page. Ceux qui font un son sont devant (Osc,
// Filtre) ; Env, LFO et Plus ont des sous-pages, toutes faites pareil : d'une enveloppe
// à l'autre, d'un LFO à l'autre, une case garde sa place.
typedef struct
{
    const char *nom;
    uint8_t p[8];
} sous_page_t;

static const sous_page_t SOUS_PAGES[NB_GROUPES][SOUS_PAGES_MAX] =
{
    // (P_LARGEUR : la place de ce qui sert à ce son, case_du_timbre)
    [GROUPE_OSC] = { { "", { P_FORME1, P_FORME2, P_DEMITONS, P_DESACCORD, P_MIX, P_LARGEUR, P_GLISSE, P_JEU } } },
    [GROUPE_FILTRE] = { { "", { P_FILTRE, P_COUPURE, P_RESO, P_ENV_FILTRE, P_SUIVI, P_VEL_FILTRE, P_SATURATION, P_BRUIT } } },
    [GROUPE_ENV] =
    {
        { "Volume", { P_AA, P_AD, P_AS, P_AR, P_AT, P_AC, P_VELOCITE, P_VOLUME } },
        { "Filtre", { P_FA, P_FD, P_FS, P_FR, P_FT, P_FC, P_VEL_FILTRE, P_ENV_FILTRE } },
        { "Hauteur", { P_HA, P_HD, P_HS, P_HR, P_HT, P_HC, P_VEL_HAUTEUR, P_ENV_MOD } },
    },
    [GROUPE_LFO] =
    {
        { "LFO 1", { P_LFO_FORME, P_LFO_VITESSE, P_LFO_TEMPO, P_LFO_DEPART,
                     P_LFO_HAUTEUR, P_LFO_FILTRE, P_TREMOLO, P_LFO_LARGEUR } },
        { "LFO 2", { P_LFO2_FORME, P_LFO2_VITESSE, P_LFO2_TEMPO, P_LFO2_DEPART,
                     P_LFO2_HAUTEUR, P_LFO2_FILTRE, P_LFO2_VOLUME, P_LFO2_TIMBRE } },
    },
    [GROUPE_PLUS] =
    {
        { "Timbre", { P_MODE, P_FM, P_LARGEUR, P_LOFI, P_SUB, P_SUB_SORTE, P_SATUR_SORTE, P_BRUIT_ENV } },
        { "Voix", { P_UNISSON, P_ECART, P_STEREO, P_DERIVE, P_PHASE, P_VOLUME, P_PAN, P_ECHO } },
    },
};

static int nb_sous_pages(int groupe)
{
    int n = 0;
    while (groupe < NB_GROUPES && n < SOUS_PAGES_MAX && SOUS_PAGES[groupe][n].nom)
        n++;
    return n > 1 ? n : 1;
}

// La sous-page que montre l'écran d'un groupe : la sienne s'il est choisi, sinon la première.
static int sous_page_de(int groupe)
{
    return U.groupe == groupe && groupe < NB_GROUPES ? U.sous[groupe] : 0;
}

// Le son a-t-il un carré qui s'entend, ou qui module ?
static bool a_un_carre(const uint8_t *p)
{
    return p[P_FORME2] == 1 || (p[P_FORME1] == 1 && p[P_MODE] != MODE_FM);
}

// Osc, la sixième case : ce qui sert à ce son. L'indice en FM, la largeur d'un carré,
// sinon le sub (tous trois sont aussi à leur place dans Plus).
static int case_du_timbre(const uint8_t *p)
{
    return p[P_MODE] == MODE_FM ? P_FM : (a_un_carre(p) ? P_LARGEUR : P_SUB);
}

// Le son ne l'entend pas, tel qu'il est réglé : la case est grise.
static bool sans_effet(int id)
{
    const uint8_t *p = patch_son()->p;
    const bool sample = a_sample(piste_son()), fm = p[P_MODE] == MODE_FM;
    switch (id)
    {
        case P_FORME1:
            return fm || (p[P_MODE] == MODE_MIX && p[P_MIX] == 127);
        case P_FORME2:
            return !fm && !p[P_MIX];
        case P_DEMITONS:
        case P_DESACCORD:
            return !sample && !fm && !p[P_MIX];
        case P_LARGEUR:
            return sample || !a_un_carre(p);
        case P_MODE:
            return sample;
        case P_FM:
            return sample || !fm;
        case P_ECART:
        case P_STEREO:
            return !p[P_UNISSON];
        case P_SUB_SORTE:
            return !p[P_SUB];
        case P_SATUR_SORTE:
            return !p[P_SATURATION];
        case P_BRUIT_ENV:
            return !p[P_BRUIT];
        case P_FA:
        case P_FD:
        case P_FS:
        case P_FR:
        case P_FT:
        case P_FC:
            return p[P_ENV_FILTRE] == 64 && !(p[P_BRUIT] && p[P_BRUIT_ENV]) && !onglet_grain();
        case P_HA:
        case P_HD:
        case P_HS:
        case P_HR:
        case P_HT:
        case P_HC:
        case P_VEL_HAUTEUR:
            return p[P_ENV_MOD] == 64;
        case P_LFO_VITESSE:
            return p[P_LFO_TEMPO];
        case P_LFO2_VITESSE:
            return p[P_LFO2_TEMPO];
        default:
            return false;
    }
}

// Le nom d'une case de la page Son : celui du réglage, ou ce qu'il mène dans ce son.
static const char *nom_reglage(int id)
{
    static const char *const TIMBRES[3] = { "Largeur", "FM", "Pano" };
    switch (id)
    {
        case P_LFO_LARGEUR:
        case P_LFO2_TIMBRE:
            return TIMBRES[patch_timbre(patch_son(), a_sample(piste_son()))];
        case P_ENV_FILTRE:
            return U.groupe == GROUPE_ENV ? "Effet" : "Env";
        default:
            return PARAMS[id].nom;
    }
}

// Le nom d'une sous-page (la troisième enveloppe : ce qu'elle mène), et si le son s'en sert.
static const char *nom_sous_page(int groupe, int k)
{
    if (groupe == GROUPE_ENV && k == 2)
    {
        static const char *const MODES[NB_MODES_OSC] = { "Hauteur", "Sync", "FM", "Hauteur" };
        return a_sample(piste_son()) ? "Hauteur" : MODES[patch_son()->p[P_MODE] % NB_MODES_OSC];
    }
    return SOUS_PAGES[groupe][k].nom;
}

static bool sous_page_sert(int groupe, int k)
{
    const uint8_t *p = patch_son()->p;
    if (groupe == GROUPE_ENV)
        return k == 0 || (k == 1 ? !sans_effet(P_FA) : !sans_effet(P_HA));
    if (groupe != GROUPE_LFO)
        return false;
    return k ? p[P_LFO2_HAUTEUR] | p[P_LFO2_FILTRE] | p[P_LFO2_VOLUME] | p[P_LFO2_TIMBRE]
             : p[P_LFO_HAUTEUR] | p[P_LFO_FILTRE] | p[P_TREMOLO] | p[P_LFO_LARGEUR];
}

// Les sous-pages d'un groupe, l'une sous l'autre à gauche des cases ; un point : le son
// s'en sert.
#define SOUS_L 46
static void choix_sous_pages(int groupe, int n, couleur_t c)
{
    support_debut(4, 80, SOUS_L, 78, 4, C_PANNEAU, C_RELEVE);
    for (int k = 0; k < n; k++)
    {
        const int y = 80 + k * 78 / n, h = 80 + (k + 1) * 78 / n - y;
        ajouter(W_BOUTON, B_SOUS_PAGE + k, 4, y, SOUS_L, h);
        const bool choisi = U.sous[groupe] == k, f = focus(W_BOUTON, B_SOUS_PAGE + k), sert = sous_page_sert(groupe, k);
        const char *nom = nom_sous_page(groupe, k);
        if (!zone(cle(W_BOUTON, B_SOUS_PAGE + k),
                  sig_texte(sig(sig(sig(sig(sig(sig(groupe, choisi), f), sert), y), h), c), nom)))
            continue;
        sous(4, y, SOUS_L, h);
        fond_segment(4, y, SOUS_L, h, choisi, f ? C_BLANC : 0);
        const int yb = base_centree(y, h, &POLICE_PETITE);
        tx_c(4, yb, SOUS_L, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, nom);
        if (choisi)
            d_arrondi(4 + SOUS_L / 2 - 8, yb + 4, 16, 2, 1, c);
        else if (sert)
            d_arrondi(4 + SOUS_L / 2 - 1, yb + 4, 3, 2, 1, melange(C_PANNEAU, c, 10));
        d_clip_tout();
    }
    support_fin();
}

// Le préréglage (‹ ›), puis les groupes de réglages et le piano (♪) en
// onglets : deux panneaux de quatre réglages, précédés des sous-pages du groupe
// s'il en a, ou le piano en grand et son octave.
static bool onglet_grain(void);

static void page_son(void)
{
    pastilles();
    if (batterie_choisie())
    {
        // Le fût choisit son sample dans la vue des sons, à la place de sa
        // page (ui_futs.h) : les pages de la carte seulement.
        if (vue_ouverte())
        {
            int p = futs_place();
            U.page_sons = borner(U.page_sons, premiere_page_sons(), nb_pages_sons() - 1);
            ligne_du_son(p, true, "");
            vue_sons(p, couleur_piste());
            return;
        }
        page_son_batterie();
        return;
    }
    couleur_t c = couleur_piste();
    if (U.groupe == GROUPE_GRAIN && !onglet_grain())
        U.groupe = 0;           // une piste sans nuage

    // Le préréglage, et sa famille.
    int p = son_courant();
    const bool sample = a_sample(piste_son());
    const char *nom = p >= 0 || sample ? nom_son_de(piste_son()) : "Modifié";
    U.page_sons = borner(U.page_sons, 0, nb_pages_sons() - 1);      // la liste du chef s'en va avec lui
    ligne_du_son(p, sample, nom);
    if (U.sons_ouverts)
    {
        vue_sons(p, c);
        return;
    }

    // Les groupes, puis le piano (♪) ; le choisi souligné de la couleur de la
    // piste. Le premier d'une piste à sample : Sample, à la place d'Osc ; et
    // après lui, quand elle l'a (onglet_grain), l'onglet Grain : sept
    // onglets, de 35 de large.
    static const uint8_t XG[NB_GROUPES + 2] = { 4, 45, 86, 128, 169, 210, 252 };
    const bool grain = onglet_grain();
    const int nb = NB_GROUPES + 1 + grain;
    for (int i = 0; i < nb; i++)
    {
        const int g = !grain || i == 0 ? i : (i == 1 ? GROUPE_GRAIN : i - 1);
        const int x = grain ? 4 + i * 248 / nb : XG[i], l = (grain ? 4 + (i + 1) * 248 / nb : XG[i + 1]) - x;
        const int y = 54, h = 22;
        ajouter(W_GROUPE, g, x, y, l, h);
        bool choisi = U.groupe == g, f = focus(W_GROUPE, g);
        if (!zone(cle(W_GROUPE, g), sig(sig(sig(sig(sig(choisi, f), U.piste), g), !g && sample), x)))
            continue;
        sous(x, y, l, h);
        couleur_t ct = choisi ? C_TEXTE : C_LEGENDE;
        if (g == GROUPE_PIANO)
            d_icone(x + (l - 14) / 2, y + 3, ICONE_CLAVIER, ct);
        else
            tx_c(x, y + 13, l, &POLICE_PETITE, ct, g == GROUPE_GRAIN ? "Grain" : (!g && sample ? "Sample" : NOMS_GROUPES[g]));
        if (choisi)
            d_arrondi(x + l / 2 - 10, y + 19, 20, 2, 1, c);
        if (f)
            d_cadre(x, y, l, h, 4, C_BLANC);
        d_clip_tout();
    }
    if (zone(cle(W_DECOR, 33), 1))
        d_rect(4, 76, 248, 1, C_RELEVE);

    if (U.groupe == GROUPE_PIANO)
    {
        // L'octave du piano (son C le plus grave), puis le piano
        if (zone(cle(W_DECOR, 32), 1))
        {
            sous(0, 81, 46, 22);
            tx(6, 93, &POLICE_CAPITALE, C_LEGENDE, "OCTAVE");
            d_clip_tout();
        }
        support_debut(48, 81, 96, 22, 4, C_PANNEAU, C_RELEVE);
        bouton(B_OCT_MOINS, 48, 81, 30, 22, ICONE_MOINS, NULL, STYLE_DISCRET);
        char oct[8];
        texte_note(base_clavier(), oct);
        if (zone(cle(W_DECOR, 31), sig_texte(0, oct)))
        {
            sous(78, 81, 36, 22);
            d_rect(78, 86, 1, 12, C_RELEVE);
            d_rect(113, 86, 1, 12, C_RELEVE);
            tx_c(78, 96, 36, &POLICE_FORTE, C_TEXTE, oct);
            d_clip_tout();
        }
        bouton(B_OCT_PLUS, 114, 81, 30, 22, ICONE_PLUS, NULL, STYLE_DISCRET);
        support_fin();
        piano();
        return;
    }
    if (U.groupe == GROUPE_GRAIN)
    {
        grain_dessiner();       // le nuage de la piste, de 80 à 158 (ui_grain.h)
        return;
    }
    int ids[8];
    const int n = nb_sous_pages(U.groupe);
    const uint8_t *cases = SOUS_PAGES[U.groupe][n > 1 ? U.sous[U.groupe] : 0].p;
    for (int i = 0; i < 8; i++)
        ids[i] = F_PARAM + (U.groupe == GROUPE_OSC && cases[i] == P_LARGEUR ? case_du_timbre(patch_son()->p) : cases[i]);
    if (!U.groupe && sample)
    {
        // Les demi-tons, le désaccord, la glisse et le jeu gardent leur place.
        ids[0] = F_SAMPLE;
        ids[1] = F_ZONES;
        ids[4] = F_DEPART;
        ids[5] = F_BOUCLE;
    }
    const int x = n > 1 ? 6 + SOUS_L : 4;
    if (n > 1)
        choix_sous_pages(U.groupe, n, c);
    panneau_reglages(x, 80, 252 - x, 38, ids, 4, 0, NULL);
    panneau_reglages(x, 120, 252 - x, 38, ids + 4, 4, 0, NULL);
}

// Page Réglages

static void reglages_lecture(void)
{
    entete(40, 4, 34, 248, "HORLOGE", NULL, 0);
    static const int HORLOGE[4] = { F_TEMPO, F_SWING, F_HORLOGE, F_ENVOI };
    rack(4, 38, 248, HORLOGE, 4);
    entete(41, 4, 80, 248, "ÉCHO ET SORTIE", NULL, 0);
    static const int ECHO[4] = { F_ECHO_T, F_ECHO_R, F_ECHO_N, F_VOLUME };
    rack(4, 84, 248, ECHO, 4);
    // Le casque : stéréo ; le son à gauche et un clic à droite, pour qu'un
    // logiciel se cale sur la DS par une entrée de sa carte son ; ou séparé,
    // le synthé à gauche et la batterie à droite (un message le dit). Les
    // sons : un par piste, ou un seul instrument pour toutes, avec plus de
    // voix. Le processeur : léger (moins de voix, plus de marge), normal, ou
    // au maximum sur l'iPhone (toutes ses voix, le son le plus fin). À
    // droite, les voix qu'ils donnent.
    entete(43, 4, 126, 248, "CASQUE, SONS ET PROCESSEUR", NULL, 0);
    static const int CASQUE[3] = { F_JACK, F_SOLO, F_PROC };
    rack(4, 130, 186, CASQUE, 3);
    int voix = synthe_voix_du_mode();
    if (zone(cle(W_DECOR, 42), sig(sig(voix, P->solo), 3)))
    {
        sous(190, 130, 66, 30);
        txf(196, 142, &POLICE_PETITE, C_SECOND, "%d voix", voix);
        tx_l(196, 154, 58, &POLICE_PETITE, C_LEGENDE, P->solo ? "son d'Accords" : "un par piste");
        d_clip_tout();
    }
}

// Les cinq pistes, batterie comprise : canal, sortie, muet.
static void reglages_pistes(void)
{
    if (zone(cle(W_DECOR, 49), 1))
    {
        sous(0, 25, LARGEUR, 13);
        tx(6, 34, &POLICE_CAPITALE, C_LEGENDE, "PISTE");
        tx(76, 34, &POLICE_CAPITALE, C_LEGENDE, "CANAL");
        tx(138, 34, &POLICE_CAPITALE, C_LEGENDE, "SORTIE");
        tx(200, 34, &POLICE_CAPITALE, C_LEGENDE, "MUET");
        d_clip_tout();
    }
    static const uint8_t LARGEURS[3] = { 62, 62, 58 };
    for (int t = 0; t <= NB_PISTES; t++)
    {
        const int y = 38 + t * 25, h = 23;
        bool muet = *muet_de(t);
        support_debut(4, y, 248, h, 4, C_PANNEAU, C_RELEVE);
        if (zone(cle(W_DECOR, 50 + t), sig(t, muet)))
        {
            sous(4, y, 66, h);
            d_arrondi(10, y + 9, 6, 6, 3, muet ? C_ETEINT : COUL[t]);
            tx(20, y + 15, &POLICE_TEXTE, muet ? C_SECOND : C_TEXTE, NOMS_PISTES[t]);
            d_clip_tout();
        }
        support_fin();
        int ids[3] = { F_T_CANAL + t, F_T_SORTIE + t, F_T_MUET + t };
        rack_x(4, y, 248, h, 0, R_SANS_NOM, C_ACCENT, ids, 3, LARGEURS, 70);
    }
}

// Vert : ouverte et synchronisée ; attente : en cours ; alerte : en défaut.
static couleur_t couleur_session(const rtp_t *r)
{
    switch (r->etat)
    {
        case RTP_ARRET:
            return C_ETEINT;
        case RTP_CONNECTE:
            return r->t_synchro ? C_OK : C_ATTENTE;
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES:
            return C_ATTENTE;
        default:
            return C_ALERTE;
    }
}

static couleur_t couleur_ensemble(int e);

static couleur_t couleur_wifi(int e)
{
    switch (e)
    {
        case WIFI_ENSEMBLE: return couleur_ensemble(ensemble_etat());
        case WIFI_CONNECTE: return C_OK;
        case WIFI_RECHERCHE:
        case WIFI_CONNEXION: return C_ATTENTE;
        case WIFI_ECHEC: return C_ALERTE;
        default: return C_ETEINT;
    }
}

// L'adresse de la DS, « 192.168.1.42 ».
static void texte_ip(uint32_t ip, char *b, int n)
{
    snprintf(b, (size_t)n, "%lu.%lu.%lu.%lu", (unsigned long)(ip & 255), (unsigned long)((ip >> 8) & 255),
             (unsigned long)((ip >> 16) & 255), (unsigned long)(ip >> 24));
}

static void reglages_midi(void)
{
    const rtp_t *r = reseau_rtp();
    uint32_t ip = reseau_ip();
    int e = reseau_etat();
    char ligne[64], ligne2[64], ipt[20];
    if (ip)
    {
        texte_ip(ip, ipt, sizeof(ipt));
        snprintf(ligne2, sizeof(ligne2), "%s · DS %s", C->wifi == 2 && C->ssid[0] ? C->ssid : "WFC", ipt);
    }
    else if (e == WIFI_VEILLE)
    {
        strcpy(ligne2, "Déconnecté : rien n'est en MIDI");
    }
    else if (e == WIFI_ENSEMBLE)
    {
        strcpy(ligne2, "La radio sert à l'ensemble");
    }
    else
    {
        strcpy(ligne2, "Réseau ouvert, WEP, ou réglé en WFC");
    }
    if (zone(cle(W_DECOR, 60), sig_texte(sig_texte(e, reseau_texte()), ligne2)))
    {
        sous(4, 27, 184, 30);
        d_panneau(4, 27, 184, 30, 4, C_PANNEAU, C_RELEVE);
        couleur_t cw = couleur_wifi(e);
        d_icone(11, 35, ICONE_WIFI, cw == C_ETEINT ? C_LEGENDE : cw);
        int w = tx(31, 40, &POLICE_TEXTE, C_TEXTE, "Wi-Fi");
        tx(36 + w, 40, &POLICE_PETITE, cw == C_ETEINT ? C_LEGENDE : cw, reseau_texte());
        tx_l(31, 52, 154, &POLICE_PETITE, C_LEGENDE, ligne2);
        d_clip_tout();
    }
    bouton(B_WIFI, 192, 27, 60, 30, -1, "Réseaux", STYLE_NORMAL);

    entete(61, 4, 69, 248, "SESSION DU MAC", NULL, 0);
    static const int ADRESSE[5] = { F_IP0, F_IP1, F_IP2, F_IP3, F_PORT };
    static const uint8_t LARGEURS[5] = { 48, 48, 48, 48, 56 };
    rack_x(4, 73, 248, 30, 0, R_CENTRE | R_SANS_FILET | R_ADRESSE, C_ACCENT, ADRESSE, 5, LARGEURS, 4);

    bool session = rtp_actif(r);
    bouton(B_SESSION, 4, 107, 160, 22, ICONE_MIDI, session ? "Fermer la session" : "Connecter au Mac",
           session ? STYLE_NORMAL : STYLE_PLEIN);
    // Auto : le Wi-Fi se met en veille quand rien ne se sert du MIDI. Fixe :
    // toujours allumé (pour jouer la DS au clavier du Mac, par exemple).
    bascule(B_WIFI_FIXE, 168, 107, 84, 22, "Wi-Fi fixe", C->wifi_fixe);

    // La session (« Session ouverte · 2,3 ms »), puis les paquets : ce qui
    // part, ce qui arrive, ce qui est refusé.
    char detail[48];
    rtp_texte_detail(r, C->port, horloge_100us(), detail, sizeof(detail));
    const char *suite = "";
    if (reseau_etat() == WIFI_VEILLE && C->automatique)
    {
        strcpy(ligne, "Session en veille, reprend avec le MIDI");
    }
    else
    {
        char *sep = strstr(detail, " · ");
        if (sep)
        {
            *sep = 0;
            suite = sep + 1;
        }
        if (detail[0] >= 'A' && detail[0] <= 'Z')
            detail[0] = (char)(detail[0] - 'A' + 'a');
        snprintf(ligne, sizeof(ligne), "Session %s", detail);
    }
    paquets_t pq;
    reseau_paquets(&pq);
    if (r->etat == RTP_ARRET && !pq.envoyes)
        strcpy(ligne2, "Mac : Configuration audio et MIDI › Réseau");
    else if (pq.echecs || pq.rejetes)
        snprintf(ligne2, sizeof(ligne2), "Envoyés %lu · reçus %lu · refusés %lu (%d) · file %lu", (unsigned long)pq.envoyes,
                 (unsigned long)pq.recus, (unsigned long)(pq.echecs + pq.rejetes), pq.erreur, (unsigned long)pq.file);
    else
        snprintf(ligne2, sizeof(ligne2), "Envoyés %lu · reçus %lu · trames %lu · file %lu", (unsigned long)pq.envoyes,
                 (unsigned long)pq.recus, (unsigned long)pq.emis, (unsigned long)pq.file);
    couleur_t cs = couleur_session(r);
    if (zone(cle(W_DECOR, 62), sig_texte(sig_texte(sig_texte(cs, ligne), suite), ligne2)))
    {
        sous(0, 131, LARGEUR, 30);
        d_arrondi(6, 138, 5, 5, 2, cs);
        int w = tx(15, 143, &POLICE_PETITE, C_TEXTE, ligne);
        if (suite[0])
            tx_l(18 + w, 143, 234 - w, &POLICE_PETITE, C_SECOND, suite);
        tx_l(15, 155, 237, &POLICE_PETITE, C_LEGENDE, ligne2);
        d_clip_tout();
    }
}

#define LIGNES_LISTE 3

static void rafraichir_liste(void)
{
    U.nb_liste = stockage_lister(liste_projets, PROJETS_MAX, entre_deux);
    U.liste_valide = true;
    if (U.liste_haut > U.nb_liste - LIGNES_LISTE)
        U.liste_haut = U.nb_liste - LIGNES_LISTE;
    if (U.liste_haut < 0)
        U.liste_haut = 0;
}

static const fiche_projet_t *fiche_choisie(void)
{
    for (int i = 0; i < U.nb_liste; i++)
        if (U.choix[0] && !strcmp(liste_projets[i].fichier, U.choix))
            return &liste_projets[i];
    return NULL;
}

// Le projet en cours, la liste de la carte (des rangées de 22, triées par
// nom), puis cinq boutons : Enregistrer, Ouvrir, Copie…, Mac (l'envoyer à
// TakoTakt Atelier par le Wi-Fi) et ⋯, qui montre à leur place les autres
// actions (Nouveau, Démo, Du Mac : en attendre un de lui, Renommer, Supprimer).
static void reglages_projet(void)
{
    if (!U.liste_valide)
        rafraichir_liste();

    // Le projet en cours
    bool enregistre = C->fichier[0] != 0;
    char entete_[48];
    if (!stockage_pret())
        strcpy(entete_, "· pas de carte : rien ne s'enregistre");
    else
        snprintf(entete_, sizeof(entete_), "· %d projet%s sur la carte", U.nb_liste, U.nb_liste > 1 ? "s" : "");
    if (zone(cle(W_DECOR, 70), sig_texte(sig_texte(sig(enregistre, stockage_pret()), P->nom), entete_)))
    {
        sous(0, 25, LARGEUR, 34);
        int w = tx(6, 37, &POLICE_CAPITALE, C_LEGENDE, "EN COURS");
        tx_l(10 + w, 37, 240 - w, &POLICE_PETITE, C_LEGENDE, entete_);
        w = tx_l(6, 54, 244, &POLICE_TITRE, C_TEXTE, P->nom);
        if (!enregistre && w < 140)
            tx(12 + w, 54, &POLICE_PETITE, C_LEGENDE, "pas encore enregistré");
        d_clip_tout();
    }

    // La liste, et où l'on en est
    uint32_t sg = sig(sig_texte(sig_texte(sig(U.nb_liste, U.liste_haut), U.choix), C->fichier), stockage_pret());
    for (int r = 0; r < LIGNES_LISTE; r++)
    {
        int i = U.liste_haut + r;
        if (i < U.nb_liste)
        {
            ajouter(W_PROJET, r, 4, 62 + r * 22, 210, 22);
            sg = sig(sig_texte(sig_texte(sg, liste_projets[i].fichier), liste_projets[i].nom), focus(W_PROJET, r));
        }
    }
    if (zone(cle(W_DECOR, 71), sg))
    {
        sous(4, 60, 218, 70);
        d_panneau(4, 60, 218, 70, 4, C_PANNEAU, C_RELEVE);
        if (U.nb_liste == 0)
            tx(14, 76, &POLICE_PETITE, C_LEGENDE, stockage_pret() ? "Aucun projet enregistré" : "Pas de carte");
        for (int r = 0; r < LIGNES_LISTE && U.liste_haut + r < U.nb_liste; r++)
        {
            const fiche_projet_t *f = &liste_projets[U.liste_haut + r];
            int y = 62 + r * 22;
            if (!strcmp(f->fichier, U.choix))
                d_arrondi(6, y, 206, 21, 4, melange(C_CASE, C_ACCENT, 4));
            else if (r)
                d_rect(12, y - 1, 194, 1, C_CASE);
            if (focus(W_PROJET, r))
                d_cadre(6, y, 206, 21, 4, C_BLANC);
            tx_l(14, y + 14, 134, &POLICE_TEXTE, C_TEXTE, f->nom);
            if (!strcmp(f->fichier, C->fichier))
            {
                d_arrondi(152, y + 8, 5, 5, 2, C_ACCENT);
                tx(160, y + 14, &POLICE_CAPITALE, C_ACCENT, "EN COURS");
            }
        }
        // L'ascenseur
        d_arrondi(216, 64, 2, 62, 1, C_CASE);
        if (U.nb_liste > LIGNES_LISTE)
        {
            int lg = 62 * LIGNES_LISTE / U.nb_liste, y = 64 + 62 * U.liste_haut / U.nb_liste;
            if (lg < 4)
                lg = 4;
            if (y + lg > 126)
                y = 126 - lg;
            d_arrondi(216, y, 2, lg, 1, C_SECOND);
        }
        else
        {
            d_arrondi(216, 64, 2, 62, 1, C_SECOND);
        }
        d_clip_tout();
    }
    bouton(B_LISTE_HAUT, 226, 60, 26, 34, ICONE_HAUT, NULL, STYLE_NORMAL);
    bouton(B_LISTE_BAS, 226, 96, 26, 34, ICONE_BAS, NULL, STYLE_NORMAL);

    // Les actions : les quatre principales, ou celles de ⋯ ; pendant un envoi à
    // l'Atelier, ou ce qui en vient, où cela en est.
    const int y = 134, h = 24;
    if (atelier_occupe())
    {
        int pour_cent;
        const int e = atelier_etat(&pour_cent);
        char ou[40];
        const bool part = e == ATELIER_ENVOIE || e == ATELIER_ARRIVE;
        if (part)
            snprintf(ou, sizeof(ou), "%s l'Atelier · %d %%", e == ATELIER_ARRIVE ? "De" : "Vers", pour_cent);
        else
            strcpy(ou, e == ATELIER_WIFI ? "Se connecte au Wi-Fi…" : e == ATELIER_ATTEND ? "Attend l'Atelier…" : "Cherche l'Atelier…");
        if (zone(cle(W_DECOR, 72), sig_texte(sig(e, pour_cent), ou)))
        {
            sous(4, y, 184, h);
            d_panneau(4, y, 184, h, 4, C_PANNEAU, C_RELEVE);
            d_icone(11, y + 5, ICONE_WIFI, part ? C_ACCENT : C_ATTENTE);
            tx(31, y + 11, &POLICE_PETITE, C_TEXTE, ou);
            d_arrondi(31, y + 16, 150, 3, 1, C_CASE);
            if (pour_cent)
                d_arrondi(31, y + 16, 150 * pour_cent / 100 < 3 ? 3 : 150 * pour_cent / 100, 3, 1, C_ACCENT);
            d_clip_tout();
        }
        bouton_p(B_AU_MAC_ARRETER, 192, y, 60, h, -1, "Arrêter", STYLE_DANGER, &POLICE_PETITE, 4);
        return;
    }
    if (U.suite)
    {
        bouton_p(B_NOUVEAU, 4, y, 42, h, -1, "Nouveau", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_DEMO, 48, y, 30, h, -1, "Démo", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_DU_MAC, 80, y, 38, h, -1, "Du Mac", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_RENOMMER, 120, y, 47, h, -1, "Renommer", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_SUPPR_PROJET, 169, y, 47, h, -1, "Supprimer", STYLE_DANGER, &POLICE_PETITE, 4);
    }
    else
    {
        bouton_p(B_ENREGISTRER, 4, y, 68, h, -1, "Enregistrer", STYLE_PLEIN, &POLICE_PETITE, 4);
        bouton_p(B_CHARGER, 75, y, 44, h, -1, "Ouvrir", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_ENREG_SOUS, 122, y, 42, h, -1, "Copie…", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_AU_MAC, 167, y, 48, h, ICONE_WIFI, "Mac", STYLE_NORMAL, &POLICE_PETITE, 4);
    }
    bouton_p(B_SUITE, 218, y, 34, h, ICONE_SUITE, NULL, U.suite ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_TEXTE, 4);
}

// Réglages › Écran : la couleur d'accent, en quatre cartes (le logo, les
// pistes dans cette couleur).
static const char *const NOMS_ACCENTS[NB_PALETTES] = { "Rose", "Lilas", "Menthe", "Citron" };
static const char *const NOTES_ACCENTS[NB_PALETTES] =
{
    "par défaut", "Mélodie en rose", "Arpège en lilas", "le plus lumineux"
};

static void carte_couleur(int n, int x, int y)
{
    const int l = 123, h = 44;
    ajouter(W_COULEUR, n, x, y, l, h);
    bool choisi = palette_choisie() == n, f = focus(W_COULEUR, n);
    if (!zone(cle(W_COULEUR, n), sig(sig(n, choisi), f)))
        return;
    couleur_t acc = palette_accent(n);
    sous(x, y, l, h);
    d_panneau(x, y, l, h, 4, choisi ? melange(C_PANNEAU, acc, 3) : C_PANNEAU, C_RELEVE);
    if (f)
        d_cadre(x, y, l, h, 4, C_BLANC);
    else if (choisi)
        d_cadre(x, y, l, h, 4, melange(C_PANNEAU, acc, 8));
    // Le logo de TakoTakt dans cette couleur
    d_arrondi(x + 7, y + 7, 30, 30, 4, C_ECRAN);
    for (int r = 0; r < 4; r++)
        for (int c = 0; c < 4; c++)
            d_arrondi(x + 9 + c * 7, y + 9 + r * 7, 5, 5, 1, r == 0 || c == 1 || c == 2 ? acc : C_CASE);
    tx(x + 44, y + 17, &POLICE_FORTE, C_TEXTE, NOMS_ACCENTS[n]);
    for (int k = 0; k <= NB_PISTES; k++)
        d_arrondi(x + 44 + k * 8, y + 22, 5, 5, 2, palette_piste(n, k));
    tx(x + 44, y + 38, &POLICE_PETITE, choisi ? C_SECOND : C_LEGENDE, NOTES_ACCENTS[n]);
    // Le bouton rond
    d_arrondi(x + 108, y + 7, 9, 9, 4, C_ECRAN);
    d_cadre(x + 108, y + 7, 9, 9, 4, choisi ? acc : C_CREUX);
    if (choisi)
        d_arrondi(x + 110, y + 9, 5, 5, 2, acc);
    d_clip_tout();
}

// Sur l'iPhone, le bas de la page est à l'app (maj_… de plateforme.h) : sa
// version, ce que GitHub en a, et le bouton qui cherche la dernière ou
// l'installe.
static void ligne_app(const maj_t *m)
{
    if (zone(cle(W_DECOR, 74), sig(sig(sig(m->etat, m->version), m->nouvelle), 2)))
    {
        sous(0, 133, 172, 28);
        char v[24], e[32];
        if (m->version)
            snprintf(v, sizeof(v), "Version %lu", (unsigned long)m->version);
        else
            strcpy(v, "Version de travail");
        int w = tx(6, 145, &POLICE_CAPITALE, C_LEGENDE, "APP");
        tx(10 + w, 145, &POLICE_PETITE, C_TEXTE, v);
        couleur_t c = C_LEGENDE;
        switch (m->etat)
        {
            case MAJ_RECHERCHE: strcpy(e, "Recherche sur GitHub…"); c = C_SECOND; break;
            case MAJ_A_JOUR: strcpy(e, "À jour"); c = C_SECOND; break;
            case MAJ_AUCUNE: strcpy(e, "Aucune version publiée"); break;
            case MAJ_NOUVELLE:
                snprintf(e, sizeof(e), "Version %lu publiée", (unsigned long)m->nouvelle);
                c = C_ACCENT;
                break;
            case MAJ_INSTALLATION: strcpy(e, "Installation par iOS…"); c = C_ATTENTE; break;
            case MAJ_ECHEC: strcpy(e, "GitHub ne répond pas"); c = C_ALERTE; break;
            default: strcpy(e, "Mises à jour sur GitHub"); break;
        }
        tx(6, 157, &POLICE_PETITE, c, e);
        d_clip_tout();
    }
    bool occupe = m->etat == MAJ_RECHERCHE || m->etat == MAJ_INSTALLATION;
    bool installer = m->etat == MAJ_NOUVELLE || m->etat == MAJ_INSTALLATION;
    bouton_p(B_MAJ, 172, 136, 80, 24, -1, installer ? "Installer" : "Chercher",
             occupe ? STYLE_DISCRET : (m->etat == MAJ_NOUVELLE ? STYLE_PLEIN : STYLE_NORMAL), &POLICE_PETITE, 4);
}

// Sur la DS, le bas de la page est à l'autre jeu : le Lab est une ROM à part,
// que celle-ci lance (autre_jeu.h).
static void ligne_lab(void)
{
    if (zone(cle(W_DECOR, 74), 3))
    {
        sous(0, 133, 172, 28);
        tx(6, 145, &POLICE_CAPITALE, C_LEGENDE, "TAKOTAKT LAB");
        tx(6, 157, &POLICE_PETITE, C_SECOND, "L'éditeur de sons");
        d_clip_tout();
    }
    bouton_p(B_AUTRE_JEU, 172, 136, 80, 24, -1, "Ouvrir", U.depart_images ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_PETITE, 4);
}

static void reglages_ecran(void)
{
    entete(73, 4, 35, 248, "COULEUR D'ACCENT", NULL, 0);
    for (int n = 0; n < NB_PALETTES; n++)
        carte_couleur(n, 4 + (n % 2) * 125, 39 + (n / 2) * 48);
    maj_t m;
    maj_lire(&m);
    if (m.etat != MAJ_ABSENTE)
        ligne_app(&m);
    else if (autre_jeu_ici())
        ligne_lab();
    else if (zone(cle(W_DECOR, 74), 1))
    {
        sous(0, 133, LARGEUR, 28);
        tx(6, 145, &POLICE_PETITE, C_SECOND, "Pour l'interface et la piste Accords.");
        tx(6, 157, &POLICE_PETITE, C_LEGENDE, "Gardée sur la carte, pour tous les projets.");
        d_clip_tout();
    }
}

// Réglages › Ensemble : plusieurs DS sans box. Une mène (le chef : son
// tempo, ses départs, ses accords), les autres la rejoignent. En haut l'état,
// puis les boutons, puis les chefs trouvés, les membres du chef, ou le chef
// d'un membre.

// « 1,2 ms » d'une durée en µs.
static void texte_ms(uint32_t us, char *b, int n)
{
    uint32_t d = (us + 50) / 100;
    snprintf(b, (size_t)n, "%lu,%lu ms", (unsigned long)(d / 10), (unsigned long)(d % 10));
}

static couleur_t couleur_ensemble(int e)
{
    switch (e)
    {
        case ENS_E_CHEF:
        case ENS_E_MEMBRE: return C_OK;
        case ENS_E_PREPARATION:
        case ENS_E_RECHERCHE:
        case ENS_E_CONNEXION: return C_ATTENTE;
        case ENS_E_PERDU:
        case ENS_E_IMPOSSIBLE: return C_ALERTE;
        default: return C_ETEINT;
    }
}

// Une ligne de la liste : une pastille, un nom, un détail ; à droite, une
// valeur. Dessinée sur 21 de haut ; touchable, sa cible en prend 22.
static void ligne_ensemble(int cle_z, int y, couleur_t p, const char *nom, const char *detail, const char *droite,
                           bool touchable, bool f)
{
    const int h = 21;
    uint32_t sg = sig_texte(sig_texte(sig_texte(sig(sig(sig(p, touchable), f), y), nom), detail), droite);
    if (!zone(cle_z, sg))
        return;
    sous(4, y, 248, h);
    d_panneau(4, y, 248, h, 4, f ? C_RELEVE : C_PANNEAU, f ? C_GRIS7 : C_RELEVE);
    if (f)
        d_cadre(4, y, 248, h, 4, C_BLANC);
    d_arrondi(11, y + 8, 5, 5, 2, p);
    int w = tx_l(21, y + 14, 110, &POLICE_TEXTE, C_TEXTE, nom);
    tx_l(27 + w, y + 14, 150 - w, &POLICE_PETITE, C_LEGENDE, detail);
    tx_d(246, y + 14, &POLICE_PETITE, touchable ? C_TEXTE : C_SECOND, droite);
    d_clip_tout();
}

// Le projet reçu d'un chef, sur les deux dernières lignes (de 118 à
// BARRE_Y) : son nom et d'où il vient, puis Ouvrir, Garder (sur la carte),
// Ignorer. Pendant qu'il arrive (un membre), la dernière : où il en est.
// Rend les lignes prises.
static int bloc_recu(void)
{
    const envoi_t *v = ensemble_envoi();
    char a[16], b[40];
    if (ens_est_miroir(ensemble()))
        return 0;       // un miroir montre l'écran du chef, ses touches ne font rien
    if (v->pret)
    {
        snprintf(b, sizeof(b), "de %s", v->de);
        ligne_ensemble(cle(W_DECOR, 230), 118, C_OK, v->recu.nom, b, "reçu", false, false);
        bouton(B_RECU_OUVRIR, 4, 140, 80, 22, -1, "Ouvrir", STYLE_PLEIN);
        bouton(B_RECU_GARDER, 88, 140, 80, 22, -1, "Garder", STYLE_NORMAL);
        bouton(B_RECU_IGNORER, 172, 140, 80, 22, -1, "Ignorer", STYLE_DISCRET);
        return 2;
    }
    int recus, nb;
    if (seq_role() == ENS_MEMBRE && envoi_arrive(v, horloge_tops64(), &recus, &nb))
    {
        snprintf(a, sizeof(a), "%d/%d", recus, nb);
        snprintf(b, sizeof(b), "de %s", v->r_de);
        ligne_ensemble(cle(W_DECOR, 230), 140, C_ATTENTE, "Un projet", b, a, false, false);
        return 1;
    }
    return 0;
}

static void reglages_ensemble(void)
{
    int e = ensemble_etat();
    const ens_t *en = ensemble();
    bool box = ensemble_par_box();
    char ligne[64], a[24], b[16], ipt[20];
    couleur_t ce = couleur_ensemble(e);
    if (e == ENS_E_RECHERCHE)
        U.nb_chefs = ensemble_liste(U.chefs, 4);
    texte_ip(reseau_ip(), ipt, sizeof(ipt));
    switch (e)
    {
        case ENS_E_IMPOSSIBLE:
            strcpy(ligne, "Le sans-fil local ne répond pas ici");
            break;
        case ENS_E_PREPARATION:
            strcpy(ligne, "La radio change de mode…");
            break;
        case ENS_E_RECHERCHE:
            strcpy(ligne, U.nb_chefs ? "Touche le chef à rejoindre" : "Aucun chef : une DS doit mener");
            break;
        case ENS_E_CONNEXION:
            snprintf(ligne, sizeof(ligne), box ? "Écrit à %s…" : "Rejoint %s…", en->chef[0] ? en->chef : "le chef");
            break;
        case ENS_E_CHEF:
            // Par la box, les membres ont besoin de son adresse.
            if (box)
                snprintf(ligne, sizeof(ligne), "Par la box · ton adresse %s", ipt);
            else
                strcpy(ligne, "Ton tempo et tes accords, pour tous");
            break;
        case ENS_E_MEMBRE:
            if (ens_est_miroir(en))
                snprintf(ligne, sizeof(ligne), "Miroir de %s : son jeu, son écran", en->chef);
            else
                snprintf(ligne, sizeof(ligne), "Tempo et accords de %s", en->chef);
            break;
        case ENS_E_PERDU:
            snprintf(ligne, sizeof(ligne), "Cherche %s ; la lecture continue", en->chef);
            break;
        default:
            strcpy(ligne, "Une DS mène, les autres la suivent");
            break;
    }
    if (zone(cle(W_DECOR, 200), sig_texte(sig_texte(sig(e, ce), ensemble_texte()), ligne)))
    {
        sous(4, 27, 248, 28);
        d_panneau(4, 27, 248, 28, 4, C_PANNEAU, C_RELEVE);
        d_icone(11, 34, ICONE_WIFI, ce == C_ETEINT ? C_LEGENDE : ce);
        int w = tx(31, 39, &POLICE_TEXTE, C_TEXTE, "Ensemble");
        tx(36 + w, 39, &POLICE_PETITE, ce == C_ETEINT ? C_LEGENDE : ce, ensemble_texte());
        tx_l(31, 51, 218, &POLICE_PETITE, C_LEGENDE, ligne);
        d_clip_tout();
    }

    // Les boutons
    if (e == ENS_E_AUCUN || e == ENS_E_IMPOSSIBLE)
    {
        // Par la box, une troisième façon : le miroir (un téléphone qui
        // double la DS).
        if (C->ens_box)
        {
            bouton(B_MENER, 4, 58, 80, 24, -1, "Mener", STYLE_PLEIN);
            bouton(B_REJOINDRE, 88, 58, 80, 24, -1, "Rejoindre", STYLE_NORMAL);
            bouton(B_MIROIR, 172, 58, 80, 24, -1, "Miroir", STYLE_NORMAL);
        }
        else
        {
            bouton(B_MENER, 4, 58, 122, 24, -1, "Mener", STYLE_PLEIN);
            bouton(B_REJOINDRE, 130, 58, 122, 24, -1, "Rejoindre", STYLE_NORMAL);
        }
        // Sans box (DS à DS) ou par la box (le Wi-Fi, un émulateur aussi) ;
        // par la box, l'adresse de cette DS et celle du chef à rejoindre.
        bascule(B_PAR_BOX, 4, 86, 122, 22, "Par la box", C->ens_box);
        const char *wifi = reseau_etat() == WIFI_CONNECTE ? ipt : "Wi-Fi à connecter (MIDI)";
        if (zone(cle(W_DECOR, 206), sig_texte(sig(C->ens_box, reseau_etat() == WIFI_CONNECTE), wifi)))
        {
            sous(130, 86, 122, 22);
            if (C->ens_box)
            {
                tx(134, 95, &POLICE_CAPITALE, C_LEGENDE, "CETTE DS");
                tx_l(134, 105, 118, &POLICE_PETITE, reseau_etat() == WIFI_CONNECTE ? C_TEXTE : C_ATTENTE, wifi);
            }
            d_clip_tout();
        }
        // Un projet reçu qui attend (l'ensemble quitté) : à la place de
        // l'adresse du chef ou de l'aide.
        if (bloc_recu())
            return;
        if (C->ens_box)
        {
            entete(207, 4, 121, 248, "ADRESSE DU CHEF", NULL, 0);
            static const int CHEF[4] = { F_CHEF0, F_CHEF1, F_CHEF2, F_CHEF3 };
            static const uint8_t LARGEURS[4] = { 62, 62, 62, 62 };
            rack_x(4, 125, 248, 30, 0, R_CENTRE | R_SANS_FILET | R_ADRESSE, C_ACCENT, CHEF, 4, LARGEURS, 4);
            return;
        }
        static const char *const AIDE[2] = {
            "Sans box : DS à DS, pas de MIDI vers le Mac.",
            "Par la box : sur le Wi-Fi, un émulateur aussi.",
        };
        for (int i = 0; i < 2; i++)
        {
            int y = 113 + i * 21;
            if (zone(cle(W_DECOR, 208 + i), sig_texte(i, AIDE[i])))
            {
                sous(4, y, 248, 20);
                tx(10, y + 14, &POLICE_PETITE, i == 0 ? C_SECOND : C_LEGENDE, AIDE[i]);
                d_clip_tout();
            }
        }
        return;
    }
    else if (e == ENS_E_RECHERCHE)
    {
        bouton(B_MENER, 4, 58, 80, 24, -1, "Mener", STYLE_NORMAL);
        bouton(B_REJOINDRE, 88, 58, 80, 24, -1, "Chercher", STYLE_NORMAL);
        bouton(B_QUITTER, 172, 58, 80, 24, -1, "Quitter", STYLE_DANGER);
    }
    else if (e == ENS_E_CHEF && box)
    {
        // Par la box, un miroir (un téléphone) peut jouer le son à sa place :
        // Son ici éteint, cette DS se tait tant qu'un miroir la suit.
        bouton(B_ENVOYER, 4, 58, 80, 24, -1, "Envoyer", STYLE_PLEIN);
        bascule(B_SON_ICI, 88, 58, 80, 24, "Son ici", !C->muet_miroir);
        bouton(B_QUITTER, 172, 58, 80, 24, -1, "Quitter", STYLE_DANGER);
    }
    else if (e == ENS_E_CHEF)
    {
        bouton(B_ENVOYER, 4, 58, 122, 24, -1, "Envoyer le projet", STYLE_PLEIN);
        bouton(B_QUITTER, 130, 58, 122, 24, -1, "Quitter", STYLE_DANGER);
    }
    else
    {
        bouton(B_QUITTER, 4, 58, 248, 24, -1, "Quitter l'ensemble", STYLE_DANGER);
    }

    // La liste
    char nb[12];
    morceau_t m[1] = { { nb, C_LEGENDE, 5 } };
    nb[0] = 0;
    const char *titre = "COMMENT";
    if (e == ENS_E_RECHERCHE)
    {
        titre = "CHEFS TROUVÉS";
        snprintf(nb, sizeof(nb), "%d", U.nb_chefs);
    }
    else if (e == ENS_E_CHEF)
    {
        titre = "MEMBRES";
        snprintf(nb, sizeof(nb), "%d", ens_nb_membres(en));
    }
    else if (e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION)
    {
        titre = "CHEF";
    }
    entete(201, 4, 92, 248, titre, m, nb[0] ? 1 : 0);

    // Trois lignes, de 96 à BARRE_Y ; chez un membre, le projet reçu prend
    // les dernières.
    int pris = e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION ? bloc_recu() : 0;
    for (int i = 0; i < 3 - pris; i++)
    {
        int y = 96 + i * 22;
        int cz = cle(W_DECOR, 202 + i);
        if (e == ENS_E_RECHERCHE && i < U.nb_chefs)
        {
            const chef_trouve_t *c = &U.chefs[i];
            ajouter(W_CHEF, i, 4, y, 248, 22);
            snprintf(ligne, sizeof(ligne), "%d/%d DS", c->membres, c->max);
            snprintf(a, sizeof(a), "%s", c->ouvert ? "Rejoindre" : "Complet");
            ligne_ensemble(cle(W_CHEF, i), y, c->force > 50 ? C_OK : (c->force > 20 ? C_ATTENTE : C_ALERTE), c->nom,
                           ligne, a, c->ouvert, focus(W_CHEF, i));
            continue;
        }
        if (e == ENS_E_CHEF)
        {
            // Le i-ième membre présent
            int k = 0, aid = 1;
            for (; aid <= ENS_MEMBRES_MAX; aid++)
                if (en->membres[aid].present && k++ == i)
                    break;
            if (aid <= ENS_MEMBRES_MAX)
            {
                const ens_membre_t *mb = &en->membres[aid];
                const envoi_t *v = ensemble_envoi();
                ligne[0] = 0;
                a[0] = 0;
                // Le projet envoyé, où il en est ; sinon l'aller-retour (un
                // miroir ne reçoit pas le projet).
                switch (v->membres[aid].etat)
                {
                    case ENVOI_EN_COURS:
                        snprintf(ligne, sizeof(ligne), "projet %d/%d", envoi_morceaux(v, aid), v->nb);
                        break;
                    case ENVOI_RECU: strcpy(ligne, "projet reçu"); break;
                    case ENVOI_ILLISIBLE: strcpy(ligne, "projet illisible"); break;
                    case ENVOI_PERDU: strcpy(ligne, "projet pas reçu"); break;
                    default:
                        if (mb->aller_retour)
                        {
                            texte_ms(ens_us(mb->aller_retour), b, sizeof(b));
                            snprintf(ligne, sizeof(ligne), mb->miroir ? "miroir · %s" : "aller-retour %s", b);
                        }
                        else if (mb->miroir)
                        {
                            strcpy(ligne, "miroir");
                        }
                        break;
                }
                if (mb->etat & ENS_CALE)
                {
                    texte_ms((uint32_t)abs(mb->ecart_us), b, sizeof(b));
                    snprintf(a, sizeof(a), "écart %s", b);
                }
                else
                    strcpy(a, mb->repond ? "pas calé" : "arrive…");
                ligne_ensemble(cz, y, mb->etat & ENS_CALE ? C_OK : C_ATTENTE, mb->nom, ligne, a, false, false);
                continue;
            }
        }
        if ((e == ENS_E_MEMBRE || e == ENS_E_PERDU) && i == 0)
        {
            bool muet = e == ENS_E_PERDU || ens_chef_muet(en, horloge_tops64());
            snprintf(ligne, sizeof(ligne), ens_est_miroir(en) ? "miroir" : "%d DS en tout", en->nb_chef);
            if (en->aller_retour)
            {
                texte_ms(ens_us(en->aller_retour), b, sizeof(b));
                snprintf(ligne + strlen(ligne), sizeof(ligne) - strlen(ligne), " · aller-retour %s", b);
            }
            int32_t ec = seq_ecart_chef();
            uint32_t us = (uint32_t)(((int64_t)(ec < 0 ? -ec : ec) * 1000000 * TOPS_PAR_TRAME) / ((int64_t)HORLOGE_BUS * 65536));
            bool miroir = ens_est_miroir(en);
            if (muet)
                strcpy(a, "muet");
            else if (!en->cale)
                strcpy(a, "se cale…");
            else if (miroir && !en->mir.pret)
                strcpy(a, "reçoit l'état…");
            else if (miroir)
                strcpy(a, en->mir.tard ? "en retard" : "à l'heure");
            else
            {
                texte_ms(us, b, sizeof(b));
                snprintf(a, sizeof(a), "écart %s", b);
            }
            bool bon = en->cale && (!miroir || en->mir.pret);
            ligne_ensemble(cz, y, muet ? C_ALERTE : (bon ? C_OK : C_ATTENTE), en->chef, ligne, a, false, false);
            continue;
        }
        // Une ligne d'aide, ou rien.
        static const char *const AIDE_SEULE[3] = {
            "Mener : ton tempo, tes départs, tes accords.",
            "Rejoindre : jouer sur ceux d'une DS qui mène.",
            "Pendant l'ensemble, pas de MIDI vers le Mac.",
        };
        static const char *const AIDE_MEMBRE[3] = {
            "",
            "START demande au chef de lancer ou d'arrêter.",
            "Tes pas et tes sons restent les tiens.",
        };
        static const char *const AIDE_MIROIR[3] = {
            "",
            "L'écran suit celui du chef, ses sons aussi.",
            "SELECT tenu : quitter le miroir.",
        };
        static const char *const AIDE_CHEF[3] = {
            "Les autres DS : Réglages › Ensemble › Rejoindre.",
            "START lance et arrête pour tous.",
            "Envoyer : ton projet, à chaque membre.",
        };
        const char *t = "";
        if (e == ENS_E_AUCUN || e == ENS_E_IMPOSSIBLE)
            t = AIDE_SEULE[i];
        else if (e == ENS_E_MEMBRE || e == ENS_E_PERDU)
            t = ens_est_miroir(en) ? AIDE_MIROIR[i] : AIDE_MEMBRE[i];
        else if (e == ENS_E_CHEF && ens_nb_membres(en) == 0)
            t = AIDE_CHEF[i];
        else if (e == ENS_E_RECHERCHE && i == 0)
            t = "Recherche…";
        if (zone(cz, sig_texte(sig(e, i), t)))
        {
            sous(4, y, 248, 21);
            tx(10, y + 14, &POLICE_PETITE, i == 0 ? C_SECOND : C_LEGENDE, t);
            d_clip_tout();
        }
    }
}

// Page Clavier : nommer un projet

typedef struct
{
    const char *t;      // ce que la touche écrit, ou son rôle
    uint8_t u;          // largeur, en touches
} touche_t;

#define T_MAJ "\x01"
#define T_EFF "\x02"
#define T_COUCHE "\x03"

static const touche_t TOUCHES[2][4][10] =
{
    {
        { { "a", 1 }, { "z", 1 }, { "e", 1 }, { "r", 1 }, { "t", 1 }, { "y", 1 }, { "u", 1 }, { "i", 1 }, { "o", 1 }, { "p", 1 } },
        { { "q", 1 }, { "s", 1 }, { "d", 1 }, { "f", 1 }, { "g", 1 }, { "h", 1 }, { "j", 1 }, { "k", 1 }, { "l", 1 }, { "m", 1 } },
        { { T_MAJ, 1 }, { "w", 1 }, { "x", 1 }, { "c", 1 }, { "v", 1 }, { "b", 1 }, { "n", 1 }, { "é", 1 }, { "è", 1 }, { T_EFF, 1 } },
        { { T_COUCHE, 2 }, { "à", 1 }, { "ç", 1 }, { " ", 4 }, { "-", 1 }, { "'", 1 }, { NULL, 0 } },
    },
    {
        { { "1", 1 }, { "2", 1 }, { "3", 1 }, { "4", 1 }, { "5", 1 }, { "6", 1 }, { "7", 1 }, { "8", 1 }, { "9", 1 }, { "0", 1 } },
        { { "ê", 1 }, { "ô", 1 }, { "î", 1 }, { "û", 1 }, { "ù", 1 }, { "ë", 1 }, { "ï", 1 }, { "ü", 1 }, { "(", 1 }, { ")", 1 } },
        { { T_MAJ, 1 }, { "#", 1 }, { "&", 1 }, { "+", 1 }, { "=", 1 }, { "!", 1 }, { "?", 1 }, { ",", 1 }, { ".", 1 }, { T_EFF, 1 } },
        { { T_COUCHE, 2 }, { "/", 1 }, { ":", 1 }, { " ", 4 }, { "_", 1 }, { "@", 1 }, { NULL, 0 } },
    },
};

// Quatre rangées de touches de 24 × 24 (une touche tous les 25 pixels : 1
// entre deux), sous le nom.
#define NOM_Y     28        // le nom : 28 à 52
#define CLAVIER_Y 56        // les touches : 56 à 158
#define TOUCHE_L  25
#define TOUCHE_H  24

// La majuscule d'un caractère du clavier (UTF-8), s'il en a une.
static void majuscule(const char *c, char *d)
{
    static const char *const PAIRES[][2] =
    {
        { "é", "É" }, { "è", "È" }, { "ê", "Ê" }, { "à", "À" }, { "ç", "Ç" }, { "ô", "Ô" }, { "î", "Î" },
        { "û", "Û" }, { "ù", "Ù" }, { "ë", "Ë" }, { "ï", "Ï" }, { "ü", "Ü" },
    };
    if (c[0] >= 'a' && c[0] <= 'z' && !c[1])
    {
        d[0] = (char)(c[0] - 'a' + 'A');
        d[1] = 0;
        return;
    }
    for (unsigned i = 0; i < sizeof(PAIRES) / sizeof(PAIRES[0]); i++)
    {
        if (!strcmp(c, PAIRES[i][0]))
        {
            strcpy(d, PAIRES[i][1]);
            return;
        }
    }
    strcpy(d, c);
}

// Les octets d'un nom au clavier, zéro final compris : celui d'un projet ou
// d'une scène.
static int nom_max(void)
{
    return U.clavier_but == B_RENOMMER_SCENE ? NOM_SCENE : NOM_MAX;
}

static void taper(const char *t)
{
    if (!strcmp(t, T_MAJ))
    {
        U.maj = !U.maj;
        return;
    }
    if (!strcmp(t, T_COUCHE))
    {
        U.chiffres = !U.chiffres;
        return;
    }
    size_t n = strlen(U.nom_edite);
    if (!strcmp(t, T_EFF))
    {
        // Ôter le dernier caractère entier (UTF-8)
        while (n > 0 && ((unsigned char)U.nom_edite[n - 1] & 0xC0) == 0x80)
            n--;
        if (n > 0)
            n--;
        U.nom_edite[n] = 0;
        return;
    }
    char c[8];
    if (U.maj || n == 0)
        majuscule(t, c);
    else
        strcpy(c, t);
    if (n + strlen(c) > (size_t)nom_max() - 1)
    {
        message(MSG_ATTENTE, "Le nom est complet");
        return;
    }
    strcat(U.nom_edite, c);
    U.maj = false;
}

static void ouvrir_clavier(int but)
{
    U.clavier_but = but;
    strcpy(U.nom_edite, but == B_RENOMMER_SCENE ? P->scenes[borner(U.scene, 0, P->nb_scenes - 1)].nom : P->nom);
    U.maj = false;
    U.chiffres = false;
    changer_page(PAGE_CLAVIER);
}

// Annuler et Valider sur la ligne du rail (pour une scène, « Supprimer la
// scène » entre les deux), le nom, puis les touches.
static void page_clavier(void)
{
    bouton(B_CLAVIER_ANNULER, 4, 2, 64, RAIL_H, -1, "Annuler", STYLE_DISCRET);
    if (U.clavier_but == B_RENOMMER_SCENE)
    {
        // Une scène : la supprimer (appuyer deux fois), au lieu du titre
        bouton_p(B_SUPPR_SCENE, 72, 2, 112, RAIL_H, ICONE_CORBEILLE_12, "Supprimer la scène", STYLE_DANGER,
                 &POLICE_PETITE, 4);
    }
    else if (zone(cle(W_DECOR, 90), sig(U.clavier_but, 0)))
    {
        sous(70, 0, 116, 26);
        tx_c(70, 17, 116, &POLICE_FORTE, C_TEXTE,
             lot_du_bouton(U.clavier_but) >= 0 ? lot_clavier(U.clavier_but, CLAVIER_TITRE)
             : (U.clavier_but == B_RENOMMER ? "Renommer" : "Nouvelle copie"));
        d_clip_tout();
    }
    bouton(B_CLAVIER_OK, 188, 2, 64, RAIL_H, -1, "Valider", STYLE_PLEIN);

    // Le nom, avec son curseur
    if (zone(cle(W_DECOR, 91), sig_texte(0, U.nom_edite)))
    {
        sous(0, NOM_Y - 2, LARGEUR, 28);
        d_panneau(4, NOM_Y, 248, 24, 4, C_PANNEAU, C_RELEVE);
        d_cadre(4, NOM_Y, 248, 24, 4, melange(C_PANNEAU, C_ACCENT, 8));
        // Un nom trop long pour le titre s'écrit en fort : à côté, ce qui reste.
        const police_t *pn = d_largeur(&POLICE_TITRE, U.nom_edite) <= 180 ? &POLICE_TITRE : &POLICE_FORTE;
        int w = tx_l(12, NOM_Y + 18, 180, pn, C_TEXTE, U.nom_edite);
        d_rect(13 + w, NOM_Y + 3, 2, 16, C_ACCENT);
        char reste[16];
        int n = (int)(nom_max() - 1 - (int)strlen(U.nom_edite));
        snprintf(reste, sizeof(reste), "%d restant%s", n, n > 1 ? "s" : "");
        tx_d(246, NOM_Y + 17, &POLICE_PETITE, C_LEGENDE, reste);
        d_clip_tout();
    }

    int couche = U.chiffres ? 1 : 0;
    for (int r = 0; r < 4; r++)
    {
        int col = 0;
        for (int k = 0; k < 10 && TOUCHES[couche][r][k].t; k++)
        {
            const touche_t *t = &TOUCHES[couche][r][k];
            int x = 3 + col * TOUCHE_L, y = CLAVIER_Y + r * (TOUCHE_H + 2), l = t->u * TOUCHE_L - 1;
            int id = r * 10 + k;
            col += t->u;
            ajouter(W_TOUCHE, id, x, y, l, TOUCHE_H);
            bool f = focus(W_TOUCHE, id);
            bool speciale = t->t[0] > 0 && t->t[0] < 4;
            bool allumee = (!strcmp(t->t, T_MAJ) && U.maj) || (!strcmp(t->t, T_COUCHE) && U.chiffres);
            char aff[8];
            if (!speciale && (U.maj || !U.nom_edite[0]))
                majuscule(t->t, aff);
            else
                strcpy(aff, t->t);
            if (!zone(cle(W_TOUCHE, id), sig_texte(sig(sig(sig(id, f), allumee), couche), aff)))
                continue;
            // Une touche en relief : un filet clair en haut, plus sombre en bas.
            sous(x, y, l, TOUCHE_H);
            couleur_t fond = allumee ? melange(C_CASE, C_ACCENT, 5) : (speciale ? C_CASE : C_RELEVE);
            if (f)
                fond = C_GRIS7;
            touche_relief(x, y, l, TOUCHE_H, 3, fond, C_PANNEAU, 2);
            d_rect(x + 3, y, l - 6, 1, speciale ? C_GRIS6 : C_GRIS8);
            if (f)
                d_cadre(x, y, l, TOUCHE_H, 3, C_BLANC);
            couleur_t encre = allumee ? C_ACCENT : (speciale ? C_SECOND : C_TEXTE);
            int yi = y + (TOUCHE_H - 2 - 14) / 2;
            if (!strcmp(t->t, T_EFF))
                d_icone(x + (l - 14) / 2, yi, ICONE_EFFACER, encre);
            else if (!strcmp(t->t, T_MAJ))
                d_icone(x + (l - 14) / 2, yi, ICONE_HAUT, encre);
            else if (!strcmp(t->t, T_COUCHE))
                tx_c(x, base_centree(y, TOUCHE_H - 2, &POLICE_PETITE), l, &POLICE_PETITE, encre,
                     U.chiffres ? "abc" : "123 éô");
            else if (!strcmp(t->t, " "))
                tx_c(x, base_centree(y, TOUCHE_H - 2, &POLICE_PETITE), l, &POLICE_PETITE, C_LEGENDE, "espace");
            else
                tx_c(x, base_centree(y, TOUCHE_H - 2, &POLICE_TEXTE), l, &POLICE_TEXTE, encre, aff);
            d_clip_tout();
        }
    }
}

static void page_reglages(void)
{
    sections();
    switch (U.section)
    {
        case SECTION_LECTURE: reglages_lecture(); break;
        case SECTION_PISTES: reglages_pistes(); break;
        case SECTION_MIDI: reglages_midi(); break;
        case SECTION_ECRAN: reglages_ecran(); break;
        case SECTION_ENSEMBLE: reglages_ensemble(); break;
        case SECTION_RENDUS: rendus_dessiner(); break;      // de 25 à 161 (ui_rendus.h)
        default: reglages_projet(); break;
    }
}

// Page Wi-Fi (Réglages › MIDI › Réseaux) : Retour, Couper et Chercher sur la
// ligne du rail ; les réglages Wi-Fi de la console (WFC) ; les réseaux
// trouvés, quatre au plus, avec leur force et un badge (ouvert, ou la
// protection et un cadenas). Des cibles de 22 de haut au moins.

#define NB_RESEAUX 4
#define WFC_Y      28       // la ligne des réglages de la console : 28 à 50
#define RESEAUX_Y  54       // les réseaux : 54 à 156, un tous les 26

static void page_wifi(void)
{
    bouton(B_RETOUR, 4, 2, 30, RAIL_H, ICONE_GAUCHE, NULL, STYLE_DISCRET);
    int e = reseau_etat();
    if (zone(cle(W_DECOR, 80), sig_texte(e, reseau_texte())))
    {
        sous(36, 0, 102, 26);
        int w = tx(38, 17, &POLICE_FORTE, C_TEXTE, "Wi-Fi");
        couleur_t c = couleur_wifi(e);
        tx_l(44 + w, 17, 94 - w, &POLICE_PETITE, c == C_ETEINT ? C_LEGENDE : c, reseau_texte());
        d_clip_tout();
    }
    bouton(B_COUPER, 140, 2, 48, RAIL_H, -1, "Couper", STYLE_DISCRET);
    bouton(B_CHERCHER, 192, 2, 60, RAIL_H, -1, "Chercher", STYLE_NORMAL);

    // Les réglages Wi-Fi de la console (WFC) : une ligne qui y mène
    ajouter(W_BOUTON, B_WFC, 4, WFC_Y, 248, 22);
    bool fw = focus(W_BOUTON, B_WFC);
    if (zone(cle(W_BOUTON, B_WFC), sig(fw, 1)))
    {
        sous(4, WFC_Y, 248, 22);
        d_panneau(4, WFC_Y, 248, 22, 4, C_PANNEAU, C_RELEVE);
        if (fw)
            d_cadre(4, WFC_Y, 248, 22, 4, C_BLANC);
        tx(12, WFC_Y + 15, &POLICE_TEXTE, C_TEXTE, "Réglages Wi-Fi de la console");
        tx_d(226, WFC_Y + 15, &POLICE_PETITE, C_LEGENDE, "WFC");
        d_icone(234, WFC_Y + 4, ICONE_DROITE, C_LEGENDE);
        d_clip_tout();
    }

    // Les réseaux, sans titre au-dessus : quatre rangées de 24 n'en laissent
    // pas la place. Seulement ceux que la console peut rejoindre
    // (reseau_joignable) : ouverts, ou réglés en WFC.
    if (e == WIFI_RECHERCHE)
        U.nb_aps = reseau_liste(U.aps, NB_RESEAUX);
    for (int i = 0; i < NB_RESEAUX; i++)
    {
        int y = RESEAUX_Y + i * 26;
        const int h = 24;
        uint32_t sg;
        if (i < U.nb_aps)
        {
            sg = sig_texte(sig(sig(sig(U.aps[i].force / 20, U.aps[i].securite), U.aps[i].wfc), focus(W_AP, i)),
                           U.aps[i].ssid);
            ajouter(W_AP, i, 4, y, 248, h);
        }
        else
        {
            sg = sig(i, e);
        }
        if (!zone(cle(W_AP, i), sg))
            continue;
        sous(4, y, 248, h);
        if (i >= U.nb_aps)
        {
            if (i == 0)
                tx(10, y + 14, &POLICE_PETITE, C_LEGENDE,
                   e == WIFI_RECHERCHE ? "Recherche des réseaux…" : "Aucun réseau ouvert ni réglé en WFC");
            d_clip_tout();
            continue;
        }
        const point_acces_t *ap = &U.aps[i];
        bool f = focus(W_AP, i);
        d_panneau(4, y, 248, h, 4, f ? C_RELEVE : C_PANNEAU, f ? C_GRIS7 : C_RELEVE);
        if (f)
            d_cadre(4, y, 248, h, 4, C_BLANC);
        // La force : quatre barres
        int barres = ap->force > 75 ? 4 : (ap->force > 50 ? 3 : (ap->force > 25 ? 2 : (ap->force > 0 ? 1 : 0)));
        for (int b = 0; b < 4; b++)
            d_arrondi(13 + b * 4, y + 16 - b * 3, 3, 4 + b * 3, 1, b < barres ? C_TEXTE : C_CREUX);
        tx_l(36, y + 11, 160, &POLICE_TEXTE, C_TEXTE, ap->ssid);
        tx_l(36, y + 21, 160, &POLICE_PETITE, C_LEGENDE, ap->wfc ? "Réglé en WFC" : "Ouvert");
        // Le badge : ouvert, ou la protection et un cadenas
        static const char *const SECU[4] = { "OUVERT", "WEP", "WPA", "WPA2" };
        const char *sec = SECU[ap->securite & 3];
        int by = y + 7;
        if (ap->securite == 0)
        {
            int bl = d_largeur(&POLICE_CAPITALE, sec) + 8;
            d_arrondi(246 - bl, by, bl, 11, 2, melange(C_CASE, C_OK, 5));
            tx_c(246 - bl, by + 9, bl, &POLICE_CAPITALE, C_OK, sec);
        }
        else
        {
            int bl = 17 + d_largeur(&POLICE_CAPITALE, sec);
            d_arrondi(246 - bl, by, bl, 11, 2, C_CASE);
            d_icone(249 - bl, by, ICONE_CADENAS, C_SECOND);
            tx(260 - bl, by + 9, &POLICE_CAPITALE, C_SECOND, sec);
        }
        d_clip_tout();
    }
}

// Écran du haut : un afficheur. Une barre d'état d'une ligne, ce que montre
// la page du bas, et un pied (les voix, les niveaux ; les messages y passent).

// La barre d'état : lecture, tempo, position ; à droite l'horloge, le Wi-Fi,
// le MIDI et le processeur (en rouge s'il manque de marge ou que le son a
// décroché depuis peu).
static void barre_etat(void)
{
    bool joue = seq_joue();
    int tempo = seq_tempo_x10();
    uint32_t t = seq_impulsion();
    const rtp_t *r = reseau_rtp();
    int cpu = charge_totale();
    uint32_t mesure = t / (PPQN * 4) + 1, temps = (t / PPQN) % 4 + 1, pas = (t / TICKS_PAS) % 4 + 1;
    couleur_t cw = couleur_wifi(reseau_etat()), cm = r->etat == RTP_ARRET ? C_ETEINT : couleur_session(r);
    int role = seq_role();
    bool muet_vu = role == ENS_MIROIR
                   && (ensemble_etat() == ENS_E_PERDU || ens_chef_muet(ensemble(), horloge_tops64()));
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(joue, tempo), P->horloge), cw), cm), cpu),
                          joue ? (mesure << 8 | temps << 4 | pas) : 0), role << 1 | muet_vu);
    sg = sig(sig(sg, seq_horloge_recue()), audio_decrochage_recent());
    if (!zone(cle(W_DECOR, 100), sg))
        return;
    sous(0, 0, LARGEUR, 18);
    d_rect(0, 17, LARGEUR, 1, C_CASE);
    d_icone(3, 2, joue ? ICONE_LECTURE : ICONE_ARRET, joue ? C_OK : C_LEGENDE);
    int x = 19;
    x += txf(x, 14, &POLICE_TITRE, C_TEXTE, "%d,%d", tempo / 10, tempo % 10);
    x += 3 + tx(x + 3, 14, &POLICE_PETITE, C_LEGENDE, "BPM");
    if (joue)
    {
        x += 10 + txf(x + 10, 14, &POLICE_FORTE, C_TEXTE, "%lu", (unsigned long)mesure);
        txf(x, 14, &POLICE_FORTE, C_LEGENDE, ".%lu.%lu", (unsigned long)temps, (unsigned long)pas);
    }
    // À l'arrêt, ce qu'on attend : écrit après la droite, dans la place qui reste.
    const char *attente = NULL;
    couleur_t ca = C_LEGENDE;
    if (!joue && role == ENS_MEMBRE)
    {
        attente = "Attend";      // la case SUIT dit qui
    }
    else if (!joue && P->horloge && role == ENS_SEUL)
    {
        attente = seq_horloge_recue() ? "Horloge reçue" : "Attend le Mac";
        ca = seq_horloge_recue() ? C_BLEU : C_LEGENDE;
    }
    // À droite, de droite à gauche
    char c[12];
    snprintf(c, sizeof(c), "%d %%", cpu);
    int xd = 251 - tx_d(251, 13, &POLICE_PETITE, cpu > 85 || audio_decrochage_recent() ? C_ALERTE : C_SECOND, c);
    xd -= 3 + tx_d(xd - 3, 13, &POLICE_CAPITALE, C_LEGENDE, "CPU");
    xd -= 6 + 12;
    d_icone(xd, 4, ICONE_MIDI_12, cm);
    xd -= 3 + 12;
    d_icone(xd, 4, ICONE_WIFI_12, cw);
    // L'horloge suivie : la sienne, celle du Mac ; dans un ensemble, celle
    // que la DS donne (chef) ou celle qu'elle suit (membre).
    bool ext = P->horloge && role == ENS_SEUL;
    // Le miroir : sa case passe à l'alerte quand le chef se tait.
    const char *ie = role == ENS_CHEF ? "CHEF"
                     : (role == ENS_MEMBRE ? "SUIT" : (role == ENS_MIROIR ? "MIROIR" : (ext ? "EXT" : "INT")));
    couleur_t cb = muet_vu ? C_ALERTE : (role != ENS_SEUL ? C_OK : (ext ? C_BLEU : C_SECOND));
    int lb = d_largeur(&POLICE_CAPITALE, ie) + 6;
    xd -= 6 + lb;
    d_cadre(xd, 4, lb, 11, 2, cb != C_SECOND ? melange(C_CASE, cb, 6) : C_CREUX);
    tx(xd + 3, 13, &POLICE_CAPITALE, cb, ie);
    if (attente && xd - 6 > x + 10)
        tx_l(x + 10, 14, xd - 6 - (x + 10), &POLICE_PETITE, ca, attente);
    d_clip_tout();
}

static void degre_de(const accord_t *a, char *deg)
{
    deg[0] = 0;
    bool sept = QUALITES[a->qualite].n > 3;
    for (int d = 0; d < 7; d++)
    {
        accord_t x = *a;
        accord_degre(P->tonique, P->mode, d, sept, &x);
        if (x.fond == a->fond && x.qualite == a->qualite)
        {
            texte_degre(P->mode, d, sept, deg);
            return;
        }
    }
}

// La bande des accords : quatre mesures (16 temps) autour de la tête de
// lecture, aux noms entiers, et dessous la boucle entière en miniature, ce
// que montre la bande marqué d'un crochet.
static void bande_accords(uint32_t cle_zone, int y)
{
    const int h = 16, x0 = 4, L = 248;
    int total = 0;
    for (int i = 0; i < P->nb_accords; i++)
        total += P->accords[i].duree;
    if (total <= 0)
        return;
    bool joue = seq_joue();
    int courant = joue ? seq_accord() : -1;
    int choisi = U.page == PAGE_ACCORDS ? U.accord : -1;
    int fenetre = total < 16 ? total : 16;
    uint32_t tick = seq_impulsion() % (uint32_t)(total * PPQN);
    tick -= tick % TICKS_PAS;
    int debut;
    if (joue)
    {
        debut = (int)(tick / PPQN) / 16 * 16;
    }
    else
    {
        // À l'arrêt : les mesures de l'accord choisi (ou en cours)
        int k = choisi >= 0 ? choisi : seq_accord(), a0 = 0;
        for (int i = 0; i < k && i < P->nb_accords; i++)
            a0 += P->accords[i].duree;
        debut = a0 / 16 * 16;
    }
    if (fenetre < 16)
        debut = 0;
    int tete = joue ? x0 + (int)((tick - (uint32_t)debut * PPQN) * L / (uint32_t)(fenetre * PPQN)) : -1;
    uint32_t sg = sig(sig(sig(sig(sig(sig(total, courant), choisi), tete), debut), fenetre), y);
    for (int i = 0; i < P->nb_accords; i++)
    {
        const accord_t *a = &P->accords[i];
        sg = sig(sig(sig(sig(sig(sg, a->fond), a->qualite), a->duree), a->renv), a->voicing);
    }
    sg = sig(sig(sg, P->tonique), P->mode);
    if (!zone(cle_zone, sg))
        return;
    sous(0, y - 2, LARGEUR, h + 14);
    couleur_t ca = COUL[PISTE_ACCORDS];
    int acc = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        const accord_t *a = &P->accords[i];
        int da = acc, fa = acc + a->duree;
        acc = fa;
        if (fa <= debut || da >= debut + fenetre)
            continue;
        int xa = x0 + ((da > debut ? da : debut) - debut) * L / fenetre;
        int xb = x0 + ((fa < debut + fenetre ? fa : debut + fenetre) - debut) * L / fenetre;
        int bl = xb - xa - 2;
        couleur_t fond, enc, enc2;
        if (i == courant)
        {
            fond = ca;
            enc = C_FACADE;
            enc2 = melange(ca, C_FACADE, 9);
        }
        else if (i == choisi)
        {
            fond = melange(C_CASE, ca, 5);
            enc = ca;
            enc2 = C_SECOND;
        }
        else
        {
            fond = melange(C_PANNEAU, ca, 3);
            enc = ca;
            enc2 = C_SECOND;
        }
        d_arrondi(xa, y, bl, h, 3, fond);
        if (i == choisi && i != courant)
            d_cadre(xa, y, bl, h, 3, ca);
        // Le nom entier s'il tient, son degré aussi s'il reste de la place ;
        // sinon en petit, puis la fondamentale seule : jamais un nom coupé.
        char nom[24], deg[12];
        accord_nom(a, nom);
        degre_de(a, deg);
        int place = bl - 7, x = xa + 6;
        const police_t *pol = &POLICE_FORTE;
        if (d_largeur(pol, nom) > place)
            pol = &POLICE_PETITE;
        if (d_largeur(pol, nom) > place)
        {
            snprintf(nom, sizeof(nom), "%s", NOMS_NOTES[a->fond % 12]);
            deg[0] = 0;
            pol = &POLICE_FORTE;
            if (d_largeur(pol, nom) > bl - 2)
                pol = &POLICE_PETITE;
            if (d_largeur(pol, nom) > bl - 2)
                nom[0] = 0;
            x = xa + (bl - d_largeur(pol, nom)) / 2;
        }
        decoupe_t dc = d_clip_lire();
        d_clip_et(xa, y, bl, h);
        int w = tx(x, y + 12, pol, enc, nom);
        if (deg[0] && w + 4 + d_largeur(&POLICE_PETITE, deg) <= place)
            tx(x + w + 4, y + 12, &POLICE_PETITE, enc2, deg);
        d_clip_remettre(dc);
    }
    if (tete >= 0)
        d_rect(tete, y - 2, 1, h + 4, C_BLANC);
    // La boucle en miniature
    int ym = y + h + 5;
    acc = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        int xa = x0 + acc * L / total;
        acc += P->accords[i].duree;
        int xb = x0 + acc * L / total;
        d_rect(xa, ym, xb - xa - 1, 3, i == courant || i == choisi ? ca : melange(C_ECRAN, ca, 5));
    }
    int xa = x0 + debut * L / total, xb = x0 + (debut + fenetre) * L / total - 1;
    d_rect(xa, ym + 5, xb - xa, 1, C_SECOND);
    d_rect(xa, ym + 4, 1, 2, C_SECOND);
    d_rect(xb - 1, ym + 4, 1, 2, C_SECOND);
    d_clip_tout();
}

// Le titre : la pastille de la piste, son nom, puis ce qui suit (« sur »
// l'accord en cours, le préréglage) ; à droite, un détail. La zone a une
// signature en nombres (s) : les textes ne s'écrivent que pour redessiner.
static bool titre_zone(uint32_t cle_zone, uint32_t s)
{
    return zone(cle_zone, sig(sig(sig(sig(s, U.piste), *muet_de(U.piste)), P->solo), U.page));
}

static void titre_piste(const char *apres, couleur_t c_apres, const char *puce, const char *droite)
{
    bool muet = *muet_de(U.piste);
    const char *nom = U.page == PAGE_SON && P->solo && !batterie_choisie() ? "Instrument" : NOMS_PISTES[U.piste];
    sous(0, 18, LARGEUR, 19);
    int ld = droite ? d_largeur(&POLICE_PETITE, droite) : 0;
    d_arrondi(6, 24, 6, 6, 3, muet ? C_ETEINT : COUL[U.piste]);
    d_clip(0, 18, 245 - ld, 19);
    int x = 16 + tx(16, 31, &POLICE_FORTE, C_TEXTE, nom);
    if (muet)
        x += 6 + tx(x + 6, 31, &POLICE_PETITE, C_ALERTE, "coupée");
    else if (apres)
        x += 6 + tx(x + 6, 31, &POLICE_PETITE, c_apres, apres);
    if (puce && !muet)
    {
        couleur_t ca = COUL[PISTE_ACCORDS];
        int w = d_largeur(&POLICE_PETITE, puce);
        d_arrondi(x + 4, 22, w + 6, 11, 2, melange(C_ECRAN, ca, 3));
        tx(x + 7, 31, &POLICE_PETITE, ca, puce);
    }
    d_clip(0, 18, LARGEUR, 19);
    if (droite)
        tx_d(251, 31, &POLICE_PETITE, C_SECOND, droite);
    d_clip_tout();
}

// Page Pas, la batterie : les trois fûts sur les 16 pas de la page vue,
// colonne sur colonne (la hauteur d'une barre dit la vélocité ; en contour,
// une chance sous 100 %). Ce qu'on écrit en bas, fût par fût, se voit ici en
// entier : le fût choisi en clair, le pas choisi marqué, la tête de lecture
// en blanc. À gauche, un voyant par fût, allumé tant qu'il sonne, son nom
// (barré de rouge s'il est coupé) et son son.
static int x_haut(int i)
{
    return 58 + (i / 4) * 48 + (i % 4) * 12;
}

static void haut_batterie(void)
{
    const batterie_t *b = &P->batterie;
    couleur_t c = COUL[PISTE_BATTERIE];
    if (titre_zone(cle(W_DECOR, 119), sig_son_fut(sig(sig(U.fut, b->modele[U.fut]), U.pas), U.fut)))
    {
        char fut[32], droite[64];
        nom_son_fut(U.fut, fut, sizeof(fut));
        snprintf(droite, sizeof(droite), "%s · pas %d", fut, U.pas + 1);
        titre_piste(NULL, 0, NULL, droite);
    }
    // Le panneau, puis ses parts : les étiquettes des fûts, les pas
    support_debut(4, 37, 248, 100, 4, C_FACADE, C_CASE);
    if (zone(cle(W_DECOR, 122), 1))
        d_panneau(4, 37, 248, 100, 4, C_FACADE, C_CASE);
    for (int f = 0; f < NB_FUTS; f++)
    {
        const int y = 43 + f * 30;
        bool choisi = f == U.fut, coupe = fut_coupe(f), attente = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
        bool allume = !coupe && synthe_frappe_en_cours(f);
        if (!zone(cle(W_DECOR, 123 + f), sig(sig(sig(sig(sig(f, coupe), attente), allume), choisi), b->modele[f])))
            continue;
        sous(6, y - 1, 48, 28);
        if (choisi)
            d_arrondi(6, y - 1, 48, 28, 3, melange(C_FACADE, c, 3));
        if (attente)
            d_cadre(6, y - 1, 48, 28, 3, C_ATTENTE);
        d_arrondi(9, y + 4, 8, 8, 4, allume ? c : C_CREUX);
        if (allume)
            d_arrondi(11, y + 6, 4, 4, 2, C_BLANC);
        int w = tx_l(20, y + 11, 33, &POLICE_PETITE, coupe ? C_LEGENDE : (choisi ? C_TEXTE : C_SECOND), NOMS_FUTS[f]);
        if (coupe)
            d_rect(20, y + 7, w, 1, C_ROUGE);       // barré
        tx_l(9, y + 22, 44, &POLICE_PETITE, C_LEGENDE, NOMS_MODELES[f][borner(b->modele[f], 0, nb_modeles_fut(f) - 1)]);
        d_clip_tout();
    }
    int courant = seq_pas(PISTE_BATTERIE), base = debut_vue();
    uint32_t sg = sig(sig(sig(sig(sig(sig(U.fut, U.pas), courant), b->longueur), base), b->muet), b->muets);
    for (int f = 0; f < NB_FUTS; f++)
        for (int j = 0; j < NB_PAS; j++)
        {
            const pas_t *p = &b->pas[f][base + j];
            sg = sig(sig(sig(sig(sg, p->on), p->vel), p->prob), p->duree);
        }
    if (zone(cle(W_DECOR, 126), sg))
    {
        sous(55, 38, 196, 98);
        for (int k = 0; k < 4; k++)
            d_arrondi(x_haut(4 * k) - 2, 41, 48, 92, 2, k % 2 ? C_PANNEAU : C_FACADE);
        if (U.pas < b->longueur)
            d_arrondi(x_haut(U.pas - base) - 1, 41, 12, 92, 2, C_CASE);
        for (int f = 0; f < NB_FUTS; f++)
        {
            const int y = 43 + f * 30;
            d_rect(56, y + 26, 190, 1, C_CREUX);
            couleur_t col = fut_coupe(f) || b->muet ? C_CREUX : melange(C_FACADE, c, f == U.fut ? 13 : 8);
            for (int j = 0; j < NB_PAS && base + j < b->longueur; j++)
            {
                const pas_t *p = &b->pas[f][base + j];
                if (p->on)
                    barre_pas(x_haut(j), y + 2, 23, p->vel, p->prob, borner(p->duree, 1, FRAPPES_MAX), col);
            }
        }
        if (courant >= base && courant < base + NB_PAS)
        {
            int x = x_haut(courant - base) + 4;
            d_rect(x, 41, 1, 92, C_BLANC);
            d_rect(x - 1, 39, 3, 2, C_BLANC);
        }
        d_clip_tout();
    }
    support_fin();
    bande_accords(cle(W_DECOR, 121), 145);
}

// Page Pas : ce que la piste joue vraiment sur l'accord en cours, en
// piano-roll (des bandes par temps, des notes en relief).
static void haut_piste(void)
{
    if (batterie_choisie())
    {
        haut_batterie();
        return;
    }
    const piste_t *pi = piste();
    int t = U.piste;
    const accord_t *a = &P->accords[seq_accord()];
    couleur_t c = COUL[t];
    uint32_t st = sig(sig(sig(sig(sig(sig(U.pas, pi->longueur), a->fond), a->qualite), a->renv), a->voicing),
                      (uint32_t)a->octave);
    if (titre_zone(cle(W_DECOR, 119), st))
    {
        char nom[24], droite[32];
        accord_nom(a, nom);
        snprintf(droite, sizeof(droite), "Pas %d / %d", U.pas + 1, pi->longueur);
        titre_piste("sur", C_LEGENDE, nom, droite);
    }

    // La page vue, et la page d'avant pour ses notes qui y débordent : la
    // place k montre le pas base − 16 + k.
    int courant = seq_pas(t), base = debut_vue();
    uint8_t notes[2 * NB_PAS][NOTES_ACCORD_MAX];
    int nb[2 * NB_PAS], fin[2 * NB_PAS];
    int bas = 127, haut = 0, rangs[2 * NB_PAS];
    seq_rangs_arpege(t, base - NB_PAS, rangs);
    seq_rangs_arpege(t, base, rangs + NB_PAS);
    uint32_t sg = sig(sig(sig(sig(sig(sig(t, courant), U.pas), pi->longueur), pi->muet), c), base);
    sg = sig(sig(sig(sig(sig(sg, a->fond), a->qualite), a->renv), a->voicing), (uint32_t)a->octave);
    for (int k = 0; k < 2 * NB_PAS; k++)
    {
        int i = base - NB_PAS + k;
        nb[k] = 0;
        if (i < 0 || i >= pi->longueur)
            continue;
        const pas_t *s = &pi->pas[i];
        fin[k] = i + (s->duree < pi->longueur - i ? s->duree : pi->longueur - i);
        if (s->on && fin[k] > base)
            nb[k] = seq_notes_du_pas(t, i, a, rangs[k], notes[k]);
        for (int j = 0; j < nb[k]; j++)
        {
            if (notes[k][j] < bas)
                bas = notes[k][j];
            if (notes[k][j] > haut)
                haut = notes[k][j];
            sg = sig(sg, notes[k][j]);
        }
        sg = sig(sig(sig(sg, s->on), s->vel), s->duree);
    }
    if (zone(cle(W_DECOR, 120), sg))
    {
        if (haut < bas)
        {
            bas = 60;
            haut = 71;
        }
        while (haut - bas < 11)
        {
            if (bas > 0)
                bas--;
            if (haut - bas < 11 && haut < 127)
                haut++;
        }
        // 16 colonnes de 14 pixels (la page vue), une rangée par demi-ton
        // (de 1 à 8 pixels ; au-delà de 96 demi-tons, mis à l'échelle).
        const int x0 = 27, cw = 14, y0 = 39, H = 96;
        int r = haut - bas + 1;
        int hp = H / r;
        if (hp > 8)
            hp = 8;
        int total = hp >= 1 ? r * hp : H;
        int yb = y0 + (H - total) / 2;
        #define RANG_Y(n) (yb + (hp >= 1 ? (haut - (n)) * hp : (haut - (n)) * H / r))
        int hn = hp > 2 ? hp - 1 : (hp >= 1 ? hp : 1);
        sous(0, 37, LARGEUR, 100);
        d_arrondi(4, 37, 248, 100, 4, C_FACADE);
        for (int k = 0; k < 4; k += 2)
            d_rect(x0 + k * 4 * cw, y0, 4 * cw, H, C_PANNEAU);
        if (U.pas < pi->longueur)
            d_rect(x0 + (U.pas - base) * cw, y0, cw, H, C_CASE);
        // Une étiquette par octave, ou une sur deux si elles sont serrées
        int px_octave = hp >= 1 ? 12 * hp : 12 * H / r;
        int pas_octave = px_octave < 10 ? 24 : 12;
        for (int n = bas; n <= haut; n++)
        {
            if (n % 12 != 0)
                continue;
            int y = RANG_Y(n);
            d_rect(x0, y + hn - 1 + (hp > 2), NB_PAS * cw, 1, C_RELEVE);
            if (n % pas_octave == 0)
            {
                char e[8];
                texte_note(n, e);
                d_clip(4, y0 - 2, x0 - 4, H + 4);
                tx_d(24, y + hn, &POLICE_PETITE, C_LEGENDE, e);
                d_clip(0, 37, LARGEUR, 100);
            }
        }
        // Les notes, coupées au bord de la page (une note de la page d'avant
        // y entre par la gauche)
        d_clip(x0, 37, NB_PAS * cw, 100);
        for (int k = 0; k < 2 * NB_PAS; k++)
        {
            int i = base - NB_PAS + k, x = x0 + (i - base) * cw;
            if (!nb[k])
                continue;
            const pas_t *s = &pi->pas[i];
            int d = fin[k] - i;
            couleur_t note = pi->muet ? C_CREUX : melange(C_PANNEAU, c, teinte_velocite(s->vel));
            for (int j = 0; j < nb[k]; j++)
            {
                int y = RANG_Y(notes[k][j]);
                d_arrondi(x + 1, y, d * cw - 2, hn, 2, note);
                if (hn >= 3 && !pi->muet)
                    d_rect(x + 3, y, d * cw - 6, 1, melange(note, C_BLANC, 6));
            }
        }
        d_clip(0, 37, LARGEUR, 100);
        if (pi->longueur < base + NB_PAS)
            d_rect(x0 + (pi->longueur - base) * cw, y0, (base + NB_PAS - pi->longueur) * cw, H, C_FACADE);
        if (courant >= base && courant < base + NB_PAS)
        {
            int x = x0 + (courant - base) * cw;
            d_rect(x, y0, 1, H, C_BLANC);
            d_rect(x - 1, y0 - 2, 3, 2, C_BLANC);
        }
        d_clip_tout();
        #undef RANG_Y
    }
    bande_accords(cle(W_DECOR, 121), 141);
}

// Page Accords : l'accord choisi en détail, et les suites courantes.
static const int8_t SUITES[7][4] =
{
    { 3, 4, 5, 1 },     // I    → IV, V, vi, ii
    { 4, 6, 0, 3 },     // ii   → V, vii, I, IV
    { 5, 3, 1, 0 },     // iii  → vi, IV, ii, I
    { 4, 0, 1, 5 },     // IV   → V, I, ii, vi
    { 0, 5, 3, 2 },     // V    → I, vi, IV, iii
    { 3, 1, 4, 0 },     // vi   → IV, ii, V, I
    { 0, 2, 5, 4 },     // vii  → I, iii, vi, V
};

static const char *const INTERVALLES[12] =
{
    "R", "b9", "9", "3m", "3", "4", "b5", "5", "#5", "6", "7", "7M"
};

static const char *const NOMS_INTERVALLES[12] =
{
    "fondamentale", "neuvième mineure", "neuvième", "tierce mineure", "tierce", "quarte", "quinte diminuée",
    "quinte", "quinte augmentée", "sixte", "septième", "septième majeure"
};

// L'accord que montre l'écran du haut : à l'arrêt, l'accord choisi ; en
// lecture, celui qu'on entend, sauf un accord qu'on vient de toucher ou de
// régler, montré jusqu'à ce que l'accord change.
static int accord_du_haut(void)
{
    const accord_t *a = accord_choisi();
    uint32_t vu = sig(sig(sig(sig(sig(sig(U.accord, a->fond), a->qualite), a->renv), a->voicing),
                          (uint32_t)a->octave), a->duree);
    int joue = seq_joue() ? borner(seq_accord(), 0, P->nb_accords - 1) : -1;
    if (joue != U.accord_joue)
        U.accord_montre = false;
    else if (vu != U.accord_vu)
        U.accord_montre = true;
    U.accord_joue = joue;
    U.accord_vu = vu;
    return joue < 0 || U.accord_montre ? U.accord : joue;
}

static void haut_accords(void)
{
    const int ia = accord_du_haut();
    const accord_t *a = &P->accords[ia];
    couleur_t ca = COUL[PISTE_ACCORDS];
    uint8_t notes[NOTES_ACCORD_MAX];
    int n = accord_notes(a, notes);
    uint32_t sg = sig(sig(sig(sig(sig(sig(ia, a->fond), a->qualite), a->renv), a->voicing), a->octave), a->duree);
    sg = sig(sig(sig(sig(sg, P->nb_accords), P->tonique), P->mode), P->septiemes);
    if (zone(cle(W_DECOR, 130), sg))
    {
        sous(0, 18, LARGEUR, 127);
        char nom[24], deg[12];
        accord_nom(a, nom);
        degre_de(a, deg);
        int w = tx(6, 48, &POLICE_GRANDE, ca, nom);
        if (deg[0])
            tx(12 + w, 48, &POLICE_TITRE, C_LEGENDE, deg);
        char t[40];
        snprintf(t, sizeof(t), "ACCORD %d / %d", ia + 1, P->nb_accords);
        tx_d(251, 31, &POLICE_CAPITALE, C_LEGENDE, t);
        char m[32];
        if (a->duree % 4 == 0)
            snprintf(m, sizeof(m), "temps · %d mesure%s", a->duree / 4, a->duree > 4 ? "s" : "");
        else
            strcpy(m, "temps");
        int lm = tx_d(251, 45, &POLICE_PETITE, C_SECOND, m);
        char nb[8];
        snprintf(nb, sizeof(nb), "%d", a->duree);
        tx_d(248 - lm, 45, &POLICE_FORTE, C_TEXTE, nb);

        // Les intervalles, de la basse à l'aigu (une fois chacun), et leurs noms
        int x = 6, vus = 0;
        char mots[96] = "";
        for (int i = 0; i < n; i++)
        {
            int iv = ((notes[i] - a->fond) % 12 + 12) % 12;
            if (vus >> iv & 1)
                continue;
            vus |= 1 << iv;
            int l = d_largeur(&POLICE_FORTE, INTERVALLES[iv]) + 8;
            if (x + l > 250)
                break;
            d_arrondi(x, 53, l, 12, 3, iv == 0 ? ca : C_CASE);
            tx(x + 4, 63, &POLICE_FORTE, iv == 0 ? C_FACADE : C_TEXTE, INTERVALLES[iv]);
            x += l + 3;
            if (mots[0])
                strcat(mots, ", ");
            if (strlen(mots) + strlen(NOMS_INTERVALLES[iv]) < sizeof(mots) - 1)
                strcat(mots, NOMS_INTERVALLES[iv]);
        }
        if (x + 3 + d_largeur(&POLICE_PETITE, mots) <= 251)
            tx(x + 3, 62, &POLICE_PETITE, C_LEGENDE, mots);

        // Le voicing sur trois octaves, touches en relief ; à gauche, la note
        // de la première (le clavier part de l'octave de la plus grave)
        int base = (notes[0] / 12) * 12;
        char oct[8];
        texte_note(base, oct);
        tx_d(17, 105, &POLICE_PETITE, C_LEGENDE, oct);
        for (int k = 0; k < 21; k++)
        {
            int m_ = base + 12 * (k / 7) + BLANCHES[k % 7];
            bool dans = false, racine = false;
            for (int i = 0; i < n; i++)
                if (notes[i] == m_)
                    dans = true, racine = m_ % 12 == a->fond;
            couleur_t face = racine ? ca : (dans ? melange(C_IVOIRE, ca, 9) : C_IVOIRE);
            couleur_t ombre = racine ? melange(ca, C_FACADE, 4) : (dans ? melange(face, C_FACADE, 3) : C_IVOIRE_OMBRE);
            touche_relief(20 + k * 11, 69, 10, 38, 2, face, ombre, 4);
        }
        for (int k = 1; k < 21; k++)
        {
            if (k % 7 == 0 || k % 7 == 3)
                continue;
            int m_ = base + 12 * ((k - 1) / 7) + BLANCHES[(k - 1) % 7] + 1;
            bool dans = false, racine = false;
            for (int i = 0; i < n; i++)
                if (notes[i] == m_)
                    dans = true, racine = m_ % 12 == a->fond;
            int bx = 20 + k * 11 - 4;
            couleur_t face = racine ? ca : (dans ? melange(C_PANNEAU, ca, 10) : C_PANNEAU);
            d_arrondi(bx, 69, 7, 24, 2, face);
            d_rect(bx + 1, 90, 5, 2, racine || dans ? melange(face, C_FACADE, 4) : C_GRIS7);
        }

        // Les suites courantes, d'après le degré de l'accord dans la tonalité
        int degre = -1;
        for (int dd = 0; dd < 7; dd++)
        {
            accord_t x_a = *a;
            accord_degre(P->tonique, P->mode, dd, false, &x_a);
            if (x_a.fond == a->fond)
                degre = dd;
        }
        static const int8_t PAR_DEFAUT[4] = { 0, 3, 4, 5 };
        const int8_t *suites = degre >= 0 ? SUITES[degre] : PAR_DEFAUT;
        tx(6, 120, &POLICE_CAPITALE, C_LEGENDE, degre >= 0 ? "ENSUITE, SOUVENT" : "ACCORDS DE LA TONALITÉ");
        for (int i = 0; i < 4; i++)
        {
            accord_t x_a = *a;
            accord_degre(P->tonique, P->mode, suites[i], P->septiemes, &x_a);
            char nn[16], dg[12];
            snprintf(nn, sizeof(nn), "%s%s", NOMS_NOTES[x_a.fond], QUALITES[x_a.qualite].nom);
            texte_degre(P->mode, suites[i], P->septiemes, dg);
            int cx = 4 + i * 62;
            d_panneau(cx, 124, 60, 18, 4, C_PANNEAU, C_RELEVE);
            decoupe_t dc = d_clip_lire();
            d_clip_et(cx, 124, 60, 18);
            int wn = tx(cx + 6, 137, &POLICE_FORTE, C_TEXTE, nn);
            if (wn + 4 + d_largeur(&POLICE_PETITE, dg) <= 51)
                tx(cx + 10 + wn, 137, &POLICE_PETITE, C_LEGENDE, dg);
            d_clip_remettre(dc);
        }
        d_clip_tout();
    }
    bande_accords(cle(W_DECOR, 131), 147);
}

// Page Son : quatre panneaux (oscillateurs, filtre, enveloppes, LFO) ;
// celui du groupe choisi en bas est éclairé de la couleur de la piste.

// Un panneau de l'afficheur : sa légende en capitales, un détail à droite.
static void panneau_haut(int x, int y, int l, int h, const char *legende, const char *droite, bool eclaire,
                         couleur_t c)
{
    sous(x, y, l, h);
    d_panneau(x, y, l, h, 4, C_FACADE, C_CASE);
    if (eclaire)
        d_cadre(x, y, l, h, 4, melange(C_FACADE, c, 7));
    tx(x + 6, y + 11, &POLICE_CAPITALE, eclaire ? c : C_LEGENDE, legende);
    if (droite && droite[0])
        tx_d(x + l - 6, y + 11, &POLICE_PETITE, C_SECOND, droite);
}

// Un trait d'un pixel et demi : le même, doublé à côté.
static void trait(int x0, int y0, int x1, int y1, couleur_t c)
{
    d_ligne(x0, y0, x1, y1, c);
    if (abs(x1 - x0) >= abs(y1 - y0))
        d_ligne(x0, y0 + 1, x1, y1 + 1, c);
    else
        d_ligne(x0 + 1, y0, x1 + 1, y1, c);
}

// La forme d'un oscillateur, sur « cycles » périodes, dans 45 × 19 : un
// bord vertical (scie, carré) est le trait d'un pixel à l'autre. « haut » : la part
// haute d'un carré, sur 256.
static void forme_osc(int x, int y, int forme, int cycles, int haut, couleur_t c)
{
    const int l = 45, h = 19;
    int px = 0, py = 0;
    uint32_t hasard = 777;
    for (int i = 0; i <= l; i++)
    {
        int ph = (i * cycles * 256 / l) & 255, v;        // la phase, de 0 à 255 ; v de 0 (bas) à h
        if (i == l)
            ph = 255;
        switch (forme)
        {
            case 0: v = ph * h / 255; break;                                        // scie
            case 1: v = ph < haut ? h : 0; break;                                   // carré
            case 2: v = ph < 128 ? ph * h / 127 : (255 - ph) * h / 128; break;      // triangle
            case 3: v = (int)(h / 2.0f + h / 2.0f * sinf(ph * 6.2831853f / 256.0f) + 0.5f); break;
            default: v = (int)(hasard_suivant(&hasard) % (uint32_t)(h + 1)); break;
        }
        int nx = x + i, ny = y + h - v;
        if (i)
            trait(px, py, nx, ny, c);
        px = nx;
        py = ny;
    }
}

// Une enveloppe dans « l » colonnes de « hauteur » pixels : le haut de chacune, de 0 (en
// bas) à « hauteur » ; −1 passé la fin du relâchement. Sa forme est celle qu'on entend :
// l'attaque droite, la tenue, le déclin et le relâchement qui s'aplatissent, sa courbe
// par-dessus. Les temps ne sont pas à l'échelle : chacun a sa largeur, de 4 à 24.
static void tracer_enveloppe(const uint8_t *p, const uint8_t cases[8], int l, int hauteur, int8_t *haut)
{
    // e^(−3 u), ramenée de 1 à 0, en seize pas
    static const uint8_t CHUTE[17] = { 255, 206, 166, 132, 104, 81, 62, 47, 34, 25, 17, 11, 8, 5, 3, 1, 0 };
    const int maintien = p[cases[2]] * 255 / 127, tenue = p[cases[4]], courbe = p[cases[5]] - 64;
    const int fin[5] = { 4 + p[cases[0]] * 20 / 127, tenue ? 2 + tenue * 14 / 127 : 0, 4 + p[cases[1]] * 20 / 127, 16,
                         4 + p[cases[3]] * 20 / 127 };
    int x = 0;
    for (int e = 0; e < 5; e++)
        for (int i = 0; i < fin[e] && x < l; i++, x++)
        {
            const int u = i * 16 * 256 / fin[e], k = u >> 8;
            const int chute = CHUTE[k] + (((CHUTE[k + 1] - CHUTE[k]) * (u & 255)) >> 8);
            int v = 255;
            if (e == 0)
                v = i * 255 / fin[0];
            else if (e == 2)
                v = maintien + (255 - maintien) * chute / 255;
            else if (e == 3)
                v = maintien;
            else if (e == 4)
                v = maintien * chute / 255;
            v += v * (255 - v) / 255 * courbe / 64;
            haut[x] = (int8_t)((v * hauteur + 127) / 255);
        }
    if (x < l)
        haut[x++] = 0;
    for (; x < l; x++)
        haut[x] = -1;
}

// log2 à un centième près, d'après les bits du flottant.
static float log2_approche(float x)
{
    union { float f; uint32_t u; } v = { x };
    float e = (float)((int)((v.u >> 23) & 255) - 128);
    v.u = (v.u & 0x007FFFFFu) | 0x3F800000u;
    float m = v.f;
    return e + (-0.34484843f * m + 2.02466578f) * m - 0.67487759f;
}

// « 552Hz » : le nombre et l'unité (« 1,2k » : « kHz »).
static void separer_hz(const char *t, char *nombre, char *unite)
{
    int i = 0;
    while (t[i] && ((t[i] >= '0' && t[i] <= '9') || t[i] == ','))
    {
        nombre[i] = t[i];
        i++;
    }
    nombre[i] = 0;
    strcpy(unite, !strcmp(t + i, "k") ? "kHz" : t + i);
}

// Une valeur et son unité, sur une ligne de base.
static int valeur_unite(int x, int yb, const char *v, const char *u)
{
    int w = tx(x, yb, &POLICE_FORTE, C_TEXTE, v);
    if (u[0])
        w += 2 + tx(x + w + 2, yb, &POLICE_PETITE, C_SECOND, u);
    return w;
}

static void haut_son_osc(const uint8_t *p, couleur_t c, bool eclaire)
{
    uint32_t sg = sig(sig(c, eclaire), 1);
    for (int i = P_FORME1; i <= P_JEU; i++)
        sg = sig(sg, p[i]);
    sg = sig(sig(sig(sg, p[P_MODE]), p[P_FM]), p[P_MIX]);
    if (!zone(cle(W_DECOR, 142), sg))
        return;
    char droite[16];
    switch (p[P_MODE])
    {
        case MODE_MIX: snprintf(droite, sizeof(droite), "Mix %d", p[P_MIX]); break;
        case MODE_SYNC: strcpy(droite, "Sync"); break;
        case MODE_FM: snprintf(droite, sizeof(droite), "FM %d", p[P_FM]); break;
        default: strcpy(droite, "Anneau"); break;
    }
    const int x = 4, y = 37;
    panneau_haut(x, y, 122, 68, "OSCILLATEURS", droite, eclaire, c);
    int dt = p[P_DEMITONS] - 24;
    int cycles2 = (int)(2.0f * exp2f(dt / 12.0f) + 0.5f);
    cycles2 = borner(cycles2, 1, 8);
    for (int k = 0; k < 2; k++)
    {
        int bx = x + 6 + k * 57;
        d_arrondi(bx, y + 17, 53, 31, 3, C_ECRAN);
        decoupe_t dc = d_clip_lire();
        d_clip_et(bx, y + 17, 53, 31);
        // (En FM, le premier est toujours un sinus : la porteuse.)
        forme_osc(bx + 4, y + 23, k ? p[P_FORME2] : (p[P_MODE] == MODE_FM ? 3 : p[P_FORME1]), k ? cycles2 : 2,
                  128 - p[P_LARGEUR] * 115 / 127, k ? melange(C_FACADE, c, 9) : c);
        d_clip_remettre(dc);
        char nom[12], detail[12] = "";
        synthe_texte_valeur(k ? P_FORME2 : P_FORME1, p[k ? P_FORME2 : P_FORME1], nom);
        if (k && p[P_DEMITONS] != 24)
            synthe_texte_valeur(P_DEMITONS, p[P_DEMITONS], detail);
        else if (k && p[P_DESACCORD] != 50)
            synthe_texte_valeur(P_DESACCORD, p[P_DESACCORD], detail);
        int w = tx(bx, y + 60, &POLICE_PETITE, C_TEXTE, nom);
        if (detail[0])
            tx(bx + w + 3, y + 60, &POLICE_PETITE, C_LEGENDE, detail);
    }
    d_clip_tout();
}

// Une piste à sample : l'onde de sa zone du milieu, le trait où commence la
// boucle, ses zones et leurs racines, son poids. S'il manque, pourquoi.
static void haut_son_sample(const uint8_t *p, couleur_t c, bool eclaire)
{
    const sample_vu_t *v = sample_vu();
    const bool sans_tete = p[P_MIX] == DEPART_BOUCLE && v->boucle;
    uint32_t sg = sig(sig(sig(sig(c, eclaire), 5), v->etat), v->zones);
    sg = sig(sig(sig(sig(sig(sg, v->grave), v->aigu), v->debut), v->ko), sans_tete);
    for (int i = 0; i < ONDE_L; i++)
        sg = sig(sg, v->onde[i]);
    if (!zone(cle(W_DECOR, 142), sg))
        return;
    char droite[24] = "", t[16];
    if (v->zones)
    {
        char n1[8], n2[8];
        texte_note(v->grave, n1);
        texte_note(v->aigu, n2);
        snprintf(droite, sizeof(droite), v->zones > 1 ? "%s – %s" : "%s", n1, n2);
    }
    const int x = 4, y = 37, ym = y + 32;
    panneau_haut(x, y, 122, 68, "SAMPLE", droite, eclaire, c);
    if (v->ko)
        tx_d(x + 116, y + 63, &POLICE_PETITE, C_LEGENDE, texte_ko(v->ko, t));
    if (v->etat != SAMPLE_PRET)
    {
        tx_c(x, y + 32, 122, &POLICE_TEXTE, C_ALERTE, v->etat == SAMPLE_LOURD ? "Trop lourd"
                                                       : v->etat == SAMPLE_ILLISIBLE ? "Illisible" : "Absent de la carte");
        tx_c(x, y + 45, 122, &POLICE_PETITE, C_LEGENDE, "Les oscillateurs jouent");
        d_clip_tout();
        return;
    }
    // La tête en sombre quand les notes partent de la boucle
    for (int i = 0; i < ONDE_L; i++)
        d_rect(x + 6 + i * 2, ym - v->onde[i], 1, 2 * v->onde[i] + 1,
               sans_tete && i < v->debut ? melange(C_FACADE, c, 5) : c);
    if (v->debut && v->debut < ONDE_L)
        for (int yy = y + 17; yy < y + 48; yy += 4)
            d_rect(x + 6 + v->debut * 2, yy, 1, 2, C_SECOND);
    snprintf(t, sizeof(t), "%d", v->zones);
    valeur_unite(x + 6, y + 63, t, v->zones > 1 ? "zones" : "zone");
    d_clip_tout();
}

static void haut_son_filtre(const uint8_t *p, couleur_t c, bool eclaire)
{
    uint32_t sg = sig(sig(sig(sig(sig(c, eclaire), p[P_FILTRE]), p[P_COUPURE]), p[P_RESO]), 2);
    if (!zone(cle(W_DECOR, 143), sg))
        return;
    static const char *const TYPES[5] = { "Passe-bas", "Passe-bande", "Passe-haut", "Passe-bas 24", "Coupe-bande" };
    const int type = borner(p[P_FILTRE], 0, 4);
    const int x = 130, y = 37;
    panneau_haut(x, y, 122, 68, "FILTRE", TYPES[type], eclaire, c);
    // La réponse en fréquence, de 20 Hz à 16 kHz, de +18 à −30 dB. En
    // flottants simples, sans pow ni log par point (la DS les émule) : les
    // fréquences se suivent d'un même rapport, et le log est approché.
    const int gx = x + 6, L = 110, gy = y + 17, H = 31;
    float note = 20.0f + p[P_COUPURE] * 112.0f / 127.0f;
    float fc = 440.0f * exp2f((note - 69.0f) / 12.0f);
    if (fc > 0.45f * FREQ_ECH)
        fc = 0.45f * FREQ_ECH;
    float k = 2.0f - p[P_RESO] * 1.92f / 127.0f;
    if (type == 3)
        k = sqrtf(k);       // deux de suite (cuire, synthe.c)
    d_rect(gx, gy + 18 * H / 47, L, 1, C_CASE);
    int xc = gx + (int)(log2_approche(fc / 20.0f) / 9.643856f * (L - 1));   // log2(800)
    d_rect(xc, gy, 1, H, C_CREUX);
    couleur_t aire = melange(C_FACADE, c, 3);
    int py = -1;
    const float rapport = 1.0634495f;      // 800^(1/109)
    float wv = 20.0f / fc;
    for (int i = 0; i < L; i++, wv *= rapport)
    {
        float w2 = wv * wv, re = 1.0f - w2, im = k * wv;
        float den = re * re + im * im;
        float m2 = type == 1 ? w2 / den : (type == 2 ? w2 * w2 / den : (type == 4 ? re * re / den : 1.0f / den));
        if (type == 3)
            m2 *= m2;
        float db = 3.0103f * log2_approche(m2 + 1e-12f);
        int yy = gy + (int)((18.0f - db) * H / 47.0f);
        yy = borner(yy, gy, gy + H - 1);
        d_rect(gx + i, yy, 1, gy + H - yy, aire);
        if (py >= 0)
            trait(gx + i - 1, py, gx + i, yy, c);
        py = yy;
    }
    char fc_txt[12], nombre[12], unite[8], reso[16];
    synthe_texte_valeur(P_COUPURE, p[P_COUPURE], fc_txt);
    separer_hz(fc_txt, nombre, unite);
    valeur_unite(x + 6, y + 63, nombre, unite);
    snprintf(reso, sizeof(reso), "Réso %d", p[P_RESO]);
    tx_d(x + 116, y + 63, &POLICE_PETITE, C_LEGENDE, reso);
    d_clip_tout();
}

// Les trois enveloppes : celle de la sous-page choisie pleine, dans la couleur de la
// piste ; derrière, en sombre, les autres que le son entend.
static void haut_son_env(const uint8_t *p, couleur_t c, bool eclaire)
{
    const int choisie = sous_page_de(GROUPE_ENV);
    uint32_t sg = sig(sig(sig(c, eclaire), 3), choisie);
    for (int e = 0; e < 3; e++)
        for (int k = 0; k < 8; k++)
            sg = sig(sg, p[SOUS_PAGES[GROUPE_ENV][e].p[k]]);
    sg = sig(sig(sg, sous_page_sert(GROUPE_ENV, 1)), sous_page_sert(GROUPE_ENV, 2));
    const char *nom = nom_sous_page(GROUPE_ENV, choisie);
    if (!zone(cle(W_DECOR, 144), sig_texte(sg, nom)))
        return;
    enum { L = 110, H = 40 };
    const int x = 4, y = 108, x0 = x + 6, bas = y + 60;
    panneau_haut(x, y, 122, 68, "ENVELOPPES", nom, eclaire, c);
    d_rect(x0, bas, L, 1, C_CASE);
    int8_t haut[L];
    // L'aire de la choisie d'abord, puis les traits des autres, et le sien par-dessus.
    for (int tour = 0; tour < 4; tour++)
    {
        const int e = tour == 0 || tour == 3 ? choisie : (tour - 1 >= choisie ? tour : tour - 1);
        if (e != choisie && !sous_page_sert(GROUPE_ENV, e))
            continue;
        tracer_enveloppe(p, SOUS_PAGES[GROUPE_ENV][e].p, L, H, haut);
        if (!tour)
            for (int i = 0; i < L && haut[i] >= 0; i++)
                d_rect(x0 + i, bas - haut[i], 1, haut[i], melange(C_FACADE, c, 3));
        else
            for (int i = 1; i < L && haut[i] >= 0; i++)
                trait(x0 + i - 1, bas - haut[i - 1], x0 + i, bas - haut[i], e == choisie ? c : melange(C_FACADE, c, 7));
    }
    d_clip_tout();
}

// Une forme de LFO à une place de son tour (0 à 255), de −a à a, comme au synthé
// (lfo_suivant) ; « tour » : lequel, pour les deux formes au hasard.
static int forme_lfo(int forme, int ph, int tour, int a)
{
    static const int8_t HASARD[4] = { -70, 95, 20, -110 };      // sur 127
    switch (forme)
    {
        case 0: return ph < 128 ? a - ph * 2 * a / 128 : -a + (ph - 128) * 2 * a / 128;
        case 1: return ph < 128 ? a : -a;
        case 2: return a - ph * 2 * a / 256;
        case 3: return HASARD[tour & 3] * a / 127;
        case 5: return -a + ph * 2 * a / 256;
        case 6:
        {
            const int de = HASARD[tour & 3], vers = HASARD[(tour + 1) & 3], d = ph * ph / 256 * (768 - 2 * ph) / 256;
            return (de + (vers - de) * d / 256) * a / 127;
        }
        case 7:
        {
            const int r = 256 - ph;
            return a - 2 * a * (r * r / 256 * r / 256) / 256;
        }
        default: return (int)(a * sinf(ph * 6.2831853f / 256.0f));
    }
}

// Le LFO choisi : sa forme sur deux tours (quatre au hasard), qui s'ouvre s'il entre en
// fondu, et ce qu'il mène ; derrière, en sombre, l'autre s'il mène quelque chose.
static void haut_son_lfo(const uint8_t *p, couleur_t c, bool eclaire)
{
    const int choisi = sous_page_de(GROUPE_LFO);
    const bool autre = sous_page_sert(GROUPE_LFO, !choisi);
    uint32_t sg = sig(sig(sig(sig(c, eclaire), 4), choisi), autre);
    for (int e = 0; e < 2; e++)
        for (int k = 0; k < 8; k++)
            sg = sig(sg, p[SOUS_PAGES[GROUPE_LFO][e].p[k]]);
    const uint8_t *lui = SOUS_PAGES[GROUPE_LFO][choisi].p;
    const char *timbre = nom_reglage(lui[7]);
    if (!zone(cle(W_DECOR, 145), sig_texte(sg, timbre)))
        return;
    char forme[16], vit[16], droite[40];
    synthe_texte_valeur(lui[0], p[lui[0]], forme);
    const int allure = p[lui[2]] ? lui[2] : lui[1];     // calé au tempo, ou à sa vitesse
    synthe_texte_valeur(allure, p[allure], vit);
    snprintf(droite, sizeof(droite), "%s · %s", forme, vit);
    const int x = 130, y = 108;
    panneau_haut(x, y, 122, 68, nom_sous_page(GROUPE_LFO, choisi), droite, eclaire, c);
    const int x0 = x + 6, L = 110, ym = y + 26, A = 9;
    d_rect(x0, ym, L, 1, C_CASE);
    for (int passe = autre ? 0 : 1; passe < 2; passe++)
    {
        const uint8_t *q = SOUS_PAGES[GROUPE_LFO][passe ? choisi : !choisi].p;
        const int f = p[q[0]], tours = f == 3 || f == 6 ? 4 : 2;
        const bool fondu = p[q[3]] > 1;
        int py = 0;
        for (int i = 0; i <= L; i++)
        {
            const int t = i * tours * 256 / L;
            int v = forme_lfo(f, i == L ? 255 : t & 255, i == L ? tours - 1 : t >> 8, A);
            if (fondu)
                v = v * i / L;
            const int yy = ym - v;
            if (i)
                trait(x0 + i - 1, py, x0 + i, yy, passe ? c : melange(C_FACADE, c, 6));
            py = yy;
        }
    }
    // Ce qu'il mène, et de combien
    static const char *const NOMS[4] = { "Haut.", "Filtre", "Vol.", NULL };
    for (int k = 0; k < 4; k++)
    {
        const int v = p[lui[4 + k]], xk = x + 6 + k * 28;
        tx(xk, y + 50, &POLICE_PETITE, v ? C_SECOND : C_LEGENDE, NOMS[k] ? NOMS[k] : (!strcmp(timbre, "Largeur") ? "Larg." : timbre));
        txf(xk, y + 63, &POLICE_FORTE, v ? C_TEXTE : C_LEGENDE, "%d", v);
    }
    d_clip_tout();
}

// Page Son, la batterie : la forme du son calculé du fût choisi, sur toute
// sa durée ; ses sons ; ses cinq valeurs, celle du curseur en bas éclairée.
static void haut_son_batterie(void)
{
    const batterie_t *b = &P->batterie;
    const uint8_t *son = b->son[U.fut];
    int modele = b->modele[U.fut];
    couleur_t c = COUL[PISTE_BATTERIE];
    if (titre_zone(cle(W_DECOR, 140), sig_son_fut(sig(U.fut, modele), U.fut)))
    {
        char droite[64], fut[32], note[8];
        nom_son_fut(U.fut, fut, sizeof(fut));
        texte_note(NOTES_FUTS[U.fut], note);
        snprintf(droite, sizeof(droite), "%s · MIDI %s", fut, note);
        titre_piste(NULL, 0, NULL, droite);
    }
    // Un fût qui joue son sample : le fragment des fûts peut dessiner le
    // reste à la place de la forme et des sons du modèle (ui_futs.h).
    if (futs_haut(c))
        return;
    int n;
    const int16_t *t = synthe_son_batterie(U.fut, &n);
    uint32_t sg = sig(sig(sig(sig(U.fut, n), modele), b->muet), c);
    for (int k = 0; k < NB_SONS_FUT; k++)
        sg = sig(sg, son[k]);
    if (zone(cle(W_DECOR, 141), sg))
    {
        const int x = 4, y = 37, x0 = x + 6, L = 236, ym = y + 42, A = 28;
        sous(x, y, 248, 86);
        d_panneau(x, y, 248, 86, 4, C_FACADE, C_CASE);
        tx(x + 6, y + 11, &POLICE_CAPITALE, C_LEGENDE, "FORME DU SON");
        d_rect(x0, ym, L, 1, C_CASE);
        // Le plus grand écart de chaque colonne, et l'enveloppe : la plus
        // grande crête d'ici à la fin, adoucie.
        static int8_t crete[236];
        couleur_t aire = melange(C_FACADE, c, 10);
        for (int i = 0; i < L; i++)
        {
            int a = i * n / L, z = (i + 1) * n / L;
            int bas = 0, haut = 0;
            for (int j = a; j < z; j++)
            {
                if (t[j] < bas)
                    bas = t[j];
                if (t[j] > haut)
                    haut = t[j];
            }
            int yh = ym - haut * A / 32768, yb = ym - bas * A / 32768;
            d_rect(x0 + i, yh, 1, yb - yh + 1, aire);
            crete[i] = (int8_t)((haut > -bas ? haut : -bas) * A / 32768);
        }
        int maxi = 0;
        for (int i = L - 1; i >= 0; i--)
        {
            if (crete[i] > maxi)
                maxi = crete[i];
            crete[i] = (int8_t)maxi;
        }
        int py = 0;
        for (int i = 0; i < L && n > 0; i++)
        {
            int somme = 0, k = 0;
            for (int j = i - 3; j <= i + 3; j++)
                if (j >= 0 && j < L)
                {
                    somme += crete[j];
                    k++;
                }
            int yy = ym - somme / k;
            if (i)
                d_ligne(x0 + i - 1, py, x0 + i, yy, c);
            py = yy;
        }
        // L'échelle du temps
        int ms = (int)((int64_t)n * 1000 / FREQ_ECH);
        for (int k = 0; k < 3; k++)
            d_rect(x0 + k * 118, y + 73, 1, 3, C_CREUX);
        tx(x0, y + 82, &POLICE_PETITE, C_LEGENDE, "0");
        txf(x0 + 118, y + 82, &POLICE_PETITE, C_LEGENDE, "%d ms", ms / 2);
        char fin[16];
        snprintf(fin, sizeof(fin), "%d ms", ms);
        tx_d(x + 242, y + 82, &POLICE_PETITE, C_LEGENDE, fin);
        d_clip_tout();
    }
    // Ses sons sur 210 de large : le choisi, éclairé, et ses voisins
    if (zone(cle(W_DECOR, 147), sig(U.fut, modele)))
    {
        sous(0, 124, LARGEUR, 20);
        tx(6, 138, &POLICE_CAPITALE, C_LEGENDE, "SONS");
        const int vus = 4, l = 51, de = borner(modele - 1, 0, nb_modeles_fut(U.fut) - vus);
        for (int m = de; m < de + vus; m++)
        {
            bool sel = m == modele;
            int x = 40 + (m - de) * (l + 2);
            d_arrondi(x, 127, l, 15, 3, sel ? melange(C_FACADE, c, 4) : C_FACADE);
            d_cadre(x, 127, l, 15, 3, sel ? c : C_CASE);
            tx_c(x, 138, l, &POLICE_PETITE, sel ? C_TEXTE : C_SECOND, NOMS_MODELES[U.fut][m]);
        }
        d_clip_tout();
    }
    // Ses valeurs : Accord, Déclin, Timbre, Volume, Écho ; celle que règle
    // le curseur en bas est éclairée.
    int eclaire = -1;
    for (int k = 0; k < 3; k++)
        if (U.focus_haut == cle(W_CHAMP, F_SON + k))
            eclaire = k;
    if (U.focus_haut == cle(W_CHAMP, F_F_VOLUME + U.fut))
        eclaire = 3;
    if (U.focus_haut == cle(W_CHAMP, F_F_ECHO + U.fut))
        eclaire = 4;
    uint32_t sr = sig(sig(sig(sig(U.fut, modele), b->echo[U.fut]), eclaire), 5);
    for (int k = 0; k < NB_SONS_FUT; k++)
        sr = sig(sr, son[k]);
    if (zone(cle(W_DECOR, 146), sr))
    {
        static const char *const NOMS[5] = { "ACCORD", "DÉCLIN", "TIMBRE", "VOLUME", "ÉCHO" };
        sous(0, 146, LARGEUR, 30);
        for (int k = 0; k < 5; k++)
        {
            int x = 4 + k * 50;
            char v[16];
            if (k < NB_SONS_FUT)
                batterie_texte(U.fut, modele, k, son[k], v);
            else
                sprintf(v, "%d", b->echo[U.fut]);
            const char *u = separer_unite(v);
            d_panneau(x, 147, 48, 27, 4, C_FACADE, C_CASE);
            if (k == eclaire)
                d_cadre(x, 147, 48, 27, 4, melange(C_FACADE, c, 7));
            tx(x + 5, 157, &POLICE_CAPITALE, k == eclaire ? c : C_LEGENDE, NOMS[k]);
            valeur_unite(x + 5, 169, v, u);
        }
        d_clip_tout();
    }
}

static void haut_son(void)
{
    if (batterie_choisie())
    {
        haut_son_batterie();
        return;
    }
    const uint8_t *p = patch_son()->p;
    couleur_t c = COUL[U.piste];
    int pr = son_courant();
    const bool sample = a_sample(piste_son());
    const char *nom = pr >= 0 || sample ? nom_son_de(piste_son()) : "Modifié";

    uint32_t st = sig(sig(sig(sig(sig(sig(sig_texte(pr, nom), p[P_FORME1]), p[P_FORME2]), p[P_DEMITONS]), p[P_JEU]), p[P_UNISSON]),
                      p[P_MODE]);
    st = sig(st, sample);
    if (titre_zone(cle(W_DECOR, 140), st))
    {
        // Les oscillateurs en une ligne : « Scie sync Carré +7 · Mono · 3 voix »,
        // ou « Sample · Mono ».
        static const char *const LIENS[NB_MODES_OSC] = { "+", "sync", "FM", "anneau" };
        char osc[96], f1[12], f2[12], dt[12], uni[16] = "", jeu[12];
        synthe_texte_valeur(P_FORME1, p[P_FORME1], f1);
        synthe_texte_valeur(P_FORME2, p[P_FORME2], f2);
        synthe_texte_valeur(P_DEMITONS, p[P_DEMITONS], dt);
        synthe_texte_valeur(P_JEU, p[P_JEU], jeu);
        if (p[P_UNISSON])
            snprintf(uni, sizeof(uni), " · %d voix", p[P_UNISSON] + 1);
        snprintf(osc, sizeof(osc), "%s %s %s%s%s · %s%s", f1, LIENS[p[P_MODE] % NB_MODES_OSC], f2,
                 p[P_DEMITONS] == 24 ? "" : " ", p[P_DEMITONS] == 24 ? "" : dt, jeu, uni);
        if (sample)
            snprintf(osc, sizeof(osc), "Sample · %s%s", jeu, uni);
        titre_piste(nom, pr >= 0 || sample ? C_SECOND : C_LEGENDE, NULL, osc);
    }

    // (le nuage à la place du sample, quand le fragment du grain le dessine : ui_grain.h)
    if (!sample)
        haut_son_osc(p, c, U.groupe == GROUPE_OSC || U.groupe == GROUPE_PLUS);
    else if (!grain_haut(p, c, U.groupe == GROUPE_GRAIN))
        haut_son_sample(p, c, U.groupe == GROUPE_OSC || U.groupe == GROUPE_PLUS);
    entre_deux();
    haut_son_filtre(p, c, U.groupe == GROUPE_FILTRE);
    entre_deux();
    haut_son_env(p, c, U.groupe == GROUPE_ENV);
    haut_son_lfo(p, c, U.groupe == GROUPE_LFO);
}

// Page Réglages : la chaîne Wi-Fi → Mac → session, l'horloge, le MIDI, le
// processeur. Ce que montre le panneau, relevé cinq fois par seconde
// (ui_tache) : un compteur qui change à chaque note ne fait pas redessiner à
// chaque image.
static struct
{
    char wifi[40], wifi_sous[24], mac[24], mac_sous[48], session[16], session_sous[48];
    char horloge[40], horloge_sous[32], midi[48], midi_sous[24];
    couleur_t p_wifi, p_mac, p_session, p_horloge, p_midi;
    bool lien_mac, lien_session;
    midi_vu_t j;
    char ligne[40];
    int nj;
    int parts[NB_CHARGES], total;
    uint32_t decrochages;
    int permises, du_mode;
    int etat_wifi, etat_rtp, etat_ens, nb_ens;  // au relevé : un changement le refait aussitôt
    const char *leg[3], *leg2[2];       // les légendes des nœuds et des cartes
    bool vue_ensemble;                  // la radio sert à l'ensemble
} CX = { .leg = { "WI-FI", "MAC", "SESSION" }, .leg2 = { "HORLOGE", "MIDI" } };

// L'ensemble (Réglages › Ensemble, ou une DS dans un ensemble) : la chaîne
// devient radio → chef → membres, les cartes l'horloge et les accords.
static void relever_ensemble(void)
{
    const ens_t *en = ensemble();
    int e = ensemble_etat();
    bool chef = e == ENS_E_CHEF, membre = e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION;
    bool miroir = membre && ens_est_miroir(en);
    bool muet = e == ENS_E_PERDU || (membre && ens_chef_muet(en, horloge_tops64()));
    int n = chef ? ens_nb_membres(en) : (membre ? en->nb_chef : 0);
    CX.leg[0] = "RADIO";
    CX.leg[1] = "CHEF";
    CX.leg[2] = "MEMBRES";
    CX.leg2[1] = "ACCORDS";
    char b[16];

    bool box = ensemble_par_box();
    strcpy(CX.wifi, e == ENS_E_AUCUN ? "Wi-Fi" : (box ? "Par la box" : "Sans box"));
    if (box)
        texte_ip(reseau_ip(), CX.wifi_sous, sizeof(CX.wifi_sous));
    else
        snprintf(CX.wifi_sous, sizeof(CX.wifi_sous), "%s", ensemble_texte());
    CX.p_wifi = box && reseau_etat() != WIFI_CONNECTE ? C_ALERTE : couleur_ensemble(e);

    if (chef)
    {
        snprintf(CX.mac, sizeof(CX.mac), "%s", en->nom);
        strcpy(CX.mac_sous, "cette DS");
        CX.p_mac = C_OK;
    }
    else if (membre)
    {
        snprintf(CX.mac, sizeof(CX.mac), "%s", en->chef);
        CX.mac_sous[0] = 0;
        if (muet)
            strcpy(CX.mac_sous, "muet");
        else if (en->aller_retour)
        {
            texte_ms(ens_us(en->aller_retour), b, sizeof(b));
            snprintf(CX.mac_sous, sizeof(CX.mac_sous), "aller-retour %s", b);
        }
        CX.p_mac = muet ? C_ALERTE : (en->cale ? C_OK : C_ATTENTE);
    }
    else
    {
        strcpy(CX.mac, "Aucun");
        strcpy(CX.mac_sous, e == ENS_E_RECHERCHE ? "cherché…" : "");
        CX.p_mac = C_ETEINT;
    }

    int calees = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        calees += chef && en->membres[aid].present && (en->membres[aid].etat & ENS_CALE);
    if (chef)
    {
        snprintf(CX.session, sizeof(CX.session), "%d DS", n);
        snprintf(CX.session_sous, sizeof(CX.session_sous), n ? "%d calée%s" : "aucune", calees,
                 calees > 1 ? "s" : "");
    }
    else if (membre)
    {
        snprintf(CX.session, sizeof(CX.session), "%d DS", n > 1 ? n - 1 : 0);
        strcpy(CX.session_sous, "avec le chef");
    }
    else
    {
        strcpy(CX.session, "0 DS");
        CX.session_sous[0] = 0;
    }
    CX.p_session = (chef && n) || (membre && en->cale && !muet) ? C_OK : C_ETEINT;
    CX.lien_mac = chef || (e == ENS_E_MEMBRE && !muet);
    CX.lien_session = chef ? n > 0 : (e == ENS_E_MEMBRE && en->cale && !muet);

    if (chef)
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Mène · %d BPM", P->tempo);
        snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), n ? "donnée à %d DS" : "à personne encore", n);
    }
    else if (membre)
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "%s · %d BPM", miroir ? "Miroir" : "Suit", P->tempo);
        int32_t ec = seq_ecart_chef();
        uint32_t us = (uint32_t)(((int64_t)(ec < 0 ? -ec : ec) * 1000000 * TOPS_PAR_TRAME) / ((int64_t)HORLOGE_BUS * 65536));
        texte_ms(us, b, sizeof(b));
        if (miroir && en->cale)
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), en->mir.tard ? "%lu en retard" : "à son heure",
                     (unsigned long)en->mir.tard);
        else if (seq_joue() && en->cale)
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), "écart %s", b);
        else
            strcpy(CX.horloge_sous, en->chef_joue ? "se cale…" : "attend le chef");
    }
    else
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Interne · %d BPM", P->tempo);
        CX.horloge_sous[0] = 0;
    }
    CX.p_horloge = C_OK;
    // Sans box, pas de MIDI pendant l'ensemble : la radio lui sert. Par la
    // box, la session du Mac continue.
    if (e != ENS_E_AUCUN && !box)
    {
        CX.nj = 0;
        CX.vue_ensemble = true;
    }
    char mode[16];
    mode_minuscule(mode);
    snprintf(CX.midi, sizeof(CX.midi), "%d accord%s", P->nb_accords, P->nb_accords > 1 ? "s" : "");
    snprintf(CX.midi_sous, sizeof(CX.midi_sous), "%s %s", NOMS_NOTES[borner(P->tonique, 0, 11)], mode);
    CX.p_midi = (chef && n) || (membre && en->accords_changes) ? C_OK : C_ETEINT;
    if (membre)
        snprintf(CX.midi + strlen(CX.midi), sizeof(CX.midi) - strlen(CX.midi), " du chef");
    if (miroir)
        CX.p_midi = en->mir.pret ? C_OK : C_ATTENTE;
}

static void relever_connexion(void)
{
    const rtp_t *r = reseau_rtp();
    uint32_t ip = reseau_ip();
    int e = reseau_etat();
    // Wi-Fi : le réseau et l'adresse de la DS, ou son état
    if (ip)
    {
        snprintf(CX.wifi, sizeof(CX.wifi), "%s", C->wifi == 2 && C->ssid[0] ? C->ssid : "WFC");
        texte_ip(ip, CX.wifi_sous, sizeof(CX.wifi_sous));
    }
    else
    {
        snprintf(CX.wifi, sizeof(CX.wifi), "%s", reseau_texte());
        CX.wifi_sous[0] = 0;
    }
    // Le Mac : son adresse, son port ou le nom de sa session
    snprintf(CX.mac, sizeof(CX.mac), "%u.%u.%u.%u", C->ip[0], C->ip[1], C->ip[2], C->ip[3]);
    if (r->nom_distant[0])
        snprintf(CX.mac_sous, sizeof(CX.mac_sous), "%.24s", r->nom_distant);
    else
        snprintf(CX.mac_sous, sizeof(CX.mac_sous), "port %u", C->port);
    // La session : son état en un mot, le détail dessous
    static const char *const ETATS[] = { "Arrêtée", "Invitation", "Invitation", "Ouverte", "Refusée", "Muette",
                                         "Fermée", "Coupée" };
    char detail[48];
    rtp_texte_detail(r, C->port, horloge_100us(), detail, sizeof(detail));
    snprintf(CX.session, sizeof(CX.session), "%s", ETATS[borner(r->etat, 0, 7)]);
    const char *sep = strstr(detail, " · ");
    if (r->etat == RTP_SANS_REPONSE)
        snprintf(CX.session_sous, sizeof(CX.session_sous), "%s", detail);
    else if (r->etat == RTP_INVITE_CTRL || r->etat == RTP_INVITE_DONNEES)
        snprintf(CX.session_sous, sizeof(CX.session_sous), "%s", detail + (strlen(detail) > 11 ? 11 : 0));
    else
        snprintf(CX.session_sous, sizeof(CX.session_sous), "%s", sep ? sep + 4 : "");
    // L'horloge
    int tempo = seq_tempo_x10();
    int ecart = seq_horloge_ecart_us();
    if (!P->horloge)
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Interne · %d BPM", P->tempo);
        strcpy(CX.horloge_sous, P->envoi_horloge ? "envoyée au Mac" : "pas envoyée");
    }
    else
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Externe · %d,%d BPM", tempo / 10, tempo % 10);
        if (seq_horloge_marge_ms() >= 0)
            // Datée : la DS joue chaque impulsion à l'heure du Mac, plus ce retard.
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), "retard %d ms", seq_horloge_marge_ms());
        else if (seq_horloge_recue())
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), "écart %d,%d ms", ecart / 1000, (ecart % 1000) / 100);
        else
            strcpy(CX.horloge_sous, "rien reçu");
    }
    uint32_t recus, envoyes, hr, he;
    seq_compteurs(&recus, &envoyes, &hr, &he);
    // L'horloge comptée est celle qui compte : reçue du Mac, ou envoyée.
    uint32_t h = P->horloge ? hr : he;
    snprintf(CX.midi, sizeof(CX.midi), "%lu reçu%s · %lu envoyé%s", (unsigned long)recus, recus > 1 ? "s" : "",
             (unsigned long)envoyes, envoyes > 1 ? "s" : "");
    snprintf(CX.midi_sous, sizeof(CX.midi_sous), "horloge %lu", (unsigned long)h);
    CX.p_wifi = couleur_wifi(e);
    CX.p_mac = r->etat == RTP_CONNECTE ? C_OK : C_ETEINT;
    CX.p_session = couleur_session(r);
    CX.p_horloge = !P->horloge || seq_horloge_recue() ? C_OK : C_ETEINT;
    CX.p_midi = recus + envoyes ? C_OK : C_ETEINT;
    CX.lien_mac = e == WIFI_CONNECTE;
    CX.lien_session = r->etat == RTP_CONNECTE;
    CX.nj = seq_journal(&CX.j, 1);
    if (CX.nj)
        texte_midi(&CX.j, CX.ligne);
    for (int i = 0; i < NB_CHARGES; i++)
        CX.parts[i] = charge(i);
    CX.total = charge_totale();
    CX.decrochages = audio_decrochages();
    CX.permises = synthe_voix_permises();
    CX.du_mode = synthe_voix_du_mode();
    CX.etat_wifi = e;
    CX.etat_rtp = r->etat;
    CX.etat_ens = ensemble_etat();
    CX.nb_ens = ens_nb_membres(ensemble());
    CX.leg[0] = "WI-FI";
    CX.leg[1] = "MAC";
    CX.leg[2] = "SESSION";
    CX.leg2[0] = "HORLOGE";
    CX.leg2[1] = "MIDI";
    CX.vue_ensemble = false;
    if (CX.etat_ens != ENS_E_AUCUN || (U.page == PAGE_REGLAGES && U.section == SECTION_ENSEMBLE))
        relever_ensemble();
}

// Un nœud de la chaîne, ou une carte : sa légende, une pastille d'état, sa
// valeur et un détail.
static void carte_etat(int x, int y, int l, int h, const char *legende, couleur_t p, const char *valeur,
                       couleur_t cv, const char *sous_, bool contour)
{
    d_panneau(x, y, l, h, 4, C_FACADE, C_CASE);
    if (contour)
        d_cadre(x, y, l, h, 4, melange(C_FACADE, p, 6));
    tx(x + 6, y + 11, &POLICE_CAPITALE, C_LEGENDE, legende);
    d_arrondi(x + l - 11, y + 6, 5, 5, 2, p);
    decoupe_t dc = d_clip_lire();
    d_clip_et(x, y, l - 2, h);
    tx(x + 6, y + (h > 36 ? 23 : 22), &POLICE_TEXTE, cv, valeur);
    if (sous_[0])
        tx(x + 6, y + (h > 36 ? 33 : 32), &POLICE_PETITE, C_LEGENDE, sous_);
    d_clip_remettre(dc);
}

static void haut_connexion(void)
{
    // La chaîne : Wi-Fi → Mac → session, chaque nœud sa zone (le trait vers
    // le suivant avec lui).
    const char **legendes = CX.leg;
    const char *valeurs[3] = { CX.wifi, CX.mac, CX.session };
    const char *sous_[3] = { CX.wifi_sous, CX.mac_sous, CX.session_sous };
    couleur_t pastilles_[3] = { CX.p_wifi, CX.p_mac, CX.p_session };
    bool liens[2] = { CX.lien_mac, CX.lien_session };
    static const uint8_t L3[3] = { 74, 92, 68 };
    int x = 4;
    for (int i = 0; i < 3; i++)
    {
        int l = L3[i], lz = i < 2 ? l + 7 : l;
        uint32_t s = sig_texte(sig_texte(sig(sig(i, pastilles_[i]), i < 2 ? liens[i] : 0), valeurs[i]), sous_[i]);
        s = sig_texte(s, legendes[i]);
        if (zone(cle(W_DECOR, 150 + i), s))
        {
            sous(x, 20, lz, 40);
            bool eteint = pastilles_[i] == C_ETEINT;
            carte_etat(x, 22, l, 37, legendes[i], pastilles_[i], valeurs[i], !eteint || i == 1 ? C_TEXTE : C_SECOND,
                       sous_[i], !eteint);
            if (i < 2)
                d_rect(x + l, 40, 7, 1, liens[i] ? C_OK : C_CREUX);
            d_clip_tout();
        }
        x += l + 7;
    }

    // L'horloge et le MIDI
    const char **legendes2 = CX.leg2;
    const char *valeurs2[2] = { CX.horloge, CX.midi };
    const char *sous2[2] = { CX.horloge_sous, CX.midi_sous };
    couleur_t p2[2] = { CX.p_horloge, CX.p_midi };
    for (int i = 0; i < 2; i++)
    {
        if (!zone(cle(W_DECOR, 153 + i), sig_texte(sig_texte(sig_texte(sig(i, p2[i]), valeurs2[i]), sous2[i]), legendes2[i])))
            continue;
        int cx = 4 + i * 126;
        sous(cx, 62, 122, 36);
        carte_etat(cx, 62, 122, 36, legendes2[i], p2[i], valeurs2[i], C_TEXTE, sous2[i], false);
        d_clip_tout();
    }

    // Le dernier message MIDI, reçu ou envoyé
    uint32_t sj = sig(sig(CX.nj, CX.nj ? CX.j.envoye : 0), CX.vue_ensemble);
    if (CX.nj)
        sj = sig_texte(sj, CX.ligne);
    if (zone(cle(W_DECOR, 156), sj))
    {
        sous(0, 99, LARGEUR, 15);
        if (CX.nj)
        {
            bool env = CX.j.envoye;
            couleur_t ce = env ? C_ACCENT : C_BLEU;
            const char *etiquette = env ? "ENVOI" : "REÇU";
            int le = d_largeur(&POLICE_CAPITALE, etiquette) + 6;
            d_arrondi(6, 101, le, 11, 2, melange(C_CASE, ce, 5));
            tx_c(6, 110, le, &POLICE_CAPITALE, ce, etiquette);
            // « C3 · 100 · can 1 » : le premier mot en clair
            char l1[40];
            snprintf(l1, sizeof(l1), "%s", CX.ligne);
            char *sep = strstr(l1, " · ");
            const char *suite = "";
            if (sep)
            {
                *sep = 0;
                suite = sep + 1;
            }
            int w = tx(10 + le, 110, &POLICE_PETITE, C_TEXTE, l1);
            if (suite[0])
                tx(13 + le + w, 110, &POLICE_PETITE, C_LEGENDE, suite);
        }
        else
        {
            tx(6, 110, &POLICE_PETITE, C_ETEINT, CX.vue_ensemble ? "Pas de MIDI pendant l'ensemble" : "Aucun message MIDI");
        }
        d_clip_tout();
    }

    // Le processeur : une barre par poste, la part libre au bout
    uint32_t sp = sig(sig(sig(CX.decrochages, CX.total), CX.permises), CX.du_mode);
    for (int i = 0; i < NB_CHARGES; i++)
        sp = sig(sp, (uint32_t)CX.parts[i]);
    if (!zone(cle(W_DECOR, 155), sp))
        return;
    const int px = 4, py = 115;
    sous(px, py, 248, 60);
    d_panneau(px, py, 248, 60, 4, C_FACADE, C_CASE);
    tx(px + 6, py + 11, &POLICE_CAPITALE, C_LEGENDE, "PROCESSEUR");
    char tot[8];
    snprintf(tot, sizeof(tot), "%d", CX.total);
    int w = tx_d(px + 242, py + 12, &POLICE_PETITE, C_SECOND, "%");
    tx_d(px + 240 - w, py + 12, &POLICE_FORTE, CX.total > 85 ? C_ALERTE : C_TEXTE, tot);
    static const char *const NOMS[NB_CHARGES] = { "libre", "son", "écran", "réseau" };
    const couleur_t couleurs[NB_CHARGES] = { C_CASE, C_OK, C_BLEU, C_LILAS };
    int xb = px + 6;
    for (int q = 1; q < NB_CHARGES; q++)      // son, écran, réseau
    {
        int l = CX.parts[q] * 236 / 100;
        if (xb + l > px + 242)
            l = px + 242 - xb;
        if (l > 0)
            d_rect(xb, py + 19, l, 6, couleurs[q]);
        xb += l;
    }
    if (xb < px + 242)
        d_rect(xb, py + 19, px + 242 - xb, 6, C_CASE);
    for (int k = 0; k < NB_CHARGES; k++)
    {
        int q = (k + 1) % NB_CHARGES;       // son, écran, réseau, puis libre
        int xx = px + 6 + k * 60;
        d_arrondi(xx, py + 33, 5, 5, 1, couleurs[q]);
        int wn = tx(xx + 8, py + 39, &POLICE_PETITE, C_SECOND, NOMS[q]);
        txf(xx + 11 + wn, py + 39, &POLICE_PETITE, C_TEXTE, "%d", CX.parts[q]);
    }
    txf(px + 6, py + 53, &POLICE_PETITE, CX.decrochages ? C_ALERTE : C_LEGENDE,
        "Décrochages %lu · %d voix permises sur %d", (unsigned long)CX.decrochages, CX.permises, CX.du_mode);
    d_clip_tout();
}

// Le pied : les voix (une case par voix permise, de la couleur de la piste
// qui la tient), les niveaux gauche et droite ; un message le prend, de la
// couleur de son sens.
static int seuils[33];

static int hauteur_niveau(int crete)
{
    if (!seuils[0])
    {
        for (int i = 0; i < 33; i++)
            seuils[i] = (int)(32767.0 * pow(10.0, (((i + 1) * 48.0 / 33.0) - 48.0) / 20.0));
    }
    int h = 0;
    while (h < 33 && crete >= seuils[h])
        h++;
    return h;
}

// Le mode, au pied de l'écran du haut, à droite, juste au-dessus de la
// gâchette R : R, puis COMPO | LIVE, la moitié du mode allumée (l'accent en
// Compo, le blanc en Live).
static void pastille_mode(int y)
{
    d_cadre(166, y + 2, 10, 11, 2, C_CREUX);
    tx_c(166, y + 10, 10, &POLICE_CAPITALE, C_LEGENDE, "R");
    d_cadre(180, y + 2, 72, 11, 5, C_CREUX);
    if (live())
        d_arrondi(222, y + 2, 30, 11, 5, C_BLANC);
    else
        d_arrondi(180, y + 2, 42, 11, 5, C_ACCENT);
    tx_c(180, y + 10, 42, &POLICE_CAPITALE, live() ? C_LEGENDE : C_FACADE, "COMPO");
    tx_c(222, y + 10, 30, &POLICE_CAPITALE, live() ? C_FACADE : C_LEGENDE, "LIVE");
}

// Le pied de l'écran du haut : les voix et les niveaux de sortie, puis le
// mode ; un message prend toute la largeur le temps qu'il dure.
static void pied(void)
{
    const int y = HAUTEUR - 14;
    bool message = U.message_images > 0;
    int hg = hauteur_niveau(U.ng) * 16 / 33, hd = hauteur_niveau(U.nd) * 16 / 33;
    int par_piste[NB_PISTES];
    int voix = synthe_voix_par_piste(par_piste);
    int permises = synthe_voix_permises(), du_mode = synthe_voix_du_mode();
    uint32_t sg;
    if (message)
    {
        sg = sig_texte(sig(1, U.message_sorte), U.message);
    }
    else
    {
        sg = sig(sig(sig(sig(sig(sig(2, hg), hd), voix), permises), du_mode), U.mode);
        for (int t = 0; t < NB_PISTES; t++)
            sg = sig(sg, par_piste[t]);
    }
    if (!zone(cle(W_DECOR, 160), sg))
        return;
    sous(0, y, LARGEUR, 14);
    d_rect(0, y, LARGEUR, 1, C_CASE);
    if (message)
    {
        couleur_t c = U.message_sorte == MSG_ALERTE ? C_ALERTE : (U.message_sorte == MSG_ATTENTE ? C_ATTENTE : C_OK);
        d_rect(0, y + 1, LARGEUR, 13, melange(C_ECRAN, c, 3));
        d_arrondi(6, y + 5, 5, 5, 2, c);
        tx_l(16, y + 11, 236, &POLICE_TEXTE, C_TEXTE, U.message);
        d_clip_tout();
        return;
    }
    // Au-delà de 12 voix (un seul instrument), des cases plus serrées ; au-delà
    // de celles de la DS (l'iPhone au maximum), un trait par voix : le nombre
    // tient encore avant les niveaux (x = 98), sans « /32 » au-delà de neuf
    // voix. Selon le mode, pas selon le garde-fou : le pied ne bouge pas quand
    // il retire une voix.
    const int pas = du_mode > NB_VOIX_SOLO ? 2 : du_mode > 12 ? 4 : 5;
    const int large = du_mode > NB_VOIX_SOLO ? 1 : du_mode > 12 ? 3 : 4;
    int k = 0;
    for (int t = 0; t < NB_PISTES; t++)
        for (int j = 0; j < par_piste[t] && k < permises; j++)
            d_arrondi(6 + pas * k++, y + 4, large, 6, 1, COUL[t]);
    for (; k < permises; k++)
        d_arrondi(6 + pas * k, y + 4, large, 6, 1, C_CASE);
    int x = 6 + permises * pas + 3;
    char n[8], v[16];
    snprintf(n, sizeof(n), "%d", voix);
    int apres = x + d_largeur(&POLICE_PETITE, n) + 1;
    // Moins que le mode n'en permet : le garde-fou du processeur en a retiré.
    snprintf(v, sizeof(v), "/%d voix", permises);
    if (apres + d_largeur(&POLICE_PETITE, v) > 94)
        snprintf(v, sizeof(v), "/%d", permises);
    // Même court, il toucherait les niveaux (deux chiffres sur 32 voix) : le
    // nombre seul, qui prend alors la couleur du garde-fou.
    bool seul = apres + d_largeur(&POLICE_PETITE, v) > 96;
    couleur_t retire = permises < du_mode ? C_ATTENTE : C_LEGENDE;
    tx(x, y + 10, &POLICE_PETITE, seul && permises < du_mode ? C_ATTENTE : C_TEXTE, n);
    if (!seul)
        tx(apres, y + 10, &POLICE_PETITE, retire, v);
    for (int c = 0; c < 2; c++)
    {
        int n = c ? hd : hg;
        for (int i = 0; i < 16; i++)
        {
            couleur_t col = i >= 15 ? C_ALERTE : (i >= 12 ? C_ATTENTE : C_OK);
            d_rect(98 + i * 4, y + 4 + c * 4, 3, 2, i < n ? col : C_CASE);
        }
    }
    pastille_mode(y);
    d_clip_tout();
}

// Appelé entre deux panneaux : le tampon du son est rempli même quand un
// écran entier est à redessiner.
void (*ui_entre_deux)(void);

static void entre_deux(void)
{
    if (ui_entre_deux)
        ui_entre_deux();
}

// Le logo de TakoTakt : 4 × 4 pads, ceux qui dessinent un T allumés de
// l'accent, sur un carré arrondi. Montré à l'écran du haut au démarrage, le
// temps de se rendre utile (l'écran du bas, lui, répond tout de suite).
#define ACCUEIL_IMAGES 90       // 1,5 s

static void haut_accueil(void)
{
    if (!zone(cle(W_DECOR, 190), 1))
        return;
    d_rect(0, 0, LARGEUR, HAUTEUR, C_ECRAN);
    const int cote = 112, x0 = (LARGEUR - cote) / 2, y0 = 22;
    const int pad = 20, ecart = 6, marge = (cote - 4 * pad - 3 * ecart) / 2;
    d_panneau(x0, y0, cote, cote, 8, C_PANNEAU, C_CASE);
    // La lueur derrière le T
    couleur_t lueur = melange(C_PANNEAU, C_ACCENT, 2);
    d_arrondi(x0 + marge - 3, y0 + marge - 3, 4 * pad + 3 * ecart + 6, pad + 6, 8, lueur);
    d_arrondi(x0 + marge + pad + ecart - 3, y0 + marge - 3, 2 * pad + ecart + 6, 4 * pad + 3 * ecart + 6, 8, lueur);
    for (int r = 0; r < 4; r++)
        for (int c = 0; c < 4; c++)
        {
            bool allume = r == 0 || c == 1 || c == 2;
            int xx = x0 + marge + c * (pad + ecart), yy = y0 + marge + r * (pad + ecart);
            d_arrondi(xx, yy, pad, pad, 5, allume ? C_ACCENT : C_CASE);
            d_rect(xx + 4, yy, pad - 8, 1, allume ? melange(C_ACCENT, C_BLANC, 6) : C_RELEVE);
        }
    tx_c(0, 165, LARGEUR, &POLICE_GRANDE, C_TEXTE, "TakoTakt");
    tx_c(0, 181, LARGEUR, &POLICE_CAPITALE, C_LEGENDE, "SYNTHÉ · ACCORDS · SÉQUENCEUR");
}

// ---------------------------------------------------------------------------
// Live : le set
//
// Des scènes (ce qui joue, un cycle) qui tournent en boucle jusqu'à
// Suivante ; des pads pour couper (à la mesure ; L tenu : tout de suite) et,
// tenus, le solo ; Revenir à la scène et Garder dans la scène ; des gestes à
// tenir pour monter et lâcher sur le 1 ; une table de mixage. Le séquenceur
// fait partir les scènes au premier temps d'une mesure (seq_scene).

#define MESURE_I (PPQN * 4)     // impulsions d'une mesure
#define SOLO_IMAGES 24          // un pad tenu 0,4 s : le solo
#define R_TENU_IMAGES 20        // R tenu 1/3 s : au relâcher, revenir à l'autre mode
#define PAD_L 59
#define PAD_H 43

static int scene_jouee(void)
{
    int s = seq_scene_jouee();
    return s >= 0 && s < P->nb_scenes ? s : 0;
}

// La scène de référence : celle qu'on entend, ou à l'arrêt celle qu'on a
// choisie.
static int scene_courante(void)
{
    return seq_joue() ? scene_jouee() : borner(U.scene, 0, P->nb_scenes - 1);
}

// Ce qui jouera à la mesure suivante : les coupures du projet, et celles
// qui l'attendent.
static uint8_t jouent_apres(void)
{
    return (uint8_t)(projet_jouent(P) ^ (seq_coupures_en_attente() & JOUENT_TOUT));
}

// Les écarts à la scène : les cibles qui ne joueront pas comme elle.
static int ecarts(void)
{
    uint8_t e = (uint8_t)(jouent_apres() ^ P->scenes[scene_courante()].jouent);
    int n = 0;
    for (; e; e &= (uint8_t)(e - 1))
        n++;
    return n;
}

// D'où part une scène : la mesure suivante, les 4 mesures ou la fin du cycle
// de celle qui joue.
static int mesures_depart(void)
{
    if (P->depart == DEPART_4)
        return 4;
    if (P->depart == DEPART_CYCLE)
        return P->scenes[scene_jouee()].cycle;
    return 1;
}

// Celle que lancerait Suivante : la prochaine du set ; sur la dernière, en
// lecture, la fin du set (à l'arrêt, la première).
static int scene_suivante(void)
{
    int s = scene_courante() + 1;
    if (s < P->nb_scenes)
        return s;
    return seq_joue() ? SCENE_FIN : 0;
}

static const char *nom_scene(int s)
{
    return s == SCENE_FIN ? "Arrêt" : P->scenes[borner(s, 0, NB_SCENES - 1)].nom;
}

// Les temps entendus avant tant d'impulsions (au moins un), et leur texte :
// « dans 2 temps », « dans 3 mes. ».
static int temps_avant(uint32_t impulsions)
{
    int t = (int)((impulsions + PPQN - 1) / PPQN);
    return t < 1 ? 1 : t;
}

static void texte_dans(char *b, int n, uint32_t impulsions)
{
    int t = temps_avant(impulsions);
    if (t > 4)
        snprintf(b, (size_t)n, "dans %d mes.", (t + 3) / 4);
    else
        snprintf(b, (size_t)n, "dans %d temps", t);
}

// Lancer une scène (ou la fin du set) : à l'arrêt, tout de suite ; en
// lecture, à son départ. Redemandée en attente, elle s'annule.
static void lancer(int scene)
{
    if (!seq_joue())
    {
        if (scene == SCENE_FIN)
            return;
        U.scene = scene;
        seq_scene(scene, 1);
        return;
    }
    U.fin_du_set = scene == SCENE_FIN && seq_scene_en_attente() != SCENE_FIN;
    seq_scene(scene, mesures_depart());
}

// Suivante (→) : la scène d'après. Ce qui attend (sauf la scène rejouée),
// touché encore, s'annule.
static void suivante(void)
{
    int a = seq_scene_en_attente();
    if (seq_joue() && a != SCENE_AUCUNE && a != scene_courante())
    {
        seq_scene_annuler();
        U.fin_du_set = false;
        message(MSG_ATTENTE, "Suivante annulée");
        return;
    }
    lancer(scene_suivante());
}

// Rejouer (←) : la scène repart au début de son cycle, telle qu'elle est
// gardée ; à l'arrêt, elle se remet en place.
static void rejouer(void)
{
    lancer(scene_courante());
}

// Aller vers ce que joue une scène : à la mesure suivante (en lecture), ou
// tout de suite.
static void aller_vers(uint8_t voulu, bool a_la_mesure)
{
    a_la_mesure = a_la_mesure && seq_joue();
    for (int c = 0; c < NB_COUPURES; c++)
    {
        bool veut = voulu >> c & 1, attend = seq_coupures_en_attente() >> c & 1, joue = !est_coupe(c);
        if (a_la_mesure)
        {
            if ((joue != attend) != veut)
                seq_couper(c, true);
        }
        else
        {
            if (attend)
                seq_couper(c, true);
            if (joue != veut)
                seq_couper(c, false);
        }
    }
}

// Revenir à la scène : ses écarts se défont à la mesure (L tenu : tout de suite).
static void revenir(void)
{
    const scene_t *sc = &P->scenes[scene_courante()];
    if (!ecarts())
    {
        message(MSG_OK, "« %s » joue telle quelle", sc->nom);
        return;
    }
    bool a_la_mesure = !U.l_tenu && seq_joue();
    aller_vers(sc->jouent, a_la_mesure);
    if (a_la_mesure)
        message(MSG_ATTENTE, "Retour à « %s » à la mesure", sc->nom);
    else
        message(MSG_OK, "Retour à « %s »", sc->nom);
}

// Garder dans une scène ce qui jouera à la mesure suivante.
static void garder(int scene)
{
    P->scenes[scene].jouent = jouent_apres();
    message(MSG_OK, "Gardé dans « %s »", P->scenes[scene].nom);
}

// Toucher une scène : la choisir (à l'arrêt, elle se met en place) ; la
// retoucher en lecture, la lancer ; au-delà du set, en ajouter une, qui
// garde ce qui joue.
static void toucher_scene(int k)
{
    if (k >= P->nb_scenes)
    {
        if (P->nb_scenes >= NB_SCENES)
            return;
        int n = P->nb_scenes++;
        scene_nouvelle(&P->scenes[n], n + 1, jouent_apres());
        U.scene = n;
        message(MSG_OK, "« %s » : ce qui joue", P->scenes[n].nom);
        return;
    }
    if (k != U.scene || !seq_joue())
    {
        U.scene = k;
        if (!seq_joue())
            seq_scene(k, 1);
        return;
    }
    lancer(k);
}

static void supprimer_scene(void)
{
    if (P->nb_scenes <= 1)
    {
        message(MSG_ATTENTE, "Le set garde au moins une scène");
        return;
    }
    if (seq_joue())
    {
        message(MSG_ATTENTE, "Arrête la lecture pour supprimer une scène");
        return;
    }
    if (!confirmer(B_SUPPR_SCENE, "Supprimer cette scène ? Appuie encore"))
        return;
    int k = borner(U.scene, 0, P->nb_scenes - 1);
    memmove(&P->scenes[k], &P->scenes[k + 1], (size_t)(P->nb_scenes - k - 1) * sizeof(scene_t));
    P->nb_scenes--;
    memset(&P->scenes[P->nb_scenes], 0, sizeof(scene_t));
    U.scene = borner(k, 0, P->nb_scenes - 1);
    seq_scene(U.scene, 1);
    changer_page(PAGE_SCENES);
    message(MSG_OK, "Scène supprimée");
}

// Le cycle d'une scène : les longueurs les plus courantes d'une phrase.
static void changer_cycle(int d)
{
    static const uint8_t CYCLES[] = { 1, 2, 4, 8, 12, 16, 24, 32, 48, 64 };
    const int n = (int)sizeof(CYCLES);
    scene_t *sc = &P->scenes[borner(U.scene, 0, P->nb_scenes - 1)];
    int v = sc->cycle;
    if (d > 0)
    {
        for (int i = 0; i < n; i++)
            if (CYCLES[i] > v)
            {
                v = CYCLES[i];
                break;
            }
    }
    else
    {
        for (int i = n - 1; i >= 0; i--)
            if (CYCLES[i] < v)
            {
                v = CYCLES[i];
                break;
            }
    }
    sc->cycle = (uint8_t)v;
}

// Taper le tempo : l'écart moyen des dernières frappes (jusqu'à cinq ; une
// pause de deux secondes recommence).
static void taper_tempo(void)
{
    if (du_chef("Tempo"))
        return;
    if (P->horloge && seq_role() == ENS_SEUL)
    {
        message(MSG_ATTENTE, "Horloge externe : le tempo vient du Mac");
        return;
    }
    uint32_t t = moteur_trames_sorties();
    if (U.nb_tapes && t - U.tapes[U.nb_tapes - 1] > TRAMES_MS(2000))
        U.nb_tapes = 0;
    if (U.nb_tapes == 5)
    {
        memmove(U.tapes, U.tapes + 1, 4 * sizeof(U.tapes[0]));
        U.nb_tapes = 4;
    }
    U.tapes[U.nb_tapes++] = t;
    if (U.nb_tapes < 2)
    {
        message(MSG_ATTENTE, "Tape encore, en mesure");
        return;
    }
    uint64_t d = (uint64_t)(t - U.tapes[0]) * TOPS_PAR_TRAME;
    int bpm = (int)(((uint64_t)HORLOGE_BUS * 60 * 2 * (uint64_t)(U.nb_tapes - 1) / d + 1) / 2);
    champ_ecrire(F_TEMPO, bpm);
    message(MSG_OK, "Tempo : %d BPM", P->tempo);
}

// Les gestes

// Break : le kick et la basse se coupent tout de suite ; lâché, ils
// reviennent au premier temps de la mesure suivante. Ce qu'une coupure
// attendait s'annule ; ce qui était déjà coupé le reste.
static const uint8_t BREAK_CIBLES[2] = { PISTE_BASSE, COUPURE_FUT + FUT_KICK };

static void geste_break(bool tenu)
{
    uint32_t attente = seq_coupures_en_attente();
    if (tenu)
        U.break_coupes = 0;
    for (int k = 0; k < 2; k++)
    {
        int c = BREAK_CIBLES[k];
        uint8_t b = (uint8_t)(1u << c);
        if (tenu)
        {
            bool attendait = attente & b;
            if (attendait)
                seq_couper(c, true);
            if (!est_coupe(c))
            {
                seq_couper(c, false);
                U.break_coupes |= b;
            }
            else if (attendait)
            {
                U.break_coupes |= b;
            }
        }
        else if ((U.break_coupes & b) && est_coupe(c) && !(attente & b))
        {
            seq_couper(c, true);
        }
    }
}

static void geste(int g, bool tenu)
{
    if (g == GESTE_BREAK)
        geste_break(tenu);
    else if (g == GESTE_ROULEMENT)
        seq_roulement(tenu);
    else if (g >= NB_GESTES)
        nuage_geste(g, tenu);   // le gel, le bégaiement (ui_nuage_live.h)
    // L'écho : appliquer_gestes.
}

// Le filtre en XY et l'écho, sur les pistes visées : le synthé les reçoit
// par-dessus leur son, le projet ne change pas. Lâché, le filtre revient au
// centre en quelques images.
static void appliquer_gestes(void)
{
    if (!U.xy_tenu)
    {
        U.xy_x = U.xy_x * 2 / 3;
        U.xy_y = U.xy_y * 2 / 3;
    }
    bool actif = U.xy_x || U.xy_y || U.geste[GESTE_ECHO];
    if (!actif && !U.gestes_appliques)
        return;
    int dc = U.xy_x * 2 / 3, dr = -U.xy_y * 4 / 3;
    for (int t = 0; t < NB_PISTES; t++)
    {
        // Un seul instrument : c'est le son de la première piste.
        bool vise = P->solo ? t == 0 && (U.cibles & 15) : (U.cibles >> t & 1);
        const uint8_t *p = P->pistes[t].patch.p, *s = synthe_lire_patch(t)->p;
        int c = borner(p[P_COUPURE] + (vise ? dc : 0), 0, PARAMS[P_COUPURE].max);
        int r = borner(p[P_RESO] + (vise ? dr : 0), 0, PARAMS[P_RESO].max);
        int e = vise && U.geste[GESTE_ECHO] ? PARAMS[P_ECHO].max : p[P_ECHO];
        if (s[P_COUPURE] != c)
            synthe_param(t, P_COUPURE, c);
        if (s[P_RESO] != r)
            synthe_param(t, P_RESO, r);
        if (s[P_ECHO] != e)
            synthe_param(t, P_ECHO, e);
    }
    U.gestes_appliques = actif;
}

// Le pavé du filtre touché en (px, py) : le décalage depuis son centre, de
// ±69 et ±51 quelle que soit sa taille (sa place : nuage_place_xy).
static void toucher_xy(int px, int py)
{
    const place_t c = nuage_place_xy(0);
    U.xy_x = borner((px - (c.x + c.l / 2)) * 69 / (c.l / 2 - 7), -69, 69);
    U.xy_y = borner((py - (c.y + c.h / 2)) * 51 / (c.h / 2 - 7), -51, 51);
}

// Live › Jouer : rejouer la scène, la suivante en grand, huit pads (les
// pistes, la batterie, ses trois fûts), revenir à la scène et y garder ce
// qui joue.

enum { PAD_JOUE, PAD_HORS, PAD_COUPE, PAD_SOLO, PAD_SOURDINE };
enum { BADGE_AUCUN, BADGE_DANS, BADGE_ENTRE, BADGE_SORT };

static const char *nom_cible(int c)
{
    return c < COUPURE_FUT ? NOMS_PISTES[c] : NOMS_FUTS[c - COUPURE_FUT];
}

// Le son d'une cible : celui de la piste, préréglage ou de la carte, s'il l'est
// tel quel (son volume, son pano et son écho à part : ils se règlent au mixage).
static const char *nom_du_son(int c)
{
    if (c == PISTE_BATTERIE)
        return "3 fûts";
    if (c >= COUPURE_FUT)
    {
        const char *sample = futs_nom_sample(c - COUPURE_FUT);     // (ui_futs.h)
        return sample ? sample : NOMS_MODELES[c - COUPURE_FUT][P->batterie.modele[c - COUPURE_FUT]];
    }
    const char *nom = nom_son_de(c);
    return nom ? nom : "Son perso";
}

static bool cible_sonne(int c)
{
    if (c == PISTE_BATTERIE)
        return batterie_sonne();
    if (c >= COUPURE_FUT)
        return synthe_frappe_en_cours(c - COUPURE_FUT);
    for (int n = 0; n < 128; n++)
        if (U.notes[n] == c + 1)
            return true;
    return false;
}

// Les pas allumés d'une cible dans la page qui joue (en bits), et celui qui
// joue (−1 à l'arrêt).
static uint16_t pas_de_cible(int c, int *tete)
{
    int t = c < NB_PISTES ? c : PISTE_BATTERIE;
    int l = t < NB_PISTES ? P->pistes[t].longueur : P->batterie.longueur;
    int joue = seq_pas(t);
    int base = joue >= 0 ? joue / NB_PAS * NB_PAS : 0;
    *tete = joue >= 0 ? joue % NB_PAS : -1;
    uint16_t m = 0;
    for (int i = 0; i < NB_PAS && base + i < l; i++)
    {
        const batterie_t *b = &P->batterie;
        int k = base + i;
        bool on = c < NB_PISTES ? P->pistes[c].pas[k].on
                  : (c == PISTE_BATTERIE ? (b->pas[0][k].on || b->pas[1][k].on || b->pas[2][k].on)
                                         : b->pas[c - COUPURE_FUT][k].on);
        if (on)
            m |= (uint16_t)(1u << i);
    }
    return m;
}

static uint32_t sig_patch(uint32_t h, const patch_t *p)
{
    for (int i = 0; i < NB_PARAMS; i++)
        h = sig(h, p->p[i]);
    return h;
}

// Un contour de deux pixels.
static void cadre2(int x, int y, int l, int h, int r, couleur_t c)
{
    d_cadre(x, y, l, h, r, c);
    d_cadre(x + 1, y + 1, l - 2, h - 2, r > 1 ? r - 1 : 1, c);
}

// Un pad : toucher, couper ou rétablir à la mesure (L tenu : tout de suite) ;
// tenir, le solo. Il s'éclaire tant que sa cible sonne ; hors de la scène,
// il est sombre ; coupé alors que la scène le joue, barré de rouge. Un badge
// dit ce qui attend : une coupure (dans n temps), ou ce que fera la scène
// qui attend (entre, sort).
static void pad(int k)
{
    const int x = 4 + (k % 4) * 63, y = 44 + (k / 4) * 47;
    ajouter(W_PAD, k, x, y, PAD_L, PAD_H);
    int solo = seq_solo_cible();
    bool joue = !est_coupe(k);
    bool dans_scene = P->scenes[scene_courante()].jouent >> k & 1;
    int etat = solo >= 0 ? (solo == k ? PAD_SOLO : PAD_SOURDINE)
                         : (joue ? PAD_JOUE : (dans_scene ? PAD_COUPE : PAD_HORS));
    bool eteint = etat == PAD_COUPE || etat == PAD_SOURDINE || etat == PAD_HORS;
    bool sonne = !eteint && cible_sonne(k);
    int badge = BADGE_AUCUN, dans = 0, w = seq_scene_en_attente();
    if (seq_coupures_en_attente() >> k & 1)
    {
        badge = BADGE_DANS;
        dans = temps_avant(MESURE_I - seq_impulsion() % MESURE_I);
    }
    else if (w >= 0 && w < P->nb_scenes)
    {
        bool apres = P->scenes[w].jouent >> k & 1, maintenant = jouent_apres() >> k & 1;
        badge = apres && !maintenant ? BADGE_ENTRE : (!apres && maintenant ? BADGE_SORT : BADGE_AUCUN);
    }
    int tete;
    uint16_t pas = pas_de_cible(k, &tete);
    uint32_t sg = sig(sig(sig(sig(sig(sig(k, etat), sonne), badge), dans), pas), (uint32_t)tete);
    if (k < NB_PISTES)
        sg = sig_texte(sig_patch(sg, &P->pistes[k].patch), nom_du_son(k));
    else if (k >= COUPURE_FUT)
        sg = sig(sg, P->batterie.modele[k - COUPURE_FUT]);
    if (!zone(cle(W_PAD, k), sg))
        return;
    sous(x, y, PAD_L, PAD_H);
    couleur_t c = COUL[k < NB_PISTES ? k : PISTE_BATTERIE];
    couleur_t fond = eteint ? C_PANNEAU : melange(C_PANNEAU, c, sonne ? 7 : 3);
    d_arrondi(x, y, PAD_L, PAD_H, 6, fond);
    d_rect(x + 4, y, PAD_L - 8, 1, melange(fond, C_BLANC, 3));
    int lt = tx_l(x + 6, y + 14, PAD_L - 12, &POLICE_TEXTE, eteint ? C_LEGENDE : C_TEXTE, nom_cible(k));
    if (etat == PAD_COUPE)
        d_rect(x + 6, y + 9, lt, 1, C_ROUGE);      // barré
    const char *b = NULL;
    char t[12];
    couleur_t cb = C_ATTENTE;
    if (etat == PAD_SOLO)
    {
        b = "SOLO";
        cb = C_BLANC;
    }
    else if (badge == BADGE_DANS)
    {
        snprintf(t, sizeof(t), "DANS %d", dans);
        b = t;
    }
    else if (badge != BADGE_AUCUN)
    {
        b = badge == BADGE_ENTRE ? "ENTRE" : "SORT";
    }
    else if (etat == PAD_COUPE)
    {
        // Le kick et le charley au masculin
        b = k == COUPURE_FUT + FUT_KICK || k == COUPURE_FUT + FUT_CHARLEY ? "COUPÉ" : "COUPÉE";
        cb = C_ALERTE;
    }
    if (b)
        tx(x + 6, y + 26, &POLICE_CAPITALE, cb, b);
    else
        tx_l(x + 6, y + 26, PAD_L - 10, &POLICE_PETITE, eteint ? C_ETEINT : (sonne ? C_TEXTE : C_SECOND),
             nom_du_son(k));
    for (int i = 0; i < NB_PAS; i++)
    {
        couleur_t col;
        if (i == tete && !eteint)
            col = C_BLANC;
        else if (pas >> i & 1)
            col = eteint ? C_ETEINT : (sonne ? c : melange(fond, c, 10));
        else
            col = eteint ? C_RELEVE : C_CASE;
        d_rect(x + 6 + i * 3, y + PAD_H - 9, 2, 4, col);
    }
    if (etat == PAD_SOLO)
        cadre2(x, y, PAD_L, PAD_H, 6, C_BLANC);
    else if (badge != BADGE_AUCUN)
        cadre2(x, y, PAD_L, PAD_H, 6, C_ATTENTE);
    d_clip_tout();
}

// Suivante, en grand : la scène d'après et quand elle partirait ; touchée,
// elle attend son départ (de la couleur d'attente ; toucher encore :
// annuler) ; sur la dernière scène, la fin du set.
static void bouton_suivante(void)
{
    const int x = 44, y = 4, l = 208, h = 36;
    ajouter(W_BOUTON, B_SUIVANTE, x, y, l, h);
    bool joue = seq_joue(), f = focus(W_BOUTON, B_SUIVANTE);
    int a = joue ? seq_scene_en_attente() : SCENE_AUCUNE;
    bool attente = a != SCENE_AUCUNE && a != scene_courante();
    int s = attente ? a : scene_suivante();
    char quand[24];
    static const char *const DEPARTS[NB_DEPARTS] = { "à la mesure", "aux 4 mesures", "fin du cycle" };
    if (attente)
        texte_dans(quand, sizeof(quand), seq_scene_reste());
    else
        snprintf(quand, sizeof(quand), "%s", joue ? DEPARTS[P->depart] : "tout de suite");
    const char *cap = attente ? "EN ATTENTE" : (s == SCENE_FIN ? "FIN DU SET" : "SUIVANTE");
    uint32_t sg = sig_texte(sig_texte(sig(sig(sig(s, attente), f), joue), quand), nom_scene(s));
    if (!zone(cle(W_BOUTON, B_SUIVANTE), sg))
        return;
    sous(x, y, l, h);
    if (attente)
    {
        d_arrondi(x, y, l, h, 6, melange(C_CASE, C_ATTENTE, 2));
        cadre2(x, y, l, h, 6, C_ATTENTE);
    }
    else
    {
        d_panneau(x, y, l, h, 6, C_RELEVE, C_GRIS7);
    }
    if (f)
        d_cadre(x, y, l, h, 6, C_BLANC);
    tx(x + 10, y + 13, &POLICE_CAPITALE, attente ? C_ATTENTE : C_LEGENDE, cap);
    tx_l(x + 10, y + 29, 160, &POLICE_FORTE, C_TEXTE, nom_scene(s));
    tx_d(x + 180, y + 13, &POLICE_PETITE, attente ? C_ATTENTE : C_SECOND, quand);
    d_icone(x + 186, y + 11, s == SCENE_FIN ? ICONE_ARRET : ICONE_SUIVANTE, attente ? C_ATTENTE : C_TEXTE);
    d_clip_tout();
}

static void page_jouer(void)
{
    bool rejoue = seq_joue() && seq_scene_en_attente() == scene_courante();
    bouton_p(B_REJOUER, 4, 4, 36, 36, ICONE_PRECEDENTE, NULL, rejoue ? STYLE_ATTENTE : STYLE_NORMAL, &POLICE_TEXTE,
             6);
    bouton_suivante();
    for (int k = 0; k < NB_COUPURES; k++)
        pad(k);
    int n = ecarts();
    char t[32];
    if (n)
        snprintf(t, sizeof(t), "Revenir à la scène · %d", n);
    else
        snprintf(t, sizeof(t), "Revenir à la scène");
    bouton_p(B_REVENIR, 4, 138, 122, 22, ICONE_REVENIR_12, t, n ? STYLE_ATTENTE : STYLE_NORMAL, &POLICE_PETITE, 4);
    bouton_p(B_GARDER, 130, 138, 122, 22, ICONE_GARDER_12, "Garder dans la scène", STYLE_NORMAL, &POLICE_PETITE,
             4);
}

// Live › Scènes : préparer le set. Le tempo (− et +, glisser, taper) et
// quand une scène part ; les huit scènes ; la scène choisie : son cycle,
// Garder ici, Renommer.

static void carte_scene(int k)
{
    const int x = 4 + (k % 4) * 63, y = 30 + (k / 4) * 48, l = PAD_L, h = 44;
    ajouter(W_SCENE, k, x, y, l, h);
    bool existe = k < P->nb_scenes, lecture = seq_joue();
    bool joue = existe && lecture && k == scene_jouee();
    bool jouee = existe && lecture && k < scene_jouee();
    bool attente = existe && lecture && seq_scene_en_attente() == k;
    bool choisie = existe && k == U.scene;
    const scene_t *sc = &P->scenes[k];
    uint32_t sg = sig(sig(sig(sig(sig(k, existe), joue), jouee), attente), choisie);
    if (existe)
        sg = sig(sig(sig_texte(sg, sc->nom), sc->cycle), sc->jouent);
    if (!zone(cle(W_SCENE, k), sg))
        return;
    sous(x, y, l, h);
    if (!existe)
    {
        d_pointilles(x, y, l, h, C_CREUX);
        d_icone(x + (l - 14) / 2, y + 15, ICONE_PLUS, C_LEGENDE);
        d_clip_tout();
        return;
    }
    couleur_t fond = joue ? C_TEXTE : (jouee ? melange(C_PANNEAU, C_BLANC, 1) : C_PANNEAU);
    couleur_t encre = joue ? C_FACADE : C_TEXTE;
    d_arrondi(x, y, l, h, 6, fond);
    txf(x + 6, y + 11, &POLICE_CAPITALE, joue ? C_FACADE : C_LEGENDE, "%d", k + 1);
    if (joue)
        d_icone(x + 13, y + 3, ICONE_LECTURE_10, C_FACADE);
    for (int t = 0; t <= NB_PISTES; t++)
        d_rect(x + 33 + t * 4, y + 6, 3, 3,
               sc->jouent >> t & 1 ? COUL[t] : (joue ? melange(C_TEXTE, C_FACADE, 10) : C_CREUX));
    tx_l(x + 6, y + 25, l - 9, &POLICE_TEXTE, encre, sc->nom);
    txf(x + 6, y + 37, &POLICE_PETITE, joue ? melange(C_TEXTE, C_FACADE, 8) : C_SECOND, "%d mes.", sc->cycle);
    if (attente)
        cadre2(x, y, l, h, 6, C_ATTENTE);
    else if (choisie)
        d_cadre(x, y, l, h, 6, C_BLANC);
    d_clip_tout();
}

static void page_scenes(void)
{
    // Le tempo : − et +, la valeur (glisser, ou A et la croix), taper.
    support_debut(4, 4, 92, 22, 4, C_PANNEAU, 0);
    if (zone(cle(W_DECOR, 200), 1))
    {
        for (int k = 0; k < 2; k++)
        {
            sous(k ? 73 : 26, 4, 1, 22);
            d_rect(k ? 73 : 26, 9, 1, 12, C_RELEVE);
            d_clip_tout();
        }
    }
    bouton_p(B_TEMPO_MOINS, 4, 4, 22, 22, ICONE_MOINS, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    bouton_p(B_TEMPO_PLUS, 74, 4, 22, 22, ICONE_PLUS, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    ajouter(W_CHAMP, F_TEMPO, 27, 4, 46, 22);
    bool ft = focus(W_CHAMP, F_TEMPO);
    if (zone(cle(W_CHAMP, F_TEMPO), sig(sig(P->tempo, ft), P->horloge)))
    {
        sous(27, 4, 46, 22);
        if (ft)
            d_cadre(27, 5, 46, 20, 3, C_BLANC);
        char t[8];
        snprintf(t, sizeof(t), "%d", P->tempo);
        int w = d_largeur(&POLICE_FORTE, t) + 3 + d_largeur(&POLICE_CAPITALE, "BPM");
        int x0 = 27 + (46 - w) / 2;
        x0 += tx(x0, 19, &POLICE_FORTE, P->horloge ? C_LEGENDE : C_TEXTE, t) + 3;
        tx(x0, 19, &POLICE_CAPITALE, C_LEGENDE, "BPM");
        d_clip_tout();
    }
    support_fin();
    bouton_p(B_TAPER, 100, 4, 40, 22, -1, "Taper", STYLE_NORMAL, &POLICE_PETITE, 4);

    // Quand une scène part
    static const char *const DEPARTS[NB_DEPARTS] = { "1 mes.", "4 mes.", "Fin" };
    support_debut(144, 4, 108, 22, 4, C_PANNEAU, 0);
    for (int k = 0; k < NB_DEPARTS; k++)
    {
        int x = 144 + k * 36;
        ajouter(W_BOUTON, B_DEPART + k, x, 4, 36, 22);
        bool choisi = P->depart == k, f = focus(W_BOUTON, B_DEPART + k);
        if (!zone(cle(W_BOUTON, B_DEPART + k), sig(sig(k, choisi), f)))
            continue;
        sous(x, 4, 36, 22);
        if (choisi)
            d_panneau(x + 2, 6, 32, 18, 3, C_RELEVE, C_GRIS7);
        if (f)
            d_cadre(x + 2, 6, 32, 18, 3, C_BLANC);
        tx_c(x, base_centree(4, 22, &POLICE_PETITE), 36, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, DEPARTS[k]);
        d_clip_tout();
    }
    support_fin();

    for (int k = 0; k < NB_SCENES; k++)
        carte_scene(k);

    // La scène choisie : son cycle, Garder ici, Renommer
    const scene_t *sc = &P->scenes[borner(U.scene, 0, P->nb_scenes - 1)];
    support_debut(4, 128, 110, 26, 4, C_PANNEAU, 0);
    if (zone(cle(W_DECOR, 202), sc->cycle))
    {
        sous(26, 128, 66, 26);
        char n[8];
        snprintf(n, sizeof(n), "%d", sc->cycle);
        int w = d_largeur(&POLICE_CAPITALE, "CYCLE") + 4 + d_largeur(&POLICE_FORTE, n) + 2
                + d_largeur(&POLICE_PETITE, "mes.");
        int x0 = 26 + (66 - w) / 2;
        x0 += tx(x0, 145, &POLICE_CAPITALE, C_LEGENDE, "CYCLE") + 4;
        x0 += tx(x0, 145, &POLICE_FORTE, C_TEXTE, n) + 2;
        tx(x0, 145, &POLICE_PETITE, C_SECOND, "mes.");
        d_clip_tout();
    }
    bouton_p(B_CYCLE_MOINS, 4, 128, 22, 26, ICONE_GAUCHE, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    bouton_p(B_CYCLE_PLUS, 92, 128, 22, 26, ICONE_DROITE, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    support_fin();
    bouton_p(B_GARDER_ICI, 118, 128, 70, 26, ICONE_GARDER_12, "Garder ici", STYLE_NORMAL, &POLICE_PETITE, 4);
    bouton_p(B_RENOMMER_SCENE, 192, 128, 60, 26, -1, "Renommer", STYLE_NORMAL, &POLICE_PETITE, 4);
}

// Live › Gestes : le filtre en XY (le centre, c'est le son tel qu'il est ;
// il y revient au relâcher), sur les pistes choisies ; Break, Roulement et
// Écho, à tenir au doigt ou par Y, X et B.

// (Sa place et celle des gestes viennent du fragment du nuage, qui serre la
// page quand son carré est là : ui_nuage_live.h.)
static void pave_xy(void)
{
    const place_t c = nuage_place_xy(0);
    const int x0 = c.x, y0 = c.y, l = c.l, h = c.h;
    ajouter(W_XY, 0, x0, y0, l, h);
    int px = U.xy_x * (l / 2 - 7) / 69, py = U.xy_y * (h / 2 - 7) / 51;
    if (!zone(cle(W_XY, 0), sig(sig(sig(sig(sig(U.xy_x, U.xy_y), U.cibles), 1), x0), l)))
        return;
    sous(x0, y0, l, h);
    d_arrondi(x0, y0, l, h, 6, C_PANNEAU);
    couleur_t grille = melange(C_PANNEAU, C_CASE, 8);
    for (int k = 1; k <= 3; k += 2)
    {
        d_rect(x0 + l * k / 4, y0 + 6, 1, h - 12, grille);
        d_rect(x0 + 6, y0 + h * k / 4, l - 12, 1, grille);
    }
    d_rect(x0 + l / 2, y0 + 6, 1, h - 12, C_CASE);
    d_rect(x0 + 6, y0 + h / 2, l - 12, 1, C_CASE);
    tx(x0 + 6, y0 + 13, &POLICE_CAPITALE, C_LEGENDE, "FILTRE");
    char t[32];
    snprintf(t, sizeof(t), "%+d · %+d", U.xy_x * 2 / 3, -U.xy_y * 4 / 3);
    tx_d(x0 + l - 6, y0 + 13, &POLICE_PETITE, U.cibles ? C_TEXTE : C_LEGENDE, U.cibles ? t : "aucune piste");
    tx(x0 + 6, y0 + h - 6, &POLICE_PETITE, C_LEGENDE, "– sombre");
    tx_d(x0 + l - 6, y0 + h - 6, &POLICE_PETITE, C_LEGENDE, "clair +");
    int cx = x0 + l / 2, cy = y0 + h / 2;
    d_ligne(cx, cy, cx + px, cy + py, C_SECOND);
    d_arrondi(cx - 2, cy - 2, 5, 5, 2, C_SECOND);
    d_arrondi(cx + px - 8, cy + py - 8, 16, 16, 8, C_PANNEAU);
    d_arrondi(cx + px - 6, cy + py - 6, 12, 12, 6, C_BLANC);
    d_clip_tout();
}

static void geste_pad(int g)
{
    static const char *const NOMS[NB_GESTES] = { "Break", "Roulement", "Écho" };
    static const char *const QUOI[NB_GESTES] = { "kick et basse", "caisse · 1/16", "lancer" };
    static const char *const TOUCHES_G[NB_GESTES] = { "Y", "X", "B" };
    static const char *const COURTS[NB_GESTES] = { "Break", "Roul.", "Écho" };
    const place_t c = nuage_place_geste(g);
    const int x = c.x, y = c.y, l = c.l, h = c.h;
    ajouter(W_GESTE, g, x, y, l, h);
    bool tenu = U.geste[g];
    if (!zone(cle(W_GESTE, g), sig(sig(sig(g, tenu), x), l)))
        return;
    sous(x, y, l, h);
    d_arrondi(x, y, l, h, 6, tenu ? C_TEXTE : melange(C_CASE, C_BLANC, 1));
    if (!tenu)
        d_cadre(x, y, l, h, 6, C_RELEVE);
    if (l < 80)
    {
        // Serré (le carré du nuage est là) : son nom court, sa touche dessous.
        const int xt = x + (l - 16) / 2;
        tx_c(x, y + 14, l, &POLICE_PETITE, tenu ? C_FACADE : C_TEXTE, COURTS[g]);
        d_arrondi(xt, y + 18, 16, 14, 3, tenu ? melange(C_TEXTE, C_FACADE, 4) : C_CASE);
        if (!tenu)
            d_rect(xt + 2, y + 31, 12, 1, C_CREUX);
        tx_c(xt, y + 28, 16, &POLICE_CAPITALE, tenu ? C_FACADE : C_TEXTE, TOUCHES_G[g]);
        d_clip_tout();
        return;
    }
    tx(x + 8, y + 16, &POLICE_TEXTE, tenu ? C_FACADE : C_TEXTE, NOMS[g]);
    tx(x + 8, y + 28, &POLICE_PETITE, tenu ? melange(C_TEXTE, C_FACADE, 8) : C_LEGENDE,
       tenu && g == GESTE_BREAK ? "lâcher : le 1" : QUOI[g]);
    d_arrondi(x + l - 22, y + 4, 16, 14, 3, tenu ? melange(C_TEXTE, C_FACADE, 4) : C_CASE);
    if (!tenu)
        d_rect(x + l - 20, y + 17, 12, 1, C_CREUX);
    tx_c(x + l - 22, y + 14, 16, &POLICE_CAPITALE, tenu ? C_FACADE : C_TEXTE, TOUCHES_G[g]);
    d_clip_tout();
}

static void cible_filtre(int t)
{
    const int x = 4 + t * 62, y = 126, l = 58, h = 24;
    ajouter(W_CIBLE, t, x, y, l, h);
    bool choisi = U.cibles >> t & 1;
    if (!zone(cle(W_CIBLE, t), sig(t, choisi)))
        return;
    sous(x, y, l, h);
    couleur_t c = COUL[t];
    d_arrondi(x, y, l, h, 4, choisi ? melange(C_CASE, c, 4) : C_PANNEAU);
    d_arrondi(x + 7, y + 9, 5, 5, 2, choisi ? c : melange(C_PANNEAU, c, 6));
    tx_l(x + 17, y + 16, l - 19, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, NOMS_PISTES[t]);
    d_clip_tout();
}

static void page_gestes(void)
{
    pave_xy();
    for (int g = 0; g < NB_GESTES; g++)
        geste_pad(g);
    for (int t = 0; t < NB_PISTES; t++)
        cible_filtre(t);
    nuage_dessiner();           // son carré et ses deux gestes, s'il est là (ui_nuage_live.h)
}

// Live › Mixage : six tranches, les quatre pistes, toute la batterie et le
// général. Chacune : l'écho (le niveau de l'écho pour le général) à
// glisser, le volume (un curseur qui suit le doigt), couper ; une piste hors
// de la scène est sombre, sans rouge.

#define MIX_Y 4
#define MIX_HAUT (MIX_Y + 64)   // la course du curseur
#define MIX_BAS (MIX_Y + 122)

static int champ_echo_de(int i)
{
    return i == 5 ? F_ECHO_N : F_MIX_ECHO + i;
}

static int champ_volume_de(int i)
{
    return i == 5 ? F_VOLUME : F_MIX_VOLUME + i;
}

static void tranche_mix(int i)
{
    const int x = 3 + i * 42, y = MIX_Y, l = 40, h = 154;
    bool general = i == 5;
    couleur_t c = general ? C_TEXTE : COUL[i];
    int ide = champ_echo_de(i), idv = champ_volume_de(i);
    ajouter(W_CHAMP, ide, x, y + 22, l, 24);
    ajouter(W_CHAMP, idv, x, y + 58, l, 70);
    support_debut(x, y, l, h, 5, C_PANNEAU, 0);
    if (zone(cle(W_DECOR, 210 + i), 1))
    {
        sous(x, y, l, h);
        d_arrondi(x + 6, y + 3, l - 12, 2, 1, c);
        tx_c(x, y + 16, l, &POLICE_PETITE, C_TEXTE, general ? "Général" : NOMS_PISTES[i]);
        tx_c(x, y + 28, l, &POLICE_CAPITALE, C_LEGENDE, general ? "NIVEAU" : "ÉCHO");
        if (general)
            tx_c(x, y + 143, l, &POLICE_CAPITALE, C_LEGENDE, "SORTIE");
        d_clip_tout();
    }

    // L'écho : une pilule, à glisser
    int e = champ_lire(ide);
    bool fe = focus(W_CHAMP, ide);
    if (zone(cle(W_CHAMP, ide), sig(sig(e, fe), i)))
    {
        sous(x + 3, y + 30, l - 6, 14);
        d_arrondi(x + 5, y + 31, 30, 12, 3, C_CREUX);
        int plein = 30 * e / 127;
        if (plein > 1)
            d_arrondi(x + 5, y + 31, plein, 12, 3, melange(C_CREUX, c, 6));
        char t[12];
        snprintf(t, sizeof(t), "%d", e);
        tx_c(x + 5, y + 40, 30, &POLICE_PETITE, C_TEXTE, t);
        if (fe)
            d_cadre(x + 4, y + 30, 32, 14, 3, C_BLANC);
        d_clip_tout();
    }

    // Le volume : sa valeur, la course, le curseur ; le général montre les
    // niveaux de sortie à côté.
    bool coupe = !general && est_coupe(i);
    int v = champ_lire(idv);
    bool fv = focus(W_CHAMP, idv);
    int hg = general ? hauteur_niveau(U.ng) : 0, hd = general ? hauteur_niveau(U.nd) : 0;
    if (zone(cle(W_CHAMP, idv), sig(sig(sig(sig(sig(v, fv), coupe), hg), hd), i)))
    {
        sous(x, y + 46, l, 82);
        char t[8];
        snprintf(t, sizeof(t), "%d", v);
        tx_c(x, y + 58, l, &POLICE_FORTE, coupe ? C_LEGENDE : C_TEXTE, t);
        int cap = MIX_BAS - (MIX_BAS - MIX_HAUT) * v / 127;
        d_arrondi(x + 18, MIX_HAUT, 4, MIX_BAS - MIX_HAUT, 2, C_CREUX);
        if (MIX_BAS > cap)
            d_arrondi(x + 18, cap, 4, MIX_BAS - cap, 2, coupe ? C_ETEINT : c);
        if (general)
        {
            for (int k = 0; k < 2; k++)
            {
                int n = k ? hd : hg, hh = (MIX_BAS - MIX_HAUT) * n / 33;
                d_rect(x + 27 + k * 4, MIX_HAUT, 2, MIX_BAS - MIX_HAUT, C_CASE);
                if (hh)
                {
                    d_rect(x + 27 + k * 4, MIX_BAS - hh, 2, hh, C_OK);
                    d_rect(x + 27 + k * 4, MIX_BAS - hh, 2, hh < 4 ? hh : 4, n >= 30 ? C_ALERTE : C_ATTENTE);
                }
            }
        }
        d_arrondi(x + 5, cap - 5, 30, 10, 3, C_IVOIRE);
        d_rect(x + 9, cap, 22, 1, C_IVOIRE_OMBRE);
        if (fv)
            d_cadre(x + 4, cap - 6, 32, 12, 3, C_BLANC);
        d_clip_tout();
    }

    // Couper (à la mesure ; L tenu : tout de suite), ou hors de la scène
    if (!general)
    {
        bool dans = P->scenes[scene_courante()].jouent >> i & 1;
        bool attend = seq_coupures_en_attente() >> i & 1;
        bool hors = coupe && !dans;
        const char *t = hors ? "Hors" : (coupe ? "Coupée" : "Couper");
        int style = attend ? STYLE_ATTENTE : (hors ? STYLE_DISCRET : (coupe ? STYLE_DANGER : STYLE_NORMAL));
        bouton_p(B_MIX_COUPER + i, x + 3, y + 128, 34, 22, -1, t, style, &POLICE_PETITE, 4);
    }
    support_fin();
}

static void page_mixage(void)
{
    for (int i = 0; i < 6; i++)
        tranche_mix(i);
}

// La valeur d'un champ de la table de mixage touché en (px, py) : l'écho
// suit la pilule, le volume la course du curseur.
static bool champ_mix(int id)
{
    return (id >= F_MIX_VOLUME && id < F_MIX_ECHO + NB_PISTES + 1)
           || (U.page == PAGE_MIXAGE && (id == F_VOLUME || id == F_ECHO_N));
}

static void toucher_mix(const widget_t *w, int px, int py)
{
    bool echo = w->id == F_ECHO_N || (w->id >= F_MIX_ECHO && w->id < F_MIX_ECHO + NB_PISTES + 1);
    int v = echo ? (px - (w->x + 5)) * 127 / 30 : (MIX_BAS - py) * 127 / (MIX_BAS - MIX_HAUT);
    v = borner(v, 0, 127);
    if (v != champ_lire(w->id))
        champ_ecrire(w->id, v);
}

// L'écran du haut en Live : un tableau de bord. La scène, sa mesure et son
// cycle en segments (pendant Break : ce qui est coupé et quand ça revient) ;
// ce qui vient ensuite et quand ; l'accord, le suivant et quand ; le set.

static void haut_live(void)
{
    bool joue = seq_joue();
    int s = scene_courante();
    const scene_t *sc = &P->scenes[s];
    uint32_t t = seq_impulsion();
    int mesure = joue ? (int)(seq_scene_impulsions() / MESURE_I % sc->cycle) + 1 : 0;
    int temps = joue ? (int)(t / PPQN % 4) + 1 : 1;
    uint32_t reste_mesure = MESURE_I - t % MESURE_I;
    bool brk = U.geste[GESTE_BREAK] || (U.break_coupes & seq_coupures_en_attente() & JOUENT_TOUT);
    int n = ecarts();

    // La scène, ou la bannière de Break
    uint32_t sg = brk ? sig(sig(sig(1, U.geste[GESTE_BREAK]), joue ? temps : 0), joue ? temps_avant(reste_mesure) : 0)
                      : sig(sig(sig(sig(sig(sig(2, s), joue), mesure), sc->cycle), n > 0), P->nb_scenes);
    if (zone(cle(W_DECOR, 220), sig_texte(sg, sc->nom)))
    {
        sous(4, 21, 248, 54);
        if (brk)
        {
            d_panneau(4, 21, 248, 54, 6, melange(C_FACADE, C_BLANC, 1), C_CASE);
            d_cadre(4, 21, 248, 54, 6, C_BLANC);
            tx(10, 32, &POLICE_CAPITALE, C_BLANC, "BREAK · KICK ET BASSE COUPÉS");
            tx(10, 59, &POLICE_GRANDE, C_TEXTE, U.geste[GESTE_BREAK] ? "Lâche sur le 1" : "Retour sur le 1");
            if (joue)
            {
                tx_d(246, 32, &POLICE_CAPITALE, C_LEGENDE, "LA MESURE");
                for (int b = 0; b < 4; b++)
                    d_arrondi(194 + b * 14, 49, 10, 10, 5, b < temps ? C_BLANC : C_CREUX);
                char d[24];
                texte_dans(d, sizeof(d), reste_mesure);
                tx_d(246, 71, &POLICE_PETITE, C_ATTENTE, d);
            }
        }
        else
        {
            d_panneau(4, 21, 248, 54, 6, C_FACADE, C_CASE);
            int x = 10 + txf(10, 32, &POLICE_CAPITALE, C_LEGENDE, "SCÈNE %d / %d", s + 1, P->nb_scenes);
            if (n)
            {
                int w = d_largeur(&POLICE_CAPITALE, "MODIFIÉE") + 8;
                d_arrondi(x + 6, 24, w, 11, 3, melange(C_FACADE, C_ATTENTE, 3));
                tx(x + 10, 32, &POLICE_CAPITALE, C_ATTENTE, "MODIFIÉE");
            }
            tx_l(10, 60, 170, &POLICE_GRANDE, C_TEXTE, sc->nom);
            char m[16];
            if (joue)
            {
                tx_d(246, 32, &POLICE_CAPITALE, C_LEGENDE, "MESURE");
                snprintf(m, sizeof(m), "/ %d", sc->cycle);
                int w = tx_d(246, 60, &POLICE_TEXTE, C_LEGENDE, m);
                snprintf(m, sizeof(m), "%d", mesure);
                tx_d(246 - w - 3, 60, &POLICE_GRANDE, C_TEXTE, m);
            }
            else
            {
                tx_d(246, 32, &POLICE_CAPITALE, C_ATTENTE, "PRÊTE");
                snprintf(m, sizeof(m), "%d mesure%s", sc->cycle, sc->cycle > 1 ? "s" : "");
                tx_d(246, 60, &POLICE_TEXTE, C_LEGENDE, m);
            }
            for (int b = 0; b < sc->cycle; b++)
            {
                int xa = 10 + b * 236 / sc->cycle, xb = 10 + (b + 1) * 236 / sc->cycle;
                couleur_t col = b < mesure - 1 ? C_SECOND : (b == mesure - 1 && joue ? C_BLANC : C_CREUX);
                d_rect(xa, 66, xb - xa - 2 > 1 ? xb - xa - 2 : 1, 4, col);
            }
        }
        d_clip_tout();
    }

    // Ensuite : ce qui attend et quand, ou ce que lancerait Suivante
    int a = joue ? seq_scene_en_attente() : SCENE_AUCUNE;
    bool attente = a != SCENE_AUCUNE;
    int e = attente ? a : scene_suivante();
    char quand[24];
    if (attente)
        texte_dans(quand, sizeof(quand), seq_scene_reste());
    else
        snprintf(quand, sizeof(quand), "sur Suivante");
    if (zone(cle(W_DECOR, 221), sig_texte(sig_texte(sig(sig(sig(3, e), attente), a == s), quand), nom_scene(e))))
    {
        sous(4, 79, 122, 34);
        d_panneau(4, 79, 122, 34, 6, C_FACADE, C_CASE);
        if (attente)
            d_cadre(4, 79, 122, 34, 6, melange(C_FACADE, C_ATTENTE, 9));
        tx(10, 90, &POLICE_CAPITALE, attente ? C_ATTENTE : C_LEGENDE, a == s ? "ENCORE" : "ENSUITE");
        tx_d(120, 90, &POLICE_PETITE, attente ? C_ATTENTE : C_SECOND, quand);
        tx_l(10, 106, 110, &POLICE_FORTE, C_TEXTE, nom_scene(e));
        d_clip_tout();
    }

    // L'accord, le suivant, et dans combien de temps (à l'arrêt : ceux du
    // départ)
    int ia = joue ? borner(seq_accord(), 0, P->nb_accords - 1) : 0, total = 0, fin = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        total += P->accords[i].duree;
        if (i <= ia)
            fin = total;
    }
    int pos = joue && total ? (int)(t / PPQN % (uint32_t)total) : 0;
    int dans_t = fin - pos > 0 ? fin - pos : P->accords[ia].duree;
    int is = (ia + 1) % P->nb_accords;
    const accord_t *ac = &P->accords[ia], *as = &P->accords[is];
    uint32_t sa = sig(sig(sig(sig(4, ia), is), dans_t), (uint32_t)(ac->fond | ac->qualite << 4 | as->fond << 12
                                                                   | as->qualite << 16));
    sa = sig(sig(sig(sa, ac->renv | ac->voicing << 4), as->renv | as->voicing << 4), P->tonique << 4 | P->mode);
    if (zone(cle(W_DECOR, 222), sa))
    {
        sous(130, 79, 122, 34);
        d_panneau(130, 79, 122, 34, 6, C_FACADE, C_CASE);
        tx(136, 90, &POLICE_CAPITALE, C_LEGENDE, "ACCORD");
        char d[24];
        snprintf(d, sizeof(d), "dans %d t.", dans_t);
        tx_d(246, 90, &POLICE_PETITE, C_SECOND, d);
        char nom[24], deg[8];
        accord_nom(ac, nom);
        degre_de(ac, deg);
        int x = 136 + tx(136, 106, &POLICE_FORTE, COUL[PISTE_ACCORDS], nom);
        if (deg[0])
            x += 3 + tx(x + 3, 106, &POLICE_PETITE, C_LEGENDE, deg);
        d_icone(x + 4, 97, ICONE_DROITE_10, C_SECOND);     // la police n'a pas de flèche
        x += 14;
        accord_nom(as, nom);
        tx_l(x + 3, 106, 246 - x - 3, &POLICE_FORTE, C_TEXTE, nom);
        d_clip_tout();
    }

    // Le set : ses scènes dans l'ordre, toutes de la même largeur ; celle
    // qui joue en clair, celle qui attend encadrée, la tête à sa place dans
    // le cycle.
    const int x0 = 4, ys = 125, hs = 20, ls = 248, nb = P->nb_scenes;
    int tete = -1;
    if (joue)
    {
        uint32_t cycle = (uint32_t)sc->cycle * MESURE_I;
        tete = x0 + (int)(((uint32_t)s * cycle + seq_scene_impulsions() % cycle) * (uint32_t)ls / ((uint32_t)nb * cycle));
    }
    uint32_t sb = sig(sig(sig(sig(5, joue ? s : -1), a), tete), nb);
    for (int i = 0; i < nb; i++)
        sb = sig_texte(sb, P->scenes[i].nom);
    if (zone(cle(W_DECOR, 223), sb))
    {
        sous(0, 113, LARGEUR, 36);
        int x = x0 + 2 + tx(x0 + 2, 121, &POLICE_CAPITALE, C_LEGENDE, "LE SET");
        txf(x + 4, 121, &POLICE_PETITE, C_LEGENDE, "· %d scène%s, chacune en boucle jusqu’à Suivante", nb,
            nb > 1 ? "s" : "");
        for (int i = 0; i < nb; i++)
        {
            int xa = x0 + i * ls / nb, xb = x0 + (i + 1) * ls / nb;
            couleur_t fond = C_PANNEAU, encre = C_SECOND;
            if (joue && i == s)
            {
                fond = C_TEXTE;
                encre = C_FACADE;
            }
            else if (joue && i < s)
            {
                fond = melange(C_PANNEAU, C_BLANC, 1);
                encre = C_LEGENDE;
            }
            d_arrondi(xa, ys, xb - xa - 2, hs, 3, fond);
            if (joue && i == a)
                cadre2(xa, ys, xb - xa - 2, hs, 3, C_ATTENTE);
            const char *nm = P->scenes[i].nom;
            int lw = d_largeur(&POLICE_PETITE, nm), lc = xb - xa - 6;
            tx_l(xa + 2 + (lw < lc ? (lc - lw) / 2 : 0), ys + 14, lc, &POLICE_PETITE, encre, nm);
        }
        if (tete >= 0)
            d_rect(tete, ys - 2, 1, hs + 4, C_BLANC);
        d_clip_tout();
    }

    // Ce qui joue (un solo : lui seul)
    uint8_t j = projet_jouent(P);
    int solo = seq_solo_cible();
    if (zone(cle(W_DECOR, 224), sig(sig(6, j), solo)))
    {
        sous(0, 156, LARGEUR, 20);
        int x = 6 + tx(6, 168, &POLICE_CAPITALE, C_LEGENDE, solo >= 0 ? "SOLO" : "JOUENT");
        char liste[64] = "";
        if (solo >= 0)
        {
            snprintf(liste, sizeof(liste), "%s", nom_cible(solo));
        }
        else
        {
            for (int c = 0; c <= NB_PISTES; c++)
                if (j >> c & 1)
                {
                    if (liste[0])
                        strcat(liste, " · ");
                    strcat(liste, NOMS_PISTES[c]);
                }
            if (!liste[0])
                snprintf(liste, sizeof(liste), "rien");
        }
        tx_l(x + 6, 168, 244 - x, &POLICE_PETITE, C_TEXTE, liste);
        d_clip_tout();
    }
}

static void dessiner_haut(void)
{
    dessin_ecran(HAUT);
    if (U.accueil > 0)
    {
        haut_accueil();
        return;
    }
    barre_etat();
    entre_deux();
    if (live())
    {
        haut_live();
    }
    else
    {
        switch (U.page)
        {
            case PAGE_PAS: haut_piste(); break;
            case PAGE_ACCORDS: haut_accords(); break;
            case PAGE_SON: haut_son(); break;
            default: haut_connexion(); break;
        }
    }
    entre_deux();
    pied();
}

// Navigation

static int index_de(int c)
{
    for (int i = 0; i < nbW; i++)
        if (cle(W[i].genre, W[i].id) == c)
            return i;
    return -1;
}

// Le rang d'un pas touché, dans la page vue (pour la batterie, un pas du
// fût choisi).
static int rang_du_pas(int id)
{
    return debut_vue() + id % NB_PAS;
}

// L'élément du pas choisi.
static int id_du_pas(void)
{
    return U.pas % NB_PAS;
}

// La croix au bord d'une page de pas : → sur son dernier pas mène au premier
// de la page suivante, ← sur son premier au dernier de la page d'avant (dans
// la longueur), dans la même rangée. Rend faux si elle ne change pas de page.
static bool passer_page(uint32_t dir)
{
    int f = index_de(U.focus);
    if (U.page != PAGE_PAS || f < 0 || W[f].genre != W_PAS || !(dir & (KEY_LEFT | KEY_RIGHT)))
        return false;
    int j = W[f].id % NB_PAS, p = page_vue();
    int q = (dir & KEY_RIGHT) ? (j == NB_PAS - 1 ? p + 1 : -1) : (j == 0 ? p - 1 : -1);
    if (q < 0 || q >= pages_choisies())
        return false;
    U.pas = q * NB_PAS + ((dir & KEY_RIGHT) ? 0 : NB_PAS - 1);
    U.suivre = false;
    U.focus = cle(W_PAS, W[f].id - j + U.pas % NB_PAS);
    return true;
}

static void choisir(const widget_t *w)
{
    if (w->genre == W_PIANO)
        return;
    U.focus = cle(w->genre, w->id);
    if (w->genre == W_PAS)
        U.pas = rang_du_pas(w->id);
    else if (w->genre == W_ACCORD && w->id < P->nb_accords)
        U.accord = w->id;
}

static void deplacer(uint32_t dir)
{
    int f = index_de(U.focus);
    if (f < 0)
    {
        for (int i = 0; i < nbW; i++)
            if (W[i].genre != W_PIANO && W[i].genre != W_ONGLET)
            {
                choisir(&W[i]);
                return;
            }
        return;
    }
    // La vue des sons : ↓ depuis la ligne du nom mène aux sons, sous ‹ et le
    // nom celui de gauche, sous › celui de droite (les onglets, mieux
    // alignés sur le nom, passeraient devant).
    int id = W[f].id;
    if (U.page == PAGE_SON && vue_ouverte() && (dir & KEY_DOWN) && W[f].genre == W_BOUTON
        && (id == B_PRE_PREC || id == B_SONS || id == B_PRE_SUIV))
    {
        int i = index_de(cle(W_PREREGLAGE, id == B_PRE_SUIV ? 1 : 0));
        if (i < 0)              // la carte n'en a qu'un
            i = index_de(cle(W_PREREGLAGE, 0));
        if (i >= 0)
        {
            choisir(&W[i]);
            return;
        }
    }
    int cx = W[f].x * 2 + W[f].l, cy = W[f].y * 2 + W[f].h;
    int meilleur = -1, score_min = 1 << 30;
    for (int i = 0; i < nbW; i++)
    {
        if (i == f || W[i].genre == W_PIANO)
            continue;
        // De la vue des sons, → et ← restent aux sons : le nom, juste au-dessus
        // du premier, passerait devant celui d'à côté.
        if (W[f].genre == W_PREREGLAGE && (dir & (KEY_LEFT | KEY_RIGHT)) && W[i].genre == W_BOUTON && W[i].id == B_SONS)
            continue;
        int dx = W[i].x * 2 + W[i].l - cx, dy = W[i].y * 2 + W[i].h - cy;
        int prim, sec;
        if (dir & KEY_RIGHT) { prim = dx; sec = dy; }
        else if (dir & KEY_LEFT) { prim = -dx; sec = dy; }
        else if (dir & KEY_DOWN) { prim = dy; sec = dx; }
        else { prim = -dy; sec = dx; }
        if (prim <= 0)
            continue;
        int score = prim + 3 * abs(sec);
        if (score < score_min)
        {
            score_min = score;
            meilleur = i;
        }
    }
    if (meilleur >= 0)
        choisir(&W[meilleur]);
}

static void changer_page(int page)
{
    if (page == U.page)
        return;
    seq_lacher_directes();
    U.note_y = -1;
    // Ce qui se tenait au doigt se lâche : le solo, un geste, le filtre.
    if (U.solo)
    {
        seq_solo(-1);
        U.solo = false;
    }
    U.geste_doigt = -1;
    U.xy_tenu = false;
    lots_lacher();
    // La tonalité ouverte et les autres actions des projets se referment.
    U.ton_ouvert = false;
    U.suite = false;
    U.sons_ouverts = false;
    U.sons_fut = false;
    if (page == PAGE_REGLAGES && U.section == SECTION_PROJET && stockage_vivant)
        U.liste_valide = false;
    U.page = page;
    U.focus = -1;
    U.touche = -1;
}

// L'accord choisi prend les notes les plus proches de celui d'avant (le premier : du dernier), on l'entend, puis le suivant est
// choisi : des appuis répétés parcourent la suite.
static void lier_accord(void)
{
    const int n = P->nb_accords, i = borner(U.accord, 0, n - 1);
    if (n > 1)
        accord_lier(&P->accords[(i + n - 1) % n], &P->accords[i]);
    seq_ecouter_accord(&P->accords[i]);
    U.accord = (i + 1) % n;
}

static void inserer_accord(void)
{
    if (P->nb_accords >= NB_ACCORDS)
        return;
    for (int i = P->nb_accords; i > U.accord + 1; i--)
        P->accords[i] = P->accords[i - 1];
    P->accords[U.accord + 1] = P->accords[U.accord];
    P->nb_accords++;
    U.accord++;
    U.focus = cle(W_ACCORD, U.accord);
}

static void supprimer_accord(void)
{
    if (P->nb_accords <= 1)
        return;
    for (int i = U.accord; i < P->nb_accords - 1; i++)
        P->accords[i] = P->accords[i + 1];
    P->nb_accords--;
    U.accord = borner(U.accord, 0, P->nb_accords - 1);
    U.focus = cle(W_ACCORD, U.accord);
}

static void sauver_config(void)
{
    if (stockage_pret())
        config_ecrire(C);
}

// Le projet dans le fichier de son nom, venu de « actuel » ("" : une
// copie) : il devient le projet en cours de la carte, et le choisi de la
// liste.
static bool enregistrer(const char *actuel)
{
    char fichier[FICHIER_MAX];
    if (!stockage_enregistrer(actuel, P, fichier))
        return false;
    strcpy(C->fichier, fichier);
    strcpy(U.choix, fichier);
    sauver_config();
    U.liste_valide = false;
    return true;
}

// Passer à TakoTakt Lab. D'abord tout se tait et l'écran le dit ; la carte se
// lit quelques images plus tard, le message devant les yeux et les fins de notes
// parties au Mac.
#define DEPART_IMAGES 8
static char chemin_lab[AUTRE_CHEMIN];

void ui_autre_jeu(void)
{
    if (!autre_jeu_ici() || est_miroir() || U.depart_images)
        return;
    if (!stockage_pret())
    {
        message(MSG_ALERTE, "Pas de carte : pas de Lab");
        return;
    }
    if (!autre_jeu_trouver(ROM_LAB, chemin_lab))
    {
        message(MSG_ALERTE, ROM_LAB " n'est pas sur la carte");
        return;
    }
    seq_lacher_directes();
    U.note_y = -1;
    if (seq_joue())
        seq_arret();
    if (atelier_occupe())
        atelier_arreter();      // ses sons ouverts se ferment, et l'Atelier l'apprend, le temps qu'on parte
    message(MSG_ATTENTE, "TakoTakt Lab s'ouvre…");
    U.depart_images = DEPART_IMAGES;
}

// La ROM du Lab d'abord, en entier : tant qu'elle n'est pas en mémoire, rien
// n'est quitté. Puis le projet tel qu'il est, pour le retour, et le réseau.
static void partir_au_lab(void)
{
    samples_oublier();      // sa place ; ui_tache les relit si on reste
    int lu = autre_jeu_charger(chemin_lab);
    if (lu != AUTRE_PRET)
    {
        message(MSG_ALERTE, lu == AUTRE_MEMOIRE ? "Pas assez de mémoire pour le Lab" : ROM_LAB " ne se lit pas");
        return;
    }
    ensemble_quitter();
    reseau_fermer_session();        // le BY part pendant que la carte s'écrit
    if (!stockage_reprise_garder(P))
    {
        autre_jeu_oublier();
        message(MSG_ALERTE, "Échec de l'écriture");
        return;
    }
    sauver_config();
    reseau_couper();
    autre_jeu_partir();
}

// L'envoi d'un projet : un projet reçu d'un chef (ou illisible) ; chez le
// chef, son envoi fini.
static void messages_envoi(void)
{
    const envoi_t *v = ensemble_envoi();
    if (v->recus != U.recus_vus)
    {
        U.recus_vus = v->recus;
        if (v->pret && U.page == PAGE_REGLAGES && U.section == SECTION_ENSEMBLE)
            message(MSG_ATTENTE, "Projet reçu de %s", v->de);
        else if (v->pret)
            message(MSG_ATTENTE, "Projet reçu : Réglages › Ensemble");
    }
    if (v->illisibles != U.illisibles_vus)
    {
        U.illisibles_vus = v->illisibles;
        message(MSG_ALERTE, "Projet reçu illisible (autre version)");
    }
    if (U.envoi_suivi && !v->actif)
    {
        U.envoi_suivi = false;
        int recus = 0, tous = 0;
        for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        {
            if (v->membres[aid].etat == ENVOI_RIEN)
                continue;
            tous++;
            recus += v->membres[aid].etat == ENVOI_RECU;
        }
        if (tous && recus == tous)
            message(MSG_OK, "« %s » reçu par %d DS", v->nom, recus);
        else if (tous)
            message(MSG_ALERTE, "Projet reçu par %d DS sur %d", recus, tous);
    }
}

// Un morceau de l'Atelier est sur la carte : choisi dans la liste, il ne reste
// qu'à l'ouvrir. Ses sons sont dans la famille Carte.
static void morceau_du_mac(void)
{
    char fichier[FICHIER_MAX];
    ui_message("« %s » reçu du Mac", atelier_range(fichier));
    lister_sons(entre_deux);
    rafraichir_liste();
    strcpy(U.choix, fichier);
    for (int i = 0; i < U.nb_liste; i++)
        if (!strcmp(liste_projets[i].fichier, fichier))
        {
            if (i < U.liste_haut || i >= U.liste_haut + LIGNES_LISTE)
                U.liste_haut = borner(i - 1, 0, U.nb_liste > LIGNES_LISTE ? U.nb_liste - LIGNES_LISTE : 0);
            if (U.page == PAGE_REGLAGES && U.section == SECTION_PROJET)
                U.focus = cle(W_PROJET, i - U.liste_haut);
        }
}

// L'envoi à l'Atelier, ou ce qui en vient, fini : comment.
static void messages_atelier(void)
{
    const int e = atelier_etat(NULL);
    if (e == ATELIER_RIEN || atelier_occupe())
        return;
    switch (e)
    {
        case ATELIER_RANGE: morceau_du_mac(); break;
        case ATELIER_ILLISIBLE: message(MSG_ALERTE, "Cette DS ne sait pas le lire"); break;
        case ATELIER_PLEINE: message(MSG_ALERTE, "La carte est pleine"); break;
        case ATELIER_CARTE: message(MSG_ALERTE, "Échec de l'écriture"); break;
        case ATELIER_RECU: message(MSG_OK, "Le morceau est dans l'Atelier"); break;
        case ATELIER_REFUSE: message(MSG_ALERTE, "L'Atelier ne sait pas le lire : mets-le à jour"); break;
        case ATELIER_SANS_WIFI:
            message(MSG_ALERTE, C->wifi ? "Pas de Wi-Fi : Réglages › MIDI" : "Choisis un réseau : Réglages › MIDI");
            break;
        case ATELIER_ABSENT:
            message(MSG_ALERTE, atelier_recoit() ? "Rien n'est venu du Mac" : "Aucun Atelier : ouvre son onglet Wi-Fi");
            break;
        default: message(MSG_ALERTE, "L'Atelier ne répond plus"); break;
    }
    atelier_arreter();
}

// En Live, START lance la scène choisie, et arrête au premier temps de la
// mesure suivante (encore : tout de suite).
static void lecture(void)
{
    // Un membre d'un ensemble demande au chef, qui lance ou arrête pour tous.
    if (seq_role() == ENS_MEMBRE)
    {
        ens_t *e = ensemble();
        bool lancer = !e->chef_joue;
        ens_demander(e, lancer);
        message(MSG_ATTENTE, lancer ? "Départ demandé au chef" : "Arrêt demandé au chef");
    }
    else if (P->horloge && seq_role() == ENS_SEUL)
    {
        message(MSG_ATTENTE, "Horloge externe : lance la lecture sur le Mac");
    }
    else if (atelier_etat(NULL) == ATELIER_ARRIVE)
    {
        message(MSG_ATTENTE, "Un morceau arrive du Mac");      // la carte s'écrit : pas de lecture
    }
    else if (live())
    {
        if (!seq_joue())
        {
            seq_scene(scene_courante(), 1);
            seq_lecture();
        }
        else if (seq_scene_en_attente() == SCENE_FIN)
        {
            seq_arret();
        }
        else
        {
            U.fin_du_set = false;
            seq_scene(SCENE_FIN, 1);
            message(MSG_ATTENTE, "Arrêt à la mesure");
        }
    }
    else if (seq_joue())
    {
        seq_arret();
    }
    else
    {
        seq_lecture();
    }
}

static void appuyer(int id)
{
    // Le bouton d'un lot : à son fragment.
    if (lot_du_bouton(id) >= 0)
    {
        lot_appuyer(id);
        return;
    }
    // Live : quand une scène part ; couper une tranche (à la mesure ; L
    // tenu : tout de suite).
    if (id >= B_DEPART && id < B_DEPART + NB_DEPARTS)
    {
        P->depart = (uint8_t)(id - B_DEPART);
        return;
    }
    if (id >= B_MIX_COUPER && id < B_FIN_LIVE)
    {
        couper(id - B_MIX_COUPER, !U.l_tenu);
        return;
    }
    // La batterie, page Son : couper le fût (L tenu : à la mesure suivante).
    if (id >= B_COUPER_FUT && id < B_FIN_FUTS)
    {
        int f = id - B_COUPER_FUT;
        U.fut = f;
        bool a_la_mesure = (keysHeld() & KEY_L) != 0;
        couper(COUPURE_FUT + f, a_la_mesure);
        if (!a_la_mesure && !est_coupe(COUPURE_FUT + f))
            seq_frapper(f, 100);
        return;
    }
    switch (id)
    {
        case B_LECTURE:
            lecture();
            break;
        case B_MODE:
            basculer_mode();
            break;
        case B_REJOUER:
            rejouer();
            break;
        case B_SUIVANTE:
            suivante();
            break;
        case B_REVENIR:
            revenir();
            break;
        case B_GARDER:
            garder(scene_courante());
            break;
        case B_TEMPO_MOINS:
        case B_TEMPO_PLUS:
            if (P->horloge && seq_role() == ENS_SEUL)
                message(MSG_ATTENTE, "Horloge externe : le tempo vient du Mac");
            else
                champ_ecrire(F_TEMPO, P->tempo + (id == B_TEMPO_PLUS ? 1 : -1));
            break;
        case B_TAPER:
            taper_tempo();
            break;
        case B_CYCLE_MOINS:
        case B_CYCLE_PLUS:
            changer_cycle(id == B_CYCLE_PLUS ? 1 : -1);
            break;
        case B_GARDER_ICI:
            garder(borner(U.scene, 0, P->nb_scenes - 1));
            break;
        case B_RENOMMER_SCENE:
            ouvrir_clavier(B_RENOMMER_SCENE);
            break;
        case B_SUPPR_SCENE:
            supprimer_scene();
            break;
        case B_EFFACER:
            if (confirmer(B_EFFACER, "Effacer les pas ? Appuie encore"))
            {
                for (int i = 0; i < PAS_MAX; i++)
                    pas_de(i)->on = 0;
                if (batterie_choisie())
                    ui_message("%s effacé", NOMS_FUTS[U.fut]);
                else
                {
                    sequence_effacer();
                    ui_message("Piste effacée");
                }
            }
            break;
        case B_ONGLET_PAS:
        case B_ONGLET_PISTE:
            U.onglet_pas = id - B_ONGLET_PAS;
            break;
        case B_TONALITE:
            U.ton_ouvert = !U.ton_ouvert;
            break;
        case B_SUITE:
            U.suite = !U.suite;
            break;
        case B_APPRENDRE:
            if (du_chef("Accords"))
                break;
            U.apprendre = !U.apprendre;
            message(U.apprendre ? MSG_ATTENTE : MSG_OK, U.apprendre ? "Joue un accord au clavier MIDI" : "Apprentissage fini");
            break;
        case B_LIER:
            if (!du_chef("Accords"))
                lier_accord();
            break;
        case B_INSERER:
            if (!du_chef("Accords"))
                inserer_accord();
            break;
        case B_SUPPRIMER:
            if (!du_chef("Accords"))
                supprimer_accord();
            break;
        case B_SEPT:
            if (!du_chef("Accords"))
                P->septiemes = !P->septiemes;
            break;
        case B_PRE_PREC:
        case B_PRE_SUIV:
        {
            int sens = id == B_PRE_SUIV ? 1 : -1;
            // La vue des sons ouverte : sa page.
            if (vue_ouverte())
            {
                int de = premiere_page_sons(), n = nb_pages_sons() - de;
                U.page_sons = de + (borner(U.page_sons, de, de + n - 1) - de + sens + n) % n;
                break;
            }
            // L tenu : d'une famille à l'autre. (Un fût qui joue son sample
            // revient d'abord à son modèle.)
            if (batterie_choisie())
            {
                const int f = U.fut, m = borner(P->batterie.modele[f], 0, nb_modeles_fut(f) - 1);
                choisir_son(futs_au_sample(f) ? m : keysHeld() & KEY_L ? batterie_famille_voisine(f, m, sens) : batterie_voisin(f, m, sens));
                break;
            }
            int p = son_courant();
            donner_son(keysHeld() & KEY_L ? saut_de_famille(p, sens) : son_voisin(p, sens));
            break;
        }
        case B_SONS:
            // Ouverte à la page du son de la piste ; la carte relue là où
            // elle peut avoir changé (sur une carte SD, le son décrocherait)
            // (la batterie choisie : celle du fût, si son fragment s'en sert)
            if (batterie_choisie() && !futs_vue())
                break;
            *vue_des_sons() = !*vue_des_sons();
            if (vue_ouverte() && stockage_vivant)
                lister_sons(entre_deux);
            U.page_sons = 0;
            page_du_son();
            break;
        case B_OCT_MOINS:
            U.octave_clavier = borner(U.octave_clavier - 1, 0, 6);
            break;
        case B_OCT_PLUS:
            U.octave_clavier = borner(U.octave_clavier + 1, 0, 6);
            break;
        case B_MENER:
        {
            // Par la box, le Wi-Fi doit être connecté (Réglages › MIDI).
            bool box = C->ens_box && ensemble_etat() != ENS_E_RECHERCHE;
            if (box && reseau_etat() != WIFI_CONNECTE)
                message(MSG_ATTENTE, "Connecte d'abord le Wi-Fi (MIDI)");
            else if (ensemble_mener(box))
                ui_message("Tu mènes l'ensemble");
            else
                message(MSG_ALERTE, "%s", box ? "La prise réseau refuse" : ensemble_texte());
            break;
        }
        case B_REJOINDRE:
        case B_MIROIR:
            if (id == B_REJOINDRE && (ensemble_etat() == ENS_E_RECHERCHE || !C->ens_box))
            {
                if (!ensemble_chercher())
                    message(MSG_ALERTE, "%s", ensemble_texte());
            }
            else if (reseau_etat() != WIFI_CONNECTE)
            {
                message(MSG_ATTENTE, "Connecte d'abord le Wi-Fi (MIDI)");
            }
            else if (!C->chef_ip[0])
            {
                message(MSG_ATTENTE, "Règle d'abord l'adresse du chef");
            }
            else if (ensemble_rejoindre_adresse(C->chef_ip, id == B_MIROIR))
            {
                sauver_config();
                message(MSG_ATTENTE, id == B_MIROIR ? "Miroir : écrit au chef…" : "Écrit au chef…");
            }
            else
            {
                message(MSG_ALERTE, "La prise réseau refuse");
            }
            break;
        case B_ENVOYER:
            // À chaque membre, pas aux miroirs (leurs touches ne font rien).
            if (ensemble_etat() != ENS_E_CHEF)
                break;
            if (ensemble_envoyer())
            {
                U.envoi_suivi = true;
                message(MSG_ATTENTE, "Envoi de « %s »", P->nom);
            }
            else
            {
                message(MSG_ATTENTE, "%s", ens_nb_miroirs(ensemble()) ? "Un miroir ne reçoit pas le projet"
                                                                     : "Aucun membre à qui l'envoyer");
            }
            break;
        case B_RECU_OUVRIR:
        {
            // Le projet reçu remplace celui en cours, pas encore enregistré.
            envoi_t *v = ensemble_envoi();
            if (!v->pret || !confirmer(B_RECU_OUVRIR, "Ouvrir le projet reçu ? Appuie encore"))
                break;
            *P = v->recu;
            envoi_oublier(v);
            appliquer_projet();
            C->fichier[0] = 0;
            sauver_config();
            ui_message("« %s » ouvert", P->nom);
            break;
        }
        case B_RECU_GARDER:
        {
            // Sur la carte, dans un fichier à lui ; le projet en cours reste.
            envoi_t *v = ensemble_envoi();
            char fichier[FICHIER_MAX];
            if (!v->pret)
                break;
            if (!stockage_pret())
            {
                message(MSG_ALERTE, "Pas de carte : Ouvrir, ou Ignorer");
            }
            else if (stockage_enregistrer("", &v->recu, fichier))
            {
                envoi_oublier(v);
                U.liste_valide = false;
                ui_message("« %s » gardé", v->recu.nom);
            }
            else
            {
                message(MSG_ALERTE, "Échec de l'écriture");
            }
            break;
        }
        case B_RECU_IGNORER:
            envoi_oublier(ensemble_envoi());
            ui_message("Projet reçu ignoré");
            break;
        case B_PAR_BOX:
            C->ens_box = !C->ens_box;
            sauver_config();
            ui_message(C->ens_box ? "Par la box : sur le Wi-Fi" : "Sans box : DS à DS");
            break;
        case B_AU_MAC:
            if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
                message(MSG_ATTENTE, "La radio sert à l'ensemble");
            else
                atelier_envoyer(P, C);
            break;
        case B_AU_MAC_ARRETER:
            ui_message(atelier_recoit() ? "Réception arrêtée" : "Envoi arrêté");
            atelier_arreter();
            break;
        case B_DU_MAC:
            // La lecture s'arrêtera quand il arrivera : pas au milieu d'un ensemble.
            if (ensemble_etat() != ENS_E_AUCUN)
                message(MSG_ATTENTE, "Quitte d'abord l'ensemble");
            else if (!stockage_pret())
                message(MSG_ALERTE, "Pas de carte");
            else
            {
                U.suite = false;
                atelier_recevoir(C);
                if (atelier_occupe())
                    message(MSG_ATTENTE, "Choisis cette DS dans l'Atelier");
            }
            break;
        case B_SON_ICI:
            C->muet_miroir = !C->muet_miroir;
            sauver_config();
            son_ailleurs();
            ui_message(C->muet_miroir ? "Son ici coupé quand un miroir suit" : "Son ici, miroir ou pas");
            break;
        case B_MAJ:
        {
            maj_t m;
            maj_lire(&m);
            if (m.etat == MAJ_NOUVELLE)
                maj_installer();
            else if (m.etat != MAJ_RECHERCHE && m.etat != MAJ_INSTALLATION)
                maj_chercher();
            break;
        }
        case B_AUTRE_JEU:
            if ((seq_joue() || ensemble_etat() != ENS_E_AUCUN || atelier_occupe())
                && !confirmer(B_AUTRE_JEU, ensemble_etat() != ENS_E_AUCUN ? "Tu quitteras l'ensemble. Appuie encore"
                                           : atelier_recoit() ? "La réception s'arrêtera. Appuie encore"
                                           : atelier_occupe() ? "L'envoi au Mac s'arrêtera. Appuie encore"
                                                              : "La lecture s'arrêtera. Appuie encore"))
                break;
            ui_autre_jeu();
            break;
        case B_SOUS_PAGE:
        case B_SOUS_PAGE + 1:
        case B_SOUS_PAGE + 2:
            if (U.groupe < NB_GROUPES)
                U.sous[U.groupe] = (uint8_t)borner(id - B_SOUS_PAGE, 0, nb_sous_pages(U.groupe) - 1);
            break;
        case B_QUITTER:
            if (ensemble_etat() == ENS_E_CHEF && ens_nb_membres(ensemble()) > 0
                && !confirmer(B_QUITTER, "Les membres perdront le chef. Appuie encore"))
                break;
            ensemble_quitter();
            U.nb_chefs = 0;
            ui_message("Ensemble quitté");
            break;
        case B_WIFI:
            if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
            {
                message(MSG_ATTENTE, "La radio sert à l'ensemble");
                break;
            }
            changer_page(PAGE_WIFI);
            if (reseau_etat() == WIFI_ETEINT || reseau_etat() == WIFI_ECHEC)
                reseau_chercher();
            break;
        case B_SESSION:
        {
            const rtp_t *r = reseau_rtp();
            if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
                message(MSG_ATTENTE, "La radio sert à l'ensemble");
            else if (rtp_actif(r))
            {
                reseau_fermer_session();
                C->automatique = 0;
                sauver_config();
            }
            else if (reseau_etat() == WIFI_VEILLE && C->wifi)
            {
                C->automatique = 1;
                sauver_config();
                reseau_demarrer(C);
            }
            else if (reseau_etat() != WIFI_CONNECTE)
            {
                message(MSG_ATTENTE, "Connecte d'abord le Wi-Fi");
            }
            else
            {
                reseau_session(C->ip, C->port);
                C->automatique = 1;
                sauver_config();
            }
            break;
        }
        case B_WIFI_FIXE:
            C->wifi_fixe = !C->wifi_fixe;
            sauver_config();
            U.sans_besoin = 0;
            ui_message(C->wifi_fixe ? "Wi-Fi toujours allumé" : "Wi-Fi en veille quand rien n'est en MIDI");
            break;
        case B_ENREGISTRER:
            if (!stockage_pret())
            {
                message(MSG_ALERTE, "Pas de carte : rien d'enregistré");
                break;
            }
            if (!C->fichier[0])
            {
                ouvrir_clavier(B_ENREG_SOUS);
                break;
            }
            if (enregistrer(C->fichier))
                ui_message("« %s » enregistré", P->nom);
            else
                message(MSG_ALERTE, "Échec de l'écriture");
            break;
        case B_ENREG_SOUS:
            if (!stockage_pret())
                message(MSG_ALERTE, "Pas de carte : rien d'enregistré");
            else
                ouvrir_clavier(B_ENREG_SOUS);
            break;
        case B_RENOMMER:
            ouvrir_clavier(B_RENOMMER);
            break;
        case B_CLAVIER_ANNULER:
            if (lot_du_bouton(U.clavier_but) >= 0)
            {
                lot_clavier(U.clavier_but, CLAVIER_ANNULE);
                break;
            }
            if (U.clavier_but == B_RENOMMER_SCENE)
            {
                changer_page(PAGE_SCENES);
                break;
            }
            changer_page(PAGE_REGLAGES);
            U.section = SECTION_PROJET;
            break;
        case B_CLAVIER_OK:
            if (lot_du_bouton(U.clavier_but) >= 0)
            {
                lot_clavier(U.clavier_but, CLAVIER_VALIDE);
                break;
            }
            if (U.clavier_but == B_RENOMMER_SCENE)
            {
                int k = borner(U.scene, 0, P->nb_scenes - 1);
                // Coupé à la taille d'un nom de scène (un caractère coupé en
                // deux s'ôte : nom_scene_propre).
                char nom[NOM_SCENE];
                memcpy(nom, U.nom_edite, NOM_SCENE - 1);
                nom[NOM_SCENE - 1] = 0;
                nom_scene_propre(nom, k + 1);
                strcpy(P->scenes[k].nom, nom);
                changer_page(PAGE_SCENES);
                break;
            }
        {
            char nom[NOM_MAX];
            strcpy(nom, U.nom_edite);
            nom_propre(nom);
            strcpy(P->nom, nom);
            // Une copie va dans un nouveau fichier ; le projet en cours,
            // renommé, change de fichier.
            if (U.clavier_but == B_ENREG_SOUS || C->fichier[0])
            {
                if (enregistrer(U.clavier_but == B_ENREG_SOUS ? "" : C->fichier))
                    ui_message("« %s » enregistré", P->nom);
                else
                    message(MSG_ALERTE, "Échec de l'écriture");
            }
            U.liste_valide = false;
            changer_page(PAGE_REGLAGES);
            U.section = SECTION_PROJET;
            break;
        }
        case B_CHARGER:
        {
            const fiche_projet_t *f = fiche_choisie();
            if (!f)
            {
                message(MSG_ATTENTE, "Choisis un projet dans la liste");
                break;
            }
            if (!confirmer(B_CHARGER, "Ouvrir ce projet ? Appuie encore"))
                break;
            if (stockage_charger(f->fichier, P))
            {
                appliquer_projet();
                strcpy(C->fichier, f->fichier);
                sauver_config();
                ui_message("« %s » ouvert", P->nom);
            }
            else
            {
                message(MSG_ALERTE, "Projet illisible");
            }
            break;
        }
        case B_SUPPR_PROJET:
        {
            const fiche_projet_t *f = fiche_choisie();
            if (!f)
            {
                message(MSG_ATTENTE, "Choisis un projet dans la liste");
                break;
            }
            if (!confirmer(B_SUPPR_PROJET, "Supprimer de la carte ? Appuie encore"))
                break;
            if (stockage_supprimer(f->fichier))
            {
                if (!strcmp(C->fichier, f->fichier))
                {
                    C->fichier[0] = 0;
                    sauver_config();
                }
                U.choix[0] = 0;
                U.liste_valide = false;
                ui_message("Projet supprimé");
            }
            else
            {
                message(MSG_ALERTE, "Échec de la suppression");
            }
            break;
        }
        case B_LISTE_HAUT:
            U.liste_haut = borner(U.liste_haut - LIGNES_LISTE, 0, U.nb_liste);
            break;
        case B_LISTE_BAS:
            if (U.liste_haut + LIGNES_LISTE < U.nb_liste)
                U.liste_haut += LIGNES_LISTE;
            break;
        case B_NOUVEAU:
            if (confirmer(B_NOUVEAU, "Nouveau projet vide ? Appuie encore"))
            {
                projet_vide(P);
                appliquer_projet();
                C->fichier[0] = 0;
                sauver_config();
                ui_message("Nouveau projet");
            }
            break;
        case B_DEMO:
            if (confirmer(B_DEMO, "Ouvrir la démo ? Appuie encore"))
            {
                projet_defaut(P);
                appliquer_projet();
                C->fichier[0] = 0;
                sauver_config();
                ui_message("Démo ouverte");
            }
            break;
        case B_RETOUR:
            changer_page(PAGE_REGLAGES);
            break;
        case B_WFC:
            reseau_wfc();
            C->wifi = 1;
            sauver_config();
            changer_page(PAGE_REGLAGES);
            break;
        case B_CHERCHER:
            reseau_chercher();
            U.nb_aps = 0;
            break;
        case B_COUPER:
            reseau_couper();
            C->automatique = 0;
            sauver_config();
            break;
        default:
            break;
    }
}

static void activer(const widget_t *w)
{
    switch (w->genre)
    {
        case W_ONGLET:
            changer_page(page_de_l_onglet(w->id));
            break;
        case W_PAD:
            couper(w->id, !U.l_tenu);
            break;
        case W_SCENE:
            toucher_scene(w->id);
            break;
        case W_CIBLE:
            U.cibles ^= (uint8_t)(1 << w->id);
            break;
        case W_PISTE:
            if (U.piste != w->id)
            {
                seq_lacher_directes();
                U.note_y = -1;
            }
            if (U.piste == w->id && (U.page == PAGE_PAS || U.page == PAGE_SON))
                couper(w->id, false);       // toucher la piste choisie la coupe
            U.piste = w->id;
            page_du_son();
            break;
        case W_FUT:
        {
            // Le fût touché se fait entendre sur la page Son ; sur la page
            // Pas, il se tait, comme ses pas.
            bool entendre = U.page == PAGE_SON;
            if ((U.page == PAGE_PAS || U.page == PAGE_SON) && U.fut == w->id)
            {
                // Comme les pastilles des pistes : toucher le fût déjà
                // choisi le coupe, ou le rétablit.
                couper(COUPURE_FUT + w->id, false);
                if (entendre && !est_coupe(COUPURE_FUT + w->id))
                    seq_frapper(w->id, 100);
                break;
            }
            U.fut = w->id;
            if (entendre)
                seq_frapper(w->id, 100);
            break;
        }
        case W_GROUPE:
            // (L'onglet Grain : son fragment sait s'il était déjà choisi.)
            if (w->id == GROUPE_GRAIN)
                grain_ouvrir(U.groupe == GROUPE_GRAIN);
            // L'onglet choisi, touché de nouveau : sa sous-page suivante.
            else if (U.groupe == w->id && nb_sous_pages(w->id) > 1)
                U.sous[w->id] = (uint8_t)((U.sous[w->id] + 1) % nb_sous_pages(w->id));
            U.groupe = w->id;
            break;
        case W_PREREGLAGE:
            toucher_son(w->id, false);
            break;
        case W_SECTION:
            if (w->id == SECTION_PROJET && U.section != SECTION_PROJET && stockage_vivant)
                U.liste_valide = false;
            if (w->id != U.section)
                U.suite = false;
            U.section = w->id;
            break;
        case W_PROJET:
            if (U.liste_haut + w->id < U.nb_liste)
                strcpy(U.choix, liste_projets[U.liste_haut + w->id].fichier);
            break;
        case W_TOUCHE:
        {
            const touche_t *t = NULL;
            int couche = U.chiffres ? 1 : 0, r = w->id / 10, k = w->id % 10;
            if (r < 4 && k < 10)
                t = &TOUCHES[couche][r][k];
            if (t && t->t)
                taper(t->t);
            break;
        }
        case W_PAS:
            U.pas = rang_du_pas(w->id);
            if (U.pas < longueur_choisie())
            {
                pas_t *s = pas_choisi();
                s->on = !s->on;
                if (s->on)
                    entendre_pas_ecrit();
            }
            break;
        case W_CHAMP:
        {
            if (w->id == F_SAMPLE)
            {
                appuyer(B_SONS);        // la vue des sons, à la page du sien
                break;
            }
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            // (Une forme, un filtre… de la page Son : jusqu'à huit choix.)
            if (mx > mn && mx - mn <= (w->id >= F_PARAM && w->id < F_PARAM + NB_PARAMS ? 7 : 3))
            {
                int v = champ_lire(w->id) + 1;
                champ_ecrire(w->id, v > mx ? mn : v);
            }
            break;
        }
        case W_PAGE:
            if (w->id < pages_choisies())
                toucher_page(w->id);
            else
                allonger(w->id);
            break;
        case W_ACCORD:
            if (w->id >= P->nb_accords && du_chef("Accords"))
                break;
            if (w->id >= P->nb_accords)
            {
                for (int i = P->nb_accords; i <= w->id; i++)
                    P->accords[i] = P->accords[P->nb_accords - 1];
                P->nb_accords = (uint8_t)(w->id + 1);
            }
            U.accord = w->id;
            U.accord_montre = true;
            seq_ecouter_accord(accord_choisi());
            break;
        case W_DEGRE:
            if (du_chef("Accords"))
                break;
            accord_degre(P->tonique, P->mode, w->id, P->septiemes, accord_choisi());
            accord_choisi()->renv = 0;
            seq_ecouter_accord(accord_choisi());
            break;
        case W_BOUTON:
            appuyer(w->id);
            break;
        case W_COULEUR:
            // La couleur d'accent : tout se redessine, et la carte la garde.
            if (w->id != palette_choisie())
            {
                C->accent = (uint8_t)w->id;
                palette_choisir(w->id);
                zones_oublier(HAUT);
                zones_oublier(BAS);
                sauver_config();
            }
            break;
        case W_CHEF:
            if (w->id < U.nb_chefs)
            {
                const chef_trouve_t *c = &U.chefs[w->id];
                if (!c->ouvert)
                    message(MSG_ATTENTE, "L'ensemble de %s est complet", c->nom);
                else if (ensemble_rejoindre(c))
                    message(MSG_ATTENTE, "Rejoint %s…", c->nom);
                else
                    message(MSG_ALERTE, "%s ne répond plus", c->nom);
            }
            break;
        case W_AP:
            if (w->id < U.nb_aps)
            {
                const point_acces_t *ap = &U.aps[w->id];
                if (reseau_rejoindre(ap))
                {
                    C->wifi = ap->wfc ? 1 : 2;
                    strncpy(C->ssid, ap->ssid, 32);
                    sauver_config();
                    changer_page(PAGE_REGLAGES);
                }
                else
                {
                    message(MSG_ALERTE, "Impossible de rejoindre %s", ap->ssid);
                }
            }
            break;
        default:
            break;
    }
}

static void ajuster(const widget_t *w, uint32_t dir)
{
    int d = (dir & (KEY_RIGHT | KEY_UP)) ? 1 : -1;
    bool vertical = (dir & (KEY_UP | KEY_DOWN)) != 0;
    switch (w->genre)
    {
        case W_CHAMP:
        {
            if (w->id == F_SAMPLE)
            {
                int k = sample_voisin(d);
                if (k >= 0)
                    donner_son(k);
                else
                    message(MSG_ATTENTE, sample_vu()->nb > 1 ? "Les autres samples ne tiennent pas"
                                                             : "Pas d'autre sample sur la carte");
                break;
            }
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            champ_ecrire(w->id, champ_lire(w->id) + (vertical ? d * g : d));
            break;
        }
        case W_PAS:
        {
            U.pas = rang_du_pas(w->id);
            pas_t *s = pas_choisi();
            if (U.pas >= longueur_choisie())
                break;
            if (batterie_choisie())
            {
                // ← → la vélocité, ↑ ↓ la chance
                if (vertical)
                    s->prob = (uint8_t)borner(s->prob + 10 * d, 0, 100);
                else
                    s->vel = (uint8_t)borner(s->vel + 10 * d, 1, 127);
            }
            else if (U.piste == PISTE_MELODIE)
                s->val = (uint8_t)(vertical ? note_decaler(s->val, d) : borner(s->val + 12 * d, 0, 127));
            else if (U.piste == PISTE_BASSE)
                s->val = (uint8_t)borner(s->val + d, 0, NB_CHOIX_BASSE - 1);
            else if (vertical)
                s->duree = (uint8_t)borner(s->duree + d, 1, 16);
            else
                s->vel = (uint8_t)borner(s->vel + 10 * d, 1, 127);
            s->on = 1;
            entendre_pas_ecrit();
            break;
        }
        case W_ACCORD:
        {
            if (w->id >= P->nb_accords || du_chef("Accords"))
                break;
            U.accord = w->id;
            accord_t *a = accord_choisi();
            if (vertical)
                a->qualite = (uint8_t)((a->qualite + d + NB_QUALITES) % NB_QUALITES);
            else
                a->fond = (uint8_t)((a->fond + d + 12) % 12);
            if (a->renv >= QUALITES[a->qualite].n)
                a->renv = 0;
            seq_ecouter_accord(a);
            break;
        }
        default:
            break;
    }
}

// Écran tactile

static void tactile(uint32_t appuye, uint32_t tenu, uint32_t lache)
{
    touchPosition tp;
    if (appuye & KEY_TOUCH)
    {
        touchRead(&tp);
        U.touche = -1;
        U.glisse = false;
        U.tx0 = tp.px;
        U.ty0 = tp.py;
        for (int i = nbW - 1; i >= 0; i--)
        {
            widget_t *w = &W[i];
            if (tp.px < w->x || tp.px >= w->x + w->l || tp.py < w->y || tp.py >= w->y + w->h)
                continue;
            // L tenu, l'autre geste : en Compo, une pastille ou un fût
            // touché se coupe ou se rétablit au premier temps de la mesure
            // suivante, sans être choisi ; en Live, un pad (une tranche,
            // Revenir) le fait tout de suite. Le relâcher ne change alors pas
            // d'onglet. R tenu et l'écran touché : au relâcher de R, revenir
            // à l'autre mode.
            if (tenu & KEY_R)
                U.r_utilisee = true;
            if (tenu & KEY_L)
            {
                U.epaule_utilisee = true;
                if (!live() && (w->genre == W_PISTE || w->genre == W_FUT))
                {
                    couper(w->genre == W_PISTE ? w->id : COUPURE_FUT + w->id, true);
                    break;
                }
            }
            choisir(w);
            switch (w->genre)
            {
                case W_PIANO:
                    U.touche = cle(w->genre, w->id);
                    U.note_piano = note_piano(tp.px, tp.py);
                    seq_note_directe(U.piste, U.note_piano, 100);
                    break;
                case W_PREREGLAGE:
                    if (!toucher_son(w->id, true))
                        break;
                    U.touche = cle(w->genre, w->id);
                    U.note_piano = base_clavier();
                    seq_note_directe(U.piste, U.note_piano, 100);
                    break;
                case W_ONGLET:
                case W_PISTE:
                case W_FUT:
                case W_GROUPE:
                case W_SECTION:
                case W_PROJET:
                    activer(w);
                    break;
                case W_CHAMP:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = champ_lire(w->id);
                    break;
                case W_PAS:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = pas_de(rang_du_pas(w->id))->val;
                    break;
                case W_ACCORD:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = w->id < P->nb_accords ? P->accords[w->id].octave : 0;
                    break;
                case W_PAD:
                    U.touche = cle(w->genre, w->id);
                    U.pad_images = 0;
                    break;
                case W_GESTE:
                    U.touche = cle(w->genre, w->id);
                    U.geste_doigt = w->id;
                    break;
                case W_XY:
                    U.touche = cle(w->genre, w->id);
                    U.xy_tenu = true;
                    toucher_xy(tp.px, tp.py);
                    break;
                case W_XY2:
                    U.touche = cle(w->genre, w->id);
                    nuage_toucher(tp.px, tp.py);
                    break;
                default:
                    U.touche = cle(w->genre, w->id);
                    break;
            }
            if (w->genre == W_CHAMP && champ_mix(w->id))
                toucher_mix(w, tp.px, tp.py);
            break;
        }
        return;
    }

    int t = U.touche >= 0 ? index_de(U.touche) : -1;
    if ((tenu & KEY_TOUCH) && t >= 0)
    {
        touchRead(&tp);
        const widget_t *w = &W[t];
        int dx = tp.px - U.tx0, dy = tp.py - U.ty0;
        // Live : un pad tenu fait le solo ; le filtre et la table de mixage
        // suivent le doigt ; un geste se tient.
        if (w->genre == W_PAD)
        {
            if (!U.solo && ++U.pad_images >= SOLO_IMAGES)
            {
                U.solo = true;
                seq_solo(w->id);
            }
            return;
        }
        if (w->genre == W_XY)
        {
            toucher_xy(tp.px, tp.py);
            return;
        }
        if (w->genre == W_XY2)
        {
            nuage_toucher(tp.px, tp.py);
            return;
        }
        if (w->genre == W_GESTE)
            return;
        if (w->genre == W_CHAMP && champ_mix(w->id))
        {
            toucher_mix(w, tp.px, tp.py);
            return;
        }
        if (w->genre == W_PIANO)
        {
            if (tp.py >= PIANO_Y - 1 && tp.py < PIANO_Y + PIANO_H)
            {
                int n = note_piano(tp.px, tp.py);
                if (n != U.note_piano)
                {
                    seq_note_directe(U.piste, U.note_piano, 0);
                    U.note_piano = n;
                    seq_note_directe(U.piste, n, 100);
                }
            }
            return;
        }
        if (!U.glisse && (abs(dx) > 5 || abs(dy) > 5))
            U.glisse = true;
        if (!U.glisse)
            return;
        if (w->genre == W_CHAMP && w->id == F_SAMPLE)
            return;             // chaque sample traversé se lirait sur la carte
        if (w->genre == W_CHAMP)
        {
            // Glisser vers la droite ou vers le haut augmente.
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            int px = mx - mn > 40 ? 2 : (mx - mn > 12 ? 4 : 10);
            int v = U.v0 + (dx - dy) / px;
            if (v != champ_lire(w->id))
                champ_ecrire(w->id, v);
        }
        else if (w->genre == W_ACCORD && w->id < P->nb_accords)
        {
            // Glisser sur un accord : son octave, un cran tous les 12 pixels
            // (vers le haut : plus haut). On l'entend à chaque cran.
            int v = borner(U.v0 - dy / 12, 0, 6);
            if (v != champ_lire(F_ACC_OCTAVE))
            {
                champ_ecrire(F_ACC_OCTAVE, v);
                char nom[24];
                accord_nom(accord_choisi(), nom);
                message(MSG_OK, "%s : octave %d", nom, v);
            }
        }
        else if (w->genre == W_PAS && rang_du_pas(w->id) < longueur_choisie())
        {
            pas_t *s = pas_de(rang_du_pas(w->id));
            int v = s->val;
            if (U.piste == PISTE_MELODIE)
                v = note_decaler(U.v0, -dy / 5);
            else if (U.piste == PISTE_BASSE)
                v = borner(U.v0 - dy / 8, 0, NB_CHOIX_BASSE - 1);
            if (v != s->val)
            {
                s->val = (uint8_t)v;
                s->on = 1;
                entendre_pas_ecrit();
            }
        }
        return;
    }

    if (lache & KEY_TOUCH)
    {
        if (t >= 0)
        {
            const widget_t *w = &W[t];
            if (w->genre == W_PIANO || w->genre == W_PREREGLAGE)
            {
                seq_note_directe(U.piste, U.note_piano, 0);
            }
            else if (w->genre == W_PAD)
            {
                // Lâché : le solo finit ; sinon, c'était un toucher.
                if (U.solo)
                {
                    seq_solo(-1);
                    U.solo = false;
                }
                else
                {
                    activer(w);
                }
            }
            else if (w->genre == W_GESTE || w->genre == W_XY || w->genre == W_XY2
                     || (w->genre == W_CHAMP && champ_mix(w->id)))
            {
                // déjà fait en touchant
            }
            else if (!U.glisse)
            {
                activer(w);
            }
        }
        U.touche = -1;
        U.geste_doigt = -1;
        U.xy_tenu = false;
        lots_lacher();
    }
}

static void apprendre(void)
{
    if (!U.apprendre || U.page != PAGE_ACCORDS || seq_role() == ENS_MEMBRE)
        return;
    uint8_t n[8];
    int k = seq_notes_tenues(n, 8);
    if (k < 2)
        return;
    accord_t a = *accord_choisi();
    if (!accord_reconnaitre(n, k, &a))
        return;
    a.voicing = 0;
    if (memcmp(&a, accord_choisi(), sizeof(a)) != 0)
    {
        *accord_choisi() = a;
        char nom[24];
        accord_nom(&a, nom);
        ui_message("Appris : %s", nom);
    }
}

static void touche_y(bool appuye)
{
    if (U.page == PAGE_SON && batterie_choisie())
    {
        if (appuye)
            seq_frapper(U.fut, 100);
        return;
    }
    if (U.page == PAGE_SON)
    {
        if (appuye)
        {
            U.note_y = base_clavier();
            seq_note_directe(U.piste, U.note_y, 100);
        }
        else if (U.note_y >= 0)
        {
            seq_note_directe(U.piste, U.note_y, 0);
            U.note_y = -1;
        }
        return;
    }
    if (!appuye)
        return;
    if (U.page == PAGE_ACCORDS)
        seq_ecouter_accord(accord_choisi());
    else if (U.page == PAGE_PAS)
        ecouter_pas();
}

// Économie : le Wi-Fi et la session MIDI ne servent que si le projet se sert
// du MIDI (une piste qui y sort, l'horloge externe, ou l'horloge envoyée au
// Mac). Sans besoin pendant 10 s, la session se ferme et la DS se déconnecte ;
// le besoin revenu, la DS se reconnecte comme au démarrage. Jamais pendant
// qu'on règle le Wi-Fi ou la session.
#define VEILLE_IMAGES 600       // 10 s

static bool besoin_midi(void)
{
    // L'ensemble par la box passe par le Wi-Fi, l'envoi à l'Atelier aussi.
    if (C->wifi_fixe || P->horloge || P->envoi_horloge || ensemble_par_box() || atelier_occupe())
        return true;
    for (int t = 0; t < NB_PISTES; t++)
        if (P->pistes[t].sortie & SORTIE_MIDI)
            return true;
    return (P->batterie.sortie & SORTIE_MIDI) != 0;
}

static void economie(void)
{
    // La radio sert à l'ensemble (sans box) : ni Wi-Fi à rallumer, ni veille.
    if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
    {
        U.sans_besoin = 0;
        return;
    }
    int e = reseau_etat();
    if (besoin_midi())
    {
        U.sans_besoin = 0;
        if (C->automatique && C->wifi && (e == WIFI_ETEINT || e == WIFI_VEILLE))
        {
            reseau_demarrer(C);
            if (e == WIFI_VEILLE)
                ui_message("Wi-Fi rallumé : le projet se sert du MIDI");
        }
        return;
    }
    bool reglage = U.page == PAGE_WIFI
                   || (U.page == PAGE_REGLAGES && (U.section == SECTION_MIDI || U.section == SECTION_ENSEMBLE));
    if ((e != WIFI_CONNECTE && e != WIFI_CONNEXION) || reglage)
    {
        U.sans_besoin = 0;
        return;
    }
    if (++U.sans_besoin >= VEILLE_IMAGES)
    {
        U.sans_besoin = 0;
        reseau_veille();
        message(MSG_ATTENTE, "Wi-Fi en veille : rien n'est en MIDI");
    }
}

// Son ici éteint (Réglages › Ensemble, le chef par la box) : tant qu'un
// miroir le suit (pas la box, sourde), le son ne se calcule que chez lui ;
// cette DS se tait (ses
// notes, ses décisions et son heure ne changent pas). Sans miroir, ou le
// dernier parti, elle rejoue. Écrit à chaque image.
static void son_ailleurs(void)
{
#if defined(MESURE) && MESURE == 3
    // make MESURE=3 : la démo comme si un miroir la jouait.
    synthe_muet(true);
#else
    synthe_muet(C->muet_miroir && ens_nb_miroirs_sonores(ensemble()) > 0);
#endif
}

// Le miroir (Réglages › Ensemble › Miroir, par la box). Le chef écrit à
// chaque image la vue de son écran, que ses miroirs reprennent quand elle
// change : la page et ce qui y est choisi, ce que le doigt tient (le filtre,
// un geste, une touche), son message, le nom qu'il tape, sa couleur. Le reste
// (le projet, le son, le Live) arrive par le flot du miroir.
enum
{
    V_PAGE, V_MODE, V_PAGE_AUTRE, V_PISTE, V_PAS, V_ACCORD, V_GROUPE, V_SECTION, V_FUT, V_ONGLET_PAS,
    V_DRAPEAUX,     // bits : tonalité, ⋯, suivre, apprendre, fin du set, solo, filtre tenu, L tenu
    V_CLAVIER,      // bits : majuscule, chiffres ; la vue des sons ouverte pour un fût, pour une piste
    V_OCTAVE, V_SCENE, V_GESTES, V_GESTE_DOIGT, V_CIBLES, V_XY_X, V_XY_Y, V_BREAK, V_ACCENT, V_SORTE,
    V_SONS,         // la vue des sons : sa page + 1, 0 fermée
    V_FOCUS = 24,               // 4 octets
    V_TOUCHE = 28,              // 4
    V_MESSAGE_N = 32,           // 2 : le message, compté
    V_CLAVIER_BUT = 34,         // 2
    V_MESSAGE = 36,             // 48
    V_NOM = V_MESSAGE + 48,     // NOM_MAX
    // La famille Carte : ce que l'écran dit des sons de la carte du chef
    V_NB_SONS = V_NOM + NOM_MAX,
    V_SANS_CARTE,
    V_SAMPLES,                  // la page montrée : bits, ceux qui sont des samples
    V_PLACES,                   // 2 par piste : la place de son son + 1, 0 retouché
    V_SONS_PISTES = V_PLACES + 2 * NB_PISTES,       // NOM_MAX par piste : son nom, s'il vient de la carte
    V_PAGE_SONS = V_SONS_PISTES + NB_PISTES * NOM_MAX,      // NOM_MAX par son : les noms de la page montrée
    // Le sample de la piste choisie (sample_vu_t)
    V_SAMPLE = V_PAGE_SONS + SONS_PAGE * NOM_MAX,           // son état, et ses zones dans les bits 3 à 7
    V_S_GRAVE, V_S_AIGU, V_S_DEBUT, V_S_NB, V_S_RANG,
    V_S_KO,                     // 2
    V_S_BOUCLE = V_S_KO + 2,    // 2
    V_S_ONDE = V_S_BOUCLE + 2,  // 4 bits par colonne
    V_FIN = V_S_ONDE + (ONDE_L + 1) / 2,
    // Puis la zone de chaque lot (ui_ids.h), que son fragment écrit et lit
    V_GRAIN = VUE_LOTS,
    V_NUAGE = V_GRAIN + VUE_GRAIN,
    V_FUTS = V_NUAGE + VUE_NUAGE,
    V_SEQUENCE = V_FUTS + VUE_FUTS,
    V_RENDUS = V_SEQUENCE + VUE_SEQUENCE,
    V_BIBLIO = V_RENDUS + VUE_RENDUS,
    V_FIN_LOTS = V_BIBLIO + VUE_BIBLIO
};
_Static_assert(V_FIN <= VUE_LOTS && V_FIN_LOTS <= ENS_VUE && NB_GESTES_TOUS <= 8, "les lots dans la vue du miroir");
_Static_assert(ONDE_MAX < 16 && SAMPLE_ZONES_MAX < 32 && SAMPLE_ILLISIBLE < 8 && ONDE_L < 256, "le sample dans la vue du miroir");
_Static_assert(SONS_LAB_MAX <= 255 && V_SONS < V_FOCUS && V_FIN <= ENS_VUE && sizeof(U.message) == 48, "la vue du miroir");

static void vue_ecrire(uint8_t *v)
{
    memset(v, 0, ENS_VUE);
    v[V_PAGE] = (uint8_t)U.page;
    v[V_MODE] = (uint8_t)U.mode;
    v[V_PAGE_AUTRE] = (uint8_t)U.page_autre;
    v[V_PISTE] = (uint8_t)U.piste;
    v[V_PAS] = (uint8_t)U.pas;
    v[V_ACCORD] = (uint8_t)U.accord;
    v[V_GROUPE] = (uint8_t)(U.groupe | (U.groupe < NB_GROUPES ? U.sous[U.groupe] : 0) << 4);
    v[V_SECTION] = (uint8_t)U.section;
    v[V_FUT] = (uint8_t)U.fut;
    v[V_ONGLET_PAS] = (uint8_t)U.onglet_pas;
    v[V_DRAPEAUX] = (uint8_t)(U.ton_ouvert | U.suite << 1 | U.suivre << 2 | U.apprendre << 3 | U.fin_du_set << 4
                              | U.solo << 5 | U.xy_tenu << 6 | U.l_tenu << 7);
    v[V_CLAVIER] = (uint8_t)(U.maj | U.chiffres << 1 | U.sons_fut << 2 | U.sons_ouverts << 3);
    v[V_OCTAVE] = (uint8_t)U.octave_clavier;
    v[V_SCENE] = (uint8_t)U.scene;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        v[V_GESTES] |= (uint8_t)(U.geste[k] << k);
    v[V_GESTE_DOIGT] = (uint8_t)(int8_t)U.geste_doigt;
    v[V_CIBLES] = U.cibles;
    v[V_XY_X] = (uint8_t)(int8_t)U.xy_x;
    v[V_XY_Y] = (uint8_t)(int8_t)U.xy_y;
    v[V_BREAK] = U.break_coupes;
    v[V_ACCENT] = C->accent;
    v[V_SORTE] = (uint8_t)U.message_sorte;
    v[V_SONS] = (uint8_t)(U.sons_ouverts || U.sons_fut ? U.page_sons + 1 : 0);
    for (int i = 0; i < 4; i++)
    {
        v[V_FOCUS + i] = (uint8_t)((uint32_t)U.focus >> (8 * i));
        v[V_TOUCHE + i] = (uint8_t)((uint32_t)U.touche >> (8 * i));
    }
    v[V_MESSAGE_N] = (uint8_t)U.message_n;
    v[V_MESSAGE_N + 1] = (uint8_t)(U.message_n >> 8);
    v[V_CLAVIER_BUT] = (uint8_t)U.clavier_but;
    v[V_CLAVIER_BUT + 1] = (uint8_t)(U.clavier_but >> 8);
    // Le message seulement tant qu'il se montre (il ne change pas la vue
    // en s'effaçant image après image).
    if (U.message_images > 0)
        memcpy(v + V_MESSAGE, U.message, sizeof(U.message));
    memcpy(v + V_NOM, U.nom_edite, NOM_MAX);
    // Les sons de la carte : la page montrée (sinon rien), et les pistes qui
    // en jouent un.
    v[V_NB_SONS] = (uint8_t)nb_sons_carte;
    v[V_SANS_CARTE] = !stockage_pret();
    for (int i = 0; i < SONS_PAGE && (U.sons_ouverts || U.sons_fut); i++)
    {
        int k = place_dans_page(U.page_sons, i) - NB_PREREGLAGES;
        if (k < 0)
            continue;
        memcpy(v + V_PAGE_SONS + i * NOM_MAX, sons_carte[k].entete.nom, NOM_MAX);
        v[V_SAMPLES] |= (uint8_t)((sons_carte[k].entete.forme == FSON_SAMPLE) << i);
    }
    for (int t = 0; t < NB_PISTES; t++)
    {
        int k = son_de(t);
        v[V_PLACES + 2 * t] = (uint8_t)(k + 1);
        v[V_PLACES + 2 * t + 1] = (uint8_t)((k + 1) >> 8);
        if (k < 0 && SU[t].usine < 0)
            k = SU[t].lab;
        if (k >= NB_PREREGLAGES)
            memcpy(v + V_SONS_PISTES + t * NOM_MAX, sons_carte[k - NB_PREREGLAGES].entete.nom, NOM_MAX);
    }
    // La zone de chaque lot (déjà à zéro)
#define X(L, l) l##_vue_ecrire(v + V_##L);
    POUR_LES_LOTS(X)
#undef X
    if (batterie_choisie() || !a_sample(piste_son()))
        return;
    const sample_vu_t *s = sample_vu();
    v[V_SAMPLE] = (uint8_t)(s->etat | s->zones << 3);
    v[V_S_GRAVE] = s->grave;
    v[V_S_AIGU] = s->aigu;
    v[V_S_DEBUT] = s->debut;
    v[V_S_NB] = s->nb;
    v[V_S_RANG] = s->rang;
    v[V_S_KO] = (uint8_t)s->ko;
    v[V_S_KO + 1] = (uint8_t)(s->ko >> 8);
    v[V_S_BOUCLE] = (uint8_t)s->boucle;
    v[V_S_BOUCLE + 1] = (uint8_t)(s->boucle >> 8);
    for (int i = 0; i < ONDE_L; i++)
        v[V_S_ONDE + i / 2] |= (uint8_t)(s->onde[i] << (i % 2 * 4));
}

// Un texte venu d'ailleurs : terminé, sans octet de contrôle.
static void texte_recu(char *d, const uint8_t *s, int n)
{
    memcpy(d, s, (size_t)n);
    d[n - 1] = 0;
    for (int i = 0; d[i]; i++)
        if ((unsigned char)d[i] < 0x20 || d[i] == 0x7F)
            d[i] = ' ';
}

static int lire_v32(const uint8_t *v)
{
    return (int)((uint32_t)v[0] | (uint32_t)v[1] << 8 | (uint32_t)v[2] << 16 | (uint32_t)v[3] << 24);
}

// La vue du chef, dans les bornes de ce que l'écran sait montrer.
static void vue_lire(const uint8_t *v)
{
    // Les lots d'abord : ce que le chef en montre (son onglet Grain, sa
    // section Rendus) borne la suite.
#define X(L, l) l##_vue_lire(v + V_##L);
    POUR_LES_LOTS(X)
#undef X
    U.page = borner(v[V_PAGE], 0, PAGE_DERNIERE);
    U.mode = v[V_MODE] == MODE_LIVE ? MODE_LIVE : MODE_COMPO;
    U.page_autre = borner(v[V_PAGE_AUTRE], 0, PAGE_DERNIERE);
    U.piste = borner(v[V_PISTE], 0, PISTE_BATTERIE);
    U.pas = borner(v[V_PAS], 0, PAS_MAX - 1);
    U.accord = borner(v[V_ACCORD], 0, P->nb_accords - 1);
    U.groupe = borner(v[V_GROUPE] & 15, 0, GROUPE_GRAIN);
    if (U.groupe < NB_GROUPES)
        U.sous[U.groupe] = (uint8_t)borner(v[V_GROUPE] >> 4, 0, nb_sous_pages(U.groupe) - 1);
    U.section = borner(v[V_SECTION], 0, NB_SECTIONS - 1 + rendus_section());
    U.fut = borner(v[V_FUT], 0, NB_FUTS - 1);
    U.onglet_pas = v[V_ONGLET_PAS] ? 1 : 0;
    uint8_t d = v[V_DRAPEAUX];
    U.ton_ouvert = d & 1;
    U.suite = d >> 1 & 1;
    U.suivre = d >> 2 & 1;
    U.apprendre = d >> 3 & 1;
    U.fin_du_set = d >> 4 & 1;
    U.solo = d >> 5 & 1;
    U.xy_tenu = d >> 6 & 1;
    U.l_tenu = d >> 7 & 1;
    U.maj = v[V_CLAVIER] & 1;
    U.chiffres = v[V_CLAVIER] >> 1 & 1;
    U.sons_fut = v[V_CLAVIER] >> 2 & 1;
    U.octave_clavier = borner(v[V_OCTAVE], 0, 6);
    U.scene = borner(v[V_SCENE], 0, NB_SCENES - 1);
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        U.geste[k] = v[V_GESTES] >> k & 1;
    U.geste_doigt = borner((int8_t)v[V_GESTE_DOIGT], -1, NB_GESTES_TOUS - 1);
    U.cibles = v[V_CIBLES] & 15;
    U.xy_x = borner((int8_t)v[V_XY_X], -69, 69);
    U.xy_y = borner((int8_t)v[V_XY_Y], -51, 51);
    U.break_coupes = v[V_BREAK];
    U.sons_ouverts = v[V_CLAVIER] >> 3 & 1;
    DU_CHEF.nb = borner(v[V_NB_SONS], 0, SONS_LAB_MAX);
    DU_CHEF.pas_de_carte = v[V_SANS_CARTE] != 0;
    DU_CHEF.samples = v[V_SAMPLES];
    for (int i = 0; i < SONS_PAGE; i++)
        texte_recu(DU_CHEF.page[i], v + V_PAGE_SONS + i * NOM_MAX, NOM_MAX);
    for (int t = 0; t < NB_PISTES; t++)
    {
        int k = v[V_PLACES + 2 * t] | v[V_PLACES + 2 * t + 1] << 8;
        DU_CHEF.place[t] = k <= NB_PREREGLAGES + DU_CHEF.nb ? k - 1 : -1;
        texte_recu(DU_CHEF.piste[t], v + V_SONS_PISTES + t * NOM_MAX, NOM_MAX);
    }
    sample_vu_t *s = &DU_CHEF.sample;
    s->etat = (uint8_t)borner(v[V_SAMPLE] & 7, SAMPLE_AUCUN, SAMPLE_ILLISIBLE);
    s->zones = (uint8_t)borner(v[V_SAMPLE] >> 3, s->etat == SAMPLE_PRET, SAMPLE_ZONES_MAX);
    s->grave = v[V_S_GRAVE] & 127;
    s->aigu = v[V_S_AIGU] & 127;
    s->debut = (uint8_t)borner(v[V_S_DEBUT], 0, ONDE_L);
    s->nb = (uint8_t)borner(v[V_S_NB], 0, SONS_LAB_MAX);
    s->rang = (uint8_t)borner(v[V_S_RANG], 0, s->nb);
    s->ko = (uint16_t)(v[V_S_KO] | v[V_S_KO + 1] << 8);
    s->boucle = (uint16_t)(v[V_S_BOUCLE] | v[V_S_BOUCLE + 1] << 8);
    for (int i = 0; i < ONDE_L; i++)
        s->onde[i] = (uint8_t)borner(v[V_S_ONDE + i / 2] >> (i % 2 * 4) & 15, 0, ONDE_MAX);
    U.page_sons = borner(v[V_SONS] - 1, 0, nb_pages_sons() - 1);
    if (v[V_ACCENT] < NB_ACCENTS && v[V_ACCENT] != U.accent_miroir)
    {
        U.accent_miroir = v[V_ACCENT];
        palette_choisir(U.accent_miroir);
        zones_oublier(HAUT);
        zones_oublier(BAS);
    }
    U.focus = lire_v32(v + V_FOCUS);
    U.touche = lire_v32(v + V_TOUCHE);
    int but = v[V_CLAVIER_BUT] | v[V_CLAVIER_BUT + 1] << 8;
    U.clavier_but = but == B_RENOMMER || but == B_RENOMMER_SCENE || lot_du_bouton(but) >= 0 ? but : B_ENREG_SOUS;
    texte_recu(U.nom_edite, v + V_NOM, NOM_MAX);
    // Un message nouveau du chef (pas pendant l'aide du miroir).
    uint16_t n = (uint16_t)(v[V_MESSAGE_N] | v[V_MESSAGE_N + 1] << 8);
    if (n != U.message_n_vu && U.aide_images <= 0)
    {
        U.message_n_vu = n;
        if (v[V_MESSAGE])
        {
            texte_recu(U.message, v + V_MESSAGE, (int)sizeof(U.message));
            U.message_sorte = borner(v[V_SORTE], MSG_OK, MSG_ALERTE);
            U.message_images = MESSAGE_IMAGES;
        }
    }
}

#define SELECT_TENU_IMAGES 60   // SELECT tenu une seconde : quitter le miroir

// Quitter le miroir : le projet du chef devient celui de cette DS, le
// synthé le reprend (sans les gestes du chef), la lecture s'arrête.
static void quitter_miroir(void)
{
    ensemble_quitter();
    appliquer_projet();
    U.accent_miroir = -1;
    palette_choisir(C->accent);
    zones_oublier(HAUT);
    zones_oublier(BAS);
    U.liste_valide = false;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        U.geste[k] = false;
    U.geste_doigt = -1;
    U.xy_x = U.xy_y = 0;
    U.xy_tenu = false;
    lots_lacher();
    U.solo = false;
    U.apprendre = false;
    U.select_images = 0;
    U.aide_images = 0;
    U.mode = MODE_COMPO;
    changer_page(PAGE_REGLAGES);
    U.section = SECTION_ENSEMBLE;
    ui_message("Miroir quitté : le projet est à toi");
}

// Une image du miroir : ses touches ne font rien (sauf SELECT tenu, qui le
// quitte, et l'aide qu'une autre montre) ; l'écran reprend la vue du chef.
static void tache_miroir(uint32_t appuye, uint32_t tenu)
{
    const ens_t *en = ensemble();
    if (tenu & KEY_SELECT)
    {
        if (++U.select_images >= SELECT_TENU_IMAGES)
        {
            quitter_miroir();
            return;
        }
    }
    else
    {
        U.select_images = 0;
    }
    if (appuye & (KEY_A | KEY_B | KEY_X | KEY_Y | KEY_L | KEY_R | KEY_START | KEY_SELECT | KEY_TOUCH | KEY_UP
                  | KEY_DOWN | KEY_LEFT | KEY_RIGHT))
    {
        U.aide_images = MESSAGE_IMAGES;
        message(MSG_ATTENTE, "Miroir de %s · SELECT tenu : quitter", en->chef);
    }
    if (U.aide_images > 0)
        U.aide_images--;
    const uint8_t *v = ens_miroir_vue(en);
    if (v && en->mir.vues != U.vues_lues)
    {
        U.vues_lues = en->mir.vues;
        vue_lire(v);
    }
    U.accord = borner(U.accord, 0, P->nb_accords - 1);
    int cg, cd;
    synthe_cretes(&cg, &cd);
    U.ng = cg > U.ng ? cg : U.ng * 7 / 8;
    U.nd = cd > U.nd ? cd : U.nd * 7 / 8;
    U.focus_haut = U.focus;
}

// Les fragments des lots : chacun fournit ce que le bloc « Les lots du
// sampler », plus haut, déclare. Son mode d'emploi est en tête.
#include "ui_grain.h"
#include "ui_nuage_live.h"
#include "ui_futs.h"
#include "ui_sequence.h"
#include "ui_rendus.h"
#include "ui_sons.h"

// Les samples que nomme le projet, relus dès qu'il change ; ce qui manque se
// dit (au démarrage, une fois le logo passé).
static void accorder_samples(void)
{
    U.sans_sample |= samples_accorder(P);
    if (!U.sans_sample || U.accueil > 0)
        return;
    int t = __builtin_ctz(U.sans_sample), etat = samples_etat(t);
    if (U.sans_sample & (U.sans_sample - 1))
        message(MSG_ALERTE, "%d pistes sans leur sample", __builtin_popcount(U.sans_sample));
    else if (etat > SAMPLE_PRET)
        message(MSG_ALERTE, "%s : sample %s", NOMS_PISTES[t],
                etat == SAMPLE_ABSENT ? "absent de la carte" : etat == SAMPLE_LOURD ? "trop lourd" : "illisible");
    U.sans_sample = 0;
}

void ui_tache(void)
{
    scanKeys();
    uint32_t appuye = keysDown(), lache = keysUp(), tenu = keysHeld(), rep = keysDownRepeat();

    if (U.message_images > 0)
        U.message_images--;
    if (U.accueil > 0)
        U.accueil--;
    accorder_samples();
    lots_tache(TACHE_DEBUT);
    economie();
    uint8_t ip_mac[4];
    int port_mac;
    if (reseau_mac_invite(ip_mac, &port_mac)
        && (memcmp(ip_mac, C->ip, 4) != 0 || port_mac != C->port))
    {
        memcpy(C->ip, ip_mac, 4);
        C->port = (uint16_t)port_mac;
        sauver_config();
        ui_message("Mac : %u.%u.%u.%u", (unsigned)ip_mac[0], (unsigned)ip_mac[1], (unsigned)ip_mac[2],
                   (unsigned)ip_mac[3]);
    }
    if (U.page == PAGE_REGLAGES || U.page == PAGE_WIFI)
    {
        if (U.releve_images-- <= 0 || CX.etat_wifi != reseau_etat() || CX.etat_rtp != reseau_rtp()->etat
            || CX.etat_ens != ensemble_etat() || CX.nb_ens != ens_nb_membres(ensemble()))
        {
            relever_connexion();
            U.releve_images = 11;
        }
    }
    else
        U.releve_images = 0;
    if (U.confirmer_images > 0)
        U.confirmer_images--;
    son_ailleurs();
    // Le miroir montre l'écran du chef : ses touches ne font rien.
    if (seq_role() == ENS_MIROIR)
    {
        tache_miroir(appuye, tenu);
        return;
    }
    U.l_tenu = (tenu & KEY_L) != 0;
    messages_envoi();
    messages_atelier();
    // On part au Lab : plus rien ne se touche.
    if (U.depart_images)
    {
        U.touche = -1;
        U.a_tenu = false;
        if (--U.depart_images == 0)
            partir_au_lab();
        return;
    }

    if (seq_role() == ENS_MEMBRE)
        U.accord = borner(U.accord, 0, P->nb_accords - 1);
    if (appuye & KEY_START)
        lecture();
    if (appuye & KEY_SELECT)
    {
        seq_lacher_directes();
        U.note_y = -1;
        U.piste = (U.piste + 1) % (NB_PISTES + 1);
        page_du_son();
    }
    // L : l'onglet suivant au relâcher, s'il n'a pas servi (L tenu +
    // toucher : l'autre geste).
    if (appuye & KEY_L)
        U.epaule_utilisee = false;
    if ((lache & KEY_L) && !U.epaule_utilisee)
        onglet_suivant();
    // R : l'autre mode tout de suite ; tenu (ou l'écran touché pendant), on
    // y revient au relâcher.
    if (appuye & KEY_R)
    {
        U.r_images = 0;
        U.r_utilisee = false;
        basculer_mode();
    }
    else if ((tenu & KEY_R) && U.r_images >= 0)
    {
        U.r_images++;
    }
    if (lache & KEY_R)
    {
        if (U.r_images >= R_TENU_IMAGES || U.r_utilisee)
            basculer_mode();
        U.r_images = -1;
    }
    // En Live, X, Y et B tenus sont des gestes (plus bas).
    bool en_live = page_live(U.page);
    if ((appuye & KEY_X) && !en_live)
    {
        uint8_t *muet = muet_de(U.piste);
        *muet = !*muet;
        message(*muet ? MSG_ATTENTE : MSG_OK, "%s %s", NOMS_PISTES[U.piste], *muet ? "coupée" : "rétablie");
    }
    if ((appuye & KEY_Y) && !en_live)
        touche_y(true);
    if (lache & KEY_Y)
        touche_y(false);
    if ((appuye & KEY_B) && !en_live)
    {
        int f = index_de(U.focus);
        if (U.page == PAGE_WIFI)
            changer_page(PAGE_REGLAGES);
        else if (U.page == PAGE_CLAVIER)
            appuyer(B_CLAVIER_ANNULER);
        else if (U.page == PAGE_SON && vue_ouverte())
            *vue_des_sons() = false;
        else if (f >= 0 && W[f].genre == W_PAS)
            pas_de(rang_du_pas(W[f].id))->on = 0;
    }

    if (appuye & KEY_A)
    {
        U.a_tenu = true;
        U.a_utilise = false;
    }
    uint32_t dir = rep & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (dir)
    {
        int f = index_de(U.focus);
        if (U.a_tenu && (tenu & KEY_A) && f >= 0)
        {
            ajuster(&W[f], dir);
            U.a_utilise = true;
        }
        else if (en_live && (dir & (KEY_LEFT | KEY_RIGHT)))
        {
            // Live : ← rejoue la scène, → la suivante (sans répétition).
            if (appuye & KEY_RIGHT)
                suivante();
            else if (appuye & KEY_LEFT)
                rejouer();
        }
        else if (!passer_page(dir))
        {
            deplacer(dir);
        }
    }
    if (lache & KEY_A)
    {
        int f = index_de(U.focus);
        if (U.a_tenu && !U.a_utilise && f >= 0)
            activer(&W[f]);
        U.a_tenu = false;
    }

    tactile(appuye, tenu, lache);
    seq_piste_clavier(U.page == PAGE_ACCORDS ? PISTE_ACCORDS : U.piste);
    apprendre();

    // Live : les gestes tenus au doigt, ou par Y, X et B.
    en_live = page_live(U.page);
    // (Ceux du nuage, après eux : au doigt seulement.)
    bool g[NB_GESTES_TOUS] =
    {
        U.geste_doigt == GESTE_BREAK || (en_live && (tenu & KEY_Y)),
        U.geste_doigt == GESTE_ROULEMENT || (en_live && (tenu & KEY_X)),
        U.geste_doigt == GESTE_ECHO || (en_live && (tenu & KEY_B)),
    };
    for (int k = NB_GESTES; k < NB_GESTES_TOUS; k++)
        g[k] = U.geste_doigt == k;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        if (g[k] != U.geste[k])
        {
            U.geste[k] = g[k];
            geste(k, g[k]);
        }
    appliquer_gestes();
    // La fin du set (ou l'arrêt à la mesure) entendue : l'arrêt. Après la
    // fin du set, la première scène est choisie et se remet en place.
    if (seq_fini())
    {
        seq_arret();
        if (U.fin_du_set)
        {
            U.scene = 0;
            seq_scene(0, 1);
            message(MSG_OK, "Fin du set");
        }
        U.fin_du_set = false;
    }
    // La scène choisie suit celle qu'on entend.
    int sv = seq_scene_jouee();
    if (seq_joue() && sv != U.scene_vue)
        U.scene = scene_jouee();
    U.scene_vue = seq_joue() ? sv : -1;

    // La page vue reste dans la longueur de la piste choisie (une autre
    // piste, une longueur raccourcie). En lecture, elle suit la page qui
    // joue, sauf pendant qu'on touche l'écran ou qu'on tient A : un pas
    // qu'on règle ne change pas sous le stylet.
    if (page_vue() >= pages_choisies())
        voir_page(pages_choisies() - 1);
    // L'onglet Grain n'est qu'aux pistes à nuage.
    if (U.groupe == GROUPE_GRAIN && !onglet_grain())
        U.groupe = 0;
    int joue = seq_pas(U.piste);
    if (U.suivre && joue >= 0 && joue / NB_PAS != page_vue() && !(tenu & (KEY_TOUCH | KEY_A)))
        voir_page(joue / NB_PAS);

    // Les niveaux de sortie : la crête, qui retombe doucement.
    int cg, cd;
    synthe_cretes(&cg, &cd);
    U.ng = cg > U.ng ? cg : U.ng * 7 / 8;
    U.nd = cd > U.nd ? cd : U.nd * 7 / 8;
    U.focus_haut = U.focus;
    lots_tache(TACHE_FIN);
    // Ses miroirs montrent ce que montre l'écran (l'état se compare alors) ;
    // écrite dès qu'elle mène par la box, un miroir qui arrive l'a juste.
    if (ensemble_etat() == ENS_E_CHEF && ensemble_par_box())
    {
        vue_ecrire(ensemble()->vue);
        ensemble()->vue_n++;
    }
}

void ui_dessiner(int ecran)
{
    synthe_notes(U.notes);
    if (ecran == HAUT)
    {
        dessin_ecran(HAUT);
        // Une autre page : repartir d'un écran vide plutôt que dessiner deux
        // fois (en Live, le tableau de bord est le même pour chaque onglet).
        int haut = live() ? PAGE_JOUER : U.page;
        if (haut != U.page_haut)
        {
            zones_oublier(HAUT);
            U.page_haut = haut;
        }
        zones_debut();
        dessiner_haut();
        if (zones_changees())
        {
            zones_oublier(HAUT);
            zones_debut();
            dessiner_haut();
            zones_changees();
        }
        return;
    }

    dessin_ecran(BAS);
    dessin_bas_sombre(page_live(U.page));
    // Une autre page, ou le message qui apparaît ou s'en va : tout redessiner.
    if (U.page != U.page_dessinee)
    {
        zones_oublier(BAS);
        U.page_dessinee = U.page;
    }

    for (int passe = 0; passe < 3; passe++)
    {
        zones_debut();
        nbW = 0;
        switch (U.page)
        {
            case PAGE_PAS: page_pas(); break;
            case PAGE_ACCORDS: page_accords(); break;
            case PAGE_SON: page_son(); break;
            case PAGE_REGLAGES: page_reglages(); break;
            case PAGE_CLAVIER: page_clavier(); break;
            case PAGE_JOUER: page_jouer(); break;
            case PAGE_SCENES: page_scenes(); break;
            case PAGE_GESTES: page_gestes(); break;
            case PAGE_MIXAGE: page_mixage(); break;
            default: page_wifi(); break;
        }
        entre_deux();
        barre_onglets();

        // D'autres éléments qu'au passage d'avant (groupe Osc/Filtre/Env/LFO,
        // piste, section) : tout redessiner.
        if (zones_changees())
        {
            zones_oublier(BAS);
            continue;
        }
        // Aucun élément choisi (page changée) : le premier utile, et on
        // redessine pour le montrer tout de suite. (En Live, rien : on y
        // touche, la croix y lance les scènes.)
        if (index_de(U.focus) < 0 && !page_live(U.page))
        {
            // De préférence le pas ou l'accord déjà choisi : changer de page ne
            // fait pas perdre la sélection.
            bool trouve = false;
            int prefere = U.page == PAGE_PAS ? index_de(cle(W_PAS, id_du_pas()))
                          : (U.page == PAGE_ACCORDS ? index_de(cle(W_ACCORD, U.accord)) : -1);
            if (prefere >= 0)
            {
                choisir(&W[prefere]);
                trouve = true;
            }
            for (int i = 0; i < nbW && !trouve; i++)
            {
                int g = W[i].genre;
                if (g == W_PAS || g == W_ACCORD || g == W_CHAMP || g == W_AP || g == W_PROJET || g == W_TOUCHE
                    || g == W_COULEUR)
                {
                    choisir(&W[i]);
                    trouve = true;
                }
            }
            if (trouve)
                continue;
        }
        break;
    }
}

void ui_carte_changee(void)
{
    if (est_miroir())
        return;         // un miroir montre la carte de son chef
    lister_sons(entre_deux);
    samples_oublier();  // ui_tache les relit
}

void ui_init(projet_t *projet, config_t *config)
{
    P = projet;
    C = config;
    palette_choisir(C->accent);
    synthe_processeur(config_processeur(C));
    memset(&U, 0, sizeof(U));
    U.focus = -1;
    U.touche = -1;
    U.accord_joue = -1;
    U.accueil = ACCUEIL_IMAGES;
    U.confirmer = -1;
    U.note_y = -1;
    U.page_dessinee = -1;
    U.page_haut = -1;
    U.octave_clavier = 2;
    U.suivre = true;
    strcpy(U.choix, config->fichier);
    U.mode = MODE_COMPO;
    U.page_autre = PAGE_JOUER;
    U.r_images = -1;
    U.scene_vue = -1;
    U.geste_doigt = -1;
    U.cibles = (1 << PISTE_ACCORDS) | (1 << PISTE_ARPEGE);
    U.accent_miroir = -1;
    memset(&DU_CHEF, 0, sizeof(DU_CHEF));
    memset(SU, 0, sizeof(SU));
    SV.su = false;
    lister_sons(NULL);
    lots_tache(TACHE_INIT);
#ifdef MESURE
    U.page = PAGE_REGLAGES;     // la mesure du processeur, en haut
#endif
    keysSetRepeat(20, 5);
}

#ifdef ESSAI_HOTE
// Pour le banc d'essai (essais/interface.c)
int ui_essai_page(void) { return U.page; }
int ui_essai_mode(void) { return U.mode; }
int ui_essai_scene(void) { return U.scene; }
int ui_essai_section(void) { return U.section; }
int ui_essai_groupe(void) { return U.groupe; }
int ui_essai_sous_page(void) { return U.groupe < NB_GROUPES ? U.sous[U.groupe] : 0; }
int ui_essai_sons(void) { return U.sons_ouverts || U.sons_fut ? U.page_sons : -1; }
const char *ui_essai_nom_son(int piste)
{
    const char *nom = nom_son_de(piste);
    return nom ? nom : "";
}
int ui_essai_octave_clavier(void) { return U.octave_clavier; }
int ui_essai_piste(void) { return U.piste; }
int ui_essai_fut(void) { return U.fut; }
int ui_essai_pas(void) { return U.pas; }
bool ui_essai_suivre(void) { return U.suivre; }
int ui_essai_accord(void) { return U.accord; }
int ui_essai_nb_elements(void) { return nbW; }
const char *ui_essai_message(void) { return U.message_images > 0 ? U.message : ""; }
const char *ui_essai_nom_edite(void) { return U.nom_edite; }
int ui_essai_nb_projets(void) { return U.nb_liste; }

void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h)
{
    const widget_t *w = &W[i];
    *genre = w->genre;
    *id = w->id;
    *x = w->x;
    *y = w->y;
    *l = w->l;
    *h = w->h;
}

bool ui_essai_centre(int genre, int id, int *x, int *y)
{
    for (int i = 0; i < nbW; i++)
    {
        if (W[i].genre == genre && W[i].id == id)
        {
            *x = W[i].x + W[i].l / 2;
            *y = W[i].y + W[i].h / 2;
            return true;
        }
    }
    return false;
}
#endif
