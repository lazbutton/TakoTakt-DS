// TakoTakt Lab : LOOP, ce qu'il fait quand une note part, et les gestes de ses
// pages (fiche T14 ; posé par le socle des types, fiche T00). Le mode
// d'emploi : moteur/jeu.h.
//
// Chaque tranche part et finit comme une note : c'est PLAY qui la met sur son
// temps. Ici, la vitesse à laquelle elle se lit quand FOLLOW n'est pas Slices :
// celle du tempo de PLAY contre celui de la boucle.

#include <string.h>

#include "modele/cuire_loop.h"
#include "modele/prise.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/bande.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

bool jeu_loop_note(const son_t *s, int note, int velocite)
{
    (void)s;
    (void)note;
    (void)velocite;
    return false;       // le socle la joue
}

bool jeu_loop_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

void jeu_loop_bloc(const son_t *s)
{
    // Ce qui en décide, relu à chaque bloc ; le calcul (des divisions), seulement
    // quand cela change.
    static struct
    {
        int16_t tempo, mesures, de, a, joue;
        uint32_t trames, freq, su;
    } vu;
    static loop_t l;
    static int32_t vitesse;
    static uint32_t naturelle;          // ce que dure la boucle à sa vitesse, en trames du son qui sort
    static int pas_trames;
    __typeof__(vu) ici;
    memset(&ici, 0, sizeof(ici));
    ici.tempo = (int16_t)son_lire(s, R_LOOP_TEMPO);
    ici.mesures = (int16_t)son_lire(s, R_LOOP_BARS);
    ici.de = (int16_t)son_lire(s, R_REC_START);
    ici.a = (int16_t)son_lire(s, R_REC_END);
    ici.joue = (int16_t)borner(son_valeur(R_PLAY_TEMPO), 40, 240);     // celui que joue la phrase, sous X aussi
    ici.trames = s->prise_trames;
    ici.freq = prise_freq();
    prise_tempo(&ici.su, NULL);
    if (memcmp(&ici, &vu, sizeof(ici)))
    {
        vu = ici;
        loop_lire(s, &l);
        vitesse = bande_tempo(ici.joue * 1000, (int)l.milli_bpm);
        naturelle = (uint32_t)((uint64_t)l.longueur * SAMPLE_FREQ_PLEINE / ici.freq);
        pas_trames = (int)(15ull * HORLOGE_BUS / ((uint64_t)TOPS_PAR_TRAME * (unsigned)ici.joue));
    }
    const int suivi = loop_suivi(s);
    // Redits pareils, ils ne changent rien ; une autre bande a pu passer entre-temps.
    if (suivi == LOOP_SPEED)
        bande_regler(&(bande_reglages_t){ .vitesse = vitesse });
    else
        bande_regler(NULL);
    if (suivi == LOOP_STRETCH)
        synthe_grain_tempo(pas_trames);
    synthe_grain_boucle(PISTE_LABO, naturelle, suivi == LOOP_STRETCH ? 16 * l.mesures : 0);
    // PITCH est à PLAY : le changer ne recuit pas tout seul.
    if (son_lire(s, R_PLAY_PITCH) != loop_pitch_cuit() && prise_de(s))
        labo_regler(s, R_TYPE);
}
