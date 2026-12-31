// atelier-lab : les calculs de TakoTakt Lab pour l'app du Mac (S752).
//
//   atelier-lab <carte> <fichier.wav> pluck|talk|pad|tape
//
// « carte » est un dossier qui a takotakt/import/<fichier.wav> ; le son s'écrit dans <carte>/takotakt/sons/ et son nom (sans
// « .son ») sur la sortie standard. Un refus : une ligne « short », « unreadable » ou « full » sur la sortie d'erreur, code 1.
//
// C'est un programme à part, posé à côté du moteur : le Lab garde son son dans des variables, et compile le cœur de la DS à
// sa façon (LABO). Seul ici, il n'a à partager ni les unes ni l'autre.
#include <stdio.h>
#include <string.h>
#include <unistd.h>

#include "ds/carte.h"
#include "ds/micro.h"
#include "ds/plateforme.h"
#include "lab_geste.h"
#include "labo.h"

// Ce que le Lab demande à la machine : une carte, une horloge, et un micro que personne n'ouvre. L'horloge compte ses appels :
// ce qui se calcule par tranches ne dépend pas du temps qu'il prend.
// La carte est le dossier courant : les chemins du Lab sont courts (128 octets), ceux du Mac non.
const char *carte_monter(void) { return "./"; }

static uint32_t tops;
uint32_t horloge_tops(void) { return tops += 1000; }
uint32_t horloge_frequence(void) { return 1000000; }
uint32_t horloge_ms(void) { return horloge_tops() / 1000; }

const capture_t *micro_capture(void) { return NULL; }
uint32_t micro_ecouter(int16_t *pcm, uint32_t max)
{
    (void)pcm;
    (void)max;
    return 0;
}

static int type_de_mot(const char *mot)
{
    static const struct
    {
        const char *mot;
        int type;
    } TYPES[] = { { "pluck", TYPE_PLUCK }, { "talk", TYPE_TALK }, { "pad", TYPE_PAD }, { "tape", TYPE_TAPE } };
    for (unsigned i = 0; i < sizeof(TYPES) / sizeof(TYPES[0]); i++)
        if (!strcmp(mot, TYPES[i].mot))
            return TYPES[i].type;
    return -1;
}

int main(int argc, char **argv)
{
    const int type = argc == 4 ? type_de_mot(argv[3]) : -1;
    if (type < 0)
    {
        fputs("atelier-lab <carte> <fichier.wav> pluck|talk|pad|tape\n", stderr);
        return 2;
    }
    if (chdir(argv[1]))
    {
        fputs("unreadable\n", stderr);
        return 1;
    }
    lab_allumer();
    char cible[FICHIER_MAX];
    const cuit_t fait = lab_geste(argv[2], type, cible);
    if (fait != CUIT_FAIT)
    {
        fputs(fait == CUIT_COURT ? "short\n" : fait == CUIT_PLEIN ? "full\n" : "unreadable\n", stderr);
        return 1;
    }
    puts(cible);
    return 0;
}
