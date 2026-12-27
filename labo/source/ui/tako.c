// TakoTakt Lab : passer à TakoTakt DS, sur la DS (../source/ds/autre_jeu.h).
//
// Les deux jeux sont deux ROM. La case TAKOTAKT DS de la carte du son (plan.c)
// lance l'autre, qui est sur la même carte SD. Le Lab s'arrête là : ce qui n'est
// pas enregistré se demande d'abord (sound_perdre), et le son se rouvre au retour
// (carte_reprise). Sur l'iPhone, la coque échange les deux jeux : pas de case.
//
// Lire la ROM arrête l'écran moins d'une seconde : le bandeau du haut le dit
// quelques images avant, le temps aussi que les notes s'éteignent.

#include <stdio.h>

#include "ds/autre_jeu.h"
#include "ds/carte.h"
#include "ds/micro.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"

#define DEPART_IMAGES 8

static char chemin[AUTRE_CHEMIN];
static int images;              // ce qu'il reste à attendre ; 0 : on ne part pas

bool tako_ici(void)
{
    return autre_jeu_ici();
}

static void encore(bool oui)
{
    if (oui)
        tako_demander();
}

static void refuser(const char *titre, const char *l1, const char *l2)
{
    haut_bandeau(NULL, NULL);
    feuille_ouvrir(&(feuille_t){
        .sur = "TAKOTAKT DS",
        .titre = titre,
        .lignes = { l1, l2, "Nothing changed here." },
        .non = "CANCEL",
        .oui = "TRY AGAIN",
        .reponse = encore,
    });
}

static void partir(void)
{
    phrase_arreter();
    haut_bandeau("OPENING TAKOTAKT DS", "Back here: Réglages › Écran");
    images = DEPART_IMAGES;
}

void tako_demander(void)
{
    if (images)
        return;
    if (!carte_prete())
        refuser("No card.", "TakoTakt DS is another ROM:", "it opens from the card.");
    else if (!autre_jeu_trouver(ROM_TAKOTAKT, chemin))
        refuser("It is not on the card.", "Copy " ROM_TAKOTAKT " next to this ROM,", "from the same version.");
    else
        sound_perdre("TAKOTAKT DS", partir);
}

// Un son de plusieurs prises prend jusqu'à 1 Mo, et la ROM ne tient plus à côté. Il
// est sur la carte, ou on l'a laissé tomber (sound_perdre) : il peut s'en aller, un
// son d'usine à sa place, qui ne pèse rien.
static void lacher_le_son(void)
{
    son_t s;
    son_usine(&s, 0);
    son_charger(&s, s.nom);
    prises_rendre();
}

static void rouvrir(void)
{
    son_t s;
    char quoi[NOM_MAX + 8];
    if (!carte_reprise(&s))
        return;
    snprintf(quoi, sizeof(quoi), "%s loaded", s.nom);
    son_charger(&s, quoi);
}

bool tako_tache(void)
{
    if (!images)
        return false;
    if (--images)
        return true;
    if (micro_ouvert())
        micro_fermer();
    rendu_oublier();            // sa place ; enregistré, ou laissé tomber
    char nom[NOM_MAX];
    snprintf(nom, sizeof(nom), "%s", son()->nom);
    int lu = autre_jeu_charger(chemin);
    const bool lourd = lu == AUTRE_MEMOIRE;
    if (lourd)
    {
        lacher_le_son();
        lu = autre_jeu_charger(chemin);
    }
    if (lu != AUTRE_PRET)
    {
        if (lourd)
        {
            carte_reprise_garder(nom);
            rouvrir();
        }
        if (lu == AUTRE_MEMOIRE)
            refuser("Not enough memory.", "The Lab leaves no room for it:", "turn the DS off and on again.");
        else
            refuser("It cannot be read.", ROM_TAKOTAKT " is damaged:", "copy it again.");
        return true;
    }
    carte_reprise_garder(nom);
    autre_jeu_partir();
    haut_bandeau(NULL, NULL);   // (les essais : on en revient)
    return true;
}
