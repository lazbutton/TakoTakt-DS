// Le faux micro : labo/source/ds/micro.h sans la DS, et les sons qu'il entend.

#ifndef FAUX_MICRO_H
#define FAUX_MICRO_H

#include "../source/ds/micro.h"

// ---------------------------------------------------------------------------
// Les sons, fabriqués comme le convertisseur de la DS les rend : 16 364,25 Hz
// (sur une machine forte, le double : prise_freq),
// 12 bits décalés en 16 (des multiples de 16, de −32768 à 32752, l'écrêtage
// compris), un zéro qui n'est pas au milieu, du souffle.

typedef struct
{
    double note, centiemes;     // à la justesse du synthé de la DS (prise.h)
    double hertz;               // sinon (0 : d'après la note)
    uint32_t debut, fin;        // où elle est, en trames
    double attaque, relache;    // en secondes, en droites
    double chute;               // s'éteint d'autant de dB par seconde
    double vibrato;             // en centièmes, à 5,5 Hz
    double derive;              // la hauteur glisse d'autant de centièmes, du début à la fin
    double force;               // la crête, sur 32768 (au-delà : elle écrête)
    const double *harmoniques;  // leurs amplitudes, la première est la note ; nul : une voix
    int nb_harmoniques;
} faux_voix_t;

typedef struct
{
    double souffle;             // l'écart type du bruit, sur 32768
    double zero;                // le zéro du convertisseur
} faux_fond_t;

// Le hasard des essais : la même graine, les mêmes sons.
void faux_graine(uint32_t graine);
double faux_hasard(void);       // 0 à 1
double faux_bruit(void);        // normal, écart type 1

// x[0..nb[ : ajouter un son, puis passer par le convertisseur.
void faux_voix(double *x, uint32_t nb, const faux_voix_t *v);
void faux_frappe(double *x, uint32_t nb, uint32_t debut, double force, double chute_ms, double corps_hz);
void faux_convertir(const double *x, uint32_t nb, const faux_fond_t *f, int16_t *pcm);

// ---------------------------------------------------------------------------
// Ce qu'entend le faux micro. Le son commence 0,3 s après micro_prendre (il
// faut le temps de chanter), et chaque micro_avancer est une image.

typedef enum
{
    FAUX_SILENCE,       // du souffle
    FAUX_VOIX,          // un La3 12 centièmes trop bas, 1,8 s
    FAUX_FRAPPE,        // un coup sur la table
    FAUX_FORT,          // la même voix, qui écrête au gain Mid et plus au Low
    FAUX_COUPS,         // six coups sur la table, en deux secondes
    FAUX_CHANT,         // la même voix, une seconde après l'ouverture, qui ne s'arrête plus
} faux_son_t;

void faux_micro_son(faux_son_t son);
void faux_micro_gain(bool reglable);    // faux : l'ARM7 de BlocksDS (avant micro_ouvrir)

#endif
