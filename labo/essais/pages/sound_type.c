// TakoTakt Lab : l'essai de la page sound_type (fiche T10), sur la fausse DS.
//
// Planche : Types-Choose. Les types livrés sont dits ici (type_livres_poser), pour
// que l'essai ne dépende pas des pages déjà là : tous, puis une partie. Un fichier
// importé qui passe par la grille : pages/sound_import.c.

#include "banc.h"
#include "ds/micro.h"
#include "modele/type.h"
#include "ui/pages/sound_type.h"

#define TOUS ((1u << NB_TYPES) - 1)
#define BIT(t) (1u << (t))

static uint32_t les_livres(void)
{
    uint32_t m = 0;
    for (int t = 0; t < NB_TYPES; t++)
        m |= (uint32_t)type_livre(t) << t;
    return m;
}

static bool vise(int type)
{
    return !strcmp(ui_essai_lecture(1), type_un_grand(type));
}

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static void essai_grille(void)
{
    banc_titre("sound_type : la planche, la croix, ce que dit l'écran du haut");
    banc_demarrer();
    type_livres_poser(TOUS);
    son_regler(R_MICRO_TYPE, TYPE_NOTE);
    VERIFIER(banc_ouvrir("sound_type"), "la page ne s'ouvre pas");
    VERIFIER(vise(TYPE_NOTE) && !strcmp(haut_vue_nom(), "coupes"), "à l'arrivée : %s, la vue %s", ui_essai_lecture(1), haut_vue_nom());
    for (int t = 0; t < NB_TYPES; t++)
        VERIFIER(banc_presente(CIBLE_LIGNE, t), "la tuile %s", type_mot(t));
    banc_touche(KEY_RIGHT);
    VERIFIER(vise(TYPE_KIT) && !strcmp(ui_essai_lecture(0), "RECORD") && !strcmp(ui_essai_lecture(3), "Hits, one after another.")
             && !strcmp(ui_essai_lecture(4), "The Lab cuts them: each") && !strcmp(ui_essai_lecture(5), "plays on its own key."),
             "KIT : %s, « %s »", ui_essai_lecture(1), ui_essai_lecture(3));
    banc_attendre(4);
    banc_capture("Types-Choose");
    // La croix : d'un rang à l'autre, d'un type au suivant, sans sortir.
    banc_touche(KEY_DOWN);
    VERIFIER(vise(TYPE_PLUCK), "↓ : %s", ui_essai_lecture(1));
    banc_touche(KEY_DOWN);
    banc_touche(KEY_DOWN);
    VERIFIER(vise(TYPE_PAD), "↓ au bout : %s", ui_essai_lecture(1));
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    VERIFIER(vise(TYPE_TAPE), "→ au bout : %s", ui_essai_lecture(1));
    // Chaque type a ses trois lignes, et elles tiennent.
    for (int t = NB_TYPES - 1; t >= 0; t--)
    {
        VERIFIER(vise(t), "← : %s", ui_essai_lecture(1));
        for (int k = 3; k <= 5; k++)
        {
            int n = 0;
            for (const char *c = ui_essai_lecture(k); *c; c++)
                n += ((unsigned char)*c & 0xC0) != 0x80;
            VERIFIER(n > 0 && n <= 25, "%s, ligne %d : « %s »", type_mot(t), k - 2, ui_essai_lecture(k));
        }
        char nom[32];
        snprintf(nom, sizeof(nom), "Types-Choose-%s", type_mot(t));
        banc_attendre(4);
        banc_capture(nom);
        banc_touche(KEY_LEFT);
    }
}

static void essai_eteints(void)
{
    banc_titre("sound_type : un type pas livré est éteint, ni le stylet ni la croix ne le prennent");
    banc_demarrer();
    son_regler(R_MICRO_TYPE, TYPE_NOTE);
    type_livres_poser(BIT(TYPE_NOTE) | BIT(TYPE_LOOP) | BIT(TYPE_TALK) | BIT(TYPE_CLOUD));
    banc_ouvrir("sound_type");
    VERIFIER(banc_presente(CIBLE_LIGNE, TYPE_LOOP) && !banc_presente(CIBLE_LIGNE, TYPE_KIT) && !banc_presente(CIBLE_LIGNE, TYPE_TAPE),
             "les tuiles qui se touchent");
    banc_stylet(MARGE + 81 + 30, 60);           // KIT
    VERIFIER(page_est("sound_type") && vise(TYPE_NOTE), "KIT éteint, touché : %s, %s", ui_essai_page(), ui_essai_lecture(1));
    banc_touche(KEY_RIGHT);
    VERIFIER(vise(TYPE_LOOP), "→ saute KIT : %s", ui_essai_lecture(1));
    banc_touche(KEY_RIGHT);
    VERIFIER(vise(TYPE_TALK), "→ saute WAVE et PLUCK : %s", ui_essai_lecture(1));
    banc_touche(KEY_DOWN);
    VERIFIER(vise(TYPE_CLOUD), "↓, au plus proche : %s", ui_essai_lecture(1));
    banc_touche(KEY_UP);
    VERIFIER(vise(TYPE_TALK), "↑, au plus proche : %s", ui_essai_lecture(1));
    banc_attendre(4);
    banc_capture("Types-Choose-Eteints");
    // Le dernier choisi n'est plus livré : la croix part de NOTE.
    son_regler(R_MICRO_TYPE, TYPE_KIT);
    banc_ouvrir("sound_library");
    banc_ouvrir("sound_type");
    VERIFIER(vise(TYPE_NOTE), "KIT retenu, pas livré : %s", ui_essai_lecture(1));
    type_livres_poser(0);
    banc_attendre(1);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_DOWN);
    VERIFIER(vise(TYPE_NOTE), "NOTE seule : %s", ui_essai_lecture(1));
}

static void essai_choisir(void)
{
    banc_titre("sound_type : une tuile ouvre le micro, réglé pour son type ; la même garde ses réglages");
    banc_demarrer();
    type_livres_poser(TOUS);
    son_regler(R_MICRO_TYPE, TYPE_NOTE);
    banc_ouvrir("sound_type");
    banc_toucher(CIBLE_LIGNE, TYPE_CLOUD);
    VERIFIER(page_est("record") && son_valeur(R_MICRO_TYPE) == TYPE_CLOUD && micro_ouvert(), "CLOUD au stylet : %s", ui_essai_page());
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 2 && son_valeur(R_MICRO_START) == MICRO_HOLD && son_valeur(R_MICRO_GAIN) == 2,
             "CLOUD : LENGTH %d, START %d, GAIN %d", son_valeur(R_MICRO_LENGTH), son_valeur(R_MICRO_START), son_valeur(R_MICRO_GAIN));
    son_regler(R_MICRO_LENGTH, 0);
    banc_ouvrir("sound_type");
    VERIFIER(vise(TYPE_CLOUD), "le dernier pris : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(page_est("record") && son_valeur(R_MICRO_LENGTH) == 0, "le même : LENGTH %d", son_valeur(R_MICRO_LENGTH));
    banc_ouvrir("sound_type");
    banc_toucher(CIBLE_LIGNE, TYPE_PLUCK);
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 0 && son_valeur(R_MICRO_START) == MICRO_SOUND && son_valeur(R_MICRO_GAIN) == 0,
             "PLUCK : LENGTH %d, START %d, GAIN %d", son_valeur(R_MICRO_LENGTH), son_valeur(R_MICRO_START), son_valeur(R_MICRO_GAIN));
    VERIFIER(!son_modifie(), "choisir un type ne change pas le son en cours");
    // Glisser hors d'une tuile ne la prend pas ; B revient à NEW.
    banc_ouvrir("sound_type");
    int x, y;
    kit_centre(CIBLE_LIGNE, TYPE_TAPE, &x, &y);
    banc_glisser(x, y, 40, 60);
    VERIFIER(page_est("sound_type") && vise(TYPE_TAPE), "glissé dehors : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new"), "B : %s", ui_essai_page());
}

static void essai(void)
{
    const uint32_t avant = les_livres();
    essai_grille();
    essai_eteints();
    essai_choisir();
    type_livres_poser(avant);
    son_regler(R_MICRO_TYPE, TYPE_KIT);
    record_pour(TYPE_NOTE);             // les réglages de départ, pour les essais d'après
    banc_demarrer();
}
ESSAI_PAGE("sound_type", essai)
