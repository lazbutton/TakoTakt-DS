// TakoTakt Atelier : le cœur de la DS seul, sans rien du moteur.
//
//   coeur-temoin <blocs> [projet.sds] [arrêt]
//
// Rend la démo (ou le projet) depuis son départ, <blocs> blocs de 32 trames, en 16 bits stéréo tels
// quels sur la sortie standard ; « arrêt » : le bloc où la lecture s'arrête. Il est compilé comme les
// essais de la DS : c'est la référence à laquelle les essais comparent la console du moteur.
#include <stdio.h>
#include <stdlib.h>

#include "sequenceur.h"
#include "synthe.h"

int main(int argc, char **argv)
{
    static projet_t p;
    long blocs = argc > 1 ? atol(argv[1]) : 0;
    long arret = argc > 3 ? atol(argv[3]) : -1;
    synthe_init();
    synthe_processeur(PROC_MAX);
    projet_defaut(&p);
    if (argc > 2 && argv[2][0])
    {
        static uint8_t octets[65536];
        FILE *f = fopen(argv[2], "rb");
        if (!f)
            return 1;
        size_t n = fread(octets, 1, sizeof(octets), f);
        fclose(f);
        if (!projet_relire(octets, n, &p))
            return 1;
        p.horloge = 0;
    }
    seq_init(&p);
    seq_lecture();
    for (long i = 0; i < blocs; i++)
    {
        int16_t son[2 * BLOC];
        if (i == arret)
            seq_arret();
        moteur_rendre(son, BLOC);
        if (fwrite(son, sizeof(son), 1, stdout) != 1)
            return 1;
    }
    return 0;
}
