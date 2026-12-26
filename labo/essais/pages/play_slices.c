// TakoTakt Lab : l'essai de la page play_slices (SLICES de PLAY, fiche T15) : un pad
// par tranche, le saut en mesure, le bégaiement, RECORD qui garde l'ordre, au
// stylet et aux touches. La boucle est conduite par modele/motif.h, comme le fera
// modele/phrase.c. Planche : Loop-Slices.

#include <stdlib.h>
#include <string.h>

#include "banc.h"
#include "modele/motif.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "ui/vues/loop_coups.h"
#include "../prise_essai.h"

// À 150, huit cases sur deux mesures : une par temps, 0,4 s chacune.
#define CASE_TRAMES (0.4 * HORLOGE_BUS / TOPS_PAR_TRAME)

static struct
{
    uint32_t blocs;
    int nb;
    struct
    {
        uint32_t trame;
        int note;
    } on[600];
} J;

// Le stylet qu'on garde posé d'une image à l'autre (banc_image le lèverait).
static struct
{
    bool pose;
    int x, y;
} S;

static void garder_la_boucle(void)
{
    const uint32_t nb = (uint32_t)(3.871 * prise_freq());
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(9);
    for (int k = 0; k < 8; k++)
        faux_frappe(x, nb, (uint32_t)k * nb / 8, k % 2 ? 9000 : 16000, 60, k % 2 ? 0 : 70);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 60 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(x);
    free(pcm);
    type_changer(TYPE_LOOP);
    son_regler(R_LOOP_TEMPO, 1240);
    son_regler(R_PLAY_TEMPO, 150);
    banc_attendre(3);
}

// La boucle avance de ces blocs : ce qu'elle joue est noté à la trame.
static void avancer(int blocs)
{
    static a_jouer_t notes[A_JOUER_MAX];
    boucle_t b = { .ordre = son_valeur(R_PLAY_ORDER), .gate = son_valeur(R_PLAY_GATE), .swing = son_valeur(R_PLAY_SWING),
                   .tempo = son_valeur(R_PLAY_TEMPO), .velocite = son_valeur(R_PLAY_VELOCITY), .note = loop_coupes()->note };
    for (int i = 0; i < blocs; i++)
    {
        int n = boucle_bloc(&b, (ordre_yours_t *)type_detail_ecrire()->ordre, notes);
        for (int k = 0; k < n; k++)
            if (notes[k].quoi == JOUER_ON && J.nb < 600)
            {
                J.on[J.nb].trame = J.blocs * BLOC + notes[k].trame;
                J.on[J.nb++].note = notes[k].note - loop_coupes()->note;
            }
        a_jouer_faire(notes, n);
        J.blocs++;
    }
}

static void tourner(void)
{
    banc_image(0, S.pose, S.x, S.y);
    avancer(17);
}

// Jusqu'à tant de cases depuis le départ de la boucle (un quart de case de marge).
static void jusqu_a(double cases)
{
    while (J.blocs * BLOC < cases * CASE_TRAMES)
        tourner();
}

static void lancer(void)
{
    static a_jouer_t notes[A_JOUER_MAX];
    a_jouer_faire(notes, boucle_arreter(notes));
    memset(&J, 0, sizeof(J));
    boucle_couper(loop_coupes()->bords, loop_coupes()->n, loi_mesures(son_valeur(R_LOOP_BARS)));    // comme modele/phrase.c
    boucle_lancer();
}

static void arreter(void)
{
    static a_jouer_t notes[A_JOUER_MAX];
    a_jouer_faire(notes, boucle_arreter(notes));
}

// La tranche jouée par la case « c » depuis le départ, à son début ; −1 : rien.
static int jouee_a(int c)
{
    for (int i = 0; i < J.nb; i++)
        if (abs((int)J.on[i].trame - (int)(c * CASE_TRAMES + 0.5)) <= 3)
            return J.on[i].note;
    return -1;
}

static int combien_dans(int c)
{
    int n = 0;
    for (int i = 0; i < J.nb; i++)
        n += J.on[i].trame + 3 >= c * CASE_TRAMES && J.on[i].trame + 3 < (c + 1) * CASE_TRAMES;
    return n;
}

static void pad(int k)
{
    int x, y;
    VERIFIER(kit_centre(CIBLE_TOUCHE, k, &x, &y), "pas de pad %d", k);
    banc_poser(x, y);
    avancer(17);
    banc_lever();
    avancer(17);
}

static void tenir_pad(int k)
{
    VERIFIER(kit_centre(CIBLE_TOUCHE, k, &S.x, &S.y), "pas de pad %d", k + 1);
    S.pose = true;
    banc_poser(S.x, S.y);
    banc_poser(S.x, S.y);       // ce que dit le haut suit à l'image d'après
}

static void lacher_pad(void)
{
    S.pose = false;
    banc_lever();
}

static void ouvrir(void)
{
    S.pose = false;
    banc_demarrer();
    arreter();
    garder_la_boucle();
    VERIFIER(banc_ouvrir("play_slices"), "la page ne s'ouvre pas");
    banc_attendre(20);
}

static void essai(void)
{
    banc_titre("play_slices : la boucle arrêtée, un pad est une touche");
    ouvrir();
    const loop_coupes_t *c = loop_coupes();
    VERIFIER(c->n == 8 && !strcmp(haut_vue_nom(), "loop_coups"), "%d tranches, vue %s", c->n, haut_vue_nom());
    VERIFIER(!strcmp(ui_essai_lecture(0), "SLICE 1") && !strcmp(ui_essai_lecture(1), "Bar 1")
             && !strcmp(ui_essai_lecture(2), "beat 1"), "en haut : %s %s %s", ui_essai_lecture(0), ui_essai_lecture(1),
             ui_essai_lecture(2));
    tenir_pad(4);
    VERIFIER(prise_tete() >= (int)c->bords[4] && prise_tete() < (int)c->bords[5], "le pad 5 : la tête à %d", prise_tete());
    VERIFIER(!strcmp(ui_essai_lecture(0), "SLICE 5") && !strcmp(ui_essai_lecture(1), "Bar 2")
             && !strcmp(ui_essai_lecture(2), "beat 1"), "en haut : %s %s %s", ui_essai_lecture(0), ui_essai_lecture(1),
             ui_essai_lecture(2));
    lacher_pad();
    banc_attendre(30);
    // Aux touches : la croix prend un pad, A le tient.
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_DOWN);
    banc_tenir(KEY_A, 3);
    VERIFIER(prise_tete() >= (int)c->bords[5] && prise_tete() < (int)c->bords[6], "A sur le pad 6 : la tête à %d", prise_tete());
    VERIFIER(!strcmp(ui_essai_lecture(0), "SLICE 6"), "en haut : %s", ui_essai_lecture(0));
    banc_capture("Loop-Slices-touches");
    banc_attendre(30);

    banc_titre("play_slices : le saut tombe sur le temps");
    ouvrir();
    lancer();
    jusqu_a(1.3);
    pad(5);
    jusqu_a(4.5);
    VERIFIER(jouee_a(0) == 0 && jouee_a(1) == 1, "les premières : %d, %d", jouee_a(0), jouee_a(1));
    VERIFIER(jouee_a(2) == 5, "le pad 6 à la case 3, sur le temps : %d", jouee_a(2));
    VERIFIER(jouee_a(3) == 3 && jouee_a(4) == 4, "la boucle garde sa place : %d, %d", jouee_a(3), jouee_a(4));

    banc_titre("play_slices : tenu, il bégaie");
    ouvrir();
    lancer();
    jusqu_a(0.3);
    tenir_pad(6);
    avancer(17);
    jusqu_a(3.4);
    banc_capture("Loop-Slices");
    VERIFIER(jouee_a(1) == 6 && jouee_a(2) == 6 && jouee_a(3) == 6, "le pad tenu : %d %d %d", jouee_a(1), jouee_a(2), jouee_a(3));
    VERIFIER(combien_dans(1) == 2 && combien_dans(2) == 4, "le bégaiement : %d puis %d", combien_dans(1), combien_dans(2));
    lacher_pad();
    jusqu_a(5.5);
    VERIFIER(jouee_a(4) == 4 && combien_dans(4) == 1, "lâché : la case 5 joue %d, %d fois", jouee_a(4), combien_dans(4));

    banc_titre("play_slices : RECORD garde l'ordre, et il se rejoue");
    ouvrir();
    lancer();
    jusqu_a(0.2);
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(son_valeur(R_PLAY_ORDER) == ORDRE_YOURS, "RECORD : l'ordre %d", son_valeur(R_PLAY_ORDER));
    son_marquer(false);
    jusqu_a(0.4);
    pad(7);                     // la case 2 joue la tranche 8
    jusqu_a(3.4);
    pad(0);                     // la case 5 joue la tranche 1
    jusqu_a(5.5);
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(son_modifie(), "le son n'est pas « EDITED »");
    static const uint8_t TAPE_[8] = { 1, 8, 3, 4, 1, 6, 7, 8 };
    VERIFIER(!memcmp(type_detail()->ordre, TAPE_, 8), "YOURS : %d %d %d %d %d %d %d %d", type_detail()->ordre[0],
             type_detail()->ordre[1], type_detail()->ordre[2], type_detail()->ordre[3], type_detail()->ordre[4],
             type_detail()->ordre[5], type_detail()->ordre[6], type_detail()->ordre[7]);
    // Le tour d'après le rejoue, sans les pads ; arrêté, un pad ne l'écrit plus.
    jusqu_a(16.4);
    for (int k = 0; k < 8; k++)
        VERIFIER(jouee_a(8 + k) == TAPE_[k] - 1, "le tour d'après, case %d : %d", k + 1, jouee_a(8 + k));
    pad(3);
    jusqu_a(19.5);
    VERIFIER(!memcmp(type_detail()->ordre, TAPE_, 8), "écrit après STOP");

    banc_titre("play_slices : RECORD par A, et ce qui l'arrête");
    ouvrir();
    lancer();
    jusqu_a(0.2);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_PLAY_ORDER) == ORDRE_YOURS, "A sans cadre : RECORD");
    pad(2);
    jusqu_a(1.6);
    arreter();                  // START arrête la boucle
    banc_attendre(3);
    VERIFIER(type_detail()->ordre[1] == 3, "l'ordre noté avant l'arrêt : %d", type_detail()->ordre[1]);
    lancer();
    jusqu_a(0.4);
    pad(6);
    jusqu_a(2.5);
    VERIFIER(type_detail()->ordre[1] == 3, "arrêté, RECORD a continué : %d", type_detail()->ordre[1]);
    // Quitter la page prend l'ordre.
    banc_toucher(CIBLE_BOUTON, 0);
    son_marquer(false);
    jusqu_a(3.4);
    pad(1);
    jusqu_a(5.5);
    banc_ouvrir("play_loop");
    VERIFIER(son_modifie() && type_detail()->ordre[4] == 2, "parti : EDITED %d, la case 5 joue %d", son_modifie(),
             type_detail()->ordre[4]);
    // La boucle arrêtée, RECORD la lance.
    arreter();
    phrase_arreter();
    banc_ouvrir("play_slices");
    banc_attendre(3);
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(phrase_joue() || boucle_joue(), "RECORD n'a rien lancé");
    banc_toucher(CIBLE_BOUTON, 0);
    phrase_arreter();

    banc_titre("play_slices : seize pads");
    ouvrir();
    son_regler(R_SLICE_COUNT, 16);
    banc_attendre(20);
    VERIFIER(loop_coupes()->n == 16 && banc_presente(CIBLE_TOUCHE, 15), "%d tranches", loop_coupes()->n);
    tenir_pad(9);
    VERIFIER(!strcmp(ui_essai_lecture(0), "SLICE 10") && !strcmp(ui_essai_lecture(1), "Bar 2")
             && !strcmp(ui_essai_lecture(2), "beat 1+"), "en haut : %s %s %s", ui_essai_lecture(0), ui_essai_lecture(1),
             ui_essai_lecture(2));
    banc_capture("Loop-Slices-seize");
    lacher_pad();
    arreter();
}
ESSAI_PAGE("play_slices", essai)
