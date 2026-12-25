// TakoTakt Lab : le son en cours, le chemin d'écriture, les gestes.

#include <stdio.h>
#include <string.h>

#include "modele/historique.h"
#include "modele/prise.h"
#include "modele/son.h"
#include "moteur/moteur.h"

// Lire et écrire un son

int son_lire(const son_t *s, int id)
{
    if (id < 0 || id >= NB_REGLAGES)
        return 0;
    return id < NB_PARAMS ? s->patch.p[id] : s->lab[id - NB_PARAMS];
}

// La durée de la prise gardée, en centièmes de seconde.
static int prise_centiemes(const son_t *s)
{
    return (int)((uint64_t)s->prise_trames * 100u / prise_freq());
}

// Les bornes de la table, resserrées par le son : le découpage de la prise
// tient dans la prise, sa fin après son début, la boucle entre les deux ;
// l'étendue du sample garde son bas sous son haut.
int son_min(const son_t *s, int id)
{
    switch (id)
    {
        case R_REC_END: return son_lire(s, R_REC_START) + 1;
        case R_REC_LOOP_AT: return son_lire(s, R_REC_START);
        case R_EXPORT_HIGH: return son_lire(s, R_EXPORT_LOW);
        default: return REGLAGES[id].min;
    }
}

int son_max(const son_t *s, int id)
{
    int max = reglage_max(id);
    switch (id)
    {
        case R_REC_START:
            max = son_lire(s, R_REC_END) - 1;
            break;
        case R_REC_END:
            if (s->prise_trames && prise_centiemes(s) < max)
                max = prise_centiemes(s);
            break;
        case R_REC_LOOP_AT:
            max = son_lire(s, R_REC_END) - 1;
            break;
        case R_EXPORT_LOW:
            max = son_lire(s, R_EXPORT_HIGH);
            break;
        default:
            break;
    }
    int min = son_min(s, id);
    return max < min ? min : max;
}

void son_ecrire(son_t *s, int id, int valeur)
{
    if (id < 0 || id >= NB_REGLAGES)
        return;
    valeur = borner(valeur, son_min(s, id), son_max(s, id));
    if (id < NB_PARAMS)
        s->patch.p[id] = (uint8_t)valeur;
    else
        s->lab[id - NB_PARAMS] = (int16_t)valeur;
}

void son_borner(son_t *s)
{
    for (int passe = 0; passe < 2; passe++)
        for (int id = 0; id < NB_REGLAGES; id++)
            son_ecrire(s, id, son_lire(s, id));
}

void son_init(son_t *s)
{
    memset(s, 0, sizeof(*s));
    strcpy(s->nom, "Init");
    s->source = SOURCE_OSC;
    // Dans l'ordre de la table : chaque réglage à son départ (les bornes qui
    // dépendent d'un autre réglage se resserrent ensuite toutes seules).
    for (int id = 0; id < NB_PARAMS; id++)
        s->patch.p[id] = (uint8_t)REGLAGES[id].depart;
    for (int id = NB_PARAMS; id < NB_REGLAGES; id++)
        s->lab[id - NB_PARAMS] = REGLAGES[id].depart;
    // Une machine forte (l'iPhone) n'a pas à compter les octets : un son neuf
    // s'y rend à 32 kHz, avec tous ses aigus.
    if (labo_est_forte())
        s->lab[R_EXPORT_RATE - NB_PARAMS] = 1;
}

void son_usine(son_t *s, int prereglage)
{
    // Le patch change, ce qui est au Lab repart de zéro : PUSH éteint.
    son_init(s);
    prereglage = borner(prereglage, 0, NB_PREREGLAGES - 1);
    s->patch = PREREGLAGES[prereglage].patch;
    snprintf(s->nom, NOM_MAX, "%s", PREREGLAGES[prereglage].nom);
}

static bool carre(const son_t *s)
{
    return s->source == SOURCE_OSC && (s->patch.p[P_FORME1] == 1 || s->patch.p[P_FORME2] == 1);
}

bool son_sans_objet(const son_t *s, int id)
{
    bool prise = s->source == SOURCE_PRISE;
    switch (id)
    {
        // La largeur n'a d'objet que pour un carré, la FM que dans son mode.
        case P_LARGEUR:
        case P_LFO_LARGEUR:
            return !carre(s);
        case P_FM:
            return prise || s->patch.p[P_MODE] != MODE_FM;
        // La prise seule : plus de dosage entre deux oscillateurs.
        case P_MIX:
            return prise;
        // L'écart et la largeur de l'unisson, sans unisson.
        case P_ECART:
        case P_STEREO:
            return s->patch.p[P_UNISSON] == 0;
        // Le point de boucle et son fondu, sans boucle.
        case R_REC_LOOP_AT:
        case R_REC_XFADE:
            return son_lire(s, R_REC_LOOP) == REC_LOOP_OFF;
        // Le nombre de tranches, sans tranches.
        case R_SLICE_COUNT:
            return son_lire(s, R_SLICE_MODE) == SLICE_OFF;
        // Le nuage : rien d'un trait ; en table d'ondes, le cycle (POSITION) et
        // ce qui le pousse.
        case R_CLOUD_MODE:
            return false;
        case R_CLOUD_POSITION:
        case R_CLOUD_LFO_POS:
        case R_CLOUD_ENV_POS:
        case R_CLOUD_VEL_POS:
            return son_lire(s, R_CLOUD_MODE) == CLOUD_STRAIGHT;
        case R_CLOUD_INT_PART:
            return son_lire(s, R_CLOUD_MODE) != CLOUD_GRAINS || son_lire(s, R_CLOUD_INTERVAL) == 0;
        default:
            return reglage_du_nuage(id) && son_lire(s, R_CLOUD_MODE) != CLOUD_GRAINS;
    }
}

bool son_pousse(const son_t *s, int push)
{
    return push >= 0 && push < NB_MODULES_PUSH && son_lire(s, reglage_inter(push)) != 0;
}

int son_nb_pousses(const son_t *s)
{
    int n = 0;
    for (int i = 0; i < NB_MODULES_PUSH; i++)
        n += son_pousse(s, i);
    return n;
}

int son_forme(const son_t *s)
{
    return s->source == SOURCE_OSC && son_nb_pousses(s) == 0 ? FORME_PATCH : FORME_SAMPLE;
}

uint32_t son_poids(const son_t *s)
{
    if (son_forme(s) == FORME_PATCH)
        return POIDS_PATCH;
    if (son_nb_pousses(s) == 0)
    {
        // La prise brute, telle que découpée : mono, 16 bits, à sa fréquence.
        int cs = son_lire(s, R_REC_END) - son_lire(s, R_REC_START);
        return (uint32_t)((uint64_t)cs * prise_freq() / 100u) * 2u;
    }
    // Un sample rendu : par zone, la tête puis la boucle.
    uint32_t ms = (uint32_t)(loi_tete_ms(son_lire(s, R_EXPORT_HEAD)) + loi_boucle_ms(son_lire(s, R_EXPORT_LOOP)));
    uint32_t freq = son_lire(s, R_EXPORT_RATE) ? FREQ_32K : FREQ_16K;
    uint32_t trames = (uint32_t)((uint64_t)ms * freq / 1000u);
    uint32_t voies = son_lire(s, R_EXPORT_STEREO) ? 2 : 1;
    return (uint32_t)loi_zones(son_lire(s, R_EXPORT_ZONES)) * trames * voies * 2u;
}

void son_texte_poids(uint32_t octets, char buf[12])
{
    if (octets < 1000)
        sprintf(buf, "%u", (unsigned)octets);
    else if (octets < 1000000)
        sprintf(buf, "%u K", (unsigned)(octets / 1000));
    else
        sprintf(buf, "%u %03u K", (unsigned)(octets / 1000000), (unsigned)(octets / 1000 % 1000));
}

// Le bloc du nuage de la prise

void son_nuage(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    memset(bloc, 0, GRAIN_OCTETS);
    if (s->source != SOURCE_PRISE || son_lire(s, R_CLOUD_MODE) == CLOUD_STRAIGHT)
        return;
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        bloc[k] = (uint8_t)son_lire(s, R_CLOUD_MODE + k);
}

void son_nuage_poser(son_t *s, const uint8_t bloc[GRAIN_OCTETS])
{
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        son_ecrire(s, R_CLOUD_MODE + k, bloc[k]);
}
_Static_assert(NB_REGLAGES_CLOUD == 25 && NB_REGLAGES_CLOUD <= GRAIN_OCTETS, "un réglage par octet utile du bloc d'un nuage");

// La recette : « LB », sa version, la source, la prise (4 octets), le nombre
// de réglages, puis chacun sur deux octets, petit bout d'abord. Un Lab plus
// récent que le fichier laisse à leur départ ceux que le fichier n'a pas.
//
// La version 2 ajoute les réglages du sampler (de R_GRAIN_ON à R_TAKES_LAYOUT).
// Un Lab d'avant refuse une version qu'il ne connaît pas : un son qui n'en règle
// aucun s'écrit donc en version 1, à l'octet comme avant, et il le rouvre.
#define RECETTE_VERSION 2

static int version_de(const son_t *s)
{
    for (int i = NB_REGLAGES_RECETTE_1; i < NB_REGLAGES_RECETTE; i++)
        if (s->lab[i] != REGLAGES[NB_PARAMS + i].depart)
            return 2;
    return 1;
}

int son_recette_ecrire(const son_t *s, uint8_t *buf, int max)
{
    int version = version_de(s), nb = version == 1 ? NB_REGLAGES_RECETTE_1 : NB_REGLAGES_RECETTE;
    int n = 8 + 2 * nb;
    if (max < n)
        return 0;
    buf[0] = 'L';
    buf[1] = 'B';
    buf[2] = (uint8_t)version;
    buf[3] = s->source;
    for (int i = 0; i < 4; i++)
        buf[4 + i] = (uint8_t)(s->prise_trames >> (8 * i));
    for (int i = 0; i < nb; i++)
    {
        uint16_t v = (uint16_t)s->lab[i];
        buf[8 + 2 * i] = (uint8_t)v;
        buf[9 + 2 * i] = (uint8_t)(v >> 8);
    }
    return n;
}

bool son_recette_lire(son_t *s, const uint8_t *buf, int n)
{
    if (n < 8 || buf[0] != 'L' || buf[1] != 'B' || buf[2] == 0 || buf[2] > RECETTE_VERSION || buf[3] >= NB_SOURCES)
        return false;
    if ((n - 8) % 2)
        return false;
    son_t lu = *s;
    lu.source = buf[3];
    lu.prise_trames = 0;
    for (int i = 0; i < 4; i++)
        lu.prise_trames |= (uint32_t)buf[4 + i] << (8 * i);
    // Pas plus que la plus longue prise de la machine (huit secondes sur la DS) :
    // au-delà, le fichier ment, ou vient d'une machine plus forte.
    if (lu.prise_trames > prise_secondes_max() * prise_freq() || (lu.source == SOURCE_PRISE && lu.prise_trames == 0))
        return false;
    // Une recette 1 n'a pas les réglages du sampler, quelle que soit sa longueur.
    int lus = (n - 8) / 2, connus = buf[2] == 1 ? NB_REGLAGES_RECETTE_1 : NB_REGLAGES_RECETTE;
    if (lus > connus)
        lus = connus;
    for (int i = NB_PARAMS; i < NB_REGLAGES; i++)
        lu.lab[i - NB_PARAMS] = REGLAGES[i].depart;
    // Deux passes : une borne peut dépendre d'un réglage écrit après elle.
    for (int passe = 0; passe < 2; passe++)
    {
        for (int i = 0; i < lus; i++)
        {
            int16_t v = (int16_t)(buf[8 + 2 * i] | (buf[9 + 2 * i] << 8));
            son_ecrire(&lu, NB_PARAMS + i, v);
        }
    }
    // Ce que la recette n'avait pas est resté à son départ : dans les bornes
    // de ce son aussi (la fin d'une prise plus courte que huit secondes).
    son_borner(&lu);
    *s = lu;
    return true;
}

// Le son en cours

static son_t SON;
static bool modifie;
static bool pret;               // son_demarrer est passé : SON a ses réglages

const son_t *son(void)
{
    return &SON;
}

int son_valeur(int id)
{
    return son_lire(&SON, id);
}

bool son_modifie(void)
{
    return modifie;
}

void son_marquer(bool m)
{
    modifie = m;
    if (!m)
        historique_enregistre();
}

// Les gestes

static bool en_geste, implicite;
static geste_t geste;

void son_geste_debut(void)
{
    if (en_geste)
        son_geste_fin();
    en_geste = true;
    geste.n = 0;
}

bool son_geste_en_cours(void)
{
    return en_geste && !implicite;
}

int son_avant(int id)
{
    if (en_geste)
    {
        for (int i = 0; i < geste.n; i++)
            if (geste.r[i].id == id)
                return geste.r[i].avant;
    }
    return son_valeur(id);
}

void son_geste_fin(void)
{
    if (!en_geste)
        return;
    en_geste = false;
    // Ce qui est revenu à sa valeur d'avant n'a pas changé.
    geste_t g = { 0 };
    for (int i = 0; i < geste.n; i++)
        if (geste.r[i].avant != geste.r[i].apres)
            g.r[g.n++] = geste.r[i];
    geste.n = 0;
    if (g.n)
        historique_geste(&g);
}

bool son_regler(int id, int valeur)
{
    if (id < 0 || id >= NB_REGLAGES)
        return false;
    int avant = son_lire(&SON, id);
    son_t essai = SON;
    son_ecrire(&essai, id, valeur);
    int apres = son_lire(&essai, id);
    if (apres == avant)
        return false;
    bool seul = !en_geste;
    if (seul)
    {
        son_geste_debut();
        implicite = true;
    }
    int i = 0;
    while (i < geste.n && geste.r[i].id != id)
        i++;
    if (i == geste.n && geste.n < GESTE_MAX)
    {
        geste.r[i].id = (int16_t)id;
        geste.r[i].avant = (int16_t)avant;
        geste.n++;
    }
    if (i < GESTE_MAX)
        geste.r[i].apres = (int16_t)apres;
    SON = essai;
    if (!reglage_du_micro(id) && !reglage_de_play(id))
        modifie = true;
    // X tenu : on entend le départ, le réglage s'entendra au lâcher. Ce que la
    // cuisson d'une prise aurait remis en place (LOOP AT après START) l'est ici.
    if (historique_ecoute_depart())
        son_borner(&SON);
    else
        labo_regler(&SON, id);
    if (seul)
    {
        son_geste_fin();
        implicite = false;
    }
    return true;
}

void son_charger(const son_t *s, const char *quoi)
{
    son_geste_fin();
    son_t neuf = *s;
    for (int id = R_MICRO_LENGTH; pret && id < NB_REGLAGES; id++)
        neuf.lab[id - NB_PARAMS] = SON.lab[id - NB_PARAMS];
    SON = neuf;
    SON.nom[NOM_MAX - 1] = 0;
    modifie = false;
    labo_son(&SON);
    historique_depart(&SON, quoi);
}

void son_garder_play(son_t *s)
{
    for (int id = R_PLAY_PHRASE; pret && id <= R_PLAY_HOLD; id++)
        s->lab[id - NB_PARAMS] = SON.lab[id - NB_PARAMS];
}

void son_demarrer(void)
{
    son_t s;
    pret = false;               // tout repart de zéro, le micro et PLAY aussi
    int n = prereglage_nomme("Pad chaud");
    char quoi[NOM_MAX + 8];
    son_usine(&s, n);
    snprintf(quoi, sizeof(quoi), "%s loaded", s.nom);
    son_charger(&s, quoi);
    pret = true;
}

void son_remettre(const son_t *s)
{
    son_geste_fin();
    SON = *s;
    SON.nom[NOM_MAX - 1] = 0;
    labo_son(historique_entendu());
}

void son_nommer(const char *nom)
{
    snprintf(SON.nom, NOM_MAX, "%s", nom);
}
