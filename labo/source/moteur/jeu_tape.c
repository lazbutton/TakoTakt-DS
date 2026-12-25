// TakoTakt Lab : TAPE, la bande réglée à chaque bloc d'après SPEED, SPIN et AGE, et
// les gestes de PLAY › TAPE (fiche T21 ; posé par le socle des types, fiche T00).
// Le mode d'emploi : moteur/jeu.h, et moteur/bande.h pour la bande.
//
// Les notes partent et finissent comme les autres (le socle les joue) : la bande
// les lit toutes à sa vitesse. WOW, lui, est le LFO du patch (modele/cuire_tape.h).
//
// PLAY › TAPE tient une note à elle, celle de la prise : la bande ne bouge que si
// quelque chose la joue. Poser le stylet la lance, à l'arrêt sous lui ; elle reste
// après le levé, puisque la bande continue de tourner.

#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/bande.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

static struct
{
    bool tient;             // la page a une note tenue
    uint8_t note;
} J;

bool jeu_tape_note(const son_t *s, int note, int velocite)
{
    (void)s;
    (void)note;
    (void)velocite;
    return false;       // le socle la joue
}

bool jeu_tape_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

// Redits pareils, les réglages ne changent rien.
static void regler(const son_t *s)
{
    bande_regler(&(bande_reglages_t){
        .vitesse = bande_pourcent(son_lire(s, R_TAPE_SPEED)),
        .spin_ms = son_lire(s, R_TAPE_SPIN) * 100,          // des dixièmes de seconde
        .age = son_lire(s, R_TAPE_AGE),
    });
}

void jeu_tape_bloc(const son_t *s)
{
    regler(s);
}

// La bande du son qu'on entend, avant que les blocs ne passent : un geste de la
// page peut arriver avant le premier (le son vient d'arriver).
static void preparer(void)
{
    const son_t *s = historique_entendu();
    if (s->source == SOURCE_PRISE && son_lire(s, R_TYPE) == TYPE_TAPE)
        regler(s);
}

// La touche où la prise s'entend telle quelle.
static int note_de_la_prise(void)
{
    if (type_tranches(son()) != SLICE_OFF)
        return prise_tranche_note(0);
    prise_vue_t v;
    return prises_vue(prises_choisie(), &v) ? v.note : son_valeur(R_REC_ROOT);
}

bool jeu_tape_tient(void)
{
    return J.tient && prise_tete() >= 0;        // sans boucle, la note finit au bout
}

void jeu_tape_arreter(void)
{
    if (J.tient)
        labo_note_off(J.note);
    J.tient = false;
}

void jeu_tape_poser(void)
{
    if (!prise_cuite())
        return;
    preparer();
    bande_poser();
    if (jeu_tape_tient())
        return;
    jeu_tape_arreter();
    J.note = (uint8_t)borner(note_de_la_prise(), 0, 127);
    labo_note_on(J.note, son_valeur(R_PLAY_VELOCITY));
    J.tient = true;
}

void jeu_tape_tirer(int trames)
{
    bande_tirer(trames);
}

void jeu_tape_lacher(void)
{
    bande_lacher();
}

void jeu_tape_frein(bool frein)
{
    preparer();
    bande_freiner(frein);
}

void jeu_tape_renverser(void)
{
    preparer();
    bande_renverser(!bande_renversee());
}

void jeu_tape_ralentir(void)
{
    preparer();
    bande_ralentir(!bande_ralentie());
}

jeu_tape_t jeu_tape_etat(void)
{
    return (jeu_tape_t){
        .frein = bande_freinee(),
        .envers = bande_renversee(),
        .demi = bande_ralentie(),
        .tenue = bande_tenue(),
        .vitesse = bande_vitesse(),
    };
}
