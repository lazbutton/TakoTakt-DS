// Le couvercle passe-t-il tout le long du mouvement ? La place la plus serrée entre lui (et ce qu'il porte) et le bac.
#include "commun.h"
int main(void)
{
    grilles();
    for (float o = 0; o <= 100.01f; o += 4) {
        poser(o); float pire = 99, ou[3] = { 0 };
        // les points de la grille du couvercle qui sont dans la matière, à moins d'un demi-millimètre de la surface
        for (int k = 0; k < haut.n[2]; k++) for (int j = 0; j < haut.n[1]; j++) for (int i = 0; i < haut.n[0]; i++) {
            float d = haut.v[(k * haut.n[1] + j) * haut.n[0] + i]; if (d > .1f || d < -1.2f) continue;
            float p[3] = { haut.o[0] + i, haut.o[1] + j, haut.o[2] + k }, q[3]; vers_monde(p, q);
            float e = lire(&bas, q, 0); if (e < pire) pire = e, memcpy(ou, q, 12);
            if (q[2] < pire) pire = q[2], memcpy(ou, q, 12);
        }
        printf("ouvert %3.0f : levée %4.1f mm, %4.1f°, place %.2f mm en (%.0f, %.0f, %.0f)\n", o, levee_de(o), angle_de(o), pire, ou[0], ou[1], ou[2]);
    }
    return 0;
}
