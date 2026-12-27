// Essai de l'envoi d'un projet et de ses sons à TakoTakt Atelier (coeur/colis.c), sur le Mac : contre un Atelier écrit
// ici, qui demande et redemande ; les paquets se perdent, se doublent, arrivent en désordre.
//
//   ./colis                                         les essais
//   ./colis ds <port> <x.sds> <dossier> [pertes]    une fausse DS : offre ce projet et les sons qu'il nomme (pris dans
//                                                   ce dossier) à 127.0.0.1, en vrai UDP, en perdant tant de paquets sur
//                                                   cent. Elle dit où elle en est, et rend 0 si l'Atelier a tout reçu.
//                                                   Pour les essais de l'app Mac (mac/app/essais/).

#include <arpa/inet.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>

#include "../source/coeur/colis.h"

static int essais, echecs;

#define VERIFIER(cond, ...)                          \
    do {                                             \
        essais++;                                    \
        if (!(cond))                                 \
        {                                            \
            echecs++;                                \
            printf("ÉCHEC (ligne %d) : ", __LINE__); \
            printf(__VA_ARGS__);                     \
            printf("\n");                            \
        }                                            \
    } while (0)

#define MS (HORLOGE_BUS / 1000ULL)

static uint32_t graine = 1;
static uint32_t hasard(void)
{
    graine = graine * 1664525u + 1013904223u;
    return graine >> 8;
}
static bool sur_mille(int n)
{
    return (int)(hasard() % 1000) < n;
}

// Des sons : des octets qui ne se ressemblent pas, et lisibles où l'on veut.
#define SONS 3
static uint8_t *octets_son[COLIS_SONS_MAX];
static uint32_t taille_son[COLIS_SONS_MAX];
static bool lire(void *ctx, int son, uint32_t position, void *octets, uint32_t n)
{
    (void)ctx;
    if (!octets_son[son] || position + n > taille_son[son])
        return false;
    memcpy(octets, octets_son[son] + position, n);
    return true;
}

static uint32_t l32(const uint8_t *b)
{
    return (uint32_t)b[0] | (uint32_t)b[1] << 8 | (uint32_t)b[2] << 16 | (uint32_t)b[3] << 24;
}
static void m32(uint8_t *b, uint32_t v)
{
    for (int i = 0; i < 4; i++)
        b[i] = (uint8_t)(v >> (8 * i));
}

// ---- L'Atelier d'ici : il prend tout, fichier par fichier.

typedef struct
{
    bool connu;
    uint32_t numero;
    int nb, fichier;
    uint32_t taille[COLIS_FICHIERS_MAX];
    char nom[COLIS_FICHIERS_MAX][FICHIER_MAX], projet[NOM_MAX];
    uint8_t *octets[COLIS_FICHIERS_MAX];
    uint8_t *la[COLIS_FICHIERS_MAX];    // un par morceau
    uint32_t base, attendus;            // la demande en cours
    uint64_t t_demande, t_recu;
    uint32_t acquis, total;
    int doubles, demandes;
    bool fini;
} atelier_t;

static void atelier_offre(atelier_t *a, const uint8_t *b, int len)
{
    if (a->connu && a->numero == l32(b + 4))
        return;
    memset(a, 0, sizeof(*a));
    a->connu = true;
    a->numero = l32(b + 4);
    a->nb = b[8];
    VERIFIER(len == 60 + a->nb * 36, "une offre de %d octets pour %d fichiers", len, a->nb);
    memcpy(a->projet, b + 36, NOM_MAX);
    for (int i = 0; i < a->nb; i++)
    {
        a->taille[i] = l32(b + 60 + i * 36);
        memcpy(a->nom[i], b + 64 + i * 36, FICHIER_MAX);
        a->octets[i] = calloc(1, a->taille[i] + 1);
        a->la[i] = calloc(1, a->taille[i] / COLIS_MORCEAU + 2);
        a->total += a->taille[i];
    }
}

static void atelier_morceau(atelier_t *a, const uint8_t *b, int len, uint64_t t)
{
    if (!a->connu || l32(b + 4) != a->numero)
        return;
    const int f = b[8], n = b[10] | b[11] << 8;
    const uint32_t ou = l32(b + 12);
    VERIFIER(len == 16 + n && f < a->nb && ou % COLIS_MORCEAU == 0 && ou + (uint32_t)n <= a->taille[f], "un morceau de travers");
    if (len != 16 + n || f >= a->nb || ou + (uint32_t)n > a->taille[f])
        return;
    a->t_recu = t;
    if (a->la[f][ou / COLIS_MORCEAU]++)
    {
        a->doubles++;
        return;
    }
    memcpy(a->octets[f] + ou, b + 16, (size_t)n);
    a->acquis += (uint32_t)n;
}

// Ce qu'il dit maintenant : une demande si la fenêtre est pleine ou se tait depuis 60 ms, « fini » quand il a tout.
static int atelier_dire(atelier_t *a, uint64_t t, uint8_t *b)
{
    if (!a->connu)
        return 0;
    memset(b, 0, 28);
    memcpy(b, "TCF\1", 4);
    m32(b + 4, a->numero);
    while (a->fichier < a->nb)
    {
        const uint32_t nb = (a->taille[a->fichier] + COLIS_MORCEAU - 1) / COLIS_MORCEAU;
        uint32_t premier = 0;
        while (premier < nb && a->la[a->fichier][premier])
            premier++;
        if (premier == nb)
        {
            a->fichier++;
            a->t_demande = 0;
            continue;
        }
        uint32_t voulus = 0, manque = 0;
        for (uint32_t i = 0; i < COLIS_FENETRE && premier + i < nb; i++)
            if (!a->la[a->fichier][premier + i])
            {
                voulus |= 1u << i;
                manque += premier + i < a->attendus;
            }
        const uint64_t dernier = a->t_recu > a->t_demande ? a->t_recu : a->t_demande;
        if (a->t_demande && manque && t - dernier < 60 * MS)
            return 0;
        a->t_demande = t;
        a->attendus = premier + COLIS_FENETRE;
        a->demandes++;
        b[2] = 'D';
        b[8] = (uint8_t)a->fichier;
        b[10] = COLIS_MORCEAU & 255;
        b[11] = COLIS_MORCEAU >> 8;
        m32(b + 12, premier * COLIS_MORCEAU);
        m32(b + 16, voulus);
        m32(b + 20, a->acquis);
        m32(b + 24, a->total);
        return 28;
    }
    if (a->fini && t - a->t_demande < 100 * MS)
        return 0;
    a->fini = true;
    a->t_demande = t;
    b[8] = 1;
    return 9;
}

// ---- Le chemin : des paquets en route, chacun son heure.

typedef struct { uint64_t t; int n; bool vers_mac; uint8_t o[COLIS_PAQUET]; } route_t;
#define EN_ROUTE 256
static route_t route[EN_ROUTE];
static int en_route;
static void poster(uint64_t t, bool vers_mac, const uint8_t *o, int n, int pertes)
{
    const int fois = sur_mille(pertes) ? 0 : (sur_mille(pertes / 4) ? 2 : 1);
    for (int k = 0; k < fois && en_route < EN_ROUTE; k++)
    {
        route_t *r = &route[en_route++];
        r->t = t + (2 + hasard() % (pertes ? 12 : 1)) * MS;
        r->vers_mac = vers_mac;
        r->n = n;
        memcpy(r->o, o, (size_t)n);
    }
}

// Les fait se parler, milliseconde par milliseconde ; rend les ms que cela a pris.
static int simuler(colis_t *c, atelier_t *a, uint64_t *t, int ms_max, int pertes, int *serres)
{
    int ms = 0;
    // « en_route » : ce qui est parti arrive encore.
    for (; ms < ms_max && (colis_actif(c) || c->adieux || en_route); ms++, *t += MS)
    {
        uint8_t b[COLIS_PAQUET];
        int n, coup = 0;
        while (coup < 8 && (n = colis_paquet(c, *t, b)) > 0)
        {
            poster(*t, true, b, n, pertes);
            coup++;
        }
        if (coup > *serres)
            *serres = coup;
        for (int i = 0; i < en_route;)
        {
            if (route[i].t > *t)
            {
                i++;
                continue;
            }
            const route_t r = route[i];
            route[i] = route[--en_route];
            if (!r.vers_mac)
                colis_recevoir(c, r.o, r.n, *t);
            else if (a && r.o[2] == 'O')
                atelier_offre(a, r.o, r.n);
            else if (a && r.o[2] == 'M')
                atelier_morceau(a, r.o, r.n, *t);
            else if (a && r.o[2] == 'A')
                a->connu = false;
        }
        if (a && (n = atelier_dire(a, *t, b)) > 0)
            poster(*t, false, b, n, pertes);
    }
    return ms;
}

static bool pareil(const atelier_t *a, const colis_t *c)
{
    if (!a->fini || a->nb != c->nb || memcmp(a->octets[0], &c->projet, sizeof(projet_t)))
        return false;
    for (int i = 1; i < a->nb; i++)
        if (a->taille[i] && memcmp(a->octets[i], octets_son[i - 1], a->taille[i]))
            return false;
    return true;
}

static void essai_sons_nommes(void)
{
    printf("[essai] les sons que nomme un projet\n");
    static projet_t p;
    char noms[COLIS_SONS_MAX][FICHIER_MAX];
    projet_defaut(&p);
    VERIFIER(colis_sons(&p, noms) == 0, "la démo n'en nomme aucun");
    strcpy(p.samples[0], "nappe");
    strcpy(p.samples[2], "voix");
    strcpy(p.samples2[1], "nappe");
    strcpy(p.samples_futs[2], "clac");
    VERIFIER(colis_sons(&p, noms) == 3 && !strcmp(noms[0], "nappe") && !strcmp(noms[1], "voix") && !strcmp(noms[2], "clac"),
             "chacun une fois, dans l'ordre");
    for (int i = 0; i < NB_PISTES; i++)
    {
        snprintf(p.samples[i], FICHIER_MAX, "a%d", i);
        snprintf(p.samples2[i], FICHIER_MAX, "b%d", i);
    }
    for (int f = 0; f < NB_FUTS; f++)
        snprintf(p.samples_futs[f], FICHIER_MAX, "c%d", f);
    VERIFIER(colis_sons(&p, noms) == COLIS_SONS_MAX, "tous");
}

static void essai_envoi(int pertes, int ms_au_plus, bool dire)
{
    static colis_t c;
    static atelier_t a;
    static projet_t p;
    projet_defaut(&p);
    strcpy(p.nom, "Démo envoyée");
    p.tempo = 131;
    colis_fichier_t sons[SONS] = { { "nappe", 0 }, { "voix", 0 }, { "parti", 0 } };
    const uint32_t tailles[SONS] = { 52048, COLIS_MORCEAU * 40, 0 };
    for (int i = 0; i < SONS; i++)
    {
        sons[i].octets = taille_son[i] = tailles[i];
        octets_son[i] = malloc(tailles[i] + 1);
        for (uint32_t k = 0; k < tailles[i]; k++)
            octets_son[i][k] = (uint8_t)hasard();
    }
    uint64_t t = 4000000000ULL;
    int serres = 0;
    en_route = 0;
    memset(&a, 0, sizeof(a));
    colis_offrir(&c, 77 + (uint32_t)pertes, "Laz", &p, "", sons, SONS, lire, NULL, t);
    VERIFIER(c.etat == COLIS_OFFERT && colis_a_tous(&c) && colis_pour_cent(&c) == 0, "offert à tous");
    // Écrire pendant l'envoi ne change pas ce qui part.
    p.tempo = 60;
    const int ms = simuler(&c, &a, &t, 60000, pertes, &serres);
    VERIFIER(c.etat == COLIS_RECU && pareil(&a, &c) && c.projet.tempo == 131, "pas reçu : état %d, %u octets sur %u", c.etat,
             a.acquis, a.total);
    VERIFIER(!strcmp(a.projet, "Démo envoyée") && !strcmp(a.nom[0], "demo_envoyee") && !strcmp(a.nom[3], "parti"), "les noms");
    VERIFIER(a.taille[3] == 0 && colis_pour_cent(&c) == 100 && ms <= ms_au_plus && serres <= COLIS_RAFALE + 1,
             "%d ms, %d d'un coup", ms, serres);
    if (!pertes)
        VERIFIER(a.doubles == 0, "%d morceaux envoyés deux fois", a.doubles);
    if (dire)
        printf("  %d ‰ de pertes : %u octets en %d ms (%.0f Ko/s), %d demandes, %d doubles\n", pertes, a.total, ms,
               a.total / (double)ms, a.demandes, a.doubles);
}

static void essai_fins(void)
{
    printf("[essai] personne, un Atelier qui se tait, un arrêt, un refus\n");
    static colis_t c;
    static atelier_t a;
    static projet_t p;
    projet_defaut(&p);
    uint64_t t = 1;
    int serres = 0;
    colis_offrir(&c, 1, "Laz", &p, "demo", NULL, 0, NULL, NULL, t);
    int ms = simuler(&c, NULL, &t, 60000, 0, &serres);
    VERIFIER(c.etat == COLIS_SANS_REPONSE && ms >= COLIS_SANS_REPONSE_MS && ms < COLIS_SANS_REPONSE_MS + 50, "%d, %d ms", c.etat, ms);

    // Il demande, puis plus rien.
    uint8_t b[COLIS_PAQUET], d[28] = "TCD\1";
    colis_offrir(&c, 2, "Laz", &p, "demo", NULL, 0, NULL, NULL, t);
    m32(d + 4, 2);
    d[11] = COLIS_MORCEAU >> 8;
    m32(d + 16, 5);
    VERIFIER(colis_recevoir(&c, d, 28, t) && c.etat == COLIS_EN_COURS && !colis_a_tous(&c), "la demande prise");
    // Les morceaux 0 et 2 du projet, puis plus rien que l'offre redite.
    int morceaux = 0, offres = 0, dernier = -1;
    for (ms = 0; ms < 20000 && colis_actif(&c); ms++, t += MS)
        for (int n; (n = colis_paquet(&c, t, b)) > 0;)
        {
            morceaux += b[2] == 'M';
            offres += b[2] == 'O';
            if (b[2] == 'M')
                dernier = (int)l32(b + 12);
        }
    VERIFIER(morceaux == 2 && dernier == 2 * COLIS_MORCEAU && offres > 10, "%d morceaux, le dernier à %d, %d offres", morceaux, dernier, offres);
    VERIFIER(c.etat == COLIS_PERDU && ms >= COLIS_PERDU_MS && ms < COLIS_PERDU_MS + 50, "perdu : %d, %d ms", c.etat, ms);

    // Arrêté en route : l'Atelier l'apprend. Avant toute réponse, il n'y a personne à prévenir.
    colis_offrir(&c, 3, "Laz", &p, "demo", NULL, 0, NULL, NULL, t);
    colis_arreter(&c);
    VERIFIER(c.etat == COLIS_RIEN && colis_paquet(&c, t, b) == 0, "arrêté avant qu'on réponde");
    memset(&a, 0, sizeof(a));
    en_route = 0;
    colis_offrir(&c, 4, "Laz", &p, "demo", NULL, 0, NULL, NULL, t);
    simuler(&c, &a, &t, 6, 0, &serres);
    VERIFIER(a.connu && c.etat == COLIS_EN_COURS, "en route");
    colis_arreter(&c);
    simuler(&c, &a, &t, 20, 0, &serres);
    VERIFIER(!a.connu && !c.adieux, "l'Atelier sait que c'est fini");

    // Il ne sait pas le lire.
    colis_offrir(&c, 5, "Laz", &p, "demo", NULL, 0, NULL, NULL, t);
    uint8_t f[9] = "TCF\1";
    m32(f + 4, 5);
    f[8] = 2;
    VERIFIER(colis_recevoir(&c, f, 9, t) && c.etat == COLIS_REFUSE && !colis_actif(&c), "refusé");
}

static void essai_hostile(void)
{
    printf("[essai] des paquets qui n'en sont pas\n");
    static colis_t c;
    static projet_t p;
    projet_defaut(&p);
    uint64_t t = 1000;
    colis_fichier_t son = { "nappe", 5000 };
    colis_offrir(&c, 9, "Laz", &p, "demo", &son, 1, lire, NULL, t);
    uint8_t d[28] = "TCD\1", b[COLIS_PAQUET + 1];
    m32(d + 4, 9);
    d[11] = COLIS_MORCEAU >> 8;
    for (int n = 0; n < 28; n++)
        VERIFIER(!colis_recevoir(&c, d, n, t), "coupé à %d", n);
    const struct { int ou, v; } faux[] = { { 0, 'X' }, { 2, 'M' }, { 3, 2 }, { 4, 8 }, { 8, 2 }, { 11, 5 }, { 11, 0 } };
    for (size_t i = 0; i < sizeof(faux) / sizeof(faux[0]); i++)
    {
        uint8_t x[28];
        memcpy(x, d, 28);
        x[faux[i].ou] = (uint8_t)faux[i].v;
        VERIFIER(!colis_recevoir(&c, x, 28, t) && c.etat == COLIS_OFFERT, "pris : %d à %d", faux[i].v, faux[i].ou);
    }
    // N'importe quoi, longtemps : ni un octet hors d'un fichier, ni un paquet trop long (l'assainisseur veille).
    b[COLIS_PAQUET] = 0xA5;
    for (int i = 0; i < 200000; i++, t += MS / 4)
    {
        uint8_t x[40];
        for (int k = 0; k < 40; k++)
            x[k] = (uint8_t)hasard();
        memcpy(x, "TCD\1", 4);
        m32(x + 4, 9);
        x[8] &= 1;
        x[11] &= 7;
        if (i % 3)
            m32(x + 12, hasard() % 6000);
        colis_recevoir(&c, x, 28 + (int)(hasard() % 12), t);
        const int n = colis_paquet(&c, t, b);
        if (n < 0 || n > COLIS_PAQUET || b[COLIS_PAQUET] != 0xA5)
        {
            VERIFIER(false, "un paquet de %d octets", n);
            break;
        }
    }
    VERIFIER(c.etat == COLIS_EN_COURS, "toujours en cours");
}

// ---- Une fausse DS, en vrai UDP.

static uint64_t maintenant(void)
{
    struct timespec s;
    clock_gettime(CLOCK_MONOTONIC, &s);
    return ((uint64_t)s.tv_sec * 1000000000ULL + (uint64_t)s.tv_nsec) * (HORLOGE_BUS / 1000) / 1000000ULL;
}

static uint8_t *fichier(const char *chemin, uint32_t *n)
{
    FILE *f = fopen(chemin, "rb");
    if (!f)
        return NULL;
    fseek(f, 0, SEEK_END);
    *n = (uint32_t)ftell(f);
    rewind(f);
    uint8_t *o = malloc(*n + 1);
    if (fread(o, 1, *n, f) != *n)
        *n = 0;
    fclose(f);
    return o;
}

static int fausse_ds(int port, const char *sds, const char *dossier, int pertes)
{
    static projet_t p;
    uint32_t n = 0;
    uint8_t *o = fichier(sds, &n);
    if (!o || !projet_relire(o, n, &p))
    {
        fprintf(stderr, "colis : %s ne se lit pas\n", sds);
        return 2;
    }
    char noms[COLIS_SONS_MAX][FICHIER_MAX];
    const int nb = colis_sons(&p, noms);
    colis_fichier_t sons[COLIS_SONS_MAX];
    memset(sons, 0, sizeof(sons));
    for (int i = 0; i < nb; i++)
    {
        char chemin[1024];
        snprintf(chemin, sizeof(chemin), "%s/%s.son", dossier, noms[i]);
        taille_son[i] = 0;
        octets_son[i] = fichier(chemin, &taille_son[i]);
        memcpy(sons[i].nom, noms[i], FICHIER_MAX);
        sons[i].octets = taille_son[i];
    }
    const int s = socket(AF_INET, SOCK_DGRAM, 0);
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_port = htons((uint16_t)port);
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    fcntl(s, F_SETFL, O_NONBLOCK);
    // Deux fausses DS de suite ne prennent pas le même numéro : l'Atelier dirait à la seconde qu'il a déjà tout.
    graine = arc4random();
    static colis_t c;
    colis_offrir(&c, arc4random(), "Fausse DS", &p, "", sons, nb, lire, NULL, maintenant());
    int dit = -1;
    while (colis_actif(&c))
    {
        uint8_t b[2048];
        int l;
        while ((l = (int)recv(s, b, sizeof(b), 0)) > 0)
            if (!sur_mille(pertes * 10))
                colis_recevoir(&c, b, l, maintenant());
        while ((l = colis_paquet(&c, maintenant(), b)) > 0)
            if (!sur_mille(pertes * 10))
                sendto(s, b, (size_t)l, 0, (struct sockaddr *)&a, sizeof(a));
        if (colis_pour_cent(&c) / 25 != dit)
            printf("%d %%\n", (dit = colis_pour_cent(&c) / 25) * 25);
        fflush(stdout);
        usleep(500);
    }
    static const char *const FINS[] = { "rien", "offert", "en cours", "reçu", "refusé", "sans réponse", "perdu" };
    printf("%s, %u morceaux\n", FINS[c.etat], c.morceaux);
    close(s);
    return c.etat == COLIS_RECU ? 0 : 1;
}

int main(int argc, char **argv)
{
    if (argc >= 5 && !strcmp(argv[1], "ds"))
        return fausse_ds(atoi(argv[2]), argv[3], argv[4], argc > 5 ? atoi(argv[5]) : 0);
    essai_sons_nommes();
    printf("[essai] un projet et ses sons, de la DS à l'Atelier\n");
    // Sans perte : la cadence, un aller-retour par fenêtre. Puis de pire en pire.
    essai_envoi(0, 1000, true);
    essai_envoi(50, 3000, true);
    essai_envoi(300, 20000, true);
    for (graine = 1; graine < 40; graine++)
    {
        const uint32_t g = graine;
        essai_envoi(150, 9000, false);
        graine = g;
    }
    essai_fins();
    essai_hostile();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
