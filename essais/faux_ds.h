// Synthé DS, banc d'essai : ce que la fausse DS offre au banc.

#ifndef FAUX_DS_H
#define FAUX_DS_H

#include <stdbool.h>
#include <stdint.h>

#include "../source/coeur/ensemble.h"
#include "../source/coeur/envoi.h"
#include "../source/coeur/projet.h"

void faux_entrees(uint32_t touches, bool stylet, int x, int y);
const uint16_t *faux_vram(int ecran);
void faux_temps(uint32_t us);
extern int faux_listes;         // combien de fois la liste des projets a été lue
extern bool faux_liste_son;     // la dernière fois, le son pouvait reprendre la main entre deux fichiers
void faux_carte(bool presente);
int faux_carte_nb(void);
// Un .son de plus sur la carte (faux_carte les ôte) ; sa date : l'ordre où il
// arrive, puis celui où on le marque.
void faux_son(const char *fichier, const void *octets, uint32_t n);
// La coque de l'iPhone (plateforme.h) : absente au départ, comme sur la DS.
// Présente, elle prend les demandes : combien depuis faux_coque, la dernière
// (COQUE_…) et son fichier ("" : aucun).
void faux_coque(bool presente);
int faux_coque_demandes(int *quoi, const char **fichier);
void faux_reseau_init(void);
// Le Mac et son Atelier, à qui la DS envoie son projet (source/ds/vers_atelier.c) : personne, un Atelier qui prend tout
// (un paquet sur huit perdu), un qui le refuse, un qui se tait en route.
enum
{
    FAUX_ATELIER_ABSENT, FAUX_ATELIER_LA, FAUX_ATELIER_REFUSE, FAUX_ATELIER_SE_TAIT,
    FAUX_ATELIER_ENVOIE,        // dans l'autre sens : il en a un pour la DS qui attend (faux_atelier_a)
    FAUX_ATELIER_ENVOIE_ET_SE_TAIT,
};
void faux_atelier(int comment);
uint32_t faux_atelier_octets(void);     // ce qu'il a reçu, en tout
// Ce qu'il enverra : ce projet, et ce son (NULL : aucun). Ce que la DS lui en dit à la fin (ARRIVEE_…, 0 : rien, −1 : arrêté).
void faux_atelier_a(const projet_t *p, const char *son, const void *octets, uint32_t n);
int faux_atelier_fin(void);
extern int faux_carte_pleine;           // la carte refuse d'écrire un son qui arrive : ENOSPC, EIO ; 0 : non
const char *faux_atelier_projet(void);  // le nom du projet offert en dernier ("" : aucun)
void faux_mac_invite(const uint8_t ip[4], int port);   // le Mac invite la DS
void faux_membres(int n);           // l'ensemble : de faux membres (0 à 3) répondent au chef
void faux_chef_joue(bool joue);     // le faux chef que rejoint un membre lance ou arrête
const projet_t *faux_projet_chef(void);     // le projet du faux chef (ses accords)
void faux_miroir(bool oui);         // l'ensemble : le premier faux membre est un miroir
// Le faux chef d'un miroir : son projet et la vue de son écran.
void faux_chef_miroir(const projet_t *p, const uint8_t vue[ENS_VUE]);
void faux_chef_envoie(void);        // le faux chef envoie son projet (« Boucle de Laz ») à ce membre
void faux_membre_d_avant(int i);    // ce faux membre (0 à 2, −1 : aucun) a une version d'avant les progressions
void faux_chef_progression(const projet_t *p, int g);   // le faux chef d'un membre a ce projet, et joue sa progression g
void faux_membre_sourd(int i);      // ce faux membre (0 à 2, −1 : aucun) ne reçoit plus les morceaux
const envoi_t *faux_membre_envoi(int i);    // ce qu'a reçu un faux membre
int faux_notes_midi_tenues(void);
void faux_notes_midi_detail(void);
uint32_t faux_notes_envoyees(void);
// La mise à jour de l'app (l'iPhone ; absente au départ, comme sur la DS) :
// son état (MAJ_… de plateforme.h), et ce que l'interface a demandé.
void faux_maj(int etat, uint32_t version, uint32_t nouvelle);
void faux_maj_demandes(int *chercher, int *installer);
// L'autre jeu (autre_jeu.h) : cette machine sait-elle y passer (une DS, au départ ;
// pas l'iPhone), sa ROM est-elle sur la carte, et ce que donne sa lecture
// (AUTRE_…). Combien de fois on est parti ; le projet gardé pour le retour (NULL : aucun).
void faux_autre_jeu(bool ici, bool sur_la_carte, int lu);
int faux_autre_jeu_departs(void);
const projet_t *faux_reprise(void);

// PNG (essais/png.c) : une image 16 bits de la DS, agrandie « echelle » fois.
void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int echelle);

#endif
