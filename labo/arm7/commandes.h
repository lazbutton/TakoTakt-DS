// Ce que se disent les deux processeurs, en plus de libnds : le gain du micro.
// Lu par l'ARM7 du Lab (source/main.c) et par le micro (../source/ds/micro.c).

#ifndef LABO_COMMANDES_H
#define LABO_COMMANDES_H

// Un canal que ni libnds, ni maxmod, ni TakoTakt DS ne prennent.
#define CANAL_LABO FIFO_USER_01

// ARM7 → ARM9, une fois, au démarrage : « c'est moi, le gain se règle ».
// L'ARM7 tout fait de BlocksDS ne le dit pas : le Lab garde alors le gain fixe.
#define LABO_ARM7_LA 0x4C41

// ARM9 → ARM7.
#define LABO_MICRO_OUVERT 0x100     // + le gain, 0 à 3 (20, 40, 80, 160 fois)
#define LABO_MICRO_FERME  0x200

#endif
