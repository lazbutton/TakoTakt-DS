// TakoTakt Lab, essais : le rendu en sample (source/moteur/rendu_sample.c).
//
//   make -C labo/essais rendu && (cd labo/essais && ./rendu)
//   ./rendu voir      en plus, les chiffres de chaque zone, et plus de sons au hasard
//   ./rendu nuage     les nuages seuls (la prise lue par grains), avec leurs chiffres
//   ./rendu ecouter   rien de tout cela : dans captures/, pour l'oreille, la même
//                     note tenue par le Lab (-lab.wav) et par le sample qu'il en
//                     rend (-sample.wav), la tête puis trois tours de boucle
//
// Ce que calcule le Lab pour chaque zone est gardé au passage (rendu_espion) ;
// le sample fini est relu par le synthé de TakoTakt DS, à sa racine, avec le
// patch qui l'accompagne. Les mesures se refont ici, en flottants, sans rien
// prendre au rendu.

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "faux_ds.h"
#include "coeur/grain.h"
#include "modele/prise_cuite.h"
#include "moteur/effets.h"
#include "moteur/rendu_sample.h"

#define FREQ_SORTIE 32728.5
static bool voir;
static bool forte;      // rendre() sur une machine forte

static double db(double x)
{
    return 20 * log10(x > 1e-9 ? x : 1e-9);
}

// Ce qui sort du Lab pendant un rendu, zone par zone.
#define BLOCS_MAX 40000
static int16_t *capture[SAMPLE_ZONES_MAX];
static uint32_t captures[SAMPLE_ZONES_MAX];

static void garder(int zone, uint32_t bloc, const int16_t *son)
{
    if (!capture[zone])
        capture[zone] = malloc(BLOCS_MAX * 2 * BLOC * sizeof(int16_t));
    if (bloc < BLOCS_MAX)
    {
        memcpy(capture[zone] + bloc * 2 * BLOC, son, 2 * BLOC * sizeof(int16_t));
        captures[zone] = bloc + 1;
    }
}

static son_t usine(const char *nom)
{
    son_t s;
    son_usine(&s, prereglage_nomme(nom));
    snprintf(banc_contexte, sizeof(banc_contexte), "%s", nom);
    return s;
}

// Le Lab comme au démarrage, ce son en cours, rendu d'un trait ; rend les images.
static int rendre(const son_t *s)
{
    labo_init();
    labo_puissance(forte);
    labo_muet(false);
    rendu_oublier();
    son_charger(s, "essai");
    memset(captures, 0, sizeof(captures));
    rendu_espion = garder;
    if (!rendu_commencer(s))
    {
        VERIFIER(false, "refusé");
        return 0;
    }
    int images = 0;
    while (rendu()->etat == RENDU_EN_COURS && images < 5000)
    {
        rendu_avancer();
        faux_temps(16715);
        images++;
    }
    VERIFIER(rendu()->etat == RENDU_FINI, "pas fini en %d images", images);
    return images;
}

// Le sample joué par TakoTakt DS : un synthé tout neuf, le patch, la note.
static void jouer_sample(const sample_t *a, const patch_t *p, int note, int velocite, int16_t *sortie, int blocs)
{
    synthe_init();
    synthe_solo(true);
    synthe_patch(0, p);
    synthe_sample(0, a);
    synthe_note_on(0, note, velocite);
    for (int b = 0; b < blocs; b++)
        synthe_bloc(sortie + b * 2 * BLOC);
}

// ---------------------------------------------------------------------------
// Le poids, la forme, la boucle qui se referme, le relu contre le Lab

static uint64_t empreinte(const sample_t *a)
{
    uint64_t h = 14695981039346656037ull;
    for (int z = 0; z < a->nb_zones; z++)
    {
        const uint8_t *o = (const uint8_t *)a->zones[z].ech;
        uint32_t n = (a->zones[z].tete + a->zones[z].boucle) * a->canaux * 2u;
        for (uint32_t i = 0; i < n; i++)
            h = (h ^ o[i]) * 1099511628211ull;
        h = (h ^ a->zones[z].tete) * 1099511628211ull;
    }
    return h;
}

// Le plus grand saut d'une trame à la suivante, et la plus grande cassure (le
// saut du saut), dans une zone et à sa couture.
static void couture(const sample_t *a, int zone)
{
    const sample_zone_t *z = &a->zones[zone];
    const int v = a->canaux;
    const int16_t *b = z->ech + z->tete * (uint32_t)v;
    const long n = z->boucle;
    for (int c = 0; c < v; c++)
    {
        #define X(i) ((int)b[(((i) % n + n) % n) * v + c])
        int saut = 0, cassure = 0;
        for (long i = 1; i < n - 1; i++)
        {
            int s = abs(X(i) - X(i - 1)), k = abs(X(i + 1) - 2 * X(i) + X(i - 1));
            saut = s > saut ? s : saut;
            cassure = k > cassure ? k : cassure;
        }
        int ici = abs(X(0) - X(-1)), ici2 = abs(X(1) - 2 * X(0) + X(-1)), avant2 = abs(X(0) - 2 * X(-1) + X(-2));
        // Un front du son peut tomber là, plus haut que tous les autres (celui du sub et celui
        // de son oscillateur, qui ne se retrouvent qu'au début du tour) : la boucle est juste
        // si elle finit là d'où la tête y entre, au même saut.
        const int ferme = abs(X(-1) - b[c - v]);
        const bool front = ici > saut && ferme * 200 <= saut;
        VERIFIER(ici <= saut || front, "zone %d, voie %d : un saut de %d à la couture, %d au plus ailleurs", zone, c, ici, saut);
        VERIFIER(front || (ici2 <= cassure && avant2 <= cassure), "zone %d, voie %d : une cassure de %d et %d à la couture, %d ailleurs",
                 zone, c, avant2, ici2, cassure);
        // De la tête à la boucle : pareil.
        int joint = abs(b[c] - b[c - v]);
        VERIFIER(joint <= saut || front, "zone %d, voie %d : un saut de %d de la tête à la boucle, %d ailleurs", zone, c, joint, saut);
        #undef X
    }
}

// Le relu contre ce que le Lab a calculé, sur le tour gardé : la corrélation à
// son meilleur (à une trame près, le filtre du patch retarde), et le niveau. Ce
// que TakoTakt DS joue passe par le passe-haut de sa sortie (5 Hz), que le Lab a
// déjà passé une fois : le Lab le passe ici une seconde fois.
static void relire(const son_t *s, const sample_t *a, int zone, double corr_min, double *niveau)
{
    const sample_zone_t *z = &a->zones[zone];
    const int dec = a->frequence == SAMPLE_FREQ_DEMI ? 2 : 1;
    const long tete = (long)z->tete * dec, tour = (long)z->boucle * dec;
    const int blocs = (int)((tete + 2 * tour) / BLOC) + 1;
    int16_t *lu = malloc((size_t)blocs * 2 * BLOC * sizeof(int16_t));
    jouer_sample(a, rendu_patch(), z->racine, son_lire(s, R_PLAY_VELOCITY), lu, blocs);
    // Le tour gardé : le dernier qui tient entier dans ce qui a été calculé.
    long garde = tete + ((long)captures[zone] * BLOC - tete) / tour * tour - tour;
    const int16_t *lab = capture[zone] + garde * 2;
    double *ref = malloc((size_t)tour * 2 * sizeof(double)), y[2] = { 0, 0 }, x1[2] = { 0, 0 };
    for (long i = -tour; i < tour; i++)     // deux tours : le premier l'installe
        for (int c = 0; c < 2; c++)
        {
            const int16_t *t = lab + 2 * i;
            double x = a->canaux == 2 ? t[c] : (t[0] + t[1]) / 2.0;
            y[c] += x - x1[c] - y[c] / 1024;
            x1[c] = x;
            if (i >= 0)
                ref[2 * i + c] = y[c];
        }
    double mieux = -1, rapport = 0;
    for (int d = -2; d <= 2; d++)
    {
        double xy = 0, xx = 0, yy = 0;
        for (long i = 8; i < tour - 8; i++)
        {
            for (int c = 0; c < 2; c++)
            {
                double x = ref[2 * i + c];
                double y = lu[(tete + tour + i + d) * 2 + c];
                xy += x * y;
                xx += x * x;
                yy += y * y;
            }
        }
        double r = xy / sqrt(xx * yy + 1e-9);
        if (r > mieux)
        {
            mieux = r;
            rapport = db(sqrt(yy / (xx + 1e-9)));
        }
    }
    VERIFIER(mieux > corr_min, "zone %d : corrélation %.5f avec le Lab", zone, mieux);
    if (voir)
        printf("    zone %d, note %d : tête %u, boucle %u, tours calculés %ld, corrélation %.5f, niveau %+.2f dB\n", zone,
               z->racine, (unsigned)z->tete, (unsigned)z->boucle, ((long)captures[zone] * BLOC - tete) / tour, mieux, rapport);
    *niveau = rapport;
    free(ref);
    free(lu);
}

static void verifier_forme(const son_t *s)
{
    const sample_t *a = rendu_sample();
    VERIFIER(a && sample_valide(a), "le sample n'est pas lisible");
    if (!a)
        return;
    VERIFIER(sample_octets(a) == son_poids(s) && rendu()->octets == son_poids(s), "%u octets écrits, %u dits, %u annoncés",
             (unsigned)sample_octets(a), (unsigned)rendu()->octets, (unsigned)son_poids(s));
    VERIFIER(a->canaux == (son_lire(s, R_EXPORT_STEREO) ? 2 : 1)
             && a->frequence == (son_lire(s, R_EXPORT_RATE) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI)
             && a->nb_zones == loi_zones(son_lire(s, R_EXPORT_ZONES)), "les voies, la fréquence ou les zones");
    const double freq = a->frequence;
    for (int z = 0; z < a->nb_zones; z++)
    {
        const sample_zone_t *q = &a->zones[z];
        VERIFIER(q->racine == rendu_note_zone(s, z) && q->derniere == rendu_derniere_zone(s, z), "zone %d : sa note", z);
        if (!q->boucle)
            continue;
        // La boucle s'écarte peu de LOOP ; la tête prend le reste.
        double loop = q->boucle / freq, voulu = loi_boucle_ms(son_lire(s, R_EXPORT_LOOP)) / 1000.0;
        VERIFIER(s->source != SOURCE_OSC || (loop <= voulu && loop > voulu * 0.96), "zone %d : une boucle de %.3f s pour %.3f",
                 z, loop, voulu);
    }
    // Le patch : neutre, sauf ce que le sample n'a pas.
    const patch_t *p = rendu_patch();
    static const struct { uint8_t id, v; } NEUTRE[] =
    {
        { P_FILTRE, 0 }, { P_COUPURE, 127 }, { P_RESO, 0 }, { P_ENV_FILTRE, 64 }, { P_SUIVI, 0 }, { P_SATURATION, 0 }, { P_BRUIT, 0 },
        { P_AA, 0 }, { P_AS, 127 }, { P_LFO_HAUTEUR, 0 }, { P_LFO_FILTRE, 0 }, { P_LFO_LARGEUR, 0 }, { P_TREMOLO, 0 },
        { P_ENV_MOD, 64 }, { P_SUB, 0 }, { P_UNISSON, 0 }, { P_MODE, MODE_MIX },
    };
    static const uint8_t GARDES[] = { P_PAN, P_ECHO, P_GLISSE, P_JEU, P_AR, P_VELOCITE };
    for (size_t i = 0; i < sizeof(NEUTRE) / sizeof(NEUTRE[0]); i++)
        VERIFIER(p->p[NEUTRE[i].id] == NEUTRE[i].v, "le patch : %s à %d", PARAMS[NEUTRE[i].id].nom, p->p[NEUTRE[i].id]);
    for (size_t i = 0; i < sizeof(GARDES); i++)
        VERIFIER(p->p[GARDES[i]] == s->patch.p[GARDES[i]], "le patch : %s n'est pas gardé", PARAMS[GARDES[i]].nom);
    VERIFIER(p->p[P_VOLUME] >= s->patch.p[P_VOLUME], "le volume a baissé : %d", p->p[P_VOLUME]);
}

typedef struct
{
    const char *nom;            // le son d'usine de départ
    int16_t regle[12][2];       // ce qu'on y change
    double corr;                // la corrélation attendue
    int couture;
} cas_t;

static son_t son_du_cas(const cas_t *c)
{
    son_t s = usine(c->nom);
    for (int i = 0; i < 12 && c->regle[i][0]; i++)
        son_ecrire(&s, c->regle[i][0], c->regle[i][1]);
    return s;
}

static void essai_boucles(void)
{
    banc_titre("chaque zone : le poids, la boucle refermée, le relu contre le Lab");
    static const cas_t CAS[] =
    {
        { "Pad chaud", { { R_STACK_ON, 1 } }, 0.99, COUTURE_FERMEE },
        { "Pad chaud", { { R_STACK_ON, 1 }, { R_SPACE_ON, 1 } }, 0.99, COUTURE_FERMEE },
        { "Pad chaud", { { R_STACK_ON, 1 }, { R_STACK_VOICES, 7 }, { R_STACK_LOW_OCT, 60 }, { R_MOTION_ON, 1 }, { R_CHORUS_ON, 1 },
                         { R_SPACE_ON, 1 }, { R_TONE_ON, 1 }, { R_TONE_DRIVE, 40 }, { R_TONE_LEVEL, 1 }, { R_EXPORT_STEREO, 1 },
                         { R_EXPORT_LOOP, 0 } }, 0.99, COUTURE_FERMEE },
        { "Cordes", { { R_SPACE_ON, 1 }, { R_SPACE_DECAY, 100 }, { R_EXPORT_LOOP, 0 }, { R_EXPORT_ZONES, 1 } }, 0.99,
          COUTURE_FERMEE },
        { "Reese", { { R_CHORUS_ON, 1 }, { R_EXPORT_RATE, 1 }, { R_EXPORT_LOOP, 1 } }, 0.99, COUTURE_FERMEE },
        { "Pad FM", { { R_MOTION_ON, 1 }, { R_EXPORT_RATE, 1 }, { R_EXPORT_LOOP, 0 } }, 0.99, COUTURE_FERMEE },
        { "Basse sync", { { R_TONE_ON, 1 }, { R_TONE_LEVEL, 1 }, { R_EXPORT_LOW, 24 }, { R_EXPORT_HIGH, 47 }, { R_EXPORT_LOOP, 0 },
                          { P_AS, 80 } }, 0.99, COUTURE_FERMEE },
        { "Pad PWM", { { R_CHORUS_ON, 1 }, { R_CHORUS_MIX, 100 }, { R_EXPORT_STEREO, 1 }, { R_EXPORT_RATE, 1 },
                       { R_EXPORT_ZONES, 0 } }, 0.99, COUTURE_FERMEE },
        { "Aube", { { R_SPACE_ON, 1 }, { R_EXPORT_HEAD, 0 }, { R_EXPORT_LOOP, 1 } }, 0.99, COUTURE_FERMEE },
        { "Violon", { { R_STACK_ON, 1 }, { R_STACK_DRIFT, 100 }, { R_EXPORT_LOOP, 1 } }, 0.99, COUTURE_FERMEE },
        { "Océan", { { R_SPACE_ON, 1 }, { R_EXPORT_RATE, 1 }, { R_EXPORT_ZONES, 1 }, { P_AA, 60 } }, 0.99, COUTURE_FERMEE },
        // Un LFO qui tire au sort : le seul qui ne se referme pas tout seul.
        { "Essaim", { { R_SPACE_ON, 1 }, { P_VOLUME, 80 } }, 0.98, -1 },
        { "Orgue", { { R_CHORUS_ON, 1 }, { P_LFO_HAUTEUR, 60 }, { R_EXPORT_LOOP, 0 } }, 0.99, COUTURE_FERMEE },
        { "Chœur", { { R_STACK_ON, 1 }, { R_STACK_PHASE, 1 }, { R_EXPORT_HEAD, 3 }, { R_EXPORT_ZONES, 1 } }, 0.99,
          COUTURE_FERMEE },
    };
    for (size_t i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        son_t s = son_du_cas(&CAS[i]);
        int estime = rendu_duree_s(&s), images = rendre(&s);
        const sample_t *a = rendu_sample();
        if (voir)
            printf("  %s : %d images, %d s sur la DS (estimé), %u octets, couture %d, gain %d, volume %d\n", CAS[i].nom, images,
                   estime, (unsigned)rendu()->octets, rendu_couture(), rendu_gain(), rendu_patch()->p[P_VOLUME]);
        VERIFIER(estime > 0 && estime < 200, "une estimation de %d s", estime);
        verifier_forme(&s);
        VERIFIER(CAS[i].couture < 0 || rendu_couture() == CAS[i].couture, "la couture : %d", rendu_couture());
        // La copie d'avant de relire : le synthé de l'essai est celui du Lab.
        for (int z = 0; a && z < a->nb_zones; z++)
        {
            double niveau;
            couture(a, z);
            relire(&s, a, z, CAS[i].corr, &niveau);
            // Sans Auto, le sample sort au niveau du Lab. (Un son plus bas que le
            // volume 80 s'y rend quand même, TONE éteint : pour ses bits.)
            int v = son_lire(&s, P_VOLUME);
            niveau += v < 80 && !son_lire(&s, R_TONE_ON) ? db(80.0 * 80 / (v * v)) : 0;
            VERIFIER(fabs(niveau) < 0.3, "zone %d : %.2f dB de plus que le Lab", z, niveau);
        }
        VERIFIER(rendu_gain() == 4096, "un gain de %d sans Auto", rendu_gain());
    }
}

static void essai_poids(void)
{
    banc_titre("le poids annoncé est le poids écrit, quelles que soient la tête, la boucle, les voies, la fréquence");
    int fois = 0;
    for (int tete = 0; tete < 4; tete++)
        for (int boucle = 0; boucle < 4; boucle++)
            for (int k = 0; k < 4; k++)
            {
                son_t s = usine("Orgue");
                son_ecrire(&s, R_STACK_ON, 1);
                son_ecrire(&s, R_STACK_VOICES, 1);
                son_ecrire(&s, R_EXPORT_ZONES, (tete + boucle + k) % 3 == 2 ? 2 : 0);
                son_ecrire(&s, R_EXPORT_HEAD, tete);
                son_ecrire(&s, R_EXPORT_LOOP, boucle);
                son_ecrire(&s, R_EXPORT_STEREO, k & 1);
                son_ecrire(&s, R_EXPORT_RATE, k >> 1);
                if (son_poids(&s) > SAMPLES_MAX)
                {
                    labo_init();
                    VERIFIER(!rendu_commencer(&s) && !labo_est_muet(), "trop lourd, mais accepté");
                    continue;
                }
                rendre(&s);
                verifier_forme(&s);
                for (int z = 0; rendu_sample() && z < rendu_sample()->nb_zones; z++)
                    couture(rendu_sample(), z);
                fois++;
            }
    VERIFIER(fois > 40, "%d formes essayées", fois);
}

// N'importe quels réglages : rien ne déborde (AddressSanitizer, UBSan), le
// poids est juste, la boucle se referme, le niveau est celui du Lab.
static void essai_hasard(int sons)
{
    banc_titre("des sons tirés au hasard : le poids, la boucle, les bornes");
    uint32_t graine = 20261225;
    int boucles = 0, fondues = 0;
    for (int k = 0; k < sons; k++)
    {
        son_t s;
        son_init(&s);
        snprintf(banc_contexte, sizeof(banc_contexte), "son %d au hasard", k);
        for (int id = 0; id < R_EXPORT_LOW; id++)
            if (hasard_suivant(&graine) % 3)
                son_ecrire(&s, id, son_min(&s, id) + (int)(hasard_suivant(&graine) % (uint32_t)(son_max(&s, id) - son_min(&s, id) + 1)));
        son_ecrire(&s, R_EXPORT_HIGH, 24 + (int)(hasard_suivant(&graine) % 61));
        son_ecrire(&s, R_EXPORT_LOW, 24 + (int)(hasard_suivant(&graine) % 61));
        son_ecrire(&s, R_EXPORT_ZONES, (int)(hasard_suivant(&graine) % 2));
        son_ecrire(&s, R_EXPORT_HEAD, (int)(hasard_suivant(&graine) % 2));
        son_ecrire(&s, R_EXPORT_LOOP, (int)(hasard_suivant(&graine) % 2));
        son_ecrire(&s, R_EXPORT_STEREO, (int)(hasard_suivant(&graine) % 2));
        son_ecrire(&s, R_EXPORT_RATE, (int)(hasard_suivant(&graine) % 2));
        if (son_forme(&s) != FORME_SAMPLE)
            continue;
        rendre(&s);
        verifier_forme(&s);
        const sample_t *a = rendu_sample();
        for (int z = 0; a && z < a->nb_zones; z++)
        {
            boucles += a->zones[z].boucle > 0;
            if (a->zones[z].boucle)
                couture(a, z);
        }
        fondues += rendu_couture() == COUTURE_FONDUE;
    }
    printf("  %d sons, %d boucles, %d sons avec un fondu\n", sons, boucles, fondues);
}

// ---------------------------------------------------------------------------
// La tête est le son du direct

static void essai_tete(void)
{
    banc_titre("la tête : ce que joue le direct, à l'octet");
    son_t s = usine("Pad chaud");
    son_ecrire(&s, R_STACK_ON, 1);
    son_ecrire(&s, R_STACK_VOICES, 7);
    son_ecrire(&s, P_ECHO, 0);
    son_ecrire(&s, P_LFO_HAUTEUR, 0);
    son_ecrire(&s, P_LFO_FILTRE, 0);
    rendre(&s);
    labo_init();
    labo_son(&s);
    labo_note_on(rendu_note_zone(&s, 0), son_lire(&s, R_PLAY_VELOCITY));
    int pareils = 0, n = 0;
    // Le direct part de 14 voix : sept par note y tiennent.
    for (; n < 1000; n++)
    {
        int16_t b[2 * BLOC];
        labo_bloc(b);
        if (memcmp(b, capture[0] + n * 2 * BLOC, sizeof(b)))
            break;
        pareils++;
    }
    VERIFIER(pareils == n && n == 1000, "%d blocs pareils sur 1000", pareils);
}

// ---------------------------------------------------------------------------
// Une prise poussée

// Une prise fabriquée : une note de tant de trames par période, riche, dont la
// boucle fait tant de périodes ; un peu de souffle dans la boucle s'il en faut.
static int16_t prise_ech[2 * SAMPLE_FREQ_DEMI];
static sample_t fabriquer_prise(double periode, uint32_t tete, uint32_t boucle, int racine)
{
    sample_t a = { .frequence = SAMPLE_FREQ_DEMI, .canaux = 1, .nb_zones = 1 };
    for (uint32_t i = 0; i < tete + boucle; i++)
    {
        double x = 0, t = i / periode;
        for (int h = 1; h <= 8; h++)
            x += sin(2 * M_PI * h * t + h * h) / h;
        double monte = i < 400 ? i / 400.0 : 1;
        prise_ech[i] = (int16_t)(9000 * monte * x);
    }
    a.zones[0] = (sample_zone_t){ prise_ech, tete, boucle, (uint8_t)racine, 0, 127 };
    return a;
}

static const sample_t *prise_a_cuire;
static void cuire_essai(const son_t *s, int id)
{
    (void)s;
    (void)id;
    labo_sample(prise_a_cuire);
}

static son_t son_a_prise(int push)
{
    son_t s;
    son_init(&s);
    s.source = SOURCE_PRISE;
    s.prise_trames = 2 * FREQ_16K;
    son_borner(&s);
    son_ecrire(&s, push, 1);
    return s;
}

// L'avance du lecteur dans une prise à cette note, sur 65 536 par trame du son.
static double pas_lu(const sample_t *a, int note)
{
    son_t s;
    int16_t b[2 * BLOC];
    son_init(&s);
    jouer_sample(a, &s.patch, note, 100, b, 1);
    double pas = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        pas = S.voix[i].etat != VOIX_LIBRE ? S.voix[i].pas : pas;
    return pas;
}

static void essai_prise(void)
{
    banc_titre("une prise poussée : sa boucle tient un nombre entier de fois dans celle du rendu");
    void (*avant)(const son_t *, int) = labo_cuire;
    labo_cuire = cuire_essai;
    // Une période de La (69) à 16 364 Hz, à la justesse du synthé : 37,24
    // trames. Une boucle d'une période (à 37 trames : un peu haute), une de
    // onze, puis deux d'une demi-seconde et plus ; jouées plus haut et plus bas
    // (quatre zones).
    static const struct { uint32_t tete, boucle; double periode; } P[] =
    {
        { 740, 37, 37 }, { 3000, 410, 410 / 11.0 }, { 4000, 7635, 7635 / 205.0 }, { 9000, 12402, 12402 / 333.0 },
    };
    for (int i = 0; i < 4; i++)
    {
        snprintf(banc_contexte, sizeof(banc_contexte), "prise %d", i);
        sample_t a = fabriquer_prise(P[i].periode, P[i].tete, P[i].boucle, 69);
        prise_a_cuire = &a;
        for (int push = 0; push < 2; push++)
        {
            son_t s = son_a_prise(push ? R_SPACE_ON : R_TONE_ON);
            son_ecrire(&s, R_TONE_LEVEL, 1);
            rendre(&s);
            verifier_forme(&s);
            const sample_t *r = rendu_sample();
            for (int z = 0; r && z < r->nb_zones; z++)
            {
                double niveau, pas = pas_lu(&a, r->zones[z].racine) * 2 / 65536.0;
                double tours = r->zones[z].boucle * pas / P[i].boucle, reste = fabs(tours - floor(tours + 0.5));
                if (voir)
                    printf("  prise %d, zone %d : %.4f tours, couture %d\n", i, z, tours, rendu_couture());
                VERIFIER(reste * P[i].boucle < 0.51 * pas, "zone %d : %.4f tours de la prise", z, tours);
                couture(r, z);
                relire(&s, r, z, 0.99, &niveau);
            }
        }
    }
    snprintf(banc_contexte, sizeof(banc_contexte), "prise en pile");
    // STACK : chaque voix lit à sa vitesse, rien ne se referme : le fondu.
    sample_t a = fabriquer_prise(12402 / 333.0, 9000, 12402, 69);
    prise_a_cuire = &a;
    son_t s = son_a_prise(R_STACK_ON);
    rendre(&s);
    verifier_forme(&s);
    VERIFIER(rendu_couture() == COUTURE_FONDUE, "la couture : %d", rendu_couture());
    for (int z = 0; rendu_sample() && z < 4; z++)
        couture(rendu_sample(), z);

    // Une boucle trop longue pour celle du rendu : le fondu, encore.
    snprintf(banc_contexte, sizeof(banc_contexte), "boucle trop longue");
    a = fabriquer_prise(28001 / 700.3, 4000, 28001, 69);
    s = son_a_prise(R_TONE_ON);
    son_ecrire(&s, R_TONE_LEVEL, 1);
    son_ecrire(&s, R_EXPORT_LOOP, 0);
    son_ecrire(&s, R_EXPORT_HEAD, 0);
    rendre(&s);
    verifier_forme(&s);
    for (int z = 0; rendu_sample() && z < 4; z++)
        couture(rendu_sample(), z);

    // Sans boucle : le sample finit, avec la queue des effets.
    snprintf(banc_contexte, sizeof(banc_contexte), "prise sans boucle");
    a = fabriquer_prise(12402 / 333.0, 21402, 0, 69);
    s = son_a_prise(R_SPACE_ON);
    rendre(&s);
    verifier_forme(&s);
    VERIFIER(rendu_couture() == COUTURE_AUCUNE, "la couture : %d", rendu_couture());
    const sample_t *r = rendu_sample();
    for (int z = 0; r && z < r->nb_zones; z++)
        VERIFIER(!r->zones[z].boucle && r->zones[z].ech[r->zones[z].tete - 1] == 0, "zone %d : elle ne finit pas", z);

    // Une prise que rien ne pousse sort telle quelle : elle ne se rend pas.
    s = son_a_prise(R_SPACE_ON);
    son_ecrire(&s, R_SPACE_ON, 0);
    VERIFIER(son_forme(&s) == FORME_SAMPLE && !rendu_commencer(&s) && !labo_est_muet(), "une prise brute se rend");
    labo_cuire = avant;
    synthe_sample(0, NULL);
}

// ---------------------------------------------------------------------------
// Une prise lue en nuage (fiche E24)

// Une voix gardée comme prise : une note qui vibre, riche, 2 s, sans boucle.
static son_t garder_voix(double hz)
{
    const uint32_t nb = 2 * prise_freq();
    int16_t *p = prise_neuve(nb);
    double ph = 0;
    for (uint32_t i = 0; p && i < nb; i++)
    {
        double x = 0, t = (double)i / prise_freq();
        ph += hz * (1 + 0.004 * sin(2 * M_PI * 5 * t)) / prise_freq();
        for (int h = 1; h <= 12; h++)
            x += sin(2 * M_PI * h * ph + h * h) / (h * (1 + 0.5 * sin(2 * M_PI * t + h)));
        p[i] = (int16_t)(7000 * x * (i < 600 ? i / 600.0 : 1));
    }
    prise_posee(nb);
    son_t s;
    son_init(&s);
    s.source = SOURCE_PRISE;
    s.prise_trames = nb;
    son_ecrire(&s, R_REC_ROOT, 57);
    son_ecrire(&s, R_REC_END, 200);
    son_ecrire(&s, R_REC_LOOP, REC_LOOP_OFF);
    son_borner(&s);
    return s;
}

static void mettre_nuage(son_t *s, int n)
{
    uint8_t bloc[GRAIN_OCTETS] = { 0 };
    if (n < 0)
    {
        grain_defaut(bloc);
        bloc[G_LECTURE] = LECTURE_GRAINS;
    }
    else
    {
        grain_prereglage(n, bloc);
    }
    son_nuage_poser(s, bloc);
}

// Le plan d'une zone en nuage, refait ici : la tête et la boucle avant le calage, et
// le tour gardé (0 : le premier).
static void plan_nuage(const son_t *s, const sample_t *a, int zone, uint32_t *tete, uint32_t *boucle, int *tour)
{
    const int dec = a->frequence == SAMPLE_FREQ_DEMI ? 2 : 1;
    const uint32_t total = a->zones[zone].tete + a->zones[zone].boucle;
    *boucle = (uint32_t)(TRAMES_MS(loi_boucle_ms(son_lire(s, R_EXPORT_LOOP))) / BLOC * BLOC / (unsigned)dec);
    *tete = total - *boucle;
    *tour = (int)((captures[zone] * BLOC / (unsigned)dec - *tete) / *boucle) - 1;
}

// Le sample joué par TakoTakt DS contre ce que le Lab a calculé, sur la boucle
// moins ce que son fondu en change.
static double relire_nuage(const son_t *s, const sample_t *a, int zone)
{
    const sample_zone_t *z = &a->zones[zone];
    const int dec = a->frequence == SAMPLE_FREQ_DEMI ? 2 : 1;
    uint32_t tete, boucle;
    int tour;
    plan_nuage(s, a, zone, &tete, &boucle, &tour);
    const long de = (long)(tete + boucle * (uint32_t)tour + (z->tete - tete)) * dec, n = ((long)z->boucle - 4096) * dec;
    const int blocs = (int)((z->tete + z->boucle) * (uint32_t)dec / BLOC);
    int16_t *lu = malloc((size_t)(blocs + 1) * 2 * BLOC * sizeof(int16_t));
    jouer_sample(a, rendu_patch(), z->racine, son_lire(s, R_PLAY_VELOCITY), lu, blocs);
    double mieux = -1;
    for (int d = -2; d <= 2; d++)
    {
        double xy = 0, xx = 0, yy = 0;
        for (long i = 8; i < n - 8; i++)
            for (int c = 0; c < 2; c++)
            {
                const int16_t *t = capture[zone] + 2 * (de + i);
                double x = a->canaux == 2 ? t[c] : (t[0] + t[1]) / 2.0, y = lu[((long)z->tete * dec + i + d) * 2 + c];
                xy += x * y;
                xx += x * x;
                yy += y * y;
            }
        double q = xy / sqrt(xx * yy + 1e-9);
        mieux = q > mieux ? q : mieux;
    }
    free(lu);
    return mieux;
}

// Le plus grand creux de la couture : le niveau par fenêtres de 20 ms autour d'elle,
// contre celui de toute la boucle, en décibels. « ailleurs » (sinon NULL) : le plus
// grand creux du reste de la boucle, celui que le nuage a de lui-même.
static double creux_de(const sample_t *a, int zone, double *ailleurs);
static double creux(const sample_t *a, int zone) { return creux_de(a, zone, NULL); }
static double creux_de(const sample_t *a, int zone, double *ailleurs)
{
    const sample_zone_t *z = &a->zones[zone];
    const int16_t *b = z->ech + z->tete * a->canaux;
    const long n = z->boucle, f = a->frequence / 50;
    double tout = 0, pire = 0, reste = 0;
    for (long i = 0; i < n * a->canaux; i++)
        tout += (double)b[i] * b[i] / (double)(n * a->canaux);
    for (long k = -8; k < (ailleurs ? n / f - 9 : 8); k++)
    {
        double e = 0;
        for (long i = 0; i < f; i++)
            for (int c = 0; c < a->canaux; c++)
            {
                double x = b[((k * f + i + n) % n) * a->canaux + c];
                e += x * x / (double)(f * a->canaux);
            }
        double q = 10 * log10(e / tout + 1e-9), *le = k < 8 ? &pire : &reste;
        *le = q < *le ? q : *le;
    }
    if (ailleurs)
        *ailleurs = reste;
    return pire;
}

static void essai_nuage(void)
{
    static const char *const NOMS[] = { "de départ", "Gel", "Pluie", "Essaim", "Nappe" };
    banc_titre("un nuage : la DS ne le rend pas, une machine forte si, sans module de PUSH");
    labo_init();
    son_t s = garder_voix(220);
    mettre_nuage(&s, NUAGE_NAPPE);
    VERIFIER(!rendu_se_rend(&s) && !rendu_commencer(&s) && !labo_est_muet(), "la DS rend un nuage");
    labo_puissance(true);
    s = garder_voix(220);
    VERIFIER(!rendu_se_rend(&s) && !rendu_commencer(&s), "une prise d'un trait se rend");
    son_ecrire(&s, R_EXPORT_ZONES, 1);
    son_ecrire(&s, R_EXPORT_HEAD, 1);
    son_ecrire(&s, R_EXPORT_LOOP, 1);

    banc_titre("un nuage : le poids, la couture, deux fois le même, le relu contre le Lab");
    forte = true;
    for (int cas = 0; cas < 10; cas++)
    {
        const int nuage = cas % 5 - 1;
        snprintf(banc_contexte, sizeof(banc_contexte), "nuage %s, cas %d", NOMS[nuage + 1], cas);
        mettre_nuage(&s, nuage);
        son_ecrire(&s, R_EXPORT_STEREO, cas & 1);
        son_ecrire(&s, R_EXPORT_RATE, cas < 5);
        son_ecrire(&s, R_SPACE_ON, cas == 9);
        rendre(&s);
        const sample_t *a = rendu_sample();
        if (!a)
            continue;
        VERIFIER(rendu_se_rend(&s) && rendu_de(&s) && sample_valide(a) && sample_octets(a) == rendu_poids(&s)
                     && a->nb_zones == loi_zones(son_lire(&s, R_EXPORT_ZONES)),
                 "%u octets, %u annoncés", (unsigned)sample_octets(a), (unsigned)rendu_poids(&s));
        for (int z = 0; z < a->nb_zones; z++)
        {
            VERIFIER(a->zones[z].boucle > 0, "zone %d : pas de boucle, d'une prise qui n'en a pas", z);
            if (!a->zones[z].boucle)
                continue;
            couture(a, z);
            double ailleurs, corr = relire_nuage(&s, a, z), c = creux_de(a, z, &ailleurs);
            if (voir)
                printf("  %s, zone %d : tête %u, boucle %u, corrélation %.5f, creux %.1f dB (ailleurs %.1f), couture %d\n", banc_contexte, z,
                       (unsigned)a->zones[z].tete, (unsigned)a->zones[z].boucle, corr, c, ailleurs, rendu_couture());
            VERIFIER(corr > 0.99, "zone %d : corrélation %.5f avec le Lab", z, corr);
            // La couture ne se creuse pas plus que le nuage lui-même, ailleurs dans sa boucle
            // (mesuré : de −3 à −9 dB d'un nuage tenu, −32 et moins de la pluie, faite de trous).
            VERIFIER(c > ailleurs - 0.5, "zone %d : un creux de %.1f dB à la couture, %.1f ailleurs", z, c, ailleurs);
        }
        uint64_t un = empreinte(a);
        rendre(&s);
        VERIFIER(rendu_sample() && empreinte(rendu_sample()) == un, "deux rendus diffèrent");
    }
    son_ecrire(&s, R_SPACE_ON, 0);
    son_ecrire(&s, R_EXPORT_RATE, 1);
    son_ecrire(&s, R_EXPORT_STEREO, 0);

    banc_titre("un nuage : un tour de plus seulement si la queue des grains ou l'attaque passent la tête");
    son_ecrire(&s, R_EXPORT_HEAD, 0);
    son_ecrire(&s, R_EXPORT_LOOP, 0);
    static const struct { int taille, lfo, attaque, tour; } QUEUES[] =
        { { 64, 64, 0, 0 }, { 127, 127, 0, 1 }, { 64, 64, 90, 1 } };
    for (int i = 0; i < 3; i++)
    {
        snprintf(banc_contexte, sizeof(banc_contexte), "queue %d", i);
        mettre_nuage(&s, -1);
        son_ecrire(&s, R_CLOUD_SIZE, QUEUES[i].taille);
        son_ecrire(&s, R_CLOUD_LFO_SIZE, QUEUES[i].lfo);
        son_ecrire(&s, P_AA, QUEUES[i].attaque);
        rendre(&s);
        uint32_t tete, boucle;
        int tour = -1;
        if (rendu_sample())
            plan_nuage(&s, rendu_sample(), 0, &tete, &boucle, &tour);
        VERIFIER(QUEUES[i].tour ? tour >= 1 : tour == 0, "le tour gardé : %d", tour);
        if (rendu_sample())
            couture(rendu_sample(), 0);
    }
    son_ecrire(&s, P_AA, 0);

    banc_titre("un nuage : le second son s'entend au rendu, qui ne vaut que pour lui");
    snprintf(banc_contexte, sizeof(banc_contexte), "second son");
    mettre_nuage(&s, NUAGE_NAPPE);
    son_ecrire(&s, R_CLOUD_BLEND, 100);
    rendre(&s);
    uint64_t seul = rendu_sample() ? empreinte(rendu_sample()) : 0;
    const uint32_t nb = 32728;
    sample_t autre = { .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = 1 };
    int16_t *ech = malloc(nb * sizeof(int16_t));
    for (uint32_t i = 0; i < nb; i++)
        ech[i] = (int16_t)(12000 * sin(2 * M_PI * 1000.0 * i / 32728.5));
    autre.zones[0] = (sample_zone_t){ .ech = ech, .tete = nb, .racine = 60, .derniere = 127 };
    VERIFIER(rendu_second(&autre, "Sifflet") && rendu_second_nom() && !strcmp(rendu_second_nom(), "Sifflet"), "le second son");
    VERIFIER(!rendu_de(&s), "le rendu vaut encore après un autre second son");
    // (rendre() refait le synthé : le second son se redonne.)
    int16_t *copie = malloc(nb * sizeof(int16_t));
    memcpy(copie, ech, nb * sizeof(int16_t));
    labo_init();
    labo_puissance(true);
    son_charger(&s, "essai");
    autre.zones[0].ech = copie;
    VERIFIER(rendu_second(&autre, "Sifflet"), "le second son, encore");
    uint64_t avec[2] = { 0, 0 };
    for (int k = 0; k < 2; k++)
    {
        VERIFIER(rendu_commencer(&s), "refusé");
        for (int i = 0; i < 5000 && rendu()->etat == RENDU_EN_COURS; i++)
            rendu_avancer();
        avec[k] = rendu_sample() ? empreinte(rendu_sample()) : 0;
    }
    VERIFIER(avec[0] && avec[0] == avec[1] && avec[0] != seul, "le second son : %d pareils, %d comme sans lui", avec[0] == avec[1],
             avec[0] == seul);
    s = garder_voix(220);
    VERIFIER(!rendu_second_nom(), "une autre prise garde le second son");
    labo_puissance(false);
    VERIFIER(!rendu_second(&autre, "Sifflet"), "la DS prend un second son");
    forte = false;
    rendu_oublier();
}

static void essai_refermer(void)
{
    banc_titre("refermer une boucle : toutes les tailles, rien hors du son, une note tenue ne se creuse pas");
    uint32_t graine = 2424;
    for (int k = 0; k < 400; k++)
    {
        const int voies = 1 + (int)(hasard_suivant(&graine) % 2);
        uint32_t tete = hasard_suivant(&graine) % (k % 2 ? 40 : 9000), boucle = 1 + hasard_suivant(&graine) % (k % 3 ? 400 : 20000);
        const uint32_t total = tete + boucle;
        int16_t *x = malloc((size_t)total * (size_t)voies * sizeof(int16_t));   // à sa taille : AddressSanitizer veille
        for (uint32_t i = 0; i < total * (uint32_t)voies; i++)
            x[i] = (int16_t)(9000 * sin((double)(i / (uint32_t)voies) * 0.0421));
        rendu_refermer(x, voies, SAMPLE_FREQ_PLEINE, &tete, &boucle);
        VERIFIER(tete + boucle == total && boucle > 0, "%u + %u pour %u", (unsigned)tete, (unsigned)boucle, (unsigned)total);
        free(x);
    }
    // Un sinus de 149,2 trames : une boucle d'une longueur quelconque tombe à
    // n'importe quelle phase ; calée, elle ne perd rien.
    for (int k = 0; k < 8; k++)
    {
        uint32_t tete = 16000, boucle = 32000 + 19 * (uint32_t)k;
        int16_t *x = malloc((size_t)(tete + boucle) * sizeof(int16_t));
        for (uint32_t i = 0; i < tete + boucle; i++)
            x[i] = (int16_t)(9000 * sin((double)i * 0.0421));
        rendu_refermer(x, 1, SAMPLE_FREQ_PLEINE, &tete, &boucle);
        sample_t a = { .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = 1 };
        a.zones[0] = (sample_zone_t){ .ech = x, .tete = tete, .boucle = boucle, .derniere = 127 };
        VERIFIER(creux(&a, 0) > -0.2, "un creux de %.2f dB", creux(&a, 0));
        couture(&a, 0);
        free(x);
    }
}

// ---------------------------------------------------------------------------
// Un son qui s'éteint tout seul

static void essai_pince(void)
{
    banc_titre("un son qui s'éteint tout seul : pas de boucle, la tête prend toute la place");
    static const char *const NOMS[] = { "Pluck", "Cloche", "Kick" };
    for (int i = 0; i < 3; i++)
    {
        son_t s = usine(NOMS[i]);
        son_ecrire(&s, R_SPACE_ON, 1);
        rendre(&s);
        verifier_forme(&s);
        const sample_t *a = rendu_sample();
        if (!a)
            continue;
        VERIFIER(rendu_couture() == COUTURE_AUCUNE, "la couture : %d", rendu_couture());
        for (int z = 0; z < a->nb_zones; z++)
        {
            const sample_zone_t *q = &a->zones[z];
            VERIFIER(!q->boucle && q->ech[q->tete - 1] == 0, "zone %d : une boucle de %u", z, (unsigned)q->boucle);
        }
        // La voix se libère au bout.
        int blocs = (int)(a->zones[0].tete / (BLOC / 2)) + 100;
        int16_t *lu = malloc((size_t)blocs * 2 * BLOC * sizeof(int16_t));
        jouer_sample(a, rendu_patch(), a->zones[0].racine, 100, lu, blocs);
        VERIFIER(synthe_voix_actives() == 0, "%d voix sonnent encore", synthe_voix_actives());
        free(lu);
    }
}

// ---------------------------------------------------------------------------
// Le niveau

// L'efficace des 100 ms les plus fortes, par quarts : comme le rendu.
static double niveau_de(const int16_t *x, int blocs)
{
    const int quart = 818;
    double q[4] = { 0, 0, 0, 0 }, mieux = 0;
    for (int k = 0; (k + 1) * quart <= blocs * BLOC; k++)
    {
        double s = 0;
        for (int i = k * quart * 2; i < (k + 1) * quart * 2; i++)
            s += (double)x[i] * x[i];
        q[k & 3] = s;
        s = q[0] + q[1] + q[2] + q[3];
        mieux = s > mieux ? s : mieux;
    }
    return mieux / (4.0 * quart * 2);
}

static int croissant(const void *a, const void *b)
{
    double x = *(const double *)a, y = *(const double *)b;
    return x < y ? -1 : x > y;
}

#define BLOCS_NIVEAU 5000
static int16_t tampon[BLOCS_NIVEAU * 2 * BLOC];

static void essai_usine(void)
{
    banc_titre("le niveau des sons d'usine : la constante est leur médiane");
    static const int NOTES[4] = { 43, 55, 67, 79 };
    double *n = malloc((size_t)NB_PREREGLAGES * sizeof(double));
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        n[i] = 0;
        for (int z = 0; z < 4; z++)
        {
            son_t s;
            son_usine(&s, i);
            son_ecrire(&s, P_ECHO, 0);
            labo_init();
            labo_son(&s);
            synthe_note_on(PISTE_LABO, NOTES[z], 100);
            for (int b = 0; b < BLOCS_NIVEAU; b++)
                synthe_bloc(tampon + b * 2 * BLOC);
            n[i] += niveau_de(tampon, BLOCS_NIVEAU) / 4;
        }
        n[i] = sqrt(n[i]);
    }
    qsort(n, (size_t)NB_PREREGLAGES, sizeof(double), croissant);
    double mediane = n[NB_PREREGLAGES / 2];
    printf("  la médiane des %d sons : %.0f (%.2f dB), de %.1f à %.1f dB\n", NB_PREREGLAGES, mediane, db(mediane / 32768),
           db(n[0] / 32768), db(n[NB_PREREGLAGES - 1] / 32768));
    VERIFIER(NB_PREREGLAGES == 159, "%d sons d'usine : l'en-tête en dit 159", NB_PREREGLAGES);
    VERIFIER(fabs(db(RENDU_NIVEAU_USINE / mediane)) < 0.05, "RENDU_NIVEAU_USINE à %d, la médiane à %.0f", RENDU_NIVEAU_USINE,
             mediane);
    free(n);
}

// Le niveau d'un sample tel que TakoTakt DS le joue : ses zones à leur racine.
static double niveau_joue(const sample_t *a, const patch_t *p, int velocite)
{
    double total = 0;
    for (int z = 0; z < a->nb_zones; z++)
    {
        jouer_sample(a, p, a->zones[z].racine, velocite, tampon, BLOCS_NIVEAU);
        total += niveau_de(tampon, BLOCS_NIVEAU) / a->nb_zones;
    }
    return sqrt(total);
}

static void essai_auto(void)
{
    banc_titre("LEVEL Auto : dix sons à 0,5 dB de la cible, le Lab au même niveau");
    static const cas_t CAS[] =
    {
        { "Pad chaud", { { R_STACK_ON, 1 }, { R_SPACE_ON, 1 } }, 0, 0 },
        { "Cordes", { { R_CHORUS_ON, 1 } }, 0, 0 },
        { "Reese", { { R_STACK_ON, 1 }, { R_STACK_VOICES, 7 }, { R_TONE_DRIVE, 60 } }, 0, 0 },
        { "Sub", { { R_TONE_LOW, 6 }, { R_PLAY_VELOCITY, 60 } }, 0, 0 },
        { "Orgue", { { R_CHORUS_ON, 1 }, { R_EXPORT_STEREO, 1 }, { R_EXPORT_LOOP, 1 }, { R_EXPORT_HEAD, 0 } }, 0, 0 },
        { "Lead carré", { { R_SPACE_ON, 1 }, { R_EXPORT_RATE, 1 }, { R_EXPORT_LOOP, 0 } }, 0, 0 },
        { "Brume", { { R_MOTION_ON, 1 }, { P_VOLUME, 55 } }, 0, 0 },
        { "Piano FM", { { R_TONE_HIGH, 9 }, { R_PLAY_VELOCITY, 127 } }, 0, 0 },
        { "Super scie", { { R_TONE_MID, -8 }, { P_PAN, 64 } }, 0, 0 },
        { "Harpe", { { R_CHORUS_ON, 1 }, { R_TONE_DRIVE, 20 } }, 0, 0 },
    };
    for (size_t i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        son_t s = son_du_cas(&CAS[i]);
        son_ecrire(&s, R_TONE_ON, 1);
        son_ecrire(&s, R_EXPORT_LOOP, 0);
        rendre(&s);
        verifier_forme(&s);
        const sample_t *a = rendu_sample();
        if (!a)
            continue;
        const int vel = son_lire(&s, R_PLAY_VELOCITY);
        const patch_t p = *rendu_patch();
        double gain = rendu_gain() / 4096.0;
        // Le direct a pris le même gain : à la vélocité de PLAY, sans l'écho (que
        // le sample laisse au patch), il sort comme le sample.
        // (D'une note à l'autre, les phases de deux oscillateurs changent ce que
        // valent ses 100 ms les plus fortes : trois notes par zone.)
        double lab = 0;
        son_ecrire(&s, P_ECHO, 0);
        for (int k3 = 0; k3 < 3 * a->nb_zones; k3++)
        {
            const int z = k3 % a->nb_zones;
            labo_silence();
            labo_son(&s);
            for (int b = 0; b < 3000; b++)
                labo_bloc(tampon);                  // la queue de la note d'avant
            labo_note_on(a->zones[z].racine, vel);
            for (int b = 0; b < BLOCS_NIVEAU; b++)
                labo_bloc(tampon + b * 2 * BLOC);
            if (a->canaux == 1)
                for (int k = 0; k < BLOCS_NIVEAU * BLOC; k++)
                    tampon[2 * k] = tampon[2 * k + 1] = (int16_t)((tampon[2 * k] + tampon[2 * k + 1]) / 2);
            lab += niveau_de(tampon, BLOCS_NIVEAU) / (3 * a->nb_zones);
            labo_note_off(a->zones[z].racine);
        }
        lab = sqrt(lab);
        double pareil = niveau_joue(a, &p, vel), n = niveau_joue(a, &p, 100);
        if (voir)
            printf("  %-12s : %.2f dB de la cible, le Lab à %+.2f dB du sample, gain %.2f, volume %d\n", CAS[i].nom,
                   db(n / RENDU_NIVEAU_USINE), db(lab / pareil), gain, p.p[P_VOLUME]);
        VERIFIER(fabs(db(n / RENDU_NIVEAU_USINE)) < 0.5, "à %.2f dB de la cible", db(n / RENDU_NIVEAU_USINE));
        // (Le Lab joue 5 s qui battent, le sample les 2 qu'il a gardées.)
        VERIFIER(fabs(db(lab / pareil)) < 1.5, "le Lab à %.2f dB du sample", db(lab / pareil));
    }

    // Des crêtes trop hautes pour la cible : au plus fort de ce qui tient, sans
    // écrêter, et le gain le dit.
    son_t s = usine("Cloche vache");
    son_ecrire(&s, R_TONE_ON, 1);
    rendre(&s);
    const sample_t *a = rendu_sample();
    int haut = 0;
    for (uint32_t i = 0; a && i < sample_octets(a) / 2; i++)
        haut = abs(a->zones[0].ech[i]) > haut ? abs(a->zones[0].ech[i]) : haut;
    VERIFIER(haut > 32000 && haut < 32767 && rendu_patch()->p[P_VOLUME] == 127, "une crête de %d au volume %d", haut,
             rendu_patch()->p[P_VOLUME]);
    double n = db(niveau_joue(a, rendu_patch(), 100) / RENDU_NIVEAU_USINE);
    VERIFIER(n < -0.5 && n > -12, "à %.2f dB de la cible", n);

    // Oublié : le direct perd le gain de ce sample. Un autre son n'en hérite pas.
    s = usine("Brume");
    son_ecrire(&s, R_TONE_ON, 1);
    son_ecrire(&s, P_VOLUME, 50);
    rendre(&s);
    VERIFIER(rendu_gain() > 4096 * 2, "un gain de %d", rendu_gain());
    rendu_oublier();
    VERIFIER(rendu_gain() == 4096 && !rendu_patch() && !rendu_sample(), "oublié, mais le gain reste");
}

// ---------------------------------------------------------------------------
// Annuler, recommencer, être dérangé

static void essai_annuler(void)
{
    banc_titre("annuler à tout moment laisse tout propre ; deux rendus sont les mêmes à l'octet");
    son_t s = usine("Pad chaud");
    son_ecrire(&s, R_STACK_ON, 1);
    son_ecrire(&s, R_STACK_VOICES, 7);
    son_ecrire(&s, R_STACK_DRIFT, 50);
    son_ecrire(&s, R_MOTION_ON, 1);
    son_ecrire(&s, R_CHORUS_ON, 1);
    son_ecrire(&s, R_SPACE_ON, 1);
    son_ecrire(&s, R_TONE_ON, 1);
    son_ecrire(&s, R_EXPORT_LOOP, 0);
    son_ecrire(&s, R_EXPORT_ZONES, 1);
    son_ecrire(&s, P_LFO_FORME, 3);             // le hasard aussi se rejoue
    son_ecrire(&s, P_LFO_FILTRE, 40);
    int images = rendre(&s);
    uint64_t h = empreinte(rendu_sample());
    const patch_t p = *rendu_patch();
    int gain = rendu_gain();

    // Rendu encore, sans rien remettre à neuf, après que le direct a joué.
    son_charger(&s, "essai");
    labo_note_on(60, 100);
    for (int b = 0; b < 700; b++)
        labo_bloc(tampon);
    VERIFIER(rendu_commencer(&s), "un sample d'avant empêche de rendre");
    while (rendu()->etat == RENDU_EN_COURS)
        rendu_avancer();
    VERIFIER(empreinte(rendu_sample()) == h && !memcmp(&p, rendu_patch(), sizeof(p)) && rendu_gain() == gain,
             "un second rendu est différent");
    rendu_oublier();

    // Le direct, avant : ce que vaut une note.
    synthe_limiter_voix(labo_voix_direct(son()));
    double avant = 0;
    uint32_t graine = 20261224;
    for (int k = 0; k <= 12; k++)
    {
        snprintf(banc_contexte, sizeof(banc_contexte), "annulé, %d", k);
        if (k)
        {
            VERIFIER(rendu_commencer(&s), "refusé");
            int quand = k == 1 ? 0 : k == 2 ? images - 1 : (int)(hasard_suivant(&graine) % (uint32_t)images);
            for (int i = 0; i < quand; i++)
                rendu_avancer();
            VERIFIER(rendu()->etat == RENDU_EN_COURS && labo_est_muet(), "à l'image %d : pas en cours", quand);
            if (k & 1)
                rendu_annuler();
            else
                rendu_oublier();
            VERIFIER(rendu()->etat == (k & 1 ? RENDU_ANNULE : RENDU_REPOS) && !rendu()->pour_mille, "l'état : %d",
                     rendu()->etat);
            rendu_avancer();
            rendu_annuler();
            VERIFIER(rendu()->etat != RENDU_EN_COURS && !rendu_sample() && !rendu_patch() && rendu_gain() == 4096,
                     "quelque chose reste");
            VERIFIER(!labo_est_muet() && synthe_voix_permises() == labo_voix_direct(son()) && labo_voix() == 0, "le direct : %d voix permises",
                     synthe_voix_permises());
            for (int i = 0; i < RENDU_BARRES; i++)
                VERIFIER(!rendu_barres()[i], "une barre reste");
        }
        // Le direct joue comme avant, et la boucle du rendu ne le tient plus :
        // le synthé a repris le LFO du patch.
        labo_silence();
        labo_note_on(57, 100);
        for (int b = 0; b < BLOCS_NIVEAU; b++)
            labo_bloc(tampon + b * 2 * BLOC);
        double n = sqrt(niveau_de(tampon, BLOCS_NIVEAU));
        labo_note_off(57);
        if (!k)
            avant = n;
        VERIFIER(n > 100 && fabs(db(n / avant)) < 2, "une note à %.1f dB de ce qu'elle valait", db(n / avant));
        VERIFIER(!memcmp(synthe_lire_patch(PISTE_LABO), &s.patch, sizeof(patch_t)), "le patch du direct n'est pas revenu");
    }
    // Et tout cela n'a rien laissé au rendu d'après.
    VERIFIER(rendu_commencer(&s), "refusé");
    labo_niveau();
    for (int k = 0;; )
    {
        rendu_avancer();
        if (rendu()->etat != RENDU_EN_COURS)
            break;
        // Dérangé : des touches, des notes, le garde-fou, un son qu'on règle, le
        // flux qui tourne. Rien n'y change.
        switch (k++ % 8)
        {
            case 0: labo_note_on(40 + k % 40, 127); break;
            case 1: labo_silence(); break;
            case 2: son_regler(P_COUPURE, k % 128); break;
            case 3: synthe_garde_fou(0, 90, true); break;
            case 4: labo_relacher(); break;
            case 5: labo_bloc(tampon); break;
            case 6: labo_son(son()); labo_gain_auto(4096); break;
            default: labo_note_off(40 + k % 40); labo_muet(k & 8); break;
        }
        VERIFIER(!labo_niveau(), "le direct sort du son pendant le rendu");
    }
    VERIFIER(rendu()->etat == RENDU_FINI && empreinte(rendu_sample()) == h, "dérangé, le rendu est différent");
    VERIFIER(!memcmp(synthe_lire_patch(PISTE_LABO), &son()->patch, sizeof(patch_t)), "le direct n'a pas repris le son en cours");

    // Le sample joue dans le Lab (l'écoute d'EXPORT) quand on l'oublie : le
    // synthé ne lit plus sa mémoire. (AddressSanitizer le verrait.)
    labo_son(&s);
    labo_sample(rendu_sample());
    labo_note_on(60, 100);
    for (int b = 0; b < 100; b++)
        labo_bloc(tampon);
    rendu_oublier();
    for (int b = 0; b < 100; b++)
        labo_bloc(tampon);
    VERIFIER(rendu_commencer(&s), "refusé");
    for (int i = 0; i < 5; i++)
        rendu_avancer();
    rendu_annuler();
}

// ---------------------------------------------------------------------------
// Ce que montre l'écran

static void essai_ecran(void)
{
    banc_titre("ce que l'écran lit : l'avancée, le temps qui reste, l'onde, le LFO");
    son_t s = usine("Pad chaud");
    son_ecrire(&s, R_STACK_ON, 1);
    son_ecrire(&s, R_SPACE_ON, 1);
    labo_init();
    labo_muet(false);
    rendu_oublier();
    son_charger(&s, "essai");
    VERIFIER(rendu_commencer(&s) && !rendu_commencer(&s), "commencer deux fois");
    VERIFIER(rendu()->reste_s == rendu_duree_s(&s), "au départ, reste %d s : l'estimation est de %d", rendu()->reste_s,
             rendu_duree_s(&s));
    int images = 0, mille = 0, zone = 0;
    bool barres = true, reste = true, monte = true;
    double fin = 0;
    int restes[2000];
    while (rendu()->etat == RENDU_EN_COURS && images < 2000)
    {
        rendu_avancer();
        faux_temps(50000);
        const rendu_t *r = rendu();
        monte = monte && r->pour_mille >= mille && r->zone >= zone && r->note == rendu_note_zone(&s, r->zone);
        mille = r->pour_mille;
        zone = r->zone;
        restes[images++] = r->reste_s;
        // L'onde de la zone : de gauche à droite, sans trou.
        const uint8_t *b = rendu_barres();
        int n = 0;
        while (n < RENDU_BARRES && b[n])
            n++;
        for (int i = n; i < RENDU_BARRES; i++)
            barres = barres && !b[i];
        fin = n > fin ? n : fin;
    }
    VERIFIER(monte && mille == 1000 && zone == 3, "l'avancée recule");
    VERIFIER(barres && fin >= RENDU_BARRES - 1, "l'onde a des trous (%g barres)", fin);
    // Une allure régulière (50 ms par image) : le temps qui reste est juste à
    // une seconde près, une fois un huitième du chemin fait.
    for (int i = images / 6; i < images - 1; i++)
        reste = reste && fabs(restes[i] - (images - i) * 0.05) <= 2;
    VERIFIER(reste && restes[images - 1] == 0, "le temps qui reste ment");
    VERIFIER(rendu_barres() && rendu()->octets == son_poids(&s) && !labo_est_muet(), "fini");

    // Le LFO dans la boucle : 1000 quand rien ne l'écoute ; loin de sa vitesse
    // s'il est plus lent que la boucle.
    son_t l = usine("Verre");
    son_ecrire(&l, R_SPACE_ON, 1);
    VERIFIER(rendu_lfo(&l) == 1000, "un LFO que rien n'écoute : %d", rendu_lfo(&l));
    son_ecrire(&l, P_LFO_FILTRE, 30);
    for (int v = 0; v < 128; v++)
        for (int b = 0; b < 4; b++)
        {
            son_ecrire(&l, P_LFO_VITESSE, v);
            son_ecrire(&l, R_EXPORT_LOOP, b);
            labo_son(&l);
            int blocs = (int)(TRAMES_MS(loi_boucle_ms(b)) / BLOC);
            VERIFIER(abs(rendu_lfo(&l) - synthe_boucle_lfo(PISTE_LABO, blocs)) <= 1, "à la vitesse %d : %d, et %d au synthé", v,
                     rendu_lfo(&l), synthe_boucle_lfo(PISTE_LABO, blocs));
        }
    son_ecrire(&l, P_LFO_VITESSE, 0);
    son_ecrire(&l, R_EXPORT_LOOP, 2);
    VERIFIER(rendu_lfo(&l) > 1050, "un tour de 20 s dans une boucle de 4 : %d", rendu_lfo(&l));
}

// ---------------------------------------------------------------------------
// La justesse et la fréquence

// L'amplitude d'une fréquence (en tours par trame) dans une boucle.
static double raie(const int16_t *x, long n, int voies, double tours)
{
    double c = 0, s = 0;
    for (long i = 0; i < n; i++)
    {
        double w = 0.5 - 0.5 * cos(2 * M_PI * (i + 0.5) / n);
        c += w * x[i * voies] * cos(2 * M_PI * tours * i);
        s += w * x[i * voies] * sin(2 * M_PI * tours * i);
    }
    return 4 * sqrt(c * c + s * s) / n;
}

static void essai_justesse(void)
{
    banc_titre("la justesse : la note rendue tombe juste dans sa boucle, même courte et grave");
    // Un sinus seul, à toutes les notes : ses tours dans la boucle gardée.
    double pire = 0;
    for (int note = 24; note <= 84; note += 5)
    {
        son_t s;
        son_init(&s);
        snprintf(banc_contexte, sizeof(banc_contexte), "un sinus, note %d", note);
        s.patch.p[P_FORME1] = 3;
        son_ecrire(&s, R_TONE_ON, 1);
        son_ecrire(&s, R_TONE_LEVEL, 1);
        son_ecrire(&s, R_EXPORT_HIGH, note);
        son_ecrire(&s, R_EXPORT_LOW, note);
        son_ecrire(&s, R_EXPORT_HIGH, note);
        son_ecrire(&s, R_EXPORT_ZONES, 0);
        son_ecrire(&s, R_EXPORT_LOOP, 0);
        son_ecrire(&s, R_EXPORT_RATE, 1);
        rendre(&s);
        const sample_t *a = rendu_sample();
        const sample_zone_t *z = &a->zones[0];
        const int16_t *b = z->ech + z->tete;
        int montees = 0;
        for (uint32_t i = 0; i < z->boucle; i++)
            montees += b[i] < 0 && b[(i + 1) % z->boucle] >= 0;
        double juste = 440 * pow(2, (note - 69) / 12.0) / FREQ_ECH * z->boucle;
        double centiemes = 1200 * log2(montees / juste);
        pire = fabs(centiemes) > pire ? fabs(centiemes) : pire;
        VERIFIER(fabs(centiemes) < 3, "%d tours pour %.3f : %.1f centièmes", montees, juste, centiemes);
    }
    if (voir)
        printf("  au pire, %.2f centièmes sur une boucle d'une seconde\n", pire);

    banc_titre("16 kHz : les aigus que la lecture émousse sont relevés, rien ne replie");
    // Un sinus à 4 186 Hz, puis à 2 093.
    for (int demi = 24; demi <= 48; demi += 12)
    {
        son_t s;
        son_init(&s);
        s.patch.p[P_FORME1] = s.patch.p[P_FORME2] = 3;
        s.patch.p[P_MIX] = 127;
        s.patch.p[P_DEMITONS] = (uint8_t)demi;
        son_ecrire(&s, R_TONE_ON, 1);
        son_ecrire(&s, R_TONE_LEVEL, 1);
        son_ecrire(&s, R_EXPORT_LOW, 84);
        son_ecrire(&s, R_EXPORT_HIGH, 84);
        son_ecrire(&s, R_EXPORT_ZONES, 0);
        son_ecrire(&s, R_EXPORT_LOOP, 0);
        rendre(&s);
        double niveau;
        // (Entre deux trames, une droite : à 4 kHz elle ajoute son image à 12.)
        relire(&s, rendu_sample(), 0, demi == 48 ? 0.97 : 0.99, &niveau);
        VERIFIER(fabs(niveau) < 0.45, "%.2f dB à %d demi-tons du Do5", niveau, demi - 24);
        if (voir)
            printf("  %+d demi-tons : %+.2f dB\n", demi - 24, niveau);
    }
    // Une scie au Do5 (1 046,5 Hz), filtre ouvert : son 9e harmonique (9 406 Hz)
    // ne revient pas à 6 948.
    son_t s;
    son_init(&s);
    son_ecrire(&s, R_TONE_ON, 1);
    son_ecrire(&s, R_TONE_LEVEL, 1);
    son_ecrire(&s, R_EXPORT_LOW, 84);
    son_ecrire(&s, R_EXPORT_HIGH, 84);
    son_ecrire(&s, R_EXPORT_ZONES, 0);
    rendre(&s);
    const sample_t *a = rendu_sample();
    const sample_zone_t *z = &a->zones[0];
    const int16_t *b = z->ech + z->tete;
    double tour = floor(440 * pow(2, 15 / 12.0) / FREQ_ECH * 2 * z->boucle + 0.5) / z->boucle;
    double fort = raie(b, z->boucle, 1, tour), replie = raie(b, z->boucle, 1, 1 - 9 * tour);
    if (voir)
        printf("  le repli du 9e harmonique : %.1f dB sous la note\n", db(fort / replie));
    VERIFIER(db(fort / replie) > 70, "le 9e harmonique revient à %.1f dB sous la note", db(fort / replie));
}

// ---------------------------------------------------------------------------
// Pour l'oreille

static void ecrire_wav(const char *son, const char *qui, const int16_t *x, uint32_t trames)
{
    char nom[96];
    snprintf(nom, sizeof(nom), "captures/rendu-%s-%s.wav", son, qui);
    FILE *f = fopen(nom, "wb");
    if (!f)
    {
        VERIFIER(false, "%s ne s'écrit pas (make crée captures/)", nom);
        return;
    }
    const uint32_t octets = trames * 4, freq = (uint32_t)(FREQ_SORTIE + 0.5);
    const uint32_t tete[11] = { 0x46464952, 36 + octets, 0x45564157, 0x20746D66, 16, 0x00020001, freq, freq * 4, 0x00100004,
                                0x61746164, octets };
    fwrite(tete, 4, 11, f);
    fwrite(x, 4, trames, f);
    fclose(f);
    printf("  %s : %.1f s\n", nom, trames / FREQ_SORTIE);
}

static void ecouter(void)
{
    banc_titre("le Lab et le sample qu'il en rend, en WAV");
    static const struct { const char *nom; cas_t c; int zone; } SONS[] =
    {
        { "pad-pile", { "Pad chaud", { { R_STACK_ON, 1 }, { R_STACK_VOICES, 5 } }, 0, 0 }, 1 },
        { "pad-pile-hall", { "Pad chaud", { { R_STACK_ON, 1 }, { R_STACK_VOICES, 5 }, { R_SPACE_ON, 1 }, { R_EXPORT_STEREO, 1 },
                                            { R_EXPORT_LOOP, 1 } }, 0, 0 }, 1 },
        { "cordes-mouvement-1s", { "Cordes", { { R_MOTION_ON, 1 }, { R_CHORUS_ON, 1 }, { R_EXPORT_LOOP, 0 } }, 0, 0 }, 2 },
        { "reese-chorus-grave", { "Reese", { { R_CHORUS_ON, 1 }, { R_EXPORT_LOOP, 1 } }, 0, 0 }, 0 },
        { "robot-hasard", { "Essaim", { { R_SPACE_ON, 1 }, { R_EXPORT_LOOP, 1 } }, 0, 0 }, 1 },
        { "aube-attaque-lente", { "Aube", { { R_SPACE_ON, 1 }, { R_EXPORT_LOOP, 1 } }, 0, 0 }, 1 },
        { "pluck-hall", { "Pluck", { { R_SPACE_ON, 1 } }, 0, 0 }, 2 },
    };
    for (size_t i = 0; i < sizeof(SONS) / sizeof(SONS[0]); i++)
    {
        son_t s = son_du_cas(&SONS[i].c);
        son_ecrire(&s, P_ECHO, 0);
        rendre(&s);
        const sample_t *a = rendu_sample();
        if (!a)
            continue;
        const sample_zone_t *z = &a->zones[SONS[i].zone];
        const int vel = son_lire(&s, R_PLAY_VELOCITY), dec = a->frequence == SAMPLE_FREQ_DEMI ? 2 : 1;
        const int blocs = (int)((z->tete + 3 * z->boucle) * (uint32_t)dec / BLOC);
        int16_t *x = malloc((size_t)blocs * 2 * BLOC * sizeof(int16_t));
        jouer_sample(a, rendu_patch(), z->racine, vel, x, blocs);
        ecrire_wav(SONS[i].nom, "sample", x, (uint32_t)blocs * BLOC);
        const int note = z->racine;
        rendu_oublier();
        labo_init();
        labo_son(&s);
        labo_note_on(note, vel);
        for (int b = 0; b < blocs; b++)
            labo_bloc(x + b * 2 * BLOC);
        ecrire_wav(SONS[i].nom, "lab", x, (uint32_t)blocs * BLOC);
        free(x);
    }
}

int main(int argc, char **argv)
{
    voir = argc > 1 && !strcmp(argv[1], "voir");
    labo_init();
    if (argc > 1 && !strcmp(argv[1], "nuage"))
    {
        voir = true;
        essai_refermer();
        essai_nuage();
        return banc_bilan("rendu");
    }
    if (argc > 1 && !strcmp(argv[1], "ecouter"))
    {
        ecouter();
        rendu_oublier();
        return banc_bilan("rendu");
    }
    essai_usine();
    essai_boucles();
    essai_poids();
    essai_hasard(voir ? 1000 : 120);
    essai_tete();
    essai_prise();
    essai_refermer();
    essai_nuage();
    essai_pince();
    essai_auto();
    essai_annuler();
    essai_ecran();
    essai_justesse();
    rendu_oublier();
    for (int z = 0; z < SAMPLE_ZONES_MAX; z++)
        free(capture[z]);
    return banc_bilan("rendu");
}
