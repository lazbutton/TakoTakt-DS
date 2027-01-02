#include "son.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

// Le départ : la valeur du milieu des 159 instruments de la DS. Le pano y est toujours à 64, le vibrato presque toujours à 0.
const son_info_t SONS[NB_SONS] = {
    [S_COUPURE] = { 74, 76, "CUTOFF" }, [S_RESO] = { 71, 10, "RESO" }, [S_VIBRATO] = { 1, 0, "VIBRATO" },
    [S_VOLUME] = { 7, 96, "VOLUME" }, [S_PAN] = { 10, 64, "PAN" }, [S_ATTAQUE] = { 73, 0, "ATTACK" },
    [S_DECLIN] = { 75, 74, "DECAY" }, [S_RELACHE] = { 72, 62, "RELEASE" }, [S_ECHO] = { 91, 45, "ECHO" },
};

const char *const BRAS[BRAS_INCONNU] = { "CHORDS", "BASS", "ARP", "MELODY", "DRUMS" };

void dits_noter(dits_t *d, const uint8_t m[3])
{
    if (m[0] == 0xC0 && m[1] < BRAS_INCONNU)
    {
        d->lesquels = 0;                            // elle redit tout à chaque fois
        d->bras = m[1];
        d->neuf = true;
    }
    else if (d->neuf && m[0] == 0xB1 + d->bras)
        for (int i = 0; i < NB_SONS; i++)
            if (SONS[i].cc == m[1])
            {
                d->v[i] = m[2] & 127;
                d->lesquels |= (uint16_t)(1u << i);
            }
}

void son_init(son_t *s)
{
    memset(s, 0, sizeof(*s));
    s->bras = BRAS_INCONNU;
    for (int i = 0; i < NB_SONS; i++)
        s->v[i] = SONS[i].depart;
}

void son_arrive(son_t *s)
{
    s->su = s->a_dire = s->frais = s->redit = 0;
    s->bras = BRAS_INCONNU;
}

#define MAIN_MS 500             // ce que la DS dit d'une molette qu'on vient de tourner date d'avant : le tour d'après sera juste
void son_entendre(son_t *s, const dits_t *d, uint32_t ms)
{
    const bool autre = d->bras != s->bras;
    s->entendu_ms = ms;
    if (autre)
    {
        son_arrive(s);              // ce qui attendait encore était pour l'autre bras
        s->bras = d->bras;
        s->vu = true;
    }
    for (int i = 0; i < NB_SONS; i++)
    {
        const uint16_t bit = (uint16_t)(1u << i);
        if (!(d->lesquels & bit) || (!autre && ((s->a_dire & bit) || ((s->su & bit) && ms - s->cran_ms[i] < MAIN_MS))))
            continue;
        s->vu |= s->v[i] != d->v[i] || !(s->su & bit);
        s->v[i] = d->v[i];
        s->su |= bit;
    }
}

void son_tic(son_t *s, uint32_t ms)
{
    if (s->bras == BRAS_INCONNU || ms - s->entendu_ms < SON_SILENCE)
        return;
    s->bras = BRAS_INCONNU;
    s->su = 0;
    s->vu = true;
}

// Doucement, un cran vaut un : on entend chaque pas. Vite, il en vaut jusqu'à six : toute la course en un tour de main.
static int pas(uint32_t depuis) { return depuis >= 70 ? 1 : depuis >= 40 ? 2 : depuis >= 22 ? 4 : 6; }

void son_tourner(son_t *s, int lequel, int crans, bool tenue, uint32_t ms)
{
    const int sens = crans > 0 ? 1 : -1;
    const int k = sens == s->sens[lequel] ? pas(ms - s->cran_ms[lequel]) : 1, v = s->v[lequel] + crans * k, n = v < 0 ? 0 : v > 127 ? 127 : v;
    s->sens[lequel] = (int8_t)sens;
    s->cran_ms[lequel] = ms;
    s->a_garder |= s->bras == BRAS_INCONNU && n != s->v[lequel];
    const bool neuve = n != s->v[lequel] || !(s->su >> lequel & 1);     // au bout de sa course, la DS n'y est peut-être pas
    s->v[lequel] = (uint8_t)n;
    if (!neuve)
        return;
    const uint16_t bit = (uint16_t)(1u << lequel);
    if (tenue && s->bras == BRAS_INCONNU)   // on la cale sur la DS : ce n'est plus ce qu'elle a entendu
    {
        s->su &= (uint16_t)~bit;
        s->a_dire &= (uint16_t)~bit;
        s->frais &= (uint16_t)~bit;
        return;
    }
    s->su |= bit;
    s->a_dire |= bit;
    s->frais |= bit;
    s->redit &= (uint16_t)~bit;
    s->redites = 0;
}

int son_a_dire(son_t *s, uint16_t seq, uint32_t ms, uint8_t m[3 * NB_SONS])
{
    // La DS n'accuse réception qu'une fois par seconde : deux redites tout de suite, puis on l'attend ; sans accusé, deux fois par
    // seconde tant qu'elle est là.
    static const uint16_t REDIRE[] = { 30, 60, 950, 500 };
    if (!s->a_dire || (s->frais ? ms - s->neuf_ms < SON_ECART : ms - s->dit_ms < REDIRE[s->redites]))
        return 0;
    if (s->frais)
        s->neuf_ms = ms;
    else if (s->redites < sizeof(REDIRE) / sizeof(REDIRE[0]) - 1)
        s->redites++;
    int n = 0;
    for (int i = 0; i < NB_SONS; i++)       // tout ce qui n'est pas sûr d'être arrivé : un seul paquet reçu suffit
    {
        if (!(s->a_dire >> i & 1))
            continue;
        if (!(s->redit >> i & 1) && ms - s->cran_ms[i] >= 80)
        {
            s->redit |= (uint16_t)(1u << i);
            s->depuis[i] = seq;
        }
        m[3 * n] = s->bras < BRAS_BATTERIE ? (uint8_t)(0xB1 + s->bras) : 0xB0;     // à ce bras-là ; à celui qu'elle montre
        m[3 * n + 1] = SONS[i].cc;
        m[3 * n + 2] = s->v[i];
        n++;
    }
    s->frais = 0;
    s->dit_ms = ms;
    return n;
}

void son_recu(son_t *s, uint16_t seq)
{
    for (int i = 0; i < NB_SONS; i++)
        if (((s->a_dire & s->redit) >> i & 1) && (int16_t)(seq - s->depuis[i]) >= 0)
            s->a_dire &= (uint16_t)~(1u << i);
}

// --- Comme la DS les écrit (synthe_texte_valeur, source/coeur/synthe.c, puis dire_valeur, pieuvre/source/ui/textes.c)

double son_duree(int v) { return pow(10000.0, v / 127.0); }

static void decimale(char t[8], unsigned dixiemes)
{
    if (dixiemes >= 100)
        snprintf(t, 8, "%u", (dixiemes + 5) / 10 % 1000);
    else
        snprintf(t, 8, "%u.%u", dixiemes / 10 % 10, dixiemes % 10);
}

void son_texte(int lequel, int v, char t[8], char *unite)
{
    *unite = 0;
    v = v < 0 ? 0 : v > 127 ? 127 : v;
    if (lequel == S_COUPURE)
    {
        const unsigned hz = (unsigned)(440.0 * pow(2.0, (20.0 + v * 112.0 / 127.0 - 69.0) / 12.0) + 0.5);
        *unite = hz < 1000 ? 0 : 'K';
        if (hz < 1000)
            snprintf(t, 8, "%u", hz);
        else
            decimale(t, hz / 100);
    }
    else if (lequel == S_ATTAQUE || lequel == S_DECLIN || lequel == S_RELACHE)
    {
        const unsigned d = (unsigned)(son_duree(v) * 10.0 + 0.5);       // en dixièmes de ms
        *unite = d < 10000 ? 0 : 'S';
        decimale(t, d < 10000 ? d : d / 1000);
    }
    else if (lequel == S_PAN)
    {
        if (v == 64)
            strcpy(t, "C");
        else
            snprintf(t, 8, "%c%d", v < 64 ? 'L' : 'R', v < 64 ? 64 - v : v - 64);
    }
    else
        snprintf(t, 8, "%d", v);
}
