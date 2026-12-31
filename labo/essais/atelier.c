// TakoTakt Lab, essais : les calculs que l'Atelier demande au Lab (S752, ../../mac/moteur/src/outils/lab_geste.c).
//
//   make -C labo/essais atelier && (cd labo/essais && ./atelier)
//
// Pour PLUCK, TALK, PAD et TAPE : un WAV importé dans le Lab, le type choisi à la grille, MAKE pour un PAD, puis SAVE, au
// stylet, sur la vraie interface. Le même WAV donné à lab_geste doit écrire le même fichier, octet pour octet. Avec
// ATELIER_LAB=<le programme atelier-lab>, lui aussi : compilé à part, optimisé comme le Lab de l'iPhone. Les flottants d'une
// nappe s'arrondissent autrement sans optimisation (une unité sur quelques trames) : elle ne se compare à ce programme que
// dans un essai compilé comme lui :
//
//   rm -rf build && make atelier OPTIONS="-std=gnu11 -O2 -DESSAI_HOTE -DLABO -DSAMPLES -DNB_VOIX_MAX=32"
//   ATELIER_LAB=../../mac/build/moteur/atelier-lab ./atelier && rm -rf build atelier

#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/wav.h"
#include "ds/carte.h"
#include "ds/plateforme.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/cuire_pad.h"
#include "modele/type.h"

#include "../../mac/moteur/src/outils/lab_geste.c"

#define DOSSIER FAUX_CARTE_RACINE "/takotakt/" DOSSIER_IMPORT
#define PI_ 3.14159265358979323846
#ifdef __OPTIMIZE__
#define OPTIMISE 1
#else
#define OPTIMISE 0
#endif

enum { B_FAIRE = 0, B_CLAVIER_OK_ = 0xE01 };

typedef struct
{
    const char *nom;            // du fichier, sans « .wav »
    const char *mot;            // celui du programme
    int type;
    uint32_t frequence;
    int canaux;
    double secondes;
} cas_t;

static const cas_t CAS[] = {
    { "corde", "pluck", TYPE_PLUCK, 32728, 1, 0.5 },
    { "phrase", "talk", TYPE_TALK, 32728, 1, 2.0 },
    { "nappe", "pad", TYPE_PAD, 32728, 2, 1.5 },
    { "bande", "tape", TYPE_TAPE, 44100, 2, 1.0 },
};

// Trois « syllabes » qui montent, à harmoniques, avec du bruit entre elles : de quoi frapper une corde, parler, étirer.
static void ecrire_wav(const cas_t *c)
{
    mkdir("build", 0777);
    mkdir(FAUX_CARTE_RACINE, 0777);
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    mkdir(DOSSIER, 0777);
    char chemin[256];
    snprintf(chemin, sizeof(chemin), DOSSIER "/%s.wav", c->nom);
    wav_ecrit_t w;
    if (!wav_creer(&w, chemin, c->frequence, c->canaux))
    {
        VERIFIER(false, "%s ne s'écrit pas", chemin);
        return;
    }
    const uint32_t nb = (uint32_t)(c->secondes * c->frequence), tiers = nb / 3;
    uint32_t hasard = 1;
    for (uint32_t i = 0; i < nb; i++)
    {
        const uint32_t k = i % tiers;
        const double t = (double)i / c->frequence, f = 180 * (1 + 0.12 * (i / tiers));
        const double forme = k < tiers / 8 ? (double)k / (tiers / 8) : 1 - (double)k / tiers;
        hasard = hasard * 1103515245 + 12345;
        const double bruit = (int)(hasard >> 16) % 2000 - 1000;
        const double v = forme * (9000 * sin(2 * PI_ * f * t) + 3000 * sin(4 * PI_ * f * t)) + (k < tiers / 20 ? bruit * 6 : bruit / 10);
        int16_t e[2] = { (int16_t)lrint(v), (int16_t)lrint(v / 2) };
        wav_ecrire(&w, e, 1);
    }
    VERIFIER(wav_finir(&w), "%s : l'en-tête", chemin);
}

static uint8_t *lire_son(const char *nom, long *octets)
{
    char chemin[256];
    snprintf(chemin, sizeof(chemin), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", nom);
    FILE *f = fopen(chemin, "rb");
    VERIFIER(f != NULL, "%s n'a pas été écrit", chemin);
    if (!f)
        return NULL;
    fseek(f, 0, SEEK_END);
    *octets = ftell(f);
    fseek(f, 0, SEEK_SET);
    uint8_t *o = malloc((size_t)*octets);
    VERIFIER(fread(o, 1, (size_t)*octets, f) == (size_t)*octets, "%s se lit mal", chemin);
    fclose(f);
    return o;
}

static void comparer(const char *quoi, const uint8_t *ref, long n, const uint8_t *o, long m)
{
    if (!ref || !o)
        return;
    long i = 0;
    while (i < n && i < m && ref[i] == o[i])
        i++;
    VERIFIER(n == m && i == n, "%s : %ld octets pour %ld, le premier écart à %ld", quoi, m, n, i);
}

// Dans le Lab, au stylet : IMPORT, le type, sa page, SAVE.
static void a_la_main(const cas_t *c)
{
    faux_carte_vider();
    banc_demarrer();
    faux_coque(false);
    labo_puissance(true);
    son_demarrer();
    ecrire_wav(c);
    VERIFIER(banc_ouvrir("sound_import"), "la page ne s'ouvre pas");
    banc_attendre(8);
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "pas de ligne");
    for (int i = 0; i < 1200 && strcmp(ui_essai_page(), "sound_type"); i++)
        banc_attendre(1);
    banc_attendre(2);
    VERIFIER(banc_toucher(CIBLE_LIGNE, c->type), "%s : pas à la grille", c->mot);
    banc_attendre(60);          // ce que la page fait d'elle-même (WOW, la note de la voix)
    VERIFIER(son_valeur(R_TYPE) == c->type, "%s : type %d", c->mot, son_valeur(R_TYPE));
    if (c->type == TYPE_PAD)
    {
        VERIFIER(banc_toucher(CIBLE_BOUTON, B_FAIRE), "pas de MAKE");
        uint32_t nb;
        for (int i = 0; i < 1200 && (pad_avance() >= 0 || !pad_boucle(&nb)); i++)
            banc_attendre(1);
        VERIFIER(pad_boucle(&nb) != NULL, "la nappe ne vient pas");
    }
    export_enregistrer();
    banc_attendre(2);
    VERIFIER(banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_), "pas de clavier");
    banc_attendre(8);
}

static void essai(const cas_t *c)
{
    banc_titre(c->mot);
    a_la_main(c);
    long n = 0, m = 0;
    uint8_t *ref = lire_son(c->nom, &n);

    for (int fois = 0; fois < 2; fois++)
    {
        faux_carte_vider();
        ecrire_wav(c);
        lab_allumer();
        char fichier[64], cible[FICHIER_MAX];
        snprintf(fichier, sizeof(fichier), "%s.wav", c->nom);
        const cuit_t fait = lab_geste(fichier, c->type, cible);
        VERIFIER(fait == CUIT_FAIT && !strcmp(cible, c->nom), "lab_geste : %d, « %s »", fait, fait == CUIT_FAIT ? cible : "");
        uint8_t *o = lire_son(c->nom, &m);
        comparer(fois ? "lab_geste, de nouveau" : "lab_geste", ref, n, o, m);
        free(o);
    }

    const char *programme = getenv("ATELIER_LAB");
    if (programme && c->type == TYPE_PAD && (!OPTIMISE || __has_feature(address_sanitizer)))
        programme = NULL;
    if (programme)
    {
        faux_carte_vider();
        ecrire_wav(c);
        char commande[1024];
        snprintf(commande, sizeof(commande), "'%s' " FAUX_CARTE_RACINE " %s.wav %s > /dev/null", programme, c->nom, c->mot);
        VERIFIER(system(commande) == 0, "le programme refuse");
        uint8_t *o = lire_son(c->nom, &m);
        comparer("atelier-lab", ref, n, o, m);
        free(o);
    }
    printf("  %s : %ld octets%s\n", c->mot, n, programme ? ", le programme compris" : "");
    free(ref);
}

int main(void)
{
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
        essai(&CAS[i]);
    return banc_bilan("atelier");
}
