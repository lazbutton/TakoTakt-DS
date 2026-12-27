// TakoTakt : passer d'un jeu à l'autre sur la DS, sans repasser par le menu de
// la carte.
//
// Les deux jeux sont deux ROM (takotakt.nds, takotakt-lab.nds) et la DS n'en
// tient qu'une en mémoire : celle qui tourne lit l'autre sur la carte, puis lui
// laisse la console, comme si on l'avait lancée du menu. Ce qu'un jeu veut
// retrouver au retour, il l'écrit sur la carte avant de partir (les
// « reprises » : stockage_reprise_garder, carte_reprise_garder).
//
// La DS seulement. Sur l'iPhone, les deux jeux vivent dans la même app et la
// coque passe de l'un à l'autre (ios/TakoTaktDS/jeux.c) ; la 3DS n'a pas le
// Lab : autre_jeu_ici y est faux, et rien ne se montre.

#ifndef AUTRE_JEU_H
#define AUTRE_JEU_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define ROM_TAKOTAKT "takotakt.nds"
#define ROM_LAB "takotakt-lab.nds"
#define AUTRE_CHEMIN 256

enum
{
    AUTRE_PRET,         // en mémoire : autre_jeu_partir
    AUTRE_ILLISIBLE,    // la carte, ou un fichier abîmé
    AUTRE_MEMOIRE,      // pas la place de le lire à côté de celui qui tourne
};

// Cette machine sait-elle passer d'une ROM à l'autre ? (Une DS, ou une DSi en
// mode DS : c'est ainsi qu'une R4 la lance.)
bool autre_jeu_ici(void);
// Où est « rom » sur la carte : à côté de celle qui tourne (si son lanceur l'a
// dit), à la racine, ou dans un des dossiers de la racine. Faux : pas là.
bool autre_jeu_trouver(const char *rom, char chemin[AUTRE_CHEMIN]);
// La lire en mémoire (moins d'une seconde dans l'émulateur ; pas mesuré sur une
// R4), le son rempli entre deux morceaux (synthe_attente) : AUTRE_… ; rien
// d'autre n'a changé. Il lui faut 0,8 Mo : rendre avant ce qui peut l'être.
int autre_jeu_charger(const char *chemin);
void autre_jeu_oublier(void);   // on ne part plus : la mémoire est rendue
// Partir (après AUTRE_PRET). On n'en revient pas : tout doit être sur la carte,
// les fichiers fermés, le réseau quitté. (Dans les essais, on en revient.)
void autre_jeu_partir(void);

// L'en-tête d'une ROM : où sont ses deux programmes, où ils vont.
#define ROM_ENTETE 0x200
typedef struct
{
    uint32_t place, entree, vers, octets;   // dans le fichier ; où il commence ; où il se charge ; sa taille
} rom_programme_t;
// Faux : ce n'est pas une ROM entière de « taille » octets, ou elle ne se
// charge pas là où nous savons la mettre.
bool autre_jeu_entete(const uint8_t entete[ROM_ENTETE], uint32_t taille, rom_programme_t *arm9, rom_programme_t *arm7);

#endif
