// TakoTakt Lab : point d'entrée.
//
// Comme TakoTakt DS : la boucle se réveille toutes les millisecondes (TIMER1)
// et à chaque image ; elle remplit le son, et à chaque image lit les touches
// et redessine un écran sur deux. Le son est calculé dans cette boucle (flux
// maxmod en mode manuel), jamais dans une interruption.
//
// Le dessin ne fait pas décrocher le son : il se fait par zones (dessin.h), et
// avant chaque zone redessinée le son est rempli (dessin_pause), au plus
// toutes les 2 ms. Voir labo/LISEZMOI.md, « Le dessin et le son ».

#include <nds.h>

#include "ds/carte.h"
#include "ds/dessin.h"
#include "ds/plateforme.h"
#include "modele/phrase.h"
#include "modele/son.h"
#include "moteur/moteur.h"
#include "ui/pages.h"

static volatile bool image;

static void retour_vertical(void)
{
    image = true;
}

static void milliseconde(void)
{
}

// Pendant le dessin : remplir le son, au plus toutes les 2 ms (un appel plus
// fréquent calculerait des morceaux trop petits).
static void son_si_besoin(void)
{
    static uint32_t dernier;
    uint32_t t = horloge_tops();
    if (t - dernier >= horloge_frequence() / 500)
    {
        dernier = t;
        audio_tache();
    }
}

int main(int argc, char **argv)
{
    (void)argc;
    (void)argv;
    defaultExceptionHandler();

    dessin_init();
    kit_init();
    horloge_init(milliseconde);
    labo_init();
    carte_init();
    son_demarrer();
    ui_init();
    audio_init();
#ifdef LABO_CHARGE
    // make CHARGE=1 : l'accord d'essai tenu dès le démarrage, pour lire la
    // charge du processeur (écrite en bas de l'écran du haut) sans rien toucher.
    phrase_lancer();
    labo_note_on(60, 100);
    labo_note_on(64, 100);
#endif

    dessin_pause = son_si_besoin;
    synthe_attente = son_si_besoin;
    irqSet(IRQ_VBLANK, retour_vertical);
    irqEnable(IRQ_VBLANK);

    uint32_t numero = 0;
    while (1)
    {
        // Le temps passé à attendre est le temps libre ; le son est mesuré
        // dans son rappel (ds/audio.c), l'écran ici.
        uint32_t t0 = horloge_tops();
        swiIntrWait(1, IRQ_VBLANK | IRQ_TIMER1);
        charge_ajouter(CHARGE_LIBRE, horloge_tops() - t0);
        audio_tache();

        if (image)
        {
            image = false;
            t0 = horloge_tops();
            uint32_t s0 = audio_tops_son();
            dessin_envoyer();
            ui_tache();
            // Un écran sur deux à chaque image : 30 images par seconde chacun,
            // la moitié du dessin à faire à chaque fois. Le son rempli entre
            // deux zones n'est pas compté dans l'écran.
            ui_dessiner(numero++ & 1);
            charge_ajouter(CHARGE_ECRAN, horloge_tops() - t0 - (audio_tops_son() - s0));
            audio_tache();
        }
    }
}
