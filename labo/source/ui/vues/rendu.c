// TakoTakt Lab : la vue « rendu » de l'écran du haut (fiche L13).
//
// Le sample d'une zone en 120 traits : sa tête, puis la boucle. Pendant le
// calcul, ce qui est fait de la zone en cours. Fini : la zone de la note la
// plus grave qui joue (sinon celle du milieu), lue dans le sample par tranches.
// Avant : ce que l'enveloppe du son laisse attendre, en gris.

#include <stdio.h>
#include <string.h>

#include "moteur/rendu_sample.h"
#include "ui/vues/mesure.h"

#define MILIEU 44
#define DEMI 36
#define PAS 2
#define TRAITS (VUE_COLONNES / PAS)
#define BANDE 24
#define TRAITS_IMAGE 6          // lus à chaque image, une fois le sample fini
#define LUS_MAX 512             // trames lues par trait : au-delà, une sur plusieurs

static struct
{
    uint8_t v[TRAITS];          // la demi-hauteur de chaque trait
    couleur_t couleur;
    int tete;                   // la colonne où finit la tête, −1 : ni tête ni boucle
    char titre[32], droite[40];
    int images;
    // L'onde attendue
    uint8_t enveloppe[TRAITS];
    uint32_t patch;
    int blocs;
    // La lecture du sample fini
    const sample_t *smp;
    uint32_t octets;
    int zone, lus;
    uint16_t cretes[TRAITS];
} V;

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
    V.tete = -1;
    V.couleur = K_MARQUE;
    V.images = VUE_CADENCE - 1;
}

static void nommer(const char *quoi, int note)
{
    char nom[8];
    texte_note(note, nom);
    snprintf(V.titre, sizeof(V.titre), "%s · ZONE %s", quoi, nom);
}

// « 1.0 S + 4.0 S », et la place de la tête.
static void durees(int tete_ms, int boucle_ms)
{
    int t = (tete_ms + 50) / 100, b = (boucle_ms + 50) / 100;
    if (boucle_ms <= 0)
    {
        snprintf(V.droite, sizeof(V.droite), "%d.%d S", t / 10, t % 10);
        V.tete = -1;
        return;
    }
    snprintf(V.droite, sizeof(V.droite), "%d.%d S + %d.%d S", t / 10, t % 10, b / 10, b % 10);
    V.tete = tete_ms * VUE_COLONNES / (tete_ms + boucle_ms);
}

static void estimer(int faits)
{
    const son_t *s = son();
    int tete = loi_tete_ms(son_lire(s, R_EXPORT_HEAD)), boucle = loi_boucle_ms(son_lire(s, R_EXPORT_LOOP));
    durees(tete, boucle);
    // Des milliers de blocs : seulement quand le patch ou les durées changent.
    int blocs = (int)(TRAMES_MS(tete + boucle) / BLOC);
    if (mesure_patch_change(&V.patch) || blocs != V.blocs)
    {
        V.blocs = blocs;
        enveloppe_au_repos(V.enveloppe, TRAITS, ((uint32_t)blocs << 16) / TRAITS, blocs + 1);
    }
    for (int i = 0; i < TRAITS; i++)
        V.v[i] = i < faits ? (uint8_t)(1 + V.enveloppe[i] * (DEMI - 1) / 255) : 0;
}

// Une tranche de lecture ; faux quand tout est lu.
static bool lire(const sample_t *smp)
{
    const sample_zone_t *z = &smp->zones[V.zone];
    uint32_t n = z->tete + z->boucle;
    for (int k = 0; k < TRAITS_IMAGE && V.lus < TRAITS; k++, V.lus++)
    {
        uint32_t de = (uint32_t)((uint64_t)n * (unsigned)V.lus / TRAITS);
        uint32_t a = (uint32_t)((uint64_t)n * (unsigned)(V.lus + 1) / TRAITS);
        uint32_t pas = (a - de) / LUS_MAX + 1;
        int crete = 0;
        const int16_t *e = z->ech;
        for (uint32_t i = de; i < a; i += pas)
            for (unsigned c = 0; c < smp->canaux; c++)
            {
                int v = e[i * smp->canaux + c];
                v = v < 0 ? -v : v;
                crete = v > crete ? v : crete;
            }
        V.cretes[V.lus] = (uint16_t)crete;
    }
    return V.lus < TRAITS;
}

static int zone_montree(const sample_t *smp)
{
    int note = mesure_note();
    if (note < 0)
        return V.smp == smp ? V.zone : (smp->nb_zones - 1) / 2;
    for (int i = 0; i < smp->nb_zones; i++)
        if (note <= smp->zones[i].derniere)
            return i;
    return smp->nb_zones - 1;
}

static void tache(void)
{
    const rendu_t *r = rendu();
    const sample_t *smp = rendu_sample();
    if (smp && smp->nb_zones)
    {
        int zone = zone_montree(smp);
        if (smp != V.smp || r->octets != V.octets || zone != V.zone)
        {
            V.smp = smp;
            V.octets = r->octets;
            V.zone = zone;
            V.lus = 0;
        }
        lire(smp);
    }
    else
    {
        V.smp = NULL;
    }
    if (++V.images < VUE_CADENCE)
        return;
    V.images = 0;
    if (V.smp)
    {
        const sample_zone_t *z = &smp->zones[V.zone];
        nommer("THE SAMPLE", z->racine);
        durees((int)((uint64_t)z->tete * 1000u / smp->frequence), (int)((uint64_t)z->boucle * 1000u / smp->frequence));
        int crete = 1;
        for (int i = 0; i < V.lus; i++)
            crete = V.cretes[i] > crete ? V.cretes[i] : crete;
        for (int i = 0; i < TRAITS; i++)
            V.v[i] = i < V.lus ? (uint8_t)(1 + V.cretes[i] * (DEMI - 1) / crete) : 0;
        V.couleur = K_TEXTE;
        return;
    }
    if (r->etat == RENDU_EN_COURS)
    {
        int faits = (r->pour_mille * r->nb_zones - r->zone * 1000) * TRAITS / 1000;
        estimer(borner(faits, 0, TRAITS));
#ifdef RENDU_BARRES
        // L'onde vraie de la zone en cours, si le rendu la donne.
        const uint8_t *b = rendu_barres();
        for (int i = 0; i < TRAITS && b; i++)
        {
            int v = b[i * RENDU_BARRES / TRAITS];
            V.v[i] = v ? (uint8_t)(1 + v * (DEMI - 1) / 255) : 0;
        }
#endif
        nommer("RENDER", r->note);
        V.couleur = K_TEXTE;
        return;
    }
    estimer(TRAITS);
    V.couleur = K_MARQUE;
    strcpy(V.titre, "NOT RENDERED YET");
    if (son_forme(son()) == FORME_PATCH)
    {
        // Rien à rendre : une note tenue, sans tête ni boucle.
        strcpy(V.titre, "A PATCH · NOTHING TO RENDER");
        V.droite[0] = 0;
        V.tete = -1;
    }
}

static void dessiner(void)
{
    vue_titre(V.titre, V.droite);
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = sig(sig(23, V.couleur), (uint32_t)(V.tete + 1));
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
            g = sig(g, V.v[i]);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
            if (V.v[i])
                vue_rect(i * PAS, MILIEU - V.v[i], 1, 2 * V.v[i] + 1, V.couleur);
        if (V.tete >= 0)
        {
            vue_tirets(V.tete, 2, 4, K_BLANC);
            vue_tirets(VUE_COLONNES - 1, 2, 4, K_BLANC);
            if (V.tete >= 34)
                k_texte(VUE_X + 4, 114, F_CAP, K_SECOND, "HEAD");
            k_texte(VUE_X + V.tete + 4, 114, F_CAP, K_SECOND, "LOOP");
        }
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "rendu",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
