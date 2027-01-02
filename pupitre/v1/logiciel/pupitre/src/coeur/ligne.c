#include "pont.h"
#include "trames.h"

#define PORT_DS 5004                // et 5005 : ceux de la DS, toujours les mêmes (source/ds/reseau.c)
#define APPELS 3                    // le troisième appel sans réponse est pour nous ; la DS en fait un par seconde
#define APPEL_MS 4000               // au-delà, c'est une autre série
#define MAISON_LA 20000             // quelqu'un de la maison est là si on l'a entendu depuis ce temps
#define RENDRE_MS 120000            // entre deux fois où l'on rend la ligne au Mac
#define VEUT_BIEN 25000             // le temps de s'assurer que l'adresse n'a plus personne

void ligne_init(ligne_t *l, const uint8_t moi[6])
{
    memset(l, 0, sizeof(*l));
    session_init(&l->s, moi);
}

static void noter(void *dits, const uint8_t m[3]) { dits_noter(dits, m); }

static bool entendu(uint32_t quand, uint32_t ms, uint32_t depuis) { return quand && ms - quand < depuis; }

// Un présent qui a cette adresse, sans compter la DS elle-même.
static int voisin(const pont_t *p, const uint8_t *ip, const uint8_t *ds)
{
    for (int i = 0; i < PONT_PRESENTS; i++)
    {
        const present_t *a = &p->presents[i];
        uint8_t la[4];
        if (a->pris && !a->chasse && memcmp(a->mac, ds, 6) != 0 && pont_ip(p, i, la) && memcmp(la, ip, 4) == 0
            && (a->cote != COTE_CABLE || (p->ligne.cable && !p->maison)))
            return i;
    }
    return -1;
}

// L'adresse appelée a-t-elle quelqu'un, à coup sûr ?
static bool occupee(const pont_t *p, const uint8_t *ip, const uint8_t *ds, uint32_t ms)
{
    return voisin(p, ip, ds) >= 0 || (p->maison && memcmp(ip, p->ligne.appelee, 4) == 0 && entendu(p->ligne.maison_ms, ms, MAISON_LA));
}

// Son adresse radio ; NULL : personne.
static const uint8_t *ou_est(const pont_t *p, const uint8_t *ip, const uint8_t *ds, uint32_t ms)
{
    const int i = voisin(p, ip, ds);
    return i >= 0 ? p->presents[i].mac : occupee(p, ip, ds, ms) ? p->ligne.sienne : NULL;
}

// Et sinon, peut-être ? À la maison, tout ce que la DS n'a pas eu besoin de nous demander.
static bool peut_etre(const pont_t *p, const uint8_t *ip, const uint8_t *ds, bool a_nous, uint32_t ms)
{
    if (occupee(p, ip, ds, ms))
        return true;
    return p->maison && !a_nous && !(chez_nous(ip) && !p->maison_pareille);
}

static int paquet(const pont_t *p, int port, int n, uint8_t *t)      // le contenu est déjà à sa place, en t + 42
{
    static uint16_t numero;
    const ligne_t *l = &p->ligne;
    memcpy(t, l->ds, 6);
    memcpy(t + 6, p->moi, 6);
    mettre16(t + 12, 0x0800);
    uint8_t *q = t + 14, *u = t + 34;
    memset(q, 0, 28);
    q[0] = 0x45;
    q[1] = 0xB8;                    // « voix » : la file la plus rapide
    mettre16(q + 2, 28 + n);
    mettre16(q + 4, ++numero);
    q[8] = 64;
    q[9] = 17;
    memcpy(q + 12, l->appelee, 4);
    memcpy(q + 16, l->elle, 4);
    mettre16(q + 10, complement(somme(q, 20, 0)));
    mettre16(u, l->ports[port]);
    mettre16(u + 2, PORT_DS + port);
    mettre16(u + 4, 8 + n);
    const int c = complement(somme(u, 8 + n, somme(q + 12, 8, 17 + 8 + (uint32_t)n)));
    mettre16(u + 6, c ? c : 0xFFFF);
    return 42 + n;
}

// « Cette adresse est à celui-là » : à la DS seule.
static int voici(const pont_t *p, const uint8_t *ds, const uint8_t *ip_ds, const uint8_t *ip, const uint8_t *mac, uint8_t *t)
{
    memset(t, 0, 60);
    memcpy(t, ds, 6);
    memcpy(t + 6, p->moi, 6);
    static const uint8_t REPONSE[10] = { 8, 6, 0, 1, 8, 0, 6, 4, 0, 2 };
    memcpy(t + 12, REPONSE, 10);
    memcpy(t + 22, mac, 6);
    memcpy(t + 28, ip, 4);
    memcpy(t + 32, ds, 6);
    memcpy(t + 38, ip_ds, 4);
    return 60;
}

// Elle cherche à qui est une adresse. Personne ? C'est nous. Chez nous on le sait tout de suite ; à la maison, si la première question
// est restée sans réponse : elle la répète au bout d'une seconde.
static bool question(pont_t *p, const uint8_t *t, int n, uint32_t ms, uint8_t *r, int *nr)
{
    ligne_t *l = &p->ligne;
    const uint8_t *a = t + 14, *elle = a + 14, *cible = a + 24;
    static const uint8_t RIEN[4] = { 0 };
    if (n < 42 || lire16(a + 2) != 0x0800 || lire16(a + 6) != 1 || memcmp(elle, RIEN, 4) == 0 || memcmp(elle, cible, 4) == 0 || l->app
        || memcmp(a + 8, t + 6, 6) != 0)
        return false;                   // elle vérifie que sa propre adresse est libre : surtout ne rien répondre
    if (chez_nous(cible) && cible[3] == PONT_MOI && !p->maison)
        return false;                   // la nôtre : le pont y répond
    if (voisin(p, cible, t + 6) >= 0)
        return false;
    if (!p->maison)
    {
        if (!chez_nous(cible))
            return false;
    }
    else if (!(chez_nous(cible) && !p->maison_pareille)
             && !(l->s.etat != SESSION_RIEN && memcmp(cible, l->appelee, 4) == 0 && !occupee(p, cible, t + 6, ms)))
    {
        if (memcmp(cible, l->cherchee, 4) != 0 || ms - l->cherchee_ms > APPEL_MS)
            l->cherchee_fois = 0;
        memcpy(l->cherchee, cible, 4);
        l->cherchee_ms = ms;
        if (++l->cherchee_fois < 2)
            return false;
    }
    *nr = voici(p, t + 6, elle, cible, p->moi, r);
    return true;
}

bool ligne_de_la_ds(pont_t *p, const uint8_t *t, int n, uint32_t ms, uint8_t *r, int *nr)
{
    ligne_t *l = &p->ligne;
    if (lire16(t + 12) == 0x0806)
        return question(p, t, n, ms, r, nr);
    const uint8_t *q = t + 14, *u = t + 34, *ds = t + 6, *ip = q + 16;
    if (lire16(t + 12) != 0x0800 || n < 42 || q[0] != 0x45 || q[9] != 17 || (lire16(q + 6) & 0x3FFF) || (t[0] & 1))
        return false;
    const int port = lire16(u) - PORT_DS, vers = lire16(u + 2), taille = lire16(u + 4) - 8;
    const bool a_nous = memcmp(t, p->moi, 6) == 0;
    // Elle nous prend encore pour quelqu'un qui est revenu : on lui dit où il est.
    const uint8_t *lui = a_nous ? ou_est(p, ip, ds, ms) : NULL;
    if (port < 0 || port > 1 || taille < 0 || 42 + taille > n)
    {
        if (lui)
            *nr = voici(p, ds, q + 12, ip, lui, r);
        return lui != NULL;
    }
    const uint8_t *b = u + 8;
    const bool la_notre = l->s.etat != SESSION_RIEN && memcmp(ds, l->ds, 6) == 0 && memcmp(ip, l->appelee, 4) == 0 && vers == l->ports[port];
    uint32_t jeton = 0;
    const bool invite = session_invite(b, taille, &jeton);
    if (la_notre && !(invite && jeton != l->s.jeton))
    {
        memcpy(l->elle, q + 12, 4);
        const int o = session_recevoir(&l->s, port, b, taille, ms, r + 42);
        if (port == PORT_DONNEES && l->s.etat == SESSION_OUVERTE && session_d_elle(&l->s, b, taille))
            session_lire(b, taille, noter, &l->dits);
        if (o)
            *nr = paquet(p, port, o, r);
        return true;
    }
    if (!invite || port != PORT_CONTROLE)
    {
        // Elle parle comme si la ligne était ouverte, et personne ne lui répond : la carte a redémarré sous elle. On raccroche, elle
        // rappellera. (Si c'est avec le Mac qu'elle parle, elle ne nous écoute pas.)
        if (!l->app && l->s.etat == SESSION_RIEN && session_parle(b, taille) && ms - l->appel_ms > APPEL_MS
            && !entendu(l->entendu_ms, ms, 12000) && ms - l->raccroche_ms > 3000)
        {
            memcpy(l->ds, ds, 6);
            memcpy(l->elle, q + 12, 4);
            memcpy(l->appelee, ip, 4);
            l->ports[port] = (uint16_t)vers;
            l->ports[!port] = (uint16_t)(port ? vers - 1 : vers + 1);
            l->raccrocher = true;
        }
        if (lui)
            *nr = voici(p, ds, q + 12, ip, lui, r);
        return lui != NULL;
    }
    // Un appel.
    if (l->s.etat != SESSION_RIEN && memcmp(ds, l->ds, 6) != 0)
        return false;                       // une autre DS tient déjà la ligne
    l->s.etat = SESSION_RIEN;
    memcpy(l->elle, q + 12, 4);
    if (l->app)
    {
        l->appels = 0;
        return false;
    }
    if (jeton != l->jeton || ms - l->appel_ms > APPEL_MS || memcmp(ip, l->appelee, 4) != 0)
        l->appels = 0;
    l->jeton = jeton;
    l->appel_ms = ms;
    if (memcmp(ip, l->appelee, 4) != 0)
        l->maison_ms = 0;
    memcpy(l->appelee, ip, 4);
    const bool la = peut_etre(p, ip, ds, a_nous, ms);
    if (lui)                                // celui-ci ne lui est pas parvenu : il ne compte pas
    {
        *nr = voici(p, ds, q + 12, ip, lui, r);
        return true;
    }
    if (la && ++l->appels < APPELS)
        return false;
    memcpy(l->ds, ds, 6);
    l->ports[PORT_CONTROLE] = (uint16_t)vers;
    l->ports[PORT_DONNEES] = (uint16_t)(vers + 1);
    l->ouverte_ms = ms;
    l->quelqu_un = la;
    l->raccrocher = false;
    const int o = session_decrocher(&l->s, b, taille, ms, r + 42);
    *nr = paquet(p, PORT_CONTROLE, o, r);
    return true;
}

void ligne_des_autres(pont_t *p, const uint8_t *t, int n, uint32_t ms)
{
    ligne_t *l = &p->ligne;
    const uint8_t *q = t + 14, *u = t + 34;
    if (lire16(t + 12) == 0x0806 && n >= 42)
    {
        if (memcmp(q + 14, l->appelee, 4) == 0)
        {
            l->maison_ms = ms ? ms : 1;
            memcpy(l->sienne, q + 8, 6);
        }
        if (memcmp(q + 14, l->cherchee, 4) == 0)
            l->cherchee_fois = 0;
        return;
    }
    if (lire16(t + 12) != 0x0800 || n < 42 || q[0] != 0x45)
        return;
    if (memcmp(q + 12, l->appelee, 4) == 0)
    {
        l->maison_ms = ms ? ms : 1;
        memcpy(l->sienne, t + 6, 6);
    }
    const int port = lire16(u + 2) - PORT_DS, taille = lire16(u + 4) - 8;
    if (q[9] != 17 || (lire16(q + 6) & 0x3FFF) || port < 0 || port > 1 || taille < 2 || 42 + taille > n || memcmp(q + 16, l->elle, 4) != 0)
        return;
    uint32_t jeton;
    l->entendu_ms = ms ? ms : 1;
    l->appels = 0;
    if (session_invite(u + 8, taille, &jeton))      // quelqu'un appelle la DS : elle le prendra, et nous quittera sans un mot
        l->s.etat = SESSION_RIEN;
}

int ligne_tic(pont_t *p, son_t *son, uint32_t ms, uint8_t *t)
{
    ligne_t *l = &p->ligne;
    if (l->s.etat != SESSION_RIEN)
    {
        int ici = -1;
        for (int i = 0; i < PONT_PRESENTS; i++)
            if (p->presents[i].pris && !p->presents[i].chasse && memcmp(p->presents[i].mac, l->ds, 6) == 0)
                ici = i;
        const bool la = occupee(p, l->appelee, l->ds, ms);
        if (!la && ms - l->ouverte_ms > VEUT_BIEN)
            l->quelqu_un = false;
        const bool revenu = l->s.etat == SESSION_OUVERTE && la && !l->quelqu_un && (!l->rendue_ms || ms - l->rendue_ms > RENDRE_MS);
        if (ici < 0 || pont_attend(p, ici))
            l->s.etat = SESSION_RIEN;               // plus dans l'air, ou on ne veut plus d'elle
        else if (l->app || revenu || ms - l->s.vu_ms > (l->s.etat == SESSION_APPEL ? SESSION_ATTENTE : SESSION_SILENCE))
        {
            if (revenu)
                l->rendue_ms = ms ? ms : 1;
            l->raccrocher = true;
        }
    }
    if (l->raccrocher)
    {
        l->raccrocher = false;
        l->raccroche_ms = ms;
        return paquet(p, PORT_CONTROLE, session_raccrocher(&l->s, t + 42), t);
    }
    if (l->vues != l->s.ouvertures)                 // avant tout le reste : ce qui attendait encore n'est plus pour elle
    {
        l->vues = l->s.ouvertures;
        son_arrive(son);
        l->dits.neuf = false;
    }
    if (l->dits.neuf)
    {
        son_entendre(son, &l->dits, ms);
        l->dits.neuf = false;
    }
    son_tic(son, ms);
    if (l->s.accuse)
    {
        l->s.accuse = false;
        son_recu(son, l->s.recu);
    }
    uint8_t m[3 * NB_SONS];
    const int k = l->s.etat == SESSION_OUVERTE ? son_a_dire(son, l->s.seq, ms, m) : 0;
    return k ? paquet(p, PORT_DONNEES, session_midi(&l->s, m, k, ms, t + 42), t) : 0;
}

int ligne_sonder(pont_t *p, uint32_t ms, uint8_t *t)
{
    ligne_t *l = &p->ligne;
    if (!p->maison || l->s.etat != SESSION_OUVERTE || ms - l->sonde_ms < 6000 || (chez_nous(l->appelee) && !p->maison_pareille))
        return 0;
    l->sonde_ms = ms;
    memset(t, 0, 60);
    memset(t, 255, 6);
    memcpy(t + 6, p->moi_maison, 6);
    static const uint8_t QUESTION[10] = { 8, 6, 0, 1, 8, 0, 6, 4, 0, 1 };
    memcpy(t + 12, QUESTION, 10);
    memcpy(t + 22, p->moi_maison, 6);
    memcpy(t + 28, l->elle, 4);                     // au nom de la DS : c'est nous qui la portons, là-bas
    memcpy(t + 38, l->appelee, 4);
    return 60;
}
