#include "pont.h"
#include "trames.h"

static const uint8_t TOUS[6] = { 255, 255, 255, 255, 255, 255 };
#define PING_ID 0x5450          // « TP » : les nôtres
#define PORT_COLIS 5009

// Les débuts d'adresse de Nintendo (la même liste que la box : box/src/…/Appareils.java).
static const uint8_t NINTENDO[][3] = {
    { 0x00, 0x09, 0xbf }, { 0x00, 0x16, 0x56 }, { 0x00, 0x17, 0xab }, { 0x00, 0x19, 0x1d }, { 0x00, 0x19, 0xfd }, { 0x00, 0x1a, 0xe9 },
    { 0x00, 0x1b, 0x7a }, { 0x00, 0x1b, 0xea }, { 0x00, 0x1c, 0xbe }, { 0x00, 0x1d, 0xbc }, { 0x00, 0x1e, 0x35 }, { 0x00, 0x1e, 0xa9 },
    { 0x00, 0x1f, 0x32 }, { 0x00, 0x1f, 0xc5 }, { 0x00, 0x21, 0x47 }, { 0x00, 0x21, 0xbd }, { 0x00, 0x22, 0x4c }, { 0x00, 0x22, 0xaa },
    { 0x00, 0x22, 0xd7 }, { 0x00, 0x23, 0x31 }, { 0x00, 0x23, 0xcc }, { 0x00, 0x24, 0x1e }, { 0x00, 0x24, 0x44 }, { 0x00, 0x24, 0xf3 },
    { 0x00, 0x25, 0xa0 }, { 0x00, 0x26, 0x59 }, { 0x00, 0x27, 0x09 }, { 0x04, 0x03, 0xd6 }, { 0x18, 0x2a, 0x7b }, { 0x2c, 0x10, 0xc1 },
    { 0x34, 0xaf, 0x2c }, { 0x40, 0xd2, 0x8a }, { 0x40, 0xf4, 0x07 }, { 0x58, 0xbd, 0xa3 }, { 0x5c, 0x52, 0x1e }, { 0x64, 0xb5, 0xc6 },
    { 0x78, 0xa2, 0xa0 }, { 0x7c, 0xbb, 0x8a }, { 0x8c, 0x56, 0xc5 }, { 0x8c, 0xcd, 0xe8 }, { 0x98, 0x41, 0x5c }, { 0x98, 0xb6, 0xe9 },
    { 0x98, 0xe8, 0xfa }, { 0x9c, 0xe6, 0x35 }, { 0xa4, 0x38, 0xcc }, { 0xa4, 0x5c, 0x27 }, { 0xa4, 0xc0, 0xe1 }, { 0xb8, 0x78, 0x26 },
    { 0xb8, 0x8a, 0xec }, { 0xb8, 0xae, 0x6e }, { 0xcc, 0x5b, 0x31 }, { 0xcc, 0x9e, 0x00 }, { 0xcc, 0xfb, 0x65 }, { 0xd8, 0x6b, 0xf7 },
    { 0xdc, 0x68, 0xeb }, { 0xe0, 0x0c, 0x7f }, { 0xe0, 0xe7, 0x51 }, { 0xe8, 0x4e, 0xce }, { 0xe8, 0xda, 0x20 }, { 0xec, 0xc4, 0x0d },
};

// Un nom de huit signes au plus, un chiffre derrière s'il en faut un. (Pas de printf : ceci tourne dans des fils à petite pile.)
static void nommer(char nom[12], const char *de, int chiffre)
{
    int n = 0;
    while (n < 8 && de[n])
    {
        nom[n] = de[n];
        n++;
    }
    if (chiffre)
        nom[n++] = (char)('0' + chiffre);
    memset(nom + n, 0, (size_t)(12 - n));
}

static bool est_nintendo(const uint8_t *mac)
{
    for (unsigned i = 0; i < sizeof(NINTENDO) / 3; i++)
        if (memcmp(mac, NINTENDO[i], 3) == 0)
            return true;
    return false;
}

void pont_init(pont_t *p, const uint8_t moi[6], const connu_t *connus, int nb)
{
    memset(p, 0, sizeof(*p));
    memcpy(p->moi, moi, 6);
    ligne_init(&p->ligne, moi);
    for (int i = 0; connus && i < nb && i < PONT_CONNUS; i++)
        if (connus[i].pris == 1 && connus[i].sorte < NB_SORTES)
        {
            p->connus[i] = connus[i];
            p->connus[i].nom[sizeof(connus[i].nom) - 1] = 0;
            if (connus[i].rang > p->rang)
                p->rang = connus[i].rang;
        }
}

static int place(const pont_t *p, const uint8_t *mac)
{
    for (int i = 0; i < PONT_PRESENTS; i++)
        if (p->presents[i].pris && memcmp(p->presents[i].mac, mac, 6) == 0)
            return i;
    return -1;
}

static int connu(const pont_t *p, const uint8_t *mac)
{
    for (int i = 0; i < PONT_CONNUS; i++)
        if (p->connus[i].pris && memcmp(p->connus[i].mac, mac, 6) == 0)
            return i;
    return -1;
}

// 0 : rien contre lui ; 1 : refusé ; 2 : resté sans réponse.
static int refuse(const pont_t *p, const uint8_t *mac, uint32_t ms)
{
    for (int i = 0; i < 8; i++)
        if (p->refus[i].pris && ms - p->refus[i].ms < PONT_REFUS && memcmp(p->refus[i].mac, mac, 6) == 0)
            return p->refus[i].doux ? 2 : 1;
    return 0;
}

static void ecrire(pont_t *p, char quoi, const uint8_t *mac, int n, uint32_t ms)
{
    p->journal[p->journal_n % PONT_JOURNAL].ms = ms;
    p->journal[p->journal_n % PONT_JOURNAL].quoi = quoi;
    p->journal[p->journal_n % PONT_JOURNAL].fin = mac[5];
    p->journal[p->journal_n % PONT_JOURNAL].n = (uint8_t)n;
    p->journal_n++;
}

static void par_son_adresse(present_t *a)
{
    a->sorte = est_nintendo(a->mac) ? SORTE_DS : SORTE_AUTRE;
    static const char HEXA[] = "0123456789ABCDEF";
    const char fin[5] = { HEXA[a->mac[4] >> 4], HEXA[a->mac[4] & 15], HEXA[a->mac[5] >> 4], HEXA[a->mac[5] & 15], 0 };
    nommer(a->nom, a->sorte == SORTE_DS ? "DS" : fin, 0);
}

// La place qu'on garde à un nouveau venu : une libre, sinon celle du plus ancien des absents ; pas deux fois la même.
static int promettre(const pont_t *p)
{
    int ancien = -1;
    for (int c = 0; c < PONT_CONNUS; c++)
    {
        bool prise = false;
        for (int i = 0; i < PONT_PRESENTS; i++)
            prise = prise || (p->presents[i].pris && p->presents[i].cote == COTE_AIR
                              && (p->presents[i].connu == c || (p->presents[i].connu < 0 && p->presents[i].promis == c)));
        if (prise)
            continue;
        if (!p->connus[c].pris)
            return c;
        if (ancien < 0 || p->connus[c].rang < p->connus[ancien].rang)
            ancien = c;
    }
    return ancien;                  // toujours une : il y a plus de places que d'appareils à la fois
}

static int entrer(pont_t *p, const uint8_t *mac, int cote, int aid, uint32_t ms)
{
    int i = place(p, mac);
    if (i < 0)
        for (int k = 0; k < PONT_PRESENTS && i < 0; k++)
            if (!p->presents[k].pris)
                i = k;
    if (i < 0)
        return -1;
    present_t *a = &p->presents[i];
    const bool ici = a->pris;
    if (!ici || aid)            // il arrive, ou il revient : rien de ce qu'on savait de sa radio ne tient
    {
        const uint32_t octets = ici ? a->octets : 0;
        memset(a, 0, sizeof(*a));
        memcpy(a->mac, mac, 6);
        a->pris = 1;
        a->arrive_ms = ms;
        a->octets = octets;
        a->aid = (uint8_t)aid;
        a->cote = (uint8_t)cote;
        a->connu = a->promis = -1;
        if (cote == COTE_AIR)
        {
            a->connu = (int8_t)connu(p, mac);
            if (a->connu >= 0)
            {
                connu_t *c = &p->connus[a->connu];
                c->rang = ++p->rang;                    // le plus récent ; écrit avec le prochain vrai changement
                a->sorte = c->sorte;
                memcpy(a->nom, c->nom, sizeof(a->nom));
            }
            else
            {
                par_son_adresse(a);
                a->promis = (int8_t)promettre(p);
                const int contre = refuse(p, mac, ms);
                a->chasse = contre == 1;
                a->tu = contre == 2;
            }
            if (aid)
                ecrire(p, '+', mac, aid, ms);
        }
    }
    a->vu_ms = ms;
    return i;
}

void pont_arrive(pont_t *p, const uint8_t mac[6], int aid, uint32_t ms)
{
    entrer(p, mac, COTE_AIR, aid, ms);
}

void pont_part(pont_t *p, const uint8_t mac[6], int pourquoi, uint32_t ms)
{
    const int i = place(p, mac);
    ecrire(p, '-', mac, pourquoi, ms);
    if (i >= 0 && p->presents[i].cote == COTE_AIR)
        p->presents[i].pris = 0;
    if (memcmp(mac, p->ligne.ds, 6) == 0)
        p->ligne.s.etat = SESSION_RIEN;             // elle n'est plus dans l'air : plus personne au bout de la ligne
}

void pont_pardonner(pont_t *p)
{
    memset(p->refus, 0, sizeof(p->refus));
}

void pont_vider(pont_t *p, int cote)
{
    if (cote == COTE_AIR)
        pont_pardonner(p);
    for (int i = 0; i < PONT_PRESENTS; i++)
        if (p->presents[i].cote == cote)
            p->presents[i].pris = 0;
}

int pont_frappe(const pont_t *p, bool aussi)
{
    int k = -1;
    if (p->ouverte)
        return -1;
    for (int i = 0; i < PONT_PRESENTS; i++)
    {
        const present_t *a = &p->presents[i];
        if (a->pris && a->cote == COTE_AIR && a->connu < 0 && !a->chasse && (aussi || !a->tu)
            && (k < 0 || (int32_t)(a->arrive_ms - p->presents[k].arrive_ms) < 0))
            k = i;
    }
    return k;
}

// Deux DS ne portent pas le même nom : DS, DS2…
static void baptiser(pont_t *p, int c, const char *nom)
{
    char n[12];
    nommer(n, nom, 0);
    for (int k = 2; k < 10; k++)
    {
        bool pris = false;
        for (int i = 0; i < PONT_CONNUS; i++)
            pris = pris || (i != c && p->connus[i].pris && strcmp(p->connus[i].nom, n) == 0);
        if (!pris)
            break;
        nommer(n, nom, k);
    }
    if (strcmp(p->connus[c].nom, n) != 0)
    {
        memcpy(p->connus[c].nom, n, sizeof(n));
        p->a_garder = true;
    }
}

// On apprend ce qu'il est, avant ou après l'avoir laissé entrer.
static void presenter(pont_t *p, present_t *a, int sorte, const char *nom)
{
    if (a->sorte == sorte && strncmp(a->nom, nom, 8) == 0)
        return;
    a->sorte = (uint8_t)sorte;
    nommer(a->nom, nom, 0);
    if (a->connu < 0)
        return;
    if (p->connus[a->connu].sorte != sorte)
    {
        p->connus[a->connu].sorte = (uint8_t)sorte;
        p->a_garder = true;
    }
    baptiser(p, a->connu, nom);
}

void pont_accepter(pont_t *p, int i, uint32_t ms)
{
    if (i < 0 || i >= PONT_PRESENTS || !p->presents[i].pris || p->presents[i].cote != COTE_AIR)
        return;
    present_t *a = &p->presents[i];
    if (a->connu >= 0 || a->promis < 0)
        return;
    const int c = a->promis;        // la place promise : son adresse ne change pas en entrant
    memset(&p->connus[c], 0, sizeof(connu_t));
    memcpy(p->connus[c].mac, a->mac, 6);
    p->connus[c].sorte = a->sorte;
    p->connus[c].pris = 1;
    p->connus[c].rang = ++p->rang;
    baptiser(p, c, a->nom);
    for (int k = 0; k < 8; k++)
        if (p->refus[k].pris && memcmp(p->refus[k].mac, a->mac, 6) == 0)
            p->refus[k].pris = false;
    a->connu = (int8_t)c;
    // À la maison, c'est la box qui donnera son adresse : qu'il revienne la demander. Une DS le fait d'elle-même dans la minute, et
    // renvoyée, elle se raccroche sans rien demander.
    a->chasse = p->maison && a->sorte != SORTE_DS ? 1 : 0;
    a->tu = 0;
    a->arrive_ms = ms;
    ecrire(p, 'o', a->mac, c, ms);
    p->a_garder = true;
}

static void contre(pont_t *p, int i, bool doux, uint32_t ms)
{
    int k = 0;
    for (int j = 0; j < 8; j++)
    {
        if (!p->refus[j].pris || memcmp(p->refus[j].mac, p->presents[i].mac, 6) == 0)
        {
            k = j;
            break;
        }
        if (ms - p->refus[j].ms > ms - p->refus[k].ms)
            k = j;
    }
    memcpy(p->refus[k].mac, p->presents[i].mac, 6);
    p->refus[k].pris = true;
    p->refus[k].doux = doux;
    p->refus[k].ms = ms;
}

void pont_refuser(pont_t *p, int i, uint32_t ms)
{
    if (i < 0 || i >= PONT_PRESENTS || !p->presents[i].pris || p->presents[i].cote != COTE_AIR)
        return;
    contre(p, i, false, ms);
    p->presents[i].chasse = 1;
}

void pont_taire(pont_t *p, int i, uint32_t ms)
{
    if (i < 0 || i >= PONT_PRESENTS || !p->presents[i].pris || p->presents[i].cote != COTE_AIR || p->presents[i].connu >= 0)
        return;
    contre(p, i, true, ms);
    p->presents[i].tu = 1;
}

void pont_oublier(pont_t *p, int i)
{
    if (i < 0 || i >= PONT_PRESENTS || !p->presents[i].pris || p->presents[i].connu < 0)
        return;
    p->connus[p->presents[i].connu].pris = 0;
    p->presents[i].promis = p->presents[i].connu;
    p->presents[i].connu = -1;
    p->presents[i].ip = 0;
    p->presents[i].chasse = 1;
    p->a_garder = true;
}

int pont_chasser(pont_t *p, uint32_t ms)
{
    for (int i = 0; i < PONT_PRESENTS; i++)
    {
        present_t *a = &p->presents[i];
        if (!a->pris || a->cote != COTE_AIR || !a->aid || a->chasse == 2)
            continue;
        if (a->chasse == 1)
        {
            a->chasse = 2;
            ecrire(p, 'x', a->mac, a->aid, ms);
            return a->aid;
        }
    }
    return 0;
}

void pont_nom(const pont_t *p, int i, char nom[12])
{
    const present_t *a = &p->presents[i];
    memcpy(nom, a->cote == COTE_CABLE ? "MAC\0\0\0\0\0\0\0\0" : a->connu >= 0 ? p->connus[a->connu].nom : a->nom, 12);
}

int pont_liste(const pont_t *p, int *l, int max)
{
    int n = 0;
    for (int cote = COTE_AIR; cote <= COTE_CABLE; cote++)
        for (int i = 0; i < PONT_PRESENTS && n < max; i++)
        {
            const present_t *a = &p->presents[i];
            if (a->pris && a->cote == cote && !a->chasse && (cote == COTE_AIR || a->ip != 0))
                l[n++] = i;
        }
    return n;
}

bool pont_colis(pont_t *p)
{
    const bool neuf = p->colis_neuf;
    p->colis_neuf = false;
    return neuf;
}

// --- Les réponses de la carte ---------------------------------------------------------------------------------------------

static int tete_ip(uint8_t *t, const uint8_t *vers, const uint8_t *moi, int ip, bool a_tous, int proto, int taille)
{
    static uint16_t numero;
    memcpy(t, vers, 6);
    memcpy(t + 6, moi, 6);
    mettre16(t + 12, 0x0800);
    uint8_t *q = t + 14;
    memset(q, 0, 20);
    q[0] = 0x45;
    mettre16(q + 2, 20 + taille);
    mettre16(q + 4, ++numero);
    q[8] = 64;
    q[9] = (uint8_t)proto;
    adresse(q + 12, PONT_MOI);
    if (a_tous)
        memset(q + 16, 255, 4);
    else
        adresse(q + 16, ip);
    mettre16(q + 10, complement(somme(q, 20, 0)));
    return 34;
}

static int repondre_arp(const pont_t *p, const uint8_t *t, int n, uint8_t *r)
{
    const uint8_t *a = t + 14;
    if (n < 42 || lire16(a) != 1 || lire16(a + 2) != 0x0800 || a[4] != 6 || a[5] != 4 || lire16(a + 6) != 1
        || !chez_nous(a + 24) || a[27] != PONT_MOI)
        return 0;
    memcpy(r, t + 6, 6);
    memcpy(r + 6, p->moi, 6);
    memcpy(r + 12, t + 12, 8);
    mettre16(r + 20, 2);
    memcpy(r + 22, p->moi, 6);
    adresse(r + 28, PONT_MOI);
    memcpy(r + 32, a + 8, 10);
    memset(r + 42, 0, 18);
    return 60;
}

// Le nom qu'un appareil donne en demandant son adresse ; `vendeur` : la sorte de système qu'il dit être.
static void se_presente(pont_t *p, present_t *a, const uint8_t *nom, int n, const uint8_t *vendeur, int v)
{
    if (a->cote != COTE_AIR || a->sorte == SORTE_DS)
        return;
    char s[33];
    int k = 0;
    for (int i = 0; i < n && k < 32; i++)
    {
        const char c = (char)nom[i];
        if (c >= 'a' && c <= 'z')
            s[k++] = (char)(c - 32);
        else if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))
            s[k++] = c;
        else if (c == 0)
            break;
        else if (k && s[k - 1] != '-')
            s[k++] = '-';
    }
    s[k] = 0;
    int sorte = SORTE_AUTRE;
    if (strncmp(s, "NINTENDODS", 10) == 0)          // le nom que dswifi donne à toutes les DS
        sorte = SORTE_DS;
    else if (strstr(s, "IPHONE"))
        sorte = SORTE_IPHONE;
    else if (strstr(s, "IPAD"))
        sorte = SORTE_IPAD;
    else if (strstr(s, "MACBOOK") || strstr(s, "IMAC") || strstr(s, "MAC-") || strcmp(s, "MAC") == 0)
        sorte = SORTE_MAC;
    else if (v >= 7 && memcmp(vendeur, "android", 7) == 0)
        sorte = SORTE_ANDROID;
    static const char *const NOMS[NB_SORTES] = { NULL, "DS", "IPHONE", "IPAD", "MAC", "ANDROID" };
    if (sorte != SORTE_AUTRE)
        presenter(p, a, sorte, NOMS[sorte]);
    else if (k >= 2)
        presenter(p, a, SORTE_AUTRE, s);
}

static int son_adresse(const pont_t *p, int i)
{
    const present_t *a = &p->presents[i];
    if (a->cote == COTE_AIR)
        return PONT_PREMIER + (a->connu < 0 ? a->promis : a->connu);
    int k = 0;                      // le câble : le Mac, puis ce qu'il ferait passer d'autre
    for (int j = 0; j < i; j++)
        k += p->presents[j].pris && p->presents[j].cote == COTE_CABLE;
    return PONT_MAC + k < PONT_PREMIER ? PONT_MAC + k : 0;
}

// DHCP : une demande d'adresse. Ni passerelle ni DNS dans la réponse : le Mac garde les siens, l'iPhone garde la 4G. Sauf à la DS :
// dswifi ne se dit connectée qu'avec une adresse et un serveur DNS (Wifi_AssocStatus) ; sans lui, elle reste sur « Connexion… ».
// Et sans passerelle, elle ne sait pas appeler une adresse d'un autre réseau, comme celle qu'a le Mac à la maison (ligne.h).
static bool entre(const pont_t *p, int i);
static int repondre_dhcp(pont_t *p, int i, const uint8_t *b, int n, uint32_t ms, uint8_t *r)
{
    static const uint8_t BISCUIT[4] = { 99, 130, 83, 99 };
    if (n < 240 || b[0] != 1 || b[1] != 1 || b[2] != 6 || memcmp(b + 236, BISCUIT, 4) != 0)
        return 0;
    present_t *a = &p->presents[i];
    const uint8_t *demande = NULL, *serveur = NULL, *nom = NULL, *vendeur = NULL;
    int sorte = 0, n_nom = 0, n_vendeur = 0;
    for (int k = 240; k < n && b[k] != 255;)
    {
        if (b[k] == 0)
        {
            k++;
            continue;
        }
        if (k + 1 >= n || k + 2 + b[k + 1] > n)
            break;
        const uint8_t *v = b + k + 2;
        const int l = b[k + 1];
        if (b[k] == 53 && l == 1)
            sorte = v[0];
        else if (b[k] == 50 && l == 4)
            demande = v;
        else if (b[k] == 54 && l == 4)
            serveur = v;
        else if (b[k] == 12)
        {
            nom = v;
            n_nom = l;
        }
        else if (b[k] == 60)
        {
            vendeur = v;
            n_vendeur = l;
        }
        k += 2 + l;
    }
    a->demande = (uint8_t)sorte;
    uint8_t moi[4], la_sienne[4];
    const int ip = son_adresse(p, i);
    if (!ip)
        return 0;
    adresse(moi, PONT_MOI);
    adresse(la_sienne, ip);
    if (nom || vendeur)
        se_presente(p, a, nom, n_nom, vendeur, n_vendeur);
    const bool a_deja = b[12] || b[13] || b[14] || b[15];       // ciaddr : il s'en sert, il prolonge
    int reponse;
    if (sorte == 1)
        reponse = 2;                                            // DISCOVER : OFFER
    else if (sorte == 3)                                        // REQUEST : ACK, ou NAK si ce n'est pas la sienne
    {
        if (serveur && memcmp(serveur, moi, 4) != 0)
            return 0;
        const uint8_t *veut = a_deja ? b + 12 : demande;
        if (!veut)
            return 0;
        reponse = memcmp(veut, la_sienne, 4) == 0 && !(p->maison && entre(p, i)) ? 5 : 6;      // entré à la maison : sa place n'est plus ici
    }
    else if (sorte == 8)
        reponse = 5;                                            // INFORM : le masque, sans adresse
    else
        return 0;
    if (reponse == 5 && a->ip != ip)
    {
        a->ip = (uint8_t)ip;
        if (a->cote == COTE_AIR)
            ecrire(p, 'a', a->mac, ip, ms);
    }

    const bool a_tous = reponse == 6 || (!a_deja && (b[10] & 0x80));
    uint8_t *u = r + 34, *d = u + 8;
    memset(u, 0, 308);
    d[0] = 2;
    d[1] = 1;
    d[2] = 6;
    memcpy(d + 4, b + 4, 4);                                    // son numéro
    memcpy(d + 10, b + 10, 2);
    if (a_deja && reponse == 5)
        memcpy(d + 12, b + 12, 4);
    if (reponse != 6 && sorte != 8)
        memcpy(d + 16, la_sienne, 4);
    if (reponse != 6)
        memcpy(d + 20, moi, 4);
    memcpy(d + 28, b + 28, 16);
    memcpy(d + 236, BISCUIT, 4);
    uint8_t *o = d + 240;
    *o++ = 53; *o++ = 1; *o++ = (uint8_t)reponse;
    *o++ = 54; *o++ = 4; memcpy(o, moi, 4); o += 4;
    if (reponse != 6)
    {
        if (sorte != 8)
        {
            // Une DS redemande la sienne toutes les minutes : si le réseau change sous elle, elle suit sans qu'on la relance.
            const bool ds = a->cote == COTE_AIR && a->sorte == SORTE_DS;
            *o++ = 51; *o++ = 4; mettre32(o, ds ? 3600 : p->maison ? 120 : 86400); o += 4;      // à la maison, une adresse d'attente
            if (ds)
            {
                *o++ = 58; *o++ = 4; mettre32(o, 60); o += 4;
                *o++ = 59; *o++ = 4; mettre32(o, 3150); o += 4;
            }
        }
        *o++ = 1; *o++ = 4; mettre32(o, 0xFFFFFF00u); o += 4;
        *o++ = 28; *o++ = 4; adresse(o, 255); o += 4;
        if (a->cote == COTE_AIR && a->sorte == SORTE_DS)
        {
            *o++ = 6; *o++ = 4; memcpy(o, moi, 4); o += 4;
            *o++ = 3; *o++ = 4; memcpy(o, moi, 4); o += 4;
        }
    }
    *o++ = 255;
    // 300 octets, comme les plus vieux l'attendent. L'adresse IP « à tous » si on la veut, mais toujours à lui seul dans
    // l'air : une trame à une seule adresse est accusée et répétée, une diffusion peut se perdre.
    const int taille = 8 + 300;
    mettre16(u, 67);
    mettre16(u + 2, 68);
    mettre16(u + 4, taille);
    const int debut = tete_ip(r, a->mac, p->moi, a_deja && reponse == 5 ? b[15] : ip, a_tous, 17, taille);
    const int c = complement(somme(u, taille, somme(r + 26, 8, 17 + (uint32_t)taille)));
    mettre16(u + 6, c ? c : 0xFFFF);
    return debut + taille;
}

// Un nom écrit en UTF-8, en lettres que l'écran connaît : « Rëd Blue », RED BLUE.
static void sans_accent(char *s, int place_s, const uint8_t *b, int n)
{
    static const char BASE[] = "AAAAAAACEEEEIIIIDNOOOOOxOUUUUYPSAAAAAAACEEEEIIIIDNOOOOO/OUUUUYPY";
    int k = 0;
    for (int i = 0; i < n && b[i] && k < place_s - 1; i++)
    {
        if (b[i] == 0xC3 && i + 1 < n && b[i + 1] >= 0x80 && b[i + 1] < 0xC0)
            s[k++] = BASE[b[++i] - 0x80];
        else if (b[i] >= 32 && b[i] < 127)
            s[k++] = b[i] == '_' ? ' ' : (char)b[i];
        else if (b[i] >= 0xC0)
            s[k++] = '?';
    }
    s[k] = 0;
}

static void colis(pont_t *p, const uint8_t *b, int n, uint32_t ms)
{
    if (n < 8 || b[0] != 'T' || b[1] != 'C' || b[3] != 1)
        return;
    const uint32_t numero = lire32(b + 4);
    if (b[2] == 'O' && n >= 60)             // une offre : le nom du morceau
    {
        p->colis_numero = numero;
        sans_accent(p->colis_nom, sizeof(p->colis_nom), b + 36, 24);
    }
    else if (b[2] == 'M' && numero == p->colis_numero)      // un morceau passe : l'envoi est en route
    {
        if (p->colis_dit != numero || !p->colis_ms || ms - p->colis_ms > 10000)
            p->colis_neuf = true;
        p->colis_dit = numero;
        p->colis_ms = ms ? ms : 1;
    }
}

// Le contenu d'un paquet IPv4 : ce qui est pour nous, ce qu'on apprend en passant. Rend la longueur de la réponse ; *garder :
// cette trame ne doit aller nulle part ailleurs.
static int lire_ip(pont_t *p, int i, const uint8_t *t, int n, uint32_t ms, uint32_t us, uint8_t *r, bool *garder)
{
    present_t *a = &p->presents[i];
    const uint8_t *q = t + 14;
    const int tete = (q[0] & 15) * 4, total = lire16(q + 2);
    if (n < 34 || q[0] >> 4 != 4 || tete < 20 || total < tete || 14 + total > n || (lire16(q + 6) & 0x3FFF))
        return 0;                               // pas un paquet entier : il passe, sans qu'on le lise
    if (chez_nous(q + 12) && q[15] == son_adresse(p, i))
        a->ip = q[15];
    const uint8_t *b = q + tete;
    const int l = total - tete;
    const bool pour_moi = chez_nous(q + 16) && q[19] == PONT_MOI;
    if (q[9] == 17 && l >= 8 && lire16(b + 4) >= 8 && lire16(b + 4) <= l)
    {
        const int de = lire16(b), vers = lire16(b + 2), taille = lire16(b + 4) - 8;
        if (vers == 67)
        {
            *garder = true;
            return repondre_dhcp(p, i, b + 8, taille, ms, r);
        }
        if (de == 67)                           // un autre qui donnerait des adresses sur ce réseau : non
            *garder = true;
        else if (vers == PORT_COLIS && a->cote == COTE_AIR && !pont_attend(p, i))
            colis(p, b + 8, taille, ms);
        return 0;
    }
    if (q[9] != 1 || l < 8 || !pour_moi)
        return 0;
    if (b[0] == 0 && lire16(b + 4) == PING_ID)  // la réponse à un de nos pings
    {
        const uint16_t seq = (uint16_t)lire16(b + 6);
        a->ttl = q[8];
        a->reponse_ms = ms ? ms : 1;
        if ((uint16_t)(a->seq - seq) < 4 && a->envoye_us[seq % 4])
        {
            const uint32_t d = (us - a->envoye_us[seq % 4]) / 100;
            const uint32_t v = d < 1 ? 1 : d > 9999 ? 9999 : d;
            a->rtt = (uint16_t)(a->rtt ? (a->rtt * 3u + v + 2) / 4 : v);
            a->envoye_us[seq % 4] = 0;
        }
        if (a->sorte == SORTE_AUTRE && a->ttl == 255)   // lwIP : une DS dont l'adresse n'est pas dans la liste
            presenter(p, a, SORTE_DS, "DS");
        return 0;
    }
    if (b[0] == 8 && b[1] == 0)                 // on nous pingue
    {
        const int debut = tete_ip(r, t + 6, p->moi, q[15], false, 1, l);
        if (!chez_nous(q + 12))
            return 0;
        memcpy(r + debut, b, (size_t)l);
        r[debut] = 0;
        mettre16(r + debut + 2, 0);
        mettre16(r + debut + 2, complement(somme(r + debut, l, 0)));
        return debut + l;
    }
    return 0;
}

// --- Par la maison ----------------------------------------------------------------------------------------------------------

void pont_maison(pont_t *p, bool oui, const uint8_t moi_maison[6])
{
    if (oui)
        memcpy(p->moi_maison, moi_maison, 6);
    if (p->maison == oui)
        return;
    p->maison = oui;
    p->maison_pareille = false;
    for (int i = 0; i < PONT_PRESENTS; i++)
        if (p->presents[i].pris && p->presents[i].cote == COTE_AIR)
        {
            p->presents[i].ip = 0;
            memset(p->presents[i].ip4, 0, 4);
            p->presents[i].ip4_sert = 0;
            p->presents[i].chasse = p->presents[i].chasse ? p->presents[i].chasse : 1;
        }
}

// Celui qu'on a laissé entrer, et lui seul, passe à la maison : même si un jour la porte d'ici restait ouverte.
static bool entre(const pont_t *p, int i)
{
    const present_t *a = &p->presents[i];
    return a->pris && a->cote == COTE_AIR && a->connu >= 0 && !a->chasse;
}

bool pont_ip(const pont_t *p, int i, uint8_t ip[4])
{
    const present_t *a = &p->presents[i];
    if (p->maison && a->cote == COTE_AIR && a->connu >= 0)
    {
        memcpy(ip, a->ip4, 4);
        return a->ip4[0] != 0;
    }
    adresse(ip, a->ip);
    return a->ip != 0;
}

// L'appareil entré qui a cette adresse à la maison.
static int par_ip(const pont_t *p, const uint8_t *ip)
{
    for (int i = 0; i < PONT_PRESENTS; i++)
        if (entre(p, i) && p->presents[i].ip4[0] && memcmp(p->presents[i].ip4, ip, 4) == 0)
            return i;
    return -1;
}

// `sert` : c'est lui qui le dit ; sinon la box vient seulement de la lui donner.
static void apprendre_ip(pont_t *p, present_t *a, const uint8_t *ip, bool sert, uint32_t ms)
{
    if (ip[0] == 0 || ip[0] >= 224 || (chez_nous(ip) && !p->maison_pareille))
        return;
    if (memcmp(a->ip4, ip, 4) == 0)
    {
        a->ip4_sert |= sert;
        return;
    }
    for (int i = 0; i < PONT_PRESENTS; i++)         // la box l'a redonnée : elle n'est plus à un autre
        if (&p->presents[i] != a && memcmp(p->presents[i].ip4, ip, 4) == 0)
            memset(p->presents[i].ip4, 0, 4);
    memcpy(a->ip4, ip, 4);
    a->ip4_sert = sert;
    ecrire(p, 'a', a->mac, ip[3], ms);
}

// Une somme de contrôle dont un mot de seize bits a changé (0 : pas de somme, on n'y touche pas).
static void ajuster(uint8_t *somme_, int vieux, int neuf)
{
    const int s = lire16(somme_);
    if (!s)
        return;
    const int c = complement((uint32_t)(~s & 0xFFFF) + (uint32_t)(~vieux & 0xFFFF) + (uint32_t)neuf);
    mettre16(somme_, c ? c : 0xFFFF);
}

typedef struct { const uint8_t *corps, *udp, *dhcp; int l_corps, n_dhcp; const uint8_t *de, *vers; bool entier; int proto; } ip_t;
// Ce qu'on a besoin de savoir d'un paquet IPv4 ; faux : ce n'en est pas un.
static bool ouvrir_ip(const uint8_t *t, int n, ip_t *x)
{
    const uint8_t *q = t + 14;
    if (n < 34 || q[0] >> 4 != 4)
        return false;
    const int tete = (q[0] & 15) * 4, total = lire16(q + 2);
    if (tete < 20 || total < tete || 14 + total > n)
        return false;
    memset(x, 0, sizeof(*x));
    x->de = q + 12;
    x->vers = q + 16;
    x->proto = q[9];
    x->entier = !(lire16(q + 6) & 0x3FFF);
    const uint8_t *b = q + tete;
    const int l = total - tete;
    x->corps = b;
    x->l_corps = l;
    if (x->entier && q[9] == 17 && l >= 8 && lire16(b + 4) >= 8 && lire16(b + 4) <= l)
    {
        x->udp = b;
        const int a = lire16(b), z = lire16(b + 2);
        if (((a == 68 && z == 67) || (a == 67 && z == 68)) && lire16(b + 4) - 8 >= 240)
        {
            x->dhcp = b + 8;
            x->n_dhcp = lire16(b + 4) - 8;
        }
    }
    return true;
}

// Une option d'un message DHCP ; *l : sa longueur.
static const uint8_t *option(const uint8_t *b, int n, int laquelle, int *l)
{
    *l = 0;
    for (int k = 240; k + 1 < n && b[k] != 255;)
    {
        if (b[k] == 0)
        {
            k++;
            continue;
        }
        if (k + 2 + b[k + 1] > n)
            break;
        if (b[k] == laquelle)
        {
            *l = b[k + 1];
            return b + k + 2;
        }
        k += 2 + b[k + 1];
    }
    return NULL;
}

// D'un appareil vers la maison : en notre nom.
static int vers_maison(pont_t *p, int i, const uint8_t *t, int n, uint32_t ms, uint32_t us, uint8_t *r, int *nr)
{
    present_t *a = &p->presents[i];
    const int type = lire16(t + 12);
    const bool pour_moi = memcmp(t, p->moi, 6) == 0;
    const uint8_t *arp = t + 14;
    ip_t x;
    if (type == 0x0806 && n >= 42 && lire16(arp + 2) == 0x0800)
    {
        apprendre_ip(p, a, arp + 14, true, ms);
        if (pour_moi)                               // la réponse à notre question : il est là, et éveillé
        {
            if (lire16(arp + 6) == 2 && memcmp(arp + 14, a->ip4, 4) == 0 && a->envoye_us[0])
            {
                const uint32_t d = (us - a->envoye_us[0]) / 100, v = d < 1 ? 1 : d > 9999 ? 9999 : d;
                a->rtt = (uint16_t)(a->rtt ? (a->rtt * 3u + v + 2) / 4 : v);
                a->reponse_ms = ms ? ms : 1;
                a->envoye_us[0] = 0;
            }
            return PONT_RIEN;
        }
        if (par_ip(p, arp + 24) >= 0 && memcmp(arp + 24, a->ip4, 4) != 0)
            return PONT_RIEN;                       // un autre appareil du même réseau : la puce lui a déjà porté
        memcpy(r, t, (size_t)n);
        memcpy(r + 6, p->moi_maison, 6);
        memcpy(r + 14 + 8, p->moi_maison, 6);
        *nr = n;
        return PONT_R_MAISON;
    }
    if (type != 0x0800 || !ouvrir_ip(t, n, &x))
        return PONT_RIEN;                           // l'IPv6 ne passe pas : il faudrait réécrire tout autrement
    if (x.dhcp && x.dhcp[0] == 1 && !p->maison_pareille)
    {
        // Il redemande une adresse d'ici, d'avant la maison : on lui dit non nous-mêmes, il en demandera une neuve à la box.
        int l, l53;
        const uint8_t *sorte = option(x.dhcp, x.n_dhcp, 53, &l53);
        if (sorte && l53 == 1)
            a->demande = sorte[0];
        const uint8_t *veut = option(x.dhcp, x.n_dhcp, 50, &l);
        if (x.dhcp[12])                             // ciaddr : il s'en sert encore, il prolonge
        {
            veut = x.dhcp + 12;
            l = 4;
        }
        if (sorte && l53 == 1 && sorte[0] == 3 && veut && l == 4 && chez_nous(veut))
        {
            *nr = repondre_dhcp(p, i, x.dhcp, x.n_dhcp, ms, r);
            if (*nr || pour_moi)
                return PONT_RIEN;
        }
    }
    if (pour_moi)
        return PONT_RIEN;
    // Une DS n'ouvre pas de connexion vers la maison : ni la première trame d'une connexion TCP, ni un morceau de trame qui la cacherait.
    if (a->sorte == SORTE_DS && x.proto == 6 && (!x.entier || x.l_corps < 20 || (x.corps[13] & 0x12) == 0x02))
        return PONT_RIEN;
    if (!(t[0] & 1) && place(p, t) >= 0)
        return PONT_RIEN;                           // d'un appareil sans fil à un autre, la puce s'en charge
    memcpy(r, t, (size_t)n);
    memcpy(r + 6, p->moi_maison, 6);
    *nr = n;
    if (x.dhcp && x.dhcp[0] == 1)
    {
        int l, v;
        const uint8_t *nom = option(x.dhcp, x.n_dhcp, 12, &l), *vendeur = option(x.dhcp, x.n_dhcp, 60, &v);
        if (nom || vendeur)
            se_presente(p, a, nom, l, vendeur, v);
        // La box répondrait à l'adresse radio de l'appareil, qu'elle ne connaît pas : on lui demande de répondre à tous.
        uint8_t *d = r + (x.dhcp - t);
        const int vieux = lire16(d + 10);
        if (!d[12] && !(vieux & 0x8000))
        {
            mettre16(d + 10, vieux | 0x8000);
            ajuster(r + (x.udp - t) + 6, vieux, vieux | 0x8000);
        }
    }
    else
    {
        if (chez_nous(x.de) && !p->maison_pareille)
        {
            *nr = 0;                                // encore son adresse d'ici : elle ne veut rien dire là-bas
            return PONT_RIEN;
        }
        apprendre_ip(p, a, x.de, true, ms);
        if (x.udp && lire16(x.udp + 2) == PORT_COLIS)
            colis(p, x.udp + 8, lire16(x.udp + 4) - 8, ms);
    }
    return PONT_R_MAISON;
}

// De la maison vers un appareil : à lui seul, à sa vraie adresse radio.
static int de_la_maison(pont_t *p, const uint8_t *t, int n, uint32_t ms, uint8_t *r, int *nr)
{
    const int type = lire16(t + 12);
    const uint8_t *arp = t + 14;
    ip_t x;
    int i = -1;
    if (memcmp(t + 6, p->moi_maison, 6) == 0)
        return PONT_RIEN;                           // ce que nous avons dit à tous, et que la box répète
    if (type == 0x0806 && n >= 42 && lire16(arp + 2) == 0x0800)
    {
        i = par_ip(p, arp + 24);
        if (i < 0)
            return PONT_RIEN;
        memcpy(r, t, (size_t)n);
        memcpy(r, p->presents[i].mac, 6);
        if (lire16(arp + 6) == 2)
            memcpy(r + 14 + 18, p->presents[i].mac, 6);
        *nr = n;
        return PONT_R_AIR;
    }
    if (type != 0x0800 || !ouvrir_ip(t, n, &x))
        return PONT_RIEN;
    if (x.dhcp && x.dhcp[0] == 2)                   // la box donne une adresse : à celui qui l'a demandée
    {
        if (chez_nous(x.dhcp + 16))
            p->maison_pareille = true;
        i = place(p, x.dhcp + 28);
        if (i < 0 || !entre(p, i))
            return PONT_RIEN;
        int l;
        const uint8_t *sorte = option(x.dhcp, x.n_dhcp, 53, &l);
        if (sorte && l == 1 && sorte[0] == 5)
            apprendre_ip(p, &p->presents[i], x.dhcp + 16, false, ms);
    }
    else if (!(t[0] & 1))
        i = memcmp(t, p->moi_maison, 6) == 0 ? par_ip(p, x.vers) : -1;
    else
    {
        // À tous : un seul envoi pour tout le monde. Le reste du Bonjour de la maison n'intéresse pas une DS, et l'occuperait.
        const bool a_tous = memcmp(t, TOUS, 6) == 0;
        for (int k = 0; k < PONT_PRESENTS; k++)
        {
            const present_t *a = &p->presents[k];
            if (entre(p, k) && a->ip4[0] && (a_tous || a->sorte != SORTE_DS))
                return PONT_AIR;
        }
        return PONT_RIEN;
    }
    if (i < 0)
        return PONT_RIEN;
    memcpy(r, t, (size_t)n);
    memcpy(r, p->presents[i].mac, 6);
    *nr = n;
    return PONT_R_AIR;
}

static int par_la_maison(pont_t *p, int cote, const uint8_t *t, int n, uint32_t ms, uint32_t us, uint8_t *r, int *nr)
{
    if (cote == COTE_MAISON)
    {
        ligne_des_autres(p, t, n, ms);
        return de_la_maison(p, t, n, ms, r, nr);
    }
    int i = place(p, t + 6);
    if (i < 0)
        i = entrer(p, t + 6, COTE_AIR, 0, ms);
    if (i < 0 || p->presents[i].chasse || p->presents[i].cote != COTE_AIR)
        return PONT_RIEN;
    p->presents[i].vu_ms = ms;
    p->presents[i].octets += (uint32_t)n;
    if (entre(p, i))
    {
        if (p->presents[i].sorte != SORTE_DS)
            ligne_des_autres(p, t, n, ms);
        else
        {
            if (lire16(t + 12) == 0x0800 && n >= 34)
                apprendre_ip(p, &p->presents[i], t + 26, true, ms);
            if (ligne_de_la_ds(p, t, n, ms, r, nr))
                return PONT_RIEN;
        }
        return vers_maison(p, i, t, n, ms, us, r, nr);
    }
    // Il frappe : une adresse d'attente, la nôtre, et rien d'autre.
    bool garder;
    if (lire16(t + 12) == 0x0800)
        *nr = lire_ip(p, i, t, n, ms, us, r, &garder);
    else if (lire16(t + 12) == 0x0806)
        *nr = repondre_arp(p, t, n, r);
    return PONT_RIEN;
}

int pont_trame(pont_t *p, int cote, const uint8_t *t, int n, uint32_t ms, uint32_t us, uint8_t *r, int *nr)
{
    *nr = 0;
    if (n < 14 || n > PONT_TRAME || (t[6] & 1) || memcmp(t + 6, p->moi, 6) == 0)
    {
        p->jetees++;
        return PONT_RIEN;
    }
    if (p->maison && cote != COTE_CABLE)
    {
        const int ou = par_la_maison(p, cote, t, n, ms, us, r, nr);
        if (ou)
            p->passees++;
        return ou;
    }
    if (cote == COTE_MAISON)
        return PONT_RIEN;
    // Ses premières trames arrivent parfois avant l'annonce de son arrivée.
    int i = place(p, t + 6);
    if (i >= 0 && p->presents[i].cote != cote)
    {
        p->jetees++;                            // la même adresse des deux côtés : une trame qui nous revient
        return PONT_RIEN;
    }
    if (i < 0)
        i = entrer(p, t + 6, cote, 0, ms);
    if (i < 0 || (cote == COTE_AIR && (p->presents[i].chasse || p->presents[i].cote != COTE_AIR)))
    {
        p->jetees++;
        return PONT_RIEN;
    }
    present_t *a = &p->presents[i];
    const bool frappe = pont_attend(p, i);                      // une adresse, rien de plus
    a->vu_ms = ms;
    a->octets += (uint32_t)n;
    const bool pour_moi = memcmp(t, p->moi, 6) == 0, a_plusieurs = t[0] & 1;
    const int type = lire16(t + 12);
    bool garder = pour_moi;
    if (type == 0x0800)
        *nr = lire_ip(p, i, t, n, ms, us, r, &garder);
    else if (type == 0x0806 && (pour_moi || memcmp(t, TOUS, 6) == 0))
    {
        *nr = repondre_arp(p, t, n, r);
        garder = garder || *nr;
    }
    if (!frappe && !(cote == COTE_AIR && a->sorte == SORTE_DS))
        ligne_des_autres(p, t, n, ms);
    else if (!frappe && !*nr && ligne_de_la_ds(p, t, n, ms, r, nr))
        return PONT_RIEN;
    if (garder || frappe)
        return PONT_RIEN;
    int ou = PONT_RIEN;
    if (a_plusieurs)
    {
        const int autre = cote == COTE_AIR ? COTE_CABLE : COTE_AIR;
        for (int k = 0; k < PONT_PRESENTS && !ou; k++)
            if (p->presents[k].pris && p->presents[k].cote == autre)
                ou = autre == COTE_AIR ? PONT_AIR : PONT_CABLE;
    }
    else
    {
        const int k = place(p, t);
        if (k >= 0 && p->presents[k].cote != cote)
            ou = p->presents[k].cote == COTE_CABLE ? PONT_CABLE : !pont_attend(p, k) && !p->presents[k].chasse ? PONT_AIR : PONT_RIEN;
        // sinon : d'un appareil sans fil à un autre, la puce l'a déjà passée
    }
    if (ou)
        p->passees++;
    return ou;
}

int pont_ping(pont_t *p, uint32_t ms, uint32_t us, uint8_t *t)
{
    bool ds = false;
    for (int i = 0; i < PONT_PRESENTS; i++)
    {
        const present_t *a = &p->presents[i];
        ds = ds || (a->pris && a->cote == COTE_AIR && a->sorte == SORTE_DS && a->reponse_ms && ms - a->reponse_ms < 4000);
    }
    for (int i = 0; i < PONT_PRESENTS; i++)
    {
        present_t *a = &p->presents[i];
        // À la maison, pas avant qu'il se serve de son adresse : il vérifie d'abord que personne ne l'a, et notre question l'en ferait douter.
        const bool la_maison = p->maison && a->connu >= 0;
        if (!a->pris || a->cote != COTE_AIR || a->chasse || !(la_maison ? a->ip4_sert : a->ip))
            continue;
        // La DS, deux fois par seconde. Un téléphone, dix fois tant qu'une DS est là : sa radio reste éveillée, 4 ms au lieu de
        // 60 à 140 ; une fois toutes les deux secondes sinon, sa batterie dure.
        const uint32_t periode = a->sorte == SORTE_DS || pont_attend(p, i) ? 500 : ds && a->sorte != SORTE_MAC ? 100 : 2000;
        if (a->ping_ms && ms - a->ping_ms < periode)
            continue;
        a->ping_ms = ms ? ms : 1;
        if (la_maison)
        {
            // Nous n'avons pas d'adresse à la maison : « qui a la tienne ? », sans dire la nôtre. Il répond, et reste éveillé.
            a->envoye_us[0] = us ? us : 1;
            memset(t, 0, 60);
            memcpy(t, a->mac, 6);
            memcpy(t + 6, p->moi, 6);
            static const uint8_t QUESTION[10] = { 8, 6, 0, 1, 8, 0, 6, 4, 0, 1 };
            memcpy(t + 12, QUESTION, 10);
            memcpy(t + 22, p->moi, 6);
            memcpy(t + 38, a->ip4, 4);
            return 60;
        }
        a->seq++;
        a->envoye_us[a->seq % 4] = us ? us : 1;
        const int taille = 8 + 24, debut = tete_ip(t, a->mac, p->moi, a->ip, false, 1, taille);
        uint8_t *b = t + debut;
        memset(b, 0, (size_t)taille);
        b[0] = 8;
        mettre16(b + 4, PING_ID);
        mettre16(b + 6, a->seq);
        memcpy(b + 8, "TakoTakt Pupitre", 16);
        mettre16(b + 2, complement(somme(b, taille, 0)));
        return debut + taille;
    }
    return 0;
}
