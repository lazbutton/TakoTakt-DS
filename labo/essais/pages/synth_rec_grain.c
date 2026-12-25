// TakoTakt Lab : l'essai de la page synth_rec_grain (fiche E16 de
// PLAN-SAMPLER.md) : la prise lue par grains, réglée au stylet et aux touches,
// entendue sur une machine forte, enregistrée avec « GRAI » et rouverte.
//
// Une prise du faux micro (une voix) sert à tout.

#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "coeur/grain.h"
#include "coeur/synthe.h"
#include "coeur/synthe_interne.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/historique.h"
#include "prise_essai.h"

#define BLOCS 512                   // un demi-seconde de rendu
static int16_t trait[BLOCS * BLOC * 2], nuage[BLOCS * BLOC * 2], encore[BLOCS * BLOC * 2];

// La note 60 du son en cours, comme un rendu la joue : deux fois le même.
static void rendre(int16_t *s)
{
    labo_rendu_prendre(son());
    labo_rendu_note(son(), 0, 60, 100);
    for (int k = 0; k < BLOCS; k++)
        labo_rendu_bloc(s + k * 2 * BLOC);
    labo_rendu_rendre();
}

static double energie(const int16_t *s)
{
    double e = 0;
    for (int i = 0; i < BLOCS * BLOC * 2; i++)
        e += (double)s[i] * s[i];
    return e;
}

// Une case de la feuille : A tenu, une fois la croix.
static void regler_case(int place, uint32_t croix)
{
    page_focus_poser(place);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | croix, false, 0, 0);
    banc_image(0, false, 0, 0);
    banc_attendre(1);
}

static void glisser_cible(int genre, int id, int dx, int dy)
{
    int x = 0, y = 0;
    VERIFIER(kit_centre(genre, id, &x, &y), "la cible %d/%d n'est pas à l'écran", genre, id);
    banc_glisser(x, y, x + dx, y + dy);
}

static bool carres(int combien)
{
    return banc_presente(CIBLE_POIGNEE, 0) == (combien == 3) && banc_presente(CIBLE_POIGNEE, 1) == (combien == 3)
           && banc_presente(CIBLE_POIGNEE, 2) == (combien >= 1);
}

// Le fichier d'un son de la carte, relu par le lecteur du cœur.
static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    return fseek(ctx, position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

static char chemin[160];

static FILE *ouvrir(const char *fichier, fson_lecteur_t *l)
{
    snprintf(chemin, sizeof(chemin), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", fichier);
    struct stat st;
    FILE *f = stat(chemin, &st) == 0 ? fopen(chemin, "rb") : NULL;
    if (f && fson_ouvrir(l, lire, f, (uint32_t)st.st_size) != FSON_OK)
    {
        fclose(f);
        return NULL;
    }
    return f;
}

static bool ecrire(void *ctx, const void *octets, uint32_t n)
{
    return fwrite(octets, 1, n, ctx) == n;
}

// Le bloc « GRAI » du fichier ; faux : il n'en a pas.
static bool grai(const char *fichier, uint8_t bloc[GRAIN_OCTETS])
{
    fson_lecteur_t l;
    FILE *f = ouvrir(fichier, &l);
    VERIFIER(f != NULL, "%s ne s'ouvre pas", fichier);
    if (!f)
        return false;
    bool a = l.grain && fson_lire_grain(&l, bloc) == FSON_OK;
    fclose(f);
    return a;
}

// Le fichier récrit avec un autre « GRAI » que ce que dit sa recette.
static void recrire_grai(const char *fichier, const uint8_t bloc[GRAIN_OCTETS])
{
    static uint8_t recette[1024];
    static fson_sample_t ecrit;
    fson_lecteur_t l;
    FILE *f = ouvrir(fichier, &l);
    const sample_t *s = carte_sample(son());
    VERIFIER(f && s && l.recette_octets <= sizeof(recette)
                 && fson_lire_recette(&l, recette, l.recette_octets) == FSON_OK,
             "pas de quoi récrire %s", fichier);
    if (!f || !s)
        return;
    patch_t patch;
    fson_lire_patch(&l, &patch);
    char nom[NOM_MAX];
    memcpy(nom, l.entete.nom, NOM_MAX);
    uint32_t octets = l.recette_octets;
    fclose(f);
    fson_son_t x = { .nom = nom, .patch = &patch, .recette = recette, .recette_octets = octets, .sample = &ecrit,
                     .grain = bloc };
    memset(&ecrit, 0, sizeof(ecrit));
    ecrit.frequence = s->frequence;
    ecrit.canaux = s->canaux;
    ecrit.nb_zones = 1;
    ecrit.zones[0].racine = s->zones[0].racine;
    ecrit.zones[0].centiemes = s->zones[0].centiemes;
    ecrit.zones[0].derniere = s->zones[0].derniere;
    ecrit.zones[0].tete = s->zones[0].tete;
    ecrit.zones[0].boucle = s->zones[0].boucle;
    x.zones[0] = s->zones[0].ech;
    x.prise = prise_gardee(&x.prise_trames);
    f = fopen(chemin, "wb");
    VERIFIER(f && fson_ecrire(&x, ecrire, f) == FSON_OK, "%s ne se récrit pas", fichier);
    if (f)
        fclose(f);
}

static void essai(void)
{
    faux_carte_vider();
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas de prise");
    banc_attendre(2);

    banc_titre("synth_rec_grain : sur la DS, d'un trait");
    VERIFIER(banc_ouvrir("synth_rec_grain"), "la page ne s'ouvre pas");
    VERIFIER(son_valeur(R_CLOUD_MODE) == CLOUD_STRAIGHT && page_focus() == 0 && carres(0)
                 && !banc_presente(CIBLE_SURFACE, 0),
             "d'un trait : mode %d, case %d", son_valeur(R_CLOUD_MODE), page_focus());
    rendre(trait);
    // MODE à A seul : Grains, avec ses carrés.
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS, "A sur MODE : %d", son_valeur(R_CLOUD_MODE));
    VERIFIER(carres(3) && banc_presente(CIBLE_SURFACE, 0), "les carrés du nuage");
    rendre(nuage);
    VERIFIER(energie(trait) > 0 && !memcmp(trait, nuage, sizeof(trait)), "la DS ne joue pas d'un trait");
    int grains = 0;
    labo_note_on(60, 100);
    banc_attendre(10);
    VERIFIER(synthe_grain_tete(PISTE_LABO, &grains) < 0, "la DS calcule des grains");
    banc_capture("Synth-Rec-Grain-DS");
    labo_note_off(60);
    labo_silence();

    banc_titre("synth_rec_grain : une machine forte, le nuage s'entend");
    // La puissance seule donne le nuage au synthé, sans rien régler de plus.
    labo_puissance(true);
    labo_note_on(60, 100);
    banc_attendre(20);
    int tete = synthe_grain_tete(PISTE_LABO, &grains);
    VERIFIER(tete >= 0 && grains > 0, "en direct : tête %d, %d grains", tete, grains);
    banc_attendre(2);
    banc_capture("Synth-Rec-Grain");
    // Sous la note tenue, un réglage arrive au synthé sans rien recharger.
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    banc_attendre(10);
    VERIFIER(synthe_grain_tete(PISTE_LABO, &grains) < 0, "Straight en direct : des grains");
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    banc_attendre(10);
    VERIFIER(synthe_grain_tete(PISTE_LABO, &grains) >= 0, "Grains en direct : pas de grains");
    // SYNC compte en pas : le tempo de PLAY les donne.
    son_regler(R_PLAY_TEMPO, 60);
    int lent = (int)S.grain_temps.trames;
    son_regler(R_PLAY_TEMPO, 240);
    VERIFIER(abs(lent - 8182) <= 1 && abs((int)S.grain_temps.trames - 2045) <= 1, "un pas à 60 : %d trames, à 240 : %d",
             lent, (int)S.grain_temps.trames);
    son_regler(R_PLAY_TEMPO, 120);
    labo_note_off(60);
    labo_silence();
    // Le trait d'une machine forte (lu plus finement que sur la DS).
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    rendre(trait);
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    rendre(nuage);
    VERIFIER(energie(nuage) > 0 && memcmp(trait, nuage, sizeof(trait)), "le nuage sonne comme un trait");
    rendre(encore);
    VERIFIER(!memcmp(nuage, encore, sizeof(nuage)), "deux rendus du nuage diffèrent");
    // Avec du hasard aussi : sa graine est reposée à chaque note du rendu.
    son_regler(R_CLOUD_SPRAY_POS, 60);
    son_regler(R_CLOUD_SPRAY_PAN, 100);
    rendre(nuage);
    rendre(encore);
    VERIFIER(!memcmp(nuage, encore, sizeof(nuage)), "deux rendus d'un nuage dispersé diffèrent");
    son_regler(R_CLOUD_SPRAY_POS, 0);
    son_regler(R_CLOUD_SPRAY_PAN, 0);
    rendre(nuage);
    // Un réglage arrive au synthé : un autre son. Straight : de nouveau le trait.
    son_regler(R_CLOUD_SIZE, 20);
    rendre(encore);
    VERIFIER(memcmp(nuage, encore, sizeof(nuage)), "SIZE ne s'entend pas");
    son_regler(R_CLOUD_SIZE, 83);
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    rendre(encore);
    VERIFIER(!memcmp(trait, encore, sizeof(trait)), "de retour à Straight : pas le trait");
    // SYNC : la taille d'un grain suit le tempo de PLAY.
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    son_regler(R_CLOUD_SYNC, 1);
    son_regler(R_PLAY_TEMPO, 60);
    rendre(nuage);
    son_regler(R_PLAY_TEMPO, 200);
    rendre(encore);
    VERIFIER(memcmp(nuage, encore, sizeof(nuage)), "SYNC ne suit pas le tempo");
    son_regler(R_CLOUD_SYNC, 0);
    son_regler(R_PLAY_TEMPO, 120);

    banc_titre("synth_rec_grain : la fenêtre et la place, au stylet sur l'onde");
    int lignes = historique_nb_lignes();
    glisser_cible(CIBLE_POIGNEE, 0, 60, 0);
    VERIFIER(son_valeur(R_CLOUD_WINDOW_FROM) == 32, "WINDOW FROM : %d", son_valeur(R_CLOUD_WINDOW_FROM));
    VERIFIER(historique_nb_lignes() == lignes + 1, "un glissé : %d lignes de plus", historique_nb_lignes() - lignes);
    glisser_cible(CIBLE_POIGNEE, 1, -60, 0);
    VERIFIER(son_valeur(R_CLOUD_WINDOW_TO) == 95, "WINDOW TO : %d", son_valeur(R_CLOUD_WINDOW_TO));
    VERIFIER(son_valeur(R_CLOUD_POSITION) == 0, "POSITION au départ : %d", son_valeur(R_CLOUD_POSITION));
    glisser_cible(CIBLE_POIGNEE, 2, 30, 0);
    VERIFIER(abs(son_valeur(R_CLOUD_POSITION) - 32) <= 1 && page_focus() == 3, "POSITION tirée : %d, case %d",
             son_valeur(R_CLOUD_POSITION), page_focus());
    // Le stylet sur l'onde : la place vient dessous, dans la fenêtre.
    banc_stylet(128, 70);
    VERIFIER(abs(son_valeur(R_CLOUD_POSITION) - 64) <= 1, "POSITION sous le stylet : %d", son_valeur(R_CLOUD_POSITION));
    banc_glisser(128, 70, 250, 70);
    VERIFIER(son_valeur(R_CLOUD_POSITION) == 127, "au-delà de la fenêtre : %d", son_valeur(R_CLOUD_POSITION));
    VERIFIER(son_valeur(R_CLOUD_WINDOW_FROM) == 32 && son_valeur(R_CLOUD_WINDOW_TO) == 95, "la fenêtre a bougé");

    banc_titre("synth_rec_grain : les feuilles et leurs cases");
    banc_toucher(CIBLE_ONGLET, 1);              // SHAPE
    VERIFIER(son_valeur(R_CLOUD_INTERVAL) == 0, "INTERVAL au départ");
    banc_toucher(CIBLE_CASE, 5);
    VERIFIER(son_valeur(R_CLOUD_INTERVAL) == 1 && page_focus() == 5, "la case INTERVAL : %d, case %d",
             son_valeur(R_CLOUD_INTERVAL), page_focus());
    glisser_cible(CIBLE_CASE, 3, 0, -10);
    VERIFIER(son_valeur(R_CLOUD_WINDOW_FROM) == 42, "la case WIN FROM : %d", son_valeur(R_CLOUD_WINDOW_FROM));
    banc_toucher(CIBLE_ONGLET, 0);              // CLOUD
    int taille = son_valeur(R_CLOUD_SIZE);
    regler_case(1, KEY_UP);
    VERIFIER(son_valeur(R_CLOUD_SIZE) == taille + 10, "A + haut sur SIZE : %d", son_valeur(R_CLOUD_SIZE));
    // La croix sous la dernière rangée : la feuille suivante, dans sa colonne.
    page_focus_poser(4);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 0, "la feuille d'après : case %d", page_focus());
    int pan = son_valeur(R_CLOUD_SPRAY_PAN);
    regler_case(0, KEY_UP);
    VERIFIER(son_valeur(R_CLOUD_SPRAY_PAN) > pan, "SHAPE : la première case n'est pas S PAN");
    page_focus_poser(6);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 2, "MOTION dans la colonne : case %d", page_focus());
    banc_touche(KEY_UP);
    VERIFIER(page_focus() == 6, "et de retour à SHAPE : case %d", page_focus());
    banc_touche(KEY_DOWN);
    page_focus_poser(0);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_CLOUD_SYNC) == 1, "MOTION : A sur SYNC : %d", son_valeur(R_CLOUD_SYNC));
    banc_touche(KEY_A);
    // THICK n'a rien sous lui : la feuille d'après, les nuages.
    page_focus_poser(3);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() < 0, "les nuages : la croix sur une case, %d", page_focus());

    banc_titre("synth_rec_grain : les cinq nuages tout faits");
    for (int n = 0; n < NB_NUAGES; n++)
        VERIFIER(banc_presente(CIBLE_BOUTON, n), "le bouton %d", n);
    banc_capture("Synth-Rec-Grain-Presets");
    // Aux touches : un cran à droite, A.
    uint8_t attendu[GRAIN_OCTETS], lu[GRAIN_OCTETS];
    son_nuage(son(), attendu);
    VERIFIER(grain_prereglage(NUAGE_PLUIE, attendu), "pas de nuage Pluie");
    lignes = historique_nb_lignes();
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    son_nuage(son(), lu);
    VERIFIER(!memcmp(lu, attendu, GRAIN_OCTETS), "Rain n'est pas celui de grain.h");
    VERIFIER(lu[G_FENETRE_DE] == 42 && lu[G_FENETRE_A] == 95, "la fenêtre du son perdue : %d, %d", lu[G_FENETRE_DE],
             lu[G_FENETRE_A]);
    VERIFIER(historique_nb_lignes() == lignes + 1, "un nuage : %d lignes de plus", historique_nb_lignes() - lignes);
    VERIFIER(historique_revenir(1), "pas de retour");
    son_nuage(son(), lu);
    VERIFIER(memcmp(lu, attendu, GRAIN_OCTETS), "le retour garde Rain");
    VERIFIER(historique_revenir(0), "pas de retour à Now");
    son_nuage(son(), lu);
    VERIFIER(!memcmp(lu, attendu, GRAIN_OCTETS), "Now n'est pas Rain");
    // Au stylet.
    banc_toucher(CIBLE_BOUTON, NUAGE_GEL);
    VERIFIER(son_valeur(R_CLOUD_FREEZE) == 1, "Freeze ne gèle pas");
    rendre(nuage);
    VERIFIER(energie(nuage) > 0, "Freeze ne sonne pas");
    // Sous les nuages, BLEND et FOLLOW ; au-dessus, la feuille MOTION.
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 4, "sous les nuages : case %d", page_focus());
    banc_touche(KEY_UP);
    VERIFIER(page_focus() < 0, "retour aux nuages : case %d", page_focus());
    banc_touche(KEY_UP);
    VERIFIER(page_focus() == 4, "MOTION par sa rangée du bas : case %d", page_focus());
    banc_toucher(CIBLE_ONGLET, 0);

    banc_titre("synth_rec_grain : « GRAI », enregistré et rouvert");
    labo_puissance(false);              // la DS écrit la prise et son nuage
    uint8_t regle[GRAIN_OCTETS];
    son_regler(R_CLOUD_SPRAY_PITCH, 7);
    son_regler(R_CLOUD_BLEND, 99);
    son_nuage(son(), regle);
    VERIFIER(carte_ecriture(son()) == ECRIRE_PRISE && regle[G_LECTURE] == LECTURE_GRAINS, "écriture %d",
             carte_ecriture(son()));
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    VERIFIER(grai(fichier, lu) && !memcmp(lu, regle, GRAIN_OCTETS), "« GRAI » n'est pas le bloc du son");
    son_t relu;
    VERIFIER(carte_charger(fichier, &relu), "pas rouvert");
    son_charger(&relu, "essai");
    son_nuage(son(), lu);
    VERIFIER(!memcmp(lu, regle, GRAIN_OCTETS), "rouvert : un autre bloc");
    // « GRAI » est ce que le type a fait des réglages : la recette, qui les a tels quels,
    // l'emporte (carte_sons.c). Il ne sert qu'à un fichier dont elle n'en dit rien.
    uint8_t autre[GRAIN_OCTETS];
    memcpy(autre, regle, GRAIN_OCTETS);
    autre[G_TAILLE] = 40;
    recrire_grai(fichier, autre);
    VERIFIER(carte_charger(fichier, &relu), "le fichier récrit ne se rouvre pas");
    son_charger(&relu, "essai");
    son_nuage(son(), lu);
    VERIFIER(!memcmp(lu, regle, GRAIN_OCTETS), "« GRAI » l'emporte sur la recette : SIZE %d", son_valeur(R_CLOUD_SIZE));
    // Sans nuage, pas de « GRAI ».
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    VERIFIER(carte_enregistrer(son(), fichier) && !grai(fichier, lu), "un trait écrit « GRAI »");
    // Une machine forte écrit la prise telle quelle avec son nuage aussi.
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    labo_puissance(true);
    son_nuage(son(), regle);
    VERIFIER(carte_enregistrer(son(), fichier) && grai(fichier, lu) && !memcmp(lu, regle, GRAIN_OCTETS),
             "forte : pas « GRAI » avec la prise");
    labo_puissance(false);
    faux_carte_vider();
}
ESSAI_PAGE("synth_rec_grain", essai)
