// TakoTakt Lab : le moteur. Le synthé de TakoTakt DS (la piste 0, en un seul
// instrument), puis ce que le Lab calcule en plus. Sans libnds : compilé aussi
// sur le Mac.
//
// Le son se calcule dans la boucle principale, bloc par bloc (BLOC trames
// stéréo, 16 bits), jamais dans une interruption. Les pages ne parlent pas au
// synthé : elles écrivent le son en cours (modele/son.h), qui prévient le
// moteur (labo_son, labo_regler).
//
// Les prises : ce que d'autres fichiers ajoutent au calcul, branché ici quand
// leur fichier est là, sans effet sinon (voir « Les prises » de moteur.c et de
// labo/LISEZMOI.md) : la pile et le mouvement, les effets, le lecteur de
// sample, la phrase.

#ifndef MOTEUR_H
#define MOTEUR_H

#include "labo.h"

void labo_init(void);                       // une fois, avant tout : le synthé, un seul instrument

// Le son que joue le moteur. C'est le modèle qui les appelle (son_charger,
// son_regler) ; qui veut faire entendre un autre son sans toucher au son en
// cours (X tenu : le son de départ) appelle labo_son, puis labo_son(son()).
void labo_son(const son_t *s);              // tout un son
void labo_regler(const son_t *s, int id);   // un réglage de ce son vient de changer

// Jouer. Une note déjà tenue repart.
void labo_note_on(int note, int velocite);
void labo_note_off(int note);
void labo_relacher(void);                   // toutes les notes passent en relâche
void labo_silence(void);                    // tout se tait tout de suite

// Le Lab se tait (le micro ouvert, le rendu en sample) : les blocs sortent du
// silence, rien n'est calculé ; au retour, le son repart du silence.
void labo_muet(bool muet);
bool labo_est_muet(void);

// Le calcul : un bloc (BLOC trames stéréo entrelacées), ou ce que demande le
// flux du son (labo_rendre découpe en blocs et garde le reste).
void labo_bloc(int16_t *sortie);
void labo_rendre(int16_t *sortie, int trames);
uint32_t labo_trames_sorties(void);         // les trames données au flux
uint32_t labo_blocs(void);                  // les blocs calculés depuis le démarrage

// Pour l'écran. Le niveau : la crête de ce qui sort (0 à 32767), depuis la
// dernière lecture. L'écoute : les ECOUTE_TRAMES dernières trames sorties,
// gauche et droite alternées, dans un anneau ; « fin » reçoit la place de la
// prochaine trame écrite (la plus ancienne), de 0 à ECOUTE_TRAMES − 1.
#define ECOUTE_TRAMES 1024
int labo_niveau(void);
const int16_t *labo_ecoute(int *fin);
int labo_voix(void);                        // les voix qui sonnent

#endif
