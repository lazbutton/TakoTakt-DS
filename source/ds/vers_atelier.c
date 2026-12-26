// TakoTakt DS : le projet en cours, et les sons du Lab qu'il nomme, envoyés à
// TakoTakt Atelier par le Wi-Fi (Réglages › Projet › Mac).
//
// Le protocole est dans coeur/colis.c ; la prise UDP, dans le réseau de chaque
// machine (reseau.c, reseau_iphone.c, la fausse DS des essais). Ici, ce qui les
// relie : attendre le Wi-Fi, ouvrir les sons sur la carte, à qui écrire.

#include <string.h>

#include "plateforme.h"

#define WIFI_AU_PLUS_MS 25000   // chercher le réseau, s'y joindre, recevoir une adresse
#define PAR_TOUR 4              // paquets par tour de boucle : le son attend

static int etat;                // ATELIER_…
static colis_t colis;
static projet_t projet;         // en attendant le Wi-Fi
static char fichier[FICHIER_MAX];
static uint32_t mac;            // l'adresse du Mac de la config
static uint32_t pair;           // l'Atelier qui a répondu
static uint16_t pair_port;
static uint32_t debut_ms;
static son_ouvert_t sons[COLIS_SONS_MAX];
static bool ouvert[COLIS_SONS_MAX];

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
    reseau_colis_fermer();
}

void atelier_envoyer(const projet_t *p, const config_t *c)
{
    atelier_arreter();
    projet = *p;
    memcpy(fichier, c->fichier, sizeof(fichier));
    memcpy(&mac, c->ip, sizeof(mac));
    debut_ms = horloge_ms();
    etat = ATELIER_WIFI;
    const int e = reseau_etat();
    if (e != WIFI_CONNECTE && e != WIFI_CONNEXION && e != WIFI_RECHERCHE && !reseau_demarrer(c))
        etat = ATELIER_SANS_WIFI;
}

// Le Wi-Fi est là : l'offre part, chaque son ouvert sur la carte. Un fichier
// ouvert reste ouvert : en rouvrir un à chaque morceau ferait décrocher le son.
static void offrir(void)
{
    char noms[COLIS_SONS_MAX][FICHIER_MAX], console[NOM_MAX];
    colis_fichier_t f[COLIS_SONS_MAX];
    memset(f, 0, sizeof(f));
    const int nb = colis_sons(&projet, noms);
    for (int i = 0; i < nb; i++)
    {
        memcpy(f[i].nom, noms[i], FICHIER_MAX);
        ouvert[i] = stockage_pret() && stockage_son_ouvrir(noms[i], &sons[i]);
        f[i].octets = ouvert[i] ? sons[i].octets : 0;
    }
    memset(console, 0, sizeof(console));
    reseau_nom_console(console, sizeof(console));
    pair = 0;
    pair_port = 0;
    // Le numéro : l'heure du toucher, au top près.
    colis_offrir(&colis, (uint32_t)horloge_tops64() ^ reseau_ip(), console, &projet, fichier, f, nb, lire, NULL,
                 horloge_tops64());
    etat = ATELIER_CHERCHE;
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

void atelier_tache(void)
{
    if (etat == ATELIER_WIFI)
    {
        const int e = reseau_etat();
        if (e == WIFI_CONNECTE && reseau_ip())
        {
            if (reseau_colis_ouvrir())
                offrir();
            else
                etat = ATELIER_SANS_WIFI;
        }
        else if (e == WIFI_ECHEC || horloge_ms() - debut_ms > WIFI_AU_PLUS_MS)
        {
            etat = ATELIER_SANS_WIFI;
        }
        return;
    }
    if (etat != ATELIER_CHERCHE && etat != ATELIER_ENVOIE && !colis.adieux)
        return;
    static uint8_t b[COLIS_PAQUET];
    uint32_t ip;
    uint16_t port;
    for (int k = 0, n; k < 16 && (n = reseau_colis_lire(&ip, &port, b, sizeof(b))) > 0; k++)
    {
        // melonDS dit « 127.0.0.1 » du Mac où il tourne : une DS ne peut pas y
        // écrire, l'adresse de la config si.
        if ((ip & 255) == 127 && mac)
            ip = mac;
        // Le premier Atelier qui répond a l'envoi ; un autre du réseau l'aurait
        // en double, ses demandes en désordre.
        if ((!pair || (ip == pair && port == pair_port)) && colis_recevoir(&colis, b, n, horloge_tops64()))
        {
            pair = ip;
            pair_port = port;
        }
    }
    for (int k = 0, n; k < PAR_TOUR && (n = colis_paquet(&colis, horloge_tops64(), b)) > 0; k++)
        ecrire(b, n);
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
    etat = ATELIER_RIEN;
    colis_arreter(&colis);
    if (!colis.adieux)
        tout_fermer();
}

int atelier_etat(int *pour_cent)
{
    if (pour_cent)
        *pour_cent = etat == ATELIER_ENVOIE || etat == ATELIER_RECU ? colis_pour_cent(&colis) : 0;
    return etat;
}

bool atelier_occupe(void)
{
    return etat == ATELIER_WIFI || etat == ATELIER_CHERCHE || etat == ATELIER_ENVOIE;
}
