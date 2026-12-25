// TakoTakt Lab : la carte (fiche L18, ds/carte.h). Sans libnds : la DS et le
// Mac des essais lisent et écrivent les mêmes fichiers.
//
// Un son s'écrit à côté (aurora.son.tmp) puis prend son nom : une carte qui
// lâche en route ne laisse pas un son coupé à la place du bon. Entre deux
// blocs de 4 Ko, le son est rempli (synthe_attente) : un sample d'un mégaoctet
// prend des secondes à passer. Ouvrir un fichier, lui, peut faire décrocher le
// son (la carte met des dizaines de millisecondes à répondre) : on ne le fait
// qu'à l'arrivée sur une page, ou sur un geste.

#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#include "coeur/fichier_son.h"
#include "coeur/grain.h"
#include "ds/carte.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

#define CHEMIN_MAX 128
#define RECETTE_LUE_MAX 2304        // la plus longue, seize prises aux coupes retouchées : RECETTE_PRISES_MAX, et la suite
// À la suite de la recette du modèle, ce que la carte y ajoute :
//   N octets    le patch d'origine d'un sample rendu (dans l'ordre des P_…)
//   1 octet     N : 0 quand le patch du fichier est déjà celui du son
//   NOM_MAX     d'où vient le son (FROM)
//   « FRM1 »
// Un sample rendu part avec son patch neutre (ce que TakoTakt DS joue) : sans
// celui d'origine, le son rouvert ne se recalculerait plus comme il était. Ces
// octets, lus comme des réglages, seraient hors de toute borne : aucune recette
// du modèle ne finit ainsi d'elle-même.
#define FIN_OCTETS (1 + NOM_MAX + 4)
#define SUITE_MAX (NB_PARAMS + FIN_OCTETS)
static const char MARQUE_SUITE[4] = { 'F', 'R', 'M', '1' };
_Static_assert(RECETTE_PRISES_MAX + SUITE_MAX <= RECETTE_LUE_MAX, "la plus longue recette se relit");

static bool prete;
static char dossier[64], dossier_sons[96], dossier_projets[96], racine[32];
// Le dernier son lu ou écrit : d'où il venait (FROM), pour qu'un son rouvert
// puis réenregistré garde son origine.
static struct
{
    char nom[NOM_MAX], origine[NOM_MAX];
} memo;

// Entre deux morceaux : le son se remplit. Ce que la carte prend au processeur, et
// un décrochage à l'ouverture d'un fichier, ne disent rien du son : le garde-fou
// ne lui ôte pas de voix pour cela.
static void souffler(void)
{
    synthe_garde_fou_passer();
    if (synthe_attente)
        synthe_attente();
}

bool carte_init(void)
{
    const char *r = carte_monter();
    prete = r != NULL;
    memset(&memo, 0, sizeof(memo));
    if (!prete)
        return false;
    snprintf(racine, sizeof(racine), "%s", r);
    snprintf(dossier, sizeof(dossier), "%stakotakt", racine);
    snprintf(dossier_sons, sizeof(dossier_sons), "%s/" FSON_DOSSIER, dossier);
    snprintf(dossier_projets, sizeof(dossier_projets), "%s/projets", dossier);
    return true;
}

bool carte_prete(void)
{
    return prete;
}

bool carte_regarder(void)
{
    return carte_init();
}

static bool existe(const char *chemin)
{
    struct stat st;
    return stat(chemin, &st) == 0;
}

// Les dossiers, à la première écriture seulement : TakoTakt DS renomme l'ancien
// dossier synthe-ds/ en takotakt/ tant que ce dernier n'existe pas.
static void creer_dossiers(void)
{
    char ancien[CHEMIN_MAX];
    snprintf(ancien, sizeof(ancien), "%ssynthe-ds", racine);
    if (existe(ancien) && !existe(dossier))
        rename(ancien, dossier);
    mkdir(dossier, 0777);
    mkdir(dossier_sons, 0777);
}

// Faux : un nom trop long, qui n'est pas pour nous.
static bool chemin_son(char buf[CHEMIN_MAX], const char *fichier, const char *suite)
{
    int l = snprintf(buf, CHEMIN_MAX, "%s/%s" FSON_EXTENSION "%s", dossier_sons, fichier, suite);
    return l > 0 && l < CHEMIN_MAX;
}

// Le fichier d'un nom « aurora.son » ; faux si ce n'en est pas un à lire.
static bool fichier_de(const char *nom, const char *ext, char fichier[FICHIER_MAX])
{
    size_t n = strlen(nom), e = strlen(ext);
    if (n <= e || n - e > FICHIER_MAX - 1 || strcasecmp(nom + n - e, ext) != 0)
        return false;
    memcpy(fichier, nom, n - e);
    fichier[n - e] = 0;
    return projet_fichier_valide(fichier);
}

// Lire un son

typedef struct
{
    FILE *f;
    uint32_t octets;
    uint32_t date;          // st_mtime, 0 : on ne sait pas
} ouvert_t;

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    FILE *f = ((ouvert_t *)ctx)->f;
    bool ok = fseek(f, (long)position, SEEK_SET) == 0 && fread(octets, 1, n, f) == n;
    souffler();
    return ok;
}

static bool ouvrir(const char *fichier, ouvert_t *o)
{
    char ch[CHEMIN_MAX];
    struct stat st;
    if (!prete || !projet_fichier_valide(fichier) || !chemin_son(ch, fichier, "") || stat(ch, &st) != 0
        || S_ISDIR(st.st_mode) || st.st_size <= 0 || (uint64_t)st.st_size > FSON_OCTETS_MAX)
        return false;
    o->f = fopen(ch, "rb");
    o->octets = (uint32_t)st.st_size;
    o->date = st.st_mtime > 0 ? (uint32_t)st.st_mtime : 0;
    return o->f != NULL;
}

// La recette d'un fichier : rend les octets de celle du modèle (0 : aucune ou
// illisible) et, à part, d'où le son vient et son patch d'origine s'il y est
// (*nb réglages à *patch, dans buf).
static uint32_t lire_recette(const fson_lecteur_t *l, uint8_t buf[RECETTE_LUE_MAX], char origine[NOM_MAX],
                             const uint8_t **patch, int *nb)
{
    origine[0] = 0;
    *patch = NULL;
    *nb = 0;
    uint32_t n = l->recette_octets;
    if (!n || n > RECETTE_LUE_MAX || fson_lire_recette(l, buf, n) != FSON_OK)
        return 0;
    if (n >= FIN_OCTETS && !memcmp(buf + n - sizeof(MARQUE_SUITE), MARQUE_SUITE, sizeof(MARQUE_SUITE))
        && buf[n - FIN_OCTETS] <= n - FIN_OCTETS)
    {
        char o[NOM_MAX + 2] = { 0 };    // nom_propre regarde deux octets au-delà
        memcpy(o, buf + n - sizeof(MARQUE_SUITE) - NOM_MAX, NOM_MAX - 1);
        if (o[0])
        {
            nom_propre(o);
            memcpy(origine, o, NOM_MAX);
        }
        *nb = buf[n - FIN_OCTETS];
        n -= FIN_OCTETS + (uint32_t)*nb;
        *patch = buf + n;
    }
    return n;
}

static bool fiche(fiche_son_t *x)
{
    ouvert_t o;
    if (!ouvrir(x->fichier, &o))
        return false;
    static fson_lecteur_t l;
    static uint8_t buf[RECETTE_LUE_MAX];
    bool ok = fson_ouvrir(&l, lire, &o, o.octets) == FSON_OK;
    if (ok)
    {
        memcpy(x->nom, l.entete.nom, NOM_MAX);
        x->nom[NOM_MAX - 1] = 0;
        x->zones = l.sample.nb_zones;
        x->forme = x->zones ? FORME_SAMPLE : FORME_PATCH;
        x->poids = x->zones ? fson_poids(&l.sample) : POIDS_PATCH;
        const uint8_t *patch;
        int nb;
        x->recette = lire_recette(&l, buf, x->origine, &patch, &nb) > 0;
        fson_etiquette_t e;
        fson_lire_etiquette(&l, &e);        // absente ou abîmée : ni favori ni étiquette
        x->favori = e.favori;
        memcpy(x->etiquette, e.texte, FSON_ETIQUETTE);
        x->date = o.date;
    }
    fclose(o.f);
    return ok;
}

static int comparer(const void *a, const void *b)
{
    const fiche_son_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : strcmp(x->fichier, y->fichier);
}

static bool trier_par_date;

static int comparer_rangee(const void *a, const void *b)
{
    const fiche_son_t *x = a, *y = b;
    if (x->favori != y->favori)
        return (int)y->favori - (int)x->favori;
    if (trier_par_date && x->date != y->date)
        return x->date < y->date ? 1 : -1;
    return comparer(a, b);
}

void carte_trier(fiche_son_t *liste, int n, bool par_date)
{
    trier_par_date = par_date;
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer_rangee);
}

static int compter(const char *ou, const char *ext)
{
    DIR *d = prete ? opendir(ou) : NULL;
    if (!d)
        return 0;
    int n = 0;
    char f[FICHIER_MAX];
    struct dirent *e;
    while ((e = readdir(d)) != NULL)
        n += fichier_de(e->d_name, ext, f);
    closedir(d);
    souffler();
    return n;
}

int carte_compter(void)
{
    return compter(dossier_sons, FSON_EXTENSION);
}

int carte_compter_projets(void)
{
    return compter(dossier_projets, ".sds");
}

int carte_lister(fiche_son_t *liste, int max)
{
    DIR *d = prete ? opendir(dossier_sons) : NULL;
    if (!d)
        return 0;
    int n = 0;
    struct dirent *e;
    while (n < max && (e = readdir(d)) != NULL)
    {
        if (fichier_de(e->d_name, FSON_EXTENSION, liste[n].fichier) && fiche(&liste[n]))
            n++;
        souffler();
    }
    closedir(d);
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer);
    return n;
}

bool carte_existe(const char *fichier)
{
    char ch[CHEMIN_MAX];
    return prete && projet_fichier_valide(fichier) && chemin_son(ch, fichier, "") && existe(ch);
}

static int recherches;      // les fichiers ouverts pour chercher un nom, pour l'essai

static bool pris(const char *fichier, void *ctx)
{
    (void)ctx;
    char ch[CHEMIN_MAX];
    return !chemin_son(ch, fichier, "") || existe(ch);      // trop long : pas pour nous
}

int carte_essai_recherches(void)
{
    return recherches;
}

// Le fichier d'un son de ce nom, autre que « sauf » ; faux s'il n'y en a pas.
// S'il y en a plusieurs, celui qui porte le nom (aurora avant aurora_2).
static bool chercher(const char *nom, const char *sauf, char fichier[FICHIER_MAX])
{
    DIR *d = prete ? opendir(dossier_sons) : NULL;
    if (!d)
        return false;
    char base[FICHIER_MAX], f[FICHIER_MAX];
    projet_fichier_de(nom, base);
    bool trouve = false;
    struct dirent *e;
    while ((e = readdir(d)) != NULL)
    {
        ouvert_t o;
        if (!fichier_de(e->d_name, FSON_EXTENSION, f) || (sauf && !strcasecmp(f, sauf)) || !ouvrir(f, &o))
            continue;
        recherches++;
        fson_entete_t en;
        if (fson_lire_entete(lire, &o, o.octets, &en) == FSON_OK && !strcasecmp(en.nom, nom)
            && (!trouve || !strcasecmp(f, base)))
        {
            memcpy(fichier, f, FICHIER_MAX);
            trouve = true;
        }
        fclose(o.f);
    }
    closedir(d);
    return trouve;
}

bool carte_cible(const char *nom, char fichier[FICHIER_MAX])
{
    char propre[NOM_MAX + 2] = { 0 };
    snprintf(propre, NOM_MAX, "%s", nom);
    nom_propre(propre);
    if (chercher(propre, NULL, fichier))
        return true;
    if (!prete)
        projet_fichier_de(propre, fichier);
    else if (!projet_fichier_choisir(propre, "", pris, NULL, fichier))
        fichier[0] = 0;
    return false;
}

// Écrire un son

int carte_ecriture(const son_t *s)
{
    if (son_forme(s) == FORME_PATCH)
        return ECRIRE_PATCH;
    // La prise que rien ne pousse part telle quelle, sauf si la page CLOUD vient d'en
    // faire un rendu (son nuage, une nappe, une table d'ondes : rendu_de).
    if (s->source == SOURCE_PRISE && son_nb_pousses(s) == 0)
        return !prise_de(s) || !prise_cuite() ? ECRIRE_A_RENDRE : rendu_de(s) ? ECRIRE_SAMPLE : ECRIRE_PRISE;
    return rendu_de(s) && (s->source != SOURCE_PRISE || prise_de(s)) ? ECRIRE_SAMPLE : ECRIRE_A_RENDRE;
}

const sample_t *carte_sample(const son_t *s)
{
    switch (carte_ecriture(s))
    {
        case ECRIRE_PRISE: return prise_cuite();
        case ECRIRE_SAMPLE: return rendu_sample();
        default: return NULL;
    }
}

static bool ecrire(void *ctx, const void *octets, uint32_t n)
{
    bool ok = fwrite(octets, 1, n, ctx) == n;
    souffler();
    return ok;
}

bool carte_enregistrer(const son_t *s, char fichier[FICHIER_MAX])
{
    char cible[FICHIER_MAX];
    if (!prete || carte_ecriture(s) == ECRIRE_A_RENDRE)
        return false;
    carte_cible(s->nom, cible);
    if (!carte_enregistrer_dans(s, cible))
        return false;
    memcpy(fichier, cible, FICHIER_MAX);
    return true;
}

// Les trames de la prise, dans une recette (sur quatre octets, son_recette_ecrire) :
// dans un fichier, celles du fichier ; en mémoire, celles de la machine.
static void recette_trames(uint8_t *recette, uint32_t trames)
{
    for (int i = 0; i < 4; i++)
        recette[4 + i] = (uint8_t)(trames >> (8 * i));
}

// Les prises d'un son (fiche E23) : dès qu'il en a plusieurs, ou des coupes
// retouchées, la recette 3 en garde le détail (son.h) et chacune a son « PRnn » (une
// seule prise reste écrite comme avant : « PRIS » si elle s'y dit). Le détail compte
// en trames du fichier ; ces deux fonctions passent d'un compte à l'autre.
static detail_prises_t detail;

static void detail_en(detail_prise_t *p, uint32_t trames)
{
    for (int k = 0; k < p->coupes.nb && p->trames != trames; k++)
        p->coupes.ou[k] = p->trames < trames ? p->coupes.ou[k] * 2 : p->coupes.ou[k] / 2;
    p->trames = trames;
}

static void ecrire_prises(fson_son_t *f)
{
    for (int i = 0; i < detail.nb; i++)
    {
        uint32_t trames, frequence;
        const int16_t *ech = prises_a_ecrire(i, &trames, &frequence);
        detail_en(&detail.p[i], trames);
        if (detail.nb < 2)
            return;
        f->prises[i] = (fson_prise_t){ .frequence = (uint16_t)frequence, .trames = trames };
        f->prises_ech[i] = ech;
    }
    f->prise = NULL;                    // « PR01 » dit déjà la première
    f->prise_trames = 0;
}

// L'« ETIQ » d'un fichier, à garder quand on récrit par-dessus ; faux s'il n'y
// en a pas (ni fichier, ni favori, ni étiquette).
static bool etiquette_de(const char *fichier, fson_etiquette_t *e)
{
    ouvert_t o;
    if (!ouvrir(fichier, &o))
        return false;
    static fson_lecteur_t l;
    bool ok = fson_ouvrir(&l, lire, &o, o.octets) == FSON_OK && fson_lire_etiquette(&l, e) == FSON_OK
              && (e->favori || e->texte[0]);
    fclose(o.f);
    return ok;
}

bool carte_enregistrer_dans(const son_t *s, const char *cible)
{
    int quoi = carte_ecriture(s);
    // X tenu : ce qui est cuit, et parfois la prise gardée, est le départ.
    if (!prete || quoi == ECRIRE_A_RENDRE || historique_ecoute_depart())
        return false;
    creer_dossiers();
    char final[CHEMIN_MAX], tmp[CHEMIN_MAX];
    if (!cible[0] || !chemin_son(final, cible, "") || !chemin_son(tmp, cible, ".tmp"))
        return false;

    static patch_t patch;
    static fson_sample_t sample;
    static uint8_t recette[RECETTE_PRISES_MAX + SUITE_MAX];
    fson_son_t f = { .nom = s->nom, .patch = &patch };
    // Un sample rendu va avec son patch neutre : il porte déjà le reste.
    patch = quoi == ECRIRE_SAMPLE ? *rendu_patch() : s->patch;
    const sample_t *smp = carte_sample(s);
    if (smp)
    {
        memset(&sample, 0, sizeof(sample));
        sample.frequence = smp->frequence;
        sample.canaux = smp->canaux;
        sample.nb_zones = smp->nb_zones;
        for (int z = 0; z < smp->nb_zones; z++)
        {
            sample.zones[z].racine = smp->zones[z].racine;
            sample.zones[z].centiemes = smp->zones[z].centiemes;
            sample.zones[z].derniere = smp->zones[z].derniere;
            sample.zones[z].tete = smp->zones[z].tete;
            sample.zones[z].boucle = smp->zones[z].boucle;
            f.zones[z] = smp->zones[z].ech;
        }
        f.sample = &sample;
    }
    // La prise : « PRIS » tant qu'il sait la dire (16 kHz, huit secondes : toute
    // prise de la DS, et celle d'un tel fichier rouverte sur l'iPhone), que les Lab
    // d'avant relisent ; « PR01 » sinon, avec sa fréquence. Son tempo : « TEMP ».
    uint32_t trames = 0, frequence = 0;
    fson_tempo_t tempo = { 0 };
    if (s->source == SOURCE_PRISE)
    {
        // Sans la prise, le son rouvert jouerait les oscillateurs.
        if (!prise_de(s))
            return false;
        const int16_t *ech = prise_a_ecrire(&trames, &frequence);
        if (frequence == FSON_FREQ_BASSE && trames <= FSON_PRIS_TRAMES_MAX)
        {
            f.prise = ech;
            f.prise_trames = trames;
        }
        else
        {
            f.prises[0] = (fson_prise_t){ .frequence = (uint16_t)frequence, .trames = trames };
            f.prises_ech[0] = ech;
        }
        // (Celui de plusieurs prises ne vaudrait pas pour toutes : la recette le garde.)
        if (smp && prises_nb(s) < 2 && prise_tempo(&tempo.milli_bpm, &tempo.temps))
            f.tempo = &tempo;
    }
    const bool en_detail = s->source == SOURCE_PRISE && prises_detail(s, &detail);
    if (en_detail)
        ecrire_prises(&f);
    // Le nuage de la prise (« GRAI ») : TakoTakt DS joue alors le sample par
    // grains, sans rien régler. Un rendu d'une machine forte a déjà le nuage
    // dans ses échantillons : TakoTakt DS ne le refait pas. Une table d'ondes
    // (« TABL ») se lit par lui : POSITION y dit le cycle.
    static uint8_t grain[GRAIN_OCTETS];
    fson_table_t table = { 0 };
    if (smp && smp->cycle)
    {
        table = (fson_table_t){ .cycle = smp->cycle, .nb_cycles = smp->nb_cycles };
        f.table = &table;
    }
    if (s->source == SOURCE_PRISE && smp && (quoi == ECRIRE_PRISE || table.cycle || !labo_est_forte()))
    {
        son_nuage(s, grain);
        if (grain[G_LECTURE] != LECTURE_TRAIT)
            f.grain = grain;
    }

    // D'où il vient : le son chargé avant les retouches. Rouvert de la carte
    // et réenregistré sous son nom, il garde l'origine qu'il avait.
    char origine[NOM_MAX + 2] = { 0 };
    const char *depart = historique_son_depart()->nom;
    snprintf(origine, NOM_MAX, "%s",
             !strcmp(depart, memo.nom) && !strcmp(s->nom, memo.nom) && memo.origine[0] ? memo.origine : depart);
    int n = son_recette_ecrire_prises(s, en_detail ? &detail : NULL, recette, RECETTE_PRISES_MAX);
    if (n <= 0)
        return false;
    if (trames)
        recette_trames(recette, trames);
    int nb = quoi == ECRIRE_SAMPLE ? NB_PARAMS : 0;
    memcpy(recette + n, s->patch.p, (size_t)nb);
    recette[n + nb] = (uint8_t)nb;
    memcpy(recette + n + nb + 1, origine, NOM_MAX);
    memcpy(recette + n + nb + 1 + NOM_MAX, MARQUE_SUITE, sizeof(MARQUE_SUITE));
    f.recette = recette;
    f.recette_octets = (uint32_t)(n + nb + FIN_OCTETS);
    // Le favori et l'étiquette sont au fichier, pas au son : ce qu'on récrit
    // par-dessus les garde (lus avant de l'ôter).
    static fson_etiquette_t etiquette;
    if (etiquette_de(cible, &etiquette))
        f.etiquette = &etiquette;

    FILE *out = fopen(tmp, "wb");
    if (!out)
        return false;
    bool ok = fson_ecrire(&f, ecrire, out) == FSON_OK;
    ok = fclose(out) == 0 && ok;
    if (ok)
    {
        remove(final);
        ok = rename(tmp, final) == 0;
    }
    if (!ok)
    {
        remove(tmp);
        return false;
    }
    snprintf(memo.nom, NOM_MAX, "%s", s->nom);
    memcpy(memo.origine, origine, NOM_MAX);
    return true;
}

// Rouvrir un son

static bool trop_longue;    // le dernier carte_charger a refusé une prise trop longue pour la machine

bool carte_trop_longue(void)
{
    return trop_longue;
}

// La prise d'un fichier : « PRIS » (à 16 kHz), sinon « PR01 », à la fréquence
// qu'il dit. Rend ses trames, 0 s'il n'en a pas.
static uint32_t prise_du_fichier(const fson_lecteur_t *l, uint32_t *frequence)
{
    *frequence = l->prise_trames ? FSON_FREQ_BASSE : l->prises[0].frequence;
    return l->prise_trames ? l->prise_trames : l->prises[0].trames;
}

// Celles d'un son dont la recette dit le détail ; faux : rien n'a changé.
static bool lire_prises(const fson_lecteur_t *l)
{
    prises_lire_debut();
    for (int i = 0; i < detail.nb; i++)
    {
        // Une seule prise est là où elle a toujours été : « PRIS », sinon « PR01 ».
        const bool pris = detail.nb == 1 && l->prise_trames;
        const uint32_t trames = pris ? l->prise_trames : l->prises[i].trames;
        const uint32_t frequence = pris ? FSON_FREQ_BASSE : l->prises[i].frequence;
        if (!trames || trames != detail.p[i].trames)
            return prises_lire_oublier(), false;
        int16_t *place = prises_lire_place(i, trames, frequence);
        if (!place)
        {
            trop_longue = prise_trames_ici(trames, frequence) >= prise_gardee_min();
            return prises_lire_oublier(), false;
        }
        if ((pris ? fson_lire_prise(l, place, trames) : fson_lire_prise_n(l, i, place, trames)) != FSON_OK)
            return prises_lire_oublier(), false;
        detail_en(&detail.p[i], prise_trames_ici(trames, frequence));
    }
    trop_longue = !prises_lire_fin(&detail);        // la mémoire a manqué
    return !trop_longue;
}

static bool charger_de(const fson_lecteur_t *l, son_t *s, char origine[NOM_MAX])
{
    static uint8_t buf[RECETTE_LUE_MAX];
    static uint8_t tampon[FSON_BLOC];
    uint32_t frequence;
    const uint32_t trames = prise_du_fichier(l, &frequence);
    son_t lu;
    detail.nb = 0;
    son_init(&lu);
    memcpy(lu.nom, l->entete.nom, NOM_MAX);
    lu.nom[NOM_MAX - 1] = 0;
    if (fson_lire_patch(l, &lu.patch) != FSON_OK)
        return false;
    origine[0] = 0;
    if (l->recette_octets)
    {
        const uint8_t *patch;
        int nb;
        uint32_t n = lire_recette(l, buf, origine, &patch, &nb);
        if (!n)
            return false;
        for (int i = 0; i < nb && i < NB_PARAMS; i++)
            lu.patch.p[i] = patch[i];       // son_borner les remet dans leurs bornes
        // La prise, comptée à la fréquence d'ici : START, END et LOOP AT s'y
        // bornent. Trop longue pour cette machine, le son ne s'ouvre pas.
        // (Une recette 3 : elles se comptent plus bas, d'après le détail.)
        const bool en_detail = n >= 8 && buf[2] == RECETTE_VERSION_PRISES && buf[3] == SOURCE_PRISE;
        if (en_detail)
            recette_trames(buf, prise_gardee_max());
        else if (n >= 8 && buf[3] == SOURCE_PRISE && trames)
        {
            trop_longue = prise_trames_ici(trames, frequence) > prise_gardee_max();
            if (trop_longue)
                return false;
            recette_trames(buf, prise_trames_ici(trames, frequence));
        }
        if (!son_recette_lire_prises(&lu, &detail, buf, (int)n))
            return false;
    }
    else
    {
        son_garder_play(&lu);               // pas fait par le Lab : il n'a pas de phrase à lui
    }
    // Le nuage du fichier. La recette le dit déjà ; « GRAI » l'emporte : c'est
    // ce que TakoTakt DS joue.
    if (l->grain)
    {
        uint8_t grain[GRAIN_OCTETS];
        if (fson_lire_grain(l, grain) != FSON_OK)
            return false;
        if (grain[G_LECTURE] != LECTURE_TRAIT)
            son_nuage_poser(&lu, grain);
    }
    if (lu.source == SOURCE_PRISE && detail.nb)
    {
        if (fson_verifier(l, tampon, sizeof(tampon)) != FSON_OK || !lire_prises(l))
            return false;
        lu.prise_trames = detail.p[detail.choisie].trames;
    }
    else if (lu.source == SOURCE_PRISE)
    {
        // Tout est vérifié avant d'écrire sur la prise d'avant.
        if (prise_trames_ici(trames, frequence) < prise_gardee_min() || fson_verifier(l, tampon, sizeof(tampon)) != FSON_OK)
            return false;
        int16_t *place = prise_a_lire(trames, frequence);
        if (!place)
            return false;
        if ((l->prise_trames ? fson_lire_prise(l, place, trames) : fson_lire_prise_n(l, 0, place, trames)) != FSON_OK)
        {
            prise_lue(0, 0);
            return false;
        }
        prise_lue(trames, frequence);
        prise_tempo_poser(l->tempo.milli_bpm, l->tempo.temps);
        lu.prise_trames = prise_trames_ici(trames, frequence);
    }
    son_borner(&lu);
    *s = lu;
    return true;
}

bool carte_charger(const char *fichier, son_t *s)
{
    ouvert_t o;
    trop_longue = false;
    if (!ouvrir(fichier, &o))
        return false;
    static fson_lecteur_t l;
    char origine[NOM_MAX];
    bool ok = fson_ouvrir(&l, lire, &o, o.octets) == FSON_OK && charger_de(&l, s, origine);
    fclose(o.f);
    if (ok)
    {
        memcpy(memo.nom, s->nom, NOM_MAX);
        memcpy(memo.origine, origine, NOM_MAX);
    }
    return ok;
}

bool carte_supprimer(const char *fichier)
{
    char ch[CHEMIN_MAX];
    return prete && projet_fichier_valide(fichier) && chemin_son(ch, fichier, "") && remove(ch) == 0;
}

// Les FSON_ENTETE premiers octets d'un fichier, remplacés sur place.
static bool poser_entete(const char *chemin, const uint8_t entete[FSON_ENTETE])
{
    FILE *f = fopen(chemin, "r+b");
    if (!f)
        return false;
    bool ok = fwrite(entete, 1, FSON_ENTETE, f) == FSON_ENTETE;
    return fclose(f) == 0 && ok;
}

bool carte_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX])
{
    char ancien[CHEMIN_MAX], autre[FICHIER_MAX], choisi[FICHIER_MAX];
    if (!prete || !projet_fichier_valide(fichier) || !chemin_son(ancien, fichier, "") || !nom[0])
        return false;
    char propre[NOM_MAX + 2] = { 0 };
    snprintf(propre, NOM_MAX, "%s", nom);
    nom_propre(propre);
    if (chercher(propre, fichier, autre) || !projet_fichier_choisir(propre, fichier, pris, NULL, choisi))
        return false;

    uint8_t avant[FSON_ENTETE], apres[FSON_ENTETE];
    FILE *f = fopen(ancien, "rb");
    if (!f)
        return false;
    bool ok = fread(avant, 1, FSON_ENTETE, f) == FSON_ENTETE;
    fclose(f);
    if (!ok)
        return false;
    memcpy(apres, avant, FSON_ENTETE);
    if (fson_renommer(apres, propre) != FSON_OK || !poser_entete(ancien, apres))
        return false;
    // Le fichier suit le nom (la carte ne distingue pas Aurora d'aurora).
    if (strcasecmp(choisi, fichier) != 0)
    {
        char vers[CHEMIN_MAX];
        if (!chemin_son(vers, choisi, "") || rename(ancien, vers) != 0)
        {
            poser_entete(ancien, avant);
            return false;
        }
    }
    else
    {
        snprintf(choisi, FICHIER_MAX, "%s", fichier);
    }
    if (!strcmp(memo.nom, (const char *)avant + 12))    // le nom, dans l'en-tête
        snprintf(memo.nom, NOM_MAX, "%s", propre);
    memcpy(nouveau, choisi, FICHIER_MAX);
    return true;
}

// Ranger un son (fiche E26)

bool carte_marquer(const char *fichier, uint8_t favori, const char *etiquette, uint32_t *date)
{
    char ch[CHEMIN_MAX], tmp[CHEMIN_MAX];
    if (!prete || !projet_fichier_valide(fichier) || !chemin_son(ch, fichier, "") || !chemin_son(tmp, fichier, ".tmp"))
        return false;
    fson_etiquette_t e;
    fson_etiquette_regler(&e, favori, etiquette);
    ouvert_t o;
    if (!ouvrir(fichier, &o))
        return false;
    static fson_lecteur_t l;
    static uint8_t tampon[FSON_BLOC];
    if (fson_ouvrir(&l, lire, &o, o.octets) != FSON_OK)
    {
        fclose(o.f);
        return false;
    }
    const uint32_t ou = fson_etiquette_ou(&l);
    bool ok = true;
    if (ou)
    {
        // Il en a une, de taille fixe : elle se récrit sur place.
        fclose(o.f);
        uint8_t morceau[FSON_ETIQ_MORCEAU];
        fson_etiquette_morceau(&e, morceau);
        FILE *f = fopen(ch, "r+b");
        ok = f && fseek(f, (long)ou, SEEK_SET) == 0 && fwrite(morceau, 1, sizeof(morceau), f) == sizeof(morceau);
        if (f)
            ok = fclose(f) == 0 && ok;
    }
    else if (e.favori || e.texte[0])
    {
        // Un son d'avant : recopié à côté, avec son « ETIQ ».
        creer_dossiers();
        FILE *out = fopen(tmp, "wb");
        ok = out && fson_recopier(&l, NULL, &e, ecrire, out, tampon, sizeof(tampon)) == FSON_OK;
        if (out)
            ok = fclose(out) == 0 && ok;
        fclose(o.f);
        if (ok)
        {
            remove(ch);
            ok = rename(tmp, ch) == 0;
        }
        if (!ok)
            remove(tmp);
    }
    else
    {
        fclose(o.f);                // rien à dire : rien à écrire
    }
    if (ok && date)
    {
        struct stat st;
        *date = stat(ch, &st) == 0 && st.st_mtime > 0 ? (uint32_t)st.st_mtime : 0;
    }
    return ok;
}

// Les projets de TakoTakt DS, lus seulement

static bool chemin_projet(char buf[CHEMIN_MAX], const char *fichier)
{
    int l = snprintf(buf, CHEMIN_MAX, "%s/%s.sds", dossier_projets, fichier);
    return l > 0 && l < CHEMIN_MAX;
}

static int comparer_projets(const void *a, const void *b)
{
    const fiche_projet_lab_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : strcmp(x->fichier, y->fichier);
}

int carte_projets(fiche_projet_lab_t *liste, int max)
{
    DIR *d = prete ? opendir(dossier_projets) : NULL;
    if (!d)
        return 0;
    int n = 0;
    struct dirent *e;
    while (n < max && (e = readdir(d)) != NULL)
    {
        char ch[CHEMIN_MAX];
        uint8_t entete[PROJET_ENTETE];
        if (!fichier_de(e->d_name, ".sds", liste[n].fichier) || !chemin_projet(ch, liste[n].fichier))
            continue;
        FILE *f = fopen(ch, "rb");
        if (!f)
            continue;
        size_t lu = fread(entete, 1, sizeof(entete), f);
        fclose(f);
        if (projet_nom_de(entete, lu, liste[n].nom))
            n++;
        souffler();
    }
    closedir(d);
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer_projets);
    return n;
}

bool carte_projet(const char *fichier, projet_t *p)
{
    char ch[CHEMIN_MAX];
    if (!prete || !projet_fichier_valide(fichier) || !chemin_projet(ch, fichier))
        return false;
    FILE *f = fopen(ch, "rb");
    if (!f)
        return false;
    static uint8_t octets[sizeof(projet_t)];
    static projet_t lu_p;
    size_t lu = fread(octets, 1, sizeof(octets), f);
    fclose(f);
    souffler();
    if (!projet_relire(octets, lu, &lu_p))
        return false;
    *p = lu_p;
    return true;
}
