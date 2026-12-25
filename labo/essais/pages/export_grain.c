// TakoTakt Lab : l'essai de la page export_grain (fiche E24 de PLAN-SAMPLER.md),
// CLOUD : chaque bouton, au stylet et aux touches, de la prise au fichier que
// TakoTakt DS relit ; ce que la page dit quand elle ne peut rien.
//
// La prise du faux micro (une voix, un La3 douze centièmes trop bas) sert à tout.

#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"

enum { PAD, SMEAR, TABLE, VOIX, SECOND, RENDRE, NB, ANNULER, PRENDRE };

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static void prise_neuve_essai(void)
{
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas de prise");
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    son_regler(R_EXPORT_ZONES, 1);
    son_regler(R_EXPORT_STEREO, 0);
    banc_attendre(2);
}

// Le travail en route jusqu'au bout.
static int finir(void)
{
    int n = 0;
    banc_attendre(1);
    while (banc_presente(CIBLE_BOUTON, ANNULER) && n < 4000)
    {
        banc_attendre(1);
        n++;
    }
    VERIFIER(n < 4000, "le travail ne finit pas");
    banc_attendre(2);
    return n;
}

// La croix jusqu'à un bouton de la première rangée.
static void aller_a(const char *nom)
{
    banc_attendre(1);
    banc_touche(KEY_UP);
    banc_touche(KEY_UP);
    for (int k = 0; k < 3 && strcmp(ui_essai_lecture(0), nom); k++)
    {
        banc_touche(KEY_RIGHT);
        banc_attendre(1);
    }
    VERIFIER(!strcmp(ui_essai_lecture(0), nom), "la croix n'arrive pas à %s : %s", nom, ui_essai_lecture(0));
}

// La hauteur de la plus forte raie autour de ce qu'on attend, en centièmes d'écart
// (60 au plus de chaque côté).
static double ecart_centiemes(const int16_t *x, int n, int pas, double hz)
{
    double mieux = -1, ou = 0;
    for (double c = -60; c <= 60; c += 1)
    {
        const double w = 2 * M_PI * hz * pow(2, c / 1200) / 32728.5;
        double re = 0, im = 0;
        for (int i = 0; i < n; i += 4)
        {
            const double f = x[i * pas] * (0.5 - 0.5 * cos(2 * M_PI * i / n));
            re += f * cos(w * i);
            im += f * sin(w * i);
        }
        const double m = re * re + im * im;
        if (m > mieux)
        {
            mieux = m;
            ou = c;
        }
    }
    return ou;
}

// Un fichier de la carte tel que TakoTakt DS le prend : son patch, son sample, son
// nuage ; puis une note, au processeur de la DS ou au maximum.
#define BLOCS 700
static int16_t joue[BLOCS * 2 * BLOC];
static sample_t relu;
static int16_t *relu_ech;
static fson_lecteur_t lecteur;
static patch_t relu_patch;
static uint8_t relu_grain[GRAIN_OCTETS];

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    return fseek(ctx, position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

static bool relire(const char *fichier)
{
    char chemin[160];
    struct stat st;
    snprintf(chemin, sizeof(chemin), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", fichier);
    FILE *f = stat(chemin, &st) == 0 ? fopen(chemin, "rb") : NULL;
    bool bon = f && fson_ouvrir(&lecteur, lire, f, (uint32_t)st.st_size) == FSON_OK && lecteur.sample.nb_zones;
    VERIFIER(bon, "%s ne se relit pas", fichier);
    if (bon)
    {
        const fson_sample_t *s = &lecteur.sample;
        free(relu_ech);
        relu_ech = malloc(fson_poids(s));
        relu = (sample_t){ .frequence = s->frequence, .canaux = s->canaux, .nb_zones = s->nb_zones, .cycle = lecteur.table.cycle,
                           .nb_cycles = lecteur.table.nb_cycles };
        int16_t *ici = relu_ech;
        for (int z = 0; z < s->nb_zones; z++)
        {
            const uint32_t octets = fson_octets_zone(s, z);
            VERIFIER(fson_lire_zone(&lecteur, z, ici, octets) == FSON_OK, "la zone %d", z);
            relu.zones[z] = (sample_zone_t){ ici, s->zones[z].tete, s->zones[z].boucle, s->zones[z].racine,
                                             s->zones[z].centiemes, s->zones[z].derniere };
            ici += octets / 2;
        }
        fson_lire_patch(&lecteur, &relu_patch);
        fson_lire_grain(&lecteur, relu_grain);
        VERIFIER(sample_valide(&relu), "%s : un sample illisible", fichier);
    }
    if (f)
        fclose(f);
    return bon;
}

static void jouer(int note, int place, int processeur)
{
    synthe_init();
    synthe_processeur(processeur);
    synthe_patch(1, &relu_patch);
    synthe_param(1, P_AA, 0);
    synthe_param(1, P_AS, 127);
    synthe_sample(1, &relu);
    uint8_t bloc[GRAIN_OCTETS];
    memcpy(bloc, relu_grain, GRAIN_OCTETS);
    if (place >= 0)
        bloc[G_PLACE] = (uint8_t)place;
    synthe_grain(1, bloc);
    synthe_note_on(1, note, 100);
    for (int k = 0; k < BLOCS; k++)
        synthe_bloc(joue + k * 2 * BLOC);
}

static double hz(int note)
{
    return 440 * pow(2, (note - 69) / 12.0);
}

static double niveau(const int16_t *x, int n)
{
    double e = 0;
    for (int i = 0; i < n; i++)
        e += (double)x[i] * x[i];
    return sqrt(e / n);
}

// Le Lab de nouveau, après avoir pris le synthé.
static void rendre_le_lab(void)
{
    son_t s = *son();
    labo_init();
    labo_puissance(true);
    son_charger(&s, "essai");
}

static void essai_ds(void)
{
    banc_titre("export_grain : sur la DS, et sans prise : rien à toucher, et c'est dit");
    banc_demarrer();
    VERIFIER(banc_ouvrir("export_grain"), "la page ne s'ouvre pas");
    for (int b = 0; b < NB; b++)
        VERIFIER(!banc_presente(CIBLE_BOUTON, b), "le bouton %d se touche sur la DS", b);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Not here"), "en haut : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(page_est("export_grain") && rendu()->etat == RENDU_REPOS, "A sur la DS");
    prise_neuve_essai();
    banc_ouvrir("export_grain");
    banc_capture("Export-Cloud-DS");
    // Un son poussé se rend ici aussi.
    son_regler(R_TONE_ON, 1);
    banc_attendre(2);
    VERIFIER(banc_presente(CIBLE_BOUTON, RENDRE) && !banc_presente(CIBLE_BOUTON, PAD), "RENDER d'un son poussé, sur la DS");
    labo_puissance(true);
    banc_attendre(1);
    VERIFIER(banc_presente(CIBLE_BOUTON, PAD) && !banc_presente(CIBLE_BOUTON, SMEAR) && !banc_presente(CIBLE_BOUTON, TABLE)
                 && !banc_presente(CIBLE_BOUTON, VOIX), "poussé : PAD et RENDER seuls");
    // Le tour de l'onglet SAMPLE : R y mène, B en revient.
    banc_ouvrir("export_sample");
    banc_touche(KEY_R);
    VERIFIER(page_est("export_grain"), "R depuis SAMPLE : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("export_sample"), "B : %s", ui_essai_page());
    son_regler(R_TONE_ON, 0);
}

static void essai_croix(void)
{
    banc_titre("export_grain : la croix passe par tout, A + croix règle SMEAR");
    banc_ouvrir("export_grain");
    static const struct { uint32_t touche; const char *nom; } PAS[] =
    {
        { 0, "PAD" }, { KEY_RIGHT, "SMEAR" }, { KEY_RIGHT, "WAVETABLE" }, { KEY_DOWN, "RENDER" }, { KEY_LEFT, "SECOND SOUND" },
        { KEY_LEFT, "VOICE GRAINS" }, { KEY_DOWN, "SMEAR LENGTH" }, { KEY_UP, "VOICE GRAINS" }, { KEY_UP, "PAD" },
    };
    for (size_t i = 0; i < sizeof(PAS) / sizeof(PAS[0]); i++)
    {
        if (PAS[i].touche)
            banc_touche(PAS[i].touche);
        banc_attendre(1);
        VERIFIER(!strcmp(ui_essai_lecture(0), PAS[i].nom), "pas %d : %s, pas %s", (int)i, ui_essai_lecture(0), PAS[i].nom);
    }
    page_focus_poser(0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_RIGHT, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(R_TOOL_SMEAR) == 21, "SMEAR : %d", son_valeur(R_TOOL_SMEAR));
    son_regler(R_TOOL_SMEAR, 20);
    page_focus_lever();
    banc_attendre(1);
}

static void essai_pad(void)
{
    banc_titre("export_grain : PAD, un bouton, la nappe s'écoute, et le fichier la porte");
    banc_demarrer();
    labo_puissance(true);
    prise_neuve_essai();
    banc_ouvrir("export_grain");
    banc_capture("Export-Cloud");
    VERIFIER(!banc_presente(CIBLE_BOUTON, RENDRE), "RENDER d'une prise d'un trait");
    int lignes = historique_nb_lignes();
    banc_toucher(CIBLE_BOUTON, PAD);
    VERIFIER(son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS && son_valeur(R_CLOUD_SIZE) > 110 && son_valeur(P_AA) >= 70,
             "la nappe : mode %d, SIZE %d", son_valeur(R_CLOUD_MODE), son_valeur(R_CLOUD_SIZE));
    VERIFIER(historique_nb_lignes() == lignes + 1, "PAD : %d lignes de plus", historique_nb_lignes() - lignes);
    finir();
    VERIFIER(page_est("export_sample") && rendu_de(son()) && phrase_joue(), "l'écoute : %s", ui_essai_page());
    const sample_t *a = rendu_sample();
    VERIFIER(a && a->nb_zones == 2 && a->zones[0].boucle && sample_octets(a) == rendu_poids(son()), "la nappe");
    banc_attendre(20);
    banc_capture("Export-Cloud-Listen");
    phrase_arreter();
    // Enregistré : le sample rendu, sans « GRAI » (le nuage est dedans).
    char fichier[FICHIER_MAX];
    VERIFIER(carte_ecriture(son()) == ECRIRE_SAMPLE && carte_enregistrer(son(), fichier), "pas enregistrée");
    if (relire(fichier))
        VERIFIER(!lecteur.grain && !lecteur.table.cycle && relu.nb_zones == 2 && relu.zones[0].boucle
                     && !memcmp(relu_ech, a->zones[0].ech, sample_octets(a)),
                 "le fichier n'est pas la nappe");
    // De retour : le rendu attend. Un réglage du nuage, et il ne vaut plus.
    banc_ouvrir("export_grain");
    VERIFIER(banc_presente(CIBLE_BOUTON, RENDRE), "LISTEN");
    banc_touche(KEY_A);
    VERIFIER(page_est("export_sample"), "A sur LISTEN : %s", ui_essai_page());
    phrase_arreter();
    son_regler(R_CLOUD_SPRAY_PAN, 3);
    banc_attendre(1);
    VERIFIER(!rendu_sample() && carte_ecriture(son()) == ECRIRE_PRISE, "retouché : écriture %d", carte_ecriture(son()));
    // RENDER, aux touches ; B l'arrête.
    banc_ouvrir("export_grain");
    banc_touche(KEY_A);
    banc_attendre(1);
    VERIFIER(rendu()->etat == RENDU_EN_COURS, "A sur RENDER : %d", rendu()->etat);
    banc_touche(KEY_B);
    VERIFIER(page_est("export_grain") && rendu()->etat != RENDU_EN_COURS && !labo_est_muet(), "B arrête le rendu");
}

static void essai_smear(void)
{
    banc_titre("export_grain : SMEAR, la prise étalée sur HEAD + LOOP, à sa note");
    son_regler(R_EXPORT_STEREO, 1);
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, SMEAR);
    printf("  SMEAR : %d images\n", finir());
    const sample_t *a = rendu_sample();
    const uint32_t trames = a ? a->zones[0].tete + a->zones[0].boucle : 0;
    VERIFIER(page_est("export_sample") && a && a->canaux == 2 && a->nb_zones == 1 && trames == 1500 * prise_freq() / 1000,
             "la nappe étalée : %u trames", (unsigned)trames);
    VERIFIER(rendu_couture() != COUTURE_AUCUNE, "sans boucle");
    // Les deux côtés n'ont rien en commun, au même niveau.
    double gd = 0, gg = 0, dd = 0;
    for (uint32_t i = 0; a && i < trames; i++)
    {
        const double g = a->zones[0].ech[2 * i], d = a->zones[0].ech[2 * i + 1];
        gd += g * d;
        gg += g * g;
        dd += d * d;
    }
    VERIFIER(fabs(gd / sqrt(gg * dd + 1)) < 0.4 && gg > 0 && fabs(10 * log10(gg / (dd + 1))) < 1.5, "les deux côtés : %.2f, %.1f dB",
             gd / sqrt(gg * dd + 1), 10 * log10(gg / (dd + 1)));
    phrase_arreter();
    // Le patch reste au son : le régler ne perd pas le rendu, et le fichier le porte.
    son_regler(P_COUPURE, 90);
    banc_attendre(1);
    char fichier[FICHIER_MAX];
    VERIFIER(rendu_sample() && carte_enregistrer(son(), fichier), "le filtre a perdu la nappe");
    if (relire(fichier))
    {
        VERIFIER(relu_patch.p[P_COUPURE] == 90 && !lecteur.grain && relu.canaux == 2, "le fichier de la nappe");
        jouer(57, -1, PROC_NORMAL);
        const double c = ecart_centiemes(joue + 2 * 200 * BLOC, 400 * BLOC, 2, hz(57));
        printf("  la nappe à %.0f centièmes de sa note\n", c);
        VERIFIER(fabs(c) < 15, "la nappe à %.0f centièmes du La2", c);
        rendre_le_lab();
    }
    // À 16 kHz, mono : le quart du poids.
    son_regler(R_EXPORT_STEREO, 0);
    son_regler(R_EXPORT_RATE, 0);
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, SMEAR);
    finir();
    a = rendu_sample();
    VERIFIER(a && a->frequence == SAMPLE_FREQ_DEMI && a->canaux == 1
                 && sample_octets(a) * (uint32_t)loi_zones(son_valeur(R_EXPORT_ZONES)) == rendu_poids(son()), "à 16 kHz");
    phrase_arreter();
    son_regler(R_EXPORT_RATE, 1);
    son_regler(P_COUPURE, 127);
}

static void essai_table(void)
{
    banc_titre("export_grain : WAVETABLE, jouée ici, enregistrée avec « TABL », relue par le lecteur de TakoTakt DS");
    banc_ouvrir("export_grain");
    aller_a("WAVETABLE");               // aux touches
    banc_touche(KEY_A);
    printf("  WAVETABLE : %d images\n", finir());
    const sample_t *a = rendu_sample();
    VERIFIER(page_est("export_grain") && a && a->cycle == 256 && a->nb_cycles == 64 && son_valeur(R_CLOUD_MODE) == CLOUD_TABLE,
             "la table : %s", ui_essai_page());
    VERIFIER(a && S.pistes[PISTE_LABO].sample.zones[0].ech == a->zones[0].ech, "le direct ne joue pas la table");
    labo_note_on(60, 100);
    banc_attendre(10);
    int grains;
    VERIFIER(synthe_grain_tete(PISTE_LABO, &grains) == 0, "la place : %d", synthe_grain_tete(PISTE_LABO, &grains));
    // POSITION : le stylet sur l'onde, puis A tenu et la croix.
    int x, y;
    VERIFIER(kit_centre(CIBLE_SURFACE, 0, &x, &y), "l'onde ne se touche pas");
    banc_stylet(x, y);
    VERIFIER(abs(son_valeur(R_CLOUD_POSITION) - 63) <= 2, "POSITION au stylet : %d", son_valeur(R_CLOUD_POSITION));
    int place = son_valeur(R_CLOUD_POSITION);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_UP, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(R_CLOUD_POSITION) == place + 10, "A + haut : %d", son_valeur(R_CLOUD_POSITION));
    banc_attendre(10);
    VERIFIER(rendu_sample() == a && synthe_grain_tete(PISTE_LABO, &grains) > 30000, "la table n'a pas suivi POSITION");
    banc_capture("Export-Cloud-Table");
    labo_note_off(60);
    labo_silence();
    // X tenu rend le départ, puis la table revient.
    banc_tenir(KEY_X, 5);
    VERIFIER(S.pistes[PISTE_LABO].sample.zones[0].ech != a->zones[0].ech, "X joue la table");
    banc_attendre(3);
    VERIFIER(S.pistes[PISTE_LABO].sample.zones[0].ech == a->zones[0].ech, "après X, plus de table");

    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "la table ne s'enregistre pas");
    if (relire(fichier))
    {
        VERIFIER(relu.cycle == 256 && relu.nb_cycles == 64 && relu_grain[G_LECTURE] == LECTURE_TABLE
                     && relu_grain[G_PLACE] == place + 10 && relu_grain[G_LFO_PLACE] == 64,
                 "« TABL » %u × %u, lecture %d, place %d", relu.cycle, relu.nb_cycles, relu_grain[G_LECTURE], relu_grain[G_PLACE]);
        // Jouée comme par la DS, puis finement : à la note, tenue, d'un bout à l'autre.
        static int16_t debut[200 * BLOC];
        double pire = 0;
        for (int k = 0; k < 12; k++)
        {
            static const int NOTES[] = { 36, 48, 60 };
            const int note = NOTES[k % 3], ou = k / 3 % 2 * 127;
            jouer(note, ou, k < 6 ? PROC_NORMAL : PROC_MAX);
            const double c = ecart_centiemes(joue + 2 * 200 * BLOC, 400 * BLOC, 2, hz(note));
            pire = fabs(c) > pire ? fabs(c) : pire;
            const double tot = niveau(joue + 2 * 100 * BLOC, 200 * BLOC), tard = niveau(joue + 2 * 500 * BLOC, 200 * BLOC);
            VERIFIER(tot > 100 && fabs(20 * log10(tard / tot)) < 1, "note %d : %.0f puis %.0f", note, tot, tard);
            if (k == 0)
                memcpy(debut, joue + 2 * 200 * BLOC, sizeof(debut));
            else if (k == 3)
                VERIFIER(memcmp(debut, joue + 2 * 200 * BLOC, sizeof(debut)), "le premier et le dernier cycle : le même son");
        }
        printf("  la table à %.0f centièmes au plus de ses notes\n", pire);
        VERIFIER(pire <= 5, "la table à %.0f centièmes de sa note", pire);
        // D'un trait (une ROM d'avant) : elle la traverse, puis tient.
        relu.cycle = relu.nb_cycles = 0;
        jouer(60, 0, PROC_NORMAL);
        VERIFIER(niveau(joue + 2 * 600 * BLOC, 100 * BLOC) > 100, "d'un trait, la table s'arrête");
        rendre_le_lab();
        // Rouvert : la prise, son MODE et sa place.
        son_t s;
        VERIFIER(carte_charger(fichier, &s) && son_lire(&s, R_CLOUD_MODE) == CLOUD_TABLE
                     && son_lire(&s, R_CLOUD_POSITION) == place + 10,
                 "rouvert");
        rendu_oublier();
        son_charger(&s, "essai");
    }
    // La page quittée, le direct retrouve la prise.
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, TABLE);
    finir();
    VERIFIER(rendu_sample() && rendu_sample()->cycle, "pas de table");
    banc_ouvrir("synth_filter");
    VERIFIER(S.pistes[PISTE_LABO].sample.zones[0].ech == prise_cuite()->zones[0].ech, "la table joue hors de sa page");
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    banc_attendre(1);
    VERIFIER(!rendu_sample(), "MODE changé : la table vaut encore");
}

static void essai_voix(void)
{
    banc_titre("export_grain : VOICE GRAINS, une zone par note, chacune à sa hauteur");
    // Autour de sa note (La3, 69) : à une octave près, l'outil accorde tout.
    son_regler(R_EXPORT_LOW, 60);
    son_regler(R_EXPORT_HIGH, 79);
    // Huit zones : de quoi l'arrêter en route. Quitter la page, CANCEL, B.
    son_regler(R_EXPORT_ZONES, 5);
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, VOIX);
    VERIFIER(banc_presente(CIBLE_BOUTON, ANNULER) && !banc_presente(CIBLE_CASE, 0), "le travail n'est pas à l'écran");
    banc_touche(KEY_L);
    banc_touche(KEY_SELECT);
    VERIFIER(page_est("export_grain"), "L ou SELECT pendant le travail : %s", ui_essai_page());
    banc_capture("Export-Cloud-Work");
    banc_ouvrir("synth_filter");
    banc_ouvrir("export_grain");
    VERIFIER(banc_presente(CIBLE_BOUTON, VOIX) && !rendu_sample(), "quitter la page n'abandonne pas le travail");
    banc_toucher(CIBLE_BOUTON, VOIX);
    banc_toucher(CIBLE_BOUTON, ANNULER);
    VERIFIER(banc_presente(CIBLE_BOUTON, VOIX) && !rendu_sample(), "CANCEL");
    banc_toucher(CIBLE_BOUTON, VOIX);
    banc_touche(KEY_B);
    VERIFIER(banc_presente(CIBLE_BOUTON, VOIX) && !rendu_sample(), "B");

    son_regler(R_EXPORT_ZONES, 3);          // quatre
    banc_toucher(CIBLE_BOUTON, VOIX);
    printf("  VOICE GRAINS : %d images\n", finir());
    const sample_t *a = rendu_sample();
    VERIFIER(page_est("export_sample") && a && a->nb_zones == 4, "les zones : %s", ui_essai_page());
    phrase_arreter();
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "la voix ne s'enregistre pas");
    if (a && relire(fichier))
    {
        double pire = 0;
        for (int z = 0; z < relu.nb_zones; z++)
        {
            const int note = rendu_note_zone(son(), z);
            VERIFIER(relu.zones[z].racine == note && relu.zones[z].centiemes == 0 && relu.zones[z].boucle, "zone %d : racine %d, %d",
                     z, relu.zones[z].racine, relu.zones[z].centiemes);
            jouer(note, -1, PROC_NORMAL);
            const double c = ecart_centiemes(joue + 2 * 200 * BLOC, 400 * BLOC, 2, hz(note));
            pire = fabs(c) > pire ? fabs(c) : pire;
        }
        printf("  la voix à %.0f centièmes au plus de ses notes\n", pire);
        VERIFIER(pire < 12, "la voix à %.0f centièmes", pire);
        rendre_le_lab();
    }
    // Au-delà d'une octave, le lecteur fait le reste : la racine s'arrête là.
    son_regler(R_EXPORT_HIGH, 84);
    son_regler(R_EXPORT_LOW, 84);
    son_regler(R_EXPORT_ZONES, 0);
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, VOIX);
    finir();
    a = rendu_sample();
    const int racine = son_valeur(R_REC_ROOT) * 100 + son_valeur(R_REC_FINE) + 1200;
    VERIFIER(a && a->nb_zones == 1 && a->zones[0].racine * 100 + a->zones[0].centiemes == racine, "la racine bornée : %d",
             a ? a->zones[0].racine : -1);
    phrase_arreter();
    // Un coup sur la table n'a pas de note : la page reste, et le dit.
    VERIFIER(essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_TENU)), "pas de frappe");
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, VOIX);
    finir();
    VERIFIER(page_est("export_grain"), "une frappe accordée : %s", ui_essai_page());
    banc_capture("Export-Cloud-No-Note");
}

static void essai_second(void)
{
    banc_titre("export_grain : SECOND SOUND, un sample de la carte, au stylet et aux touches");
    faux_carte_vider();
    banc_demarrer();
    labo_puissance(true);
    prise_neuve_essai();
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, SECOND);
    banc_attendre(4);
    VERIFIER(!banc_presente(CIBLE_LIGNE, 0) && banc_presente(CIBLE_BOUTON, SECOND), "une carte vide");
    // Deux samples et un patch sur la carte.
    char fichier[FICHIER_MAX];
    son_nommer("Aube");
    VERIFIER(carte_enregistrer(son(), fichier), "Aube");
    son_nommer("Brume");
    VERIFIER(carte_enregistrer(son(), fichier), "Brume");
    son_t s = *son(), patch;
    son_usine(&patch, 0);
    son_charger(&patch, "essai");
    VERIFIER(carte_enregistrer(son(), fichier), "un patch");
    son_charger(&s, "essai");

    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, SECOND);
    banc_attendre(4);
    VERIFIER(banc_presente(CIBLE_LIGNE, 2) && !banc_presente(CIBLE_LIGNE, 3), "la liste : aucun, et deux samples");
    banc_capture("Export-Cloud-Second");
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Brume"), "la croix : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    banc_attendre(6);
    VERIFIER(rendu_second_nom() && !strcmp(rendu_second_nom(), "Brume") && son_valeur(R_CLOUD_BLEND) == 64
                 && son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS && S.pistes[PISTE_LABO].sample2.nb_zones,
             "le second son : %s, BLEND %d", rendu_second_nom() ? rendu_second_nom() : "aucun", son_valeur(R_CLOUD_BLEND));
    VERIFIER(banc_presente(CIBLE_BOUTON, RENDRE), "RENDER");
    banc_capture("Export-Cloud-Blend");
    // B laisse tout comme c'était ; « aucun » l'ôte.
    banc_toucher(CIBLE_BOUTON, SECOND);
    banc_attendre(4);
    banc_touche(KEY_B);
    VERIFIER(page_est("export_grain") && rendu_second_nom(), "B dans la liste");
    banc_toucher(CIBLE_BOUTON, SECOND);
    banc_attendre(4);
    banc_toucher(CIBLE_LIGNE, 0);
    banc_toucher(CIBLE_BOUTON, PRENDRE);
    banc_attendre(6);
    VERIFIER(!rendu_second_nom() && !S.pistes[PISTE_LABO].sample2.nb_zones, "« No second sound » le garde");
    faux_carte_vider();
}

static void essai(void)
{
    faux_carte_vider();
    essai_ds();
    essai_croix();
    essai_pad();
    essai_smear();
    essai_table();
    essai_voix();
    essai_second();
    rendu_oublier();
    free(relu_ech);
    relu_ech = NULL;
    labo_puissance(false);
}
ESSAI_PAGE("export_grain", essai)
