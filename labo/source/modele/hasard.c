// TakoTakt Lab : le tirage d'un son (voir hasard.h).

#include <string.h>

#include "coeur/synthe_interne.h"
#include "modele/hasard.h"

// Les familles : synthe.c range ainsi les sons d'usine, chacune à partir de
// celui qui est nommé ici (les mêmes que la vue portrait et l'interface de
// TakoTakt DS).
static const char *const PREMIERS[HASARD_FAMILLES] =
{
    "Pad chaud", "Basse ronde", "Pluck", "Lead carré", "Verre", "Kick", "Oiseau",
};

#define FAMILLE_BASSE 1

static int debut_de(int famille)
{
    return famille < HASARD_FAMILLES ? prereglage_nomme(PREMIERS[famille]) : NB_PREREGLAGES;
}

// Un choix (une onde, un mode) n'est ni plus loin ni plus près d'un autre.
static bool un_choix(int id)
{
    return REGLAGES[id].jauge == JAUGE_CRANS;
}

static int ecart(const patch_t *a, const patch_t *b)
{
    int d = 0;
    for (int id = 0; id < NB_PARAMS; id++)
    {
        int x = a->p[id] - b->p[id];
        if (x)
            d += un_choix(id) ? 40 : (x < 0 ? -x : x) * 127 / REGLAGES[id].max;
    }
    return d;
}

int hasard_famille(const patch_t *p)
{
    int proche = 0, mieux = 1 << 30;
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        int d = ecart(p, &PREREGLAGES[i].patch);
        if (d < mieux)
        {
            mieux = d;
            proche = i;
        }
    }
    int f = HASARD_FAMILLES - 1;
    while (f > 0 && debut_de(f) > proche)
        f--;
    return f;
}

static int de_zero_a(uint32_t *g, int n)
{
    return (int)((hasard_suivant(g) >> 8) % (uint32_t)n);
}

static void prendre(patch_t *p, const patch_t *de, const uint8_t *ids, int n)
{
    for (int i = 0; i < n; i++)
        p->p[ids[i]] = de->p[ids[i]];
}
#define PRENDRE(p, de, ids) prendre(p, de, ids, (int)sizeof(ids))

static const uint8_t TIMBRE[] =
{
    P_FORME1, P_FORME2, P_DEMITONS, P_DESACCORD, P_MIX, P_LARGEUR, P_BRUIT, P_MODE, P_FM, P_ENV_MOD, P_SUB, P_LFO_LARGEUR,
    P_VOLUME,
};
static const uint8_t FILTRE[] = { P_FILTRE, P_COUPURE, P_RESO, P_ENV_FILTRE, P_SUIVI, P_VELOCITE, P_SATURATION };
static const uint8_t ENV_FILTRE[] = { P_FA, P_FD, P_FS, P_FR };
static const uint8_t ENV_AMPLI[] = { P_AA, P_AD, P_AS, P_AR };
static const uint8_t LFO[] = { P_LFO_FORME, P_LFO_VITESSE, P_LFO_HAUTEUR, P_LFO_FILTRE, P_TREMOLO };
static const uint8_t ESPACE[] = { P_UNISSON, P_ECART, P_STEREO, P_ECHO };

// De combien un réglage s'écarte de celui qu'on a pris. Ce qui n'est pas là
// garde la valeur prise : un accord entre deux oscillateurs ne se tire pas au
// demi-ton près.
static const struct
{
    uint8_t id, de;
} ECARTS[] =
{
    { P_DESACCORD, 4 }, { P_MIX, 14 }, { P_LARGEUR, 14 }, { P_BRUIT, 5 }, { P_FM, 7 }, { P_ENV_MOD, 5 }, { P_SUB, 14 },
    { P_COUPURE, 11 }, { P_RESO, 12 }, { P_ENV_FILTRE, 12 }, { P_SUIVI, 14 }, { P_VELOCITE, 14 }, { P_SATURATION, 9 },
    { P_FA, 9 }, { P_FD, 11 }, { P_FS, 14 }, { P_FR, 11 }, { P_AA, 9 }, { P_AD, 11 }, { P_AS, 14 }, { P_AR, 11 },
    { P_LFO_VITESSE, 11 }, { P_LFO_HAUTEUR, 4 }, { P_LFO_FILTRE, 9 }, { P_LFO_LARGEUR, 14 }, { P_TREMOLO, 9 },
    { P_ECART, 9 }, { P_STEREO, 14 }, { P_ECHO, 14 },
};

// Les planchers. Une enveloppe va de 1 ms (0) à 10 s (127), en progression géométrique.
#define VOLUME_MIN 85
#define VOLUME_BRUIT 110            // un filtre en ôte plus au bruit, et une bande à une note grave
#define ATTAQUE_MAX 92              // 0,8 s : une note se fait entendre
#define DECLIN_MIN 30               // avec une tenue faible : un dixième de seconde avec sa relâche
#define TENUE_MIN 40
#define OUVERT_MIN 45               // un passe-bas : 260 Hz, là où il se ferme le plus
#define OUVERT_BASSE 36             // une basse, 160 Hz : elle se joue plus grave
#define OUVERT_BRUIT 68             // du bruit, 1 kHz : un filtre fermé n'en laisse presque rien
#define OUVERT_PLUS 9               // un passe-bas à 24 dB : près d'une demi-octave de plus (une bande : comme du bruit)
#define LFO_LENT 60                 // sous 0,8 Hz : une note peut tomber dans son creux
#define TREMOLO_LENT 30             // il y garde les trois quarts du niveau
#define MELE 20                     // MIX : au-delà, les deux ondes comptent
#define ECART_MIN 3                 // en centièmes
#define RESO_MAX 105                // au-delà, il siffle plus fort que la note

static int au_moins(int v, int min) { return v < min ? min : v; }
static int au_plus(int v, int max) { return v > max ? max : v; }

static void tirer(patch_t *p, int famille, uint32_t *g)
{
    int debut = debut_de(famille), n = debut_de(famille + 1) - debut;
#define UN_DE_LA_FAMILLE (&PREREGLAGES[debut + de_zero_a(g, n)].patch)
    const patch_t *timbre = UN_DE_LA_FAMILLE, *filtre = UN_DE_LA_FAMILLE;
    // Un passe-bande ou un passe-haut va avec ce qu'il filtre : un sinus grave
    // n'y passerait pas.
    if (filtre->p[P_FILTRE] != FILTRE_BAS || timbre->p[P_FILTRE] != FILTRE_BAS)
        filtre = timbre;
    PRENDRE(p, timbre, TIMBRE);
    PRENDRE(p, filtre, FILTRE);
    // L'enveloppe du filtre mène aussi la hauteur ou la FM : avec le timbre s'il
    // s'en sert.
    PRENDRE(p, timbre->p[P_ENV_MOD] != 64 ? timbre : filtre, ENV_FILTRE);
    // (un son né avec la version 10 a une enveloppe de hauteur à lui : c'est elle, ici)
    if (timbre->p[P_ENV_MOD] != 64)
        for (int k = 0; k < 4; k++)
            p->p[P_FA + k] = timbre->p[P_HA + k];
    PRENDRE(p, UN_DE_LA_FAMILLE, ENV_AMPLI);
    PRENDRE(p, UN_DE_LA_FAMILLE, LFO);
    PRENDRE(p, UN_DE_LA_FAMILLE, ESPACE);

    // Une fois sur deux, la seconde onde est celle d'un autre.
    const patch_t *autre = UN_DE_LA_FAMILLE;
    if (p->p[P_MODE] == MODE_MIX && de_zero_a(g, 2) && p->p[P_FORME2] != FORME_BRUIT && autre->p[P_FORME2] != FORME_BRUIT)
        p->p[P_FORME2] = autre->p[P_FORME2];
#undef UN_DE_LA_FAMILLE

    // Écarter. Ce qui est éteint dans le son pris le reste (ni souffle, ni
    // vibrato, ni FM qui n'y étaient pas) ; ce qui est au bout peut y rester.
    for (unsigned i = 0; i < sizeof(ECARTS) / sizeof(ECARTS[0]); i++)
    {
        int id = ECARTS[i].id, d = ECARTS[i].de, v = p->p[id];
        int e = de_zero_a(g, d + 1) + de_zero_a(g, d + 1) - d;      // plus souvent peu que beaucoup
        const reglage_t *r = &REGLAGES[id];
        bool eteint = v == (r->jauge == JAUGE_MILIEU ? r->centre : 0);
        if (!eteint)
            p->p[id] = (uint8_t)borner(v + e, r->jauge == JAUGE_MILIEU ? 0 : 1, r->max);
    }

    // Les planchers.
    uint8_t *q = p->p;
    bool bruit = q[P_FORME1] == FORME_BRUIT && q[P_FORME2] == FORME_BRUIT;
    q[P_VOLUME] = (uint8_t)au_moins(q[P_VOLUME], bruit || q[P_FILTRE] == FILTRE_BANDE ? VOLUME_BRUIT : VOLUME_MIN);
    q[P_AA] = (uint8_t)au_plus(q[P_AA], ATTAQUE_MAX);
    if (q[P_AS] < TENUE_MIN)
        q[P_AD] = (uint8_t)au_moins(q[P_AD], DECLIN_MIN);
    q[P_RESO] = (uint8_t)au_plus(q[P_RESO], RESO_MAX);
    // Deux ondes au même accord s'annulent ou se doublent, selon la phase où la
    // note est tombée : quelques centièmes les font battre.
    if (q[P_MODE] == MODE_MIX && q[P_DEMITONS] == 24 && q[P_MIX] >= MELE && q[P_MIX] <= 127 - MELE && !bruit)
    {
        int d = q[P_DESACCORD] - 50;
        if (d > -ECART_MIN && d < ECART_MIN)
            q[P_DESACCORD] = (uint8_t)(50 + (d < 0 ? -ECART_MIN : ECART_MIN));
    }
    bool lent = q[P_LFO_VITESSE] < LFO_LENT;
    if (lent)
        q[P_TREMOLO] = (uint8_t)au_plus(q[P_TREMOLO], TREMOLO_LENT);
    // (un passe-bas à 24 dB et une bande étroite se ferment pareil)
    if (q[P_FILTRE] != FILTRE_HAUT && q[P_FILTRE] != FILTRE_CREUX)
    {
        // Une enveloppe à l'envers le ferme, un LFO lent aussi : jusqu'où (en pas
        // de CUTOFF, dont un vaut 0,88 demi-ton ; un pas d'ENV en vaut 1,125, un
        // pas du LFO 0,38).
        int ferme = q[P_ENV_FILTRE] < 64 ? (64 - q[P_ENV_FILTRE]) * 128 / 100 : 0;
        if (lent)
            ferme += q[P_LFO_FILTRE] * 43 / 100;
        int min = bruit ? OUVERT_BRUIT : famille == FAMILLE_BASSE ? OUVERT_BASSE : OUVERT_MIN;
        if (q[P_FILTRE] == FILTRE_BANDE)
            min = OUVERT_BRUIT;
        else if (q[P_FILTRE] != FILTRE_BAS)
            min += OUVERT_PLUS;
        q[P_COUPURE] = (uint8_t)au_plus(au_moins(q[P_COUPURE], min + ferme), 127);
    }
    // Ce que le Lab ne montre pas suit ce qu'il montre (son_compagnon).
    static const uint8_t MENES[] = { P_FA, P_FD, P_FS, P_FR, P_VELOCITE };
    for (unsigned k = 0; k < sizeof(MENES); k++)
        p->p[son_compagnon(MENES[k])] = p->p[MENES[k]];
}

bool hasard_tirer(son_t *s, uint32_t *graine)
{
    if (!*graine)
        *graine = 0x7A6B5C4Du;      // de zéro, rien ne sortirait
    son_t t;
    son_init(&t);
    int famille = hasard_famille(&s->patch);
    t.patch = s->patch;             // ce qui se garde : le jeu, la glisse, le pano
    // Ce que le tirage ne règle pas et qui ferait taire une note : le second LFO, le lo-fi, le bruit de l'attaque.
    static const uint8_t ETEINTS[] = { P_LFO2_HAUTEUR, P_LFO2_FILTRE, P_LFO2_VOLUME, P_LFO2_TIMBRE, P_LOFI, P_BRUIT_ENV, P_LFO_TEMPO, P_LFO_DEPART };
    for (unsigned k = 0; k < sizeof(ETEINTS); k++)
        t.patch.p[ETEINTS[k]] = 0;
    for (int essai = 0; essai < 8; essai++)
    {
        tirer(&t.patch, famille, graine);
        if (memcmp(&t.patch, &s->patch, sizeof(patch_t)))
            break;
    }
    for (int id = R_PLAY_PHRASE; id < NB_REGLAGES; id++)        // PLAY, EXPORT, le micro
        t.lab[id - NB_PARAMS] = son_lire(s, id);
    strcpy(t.nom, "Random");
    son_borner(&t);
    *s = t;
    return true;
}
