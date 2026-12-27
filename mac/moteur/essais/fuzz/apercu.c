// TakoTakt Atelier : l'aperçu de la console sous le fuzz (S44). Un .sds accepté, puis dessiné par l'interface de la DS,
// comme le fait atelier-apercu : c'est son code, à son « main » près.
//
// Les octets recouvrent un projet neuf, sauf son en-tête : c'est la relecture de la DS (projet_relire) qui les ramène
// dans leurs bornes, et ce qu'elle laisse passer se dessine.
#include <stddef.h>
#include <stdint.h>
#include <string.h>

#define main apercu_main
#include "../../src/outils/apercu.c"
#undef main

int LLVMFuzzerTestOneInput(const uint8_t *octets, size_t taille)
{
    static projet_t neuf;
    const size_t entete = 8;    // la marque, la version, la taille
    projet_vide(&neuf);
    if (taille > sizeof(neuf) - entete)
        taille = sizeof(neuf) - entete;
    memcpy((uint8_t *)&neuf + entete, octets, taille);
    if (!projet_relire((const uint8_t *)&neuf, sizeof(neuf), &projet))
        __builtin_trap();
    allumer();
    return 0;
}
