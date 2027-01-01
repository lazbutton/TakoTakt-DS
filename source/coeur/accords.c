// TakoTakt DS : accords, gammes et degrés.

#include <stdio.h>
#include <string.h>

#include "accords.h"

const char *const NOMS_NOTES[12] =
{
    "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"
};

void texte_note(int note, char *buf)
{
    note = borner(note, 0, 127);
    sprintf(buf, "%s%d", NOMS_NOTES[note % 12], note / 12 - 2);
}

const qualite_t QUALITES[] =
{
    { "",      3, { 0, 4, 7 } },
    { "m",     3, { 0, 3, 7 } },
    { "7",     4, { 0, 4, 7, 10 } },
    { "maj7",  4, { 0, 4, 7, 11 } },
    { "m7",    4, { 0, 3, 7, 10 } },
    { "m7b5",  4, { 0, 3, 6, 10 } },
    { "dim",   3, { 0, 3, 6 } },
    { "dim7",  4, { 0, 3, 6, 9 } },
    { "aug",   3, { 0, 4, 8 } },
    { "sus2",  3, { 0, 2, 7 } },
    { "sus4",  3, { 0, 5, 7 } },
    { "7sus4", 4, { 0, 5, 7, 10 } },
    { "6",     4, { 0, 4, 7, 9 } },
    { "m6",    4, { 0, 3, 7, 9 } },
    { "add9",  4, { 0, 4, 7, 14 } },
    { "madd9", 4, { 0, 3, 7, 14 } },
    { "9",     5, { 0, 4, 7, 10, 14 } },
    { "maj9",  5, { 0, 4, 7, 11, 14 } },
    { "m9",    5, { 0, 3, 7, 10, 14 } },
    { "mMaj7", 4, { 0, 3, 7, 11 } },
    { "5",     2, { 0, 7 } },
    // Celles d'après viennent au bout : un projet garde le rang. Tierce, quinte et septième restent aux rangs 1, 2 et 3
    // (seq_note_basse) ; pas de barre dans un nom, elle annonce la basse. Une 13e se passe de sa neuvième.
    { "m11",   5, { 0, 3, 7, 10, 17 } },
    { "13",    5, { 0, 4, 7, 10, 21 } },
    { "13sus", 5, { 0, 5, 7, 10, 21 } },
    { "7b9",   5, { 0, 4, 7, 10, 13 } },
    { "7#9",   5, { 0, 4, 7, 10, 15 } },
    { "7alt",  5, { 0, 4, 8, 10, 15 } },
    { "maj7#11", 5, { 0, 4, 7, 11, 18 } },
    { "mMaj9", 5, { 0, 3, 7, 11, 14 } },
    { "69",    5, { 0, 4, 7, 9, 14 } },
    { "m69",   5, { 0, 3, 7, 9, 14 } },
};
const int NB_QUALITES = sizeof(QUALITES) / sizeof(QUALITES[0]);

const char *const NOMS_VOICINGS[NB_VOICINGS] = { "Serré", "Drop 2", "Ouvert", "+Basse" };

const char *const NOMS_MODES[NB_MODES] =
{
    "Majeur", "Mineur", "Dorien", "Phrygien", "Lydien", "Mixolyd.", "Min.harm."
};

static const int8_t GAMMES[NB_MODES][7] =
{
    { 0, 2, 4, 5, 7, 9, 11 },
    { 0, 2, 3, 5, 7, 8, 10 },
    { 0, 2, 3, 5, 7, 9, 10 },
    { 0, 1, 3, 5, 7, 8, 10 },
    { 0, 2, 4, 6, 7, 9, 11 },
    { 0, 2, 4, 5, 7, 9, 10 },
    { 0, 2, 3, 5, 7, 8, 11 },
};

static void trier(uint8_t *n, int c)
{
    for (int i = 1; i < c; i++)
    {
        uint8_t x = n[i];
        int j = i - 1;
        while (j >= 0 && n[j] > x)
        {
            n[j + 1] = n[j];
            j--;
        }
        n[j + 1] = x;
    }
}

int accord_notes(const accord_t *a, uint8_t notes[NOTES_ACCORD_MAX])
{
    const qualite_t *q = &QUALITES[borner(a->qualite, 0, NB_QUALITES - 1)];
    int base = 12 * (a->octave + 2) + a->fond;
    int c = q->n;
    int tmp[NOTES_ACCORD_MAX] = { 0 };

    for (int i = 0; i < c; i++)
        tmp[i] = base + q->iv[i];

    // Renversement : la plus grave monte d'une octave, autant de fois.
    int r = borner(a->renv, 0, c - 1);
    for (int k = 0; k < r; k++)
    {
        int bas = 0;
        for (int i = 1; i < c; i++)
            if (tmp[i] < tmp[bas])
                bas = i;
        tmp[bas] += 12;
    }

    // Trier (petit tableau)
    for (int i = 1; i < c; i++)
    {
        int x = tmp[i], j = i - 1;
        while (j >= 0 && tmp[j] > x)
        {
            tmp[j + 1] = tmp[j];
            j--;
        }
        tmp[j + 1] = x;
    }

    switch (a->voicing)
    {
        case 1: // Drop 2 : l'avant-dernière descend d'une octave
            if (c >= 3)
                tmp[c - 2] -= 12;
            break;
        case 2: // Ouvert : une note sur deux monte d'une octave
            for (int i = 1; i < c; i += 2)
                tmp[i] += 12;
            break;
        case 3: // + Basse : la fondamentale doublée une octave sous la plus grave
        {
            int grave = tmp[0];
            for (int i = 1; i < c; i++)
                if (tmp[i] < grave)
                    grave = tmp[i];
            int b = base;
            while (b >= grave)
                b -= 12;
            if (c < NOTES_ACCORD_MAX)
                tmp[c++] = b;
            break;
        }
        default:
            break;
    }

    for (int i = 0; i < c; i++)
        notes[i] = (uint8_t)borner(tmp[i], 0, 127);
    trier(notes, c);
    return c;
}

// Ce que bougent les voix du haut d'un accord à l'autre : chacune compte jusqu'à la plus proche d'avant, en demi-tons.
static int ecart_des_voix(const uint8_t *avant, int na, const uint8_t *n, int c)
{
    int total = 0;
    for (int i = 1; i < c; i++)
    {
        int mieux = 127;
        for (int j = 1; j < na; j++)
        {
            int d = n[i] > avant[j] ? n[i] - avant[j] : avant[j] - n[i];
            if (d < mieux)
                mieux = d;
        }
        total += mieux;
    }
    return total;
}

void accord_lier(const accord_t *avant, accord_t *a)
{
    uint8_t la[NOTES_ACCORD_MAX], n[NOTES_ACCORD_MAX];
    int na = accord_notes(avant, la), mieux = 1 << 20;
    accord_t choix = *a;
    for (int octave = avant->octave - 1; octave <= avant->octave + 1; octave++)
        for (int renv = 0; renv < 4; renv++)
        {
            accord_t x = *a;
            x.voicing = 3;      // « + Basse » : la fondamentale reste dessous
            x.renv = (uint8_t)renv;
            x.octave = (int8_t)borner(octave, 0, 6);
            int c = accord_notes(&x, n);
            if (renv >= QUALITES[borner(x.qualite, 0, NB_QUALITES - 1)].n)
                continue;
            // À égalité, le plus près de l'octave d'avant, puis le premier trouvé.
            int e = ecart_des_voix(la, na, n, c) * 120 / (c - 1) * 4 + (octave != avant->octave);
            if (e < mieux)
            {
                mieux = e;
                choix = x;
            }
        }
    *a = choix;
}

void accord_nom(const accord_t *a, char *buf)
{
    const qualite_t *q = &QUALITES[borner(a->qualite, 0, NB_QUALITES - 1)];
    sprintf(buf, "%s%s", NOMS_NOTES[a->fond % 12], q->nom);

    // Si la note la plus grave (renversement, voicing) n'est pas la
    // fondamentale, elle s'écrit après la barre : « C/E ».
    uint8_t notes[NOTES_ACCORD_MAX];
    accord_notes(a, notes);
    int basse = notes[0] % 12;
    if (basse != a->fond % 12)
    {
        strcat(buf, "/");
        strcat(buf, NOMS_NOTES[basse]);
    }
}

// La qualité dont les intervalles (réduits à l'octave) sont ceux-là.
static int trouver_qualite(const int *iv, int n)
{
    int masque = 0;
    for (int i = 0; i < n; i++)
        masque |= 1 << (((iv[i] % 12) + 12) % 12);
    for (int q = 0; q < NB_QUALITES; q++)
    {
        int m = 0;
        for (int i = 0; i < QUALITES[q].n; i++)
            m |= 1 << (QUALITES[q].iv[i] % 12);
        if (m == masque)
            return q;
    }
    return -1;
}

static void intervalles_degre(int mode, int degre, bool septieme, int *iv, int *n)
{
    const int8_t *g = GAMMES[borner(mode, 0, NB_MODES - 1)];
    degre = borner(degre, 0, 6);
    *n = septieme ? 4 : 3;
    for (int i = 0; i < *n; i++)
    {
        int d = degre + 2 * i;
        int note = g[d % 7] + 12 * (d / 7);
        iv[i] = note - g[degre];
    }
}

void accord_degre(int tonique, int mode, int degre, bool septieme, accord_t *a)
{
    int iv[4], n;
    intervalles_degre(mode, degre, septieme, iv, &n);
    int q = trouver_qualite(iv, n);
    if (q < 0)  // une septième sans nom ici (augmenté majeur 7) : la triade
        q = trouver_qualite(iv, 3);
    if (q < 0)
        q = 0;
    a->fond = (uint8_t)((tonique + GAMMES[borner(mode, 0, NB_MODES - 1)][borner(degre, 0, 6)]) % 12);
    a->qualite = (uint8_t)q;
}

void texte_degre(int mode, int degre, bool septieme, char *buf)
{
    static const char *const ROMAINS[7] = { "I", "II", "III", "IV", "V", "VI", "VII" };
    static const char *const MINUS[7] = { "i", "ii", "iii", "iv", "v", "vi", "vii" };
    int iv[4], n;
    intervalles_degre(mode, degre, septieme, iv, &n);
    int tierce = iv[1], quinte = iv[2];
    strcpy(buf, tierce == 3 ? MINUS[borner(degre, 0, 6)] : ROMAINS[borner(degre, 0, 6)]);
    if (tierce == 3 && quinte == 6)
        strcat(buf, "°");
    else if (tierce == 4 && quinte == 8)
        strcat(buf, "+");
    if (septieme)
        strcat(buf, iv[3] == 11 ? "maj7" : "7");
}

int accord_reconnaitre(const uint8_t *notes, int n, accord_t *a)
{
    if (n < 2)
        return 0;
    int grave = notes[0];
    for (int i = 1; i < n; i++)
        if (notes[i] < grave)
            grave = notes[i];

    // Les classes de hauteur présentes, la basse d'abord.
    int classes[12], nc = 0;
    classes[nc++] = grave % 12;
    for (int i = 0; i < n; i++)
    {
        int c = notes[i] % 12, deja = 0;
        for (int j = 0; j < nc; j++)
            deja |= classes[j] == c;
        if (!deja)
            classes[nc++] = c;
    }
    if (nc < 2)
        return 0;

    for (int k = 0; k < nc; k++)
    {
        int racine = classes[k];
        int iv[12];
        for (int j = 0; j < nc; j++)
            iv[j] = (classes[j] - racine + 12) % 12;
        int q = trouver_qualite(iv, nc);
        if (q < 0)
            continue;

        // Le renversement : le rang de la basse parmi les notes de l'accord.
        const qualite_t *qu = &QUALITES[q];
        int ib = (grave % 12 - racine + 12) % 12;
        int renv = 0;
        for (int i = 0; i < qu->n; i++)
            if (qu->iv[i] % 12 == ib)
                renv = i;
        if (renv > 3)
            renv = 0;

        a->fond = (uint8_t)racine;
        a->qualite = (uint8_t)q;
        a->renv = (uint8_t)renv;
        // L'octave de la fondamentale, dans les bornes d'un accord (0 à 6) :
        // un accord joué tout en bas ou tout en haut du clavier est ramené.
        a->octave = (int8_t)borner((grave - ib) / 12 - 2, 0, 6);
        return 1;
    }
    return 0;
}

bool gamme_contient(int note, int tonique, int mode)
{
    const int8_t *g = GAMMES[borner(mode, 0, NB_MODES - 1)];
    int c = ((note - tonique) % 12 + 12) % 12;
    for (int i = 0; i < 7; i++)
        if (g[i] == c)
            return true;
    return false;
}

int gamme_proche(int note, int tonique, int mode, int sens)
{
    for (int d = 0; d < 12; d++)
    {
        int n = note + (sens >= 0 ? d : -d);
        if (n >= 0 && n <= 127 && gamme_contient(n, tonique, mode))
            return n;
    }
    return note;
}
