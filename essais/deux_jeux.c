// TakoTakt DS : essais des deux jeux de l'app iPhone sur le Mac (make -C essais).
//
// L'app sans sa coque Swift, comme essais/iphone.c, mais avec ses deux jeux :
// TakoTakt DS (ios/TakoTaktDS/*.c et le code de la DS) et TakoTakt Lab dans sa
// bibliothèque, faite ici comme dans le projet Xcode : le Lab et le cœur
// compilés avec LABO, symboles cachés, fondus en un seul objet (deux_jeux_lab.o)
// dont rien ne dépasse que lab_…. Les deux cœurs, chacun avec son état,
// tournent dans ce même programme.
//
// Ce qu'il montre, de bout en bout :
//  - on passe d'un jeu à l'autre (jeux.c) : la lecture de TakoTakt DS
//    s'arrête, sa console attend sans rien calculer, le Lab joue ; au retour,
//    chacun est tel qu'on l'a laissé (la page et la vue de l'un, le son en
//    cours de l'autre), sans décrochage ;
//  - le son partagé : le Lab enregistre un patch, un sample rendu et une
//    prise au micro (le micro de l'app, ios/TakoTaktLab/micro.c, à qui l'essai
//    donne une voix) ; revenue dans TakoTakt DS, la vue des sons restée
//    ouverte les montre dans la famille Carte sans rien relancer, et chacun,
//    touché, est donné à la piste et s'entend ;
//  - un sample refait sous le même nom dans le Lab est celui que joue la
//    piste au retour ;
//  - le sampler : la prise est à 32 kHz ; un nuage réglé dans le Lab joue en
//    nuage dans TakoTakt DS, sans rien y régler ; un kit de quatre prises se
//    joue touche par touche, et donné à un fût, sa première prise ; ce que
//    TakoTakt DS rend (Réglages › Rendus) arrive dans IMPORT et devient une
//    prise ; une table d'ondes, une corde, une bande, une note, des mots, un nuage et une
//    nappe, à la hauteur de leur touche : avec le KIT et la LOOP, un son de chaque type ;
//    d'un nuage, sans les grains (la DS), sa nappe, dès le début de la note ;
//  - le micro ouvert se ferme quand le Lab sort de scène, et se rouvre ;
//  - ce que la coque dit au Lab (deux doigts, un casque) et ce qu'il lui
//    demande (importer, partager), chaque jeu à la sienne ;
//  - la liste de dessin de chaque jeu, rejouée en pixels, redonne son écran.
//
// La carte est essais/deux-jeux-essai/ (le HOME des deux consoles), vidée à
// chaque essai ; les écrans du Lab vont dans essais/captures/deux-jeux-lab.png.

#include <dirent.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

#include <nds.h>

#include "../ios/TakoTaktDS/Pont.h"
#include "../ios/TakoTaktDS/console.h"
#include "../ios/TakoTaktDS/liste.h"
#include "../source/coeur/sequenceur.h"
#include "../source/coeur/synthe.h"
#include "../source/coeur/synthe_interne.h"
#include "../source/ds/plateforme.h"
#include "../source/ds/rendu_projet.h"
#include "../source/ds/samples.h"
#include "../source/ds/ui_ids.h"
#include "deux_jeux_lab.h"
#include "faux_ds.h"

static int echecs, essais;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[deux jeux] %s\n", t);
}

static char racine[1024];

static void vider(const char *dossier)
{
    DIR *d = opendir(dossier);
    if (!d)
        return;
    struct dirent *e;
    while ((e = readdir(d)) != NULL)
    {
        if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, ".."))
            continue;
        char ch[1300];
        snprintf(ch, sizeof(ch), "%s/%s", dossier, e->d_name);
        struct stat st;
        if (stat(ch, &st) == 0 && S_ISDIR(st.st_mode))
        {
            vider(ch);
            rmdir(ch);
        }
        else
        {
            remove(ch);
        }
    }
    closedir(d);
}

static bool carte_a(const char *chemin)
{
    char ch[1300];
    snprintf(ch, sizeof(ch), "%s/Documents/takotakt/%s", racine, chemin);
    struct stat st;
    return stat(ch, &st) == 0;
}

static bool present(const char *fichier)
{
    char ch[80];
    snprintf(ch, sizeof(ch), "sons/%s.son", fichier);
    return carte_a(ch);
}

// Le fil du son de l'iPhone : des appels de 349 trames toutes les 10,7 ms
// (512 trames à 48 kHz), au jeu en scène (jeux_son).

#define APPEL 349

static double maintenant(void)
{
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (double)ts.tv_sec + ts.tv_nsec / 1e9;
}

static int hors;        // les trames hors de [-1, 1] (ou pas des nombres)
#define GARDE 8192
static float garde[GARDE];      // les dernières trames tirées (à gauche), un anneau
static uint32_t gardees;

static float tirer(double secondes)
{
    static float g[APPEL], d[APPEL];
    float fort = 0;
    double prochain = maintenant(), fin = prochain + secondes;
    while (maintenant() < fin)
    {
        jeux_son(g, d, APPEL);
        for (int i = 0; i < APPEL; i++)
        {
            garde[gardees++ % GARDE] = g[i];
            float a = fabsf(g[i]), b = fabsf(d[i]);
            if (!(a <= 1) || !(b <= 1))
                hors++;
            else if (a > fort || b > fort)
                fort = a > b ? a : b;
        }
        prochain += APPEL / TAKO_FREQ;
        double reste = prochain - maintenant();
        if (reste > 0)
            usleep((useconds_t)(reste * 1e6));
    }
    return fort;
}

// L'amplitude de cette fréquence dans les GARDE dernières trames tirées (fenêtre de Hann).
static double raie(double freq)
{
    double c = 0, s = 0;
    for (int i = 0; i < GARDE; i++)
    {
        const double x = garde[(gardees + (uint32_t)i) % GARDE] * (1 - cos(2 * M_PI * i / GARDE)), t = 2 * M_PI * freq * i / TAKO_FREQ;
        c += x * cos(t);
        s += x * sin(t);
    }
    return 2 * sqrt(c * c + s * s) / GARDE;
}

static int non_noirs(const uint32_t *ecran)
{
    int n = 0;
    for (int i = 0; i < 256 * 192; i++)
        n += ecran[i] != 0xFF000000u;
    return n;
}

static uint16_t rgb15(uint32_t c)
{
    return (uint16_t)(0x8000 | (c & 0xFF) >> 3 | ((c >> 8) & 0xFF) >> 3 << 5 | ((c >> 16) & 0xFF) >> 3 << 10);
}

// Ce qui se joue dans TakoTakt DS, dans le fil de sa console.

typedef struct
{
    int piste, note, vel;       // vel 0 : lâchée ; à la batterie, note : le fût
    int grains, tete;
} jeu_t;

static void jouer_ici(void *p)
{
    const jeu_t *j = p;
    if (j->piste == PISTE_BATTERIE)
        seq_frapper(j->note, j->vel);
    else
        seq_note_directe(j->piste, j->note, j->vel);
}

static void grains_ici(void *p)
{
    jeu_t *j = p;
    j->tete = synthe_grain_tete(j->piste, &j->grains);
}

// Ce que lit la voix de cette piste, en trames depuis le début de sa zone (−1 : rien), et
// le nuage de la piste ôté : une machine qui ne calcule pas les grains.
static void place_ici(void *p)
{
    jeu_t *j = p;
    j->tete = -1;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && S.voix[i].piste == j->piste)
            j->tete = (int)S.voix[i].pos;
}

static void sans_grains_ici(void *p)
{
    static const uint8_t RIEN[GRAIN_OCTETS];
    synthe_grain(((jeu_t *)p)->piste, RIEN);
}

static void jouer(int piste, int note, int vel)
{
    jeu_t j = { piste, note, vel, 0, 0 };
    console_appeler(jouer_ici, &j);
}

// TakoTakt DS, vue de l'essai : dans le fil de sa console.

typedef struct
{
    int genre, id, x, y;
    bool vu;
} cible_t;

static void centre_de(void *p)
{
    cible_t *c = p;
    c->vu = ui_essai_centre(c->genre, c->id, &c->x, &c->y);
}

static int pose_x, pose_y;

static bool poser(int genre, int id)
{
    cible_t c = { genre, id, 0, 0, false };
    console_appeler(centre_de, &c);
    if (!c.vu)
        return false;
    pose_x = c.x;
    pose_y = c.y;
    jeux_stylet(true, c.x, c.y);
    return true;
}

// Levé là où il était posé : un toucher plus court qu'une image compte, à sa place.
static void lever(void)
{
    jeux_stylet(false, pose_x, pose_y);
    tirer(0.15);
}

static bool toucher(int genre, int id)
{
    if (!poser(genre, id))
        return false;
    lever();
    return true;
}

typedef struct
{
    int page, sons, piste;      // ui_essai_page, ui_essai_sons, ui_essai_piste
    char nom[NOM_MAX];          // le son de la piste
    int etat;                   // de son sample
    int zones, cycles;          // les cycles de sa table d'ondes ; 0 : ce n'en est pas une
    int frequence;              // de ses échantillons
    int fut_zones;              // du sample de la caisse
    uint32_t poids;
    patch_t patch;              // celui que joue le synthé
    int nb_carte;               // les sons de la carte, relus ici
    bool joue;
    uint32_t decrochages;
} ds_t;

static void lire_ds(void *p)
{
    ds_t *d = p;
    static fiche_lab_t fiches[SONS_LAB_MAX];
    memset(d, 0, sizeof(*d));
    d->page = ui_essai_page();
    d->sons = ui_essai_sons();
    d->piste = ui_essai_piste();
    const sample_t *s = samples_fut(FUT_CAISSE);
    d->fut_zones = s ? s->nb_zones : 0;
    if (d->piste < NB_PISTES)       // (la batterie choisie : pas de son de piste)
    {
        snprintf(d->nom, sizeof(d->nom), "%s", ui_essai_nom_son(d->piste));
        d->etat = samples_etat(d->piste);
        s = samples_lire(d->piste);
        if (s)
        {
            d->zones = s->nb_zones;
            d->cycles = s->cycle ? s->nb_cycles : 0;
            d->poids = sample_octets(s);
            d->frequence = s->frequence;
        }
        d->patch = *synthe_lire_patch(d->piste);
    }
    d->nb_carte = stockage_lister_sons(fiches, SONS_LAB_MAX, NULL);
    d->joue = seq_joue();
    d->decrochages = audio_decrochages();
}

// Le son de ce nom, donné par la vue des sons ouverte à la famille Carte (moins de huit
// sons) : un toucher le fait entendre, le second le donne.
static bool donner(const char *nom)
{
    static fiche_lab_t fiches[SONS_LAB_MAX];
    const int n = stockage_lister_sons(fiches, SONS_LAB_MAX, NULL);
    for (int i = 0; i < n; i++)
        if (!strcmp(fiches[i].entete.nom, nom))
            return toucher(W_PREREGLAGE, i) && toucher(W_PREREGLAGE, i);
    return false;
}

static ds_t ds(void)
{
    static ds_t d;
    console_appeler(lire_ds, &d);
    return d;
}

// La vue des sons de la piste choisie, à la famille Carte.
static bool ouvrir_carte(void)
{
    if (ds().sons < 0 && !toucher(W_BOUTON, B_SONS))
        return false;
    for (int i = 0; i < 12 && ds().sons != (NB_PREREGLAGES + 7) / 8; i++)
        toucher(W_BOUTON, B_PRE_PREC);
    return ds().sons == (NB_PREREGLAGES + 7) / 8;
}

// La coque, pour le micro du Lab : ses demandes comptées, et une voix.

static int micro_ouvertures, micro_fermetures;
static bool micro_est_ouvert;

static void micro_demande(bool ouvrir)
{
    micro_est_ouvert = ouvrir;
    if (ouvrir)
        micro_ouvertures++;
    else
        micro_fermetures++;
}

// Ce que le micro entend pendant « secondes » : du souffle, ou un La2 chanté
// (ses harmoniques, un peu de vibrato), à la fréquence de la prise.
static void micro_donner(double secondes, bool voix)
{
    static double phase, temps;
    static uint32_t alea = 12345;
    int n = (int)(secondes * lab_micro_freq());
    float x[512];
    while (n > 0)
    {
        int k = n < 512 ? n : 512;
        for (int i = 0; i < k; i++)
        {
            alea = alea * 1664525u + 1013904223u;
            double s = ((alea >> 8) / 8388608.0 - 1.0) * 0.002;
            if (voix)
            {
                phase += 220.0 * (1.0 + 0.004 * sin(2 * M_PI * 5.5 * temps)) / lab_micro_freq();
                temps += 1.0 / lab_micro_freq();
                s += 0.25 * (sin(2 * M_PI * phase) + 0.6 * sin(4 * M_PI * phase) + 0.3 * sin(6 * M_PI * phase)) / 1.9;
            }
            x[i] = (float)s;
        }
        lab_micro_trames(x, k);
        n -= k;
    }
}

// La coque, pour importer et partager : chaque jeu a sa demande.

static int demandes_ds, demandes_lab, derniere;
static char dernier[64];

static void demande_ds(int quoi, const char *fichier)
{
    (void)quoi;
    (void)fichier;
    demandes_ds++;
}

static void demande_lab(int quoi, const char *fichier)
{
    demandes_lab++;
    derniere = quoi;
    snprintf(dernier, sizeof(dernier), "%s", fichier ? fichier : "(rien)");
}

int main(int argc, char **argv)
{
    // « ./deux_jeux garder » : la carte reste (deux-jeux-essai/Documents), pour la donner à la
    // DS : make MESURE=4, puis CARTE=essais/deux-jeux-essai/Documents outils/mesurer.sh.
    const bool garder = argc > 1 && !strcmp(argv[1], "garder");
    if (!getcwd(racine, sizeof(racine) - 32))
        return 1;
    char captures[1100];
    snprintf(captures, sizeof(captures), "%s/captures/deux-jeux-lab.png", racine);
    strcat(racine, "/deux-jeux-essai");
    vider(racine);
    mkdir(racine, 0777);
    setenv("HOME", racine, 1);
    reseau_essai(0, 0, true);
    tako_latence(0.01);
    lab_micro_brancher(micro_demande);

    titre("TakoTakt DS d'abord : la vue des sons ouverte, sans famille Carte ; la démo jouée");
    VERIFIER(jeux_courant() < 0, "un jeu en scène avant le premier choix");
    jeux_choisir(JEU_DS);
    float repos = tirer(1.0);
    VERIFIER(jeux_courant() == JEU_DS && repos < 0.001f, "TakoTakt DS à l'arrêt : jeu %d, %f", jeux_courant(), repos);
    VERIFIER(toucher(W_ONGLET, PAGE_SON) && toucher(W_BOUTON, B_SONS), "pas de vue des sons");
    const int page_carte = (NB_PREREGLAGES + 7) / 8;
    VERIFIER(toucher(W_BOUTON, B_PRE_PREC), "pas de ‹ dans la vue des sons");
    ds_t d = ds();
    // ‹ depuis la première page : la dernière, celle de la carte, vide.
    cible_t premier = { W_PREREGLAGE, 0, 0, 0, false };
    console_appeler(centre_de, &premier);
    VERIFIER(d.page == PAGE_SON && d.sons == page_carte && d.nb_carte == 0 && !premier.vu,
             "la carte vide : page %d, vue %d, %d sons sur la carte, un son à l'écran %d", d.page, d.sons, d.nb_carte,
             premier.vu);
    jeux_touches(TAKO_START);
    jeux_touches(0);
    float fort = tirer(1.0);
    VERIFIER(seq_joue() && fort > 0.01f, "START : la démo ne joue pas (%f au plus fort)", fort);

    titre("vers le Lab : la lecture de TakoTakt DS s'arrête, sa console attend, le Lab joue");
    jeux_choisir(JEU_LAB);
    tirer(0.6);
    VERIFIER(jeux_courant() == JEU_LAB, "le Lab n'est pas en scène");
    VERIFIER(!seq_joue(), "TakoTakt DS joue encore hors de scène");
    uint32_t rendues = moteur_trames_sorties();
    static uint32_t haut[256 * 192], bas[256 * 192], h2[256 * 192], b2[256 * 192];
    uint32_t n_ds = tako_ecrans(0, haut, bas);
    tirer(0.5);
    VERIFIER(moteur_trames_sorties() == rendues, "hors de scène, TakoTakt DS a calculé %u trames",
             (unsigned)(moteur_trames_sorties() - rendues));
    VERIFIER(tako_ecrans(n_ds, h2, b2) == n_ds, "hors de scène, TakoTakt DS redessine");
    uint32_t n_lab = lab_ecrans(0, haut, bas);
    VERIFIER(n_lab > 0 && non_noirs(haut) > 1000 && non_noirs(bas) > 1000, "les écrans du Lab : %d et %d pixels allumés",
             non_noirs(haut), non_noirs(bas));
    {
        static uint16_t h[256 * 192], l[256 * 192];
        for (int i = 0; i < 256 * 192; i++)
        {
            h[i] = rgb15(haut[i]);
            l[i] = rgb15(bas[i]);
        }
        png_ecrire(captures, h, l, 2);
    }
    // Sa liste de dessin, ce que la coque redessine : le fond d'abord, des textes.
    {
        static tako_element_t elements[TAKO_ELEMENTS_MAX];
        static char textes[TAKO_TEXTES_MAX];
        for (int e = 0; e < 2; e++)
        {
            uint32_t numero = 0;
            tako_etat_t etat = { { 0, 0, 0, 0 }, 0, 0, false };
            int nb = lab_liste(e, &numero, elements, TAKO_ELEMENTS_MAX, textes, TAKO_TEXTES_MAX, &etat), ecrits = 0;
            for (int i = 0; i < nb; i++)
                ecrits += elements[i].op == TAKO_E_TEXTE && elements[i].b > 0;
            VERIFIER(nb > 10 && numero && elements[0].op == TAKO_E_RECT && elements[0].l == 256 && ecrits >= 3,
                     "la liste de l'écran %d du Lab : %d éléments, %d textes", e, nb, ecrits);
        }
    }
    lab_bilan_t au_depart = lab_essai_son();
    VERIFIER(!strcmp(au_depart.nom, "Pad chaud"), "le Lab démarre sur « %s »", au_depart.nom);
    // Y : l'accord d'essai, tenu.
    jeux_touches(TAKO_Y);
    fort = tirer(0.8);
    VERIFIER(fort > 0.01f && lab_essai_voix() > 0, "Y tenu dans le Lab : %f au plus fort, %d voix", fort, lab_essai_voix());
    jeux_touches(0);
    tirer(0.3);

    titre("ce que la coque dit au Lab : deux doigts, un casque ; ce qu'il lui demande");
    const char *rate = NULL;
    int passees = lab_essai_pince(&rate);
    VERIFIER(passees == 9 && !rate, "le pincement : %d vérifications sur 9, la première ratée : %s", passees, rate ? rate : "");
    VERIFIER(!lab_essai_casque(), "un casque avant que la coque n'ait rien dit");
    lab_casque(true);
    VERIFIER(lab_essai_casque(), "le casque branché ne se voit pas");
    lab_casque(false);
    VERIFIER(!lab_essai_casque(), "le casque débranché se voit encore");
    VERIFIER(!lab_essai_coque(COQUE_PRESENTE, NULL), "une coque avant qu'elle ne soit branchée");
    tako_coque_brancher(demande_ds);
    lab_coque_brancher(demande_lab);
    VERIFIER(lab_essai_coque(COQUE_IMPORTER, NULL) && demandes_lab == 1 && derniere == TAKO_COQUE_IMPORTER,
             "le Lab importe : %d demandes, la %d", demandes_lab, derniere);
    VERIFIER(lab_essai_coque(COQUE_PARTAGER, "sons/ma_voix.son") && demandes_lab == 2 && derniere == TAKO_COQUE_PARTAGER
                 && !strcmp(dernier, "sons/ma_voix.son") && demandes_ds == 0,
             "le Lab partage : %d demandes, la %d, « %s », %d chez TakoTakt DS", demandes_lab, derniere, dernier, demandes_ds);
    VERIFIER(coque_demander(COQUE_IMPORTER_DOSSIER, NULL) && demandes_ds == 1 && demandes_lab == 2,
             "TakoTakt DS demande : %d chez lui, %d chez le Lab", demandes_ds, demandes_lab);

    titre("le Lab enregistre : un patch, un sample rendu, une prise au micro de l'app");
    lab_bilan_t patch = lab_essai_patch("Brume", "Brume large", 80);
    VERIFIER(patch.ok && !patch.sample && !strcmp(patch.fichier, "brume_large") && present("brume_large"),
             "le patch : écrit %d, sample %d, « %s »", patch.ok, patch.sample, patch.fichier);
    lab_bilan_t rendu = lab_essai_rendu("Pad chaud", "Aurora lab", 1);
    VERIFIER(rendu.ok && rendu.sample && rendu.zones == 1 && rendu.poids > 10000 && present("aurora_lab"),
             "le sample rendu : écrit %d, sample %d, %d zones, %u octets", rendu.ok, rendu.sample, rendu.zones,
             (unsigned)rendu.poids);
    tirer(0.3);
    VERIFIER(lab_essai_micro_ouvrir() && micro_ouvertures == 1 && micro_est_ouvert, "le micro : %d ouvertures demandées",
             micro_ouvertures);
    for (int i = 0; i < 4; i++)
    {
        micro_donner(0.15, false);      // le micro se pose : du souffle
        lab_essai_micro_avancer();
    }
    lab_essai_micro_prendre();
    uint32_t prises = 0;
    for (int i = 0; i < 12; i++)
    {
        micro_donner(0.15, i >= 1 && i < 11);
        prises = lab_essai_micro_avancer();
    }
    VERIFIER(lab_micro_freq() > 32728 && lab_micro_freq() < 32729 && prises > 55000 && prises < 62000,
             "la prise, à %.1f Hz : %u trames pour 1,8 s", lab_micro_freq(), (unsigned)prises);
    lab_bilan_t prise = lab_essai_micro_garder("Ma voix");
    VERIFIER(prise.ok && prise.sample && prise.zones == 1 && prise.poids > 40000 && present("ma_voix"),
             "la prise : écrite %d, sample %d, %d zones, %u octets", prise.ok, prise.sample, prise.zones,
             (unsigned)prise.poids);
    VERIFIER(micro_fermetures == 1 && !micro_est_ouvert, "la prise gardée, le micro reste ouvert (%d fermetures)",
             micro_fermetures);
    tirer(0.2);

    titre("retour dans TakoTakt DS : la vue restée ouverte montre la famille Carte, chaque son se donne et s'entend");
    jeux_choisir(JEU_DS);
    tirer(0.5);
    d = ds();
    VERIFIER(jeux_courant() == JEU_DS && d.page == PAGE_SON && d.sons == page_carte && !d.joue,
             "TakoTakt DS au retour : page %d, vue %d, lecture %d", d.page, d.sons, d.joue);
    VERIFIER(d.nb_carte == 3, "%d sons sur la carte au lieu de 3", d.nb_carte);
    VERIFIER(d.decrochages == 0, "%u décrochages de TakoTakt DS", (unsigned)d.decrochages);
    bool vus[3] = { false, false, false };
    int place_rendu = -1;
    for (int i = 0; i < 3; i++)
    {
        // Un toucher le fait entendre, le second le donne.
        if (!toucher(W_PREREGLAGE, i) || !poser(W_PREREGLAGE, i))
        {
            VERIFIER(false, "pas de son à la place %d de la carte", i);
            continue;
        }
        fort = tirer(0.7);
        d = ds();
        jeux_stylet(false, pose_x, pose_y);
        tirer(0.4);
        if (!strcmp(d.nom, "Brume large"))
        {
            vus[0] = true;
            VERIFIER(d.etat == SAMPLE_AUCUN && !memcmp(&d.patch, &patch.patch, sizeof(patch_t)) && fort > 0.005f,
                     "Brume large : sample %d, le patch %s, %f au plus fort", d.etat,
                     memcmp(&d.patch, &patch.patch, sizeof(patch_t)) ? "n'est pas celui du Lab" : "est le bon", fort);
        }
        else if (!strcmp(d.nom, "Aurora lab"))
        {
            vus[1] = true;
            place_rendu = i;
            VERIFIER(d.etat == SAMPLE_PRET && d.zones == rendu.zones && d.poids == rendu.poids
                         && !memcmp(&d.patch, &rendu.patch, sizeof(patch_t)) && fort > 0.005f,
                     "Aurora lab : état %d, %d zones, %u octets (le Lab : %u), %f au plus fort", d.etat, d.zones,
                     (unsigned)d.poids, (unsigned)rendu.poids, fort);
        }
        else if (!strcmp(d.nom, "Ma voix"))
        {
            vus[2] = true;
            VERIFIER(d.etat == SAMPLE_PRET && d.zones == 1 && d.frequence == SAMPLE_FREQ_PLEINE && d.poids == prise.poids
                         && !memcmp(&d.patch, &prise.patch, sizeof(patch_t)) && fort > 0.005f,
                     "Ma voix : état %d, %d zones, %u octets (le Lab : %u), %f au plus fort", d.etat, d.zones,
                     (unsigned)d.poids, (unsigned)prise.poids, fort);
        }
        else
        {
            VERIFIER(false, "la place %d de la carte donne « %s »", i, d.nom);
        }
    }
    VERIFIER(vus[0] && vus[1] && vus[2], "vus dans la famille Carte : le patch %d, le sample rendu %d, la prise %d", vus[0],
             vus[1], vus[2]);

    titre("un sample refait dans le Lab sous le même nom : la piste joue le nouveau au retour");
    VERIFIER(place_rendu >= 0 && toucher(W_PREREGLAGE, place_rendu) && toucher(W_PREREGLAGE, place_rendu),
             "Aurora lab ne se redonne pas");
    d = ds();
    VERIFIER(!strcmp(d.nom, "Aurora lab") && d.zones == 1, "la piste joue « %s », %d zones", d.nom, d.zones);
    jeux_choisir(JEU_LAB);
    tirer(0.3);
    lab_bilan_t reste = lab_essai_son();
    VERIFIER(!strcmp(reste.nom, "Ma voix") && reste.sample, "le son en cours du Lab n'est plus le sien : « %s »", reste.nom);
    lab_bilan_t refait = lab_essai_rendu("Pad chaud", "Aurora lab", 2);
    VERIFIER(refait.ok && refait.zones == 2 && !strcmp(refait.fichier, "aurora_lab"), "refait : écrit %d, %d zones, « %s »",
             refait.ok, refait.zones, refait.fichier);

    titre("le micro ouvert se ferme quand le Lab sort de scène, et se rouvre à son retour");
    VERIFIER(lab_essai_micro_ouvrir() && micro_ouvertures == 2, "le micro : %d ouvertures", micro_ouvertures);
    jeux_choisir(JEU_DS);
    tirer(0.5);
    VERIFIER(micro_fermetures == 2 && !micro_est_ouvert, "le Lab sorti de scène, le micro reste ouvert (%d fermetures)",
             micro_fermetures);
    d = ds();
    VERIFIER(!strcmp(d.nom, "Aurora lab") && d.etat == SAMPLE_PRET && d.zones == 2 && d.poids == refait.poids,
             "au retour, la piste joue « %s » : état %d, %d zones, %u octets (le Lab : %u)", d.nom, d.etat, d.zones,
             (unsigned)d.poids, (unsigned)refait.poids);
    VERIFIER(d.nb_carte == 3 && d.decrochages == 0, "%d sons sur la carte, %u décrochages", d.nb_carte,
             (unsigned)d.decrochages);
    jeux_choisir(JEU_LAB);
    tirer(0.3);
    VERIFIER(micro_ouvertures == 3 && micro_est_ouvert, "le Lab revenu, le micro ne se rouvre pas (%d ouvertures)",
             micro_ouvertures);
    micro_donner(0.1, false);
    lab_bilan_t rien = lab_essai_micro_garder("Rien");
    VERIFIER(!rien.ok && micro_fermetures == 3, "une prise sans rien : écrite %d, %d fermetures", rien.ok, micro_fermetures);
    // Aller et retour sans attendre : celui qu'on rappelle pendant qu'il sort
    // finit de sortir d'abord.
    for (int i = 0; i < 6; i++)
        jeux_choisir(i & 1 ? JEU_LAB : JEU_DS);
    tirer(0.5);
    VERIFIER(jeux_courant() == JEU_LAB && !strcmp(lab_essai_son().nom, "Aurora lab"), "après six allers et retours : jeu %d",
             jeux_courant());
    jeux_choisir(JEU_DS);
    tirer(0.5);
    d = ds();
    VERIFIER(d.page == PAGE_SON && !strcmp(d.nom, "Aurora lab") && d.etat == SAMPLE_PRET, "TakoTakt DS à la fin : page %d, « %s »",
             d.page, d.nom);

    titre("un nuage réglé dans le Lab joue en nuage dans TakoTakt DS ; un kit de quatre prises, touche par touche");
    jeux_choisir(JEU_LAB);
    tirer(0.3);
    lab_bilan_t nuage = lab_essai_nuage("Nuage lab");
    VERIFIER(nuage.ok && nuage.sample && nuage.zones == 1 && present("nuage_lab"), "le nuage : écrit %d, %d zones", nuage.ok,
             nuage.zones);
    lab_bilan_t kit = lab_essai_kit("Kit lab", 4);
    VERIFIER(kit.ok && kit.sample && kit.zones == 4 && present("kit_lab"), "le kit : écrit %d, %d zones", kit.ok, kit.zones);
    jeux_choisir(JEU_DS);
    tirer(0.5);
    VERIFIER(donner("Nuage lab"), "Nuage lab n'est pas dans la famille Carte");
    d = ds();
    VERIFIER(!strcmp(d.nom, "Nuage lab") && d.etat == SAMPLE_PRET && d.frequence == SAMPLE_FREQ_PLEINE,
             "la piste joue « %s » : état %d, à %d Hz", d.nom, d.etat, d.frequence);
    jouer(0, 60, 100);
    fort = tirer(0.6);
    jeu_t j = { 0, 0, 0, 0, -1 };
    console_appeler(grains_ici, &j);
    jouer(0, 60, 0);
    tirer(0.6);
    VERIFIER(j.grains > 0 && j.tete >= 0 && fort > 0.005f, "pas de nuage : %d grains, la tête à %d, %f au plus fort", j.grains,
             j.tete, fort);
    VERIFIER(donner("Kit lab"), "Kit lab n'est pas dans la famille Carte");
    d = ds();
    VERIFIER(!strcmp(d.nom, "Kit lab") && d.etat == SAMPLE_PRET && d.zones == 4 && d.poids == kit.poids,
             "la piste joue « %s » : état %d, %d zones", d.nom, d.etat, d.zones);
    for (int k = 0; k < 4; k++)
    {
        jouer(0, 60 + k, 110);
        tirer(0.3);
        jouer(0, 60 + k, 0);
        int meilleure = 0;
        for (int i = 1; i < 4; i++)
            if (raie(lab_essai_kit_freq(i)) > raie(lab_essai_kit_freq(meilleure)))
                meilleure = i;
        VERIFIER(meilleure == k && raie(lab_essai_kit_freq(k)) > 0.005, "la touche %d joue la prise %d (%f)", 60 + k, meilleure,
                 raie(lab_essai_kit_freq(k)));
        tirer(0.8);
    }

    titre("un KIT et une LOOP du Lab : un coup, une tranche par touche, l'accord compris");
    jeux_choisir(JEU_LAB);
    tirer(0.3);
    for (int boucle = 0; boucle < 2; boucle++)
    {
        const char *nom = boucle ? "Break lab" : "Coups lab";
        lab_bilan_t b = lab_essai_type(nom, boucle, 4);
        VERIFIER(b.ok && b.sample && b.zones == 4 && present(boucle ? "break_lab" : "coups_lab"), "« %s » : écrit %d, %d zones", nom, b.ok,
                 b.zones);
        VERIFIER(boucle || b.touche == 36, "le premier coup est sur %d", b.touche);
        jeux_choisir(JEU_DS);
        tirer(0.5);
        VERIFIER(donner(nom), "« %s » n'est pas dans la famille Carte", nom);
        d = ds();
        VERIFIER(!strcmp(d.nom, nom) && d.etat == SAMPLE_PRET && d.zones == 4 && d.poids == b.poids, "la piste joue « %s » : état %d, %d zones",
                 d.nom, d.etat, d.zones);
        for (int k = 0; k < 4; k++)
        {
            const double f = lab_essai_kit_freq(k) * (!boucle && k == 1 ? 2 : 1);
            jouer(0, b.touche + k, 110);
            tirer(0.3);
            jouer(0, b.touche + k, 0);
            double autres = 0;
            for (int i = 0; i < 4; i++)
                if (i != k && raie(lab_essai_kit_freq(i)) > autres)
                    autres = raie(lab_essai_kit_freq(i));
            VERIFIER(raie(f) > 0.005 && raie(f) > 4 * autres, "« %s », la touche %d : %f à %.0f Hz, %f ailleurs", nom, b.touche + k, raie(f), f,
                     autres);
            tirer(0.8);
        }
        jeux_choisir(JEU_LAB);
        tirer(0.3);
    }
    jeux_choisir(JEU_DS);
    tirer(0.5);

    titre("une table, une corde, une bande, une note, des mots, un nuage et une nappe du Lab : TakoTakt DS les joue, justes");
    static const struct
    {
        const char *nom, *fichier;
        int zones, cycles;
        struct { int touche; double freq; } notes[2];
    } MATIERES[] =
    {
        [LAB_VAGUE] = { "Vague lab", "vague_lab", 1, 64, { { 64, 329.63 }, { 57, 220 } } },
        [LAB_CORDE] = { "Corde lab", "corde_lab", 4, 0, { { 57, 220 }, { 69, 440 } } },
        [LAB_BANDE] = { "Bande lab", "bande_lab", 1, 0, { { 64, 164.81 }, { 76, 329.63 } } },     // SPEED 50 : l'octave d'en dessous
        [LAB_AIR] = { "Air lab", "air_lab", 1, 0, { { 64, 329.63 }, { 57, 220 } } },
        [LAB_MOTS] = { "Appel lab", "appel_lab", 1, 0, { { 64, 329.63 }, { 57, 220 } } },
        [LAB_NUAGE] = { "Brume lab", "brume_lab", 1, 0, { { 64, 329.63 }, { 57, 220 } } },
        [LAB_NAPPE] = { "Calme lab", "calme_lab", 1, 0, { { 64, 329.63 }, { 57, 220 } } },
    };
    for (int m = LAB_VAGUE; m <= LAB_NAPPE; m++)
    {
        // (La vue des sons n'en montre que huit à la fois : ceux d'avant s'en vont.)
        if (m > LAB_VAGUE)
        {
            char ch[1300];
            snprintf(ch, sizeof(ch), "%s/Documents/takotakt/sons/%s.son", racine, MATIERES[m - 1].fichier);
            VERIFIER(remove(ch) == 0, "« %s » ne s'ôte pas", MATIERES[m - 1].fichier);
        }
        const char *nom = MATIERES[m].nom;
        jeux_choisir(JEU_LAB);
        tirer(0.3);
        lab_bilan_t b = lab_essai_matiere(nom, m);
        VERIFIER(b.ok && b.sample && b.zones == MATIERES[m].zones && b.cycles == MATIERES[m].cycles && present(MATIERES[m].fichier),
                 "« %s » : écrit %d, %d zones, %d cycles", nom, b.ok, b.zones, b.cycles);
        VERIFIER(m == LAB_CORDE || b.touche == 64, "« %s » : ROOT à %d", nom, b.touche);
        jeux_choisir(JEU_DS);
        tirer(0.5);
        VERIFIER(donner(nom), "« %s » n'est pas dans la famille Carte", nom);
        d = ds();
        VERIFIER(!strcmp(d.nom, nom) && d.etat == SAMPLE_PRET && d.zones == b.zones && d.cycles == b.cycles && d.poids == b.poids,
                 "la piste joue « %s » : état %d, %d zones, %d cycles", d.nom, d.etat, d.zones, d.cycles);
        // Un nuage part dans sa nappe (Départ › Boucle) ; tout autre son, de son début.
        VERIFIER((b.nappe > 0) == (m == LAB_NUAGE) && d.patch.p[P_MIX] == (m == LAB_NUAGE ? DEPART_BOUCLE : 0), "« %s » : départ %d, %u octets de nappe",
                 nom, d.patch.p[P_MIX], (unsigned)b.nappe);
        tirer(0.8);
        for (int k = 0; k < 2; k++)
        {
            const double f = MATIERES[m].notes[k].freq, demi_ton = pow(2, 1 / 12.0);
            jouer(0, MATIERES[m].notes[k].touche, 110);
            tirer(0.35);
            jouer(0, MATIERES[m].notes[k].touche, 0);
            VERIFIER(raie(f) > 0.005 && raie(f) > 5 * raie(f * demi_ton) && raie(f) > 5 * raie(f / demi_ton) && raie(f) > 5 * raie(f / 2),
                     "« %s », la touche %d : %f à %.0f Hz, %f et %f aux demi-tons voisins", nom, MATIERES[m].notes[k].touche, raie(f), f,
                     raie(f / demi_ton), raie(f * demi_ton));
            tirer(0.8);
        }
        // Les grains : l'iPhone en joue pour des mots et un nuage, pas pour le reste.
        jeu_t g = { 0, 0, 0, 0, -1 };
        jouer(0, 64, 110);
        tirer(0.2);
        console_appeler(grains_ici, &g);
        jouer(0, 64, 0);
        tirer(0.8);
        VERIFIER((g.grains > 0) == (m == LAB_MOTS || m == LAB_NUAGE), "« %s » : %d grains", nom, g.grains);
        if (m == LAB_NUAGE)
        {
            // Comme sur la DS, sans les grains : la note part dans la nappe, tient tant
            // qu'on la tient (la prise dure une seconde), à sa hauteur.
            const int prise = (int)((b.poids - b.nappe) / sizeof(int16_t));
            console_appeler(sans_grains_ici, &g);
            jouer(0, 64, 110);
            tirer(0.05);
            console_appeler(place_ici, &g);
            tirer(2);
            VERIFIER(g.tete >= prise, "la note part à la trame %d, la nappe est après %d", g.tete, prise);
            VERIFIER(raie(329.63) > 0.005 && raie(329.63) > 5 * raie(311.13) && raie(329.63) > 5 * raie(349.23), "la nappe : %f à 330 Hz", raie(329.63));
            jouer(0, 64, 0);
            tirer(0.8);
        }
    }
    // La vue des sons n'en montre que huit à la fois (donner) : la suite n'en a pas besoin.
    VERIFIER(donner("Coups lab"), "la piste ne reprend pas « Coups lab »");
    char dernier_son[1300];
    snprintf(dernier_son, sizeof(dernier_son), "%s/Documents/takotakt/sons/%s.son", racine, MATIERES[LAB_NAPPE].fichier);
    VERIFIER(remove(dernier_son) == 0, "la nappe ne s'ôte pas");
    // (Une vue rouverte relit la carte.)
    toucher(W_ONGLET, PAGE_SON);
    VERIFIER(ouvrir_carte(), "la vue des sons ne se rouvre pas : %d", ds().sons);

    titre("le kit donné à un fût : sa première prise, à sa fréquence");
    VERIFIER(toucher(W_PISTE, PISTE_BATTERIE) && toucher(W_FUT, FUT_CAISSE) && toucher(W_BOUTON, B_FUT_SAMPLE),
             "pas de vue des sons pour la caisse");
    VERIFIER(donner("Kit lab"), "Kit lab n'est pas offert au fût");
    d = ds();
    VERIFIER(d.fut_zones == 4, "la caisse n'a pas le kit : %d zones", d.fut_zones);
    tirer(0.6);
    jouer(PISTE_BATTERIE, FUT_CAISSE, 110);
    tirer(0.3);
    VERIFIER(raie(lab_essai_kit_freq(0)) > 0.005 && raie(lab_essai_kit_freq(0)) > 10 * raie(lab_essai_kit_freq(1)),
             "la caisse joue : %f à la première prise, %f à la seconde", raie(lab_essai_kit_freq(0)), raie(lab_essai_kit_freq(1)));
    tirer(0.4);

    // La basse en nuage, et le projet sur la carte : ce qu'une DS ouvrira (« garder »).
    VERIFIER(toucher(W_PISTE, PISTE_BASSE) && ouvrir_carte() && donner("Nuage lab"), "la basse ne prend pas le nuage : piste %d, vue %d",
             ds().piste, ds().sons);
    VERIFIER(toucher(W_ONGLET, PAGE_REGLAGES), "pas de Réglages");
    VERIFIER(toucher(W_SECTION, SECTION_PROJET) && toucher(W_BOUTON, B_ENREGISTRER) && toucher(W_BOUTON, B_CLAVIER_OK),
             "pas de Réglages › Projet › Enregistrer");
    VERIFIER(carte_a("projets/demo.sds"), "le projet ne s'enregistre pas");

    titre("ce que TakoTakt DS rend arrive dans IMPORT, et devient une prise du Lab");
    VERIFIER(toucher(W_SECTION, SECTION_RENDUS) && toucher(W_BOUTON, B_RENDUS + 3),
             "pas de Reprendre dans Réglages › Rendus");
    for (int i = 0; i < 60 && rendu_projet_en_cours(); i++)
        tirer(0.5);
    VERIFIER(rendu_projet_etat() == RENDU_FINI && !strncmp(rendu_projet_fichier(), DOSSIER_IMPORT "/", strlen(DOSSIER_IMPORT) + 1),
             "le rendu : état %d, « %s »", rendu_projet_etat(), rendu_projet_fichier());
    char wav[64];
    snprintf(wav, sizeof(wav), "%s", rendu_projet_fichier() + strlen(DOSSIER_IMPORT) + 1);
    const uint32_t trames = rendu_projet_trames();
    jeux_choisir(JEU_LAB);
    tirer(0.5);
    const lab_import_t recu = lab_essai_importer(wav);
    VERIFIER(recu.liste && recu.ok && !recu.refus && recu.canaux == 2 && recu.frequence == SAMPLE_FREQ_PLEINE
                 && recu.trames == trames && recu.prise == trames,
             "« %s » dans IMPORT : montré %d, pris %d, refus %d, %d canaux, %u Hz, %u trames sur %u, la prise %u", wav,
             recu.liste, recu.ok, recu.refus, recu.canaux, (unsigned)recu.frequence, (unsigned)recu.trames, (unsigned)trames,
             (unsigned)recu.prise);
    jeux_choisir(JEU_DS);
    tirer(0.3);
    d = ds();
    VERIFIER(d.decrochages == 0, "%u décrochages à la fin", (unsigned)d.decrochages);
    VERIFIER(hors == 0, "%d trames hors de [-1, 1]", hors);
    VERIFIER(liste_essai_ecarts() == 0, "%d listes de dessin ne redonnent pas l'écran", liste_essai_ecarts());
    int ecarts_lab = 0, listes_lab = lab_essai_listes(&ecarts_lab);
    VERIFIER(listes_lab > 20 && ecarts_lab == 0, "le Lab : %d listes rejouées, %d ne redonnent pas l'écran", listes_lab,
             ecarts_lab);

    printf("%d essais, %d échecs\n", essais, echecs);
    if (!garder)
    {
        vider(racine);
        rmdir(racine);
    }
    return echecs ? 1 : 0;
}
