// Les outils du temps (fiche E05) : d'une prise (16 bits, mono), une autre.
//
//   outil_etirer            plus longue ou plus courte, à la même hauteur
//   outil_transposer        plus haut ou plus bas, à la même durée ; le timbre
//                           d'une voix gardé si on le demande
//   outil_accorder          les deux à la fois pour une voix ou un instrument
//                           seul : des grains posés sur les périodes de sa note
//   outil_tempo             le tempo d'une boucle, ses temps, où ils commencent
//   outil_caler             l'étirement qui met une boucle sur tant de temps
//                           d'un autre tempo
//   outil_reechantillonner  d'une fréquence à une autre
//
// Tous s'emploient de la même façon, par étapes, pour que l'écran suive :
//
//   static outil_temps_t o;                        // des zéros au départ
//   if (!outil_etirer(&o, pcm, nb, prise_freq(), 150.0f))
//       …o.etat dit pourquoi (TEMPS_TROP_COURT…)
//   à chaque image, plusieurs fois, tant qu'il reste de l'image :
//       outil_temps_avancer(&o);                   // faux : plus rien à faire
//       …o.avance, de 0 à 100
//   if (o.etat == TEMPS_FINI)
//       neuve = outil_temps_prendre(&o, &nb_neuve);  // à l'appelant, free()
//   outil_temps_oublier(&o);                       // toujours permis
//
// Ou d'un trait : outil_temps_finir(&o). Lancer un outil abandonne celui
// d'avant. « pcm » est recopié au lancement : l'appelant peut l'oublier.
// Un seul fil à la fois par outil_temps_t ; plusieurs outil_temps_t peuvent
// travailler ensemble.
//
// La fréquence n'est là que pour compter les millisecondes (sauf pour
// rééchantillonner) : 16 364 ou 32 728, comme prise_freq(). Une hauteur gardée
// l'est par rapport à elle-même : ROOT et FINE de la prise valent encore après
// outil_etirer et outil_caler ; après outil_transposer, ROOT et FINE montent
// d'autant.
//
// Ce que ça prend, mesuré sur le Mac pour 60 s à 32 728 Hz (pas sur l'iPhone) :
// étirer à 200 %, 0,4 s ; transposer, 0,6 s, et 1,4 à 2,9 s en gardant le
// timbre ; accorder, 0,5 s ; le tempo, 0,07 s ; rééchantillonner, 0,1 s. Une
// étape, 0,2 à 0,6 ms, 4 au plus (16 pour la dernière du tempo). En mémoire,
// pendant le travail : 4 octets par trame donnée, 4 par trame rendue (la
// transposition : par trame étirée), puis 2 par trame rendue : 24 Mo au plus fort.
//
// Une machine forte seulement (MACHINE_FORTE de coeur/commun.h) : du calcul
// flottant et de la mémoire. Sur la DS et la 3DS, tous répondent faux, etat
// vaut TEMPS_ABSENT, et le code n'y pèse que ces refus.

#ifndef OUTILS_TEMPS_H
#define OUTILS_TEMPS_H

#include <stdbool.h>
#include <stdint.h>

typedef enum
{
    TEMPS_RIEN,             // aucun outil lancé, ou oublié
    TEMPS_EN_COURS,
    TEMPS_FINI,             // le résultat est là
    // Les refus :
    TEMPS_ABSENT,           // cette machine ne sait pas faire
    TEMPS_TROP_COURT,       // moins de TEMPS_MS_MIN
    TEMPS_TROP_LONG,        // plus de TEMPS_TRAMES_MAX, à l'entrée ou à la sortie
    TEMPS_HORS_BORNES,      // un réglage hors de ce que l'outil sait faire
    TEMPS_MEMOIRE,          // plus de mémoire
} temps_etat_t;

#define TEMPS_MS_MIN        70              // le plus court des sons qu'on étire
#define TEMPS_TRAMES_MAX    (1u << 24)      // 8 min 32 s à 32 kHz
#define TEMPS_ETIRER_MIN    50.0f           // pour cent
#define TEMPS_ETIRER_MAX    200.0f
#define TEMPS_CENTIEMES_MAX 1200            // un octave, en plus ou en moins
#define TEMPS_BPM_MIN       60.0f           // ce que cherche outil_tempo
#define TEMPS_BPM_MAX       220.0f

// Ce que outil_tempo a trouvé.
typedef struct
{
    bool trouve;            // faux : pas de pulsation (une nappe, une voix) ;
                            // bpm et temps sont alors la meilleure façon de
                            // compter toute la prise, entre 85 et 170
    float bpm;
    int confiance;          // 0 à 100 : combien le son se ressemble d'un temps à l'autre
    int temps;              // le nombre de temps entre debut et fin
    uint32_t debut, fin;    // la boucle proposée, en trames : du premier temps à la fin du dernier
    bool entiere;           // la prise est déjà une boucle juste (debut 0, fin nb)
} temps_boucle_t;

typedef struct
{
    // À lire
    temps_etat_t etat;
    int avance;             // 0 à 100
    float gain;             // 1, ou ce qui a baissé le résultat entier pour que
                            // ses crêtes tiennent dans 16 bits
    int part_note;          // outil_accorder : 0 à 100, la part du son où il a
                            // trouvé une note. Sous 30, prendre outil_etirer
                            // ou outil_transposer.
    temps_boucle_t boucle;  // outil_tempo

    // Le reste est à outils_temps.c
    struct temps_travail *travail;
} outil_temps_t;

// pour_cent : TEMPS_ETIRER_MIN à TEMPS_ETIRER_MAX (200 : deux fois plus long).
// La sortie a exactement nb × pour_cent / 100 trames, arrondi. Les attaques
// restent nettes, chacune à sa place étirée ; le début et la fin gardent leur
// niveau. Pour tout : une boucle, une nappe, un morceau.
bool outil_etirer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, float pour_cent);

// centiemes : ± TEMPS_CENTIEMES_MAX (100 par demi-ton). nb trames en sortent.
// garder_timbre : les formants restent où ils sont (une voix reste la même
// personne) ; faux : tout monte ou descend ensemble, comme une bande.
bool outil_transposer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, int centiemes, bool garder_timbre);

// Les deux à la fois, dans le temps et non au spectre : plus net sur une voix,
// une basse, une flûte ; UNE note à la fois (pas d'accord, pas de batterie).
// Les formants restent toujours où ils sont : un son sans harmoniques (un
// sinus, un sifflement) s'étire bien, mais transposé, il s'éteint.
bool outil_accorder(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, float pour_cent, int centiemes);

// Rien n'en sort que o->boucle (outil_temps_prendre rend NULL). Un tempo peut
// toujours se compter au double ou à la moitié : à l'écran de le proposer
// (bpm × 2 et temps × 2, ou l'inverse).
bool outil_tempo(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq);

// Une boucle de la prise mise sur « temps » temps (quatre par mesure) à
// « bpm » : ce qu'on donne est la boucle, toute la boucle et rien d'autre ; à
// partir d'outil_tempo : pcm + boucle.debut, boucle.fin − boucle.debut. La
// sortie a exactement temps_trames(temps, bpm, freq) trames. L'étirement peut
// aller du quart au quadruple.
bool outil_caler(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, int temps, float bpm);
uint32_t temps_trames(int temps, float bpm, double freq);

// De la fréquence « de » à « vers » (4 000 à 192 000 Hz) : nb × vers / de
// trames. Plat jusqu'à 83 % de la moitié de la plus basse des deux ; ce que la
// nouvelle fréquence ne peut pas porter est ôté (80 dB), rien ne se replie.
// Pas de longueur minimale. Un fichier de 44 100 Hz : (…, 44100, prise_freq()).
bool outil_reechantillonner(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double de, double vers);

// Une étape. Vrai : il en reste.
bool outil_temps_avancer(outil_temps_t *o);
// Toutes ; vrai si le résultat est là.
bool outil_temps_finir(outil_temps_t *o);
// Le résultat, une seule fois : à l'appelant, qui le rendra par free(). NULL
// si l'outil n'a pas fini.
int16_t *outil_temps_prendre(outil_temps_t *o, uint32_t *nb);
// Tout rendre, à tout moment ; l'état redevient TEMPS_RIEN.
void outil_temps_oublier(outil_temps_t *o);

#endif
