#include "son.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

// Le départ : la valeur du milieu des 159 instruments de la DS. Le pano y est toujours à 64, le vibrato presque toujours à 0. (Les suivants
// n'en ont pas besoin : on ne les montre que si la DS les a dits.)
const son_info_t SONS[NB_SONS] = {
    [S_COUPURE] = { 74, 76, 0, 127, "CUTOFF" }, [S_RESO] = { 71, 10, 0, 127, "RESO" }, [S_VIBRATO] = { 1, 0, 0, 127, "VIBRATO" },
    [S_VOLUME] = { 7, 96, 0, 127, "VOLUME" }, [S_PAN] = { 10, 64, 0, 127, "PAN" }, [S_ATTAQUE] = { 73, 0, 0, 127, "ATTACK" },
    [S_DECLIN] = { 75, 74, 0, 127, "DECAY" }, [S_RELACHE] = { 72, 62, 0, 127, "RELEASE" }, [S_ECHO] = { 91, 45, 0, 127, "ECHO" },
    [S_DRIVE] = { 70, 0, 0, 127, "DRIVE" }, [S_BRUIT] = { 94, 0, 0, 127, "NOISE" }, [S_MAINTIEN] = { 79, 0, 0, 127, "SUSTAIN" },
    [S_STEREO] = { 93, 0, 0, 127, "STEREO" }, [S_LFO_FORME] = { 80, 0, 0, 7, "SHAPE" }, [S_LFO_VITESSE] = { 76, 0, 0, 127, "RATE" },
    [S_LFO_TEMPO] = { 81, 0, 0, 13, "RATE" }, [S_LFO_FILTRE] = { 77, 0, 0, 127, "DEPTH" }, [S_LFO_VOLUME] = { 92, 0, 0, 127, "DEPTH" },
    [S_LFO_TIMBRE] = { 95, 0, 0, 127, "DEPTH" }, [S_TIMBRE] = { 83, 0, 0, 2, "" }, [S_ECHO_TEMPS] = { 12, 1, 1, 16, "TIME" },
    [S_ECHO_RETOUR] = { 13, 0, 0, 127, "RETURN" }, [S_ECHO_NIVEAU] = { 14, 0, 0, 127, "LEVEL" },
};
const uint8_t VERS[4] = { S_VIBRATO, S_LFO_FILTRE, S_LFO_VOLUME, S_LFO_TIMBRE };
#define BIT(i) (1u << (i))
#define D_AVANT (BIT(NB_SONS_D_AVANT) - 1)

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
                d->v[i] = m[2] < SONS[i].bas ? SONS[i].bas : m[2] > SONS[i].haut ? SONS[i].haut : m[2];
                d->lesquels |= BIT(i);
            }
}

void son_init(son_t *s)
{
    memset(s, 0, sizeof(*s));
    s->bras = s->avant = BRAS_INCONNU;
    s->connus = D_AVANT;
    s->calage = 6;                  // 1/4
    for (int i = 0; i < NB_SONS; i++)
        s->v[i] = SONS[i].depart;
}

void son_arrive(son_t *s)
{
    s->su = s->a_dire = s->frais = s->redit = 0;
    s->bras = s->avant = BRAS_INCONNU;
    s->connus = D_AVANT;
}

#define MAIN_MS 500             // ce que la DS dit d'une molette qu'on vient de tourner date d'avant : le tour d'après sera juste
void son_entendre(son_t *s, const dits_t *d, uint32_t ms)
{
    // Le même bras après un silence : ce qui attendait encore est toujours pour lui.
    const bool revient = s->bras == BRAS_INCONNU && d->bras == s->avant, autre = d->bras != s->bras && !revient;
    s->entendu_ms = ms;
    s->vu |= revient;
    s->bras = d->bras;
    if (autre)
    {
        const uint32_t connus = s->connus;
        son_arrive(s);              // ce qui attendait encore était pour l'autre bras
        s->connus = connus;
        s->bras = d->bras;
        s->vu = true;
    }
    s->vu |= (d->lesquels & ~s->connus) != 0;
    s->connus |= d->lesquels;
    for (int i = 0; i < NB_SONS; i++)
    {
        const uint32_t bit = BIT(i);
        if (!(d->lesquels & bit) || (!autre && ((s->a_dire & bit) || ((s->su & bit) && ms - s->cran_ms[i] < MAIN_MS))))
            continue;
        s->vu |= s->v[i] != d->v[i] || !(s->su & bit);
        s->v[i] = d->v[i];
        s->su |= bit;
    }
    if (autre)                      // ce que pousse le plus le LFO de ce bras : c'est de cela qu'on voudra
        for (int i = s->vers = 0; i < 4; i++)
            if (s->v[VERS[i]] > s->v[VERS[s->vers]] && (s->su & BIT(VERS[i])))
                s->vers = (uint8_t)i;
    if (s->v[S_LFO_TEMPO])
        s->calage = s->v[S_LFO_TEMPO];
}

void son_tic(son_t *s, uint32_t ms)
{
    if (s->bras == BRAS_INCONNU || ms - s->entendu_ms < SON_SILENCE)
        return;
    s->avant = s->bras;
    s->bras = BRAS_INCONNU;
    s->su = 0;
    s->connus = D_AVANT;
    s->vu = true;
}

// Doucement, un cran vaut un : on entend chaque pas. Vite, il en vaut jusqu'à six : toute la course en un tour de main.
static int pas(uint32_t depuis) { return depuis >= 70 ? 1 : depuis >= 40 ? 2 : depuis >= 22 ? 4 : 6; }

static void poser(son_t *s, int lequel, int v, bool tenue, uint32_t ms)
{
    const uint8_t n = (uint8_t)(v < SONS[lequel].bas ? SONS[lequel].bas : v > SONS[lequel].haut ? SONS[lequel].haut : v);
    const uint32_t bit = BIT(lequel);
    s->cran_ms[lequel] = ms;
    s->a_garder |= s->bras == BRAS_INCONNU && n != s->v[lequel];
    const bool neuve = n != s->v[lequel] || !(s->su & bit);     // au bout de sa course, la DS n'y est peut-être pas
    s->v[lequel] = n;
    if (!neuve)
        return;
    if (tenue && s->bras == BRAS_INCONNU)   // on la cale sur la DS : ce n'est plus ce qu'elle a entendu
    {
        s->su &= ~bit;
        s->a_dire &= ~bit;
        s->frais &= ~bit;
        return;
    }
    s->su |= bit;
    s->a_dire |= bit;
    s->frais |= bit;
    s->redit &= ~bit;
    s->redites = 0;
}

void son_tourner(son_t *s, int lequel, int crans, bool tenue, uint32_t ms)
{
    const int sens = crans > 0 ? 1 : -1, liste = SONS[lequel].haut < 32;
    const int k = !liste && sens == s->sens[lequel] ? pas(ms - s->cran_ms[lequel]) : 1;
    s->sens[lequel] = (int8_t)sens;
    poser(s, lequel, s->v[lequel] + crans * k, tenue, ms);
}

void son_caler(son_t *s, uint32_t ms)
{
    poser(s, S_LFO_TEMPO, s->v[S_LFO_TEMPO] ? 0 : s->calage, false, ms);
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
            s->redit |= BIT(i);
            s->depuis[i] = seq;
        }
        m[3 * n] = s->bras < BRAS_INCONNU ? (uint8_t)(0xB1 + s->bras) : 0xB0;      // à ce bras-là ; à celui qu'elle montre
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
            s->a_dire &= ~BIT(i);
}

// --- Comme la DS les écrit (synthe_texte_valeur, source/coeur/synthe.c, puis dire_valeur, pieuvre/source/ui/textes.c)

double son_duree(int v) { return pow(10000.0, v / 127.0); }
double son_vitesse(int v) { return 0.05 * pow(400.0, v / 127.0); }

static void decimale(char t[8], unsigned dixiemes)
{
    if (dixiemes >= 100)
        snprintf(t, 8, "%u", (dixiemes + 5) / 10 % 1000);
    else
        snprintf(t, 8, "%u.%u", dixiemes / 10 % 10, dixiemes % 10);
}

void son_texte(int lequel, int v, char t[8], const char **unite)
{
    static const char *const FORMES[8] = { "TRI", "SQUARE", "SAW", "RANDOM", "SINE", "RAMP", "DRIFT", "PUMP" };
    static const char *const TEMPOS[14] = { "FREE", "4 BARS", "2 BARS", "1 BAR", "1/2", "1/4.", "1/4", "1/8.", "1/4 T", "1/8", "1/8 T", "1/16", "1/16 T", "1/32" };
    *unite = "";
    v = v < SONS[lequel].bas ? SONS[lequel].bas : v > SONS[lequel].haut ? SONS[lequel].haut : v;
    switch (lequel)
    {
        case S_COUPURE:
        {
            const unsigned hz = (unsigned)(440.0 * pow(2.0, (20.0 + v * 112.0 / 127.0 - 69.0) / 12.0) + 0.5);
            *unite = hz < 1000 ? "" : "K";
            if (hz < 1000)
                snprintf(t, 8, "%u", hz);
            else
                decimale(t, hz / 100);
            break;
        }
        case S_ATTAQUE: case S_DECLIN: case S_RELACHE:
        {
            const unsigned d = (unsigned)(son_duree(v) * 10.0 + 0.5);       // en dixièmes de ms
            *unite = d < 10000 ? "" : "S";
            decimale(t, d < 10000 ? d : d / 1000);
            break;
        }
        case S_LFO_VITESSE:
        {
            const unsigned c = (unsigned)(son_vitesse(v) * 100.0 + 0.5);    // en centièmes de tour par seconde
            if (c < 100)
                snprintf(t, 8, "0.%02u", c);
            else
                decimale(t, c / 10);
            break;
        }
        case S_PAN:
            if (v == 64)
                strcpy(t, "C");
            else
                snprintf(t, 8, "%c%d", v < 64 ? 'L' : 'R', v < 64 ? 64 - v : v - 64);
            break;
        case S_ECHO_TEMPS:
            *unite = "/16";
            snprintf(t, 8, "%d", v);
            break;
        case S_LFO_FORME: strcpy(t, FORMES[v & 7]); break;
        case S_LFO_TEMPO: strcpy(t, TEMPOS[v]); break;
        default: snprintf(t, 8, "%d", v); break;
    }
}
