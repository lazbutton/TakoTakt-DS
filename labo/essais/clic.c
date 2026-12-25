// TakoTakt Lab, essais : le clic du métronome (labo_clic, source/moteur/moteur.c).
//
//   make -C labo/essais clic && (cd labo/essais && ./clic)
//
// Un tic de 16 ms ajouté à la sortie : il s'entend même quand le Lab se tait (le
// décompte d'une prise au clic se fait micro ouvert), le premier temps sonne une
// octave plus haut, l'écran ne le montre pas, et sans lui rien ne change.

#include <string.h>

#include "banc.h"
#include "moteur/moteur.h"

#define TIC 512                 // ses trames (CLIC_TRAMES de moteur.c)
#define BLOCS (TIC / BLOC + 8)  // le tic, et un peu de silence après
static int16_t s[BLOCS * BLOC * 2];

static void rendre(void)
{
    for (int b = 0; b < BLOCS; b++)
        labo_bloc(s + b * BLOC * 2);
}

static int derniere_trame(void)
{
    int fin = -1;
    for (int i = 0; i < BLOCS * BLOC; i++)
        if (s[2 * i] || s[2 * i + 1])
            fin = i;
    return fin;
}

static int passages(void)
{
    int n = 0;
    for (int i = 1; i < TIC - 1; i++)
        n += (s[2 * i] < 0) != (s[2 * (i - 1)] < 0);
    return n;
}

int main(void)
{
    banc_titre("le clic : un tic de 16 ms, même quand le Lab se tait");
    banc_demarrer();
    labo_muet(true);
    rendre();
    VERIFIER(derniere_trame() < 0, "le Lab qui se tait sort du son sans clic (trame %d)", derniere_trame());

    labo_clic(false);
    rendre();
    const int fin = derniere_trame(), faible = passages();
    int crete = 0, ecart = 0;
    for (int i = 0; i < TIC; i++)
    {
        const int g = s[2 * i] < 0 ? -s[2 * i] : s[2 * i];
        crete = g > crete ? g : crete;
        ecart += s[2 * i] != s[2 * i + 1];
    }
    VERIFIER(fin >= TIC - 2 && fin < TIC, "il finit à la trame %d, pas vers %d", fin, TIC);
    VERIFIER(crete > 6000 && crete <= 8192, "sa crête : %d", crete);
    VERIFIER(!ecart, "la gauche et la droite diffèrent sur %d trames", ecart);
    // 1 kHz pendant 16 ms : seize périodes, donc une trentaine de passages par zéro.
    VERIFIER(faible >= 28 && faible <= 34, "le clic : %d passages par zéro", faible);
    VERIFIER(labo_niveau() == 0, "l'écran montre le clic (niveau %d)", labo_niveau());

    labo_clic(true);
    rendre();
    const int fort = passages();
    VERIFIER(fort >= 2 * faible - 3 && fort <= 2 * faible + 3, "le premier temps : %d passages contre %d", fort, faible);

    rendre();
    VERIFIER(derniere_trame() < 0, "le clic revient tout seul (trame %d)", derniere_trame());

    banc_titre("le clic : le même quand le Lab ne se tait pas, et rien sans lui");
    static int16_t tu[BLOCS * BLOC * 2];
    labo_clic(false);
    rendre();
    memcpy(tu, s, sizeof(tu));
    labo_muet(false);
    labo_silence();
    for (int k = 0; k < 40; k++)        // le fondu du retour, la queue des effets
        rendre();
    VERIFIER(derniere_trame() < 0, "sans note ni clic, du son (trame %d)", derniere_trame());
    labo_clic(false);
    rendre();
    VERIFIER(!memcmp(tu, s, sizeof(tu)), "le clic n'est pas le même, le Lab muet ou non");
    return banc_bilan("clic");
}
