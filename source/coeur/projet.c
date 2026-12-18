// TakoTakt DS : le projet par défaut et la relecture d'un projet.

#include <stdio.h>
#include <string.h>

#include "projet.h"

const char *const NOMS_CHOIX_BASSE[NB_CHOIX_BASSE] = { "R", "3", "5", "7", "8", "5b" };
const char *const NOMS_MODES_ARP[NB_MODES_ARP] = { "Haut", "Bas", "H-B", "Hasard" };
const char *const NOMS_PISTES[NB_PISTES + 1] = { "Accords", "Basse", "Arpège", "Mélodie", "Batterie" };
const char *const NOMS_PISTES_COURTS[NB_PISTES + 1] = { "ACC", "BAS", "ARP", "MEL", "BAT" };
const char *const NOMS_FUTS[NB_FUTS] = { "Kick", "Caisse", "Charley" };
const char *const NOMS_SONS_FUT[NB_SONS_FUT] = { "Accord", "Déclin", "Timbre", "Volume" };
const uint8_t NOTES_FUTS[NB_FUTS] = { 36, 38, 42 };

int fut_de_note(int note)
{
    int n = ((note % 12) + 12) % 12;
    return n < 2 ? FUT_KICK : (n < 6 ? FUT_CAISSE : FUT_CHARLEY);
}

void batterie_vide(batterie_t *b)
{
    // Kick rond, caisse claire plus bruit que corps, charley fermé.
    static const uint8_t SONS[NB_FUTS][NB_SONS_FUT] =
    {
        { 50, 70, 64, 110 },
        { 64, 64, 80, 95 },
        { 64, 40, 40, 80 },
    };
    memset(b, 0, sizeof(*b));
    b->longueur = NB_PAS;       // une mesure
    b->canal = 9;
    b->sortie = SORTIE_SYNTHE | SORTIE_MIDI;
    b->volume = 100;
    b->envoi = 100;
    memcpy(b->son, SONS, sizeof(SONS));
    for (int f = 0; f < NB_FUTS; f++)
        for (int i = 0; i < PAS_MAX; i++)
        {
            b->pas[f][i].val = NOTES_FUTS[f];
            b->pas[f][i].vel = 100;
            b->pas[f][i].duree = 1;
            b->pas[f][i].prob = 100;
        }
}

static void pas(piste_t *pi, int i, int val, int vel, int duree)
{
    pi->pas[i].on = 1;
    pi->pas[i].val = (uint8_t)val;
    pi->pas[i].vel = (uint8_t)vel;
    pi->pas[i].duree = (uint8_t)duree;
    pi->pas[i].prob = 100;
}

static void accord(projet_t *p, int i, int fond, int qualite, int renv, int octave)
{
    accord_t *a = &p->accords[i];
    a->fond = (uint8_t)fond;
    a->qualite = (uint8_t)qualite;
    a->renv = (uint8_t)renv;
    a->voicing = 0;
    a->octave = (int8_t)octave;
    a->duree = 4;
}

void projet_vide(projet_t *p)
{
    memset(p, 0, sizeof(*p));
    memcpy(p->magie, "SYDS", 4);
    p->version = PROJET_VERSION;
    p->taille = sizeof(projet_t);
    strcpy(p->nom, "Sans titre");
    p->tempo = 120;
    p->swing = SWING_DROIT;
    p->tonique = 0;
    p->mode = 0;
    p->nb_accords = 1;
    p->envoi_horloge = 1;
    p->echo_temps = 3;
    p->echo_retour = 50;
    p->echo_niveau = 70;
    p->volume = 100;
    for (int i = 0; i < NB_ACCORDS; i++)
        accord(p, i, 0, 0, 0, 3);

    static const char *const prereglage[NB_PISTES] = { "Pad chaud", "Basse ronde", "Pluck", "Lead carré" };
    for (int t = 0; t < NB_PISTES; t++)
    {
        piste_t *pi = &p->pistes[t];
        pi->longueur = NB_PAS;     // une mesure
        pi->canal = (uint8_t)t;
        pi->sortie = SORTIE_SYNTHE | SORTIE_MIDI;
        pi->etendue = 1;
        pi->patch = PREREGLAGES[prereglage_nomme(prereglage[t])].patch;
        for (int i = 0; i < PAS_MAX; i++)
        {
            pi->pas[i].val = t == PISTE_MELODIE ? 72 : 0;
            pi->pas[i].vel = 100;
            pi->pas[i].duree = 1;
            pi->pas[i].prob = 100;
        }
    }
    batterie_vide(&p->batterie);
    // Le set : une scène, où tout joue.
    p->nb_scenes = 1;
    p->depart = DEPART_MESURE;
    scene_nouvelle(&p->scenes[0], 1, JOUENT_TOUT);
}

// La démo suit les accords de « Hometown » (French 79) : La mineur, 118 BPM
// (117,9 relevés). Le morceau tourne sur Am Am F Fmaj9, une mesure chacun ;
// ses 156 mesures ne tiennent pas en 16 accords, la démo en garde 16 : la
// boucle, puis trois variantes du morceau (mesures 54, 70 et 82 du relevé).
//   Am      Am    F   Fmaj9
//   Am      Am7   F   Fmaj9
//   Dm      Dm    F   F
//   Bbmaj7  Am/E  F   Fmaj9     (Bbmaj7 s'écrit A#maj7 à l'écran)
static void accord_temps(projet_t *p, int i, int fond, int qualite, int renv, int octave, int temps)
{
    accord(p, i, fond, qualite, renv, octave);
    p->accords[i].duree = (uint8_t)temps;
}

void projet_defaut(projet_t *p)
{
    projet_vide(p);
    strcpy(p->nom, "Démo");
    p->tempo = 118;
    p->tonique = 9;
    p->mode = 1;
    p->nb_accords = 13;
    accord_temps(p, 0, 9, 1, 0, 2, 8);      // Am, deux mesures
    accord_temps(p, 1, 5, 0, 0, 2, 4);      // F
    accord_temps(p, 2, 5, 17, 0, 2, 4);     // Fmaj9
    accord_temps(p, 3, 9, 1, 0, 2, 4);      // Am
    accord_temps(p, 4, 9, 4, 0, 2, 4);      // Am7
    accord_temps(p, 5, 5, 0, 0, 2, 4);      // F
    accord_temps(p, 6, 5, 17, 0, 2, 4);     // Fmaj9
    accord_temps(p, 7, 2, 1, 0, 2, 8);      // Dm, deux mesures
    p->accords[7].voicing = 2;              // ouvert : D2 A2 F3, moins sourd
    accord_temps(p, 8, 5, 0, 0, 2, 8);      // F, deux mesures
    accord_temps(p, 9, 10, 3, 0, 2, 4);     // Bbmaj7
    accord_temps(p, 10, 9, 1, 2, 1, 4);     // Am/E : E2 A2 C3
    accord_temps(p, 11, 5, 0, 0, 2, 4);     // F
    accord_temps(p, 12, 5, 17, 0, 2, 4);    // Fmaj9

    piste_t *acc = &p->pistes[PISTE_ACCORDS];
    pas(acc, 0, 0, 100, 3);
    pas(acc, 3, 0, 80, 2);
    pas(acc, 6, 0, 90, 3);
    pas(acc, 10, 0, 80, 2);
    pas(acc, 12, 0, 95, 4);

    piste_t *bas = &p->pistes[PISTE_BASSE];
    pas(bas, 0, BASSE_FOND, 110, 2);
    pas(bas, 3, BASSE_FOND, 90, 1);
    pas(bas, 6, BASSE_QUINTE, 95, 1);
    pas(bas, 8, BASSE_FOND, 105, 2);
    pas(bas, 11, BASSE_OCTAVE, 90, 1);
    pas(bas, 14, BASSE_QUINTE, 95, 1);

    piste_t *arp = &p->pistes[PISTE_ARPEGE];
    arp->mode = ARP_HAUT_BAS;
    arp->etendue = 2;
    arp->octave = 1;
    for (int i = 0; i < NB_PAS; i++)
    {
        pas(arp, i, 0, i % 4 == 0 ? 100 : (i % 2 ? 60 : 80), 1);
        if (i % 2)
            arp->pas[i].prob = 70;
    }

    // La mélodie : une mesure qui monte sur A C E G puis redescend E D C,
    // et une anacrouse en G. Chacune de ses notes tient sur tous les accords
    // de la démo (aucune neuvième mineure : voir l'essai). Les notes qui se
    // chevauchent se lient (legato, glisse) ; le C5 lié et l'anacrouse ne
    // jouent pas à chaque mesure, ce qui varie la phrase.
    piste_t *mel = &p->pistes[PISTE_MELODIE];
    pas(mel, 0, 81, 95, 2);     // A4
    pas(mel, 2, 84, 80, 2);     // C5, lié au E5
    mel->pas[2].prob = 75;
    pas(mel, 3, 88, 110, 4);    // E5, lié au G5 : l'accent, à contretemps
    pas(mel, 6, 91, 90, 2);     // G5, lié au E5
    pas(mel, 7, 88, 95, 3);     // E5
    pas(mel, 10, 86, 85, 3);    // D5, lié au C5
    pas(mel, 12, 84, 100, 3);   // C5
    pas(mel, 15, 79, 70, 1);    // G4, une fois sur deux
    mel->pas[15].prob = 50;
    mel->patch = PREREGLAGES[prereglage_nomme("Lead chant")].patch;

    // La batterie : kick à chaque temps, caisse claire sur les 2 et 4,
    // charley entre les temps (et un petit, une fois sur deux, à la fin).
    batterie_t *b = &p->batterie;
    for (int i = 0; i < NB_PAS; i += 4)
    {
        b->pas[FUT_KICK][i].on = 1;
        b->pas[FUT_KICK][i].vel = 110;
        b->pas[FUT_CHARLEY][i + 2].on = 1;
        b->pas[FUT_CHARLEY][i + 2].vel = 90;
    }
    b->pas[FUT_CAISSE][4].on = b->pas[FUT_CAISSE][12].on = 1;
    b->pas[FUT_CHARLEY][15].on = 1;
    b->pas[FUT_CHARLEY][15].vel = 55;
    b->pas[FUT_CHARLEY][15].prob = 50;
    // Un peu d'écho (la croche pointée du projet) sur la caisse et le
    // charley ; le kick reste sec.
    b->echo[FUT_CAISSE] = 30;
    b->echo[FUT_CHARLEY] = 40;

    // Le set : l'intro (les accords et l'arpège), le couplet sans la mélodie
    // ni la caisse, le refrain où tout joue, un pont (les accords et la
    // mélodie), le refrain encore, puis les accords seuls pour finir.
    static const struct
    {
        const char *nom;
        uint8_t cycle, jouent;
    } SET[] =
    {
        { "Intro", 8, 0x05 },
        { "Couplet", 16, 0xB7 },
        { "Refrain", 16, JOUENT_TOUT },
        { "Pont", 8, 0x09 },
        { "Refrain", 16, JOUENT_TOUT },
        { "Fin", 8, 0x01 },
    };
    p->nb_scenes = sizeof(SET) / sizeof(SET[0]);
    for (int i = 0; i < p->nb_scenes; i++)
    {
        scene_nouvelle(&p->scenes[i], i + 1, SET[i].jouent);
        strcpy(p->scenes[i].nom, SET[i].nom);
        p->scenes[i].cycle = SET[i].cycle;
    }
}

// Coupé à max − 1 octets sans couper un caractère en deux, les octets de
// contrôle ôtés, les espaces de bord aussi ; « defaut » s'il ne reste rien.
static void nom_borne(char *nom, int max, const char *defaut)
{
    char t[NOM_MAX];
    int n = 0;
    for (int i = 0; nom[i] && n < max - 1; )
    {
        unsigned char c = (unsigned char)nom[i];
        int l = c < 0x80 ? 1 : ((c & 0xE0) == 0xC0 ? 2 : ((c & 0xF0) == 0xE0 ? 3 : ((c & 0xF8) == 0xF0 ? 4 : 0)));
        if (l == 0)
        {
            i++;
            continue;
        }
        bool complet = true;
        for (int k = 1; k < l; k++)
            if (((unsigned char)nom[i + k] & 0xC0) != 0x80)
                complet = false;
        if (!complet)
        {
            i++;
            continue;
        }
        if (n + l > max - 1)
            break;
        if (!(l == 1 && c < 0x20) && c != 0x7F)
            for (int k = 0; k < l; k++)
                t[n++] = nom[i + k];
        i += l;
    }
    t[n] = 0;
    int a = 0;
    while (t[a] == ' ')
        a++;
    int b = n;
    while (b > a && t[b - 1] == ' ')
        b--;
    t[b] = 0;
    if (b <= a)
        strcpy(nom, defaut);
    else
        memmove(nom, t + a, (size_t)(b - a + 1));
}

void nom_propre(char *nom)
{
    nom_borne(nom, NOM_MAX, "Sans titre");
}

void nom_scene_propre(char *nom, int n)
{
    char defaut[NOM_SCENE];
    snprintf(defaut, sizeof(defaut), "Scène %d", n);
    nom_borne(nom, NOM_SCENE, defaut);
}

void scene_nouvelle(scene_t *s, int n, uint8_t jouent)
{
    memset(s, 0, sizeof(*s));
    nom_scene_propre(s->nom, n);
    s->cycle = 8;
    s->jouent = jouent;
}

uint8_t projet_jouent(const projet_t *p)
{
    uint8_t j = 0;
    for (int t = 0; t < NB_PISTES; t++)
        j |= (uint8_t)(!p->pistes[t].muet << t);
    j |= (uint8_t)(!p->batterie.muet << NB_PISTES);
    j |= (uint8_t)((~p->batterie.muets & ((1 << NB_FUTS) - 1)) << (NB_PISTES + 1));
    return j;
}

void projet_faire_jouer(projet_t *p, uint8_t jouent)
{
    for (int t = 0; t < NB_PISTES; t++)
        p->pistes[t].muet = !(jouent >> t & 1);
    p->batterie.muet = !(jouent >> NB_PISTES & 1);
    p->batterie.muets = (uint8_t)(~(jouent >> (NB_PISTES + 1)) & ((1 << NB_FUTS) - 1));
}

int projet_valider(projet_t *p)
{
    if (memcmp(p->magie, "SYDS", 4) != 0 || p->version != PROJET_VERSION
        || p->taille != sizeof(projet_t))
        return 0;
    p->nom[NOM_MAX - 1] = 0;
    nom_propre(p->nom);
    p->tempo = (uint16_t)borner(p->tempo, 40, 240);
    p->swing = (uint8_t)borner(p->swing, SWING_DROIT, SWING_MAX);
    p->solo = p->solo ? 1 : 0;
    p->tonique = (uint8_t)borner(p->tonique, 0, 11);
    p->mode = (uint8_t)borner(p->mode, 0, NB_MODES - 1);
    p->nb_accords = (uint8_t)borner(p->nb_accords, 1, NB_ACCORDS);
    p->horloge = p->horloge ? 1 : 0;
    p->envoi_horloge = p->envoi_horloge ? 1 : 0;
    p->echo_temps = (uint8_t)borner(p->echo_temps, 1, 16);
    p->echo_retour = (uint8_t)borner(p->echo_retour, 0, 127);
    p->echo_niveau = (uint8_t)borner(p->echo_niveau, 0, 127);
    p->volume = (uint8_t)borner(p->volume, 0, 127);
    for (int i = 0; i < NB_ACCORDS; i++)
    {
        accord_t *a = &p->accords[i];
        a->fond = (uint8_t)borner(a->fond, 0, 11);
        a->qualite = (uint8_t)borner(a->qualite, 0, NB_QUALITES - 1);
        a->renv = (uint8_t)borner(a->renv, 0, 3);
        a->voicing = (uint8_t)borner(a->voicing, 0, NB_VOICINGS - 1);
        a->octave = (int8_t)borner(a->octave, 0, 6);
        a->duree = (uint8_t)borner(a->duree, 1, 16);
    }
    for (int t = 0; t < NB_PISTES; t++)
    {
        piste_t *pi = &p->pistes[t];
        pi->longueur = (uint8_t)borner(pi->longueur, 1, PAS_MAX);
        pi->canal = (uint8_t)borner(pi->canal, 0, 15);
        pi->sortie &= SORTIE_SYNTHE | SORTIE_MIDI;
        pi->octave = (int8_t)borner(pi->octave, -3, 3);
        pi->muet = pi->muet ? 1 : 0;
        pi->mode = (uint8_t)borner(pi->mode, 0, t == PISTE_ARPEGE ? NB_MODES_ARP - 1 : 3);
        pi->etendue = (uint8_t)borner(pi->etendue, 1, 3);
        for (int i = 0; i < PAS_MAX; i++)
        {
            pas_t *s = &pi->pas[i];
            s->on = s->on ? 1 : 0;
            s->val = (uint8_t)borner(s->val, 0, t == PISTE_BASSE ? NB_CHOIX_BASSE - 1 : 127);
            s->vel = (uint8_t)borner(s->vel, 1, 127);
            s->duree = (uint8_t)borner(s->duree, 1, 16);
            s->prob = (uint8_t)borner(s->prob, 0, 100);
        }
        for (int i = 0; i < NB_PARAMS; i++)
            pi->patch.p[i] = (uint8_t)borner(pi->patch.p[i], 0, PARAMS[i].max);
    }
    batterie_t *b = &p->batterie;
    b->longueur = (uint8_t)borner(b->longueur, 1, PAS_MAX);
    b->canal = (uint8_t)borner(b->canal, 0, 15);
    b->sortie &= SORTIE_SYNTHE | SORTIE_MIDI;
    b->muet = b->muet ? 1 : 0;
    for (int f = 0; f < NB_FUTS; f++)
    {
        for (int i = 0; i < PAS_MAX; i++)
        {
            pas_t *s = &b->pas[f][i];
            s->on = s->on ? 1 : 0;
            s->val = (uint8_t)borner(s->val, 0, 127);
            s->vel = (uint8_t)borner(s->vel, 1, 127);
            s->duree = (uint8_t)borner(s->duree, 1, 16);
            s->prob = (uint8_t)borner(s->prob, 0, 100);
        }
        for (int k = 0; k < NB_SONS_FUT; k++)
            b->son[f][k] = (uint8_t)borner(b->son[f][k], 0, 127);
        b->echo[f] = (uint8_t)borner(b->echo[f], 0, 127);
        b->modele[f] = (uint8_t)borner(b->modele[f], 0, NB_MODELES_FUT - 1);
    }
    b->reserve = 0;
    b->muets &= (1 << NB_FUTS) - 1;
    b->volume = (uint8_t)borner(b->volume, 0, 127);
    b->envoi = (uint8_t)borner(b->envoi, 0, 127);
    memset(b->reserve7, 0, sizeof(b->reserve7));
    // Le set : les scènes d'après la dernière sont vides.
    p->nb_scenes = (uint8_t)borner(p->nb_scenes, 1, NB_SCENES);
    p->depart = (uint8_t)borner(p->depart, 0, NB_DEPARTS - 1);
    memset(p->reserve8, 0, sizeof(p->reserve8));
    for (int i = 0; i < NB_SCENES; i++)
    {
        scene_t *s = &p->scenes[i];
        if (i >= p->nb_scenes)
        {
            memset(s, 0, sizeof(*s));
            continue;
        }
        s->nom[NOM_SCENE - 1] = 0;
        nom_scene_propre(s->nom, i + 1);
        s->cycle = (uint8_t)borner(s->cycle, 1, CYCLE_MAX);
        memset(s->reserve, 0, sizeof(s->reserve));
    }
    return 1;
}

// Les versions d'avant, telles qu'elles s'écrivaient, avec 16 pas par piste
// (PAS_V5). La version 2 : des patchs de 32 réglages, le swing en impulsions
// (0 à 3) ; la version 1, la même sans le nom.
typedef struct
{
    pas_t pas[PAS_V5];
    uint8_t longueur, canal, sortie;
    int8_t octave;
    uint8_t muet, mode, etendue, reserve;
    uint8_t patch[32];
} piste_v2_t;

typedef struct
{
    char magie[4];
    uint16_t version, taille;
    char nom[NOM_MAX];
    uint16_t tempo;
    uint8_t swing, tonique, mode, nb_accords, horloge, envoi_horloge, echo_temps,
            echo_retour, echo_niveau, volume, septiemes, reserve[3];
    accord_t accords[NB_ACCORDS];
    piste_v2_t pistes[NB_PISTES];
} projet_v2_t;

#define TAILLE_V1 (sizeof(projet_v2_t) - NOM_MAX)

// Les versions 3 à 5 : l'en-tête et les accords d'aujourd'hui, puis les
// pistes et la batterie à 16 pas. La version 4 s'arrêtait au son choisi des
// fûts (modele), la version 3 avant la batterie.
#define PARAMS_V5 40

typedef struct
{
    pas_t pas[PAS_V5];
    uint8_t longueur, canal, sortie;
    int8_t octave;
    uint8_t muet, mode, etendue, reserve;
    uint8_t patch[PARAMS_V5];
} piste_v5_t;

typedef struct
{
    pas_t pas[NB_FUTS][PAS_V5];
    uint8_t longueur, canal, sortie, muet;
    uint8_t son[NB_FUTS][NB_SONS_FUT];
    uint8_t echo[NB_FUTS];
    uint8_t reserve;
    uint8_t modele[NB_FUTS];
    uint8_t muets;
    uint8_t reserve5[4];
} batterie_v5_t;

typedef struct
{
    uint8_t entete[offsetof(projet_t, pistes)];
    piste_v5_t pistes[NB_PISTES];
    batterie_v5_t batterie;
} projet_v5_t;

_Static_assert(sizeof(projet_v5_t) == TAILLE_V5, "la version 5 d'un projet ne se relirait plus");
_Static_assert(offsetof(projet_v5_t, batterie) + offsetof(batterie_v5_t, modele) == TAILLE_V4,
               "la version 4 d'un projet ne se relirait plus");
_Static_assert(offsetof(projet_v5_t, batterie) == TAILLE_V3, "la version 3 d'un projet ne se relirait plus");
_Static_assert(NB_PARAMS == PARAMS_V5, "un réglage ajouté : le compléter dans depuis_v5");
_Static_assert(offsetof(projet_t, nb_scenes) == TAILLE_V6, "la version 6 d'un projet ne se relirait plus");

static void depuis_v2(const projet_v2_t *a, projet_t *p)
{
    static const uint8_t SWING_V2[4] = { 50, 58, 67, 75 };
    projet_vide(p);
    memcpy(p->nom, a->nom, NOM_MAX);
    p->tempo = a->tempo;
    p->swing = SWING_V2[a->swing > 3 ? 3 : a->swing];
    p->tonique = a->tonique;
    p->mode = a->mode;
    p->nb_accords = a->nb_accords;
    p->horloge = a->horloge;
    p->envoi_horloge = a->envoi_horloge;
    p->echo_temps = a->echo_temps;
    p->echo_retour = a->echo_retour;
    p->echo_niveau = a->echo_niveau;
    p->volume = a->volume;
    p->septiemes = a->septiemes;
    memcpy(p->accords, a->accords, sizeof(p->accords));
    for (int t = 0; t < NB_PISTES; t++)
    {
        const piste_v2_t *x = &a->pistes[t];
        piste_t *pi = &p->pistes[t];
        memcpy(pi->pas, x->pas, sizeof(x->pas));
        pi->longueur = x->longueur;
        pi->canal = x->canal;
        pi->sortie = x->sortie;
        pi->octave = x->octave;
        pi->muet = x->muet;
        pi->mode = x->mode;
        pi->etendue = x->etendue;
        memcpy(pi->patch.p, x->patch, sizeof(x->patch));
        patch_completer(&pi->patch);
    }
}

// Les pas d'après le 16e sont ceux d'un projet vide (éteints) ; sans la
// batterie (version 3), celle d'un projet vide.
static void depuis_v5(const projet_v5_t *a, bool avec_batterie, projet_t *p)
{
    projet_vide(p);
    memcpy(p, a->entete, sizeof(a->entete));
    p->version = PROJET_VERSION;
    p->taille = sizeof(projet_t);
    for (int t = 0; t < NB_PISTES; t++)
    {
        const piste_v5_t *x = &a->pistes[t];
        piste_t *pi = &p->pistes[t];
        memcpy(pi->pas, x->pas, sizeof(x->pas));
        pi->longueur = x->longueur;
        pi->canal = x->canal;
        pi->sortie = x->sortie;
        pi->octave = x->octave;
        pi->muet = x->muet;
        pi->mode = x->mode;
        pi->etendue = x->etendue;
        pi->reserve = x->reserve;
        memcpy(pi->patch.p, x->patch, sizeof(x->patch));
    }
    if (!avec_batterie)
        return;
    const batterie_v5_t *y = &a->batterie;
    batterie_t *b = &p->batterie;
    for (int f = 0; f < NB_FUTS; f++)
        memcpy(b->pas[f], y->pas[f], sizeof(y->pas[f]));
    b->longueur = y->longueur;
    b->canal = y->canal;
    b->sortie = y->sortie;
    b->muet = y->muet;
    memcpy(b->son, y->son, sizeof(b->son));
    memcpy(b->echo, y->echo, sizeof(b->echo));
    memcpy(b->modele, y->modele, sizeof(b->modele));
    b->muets = y->muets;
}

// Un projet d'avant le set : une scène, ce qu'il jouait.
static int sans_set(projet_t *p)
{
    p->scenes[0].jouent = projet_jouent(p);
    return projet_valider(p);
}

int projet_relire(const void *octets, size_t taille, projet_t *p)
{
    const uint8_t *o = octets;
    if (taille < 8 || memcmp(o, "SYDS", 4) != 0)
        return 0;
    uint16_t version = (uint16_t)(o[4] | o[5] << 8);
    if (version == PROJET_VERSION && taille >= sizeof(projet_t))
    {
        memcpy(p, o, sizeof(projet_t));
        return projet_valider(p);
    }
    if (version == 6 && taille >= TAILLE_V6)
    {
        // Sans le set : une scène, ce que jouait le projet ; la batterie à
        // son volume et son envoi tels quels.
        projet_vide(p);
        memcpy(p, o, TAILLE_V6);
        p->version = PROJET_VERSION;
        p->taille = sizeof(projet_t);
        p->batterie.volume = 100;
        p->batterie.envoi = 100;
        return sans_set(p);
    }
    static union
    {
        projet_v2_t v2;
        projet_v5_t v5;
    } a;
    if (version >= 3 && version <= 5)
    {
        // La version 4 : chaque fût a son premier son (celui d'avant),
        // aucun n'est coupé ; la version 3, une batterie vide.
        static const uint16_t TAILLES[3] = { TAILLE_V3, TAILLE_V4, TAILLE_V5 };
        size_t t = TAILLES[version - 3];
        if (taille < t)
            return 0;
        memset(&a.v5, 0, sizeof(a.v5));
        memcpy(&a.v5, o, t);
        depuis_v5(&a.v5, version > 3, p);
        return sans_set(p);
    }
    if (version == 2 && taille >= sizeof(projet_v2_t))
    {
        memcpy(&a.v2, o, sizeof(a.v2));
        depuis_v2(&a.v2, p);
        return sans_set(p);
    }
    if (version == 1 && taille >= TAILLE_V1)
    {
        memcpy(&a.v2, o, 8);
        memcpy((uint8_t *)&a.v2 + 8 + NOM_MAX, o + 8, TAILLE_V1 - 8);
        strcpy(a.v2.nom, "Ancien projet");
        depuis_v2(&a.v2, p);
        return sans_set(p);
    }
    return 0;
}

int projet_nom_de(const void *octets, size_t taille, char *nom)
{
    const uint8_t *o = octets;
    if (taille < 8 || memcmp(o, "SYDS", 4) != 0)
        return 0;
    uint16_t version = (uint16_t)(o[4] | o[5] << 8);
    if (version == 1)
    {
        strcpy(nom, "Ancien projet");
        return 1;
    }
    if (version < 2 || version > PROJET_VERSION || taille < PROJET_ENTETE)
        return 0;
    memcpy(nom, o + 8, NOM_MAX);
    nom[NOM_MAX - 1] = 0;
    nom_propre(nom);
    return 1;
}
