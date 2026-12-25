// TakoTakt Lab : importer un fichier de takotakt/import/ (voir importer.h).

#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#include "coeur/synthe.h"
#include "coeur/wav.h"
#include "ds/carte.h"
#include "ds/plateforme.h"
#include "modele/importer.h"
#include "modele/outils_temps.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"

#define CHEMIN_DOSSIER 80
#define CHEMIN_FICHIER (CHEMIN_DOSSIER + IMPORT_NOM_MAX + 1)
#define BLOC_LU 2048            // trames lues d'un coup

// Ce que fait une étape : plus sur une machine forte, où elle se compte en
// millisecondes (et où une prise dure jusqu'à 60 s).
#define TRAMES_PAR_ETAPE   (labo_est_forte() ? 65536u : 4096u)
#define OUTIL_PAR_ETAPE    32
#define ANALYSE_PAR_ETAPE  (labo_est_forte() ? 6 : 1)

enum { PHASE_RIEN, PHASE_LIRE, PHASE_ECH, PHASE_TRAITER, PHASE_FINIE, PHASE_ECHEC };

static struct
{
    uint8_t phase;
    int echec;
    bool coupe;

    wav_lu_t wav;
    bool ouvert;
    uint32_t frequence;

    int16_t *source;            // mono, à la fréquence du fichier
    uint32_t a_lire, lu;
    int16_t *cible;             // à prise_freq()
    uint32_t nb, reduit;
    outil_temps_t outil;
    bool outil_lance;
    prise_t prise;
} J = { .echec = IMPORT_ABANDON };

// Entre deux morceaux : le son se remplit (lire la carte fige).
static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

// ---------------------------------------------------------------------------
// Le dossier

static bool dossier(char chemin[CHEMIN_DOSSIER])
{
    if (!carte_prete())
        return false;
    const char *racine = carte_monter();
    if (!racine)
        return false;
    int l = snprintf(chemin, CHEMIN_DOSSIER, "%stakotakt/" DOSSIER_IMPORT, racine);
    return l > 0 && l < CHEMIN_DOSSIER;
}

static bool chemin_de(const char *nom, char chemin[CHEMIN_FICHIER])
{
    char d[CHEMIN_DOSSIER];
    if (!nom || !nom[0] || strchr(nom, '/') || !dossier(d))
        return false;
    int l = snprintf(chemin, CHEMIN_FICHIER, "%s/%s", d, nom);
    return l > 0 && l < CHEMIN_FICHIER;
}

static bool est_wav(const char *nom)
{
    size_t n = strlen(nom);
    return n > 4 && n < IMPORT_NOM_MAX && nom[0] != '.' && !strcasecmp(nom + n - 4, ".wav");
}

static int comparer(const void *a, const void *b)
{
    const import_fichier_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : strcmp(x->nom, y->nom);
}

int import_lister(import_fichier_t *liste, int max)
{
    char d[CHEMIN_DOSSIER];
    DIR *dir = dossier(d) ? opendir(d) : NULL;
    if (!dir)
        return 0;
    int n = 0;
    struct dirent *e;
    while (n < max && (e = readdir(dir)) != NULL)
    {
        char chemin[CHEMIN_FICHIER];
        struct stat st;
        if (!est_wav(e->d_name) || !chemin_de(e->d_name, chemin) || stat(chemin, &st) != 0 || !S_ISREG(st.st_mode))
            continue;
        memcpy(liste[n].nom, e->d_name, strlen(e->d_name) + 1);
        liste[n].octets = (uint32_t)st.st_size;
        n++;
        souffler();
    }
    closedir(dir);
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer);
    return n;
}

// ---------------------------------------------------------------------------
// L'en-tête

// Ce qu'un fichier de tant de trames fera à la fréquence d'ici.
static uint64_t trames_ici(uint32_t trames, uint32_t frequence)
{
    return ((uint64_t)trames * prise_freq() + frequence / 2) / frequence;
}

static import_info_t juger(const wav_lu_t *l)
{
    import_info_t i = { .refus = IMPORT_OK, .canaux = l->canaux, .frequence = l->frequence, .trames = l->trames };
    if (l->frequence < 4000 || l->frequence > 192000)
        i.refus = IMPORT_ILLISIBLE;
    else if (trames_ici(l->trames, l->frequence) < prise_gardee_min())
        i.refus = IMPORT_COURT;
    else if (!labo_est_forte() && l->frequence != prise_freq() && l->frequence != 2 * prise_freq())
        i.refus = IMPORT_IPHONE;
    i.coupe = i.refus == IMPORT_OK && trames_ici(l->trames, l->frequence) > prise_gardee_max();
    return i;
}

import_info_t import_regarder(const char *nom)
{
    import_info_t i = { .refus = IMPORT_ILLISIBLE };
    char chemin[CHEMIN_FICHIER];
    wav_lu_t l;
    if (!chemin_de(nom, chemin))
        return i;
    int r = wav_ouvrir(&l, chemin);
    if (r == WAV_VIDE)
        i.refus = IMPORT_COURT;
    if (r != WAV_OK)
        return i;
    i = juger(&l);
    wav_fermer(&l);
    souffler();
    return i;
}

void import_nom_du_son(const char *fichier, char nom[NOM_MAX])
{
    char t[IMPORT_NOM_MAX + 2] = { 0 };     // nom_propre regarde deux octets au-delà
    size_t n = strlen(fichier);
    if (n > 4 && !strcasecmp(fichier + n - 4, ".wav"))
        n -= 4;
    if (n >= IMPORT_NOM_MAX)
        n = IMPORT_NOM_MAX - 1;
    memcpy(t, fichier, n);
    nom_propre(t);
    memcpy(nom, t, NOM_MAX);
    nom[NOM_MAX - 1] = 0;
}

bool import_nom_libre(char nom[NOM_MAX], char cible[FICHIER_MAX])
{
    if (!carte_prete())
        return false;
    char base[NOM_MAX];
    memcpy(base, nom, NOM_MAX);
    base[NOM_MAX - 1] = 0;
    char essai[NOM_MAX];
    memcpy(essai, base, NOM_MAX);
    for (int k = 2; k < 1000; k++)
    {
        if (!carte_cible(essai, cible))
        {
            memcpy(nom, essai, NOM_MAX);
            return cible[0] != 0;
        }
        char suite[8];
        int s = snprintf(suite, sizeof(suite), " %d", k);
        int n = (int)strlen(base);
        if (n > NOM_MAX - 1 - s)
            n = NOM_MAX - 1 - s;
        while (n > 0 && ((unsigned char)base[n] & 0xC0) == 0x80)     // pas au milieu d'un caractère
            n--;
        memcpy(essai, base, (size_t)n);
        memcpy(essai + n, suite, (size_t)s + 1);
    }
    return false;
}

// ---------------------------------------------------------------------------
// Le travail

void import_oublier(void)
{
    if (J.ouvert)
        wav_fermer(&J.wav);
    J.ouvert = false;
    outil_temps_oublier(&J.outil);
    J.outil_lance = false;
    free(J.source);
    free(J.cible);
    J.source = J.cible = NULL;
    J.phase = PHASE_RIEN;
    J.echec = IMPORT_ABANDON;
}

static void rater(int pourquoi)
{
    import_oublier();
    J.phase = PHASE_ECHEC;
    J.echec = pourquoi;
}

bool import_commencer(const char *nom)
{
    import_oublier();
    J.coupe = false;
    char chemin[CHEMIN_FICHIER];
    if (!chemin_de(nom, chemin) || wav_ouvrir(&J.wav, chemin) != WAV_OK)
    {
        rater(IMPORT_ILLISIBLE);
        return false;
    }
    J.ouvert = true;
    const import_info_t i = juger(&J.wav);
    if (i.refus != IMPORT_OK)
    {
        rater(i.refus);
        return false;
    }
    J.frequence = i.frequence;
    J.coupe = i.coupe;
    J.a_lire = i.trames;
    if (i.coupe)        // ce qu'il faut pour la plus longue prise, à la fréquence du fichier
        J.a_lire = (uint32_t)(((uint64_t)prise_gardee_max() * i.frequence + prise_freq() - 1) / prise_freq());
    J.lu = 0;
    J.source = malloc((size_t)J.a_lire * sizeof(int16_t));
    if (!J.source)
    {
        rater(IMPORT_MEMOIRE);
        return false;
    }
    J.phase = PHASE_LIRE;
    J.echec = IMPORT_OK;
    return true;
}

// Les blocs du fichier, les deux canaux en leur moyenne.
static void lire(void)
{
    static int16_t bloc[2 * BLOC_LU];
    for (uint32_t fait = 0; fait < TRAMES_PAR_ETAPE && J.lu < J.a_lire; )
    {
        uint32_t veut = J.a_lire - J.lu;
        if (veut > BLOC_LU)
            veut = BLOC_LU;
        uint32_t n = wav_lire(&J.wav, bloc, veut);
        if (!n)
        {
            J.a_lire = J.lu;        // le fichier finit plus tôt qu'il ne le dit
            break;
        }
        if (J.wav.canaux == 2)
            for (uint32_t k = 0; k < n; k++)
                J.source[J.lu + k] = (int16_t)((bloc[2 * k] + bloc[2 * k + 1]) / 2);
        else
            memcpy(J.source + J.lu, bloc, n * sizeof(int16_t));
        J.lu += n;
        fait += n;
        souffler();
    }
    if (J.lu < J.a_lire)
        return;
    wav_fermer(&J.wav);
    J.ouvert = false;
    if (trames_ici(J.lu, J.frequence) < prise_gardee_min())
        rater(IMPORT_COURT);
    else
        J.phase = PHASE_ECH;
}

static void traiter_la(uint32_t nb)
{
    J.nb = nb > prise_gardee_max() ? prise_gardee_max() : nb;
    free(J.source);
    J.source = NULL;
    // Le traitement d'une prise au micro. DEPART_SON : pas de bruit de doigt à
    // ôter au début.
    prise_commencer(&J.prise, J.cible, J.nb, DEPART_SON);
    J.phase = PHASE_TRAITER;
}

// À prise_freq() : telle quelle, réduite de moitié (la DS), ou rééchantillonnée.
static void reechantillonner(void)
{
    if (J.frequence == prise_freq())
    {
        J.cible = J.source;
        J.source = NULL;
        traiter_la(J.lu);
        return;
    }
    if (!labo_est_forte())
    {
        // La moitié de 32 728 : la seule qui passe ici (juger).
        const uint32_t sortie = (J.lu + 1) / 2;
        if (!J.cible)
        {
            J.cible = malloc((size_t)sortie * sizeof(int16_t));
            J.reduit = 0;
            if (!J.cible)
            {
                rater(IMPORT_MEMOIRE);
                return;
            }
        }
        uint32_t a = J.reduit + TRAMES_PAR_ETAPE;
        if (a > sortie)
            a = sortie;
        prise_reduire(J.source, J.lu, J.reduit, a, J.cible + J.reduit);
        J.reduit = a;
        souffler();
        if (a == sortie)
            traiter_la(sortie);
        return;
    }
    if (!J.outil_lance)
    {
        J.outil_lance = true;
        if (!outil_reechantillonner(&J.outil, J.source, J.lu, J.frequence, prise_freq()))
        {
            rater(IMPORT_MEMOIRE);
            return;
        }
        free(J.source);             // l'outil a sa copie
        J.source = NULL;
    }
    for (int k = 0; k < OUTIL_PAR_ETAPE && outil_temps_avancer(&J.outil); k++)
    {
    }
    if (J.outil.etat == TEMPS_EN_COURS)
        return;
    uint32_t nb = 0;
    J.cible = J.outil.etat == TEMPS_FINI ? outil_temps_prendre(&J.outil, &nb) : NULL;
    outil_temps_oublier(&J.outil);
    if (!J.cible)
        rater(IMPORT_MEMOIRE);
    else if (nb < prise_gardee_min())
        rater(IMPORT_COURT);
    else
        traiter_la(nb);
}

bool import_avancer(void)
{
    switch (J.phase)
    {
        case PHASE_LIRE:
            lire();
            break;
        case PHASE_ECH:
            reechantillonner();
            break;
        case PHASE_TRAITER:
            for (int k = 0; k < ANALYSE_PAR_ETAPE; k++)
                if (!prise_avancer(&J.prise))
                {
                    J.phase = PHASE_FINIE;
                    break;
                }
            break;
    }
    return J.phase == PHASE_LIRE || J.phase == PHASE_ECH || J.phase == PHASE_TRAITER;
}

int import_part(void)
{
    switch (J.phase)
    {
        case PHASE_LIRE: return J.a_lire ? (int)((uint64_t)J.lu * 40 / J.a_lire) : 0;
        case PHASE_ECH:
            if (J.outil_lance)
                return 40 + J.outil.avance * 40 / 100;
            return J.cible && J.lu ? 40 + (int)((uint64_t)J.reduit * 80 / J.lu) : 40;
        case PHASE_TRAITER: return 85;
        case PHASE_FINIE: return 100;
        default: return 0;
    }
}

const prise_t *import_prise(void)
{
    return J.phase == PHASE_FINIE ? &J.prise : NULL;
}

int import_echec(void)
{
    return J.echec;
}

bool import_coupe(void)
{
    return J.coupe;
}
