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

#define MARQUE "TSON"
// Les étiquettes ; celles des zones, « ZON1 » à « ZON8 », se composent.
#define ETIQUETTE_PATCH "PATC"
#define ETIQUETTE_SAMPLE "SAMP"
#define ETIQUETTE_RECETTE "LABO"
#define ETIQUETTE_PRISE "PRIS"
#define ETIQUETTE_ZONE "ZON"
#define TAILLE_MARQUE 4         // celle d'une étiquette aussi

// Les fréquences sont celles du bus, divisé par 2048 et 1024.
_Static_assert(HORLOGE_BUS / TOPS_PAR_TRAME == FSON_FREQ_HAUTE, "la fréquence du son de la DS");
_Static_assert(HORLOGE_BUS / (2 * TOPS_PAR_TRAME) == FSON_FREQ_BASSE, "la moitié de la fréquence du son de la DS");
// Les échantillons passent tels quels de la carte à la mémoire.
_Static_assert(__BYTE_ORDER__ == __ORDER_LITTLE_ENDIAN__, "un .son est petit-boutiste");
_Static_assert(NB_PARAMS == 40, "un réglage ajouté : une version de plus, et compléter ceux d'avant dans fson_lire_patch");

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

static bool forme_valide(uint32_t frequence, int canaux, int nb_zones)
{
    return (frequence == FSON_FREQ_BASSE || frequence == FSON_FREQ_HAUTE)
        && (canaux == 1 || canaux == 2) && nb_zones >= 1 && nb_zones <= FSON_ZONES_MAX;
}

// Les mêmes règles pour ce qu'on lit et ce qu'on écrit. Le poids, lui, se
// compare à la taille du fichier : en 64 bits, des tailles folles ne
// retombent pas sur une taille juste.
static bool champs_valides(const fson_sample_t *s)
{
    if (!forme_valide(s->frequence, s->canaux, s->nb_zones))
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

fson_etat_t fson_lire_entete(fson_lire_t lire, void *ctx, uint32_t taille, fson_entete_t *e)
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
    bool bon = lu.forme == FSON_SAMPLE
                   ? forme_valide(lu.frequence, lu.canaux, lu.nb_zones) && lu.poids > 0 && lu.poids < taille
                   : lu.forme == FSON_PATCH && !lu.nb_zones && !lu.canaux && !lu.frequence && !lu.poids;
    if (!bon)
        return FSON_ABIME;
    *e = lu;
    return FSON_OK;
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
// rien garder.
static fson_etat_t contenu_lire(const fson_lecteur_t *l, const fson_morceau_t *m, uint8_t *memoire,
                                uint8_t *tampon, uint32_t n)
{
    uint32_t crc = 0, position = m->ou, fait = 0;
    fson_etat_t etat = FSON_OK;
    while (fait < m->taille && etat == FSON_OK)
    {
        uint32_t k = pas_bloc(position, m->taille - fait);
        if (tampon && k > n)
            k = n;
        uint8_t *ou = tampon ? tampon : memoire + fait;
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
    if (etat != FSON_OK && !tampon && m->taille)
        memset(memoire, 0, m->taille);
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
    int z = etiquette[TAILLE_MARQUE - 1] - '1';
    if (!memcmp(etiquette, ETIQUETTE_ZONE, TAILLE_MARQUE - 1) && z >= 0 && z < FSON_ZONES_MAX)
        return &l->zones[z];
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
        fson_etat_t etat = contenu_lire(l, champs, o, NULL, 0);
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
        if (!champs_valides(s) || poids(s) != l->entete.poids)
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

static fson_etat_t ouvrir(fson_lecteur_t *l, uint32_t taille)
{
    fson_etat_t etat = fson_lire_entete(l->lire, l->ctx, taille, &l->entete);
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
    if (l->patch.taille != NB_PARAMS || l->prise.taille % sizeof(int16_t))
        return FSON_ABIME;
    l->recette_octets = l->recette.taille;
    l->prise_trames = l->prise.taille / sizeof(int16_t);
    return champs_lire(l, &champs);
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
    return contenu_lire(l, m, memoire, NULL, 0);
}

fson_etat_t fson_lire_patch(const fson_lecteur_t *l, patch_t *patch)
{
    uint8_t o[NB_PARAMS];
    fson_etat_t etat = morceau_lire(l, &l->patch, o, sizeof(o));
    if (etat != FSON_OK)
        return etat;
    for (int i = 0; i < NB_PARAMS; i++)
        patch->p[i] = (uint8_t)borner(o[i], 0, PARAMS[i].max);
    return FSON_OK;
}

fson_etat_t fson_lire_zone(const fson_lecteur_t *l, int z, int16_t *echantillons, uint32_t max)
{
    if (z < 0 || z >= FSON_ZONES_MAX)
        return FSON_ABSENT;
    return morceau_lire(l, &l->zones[z], echantillons, max);
}

fson_etat_t fson_lire_recette(const fson_lecteur_t *l, void *octets, uint32_t max)
{
    return morceau_lire(l, &l->recette, octets, max);
}

fson_etat_t fson_lire_prise(const fson_lecteur_t *l, int16_t *trames, uint32_t max_trames)
{
    return morceau_lire(l, &l->prise, trames, (uint64_t)max_trames * sizeof(int16_t));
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
            etat = contenu_lire(l, &m, NULL, tampon, n);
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

static void morceau_ecrire(sortie_t *s, const char *etiquette, const void *contenu, uint32_t n)
{
    uint8_t o[M_CONTENU];
    memcpy(o + M_ETIQUETTE, etiquette, TAILLE_MARQUE);
    mettre32(o + M_TAILLE, n);
    mettre32(o + M_CRC, fson_crc(0, o, M_CRC));
    sortir(s, o, sizeof(o));
    const uint8_t *c = contenu;
    uint32_t crc = 0;
    for (uint32_t fait = 0; fait < n && s->ok; )
    {
        uint32_t k = pas_bloc(s->position, n - fait);
        crc = fson_crc(crc, c + fait, k);
        sortir(s, c + fait, k);
        fait += k;
    }
    uint8_t fin[3 + M_FIN] = { 0 };
    uint32_t b = bourre(n);
    mettre32(fin + b, fson_crc(crc, fin, b));
    sortir(s, fin, b + M_FIN);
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
        if (!champs_valides(s->sample))
            return 0;
        n += octets_morceau((uint64_t)(S_OCTETS + s->sample->nb_zones * Z_OCTETS));
        for (int z = 0; z < s->sample->nb_zones; z++)
        {
            if (!s->zones[z])
                return 0;
            n += octets_morceau(octets_zone(s->sample, z));
        }
    }
    return n <= FSON_OCTETS_MAX ? (uint32_t)n : 0;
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

static void champs_ecrire(sortie_t *s, const fson_sample_t *sample, const int16_t *const zones[FSON_ZONES_MAX])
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
    for (int i = 0; i < sample->nb_zones; i++)
    {
        char etiquette[] = ETIQUETTE_ZONE "1";
        etiquette[TAILLE_MARQUE - 1] = (char)('1' + i);
        morceau_ecrire(s, etiquette, zones[i], fson_octets_zone(sample, i));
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
    if (son->sample)
        champs_ecrire(&s, son->sample, son->zones);
    if (son->recette_octets)
        morceau_ecrire(&s, ETIQUETTE_RECETTE, son->recette, son->recette_octets);
    if (son->prise_trames)
        morceau_ecrire(&s, ETIQUETTE_PRISE, son->prise, son->prise_trames * (uint32_t)sizeof(int16_t));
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

#endif
