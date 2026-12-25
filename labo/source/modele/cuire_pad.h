// TakoTakt Lab : la nappe d'un PAD (fiche T20) : MAKE, par étapes, et ce que la page en
// lit. Sans libnds : compilé aussi sur le Mac.
//
// LA PART. FROM et SPAN, dans ce que REC garde de la prise : FROM se compte depuis
// START, et la part s'arrête à END. (La prise d'un KEEP a son silence devant START : à
// FROM 0, la part commence là où le son commence.) REVERSE et LOOP n'y font rien.
//
// MAKE. Une boucle de LENGTH, faite de morceaux d'une seconde qui se recouvrent de moitié,
// à puissance égale, en rond : le dernier se fond dans le premier comme les autres entre
// eux, il n'y a donc pas de couture à refermer. Chaque morceau est un bout de la part
// étalé par outil_etaler (outils_spectre.h) ; le long de la boucle, ces bouts vont du
// début de la part à sa fin, et reviennent.
//  - SMEAR : la largeur de ce que chaque morceau mélange, d'un huitième de seconde (0 : la
//    nappe suit ce que fait la prise) à toute la part (100 : il n'en reste que la couleur,
//    la même tout du long) ;
//  - TONE : les aigus de −12 à +12 dB, les graves de +6 à −6, de part et d'autre de 900 Hz ;
//  - TUNE Off : telle quelle à la touche de ROOT. On : la part écoutée, puis ramenée juste
//    sur cette touche ; sans note à elle, ou à plus d'un demi-ton, d'après FINE.
// La crête sort toujours au même niveau. Les mêmes échantillons et les mêmes réglages
// redonnent la même nappe, à l'octet. Une machine forte seulement (labo_est_forte).
//
// CE QUI SE GARDE est la prise faite du son (prise_faite, prise_cuite.h), LENGTH secondes
// à prise_freq() :
//   en-tête    ce qui l'a faite, jamais joué : c'est ainsi que la page sait, le son rouvert,
//              si un réglage a changé depuis
//   entrée     8 ms qui mènent à la boucle, montées de zéro : une note part sans claquer
//   boucle     ce qui tourne
//   marge      le début de la boucle, encore : le fichier rouvert à l'autre fréquence, le
//              filtre y lit la suite et non du silence, et la boucle reste sans couture
// Sur la DS, l'en-tête ne survit pas au changement de fréquence : la nappe y est réputée
// celle des réglages, qu'on ne peut de toute façon pas y refaire.

#ifndef MODELE_CUIRE_PAD_H
#define MODELE_CUIRE_PAD_H

#include <stdbool.h>
#include <stdint.h>

#include "labo.h"

// Ce que REC garde de la prise du son en cours, et la part choisie, en trames de la prise
// gardée. Faux : pas de prise ici, ou trop courte pour en faire une nappe (80 ms) ; la part
// est alors vide.
bool pad_part(uint32_t *debut, uint32_t *fin, uint32_t *de, uint32_t *a);

// Faire la nappe du son en cours : pad_commencer, puis pad_avancer à chaque étape (moins
// d'une milliseconde sur le Mac) tant qu'il rend vrai ; à la fin, elle est gardée et le son
// recuit. C'est type_avancer (type.h) qui l'avance, à chaque image et quelle que soit la
// page, et type_finir qui la finit d'un trait avant d'écrire sur la carte. Pendant un rendu,
// ou X tenu sur une autre prise, elle attend pour se poser. Un réglage changé en route ne
// l'arrête pas (elle n'est alors pas « à jour ») ; une autre prise, ou un autre type, si.
typedef enum
{
    PAD_RIEN,
    PAD_IPHONE,             // cette machine ne sait pas faire
    PAD_COURTE,             // la prise est trop courte
    PAD_PLEINE,             // plus de place : seize prises, le poids d'un sample, la mémoire
} pad_refus_t;
bool pad_commencer(void);
bool pad_avancer(void);
bool pad_finir(void);               // d'un trait ; vrai : la nappe est faite
void pad_abandonner(void);          // rien n'a changé, et le refus s'oublie
int pad_avance(void);               // 0 à 100 ; −1 : rien ne se fait
pad_refus_t pad_refus(void);        // pourquoi la dernière ne s'est pas faite

// La boucle de la nappe du son en cours ; NULL : pas faite. Comme prise_faite : à relire.
const int16_t *pad_boucle(uint32_t *trames);
// Elle est celle des réglages et de la prise d'aujourd'hui. Vrai aussi quand on ne sait pas.
bool pad_a_jour(void);

#endif
