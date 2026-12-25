// TakoTakt Lab : les mots d'un TALK (fiche T18) : ses syllabes, et la phrase qu'on en
// cuit. Sans libnds : compilé aussi sur le Mac.
//
// LA PHRASE est la prise choisie, de START à END (retournée sous REVERSE), d'un seul
// tenant : ni les tranches, ni la boucle, ni les autres prises du son n'y comptent.
//
// LES SYLLABES (CUTS) : Auto, là où l'oreille du Lab en entend commencer (ecoute.h) ;
// Equal, autant de parts égales (EGALES si l'on n'en entend pas deux) ; Hand, celles
// que la main a posées. Seize au plus : au-delà, celles qui montent le plus.
//
// LA PHRASE CUITE, sur une machine forte seulement : la voix, période par période,
// remise sur sa note.
//  - FLATTEN : de combien son intonation est ramenée à cette note ; 100 : une seule
//    hauteur, à moins d'un centième ;
//  - FORMANT : la couleur de la voix, en demi-tons, sans toucher à sa note ;
//  - BREATH : la part de l'énergie qui reste à ce qui n'est pas la voix même, les
//    consonnes, le souffle, ce qui change d'une période à l'autre (20 % : –7 dB).
// Elle dure autant que la prise. Les mêmes réglages redonnent les mêmes échantillons.
//
// SA NOTE est ROOT, si la voix en est à moins d'une demi-octave ; sinon la note la plus
// proche de la voix (une prise où le Lab n'a pas entendu de note garde le ROOT d'avant :
// parole_caler, que la page appelle, y met la bonne).
//
// UNE PLACE PAR SYLLABE. Le nuage du synthé fait partir une note d'une des 128 places de
// la phrase (synthe_grain_place) : chaque syllabe d'une phrase cuite commence juste sur
// l'une d'elles ; pour cela elle avance ou recule de la moitié d'une place au plus (10 ms
// pour une phrase de 2,6 s), et ce qui l'entoure s'étire d'autant.
//
// ELLE SE GARDE comme la prise « faite » du son (prise_cuite.h), quand le geste est fini :
// une DS qui rouvre ce son dans le Lab joue la phrase à plat. TakoTakt DS, elle, reçoit
// ce que cuire_talk a cuit.

#ifndef MODELE_PAROLE_H
#define MODELE_PAROLE_H

#include "labo.h"
#include "modele/son.h"
#include "modele/type.h"

#define PAROLE_MAX TRANCHES_MAX     // syllabes
#define PAROLE_PLACES 127           // la dernière place : la fin de la phrase
#define PAROLE_EGALES 8             // Equal, quand on n'entend pas deux syllabes
enum { PAROLE_AUTO, PAROLE_EQUAL, PAROLE_HAND };            // R_TALK_CUTS
enum { PAROLE_RUN, PAROLE_STEP, PAROLE_HOLD };              // R_TALK_ADVANCE

typedef struct
{
    // Dans la prise gardée, telle qu'elle est dessinée (REVERSE ou non).
    uint32_t debut, fin;
    // Dans la phrase cuite, en trames, dans le sens où on la joue.
    uint8_t place;                  // d'où part sa note
    uint32_t de, a;                 // d'où à où on la dit : la suivante, ou la fin de la voix
    uint32_t tenue, large;          // le milieu de sa voyelle, et de combien on peut aller autour
} syllabe_t;

typedef struct
{
    uint32_t debut, fin;            // la phrase dans la prise gardée
    int nb;                         // ses syllabes, dans l'ordre où on les dit ; 0 : pas de prise
    syllabe_t s[PAROLE_MAX];
    // La phrase cuite ; trames 0 : cette machine n'en cuit pas (la DS), ou pas encore.
    uint32_t trames;
    int note;                       // la note où elle est mise
    // Son intonation d'origine, en PAROLE_POINTS parts égales de la prise de debut à fin :
    // en centièmes depuis « note » (PAROLE_SANS_VOIX : la voix s'y tait), et ce que FLATTEN
    // en laisse.
#define PAROLE_POINTS 120
#define PAROLE_SANS_VOIX INT16_MIN
    int16_t origine[PAROLE_POINTS], donnee[PAROLE_POINTS];
} parole_t;

// Les syllabes du son en cours, et sa phrase cuite : ce que montre l'écran. Sur la DS, qui
// ne cuit rien, l'oreille passe au premier appel après un changement où rien ne sonne (25 ms
// par seconde de prise, compté ; d'ici là, nb vaut 0) : dans une tache, jamais dans un dessin.
const parole_t *parole_lire(void);
// Celle que joue le synthé (sous X tenu, celle du départ) ; NULL : la DS, ou pas de prise.
const parole_t *parole_jouee(void);
// Change dès que la phrase qui joue n'est plus découpée pareil.
uint32_t parole_serie(void);

// Les coupes à la main (elles sont des réglages : l'historique les défait). Les places
// comptent de debut à fin de la phrase, dans la prise telle qu'elle est dessinée.
// Poser celles-ci, de 1 à PAROLE_MAX, dans l'ordre, chacune de 0 à PAROLE_PLACES − 1 ; CUTS
// passe à Hand.
void parole_poser(const uint8_t *places, int nb);
int parole_places(uint8_t places[PAROLE_MAX]);              // celles qui jouent, quel que soit CUTS
int parole_places_entendues(uint8_t places[PAROLE_MAX]);    // celles d'Auto

// ROOT et FINE sur la voix, si ROOT en est à plus d'une demi-octave ; un geste de
// l'historique. Faux : rien à changer, ou cette machine n'a pas mesuré la voix.
bool parole_caler(void);

// Pour cuire_talk : la phrase de ce son, « c » tel qu'il arrive. NULL : cette machine n'en
// cuit pas, ou la mémoire manque.
const int16_t *parole_cuire(const cuisson_t *c, uint32_t debut, uint32_t fin, uint32_t *trames, int *note);
// Garder la phrase du son en cours avec lui (prise_faite_poser), si elle a changé et que
// plus rien ne bouge. À chaque image (type_avancer) et avant d'écrire (type_finir) : presque
// toujours, rien à faire.
void parole_garder(void);
// Rendre la mémoire que plus rien ne lit : le son n'est plus un TALK.
void parole_liberer(void);

// SPEED pour le nuage (G_VITESSE : 100 à l'arrêt, 150 la vitesse de la prise), GLIDE pour
// le synthé (P_GLISSE, dont la glisse dure autant).
int parole_vitesse(const son_t *s);
int parole_glisse(const son_t *s);

#endif
