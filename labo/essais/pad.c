// TakoTakt Lab : l'essai de ce que PAD cuit (../source/modele/cuire_pad.c, fiche T20),
// sur la fausse DS : la nappe se fait par étapes, tourne sans couture, la même à l'octet
// quand rien n'a changé ; SMEAR, TONE et TUNE s'entendent à la mesure ; rouverte, elle ne
// se refait pas, et la DS joue celle de l'iPhone.
//
//   make pad && ./pad            ./pad cout : ce que coûte la plus longue sur le Mac

#include <math.h>
#include <stdlib.h>
#include <time.h>

#include "banc.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/cuire_pad.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"

#define RACINE_VOIX 57              // le La à 220 Hz

static double PCM_X[8 * 32728];
static int16_t PCM[8 * 32728];

// Pour TONE : un son qui a des aigus (une scie de 24 harmoniques), et non une voix.
static double RICHE[24];
static bool riche;

// Deux sons à la suite, d'une seconde chacun, gardés comme une prise de PAD.
static void prendre(double note1, double note2, double centiemes)
{
    const uint32_t f = prise_freq(), nb = 2 * f;
    memset(PCM_X, 0, sizeof(PCM_X));
    faux_graine(11);
    faux_voix(PCM_X, nb, &(faux_voix_t){ .note = note1, .centiemes = centiemes, .fin = f, .attaque = 0.005, .relache = 0.005, .force = 15000,
                                         .harmoniques = riche ? RICHE : NULL, .nb_harmoniques = riche ? 24 : 0 });
    faux_voix(PCM_X, nb, &(faux_voix_t){ .note = note2, .centiemes = centiemes, .debut = f, .fin = nb, .attaque = 0.005, .relache = 0.005,
                                         .force = 15000, .harmoniques = riche ? RICHE : NULL, .nb_harmoniques = riche ? 24 : 0 });
    faux_convertir(PCM_X, nb, &(faux_fond_t){ .souffle = 5 }, PCM);
    const prise_t p = { .pcm = PCM, .nb = nb, .debut = 0, .fin = nb, .note = RACINE_VOIX, .centiemes = (int)centiemes };
    VERIFIER(essai_garder(&p), "pas gardée");
    son_regler(R_REC_ROOT, RACINE_VOIX);
    type_changer(TYPE_PAD);
}

static void commencer(double note2, double centiemes)
{
    banc_demarrer();
    labo_puissance(true);
    prendre(RACINE_VOIX, note2, centiemes);
}

static bool faire(void) { return pad_commencer() && pad_finir(); }

static uint32_t empreinte(const int16_t *x, uint32_t nb)
{
    uint32_t h = 2166136261u;
    for (uint32_t i = 0; x && i < nb; i++)
        h = (h ^ (uint16_t)x[i]) * 16777619u;
    return h;
}

static uint32_t celle_ci(void)
{
    uint32_t nb;
    const int16_t *x = prise_faite(&nb, NULL);
    return empreinte(x, nb);
}

// Le niveau d'une fréquence dans nb trames de la boucle, prise en rond.
static double niveau(const int16_t *x, uint32_t boucle, uint32_t de, uint32_t nb, double hertz)
{
    double re = 0, im = 0;
    for (uint32_t i = 0; i < nb; i++)
    {
        const double v = x[(de + i) % boucle] * (0.5 - 0.5 * cos(2 * M_PI * (i + 0.5) / nb)), p = 2 * M_PI * hertz * i / prise_freq();
        re += v * cos(p);
        im += v * sin(p);
    }
    return 4 * sqrt(re * re + im * im) / nb;
}

// La couture : l'écart entre deux trames voisines, et ce qu'une droite n'en prévoit pas,
// là où la boucle se referme, contre le plus fort partout ailleurs ; et le niveau autour.
static void verifier_couture(const char *quoi)
{
    uint32_t nb;
    const int16_t *x = pad_boucle(&nb);
    VERIFIER(x && nb > 1000, "%s : pas de boucle", quoi);
    if (!x)
        return;
    int saut = 0, coude = 0, saut_ici = 0, coude_ici = 0;
    double autour = 0, tout = 0;
    const uint32_t pres = prise_freq() / 50;
    for (uint32_t i = 0; i < nb; i++)
    {
        const int a = x[i], b = x[(i + 1) % nb], c = x[(i + 2) % nb];
        const int s = abs(b - a), k = abs(c - 2 * b + a);
        const bool ici = i + 2 >= nb;
        int *ps = ici ? &saut_ici : &saut, *pk = ici ? &coude_ici : &coude;
        *ps = s > *ps ? s : *ps;
        *pk = k > *pk ? k : *pk;
        tout += (double)a * a / nb;
        if (i < pres || i >= nb - pres)
            autour += (double)a * a / (2 * pres);
    }
    VERIFIER(saut_ici <= saut && coude_ici <= coude, "%s : un saut de %d (ailleurs %d), un coude de %d (%d)", quoi, saut_ici, saut,
             coude_ici, coude);
    VERIFIER(autour > tout / 8 && autour < tout * 8, "%s : la couture se creuse (%.0f contre %.0f)", quoi, sqrt(autour), sqrt(tout));
}

// ---------------------------------------------------------------------------

static void essai_faire(void)
{
    banc_titre("pad : tant que MAKE n'est pas passé, la prise joue comme une note");
    commencer(RACINE_VOIX, 0);
    uint32_t nb, tout;
    int16_t *copie;
    VERIFIER(!pad_boucle(&nb) && !nb && !pad_a_jour() && pad_avance() < 0, "une nappe avant MAKE");
    const sample_t note = *prise_cuite();
    const int16_t *prise = prise_gardee(&tout);
    copie = malloc(tout * sizeof(int16_t));
    memcpy(copie, prise, tout * sizeof(int16_t));

    banc_titre("pad : MAKE, par étapes ; la nappe est une prise de plus, et la zone boucle");
    son_marquer(false);
    VERIFIER(pad_commencer(), "MAKE ne part pas");
    int etapes = 0, avant = 0;
    while (pad_avancer())
    {
        etapes++;
        VERIFIER(pad_avance() >= avant, "l'avance recule : %d puis %d", avant, pad_avance());
        avant = pad_avance();
        VERIFIER(prise_cuite()->zones[0].ech == note.zones[0].ech, "la note change avant la fin");
    }
    VERIFIER(etapes > 40 && etapes < 400 && avant >= 95 && pad_avance() < 0, "%d étapes, jusqu'à %d %%", etapes, avant);
    int type;
    const uint32_t f = prise_freq();
    const int16_t *g = prise_faite(&nb, &type);
    VERIFIER(g && type == TYPE_PAD && nb == 8 * f && prises_nb(son()) == 1 && son_modifie(), "la prise faite : %u trames", (unsigned)nb);
    uint32_t boucle;
    const int16_t *x = pad_boucle(&boucle);
    const sample_t *s = prise_cuite();
    const sample_zone_t *z = &s->zones[0];
    VERIFIER(s->nb_zones == 1 && z->ech + z->tete == x && z->boucle == boucle && z->racine == RACINE_VOIX && !z->centiemes
             && z->derniere == 127, "la zone : tête %u, boucle %u, racine %d", (unsigned)z->tete, (unsigned)z->boucle, z->racine);
    VERIFIER(boucle > 8 * f - f / 50 && boucle < 8 * f, "la boucle : %u trames", (unsigned)boucle);
    VERIFIER(x + boucle < g + nb, "elle sort de la prise faite");
    // Ce qui l'entoure est elle-même, et l'entrée part de rien.
    VERIFIER(!memcmp(x + boucle, x, 64 * sizeof(int16_t)) && !memcmp(x - 64, x + boucle - 64, 64 * sizeof(int16_t)), "les marges");
    VERIFIER(abs(z->ech[0]) < 400, "l'entrée claque : %d", z->ech[0]);
    int crete = 0;
    for (uint32_t i = 0; i < boucle; i++)
        crete = abs(x[i]) > crete ? abs(x[i]) : crete;
    VERIFIER(crete > 29000 && crete < 29400, "la crête : %d", crete);
    prise = prise_gardee(&tout);
    VERIFIER(!memcmp(prise, copie, tout * sizeof(int16_t)), "la prise a changé");
    free(copie);
    verifier_couture("huit secondes");

    banc_titre("pad : deux MAKE des mêmes réglages, les mêmes octets ; un réglage, une autre nappe");
    const uint32_t h = celle_ci();
    VERIFIER(faire() && celle_ci() == h, "la seconde diffère");
    static const struct { int id, v; } R[] =
    {
        { R_PAD_FROM, 40 }, { R_PAD_SPAN, 150 }, { R_PAD_SMEAR, 0 }, { R_PAD_SMEAR, 100 }, { R_PAD_TONE, -30 }, { R_PAD_TONE, 50 },
        { R_PAD_LENGTH, 0 }, { R_PAD_LENGTH, 1 }, { R_PAD_SPAN, 5 },
    };
    uint32_t avant_h = h;
    for (size_t i = 0; i < sizeof(R) / sizeof(R[0]); i++)
    {
        VERIFIER(pad_a_jour(), "pas à jour avant %s", REGLAGES[R[i].id].nom);
        son_regler(R[i].id, R[i].v);
        VERIFIER(!pad_a_jour() && celle_ci() == avant_h, "%s à %d : la page croit la nappe à jour", REGLAGES[R[i].id].nom, R[i].v);
        VERIFIER(faire() && celle_ci() != avant_h, "%s à %d : la même nappe", REGLAGES[R[i].id].nom, R[i].v);
        avant_h = celle_ci();
        char quoi[32];
        snprintf(quoi, sizeof(quoi), "%s %d", REGLAGES[R[i].id].nom, R[i].v);
        verifier_couture(quoi);
    }
    prise_faite(&nb, NULL);
    VERIFIER(nb == 4 * f, "LENGTH 4 s : %u trames", (unsigned)nb);
}

static void essai_part(void)
{
    banc_titre("pad : la part, dans ce que REC garde");
    commencer(RACINE_VOIX, 0);
    const uint32_t f = prise_freq();
    uint32_t debut, fin, de, a;
    son_regler(R_REC_START, 50);
    VERIFIER(pad_part(&debut, &fin, &de, &a) && debut == f / 2 && de == debut && a - de == 60 * f / 100, "FROM 0 : de %u à %u", (unsigned)de,
             (unsigned)a);
    son_regler(R_PAD_FROM, 30);
    VERIFIER(pad_part(&debut, &fin, &de, &a) && de == debut + 30 * f / 100, "FROM 30 : %u", (unsigned)de);
    son_regler(R_PAD_FROM, 500);
    VERIFIER(son_valeur(R_PAD_FROM) == 150 - 60 && pad_part(&debut, &fin, &de, &a) && a <= fin && fin - a < f / 50, "FROM au bout : %d",
             son_valeur(R_PAD_FROM));
    son_regler(R_PAD_SPAN, 500);
    VERIFIER(son_valeur(R_PAD_SPAN) == 60, "SPAN au bout : %d", son_valeur(R_PAD_SPAN));
    son_regler(R_PAD_FROM, 0);
    son_regler(R_PAD_SPAN, 500);
    VERIFIER(son_valeur(R_PAD_SPAN) == 150, "SPAN, toute la prise : %d", son_valeur(R_PAD_SPAN));
    // Une prise plus courte que la part de départ, et trop courte pour rien.
    son_regler(R_REC_END, 80);
    VERIFIER(pad_part(&debut, &fin, &de, &a) && de == debut && a == fin, "END l'arrête");
    VERIFIER(faire(), "30 centièmes : pas faite");
    son_regler(R_REC_END, 55);
    VERIFIER(!pad_part(&debut, &fin, &de, &a) && !pad_commencer() && pad_refus() == PAD_COURTE, "cinq centièmes : refus %d", pad_refus());
}

// SMEAR : deux notes à la suite, l'une puis l'autre dans la part.
static double ecart_de_couleur(int smear, double *ici)
{
    commencer(RACINE_VOIX + 7, 0);
    son_regler(R_PAD_SPAN, 200);
    son_regler(R_PAD_SMEAR, smear);
    VERIFIER(faire(), "SMEAR %d : pas faite", smear);
    uint32_t nb;
    const int16_t *x = pad_boucle(&nb);
    // La note de la seconde moitié contre celle de la première, au départ de la boucle et à
    // mi-chemin (l'autre bout de la part). La moyenne sur une seconde et demie.
    double db[2];
    for (int k = 0; k < 2; k++)
    {
        double bas = 0, haut = 0;
        for (int i = -4; i <= 4; i++)
        {
            const uint32_t de = (uint32_t)((int64_t)nb + k * nb / 2 + i * (int)prise_freq() / 6) % nb;
            bas += pow(niveau(x, nb, de, prise_freq() / 4, 219.75), 2);
            haut += pow(niveau(x, nb, de, prise_freq() / 4, 329.25), 2);
        }
        db[k] = 10 * log10(haut / bas);
    }
    *ici = db[0];
    return db[1] - db[0];
}

static void essai_smear(void)
{
    banc_titre("pad : SMEAR 0 suit la prise, 100 n'en garde que la couleur");
    double ici;
    const double net = ecart_de_couleur(0, &ici), milieu = ecart_de_couleur(50, &ici), flou = ecart_de_couleur(100, &ici);
    printf("  la seconde note contre la première, d'un bout à l'autre : %.1f, %.1f, %.1f dB\n", net, milieu, flou);
    VERIFIER(net > 20 && fabs(flou) < 6 && net > flou + 15 && net >= milieu - 3 && milieu >= flou - 3, "%.1f, %.1f, %.1f dB", net, milieu,
             flou);
    // Toute la part y est, et non son seul début : les deux notes sonnent à la fois.
    VERIFIER(fabs(ici) < 10, "à 100, la seconde note est à %.1f dB de la première", ici);
}

static void essai_tone(void)
{
    banc_titre("pad : TONE, les aigus contre les graves");
    double db[3];
    riche = true;
    for (int h = 0; h < 24; h++)
        RICHE[h] = 1.0 / (h + 1);
    for (int i = 0; i < 3; i++)
    {
        commencer(RACINE_VOIX, 0);
        son_regler(R_PAD_TONE, 50 * (i - 1));
        VERIFIER(faire(), "pas faite");
        uint32_t nb;
        const int16_t *x = pad_boucle(&nb);
        double bas = 0, haut = 0;
        for (uint32_t de = 0; de < nb; de += prise_freq() / 4)
        {
            bas += pow(niveau(x, nb, de, prise_freq() / 4, 219.75), 2);
            for (int h = 14; h < 18; h++)
                haut += pow(niveau(x, nb, de, prise_freq() / 4, 219.75 * h), 2);
        }
        db[i] = 10 * log10(haut / bas);
    }
    riche = false;
    // (Le filtre, au calcul : 10 dB de chaque côté à 3,3 kHz.)
    printf("  3 à 4 kHz contre 220 Hz : %.1f, %.1f, %.1f dB\n", db[0], db[1], db[2]);
    VERIFIER(db[1] - db[0] > 8 && db[1] - db[0] < 14 && db[2] - db[1] > 8 && db[2] - db[1] < 14, "%.1f, %.1f, %.1f dB", db[0], db[1], db[2]);
}

static int justesse(void)
{
    uint32_t nb;
    int note = 0, centiemes = 0;
    const int16_t *x = pad_boucle(&nb);
    VERIFIER(x && prise_note(x, 0, nb, &note, &centiemes), "pas de note dans la nappe");
    return note * 100 + centiemes - 100 * RACINE_VOIX;
}

static void essai_tune(void)
{
    banc_titre("pad : TUNE On ramène la nappe sur ROOT, Off la laisse telle quelle");
    static const int ECARTS[] = { -30, 0, 22 };
    for (size_t i = 0; i < sizeof(ECARTS) / sizeof(ECARTS[0]); i++)
    {
        commencer(RACINE_VOIX, ECARTS[i]);
        son_regler(R_PAD_TUNE, 1);
        VERIFIER(faire(), "pas faite");
        const int juste = justesse();
        VERIFIER(abs(juste) <= 6, "%d : On sonne à %d centièmes", ECARTS[i], juste);
        son_regler(R_PAD_TUNE, 0);
        VERIFIER(!pad_a_jour() && faire(), "Off : pas refaite");
        const int telle = justesse();
        VERIFIER(abs(telle - ECARTS[i]) <= 6, "%d : Off sonne à %d centièmes", ECARTS[i], telle);
        // Accordée ou non, la touche de ROOT la joue à sa vitesse.
        VERIFIER(prise_cuite()->zones[0].racine == RACINE_VOIX && !prise_cuite()->zones[0].centiemes, "la zone n'est pas sur ROOT");
    }
}

static void essai_a_jour(void)
{
    banc_titre("pad : la page sait ce qui a fait la nappe, l'historique ne la trompe pas");
    commencer(RACINE_VOIX, 0);
    VERIFIER(faire() && pad_a_jour(), "à jour");
    son_regler(R_PAD_SMEAR, 30);
    VERIFIER(faire() && pad_a_jour(), "refaite à 30");
    VERIFIER(historique_revenir(1) && son_valeur(R_PAD_SMEAR) == 80, "SMEAR revenu à %d", son_valeur(R_PAD_SMEAR));
    VERIFIER(!pad_a_jour(), "la nappe de 30 passe pour celle de 80");
    son_regler(R_PAD_SMEAR, 30);
    VERIFIER(pad_a_jour(), "remis à 30, elle est à jour");
    // Ce qui n'entre pas dans la nappe ne la périme pas ; la prise récrite, si.
    son_regler(P_COUPURE, 40);
    son_regler(R_REC_ROOT, 60);
    VERIFIER(!pad_a_jour(), "ROOT accorde la nappe");
    son_regler(R_PAD_TUNE, 0);
    VERIFIER(faire(), "pas faite");
    son_regler(R_REC_ROOT, 62);
    VERIFIER(pad_a_jour() && prise_cuite()->zones[0].racine == 62, "sans TUNE, ROOT ne fait que la déplacer");
    uint32_t nb;
    const int16_t *x = prise_gardee(&nb);
    for (uint32_t i = 0; i < nb; i++)
        PCM[i] = (int16_t)(x[i] / 2);
    VERIFIER(prise_remplacer(PCM, nb) && pad_boucle(&nb) && !pad_a_jour(), "la prise récrite");

    banc_titre("pad : changer de type et revenir ne la refait pas ; une prise neuve l'oublie");
    const uint32_t h = celle_ci();
    type_changer(TYPE_NOTE);
    pad_boucle(&nb);
    VERIFIER(prise_cuite()->zones[0].boucle != nb, "une NOTE joue la nappe");
    type_changer(TYPE_PAD);
    VERIFIER(celle_ci() == h && prise_cuite()->zones[0].boucle == nb, "au retour");
    prendre(60, 60, 0);
    VERIFIER(!pad_boucle(&nb), "la nappe d'une autre prise");
}

static void essai_arret(void)
{
    banc_titre("pad : abandonnée, refusée, ou menée sous X et pendant un rendu");
    commencer(RACINE_VOIX, 0);
    uint32_t nb;
    VERIFIER(pad_commencer() && pad_avancer() && pad_avancer(), "ne part pas");
    pad_abandonner();
    VERIFIER(pad_avance() < 0 && !pad_avancer() && !pad_boucle(&nb), "abandonnée");
    // Commencée deux fois : la première s'en va.
    VERIFIER(pad_commencer() && pad_avancer() && faire() && pad_boucle(&nb), "recommencée");
    // X tenu : rien ne part ; ce qui était parti finit.
    son_regler(R_PAD_SMEAR, 10);
    const uint32_t h = celle_ci();
    VERIFIER(pad_commencer(), "ne part pas");
    historique_ecouter_depart(true);
    VERIFIER(pad_finir(), "sous X, elle ne finit pas");
    historique_ecouter_depart(false);
    pad_boucle(&nb);
    VERIFIER(celle_ci() != h && pad_a_jour() && prise_cuite()->zones[0].boucle == nb, "au lâcher");
    historique_ecouter_depart(true);
    VERIFIER(!pad_commencer() && pad_avance() < 0, "MAKE part sous X");
    historique_ecouter_depart(false);
    // Un rendu lit les prises : elle attend.
    son_regler(reglage_inter(2), 1);
    son_regler(R_PAD_SMEAR, 90);
    VERIFIER(pad_commencer(), "ne part pas");
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    for (int i = 0; i < 400; i++)
        pad_avancer();
    VERIFIER(pad_avance() == 99 && !pad_a_jour(), "posée sous le rendu : %d", pad_avance());
    rendu_annuler();
    VERIFIER(pad_finir() && pad_a_jour(), "après le rendu");

    banc_titre("pad : le socle l'avance ; une autre prise, un autre type l'abandonnent ; la carte la finit");
    commencer(RACINE_VOIX, 0);
    VERIFIER(pad_commencer(), "ne part pas");
    int images = 0;
    for (; type_avance() >= 0 && images < 400; images++)
        type_avancer();
    VERIFIER(images > 5 && images < 200 && pad_boucle(&nb) && pad_a_jour(), "%d images", images);
    // Un réglage changé en route : elle finit, et ne passe pas pour celle d'aujourd'hui.
    VERIFIER(pad_commencer(), "ne part pas");
    type_avancer();
    son_regler(R_PAD_SMEAR, 55);
    type_finir();
    VERIFIER(type_avance() < 0 && pad_boucle(&nb) && !pad_a_jour(), "SMEAR en route : %d", type_avance());
    VERIFIER(pad_commencer(), "ne part pas");
    type_avancer();
    prendre(60, 60, 0);
    type_changer(TYPE_PAD);
    type_avancer();
    VERIFIER(type_avance() < 0 && !pad_boucle(&nb), "une autre prise a reçu la nappe de celle d'avant");
    VERIFIER(pad_commencer(), "ne part pas");
    type_avancer();
    type_changer(TYPE_NOTE);
    type_avancer();
    type_changer(TYPE_PAD);
    VERIFIER(type_avance() < 0 && !pad_boucle(&nb), "changé de type, elle se fait encore");
    VERIFIER(pad_commencer(), "ne part pas");
    type_avancer();
    char fichier[FICHIER_MAX];
    son_t s;
    faux_carte_vider();
    carte_init();
    VERIFIER(type_avance() >= 0 && carte_enregistrer(son(), fichier) && type_avance() < 0, "écrite en route");
    const uint32_t ecrite = celle_ci();
    prendre(RACINE_VOIX, RACINE_VOIX, 0);
    VERIFIER(carte_charger(fichier, &s), "pas rouverte");
    son_charger(&s, "Nappe loaded");
    VERIFIER(pad_boucle(&nb) && pad_a_jour() && celle_ci() == ecrite, "le fichier n'a pas la nappe");
    faux_carte_vider();

    banc_titre("pad : la DS ne la fait pas, et le dit");
    banc_demarrer();
    prendre(RACINE_VOIX, RACINE_VOIX, 0);
    VERIFIER(!pad_commencer() && pad_refus() == PAD_IPHONE && pad_avance() < 0 && !pad_boucle(&nb), "refus %d", pad_refus());
}

// Des notes tenues pendant qu'on la refait : rien ne lit une nappe rendue (ASan) ; et ce
// qui sort au passage de la couture est aussi lisse qu'ailleurs.
static void essai_en_jouant(void)
{
    banc_titre("pad : des notes tenues d'une nappe à l'autre");
    commencer(RACINE_VOIX, 0);
    son_regler(R_PAD_LENGTH, 0);
    labo_note_on(RACINE_VOIX, 100);
    for (int i = 0; i < 4; i++)
    {
        son_regler(R_PAD_SMEAR, 20 * i);
        VERIFIER(faire(), "pas faite");
        labo_note_on(RACINE_VOIX + 3 + i, 100);
        banc_attendre(i % 2 ? 2 : 150);
    }
    labo_silence();

    banc_titre("pad : la couture, à la sortie du Lab");
    static int16_t sortie[2 * 5 * 32768];
    const int trames = 5 * 32768;
    son_regler(P_COUPURE, 127);
    labo_note_on(RACINE_VOIX, 100);
    labo_rendre(sortie, trames);
    labo_note_off(RACINE_VOIX);
    uint32_t boucle;
    pad_boucle(&boucle);
    // La boucle se referme vers « tête + boucle », puis une boucle plus loin.
    int partout = 0, coutures = 0;
    for (int i = 8192; i < trames - 2; i++)
    {
        const int k = abs(sortie[2 * i + 4] - 2 * sortie[2 * i + 2] + sortie[2 * i]);
        const uint32_t p = (uint32_t)i % boucle;
        int *ou = p < 2048 ? &coutures : &partout;
        *ou = k > *ou ? k : *ou;
    }
    VERIFIER(partout > 0 && coutures <= partout * 5 / 4, "autour des coutures %d, ailleurs %d", coutures, partout);
}

static void essai_fichier(void)
{
    banc_titre("pad : rouverte, elle ne se refait pas ; la DS joue celle de l'iPhone");
    faux_carte_vider();
    commencer(RACINE_VOIX + 7, 0);
    son_regler(R_PAD_SPAN, 200);
    son_nommer("Nappe");
    VERIFIER(faire(), "pas faite");
    const uint32_t h = celle_ci();
    uint32_t boucle, nb;
    pad_boucle(&boucle);
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    prendre(60, 60, 0);
    son_t s;
    VERIFIER(carte_charger(fichier, &s), "pas rouvert");
    son_charger(&s, "Nappe loaded");
    VERIFIER(son_valeur(R_TYPE) == TYPE_PAD && celle_ci() == h && pad_avance() < 0 && pad_a_jour(), "rouverte : pas la même");
    VERIFIER(prise_cuite()->zones[0].boucle == boucle, "elle ne joue pas");
    son_regler(R_PAD_TONE, 10);
    VERIFIER(!pad_a_jour(), "rouverte, elle a oublié ce qui l'a faite");

    banc_demarrer();                // la DS
    VERIFIER(!labo_est_forte() && carte_charger(fichier, &s), "la DS ne l'ouvre pas");
    son_charger(&s, "Nappe loaded");
    const int16_t *x = pad_boucle(&nb);
    VERIFIER(x && nb == boucle / 2 && prise_cuite()->zones[0].boucle == nb && prise_cuite()->zones[0].ech + prise_cuite()->zones[0].tete == x,
             "sur la DS : %u trames pour %u", (unsigned)nb, (unsigned)boucle / 2);
    VERIFIER(prise_cuite()->frequence == SAMPLE_FREQ_DEMI && pad_a_jour(), "la fréquence, ou « à jour »");
    verifier_couture("réduite pour la DS");
    // La marge a servi : ce qui suit la boucle est encore son début.
    for (int i = 0; x && i < 8; i++)
        VERIFIER(abs(x[nb + (uint32_t)i] - x[i]) <= 2, "le filtre a lu du silence : %d contre %d", x[nb + (uint32_t)i], x[i]);
    VERIFIER(!pad_commencer() && pad_boucle(&nb), "MAKE refusé, la nappe reste");
    faux_carte_vider();
}

static void cout(void)
{
    commencer(RACINE_VOIX + 7, 0);
    son_regler(R_PAD_SPAN, 200);
    son_regler(R_PAD_SMEAR, 100);
    double pire = 0;
    int etapes = 0;
    const clock_t debut = clock();
    pad_commencer();
    for (bool encore = true; encore; etapes++)
    {
        const clock_t t = clock();
        encore = pad_avancer();
        pire = fmax(pire, (double)(clock() - t) / CLOCKS_PER_SEC);
    }
    printf("2 s de part, 8 s de nappe : %.2f s, %d étapes, la plus longue %.1f ms (sous ASan)\n", (double)(clock() - debut) / CLOCKS_PER_SEC,
           etapes, 1000 * pire);
}

int main(int argc, char **argv)
{
    if (argc > 1 && !strcmp(argv[1], "cout"))
    {
        cout();
        return 0;
    }
    essai_faire();
    essai_part();
    essai_smear();
    essai_tone();
    essai_tune();
    essai_a_jour();
    essai_arret();
    essai_en_jouant();
    essai_fichier();
    pad_abandonner();
    return banc_bilan("pad");
}
