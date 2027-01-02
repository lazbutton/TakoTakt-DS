// TakoTakt DS : envoyer un projet d'une DS à l'autre (voir envoi.h).

#include <string.h>

#include "envoi.h"

// 2 : des morceaux de 228 octets (le projet de la version 9). Une DS d'avant
// ne lit pas ces paquets, ni la nouvelle les siens : entre elles, l'envoi
// n'aboutit pas (« perdu », au bout de ENVOI_ABANDON_MS). La version 11 du projet tient dans plus de 16 morceaux : une DS
// d'avant elle refuse sa taille, et l'envoi se perd de même ; dans l'autre sens, rien ne change.
#define VERSION_ENVOI 2
#define TOPS_MS(ms) ((int64_t)(ms) * (int64_t)HORLOGE_BUS / 1000)

// Un morceau : ses octets.
enum
{
    M_MAGIE = 0,        // « TP »
    M_VERSION = 2,
    M_NUMERO = 3,       // celui de l'envoi
    M_INDEX = 4,        // le morceau, 0 à nb − 1
    M_NB = 5,
    M_TAILLE = 6,       // 2 octets
    M_CRC = 8,          // 4 octets
    M_OCTETS = 12,      // ENVOI_ENTETE
};
_Static_assert(M_OCTETS == ENVOI_ENTETE, "l'en-tête d'un morceau");

// Un accusé : ses octets.
enum
{
    A_MAGIE = 0,        // « TQ »
    A_VERSION = 2,
    A_NUMERO = 3,
    A_TAILLE = 4,       // 2 octets
    A_CRC = 6,          // 4 octets
    A_ACQUIS = 10,      // 2 octets : bit i, le morceau i
    A_ETAT = 12,        // 0 : en cours ; ENVOI_RECU ou ENVOI_ILLISIBLE
    A_ACQUIS_SUITE = 13,    // 2 octets : bit i, le morceau 16 + i
    A_FIN = 15,
};
_Static_assert(A_FIN <= ENVOI_TAILLE_ACCUSE, "un accusé");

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

// Tous les morceaux d'un envoi de nb morceaux.
static uint32_t tous(int nb)
{
    return nb >= 32 ? 0xFFFFFFFFu : (1u << nb) - 1u;
}

static int compter(uint32_t m)
{
    return __builtin_popcount(m);
}

// Le premier morceau de m (non vide) après le morceau i, en revenant au
// début.
static int apres(uint32_t m, int i)
{
    uint32_t ensuite = m & ~((2u << i) - 1u);
    return __builtin_ctz(ensuite ? ensuite : m);
}

// Les octets du morceau i.
static int longueur_morceau(int i, int nb, int taille)
{
    return i < nb - 1 ? ENVOI_MORCEAU : taille - (nb - 1) * ENVOI_MORCEAU;
}

// CRC-32 (celui de zip et de PNG).
uint32_t envoi_crc(const uint8_t *o, size_t n)
{
    uint32_t c = 0xFFFFFFFFu;
    for (size_t i = 0; i < n; i++)
    {
        c ^= o[i];
        for (int k = 0; k < 8; k++)
            c = (c >> 1) ^ (0xEDB88320u & (0u - (c & 1u)));
    }
    return ~c;
}

int envoi_sorte(const uint8_t *buf, int len)
{
    if (!buf || len < 3 || buf[0] != 'T')
        return PAQUET_AUTRE;
    if (buf[1] == 'K')
        return PAQUET_ENSEMBLE;
    if (buf[2] != VERSION_ENVOI)
        return PAQUET_AUTRE;
    if (buf[1] == 'P' && len >= ENVOI_ENTETE)
        return PAQUET_MORCEAU;
    if (buf[1] == 'Q' && len >= ENVOI_TAILLE_ACCUSE)
        return PAQUET_ACCUSE;
    return PAQUET_AUTRE;
}

void envoi_init(envoi_t *v)
{
    memset(v, 0, sizeof(*v));
}

// Le chef

void envoi_projet(envoi_t *v, const projet_t *p, uint16_t membres, uint64_t t)
{
    v->numero++;
    v->taille = (uint16_t)sizeof(projet_t);
    v->nb = (uint8_t)((v->taille + ENVOI_MORCEAU - 1) / ENVOI_MORCEAU);
    memset(v->octets, 0, sizeof(v->octets));
    memcpy(v->octets, p, sizeof(projet_t));
    v->crc = envoi_crc(v->octets, v->taille);
    memcpy(v->nom, p->nom, NOM_MAX);
    v->nom[NOM_MAX - 1] = 0;
    v->actif = false;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        envoi_membre_t *m = &v->membres[aid];
        memset(m, 0, sizeof(*m));
        if ((membres >> aid) & 1)
        {
            m->etat = ENVOI_EN_COURS;
            m->t_progres = t;
            v->actif = true;
        }
    }
    v->suivant = 0;
    v->t_cadence = 0;   // les premiers paquets partent tout de suite
}

int envoi_paquet(envoi_t *v, uint64_t t, uint16_t la, int *aid, uint8_t buf[ENVOI_TAILLE_PAQUET])
{
    if (!v->actif)
        return 0;
    const int64_t ecart = TOPS_MS(ENVOI_ECART_MS);
    if (v->t_cadence && (int64_t)(t - v->t_cadence) < ecart)
        return 0;
    bool encore = false;
    for (int k = 0; k < ENS_MEMBRES_MAX; k++)
    {
        int a = 1 + (v->suivant + k) % ENS_MEMBRES_MAX;
        envoi_membre_t *m = &v->membres[a];
        if (m->etat != ENVOI_EN_COURS)
            continue;
        if (!((la >> a) & 1) || (int64_t)(t - m->t_progres) > TOPS_MS(ENVOI_ABANDON_MS))
        {
            m->etat = ENVOI_PERDU;
            continue;
        }
        encore = true;
        uint32_t manque = tous(v->nb) & ~m->acquis & ~m->envoyes;
        int i;
        if (manque)
            i = __builtin_ctz(manque);
        else if (m->tour < ENVOI_TOUR_MIN && (manque = tous(v->nb) & ~m->acquis) != 0)
        {
            // Il en manquait peu : ils repartent chacun à son tour jusqu'à
            // ENVOI_TOUR_MIN paquets, plutôt qu'un seul par tour (avec des
            // pertes dans les deux sens, le dernier morceau attendrait
            // sinon plusieurs tours).
            i = apres(manque, m->dernier);
        }
        else
        {
            // Le tour est fini : le temps des accusés, puis un autre tour.
            if ((int64_t)(t - m->t_envoi) < TOPS_MS(ENVOI_TOUR_MS))
                continue;
            m->envoyes = 0;
            m->tour = 0;
            manque = tous(v->nb) & ~m->acquis;
            if (!manque)
                continue;
            i = __builtin_ctz(manque);
        }
        int n = longueur_morceau(i, v->nb, v->taille);
        buf[M_MAGIE] = 'T';
        buf[M_MAGIE + 1] = 'P';
        buf[M_VERSION] = VERSION_ENVOI;
        buf[M_NUMERO] = v->numero;
        buf[M_INDEX] = (uint8_t)i;
        buf[M_NB] = v->nb;
        mettre16(buf + M_TAILLE, v->taille);
        mettre32(buf + M_CRC, v->crc);
        memcpy(buf + M_OCTETS, v->octets + i * ENVOI_MORCEAU, (size_t)n);
        m->envoyes |= 1u << i;
        m->t_envoi = t;
        m->dernier = (uint8_t)i;
        if (m->tour < 255)
            m->tour++;
        // Le prochain paquet commence par le membre suivant ; la cadence
        // rattrape au plus ENVOI_RAFALE paquets en retard.
        v->suivant = (uint8_t)(a % ENS_MEMBRES_MAX);
        const uint64_t rafale = (uint64_t)(ENVOI_RAFALE * ecart);
        if (t > rafale && v->t_cadence < t - rafale)
            v->t_cadence = t - rafale;
        v->t_cadence += (uint64_t)ecart;
        v->paquets++;
        *aid = a;
        return ENVOI_ENTETE + n;
    }
    if (!encore)
        v->actif = false;
    return 0;
}

void envoi_accuse(envoi_t *v, int aid, const uint8_t *buf, int len, uint64_t t)
{
    if (aid < 1 || aid > ENS_MEMBRES_MAX || envoi_sorte(buf, len) != PAQUET_ACCUSE)
        return;
    if (buf[A_NUMERO] != v->numero || lire16(buf + A_TAILLE) != v->taille || lire32(buf + A_CRC) != v->crc)
        return;     // un autre envoi
    envoi_membre_t *m = &v->membres[aid];
    if (m->etat == ENVOI_RIEN)
        return;
    uint32_t a = (lire16(buf + A_ACQUIS) | lire16(buf + A_ACQUIS_SUITE) << 16) & tous(v->nb);
    bool progres = (a & ~m->acquis) != 0;
    if (progres)
        m->t_progres = t;
    m->acquis = a;
    uint8_t e = buf[A_ETAT];
    if (e == ENVOI_RECU || e == ENVOI_ILLISIBLE)
    {
        m->etat = e;
        m->acquis = tous(v->nb);
    }
    else if (m->etat == ENVOI_PERDU && progres)
    {
        // Revenu : l'envoi reprend pour lui.
        m->etat = ENVOI_EN_COURS;
        v->actif = true;
    }
}

int envoi_morceaux(const envoi_t *v, int aid)
{
    if (aid < 1 || aid > ENS_MEMBRES_MAX)
        return 0;
    return compter(v->membres[aid].acquis);
}

void envoi_arreter(envoi_t *v)
{
    v->actif = false;
    memset(v->membres, 0, sizeof(v->membres));
}

// Le membre

static int accuser(uint8_t accuse[ENVOI_TAILLE_ACCUSE], uint8_t num, uint16_t taille, uint32_t crc, uint32_t acquis,
                   uint8_t etat)
{
    memset(accuse, 0, ENVOI_TAILLE_ACCUSE);
    accuse[A_MAGIE] = 'T';
    accuse[A_MAGIE + 1] = 'Q';
    accuse[A_VERSION] = VERSION_ENVOI;
    accuse[A_NUMERO] = num;
    mettre16(accuse + A_TAILLE, taille);
    mettre32(accuse + A_CRC, crc);
    mettre16(accuse + A_ACQUIS, acquis);
    mettre16(accuse + A_ACQUIS_SUITE, acquis >> 16);
    accuse[A_ETAT] = etat;
    return ENVOI_TAILLE_ACCUSE;
}

int envoi_recevoir(envoi_t *v, const uint8_t *buf, int len, uint64_t t, const char *de,
                   uint8_t accuse[ENVOI_TAILLE_ACCUSE])
{
    if (envoi_sorte(buf, len) != PAQUET_MORCEAU)
        return 0;
    uint8_t num = buf[M_NUMERO], i = buf[M_INDEX], nb = buf[M_NB];
    uint16_t taille = (uint16_t)lire16(buf + M_TAILLE);
    uint32_t crc = lire32(buf + M_CRC);
    if (taille == 0 || taille > ENVOI_TAILLE_MAX || nb != (taille + ENVOI_MORCEAU - 1) / ENVOI_MORCEAU || i >= nb)
        return 0;
    int n = longueur_morceau(i, nb, taille);
    if (len < ENVOI_ENTETE + n)
        return 0;

    // Le dernier envoi fini : le chef n'a pas eu l'accusé, il l'aura.
    if (v->f_ok && num == v->f_numero && taille == v->f_taille && crc == v->f_crc)
        return accuser(accuse, num, taille, crc, tous(nb), v->f_etat);

    if (!v->r_actif || num != v->r_numero || taille != v->r_taille || crc != v->r_crc)
    {
        // Un nouvel envoi : il remplace celui en cours (pas le projet qui
        // attend, tant que le nouveau n'est pas fini).
        v->r_actif = true;
        v->r_numero = num;
        v->r_taille = taille;
        v->r_crc = crc;
        v->r_acquis = 0;
        memset(v->r_de, 0, sizeof(v->r_de));
        strncpy(v->r_de, de && de[0] ? de : "DS", NOM_MAX - 1);
    }
    memcpy(v->r_octets + i * ENVOI_MORCEAU, buf + M_OCTETS, (size_t)n);
    v->r_acquis |= 1u << i;
    v->r_vu = t;
    if (v->r_acquis != tous(nb))
        return accuser(accuse, num, taille, crc, v->r_acquis, 0);
    if (envoi_crc(v->r_octets, taille) != crc)
    {
        // Un morceau faux : tout se redemande.
        v->r_acquis = 0;
        v->crc_faux++;
        return accuser(accuse, num, taille, crc, 0, 0);
    }
    // Fini : relu comme un fichier de la carte.
    v->r_actif = false;
    v->f_ok = true;
    v->f_numero = num;
    v->f_taille = taille;
    v->f_crc = crc;
    if (projet_relire(v->r_octets, taille, &v->recu))
    {
        v->pret = true;
        strcpy(v->de, v->r_de);
        v->recus++;
        v->f_etat = ENVOI_RECU;
    }
    else
    {
        v->pret = false;
        v->illisibles++;
        v->f_etat = ENVOI_ILLISIBLE;
    }
    return accuser(accuse, num, taille, crc, tous(nb), v->f_etat);
}

bool envoi_arrive(const envoi_t *v, uint64_t t, int *recus, int *nb)
{
    *recus = compter(v->r_acquis);
    *nb = (v->r_taille + ENVOI_MORCEAU - 1) / ENVOI_MORCEAU;
    return v->r_actif && (int64_t)(t - v->r_vu) < TOPS_MS(ENVOI_MUET_MS);
}

void envoi_oublier(envoi_t *v)
{
    v->pret = false;
}
