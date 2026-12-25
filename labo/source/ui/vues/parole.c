// TakoTakt Lab : la vue « parole » de l'écran du haut (fiche T18) : la phrase d'un TALK,
// ses syllabes et leur note. Planches : Talk-Page, Talk-Keys, Export-Talk.
//
// En tirets, l'intonation de la prise ; en blanc, la note qu'on donne à chaque syllabe :
// celle de FLATTEN, ou, dans PLAY, celle de la touche qui l'a chantée. Ce qu'elle montre se
// relève quinze fois par seconde, et ne se redessine que s'il change.

#include <stdio.h>
#include <string.h>

#include "modele/prise.h"
#include "modele/prise_cuite.h"
#include "moteur/jeu.h"
#include "ui/vues/mesure.h"
#include "ui/vues/parole.h"

enum { DEHORS, DEDANS, A_COTE, CHOISIE };

// ---------------------------------------------------------------------------
// Ce qu'il y a à montrer

static int colonne(uint32_t trame, uint32_t nb)
{
    const int x = (int)(((uint64_t)trame * PAROLE_L + nb / 2) / nb);
    return x < PAROLE_L ? x : PAROLE_L - 1;
}

// Une hauteur, en centièmes autour de la note de la phrase : 50 au milieu.
static uint8_t hauteur(int cents, int etendue)
{
    return (uint8_t)borner(50 + cents * 50 / etendue, 0, 100);
}

// Entre deux passages où la voix sonne, une droite ; avant le premier et après le dernier,
// rien. (En place : par colonne.)
static void relier(uint8_t *v)
{
    int avant = -1;
    for (int x = 0; x < PAROLE_L; x++)
    {
        if (v[x] == PAROLE_RIEN)
            continue;
        for (int i = avant + 1; avant >= 0 && i < x; i++)
            v[i] = (uint8_t)(v[avant] + ((int)v[x] - v[avant]) * (i - avant) / (x - avant));
        avant = x;
    }
}

static uint32_t signer(const parole_dessin_t *d)
{
    uint32_t h = sig(sig(1, (uint32_t)d->nb), (uint32_t)d->choisie);
    const uint8_t *o = (const uint8_t *)d->coupe;
    for (size_t i = 0; i < offsetof(parole_dessin_t, signature) - offsetof(parole_dessin_t, coupe); i++)
        h = (h ^ o[i]) * 16777619u;
    return h;
}

void parole_relever(parole_dessin_t *d, bool jouees)
{
    memset(d, 0, sizeof(*d));
    memset(d->origine, PAROLE_RIEN, sizeof(d->origine));
    memset(d->donnee, PAROLE_RIEN, sizeof(d->donnee));
    uint32_t nb;
    const parole_t *p = parole_lire();
    if (!prise_gardee(&nb) || !prise_de(son()) || !p->nb)
    {
        d->signature = signer(d);
        return;
    }
    memcpy(d->traits, prise_traits(), sizeof(d->traits));
    _Static_assert(PAROLE_TRAITS == PRISE_TRAITS, "un trait tous les deux pixels");
    d->nb = p->nb;
    const bool envers = p->nb > 1 && p->s[1].debut < p->s[0].debut;
    d->choisie = jouees && jeu_talk_sonne() ? jeu_talk_dite() + 1 : 0;
    const uint32_t debut = p->s[envers ? p->nb - 1 : 0].debut;
    for (int i = 0; i < PAROLE_TRAITS; i++)
    {
        const uint32_t milieu = (uint32_t)((uint64_t)nb * (unsigned)(2 * i + 1) / PAROLE_L);
        const syllabe_t *y = d->choisie ? &p->s[d->choisie - 1] : NULL;
        d->teinte[i] = milieu < debut || milieu >= p->fin ? DEHORS : !y ? DEDANS : milieu >= y->debut && milieu < y->fin ? CHOISIE : A_COTE;
    }

    // De quoi tenir l'intonation entière : une demi-octave de chaque côté, ou plus. Dans PLAY,
    // une octave pour les notes jouées.
    int etendue = 600;
    for (int i = 0; i < PAROLE_POINTS; i++)
        if (p->origine[i] != PAROLE_SANS_VOIX)
        {
            const int v = p->origine[i] < 0 ? -p->origine[i] : p->origine[i];
            etendue = v > etendue ? v : etendue;
        }
    for (int k = 0; k < d->nb; k++)
    {
        const int i = envers ? d->nb - 1 - k : k;
        const syllabe_t *y = &p->s[i];
        d->coupe[k] = (uint8_t)colonne(y->debut, nb);
        d->numero[k] = (uint8_t)(i + 1);
    }
    const int de = colonne(debut, nb), a = colonne(p->fin, nb);
    for (int x = de; p->trames && x <= a; x++)
    {
        const uint32_t trame = (uint32_t)((uint64_t)nb * (unsigned)(2 * x + 1) / (2 * PAROLE_L));
        if (trame < p->debut || trame >= p->fin)
            continue;
        const int q = (int)((uint64_t)(trame - p->debut) * PAROLE_POINTS / (p->fin - p->debut));
        if (p->origine[q] == PAROLE_SANS_VOIX)
            continue;
        d->origine[x] = hauteur(p->origine[q], etendue);
        d->donnee[x] = hauteur(p->donnee[q], etendue);
    }
    relier(d->origine);
    // La note donnée : d'une syllabe à l'autre, un blanc.
    uint8_t donnee[PAROLE_L];
    memcpy(donnee, d->donnee, sizeof(donnee));
    relier(donnee);
    memset(d->donnee, PAROLE_RIEN, sizeof(d->donnee));
    for (int k = 0; p->trames && k < d->nb; k++)
    {
        const int fin = (k + 1 < d->nb ? d->coupe[k + 1] : a) - 4, note = jouees ? jeu_talk_note_de(d->numero[k] - 1) : -1;
        // Sans voix dans cette syllabe, à la note de la phrase.
        uint8_t tenue = 50;
        for (int x = d->coupe[k] + 3; x <= fin; x++)
        {
            if (jouees)
            {
                d->donnee[x] = note < 0 ? PAROLE_RIEN : hauteur(100 * (note - p->note), 1200);
                continue;
            }
            tenue = donnee[x] != PAROLE_RIEN ? donnee[x] : tenue;
            d->donnee[x] = tenue;
        }
    }
    d->signature = signer(d);
}

void parole_compte(char *texte, int taille, int nb)
{
    snprintf(texte, (size_t)taille, "%d SYLLABLE%s", nb, nb > 1 ? "S" : "");
}

void parole_duree(char texte[20])
{
    const parole_t *p = parole_lire();
    const uint32_t dix = ((p->fin - p->debut) * 10u + prise_freq() / 2) / prise_freq() % 10000u;
    texte[0] = 0;
    if (p->nb)
        snprintf(texte, 20, "%u.%u S · %s K", (unsigned)(dix / 10), (unsigned)(dix % 10), prise_freq() > 24000 ? "32" : "16");
}

// ---------------------------------------------------------------------------
// Le dessin

static int ligne_de(const parole_place_t *p, int v)
{
    return p->y + p->ton_y + (p->ton_h * (100 - v) + 50) / 100;
}

void parole_tracer(const parole_dessin_t *d, const parole_place_t *p, int x0, int x1)
{
    static const couleur_t TEINTES[] = { [DEHORS] = K_MARQUE, [DEDANS] = K_TEXTE, [A_COTE] = K_SECOND, [CHOISIE] = K_BLANC };
    d_rect(p->x + x0, p->y + p->axe, x1 - x0, 1, K_FILET);
    for (int i = x0 / 2; d->nb && i < (x1 + 1) / 2; i++)
    {
        const int h = (d->traits[i] * p->demi + 127) / 255;
        d_rect(p->x + 2 * i, p->y + p->axe - h, 1, 2 * h + 1, TEINTES[d->teinte[i]]);
    }
    for (int k = 0; k < d->nb; k++)
    {
        const int x = d->coupe[k] > 0 ? d->coupe[k] - 1 : 0;
        if (x >= x0 && x < x1)
            k_tirets(p->x + x, p->y + p->coupe_y, p->x + x, p->y + p->haut - 1, 2, 4, K_MARQUE);
    }
    for (int x = x0; x < x1; x++)
    {
        if (d->origine[x] == PAROLE_RIEN || x % 4 >= 2)
            continue;
        // D'une colonne à la suivante, sans trou quand la voix monte vite.
        const int y = ligne_de(p, d->origine[x]);
        const int y2 = x + 1 < PAROLE_L && d->origine[x + 1] != PAROLE_RIEN ? ligne_de(p, d->origine[x + 1]) : y;
        const int l = y2 > y + 1 ? y2 - y : y > y2 + 1 ? y - y2 : 1;
        d_rect(p->x + x, y2 < y - 1 ? y2 + 1 : y, 1, l, K_SECOND);
    }
    for (int x = x0; x < x1; x++)
        if (d->donnee[x] != PAROLE_RIEN)
            d_rect(p->x + x, ligne_de(p, d->donnee[x]), 1, 2, K_BLANC);
}

void parole_numeros(const parole_dessin_t *d, int x, int y, int ecart)
{
    for (int k = 0; k < d->nb; k++)
    {
        char t[4];
        snprintf(t, sizeof(t), "%d", d->numero[k] % 100);
        const int la = d->coupe[k] + ecart, l = k_largeur(F_CAP, t), fin = k + 1 < d->nb ? d->coupe[k + 1] + ecart - 3 : PAROLE_L;
        if (la + l <= fin)
            k_texte(x + la, y, F_CAP, K_SECOND, t);
    }
}

// ---------------------------------------------------------------------------
// La vue

#define NUMEROS_Y 113

static struct
{
    parole_dessin_t d;
    bool jeu;
    int images;
    char titre[48], droite[20];
} V;

static void relever(void)
{
    V.jeu = page()->lieu == LIEU_PLAY;
    parole_relever(&V.d, V.jeu);
    const int k = V.d.choisie, note = k ? jeu_talk_note_de(k - 1) : -1;
    if (!V.d.nb)
    {
        strcpy(V.titre, "THE PHRASE");
        V.droite[0] = 0;
    }
    else if (k)
    {
        snprintf(V.titre, sizeof(V.titre), "THE PHRASE · SYLLABLE %d OF %d", k % 100, V.d.nb % 100);
        V.droite[0] = 0;
        if (note >= 0)
            texte_note(note, V.droite);
    }
    else
    {
        char compte[24];
        parole_compte(compte, sizeof(compte), V.d.nb % 100);
        snprintf(V.titre, sizeof(V.titre), "THE PHRASE · %s", compte);
        parole_duree(V.droite);
    }
}

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
    V.images = VUE_CADENCE - 1;
}

static void tache(void)
{
    if (++V.images < VUE_CADENCE)
        return;
    V.images = 0;
    relever();
}

static void dessiner(void)
{
    // (La planche : l'onde de 30 à 76, l'intonation de 3 à 25.)
    static const parole_place_t PLACE = { VUE_X, VUE_DESSIN_Y, 0, VUE_DESSIN_H, 53, 23, 3, 22 };
    vue_titre(V.titre, V.droite);
    for (int b = 0; b < VUE_COLONNES / VUE_BANDE; b++)
    {
        if (!vue_bande(b, sig(sig(V.d.signature, (uint32_t)V.jeu), (uint32_t)b), b * VUE_BANDE, (b + 1) * VUE_BANDE, NULL))
            continue;
        parole_tracer(&V.d, &PLACE, b * VUE_BANDE, (b + 1) * VUE_BANDE);
        // Dans PLAY, les syllabes ont leur bouton : pas de numéros (la planche).
        if (!V.jeu)
            parole_numeros(&V.d, VUE_X, NUMEROS_Y, 3);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "parole",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
