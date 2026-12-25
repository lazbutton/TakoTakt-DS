// TakoTakt Lab : l'essai de ce que PLUCK cuit (../source/modele/cuire_pluck.c, fiche
// T17), sur la fausse DS : la corde donnée au synthé est celle de la corde seule
// (moteur/corde.c) aux mêmes réglages, à l'octet ; elle se calcule pendant que l'ancienne
// joue ; DECAY s'entend à la mesure.
//
//   make pluck && ./pluck

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "coeur/synthe_interne.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/cuire_pluck.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/corde.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"
#include "ui/clavier.h"

// Un coup sec sur un fond de souffle, dans une prise d'une demi-seconde.
static void prendre(uint32_t graine_du_coup)
{
    const uint32_t nb = prise_freq() / 2;
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(graine_du_coup);
    faux_frappe(x, nb, prise_freq() / 20, 30000, 30, 700);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 40 }, pcm);
    const prise_t p = { .pcm = pcm, .nb = nb, .debut = prise_freq() / 20 - 3 * prise_freq() / 1000, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(pcm);
    free(x);
}

// Des images jusqu'à ce que rien ne cuise ; rend leur nombre.
static int attendre(void)
{
    int images = 0;
    while (pluck_avance() >= 0 && images < 3000)
    {
        banc_attendre(1);
        images++;
    }
    VERIFIER(pluck_avance() < 0, "la cuisson ne finit pas (%d %%)", pluck_avance());
    return images;
}

static corde_t SEULE;
static int16_t *place_seule;

// La corde seule, sur la même prise, avec ces réglages.
static const sample_t *seule(corde_reglages_t r)
{
    uint32_t n;
    const int16_t *x = pluck_prise(&n);
    VERIFIER(x && n, "pas de prise");
    uint32_t octets = corde_octets(&r, n, prise_freq());
    if (octets > rendu_poids_max())
        octets = rendu_poids_max();
    free(place_seule);
    place_seule = malloc(octets);
    VERIFIER(corde_commencer(&SEULE, x, n, prise_freq(), &r, place_seule, octets), "la corde seule ne part pas");
    corde_finir(&SEULE);
    return corde_sample(&SEULE);
}

static bool pareils(const sample_t *a, const sample_t *b)
{
    if (!a || !b || a->nb_zones != b->nb_zones || a->frequence != b->frequence)
        return false;
    for (int z = 0; z < a->nb_zones; z++)
    {
        const sample_zone_t *p = &a->zones[z], *q = &b->zones[z];
        if (p->tete != q->tete || p->boucle != q->boucle || p->racine != q->racine || p->derniere != q->derniere
            || memcmp(p->ech, q->ech, (p->tete + p->boucle) * sizeof(int16_t)))
            return false;
    }
    return true;
}

// Les réglages du son en cours, comme corde.h les dit.
static corde_reglages_t ceux_du_son(void)
{
    const int hit = son_valeur(R_PLUCK_HIT);
    return (corde_reglages_t){
        .hit_ms = hit < 100 ? 2 * hit : 0, .decay_ms = loi_pluck_ms(son_valeur(R_PLUCK_DECAY)),
        .damp = son_valeur(R_PLUCK_DAMP), .pick = son_valeur(R_PLUCK_PICK), .stiff = son_valeur(R_PLUCK_STIFF),
        .body = son_valeur(R_PLUCK_BODY), .feed = son_valeur(R_PLUCK_FEED) != 0,
    };
}

// Les échantillons et les zones du seul fichier de la carte (« corde.son »).
static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    return fseek(ctx, (long)position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

static bool dans_le_fichier(const sample_t *s)
{
    static fson_lecteur_t l;
    FILE *f = fopen(FAUX_CARTE_RACINE "/takotakt/sons/corde.son", "rb");
    if (!f)
        return false;
    fseek(f, 0, SEEK_END);
    bool ok = fson_ouvrir(&l, lire, f, (uint32_t)ftell(f)) == FSON_OK && l.sample.nb_zones == s->nb_zones
              && fson_poids(&l.sample) == sample_octets(s);
    for (int z = 0; ok && z < s->nb_zones; z++)
    {
        const uint32_t n = fson_octets_zone(&l.sample, z);
        void *zone = malloc(n);
        ok = fson_lire_zone(&l, z, zone, n) == FSON_OK && !memcmp(zone, s->zones[z].ech, n);
        free(zone);
    }
    fclose(f);
    return ok;
}

static void commencer(void)
{
    banc_demarrer();
    prendre(7);
    type_changer(TYPE_PLUCK);
}

static int zones(void) { return prise_cuite() ? prise_cuite()->nb_zones : 0; }

static void essai_cuisson(void)
{
    banc_titre("pluck : la corde se calcule par étapes, puis c'est celle de la corde seule");
    commencer();
    VERIFIER(pluck_avance() >= 0 && zones() == 1, "%d zones, avance %d", zones(), pluck_avance());
    const int images = attendre();
    VERIFIER(images >= 20 && images < 400, "%d images", images);
    VERIFIER(zones() == 4 && pareils(prise_cuite(), seule(ceux_du_son())), "pas la corde des réglages de départ (%d zones)", zones());
    uint32_t n;
    pluck_prise(&n);
    const long voulu = (long)(son_valeur(R_REC_END) - son_valeur(R_REC_START)) * (long)prise_freq() / 100;
    VERIFIER(labs((long)n - voulu) <= 2, "la prise qui frappe : %u trames pour %ld", (unsigned)n, voulu);

    banc_titre("pluck : la corde d'avant joue tant que la neuve n'est pas prête");
    const int16_t *avant = prise_cuite()->zones[1].ech;
    son_regler(R_PLUCK_DAMP, 80);
    banc_attendre(1);
    VERIFIER(pluck_avance() >= 0 && zones() == 4 && prise_cuite()->zones[1].ech == avant, "la neuve joue avant d'être prête");
    attendre();
    VERIFIER(zones() == 4 && prise_cuite()->zones[1].ech != avant && pareils(prise_cuite(), seule(ceux_du_son())), "DAMP 80 : pas la bonne corde");

    banc_titre("pluck : un réglage remis où il était n'attend pas");
    son_regler(R_PLUCK_DAMP, 35);
    VERIFIER(pluck_avance() < 0 && pareils(prise_cuite(), seule(ceux_du_son())), "la corde d'avant n'est pas restée");

    banc_titre("pluck : chaque réglage fait la sienne, et HIT à All est tout le coup");
    static const struct { int id, v; } R[] =
    {
        { R_PLUCK_HIT, 60 }, { R_PLUCK_HIT, 100 }, { R_PLUCK_DECAY, 30 }, { R_PLUCK_DECAY, 100 }, { R_PLUCK_PICK, 100 },
        { R_PLUCK_STIFF, 100 }, { R_PLUCK_BODY, 0 }, { R_PLUCK_BODY, 3 }, { R_REC_END, 30 }, { R_REC_START, 3 },
    };
    for (size_t i = 0; i < sizeof(R) / sizeof(R[0]); i++)
    {
        son_regler(R[i].id, R[i].v);
        attendre();
        VERIFIER(pareils(prise_cuite(), seule(ceux_du_son())), "%s à %d : pas la corde des réglages", REGLAGES[R[i].id].nom, R[i].v);
    }

    banc_titre("pluck : à l'envers, c'est la prise retournée qui frappe");
    commencer();
    son_regler(R_REC_REVERSE, 1);
    attendre();
    uint32_t nb;
    const int16_t *frappe = pluck_prise(&nb);
    uint32_t tout;
    const int16_t *gardee = prise_gardee(&tout);
    const uint32_t de = (uint32_t)son_valeur(R_REC_START) * prise_freq() / 100u;
    VERIFIER(frappe && frappe[0] == gardee[de + nb - 1] && frappe[nb / 2] == gardee[de + nb - 1 - nb / 2], "pas à l'envers");
    VERIFIER(pareils(prise_cuite(), seule(ceux_du_son())), "à l'envers : pas la corde");

    banc_titre("pluck : X tenu puis lâché, et l'historique, ne recuisent pas la corde");
    commencer();
    attendre();
    son_regler(R_PLUCK_DECAY, 40);
    attendre();
    banc_tenir(KEY_X, 3);
    banc_attendre(3);
    VERIFIER(pluck_avance() < 0 && zones() == 4, "relâché : avance %d, %d zones", pluck_avance(), zones());

    banc_titre("pluck : une prise neuve n'est pas jouée par l'ancienne corde");
    commencer();
    attendre();
    prendre(12);
    type_changer(TYPE_PLUCK);
    VERIFIER(pluck_avance() >= 0 && zones() == 1, "l'ancienne corde joue la prise neuve : %d zones", zones());
    attendre();
    VERIFIER(zones() == 4 && pareils(prise_cuite(), seule(ceux_du_son())), "pas la corde de la prise neuve");

    banc_titre("pluck : finir d'un trait, pour la carte");
    son_regler(R_PLUCK_DAMP, 5);
    VERIFIER(pluck_avance() >= 0, "rien à finir");
    pluck_finir();
    VERIFIER(pluck_avance() < 0 && pareils(prise_cuite(), seule(ceux_du_son())), "pas finie");

    banc_titre("pluck : enregistrer pendant que la corde se calcule écrit la neuve");
    char fichier[FICHIER_MAX];
    faux_carte_vider();
    carte_init();
    son_nommer("Corde");
    VERIFIER(carte_enregistrer(son(), fichier) && dans_le_fichier(prise_cuite()), "la corde finie, elle n'est pas dans le fichier");
    son_regler(R_PLUCK_DECAY, 20);
    VERIFIER(pluck_avance() >= 0 && dans_le_fichier(prise_cuite()), "la neuve joue déjà");
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistrée");
    VERIFIER(pluck_avance() < 0 && pareils(prise_cuite(), seule(ceux_du_son())), "la carte n'a pas fini la corde");
    VERIFIER(dans_le_fichier(prise_cuite()), "le fichier a la corde d'avant");
    // De même la page : « Saving… » dit le poids de ce qui part.
    son_regler(R_PLUCK_DECAY, 70);
    VERIFIER(banc_ouvrir("export_save") && clavier_ouvert(), "SAVE : %s", ui_essai_page());
    son_regler(R_PLUCK_DECAY, 30);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK);
    banc_attendre(3);
    banc_toucher(CIBLE_BOUTON, 0xF01);      // REPLACE
    banc_attendre(4);
    char poids[12];
    son_texte_poids(sample_octets(seule(ceux_du_son())), poids);
    VERIFIER(dans_le_fichier(prise_cuite()) && pareils(prise_cuite(), &SEULE.sample), "SAVE a écrit une autre corde");
    VERIFIER(atoi(ui_essai_lecture(1)) == atoi(poids), "SAVED dit %s K, la corde pèse %s", ui_essai_lecture(1), poids);

    banc_titre("pluck : la corde ne se confond pas avec la prise, et se rend quand le son n'en est plus une");
    labo_note_on(57, 100);
    banc_attendre(10);
    VERIFIER(labo_voix() && prise_tete() < 0, "la tête : %d dans la prise", prise_tete());
    labo_note_off(57);
    type_changer(TYPE_NOTE);
    banc_attendre(2);
    VERIFIER(pluck_octets() == 0, "%u octets gardés pour rien", (unsigned)pluck_octets());
}

static void essai_feed(void)
{
    banc_titre("pluck : avec FEED, HIT et DECAY n'ont plus d'objet");
    commencer();
    attendre();
    son_regler(R_PLUCK_FEED, 1);
    attendre();
    VERIFIER(zones() == 4 && prise_cuite()->zones[0].boucle && pareils(prise_cuite(), seule(ceux_du_son())), "pas la corde nourrie");
    VERIFIER(son_sans_objet(son(), R_PLUCK_DECAY), "DECAY a encore un objet");
    son_regler(R_PLUCK_HIT, 80);
    son_regler(R_PLUCK_DECAY, 10);
    VERIFIER(pluck_avance() < 0, "HIT ou DECAY ont recuit une corde nourrie");
}

static void essai_forte(void)
{
    banc_titre("pluck : sur une machine forte, d'un trait");
    banc_demarrer();
    labo_puissance(true);
    prendre(7);
    type_changer(TYPE_PLUCK);
    VERIFIER(pluck_avance() < 0 && zones() == 4 && pareils(prise_cuite(), seule(ceux_du_son())), "pas tout de suite : avance %d", pluck_avance());
    son_regler(R_PLUCK_DECAY, 100);
    VERIFIER(pluck_avance() < 0 && zones() == 4 && pareils(prise_cuite(), seule(ceux_du_son())), "DECAY 100 : pas tout de suite");
}

static void essai_rendu(void)
{
    banc_titre("pluck : un rendu en sample ne part pas sur la corde d'avant");
    commencer();
    attendre();
    son_regler(reglage_inter(2), 1);
    son_regler(R_PLUCK_DECAY, 20);
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    for (int i = 0; i < 20 && pluck_avance() >= 0; i++)
        rendu_avancer();
    VERIFIER(pluck_avance() < 0, "le rendu attend la cuisson");
    while (rendu()->etat == RENDU_EN_COURS)
        rendu_avancer();
}

// Des notes tenues pendant que la corde change : rien ne lit une place rendue (ASan).
static void essai_en_jouant(void)
{
    banc_titre("pluck : des notes tenues pendant que la corde change");
    commencer();
    static const int DECAY[] = { 90, 20, 100, 55, 100, 20, 70 };
    for (size_t i = 0; i < sizeof(DECAY) / sizeof(DECAY[0]); i++)
    {
        labo_note_on(40 + 6 * (int)i, 100);
        son_regler(R_PLUCK_DECAY, DECAY[i]);
        banc_attendre((int)i % 3 ? 2 : 200);
    }
    attendre();
    for (size_t i = 0; i < sizeof(DECAY) / sizeof(DECAY[0]); i++)
        labo_note_off(40 + 6 * (int)i);
    // Une autre source, un autre type : la corde s'en va.
    son_regler(R_TYPE, TYPE_NOTE);
    banc_attendre(10);
    pluck_liberer();
    banc_attendre(10);
    son_regler(R_TYPE, TYPE_PLUCK);
    attendre();
    VERIFIER(zones() == 4 && pareils(prise_cuite(), seule(ceux_du_son())), "au retour, pas la corde");
}

// ---------------------------------------------------------------------------
// DECAY s'entend

// Le niveau du La à 220 Hz dans ce qui sort, sur « nb » trames à partir de « de ».
static double niveau(const int16_t *x, uint32_t de, uint32_t nb)
{
    const double w = 2 * M_PI * 220.0 / 32728.5, k = 2 * cos(w);
    double a = 0, b = 0;
    for (uint32_t i = 0; i < nb; i++)
    {
        const double f = 0.5 - 0.5 * cos(2 * M_PI * (i + 0.5) / nb);
        const double y = f * ((double)x[2 * (de + i)] + x[2 * (de + i) + 1]) + k * a - b;
        b = a, a = y;
    }
    return sqrt(fmax(a * a + b * b - k * a * b, 0));
}

static double chute_db(int decay)
{
    commencer();
    son_regler(R_PLUCK_DECAY, decay);
    attendre();
    static int16_t sortie[2 * 32728];
    labo_silence();
    labo_note_on(PLUCK_NOTE, 100);
    labo_rendre(sortie, 32728);
    labo_note_off(PLUCK_NOTE);
    const uint32_t t1 = 32728 / 10, t2 = 32728 * 6 / 10, fen = 32728 / 10;
    return 20 * log10(niveau(sortie, t1, fen) / fmax(niveau(sortie, t2, fen), 1e-9));
}

static void essai_decay(void)
{
    banc_titre("pluck : DECAY change s'entend à la mesure");
    const int V[] = { 40, 60, 80 };
    double chutes[3];
    for (int i = 0; i < 3; i++)
    {
        chutes[i] = chute_db(V[i]);
        const double voulue = 60 * 0.5 / (corde_duree_ms(loi_pluck_ms(V[i]), PLUCK_NOTE) / 1000.0);
        VERIFIER(fabs(chutes[i] - voulue) <= 0.3 * voulue + 2, "DECAY %d : %.1f dB en une demi-seconde, %.1f attendus", V[i], chutes[i], voulue);
    }
    VERIFIER(chutes[0] > chutes[1] + 5 && chutes[1] > chutes[2] + 3, "DECAY ne s'entend pas : %.1f, %.1f, %.1f dB", chutes[0], chutes[1],
             chutes[2]);
}

int main(void)
{
    essai_cuisson();
    essai_feed();
    essai_forte();
    essai_rendu();
    essai_en_jouant();
    essai_decay();
    free(place_seule);
    return banc_bilan("pluck");
}
