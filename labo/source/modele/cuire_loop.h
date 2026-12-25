// TakoTakt Lab : la boucle d'une LOOP (fiche T14) : où elle est dans la prise, à
// quel tempo, et ses tranches. Sans libnds : compilé aussi sur le Mac.
//
// TEMPO, BARS, START et END disent la même chose de deux façons : une boucle de
// BARS mesures de quatre temps, au tempo TEMPO, dure de START à END. cuire_loop
// les tient d'accord, dans le geste même :
//  - TEMPO, BARS : START reste, END suit. Trop long pour la prise, TEMPO prend
//    moins de mesures ; BARS s'arrête à ce qui tient, puis revient à 1 ;
//  - START : la boucle glisse, END avec elle ;
//  - END : les mesures restent, c'est TEMPO qui suit (et les mesures quand il
//    sort de 40 à 240) ;
//  - CUTS et COUNT (la page SLICE) disent le même nombre.
//
// D'accord (« juste »), la boucle dure exactement ce que dit TEMPO : END n'est
// qu'au centième de seconde, ses tranches à la trame. Sinon (une prise qu'on n'a
// pas encore calée, END retouché dans REC), START et END font foi, et le tempo se
// compte d'après eux.
//
// Changer de type n'écrit rien : c'est la page qui cale, une fois ouverte
// (loop_caler, loop_compter).

#ifndef MODELE_CUIRE_LOOP_H
#define MODELE_CUIRE_LOOP_H

#include "labo.h"
#include "modele/type.h"

enum { LOOP_SLICES, LOOP_STRETCH, LOOP_SPEED };     // R_LOOP_FOLLOW
#define LOOP_COUPES_HITS 3                          // R_LOOP_CUTS : aux attaques

typedef struct
{
    uint32_t debut, fin;    // en trames de la prise, telle qu'elle est dessinée
    uint32_t longueur;      // ce que durent ses mesures (fin − debut, au bout de la prise près)
    uint32_t milli_bpm;     // son tempo ; 0 : pas de prise
    int mesures;            // 1, 2, 4 ou 8
    bool juste;             // les quatre réglages sont d'accord
} loop_t;
void loop_lire(const son_t *s, loop_t *l);

// Les tranches telles qu'elles se jouent, dans la prise : bords[0] … bords[n].
// Rend n. Des parts égales des mesures, les attaques (Hits), ou les coupes posées
// à la main dans SLICE.
int loop_tranches(const son_t *s, uint32_t bords[TRANCHES_MAX + 1]);

// Le tempo de la prise se sait-il : celui du clic, ou trouvé (prise_tempo), ou déjà
// réglé ; 0 : non.
uint32_t loop_tempo_su(const son_t *s);
// Caler le son en cours sur ce tempo, de « debut » (en trames), en un geste ; les
// mesures : « mesures » si elles tiennent, 0 : au plus près de START à END. Faux :
// rien n'y tient, rien n'a changé.
bool loop_caler(uint32_t milli_bpm, uint32_t debut, int mesures);
// Sans tempo su : TEMPO et BARS d'après START et END, qui ne bougent pas. Ni ligne
// dans l'historique, ni « EDITED » : le son est le même.
void loop_compter(void);

// Ce que FOLLOW fait sur cette machine : Stretch demande une machine forte, la DS
// joue Slices.
int loop_suivi(const son_t *s);
// Le PITCH de PLAY que portent les zones cuites (jeu_loop.c recuit s'il a changé).
int loop_pitch_cuit(void);

#endif
