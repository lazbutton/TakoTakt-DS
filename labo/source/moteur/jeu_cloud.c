// TakoTakt Lab : CLOUD, ce qu'il fait quand une note part, et les gestes de ses
// pages (fiche T19). Le mode d'emploi : moteur/jeu.h.
//
// Les notes partent et finissent comme les autres (le socle les joue) : le
// nuage est celui du son (modele/cuire_cloud.c), donné au synthé avec lui.
//
// PLAY › TOUCH met un endroit et une taille par-dessus, sans écrire un réglage :
// le bloc du son avec sa place sous le stylet (la fenêtre la suit, comme PLACE),
// et synthe_grain_geste, qui retient la tête et ce qui la pousse. Chaque réglage
// redonne le bloc du son au synthé : jeu_cloud_bloc le recouvre avant le bloc
// suivant.

#include "coeur/grain.h"
#include "coeur/synthe.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

// Ce dont un endroit gelé dépend : un réglage du nuage ou un autre son le
// reprend.
typedef struct
{
    uint32_t prise;
    int preset, place, fenetre, taille, type;
} repere_t;

static struct
{
    bool gele, touche, tenu, note;
    uint8_t num;            // la note de la page
    int place, taille;
    repere_t repere;        // pris au lever, sous FREEZE
} J;

bool jeu_cloud_note(const son_t *s, int note, int velocite)
{
    (void)s;
    (void)note;
    (void)velocite;
    return false;       // le socle la joue
}

bool jeu_cloud_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

static repere_t repere(const son_t *s)
{
    return (repere_t){
        .prise = prise_version(),
        .preset = son_lire(s, R_CLOUD_PRESET),
        .place = son_lire(s, R_CLOUD_POSITION),
        .fenetre = son_lire(s, R_CLOUD_WINDOW),
        .taille = son_lire(s, R_CLOUD_SIZE),
        .type = son_lire(s, R_TYPE),
    };
}

static bool meme(const repere_t *a, const repere_t *b)
{
    return a->prise == b->prise && a->preset == b->preset && a->place == b->place && a->fenetre == b->fenetre
           && a->taille == b->taille && a->type == b->type;
}

// L'endroit tenu, au synthé.
static void donner(const son_t *s)
{
    if (!labo_est_forte())
        return;
    son_t c = *s;
    son_ecrire(&c, R_CLOUD_POSITION, J.place);
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(&c, bloc);
    if (bloc[G_LECTURE] != LECTURE_GRAINS)
        return;
    synthe_grain(PISTE_LABO, bloc);
    synthe_grain_geste(PISTE_LABO, bloc[G_PLACE], J.taille, -1);
}

// Et le son tel qu'il est réglé.
static void rendre(void)
{
    if (!labo_est_forte())
        return;
    synthe_grain_geste(PISTE_LABO, -1, -1, -1);
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(historique_entendu(), bloc);
    synthe_grain(PISTE_LABO, bloc);
}

void jeu_cloud_bloc(const son_t *s)
{
    if (!J.tenu)
        return;
    const repere_t ici = repere(s);
    if (!J.touche && !meme(&ici, &J.repere))
    {
        J.tenu = false;
        rendre();
        return;
    }
    donner(s);
}

// La touche où la prise s'entend telle quelle.
static int note_de_la_prise(void)
{
    prise_vue_t v;
    return prises_vue(prises_choisie(), &v) ? v.note : son_valeur(R_REC_ROOT);
}

void jeu_cloud_taire(void)
{
    if (J.note)
        labo_note_off(J.num);
    J.note = false;
}

static void lacher(void)
{
    jeu_cloud_taire();
    if (J.tenu)
    {
        J.tenu = false;
        rendre();
    }
}

void jeu_cloud_toucher(int place, int taille)
{
    // La phrase joue déjà la prise ; sinon la page lance sa note (et la relance
    // si le Lab s'est tu entre-temps).
    if ((!J.note || !labo_voix()) && !phrase_joue())
    {
        J.num = (uint8_t)borner(note_de_la_prise(), 0, 127);
        labo_note_on(J.num, son_valeur(R_PLAY_VELOCITY));
        J.note = true;
    }
    J.touche = J.tenu = true;
    J.place = borner(place, 0, 127);
    J.taille = borner(taille, 0, 127);
    donner(historique_entendu());
}

void jeu_cloud_lever(void)
{
    if (!J.touche)
        return;
    J.touche = false;
    if (J.gele)
    {
        J.repere = repere(historique_entendu());
        return;
    }
    lacher();
}

void jeu_cloud_geler(bool gele)
{
    J.gele = gele;
    if (!gele && !J.touche)
        lacher();
}

void jeu_cloud_quitter(void)
{
    J.touche = J.gele = false;
    lacher();
}

jeu_cloud_t jeu_cloud_etat(void)
{
    return (jeu_cloud_t){ .gele = J.gele, .touche = J.touche, .tenu = J.tenu, .note = J.note,
                          .place = J.place, .taille = J.taille };
}
