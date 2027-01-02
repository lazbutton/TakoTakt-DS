// TakoTakt DS : projets et réglages sur la carte.
//
// takotakt/reglages.bin        les réglages de la machine
// takotakt/reprise.sds         le projet en cours, le temps de passer par le Lab (autre_jeu.h)
// takotakt/projets/demo.sds    un projet par fichier, nommé d'après lui
// takotakt/sons/aurora.son     les sons faits dans TakoTakt Lab (lus ; rangés : renommés,
//                              dupliqués, supprimés, marqués d'un favori ou d'une étiquette)
// takotakt/import/             des WAV que le Lab peut prendre
// takotakt/rendus/             les morceaux rendus en WAV
// takotakt/arrive/             un morceau en train d'arriver du Mac ; n'y reste jamais
//
// Le nom d'un fichier est celui de son projet en snake_case
// (projet_fichier_de : « Mon morceau » dans mon_morceau.sds, une copie du
// même nom dans mon_morceau_2.sds) ; la liste montre les noms lus dans les
// en-têtes. Au démarrage, ce qui vient d'avant est repris : le dossier
// synthe-ds/ (renommé takotakt/), les 8 anciens emplacements (projetN.sds)
// et les fichiers numérotés (0001.sds), renommés d'après leur projet.

#include <dirent.h>
#include <errno.h>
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

// Un projet, dans la plus ancienne version qui le dise en entier (projet_a_ecrire). Sans place pour sa copie, tel quel.
static bool ecrire_projet(const char *nom, const projet_t *p)
{
    projet_t *copie = malloc(sizeof(projet_t));
    if (copie)
        *copie = *p;
    const bool ok = copie ? ecrire(nom, copie, projet_a_ecrire(copie)) : ecrire(nom, p, sizeof(*p));
    free(copie);
    return ok;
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
    char partage[CHEMIN_MAX];
    snprintf(partage, sizeof(partage), "%s/" DOSSIER_IMPORT, dossier);
    mkdir(partage, 0777);
    snprintf(partage, sizeof(partage), "%s/" DOSSIER_RENDUS, dossier);
    mkdir(partage, 0777);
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
    stockage_arrivee_finir();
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

int stockage_lister(fiche_projet_t *liste, int max, void (*entre)(void))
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
        if (!fichier_de(e->d_name, ".sds", liste[n].fichier))
            continue;
        if (lire_nom(liste[n].fichier, liste[n].nom))
            n++;
        if (entre)
            entre();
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
    if (!chemin(nom, sizeof(nom), choisi) || !ecrire_projet(nom, p))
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

static bool relire_projet(const char *nom, projet_t *p)
{
    FILE *f = fopen(nom, "rb");
    if (!f)
        return false;
    // Sa place, le temps de le lire ; un fichier illisible ne touche pas à « p » (projet_relire).
    uint8_t *octets = malloc(sizeof(projet_t));
    const size_t lu = octets ? fread(octets, 1, sizeof(projet_t), f) : 0;
    fclose(f);
    const bool la = octets && projet_relire(octets, lu, p);
    free(octets);
    return la;
}

bool stockage_charger(const char *fichier, projet_t *p)
{
    char nom[CHEMIN_MAX];
    return pret && projet_fichier_valide(fichier) && chemin(nom, sizeof(nom), fichier) && relire_projet(nom, p);
}

static void chemin_reprise(char nom[CHEMIN_MAX])
{
    snprintf(nom, CHEMIN_MAX, "%s/reprise.sds", dossier);
}

bool stockage_reprise_garder(const projet_t *p)
{
    char nom[CHEMIN_MAX];
    chemin_reprise(nom);
    return ecrire_projet(nom, p);
}

bool stockage_reprise(projet_t *p)
{
    if (!pret)
        return false;
    char nom[CHEMIN_MAX];
    chemin_reprise(nom);
    bool la = relire_projet(nom, p);
    remove(nom);        // une fois : au démarrage suivant, le projet de la carte
    return la;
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

// Le chemin d'un son (« suite » : rien, ou « .tmp » pour écrire à côté) ; faux
// s'il ne tient pas.
static bool chemin_son(char *buf, size_t n, const char *fichier, const char *suite)
{
    int l = snprintf(buf, n, "%s/%s" FSON_EXTENSION "%s", dossier_sons, fichier, suite);
    return l > 0 && (size_t)l < n;
}

static bool ouvrir_son(const char *fichier, son_ouvert_t *s, int mode)
{
    if (!pret || !projet_fichier_valide(fichier))
        return false;
    char nom[CHEMIN_MAX];
    struct stat st;
    if (!chemin_son(nom, sizeof(nom), fichier, "") || stat(nom, &st) != 0 || S_ISDIR(st.st_mode))
        return false;
    // Sans FILE : un sample se lit par blocs de 4 Ko, droit dans sa mémoire.
    s->f = open(nom, mode);
    s->octets = st.st_size > 0 && (uint64_t)st.st_size <= FSON_OCTETS_MAX ? (uint32_t)st.st_size : 0;
    s->place = 0;
    s->date = st.st_mtime > 0 ? (uint32_t)st.st_mtime : 0;
    return s->f >= 0;
}

bool stockage_son_ouvrir(const char *fichier, son_ouvert_t *s)
{
    return ouvrir_son(fichier, s, O_RDONLY);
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

// Ranger les sons

static bool son_pris(const char *fichier, void *ctx)
{
    (void)ctx;
    char nom[CHEMIN_MAX];
    return !chemin_son(nom, sizeof(nom), fichier, "") || existe(nom);    // trop long : pas pour nous
}

// Écrit à cette place d'un son ouvert pour l'écriture, sans rien changer d'autre.
static bool poser(son_ouvert_t *s, uint32_t position, const void *octets, uint32_t n)
{
    s->place = UINT32_MAX;
    return lseek(s->f, (off_t)position, SEEK_SET) == (off_t)position && write(s->f, octets, n) == (ssize_t)n;
}

bool stockage_son_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX])
{
    son_ouvert_t s;
    uint8_t entete[FSON_ENTETE];
    if (!ouvrir_son(fichier, &s, O_RDWR))
        return false;
    bool ok = s.octets >= FSON_ENTETE && stockage_son_lire(&s, 0, entete, sizeof(entete))
              && fson_renommer(entete, nom) == FSON_OK && poser(&s, 0, entete, sizeof(entete));
    ok = close(s.f) == 0 && ok;
    char choisi[FICHIER_MAX], a[CHEMIN_MAX], n[CHEMIN_MAX];
    if (!ok || !projet_fichier_choisir(nom, fichier, son_pris, NULL, choisi))
        return false;
    // Le fichier suit son nom (« fichier » peut être « nouveau »).
    if (strcasecmp(choisi, fichier) != 0
        && (!chemin_son(a, sizeof(a), fichier, "") || !chemin_son(n, sizeof(n), choisi, "") || rename(a, n) != 0))
        return false;
    strcpy(nouveau, choisi);
    return true;
}

static bool ecrire_son(void *ctx, const void *octets, uint32_t n)
{
    return write(*(int *)ctx, octets, n) == (ssize_t)n;
}

// Pendant une copie, le son reste rempli (comme pendant la lecture d'un sample).
static bool lire_en_jouant(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    bool la = stockage_son_lire(ctx, position, octets, n);
    synthe_garde_fou_passer();
    if (synthe_attente)
        synthe_attente();
    return la;
}

// Recopie « de » dans « vers » (qui peut être le même : à côté, puis à sa
// place), avec une autre étiquette si « e » n'est pas nul.
static bool recopier_son(const char *de, const char *vers, const fson_etiquette_t *e)
{
    static fson_lecteur_t l;
    static uint8_t tampon[FSON_BLOC];
    son_ouvert_t s;
    char tmp[CHEMIN_MAX], nom[CHEMIN_MAX];
    if (!chemin_son(tmp, sizeof(tmp), vers, ".tmp") || !chemin_son(nom, sizeof(nom), vers, "")
        || !stockage_son_ouvrir(de, &s))
        return false;
    bool ok = fson_ouvrir(&l, lire_en_jouant, &s, s.octets) == FSON_OK;
    int f = ok ? open(tmp, O_WRONLY | O_CREAT | O_TRUNC, 0666) : -1;
    ok = f >= 0 && fson_recopier(&l, NULL, e, ecrire_son, &f, tampon, sizeof(tampon)) == FSON_OK;
    if (f >= 0)
        ok = close(f) == 0 && ok;
    stockage_son_fermer(&s);
    if (!ok)
    {
        remove(tmp);
        return false;
    }
    remove(nom);
    return rename(tmp, nom) == 0;
}

bool stockage_son_dupliquer(const char *fichier, char copie[FICHIER_MAX])
{
    son_ouvert_t s;
    fson_entete_t entete;
    if (!stockage_son_ouvrir(fichier, &s))
        return false;
    bool ok = fson_lire_entete(stockage_son_lire, &s, s.octets, &entete) == FSON_OK;
    stockage_son_fermer(&s);
    char choisi[FICHIER_MAX];
    if (!ok || !projet_fichier_choisir(entete.nom, "", son_pris, NULL, choisi) || !recopier_son(fichier, choisi, NULL))
        return false;
    strcpy(copie, choisi);
    return true;
}

bool stockage_son_supprimer(const char *fichier)
{
    char nom[CHEMIN_MAX];
    return pret && projet_fichier_valide(fichier) && chemin_son(nom, sizeof(nom), fichier, "") && remove(nom) == 0;
}

bool stockage_son_marquer(const char *fichier, uint8_t favori, const char *etiquette)
{
    static fson_lecteur_t l;
    son_ouvert_t s;
    fson_etiquette_t e;
    fson_etiquette_regler(&e, favori, etiquette);
    if (!ouvrir_son(fichier, &s, O_RDWR))
        return false;
    bool ok = fson_ouvrir(&l, stockage_son_lire, &s, s.octets) == FSON_OK;
    uint32_t ou = ok ? fson_etiquette_ou(&l) : 0;
    if (ou)
    {
        // Sur place : les 32 octets de son morceau.
        uint8_t morceau[FSON_ETIQ_MORCEAU];
        fson_etiquette_morceau(&e, morceau);
        ok = poser(&s, ou, morceau, sizeof(morceau));
    }
    ok = close(s.f) == 0 && ok;
    return ok && (ou || recopier_son(fichier, fichier, &e));
}

// Un morceau qui arrive du Mac

// Ce qu'on vient de ranger : le projet (vide tant qu'il ne l'est pas), puis ses
// sons. Écrit avant chaque fichier qui prend sa place : au démarrage, un projet
// qui n'y est pas dit une coupure, et les sons d'ici sont à ôter.
static char arrives[1 + COLIS_SONS_MAX][FICHIER_MAX];
static int nb_arrives;

static bool chemin_arrivee(char *buf, size_t n, const char *nom)
{
    int l = snprintf(buf, n, "%s/arrive%s%s", dossier, nom[0] ? "/" : "", nom);
    return l > 0 && (size_t)l < n;
}

static bool chemin_arrivee_son(char *buf, size_t n, int rang)
{
    char nom[16];
    snprintf(nom, sizeof(nom), "%d.tmp", rang);
    return chemin_arrivee(buf, n, nom);
}

static bool noter_arrives(void)
{
    char ch[CHEMIN_MAX];
    return chemin_arrivee(ch, sizeof(ch), "journal") && ecrire(ch, arrives, sizeof(arrives));
}

bool stockage_arrivee_ouvrir(int n, son_ouvert_t *s)
{
    char ch[CHEMIN_MAX];
    if (!pret || !chemin_arrivee(ch, sizeof(ch), ""))
        return false;
    mkdir(ch, 0777);
    if (!chemin_arrivee_son(ch, sizeof(ch), n))
        return false;
    memset(s, 0, sizeof(*s));
    s->f = open(ch, O_RDWR | O_CREAT | O_TRUNC, 0666);
    return s->f >= 0;
}

bool stockage_arrivee_ecrire(son_ouvert_t *s, const void *octets, uint32_t n)
{
    errno = 0;
    if (!poser(s, s->octets, octets, n))
    {
        // Une écriture trop courte, sans autre raison : plus de place.
        if (!errno)
            errno = ENOSPC;
        return false;
    }
    s->octets += n;
    return true;
}

static bool son_pris_ou_nomme(const char *fichier, void *ctx)
{
    return son_pris(fichier, NULL) || colis_nomme(ctx, fichier);
}

bool stockage_arrivee_ranger_son(int n, const char *voulu, const projet_t *p, char nom[FICHIER_MAX])
{
    char de[CHEMIN_MAX], vers[CHEMIN_MAX], libre[FICHIER_MAX] = { 0 };
    if (nb_arrives >= COLIS_SONS_MAX || !projet_fichier_valide(voulu))
        return false;
    strcpy(libre, voulu);
    if (son_pris(libre, NULL) && !projet_fichier_choisir(voulu, "", son_pris_ou_nomme, (void *)p, libre))
        return false;
    memset(arrives[1 + nb_arrives], 0, FICHIER_MAX);
    strcpy(arrives[1 + nb_arrives++], libre);
    if (!noter_arrives() || !chemin_arrivee_son(de, sizeof(de), n) || !chemin_son(vers, sizeof(vers), libre, "")
        || rename(de, vers) != 0)
        return false;
    strcpy(nom, libre);
    return true;
}

bool stockage_arrivee_ranger_projet(const projet_t *p, char fichier[FICHIER_MAX])
{
    char ch[CHEMIN_MAX];
    // Celui que prendra stockage_enregistrer : rien n'écrit la carte entre les deux.
    if (!pret || !projet_fichier_choisir(p->nom, "", fichier_pris, NULL, arrives[0])
        || !chemin_arrivee(ch, sizeof(ch), ""))
        return false;
    mkdir(ch, 0777);
    return noter_arrives() && stockage_enregistrer("", p, fichier);
}

static bool lire_journal(const char *nom)
{
    char ch[CHEMIN_MAX];
    FILE *f = chemin_arrivee(ch, sizeof(ch), nom) ? fopen(ch, "rb") : NULL;
    const bool entier = f && fread(arrives, 1, sizeof(arrives), f) == sizeof(arrives);
    if (f)
        fclose(f);
    for (int i = 0; i <= COLIS_SONS_MAX; i++)
        if (!entier || !memchr(arrives[i], 0, FICHIER_MAX))
            memset(arrives[i], 0, FICHIER_MAX);
    return entier;
}

void stockage_arrivee_finir(void)
{
    char ici[CHEMIN_MAX], a[CHEMIN_MAX + 8];
    memset(arrives, 0, sizeof(arrives));
    nb_arrives = 0;
    if (!pret || !chemin_arrivee(ici, sizeof(ici), "") || !existe(ici))
        return;
    // Le journal ; coupé pendant qu'il se remplaçait, le neuf, encore à côté.
    if (!lire_journal("journal"))
        lire_journal("journal.tmp");
    if (!stockage_existe(arrives[0]))
    {
        // Le projet n'est pas là, ou pas entier : ce qu'il nommait s'en va avec lui.
        for (int i = 1; i <= COLIS_SONS_MAX; i++)
            if (arrives[i][0])
                stockage_son_supprimer(arrives[i]);
        if (projet_fichier_valide(arrives[0]) && chemin(ici, sizeof(ici), arrives[0]))
        {
            snprintf(a, sizeof(a), "%s.tmp", ici);
            if (existe(a))
                remove(a);
        }
    }
    memset(arrives, 0, sizeof(arrives));
    for (int i = 0; i < COLIS_FICHIERS_MAX; i++)
        if (chemin_arrivee_son(a, sizeof(a), i) && existe(a))
            remove(a);
    // Le journal en dernier : coupé ici, tout recommence.
    if (chemin_arrivee(a, sizeof(a), "journal.tmp") && existe(a))
        remove(a);
    if (chemin_arrivee(a, sizeof(a), "journal") && existe(a))
        remove(a);
    chemin_arrivee(ici, sizeof(ici), "");
    rmdir(ici);
}

// Un nom de fichier (ou de dossier) sans danger, extension comprise.
static bool nom_simple(const char *nom)
{
    size_t n = nom ? strlen(nom) : 0;
    if (n == 0 || n > 63 || nom[0] == '.')
        return false;
    for (size_t i = 0; i < n; i++)
    {
        unsigned char c = (unsigned char)nom[i];
        if (c < 0x20 || c == 0x7F || c == '/' || c == '\\' || c == ':')
            return false;
    }
    return true;
}

bool stockage_chemin(const char *sous_dossier, const char *nom, char *chemin, size_t n)
{
    if (!pret || !nom_simple(sous_dossier) || !nom_simple(nom))
        return false;
    int l = snprintf(chemin, n, "%s/%s", dossier, sous_dossier);
    if (l <= 0 || (size_t)l >= n)
        return false;
    mkdir(chemin, 0777);
    l = snprintf(chemin, n, "%s/%s/%s", dossier, sous_dossier, nom);
    return l > 0 && (size_t)l < n;
}

#ifdef ARM9
// La DS n'a pas de coque : rien ne se passe. (L'iPhone a la sienne, la 3DS et
// la fausse DS des essais disent la leur.)
bool coque_demander(int quoi, const char *fichier)
{
    (void)quoi;
    (void)fichier;
    return false;
}
#endif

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
