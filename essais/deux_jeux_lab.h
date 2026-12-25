// TakoTakt DS : essais des deux jeux de l'app iPhone, ce que l'essai fait
// faire au Lab (deux_jeux_lab.c, compilé dans sa bibliothèque).

#ifndef DEUX_JEUX_LAB_H
#define DEUX_JEUX_LAB_H

#include <stdbool.h>
#include <stdint.h>

#include "../ios/TakoTaktDS/Pont.h"
#include "../source/coeur/synthe.h"

typedef struct
{
    bool ok;                // enregistré
    char fichier[32];       // sans « .son »
    char nom[32];           // le son en cours
    bool sample;            // sa forme sur la carte : un sample, sinon un patch
    int zones;              // du sample
    int touche;             // celle de la première zone (lab_essai_type)
    uint32_t poids;         // du sample, en octets, tel qu'il part sur la carte
    uint32_t nappe;         // dont la nappe d'un nuage
    int cycles;             // de sa table d'ondes ; 0 : ce n'en est pas une
    patch_t patch;          // le patch écrit avec lui (les 40 réglages d'un patch, le patch neutre d'un sample
                            // rendu, le patch entier d'une prise)
} lab_bilan_t;

// Un préréglage retouché, nommé et enregistré : un patch.
LAB_VISIBLE lab_bilan_t lab_essai_patch(const char *usine, const char *nom, int coupure);
// Un préréglage poussé (SPACE et STACK), rendu en sample, enregistré.
LAB_VISIBLE lab_bilan_t lab_essai_rendu(const char *usine, const char *nom, int zones);
// Une prise, comme la page Record : le Lab se tait et ouvre le micro (faux :
// il ne répond pas) ; elle part ; ce que le micro a donné entre dans la
// capture (rend les trames prises) ; elle s'arrête, est traitée, gardée
// (KEEP), nommée et enregistrée.
LAB_VISIBLE bool lab_essai_micro_ouvrir(void);
LAB_VISIBLE void lab_essai_micro_prendre(void);
LAB_VISIBLE uint32_t lab_essai_micro_avancer(void);
LAB_VISIBLE lab_bilan_t lab_essai_micro_garder(const char *nom);
// Des prises chantées par l'essai (une note chacune, 32 kHz), traitées et gardées
// comme celles du micro. Un nuage : une prise lue par grains, réglée comme dans la
// page GRAIN. Un kit : « nb » prises, chacune sur sa touche (TAKES › Kit), à partir de
// KIT_NOTE ; la prise k chante à lab_essai_kit_freq(k) Hz.
LAB_VISIBLE lab_bilan_t lab_essai_nuage(const char *nom);
LAB_VISIBLE lab_bilan_t lab_essai_kit(const char *nom, int nb);
LAB_VISIBLE double lab_essai_kit_freq(int k);
// Une prise de « nb » coups (quatre au plus : une mesure à 120), le coup k à
// lab_essai_kit_freq(k) Hz, gardée en KIT (le deuxième accordé une octave plus haut) ou
// en LOOP (une tranche par coup).
LAB_VISIBLE lab_bilan_t lab_essai_type(const char *nom, bool boucle, int nb);
// Une prise d'une seconde (un Mi chanté ; pour la corde, un coup sec), gardée en table
// d'ondes, en corde ou en bande lue deux fois moins vite ; puis en note, en mots (à plat),
// en nuage (sa nappe pour la DS derrière elle) et en nappe (MAKE, deux secondes, que
// l'enregistrement finit).
enum { LAB_VAGUE, LAB_CORDE, LAB_BANDE, LAB_AIR, LAB_MOTS, LAB_NUAGE, LAB_NAPPE };
LAB_VISIBLE lab_bilan_t lab_essai_matiere(const char *nom, int quoi);
// Un WAV de takotakt/import/, comme la page IMPORT : listé, regardé, importé, gardé
// en son neuf. Rien ne s'enregistre.
typedef struct
{
    bool liste, ok;         // la page le montre ; il est devenu la prise du son en cours
    int refus;              // IMPORT_…
    int canaux;
    uint32_t frequence, trames;     // du fichier
    uint32_t prise;         // de la prise gardée
} lab_import_t;
LAB_VISIBLE lab_import_t lab_essai_importer(const char *fichier);
// Le son en cours, sans rien faire.
LAB_VISIBLE lab_bilan_t lab_essai_son(void);
// Les voix qui sonnent.
LAB_VISIBLE int lab_essai_voix(void);
// Ce que la coque dit au Lab, lu comme il le lit : d'un seul trait dans le fil
// de sa console, pour que sa boucle ne lise rien entre-temps. Rend le nombre
// de vérifications passées ; « rate » : la première qui échoue, ou NULL.
LAB_VISIBLE int lab_essai_pince(const char **rate);
LAB_VISIBLE bool lab_essai_casque(void);
LAB_VISIBLE bool lab_essai_coque(int quoi, const char *fichier);
// La liste de dessin du Lab : celles qui ont été rejouées en pixels, celles
// qui n'ont pas redonné l'écran.
LAB_VISIBLE int lab_essai_listes(int *ecarts);

#endif
