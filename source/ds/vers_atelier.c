// TakoTakt DS : le projet en cours, et les sons du Lab qu'il nomme, envoyés à
// TakoTakt Atelier par le Wi-Fi (Réglages › Projet › Mac) ; et, dans l'autre
// sens, un morceau que l'Atelier envoie, rangé sur la carte.
//
// Le protocole est dans coeur/colis.c ; la prise UDP, dans le réseau de chaque
// machine (reseau.c, reseau_iphone.c, la fausse DS des essais). Ici, ce qui les
// relie : attendre le Wi-Fi, ouvrir les sons sur la carte, à qui écrire, et ce
// qu'on fait de ce qui arrive.

#include <errno.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#include "../coeur/sequenceur.h"
#include "plateforme.h"

#define WIFI_AU_PLUS_MS 25000   // chercher le réseau, s'y joindre, recevoir une adresse
#define PAR_TOUR 4              // paquets par tour de boucle : le son attend

static int etat;                // ATELIER_…
static bool recoit;             // c'est l'Atelier qui envoie
static colis_t colis;
static projet_t projet;         // celui qu'on envoie, tel qu'il était au départ (on peut continuer d'écrire) ; ou celui qui arrive
static char fichier[FICHIER_MAX];       // le sien sur la carte
static uint32_t mac;            // l'adresse du Mac de la config
static uint32_t pair;           // l'Atelier qui a répondu
static uint16_t pair_port;
static uint32_t debut_ms;
static son_ouvert_t sons[COLIS_SONS_MAX];
static bool ouvert[COLIS_SONS_MAX];

// Ce qui arrive : une fenêtre à la fois, prêtée au protocole.
static arrivee_t arrivee;
static uint8_t *fenetre;
static uint32_t relu, crc;      // le son est écrit : on le relit sur la carte, jusque-là, et ce que cela donne
static bool pris[COLIS_FICHIERS_MAX];   // les sons qu'on a pris, à ranger
static fson_lecteur_t lecteur;

static bool lire(void *ctx, int son, uint32_t position, void *octets, uint32_t n)
{
    (void)ctx;
    return ouvert[son] && stockage_son_lire(&sons[son], position, octets, n);
}

static void tout_fermer(void)
{
    for (int i = 0; i < COLIS_SONS_MAX; i++)
        if (ouvert[i])
            stockage_son_fermer(&sons[i]);
    memset(ouvert, 0, sizeof(ouvert));
    free(fenetre);
    fenetre = NULL;
    reseau_colis_fermer();
}

static void allumer(const config_t *c)
{
    memcpy(&mac, c->ip, sizeof(mac));
    debut_ms = horloge_ms();
    etat = ATELIER_WIFI;
    const int e = reseau_etat();
    if (e != WIFI_CONNECTE && e != WIFI_CONNEXION && e != WIFI_RECHERCHE && !reseau_demarrer(c))
        etat = ATELIER_SANS_WIFI;
}

// Rien de ce qui se faisait ne reste, pas même ce qu'il restait à en dire.
static void tout_neuf(bool recevoir)
{
    atelier_arreter();
    colis.adieux = arrivee.adieux = 0;
    tout_fermer();
    recoit = recevoir;
}

void atelier_envoyer(const projet_t *p, const config_t *c)
{
    tout_neuf(false);
    projet = *p;
    projet_a_ecrire(&projet);
    memcpy(fichier, c->fichier, sizeof(fichier));
    allumer(c);
}

void atelier_recevoir(const config_t *c)
{
    tout_neuf(true);
    allumer(c);
}

// Le Wi-Fi est là : l'offre part, chaque son ouvert sur la carte. Un fichier
// ouvert reste ouvert : en rouvrir un à chaque morceau ferait décrocher le son.
static void offrir(const char *console)
{
    char noms[COLIS_SONS_MAX][FICHIER_MAX];
    colis_fichier_t f[COLIS_SONS_MAX];
    memset(f, 0, sizeof(f));
    const int nb = colis_sons(&projet, noms);
    for (int i = 0; i < nb; i++)
    {
        memcpy(f[i].nom, noms[i], FICHIER_MAX);
        ouvert[i] = stockage_pret() && stockage_son_ouvrir(noms[i], &sons[i]);
        f[i].octets = ouvert[i] ? sons[i].octets : 0;
    }
    // Le numéro : l'heure du toucher, au top près.
    colis_offrir(&colis, (uint32_t)horloge_tops64() ^ reseau_ip(), console, &projet, fichier, f, nb, lire, NULL,
                 horloge_tops64());
    etat = ATELIER_CHERCHE;
}

static void commencer(void)
{
    char console[NOM_MAX];
    memset(console, 0, sizeof(console));
    reseau_nom_console(console, sizeof(console));
    pair = 0;
    pair_port = 0;
    if (!reseau_colis_ouvrir())
    {
        etat = ATELIER_SANS_WIFI;
    }
    else if (!recoit)
    {
        offrir(console);
    }
    else if (!stockage_pret() || !(fenetre = malloc(ARRIVEE_FENETRE)))
    {
        etat = stockage_pret() ? ATELIER_ILLISIBLE : ATELIER_CARTE;
        tout_fermer();
    }
    else
    {
        stockage_arrivee_finir();
        arrivee_attendre(&arrivee, (uint32_t)horloge_tops64() * 2654435761u ^ reseau_ip(), console, fenetre, horloge_tops64());
        etat = ATELIER_ATTEND;
    }
}

static void ecrire(const uint8_t *b, int n)
{
    if (pair)
    {
        reseau_colis_ecrire(pair, pair_port, b, n);
        return;
    }
    // Personne n'a répondu : au Mac de la config (un émulateur ou un iPhone ne
    // passent que par là), et à tout le réseau si son adresse a changé.
    if (mac)
        reseau_colis_ecrire(mac, PORT_COLIS, b, n);
    reseau_colis_ecrire(ATELIER_A_TOUS, PORT_COLIS, b, n);
}

static uint8_t paquet[COLIS_PAQUET];

static void ecouter(void)
{
    uint8_t *const b = paquet;
    uint32_t ip;
    uint16_t port;
    for (int k = 0, n; k < 16 && (n = reseau_colis_lire(&ip, &port, b, sizeof(paquet))) > 0; k++)
    {
        // melonDS dit « 127.0.0.1 » du Mac où il tourne : une DS ne peut pas y
        // écrire, l'adresse de la config si.
        if ((ip & 255) == 127 && mac)
            ip = mac;
        // Le premier Atelier qui répond a l'envoi ; un autre du réseau l'aurait
        // en double, ses demandes en désordre.
        if ((!pair || (ip == pair && port == pair_port))
            && (recoit ? arrivee_recevoir(&arrivee, b, n, horloge_tops64()) : colis_recevoir(&colis, b, n, horloge_tops64())))
        {
            pair = ip;
            pair_port = port;
        }
    }
}

static void parler(void)
{
    uint8_t *const b = paquet;
    for (int k = 0, n; k < PAR_TOUR; k++)
    {
        n = recoit ? arrivee_paquet(&arrivee, horloge_tops64(), b) : colis_paquet(&colis, horloge_tops64(), b);
        if (n <= 0)
            break;
        ecrire(b, n);
    }
}

// ---- Un morceau arrive. Le projet d'abord : il dit quels sons il nomme. Chacun
// s'écrit à part, puis se relit sur la carte ; quand tout y est, tout se range.
// Un seul accès à la carte par tour : le son, le réseau et l'écran continuent.

static void renoncer(int fin)
{
    if (ouvert[0])
        stockage_son_fermer(&sons[0]);
    ouvert[0] = false;
    stockage_arrivee_finir();
    arrivee_finir(&arrivee, fin, NULL);
}

static int panne(void)
{
    return errno == ENOSPC ? ARRIVEE_CARTE_PLEINE : ARRIVEE_CARTE_RATE;
}

// Ce son est-il déjà sur la carte, sous ce nom ? Le même, s'il joue pareil : une
// étiquette posée ici, ou la recette du Lab, n'y changent rien.
static bool deja_la(const arrivee_fichier_t *f)
{
    son_ouvert_t s;
    if (!f->empreinte || !stockage_son_ouvrir(f->nom, &s))
        return false;
    const bool le_meme = fson_ouvrir(&lecteur, stockage_son_lire, &s, s.octets) == FSON_OK
                          && fson_empreinte(&lecteur) == f->empreinte;
    stockage_son_fermer(&s);
    return le_meme;
}

// Le projet est là : relu et remis dans ses bornes. Les sons qu'on prend : ceux
// qu'il nomme, moins ceux que la carte a déjà.
static bool lire_projet(void)
{
    const arrivee_fichier_t *f = arrivee.fichiers;
    if (fson_crc(0, fenetre, f[0].octets) != f[0].crc || !projet_relire(fenetre, f[0].octets, &projet))
        return false;
    char noms[COLIS_SONS_MAX][FICHIER_MAX];
    const int nb = colis_sons(&projet, noms);
    uint32_t total = 0;
    memset(pris, 0, sizeof(pris));
    for (int i = 1; i < arrivee.nb; i++)
    {
        for (int k = 0; k < nb && !pris[i]; k++)
            pris[i] = !strncasecmp(noms[k], f[i].nom, FICHIER_MAX);
        total += pris[i] ? f[i].octets : 0;
        if (pris[i] && deja_la(&f[i]))
            pris[i] = false;
        if (!pris[i])
            arrivee_laisser(&arrivee, i);
    }
    // Un son est un peu plus lourd que ses échantillons ; ce qui dépasse vraiment
    // ne se jouerait pas.
    return total <= SAMPLES_OCTETS_MAX + SAMPLES_OCTETS_MAX / 16;
}

// Le son qu'on vient d'écrire est sur la carte tel qu'il est parti, et se lit.
static bool verifier_son(void)
{
    return crc == arrivee.fichiers[arrivee.fichier].crc
           && fson_ouvrir(&lecteur, stockage_son_lire, &sons[0], sons[0].octets) == FSON_OK && fson_empreinte(&lecteur) != 0;
}

static void ranger(void)
{
    errno = 0;
    for (int i = 1; i < arrivee.nb; i++)
    {
        char nom[FICHIER_MAX];
        if (!pris[i])
            continue;
        if (!stockage_arrivee_ranger_son(i, arrivee.fichiers[i].nom, &projet, nom))
        {
            renoncer(panne());
            return;
        }
        if (strcasecmp(nom, arrivee.fichiers[i].nom) != 0)
            colis_renommer(&projet, arrivee.fichiers[i].nom, nom);
    }
    if (!stockage_arrivee_ranger_projet(&projet, fichier))
    {
        renoncer(panne());
        return;
    }
    stockage_arrivee_finir();
    arrivee_finir(&arrivee, ARRIVEE_RANGEE, fichier);
}

static void suivant(void)
{
    int i = arrivee.fichier + 1;
    while (i < arrivee.nb && !pris[i])
        i++;
    if (i == arrivee.nb)
    {
        ranger();
        return;
    }
    relu = crc = 0;
    errno = 0;
    ouvert[0] = stockage_arrivee_ouvrir(i, &sons[0]);
    if (ouvert[0])
        arrivee_demander(&arrivee, i, horloge_tops64());
    else
        renoncer(panne());
}

static void arrivee_tache(void)
{
    const arrivee_fichier_t *f = &arrivee.fichiers[arrivee.fichier];
    if (arrivee_active(&arrivee) && arrivee.etat != ARRIVEE_PRETE && seq_joue())
        seq_arret();        // l'horloge du Mac a pu la relancer
    switch (arrivee.etat)
    {
        case ARRIVEE_PROPOSEE:
            arrivee_demander(&arrivee, 0, horloge_tops64());
            break;
        case ARRIVEE_PLEINE:
            if (arrivee.fichier && !stockage_arrivee_ecrire(&sons[0], fenetre, arrivee.n))
                renoncer(panne());
            else
                arrivee_suivante(&arrivee, horloge_tops64());
            break;
        case ARRIVEE_ENTIERE:
            if (!arrivee.fichier)
            {
                if (lire_projet())
                    suivant();
                else
                    renoncer(ARRIVEE_REFUSEE);
                break;
            }
            if (relu < f->octets)
            {
                const uint32_t reste = f->octets - relu, n = reste < ARRIVEE_FENETRE ? reste : ARRIVEE_FENETRE;
                if (!stockage_son_lire(&sons[0], relu, fenetre, n))
                {
                    renoncer(ARRIVEE_CARTE_RATE);
                    break;
                }
                crc = fson_crc(crc, fenetre, n);
                relu += n;
                break;
            }
            if (!verifier_son())
            {
                renoncer(ARRIVEE_REFUSEE);
                break;
            }
            stockage_son_fermer(&sons[0]);
            ouvert[0] = false;
            suivant();
            break;
        default:
            break;
    }
}

static void recevoir_tache(void)
{
    ecouter();
    arrivee_tache();
    parler();
    if (etat == ATELIER_ATTEND && reseau_etat() == WIFI_ECHEC)
    {
        etat = ATELIER_SANS_WIFI;
        arrivee_arreter(&arrivee);
    }
    if (arrivee_active(&arrivee))
    {
        etat = arrivee.etat == ARRIVEE_PRETE ? ATELIER_ATTEND : ATELIER_ARRIVE;
        return;
    }
    if (etat == ATELIER_ATTEND || etat == ATELIER_ARRIVE)
    {
        switch (arrivee.etat)
        {
            case ARRIVEE_FINIE:
                etat = arrivee.fin == ARRIVEE_RANGEE ? ATELIER_RANGE : arrivee.fin == ARRIVEE_REFUSEE ? ATELIER_ILLISIBLE
                       : arrivee.fin == ARRIVEE_CARTE_PLEINE ? ATELIER_PLEINE : ATELIER_CARTE;
                break;
            case ARRIVEE_PERSONNE: etat = ATELIER_ABSENT; break;
            case ARRIVEE_PERDUE: etat = ATELIER_PERDU; break;
            default: etat = ATELIER_RIEN; break;
        }
        // Il s'est tu, ou l'a arrêté : la carte est comme avant.
        if (ouvert[0])
            stockage_son_fermer(&sons[0]);
        ouvert[0] = false;
        stockage_arrivee_finir();
    }
    // Ce que l'Atelier doit entendre part encore un instant.
    if (!arrivee.adieux)
        tout_fermer();
}

void atelier_tache(void)
{
    if (etat == ATELIER_WIFI)
    {
        const int e = reseau_etat();
        if (e == WIFI_CONNECTE && reseau_ip())
            commencer();
        else if (e == WIFI_ECHEC || horloge_ms() - debut_ms > WIFI_AU_PLUS_MS)
            etat = ATELIER_SANS_WIFI;
        return;
    }
    if (recoit)
    {
        if (etat == ATELIER_ATTEND || etat == ATELIER_ARRIVE || arrivee.adieux)
            recevoir_tache();
        return;
    }
    if (etat != ATELIER_CHERCHE && etat != ATELIER_ENVOIE && !colis.adieux)
        return;
    ecouter();
    parler();
    if (colis_actif(&colis))
    {
        etat = colis.etat == COLIS_EN_COURS ? ATELIER_ENVOIE : ATELIER_CHERCHE;
        return;
    }
    if (colis.adieux)
        return;
    switch (colis.etat)
    {
        case COLIS_RECU: etat = ATELIER_RECU; break;
        case COLIS_REFUSE: etat = ATELIER_REFUSE; break;
        case COLIS_SANS_REPONSE: etat = ATELIER_ABSENT; break;
        case COLIS_PERDU: etat = ATELIER_PERDU; break;
        default: etat = ATELIER_RIEN; break;
    }
    tout_fermer();
}

void atelier_arreter(void)
{
    // Un morceau arrivait : ce qui en est sur la carte s'en va.
    const bool arrivait = recoit && etat == ATELIER_ARRIVE;
    etat = ATELIER_RIEN;
    colis_arreter(&colis);
    arrivee_arreter(&arrivee);
    if (arrivait)
    {
        if (ouvert[0])
            stockage_son_fermer(&sons[0]);
        ouvert[0] = false;
        stockage_arrivee_finir();
    }
    if (!colis.adieux && !arrivee.adieux)
        tout_fermer();
}

int atelier_etat(int *pour_cent)
{
    if (pour_cent)
        *pour_cent = etat == ATELIER_ENVOIE || etat == ATELIER_RECU ? colis_pour_cent(&colis)
                     : etat == ATELIER_ARRIVE || etat == ATELIER_RANGE ? arrivee_pour_cent(&arrivee) : 0;
    return etat;
}

bool atelier_occupe(void)
{
    return etat == ATELIER_WIFI || etat == ATELIER_CHERCHE || etat == ATELIER_ENVOIE || etat == ATELIER_ATTEND
           || etat == ATELIER_ARRIVE;
}

bool atelier_recoit(void)
{
    return recoit && etat != ATELIER_RIEN;
}

const char *atelier_nom(void)
{
    return arrivee.nom;
}

const char *atelier_range(char ou[FICHIER_MAX])
{
    if (ou)
        memcpy(ou, fichier, FICHIER_MAX);
    return projet.nom;
}
