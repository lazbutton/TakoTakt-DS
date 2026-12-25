// TakoTakt Lab : le type de sampling d'un son (voir type.h).

#include <string.h>

#include "modele/cuire_kit.h"
#include "modele/cuire_pad.h"
#include "modele/cuire_pluck.h"
#include "modele/cuire_wave.h"
#include "modele/historique.h"
#include "modele/parole.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

// Dans l'ordre de TYPE_… : le mot du rail, celui de la case, la page de SYNTH,
// l'étiquette de l'écran du haut (NULL : SAMPLE).
static const struct
{
    const char *mot, *nom, *page, *etiquette;
} TYPES[NB_TYPES] =
{
    [TYPE_NOTE] = { "NOTE", "Note", "synth_note", NULL },
    [TYPE_KIT] = { "KIT", "Kit", "synth_kit", "KIT" },
    [TYPE_LOOP] = { "LOOP", "Loop", "synth_loop", "LOOP" },
    [TYPE_WAVE] = { "WAVE", "Wave", "synth_wave", "WAVE" },
    [TYPE_PLUCK] = { "PLUCK", "Pluck", "synth_pluck", "PLUCK" },
    [TYPE_TALK] = { "TALK", "Talk", "synth_talk", "TALK" },
    [TYPE_CLOUD] = { "CLOUD", "Cloud", "synth_cloud", "CLOUD" },
    [TYPE_PAD] = { "PAD", "Pad", "synth_pad", "PAD" },
    [TYPE_TAPE] = { "TAPE", "Tape", "synth_tape", "TAPE" },
};

static int borne(int type)
{
    return borner(type, 0, NB_TYPES - 1);
}

const char *type_mot(int type) { return TYPES[borne(type)].mot; }
const char *type_nom(int type) { return TYPES[borne(type)].nom; }
const char *type_page(int type) { return TYPES[borne(type)].page; }
const char *type_etiquette(int type) { return TYPES[borne(type)].etiquette; }
bool type_sort_en_sample(int type) { return type == TYPE_NOTE || type == TYPE_PLUCK || type == TYPE_PAD; }

// Dans le son, R_TYPE vaut 0 tant qu'on n'a rien choisi, sinon le type plus un
// (son.c l'écrit ainsi ; la recette aussi).
static int dit(const son_t *s)
{
    return s->lab[R_TYPE - NB_PARAMS];
}

int type_deduire(const son_t *s)
{
    if (s->source != SOURCE_PRISE)
        return TYPE_NOTE;
    switch (s->lab[R_SLICE_MODE - NB_PARAMS])
    {
        case SLICE_HITS:
            return TYPE_KIT;
        case SLICE_EQUAL:
            if (prise_de(s) && prise_tempo(NULL, NULL))
                return TYPE_LOOP;
            break;
        default:
            break;
    }
    switch (s->lab[R_CLOUD_MODE - NB_PARAMS])
    {
        case CLOUD_TABLE: return TYPE_WAVE;
        case CLOUD_GRAINS: return TYPE_CLOUD;
        default: return TYPE_NOTE;
    }
}

int type_de(const son_t *s)
{
    int d = dit(s);
    return d >= 1 && d <= NB_TYPES ? d - 1 : type_deduire(s);
}

bool type_choisi(const son_t *s)
{
    return dit(s) != 0;
}

// Ce qui est livré

static uint32_t livres = 1u << TYPE_NOTE;

bool type_livre(int type)
{
    return type >= 0 && type < NB_TYPES && (livres >> type & 1);
}

void type_livres_poser(uint32_t masque)
{
    livres = (masque & ((1u << NB_TYPES) - 1)) | 1u << TYPE_NOTE;
}

int type_dernier_livre(void)
{
    int t = NB_TYPES - 1;
    while (t > 0 && !type_livre(t))
        t--;
    return t;
}

int type_offert(int avant, int voulu)
{
    voulu = borne(voulu);
    for (int t = voulu; voulu > avant && t < NB_TYPES; t++)
        if (type_livre(t))
            return t;
    for (int t = voulu; voulu < avant && t >= 0; t--)
        if (type_livre(t))
            return t;
    return avant;
}

// Ce que le type fait des tranches et du nuage du sampler

int type_tranches(const son_t *s)
{
    int mode = s->lab[R_SLICE_MODE - NB_PARAMS];
    if (mode != SLICE_OFF || s->source != SOURCE_PRISE)
        return mode;
    switch (type_de(s))
    {
        // CUTS d'un kit : aux attaques (Hand en part, coupes_t), ou en parts égales.
        case TYPE_KIT: return s->lab[R_KIT_CUTS - NB_PARAMS] == KIT_EQUAL ? SLICE_EQUAL : SLICE_HITS;
        // CUTS d'une boucle : 4, 8, 16, ou aux attaques (la quatrième valeur de R_LOOP_CUTS, T14).
        case TYPE_LOOP: return s->lab[R_LOOP_CUTS - NB_PARAMS] == 3 ? SLICE_HITS : SLICE_EQUAL;
        default: return SLICE_OFF;
    }
}

int type_lecture(const son_t *s)
{
    int mode = s->lab[R_CLOUD_MODE - NB_PARAMS];
    if (mode != CLOUD_STRAIGHT || s->source != SOURCE_PRISE)
        return mode;
    switch (type_de(s))
    {
        case TYPE_CLOUD: return CLOUD_GRAINS;
        case TYPE_WAVE: return CLOUD_TABLE;
        default: return CLOUD_STRAIGHT;
    }
}

// Le détail

static detail_types_t DETAIL;

const detail_types_t *type_detail(void)
{
    return &DETAIL;
}

detail_types_t *type_detail_ecrire(void)
{
    return &DETAIL;
}

void type_detail_change(void)
{
    son_alterer();
    prise_recuire();
}

void type_detail_poser(const detail_types_t *d)
{
    if (d)
        DETAIL = *d;
    else
        memset(&DETAIL, 0, sizeof(DETAIL));
}

bool type_detail_vide(const detail_types_t *d)
{
    static const detail_types_t RIEN;
    return !memcmp(d, &RIEN, sizeof(RIEN));
}

// Les accroches

void type_cuire(cuisson_t *c)
{
    switch (type_de(c->son))
    {
        case TYPE_KIT: cuire_kit(c); break;
        case TYPE_LOOP: cuire_loop(c); break;
        case TYPE_WAVE: cuire_wave(c); break;
        case TYPE_PLUCK: cuire_pluck(c); break;
        case TYPE_TALK: cuire_talk(c); break;
        case TYPE_CLOUD: cuire_cloud(c); break;
        case TYPE_PAD: cuire_pad(c); break;
        case TYPE_TAPE: cuire_tape(c); break;
        default: cuire_note(c); break;
    }
}

int type_avance(void)
{
    const son_t *s = son();
    const int type = s->source == SOURCE_PRISE ? type_de(s) : TYPE_NOTE;
    switch (type)
    {
        case TYPE_PLUCK: return pluck_avance();
        case TYPE_WAVE: return wave_avance();
        case TYPE_PAD: return pad_avance();
        default: return -1;
    }
}

void type_finir(void)
{
    if (historique_ecoute_depart())
        return;
    parole_garder();
    if (type_avance() < 0)
        return;
    pluck_finir();
    wave_finir();
    pad_finir();
}

void type_avancer(void)
{
    if (rendu()->etat == RENDU_EN_COURS)
        return;
    const son_t *s = historique_entendu();
    const int type = s->source == SOURCE_PRISE ? type_de(s) : TYPE_NOTE;
    // Au silence, l'image peut presque tout y passer ; sous la musique, ce que le son laisse.
    const bool joue = labo_voix() > 0, chargee = labo_voix_direct(s) < 9;
    if (type == TYPE_PLUCK)
        pluck_avancer(!joue ? 24 : chargee ? 6 : 12);
    if (type == TYPE_WAVE)
        wave_avancer(!joue ? 3 : chargee ? 1 : 2);
    // (MAKE est sur une machine forte seulement : un demi-morceau de nappe par image, une
    // demi-seconde à deux secondes en tout.)
    for (int i = 0; type == TYPE_PAD && i < 6 && pad_avancer(); i++)
        ;
    // Un son qui n'en est plus un rend leur mémoire. (Sous X, ils attendent : il revient.)
    if (historique_ecoute_depart())
        return;
    if (type != TYPE_PLUCK)
        pluck_liberer();
    if (type != TYPE_WAVE)
        wave_liberer();
    if (type != TYPE_PAD && (pad_avance() >= 0 || pad_refus() != PAD_RIEN))
        pad_abandonner();
    if (type == TYPE_TALK)
        parole_garder();
    else
        parole_liberer();
}

bool type_recuit(const son_t *s, int id)
{
    switch (id)
    {
        case R_TAPE_SPEED:
        case R_TAPE_SPIN:
        case R_TAPE_AGE:
            return false;
        // (Une WAVE déduite : une case qui bouge est ce qui la fait couper.)
        case R_WAVE_POSITION:
        case R_WAVE_DEPTH:
            return !type_choisi(s);
        default:
            return true;
    }
}

void type_nuage(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    switch (type_de(s))
    {
        case TYPE_KIT: nuage_kit(s, bloc); break;
        case TYPE_LOOP: nuage_loop(s, bloc); break;
        case TYPE_WAVE: nuage_wave(s, bloc); break;
        case TYPE_PLUCK: nuage_pluck(s, bloc); break;
        case TYPE_TALK: nuage_talk(s, bloc); break;
        case TYPE_CLOUD: nuage_cloud(s, bloc); break;
        case TYPE_PAD: nuage_pad(s, bloc); break;
        case TYPE_TAPE: nuage_tape(s, bloc); break;
        default: nuage_note(s, bloc); break;
    }
}

bool type_changer(int type)
{
    return son_regler_tout(R_TYPE, borne(type));
}
