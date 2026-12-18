// TakoTakt DS : projets et réglages sur la carte.
//
// takotakt/reglages.bin      les réglages de la machine
// takotakt/projets/0001.sds  un projet par fichier, son nom dedans
//
// Les fichiers sont numérotés (le nom, en UTF-8, peut tout contenir) ; la
// liste se lit dans les en-têtes. Le dossier d'avant le nom TakoTakt
// (synthe-ds/) est renommé au démarrage, et les projets des 8 anciens
// emplacements (projetN.sds) sont repris.

#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#include <fat.h>
#include <nds.h>

#include "plateforme.h"

static bool pret;
static char dossier[48], dossier_projets[64];

static void chemin(char *buf, size_t n, int numero)
{
    snprintf(buf, n, "%s/%04d.sds", dossier_projets, numero);
}

static bool existe(const char *nom)
{
    struct stat st;
    return stat(nom, &st) == 0;
}

bool stockage_init(void)
{
    pret = fatInitDefault();
    if (!pret)
        return false;
    snprintf(dossier, sizeof(dossier), "%stakotakt", fatGetDefaultDrive());
    snprintf(dossier_projets, sizeof(dossier_projets), "%s/projets", dossier);
    // Le dossier de l'app quand elle s'appelait Synthé DS : renommé, tout
    // ce qu'il contient suit (projets et réglages).
    char ancien_dossier[64];
    snprintf(ancien_dossier, sizeof(ancien_dossier), "%ssynthe-ds", fatGetDefaultDrive());
    if (existe(ancien_dossier) && !existe(dossier))
        rename(ancien_dossier, dossier);
    mkdir(dossier, 0777);
    mkdir(dossier_projets, 0777);
    pret = existe(dossier_projets);
    if (!pret)
        return false;

    // Les anciens emplacements : déplacés, ils gardent leur numéro.
    for (int i = 1; i <= 8; i++)
    {
        char ancien[96], nouveau[96];
        snprintf(ancien, sizeof(ancien), "%s/projet%d.sds", dossier, i);
        chemin(nouveau, sizeof(nouveau), i);
        if (existe(ancien) && !existe(nouveau))
            rename(ancien, nouveau);
    }
    return true;
}

bool stockage_pret(void)
{
    return pret;
}

static bool ecrire(const char *nom, const void *data, size_t taille)
{
    if (!pret)
        return false;
    char tmp[104];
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

// Le numéro d'un nom de fichier « 0042.sds », 0 sinon.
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

static int comparer(const void *a, const void *b)
{
    const fiche_projet_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : x->numero - y->numero;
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
        int numero = numero_de(e->d_name);
        if (!numero)
            continue;
        char nom[96];
        chemin(nom, sizeof(nom), numero);
        FILE *f = fopen(nom, "rb");
        if (!f)
            continue;
        uint8_t entete[PROJET_ENTETE];
        size_t lu = fread(entete, 1, sizeof(entete), f);
        fclose(f);
        if (!projet_nom_de(entete, lu, liste[n].nom))
            continue;
        liste[n].numero = (uint16_t)numero;
        n++;
    }
    closedir(d);
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer);
    return n;
}

int stockage_numero_libre(void)
{
    for (int i = 1; i <= NUMERO_MAX; i++)
    {
        char nom[96];
        chemin(nom, sizeof(nom), i);
        if (!existe(nom))
            return i;
    }
    return 0;
}

bool stockage_enregistrer(int numero, const projet_t *p)
{
    if (numero <= 0 || numero > NUMERO_MAX)
        return false;
    char nom[96];
    chemin(nom, sizeof(nom), numero);
    return ecrire(nom, p, sizeof(*p));
}

bool stockage_charger(int numero, projet_t *p)
{
    if (!pret || numero <= 0 || numero > NUMERO_MAX)
        return false;
    char nom[96];
    chemin(nom, sizeof(nom), numero);
    FILE *f = fopen(nom, "rb");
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

bool stockage_existe(int numero)
{
    if (!pret || numero <= 0 || numero > NUMERO_MAX)
        return false;
    char nom[96];
    chemin(nom, sizeof(nom), numero);
    return existe(nom);
}

bool stockage_supprimer(int numero)
{
    if (!pret || numero <= 0 || numero > NUMERO_MAX)
        return false;
    char nom[96];
    chemin(nom, sizeof(nom), numero);
    return remove(nom) == 0;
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
    char nom[96];
    snprintf(nom, sizeof(nom), "%s/reglages.bin", dossier);
    FILE *f = pret ? fopen(nom, "rb") : NULL;
    if (!f)
        return false;
    config_t lu;
    bool ok = fread(&lu, 1, sizeof(lu), f) == sizeof(lu);
    fclose(f);
    if (!ok || memcmp(lu.magie, "SYD2", 4) != 0)
        return false;
    lu.ssid[32] = 0;
    if (lu.port == 0)
        lu.port = 5004;
    if (lu.projet > NUMERO_MAX)
        lu.projet = 0;
    lu.sortie_jack = lu.sortie_jack ? 1 : 0;
    lu.wifi_fixe = lu.wifi_fixe ? 1 : 0;
    // Une pièce de « reserve » jusqu'ici : 0 (rose) dans les réglages d'avant.
    if (lu.accent >= NB_ACCENTS)
        lu.accent = 0;
    *c = lu;
    return true;
}

bool config_ecrire(const config_t *c)
{
    char nom[96];
    snprintf(nom, sizeof(nom), "%s/reglages.bin", dossier);
    return ecrire(nom, c, sizeof(*c));
}
