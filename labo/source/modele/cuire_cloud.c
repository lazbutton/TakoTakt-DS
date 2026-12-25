// TakoTakt Lab : CLOUD, ce qu'il cuit et son nuage (fiche T19). Le mode
// d'emploi : modele/cuire_cloud.h, et modele/type.h, « Les accroches du modèle ».
//
// Le sample est celui du socle, tel quel : la note, que le nuage lit.

#include <string.h>

#include "coeur/grain.h"
#include "modele/cuire_cloud.h"

bool cloud_traduit(const son_t *s)
{
    return type_choisi(s) || son_lire(s, R_CLOUD_PRESET) != REGLAGES[R_CLOUD_PRESET].depart
           || son_lire(s, R_CLOUD_WINDOW) != REGLAGES[R_CLOUD_WINDOW].depart
           || son_lire(s, R_CLOUD_DRIFT) != REGLAGES[R_CLOUD_DRIFT].depart;
}

// ---------------------------------------------------------------------------
// PRESET pose un nuage tout fait : ses réglages, d'un seul geste. La place, la
// fenêtre, le second son et le partage du nuage sont à qui les a réglés.

// DRIFT va avec : un nuage gelé ne bouge pas, les gouttes et l'essaim avancent,
// la nappe rampe.
static const uint8_t DERIVE_DU_NUAGE[NB_NUAGES] =
{
    [NUAGE_GEL] = 0, [NUAGE_PLUIE] = 2, [NUAGE_ESSAIM] = 2, [NUAGE_NAPPE] = 1, [NUAGE_BEGAIEMENT] = 0,
};

static bool a_la_main(int octet)
{
    return octet == G_LECTURE || octet == G_PLACE || octet == G_FENETRE_DE || octet == G_FENETRE_A
           || octet == G_NUAGE || octet == G_MELANGE || octet == G_SUIVRE;
}

static void poser(int n)
{
    uint8_t bloc[GRAIN_OCTETS];
    grain_defaut(bloc);
    if (!grain_prereglage(n, bloc))
        return;
    // La tête à la vitesse du son, ni gelée ni arrêtée : c'est DRIFT qui la tient.
    bloc[G_VITESSE] = 150;
    bloc[G_GEL] = 0;
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        if (!a_la_main(k))
            son_regler(R_CLOUD_MODE + k, bloc[k]);
    son_regler(R_CLOUD_DRIFT, DERIVE_DU_NUAGE[n]);
}

void cuire_cloud(cuisson_t *c)
{
    if (c->id == R_CLOUD_PRESET && c->son == son())
        poser(son_valeur(R_CLOUD_PRESET));
}

// ---------------------------------------------------------------------------
// Le bloc du nuage

// La fenêtre : « largeur » pour cent de la prise autour de la place, dans la part
// que WIN FROM et WIN TO laissent ; la place se redit dans cette fenêtre-là.
static void fenetrer(uint8_t bloc[GRAIN_OCTETS], int largeur)
{
    const int de = bloc[G_FENETRE_DE], a = bloc[G_FENETRE_A];
    const int bas = de < a ? de : a, haut = de < a ? a : de;
    if (haut == bas)
        return;
    const int place = bas + ((haut - bas) * bloc[G_PLACE] + 63) / 127;
    const int l = borner((127 * largeur + 50) / 100, 1, haut - bas);
    const int debut = borner(place - l / 2, bas, haut - l);
    bloc[G_FENETRE_DE] = (uint8_t)debut;
    bloc[G_FENETRE_A] = (uint8_t)(debut + l);
    bloc[G_PLACE] = (uint8_t)(((place - debut) * 127 + l / 2) / l);
}

void nuage_cloud(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Une prise que MODE lit d'un trait se lit par grains.
    if (bloc[G_LECTURE] == CLOUD_STRAIGHT)
        bloc[G_LECTURE] = CLOUD_GRAINS;
    if (bloc[G_LECTURE] != CLOUD_GRAINS || !cloud_traduit(s))
        return;
    fenetrer(bloc, son_lire(s, R_CLOUD_WINDOW));
    static const uint8_t PART[] = { 0, 10, 40, 100 };    // Off, Slow, Mid, Fast
    const int vitesse = bloc[G_VITESSE] - 100, p = PART[borner(son_lire(s, R_CLOUD_DRIFT), 0, 3)];
    bloc[G_VITESSE] = (uint8_t)(100 + (vitesse * p + (vitesse < 0 ? -50 : 50)) / 100);
}
