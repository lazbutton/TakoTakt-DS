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
//
// Dans l'autre sens (arrivee_t, plus bas), la DS vient prendre aussi : elle dit
// qu'elle attend un morceau, l'Atelier propose le sien, et elle en demande les
// octets, une fenêtre à la fois.

#ifndef COLIS_H
#define COLIS_H

#include "projet.h"

#ifndef PORT_COLIS
#define PORT_COLIS 5009         // celui où l'Atelier écoute ; la DS y répond aussi
#endif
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
    const projet_t *projet;     // prêté : celui qui offre le garde tel qu'il était au départ, jusqu'à la fin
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

// Les sons que nomme un projet, chacun une fois (des pistes, seconds, des fûts ;
// Aurora et aurora n'en font qu'un, comme sur la carte) : combien.
int colis_sons(const projet_t *p, char noms[COLIS_SONS_MAX][FICHIER_MAX]);

// Ce projet nomme-t-il ce fichier ? Un son qui s'y ajoute sous un autre nom que le
// sien n'en prend pas un qu'il donne déjà : ses pistes joueraient l'un pour l'autre,
// que cet autre soit du même envoi, ou qu'on ne l'ait pas.
bool colis_nomme(const projet_t *p, const char *fichier);
// Un son du projet change de nom, partout où il le nomme. « apres » : un nom qu'il
// ne donnait pas.
void colis_renommer(projet_t *p, const char *avant, const char *apres);

// Offrir ce projet (prêté, tel que l'a laissé projet_a_ecrire : il ne bouge plus jusqu'à la fin de l'envoi ; « fichier » : son nom sur la carte ; "" : celui
// qu'il prendrait) et ces sons, à partir de t (en tops du bus, comme tout ce module).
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

// ---- Dans l'autre sens : un projet et ses sons viennent de l'Atelier.
//
// La DS ne le fait que si son utilisateur l'a demandé. Elle dit alors qu'elle
// attend (toutes les COLIS_OFFRE_MS, à l'adresse du Mac et à tout le réseau),
// avec un jeton tiré pour cette fois ; l'Atelier lui propose un morceau, sous ce
// jeton ; elle en demande les fichiers, comme l'Atelier demande les siens. Elle
// décide de tout : ce qu'elle prend, dans quel ordre, et quand. Une fenêtre
// pleine s'écrit avant que la suivante ne se demande : rien n'arrive pendant
// qu'elle est à la carte. À la fin, elle dit comment cela s'est passé.
//
// Rien de ce qui vient du réseau n'est cru : ni une taille, ni un nom, ni une
// place. Ce module borne tout ; ranger est à vers_atelier.c et stockage.c.

#define ARRIVEE_PATIENCE_MS 300000      // on attend l'Atelier : le temps d'y aller
#define ARRIVEE_FENETRE (COLIS_FENETRE * COLIS_MORCEAU)

typedef struct
{
    char nom[FICHIER_MAX];      // sans extension ; projet_fichier_valide
    uint32_t octets;
    uint32_t crc;               // fson_crc du fichier entier
    uint32_t empreinte;         // d'un son : fson_empreinte ; la carte a peut-être déjà le même
} arrivee_fichier_t;

enum
{
    ARRIVEE_RIEN,
    ARRIVEE_PRETE,      // la DS attend qu'un Atelier propose
    ARRIVEE_PROPOSEE,   // il a proposé : à arrivee_demander de commencer
    ARRIVEE_EN_COURS,   // une fenêtre arrive
    ARRIVEE_PLEINE,     // elle est là : à écrire, puis arrivee_suivante
    ARRIVEE_ENTIERE,    // le fichier est fini : au suivant, ou arrivee_finir
    ARRIVEE_FINIE,      // dit à l'Atelier
    ARRIVEE_PERSONNE,   // aucun Atelier n'a proposé
    ARRIVEE_PERDUE,     // il s'est tu en route, ou l'a arrêté
};

// Ce que la DS en dit à la fin.
enum { ARRIVEE_RANGEE = 1, ARRIVEE_REFUSEE, ARRIVEE_CARTE_PLEINE, ARRIVEE_CARTE_RATE };

typedef struct
{
    int etat;                   // ARRIVEE_…
    uint32_t jeton;
    char console[NOM_MAX];
    char nom[NOM_MAX];          // celui du morceau, tel qu'il s'écrit
    int nb;                     // les fichiers proposés : le projet (0), puis ses sons
    arrivee_fichier_t fichiers[COLIS_FICHIERS_MAX];
    uint8_t *fenetre;           // prêtée, ARRIVEE_FENETRE octets
    int fichier;                // celui qui arrive
    uint32_t position, n;       // la fenêtre : où elle commence, ce qu'elle tient
    uint32_t manquent;          // ses morceaux qui ne sont pas là
    int demandes, dernier;      // de la dernière demande : combien, et le rang du dernier
    uint8_t ecart;              // les ms entre deux morceaux
    uint32_t acquis, total;
    uint64_t t_debut, t_dit, t_vu, t_mac;
    uint8_t adieux;             // ce qu'il reste à redire : « fini », ou « arrêté »
    uint8_t fin;                // ARRIVEE_RANGEE… ; 0 : arrêté
    char range[FICHIER_MAX];    // le nom du morceau sur la carte
} arrivee_t;

// Attendre un morceau, sous ce jeton (au hasard) ; « fenetre » est prêtée
// jusqu'à la fin.
void arrivee_attendre(arrivee_t *a, uint32_t jeton, const char *console, uint8_t *fenetre, uint64_t t);
// Le prochain paquet à envoyer à t : sa longueur, 0 s'il n'y en a pas maintenant.
int arrivee_paquet(arrivee_t *a, uint64_t t, uint8_t buf[COLIS_PAQUET]);
// Un paquet arrivé à t ; vrai s'il vient d'un Atelier qui parle à cette DS.
bool arrivee_recevoir(arrivee_t *a, const uint8_t *buf, int len, uint64_t t);
// Demander ce fichier, du début (PROPOSEE ou ENTIERE) ; un fichier qu'on laisse
// ne compte plus dans l'avancement.
void arrivee_demander(arrivee_t *a, int fichier, uint64_t t);
void arrivee_laisser(arrivee_t *a, int fichier);
// La fenêtre pleine est écrite : la suivante, ou ENTIERE.
void arrivee_suivante(arrivee_t *a, uint64_t t);
// C'est fini : l'Atelier apprend comment, et sous quel nom le morceau est rangé.
void arrivee_finir(arrivee_t *a, int fin, const char *range);
// L'utilisateur l'arrête, ou en a vu la fin.
void arrivee_arreter(arrivee_t *a);

static inline bool arrivee_active(const arrivee_t *a)
{
    return a->etat >= ARRIVEE_PRETE && a->etat <= ARRIVEE_ENTIERE;
}
// Personne n'a encore proposé : ce qu'elle dit va à tout le réseau.
static inline bool arrivee_a_tous(const arrivee_t *a)
{
    return a->etat == ARRIVEE_PRETE;
}
int arrivee_pour_cent(const arrivee_t *a);

#endif
