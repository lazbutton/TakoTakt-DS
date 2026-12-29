// TakoTakt DS : envoyer un projet et ses sons à TakoTakt Atelier (voir colis.h).

#include <string.h>
#include <strings.h>

#include "colis.h"
#include "fichier_son.h"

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

    // Dans l'autre sens. Les nouvelles lettres gardent la version : un Atelier
    // d'avant les passe, une DS d'avant ne les dit pas.
    SORTE_PRETE = 'R',      // la DS : elle attend un morceau ; le numéro est son jeton
    SORTE_PROPOSE = 'P',    // l'Atelier : le sien
    SORTE_VEUT = 'W',       // la DS : les morceaux qu'elle veut, écrits comme une demande
                            // (l'Atelier répond par des SORTE_MORCEAU)
    SORTE_RANGE = 'S',      // la DS : c'est fini, et comment
                            // SORTE_ADIEU : l'un ou l'autre a arrêté
};

enum
{
    R_PROJET = 8,       // la version des projets qu'elle lit (PROJET_VERSION)
    R_CONSOLE = 12,     // NOM_MAX octets
    R_MEMOIRE = R_CONSOLE + NOM_MAX,    // 4 octets : les samples qu'elle tient, en octets
    R_FIN = R_MEMOIRE + 4,
};
enum
{
    E_NB = 8,           // les fichiers, le projet compris
    E_NOM = 12,         // celui du morceau, NOM_MAX octets
    E_FICHIERS = E_NOM + NOM_MAX,   // chacun : sa taille, son CRC, son empreinte (4 octets chaque), son nom (FICHIER_MAX)
    E_FICHIER = 12 + FICHIER_MAX,
};
_Static_assert(E_FICHIERS + COLIS_FICHIERS_MAX * E_FICHIER <= COLIS_PAQUET, "une proposition tient dans un paquet");
enum
{
    S_ETAT = 8,         // ARRIVEE_RANGEE…
    S_NOM = 12,         // FICHIER_MAX octets : le nom que le morceau a pris
    S_FIN = S_NOM + FICHIER_MAX,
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

// La i-ième place où un projet nomme un son : les pistes, leurs seconds, les fûts.
static const char *nom_du_son(const projet_t *p, int i)
{
    return i < NB_PISTES ? p->samples[i] : i < 2 * NB_PISTES ? p->samples2[i - NB_PISTES] : p->samples_futs[i - 2 * NB_PISTES];
}

// La carte ne distingue pas Aurora d'aurora : un seul fichier, un seul son.
static bool meme_son(const char *a, const char *b)
{
    return !strncasecmp(a, b, FICHIER_MAX);
}

int colis_sons(const projet_t *p, char noms[COLIS_SONS_MAX][FICHIER_MAX])
{
    int nb = 0;
    for (int i = 0; i < COLIS_SONS_MAX; i++)
    {
        const char *nom = nom_du_son(p, i);
        bool la = !nom[0];
        for (int k = 0; k < nb && !la; k++)
            la = meme_son(noms[k], nom);
        if (la)
            continue;
        memset(noms[nb], 0, FICHIER_MAX);
        memcpy(noms[nb], nom, strnlen(nom, FICHIER_MAX - 1));
        nb++;
    }
    return nb;
}

bool colis_nomme(const projet_t *p, const char *fichier)
{
    for (int i = 0; i < COLIS_SONS_MAX; i++)
        if (meme_son(nom_du_son(p, i), fichier))
            return true;
    return false;
}

void colis_renommer(projet_t *p, const char *avant, const char *apres)
{
    for (int i = 0; i < COLIS_SONS_MAX; i++)
    {
        char *nom = (char *)nom_du_son(p, i);
        if (!meme_son(nom, avant))
            continue;
        memset(nom, 0, FICHIER_MAX);
        memcpy(nom, apres, strnlen(apres, FICHIER_MAX - 1));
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

// ---- Dans l'autre sens.

#define REDIRE_MS 150           // rien n'est venu depuis : ce qui manque se redemande
#define ADIEUX 10               // redits : l'Atelier en entend un, même quand la radio en perd beaucoup
#define ADIEU_MS 40
enum { ECART_MIN = 4, ECART_DEPART = 6, ECART_MAX = 16 };

void arrivee_attendre(arrivee_t *a, uint32_t jeton, const char *console, uint8_t *fenetre, uint64_t t)
{
    memset(a, 0, sizeof(*a));
    a->etat = ARRIVEE_PRETE;
    a->jeton = jeton;
    memcpy(a->console, console, strnlen(console, NOM_MAX - 1));
    a->fenetre = fenetre;
    a->ecart = ECART_DEPART;
    a->t_debut = t;
    a->t_dit = t - TOPS_MS(COLIS_OFFRE_MS);         // le premier part tout de suite
}

// Un texte du réseau, dans « n » octets : entier, coupé au premier zéro, sans
// rien qui ne s'écrive pas.
static void texte_lire(char *vers, const uint8_t *b, int n)
{
    memset(vers, 0, (size_t)n);
    for (int i = 0; i < n - 1 && b[i]; i++)
        vers[i] = b[i] < 0x20 || b[i] == 0x7F ? ' ' : (char)b[i];
}

static bool proposition(arrivee_t *a, const uint8_t *b, int len)
{
    const int nb = len >= E_FICHIERS ? b[E_NB] : 0;
    if (nb < 1 || nb > COLIS_FICHIERS_MAX || len != E_FICHIERS + nb * E_FICHIER)
        return false;
    uint32_t total = 0;
    for (int i = 0; i < nb; i++)
    {
        const uint8_t *f = b + E_FICHIERS + i * E_FICHIER;
        arrivee_fichier_t *l = &a->fichiers[i];
        l->octets = lire32(f);
        l->crc = lire32(f + 4);
        l->empreinte = lire32(f + 8);
        memcpy(l->nom, f + 12, FICHIER_MAX);
        // Le projet tient dans une fenêtre, un son dans la mémoire de la DS ; un
        // nom ne mène nulle part ailleurs, et chacun n'y est qu'une fois.
        if (l->nom[FICHIER_MAX - 1] || !projet_fichier_valide(l->nom) || !l->octets
            || l->octets > (i ? FSON_OCTETS_MAX : ARRIVEE_FENETRE) || l->octets > UINT32_MAX - total)
            return false;
        for (int k = 1; k < i; k++)
            if (!strcasecmp(a->fichiers[k].nom, l->nom))
                return false;
        total += l->octets;
    }
    a->nb = nb;
    a->total = total;
    texte_lire(a->nom, b + E_NOM, NOM_MAX);
    return true;
}

// Les morceaux d'une fenêtre de n octets.
static uint32_t tous_ses_morceaux(uint32_t n)
{
    const uint32_t k = (n + COLIS_MORCEAU - 1) / COLIS_MORCEAU;
    return k >= COLIS_FENETRE ? 0xFFFFFFFFu : (1u << k) - 1;
}

static void fenetre_ouvrir(arrivee_t *a, uint64_t t)
{
    const uint32_t reste = a->fichiers[a->fichier].octets - a->position;
    a->n = reste < ARRIVEE_FENETRE ? reste : ARRIVEE_FENETRE;
    a->manquent = tous_ses_morceaux(a->n);
    a->demandes = 0;
    a->t_vu = t - TOPS_MS(REDIRE_MS);       // demandée tout de suite
    a->etat = ARRIVEE_EN_COURS;
}

void arrivee_demander(arrivee_t *a, int fichier, uint64_t t)
{
    if ((a->etat != ARRIVEE_PROPOSEE && a->etat != ARRIVEE_ENTIERE) || fichier < 0 || fichier >= a->nb)
        return;
    a->fichier = fichier;
    a->position = 0;
    a->t_mac = t;           // la carte a pris son temps : il ne s'est pas tu
    fenetre_ouvrir(a, t);
}

void arrivee_laisser(arrivee_t *a, int fichier)
{
    a->total -= a->fichiers[fichier].octets;
}

void arrivee_suivante(arrivee_t *a, uint64_t t)
{
    if (a->etat != ARRIVEE_PLEINE)
        return;
    a->position += a->n;
    a->t_mac = t;
    if (a->position < a->fichiers[a->fichier].octets)
        fenetre_ouvrir(a, t);
    else
        a->etat = ARRIVEE_ENTIERE;
}

bool arrivee_recevoir(arrivee_t *a, const uint8_t *buf, int len, uint64_t t)
{
    if (!arrivee_active(a) || len < P_FIN || buf[P_MAGIE] != 'T' || buf[P_MAGIE + 1] != 'C'
        || buf[P_VERSION] != VERSION_COLIS || lire32(buf + P_NUMERO) != a->jeton)
        return false;
    if (buf[P_SORTE] == SORTE_PROPOSE)
    {
        // Redite, tant que l'Atelier n'a pas entendu de demande : rien de neuf.
        if (a->etat != ARRIVEE_PRETE)
            return true;
        if (!proposition(a, buf, len))
            return false;
        a->etat = ARRIVEE_PROPOSEE;
        a->t_mac = t;
        return true;
    }
    if (a->etat == ARRIVEE_PRETE)
        return false;
    if (buf[P_SORTE] == SORTE_ADIEU)
    {
        a->etat = ARRIVEE_PERDUE;
        return true;
    }
    if (buf[P_SORTE] != SORTE_MORCEAU || len < M_OCTETS || len != M_OCTETS + (int)lire16(buf + M_NB))
        return false;
    a->t_mac = t;
    const uint32_t position = lire32(buf + M_POSITION), n = lire16(buf + M_NB);
    // Ce qu'elle a demandé, et rien d'autre : ce fichier, cette fenêtre, un morceau
    // entier à sa place. Le reste est un double, ou n'est pas à nous.
    if (a->etat != ARRIVEE_EN_COURS || buf[M_FICHIER] != a->fichier || position < a->position)
        return true;
    const uint32_t ou = position - a->position, rang = ou / COLIS_MORCEAU;
    if (ou % COLIS_MORCEAU || ou >= a->n || !(a->manquent >> rang & 1)
        || n != (a->n - ou < COLIS_MORCEAU ? a->n - ou : COLIS_MORCEAU))
        return true;
    memcpy(a->fenetre + ou, buf + M_OCTETS, n);
    a->manquent &= ~(1u << rang);
    a->acquis += n;
    // Le dernier de la demande est là : ceux d'avant lui qui manquent ne viendront
    // plus, inutile de les attendre.
    a->t_vu = (int)rang == a->dernier ? t - TOPS_MS(REDIRE_MS) : t;
    if (!a->manquent)
        a->etat = ARRIVEE_PLEINE;
    return true;
}

static int veut(const arrivee_t *a, uint8_t *b, uint32_t voulus)
{
    memset(b, 0, D_FIN);
    entete(b, SORTE_VEUT, a->jeton);
    b[D_FICHIER] = (uint8_t)a->fichier;
    b[D_ECART] = a->ecart;
    mettre16(b + D_MORCEAU, COLIS_MORCEAU);
    mettre32(b + D_POSITION, a->position);
    mettre32(b + D_VOULUS, voulus);
    mettre32(b + D_ACQUIS, a->acquis);
    mettre32(b + D_TOTAL, a->total);
    return D_FIN;
}

int arrivee_paquet(arrivee_t *a, uint64_t t, uint8_t buf[COLIS_PAQUET])
{
    if (!arrivee_active(a))
    {
        if (!a->adieux || t - a->t_dit < TOPS_MS(ADIEU_MS))
            return 0;
        a->adieux--;
        a->t_dit = t;
        if (!a->fin)
        {
            entete(buf, SORTE_ADIEU, a->jeton);
            return P_FIN;
        }
        memset(buf, 0, S_FIN);
        entete(buf, SORTE_RANGE, a->jeton);
        buf[S_ETAT] = a->fin;
        memcpy(buf + S_NOM, a->range, FICHIER_MAX);
        return S_FIN;
    }
    if (a->etat == ARRIVEE_PRETE)
    {
        if (t - a->t_debut >= TOPS_MS(ARRIVEE_PATIENCE_MS))
        {
            a->etat = ARRIVEE_PERSONNE;
            return 0;
        }
        if (t - a->t_dit < TOPS_MS(COLIS_OFFRE_MS))
            return 0;
        a->t_dit = t;
        memset(buf, 0, R_FIN);
        entete(buf, SORTE_PRETE, a->jeton);
        buf[R_PROJET] = PROJET_VERSION;
        memcpy(buf + R_CONSOLE, a->console, NOM_MAX);
        mettre32(buf + R_MEMOIRE, SAMPLES_OCTETS_MAX);
        return R_FIN;
    }
    if (a->etat == ARRIVEE_EN_COURS)
    {
        if (t - a->t_mac >= TOPS_MS(COLIS_PERDU_MS))
        {
            a->etat = ARRIVEE_PERDUE;
            return 0;
        }
        if (t - a->t_vu < TOPS_MS(REDIRE_MS))
            return 0;
        // Combien la radio en a perdu dit à quelle cadence demander les suivants.
        const int perdus = a->demandes ? __builtin_popcount(a->manquent) : 0;
        if (perdus > a->demandes / 8)
            a->ecart = a->ecart + 2 < ECART_MAX ? a->ecart + 2 : ECART_MAX;
        else if (!perdus && a->ecart > ECART_MIN)
            a->ecart--;
        a->demandes = __builtin_popcount(a->manquent);
        a->dernier = 31 - __builtin_clz(a->manquent);
        a->t_vu = a->t_dit = t;
        return veut(a, buf, a->manquent);
    }
    // Elle est à la carte : l'Atelier apprend qu'elle est toujours là.
    if (t - a->t_dit < TOPS_MS(COLIS_OFFRE_MS))
        return 0;
    a->t_dit = t;
    return veut(a, buf, 0);
}

static void adieux(arrivee_t *a, int fin)
{
    a->fin = (uint8_t)fin;
    a->adieux = ADIEUX;
    a->t_dit = 0;
}

void arrivee_finir(arrivee_t *a, int fin, const char *range)
{
    a->etat = ARRIVEE_FINIE;
    memset(a->range, 0, sizeof(a->range));
    if (range)
        memcpy(a->range, range, strnlen(range, FICHIER_MAX - 1));
    adieux(a, fin);
}

void arrivee_arreter(arrivee_t *a)
{
    // Avant toute proposition, il n'y a personne à prévenir.
    if (a->etat > ARRIVEE_PRETE && a->etat <= ARRIVEE_ENTIERE)
        adieux(a, 0);
    else if (a->etat != ARRIVEE_FINIE && a->etat != ARRIVEE_RIEN)
        a->adieux = 0;
    a->etat = ARRIVEE_RIEN;
}

int arrivee_pour_cent(const arrivee_t *a)
{
    if (a->etat == ARRIVEE_FINIE)
        return a->fin == ARRIVEE_RANGEE ? 100 : 0;
    if (a->etat < ARRIVEE_PROPOSEE || !a->total)
        return 0;
    const uint32_t v = (uint32_t)((uint64_t)a->acquis * 100 / a->total);
    return (int)(v < 100 ? v : 99);
}
