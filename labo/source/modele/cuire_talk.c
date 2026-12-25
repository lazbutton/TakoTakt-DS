// TakoTakt Lab : TALK, ce qu'il cuit et son nuage (fiche T18). Le mode d'emploi :
// modele/type.h, « Les accroches du modèle ». La phrase et ses syllabes : parole.h.
//
// Sur une machine forte, une zone : la phrase remise sur sa note, lue par grains. La tête
// du nuage avance à SPEED quelle que soit la touche : les mots gardent leur vitesse à
// toute hauteur, et moteur/jeu_talk.c la fait partir de la bonne syllabe.
//
// Sur la DS, une note : la phrase à plat qu'une machine forte a laissée dans ce son, sinon
// la prise ; plus haut, elle va plus vite.

#include "coeur/grain.h"
#include "modele/parole.h"
#include "modele/prise.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"

// Les grains : 40 ms, quatre à la fois. Assez pour deux périodes d'une voix grave, assez
// peu pour qu'une consonne reste nette.
#define GRAIN_MS 40
#define GRAINS_ENSEMBLE 4

// CUTS passe à Hand : d'abord les coupes qu'on entend, si la main n'en a posé aucune.
static void partir_des_coupes(const son_t *s)
{
    for (int k = 0; k < 8; k++)
        if (son_lire(s, R_TALK_HAND + k))
            return;
    uint8_t places[PAROLE_MAX];
    const int n = parole_places_entendues(places);
    if (n)
        parole_poser(places, n);
}

// START ou END bouge : les coupes de la main restent où elles sont dans la prise. D'après
// ce qu'elles étaient au début du geste : un aller et retour les rend toutes.
static void suivre_les_bornes(const son_t *s)
{
    uint8_t places[PAROLE_MAX];
    int n = 0;
    const int de0 = son_avant(R_REC_START), a0 = son_avant(R_REC_END);
    const int de = son_lire(s, R_REC_START), a = son_lire(s, R_REC_END);
    if (a0 <= de0 || a <= de)
        return;
    for (int k = 0; k < PAROLE_MAX; k++)
    {
        const int v = son_avant(R_TALK_HAND + k / 2), p = (k & 1 ? v >> 7 : v & 127) - 1;
        if (p < 0)
            continue;
        // En centièmes de seconde × PAROLE_PLACES, puis de nouveau en places.
        const int64_t la = (int64_t)de0 * PAROLE_PLACES + (int64_t)p * (a0 - de0) - (int64_t)de * PAROLE_PLACES;
        const int neuve = la < 0 ? -1 : (int)((la + (a - de) / 2) / (a - de));
        if (neuve >= 0 && neuve < PAROLE_PLACES && (!n || neuve > places[n - 1]))
            places[n++] = (uint8_t)neuve;
    }
    if (!n)
        places[n++] = 0;                        // une seule syllabe : ce qui reste
    parole_poser(places, n);
}

void cuire_talk(cuisson_t *c)
{
    if (c->son == son())
    {
        if (c->id == R_TALK_CUTS && son_lire(c->son, R_TALK_CUTS) == PAROLE_HAND)
            partir_des_coupes(c->son);
        else if ((c->id == R_REC_START || c->id == R_REC_END) && son_lire(c->son, R_TALK_CUTS) == PAROLE_HAND
                 && son_avant(R_TALK_CUTS) == PAROLE_HAND)
            suivre_les_bornes(c->son);
    }

    const int n = *c->nb_tranches;
    const uint32_t debut = c->bords[0], fin = c->bords[n > 0 ? n : 1];
    if (fin <= debut || fin > c->trames)
        return;
    sample_t *s = c->sample;
    const int root = borner(son_lire(c->son, R_REC_ROOT), 0, 127);
    const int fine = borner(son_lire(c->son, R_REC_FINE), -SAMPLE_CENTIEMES_MAX, SAMPLE_CENTIEMES_MAX);
    // La phrase entière, d'un seul tenant, une seule fois : ni les tranches du sampler, ni
    // sa boucle, ni ses autres prises.
    sample_zone_t z = { .ech = c->envers ? c->jouee + (c->trames - fin) : c->prise + debut, .tete = fin - debut,
                        .racine = (uint8_t)root, .centiemes = (int8_t)fine, .derniere = 127 };
    uint32_t trames;
    int note;
    const int16_t *phrase = parole_cuire(c, debut, fin, &trames, &note);
    if (phrase)
    {
        z.ech = phrase;
        z.tete = trames;
        z.racine = (uint8_t)borner(note, 0, 127);
        z.centiemes = 0;
    }
    else if (c->son == son())
    {
        // À plat, si une machine forte l'a laissée et qu'elle dure encore ce que dure la
        // phrase : START ou END retouchés ici, elle ne vaut plus.
        uint32_t nb;
        int type;
        const int16_t *faite = prise_faite(&nb, &type);
        const uint32_t ecart = nb > z.tete ? nb - z.tete : z.tete - nb;
        if (faite && type == TYPE_TALK && ecart <= prise_freq() / 50)
        {
            z.ech = faite;
            z.tete = nb;
            z.centiemes = 0;
        }
    }
    s->nb_zones = 1;
    s->cycle = s->nb_cycles = 0;
    s->zones[0] = z;
    c->bords[0] = debut;
    c->bords[1] = fin;
    *c->nb_tranches = 0;
}

void nuage_talk(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    if (!labo_est_forte())
        return;                                 // d'un trait
    // Un nuage réglé dans GRAIN garde ses grains ; où il lit et à quelle vitesse, c'est la
    // phrase qui le dit.
    if (bloc[G_LECTURE] != LECTURE_GRAINS)
    {
        grain_defaut(bloc);
        while (bloc[G_TAILLE] > 0 && grain_taille_dms(bloc[G_TAILLE]) > 10 * GRAIN_MS)
            bloc[G_TAILLE]--;
        while (bloc[G_DENSITE] < grain_borne(G_DENSITE) && grain_densite_c(bloc[G_DENSITE]) < 100000 * GRAINS_ENSEMBLE / GRAIN_MS)
            bloc[G_DENSITE]++;
    }
    bloc[G_PLACE] = 0;
    bloc[G_FENETRE_DE] = 0;
    bloc[G_FENETRE_A] = 127;
    bloc[G_VITESSE] = (uint8_t)parole_vitesse(s);
    bloc[G_GEL] = 0;
    bloc[G_NUAGE] = 0;
    bloc[G_SUIVRE] = 0;
}
