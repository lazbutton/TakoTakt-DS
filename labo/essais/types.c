// TakoTakt Lab, essais : le socle des types de sampling (PLAN-TYPES.md, fiche T00).
//
// Les numéros et la table ; le type déduit d'un son d'avant, et sa recette récrite
// à l'octet ; neuf changements de type et retour ; la recette 4 et le détail des
// types ; ce que la case TYPE offre ; le fichier (« TYPE ») ; la prise faite ; les
// rails par type et le mot de l'onglet.

#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "prise_essai.h"

#define SONS FAUX_CARTE_RACINE "/takotakt/sons"

static const char *texte(int id, int v)
{
    static char buf[TEXTE_CASE];
    reglage_texte_case(id, v, buf);
    return buf;
}

static void essai_numeros(void)
{
    banc_titre("les numéros : R_TYPE, neuf blocs de seize, le bloc de PLAY, puis le micro");
    banc_demarrer();
    VERIFIER(R_TYPE == R_TAKES_LAYOUT + 1 && R_NOTE == R_TYPE + 1 && NB_REGLAGES_RECETTE_2 == 96, "la recette 2 : %d réglages",
             NB_REGLAGES_RECETTE_2);
    static const int BLOCS[NB_TYPES] = { R_NOTE, R_KIT, R_LOOP, R_WAVE, R_PLUCK, R_TALK, R_CLOUD, R_PAD, R_TAPE };
    for (int t = 0; t < NB_TYPES; t++)
        VERIFIER(BLOCS[t] == R_NOTE + t * BLOC_TYPE && reglage_bloc(t) == BLOCS[t], "le bloc de %s : %d", type_mot(t), BLOCS[t]);
    VERIFIER(R_JEU == R_TAPE + BLOC_TYPE && R_MICRO_LENGTH == R_JEU + BLOC_JEU && R_PLAY_FADE < R_MICRO_LENGTH, "le bloc de PLAY");
    VERIFIER(NB_REGLAGES_RECETTE == NB_REGLAGES_RECETTE_2 + 1 + NB_TYPES * BLOC_TYPE + BLOC_JEU, "la recette 4 : %d réglages",
             NB_REGLAGES_RECETTE);
    VERIFIER(R_MICRO_TYPE == R_TOOL_SMEAR + 1 && NB_REGLAGES == R_MICRO_GUIDE + 1, "le micro par type, à la fin");
    // Ce qui est à quoi : le type et ses blocs recuisent (REC), PLAY est à qui écoute.
    VERIFIER(reglage_de_type(R_TYPE) && reglage_de_type(R_TAPE_AGE) && !reglage_de_type(R_PLAY_BEAT) && reglage_de_rec(R_KIT_TUNE)
             && reglage_de_play(R_PLAY_BEAT) && reglage_de_play(R_PLAY_FADE) && reglage_de_play(R_PLAY_HOLD)
             && !reglage_de_play(R_MICRO_LENGTH) && reglage_du_micro(R_MICRO_GUIDE) && !reglage_du_micro(R_PLAY_FADE),
             "le type, PLAY, le micro");
    // Les réserves : à zéro, sans nom à elles.
    int reserves = 0;
    for (int id = R_TYPE; id < R_MICRO_LENGTH; id++)
        if (!strcmp(REGLAGES[id].nom, "RESERVED"))
        {
            reserves++;
            VERIFIER(REGLAGES[id].depart == 0 && son_valeur(id) == 0, "la réserve %d n'est pas à zéro", id);
        }
    VERIFIER(reserves == NB_TYPES * BLOC_TYPE + BLOC_JEU - (1 + 7 + 4 + 7 + 7 + 15 + 3 + 6 + 4 + 13), "%d numéros en réserve", reserves);

    banc_titre("la table : les mots, les bornes et les valeurs des planches");
    static const struct
    {
        int id, v;
        const char *attendu;
    } T[] =
    {
        { R_TYPE, TYPE_NOTE, "Note" }, { R_TYPE, TYPE_KIT, "Kit" }, { R_TYPE, TYPE_TAPE, "Tape" },
        { R_KIT_START, 86, "0.86 s" }, { R_KIT_END, 124, "1.24 s" }, { R_KIT_TUNE, 0, "0" }, { R_KIT_TUNE, 3, "+3" },
        { R_KIT_LEVEL, 2, "+2 dB" }, { R_KIT_CHOKE, 1, "A" }, { R_KIT_CUTS, 0, "Hits" },
        { R_LOOP_TEMPO, 1240, "124.0" }, { R_LOOP_BARS, 1, "2" }, { R_LOOP_CUTS, 1, "8" }, { R_LOOP_FOLLOW, 0, "Slices" },
        { R_LOOP_FOLLOW, 1, "Stretch" }, { R_LOOP_FOLLOW, 2, "Speed" },
        { R_WAVE_POSITION, 38, "38 %" }, { R_WAVE_SCAN, 1, "Env" }, { R_WAVE_DEPTH, 60, "60 %" }, { R_WAVE_RATE, 30, "0.8 s" },
        { R_WAVE_CYCLES, 2, "64" }, { R_WAVE_SMOOTH, 1, "On" },
        { R_PLUCK_HIT, 20, "40 ms" }, { R_PLUCK_HIT, 100, "All" }, { R_PLUCK_DECAY, 60, "2.4 s" }, { R_PLUCK_DAMP, 35, "35 %" },
        { R_PLUCK_PICK, 25, "25 %" }, { R_PLUCK_STIFF, 0, "0" }, { R_PLUCK_BODY, 1, "Wood" }, { R_PLUCK_FEED, 1, "On" },
        { R_TALK_FLATTEN, 100, "100 %" }, { R_TALK_FORMANT, 0, "0" }, { R_TALK_ADVANCE, 1, "Step" }, { R_TALK_ADVANCE, 0, "Run" },
        { R_TALK_SPEED, 100, "100 %" }, { R_TALK_GLIDE, 30, "30 ms" }, { R_TALK_BREATH, 20, "20 %" }, { R_TALK_CUTS, 0, "Auto" },
        { R_CLOUD_PRESET, 1, "Rain" }, { R_CLOUD_WINDOW, 30, "30 %" }, { R_CLOUD_DRIFT, 1, "Slow" },
        { R_PAD_FROM, 80, "0.80 s" }, { R_PAD_SPAN, 60, "0.60 s" }, { R_PAD_SMEAR, 80, "80 %" }, { R_PAD_LENGTH, 2, "8 s" },
        { R_PAD_TONE, -10, "–10" }, { R_PAD_TUNE, 0, "Off" },
        { R_TAPE_SPEED, 100, "100 %" }, { R_TAPE_SPEED, -140, "–140 %" }, { R_TAPE_SPIN, 6, "0.6 s" }, { R_TAPE_WOW, 10, "10 %" },
        { R_TAPE_AGE, 20, "20 %" },
        { R_PLAY_BEAT, 2, "Tek" }, { R_PLAY_SWING, 0, "0" }, { R_PLAY_STEPS, 1, "16" }, { R_PLAY_ORDER, 4, "Yours" },
        { R_PLAY_GATE, 100, "100 %" }, { R_PLAY_PITCH, 0, "0" }, { R_PLAY_GRID, 2, "1/16" }, { R_PLAY_BARS, 1, "2" },
        { R_PLAY_CLICK, 1, "On" }, { R_PLAY_TRACK, 1, "Bass" }, { R_PLAY_CHORD, 2, "Minor 9" }, { R_PLAY_FADE, 20, "2.0 s" },
        { R_PLAY_PHRASE, PHRASE_YOURS, "Yours" }, { R_PLAY_PHRASE, PHRASE_DRONE, "Drone" },
        { R_MICRO_TYPE, TYPE_LOOP, "Loop" }, { R_MICRO_BARS, 1, "2" }, { R_MICRO_COUNT, 1, "1 bar" }, { R_MICRO_GUIDE, 69, "A3" },
    };
    for (size_t i = 0; i < sizeof(T) / sizeof(T[0]); i++)
        VERIFIER(!strcmp(texte(T[i].id, T[i].v), T[i].attendu), "%s à %d : « %s » au lieu de « %s »", REGLAGES[T[i].id].nom,
                 T[i].v, texte(T[i].id, T[i].v), T[i].attendu);
    // Les départs : ceux des planches.
    static const int DEPARTS[][2] =
    {
        { R_LOOP_TEMPO, 1200 }, { R_LOOP_CUTS, 1 }, { R_WAVE_CYCLES, 2 }, { R_PLUCK_HIT, 20 }, { R_PLUCK_DECAY, 60 },
        { R_TALK_ADVANCE, 1 }, { R_TALK_SPEED, 100 }, { R_PAD_SMEAR, 80 }, { R_PAD_LENGTH, 2 }, { R_TAPE_SPEED, 100 },
        { R_TAPE_SPIN, 6 }, { R_PLAY_STEPS, 1 }, { R_PLAY_GATE, 100 }, { R_PLAY_CHORD, 2 },
    };
    for (size_t i = 0; i < sizeof(DEPARTS) / sizeof(DEPARTS[0]); i++)
        VERIFIER(son_valeur(DEPARTS[i][0]) == DEPARTS[i][1], "%s part de %d", REGLAGES[DEPARTS[i][0]].nom, son_valeur(DEPARTS[i][0]));
    // Les phrases de plus ne s'offrent qu'une fois dites là (phrase.c le fait au démarrage).
    reglage_phrases_poser(NB_PHRASES);
    son_regler(R_PLAY_PHRASE, PHRASE_YOURS);
    VERIFIER(reglage_max(R_PLAY_PHRASE) == NB_PHRASES - 1 && son_valeur(R_PLAY_PHRASE) == PHRASE_LEAD, "PHRASE s'arrête à Lead : %d",
             son_valeur(R_PLAY_PHRASE));
    reglage_phrases_poser(NB_PHRASES_TYPES);
    VERIFIER(son_regler(R_PLAY_PHRASE, PHRASE_TRACK) && son_valeur(R_PLAY_PHRASE) == PHRASE_TRACK, "TRACK, une fois offerte");
    son_regler(R_PLAY_PHRASE, PHRASE_CHORDS);
    // Les mots d'un type.
    VERIFIER(!strcmp(type_mot(TYPE_KIT), "KIT") && !strcmp(type_page(TYPE_CLOUD), "synth_cloud") && !type_etiquette(TYPE_NOTE)
             && !strcmp(type_etiquette(TYPE_PLUCK), "PLUCK") && !strcmp(type_etiquette(TYPE_TALK), "TALK"), "les mots");
    VERIFIER(type_sort_en_sample(TYPE_PLUCK) && type_sort_en_sample(TYPE_PAD) && !type_sort_en_sample(TYPE_WAVE), "ce qu'EXPORT en dit");
}

// Une vraie prise gardée (la voix du faux micro : un La3 de 1,8 s), chargée.
static void prendre(void)
{
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)) && prise_de(son()), "la prise n'est pas gardée");
    banc_attendre(2);
}

// Un son à prise, sans rien de la mémoire : pour la recette.
static void son_a_prise(son_t *s)
{
    son_init(s);
    s->source = SOURCE_PRISE;
    s->prise_trames = 3 * FREQ_16K;
    son_ecrire(s, R_REC_END, 250);
    son_ecrire(s, R_REC_START, 12);
    son_ecrire(s, R_STACK_VOICES, 5);
    son_ecrire(s, R_PLAY_TEMPO, 123);
    son_borner(s);
}

static void essai_deduire(void)
{
    banc_titre("un son d'avant : son type se déduit de ce qu'il règle, et sa recette se récrit à l'octet");
    banc_demarrer();
    son_t s;
    son_init(&s);
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_NOTE && !type_choisi(&s), "des oscillateurs : NOTE");
    son_a_prise(&s);
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_NOTE && type_deduire(&s) == TYPE_NOTE, "une prise d'un trait : NOTE");

    // La recette 1 : ses 59 réglages, tels quels.
    uint8_t buf[RECETTE_TYPES_MAX], attendu[RECETTE_TYPES_MAX], encore[RECETTE_TYPES_MAX];
    int n = son_recette_ecrire(&s, buf, sizeof(buf));
    memcpy(attendu, "LB\1", 3);
    attendu[3] = SOURCE_PRISE;
    for (int i = 0; i < 4; i++)
        attendu[4 + i] = (uint8_t)(s.prise_trames >> (8 * i));
    for (int i = 0; i < NB_REGLAGES_RECETTE_2; i++)
    {
        attendu[8 + 2 * i] = (uint8_t)s.lab[i];
        attendu[9 + 2 * i] = (uint8_t)((uint16_t)s.lab[i] >> 8);
    }
    VERIFIER(n == 8 + 2 * NB_REGLAGES_RECETTE_1 && !memcmp(buf, attendu, (size_t)n), "la recette 1 : %d octets, version %d", n, buf[2]);
    son_t r;
    son_init(&r);
    VERIFIER(son_recette_lire(&r, buf, n) && son_lire(&r, R_TYPE) == TYPE_NOTE && !type_choisi(&r), "rouverte : NOTE");
    VERIFIER(son_recette_ecrire(&r, encore, sizeof(encore)) == n && !memcmp(encore, buf, (size_t)n), "la recette 1, à l'octet");

    // La recette 2 : des tranches aux attaques, c'est un KIT ; des grains, un CLOUD ; une table, une WAVE.
    son_ecrire(&s, R_SLICE_MODE, SLICE_HITS);
    son_ecrire(&s, R_SLICE_COUNT, 6);
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_KIT && !type_choisi(&s), "des tranches aux attaques : %s", type_mot(son_lire(&s, R_TYPE)));
    n = son_recette_ecrire(&s, buf, sizeof(buf));
    attendu[2] = 2;
    for (int i = 0; i < NB_REGLAGES_RECETTE_2; i++)
    {
        attendu[8 + 2 * i] = (uint8_t)s.lab[i];
        attendu[9 + 2 * i] = (uint8_t)((uint16_t)s.lab[i] >> 8);
    }
    VERIFIER(n == 8 + 2 * NB_REGLAGES_RECETTE_2 && !memcmp(buf, attendu, (size_t)n), "la recette 2 : %d octets, version %d", n, buf[2]);
    son_init(&r);
    VERIFIER(son_recette_lire(&r, buf, n) && son_lire(&r, R_TYPE) == TYPE_KIT && !type_choisi(&r), "rouverte : KIT");
    VERIFIER(!memcmp(r.lab, s.lab, NB_REGLAGES_RECETTE * sizeof(s.lab[0])), "les mêmes réglages");
    VERIFIER(son_recette_ecrire(&r, encore, sizeof(encore)) == n && !memcmp(encore, buf, (size_t)n), "la recette 2, à l'octet");
    // Choisir le type qu'il a déjà ne dit rien de plus : toujours la recette 2.
    son_ecrire(&r, R_TYPE, TYPE_KIT);
    VERIFIER(!type_choisi(&r) && son_recette_ecrire(&r, encore, sizeof(encore)) == n && encore[2] == 2, "KIT sur un KIT : rien à dire");

    son_ecrire(&s, R_SLICE_MODE, SLICE_EQUAL);
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_NOTE, "des parts égales sans tempo : NOTE");
    son_ecrire(&s, R_SLICE_MODE, SLICE_OFF);
    son_ecrire(&s, R_CLOUD_MODE, CLOUD_GRAINS);
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_CLOUD, "des grains : CLOUD");
    son_ecrire(&s, R_CLOUD_MODE, CLOUD_TABLE);
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_WAVE, "une table : WAVE");
    s.source = SOURCE_OSC;
    VERIFIER(son_lire(&s, R_TYPE) == TYPE_NOTE, "des oscillateurs : NOTE, quoi qu'ils règlent");

    // Des parts égales et un tempo : une LOOP (le tempo est à la prise gardée).
    prendre();
    VERIFIER(son_valeur(R_TYPE) == TYPE_NOTE, "une prise neuve : NOTE");
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    VERIFIER(son_valeur(R_TYPE) == TYPE_NOTE, "en parts égales, sans tempo : NOTE");
    prise_tempo_poser(124000, 8);
    VERIFIER(son_valeur(R_TYPE) == TYPE_LOOP && !type_choisi(son()), "avec un tempo : LOOP");
    son_regler(R_SLICE_MODE, SLICE_HITS);
    VERIFIER(son_valeur(R_TYPE) == TYPE_KIT, "aux attaques : KIT");
}

// L'empreinte du sample cuit : ce qu'il est, et tous ses échantillons.
static uint32_t empreinte(void)
{
    const sample_t *c = prise_cuite();
    if (!c)
        return 0;
    uint32_t h = fson_crc(0, &c->frequence, sizeof(c->frequence));
    h = fson_crc(h, &c->nb_zones, 1);
    h = fson_crc(h, &c->cycle, sizeof(c->cycle));
    for (int z = 0; z < c->nb_zones; z++)
    {
        const sample_zone_t *zo = &c->zones[z];
        const uint32_t champs[5] = { zo->tete, zo->boucle, zo->racine, (uint32_t)zo->centiemes, zo->derniere };
        h = fson_crc(h, champs, sizeof(champs));
        h = fson_crc(h, zo->ech, (zo->tete + zo->boucle) * sizeof(int16_t));
    }
    return h;
}

static void essai_changer(void)
{
    banc_titre("changer de type : neuf fois et retour, les mêmes réglages et le même sample cuit");
    banc_demarrer();
    prendre();
    const son_t depart = *son();
    const uint32_t cuit = empreinte();
    VERIFIER(prise_cuite() && prise_cuite()->nb_zones == 1 && cuit, "la prise est cuite");
    uint8_t bloc[GRAIN_OCTETS], zeros[GRAIN_OCTETS] = { 0 };
    for (int t = 0; t < NB_TYPES; t++)
    {
        bool change = type_changer(t);
        VERIFIER(change == (t != TYPE_NOTE) && son_valeur(R_TYPE) == t && type_choisi(son()) == (t != TYPE_NOTE), "%s : le type est %s",
                 type_mot(t), type_mot(son_valeur(R_TYPE)));
        // Rien d'autre n'a changé.
        int autres = 0;
        for (int id = 0; id < NB_REGLAGES; id++)
            autres += id != R_TYPE && son_valeur(id) != son_lire(&depart, id);
        VERIFIER(autres == 0, "%s : %d autres réglages ont changé", type_mot(t), autres);
        // Ce que chaque type rend d'abord : ce que le sampler sait faire de plus proche.
        const sample_t *c = prise_cuite();
        son_nuage(son(), bloc);
        VERIFIER(c && sample_valide(c), "%s : le sample cuit", type_mot(t));
        if (!c)
            continue;
        switch (t)
        {
            case TYPE_KIT:
                VERIFIER(type_tranches(son()) == SLICE_HITS && c->zones[0].boucle == 0 && c->zones[c->nb_zones - 1].derniere == 127,
                         "KIT : coupé aux attaques, sans boucle (%d zones)", c->nb_zones);
                break;
            case TYPE_LOOP:
                VERIFIER(type_tranches(son()) == SLICE_EQUAL && c->nb_zones == son_valeur(R_SLICE_COUNT)
                         && c->zones[1].racine == c->zones[0].racine + 1, "LOOP : %d parts égales", c->nb_zones);
                break;
            case TYPE_WAVE:
                VERIFIER(bloc[0] == CLOUD_TABLE && type_lecture(son()) == CLOUD_TABLE && c->nb_zones == 1, "WAVE : la table (%d)", bloc[0]);
                break;
            case TYPE_CLOUD:
                VERIFIER(bloc[0] == CLOUD_GRAINS && bloc[1] == son_valeur(R_CLOUD_SIZE) && !son_sans_objet(son(), R_CLOUD_SIZE),
                         "CLOUD : le nuage (%d)", bloc[0]);
                break;
            default:
                VERIFIER(c->nb_zones == 1 && !memcmp(bloc, zeros, GRAIN_OCTETS) && empreinte() == cuit, "%s : la note", type_mot(t));
                break;
        }
        // Et retour : le son du départ, à l'octet, le même sample.
        type_changer(TYPE_NOTE);
        VERIFIER(!memcmp(son(), &depart, sizeof(son_t)), "%s puis NOTE : un autre son", type_mot(t));
        VERIFIER(empreinte() == cuit, "%s puis NOTE : un autre sample", type_mot(t));
    }
    // D'un type à l'autre sans repasser par NOTE, puis retour.
    for (int t = 1; t < NB_TYPES; t++)
        type_changer(t);
    for (int t = NB_TYPES - 2; t >= 0; t--)
        type_changer(t);
    VERIFIER(!memcmp(son(), &depart, sizeof(son_t)) && empreinte() == cuit, "les neuf à la suite, et retour");
    // Une ligne de l'historique par changement, « EDITED » ; revenir la défait.
    VERIFIER(son_modifie(), "changer de type marque le son");
    // D'autres façons de couper, sans rien changer : pour un type qui a les siennes.
    uint32_t bords[TRANCHES_MAX + 1];
    const int parts = prise_decouper(SLICE_EQUAL, 4, bords);
    VERIFIER(parts == 4 && abs((int)(bords[2] - bords[1]) - (int)(bords[1] - bords[0])) <= 1, "prise_decouper : %d parts (%u, %u, %u)",
             parts, (unsigned)bords[0], (unsigned)bords[1], (unsigned)bords[2]);
    VERIFIER(!memcmp(son(), &depart, sizeof(son_t)) && empreinte() == cuit, "prise_decouper n'a rien changé");
    // Recuire sans réglage : le même sample, la version avance.
    const uint32_t version = prise_version();
    prise_recuire();
    VERIFIER(prise_version() != version && empreinte() == cuit, "prise_recuire");
}

static void essai_offert(void)
{
    banc_titre("la case TYPE : seulement les types livrés");
    banc_demarrer();
    prendre();
    uint32_t avant = 0;
    for (int t = 0; t < NB_TYPES; t++)
        avant |= (uint32_t)type_livre(t) << t;
    type_livres_poser(0);                   // comme si aucune page de type n'avait son dessin
    VERIFIER(type_livre(TYPE_NOTE) && !type_livre(TYPE_KIT) && type_dernier_livre() == TYPE_NOTE, "NOTE seul est livré");
    VERIFIER(!son_regler(R_TYPE, TYPE_KIT) && son_valeur(R_TYPE) == TYPE_NOTE && son_max(son(), R_TYPE) == TYPE_NOTE,
             "la case ne passe pas à KIT : %s", type_mot(son_valeur(R_TYPE)));
    type_livres_poser(1u << TYPE_KIT | 1u << TYPE_TAPE);
    VERIFIER(type_livre(TYPE_NOTE) && type_livre(TYPE_KIT) && type_dernier_livre() == TYPE_TAPE && son_max(son(), R_TYPE) == TYPE_TAPE,
             "KIT et TAPE livrés");
    VERIFIER(son_regler(R_TYPE, TYPE_KIT) && son_valeur(R_TYPE) == TYPE_KIT, "la case passe à KIT");
    VERIFIER(son_regler(R_TYPE, TYPE_LOOP) && son_valeur(R_TYPE) == TYPE_TAPE, "puis saute à TAPE : %s", type_mot(son_valeur(R_TYPE)));
    VERIFIER(son_regler(R_TYPE, TYPE_TAPE - 1) && son_valeur(R_TYPE) == TYPE_KIT, "et redescend à KIT : %s", type_mot(son_valeur(R_TYPE)));
    VERIFIER(son_regler(R_TYPE, TYPE_NOTE) && !type_choisi(son()), "puis NOTE");
    type_livres_poser(0);
    // Un type pas livré que le son a déjà : la case le montre, et n'y revient pas.
    type_changer(TYPE_PLUCK);
    VERIFIER(son_max(son(), R_TYPE) == TYPE_PLUCK && son_regler(R_TYPE, TYPE_NOTE) && !son_regler(R_TYPE, TYPE_PLUCK), "PLUCK, pas livré");
    // La prise choisie n'est pas gardée dans le son.
    VERIFIER(son_valeur(R_NOTE_TAKE) == 0 && son()->lab[R_NOTE_TAKE - NB_PARAMS] == 0 && !son_regler(R_NOTE_TAKE, 1)
             && son_max(son(), R_NOTE_TAKE) == 0, "une seule prise : TAKES ne bouge pas");
    type_livres_poser(avant);
}

static bool detail_egal(const detail_types_t *a, const detail_types_t *b)
{
    return !memcmp(a, b, sizeof(*a));
}

static void essai_recette(void)
{
    banc_titre("la recette 4 : le type choisi, les blocs, le détail des types");
    banc_demarrer();
    son_t s, r;
    son_a_prise(&s);
    son_ecrire(&s, R_TYPE, TYPE_TAPE);
    son_ecrire(&s, R_TAPE_SPEED, -140);
    son_ecrire(&s, R_KIT_TUNE, 3);
    son_ecrire(&s, R_LOOP_TEMPO, 1240);
    son_ecrire(&s, R_PLAY_BEAT, 2);
    uint8_t buf[RECETTE_TYPES_MAX];
    int n = son_recette_ecrire(&s, buf, sizeof(buf));
    VERIFIER(type_choisi(&s) && n == 8 + 2 + 2 * NB_REGLAGES_RECETTE + 4 + 2 && buf[2] == RECETTE_VERSION_TYPES, "la recette %d, %d octets",
             buf[2], n);
    son_init(&r);
    VERIFIER(son_recette_lire(&r, buf, n) && son_lire(&r, R_TYPE) == TYPE_TAPE && type_choisi(&r) && son_lire(&r, R_TAPE_SPEED) == -140
             && son_lire(&r, R_KIT_TUNE) == 3 && son_lire(&r, R_LOOP_TEMPO) == 1240 && son_lire(&r, R_PLAY_BEAT) == 2,
             "rouverte : %s, SPEED %d", type_mot(son_lire(&r, R_TYPE)), son_lire(&r, R_TAPE_SPEED));
    VERIFIER(!memcmp(r.lab, s.lab, NB_REGLAGES_RECETTE * sizeof(s.lab[0])), "les mêmes réglages");
    VERIFIER(son_recette_ecrire(&s, buf, n - 1) == 0, "trop peu de place : rien");
    // Un seul réglage d'un bloc suffit à la demander ; aucun, et c'est la 2.
    son_a_prise(&r);
    son_ecrire(&r, R_GRAIN_ON, 1);
    VERIFIER(son_recette_ecrire(&r, buf, sizeof(buf)) > 0 && buf[2] == 2, "sans rien des types : la recette %d", buf[2]);
    son_ecrire(&r, R_PAD_SMEAR, 50);
    VERIFIER(son_recette_ecrire(&r, buf, sizeof(buf)) > 0 && buf[2] == RECETTE_VERSION_TYPES, "SMEAR réglé : la recette %d", buf[2]);

    // Le détail : chaque morceau, seul puis tous ensemble.
    static detail_types_t d, lu;
    memset(&d, 0, sizeof(d));
    son_a_prise(&s);
    n = son_recette_ecrire_types(&s, NULL, &d, buf, sizeof(buf));
    VERIFIER(buf[2] == 1, "un détail vide ne demande rien : la recette %d", buf[2]);
    d.coups[2].accord = 3;
    d.coups[2].niveau = -4;
    d.coups[5].groupe = 2;
    n = son_recette_ecrire_types(&s, NULL, &d, buf, sizeof(buf));
    VERIFIER(buf[2] == RECETTE_VERSION_TYPES && n == 8 + 2 + 2 * NB_REGLAGES_RECETTE + 4 + 2 + 3 + 4 * DETAIL_COUPS, "les coups : %d octets", n);
    VERIFIER(son_recette_lire_types(&r, NULL, &lu, buf, n) && detail_egal(&lu, &d), "les coups relus");
    for (int i = 0; i < DETAIL_MOTIF; i++)
        d.motif[i] = (uint8_t)(i * 7 + 1);
    for (int i = 0; i < DETAIL_ORDRE; i++)
        d.ordre[i] = (uint8_t)(15 - i);
    for (int i = 0; i < DETAIL_PHRASE; i++)
        d.phrase[i] = (uint8_t)(i * 13);
    strcpy(d.projet, "final");
    d.piste = 1;
    d.faite = TYPE_PAD + 1;
    n = son_recette_ecrire_types(&s, NULL, &d, buf, sizeof(buf));
    VERIFIER(n > 0 && n <= RECETTE_TYPES_MAX && son_recette_lire_types(&r, NULL, &lu, buf, n) && detail_egal(&lu, &d), "tout le détail (%d octets)", n);
    VERIFIER(son_recette_ecrire_types(&r, NULL, &lu, buf + 0, sizeof(buf)) == n, "récrite : la même longueur");
    // Abîmée : refusée, le son n'a pas changé.
    const son_t avant = r;
    for (int coupe = 9; coupe < n; coupe += 37)
        VERIFIER(!son_recette_lire_types(&r, NULL, &lu, buf, coupe) && !memcmp(&r, &avant, sizeof(r)), "coupée à %d : lue", coupe);
    // Un morceau d'une lettre inconnue se saute ; un morceau hors de ses bornes y revient.
    uint8_t plus[RECETTE_TYPES_MAX + 8];
    memcpy(plus, buf, (size_t)n);
    memcpy(plus + n, "Z\3\0abc", 6);
    VERIFIER(son_recette_lire_types(&r, NULL, &lu, plus, n + 6) && detail_egal(&lu, &d), "une lettre inconnue se saute");
    d.coups[0].accord = 99;
    d.coups[0].groupe = 9;
    d.piste = 77;
    n = son_recette_ecrire_types(&s, NULL, &d, buf, sizeof(buf));
    VERIFIER(son_recette_lire_types(&r, NULL, &lu, buf, n) && lu.coups[0].accord == 24 && lu.coups[0].groupe == 2 && lu.piste == 3,
             "hors bornes : %d, %d, %d", lu.coups[0].accord, lu.coups[0].groupe, lu.piste);
    // Une recette 4 dont le type est faux : pas dit.
    son_a_prise(&s);
    son_ecrire(&s, R_TYPE, TYPE_KIT);
    n = son_recette_ecrire(&s, buf, sizeof(buf));
    buf[10 + 2 * (R_TYPE - NB_PARAMS)] = 200;
    VERIFIER(son_recette_lire(&r, buf, n) && son_lire(&r, R_TYPE) >= 0 && son_lire(&r, R_TYPE) < NB_TYPES, "un type hors de la table : %d",
             son_lire(&r, R_TYPE));
}

static uint8_t *contenu(const char *fichier, size_t *n)
{
    char ch[160];
    snprintf(ch, sizeof(ch), SONS "/%s.son", fichier);
    FILE *f = fopen(ch, "rb");
    static uint8_t buf[1u << 20];
    *n = f ? fread(buf, 1, sizeof(buf), f) : 0;
    if (f)
        fclose(f);
    return buf;
}

typedef struct
{
    const uint8_t *o;
    size_t n;
} memoire_t;

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    const memoire_t *m = ctx;
    if (position + n > m->n)
        return false;
    memcpy(octets, m->o + position, n);
    return true;
}

static void essai_fichier(void)
{
    banc_titre("le fichier : « TYPE » pour un type choisi, rien de plus pour un son d'avant");
    faux_carte_vider();
    banc_demarrer();
    VERIFIER(carte_prete(), "pas de carte");
    prendre();
    son_nommer("Avant");
    char fichier[FICHIER_MAX];
    size_t n_avant, n;
    // Un son comme avant les types : pas de « TYPE », la recette d'avant.
    son_regler(R_SLICE_MODE, SLICE_HITS);
    VERIFIER(son_valeur(R_TYPE) == TYPE_KIT && carte_enregistrer(son(), fichier), "le son d'avant n'est pas enregistré");
    static uint8_t avant[1u << 20];
    memcpy(avant, contenu(fichier, &n_avant), sizeof(avant));
    VERIFIER(n_avant > 76 && !memcmp(avant + FSON_ENTETE, "PATC", 4), "pas de « TYPE » pour un type déduit");
    son_t r;
    VERIFIER(carte_charger(fichier, &r) && son_lire(&r, R_TYPE) == TYPE_KIT && !type_choisi(&r), "rouvert : KIT, déduit");
    son_charger(&r, "Avant loaded");
    VERIFIER(carte_enregistrer_dans(son(), fichier) && contenu(fichier, &n) && n == n_avant && !memcmp(contenu(fichier, &n), avant, n),
             "récrit : pas à l'octet (%u, %u)", (unsigned)n, (unsigned)n_avant);

    // Le même, son type choisi : « TYPE » après l'en-tête, 20 octets de plus et la recette 4.
    son_regler(R_SLICE_MODE, SLICE_OFF);
    type_changer(TYPE_KIT);
    type_detail_ecrire()->coups[1].accord = -2;
    type_detail_ecrire()->coups[1].groupe = 1;
    type_detail_change();
    const detail_types_t detail = *type_detail();
    const son_t ecrit = *son();
    son_nommer("Choisi");
    VERIFIER(type_choisi(son()) && carte_enregistrer(son(), fichier) && !strcmp(fichier, "choisi"), "pas enregistré « %s »", fichier);
    const uint8_t *o = contenu(fichier, &n);
    VERIFIER(n > 96 && !memcmp(o + FSON_ENTETE, "TYPE", 4) && o[FSON_ENTETE + 4] == 1 && o[FSON_ENTETE + 12] == TYPE_KIT
             && !memcmp(o + FSON_ENTETE + 20, "PATC", 4), "« TYPE » après l'en-tête");
    VERIFIER((o[8] | (uint32_t)o[9] << 8 | (uint32_t)o[10] << 16 | (uint32_t)o[11] << 24) == n, "l'en-tête dit la taille du fichier");
    // Le lecteur du cœur, qui ne connaît pas « TYPE » : il le saute, et tout se vérifie.
    memoire_t m = { o, n };
    static fson_lecteur_t l;
    static uint8_t tampon[FSON_BLOC];
    VERIFIER(fson_ouvrir(&l, lire, &m, (uint32_t)n) == FSON_OK && fson_verifier(&l, tampon, sizeof(tampon)) == FSON_OK
             && l.entete.forme == FSON_SAMPLE && l.recette_octets > 0, "le lecteur du cœur le refuse");
    type_detail_poser(NULL);
    VERIFIER(carte_charger(fichier, &r) && son_lire(&r, R_TYPE) == TYPE_KIT && type_choisi(&r), "rouvert : %s", type_mot(son_lire(&r, R_TYPE)));
    VERIFIER(!memcmp(r.lab, ecrit.lab, NB_REGLAGES_RECETTE * sizeof(r.lab[0])) && detail_egal(type_detail(), &detail), "les réglages, le détail");
    // Rangé (une étiquette : « ETIQ » passe devant), il garde son type.
    uint32_t date;
    VERIFIER(carte_marquer(fichier, 1, "drums", &date) && carte_charger(fichier, &r) && son_lire(&r, R_TYPE) == TYPE_KIT && type_choisi(&r),
             "rangé : %s", type_mot(son_lire(&r, R_TYPE)));
    // « TYPE » abîmé : le fichier est refusé par le lecteur (son CRC), pas lu de travers.
    static uint8_t copie[1u << 20];
    memcpy(copie, o, n);
    copie[FSON_ENTETE + 12] ^= 1;
    m.o = copie;
    VERIFIER(fson_ouvrir(&l, lire, &m, (uint32_t)n) == FSON_OK && fson_verifier(&l, tampon, sizeof(tampon)) != FSON_OK, "« TYPE » abîmé passe");
    faux_carte_vider();
}

static void essai_faite(void)
{
    banc_titre("la prise faite : une prise de plus, que les prises d'un instrument ne comptent pas");
    faux_carte_vider();
    banc_demarrer();
    prendre();
    son_nommer("Nappe");
    const uint32_t cuit = empreinte();
    uint32_t nb, n_faite;
    int type;
    const int16_t *prise = prise_gardee(&nb);
    VERIFIER(!prise_faite(&n_faite, &type) && n_faite == 0 && type == -1, "pas encore de prise faite");
    // Une « nappe » : la prise à l'envers, deux fois plus courte.
    static int16_t nappe[GARDEE_MAX];
    const uint32_t n = nb / 2;
    for (uint32_t i = 0; i < n; i++)
        nappe[i] = prise[nb - 1 - i];
    son_marquer(false);
    VERIFIER(prise_faite_poser(nappe, n, TYPE_PAD) && son_modifie(), "la prise faite n'est pas posée");
    const int16_t *f = prise_faite(&n_faite, &type);
    VERIFIER(f && f != nappe && n_faite == n && type == TYPE_PAD && !memcmp(f, nappe, n * sizeof(int16_t)), "elle est gardée, recopiée");
    VERIFIER(prises_nb(son()) == 1 && son_valeur(R_NOTE_TAKE) == 0 && !prises_choisir(1), "elle ne compte pas parmi les prises");
    prise_recuire();
    VERIFIER(prise_cuite() && prise_cuite()->nb_zones == 1 && empreinte() == cuit, "le sample de la note n'a pas changé");
    VERIFIER(type_detail()->faite == TYPE_PAD + 1, "le détail dit pour quel type");
    // Enregistrée avec le son, rouverte.
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    type_detail_poser(NULL);
    son_t r;
    VERIFIER(carte_charger(fichier, &r), "pas rouvert");
    son_charger(&r, "Nappe loaded");
    f = prise_faite(&n_faite, &type);
    VERIFIER(f && n_faite == n && type == TYPE_PAD && !memcmp(f, nappe, n * sizeof(int16_t)), "la prise faite relue");
    VERIFIER(prises_nb(son()) == 1 && empreinte() == cuit, "une seule prise à régler, le même sample");
    // Reposée : celle d'avant s'en va. Ôtée : il n'y en a plus.
    VERIFIER(prise_faite_poser(nappe, n / 2, TYPE_TALK) && prise_faite(&n_faite, &type) && n_faite == n / 2 && type == TYPE_TALK
             && prises_nb(son()) == 1, "reposée");
    prise_faite_oter();
    VERIFIER(!prise_faite(&n_faite, &type) && type_detail()->faite == 0 && prises_nb(son()) == 1, "ôtée");
    // Trop courte, ou sans prise : refusée.
    VERIFIER(!prise_faite_poser(nappe, 10, TYPE_PAD) && !prise_faite(NULL, NULL), "dix trames : refusée");
    // Une prise neuve l'oublie, avec le détail.
    VERIFIER(prise_faite_poser(nappe, n, TYPE_PAD), "posée de nouveau");
    type_detail_ecrire()->coups[0].accord = 5;
    prendre();
    VERIFIER(!prise_faite(NULL, NULL) && type_detail_vide(type_detail()), "une prise neuve : ni prise faite ni détail");
    faux_carte_vider();
}

// Le dessin des pages d'essai.
static void dessiner_essai(void)
{
    if (k_zone(K_CLE(1), 1))
        k_effacer(GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H);
}
// Deux pages d'essai, à un rang libre d'EXPORT : la première inscrite est aux PAD et aux
// TAPE, la seconde aux PAD seulement. La plus précise doit avoir l'onglet, quel que
// soit l'ordre où elles s'inscrivent.
static const page_t PAGE_LARGE = { .nom = "essai_type_large", .lieu = LIEU_EXPORT, .rang = 3, .rail = "WIDE",
                                   .source = POUR(TYPE_PAD) | POUR(TYPE_TAPE), .module = MODULE_AUCUN, .vue = "prise",
                                   .dessiner = dessiner_essai };
static const page_t PAGE_PRECISE = { .nom = "essai_type_precise", .lieu = LIEU_EXPORT, .rang = 3, .rail = "PAD",
                                     .source = POUR(TYPE_PAD), .module = MODULE_AUCUN, .vue = "prise", .dessiner = dessiner_essai };
static void __attribute__((constructor)) inscrire_page_d_essai(void)
{
    pages_inscrire(&PAGE_LARGE);
    pages_inscrire(&PAGE_PRECISE);
}

static void essai_rails(void)
{
    banc_titre("les rails : la page du type au premier rang de SYNTH, son mot, REC dans son tour");
    banc_demarrer();
    const page_t *kit = page_nommee("synth_kit");
    const page_t *rec = page_nommee("synth_rec"), *osc = page_nommee("synth_osc");
    VERIFIER(rec && osc && kit && type_livre(TYPE_KIT), "les pages de SYNTH");
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "synth_osc") && !strcmp(page_mot(osc), "OSC") && page_pour_ce_son(osc) && !page_pour_ce_son(rec),
             "des oscillateurs : %s", ui_essai_page());
    // Une prise : la page de sa note tient l'onglet (REC passe dans son tour).
    prendre();
    banc_attendre(2);
    const page_t *note = page_nommee("synth_note");
    VERIFIER(!strcmp(ui_essai_page(), "synth_note") && !strcmp(page_mot(note), "NOTE") && !strcmp(page_mot(rec), "REC")
             && !page_pour_ce_son(osc) && !page_pour_ce_son(kit), "une prise : %s, « %s »", ui_essai_page(),
             page_mot(note));
    banc_capture("Types-Rail-socle");
    // Les pages posées vides ne sont là pour personne : ni rail, ni tour.
    banc_touche(KEY_R);
    VERIFIER(strcmp(ui_essai_page(), "synth_note") && strncmp(ui_essai_page(), "synth_n", 7), "R mène à %s", ui_essai_page());
    page_rail(LIEU_SYNTH, 0);
    banc_attendre(2);
    // Un KIT : sa page prend l'onglet (elle est plus précise que REC), sans qu'on l'ouvre.
    type_changer(TYPE_KIT);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "synth_kit") && !strcmp(page_mot(kit), "KIT") && !strcmp(page_mot(rec), "REC"),
             "un KIT : %s", ui_essai_page());
    // REC est la première page de son tour : R y mène, L en revient.
    banc_touche(KEY_R);
    VERIFIER(!strcmp(ui_essai_page(), "synth_rec"), "R : %s", ui_essai_page());
    banc_touche(KEY_L);
    VERIFIER(!strcmp(ui_essai_page(), "synth_kit"), "L : %s", ui_essai_page());
    module_ouvrir(MODULE_FILTER);
    module_ouvrir(MODULE_OSC);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "synth_kit"), "le module de la source : %s", ui_essai_page());
    // Chaque type a maintenant sa page : un autre type la prend, sous son mot, et REC reste dans son tour.
    type_changer(TYPE_TALK);
    banc_attendre(2);
    const page_t *talk = page_nommee("synth_talk");
    VERIFIER(talk && !strcmp(ui_essai_page(), "synth_talk") && !strcmp(page_mot(talk), "TALK") && !strcmp(page_mot(rec), "REC"),
             "une TALK : %s, « %s »", ui_essai_page(), talk ? page_mot(talk) : "?");
    VERIFIER(strstr(ui_essai_lecture(6), "· TALK "), "l'étiquette du haut : « %s »", ui_essai_lecture(6));
    type_changer(TYPE_PLUCK);
    banc_attendre(2);
    VERIFIER(strstr(ui_essai_lecture(6), "· PLUCK "), "PLUCK : « %s »", ui_essai_lecture(6));
    banc_ouvrir("export_form");             // EXPORT dit ce qui sort
    VERIFIER(strstr(ui_essai_lecture(6), "· SAMPLE "), "PLUCK, dans EXPORT : « %s »", ui_essai_lecture(6));
    module_ouvrir(MODULE_OSC);
    type_changer(TYPE_NOTE);
    banc_attendre(2);
    VERIFIER(strstr(ui_essai_lecture(6), "· SAMPLE ") && !strcmp(ui_essai_page(), "synth_note"), "NOTE : %s, « %s »",
             ui_essai_page(), ui_essai_lecture(6));

    // À un même rang, la plus précise a l'onglet ; l'autre, qui est aux prises, la suit dans son tour.
    page_rail(LIEU_EXPORT, 3);
    banc_attendre(2);
    VERIFIER(page()->lieu != LIEU_EXPORT || page()->rang != 3, "NOTE : personne à ce rang (%s)", ui_essai_page());
    type_changer(TYPE_TAPE);
    page_rail(LIEU_EXPORT, 3);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "essai_type_large"), "TAPE : %s", ui_essai_page());
    type_changer(TYPE_PAD);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "essai_type_precise"), "PAD : %s", ui_essai_page());
    banc_touche(KEY_R);
    VERIFIER(!strcmp(ui_essai_page(), "essai_type_large"), "PAD, R : %s", ui_essai_page());
    type_changer(TYPE_NOTE);
    banc_attendre(2);
    VERIFIER(page()->rang != 3 || page()->lieu != LIEU_EXPORT, "NOTE : %s n'est plus là pour ce son", ui_essai_page());
}

int main(void)
{
    essai_numeros();
    essai_deduire();
    essai_changer();
    essai_offert();
    essai_recette();
    essai_fichier();
    essai_faite();
    essai_rails();
    return banc_bilan("types");
}
