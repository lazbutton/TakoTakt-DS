// TakoTakt Lab : l'historique (voir historique.h).
//
// Il garde des sons entiers, pas des différences : 64 fois 230 octets, et un
// retour ne peut pas se tromper.

#include <ctype.h>
#include <stdio.h>
#include <string.h>

#include "modele/historique.h"
#include "moteur/moteur.h"

#define QUOI_MAX (NOM_MAX + 16)

// Un geste : le son d'avant lui, et de quoi écrire sa ligne.
typedef struct
{
    son_t avant;
    int16_t id, de, a;      // le réglage qui a le plus bougé
    int16_t second;         // un autre (R_AUCUN)
    uint8_t n;              // combien en tout
} moment_t;

static son_t depart;
static char depart_quoi[QUOI_MAX];
static moment_t gestes[HISTORIQUE_MAX];     // du plus ancien au plus récent
static int nb;
static int perdus;                          // ceux d'avant, qui n'ont plus leur place
static son_t apres;                         // le son après le dernier geste : « Now »
static son_t connu;                         // le son en cours, tel que l'historique l'a vu en dernier
static son_t net;                           // tel qu'il a été chargé, ou enregistré
// Le moment où l'on est : avant le geste de ce rang ; nb : après le dernier.
#define AU_DEPART (-1)
static int ici;
static bool ecoute;
static uint32_t version, vus;               // vus : les gestes notés, pour voir qu'il en arrive un

static bool du_micro(int id)
{
    return id >= R_MICRO_LENGTH;
}

static bool de_play(int id)
{
    return id >= R_PLAY_PHRASE && id <= R_PLAY_HOLD;
}

// Les réglages du son, sans ceux de la machine.
static bool meme_son(const son_t *a, const son_t *b)
{
    for (int id = 0; id < NB_REGLAGES; id++)
        if (!du_micro(id) && son_lire(a, id) != son_lire(b, id))
            return false;
    return a->source == b->source && a->prise_trames == b->prise_trames;
}

void historique_depart(const son_t *s, const char *quoi)
{
    depart = apres = connu = net = *s;
    snprintf(depart_quoi, sizeof(depart_quoi), "%s", quoi ? quoi : "");
    nb = perdus = ici = 0;
    ecoute = false;
    version++;
}

void historique_enregistre(void)
{
    net = *son();
}

// De combien un réglage a bougé, en millièmes de sa course.
static int course(int id, int de, int a)
{
    int etendue = REGLAGES[id].max - REGLAGES[id].min, d = a > de ? a - de : de - a;
    return etendue > 0 ? d * 1000 / etendue : 0;
}

void historique_geste(const geste_t *g)
{
    moment_t m = { .id = R_AUCUN, .second = R_AUCUN };
    for (int i = 0; i < g->n; i++)
    {
        int id = g->r[i].id, de = g->r[i].avant, a = g->r[i].apres;
        if (du_micro(id))
            continue;
        m.n++;
        if (m.id == R_AUCUN || course(id, de, a) > course(m.id, m.de, m.a))
        {
            m.second = m.id;
            m.id = (int16_t)id;
            m.de = (int16_t)de;
            m.a = (int16_t)a;
        }
        else
        {
            m.second = (int16_t)id;
        }
    }
    if (m.n)
    {
        // Un geste après un retour : ce qui suivait n'existe plus.
        if (ici == AU_DEPART)
            nb = perdus = 0;
        else
            nb = ici;
        if (nb == HISTORIQUE_MAX)
        {
            memmove(gestes, gestes + 1, (HISTORIQUE_MAX - 1) * sizeof(gestes[0]));
            nb--;
            perdus++;
        }
        m.avant = connu;
        gestes[nb++] = m;
        ici = nb;
        apres = *son();
        vus++;
        version++;
    }
    connu = *son();
}

int historique_changements(void)
{
    return ici == AU_DEPART ? 0 : perdus + ici;
}

const son_t *historique_son_depart(void)
{
    return &depart;
}

void historique_ecouter_depart(bool tenu)
{
    if (tenu == ecoute)
        return;
    ecoute = tenu;
    labo_son(historique_entendu());
}

bool historique_ecoute_depart(void)
{
    return ecoute;
}

const son_t *historique_entendu(void)
{
    return ecoute ? &depart : son();
}

// Les lignes

int historique_nb_lignes(void)
{
    return nb + 2;
}

int historique_ici(void)
{
    return ici == AU_DEPART ? nb + 1 : nb - ici;
}

uint32_t historique_version(void)
{
    return version;
}

// Le geste d'une ligne ; NULL : Now, le départ, ou rien.
static const moment_t *geste_de(int ligne)
{
    return ligne >= 1 && ligne <= nb ? &gestes[nb - ligne] : NULL;
}

// « VOICES » → « Voices », « 1 SHAPE » → « 1 shape » ; LFO et FM restent.
static void minuscules(char *t, bool premiere)
{
    int i = !strncmp(t, "LFO", 3) ? 3 : !strncmp(t, "FM", 2) ? 2 : premiere;
    for (; t[0] && t[i]; i++)
        t[i] = (char)tolower((unsigned char)t[i]);
}

static const char *const MODULES[NB_MODULES] =
{
    "OSC", "MIX", "FILTER", "ENV", "LFO", "AMP", "STACK", "MOTION", "CHORUS", "SPACE", "TONE",
};

static bool un_interrupteur(int id)
{
    for (int k = 0; k < NB_MODULES_PUSH; k++)
        if (reglage_inter(k) == id)
            return true;
    return false;
}

// « 552 > 780 Hz » : l'unité une fois si c'est la même ; « 331 ms > 1.2 s ».
static void de_a(int id, int de, int a, char *buf, int taille)
{
    char x[TEXTE_CASE], y[TEXTE_CASE];
    reglage_texte_case(id, de, x);
    reglage_texte_case(id, a, y);
    char *ux = strrchr(x, ' '), *uy = strrchr(y, ' ');
    if (ux && uy && !strcmp(ux, uy) && REGLAGES[id].texte != TX_PAN)
        *ux = 0;
    snprintf(buf, (size_t)taille, "%s > %s", x, y);
}

void historique_ligne(int ligne, char quoi[HISTORIQUE_TEXTE], const char **ou)
{
    const moment_t *m = geste_de(ligne);
    quoi[0] = 0;
    *ou = "";
    if (!m)
    {
        if (ligne == 0)
        {
            strcpy(quoi, "Now");
        }
        else if (ligne == nb + 1)
        {
            snprintf(quoi, HISTORIQUE_TEXTE, "%s", depart_quoi);
            *ou = "START";
        }
        return;
    }
    const reglage_t *r = &REGLAGES[m->id];
    int module = reglage_module(m->id);
    bool pousse = module >= MODULE_STACK;
    *ou = pousse ? "PUSH" : m->id >= R_REC_START && m->id <= R_REC_XFADE ? "REC" : module != MODULE_AUCUN ? MODULES[module]
          : de_play(m->id) ? "PLAY" : "EXPORT";
    char valeurs[2 * TEXTE_CASE + 4], nom[16];
    de_a(m->id, m->de, m->a, valeurs, sizeof(valeurs));
    int n;
    if (un_interrupteur(m->id))
    {
        n = snprintf(quoi, HISTORIQUE_TEXTE, "%s %s", r->nom, m->a ? "On" : "Off");
    }
    else if (pousse)
    {
        snprintf(nom, sizeof(nom), "%s", r->nom);
        minuscules(nom, true);
        n = snprintf(quoi, HISTORIQUE_TEXTE, "%s %s %s", MODULES[module], nom, valeurs);
    }
    else
    {
        n = snprintf(quoi, HISTORIQUE_TEXTE, "%s %s", r->nom, valeurs);
    }
    // Le carré d'un graphe en change deux ou trois.
    if (n < HISTORIQUE_TEXTE && m->n == 2)
    {
        snprintf(nom, sizeof(nom), "%s", REGLAGES[m->second].nom);
        if (pousse)
            minuscules(nom, false);
        snprintf(quoi + n, (size_t)(HISTORIQUE_TEXTE - n), ", %s", nom);
    }
    else if (n < HISTORIQUE_TEXTE && m->n > 2)
        snprintf(quoi + n, (size_t)(HISTORIQUE_TEXTE - n), ", +%d", m->n - 1);
}

void historique_vers(int ligne, char texte[HISTORIQUE_TEXTE])
{
    const moment_t *m = geste_de(ligne);
    if (!m)
    {
        strcpy(texte, ligne == 0 ? "Now" : "The start");
        return;
    }
    char nom[16];
    snprintf(nom, sizeof(nom), "%s", REGLAGES[m->id].nom);
    minuscules(nom, false);
    snprintf(texte, HISTORIQUE_TEXTE, "Before %s", nom);
}

bool historique_revenir(int ligne)
{
    // Un geste encore ouvert finit d'abord : sa ligne pousse les autres.
    uint32_t avant = vus;
    son_geste_fin();
    if (vus != avant && ligne > 0)
        ligne++;
    if (ligne < 0 || ligne > nb + 1)
        return false;
    const moment_t *m = geste_de(ligne);
    son_t s = m ? m->avant : ligne == 0 ? apres : depart;
    // Ce qui n'est pas de l'historique reste comme il est.
    memcpy(s.nom, son()->nom, sizeof(s.nom));
    for (int id = R_MICRO_LENGTH; id < NB_REGLAGES; id++)
        s.lab[id - NB_PARAMS] = son()->lab[id - NB_PARAMS];
    ici = ligne == nb + 1 ? AU_DEPART : nb - ligne;
    version++;
    if (memcmp(&s, son(), sizeof(s)))
        son_remettre(&s);
    connu = *son();
    if (meme_son(son(), &net))
        son_marquer(false);
    else
        son_marquer(true);
    return true;
}

// Ce qu'on perdrait

// Le mot d'un réglage dans la liste : son module pour ce qui va ensemble, son
// titre pour un réglage du synthé.
static void mot_de(int id, char mot[24])
{
    int module = reglage_module(id);
    if (id >= R_REC_START && id <= R_REC_XFADE)
        strcpy(mot, "Take");
    else if (module >= MODULE_STACK)
        snprintf(mot, 24, "%s", MODULES[module]);
    else
        snprintf(mot, 24, "%s", module == MODULE_AUCUN ? "Export" : reglage_titre(id));
    minuscules(mot, true);
}

int historique_a_perdre(char *noms, int taille, int large)
{
    int n = 0, ecrits = 0, long_ = 0;
    char dernier[24] = "";
    if (noms && taille > 0)
        noms[0] = 0;
    if (!son_modifie())
        return 0;
    for (int id = 0; id < NB_REGLAGES; id++)
    {
        if (du_micro(id) || de_play(id) || son_valeur(id) == son_lire(&net, id))
            continue;
        n++;
        char mot[24];
        mot_de(id, mot);
        if (!strcmp(mot, dernier))      // un module de plusieurs réglages : une fois
        {
            ecrits += ecrits == n - 1;
            continue;
        }
        strcpy(dernier, mot);
        int l = (int)strlen(mot) + (long_ ? 2 : 0);
        // De la place pour « , +12. » après lui ; dès qu'un manque, on compte.
        if (!noms || ecrits != n - 1 || long_ + l + 7 > large || long_ + l + 8 > taille)
            continue;
        long_ += snprintf(noms + long_, (size_t)(taille - long_), "%s%s", long_ ? ", " : "", mot);
        ecrits = n;
    }
    if (noms && n && ecrits < n)
        long_ += snprintf(noms + long_, (size_t)(taille - long_), "%s+%d", long_ ? ", " : "", n - ecrits);
    if (noms && n && long_ + 1 < taille)
        strcpy(noms + long_, ".");
    return n;
}
