/* TakoTakt Atelier : le moteur embarqué. Le même moteur que le programme « atelier-moteur », dans l'app d'un téléphone.
 *
 * Une app lui parle comme sur le Mac, par le protocole de mac/contrats/messages.json, sur une prise. Elle fait un
 * « socketpair », garde un bout et donne l'autre :
 *
 *     int bouts[2];
 *     socketpair(AF_UNIX, SOCK_STREAM, 0, bouts);
 *     atelier_options o = atelier_options_neuves();
 *     char pourquoi[256];
 *     atelier_moteur *m = atelier_lancer(bouts[1], &o, pourquoi, sizeof pourquoi);
 *     // puis, sur bouts[0] : « bonjour » (son secret peut être vide), « projet_debut »…
 *
 * Aucune de ces fonctions n'est pour le fil du son, sauf atelier_entree. Un seul moteur à la fois dans une app. Comment lier la bibliothèque, ce
 * qu'elle a de moins que le programme du Mac : src/embarque/LISEZMOI.md.
 *
 * Du C, pour que toute coque sache l'appeler. Une fonction ne change jamais de sens ; une option, un champ de plus vont à la
 * fin de leur structure, et « taille » dit au moteur ceux que l'app connaissait en se compilant. */
#ifndef ATELIER_EMBARQUE_H
#define ATELIER_EMBARQUE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct atelier_moteur atelier_moteur;

/* atelier_options.drapeaux */
enum {
    /* Aucune carte son, aucun port MIDI : une sortie muette avance à la même heure (le « --sans-son » du Mac). */
    ATELIER_SANS_CARTE = 1,
    /* La vraie carte s'ouvre et le moteur calcule tout, mais ce qui part vers elle est mis à zéro au dernier moment. Pour
     * les essais dans le simulateur, qui joue sinon sur les haut-parleurs du Mac. */
    ATELIER_A_ZERO = 2
};

typedef struct atelier_options {
    uint32_t taille;            /* sizeof(atelier_options) : atelier_options_neuves la pose */
    uint32_t drapeaux;          /* ATELIER_…, 0 : aucun */
    uint32_t facteur;           /* la puissance : combien de fois la fréquence de la carte calculent les voix, 8, 4 ou 2.
                                 * 0 : celle du Mac (8 à 48 kHz). L'export prend toujours le plus fin. */
    uint32_t fils;              /* les fils qui aident celui du son, de 1 à 8. 0 : ceux du Mac (4). */
    /* Appelée à chaque fois que la lecture part (joue : 1) ou s'arrête (0), d'où que ça vienne : l'app, un appel, la fin du
     * morceau, l'écran verrouillé. D'un fil du moteur : elle note et rend la main, sans rien demander au moteur. Peut être
     * nulle. « pour » lui revient tel quel. */
    void (*lecture)(void *pour, int joue);
    void *pour;
    /* Appelée quand le moteur veut le micro (ouvrir : 1), et quand il n'en veut plus (0). La coque l'ouvre avec un moteur de
     * son À ELLE, jamais l'unité qui joue, puis donne chaque tampon à atelier_entree ; elle le jette en le fermant. La session
     * est déjà celle qu'il faut (« play and record ») : elle n'y touche pas. Rend 1 si c'est fait ; 0, le micro ne s'ouvre pas.
     * D'un fil du moteur, et on l'attend : elle répond vite. Au retour d'une fermeture, plus aucun atelier_entree n'est en
     * cours. Nulle : cette app n'écoute rien. */
    int (*micro)(void *pour, int ouvrir);
} atelier_options;

/* Tout au choix du moteur. */
static inline atelier_options atelier_options_neuves(void) {
    atelier_options o = {(uint32_t)sizeof(atelier_options), 0, 0, 0, 0, 0, 0};
    return o;
}

/* Lance le moteur dans des fils à lui, sur ce bout d'une paire de prises, et revient aussitôt. Le bout est alors à lui : il
 * le ferme en s'arrêtant. « options » peut être nul.
 * Nul : il n'est pas parti (un autre tourne, la prise n'en est pas une), « pourquoi » le dit en anglais, et le bout reste à
 * l'app. */
atelier_moteur *atelier_lancer(int prise, const atelier_options *options, char *pourquoi, size_t place);

/* L'arrête et le libère : à appeler une fois pour chaque atelier_lancer réussi, même s'il s'est arrêté de lui-même. Ce que
 * l'app avait déjà écrit sur la prise est lu d'abord ; un export en cours s'abandonne, sans rien laisser. Attend qu'il ait
 * fini : quelques dizaines de millisecondes. */
void atelier_arreter(atelier_moteur *moteur);

/* Tourne-t-il encore ? Il s'arrête de lui-même quand l'app ferme son bout, dit « au_revoir » ou écrit autre chose que des
 * messages. L'app le voit aussi à sa prise, qui se ferme. */
int atelier_tourne(const atelier_moteur *moteur);

/* atelier_veille */
enum {
    ATELIER_REVEIL = 0,
    ATELIER_DORT = 1,
    ATELIER_DERRIERE = 2
};

/* La veille (dort : 1) : la sortie se ferme, en deux millisecondes de fondu, et plus aucun fil ne tourne. Le morceau, la
 * place de la lecture et les réglages restent. Les messages se lisent toujours, mais aucun ne rouvre la sortie : une note ne
 * s'entend pas, une lecture demandée attend le réveil.
 * Derrière (dort : 2), pour une app qui n'est plus à l'écran : ce qui joue joue encore, et le moteur s'endort de lui-même dès
 * que plus rien ne s'entend depuis une seconde. Endormi, atelier_lecture le réveille encore.
 * Le réveil (dort : 0) : ce qui jouait reprend où il en était.
 * Revient quand c'est fait. Un export en cours continue. */
void atelier_veille(atelier_moteur *moteur, int dort);

/* Lit (lire : 1) ou arrête, sans passer par la prise : l'écran verrouillé, les boutons d'un casque, quand la page de l'app est
 * figée. Lire refait ce que l'app a lu en dernier (la boucle, ou le morceau d'où il s'est arrêté), et réveille un moteur
 * endormi. Déjà ainsi : rien. Revient aussitôt ; la dernière demande compte. */
void atelier_lecture(atelier_moteur *moteur, int lire);

/* Ce que le micro vient d'entendre, entre micro(1) et micro(0) : « trames » a « canaux » pointeurs (1 ou 2 ; d'un micro qui en
 * a plus, les deux premiers), chacun vers n échantillons à « frequence ». « heure » : celle où le premier est entré, en tops de
 * l'horloge de Mach (le mHostTime de la carte). Seule de ces fonctions à être pour un fil du son, celui du micro : elle
 * n'attend personne et ne prend pas de mémoire. */
void atelier_entree(atelier_moteur *moteur, const float *const *trames, uint32_t n, uint32_t canaux, double frequence, uint64_t heure);

/* Où il en est. */
typedef struct atelier_etat {
    uint32_t taille;            /* sizeof(atelier_etat), à poser avant d'appeler atelier_regarder */
    uint32_t modules;           /* les modules du son inscrits (LISEZMOI.md : mal liée, la bibliothèque les perdrait) */
    uint32_t dort;              /* en veille */
    uint32_t ouverte;           /* la sortie est ouverte */
    double frequence;           /* la sienne, 0 si elle est fermée */
    uint32_t bloc;              /* les trames que la carte demande à chaque appel */
    uint32_t retard;            /* celles entre le moteur et l'oreille, telles que l'appareil les annonce */
    uint64_t appels;            /* les appels de la carte depuis le lancement */
    uint32_t decrochages;       /* et ceux où le son a manqué */
    uint32_t facteur;           /* la puissance : les voix à tant de fois la fréquence de la carte */
    uint32_t fils;              /* les fils qui aident celui du son */
    uint32_t lecture;           /* la lecture tourne */
} atelier_etat;
void atelier_regarder(const atelier_moteur *moteur, atelier_etat *etat);

/* Un projet de la DS (les octets d'un .sds) en JSON, tel que le dit mac/contrats/IMPORT.md : ce que rend, sur le Mac,
 * « atelier-moteur --importer ». « fichier » : son nom, sans dossier. Sans moteur ou pendant qu'il tourne, de tout fil.
 * Rend un texte en UTF-8 fini par un zéro, à rendre à atelier_liberer, et sa longueur dans « longueur » (qui peut être nul).
 * Nul : ce n'est pas un projet de la DS. */
char *atelier_importer(const uint8_t *sds, size_t octets, const char *fichier, size_t *longueur);
void atelier_liberer(void *rendu);

/* La version du moteur, celle que dit son bonjour. */
const char *atelier_version(void);

#ifdef __cplusplus
}
#endif

#endif
