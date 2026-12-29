// TakoTakt DS : envoyer un projet, avec les sons du Lab qu'il nomme, à TakoTakt
// Atelier (l'app Mac), par le Wi-Fi.
//
// La DS dit ce qu'elle a, l'Atelier vient le prendre. Une offre nomme le projet
// et ses sons, avec leur taille ; elle part toutes les COLIS_OFFRE_MS, à
// l'adresse du Mac et à tout le réseau, jusqu'à ce qu'un Atelier demande. Il
// demande alors les morceaux des fichiers, COLIS_FENETRE à la fois ; ce qui
// s'est perdu, il le redemande : la DS ne compte aucune perte et ne garde rien à
// renvoyer. Quand il a tout, il le dit, et c'est fini.
//
// Ce module ne connaît ni la radio ni la carte : reseau.c lui passe les paquets
// reçus et envoie ceux qu'il rend ; les octets d'un son lui viennent de « lire ».
// L'autre bout est mac/app/src/principal/colis.ts. Les paquets, à l'octet près,
// sont dans colis.c.

#ifndef COLIS_H
#define COLIS_H

#include "projet.h"

#define PORT_COLIS 5009         // celui où l'Atelier écoute ; la DS y répond aussi
#define COLIS_MORCEAU 1024      // octets d'un fichier par paquet : deux secteurs de la carte
#define COLIS_ENTETE 16
#define COLIS_PAQUET (COLIS_ENTETE + COLIS_MORCEAU)
#define COLIS_FENETRE 32        // les morceaux d'une demande : un bit chacun
#define COLIS_SONS_MAX (NB_PISTES * 2 + NB_FUTS)
#define COLIS_FICHIERS_MAX (1 + COLIS_SONS_MAX)     // le projet, puis ses sons
#define COLIS_ECART_MS 5        // un morceau toutes les 5 ms en moyenne, si l'Atelier n'en dit pas autrement
#define COLIS_RAFALE 3          // au plus 3 d'affilée (après une attente)
#define COLIS_OFFRE_MS 400      // l'offre se répète
#define COLIS_SANS_REPONSE_MS 15000     // personne n'a rien demandé
#define COLIS_PERDU_MS 8000     // l'Atelier ne demande plus rien

enum
{
    COLIS_RIEN,
    COLIS_OFFERT,       // la DS cherche un Atelier
    COLIS_EN_COURS,     // il prend les morceaux
    COLIS_RECU,         // il a tout
    COLIS_REFUSE,       // il ne sait pas lire ce projet
    COLIS_SANS_REPONSE, // aucun Atelier n'a répondu
    COLIS_PERDU,        // il s'est tu en route
};

typedef struct
{
    char nom[FICHIER_MAX];      // sans « .sds » ni « .son »
    uint32_t octets;            // 0 : la carte ne l'a pas (l'Atelier le dira)
} colis_fichier_t;

// Les octets d'un son de l'offre (« son » : son rang, à partir de 0) ; faux s'ils
// ne se lisent pas : le morceau part vide.
typedef bool (*colis_lire_t)(void *ctx, int son, uint32_t position, void *octets, uint32_t n);

typedef struct
{
    int etat;                   // COLIS_…
    uint32_t numero;            // celui de l'envoi : l'Atelier ne prend pas deux fois le même
    char console[NOM_MAX];
    int nb;                     // les fichiers : le projet (0), puis ses sons
    colis_fichier_t fichiers[COLIS_FICHIERS_MAX];
    projet_t projet;            // tel qu'il était au départ : on peut continuer d'écrire
    colis_lire_t lire;
    void *ctx;

    uint64_t t_debut;           // l'heure de la première offre
    uint64_t t_offre;           // celle de la dernière
    uint64_t t_vu;              // celle de la dernière demande
    uint64_t t_cadence;
    // La dernière demande, et ce qu'il en reste à envoyer
    uint8_t d_fichier;
    uint8_t d_ecart;            // les ms entre deux morceaux : il les espace quand la radio en perd
    uint16_t d_morceau;
    uint32_t d_position, d_reste;
    uint32_t acquis, total;     // ce que l'Atelier a déjà, et ce qu'il veut en tout (pour l'écran)
    uint32_t morceaux;          // ceux qui sont partis, renvois compris
    uint8_t adieux;             // arrêté en route : l'Atelier l'apprend
} colis_t;

void colis_init(colis_t *c);

// Les sons que nomme un projet, chacun une fois (des pistes, seconds, des fûts) :
// combien.
int colis_sons(const projet_t *p, char noms[COLIS_SONS_MAX][FICHIER_MAX]);

// Un son du projet change de nom, partout où il le nomme.
void colis_renommer(projet_t *p, const char *avant, const char *apres);

// Offrir ce projet (« fichier » : son nom sur la carte ; "" : celui qu'il
// prendrait) et ces sons, à partir de t (en tops du bus, comme tout ce module).
void colis_offrir(colis_t *c, uint32_t numero, const char *console, const projet_t *p, const char *fichier,
                  const colis_fichier_t *sons, int nb, colis_lire_t lire, void *ctx, uint64_t t);
// Le prochain paquet à envoyer à t : sa longueur, 0 s'il n'y en a pas maintenant.
int colis_paquet(colis_t *c, uint64_t t, uint8_t buf[COLIS_PAQUET]);
// Une offre que personne n'a encore prise : elle va à tout le réseau.
bool colis_a_tous(const colis_t *c);
// Un paquet arrivé à t ; vrai s'il vient d'un Atelier qui répond à cet envoi.
bool colis_recevoir(colis_t *c, const uint8_t *buf, int len, uint64_t t);
// L'utilisateur l'arrête, ou en a vu la fin.
void colis_arreter(colis_t *c);

static inline bool colis_actif(const colis_t *c)
{
    return c->etat == COLIS_OFFERT || c->etat == COLIS_EN_COURS;
}

// Où il en est, de 0 à 100.
int colis_pour_cent(const colis_t *c);

#endif
