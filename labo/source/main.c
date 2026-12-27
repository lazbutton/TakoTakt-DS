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

#include <stdio.h>
#ifdef ESSAI_SAUTS
#include <stdlib.h>
#endif

#include <nds.h>

#include "ds/carte.h"
#include "ds/dessin.h"
#include "ds/deroule.h"
#include "ds/plateforme.h"
#ifdef ESSAI_SAUTS
#include "modele/prise_cuite.h"
#include "modele/type.h"
#endif
#include "modele/son.h"
#include "moteur/moteur.h"
#include "ui/pages.h"

#ifdef LABO_CHARGE
#define PART(p) deroule_part(p)
#else
#define PART(p) ((void)0)
#endif

// Remplir le son ; la mesure de la charge relève le temps passé sans le faire, et où.
static inline void son_remplir(const void *ici)
{
#ifdef LABO_CHARGE
    deroule_trou(ici);
    audio_tache();
    deroule_trou(NULL);
#else
    (void)ici;
    audio_tache();
#endif
}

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
        son_remplir(__builtin_return_address(0));
    }
}

// De retour de TakoTakt DS (ui/tako.c) : le son qu'on avait ouvert.
static void revenir(void)
{
    static son_t s;
    char quoi[NOM_MAX + 8];
    if (!carte_reprise(&s))
        return;
    snprintf(quoi, sizeof(quoi), "%s loaded", s.nom);
    son_charger(&s, quoi);
}

#ifdef ESSAI_SAUTS
// make SAUTS=1 : passer à TakoTakt DS tout seul, une seconde après le démarrage,
// comme la case de la carte du son (outils/sauts.sh compte les allers et retours).
// Au premier passage, avec le son le plus lourd qui soit : des prises de quatre
// secondes tant qu'il en tient, enregistré ; il doit se rouvrir à chaque retour.
static void sauter(void)
{
    static int images;
    if (++images != 60)
        return;
    consoleDebugInit(DebugDevice_NOCASH);
    if (son()->source != SOURCE_PRISE)
    {
        static prise_t p;
        const uint32_t nb = 4 * prise_freq();
        int16_t *pcm = malloc(nb * sizeof(int16_t));
        for (uint32_t i = 0; pcm && i < nb; i++)
            pcm[i] = (int16_t)((i * 440 * 4 & 0xFFFF) - 32768) / 2;
        prise_traiter(&p, pcm, nb, DEPART_TENU);
        son_t s;
        son_init(&s);
        char fichier[FICHIER_MAX];
        bool la = prise_garder(&p, &s);
        son_charger(&s, "Take 1 kept");
        while (la && prises_ajouter(&p) == PRISE_AJOUTEE)
            ;
        free(pcm);
        son_regler(R_TYPE, TYPE_KIT);
        son_nommer("Lourd");
        la = la && carte_enregistrer(son(), fichier);
        son_marquer(false);
        fprintf(stderr, "  un son lourd %s\n", la ? "enregistre" : "PAS enregistre");
    }
    fprintf(stderr, "TakoTakt Lab : son %s, %d prises\n", son()->nom, prises_nb(son()));
    tako_demander();
}
#endif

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
    revenir();
    ui_init();
    audio_init();

    dessin_pause = son_si_besoin;
    synthe_attente = son_si_besoin;
#ifdef LABO_CHARGE
    deroule_debut();
#endif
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
        son_remplir(main);

        if (image)
        {
            image = false;
            t0 = horloge_tops();
            uint32_t s0 = audio_tops_son();
            PART(-1);
            dessin_envoyer();
            PART(PART_ENVOI);
#ifdef LABO_CHARGE
            deroule_tache();
#endif
            ui_tache();
            PART(PART_TACHES);
            // Un écran sur deux à chaque image : 30 images par seconde chacun,
            // la moitié du dessin à faire à chaque fois. Le son rempli entre
            // deux zones n'est pas compté dans l'écran.
            ui_dessiner(numero++ & 1);
            PART(numero & 1 ? PART_HAUT : PART_BAS);
            charge_ajouter(CHARGE_ECRAN, horloge_tops() - t0 - (audio_tops_son() - s0));
            son_remplir(main);
#ifdef ESSAI_SAUTS
            sauter();
#endif
        }
    }
}
