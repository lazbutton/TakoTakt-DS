// TakoTakt DS : le WAV, écrit et lu par blocs.
//
// Écrire : 16 bits, un ou deux canaux, la fréquence qu'on donne.
//
//     wav_ecrit_t w;
//     if (wav_creer(&w, chemin, SAMPLE_FREQ_PLEINE, 2))
//     {
//         wav_ecrire(&w, son, trames);        // autant de fois qu'il faut
//         if (!wav_finir(&w))                 // la carte pleine se dit là, une fois
//             remove(chemin);
//     }
//
// Lire : 8, 16, 24 ou 32 bits, ou flottant (32 ou 64 bits), toute fréquence,
// autant de canaux qu'il y en a ; il en sort toujours du 16 bits, un ou deux
// canaux (au-delà, les deux premiers : la gauche et la droite). La fréquence
// ne change pas : à qui lit de rééchantillonner.
//
//     wav_lu_t l;
//     if (wav_ouvrir(&l, chemin) == WAV_OK)
//     {
//         while ((n = wav_lire(&l, bloc, BLOC_TRAMES)) > 0)
//             …                               // n × l.canaux échantillons
//         wav_fermer(&l);
//     }
//
// Rien n'est réservé en mémoire ; un fichier peut être abîmé, coupé ou d'un
// autre format sans danger. Un fichier dont l'en-tête ne dit pas la longueur
// (une écriture interrompue, un enregistrement en flux) se lit jusqu'à son bout.

#ifndef WAV_H
#define WAV_H

#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

#define WAV_ENTETE 44u          // les octets avant les échantillons d'un fichier écrit ici

typedef struct
{
    FILE *f;
    uint32_t frequence;
    uint32_t trames;            // écrites jusqu'ici
    uint8_t canaux;
    bool echec;                 // une écriture a manqué : la suite ne fait rien
} wav_ecrit_t;

// Crée le fichier (celui qui y était s'efface). Faux si le fichier ne s'ouvre
// pas, ou pour autre chose qu'un ou deux canaux : rien à finir alors.
bool wav_creer(wav_ecrit_t *w, const char *chemin, uint32_t frequence, int canaux);
// « trames » trames, leurs canaux entrelacés. Faux dès qu'une écriture a manqué.
bool wav_ecrire(wav_ecrit_t *w, const int16_t *ech, uint32_t trames);
// Écrit les longueurs dans l'en-tête et ferme. Faux si quoi que ce soit a
// manqué depuis le début : le fichier est alors à effacer.
bool wav_finir(wav_ecrit_t *w);
// Ce que pèse un fichier de tant de trames.
uint32_t wav_octets(uint32_t trames, int canaux);

enum
{
    WAV_OK,
    WAV_ABSENT,                 // le fichier ne s'ouvre pas
    WAV_AUTRE,                  // ce n'est pas un WAV
    WAV_FORMAT,                 // un WAV compressé, ou d'un nombre de bits inconnu
    WAV_VIDE,                   // pas une trame dedans (coupé avant elles, ou abîmé)
};

typedef struct
{
    FILE *f;
    uint32_t frequence;         // Hz, telle que l'en-tête la donne
    uint32_t trames;            // la longueur du son
    uint32_t place;             // la prochaine trame lue
    uint8_t canaux;             // ce que rend wav_lire : 1 ou 2
    // Le fichier tel qu'il est.
    uint8_t bits;               // 8, 16, 24, 32 ou 64
    bool flottant;
    uint16_t canaux_fichier, octets_trame;
    long debut;                 // où commencent les échantillons
} wav_lu_t;

int wav_ouvrir(wav_lu_t *l, const char *chemin);    // WAV_… ; rien à fermer si ce n'est pas WAV_OK
// Lit au plus « trames » trames, canaux entrelacés ; rend combien (0 : la fin).
uint32_t wav_lire(wav_lu_t *l, int16_t *ech, uint32_t trames);
// La prochaine trame lue sera celle-ci (au-delà de la fin : la fin).
bool wav_aller(wav_lu_t *l, uint32_t trame);
void wav_fermer(wav_lu_t *l);

#endif
