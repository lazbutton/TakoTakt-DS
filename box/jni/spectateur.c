// La box : un miroir sourd du chef (spectateur.h).

#include <string.h>

#include "spectateur.h"
#include "../../source/coeur/batterie.h"

#define MARGE_NS 10000000000ull     // la trame 0 : 10 s avant de rejoindre (un chef qui recule)

static projet_t projet;
static bool projet_vu;
static uint32_t projets;
static ens_t ens;
static uint64_t tops0;      // l'heure de la trame 0 : la box n'a pas de son, c'est une règle
static spect_decision_t file[SPECT_FILE];
static uint32_t ecrit, lu, perdues;
static seq_repere_t repere;
static bool repere_vu;
static seq_repere_t repere_chef;    // les essais : celui d'un chef simulé
static uint8_t live[SEQ_MIROIR_ETAT];
static bool live_vu;

uint64_t spect_tops(uint64_t ns)
{
    return ns / 1000000000u * HORLOGE_BUS + ns % 1000000000u * HORLOGE_BUS / 1000000000u;
}

uint64_t spect_ns(uint64_t tops)
{
    return tops / HORLOGE_BUS * 1000000000u + tops % HORLOGE_BUS * 1000000000u / HORLOGE_BUS;
}

static uint64_t tops_de_trame(uint32_t trame)
{
    return tops0 + (uint64_t)trame * TOPS_PAR_TRAME;
}

static bool trame_de_tops(uint64_t tops, uint32_t *trame)
{
    if (tops < tops0 || (tops - tops0) / TOPS_PAR_TRAME > UINT32_MAX)
        return false;
    *trame = (uint32_t)((tops - tops0) / TOPS_PAR_TRAME);
    return true;
}

static void garder(int type, int a, int b, int c, bool date, uint32_t trame, uint32_t v1, uint32_t v2)
{
    if (ecrit - lu >= SPECT_FILE)
    {
        perdues++;
        return;
    }
    spect_decision_t *d = &file[(ecrit++) & (SPECT_FILE - 1)];
    d->type = (uint8_t)type;
    d->a = (uint8_t)a;
    d->b = (uint8_t)b;
    d->c = (uint8_t)c;
    d->date = date;
    d->ns = date ? spect_ns(tops_de_trame(trame)) : 0;
    d->v1 = v1;
    d->v2 = v2;
}

// --- Ce qu'ensemble.c demande au séquenceur et au synthé : noté, pas joué

void seq_appliquer(void)
{
    // ensemble.c vient de remplacer le projet par celui du chef
    projet_vu = true;
    projets++;
}

void seq_lecture(void)
{
}

void seq_arret(void)
{
}

bool seq_joue(void)
{
    return repere_vu && repere.joue;
}

int32_t seq_ecart_chef(void)
{
    return 0;
}

void seq_ensemble(int role)
{
    (void)role;
}

void seq_repere(seq_repere_t *r)
{
    *r = repere_chef;
}

void spect_repere_chef(const seq_repere_t *r)
{
    repere_chef = *r;
}

void seq_suivre(const seq_repere_t *r)
{
    repere = *r;
    repere_vu = true;
}

bool seq_accords_du_chef(const accord_t accords[NB_ACCORDS], int nb, bool de_la, uint32_t des)
{
    // un membre seulement : la box est un miroir, le projet du chef lui vient entier
    (void)accords;
    (void)nb;
    (void)de_la;
    (void)des;
    return false;
}

void seq_miroir_capter(bool oui)
{
    (void)oui;
}

bool seq_miroir_jouer(const seq_miroir_t *m)
{
    garder(m->type, m->a, m->b, m->c, m->date, m->trame, m->v1, m->v2);
    return m->date;
}

uint32_t seq_miroir_reculer(uint32_t trames)
{
    (void)trames;
    return 0;
}

void seq_miroir_appliquer(const uint8_t b[SEQ_MIROIR_ETAT])
{
    memcpy(live, b, SEQ_MIROIR_ETAT);
    live_vu = true;
}

void seq_miroir_oublier(void)
{
    garder(SEQ_M_OUBLIER, 0, 0, 0, false, 0, 0, 0);
    garder(SEQ_M_RELACHER, 0, 0, 0, false, 0, 0, 0);
}

int batterie_calculer(int fut, int modele, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void))
{
    (void)fut;
    (void)modele;
    (void)son;
    (void)dest;
    (void)attente;
    return 0;
}

// --- La box

static void rebaser(uint64_t ns)
{
    tops0 = spect_tops(ns > MARGE_NS ? ns - MARGE_NS : 0);
}

void spect_init(const char *nom, uint16_t id, uint64_t ns)
{
    static const ens_horloge_t h = { tops_de_trame, trame_de_tops };
    memset(&projet, 0, sizeof(projet));
    projet_vu = false;
    projets = 0;
    rebaser(ns);
    ens_init(&ens, &projet, &h, nom, id);
    ecrit = lu = perdues = 0;
    repere_vu = live_vu = false;
}

void spect_rejoindre(uint64_t ns)
{
    rebaser(ns);
    ens_rejoindre_miroir(&ens, "box");
    ens.mir.sourd = true;
    ecrit = lu = 0;
    repere_vu = live_vu = false;
    garder(SEQ_M_OUBLIER, 0, 0, 0, false, 0, 0, 0);
    garder(SEQ_M_RELACHER, 0, 0, 0, false, 0, 0, 0);
}

void spect_quitter(void)
{
    ens_quitter(&ens);
    repere_vu = live_vu = false;
}

int spect_bonjour(uint8_t buf[ENS_TAILLE_MEMBRE])
{
    return ens_trame_membre(&ens, buf);
}

int spect_recevoir(const uint8_t *b, int n, uint64_t arrivee, uint64_t maintenant, uint8_t rep[ENS_TAILLE_MEMBRE])
{
    if (!b || n < 2 || b[0] != 'T' || !ens_est_miroir(&ens))
        return 0;
    uint64_t t = spect_tops(arrivee), m = spect_tops(maintenant);
    if (b[1] == 'M')
    {
        // Le flot du miroir : dire tout de suite ce qu'il en a reçu.
        if (!ens_miroir_recevoir(&ens, b, n, t))
            return 0;
        return ens_trame_membre_a(&ens, rep, ens.t_vu && m > ens.t_vu ? m - ens.t_vu : 0);
    }
    if (b[1] == 'K')
    {
        // Une trame du chef : la réponse, avec le temps qu'elle a été gardée.
        uint32_t avant = ens.recues;
        ens_recevoir_chef(&ens, b, n, t);
        if (ens.recues == avant)
            return 0;
        return ens_trame_membre_a(&ens, rep, m > t ? m - t : 0);
    }
    return 0;       // l'envoi du projet (« TP ») ne va pas aux miroirs
}

bool spect_chef_muet(uint64_t ns)
{
    return ens_chef_muet(&ens, spect_tops(ns));
}

int spect_decisions(spect_decision_t *d, int max)
{
    int n = 0;
    while (lu != ecrit && n < max)
        d[n++] = file[(lu++) & (SPECT_FILE - 1)];
    return n;
}

void spect_etat(spect_etat_t *e, uint64_t ns)
{
    memset(e, 0, sizeof(*e));
    e->suit = ens_est_miroir(&ens) && ens.recues > 0 && !spect_chef_muet(ns);
    e->cale = ens.cale;
    e->pret = ens.mir.pret;
    e->joue = seq_joue();
    e->tempo = repere_vu ? repere.tempo : (projet_vu ? projet.tempo : 0);
    if (repere_vu && repere.joue)
    {
        e->tick = repere.tick;
        e->tick_ns = spect_ns(tops_de_trame(repere.trame));
    }
    e->projets = projets;
    e->recus = ens.mir.recus;
    e->sauts = ens.mir.sauts;
    e->tard = ens.mir.tard;
    e->perdues = perdues;
    e->aller_retour_us = ens_us(ens.aller_retour);
}

const projet_t *spect_projet(void)
{
    return projet_vu ? &projet : NULL;
}

const uint8_t *spect_live(void)
{
    return live_vu ? live : NULL;
}

const ens_t *spect_ens(void)
{
    return &ens;
}
