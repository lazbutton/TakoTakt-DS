// TakoTakt Lab : la page sound_type (fiche T10), la grille des neuf types.
//
// Planche : Types-Choose. RECORD de NEW l'ouvre : on dit d'abord ce qu'on va
// enregistrer, l'écran du haut montre ce que le Lab en fera, et le micro s'ouvre
// réglé pour cela (record_pour). Un fichier importé passe par elle aussi, une
// fois sa prise faite (sound_type_importee) : le type choisi, sa page de SYNTH
// s'ouvre.
//
// Un type pas encore livré (type_livre : sa page n'a pas de dessin) est éteint :
// ni cible, ni arrêt de la croix. Une sous-page de NEW : B et le rail en sortent.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ui/pages.h"
#include "ui/pages/sound_type.h"
#include "ui/vues/coupes.h"

#define TUILE_X(i) (MARGE + (i) % 3 * 81)
#define TUILE_Y(i) (42 + (i) / 3 * 39)
#define TUILE_L 78
#define TUILE_H 36

static int focus;               // le type que tient la croix
static bool importee;           // la prise est déjà là : un fichier

// Une prise de chaque sorte, en traits (0 à 255) : celles des planches. Une WAVE se
// montre sur une note, un CLOUD et une TAPE sur des mots.
static const uint8_t PRISES[NB_TYPES][COUPES_BARRES] =
{
    [TYPE_NOTE] =
    {
        9, 10, 11, 12, 10, 12, 5, 8, 12, 10, 16, 54, 107, 149, 200, 216, 174, 160, 141, 142, 131, 119, 147, 145,
        178, 174, 176, 209, 174, 159, 162, 137, 106, 108, 97, 104, 104, 134, 142, 160, 163, 143, 136, 118, 103, 87, 79, 77,
        67, 81, 84, 94, 114, 114, 112, 113, 110, 86, 90, 64, 65, 61, 52, 66, 67, 78, 76, 81, 84, 94, 75, 75,
        67, 57, 45, 43, 45, 52, 51, 64, 70, 74, 63, 72, 55, 51, 47, 43, 34, 37, 36, 37, 42, 45, 47, 50,
        55, 55, 42, 36, 37, 30, 26, 25, 28, 33, 34, 37, 37, 45, 37, 8, 11, 6, 10, 12, 9, 11, 5, 8,
    },
    [TYPE_KIT] =
    {
        8, 7, 6, 11, 5, 8, 11, 5, 9, 170, 156, 123, 87, 73, 59, 44, 33, 29, 22, 17, 13, 11, 11, 7,
        8, 8, 104, 84, 71, 56, 43, 35, 30, 22, 19, 14, 12, 9, 9, 7, 8, 9, 7, 8, 144, 133, 94, 85,
        67, 45, 34, 31, 24, 20, 16, 12, 10, 8, 5, 6, 6, 12, 9, 104, 78, 67, 53, 38, 27, 25, 19, 14,
        11, 10, 8, 7, 5, 11, 7, 12, 184, 137, 107, 81, 62, 56, 39, 30, 25, 19, 16, 13, 12, 8, 12, 6,
        10, 8, 12, 124, 91, 81, 56, 44, 40, 33, 25, 17, 15, 12, 10, 8, 7, 7, 10, 12, 8, 5, 8, 6,
    },
    [TYPE_LOOP] =
    {
        6, 5, 8, 6, 5, 215, 124, 70, 38, 23, 16, 11, 61, 38, 22, 12, 8, 9, 9, 92, 50, 33, 18, 11,
        7, 12, 49, 35, 21, 12, 7, 12, 11, 148, 78, 47, 32, 17, 12, 8, 49, 27, 15, 11, 9, 11, 6, 73,
        44, 27, 15, 9, 8, 8, 55, 31, 21, 11, 12, 12, 224, 131, 84, 43, 25, 17, 10, 64, 39, 25, 13, 11,
        10, 6, 99, 61, 35, 20, 12, 12, 6, 59, 34, 19, 12, 7, 8, 12, 143, 101, 50, 31, 19, 11, 12, 54,
        31, 18, 12, 6, 11, 10, 91, 53, 31, 19, 11, 6, 9, 68, 40, 23, 15, 7, 8, 5, 11, 9, 9, 11,
    },
    [TYPE_PLUCK] =
    {
        8, 8, 8, 8, 8, 8, 8, 8, 8, 203, 123, 185, 166, 137, 180, 115, 161, 151, 116, 160, 107, 139, 137, 98,
        142, 99, 120, 123, 82, 125, 91, 104, 111, 69, 110, 84, 89, 100, 58, 96, 77, 76, 89, 50, 84, 70, 65, 80,
        47, 74, 64, 56, 71, 44, 64, 58, 47, 63, 41, 56, 53, 40, 56, 38, 48, 48, 34, 49, 35, 42, 43, 28,
        43, 32, 36, 39, 24, 38, 30, 31, 35, 20, 34, 27, 26, 31, 18, 29, 25, 23, 28, 16, 26, 23, 19, 25,
        15, 22, 20, 16, 22, 14, 19, 19, 14, 19, 13, 17, 17, 12, 17, 12, 14, 15, 10, 15, 11, 12, 14, 8,
    },
    [TYPE_TALK] =
    {
        11, 11, 8, 7, 5, 10, 8, 10, 7, 10, 187, 154, 146, 127, 107, 105, 87, 86, 71, 60, 55, 53, 48, 45,
        37, 35, 33, 26, 23, 19, 19, 18, 188, 183, 161, 148, 118, 120, 102, 82, 81, 75, 62, 51, 50, 40, 39, 39,
        35, 28, 25, 156, 138, 128, 106, 88, 93, 79, 69, 57, 57, 49, 41, 43, 37, 35, 27, 28, 25, 22, 19, 16,
        204, 176, 157, 129, 127, 105, 96, 91, 78, 70, 67, 61, 51, 42, 43, 36, 31, 33, 27, 21, 19, 20, 153, 147,
        141, 120, 105, 102, 82, 83, 68, 67, 49, 49, 45, 36, 32, 34, 25, 24, 21, 21, 19, 18, 14, 13, 12, 9,
    },
    [TYPE_PAD] =
    {
        165, 172, 165, 171, 187, 187, 186, 180, 182, 179, 175, 167, 169, 169, 176, 183, 185, 183, 185, 185, 183, 182, 187, 180,
        175, 176, 163, 157, 145, 137, 139, 134, 140, 149, 147, 141, 154, 154, 152, 153, 148, 144, 133, 137, 133, 118, 126, 126,
        125, 130, 136, 149, 149, 161, 159, 171, 173, 167, 168, 172, 167, 161, 157, 158, 166, 161, 177, 173, 188, 185, 199, 198,
        196, 196, 195, 189, 179, 172, 170, 171, 163, 152, 162, 161, 165, 156, 166, 157, 166, 158, 154, 160, 142, 142, 140, 125,
        120, 127, 119, 125, 117, 127, 129, 142, 138, 155, 143, 155, 144, 147, 153, 141, 140, 147, 143, 141, 159, 152, 157, 169,
    },
};

// Les mêmes en petit, pour les tuiles : la demi-hauteur de 33 traits ; deux courbes ;
// des grains (x, y, longueur).
#define PETITS 33
static const uint8_t PETITES[NB_TYPES][PETITS] =
{
    [TYPE_NOTE] = { 0, 0, 0, 1, 5, 3, 3, 4, 4, 2, 3, 3, 2, 2, 2, 3, 2, 1, 2, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0 },
    [TYPE_KIT] = { 0, 0, 0, 3, 1, 1, 0, 3, 1, 1, 0, 0, 4, 2, 1, 0, 0, 0, 1, 1, 0, 0, 4, 2, 1, 0, 0, 0, 2, 1, 0, 0, 0 },
    [TYPE_LOOP] = { 0, 0, 1, 0, 0, 0, 0, 0, 0, 3, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 2, 0, 1, 0, 0 },
    [TYPE_TALK] = { 0, 0, 0, 2, 2, 1, 1, 1, 0, 3, 2, 1, 1, 1, 3, 2, 1, 1, 0, 0, 3, 2, 1, 1, 1, 0, 2, 2, 1, 1, 1, 0, 0 },
    [TYPE_TAPE] = { 0, 0, 0, 4, 3, 2, 1, 1, 1, 4, 3, 2, 1, 1, 4, 3, 2, 1, 1, 1, 4, 3, 2, 1, 1, 1, 4, 2, 2, 1, 1, 1, 0 },
    [TYPE_PAD] = { 4, 5, 4, 4, 5, 5, 5, 4, 4, 4, 4, 4, 3, 3, 4, 4, 4, 4, 4, 5, 5, 4, 4, 4, 4, 4, 3, 3, 3, 4, 4, 4, 4 },
};
static const uint8_t PETITE_WAVE[2 * PETITS] =
{
    2, 1, 1, 1, 1, 1, 1, 1, 3, 5, 6, 8, 10, 11, 11, 11, 11, 11, 11, 11, 9, 4, 2, 1, 1, 1, 1, 1, 1, 1, 3, 5, 6,
    8, 10, 11, 11, 11, 11, 11, 11, 11, 9, 4, 2, 1, 1, 1, 1, 1, 1, 1, 3, 5, 6, 8, 10, 11, 11, 11, 11, 11, 11, 11, 9, 4,
};
static const uint8_t PETITE_PLUCK[2 * PETITS] =
{
    4, 1, 2, 5, 9, 10, 9, 5, 3, 3, 5, 7, 9, 8, 6, 4, 4, 5, 6, 8, 8, 7, 5, 4, 5, 6, 7, 7, 7, 6, 5, 5, 6,
    6, 7, 7, 6, 5, 5, 6, 6, 7, 7, 6, 6, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
};
static const uint8_t GRAINS[34][3] =
{
    { 12, 8, 5 }, { 18, 9, 3 }, { 49, 6, 5 }, { 33, 9, 2 }, { 24, 7, 2 }, { 10, 9, 2 }, { 42, 5, 5 }, { 47, 5, 3 },
    { 4, 4, 3 }, { 42, 7, 3 }, { 3, 8, 2 }, { 9, 10, 3 }, { 11, 8, 3 }, { 30, 3, 2 }, { 29, 9, 2 }, { 47, 3, 5 },
    { 46, 9, 5 }, { 59, 2, 5 }, { 30, 9, 2 }, { 22, 2, 5 }, { 26, 5, 3 }, { 31, 4, 3 }, { 24, 1, 2 }, { 11, 8, 3 },
    { 2, 2, 5 }, { 45, 3, 5 }, { 20, 11, 2 }, { 12, 3, 3 }, { 50, 4, 5 }, { 56, 3, 2 }, { 6, 9, 3 }, { 24, 8, 5 },
    { 32, 8, 2 }, { 26, 11, 5 },
};

// ---------------------------------------------------------------------------
// Les mots

const char *type_un_grand(int type)
{
    static const char *const UN[NB_TYPES] = { "A note", "A kit", "A loop", "A wave", "A pluck", "A talk", "A cloud", "A pad", "A tape" };
    return UN[borner(type, 0, NB_TYPES - 1)];
}

const char *type_un(int type)
{
    static const char *const UN[NB_TYPES] = { "a note", "a kit", "a loop", "a wave", "a pluck", "a talk", "a cloud", "a pad", "a tape" };
    return UN[borner(type, 0, NB_TYPES - 1)];
}

// Ce que le Lab fera de la prise : le titre de la vue, sa précision, trois lignes.
static const struct
{
    const char *titre, *droite, *notes[3];
} QUOI[NB_TYPES] =
{
    [TYPE_NOTE] = { "A NOTE · WHERE IT WILL LOOP", "1 NOTE",
                    { "One sound that holds.", "The Lab finds its note:", "the keys play it in tune." } },
    [TYPE_KIT] = { "A KIT · HOW IT WILL BE CUT", "6 HITS",
                   { "Hits, one after another.", "The Lab cuts them: each", "plays on its own key." } },
    [TYPE_LOOP] = { "A LOOP · CUT ON ITS BEATS", "2 BARS",
                    { "A rhythm, on the click.", "Cut in whole bars, it", "follows your tempo." } },
    [TYPE_WAVE] = { "A WAVE · CYCLE AFTER CYCLE", "1 NOTE",
                    { "One note that changes.", "Its cycles become an", "oscillator that travels." } },
    [TYPE_PLUCK] = { "A PLUCK · THE STRING RINGS", "1 HIT",
                     { "One short hit. It", "strikes a string that", "the keys tune." } },
    [TYPE_TALK] = { "A TALK · SYLLABLE BY SYLLABLE", "5 SYLLABLES",
                    { "A few words. The notes", "you play say them, one", "syllable after another." } },
    [TYPE_CLOUD] = { "A CLOUD · WHERE IT DRAWS FROM", "",
                     { "Anything. The Lab plays", "hundreds of small pieces", "of it at once." } },
    [TYPE_PAD] = { "A PAD · STRETCHED, NO SEAM", "",
                   { "A sound with a colour.", "One second becomes an", "endless pad." } },
    [TYPE_TAPE] = { "A TAPE · UNDER THE HEAD", "",
                    { "Anything. It stays as", "recorded: you play it", "like a tape, by hand." } },
};

// ---------------------------------------------------------------------------
// L'écran du haut : la prise des planches, coupée comme ce type la coupera

static void montrer(void)
{
    static const uint8_t COUPS[] = { 17, 50, 86, 125, 158, 197 }, SYLLABES[] = { 19, 62, 101, 144, 187 };
    const int prise = focus == TYPE_WAVE ? TYPE_NOTE : focus == TYPE_CLOUD || focus == TYPE_TAPE ? TYPE_TALK : focus;
    vue_coupes_t *c = vue_coupes_neuve(QUOI[focus].titre, QUOI[focus].droite);
    memcpy(c->v, PRISES[prise], COUPES_BARRES);
    int de = 0, a = COUPES_BARRES;      // ce qui compte, en traits : le reste en gris
    switch (focus)
    {
        case TYPE_NOTE:
            de = 11;
            a = 111;
            vue_coupes_trait(100, COUPE_TIRETS, COUPE_SANS_MOT, 0);
            vue_coupes_trait(206, COUPE_TIRETS, COUPE_SANS_MOT, 0);
            break;
        case TYPE_KIT:
            de = 9;
            a = 117;
            for (int i = 0; i < (int)sizeof(COUPS); i++)
                vue_coupes_trait(COUPS[i] - 1, COUPE_TIRETS, COUPE_NUMERO, i + 1);
            break;
        case TYPE_LOOP:
            // (Sur sa planche, la prise dépasse la boucle des deux côtés.)
            for (int i = 0; i < COUPES_BARRES; i++)
                c->v[i] = PRISES[TYPE_LOOP][5 + i * 110 / COUPES_BARRES];
            vue_coupes_mesures(2);
            break;
        case TYPE_WAVE:
            de = 11;
            a = 111;
            for (int x = 24; x < 222; x += 9)
                vue_coupes_trait(x, COUPE_TEMPS, COUPE_SANS_MOT, 0);
            break;
        case TYPE_PLUCK:
            de = 9;
            vue_coupes_trait(17, COUPE_TIRETS, COUPE_SANS_MOT, 0);
            break;
        case TYPE_TALK:
            de = 10;
            a = 117;
            for (int i = 0; i < (int)sizeof(SYLLABES); i++)
                vue_coupes_trait(SYLLABES[i] - 1, COUPE_TIRETS, COUPE_NUMERO, i + 1);
            break;
        case TYPE_CLOUD:
            de = 38;
            a = 74;
            break;
        case TYPE_TAPE:
            c->tete = 120;
            break;
        default:
            vue_coupes_trait(0, COUPE_TIRETS, COUPE_SANS_MOT, 0);
            vue_coupes_trait(239, COUPE_TIRETS, COUPE_SANS_MOT, 0);
            break;
    }
    for (int i = 0; i < COUPES_BARRES; i++)
        c->gris[i] = i < de || i >= a;
}

static void dire(void)
{
    haut_dire(importee ? "IMPORTED" : "RECORD", type_un_grand(focus), "", QUOI[focus].notes[0], QUOI[focus].notes[1],
              QUOI[focus].notes[2], -1);
    montrer();
}

// ---------------------------------------------------------------------------
// Choisir

static void viser(int type)
{
    if (!type_livre(type))
        return;
    focus = type;
    dire();
}

// La prise importée est déjà le son en cours, telle qu'une NOTE la veut (sa boucle
// proposée). Un autre type la prend entière, d'où LOOP éteint, qui rend END au bout.
static void donner_a_l_importee(int type)
{
    if (type != TYPE_NOTE)
    {
        char quoi[NOM_MAX + 16];
        if (son_valeur(R_REC_LOOP) != REC_LOOP_OFF)
            son_regler(R_REC_LOOP, REC_LOOP_OFF);
        son_t s = *son();
        son_ecrire(&s, R_TYPE, type);
        if (type == TYPE_KIT)
            son_ecrire(&s, R_SLICE_COUNT, TRANCHES_MAX);    // personne n'a compté ses coups
        snprintf(quoi, sizeof(quoi), "%s, %s", s.nom, type_un(type));
        son_charger(&s, quoi);
    }
    page_rail(LIEU_SYNTH, 0);
}

static void choisir(int type)
{
    if (!type_livre(type))
        return;
    if (importee)
        donner_a_l_importee(type);
    else
        record_pour(type);
}

void sound_type_importee(void)
{
    page_ouvrir("sound_type");
    importee = true;
    viser(son_valeur(R_TYPE));
}

// ---------------------------------------------------------------------------
// La page

static void ouvrir(void)
{
    importee = false;
    focus = TYPE_NOTE;
    viser(focus);
    viser(son_valeur(R_MICRO_TYPE));    // le dernier qu'on a pris
}

static void dessiner_mini(int type, int x, int y, couleur_t c, couleur_t marque)
{
    if (type == TYPE_WAVE || type == TYPE_PLUCK)
    {
        const uint8_t *t = type == TYPE_WAVE ? PETITE_WAVE : PETITE_PLUCK;
        for (int i = 1; i < 2 * PETITS; i++)
            d_ligne(x + i - 1, y + t[i - 1], x + i, y + t[i], c);
        return;
    }
    if (type == TYPE_CLOUD)
    {
        for (int i = 0; i < (int)(sizeof(GRAINS) / sizeof(GRAINS[0])); i++)
            d_rect(x + GRAINS[i][0], y + GRAINS[i][1], GRAINS[i][2], 1, c);
        return;
    }
    const int axe = y + (type == TYPE_NOTE ? 5 : type == TYPE_LOOP ? 4 : type == TYPE_TALK ? 8 : 6);
    for (int i = 0; i < PETITS; i++)
        d_rect(x + 2 * i, axe - PETITES[type][i], 1, 2 * PETITES[type][i] + 1, c);
    switch (type)
    {
        case TYPE_NOTE:
            d_rect(x + 28, y + 12, 29, 1, marque);
            break;
        case TYPE_KIT:
            for (int i = 0; i < 6; i++)
                d_rect(x + (const uint8_t[]){ 4, 13, 23, 33, 43, 53 }[i], y, 1, 13, marque);
            break;
        case TYPE_LOOP:
            for (int k = 0; k < 9; k++)
                d_rect(x + 3 + k * 15 / 2, y + 10, 1, 3, marque);
            break;
        case TYPE_TALK:
            for (int k = 0; k < 5; k++)
                d_rect(x + (const uint8_t[]){ 5, 17, 28, 40, 51 }[k], y + (const uint8_t[]){ 2, 0, 2, 1, 0 }[k], 9, 1, marque);
            break;
        case TYPE_TAPE:
            d_rect(x + 32, y, 2, 13, marque);
            for (int k = 0; k < 4; k++)
                d_rect(x + 37 + k, y + 3 + k, 1, 7 - 2 * k, marque);
            break;
        default:
            break;
    }
}

static void dessiner(void)
{
    int livres = 0;
    for (int t = 0; t < NB_TYPES; t++)
        livres += type_livre(t);
    if (k_zone(K_CLE(0), sig(sig(1, (uint32_t)importee), (uint32_t)livres)))
    {
        k_effacer(MARGE, 28, LARGE, 12);
        k_texte(MARGE, 31, F_CAP, K_SECOND, importee ? "WHAT IS THIS FILE?" : "WHAT WILL YOU RECORD?");
        char n[12];
        snprintf(n, sizeof(n), "%d TYPE%s", livres, livres == 1 ? "" : "S");
        k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, n);
    }
    for (int t = 0; t < NB_TYPES; t++)
    {
        const int x = TUILE_X(t), y = TUILE_Y(t);
        const bool livre = type_livre(t), vise = t == focus;
        if (livre)
            k_cible(CIBLE_LIGNE, t, x, y, TUILE_L, TUILE_H);
        if (!k_zone(K_CLE(1 + t), sig(sig(2, (uint32_t)livre), (uint32_t)vise)))
            continue;
        k_effacer(x, y, TUILE_L, TUILE_H);
        k_texte(x + 6, y + 4, F_FORTE, !livre ? K_MARQUE : vise ? K_BLANC : K_TEXTE, type_mot(t));
        dessiner_mini(t, x + 6, y + 19, livre ? K_TEXTE : K_FILET, livre ? K_BLANC : K_FILET);
        if (livre)
            d_cadre(x, y, TUILE_L, TUILE_H, 2, vise ? K_BLANC : K_FILET);
        else
            d_pointilles(x, y, TUILE_L, TUILE_H, K_FILET);
    }
}

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_LIGNE)
        return;
    if (s->phase == STYLET_POSE)
        viser(s->id);
    if (k_appui(s, CIBLE_LIGNE, s->id))
        choisir(s->id);
}

// ← → : le type d'avant, d'après, dans l'ordre où on les lit. ↑ ↓ : dans le premier
// rang qui en a un, le plus proche.
static int voisin(int dx, int dy)
{
    if (dx)
    {
        for (int t = focus + dx; t >= 0 && t < NB_TYPES; t += dx)
            if (type_livre(t))
                return t;
        return focus;
    }
    for (int r = focus / 3 + dy; r >= 0 && r < NB_TYPES / 3; r += dy)
        for (int ecart = 0; ecart < 3; ecart++)
            for (int cote = -1; cote <= 1; cote += 2)
            {
                const int c = focus % 3 + cote * ecart;
                if (c >= 0 && c < 3 && type_livre(3 * r + c))
                    return 3 * r + c;
            }
    return focus;
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if (appuyees & (KEY_LEFT | KEY_RIGHT))
        viser(voisin(appuyees & KEY_RIGHT ? 1 : -1, 0));
    else if (appuyees & (KEY_UP | KEY_DOWN))
        viser(voisin(0, appuyees & KEY_DOWN ? 1 : -1));
    if (appuyees & KEY_A)
        choisir(focus);
    return KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN | KEY_A;
}

static const page_t PAGE_ =
{
    .nom = "sound_type",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "coupes",
    .quoi = { "Say what you will", "record: the Lab sets the", "microphone for it." },
    .ouvrir = ouvrir,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
