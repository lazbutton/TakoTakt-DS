// TakoTakt Lab, essais : une machine forte (labo_puissance), celle de l'app
// iPhone. Le direct y a toutes les voix du rendu, quoi qui soit allumé ; le son
// s'y calcule finement, en direct comme au rendu (le processeur au maximum du
// cœur) ; un sample y pèse tout ce que permettent les réglages d'EXPORT. Par
// défaut, et après labo_init, le Lab reste celui de la DS : tous les autres
// essais le vérifient.

#include <stdlib.h>

#include "banc.h"
#include "ds/carte.h"
#include "moteur/rendu_sample.h"

static void charger_usine(const char *nom)
{
    son_t s;
    int i = 0;
    while (i < NB_PREREGLAGES - 1 && strcmp(PREREGLAGES[i].nom, nom))
        i++;
    son_usine(&s, i);
    son_charger(&s, "essai");
}

// Un son poussé, une zone courte : rendu jusqu'au bout. Rend une copie de ses
// échantillons (à libérer) et leur poids.
static int16_t *rendre(uint32_t *octets)
{
    charger_usine("Super scie");
    son_regler(R_STACK_ON, 1);
    son_regler(R_EXPORT_RATE, 0);
    son_regler(R_EXPORT_ZONES, 0);
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    int tranches = 0;
    while (rendu()->etat == RENDU_EN_COURS && tranches < 6000)
    {
        rendu_avancer();
        tranches++;
    }
    VERIFIER(rendu()->etat == RENDU_FINI && rendu_de(son()), "le rendu ne finit pas : état %d", rendu()->etat);
    const sample_t *s = rendu_sample();
    *octets = s ? sample_octets(s) : 0;
    int16_t *copie = malloc(*octets ? *octets : 1);
    if (s)
        memcpy(copie, s->zones[0].ech, *octets);
    rendu_oublier();
    return copie;
}

int main(void)
{
    banc_titre("la DS, par défaut : ses voix comptées, ses oscillateurs, son plafond");
    banc_demarrer();
    VERIFIER(!labo_est_forte() && synthe_processeur_lu() == PROC_NORMAL && synthe_voix_permises() == VOIX_DIRECT
                 && rendu_poids_max() == SAMPLES_MAX,
             "au départ : forte %d, processeur %d, %d voix, %u octets", labo_est_forte(), synthe_processeur_lu(),
             synthe_voix_permises(), (unsigned)rendu_poids_max());
    VERIFIER(son_valeur(R_EXPORT_RATE) == 0, "un son neuf sur la DS : RATE %d", son_valeur(R_EXPORT_RATE));
    uint32_t poids_ds;
    int16_t *ds = rendre(&poids_ds);

    banc_titre("une machine forte : toutes les voix en direct, quoi qui soit allumé, et le calcul fin");
    labo_puissance(true);
    VERIFIER(labo_est_forte() && synthe_processeur_lu() == PROC_MAX && synthe_voix_permises() == NB_VOIX_MAX,
             "forte : processeur %d, %d voix", synthe_processeur_lu(), synthe_voix_permises());
    charger_usine("Pad chaud");
    VERIFIER(son_valeur(R_EXPORT_RATE) == 1, "un son neuf sur une machine forte : RATE %d", son_valeur(R_EXPORT_RATE));
    for (int k = 0; k < NB_MODULES_PUSH; k++)
        son_regler(reglage_inter(k), 1);
    banc_attendre(2);
    VERIFIER(labo_voix_direct(son()) == NB_VOIX_MAX && synthe_voix_permises() == NB_VOIX_MAX, "tout allumé : %d voix, %d permises",
             labo_voix_direct(son()), synthe_voix_permises());
    // STACK à 7 voix, cinq notes : 35 demandées, les 32 jouent.
    son_regler(R_STACK_VOICES, 7);
    for (int n = 48; n < 53; n++)
        labo_note_on(n, 100);
    banc_attendre(3);
    VERIFIER(labo_voix() == NB_VOIX_MAX, "cinq notes de sept voix : %d voix sonnent", labo_voix());
    // Le garde-fou garde la main, et ne rend pas au-delà.
    labo_garde_fou(2, 5, 93, true);
    VERIFIER(synthe_voix_permises() < NB_VOIX_MAX, "un décrochage n'ôte rien : %d voix", synthe_voix_permises());
    for (int i = 0; i < 40; i++)
        labo_garde_fou(70, 5, 25, false);
    VERIFIER(synthe_voix_permises() == NB_VOIX_MAX, "le garde-fou rend %d voix", synthe_voix_permises());
    labo_silence();

    banc_titre("une machine forte : un sample à tout ce que permet EXPORT, que la DS refuserait");
    son_regler(R_EXPORT_ZONES, 5);
    son_regler(R_EXPORT_HEAD, 3);
    son_regler(R_EXPORT_LOOP, 3);
    son_regler(R_EXPORT_STEREO, 1);
    son_regler(R_EXPORT_RATE, 1);
    uint32_t poids = son_poids(son());
    VERIFIER(poids > SAMPLES_MAX && poids <= rendu_poids_max() && rendu_poids_max() == SAMPLES_MAX_FORTE,
             "huit zones de 12 s, stéréo, à 32 kHz : %u octets, %u au plus", (unsigned)poids, (unsigned)rendu_poids_max());
    VERIFIER(rendu_commencer(son()), "le plus lourd des samples ne se rend pas");
    rendu_annuler();
    labo_puissance(false);
    VERIFIER(!rendu_commencer(son()), "la DS rend un sample de %u octets", (unsigned)poids);
    labo_puissance(true);

    banc_titre("une machine forte : un rendu calculé finement, deux fois le même, au poids de celui de la DS");
    uint32_t poids_1, poids_2;
    int16_t *fin_1 = rendre(&poids_1), *fin_2 = rendre(&poids_2);
    VERIFIER(poids_1 == poids_ds && poids_2 == poids_ds && poids_ds > 0, "les poids : %u, %u, la DS %u", (unsigned)poids_1,
             (unsigned)poids_2, (unsigned)poids_ds);
    VERIFIER(!memcmp(fin_1, fin_2, poids_1), "deux rendus du même son diffèrent");
    VERIFIER(memcmp(fin_1, ds, poids_ds), "le rendu fin est celui de la DS, à l'octet");
    // Le même son, pas un autre : le niveau des deux rendus à moins de 1 dB.
    double e_ds = 0, e_fin = 0;
    for (uint32_t i = 0; i < poids_ds / 2; i++)
    {
        e_ds += (double)ds[i] * ds[i];
        e_fin += (double)fin_1[i] * fin_1[i];
    }
    VERIFIER(e_ds > 0 && e_fin / e_ds > 0.8 && e_fin / e_ds < 1.26, "le rendu fin n'a pas le niveau de celui de la DS : %.2f",
             e_fin / (e_ds > 0 ? e_ds : 1));
    free(ds);
    free(fin_1);
    free(fin_2);

    banc_titre("labo_init remet la DS");
    banc_demarrer();
    VERIFIER(!labo_est_forte() && synthe_processeur_lu() == PROC_NORMAL && synthe_voix_permises() == VOIX_DIRECT,
             "après labo_init : forte %d, processeur %d, %d voix", labo_est_forte(), synthe_processeur_lu(),
             synthe_voix_permises());
    return banc_bilan("puissance");
}
