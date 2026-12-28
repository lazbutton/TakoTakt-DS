// TakoTakt Lab : le rendu en sample (rendu_sample.h).
//
// Une zone, dans l'ordre :
//  1. planifier : sa note, la longueur exacte de sa boucle, combien de fois la
//     rendre avant de la garder ;
//  2. bloc par bloc (labo_rendu_bloc) : la tête, puis la boucle fermée ; ce qui
//     sort est ramené à la fréquence et aux voies du sample, et rangé à sa
//     place. Des tours qu'on ne garde pas, il reste la fin : ce qui précède la
//     boucle gardée ;
//  3. raccorder : la fin de la boucle et celle de la tête mènent toutes deux au
//     début de la boucle, comme ce qui le précédait ; puis la zone se mesure.
// Toutes les zones faites, un même gain met le sample à son niveau.
//
// Les nombres : le son sort du Lab à son volume, sur 16 bits, et s'y range tel
// quel ; le gain le remonte à la fin. Lu par le synthé à ce volume, il redonne
// ce qui sortait : ce que le gain ajoute d'arrondi, la lecture l'ôte.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "ds/plateforme.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/effets.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

// Les boucles chaudes en ARM : le reste de la ROM est en Thumb.
#if defined(ARM9)
#define EN_ARM __attribute__((target("arm"), noinline))
#else
#define EN_ARM
#endif

// Une tranche : 20 ms de calcul (l'écran suit à 40 images par seconde), et au
// plus tant de blocs, là où l'horloge n'avance pas (les essais sur le Mac).
// Une machine forte en calcule bien plus dans ses 20 ms.
#define TRANCHE_MS 20
#define TRANCHE_BLOCS 240
#define TRANCHE_BLOCS_FORTE 8192
// Avant de calculer, tant d'images où le flux se remplit de silence (31 ms) :
// sinon le dernier son y tournerait en rond pendant les tranches.
#define IMAGES_SILENCE 3
// Le fondu le plus long de la couture (un quart de seconde à 16 kHz), et celui
// de deux sons qui sont déjà les mêmes ; ce qu'on en compare.
#define FONDU_MAX 4096
#define FONDU_COURT 256
#define COMPARE 2048

// Le volume le plus bas auquel un son se rend : en dessous, ses 16 bits se
// perdraient. (TONE allumé, il garde le sien : DRIVE en dépend.)
#define VOLUME_MIN 80
// Ce que LEVEL Auto monte au plus : au-delà, il n'y a plus que du souffle.
#define GAIN_MAX 64

static rendu_t R;
static son_t rendu_son;         // tel que demandé
static uint32_t prise_rendue;    // la version de sa prise
static son_t joue;              // tel qu'il se joue ici : le pano, l'écho, la glisse et le jeu à la porte
static sample_t sample;
static int16_t *memoire;        // les échantillons, puis FONDU_MAX trames d'avant la boucle gardée
static int voies, par_bloc;     // du sample ; ses trames par bloc du son
static patch_t patch_fini;
static int gain_fini;
static int couture_finie;
static uint8_t barres[RENDU_BARRES];
// Le rendu fini vient d'un outil (rendu_adopter) : il ne porte pas le patch.
static bool brut;
// Le second son du nuage.
static struct
{
    int16_t *memoire;
    char nom[NOM_MAX];
    uint32_t version;       // change avec lui
    uint32_t rendue;        // celle du rendu
} second;

// Une zone, telle qu'elle se rendra.
typedef struct
{
    int note;
    int blocs;                  // la boucle, en blocs du son (0 : aucune, le son finit)
    uint32_t tete, boucle;      // en trames du sample
    uint32_t garde;             // la trame où commence le tour gardé, depuis le début de la note
    uint32_t depart;            // le bloc où tout se referme : la fin de la tête
    uint32_t total;             // les blocs à calculer
} plan_t;
static plan_t plans[SAMPLE_ZONES_MAX];

enum { ETAPE_SILENCE, ETAPE_PLAN, ETAPE_NOTE, ETAPE_BLOCS, ETAPE_RACCORDER, ETAPE_NIVEAU };
static int etape, attendues;
static uint32_t bloc;           // le prochain de la zone
static uint32_t faits, a_faire; // les blocs de tout le rendu
static uint32_t debut_ms;
static double puissance;        // la somme de celles des zones
static int crete;
static uint32_t place;          // l'échantillon où en est le gain
static int32_t gain_q15;

#ifdef ESSAI_HOTE
void (*rendu_espion)(int zone, uint32_t bloc, const int16_t *son);
bool rendu_sans_memoire;
#endif

// ---------------------------------------------------------------------------
// Les zones

// La prise lue en nuage, là où il se calcule.
static bool lu_en_nuage(const son_t *s)
{
    return labo_est_forte() && s->source == SOURCE_PRISE && type_lecture(s) == CLOUD_GRAINS;
}

bool rendu_se_rend(const son_t *s)
{
    return son_forme(s) == FORME_SAMPLE && (son_nb_pousses(s) || (lu_en_nuage(s) && prise_de(s)));
}

uint32_t rendu_poids(const son_t *s)
{
    // La loi de son_poids, qui pour une prise que rien ne pousse dit celui de la prise.
    son_t pousse = *s;
    son_ecrire(&pousse, R_TONE_ON, 1);
    return son_poids(&pousse);
}

int rendu_note_zone(const son_t *s, int zone)
{
    int bas = son_lire(s, R_EXPORT_LOW), haut = son_lire(s, R_EXPORT_HIGH), n = loi_zones(son_lire(s, R_EXPORT_ZONES));
    zone = borner(zone, 0, n - 1);
    // La zone couvre [a, b[ ; sa note est juste au-dessus de son milieu (de C1
    // à B1 : G1, comme sur les planches) : une zone se transpose plus
    // volontiers vers le bas, où rien ne replie.
    int a = bas + (haut + 1 - bas) * zone / n, b = bas + (haut + 1 - bas) * (zone + 1) / n;
    return borner(borner(a + (b - a) / 2 + 1, a, b - 1), bas, haut);
}

int rendu_derniere_zone(const son_t *s, int zone)
{
    int bas = son_lire(s, R_EXPORT_LOW), haut = son_lire(s, R_EXPORT_HIGH), n = loi_zones(son_lire(s, R_EXPORT_ZONES));
    zone = borner(zone, 0, n - 1);
    int b = bas + (haut + 1 - bas) * (zone + 1) / n;
    return borner(b - 1, bas, haut);
}

// ---------------------------------------------------------------------------
// Le plan d'une zone

static int blocs_de(double secondes)
{
    return (int)(secondes * FREQ_ECH / BLOC) + 1;
}

// La durée d'une enveloppe, en secondes (duree_env de synthe.c).
static double duree(int p)
{
    return 0.001 * pow(10000.0, p / 127.0);
}

// Une enveloppe posée, en blocs : l'attaque, la tenue, puis le déclin jusqu'à tant de
// décibels sous elles (il va à −60 dans sa durée).
static int enveloppe_posee(int attaque, int tenue, int declin, int maintien, int db)
{
    return blocs_de(duree(attaque) + (maintien < 127 ? (tenue ? duree(tenue) : 0) + duree(declin) * db / 60 : 0));
}

// Un LFO qui part avec la note, une fois entré (P_LFO_DEPART : lfo_entree de synthe.c).
static int lfo_pose(int depart)
{
    return depart > 1 ? blocs_de(duree(40 + depart * 87 / 127)) : 0;
}

// Le bloc à partir duquel une note tenue ne change plus que par ce qui tourne.
// Une hauteur que mène l'enveloppe s'attend jusqu'au bout : un centième de
// demi-ton de trop, et les tours ne sont plus les mêmes d'une boucle à l'autre.
static int note_posee(const son_t *s)
{
    const uint8_t *p = s->patch.p;
    int n = enveloppe_posee(p[P_AA], p[P_AT], p[P_AD], p[P_AS], 50);
    if (p[P_ENV_FILTRE] != 64 || (p[P_BRUIT] && p[P_BRUIT_ENV]) || (lu_en_nuage(s) && son_lire(s, R_CLOUD_ENV_POS) != 64))
    {
        int f = enveloppe_posee(p[P_FA], p[P_FT], p[P_FD], p[P_FS], 50);
        n = f > n ? f : n;
    }
    if (p[P_ENV_MOD] != 64)
    {
        int h = enveloppe_posee(p[P_HA], p[P_HT], p[P_HD], p[P_HS], 72);
        n = h > n ? h : n;
    }
    int un = lfo_pose(p[P_LFO_DEPART]), deux = lfo_pose(p[P_LFO2_DEPART]);
    n = un > n ? un : n;
    return deux > n ? deux : n;
}

// La queue des grains, en trames du son : le plus long qui puisse naître. (Le LFO
// l'allonge de deux octaves au plus.)
static uint32_t memoire_nuage(const son_t *s)
{
    if (!lu_en_nuage(s))
        return 0;
    double trames = grain_taille_dms(son_lire(s, R_CLOUD_SIZE)) * (double)FREQ_ECH / 10000;
    int lfo = son_lire(s, R_CLOUD_LFO_SIZE) - 64;
    if (lfo)
        trames *= pow(2.0, 2.0 * abs(lfo) / 63);
    return (uint32_t)trames + 1;
}

// Ce que l'enveloppe de modulation laisse à la hauteur une fois posée, en
// demi-tons (dans les modes où c'est elle qu'elle mène).
static double hauteur_posee(const son_t *s)
{
    const uint8_t *p = s->patch.p;
    if (p[P_MODE] != MODE_MIX && p[P_MODE] != MODE_ANNEAU)
        return 0;
    // Son maintien, sa courbe (env_lue), et ce qu'une note douce lui en laisse.
    const double e = p[P_HS] / 127.0, douce = p[P_VEL_HAUTEUR] * (127 - son_lire(s, R_PLAY_VELOCITY)) / 16129.0;
    return (p[P_ENV_MOD] - 64) * 195 / 256.0 * (e + (p[P_HC] - 64) / 64.0 * e * (1 - e)) * (1 - douce);
}

// La boucle la plus juste : chaque oscillateur y fait un nombre entier de tours
// (synthe_boucle), et s'écarte de sa note d'un demi-tour au plus. Sur 1 s, un
// Do1 en serait faux d'un quart de demi-ton : on raccourcit la boucle de quelques
// blocs, là où les tours de la note tombent juste. Rend sa longueur en blocs.
static int boucle_juste(const son_t *s, int note, int blocs)
{
    const uint8_t *p = s->patch.p;
    double tour1 = 440.0 * pow(2.0, (note - 69 + hauteur_posee(s)) / 12.0) * BLOC / FREQ_ECH;
    double rapport2 = pow(2.0, ((p[P_DEMITONS] - 24) + (p[P_DESACCORD] - 50) / 100.0) / 12.0);
    int m2 = p[P_MIX], m1 = 127 - m2;
    if (p[P_MODE] == MODE_FM || p[P_MODE] == MODE_ANNEAU)
        m1 = m2 = 127;
    else if (p[P_MODE] == MODE_SYNC)
        m1 = 127, m2 = 0;
    bool pile = son_lire(s, R_STACK_ON);
    struct { double tour, poids; } o[4] =
    {
        { tour1, p[P_FORME1] == FORME_BRUIT ? 0 : m1 / 127.0 },
        { tour1 * rapport2, p[P_FORME2] == FORME_BRUIT ? 0 : m2 / 127.0 },
        { tour1 / 2, p[P_SUB] / 127.0 },
        { tour1 / 2, pile ? son_lire(s, R_STACK_LOW_OCT) / 100.0 : 0 },
    };
    double bas = 0;
    for (int i = 0; i < 4; i++)
        if (o[i].poids > 0 && (bas == 0 || o[i].tour < bas))
            bas = o[i].tour;
    if (bas == 0)
        return blocs;
    // On cherche sur deux tours du plus grave, sans raccourcir de plus d'un
    // trente-deuxième.
    int large = (int)(2 / bas) + 1, meilleure = blocs;
    if (large > blocs / 32)
        large = blocs / 32;
    double mieux = 0;
    for (int d = 0; d <= large; d++)
    {
        double cout = d * d * 1e-4;
        for (int i = 0; i < 4; i++)
        {
            if (o[i].poids <= 0)
                continue;
            double tours = o[i].tour * (blocs - d), entier = floor(tours + 0.5);
            double centiemes = 1731.0 * (tours - (entier < 1 ? 1 : entier)) / tours;
            cout += o[i].poids * centiemes * centiemes;
        }
        if (d == 0 || cout < mieux)
        {
            mieux = cout;
            meilleure = blocs - d;
        }
    }
    return meilleure;
}

// Une voix qui lit une prise ne s'accorde pas : c'est la boucle du rendu qui en
// fait un nombre entier de tours, à la trame près. « tour » : un tour de la
// prise à cette note, en trames du sample. De min à max trames ; 0 : aucun tour
// entier n'y tient.
static uint32_t boucle_de_la_prise(double tour, uint32_t trames, uint32_t min, uint32_t max)
{
    // Une prise qui boucle court (une période, quelques-unes) : le nombre de
    // tours qui tombe le plus juste, sans aller loin.
    if (tour < trames / 64.0)
    {
        min = trames - trames / 32;
        max = trames;
    }
    uint32_t meilleure = 0;
    double mieux = 0;
    int n = (int)(max / tour);
    for (int essais = 0; n >= 1 && essais < 256; n--, essais++)
    {
        double exacte = n * tour;
        uint32_t t = (uint32_t)(exacte + 0.5);
        if (t < min)
            break;
        double reste = 2 * (exacte - t), loin = 10.0 * ((double)t - trames) / trames, cout = reste * reste + loin * loin;
        if (!meilleure || cout < mieux)
        {
            mieux = cout;
            meilleure = t;
        }
    }
    return meilleure;
}

// L'avance d'une voix dans la prise à cette note, par trame du son, telle que le
// synthé la calcule (Q16) : sur 4 s, un arrondi différent décalerait la fin de
// deux trames.
static uint32_t pas_de_la_prise(int note)
{
    son_t nu;
    int16_t bloc_perdu[2 * BLOC];
    uint32_t pas = 65536;
    son_init(&nu);
    synthe_silence();
    synthe_decaler(PISTE_LABO, NULL);
    synthe_patch(PISTE_LABO, &nu.patch);
    synthe_pile(PISTE_LABO, NULL);
    synthe_note_on(PISTE_LABO, note, 100);
    synthe_bloc(bloc_perdu);
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && S.voix[i].pas)
            pas = S.voix[i].pas;
    synthe_silence();
    return pas;
}

// Les trames d'une zone, tête et boucle : celles de rendu_poids.
static uint32_t trames_de(const son_t *s)
{
    int octets_trame = (son_lire(s, R_EXPORT_STEREO) ? 2 : 1) * 2;
    return rendu_poids(s) / (uint32_t)(loi_zones(son_lire(s, R_EXPORT_ZONES)) * octets_trame);
}

// « prise » : le sample que lisent les voix, NULL pour des oscillateurs.
// « estime » : à quelques blocs près, sans rien chercher ni toucher au synthé.
static void planifier(const son_t *s, int zone, const sample_t *prise, bool estime, plan_t *p)
{
    const int trames_bloc = son_lire(s, R_EXPORT_RATE) ? BLOC : BLOC / 2;
    const uint32_t trames = trames_de(s);
    memset(p, 0, sizeof(*p));
    p->note = rendu_note_zone(s, zone);

    double tour = 0, tete_prise = 0;    // de la prise, à cette note : en trames du sample, en blocs
    bool finit = s->patch.p[P_AS] == 0;
    const bool nuage = prise && lu_en_nuage(s);
    if (prise && !nuage)
    {
        const sample_zone_t *z = &prise->zones[sample_zone_de(prise, p->note)];
        double pas = pas_de_la_prise(p->note) / 65536.0 * pow(2.0, hauteur_posee(s) / 12.0);
        tour = z->boucle / pas * trames_bloc / BLOC;
        tete_prise = z->tete / pas / BLOC;
        finit |= !z->boucle;
    }
    if (finit)
    {
        p->tete = trames;
    }
    else
    {
        const int blocs = (int)(TRAMES_MS(loi_boucle_ms(son_lire(s, R_EXPORT_LOOP))) / BLOC);
        uint32_t boucle = (uint32_t)(blocs * trames_bloc), tours = 0;
        if (prise && !nuage)    // la tête garde au moins la moitié de ce qu'EXPORT lui donne
            tours = boucle_de_la_prise(tour, boucle, boucle / 2, boucle + (trames - boucle) / 2);
        p->boucle = tours ? tours
                          : (uint32_t)((prise || estime ? blocs : boucle_juste(s, p->note, blocs)) * trames_bloc);
        // Ce qui tourne lentement (MOTION, CHORUS, le LFO) se referme au bloc le
        // plus proche : une fraction de millième de tour, qui ne s'entend pas.
        p->blocs = (int)((p->boucle + (uint32_t)trames_bloc / 2) / (uint32_t)trames_bloc);
        p->tete = trames - p->boucle;
        p->depart = p->tete / (uint32_t)trames_bloc;

        // Combien de tours avant le bon : que la note soit posée, puis que les
        // effets aient oublié ce qui précède, et au moins le temps du fondu. Si
        // l'enveloppe mène la hauteur, un tour entier de plus, une fois posée :
        // les oscillateurs s'accordent au début de chacun.
        int pose = note_posee(s), attente = (int)((labo_rendu_memoire(s) + memoire_nuage(s)) / BLOC) + 1;
        pose = tete_prise > pose ? (int)tete_prise + 1 : pose;
        pose = pose > (int)p->depart ? pose - (int)p->depart : 0;
        attente = attente < FONDU_MAX / trames_bloc ? FONDU_MAX / trames_bloc : attente;
        int avant = (pose + attente + p->blocs - 1) / p->blocs;
        // Un nuage ne revient jamais au même : son premier tour vaut les autres,
        // dès que tout est posé, et la tête y mène d'elle-même.
        if (nuage && note_posee(s) + attente <= (int)p->depart)
            avant = 0;
        int accordes = (pose + p->blocs - 1) / p->blocs + 1;
        if (s->patch.p[P_ENV_MOD] != 64 && pose && !nuage && avant < accordes)
            avant = accordes;
        p->garde = p->tete + p->boucle * (uint32_t)avant;
    }
    uint32_t fin = p->blocs ? p->garde + p->boucle : trames;
    // À demi-fréquence, le filtre rend une trame neuf trames plus tard.
    p->total = trames_bloc == BLOC ? (fin + BLOC - 1) / BLOC : (fin + 9 + BLOC / 2 - 1) / (BLOC / 2) + 1;
}

// ---------------------------------------------------------------------------
// Du son qui sort au sample : ses voies, sa fréquence

// À 16 kHz, un filtre demi-bande (celui du calcul fin du synthé, T_DECIM :
// −80 dB au-delà de 9 kHz), puis une trame sur deux. La lecture interpole entre
// deux trames, ce qui émousse les aigus (−1,3 dB à 4 kHz, −3 à 6) : le filtre
// les relève d'autant, à un demi-décibel près jusqu'à 5 kHz.
#define RELEVE 0.09
#define FILTRE_L 49             // de part et d'autre du centre
#define FILTRE_AVANT 98         // ce qu'il garde des blocs d'avant
static int16_t f_centre, f_deux, f_impairs[(FILTRE_L + 1) / 2];
static int16_t passe[2][FILTRE_AVANT + BLOC];

static void filtre_init(void)
{
    // T_DECIM suivi de { −r, 0, 1 + 2 r, 0, −r } : il garde ses zéros, sauf deux.
    #define H(d) ((d) < -DECIM_M || (d) > DECIM_M ? 0.0 : T_DECIM[DECIM_M + (d)] / 2.0)
    #define G(d) ((1 + 2 * RELEVE) * H(d) - RELEVE * (H((d) - 2) + H((d) + 2)))
    f_centre = (int16_t)lround(G(0));
    f_deux = (int16_t)lround(G(2));
    for (int i = 0; i < (FILTRE_L + 1) / 2; i++)
        f_impairs[i] = (int16_t)lround(G(2 * i + 1));
    #undef G
    #undef H
}

// Les BLOC/2 trames que ce bloc achève ; x : le bloc de cette voie, après ce
// que le filtre gardait.
static EN_ARM void filtrer_moitie(const int16_t *x, int16_t *y, int pas)
{
    const int32_t centre = f_centre, deux = f_deux;
    for (int i = 0; i < BLOC / 2; i++)
    {
        const int16_t *c = x + 50 + 2 * i, *g = c - 1, *d = c + 1;
        int32_t s = (1 << 14) + c[0] * centre + (c[-2] + c[2]) * deux;
        for (int k = 0; k < (FILTRE_L + 1) / 2; k++, g -= 2, d += 2)
            s += (*g + *d) * f_impairs[k];
        s >>= 15;
        *y = (int16_t)(s > 32767 ? 32767 : s < -32768 ? -32768 : s);
        y += pas;
    }
}

// La part de ces nb trames (la première est la trame n de la note) qui tombe
// dans [de, a[, rangée à partir de dest.
static void ranger(const int16_t *x, int32_t n, int nb, uint32_t de, uint32_t a, int16_t *dest)
{
    int32_t debut = n < (int32_t)de ? (int32_t)de : n, fin = n + nb > (int32_t)a ? (int32_t)a : n + nb;
    if (debut < fin)
        memcpy(dest + (uint32_t)(debut - (int32_t)de) * voies, x + (debut - n) * voies,
               (size_t)((fin - debut) * voies) * sizeof(int16_t));
}

// L'échelle des barres : du son qui sort à ce qu'en gardera le sample, sur 256.
static int32_t echelle_barres;

static void montrer(const plan_t *p, const int16_t *x, int32_t n, int nb)
{
    uint32_t trames = p->tete + p->boucle, ici = (uint32_t)(n < 0 ? 0 : n);
    if (p->blocs && ici >= p->garde)
        ici -= p->garde - p->tete;
    else if (p->blocs && ici >= p->tete)
        ici = p->tete + (ici - p->tete) % p->boucle;    // les tours d'avant se voient aussi, l'un sur l'autre
    if (ici >= trames)
        return;
    int32_t c = 0;
    for (int i = 0; i < nb * voies; i++)
    {
        int32_t v = x[i] < 0 ? -x[i] : x[i];
        c = v > c ? v : c;
    }
    c = (c * echelle_barres) >> 15;
    uint8_t *b = &barres[ici * RENDU_BARRES / trames];
    if (c > *b)
        *b = (uint8_t)(c > 255 ? 255 : c);
}

static int16_t *zone_ech(int z)
{
    return memoire + (uint32_t)z * (plans[z].tete + plans[z].boucle) * (uint32_t)voies;
}

static int16_t *avant_boucle(void)
{
    return memoire + rendu_poids(&rendu_son) / sizeof(int16_t);
}

static void recevoir(const plan_t *p, const int16_t *son)
{
    int16_t x[2 * BLOC];
    int32_t n;
    if (par_bloc == BLOC)
    {
        n = (int32_t)(bloc * BLOC);
        for (int i = 0; i < BLOC && voies == 1; i++)
            x[i] = (int16_t)((son[2 * i] + son[2 * i + 1]) >> 1);
        if (voies == 2)
            memcpy(x, son, sizeof(x));
    }
    else
    {
        n = (int32_t)(bloc * (BLOC / 2)) - 24;
        for (int v = 0; v < voies; v++)
        {
            memmove(passe[v], passe[v] + BLOC, FILTRE_AVANT * sizeof(int16_t));
            for (int i = 0; i < BLOC; i++)
                passe[v][FILTRE_AVANT + i] = voies == 1 ? (int16_t)((son[2 * i] + son[2 * i + 1]) >> 1) : son[2 * i + v];
            filtrer_moitie(passe[v], x + v, voies);
        }
    }
    int16_t *ech = zone_ech(R.zone);
    ranger(x, n, par_bloc, 0, p->tete, ech);
    if (p->blocs)
    {
        ranger(x, n, par_bloc, p->garde - FONDU_MAX, p->garde, avant_boucle());
        ranger(x, n, par_bloc, p->garde, p->garde + p->boucle, ech + p->tete * (uint32_t)voies);
    }
    montrer(p, x, n, par_bloc);
}

// ---------------------------------------------------------------------------
// Les coutures

// À quel point deux suites de n échantillons sont la même : 1, la même ; 0,
// rien de commun. « fermees » : ce qui les sépare ne s'entend pas (−42 dB, ou
// l'arrondi de ce qui sort du Lab).
static EN_ARM void comparer(const int16_t *a, const int16_t *b, uint32_t n, uint64_t *ecart, uint64_t *energie)
{
    uint64_t e = 0, t = 0;
    for (uint32_t i = 0; i < n; i++)
    {
        int32_t x = a[i], y = b[i], d = x - y;
        d = d > 46340 ? 46340 : d < -46340 ? -46340 : d;
        e += (uint32_t)(d * d);
        t += (uint32_t)(x * x) + (uint32_t)(y * y);
    }
    *ecart = e;
    *energie = t / 2;
}

static float ressemblance(const int16_t *a, const int16_t *b, uint32_t n, bool *fermees)
{
    uint64_t ecart, energie;
    comparer(a, b, n, &ecart, &energie);
    *fermees = ecart <= 4u * (uint64_t)n || ecart <= energie >> 14;
    if (!ecart || !energie)
        return 1;
    float r = 1 - (float)ecart / (2 * (float)energie);
    return r < 0 ? 0 : r;
}

// Les gains du fondu à sa part t (0 à 1), sur 16 384 : une somme de 1 pour deux
// sons pareils, à puissance égale pour deux sons qui n'ont rien en commun.
static void gains(float t, float r, int32_t *ga, int32_t *gb)
{
    float a = 1 - t, m = 16384 / sqrtf(a * a + t * t + 2 * a * t * r);
    *ga = (int32_t)(a * m + 0.5f);
    *gb = (int32_t)(t * m + 0.5f);
}

// Les n trames de a (un multiple de 16) se fondent dans celles de b, qui a la
// dernière à lui seul.
static EN_ARM void fondre(int16_t *a, const int16_t *b, uint32_t n, float r)
{
    int32_t ga, gb, sa, sb;
    gains(1.0f / n, r, &ga, &gb);
    for (uint32_t i = 0; i < n; i += 16)
    {
        // Un gain toutes les seize trames, une droite entre deux.
        gains(i + 17 > n ? 1.0f : (float)(i + 17) / n, r, &sa, &sb);
        int32_t pa = ga * 16, pb = gb * 16;
        for (int j = 0; j < 16; j++, pa += sa - ga, pb += sb - gb)
            for (int v = voies; v; v--, a++, b++)
                *a = (int16_t)borner((*a * (pa >> 5) + *b * (pb >> 5) + 4096) >> 13, -32767, 32767);
        ga = sa;
        gb = sb;
    }
    memcpy(a - voies, b - voies, (size_t)voies * sizeof(int16_t));
}

static uint32_t plus_petit(uint32_t a, uint32_t b)
{
    return a < b ? a : b;
}

// La fin de a se fond dans celle de b, et mène ainsi à ce qui suit b. Déjà le
// même son : un fondu court, qui ne s'entend pas ; sinon, le plus long permis.
// Rend vrai si les deux étaient pareils.
static bool mener(int16_t *a, uint32_t trames_a, const int16_t *b, uint32_t trames_b, uint32_t long_max)
{
    bool fermees;
    uint32_t n = plus_petit(COMPARE, plus_petit(trames_a, trames_b));
    float r = ressemblance(a + (trames_a - n) * (uint32_t)voies, b + (trames_b - n) * (uint32_t)voies,
                           n * (uint32_t)voies, &fermees);
    n = (r > 0.98f ? plus_petit(FONDU_COURT, long_max) : long_max) & ~15u;
    if (!n)
        return fermees;                 // moins de seize trames : pas de quoi fondre
    fondre(a + (trames_a - n) * (uint32_t)voies, b + (trames_b - n) * (uint32_t)voies, n, r);
    return fermees;
}

static void raccorder_zone(const plan_t *p)
{
    int16_t *ech = zone_ech(R.zone), *boucle = ech + p->tete * (uint32_t)voies;
    if (!p->blocs)
    {
        // Le son finit : s'il sonne encore, il s'éteint dans le dernier huitième
        // (un quart de seconde au plus).
        uint32_t n = plus_petit(p->tete / 8, (uint32_t)par_bloc * 256);
        int16_t *x = ech + (p->tete - n) * (uint32_t)voies;
        const uint32_t pas = (1u << 30) / n;
        for (uint32_t i = 0, g = pas * (n - 1); i < n; i++, g -= pas)
            for (int v = 0; v < voies; v++, x++)
                *x = (int16_t)((*x * (int32_t)(g >> 15)) / 32768);
        return;
    }
    // La boucle : sa fin mène à ce qui précédait son début, au tour d'avant.
    if (!mener(boucle, p->boucle, avant_boucle(), FONDU_MAX, FONDU_MAX))
        couture_finie = COUTURE_FONDUE;
    // La tête : pareil. Ce qui précède le début de la boucle est maintenant sa
    // propre fin, aussi loin qu'on veut : une tête finie avant que le son soit
    // posé (une attaque lente, une réverbe qui se remplit) y va sans marche.
    mener(ech, p->tete, boucle, p->boucle,
          plus_petit(plus_petit(p->tete / 2, p->boucle / 2), (uint32_t)par_bloc * 512));
}

// Là où deux bouts se raccordent le mieux, quand rien ne les accorde (un nuage,
// une prise étalée). Une note tenue y est à une phase quelconque : fondre deux
// phases contraires la creuserait. « fin » : les n trames qui finissent la boucle ;
// « avant » : les n qui précèdent son début, et la suite. Rend de combien avancer
// ce début, de 0 à maxi trames.
#define CALAGE_MS 20
static float parente(const int16_t *a, const int16_t *b, uint32_t n, uint32_t saut)
{
    float ab = 0, aa = 1, bb = 1;
    for (uint32_t i = 0; i < n; i += saut)
        for (int v = 0; v < voies; v++)
        {
            float x = a[i * (uint32_t)voies + (uint32_t)v], y = b[i * (uint32_t)voies + (uint32_t)v];
            ab += x * y;
            aa += x * x;
            bb += y * y;
        }
    return ab / sqrtf(aa * bb);
}

static uint32_t caler(const int16_t *fin, const int16_t *avant, uint32_t n, uint32_t maxi)
{
    uint32_t choix = 0;
    float mieux = -2;
    for (uint32_t d = 0; d <= maxi; d += 4)
    {
        // À ressemblance égale, le plus près.
        float r = parente(fin, avant + d * (uint32_t)voies, n, 4) - 0.01f * (float)d / (float)(maxi + 1);
        if (r > mieux)
        {
            mieux = r;
            choix = d;
        }
    }
    uint32_t de = choix > 3 ? choix - 3 : 0, a = plus_petit(choix + 3, maxi);
    mieux = -2;
    for (uint32_t d = de; d <= a; d++)
    {
        float r = parente(fin, avant + d * (uint32_t)voies, n, 1);
        if (r > mieux)
        {
            mieux = r;
            choix = d;
        }
    }
    return choix;
}

int rendu_refermer(int16_t *ech, int canaux, uint32_t frequence, uint32_t *tete, uint32_t *boucle)
{
    if (!*boucle)
        return COUTURE_AUCUNE;
    voies = canaux;
    const uint32_t total = *tete + *boucle;
    const uint32_t maxi = plus_petit(frequence * CALAGE_MS / 1000, *boucle / 4);
    const uint32_t n = plus_petit(plus_petit(COMPARE, *boucle / 2), *tete + maxi);
    if (n < 16)
        return COUTURE_FONDUE;          // quelques trames : rien à y raccorder
    const uint32_t mini = n > *tete ? n - *tete : 0;      // il faut de quoi comparer avant elle
    const uint32_t d = mini + caler(ech + (total - n) * (uint32_t)voies, ech + (*tete + mini - n) * (uint32_t)voies, n,
                                    maxi - mini);
    *tete += d;
    *boucle -= d;
    return mener(ech, total, ech, *tete, plus_petit(plus_petit(FONDU_MAX, *tete), *boucle / 2)) ? COUTURE_FERMEE
                                                                                              : COUTURE_FONDUE;
}

// Une zone lue en nuage : sa boucle est le premier tour, ou un tour d'après si le
// son n'était pas posé, où la tête mène alors par un fondu. (La tête prend ce que la
// boucle perd au calage.)
static void raccorder_nuage(plan_t *p)
{
    int16_t *ech = zone_ech(R.zone);
    if (p->garde != p->tete)
        mener(ech, p->tete, avant_boucle(), FONDU_MAX, plus_petit(p->tete / 2, FONDU_MAX));
    if (rendu_refermer(ech, voies, sample.frequence, &p->tete, &p->boucle) == COUTURE_FONDUE)
        couture_finie = COUTURE_FONDUE;
}

// ---------------------------------------------------------------------------
// Le niveau

// La puissance d'une zone : la moyenne des carrés sur ses 100 ms les plus
// fortes (quatre quarts qui se suivent). La crête, au passage.
static EN_ARM void puissance_quart(const int16_t *x, uint32_t n, uint64_t *somme, int *haut)
{
    uint64_t s = 0;
    int32_t c = *haut;
    for (uint32_t i = 0; i < n; i++)
    {
        int32_t v = x[i];
        s += (uint32_t)(v * v);
        v = v < 0 ? -v : v;
        c = v > c ? v : c;
    }
    *somme = s;
    *haut = c;
}

static void mesurer_zone(const plan_t *p)
{
    const uint32_t quart = sample.frequence / 40u * (uint32_t)voies;
    uint32_t reste = (p->tete + p->boucle) * (uint32_t)voies;
    const int16_t *x = zone_ech(R.zone);
    uint64_t q[4] = { 0, 0, 0, 0 }, mieux = 0;
    for (int k = 0; reste; k++)
    {
        uint32_t n = plus_petit(quart, reste);
        puissance_quart(x, n, &q[k & 3], &crete);
        uint64_t s = q[0] + q[1] + q[2] + q[3];
        mieux = s > mieux ? s : mieux;
        x += n;
        reste -= n;
    }
    puissance += (double)mieux / (4.0 * quart);
}

// Ce que le synthé fait d'une voix qui vaut 1, à un volume et une vélocité :
// l'enveloppe pleine, le pano au centre, le volume général du Lab (100).
static double sortie_de(const patch_t *p, int volume, int velocite)
{
    double v = volume * volume * 2 / 32768.0, vel = (32767 - (((127 - velocite) * p->p[P_VELOCITE]) << 1)) / 32768.0;
    return v * vel * 200 / 512;
}

// Le patch du sample : neutre (celui d'INIT), sauf ce que le sample n'a pas.
static void neutre(const patch_t *s, int volume, patch_t *p)
{
    static const uint8_t GARDES[] = { P_PAN, P_ECHO, P_GLISSE, P_JEU, P_AR, P_VELOCITE };
    son_t init;
    son_init(&init);
    *p = init.patch;
    for (size_t i = 0; i < sizeof(GARDES); i++)
        p->p[GARDES[i]] = s->p[GARDES[i]];
    p->p[P_VOLUME] = (uint8_t)volume;
    p->p[P_SUIVI] = 0;          // INIT en a : il fermerait le filtre sous le Do3
}

static bool niveau_auto(const son_t *s)
{
    return son_lire(s, R_TONE_ON) && son_lire(s, R_TONE_LEVEL) == TONE_AUTO;
}

static void choisir_niveau(void)
{
    const patch_t *p = &rendu_son.patch;
    const int vel = son_lire(&rendu_son, R_PLAY_VELOCITY);
    // Le sample qui, au volume du son, redonne ce qui sortait du Lab.
    double tel_quel = 1 / sortie_de(p, joue.patch.p[P_VOLUME], vel), gain = 1;
    int volume = p->p[P_VOLUME];
    if (niveau_auto(&rendu_son) && volume && puissance > 0)
    {
        // Comme les sons d'usine se mesurent : joué à la vélocité 100.
        double niveau = sqrt(puissance / R.nb_zones) * tel_quel * sortie_de(p, volume, 100);
        gain = RENDU_NIVEAU_USINE / niveau;
        gain = gain > GAIN_MAX ? GAIN_MAX : gain;
    }
    // Les crêtes tiennent dans 16 bits : au besoin, le patch monte son volume et
    // le sample baisse d'autant ; au bout de sa course, le son est moins fort.
    double haut = crete * tel_quel * gain / 32600;
    int v = volume;
    if (volume)
        while (v < 127 && haut * volume * volume > v * v)
            v++;
    double tient = volume ? haut * volume * volume / (v * v) : haut;
    if (tient > 1)
        gain /= tient;
    double total = tel_quel * gain * (volume ? (double)(volume * volume) / (v * v) : 1);
    gain_q15 = total > 32600 ? 32600 * 32768 : (int32_t)(total * 32768 + 0.5);     // au-delà : rien que des zéros
    gain_fini = (int)(gain * 4096 + 0.5);
    neutre(p, v, &patch_fini);
}

static EN_ARM void appliquer(int16_t *x, uint32_t n, int32_t gain)
{
    for (uint32_t i = 0; i < n; i++)
        x[i] = (int16_t)((x[i] * gain + (1 << 14)) >> 15);
}

// ---------------------------------------------------------------------------
// Le rendu

const uint8_t *rendu_barres(void)
{
    return barres;
}

const rendu_t *rendu(void)
{
    return &R;
}

const sample_t *rendu_sample(void)
{
    return R.etat == RENDU_FINI ? &sample : NULL;
}

const patch_t *rendu_patch(void)
{
    // Celui d'un outil va avec le patch du son, tel qu'il est maintenant.
    return R.etat != RENDU_FINI ? NULL : brut ? &son()->patch : &patch_fini;
}

int rendu_couture(void)
{
    return couture_finie;
}

int rendu_gain(void)
{
    return R.etat == RENDU_FINI ? gain_fini : 4096;
}

int rendu_lfo(const son_t *s)
{
    const uint8_t *p = s->patch.p;
    if (!(p[P_LFO_HAUTEUR] | p[P_LFO_FILTRE] | p[P_LFO_LARGEUR] | p[P_TREMOLO]) || p[P_LFO_TEMPO])
        return 1000;        // (calé au tempo, d'un projet : son écart ne se dit pas)
    // La loi de T_LFO (synthe.c) : 0,05 à 20 Hz.
    double pas = 0.05 * pow(400.0, p[P_LFO_VITESSE] / 127.0) * BLOC / FREQ_ECH * 4294967296.0;
    int blocs = (int)(TRAMES_MS(loi_boucle_ms(son_lire(s, R_EXPORT_LOOP))) / BLOC);
    return (int)((uint64_t)boucle_tour((uint32_t)pas, blocs) * 1000 / (uint32_t)pas);
}

int rendu_duree_s(const son_t *s)
{
    // Ce que coûte un bloc, en millièmes du temps qu'il dure (le compte de L01,
    // L03 et L05) : chaque voix, le mélange et la sortie, les effets ; le filtre
    // de 16 kHz (400 cycles par trame et par voie), ou ce que coûte ranger.
    int voix = son_lire(s, R_STACK_ON) ? son_lire(s, R_STACK_VOICES) + (son_lire(s, R_STACK_LOW_OCT) > 0)
                                             + (son_lire(s, R_STACK_HIGH_OCT) > 0)
                                       : s->patch.p[P_UNISSON] + 1;
    int cout = 42 * voix + 90 + (son_lire(s, R_EXPORT_RATE) ? 30 : son_lire(s, R_EXPORT_STEREO) ? 210 : 110);
    cout += son_lire(s, R_CHORUS_ON) ? 75 : 0;
    cout += son_lire(s, R_SPACE_ON) ? 170 : 0;
    cout += son_lire(s, R_TONE_ON) ? 70 : 0;
    double blocs = 0;
    int n = loi_zones(son_lire(s, R_EXPORT_ZONES));
    for (int z = 0; z < n; z++)
    {
        plan_t p;
        planifier(s, z, NULL, true, &p);
        blocs += p.total;
    }
    // L'écran prend un cinquième du temps.
    double secondes = blocs * BLOC * TOPS_PAR_TRAME / HORLOGE_BUS * cout / 800;
    // Une machine forte : vu dans le simulateur de l'iPhone, huit fois moins au
    // moins (pas mesuré sur l'iPhone ; reste_s corrige en rendant).
    if (labo_est_forte())
        secondes /= 8;
    return (int)secondes + 1;
}

// Le synthé ne lit plus rien de ce sample ; sa mémoire est rendue.
static void liberer(void)
{
    const sample_t *lu = &S.pistes[PISTE_LABO].sample;
    if (memoire && lu->nb_zones && lu->zones[0].ech == memoire)
    {
        labo_sample(NULL);
        labo_son(son());
    }
    free(memoire);
    memoire = NULL;
    brut = false;
    memset(&sample, 0, sizeof(sample));
    memset(barres, 0, sizeof(barres));
}

// Le direct revient.
static void finir(int etat)
{
    labo_rendu_rendre();
    labo_muet(false);
    if (etat != RENDU_FINI)
    {
        liberer();
        memset(&R, 0, sizeof(R));
    }
    R.etat = (uint8_t)etat;
}

static int16_t *reserver(size_t octets)
{
#ifdef ESSAI_HOTE
    if (rendu_sans_memoire)
        return NULL;
#endif
    return malloc(octets);
}

bool rendu_de(const son_t *s)
{
    if (R.etat != RENDU_FINI || s->source != rendu_son.source || s->prise_trames != rendu_son.prise_trames
        || (s->source == SOURCE_PRISE && prise_version() != prise_rendue))
        return false;
    if (brut)
    {
        // La prise, sa coupe et sa lecture ; le patch reste au son, et le nuage
        // n'est pas dedans.
        if (son_nb_pousses(s) || son_lire(s, R_CLOUD_MODE) != son_lire(&rendu_son, R_CLOUD_MODE))
            return false;
        for (int id = R_REC_START; id <= R_TAKES_LAYOUT; id++)
            if (reglage_de_rec(id) && !reglage_du_nuage(id) && son_lire(s, id) != son_lire(&rendu_son, id))
                return false;
        return true;
    }
    if (memcmp(s->patch.p, rendu_son.patch.p, NB_PARAMS)
        || (lu_en_nuage(s) && son_lire(s, R_CLOUD_BLEND) && second.version != second.rendue))
        return false;
    for (int id = NB_PARAMS; id < R_MICRO_LENGTH; id++)
    {
        bool de_play = reglage_de_play(id) && id != R_PLAY_VELOCITY;
        if (!de_play && son_lire(s, id) != son_lire(&rendu_son, id))
            return false;
    }
    return true;
}

uint32_t rendu_poids_max(void)
{
    return labo_est_forte() ? SAMPLES_MAX_FORTE : SAMPLES_MAX;
}

uint32_t rendu_poids_projet(void)
{
    return labo_est_forte() ? SAMPLES_OCTETS_FORTE : SAMPLES_OCTETS_DS;
}

bool rendu_commencer(const son_t *s)
{
    // X tenu : la prise gardée peut être celle du départ.
    if (R.etat == RENDU_EN_COURS || historique_ecoute_depart() || !rendu_se_rend(s) || rendu_poids(s) > rendu_poids_max())
        return false;
    son_t demande = *s;         // s peut être ce que liberer() va remettre
    liberer();
    memset(&R, 0, sizeof(R));
    labo_gain_auto(4096);
    voies = son_lire(&demande, R_EXPORT_STEREO) ? 2 : 1;
    memoire = reserver(rendu_poids(&demande) + (size_t)(FONDU_MAX * voies) * sizeof(int16_t));
    if (!memoire)
        return false;
    rendu_son = joue = demande;
    prise_rendue = prise_version();
    second.rendue = second.version;
    joue.patch.p[P_PAN] = 64;
    joue.patch.p[P_ECHO] = joue.patch.p[P_GLISSE] = joue.patch.p[P_JEU] = 0;
    // TONE sature selon le niveau : le son y entre au sien. Sans lui, un volume
    // très bas ne ferait que perdre des bits.
    int volume = joue.patch.p[P_VOLUME];
    if (volume < VOLUME_MIN && (!volume || !son_lire(&joue, R_TONE_ON)))
        joue.patch.p[P_VOLUME] = VOLUME_MIN;

    sample.frequence = son_lire(s, R_EXPORT_RATE) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
    sample.canaux = (uint8_t)voies;
    par_bloc = sample.frequence == SAMPLE_FREQ_PLEINE ? BLOC : BLOC / 2;
    filtre_init();
    int vel = son_lire(&joue, R_PLAY_VELOCITY);
    echelle_barres = (int32_t)(borner((int)(256 / sortie_de(&joue.patch, joue.patch.p[P_VOLUME], vel)), 1, 65535));

    labo_muet(true);
    R.etat = RENDU_EN_COURS;
    R.nb_zones = (uint8_t)loi_zones(son_lire(&joue, R_EXPORT_ZONES));
    R.note = (uint8_t)rendu_note_zone(&joue, 0);
    R.reste_s = (uint16_t)rendu_duree_s(&joue);
    faits = a_faire = 0;
    puissance = 0;
    crete = 0;
    etape = ETAPE_SILENCE;
    attendues = 0;
    return true;
}

// Un pas : un bloc, une couture, un morceau du gain. Rend faux quand il vaut
// mieux laisser l'écran passer.
static bool avancer(void)
{
    const plan_t *p = &plans[R.zone];
    switch (etape)
    {
        case ETAPE_SILENCE:
            if (++attendues < IMAGES_SILENCE)
                return false;
            labo_rendu_prendre(&joue);
            etape = ETAPE_PLAN;
            return false;

        case ETAPE_PLAN:
        {
            const sample_t *prise = &S.pistes[PISTE_LABO].sample;
            for (int z = 0; z < R.nb_zones; z++)
            {
                planifier(&joue, z, prise->nb_zones ? prise : NULL, false, &plans[z]);
                a_faire += plans[z].total;
            }
            couture_finie = plans[0].blocs ? COUTURE_FERMEE : COUTURE_AUCUNE;
            debut_ms = horloge_ms();
            etape = ETAPE_NOTE;
            return false;
        }

        case ETAPE_NOTE:
            memset(barres, 0, sizeof(barres));
            memset(passe, 0, sizeof(passe));
            bloc = 0;
            labo_rendu_note(&joue, p->blocs, p->note, son_lire(&joue, R_PLAY_VELOCITY));
            etape = ETAPE_BLOCS;
            return true;

        case ETAPE_BLOCS:
        {
            int16_t son[2 * BLOC] __attribute__((aligned(4)));
            if (p->blocs && bloc == p->depart)
                labo_rendu_fermer(p->blocs);
            labo_rendu_bloc(son);
#ifdef ESSAI_HOTE
            if (rendu_espion)
                rendu_espion(R.zone, bloc, son);
#endif
            recevoir(p, son);
            faits++;
            if (++bloc >= p->total)
                etape = ETAPE_RACCORDER;
            return true;
        }

        case ETAPE_RACCORDER:
        {
            if (p->blocs && lu_en_nuage(&joue))
                raccorder_nuage(&plans[R.zone]);
            else
                raccorder_zone(p);
            mesurer_zone(p);
            sample_zone_t *z = &sample.zones[R.zone];
            z->ech = zone_ech(R.zone);
            z->tete = p->tete;
            z->boucle = p->boucle;
            z->racine = (uint8_t)p->note;
            z->derniere = (uint8_t)rendu_derniere_zone(&rendu_son, R.zone);
            sample.nb_zones = (uint8_t)(R.zone + 1);
            if (R.zone + 1 < R.nb_zones)
            {
                R.note = (uint8_t)plans[++R.zone].note;
                etape = ETAPE_NOTE;
            }
            else
            {
                choisir_niveau();
                place = 0;
                etape = ETAPE_NIVEAU;
            }
            return false;
        }

        default:
        {
            uint32_t total = sample_octets(&sample) / sizeof(int16_t), n = plus_petit(8192, total - place);
            appliquer(memoire + place, n, gain_q15);
            place += n;
            if (place < total)
                return true;
            R.pour_mille = 1000;
            R.reste_s = 0;
            R.octets = sample_octets(&sample);
            finir(RENDU_FINI);
            if (niveau_auto(&rendu_son))
                labo_gain_auto(gain_fini);
            return false;
        }
    }
}

void rendu_avancer(void)
{
    if (R.etat != RENDU_EN_COURS)
        return;
    const uint32_t t0 = horloge_tops(), tranche = horloge_frequence() / 1000 * TRANCHE_MS;
    const int blocs = labo_est_forte() ? TRANCHE_BLOCS_FORTE : TRANCHE_BLOCS;
    for (int i = 0; i < blocs && avancer() && horloge_tops() - t0 < tranche; i++)
        ;
    if (R.etat != RENDU_EN_COURS || !faits)
        return;
    R.pour_mille = (uint16_t)(faits * (uint64_t)990 / a_faire);
    // Une seconde de calcul au moins, pour que l'allure en dise quelque chose.
    uint32_t passe_ms = horloge_ms() - debut_ms;
    if (passe_ms >= 1000 || faits > a_faire / 8)
        R.reste_s = (uint16_t)((uint64_t)passe_ms * (a_faire - faits) / faits / 1000 + 1);
}

void rendu_annuler(void)
{
    if (R.etat == RENDU_EN_COURS)
        finir(RENDU_ANNULE);
}

void rendu_oublier(void)
{
    if (R.etat == RENDU_EN_COURS)
    {
        finir(RENDU_REPOS);
        return;
    }
    if (R.etat == RENDU_FINI)
        labo_gain_auto(4096);
    liberer();
    memset(&R, 0, sizeof(R));
}

// ---------------------------------------------------------------------------
// Le rendu d'un outil, et le second son (la page CLOUD)

bool rendu_adopter(const son_t *s, const sample_t *a, int couture)
{
    if (R.etat == RENDU_EN_COURS || !sample_valide(a) || sample_octets(a) > rendu_poids_max() || !prise_de(s)
        || son_nb_pousses(s) || (a->cycle && son_lire(s, R_CLOUD_MODE) != CLOUD_TABLE))
        return false;
    const son_t demande = *s;
    const sample_t neuf = *a;
    rendu_oublier();
    sample = neuf;
    memoire = (int16_t *)neuf.zones[0].ech;
    rendu_son = demande;
    prise_rendue = prise_version();
    second.rendue = second.version;
    brut = true;
    couture_finie = couture;
    gain_fini = 4096;
    R.nb_zones = sample.nb_zones;
    R.note = sample.zones[0].racine;
    R.pour_mille = 1000;
    R.octets = sample_octets(&sample);
    R.etat = RENDU_FINI;
    return true;
}

void rendu_jouer_table(void)
{
    // Sous X tenu, c'est le son de départ qu'on entend.
    if (R.etat != RENDU_FINI || !sample.cycle || historique_ecoute_depart()
        || S.pistes[PISTE_LABO].sample.zones[0].ech == memoire)
        return;
    labo_sample(&sample);
}

static void (*changee_avant)(void);

// Une autre prise : le second son était à celle d'avant.
static void prise_autre(void)
{
    rendu_second(NULL, NULL);
    if (changee_avant)
        changee_avant();
}

bool rendu_second(const sample_t *a, const char *nom)
{
    if (a && (!labo_est_forte() || !sample_valide(a)))
        return false;
    int16_t *ancienne = second.memoire;
    if (!a && !ancienne)
        return true;
    synthe_sample2(PISTE_LABO, a);
    second.memoire = a ? (int16_t *)a->zones[0].ech : NULL;
    second.nom[0] = 0;
    if (a)
        snprintf(second.nom, sizeof(second.nom), "%s", nom);
    second.version++;
    free(ancienne);
    if (prise_changee != prise_autre)
    {
        changee_avant = prise_changee;
        prise_changee = prise_autre;
    }
    return true;
}

const char *rendu_second_nom(void)
{
    return second.memoire ? second.nom : NULL;
}
