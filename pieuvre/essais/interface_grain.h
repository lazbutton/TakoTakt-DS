// Essai d'interface, fiche E10 de PLAN-SAMPLER.md (../source/ui/lot_grain.h) :
// l'onglet Grain de la page Son, et ce que le projet donne au synthé.
//
// Un fragment d'interface.c, qui l'inclut juste avant main : tout ce qu'il
// définit plus haut se voit d'ici.
//
// Sur une machine forte (interface_32, liste_32) : l'onglet se règle au stylet
// et aux touches, et s'entend. Sur la DS (interface, liste) : il n'existe pas,
// un nuage se joue d'un trait et l'écran le dit une fois ; un miroir y montre
// celui de son chef. Ces écrans-là, la DS les garde dans
// captures/grain-miroir.bin, et la machine forte, qui passe après elle, y
// compare les siens, au pixel près.

#include <math.h>

#define grain_lire grain_lire_du_moteur
#include "../../source/coeur/grain.h"
#undef grain_lire

enum { G_SENS = F_GRAIN_PLUS, G_SECOND };       // ses deux champs hors du bloc
#define CHAMP_G(octet) (F_GRAIN + (octet))

// Les sons de l'essai, d'une zone, à la fréquence de la DS. « Onde », un sinus
// de 341 Hz qui s'éteint en une seconde ; « Fine », deux octaves plus haut,
// égale ; « Grêle », Onde avec le nuage Pluie dans son fichier ; « Mesure »,
// Onde avec un tempo ; « Tables », 64 cycles d'un sinus à un carré.
#define SON_TRAMES 32728

static void poser_grain(const char *nom, int periode, bool egale, const uint8_t *nuage, const fson_tempo_t *tempo,
                        const fson_table_t *table)
{
    int16_t *ech = malloc(SON_TRAMES * sizeof(int16_t));
    for (int i = 0; i < SON_TRAMES; i++)
    {
        float s = sinf(6.2831853f * (float)(i % periode) / (float)periode);
        if (table)
        {
            float k = (float)(i / periode) / (float)table->nb_cycles;
            s = s * (1 - k) + (i % periode < periode / 2 ? 0.8f : -0.8f) * k;
        }
        ech[i] = (int16_t)(12000 * s * (egale ? 1.0f : 1.0f - 0.9f * (float)i / SON_TRAMES));
    }
    patch_t p = patch_aurora();
    fson_sample_t s = { .frequence = FSON_FREQ_HAUTE, .canaux = 1, .nb_zones = 1,
                        .zones = { { .racine = 60, .derniere = 127, .tete = SON_TRAMES } } };
    fson_son_t f = { .nom = nom, .patch = &p, .sample = &s, .zones = { ech }, .grain = nuage, .tempo = tempo,
                     .table = table };
    son_n = 0;
    VERIFIER(fson_ecrire(&f, son_ecrire, NULL) == FSON_OK, "%s ne s'écrit pas", nom);
    char fichier[FICHIER_MAX];
    projet_fichier_de(nom, fichier);
    faux_son(fichier, son_octets, son_n);
    free(ech);
}

static void sons_du_grain(void)
{
    static const fson_tempo_t TEMPO = { .milli_bpm = 120000, .temps = 2 };
    static const fson_table_t TABLE = { .cycle = 512, .nb_cycles = 63 };
    uint8_t pluie[GRAIN_OCTETS] = { 0 };
    grain_prereglage(NUAGE_PLUIE, pluie);
    poser_grain("Onde", 96, false, NULL, NULL, NULL);
    poser_grain("Fine", 24, true, NULL, NULL, NULL);
    poser_grain("Grele", 96, false, pluie, NULL, NULL);
    poser_grain("Mesure", 96, false, NULL, &TEMPO, NULL);
    poser_grain("Tables", 512, true, NULL, NULL, &TABLE);
}

// Donne à la piste choisie le son de la carte de ce nom, comme à l'écran : la
// vue des sons, sa page, le son.
static void donner_g(const char *nom)
{
    static fiche_lab_t l[SONS_LAB_MAX];
    int n = stockage_lister_sons(l, SONS_LAB_MAX, NULL), k = -1;
    for (int i = 0; i < n; i++)
        if (!strcmp(l[i].entete.nom, nom))
            k = i;
    VERIFIER(k >= 0, "pas de son « %s »", nom);
    if (ui_essai_sons() < 0)
        toucher(W_BOUTON, B_SONS);
    for (int i = 0; i < 60 && ui_essai_sons() != (NB_PREREGLAGES + 7) / 8 + k / 8; i++)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, k % 8); // le premier toucher fait entendre
    toucher(W_PREREGLAGE, k % 8); // le second donne
    toucher(W_BOUTON, B_SONS);
    attendre(40);
}

// Une note tenue sur la piste, « trames » trames après l'avoir jouée ; puis
// lâchée, et le silence attendu.
static void jouer_note_g(int piste, int16_t *son, int trames)
{
    seq_note_directe(piste, 60, 100);
    for (int i = 0; i < trames; i += 512)
        moteur_rendre(son + 2 * i, 512);
    seq_note_directe(piste, 60, 0);
    static int16_t reste[2 * 512];
    for (int i = 0; i < 600 && (synthe_voix_actives() || i < 4); i++)
        moteur_rendre(reste, 512);
}

#define NOTE_TRAMES (32 * 512)
static int16_t note_a_g[2 * NOTE_TRAMES], note_b_g[2 * NOTE_TRAMES];

static int energie_g(const int16_t *a)
{
    double r = 0;
    for (int i = 0; i < 2 * NOTE_TRAMES; i++)
        r += (double)a[i] * a[i];
    return (int)sqrt(r / (2 * NOTE_TRAMES));
}

// Le miroir

#define PAGES_MIROIR 6
static page_miroir_t pages_grain[PAGES_MIROIR];

static void mener_g(void)
{
    C.wifi = 2;
    C.ens_box = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_MENER);
    faux_membres(1);
    faux_miroir(true);
    attendre(10);
}

static void ne_plus_mener_g(void)
{
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_QUITTER);
    toucher(W_BOUTON, B_QUITTER);
    faux_miroir(false);
    faux_membres(0);
    attendre(4);
}

static void suivre_g(const projet_t *p, const uint8_t *vue)
{
    C.wifi = 2;
    C.ens_box = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    C.chef_ip[0] = 192;
    C.chef_ip[1] = 168;
    C.chef_ip[2] = 1;
    C.chef_ip[3] = 20;
    faux_chef_miroir(p, vue);
    toucher(W_BOUTON, B_MIROIR);
    attendre(16);
    VERIFIER(seq_role() == ENS_MIROIR && !memcmp(&P, p, sizeof(P)), "pas en miroir : rôle %d", seq_role());
}

static void ne_plus_suivre_g(void)
{
    for (int i = 0; i < 62; i++)
        image(KEY_SELECT, false, 0, 0);
    image(0, false, 0, 0);
    attendre(2);
    VERIFIER(seq_role() == ENS_SEUL, "le miroir n'est pas quitté : rôle %d", seq_role());
    C.ens_box = 0;
    reseau_couper();
    attendre(2);
}

// Ce que la DS montre en miroir, gardé pour la machine forte : le projet et la
// vue d'un chef, les deux écrans.
#define FICHIER_MIROIR "captures/grain-miroir.bin"
typedef struct
{
    projet_t p;
    uint8_t vue[ENS_VUE];
    uint16_t bas[HAUTEUR * LARGEUR], haut[HAUTEUR * LARGEUR];
} ecran_garde_t;

#if !MACHINE_FORTE

// Joue la note d'un projet dont la première piste a ce nuage, depuis un synthé
// tout neuf.
static void note_du_nuage_g(const uint8_t *bloc, int16_t *son)
{
    demarrer();
    sons_du_grain();
    strcpy(P.samples[0], "onde");
    P.pistes[0].patch = patch_aurora();
    P.pistes[0].patch.p[P_DEMITONS] = 24;
    P.pistes[0].patch.p[P_DESACCORD] = 50;
    P.pistes[0].patch.p[P_MIX] = 0;
    memcpy(P.grains[0], bloc, GRAIN_OCTETS);
    synthe_patch(0, &P.pistes[0].patch);
    seq_appliquer();
    attendre(4);
    jouer_note_g(0, son, NOTE_TRAMES);
}

static void essai_grain(void)
{
    titre("grain, sur la DS : pas d'onglet ; un son à nuage se joue d'un trait, et c'est dit une fois");
    demarrer();
    sons_du_grain();
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != 0)
        toucher(W_PISTE, 0);
    uint8_t pluie[GRAIN_OCTETS] = { 0 }, rien[GRAIN_OCTETS] = { 0 };
    grain_prereglage(NUAGE_PLUIE, pluie);
    donner_g("Grele");
    VERIFIER(!memcmp(P.grains[0], pluie, GRAIN_OCTETS), "le nuage du fichier n'est pas dans le projet");
    VERIFIER(!present(W_GROUPE, GROUPE_GRAIN) && present(W_GROUPE, GROUPE_PIANO), "un onglet Grain sur la DS");
    VERIFIER(strstr(ui_essai_message(), "d'un trait"), "le son donné : « %s »", ui_essai_message());
    verifier_ecrans();
    verifier_projet();
    capture("grain-ds");
    attendre(160);
    VERIFIER(!ui_essai_message()[0], "« %s » se redit", ui_essai_message());

    // Un projet à nuages ouvert le dit, une fois ; un autre, ensuite, aussi.
    projet_t p;
    char fichier[FICHIER_MAX];
    projet_defaut(&p);
    strcpy(p.nom, "Nuageux");
    strcpy(p.samples[1], "onde");
    grain_prereglage(NUAGE_NAPPE, p.grains[1]);
    VERIFIER(stockage_enregistrer("", &p, fichier), "pas enregistré");
    strcpy(p.nom, "Pluvieux");
    grain_prereglage(NUAGE_PLUIE, p.grains[1]);
    VERIFIER(stockage_enregistrer("", &p, fichier), "pas enregistré");
    strcpy(p.nom, "Clair");
    memset(p.grains, 0, sizeof(p.grains));
    VERIFIER(stockage_enregistrer("", &p, fichier), "pas enregistré");
    static const char *const PROJETS[] = { "Nuageux", "Pluvieux", "Clair", "Nuageux" };
    for (int i = 0; i < 4; i++)
    {
        ouvrir_projet(PROJETS[i]);
        attendre(2);
        VERIFIER(!strcmp(P.nom, PROJETS[i]) && !strstr(ui_essai_message(), "d'un trait") == !strcmp(P.nom, "Clair"),
                 "« %s » ouvert : « %s »", P.nom, ui_essai_message());
        verifier_ecrans();
        if (i == 0)
            capture("grain-ds-projet");
        attendre(160);
        VERIFIER(!ui_essai_message()[0], "%s : « %s » se redit", P.nom, ui_essai_message());
    }

    titre("grain, sur la DS : un nuage sonne comme un trait, à l'échantillon près");
    note_du_nuage_g(rien, note_a_g);
    note_du_nuage_g(pluie, note_b_g);
    // (Le moteur garde un bout de bloc d'un appel à l'autre : comparées depuis leur première trame qui sonne.)
    int da = 0, db = 0;
    while (da < BLOC * 4 && !note_a_g[2 * da])
        da++;
    while (db < BLOC * 4 && !note_b_g[2 * db])
        db++;
    VERIFIER(energie_g(note_a_g) > 300 && da < BLOC * 4 && db < BLOC * 4
                 && !memcmp(note_a_g + 2 * da, note_b_g + 2 * db, (NOTE_TRAMES - BLOC * 4) * 2 * sizeof(int16_t)),
             "énergie %d, départs %d et %d", energie_g(note_a_g), da, db);

    titre("grain : un miroir DS montre l'onglet de son chef");
    demarrer();
    sons_du_grain();
    mener_g();
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != 0)
        toucher(W_PISTE, 0);
    donner_g("Onde");
    toucher(W_GROUPE, 0);
    garder_page(&pages_grain[0], "onglet");
    ne_plus_mener_g();
    // Ce qu'écrirait un chef qui a l'onglet : le groupe (l'octet 6 de la vue),
    // et la zone du grain.
    page_miroir_t *g = &pages_grain[0];
    faux_carte(true);           // le miroir n'a pas les sons
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    FILE *f = fopen(FICHIER_MIROIR, "wb");
    VERIFIER(f != NULL, "%s ne s'écrit pas", FICHIER_MIROIR);
    for (int k = 0; k < PAGES_MIROIR; k++)
    {
        uint8_t *v = g->vue + VUE_LOTS;
        g->vue[6] = GROUPE_GRAIN;
        memset(v, 0, VUE_GRAIN);
        v[0] = (uint8_t)(1 | (k == 5) << 1 | 1 << 2);
        v[1] = (uint8_t)(k & 3);
        v[2] = 1;
        v[3] = (uint8_t)(k * 20);
        v[4] = 62;
        strcpy((char *)v + 8, "Fine");
        memset(g->p.grains[0], 0, GRAIN_OCTETS);
        if (k < 4)
            grain_prereglage(k, g->p.grains[0]);
        if (k == 5)
        {
            grain_defaut(g->p.grains[0]);
            g->p.grains[0][G_LECTURE] = LECTURE_TABLE;
            g->p.grains[0][G_PLACE] = 40;
        }
        g->p.grains[0][G_FENETRE_DE] = k == 2 ? 30 : 0;
        strcpy(g->p.samples2[0], "fine");
        if (!k)
            suivre_g(&g->p, g->vue);
        else
            faux_chef_miroir(&g->p, g->vue);
        attendre(6);
        VERIFIER(ui_essai_groupe() == GROUPE_GRAIN && present(W_GROUPE, GROUPE_GRAIN)
                     && present(W_CHAMP, CHAMP_G(G_TAILLE)) == (k == 1) && present(W_CHAMP, CHAMP_G(G_FORME)) == (k == 2)
                     && present(W_CHAMP, CHAMP_G(G_TEMPO)) == (k == 3) && present(W_CHAMP, G_SECOND) == (k == 0)
                     && present(W_CHAMP, G_SENS) == (k == 4) && present(W_BOUTON, B_GRAIN) == (k == 0 || k > 3),
                 "le miroir, vue %d : groupe %d", k, ui_essai_groupe());
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "grain-miroir-ds-%d", k);
        capture(nom);
        static ecran_garde_t e;
        e.p = g->p;
        memcpy(e.vue, g->vue, ENS_VUE);
        memcpy(e.bas, dessin_image(BAS), sizeof(e.bas));
        memcpy(e.haut, dessin_image(HAUT), sizeof(e.haut));
        if (f)
            fwrite(&e, sizeof(e), 1, f);
    }
    if (f)
        fclose(f);
    // Une vue abîmée se borne.
    memset(g->vue + VUE_LOTS, 255, VUE_GRAIN);
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    verifier_ecrans();
    // Avec les fichiers du chef, il joue le nuage d'un trait : dit une fois, pas
    // à chaque réglage du chef.
    grain_defaut(g->p.grains[0]);
    faux_chef_miroir(&g->p, g->vue);
    sons_du_grain();
    samples_oublier();
    attendre(6);
    VERIFIER(samples_etat(0) == SAMPLE_PRET && strstr(ui_essai_message(), "d'un trait"), "le miroir : « %s »",
             ui_essai_message());
    attendre(160);
    g->p.grains[0][G_TAILLE] ^= 1;
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    VERIFIER(!memcmp(P.grains[0], g->p.grains[0], GRAIN_OCTETS) && !ui_essai_message()[0], "réglé par le chef : « %s »",
             ui_essai_message());
    ne_plus_suivre_g();
    VERIFIER(!present(W_GROUPE, GROUPE_GRAIN), "l'onglet reste après le miroir");
    verifier_ecrans();
}

static void cibles_grain(void)
{
}

#else

// La hauteur de ce qu'on entend, en Hz : les passages par zéro, montants, de la
// seconde moitié de la note.
static int hauteur_g(const int16_t *son)
{
    int n = 0;
    for (int i = NOTE_TRAMES / 2 + 1; i < NOTE_TRAMES; i++)
        n += son[2 * i - 2] + son[2 * i - 1] < 0 && son[2 * i] + son[2 * i + 1] >= 0;
    return (int)(n * 32728.5 / (NOTE_TRAMES / 2));
}

// L'écart entre deux notes, en % de la première (en énergie).
static int ecart_notes_g(const int16_t *a, const int16_t *b)
{
    double e = 0, r = 0;
    for (int i = 0; i < 2 * NOTE_TRAMES; i++)
    {
        r += (double)a[i] * a[i];
        e += (double)(a[i] - b[i]) * (a[i] - b[i]);
    }
    return r > 0 ? (int)(100 * e / r) : -1;
}

// L'écran du miroir contre celui-ci : l'écran du bas sous les pastilles (elles
// s'éclairent aux notes, que le faux chef n'envoie pas), et le panneau du son en
// haut.
static void comparer_au_miroir_g(const page_miroir_t *g)
{
    int bas = 0, haut = 0;
    for (int i = 26 * LARGEUR; i < HAUTEUR * LARGEUR; i++)
        bas += dessin_image(BAS)[i] != g->bas[i];
    for (int y = 37; y < 105; y++)
        for (int x = 0; x < 126; x++)
            haut += dessin_image(HAUT)[y * LARGEUR + x] != g->haut[y * LARGEUR + x];
    if (bas || haut)
    {
        char nom[64];
        snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-grain-%s-chef.png", g->nom);
        png_ecrire(nom, g->haut, g->bas, 2);
        snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-grain-%s.png", g->nom);
        png_ecrire(nom, dessin_image(HAUT), dessin_image(BAS), 2);
    }
    VERIFIER(!bas && !haut, "%s : %d pixels du bas et %d du panneau du haut diffèrent", g->nom, bas, haut);
}

// Glisse au stylet de dx pixels sur la case ; lâche vaut faux pour garder le
// stylet posé.
static void glisser_g(int id, int dx, bool lache)
{
    int x, y;
    if (!ui_essai_centre(W_CHAMP, id, &x, &y))
    {
        VERIFIER(0, "pas de champ %d", id);
        return;
    }
    for (int k = 0; k <= 8; k++)
        image(0, true, borner(x + dx * k / 8, 0, 255), y);
    if (lache)
        image(0, false, x, y);
}

// Le son qui se remplit pendant qu'un fichier se lit.
static int remplis_g;
static void remplir_g(void)
{
    static int16_t son[2 * 512];
    moteur_rendre(son, 512);
    remplis_g++;
}

// L'onglet Grain touché jusqu'à la page qui a ce champ.
static void page_du_champ_g(int id)
{
    for (int i = 0; i < 5 && !present(W_CHAMP, id); i++)
        toucher(W_GROUPE, GROUPE_GRAIN);
    VERIFIER(present(W_CHAMP, id), "aucune page n'a le champ %d", id);
}

static void essai_grain(void)
{
    titre("Grain : l'onglet d'une piste à sample, d'un trait puis par grains, au stylet et aux touches");
    demarrer();
    sons_du_grain();
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != 0)
        toucher(W_PISTE, 0);
    VERIFIER(!present(W_GROUPE, GROUPE_GRAIN), "un onglet Grain sans sample");
    donner_g("Onde");
    VERIFIER(present(W_GROUPE, GROUPE_GRAIN), "pas d'onglet Grain");
    toucher(W_GROUPE, GROUPE_GRAIN);
    uint8_t *b = P.grains[0], attendu[GRAIN_OCTETS] = { 0 };
    VERIFIER(present(W_CHAMP, CHAMP_G(G_LECTURE)) && present(W_CHAMP, G_SENS) && present(W_BOUTON, B_GRAIN + NB_NUAGES - 1)
                 && !present(W_CHAMP, CHAMP_G(G_TAILLE)) && !memcmp(b, attendu, GRAIN_OCTETS), "d'un trait : la page");
    verifier_ecrans();
    capture("grain-trait");
    toucher(W_GROUPE, GROUPE_GRAIN);
    VERIFIER(present(W_CHAMP, G_SENS), "d'un trait, l'onglet a une seconde page");
    jouer_note_g(0, note_a_g, NOTE_TRAMES);
    VERIFIER(energie_g(note_a_g) > 300 && abs(hauteur_g(note_a_g) - 341) < 8, "d'un trait : énergie %d, %d Hz", energie_g(note_a_g),
             hauteur_g(note_a_g));
    // Le sens (le lecteur l'écoute avec E11)
    toucher(W_CHAMP, G_SENS);
    toucher(W_CHAMP, G_SENS);
    VERIFIER(P.envers[0] == ENVERS_ALTERNE, "le sens : %d", P.envers[0]);
    verifier_ecrans();
    toucher(W_CHAMP, G_SENS);
    VERIFIER(P.envers[0] == ENVERS_NON, "le sens revenu : %d", P.envers[0]);

    // Touchée, la lecture passe aux grains (le sample n'est pas une table), et
    // revient en gardant le nuage.
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    grain_defaut(attendu);
    VERIFIER(!memcmp(b, attendu, GRAIN_OCTETS) && present(W_CHAMP, G_SECOND), "par grains : lecture %d, taille %d",
             b[G_LECTURE], b[G_TAILLE]);
    verifier_ecrans();
    capture("grain-lecture");
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    VERIFIER(b[G_LECTURE] == LECTURE_TRAIT && b[G_TAILLE] == attendu[G_TAILLE], "revenu au trait : %d, taille %d",
             b[G_LECTURE], b[G_TAILLE]);
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));

    // La tête : elle paraît avec la note, avance, et s'en va.
    seq_note_directe(0, 60, 100);
    attendre(12);
    int grains = 0, tete = synthe_grain_tete(0, &grains);
    VERIFIER(tete > 0 && grains > 0, "une note : tête %d, %d grains", tete, grains);
    verifier_ecrans();
    capture("grain-tete");
    attendre(12);
    VERIFIER(synthe_grain_tete(0, NULL) > tete, "la tête n'avance pas (%d, puis %d)", tete, synthe_grain_tete(0, NULL));
    verifier_ecrans();
    seq_note_directe(0, 60, 0);
    attendre(120);
    VERIFIER(synthe_grain_tete(0, NULL) < 0, "la tête reste");
    verifier_ecrans();

    // Les pages : l'onglet retouché, ou A dessus.
    static const int PREMIERS[4] = { G_TAILLE, G_D_NIVEAU, G_TEMPO, G_LECTURE };
    for (int i = 0; i < 4; i++)
    {
        if (i & 1)
            touche(KEY_A);
        else
            toucher(W_GROUPE, GROUPE_GRAIN);
        VERIFIER(present(W_CHAMP, CHAMP_G(PREMIERS[i])), "la page %d n'a pas l'octet %d", i, PREMIERS[i]);
        verifier_ecrans();
        char nom[24];
        snprintf(nom, sizeof(nom), "grain-page-%d", i);
        capture(nom);
    }
    // Un autre groupe, puis l'onglet : ce qui se joue d'abord.
    toucher(W_GROUPE, 1);
    toucher(W_GROUPE, GROUPE_GRAIN);
    VERIFIER(present(W_CHAMP, CHAMP_G(G_TAILLE)), "rouvert, l'onglet n'est pas sur la taille");

    // Chaque octet du bloc a sa case, et s'y règle dans ses bornes.
    uint32_t vus = 0;
    for (int page = 0; page < 4; page++)
    {
        for (int o = 0; o < NB_G; o++)
        {
            if (!present(W_CHAMP, CHAMP_G(o)) || o == G_LECTURE)
                continue;
            vus |= 1u << o;
            const uint8_t avant = b[o];
            regler(CHAMP_G(o), avant < grain_borne(o) ? KEY_RIGHT : KEY_LEFT);
            const bool eteint = o == G_INT_PART || o == G_MELANGE || o == G_SUIVRE;
            VERIFIER((abs(b[o] - avant) == 1) == !eteint, "l'octet %d : %d, puis %d", o, avant, b[o]);
            verifier_ecrans();
            verifier_projet();
            b[o] = avant;
            seq_appliquer();
            attendre(1);
        }
        toucher(W_GROUPE, GROUPE_GRAIN);
    }
    VERIFIER((vus | 1) == (1u << NB_G) - 1, "des octets sans case : %x", vus);

    titre("Grain : réglé, il s'entend");
    jouer_note_g(0, note_b_g, NOTE_TRAMES);
    VERIFIER(abs(hauteur_g(note_b_g) - 341) < 8 && energie_g(note_b_g) > 300, "le nuage de départ : %d Hz, énergie %d",
             hauteur_g(note_b_g), energie_g(note_b_g));
    // Au stylet, le désaccord ; aux touches, la taille.
    page_du_champ_g(CHAMP_G(G_D_HAUTEUR));
    glisser_g(CHAMP_G(G_D_HAUTEUR), 80, true);
    regler(CHAMP_G(G_TAILLE), KEY_DOWN);
    VERIFIER(b[G_D_HAUTEUR] == 40 && b[G_TAILLE] == attendu[G_TAILLE] - 10, "désaccord %d, taille %d", b[G_D_HAUTEUR],
             b[G_TAILLE]);
    verifier_ecrans();
    capture("grain-regle");
    jouer_note_g(0, note_b_g, NOTE_TRAMES);
    VERIFIER(energie_g(note_b_g) > 200 && ecart_notes_g(note_a_g, note_b_g) > 20, "désaccordé : énergie %d, à %d %% du trait",
             energie_g(note_b_g), ecart_notes_g(note_a_g, note_b_g));
    // Le gel : la tête n'avance plus.
    toucher(W_CHAMP, CHAMP_G(G_GEL));
    seq_note_directe(0, 60, 100);
    attendre(12);
    tete = synthe_grain_tete(0, NULL);
    attendre(12);
    VERIFIER(b[G_GEL] == 1 && tete >= 0 && synthe_grain_tete(0, NULL) == tete, "gelée, la tête va de %d à %d", tete,
             synthe_grain_tete(0, NULL));
    // Plus épais sous la note tenue : plus de grains.
    synthe_grain_tete(0, &grains);
    page_du_champ_g(CHAMP_G(G_EPAIS));
    toucher(W_CHAMP, CHAMP_G(G_EPAIS));
    toucher(W_CHAMP, CHAMP_G(G_EPAIS));
    attendre(20);
    int plus = 0;
    synthe_grain_tete(0, &plus);
    VERIFIER(b[G_EPAIS] == 2 && plus > 2 * grains, "épaisseur %d : %d grains, puis %d", b[G_EPAIS], grains, plus);
    verifier_ecrans();
    capture("grain-epais");
    seq_note_directe(0, 60, 0);
    attendre(120);
    // Ce que l'un éteint chez l'autre.
    page_du_champ_g(CHAMP_G(G_INTERVALLE));
    regler(CHAMP_G(G_INTERVALLE), KEY_RIGHT);
    regler(CHAMP_G(G_INT_PART), KEY_UP);
    VERIFIER(b[G_INTERVALLE] == INTERVALLE_AIGU && b[G_INT_PART] == 60, "intervalle %d, part %d", b[G_INTERVALLE],
             b[G_INT_PART]);
    page_du_champ_g(CHAMP_G(G_TEMPO));
    glisser_g(CHAMP_G(G_TEMPO), 40, true);
    VERIFIER(b[G_TEMPO] == TEMPO_DOUBLE, "tempo %d", b[G_TEMPO]);
    page_du_champ_g(CHAMP_G(G_DENSITE));
    const uint8_t densite = b[G_DENSITE];
    regler(CHAMP_G(G_DENSITE), KEY_UP);
    VERIFIER(b[G_DENSITE] == densite, "la densité se règle sous un tempo");
    verifier_ecrans();
    capture("grain-tempo");

    titre("Grain : les nuages tout faits, la fenêtre gardée");
    page_du_champ_g(CHAMP_G(G_FENETRE_DE));
    glisser_g(CHAMP_G(G_FENETRE_DE), 60, true);
    regler(CHAMP_G(G_FENETRE_A), KEY_DOWN);
    VERIFIER(b[G_FENETRE_DE] == 30 && b[G_FENETRE_A] == 117, "la fenêtre : %d à %d", b[G_FENETRE_DE], b[G_FENETRE_A]);
    verifier_ecrans();
    capture("grain-fenetre");
    page_du_champ_g(CHAMP_G(G_LECTURE));
    for (int n = 0; n < NB_NUAGES; n++)
    {
        toucher(W_BOUTON, B_GRAIN + n);
        grain_prereglage(n, attendu);
        attendu[G_FENETRE_DE] = 30;
        attendu[G_FENETRE_A] = 117;
        VERIFIER(!memcmp(b, attendu, GRAIN_OCTETS), "le nuage %s", NOMS_NUAGES[n]);
        verifier_ecrans();
        verifier_projet();
        seq_note_directe(0, 60, 100);
        attendre(20);
        synthe_grain_tete(0, &grains);
        VERIFIER(grains > 0, "%s : aucun grain", NOMS_NUAGES[n]);
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "grain-nuage-%d", n);
        capture(nom);
        seq_note_directe(0, 60, 0);
        attendre(90);
    }

    titre("Grain : le second sample défile, se lit une fois lâché, et s'entend");
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));       // d'un trait
    memset(b, 0, GRAIN_OCTETS);
    seq_appliquer();
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    // La carte, dans l'ordre : Fine, Grele, Mesure, Onde, Tables.
    glisser_g(G_SECOND, 40, false);
    VERIFIER(!P.samples2[0][0] && !samples_second(0), "lu en glissant : « %s »", P.samples2[0]);
    verifier_ecrans();
    capture("grain-second-glisse");
    glisser_g(G_SECOND, 12, true);
    attendre(2);
    VERIFIER(!strcmp(P.samples2[0], "fine") && samples_second(0) && b[G_MELANGE] == 64, "le second : « %s », mélange %d",
             P.samples2[0], b[G_MELANGE]);
    verifier_ecrans();
    verifier_projet();
    capture("grain-second");
    glisser_g(CHAMP_G(G_MELANGE), 127, true);
    b[G_MELANGE] = 127;
    seq_appliquer();
    jouer_note_g(0, note_b_g, NOTE_TRAMES);
    VERIFIER(abs(hauteur_g(note_b_g) - 1364) < 30, "lui seul : %d Hz", hauteur_g(note_b_g));
    // Changé sous une note, le son calculé pendant que la carte se lit, comme en
    // vrai : le synthé ne lit plus rien de l'ancien, dont la mémoire est déjà
    // rendue (AddressSanitizer veille).
    seq_note_directe(0, 60, 100);
    attendre(6);
    void (*avant_g)(void) = synthe_attente;
    synthe_attente = remplir_g;
    regler(G_SECOND, KEY_RIGHT);
    synthe_attente = avant_g;
    VERIFIER(!strcmp(P.samples2[0], "grele") && remplis_g > 0, "un autre second : « %s », %d blocs", P.samples2[0],
             remplis_g);
    regler(G_SECOND, KEY_LEFT);
    attendre(6);
    regler(G_SECOND, KEY_LEFT);
    attendre(6);
    VERIFIER(!P.samples2[0][0] && !samples_second(0), "retiré : « %s »", P.samples2[0]);
    seq_note_directe(0, 60, 0);
    attendre(120);
    jouer_note_g(0, note_b_g, NOTE_TRAMES);
    VERIFIER(abs(hauteur_g(note_b_g) - 341) < 8, "sans lui : %d Hz", hauteur_g(note_b_g));
    verifier_ecrans();
    // Aux touches, deux crans d'un coup : le deuxième seul est lu.
    regler(G_SECOND, KEY_RIGHT);
    regler(G_SECOND, KEY_RIGHT);
    VERIFIER(!strcmp(P.samples2[0], "grele"), "deux crans : « %s »", P.samples2[0]);
    // Un projet qui en nomme un que la carte n'a pas : dit une fois.
    strcpy(P.samples2[0], "ailleurs");
    attendre(160);
    strcpy(P.samples2[0], "parti");
    attendre(2);
    VERIFIER(strstr(ui_essai_message(), "second sample absent"), "absent : « %s »", ui_essai_message());
    verifier_ecrans();
    capture("grain-second-absent");
    attendre(160);
    VERIFIER(!ui_essai_message()[0], "« %s » se redit", ui_essai_message());
    regler(G_SECOND, KEY_RIGHT);
    VERIFIER(!strcmp(P.samples2[0], "fine"), "depuis un absent : « %s »", P.samples2[0]);

    titre("Grain : un son donné vient avec son nuage ; une table d'ondes, une boucle");
    P.envers[0] = ENVERS_OUI;
    donner_g("Grele");
    memset(attendu, 0, GRAIN_OCTETS);
    grain_prereglage(NUAGE_PLUIE, attendu);
    VERIFIER(!memcmp(b, attendu, GRAIN_OCTETS) && !P.samples2[0][0] && !P.envers[0] && ui_essai_groupe() == GROUPE_GRAIN,
             "Grêle : lecture %d, « %s », sens %d", b[G_LECTURE], P.samples2[0], P.envers[0]);
    seq_note_directe(0, 60, 100);
    attendre(20);
    VERIFIER(synthe_grain_tete(0, NULL) >= 0, "Grêle ne joue pas en nuage");
    seq_note_directe(0, 60, 0);
    attendre(60);
    verifier_ecrans();
    capture("grain-donne");
    page_du_champ_g(CHAMP_G(G_SUIVRE));
    toucher(W_CHAMP, CHAMP_G(G_SUIVRE));
    VERIFIER(!b[G_SUIVRE], "suivre_g un tempo qu'il n'a pas");
    donner_g("Mesure");
    memset(attendu, 0, GRAIN_OCTETS);
    VERIFIER(!memcmp(b, attendu, GRAIN_OCTETS) && present(W_CHAMP, G_SENS), "Mesure, sans nuage : lecture %d", b[G_LECTURE]);
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    page_du_champ_g(CHAMP_G(G_SUIVRE));
    toucher(W_CHAMP, CHAMP_G(G_SUIVRE));
    VERIFIER(b[G_SUIVRE] == 1, "sa boucle ne suit pas le tempo");
    verifier_ecrans();
    donner_g("Tables");
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    VERIFIER(b[G_LECTURE] == LECTURE_TABLE && present(W_CHAMP, CHAMP_G(G_PLACE)) && b[G_LFO_PLACE] == 64,
             "Tables : lecture %d", b[G_LECTURE]);
    glisser_g(CHAMP_G(G_PLACE), 80, true);
    VERIFIER(b[G_PLACE] == 40, "le cycle : %d", b[G_PLACE]);
    verifier_ecrans();
    capture("grain-table");
    // Un préréglage : plus rien du sampler.
    toucher(W_BOUTON, B_SONS);
    while (ui_essai_sons() != 0)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, 2);
    toucher(W_PREREGLAGE, 2);
    toucher(W_BOUTON, B_SONS);
    VERIFIER(!memcmp(b, attendu, GRAIN_OCTETS) && !present(W_GROUPE, GROUPE_GRAIN) && ui_essai_groupe() == 0,
             "un préréglage : lecture %d, groupe %d", b[G_LECTURE], ui_essai_groupe());
    verifier_ecrans();
    // Un seul instrument : l'onglet règle la première piste, la tête est celle
    // de la piste qu'on joue.
    donner_g("Grele");
    P.solo = 1;
    seq_appliquer();
    toucher(W_PISTE, 2);
    toucher(W_GROUPE, GROUPE_GRAIN);
    seq_note_directe(2, 60, 100);
    attendre(20);
    VERIFIER(synthe_grain_tete(2, NULL) >= 0 && present(W_CHAMP, CHAMP_G(G_TAILLE)), "un seul instrument : pas de nuage");
    verifier_ecrans();
    seq_note_directe(2, 60, 0);
    P.solo = 0;
    seq_appliquer();
    attendre(60);

    titre("Grain : un miroir montre l'onglet de son chef au pixel près, la tête comprise, et joue son nuage");
    demarrer();
    sons_du_grain();
    mener_g();
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != 0)
        toucher(W_PISTE, 0);
    donner_g("Tables");
    toucher(W_GROUPE, GROUPE_GRAIN);
    int np = 0;
    garder_page(&pages_grain[np++], "trait");
    toucher(W_BOUTON, B_GRAIN + NUAGE_NAPPE);
    glisser_g(G_SECOND, 40, true);
    VERIFIER(P.samples2[0][0], "pas de second sample");
    garder_page(&pages_grain[np++], "lecture");
    seq_note_directe(0, 60, 100);
    toucher(W_GROUPE, GROUPE_GRAIN);
    attendre(30);
    garder_page(&pages_grain[np++], "jeu");
    toucher(W_GROUPE, GROUPE_GRAIN);
    garder_page(&pages_grain[np++], "matiere");
    toucher(W_GROUPE, GROUPE_GRAIN);
    garder_page(&pages_grain[np++], "temps");
    seq_note_directe(0, 60, 0);
    toucher(W_GROUPE, GROUPE_GRAIN);
    b[G_LECTURE] = LECTURE_TABLE;
    seq_appliquer();
    garder_page(&pages_grain[np++], "table");
    VERIFIER(pages_grain[2].vue[VUE_LOTS + 3] > 0, "la tête n'est pas dans la vue");
    ne_plus_mener_g();
    // Il a d'autres sons ; plus loin, celui du chef.
    faux_carte(true);
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    for (int k = 0; k < np; k++)
    {
        if (!k)
            suivre_g(&pages_grain[k].p, pages_grain[k].vue);
        faux_chef_miroir(&pages_grain[k].p, pages_grain[k].vue);
        attendre(6);
        comparer_au_miroir_g(&pages_grain[k]);
        verifier_ecrans();
    }
    ne_plus_suivre_g();
    // Avec les fichiers du chef, son synthé a le nuage et le second sample.
    sons_du_grain();
    samples_oublier();
    suivre_g(&pages_grain[1].p, pages_grain[1].vue);
    attendre(4);
    VERIFIER(samples_etat(0) == SAMPLE_PRET && samples_second(0), "le miroir n'a pas chargé les samples");
    synthe_note_on(0, 60, 100);
    attendre(12);
    VERIFIER(synthe_grain_tete(0, &grains) >= 0 && grains > 0, "le miroir ne joue pas le nuage");
    synthe_note_off(0, 60);
    attendre(30);

    // Et ce que montre une DS en miroir, le même (l'essai de la DS l'a gardé).
    FILE *f = fopen(FICHIER_MIROIR, "rb");
    if (!f)
        printf("  (pas de %s : passer d'abord ./interface pour comparer au miroir d'une DS)\n", FICHIER_MIROIR);
    static ecran_garde_t e;
    int lus = 0;
    for (; f && fread(&e, sizeof(e), 1, f) == 1; lus++)
    {
        page_miroir_t *g = &pages_grain[0];
        g->nom = "ds";
        memcpy(g->bas, e.bas, sizeof(g->bas));
        memcpy(g->haut, e.haut, sizeof(g->haut));
        faux_chef_miroir(&e.p, e.vue);
        attendre(6);
        comparer_au_miroir_g(g);
    }
    if (f)
        fclose(f);
    printf("  %d écrans d'un miroir DS comparés\n", lus);
    ne_plus_suivre_g();
    verifier_ecrans();
}

// Les quatre pages de l'onglet, d'un trait, en table.
static void cibles_grain(void)
{
    sons_du_grain();
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != 0)
        toucher(W_PISTE, 0);
    donner_g("Tables");
    toucher(W_GROUPE, GROUPE_GRAIN);
    cibles_compo("Son, Grain, d'un trait");
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    for (int i = 0; i < 4; i++)
    {
        char ou[40];
        snprintf(ou, sizeof(ou), "Son, Grain, page %d", i);
        cibles_compo(ou);
        toucher(W_GROUPE, GROUPE_GRAIN);
    }
    toucher(W_CHAMP, CHAMP_G(G_LECTURE));
    VERIFIER(P.grains[0][G_LECTURE] == LECTURE_TABLE, "lecture %d", P.grains[0][G_LECTURE]);
    cibles_compo("Son, Grain, en table");
}

#endif
