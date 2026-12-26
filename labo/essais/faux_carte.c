// TakoTakt Lab, essais : le faux de labo/source/ds/carte.c, pour le Mac
// (fiche L18). La carte est un dossier du Mac (build/carte/, dans le dossier
// des essais), là ou pas selon faux_carte de la fausse DS ; le reste
// (modele/carte_sons.c) est celui de la ROM.

#include <dirent.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include "ds/carte.h"
#include "ds/plateforme.h"
#include "faux_carte.h"

const char *carte_monter(void)
{
    if (!stockage_pret())
        return NULL;
    mkdir("build", 0777);
    mkdir(FAUX_CARTE_RACINE, 0777);
    return FAUX_CARTE_RACINE "/";
}

static void vider(const char *dossier)
{
    DIR *d = opendir(dossier);
    if (!d)
        return;
    struct dirent *e;
    while ((e = readdir(d)) != NULL)
    {
        if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, ".."))
            continue;
        char ch[512];
        snprintf(ch, sizeof(ch), "%s/%s", dossier, e->d_name);
        struct stat st;
        if (stat(ch, &st) == 0 && S_ISDIR(st.st_mode))
        {
            vider(ch);
            rmdir(ch);
        }
        else
        {
            remove(ch);
        }
    }
    closedir(d);
}

void faux_carte_vider(void)
{
    vider(FAUX_CARTE_RACINE);
}
