/* TakoTakt Atelier : la bibliothèque se lie-t-elle comme une app la lierait ? Toutes ses fonctions, depuis du C. Compilé pour
 * iOS par « make -C mac moteur-ios », jamais lancé par un essai. */
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>

#include "atelier_embarque.h"

int main(void) {
    int bouts[2];
    char pourquoi[256] = "";
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, bouts) != 0) return 1;
    atelier_options o = atelier_options_neuves();
    o.drapeaux = ATELIER_SANS_CARTE;
    atelier_moteur *m = atelier_lancer(bouts[1], &o, pourquoi, sizeof pourquoi);
    if (m == NULL) {
        printf("%s\n", pourquoi);
        return 1;
    }
    atelier_veille(m, 1);
    atelier_veille(m, ATELIER_DERRIERE);
    atelier_lecture(m, 1);
    atelier_veille(m, 0);
    atelier_etat e;
    e.taille = sizeof e;
    atelier_regarder(m, &e);
    size_t longueur = 0;
    char *json = atelier_importer((const uint8_t *)"rien", 4, "rien.sds", &longueur);
    printf("%s : %u modules, %s\n", atelier_version(), e.modules, atelier_tourne(m) ? "il tourne" : "il s'est arrete");
    atelier_liberer(json);
    atelier_arreter(m);
    close(bouts[0]);
    return 0;
}
