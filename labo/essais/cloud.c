// TakoTakt Lab, essais : CLOUD (PLAN-TYPES.md, fiche T19), ce que ses cases font
// au nuage et ce que le stylet y met.
//
// PRESET pose un nuage tout fait d'un seul geste ; WINDOW ouvre autour de la
// place une part de la prise ; DRIFT garde une part de la vitesse ; un CLOUD
// d'avant ces cases ne change pas d'un octet. Sous le stylet : la place et la
// taille par-dessus les réglages, rendues au lever sauf sous FREEZE, reprises
// par un réglage qui les déplace. La DS joue la prise d'un trait.

#include <string.h>

#include "banc.h"
#include "cloud_essai.h"
#include "coeur/grain.h"
#include "coeur/synthe.h"
#include "modele/cuire_cloud.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "moteur/jeu.h"

static void demarrer(bool forte)
{
    banc_demarrer();
    labo_puissance(forte);
    cloud_essai_prise();
}

static void bloc(uint8_t b[GRAIN_OCTETS])
{
    son_nuage(son(), b);
}

// La fenêtre du nuage et la place qu'il y tient.
static bool fenetre(int de, int a, int place)
{
    uint8_t b[GRAIN_OCTETS];
    bloc(b);
    const int ici = b[G_FENETRE_DE] + ((b[G_FENETRE_A] - b[G_FENETRE_DE]) * b[G_PLACE] + 63) / 127;
    if (b[G_FENETRE_DE] != de || b[G_FENETRE_A] != a || ici != place)
        printf("    (fenêtre %d à %d, place %d)\n", b[G_FENETRE_DE], b[G_FENETRE_A], ici);
    return b[G_FENETRE_DE] == de && b[G_FENETRE_A] == a && ici == place;
}

static void essai_window(void)
{
    banc_titre("cloud : WINDOW, une part de la prise autour de la place");
    demarrer(false);
    VERIFIER(type_de(son()) == TYPE_CLOUD && type_choisi(son()), "pas un CLOUD choisi");
    VERIFIER(son_valeur(R_CLOUD_WINDOW) == 30, "le départ : %d", son_valeur(R_CLOUD_WINDOW));
    son_regler(R_CLOUD_POSITION, 64);
    VERIFIER(fenetre(45, 83, 64), "au milieu");
    son_regler(R_CLOUD_WINDOW, 100);
    VERIFIER(fenetre(0, 127, 64), "toute la prise");
    son_regler(R_CLOUD_WINDOW, 30);
    son_regler(R_CLOUD_POSITION, 0);
    VERIFIER(fenetre(0, 38, 0), "au début");
    son_regler(R_CLOUD_POSITION, 127);
    VERIFIER(fenetre(89, 127, 127), "à la fin");
    son_regler(R_CLOUD_WINDOW_FROM, 40);
    son_regler(R_CLOUD_WINDOW_TO, 90);
    son_regler(R_CLOUD_WINDOW, 100);
    VERIFIER(fenetre(40, 90, 90), "dans ce que FROM et TO laissent");
    son_regler(R_CLOUD_WINDOW, 1);
    VERIFIER(fenetre(89, 90, 90), "au plus étroit");
}

static void essai_preset(void)
{
    banc_titre("cloud : PRESET pose un nuage tout fait, d'un geste");
    demarrer(false);
    son_regler(R_CLOUD_POSITION, 60);
    son_regler(R_CLOUD_BLEND, 90);
    const son_t avant = *son();
    son_regler(R_CLOUD_PRESET, NUAGE_PLUIE);
    uint8_t p[GRAIN_OCTETS];
    grain_defaut(p);
    VERIFIER(grain_prereglage(NUAGE_PLUIE, p), "pas de nuage tout fait");
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
    {
        if (k == G_LECTURE || k == G_PLACE || k == G_FENETRE_DE || k == G_FENETRE_A || k == G_NUAGE || k == G_MELANGE
            || k == G_SUIVRE || k == G_VITESSE || k == G_GEL)
            continue;
        VERIFIER(son_valeur(R_CLOUD_MODE + k) == p[k], "l'octet %d : %d au lieu de %d", k, son_valeur(R_CLOUD_MODE + k), p[k]);
    }
    VERIFIER(son_valeur(R_CLOUD_SPEED) == 150 && son_valeur(R_CLOUD_FREEZE) == 0, "la tête");
    VERIFIER(son_valeur(R_CLOUD_DRIFT) == 2, "DRIFT : %d", son_valeur(R_CLOUD_DRIFT));
    VERIFIER(son_valeur(R_CLOUD_POSITION) == 60 && son_valeur(R_CLOUD_BLEND) == 90, "la place et le mélange sont à qui les a réglés");
    VERIFIER(historique_revenir(1), "pas de ligne d'avant");
    VERIFIER(!memcmp(son(), &avant, sizeof(son_t)), "un seul geste : B ne rend pas le son d'avant");

    banc_titre("cloud : DRIFT garde une part de la vitesse");
    son_regler(R_CLOUD_PRESET, NUAGE_PLUIE);
    static const int VITESSE[4] = { 100, 105, 120, 150 };
    for (int d = 0; d < 4; d++)
    {
        son_regler(R_CLOUD_DRIFT, d);
        uint8_t b[GRAIN_OCTETS];
        bloc(b);
        VERIFIER(b[G_VITESSE] == VITESSE[d], "DRIFT %d : vitesse %d", d, b[G_VITESSE]);
    }
}

static void essai_deduit(void)
{
    banc_titre("cloud : un CLOUD d'avant ces cases ne change pas");
    banc_demarrer();
    cloud_essai_prise();
    son_regler(R_TYPE, 0);
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    son_regler(R_CLOUD_POSITION, 40);
    VERIFIER(type_de(son()) == TYPE_CLOUD && !type_choisi(son()), "pas un CLOUD déduit (%d, %d)", type_de(son()), son_valeur(R_TYPE));
    VERIFIER(!cloud_traduit(son()), "traduit");
    uint8_t b[GRAIN_OCTETS];
    bloc(b);
    for (int k = 0; k < GRAIN_OCTETS; k++)
        if (k < NB_REGLAGES_CLOUD)
            VERIFIER(b[k] == son_valeur(R_CLOUD_MODE + k), "l'octet %d : %d au lieu de %d", k, b[k], son_valeur(R_CLOUD_MODE + k));
    son_regler(R_CLOUD_WINDOW, 50);
    VERIFIER(cloud_traduit(son()) && fenetre(8, 72, 40), "WINDOW touchée, il se traduit");
}

// La fenêtre qu'aurait le nuage à cette place, sans rien écrire.
static void bloc_a(int place, uint8_t b[GRAIN_OCTETS])
{
    son_t c = *son();
    son_ecrire(&c, R_CLOUD_POSITION, place);
    son_nuage(&c, b);
}

static bool au_synthe(int place, int taille)
{
    uint8_t b[GRAIN_OCTETS];
    bloc_a(place, b);
    const piste_synthe_t *p = cloud_piste();
    if (p->geste_place != b[G_PLACE] || p->geste_taille != taille || p->grain[G_FENETRE_DE] != b[G_FENETRE_DE])
        printf("    (geste %d %d, fenêtre %d au lieu de %d %d, %d)\n", p->geste_place, p->geste_taille, p->grain[G_FENETRE_DE],
               b[G_PLACE], taille, b[G_FENETRE_DE]);
    return p->geste_place == b[G_PLACE] && p->geste_taille == taille && p->geste_gel == -1
           && p->grain[G_FENETRE_DE] == b[G_FENETRE_DE] && p->grain[G_FENETRE_A] == b[G_FENETRE_A];
}

static bool rendu(void)
{
    uint8_t b[GRAIN_OCTETS];
    bloc(b);
    const piste_synthe_t *p = cloud_piste();
    return p->geste_place == -1 && p->geste_taille == -1 && p->grain[G_FENETRE_DE] == b[G_FENETRE_DE]
           && p->grain[G_PLACE] == b[G_PLACE];
}

static void essai_stylet(void)
{
    banc_titre("cloud : sous le stylet, par-dessus les réglages");
    demarrer(true);
    son_regler(R_CLOUD_POSITION, 20);
    banc_attendre(2);
    const son_t avant = *son();
    jeu_cloud_toucher(100, 90);
    banc_attendre(6);
    VERIFIER(labo_voix() >= 1, "pas de note");
    VERIFIER(au_synthe(100, 90), "au synthé");
    VERIFIER(synthe_grain_tete(PISTE_LABO, NULL) >= 0, "le nuage ne sonne pas");
    VERIFIER(!memcmp(son(), &avant, sizeof(son_t)), "un réglage a changé");
    jeu_cloud_lever();
    banc_attendre(3);
    VERIFIER(rendu() && !jeu_cloud_etat().tenu && !jeu_cloud_etat().note, "levé, tout revient");

    banc_titre("cloud : FREEZE garde l'endroit quand on lève");
    jeu_cloud_geler(true);
    jeu_cloud_toucher(30, 40);
    jeu_cloud_lever();
    banc_attendre(10);
    VERIFIER(au_synthe(30, 40) && jeu_cloud_etat().tenu && jeu_cloud_etat().note, "pas gardé");
    // Un réglage qui ne le déplace pas redonne le bloc du son au synthé : la page
    // le recouvre aussitôt.
    son_regler(R_CLOUD_DENSITY, 10);
    banc_attendre(3);
    VERIFIER(au_synthe(30, 40), "un réglage l'a effacé");
    son_regler(R_CLOUD_SIZE, 20);
    banc_attendre(3);
    VERIFIER(rendu() && !jeu_cloud_etat().tenu, "la taille réglée ne le reprend pas");
    jeu_cloud_toucher(30, 40);
    jeu_cloud_lever();
    banc_attendre(3);
    jeu_cloud_geler(false);
    banc_attendre(3);
    VERIFIER(rendu() && !jeu_cloud_etat().tenu && !jeu_cloud_etat().note, "FREEZE éteint, tout revient");

    banc_titre("cloud : START lâche la note, l'endroit reste ; quitter rend tout");
    jeu_cloud_geler(true);
    jeu_cloud_toucher(70, 50);
    jeu_cloud_lever();
    jeu_cloud_taire();
    banc_attendre(3);
    VERIFIER(au_synthe(70, 50) && !jeu_cloud_etat().note && jeu_cloud_etat().tenu, "taire");
    jeu_cloud_quitter();
    banc_attendre(3);
    VERIFIER(rendu() && !jeu_cloud_etat().gele && !jeu_cloud_etat().tenu, "quitter");

    banc_titre("cloud : la phrase joue déjà la prise");
    banc_touche(KEY_START);
    VERIFIER(phrase_joue(), "pas de phrase");
    jeu_cloud_toucher(30, 40);
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().note && au_synthe(30, 40), "une note de plus, ou rien au synthé");
    jeu_cloud_lever();
    banc_touche(KEY_START);

    banc_titre("cloud : la DS joue la prise d'un trait");
    demarrer(false);
    jeu_cloud_toucher(100, 90);
    banc_attendre(4);
    VERIFIER(labo_voix() >= 1 && cloud_piste()->geste_place == -1, "%d voix, geste %d", labo_voix(), cloud_piste()->geste_place);
    jeu_cloud_lever();
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().note, "la note reste");
}

int main(void)
{
    essai_window();
    essai_preset();
    essai_deduit();
    essai_stylet();
    return banc_bilan("cloud");
}
