// TakoTakt DS sur l'iPhone : les deux jeux de l'app.
//
// TakoTakt DS (console.c, ici) et TakoTakt Lab (la bibliothèque TakoTaktLab)
// ont chacun leur console dans son fil. Un seul est en scène : il reçoit les
// touches et le stylet, et le fil du son tire son son. L'autre attend, tel
// qu'on l'a laissé : le projet de TakoTakt DS, le son en cours du Lab.
//
// Passer de l'un à l'autre : le nouveau entre en scène, le fil du son finit
// l'appel en cours sur un fondu et tire le nouveau dès l'appel d'après, puis
// l'ancien sort de scène (jamais avant : il vide son anneau lui-même).

#include <stdatomic.h>
#include <unistd.h>

#include "Pont.h"

static _Atomic int voulu = -1;      // le jeu en scène
static _Atomic int tire = -1;       // celui dont le fil du son tire le son
static _Atomic bool lances[NB_JEUX];

static void actif(int jeu, bool a)
{
    if (jeu == JEU_LAB)
        lab_actif(a);
    else
        tako_actif(a);
}

static void touches(int jeu, uint32_t tenues)
{
    if (jeu == JEU_LAB)
        lab_touches(tenues);
    else if (jeu == JEU_DS)
        tako_touches(tenues);
}

static void stylet(int jeu, bool appuye, int x, int y)
{
    if (jeu == JEU_LAB)
        lab_stylet(appuye, x, y);
    else if (jeu == JEU_DS)
        tako_stylet(appuye, x, y);
}

void jeux_choisir(int jeu)
{
    int ancien = atomic_load(&voulu);
    if (jeu < 0 || jeu >= NB_JEUX || jeu == ancien)
        return;
    // Celui qu'on quitte ne garde ni touche tenue ni stylet posé.
    touches(ancien, 0);
    stylet(ancien, false, 0, 0);
    if (atomic_load(&lances[jeu]))
    {
        actif(jeu, true);
    }
    else
    {
        if (jeu == JEU_LAB)
            lab_demarrer();
        else
            tako_demarrer();
        atomic_store(&lances[jeu], true);
    }
    atomic_store(&voulu, jeu);
    if (ancien < 0)
    {
        atomic_store(&tire, jeu);
        return;
    }
    // Le fil du son change de jeu à son prochain appel (5 à 25 ms). Sans lui
    // (le son interrompu par un appel, les essais), on n'attend pas plus.
    for (int i = 0; i < 50 && atomic_load(&tire) != jeu; i++)
        usleep(2000);
    atomic_store(&tire, jeu);
    actif(ancien, false);
}

int jeux_courant(void)
{
    return atomic_load(&voulu);
}

void jeux_touches(uint32_t tenues)
{
    touches(atomic_load(&voulu), tenues);
}

void jeux_stylet(bool appuye, int x, int y)
{
    stylet(atomic_load(&voulu), appuye, x, y);
}

void jeux_avance(double secondes)
{
    if (atomic_load(&lances[JEU_DS]))
        tako_avance(secondes);
    if (atomic_load(&lances[JEU_LAB]))
        lab_avance(secondes);
}

void jeux_son(float *gauche, float *droite, int trames)
{
    static bool entree;         // ce fil seul : le jeu vient de changer
    int j = atomic_load_explicit(&tire, memory_order_acquire);
    int v = atomic_load_explicit(&voulu, memory_order_acquire);
    if (trames <= 0)
        return;
    if (j == JEU_LAB)
        lab_son(gauche, droite, trames);
    else if (j == JEU_DS)
        tako_son(gauche, droite, trames);
    else
        for (int i = 0; i < trames; i++)
            gauche[i] = droite[i] = 0;
    if (j != v)
    {
        // Le dernier appel de celui qu'on quitte : il s'éteint.
        for (int i = 0; i < trames; i++)
        {
            float k = (float)(trames - 1 - i) / (float)trames;
            gauche[i] *= k;
            droite[i] *= k;
        }
        entree = true;
        atomic_store_explicit(&tire, v, memory_order_release);
    }
    else if (entree)
    {
        // Le premier de celui qui arrive : il monte.
        entree = false;
        for (int i = 0; i < trames; i++)
        {
            float k = (float)(i + 1) / (float)trames;
            gauche[i] *= k;
            droite[i] *= k;
        }
    }
}
