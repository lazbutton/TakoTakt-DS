// TakoTakt Lab, essais : le déroulé qui mesure la charge (make -C labo CHARGE=1,
// ds/deroule.c), sur la fausse DS. Il ne mesure rien ici ; il va au bout, passe par
// chaque module et chaque page, et le dit.

#define LABO_CHARGE 1
#include "../source/ds/deroule.c"

#include <unistd.h>

#include "banc.h"
#include "faux_carte.h"

int main(void)
{
    banc_titre("le déroulé de la mesure");
    faux_carte_vider();
    banc_demarrer();
    fflush(stderr);
    int avant = dup(2);
    freopen("build/deroule.txt", "w", stderr);
    deroule_debut();
    int voix = 0, images = 0;
    for (; images < 15000 && !M.fini; images++)
    {
        deroule_tache();
        banc_image(0, false, 0, 0);
        voix = labo_voix() > voix ? labo_voix() : voix;
        VERIFIER(labo_voix() <= labo_voix_direct(son()), "%d voix, %d au plus", labo_voix(), labo_voix_direct(son()));
    }
    fflush(stderr);
    dup2(avant, 2);
    VERIFIER(M.fini, "il ne finit pas");
    VERIFIER(voix == VOIX_DIRECT && phrase_joue(), "la phrase : %d voix au plus", voix);
    // Une ligne par son et par page, puis le bilan et « Fini », que mesurer.sh attend.
    FILE *f = fopen("build/deroule.txt", "r");
    char ligne[200], derniere[200] = "";
    int lignes = 0, cuissons = 0;
    while (f && fgets(ligne, sizeof(ligne), f))
    {
        lignes += strstr(ligne, "total") != NULL;
        cuissons += strstr(ligne, "prete en") != NULL;
        strcpy(derniere, ligne);
        VERIFIER(!strchr(ligne, '%'), "melonDS chercherait une variable : %s", ligne);
    }
    if (f)
        fclose(f);
    // (Toutes les pages qui ont un dessin, celles d'une prise à la fin ; pas Record, qui
    // fait taire le Lab.)
    int pages = 0;
    for (int i = 0; i < pages_nb(); i++)
        pages += pages_n(i)->dessiner != NULL;
    VERIFIER(son()->source == SOURCE_PRISE && prise_cuite(), "la prise n'est pas posée");
    VERIFIER(lignes == NB_SONS + pages - 1 + NB_JEUX && !strncmp(derniere, "Fini", 4), "%d lignes, la dernière : %s", lignes, derniere);
    VERIFIER(cuissons == NB_CUISSONS && type_avance() < 0, "%d cuissons mesurées", cuissons);
    VERIFIER(!strcmp(ui_essai_lecture(0), "WORST LOAD"), "à l'écran : %s", ui_essai_lecture(0));
    printf("  %d images : %d s sur la DS\n", images, images / 60);
    return banc_bilan("deroule");
}
