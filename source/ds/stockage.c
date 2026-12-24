// TakoTakt DS : projets et réglages sur la carte.
//
// takotakt/reglages.bin        les réglages de la machine
// takotakt/projets/demo.sds    un projet par fichier, nommé d'après lui
// takotakt/sons/aurora.son     les sons faits dans TakoTakt Lab (lus, jamais écrits)
//
// Le nom d'un fichier est celui de son projet en snake_case
// (projet_fichier_de : « Mon morceau » dans mon_morceau.sds, une copie du
// même nom dans mon_morceau_2.sds) ; la liste montre les noms lus dans les
// en-têtes. Au démarrage, ce qui vient d'avant est repris : le dossier
// synthe-ds/ (renommé takotakt/), les 8 anciens emplacements (projetN.sds)
// et les fichiers numérotés (0001.sds), renommés d'après leur projet.

#include <dirent.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>
#include <unistd.h>

#include <fat.h>
#include <nds.h>

#include "plateforme.h"

bool stockage_vivant;

static bool pret;
static char dossier[96], dossier_projets[112], dossier_sons[112];

#define CHEMIN_MAX 160

// Faux si le chemin ne tient pas.
static bool chemin(char *buf, size_t n, const char *fichier)
{
    int l = snprintf(buf, n, "%s/%s.sds", dossier_projets, fichier);
    return l > 0 && (size_t)l < n;
}

static bool existe(const char *nom)
{
    struct stat st;
    return stat(nom, &st) == 0;
}

static bool fichier_pris(const char *fichier, void *ctx)
{
    (void)ctx;
    char nom[CHEMIN_MAX];
    return !chemin(nom, sizeof(nom), fichier) || existe(nom);     // trop long : pas pour nous
}

// Le numéro d'un ancien nom de fichier « 0042.sds », 0 sinon.
static int numero_de(const char *nom)
{
    int n = 0, chiffres = 0;
    while (nom[chiffres] >= '0' && nom[chiffres] <= '9' && chiffres < 6)
    {
        n = n * 10 + (nom[chiffres] - '0');
        chiffres++;
    }
    if (chiffres == 0 || strcasecmp(nom + chiffres, ".sds") != 0)
        return 0;
    return n > 0 && n <= NUMERO_MAX ? n : 0;
}

// Le fichier d'un nom « demo.sds » (sans l'extension « ext ») ; faux si ce
// n'en est pas un qu'on puisse lire.
static bool fichier_de(const char *nom, const char *ext, char fichier[FICHIER_MAX])
{
    size_t n = strlen(nom), e = strlen(ext);
    if (n <= e || n - e > FICHIER_MAX - 1 || strcasecmp(nom + n - e, ext) != 0)
        return false;
    memcpy(fichier, nom, n - e);
    fichier[n - e] = 0;
    return projet_fichier_valide(fichier);
}

// Le nom du projet d'un fichier, lu dans son en-tête.
static bool lire_nom(const char *fichier, char nom[NOM_MAX])
{
    char ch[CHEMIN_MAX];
    FILE *f = chemin(ch, sizeof(ch), fichier) ? fopen(ch, "rb") : NULL;
    if (!f)
        return false;
    uint8_t entete[PROJET_ENTETE];
    size_t lu = fread(entete, 1, sizeof(entete), f);
    fclose(f);
    return projet_nom_de(entete, lu, nom);
}

static bool ecrire(const char *nom, const void *data, size_t taille)
{
    if (!pret)
        return false;
    char tmp[CHEMIN_MAX + 8];
    snprintf(tmp, sizeof(tmp), "%s.tmp", nom);
    FILE *f = fopen(tmp, "wb");
    if (!f)
        return false;
    bool ok = fwrite(data, 1, taille, f) == taille;
    ok = fclose(f) == 0 && ok;
    if (!ok)
    {
        remove(tmp);
        return false;
    }
    remove(nom);
    return rename(tmp, nom) == 0;
}

// Les réglages tels qu'ils sont sur la carte : ceux d'avant les fichiers
// nommés (CONFIG_TAILLE_1 octets) et ceux d'avant le processeur
// (CONFIG_TAILLE_2) ont la fin à zéro.
static bool config_brute(config_t *c)
{
    char nom[CHEMIN_MAX];
    snprintf(nom, sizeof(nom), "%s/reglages.bin", dossier);
    FILE *f = fopen(nom, "rb");
    if (!f)
        return false;
    memset(c, 0, sizeof(*c));
    size_t lu = fread(c, 1, sizeof(*c), f);
    fclose(f);
    return (lu == sizeof(*c) || lu == CONFIG_TAILLE_1 || lu == CONFIG_TAILLE_2) && memcmp(c->magie, "SYD2", 4) == 0;
}

// Les fichiers numérotés d'avant (0001.sds) : renommés d'après leur projet.
// Le projet en cours des réglages d'avant (son numéro) devient son fichier.
static void reprendre_numerotes(void)
{
    static struct
    {
        char fichier[8];        // « 0001 »
        uint16_t numero;
    } anciens[PROJETS_MAX];
    int nb = 0;
    DIR *d = opendir(dossier_projets);
    if (d)
    {
        struct dirent *e;
        while ((e = readdir(d)) != NULL && nb < PROJETS_MAX)
        {
            int numero = numero_de(e->d_name);
            size_t l = strlen(e->d_name) - 4;     // sans « .sds »
            if (numero && l < sizeof(anciens[0].fichier))
            {
                memcpy(anciens[nb].fichier, e->d_name, l);
                anciens[nb].fichier[l] = 0;
                anciens[nb++].numero = (uint16_t)numero;
            }
        }
        closedir(d);
    }

    config_t c;
    bool config_lue = config_brute(&c);
    bool en_cours_reste = false;    // le projet en cours n'a pas pu être renommé
    for (int i = 0; i < nb; i++)
    {
        const char *ancien = anciens[i].fichier;
        char nom[NOM_MAX], nouveau[FICHIER_MAX];
        bool en_cours = config_lue && c.ancien_projet && anciens[i].numero == c.ancien_projet;
        if (!lire_nom(ancien, nom) || !projet_fichier_choisir(nom, ancien, fichier_pris, NULL, nouveau))
        {
            en_cours_reste |= en_cours;
            continue;
        }
        if (strcasecmp(nouveau, ancien) != 0)
        {
            char a[CHEMIN_MAX], n[CHEMIN_MAX];
            if (!chemin(a, sizeof(a), ancien) || !chemin(n, sizeof(n), nouveau) || rename(a, n) != 0)
            {
                en_cours_reste |= en_cours;
                continue;
            }
        }
        if (en_cours && !c.fichier[0])
            strcpy(c.fichier, nouveau);
    }
    // Les réglages n'ont plus de numéro : réécrits une fois (gardé tant que
    // son fichier n'a pas été renommé, pour le reprendre au démarrage suivant).
    if (config_lue && c.ancien_projet && !en_cours_reste)
    {
        c.ancien_projet = 0;
        config_ecrire(&c);
    }
}

bool stockage_init(void)
{
    pret = fatInitDefault();
    if (!pret)
        return false;
    snprintf(dossier, sizeof(dossier), "%stakotakt", fatGetDefaultDrive());
    snprintf(dossier_projets, sizeof(dossier_projets), "%s/projets", dossier);
    snprintf(dossier_sons, sizeof(dossier_sons), "%s/" FSON_DOSSIER, dossier);
    // Le dossier de l'app quand elle s'appelait Synthé DS : renommé, tout
    // ce qu'il contient suit (projets et réglages).
    char ancien_dossier[CHEMIN_MAX];
    snprintf(ancien_dossier, sizeof(ancien_dossier), "%ssynthe-ds", fatGetDefaultDrive());
    if (existe(ancien_dossier) && !existe(dossier))
        rename(ancien_dossier, dossier);
    mkdir(dossier, 0777);
    mkdir(dossier_projets, 0777);
    mkdir(dossier_sons, 0777);
    pret = existe(dossier_projets);
    if (!pret)
        return false;

    // Les anciens emplacements : numérotés comme eux, puis renommés avec les
    // autres fichiers numérotés.
    for (int i = 1; i <= 8; i++)
    {
        char ancien[CHEMIN_MAX], nouveau[CHEMIN_MAX], numero[8];
        snprintf(ancien, sizeof(ancien), "%s/projet%d.sds", dossier, i);
        snprintf(numero, sizeof(numero), "%04d", i);
        if (chemin(nouveau, sizeof(nouveau), numero) && existe(ancien) && !existe(nouveau))
            rename(ancien, nouveau);
    }
    reprendre_numerotes();
    return true;
}

bool stockage_pret(void)
{
    return pret;
}

static int comparer(const void *a, const void *b)
{
    const fiche_projet_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : strcmp(x->fichier, y->fichier);
}

int stockage_lister(fiche_projet_t *liste, int max)
{
    if (!pret)
        return 0;
    DIR *d = opendir(dossier_projets);
    if (!d)
        return 0;
    int n = 0;
    struct dirent *e;
    while ((e = readdir(d)) != NULL && n < max)
    {
        if (!fichier_de(e->d_name, ".sds", liste[n].fichier) || !lire_nom(liste[n].fichier, liste[n].nom))
            continue;
        n++;
    }
    closedir(d);
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer);
    return n;
}

bool stockage_enregistrer(const char *actuel, const projet_t *p, char fichier[FICHIER_MAX])
{
    if (!pret)
        return false;
    char choisi[FICHIER_MAX];
    if (!projet_fichier_choisir(p->nom, actuel, fichier_pris, NULL, choisi))
        return false;
    char nom[CHEMIN_MAX];
    if (!chemin(nom, sizeof(nom), choisi) || !ecrire(nom, p, sizeof(*p)))
        return false;
    // Renommé : l'ancien fichier s'en va (« fichier » peut être « actuel »).
    if (actuel && actuel[0] && strcasecmp(actuel, choisi) != 0 && projet_fichier_valide(actuel))
    {
        char ancien[CHEMIN_MAX];
        if (chemin(ancien, sizeof(ancien), actuel))
            remove(ancien);
    }
    strcpy(fichier, choisi);
    return true;
}

bool stockage_charger(const char *fichier, projet_t *p)
{
    if (!pret || !projet_fichier_valide(fichier))
        return false;
    char nom[CHEMIN_MAX];
    FILE *f = chemin(nom, sizeof(nom), fichier) ? fopen(nom, "rb") : NULL;
    if (!f)
        return false;
    static uint8_t octets[sizeof(projet_t)];
    size_t lu = fread(octets, 1, sizeof(octets), f);
    fclose(f);
    static projet_t lu_p;
    if (!projet_relire(octets, lu, &lu_p))
        return false;
    *p = lu_p;
    return true;
}

bool stockage_existe(const char *fichier)
{
    char nom[CHEMIN_MAX];
    return pret && projet_fichier_valide(fichier) && chemin(nom, sizeof(nom), fichier) && existe(nom);
}

bool stockage_supprimer(const char *fichier)
{
    if (!pret || !projet_fichier_valide(fichier))
        return false;
    char nom[CHEMIN_MAX];
    return chemin(nom, sizeof(nom), fichier) && remove(nom) == 0;
}

// Les sons du Lab

bool stockage_son_ouvrir(const char *fichier, son_ouvert_t *s)
{
    if (!pret || !projet_fichier_valide(fichier))
        return false;
    char nom[CHEMIN_MAX];
    int l = snprintf(nom, sizeof(nom), "%s/%s" FSON_EXTENSION, dossier_sons, fichier);
    struct stat st;
    if (l <= 0 || (size_t)l >= sizeof(nom) || stat(nom, &st) != 0 || S_ISDIR(st.st_mode))
        return false;
    // Sans FILE : un sample se lit par blocs de 4 Ko, droit dans sa mémoire.
    s->f = open(nom, O_RDONLY);
    s->octets = st.st_size > 0 && (uint64_t)st.st_size <= FSON_OCTETS_MAX ? (uint32_t)st.st_size : 0;
    s->place = 0;
    return s->f >= 0;
}

bool stockage_son_lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    son_ouvert_t *s = ctx;
    bool la = position == s->place || lseek(s->f, (off_t)position, SEEK_SET) == (off_t)position;
    for (uint32_t lus = 0; la && lus < n; )
    {
        int k = (int)read(s->f, (uint8_t *)octets + lus, n - lus);
        la = k > 0;
        lus += (uint32_t)k;
    }
    s->place = la ? position + n : UINT32_MAX;     // un échec : la place n'est plus sûre
    return la;
}

void stockage_son_fermer(son_ouvert_t *s)
{
    close(s->f);
    s->f = -1;
}

int stockage_lister_sons(fiche_lab_t *liste, int max, void (*entre)(void))
{
    DIR *d = pret ? opendir(dossier_sons) : NULL;
    if (!d)
        return 0;
    int n = 0;
    struct dirent *e;
    while ((e = readdir(d)) != NULL && n < max)
    {
        if (!fichier_de(e->d_name, FSON_EXTENSION, liste[n].fichier))
            continue;
        if (son_fiche(&liste[n]))
            n++;
        if (entre)
            entre();
    }
    closedir(d);
    qsort(liste, (size_t)n, sizeof(liste[0]), fiches_comparer);
    return n;
}

// Réglages de la machine

void config_defaut(config_t *c)
{
    memset(c, 0, sizeof(*c));
    memcpy(c->magie, "SYD2", 4);
    c->ip[0] = 192;
    c->ip[1] = 168;
    c->ip[2] = 1;
    c->ip[3] = 10;
    c->port = 5004;
}

bool config_lire(config_t *c)
{
    config_t lu;
    if (!pret || !config_brute(&lu))
        return false;
    config_corriger(&lu);
    *c = lu;
    return true;
}

bool config_ecrire(const config_t *c)
{
    char nom[CHEMIN_MAX];
    snprintf(nom, sizeof(nom), "%s/reglages.bin", dossier);
    return ecrire(nom, c, sizeof(*c));
}
