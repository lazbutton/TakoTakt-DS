// TakoTakt DS : jouer à plusieurs DS, sans box.
//
// Le sans-fil local des jeux à plusieurs (dswifi) : une DS mène (le chef),
// jusqu'à 15 la rejoignent (les membres). Le chef envoie à tous une trame
// toutes les 20 ms, et aussitôt à chaque départ, arrêt ou tempo changé (un
// membre l'apprend avant d'avoir à le jouer : le chef décide 62 ms en
// avance, comme avec une session MIDI ; un départ ou un arrêt, qui ne
// s'annonce pas d'avance, repart encore trois fois en 12 ms) : l'heure de son
// envoi, son tempo, son repère (une impulsion et l'heure où il l'entend), sa
// progression d'accords (celle de la scène qu'il vient de décider, et l'impulsion où elle commence) et sa tonalité, et
// l'aller-retour qu'il a mesuré pour chaque membre. Chaque membre répond à chaque trame : son nom, son
// état, son écart au chef et ses demandes de départ ou d'arrêt (le chef les
// fait, pour tous).
//
// Les heures sont en tops du bus de chaque DS (HORLOGE_BUS par seconde). Un
// membre apprend l'écart entre l'horloge du chef et la sienne, échange par
// échange (comme NTP) : le chef dit, dans chaque trame, l'aller-retour qu'a
// pris le dernier échange avec chaque membre (une trame et sa réponse) ; le
// membre y retrouve l'arrivée de cette trame : son heure moins celle de
// l'envoi, moins la moitié de cet aller-retour. Dans chaque lot de ENS_LOT
// trames, les échanges possibles les plus rapides font un point (la moyenne
// du milieu de leurs écarts) ; une droite passe par les 16 derniers (les
// deux quartz ne vont pas tout à fait à la même vitesse), sa pente ramenée
// vers zéro selon le bruit des points. Sans échange connu, l'arrivée la
// moins retardée en tient lieu. Le repère du chef,
// converti à l'heure du membre puis à la trame de son flux du son, va au
// séquenceur (seq_suivre) ; ses accords (seq_accords_du_chef) et sa tonalité remplacent ceux du
// projet du membre (sa progression A), et son tempo le sien.
//
// Deux façons de passer : le sans-fil local (sans box), où la réponse d'un
// membre part d'elle-même dès que la trame du chef arrive ; ou par la box
// (« par_box » : des paquets UDP sur le réseau Wi-Fi, ce qui permet à un
// émulateur de suivre une vraie DS), où le membre répond quand sa boucle a
// lu la trame. Sa réponse dit alors à quelle trame elle répond et combien de
// temps elle l'a gardée : l'aller-retour n'en compte que le trajet.
//
// Le miroir (par la box seulement) : un membre qui rejoue tout ce que fait
// le chef et montre son écran (un téléphone qui double la DS). Le chef écrit
// pour ses miroirs un flot d'enregistrements, numérotés à l'octet :
// - l'état, par morceaux de MIR_MORCEAU octets, chaque morceau quand il
//   change : son projet (ses nuages, ses seconds samples et ceux de ses fûts
//   compris : un miroir qui ne sait pas les calculer joue d'un trait, comme
//   il ouvrirait le projet), le son de chaque piste tel que son synthé le joue
//   (le filtre en XY et l'écho tenus compris), l'état du Live que montre son
//   écran (seq_miroir_etat) et la vue de son écran (ENS_VUE octets, que
//   l'interface écrit et lit : la page, la piste, la scène…) ;
// - ses décisions (seq_miroir_t), datées de son heure quand il les a prises
//   en avance (62 ms : le miroir les joue à la même heure que lui).
// Chaque paquet du chef porte une suite d'enregistrements entiers et la place
// du premier dans le flot : tout ce que le miroir n'a pas dit avoir reçu, si
// cela tient dans un paquet (un paquet perdu, ou dépassé par le suivant, est
// refait par le suivant), sinon la suite. Le miroir les prend dans l'ordre
// (un trou : il attend), et dit dans chacune de ses réponses jusqu'où il a
// reçu le flot ; sans nouvelles de lui à temps (une fois et demie
// l'aller-retour), le chef reprend de là. Un miroir qui arrive, ou que le
// flot a trop distancé, reçoit l'état entier : un saut (il oublie tout ce qui
// attendait et reprend là). Un paquet de saut d'avant le dernier, retardé,
// ne se refait pas ; une demande de l'état entier d'avant le dernier saut,
// arrivée après lui, non plus.
// Le chef envoie aussitôt une décision prise sur le moment (une note jouée à
// la main, un arrêt) et un état changé ; les autres partent par lots, toutes
// les MIR_LOT_MS au plus.
// Un miroir dans un émulateur (Delta, sur un téléphone) ne tient pas l'heure
// d'une console : quand le téléphone calcule une image trop tard, la console
// émulée s'arrête un moment, et l'heure du chef recule d'un coup chez lui.
// Il la suit sans l'oublier (jusqu'à MIR_RECALER_MS), et ce qui attendait
// d'être joué recule d'autant (seq_miroir_reculer).
// Un miroir sourd (la box : un téléphone Android qui montre et enregistre ce
// que joue le chef, sans son) le dit dans ses réponses : le chef qui se tait
// tant qu'un miroir le suit (Son ici éteint) ne le compte pas.
//
// Ce module ne connaît pas la radio : reseau.c lui passe les trames reçues,
// avec l'heure de leur arrivée, et envoie celles qu'il rend.

#ifndef ENSEMBLE_H
#define ENSEMBLE_H

#include "projet.h"
#include "sequenceur.h"

#define ENS_MEMBRES_MAX 15
#define ENS_TAILLE_CHEF 240     // octets d'une trame du chef, au plus
#define ENS_TAILLE_MEMBRE 40    // octets d'une réponse, au plus
#define ENS_REPONSE_MIN 30      // ceux d'une réponse d'avant le miroir
#define ENS_NOM 16              // octets d'un nom dans une réponse (UTF-8)
#define ENS_LOT 25              // trames par point de l'écart (0,5 s)
#define ENS_POINTS 16           // points de la droite de l'écart (8 s)
#define ENS_ENVOI_MS 20         // une trame du chef toutes les 20 ms
#define ENS_REPRISES 3          // après un départ ou un arrêt, encore trois trames,
#define ENS_REPRISE_MS 4        // toutes les 4 ms
#define ENS_MUET_MS 1000        // un chef muet depuis une seconde

// L'état d'un membre, dans sa réponse.
#define ENS_CALE 1              // il connaît l'heure du chef
#define ENS_JOUE 2              // il joue

// Le miroir
#define ENS_VUE 640             // octets de la vue de l'écran du chef (448, puis les zones des lots : ui_ids.h)
#define MIR_MORCEAU 64          // octets d'un morceau de l'état
#define MIR_M_PROJET ((int)((sizeof(projet_t) + MIR_MORCEAU - 1) / MIR_MORCEAU))
#define MIR_M_PATCHS ((NB_PISTES * NB_PARAMS + MIR_MORCEAU - 1) / MIR_MORCEAU)
#define MIR_M_SEQ 1
#define MIR_M_VUE (ENS_VUE / MIR_MORCEAU)
// Les morceaux : le projet, puis les sons, l'état du Live, la vue.
#define MIR_D_PATCHS MIR_M_PROJET
#define MIR_D_SEQ (MIR_D_PATCHS + MIR_M_PATCHS)
#define MIR_D_VUE (MIR_D_SEQ + MIR_M_SEQ)
#define MIR_MORCEAUX (MIR_D_VUE + MIR_M_VUE)
#define MIR_ETAT (MIR_MORCEAUX * MIR_MORCEAU)
// L'état entier (MIR_MORCEAUX enregistrements de 2 + MIR_MORCEAU octets) y
// tient plus de quatre fois : un miroir qui le reçoit n'est pas distancé
// avant de l'avoir. (16 384 jusqu'à la version 2 du miroir ; le projet de la
// version 9 a grossi l'état d'un quart.)
#define MIR_FLOT 32768          // octets du flot que le chef garde (puissance de 2)
#define MIR_ENTETE 12           // octets de l'en-tête d'un paquet du miroir
#define MIR_DONNEES 990         // octets d'enregistrements dans un paquet, au plus
#define MIR_PAQUET (MIR_ENTETE + MIR_DONNEES)
#define MIR_LOT_MS 10           // les décisions datées partent par lots, au plus tous les tant
#define MIR_ETAT_MS 20          // l'état se compare à chaque vue écrite (une image), sinon tous les tant
#define MIR_VIEUX_MS 250        // une demande de l'état entier d'un autre flot, après un saut fait : attendue tant
#define MIR_RECALER_MS 250      // l'heure du chef reculée d'un coup jusque-là : le miroir la suit sans l'oublier

// La trame du flux du son où tombe une heure, et l'inverse (la plateforme).
typedef struct
{
    uint64_t (*tops_de_trame)(uint32_t trame);
    bool (*trame_de_tops)(uint64_t tops, uint32_t *trame);
} ens_horloge_t;

typedef struct
{
    bool present;           // associé au chef
    bool repond;            // une réponse reçue depuis son arrivée
    uint16_t id;
    char nom[NOM_MAX];
    uint8_t etat;           // ENS_CALE, ENS_JOUE
    bool par_scene;         // il joue les accords de chaque scène ; une version d'avant garderait ceux d'une autre
    int16_t ecart_us;       // son écart au chef, dans sa dernière réponse
    uint8_t demande;        // sa dernière demande vue
    uint32_t aller_retour;  // en tops : le plus court du lot d'avant (0 : pas encore)
    uint32_t ar_lot;        // le plus court du lot en cours
    uint8_t ar_n;
    uint64_t vu;            // l'heure de sa dernière réponse
    bool echange;           // le dernier échange : la trame (son numéro) et son aller-retour
    uint8_t echange_num;
    uint32_t echange_ar;
    // Le miroir
    bool miroir;            // il veut être un miroir (sa réponse le dit)
    bool sourd;             // un miroir qui ne joue pas de son (la box)
    bool recaler;           // il lui faut l'état entier (au prochain ens_miroir_etat)
    bool saut;              // ses paquets disent un saut, jusqu'à ce qu'il l'ait
    uint32_t saut_o;        // la place du saut dans le flot
    uint32_t recu;          // le flot qu'il a reçu, d'après lui
    uint32_t envoye;        // la suite à lui envoyer
    uint64_t t_paquet;      // l'heure de son dernier paquet (0 : aucun)
    uint64_t t_progres;     // la dernière fois que son reçu a avancé (ou qu'on lui a repris le flot)
    uint64_t t_saut;        // l'heure où sa réponse a dit son dernier saut fait (0 : aucun)
} ens_membre_t;

typedef struct
{
    // Le chef
    uint16_t id;            // le flot (un autre chef, ou ce chef reparti : un autre)
    uint8_t flot[MIR_FLOT];
    uint32_t ecrit;         // octets écrits dans le flot
    uint32_t urgent;        // la fin du dernier enregistrement à envoyer tout de suite
    uint8_t dit[MIR_ETAT];  // l'état tel que le flot l'a dit
    bool dit_tout;          // le flot a dit l'état entier (sinon : tout est à dire)
    uint32_t vue_dite;      // la dernière vue comparée (ens_t.vue_n)
    uint64_t t_etat;        // l'heure de la dernière comparaison
    uint32_t paquets;       // envoyés
    uint32_t etats;         // les états entiers dits
    // Le membre
    bool voulu;             // ce membre est un miroir
    bool sourd;             // et ne joue pas de son (la box) : ses réponses le disent
    bool a_recaler;         // il attend un saut
    bool pret;              // tout l'état reçu depuis le saut
    uint16_t id_recu;
    uint32_t saut_o;        // le dernier saut fait
    uint32_t recu;          // le flot reçu, sans trou
    uint8_t etat[MIR_ETAT];
    uint8_t vus[(MIR_MORCEAUX + 7) / 8];    // les morceaux reçus depuis le saut
    uint32_t recus, sauts;  // paquets reçus, sauts faits
    uint32_t tard;          // décisions datées pas faites à leur heure (une note : oubliée ; le reste : aussitôt)
    uint32_t recalages;     // l'heure du chef reculée d'un coup (un émulateur arrêté), suivie
    uint32_t vues;          // compte les vues reçues (l'interface voit ainsi une nouvelle)
    bool virtuel;           // les essais : un miroir qui ne joue rien (le protocole seul)
} ens_miroir_t;

typedef struct
{
    int role;               // ENS_SEUL, ENS_CHEF, ENS_MEMBRE
    bool par_box;           // par la box (UDP) plutôt que par le sans-fil local
    projet_t *p;
    ens_horloge_t h;
    char nom[NOM_MAX];      // le nom de cette DS
    uint16_t id;

    // Le chef
    uint8_t numero;
    uint64_t t_envoi;       // l'heure de la dernière trame envoyée
    bool envoye;
    bool envoye_joue;       // ce qu'elle disait du transport et du tempo
    uint8_t envoye_departs;
    uint16_t envoye_tempo;
    uint8_t envoye_progression;     // et des accords : ceux d'une scène qui a les siens, et depuis quand
    uint32_t envoye_scene;
    uint8_t reprises;       // après un départ ou un arrêt : trames encore à envoyer vite
    struct
    {
        uint8_t numero;
        uint64_t t;
    } envois[16];           // par la box : l'heure d'envoi des dernières trames
    ens_membre_t membres[ENS_MEMBRES_MAX + 1];  // par numéro d'association, 1 à 15
    uint32_t demandes;      // demandes de départ ou d'arrêt faites

    // Le membre
    char chef[NOM_MAX];     // le nom du chef (celui de son annonce)
    uint64_t t_vu;          // l'arrivée de la dernière trame du chef (0 : aucune)
    uint64_t envoi_vu;      // l'heure d'envoi de la plus récente, chez lui
    uint32_t recues;
    uint8_t nb_chef;        // les DS de l'ensemble, chef compris, d'après lui
    bool chef_joue;
    int64_t lot_min;        // la trame la moins retardée du lot en cours
    uint64_t lot_t;
    int lot_n;
    struct
    {
        int64_t ecart;      // l'écart qu'il donne
        uint64_t t;
        uint32_t ar;        // son aller-retour
    } echanges[ENS_LOT];    // les échanges du lot en cours
    int nb_echanges;
    struct
    {
        uint8_t numero;
        bool attend;        // son aller-retour pas encore reçu
        int64_t d;          // l'heure d'arrivée moins celle de l'envoi
        uint64_t t;
    } arrivees[16];         // les dernières trames du chef, par numéro
    struct
    {
        int64_t t, d;
        int64_t bruit;      // la variance de son écart, en tops²
    } points[ENS_POINTS];
    int nb_points;
    int64_t decalage, t_ref;    // l'heure du membre moins celle du chef, à t_ref
    double pente;
    bool cale;
    uint32_t aller_retour;  // le sien, mesuré par le chef (tops, 0 : pas encore)
    uint8_t demande;
    bool voulu;
    uint8_t numero_recu;
    uint32_t accords_changes;   // fois où les accords du chef ont remplacé ceux du projet

    // Le miroir (par la box)
    uint8_t vue[ENS_VUE];       // le chef : la vue de son écran (l'interface l'écrit à chaque image)
    uint32_t vue_n;             // et la compte : l'état se compare alors
    ens_miroir_t mir;
} ens_t;

void ens_init(ens_t *e, projet_t *p, const ens_horloge_t *h, const char *nom, uint16_t id);
void ens_mener(ens_t *e, bool par_box);
void ens_rejoindre(ens_t *e, const char *chef, bool par_box);
void ens_quitter(ens_t *e);     // la DS redevient seule (elle garde sa lecture)

// Le chef. Une trame à envoyer maintenant (t) ? La trame : sa longueur.
bool ens_a_envoyer(const ens_t *e, uint64_t t);
int ens_trame_chef(ens_t *e, uint64_t t, uint8_t buf[ENS_TAILLE_CHEF]);
// La même, d'un repère donné (celui du séquenceur pour ens_trame_chef ; un
// chef simulé dans les essais).
int ens_trame_repere(ens_t *e, uint64_t t, const seq_repere_t *r, uint8_t buf[ENS_TAILLE_CHEF]);
// Une réponse d'un membre (aid : son numéro d'association), arrivée à t.
void ens_recevoir_membre(ens_t *e, int aid, const uint8_t *buf, int len, uint64_t t);
// Les membres associés, d'après la radio (bit 1 à 15).
void ens_associes(ens_t *e, uint16_t masque);
int ens_nb_membres(const ens_t *e);
// Le nom d'un membre d'avant les progressions (il compte ceux d'une scène depuis le début du morceau) ; NULL : aucun.
const char *ens_sans_progressions(const ens_t *e);

// Le membre. Une trame du chef arrivée à t ; la réponse à préparer.
void ens_recevoir_chef(ens_t *e, const uint8_t *buf, int len, uint64_t t);
int ens_trame_membre(ens_t *e, uint8_t buf[ENS_TAILLE_MEMBRE]);
// Par la box : la réponse, partie « attente » tops après l'arrivée de la
// trame du chef à laquelle elle répond.
int ens_trame_membre_a(ens_t *e, uint8_t buf[ENS_TAILLE_MEMBRE], uint64_t attente);
void ens_demander(ens_t *e, bool joue);     // demander au chef de lancer ou d'arrêter
bool ens_chef_muet(const ens_t *e, uint64_t t);
int64_t ens_decalage(const ens_t *e, uint64_t t);  // l'heure du membre moins celle du chef, à t

// Le miroir. Le chef : ses miroirs ; une décision (seq_miroir_lire) ; son
// état (patchs : le son de chaque piste tel que le synthé le joue, NB_PISTES
// × NB_PARAMS octets ; seq : seq_miroir_etat ; le projet et e->vue), à
// chaque tour de boucle (il ne se compare qu'après une image de
// l'interface, e->vue_n, ou toutes les MIR_ETAT_MS) ; le paquet à envoyer
// maintenant au membre aid (sa longueur, 0 : rien).
int ens_nb_miroirs(const ens_t *e);
int ens_nb_miroirs_sonores(const ens_t *e);     // sans les sourds (la box)
void ens_miroir_decision(ens_t *e, const seq_miroir_t *m);
void ens_miroir_etat(ens_t *e, uint64_t t, const uint8_t *patchs, const uint8_t *seq);
int ens_miroir_paquet(ens_t *e, int aid, uint64_t t, uint8_t buf[MIR_PAQUET]);
// Des décisions perdues avant le flot (seq_miroir_perdues) : à chaque miroir
// l'état entier.
void ens_miroir_perte(ens_t *e);
// Le membre : rejoindre en miroir (par la box) ; un paquet du chef arrivé à
// t, rend vrai s'il faut répondre (dire ce qu'il a reçu) ; la vue reçue
// (NULL avant).
void ens_rejoindre_miroir(ens_t *e, const char *chef);
bool ens_miroir_recevoir(ens_t *e, const uint8_t *buf, int len, uint64_t t);
const uint8_t *ens_miroir_vue(const ens_t *e);
bool ens_est_miroir(const ens_t *e);

// Des tops en microsecondes (pour l'écran).
static inline uint32_t ens_us(uint64_t tops)
{
    return (uint32_t)(tops * 1000000u / HORLOGE_BUS);
}

#endif
