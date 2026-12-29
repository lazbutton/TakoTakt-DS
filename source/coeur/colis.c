// TakoTakt DS : envoyer un projet et ses sons à TakoTakt Atelier (voir colis.h).

#include <string.h>
#include <strings.h>

#include "colis.h"

#define VERSION_COLIS 1
#define TOPS_MS(ms) ((uint64_t)(ms) * (uint64_t)HORLOGE_BUS / 1000)

// Tout paquet commence par « TC », sa sorte, la version, et le numéro de l'envoi.
// Les nombres sont petit-boutistes. (Un changement ici se reporte dans
// mac/app/src/principal/colis.ts, et monte VERSION_COLIS.)
enum
{
    P_MAGIE = 0,
    P_SORTE = 2,        // SORTE_…
    P_VERSION = 3,
    P_NUMERO = 4,       // 4 octets
    P_FIN = 8,
};
enum
{
    SORTE_OFFRE = 'O',      // la DS : ce qu'elle a
    SORTE_MORCEAU = 'M',    // la DS : des octets d'un fichier
    SORTE_ADIEU = 'A',      // la DS : l'envoi est arrêté
    SORTE_DEMANDE = 'D',    // l'Atelier : les morceaux qu'il veut
    SORTE_FINI = 'F',       // l'Atelier : il a tout (1), ou ne sait pas le lire (2)
};

enum
{
    O_NB = 8,           // les fichiers, le projet compris
    O_CONSOLE = 12,     // NOM_MAX octets
    O_NOM = O_CONSOLE + NOM_MAX,    // celui du projet, NOM_MAX octets
    O_FICHIERS = O_NOM + NOM_MAX,   // chacun : sa taille (4 octets), son nom (FICHIER_MAX)
    O_FICHIER = 4 + FICHIER_MAX,
};
_Static_assert(O_FICHIERS + COLIS_FICHIERS_MAX * O_FICHIER <= COLIS_PAQUET, "une offre tient dans un paquet");

enum
{
    M_FICHIER = 8,
    M_NB = 10,          // 2 octets ; 0 : ils ne se lisent pas
    M_POSITION = 12,    // 4 octets
    M_OCTETS = 16,
};
_Static_assert(M_OCTETS == COLIS_ENTETE, "l'en-tête d'un morceau");

enum
{
    D_FICHIER = 8,
    D_ECART = 9,        // les ms entre deux morceaux ; 0 : COLIS_ECART_MS
    D_MORCEAU = 10,     // 2 octets : la taille d'un morceau, au plus COLIS_MORCEAU
    D_POSITION = 12,    // 4 octets : celle du premier
    D_VOULUS = 16,      // 4 octets : le bit i demande le i-ième après lui
    D_ACQUIS = 20,      // 4 octets
    D_TOTAL = 24,       // 4 octets
    D_FIN = 28,
};

enum { F_ETAT = 8, F_FIN = 9 };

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

static void entete(uint8_t *b, int sorte, uint32_t numero)
{
    b[P_MAGIE] = 'T';
    b[P_MAGIE + 1] = 'C';
    b[P_SORTE] = (uint8_t)sorte;
    b[P_VERSION] = VERSION_COLIS;
    mettre32(b + P_NUMERO, numero);
}

void colis_init(colis_t *c)
{
    memset(c, 0, sizeof(*c));
}

int colis_sons(const projet_t *p, char noms[COLIS_SONS_MAX][FICHIER_MAX])
{
    const char *tous[COLIS_SONS_MAX];
    int n = 0, nb = 0;
    for (int t = 0; t < NB_PISTES; t++)
        tous[n++] = p->samples[t];
    for (int t = 0; t < NB_PISTES; t++)
        tous[n++] = p->samples2[t];
    for (int f = 0; f < NB_FUTS; f++)
        tous[n++] = p->samples_futs[f];
    for (int i = 0; i < n; i++)
    {
        bool la = !tous[i][0];
        for (int k = 0; k < nb && !la; k++)
            la = !strncmp(noms[k], tous[i], FICHIER_MAX);
        if (la)
            continue;
        memset(noms[nb], 0, FICHIER_MAX);
        memcpy(noms[nb], tous[i], strnlen(tous[i], FICHIER_MAX - 1));
        nb++;
    }
    return nb;
}

void colis_renommer(projet_t *p, const char *avant, const char *apres)
{
    char *tous[COLIS_SONS_MAX];
    int n = 0;
    for (int t = 0; t < NB_PISTES; t++)
    {
        tous[n++] = p->samples[t];
        tous[n++] = p->samples2[t];
    }
    for (int f = 0; f < NB_FUTS; f++)
        tous[n++] = p->samples_futs[f];
    for (int i = 0; i < n; i++)
        if (!strncasecmp(tous[i], avant, FICHIER_MAX))      // la carte ne distingue pas Aurora d'aurora
        {
            memset(tous[i], 0, FICHIER_MAX);
            memcpy(tous[i], apres, strnlen(apres, FICHIER_MAX - 1));
        }
}

void colis_offrir(colis_t *c, uint32_t numero, const char *console, const projet_t *p, const char *fichier,
                  const colis_fichier_t *sons, int nb, colis_lire_t lire, void *ctx, uint64_t t)
{
    colis_init(c);
    c->etat = COLIS_OFFERT;
    c->numero = numero;
    memcpy(c->console, console, strnlen(console, NOM_MAX - 1));
    c->projet = *p;
    c->fichiers[0].octets = sizeof(projet_t);
    if (fichier[0])
        memcpy(c->fichiers[0].nom, fichier, strnlen(fichier, FICHIER_MAX - 1));
    else
        projet_fichier_de(p->nom, c->fichiers[0].nom);
    c->nb = 1;
    for (int i = 0; i < nb && c->nb < COLIS_FICHIERS_MAX; i++)
        c->fichiers[c->nb++] = sons[i];
    c->lire = lire;
    c->ctx = ctx;
    c->t_debut = c->t_vu = t;
    c->t_offre = t - TOPS_MS(COLIS_OFFRE_MS);       // la première part tout de suite
    c->t_cadence = t;
}

static int offre(const colis_t *c, uint8_t *b)
{
    const int n = O_FICHIERS + c->nb * O_FICHIER;
    memset(b, 0, (size_t)n);
    entete(b, SORTE_OFFRE, c->numero);
    b[O_NB] = (uint8_t)c->nb;
    memcpy(b + O_CONSOLE, c->console, NOM_MAX);
    memcpy(b + O_NOM, c->projet.nom, NOM_MAX);
    for (int i = 0; i < c->nb; i++)
    {
        uint8_t *f = b + O_FICHIERS + i * O_FICHIER;
        mettre32(f, c->fichiers[i].octets);
        memcpy(f + 4, c->fichiers[i].nom, FICHIER_MAX);
    }
    return n;
}

// Le premier morceau qui reste de la demande ; ceux d'après la fin du fichier
// n'existent pas.
static int morceau(colis_t *c, uint8_t *b)
{
    while (c->d_reste)
    {
        const int i = __builtin_ctz(c->d_reste);
        c->d_reste &= c->d_reste - 1;
        const uint32_t taille = c->fichiers[c->d_fichier].octets;
        const uint64_t ici = (uint64_t)c->d_position + (uint32_t)i * c->d_morceau;
        if (ici >= taille)
            continue;
        const uint32_t position = (uint32_t)ici, reste = taille - position;
        uint32_t n = reste < c->d_morceau ? reste : c->d_morceau;
        entete(b, SORTE_MORCEAU, c->numero);
        b[M_FICHIER] = c->d_fichier;
        b[M_FICHIER + 1] = 0;
        mettre32(b + M_POSITION, position);
        if (c->d_fichier == 0)
            memcpy(b + M_OCTETS, (const uint8_t *)&c->projet + position, n);
        else if (!c->lire || !c->lire(c->ctx, c->d_fichier - 1, position, b + M_OCTETS, n))
            n = 0;
        mettre16(b + M_NB, n);
        c->morceaux++;
        return M_OCTETS + (int)n;
    }
    return 0;
}

int colis_paquet(colis_t *c, uint64_t t, uint8_t buf[COLIS_PAQUET])
{
    if (c->etat == COLIS_RIEN && c->adieux)
    {
        c->adieux--;
        entete(buf, SORTE_ADIEU, c->numero);
        return P_FIN;
    }
    if (!colis_actif(c))
        return 0;
    if (c->etat == COLIS_OFFERT && t - c->t_debut >= TOPS_MS(COLIS_SANS_REPONSE_MS))
    {
        c->etat = COLIS_SANS_REPONSE;
        return 0;
    }
    if (c->etat == COLIS_EN_COURS && t - c->t_vu >= TOPS_MS(COLIS_PERDU_MS))
    {
        c->etat = COLIS_PERDU;
        return 0;
    }
    if (c->d_reste)
    {
        // La cadence ; après une attente, quelques-uns d'affilée.
        const uint64_t ecart = TOPS_MS(c->d_ecart ? c->d_ecart : COLIS_ECART_MS);
        if (t - c->t_cadence > COLIS_RAFALE * ecart)
            c->t_cadence = t - COLIS_RAFALE * ecart;
        if (t - c->t_cadence < ecart)
            return 0;
        c->t_cadence += ecart;
        const int n = morceau(c, buf);
        if (n)
            return n;
    }
    // Plus rien à envoyer : l'offre, tant qu'aucun Atelier ne l'a prise ; puis
    // s'il se tait, au cas où sa demande, ou son « fini », se serait perdue.
    if (t - c->t_offre < TOPS_MS(COLIS_OFFRE_MS)
        || (c->etat == COLIS_EN_COURS && t - c->t_vu < TOPS_MS(COLIS_OFFRE_MS)))
        return 0;
    c->t_offre = t;
    return offre(c, buf);
}

bool colis_a_tous(const colis_t *c)
{
    return c->etat == COLIS_OFFERT;
}

bool colis_recevoir(colis_t *c, const uint8_t *buf, int len, uint64_t t)
{
    if (!colis_actif(c) || len < P_FIN || buf[P_MAGIE] != 'T' || buf[P_MAGIE + 1] != 'C'
        || buf[P_VERSION] != VERSION_COLIS || lire32(buf + P_NUMERO) != c->numero)
        return false;
    if (buf[P_SORTE] == SORTE_FINI && len >= F_FIN)
    {
        c->etat = buf[F_ETAT] == 1 ? COLIS_RECU : COLIS_REFUSE;
        c->d_reste = 0;
        return true;
    }
    if (buf[P_SORTE] != SORTE_DEMANDE || len < D_FIN)
        return false;
    const uint32_t taille = lire16(buf + D_MORCEAU);
    if (buf[D_FICHIER] >= c->nb || taille == 0 || taille > COLIS_MORCEAU)
        return false;
    c->etat = COLIS_EN_COURS;
    c->t_vu = t;
    // Elle remplace celle d'avant : l'Atelier redit tout ce qui lui manque.
    c->d_fichier = buf[D_FICHIER];
    c->d_ecart = buf[D_ECART];
    c->d_morceau = (uint16_t)taille;
    c->d_position = lire32(buf + D_POSITION);
    c->d_reste = lire32(buf + D_VOULUS);
    c->acquis = lire32(buf + D_ACQUIS);
    c->total = lire32(buf + D_TOTAL);
    return true;
}

void colis_arreter(colis_t *c)
{
    c->adieux = c->etat == COLIS_EN_COURS ? 3 : 0;
    c->etat = COLIS_RIEN;
    c->d_reste = 0;
}

int colis_pour_cent(const colis_t *c)
{
    if (c->etat == COLIS_RECU)
        return 100;
    if (!c->total)
        return 0;
    const uint32_t v = (uint32_t)((uint64_t)c->acquis * 100 / c->total);
    return (int)(v < 100 ? v : 99);
}
