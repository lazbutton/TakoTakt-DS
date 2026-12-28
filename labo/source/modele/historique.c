// TakoTakt Lab : l'historique (voir historique.h).
//
// Il garde des sons entiers, pas des différences : 64 fois 270 octets, et un
// retour ne peut pas se tromper. La prise, elle, n'est recopiée qu'autour des
// outils qui la récrivent (voir « Les prises de côté »).

#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"

#define QUOI_MAX (NOM_MAX + 16)
#define OUTIL_MAX 24

// Un geste : le son d'avant lui, et de quoi écrire sa ligne.
typedef struct
{
    son_t avant;
    int16_t id, de, a;      // le réglage qui a le plus bougé
    int16_t second;         // un autre (R_AUCUN)
    uint8_t n;              // combien en tout
    uint16_t prise;         // la prise d'avant lui (son numéro)
    char outil[OUTIL_MAX];  // la ligne d'un outil de la prise ; vide : un réglage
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

// Les prises de côté
//
// Une prise a un numéro : 0 au départ, un de plus à chaque outil. Chaque moment
// dit le sien ; « chargee » est celle qui est dans la prise gardée (la prise du
// son en cours, sauf X tenu : celle du départ). Une copie ne se fait qu'au
// moment de quitter une prise.
typedef struct
{
    int16_t *pcm;                           // NULL : la place est libre
    uint32_t nb, milli_bpm;
    uint16_t temps, numero;
} copie_t;
// Celle du départ, celles d'avant les outils qu'on peut défaire, et celle du son
// en cours quand on la quitte.
static copie_t copies[HISTORIQUE_PRISES + 2];
#define NB_COPIES ((int)(sizeof(copies) / sizeof(copies[0])))
static uint16_t prise_son;                  // celle du son en cours
static uint16_t prise_apres, prise_nette, chargee, suivante;
#define PRISE_DEPART 0
static son_t avant_outil;                   // le son, entre outil_debut et outil_fin
static bool outil_commence;

static copie_t *copie_de(uint16_t numero)
{
    for (int k = 0; k < NB_COPIES; k++)
        if (copies[k].pcm && copies[k].numero == numero)
            return &copies[k];
    return NULL;
}

static void oublier(copie_t *c)
{
    free(c->pcm);
    c->pcm = NULL;
}

// Un moment joue-t-il encore cette prise ?
static bool servie(uint16_t numero)
{
    if (numero == PRISE_DEPART || numero == prise_son || numero == prise_apres)
        return true;
    for (int i = 0; i < nb; i++)
        if (gestes[i].prise == numero)
            return true;
    return false;
}

static void rendre_les_copies(void)
{
    for (int k = 0; k < NB_COPIES; k++)
        if (copies[k].pcm && !servie(copies[k].numero))
            oublier(&copies[k]);
}

// La prise chargée, recopiée de côté si elle n'y est pas déjà. Faux : plus de
// mémoire.
static bool mettre_de_cote(void)
{
    if (copie_de(chargee))
        return true;
    uint32_t n;
    const int16_t *pcm = prise_gardee(&n);
    if (!pcm)
        return false;
    int k = 0;
    while (k < NB_COPIES && copies[k].pcm)
        k++;
    if (k == NB_COPIES)
        return false;
    int16_t *p = malloc(n * sizeof(int16_t));
    if (!p)
        return false;
    memcpy(p, pcm, n * sizeof(int16_t));
    copies[k] = (copie_t){ .pcm = p, .nb = n, .numero = chargee };
    prise_tempo(&copies[k].milli_bpm, &copies[k].temps);
    return true;
}

// Met la prise « numero » dans la prise gardée, avec son tempo, sans toucher au
// son en cours. Faux : pas de mémoire, et rien ne change.
static bool charger(uint16_t numero)
{
    if (numero == chargee)
        return true;
    const copie_t *c = copie_de(numero);
    if (!c || !mettre_de_cote())
        return false;
    const son_t garde = *son();
    const bool change = son_modifie();
    // prise_remplacer veut un son qui joue la prise gardée.
    if (!prise_de(&garde))
    {
        son_t s = garde;
        uint32_t n;
        prise_gardee(&n);
        s.source = SOURCE_PRISE;
        s.prise_trames = n;
        son_remettre(&s);
    }
    bool ok = prise_remplacer(c->pcm, c->nb);
    if (ok)
    {
        prise_tempo_poser(c->milli_bpm, c->temps);
        chargee = numero;
    }
    son_remettre(&garde);
    son_marquer(change);
    return ok;
}

// Les réglages du son, sans ceux de la machine ni PLAY.
static bool meme_son(const son_t *a, const son_t *b)
{
    for (int id = 0; id < NB_REGLAGES; id++)
        if (!reglage_du_micro(id) && !reglage_de_play(id) && son_lire(a, id) != son_lire(b, id))
            return false;
    return a->source == b->source && a->prise_trames == b->prise_trames;
}

void historique_depart(const son_t *s, const char *quoi)
{
    depart = apres = connu = net = *s;
    snprintf(depart_quoi, sizeof(depart_quoi), "%s", quoi ? quoi : "");
    nb = perdus = ici = 0;
    ecoute = false;
    // La prise gardée est celle de ce son : les copies d'avant ne servent plus.
    prise_son = prise_apres = prise_nette = chargee = PRISE_DEPART;
    suivante = PRISE_DEPART + 1;
    outil_commence = false;
    for (int k = 0; k < NB_COPIES; k++)
        oublier(&copies[k]);
    version++;
}

void historique_enregistre(void)
{
    net = *son();
    prise_nette = prise_son;
}

// La place d'un moment de plus : après un retour, la suite n'existe plus.
static moment_t *nouveau_moment(void)
{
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
    ici = nb + 1;
    version++;
    vus++;
    return &gestes[nb++];
}

// De combien un réglage a bougé, en millièmes de sa course.
static int course(int id, int de, int a)
{
    int etendue = reglage_max(id) - REGLAGES[id].min, d = a > de ? a - de : de - a;
    return etendue > 0 ? d * 1000 / etendue : 0;
}

void historique_geste(const geste_t *g)
{
    moment_t m = { .id = R_AUCUN, .second = R_AUCUN };
    for (int i = 0; i < g->n; i++)
    {
        int id = g->r[i].id, de = g->r[i].avant, a = g->r[i].apres;
        if (reglage_du_micro(id))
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
        m.avant = connu;
        m.prise = prise_son;
        *nouveau_moment() = m;
        apres = *son();
        prise_apres = prise_son;
        rendre_les_copies();
    }
    connu = *son();
}

bool historique_outil_debut(void)
{
    son_geste_fin();
    outil_commence = false;
    if (ecoute || chargee != prise_son || !mettre_de_cote())
        return false;
    avant_outil = *son();
    outil_commence = true;
    return true;
}

// Au plus HISTORIQUE_PRISES outils à défaire : au-delà, les lignes les plus
// vieilles s'en vont, jusqu'à la dernière qui jouait la plus vieille prise. Le
// départ reste.
static void borner_les_prises(void)
{
    for (;;)
    {
        uint16_t vieille = PRISE_DEPART;
        int autres = 0;
        for (int i = 0; i <= nb; i++)
        {
            // Les numéros montent avec les moments : une autre prise se voit à son changement.
            uint16_t p = i < nb ? gestes[i].prise : prise_apres;
            if (p != PRISE_DEPART && (i == 0 || p != gestes[i - 1].prise))
            {
                autres++;
                if (vieille == PRISE_DEPART)
                    vieille = p;
            }
        }
        if (autres <= HISTORIQUE_PRISES + 1)
            break;
        int partent = 0;
        while (partent < nb && gestes[partent].prise <= vieille)
            partent++;
        memmove(gestes, gestes + partent, (size_t)(nb - partent) * sizeof(gestes[0]));
        nb -= partent;
        perdus += partent;
        ici = nb;
    }
}

void historique_outil_fin(const char *quoi)
{
    if (!outil_commence)
        return;
    outil_commence = false;
    moment_t m = { .avant = avant_outil, .id = R_AUCUN, .second = R_AUCUN, .n = 1, .prise = prise_son };
    snprintf(m.outil, sizeof(m.outil), "%s", quoi);
    *nouveau_moment() = m;
    prise_son = chargee = suivante++;
    apres = connu = *son();
    prise_apres = prise_son;
    borner_les_prises();
    rendre_les_copies();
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
    // La prise du départ sous X, celle du son au lâcher.
    charger(tenu ? PRISE_DEPART : prise_son);
    labo_son(historique_entendu());
}

bool historique_ecoute_depart(void)
{
    return ecoute;
}

bool historique_prise_ailleurs(void)
{
    return chargee != prise_son;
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
    "OSC", "MIX", "FILTER", "ENV", "LFO", "AMP", "STACK", "MOTION", "CHORUS", "SPACE", "TONE", "GRAIN",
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
    if (m->outil[0])
    {
        snprintf(quoi, HISTORIQUE_TEXTE, "%s", m->outil);
        *ou = "TOOLS";
        return;
    }
    const reglage_t *r = &REGLAGES[m->id];
    int module = reglage_module(m->id);
    bool pousse = module >= MODULE_STACK;
    *ou = pousse ? "PUSH" : reglage_de_rec(m->id) ? "REC" : module != MODULE_AUCUN ? MODULES[module]
          : reglage_de_play(m->id) ? "PLAY" : "EXPORT";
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
    if (m->outil[0])                    // « STRETCH 150 % » : « Before stretch »
        snprintf(nom, sizeof(nom), "%.*s", (int)strcspn(m->outil, " "), m->outil);
    else
        snprintf(nom, sizeof(nom), "%s", REGLAGES[m->id].nom);
    minuscules(nom, false);
    snprintf(texte, HISTORIQUE_TEXTE, "Before %s", nom);
}

static bool revient;
bool historique_revient(void) { return revient; }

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
    // Sa prise d'abord (X tenu : elle viendra au lâcher).
    uint16_t prise = m ? m->prise : ligne == 0 ? prise_apres : PRISE_DEPART;
    if (ecoute ? !mettre_de_cote() : !charger(prise))
        return false;
    prise_son = prise;
    // Ce qui n'est pas de l'historique reste comme il est.
    memcpy(s.nom, son()->nom, sizeof(s.nom));
    for (int id = R_MICRO_LENGTH; id < NB_REGLAGES; id++)
        s.lab[id - NB_PARAMS] = son()->lab[id - NB_PARAMS];
    ici = ligne == nb + 1 ? AU_DEPART : nb - ligne;
    version++;
    revient = true;
    if (memcmp(&s, son(), sizeof(s)))
        son_remettre(&s);
    revient = false;
    connu = *son();
    if (prise_son == prise_nette && meme_son(son(), &net))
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
    if (reglage_de_rec(id))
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
    // La prise récrite compte, sans qu'aucun réglage ait changé (CLEAN) ; les
    // réglages de REC, « Take » aussi, ne la redisent pas.
    bool recrite = prise_son != prise_nette;
    // (Un réglage que le Lab ne montre pas n'a changé qu'en suivant un autre : son_compagnon.)
    for (int id = recrite ? -1 : 0; id < NB_REGLAGES; id++)
    {
        if (id >= 0 && ((id >= NB_PARAMS_V9 && id < NB_PARAMS) || reglage_du_micro(id) || reglage_de_play(id)
                        || son_valeur(id) == son_lire(&net, id) || (recrite && reglage_de_rec(id))))
            continue;
        n++;
        char mot[24] = "Take";
        if (id >= 0)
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
