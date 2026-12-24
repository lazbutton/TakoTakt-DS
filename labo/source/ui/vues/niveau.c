// TakoTakt Lab : la vue « niveau » de l'écran du haut (fiche L13).
//
// Le volume de ce qui joue, sur trois secondes. Une note qui part du silence
// repart de la gauche ; tant que ça sonne, la plume avance, et au bord droit
// revient à gauche par-dessus ce qu'elle avait tracé. Un trait en pointillés
// où la dernière note a été lâchée. Tant que rien n'a joué depuis le dernier
// réglage : l'enveloppe du patch, la note lâchée à 1,6 s, et la queue de SPACE s'il
// est allumé, comme les planches.

#include <math.h>
#include <string.h>

#include "ui/vues/mesure.h"

#define SECONDE 78              // colonnes par seconde
#define HAUT 80                 // la pleine hauteur, au-dessus de la ligne du bas
#define BAS 86
#define BANDE 24
#define VIDE 255                // une colonne sans rien
#define GOMME 6                 // ce qui s'efface devant la plume
#define ENTENDU 64
// Les colonnes d'un bloc (× 65 536), et l'inverse.
#define COLONNES_BLOC ((uint32_t)((uint64_t)SECONDE * BLOC * TOPS_PAR_TRAME * 65536u / HORLOGE_BUS))
#define BLOCS_COLONNE ((uint32_t)((uint64_t)HORLOGE_BUS * 65536u / ((uint64_t)SECONDE * BLOC * TOPS_PAR_TRAME)))
#define TENUE_MS 1600

static struct
{
    uint8_t h[VUE_COLONNES + 1];    // la hauteur de chaque colonne, ou VIDE
    uint8_t lache[VUE_COLONNES];    // la note s'y est lâchée
    bool trace;                     // la plume avance
    uint32_t avance;                // sa place, en colonnes × 65 536
    int crete;                      // de la colonne en cours
    int suivie;                     // la crête montrée : monte tout de suite, redescend en 50 ms
    int calme;                      // les colonnes de silence d'affilée
    bool tenue;
    bool repos;                     // l'enveloppe du patch est à l'écran
    uint32_t patch, espace;         // le patch et le SPACE de cette enveloppe
    int images;
    uint8_t vu_h[VUE_COLONNES + 1], vu_lache[VUE_COLONNES];     // ce qui se dessine
} N;

// SPACE allumé, la note lâchée : sa queue retombe de 60 dB en DECAY, depuis la part
// que MIX en donne. Il a changé ? (L'enveloppe est à refaire.)
static bool espace_change(void)
{
    const son_t *s = son();
    uint32_t e = !son_lire(s, R_SPACE_ON) ? 0
                 : 1u | (uint32_t)son_lire(s, R_SPACE_DECAY) << 8 | (uint32_t)son_lire(s, R_SPACE_MIX) << 16;
    bool change = e != N.espace;
    N.espace = e;
    return change;
}

static void queue(uint8_t *e, int lache)
{
    if (!(N.espace & 1))
        return;
    float par_colonne = expf(-6.9078f * 1000.0f / SECONDE / (float)loi_decay_ms((int)(N.espace >> 8 & 0xFF)));
    float q = (float)e[lache] * (float)(N.espace >> 16) / 100.0f;
    for (int x = lache + 1; x < VUE_COLONNES; x++)
    {
        q *= par_colonne;
        if (q > (float)e[x])
            e[x] = (uint8_t)(q + 0.5f);
    }
}

static void enveloppe(void)
{
    static uint8_t e[VUE_COLONNES];
    enveloppe_au_repos(e, VUE_COLONNES, BLOCS_COLONNE, (int)(TRAMES_MS(TENUE_MS) / BLOC));
    memset(N.h, VIDE, sizeof(N.h));
    memset(N.lache, 0, sizeof(N.lache));
    int lache = SECONDE * TENUE_MS / 1000;
    queue(e, lache);
    for (int x = 0; x < VUE_COLONNES; x++)
    {
        N.h[x] = (uint8_t)((e[x] * HAUT + 127) / 255);
        if (x > lache && !N.h[x])
            break;
    }
    N.lache[lache] = 1;
    N.repos = true;
}

static void montrer(void)
{
    memcpy(N.vu_h, N.h, sizeof(N.h));
    memcpy(N.vu_lache, N.lache, sizeof(N.lache));
}

static void ouvrir(void)
{
    memset(&N, 0, sizeof(N));
    mesure_debut();
    mesure_patch_change(&N.patch);
    espace_change();
    enveloppe();
    montrer();
}

// La hauteur d'une crête : 64 lignes jusqu'à la moitié du plein (un accord en
// fait une cinquantaine), les 16 dernières pour le reste.
static int hauteur(int crete)
{
    return crete < 16384 ? (crete * 64 + 8192) >> 14 : 64 + ((crete - 16384) >> 10);
}

static void colonne(int x, int crete)
{
    N.h[x] = (uint8_t)hauteur(crete);
    for (int i = 1; i <= GOMME; i++)
    {
        int y = (x + i) % VUE_COLONNES;
        N.h[y] = VIDE;
        N.lache[y] = 0;
    }
}

static void tache(void)
{
    int n = mesure_lire(LIRE_CRETES);
    bool tenue = mesure_tenue(), lachee = N.tenue && !tenue;
    N.tenue = tenue;
    for (int b = 0; b < n; b++)
    {
        int c = ECOUTE.cretes[b];
        if (!N.trace)
        {
            if (c < ENTENDU)
                continue;
            // Une note part du silence : une page blanche.
            memset(N.h, VIDE, sizeof(N.h));
            memset(N.lache, 0, sizeof(N.lache));
            N.trace = true;
            N.repos = false;
            N.avance = 0;
            N.crete = N.suivie = N.calme = 0;
        }
        N.crete = c > N.crete ? c : N.crete;
        int x = (int)(N.avance >> 16);
        N.avance += COLONNES_BLOC;
        // (une note grave n'a pas un sommet dans chaque colonne, un accord bat)
        int suivie = N.crete > N.suivie ? N.crete : N.suivie - (N.suivie - N.crete) / 4;
        colonne(x, suivie);
        if ((int)(N.avance >> 16) == x)
            continue;
        N.calme = N.crete < ENTENDU ? N.calme + 1 : 0;
        N.suivie = suivie;
        N.crete = 0;
        if (x + 1 >= VUE_COLONNES)
            N.avance -= (uint32_t)VUE_COLONNES << 16;
        if (N.calme > SECONDE / 8 && !tenue)
        {
            // Plus rien : la plume s'arrête où le son s'est éteint.
            for (int i = 0; i < N.calme && x - i >= 0; i++)
                N.h[x - i] = VIDE;
            N.trace = false;
        }
    }
    if (lachee && N.trace)
        N.lache[N.avance >> 16] = 1;
    // Un réglage tourné sans rien jouer : ce qu'il donnerait.
    bool patch = mesure_patch_change(&N.patch), espace = espace_change();
    if ((patch || espace) && !N.trace)
        enveloppe();
    if (++N.images < VUE_CADENCE)
        return;
    N.images = 0;
    montrer();
}

static void dessiner(void)
{
    vue_titre("LEVEL", "3 S");
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = sig(13, x0 ? N.vu_h[x0 - 1] : VIDE);
        for (int x = x0; x < x0 + BANDE; x++)
            g = sig(g, (uint32_t)N.vu_h[x] | (uint32_t)N.vu_lache[x] << 8);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        for (int x = 0; x < VUE_COLONNES; x += SECONDE)
            vue_rect(x, 0, 1, VUE_DESSIN_H, K_FILET);
        int avant = x0 ? N.vu_h[x0 - 1] : VIDE;
        for (int x = x0; x < x0 + BANDE; x++)
        {
            int h = N.vu_h[x];
            if (h != VIDE)
            {
                vue_rect(x, BAS - h, 1, h + 1, K_FILET);
                // Le trait rejoint la colonne d'avant.
                int de = BAS - h, a = avant == VIDE ? de : BAS - avant;
                if (a > de)
                    vue_rect(x, de, 1, a - de, K_BLANC);
                else if (a < de)
                    vue_rect(x, a + 1, 1, de - a, K_BLANC);
                else
                    vue_rect(x, de, 1, 1, K_BLANC);
            }
            avant = h;
            if (N.vu_lache[x])
                vue_tirets(x, 2, 5, K_SECOND);
        }
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "niveau",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
