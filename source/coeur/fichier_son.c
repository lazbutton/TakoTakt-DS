// TakoTakt DS : le fichier .son (le format est en tête de fichier_son.h).

#if SAMPLES

#include <string.h>

#include "fichier_son.h"

// L'en-tête : ses octets.
enum
{
    E_MARQUE = 0,
    E_VERSION = 4,      // 2 octets
    E_TAILLE = 8,       // 4 octets
    E_NOM = 12,         // NOM_MAX octets
    E_FORME = 36,
    E_ZONES = 37,
    E_CANAUX = 38,
    E_FREQUENCE = 40,   // 2 octets
    E_POIDS = 44,       // 4 octets
    E_CRC = 60,         // 4 octets
};
_Static_assert(E_NOM + NOM_MAX == E_FORME, "le nom d'un projet a changé de taille : pas celui d'un .son");
_Static_assert(E_CRC + 4 == FSON_ENTETE, "l'en-tête d'un .son");

// Un morceau : ses octets.
enum
{
    M_ETIQUETTE = 0,    // 4 octets
    M_TAILLE = 4,       // 4 octets
    M_CRC = 8,          // 4 octets
    M_CONTENU = 12,
    M_FIN = 4,          // après le contenu et ses zéros : leur CRC
};

// « SAMP » : ses octets, puis ceux de chaque zone.
enum
{
    S_FREQUENCE = 0,    // 2 octets
    S_CANAUX = 2,
    S_ZONES = 3,
    S_OCTETS = 4,
};
enum
{
    Z_RACINE = 0,
    Z_CENTIEMES = 1,
    Z_DERNIERE = 2,
    Z_TETE = 4,         // 4 octets
    Z_BOUCLE = 8,       // 4 octets
    Z_OCTETS = 12,
};
#define SAMP_MAX (S_OCTETS + FSON_ZONES_MAX * Z_OCTETS)
// « TEMP », « ETIQ », « TABL », et le début d'une prise (« PR01 »…) : leurs octets.
enum
{
    T_TEMPO = 0,        // 4 octets
    T_TEMPS = 4,        // 2 octets
    T_OCTETS = 8,
};
enum
{
    Q_FAVORI = 0,
    Q_TEXTE = 4,        // FSON_ETIQUETTE octets
    Q_OCTETS = 16,
};
enum
{
    W_CYCLE = 0,        // 2 octets
    W_CYCLES = 2,       // 2 octets
    W_OCTETS = 8,
};
enum
{
    R_FREQUENCE = 0,    // 2 octets
    R_TRAMES = 4,       // 4 octets
    R_OCTETS = 8,       // puis les échantillons
};
_Static_assert(Q_TEXTE + FSON_ETIQUETTE == Q_OCTETS, "« ETIQ »");

#define MARQUE "TSON"
// Les étiquettes ; celles des zones, « ZON1 » à « ZON8 », se composent.
#define ETIQUETTE_PATCH "PATC"
#define ETIQUETTE_SAMPLE "SAMP"
#define ETIQUETTE_RECETTE "LABO"
#define ETIQUETTE_PRISE "PRIS"
#define ETIQUETTE_ZONE "ZON"
#define ETIQUETTE_GRAIN "GRAI"
#define ETIQUETTE_TEMPO "TEMP"
#define ETIQUETTE_RANGER "ETIQ"
#define ETIQUETTE_TABLE "TABL"
#define ETIQUETTE_TYPE "TYPE"
#define ETIQUETTE_PRISES "PR"       // « PR01 » à « PR16 »
#define TAILLE_MARQUE 4         // celle d'une étiquette aussi

// Les fréquences sont celles du bus, divisé par 2048 et 1024.
_Static_assert(HORLOGE_BUS / TOPS_PAR_TRAME == FSON_FREQ_HAUTE, "la fréquence du son de la DS");
_Static_assert(HORLOGE_BUS / (2 * TOPS_PAR_TRAME) == FSON_FREQ_BASSE, "la moitié de la fréquence du son de la DS");
// Les échantillons passent tels quels de la carte à la mémoire.
_Static_assert(__BYTE_ORDER__ == __ORDER_LITTLE_ENDIAN__, "un .son est petit-boutiste");
_Static_assert(NB_PARAMS == 68, "un réglage ajouté : une version de plus, et compléter ceux d'avant dans fson_lire_patch");
_Static_assert(M_CONTENU + Q_OCTETS + M_FIN == FSON_ETIQ_MORCEAU, "le morceau « ETIQ » entier");
_Static_assert(FSON_ZONES_MAX == SAMPLE_ZONES_MAX && FSON_CYCLE_MIN == SAMPLE_CYCLE_MIN
               && FSON_CYCLE_MAX == SAMPLE_CYCLE_MAX && FSON_CYCLES_MAX == SAMPLE_CYCLES_MAX,
               "un sample du fichier est celui que lit le synthé (sample.h)");

static void mettre16(uint8_t *b, uint32_t v)
{
    b[0] = (uint8_t)v;
    b[1] = (uint8_t)(v >> 8);
}

static void mettre32(uint8_t *b, uint32_t v)
{
    mettre16(b, v);
    mettre16(b + 2, v >> 16);
}

static uint32_t lire16(const uint8_t *b)
{
    return (uint32_t)b[0] | (uint32_t)b[1] << 8;
}

static uint32_t lire32(const uint8_t *b)
{
    return lire16(b) | lire16(b + 2) << 16;
}

// Par quatre bits : envoi_crc (envoi.c) va bit à bit, assez pour un projet de
// 3 Ko, trop lent pour 1 Mo d'échantillons.
uint32_t fson_crc(uint32_t crc, const void *octets, uint32_t n)
{
    static const uint32_t T[16] =
    {
        0x00000000, 0x1DB71064, 0x3B6E20C8, 0x26D930AC, 0x76DC4190, 0x6B6B51F4, 0x4DB26158, 0x5005713C,
        0xEDB88320, 0xF00F9344, 0xD6D6A3E8, 0xCB61B38C, 0x9B64C2B0, 0x86D3D2D4, 0xA00AE278, 0xBDBDF21C,
    };
    const uint8_t *o = octets;
    uint32_t c = ~crc;
    while (n--)
    {
        c ^= *o++;
        c = (c >> 4) ^ T[c & 15];
        c = (c >> 4) ^ T[c & 15];
    }
    return ~c;
}

// Les zéros qui suivent un contenu de n octets.
static uint32_t bourre(uint32_t n)
{
    return (0u - n) & 3u;
}

// Les octets du prochain accès : jusqu'à la fin d'un bloc du fichier, pour que
// les suivants tombent sur des secteurs entiers de la carte.
static uint32_t pas_bloc(uint32_t position, uint32_t reste)
{
    uint32_t n = FSON_BLOC - position % FSON_BLOC;
    return n < reste ? n : reste;
}

// Ce qu'est un sample

static uint64_t octets_zone(const fson_sample_t *s, int z)
{
    return ((uint64_t)s->zones[z].tete + s->zones[z].boucle) * s->canaux * sizeof(int16_t);
}

static uint64_t poids(const fson_sample_t *s)
{
    uint64_t n = 0;
    for (int z = 0; z < s->nb_zones; z++)
        n += octets_zone(s, z);
    return n;
}

uint32_t fson_octets_zone(const fson_sample_t *s, int z)
{
    return (uint32_t)octets_zone(s, z);
}

uint32_t fson_poids(const fson_sample_t *s)
{
    return (uint32_t)poids(s);
}

static bool frequence_valide(uint32_t frequence)
{
    return frequence == FSON_FREQ_BASSE || frequence == FSON_FREQ_HAUTE;
}

// Les zones que tient une version du format.
static int zones_de(int version)
{
    return version == 1 ? FSON_ZONES_V1 : FSON_ZONES_MAX;
}

static bool forme_valide(uint32_t frequence, int canaux, int nb_zones, int zones_max)
{
    return frequence_valide(frequence) && (canaux == 1 || canaux == 2) && nb_zones >= 1 && nb_zones <= zones_max;
}

// Les mêmes règles pour ce qu'on lit et ce qu'on écrit. Le poids, lui, se
// compare à la taille du fichier : en 64 bits, des tailles folles ne
// retombent pas sur une taille juste.
static bool champs_valides(const fson_sample_t *s, int zones_max)
{
    if (!forme_valide(s->frequence, s->canaux, s->nb_zones, zones_max))
        return false;
    int avant = -1;
    for (int i = 0; i < s->nb_zones; i++)
    {
        const fson_zone_t *z = &s->zones[i];
        if (z->racine > 127 || z->derniere > 127 || z->derniere <= avant
            || z->centiemes < -FSON_CENTIEMES_MAX || z->centiemes > FSON_CENTIEMES_MAX
            || (z->tete == 0 && z->boucle == 0))
            return false;
        avant = z->derniere;
    }
    return true;
}

static bool tempo_valide(const fson_tempo_t *t)
{
    return t->milli_bpm >= FSON_TEMPO_MIN && t->milli_bpm <= FSON_TEMPO_MAX && t->temps >= 1 && t->temps <= FSON_TEMPS_MAX;
}

// Une table d'ondes tient dans la première zone du sample.
static bool table_valide(const fson_table_t *t, const fson_sample_t *s)
{
    return t->cycle >= FSON_CYCLE_MIN && t->cycle <= FSON_CYCLE_MAX && t->nb_cycles >= 1
        && t->nb_cycles <= FSON_CYCLES_MAX && s->nb_zones >= 1
        && (uint64_t)t->cycle * t->nb_cycles <= (uint64_t)s->zones[0].tete + s->zones[0].boucle;
}

// Le nom remis dans les règles, des zéros jusqu'au bout. (Un nom qui finit au
// milieu d'un caractère : nom_propre regarde jusqu'à deux octets après le
// zéro final, d'où la marge.)
static void nom_regler(char nom[NOM_MAX], const char *de)
{
    char t[NOM_MAX + 2] = { 0 };
    for (int i = 0; i < NOM_MAX - 1 && de[i]; i++)
        t[i] = de[i];
    nom_propre(t);
    memset(nom, 0, NOM_MAX);
    strcpy(nom, t);
}

// Lire

// Ce qui se vérifie dans les octets seuls : la marque, le CRC, la version (le
// CRC d'abord : un octet abîmé n'est pas une version à venir).
static fson_etat_t entete_marque(const uint8_t *o)
{
    if (memcmp(o + E_MARQUE, MARQUE, TAILLE_MARQUE) != 0)
        return FSON_PAS_UN_SON;
    if (fson_crc(0, o, E_CRC) != lire32(o + E_CRC) || lire16(o + E_VERSION) == 0)
        return FSON_ABIME;
    return lire16(o + E_VERSION) > FSON_VERSION ? FSON_A_VENIR : FSON_OK;
}

static fson_etat_t entete_lire(fson_lire_t lire, void *ctx, uint32_t taille, fson_entete_t *e, uint16_t *version)
{
    uint8_t o[FSON_ENTETE] = { 0 };
    memset(e, 0, sizeof(*e));
    if (taille < TAILLE_MARQUE)
        return FSON_PAS_UN_SON;
    if (!lire(ctx, 0, o, taille < FSON_ENTETE ? taille : FSON_ENTETE))
        return FSON_CARTE;
    fson_etat_t etat = entete_marque(o);
    if (etat != FSON_OK && etat != FSON_A_VENIR)
        return etat;

    fson_entete_t lu = { 0 };
    char nom[NOM_MAX];
    memcpy(nom, o + E_NOM, NOM_MAX);
    nom[NOM_MAX - 1] = 0;
    nom_regler(lu.nom, nom);
    lu.octets = lire32(o + E_TAILLE);
    if (etat == FSON_A_VENIR)
    {
        *e = lu;
        return etat;
    }
    lu.forme = o[E_FORME];
    lu.nb_zones = o[E_ZONES];
    lu.canaux = o[E_CANAUX];
    lu.frequence = (uint16_t)lire16(o + E_FREQUENCE);
    lu.poids = lire32(o + E_POIDS);
    if (lu.octets != taille || taille > FSON_OCTETS_MAX)
        return FSON_ABIME;
    *version = (uint16_t)lire16(o + E_VERSION);
    bool bon = lu.forme == FSON_SAMPLE
                   ? forme_valide(lu.frequence, lu.canaux, lu.nb_zones, zones_de(*version)) && lu.poids > 0
                         && lu.poids < taille
                   : lu.forme == FSON_PATCH && !lu.nb_zones && !lu.canaux && !lu.frequence && !lu.poids;
    if (!bon)
        return FSON_ABIME;
    *e = lu;
    return FSON_OK;
}

fson_etat_t fson_lire_entete(fson_lire_t lire, void *ctx, uint32_t taille, fson_entete_t *e)
{
    uint16_t version;
    return entete_lire(lire, ctx, taille, e, &version);
}

// Le morceau qui commence à « position » (avant la fin du fichier, de
// « taille » octets) : son étiquette, et son contenu, qui tient dans le fichier.
static fson_etat_t morceau_trouver(fson_lire_t lire, void *ctx, uint32_t taille, uint32_t position,
                                   uint8_t etiquette[TAILLE_MARQUE], fson_morceau_t *m)
{
    uint8_t o[M_CONTENU];
    uint32_t reste = taille - position;
    if (reste < M_CONTENU + M_FIN)
        return FSON_ABIME;
    if (!lire(ctx, position, o, sizeof(o)))
        return FSON_CARTE;
    uint32_t n = lire32(o + M_TAILLE);
    reste -= M_CONTENU + M_FIN;
    if (fson_crc(0, o, M_CRC) != lire32(o + M_CRC) || n > reste || bourre(n) > reste - n)
        return FSON_ABIME;
    memcpy(etiquette, o + M_ETIQUETTE, TAILLE_MARQUE);
    m->ou = position + M_CONTENU;
    m->taille = n;
    return FSON_OK;
}

static uint32_t morceau_suivant(const fson_morceau_t *m)
{
    return m->ou + m->taille + bourre(m->taille) + M_FIN;
}

// Lit le contenu d'un morceau et vérifie son CRC. Dans « memoire », qui a la
// place ; ou, si « tampon » n'est pas nul (de n octets), à travers lui, sans
// rien garder. Ses « saute » premiers octets (le début d'une prise) vont à
// part, dans « debut ».
static fson_etat_t contenu_lire(const fson_lecteur_t *l, const fson_morceau_t *m, uint8_t *debut, uint32_t saute,
                                uint8_t *memoire, uint8_t *tampon, uint32_t n)
{
    uint32_t crc = 0, position = m->ou, fait = 0;
    fson_etat_t etat = FSON_OK;
    while (fait < m->taille && etat == FSON_OK)
    {
        uint32_t k = pas_bloc(position, m->taille - fait);
        uint8_t *ou;
        if (fait < saute)
        {
            k = k < saute - fait ? k : saute - fait;
            ou = debut + fait;
        }
        else if (tampon)
        {
            k = k < n ? k : n;
            ou = tampon;
        }
        else
            ou = memoire + (fait - saute);
        if (l->lire(l->ctx, position, ou, k))
            crc = fson_crc(crc, ou, k);
        else
            etat = FSON_CARTE;
        position += k;
        fait += k;
    }
    if (etat == FSON_OK)
    {
        uint8_t fin[3 + M_FIN];
        uint32_t b = bourre(m->taille);
        if (!l->lire(l->ctx, position, fin, b + M_FIN))
            etat = FSON_CARTE;
        else if (fson_crc(crc, fin, b) != lire32(fin + b))
            etat = FSON_ABIME;
    }
    if (etat != FSON_OK && !tampon && m->taille > saute)
        memset(memoire, 0, m->taille - saute);
    return etat;
}

// La place d'un morceau connu, NULL pour un autre.
static fson_morceau_t *place_de(fson_lecteur_t *l, fson_morceau_t *champs, const uint8_t etiquette[TAILLE_MARQUE])
{
    if (!memcmp(etiquette, ETIQUETTE_PATCH, TAILLE_MARQUE))
        return &l->patch;
    if (!memcmp(etiquette, ETIQUETTE_SAMPLE, TAILLE_MARQUE))
        return champs;
    if (!memcmp(etiquette, ETIQUETTE_RECETTE, TAILLE_MARQUE))
        return &l->recette;
    if (!memcmp(etiquette, ETIQUETTE_PRISE, TAILLE_MARQUE))
        return &l->prise;
    if (!memcmp(etiquette, ETIQUETTE_GRAIN, TAILLE_MARQUE))
        return &l->m_grain;
    if (!memcmp(etiquette, ETIQUETTE_TEMPO, TAILLE_MARQUE))
        return &l->m_tempo;
    if (!memcmp(etiquette, ETIQUETTE_RANGER, TAILLE_MARQUE))
        return &l->m_etiquette;
    if (!memcmp(etiquette, ETIQUETTE_TABLE, TAILLE_MARQUE))
        return &l->m_table;
    if (!memcmp(etiquette, ETIQUETTE_TYPE, TAILLE_MARQUE))
        return &l->m_type;
    // « ZON1 » à « ZON9 », puis « ZONA » à « ZONG ». Dans la version 1, une
    // zone d'après la huitième est un morceau qu'on ne connaît pas, comme
    // pour les ROM d'avant.
    int c = etiquette[TAILLE_MARQUE - 1];
    int z = c >= '1' && c <= '9' ? c - '1' : (c >= 'A' && c <= 'G' ? 9 + c - 'A' : -1);
    if (!memcmp(etiquette, ETIQUETTE_ZONE, TAILLE_MARQUE - 1) && z >= 0 && z < zones_de(l->version))
        return &l->zones[z];
    // « PR01 » à « PR16 »
    int d = etiquette[2] - '0', u = etiquette[3] - '0';
    if (!memcmp(etiquette, ETIQUETTE_PRISES, 2) && d >= 0 && d <= 9 && u >= 0 && u <= 9 && 10 * d + u >= 1
        && 10 * d + u <= FSON_PRISES_MAX)
        return &l->m_prises[10 * d + u - 1];
    return NULL;
}

// Les champs du sample, d'accord avec l'en-tête et avec la taille des zones.
static fson_etat_t champs_lire(fson_lecteur_t *l, const fson_morceau_t *champs)
{
    uint8_t o[SAMP_MAX];
    fson_sample_t *s = &l->sample;
    if (l->entete.forme == FSON_SAMPLE)
    {
        if (champs->taille != (uint32_t)(S_OCTETS + l->entete.nb_zones * Z_OCTETS))
            return FSON_ABIME;
        fson_etat_t etat = contenu_lire(l, champs, NULL, 0, o, NULL, 0);
        if (etat != FSON_OK)
            return etat;
        s->frequence = (uint16_t)lire16(o + S_FREQUENCE);
        s->canaux = o[S_CANAUX];
        s->nb_zones = o[S_ZONES];
        if (s->frequence != l->entete.frequence || s->canaux != l->entete.canaux || s->nb_zones != l->entete.nb_zones)
            return FSON_ABIME;
        for (int i = 0; i < s->nb_zones; i++)
        {
            const uint8_t *z = o + S_OCTETS + i * Z_OCTETS;
            s->zones[i] = (fson_zone_t){ .racine = z[Z_RACINE], .centiemes = (int8_t)z[Z_CENTIEMES],
                                         .derniere = z[Z_DERNIERE], .tete = lire32(z + Z_TETE),
                                         .boucle = lire32(z + Z_BOUCLE) };
        }
        if (!champs_valides(s, zones_de(l->version)) || poids(s) != l->entete.poids)
            return FSON_ABIME;
    }
    else if (champs->ou)
        return FSON_ABIME;
    for (int i = 0; i < FSON_ZONES_MAX; i++)
    {
        bool attendue = i < s->nb_zones;
        if (attendue != (l->zones[i].ou != 0) || (attendue && l->zones[i].taille != octets_zone(s, i)))
            return FSON_ABIME;
    }
    return FSON_OK;
}

// Les morceaux du sampler : leur taille, et ce qui se lit dès l'ouverture (le
// tempo ; la table d'ondes, que le lecteur du synthé croira ; la fréquence et
// la longueur de chaque prise, pour lui faire de la place).
static fson_etat_t sampler_lire(fson_lecteur_t *l)
{
    const bool sample = l->entete.forme == FSON_SAMPLE;
    if ((l->m_grain.ou && (l->m_grain.taille != GRAIN_OCTETS || !sample))
        || (l->m_tempo.ou && (l->m_tempo.taille != T_OCTETS || !sample))
        || (l->m_etiquette.ou && l->m_etiquette.taille != Q_OCTETS)
        || (l->m_table.ou && (l->m_table.taille != W_OCTETS || !sample)))
        return FSON_ABIME;
    l->grain = l->m_grain.ou != 0;
    l->etiquette = l->m_etiquette.ou != 0;
    if (l->m_tempo.ou)
    {
        uint8_t o[T_OCTETS];
        fson_etat_t etat = contenu_lire(l, &l->m_tempo, NULL, 0, o, NULL, 0);
        if (etat != FSON_OK)
            return etat;
        l->tempo = (fson_tempo_t){ .milli_bpm = lire32(o + T_TEMPO), .temps = (uint16_t)lire16(o + T_TEMPS) };
        if (!tempo_valide(&l->tempo))
            return FSON_ABIME;
    }
    if (l->m_table.ou)
    {
        uint8_t o[W_OCTETS];
        fson_etat_t etat = contenu_lire(l, &l->m_table, NULL, 0, o, NULL, 0);
        if (etat != FSON_OK)
            return etat;
        l->table = (fson_table_t){ .cycle = (uint16_t)lire16(o + W_CYCLE), .nb_cycles = (uint16_t)lire16(o + W_CYCLES) };
        if (!table_valide(&l->table, &l->sample))
            return FSON_ABIME;
    }
    if (l->m_type.ou && l->m_type.taille == 1)
    {
        // Rien de ce qu'on entend n'en dépend : abîmé ou à venir, pas de type.
        uint8_t type;
        fson_etat_t etat = contenu_lire(l, &l->m_type, NULL, 0, &type, NULL, 0);
        if (etat == FSON_CARTE)
            return etat;
        l->type = etat == FSON_OK && type < FSON_NB_TYPES ? (uint8_t)(type + 1) : 0;
    }
    for (int i = 0; i < FSON_PRISES_MAX; i++)
    {
        const fson_morceau_t *m = &l->m_prises[i];
        if (!m->ou)
            continue;
        uint8_t o[R_OCTETS];
        if (m->taille < R_OCTETS + sizeof(int16_t))
            return FSON_ABIME;
        if (!l->lire(l->ctx, m->ou, o, R_OCTETS))
            return FSON_CARTE;
        l->prises[i] = (fson_prise_t){ .frequence = (uint16_t)lire16(o + R_FREQUENCE), .trames = lire32(o + R_TRAMES) };
        if (!frequence_valide(l->prises[i].frequence)
            || (uint64_t)l->prises[i].trames * sizeof(int16_t) + R_OCTETS != m->taille)
            return FSON_ABIME;
    }
    return FSON_OK;
}

static fson_etat_t ouvrir(fson_lecteur_t *l, uint32_t taille)
{
    fson_etat_t etat = entete_lire(l->lire, l->ctx, taille, &l->entete, &l->version);
    if (etat != FSON_OK)
        return etat;
    fson_morceau_t champs = { 0 }, m;
    int nb = 0;
    for (uint32_t position = FSON_ENTETE; position < taille; position = morceau_suivant(&m))
    {
        uint8_t etiquette[TAILLE_MARQUE];
        if (++nb > FSON_MORCEAUX_MAX)
            return FSON_ABIME;
        etat = morceau_trouver(l->lire, l->ctx, taille, position, etiquette, &m);
        if (etat != FSON_OK)
            return etat;
        fson_morceau_t *place = place_de(l, &champs, etiquette);
        if (!place)
            continue;
        if (place->ou)
            return FSON_ABIME;      // deux fois le même
        *place = m;
    }
    // Un morceau absent a une taille de 0.
    if (l->patch.taille != (l->version < 3 ? NB_PARAMS_V9 : NB_PARAMS) || l->prise.taille % sizeof(int16_t))
        return FSON_ABIME;
    l->recette_octets = l->recette.taille;
    l->prise_trames = l->prise.taille / sizeof(int16_t);
    etat = champs_lire(l, &champs);
    return etat == FSON_OK ? sampler_lire(l) : etat;
}

fson_etat_t fson_ouvrir(fson_lecteur_t *l, fson_lire_t lire, void *ctx, uint32_t taille)
{
    memset(l, 0, sizeof(*l));
    l->lire = lire;
    l->ctx = ctx;
    fson_etat_t etat = ouvrir(l, taille);
    if (etat != FSON_OK)
        memset(l, 0, sizeof(*l));   // un fichier refusé n'a plus aucun morceau
    return etat;
}

// Un morceau entier dans la mémoire prêtée, de max octets.
static fson_etat_t morceau_lire(const fson_lecteur_t *l, const fson_morceau_t *m, void *memoire, uint64_t max)
{
    if (!m->ou)
        return FSON_ABSENT;
    if (m->taille > max)
        return FSON_PLACE;
    return contenu_lire(l, m, NULL, 0, memoire, NULL, 0);
}

fson_etat_t fson_lire_patch(const fson_lecteur_t *l, patch_t *patch)
{
    uint8_t o[NB_PARAMS];
    fson_etat_t etat = morceau_lire(l, &l->patch, o, sizeof(o));
    if (etat != FSON_OK)
        return etat;
    memset(patch, 0, sizeof(*patch));
    for (uint32_t i = 0; i < l->patch.taille; i++)
        patch->p[i] = (uint8_t)borner(o[i], 0, PARAMS[i].max);
    if (l->patch.taille == NB_PARAMS_V9)
    {
        patch_depuis_v9(patch);         // d'un Lab d'avant : le même son
        if (l->sample.nb_zones)
            patch->p[P_LFO_LARGEUR] = 0;
    }
    return FSON_OK;
}

fson_etat_t fson_lire_zone(const fson_lecteur_t *l, int z, int16_t *echantillons, uint32_t max)
{
    if (z < 0 || z >= FSON_ZONES_MAX)
        return FSON_ABSENT;
    return morceau_lire(l, &l->zones[z], echantillons, max);
}

uint32_t fson_empreinte(const fson_lecteur_t *l)
{
    const fson_sample_t *s = &l->sample;
    if (!s->nb_zones || s->nb_zones > FSON_ZONES_MAX)
        return 0;
    uint8_t o[16] = { s->canaux, s->nb_zones };
    mettre16(o + 2, s->frequence);
    mettre16(o + 4, l->table.cycle);
    mettre16(o + 6, l->table.nb_cycles);
    mettre32(o + 8, l->tempo.milli_bpm);
    mettre16(o + 12, l->tempo.temps);
    uint32_t crc = fson_crc(0, o, 14);
    for (int z = 0; z < s->nb_zones; z++)
    {
        const fson_morceau_t *m = &l->zones[z];
        o[0] = s->zones[z].racine;
        o[1] = (uint8_t)s->zones[z].centiemes;
        o[2] = s->zones[z].derniere;
        o[3] = 0;
        mettre32(o + 4, s->zones[z].tete);
        mettre32(o + 8, s->zones[z].boucle);
        if (!m->ou || !l->lire(l->ctx, m->ou + m->taille + bourre(m->taille), o + 12, M_FIN))
            return 0;
        crc = fson_crc(crc, o, sizeof(o));
    }
    return crc ? crc : 1;
}

fson_etat_t fson_lire_recette(const fson_lecteur_t *l, void *octets, uint32_t max)
{
    return morceau_lire(l, &l->recette, octets, max);
}

fson_etat_t fson_lire_prise(const fson_lecteur_t *l, int16_t *trames, uint32_t max_trames)
{
    return morceau_lire(l, &l->prise, trames, (uint64_t)max_trames * sizeof(int16_t));
}

fson_etat_t fson_lire_grain(const fson_lecteur_t *l, uint8_t bloc[GRAIN_OCTETS])
{
    memset(bloc, 0, GRAIN_OCTETS);
    fson_etat_t etat = morceau_lire(l, &l->m_grain, bloc, GRAIN_OCTETS);
    if (etat == FSON_OK)
        grain_octets_borner(bloc);
    return etat;
}

void fson_etiquette_regler(fson_etiquette_t *e, uint8_t favori, const char *texte)
{
    char t[FSON_ETIQUETTE] = { 0 };
    int n = 0;
    // Chaque caractère entier, tant qu'il tient ; rien d'un UTF-8 mal formé.
    for (const unsigned char *c = (const unsigned char *)(texte ? texte : ""); *c; )
    {
        int l = *c < 0x80 ? 1 : (*c >= 0xC2 && *c < 0xE0 ? 2 : (*c >= 0xE0 && *c < 0xF0 ? 3 : (*c >= 0xF0 && *c < 0xF5 ? 4 : 0)));
        bool entier = l > 0;
        for (int i = 1; i < l && entier; i++)
            entier = (c[i] & 0xC0) == 0x80;
        if (!entier)
            break;
        if (n + l > FSON_ETIQUETTE - 1)
            break;
        if (*c >= 0x20 && *c != 0x7F && !(*c == ' ' && n == 0))
        {
            memcpy(t + n, c, (size_t)l);
            n += l;
        }
        c += l;
    }
    while (n > 0 && t[n - 1] == ' ')
        t[--n] = 0;
    memset(e, 0, sizeof(*e));
    e->favori = favori ? 1 : 0;
    memcpy(e->texte, t, sizeof(t));
}

fson_etat_t fson_lire_etiquette(const fson_lecteur_t *l, fson_etiquette_t *e)
{
    uint8_t o[Q_OCTETS];
    memset(e, 0, sizeof(*e));
    fson_etat_t etat = morceau_lire(l, &l->m_etiquette, o, sizeof(o));
    if (etat != FSON_OK)
        return etat;
    char texte[FSON_ETIQUETTE];
    memcpy(texte, o + Q_TEXTE, FSON_ETIQUETTE);
    texte[FSON_ETIQUETTE - 1] = 0;
    fson_etiquette_regler(e, o[Q_FAVORI], texte);
    return FSON_OK;
}

fson_etat_t fson_lire_prise_n(const fson_lecteur_t *l, int i, int16_t *trames, uint32_t max_trames)
{
    if (i < 0 || i >= FSON_PRISES_MAX || !l->m_prises[i].ou)
        return FSON_ABSENT;
    const fson_morceau_t *m = &l->m_prises[i];
    if (l->prises[i].trames > max_trames)
        return FSON_PLACE;
    uint8_t o[R_OCTETS];
    fson_etat_t etat = contenu_lire(l, m, o, R_OCTETS, (uint8_t *)trames, NULL, 0);
    // Le début, lu à l'ouverture sans son CRC : c'est bien lui.
    if (etat == FSON_OK
        && (lire16(o + R_FREQUENCE) != l->prises[i].frequence || lire32(o + R_TRAMES) != l->prises[i].trames))
    {
        memset(trames, 0, m->taille - R_OCTETS);
        etat = FSON_ABIME;
    }
    return etat;
}

fson_etat_t fson_verifier(const fson_lecteur_t *l, void *tampon, uint32_t n)
{
    if (!l->patch.ou)
        return FSON_ABSENT;         // rien d'ouvert
    if (!tampon || n == 0)
        return FSON_PLACE;
    fson_morceau_t m;
    for (uint32_t position = FSON_ENTETE; position < l->entete.octets; position = morceau_suivant(&m))
    {
        uint8_t etiquette[TAILLE_MARQUE];
        fson_etat_t etat = morceau_trouver(l->lire, l->ctx, l->entete.octets, position, etiquette, &m);
        if (etat == FSON_OK)
            etat = contenu_lire(l, &m, NULL, 0, NULL, tampon, n);
        if (etat != FSON_OK)
            return etat;
    }
    return FSON_OK;
}

// Écrire

typedef struct
{
    fson_ecrire_t ecrire;
    void *ctx;
    uint32_t position;
    bool ok;                // faux dès que la carte a refusé un octet : plus rien ne s'écrit
} sortie_t;

static void sortir(sortie_t *s, const void *octets, uint32_t n)
{
    if (s->ok && n)
        s->ok = s->ecrire(s->ctx, octets, n);
    s->position += n;
}

// Un morceau : « debut » (nd octets, le début d'une prise ; ou rien), puis
// son contenu.
static void morceau_ecrire_en_deux(sortie_t *s, const char *etiquette, const void *debut, uint32_t nd,
                                   const void *contenu, uint32_t n)
{
    uint8_t o[M_CONTENU];
    memcpy(o + M_ETIQUETTE, etiquette, TAILLE_MARQUE);
    mettre32(o + M_TAILLE, nd + n);
    mettre32(o + M_CRC, fson_crc(0, o, M_CRC));
    sortir(s, o, sizeof(o));
    const uint8_t *c = contenu;
    uint32_t crc = fson_crc(0, debut, nd);
    sortir(s, debut, nd);
    for (uint32_t fait = 0; fait < n && s->ok; )
    {
        uint32_t k = pas_bloc(s->position, n - fait);
        crc = fson_crc(crc, c + fait, k);
        sortir(s, c + fait, k);
        fait += k;
    }
    uint8_t fin[3 + M_FIN] = { 0 };
    uint32_t b = bourre(nd + n);
    mettre32(fin + b, fson_crc(crc, fin, b));
    sortir(s, fin, b + M_FIN);
}

static void morceau_ecrire(sortie_t *s, const char *etiquette, const void *contenu, uint32_t n)
{
    morceau_ecrire_en_deux(s, etiquette, NULL, 0, contenu, n);
}

static uint64_t octets_morceau(uint64_t n)
{
    return M_CONTENU + (n + 3) / 4 * 4 + M_FIN;
}

uint32_t fson_taille(const fson_son_t *s)
{
    if (!s->nom || !s->patch || (s->recette_octets && !s->recette) || (s->prise_trames && !s->prise))
        return 0;
    uint64_t n = FSON_ENTETE + octets_morceau(NB_PARAMS);
    if (s->recette_octets)
        n += octets_morceau(s->recette_octets);
    if (s->prise_trames)
        n += octets_morceau((uint64_t)s->prise_trames * sizeof(int16_t));
    if (s->sample)
    {
        if (!champs_valides(s->sample, FSON_ZONES_MAX))
            return 0;
        n += octets_morceau((uint64_t)(S_OCTETS + s->sample->nb_zones * Z_OCTETS));
        for (int z = 0; z < s->sample->nb_zones; z++)
        {
            if (!s->zones[z])
                return 0;
            n += octets_morceau(octets_zone(s->sample, z));
        }
    }
    // Le sampler : un nuage, un tempo et une table ne vont qu'avec un sample.
    if ((s->grain || s->tempo || s->table) && !s->sample)
        return 0;
    if ((s->tempo && !tempo_valide(s->tempo)) || (s->table && !table_valide(s->table, s->sample)))
        return 0;
    n += (s->grain ? octets_morceau(GRAIN_OCTETS) : 0) + (s->tempo ? octets_morceau(T_OCTETS) : 0)
       + (s->etiquette ? octets_morceau(Q_OCTETS) : 0) + (s->table ? octets_morceau(W_OCTETS) : 0);
    for (int i = 0; i < FSON_PRISES_MAX; i++)
    {
        if (!s->prises[i].trames)
            continue;
        if (!s->prises_ech[i] || !frequence_valide(s->prises[i].frequence))
            return 0;
        n += octets_morceau(R_OCTETS + (uint64_t)s->prises[i].trames * sizeof(int16_t));
    }
    return n <= FSON_OCTETS_MAX ? (uint32_t)n : 0;
}

static void etiquette_zone(char etiquette[TAILLE_MARQUE + 1], int z)
{
    memcpy(etiquette, ETIQUETTE_ZONE "1", TAILLE_MARQUE + 1);
    etiquette[TAILLE_MARQUE - 1] = (char)(z < 9 ? '1' + z : 'A' + z - 9);
}

static void entete_ecrire(sortie_t *s, const fson_son_t *son, uint32_t taille)
{
    uint8_t o[FSON_ENTETE] = { 0 };
    memcpy(o + E_MARQUE, MARQUE, TAILLE_MARQUE);
    mettre16(o + E_VERSION, FSON_VERSION);
    mettre32(o + E_TAILLE, taille);
    nom_regler((char *)o + E_NOM, son->nom);
    if (son->sample)
    {
        o[E_FORME] = FSON_SAMPLE;
        o[E_ZONES] = son->sample->nb_zones;
        o[E_CANAUX] = son->sample->canaux;
        mettre16(o + E_FREQUENCE, son->sample->frequence);
        mettre32(o + E_POIDS, fson_poids(son->sample));
    }
    mettre32(o + E_CRC, fson_crc(0, o, E_CRC));
    sortir(s, o, sizeof(o));
}

static void champs_ecrire(sortie_t *s, const fson_sample_t *sample)
{
    uint8_t o[SAMP_MAX] = { 0 };
    mettre16(o + S_FREQUENCE, sample->frequence);
    o[S_CANAUX] = sample->canaux;
    o[S_ZONES] = sample->nb_zones;
    for (int i = 0; i < sample->nb_zones; i++)
    {
        uint8_t *z = o + S_OCTETS + i * Z_OCTETS;
        z[Z_RACINE] = sample->zones[i].racine;
        z[Z_CENTIEMES] = (uint8_t)sample->zones[i].centiemes;
        z[Z_DERNIERE] = sample->zones[i].derniere;
        mettre32(z + Z_TETE, sample->zones[i].tete);
        mettre32(z + Z_BOUCLE, sample->zones[i].boucle);
    }
    morceau_ecrire(s, ETIQUETTE_SAMPLE, o, (uint32_t)(S_OCTETS + sample->nb_zones * Z_OCTETS));
}

static void etiquette_octets(const fson_etiquette_t *e, uint8_t o[Q_OCTETS])
{
    fson_etiquette_t propre;
    char texte[FSON_ETIQUETTE];
    memcpy(texte, e->texte, FSON_ETIQUETTE);
    texte[FSON_ETIQUETTE - 1] = 0;
    fson_etiquette_regler(&propre, e->favori, texte);
    memset(o, 0, Q_OCTETS);
    o[Q_FAVORI] = propre.favori;
    memcpy(o + Q_TEXTE, propre.texte, FSON_ETIQUETTE);
}

// Ce que le sampler ajoute à un sample, avant ses zones : TakoTakt DS le
// trouve sans passer par les échantillons.
static void sampler_ecrire(sortie_t *s, const fson_son_t *son)
{
    if (son->table)
    {
        uint8_t o[W_OCTETS] = { 0 };
        mettre16(o + W_CYCLE, son->table->cycle);
        mettre16(o + W_CYCLES, son->table->nb_cycles);
        morceau_ecrire(s, ETIQUETTE_TABLE, o, sizeof(o));
    }
    if (son->grain)
    {
        uint8_t o[GRAIN_OCTETS];
        memcpy(o, son->grain, GRAIN_OCTETS);
        grain_octets_borner(o);
        morceau_ecrire(s, ETIQUETTE_GRAIN, o, sizeof(o));
    }
    if (son->tempo)
    {
        uint8_t o[T_OCTETS] = { 0 };
        mettre32(o + T_TEMPO, son->tempo->milli_bpm);
        mettre16(o + T_TEMPS, son->tempo->temps);
        morceau_ecrire(s, ETIQUETTE_TEMPO, o, sizeof(o));
    }
}

fson_etat_t fson_ecrire(const fson_son_t *son, fson_ecrire_t ecrire, void *ctx)
{
    uint32_t taille = fson_taille(son);
    if (!taille)
        return FSON_INVALIDE;
    sortie_t s = { .ecrire = ecrire, .ctx = ctx, .ok = true };
    entete_ecrire(&s, son, taille);
    // Ce que lit TakoTakt DS d'abord ; ce qui n'est qu'au Lab ensuite.
    morceau_ecrire(&s, ETIQUETTE_PATCH, son->patch->p, NB_PARAMS);
    if (son->etiquette)
    {
        uint8_t o[Q_OCTETS];
        etiquette_octets(son->etiquette, o);
        morceau_ecrire(&s, ETIQUETTE_RANGER, o, sizeof(o));
    }
    if (son->sample)
    {
        champs_ecrire(&s, son->sample);
        sampler_ecrire(&s, son);
        for (int i = 0; i < son->sample->nb_zones; i++)
        {
            char etiquette[TAILLE_MARQUE + 1];
            etiquette_zone(etiquette, i);
            morceau_ecrire(&s, etiquette, son->zones[i], fson_octets_zone(son->sample, i));
        }
    }
    if (son->recette_octets)
        morceau_ecrire(&s, ETIQUETTE_RECETTE, son->recette, son->recette_octets);
    if (son->prise_trames)
        morceau_ecrire(&s, ETIQUETTE_PRISE, son->prise, son->prise_trames * (uint32_t)sizeof(int16_t));
    for (int i = 0; i < FSON_PRISES_MAX; i++)
    {
        if (!son->prises[i].trames)
            continue;
        char etiquette[8] = ETIQUETTE_PRISES "00";
        etiquette[2] = (char)('0' + (i + 1) / 10);
        etiquette[3] = (char)('0' + (i + 1) % 10);
        uint8_t o[R_OCTETS] = { 0 };
        mettre16(o + R_FREQUENCE, son->prises[i].frequence);
        mettre32(o + R_TRAMES, son->prises[i].trames);
        morceau_ecrire_en_deux(&s, etiquette, o, sizeof(o), son->prises_ech[i],
                               son->prises[i].trames * (uint32_t)sizeof(int16_t));
    }
    return s.ok ? FSON_OK : FSON_CARTE;
}

fson_etat_t fson_renommer(uint8_t entete[FSON_ENTETE], const char *nom)
{
    fson_etat_t etat = entete_marque(entete);
    if (etat != FSON_OK)
        return etat;
    nom_regler((char *)entete + E_NOM, nom);
    mettre32(entete + E_CRC, fson_crc(0, entete, E_CRC));
    return FSON_OK;
}

// Ranger un son

uint32_t fson_etiquette_ou(const fson_lecteur_t *l)
{
    return l->m_etiquette.ou ? l->m_etiquette.ou - M_CONTENU : 0;
}

static bool ecrire_morceau(void *ctx, const void *octets, uint32_t n)
{
    uint8_t **ou = ctx;
    memcpy(*ou, octets, n);
    *ou += n;
    return true;
}

void fson_etiquette_morceau(const fson_etiquette_t *e, uint8_t morceau[FSON_ETIQ_MORCEAU])
{
    uint8_t o[Q_OCTETS], *ou = morceau;
    sortie_t s = { .ecrire = ecrire_morceau, .ctx = &ou, .ok = true };
    etiquette_octets(e, o);
    morceau_ecrire(&s, ETIQUETTE_RANGER, o, sizeof(o));
}

fson_etat_t fson_recopier(const fson_lecteur_t *l, const char *nom, const fson_etiquette_t *e,
                          fson_ecrire_t ecrire, void *ctx, void *tampon, uint32_t n)
{
    if (!l->patch.ou)
        return FSON_ABSENT;         // rien d'ouvert
    if (!tampon || n == 0)
        return FSON_PLACE;
    const bool ajoute = e && !l->m_etiquette.ou;
    if (ajoute && l->entete.octets > FSON_OCTETS_MAX - FSON_ETIQ_MORCEAU)
        return FSON_INVALIDE;
    uint8_t o[FSON_ENTETE], etiq[FSON_ETIQ_MORCEAU];
    if (!l->lire(l->ctx, 0, o, sizeof(o)))
        return FSON_CARTE;
    if (entete_marque(o) != FSON_OK)
        return FSON_ABIME;
    if (nom)
        nom_regler((char *)o + E_NOM, nom);
    mettre32(o + E_TAILLE, l->entete.octets + (ajoute ? FSON_ETIQ_MORCEAU : 0));
    mettre32(o + E_CRC, fson_crc(0, o, E_CRC));
    sortie_t s = { .ecrire = ecrire, .ctx = ctx, .ok = true };
    sortir(&s, o, sizeof(o));
    if (e)
        fson_etiquette_morceau(e, etiq);
    if (ajoute)
        sortir(&s, etiq, sizeof(etiq));
    fson_morceau_t m;
    for (uint32_t position = FSON_ENTETE; position < l->entete.octets && s.ok; position = morceau_suivant(&m))
    {
        uint8_t etiquette[TAILLE_MARQUE];
        fson_etat_t etat = morceau_trouver(l->lire, l->ctx, l->entete.octets, position, etiquette, &m);
        if (etat != FSON_OK)
            return etat;
        if (e && m.ou == l->m_etiquette.ou)
        {
            sortir(&s, etiq, sizeof(etiq));
            continue;
        }
        // Tel quel : son début (vérifié à l'instant), son contenu, ses zéros et son CRC.
        memcpy(o + M_ETIQUETTE, etiquette, TAILLE_MARQUE);
        mettre32(o + M_TAILLE, m.taille);
        mettre32(o + M_CRC, fson_crc(0, o, M_CRC));
        sortir(&s, o, M_CONTENU);
        uint32_t crc = 0, ou = m.ou;
        for (uint32_t fait = 0; fait < m.taille && s.ok; )
        {
            uint32_t k = pas_bloc(ou, m.taille - fait);
            k = k < n ? k : n;
            if (!l->lire(l->ctx, ou, tampon, k))
                return FSON_CARTE;
            crc = fson_crc(crc, tampon, k);
            sortir(&s, tampon, k);
            ou += k;
            fait += k;
        }
        if (!s.ok)
            break;      // la carte n'écrit plus : le contenu n'a pas été lu jusqu'au bout
        uint8_t fin[3 + M_FIN];
        uint32_t b = bourre(m.taille);
        if (!l->lire(l->ctx, ou, fin, b + M_FIN))
            return FSON_CARTE;
        if (fson_crc(crc, fin, b) != lire32(fin + b))
            return FSON_ABIME;
        sortir(&s, fin, b + M_FIN);
    }
    return s.ok ? FSON_OK : FSON_CARTE;
}

#endif
