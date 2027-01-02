// TakoTakt Lab : les phrases de plus de PLAY (voir phrase_plus.h).

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/sequenceur.h"
#include "ds/carte.h"
#include "modele/phrase_plus.h"

#define TICS_IMPULSION (TICS_NOIRE / PHRASE_NOIRE)
#define IMPULSIONS_PAS (PHRASE_NOIRE / 4)
_Static_assert(TICS_NOIRE % PHRASE_NOIRE == 0 && PHRASE_MESURE * TICS_IMPULSION == TICS_MESURE,
               "une impulsion de phrase.h fait un nombre entier de tics");

// ---------------------------------------------------------------------------
// YOURS

static struct
{
    joueur_t j;
    int etat;               // YOURS_…
    uint32_t origine;       // le tic où commence ce tour de la phrase
    uint32_t base;          // celui où a commencé la prise
    bool prise;             // « base » est celle de cette lecture
    uint32_t clic;          // le tic du prochain clic
    int temps;              // son rang, en noires depuis la première mesure (négatif : avant)
} Y;

// Une place calée sur la grille : x / 24 et x / 48, sans division (elle repasse sur
// chaque note à chaque bloc) ; juste jusqu'à 4 mesures.
static int caler(int x, int grille)
{
    if (grille == GRILLE_16)
        return ((x + 12) * 2731 >> 16) * 24;
    if (grille == GRILLE_8)
        return ((x + 24) * 2731 >> 17) * 48;
    return x;
}

static uint8_t mesures_justes(int m)
{
    return m <= 1 ? 1 : (m == 2 ? 2 : 4);
}

static int prise_longueur(const phrase_yours_t *y)
{
    return borner(y->mesures, 1, 4) * PHRASE_MESURE;
}

int yours_longueur(const yours_t *r, const phrase_yours_t *y)
{
    int m = borner(r->mesures, 1, 4);
    if (y->nb && y->mesures && y->mesures < m)
        m = y->mesures;                 // BARS plus long : la phrase se répète
    return m * PHRASE_MESURE;
}

void yours_effacer(phrase_yours_t *y)
{
    memset(y, 0, sizeof(*y));
}

void yours_valider(phrase_yours_t *y)
{
    if (y->nb > YOURS_NOTES)
        y->nb = YOURS_NOTES;
    if (!y->nb)
    {
        yours_effacer(y);
        return;
    }
    y->mesures = mesures_justes(y->mesures);
    int l = prise_longueur(y);
    for (int i = 0; i < y->nb; i++)
    {
        yours_note_t *n = &y->notes[i];
        n->debut = (uint16_t)borner(n->debut, 0, l - 1);
        n->duree = (uint16_t)borner(n->duree, 1, l);
        n->note = (uint8_t)borner(n->note, 0, 127);
        n->velocite = (uint8_t)borner(n->velocite, 1, 127);
    }
}

// Fermer une note tenue, à cette place de la prise. Elle s'arrête au bout de la
// phrase, sauf si GRID la cale sur le premier temps du tour suivant : elle y dure ce
// qu'elle a duré.
static void note_fermer(const yours_t *r, const phrase_yours_t *y, yours_note_t *n, int place)
{
    int l = prise_longueur(y);
    int plus = r && caler(n->debut, r->grille) >= l ? l : l - n->debut;
    n->duree = (uint16_t)borner(place - n->debut, 1, plus);
}

void yours_lancer(void)
{
    joueur_lancer(&Y.j, true);
    Y.etat = YOURS_JOUE;
    Y.origine = 0;
    Y.prise = false;
}

void yours_armer(void)
{
    joueur_lancer(&Y.j, true);
    Y.etat = YOURS_ARMEE;
    Y.prise = false;
    Y.clic = 0;
    Y.temps = 0;
}

int yours_arreter(phrase_yours_t *y, a_jouer_t notes[A_JOUER_MAX])
{
    if (Y.j.joue && Y.prise && y)
        for (int i = 0; i < y->nb; i++)
            if (!y->notes[i].duree)
                note_fermer(NULL, y, &y->notes[i], (int32_t)(Y.j.tic - Y.base) / (int32_t)TICS_IMPULSION);
    Y.etat = YOURS_ARRET;
    Y.prise = false;
    return joueur_arreter(&Y.j, notes);
}

bool yours_joue(void)
{
    return Y.j.joue;
}

int yours_etat(void)
{
    return Y.j.joue ? Y.etat : YOURS_ARRET;
}

int yours_place(void)
{
    if (!Y.j.joue || Y.etat == YOURS_ARMEE)
        return -1;
    int32_t t = (int32_t)(Y.j.tic - (Y.etat == YOURS_PRISE ? Y.base : Y.origine));
    return t < 0 ? 0 : t / (int32_t)TICS_IMPULSION;
}

// Le tic qu'on entendait.
static uint32_t entendu(const yours_t *r, int retard)
{
    return Y.j.tic - joueur_tics((uint32_t)borner(retard, 0, 8192), r->tempo);
}

bool yours_poser(const yours_t *r, phrase_yours_t *y, int note, int velocite, int retard)
{
    if (!Y.j.joue || note < 0 || note > 127)
        return false;
    uint32_t t = entendu(r, retard);
    if (Y.etat == YOURS_ARMEE)
    {
        yours_effacer(y);
        y->mesures = mesures_justes(r->mesures);
        Y.etat = YOURS_PRISE;
        Y.prise = true;
        if (r->clic)
        {
            // Le temps du clic le plus proche.
            int32_t d = (int32_t)(t - Y.clic) + (int32_t)TICS_NOIRE / 2;
            int32_t m = d >= 0 ? d / (int32_t)TICS_NOIRE : -(((int32_t)TICS_NOIRE - 1 - d) / (int32_t)TICS_NOIRE);
            Y.base = Y.clic + (uint32_t)(m * (int32_t)TICS_NOIRE);
            Y.temps = -m;
        }
        else
        {
            Y.base = Y.clic = t;
            Y.temps = 0;
            while ((int32_t)(Y.clic - Y.j.tic) < 0)
            {
                Y.clic += TICS_NOIRE;
                Y.temps++;
            }
        }
    }
    if (!Y.prise || y->nb >= YOURS_NOTES)
        return false;
    int32_t place = (int32_t)(t - Y.base) / (int32_t)TICS_IMPULSION;
    if (place >= prise_longueur(y))
        return false;                   // la prise est finie, et le retard passé
    y->notes[y->nb++] = (yours_note_t){ (uint16_t)(place < 0 ? 0 : place), 0, (uint8_t)note,
                                        (uint8_t)borner(velocite, 1, 127) };
    return true;
}

void yours_lever(const yours_t *r, phrase_yours_t *y, int note, int retard)
{
    if (!Y.j.joue || !Y.prise)
        return;
    int place = (int32_t)(entendu(r, retard) - Y.base) / (int32_t)TICS_IMPULSION;
    for (int i = 0; i < y->nb; i++)
        if (y->notes[i].note == note && !y->notes[i].duree)
            note_fermer(r, y, &y->notes[i], place);
}

int yours_bloc(const yours_t *r, phrase_yours_t *y, a_jouer_t notes[A_JOUER_MAX])
{
    if (!Y.j.joue)
        return 0;
    joueur_ouvrir(&Y.j, r->tempo);
    uint32_t de = Y.j.de, apres = de + Y.j.nb;

    // La fin de la prise : la phrase commence à tourner à ce tic même.
    bool finit = false;
    uint32_t fin = 0;
    if (Y.etat == YOURS_PRISE)
    {
        fin = Y.base + (uint32_t)prise_longueur(y) * TICS_IMPULSION;
        finit = (int32_t)(fin - apres) < 0;
    }
    if (Y.etat != YOURS_JOUE)
        for (; (int32_t)(Y.clic - apres) < 0; Y.clic += TICS_NOIRE, Y.temps++)
            if (r->clic && (int32_t)(Y.clic - de) >= 0 && !(finit && (int32_t)(Y.clic - fin) >= 0))
                joueur_clic(&Y.j, Y.clic, (Y.temps & 3) == 0);
    if (finit)
    {
        int l = prise_longueur(y);
        for (int i = 0; i < y->nb; i++)
            if (!y->notes[i].duree && caler(y->notes[i].debut, r->grille) < l)
                note_fermer(r, y, &y->notes[i], l);
        Y.etat = YOURS_JOUE;
        Y.origine = fin;
    }

    if (Y.etat == YOURS_JOUE)
    {
        int l = yours_longueur(r, y);
        uint32_t tour = (uint32_t)l * TICS_IMPULSION;
        while ((int32_t)(de - Y.origine) >= (int32_t)tour)
            Y.origine += tour;
        uint32_t longueur = (uint32_t)borner(r->longueur, 10, 100);
        for (int i = 0; i < y->nb; i++)
        {
            const yours_note_t *n = &y->notes[i];
            if (!n->duree || n->debut >= l)
                continue;
            int place = caler(n->debut, r->grille);
            uint32_t t = Y.origine + (uint32_t)(place >= l ? place - l : place) * TICS_IMPULSION;
            if ((int32_t)(t - de) < 0)
                t += tour;
            if ((int32_t)(t - apres) < 0)       // en tics, une impulsion en vaut 100 : autant que de %
                joueur_note(&Y.j, t, n->note, n->velocite, n->duree * longueur * TICS_IMPULSION / 100);
        }
    }
    return joueur_fermer(&Y.j, notes);
}

int yours_notes(const yours_t *r, const phrase_yours_t *y, phrase_note_t *notes, int max)
{
    int k = 0, l = Y.etat == YOURS_PRISE ? prise_longueur(y) : yours_longueur(r, y), ici = yours_place();
    for (int i = 0; i < y->nb && k < max; i++)
    {
        const yours_note_t *n = &y->notes[i];
        if (n->debut >= l)
            continue;
        int de = caler(n->debut, r->grille);
        if (de >= l)
            de -= l;
        int d = n->duree ? n->duree * borner(r->longueur, 10, 100) / 100 : ici - de;
        int a = de + (d < 1 ? 1 : d);
        notes[k++] = (phrase_note_t){ (int16_t)de, (int16_t)(a > l ? l : a), n->note };
    }
    return k;
}

// ---------------------------------------------------------------------------
// TRACK

void track_prendre(track_t *t, const projet_t *p, int piste)
{
    memset(t, 0, sizeof(*t));
    if (piste < 0 || piste >= NB_PISTES)
        return;
    const piste_t *pi = &p->pistes[piste];
    memcpy(t->projet, p->nom, sizeof(t->projet));
    t->projet[NOM_MAX - 1] = 0;
    t->piste = (uint8_t)piste;
    t->longueur = (uint8_t)borner(pi->longueur, 1, PAS_MAX);
    t->octave = pi->octave;
    t->mode = pi->mode;
    t->etendue = (uint8_t)borner(pi->etendue, 1, 3);
    t->swing = p->swing;
    t->tempo = p->tempo;
    // Les accords de la scène d'où part le morceau : ce qu'on y entend d'abord.
    const int g = projet_progression(p, p->scene);
    t->nb_accords = (uint8_t)borner(*projet_nb_accords(p, g), 1, NB_ACCORDS);
    memcpy(t->accords, projet_accords(p, g), sizeof(t->accords));
    memcpy(t->pas, pi->pas, sizeof(t->pas));
}

bool track_ouvrir(track_t *t, const track_source_t *s)
{
    memset(t, 0, sizeof(*t));
    char fichier[FICHIER_MAX];
    memcpy(fichier, s->fichier, sizeof(fichier));
    fichier[FICHIER_MAX - 1] = 0;
    if (!fichier[0] || s->piste >= NB_PISTES)
        return false;
    projet_t *p = malloc(sizeof(*p));       // 4 Ko, le temps de lire
    bool lu = p && carte_projet(fichier, p);
    if (lu)
        track_prendre(t, p, s->piste);
    free(p);
    return lu;
}

bool track_vide(const track_t *t)
{
    for (int i = 0; i < t->longueur; i++)
        if (t->pas[i].on)
            return false;
    return true;
}

// La progression, en pas.
static int progression(const track_t *t)
{
    int n = 0;
    for (int i = 0; i < t->nb_accords; i++)
        n += t->accords[i].duree * 4;
    return n;
}

int track_cycle(const track_t *t)
{
    int l = t->longueur ? t->longueur : 1, n = progression(t);
    if (t->piste == PISTE_MELODIE || !n)
        return l;                           // elle ne suit pas les accords
    int a = l, b = n;
    while (b)
    {
        int r = a % b;
        a = b;
        b = r;
    }
    return l / a * n;
}

// L'accord du pas k, et depuis combien de pas il sonne.
static const accord_t *accord_du_pas(const track_t *t, uint32_t k, int *depuis)
{
    int n = progression(t);
    int pos = n ? (int)(k % (uint32_t)n) : 0;
    for (int i = 0; i < t->nb_accords; i++)
    {
        int d = t->accords[i].duree * 4;
        if (pos < d)
        {
            *depuis = pos;
            return &t->accords[i];
        }
        pos -= d;
    }
    *depuis = 0;
    return &t->accords[0];
}

// Les notes d'un pas (jouer_pas de sequenceur.c). « rang » : pour l'arpège, les pas
// joués depuis le début de l'accord ; « hasard » : NULL, le sens Hasard monte.
static int notes_du_pas(const track_t *t, int i, const accord_t *a, int rang, int octaves, uint32_t *hasard,
                        int notes[NOTES_ACCORD_MAX])
{
    int oct = (t->octave + octaves) * 12, n = 1;
    uint8_t acc[NOTES_ACCORD_MAX];
    switch (t->piste)
    {
        case PISTE_ACCORDS:
            n = accord_notes(a, acc);
            for (int k = 0; k < n; k++)
                notes[k] = acc[k] + oct;
            break;
        case PISTE_BASSE:
            notes[0] = seq_note_basse(a, t->pas[i].val, t->octave + octaves);
            break;
        case PISTE_ARPEGE:
        {
            // Les notes de l'accord sur « etendue » octaves, de la plus grave.
            int liste[NOTES_ACCORD_MAX * 3], m = 0, c = accord_notes(a, acc);
            for (int e = 0; e < t->etendue; e++)
                for (int k = 0; k < c; k++)
                {
                    int x = acc[k] + 12 * e + oct, j = m++;
                    for (; j > 0 && liste[j - 1] > x; j--)
                        liste[j] = liste[j - 1];
                    liste[j] = x;
                }
            int p = rang % m;
            if (t->mode == ARP_BAS)
                p = m - 1 - p;
            else if (t->mode == ARP_HAUT_BAS && m > 1)
            {
                p = rang % (2 * m - 2);
                p = p < m ? p : 2 * m - 2 - p;
            }
            else if (t->mode == ARP_HASARD && hasard)
                p = (int)(hasard_suivant(hasard) % (uint32_t)m);
            notes[0] = liste[p];
            break;
        }
        default:
            notes[0] = t->pas[i].val + oct;
            break;
    }
    for (int k = 0; k < n; k++)
        notes[k] = borner(notes[k], 0, 127);
    return n;
}

#define TICS_24 (TICS_PAS / TICKS_PAS)      // une impulsion du séquenceur
#define ATTENTE_MAX 24                      // l'égrenage s'étale sur deux pas et demi au plus

static struct
{
    joueur_t j;
    uint32_t debut;         // le tic où commence le pas suivant, avant le swing
    uint32_t k;             // son rang depuis le départ
    int ici;
    int rang;               // de l'arpège
    uint32_t hasard;
    int nb;                 // les notes égrenées qui attendent
    struct { uint32_t tic, duree; uint8_t note, velocite; } attente[ATTENTE_MAX];
} T = { .ici = -1, .hasard = 0x7A4B0D51u };

void track_lancer(void)
{
    joueur_lancer(&T.j, false);
    T.debut = T.k = 0;
    T.ici = -1;
    T.rang = T.nb = 0;
}

int track_arreter(a_jouer_t notes[A_JOUER_MAX])
{
    T.ici = -1;
    T.nb = 0;
    return joueur_arreter(&T.j, notes);
}

bool track_joue(void)
{
    return T.j.joue;
}

int track_place(void)
{
    return T.j.joue ? T.ici : -1;
}

static void pas_de_piste(const track_t *t, uint32_t tic, int octaves)
{
    int i = (int)(T.k % t->longueur), depuis;
    const accord_t *a = accord_du_pas(t, T.k, &depuis);
    if (!depuis)
        T.rang = 0;                         // l'arpège repart avec l'accord
    const pas_t *s = &t->pas[i];
    if (!s->on || (s->prob < 100 && (int)(hasard_suivant(&T.hasard) % 100) >= s->prob))
        return;
    int notes[NOTES_ACCORD_MAX];
    int n = notes_du_pas(t, i, a, T.rang++, octaves, &T.hasard, notes);
    // Le séquenceur compte en impulsions : un pas que le swing met entre deux part à
    // sa place, mais ses notes égrenées attendent l'impulsion qui suit, et sa fin se
    // compte de la plus proche.
    uint32_t suivante = (tic + TICS_24 - 1) / TICS_24 * TICS_24, proche = (tic + TICS_24 / 2) / TICS_24 * TICS_24;
    int duree = s->duree * TICKS_PAS, ecart = t->piste == PISTE_ACCORDS ? t->mode : 0;
    for (int k = 0; k < n && T.nb < ATTENTE_MAX; k++)
    {
        int retard = k * ecart, d = duree - retard;
        T.attente[T.nb].tic = retard ? suivante + (uint32_t)retard * TICS_24 : tic;
        T.attente[T.nb].duree = (uint32_t)(d < 1 ? 1 : d) * TICS_24 + (retard ? 0 : proche - tic);
        T.attente[T.nb].note = (uint8_t)notes[k];
        T.attente[T.nb].velocite = s->vel;
        T.nb++;
    }
}

int track_bloc(const track_t *t, int tempo, int octaves, a_jouer_t notes[A_JOUER_MAX])
{
    if (!T.j.joue)
        return 0;
    joueur_ouvrir(&T.j, tempo);
    uint32_t apres = T.j.de + T.j.nb;
    // Un pas impair : swing − 50 % de la paire plus tard.
    uint32_t swing = (uint32_t)(borner(t->swing, SWING_DROIT, SWING_MAX) - SWING_DROIT) * (2 * TICS_PAS / 100);
    while (t->longueur)
    {
        uint32_t x = T.debut + (T.k & 1 ? swing : 0);
        if ((int32_t)(x - apres) >= 0)
            break;
        pas_de_piste(t, (int32_t)(x - T.j.de) < 0 ? T.j.de : x, octaves);
        T.ici = (int)(T.k % (uint32_t)track_cycle(t));
        T.debut += TICS_PAS;
        T.k++;
    }
    int reste = 0;
    for (int i = 0; i < T.nb; i++)
    {
        if ((int32_t)(T.attente[i].tic - apres) < 0)
            joueur_note(&T.j, T.attente[i].tic, T.attente[i].note, T.attente[i].velocite, T.attente[i].duree);
        else
            T.attente[reste++] = T.attente[i];
    }
    T.nb = reste;
    return joueur_fermer(&T.j, notes);
}

int track_notes(const track_t *t, int octaves, int de, int nb, phrase_note_t *notes, int max)
{
    int m = 0;
    if (!t->longueur || de < 0)
        return 0;
    for (int k = de; k < de + nb && k < de + PAS_MAX; k++)
    {
        int i = k % t->longueur, depuis;
        if (!t->pas[i].on)
            continue;
        const accord_t *a = accord_du_pas(t, (uint32_t)k, &depuis);
        int rang = 0, n[NOTES_ACCORD_MAX];
        if (t->piste == PISTE_ARPEGE)
            for (int q = k - depuis; q < k; q++)
                rang += t->pas[(q % t->longueur + t->longueur) % t->longueur].on != 0;
        int c = notes_du_pas(t, i, a, rang, octaves, NULL, n);
        int ecart = t->piste == PISTE_ACCORDS ? t->mode : 0;
        for (int j = 0; j < c && m < max; j++)
        {
            // Une impulsion du séquenceur en vaut quatre de phrase.h.
            int debut = (k - de) * IMPULSIONS_PAS + 4 * j * ecart, fin = (k - de + t->pas[i].duree) * IMPULSIONS_PAS;
            notes[m++] = (phrase_note_t){ (int16_t)debut, (int16_t)(fin < debut + 4 ? debut + 4 : fin), (uint8_t)n[j] };
        }
    }
    return m;
}

// ---------------------------------------------------------------------------
// DRONE

// Les accords, en demi-tons au-dessus de la tonique : ouverts, la tierce en haut
// (celui de la planche, F#1 C#2 F#2 A2) ; la neuvième, deux octaves plus haut.
static const struct { uint8_t n, iv[DRONE_NOTES]; } ACCORDS_DRONE[NB_ACCORDS_DRONE] =
{
    { 4, { 0, 7, 12, 19 } },
    { 4, { 0, 7, 12, 15 } },
    { 5, { 0, 7, 12, 15, 26 } },
    { 4, { 0, 7, 12, 16 } },
    { 5, { 0, 7, 12, 16, 26 } },
};

#define FONDU_PLEIN (1u << 24)

static struct
{
    joueur_t j;
    uint32_t origine;       // le tic où l'accord est entré, ou aurait dû
    bool sonne, entre;      // entre : il part au prochain bloc
    uint8_t nb, notes[DRONE_NOTES];     // ce qui sonne
    uint32_t fondu, pente;  // où en est le fondu, de combien il monte par bloc
} D = { .fondu = FONDU_PLEIN };

int drone_accord(const drone_t *r, uint8_t notes[DRONE_NOTES])
{
    int a = borner(r->accord, 0, NB_ACCORDS_DRONE - 1), n = ACCORDS_DRONE[a].n;
    int bas = 12 * (r->octave + 1) + r->tonique % 12;       // l'octave du dessous, comme phrase.c
    for (int i = 0; i < n; i++)
        notes[i] = (uint8_t)borner(bas + ACCORDS_DRONE[a].iv[i], 0, 127);
    return n;
}

void drone_lancer(void)
{
    joueur_lancer(&D.j, true);
    D.origine = 0;
    D.sonne = false;
    D.entre = true;
    D.nb = 0;
}

int drone_arreter(a_jouer_t notes[A_JOUER_MAX])
{
    D.sonne = D.entre = false;
    D.nb = 0;
    return joueur_arreter(&D.j, notes);
}

bool drone_joue(void)
{
    return D.j.joue;
}

int drone_gain(void)
{
    // Au carré : une entrée régulière à l'oreille.
    uint32_t g = D.fondu >> 12;
    return (int)(g * g >> 12);
}

int drone_place(void)
{
    if (!D.j.joue)
        return -1;
    int32_t t = (int32_t)(D.j.tic - D.origine);
    return t < 0 ? 0 : t / (int32_t)TICS_IMPULSION;
}

static bool parmi(const uint8_t *notes, int n, int note)
{
    for (int i = 0; i < n; i++)
        if (notes[i] == note)
            return true;
    return false;
}

int drone_bloc(const drone_t *r, a_jouer_t notes[A_JOUER_MAX])
{
    int n = 0;
    if (D.j.joue)
    {
        joueur_ouvrir(&D.j, r->tempo);
        uint32_t de = D.j.de, apres = de + D.j.nb, t = de;
        uint32_t bout = D.origine + (DRONE_MESURES - 1) * TICS_MESURE, tour = D.origine + DRONE_MESURES * TICS_MESURE;
        if (!r->tenu && D.sonne && (int32_t)(bout - apres) < 0)
        {
            for (int i = 0; i < D.nb; i++)
                joueur_lacher(&D.j, (int32_t)(bout - de) < 0 ? de : bout, D.notes[i]);
            D.sonne = false;
        }
        if ((int32_t)(tour - apres) < 0)
        {
            D.origine = tour;
            if (!D.sonne)
            {
                D.entre = true;
                t = (int32_t)(tour - de) < 0 ? de : tour;
            }
        }
        if (r->tenu && !D.sonne && !D.entre)
        {
            D.entre = true;                 // HOLD allumé pendant le silence : tout de suite
            D.origine = de;
        }
        uint8_t neuf[DRONE_NOTES];
        int nb = drone_accord(r, neuf);
        if (D.entre)
        {
            for (int i = 0; i < nb; i++)
                joueur_note(&D.j, t, neuf[i], r->velocite, JOUEUR_SANS_FIN);
            uint32_t blocs = (uint32_t)borner(r->fondu, 0, 50) * (HORLOGE_BUS / (10 * TOPS_PAR_TRAME * BLOC));
            D.fondu = blocs ? 0 : FONDU_PLEIN;
            D.pente = blocs ? FONDU_PLEIN / blocs + 1 : 0;
            D.entre = false;
            D.sonne = true;
        }
        else if (D.sonne && (nb != D.nb || memcmp(neuf, D.notes, (size_t)nb)))
        {
            for (int i = 0; i < nb; i++)
                if (!parmi(D.notes, D.nb, neuf[i]))
                    joueur_note(&D.j, de, neuf[i], r->velocite, JOUEUR_SANS_FIN);
            for (int i = 0; i < D.nb; i++)
                if (!parmi(neuf, nb, D.notes[i]))
                    joueur_lacher(&D.j, de, D.notes[i]);
        }
        D.nb = (uint8_t)nb;
        memcpy(D.notes, neuf, sizeof(D.notes));
        n = joueur_fermer(&D.j, notes);
    }
    if (D.fondu < FONDU_PLEIN)
    {
        D.fondu += D.pente;
        if (D.fondu > FONDU_PLEIN)
            D.fondu = FONDU_PLEIN;
    }
    return n;
}
