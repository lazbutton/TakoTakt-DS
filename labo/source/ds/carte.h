// TakoTakt Lab : la carte (fiche L18).
//
// Le socle pose ce fichier avec ce que les pages appellent avant que L18 soit
// là ; L18 le remplit (labo/source/ds/carte.c pour la DS, labo/essais/
// faux_carte.c pour le Mac) et y ajoute ce qu'il lui faut. D'ici là : pas de
// carte, tout marche sauf enregistrer.
//
// Les sons du Lab sont dans takotakt/sons/<nom>.son (source/coeur/
// fichier_son.h, fiche L02), nommés comme un projet (projet_fichier_de). Les
// projets de TakoTakt DS, que le Lab ne fait que lire, à côté.

#ifndef CARTE_H
#define CARTE_H

#include "labo.h"

#define SONS_MAX 200            // ceux que la liste montre au plus

typedef struct
{
    char fichier[FICHIER_MAX];  // sans « .son »
    char nom[NOM_MAX];
    uint8_t forme;              // FORME_…
    uint8_t zones;              // d'un sample
    uint32_t poids;             // en octets
} fiche_son_t;

typedef struct
{
    char fichier[FICHIER_MAX];  // sans « .sds »
    char nom[NOM_MAX];
} fiche_projet_lab_t;

bool carte_init(void);          // au démarrage ; faux : pas de carte
bool carte_prete(void);
bool carte_regarder(void);      // LOOK AGAIN : une carte est-elle là maintenant ?
int carte_lister(fiche_son_t *liste, int max);      // triés par nom
bool carte_existe(const char *fichier);
// Le son en cours dans le fichier de son nom ; « fichier » reçoit son nom.
bool carte_enregistrer(const son_t *s, char fichier[FICHIER_MAX]);
bool carte_charger(const char *fichier, son_t *s);
bool carte_supprimer(const char *fichier);
bool carte_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX]);
// Les projets de TakoTakt DS : la liste, puis un projet relu (projet_relire)
// sans rien y écrire.
int carte_projets(fiche_projet_lab_t *liste, int max);
bool carte_projet(const char *fichier, projet_t *p);

#endif
