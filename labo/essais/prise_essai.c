// TakoTakt Lab, essais : une prise de bout en bout (voir prise_essai.h).

#include <stdio.h>

#include "modele/son.h"
#include "moteur/moteur.h"
#include "prise_essai.h"

const prise_t *essai_prendre(faux_son_t son, depart_t depart)
{
    static int16_t pcm[2 * PRISE_TRAMES_MAX];
    static prise_t p;
    labo_muet(true);
    faux_micro_son(son);
    micro_ouvrir();
    for (int i = 0; i < 60; i++)
        micro_avancer();
    micro_prendre(pcm, 4 * prise_freq(), depart);
    for (int i = 0; i < 150; i++)
        micro_avancer();
    micro_arreter();
    uint32_t nb = micro_capture()->nb;
    micro_fermer();
    prise_traiter(&p, pcm, nb, depart);
    labo_muet(false);
    return &p;
}

bool essai_garder(const prise_t *p)
{
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "Take 1");
    if (!prise_garder(p, &s))
        return false;
    son_charger(&s, "Take 1 kept");
    return true;
}
