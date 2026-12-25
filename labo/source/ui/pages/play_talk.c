// TakoTakt Lab : les syllabes d'un TALK au-dessus du clavier (fiche T18). Planche :
// Talk-Keys.
//
// Un bouton par syllabe, en blanc celle qu'on entend, entourée de blanc celle que dira la
// prochaine touche. En toucher un la fait dire, et la touche d'après dira la suivante.
// Au-delà de ce qui tient, ils tournent par pages, avec la phrase.
//
// Le clavier est celui de PLAY › KEYS : deux octaves, plus haut sur une touche, plus fort ;
// HOLD garde les notes. Aux touches : la croix, à gauche et à droite, l'octave ; en haut et
// en bas, la syllabe ; A, HOLD. YOURS choisie dans PHRASE : RECORD, comme là-bas.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/parole.h"
#include "modele/phrase.h"
#include "modele/phrase_plus.h"
#include "modele/prise.h"
#include "modele/prise_cuite.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/parole.h"

enum { B_HOLD, B_RECORD };

#define BOUTONS_Y 28
#define BOUTON_H 22
#define BOUTONS_L 190               // jusqu'à HOLD
#define RECORD_X 146
#define RECORD_L 54
#define PETIT_L 25                  // le plus étroit
#define PETITS 15                   // les traits d'une syllabe

#define CLAVIER_X 9                 // comme play_keys.c
#define CLAVIER_Y 58
#define CLAVIER_H 98
#define BLANCHES 14
#define BLANCHE_PAS 17
#define BLANCHE_L 16
#define NOIRE_L 10
#define NOIRE_H 60
#define DEMI_TONS 24
#define VEL_BAS 30

static struct
{
    int nb;                         // les syllabes
    int de, montrees;               // celles qui ont leur bouton
    int allumee, suivante;          // −1 : aucune
    uint8_t petits[PAROLE_MAX][PETITS];
    uint32_t cle;                   // ce dont on a mesuré les traits
    uint32_t tenues;                // les touches, un bit par demi-ton depuis la base
    bool hold, yours, prise;
    int note;                       // celle qu'un bouton fait entendre, −1
    int derniere;                   // la dernière note du clavier, −1
} U = { .note = -1, .derniere = -1 };

// ---------------------------------------------------------------------------
// Le clavier

static const uint8_t DEMI_TON[7] = { 0, 2, 4, 5, 7, 9, 11 };

static bool noire_apres(int w) { return w >= 0 && w < BLANCHES - 1 && w % 7 != 2 && w % 7 != 6; }
static int demi_ton_blanche(int w) { return 12 * (w / 7) + DEMI_TON[w % 7]; }
static int gauche_noire(int w) { return CLAVIER_X + (w + 1) * BLANCHE_PAS - 5; }
static int base(void) { return 12 * (son_valeur(R_PLAY_OCTAVE) + 2); }

static int touche_sous(int x, int y, int *velocite)
{
    int demi = -1, h = CLAVIER_H;
    for (int w = 0; y < CLAVIER_Y + NOIRE_H && w < BLANCHES - 1 && demi < 0; w++)
        if (noire_apres(w) && x >= gauche_noire(w) && x < gauche_noire(w) + NOIRE_L)
        {
            demi = demi_ton_blanche(w) + 1;
            h = NOIRE_H;
        }
    if (demi < 0)
        demi = demi_ton_blanche(borner((x - CLAVIER_X) / BLANCHE_PAS, 0, BLANCHES - 1));
    *velocite = 127 - borner(y - CLAVIER_Y, 0, h - 1) * (127 - VEL_BAS) / (h - 1);
    return demi;
}

// Une colonne : la blanche w et les bords des deux noires qui l'entourent.
static void dessiner_colonne(int w)
{
    const int x = CLAVIER_X + w * BLANCHE_PAS, blanche = demi_ton_blanche(w);
    const bool b = U.tenues >> blanche & 1;
    const bool g = noire_apres(w - 1) && (U.tenues >> (blanche - 1) & 1), d = noire_apres(w) && (U.tenues >> (blanche + 1) & 1);
    if (!k_zone(K_CLE(32 + w), sig(sig(2, (uint32_t)w), (uint32_t)(b + 2 * g + 4 * d))))
        return;
    const decoupe_t avant = d_clip_lire();
    d_clip_et(x, CLAVIER_Y, BLANCHE_PAS, CLAVIER_H);
    k_effacer(x, CLAVIER_Y, BLANCHE_PAS, CLAVIER_H);
    d_arrondi(x, CLAVIER_Y, BLANCHE_L, CLAVIER_H, 2, b ? K_BLANC : K_SECOND);
    if (b)
        d_rect(x + 5, CLAVIER_Y + 84, 6, 6, K_NOIR);
    for (int v = w - 1; v <= w; v++)
    {
        if (!noire_apres(v))
            continue;
        const bool tenue = v == w ? d : g;
        d_arrondi(gauche_noire(v), CLAVIER_Y, NOIRE_L, NOIRE_H, 1, tenue ? K_BLANC : K_NOIR);
        d_cadre(gauche_noire(v), CLAVIER_Y, NOIRE_L, NOIRE_H, 1, K_MARQUE);
        if (tenue)
            d_rect(gauche_noire(v) + 2, CLAVIER_Y + NOIRE_H - 10, 6, 6, K_NOIR);
    }
    d_clip_remettre(avant);
}

// ---------------------------------------------------------------------------
// Les syllabes

static int place_des_boutons(void) { return U.yours ? RECORD_X - MARGE : BOUTONS_L; }

// Le bouton de la syllabe k : son côté gauche ; sa largeur.
static int bouton_x(int k) { return MARGE + (k - U.de) * place_des_boutons() / U.montrees; }
static int bouton_l(void) { return place_des_boutons() / U.montrees - 2; }

static void mesurer_les_petits(const parole_t *p)
{
    uint32_t nb, h = 1;
    const int16_t *pcm = prise_gardee(&nb);
    h = sig(sig(h, prise_version()), nb);
    for (int k = 0; k < p->nb; k++)
        h = sig(sig(h, p->s[k].debut), p->s[k].fin);
    if (h == U.cle)
        return;
    U.cle = h;
    memset(U.petits, 0, sizeof(U.petits));
    for (int k = 0; pcm && k < p->nb; k++)
    {
        const uint32_t de = p->s[k].debut, a = p->s[k].fin < nb ? p->s[k].fin : nb;
        if (a > de + PETITS)
            prise_barres(pcm + de, a - de, U.petits[k], PETITS);
    }
}

static void relever(void)
{
    const parole_t *p = parole_lire();
    U.hold = son_valeur(R_PLAY_HOLD) != 0;
    U.yours = son_valeur(R_PLAY_PHRASE) == PHRASE_YOURS;
    const int etat = U.yours ? yours_etat() : YOURS_ARRET;
    U.prise = etat == YOURS_ARMEE || etat == YOURS_PRISE;
    U.nb = p->nb;
    U.allumee = jeu_talk_sonne() ? jeu_talk_dite() : -1;
    U.suivante = labo_est_forte() && son_valeur(R_TALK_ADVANCE) != PAROLE_RUN ? jeu_talk_suivante() : -1;
    mesurer_les_petits(p);
    // Cinq de 36 (la planche) ; plus serrés s'il le faut ; au-delà, par pages.
    const int place = place_des_boutons(), tiennent = place / (PETIT_L + 2);
    U.montrees = U.nb > tiennent ? tiennent : U.nb < 5 ? 5 : U.nb;
    U.montrees = U.montrees > tiennent ? tiennent : U.montrees;
    const int ici = U.allumee >= 0 ? U.allumee : U.suivante >= 0 ? U.suivante : 0;
    U.de = U.nb > U.montrees ? borner(ici / U.montrees * U.montrees, 0, U.nb - U.montrees) : 0;
    U.tenues = 0;
    for (int d = 0; d < DEMI_TONS; d++)
        U.tenues |= (uint32_t)clavier_tenue(base() + d) << d;
}

static void dessiner_syllabe(int k)
{
    const int x = bouton_x(k), l = bouton_l();
    const bool allumee = k == U.allumee, suivante = k == U.suivante && !allumee;
    if (labo_est_forte())
        k_cible(CIBLE_TOUCHE, k, x, BOUTONS_Y, l, BOUTON_H);
    uint32_t g = sig(sig(sig(3, (uint32_t)(x << 8 | l)), (uint32_t)(allumee * 2 + suivante)), (uint32_t)k);
    for (int i = 0; i < PETITS; i++)
        g = sig(g, U.petits[k][i]);
    if (!k_zone(K_CLE(1 + k - U.de), g))
        return;
    k_effacer(x, BOUTONS_Y, l + 2, BOUTON_H);
    if (allumee)
        d_arrondi(x, BOUTONS_Y, l, BOUTON_H, 3, K_BLANC);
    else
        d_cadre(x, BOUTONS_Y, l, BOUTON_H, 3, suivante ? K_BLANC : K_MARQUE);
    const couleur_t c = allumee ? K_NOIR : K_TEXTE;
    const int large = l - 6, axe = BOUTONS_Y + 11;
    d_rect(x + 3, axe, large, 1, c);
    for (int i = 0; i < large; i += 2)
    {
        const int h = U.petits[k][i * PETITS / large] * 7 / 255;
        d_rect(x + 3 + i, axe - h, 1, 2 * h + 1, c);
    }
}

// ---------------------------------------------------------------------------
// L'écran du haut

static void dire(void)
{
    int notes[3];
    char texte[32] = "–", deux[28];
    int n = clavier_notes(notes, 3), lu = 0;
    for (int i = 0; i < n && i < 3; i++)
    {
        char nom[8];
        texte_note(notes[i], nom);
        lu += snprintf(texte + lu, sizeof(texte) - (size_t)lu, "%s%s", i ? " · " : "", nom);
    }
    if (n > 3)
        snprintf(texte + lu, sizeof(texte) - (size_t)lu, " +%d", n - 3);
    const int avance = son_valeur(R_TALK_ADVANCE);
    if (U.prise)
        haut_dire("KEYS", texte, "", yours_etat() == YOURS_ARMEE ? "Play: the first note" : "Recording. At the end",
                  yours_etat() == YOURS_ARMEE ? "starts the phrase." : "it loops by itself.", "", -1);
    else if (!labo_est_forte())
        haut_dire("KEYS", texte, "", "On the DS a key plays", "the whole take. The", "iPhone sings syllables.", -1);
    else if (avance == PAROLE_RUN)
        haut_dire("KEYS", texte, "", "The phrase keeps going", "while you play, in tune,", "whatever the keys.", -1);
    else if (U.allumee < 0)
        haut_dire("KEYS", texte, "", "Each key sings the next", "syllable. Touch one to", "start from it.", -1);
    else
    {
        const bool tient = avance == PAROLE_HOLD;
        snprintf(deux, sizeof(deux), "%d. The next key %s", (U.allumee + 1) % 100, tient ? "holds" : "sings");
        haut_dire("KEYS", texte, "", tient ? "This key holds syllable" : "This key sings syllable", deux, "the next one, in tune.", -1);
    }
}

static void dessiner(void)
{
    // Moins de boutons qu'avant : ce qu'ils laissent.
    if (k_zone(K_CLE(20), sig(sig(4, (uint32_t)(U.nb < U.montrees ? U.nb : U.montrees)), (uint32_t)(U.montrees * 2 + U.yours))))
        k_effacer(MARGE, BOUTONS_Y, BOUTONS_L + 4, BOUTON_H);
    for (int k = U.de; k < U.nb && k < U.de + U.montrees; k++)
        dessiner_syllabe(k);
    if (U.yours)
        k_bouton(B_RECORD, RECORD_X, BOUTONS_Y, RECORD_L, BOUTON_H, U.prise ? "STOP" : "RECORD", BOUTON_CONTOUR);
    k_bouton(B_HOLD, 204, BOUTONS_Y, 44, BOUTON_H, "HOLD", U.hold ? BOUTON_PLEIN : BOUTON_CONTOUR);
    k_cible(CIBLE_SURFACE, 0, MARGE, CLAVIER_Y, LARGE, CLAVIER_H);
    for (int w = 0; w < BLANCHES; w++)
        dessiner_colonne(w);
}

// ---------------------------------------------------------------------------
// Les gestes

static void taire(void)
{
    if (U.note >= 0)
        labo_note_off(U.note);
    U.note = -1;
}

static void dire_la_syllabe(int k)
{
    taire();
    jeu_talk_choisir(k);
    U.note = U.derniere >= 0 ? U.derniere : parole_lire()->note;
    labo_note_on(U.note, son_valeur(R_PLAY_VELOCITY));
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_SURFACE)
    {
        int velocite;
        const int note = base() + touche_sous(s->x, s->y, &velocite);
        if (s->phase == STYLET_LEVE)
        {
            clavier_lever();
            return;
        }
        if (s->phase == STYLET_POSE)
            clavier_poser(note, velocite);
        else if (s->dedans)
            clavier_glisser(note, velocite);
        U.derniere = clavier_tenue(note) ? note : U.derniere;
    }
    else if (s->genre == CIBLE_TOUCHE)
    {
        if (s->phase == STYLET_POSE)
            dire_la_syllabe(s->id);
        else if (s->phase == STYLET_LEVE)
            taire();
    }
    else if (k_appui(s, CIBLE_BOUTON, B_HOLD))
        son_regler(R_PLAY_HOLD, !son_valeur(R_PLAY_HOLD));
    else if (k_appui(s, CIBLE_BOUTON, B_RECORD))
    {
        if (U.prise)
            phrase_arreter();
        else
            phrase_enregistrer();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    if (appuyees & KEY_LEFT)
        son_regler(R_PLAY_OCTAVE, son_valeur(R_PLAY_OCTAVE) - 1);
    if (appuyees & KEY_RIGHT)
        son_regler(R_PLAY_OCTAVE, son_valeur(R_PLAY_OCTAVE) + 1);
    if ((appuyees & (KEY_UP | KEY_DOWN)) && U.nb && labo_est_forte())
        jeu_talk_choisir((jeu_talk_suivante() + (appuyees & KEY_DOWN ? 1 : U.nb - 1)) % U.nb);
    if (appuyees & KEY_A)
        son_regler(R_PLAY_HOLD, !son_valeur(R_PLAY_HOLD));
    // A est à la page de bout en bout : pas de « A seul » du socle.
    return (appuyees & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN)) | ((appuyees | tenues | lachees) & KEY_A);
}

static void tache(void)
{
    relever();
    dire();
}

static void ouvrir(void)
{
    U.note = U.derniere = -1;
    U.cle = 0;
    relever();
}

// Partie avec le stylet posé (SELECT, L, R) : aucune note ne reste.
static void fermer(void)
{
    taire();
    clavier_lever();
}

static const page_t PAGE_ =
{
    .nom = "play_talk",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "KEYS",
    .source = POUR(TYPE_TALK),
    .module = MODULE_AUCUN,
    .vue = "parole",
    .quoi = { "The syllables above the", "keys: each key sings the", "next one." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
