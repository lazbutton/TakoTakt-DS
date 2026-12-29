// TakoTakt DS : ce qui touche au matériel (horloge, son, carte SD, Wi-Fi, et
// la mise à jour de l'app sur l'iPhone).

#ifndef PLATEFORME_H
#define PLATEFORME_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#include <strings.h>

#include "../coeur/colis.h"
#include "../coeur/commun.h"
#include "../coeur/ensemble.h"
#include "../coeur/envoi.h"
#include "../coeur/fichier_son.h"
#include "../coeur/projet.h"
#include "../coeur/rtpmidi.h"

// Horloge : TIMER1 (une milliseconde, qui réveille la boucle) et TIMER2 en
// cascade, à la fréquence du bus (33,5 MHz). TIMER3 est au Wi-Fi.
void horloge_init(void (*milliseconde)(void));
uint32_t horloge_tops(void);    // fait le tour en 128 s : n'en prendre que des écarts
uint32_t horloge_frequence(void);
uint64_t horloge_100us(void);   // en dixièmes de milliseconde, depuis le démarrage
uint32_t horloge_ms(void);
uint64_t horloge_tops64(void);  // en tops du bus, depuis le démarrage (aussi dans une interruption)

// Son : un flux maxmod en mode manuel, rempli par moteur_rendre().
void audio_init(void);
void audio_tache(void);         // à appeler souvent (≥ toutes les 10 ms)
uint32_t audio_decrochages(void);       // fois où le tampon du son a failli se vider
uint32_t audio_tops_son(void);          // le temps passé à calculer le son, en tops
// L'heure (en 0,1 ms, celle de horloge_100us) où la trame du son sera entendue.
uint64_t audio_heure_trame(uint32_t trame);
bool audio_trame_heure(uint64_t heure, uint32_t *trame);   // l'inverse ; faux avant le premier son
// Les mêmes, en tops du bus (horloge_tops64) : pour l'ensemble.
uint64_t audio_tops_trame(uint32_t trame);
bool audio_trame_tops(uint64_t tops, uint32_t *trame);
bool audio_decrochage_recent(void);     // un décrochage dans les 3 dernières secondes

// Mesure du processeur, par poste, sur la dernière demi-seconde (en %).
enum { CHARGE_LIBRE, CHARGE_SON, CHARGE_ECRAN, CHARGE_RESEAU, NB_CHARGES };
void charge_ajouter(int quoi, uint32_t tops);
int charge(int quoi);
int charge_totale(void);        // 100 − la part libre

// Réglages de la machine (pas du projet)
typedef struct
{
    char magie[4];              // "SYD2"
    uint8_t ip[4];              // adresse du Mac
    uint16_t port;              // port de contrôle de sa session (5004)
    uint8_t wifi;               // 0 : aucun, 1 : réglages WFC, 2 : réseau ouvert
    uint8_t automatique;        // se connecter au démarrage
    char ssid[33];
    uint8_t sortie_jack;        // casque_t : 0 stéréo, 1 son à gauche + clic à droite, 2 synthé à gauche + batterie à droite
    uint16_t ancien_projet;     // réglages d'avant : le projet en cours, 0001.sds (repris au démarrage)
    uint8_t wifi_fixe;          // 0 : en veille quand rien ne se sert du MIDI, 1 : toujours allumé
    uint8_t accent;             // la couleur de l'écran : 0 rose, 1 lilas, 2 menthe, 3 citron
    uint8_t ens_box;            // l'ensemble passe par la box (1) ou par le sans-fil local (0)
    uint8_t chef_ip[4];         // par la box : l'adresse du chef à rejoindre
    uint8_t muet_miroir;        // 1 : Son ici éteint, cette DS se tait quand un miroir la joue (synthe_muet)
    char fichier[FICHIER_MAX];  // le fichier du projet en cours, sans « .sds » ("" : jamais enregistré)
    uint8_t processeur;         // PROC_… (commun.h) ; PROC_DEFAUT : celui de la machine
} config_t;

// Les réglages d'avant les fichiers nommés s'arrêtaient là : ils se relisent
// encore, sans projet en cours. Ceux d'avant le processeur, aussi : celui de
// la machine.
#define CONFIG_TAILLE_1 offsetof(config_t, fichier)
#define CONFIG_TAILLE_2 offsetof(config_t, processeur)
_Static_assert(CONFIG_TAILLE_1 == 56, "les réglages d'avant font 56 octets");
_Static_assert(CONFIG_TAILLE_2 == 88, "les réglages d'avant le processeur font 88 octets");

// Le processeur que veulent des réglages : celui choisi, ou celui de la
// machine (PROC_HAUT : normal sur la DS, au maximum sur l'iPhone).
static inline int config_processeur(const config_t *c)
{
    return c->processeur != PROC_DEFAUT ? c->processeur : PROC_HAUT;
}

#define NB_ACCENTS 4            // les palettes de dessin.h (NB_PALETTES)

// Carte : un fichier par projet, nommé d'après lui (projet_fichier_de :
// « Démo » dans demo.sds). Avant, ils étaient numérotés (0001.sds, jusqu'à
// NUMERO_MAX) : renommés au démarrage.
#define NUMERO_MAX 9999
#define PROJETS_MAX 500         // ceux que la liste montre au plus

// Des réglages lus sur la carte : chaque valeur dans ses bornes (une valeur
// inconnue revient à celle par défaut).
static inline void config_corriger(config_t *c)
{
    c->ssid[32] = 0;
    if (c->port == 0)
        c->port = 5004;
    if (c->ancien_projet > NUMERO_MAX)
        c->ancien_projet = 0;
    c->fichier[FICHIER_MAX - 1] = 0;
    if (c->fichier[0] && !projet_fichier_valide(c->fichier))
        c->fichier[0] = 0;
    if (c->sortie_jack >= NB_CASQUES)
        c->sortie_jack = CASQUE_STEREO;
    c->wifi_fixe = c->wifi_fixe ? 1 : 0;
    // Une pièce de « reserve » jusqu'ici : 0 (rose) dans les réglages d'avant.
    if (c->accent >= NB_ACCENTS)
        c->accent = 0;
    // Deux pièces de « reserve » jusqu'ici : 0 dans les réglages d'avant.
    c->ens_box = c->ens_box ? 1 : 0;
    // La dernière pièce de « reserve » : 0 (le son ici) dans les réglages d'avant.
    c->muet_miroir = c->muet_miroir ? 1 : 0;
    // Inconnu, ou plus fort que la machine (le maximum, venu de l'iPhone, sur
    // la DS) : celui de la machine.
    if (c->processeur > PROC_HAUT)
        c->processeur = PROC_DEFAUT;
}

typedef struct
{
    char fichier[FICHIER_MAX];  // sans « .sds »
    char nom[NOM_MAX];
} fiche_projet_t;

bool stockage_init(void);
bool stockage_pret(void);
// Triés par nom. « entre » (ou NULL) est appelée après chaque fichier : le son se
// remplit entre deux (trente morceaux lus d'un trait le coupaient).
int stockage_lister(fiche_projet_t *liste, int max, void (*entre)(void));
// Écrit le projet dans le fichier de son nom (projet_fichier_choisir) ;
// « actuel » est celui d'où il vient ("" : une nouvelle copie), effacé si le
// nom a changé. Le fichier écrit va dans « fichier ».
bool stockage_enregistrer(const char *actuel, const projet_t *p, char fichier[FICHIER_MAX]);
bool stockage_charger(const char *fichier, projet_t *p);
bool stockage_existe(const char *fichier);
bool stockage_supprimer(const char *fichier);
// La reprise : le projet tel qu'il est, enregistré ou non, pour le retrouver en
// revenant de l'autre jeu (autre_jeu.h). Hors de la liste des projets
// (takotakt/reprise.sds) ; relue une fois au démarrage, puis ôtée. Le fichier du
// projet en cours, lui, est dans les réglages (config_t.fichier).
bool stockage_reprise_garder(const projet_t *p);
bool stockage_reprise(projet_t *p);     // faux, et « p » n'a pas changé : aucune, ou illisible

// Les sons de TakoTakt Lab : takotakt/sons/<fichier>.son (coeur/fichier_son.h).
// Un son ouvert se lit par fson_ouvrir(&l, stockage_son_lire, &s, s.octets),
// puis se referme.
typedef struct
{
    int f;
    uint32_t octets;            // la taille du fichier
    uint32_t place;             // où en est la lecture
    uint32_t date;              // celle du fichier, en secondes (plus grande : plus récent) ; 0 : inconnue
} son_ouvert_t;
bool stockage_son_ouvrir(const char *fichier, son_ouvert_t *s);     // « fichier » sans « .son » ; faux s'il n'y est pas
bool stockage_son_lire(void *s, uint32_t position, void *octets, uint32_t n);
void stockage_son_fermer(son_ouvert_t *s);

// Les sons faits dans TakoTakt Lab (takotakt/sons/, coeur/fichier_son.h) :
// ce que dit l'en-tête, et les réglages d'un patch.
#define SONS_LAB_MAX 200        // ceux que la liste montre au plus, comme le Lab
enum { FICHE_NUAGE = 1, FICHE_TEMPO = 2, FICHE_TABLE = 4, FICHE_PRISES = 8 };
typedef struct
{
    char fichier[FICHIER_MAX];  // sans « .son »
    fson_entete_t entete;       // le nom, la forme, le poids d'un sample…
    patch_t patch;              // d'un patch ; à zéro pour un sample
    // Ce qui range le son (« ETIQ » de son fichier) : son favori, son
    // étiquette ; rien, pour un son d'avant ou une étiquette abîmée.
    fson_etiquette_t etiquette;
    uint32_t date;              // celle du fichier sur la carte (son_ouvert_t.date)
    uint8_t sampler;            // ce que le fichier porte de plus : FICHE_… (un nuage, un tempo, une table d'ondes, des prises)
    uint8_t type;               // d'un sample : FSON_TYPE_… + 1 (« TYPE ») ; 0 : son fichier n'en dit pas
} fiche_lab_t;
// Triés par nom ; un fichier coupé, abîmé ou d'une version à venir n'y est
// pas. « entre » (ou NULL) est appelée après chaque fichier : le son se
// remplit entre deux. Cela ne suffit pas sur une carte SD, où ouvrir un seul
// fichier peut durer plus que l'avance du son (3DS : plus de 39 ms) : là, on
// ne les liste qu'au démarrage, avant le son.
int stockage_lister_sons(fiche_lab_t *liste, int max, void (*entre)(void));
// Des fichiers peuvent arriver pendant que la console tourne (l'iPhone, par
// l'app Fichiers) : la liste des sons et celle des projets se relisent à chaque
// visite. Faux sur la DS et la 3DS : la seconde ne se relit qu'après une
// écriture, une suppression ou un nouveau nom.
extern bool stockage_vivant;

// Pour qui les liste (stockage.c, la fausse carte des essais). La fiche du
// son « s->fichier » : l'en-tête, le patch s'il en est un, ce qui le range et
// ce qu'il porte de plus. Le début de chaque morceau est lu (12 octets chacun,
// sans ses échantillons) ; faux s'il ne se lit pas.
static inline bool son_fiche(fiche_lab_t *s)
{
    son_ouvert_t o;
    if (!stockage_son_ouvrir(s->fichier, &o))
        return false;
    memset(&s->patch, 0, sizeof(s->patch));
    memset(&s->etiquette, 0, sizeof(s->etiquette));
    s->date = o.date;
    s->sampler = 0;
    s->type = 0;
    static fson_lecteur_t l;
    bool ok = fson_lire_entete(stockage_son_lire, &o, o.octets, &s->entete) == FSON_OK
              && fson_ouvrir(&l, stockage_son_lire, &o, o.octets) == FSON_OK;
    if (ok && s->entete.forme == FSON_PATCH)
        ok = fson_lire_patch(&l, &s->patch) == FSON_OK;
    if (ok)
    {
        fson_lire_etiquette(&l, &s->etiquette);     // un refus : ni favori ni étiquette
        s->sampler = (uint8_t)((l.grain ? FICHE_NUAGE : 0) | (l.tempo.milli_bpm ? FICHE_TEMPO : 0)
                               | (l.table.cycle ? FICHE_TABLE : 0));
        for (int i = 0; i < FSON_PRISES_MAX; i++)
            if (l.prises[i].trames)
                s->sampler |= FICHE_PRISES;
        s->type = s->entete.forme == FSON_SAMPLE ? l.type : 0;
    }
    stockage_son_fermer(&o);
    return ok;
}

// Par nom, puis par fichier (qsort).
static inline int fiches_comparer(const void *a, const void *b)
{
    const fiche_lab_t *x = a, *y = b;
    int c = strcasecmp(x->entete.nom, y->entete.nom);
    return c ? c : strcmp(x->fichier, y->fichier);
}

// Ranger les sons de la carte. Chacune lit et écrit la carte, le temps qu'il
// faut : sur une DS, le son décroche si elle joue (l'iPhone, non).
// Renommer : le nom change dans le fichier, sans le réécrire, et le fichier
// prend le nom qui va avec (projet_fichier_choisir : « Aurora » dans
// aurora.son), rendu dans « nouveau » : à qui nomme ce fichier dans un projet
// de suivre (projet_t.samples, samples2, samples_futs).
bool stockage_son_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX]);
// Une copie du même nom, dans le premier fichier libre (aurora_2.son).
bool stockage_son_dupliquer(const char *fichier, char copie[FICHIER_MAX]);
bool stockage_son_supprimer(const char *fichier);
// Son favori et son étiquette, les deux à la fois (fson_etiquette_regler remet
// le texte dans les règles) : sur place si le fichier a déjà son « ETIQ »,
// sinon en le recopiant (un son d'avant le sampler, une fois).
bool stockage_son_marquer(const char *fichier, uint8_t favori, const char *etiquette);

// Un morceau qui arrive du Mac (vers_atelier.c). Ses sons s'écrivent à part, dans
// takotakt/arrive/, que rien ne lit ; ils prennent leur nom quand tout est là et
// vérifié, le projet en dernier. Rien n'est jamais remplacé. Une coupure, où
// qu'elle tombe, se défait au démarrage suivant (stockage_init) : un journal dit
// ce qui venait d'être rangé.
bool stockage_arrivee_ouvrir(int n, son_ouvert_t *s);       // le n-ième, vide, à écrire puis à relire (stockage_son_lire)
bool stockage_arrivee_ecrire(son_ouvert_t *s, const void *octets, uint32_t n);     // faux : plein, ou retirée (errno)
// Le n-ième, refermé, prend sa place parmi les sons du Lab : sous le nom
// « voulu », ou le premier libre d'après lui, rendu dans « nom ». Libre : ni sur
// la carte, ni donné par « p » (le projet qui arrive) à un autre son.
bool stockage_arrivee_ranger_son(int n, const char *voulu, const projet_t *p, char nom[FICHIER_MAX]);
// Le projet, sous son nom ou le premier libre : le morceau est à elle.
bool stockage_arrivee_ranger_projet(const projet_t *p, char fichier[FICHIER_MAX]);
// Ce qui est à part s'en va ; et, si le projet n'est pas rangé, ses sons aussi :
// la carte est comme avant.
void stockage_arrivee_finir(void);

// Les dossiers de la carte que se partagent TakoTakt DS, le Lab et la coque
// de l'iPhone, dans takotakt/ : des WAV que le Lab peut prendre (ce que la
// coque a converti, ce que TakoTakt DS a rendu pour lui) ; les morceaux rendus.
#define DOSSIER_IMPORT "import"
#define DOSSIER_RENDUS "rendus"
// Le chemin d'un fichier d'un de ces dossiers (takotakt/<dossier>/<nom>), pour
// l'ouvrir soi-même (fopen) ; le dossier est créé. Faux sans carte, pour un
// nom dont on ne ferait pas un fichier, ou si le chemin ne tient pas.
bool stockage_chemin(const char *dossier, const char *nom, char *chemin, size_t n);

// La coque : ce que seule l'app de l'iPhone sait faire autour de la console.
// La demande part et la fonction revient aussitôt (la coque la fait dans son
// fil, comme la mise à jour) ; vrai si elle est partie, faux là où il n'y a
// pas de coque (la DS, la 3DS) : rien ne se passe.
enum
{
    COQUE_PRESENTE,         // rien à faire : y a-t-il une coque ? (« fichier » : NULL)
    COQUE_IMPORTER,         // choisir un fichier audio : il arrive en WAV dans takotakt/import/ (« fichier » : NULL)
    COQUE_IMPORTER_DOSSIER, // de même, pour tous les sons d'un dossier
    COQUE_PARTAGER,         // la feuille de partage d'iOS pour un fichier de la carte : « fichier » est
                            // son chemin depuis takotakt/ (« rendus/demo.wav », « sons/aurora.son »)
};
bool coque_demander(int quoi, const char *fichier);

void config_defaut(config_t *c);
bool config_lire(config_t *c);          // ramène dans leurs bornes les réglages lus (config_corriger)
bool config_ecrire(const config_t *c);

// Wi-Fi et MIDI réseau
enum { WIFI_ETEINT, WIFI_RECHERCHE, WIFI_CONNEXION, WIFI_CONNECTE, WIFI_ECHEC,
       WIFI_VEILLE,        // déconnecté parce que rien ne se sert du MIDI
       WIFI_ENSEMBLE };    // la radio sert à l'ensemble (sans box)

typedef struct
{
    char ssid[33];
    int securite;               // 0 ouvert, 1 WEP, 2 WPA, 3 WPA2
    int force;                  // 0 à 100
    bool wfc;                   // réglé dans les paramètres WFC de la console
} point_acces_t;

// Ce que la console peut rejoindre : un réseau qu'elle sait parler (pour la
// DS : en 802.11b, ouvert ou WEP ; une DSi en mode DSi, le WPA2 aussi), ouvert
// ou réglé en WFC (le mot de passe y est ; elle n'en tape pas).
static inline bool reseau_joignable(bool compatible, int securite, bool wfc)
{
    return compatible && (securite == 0 || wfc);
}

void reseau_wfc(void);                      // se connecter par les réglages WFC
void reseau_chercher(void);                 // lister les réseaux
// Les réseaux trouvés que la console peut rejoindre (reseau_joignable), eux seuls.
int reseau_liste(point_acces_t *aps, int max);
bool reseau_rejoindre(const point_acces_t *ap);   // ouvert ou WFC
void reseau_couper(void);                   // fermer la session et se déconnecter
// Rien ne se sert du MIDI : fermer la session (BY au Mac), puis se déconnecter.
void reseau_veille(void);
// Se reconnecter comme au démarrage (le réseau et la session de la config) ;
// faux si aucun réseau n'a été choisi.
bool reseau_demarrer(const config_t *c);
int reseau_etat(void);
const char *reseau_texte(void);
uint32_t reseau_ip(void);                   // l'adresse de la DS (0 sans)

void reseau_session(const uint8_t ip[4], int port);
void reseau_fermer_session(void);
const rtp_t *reseau_rtp(void);
// Les paquets de la session : envoyés et reçus par les prises, envois refusés
// (et le dernier errno), et ce que dit la pile Wi-Fi (file d'envoi, paquets
// rejetés faute de place, trames émises).
typedef struct
{
    uint32_t envoyes, recus, echecs;
    int erreur;
    uint32_t file, rejetes, emis;
} paquets_t;
void reseau_paquets(paquets_t *p);
// Le Mac a invité la DS : son adresse, une fois (pour corriger celle tapée).
bool reseau_mac_invite(uint8_t ip[4], int *port);
void reseau_tache(void);
void reseau_envoyer_midi(void);             // vider la file MIDI du séquenceur (reseau_tache le fait aussi)
uint32_t reseau_messages_recus(void);
uint32_t reseau_messages_envoyes(void);

// Jouer à plusieurs DS (coeur/ensemble.h), de deux façons.
// Sans box : le sans-fil local des jeux à plusieurs. La radio ne fait pas les
// deux : mener ou rejoindre ferme la session du Mac et quitte le réseau ; le
// quitter rend le Wi-Fi (il revient comme au démarrage, si le projet se sert
// du MIDI). Pas sur une DSi en mode DSi.
// Par la box : des paquets UDP (PORT_ENSEMBLE) sur le réseau Wi-Fi, qui doit
// être connecté ; la session du Mac continue. Un membre rejoint le chef par
// son adresse (un émulateur, derrière le partage de son téléphone, aussi).
enum
{
    ENS_E_AUCUN,        // pas d'ensemble : le Wi-Fi et le Mac
    ENS_E_PREPARATION,  // la radio change de mode
    ENS_E_CHEF,         // cette DS mène, les autres la rejoignent
    ENS_E_RECHERCHE,    // cherche les chefs
    ENS_E_CONNEXION,    // rejoint un chef
    ENS_E_MEMBRE,       // suit son chef
    ENS_E_PERDU,        // ne l'entend plus : le cherche pour le rejoindre
    ENS_E_IMPOSSIBLE,   // DSi en mode DSi, ou la radio a refusé
};
typedef struct
{
    char nom[NOM_MAX];          // le nom de la console du chef
    uint8_t bssid[6];
    int membres, max;           // les DS déjà là (chef compris), au plus
    bool ouvert;                // il accepte encore des membres
    int force;                  // 0 à 100
} chef_trouve_t;
#define PORT_ENSEMBLE 5008
void ensemble_init(projet_t *p);    // le projet dont l'ensemble partage le tempo et les accords
bool ensemble_mener(bool par_box);  // sans box : aussi pendant la recherche
bool ensemble_chercher(void);       // sans box ; pendant la recherche : la relance
// Par la box ; en miroir : la DS rejoue tout ce que fait le chef et montre
// son écran (ses touches ne font rien).
bool ensemble_rejoindre_adresse(const uint8_t ip[4], bool miroir);
bool ensemble_par_box(void);        // l'ensemble en cours passe par la box
int ensemble_liste(chef_trouve_t *l, int max);
bool ensemble_rejoindre(const chef_trouve_t *c);
void ensemble_quitter(void);
int ensemble_etat(void);
const char *ensemble_texte(void);
ens_t *ensemble(void);      // le protocole : ce que l'écran montre, les demandes d'un membre
// Le chef envoie le projet en cours à ses membres (coeur/envoi.h) ; faux
// s'il n'est pas chef ou n'a aucun membre. L'état de l'envoi, et le projet
// reçu d'un chef (il attend qu'on l'ouvre, le garde ou l'ignore, même après
// l'ensemble).
bool ensemble_envoyer(void);
envoi_t *ensemble_envoi(void);

// Envoyer le projet en cours, avec les sons du Lab qu'il nomme, à TakoTakt
// Atelier sur le Mac (coeur/colis.h ; vers_atelier.c). Le Wi-Fi s'allume s'il le
// faut, par le réseau de la config ; l'offre part à l'adresse du Mac et à tout
// le réseau, et l'Atelier vient prendre.
enum
{
    ATELIER_RIEN,
    ATELIER_WIFI,           // attend d'être connecté
    ATELIER_CHERCHE,        // aucun Atelier n'a encore répondu
    ATELIER_ENVOIE,
    ATELIER_RECU,           // il a tout
    ATELIER_REFUSE,         // il ne sait pas lire ce projet
    ATELIER_SANS_WIFI,      // pas de réseau choisi, ou il ne répond pas
    ATELIER_ABSENT,         // personne n'a répondu
    ATELIER_PERDU,          // il s'est tu en route
    // Dans l'autre sens (atelier_recevoir)
    ATELIER_ATTEND,         // elle attend qu'il envoie
    ATELIER_ARRIVE,         // un morceau arrive, et se vérifie
    ATELIER_RANGE,          // il est sur la carte (atelier_range)
    ATELIER_ILLISIBLE,      // la DS ne sait pas le lire, ou n'en a pas la mémoire
    ATELIER_PLEINE,         // la carte est pleine
    ATELIER_CARTE,          // la carte ne s'écrit pas
};
void atelier_envoyer(const projet_t *p, const config_t *c);
// Attendre un morceau de l'Atelier, et le ranger sur la carte à côté des autres,
// sans rien remplacer. Un son du Lab déjà là, et qui joue pareil, ne revient pas.
// La lecture s'arrête dès qu'il arrive : écrire la carte prend du temps au son.
void atelier_recevoir(const config_t *c);
bool atelier_recoit(void);              // c'est lui qui envoie, ou qui vient de le faire
const char *atelier_nom(void);          // celui du morceau qui arrive
const char *atelier_range(char fichier[FICHIER_MAX]);      // le nom du morceau rangé, et son fichier (ou NULL)
void atelier_arreter(void);             // et oublier comment il a fini
int atelier_etat(int *pour_cent);       // « pour_cent » : NULL si l'on n'en veut pas
bool atelier_occupe(void);              // le Wi-Fi sert à l'envoi, ou à la réception
void atelier_tache(void);               // reseau_tache l'appelle, à chaque tour

// Sa prise UDP (PORT_COLIS), que tient le réseau de chaque machine. Une adresse
// est celle de sin_addr ; ATELIER_A_TOUS : tout le réseau.
#define ATELIER_A_TOUS 0xFFFFFFFFu
bool reseau_colis_ouvrir(void);
void reseau_colis_fermer(void);
void reseau_colis_ecrire(uint32_t ip, uint16_t port, const uint8_t *b, int n);
int reseau_colis_lire(uint32_t *ip, uint16_t *port, uint8_t *b, int n);    // 0 : plus rien
void reseau_nom_console(char *nom, int n);

// Mise à jour de l'app : l'iPhone cherche sa dernière version publiée sur
// GitHub (les releases « iphone-N » du dépôt, N la version) et la fait
// installer par iOS. La DS n'en a pas : MAJ_ABSENTE.
enum
{
    MAJ_ABSENTE,        // pas de mise à jour ici (la DS)
    MAJ_ATTENTE,        // rien cherché encore
    MAJ_RECHERCHE,      // demande les versions publiées
    MAJ_A_JOUR,         // aucune n'est plus récente que celle-ci
    MAJ_AUCUNE,         // aucune version publiée
    MAJ_NOUVELLE,       // une plus récente attend (maj_t.nouvelle)
    MAJ_INSTALLATION,   // iOS demande s'il faut l'installer, puis l'installe
    MAJ_ECHEC,          // pas de réponse (pas de réseau, GitHub)
};
typedef struct
{
    int etat;                   // MAJ_…
    uint32_t version;           // celle de l'app (0 : compilée à part, pas publiée)
    uint32_t nouvelle;          // la dernière publiée (0 : pas encore lue, ou aucune)
} maj_t;
void maj_lire(maj_t *m);
void maj_chercher(void);        // rien pendant une recherche ou une installation
void maj_installer(void);       // en MAJ_NOUVELLE seulement

#endif
