// TakoTakt DS : essais du fichier .son sur le Mac (make -C essais).
//
// source/coeur/fichier_son.c, sur des fichiers en mémoire : chacun est dans un
// bloc à sa taille exacte, pour qu'AddressSanitizer voie la moindre lecture
// hors bornes, dans le fichier comme dans la mémoire prêtée. Les fichiers
// attendus sont refaits ici à la main, octet par octet, d'après ce que dit
// l'en-tête de fichier_son.h : un format changé sans le vouloir se voit.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../source/coeur/envoi.h"
#include "../source/coeur/fichier_son.h"

static int echecs, essais;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[son] %s\n", t);
}

static uint32_t graine = 1;

static uint32_t hasard(uint32_t n)
{
    return hasard_suivant(&graine) % n;
}

// Un fichier en mémoire

typedef struct
{
    uint8_t *o;
    uint32_t n;
    int appels, panne;      // panne : le rang de l'appel qui échoue, 0 pour aucun
    bool seule;             // la panne ne dure qu'un appel ; sinon les suivants échouent aussi
    int hors, longs;        // lectures hors du fichier, ou de plus d'un bloc
    uint32_t lus;
} fichier_t;

static fichier_t fichier(uint32_t n)
{
    fichier_t f = { .o = malloc(n ? n : 1), .n = n };
    return f;
}

static fichier_t copie(const fichier_t *f)
{
    fichier_t c = fichier(f->n);
    memcpy(c.o, f->o, f->n);
    return c;
}

static void jeter(fichier_t *f)
{
    free(f->o);
    f->o = NULL;
}

static bool en_panne(const fichier_t *f)
{
    return f->panne && (f->seule ? f->appels == f->panne : f->appels >= f->panne);
}

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    fichier_t *f = ctx;
    f->appels++;
    if (n == 0 || n > FSON_BLOC)
        f->longs++;
    if (position > f->n || n > f->n - position)
    {
        f->hors++;
        return false;
    }
    if (en_panne(f))
    {
        memset(octets, 0xA5, n / 2);    // une carte arrachée laisse la moitié d'un bloc
        return false;
    }
    memcpy(octets, f->o + position, n);
    f->lus += n;
    return true;
}

static bool ecrire(void *ctx, const void *octets, uint32_t n)
{
    fichier_t *f = ctx;
    f->appels++;
    if (n == 0 || n > FSON_BLOC)
        f->longs++;
    if (en_panne(f))
        return false;
    f->o = realloc(f->o, f->n + n);
    memcpy(f->o + f->n, octets, n);
    f->n += n;
    return true;
}

// Les mêmes octets, posés à la main d'après fichier_son.h

static void octet(fichier_t *f, uint32_t v)
{
    f->o = realloc(f->o, f->n + 1);
    f->o[f->n++] = (uint8_t)v;
}

static void nombre(fichier_t *f, uint32_t v, int octets)
{
    for (int i = 0; i < octets; i++)
        octet(f, i < 4 ? v >> 8 * i : 0);
}

static void suite(fichier_t *f, const void *o, uint32_t n)
{
    for (uint32_t i = 0; i < n; i++)
        octet(f, ((const uint8_t *)o)[i]);
}

static void poser32(uint8_t *o, uint32_t v)
{
    for (int i = 0; i < 4; i++)
        o[i] = (uint8_t)(v >> 8 * i);
}

static void main_morceau(fichier_t *f, const char *etiquette, const void *contenu, uint32_t n)
{
    uint32_t debut = f->n;
    suite(f, etiquette, 4);
    nombre(f, n, 4);
    nombre(f, envoi_crc(f->o + debut, 8), 4);
    debut = f->n;
    suite(f, contenu, n);
    while (f->n % 4)
        octet(f, 0);
    nombre(f, envoi_crc(f->o + debut, f->n - debut), 4);
}

// La taille et le CRC de l'en-tête, une fois le reste posé (ou changé).
static void main_fermer(fichier_t *f)
{
    poser32(f->o + 8, f->n);
    poser32(f->o + 60, envoi_crc(f->o, 60));
}

static void main_entete(fichier_t *f, const char *nom, const fson_sample_t *s, uint32_t poids)
{
    suite(f, "TSON", 4);
    nombre(f, 1, 2);
    nombre(f, 0, 2);
    nombre(f, 0, 4);        // la taille : main_fermer
    char n[24] = { 0 };
    strcpy(n, nom);
    suite(f, n, 24);
    octet(f, s ? 1 : 0);
    octet(f, s ? s->nb_zones : 0);
    octet(f, s ? s->canaux : 0);
    octet(f, 0);
    nombre(f, s ? s->frequence : 0, 2);
    nombre(f, 0, 2);
    nombre(f, poids, 4);
    nombre(f, 0, 12);
    nombre(f, 0, 4);        // le CRC : main_fermer
}

// « plus » : des octets de trop après les champs, ou (négatif) qui manquent.
static void main_champs(fichier_t *f, const fson_sample_t *s, int plus)
{
    fichier_t c = fichier(0);
    nombre(&c, s->frequence, 2);
    octet(&c, s->canaux);
    octet(&c, s->nb_zones);
    for (int i = 0; i < s->nb_zones && i < FSON_ZONES_MAX; i++)
    {
        octet(&c, s->zones[i].racine);
        octet(&c, (uint8_t)s->zones[i].centiemes);
        octet(&c, s->zones[i].derniere);
        octet(&c, 0);
        nombre(&c, s->zones[i].tete, 4);
        nombre(&c, s->zones[i].boucle, 4);
    }
    for (int i = 0; i < plus; i++)
        octet(&c, 0);
    main_morceau(f, "SAMP", c.o, plus < 0 ? c.n - (uint32_t)-plus : c.n);
    jeter(&c);
}

static fichier_t main_fichier(const fson_son_t *s)
{
    fichier_t f = fichier(0);
    uint32_t poids = 0;
    for (int i = 0; s->sample && i < s->sample->nb_zones; i++)
        poids += (s->sample->zones[i].tete + s->sample->zones[i].boucle) * s->sample->canaux * 2;
    main_entete(&f, s->nom, s->sample, poids);
    main_morceau(&f, "PATC", s->patch->p, 40);
    if (s->sample)
    {
        main_champs(&f, s->sample, 0);
        for (int i = 0; i < s->sample->nb_zones; i++)
        {
            char e[8];
            snprintf(e, sizeof(e), "ZON%d", i + 1);
            const fson_zone_t *z = &s->sample->zones[i];
            main_morceau(&f, e, s->zones[i], (z->tete + z->boucle) * s->sample->canaux * 2);
        }
    }
    if (s->recette_octets)
        main_morceau(&f, "LABO", s->recette, s->recette_octets);
    if (s->prise_trames)
        main_morceau(&f, "PRIS", s->prise, s->prise_trames * 2);
    main_fermer(&f);
    return f;
}

// Un son au hasard, tout ce qu'il contient dans des blocs à lui

typedef struct
{
    char nom[NOM_MAX];
    patch_t patch;
    fson_sample_t sample;
    fson_son_t son;
} modele_t;

enum { AVEC_SAMPLE = 1, AVEC_RECETTE = 2, AVEC_PRISE = 4, AVEC_TOUT = 7 };

static void *bloc_au_hasard(uint32_t n)
{
    uint8_t *o = malloc(n);
    for (uint32_t i = 0; i < n; i++)
        o[i] = (uint8_t)hasard(256);
    return o;
}

static modele_t *modele(int avec, int nb_zones, uint32_t trames_max)
{
    static const char *const NOMS[] = { "Aurora", "Brume large", "L'été à Orléans, la nuit", "Nuit blanche", "é" };
    modele_t *m = calloc(1, sizeof(*m));
    snprintf(m->nom, sizeof(m->nom), "%s", NOMS[hasard(sizeof(NOMS) / sizeof(NOMS[0]))]);
    nom_propre(m->nom);
    for (int i = 0; i < NB_PARAMS; i++)
        m->patch.p[i] = (uint8_t)hasard(PARAMS[i].max + 1u);
    m->son = (fson_son_t){ .nom = m->nom, .patch = &m->patch };
    if (avec & AVEC_SAMPLE)
    {
        fson_sample_t *s = &m->sample;
        s->frequence = hasard(2) ? FSON_FREQ_BASSE : FSON_FREQ_HAUTE;
        s->canaux = (uint8_t)(1 + hasard(2));
        s->nb_zones = (uint8_t)nb_zones;
        int derniere = -1;
        for (int i = 0; i < nb_zones; i++)
        {
            derniere += 1 + (int)hasard(15);
            s->zones[i] = (fson_zone_t){ .racine = (uint8_t)hasard(128), .centiemes = (int8_t)((int)hasard(201) - 100),
                                         .derniere = (uint8_t)derniere, .tete = hasard(trames_max),
                                         .boucle = hasard(3) ? hasard(trames_max) : 0 };
            if (!s->zones[i].tete && !s->zones[i].boucle)
                s->zones[i].tete = 1;
            m->son.zones[i] = bloc_au_hasard(fson_octets_zone(s, i));
        }
        m->son.sample = s;
    }
    if (avec & AVEC_RECETTE)
    {
        m->son.recette_octets = 1 + hasard(200);
        m->son.recette = bloc_au_hasard(m->son.recette_octets);
    }
    if (avec & AVEC_PRISE)
    {
        m->son.prise_trames = 1 + hasard(trames_max);
        m->son.prise = bloc_au_hasard(m->son.prise_trames * 2);
    }
    return m;
}

static void jeter_modele(modele_t *m)
{
    for (int i = 0; i < FSON_ZONES_MAX; i++)
        free((void *)m->son.zones[i]);
    free((void *)m->son.recette);
    free((void *)m->son.prise);
    free(m);
}

static fichier_t ecrit(const modele_t *m)
{
    fichier_t f = fichier(0);
    fson_etat_t etat = fson_ecrire(&m->son, ecrire, &f);
    VERIFIER(etat == FSON_OK, "écrire : %d", etat);
    f.appels = 0;
    return f;
}

static bool memes_champs(const fson_sample_t *a, const fson_sample_t *b)
{
    if (a->frequence != b->frequence || a->canaux != b->canaux || a->nb_zones != b->nb_zones)
        return false;
    for (int i = 0; i < a->nb_zones; i++)
    {
        const fson_zone_t *x = &a->zones[i], *y = &b->zones[i];
        if (x->racine != y->racine || x->centiemes != y->centiemes || x->derniere != y->derniere
            || x->tete != y->tete || x->boucle != y->boucle)
            return false;
    }
    return true;
}

// Relit tout un fichier comme le ferait le Lab, chaque morceau dans un bloc à
// sa taille exacte, et compare au modèle (s'il est donné) ce qui a été rendu.
// Rend le premier refus ; « faux » : une donnée rendue pour bonne qui n'est
// pas celle du modèle.
static fson_etat_t relire(fichier_t *f, const modele_t *m, bool *faux)
{
    fson_etat_t premier = FSON_OK;
    fson_entete_t e;
    fson_etat_t etat = fson_lire_entete(lire, f, f->n, &e);
    if (etat == FSON_OK && m && (strcmp(e.nom, m->nom) || e.forme != (m->son.sample ? FSON_SAMPLE : FSON_PATCH)))
        *faux = true;
    if (etat != FSON_OK)
        premier = etat;

    fson_lecteur_t l;
    etat = fson_ouvrir(&l, lire, f, f->n);
    if (etat != FSON_OK)
    {
        // Refusé : plus rien ne se lit.
        patch_t p;
        int16_t t[1];
        if (fson_lire_patch(&l, &p) != FSON_ABSENT || fson_lire_zone(&l, 0, t, 2) != FSON_ABSENT
            || fson_verifier(&l, t, 2) != FSON_ABSENT || l.sample.nb_zones || l.recette_octets || l.prise_trames)
            *faux = true;
        return premier != FSON_OK ? premier : etat;
    }
    if (premier != FSON_OK && !f->panne)
        *faux = true;           // ouvert, alors que l'en-tête est refusé

    patch_t p;
    etat = fson_lire_patch(&l, &p);
    if (etat == FSON_OK && m && memcmp(&p, &m->patch, sizeof(p)))
        *faux = true;
    for (int i = 0; etat == FSON_OK && i < NB_PARAMS; i++)
        if (p.p[i] > PARAMS[i].max)
            *faux = true;
    if (premier == FSON_OK)
        premier = etat;

    if (m && !memes_champs(&l.sample, &m->sample))
        *faux = true;
    for (int i = 0; i < l.sample.nb_zones; i++)
    {
        uint32_t n = fson_octets_zone(&l.sample, i);
        if (n > f->n)
        {
            *faux = true;       // une zone plus grande que son fichier
            continue;
        }
        int16_t *z = malloc(n);
        memset(z, 0x55, n);
        etat = fson_lire_zone(&l, i, z, n);
        if (etat == FSON_OK && m && memcmp(z, m->son.zones[i], n))
            *faux = true;
        for (uint32_t k = 0; etat != FSON_OK && k < n / 2; k++)
            if (z[k])
            {
                *faux = true;   // refusée, elle devait être du silence
                break;
            }
        if (premier == FSON_OK)
            premier = etat;
        free(z);
    }
    if (m && (l.recette_octets != m->son.recette_octets || l.prise_trames != m->son.prise_trames))
        *faux = true;
    if (l.recette_octets && l.recette_octets <= f->n)
    {
        uint8_t *r = malloc(l.recette_octets);
        etat = fson_lire_recette(&l, r, l.recette_octets);
        if (etat == FSON_OK && m && memcmp(r, m->son.recette, l.recette_octets))
            *faux = true;
        if (premier == FSON_OK)
            premier = etat;
        free(r);
    }
    if (l.prise_trames && l.prise_trames <= f->n)
    {
        int16_t *t = malloc(l.prise_trames * 2);
        etat = fson_lire_prise(&l, t, l.prise_trames);
        if (etat == FSON_OK && m && memcmp(t, m->son.prise, l.prise_trames * 2))
            *faux = true;
        if (premier == FSON_OK)
            premier = etat;
        free(t);
    }
    // La vérification entière voit au moins ce que voient les lectures.
    uint32_t n = 1 + hasard(700);
    uint8_t *tampon = malloc(n);
    etat = fson_verifier(&l, tampon, n);
    free(tampon);
    if (premier != FSON_OK && etat == FSON_OK && !f->panne)
        *faux = true;
    return premier != FSON_OK ? premier : etat;
}

static void essai_crc(void)
{
    titre("le CRC");
    VERIFIER(fson_crc(0, "123456789", 9) == 0xCBF43926u, "CRC-32 : %08X", fson_crc(0, "123456789", 9));
    VERIFIER(fson_crc(0, "", 0) == 0, "CRC-32 de rien");
    for (int k = 0; k < 200; k++)
    {
        uint32_t n = 1 + hasard(900), coupe = hasard(n);
        uint8_t *o = bloc_au_hasard(n);
        uint32_t c = envoi_crc(o, n);
        VERIFIER(fson_crc(0, o, n) == c, "pas le CRC d'envoi.c");
        VERIFIER(fson_crc(fson_crc(0, o, coupe), o + coupe, n - coupe) == c, "en deux fois, un autre CRC");
        free(o);
    }
}

static void essai_format(void)
{
    titre("les octets du format, refaits à la main");
    // Un patch seul : 64 octets d'en-tête, un morceau de 16 + 40.
    modele_t *m = modele(0, 0, 1);
    fichier_t f = ecrit(m);
    VERIFIER(f.n == 120, "un patch fait %u octets", f.n);
    VERIFIER(!memcmp(f.o, "TSON\1\0\0\0\170\0\0\0", 12), "le début de l'en-tête");
    VERIFIER(!memcmp(f.o + 64, "PATC\50\0\0\0", 8) && !memcmp(f.o + 76, m->patch.p, 40), "le morceau du patch");
    jeter(&f);
    jeter_modele(m);
    for (int k = 0; k < 400; k++)
    {
        m = modele((int)hasard(8), 1 + (int)hasard(FSON_ZONES_MAX), 60);
        fichier_t a = ecrit(m), b = main_fichier(&m->son);
        VERIFIER(a.n == b.n && !memcmp(a.o, b.o, a.n), "le fichier n'est pas celui du format (%u octets, %u)", a.n, b.n);
        VERIFIER(fson_taille(&m->son) == a.n, "taille annoncée %u, écrite %u", fson_taille(&m->son), a.n);
        VERIFIER(a.longs == 0, "un bloc de plus de %d octets", FSON_BLOC);
        jeter(&a);
        jeter(&b);
        jeter_modele(m);
    }
}

static void essai_aller_retour(void)
{
    titre("écrire puis relire rend les mêmes octets");
    // Un patch ; un sample de quatre zones ; une prise ; tout, en grand.
    static const struct { int avec, zones; uint32_t trames; } CAS[] =
    {
        { 0, 0, 1 }, { AVEC_RECETTE, 0, 1 }, { AVEC_SAMPLE, 4, 3000 }, { AVEC_PRISE, 0, 131000 },
        { AVEC_TOUT, 4, 9000 }, { AVEC_TOUT, 8, 20000 }, { AVEC_TOUT, 1, 1 },
    };
    for (int graines = 0; graines < 20; graines++)
        for (size_t c = 0; c < sizeof(CAS) / sizeof(CAS[0]); c++)
        {
            modele_t *m = modele(CAS[c].avec, CAS[c].zones, CAS[c].trames);
            fichier_t f = ecrit(m);
            bool faux = false;
            fson_etat_t etat = relire(&f, m, &faux);
            VERIFIER(etat == FSON_OK && !faux, "cas %zu : %d, %s", c, etat, faux ? "d'autres octets" : "les bons octets");
            VERIFIER(f.hors == 0 && f.longs == 0, "cas %zu : %d lectures hors du fichier, %d trop longues", c, f.hors, f.longs);
            jeter(&f);
            jeter_modele(m);
        }

    titre("l'en-tête seul, le patch seul, une zone à la fois");
    modele_t *m = modele(AVEC_TOUT, 4, 9000);
    fichier_t f = ecrit(m);
    fson_entete_t e;
    VERIFIER(fson_lire_entete(lire, &f, f.n, &e) == FSON_OK && f.lus == FSON_ENTETE, "l'en-tête a lu %u octets", f.lus);
    VERIFIER(!strcmp(e.nom, m->nom) && e.forme == FSON_SAMPLE && e.nb_zones == 4 && e.canaux == m->sample.canaux
                 && e.frequence == m->sample.frequence && e.poids == fson_poids(&m->sample) && e.octets == f.n,
             "l'en-tête : « %s », forme %d, %d zones, %u octets", e.nom, e.forme, e.nb_zones, e.poids);
    fson_lecteur_t l;
    patch_t p;
    f.lus = 0;
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && fson_lire_patch(&l, &p) == FSON_OK, "le patch ne se lit pas");
    VERIFIER(f.lus < 400, "le patch seul a lu %u octets sur %u", f.lus, f.n);
    static const int ORDRE[] = { 2, 0, 3, 1, 2 };
    for (size_t k = 0; k < sizeof(ORDRE) / sizeof(ORDRE[0]); k++)
    {
        int z = ORDRE[k];
        uint32_t n = fson_octets_zone(&l.sample, z);
        uint8_t *o = malloc(n + 8);
        memset(o, 0x77, n + 8);
        VERIFIER(fson_lire_zone(&l, z, (int16_t *)o, n + 8) == FSON_OK && !memcmp(o, m->son.zones[z], n), "la zone %d", z);
        VERIFIER(!memcmp(o + n, "wwwwwwww", 8), "la zone %d a débordé dans la mémoire prêtée", z);
        free(o);
    }

    titre("la mémoire prêtée trop petite, un morceau absent");
    int appels = f.appels;
    int16_t *z = malloc(fson_octets_zone(&l.sample, 1));
    VERIFIER(fson_lire_zone(&l, 1, z, fson_octets_zone(&l.sample, 1) - 1) == FSON_PLACE, "une zone dans trop peu de place");
    VERIFIER(fson_lire_recette(&l, z, l.recette_octets - 1) == FSON_PLACE, "une recette dans trop peu de place");
    VERIFIER(fson_lire_prise(&l, z, l.prise_trames - 1) == FSON_PLACE, "une prise dans trop peu de place");
    VERIFIER(fson_verifier(&l, z, 0) == FSON_PLACE, "vérifier sans tampon");
    VERIFIER(fson_lire_zone(&l, 4, z, 1u << 30) == FSON_ABSENT && fson_lire_zone(&l, 8, z, 1u << 30) == FSON_ABSENT
                 && fson_lire_zone(&l, -1, z, 1u << 30) == FSON_ABSENT, "une zone qui n'existe pas");
    VERIFIER(f.appels == appels, "la carte a été lue pour rien");
    free(z);
    jeter(&f);
    jeter_modele(m);
    m = modele(0, 0, 1);
    f = ecrit(m);
    int16_t t[4];
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && l.sample.nb_zones == 0 && !l.recette_octets && !l.prise_trames,
             "un patch a un sample, une recette ou une prise");
    VERIFIER(fson_lire_recette(&l, t, 8) == FSON_ABSENT && fson_lire_prise(&l, t, 4) == FSON_ABSENT
                 && fson_lire_zone(&l, 0, t, 8) == FSON_ABSENT, "un patch rend ce qu'il n'a pas");
    jeter(&f);
    jeter_modele(m);
}

// Un vrai fichier, par les fonctions de la carte.
static bool lire_fichier(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    return fseek(ctx, (long)position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

static bool ecrire_fichier(void *ctx, const void *octets, uint32_t n)
{
    return fwrite(octets, 1, n, ctx) == n;
}

static void essai_vrai_fichier(void)
{
    titre("un vrai fichier, renommé sans être réécrit");
    modele_t *m = modele(AVEC_TOUT, 3, 9000);
    FILE *f = tmpfile();
    VERIFIER(f && fson_ecrire(&m->son, ecrire_fichier, f) == FSON_OK && fflush(f) == 0, "écrire un vrai fichier");
    if (!f)
        return;
    uint32_t taille = (uint32_t)ftell(f);
    uint8_t tampon[512], entete[FSON_ENTETE];
    fson_lecteur_t l;
    VERIFIER(fson_ouvrir(&l, lire_fichier, f, taille) == FSON_OK && fson_verifier(&l, tampon, sizeof(tampon)) == FSON_OK,
             "relire un vrai fichier");
    VERIFIER(lire_fichier(f, 0, entete, sizeof(entete)) && fson_renommer(entete, " Été  2\n") == FSON_OK
                 && fseek(f, 0, SEEK_SET) == 0 && ecrire_fichier(f, entete, sizeof(entete)) && fflush(f) == 0, "renommer");
    VERIFIER(fson_ouvrir(&l, lire_fichier, f, taille) == FSON_OK && !strcmp(l.entete.nom, "Été  2")
                 && fson_verifier(&l, tampon, sizeof(tampon)) == FSON_OK, "renommé « %s »", l.entete.nom);
    entete[20] ^= 1;
    VERIFIER(fson_renommer(entete, "Autre") == FSON_ABIME, "un en-tête abîmé se renomme");
    entete[0] = 'X';
    VERIFIER(fson_renommer(entete, "Autre") == FSON_PAS_UN_SON, "autre chose qu'un son se renomme");
    fclose(f);
    jeter_modele(m);

    titre("le nom du fichier, comme un projet");
    char nom[FICHIER_MAX + 8];
    projet_fichier_de("Aurora", nom);
    strcat(nom, FSON_EXTENSION);
    VERIFIER(!strcmp(nom, "aurora.son"), "Aurora dans « %s »", nom);

    titre("un nom long, vide ou mal formé");
    static const char *const NOMS[][2] =
    {
        { "Un nom bien trop long pour tenir", "Un nom bien trop long p" },
        { "", "Sans titre" }, { "   ", "Sans titre" }, { "vingt-deux caracteres.é", "vingt-deux caracteres." },
        { "abc\xFF", "abc" }, { " bords ", "bords" },
    };
    for (size_t k = 0; k < sizeof(NOMS) / sizeof(NOMS[0]); k++)
    {
        m = modele(0, 0, 1);
        m->son.nom = NOMS[k][0];
        fichier_t g = ecrit(m);
        fson_entete_t e;
        VERIFIER(fson_lire_entete(lire, &g, g.n, &e) == FSON_OK && !strcmp(e.nom, NOMS[k][1]), "« %s » écrit « %s »",
                 NOMS[k][0], e.nom);
        for (size_t i = strlen(e.nom); i < NOM_MAX; i++)
            VERIFIER(g.o[12 + i] == 0, "« %s » : un octet après le nom", NOMS[k][0]);
        jeter(&g);
        jeter_modele(m);
    }
}

// Un fichier abîmé : refusé en entier, et ce qu'une lecture partielle rend
// quand même est juste.
static void refuse(fichier_t *f, const modele_t *m, const char *quoi, uint32_t ou)
{
    bool faux = false;
    fson_etat_t etat = relire(f, m, &faux);
    VERIFIER(etat == FSON_ABIME || etat == FSON_PAS_UN_SON, "%s %u sur %u : %d", quoi, ou, f->n, etat);
    VERIFIER(!faux, "%s %u : des données fausses rendues pour bonnes", quoi, ou);
    VERIFIER(f->hors == 0, "%s %u : %d lectures hors du fichier", quoi, ou, f->hors);
}

static void essai_abimes(void)
{
    titre("chaque coupure, chaque octet abîmé");
    static const struct { int avec, zones; uint32_t trames; } CAS[] =
        { { 0, 0, 1 }, { AVEC_SAMPLE, 4, 12 }, { AVEC_PRISE, 0, 30 }, { AVEC_TOUT, 4, 12 } };
    for (size_t c = 0; c < sizeof(CAS) / sizeof(CAS[0]); c++)
    {
        modele_t *m = modele(CAS[c].avec, CAS[c].zones, CAS[c].trames);
        fichier_t f = ecrit(m);
        for (uint32_t n = 0; n < f.n; n++)
        {
            fichier_t g = fichier(n);
            memcpy(g.o, f.o, n);
            refuse(&g, m, "coupé à", n);
            jeter(&g);
        }
        for (uint32_t i = 0; i < f.n; i++)
            for (int k = 0; k < 11; k++)
            {
                // Chaque bit, puis l'octet mis à 0, à 255, au hasard.
                fichier_t g = copie(&f);
                g.o[i] = k < 8 ? (uint8_t)(f.o[i] ^ 1 << k) : (k == 8 ? 0 : (k == 9 ? 255 : (uint8_t)hasard(256)));
                if (g.o[i] != f.o[i])
                    refuse(&g, m, "abîmé à", i);
                jeter(&g);
            }
        fichier_t g = copie(&f);
        octet(&g, 0);
        refuse(&g, m, "un octet de trop après", f.n);
        jeter(&g);
        jeter(&f);
        jeter_modele(m);
    }

    titre("20 000 fichiers abîmés au hasard");
    for (int k = 0; k < 20000; k++)
    {
        graine = 7919u * (uint32_t)k + 1;
        modele_t *m = modele((int)hasard(8), 1 + (int)hasard(FSON_ZONES_MAX), 40);
        fichier_t f = ecrit(m), g = copie(&f);
        switch (hasard(4))
        {
        case 0:     // quelques octets
            for (uint32_t i = 1 + hasard(8); i; i--)
                g.o[hasard(g.n)] = (uint8_t)hasard(256);
            break;
        case 1:     // une plage à zéro ou à 255, un secteur perdu
        {
            uint32_t a = hasard(g.n), n = 1 + hasard(g.n - a);
            memset(g.o + a, hasard(2) ? 0 : 255, n);
            break;
        }
        case 2:     // une plage recopiée ailleurs
        {
            uint32_t a = hasard(g.n), b = hasard(g.n), n = 1 + hasard(g.n - (a > b ? a : b));
            memmove(g.o + a, g.o + b, n);
            break;
        }
        default:    // coupé, puis allongé d'octets au hasard, jusqu'à sa taille ou une autre
        {
            g.n = hasard(g.n);
            for (uint32_t n = hasard(2) ? f.n - g.n : hasard(64); n; n--)
                octet(&g, hasard(256));
            g.o = realloc(g.o, g.n ? g.n : 1);
        }
        }
        if (g.n != f.n || memcmp(g.o, f.o, f.n))
            refuse(&g, m, "la graine", (uint32_t)k);
        jeter(&f);
        jeter(&g);
        jeter_modele(m);
    }
}

// Des fichiers aux CRC justes, mais qui mentent

static fson_etat_t etat_de(fichier_t *f)
{
    bool faux = false;
    fson_etat_t etat = relire(f, NULL, &faux);
    VERIFIER(!faux && f->hors == 0, "%s, %d lectures hors du fichier", faux ? "des données fausses" : "rien de faux", f->hors);
    return etat;
}

// Un fichier dont on choisit les champs et les morceaux. Les zones : des zéros.
static fson_etat_t menteur(const fson_sample_t *champs, const char *morceaux, uint32_t octets_zone, uint32_t poids)
{
    static const patch_t P;
    static const uint8_t ZEROS[4096];
    // Les champs qu'on glisse dans un patch (champs NULL).
    static const fson_sample_t UN = { .frequence = 16364, .canaux = 2, .nb_zones = 1, .zones = { { 60, 0, 127, 8, 0 } } };
    fichier_t f = fichier(0);
    main_entete(&f, "Menteur", champs, poids);
    for (const char *c = morceaux; *c; c++)
    {
        char e[5] = "ZON?";
        if (*c == 'P')
            main_morceau(&f, "PATC", P.p, 40);
        else if (*c == 'p')
            main_morceau(&f, "PATC", ZEROS, 41);
        else if (*c == 'S')
            main_champs(&f, champs ? champs : &UN, 0);
        else if (*c == 'l')
            main_champs(&f, champs, 12);
        else if (*c == 'G')
            main_champs(&f, champs, 3000);
        else if (*c == 'c')
            main_champs(&f, champs, -12);
        else if (*c == 's')
            main_morceau(&f, "SAMP", ZEROS, 3);
        else if (*c == 'L')
            main_morceau(&f, "LABO", ZEROS, 5);
        else if (*c == 'R')
            main_morceau(&f, "PRIS", ZEROS, 10);
        else if (*c == 'r')
            main_morceau(&f, "PRIS", ZEROS, 11);
        else if (*c == '?')
            main_morceau(&f, "ZON9", ZEROS, 7);
        else
        {
            e[3] = *c;
            main_morceau(&f, e, ZEROS, octets_zone);
        }
    }
    main_fermer(&f);
    fson_etat_t etat = etat_de(&f);
    jeter(&f);
    return etat;
}

static void essai_menteurs(void)
{
    titre("des champs faux sous un CRC juste");
    const fson_sample_t bon = { .frequence = 16364, .canaux = 2, .nb_zones = 2,
                                .zones = { { 43, -12, 48, 3, 5 }, { 55, 0, 127, 8, 0 } } };
    // 8 trames stéréo par zone : 32 octets.
    VERIFIER(menteur(&bon, "PS12", 32, 64) == FSON_OK, "le témoin est refusé");
    VERIFIER(menteur(&bon, "2R1SLP", 32, 64) == FSON_OK, "les morceaux dans un autre ordre");
    VERIFIER(menteur(NULL, "P", 0, 0) == FSON_OK, "le patch témoin est refusé");
    static const char *const MORCEAUX[] =
        { "", "S12", "p", "pS12", "PS1", "PS2", "PS123", "PS128", "P12", "PSS12", "PPS12", "PS122", "PS12LL", "PS12RR", "PS12r", "Ps12", "Pl12", "PG12", "Pc12",
          "P" };
    for (size_t k = 0; k < sizeof(MORCEAUX) / sizeof(MORCEAUX[0]); k++)
        VERIFIER(menteur(&bon, MORCEAUX[k], 32, 64) == FSON_ABIME, "les morceaux « %s » passent", MORCEAUX[k]);
    VERIFIER(menteur(NULL, "PS", 0, 0) == FSON_ABIME && menteur(NULL, "P1", 32, 0) == FSON_ABIME, "un patch avec un sample");
    VERIFIER(menteur(NULL, "P", 0, 64) == FSON_ABIME, "un patch qui pèse");
    VERIFIER(menteur(&bon, "PS12", 28, 64) == FSON_ABIME && menteur(&bon, "PS12", 36, 64) == FSON_ABIME, "des zones d'une autre taille");
    VERIFIER(menteur(&bon, "PS12", 32, 60) == FSON_ABIME && menteur(&bon, "PS12", 32, 0) == FSON_ABIME, "un autre poids");
#define FAUX(changement, quoi)                                                          \
    do {                                                                                \
        fson_sample_t s = bon;                                                          \
        changement;                                                                     \
        VERIFIER(menteur(&s, "PS12", 32, 64) == FSON_ABIME, "%s passe", quoi);          \
    } while (0)
    FAUX(s.frequence = 22050, "une fréquence de 22 050 Hz");
    FAUX(s.frequence = 0, "une fréquence nulle");
    FAUX(s.canaux = 0, "aucun canal");
    FAUX(s.canaux = 3, "trois canaux");
    FAUX(s.nb_zones = 0, "aucune zone");
    FAUX(s.nb_zones = 9, "neuf zones");
    FAUX(s.nb_zones = 255, "255 zones");
    FAUX(s.zones[0].racine = 128, "une racine de 128");
    FAUX(s.zones[0].centiemes = 101, "101 centièmes");
    FAUX(s.zones[0].centiemes = -128, "−128 centièmes");
    FAUX(s.zones[1].derniere = 128, "une dernière note de 128");
    FAUX(s.zones[1].derniere = 48, "deux zones jusqu'à la même note");
    FAUX(s.zones[1].derniere = 20, "des zones dans le désordre");
    FAUX(s.zones[0].tete = s.zones[0].boucle = 0, "une zone vide");
    // Des tailles qui débordent de 32 bits en retombant sur 32 octets.
    FAUX(s.zones[0].tete = 0x40000003u, "une tête qui déborde");
    FAUX((s.zones[0].tete = 0xFFFFFFFFu, s.zones[0].boucle = 9), "une tête et une boucle qui débordent");
#undef FAUX

    // Un dernier morceau sans les zéros qui le finissent : le fichier annonce
    // sa vraie taille, mais le morceau en sort.
    static const patch_t P;
    for (uint32_t n = 5; n < 9; n++)
    {
        fichier_t g = fichier(0);
        main_entete(&g, "Court", NULL, 0);
        main_morceau(&g, "PATC", P.p, 40);
        main_morceau(&g, "NEUF", "abcdefgh", n);
        g.n = 120 + 12 + n;
        nombre(&g, envoi_crc(g.o + 132, n), 4);
        main_fermer(&g);
        fson_etat_t etat = etat_de(&g);
        VERIFIER(etat == (n == 8 ? FSON_OK : FSON_ABIME), "un morceau de %u octets sans ses zéros : %d", n, etat);
        jeter(&g);
    }

    titre("un patch hors de ses bornes y est remis");
    uint8_t p[40];
    memset(p, 255, sizeof(p));
    fichier_t f = fichier(0);
    main_entete(&f, "Fou", NULL, 0);
    main_morceau(&f, "PATC", p, 40);
    main_fermer(&f);
    fson_lecteur_t l;
    patch_t lu;
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && fson_lire_patch(&l, &lu) == FSON_OK, "le patch ne se lit pas");
    for (int i = 0; i < NB_PARAMS; i++)
        VERIFIER(lu.p[i] == PARAMS[i].max, "le réglage %d vaut %d", i, lu.p[i]);
    jeter(&f);

    titre("20 000 menteurs au hasard");
    int passes = 0;
    for (int k = 0; k < 20000; k++)
    {
        graine = 104729u * (uint32_t)k + 3;
        modele_t *m = modele((int)hasard(8), 1 + (int)hasard(FSON_ZONES_MAX), 24);
        f = ecrit(m);
        // Un à trois octets changés, puis tous les CRC refaits : ceux des
        // morceaux qu'on retrouve encore, tant que leur taille tient.
        for (uint32_t i = 1 + hasard(3); i; i--)
        {
            static const uint8_t BORNES[] = { 0, 1, 2, 3, 127, 128, 255 };
            uint32_t ou = hasard(3) ? hasard(f.n < 200 ? f.n : 200) : hasard(f.n);
            if (ou >= 8 && ou < 12)
                continue;       // la taille du fichier : les coupures l'essaient
            f.o[ou] = hasard(2) ? BORNES[hasard(sizeof(BORNES))] : (uint8_t)hasard(256);
        }
        poser32(f.o + 60, envoi_crc(f.o, 60));
        for (uint32_t q = 64; q + 16 <= f.n; )
        {
            uint32_t n = 0;
            for (int i = 0; i < 4; i++)
                n |= (uint32_t)f.o[q + 4 + i] << 8 * i;
            poser32(f.o + q + 8, envoi_crc(f.o + q, 8));
            uint32_t large = (n + 3) & ~3u;
            if (n > f.n || large > f.n - q - 16)
                break;
            poser32(f.o + q + 12 + large, envoi_crc(f.o + q + 12, large));
            q += 16 + large;
        }
        passes += etat_de(&f) == FSON_OK;
        jeter(&f);
        jeter_modele(m);
    }
    VERIFIER(passes > 2000 && passes < 18000, "%d menteurs lisibles sur 20 000 : l'essai n'essaie plus rien", passes);
}

static void essai_inconnus(void)
{
    titre("un morceau inconnu est sauté");
    const fson_sample_t bon = { .frequence = 32728, .canaux = 1, .nb_zones = 2,
                                .zones = { { 60, 0, 64, 3, 5 }, { 72, 100, 80, 0, 8 } } };
    VERIFIER(menteur(&bon, "?P?S?1?2L?R?", 16, 32) == FSON_OK, "des inconnus partout");
    VERIFIER(menteur(NULL, "?P", 0, 0) == FSON_OK, "un inconnu avant le patch");
    char beaucoup[80] = "P";
    memset(beaucoup + 1, '?', FSON_MORCEAUX_MAX - 1);
    VERIFIER(menteur(NULL, beaucoup, 0, 0) == FSON_OK, "%d morceaux", FSON_MORCEAUX_MAX);
    beaucoup[FSON_MORCEAUX_MAX] = '?';
    VERIFIER(menteur(NULL, beaucoup, 0, 0) == FSON_ABIME, "un morceau de trop");

    // Un morceau abîmé qu'on ne lit pas n'empêche pas le patch ; la
    // vérification entière le voit.
    static const patch_t P;
    fichier_t f = fichier(0);
    main_entete(&f, "Inconnu", NULL, 0);
    main_morceau(&f, "NEUF", "abcdefg", 7);
    uint32_t dedans = f.n - 8;
    main_morceau(&f, "PATC", P.p, 40);
    main_fermer(&f);
    f.o[dedans] ^= 1;
    fson_lecteur_t l;
    patch_t p;
    uint8_t tampon[5];
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && fson_lire_patch(&l, &p) == FSON_OK, "le patch après un inconnu abîmé");
    VERIFIER(fson_verifier(&l, tampon, sizeof(tampon)) == FSON_ABIME, "un inconnu abîmé passe la vérification");
    jeter(&f);
}

static void essai_versions(void)
{
    titre("une version à venir, ou autre chose qu'un son");
    modele_t *m = modele(AVEC_TOUT, 4, 30);
    for (int v = 0; v < 65536; v += v < 4 ? 1 : 1021)
    {
        fichier_t f = ecrit(m);
        f.o[4] = (uint8_t)v;
        f.o[5] = (uint8_t)(v >> 8);
        // Ce qu'une version à venir pourrait écrire là : la nôtre ne le lit pas.
        if (v > 1)
            memset(f.o + 36, 0xEE, 24);
        poser32(f.o + 60, envoi_crc(f.o, 60));
        fson_etat_t attendu = v == 0 ? FSON_ABIME : (v == 1 ? FSON_OK : FSON_A_VENIR);
        fson_entete_t e;
        fson_etat_t etat = fson_lire_entete(lire, &f, f.n, &e);
        VERIFIER(etat == attendu, "la version %d : %d", v, etat);
        VERIFIER(v == 0 ? !e.nom[0] : !strcmp(e.nom, m->nom) && e.octets == f.n, "le nom d'un son de la version %d : « %s »", v, e.nom);
        VERIFIER(v < 2 || (!e.forme && !e.nb_zones && !e.poids), "des champs d'une version à venir");
        etat = etat_de(&f);
        VERIFIER(etat == attendu, "ouvrir la version %d : %d", v, etat);
        jeter(&f);
    }
    jeter_modele(m);
    projet_t projet;
    projet_defaut(&projet);
    fichier_t f = fichier(sizeof(projet));
    memcpy(f.o, &projet, sizeof(projet));
    VERIFIER(etat_de(&f) == FSON_PAS_UN_SON, "un projet est un son");
    jeter(&f);
    f = fichier(0);
    VERIFIER(etat_de(&f) == FSON_PAS_UN_SON, "un fichier vide est un son");
    jeter(&f);
}

static void essai_pannes(void)
{
    titre("la carte qui lâche");
    modele_t *m = modele(AVEC_TOUT, 4, 5000);
    fichier_t f = ecrit(m);
    bool faux = false;
    relire(&f, m, &faux);
    int lectures = f.appels;
    for (int k = 1; k <= 2 * lectures; k++)
    {
        // D'abord une panne qui dure, puis une d'un seul appel.
        f.appels = 0;
        f.seule = k > lectures;
        f.panne = f.seule ? k - lectures : k;
        faux = false;
        fson_etat_t etat = relire(&f, m, &faux);
        VERIFIER(etat == FSON_CARTE || (etat == FSON_OK && f.appels < f.panne), "la lecture %d sur %d échoue : %d", f.panne,
                 lectures, etat);
        VERIFIER(!faux, "la lecture %d échoue : des données fausses rendues pour bonnes", f.panne);
    }
    fichier_t g = fichier(0);
    fson_ecrire(&m->son, ecrire, &g);
    int ecritures = g.appels;
    jeter(&g);
    for (int k = 1; k <= ecritures; k++)
    {
        g = fichier(0);
        g.panne = k;
        VERIFIER(fson_ecrire(&m->son, ecrire, &g) == FSON_CARTE, "l'écriture %d sur %d échoue sans le dire", k, ecritures);
        VERIFIER(g.appels == k, "%d écritures après l'échec", g.appels - k);
        g.panne = 0;
        fson_lecteur_t l;
        VERIFIER(fson_ouvrir(&l, lire, &g, g.n) != FSON_OK, "le fichier laissé par l'échec %d s'ouvre", k);
        jeter(&g);
    }
    jeter(&f);
    jeter_modele(m);
}

static void essai_refus(void)
{
    titre("un son que le format refuse n'écrit rien");
    modele_t *m = modele(AVEC_TOUT, 3, 50);
    const fson_son_t bon = m->son;
    const fson_sample_t champs = m->sample;
#define REFUSE(changement, quoi)                                                                        \
    do {                                                                                                \
        fson_son_t s = bon;                                                                             \
        fson_sample_t c = champs;                                                                       \
        s.sample = &c;                                                                                  \
        changement;                                                                                     \
        fichier_t f = fichier(0);                                                                       \
        VERIFIER(fson_taille(&s) == 0 && fson_ecrire(&s, ecrire, &f) == FSON_INVALIDE && f.appels == 0, \
                 "%s s'écrit", quoi);                                                                   \
        jeter(&f);                                                                                      \
    } while (0)
    REFUSE(s.nom = NULL, "un son sans nom");
    REFUSE(s.patch = NULL, "un son sans patch");
    REFUSE(s.recette = NULL, "une recette sans octets");
    REFUSE(s.prise = NULL, "une prise sans trames");
    REFUSE(s.zones[1] = NULL, "une zone sans échantillons");
    REFUSE(c.nb_zones = 0, "un sample sans zone");
    REFUSE(c.nb_zones = 9, "un sample de neuf zones");
    REFUSE(c.canaux = 3, "un sample à trois canaux");
    REFUSE(c.frequence = 44100, "un sample à 44 100 Hz");
    REFUSE(c.zones[2].derniere = c.zones[1].derniere, "deux zones jusqu'à la même note");
    REFUSE((c.zones[1].tete = 0, c.zones[1].boucle = 0), "une zone vide");
    REFUSE(c.zones[1].tete = 0x7FFFFFFF, "une zone plus grande qu'un fichier");
    REFUSE(s.prise_trames = 0xFFFFFFFFu, "une prise plus grande qu'un fichier");
    REFUSE(s.recette_octets = 0xFFFFFFFFu, "une recette plus grande qu'un fichier");
#undef REFUSE
    jeter_modele(m);
}

int main(void)
{
    essai_crc();
    essai_format();
    essai_aller_retour();
    essai_vrai_fichier();
    essai_abimes();
    essai_menteurs();
    essai_inconnus();
    essai_versions();
    essai_pannes();
    essai_refus();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
