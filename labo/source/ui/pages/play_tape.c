// TakoTakt Lab : une TAPE sous le stylet (fiche T21). Planche : Tape-Play.
//
// La bande défile sous la tête, fixe au milieu : sa surface montre autour d'elle
// les six dixièmes de la prise, deux secondes au plus. Posé, le stylet fait jouer
// la bande ; elle le suit ; lâché en mouvement, elle file puis reprend sa vitesse
// (moteur/jeu_tape.c, moteur/bande.h). REVERSE et HALF restent, BRAKE tant qu'on
// le tient, LOOP est le réglage de SYNTH. L'écran du haut dit la vitesse lue.
//
// Aux touches : la croix de gauche à droite choisit un bouton et A l'actionne ;
// la croix de haut en bas, tenue, tire la bande ; START arrête la bande qu'on
// tient, sinon la phrase.
//
// Sa page de SYNTH : synth_tape.c. Le mode d'emploi : labo/LISEZMOI.md, « Les
// types de sampling ».

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/jeu.h"
#include "ui/pages.h"
#include "ui/vues/tape.h"

#define SURF_X 8
#define SURF_Y 28
#define SURF_L 240
#define SURF_H 74
#define TETE_X 128                  // le milieu, où la tête ne bouge pas
#define AXE_Y 65
#define DEMI 27
#define BARRE_DE 12                 // les traits : de là à 244, un tous les deux pixels
#define BARRE_A 244
#define SECONDE_Y 94
#define BOUTON_Y 110
#define BOUTON_H 20
#define AIDE_Y 142
#define BANDE_L 48
#define NB_BANDES (SURF_L / BANDE_L)

// La table fine des crêtes : des seaux de freq / 128 trames, sur la plus longue prise.
#define SEAUX_PAR_S 128
#define SEAUX_MAX 7700
#define SEAUX_IMAGE 64

enum { B_REVERSE, B_HALF, B_BRAKE, B_LOOP, NB_BOUTONS };
static const struct { int16_t x, l; const char *mot; } BOUTONS[NB_BOUTONS] =
{
    { 8, 64, "REVERSE" }, { 78, 48, "HALF" }, { 132, 52, "BRAKE" }, { 190, 58, "LOOP" },
};

#define TRACE 10                    // les places du stylet, pour sa traînée : une sur trois

static struct
{
    uint32_t total, de, a, fenetre;     // la prise, ses bornes, ce que montre la surface
    uint32_t tete;                      // la trame sous la tête
    uint32_t version;                   // celle de la prise que la table a mesurée
    uint32_t seau;                      // les trames d'un seau
    int nb_seaux, seaux_faits;
    bool stylet, main, frein_touche;    // le stylet sur la bande, la croix, A sur BRAKE
    int sx, sy, prec;                   // le stylet : sa place, et la x d'avant
    int16_t trace[TRACE];
    int cote;                           // −1, 0, +1 : la croix qui tire
    int focus;                          // le bouton que tient la croix ; −1 : aucun
    int frein_stylet;
} X;

static uint8_t fin[SEAUX_MAX];

static void table(void)
{
    uint32_t total;
    const int16_t *pcm = prise_gardee(&total);
    if (!pcm || !total)
    {
        X.total = 0;
        X.seaux_faits = X.nb_seaux = 0;
        return;
    }
    if (X.version != prise_version() || X.total != total)
    {
        X.version = prise_version();
        X.total = total;
        X.seau = prise_freq() / SEAUX_PAR_S;
        X.nb_seaux = (int)((total + X.seau - 1) / X.seau);
        if (X.nb_seaux > SEAUX_MAX)
            X.nb_seaux = SEAUX_MAX;
        X.seaux_faits = 0;
    }
    for (int k = 0; k < SEAUX_IMAGE && X.seaux_faits < X.nb_seaux; k++, X.seaux_faits++)
    {
        const uint32_t de = (uint32_t)X.seaux_faits * X.seau, a = de + X.seau < total ? de + X.seau : total;
        prise_barres(pcm + de, a - de, &fin[X.seaux_faits], 1);
    }
}

static void mesurer(void)
{
    table();
    X.de = 0;
    X.a = X.total;
    uint32_t bords[TRANCHES_MAX + 1];
    const int n = X.total ? prise_tranches(bords) : 0;
    if (n > 0)
    {
        X.de = bords[0];
        X.a = bords[n];
    }
    const uint32_t freq = prise_freq();
    uint32_t f = (uint32_t)((uint64_t)X.total * 6 / 10);
    X.fenetre = f < freq / 2 ? freq / 2 : f > 2 * freq ? 2 * freq : f;
    const int t = prise_tete();
    X.tete = t >= 0 ? (uint32_t)t : son_valeur(R_TAPE_SPEED) < 0 ? X.a : X.de;
}

static bool sans_boucle(void)
{
    return type_tranches(son()) != SLICE_OFF;
}

static bool actif(int b)
{
    const jeu_tape_t e = jeu_tape_etat();
    if (b == B_REVERSE)
        return e.envers;
    if (b == B_HALF)
        return e.demi;
    if (b == B_BRAKE)
        return e.frein;
    return !sans_boucle() && son_valeur(R_REC_LOOP) != REC_LOOP_OFF;
}

static void actionner(int b)
{
    if (b == B_REVERSE)
        jeu_tape_renverser();
    else if (b == B_HALF)
        jeu_tape_ralentir();
    else if (b == B_LOOP && !sans_boucle())
    {
        son_geste_debut();
        son_regler(R_REC_LOOP, son_valeur(R_REC_LOOP) == REC_LOOP_OFF ? REC_LOOP_ON : REC_LOOP_OFF);
        son_geste_fin();
    }
}

static void lacher(void)
{
    if (X.stylet || X.main)
        jeu_tape_lacher();
    X.stylet = X.main = false;
    X.cote = 0;
}

static void ouvrir(void)
{
    X.focus = -1;
    X.stylet = X.main = X.frein_touche = false;
    X.frein_stylet = 0;
    X.cote = 0;
    X.version = 0;
    X.total = 0;
    X.seaux_faits = 0;
    mesurer();
}

static void fermer(void)
{
    lacher();
    X.frein_touche = false;
    X.frein_stylet = 0;
    jeu_tape_frein(false);
    jeu_tape_arreter();
}

// Le stylet tire la bande autant qu'il avance : la surface en montre « fenetre ».
static void tirer(void)
{
    if (X.stylet)
    {
        const stylet_t *s = k_stylet();
        if (!s)
        {
            lacher();
            return;
        }
        const int dx = X.prec - s->x;
        X.prec = s->x;
        X.sx = s->x;
        X.sy = s->y;
        jeu_tape_tirer((int)((int64_t)dx * X.fenetre / SURF_L));
        memmove(&X.trace[1], &X.trace[0], sizeof(X.trace) - sizeof(X.trace[0]));
        X.trace[0] = (int16_t)s->x;
    }
    else if (X.main)
    {
        const int pas = (int)(prise_freq() / 60);
        jeu_tape_tirer(X.cote > 0 ? 2 * pas : -pas);
    }
}

static void dire(void)
{
    const jeu_tape_t e = jeu_tape_etat();
    const bool sonne = prise_tete() >= 0;
    const int v = sonne ? e.vitesse : son_valeur(R_TAPE_SPEED);
    char valeur[16];
    snprintf(valeur, sizeof(valeur), "%s%d", v < 0 ? "–" : "", v < 0 ? -v : v);
    const char *l1, *l2, *l3;
    if (e.frein)
        l1 = "Braked: the tape has", l2 = "stopped. Let go: it", l3 = "starts again.";
    else if (X.stylet || X.main)
    {
        if (v < -100)
            l1 = "Backwards, faster than", l2 = "recorded. Lift: it goes", l3 = "back to its own speed.";
        else if (v < 0)
            l1 = "Backwards, slower than", l2 = "recorded. Lift: it goes", l3 = "back to its own speed.";
        else if (v == 0)
            l1 = "Held still. Lift: it", l2 = "goes back to its own", l3 = "speed.";
        else if (v <= 100)
            l1 = v == 100 ? "At its own speed." : "Slower than recorded.", l2 = "Lift: it goes back to", l3 = "its own speed.";
        else
            l1 = "Faster than recorded.", l2 = "Lift: it goes back to", l3 = "its own speed.";
    }
    else if (sonne)
        l1 = v < 0 ? "It runs backwards." : "It runs forwards.", l2 = "Flick it or drag it:", l3 = "it follows.";
    else
        l1 = "Touch the tape: it", l2 = "plays under your", l3 = "stylus.";
    const int pm = (v + 200) * 1000 / 400;
    haut_dire("SPEED", valeur, "%", l1, l2, l3, pm < 0 ? 0 : pm > 1000 ? 1000 : pm);
}

static void tache(void)
{
    mesurer();
    tirer();
    // La tête a bougé avec la bande : elle se montre à sa place.
    const int t = prise_tete();
    if (t >= 0)
        X.tete = (uint32_t)t;
    vue_tape_dire("THE TAPE · UNDER THE STYLUS", false);
    dire();
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_SURFACE)
    {
        if (s->phase == STYLET_POSE && X.total)
        {
            X.main = false;
            X.cote = 0;
            X.stylet = true;
            X.sx = X.prec = s->x;
            X.sy = s->y;
            for (int k = 0; k < TRACE; k++)
                X.trace[k] = (int16_t)s->x;
            jeu_tape_poser();
        }
        else if (s->phase == STYLET_LEVE && X.stylet)
        {
            jeu_tape_lacher();
            X.stylet = false;
        }
    }
    else if (s->genre == CIBLE_BOUTON && s->id >= 0 && s->id < NB_BOUTONS)
    {
        if (s->id == B_BRAKE)
        {
            if (s->phase == STYLET_POSE)
            {
                X.frein_stylet = 1;
                jeu_tape_frein(true);
            }
            else if (s->phase == STYLET_LEVE && X.frein_stylet)
            {
                X.frein_stylet = 0;
                jeu_tape_frein(false);
            }
        }
        else if (k_appui(s, CIBLE_BOUTON, s->id))
            actionner(s->id);
    }
}

// Le bouton suivant (ou d'avant) ; LOOP en pointillé n'en est pas un.
static int voisin(int depuis, int sens)
{
    int b = depuis;
    do
        b = (b + sens + NB_BOUTONS) % NB_BOUTONS;
    while (b == B_LOOP && sans_boucle());
    return b;
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    uint32_t prises = KEY_A | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT;
    if (appuyees & KEY_LEFT)
        X.focus = X.focus < 0 ? B_LOOP : voisin(X.focus, -1);
    if (appuyees & KEY_RIGHT)
        X.focus = X.focus < 0 ? B_REVERSE : voisin(X.focus, 1);
    if (X.focus == B_LOOP && sans_boucle())
        X.focus = B_BRAKE;
    if (appuyees & KEY_A)
    {
        if (X.focus < 0)
            X.focus = B_REVERSE;
        else if (X.focus == B_BRAKE)
        {
            X.frein_touche = true;
            jeu_tape_frein(true);
        }
        else
            actionner(X.focus);
    }
    if (X.frein_touche && ((lachees & KEY_A) || !(tenues & KEY_A)))
    {
        X.frein_touche = false;
        jeu_tape_frein(false);
    }
    const int cote = (tenues & KEY_UP) ? 1 : (tenues & KEY_DOWN) ? -1 : 0;
    if (!X.stylet && X.total)
    {
        if (cote && !X.main)
        {
            jeu_tape_poser();
            X.main = true;
        }
        else if (!cote && X.main)
        {
            jeu_tape_lacher();
            X.main = false;
        }
        X.cote = cote;
    }
    if ((appuyees & KEY_START) && jeu_tape_tient())
    {
        lacher();
        jeu_tape_arreter();
        prises |= KEY_START;
    }
    return prises;
}

// ---------------------------------------------------------------------------
// Le dessin

// La place d'une trame : la tête au milieu.
static int place(int64_t trame)
{
    return TETE_X + (int)((trame - (int64_t)X.tete) * SURF_L / (int64_t)X.fenetre);
}

static int crete(int64_t de, int64_t a)
{
    if (de < 0)
        de = 0;
    if (a > (int64_t)X.total)
        a = X.total;
    if (a <= de || !X.seau)
        return 0;
    int c = 0;
    for (int k = (int)(de / X.seau); k < X.seaux_faits && (int64_t)k * X.seau < a; k++)
        if (fin[k] > c)
            c = fin[k];
    return c;
}

static void traits(int x0, int x1)
{
    const int64_t pas = X.fenetre / (SURF_L / 2);
    if (pas <= 0)
        return;
    // Les traits sont fixes sur la bande : ils glissent avec elle, sans trembler.
    int64_t k = ((int64_t)X.tete + (int64_t)(x0 - TETE_X - 2) * X.fenetre / SURF_L) / pas;
    for (;; k++)
    {
        const int x = place(k * pas);
        if (x >= x1)
            break;
        if (x < x0 || x < BARRE_DE || x >= BARRE_A || k < 0)
            continue;
        const int v = (crete(k * pas, (k + 1) * pas) * DEMI + 127) / 255;
        if (v)
            d_rect(x, AXE_Y - v, 1, 2 * v + 1, K_TEXTE);
    }
}

static void marque(void)
{
    const int y = borner(X.sy, SURF_Y + 7, SURF_Y + SURF_H - 8), x = borner(X.sx, SURF_X + 7, SURF_X + SURF_L - 8);
    for (int k = 3; k < TRACE; k += 3)
    {
        const int avant = borner(X.trace[k], SURF_X + 2, SURF_X + SURF_L - 3);
        if (avant - x > 3 || x - avant > 3)
            d_rect(avant - 1, y - 1, 3, 3, K_BLANC);
    }
    d_arrondi(x - 7, y - 7, 15, 15, 7, K_BLANC);
    d_arrondi(x - 5, y - 5, 11, 11, 5, K_NOIR);
    d_arrondi(x - 2, y - 2, 5, 5, 2, K_BLANC);
}

static void surface(void)
{
    k_cible(CIBLE_SURFACE, 0, SURF_X, SURF_Y, SURF_L, SURF_H);
    uint32_t g = sig(sig(sig(0x42414E44u, X.version), X.tete), X.fenetre);
    g = sig(sig(sig(g, (uint32_t)X.seaux_faits), X.total), (uint32_t)son_valeur(R_TAPE_SPEED));
    if (X.stylet)
    {
        g = sig(sig(g, (uint32_t)X.sx), (uint32_t)X.sy);
        for (int k = 3; k < TRACE; k += 3)
            g = sig(g, (uint32_t)X.trace[k]);
    }
    for (int j = 0; j < NB_BANDES; j++)
    {
        const int x0 = SURF_X + j * BANDE_L, x1 = x0 + BANDE_L;
        if (!k_zone(K_CLE(10 + j), sig(g, (uint32_t)j)))
            continue;
        const decoupe_t d = d_clip_lire();
        d_clip_et(x0, SURF_Y, BANDE_L, SURF_H);
        k_effacer(x0, SURF_Y, BANDE_L, SURF_H);
        d_cadre(SURF_X, SURF_Y, SURF_L, SURF_H, 3, K_MARQUE);
        if (X.total)
        {
            traits(x0, x1);
            const uint32_t freq = prise_freq();
            for (uint32_t s = 0; (uint64_t)s * freq <= X.total; s++)
            {
                const int x = place((int64_t)s * freq);
                if (x > BARRE_DE && x < BARRE_A)
                    d_rect(x, SECONDE_Y, 1, 6, K_SECOND);
            }
        }
        // La tête : un trait blanc et sa pointe.
        static const int8_t POINTE[] = { 4, 3, 3, 2, 2, 1, 0 };
        d_rect(TETE_X - 1, SURF_Y + 1, 2, SURF_H - 2, K_BLANC);
        for (int k = 0; k < 7; k++)
            d_rect(TETE_X - POINTE[k], SURF_Y + 1 + k, 2 * POINTE[k] + 1, 1, K_BLANC);
        if (X.stylet)
            marque();
        d_clip_remettre(d);
    }
}

static void boutons(void)
{
    for (int b = 0; b < NB_BOUTONS; b++)
    {
        const int style = b == B_LOOP && sans_boucle() ? BOUTON_POINTILLE : actif(b) ? BOUTON_PLEIN : BOUTON_CONTOUR;
        k_bouton(b, BOUTONS[b].x, BOUTON_Y, BOUTONS[b].l, BOUTON_H, BOUTONS[b].mot, style);
    }
    // Le bouton que tient la croix : un anneau autour.
    if (k_zone(K_CLE(20), sig(0x464F4355u, (uint32_t)(X.focus + 1))))
    {
        k_effacer(0, BOUTON_Y - 2, LARGEUR, 2);
        k_effacer(0, BOUTON_Y + BOUTON_H, LARGEUR, 2);
        for (int b = 0; b < NB_BOUTONS; b++)
        {
            k_effacer(BOUTONS[b].x - 2, BOUTON_Y, 2, BOUTON_H);
            k_effacer(BOUTONS[b].x + BOUTONS[b].l, BOUTON_Y, 2, BOUTON_H);
        }
        if (X.focus >= 0)
            d_cadre(BOUTONS[X.focus].x - 2, BOUTON_Y - 2, BOUTONS[X.focus].l + 4, BOUTON_H + 4, 3, K_BLANC);
    }
}

static void dessiner(void)
{
    surface();
    boutons();
    if (k_zone(K_CLE(21), 1))
    {
        k_effacer(SURF_X, AIDE_Y, SURF_L, 9);
        k_texte_centre(SURF_X, AIDE_Y, SURF_L, F_CAP, K_SECOND, "DRAG: IT FOLLOWS · FLICK: IT COASTS");
    }
}

static const page_t PAGE_ =
{
    .nom = "play_tape",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "TAPE",
    .source = POUR(TYPE_TAPE),
    .module = MODULE_AUCUN,
    .vue = "tape",
    .quoi = { "The tape under your", "stylus: drag it, flick", "it, reverse, brake." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
