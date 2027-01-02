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
    C_FIN_V1 = C_NOM + ENS_NOM,     // la fin d'une trame d'avant les progressions : les accords valent depuis le début du morceau
    C_PROGRESSION = C_FIN_V1,       // celle dont sont les accords, 0 : A
    C_SCENE,                        // l'impulsion où commence la scène qui la joue (4 octets) : ils valent depuis elle
    C_FIN = C_SCENE + 4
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
    R_FIN_V1 = R_ATTENTE + 2,       // la fin d'une réponse d'avant le miroir
    // Le miroir : bit 0 un miroir, bit 1 il attend l'état entier, bit 2 il
    // ne joue pas de son (la box) ; le flot dont il parle, et jusqu'où il l'a
    // reçu.
    R_MIROIR = R_FIN_V1,
    R_FLOT = R_MIROIR + 1,          // 2 octets
    R_RECU = R_FLOT + 2,            // 4 octets
    R_FIN_V2 = R_RECU + 4,          // la fin d'une réponse d'avant les progressions
    R_SAIT = R_FIN_V2,              // bit 0 : il joue les accords de chaque scène du chef
    R_FIN = R_SAIT + 1
};
_Static_assert(R_FIN <= ENS_TAILLE_MEMBRE && R_FIN_V1 == ENS_REPONSE_MIN, "la réponse d'un membre");

// Un paquet du miroir (du chef à un miroir) : « TM », la version, bit 0 : un
// saut (le flot reprend ici) ; le flot, la place de ses enregistrements dans
// le flot, leur longueur.
enum
{
    M_MAGIE = 0,
    M_VERSION = 2,
    M_DRAPEAUX = 3,
    M_FLOT = 4,         // 2 octets
    M_PLACE = 6,        // 4 octets
    M_LONGUEUR = 10,    // 2 octets
    M_DONNEES = 12
};
_Static_assert(M_DONNEES == MIR_ENTETE, "l'en-tête du miroir");
// 2 : le projet a ses samples (version 8), les morceaux d'après lui ont changé
// de numéro. 3 : le projet a son sampler (version 9), de même. Un miroir et
// un chef de versions différentes ne se lisent pas. 4 : le projet et les sons ont
// 68 réglages par piste (version 10). 5 : le projet a huit progressions (version 11), et la
// position dit la sienne.
#define VERSION_MIR 5
#define MIR_SAUT 1

// Les enregistrements du flot : un morceau de l'état (son numéro, ses
// octets) ; une décision (sorte, a, b, c, datée, v1, v2, l'heure du chef).
enum { E_MORCEAU = 1, E_DECISION = 2 };
#define T_MORCEAU (2 + MIR_MORCEAU)
#define T_DECISION 22
_Static_assert(MIR_MORCEAUX <= 255, "les morceaux de l'état");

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
    seq_miroir_capter(false);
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

void ens_rejoindre_miroir(ens_t *e, const char *chef)
{
    ens_rejoindre(e, chef, true);
    e->mir.voulu = true;
    e->mir.a_recaler = true;
    seq_ensemble(ENS_MIROIR);
}

bool ens_est_miroir(const ens_t *e)
{
    return e->role == ENS_MEMBRE && e->mir.voulu;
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
    // Après un départ ou un arrêt, les trames suivantes partent plus vite.
    if (e->reprises && (int64_t)(t - e->t_envoi) >= TOPS_MS(ENS_REPRISE_MS))
        return true;
    // Un départ, un arrêt ou un tempo changé partent aussitôt ; une scène qui a ses accords aussi : elle commence dans 62 ms.
    seq_repere_t r;
    seq_repere(&r);
    return r.joue != e->envoye_joue || r.departs != e->envoye_departs || r.tempo != e->envoye_tempo
           || r.progression != e->envoye_progression || (r.progression && r.scene_debut != e->envoye_scene);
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
    // Ceux de la scène décidée, et depuis quand ils valent.
    buf[C_NB_ACCORDS] = *projet_nb_accords(p, r.progression);
    buf[C_PROGRESSION] = r.progression;
    mettre32(buf + C_SCENE, r.scene_debut);
    for (int i = 0; i < NB_ACCORDS; i++)
    {
        const accord_t *a = &projet_accords(p, r.progression)[i];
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
    // Un départ ou un arrêt ne s'annonce pas d'avance comme un tempo changé :
    // l'arrêt est immédiat, un redépart tait ce que le chef avait décidé.
    // Sa trame perdue, un membre jouerait jusqu'à la suivante (20 ms et son
    // trajet) : elle repart donc encore ENS_REPRISES fois, plus vite.
    if (e->envoye && (r.joue != e->envoye_joue || r.departs != e->envoye_departs))
        e->reprises = ENS_REPRISES;
    else if (e->reprises)
        e->reprises--;
    e->t_envoi = t;
    e->envoye = true;
    e->envoye_joue = r.joue;
    e->envoye_departs = r.departs;
    e->envoye_tempo = r.tempo;
    e->envoye_progression = r.progression;
    e->envoye_scene = r.scene_debut;
    return C_FIN;
}

void ens_recevoir_membre(ens_t *e, int aid, const uint8_t *buf, int len, uint64_t t)
{
    if (e->role != ENS_CHEF || aid < 1 || aid > ENS_MEMBRES_MAX || !entete_ok(buf, len, R_FIN_V1))
        return;
    ens_membre_t *m = &e->membres[aid];
    bool nouveau = !m->repond;
    if (nouveau)
    {
        // Une place reprise : rien du miroir d'avant.
        m->miroir = m->recaler = m->saut = false;
        m->t_paquet = 0;
    }
    m->present = true;
    m->repond = true;
    m->id = (uint16_t)lire16(buf + R_ID);
    m->etat = buf[R_ETAT] & (ENS_CALE | ENS_JOUE);
    m->par_scene = len > R_SAIT && (buf[R_SAIT] & 1);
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

    // Le miroir : un nouveau reçoit l'état entier ; un saut est su quand il
    // ne l'attend plus ; sinon, ce qu'il a reçu du flot (un flot qu'on n'a
    // pas écrit, ou trop loin derrière : l'état entier).
    if (len >= R_FIN_V2 && e->par_box)
    {
        uint8_t dr = buf[R_MIROIR];
        uint32_t recu = lire32(buf + R_RECU);
        bool ce_flot = lire16(buf + R_FLOT) == e->mir.id;
        bool valide = ce_flot && (int32_t)(e->mir.ecrit - recu) >= 0 && e->mir.ecrit - recu <= MIR_FLOT;
        m->sourd = (dr & 1) && (dr & 4);
        if (!(dr & 1))
        {
            m->miroir = false;
        }
        else if (!m->miroir)
        {
            m->miroir = true;
            m->recaler = true;
            m->saut = false;
            m->t_paquet = 0;
            m->t_saut = 0;
        }
        else if (dr & 2)
        {
            // Il demande l'état entier. Une réponse d'avant son dernier saut
            // peut arriver après celle qui l'a dit fait (les réponses se
            // doublent sur le réseau) : un saut de plus lui ferait oublier
            // tout ce qui attend. Servie : une demande d'où il en est dans ce
            // flot (pas avant ce qu'il a dit avoir reçu) ; une demande d'un
            // autre flot (il est reparti de rien), une fois passées les
            // vieilles réponses.
            bool fraiche = (valide && (int32_t)(recu - m->recu) >= 0)
                           || !m->t_saut || t < m->t_saut || t - m->t_saut >= (uint64_t)TOPS_MS(MIR_VIEUX_MS);
            if (!m->saut && fraiche)
                m->recaler = true;
        }
        else if (m->saut)
        {
            if (valide && (int32_t)(recu - m->saut_o) >= 0)
            {
                m->saut = false;
                m->t_saut = t ? t : 1;
                m->recu = recu;
                m->t_progres = t;
                if ((int32_t)(m->envoye - recu) < 0)
                    m->envoye = recu;
            }
        }
        else if (!valide)
        {
            m->recaler = true;
        }
        else if ((int32_t)(recu - m->recu) > 0)
        {
            m->recu = recu;
            m->t_progres = t;
            if ((int32_t)(m->envoye - recu) < 0)
                m->envoye = recu;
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

// Le miroir : l'heure du chef a reculé chez lui de -x d'un coup (dans un
// émulateur, la console s'est arrêtée le temps d'une image ou plus). Il ne
// l'oublie pas : il se tairait le temps de la retrouver, et chaque arrêt
// d'un téléphone lui ferait perdre des notes. La droite et ses points
// reculent d'autant (le lot en cours continue : son arrivée la moins
// retardée est déjà la nouvelle) ; ce qui attendait d'être joué aussi.
static void recaler_miroir(ens_t *e, int64_t x)
{
    for (int i = 0; i < e->nb_points; i++)
        e->points[i].d += x;
    e->decalage += x;
    e->mir.recalages++;
    if (!e->mir.virtuel)
        e->mir.tard += seq_miroir_reculer((uint32_t)(-x / TOPS_PAR_TRAME));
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
        // le ferait croire à chaque trame. Le miroir suit une heure reculée
        // de moins de MIR_RECALER_MS.
        int64_t x = d - ens_decalage(e, t);
        if (x < -TOPS_MS(10) && x >= -TOPS_MS(MIR_RECALER_MS) && ens_est_miroir(e))
            recaler_miroir(e, x);
        else if (x < -TOPS_MS(10) || x > TOPS_MS(500))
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
// projet_valider). Les accords vont au séquenceur : il les joue depuis la scène du chef qui les a. Rend vrai s'ils ont
// changé ceux du projet.
static bool prendre_accords(ens_t *e, const uint8_t *buf, int len)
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
    const bool ton = p->tonique != tonique || p->mode != mode || p->septiemes != sept;
    p->tonique = tonique;
    p->mode = mode;
    p->septiemes = sept;
    // Un chef d'avant les progressions : depuis le début du morceau.
    const bool dit = len >= C_FIN;
    const int g = dit ? borner(buf[C_PROGRESSION], 0, NB_PROGRESSIONS - 1) : 0;
    return seq_accords_du_chef(a, nb, g, dit ? lire32(buf + C_SCENE) : 0) || ton;
}

void ens_recevoir_chef(ens_t *e, const uint8_t *buf, int len, uint64_t t)
{
    if (e->role != ENS_MEMBRE || !entete_ok(buf, len, C_FIN_V1))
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
    // Par la box, une trame peut en dépasser une autre : celle d'avant ne remet pas ses accords. (Plus vieille que cela, c'est
    // une autre horloge : le chef a redémarré.)
    const bool depassee = e->t_vu && envoi < e->envoi_vu && e->envoi_vu - envoi < (uint64_t)TOPS_MS(ENS_MUET_MS);
    if (!depassee)
        e->envoi_vu = envoi;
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

    // Le miroir prend tout le projet du chef par son flot.
    if (!e->mir.voulu && !depassee && prendre_accords(e, buf, len))
        e->accords_changes++;

    seq_repere_t r = { 0 };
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
    buf[R_MIROIR] = (uint8_t)((e->mir.voulu ? 1 : 0) | (e->mir.voulu && e->mir.a_recaler ? 2 : 0)
                              | (e->mir.voulu && e->mir.sourd ? 4 : 0));
    mettre16(buf + R_FLOT, e->mir.id_recu);
    mettre32(buf + R_RECU, e->mir.recu);
    buf[R_SAIT] = 1;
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

// Le miroir

int ens_nb_miroirs(const ens_t *e)
{
    if (e->role != ENS_CHEF)
        return 0;
    int n = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        n += e->membres[aid].present && e->membres[aid].miroir;
    return n;
}

int ens_nb_miroirs_sonores(const ens_t *e)
{
    if (e->role != ENS_CHEF)
        return 0;
    int n = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        n += e->membres[aid].present && e->membres[aid].miroir && !e->membres[aid].sourd;
    return n;
}

// La taille d'un enregistrement d'après sa sorte (0 : inconnue).
static int taille_enreg(uint8_t sorte)
{
    return sorte == E_MORCEAU ? T_MORCEAU : (sorte == E_DECISION ? T_DECISION : 0);
}

static void ecrire_flot(ens_t *e, const uint8_t *b, int n)
{
    for (int i = 0; i < n; i++)
        e->mir.flot[(e->mir.ecrit + (uint32_t)i) & (MIR_FLOT - 1)] = b[i];
    e->mir.ecrit += (uint32_t)n;
}

void ens_miroir_decision(ens_t *e, const seq_miroir_t *m)
{
    if (e->role != ENS_CHEF)
        return;
    uint8_t r[T_DECISION];
    r[0] = E_DECISION;
    r[1] = m->type;
    r[2] = m->a;
    r[3] = m->b;
    r[4] = m->c;
    r[5] = m->date ? 1 : 0;
    mettre32(r + 6, m->v1);
    mettre32(r + 10, m->v2);
    mettre64(r + 14, m->date ? e->h.tops_de_trame(m->trame) : 0);
    ecrire_flot(e, r, T_DECISION);
    // Prise sur le moment (une note à la main, un arrêt) : elle part tout de suite.
    if (!m->date)
        e->mir.urgent = e->mir.ecrit;
}

// Les morceaux d'une partie de l'état (à partir du morceau k0, « n » octets
// de src) : ceux qui ont changé, ou tous, vont au flot.
static bool dire_partie(ens_t *e, int k0, const uint8_t *src, int n, bool tout)
{
    bool change = false;
    for (int k = 0; k * MIR_MORCEAU < n; k++)
    {
        // Comparé sur place ; le dernier morceau, complété de zéros.
        int l = n - k * MIR_MORCEAU < MIR_MORCEAU ? n - k * MIR_MORCEAU : MIR_MORCEAU;
        uint8_t *dit = e->mir.dit + (k0 + k) * MIR_MORCEAU;
        if (!tout && !memcmp(dit, src + k * MIR_MORCEAU, (size_t)l))
            continue;
        memcpy(dit, src + k * MIR_MORCEAU, (size_t)l);
        memset(dit + l, 0, (size_t)(MIR_MORCEAU - l));
        uint8_t r[T_MORCEAU];
        r[0] = E_MORCEAU;
        r[1] = (uint8_t)(k0 + k);
        memcpy(r + 2, dit, MIR_MORCEAU);
        ecrire_flot(e, r, T_MORCEAU);
        change = true;
    }
    return change;
}

void ens_miroir_etat(ens_t *e, uint64_t t, const uint8_t *patchs, const uint8_t *seq)
{
    if (e->role != ENS_CHEF || !ens_nb_miroirs(e))
        return;
    if (!e->mir.id)
        e->mir.id = (uint16_t)((t ^ (t >> 16) ^ (t >> 32) ^ e->id) | 1);
    // Ceux à qui il faut l'état entier : il est dit tout de suite, et leur
    // flot reprend là. Un saut qui n'a pas abouti et que le flot a distancé
    // est refait.
    bool saut = !e->mir.dit_tout;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        ens_membre_t *m = &e->membres[aid];
        if (!m->present || !m->miroir)
            continue;
        if (m->saut && e->mir.ecrit - m->saut_o > MIR_FLOT - MIR_ETAT * 2)
            m->recaler = true;
        saut |= m->recaler;
    }
    // L'interface change l'état une fois par image : on le compare alors
    // (ou de temps en temps, pour un réglage venu d'ailleurs, le clavier MIDI).
    if (!saut && e->vue_n == e->mir.vue_dite && t >= e->mir.t_etat
        && (int64_t)(t - e->mir.t_etat) < TOPS_MS(MIR_ETAT_MS))
        return;
    e->mir.vue_dite = e->vue_n;
    e->mir.t_etat = t;
    uint32_t debut = e->mir.ecrit;
    bool change = dire_partie(e, 0, (const uint8_t *)e->p, (int)sizeof(projet_t), saut);
    change |= dire_partie(e, MIR_D_PATCHS, patchs, NB_PISTES * NB_PARAMS, saut);
    change |= dire_partie(e, MIR_D_SEQ, seq, SEQ_MIROIR_ETAT, saut);
    change |= dire_partie(e, MIR_D_VUE, e->vue, ENS_VUE, saut);
    if (change)
        e->mir.urgent = e->mir.ecrit;
    if (!saut)
        return;
    e->mir.dit_tout = true;
    e->mir.etats++;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        ens_membre_t *m = &e->membres[aid];
        if (!m->present || !m->miroir || !m->recaler)
            continue;
        m->recaler = false;
        m->saut = true;
        m->saut_o = debut;
        m->envoye = debut;
        m->t_paquet = 0;
    }
}

void ens_miroir_perte(ens_t *e)
{
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        if (e->membres[aid].miroir)
            e->membres[aid].recaler = true;
}

int ens_miroir_paquet(ens_t *e, int aid, uint64_t t, uint8_t buf[MIR_PAQUET])
{
    if (e->role != ENS_CHEF || aid < 1 || aid > ENS_MEMBRES_MAX)
        return 0;
    ens_membre_t *m = &e->membres[aid];
    if (!m->present || !m->miroir || m->recaler || !e->mir.dit_tout)
        return 0;
    uint32_t ecrit = e->mir.ecrit;
    uint32_t base = m->saut ? m->saut_o : m->recu;
    // Ce qu'on ne peut plus lui renvoyer : l'état entier.
    if ((int32_t)(ecrit - base) < 0 || ecrit - base > MIR_FLOT)
    {
        m->recaler = true;
        return 0;
    }
    if ((int32_t)(m->envoye - base) < 0 || (int32_t)(ecrit - m->envoye) < 0)
        m->envoye = base;
    // Envoyé, et son reçu n'a pas avancé à temps (un paquet perdu) : on
    // reprend de ce qu'il a. Sinon, la suite : tout de suite si elle presse,
    // ou si un lot est plein ou assez vieux.
    uint64_t depuis = m->t_paquet && t >= m->t_paquet ? t - m->t_paquet : UINT64_MAX;
    uint64_t delai = (uint64_t)TOPS_MS(15) + (uint64_t)m->aller_retour * 3 / 2;
    bool en_route = m->envoye != base;
    if (en_route && (t < m->t_progres || t - m->t_progres >= delai))
    {
        m->envoye = base;
        en_route = false;
    }
    else if (m->envoye == ecrit)
    {
        return 0;
    }
    else if ((int32_t)(e->mir.urgent - m->envoye) <= 0 && depuis < (uint64_t)TOPS_MS(MIR_LOT_MS)
             && ecrit - m->envoye < MIR_DONNEES / 2)
    {
        return 0;
    }
    if (m->envoye == ecrit)
        return 0;
    // Rien en route : son délai part de ce paquet.
    if (!en_route)
        m->t_progres = t;

    // Des enregistrements entiers : tout ce qu'il n'a pas dit avoir reçu, si
    // cela tient dans le paquet (un paquet perdu, ou arrivé après le suivant,
    // que le miroir a jeté comme un trou, est ainsi refait par le suivant,
    // sans attendre le délai) ; sinon (l'état entier), la suite.
    if (ecrit - base <= MIR_DONNEES)
        m->envoye = base;
    uint32_t o = m->envoye;
    int n = 0;
    while (o != ecrit)
    {
        int l = taille_enreg(e->mir.flot[o & (MIR_FLOT - 1)]);
        if (!l || n + l > MIR_DONNEES)
            break;
        for (int i = 0; i < l; i++)
            buf[M_DONNEES + n + i] = e->mir.flot[(o + (uint32_t)i) & (MIR_FLOT - 1)];
        n += l;
        o += (uint32_t)l;
    }
    if (!n)
        return 0;
    buf[M_MAGIE] = 'T';
    buf[M_MAGIE + 1] = 'M';
    buf[M_VERSION] = VERSION_MIR;
    buf[M_DRAPEAUX] = m->saut && m->envoye == m->saut_o ? MIR_SAUT : 0;
    mettre16(buf + M_FLOT, e->mir.id);
    mettre32(buf + M_PLACE, m->envoye);
    mettre16(buf + M_LONGUEUR, (uint32_t)n);
    m->envoye = o;
    m->t_paquet = t ? t : 1;
    e->mir.paquets++;
    return M_DONNEES + n;
}

const char *ens_sans_progressions(const ens_t *e)
{
    for (int aid = 1; e->role == ENS_CHEF && aid <= ENS_MEMBRES_MAX; aid++)
    {
        const ens_membre_t *m = &e->membres[aid];
        if (m->present && m->repond && !m->miroir && !m->par_scene)
            return m->nom;
    }
    return NULL;
}

// Le membre

const uint8_t *ens_miroir_vue(const ens_t *e)
{
    if (!ens_est_miroir(e))
        return NULL;
    for (int k = MIR_D_VUE; k < MIR_D_VUE + MIR_M_VUE; k++)
        if (!(e->mir.vus[k / 8] >> (k % 8) & 1))
            return NULL;
    return e->mir.etat + MIR_D_VUE * MIR_MORCEAU;
}

static bool parties_vues(const ens_t *e, int k0, int n)
{
    for (int k = k0; k < k0 + n; k++)
        if (!(e->mir.vus[k / 8] >> (k % 8) & 1))
            return false;
    return true;
}

// Les parties de l'état changées (bits : le projet, les sons, le Live, la
// vue), une fois chacune reçue en entier depuis le saut.
enum { P_PROJET = 1, P_SONS = 2, P_LIVE = 4, P_VUE = 8 };

static void appliquer_parties(ens_t *e, int parties)
{
    ens_miroir_t *mi = &e->mir;
    if (mi->virtuel)
        parties &= P_VUE;
    if ((parties & P_PROJET) && parties_vues(e, 0, MIR_M_PROJET))
    {
        // Un projet faux ne remplace pas le sien : c'est à ses premiers octets qu'il se voit (projet_valider borne le reste).
        if (projet_d_aujourd_hui(mi->etat) && memcmp(mi->etat, e->p, sizeof(projet_t)))
        {
            memcpy(e->p, mi->etat, sizeof(projet_t));
            projet_valider(e->p);
            // Le tempo, l'écho, le volume, un seul instrument, la batterie :
            // comme le chef les a donnés à son synthé.
            seq_appliquer();
        }
    }
    if ((parties & P_SONS) && parties_vues(e, MIR_D_PATCHS, MIR_M_PATCHS))
    {
        const uint8_t *s = mi->etat + MIR_D_PATCHS * MIR_MORCEAU;
        for (int t = 0; t < NB_PISTES; t++)
        {
            const patch_t *p = synthe_lire_patch(t);
            for (int i = 0; i < NB_PARAMS; i++)
                if (p->p[i] != s[t * NB_PARAMS + i])
                    synthe_param(t, i, s[t * NB_PARAMS + i]);
        }
    }
    if ((parties & P_LIVE) && parties_vues(e, MIR_D_SEQ, MIR_M_SEQ))
        seq_miroir_appliquer(mi->etat + MIR_D_SEQ * MIR_MORCEAU);
    if ((parties & P_VUE) && parties_vues(e, MIR_D_VUE, MIR_M_VUE))
        mi->vues++;
    mi->pret = parties_vues(e, 0, MIR_MORCEAUX);
}

static int partie_de(int k)
{
    return k < MIR_D_PATCHS ? P_PROJET : (k < MIR_D_SEQ ? P_SONS : (k < MIR_D_VUE ? P_LIVE : P_VUE));
}

static void jouer_decision(ens_t *e, const uint8_t *r, uint64_t t)
{
    if (e->mir.virtuel)
        return;
    seq_miroir_t m;
    m.type = r[1];
    m.a = r[2];
    m.b = r[3];
    m.c = r[4];
    m.date = false;
    m.trame = 0;
    m.v1 = lire32(r + 6);
    m.v2 = lire32(r + 10);
    // L'heure du chef à la sienne, puis la trame de son flux du son. Sans
    // elle (pas encore calé, les premières 80 ms), une note, une frappe ou un
    // clic ne se jouent pas (ils seraient en avance) ; le reste, tout de suite.
    uint64_t heure = lire64(r + 14);
    if (r[5])
    {
        int64_t x = (int64_t)heure + ens_decalage(e, t);
        uint32_t tr;
        if (e->cale && heure < HEURE_MAX && x > 0 && e->h.trame_de_tops((uint64_t)x, &tr))
        {
            m.date = true;
            m.trame = tr;
        }
        else if (m.type == SEQ_M_ON || m.type == SEQ_M_FRAPPE || m.type == SEQ_M_CLIC)
        {
            e->mir.tard++;
            return;
        }
    }
    if (!seq_miroir_jouer(&m) && m.date)
        e->mir.tard++;
}

bool ens_miroir_recevoir(ens_t *e, const uint8_t *b, int len, uint64_t t)
{
    ens_miroir_t *mi = &e->mir;
    if (!ens_est_miroir(e) || !b || len < M_DONNEES || b[M_MAGIE] != 'T' || b[M_MAGIE + 1] != 'M'
        || b[M_VERSION] != VERSION_MIR)
        return false;
    int n = (int)lire16(b + M_LONGUEUR);
    if (n > len - M_DONNEES || n > MIR_DONNEES)
        return false;
    uint16_t id = (uint16_t)lire16(b + M_FLOT);
    uint32_t o = lire32(b + M_PLACE);
    mi->recus++;
    // Un saut : tout ce qui attendait s'oublie, le flot reprend ici. Le même
    // saut, reçu deux fois, ne se refait pas (sauf s'il l'attend) ; un saut
    // d'avant le dernier non plus (un paquet retardé, ou redit pendant qu'il
    // était en route) : il le ramènerait en arrière dans le flot, où le chef
    // ne le chercherait plus (il ne reprend que de ce que le miroir a dit
    // avoir reçu), sourd jusqu'à ce que le flot déborde.
    if ((b[M_DRAPEAUX] & MIR_SAUT)
        && (id != mi->id_recu || (int32_t)(o - mi->saut_o) > 0 || (mi->a_recaler && o == mi->saut_o)))
    {
        mi->id_recu = id;
        mi->saut_o = o;
        mi->recu = o;
        mi->a_recaler = false;
        mi->pret = false;
        memset(mi->vus, 0, sizeof(mi->vus));
        mi->sauts++;
        if (!mi->virtuel)
            seq_miroir_oublier();
    }
    else if (mi->a_recaler || id != mi->id_recu)
    {
        return true;        // il attend son saut ; sa réponse le redit
    }
    if ((int32_t)(o - mi->recu) > 0)
        return true;        // un trou : le chef reprendra de ce qu'il a

    const uint8_t *d = b + M_DONNEES;
    int parties = 0;
    for (int i = 0; i < n;)
    {
        int l = taille_enreg(d[i]);
        if (!l || i + l > n)
        {
            mi->a_recaler = true;   // illisible : l'état entier
            break;
        }
        uint32_t fin = o + (uint32_t)(i + l);
        if ((int32_t)(fin - mi->recu) > 0)
        {
            if (o + (uint32_t)i != mi->recu)
            {
                mi->a_recaler = true;
                break;
            }
            if (d[i] == E_MORCEAU)
            {
                int k = d[i + 1];
                if (k < MIR_MORCEAUX)
                {
                    memcpy(mi->etat + k * MIR_MORCEAU, d + i + 2, MIR_MORCEAU);
                    mi->vus[k / 8] |= (uint8_t)(1 << (k % 8));
                    parties |= partie_de(k);
                }
            }
            else
            {
                // Ce qui précède la décision est déjà là quand elle joue
                // (un son changé, puis la note qui le joue).
                if (parties)
                    appliquer_parties(e, parties);
                parties = 0;
                jouer_decision(e, d + i, t);
            }
            mi->recu = fin;
        }
        i += l;
    }
    if (parties)
        appliquer_parties(e, parties);
    return true;
}
