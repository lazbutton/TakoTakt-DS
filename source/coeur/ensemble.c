// TakoTakt DS : jouer à plusieurs DS, sans box (voir ensemble.h).

#include <string.h>

#include "ensemble.h"

#define VERSION_ENS 1
#define TOPS_MS(ms) ((int64_t)(ms) * (int64_t)HORLOGE_BUS / 1000)
#define HEURE_MAX ((uint64_t)1 << 52)

// La trame du chef : ses octets.
enum
{
    C_MAGIE = 0,        // « TK »
    C_VERSION = 2,
    C_NUMERO = 3,
    C_ENVOI = 4,        // l'heure de l'envoi (8 octets)
    C_ETAT = 12,        // bit 0 : joue ; bit 1 : le tempo a changé depuis le départ
    C_DEPARTS = 13,
    C_TEMPO = 14,       // 2 octets
    C_TICK = 16,        // l'impulsion du repère (4 octets)
    C_HEURE = 20,       // l'heure où le chef l'entend (8 octets)
    C_TONIQUE = 28,
    C_MODE = 29,
    C_SEPT = 30,
    C_NB_ACCORDS = 31,
    C_ACCORDS = 32,     // NB_ACCORDS × 6 octets
    // Le dernier échange avec chaque membre : son id, l'aller-retour en µs,
    // le numéro de la trame (2 + 2 + 1 octets, 15 fois).
    C_LATENCES = C_ACCORDS + NB_ACCORDS * 6,
    C_NB = C_LATENCES + ENS_MEMBRES_MAX * 5,    // les DS de l'ensemble, chef compris
    C_TICK_CHANGE,      // la dernière impulsion d'avant le tempo actuel (si bit 1 de C_ETAT)
    C_HEURE_CHANGE = C_TICK_CHANGE + 4,
    C_NOM = C_HEURE_CHANGE + 8,     // le nom du chef, ENS_NOM octets
    C_FIN = C_NOM + ENS_NOM
};
_Static_assert(C_FIN <= ENS_TAILLE_CHEF, "la trame du chef");

// La réponse d'un membre.
enum
{
    R_MAGIE = 0,
    R_VERSION = 2,
    R_NUMERO = 3,       // la dernière trame du chef reçue
    R_ID = 4,           // 2 octets
    R_DEMANDE = 6,      // compte ses demandes
    R_VOULU = 7,        // 1 : lancer, 0 : arrêter
    R_ETAT = 8,         // ENS_CALE, ENS_JOUE
    R_ECART = 10,       // son écart au chef, en µs (2 octets, signé)
    R_NOM = 12,         // ENS_NOM octets
    R_ATTENTE = R_NOM + ENS_NOM,    // par la box : la trame gardée, en µs (2 octets)
    R_FIN = R_ATTENTE + 2
};
_Static_assert(R_FIN <= ENS_TAILLE_MEMBRE, "la réponse d'un membre");

static void mettre16(uint8_t *b, uint32_t v)
{
    b[0] = (uint8_t)v;
    b[1] = (uint8_t)(v >> 8);
}

static void mettre32(uint8_t *b, uint32_t v)
{
    mettre16(b, v);
    mettre16(b + 2, v >> 16);
}

static void mettre64(uint8_t *b, uint64_t v)
{
    mettre32(b, (uint32_t)v);
    mettre32(b + 4, (uint32_t)(v >> 32));
}

static uint32_t lire16(const uint8_t *b)
{
    return (uint32_t)b[0] | (uint32_t)b[1] << 8;
}

static uint32_t lire32(const uint8_t *b)
{
    return lire16(b) | lire16(b + 2) << 16;
}

static uint64_t lire64(const uint8_t *b)
{
    return (uint64_t)lire32(b) | (uint64_t)lire32(b + 4) << 32;
}

static bool entete_ok(const uint8_t *b, int len, int taille)
{
    return b && len >= taille && b[0] == 'T' && b[1] == 'K' && b[2] == VERSION_ENS;
}

// Un nom venu d'une autre DS : de l'UTF-8 entier, sans octet de contrôle.
static void nom_recu(char *dest, const uint8_t *b, int n)
{
    char t[NOM_MAX];
    memset(t, 0, sizeof(t));
    memcpy(t, b, (size_t)(n < NOM_MAX - 1 ? n : NOM_MAX - 1));
    if (!t[0])
    {
        strcpy(dest, "DS");
        return;
    }
    nom_propre(t);
    strcpy(dest, strcmp(t, "Sans titre") == 0 ? "DS" : t);
}

// Un nom dans ENS_NOM octets, sans couper un caractère.
static void nom_envoye(uint8_t *b, const char *nom)
{
    memset(b, 0, ENS_NOM);
    int n = 0;
    while (nom[n])
    {
        unsigned char c = (unsigned char)nom[n];
        int l = c < 0x80 ? 1 : ((c & 0xE0) == 0xC0 ? 2 : ((c & 0xF0) == 0xE0 ? 3 : 4));
        if (n + l > ENS_NOM)
            break;
        memcpy(b + n, nom + n, (size_t)l);
        n += l;
    }
}

void ens_init(ens_t *e, projet_t *p, const ens_horloge_t *h, const char *nom, uint16_t id)
{
    memset(e, 0, sizeof(*e));
    e->p = p;
    e->h = *h;
    e->id = id;
    nom_recu(e->nom, (const uint8_t *)nom, (int)strlen(nom));
}

static void remettre(ens_t *e, int role, bool par_box)
{
    projet_t *p = e->p;
    ens_horloge_t h = e->h;
    char nom[NOM_MAX];
    strcpy(nom, e->nom);
    uint16_t id = e->id;
    memset(e, 0, sizeof(*e));
    e->p = p;
    e->h = h;
    strcpy(e->nom, nom);
    e->id = id;
    e->role = role;
    e->par_box = par_box;
    seq_ensemble(role);
}

void ens_mener(ens_t *e, bool par_box)
{
    remettre(e, ENS_CHEF, par_box);
}

void ens_rejoindre(ens_t *e, const char *chef, bool par_box)
{
    remettre(e, ENS_MEMBRE, par_box);
    nom_recu(e->chef, (const uint8_t *)chef, (int)strlen(chef));
}

void ens_quitter(ens_t *e)
{
    remettre(e, ENS_SEUL, false);
}

// Le chef

bool ens_a_envoyer(const ens_t *e, uint64_t t)
{
    if (e->role != ENS_CHEF)
        return false;
    if (!e->envoye || (int64_t)(t - e->t_envoi) >= TOPS_MS(ENS_ENVOI_MS) || t < e->t_envoi)
        return true;
    // Un départ, un arrêt ou un tempo changé partent aussitôt.
    seq_repere_t r;
    seq_repere(&r);
    return r.joue != e->envoye_joue || r.departs != e->envoye_departs || r.tempo != e->envoye_tempo;
}

int ens_trame_chef(ens_t *e, uint64_t t, uint8_t buf[ENS_TAILLE_CHEF])
{
    seq_repere_t r;
    seq_repere(&r);
    return ens_trame_repere(e, t, &r, buf);
}

int ens_trame_repere(ens_t *e, uint64_t t, const seq_repere_t *rep, uint8_t buf[ENS_TAILLE_CHEF])
{
    const projet_t *p = e->p;
    seq_repere_t r = *rep;
    memset(buf, 0, ENS_TAILLE_CHEF);
    buf[C_MAGIE] = 'T';
    buf[C_MAGIE + 1] = 'K';
    buf[C_VERSION] = VERSION_ENS;
    buf[C_NUMERO] = ++e->numero;
    mettre64(buf + C_ENVOI, t);
    buf[C_ETAT] = (uint8_t)((r.joue ? 1 : 0) | (r.joue && r.change ? 2 : 0));
    buf[C_DEPARTS] = r.departs;
    mettre16(buf + C_TEMPO, p->tempo);
    mettre32(buf + C_TICK, r.tick);
    mettre64(buf + C_HEURE, r.joue ? e->h.tops_de_trame(r.trame) : 0);
    mettre32(buf + C_TICK_CHANGE, r.tick_change);
    mettre64(buf + C_HEURE_CHANGE, r.joue && r.change ? e->h.tops_de_trame(r.trame_change) : 0);
    buf[C_TONIQUE] = p->tonique;
    buf[C_MODE] = p->mode;
    buf[C_SEPT] = p->septiemes;
    buf[C_NB_ACCORDS] = p->nb_accords;
    for (int i = 0; i < NB_ACCORDS; i++)
    {
        const accord_t *a = &p->accords[i];
        uint8_t *b = buf + C_ACCORDS + i * 6;
        b[0] = a->fond;
        b[1] = a->qualite;
        b[2] = a->renv;
        b[3] = a->voicing;
        b[4] = (uint8_t)a->octave;
        b[5] = a->duree;
    }
    int k = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        const ens_membre_t *m = &e->membres[aid];
        if (!m->present || !m->repond || !m->echange)
            continue;
        uint32_t us = ens_us(m->echange_ar);
        mettre16(buf + C_LATENCES + k * 5, m->id);
        mettre16(buf + C_LATENCES + k * 5 + 2, us > 0xFFFF ? 0xFFFF : (us ? us : 1));
        buf[C_LATENCES + k * 5 + 4] = m->echange_num;
        k++;
    }
    buf[C_NB] = (uint8_t)(1 + ens_nb_membres(e));
    nom_envoye(buf + C_NOM, e->nom);
    e->envois[e->numero & 15].numero = e->numero;
    e->envois[e->numero & 15].t = t;
    e->t_envoi = t;
    e->envoye = true;
    e->envoye_joue = r.joue;
    e->envoye_departs = r.departs;
    e->envoye_tempo = r.tempo;
    return C_FIN;
}

void ens_recevoir_membre(ens_t *e, int aid, const uint8_t *buf, int len, uint64_t t)
{
    if (e->role != ENS_CHEF || aid < 1 || aid > ENS_MEMBRES_MAX || !entete_ok(buf, len, R_FIN))
        return;
    ens_membre_t *m = &e->membres[aid];
    bool nouveau = !m->repond;
    m->present = true;
    m->repond = true;
    m->id = (uint16_t)lire16(buf + R_ID);
    m->etat = buf[R_ETAT] & (ENS_CALE | ENS_JOUE);
    m->ecart_us = (int16_t)lire16(buf + R_ECART);
    m->vu = t;
    nom_recu(m->nom, buf + R_NOM, ENS_NOM);

    // L'aller-retour : de l'envoi de la trame à laquelle elle répond à son
    // arrivée (sans box : la dernière ; par la box : celle qu'elle nomme,
    // moins le temps que le membre l'a gardée). Le plus court de chaque lot
    // (le premier tout de suite).
    uint64_t envoi = e->t_envoi;
    int64_t garde = 0, au_plus = TOPS_MS(20);
    bool connu = e->envoye;
    if (e->par_box)
    {
        uint8_t n = buf[R_NUMERO];
        connu = e->envois[n & 15].numero == n && e->envois[n & 15].t;
        envoi = e->envois[n & 15].t;
        garde = (int64_t)lire16(buf + R_ATTENTE) * (int64_t)HORLOGE_BUS / 1000000;
        au_plus = TOPS_MS(150);
    }
    int64_t trajet = (int64_t)(t - envoi) - garde;
    if (connu && t > envoi && trajet > 0 && trajet < au_plus)
    {
        uint32_t ar = (uint32_t)trajet;
        m->echange = true;
        m->echange_ar = ar;
        m->echange_num = e->par_box ? buf[R_NUMERO] : e->numero;
        if (!m->ar_n || ar < m->ar_lot)
            m->ar_lot = ar;
        if (!m->aller_retour)
            m->aller_retour = ar;
        if (++m->ar_n >= ENS_LOT)
        {
            m->aller_retour = m->ar_lot;
            m->ar_n = 0;
        }
    }

    // Une demande nouvelle : le chef lance ou arrête, pour tous. La première
    // réponse d'un membre ne fait que donner où il en est.
    uint8_t d = buf[R_DEMANDE];
    if (nouveau)
    {
        m->demande = d;
    }
    else if (d != m->demande)
    {
        m->demande = d;
        e->demandes++;
        if (buf[R_VOULU] && !seq_joue())
            seq_lecture();
        else if (!buf[R_VOULU] && seq_joue())
            seq_arret();
    }
}

void ens_associes(ens_t *e, uint16_t masque)
{
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        ens_membre_t *m = &e->membres[aid];
        bool la = (masque >> aid) & 1;
        if (la && !m->present)
        {
            memset(m, 0, sizeof(*m));
            m->present = true;
            strcpy(m->nom, "DS");
        }
        else if (!la)
        {
            m->present = false;
            m->repond = false;
        }
    }
}

int ens_nb_membres(const ens_t *e)
{
    int n = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        n += e->membres[aid].present;
    return n;
}

// Le membre

int64_t ens_decalage(const ens_t *e, uint64_t t)
{
    return e->decalage + (int64_t)(e->pente * (double)((int64_t)t - e->t_ref));
}

// La droite des moindres carrés par les points, sa pente ramenée vers zéro
// selon leur bruit : a priori, deux quartz ne s'écartent que de QUARTZ. Peu
// de points, proches et bruités, ne font presque pas de pente ; elle vient à
// mesure qu'ils couvrent du temps, d'autant plus tôt qu'ils sont justes (sans
// elle, le décalage moyen prend du retard sur les quartz).
#define QUARTZ 1e-4
static void ajuster(ens_t *e)
{
    int n = e->nb_points;
    int64_t t0 = e->points[n - 1].t, d0 = e->points[n - 1].d;
    double sx = 0, sy = 0, bruit = 0;
    for (int i = 0; i < n; i++)
    {
        sx += (double)(e->points[i].t - t0);
        sy += (double)(e->points[i].d - d0);
        bruit += (double)e->points[i].bruit;
    }
    double mx = sx / n, my = sy / n, sxx = 0, sxy = 0;
    for (int i = 0; i < n; i++)
    {
        double x = (double)(e->points[i].t - t0) - mx, y = (double)(e->points[i].d - d0) - my;
        sxx += x * x;
        sxy += x * y;
    }
    double r = sxx + bruit / n / (QUARTZ * QUARTZ);
    double pente = r > 0 ? sxy / r : 0;
    if (pente > 0.05 || pente < -0.05)
        pente = 0;          // plus de 5 % : une mesure fausse, pas un quartz
    e->pente = pente;
    e->t_ref = t0;
    e->decalage = d0 + (int64_t)(my - pente * mx);
}

static void oublier_heure(ens_t *e)
{
    e->nb_points = 0;
    e->lot_n = 0;
    e->nb_echanges = 0;
    e->cale = false;
    e->pente = 0;
}

// Un échange complet : l'écart qu'il donne, et son aller-retour (sa qualité).
// Le lot plein (il ne devrait pas l'être), il remplace le plus lent.
static void noter_echange(ens_t *e, int64_t ecart, uint32_t ar, uint64_t t)
{
    int i = e->nb_echanges;
    if (i == ENS_LOT)
    {
        i = 0;
        for (int k = 1; k < ENS_LOT; k++)
            if (e->echanges[k].ar > e->echanges[i].ar)
                i = k;
        if (ar >= e->echanges[i].ar)
            i = -1;
    }
    else
    {
        e->nb_echanges++;
    }
    if (i >= 0)
    {
        e->echanges[i].ecart = ecart;
        e->echanges[i].t = t;
        e->echanges[i].ar = ar;
    }
    // Avant le premier point, le plus court de ceux qu'on a.
    if (!e->aller_retour || (!e->nb_points && ar < e->aller_retour))
        e->aller_retour = ar;
}

// L'aller-retour le plus court du lot en cours (0 : aucun échange).
static uint32_t ar_du_lot(const ens_t *e)
{
    uint32_t ar = 0;
    for (int i = 0; i < e->nb_echanges; i++)
        if (!ar || e->echanges[i].ar < ar)
            ar = e->echanges[i].ar;
    return ar;
}

// L'écart que donne le lot en cours, et son bruit (sa variance). Ses
// échanges possibles, les trois quarts les plus rapides (au moins un), sans
// le quart le plus bas ni le plus haut de leurs écarts : la moyenne des
// autres ; leur dispersion donne le bruit. Sans aucun échange possible, sa
// trame la moins retardée moins la moitié de l'aller-retour connu.
//
// Un échange n'est possible que si son arrivée moins tout l'aller-retour
// (l'écart si le retour avait pris tout le temps) reste sous l'arrivée la
// moins retardée du lot (l'écart si l'aller n'en avait pris aucun) : sinon
// sa trame a attendu au membre sans que l'aller-retour le compte (derrière
// une trame retardée, dans la boucle). Un seul échange, même le plus rapide,
// peut être faux d'autant ; la moyenne du milieu de plusieurs, non.
static int64_t ecart_du_lot(const ens_t *e, uint64_t *t, int64_t *bruit)
{
    int idx[ENS_LOT], n = 0;
    for (int i = 0; i < e->nb_echanges; i++)
    {
        if (e->echanges[i].ecart - (int64_t)(e->echanges[i].ar / 2) >= e->lot_min)
            continue;
        // Rangés par aller-retour croissant.
        int k = n++;
        while (k > 0 && e->echanges[idx[k - 1]].ar > e->echanges[i].ar)
        {
            idx[k] = idx[k - 1];
            k--;
        }
        idx[k] = i;
    }
    if (!n)
    {
        // Juste à la moitié de l'aller-retour près (20 µs au moins).
        int64_t m = e->aller_retour / 2, b = m < TOPS_MS(1) / 50 ? TOPS_MS(1) / 50 : m;
        *t = e->lot_t;
        *bruit = b * b / 3;
        return e->lot_min - m;
    }
    // Les plus rapides, rangés par écart croissant.
    int64_t ar = e->echanges[idx[0]].ar;
    n = (3 * n + 3) / 4;
    for (int i = 1; i < n; i++)
        for (int k = i; k > 0 && e->echanges[idx[k - 1]].ecart > e->echanges[idx[k]].ecart; k--)
        {
            int x = idx[k];
            idx[k] = idx[k - 1];
            idx[k - 1] = x;
        }
    // La moyenne du milieu (à partir du premier gardé : pas de débordement).
    int q = n / 4, m = n - 2 * q;
    int64_t e0 = e->echanges[idx[q]].ecart, se = 0, st = 0;
    uint64_t t0 = e->echanges[idx[q]].t;
    for (int i = q; i < n - q; i++)
    {
        se += e->echanges[idx[i]].ecart - e0;
        st += (int64_t)(e->echanges[idx[i]].t - t0);
    }
    *t = t0 + (uint64_t)(st / m);
    // Le bruit de cette moyenne : sa dispersion (l'écart entre ses quartiles,
    // 1,35 écart type) au carré, × 2/3 ÷ le nombre d'échanges ; à moins de
    // quatre, la moitié de l'aller-retour le plus court en tient lieu. Jamais
    // moins de 20 µs : quelques échanges peuvent tomber pareils par hasard.
    int64_t ecartement = n >= 4 ? e->echanges[idx[n - 1 - q]].ecart - e0 : ar / 2;
    if (ecartement < TOPS_MS(1) / 50)
        ecartement = TOPS_MS(1) / 50;
    *bruit = ecartement * ecartement * 2 / (3 * n);
    return e0 + se / m;
}

// Une trame arrivée : l'heure du membre à l'arrivée moins celle du chef à
// l'envoi (d). Chaque lot de ENS_LOT trames fait un point ; avant le
// premier, l'écart du lot en cours (après quatre trames).
static void noter_arrivee(ens_t *e, int64_t d, uint64_t t)
{
    if (e->cale)
    {
        // Bien plus tôt que possible (l'aller ne prend pas moins que rien),
        // ou une demi-seconde plus tard : ce n'est plus la même horloge (le
        // chef a redémarré). Sans l'aller-retour : un premier échange lent
        // le ferait croire à chaque trame.
        int64_t x = d - ens_decalage(e, t);
        if (x < -TOPS_MS(10) || x > TOPS_MS(500))
            oublier_heure(e);
    }
    if (!e->lot_n || d < e->lot_min)
    {
        e->lot_min = d;
        e->lot_t = t;
    }
    e->lot_n++;
    uint64_t tl;
    int64_t bruit;
    if (!e->nb_points && e->lot_n >= 4)
    {
        e->decalage = ecart_du_lot(e, &tl, &bruit);
        e->t_ref = (int64_t)tl;
        e->pente = 0;
        e->cale = true;
    }
    if (e->lot_n >= ENS_LOT)
    {
        if (e->nb_points == ENS_POINTS)
            memmove(e->points, e->points + 1, (ENS_POINTS - 1) * sizeof(e->points[0]));
        else
            e->nb_points++;
        e->points[e->nb_points - 1].d = ecart_du_lot(e, &tl, &bruit);
        e->points[e->nb_points - 1].t = (int64_t)tl;
        e->points[e->nb_points - 1].bruit = bruit;
        uint32_t ar = ar_du_lot(e);
        if (ar)
            e->aller_retour = ar;
        e->lot_n = 0;
        e->nb_echanges = 0;
        ajuster(e);
        e->cale = true;
    }
}

// Les accords et la tonalité du chef, dans leurs bornes (celles de
// projet_valider). Rend vrai s'ils ont changé ceux du projet.
static bool prendre_accords(ens_t *e, const uint8_t *buf)
{
    projet_t *p = e->p;
    uint8_t tonique = (uint8_t)borner(buf[C_TONIQUE], 0, 11);
    uint8_t mode = (uint8_t)borner(buf[C_MODE], 0, NB_MODES - 1);
    uint8_t sept = buf[C_SEPT] ? 1 : 0;
    uint8_t nb = (uint8_t)borner(buf[C_NB_ACCORDS], 1, NB_ACCORDS);
    accord_t a[NB_ACCORDS];
    for (int i = 0; i < NB_ACCORDS; i++)
    {
        const uint8_t *b = buf + C_ACCORDS + i * 6;
        a[i].fond = (uint8_t)borner(b[0], 0, 11);
        a[i].qualite = (uint8_t)borner(b[1], 0, NB_QUALITES - 1);
        a[i].renv = (uint8_t)borner(b[2], 0, 3);
        a[i].voicing = (uint8_t)borner(b[3], 0, NB_VOICINGS - 1);
        a[i].octave = (int8_t)borner((int8_t)b[4], 0, 6);
        a[i].duree = (uint8_t)borner(b[5], 1, 16);
    }
    if (p->tonique == tonique && p->mode == mode && p->septiemes == sept && p->nb_accords == nb
        && memcmp(p->accords, a, sizeof(a)) == 0)
        return false;
    p->tonique = tonique;
    p->mode = mode;
    p->septiemes = sept;
    p->nb_accords = nb;
    memcpy(p->accords, a, sizeof(a));
    return true;
}

void ens_recevoir_chef(ens_t *e, const uint8_t *buf, int len, uint64_t t)
{
    if (e->role != ENS_MEMBRE || !entete_ok(buf, len, C_FIN))
        return;
    e->numero_recu = buf[C_NUMERO];
    e->recues++;
    e->nb_chef = (uint8_t)borner(buf[C_NB], 1, ENS_MEMBRES_MAX + 1);
    if (buf[C_NOM])
        nom_recu(e->chef, buf + C_NOM, ENS_NOM);

    // Des heures de DS : moins de 2^52 tops (4 ans). Au-delà, ce n'est pas
    // une trame du chef ; en deçà, aucun calcul ne déborde.
    uint64_t envoi = lire64(buf + C_ENVOI), heure = lire64(buf + C_HEURE), heure_change = lire64(buf + C_HEURE_CHANGE);
    if (envoi >= HEURE_MAX || heure >= HEURE_MAX || heure_change >= HEURE_MAX || t >= HEURE_MAX)
        return;
    e->t_vu = t;
    int64_t d = (int64_t)t - (int64_t)envoi;
    uint8_t num = buf[C_NUMERO];
    e->arrivees[num & 15].numero = num;
    e->arrivees[num & 15].attend = true;
    e->arrivees[num & 15].d = d;
    e->arrivees[num & 15].t = t;

    // Le dernier échange que le chef a mesuré avec ce membre : la trame qu'il
    // nomme, retrouvée parmi les arrivées, et son aller-retour (une fois).
    for (int k = 0; k < ENS_MEMBRES_MAX; k++)
    {
        const uint8_t *l = buf + C_LATENCES + k * 5;
        uint32_t us = lire16(l + 2);
        if (!us || lire16(l) != e->id)
            continue;
        uint8_t n = l[4];
        if (e->arrivees[n & 15].numero == n && e->arrivees[n & 15].attend)
        {
            uint32_t ar = (uint32_t)((uint64_t)us * HORLOGE_BUS / 1000000u);
            e->arrivees[n & 15].attend = false;
            noter_echange(e, e->arrivees[n & 15].d - (int64_t)(ar / 2), ar, e->arrivees[n & 15].t);
        }
        break;
    }
    noter_arrivee(e, d, t);

    if (prendre_accords(e, buf))
        e->accords_changes++;

    seq_repere_t r;
    r.joue = buf[C_ETAT] & 1;
    r.departs = buf[C_DEPARTS];
    r.tempo = (uint16_t)lire16(buf + C_TEMPO);
    r.tick = lire32(buf + C_TICK);
    r.trame = 0;
    r.change = r.joue && (buf[C_ETAT] & 2);
    r.tick_change = lire32(buf + C_TICK_CHANGE);
    r.trame_change = 0;
    e->chef_joue = r.joue;
    if (!e->cale)
        return;
    if (r.joue)
    {
        // L'heure du chef à la sienne, puis la trame de son flux du son.
        int64_t d = ens_decalage(e, t), m = (int64_t)heure + d, mc = (int64_t)heure_change + d;
        if (m <= 0 || !e->h.trame_de_tops((uint64_t)m, &r.trame))
            return;
        if (r.change && (mc <= 0 || !e->h.trame_de_tops((uint64_t)mc, &r.trame_change)))
            r.change = false;
    }
    seq_suivre(&r);
}

int ens_trame_membre(ens_t *e, uint8_t buf[ENS_TAILLE_MEMBRE])
{
    return ens_trame_membre_a(e, buf, 0);
}

int ens_trame_membre_a(ens_t *e, uint8_t buf[ENS_TAILLE_MEMBRE], uint64_t attente)
{
    memset(buf, 0, ENS_TAILLE_MEMBRE);
    uint64_t garde = attente * 1000000u / HORLOGE_BUS;
    mettre16(buf + R_ATTENTE, garde > 0xFFFFu ? 0xFFFFu : (uint32_t)garde);
    buf[R_MAGIE] = 'T';
    buf[R_MAGIE + 1] = 'K';
    buf[R_VERSION] = VERSION_ENS;
    buf[R_NUMERO] = e->numero_recu;
    mettre16(buf + R_ID, e->id);
    buf[R_DEMANDE] = e->demande;
    buf[R_VOULU] = e->voulu ? 1 : 0;
    buf[R_ETAT] = (uint8_t)((e->cale ? ENS_CALE : 0) | (seq_joue() ? ENS_JOUE : 0));
    // L'écart en trames × 65536, en µs.
    int64_t us = (int64_t)seq_ecart_chef() * 1000000 * TOPS_PAR_TRAME / ((int64_t)HORLOGE_BUS * 65536);
    mettre16(buf + R_ECART, (uint32_t)(uint16_t)(int16_t)(us > 32767 ? 32767 : (us < -32768 ? -32768 : us)));
    nom_envoye(buf + R_NOM, e->nom);
    return R_FIN;
}

void ens_demander(ens_t *e, bool joue)
{
    e->demande++;
    e->voulu = joue;
}

bool ens_chef_muet(const ens_t *e, uint64_t t)
{
    return e->role == ENS_MEMBRE && (!e->t_vu || (int64_t)(t - e->t_vu) > TOPS_MS(ENS_MUET_MS));
}
