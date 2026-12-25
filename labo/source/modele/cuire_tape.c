// TakoTakt Lab : TAPE, ce qu'il cuit et son nuage (fiche T21 ; posé par le socle
// des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches du
// modèle ».
//
// Une bande ne cuit rien : le sample est celui du sampler (la prise de START à
// END, sa boucle), et la bande se lit à sa vitesse dans le cœur. Il ne reste que
// WOW, qui est le LFO du patch.

#include "modele/cuire_tape.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/bande.h"

// Ce que la case dit du LFO, sur une copie du patch : sa forme, sa vitesse, sa
// hauteur.
static patch_t avec_wow(int wow)
{
    patch_t p = son()->patch;
    bande_wow(wow, &p);
    return p;
}

void tape_wow_ecrire(void)
{
    const patch_t p = avec_wow(son_valeur(R_TAPE_WOW));
    son_regler(P_LFO_FORME, p.p[P_LFO_FORME]);
    son_regler(P_LFO_VITESSE, p.p[P_LFO_VITESSE]);
    son_regler(P_LFO_HAUTEUR, p.p[P_LFO_HAUTEUR]);
}

bool tape_wow_a_poser(void)
{
    const patch_t *p = &son()->patch;
    const int wow = son_valeur(R_TAPE_WOW);
    if (!wow || p->p[P_LFO_HAUTEUR] || p->p[P_LFO_FILTRE] || p->p[P_LFO_LARGEUR] || p->p[P_TREMOLO])
        return false;
    // La forme et la vitesse que WOW donne : déjà posé, puis remis à zéro sur LFO.
    const patch_t q = avec_wow(wow);
    return p->p[P_LFO_FORME] != q.p[P_LFO_FORME] || p->p[P_LFO_VITESSE] != q.p[P_LFO_VITESSE];
}

void cuire_tape(cuisson_t *c)
{
    // La case WOW vient de changer : le LFO suit, du même geste.
    if (c->id == R_TAPE_WOW && c->son == son())
        tape_wow_ecrire();
}

void nuage_tape(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}
