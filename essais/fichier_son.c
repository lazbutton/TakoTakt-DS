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

// La version 3 (ou celle qu'un essai veut : 1, 2, dont le patch a 40 réglages).
static int main_version;

static uint32_t main_reglages(void)
{
    return main_version && main_version < 3 ? 40 : 68;
}

static void main_entete(fichier_t *f, const char *nom, const fson_sample_t *s, uint32_t poids)
{
    suite(f, "TSON", 4);
    nombre(f, main_version ? main_version : 3, 2);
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
    main_morceau(&f, "PATC", s->patch->p, main_reglages());
    if (s->etiquette)
    {
        fichier_t c = fichier(0);
        octet(&c, s->etiquette->favori);
        nombre(&c, 0, 3);
        suite(&c, s->etiquette->texte, 12);
        main_morceau(&f, "ETIQ", c.o, c.n);
        jeter(&c);
    }
    if (s->sample)
    {
        main_champs(&f, s->sample, 0);
        if (s->table)
        {
            fichier_t c = fichier(0);
            nombre(&c, s->table->cycle, 2);
            nombre(&c, s->table->nb_cycles, 2);
            nombre(&c, 0, 4);
            main_morceau(&f, "TABL", c.o, c.n);
            jeter(&c);
        }
        if (s->grain)
            main_morceau(&f, "GRAI", s->grain, 32);
        if (s->tempo)
        {
            fichier_t c = fichier(0);
            nombre(&c, s->tempo->milli_bpm, 4);
            nombre(&c, s->tempo->temps, 2);
            nombre(&c, 0, 2);
            main_morceau(&f, "TEMP", c.o, c.n);
            jeter(&c);
        }
        for (int i = 0; i < s->sample->nb_zones; i++)
        {
            // « ZON1 » à « ZON9 », puis « ZONA » à « ZONG »
            char e[8] = "ZON?";
            e[3] = "123456789ABCDEFG"[i];
            const fson_zone_t *z = &s->sample->zones[i];
            main_morceau(&f, e, s->zones[i], (z->tete + z->boucle) * s->sample->canaux * 2);
        }
    }
    if (s->recette_octets)
        main_morceau(&f, "LABO", s->recette, s->recette_octets);
    if (s->prise_trames)
        main_morceau(&f, "PRIS", s->prise, s->prise_trames * 2);
    for (int i = 0; i < 16; i++)
        if (s->prises[i].trames)
        {
            char e[8];
            snprintf(e, sizeof(e), "PR%02d", i + 1);
            fichier_t c = fichier(0);
            nombre(&c, s->prises[i].frequence, 2);
            nombre(&c, 0, 2);
            nombre(&c, s->prises[i].trames, 4);
            suite(&c, s->prises_ech[i], s->prises[i].trames * 2);
            main_morceau(&f, e, c.o, c.n);
            jeter(&c);
        }
    main_fermer(&f);
    return f;
}

// Un son au hasard, tout ce qu'il contient dans des blocs à lui

typedef struct
{
    char nom[NOM_MAX];
    patch_t patch;
    fson_sample_t sample;
    uint8_t grain[GRAIN_OCTETS];
    fson_tempo_t tempo;
    fson_etiquette_t etiquette;
    fson_table_t table;
    fson_son_t son;
} modele_t;

// Le sampler : un nuage, un tempo et une table ne vont qu'avec un sample (sans
// lui, le modèle les laisse) ; une table, que si la première zone en tient une.
enum { AVEC_SAMPLE = 1, AVEC_RECETTE = 2, AVEC_PRISE = 4, AVEC_TOUT = 7,
       AVEC_GRAIN = 8, AVEC_TEMPO = 16, AVEC_ETIQ = 32, AVEC_TABLE = 64, AVEC_PRISES = 128,
       AVEC_SAMPLER = 248, AVEC_VRAIMENT_TOUT = 255, NB_AVEC = 256 };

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
            derniere += 1 + (int)hasard(nb_zones > 8 ? 7 : 15);     // seize zones tiennent sous la note 127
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
    if ((avec & AVEC_GRAIN) && m->son.sample)
    {
        for (int i = 0; i < GRAIN_OCTETS; i++)
            m->grain[i] = (uint8_t)hasard(256);
        grain_octets_borner(m->grain);
        m->son.grain = m->grain;
    }
    if ((avec & AVEC_TEMPO) && m->son.sample)
    {
        m->tempo = (fson_tempo_t){ .milli_bpm = FSON_TEMPO_MIN + hasard(FSON_TEMPO_MAX - FSON_TEMPO_MIN + 1),
                                   .temps = (uint16_t)(1 + hasard(FSON_TEMPS_MAX)) };
        m->son.tempo = &m->tempo;
    }
    if (avec & AVEC_ETIQ)
    {
        static const char *const ETIQUETTES[] = { "", "Kick", "Texture", "Voix d'été", "Percussion!" };
        fson_etiquette_regler(&m->etiquette, (uint8_t)hasard(2), ETIQUETTES[hasard(sizeof(ETIQUETTES) / sizeof(ETIQUETTES[0]))]);
        m->son.etiquette = &m->etiquette;
    }
    uint32_t premiere = m->son.sample ? m->sample.zones[0].tete + m->sample.zones[0].boucle : 0;
    if ((avec & AVEC_TABLE) && premiere >= FSON_CYCLE_MIN)
    {
        m->table.cycle = (uint16_t)(FSON_CYCLE_MIN + hasard(premiere - FSON_CYCLE_MIN + 1 < 300 ? premiere - FSON_CYCLE_MIN + 1 : 300));
        m->table.nb_cycles = (uint16_t)(1 + hasard(premiere / m->table.cycle < 256 ? premiere / m->table.cycle : 256));
        m->son.table = &m->table;
    }
    if (avec & AVEC_PRISES)
        for (int k = 1 + (int)hasard(3); k; k--)
        {
            int i = (int)hasard(FSON_PRISES_MAX);
            if (m->son.prises[i].trames)
                continue;
            m->son.prises[i] = (fson_prise_t){ .frequence = hasard(2) ? FSON_FREQ_BASSE : FSON_FREQ_HAUTE,
                                               .trames = 1 + hasard(trames_max) };
            m->son.prises_ech[i] = bloc_au_hasard(m->son.prises[i].trames * 2);
        }
    return m;
}

static void jeter_modele(modele_t *m)
{
    for (int i = 0; i < FSON_PRISES_MAX; i++)
        free((void *)m->son.prises_ech[i]);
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
        uint8_t g[GRAIN_OCTETS];
        fson_etiquette_t eq;
        if (fson_lire_patch(&l, &p) != FSON_ABSENT || fson_lire_zone(&l, 0, t, 2) != FSON_ABSENT
            || fson_verifier(&l, t, 2) != FSON_ABSENT || l.sample.nb_zones || l.recette_octets || l.prise_trames
            || fson_lire_grain(&l, g) != FSON_ABSENT
            || fson_lire_etiquette(&l, &eq) != FSON_ABSENT || fson_lire_prise_n(&l, 0, t, 1) != FSON_ABSENT
            || fson_recopier(&l, NULL, NULL, ecrire, f, t, 2) != FSON_ABSENT || fson_etiquette_ou(&l)
            || l.grain || l.tempo.milli_bpm || l.etiquette || l.table.cycle || l.prises[0].trames)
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
    // Le sampler : le nuage, le tempo, l'étiquette, la table, les prises.
    {
        static const uint8_t RIEN[GRAIN_OCTETS];
        uint8_t g[GRAIN_OCTETS];
        fson_etiquette_t eq;
        if (m && (l.grain != (m->son.grain != NULL) || l.tempo.milli_bpm != m->tempo.milli_bpm
                  || l.tempo.temps != m->tempo.temps || l.etiquette != (m->son.etiquette != NULL)
                  || l.table.cycle != m->table.cycle || l.table.nb_cycles != m->table.nb_cycles))
            *faux = true;
        if (l.tempo.milli_bpm && (l.tempo.milli_bpm < FSON_TEMPO_MIN || l.tempo.milli_bpm > FSON_TEMPO_MAX || !l.tempo.temps))
            *faux = true;       // un tempo hors de ses bornes
        if (l.table.cycle && (uint64_t)l.table.cycle * l.table.nb_cycles > (uint64_t)l.sample.zones[0].tete + l.sample.zones[0].boucle)
            *faux = true;       // une table plus grande que sa zone
        etat = fson_lire_grain(&l, g);
        if (etat != (l.grain ? etat : FSON_ABSENT) || (etat == FSON_OK && m && memcmp(g, m->grain, sizeof(g)))
            || (etat != FSON_OK && memcmp(g, RIEN, sizeof(g))))
            *faux = true;
        if (premier == FSON_OK && l.grain)
            premier = etat;
        etat = fson_lire_etiquette(&l, &eq);
        if (etat != (l.etiquette ? etat : FSON_ABSENT) || (etat == FSON_OK && m && memcmp(&eq, &m->etiquette, sizeof(eq)))
            || (etat != FSON_OK && (eq.favori || eq.texte[0])))
            *faux = true;
        if (premier == FSON_OK && l.etiquette)
            premier = etat;
        for (int i = 0; i < FSON_PRISES_MAX; i++)
        {
            if (m && (l.prises[i].trames != m->son.prises[i].trames
                      || (l.prises[i].trames && l.prises[i].frequence != m->son.prises[i].frequence)))
                *faux = true;
            if (!l.prises[i].trames)
            {
                int16_t t[1];
                if (fson_lire_prise_n(&l, i, t, 1) != FSON_ABSENT)
                    *faux = true;
                continue;
            }
            if (l.prises[i].trames > f->n)
            {
                *faux = true;   // une prise plus grande que son fichier
                continue;
            }
            int16_t *t = malloc(l.prises[i].trames * 2);
            memset(t, 0x55, l.prises[i].trames * 2);
            etat = fson_lire_prise_n(&l, i, t, l.prises[i].trames);
            if (etat == FSON_OK && m && memcmp(t, m->son.prises_ech[i], l.prises[i].trames * 2))
                *faux = true;
            for (uint32_t k = 0; etat != FSON_OK && k < l.prises[i].trames; k++)
                if (t[k])
                {
                    *faux = true;
                    break;
                }
            if (premier == FSON_OK)
                premier = etat;
            free(t);
        }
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
    // Un patch seul : 64 octets d'en-tête, un morceau de 16 + 68.
    modele_t *m = modele(0, 0, 1);
    fichier_t f = ecrit(m);
    VERIFIER(f.n == 148, "un patch fait %u octets", f.n);
    VERIFIER(!memcmp(f.o, "TSON\3\0\0\0\224\0\0\0", 12), "le début de l'en-tête");
    VERIFIER(!memcmp(f.o + 64, "PATC\104\0\0\0", 8) && !memcmp(f.o + 76, m->patch.p, 68), "le morceau du patch");
    jeter(&f);
    jeter_modele(m);
    for (int k = 0; k < 400; k++)
    {
        m = modele((int)hasard(NB_AVEC), 1 + (int)hasard(FSON_ZONES_MAX), 60);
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
        { AVEC_VRAIMENT_TOUT, 4, 9000 }, { AVEC_VRAIMENT_TOUT, 16, 6000 }, { AVEC_SAMPLE | AVEC_SAMPLER, 9, 300 },
        { AVEC_ETIQ | AVEC_PRISES, 0, 70000 }, { AVEC_VRAIMENT_TOUT, 1, 9 },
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
        { { 0, 0, 1 }, { AVEC_SAMPLE, 4, 12 }, { AVEC_PRISE, 0, 30 }, { AVEC_TOUT, 4, 12 },
          { AVEC_VRAIMENT_TOUT, 3, 14 }, { AVEC_SAMPLE | AVEC_SAMPLER, 10, 12 }, { AVEC_ETIQ | AVEC_PRISES, 0, 9 } };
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
        modele_t *m = modele((int)hasard(NB_AVEC), 1 + (int)hasard(FSON_ZONES_MAX), 40);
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
            main_morceau(&f, "PATC", P.p, main_reglages());
        else if (*c == 'p')
            main_morceau(&f, "PATC", ZEROS, main_reglages() + 1);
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
            main_morceau(&f, "NEUF", ZEROS, 7);
        else if (*c == 'g' || *c == 'h')
            main_morceau(&f, "GRAI", ZEROS, *c == 'g' ? 32 : 31);
        else if (*c == 't' || *c == 'u' || *c == 'v')
        {
            // 120 battements par minute, quatre temps ; un tempo nul ; un octet de trop
            static const uint8_t TEMPO[9] = { 0xC0, 0xD4, 0x01, 0x00, 4, 0, 0, 0, 0 };
            main_morceau(&f, "TEMP", *c == 'u' ? ZEROS : TEMPO, *c == 'v' ? 9 : 8);
        }
        else if (*c == 'e' || *c == 'f')
            main_morceau(&f, "ETIQ", "\1\0\0\0Kick\0\0\0\0\0\0\0\0", *c == 'e' ? 16 : 15);
        else if (*c == 'w' || *c == 'x' || *c == 'y' || *c == 'z')
        {
            // Un cycle de 8 trames ; deux (plus que la première zone) ; un cycle de 7 trames ; aucun cycle
            static const uint8_t TABLES[4][8] = { { 8, 0, 1, 0 }, { 8, 0, 2, 0 }, { 7, 0, 1, 0 }, { 8, 0, 0, 0 } };
            main_morceau(&f, "TABL", TABLES[*c - 'w'], 8);
        }
        else if (*c == 'a' || *c == 'b' || *c == 'm' || *c == 'n' || *c == 'o' || *c == 'q')
        {
            // Deux trames à 16 364 Hz ; une trame de moins qu'annoncé ; à 22 050 Hz ; ailleurs que de 01 à 16
            static const uint8_t PRISE[12] = { 0xEC, 0x3F, 0, 0, 2, 0, 0, 0, 1, 2, 3, 4 };
            static const uint8_t AUTRE[12] = { 0x22, 0x56, 0, 0, 2, 0, 0, 0, 1, 2, 3, 4 };
            main_morceau(&f, *c == 'n' ? "PR17" : (*c == 'o' ? "PR00" : (*c == 'q' ? "PR16" : "PR01")), *c == 'm' ? AUTRE : PRISE,
                         *c == 'b' ? 10 : 12);
        }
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

    titre("le sampler : des morceaux faux sous un CRC juste");
    // La première zone du témoin a 8 trames : une table d'un cycle de 8 y tient.
    VERIFIER(menteur(&bon, "PS12gtewaq", 32, 64) == FSON_OK, "le témoin du sampler est refusé");
    VERIFIER(menteur(&bon, "qawetgP2S1", 32, 64) == FSON_OK, "le sampler dans un autre ordre");
    VERIFIER(menteur(NULL, "Pea", 0, 0) == FSON_OK, "un patch rangé, avec une prise");
    VERIFIER(menteur(&bon, "PS12no", 32, 64) == FSON_OK, "« PR17 » et « PR00 » ne sont pas des inconnus");
    static const char *const SAMPLER[] =
        { "PS12h", "PS12u", "PS12v", "PS12f", "PS12x", "PS12y", "PS12z", "PS12b", "PS12m", "PS12gg", "PS12tt", "PS12ee",
          "PS12ww", "PS12aa", "PS12qq" };
    for (size_t k = 0; k < sizeof(SAMPLER) / sizeof(SAMPLER[0]); k++)
        VERIFIER(menteur(&bon, SAMPLER[k], 32, 64) == FSON_ABIME, "les morceaux « %s » passent", SAMPLER[k]);
    VERIFIER(menteur(NULL, "Pg", 0, 0) == FSON_ABIME && menteur(NULL, "Pt", 0, 0) == FSON_ABIME
                 && menteur(NULL, "Pw", 0, 0) == FSON_ABIME, "un patch avec un nuage, un tempo ou une table");
    VERIFIER(menteur(NULL, "Pf", 0, 0) == FSON_ABIME && menteur(NULL, "Pb", 0, 0) == FSON_ABIME, "un patch mal rangé");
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
        main_morceau(&g, "PATC", P.p, main_reglages());
        main_morceau(&g, "NEUF", "abcdefgh", n);
        g.n = 148 + 12 + n;             // après l'en-tête et le patch
        nombre(&g, envoi_crc(g.o + 160, n), 4);
        main_fermer(&g);
        fson_etat_t etat = etat_de(&g);
        VERIFIER(etat == (n == 8 ? FSON_OK : FSON_ABIME), "un morceau de %u octets sans ses zéros : %d", n, etat);
        jeter(&g);
    }

    titre("un patch hors de ses bornes y est remis");
    uint8_t p[NB_PARAMS];
    memset(p, 255, sizeof(p));
    fichier_t f = fichier(0);
    main_entete(&f, "Fou", NULL, 0);
    main_morceau(&f, "PATC", p, main_reglages());
    main_fermer(&f);
    fson_lecteur_t l;
    patch_t lu;
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && fson_lire_patch(&l, &lu) == FSON_OK, "le patch ne se lit pas");
    for (int i = 0; i < NB_PARAMS; i++)
        VERIFIER(lu.p[i] == PARAMS[i].max, "le réglage %d vaut %d", i, lu.p[i]);
    jeter(&f);

    titre("un nuage hors de ses bornes y est remis, sa réserve à zéro");
    {
        uint8_t fou[GRAIN_OCTETS], lu_g[GRAIN_OCTETS], bornes[GRAIN_OCTETS];
        memset(fou, 255, sizeof(fou));
        memset(bornes, 255, sizeof(bornes));
        grain_octets_borner(bornes);
        int16_t trames[16] = { 0 };     // huit trames stéréo par zone
        f = fichier(0);
        main_entete(&f, "Nuage fou", &bon, 64);
        main_morceau(&f, "PATC", p, main_reglages());
        main_champs(&f, &bon, 0);
        main_morceau(&f, "GRAI", fou, 32);
        main_morceau(&f, "ZON1", trames, 32);
        main_morceau(&f, "ZON2", trames, 32);
        main_fermer(&f);
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && l.grain && fson_lire_grain(&l, lu_g) == FSON_OK
                     && !memcmp(lu_g, bornes, sizeof(bornes)), "le nuage fou n'est pas remis dans ses bornes");
        VERIFIER(bornes[0] == 2 && bornes[4] == 200 && bornes[13] == 5 && bornes[24] == 1 && bornes[25] == 0 && bornes[31] == 0,
                 "les bornes d'un nuage : %d %d %d %d %d", bornes[0], bornes[4], bornes[13], bornes[24], bornes[25]);
        jeter(&f);
    }

    titre("20 000 menteurs au hasard");
    int passes = 0;
    for (int k = 0; k < 20000; k++)
    {
        graine = 104729u * (uint32_t)k + 3;
        modele_t *m = modele((int)hasard(NB_AVEC), 1 + (int)hasard(FSON_ZONES_MAX), 24);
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
    main_morceau(&f, "PATC", P.p, main_reglages());
    main_fermer(&f);
    f.o[dedans] ^= 1;
    fson_lecteur_t l;
    patch_t p;
    uint8_t tampon[5];
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && fson_lire_patch(&l, &p) == FSON_OK, "le patch après un inconnu abîmé");
    VERIFIER(fson_verifier(&l, tampon, sizeof(tampon)) == FSON_ABIME, "un inconnu abîmé passe la vérification");
    jeter(&f);
}

// Le fichier d'un modèle, un « TYPE » de n octets posé entre l'en-tête et la
// suite, comme par le Lab (ou, « a_la_fin », après tout le reste).
static fichier_t type_pose(const modele_t *m, const void *contenu, uint32_t n, bool a_la_fin)
{
    fichier_t f = ecrit(m), g = fichier(0);
    const uint32_t ou = a_la_fin ? f.n : FSON_ENTETE;
    suite(&g, f.o, ou);
    main_morceau(&g, "TYPE", contenu, n);
    suite(&g, f.o + ou, f.n - ou);
    main_fermer(&g);
    jeter(&f);
    return g;
}

static void essai_type(void)
{
    titre("le type de sampling : lu, et rien d'autre ne change ; sans lui, abîmé ou à venir, pas de type");
    static const int FORMES[] = { AVEC_SAMPLE, AVEC_VRAIMENT_TOUT, 0 };
    for (int k = 0; k < 3; k++)
    {
        modele_t *m = modele(FORMES[k], FORMES[k] ? 3 : 0, 200);
        fichier_t sans = ecrit(m);
        fson_lecteur_t l;
        VERIFIER(fson_ouvrir(&l, lire, &sans, sans.n) == FSON_OK && l.type == 0, "sans « TYPE » : le type %d", l.type);
        for (int type = 0; type <= 255; type = type < 10 ? type + 1 : type * 2 + 1)
            for (int fin = 0; fin < 2; fin++)
            {
                const uint8_t o = (uint8_t)type;
                fichier_t f = type_pose(m, &o, 1, fin);
                bool faux = false;
                VERIFIER(relire(&f, m, &faux) == FSON_OK && !faux, "le type %d change le son", type);
                const int attendu = type <= 8 ? type + 1 : 0;
                VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && l.type == attendu, "le type %d se lit %d", type, l.type);
                jeter(&f);
            }

        // D'une autre taille : pas de type. Deux fois : refusé, comme tout morceau.
        fichier_t f = type_pose(m, "\1\1", 2, false);
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && l.type == 0, "deux octets : le type %d", l.type);
        jeter(&f);
        f = type_pose(m, "", 0, false);
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK && l.type == 0, "vide : le type %d", l.type);
        jeter(&f);
        f = type_pose(m, "\1", 1, false);
        main_morceau(&f, "TYPE", "\2", 1);
        main_fermer(&f);
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_ABIME, "deux « TYPE »");
        jeter(&f);

        // Abîmé (l'octet, ses zéros, son CRC) : le son s'ouvre, sans type ; la vérification le voit.
        for (uint32_t i = 12; i < 20; i++)
        {
            f = type_pose(m, "\1", 1, false);
            f.o[FSON_ENTETE + i] ^= 2;
            uint8_t tampon[64];
            bool ouvert = fson_ouvrir(&l, lire, &f, f.n) == FSON_OK;
            VERIFIER(ouvert && l.type == 0 && fson_verifier(&l, tampon, sizeof(tampon)) == FSON_ABIME,
                     "abîmé à l'octet %u : le type %d", i, l.type);
            jeter(&f);
        }

        // Rangé (recopié) : il garde son type.
        f = type_pose(m, "\6", 1, false);
        fichier_t c = fichier(0);
        fson_etiquette_t e;
        fson_etiquette_regler(&e, 1, "Kick");
        uint8_t tampon[64];
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK
                     && fson_recopier(&l, "Autre", &e, ecrire, &c, tampon, sizeof(tampon)) == FSON_OK
                     && fson_ouvrir(&l, lire, &c, c.n) == FSON_OK && l.type == 7, "recopié : le type %d", l.type);
        jeter(&c);

        // La carte qui lâche ne passe pas pour un son sans type.
        f.appels = 0;
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK, "ouvrir");
        const int appels = f.appels;
        for (int k2 = 1; k2 <= appels; k2++)
        {
            f.appels = 0;
            f.panne = k2;
            f.seule = true;
            VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_CARTE, "la lecture %d échoue sans le dire", k2);
        }
        jeter(&f);
        jeter(&sans);
        jeter_modele(m);
    }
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
        if (v > FSON_VERSION)
            memset(f.o + 36, 0xEE, 24);
        poser32(f.o + 60, envoi_crc(f.o, 60));
        fson_etat_t attendu = v == 0 ? FSON_ABIME : (v <= FSON_VERSION ? FSON_OK : FSON_A_VENIR);
        fson_entete_t e;
        fson_etat_t etat = fson_lire_entete(lire, &f, f.n, &e);
        VERIFIER(etat == attendu, "la version %d : %d", v, etat);
        VERIFIER(v == 0 ? !e.nom[0] : !strcmp(e.nom, m->nom) && e.octets == f.n, "le nom d'un son de la version %d : « %s »", v, e.nom);
        VERIFIER(v <= FSON_VERSION || (!e.forme && !e.nb_zones && !e.poids), "des champs d'une version à venir");
        // Ouvrir : dans les versions 1 et 2, un patch a 40 réglages, et celui-ci en a 68.
        etat = etat_de(&f);
        attendu = v == 1 || v == 2 ? FSON_ABIME : attendu;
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
    modele_t *m = modele(AVEC_VRAIMENT_TOUT, 4, 5000);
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
    REFUSE(c.nb_zones = 17, "un sample de dix-sept zones");
    REFUSE(c.canaux = 3, "un sample à trois canaux");
    REFUSE(c.frequence = 44100, "un sample à 44 100 Hz");
    REFUSE(c.zones[2].derniere = c.zones[1].derniere, "deux zones jusqu'à la même note");
    REFUSE((c.zones[1].tete = 0, c.zones[1].boucle = 0), "une zone vide");
    REFUSE(c.zones[1].tete = 0x7FFFFFFF, "une zone plus grande qu'un fichier");
    REFUSE(s.prise_trames = 0xFFFFFFFFu, "une prise plus grande qu'un fichier");
    REFUSE(s.recette_octets = 0xFFFFFFFFu, "une recette plus grande qu'un fichier");
    // Le sampler
    static const uint8_t NUAGE[GRAIN_OCTETS] = { 1, 40, 60 };
    static const int16_t TRAMES[4];
    fson_tempo_t tempo = { 120000, 4 };
    fson_table_t table = { 8, 1 };
    REFUSE((s.sample = NULL, s.grain = NUAGE), "un nuage sans sample");
    REFUSE((s.sample = NULL, s.tempo = &tempo), "un tempo sans sample");
    REFUSE((s.sample = NULL, s.table = &table), "une table sans sample");
    REFUSE((s.tempo = &tempo, tempo.milli_bpm = FSON_TEMPO_MIN - 1), "un tempo trop lent");
    REFUSE((s.tempo = &tempo, tempo.milli_bpm = FSON_TEMPO_MAX + 1), "un tempo trop rapide");
    REFUSE((s.tempo = &tempo, tempo.milli_bpm = 120000, tempo.temps = 0), "une boucle sans temps");
    REFUSE((s.tempo = &tempo, tempo.temps = FSON_TEMPS_MAX + 1), "une boucle de trop de temps");
    tempo.temps = 4;
    REFUSE((s.table = &table, table.cycle = FSON_CYCLE_MIN - 1), "un cycle trop court");
    REFUSE((s.table = &table, table.cycle = FSON_CYCLE_MAX + 1), "un cycle trop long");
    REFUSE((s.table = &table, table.cycle = 8, table.nb_cycles = 0), "une table sans cycle");
    REFUSE((s.table = &table, table.nb_cycles = 1, c.zones[0].tete = 7, c.zones[0].boucle = 0), "une table plus grande que sa zone");
    REFUSE((s.prises[3].trames = 4, s.prises[3].frequence = FSON_FREQ_BASSE), "une prise sans trames");
    REFUSE((s.prises[3].trames = 4, s.prises[3].frequence = 44100, s.prises_ech[3] = TRAMES), "une prise à 44 100 Hz");
    REFUSE((s.prises[15].trames = 0xFFFFFFFFu, s.prises[15].frequence = FSON_FREQ_HAUTE, s.prises_ech[15] = TRAMES),
           "une prise plus grande qu'un fichier");
#undef REFUSE
    jeter_modele(m);
}

// Les sons de référence (essais/references/) : écrits une fois par le code
// d'avant la version 2 du format (décembre 2026), à partir de ce contenu, avec un
// patch de 40 réglages. Le code d'aujourd'hui les relit au même son, et les récrit
// en version 3.
typedef struct
{
    patch_t patch;
    fson_sample_t sample;
    uint8_t recette[37];
    int16_t prise[300];
    int16_t zones[8][2 * 64];
} reference_t;

static void reference(reference_t *r, fson_son_t *son, bool sample)
{
    uint32_t g = 0x7AC07AC0u;
    memset(r, 0, sizeof(*r));
    // (Les choix qu'un filtre et un LFO avaient alors.)
    for (int i = 0; i < 40; i++)
        r->patch.p[i] = (uint8_t)(hasard_suivant(&g) % (i == P_FILTRE ? 3u : (i == P_LFO_FORME ? 5u : PARAMS[i].max + 1u)));
    for (unsigned i = 0; i < sizeof(r->recette); i++)
        r->recette[i] = (uint8_t)hasard_suivant(&g);
    memset(son, 0, sizeof(*son));
    son->nom = sample ? "Référence 8 zones" : "Référence";
    son->patch = &r->patch;
    son->recette = r->recette;
    son->recette_octets = sizeof(r->recette);
    if (!sample)
        return;
    for (int i = 0; i < 300; i++)
        r->prise[i] = (int16_t)hasard_suivant(&g);
    son->prise = r->prise;
    son->prise_trames = 300;
    r->sample.frequence = FSON_FREQ_HAUTE;
    r->sample.canaux = 2;
    r->sample.nb_zones = 8;
    for (int z = 0; z < 8; z++)
    {
        fson_zone_t *zone = &r->sample.zones[z];
        zone->racine = (uint8_t)(36 + 10 * z);
        zone->centiemes = (int8_t)(25 * z - 100);
        zone->derniere = (uint8_t)(z == 7 ? 127 : 40 + 10 * z);
        zone->tete = (uint32_t)(5 + 7 * z);
        zone->boucle = z % 3 ? (uint32_t)(3 + z) : 0;
        for (uint32_t i = 0; i < (zone->tete + zone->boucle) * 2; i++)
            r->zones[z][i] = (int16_t)hasard_suivant(&g);
        son->zones[z] = r->zones[z];
    }
    son->sample = &r->sample;
}

static fichier_t fichier_de_la_carte(const char *chemin)
{
    fichier_t f = fichier(0);
    FILE *o = fopen(chemin, "rb");
    VERIFIER(o, "%s : introuvable", chemin);
    int c;
    while (o && (c = fgetc(o)) != EOF)
        octet(&f, (uint32_t)c);
    if (o)
        fclose(o);
    return f;
}

static void essai_references(void)
{
    titre("les sons d'avant (version 1) : relus au même son, et récrits en version 3");
    static const struct { const char *chemin; uint32_t octets; } REFS[2] =
        { { "references/son_v1_patch.son", 176 }, { "references/son_v1_sample.son", 2116 } };
    for (int k = 0; k < 2; k++)
    {
        static reference_t r;
        fson_son_t son;
        reference(&r, &son, k);
        patch_t ancien = r.patch;
        patch_depuis_v9(&r.patch);
        if (k)
            r.patch.p[P_LFO_LARGEUR] = 0;       // un sample : elle ne menait rien
        fichier_t ref = fichier_de_la_carte(REFS[k].chemin), f = fichier(0), vieux;
        VERIFIER(ref.n == REFS[k].octets && ref.o[4] == 1 && ref.o[5] == 0, "%s : %u octets, version %d", REFS[k].chemin,
                 ref.n, ref.n > 4 ? ref.o[4] : -1);
        // Écrit à la main comme le format le dit, en version 1 : les octets du fichier.
        main_version = 1;
        son.patch = &ancien;
        vieux = main_fichier(&son);
        main_version = 0;
        son.patch = &r.patch;
        VERIFIER(vieux.n == ref.n && !memcmp(vieux.o, ref.o, ref.n), "%s : la version 1 décrite ici n'est pas la sienne (%u, %u)",
                 REFS[k].chemin, vieux.n, ref.n);
        jeter(&vieux);
        // Récrit : 28 réglages de plus, le reste pareil.
        VERIFIER(fson_ecrire(&son, ecrire, &f) == FSON_OK && f.n == ref.n + 28 && f.o[4] == 3
                 && !memcmp(f.o + 64 + 16 + 68, ref.o + 64 + 16 + 40, ref.n - 64 - 16 - 40),
                 "%s : récrit, %u octets, version %d", REFS[k].chemin, f.n, f.o[4]);
        patch_t encore;
        fson_lecteur_t lf;
        VERIFIER(fson_ouvrir(&lf, lire, &f, f.n) == FSON_OK && fson_lire_patch(&lf, &encore) == FSON_OK
                 && !memcmp(&encore, &r.patch, sizeof(encore)), "%s : récrit, un autre patch", REFS[k].chemin);
        fson_lecteur_t l;
        patch_t p;
        uint8_t tampon[300];
        VERIFIER(fson_ouvrir(&l, lire, &ref, ref.n) == FSON_OK && fson_verifier(&l, tampon, sizeof(tampon)) == FSON_OK,
                 "%s ne s'ouvre plus", REFS[k].chemin);
        VERIFIER(!strcmp(l.entete.nom, son.nom) && fson_lire_patch(&l, &p) == FSON_OK && !memcmp(&p, &r.patch, sizeof(p)),
                 "%s : « %s », un autre patch", REFS[k].chemin, l.entete.nom);
        uint8_t recette[37];
        VERIFIER(l.recette_octets == 37 && fson_lire_recette(&l, recette, 37) == FSON_OK && !memcmp(recette, r.recette, 37),
                 "%s : une autre recette", REFS[k].chemin);
        VERIFIER(!l.grain && !l.etiquette && !l.tempo.milli_bpm && !l.table.cycle && !fson_etiquette_ou(&l),
                 "%s : des morceaux du sampler", REFS[k].chemin);
        if (k)
        {
            int16_t prise[300], z[2 * 64];
            VERIFIER(memes_champs(&l.sample, &r.sample) && l.entete.poids == fson_poids(&r.sample), "d'autres zones");
            VERIFIER(l.prise_trames == 300 && fson_lire_prise(&l, prise, 300) == FSON_OK && !memcmp(prise, r.prise, 600),
                     "une autre prise");
            for (int i = 0; i < 8; i++)
                VERIFIER(fson_lire_zone(&l, i, z, sizeof(z)) == FSON_OK && !memcmp(z, r.zones[i], fson_octets_zone(&r.sample, i)),
                         "la zone %d de la référence", i);
        }
        else
            VERIFIER(l.entete.forme == FSON_PATCH && !l.sample.nb_zones && !l.prise_trames, "le patch de référence a un sample");
        jeter(&ref);
        jeter(&f);
    }
}

// Le même fichier sans les morceaux venus avec le sampler : ce qu'en lit une
// ROM d'avant, qui les saute.
static fichier_t sans_sampler(const fichier_t *f)
{
    fichier_t g = fichier(0);
    suite(&g, f->o, 64);
    for (uint32_t q = 64; q + 16 <= f->n; )
    {
        uint32_t n = 0;
        for (int i = 0; i < 4; i++)
            n |= (uint32_t)f->o[q + 4 + i] << 8 * i;
        uint32_t entier = 16 + ((n + 3) & ~3u);
        const char *e = (const char *)f->o + q;
        // (« PRIS », la prise d'avant, reste : « PR » puis deux chiffres seulement.)
        if (memcmp(e, "GRAI", 4) && memcmp(e, "TEMP", 4) && memcmp(e, "ETIQ", 4) && memcmp(e, "TABL", 4)
            && (memcmp(e, "PR", 2) || e[2] < '0' || e[2] > '9'))
            suite(&g, f->o + q, entier);
        q += entier;
    }
    main_fermer(&g);
    return g;
}

static void essai_version_2(void)
{
    titre("la version 3 pour tout ; dans la version 1, huit zones et 40 réglages au plus, dans la 2, seize zones");
    for (int zones = 1; zones <= FSON_ZONES_MAX; zones++)
    {
        modele_t *m = modele(AVEC_VRAIMENT_TOUT, zones, 40);
        fichier_t f = ecrit(m);
        VERIFIER(f.o[4] == 3 && f.o[5] == 0, "%d zones : version %d", zones, f.o[4]);
        bool faux = false;
        VERIFIER(relire(&f, m, &faux) == FSON_OK && !faux, "%d zones ne se relisent pas", zones);
        // La version 1 n'a jamais plus de huit zones, même si l'en-tête le prétend ; un
        // patch de 68 réglages n'est ni dans la 1 ni dans la 2.
        fson_lecteur_t l;
        for (int v = 1; v <= 2; v++)
        {
            main_version = v;
            fichier_t g = main_fichier(&m->son);
            main_version = 0;
            VERIFIER((fson_ouvrir(&l, lire, &g, g.n) == FSON_OK) == (zones <= 8 || v == 2), "%d zones dans la version %d", zones, v);
            jeter(&g);
            g = copie(&f);
            g.o[4] = (uint8_t)v;
            poser32(g.o + 60, envoi_crc(g.o, 60));
            VERIFIER(fson_ouvrir(&l, lire, &g, g.n) == FSON_ABIME, "68 réglages dans la version %d", v);
            jeter(&g);
        }
        jeter(&f);
        jeter_modele(m);
    }
    // La seizième zone : « ZONG ».
    modele_t *m = modele(AVEC_SAMPLE, 16, 10);
    fichier_t f = ecrit(m);
    int vues = 0;
    for (uint32_t i = 64; i + 4 <= f.n; i += 4)
        vues += !memcmp(f.o + i, "ZON9", 4) || !memcmp(f.o + i, "ZONA", 4) || !memcmp(f.o + i, "ZONG", 4);
    VERIFIER(vues >= 3, "les étiquettes des zones d'après la huitième");
    jeter(&f);
    jeter_modele(m);

    titre("d'avant : une ROM d'avant, qui saute les morceaux du sampler, lit le son qu'elle aurait écrit");
    for (int k = 0; k < 300; k++)
    {
        m = modele((int)hasard(NB_AVEC), 1 + (int)hasard(FSON_ZONES_V1), 50);
        f = ecrit(m);
        // Le même son, sans rien du sampler : ce que le code d'avant écrivait.
        fson_son_t avant = m->son;
        avant.grain = NULL;
        avant.tempo = NULL;
        avant.etiquette = NULL;
        avant.table = NULL;
        memset(avant.prises, 0, sizeof(avant.prises));
        fichier_t a = fichier(0), g = sans_sampler(&f);
        VERIFIER(fson_ecrire(&avant, ecrire, &a) == FSON_OK && a.n == g.n && !memcmp(a.o, g.o, a.n),
                 "sans ses morceaux neufs, le fichier n'est pas celui d'avant (%u octets, %u)", g.n, a.n);
        jeter(&a);
        jeter(&g);
        jeter(&f);
        jeter_modele(m);
    }

    titre("d'après : un morceau du sampler d'une autre taille est refusé, un inconnu de plus est sauté");
    m = modele(AVEC_SAMPLE | AVEC_SAMPLER, 2, 30);
    f = ecrit(m);
    fichier_t g = copie(&f);
    main_morceau(&g, "NUAG", "ce qu'une version de demain ajoutera", 36);
    main_fermer(&g);
    bool faux = false;
    VERIFIER(relire(&g, m, &faux) == FSON_OK && !faux, "un inconnu après le sampler");
    jeter(&g);
    jeter(&f);
    jeter_modele(m);
}

static void essai_ranger(void)
{
    titre("ranger : une étiquette remise dans les règles");
    static const struct { const char *de, *vers; } TEXTES[] =
    {
        { "Kick", "Kick" }, { "", "" }, { "  Snare  ", "Snare" }, { "Percussions du monde", "Percussions" },
        { "Voix d'été", "Voix d'ét" },          // douze octets : le dernier « é » ne tient pas, rien ne le remplace
        { "ab\tc\n", "abc" }, { "é\xC3", "é" }, { "\xFFsuite", "" }, { "dix octets\xE2\x82", "dix octets" },
    };
    for (size_t k = 0; k < sizeof(TEXTES) / sizeof(TEXTES[0]); k++)
    {
        fson_etiquette_t e;
        memset(&e, 0xAA, sizeof(e));
        fson_etiquette_regler(&e, 7, TEXTES[k].de);
        VERIFIER(!strcmp(e.texte, TEXTES[k].vers) && e.favori == 1, "« %s » donne « %s »", TEXTES[k].de, e.texte);
        for (size_t i = strlen(e.texte); i < FSON_ETIQUETTE; i++)
            VERIFIER(e.texte[i] == 0, "« %s » : un octet après l'étiquette", TEXTES[k].de);
    }
    fson_etiquette_t e;
    fson_etiquette_regler(&e, 0, NULL);
    VERIFIER(!e.favori && !e.texte[0], "une étiquette de rien");

    titre("ranger : sur place quand le fichier a son « ETIQ », en le recopiant sinon ; le reste ne bouge pas");
    for (int k = 0; k < 400; k++)
    {
        modele_t *m = modele((int)hasard(NB_AVEC), 1 + (int)hasard(FSON_ZONES_MAX), 60);
        fichier_t f = ecrit(m);
        const bool avait = m->son.etiquette != NULL;
        fson_etiquette_t neuve;
        fson_etiquette_regler(&neuve, (uint8_t)hasard(2), hasard(2) ? "Loop" : "Texture");
        fson_lecteur_t l;
        uint8_t tampon[700];
        uint32_t n = 1 + hasard(sizeof(tampon));
        VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK, "le fichier ne s'ouvre pas");
        VERIFIER((fson_etiquette_ou(&l) != 0) == avait, "le morceau « ETIQ » est à %u", fson_etiquette_ou(&l));

        // Tel quel : les mêmes octets.
        fichier_t c = fichier(0);
        VERIFIER(fson_recopier(&l, NULL, NULL, ecrire, &c, tampon, n) == FSON_OK && c.n == f.n && !memcmp(c.o, f.o, f.n),
                 "la copie n'est pas le fichier (%u octets, %u)", c.n, f.n);
        VERIFIER(c.longs == 0 && f.hors == 0, "une copie par blocs de plus de %d octets, ou hors du fichier", FSON_BLOC);
        jeter(&c);

        // Sous un autre nom, avec une autre étiquette : le fichier qu'on aurait écrit ainsi.
        modele_t voulu = *m;
        voulu.etiquette = neuve;
        voulu.son.etiquette = &voulu.etiquette;
        voulu.son.nom = "Copie rangée";
        snprintf(voulu.nom, sizeof(voulu.nom), "Copie rangée");
        c = fichier(0);
        VERIFIER(fson_recopier(&l, "Copie rangée", &neuve, ecrire, &c, tampon, n) == FSON_OK, "la copie rangée ne s'écrit pas");
        VERIFIER(c.n == f.n + (avait ? 0 : FSON_ETIQ_MORCEAU), "la copie rangée fait %u octets pour %u", c.n, f.n);
        bool faux = false;
        c.appels = 0;
        VERIFIER(relire(&c, &voulu, &faux) == FSON_OK && !faux, "la copie rangée ne se relit pas comme voulu");
        if (avait)
        {
            fichier_t v = ecrit(&voulu);
            VERIFIER(v.n == c.n && !memcmp(v.o, c.o, v.n), "la copie rangée n'est pas le fichier qu'on aurait écrit");
            jeter(&v);
            // Sur place : 32 octets changent, le fichier devient celui qu'on aurait écrit.
            uint8_t morceau[FSON_ETIQ_MORCEAU];
            fson_etiquette_morceau(&neuve, morceau);
            fichier_t p = copie(&f);
            memcpy(p.o + fson_etiquette_ou(&l), morceau, sizeof(morceau));
            voulu.son.nom = m->nom;
            v = ecrit(&voulu);
            VERIFIER(v.n == p.n && !memcmp(v.o, p.o, v.n), "rangé sur place, ce n'est pas le fichier qu'on aurait écrit");
            jeter(&v);
            // L'écriture coupée au milieu : le son reste bon, sans étiquette sûre.
            fichier_t t = copie(&f);
            memcpy(t.o + fson_etiquette_ou(&l) + 12, morceau + 12, 9);
            fson_lecteur_t lt;
            fson_etiquette_t lue;
            patch_t patch;
            fson_etat_t etat = FSON_ABIME;
            VERIFIER(fson_ouvrir(&lt, lire, &t, t.n) == FSON_OK && fson_lire_patch(&lt, &patch) == FSON_OK
                         && ((etat = fson_lire_etiquette(&lt, &lue)) == FSON_ABIME ? !lue.favori && !lue.texte[0]
                                                                                 : !memcmp(&lue, &neuve, sizeof(lue))),
                     "une étiquette écrite à moitié : %d", etat);
            jeter(&t);
            jeter(&p);
        }
        jeter(&c);
        jeter(&f);
        jeter_modele(m);
    }

    titre("recopier : un morceau qu'on ne connaît pas suit, un fichier abîmé ne se recopie pas, la carte qui lâche");
    modele_t *m = modele(AVEC_VRAIMENT_TOUT & ~AVEC_ETIQ, 3, 2000);
    fichier_t f = ecrit(m);
    main_morceau(&f, "NEUF", "un morceau de demain", 20);
    main_fermer(&f);
    f.appels = 0;
    fson_lecteur_t l;
    uint8_t tampon[512];
    fichier_t c = fichier(0);
    VERIFIER(fson_ouvrir(&l, lire, &f, f.n) == FSON_OK
                 && fson_recopier(&l, NULL, NULL, ecrire, &c, tampon, sizeof(tampon)) == FSON_OK && c.n == f.n
                 && !memcmp(c.o, f.o, f.n), "l'inconnu ne suit pas");
    VERIFIER(fson_recopier(&l, NULL, NULL, ecrire, &c, tampon, 0) == FSON_PLACE
                 && fson_recopier(&l, NULL, NULL, ecrire, &c, NULL, 8) == FSON_PLACE, "recopier sans tampon");
    jeter(&c);
    // Chaque octet abîmé après l'ouverture : la copie est refusée, ou c'est un
    // octet de l'en-tête que la copie refait (le nom, la taille, le CRC).
    int refus = 0, n = 0;
    for (uint32_t i = 0; i < f.n; i += 1 + hasard(5), n++)
    {
        fichier_t g = copie(&f);
        g.o[i] ^= (uint8_t)(1 << hasard(8));
        fson_lecteur_t lg = l;
        lg.ctx = &g;
        c = fichier(0);
        fson_etat_t etat = fson_recopier(&lg, NULL, NULL, ecrire, &c, tampon, 1 + hasard(sizeof(tampon)));
        VERIFIER(etat == FSON_ABIME || etat == FSON_PAS_UN_SON || (etat == FSON_OK && i >= 6 && i < 64 && !memcmp(c.o + 64, f.o + 64, f.n - 64)),
                 "abîmé à %u, recopié : %d", i, etat);
        refus += etat != FSON_OK;
        jeter(&c);
        jeter(&g);
    }
    VERIFIER(refus > n * 9 / 10, "%d refus sur %d copies abîmées", refus, n);
    // La lecture, puis l'écriture, qui lâche à chaque appel.
    c = fichier(0);
    f.appels = 0;
    fson_recopier(&l, NULL, NULL, ecrire, &c, tampon, sizeof(tampon));
    int lectures = f.appels, ecritures = c.appels;
    jeter(&c);
    for (int k = 1; k <= lectures; k++)
    {
        c = fichier(0);
        f.appels = 0;
        f.panne = k;
        VERIFIER(fson_recopier(&l, NULL, NULL, ecrire, &c, tampon, sizeof(tampon)) == FSON_CARTE, "la lecture %d échoue sans le dire", k);
        f.panne = 0;
        jeter(&c);
    }
    for (int k = 1; k <= ecritures; k++)
    {
        c = fichier(0);
        c.panne = k;
        VERIFIER(fson_recopier(&l, NULL, NULL, ecrire, &c, tampon, sizeof(tampon)) == FSON_CARTE && c.appels == k,
                 "l'écriture %d échoue sans le dire (%d appels)", k, c.appels);
        jeter(&c);
    }
    jeter(&f);
    jeter_modele(m);
}

int main(void)
{
    essai_references();
    essai_version_2();
    essai_ranger();
    essai_crc();
    essai_format();
    essai_aller_retour();
    essai_vrai_fichier();
    essai_abimes();
    essai_menteurs();
    essai_inconnus();
    essai_type();
    essai_versions();
    essai_pannes();
    essai_refus();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
