// TakoTakt Lab : l'essai de la page sound_import (PLAN-SAMPLER.md, E25), sur la
// fausse DS et la fausse coque. Les WAV sont écrits dans la carte du Mac
// (build/carte/takotakt/import/) ; la note d'une prise importée est mesurée par
// ses passages à zéro, à part de ce que le Lab en dit.

#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/wav.h"
#include "ds/carte.h"
#include "ds/plateforme.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"

#define DOSSIER FAUX_CARTE_RACINE "/takotakt/" DOSSIER_IMPORT
#define PI_ 3.14159265358979323846

enum { B_FICHIER = 1, B_DOSSIER_, B_TOUT, B_REGARDER, B_ARRETER };

// Une note de « hz » hertz et « secondes » secondes, un dixième de silence
// avant et après. En stéréo, la droite à moitié.
static void ecrire_wav(const char *nom, uint32_t frequence, int canaux, double secondes, double hz)
{
    mkdir("build", 0777);
    mkdir(FAUX_CARTE_RACINE, 0777);
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    mkdir(DOSSIER, 0777);
    char chemin[256];
    snprintf(chemin, sizeof(chemin), DOSSIER "/%s", nom);
    wav_ecrit_t w;
    if (!wav_creer(&w, chemin, frequence, canaux))
    {
        VERIFIER(false, "%s ne s'écrit pas", chemin);
        return;
    }
    const uint32_t silence = frequence / 10, son_ = (uint32_t)(secondes * frequence), fondu = frequence / 200;
    for (uint32_t i = 0; i < son_ + 2 * silence; i++)
    {
        double v = 0;
        if (i >= silence && i < silence + son_)
        {
            const uint32_t k = i - silence;
            const double t = (double)k / frequence;
            double f = fondu ? (double)(k < fondu ? k : (son_ - k < fondu ? son_ - k : fondu)) / fondu : 1;
            v = f * 9000 * (sin(2 * PI_ * hz * t) + 0.2 * sin(4 * PI_ * hz * t) + 0.1 * sin(6 * PI_ * hz * t));
        }
        int16_t e[2] = { (int16_t)lrint(v), (int16_t)lrint(v / 2) };
        wav_ecrire(&w, e, 1);
    }
    VERIFIER(wav_finir(&w), "%s : l'en-tête", chemin);
}

static void ecrire_abime(const char *nom)
{
    char chemin[256];
    snprintf(chemin, sizeof(chemin), DOSSIER "/%s", nom);
    FILE *f = fopen(chemin, "wb");
    if (f)
    {
        fputs("pas un WAV", f);
        fclose(f);
    }
}

// La hauteur de la prise gardée entre « de » et « a » secondes : des passages à
// zéro montants, interpolés.
static double hauteur(double de, double a)
{
    uint32_t nb;
    const int16_t *x = prise_gardee(&nb);
    const uint32_t i0 = (uint32_t)(de * prise_freq()), i1 = (uint32_t)(a * prise_freq());
    double premier = -1, dernier = -1;
    int n = 0;
    for (uint32_t i = i0; x && i + 1 < nb && i < i1; i++)
        if (x[i] < 0 && x[i + 1] >= 0)
        {
            double t = i + (double)-x[i] / (x[i + 1] - x[i]);
            if (premier < 0)
                premier = t;
            dernier = t;
            n++;
        }
    return n > 1 ? (n - 1) * (double)prise_freq() / (dernier - premier) : 0;
}

static double cents(double f, double g) { return f > 0 && g > 0 ? 1200 * log2(f / g) : 1e9; }

static void ouvrir(void)
{
    VERIFIER(banc_ouvrir("sound_import"), "la page ne s'ouvre pas");
    banc_attendre(8);       // un en-tête par image
}

// Jusqu'à la grille des types (un fichier), 20 s au plus ; ce type, puis sa page.
static bool attendre_la_page(int type)
{
    for (int i = 0; i < 1200 && strcmp(ui_essai_page(), "sound_type"); i++)
        banc_attendre(1);
    banc_attendre(2);
    if (strcmp(ui_essai_page(), "sound_type") || !banc_toucher(CIBLE_LIGNE, type))
        return false;
    banc_attendre(2);
    return ui_essai_lieu() == LIEU_SYNTH && page()->rang == 0 && son_valeur(R_TYPE) == type;
}

// Une NOTE : le découpage et la boucle que propose la prise.
static bool attendre_rec(void)
{
    return attendre_la_page(TYPE_NOTE);
}

// Jusqu'à la fin d'ALL.
static void attendre_le_bilan(void)
{
    for (int i = 0; i < 1800 && strncmp(ui_essai_lecture(0), "IMPORTED", 8); i++)
        banc_attendre(1);
    banc_attendre(2);
}

// La note de la prise importée : ROOT et FINE, et la hauteur mesurée.
static void verifier_la_note(const char *quoi, double hz)
{
    // Le synthé de la DS sonne 2 centièmes sous le diapason : un La juste se lit +2.
    const double lu = son_valeur(R_REC_ROOT) * 100 + son_valeur(R_REC_FINE) - 2;
    const double voulu = 5700 + cents(hz, 220);
    VERIFIER(fabs(lu - voulu) <= 2, "%s : ROOT %d, FINE %d, soit %.1f centièmes pour %.1f", quoi,
             son_valeur(R_REC_ROOT), son_valeur(R_REC_FINE), lu, voulu);
    const double f = hauteur(0.4, 1.2);
    VERIFIER(fabs(cents(f, hz)) <= 2, "%s : la prise sonne à %.3f Hz pour %.3f (%.2f centièmes)", quoi, f, hz,
             cents(f, hz));
    printf("  %s : %.3f Hz, %.2f centièmes d'écart ; ROOT %d, FINE %+d\n", quoi, f, cents(f, hz),
           son_valeur(R_REC_ROOT), son_valeur(R_REC_FINE));
}

static void preparer(void)
{
    faux_carte_vider();
    banc_demarrer();
    faux_coque(false);
}

static void essai_vide(void)
{
    banc_titre("sound_import : rien à importer");
    preparer();
    ouvrir();
    VERIFIER(!strcmp(ui_essai_lecture(1), "Empty"), "en haut : %s", ui_essai_lecture(1));
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_FICHIER) && !banc_presente(CIBLE_BOUTON, B_TOUT),
             "sur la DS, ni coque ni ALL sans fichier");
    banc_capture("Sound-Import-Vide");

    // Sans carte.
    faux_carte(false);
    carte_regarder();
    banc_ouvrir("sound_new");
    ouvrir();
    VERIFIER(!strcmp(ui_essai_lecture(1), "No card") && banc_presente(CIBLE_BOUTON, B_REGARDER), "sans carte : %s",
             ui_essai_lecture(1));
    banc_capture("Sound-Import-Sans-Carte");
    faux_carte(true);
    banc_toucher(CIBLE_BOUTON, B_REGARDER);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Empty"), "la carte revenue : %s", ui_essai_lecture(1));
}

static void essai_ds(void)
{
    banc_titre("sound_import sur la DS : la liste, un 32 kHz stéréo importé, un 44,1 kHz refusé");
    preparer();
    ecrire_wav("a kick.wav", 16364, 1, 1.5, 220);
    ecrire_wav("b render.wav", 32728, 2, 1.5, 220);
    ecrire_wav("c cd.wav", 44100, 2, 1.5, 220);
    ecrire_abime("d broken.wav");
    ouvrir();
    banc_capture("Sound-Import-DS");
    VERIFIER(!strcmp(ui_essai_lecture(1), "a kick"), "le choisi : %s", ui_essai_lecture(1));
    banc_touche(KEY_DOWN);
    banc_touche(KEY_DOWN);
    banc_attendre(3);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Needs iPhone"), "44,1 kHz sur la DS : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    banc_attendre(10);
    VERIFIER(!strcmp(ui_essai_page(), "sound_import") && son()->source != SOURCE_PRISE, "un refus n'importe rien");
    banc_touche(KEY_DOWN);
    banc_attendre(3);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Unreadable"), "pas un WAV : %s", ui_essai_lecture(1));

    // Au stylet, la deuxième ligne.
    VERIFIER(banc_toucher(CIBLE_LIGNE, 1) && attendre_rec(), "REC ne s'ouvre pas : %s", ui_essai_page());
    uint32_t nb;
    prise_gardee(&nb);
    VERIFIER(son()->source == SOURCE_PRISE && prise_de(son()) && !strcmp(son()->nom, "b render"), "le son : %s",
             son()->nom);
    VERIFIER(abs((int)nb - (int)(1.7 * 16364)) <= 2 && prise_freq() == 16364, "%u trames", (unsigned)nb);
    VERIFIER(!labo_est_muet(), "le Lab reste muet");
    verifier_la_note("DS, 32,7 kHz stéréo", 220);
    // Le silence des deux bouts est hors de START et END.
    VERIFIER(abs(son_valeur(R_REC_START) - 10) <= 3 && abs(son_valeur(R_REC_END) - 160) <= 3, "START %d, END %d",
             son_valeur(R_REC_START), son_valeur(R_REC_END));
    banc_capture("Sound-Import-REC");

    // La fréquence de la prise de la DS, telle quelle, aux touches.
    ouvrir();
    banc_touche(KEY_A);
    VERIFIER(attendre_rec() && !strcmp(son()->nom, "a kick"), "A sur la première ligne : %s", son()->nom);
    verifier_la_note("DS, 16 kHz mono", 220);
}

static void essai_fort(void)
{
    banc_titre("sound_import sur l'iPhone : un WAV de 44,1 kHz stéréo garde sa note");
    preparer();
    labo_puissance(true);
    ecrire_wav("cd.wav", 44100, 2, 1.5, 220);
    ecrire_wav("haut.wav", 44100, 2, 1.5, 223);
    ouvrir();
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0) && attendre_rec(), "REC ne s'ouvre pas : %s", ui_essai_page());
    uint32_t nb;
    prise_gardee(&nb);
    VERIFIER(prise_freq() == 32728 && abs((int)nb - (int)(1.7 * 32728)) <= 3 && prise_de(son()), "%u trames",
             (unsigned)nb);
    verifier_la_note("iPhone, 44,1 kHz, 220 Hz", 220);
    ouvrir();
    VERIFIER(banc_toucher(CIBLE_LIGNE, 1) && attendre_rec(), "le second : %s", ui_essai_page());
    verifier_la_note("iPhone, 44,1 kHz, 223 Hz", 223);
    labo_puissance(false);
}

// Quatre notes qui se suivent : la boucle trouvée dans la première ne coupe pas le reste.
static void essai_phrase(void)
{
    banc_titre("sound_import : une phrase de quatre notes reste entière, LOOP attend");
    preparer();
    labo_puissance(true);
    ecrire_wav("note.wav", 32728, 1, 1, 220);       // (le dossier)
    wav_ecrit_t w;
    VERIFIER(wav_creer(&w, DOSSIER "/phrase.wav", 32728, 1), "phrase.wav");
    for (int i = 0; i < 4 * 16364; i++)
    {
        const double t = (i % 16364) / 32728.0;
        const int16_t e = (int16_t)(14000 * exp(-t / 0.12) * sin(2 * PI_ * (i / 16364 % 2 ? 330 : 110) * t));
        wav_ecrire(&w, &e, 1);
    }
    VERIFIER(wav_finir(&w), "phrase.wav, l'en-tête");
    ouvrir();
    VERIFIER(banc_toucher(CIBLE_LIGNE, 1) && attendre_rec() && !strcmp(son()->nom, "phrase"), "REC : %s", son()->nom);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF && son_valeur(R_REC_END) >= 170, "END %d, LOOP %d", son_valeur(R_REC_END),
             son_valeur(R_REC_LOOP));
    const int tout = son_valeur(R_REC_END);
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    VERIFIER(son_valeur(R_REC_END) < tout, "LOOP allumé ne va pas à la boucle trouvée : END %d", son_valeur(R_REC_END));
    son_regler(R_REC_LOOP, REC_LOOP_OFF);
    VERIFIER(son_valeur(R_REC_END) == tout, "LOOP éteint ne rend pas le reste : END %d", son_valeur(R_REC_END));
    // Une note tenue, elle, part en boucle.
    ouvrir();
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0) && attendre_rec() && son_valeur(R_REC_LOOP) == REC_LOOP_ON, "une note tenue sans boucle : %s",
             son()->nom);
}

// La grille, après l'import : le type choisi est celui du son, qui n'est pas « EDITED ».
static void essai_type(void)
{
    banc_titre("sound_import : un fichier passe par la grille, et devient ce qu'on dit");
    uint32_t avant = 0;
    for (int t = 0; t < NB_TYPES; t++)
        avant |= (uint32_t)type_livre(t) << t;
    type_livres_poser(1u << TYPE_KIT);
    preparer();
    ecrire_wav("note.wav", 16364, 1, 1.5, 220);
    ouvrir();
    banc_toucher(CIBLE_LIGNE, 0);
    for (int i = 0; i < 1200 && strcmp(ui_essai_page(), "sound_type"); i++)
        banc_attendre(1);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "sound_type") && !strcmp(ui_essai_lecture(0), "IMPORTED") && !strcmp(ui_essai_lecture(1), "A note")
             && prise_de(son()) && !labo_est_muet(), "la grille : %s, %s %s", ui_essai_page(), ui_essai_lecture(0), ui_essai_lecture(1));
    banc_capture("Types-Choose-Import");
    const int boucle = son_valeur(R_REC_LOOP), fin = son_valeur(R_REC_END);
    VERIFIER(boucle == REC_LOOP_ON, "une note tenue part avec sa boucle");
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_TYPE) == TYPE_KIT && ui_essai_lieu() == LIEU_SYNTH && page()->rang == 0 && !son_modifie(),
             "KIT : type %d, %s, changé %d", son_valeur(R_TYPE), ui_essai_page(), son_modifie());
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF && son_valeur(R_REC_END) > fin && !strcmp(son()->nom, "note"),
             "la prise entière, sans boucle : LOOP %d, END %d après %d", son_valeur(R_REC_LOOP), son_valeur(R_REC_END), fin);
    // Partir sans choisir : le son importé reste une NOTE.
    ouvrir();
    banc_toucher(CIBLE_LIGNE, 0);
    for (int i = 0; i < 1200 && strcmp(ui_essai_page(), "sound_type"); i++)
        banc_attendre(1);
    banc_touche(KEY_B);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new") && prise_de(son()) && son_valeur(R_TYPE) == TYPE_NOTE, "B : %s, type %d",
             ui_essai_page(), son_valeur(R_TYPE));
    // La grille rouverte par RECORD est de nouveau celle du micro.
    banc_ouvrir("sound_type");
    VERIFIER(!strcmp(ui_essai_lecture(0), "RECORD"), "la grille du micro : %s", ui_essai_lecture(0));
    type_livres_poser(avant);
}

static void essai_long(void)
{
    banc_titre("sound_import : un fichier plus long que la prise n'entre que par son début");
    preparer();
    ecrire_wav("long.wav", 16364, 1, 10, 220);
    ouvrir();
    banc_capture("Sound-Import-Long");
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "la ligne");
    banc_attendre(1);
    VERIFIER(!strcmp(ui_essai_page(), "sound_import") && labo_est_muet(), "le travail ne se fait pas muet");
    banc_capture("Sound-Import-Travail");
    VERIFIER(attendre_rec(), "REC ne s'ouvre pas");
    uint32_t nb;
    prise_gardee(&nb);
    VERIFIER(nb == 8 * 16364 && son()->prise_trames == nb, "%u trames gardées", (unsigned)nb);

    banc_titre("sound_import : B arrête, rien n'a changé");
    preparer();
    ecrire_wav("long.wav", 16364, 1, 10, 220);
    ouvrir();
    char avant[NOM_MAX];
    memcpy(avant, son()->nom, NOM_MAX);
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "la ligne");
    banc_attendre(2);
    banc_touche(KEY_B);
    banc_attendre(30);
    VERIFIER(!strcmp(ui_essai_page(), "sound_import") && !strcmp(son()->nom, avant) && !labo_est_muet(),
             "page %s, son %s, muet %d", ui_essai_page(), son()->nom, labo_est_muet());
    // STOP au stylet, puis la page quittée en plein travail.
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "la ligne");
    banc_attendre(2);
    VERIFIER(banc_toucher(CIBLE_BOUTON, B_ARRETER), "STOP");
    banc_attendre(4);
    VERIFIER(!strcmp(son()->nom, avant) && !labo_est_muet(), "après STOP");
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "la ligne");
    banc_attendre(2);
    banc_ouvrir("sound_library");
    banc_attendre(30);
    VERIFIER(!strcmp(son()->nom, avant) && !labo_est_muet(), "après avoir quitté la page");

    banc_titre("sound_import : des changements à perdre, la question d'abord");
    son_geste_debut();
    son_regler(R_REC_ROOT, 40);
    son_regler(P_COUPURE, 100);
    son_geste_fin();
    VERIFIER(son_modifie(), "le son n'est pas changé");
    ouvrir();
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "la ligne");
    banc_attendre(10);
    VERIFIER(feuille_ouverte() && !strcmp(son()->nom, avant), "pas de question");
    banc_toucher(CIBLE_BOUTON, 0xF00);      // DROP (B refermerait sans rien faire)
    VERIFIER(attendre_rec() && !strcmp(son()->nom, "long"), "DROP n'importe pas : %s", son()->nom);
}

static void essai_coque(void)
{
    banc_titre("sound_import : CHOOSE A FILE et CHOOSE A FOLDER, et ce qui arrive");
    preparer();
    faux_coque(true);
    ecrire_wav("m.wav", 16364, 1, 0.5, 220);
    ouvrir();
    int quoi;
    VERIFIER(banc_toucher(CIBLE_BOUTON, B_FICHIER), "CHOOSE A FILE");
    VERIFIER(faux_coque_demandes(&quoi, NULL) == 1 && quoi == COQUE_IMPORTER, "demande %d", quoi);
    VERIFIER(banc_toucher(CIBLE_BOUTON, B_DOSSIER_), "CHOOSE A FOLDER");
    VERIFIER(faux_coque_demandes(&quoi, NULL) == 2 && quoi == COQUE_IMPORTER_DOSSIER, "demande %d", quoi);
    // Aux touches : → mène au premier bouton, → au suivant.
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    banc_attendre(2);
    banc_capture("Sound-Import");
    banc_touche(KEY_A);
    VERIFIER(faux_coque_demandes(&quoi, NULL) == 3 && quoi == COQUE_IMPORTER_DOSSIER, "A : %d", quoi);
    // Deux fichiers arrivent : ils paraissent, le premier arrivé choisi.
    ecrire_wav("z new.wav", 16364, 1, 0.5, 220);
    ecrire_wav("b new.wav", 16364, 1, 0.5, 220);
    banc_attendre(40);
    VERIFIER(!strcmp(ui_essai_lecture(1), "b new"), "le choisi : %s", ui_essai_lecture(1));
    // Plus de fichiers qu'à l'écran : glisser fait défiler sans rien importer.
    for (int i = 0; i < 6; i++)
    {
        char nom[32];
        snprintf(nom, sizeof(nom), "p%d.wav", i);
        ecrire_wav(nom, 16364, 1, 0.1, 220);
    }
    banc_attendre(40);
    int x, y;
    VERIFIER(kit_centre(CIBLE_LIGNE, 3, &x, &y), "la quatrième ligne");
    banc_glisser(x, y, x, y - 60);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "sound_import") && son()->source != SOURCE_PRISE, "glisser a importé");
    banc_capture("Sound-Import-Defile");
    faux_coque(false);
}

static int nb_sons(const char *nom)
{
    static fiche_son_t l[SONS_MAX];
    int n = carte_lister(l, SONS_MAX), k = 0;
    for (int i = 0; i < n; i++)
        k += !strcmp(l[i].nom, nom);
    return nom[0] ? k : n;
}

static void essai_tout(void)
{
    banc_titre("sound_import : ALL fait de chaque fichier un son de la carte");
    preparer();
    ecrire_wav("one.wav", 16364, 1, 0.5, 220);
    ecrire_wav("two.wav", 32728, 2, 0.5, 440);
    ecrire_wav("three.wav", 44100, 2, 0.5, 220);      // refusé sur la DS
    ouvrir();
    VERIFIER(banc_toucher(CIBLE_BOUTON, B_TOUT), "ALL");
    banc_attendre(2);
    VERIFIER(feuille_ouverte(), "pas de question avant ALL");
    banc_capture("Sound-Import-Question");
    banc_touche(KEY_B);
    banc_attendre(10);
    VERIFIER(nb_sons("") == 0, "CANCEL a importé");
    banc_toucher(CIBLE_BOUTON, B_TOUT);
    banc_attendre(2);
    banc_touche(KEY_A);
    attendre_le_bilan();
    VERIFIER(!strcmp(ui_essai_lecture(1), "2 sounds"), "le bilan : %s", ui_essai_lecture(1));
    VERIFIER(nb_sons("") == 2 && nb_sons("one") == 1 && nb_sons("two") == 1, "%d sons sur la carte", nb_sons(""));
    VERIFIER(!labo_est_muet() && !son_modifie() && prise_de(son()), "après ALL");
    banc_capture("Sound-Import-Bilan");
    // Une seconde fois : rien n'est remplacé.
    banc_toucher(CIBLE_BOUTON, B_TOUT);
    banc_attendre(2);
    banc_touche(KEY_A);
    banc_attendre(2);
    attendre_le_bilan();
    VERIFIER(nb_sons("") == 4 && nb_sons("one 2") == 1 && nb_sons("two 2") == 1, "%d sons sur la carte", nb_sons(""));
    // Et le son relu de la carte joue sa prise.
    static fiche_son_t l[SONS_MAX];
    int n = carte_lister(l, SONS_MAX);
    son_t s;
    VERIFIER(n == 4 && l[0].forme == FORME_SAMPLE && carte_charger(l[0].fichier, &s) && s.source == SOURCE_PRISE,
             "%s ne se relit pas", n ? l[0].nom : "?");
}

static void essai(void)
{
    essai_vide();
    essai_ds();
    essai_fort();
    essai_phrase();
    essai_type();
    essai_long();
    essai_coque();
    essai_tout();
    faux_coque(false);
    faux_carte_vider();
}
ESSAI_PAGE("sound_import", essai)
