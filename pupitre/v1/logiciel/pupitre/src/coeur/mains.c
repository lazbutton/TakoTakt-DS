#include "mains.h"
#include <string.h>

// Ce que vaut chaque passage des deux contacts : un quart de cran à droite, à gauche, ou rien (un rebond, un saut).
static const int8_t PASSAGES[16] = { 0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0 };
#define LECTURES_CLIC 8         // quatre millisecondes pareilles : c'est un vrai clic, pas un rebond
#define REPOS_US 300000u        // immobile contacts fermés depuis ce temps : c'est peut-être un cran
#define REPOS_FOIS 3            // vu trois fois : c'en est un

void appris_defaut(appris_t *a)
{
    for (int i = 0; i < NB_MOLETTES; i++)
    {
        a->place[i] = (uint8_t)i;
        a->sens[i] = 1;
        a->demi[i] = 0;
    }
}

bool appris_juste(const appris_t *a)
{
    int vues = 0;
    for (int i = 0; i < NB_MOLETTES; i++)
    {
        if (a->place[i] >= NB_MOLETTES || (a->sens[i] != 1 && a->sens[i] != -1) || a->demi[i] > 1)
            return false;
        vues |= 1 << a->place[i];
    }
    return vues == (1 << NB_MOLETTES) - 1;
}

void mains_init(mains_t *m, const appris_t *a)
{
    memset(m, 0, sizeof(*m));
    m->appris = *a;
}

static void dire(mains_t *m, int quoi, int groupe, int crans)
{
    const uint8_t apres = (uint8_t)((m->ecrit + 1) % GESTES_MAX);
    if (apres == m->lu)
    {
        m->perdus++;
        return;
    }
    m->file[m->ecrit] = (geste_t) { (uint8_t)quoi, m->appris.place[groupe], (int8_t)(crans * m->appris.sens[groupe]) };
    m->ecrit = apres;
}

static void tourner(mains_t *m, int g, uint8_t ici, uint32_t us)
{
    const uint8_t avant = m->etat[g];
    if (ici == avant)
    {
        // Immobile, les deux contacts fermés : certaines molettes ont un cran là aussi. On l'apprend en les regardant.
        if (ici == 3 && !m->vu_ferme[g] && !m->appris.demi[g] && us - m->depuis[g] > REPOS_US)
        {
            m->vu_ferme[g] = 1;
            if (++m->repos_ferme[g] >= REPOS_FOIS)
                m->appris.demi[g] = 1;
        }
        return;
    }
    m->etat[g] = ici;
    m->depuis[g] = us;
    m->vu_ferme[g] = 0;
    const int c = m->cumul[g] + PASSAGES[avant * 4 + ici];
    m->cumul[g] = (int8_t)(c > 8 ? 8 : c < -8 ? -8 : c);
    // Au cran, les contacts sont ouverts (ou fermés, pour une molette à deux passages) : c'est là qu'il compte, même si un
    // passage s'est perdu dans un rebond.
    if (ici == 0 || (ici == 3 && m->appris.demi[g]))
    {
        const int fait = m->cumul[g], assez = m->appris.demi[g] ? 1 : 2;
        m->cumul[g] = 0;
        if (fait >= assez || fait <= -assez)
            dire(m, GESTE_TOURNE, g, fait > 0 ? 1 : -1);
    }
}

void mains_lire(mains_t *m, uint32_t contacts, uint32_t us)
{
    for (int g = 0; g < NB_MOLETTES; g++)
    {
        const uint8_t ici = (uint8_t)((contacts >> (3 * g) & 1) << 1 | (contacts >> (3 * g + 1) & 1)), bas = contacts >> (3 * g + 2) & 1;
        if (!m->pret)               // la première lecture : où sont les molettes, sans rien en dire
        {
            m->etat[g] = ici;
            m->depuis[g] = us;
            m->clic[g] = bas;
            continue;
        }
        tourner(m, g, ici, us);
        if (bas == m->clic[g])
            m->essai[g] = 0;
        else if (++m->essai[g] >= LECTURES_CLIC)
        {
            m->essai[g] = 0;
            m->clic[g] = bas;
            dire(m, bas ? GESTE_APPUIE : GESTE_LACHE, g, 0);
        }
    }
    m->pret = true;
}

bool mains_geste(mains_t *m, geste_t *g)
{
    if (m->lu == m->ecrit)
        return false;
    *g = m->file[m->lu];
    m->lu = (uint8_t)((m->lu + 1) % GESTES_MAX);
    return true;
}
