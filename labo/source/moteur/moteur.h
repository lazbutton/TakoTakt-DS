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
// sample, la phrase, le nuage de GRAIN.

#ifndef MOTEUR_H
#define MOTEUR_H

#include "labo.h"

// Une fois, avant tout : le synthé, un seul instrument. (Les textes des
// réglages du synthé lisent ses tables : rien ne s'écrit avant.)
void labo_init(void);
// Les voix que le direct se permet, au plus : ce qui tient dans le processeur,
// mesuré (15 voix de pile sans effet : 82 % ; 9 avec tout PUSH allumé : 85 %).
// La limite est posée avec le son, avant la note : le garde-fou, lui, n'arrive
// qu'après un décrochage. Il ôte encore des voix si un son plus lourd que la
// mesure le demande, et n'en rend jamais au-delà. Le rendu les a toutes.
#define VOIX_DIRECT 15
int labo_voix_direct(const son_t *s);       // pour ce son, d'après ses modules allumés
// Une machine qui a du processeur de reste (l'app iPhone le dit une fois, après
// labo_init, qui remet la DS) : le direct a toutes les voix du rendu, quoi qui
// soit allumé ; les oscillateurs se calculent finement et une prise se lit
// finement (le processeur au maximum du cœur), en direct comme au rendu : un
// sample reste le son qu'on a réglé ; un rendu avance aussi vite que la machine
// le peut, et un sample peut peser tout ce que permettent les réglages d'EXPORT
// (rendu_poids_max, rendu_sample.h) ; un son neuf y part à RATE 32 k (son_init).
void labo_puissance(bool forte);
bool labo_est_forte(void);
// Chaque demi-seconde, de ds/audio.c (synthe_garde_fou, sous cette limite), avec
// ce que prend chacun, en %. Le son se remplit avant chaque zone de dessin : ce que
// prend l'écran lui est libre. Une page qui se redessine ralentit, elle n'ôte pas de
// voix (mesuré : sinon, régler une case en jouant le ramenait à 4).
void labo_garde_fou(int libre, int ecran, int son, bool decroche);

// Le son que joue le moteur. C'est le modèle qui les appelle (son_charger,
// son_regler) ; qui veut faire entendre un autre son sans toucher au son en
// cours (X tenu : le son de départ) appelle labo_son, puis labo_son(son()).
// Sous des notes tenues, labo_son passe d'un son à l'autre par un fondu de 8 ms,
// sans clic, et leur donne les voix du nouveau.
void labo_son(const son_t *s);              // tout un son
void labo_regler(const son_t *s, int id);   // un réglage de ce son vient de changer

// Jouer. Une note déjà tenue repart.
void labo_note_on(int note, int velocite);
void labo_note_off(int note);
void labo_relacher(void);                   // toutes les notes passent en relâche
void labo_silence(void);                    // tout se tait tout de suite

// La source quand c'est une prise : qui la cuit (L20, modele/prise_cuite.c)
// pose ici sa fonction. Le moteur l'appelle quand un son à prise arrive (id :
// R_AUCUN) et quand un réglage de REC change ; à elle de donner le sample
// (labo_sample). NULL : personne, la prise ne s'entend pas encore.
extern void (*labo_cuire)(const son_t *s, int id);
#if defined(__has_include)
#if __has_include("coeur/sample.h")
#include "coeur/sample.h"
// Un sample à la place des oscillateurs (synthe_sample du cœur, fiche L01) ;
// NULL : les oscillateurs reviennent. Les échantillons restent à qui les donne.
bool labo_sample(const sample_t *sample);
#endif
#endif
// TONE › LEVEL Auto : le gain que le rendu a mesuré, sur 4096 (4096 : tel quel).
void labo_gain_auto(int gain);

// Le Lab se tait (le micro ouvert, le rendu en sample) : les blocs sortent du
// silence, rien n'est calculé ; au retour, le son repart du silence.
void labo_muet(bool muet);
bool labo_est_muet(void);

// Le clic du métronome : un tic de 16 ms ajouté à la sortie (plus aigu : le premier
// temps), après l'écoute et le niveau de l'écran, même quand le Lab se tait (le
// décompte d'une prise au clic, le micro ouvert). Rien pendant un rendu en sample.
// Pour qui joue des a_jouer_t (modele/motif.h) : JOUER_CLIC et JOUER_CLIC_FORT.
void labo_clic(bool fort);

// Le calcul : un bloc (BLOC trames stéréo entrelacées), ou ce que demande le
// flux du son (labo_rendre découpe en blocs et garde le reste).
void labo_bloc(int16_t *sortie);
void labo_rendre(int16_t *sortie, int trames);
uint32_t labo_trames_sorties(void);         // les trames données au flux
uint32_t labo_blocs(void);                  // les blocs calculés depuis le démarrage

// Le rendu en sample (moteur/rendu_sample.c, et lui seul) : le même calcul,
// hors du direct. Il prend le synthé et les effets jusqu'à les rendre ; d'ici
// là le flux sort du silence, et labo_son, labo_regler, les notes et
// labo_silence ne font rien : à la fin, le direct reprend le son en cours.
void labo_rendu_prendre(const son_t *s);
void labo_rendu_rendre(void);
// Une note, tout au silence et chaque réglage déjà arrivé, pour une boucle de
// « blocs » blocs (0 : celle du son) : MOTION et CHORUS y font des tours
// entiers. Deux fois la même note : les mêmes blocs, à l'octet.
void labo_rendu_note(const son_t *s, int blocs, int note, int velocite);
// La tête finie : dès le prochain bloc, tout ce qui tourne dans le synthé se
// referme en « blocs » blocs (synthe_boucle).
void labo_rendu_fermer(int blocs);
void labo_rendu_bloc(int16_t *bloc);
// Les trames après lesquelles les effets de ce son ont oublié ce qui précède.
uint32_t labo_rendu_memoire(const son_t *s);

// Pour l'écran. Le niveau : la crête de ce qui sort (0 à 32767), depuis la
// dernière lecture. L'écoute : les ECOUTE_TRAMES dernières trames sorties,
// gauche et droite alternées, dans un anneau ; « fin » reçoit la place de la
// prochaine trame écrite (la plus ancienne), de 0 à ECOUTE_TRAMES − 1.
#define ECOUTE_TRAMES 1024
int labo_niveau(void);
const int16_t *labo_ecoute(int *fin);
int labo_voix(void);                        // les voix qui sonnent

#endif
