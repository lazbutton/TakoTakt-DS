#include "ecran.h"
#include <string.h>

const uint8_t GRIS_DALLE[16] = { 0, 1, 2, 5, 10, 16, 24, 34, 45, 59, 74, 91, 110, 131, 155, 180 };

void suites_debut(suites_t *s, uint8_t *ou, int points)
{
    s->ou = ou;
    s->reste = points;
    s->attend = 0;
}

bool suites_octet(suites_t *s, uint8_t o)
{
    int n;
    uint8_t gris = 0;
    if (s->attend)                  // la fin d'une longue suite noire
    {
        n = (s->attend - 1) * 128 + o + 5;
        s->attend = 0;
    }
    else if (o >= 8)
    {
        gris = o >> 3;
        n = (o & 7) + 1;
    }
    else if (o >= 4)
    {
        s->attend = (uint8_t)(o - 4 + 1);
        return true;
    }
    else
    {
        n = o + 1;
    }
    if (n > s->reste)
        return false;
    memset(s->ou, gris, (size_t)n);
    s->ou += n;
    s->reste -= n;
    return true;
}

static void poser(const uint8_t *d, uint8_t *ou, int points)
{
    suites_t s;
    suites_debut(&s, ou, points);
    while (!suites_fini(&s) && suites_octet(&s, *d++))
        ;
}

static void image(const lecteur_t *l, uint8_t *toile)
{
    const uint8_t *d = FILMS_OCTETS + FILMS_OU[FILMS[l->film].debut + l->i];
    if (d[1])
        poser(d + 2, toile + d[0] * ECRAN_L, d[1] * ECRAN_L);
}

void film_lancer(lecteur_t *l, int film, uint32_t ms, uint8_t *toile)
{
    l->film = film;
    l->i = 0;
    l->ms = ms;
    image(l, toile);
}

bool film_avancer(lecteur_t *l, uint32_t ms, uint8_t *toile)
{
    const film_t *f = &FILMS[l->film];
    bool change = false;
    if (ms - l->ms > 2000)          // resté loin longtemps : il reprend d'ici, sans courir après l'heure
        l->ms = ms;
    while (f->nb > 1 && ms - l->ms >= f->ms)
    {
        if (l->i + 1 >= f->nb && f->fini)
            break;
        l->ms += f->ms;
        l->i = l->i + 1 >= f->nb ? 0 : l->i + 1;
        image(l, toile);
        change = true;
    }
    return change;
}

bool film_fini(const lecteur_t *l, uint32_t ms)
{
    const film_t *f = &FILMS[l->film];
    return f->fini && l->i + 1 >= f->nb && ms - l->ms >= f->ms;
}

static int signe(char c)
{
    if (c >= 'a' && c <= 'z')
        c = (char)(c - 32);
    const char *p = c ? strchr(SIGNES, c) : NULL;
    return (int)((p ? p : strchr(SIGNES, '?')) - SIGNES);
}

int texte_large(int police, const char *s)
{
    int l = 0;
    for (; *s; s++)
        l += LETTRES_LARGE[police * NB_SIGNES + signe(*s)] + POLICES[police].ecart;
    return l ? l - POLICES[police].ecart : 0;
}

// La marge du prototype : ce qui est long de `l` et commence à `x`, sur `tout` points, garde sa taille et se rapproche du milieu.
static int rentrer(int x, int l, int tout)
{
    const int c = 2 * x + l - 1, d = 2 * (tout - 1);         // en demi-points : son milieu, et le bout
    if (!MARGE || c < 0 || c > d)
        return x;
    const int n = 2 * MARGE * d + c * (d - 4 * MARGE) - (l - 1) * d;
    int r = n < 0 ? 0 : (n + d) / (2 * d);
    if (r + l > tout - MARGE)
        r = tout - MARGE - l;
    return r < MARGE ? MARGE : r;
}

int texte(uint8_t *toile, int police, int x, int y, const char *s, int gris)
{
    x = rentrer(x, texte_large(police, s), ECRAN_L);
    y = rentrer(y, POLICES[police].haut, ECRAN_H_);
    const int debut = x, haut = POLICES[police].haut + 2;
    for (; *s; s++)
    {
        const int k = police * NB_SIGNES + signe(*s), large = LETTRES_LARGE[k] + 2;
        const uint8_t *d = LETTRES + LETTRES_OU[k];
        for (int i = 0; i < large * haut; i++)
        {
            const int px = x - 1 + i % large, py = y - 1 + i / large, g = (i & 1 ? d[i / 2] & 15 : d[i / 2] >> 4) * gris / 15;
            if (g && px >= 0 && py >= 0 && px < ECRAN_L && py < ECRAN_H_ && toile[py * ECRAN_L + px] < g)
                toile[py * ECRAN_L + px] = (uint8_t)g;
        }
        x += large - 2 + POLICES[police].ecart;
    }
    return x == debut ? 0 : x - debut - POLICES[police].ecart;
}

int texte_centre(uint8_t *toile, int police, int x, int y, const char *s, int gris)
{
    return texte(toile, police, x - (texte_large(police, s) - 1) / 2, y, s, gris);
}

int texte_droite(uint8_t *toile, int police, int x, int y, const char *s, int gris)
{
    return texte(toile, police, x - texte_large(police, s) + 1, y, s, gris);
}

void rond(uint8_t *toile, int x, int y, int angle, bool plein, int gris)
{
    uint8_t r[ROND_COTE * ROND_COTE];
    x = rentrer(x, ROND_COTE, ECRAN_L);
    y = rentrer(y, ROND_COTE, ECRAN_H_);
    angle %= ROND_ANGLES;
    poser(RONDS_OCTETS + RONDS_OU[(angle < 0 ? angle + ROND_ANGLES : angle) + (plein ? ROND_ANGLES : 0)], r, sizeof(r));
    for (int j = 0; j < ROND_COTE; j++)
        for (int i = 0; i < ROND_COTE; i++)
        {
            const int px = x + i, py = y + j, g = r[j * ROND_COTE + i] * gris / 15;
            if (px >= 0 && py >= 0 && px < ECRAN_L && py < ECRAN_H_ && toile[py * ECRAN_L + px] < g)
                toile[py * ECRAN_L + px] = (uint8_t)g;
        }
}

void effacer(uint8_t *toile, int x, int y, int l, int h)
{
    if (MARGE)      // ses mots ont pu se décaler d'autant
    {
        l += MARGE;
        h += MARGE / 2;             // pas plus : la ligne d'après commence là
    }
    for (int j = y < 0 ? 0 : y; j < y + h && j < ECRAN_H_; j++)
        for (int i = x < 0 ? 0 : x; i < x + l && i < ECRAN_L; i++)
            toile[j * ECRAN_L + i] = 0;
}

int ecran_lumiere(const uint8_t *toile)
{
    int s = 0;
    for (int i = 0; i < ECRAN_POINTS; i++)
        s += GRIS_DALLE[toile[i] & 15];
    return s / (ECRAN_POINTS * 180 / 1000);
}
