// TakoTakt DS : essais des deux jeux de l'app iPhone, côté Lab.
//
// Compilé avec le Lab, dans sa bibliothèque (où tout est caché, sauf ceci) :
// ce que l'essai (deux_jeux.c) fait faire au Lab, dans le fil de sa console,
// par son modèle, comme le font ses pages (EXPORT › SAVE, Record) : un son
// chargé, réglé, nommé, rendu s'il le faut, et enregistré par
// carte_enregistrer.

#include <math.h>
#include <stdio.h>
#include <string.h>

#include "ds/carte.h"
#include "ds/coque.h"
#include "ds/micro.h"
#include "ds/plateforme.h"
#include "modele/cuire_kit.h"
#include "modele/cuire_pad.h"
#include "modele/importer.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

#include "../ios/TakoTaktDS/console.h"
#include "../ios/TakoTaktDS/liste.h"
#include "deux_jeux_lab.h"

typedef struct
{
    const char *usine, *nom;
    int valeur;
    lab_bilan_t bilan;
    bool vrai;
    uint32_t nombre;
} demande_t;

static void charger_usine(const char *nom)
{
    son_t s;
    int i = 0;
    while (i < NB_PREREGLAGES - 1 && strcmp(PREREGLAGES[i].nom, nom))
        i++;
    son_usine(&s, i);
    son_charger(&s, "essai");
}

static void dire(lab_bilan_t *b)
{
    snprintf(b->nom, sizeof(b->nom), "%s", son()->nom);
    b->sample = son_forme(son()) == FORME_SAMPLE;
}

static void enregistrer(lab_bilan_t *b)
{
    dire(b);
    type_finir();
    const sample_t *s = carte_sample(son());
    if (s)
    {
        b->zones = s->nb_zones;
        b->poids = carte_poids(son(), &b->nappe);
        b->cycles = s->cycle ? s->nb_cycles : 0;
    }
    switch (carte_ecriture(son()))
    {
        case ECRIRE_PATCH:
        case ECRIRE_PRISE: b->patch = son()->patch; break;
        case ECRIRE_SAMPLE: b->patch = *rendu_patch(); break;
        default: return;
    }
    char fichier[FICHIER_MAX];
    b->ok = carte_enregistrer(son(), fichier);
    snprintf(b->fichier, sizeof(b->fichier), "%s", fichier);
}

static void patch(void *p)
{
    demande_t *d = p;
    charger_usine(d->usine);
    son_regler(P_COUPURE, d->valeur);
    son_nommer(d->nom);
    enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_patch(const char *usine, const char *nom, int coupure)
{
    demande_t d = { .usine = usine, .nom = nom, .valeur = coupure };
    console_appeler(patch, &d);
    return d.bilan;
}

static void rendre(void *p)
{
    demande_t *d = p;
    charger_usine(d->usine);
    son_regler(R_SPACE_ON, 1);
    son_regler(R_STACK_ON, 1);
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    son_regler(R_EXPORT_ZONES, d->valeur - 1);     // le choix : une zone, deux, trois…
    son_nommer(d->nom);
    // Avant le rendu, rien ne s'écrit.
    char fichier[FICHIER_MAX];
    if (carte_ecriture(son()) != ECRIRE_A_RENDRE || carte_enregistrer(son(), fichier) || !rendu_commencer(son()))
        return;
    for (int i = 0; i < 6000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    if (rendu()->etat == RENDU_FINI)
        enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_rendu(const char *usine, const char *nom, int zones)
{
    demande_t d = { .usine = usine, .nom = nom, .valeur = zones };
    console_appeler(rendre, &d);
    return d.bilan;
}

// La prise : son tampon est à qui enregistre (la page Record a le sien).
static int16_t prise_pcm[4 * 2 * PRISE_FREQ];

static void micro_ouvrir_ici(void *p)
{
    demande_t *d = p;
    labo_muet(true);
    d->vrai = micro_ouvrir();
    if (!d->vrai)
        labo_muet(false);
}

bool lab_essai_micro_ouvrir(void)
{
    demande_t d = { 0 };
    console_appeler(micro_ouvrir_ici, &d);
    return d.vrai;
}

static void micro_prendre_ici(void *p)
{
    (void)p;
    micro_prendre(prise_pcm, 4 * prise_freq(), DEPART_TENU);
}

void lab_essai_micro_prendre(void)
{
    console_appeler(micro_prendre_ici, NULL);
}

static void micro_avancer_ici(void *p)
{
    demande_t *d = p;
    micro_avancer();
    const capture_t *c = micro_capture();
    d->nombre = c->etat == CAPTURE_PREND || c->etat == CAPTURE_FINIE ? c->nb : 0;
}

uint32_t lab_essai_micro_avancer(void)
{
    demande_t d = { 0 };
    console_appeler(micro_avancer_ici, &d);
    return d.nombre;
}

static void micro_garder_ici(void *p)
{
    demande_t *d = p;
    static prise_t prise;
    micro_arreter();
    uint32_t nb = micro_capture()->nb;
    micro_fermer();
    prise_traiter(&prise, prise_pcm, nb, DEPART_TENU);
    labo_muet(false);
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "%s", d->nom);
    if (prise.vide || !prise_garder(&prise, &s))
        return;
    son_charger(&s, "Take kept");
    enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_micro_garder(const char *nom)
{
    demande_t d = { .nom = nom };
    console_appeler(micro_garder_ici, &d);
    return d.bilan;
}

// Une note chantée, de « secondes », entre deux dixièmes de silence.
static bool chanter(prise_t *prise, double freq, double secondes)
{
    const double f = prise_freq();
    const uint32_t blanc = (uint32_t)(f / 10), nb = (uint32_t)(f * secondes) + 2 * blanc;
    if (nb > sizeof(prise_pcm) / sizeof(prise_pcm[0]))
        return false;
    for (uint32_t i = 0; i < nb; i++)
    {
        const double t = ((double)i - blanc) / f, x = 2 * M_PI * freq * t;
        double niveau = t < 0 || t > secondes ? 0 : fmin(1, fmin(t, secondes - t) / 0.01);
        prise_pcm[i] = (int16_t)(14000 * niveau * (sin(x) + 0.3 * sin(2 * x)) / 1.3);
    }
    prise_traiter(prise, prise_pcm, nb, DEPART_SON);
    return !prise->vide;
}

static prise_t chantee;

static bool chanter_un_son(const char *nom, double freq, double secondes)
{
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "%s", nom);
    if (!chanter(&chantee, freq, secondes) || !prise_garder(&chantee, &s))
        return false;
    son_charger(&s, "essai");
    return true;
}

static void nuage_ici(void *p)
{
    demande_t *d = p;
    if (!chanter_un_son(d->nom, 330, 2))
        return;
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    son_regler(R_CLOUD_SIZE, 64);
    son_regler(R_CLOUD_DENSITY, 110);
    son_regler(R_CLOUD_POSITION, 64);
    enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_nuage(const char *nom)
{
    demande_t d = { .nom = nom };
    console_appeler(nuage_ici, &d);
    return d.bilan;
}

double lab_essai_kit_freq(int k)
{
    return 300 * pow(1.5, k);
}

static void kit_ici(void *p)
{
    demande_t *d = p;
    if (!chanter_un_son(d->nom, lab_essai_kit_freq(0), 0.5))
        return;
    for (int k = 1; k < d->valeur; k++)
        if (!chanter(&chantee, lab_essai_kit_freq(k), 0.5) || prises_ajouter(&chantee) != PRISE_AJOUTEE)
            return;
    son_regler(R_TAKES_LAYOUT, TAKES_KIT);
    enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_kit(const char *nom, int nb)
{
    demande_t d = { .nom = nom, .valeur = nb };
    console_appeler(kit_ici, &d);
    return d.bilan;
}

// « nb » coups d'une demi-seconde, le coup k une note à lab_essai_kit_freq(k) qui
// s'éteint : une prise, telle que la grille la ferait garder en KIT ou en LOOP.
static void type_ici(void *p)
{
    demande_t *d = p;
    const int nb = d->valeur, type = (int)d->nombre;
    const uint32_t coup = prise_freq() / 2;
    if ((size_t)nb * coup > sizeof(prise_pcm) / sizeof(prise_pcm[0]))
        return;
    for (int k = 0; k < nb; k++)
        for (uint32_t i = 0; i < coup; i++)
        {
            const double t = (double)i / prise_freq();
            prise_pcm[(uint32_t)k * coup + i] = (int16_t)(15000 * fmin(1, t / 0.001) * exp(-t / 0.15) * sin(2 * M_PI * lab_essai_kit_freq(k) * t));
        }
    const prise_t prise = { .pcm = prise_pcm, .nb = (uint32_t)nb * coup, .fin = (uint32_t)nb * coup, .note = PRISE_SANS_NOTE };
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "%s", d->nom);
    if (!prise_garder(&prise, &s))
        return;
    son_ecrire(&s, R_TYPE, type);
    son_charger(&s, "essai");
    if (type == TYPE_KIT)
    {
        // Le deuxième coup une octave plus haut : son accord part avec le fichier.
        son_regler(R_KIT_HIT, 1);
        son_regler(R_KIT_TUNE, 12);
        d->bilan.touche = kit_note(0);
    }
    else
    {
        son_regler(R_LOOP_BARS, 0);
        son_regler(R_LOOP_TEMPO, 1200);       // quatre coups, un par temps
        son_regler(R_LOOP_CUTS, 0);
        d->bilan.touche = prise_tranche_note(0);
    }
    enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_type(const char *nom, bool boucle, int nb)
{
    demande_t d = { .nom = nom, .valeur = nb, .nombre = boucle ? TYPE_LOOP : TYPE_KIT };
    console_appeler(type_ici, &d);
    return d.bilan;
}

static void matiere_ici(void *p)
{
    demande_t *d = p;
    if (d->valeur == LAB_CORDE)
    {
        // Un coup sec : du bruit qui s'éteint en quelques millisecondes.
        const uint32_t nb = prise_freq() / 2;
        uint32_t graine = 7;
        for (uint32_t i = 0; i < nb; i++)
        {
            graine = graine * 1664525u + 1013904223u;
            prise_pcm[i] = (int16_t)((double)(int16_t)(graine >> 16) * 0.8 * exp(-(double)i / (0.004 * prise_freq())));
        }
        const prise_t prise = { .pcm = prise_pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
        son_t s;
        son_init(&s);
        snprintf(s.nom, NOM_MAX, "%s", d->nom);
        if (!prise_garder(&prise, &s))
            return;
        son_charger(&s, "essai");
    }
    else if (!chanter_un_son(d->nom, 329.63, 1))
        return;
    static const int TYPES[] = { [LAB_VAGUE] = TYPE_WAVE, [LAB_CORDE] = TYPE_PLUCK, [LAB_BANDE] = TYPE_TAPE,
                                 [LAB_AIR] = TYPE_NOTE, [LAB_MOTS] = TYPE_TALK, [LAB_NUAGE] = TYPE_CLOUD, [LAB_NAPPE] = TYPE_PAD };
    type_changer(TYPES[d->valeur]);
    if (d->valeur == LAB_BANDE)
        son_regler(R_TAPE_SPEED, 50);
    if (d->valeur == LAB_NUAGE)
        son_regler(R_EXPORT_LOOP, 1);
    if (d->valeur == LAB_NAPPE)
    {
        son_regler(R_PAD_LENGTH, 0);
        if (!pad_commencer())
            return;
    }
    d->bilan.touche = son_valeur(R_REC_ROOT);
    enregistrer(&d->bilan);
}

lab_bilan_t lab_essai_matiere(const char *nom, int quoi)
{
    demande_t d = { .nom = nom, .valeur = quoi };
    console_appeler(matiere_ici, &d);
    return d.bilan;
}

typedef struct
{
    const char *fichier;
    lab_import_t bilan;
} importer_t;

static void importer_ici(void *p)
{
    importer_t *d = p;
    static import_fichier_t liste[IMPORT_MAX];
    const int n = import_lister(liste, IMPORT_MAX);
    for (int i = 0; i < n; i++)
        d->bilan.liste |= !strcmp(liste[i].nom, d->fichier);
    const import_info_t info = import_regarder(d->fichier);
    d->bilan.refus = info.refus;
    d->bilan.canaux = info.canaux;
    d->bilan.frequence = info.frequence;
    d->bilan.trames = info.trames;
    if (!import_commencer(d->fichier))
        return;
    while (import_avancer())
        ;
    son_t s;
    son_init(&s);
    import_nom_du_son(d->fichier, s.nom);
    if (import_prise() && prise_garder(import_prise(), &s))
    {
        son_charger(&s, "essai");
        d->bilan.ok = prise_gardee(&d->bilan.prise) != NULL;
    }
    import_oublier();
}

lab_import_t lab_essai_importer(const char *fichier)
{
    importer_t d = { .fichier = fichier };
    console_appeler(importer_ici, &d);
    return d.bilan;
}

static void son_ici(void *p)
{
    demande_t *d = p;
    dire(&d->bilan);
    d->bilan.patch = son()->patch;
}

lab_bilan_t lab_essai_son(void)
{
    demande_t d = { 0 };
    console_appeler(son_ici, &d);
    return d.bilan;
}

static void voix_ici(void *p)
{
    ((demande_t *)p)->valeur = synthe_voix_actives();
}

int lab_essai_voix(void)
{
    demande_t d = { 0 };
    console_appeler(voix_ici, &d);
    return d.valeur;
}

typedef struct
{
    int passees, quoi;
    const char *rate, *fichier;
    bool vrai;
} coque_t;

static void pince_ici(void *p)
{
    coque_t *c = p;
    int x = -1, y = -1, e = -1;
#define ATTENDRE(cond)                              \
    do {                                            \
        if (cond)                                   \
            c->passees++;                           \
        else if (!c->rate)                          \
            c->rate = #cond;                        \
    } while (0)
#define VU(vx, vy, ve) (pince_lire(&x, &y, &e) && x == (vx) && y == (vy) && e == (ve))
    ATTENDRE(!pince_lire(&x, &y, &e) && x == -1 && y == -1 && e == -1);
    lab_pince(true, 120, 80, 256);
    ATTENDRE(VU(120, 80, 256));
    lab_pince(true, 130, 90, 512);
    ATTENDRE(VU(130, 90, 512));
    ATTENDRE(VU(130, 90, 512));
    // Levés puis reposés entre deux images : une image sans rien, puis la pose.
    lab_pince(false, 0, 0, 256);
    lab_pince(true, 60, 50, 256);
    ATTENDRE(!pince_lire(&x, &y, &e));
    ATTENDRE(VU(60, 50, 256));
    // Hors de l'écran, trop écartés : ramenés dans les bornes.
    lab_pince(true, -5, 400, 1000000);
    ATTENDRE(VU(0, 191, 32767));
    lab_pince(true, 400, -5, -3);
    ATTENDRE(VU(255, 0, 1));
    lab_pince(false, 0, 0, 256);
    ATTENDRE(!pince_lire(&x, &y, &e));
#undef VU
#undef ATTENDRE
}

int lab_essai_pince(const char **rate)
{
    coque_t c = { 0 };
    console_appeler(pince_ici, &c);
    *rate = c.rate;
    return c.passees;
}

static void casque_ici(void *p)
{
    ((coque_t *)p)->vrai = casque_lire();
}

bool lab_essai_casque(void)
{
    coque_t c = { 0 };
    console_appeler(casque_ici, &c);
    return c.vrai;
}

static void coque_ici(void *p)
{
    coque_t *c = p;
    c->vrai = coque_demander(c->quoi, c->fichier);
}

bool lab_essai_coque(int quoi, const char *fichier)
{
    coque_t c = { .quoi = quoi, .fichier = fichier };
    console_appeler(coque_ici, &c);
    return c.vrai;
}

int lab_essai_listes(int *ecarts)
{
    *ecarts = liste_essai_ecarts();
    return liste_essai_rejouees();
}
