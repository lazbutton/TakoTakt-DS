// TakoTakt Lab : la carte (fiche L18).
//
// Les sons du Lab sont dans takotakt/sons/<nom>.son (source/coeur/
// fichier_son.h), nommés comme un projet (projet_fichier_de : « Aurora » dans
// aurora.son). Les projets de TakoTakt DS, que le Lab ne fait que lire, sont
// à côté. Sans carte, tout marche sauf enregistrer.
//
// Tout ceci est dans modele/carte_sons.c, sans libnds : le Mac des essais lit
// et écrit les mêmes fichiers que la DS. Seul carte_monter est à la machine
// (ds/carte.c pour la DS, essais/faux_carte.c pour le Mac).
//
// Ce que la recette d'un fichier du Lab garde en plus de celle du modèle
// (son_recette_ecrire) : d'où vient le son, à sa suite (FROM, planche
// Sound-Card).

#ifndef CARTE_H
#define CARTE_H

#include "coeur/fichier_son.h"
#include "coeur/sample.h"
#include "labo.h"

#define SONS_MAX 200            // ceux que la liste montre au plus

typedef struct
{
    char fichier[FICHIER_MAX];  // sans « .son »
    char nom[NOM_MAX];
    uint8_t forme;              // FORME_…
    uint8_t zones;              // d'un sample
    uint32_t poids;             // en octets
    char origine[NOM_MAX];      // FROM : le son dont il est parti, "" : on ne sait pas
    bool recette;               // fait par le Lab
    // Ce qui range le son dans la liste (fiche E26) : « ETIQ » et la date du fichier.
    uint8_t favori;             // 0, 1
    char etiquette[FSON_ETIQUETTE];     // "" : aucune
    uint32_t date;              // en secondes (plus grand : plus récent), 0 : on ne sait pas
} fiche_son_t;

// Ce que CARD et SAVE peuvent écrire du son en cours.
enum
{
    ECRIRE_PATCH,       // ses 68 réglages
    ECRIRE_PRISE,       // une prise telle quelle, avec son patch entier
    ECRIRE_SAMPLE,      // le sample rendu et son patch neutre
    ECRIRE_A_RENDRE,    // un son poussé dont le rendu n'est pas fini, ou n'est plus le sien (rendu_de)
};

typedef struct
{
    char fichier[FICHIER_MAX];  // sans « .sds »
    char nom[NOM_MAX];
} fiche_projet_lab_t;

// La machine : monte la carte et rend sa racine (« fat:/ »), NULL sans carte.
const char *carte_monter(void);

bool carte_init(void);          // au démarrage ; faux : pas de carte
bool carte_prete(void);
bool carte_regarder(void);      // LOOK AGAIN : une carte est-elle là maintenant ?
// Combien de fichiers carte_lister, carte_projets auraient à ouvrir : les noms
// seuls, sans rien ouvrir.
int carte_compter(void);
int carte_compter_projets(void);
int carte_lister(fiche_son_t *liste, int max);      // triés par nom
// Les favoris d'abord, puis par nom ou par date (le plus récent en tête).
void carte_trier(fiche_son_t *liste, int n, bool par_date);
// Le favori et l'étiquette d'un son, écrits dans son « ETIQ » : sur place s'il
// en a un, sinon en recopiant le fichier. « date » reçoit celle du fichier
// écrit (NULL : sans). Faux, et rien n'a changé : la carte, ou un fichier abîmé.
bool carte_marquer(const char *fichier, uint8_t favori, const char *etiquette, uint32_t *date);
bool carte_existe(const char *fichier);
// Un son de ce nom (sans tenir compte de la casse) est-il sur la carte ? Vrai :
// « fichier » est le sien ; faux : « fichier » est celui qu'un son neuf de ce
// nom prendrait (aurora, aurora_2…).
bool carte_cible(const char *nom, char fichier[FICHIER_MAX]);
int carte_ecriture(const son_t *s);             // ECRIRE_…
// Le sample que ce son écrirait (le rendu, la prise cuite), NULL pour un patch.
const sample_t *carte_sample(const son_t *s);
// Ce que TakoTakt DS chargera du fichier de ce son, en octets, avant de l'écrire (0 : un
// patch, ou un son à rendre) : le sample de carte_sample, et pour un CLOUD la nappe que
// joue la DS. « nappe » (ou NULL) reçoit la part de celle-ci, 0 s'il n'y en a pas : elle
// ne se fait que sur une machine forte, pour un CLOUD qu'on a choisi, d'une seule zone.
// Une nappe se rend pendant l'écriture, le Lab muet (`./carte nappe` des essais : le temps
// que cela prend sur le Mac ; pas mesuré sur l'iPhone).
uint32_t carte_poids(const son_t *s, uint32_t *nappe);
// Le tempo que dira le fichier (« TEMP ») ; faux, et des zéros : aucun. Celui de la prise
// (prise_tempo) ; pour une LOOP, celui de ses cases TEMPO et BARS dès qu'on les a réglées.
bool carte_tempo(const son_t *s, uint32_t *milli_bpm, uint16_t *temps);
// Le son en cours dans le fichier de son nom, à la place du son de ce nom s'il
// y en a un (à demander avant : carte_cible) ; « fichier » reçoit son nom.
// Faux, et rien n'a changé sur la carte : ECRIRE_A_RENDRE, ou la carte.
bool carte_enregistrer(const son_t *s, char fichier[FICHIER_MAX]);
// Le même, quand carte_cible vient de rendre « cible » pour ce nom : chercher un
// nom ouvre chaque fichier de la carte, une fois suffit.
bool carte_enregistrer_dans(const son_t *s, const char *cible);
// Rouvrir : « s » reçoit le son, sa recette ; une prise est reposée
// (prise_posee). Le son en cours n'est pas chargé : à l'appelant (son_charger).
bool carte_charger(const char *fichier, son_t *s);
// Le dernier refus de carte_charger : une prise plus longue que n'en tient cette
// machine (une minute de l'iPhone, sur la DS). Le fichier, lui, est bon.
bool carte_trop_longue(void);
bool carte_supprimer(const char *fichier);
// Faux : un autre son porte déjà ce nom, ou la carte.
bool carte_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX]);
// Le son à rouvrir au retour de TakoTakt DS (ui/tako.c), noté dans
// takotakt/reprise.lab : celui de la carte qui a ce nom, ou le son d'usine ; aucun
// des deux : rien n'est noté. Relu une fois, au démarrage du Lab, puis ôté ; faux,
// et « s » n'a pas changé : rien à rouvrir.
void carte_reprise_garder(const char *nom);
bool carte_reprise(son_t *s);
// Les projets de TakoTakt DS : la liste, puis un projet relu (projet_relire)
// sans rien y écrire.
int carte_projets(fiche_projet_lab_t *liste, int max);
bool carte_projet(const char *fichier, projet_t *p);

int carte_essai_recherches(void);       // les fichiers ouverts pour chercher un nom, depuis le départ

#endif
