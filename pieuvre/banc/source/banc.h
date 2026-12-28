// Ce que partagent les morceaux du banc : le chronomètre, et chacun son entrée.
#ifndef BANC_H
#define BANC_H
#include <nds.h>
#include <stdio.h>
static inline void debut(void) { cpuStartTiming(0); }
static inline unsigned us(int fois) { return (unsigned)(timerTicks2usec(cpuEndTiming()) / (unsigned)fois); }
#define TOURS 10
void banc_poulpe(void);
void banc_moments(void);
void banc_pas(void);
void banc_accords(void);
void banc_lecture(void);
void banc_midi(void);
void banc_projet(void);
void banc_jouer(void);
void banc_tenir(void);
void banc_son(void);
void banc_env(void);
void banc_sons(void);
void banc_futs(void);
#endif
