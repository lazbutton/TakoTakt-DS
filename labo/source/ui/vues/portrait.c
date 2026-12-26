// TakoTakt Lab : la vue « portrait » de l'écran du haut (fiche L13).
//
// Le son en cours en un coup d'œil : son onde (celle qu'on entend, sinon celle
// du son au repos, mesure.h), la famille du son d'usine, et trois lignes. Une
// prise : ses traits (vue_prise_montrer), à la place de l'onde.

#include <stdio.h>
#include <string.h>

#include "moteur/moteur.h"
#include "ui/vues/mesure.h"
#include "ui/vues/portrait.h"
#include "ui/vues/prise.h"

#define MILIEU 23
#define DEMI 20
#define ONDE_H 48               // le bas du dessin est aux trois lignes
#define BANDE VUE_BANDE
#define NB_LIGNES 3
#define CLE_PRISE 40            // les bandes d'une prise ; celles d'une onde partent de 0
#define TEXTE 64

static struct
{
    char titre[TEXTE], noms[NB_LIGNES][12], valeurs[NB_LIGNES][TEXTE];
} V, DIT;
static const page_t *dit_par;       // la page qui a parlé, NULL : personne
static uint32_t signature;

void portrait_dire(const char *titre, const char *const noms[3], const char *const valeurs[3])
{
    snprintf(DIT.titre, TEXTE, "%s", titre ? titre : "");
    for (int k = 0; k < NB_LIGNES; k++)
    {
        snprintf(DIT.noms[k], sizeof(DIT.noms[k]), "%s", noms[k] ? noms[k] : "");
        snprintf(DIT.valeurs[k], TEXTE, "%s", noms[k] && valeurs[k] ? valeurs[k] : "");
    }
    dit_par = page();
    signature = 0;
}

void portrait_taire(void)
{
    dit_par = NULL;
    signature = 0;
}

// La famille d'un son d'usine : synthe.c les range ainsi, chacune à partir du
// préréglage nommé ici (les mêmes que famille() dans l'interface de TakoTakt
// DS). NULL : pas un son d'usine.
static const char *famille(const char *nom)
{
    static const char *const FAMILLES[][2] =
    {
        { "Pad chaud", "PADS" }, { "Basse ronde", "BASS" }, { "Pluck", "KEYS" }, { "Lead carré", "LEADS" },
        { "Verre", "BELLS" }, { "Kick", "PERC" }, { "Souffle", "FX" },
    };
    const char *f = NULL;
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        for (unsigned k = 0; k < sizeof(FAMILLES) / sizeof(FAMILLES[0]); k++)
            if (!strcmp(PREREGLAGES[i].nom, FAMILLES[k][0]))
                f = FAMILLES[k][1];
        if (!strcmp(PREREGLAGES[i].nom, nom))
            return f;
    }
    return NULL;
}

static void decrire(const son_t *s)
{
    char a[TEXTE_CASE], b[TEXTE_CASE];      // 16 octets au plus, en vrai
    memset(&V, 0, sizeof(V));
    const char *f = famille(s->nom);
    if (s->source == SOURCE_PRISE)
        strcpy(V.titre, labo_est_forte() ? "A TAKE" : "A TAKE · DS MICROPHONE");
    else if (f)
        snprintf(V.titre, TEXTE, "%s · FACTORY", f);
    else
        strcpy(V.titre, "YOUR SOUND");

    // Les ondes : « Saw + Saw, +8 c » ; un seul oscillateur quand MIX est au bout.
    char *v = V.valeurs[0];
    if (s->source == SOURCE_PRISE)
    {
        strcpy(V.noms[0], "TAKE");
        texte_note(son_lire(s, R_REC_ROOT), b);
        int d = (son_lire(s, R_REC_END) - son_lire(s, R_REC_START) + 5) / 10;
        snprintf(v, TEXTE, "%d.%d s, root %s", d / 10, d % 10, b);
    }
    else
    {
        strcpy(V.noms[0], "WAVES");
        int mode = son_lire(s, P_MODE), mix = son_lire(s, P_MIX);
        reglage_texte_case(P_FORME1, son_lire(s, P_FORME1), a);
        reglage_texte_case(P_FORME2, son_lire(s, P_FORME2), b);
        if (mode == MODE_MIX && (mix == 0 || mix == 127))
        {
            snprintf(v, TEXTE, "%s", mix ? b : a);
        }
        else
        {
            static const char *const MODES[NB_MODES_OSC] = { "", ", sync", ", FM", ", ring" };
            int n = snprintf(v, TEXTE, "%s + %s", a, b);
            static const uint8_t ECARTS[2] = { P_DEMITONS, P_DESACCORD };
            for (int k = 0; k < 2; k++)
            {
                int x = son_lire(s, ECARTS[k]);
                if (x == REGLAGES[ECARTS[k]].centre)
                    continue;
                reglage_texte_case(ECARTS[k], x, a);
                n += snprintf(v + n, (size_t)(TEXTE - n), ", %s%s", a, k ? "" : " st");
            }
            snprintf(v + n, (size_t)(TEXTE - n), "%s", MODES[mode]);
        }
    }
    strcpy(V.noms[1], "FILTER");
    reglage_texte_case(P_FILTRE, son_lire(s, P_FILTRE), a);
    reglage_texte_case(P_COUPURE, son_lire(s, P_COUPURE), b);
    snprintf(V.valeurs[1], TEXTE, "%s %s", a, b);
    strcpy(V.noms[2], "PLAYS");
    reglage_texte_case(P_JEU, son_lire(s, P_JEU), a);
    if (son_lire(s, R_STACK_ON))
        reglage_texte_case(R_STACK_VOICES, son_lire(s, R_STACK_VOICES), b);
    else
        reglage_texte_case(P_UNISSON, son_lire(s, P_UNISSON), b);
    snprintf(V.valeurs[2], TEXTE, "%s, %s a note", a, b);
}

const char *portrait_texte(int k)       // pour l'essai : 0, le titre ; 1 à 3, les valeurs
{
    return k ? V.valeurs[k - 1] : V.titre;
}

static void ouvrir(void)
{
    onde_ouvrir();
    signature = 0;
}

static void tache(void)
{
    if (son()->source == SOURCE_PRISE)
        vue_prise_mesurer();
    else
        onde_tache(MILIEU, DEMI);
    if (dit_par && dit_par != page())
        portrait_taire();
    // Les textes ne se refont que si le son a changé.
    const son_t *s = son();
    uint32_t g = sig(sig_texte(18, s->nom), dit_par ? 1 : 2);
    for (int id = 0; id < NB_PARAMS; id++)
        g = sig(g, s->patch.p[id]);
    g = sig(sig(sig(g, s->source), (uint32_t)son_lire(s, R_REC_START)), (uint32_t)son_lire(s, R_REC_END));
    g = sig(sig(sig(g, (uint32_t)son_lire(s, R_REC_ROOT)), (uint32_t)son_lire(s, R_STACK_ON)), (uint32_t)son_lire(s, R_STACK_VOICES));
    if (g == signature)
        return;
    signature = g;
    if (dit_par)
        V = DIT;
    else
        decrire(s);
}

static void dessiner(void)
{
    vue_titre(V.titre, NULL);
    const onde_t *o = onde();
    bool prise = son()->source == SOURCE_PRISE;
    const uint8_t *t = prise ? vue_prise_traits() : NULL;
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = sig(19, prise);
        for (int x = x0; x <= x0 + BANDE; x++)
            g = sig(g, !prise ? o->y[x] : (t && x < VUE_COLONNES ? t[x / 2] : 0));
        if (prise)
        {
            // Ses zones à elle : une bande d'onde n'efface que sa courbe, et il
            // resterait des traits quand un son d'usine remplace une prise.
            if (!k_zone(K_CLE(CLE_PRISE + x0 / BANDE), g))
                continue;
            k_effacer(VUE_X + x0, VUE_DESSIN_Y, BANDE, ONDE_H);
            vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
            for (int x = x0; t && x < x0 + BANDE; x += 2)
            {
                int h = (t[x / 2] * DEMI + 127) / 255;
                if (h)
                    vue_rect(x, MILIEU - h, 1, 2 * h + 1, K_TEXTE);
            }
        }
        else if (vue_bande(x0 / BANDE, g, x0, x0 + BANDE, &o->bornes))
        {
            vue_trace(o->y, x0, x0 + BANDE, K_BLANC);
            vue_bande_fin();
        }
    }
    // Une seule zone : la jambe d'un « p » descend dans la ligne d'après.
    uint32_t g = 20;
    for (int k = 0; k < NB_LIGNES; k++)
        g = sig_texte(sig_texte(g, V.noms[k]), V.valeurs[k]);
    if (!k_zone(K_CLE(20), g))
        return;
    k_effacer(0, 87, LARGEUR, 39);      // une lettre déborde d'un pixel à droite
    for (int k = 0; k < NB_LIGNES; k++)
    {
        int y = 90 + k * 11;
        int l = k_texte(VUE_X, y, F_CAP, K_SECOND, V.noms[k]);
        int w = k_largeur(F_PETITE, V.valeurs[k]), place = VUE_L - l - 8;
        k_texte_l(VUE_X + VUE_L - (w < place ? w : place), y, place, F_PETITE, K_TEXTE, V.valeurs[k]);
    }
}

static const vue_t VUE_ =
{
    .nom = "portrait",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
