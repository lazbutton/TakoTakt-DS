// TakoTakt Lab : la page synth_mix (fiche L10).
//
// Planches : Synth-Mix, Synth-Mix-Take. Le dosage des deux oscillateurs (une
// poignée sur son trait), SUB et NOISE (deux tirettes), UNISON (le petit champ :
// une voix par point, étalées par STEREO, désaccordées par SPREAD ; on le
// touche pour le choix suivant). Quand la source est une prise, le dosage n'a
// plus d'objet : un trait en pointillé, « THE TAKE ALONE ».

#include "ui/pages.h"
#include "ui/pages/synth_tirette.h"

static const int16_t CASES[] =
{
    P_MIX, P_SUB, P_BRUIT, P_UNISSON, P_ECART, P_STEREO,
};
// La place des réglages dans les cases : le graphe y donne la croix.
enum { CASE_MIX, CASE_SUB, CASE_BRUIT, CASE_UNISSON };

enum { POIGNEE_MIX, POIGNEE_SUB, POIGNEE_BRUIT };
enum { BOUTON_CHAMP };

// Le trait du dosage : de 16 (osc 1) à 108 (osc 2), à 52.
#define DOSE_X 16
#define DOSE_L 92
#define DOSE_Y 52
// Les tirettes et le champ.
#define SUB_X 140
#define BRUIT_X 172
#define CHAMP_X 226
#define CHAMP_Y 58
#define NOM_Y 86

static void nom(int x, int l, const char *texte, bool allume)
{
    k_texte_centre(x - l / 2, NOM_Y, l, F_CAP, allume ? K_BLANC : K_SECOND, texte);
}

static void dosage(bool prise)
{
    int mix = son_valeur(P_MIX);
    bool tenu = k_tenu(CIBLE_POIGNEE, POIGNEE_MIX);
    int x = DOSE_X + (DOSE_L * mix + 63) / 127;
    if (!k_zone(K_CLE(1), sig(sig(sig(0x444F5345u, (uint32_t)mix), prise), tenu)))
        return;
    k_effacer(4, 40, 116, 32);
    if (prise)
    {
        k_tirets(DOSE_X, DOSE_Y, DOSE_X + DOSE_L - 1, DOSE_Y, 2, 5, K_MARQUE);
        k_texte_centre(DOSE_X, 62, DOSE_L, F_CAP, K_SECOND, "THE TAKE ALONE");
        return;
    }
    d_rect(DOSE_X, DOSE_Y, DOSE_L + 1, 1, K_MARQUE);
    d_rect(DOSE_X, DOSE_Y - 4, 1, 9, K_MARQUE);
    d_rect(DOSE_X + DOSE_L, DOSE_Y - 4, 1, 9, K_MARQUE);
    k_texte(DOSE_X, 62, F_CAP, K_SECOND, "OSC 1");
    k_texte_droite(DOSE_X + DOSE_L, 62, F_CAP, K_SECOND, "OSC 2");
    k_poignee(POIGNEE_MIX, x, DOSE_Y, true);
}

static void tirette(int cle, int poignee, int x, int param, const char *texte)
{
    int v = son_valeur(param);
    bool tenu = k_tenu(CIBLE_POIGNEE, poignee);
    if (k_zone(K_CLE(cle), sig(sig(0x54495245u, (uint32_t)v), tenu)))
    {
        k_effacer(x - 14, 30, 28, 65);
        tirette_dessiner(x, v, tenu);
        nom(x, 28, texte, v > 0);
    }
    tirette_cible(poignee, x, 28);
}

static void champ(void)
{
    int voix = son_valeur(P_UNISSON) + 1, ecart = son_valeur(P_ECART), stereo = son_valeur(P_STEREO);
    uint32_t g = sig(sig(sig(0x4348414Du, (uint32_t)voix), (uint32_t)ecart), (uint32_t)stereo);
    g = sig(g, k_tenu(CIBLE_BOUTON, BOUTON_CHAMP));
    if (k_zone(K_CLE(4), g))
    {
        k_effacer(196, 30, 52, 65);
        d_rect(204, CHAMP_Y, 44, 1, K_FILET);
        d_rect(CHAMP_X, 36, 1, 44, K_FILET);
        for (int i = 0; i < voix; i++)
        {
            // La place de la voix dans le champ, de −1 à +1 sur « voix − 1 ».
            int pos = voix == 1 ? 0 : 2 * i - (voix - 1), sur = voix == 1 ? 1 : voix - 1;
            int dx = pos * stereo * 16, dy = pos * ecart * 10, d = 127 * sur;
            dx = (dx + (dx < 0 ? -d / 2 : d / 2)) / d;
            dy = (dy + (dy < 0 ? -d / 2 : d / 2)) / d;
            d_arrondi(CHAMP_X + dx - 3, CHAMP_Y + dy - 3, 7, 7, 3, K_BLANC);
        }
        if (k_tenu(CIBLE_BOUTON, BOUTON_CHAMP))
            d_pointilles(204, 36, 44, 45, K_BLANC);
        nom(CHAMP_X, 44, "UNISON", voix > 1);
    }
    k_cible(CIBLE_BOUTON, BOUTON_CHAMP, 204, 36, 44, 45);
}

static void dessiner(void)
{
    bool prise = son()->source == SOURCE_PRISE;
    dosage(prise);
    if (!prise)
    {
        int x = DOSE_X + (DOSE_L * son_valeur(P_MIX) + 63) / 127;
        k_cible(CIBLE_POIGNEE, POIGNEE_MIX, x - 12, DOSE_Y - 11, 24, 22);
    }
    tirette(2, POIGNEE_SUB, SUB_X, P_SUB, "SUB");
    tirette(3, POIGNEE_BRUIT, BRUIT_X, P_BRUIT, "NOISE");
    champ();
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_BOUTON && s->id == BOUTON_CHAMP)
    {
        if (s->phase == STYLET_POSE)
            page_focus_poser(CASE_UNISSON);
        if (k_appui(s, CIBLE_BOUTON, BOUTON_CHAMP))
            son_regler(P_UNISSON, (son_valeur(P_UNISSON) + 1) % 4);
        return;
    }
    if (s->genre != CIBLE_POIGNEE || s->phase == STYLET_LEVE)
        return;
    if (s->id == POIGNEE_MIX)
    {
        page_focus_poser(CASE_MIX);
        son_regler(P_MIX, borner(((s->x - DOSE_X) * 127 + DOSE_L / 2) / DOSE_L, 0, 127));
    }
    else
    {
        page_focus_poser(s->id == POIGNEE_SUB ? CASE_SUB : CASE_BRUIT);
        son_regler(s->id == POIGNEE_SUB ? P_SUB : P_BRUIT, tirette_valeur(s->y));
    }
}

static const page_t PAGE_ =
{
    .nom = "synth_mix",
    .lieu = LIEU_SYNTH,
    .rang = 1,
    .rail = "MIX",
    .source = POUR_TOUTES,
    .module = MODULE_MIX,
    .vue = "champ",
    .quoi = { "The balance, a sub,", "some noise, up to four", "voices a note." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
