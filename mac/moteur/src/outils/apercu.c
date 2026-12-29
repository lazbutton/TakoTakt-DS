// TakoTakt Atelier : les deux écrans de la DS pour un projet, dessinés par le code de la DS.
//
//   atelier-apercu <x.sds> <x.png>
//
// L'interface que porte la DS (pieuvre/source, depuis le 28 décembre 2026 ; avant, source/ds/ui.c), le cœur du jeu et
// la fausse DS de ses essais (essais/faux_ds.c), compilés tels quels : la console s'allume sur le projet, à l'arrêt, et
// le stylet touche l'onglet Pas, comme dans l'essai d'interface de la DS (essais/interface.c). Pour la démo, l'image est
// donc sa capture, pieuvre/essais/captures/interface/captures/pas.png, octet pour octet ; c'est essais/png.c qui l'écrit
// (512 × 780 : l'écran du haut, 12 lignes noires, l'écran du bas).
//
// Un programme à part : le cœur garde son état dans des variables globales, et celui du moteur est
// compilé pour 32 voix (NB_VOIX_MAX) ; ici, c'est celui de la DS.
//
// Sortie : 0, l'image est écrite ; 1, le projet est illisible ou l'image n'a pas pu s'écrire (dit sur la
// sortie d'erreur) ; 2, mal appelé.
#include <errno.h>
#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "../../../../essais/faux_ds.h"
#include "../../../../pieuvre/essais/ecran_hote.h"
#include "../../../../pieuvre/source/trait/couleurs.h"
#include "../../../../pieuvre/source/ui/cadence.h"
#include "../../../../pieuvre/source/ui/dessin.h"
#include "../../../../source/coeur/sequenceur.h"
#include "../../../../source/coeur/synthe.h"
#include "../../../../source/ds/plateforme.h"
#include "../../../../source/ds/ui.h"
#include "../../../../source/ds/ui_ids.h"

// Le logo part au bout d'une seconde et demie (ACCUEIL_IMAGES, ui.c) ; ensuite l'écran est posé.
#define IMAGES 100
// Une image de la DS : 1/60 s, et les trames de son qu'elle compte (comme essais/interface.c).
#define IMAGE_US 16667
#define IMAGE_TRAMES 546
// Un projet fait moins de 4 Ko : au-delà, ce n'en est pas un.
#define FICHIER_OCTETS_MAX 65536

static projet_t projet;
static config_t config;

static int lire(const char *chemin)
{
    static uint8_t octets[FICHIER_OCTETS_MAX + 1];
    FILE *f = fopen(chemin, "rb");
    if (!f)
    {
        fprintf(stderr, "atelier-apercu : %s : %s\n", chemin, strerror(errno));
        return 0;
    }
    size_t n = fread(octets, 1, sizeof(octets), f);
    int rate = ferror(f);
    fclose(f);
    if (rate || n > FICHIER_OCTETS_MAX || !projet_relire(octets, n, &projet))
    {
        fprintf(stderr, "atelier-apercu : %s : le projet de la DS est illisible\n", chemin);
        return 0;
    }
    // Ses samples sont sur la carte, que ce programme ne voit pas : nommés, la DS dirait par-dessus la page qu'ils
    // manquent. L'app, elle, sait s'ils sont là, et le dit.
    memset(projet.samples, 0, sizeof(projet.samples));
    memset(projet.samples2, 0, sizeof(projet.samples2));
    memset(projet.samples_futs, 0, sizeof(projet.samples_futs));
    return 1;
}

// L'image est un écran arrêté : un dessin n'attend pas son tour pour se refaire.
static void image(bool stylet, int x, int y)
{
    cadence_libre = true;
    int16_t son[2 * IMAGE_TRAMES];
    faux_entrees(0, stylet, x, y);
    moteur_rendre(son, IMAGE_TRAMES);
    faux_temps(IMAGE_US);
    reseau_tache();
    ui_tache();
    ui_dessiner(HAUT);
    ui_dessiner(BAS);
    dessin_envoyer();
}

static void allumer(void)
{
    synthe_init();
    config_defaut(&config);
    faux_carte(true);
    faux_reseau_init();
    seq_init(&projet);
    ensemble_init(&projet);
    ui_init(&projet, &config);
    dessin_init();
    zones_oublier(HAUT);
    zones_oublier(BAS);
    for (int i = 0; i < IMAGES; i++)
        image(false, 0, 0);
    int x, y;
    if (ui_essai_centre(W_ONGLET, PAGE_PAS, &x, &y))
        for (int i = 0; i < 6; i++)
            image(i < 2, x, y);
}

// Un pixel de cette interface est un octet, sa clarté et sa teinte ; png_ecrire prend les seize bits de la DS (comme
// pieuvre/essais/pont.c).
static const uint16_t *seize_bits(int ecran)
{
    static uint16_t pixels[2][ECRAN_H * ECRAN_L];
    const uint8_t *de = (const uint8_t *)ecran_image[ecran];
    for (int i = 0; i < ECRAN_H * ECRAN_L; i++)
        pixels[ecran][i] = (uint16_t)(0x8000 | couleur(de[i], accent_hote));
    return pixels[ecran];
}

// png_ecrire ne dit pas si l'écriture a échoué : une image entière finit par son morceau IEND.
static int entiere(const char *chemin)
{
    static const uint8_t FIN[12] = { 0, 0, 0, 0, 'I', 'E', 'N', 'D', 0xAE, 0x42, 0x60, 0x82 };
    uint8_t fin[sizeof(FIN)];
    FILE *f = fopen(chemin, "rb");
    int bon = f && !fseek(f, -(long)sizeof(FIN), SEEK_END) && fread(fin, sizeof(fin), 1, f) == 1 &&
              !memcmp(fin, FIN, sizeof(FIN));
    if (f)
        fclose(f);
    return bon;
}

int main(int argc, char **argv)
{
    if (argc != 3)
    {
        fprintf(stderr, "atelier-apercu <x.sds> <x.png>\n");
        return 2;
    }
    if (!lire(argv[1]))
        return 1;
    allumer();
    remove(argv[2]);
    png_ecrire(argv[2], seize_bits(HAUT), seize_bits(BAS), 2);
    if (!entiere(argv[2]))
    {
        fprintf(stderr, "atelier-apercu : %s : l'image ne s'écrit pas\n", argv[2]);
        return 1;
    }
    return 0;
}
