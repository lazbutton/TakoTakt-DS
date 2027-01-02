// TakoTakt DS, banc d'essai de l'interface : toute l'application (séquenceur,
// synthé, écrans, commandes) tourne sur le Mac sur une fausse DS.
//
// À chaque image, trois invariants :
//  - l'écran dessiné par morceaux (seules les zones qui changent) est
//    identique au pixel près à un redessin complet ;
//  - la mémoire vidéo reçoit bien tout ce qui a été dessiné ;
//  - le projet reste dans ses bornes (projet_valider ne change rien).
// Puis des scénarios (chaque page, les groupes du son, le tour des
// préréglages, les pas, la lecture,
// les accords, l'apprentissage, les projets nommés, le Wi-Fi, Live, aucune
// cible de Compo sous 24 × 22), et des milliers d'actions au hasard. Les
// captures vont dans captures/interface/captures/.
// Il lit des écrans de seize bits : pont.h (inclus d'office avant lui) les lui
// traduit, ceux de l'interface ont un octet par pixel.

#include <errno.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

#include <nds.h>

#include "../../source/coeur/batterie.h"
#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/autre_jeu.h"
#include "../../source/ds/dessin.h"
#include "../../source/ds/plateforme.h"
#include "../../source/ds/rendu_projet.h"
#include "../../source/ds/samples.h"
#include "../../source/ds/ui.h"
#include "../../source/ds/ui_ids.h"
#include "../../essais/faux_ds.h"

static projet_t P;
static config_t C;
static int echecs, essais, images;
static char contexte[96];

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d [%s] : ", __FILE__, __LINE__, contexte); \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[interface] %s\n", t);
    snprintf(contexte, sizeof(contexte), "%s", t);
}

static void capture(const char *nom)
{
    char chemin[128];
    // (« 32- » : l'essai compilé comme une machine forte, interface_32.)
    snprintf(chemin, sizeof(chemin), "captures/%s%s.png", MACHINE_FORTE ? "32-" : "", nom);
    png_ecrire(chemin, dessin_image(HAUT), dessin_image(BAS), 2);
}

// Les invariants des écrans
static uint16_t copie[HAUTEUR * LARGEUR];
static int ecarts_signales;

static bool verifier_ecrans(void)
{
    bool ok = true;
    for (int e = 0; e < 2; e++)
    {
        // La mémoire vidéo a reçu tout ce qui a été dessiné.
        const uint16_t *v = faux_vram(e), *t = dessin_image(e);
        int diff_vram = 0;
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
            diff_vram += v[i] != t[i];
        // Le dessin par morceaux égale un dessin complet.
        memcpy(copie, t, sizeof(copie));
        zones_oublier(e);
        ui_dessiner(e);
        int diff = 0, x0 = 999, y0 = 999, x1 = -1, y1 = -1;
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
        {
            if (copie[i] != t[i])
            {
                diff++;
                int x = i % LARGEUR, y = i / LARGEUR;
                x0 = x < x0 ? x : x0;
                y0 = y < y0 ? y : y0;
                x1 = x > x1 ? x : x1;
                y1 = y > y1 ? y : y1;
            }
        }
        if ((diff || diff_vram) && ecarts_signales < 6)
        {
            ecarts_signales++;
            char nom[64];
            snprintf(nom, sizeof(nom), "ECHEC-%d-%s-complet", ecarts_signales, e ? "bas" : "haut");
            capture(nom);
            uint16_t garde[HAUTEUR * LARGEUR];
            memcpy(garde, t, sizeof(garde));
            snprintf(nom, sizeof(nom), "captures/ECHEC-%d-%s-morceaux.png", ecarts_signales, e ? "bas" : "haut");
            png_ecrire(nom, e ? dessin_image(HAUT) : copie, e ? copie : dessin_image(BAS), 2);
        }
        VERIFIER(diff == 0, "écran %s : %d pixels diffèrent d'un dessin complet (x %d-%d, y %d-%d), image %d",
                 e ? "du bas" : "du haut", diff, x0, x1, y0, y1, images);
        VERIFIER(diff_vram == 0, "écran %s : %d pixels pas envoyés à la mémoire vidéo, image %d",
                 e ? "du bas" : "du haut", diff_vram, images);
        if (diff || diff_vram)
            ok = false;
        dessin_envoyer();
    }
    return ok;
}

static bool verifier_projet(void)
{
    static projet_t c;
    c = P;
    int lisible = projet_valider(&c);
    bool pareil = memcmp(&c, &P, sizeof(P)) == 0;
    VERIFIER(lisible && pareil, "le projet sort de ses bornes (image %d)", images);
    if (!pareil)
    {
        const uint8_t *a = (const uint8_t *)&P, *b = (const uint8_t *)&c;
        for (size_t i = 0; i < sizeof(P); i++)
        {
            if (a[i] != b[i])
            {
                size_t pistes = offsetof(projet_t, pistes), accords = offsetof(projet_t, accords);
                size_t batterie = offsetof(projet_t, batterie);
                if (i >= batterie)
                    printf("    octet %zu : %d au lieu de %d (batterie, octet %zu)\n", i, a[i], b[i], i - batterie);
                else if (i >= pistes)
                {
                    size_t r = (i - pistes) % sizeof(piste_t);
                    printf("    octet %zu : %d au lieu de %d (piste %zu, octet %zu de la piste ; patch à %zu)\n", i,
                           a[i], b[i], (i - pistes) / sizeof(piste_t), r, offsetof(piste_t, patch));
                }
                else if (i >= accords)
                    printf("    octet %zu : %d au lieu de %d (accord %zu, octet %zu)\n", i, a[i], b[i],
                           (i - accords) / sizeof(accord_t), (i - accords) % sizeof(accord_t));
                else
                    printf("    octet %zu : %d au lieu de %d (en-tête)\n", i, a[i], b[i]);
                break;
            }
        }
        P = c;      // pour ne pas répéter la même faute
    }
    return lisible && pareil;
}

// Une image : 1/60 s de son, le réseau, les commandes, les deux écrans.
static void image(uint32_t touches, bool stylet, int x, int y)
{
    static int16_t son[2 * 600];
    faux_entrees(touches, stylet, x, y);
    moteur_rendre(son, 546);
    faux_temps(16667);
    reseau_tache();
    ui_tache();
    ui_dessiner(HAUT);
    ui_dessiner(BAS);
    dessin_envoyer();
    images++;
}

static void attendre(int n)
{
    for (int i = 0; i < n; i++)
        image(0, false, 0, 0);
}

static void touche(uint32_t k)
{
    image(k, false, 0, 0);
    image(0, false, 0, 0);
}

static void stylet(int x, int y)
{
    image(0, true, x, y);
    image(0, true, x, y);
    image(0, false, x, y);
}

static bool toucher(int genre, int id)
{
    int x, y;
    if (!ui_essai_centre(genre, id, &x, &y))
    {
        VERIFIER(0, "élément %d/%d absent de l'écran", genre, id);
        return false;
    }
    stylet(x, y);
    return true;
}

// Un élément est-il à l'écran (dans la liste de la dernière image) ?
static bool present(int genre, int id)
{
    int x, y;
    return ui_essai_centre(genre, id, &x, &y);
}

// La vue des sons d'un fût : la première page de ses modèles ; celle de la carte vient après.
#define PAGES_FUT(f) ((batterie_rang(f, nb_modeles_fut(f)) + 7) / 8)
#define MODELES_PAGE ((NB_PREREGLAGES + 7) / 8 - PAGES_FUT(ui_essai_fut()))

// Le fût choisi, sur sa page Son, prend ce modèle, touché dans la vue de ses sons.
static void choisir_modele(int m)
{
    toucher(W_BOUTON, B_SONS);
    for (int n = 0; n < 40 && ui_essai_sons() != MODELES_PAGE + batterie_rang(ui_essai_fut(), m) / 8; n++)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, batterie_rang(ui_essai_fut(), m) % 8);
    toucher(W_BOUTON, B_SONS);
}

static bool accueil_vu;

static void demarrer(void)
{
    synthe_init();
    projet_defaut(&P);
    config_defaut(&C);
    faux_carte(true);
    stockage_vivant = true;     // la vue des sons relit la carte : l'essai y pose des sons en route
    faux_reseau_init();
    seq_init(&P);
    ensemble_init(&P);
    ui_init(&P, &C);
    dessin_init();
    zones_oublier(HAUT);
    zones_oublier(BAS);
    attendre(2);
    if (!accueil_vu)
    {
        // La première fois : le logo à l'écran du haut, l'écran du bas déjà là.
        accueil_vu = true;
        verifier_ecrans();
        capture("accueil");
    }
    attendre(92);           // le logo part au bout d'1,5 s
}

// Les touches du clavier à l'écran (couche des lettres) : rang × 10 + place.
static int touche_de(char c)
{
    static const char *const RANGS[3] = { "azertyuiop", "qsdfghjklm", "?wxcvbn" };
    if (c == ' ')
        return 33;
    for (int r = 0; r < 3; r++)
    {
        const char *p = strchr(RANGS[r], c);
        if (p && c != '?')
            return r * 10 + (int)(p - RANGS[r]);
    }
    return -1;
}

static void taper(const char *texte)
{
    for (int i = 0; i < NOM_MAX; i++)
        toucher(W_TOUCHE, 29);      // effacer ce qui y était
    for (const char *p = texte; *p; p++)
    {
        int id = touche_de(*p);
        if (id >= 0)
            toucher(W_TOUCHE, id);
    }
}

// Scénarios

static void essai_pages(void)
{
    titre("chaque page s'affiche, et se redessine à l'identique");
    demarrer();
    static const char *const NOMS[NB_PAGES] = { "pas", "accords", "son", "reglages" };
    for (int p = 0; p < NB_PAGES; p++)
    {
        toucher(W_ONGLET, p);
        attendre(2);
        VERIFIER(ui_essai_page() == p, "page %d au lieu de %d", ui_essai_page(), p);
        verifier_ecrans();
        capture(NOMS[p]);
    }
    for (int s = 0; s < NB_SECTIONS; s++)
    {
        toucher(W_SECTION, s);
        attendre(2);
        VERIFIER(ui_essai_section() == s, "section %d au lieu de %d", ui_essai_section(), s);
        verifier_ecrans();
        static const char *const SECTIONS[NB_SECTIONS] = { "reglages-lecture", "reglages-pistes", "reglages-midi",
                                                           "reglages-projet", "reglages-ecran",
                                                           "reglages-ensemble" };
        capture(SECTIONS[s]);
    }
    titre("L : l'onglet suivant ; R : l'autre mode, où l'on était");
    touche(KEY_L);
    VERIFIER(ui_essai_page() == PAGE_PAS, "L depuis Réglages : page %d", ui_essai_page());
    touche(KEY_L);
    VERIFIER(ui_essai_page() == PAGE_ACCORDS, "L depuis Pas : page %d", ui_essai_page());
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_LIVE && ui_essai_page() == PAGE_JOUER, "R : mode %d, page %d", ui_essai_mode(),
             ui_essai_page());
    touche(KEY_L);
    VERIFIER(ui_essai_page() == PAGE_SCENES, "L en Live : page %d", ui_essai_page());
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_COMPO && ui_essai_page() == PAGE_ACCORDS, "R encore : mode %d, page %d",
             ui_essai_mode(), ui_essai_page());
    touche(KEY_R);
    VERIFIER(ui_essai_page() == PAGE_SCENES, "Live revient à son onglet (page %d)", ui_essai_page());
    toucher(W_BOUTON, B_MODE);
    VERIFIER(ui_essai_mode() == MODE_COMPO && ui_essai_page() == PAGE_ACCORDS, "R ⇅ : mode %d, page %d",
             ui_essai_mode(), ui_essai_page());
    verifier_ecrans();

    titre("R tenu : l'autre mode le temps de le tenir");
    for (int i = 0; i < 30; i++)
        image(KEY_R, false, 0, 0);
    VERIFIER(ui_essai_mode() == MODE_LIVE, "R tenu : mode %d", ui_essai_mode());
    verifier_ecrans();
    image(0, false, 0, 0);
    VERIFIER(ui_essai_mode() == MODE_COMPO && ui_essai_page() == PAGE_ACCORDS, "R lâché : mode %d, page %d",
             ui_essai_mode(), ui_essai_page());
    // Tenu, l'écran touché : on revient aussi au relâcher.
    image(KEY_R, false, 0, 0);
    int x, y;
    ui_essai_centre(W_ONGLET, 2, &x, &y);
    image(KEY_R, true, x, y);
    image(KEY_R, false, x, y);
    image(0, false, 0, 0);
    VERIFIER(ui_essai_mode() == MODE_COMPO && ui_essai_page() == PAGE_ACCORDS, "R tenu et un onglet touché : mode %d, page %d",
             ui_essai_mode(), ui_essai_page());
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_LIVE && ui_essai_page() == PAGE_GESTES, "l'onglet touché pendant R : page %d",
             ui_essai_page());
    verifier_ecrans();
}

// Le son de la piste choisie, donné sans passer par les touches.
static void donner_prereglage(int piste, const char *nom)
{
    P.pistes[piste].patch = PREREGLAGES[prereglage_nomme(nom)].patch;
    synthe_patch(piste, &P.pistes[piste].patch);
    attendre(2);
}

static void donner_reglage(int piste, int id, int v)
{
    P.pistes[piste].patch.p[id] = (uint8_t)v;
    synthe_param(piste, id, v);
}

static void essai_sous_pages(void)
{
    titre("Son : les sous-pages d'Env, de LFO et de Plus, huit cases chacune, tous les réglages une fois au moins");
    demarrer();
    toucher(W_ONGLET, PAGE_SON);
    toucher(W_PISTE, PISTE_BASSE);
    donner_prereglage(PISTE_BASSE, "Basse acide");
    static const int NB[NB_GROUPES] = { 1, 1, 3, 2, 2 };
    bool vus[NB_PARAMS] = { false };
    for (int g = 0; g < NB_GROUPES; g++)
    {
        toucher(W_GROUPE, g);
        for (int k = 0; k < SOUS_PAGES_MAX; k++)
            VERIFIER(present(W_BOUTON, B_SOUS_PAGE + k) == (NB[g] > 1 && k < NB[g]), "groupe %d : la sous-page %d", g, k);
        for (int k = 0; k < NB[g]; k++)
        {
            if (NB[g] > 1)
                toucher(W_BOUTON, B_SOUS_PAGE + k);
            VERIFIER(ui_essai_groupe() == g && ui_essai_sous_page() == k, "groupe %d, sous-page %d au lieu de %d",
                     ui_essai_groupe(), ui_essai_sous_page(), k);
            int cases = 0;
            for (int id = 0; id < NB_PARAMS; id++)
                if (present(W_CHAMP, F_PARAM + id))
                {
                    vus[id] = true;
                    cases++;
                }
            VERIFIER(cases == 8, "groupe %d, sous-page %d : %d cases", g, k, cases);
            verifier_ecrans();
        }
    }
    for (int id = 0; id < NB_PARAMS; id++)
        VERIFIER(vus[id], "%s (%d) n'est sur aucune page", PARAMS[id].nom, id);

    titre("Son : l'onglet touché de nouveau tourne ses sous-pages, et chacun retient la sienne");
    toucher(W_GROUPE, GROUPE_ENV);
    toucher(W_BOUTON, B_SOUS_PAGE);
    for (int k = 1; k <= 3; k++)
    {
        toucher(W_GROUPE, GROUPE_ENV);
        VERIFIER(ui_essai_sous_page() == k % 3, "Env touché %d fois : sous-page %d", k, ui_essai_sous_page());
    }
    toucher(W_BOUTON, B_SOUS_PAGE + 1);
    toucher(W_GROUPE, GROUPE_OSC);
    toucher(W_GROUPE, GROUPE_OSC);
    VERIFIER(ui_essai_sous_page() == 0 && present(W_CHAMP, F_PARAM + P_FORME1), "Osc touché deux fois");
    toucher(W_GROUPE, GROUPE_ENV);
    VERIFIER(ui_essai_sous_page() == 1 && present(W_CHAMP, F_PARAM + P_FA), "Env a oublié sa sous-page");

    titre("Son : la sixième case d'Osc est ce qui sert à ce son : le sub, la largeur d'un carré, l'indice de FM");
    toucher(W_GROUPE, GROUPE_OSC);
    donner_reglage(PISTE_BASSE, P_MODE, 0);
    attendre(2);
    VERIFIER(present(W_CHAMP, F_PARAM + P_SUB) && !present(W_CHAMP, F_PARAM + P_LARGEUR), "deux scies : pas de sub");
    donner_reglage(PISTE_BASSE, P_FORME2, 1);
    attendre(2);
    VERIFIER(present(W_CHAMP, F_PARAM + P_LARGEUR) && !present(W_CHAMP, F_PARAM + P_SUB), "un carré : pas de largeur");
    donner_reglage(PISTE_BASSE, P_MODE, 2);
    attendre(2);
    VERIFIER(present(W_CHAMP, F_PARAM + P_FM) && !present(W_CHAMP, F_PARAM + P_LARGEUR), "en FM : pas d'indice");
    verifier_ecrans();

    titre("Son : une forme, un filtre passent au suivant d'un toucher, et reviennent au premier");
    donner_prereglage(PISTE_BASSE, "Basse acide");
    toucher(W_GROUPE, GROUPE_FILTRE);
    int f0 = P.pistes[PISTE_BASSE].patch.p[P_FILTRE];
    for (int k = 1; k <= 5; k++)
    {
        toucher(W_CHAMP, F_PARAM + P_FILTRE);
        VERIFIER(P.pistes[PISTE_BASSE].patch.p[P_FILTRE] == (f0 + k) % 5, "filtre touché %d fois : %d", k,
                 P.pistes[PISTE_BASSE].patch.p[P_FILTRE]);
        verifier_ecrans();
    }

    titre("Son : les écrans des sous-pages");
    donner_prereglage(PISTE_BASSE, "Wobble");
    static const struct { int id, v; } REGLES[] =
    {
        { P_AT, 60 }, { P_AC, 100 }, { P_AD, 90 }, { P_AS, 40 }, { P_ENV_FILTRE, 100 }, { P_FD, 80 }, { P_FS, 30 },
        { P_ENV_MOD, 90 }, { P_HD, 60 }, { P_HS, 0 }, { P_LFO_TEMPO, 9 }, { P_LFO2_FORME, 7 }, { P_LFO2_TEMPO, 6 },
        { P_LFO2_VOLUME, 90 }, { P_SATURATION, 60 }, { P_SATUR_SORTE, 2 }, { P_LOFI, 30 }, { P_SUB_SORTE, 1 },
    };
    for (unsigned i = 0; i < sizeof(REGLES) / sizeof(REGLES[0]); i++)
        donner_reglage(PISTE_BASSE, REGLES[i].id, REGLES[i].v);
    static const char *const CAPTURES[NB_GROUPES][3] =
    {
        { "son-regle-osc" }, { "son-regle-filtre" }, { "son-regle-env-volume", "son-regle-env-filtre", "son-regle-env-hauteur" },
        { "son-regle-lfo-1", "son-regle-lfo-2" }, { "son-regle-timbre", "son-regle-voix" },
    };
    for (int g = 0; g < NB_GROUPES; g++)
    {
        toucher(W_GROUPE, g);
        for (int k = 0; k < NB[g]; k++)
        {
            if (NB[g] > 1)
                toucher(W_BOUTON, B_SOUS_PAGE + k);
            image(0, false, 0, 0);
            attendre(2);
            verifier_ecrans();
            capture(CAPTURES[g][k]);
        }
    }
    // Chaque forme de LFO, chaque filtre, à l'écran du haut
    toucher(W_GROUPE, GROUPE_LFO);
    toucher(W_BOUTON, B_SOUS_PAGE);
    for (int f = 0; f <= PARAMS[P_LFO_FORME].max; f++)
    {
        donner_reglage(PISTE_BASSE, P_LFO_FORME, f);
        donner_reglage(PISTE_BASSE, P_LFO_DEPART, f % 3 * 40);
        attendre(2);
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "son-lfo-forme-%d", f);
        capture(nom);
    }
    for (int m = 0; m < 4; m++)
    {
        donner_reglage(PISTE_BASSE, P_MODE, m);
        attendre(2);
        verifier_ecrans();
    }
    donner_reglage(PISTE_BASSE, P_FILTRE, 3);
    attendre(2);
    capture("son-filtre-24");
    donner_reglage(PISTE_BASSE, P_FILTRE, 4);
    attendre(2);
    capture("son-filtre-creux");
    verifier_ecrans();
}

static void essai_groupes(void)
{
    titre("Son : passer d'un groupe à l'autre et revenir");
    demarrer();
    toucher(W_ONGLET, PAGE_SON);
    for (int g = 0; g < NB_GROUPES; g++)
    {
        toucher(W_GROUPE, g);
        VERIFIER(ui_essai_groupe() == g, "groupe %d au lieu de %d", ui_essai_groupe(), g);
        verifier_ecrans();
    }
    toucher(W_GROUPE, 0);
    VERIFIER(ui_essai_groupe() == 0, "retour à Osc : groupe %d", ui_essai_groupe());
    verifier_ecrans();
    capture("son-osc-apres-lfo");

    titre("Son : l'onglet ♪, le piano en grand (deux octaves) et son octave");
    VERIFIER(!present(W_PIANO, 0) && present(W_CHAMP, F_PARAM), "Osc : le piano %d, les réglages %d",
             present(W_PIANO, 0), present(W_CHAMP, F_PARAM));
    toucher(W_GROUPE, GROUPE_PIANO);
    VERIFIER(ui_essai_groupe() == GROUPE_PIANO && present(W_PIANO, 0) && !present(W_CHAMP, F_PARAM)
             && present(W_BOUTON, B_OCT_PLUS), "♪ : groupe %d, piano %d, réglages %d", ui_essai_groupe(),
             present(W_PIANO, 0), present(W_CHAMP, F_PARAM));
    verifier_ecrans();
    int oc = ui_essai_octave_clavier();
    toucher(W_BOUTON, B_OCT_PLUS);
    VERIFIER(ui_essai_octave_clavier() == oc + 1, "octave du piano %d au lieu de %d", ui_essai_octave_clavier(), oc + 1);
    toucher(W_BOUTON, B_OCT_MOINS);
    // Une touche tenue sonne ; glisser passe à la voisine ; lâchée, elle s'éteint
    int px, py;
    ui_essai_centre(W_PIANO, 0, &px, &py);
    image(0, true, 9 + 2 * 17 + 8, 152);
    image(0, true, 9 + 2 * 17 + 8, 152);
    attendre(0);
    VERIFIER(synthe_voix_actives() > 0, "la touche tenue ne sonne pas");
    verifier_ecrans();
    capture("son-piano");
    image(0, true, 9 + 4 * 17 + 8, 152);
    image(0, false, 9 + 4 * 17 + 8, 152);
    attendre(60 * 3);
    VERIFIER(synthe_voix_actives() == 0, "%d voix après avoir lâché le piano", synthe_voix_actives());
    toucher(W_GROUPE, 0);
    VERIFIER(!present(W_PIANO, 0) && present(W_CHAMP, F_PARAM), "Osc, revenu : le piano reste");
    titre("Pas : changer de piste (batterie comprise) et revenir");
    toucher(W_ONGLET, PAGE_PAS);
    for (int t = 0; t <= NB_PISTES; t++)
    {
        toucher(W_PISTE, t);
        VERIFIER(ui_essai_piste() == t, "piste %d au lieu de %d", ui_essai_piste(), t);
        verifier_ecrans();
    }
    toucher(W_PISTE, 0);
    verifier_ecrans();
}

// Le préréglage que joue une piste, tel quel ; −1 sinon.
static int prereglage_de(int piste)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (!memcmp(&P.pistes[piste].patch, &PREREGLAGES[i].patch, sizeof(patch_t)))
            return i;
    return -1;
}

static void essai_prereglages(void)
{
    titre("Son : › fait le tour des préréglages, chacun au synthé tel quel ; ‹ revient");
    demarrer();
    toucher(W_ONGLET, PAGE_SON);
    // La démo retouche ses sons (la piste 0 : une flûte moins forte) : de
    // là, › mène au premier préréglage.
    int t = P.solo ? 0 : ui_essai_piste();
    int avant = prereglage_de(t);
    toucher(W_BOUTON, B_PRE_SUIV);
    int depart = avant < 0 ? 0 : (avant + 1) % NB_PREREGLAGES;
    VERIFIER(prereglage_de(t) == depart, "› depuis %s : préréglage %d au lieu de %d",
             avant < 0 ? "un son retouché" : PREREGLAGES[avant].nom, prereglage_de(t), depart);
    for (int k = 1; k <= NB_PREREGLAGES; k++)
    {
        int attendu = (depart + k) % NB_PREREGLAGES;
        toucher(W_BOUTON, B_PRE_SUIV);
        VERIFIER(prereglage_de(t) == attendu, "› : préréglage %d au lieu de %d (%s)", prereglage_de(t), attendu,
                 PREREGLAGES[attendu].nom);
        VERIFIER(!memcmp(synthe_lire_patch(t), &PREREGLAGES[attendu].patch, sizeof(patch_t)),
                 "%s : le synthé ne le joue pas tel quel", PREREGLAGES[attendu].nom);
        verifier_ecrans();
        // Les noms les plus longs, avec leur famille
        if (!strcmp(PREREGLAGES[attendu].nom, "Piano élec."))
            capture("son-piano-elec");
        else if (!strcmp(PREREGLAGES[attendu].nom, "Cloche vache"))
            capture("son-cloche-vache");
        else if (!strcmp(PREREGLAGES[attendu].nom, "Oiseau"))
            capture("son-oiseau");
    }
    VERIFIER(prereglage_de(t) == depart, "le tour ne revient pas au départ (%d au lieu de %d)", prereglage_de(t),
             depart);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(prereglage_de(t) == (depart + NB_PREREGLAGES - 1) % NB_PREREGLAGES, "‹ : préréglage %d",
             prereglage_de(t));
    verifier_ecrans();
}

static bool toucher_en_tenant(uint32_t touches, int genre, int id);

// Le premier préréglage de chaque famille, dans l'ordre de synthe.c.
static const char *const DEBUTS_FAMILLES[] =
{
    "Pad chaud", "Basse ronde", "Pluck", "Stab quinte", "Lead carré", "Chœur ah", "Verre", "Kick", "Oiseau", "Bourdon",
};
#define NB_DEBUTS ((int)(sizeof(DEBUTS_FAMILLES) / sizeof(DEBUTS_FAMILLES[0])))

static void essai_familles(void)
{
    titre("Son : L tenu + ‹ › saute d'une famille de préréglages à l'autre");
    demarrer();
    toucher(W_ONGLET, PAGE_SON);
    int t = P.solo ? 0 : ui_essai_piste();
    // Les familles, rangées dans l'ordre, la première au début
    for (int f = 0; f < NB_DEBUTS; f++)
    {
        int k = prereglage_nomme(DEBUTS_FAMILLES[f]);
        VERIFIER(!strcmp(PREREGLAGES[k].nom, DEBUTS_FAMILLES[f]), "pas de préréglage « %s »", DEBUTS_FAMILLES[f]);
        VERIFIER(f == 0 ? k == 0 : k > prereglage_nomme(DEBUTS_FAMILLES[f - 1]), "« %s » n'est pas à sa place",
                 DEBUTS_FAMILLES[f]);
    }
    // D'un son retouché (la flûte de la démo), › mène à la première famille.
    VERIFIER(prereglage_de(t) < 0, "la démo joue un préréglage tel quel sur la piste %d", t);
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_BOUTON, B_PRE_SUIV);
    VERIFIER(prereglage_de(t) == 0, "L + › depuis un son retouché : préréglage %d", prereglage_de(t));
    // Puis chaque famille, et le tour revient à la première.
    for (int k = 1; k <= NB_DEBUTS; k++)
    {
        const char *attendu = DEBUTS_FAMILLES[k % NB_DEBUTS];
        toucher_en_tenant(KEY_L, W_BOUTON, B_PRE_SUIV);
        int p = prereglage_de(t);
        VERIFIER(p >= 0 && !strcmp(PREREGLAGES[p].nom, attendu), "L + › : %s au lieu de %s",
                 p >= 0 ? PREREGLAGES[p].nom : "un son retouché", attendu);
        VERIFIER(!memcmp(synthe_lire_patch(t), &PREREGLAGES[p < 0 ? 0 : p].patch, sizeof(patch_t)),
                 "%s : le synthé ne le joue pas tel quel", attendu);
        verifier_ecrans();
        if (!strcmp(attendu, "Lead carré"))
            capture("son-famille-solo");
    }
    // ‹ : la famille d'avant, de la première à la dernière. D'un préréglage
    // au milieu d'une famille aussi (Wobble, chez les basses : la nappe).
    toucher_en_tenant(KEY_L, W_BOUTON, B_PRE_PREC);
    VERIFIER(prereglage_de(t) == prereglage_nomme("Bourdon"), "L + ‹ depuis Pad chaud : préréglage %d",
             prereglage_de(t));
    image(0, false, 0, 0);
    VERIFIER(ui_essai_page() == PAGE_SON, "L relâché après ‹ › a changé de page");
    while (prereglage_de(t) != prereglage_nomme("Wobble"))
        toucher(W_BOUTON, B_PRE_SUIV);
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_BOUTON, B_PRE_PREC);
    VERIFIER(prereglage_de(t) == 0, "L + ‹ depuis Wobble : préréglage %d", prereglage_de(t));
    image(0, false, 0, 0);
    // Sans L, ‹ › vont toujours d'un préréglage au suivant.
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(prereglage_de(t) == 1, "› sans L après un saut : préréglage %d", prereglage_de(t));
    verifier_ecrans();
    // Toutes les pages de la liste, l'une après l'autre
    toucher(W_BOUTON, B_SONS);
    for (int p = 0; p < (NB_PREREGLAGES + 7) / 8; p++)
    {
        VERIFIER(ui_essai_sons() == p, "la page %d de la liste : %d", p, ui_essai_sons());
        verifier_ecrans();
        char nom[40];
        snprintf(nom, sizeof(nom), "sons-page-%02d", p + 1);
        capture(nom);
        toucher(W_BOUTON, B_PRE_SUIV);
    }
    toucher(W_BOUTON, B_SONS);
}

// Un son du Lab sur la fausse carte : « trames » trames mono, 16 bits.
static uint8_t son_octets[SAMPLES_OCTETS_MAX + 4096];
static uint32_t son_n;

static bool son_ecrire(void *ctx, const void *octets, uint32_t n)
{
    (void)ctx;
    memcpy(son_octets + son_n, octets, n);
    son_n += n;
    return true;
}

static void poser_sample(const char *fichier, uint32_t trames)
{
    int16_t *ech = malloc(trames * sizeof(int16_t));
    for (uint32_t i = 0; i < trames; i++)
        ech[i] = (int16_t)((i * 331) % 20000 - 10000);
    fson_sample_t s = { .frequence = FSON_FREQ_HAUTE, .canaux = 1, .nb_zones = 1,
                        .zones = { { .racine = 60, .derniere = 127, .boucle = trames } } };
    fson_son_t f = { .nom = fichier, .patch = &PREREGLAGES[0].patch, .sample = &s, .zones = { ech } };
    son_n = 0;
    VERIFIER(fson_ecrire(&f, son_ecrire, NULL) == FSON_OK, "%s ne s'écrit pas", fichier);
    faux_son(fichier, son_octets, son_n);
    free(ech);
}

// L'Aurora de la planche Tako-Sample : quatre zones (G1 à G4) d'une seconde de
// tête et quatre de boucle, 654 Ko. Le patch que donne le Lab à un sample rendu,
// mais avec des réglages d'oscillateurs qu'il n'y écoute pas.
static patch_t patch_aurora(void)
{
    patch_t p = PREREGLAGES[0].patch;
    p.p[P_COUPURE] = 127;
    p.p[P_RESO] = p.p[P_FA] = p.p[P_FD] = p.p[P_AA] = p.p[P_AD] = p.p[P_LFO_FILTRE] = 0;
    p.p[P_ENV_FILTRE] = 64;
    p.p[P_FS] = p.p[P_AS] = 127;
    p.p[P_DEMITONS] = 36;
    p.p[P_DESACCORD] = 58;
    p.p[P_MIX] = DEPART_BOUCLE;
    return p;
}

static void poser_aurora(const char *nom)
{
    enum { TETE = 16364, BOUCLE = 4 * 16364 };
    fson_sample_t s = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 4 };
    const patch_t p = patch_aurora();
    fson_son_t f = { .nom = nom, .patch = &p, .sample = &s };
    int16_t *ech[4];
    for (int z = 0; z < 4; z++)
    {
        s.zones[z] = (fson_zone_t){ .racine = (uint8_t)(43 + 12 * z), .derniere = (uint8_t)(z == 3 ? 127 : 48 + 12 * z),
                                    .tete = TETE, .boucle = BOUCLE };
        f.zones[z] = ech[z] = malloc((TETE + BOUCLE) * sizeof(int16_t));
        const int periode = 167 >> z;
        for (int i = 0; i < TETE + BOUCLE; i++)
        {
            int haut = i < TETE ? 12000 * (i / 164) / 100 : 11000 + 1500 * abs((i - TETE) % 8182 - 4091) / 4091;
            ech[z][i] = (int16_t)(haut * (2 * (i % periode) - periode) / periode);
        }
    }
    son_n = 0;
    VERIFIER(fson_ecrire(&f, son_ecrire, NULL) == FSON_OK, "%s ne s'écrit pas", nom);
    char fichier[FICHIER_MAX];
    projet_fichier_de(nom, fichier);
    faux_son(fichier, son_octets, son_n);
    for (int z = 0; z < 4; z++)
        free(ech[z]);
}

// Un .son de plus sur la fausse carte, écrit comme par le Lab : un patch, ou
// (patch NULL) un sample d'une zone.
typedef struct
{
    uint8_t o[1024];
    uint32_t n;
} son_ecrit_t;

static bool ecrire_son(void *ctx, const void *octets, uint32_t n)
{
    son_ecrit_t *s = ctx;
    if (s->n + n > sizeof(s->o))
        return false;
    memcpy(s->o + s->n, octets, n);
    s->n += n;
    return true;
}

static void poser_son(const char *nom, const patch_t *patch)
{
    static const int16_t trames[100];
    static const fson_sample_t sample = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1,
                                          .zones = { { .racine = 60, .derniere = 127, .tete = 100 } } };
    fson_son_t x = { .nom = nom, .patch = patch ? patch : &PREREGLAGES[0].patch, .sample = patch ? NULL : &sample,
                     .zones = { trames } };
    son_ecrit_t s = { .n = 0 };
    VERIFIER(fson_ecrire(&x, ecrire_son, &s) == FSON_OK, "« %s » ne s'écrit pas", nom);
    char fichier[FICHIER_MAX];
    projet_fichier_de(nom, fichier);
    faux_son(fichier, s.o, s.n);
}

// Les sons du Lab de la planche Tako-Sounds : deux samples, deux patchs. Le
// second est un préréglage enregistré tel quel dans le Lab.
static patch_t brume_large;

static void sons_du_lab(void)
{
    brume_large = PREREGLAGES[prereglage_nomme("Brume")].patch;
    brume_large.p[P_COUPURE] ^= 5;
    brume_large.p[P_VOLUME] = 71;
    poser_son("Verre doux", &PREREGLAGES[prereglage_nomme("Verre")].patch);
    poser_son("Aurora", NULL);
    poser_son("Nuit blanche", NULL);
    poser_son("Brume large", &brume_large);
}

// Les sons que montre la vue, à sa page : ceux-là, et rien après.
static void verifier_vue_sons(int page, const char *ou)
{
    VERIFIER(ui_essai_sons() == page, "%s : vue des sons à la page %d au lieu de %d", ou, ui_essai_sons(), page);
    VERIFIER(!present(W_GROUPE, 0) && !present(W_CHAMP, F_PARAM), "%s : les réglages restent sous la vue", ou);
    for (int i = 0; i < 8; i++)
        VERIFIER(present(W_PREREGLAGE, i) == (page * 8 + i < NB_PREREGLAGES), "%s : la place %d %s", ou, i,
                 present(W_PREREGLAGE, i) ? "montre un son de trop" : "est vide");
}

static void essai_vue_sons(void)
{
    titre("Son : le nom ouvre la vue des sons, huit par page ; un son touché est donné et s'entend");
    demarrer();
    toucher(W_ONGLET, PAGE_SON);
    int t = P.solo ? 0 : ui_essai_piste();
    const int nb_pages = (NB_PREREGLAGES + 7) / 8 + 1;      // et celle de la carte
    // Le son de la démo, retouché : la vue s'ouvre à la première page.
    VERIFIER(prereglage_de(t) < 0 && ui_essai_sons() < 0, "au départ : préréglage %d, vue %d", prereglage_de(t),
             ui_essai_sons());
    toucher(W_BOUTON, B_SONS);
    verifier_vue_sons(0, "ouverte");
    verifier_ecrans();
    capture("son-vue-sons");
    // Touché une première fois (la pré-écoute), puis tenu : il est celui de la
    // piste et sonne ; lâché, il s'éteint.
    int x, y;
    toucher(W_PREREGLAGE, 3);
    ui_essai_centre(W_PREREGLAGE, 3, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    attendre(0);
    VERIFIER(prereglage_de(t) == 3 && synthe_voix_actives() > 0, "%s tenu : préréglage %d, %d voix",
             PREREGLAGES[3].nom, prereglage_de(t), synthe_voix_actives());
    VERIFIER(!memcmp(synthe_lire_patch(t), &PREREGLAGES[3].patch, sizeof(patch_t)), "%s : le synthé ne le joue pas",
             PREREGLAGES[3].nom);
    verifier_ecrans();
    capture("son-vue-sons-tenu");
    image(0, false, x, y);
    attendre(60 * 4);
    VERIFIER(synthe_voix_actives() == 0, "%d voix après avoir lâché %s", synthe_voix_actives(), PREREGLAGES[3].nom);
    verifier_ecrans();
    // ‹ › tournent les pages, de la première à la dernière et retour.
    toucher(W_BOUTON, B_PRE_PREC);
    verifier_vue_sons(nb_pages - 1, "‹ depuis la première page");
    verifier_ecrans();
    capture("son-vue-carte-vide");
    toucher(W_BOUTON, B_PRE_PREC);
    verifier_vue_sons(nb_pages - 2, "‹ deux fois");
    verifier_ecrans();
    capture("son-vue-sons-fin");
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(prereglage_de(t) == 3, "tourner les pages a changé le son (%d)", prereglage_de(t));
    toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_BOUTON, B_PRE_SUIV);
    verifier_vue_sons(2, "› deux fois");
    verifier_ecrans();
    capture("son-vue-sons-familles");
    toucher(W_PREREGLAGE, 5);
    toucher(W_PREREGLAGE, 5);
    VERIFIER(prereglage_de(t) == 21, "la place 5 de la page 3 : préréglage %d au lieu de %s", prereglage_de(t),
             PREREGLAGES[21].nom);
    // Le nom la referme ; rouverte, elle est à la page du son.
    toucher(W_BOUTON, B_SONS);
    VERIFIER(ui_essai_sons() < 0 && present(W_GROUPE, 0), "le nom ne referme pas la vue (%d)", ui_essai_sons());
    verifier_ecrans();
    toucher(W_BOUTON, B_SONS);
    verifier_vue_sons(21 / 8, "rouverte");
    // Une autre piste : la page de son son (la basse joue une basse).
    toucher(W_PISTE, PISTE_BASSE);
    int pb = prereglage_de(P.solo ? 0 : PISTE_BASSE);
    if (!P.solo && pb >= 0)
        verifier_vue_sons(pb / 8, "la basse choisie");
    verifier_ecrans();
    // La batterie n'a pas de préréglage : sa page Son, puis la vue revient.
    toucher(W_PISTE, PISTE_BATTERIE);
    VERIFIER(present(W_FUT, 0) && !present(W_PREREGLAGE, 0), "la batterie : fûts %d, sons %d", present(W_FUT, 0),
             present(W_PREREGLAGE, 0));
    verifier_ecrans();
    toucher(W_PISTE, t);
    VERIFIER(present(W_PREREGLAGE, 0), "la vue ne revient pas après la batterie");
    // La croix et A : du nom, ↓ va aux sons ; A donne celui choisi, sans
    // changer de page.
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_SONS);
    int page = ui_essai_sons(), avant = prereglage_de(t);
    touche(KEY_DOWN);
    touche(KEY_A);
    VERIFIER(ui_essai_sons() == page && prereglage_de(t) != avant && prereglage_de(t) >= page * 8
             && prereglage_de(t) < page * 8 + 8, "↓ puis A : vue %d, préréglage %d", ui_essai_sons(), prereglage_de(t));
    // B la referme, une autre page aussi.
    touche(KEY_B);
    VERIFIER(ui_essai_sons() < 0 && present(W_GROUPE, 0), "B ne referme pas la vue");
    toucher(W_BOUTON, B_SONS);
    toucher(W_ONGLET, PAGE_PAS);
    toucher(W_ONGLET, PAGE_SON);
    VERIFIER(ui_essai_sons() < 0, "la vue reste ouverte après une autre page");
    verifier_ecrans();
}

static void essai_carte_des_sons(void)
{
    titre("Son : la famille Carte, les sons faits dans le Lab ; un patch ou un sample touché est donné et s'entend");
    demarrer();
    const int page = (NB_PREREGLAGES + 7) / 8;
    toucher(W_ONGLET, PAGE_SON);
    int t = P.solo ? 0 : ui_essai_piste();
    sons_du_lab();
    // Ouvrir la vue relit la carte.
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(ui_essai_sons() == page, "‹ depuis la première page : %d au lieu de %d", ui_essai_sons(), page);
    for (int i = 0; i < 8; i++)
        VERIFIER(present(W_PREREGLAGE, i) == (i < 4), "la place %d de la carte", i);
    verifier_ecrans();
    capture("son-carte");
    // Un sample : la piste le nomme et le joue (essai_page_sample).
    int x, y;
    toucher(W_PREREGLAGE, 0);
    toucher(W_PREREGLAGE, 0);
    VERIFIER(!strcmp(P.samples[t], "aurora") && samples_etat(t) == SAMPLE_PRET && !strcmp(ui_essai_nom_son(t), "Aurora"),
             "un sample touché : « %s », état %d, « %s »", P.samples[t], samples_etat(t), ui_essai_nom_son(t));
    verifier_ecrans();
    capture("son-carte-choisi");
    // Un patch, qui l'ôte : écouté, puis tenu, il est celui de la piste et sonne ;
    // lâché, il s'éteint.
    toucher(W_PREREGLAGE, 1);
    ui_essai_centre(W_PREREGLAGE, 1, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    attendre(0);
    VERIFIER(!P.samples[t][0] && !memcmp(&P.pistes[t].patch, &brume_large, sizeof(patch_t)) && synthe_voix_actives() > 0,
             "Brume large tenue : %d voix, coupure %d", synthe_voix_actives(), P.pistes[t].patch.p[P_COUPURE]);
    VERIFIER(!memcmp(synthe_lire_patch(t), &brume_large, sizeof(patch_t)), "Brume large : le synthé ne la joue pas");
    verifier_ecrans();
    capture("son-carte-tenu");
    image(0, false, x, y);
    attendre(60 * 6);
    VERIFIER(synthe_voix_actives() == 0, "%d voix après avoir lâché Brume large", synthe_voix_actives());
    // La vue refermée : un son comme un autre, avec son nom. Un réglage le
    // retouche ; revenu, la vue s'ouvre à sa page.
    toucher(W_BOUTON, B_SONS);
    verifier_ecrans();
    capture("son-carte-patch");
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Brume large"), "la piste joue « %s »", ui_essai_nom_son(t));
    P.pistes[t].patch.p[P_VOLUME] ^= 3;
    attendre(1);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Brume large"), "le volume seul changé : « %s »", ui_essai_nom_son(t));
    P.pistes[t].patch.p[P_COUPURE] ^= 9;
    attendre(1);
    VERIFIER(!ui_essai_nom_son(t)[0], "retouché, il s'appelle encore « %s »", ui_essai_nom_son(t));
    verifier_ecrans();
    P.pistes[t].patch = brume_large;
    attendre(1);
    toucher(W_BOUTON, B_SONS);
    VERIFIER(ui_essai_sons() == page, "la vue rouverte à la page %d", ui_essai_sons());
    // La croix et A : ↓ du nom va au premier (un sample), → au second, que A
    // donne ; B referme.
    P.pistes[t].patch = PREREGLAGES[0].patch;
    touche(KEY_DOWN);
    touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Aurora"), "↓ depuis le nom, puis A : « %s »", ui_essai_nom_son(t));
    touche(KEY_RIGHT);      // son étoile,
    touche(KEY_RIGHT);      // son ⋯,
    touche(KEY_RIGHT);      // le son d'à côté
    touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Brume large"), "→ puis A : « %s »", ui_essai_nom_son(t));
    touche(KEY_B);
    VERIFIER(ui_essai_sons() < 0, "B ne referme pas la vue");

    titre("Son : ‹ › passent par la carte, samples compris, sans tourner sur un son en double");
    const int verre = prereglage_nomme("Verre");
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Nuit blanche") && samples_etat(t) == SAMPLE_PRET,
             "› depuis Brume large : « %s »", ui_essai_nom_son(t));
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Verre doux") && prereglage_de(t) == verre && !P.samples[t][0],
             "› depuis Nuit blanche : « %s »", ui_essai_nom_son(t));
    verifier_ecrans();
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(prereglage_de(t) == 0, "› depuis le dernier de la carte : préréglage %d", prereglage_de(t));
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Verre doux"), "‹ depuis Pad chaud : « %s »", ui_essai_nom_son(t));
    toucher(W_BOUTON, B_PRE_PREC);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Brume large"), "‹ encore, deux fois : « %s »", ui_essai_nom_son(t));
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Aurora"), "‹ depuis Brume large : « %s »", ui_essai_nom_son(t));
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(prereglage_de(t) == NB_PREREGLAGES - 1 && !P.samples[t][0], "‹ depuis le premier de la carte : préréglage %d", prereglage_de(t));
    // L tenu : la carte est la dernière famille.
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_BOUTON, B_PRE_SUIV);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Aurora"), "L + › depuis les bruitages : « %s »", ui_essai_nom_son(t));
    toucher_en_tenant(KEY_L, W_BOUTON, B_PRE_SUIV);
    VERIFIER(prereglage_de(t) == 0, "L + › depuis la carte : préréglage %d", prereglage_de(t));
    image(0, false, 0, 0);

    titre("Son : la carte lue au démarrage, deux pages, un nom long, puis plus de carte");
    P.pistes[t].patch = brume_large;
    static const char *const NOMS[] = { "Zeste", "Zinc", "Zone", "Zoom", "Zut", "Mimosa large de l'été" };
    for (int i = 0; i < 6; i++)
    {
        patch_t q = PREREGLAGES[i].patch;
        q.p[P_COUPURE] ^= 3;
        poser_son(NOMS[i], i == 5 ? &q : NULL);
    }
    ui_init(&P, &C);
    zones_oublier(HAUT);
    zones_oublier(BAS);
    attendre(94);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Brume large"), "au démarrage, la piste joue « %s »", ui_essai_nom_son(t));
    toucher(W_ONGLET, PAGE_SON);
    toucher(W_BOUTON, B_SONS);
    VERIFIER(ui_essai_sons() == page, "ouverte à la page %d", ui_essai_sons());
    for (int i = 0; i < 8; i++)
        VERIFIER(present(W_PREREGLAGE, i), "la place %d de la carte est vide", i);
    toucher(W_PREREGLAGE, 2);
    toucher(W_PREREGLAGE, 2);
    VERIFIER(!strcmp(ui_essai_nom_son(t), NOMS[5]), "le nom long : « %s »", ui_essai_nom_son(t));
    verifier_ecrans();
    capture("son-carte-pleine");
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(ui_essai_sons() == page + 1 && present(W_PREREGLAGE, 1) && !present(W_PREREGLAGE, 2),
             "la seconde page de la carte : %d", ui_essai_sons());
    verifier_ecrans();
    // Une autre piste : la page suit son son, ou reste ; les textes aussi.
    toucher(W_PISTE, t == PISTE_BASSE ? PISTE_ARPEGE : PISTE_BASSE);
    verifier_ecrans();
    toucher(W_PISTE, t);
    toucher(W_BOUTON, B_SONS);
    verifier_ecrans();
    capture("son-carte-nom-long");
    // Sur la DS et la 3DS, ouvrir la vue ne relit pas la carte (chaque fichier
    // ouvert ferait décrocher le son) : la liste reste celle du démarrage.
    stockage_vivant = false;
    faux_carte(true);
    P.pistes[t].patch = brume_large;
    toucher(W_BOUTON, B_SONS);
    VERIFIER(present(W_PREREGLAGE, 7) && !strcmp(ui_essai_nom_son(t), "Brume large"),
             "la carte relue à l'ouverture sur la DS : « %s »", ui_essai_nom_son(t));
    verifier_ecrans();
    toucher(W_BOUTON, B_SONS);
    stockage_vivant = true;
    // En Live, le pad de la piste dit son nom.
    P.pistes[t].patch = brume_large;
    touche(KEY_R);
    verifier_ecrans();
    capture("live-jouer-carte");
    touche(KEY_R);
    faux_carte(false);
    toucher(W_BOUTON, B_SONS);
    VERIFIER(!ui_essai_nom_son(t)[0] && ui_essai_sons() == 0, "sans carte : « %s », page %d", ui_essai_nom_son(t),
             ui_essai_sons());
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(ui_essai_sons() == page && !present(W_PREREGLAGE, 0), "sans carte : page %d", ui_essai_sons());
    verifier_ecrans();
    capture("son-carte-absente");
    faux_carte(true);
}

static void essai_pas(void)
{
    titre("Pas : allumer et éteindre un pas au stylet");
    demarrer();
    bool avant = P.pistes[0].pas[1].on;
    toucher(W_PAS, 1);
    VERIFIER(P.pistes[0].pas[1].on != avant, "le pas 2 n'a pas changé");
    toucher(W_PAS, 1);
    VERIFIER(P.pistes[0].pas[1].on == avant, "le pas 2 n'est pas revenu");
    verifier_ecrans();

    titre("Pas : A tenu + droite monte la vélocité");
    toucher(W_PAS, 0);
    toucher(W_CHAMP, F_PAS_VEL);
    int v = P.pistes[0].pas[0].vel;
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_RIGHT, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.pistes[0].pas[0].vel == v + 1, "vélocité %d au lieu de %d", P.pistes[0].pas[0].vel, v + 1);
    verifier_ecrans();

    titre("Pas : la croix parcourt les éléments sans sortir de la page");
    for (int i = 0; i < 40; i++)
        touche(i % 4 == 0 ? KEY_RIGHT : (i % 4 == 1 ? KEY_DOWN : (i % 4 == 2 ? KEY_LEFT : KEY_UP)));
    VERIFIER(ui_essai_page() == PAGE_PAS, "la croix a changé de page");
    verifier_ecrans();

    titre("Pas : un seul panneau, celui du pas ; le segment Piste montre la piste et Effacer");
    VERIFIER(present(W_CHAMP, F_PAS_VEL) && present(W_PAGE, 0) && present(W_PAGE, 1) && !present(W_PAGE, 2)
             && !present(W_CHAMP, F_LONGUEUR) && !present(W_BOUTON, B_EFFACER),
             "le segment Pas : vélocité %d, pages %d %d, « + » seul %d, longueur %d, Effacer %d",
             present(W_CHAMP, F_PAS_VEL), present(W_PAGE, 0), present(W_PAGE, 1), !present(W_PAGE, 2),
             present(W_CHAMP, F_LONGUEUR), present(W_BOUTON, B_EFFACER));
    toucher(W_PISTE, PISTE_ARPEGE);
    toucher(W_PAS, 4);
    toucher(W_PAS, 4);
    toucher(W_BOUTON, B_ONGLET_PISTE);
    VERIFIER(present(W_CHAMP, F_LONGUEUR) && present(W_CHAMP, F_MODE) && present(W_CHAMP, F_ETENDUE)
             && present(W_BOUTON, B_EFFACER) && !present(W_CHAMP, F_PAS_VEL) && !present(W_PAGE, 0),
             "le segment Piste : longueur %d, sens %d, étendue %d, Effacer %d", present(W_CHAMP, F_LONGUEUR),
             present(W_CHAMP, F_MODE), present(W_CHAMP, F_ETENDUE), present(W_BOUTON, B_EFFACER));
    verifier_ecrans();
    capture("pas-piste");
    // A tenu + haut sur l'octave : elle monte, l'onglet reste
    int oct = P.pistes[PISTE_ARPEGE].octave;
    toucher(W_CHAMP, F_OCTAVE);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_RIGHT, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.pistes[PISTE_ARPEGE].octave == oct + 1 && present(W_CHAMP, F_OCTAVE), "octave de l'arpège %d au lieu de %d",
             P.pistes[PISTE_ARPEGE].octave, oct + 1);
    // Effacer : appuyer deux fois ; les pas de l'arpège seulement
    static projet_t garde;
    garde = P;
    toucher(W_BOUTON, B_EFFACER);
    VERIFIER(P.pistes[PISTE_ARPEGE].pas[0].on, "effacé sans confirmer");
    toucher(W_BOUTON, B_EFFACER);
    bool vides = true;
    for (int i = 0; i < PAS_MAX; i++)
        vides = vides && !P.pistes[PISTE_ARPEGE].pas[i].on;
    VERIFIER(vides && !memcmp(&P.pistes[PISTE_MELODIE], &garde.pistes[PISTE_MELODIE], sizeof(piste_t)),
             "Effacer : arpège vide %d, mélodie intacte %d", vides,
             !memcmp(&P.pistes[PISTE_MELODIE], &garde.pistes[PISTE_MELODIE], sizeof(piste_t)));
    // Une autre piste garde l'onglet ; Pas le rend
    toucher(W_PISTE, PISTE_BASSE);
    VERIFIER(present(W_CHAMP, F_CANAL) && present(W_CHAMP, F_SORTIE), "la basse : canal et sortie sous Piste");
    toucher(W_BOUTON, B_ONGLET_PAS);
    VERIFIER(present(W_CHAMP, F_PAS_VAL) && present(W_PAGE, 0) && !present(W_BOUTON, B_EFFACER),
             "revenu au segment Pas");
    verifier_ecrans();

    titre("Pas : la mélodie, deux pages ; écrire la première pendant que la seconde joue");
    // La mélodie de la démo a quatre mesures : ramenée à la première, les
    // pas d'après éteints.
    P.pistes[PISTE_MELODIE].longueur = NB_PAS;
    for (int i = NB_PAS; i < PAS_MAX; i++)
        P.pistes[PISTE_MELODIE].pas[i].on = 0;
    toucher(W_PISTE, PISTE_MELODIE);
    toucher(W_PAGE, 1);
    VERIFIER(P.pistes[PISTE_MELODIE].longueur == 32 && ui_essai_pas() / NB_PAS == 1, "mélodie : %d pas, page %d",
             P.pistes[PISTE_MELODIE].longueur, ui_essai_pas() / NB_PAS + 1);
    toucher(W_PAGE, 0);
    toucher(W_PAS, 3);
    toucher(W_PAS, 3);
    toucher(W_CHAMP, F_PAS_VAL);
    touche(KEY_START);
    bool vue = false;
    for (int k = 0; k < 400 && !vue; k++)
    {
        vue = seq_pas(PISTE_MELODIE) >= NB_PAS;
        image(0, false, 0, 0);
    }
    attendre(20);
    VERIFIER(vue && ui_essai_pas() == 3 && !ui_essai_suivre(), "la page 2 joue, la 1 reste : pas %d, suivre %d",
             ui_essai_pas() + 1, ui_essai_suivre());
    verifier_ecrans();
    capture("pas-melodie");
    touche(KEY_START);
}

// Un fût qui sonne encore.
static bool batterie_entendue(void)
{
    bool b = false;
    for (int f = 0; f < NB_FUTS; f++)
        b |= synthe_frappe_en_cours(f);
    return b;
}

static void essai_batterie(void)
{
    titre("Batterie : choisir la piste et un fût, allumer un pas");
    demarrer();
    toucher(W_PISTE, PISTE_BATTERIE);
    VERIFIER(ui_essai_piste() == PISTE_BATTERIE, "piste %d au lieu de la batterie", ui_essai_piste());
    verifier_ecrans();
    toucher(W_FUT, FUT_CAISSE);
    VERIFIER(ui_essai_fut() == FUT_CAISSE, "fût %d au lieu de la caisse", ui_essai_fut());
    VERIFIER(!batterie_entendue(), "page Pas : le segment de la caisse se fait entendre");
    static projet_t avant;
    avant = P;
    toucher(W_PAS, 2);
    VERIFIER(P.batterie.pas[FUT_CAISSE][2].on != avant.batterie.pas[FUT_CAISSE][2].on,
             "le pas 3 de la caisse n'a pas changé");
    VERIFIER(!batterie_entendue(), "page Pas : un pas touché de la caisse se fait entendre");
    VERIFIER(!memcmp(P.pistes, avant.pistes, sizeof(P.pistes))
             && !memcmp(P.batterie.pas[FUT_KICK], avant.batterie.pas[FUT_KICK], sizeof(P.batterie.pas[0]))
             && !memcmp(P.batterie.pas[FUT_CHARLEY], avant.batterie.pas[FUT_CHARLEY], sizeof(P.batterie.pas[0])),
             "un pas d'une autre piste ou d'un autre fût a changé");
    toucher(W_PAS, 2);
    VERIFIER(P.batterie.pas[FUT_CAISSE][2].on == avant.batterie.pas[FUT_CAISSE][2].on,
             "le pas 3 de la caisse n'est pas revenu");
    VERIFIER(!batterie_entendue(), "page Pas : un pas touché de la caisse se fait entendre");
    toucher(W_PAS, 4);
    toucher(W_PAS, 4);
    verifier_ecrans();
    capture("batterie-pas");

    titre("Batterie : un fût à la fois, choisi par son segment ; ses pas, ceux du bas");
    toucher(W_FUT, FUT_CHARLEY);
    VERIFIER(ui_essai_fut() == FUT_CHARLEY && P.batterie.muets == 0, "le charley : fût %d, coupés %d", ui_essai_fut(),
             P.batterie.muets);
    VERIFIER(!batterie_entendue(), "page Pas : le segment du charley se fait entendre");
    toucher(W_PAS, 5);
    VERIFIER(ui_essai_fut() == FUT_CHARLEY && ui_essai_pas() == 5
             && P.batterie.pas[FUT_CHARLEY][5].on != avant.batterie.pas[FUT_CHARLEY][5].on
             && P.batterie.pas[FUT_CAISSE][5].on == avant.batterie.pas[FUT_CAISSE][5].on,
             "pas 6 du charley : fût %d, pas %d", ui_essai_fut(), ui_essai_pas());
    verifier_ecrans();
    // A tenu + gauche : la vélocité du pas, dans sa rangée
    int vel = P.batterie.pas[FUT_CHARLEY][5].vel;
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_LEFT, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.batterie.pas[FUT_CHARLEY][5].vel == vel - 10, "vélocité %d au lieu de %d",
             P.batterie.pas[FUT_CHARLEY][5].vel, vel - 10);
    VERIFIER(!batterie_entendue(), "page Pas : un pas allumé ou réglé du charley se fait entendre");
    verifier_ecrans();
    capture("batterie-pas-charley");
    toucher(W_PAS, 5);
    P.batterie.pas[FUT_CHARLEY][5].vel = (uint8_t)vel;
    VERIFIER(!memcmp(P.batterie.pas, avant.batterie.pas, sizeof(P.batterie.pas)), "les pas ne sont pas revenus");
    toucher(W_FUT, FUT_CAISSE);
    VERIFIER(ui_essai_fut() == FUT_CAISSE && P.batterie.muets == 0, "l'étiquette ne choisit pas la caisse");

    titre("Batterie : la corbeille efface les pas du fût choisi, pas des autres");
    toucher(W_FUT, FUT_CHARLEY);
    static projet_t garde;
    garde = P;
    toucher(W_BOUTON, B_EFFACER);
    toucher(W_BOUTON, B_EFFACER);
    bool vides = true;
    for (int i = 0; i < PAS_MAX; i++)
        vides = vides && !P.batterie.pas[FUT_CHARLEY][i].on;
    VERIFIER(vides && !memcmp(P.batterie.pas[FUT_KICK], garde.batterie.pas[FUT_KICK], sizeof(P.batterie.pas[0]))
             && !memcmp(P.batterie.pas[FUT_CAISSE], garde.batterie.pas[FUT_CAISSE], sizeof(P.batterie.pas[0])),
             "le charley effacé %d, le kick et la caisse intacts", vides);
    memcpy(P.batterie.pas, garde.batterie.pas, sizeof(P.batterie.pas));
    toucher(W_FUT, FUT_CAISSE);
    VERIFIER(ui_essai_fut() == FUT_CAISSE && P.batterie.muets == 0, "le segment ne choisit pas la caisse");

    titre("Batterie : les frappes d'un pas, d'une à trois, par leur champ ; dessinées en autant de barres");
    {
        toucher(W_FUT, FUT_KICK);
        toucher(W_PAS, 0);
        toucher(W_PAS, 0);
        pas_t *s = &P.batterie.pas[FUT_KICK][0];
        VERIFIER(ui_essai_fut() == FUT_KICK && ui_essai_pas() == 0 && s->on && s->duree == 1
                 && present(W_CHAMP, F_PAS_VEL) && present(W_CHAMP, F_PAS_PROB) && present(W_CHAMP, F_PAS_DUREE)
                 && present(W_CHAMP, F_LONGUEUR), "le pas 1 du kick : fût %d, pas %d, allumé %d, %d frappe(s)",
                 ui_essai_fut(), ui_essai_pas(), s->on, s->duree);
        // Trois valeurs : le champ est en segments, son milieu touché donne deux frappes.
        toucher(W_CHAMP, F_PAS_DUREE);
        VERIFIER(s->duree == 2, "le milieu du champ : %d frappes au lieu de 2", s->duree);
        // A tenu + haut : une de plus, jusqu'à trois ; bas : une de moins, jamais zéro.
        int vues[5];
        for (int k = 0; k < 5; k++)
        {
            image(KEY_A, false, 0, 0);
            image(KEY_A | (k < 2 ? KEY_UP : KEY_DOWN), false, 0, 0);
            image(KEY_A, false, 0, 0);
            image(0, false, 0, 0);
            vues[k] = s->duree;
            if (k == 0)
            {
                // Trois frappes au pas 1, deux au pas 5 : les barres des deux écrans
                P.batterie.pas[FUT_KICK][4].duree = 2;
                attendre(2);
                VERIFIER(!batterie_entendue(), "page Pas : régler les frappes se fait entendre");
                verifier_ecrans();
                capture("batterie-frappes");
            }
        }
        VERIFIER(vues[0] == 3 && vues[1] == 3 && vues[2] == 2 && vues[3] == 1 && vues[4] == 1,
                 "frappes %d, %d, %d, %d, %d au lieu de 3, 3, 2, 1, 1", vues[0], vues[1], vues[2], vues[3], vues[4]);
        // Une piste du synthé garde sa durée en pas, jusqu'à 16.
        VERIFIER(P.pistes[PISTE_MELODIE].pas[0].duree >= 1, "la durée d'un pas de la mélodie");
        memcpy(P.batterie.pas, garde.batterie.pas, sizeof(P.batterie.pas));
        toucher(W_FUT, FUT_CAISSE);
        VERIFIER(ui_essai_fut() == FUT_CAISSE && P.batterie.muets == 0, "le segment ne choisit plus la caisse");
        verifier_ecrans();
    }

    titre("Batterie : toucher le fût déjà choisi le coupe, puis le rétablit");
    toucher(W_FUT, FUT_CAISSE);
    VERIFIER(P.batterie.muets == 1 << FUT_CAISSE && ui_essai_fut() == FUT_CAISSE, "fûts coupés : %d",
             P.batterie.muets);
    verifier_ecrans();
    capture("batterie-coupee");
    toucher(W_FUT, FUT_CAISSE);
    VERIFIER(P.batterie.muets == 0, "la caisse n'est pas rétablie (%d)", P.batterie.muets);
    VERIFIER(!batterie_entendue(), "page Pas : la caisse rétablie se fait entendre");
    verifier_ecrans();

    titre("Batterie : la page Pas se tait quand on l'écrit, Y fait entendre le fût choisi");
    touche(KEY_Y);
    VERIFIER(synthe_frappe_en_cours(FUT_CAISSE) && !synthe_frappe_en_cours(FUT_KICK),
             "Y ne fait pas entendre la caisse seule");

    titre("Batterie, page Son : un fût à la fois ; ses sons d'un toucher, recalculés");
    toucher(W_ONGLET, PAGE_SON);
    toucher(W_FUT, FUT_KICK);
    VERIFIER(ui_essai_fut() == FUT_KICK && present(W_CHAMP, F_F_VOLUME + FUT_KICK)
             && !present(W_CHAMP, F_F_VOLUME + FUT_CAISSE) && present(W_BOUTON, B_COUPER_FUT + FUT_KICK)
             && !present(W_BOUTON, B_COUPER_FUT + FUT_CAISSE) && present(W_CHAMP, F_SON + SON_TIMBRE),
             "le kick choisi : fût %d, ses réglages seuls", ui_essai_fut());
    toucher(W_FUT, FUT_CAISSE);
    int na, nb;
    synthe_son_batterie(FUT_CAISSE, &na);
    toucher(W_BOUTON, B_PRE_SUIV);
    synthe_son_batterie(FUT_CAISSE, &nb);
    VERIFIER(P.batterie.modele[FUT_CAISSE] == 1 && nb != na && ui_essai_fut() == FUT_CAISSE
             && synthe_frappe_en_cours(FUT_CAISSE), "son de la caisse %d, %d puis %d trames, fût %d",
             P.batterie.modele[FUT_CAISSE], na, nb, ui_essai_fut());
    verifier_ecrans();
    capture("batterie-clap");
    // Le dernier son de la caisse, puis › : on revient au premier ; ‹ : au dernier.
    const int dernier = nb_modeles_fut(FUT_CAISSE) - 1;
    choisir_modele(dernier);
    VERIFIER(P.batterie.modele[FUT_CAISSE] == dernier && !strcmp(NOMS_MODELES[FUT_CAISSE][dernier], "Goutte"),
             "le dernier son de la caisse : %d", P.batterie.modele[FUT_CAISSE]);
    verifier_ecrans();
    capture("batterie-dernier");
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(P.batterie.modele[FUT_CAISSE] == 0, "› du dernier son : %d", P.batterie.modele[FUT_CAISSE]);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(P.batterie.modele[FUT_CAISSE] == dernier, "‹ du premier son : %d", P.batterie.modele[FUT_CAISSE]);
    // L tenu : la famille d'à côté, à son premier son.
    for (int f = 0, m = 0; f < 7; f++)
    {
        const int d = batterie_famille_voisine(FUT_CAISSE, f ? m : dernier, 1);
        int x, y;
        ui_essai_centre(W_BOUTON, B_PRE_SUIV, &x, &y);
        image(KEY_L, false, 0, 0);
        image(KEY_L, true, x, y);
        image(KEY_L, false, x, y);
        image(0, false, 0, 0);
        VERIFIER(P.batterie.modele[FUT_CAISSE] == d, "L et ›, famille %d : son %d au lieu de %d", f, P.batterie.modele[FUT_CAISSE], d);
        m = d;
    }
    choisir_modele(0);
    VERIFIER(P.batterie.modele[FUT_CAISSE] == 0 && P.batterie.modele[FUT_KICK] == 0
             && P.batterie.modele[FUT_CHARLEY] == 0, "les sons des fûts : %d %d %d", P.batterie.modele[0],
             P.batterie.modele[1], P.batterie.modele[2]);
    // Le son déjà choisi, retouché : il se fait entendre, rien ne change.
    attendre(60);
    toucher(W_BOUTON, B_SONS);
    toucher(W_PREREGLAGE, 0);
    VERIFIER(P.batterie.modele[FUT_CAISSE] == 0 && synthe_frappe_en_cours(FUT_CAISSE) && ui_essai_sons() == MODELES_PAGE,
             "le son retouché : %d, entendu %d, page %d", P.batterie.modele[FUT_CAISSE], synthe_frappe_en_cours(FUT_CAISSE),
             ui_essai_sons());
    verifier_ecrans();
    touche(KEY_B);
    VERIFIER(ui_essai_sons() < 0 && present(W_BOUTON, B_FUT_SAMPLE), "B ne referme pas la vue des sons du fût");

    titre("Batterie, page Son : tous les sons au choix de chaque fût, page après page, puis la carte");
    for (int f = 0; f < NB_FUTS; f++)
    {
        if (ui_essai_fut() != f)
            toucher(W_FUT, f);
        toucher(W_BOUTON, B_SONS);
        for (int page = 0; page < PAGES_FUT(f); page++)
        {
            VERIFIER(ui_essai_sons() == MODELES_PAGE + page, "fût %d : page %d au lieu de %d", f, ui_essai_sons(), MODELES_PAGE + page);
            for (int i = 0; i < 8; i++)
            {
                const int m = batterie_au_rang(f, page * 8 + i);
                VERIFIER(m >= 0 || !present(W_PREREGLAGE, i), "fût %d : une case de trop après le dernier son", f);
                if (m < 0)
                    break;
                attendre(40);
                toucher(W_PREREGLAGE, i);
                int n = 0;
                synthe_son_batterie(f, &n);
                // (les plus courts ont fini avant que le stylet se lève)
                VERIFIER(P.batterie.modele[f] == m && n > 0 && (synthe_frappe_en_cours(f) || n < FREQ_ECH / 16), "fût %d, son %d : %d, entendu %d", f,
                         m, P.batterie.modele[f], synthe_frappe_en_cours(f));
            }
            verifier_ecrans();
            char nom[40];
            snprintf(nom, sizeof(nom), "batterie-sons-%d-%d", f, page + 1);
            capture(nom);
            toucher(W_BOUTON, B_PRE_SUIV);
        }
        VERIFIER(ui_essai_sons() == MODELES_PAGE + PAGES_FUT(f), "fût %d : après ses sons, la carte (page %d)", f, ui_essai_sons());
        touche(KEY_B);
        choisir_modele(0);
    }

    titre("Batterie, page Son : Tek et Zap, au kick");
    {
        toucher(W_FUT, FUT_KICK);
        int avant_tek, tek;
        synthe_son_batterie(FUT_KICK, &avant_tek);
        VERIFIER(ui_essai_fut() == FUT_KICK, "le kick : fût %d", ui_essai_fut());
        // Le sixième, Zap : choisi, entendu, sa forme dessinée.
        attendre(60);
        choisir_modele(5);
        VERIFIER(P.batterie.modele[FUT_KICK] == 5 && synthe_frappe_en_cours(FUT_KICK)
                 && strcmp(NOMS_MODELES[FUT_KICK][5], "Zap") == 0, "son du kick %d, entendu %d",
                 P.batterie.modele[FUT_KICK], synthe_frappe_en_cours(FUT_KICK));
        verifier_ecrans();
        capture("batterie-zap");
        attendre(60);
        choisir_modele(4);
        const int16_t *son = synthe_son_batterie(FUT_KICK, &tek);
        // Tenu plein son premier quart : au cinquième de sa durée, il est encore à sa crête.
        int crete = 0;
        for (int i = tek / 5; i < tek / 5 + FREQ_ECH / 50; i++)
            crete = abs(son[i]) > crete ? abs(son[i]) : crete;
        VERIFIER(P.batterie.modele[FUT_KICK] == 4 && synthe_frappe_en_cours(FUT_KICK) && crete > BATTERIE_CRETE * 9 / 10
                 && strcmp(NOMS_MODELES[FUT_KICK][4], "Tek") == 0, "son du kick %d, entendu %d, crête %d au cinquième",
                 P.batterie.modele[FUT_KICK], synthe_frappe_en_cours(FUT_KICK), crete);
        verifier_ecrans();
        capture("batterie-tek");
        choisir_modele(0);
        VERIFIER(P.batterie.modele[FUT_KICK] == 0, "le kick ne revient pas à son premier son (%d)",
                 P.batterie.modele[FUT_KICK]);
        toucher(W_FUT, FUT_CAISSE);
        VERIFIER(ui_essai_fut() == FUT_CAISSE && P.batterie.muets == 0, "la caisse : fût %d, coupés %d", ui_essai_fut(), P.batterie.muets);
        verifier_ecrans();
    }

    titre("Batterie : A tenu + haut allonge le déclin, et le son est recalculé");
    int n0, n1;
    synthe_son_batterie(FUT_CAISSE, &n0);
    int d = P.batterie.son[FUT_CAISSE][SON_DECLIN];
    toucher(W_CHAMP, F_SON + SON_DECLIN);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_UP, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    synthe_son_batterie(FUT_CAISSE, &n1);
    VERIFIER(P.batterie.son[FUT_CAISSE][SON_DECLIN] == d + 10, "déclin %d au lieu de %d",
             P.batterie.son[FUT_CAISSE][SON_DECLIN], d + 10);
    VERIFIER(n1 > n0, "le son n'a pas été recalculé (%d puis %d trames)", n0, n1);
    verifier_ecrans();
    toucher(W_ONGLET, PAGE_PAS);

    titre("Batterie : la lecture la joue, X la coupe");
    toucher(W_BOUTON, B_LECTURE);
    bool kick = false;
    for (int i = 0; i < 90; i++)
    {
        attendre(1);
        kick |= synthe_frappe_en_cours(FUT_KICK);
    }
    VERIFIER(kick && seq_pas(PISTE_BATTERIE) >= 0, "le kick ne joue pas (pas %d)", seq_pas(PISTE_BATTERIE));
    verifier_ecrans();
    capture("batterie-lecture");
    touche(KEY_X);
    VERIFIER(P.batterie.muet, "X n'a pas coupé la batterie");
    attendre(40);
    bool frappe = false;
    for (int i = 0; i < 90; i++)
    {
        attendre(1);
        for (int f = 0; f < NB_FUTS; f++)
            frappe |= synthe_frappe_en_cours(f);
    }
    VERIFIER(!frappe, "la batterie coupée joue encore");
    touche(KEY_X);
    VERIFIER(!P.batterie.muet, "X n'a pas rétabli la batterie");
    toucher(W_BOUTON, B_LECTURE);
    attendre(60);
    VERIFIER(faux_notes_midi_tenues() == 0, "%d notes MIDI tenues après l'arrêt", faux_notes_midi_tenues());

    titre("Batterie : la page Son, ses fûts à toucher, le clavier MIDI");
    toucher(W_ONGLET, PAGE_SON);
    VERIFIER(ui_essai_piste() == PISTE_BATTERIE, "la page Son a quitté la batterie");
    toucher(W_FUT, FUT_KICK);
    VERIFIER(ui_essai_fut() == FUT_KICK && synthe_frappe_en_cours(FUT_KICK), "le kick ne se fait pas entendre");
    toucher(W_FUT, FUT_KICK);
    VERIFIER(P.batterie.muets == 1 << FUT_KICK, "sur la page Son, retoucher le kick ne l'a pas coupé (%d)",
             P.batterie.muets);
    toucher(W_FUT, FUT_KICK);
    VERIFIER(P.batterie.muets == 0 && synthe_frappe_en_cours(FUT_KICK),
             "sur la page Son, le kick n'est pas rétabli et entendu");
    toucher(W_PISTE, PISTE_BATTERIE);
    VERIFIER(P.batterie.muet, "sur la page Son, retoucher la pastille de la batterie ne l'a pas coupée");
    toucher(W_PISTE, PISTE_BATTERIE);
    VERIFIER(!P.batterie.muet, "sur la page Son, la batterie n'est pas rétablie");
    toucher(W_FUT, FUT_CHARLEY);
    int e = P.batterie.echo[FUT_CHARLEY];
    toucher(W_CHAMP, F_F_ECHO + FUT_CHARLEY);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_UP, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.batterie.echo[FUT_CHARLEY] == e + 10 && P.batterie.echo[FUT_KICK] == 0,
             "écho du charley %d au lieu de %d, du kick %d", P.batterie.echo[FUT_CHARLEY], e + 10,
             P.batterie.echo[FUT_KICK]);
    attendre(30);
    verifier_ecrans();
    capture("batterie-son");
    uint8_t m[3] = { 0x90, 38, 100 };
    seq_midi_recu(m, 3);
    attendre(1);
    VERIFIER(synthe_frappe_en_cours(FUT_CAISSE), "le ré reçu ne frappe pas la caisse");
    verifier_ecrans();

    titre("Batterie, page Son : le volume du fût choisi (sans recalcul), Couper");
    int nv0, nv1, v = P.batterie.son[FUT_KICK][SON_VOLUME];
    synthe_son_batterie(FUT_KICK, &nv0);
    toucher(W_FUT, FUT_KICK);
    toucher(W_CHAMP, F_F_VOLUME + FUT_KICK);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_DOWN, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    synthe_son_batterie(FUT_KICK, &nv1);
    VERIFIER(P.batterie.son[FUT_KICK][SON_VOLUME] == v - 10 && nv1 == nv0
             && P.batterie.son[FUT_CHARLEY][SON_VOLUME] == avant.batterie.son[FUT_CHARLEY][SON_VOLUME],
             "volume du kick %d au lieu de %d (%d puis %d trames)", P.batterie.son[FUT_KICK][SON_VOLUME], v - 10,
             nv0, nv1);
    toucher(W_FUT, FUT_CAISSE);
    toucher(W_BOUTON, B_COUPER_FUT + FUT_CAISSE);
    VERIFIER(P.batterie.muets == 1 << FUT_CAISSE && ui_essai_fut() == FUT_CAISSE, "Couper : fûts coupés %d",
             P.batterie.muets);
    verifier_ecrans();
    capture("batterie-son-coupee");
    toucher(W_BOUTON, B_COUPER_FUT + FUT_CAISSE);
    VERIFIER(P.batterie.muets == 0, "Couper ne rétablit pas la caisse (%d)", P.batterie.muets);
    verifier_ecrans();

    titre("Réglages › Pistes : la batterie a sa rangée (canal, sortie, muet)");
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_PISTES);
    int canal = P.batterie.canal;
    toucher(W_CHAMP, F_T_CANAL + PISTE_BATTERIE);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_RIGHT, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.batterie.canal == canal + 1 && P.pistes[PISTE_MELODIE].canal == avant.pistes[PISTE_MELODIE].canal,
             "canal de la batterie %d au lieu de %d", P.batterie.canal, canal + 1);
    toucher(W_CHAMP, F_T_MUET + PISTE_BATTERIE);
    VERIFIER(P.batterie.muet, "Muet ne coupe pas la batterie");
    verifier_ecrans();
    capture("reglages-pistes-batterie");
    toucher(W_CHAMP, F_T_MUET + PISTE_BATTERIE);
    VERIFIER(!P.batterie.muet, "Muet ne rétablit pas la batterie");
    P.batterie.canal = (uint8_t)canal;
    toucher(W_ONGLET, PAGE_PAS);

    titre("SELECT passe par les cinq pistes");
    bool vues[NB_PISTES + 1] = { false };
    for (int i = 0; i <= NB_PISTES; i++)
    {
        touche(KEY_SELECT);
        vues[ui_essai_piste()] = true;
        verifier_ecrans();
    }
    bool toutes = true;
    for (int t = 0; t <= NB_PISTES; t++)
        toutes &= vues[t];
    VERIFIER(toutes, "SELECT ne passe pas par toutes les pistes");
}

// Toucher un élément pendant que « touches » sont tenues (L, R…).
// Les pages de 16 pas : y aller, les ajouter (le motif répété), la croix
// au bord, Suivre en lecture, la batterie.
static bool repete(const pas_t *pas, int de, int a, int l0)
{
    for (int i = de; i < a; i++)
        if (memcmp(&pas[i], &pas[i % l0], sizeof(pas_t)))
            return false;
    return true;
}

// Attendre (au plus n images) que la piste t joue un pas de la page p.
static bool attendre_page(int t, int p, int n)
{
    for (int k = 0; k < n; k++)
    {
        if (seq_pas(t) >= 0 && seq_pas(t) / NB_PAS == p)
            return true;
        image(0, false, 0, 0);
    }
    return false;
}

static void essai_pages_pas(void)
{
    titre("Pages : « + » allonge la piste d'une page, le motif répété");
    demarrer();
    static projet_t avant;
    avant = P;
    VERIFIER(ui_essai_suivre(), "Suivre n'est pas allumé au départ");
    VERIFIER(P.pistes[PISTE_ACCORDS].longueur == 16, "la démo : %d pas", P.pistes[PISTE_ACCORDS].longueur);
    toucher(W_PAGE, 1);
    VERIFIER(P.pistes[PISTE_ACCORDS].longueur == 32 && repete(P.pistes[PISTE_ACCORDS].pas, 16, 32, 16),
             "page 2 ajoutée : %d pas, le motif pas répété", P.pistes[PISTE_ACCORDS].longueur);
    VERIFIER(ui_essai_pas() == 16 && !ui_essai_suivre(), "page 2 : pas %d, suivre %d", ui_essai_pas() + 1,
             ui_essai_suivre());
    VERIFIER(!memcmp(&P.pistes[PISTE_BASSE], &avant.pistes[PISTE_BASSE], sizeof(piste_t))
             && !memcmp(&P.batterie, &avant.batterie, sizeof(batterie_t)), "une autre piste a changé");
    verifier_ecrans();
    capture("pas-page-2");

    titre("Pages : un pas touché sur la page 2 est le sien, pas celui de la page 1");
    toucher(W_PAS, 3);
    VERIFIER(ui_essai_pas() == 19 && P.pistes[PISTE_ACCORDS].pas[19].on != avant.pistes[PISTE_ACCORDS].pas[3].on
             && P.pistes[PISTE_ACCORDS].pas[3].on == avant.pistes[PISTE_ACCORDS].pas[3].on,
             "pas %d choisi", ui_essai_pas() + 1);
    toucher(W_PAS, 3);
    VERIFIER(P.pistes[PISTE_ACCORDS].pas[19].on == avant.pistes[PISTE_ACCORDS].pas[3].on, "le pas 20 n'est pas revenu");
    toucher(W_PAGE, 0);
    VERIFIER(ui_essai_pas() == 3, "page 1 : pas %d au lieu de 4 (la même place)", ui_essai_pas() + 1);
    verifier_ecrans();

    titre("Pages : la croix passe d'une page à l'autre au bord, pas au-delà de la longueur");
    toucher(W_PAS, 15);
    toucher(W_PAS, 15);
    touche(KEY_RIGHT);
    VERIFIER(ui_essai_pas() == 16, "→ du pas 16 : pas %d au lieu de 17", ui_essai_pas() + 1);
    touche(KEY_LEFT);
    VERIFIER(ui_essai_pas() == 15, "← du pas 17 : pas %d au lieu de 16", ui_essai_pas() + 1);
    touche(KEY_RIGHT);
    for (int k = 0; k < 20; k++)
        touche(KEY_RIGHT);
    VERIFIER(ui_essai_pas() >= 16 && ui_essai_pas() < 32, "la croix est sortie de la longueur : pas %d",
             ui_essai_pas() + 1);
    verifier_ecrans();

    titre("Pages : « + » deux fois, 64 pas ; raccourcie, la page vue revient dans la longueur");
    VERIFIER(present(W_PAGE, 2) && !present(W_PAGE, 3), "deux pages : un seul « + » (%d, %d)", present(W_PAGE, 2),
             present(W_PAGE, 3));
    toucher(W_PAGE, 2);
    toucher(W_PAGE, 3);
    VERIFIER(!present(W_PAGE, 4), "quatre pages : un « + » de trop");
    VERIFIER(P.pistes[PISTE_ACCORDS].longueur == PAS_MAX && repete(P.pistes[PISTE_ACCORDS].pas, 32, 64, 32)
             && ui_essai_pas() / NB_PAS == 3, "64 pas : longueur %d, pas %d", P.pistes[PISTE_ACCORDS].longueur,
             ui_essai_pas() + 1);
    verifier_ecrans();
    capture("pas-page-4");
    // A tenu + bas sur la longueur (segment Piste) : une mesure de moins, deux fois
    toucher(W_BOUTON, B_ONGLET_PISTE);
    toucher(W_CHAMP, F_LONGUEUR);
    for (int k = 0; k < 2; k++)
    {
        image(KEY_A, false, 0, 0);
        image(KEY_A | KEY_DOWN, false, 0, 0);
        image(KEY_A, false, 0, 0);
        image(0, false, 0, 0);
    }
    VERIFIER(P.pistes[PISTE_ACCORDS].longueur == 32 && ui_essai_pas() / NB_PAS == 1,
             "raccourcie : %d pas, page %d", P.pistes[PISTE_ACCORDS].longueur, ui_essai_pas() / NB_PAS + 1);
    verifier_ecrans();

    titre("Pages : rallongée, des pas gardés au-delà de la longueur restent tels quels");
    P.pistes[PISTE_ACCORDS].pas[40].vel = 33;
    toucher(W_BOUTON, B_ONGLET_PAS);
    toucher(W_PAGE, 2);
    VERIFIER(P.pistes[PISTE_ACCORDS].longueur == 48 && P.pistes[PISTE_ACCORDS].pas[40].vel == 33,
             "48 pas : longueur %d, vélocité du pas 41 : %d", P.pistes[PISTE_ACCORDS].longueur,
             P.pistes[PISTE_ACCORDS].pas[40].vel);

    titre("Pages : une piste plus courte choisie, la page vue revient dans sa longueur");
    toucher(W_PISTE, PISTE_BASSE);
    VERIFIER(ui_essai_pas() < 16, "basse de 16 pas : pas %d", ui_essai_pas() + 1);
    verifier_ecrans();
    toucher(W_PISTE, PISTE_ACCORDS);

    titre("Pages : en lecture, toucher la page qui joue la fait suivre ; une autre page touchée reste");
    toucher(W_PAGE, 2);
    VERIFIER(!ui_essai_suivre() && ui_essai_pas() / NB_PAS == 2, "page 3 vue, sans suivre : suivre %d, page %d",
             ui_essai_suivre(), ui_essai_pas() / NB_PAS + 1);
    touche(KEY_START);
    bool vue = attendre_page(PISTE_ACCORDS, 1, 400);
    attendre(2);
    VERIFIER(vue && ui_essai_pas() / NB_PAS == 2, "sans suivre, la page vue a bougé (page %d)",
             ui_essai_pas() / NB_PAS + 1);
    toucher(W_PAGE, 1);
    VERIFIER(ui_essai_suivre() && ui_essai_pas() / NB_PAS == 1 && strstr(ui_essai_message(), "suit"),
             "la page qui joue touchée : suivre %d, page %d, « %s »", ui_essai_suivre(), ui_essai_pas() / NB_PAS + 1,
             ui_essai_message());
    vue = attendre_page(PISTE_ACCORDS, 2, 400);
    attendre(2);
    VERIFIER(vue && ui_essai_pas() / NB_PAS == 2, "page 3 : la page vue (%d) ne suit pas", ui_essai_pas() / NB_PAS + 1);
    verifier_ecrans();
    capture("lecture-pages-suivre");
    toucher(W_PAGE, 0);
    VERIFIER(!ui_essai_suivre() && ui_essai_pas() / NB_PAS == 0, "une page touchée : suivre %d, page %d",
             ui_essai_suivre(), ui_essai_pas() / NB_PAS + 1);
    vue = attendre_page(PISTE_ACCORDS, 1, 400);
    attendre(2);
    VERIFIER(vue && ui_essai_pas() / NB_PAS == 0, "figée, la page a suivi la tête (page %d)",
             ui_essai_pas() / NB_PAS + 1);
    verifier_ecrans();
    touche(KEY_START);

    titre("Pages : la batterie, ses trois fûts allongés ensemble, une page touchée");
    // La batterie de la démo a quatre mesures : ramenée à la première, les
    // pas d'après éteints.
    P.batterie.longueur = NB_PAS;
    for (int f = 0; f < NB_FUTS; f++)
        for (int i = NB_PAS; i < PAS_MAX; i++)
            P.batterie.pas[f][i].on = 0;
    toucher(W_PISTE, PISTE_BATTERIE);
    avant = P;
    toucher(W_PAGE, 1);
    const batterie_t *b = &P.batterie;
    bool ok = b->longueur == 32;
    for (int f = 0; f < NB_FUTS; f++)
        ok = ok && repete(b->pas[f], 16, 32, 16);
    VERIFIER(ok, "batterie : %d pas, le motif pas répété", b->longueur);
    toucher(W_FUT, FUT_CAISSE);
    toucher(W_PAS, 1);
    VERIFIER(ui_essai_fut() == FUT_CAISSE && ui_essai_pas() == 17
             && b->pas[FUT_CAISSE][17].on != avant.batterie.pas[FUT_CAISSE][1].on
             && b->pas[FUT_CAISSE][1].on == avant.batterie.pas[FUT_CAISSE][1].on,
             "caisse, pas %d", ui_essai_pas() + 1);
    verifier_ecrans();
    capture("batterie-page-2");
    // La croix au bord, dans la rangée du fût
    for (int k = 0; k < 20; k++)
        touche(KEY_LEFT);
    VERIFIER(ui_essai_pas() < 16 && ui_essai_fut() == FUT_CAISSE, "← jusqu'au bout : pas %d, fût %d",
             ui_essai_pas() + 1, ui_essai_fut());
    verifier_ecrans();
}

static bool toucher_en_tenant(uint32_t touches, int genre, int id)
{
    int x, y;
    if (!ui_essai_centre(genre, id, &x, &y))
    {
        VERIFIER(0, "élément %d/%d absent de l'écran", genre, id);
        return false;
    }
    image(touches, true, x, y);
    image(touches, true, x, y);
    image(touches, false, x, y);
    return true;
}

static void essai_coupures(void)
{
    titre("Coupures : L tenu + toucher, à la mesure suivante, plusieurs d'un coup");
    demarrer();
    toucher(W_BOUTON, B_LECTURE);
    attendre(10);
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_PISTE, PISTE_BASSE);
    toucher_en_tenant(KEY_L, W_PISTE, PISTE_ARPEGE);
    toucher_en_tenant(KEY_L, W_PISTE, PISTE_BATTERIE);
    VERIFIER(seq_coupures_en_attente() == ((1u << PISTE_BASSE) | (1u << PISTE_ARPEGE) | (1u << PISTE_BATTERIE))
             && !P.pistes[PISTE_BASSE].muet && !P.batterie.muet && ui_essai_piste() == PISTE_ACCORDS,
             "en attente %x, basse coupée %d, piste %d", seq_coupures_en_attente(), P.pistes[PISTE_BASSE].muet,
             ui_essai_piste());
    // Retouchée avant la mesure, la batterie s'annule.
    toucher_en_tenant(KEY_L, W_PISTE, PISTE_BATTERIE);
    verifier_ecrans();
    capture("coupures-attente");
    image(0, false, 0, 0);
    VERIFIER(ui_essai_page() == PAGE_PAS, "L relâché après avoir coupé a changé de page");
    uint32_t mesure = (seq_impulsion() / (PPQN * 4) + 1) * PPQN * 4;
    for (int i = 0; i < 200 && seq_impulsion() <= mesure; i++)
        attendre(1);
    VERIFIER(P.pistes[PISTE_BASSE].muet && P.pistes[PISTE_ARPEGE].muet && !P.batterie.muet
             && seq_coupures_en_attente() == 0, "à la mesure : basse %d, arpège %d, batterie %d, attente %x",
             P.pistes[PISTE_BASSE].muet, P.pistes[PISTE_ARPEGE].muet, P.batterie.muet, seq_coupures_en_attente());
    verifier_ecrans();
    capture("coupures-faites");

    titre("Coupures : la pastille choisie retouchée, tout de suite ; L seul change d'onglet");
    toucher(W_PISTE, PISTE_MELODIE);
    toucher(W_PISTE, PISTE_MELODIE);
    toucher(W_PISTE, PISTE_BASSE);
    toucher(W_PISTE, PISTE_BASSE);
    toucher(W_PISTE, PISTE_ACCORDS);
    VERIFIER(P.pistes[PISTE_MELODIE].muet && !P.pistes[PISTE_BASSE].muet && seq_coupures_en_attente() == 0
             && ui_essai_page() == PAGE_PAS && ui_essai_piste() == PISTE_ACCORDS,
             "mélodie %d, basse %d, attente %x, page %d", P.pistes[PISTE_MELODIE].muet,
             P.pistes[PISTE_BASSE].muet, seq_coupures_en_attente(), ui_essai_page());
    touche(KEY_L);
    VERIFIER(ui_essai_page() == PAGE_ACCORDS, "L seul n'a pas changé d'onglet (%d)", ui_essai_page());
    touche(KEY_L);
    touche(KEY_L);
    touche(KEY_L);
    VERIFIER(ui_essai_page() == PAGE_PAS, "L n'a pas fait le tour des onglets (%d)", ui_essai_page());

    titre("Coupures : les fûts aussi, et à l'arrêt tout de suite");
    toucher(W_PISTE, PISTE_BATTERIE);
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_FUT, FUT_CHARLEY);
    toucher_en_tenant(KEY_L, W_FUT, FUT_CAISSE);
    image(0, false, 0, 0);
    VERIFIER(seq_coupures_en_attente() == ((1u << (COUPURE_FUT + FUT_CHARLEY)) | (1u << (COUPURE_FUT + FUT_CAISSE)))
             && P.batterie.muets == 0 && ui_essai_fut() == FUT_KICK, "fûts en attente %x, coupés %d, fût %d",
             seq_coupures_en_attente(), P.batterie.muets, ui_essai_fut());
    verifier_ecrans();
    capture("coupures-futs-attente");
    toucher(W_BOUTON, B_LECTURE);
    VERIFIER(!seq_joue() && P.batterie.muets == ((1 << FUT_CHARLEY) | (1 << FUT_CAISSE))
             && seq_coupures_en_attente() == 0, "à l'arrêt : coupés %d, attente %x", P.batterie.muets,
             seq_coupures_en_attente());
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_FUT, FUT_CAISSE);
    image(0, false, 0, 0);
    VERIFIER(P.batterie.muets == 1 << FUT_CHARLEY, "à l'arrêt, L + toucher ne rétablit pas tout de suite (%d)",
             P.batterie.muets);
    verifier_ecrans();

    titre("Coupures : page Son de la batterie, Couper le fût choisi ; L tenu, à la mesure suivante");
    toucher(W_ONGLET, PAGE_SON);
    toucher(W_FUT, FUT_CHARLEY);
    toucher(W_BOUTON, B_COUPER_FUT + FUT_CHARLEY);
    VERIFIER(P.batterie.muets == 0 && ui_essai_fut() == FUT_CHARLEY, "Couper ne rétablit pas le charley (%d)",
             P.batterie.muets);
    toucher(W_BOUTON, B_LECTURE);
    attendre(10);
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_BOUTON, B_COUPER_FUT + FUT_CHARLEY);
    image(0, false, 0, 0);
    VERIFIER(seq_coupures_en_attente() == 1u << (COUPURE_FUT + FUT_CHARLEY) && P.batterie.muets == 0
             && ui_essai_page() == PAGE_SON, "L + Couper : attente %x, coupés %d, page %d", seq_coupures_en_attente(),
             P.batterie.muets, ui_essai_page());
    verifier_ecrans();
    capture("batterie-son-attente");
    uint32_t m2 = (seq_impulsion() / (PPQN * 4) + 1) * PPQN * 4;
    for (int i = 0; i < 200 && seq_impulsion() <= m2; i++)
        attendre(1);
    VERIFIER(P.batterie.muets == 1 << FUT_CHARLEY && seq_coupures_en_attente() == 0,
             "à la mesure : coupés %d, attente %x", P.batterie.muets, seq_coupures_en_attente());
    verifier_ecrans();
    toucher(W_BOUTON, B_LECTURE);
    toucher(W_BOUTON, B_COUPER_FUT + FUT_CHARLEY);
    VERIFIER(P.batterie.muets == 0, "Couper à l'arrêt ne rétablit pas le charley (%d)", P.batterie.muets);
    verifier_ecrans();
}

// En Compo, aucune cible sous 24 × 22 pixels (6 mm) : chaque élément de
// chaque page, des panneaux qu'on ouvre (Piste, la tonalité, ⋯) et des
// sous-pages (Réseaux, le clavier et ses deux couches).
static void cibles_compo(const char *ou)
{
    attendre(1);
    int n = ui_essai_nb_elements();
    VERIFIER(n > 0, "%s : aucun élément", ou);
    for (int i = 0; i < n; i++)
    {
        int genre, id, x, y, l, h;
        ui_essai_element_n(i, &genre, &id, &x, &y, &l, &h);
        VERIFIER(l >= 24 && h >= 22, "%s : l'élément %d/%d fait %d × %d (en %d, %d)", ou, genre, id, l, h, x, y);
    }
}

static void cibles_grain(void);
static void cibles_nuage(void);
static void cibles_futs(void);
static void cibles_sequence(void);
static void cibles_rendus(void);
static void cibles_biblio(void);

static void essai_cibles(void)
{
    titre("Compo : aucune cible sous 24 × 22 pixels");
    demarrer();
    char ou[48];
    // La batterie d'abord : l'Accords, déjà choisie, retouchée se couperait.
    for (int t = NB_PISTES; t >= 0; t--)
    {
        toucher(W_PISTE, t);
        snprintf(ou, sizeof(ou), "Pas, piste %d", t);
        cibles_compo(ou);
        if (present(W_BOUTON, B_ONGLET_PISTE))
        {
            toucher(W_BOUTON, B_ONGLET_PISTE);
            snprintf(ou, sizeof(ou), "Pas, piste %d, onglet Piste", t);
            cibles_compo(ou);
            toucher(W_BOUTON, B_ONGLET_PAS);
        }
    }
    toucher(W_ONGLET, PAGE_ACCORDS);
    cibles_compo("Accords");
    toucher(W_BOUTON, B_TONALITE);
    cibles_compo("Accords, la tonalité");
    toucher(W_BOUTON, B_TONALITE);
    toucher(W_BOUTON, B_SCENE_ACCORDS);
    cibles_compo("Accords, les scènes");
    strcpy(P.scenes[0].nom, "WWWWWWWWWWW");      // (le nom coupé pousse ‹ et › au plus loin)
    P.nb_scenes = NB_SCENES;
    attendre(2);
    cibles_compo("Accords, huit scènes, un nom trop long");
    verifier_ecrans();
    capture("accords-nom-long");
    demarrer();
    toucher(W_ONGLET, PAGE_ACCORDS);
    toucher(W_ONGLET, PAGE_SON);
    for (int g = 0; g <= GROUPE_PIANO; g++)
    {
        toucher(W_GROUPE, g);
        for (int k = 0; k == 0 || (k < SOUS_PAGES_MAX && present(W_BOUTON, B_SOUS_PAGE + k)); k++)
        {
            if (k)
                toucher(W_BOUTON, B_SOUS_PAGE + k);
            snprintf(ou, sizeof(ou), "Son, groupe %d, sous-page %d", g, k);
            cibles_compo(ou);
        }
    }
    toucher(W_GROUPE, 0);
    toucher(W_BOUTON, B_SONS);
    cibles_compo("Son, la vue des sons");
    sons_du_lab();
    toucher(W_BOUTON, B_PRE_PREC);
    cibles_compo("Son, la vue des sons, la carte vide");
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(present(W_PREREGLAGE, 3), "la carte ne montre pas ses quatre sons");
    cibles_compo("Son, la vue des sons, la carte");
    toucher(W_PREREGLAGE, 0);
    toucher(W_PREREGLAGE, 0);
    toucher(W_BOUTON, B_SONS);
    VERIFIER(present(W_CHAMP, F_SAMPLE), "pas de page Sample");
    cibles_compo("Son, un sample");
    toucher(W_PISTE, PISTE_BATTERIE);
    cibles_compo("Son, la batterie");
    // Chaque fût, sa page puis la vue de ses sons.
    for (int f = 0; f < NB_FUTS; f++)
    {
        if (ui_essai_fut() != f)
            toucher(W_FUT, f);
        snprintf(ou, sizeof(ou), "Son, la batterie, fût %d", f);
        cibles_compo(ou);
        toucher(W_BOUTON, B_SONS);
        snprintf(ou, sizeof(ou), "Son, la batterie, les sons du fût %d", f);
        cibles_compo(ou);
        toucher(W_BOUTON, B_SONS);
    }
    if (ui_essai_fut() != FUT_KICK)
        toucher(W_FUT, FUT_KICK);
    toucher(W_PISTE, PISTE_ACCORDS);
    toucher(W_ONGLET, PAGE_REGLAGES);
    for (int s = 0; s < NB_SECTIONS; s++)
    {
        toucher(W_SECTION, s);
        snprintf(ou, sizeof(ou), "Réglages, section %d", s);
        cibles_compo(ou);
    }
    toucher(W_SECTION, SECTION_PROJET);
    toucher(W_BOUTON, B_SUITE);
    cibles_compo("Réglages, Projet, ⋯");
    toucher(W_BOUTON, B_RENOMMER);
    VERIFIER(ui_essai_page() == PAGE_CLAVIER, "Renommer n'ouvre pas le clavier (page %d)", ui_essai_page());
    cibles_compo("le clavier");
    toucher(W_TOUCHE, 30);      // 123 éô
    cibles_compo("le clavier, 123 éô");
    verifier_ecrans();
    capture("clavier-chiffres");
    toucher(W_TOUCHE, 30);
    toucher(W_BOUTON, B_CLAVIER_ANNULER);
    toucher(W_SECTION, SECTION_MIDI);
    toucher(W_BOUTON, B_WIFI);
    attendre(2);
    VERIFIER(ui_essai_page() == PAGE_WIFI, "Réseaux n'ouvre pas la page Wi-Fi (page %d)", ui_essai_page());
    cibles_compo("Réseaux");
    toucher(W_BOUTON, B_RETOUR);
    // Le clavier d'une scène (Live › Scènes › Renommer) : Supprimer la scène y est.
    touche(KEY_R);
    toucher(W_ONGLET, PAGE_SCENES - PAGE_JOUER);
    toucher(W_BOUTON, B_RENOMMER_SCENE);
    VERIFIER(ui_essai_page() == PAGE_CLAVIER && present(W_BOUTON, B_SUPPR_SCENE), "le clavier d'une scène : page %d",
             ui_essai_page());
    cibles_compo("le clavier d'une scène");
    verifier_ecrans();
    capture("clavier-scene");
    toucher(W_BOUTON, B_CLAVIER_ANNULER);
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_COMPO, "R : mode %d", ui_essai_mode());
    verifier_ecrans();
    // Les pages des lots du sampler (les fragments inclus avant main)
    cibles_grain();
    cibles_nuage();
    cibles_futs();
    cibles_sequence();
    cibles_rendus();
    cibles_biblio();
}

static void essai_lecture(void)
{
    titre("Lecture : le bouton lance et arrête, sans note tenue après l'arrêt");
    demarrer();
    toucher(W_BOUTON, B_LECTURE);
    VERIFIER(seq_joue(), "la lecture n'a pas démarré");
    attendre(240);
    VERIFIER(seq_impulsion() > 100, "l'horloge n'avance pas (%u impulsions)", seq_impulsion());
    VERIFIER(faux_notes_envoyees() > 20, "%u notes MIDI envoyées en 4 s", faux_notes_envoyees());
    verifier_ecrans();
    capture("lecture-pas");
    toucher(W_ONGLET, PAGE_ACCORDS);
    attendre(30);
    capture("lecture-accords");
    toucher(W_ONGLET, PAGE_SON);
    attendre(30);
    capture("lecture-son");
    toucher(W_BOUTON, B_LECTURE);
    attendre(2);
    VERIFIER(!seq_joue(), "la lecture ne s'est pas arrêtée");
    VERIFIER(faux_notes_midi_tenues() == 0, "%d notes MIDI restent tenues après l'arrêt", faux_notes_midi_tenues());
    attendre(60 * 12);
    VERIFIER(synthe_voix_actives() == 0, "%d voix encore actives 12 s après l'arrêt", synthe_voix_actives());
    titre("Lecture : START et horloge externe");
    touche(KEY_START);
    VERIFIER(seq_joue(), "START n'a pas lancé");
    touche(KEY_START);
    VERIFIER(!seq_joue(), "START n'a pas arrêté");
}

// Le clavier de la page Accords (écran du haut) : ses pixels, comparés à ceux
// d'avant et gardés à leur place ; rend le nombre de ceux qui ont changé.
#define CLAVIER_HAUT 69
#define CLAVIER_BAS 108
static int clavier_change(uint16_t *avant)
{
    const uint16_t *t = dessin_image(HAUT) + CLAVIER_HAUT * LARGEUR;
    int n = 0;
    for (int i = 0; i < (CLAVIER_BAS - CLAVIER_HAUT) * LARGEUR; i++)
    {
        n += avant[i] != t[i];
        avant[i] = t[i];
    }
    return n;
}

static void essai_clavier_accords(void)
{
    static uint16_t avant[(CLAVIER_BAS - CLAVIER_HAUT) * LARGEUR];
    titre("Accords : le clavier suit l'octave de l'accord choisi");
    demarrer();
    toucher(W_ONGLET, PAGE_ACCORDS);
    toucher(W_ACCORD, 0);
    clavier_change(avant);
    int o = P.accords[0].octave;
    P.accords[0].octave = (int8_t)(o + 1);
    attendre(1);
    VERIFIER(clavier_change(avant) > 0, "une octave plus haut, le clavier est le même");
    P.accords[0].octave = (int8_t)o;
    attendre(1);
    clavier_change(avant);

    titre("Accords : en lecture, le clavier suit l'accord qui joue");
    toucher(W_BOUTON, B_LECTURE);
    attendre(10);
    clavier_change(avant);
    int joue = seq_accord(), suivis = 0;
    for (int i = 0; i < 1500 && suivis < P.nb_accords; i++)
    {
        attendre(1);
        int n = clavier_change(avant);
        if (seq_accord() != joue)
        {
            joue = seq_accord();
            suivis++;
            VERIFIER(n > 0, "l'accord %d joue, le clavier n'a pas changé", joue + 1);
            verifier_ecrans();
        }
        else
        {
            VERIFIER(n == 0, "le clavier change au milieu de l'accord %d", joue + 1);
        }
    }
    VERIFIER(suivis == P.nb_accords, "%d accords suivis sur %d", suivis, P.nb_accords);
    VERIFIER(ui_essai_accord() == 0, "la lecture a changé l'accord choisi (%d)", ui_essai_accord());
    capture("accords-clavier-lecture");

    titre("Accords : en lecture, un accord touché se montre, puis le clavier suit de nouveau");
    int autre = (joue + 1) % P.nb_accords;
    static uint16_t choisi[(CLAVIER_BAS - CLAVIER_HAUT) * LARGEUR];
    toucher(W_ACCORD, autre);
    VERIFIER(seq_accord() == joue && clavier_change(avant) > 0, "l'accord %d touché ne se montre pas", autre + 1);
    memcpy(choisi, avant, sizeof(choisi));
    P.accords[autre].renv = P.accords[autre].renv ? 0 : 1;
    attendre(1);
    VERIFIER(clavier_change(avant) > 0, "l'accord %d réglé en lecture ne se montre pas", autre + 1);
    verifier_ecrans();
    P.accords[autre].renv = P.accords[autre].renv ? 0 : 1;
    for (int k = 0; k < 2; k++)
    {
        joue = seq_accord();
        for (int i = 0; i < 1500 && seq_accord() == joue; i++)
            attendre(1);
    }
    VERIFIER(clavier_change(choisi) > 0, "le clavier est resté sur l'accord touché");
    toucher(W_BOUTON, B_LECTURE);
    toucher(W_ACCORD, 0);
    clavier_change(avant);
    attendre(120);
    VERIFIER(clavier_change(avant) == 0, "à l'arrêt, le clavier n'est pas resté sur l'accord choisi");
    verifier_ecrans();
}

static void essai_accords(void)
{
    titre("Accords : ajouter, supprimer, degrés");
    demarrer();
    toucher(W_ONGLET, PAGE_ACCORDS);
    int nb = P.nb_accords;
    toucher(W_ACCORD, nb);
    VERIFIER(P.nb_accords == nb + 1, "%d accords après « + »", P.nb_accords);
    toucher(W_BOUTON, B_SUPPRIMER);
    VERIFIER(P.nb_accords == nb, "%d accords après Supprimer", P.nb_accords);
    toucher(W_ACCORD, 0);
    toucher(W_DEGRE, 3);
    accord_t attendu = P.accords[0];
    accord_degre(P.tonique, P.mode, 3, P.septiemes, &attendu);
    VERIFIER(P.accords[0].fond == attendu.fond && P.accords[0].qualite == attendu.qualite,
             "le degré IV n'a pas été posé (%d, %d)", P.accords[0].fond, P.accords[0].qualite);
    verifier_ecrans();
    capture("accords-degre");

    titre("Accords : la tonalité s'ouvre en grand à la place de l'accord ; encore, l'accord");
    VERIFIER(present(W_CHAMP, F_FOND) && present(W_CHAMP, F_ACC_DUREE) && !present(W_CHAMP, F_TONIQUE),
             "le panneau de l'accord : fondamentale %d, durée %d", present(W_CHAMP, F_FOND),
             present(W_CHAMP, F_ACC_DUREE));
    toucher(W_BOUTON, B_TONALITE);
    VERIFIER(present(W_CHAMP, F_TONIQUE) && present(W_CHAMP, F_GAMME) && !present(W_CHAMP, F_FOND),
             "la tonalité ouverte : tonique %d, gamme %d", present(W_CHAMP, F_TONIQUE), present(W_CHAMP, F_GAMME));
    verifier_ecrans();
    capture("accords-tonalite");
    // Un cran vers le haut, ou vers le bas depuis Si (la tonique ne fait
    // pas le tour).
    int ton = P.tonique, d = ton < 11 ? 1 : -1;
    toucher(W_CHAMP, F_TONIQUE);
    image(KEY_A, false, 0, 0);
    image(KEY_A | (d > 0 ? KEY_RIGHT : KEY_LEFT), false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.tonique == ton + d && present(W_CHAMP, F_TONIQUE), "tonique %d au lieu de %d", P.tonique, ton + d);
    verifier_ecrans();
    toucher(W_BOUTON, B_TONALITE);
    VERIFIER(present(W_CHAMP, F_FOND) && !present(W_CHAMP, F_TONIQUE), "l'accord n'est pas revenu");
    P.tonique = (uint8_t)ton;
    toucher(W_BOUTON, B_TONALITE);
    toucher(W_ONGLET, PAGE_PAS);
    toucher(W_ONGLET, PAGE_ACCORDS);
    VERIFIER(present(W_CHAMP, F_FOND), "revenu sur Accords, la tonalité est restée ouverte");

    titre("Accords : glisser sur un accord change son octave, et le fait entendre");
    int o = P.accords[1].octave, x, y;
    ui_essai_centre(W_ACCORD, 1, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    image(0, true, x, y - 15);
    image(0, true, x, y - 27);
    image(0, false, x, y - 27);
    int haut = o + 2 > 6 ? 6 : o + 2;
    VERIFIER(P.accords[1].octave == haut && ui_essai_accord() == 1 && strstr(ui_essai_message(), "octave"),
             "octave %d au lieu de %d, accord %d, « %s »", P.accords[1].octave, haut, ui_essai_accord(),
             ui_essai_message());
    image(0, true, x, y);
    image(0, true, x, y);
    image(0, true, x, y + 40);
    image(0, false, x, y + 40);
    VERIFIER(P.accords[1].octave == (haut - 3 < 0 ? 0 : haut - 3), "vers le bas : octave %d", P.accords[1].octave);
    P.accords[1].octave = (int8_t)o;
    toucher(W_ACCORD, 0);
    verifier_ecrans();

    titre("Accords : apprendre un accord joué au clavier MIDI");
    toucher(W_BOUTON, B_APPRENDRE);
    uint8_t m[3][3] = { { 0x90, 64, 100 }, { 0x90, 67, 100 }, { 0x90, 72, 100 } };
    for (int i = 0; i < 3; i++)
        seq_midi_recu(m[i], 3);
    attendre(2);
    char nom[24];
    accord_nom(&P.accords[0], nom);
    VERIFIER(!strcmp(nom, "C/E"), "appris « %s » au lieu de C/E", nom);
    for (int i = 0; i < 3; i++)
    {
        uint8_t off[3] = { 0x80, m[i][1], 0 };
        seq_midi_recu(off, 3);
    }
    attendre(2);
    verifier_ecrans();
}

static void essai_projets(void)
{
    titre("Projets : nommer et enregistrer au clavier");
    demarrer();
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_PROJET);
    VERIFIER(ui_essai_nb_projets() == 0, "%d projets sur une carte vide", ui_essai_nb_projets());
    toucher(W_BOUTON, B_ENREGISTRER);
    VERIFIER(ui_essai_page() == PAGE_CLAVIER, "Enregistrer d'un projet neuf n'ouvre pas le clavier");
    taper("mon morceau");
    VERIFIER(!strcmp(ui_essai_nom_edite(), "Mon morceau"), "nom tapé « %s »", ui_essai_nom_edite());
    verifier_ecrans();
    capture("clavier");
    toucher(W_BOUTON, B_CLAVIER_OK);
    attendre(2);
    VERIFIER(ui_essai_page() == PAGE_REGLAGES && ui_essai_section() == SECTION_PROJET, "pas revenu à Projet");
    VERIFIER(faux_carte_nb() == 1 && !strcmp(C.fichier, "mon_morceau"), "%d projets sur la carte, en cours « %s »",
             faux_carte_nb(), C.fichier);
    VERIFIER(!strcmp(P.nom, "Mon morceau"), "nom du projet « %s »", P.nom);

    titre("Projets : une copie, puis ouvrir et supprimer");
    toucher(W_BOUTON, B_ENREG_SOUS);
    taper("copie");
    toucher(W_BOUTON, B_CLAVIER_OK);
    attendre(2);
    VERIFIER(faux_carte_nb() == 2, "%d projets après la copie", faux_carte_nb());
    VERIFIER(!strcmp(C.fichier, "copie") && stockage_existe("mon_morceau"), "la copie dans « %s »", C.fichier);
    VERIFIER(ui_essai_nb_projets() == 2, "la liste montre %d projets", ui_essai_nb_projets());
    toucher(W_PROJET, 1);       // triés par nom : Copie, Mon morceau
    toucher(W_BOUTON, B_CHARGER);
    toucher(W_BOUTON, B_CHARGER);
    VERIFIER(!strcmp(P.nom, "Mon morceau"), "ouvert « %s » au lieu de Mon morceau", P.nom);
    toucher(W_PROJET, 0);
    VERIFIER(present(W_BOUTON, B_ENREGISTRER) && !present(W_BOUTON, B_SUPPR_PROJET), "Supprimer est sous ⋯");
    toucher(W_BOUTON, B_SUITE);
    VERIFIER(present(W_BOUTON, B_NOUVEAU) && present(W_BOUTON, B_DEMO) && present(W_BOUTON, B_RENOMMER)
             && present(W_BOUTON, B_SUPPR_PROJET) && !present(W_BOUTON, B_ENREGISTRER),
             "⋯ : Nouveau %d, Démo %d, Renommer %d, Supprimer %d", present(W_BOUTON, B_NOUVEAU),
             present(W_BOUTON, B_DEMO), present(W_BOUTON, B_RENOMMER), present(W_BOUTON, B_SUPPR_PROJET));
    verifier_ecrans();
    capture("projets-suite");
    toucher(W_BOUTON, B_SUPPR_PROJET);
    toucher(W_BOUTON, B_SUPPR_PROJET);
    attendre(2);
    VERIFIER(faux_carte_nb() == 1, "%d projets après la suppression", faux_carte_nb());

    titre("Projets : renommer le projet en cours");
    toucher(W_BOUTON, B_RENOMMER);
    taper("final");
    toucher(W_BOUTON, B_CLAVIER_OK);
    attendre(2);
    projet_t lu;
    VERIFIER(!strcmp(C.fichier, "final") && stockage_charger("final", &lu) && !strcmp(lu.nom, "Final"),
             "renommé « %s » dans « %s »", lu.nom, C.fichier);
    VERIFIER(!stockage_existe("mon_morceau") && faux_carte_nb() == 1, "l'ancien fichier reste (%d projets)",
             faux_carte_nb());
    verifier_ecrans();

    titre("Projets : une copie du même nom, dans final_2, qui y reste");
    toucher(W_BOUTON, B_ENREG_SOUS);
    taper("final");
    toucher(W_BOUTON, B_CLAVIER_OK);
    attendre(2);
    VERIFIER(!strcmp(C.fichier, "final_2") && stockage_existe("final") && faux_carte_nb() == 2,
             "la copie de Final dans « %s », %d projets", C.fichier, faux_carte_nb());
    toucher(W_BOUTON, B_ENREGISTRER);
    VERIFIER(!strcmp(C.fichier, "final_2") && faux_carte_nb() == 2, "réenregistrée dans « %s », %d projets",
             C.fichier, faux_carte_nb());
    // La lire ouvre chaque fichier : sur la DS et la 3DS, où rien d'autre
    // n'écrit sur la carte, une fois suffit, jusqu'à ce qu'elle change.
    stockage_vivant = false;
    int lues = faux_listes;
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_SECTION, SECTION_PROJET);
    toucher(W_ONGLET, PAGE_PAS);
    toucher(W_ONGLET, PAGE_REGLAGES);
    VERIFIER(faux_listes == lues, "la liste relue %d fois sans que rien ne change", faux_listes - lues);
    toucher(W_BOUTON, B_ENREGISTRER);
    VERIFIER(faux_listes == lues + 1, "la liste relue %d fois après une écriture", faux_listes - lues);
    VERIFIER(faux_liste_son, "la liste se lit sans rendre la main au son");
    stockage_vivant = true;
    lues = faux_listes;
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_SECTION, SECTION_PROJET);
    VERIFIER(faux_listes == lues + 1, "sur l'iPhone, la liste relue %d fois à la visite", faux_listes - lues);
    verifier_ecrans();

    titre("Projets : une longue liste qui défile");
    for (int i = 0; i < 37; i++)
    {
        projet_t p;
        projet_vide(&p);
        snprintf(p.nom, sizeof(p.nom), "Essai %02d", i);
        char f[FICHIER_MAX];
        stockage_enregistrer("", &p, f);
    }
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_SECTION, SECTION_PROJET);
    attendre(2);
    VERIFIER(ui_essai_nb_projets() == 39, "la liste montre %d projets sur 39", ui_essai_nb_projets());
    VERIFIER(stockage_existe("essai_36"), "pas de fichier essai_36");
    for (int i = 0; i < 9; i++)
        toucher(W_BOUTON, B_LISTE_BAS);
    verifier_ecrans();
    capture("projets-liste");
    for (int i = 0; i < 9; i++)
        toucher(W_BOUTON, B_LISTE_HAUT);
    verifier_ecrans();

    titre("Projets : un nom trop long est coupé proprement");
    toucher(W_BOUTON, B_SUITE);
    toucher(W_BOUTON, B_RENOMMER);
    taper("ceci est un nom bien trop long pour tenir");
    VERIFIER(strlen(ui_essai_nom_edite()) <= NOM_MAX - 1, "nom de %zu octets", strlen(ui_essai_nom_edite()));
    toucher(W_BOUTON, B_CLAVIER_ANNULER);
    VERIFIER(!strcmp(P.nom, "Final"), "Annuler a changé le nom (« %s »)", P.nom);

    titre("Projets : ⋯ se referme ; Démo et Nouveau y sont, à toucher deux fois");
    VERIFIER(present(W_BOUTON, B_ENREGISTRER) && !present(W_BOUTON, B_DEMO), "⋯ resté ouvert après le clavier");
    toucher(W_BOUTON, B_SUITE);
    toucher(W_BOUTON, B_SUITE);
    VERIFIER(present(W_BOUTON, B_CHARGER) && present(W_BOUTON, B_ENREG_SOUS), "⋯ retouché : les quatre d'avant");
    toucher(W_BOUTON, B_SUITE);
    toucher(W_BOUTON, B_NOUVEAU);
    VERIFIER(!strcmp(P.nom, "Final"), "Nouveau sans confirmer");
    toucher(W_BOUTON, B_NOUVEAU);
    VERIFIER(!strcmp(P.nom, "Sans titre") && !C.fichier[0], "Nouveau : « %s », en cours « %s »", P.nom, C.fichier);
    toucher(W_BOUTON, B_DEMO);
    toucher(W_BOUTON, B_DEMO);
    projet_t demo;
    projet_defaut(&demo);
    VERIFIER(!strcmp(P.nom, "Démo") && P.nb_accords == demo.nb_accords && P.nb_scenes == demo.nb_scenes,
             "Démo : « %s », %d accords, %d scènes", P.nom, P.nb_accords, P.nb_scenes);
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_SECTION, SECTION_PROJET);
    VERIFIER(!present(W_BOUTON, B_DEMO), "⋯ resté ouvert après une autre section");
    verifier_ecrans();

    titre("Projets : sans carte, rien ne casse");
    faux_carte(false);
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_SECTION, SECTION_PROJET);
    toucher(W_BOUTON, B_ENREGISTRER);
    VERIFIER(ui_essai_page() == PAGE_REGLAGES, "Enregistrer sans carte change de page");
    verifier_ecrans();
}

// Touche Mac, et attend que l'envoi finisse (« images » au plus) ; le message d'à la fin.
static const char *envoyer_au_mac(int images)
{
    toucher(W_BOUTON, B_AU_MAC);
    for (int i = 0; i < images && atelier_occupe(); i++)
        attendre(1);
    attendre(1);
    return ui_essai_message();
}

static void essai_au_mac(void)
{
    titre("Projet › Mac : sans réseau, sans Atelier, puis le morceau et son sample");
    demarrer();
    // Un gros fichier : l'envoi en porte les octets, il ne les lit pas.
    static uint8_t gros[90000];
    faux_son("nappe", gros, sizeof(gros));
    P.horloge = P.envoi_horloge = 0;
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_PROJET);
    cibles_compo("Réglages, Projet");
    capture("projet-boutons");
    C.wifi = 0;
    VERIFIER(strstr(envoyer_au_mac(10), "Choisis un réseau"), "sans réseau : « %s »", ui_essai_message());
    // Le Wi-Fi en veille se rallume pour l'envoi, et retourne en veille après (rien n'est en MIDI).
    C.wifi = 2;
    strcpy(C.ssid, "Studio-DS");
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_SYNTHE;
    P.batterie.sortie = SORTIE_SYNTHE;
    toucher(W_BOUTON, B_AU_MAC);
    attendre(3);
    VERIFIER(reseau_etat() == WIFI_CONNECTE && atelier_etat(NULL) == ATELIER_CHERCHE, "Wi-Fi %d, envoi %d", reseau_etat(),
             atelier_etat(NULL));
    VERIFIER(present(W_BOUTON, B_AU_MAC_ARRETER) && !present(W_BOUTON, B_ENREGISTRER) && !present(W_BOUTON, B_SUITE),
             "pendant l'envoi, un seul bouton : l'arrêter");
    cibles_compo("Réglages, Projet, pendant l'envoi");
    verifier_ecrans();
    capture("projet-cherche-atelier");
    toucher(W_BOUTON, B_AU_MAC_ARRETER);
    VERIFIER(!atelier_occupe() && present(W_BOUTON, B_ENREGISTRER) && strstr(ui_essai_message(), "arrêté"), "« %s »",
             ui_essai_message());
    VERIFIER(strstr(envoyer_au_mac(1200), "Aucun Atelier"), "personne : « %s »", ui_essai_message());

    faux_atelier(FAUX_ATELIER_LA);
    strcpy(P.nom, "Pour le Mac");
    strcpy(P.samples[2], "nappe");
    toucher(W_BOUTON, B_AU_MAC);
    int vu = 0, avant = 0;
    for (int i = 0; i < 1200 && atelier_occupe(); i++)
    {
        int pour_cent;
        atelier_etat(&pour_cent);
        VERIFIER(pour_cent >= avant, "de %d à %d %%", avant, pour_cent);
        avant = pour_cent;
        attendre(1);
        if (!vu && pour_cent > 40 && ++vu)
        {
            verifier_ecrans();
            capture("projet-vers-atelier");
        }
    }
    VERIFIER(vu && strstr(ui_essai_message(), "dans l'Atelier"), "reçu : « %s »", ui_essai_message());
    VERIFIER(faux_atelier_octets() == TAILLE_V10 + sizeof(gros) && !strcmp(faux_atelier_projet(), "Pour le Mac"),
             "%u octets de « %s »", faux_atelier_octets(), faux_atelier_projet());
    verifier_ecrans();
    capture("projet-dans-atelier");
    attendre(700);
    VERIFIER(reseau_etat() == WIFI_VEILLE, "le Wi-Fi reste allumé (%d)", reseau_etat());

    titre("Projet › Mac : un Atelier trop vieux, un qui se tait, un sample qui n'est plus là");
    faux_atelier(FAUX_ATELIER_REFUSE);
    VERIFIER(strstr(envoyer_au_mac(1200), "mets-le à jour"), "refusé : « %s »", ui_essai_message());
    faux_atelier(FAUX_ATELIER_SE_TAIT);
    VERIFIER(strstr(envoyer_au_mac(1200), "ne répond plus"), "muet : « %s »", ui_essai_message());
    faux_atelier(FAUX_ATELIER_LA);
    strcpy(P.samples[2], "parti");
    VERIFIER(strstr(envoyer_au_mac(1200), "dans l'Atelier") && faux_atelier_octets() == TAILLE_V10,
             "sans son sample : « %s », %u octets", ui_essai_message(), faux_atelier_octets());
    P.samples[2][0] = 0;
    projet_detacher(&P, 1);
    VERIFIER(strstr(envoyer_au_mac(1200), "dans l'Atelier") && faux_atelier_octets() == sizeof(projet_t),
             "à deux progressions : « %s », %u octets", ui_essai_message(), faux_atelier_octets());

    titre("Projet › Mac : l'ensemble sans box prend la radio, l'envoi s'arrête et n'en repart pas");
    faux_atelier(FAUX_ATELIER_ABSENT);
    toucher(W_BOUTON, B_AU_MAC);
    attendre(3);
    VERIFIER(atelier_occupe() && ensemble_mener(false), "l'ensemble ne part pas pendant l'envoi");
    attendre(2);
    VERIFIER(!atelier_occupe() && present(W_BOUTON, B_ENREGISTRER), "l'envoi continue sans Wi-Fi");
    VERIFIER(strstr(envoyer_au_mac(5), "La radio sert"), "« %s »", ui_essai_message());
    ensemble_quitter();
    attendre(2);
    verifier_ecrans();
}

// Du Mac : la DS attend, le morceau et son sample arrivent, se rangent à côté des autres, et sont choisis dans la liste.
static const char *recevoir_du_mac(int images)
{
    toucher(W_BOUTON, B_SUITE);
    toucher(W_BOUTON, B_DU_MAC);
    for (int i = 0; i < images && atelier_occupe(); i++)
        attendre(1);
    attendre(1);
    return ui_essai_message();
}

typedef struct { uint8_t o[120000]; uint32_t n; } son_du_mac_t;
static bool son_du_mac_ajouter(void *ctx, const void *o, uint32_t n)
{
    son_du_mac_t *s = ctx;
    memcpy(s->o + s->n, o, n);
    s->n += n;
    return true;
}

static void essai_du_mac(void)
{
    titre("Projet › Du Mac : le bouton, l'attente, l'arrêt");
    demarrer();
    P.horloge = P.envoi_horloge = 0;
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_PROJET);
    C.wifi = 2;
    strcpy(C.ssid, "Studio-DS");
    toucher(W_BOUTON, B_SUITE);
    VERIFIER(present(W_BOUTON, B_DU_MAC), "pas de bouton Du Mac");
    cibles_compo("Réglages, Projet, •••");
    verifier_ecrans();
    capture("projet-suite");
    seq_lecture();
    toucher(W_BOUTON, B_DU_MAC);
    attendre(3);
    VERIFIER(atelier_etat(NULL) == ATELIER_ATTEND && atelier_recoit() && seq_joue(), "elle n'attend pas : %d", atelier_etat(NULL));
    VERIFIER(strstr(ui_essai_message(), "dans l'Atelier") && present(W_BOUTON, B_AU_MAC_ARRETER) && !present(W_BOUTON, B_ENREGISTRER),
             "« %s »", ui_essai_message());
    cibles_compo("Réglages, Projet, en attendant le Mac");
    verifier_ecrans();
    capture("projet-attend-atelier");
    toucher(W_BOUTON, B_AU_MAC_ARRETER);
    VERIFIER(!atelier_occupe() && strstr(ui_essai_message(), "Réception arrêtée") && present(W_BOUTON, B_ENREGISTRER), "« %s »", ui_essai_message());

    titre("Projet › Du Mac : un morceau et son sample, à côté des autres");
    static son_du_mac_t son;
    static int16_t trames[40000];
    for (int i = 0; i < 40000; i++)
        trames[i] = (int16_t)((uint32_t)i * 977u);
    fson_sample_t forme = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1,
                            .zones = { { .racine = 60, .derniere = 127, .tete = 39000, .boucle = 1000 } } };
    fson_son_t x = { .nom = "Nappe", .patch = &PREREGLAGES[2].patch, .sample = &forme, .zones = { trames } };
    son.n = 0;
    VERIFIER(fson_ecrire(&x, son_du_mac_ajouter, &son) == FSON_OK, "le son du Mac");
    char f[FICHIER_MAX];
    static projet_t q;
    projet_defaut(&q);
    memset(q.nom, 0, sizeof(q.nom));
    strcpy(q.nom, "Moon");
    strcpy(q.samples[2], "nappe");
    // Il y a déjà un « Moon », et cinq autres : la liste descend jusqu'au nouveau.
    static projet_t la;
    la = q;
    la.tempo = 90;
    stockage_enregistrer("", &la, f);
    static const char *const AUTRES[] = { "After", "Demo", "Hangar", "Magnet", "Zinc" };
    for (int i = 0; i < 5; i++)
    {
        strcpy(la.nom, AUTRES[i]);
        stockage_enregistrer("", &la, f);
    }
    const int nb = faux_carte_nb();
    faux_atelier(FAUX_ATELIER_ENVOIE);
    faux_atelier_a(&q, "nappe", son.o, son.n);
    toucher(W_BOUTON, B_SUITE);
    toucher(W_BOUTON, B_DU_MAC);
    int vu = 0, avant = 0;
    for (int i = 0; i < 2000 && atelier_occupe(); i++)
    {
        int pour_cent;
        const int e = atelier_etat(&pour_cent);
        VERIFIER(pour_cent >= avant, "de %d à %d %%", avant, pour_cent);
        avant = pour_cent;
        if (e == ATELIER_ARRIVE && !vu && pour_cent > 40 && ++vu)
        {
            verifier_ecrans();
            cibles_compo("Réglages, Projet, pendant qu'un morceau arrive");
            capture("projet-de-atelier");
            touche(KEY_START);
            VERIFIER(!seq_joue(), "la lecture part pendant que la carte s'écrit");
        }
        attendre(1);
    }
    attendre(1);
    VERIFIER(vu && strstr(ui_essai_message(), "« Moon » reçu du Mac") && faux_atelier_fin() == ARRIVEE_RANGEE, "« %s », %d", ui_essai_message(), faux_atelier_fin());
    static projet_t lu;
    VERIFIER(faux_carte_nb() == nb + 1 && stockage_charger("moon_2", &lu) && lu.tempo == q.tempo && !strcmp(lu.samples[2], "nappe")
             && stockage_charger("moon", &lu) && lu.tempo == 90, "%d projets", faux_carte_nb());
    son_ouvert_t o;
    VERIFIER(stockage_son_ouvrir("nappe", &o) && o.octets == son.n, "son sample n'est pas sur la carte");
    attendre(120);
    verifier_ecrans();
    capture("projet-du-mac");
    // Il est choisi, la croix dessus : Ouvrir l'ouvre, son sample chargé.
    toucher(W_BOUTON, B_CHARGER);
    toucher(W_BOUTON, B_CHARGER);
    attendre(3);
    VERIFIER(!strcmp(C.fichier, "moon_2") && !strcmp(P.nom, "Moon") && P.tempo == q.tempo, "ouvert : « %s », « %s »", C.fichier, P.nom);
    verifier_ecrans();

    titre("Projet › Du Mac : la carte pleine, un morceau illisible, le Mac qui se tait, personne, un ensemble");
    const int combien = faux_carte_nb();
    P.samples[2][0] = 0;
    stockage_son_supprimer("nappe");
    faux_atelier_a(&q, "nappe", son.o, son.n);
    faux_carte_pleine = ENOSPC;
    VERIFIER(strstr(recevoir_du_mac(2000), "pleine") && faux_atelier_fin() == ARRIVEE_CARTE_PLEINE, "« %s »", ui_essai_message());
    faux_atelier_a(&q, "nappe", son.o, son.n);
    faux_carte_pleine = EIO;
    VERIFIER(strstr(recevoir_du_mac(2000), "Échec de l'écriture") && faux_atelier_fin() == ARRIVEE_CARTE_RATE, "« %s »", ui_essai_message());
    faux_carte_pleine = 0;
    la = q;
    la.version = PROJET_VERSION + 1;
    faux_atelier_a(&la, NULL, NULL, 0);
    VERIFIER(strstr(recevoir_du_mac(2000), "ne sait pas le lire") && faux_atelier_fin() == ARRIVEE_REFUSEE, "« %s »", ui_essai_message());
    faux_atelier(FAUX_ATELIER_ENVOIE_ET_SE_TAIT);
    faux_atelier_a(&q, "nappe", son.o, son.n);
    VERIFIER(strstr(recevoir_du_mac(2000), "ne répond plus"), "« %s »", ui_essai_message());
    VERIFIER(faux_carte_nb() == combien && !stockage_son_ouvrir("nappe", &o), "il en reste sur la carte");
    faux_atelier(FAUX_ATELIER_ENVOIE);
    faux_atelier_a(&q, NULL, NULL, 0);
    VERIFIER(ensemble_mener(false), "l'ensemble ne part pas");
    VERIFIER(strstr(recevoir_du_mac(5), "Quitte d'abord") && !atelier_occupe(), "« %s »", ui_essai_message());
    ensemble_quitter();
    attendre(2);
    toucher(W_BOUTON, B_SUITE);
    faux_carte(false);
    VERIFIER(strstr(recevoir_du_mac(5), "Pas de carte") && !atelier_occupe(), "« %s »", ui_essai_message());
    faux_carte(true);
    faux_atelier(FAUX_ATELIER_ABSENT);
    attendre(2);
    verifier_ecrans();
}

static void essai_reseau(void)
{
    titre("Réglages › MIDI : Wi-Fi et session (simulés)");
    demarrer();
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_MIDI);
    toucher(W_BOUTON, B_WIFI);
    VERIFIER(ui_essai_page() == PAGE_WIFI, "Réseaux n'ouvre pas la page Wi-Fi");
    attendre(2);
    verifier_ecrans();
    capture("wifi");
    // Seulement les réseaux joignables : ni Box-Maison (WPA2, pas en WFC), ni
    // Box-Rapide (pas en 802.11b).
    VERIFIER(present(W_AP, 0) && present(W_AP, 1) && !present(W_AP, 2),
             "la liste montre autre chose que les deux réseaux joignables");
    toucher(W_AP, 1);           // protégé, mais réglé en WFC
    VERIFIER(ui_essai_page() == PAGE_REGLAGES && C.wifi == 1 && strcmp(C.ssid, "Vieux-routeur") == 0,
             "le réseau réglé en WFC n'est pas rejoint (%s)", C.ssid);
    toucher(W_BOUTON, B_WIFI);
    toucher(W_BOUTON, B_CHERCHER);
    attendre(2);
    toucher(W_AP, 0);
    VERIFIER(ui_essai_page() == PAGE_REGLAGES && reseau_etat() == WIFI_CONNECTE && C.wifi == 2
                 && strcmp(C.ssid, "Studio-DS") == 0,
             "le réseau ouvert n'est pas rejoint (%s)", C.ssid);
    toucher(W_BOUTON, B_SESSION);
    VERIFIER(reseau_rtp()->etat == RTP_CONNECTE, "la session ne s'ouvre pas");
    uint8_t note[3] = { 0x90, 60, 90 }, horloge = 0xF8;
    seq_midi_recu(note, 3);
    seq_midi_recu(&horloge, 1);
    attendre(3);
    verifier_ecrans();
    capture("reglages-midi-connecte");
    toucher(W_BOUTON, B_SESSION);
    VERIFIER(reseau_rtp()->etat == RTP_ARRET, "la session ne se ferme pas");

    titre("Économie : sans MIDI, le Wi-Fi se met en veille, et revient avec le MIDI");
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_SYNTHE;
    P.batterie.sortie = SORTIE_SYNTHE;
    P.horloge = 0;
    P.envoi_horloge = 0;
    C.wifi = 2;
    C.automatique = 1;
    reseau_demarrer(&C);
    // Sur la page MIDI, on règle : rien ne se coupe.
    attendre(660);
    VERIFIER(reseau_etat() == WIFI_CONNECTE, "coupé pendant le réglage de la session (%s)", reseau_texte());
    toucher(W_ONGLET, PAGE_PAS);
    attendre(590);
    VERIFIER(reseau_etat() == WIFI_CONNECTE, "coupé avant 10 s (%s)", reseau_texte());
    attendre(20);
    VERIFIER(reseau_etat() == WIFI_VEILLE && reseau_rtp()->etat == RTP_ARRET, "pas en veille après 10 s : %s",
             reseau_texte());
    verifier_ecrans();
    capture("economie-veille");
    // Une piste qui sort en MIDI : le Wi-Fi et la session reviennent.
    P.pistes[PISTE_MELODIE].sortie = SORTIE_SYNTHE | SORTIE_MIDI;
    attendre(2);
    VERIFIER(reseau_etat() == WIFI_CONNECTE && reseau_rtp()->etat == RTP_CONNECTE, "pas revenu : %s",
             reseau_texte());
    // Wi-Fi fixe : plus de veille.
    P.pistes[PISTE_MELODIE].sortie = SORTIE_SYNTHE;
    C.wifi_fixe = 1;
    attendre(700);
    VERIFIER(reseau_etat() == WIFI_CONNECTE, "en veille malgré « Wi-Fi fixe »");
    C.wifi_fixe = 0;
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_MIDI);
    attendre(2);
    capture("economie-midi");
    reseau_couper();
    C.automatique = 0;

    titre("Réglages › Lecture : le casque passe de stéréo à son + clic, puis séparé, et revient");
    toucher(W_SECTION, SECTION_LECTURE);
    VERIFIER(C.sortie_jack == CASQUE_STEREO && synthe_casque_mode() == CASQUE_STEREO, "casque au départ : %d, %d",
             C.sortie_jack, synthe_casque_mode());
    toucher(W_CHAMP, F_JACK);
    attendre(2);
    verifier_ecrans();
    VERIFIER(C.sortie_jack == CASQUE_CLIC && synthe_casque_mode() == CASQUE_CLIC, "casque : %d, synthé %d",
             C.sortie_jack, synthe_casque_mode());
    capture("reglages-casque");
    toucher(W_CHAMP, F_JACK);
    attendre(2);
    verifier_ecrans();
    VERIFIER(C.sortie_jack == CASQUE_SEPARE && synthe_casque_mode() == CASQUE_SEPARE, "casque : %d, synthé %d",
             C.sortie_jack, synthe_casque_mode());
    capture("reglages-casque-separe");
    {
        // Gardé sur la carte : relu tel quel ; une valeur inconnue revient en stéréo.
        config_t lu;
        VERIFIER(config_lire(&lu) && lu.sortie_jack == CASQUE_SEPARE, "la carte garde le casque à %d",
                 lu.sortie_jack);
        config_t abime = C;
        abime.sortie_jack = 3;
        config_ecrire(&abime);
        VERIFIER(config_lire(&lu) && lu.sortie_jack == CASQUE_STEREO, "un casque à 3 relu à %d", lu.sortie_jack);
        abime.sortie_jack = 255;
        config_ecrire(&abime);
        VERIFIER(config_lire(&lu) && lu.sortie_jack == CASQUE_STEREO, "un casque à 255 relu à %d", lu.sortie_jack);
        config_ecrire(&C);
    }
    toucher(W_CHAMP, F_JACK);
    attendre(2);
    verifier_ecrans();
    VERIFIER(C.sortie_jack == CASQUE_STEREO && synthe_casque_mode() == CASQUE_STEREO,
             "le casque ne revient pas en stéréo (%d, %d)", C.sortie_jack, synthe_casque_mode());

    titre("Réglages › Lecture : le swing se règle au pour-cent");
    int sw = P.swing;
    toucher(W_CHAMP, F_SWING);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_RIGHT, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.swing == sw + 1, "swing %d au lieu de %d", P.swing, sw + 1);
    verifier_ecrans();

    titre("Réglages › Lecture : un seul instrument pour les quatre pistes");
    toucher(W_CHAMP, F_SOLO);
    attendre(2);
    verifier_ecrans();
    VERIFIER(P.solo == 1 && synthe_est_solo() && synthe_voix_du_mode() == NB_VOIX_SOLO,
             "un seul instrument : projet %d, synthé %d, %d voix", P.solo, synthe_est_solo(), synthe_voix_du_mode());
    capture("reglages-sons");

    titre("Son : un seul instrument, la page règle celui de la première piste");
    toucher(W_ONGLET, PAGE_SON);
    toucher(W_PISTE, PISTE_ARPEGE);
    toucher(W_GROUPE, NB_GROUPES - 1);
    toucher(W_BOUTON, B_SOUS_PAGE + 1);
    attendre(2);
    verifier_ecrans();
    capture("son-plus-instrument");
    int u2 = P.pistes[PISTE_ARPEGE].patch.p[P_UNISSON];
    toucher(W_CHAMP, F_PARAM + P_UNISSON);     // un choix court : le toucher l'avance déjà
    int u0 = P.pistes[0].patch.p[P_UNISSON];
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_RIGHT, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.pistes[0].patch.p[P_UNISSON] == u0 + 1 && P.pistes[PISTE_ARPEGE].patch.p[P_UNISSON] == u2,
             "unisson : instrument %d (était %d), arpège %d (était %d)", P.pistes[0].patch.p[P_UNISSON], u0,
             P.pistes[PISTE_ARPEGE].patch.p[P_UNISSON], u2);
    verifier_ecrans();
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_CHAMP, F_SOLO);
    VERIFIER(P.solo == 0 && !synthe_est_solo() && synthe_voix_du_mode() == NB_VOIX, "retour à un son par piste");
    toucher(W_ONGLET, PAGE_SON);
    attendre(2);
    verifier_ecrans();
    capture("son-plus-arpege");
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_MIDI);

    titre("Réglages › MIDI : le Mac invite la DS, son adresse est retenue");
    uint8_t ip_mac[4] = { 192, 168, 1, 69 };
    faux_mac_invite(ip_mac, 5004);
    attendre(2);
    verifier_ecrans();
    VERIFIER(!memcmp(C.ip, ip_mac, 4) && C.port == 5004, "adresse du Mac : %u.%u.%u.%u : %u", C.ip[0], C.ip[1],
             C.ip[2], C.ip[3], C.port);
    VERIFIER(strstr(ui_essai_message(), "192.168.1.69") != NULL, "message « %s »", ui_essai_message());
    capture("reglages-mac-invite");
}

static void essai_couleurs(void)
{
    titre("Réglages › Écran : la couleur d'accent, gardée sur la carte");
    demarrer();
    VERIFIER(palette_choisie() == PALETTE_ROSE && C.accent == 0, "au départ : palette %d, accent %d",
             palette_choisie(), C.accent);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ECRAN);
    static const char *const NOMS[NB_PALETTES] = { "rose", "lilas", "menthe", "citron" };
    for (int n = NB_PALETTES - 1; n >= 0; n--)
    {
        toucher(W_COULEUR, n);
        attendre(2);
        config_t lu;
        VERIFIER(palette_choisie() == n && C.accent == n && PAL.accent == palette_accent(n)
                 && PAL.piste[PISTE_ACCORDS] == palette_accent(n), "couleur %d : palette %d, accent %d", n,
                 palette_choisie(), C.accent);
        VERIFIER(config_lire(&lu) && lu.accent == n, "couleur %d pas gardée sur la carte (%d)", n, lu.accent);
        verifier_ecrans();
        char nom[40];
        snprintf(nom, sizeof(nom), "reglages-ecran-%s", NOMS[n]);
        capture(nom);
        // L'écran Pas dans cette couleur (la toile les montre côte à côte)
        toucher(W_ONGLET, PAGE_PAS);
        attendre(2);
        verifier_ecrans();
        snprintf(nom, sizeof(nom), "pas-%s", NOMS[n]);
        capture(nom);
        toucher(W_ONGLET, PAGE_REGLAGES);
        VERIFIER(ui_essai_section() == SECTION_ECRAN, "revenu en section %d", ui_essai_section());
    }
    titre("Réglages › Écran : au démarrage, la couleur gardée (rose si elle est inconnue)");
    C.accent = PALETTE_MENTHE;
    ui_init(&P, &C);
    VERIFIER(palette_choisie() == PALETTE_MENTHE, "démarré en palette %d au lieu de menthe", palette_choisie());
    attendre(100);
    verifier_ecrans();
    C.accent = 9;
    ui_init(&P, &C);
    VERIFIER(palette_choisie() == PALETTE_ROSE, "accent inconnu : palette %d au lieu de rose", palette_choisie());
    C.accent = 0;
    attendre(2);
    verifier_ecrans();
}

static void essai_processeur(void)
{
    titre("Réglages › Lecture : le processeur, léger (8 voix) ou normal (12) sur la DS, gardé dans ses réglages");
    demarrer();
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_LECTURE);
    attendre(2);
    VERIFIER(present(W_CHAMP, F_PROC) && C.processeur == PROC_DEFAUT && synthe_voix_du_mode() == NB_VOIX,
             "au départ : réglage %d, %d voix", C.processeur, synthe_voix_du_mode());
    cibles_compo("Réglages, Lecture, le processeur");
    capture("reglages-lecture");

    // Touché : léger ; le synthé, les réglages sur la carte et le message suivent.
    toucher(W_CHAMP, F_PROC);
    attendre(2);
    verifier_ecrans();
    config_t lu;
    VERIFIER(C.processeur == PROC_LEGER && synthe_voix_du_mode() == NB_VOIX_LEGER && config_lire(&lu)
                 && lu.processeur == PROC_LEGER,
             "léger : réglage %d, %d voix, gardé %d", C.processeur, synthe_voix_du_mode(), lu.processeur);
    VERIFIER(strstr(ui_essai_message(), "léger") && strstr(ui_essai_message(), "8 voix"), "message « %s »",
             ui_essai_message());
    capture("reglages-processeur-leger");
    toucher(W_CHAMP, F_SOLO);
    attendre(2);
    verifier_ecrans();
    VERIFIER(synthe_voix_du_mode() == NB_VOIX_LEGER_SOLO, "léger, un seul instrument : %d voix", synthe_voix_du_mode());
    toucher(W_CHAMP, F_SOLO);

    // Au démarrage, le processeur gardé.
    ui_init(&P, &C);
    VERIFIER(synthe_voix_du_mode() == NB_VOIX_LEGER, "redémarré : %d voix", synthe_voix_du_mode());
    attendre(100);
    verifier_ecrans();
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_LECTURE);
    attendre(2);

    // Retouché : normal ; pas de maximum sur la DS, on revient au léger.
    toucher(W_CHAMP, F_PROC);
    attendre(2);
    VERIFIER(C.processeur == PROC_NORMAL && synthe_voix_du_mode() == NB_VOIX, "normal : réglage %d, %d voix",
             C.processeur, synthe_voix_du_mode());
    toucher(W_CHAMP, F_PROC);
    VERIFIER(C.processeur == PROC_LEGER, "après le normal, sur la DS : %d", C.processeur);
    toucher(W_CHAMP, F_PROC);
    verifier_ecrans();

    // Le casque dit ce qu'il fait : l'aide de la page n'a plus la place.
    toucher(W_CHAMP, F_JACK);
    VERIFIER(C.sortie_jack == CASQUE_CLIC && strstr(ui_essai_message(), "clic"), "casque %d : « %s »", C.sortie_jack,
             ui_essai_message());
    toucher(W_CHAMP, F_JACK);
    VERIFIER(C.sortie_jack == CASQUE_SEPARE && strstr(ui_essai_message(), "batterie"), "casque %d : « %s »",
             C.sortie_jack, ui_essai_message());
    toucher(W_CHAMP, F_JACK);
    attendre(2);
    verifier_ecrans();
    VERIFIER(C.sortie_jack == CASQUE_STEREO, "le casque ne revient pas en stéréo : %d", C.sortie_jack);
}

// Le Lab, sur la DS : une autre ROM, que lance le bas de Réglages › Écran.
static void essai_autre_jeu(void)
{
    titre("Réglages › Écran : passer à TakoTakt Lab, sur la DS seulement");
    demarrer();
    faux_autre_jeu(false, true, AUTRE_PRET);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ECRAN);
    attendre(2);
    verifier_ecrans();
    VERIFIER(!present(W_BOUTON, B_AUTRE_JEU), "un bouton vers le Lab là où il n'y a pas d'autre ROM");
    faux_autre_jeu(true, true, AUTRE_PRET);
    attendre(2);
    verifier_ecrans();
    VERIFIER(present(W_BOUTON, B_AUTRE_JEU), "pas de bouton vers le Lab sur la DS");
    cibles_compo("Réglages, Écran, sur la DS");

    // Un projet retouché, pas enregistré : il part tel quel, l'écran l'a dit avant.
    const int departs = faux_autre_jeu_departs();
    P.tempo = 151;
    toucher(W_BOUTON, B_AUTRE_JEU);
    VERIFIER(strstr(ui_essai_message(), "s'ouvre") && faux_autre_jeu_departs() == departs, "touché : « %s », %d départs",
             ui_essai_message(), faux_autre_jeu_departs() - departs);
    verifier_ecrans();
    capture("reglages-vers-le-lab");
    // Le temps qu'on parte, rien ne se touche.
    touche(KEY_START);
    VERIFIER(!seq_joue(), "START pendant qu'on part : la lecture");
    attendre(12);
    VERIFIER(faux_autre_jeu_departs() == departs + 1, "%d départs", faux_autre_jeu_departs() - departs);
    projet_t au_retour;
    VERIFIER(faux_reprise() && faux_reprise()->tempo == 151 && stockage_reprise(&au_retour) && au_retour.tempo == 151
             && !stockage_reprise(&au_retour), "le projet du retour");
    verifier_ecrans();

    // En lecture, il demande ; puis tout se tait, le Mac ne garde aucune note.
    toucher(W_ONGLET, PAGE_PAS);
    touche(KEY_START);
    attendre(30);
    VERIFIER(seq_joue(), "pas en lecture");
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_BOUTON, B_AUTRE_JEU);
    VERIFIER(seq_joue() && strstr(ui_essai_message(), "Appuie encore"), "en lecture : « %s »", ui_essai_message());
    toucher(W_BOUTON, B_AUTRE_JEU);
    VERIFIER(!seq_joue(), "la lecture continue");
    attendre(12);
    VERIFIER(faux_autre_jeu_departs() == departs + 2 && faux_notes_midi_tenues() == 0, "%d départs, %d notes tenues",
             faux_autre_jeu_departs() - departs, faux_notes_midi_tenues());
    stockage_reprise(&au_retour);

    // Pendant un envoi à l'Atelier, de même : il demande, puis l'envoi s'arrête.
    C.wifi = 2;
    strcpy(C.ssid, "Studio-DS");
    faux_atelier(FAUX_ATELIER_ABSENT);
    toucher(W_SECTION, SECTION_PROJET);
    toucher(W_BOUTON, B_AU_MAC);
    attendre(3);
    VERIFIER(atelier_occupe(), "pas d'envoi : %d", atelier_etat(NULL));
    toucher(W_SECTION, SECTION_ECRAN);
    toucher(W_BOUTON, B_AUTRE_JEU);
    VERIFIER(atelier_occupe() && strstr(ui_essai_message(), "L'envoi au Mac"), "pendant un envoi : « %s »", ui_essai_message());
    verifier_ecrans();
    toucher(W_BOUTON, B_AUTRE_JEU);
    VERIFIER(!atelier_occupe(), "l'envoi continue");
    attendre(12);
    VERIFIER(faux_autre_jeu_departs() == departs + 3, "après un envoi : %d départs", faux_autre_jeu_departs() - departs);
    stockage_reprise(&au_retour);

    // Ce qui empêche de partir se dit, et rien n'est quitté.
    static const struct
    {
        bool carte, la;
        int lu;
        const char *dit;
    } REFUS[] = {
        { false, true, AUTRE_PRET, "Pas de carte" },
        { true, false, AUTRE_PRET, "n'est pas sur la carte" },
        { true, true, AUTRE_ILLISIBLE, "ne se lit pas" },
        { true, true, AUTRE_MEMOIRE, "Pas assez de mémoire" },
    };
    for (unsigned i = 0; i < sizeof(REFUS) / sizeof(REFUS[0]); i++)
    {
        faux_carte(REFUS[i].carte);
        faux_autre_jeu(true, REFUS[i].la, REFUS[i].lu);
        toucher(W_BOUTON, B_AUTRE_JEU);
        attendre(12);
        verifier_ecrans();
        VERIFIER(strstr(ui_essai_message(), REFUS[i].dit) && faux_autre_jeu_departs() == departs + 3 && !faux_reprise(),
                 "« %s » au lieu de « %s »", ui_essai_message(), REFUS[i].dit);
        // La console répond encore.
        touche(KEY_START);
        VERIFIER(seq_joue(), "plus de lecture après « %s »", REFUS[i].dit);
        touche(KEY_START);
    }
    faux_carte(true);
    faux_autre_jeu(true, true, AUTRE_PRET);
}

// Le nombre de recherches et d'installations demandées depuis « c0 », « i0 ».
static bool demandes(int c0, int i0, int c, int i)
{
    int fc, fi;
    faux_maj_demandes(&fc, &fi);
    return fc - c0 == c && fi - i0 == i;
}

static void essai_mise_a_jour(void)
{
    titre("Réglages › Écran : la version de l'app et sa mise à jour, sur l'iPhone seulement");
    demarrer();
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ECRAN);
    attendre(2);
    VERIFIER(!present(W_BOUTON, B_MAJ), "une mise à jour de l'app sur la DS");

    // L'iPhone : la version de l'app, rien cherché encore. Le bouton arrive,
    // l'écran se redessine en entier.
    int c0, i0;
    faux_maj_demandes(&c0, &i0);
    faux_maj(MAJ_ATTENTE, 215, 0);
    attendre(2);
    verifier_ecrans();
    VERIFIER(present(W_BOUTON, B_MAJ), "pas de bouton Chercher sur l'iPhone");
    cibles_compo("Réglages, Écran, sur l'iPhone");
    capture("reglages-app");

    // Chercher : une demande, puis plus rien tant que la recherche dure.
    toucher(W_BOUTON, B_MAJ);
    VERIFIER(demandes(c0, i0, 1, 0), "Chercher : pas une recherche demandée");
    attendre(2);
    verifier_ecrans();
    capture("reglages-app-recherche");
    toucher(W_BOUTON, B_MAJ);
    VERIFIER(demandes(c0, i0, 1, 0), "Chercher pendant la recherche : une autre demande");

    // Ce que GitHub répond : rien de plus récent, aucune version, pas de
    // réponse ; après chacune, on peut chercher encore.
    static const struct
    {
        int etat;
        uint32_t nouvelle;
        const char *nom;
    } REPONSES[] = {
        { MAJ_A_JOUR, 215, "reglages-app-a-jour" },
        { MAJ_AUCUNE, 0, "reglages-app-aucune" },
        { MAJ_ECHEC, 0, "reglages-app-echec" },
    };
    for (int k = 0; k < 3; k++)
    {
        faux_maj(REPONSES[k].etat, 215, REPONSES[k].nouvelle);
        attendre(2);
        verifier_ecrans();
        capture(REPONSES[k].nom);
        toucher(W_BOUTON, B_MAJ);
        VERIFIER(demandes(c0, i0, 2 + k, 0), "%s : Chercher ne relance pas la recherche", REPONSES[k].nom);
    }

    // Une plus récente : Installer, une demande, puis plus rien tant
    // qu'iOS a la main.
    faux_maj(MAJ_NOUVELLE, 215, 218);
    attendre(2);
    verifier_ecrans();
    capture("reglages-app-nouvelle");
    toucher(W_BOUTON, B_MAJ);
    VERIFIER(demandes(c0, i0, 4, 1), "Installer : pas une installation demandée");
    attendre(2);
    verifier_ecrans();
    capture("reglages-app-installation");
    toucher(W_BOUTON, B_MAJ);
    VERIFIER(demandes(c0, i0, 4, 1), "Installer pendant l'installation : une autre demande");

    // Une app compilée à part (version 0) : n'importe quelle version publiée
    // est plus récente.
    faux_maj(MAJ_NOUVELLE, 0, 218);
    attendre(2);
    verifier_ecrans();
    capture("reglages-app-travail");

    // Revenu à la DS : le bouton s'en va, les deux lignes sur la couleur reviennent.
    faux_maj(MAJ_ABSENTE, 0, 0);
    attendre(2);
    verifier_ecrans();
    VERIFIER(!present(W_BOUTON, B_MAJ), "le bouton de mise à jour reste sur la DS");
}


// Live : un set, du début à la fin

// Joue jusqu'à l'impulsion entendue t.
static void jouer_jusqu_a(uint32_t t)
{
    for (int i = 0; i < 2000 && seq_impulsion() < t; i++)
        attendre(1);
}

static uint32_t mesure_suivante(void)
{
    return (seq_impulsion() / (PPQN * 4) + 1) * PPQN * 4;
}

static void essai_live(void)
{
    titre("Live : à l'arrêt, les scènes ; en choisir une la met en place");
    demarrer();
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_LIVE && ui_essai_page() == PAGE_JOUER, "R : mode %d, page %d", ui_essai_mode(),
             ui_essai_page());
    verifier_ecrans();
    capture("live-jouer-arret");
    toucher(W_ONGLET, 1);
    VERIFIER(ui_essai_page() == PAGE_SCENES, "l'onglet Scènes : page %d", ui_essai_page());
    verifier_ecrans();
    capture("live-1-preparer");
    toucher(W_SCENE, 1);
    VERIFIER(ui_essai_scene() == 1 && projet_jouent(&P) == P.scenes[1].jouent, "le couplet choisi : scène %d, joue %02X",
             ui_essai_scene(), projet_jouent(&P));
    toucher(W_SCENE, 0);
    VERIFIER(ui_essai_scene() == 0 && projet_jouent(&P) == P.scenes[0].jouent, "l'intro choisie : joue %02X",
             projet_jouent(&P));

    titre("Live › Scènes : le tempo, taper, quand une scène part, le cycle");
    int tempo = P.tempo;
    toucher(W_BOUTON, B_TEMPO_PLUS);
    toucher(W_BOUTON, B_TEMPO_PLUS);
    toucher(W_BOUTON, B_TEMPO_MOINS);
    VERIFIER(P.tempo == tempo + 1, "tempo %d au lieu de %d", P.tempo, tempo + 1);
    int x, y;
    ui_essai_centre(W_BOUTON, B_TAPER, &x, &y);
    for (int k = 0; k < 4; k++)
    {
        image(0, true, x, y);
        image(0, false, x, y);
        attendre(28);       // une frappe toutes les 30 images : 120 BPM
    }
    VERIFIER(P.tempo == 120, "taper à 120 : %d", P.tempo);
    toucher(W_BOUTON, B_DEPART + DEPART_4);
    VERIFIER(P.depart == DEPART_4, "départ %d", P.depart);
    toucher(W_BOUTON, B_DEPART + DEPART_MESURE);
    toucher(W_BOUTON, B_CYCLE_PLUS);
    VERIFIER(P.scenes[0].cycle == 12, "cycle de l'intro : %d", P.scenes[0].cycle);
    toucher(W_BOUTON, B_CYCLE_MOINS);
    toucher(W_BOUTON, B_CYCLE_MOINS);
    VERIFIER(P.scenes[0].cycle == 4, "cycle de l'intro : %d", P.scenes[0].cycle);
    toucher(W_BOUTON, B_CYCLE_PLUS);
    verifier_ecrans();

    titre("Live › Scènes : ajouter une scène, la nommer, la supprimer");
    toucher(W_SCENE, 7);
    VERIFIER(P.nb_scenes == 7 && ui_essai_scene() == 6 && P.scenes[6].jouent == projet_jouent(&P)
             && !strcmp(P.scenes[6].nom, "Scène 7"), "%d scènes, la %d choisie, « %s »", P.nb_scenes,
             ui_essai_scene(), P.scenes[6].nom);
    toucher(W_BOUTON, B_RENOMMER_SCENE);
    VERIFIER(ui_essai_page() == PAGE_CLAVIER && ui_essai_mode() == MODE_LIVE, "Renommer : page %d", ui_essai_page());
    taper("solo de basse");
    verifier_ecrans();
    capture("live-renommer");
    toucher(W_BOUTON, B_CLAVIER_OK);
    VERIFIER(ui_essai_page() == PAGE_SCENES && !strcmp(P.scenes[6].nom, "Solo de bas"),
             "le nom coupé à 11 octets : « %s », page %d", P.scenes[6].nom, ui_essai_page());
    toucher(W_BOUTON, B_RENOMMER_SCENE);
    toucher(W_BOUTON, B_SUPPR_SCENE);
    VERIFIER(P.nb_scenes == 7, "supprimée sans confirmer");
    toucher(W_BOUTON, B_SUPPR_SCENE);
    VERIFIER(P.nb_scenes == 6 && ui_essai_scene() == 5 && ui_essai_page() == PAGE_SCENES,
             "%d scènes, la %d choisie, page %d", P.nb_scenes, ui_essai_scene(), ui_essai_page());
    toucher(W_SCENE, 0);
    verifier_ecrans();

    titre("Live : START lance la scène choisie ; Suivante attend la mesure");
    toucher(W_ONGLET, 0);
    P.pistes[PISTE_MELODIE].muet = 1;       // un écart : START remet la scène
    touche(KEY_START);
    VERIFIER(seq_joue() && projet_jouent(&P) == P.scenes[0].jouent, "START : joue %d, %02X", seq_joue(),
             projet_jouent(&P));
    jouer_jusqu_a(PPQN * 4 * 2 + PPQN * 2);
    verifier_ecrans();
    capture("live-2-lancer");
    toucher(W_BOUTON, B_SUIVANTE);
    VERIFIER(seq_scene_en_attente() == 1 && seq_scene_jouee() == 0, "Suivante : attente %d, scène %d",
             seq_scene_en_attente(), seq_scene_jouee());
    attendre(4);
    verifier_ecrans();
    capture("live-3-enchainer");
    jouer_jusqu_a(mesure_suivante() + 2);
    VERIFIER(seq_scene_jouee() == 1 && ui_essai_scene() == 1 && projet_jouent(&P) == P.scenes[1].jouent,
             "à la mesure : scène %d, choisie %d, joue %02X", seq_scene_jouee(), ui_essai_scene(), projet_jouent(&P));
    touche(KEY_RIGHT);
    touche(KEY_RIGHT);
    VERIFIER(seq_scene_en_attente() == SCENE_AUCUNE, "→ deux fois : rien n'attend (%d)", seq_scene_en_attente());
    touche(KEY_RIGHT);
    jouer_jusqu_a(mesure_suivante() + 2);
    VERIFIER(seq_scene_jouee() == 2, "→ : le refrain (%d)", seq_scene_jouee());

    titre("Live : couper un pad à la mesure, un autre tout de suite (L), revenir à la scène");
    toucher(W_PAD, COUPURE_FUT + FUT_CHARLEY);
    VERIFIER(seq_coupures_en_attente() == 1u << (COUPURE_FUT + FUT_CHARLEY), "le charley attend (%x)",
             seq_coupures_en_attente());
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_PAD, PISTE_BASSE);
    image(0, false, 0, 0);
    VERIFIER(P.pistes[PISTE_BASSE].muet && ui_essai_page() == PAGE_JOUER, "L + la basse : coupée %d, page %d",
             P.pistes[PISTE_BASSE].muet, ui_essai_page());
    attendre(2);
    verifier_ecrans();
    capture("live-4-varier");
    toucher(W_BOUTON, B_REVENIR);
    jouer_jusqu_a(mesure_suivante() + 2);
    VERIFIER(projet_jouent(&P) == JOUENT_TOUT && seq_coupures_en_attente() == 0, "revenu : joue %02X, attente %x",
             projet_jouent(&P), seq_coupures_en_attente());

    titre("Live : garder dans la scène ce qui joue");
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_PAD, PISTE_ARPEGE);
    image(0, false, 0, 0);
    toucher(W_BOUTON, B_GARDER);
    VERIFIER(P.scenes[2].jouent == (JOUENT_TOUT & ~(1 << PISTE_ARPEGE)), "le refrain garde %02X", P.scenes[2].jouent);
    image(KEY_L, false, 0, 0);
    toucher_en_tenant(KEY_L, W_PAD, PISTE_ARPEGE);
    image(0, false, 0, 0);
    toucher(W_BOUTON, B_GARDER);

    titre("Live : un pad tenu fait le solo, lâché il finit");
    ui_essai_centre(W_PAD, PISTE_MELODIE, &x, &y);
    for (int i = 0; i < 30; i++)
        image(0, true, x, y);
    VERIFIER(seq_solo_cible() == PISTE_MELODIE, "solo %d", seq_solo_cible());
    verifier_ecrans();
    capture("live-solo");
    image(0, false, x, y);
    VERIFIER(seq_solo_cible() == -1 && !P.pistes[PISTE_MELODIE].muet, "lâché : solo %d, mélodie coupée %d",
             seq_solo_cible(), P.pistes[PISTE_MELODIE].muet);

    titre("Live › Gestes : Break (Y) coupe le kick et la basse, lâché ils reviennent sur le 1");
    toucher(W_ONGLET, 2);
    image(KEY_Y, false, 0, 0);
    VERIFIER(P.pistes[PISTE_BASSE].muet && (P.batterie.muets & 1 << FUT_KICK), "Break : basse %d, fûts %d",
             P.pistes[PISTE_BASSE].muet, P.batterie.muets);
    image(KEY_Y | KEY_X, false, 0, 0);
    ui_essai_centre(W_XY, 0, &x, &y);
    image(KEY_Y | KEY_X, true, x + 40, y - 30);
    image(KEY_Y | KEY_X, true, x + 50, y - 36);
    const patch_t *pa = synthe_lire_patch(PISTE_ACCORDS), *pb = synthe_lire_patch(PISTE_BASSE);
    int coupure = P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE] + 33;
    if (coupure > PARAMS[P_COUPURE].max)
        coupure = PARAMS[P_COUPURE].max;
    VERIFIER(pa->p[P_COUPURE] == coupure
             && pb->p[P_COUPURE] == P.pistes[PISTE_BASSE].patch.p[P_COUPURE],
             "le filtre : accords %d (projet %d), basse %d (projet %d)", pa->p[P_COUPURE],
             P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE], pb->p[P_COUPURE], P.pistes[PISTE_BASSE].patch.p[P_COUPURE]);
    verifier_ecrans();
    capture("live-5-lacher");
    image(KEY_Y | KEY_X, false, x + 50, y - 36);
    image(KEY_X, false, 0, 0);
    VERIFIER(seq_coupures_en_attente() == ((1u << PISTE_BASSE) | (1u << (COUPURE_FUT + FUT_KICK))),
             "Break lâché : le retour attend la mesure (%x)", seq_coupures_en_attente());
    attendre(2);
    verifier_ecrans();
    capture("live-break-lache");
    image(0, false, 0, 0);
    jouer_jusqu_a(mesure_suivante() + 2);
    attendre(10);
    VERIFIER(!P.pistes[PISTE_BASSE].muet && !(P.batterie.muets & 1 << FUT_KICK)
             && pa->p[P_COUPURE] == P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE],
             "sur le 1 : basse %d, fûts %d ; le filtre revenu à %d (%d)", P.pistes[PISTE_BASSE].muet,
             P.batterie.muets, pa->p[P_COUPURE], P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE]);
    ui_essai_centre(W_GESTE, GESTE_ECHO, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    VERIFIER(pa->p[P_ECHO] == 127 && synthe_lire_patch(PISTE_MELODIE)->p[P_ECHO] == P.pistes[PISTE_MELODIE].patch.p[P_ECHO],
             "Écho tenu : accords %d, mélodie %d", pa->p[P_ECHO], synthe_lire_patch(PISTE_MELODIE)->p[P_ECHO]);
    image(0, false, x, y);
    attendre(1);
    VERIFIER(pa->p[P_ECHO] == P.pistes[PISTE_ACCORDS].patch.p[P_ECHO], "Écho lâché : %d", pa->p[P_ECHO]);
    toucher(W_CIBLE, PISTE_MELODIE);
    VERIFIER(ui_essai_page() == PAGE_GESTES, "page %d", ui_essai_page());
    verifier_ecrans();

    titre("Live › Mixage : le volume suit le doigt, couper une tranche, la batterie entière");
    toucher(W_ONGLET, 3);
    ui_essai_centre(W_CHAMP, F_MIX_VOLUME + PISTE_MELODIE, &x, &y);
    image(0, true, x, 4 + 122 - 58 * 80 / 127);
    image(0, true, x, 4 + 122 - 58 * 82 / 127);
    image(0, false, x, 0);
    int v = P.pistes[PISTE_MELODIE].patch.p[P_VOLUME];
    VERIFIER(v >= 78 && v <= 84 && synthe_lire_patch(PISTE_MELODIE)->p[P_VOLUME] == v, "volume de la mélodie : %d", v);
    ui_essai_centre(W_CHAMP, F_MIX_VOLUME + PISTE_BATTERIE, &x, &y);
    image(0, true, x, 4 + 122 - 58 / 2);
    image(0, false, x, 0);
    VERIFIER(P.batterie.volume >= 60 && P.batterie.volume <= 66, "volume de la batterie : %d", P.batterie.volume);
    toucher(W_BOUTON, B_MIX_COUPER + PISTE_ACCORDS);
    VERIFIER(seq_coupures_en_attente() == 1u << PISTE_ACCORDS, "couper les accords : attente %x",
             seq_coupures_en_attente());
    attendre(2);
    verifier_ecrans();
    capture("live-mixage");
    toucher(W_BOUTON, B_MIX_COUPER + PISTE_ACCORDS);

    titre("Live : sur la dernière scène, Suivante finit le set au premier temps");
    toucher(W_ONGLET, 0);
    for (int sc = 3; sc < P.nb_scenes; sc++)
    {
        touche(KEY_RIGHT);
        jouer_jusqu_a(mesure_suivante() + 2);
    }
    VERIFIER(seq_scene_jouee() == P.nb_scenes - 1, "la dernière scène : %d", seq_scene_jouee());
    attendre(30);
    verifier_ecrans();
    capture("live-6-finir");
    touche(KEY_RIGHT);
    VERIFIER(seq_scene_en_attente() == SCENE_FIN, "la fin du set attend (%d)", seq_scene_en_attente());
    jouer_jusqu_a(mesure_suivante() + 4);
    attendre(2);
    VERIFIER(!seq_joue() && ui_essai_scene() == 0 && projet_jouent(&P) == P.scenes[0].jouent,
             "fini : joue %d, scène %d, %02X", seq_joue(), ui_essai_scene(), projet_jouent(&P));
    verifier_ecrans();
    capture("live-fin");

    titre("Live : START en lecture arrête au premier temps ; encore, tout de suite");
    touche(KEY_START);
    jouer_jusqu_a(PPQN * 2);
    touche(KEY_START);
    VERIFIER(seq_joue() && seq_scene_en_attente() == SCENE_FIN, "START : joue %d, attente %d", seq_joue(),
             seq_scene_en_attente());
    jouer_jusqu_a(mesure_suivante() + 4);
    attendre(2);
    VERIFIER(!seq_joue() && ui_essai_scene() == 0, "arrêté à la mesure : joue %d", seq_joue());
    touche(KEY_START);
    attendre(10);
    touche(KEY_START);
    touche(KEY_START);
    VERIFIER(!seq_joue(), "START deux fois n'arrête pas tout de suite");
    verifier_ecrans();

    titre("Live : les pages se redessinent à l'identique, à chaque couleur");
    for (int c = 0; c < NB_PALETTES; c++)
    {
        C.accent = (uint8_t)c;
        palette_choisir(c);
        zones_oublier(HAUT);
        zones_oublier(BAS);
        for (int o = 0; o < 4; o++)
        {
            toucher(W_ONGLET, o);
            attendre(2);
            verifier_ecrans();
        }
    }
    palette_choisir(0);
    zones_oublier(HAUT);
    zones_oublier(BAS);
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_COMPO, "R : mode %d", ui_essai_mode());
}

// Des milliers d'actions au hasard

static uint32_t graine = 0xC0DE5EED;

static uint32_t hasard(uint32_t n)
{
    return hasard_suivant(&graine) % n;
}

static void essai_hasard(int etapes)
{
    titre("au hasard : touches, stylet, glissés, MIDI reçu");
    demarrer();
    sons_du_lab();
    poser_aurora("Boréale");
    poser_sample("lourd", 700000);
    // Un set qui a déjà trois progressions : une scène qui part change d'accords.
    projet_detacher(&P, 1);
    projet_detacher(&P, 2);
    projet_accords(&P, 1)[1].fond = 7;
    *projet_nb_accords(&P, 2) = 1;
    P.scenes[4].progression = P.scenes[2].progression;
    static const uint32_t TOUCHES[] = { KEY_A, KEY_B, KEY_X, KEY_Y, KEY_L, KEY_R, KEY_SELECT, KEY_START,
                                        KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT };
    int fautes_avant = echecs;
    for (int e = 0; e < etapes && echecs - fautes_avant < 5; e++)
    {
        uint32_t r = hasard(100);
        int n = ui_essai_nb_elements();
        if (r < 45 && n > 0)
        {
            int genre, id, x, y, l, h;
            ui_essai_element_n((int)hasard((uint32_t)n), &genre, &id, &x, &y, &l, &h);
            int px = x + (int)hasard((uint32_t)(l > 0 ? l : 1)), py = y + (int)hasard((uint32_t)(h > 0 ? h : 1));
            snprintf(contexte, sizeof(contexte), "hasard %d : toucher %d/%d", e, genre, id);
            // Parfois longtemps : un pad tenu fait le solo.
            int tenu = hasard(8) == 0 ? 30 : 1 + (int)hasard(3);
            for (int k = 0; k < tenu; k++)
                image(0, true, px, py);
            image(0, false, px, py);
        }
        else if (r < 55 && n > 0)
        {
            int genre, id, x, y, l, h;
            ui_essai_element_n((int)hasard((uint32_t)n), &genre, &id, &x, &y, &l, &h);
            int px = x + l / 2, py = y + h / 2, dx = (int)hasard(81) - 40, dy = (int)hasard(81) - 40;
            snprintf(contexte, sizeof(contexte), "hasard %d : glisser %d/%d", e, genre, id);
            for (int k = 0; k <= 4; k++)
                image(0, true, borner(px + dx * k / 4, 0, 255), borner(py + dy * k / 4, 0, 191));
            image(0, false, px, py);
        }
        else if (r < 75)
        {
            uint32_t k = TOUCHES[hasard(sizeof(TOUCHES) / sizeof(TOUCHES[0]))];
            snprintf(contexte, sizeof(contexte), "hasard %d : touche %x", e, k);
            if (hasard(8) == 0)
            {
                // Une touche tenue : R, l'autre mode le temps de la tenir ;
                // en Live, Y, X et B, les gestes.
                for (int i = 0; i < 30; i++)
                    image(k, false, 0, 0);
                image(0, false, 0, 0);
            }
            else if (hasard(3) == 0)
            {
                uint32_t fl = TOUCHES[8 + hasard(4)];
                image(KEY_A, false, 0, 0);
                for (int i = 0; i < 1 + (int)hasard(4); i++)
                {
                    image(KEY_A | fl, false, 0, 0);
                    image(KEY_A, false, 0, 0);
                }
                image(0, false, 0, 0);
            }
            else
            {
                touche(k);
            }
        }
        else if (r < 85)
        {
            static const uint8_t TEMPS_REEL[4] = { 0xF8, 0xFA, 0xFB, 0xFC };
            uint8_t m[3];
            switch (hasard(4))
            {
                case 0: m[0] = (uint8_t)(0x90 | hasard(16)); m[1] = (uint8_t)hasard(128); m[2] = (uint8_t)hasard(128); break;
                case 1: m[0] = (uint8_t)(0x80 | hasard(16)); m[1] = (uint8_t)hasard(128); m[2] = 0; break;
                case 2: m[0] = (uint8_t)(0xB0 | hasard(16)); m[1] = (uint8_t)hasard(128); m[2] = (uint8_t)hasard(128); break;
                default: m[0] = TEMPS_REEL[hasard(4)]; break;
            }
            snprintf(contexte, sizeof(contexte), "hasard %d : MIDI %02X", e, m[0]);
            seq_midi_recu(m, m[0] >= 0xF8 ? 1 : 3);
            image(0, false, 0, 0);
        }
        else
        {
            snprintf(contexte, sizeof(contexte), "hasard %d : attendre", e);
            attendre(1 + (int)hasard(10));
        }
        // Un rendu parti par hasard (Réglages › Rendus) : le set de la démo dure
        // 72 mesures. Une demi-minute de son suffit ici, le reste s'annule.
        if (rendu_projet_en_cours() && rendu_projet_octets() > 4 * 1024 * 1024)
            rendu_projet_annuler();
        verifier_ecrans();
        verifier_projet();
        // Un seul instrument : 14 voix ; revenu à un son par piste, celles en
        // trop s'éteignent au bloc suivant.
        // (Une machine forte : jusqu'à NB_VOIX_MAX, au processeur maximum.)
        VERIFIER(synthe_voix_actives() <= (VOIX_EN_PLUS ? NB_VOIX_MAX : NB_VOIX_SOLO), "%d voix", synthe_voix_actives());
        VERIFIER(synthe_voix_permises() <= synthe_voix_du_mode(), "%d voix permises", synthe_voix_permises());
        VERIFIER(ui_essai_page() >= 0 && ui_essai_page() <= PAGE_DERNIERE, "page %d", ui_essai_page());
    }
    printf("  %d images jouées\n", images);
    // À la fin, l'arrêt ne laisse aucune note MIDI tenue. Hors de l'ensemble
    // d'abord : un membre suit son chef, qui relancerait la lecture juste
    // après l'arrêt (le faux chef joue toujours).
    if (ensemble_etat() != ENS_E_AUCUN)
        ensemble_quitter();
    if (seq_joue())
        seq_arret();
    attendre(60);       // une écoute d'accord dure une demi-seconde
    VERIFIER(faux_notes_midi_tenues() == 0, "%d notes MIDI tenues après l'arrêt", faux_notes_midi_tenues());
    faux_notes_midi_detail();
    for (int t = 0; t < NB_PISTES; t++)
        printf("    piste %d : canal %d, sortie %d\n", t, P.pistes[t].canal + 1, P.pistes[t].sortie);
}

static void essai_ensemble(void)
{
    titre("Réglages › Ensemble : mener, de faux membres, START pour tous, quitter");
    demarrer();
    C.wifi = 2;
    C.automatique = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    attendre(2);
    verifier_ecrans();
    toucher(W_BOUTON, B_MENER);
    attendre(6);
    VERIFIER(ensemble_etat() == ENS_E_CHEF && seq_role() == ENS_CHEF, "pas chef : %s", ensemble_texte());
    VERIFIER(reseau_etat() == WIFI_ENSEMBLE && reseau_rtp()->etat == RTP_ARRET, "le Wi-Fi et le Mac restent : %s",
             reseau_texte());
    verifier_ecrans();
    capture("ensemble-chef-seul");
    faux_membres(3);
    toucher(W_BOUTON, B_LECTURE);
    attendre(40);
    VERIFIER(seq_joue() && ens_nb_membres(ensemble()) == 3, "joue %d, %d membres", seq_joue(),
             ens_nb_membres(ensemble()));
    VERIFIER(strcmp(ensemble()->membres[3].nom, "Noé") == 0 && ensemble()->membres[1].aller_retour > 0,
             "le troisième membre : « %s »", ensemble()->membres[3].nom);
    // Sans box, pas de miroir : le son reste ici.
    VERIFIER(!present(W_BOUTON, B_SON_ICI), "Son ici chez un chef sans box");
    verifier_ecrans();
    capture("ensemble-chef");

    titre("Réglages › Ensemble : le chef envoie son projet, chaque membre le reçoit tel quel");
    toucher(W_BOUTON, B_ENVOYER);
    VERIFIER(strstr(ui_essai_message(), "Envoi de"), "Envoyer : « %s »", ui_essai_message());
    attendre(1);
    VERIFIER(ensemble_envoi()->actif && envoi_morceaux(ensemble_envoi(), 1) > 0
                 && envoi_morceaux(ensemble_envoi(), 1) < ensemble_envoi()->nb,
             "l'envoi : %d morceaux sur %d", envoi_morceaux(ensemble_envoi(), 1), ensemble_envoi()->nb);
    verifier_ecrans();
    capture("ensemble-chef-envoi");
    attendre(20);
    for (int i = 0; i < 3; i++)
    {
        const envoi_t *r = faux_membre_envoi(i);
        VERIFIER(r->pret && strcmp(r->de, "Tako") == 0 && memcmp(&r->recu, &P, sizeof(P)) == 0,
                 "le membre %d n'a pas le projet (prêt %d)", i + 1, r->pret);
        VERIFIER(ensemble_envoi()->membres[i + 1].etat == ENVOI_RECU, "le membre %d : état %d", i + 1,
                 ensemble_envoi()->membres[i + 1].etat);
    }
    VERIFIER(strstr(ui_essai_message(), "reçu par 3 DS"), "l'envoi fini : « %s »", ui_essai_message());
    verifier_ecrans();
    capture("ensemble-chef-envoye");
    cibles_compo("Réglages, Ensemble, chef");
    // Un membre qui n'entend plus rien : abandonné au bout de 5 s.
    faux_membre_sourd(1);
    toucher(W_BOUTON, B_ENVOYER);
    attendre(ENVOI_ABANDON_MS * 60 / 1000 + 10);
    VERIFIER(ensemble_envoi()->membres[2].etat == ENVOI_PERDU && ensemble_envoi()->membres[3].etat == ENVOI_RECU
                 && strstr(ui_essai_message(), "2 DS sur 3"),
             "un membre sourd : état %d, « %s »", ensemble_envoi()->membres[2].etat, ui_essai_message());
    verifier_ecrans();
    capture("ensemble-chef-pas-recu");
    faux_membre_sourd(-1);
    // Sur la page MIDI, le Wi-Fi attend : l'ensemble a la radio.
    toucher(W_SECTION, SECTION_MIDI);
    toucher(W_BOUTON, B_WIFI);
    VERIFIER(ui_essai_page() == PAGE_REGLAGES && strstr(ui_essai_message(), "ensemble"), "Réseaux : « %s »",
             ui_essai_message());
    attendre(2);
    verifier_ecrans();
    capture("ensemble-midi");
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_QUITTER);
    VERIFIER(ensemble_etat() == ENS_E_CHEF, "quitté sans confirmer, avec trois membres");
    toucher(W_BOUTON, B_QUITTER);
    attendre(6);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN && seq_role() == ENS_SEUL, "pas quitté : %s", ensemble_texte());
    VERIFIER(reseau_etat() == WIFI_CONNECTE, "le Wi-Fi ne revient pas : %s", reseau_texte());
    touche(KEY_START);
    faux_membres(0);

    titre("Réglages › Ensemble : chercher, un chef complet, rejoindre, suivre son tempo et ses accords");
    toucher(W_BOUTON, B_REJOINDRE);
    attendre(6);
    VERIFIER(ensemble_etat() == ENS_E_RECHERCHE, "pas en recherche : %s", ensemble_texte());
    verifier_ecrans();
    capture("ensemble-recherche");
    toucher(W_CHEF, 1);
    VERIFIER(ensemble_etat() == ENS_E_RECHERCHE && strstr(ui_essai_message(), "complet"), "un chef complet : « %s »",
             ui_essai_message());
    toucher(W_CHEF, 0);
    attendre(10);
    VERIFIER(ensemble_etat() == ENS_E_MEMBRE && seq_role() == ENS_MEMBRE && ensemble()->cale, "pas membre : %s",
             ensemble_texte());
    VERIFIER(P.tempo == 124 && P.nb_accords == 4 && memcmp(P.accords, faux_projet_chef()->accords, sizeof(P.accords)) == 0,
             "le tempo (%d) et les accords (%d) du chef", P.tempo, P.nb_accords);
    verifier_ecrans();
    capture("ensemble-membre");

    titre("Réglages › Ensemble : un membre reçoit le projet du chef, le garde, l'ouvre, l'ignore");
    {
        int avant = faux_carte_nb();
        static projet_t a_moi;
        a_moi = P;
        faux_chef_envoie();
        attendre(2);
        int recus, nb;
        VERIFIER(envoi_arrive(ensemble_envoi(), horloge_tops64(), &recus, &nb) && recus < nb, "la réception : %d/%d",
                 recus, nb);
        verifier_ecrans();
        capture("ensemble-membre-reception");
        // À l'écran : la pastille d'attente de la ligne de la réception
        // (la dernière), pas l'aide du membre.
        VERIFIER(dessin_image(BAS)[(140 + 10) * LARGEUR + 13] == C_ATTENTE, "la réception ne se voit pas");
        attendre(8);
        const envoi_t *v = ensemble_envoi();
        VERIFIER(v->pret && strcmp(v->recu.nom, "Boucle de Laz") == 0 && strcmp(v->de, "Laz") == 0,
                 "pas reçu : prêt %d, « %s » de %s", v->pret, v->recu.nom, v->de);
        VERIFIER(strstr(ui_essai_message(), "Projet reçu de Laz"), "reçu : « %s »", ui_essai_message());
        VERIFIER(memcmp(&P, &a_moi, sizeof(P)) == 0, "le projet en cours a changé à la réception");
        verifier_ecrans();
        capture("ensemble-membre-recu");
        cibles_compo("Réglages, Ensemble, projet reçu");
        // Garder : sur la carte, le projet en cours reste.
        toucher(W_BOUTON, B_RECU_GARDER);
        VERIFIER(!v->pret && faux_carte_nb() == avant + 1 && strstr(ui_essai_message(), "gardé")
                     && memcmp(&P, &a_moi, sizeof(P)) == 0,
                 "Garder : %d projets (avant %d), « %s »", faux_carte_nb(), avant, ui_essai_message());
        attendre(2);
        verifier_ecrans();
        // Ouvrir : il remplace le projet en cours (appuyer deux fois).
        faux_chef_envoie();
        attendre(10);
        toucher(W_BOUTON, B_RECU_OUVRIR);
        VERIFIER(v->pret && strcmp(P.nom, a_moi.nom) == 0, "ouvert sans confirmer");
        toucher(W_BOUTON, B_RECU_OUVRIR);
        VERIFIER(!v->pret && memcmp(&P, faux_projet_chef(), sizeof(P)) == 0 && C.fichier[0] == 0
                     && strstr(ui_essai_message(), "ouvert"),
                 "Ouvrir : « %s », « %s »", P.nom, ui_essai_message());
        attendre(2);
        verifier_ecrans();
        // Reçu sur une autre page : le message dit où aller ; Ignorer.
        toucher(W_ONGLET, PAGE_PAS);
        faux_chef_envoie();
        attendre(10);
        VERIFIER(v->pret && strstr(ui_essai_message(), "Réglages › Ensemble"), "reçu ailleurs : « %s »",
                 ui_essai_message());
        toucher(W_ONGLET, PAGE_REGLAGES);
        toucher(W_BOUTON, B_RECU_IGNORER);
        VERIFIER(!v->pret && faux_carte_nb() == avant + 1 && memcmp(&P, faux_projet_chef(), sizeof(P)) == 0,
                 "Ignorer : prêt %d", v->pret);
        attendre(2);
        verifier_ecrans();
        // Le dernier reçu attend encore une fois l'ensemble quitté.
        faux_chef_envoie();
        attendre(10);
    }
    // START demande au chef, qui lance pour tous.
    toucher(W_BOUTON, B_LECTURE);
    VERIFIER(strstr(ui_essai_message(), "chef"), "START d'un membre : « %s »", ui_essai_message());
    attendre(30);
    VERIFIER(seq_joue(), "le membre ne joue pas après le départ du chef");
    verifier_ecrans();
    capture("ensemble-membre-joue");
    // Le tempo et les accords sont ceux du chef.
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_CHAMP, F_TEMPO);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_RIGHT, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(P.tempo == 124 && strstr(ui_essai_message(), "chef"), "le tempo d'un membre a changé : %d", P.tempo);
    toucher(W_ONGLET, PAGE_ACCORDS);
    toucher(W_BOUTON, B_INSERER);
    attendre(2);
    VERIFIER(P.nb_accords == 4 && strstr(ui_essai_message(), "chef"), "un membre a inséré un accord");
    verifier_ecrans();
    capture("ensemble-membre-accords");
    // En Live aussi : le tempo reste celui du chef (boutons et tape), et
    // START lui demande l'arrêt plutôt que d'arrêter à la mesure.
    touche(KEY_R);
    toucher(W_ONGLET, PAGE_SCENES - PAGE_JOUER);
    VERIFIER(ui_essai_mode() == MODE_LIVE && present(W_BOUTON, B_TEMPO_PLUS), "Live › Scènes : mode %d, page %d",
             ui_essai_mode(), ui_essai_page());
    toucher(W_BOUTON, B_TEMPO_PLUS);
    VERIFIER(P.tempo == 124 && strstr(ui_essai_message(), "chef"), "Live : le tempo d'un membre a changé : %d", P.tempo);
    toucher(W_BOUTON, B_TAPER);
    attendre(20);
    toucher(W_BOUTON, B_TAPER);
    VERIFIER(P.tempo == 124 && strstr(ui_essai_message(), "chef"), "Live : le tempo tapé d'un membre : %d", P.tempo);
    verifier_ecrans();
    touche(KEY_START);
    VERIFIER(strstr(ui_essai_message(), "Arrêt demandé au chef"), "START d'un membre en Live : « %s »",
             ui_essai_message());
    attendre(30);
    VERIFIER(!seq_joue(), "l'arrêt demandé au chef n'arrête pas le membre");
    touche(KEY_R);
    VERIFIER(ui_essai_mode() == MODE_COMPO, "R : mode %d", ui_essai_mode());
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_QUITTER);
    attendre(6);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN && seq_role() == ENS_SEUL && P.tempo == 124,
             "après l'ensemble : %s, rôle %d, %d BPM", ensemble_texte(), seq_role(), P.tempo);
    VERIFIER(ensemble_envoi()->pret && present(W_BOUTON, B_RECU_OUVRIR), "le projet reçu n'attend plus, seul");
    verifier_ecrans();
    capture("ensemble-recu-seul");
    cibles_compo("Réglages, Ensemble, seul, projet reçu");
    toucher(W_BOUTON, B_RECU_IGNORER);
    attendre(2);
    VERIFIER(!ensemble_envoi()->pret && present(W_BOUTON, B_MENER), "Ignorer, seul");
    verifier_ecrans();
    reseau_couper();
    C.automatique = 0;

    titre("Réglages › Ensemble par la box : l'adresse du chef, mener et rejoindre sans quitter le Wi-Fi");
    toucher(W_BOUTON, B_PAR_BOX);
    VERIFIER(C.ens_box == 1, "« Par la box » n'est pas allumé");
    attendre(2);
    verifier_ecrans();
    capture("ensemble-box");
    toucher(W_BOUTON, B_MENER);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN && strstr(ui_essai_message(), "Wi-Fi"), "mené sans Wi-Fi : « %s »",
             ui_essai_message());
    C.wifi = 2;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_BOUTON, B_MENER);
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_CHEF && ensemble_par_box() && reseau_etat() == WIFI_CONNECTE
                 && reseau_rtp()->etat == RTP_CONNECTE,
             "chef par la box : %s, Wi-Fi %s, session %d", ensemble_texte(), reseau_texte(), reseau_rtp()->etat);
    faux_membres(2);
    attendre(10);
    // Son ici éteint, sans miroir : cette DS joue encore.
    VERIFIER(present(W_BOUTON, B_SON_ICI), "pas de Son ici chez le chef par la box");
    toucher(W_BOUTON, B_SON_ICI);
    attendre(2);
    VERIFIER(C.muet_miroir && !synthe_est_muet(), "Son ici éteint sans miroir : réglage %d, muet %d", C.muet_miroir,
             synthe_est_muet());
    toucher(W_BOUTON, B_SON_ICI);
    VERIFIER(!C.muet_miroir && strstr(ui_essai_message(), "Son ici"), "Son ici rallumé : %d, « %s »", C.muet_miroir,
             ui_essai_message());
    attendre(2);
    verifier_ecrans();
    capture("ensemble-box-chef");
    // La session du Mac reste là : la page MIDI s'ouvre.
    toucher(W_SECTION, SECTION_MIDI);
    toucher(W_BOUTON, B_WIFI);
    VERIFIER(ui_essai_page() == PAGE_WIFI, "Réseaux refusé par la box");
    touche(KEY_B);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_QUITTER);
    toucher(W_BOUTON, B_QUITTER);
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN && reseau_etat() == WIFI_CONNECTE, "après : %s, Wi-Fi %s", ensemble_texte(),
             reseau_texte());
    faux_membres(0);
    // Rejoindre : sans adresse, refusé ; avec, le chef « Laz ».
    memset(C.chef_ip, 0, 4);
    toucher(W_BOUTON, B_REJOINDRE);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN && strstr(ui_essai_message(), "adresse"), "rejoint sans adresse");
    toucher(W_CHAMP, F_CHEF0);
    for (int i = 0; i < 192; i += 10)
    {
        image(KEY_A, false, 0, 0);
        image(KEY_A | (192 - i >= 10 ? KEY_UP : KEY_RIGHT), false, 0, 0);
    }
    image(0, false, 0, 0);
    VERIFIER(C.chef_ip[0] >= 180, "l'adresse du chef réglée à la croix : %d", C.chef_ip[0]);
    C.chef_ip[0] = 192;
    C.chef_ip[1] = 168;
    C.chef_ip[2] = 1;
    C.chef_ip[3] = 20;
    attendre(2);
    verifier_ecrans();
    capture("ensemble-box-adresse");
    toucher(W_BOUTON, B_REJOINDRE);
    VERIFIER(ensemble_etat() == ENS_E_CONNEXION && strcmp(ensemble()->chef, "192.168.1.20") == 0, "connexion à %s",
             ensemble()->chef);
    attendre(10);
    VERIFIER(ensemble_etat() == ENS_E_MEMBRE && strcmp(ensemble()->chef, "Laz") == 0 && P.tempo == 124,
             "membre par la box : %s, chef %s, %d BPM", ensemble_texte(), ensemble()->chef, P.tempo);
    verifier_ecrans();
    capture("ensemble-box-membre");
    toucher(W_BOUTON, B_QUITTER);
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN, "pas quitté : %s", ensemble_texte());
    C.ens_box = 0;
    reseau_couper();
}

// Le miroir : ce que montre l'écran du bas du chef, sur quelques pages ; puis
// le miroir, qui doit montrer exactement la même chose.
typedef struct
{
    const char *nom;
    int page, mode;
    uint8_t vue[ENS_VUE];
    projet_t p;
    uint16_t bas[HAUTEUR * LARGEUR];
    uint16_t haut[HAUTEUR * LARGEUR];
} page_miroir_t;

static void garder_page(page_miroir_t *g, const char *nom)
{
    attendre(4);
    g->nom = nom;
    g->page = ui_essai_page();
    g->mode = ui_essai_mode();
    memcpy(g->vue, ensemble()->vue, ENS_VUE);
    g->p = P;
    memcpy(g->bas, dessin_image(BAS), sizeof(g->bas));
    memcpy(g->haut, dessin_image(HAUT), sizeof(g->haut));
}

static void essai_miroir(void)
{
    titre("miroir par la box : le chef voit son miroir et lui écrit sa vue, page après page");
    demarrer();
    C.wifi = 2;
    C.ens_box = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    VERIFIER(present(W_BOUTON, B_MIROIR), "pas de bouton Miroir par la box");
    verifier_ecrans();
    capture("miroir-boutons");
    toucher(W_BOUTON, B_MENER);
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_CHEF && ensemble_par_box(), "chef par la box : %s", ensemble_texte());
    faux_membres(1);
    faux_miroir(true);
    attendre(10);
    VERIFIER(ens_nb_miroirs(ensemble()) == 1 && ensemble()->membres[1].miroir && !ensemble()->membres[1].saut,
             "%d miroirs", ens_nb_miroirs(ensemble()));
    VERIFIER(ensemble()->vue[0] == PAGE_REGLAGES, "la vue écrite : page %d", ensemble()->vue[0]);
    VERIFIER(!synthe_est_muet(), "le son ici s'est éteint seul");
    verifier_ecrans();
    capture("miroir-chef");
    // Son ici éteint : un miroir suit, cette DS se tait (gardé dans les
    // réglages). Les pages comparées à celles du miroir le sont ainsi.
    toucher(W_BOUTON, B_SON_ICI);
    attendre(2);
    VERIFIER(C.muet_miroir && synthe_est_muet() && strstr(ui_essai_message(), "miroir"),
             "Son ici éteint, un miroir : réglage %d, muet %d, « %s »", C.muet_miroir, synthe_est_muet(),
             ui_essai_message());
    verifier_ecrans();
    capture("miroir-chef-son-ailleurs");
    static page_miroir_t pages[15];
    int np = 0;
    toucher(W_ONGLET, PAGE_PAS);
    touche(KEY_SELECT);
    toucher(W_PAS, 5);
    garder_page(&pages[np++], "pas");
    toucher(W_ONGLET, PAGE_SON);
    toucher(W_GROUPE, 1);
    garder_page(&pages[np++], "son");
    // Une sous-page d'Env, une de LFO : le miroir montre la même.
    toucher(W_GROUPE, GROUPE_ENV);
    toucher(W_BOUTON, B_SOUS_PAGE + 2);
    garder_page(&pages[np++], "son-env");
    toucher(W_GROUPE, GROUPE_LFO);
    toucher(W_BOUTON, B_SOUS_PAGE + 1);
    garder_page(&pages[np++], "son-lfo");
    toucher(W_GROUPE, 1);
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_PRE_SUIV);
    garder_page(&pages[np++], "sons");
    // La famille Carte : le miroir n'a pas ces sons, il montre ceux du chef.
    toucher(W_BOUTON, B_SONS);
    sons_du_lab();
    toucher(W_BOUTON, B_SONS);
    while (ui_essai_sons() != (NB_PREREGLAGES + 7) / 8)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, 1);
    toucher(W_PREREGLAGE, 1);
    garder_page(&pages[np++], "carte");
    toucher(W_BOUTON, B_SONS);
    garder_page(&pages[np++], "carte-patch");
    // Le préréglage enregistré tel quel : le nom qu'on a choisi.
    toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_BOUTON, B_PRE_SUIV);
    garder_page(&pages[np++], "carte-double");
    // Un sample, que la carte du miroir n'a pas : la vue des sons, sa page.
    poser_aurora("Boréale");
    toucher(W_BOUTON, B_SONS);
    while (ui_essai_sons() != (NB_PREREGLAGES + 7) / 8)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, 1);
    toucher(W_PREREGLAGE, 1);
    garder_page(&pages[np++], "sample-vue");
    toucher(W_BOUTON, B_SONS);
    toucher(W_GROUPE, 0);
    garder_page(&pages[np++], "sample");
    toucher(W_CHAMP, F_DEPART);
    garder_page(&pages[np++], "sample-depart");
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_SONS);
    touche(KEY_R);
    garder_page(&pages[np++], "jouer");
    toucher(W_ONGLET, PAGE_GESTES - PAGE_JOUER);
    garder_page(&pages[np++], "gestes");
    toucher(W_ONGLET, PAGE_MIXAGE - PAGE_JOUER);
    garder_page(&pages[np++], "mixage");
    touche(KEY_R);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    // Envoyer le projet : pas au miroir (ses touches ne font rien), au membre
    // qui suit, oui.
    toucher(W_BOUTON, B_ENVOYER);
    VERIFIER(!ensemble_envoi()->actif && strstr(ui_essai_message(), "miroir"), "envoyé au seul miroir : « %s »",
             ui_essai_message());
    faux_membres(2);
    attendre(10);
    toucher(W_BOUTON, B_ENVOYER);
    attendre(20);
    VERIFIER(ensemble_envoi()->membres[1].etat == ENVOI_RIEN && ensemble_envoi()->membres[2].etat == ENVOI_RECU
                 && !faux_membre_envoi(0)->pret && faux_membre_envoi(1)->pret && strstr(ui_essai_message(), "1 DS"),
             "le miroir : état %d ; le membre : état %d ; « %s »", ensemble_envoi()->membres[1].etat,
             ensemble_envoi()->membres[2].etat, ui_essai_message());
    verifier_ecrans();
    VERIFIER(synthe_est_muet(), "un miroir suit, Son ici éteint : la DS joue");
    toucher(W_BOUTON, B_QUITTER);
    toucher(W_BOUTON, B_QUITTER);
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN, "le chef n'a pas quitté : %s", ensemble_texte());
    // Plus de miroir : le son revient ici ; le réglage reste.
    VERIFIER(!synthe_est_muet() && C.muet_miroir, "l'ensemble quitté : muet %d, réglage %d", synthe_est_muet(),
             C.muet_miroir);
    C.muet_miroir = 0;
    faux_miroir(false);
    faux_membres(0);

    // Sa carte à lui a d'autres sons.
    faux_carte(true);
    poser_son("Pas du chef", &brume_large);
    ui_init(&P, &C);
    attendre(94);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    titre("miroir par la box : il montre l'écran du chef au pixel près, ses touches ne font rien, SELECT tenu le quitte");
    // Il part d'un autre projet.
    projet_vide(&P);
    P.tempo = 77;
    for (int t = 0; t < NB_PISTES; t++)
        synthe_patch(t, &P.pistes[t].patch);
    seq_appliquer();
    C.chef_ip[0] = 192;
    C.chef_ip[1] = 168;
    C.chef_ip[2] = 1;
    C.chef_ip[3] = 20;
    faux_chef_miroir(&pages[0].p, pages[0].vue);
    toucher(W_BOUTON, B_MIROIR);
    VERIFIER(seq_role() == ENS_MIROIR && ensemble_etat() == ENS_E_CONNEXION, "rôle %d, %s", seq_role(),
             ensemble_texte());
    attendre(12);
    VERIFIER(ensemble_etat() == ENS_E_MEMBRE && ensemble()->mir.pret && ens_est_miroir(ensemble()),
             "miroir : %s, prêt %d", ensemble_texte(), ensemble()->mir.pret);
    for (int k = 0; k < np; k++)
    {
        faux_chef_miroir(&pages[k].p, pages[k].vue);
        attendre(6);
        VERIFIER(ui_essai_page() == pages[k].page && ui_essai_mode() == pages[k].mode, "%s : page %d, mode %d",
                 pages[k].nom, ui_essai_page(), ui_essai_mode());
        VERIFIER(memcmp(&P, &pages[k].p, sizeof(P)) == 0, "%s : le projet du miroir n'est pas celui du chef",
                 pages[k].nom);
        const uint16_t *bas = dessin_image(BAS);
        int diff = 0, x0 = 999, y0 = 999, x1 = -1, y1 = -1;
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
        {
            if (bas[i] != pages[k].bas[i])
            {
                diff++;
                int x = i % LARGEUR, y = i / LARGEUR;
                x0 = x < x0 ? x : x0;
                y0 = y < y0 ? y : y0;
                x1 = x > x1 ? x : x1;
                y1 = y > y1 ? y : y1;
            }
        }
        char nom[64];
        if (diff)
        {
            snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-%s.png", pages[k].nom);
            png_ecrire(nom, pages[k].bas, bas, 2);
        }
        // Et le panneau du sample, à l'écran du haut.
        int diff_haut = 0;
        for (int y = 37; y < 105 && !strncmp(pages[k].nom, "sample", 6); y++)
            diff_haut += memcmp(dessin_image(HAUT) + y * LARGEUR, pages[k].haut + y * LARGEUR, 126 * sizeof(uint16_t)) != 0;
        if (diff_haut)
        {
            snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-haut-%s.png", pages[k].nom);
            png_ecrire(nom, pages[k].haut, dessin_image(HAUT), 2);
        }
        VERIFIER(!diff_haut, "%s : %d lignes du panneau du sample diffèrent de celles du chef", pages[k].nom, diff_haut);
        VERIFIER(diff == 0, "%s : %d pixels de l'écran du bas diffèrent de ceux du chef (x %d-%d, y %d-%d)",
                 pages[k].nom, diff, x0, x1, y0, y1);
        verifier_ecrans();
        snprintf(nom, sizeof(nom), "miroir-%s", pages[k].nom);
        capture(nom);
    }
    // Ses touches ne font rien (une aide le dit) ; START non plus.
    projet_t avant = P;
    toucher(W_CHAMP, F_MIX_VOLUME);
    image(KEY_A, false, 0, 0);
    image(KEY_A | KEY_UP, false, 0, 0);
    image(0, false, 0, 0);
    touche(KEY_START);
    attendre(4);
    VERIFIER(memcmp(&P, &avant, sizeof(P)) == 0 && !seq_joue() && seq_role() == ENS_MIROIR,
             "une touche du miroir a fait quelque chose : joue %d, rôle %d", seq_joue(), seq_role());
    VERIFIER(strstr(ui_essai_message(), "SELECT"), "l'aide du miroir : « %s »", ui_essai_message());
    verifier_ecrans();
    capture("miroir-aide");
    // SELECT tenu une seconde : il quitte, garde le projet du chef.
    for (int i = 0; i < 62; i++)
        image(KEY_SELECT, false, 0, 0);
    image(0, false, 0, 0);
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN && seq_role() == ENS_SEUL, "le miroir n'est pas quitté : %s, rôle %d",
             ensemble_texte(), seq_role());
    VERIFIER(ui_essai_page() == PAGE_REGLAGES && ui_essai_section() == SECTION_ENSEMBLE && ui_essai_mode() == MODE_COMPO,
             "après le miroir : page %d, section %d", ui_essai_page(), ui_essai_section());
    VERIFIER(memcmp(&P, &pages[np - 1].p, sizeof(P)) == 0, "le projet du chef n'est pas resté");
    verifier_ecrans();
    capture("miroir-quitte");
    C.ens_box = 0;
    reseau_couper();
}

// Les samples d'un projet : ce que l'écran en dit. Leur lecture et leur mémoire
// ont leur essai (samples_projet.c).

// Ouvre le projet « nom » de la carte, comme on le fait à l'écran.
static void ouvrir_projet(const char *nom)
{
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_LECTURE);
    toucher(W_SECTION, SECTION_PROJET);
    int k = -1;
    static fiche_projet_t l[8];
    int n = stockage_lister(l, 8, NULL);
    for (int i = 0; i < n; i++)
        if (!strcmp(l[i].nom, nom))
            k = i;
    VERIFIER(k >= 0, "pas de projet « %s »", nom);
    // La liste en montre trois ; ses lignes sont numérotées à l'écran.
    int haut = 0;
    toucher(W_BOUTON, B_LISTE_HAUT);
    toucher(W_BOUTON, B_LISTE_HAUT);
    for (; k >= haut + 3; haut = haut + 6 <= n ? haut + 3 : n - 3)
        toucher(W_BOUTON, B_LISTE_BAS);
    toucher(W_PROJET, k - haut);
    toucher(W_BOUTON, B_CHARGER);
    toucher(W_BOUTON, B_CHARGER);
}

// Règle un champ d'un cran (A tenu + la croix), sans l'activer : le stylet le
// choisit en glissant, puis revient d'où il est parti.
static void regler(int id, uint32_t dir)
{
    int x, y;
    VERIFIER(ui_essai_centre(W_CHAMP, id, &x, &y), "pas de champ %d", id);
    image(0, true, x, y);
    image(0, true, x + 8, y);
    image(0, true, x, y);
    image(0, false, x, y);
    image(KEY_A, false, 0, 0);
    image(KEY_A | dir, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
}

static void essai_page_sample(void)
{
    titre("Son : un sample de la carte se choisit, se règle, se retire");
    demarrer();
    const int page = (NB_PREREGLAGES + 7) / 8, t = PISTE_ACCORDS;
    poser_aurora("Aurora");
    poser_sample("lourd", SAMPLES_OCTETS_MAX / 2 - 200000);     // mono, 16 bits : 1 648 000 octets
    poser_sample("petit", 20000);
    fson_renommer(son_octets, "Casse");
    son_octets[son_n - 100] ^= 4;       // son en-tête va bien, pas ses échantillons
    faux_son("casse", son_octets, son_n);
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != t)
        toucher(W_PISTE, t);
    toucher(W_BOUTON, B_SONS);
    while (ui_essai_sons() != page)
        toucher(W_BOUTON, B_PRE_PREC);
    // Aurora, Casse, lourd, petit.
    VERIFIER(present(W_PREREGLAGE, 3) && !present(W_PREREGLAGE, 4), "la carte n'en montre pas quatre");

    // Tenu : lu tout de suite, il sonne, avec les réglages de son fichier ; ce
    // qui réglait les oscillateurs est au neutre.
    int x, y;
    toucher(W_PREREGLAGE, 0);       // la pré-écoute ; le second toucher le donne
    ui_essai_centre(W_PREREGLAGE, 0, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    attendre(4);
    patch_t attendu = patch_aurora();
    attendu.p[P_DEMITONS] = 24;
    attendu.p[P_DESACCORD] = 50;
    attendu.p[P_MIX] = 0;
    VERIFIER(!strcmp(P.samples[t], "aurora") && samples_etat(t) == SAMPLE_PRET && synthe_voix_actives() > 0,
             "Aurora tenue : « %s », état %d, %d voix", P.samples[t], samples_etat(t), synthe_voix_actives());
    VERIFIER(!memcmp(&P.pistes[t].patch, &attendu, sizeof(patch_t))
                 && !memcmp(synthe_lire_patch(t), &attendu, sizeof(patch_t)), "Aurora : les réglages ne sont pas les siens");
    VERIFIER(!strcmp(ui_essai_message(), "654 Ko chargés, il en reste 1 393 Ko"), "« %s »", ui_essai_message());
    verifier_ecrans();
    capture("son-sample-choisi");
    image(0, false, x, y);
    attendre(60 * 6);
    VERIFIER(synthe_voix_actives() == 0, "%d voix après avoir lâché Aurora", synthe_voix_actives());

    // Trop lourd à côté d'elle sur une autre piste : dit, et rien ne change.
    toucher(W_PISTE, PISTE_BASSE);
    while (ui_essai_sons() != page)
        toucher(W_BOUTON, B_PRE_PREC);
    projet_t avant = P;
    ui_essai_centre(W_PREREGLAGE, 2, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    attendre(2);
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && synthe_voix_actives() == 0 && samples_etat(t) == SAMPLE_PRET
                 && !strcmp(ui_essai_message(), "Trop lourd : 1 648 Ko, il en reste 1 393 Ko"),
             "le lourd : %d voix, « %s »", synthe_voix_actives(), ui_essai_message());
    verifier_ecrans();
    capture("son-sample-lourd");
    image(0, false, x, y);
    // Un fichier abîmé : pareil. ‹ › passent les deux.
    toucher(W_PREREGLAGE, 1);
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && strstr(ui_essai_message(), "ne se lit pas"), "l'abîmé : « %s »",
             ui_essai_message());
    attendre(2);
    VERIFIER(strstr(ui_essai_message(), "ne se lit pas"), "l'abîmé : puis « %s »", ui_essai_message());
    verifier_ecrans();
    // Le même fichier sur deux pistes ne pèse qu'une fois.
    toucher(W_PREREGLAGE, 0);
    toucher(W_PREREGLAGE, 0);
    VERIFIER(samples_etat(PISTE_BASSE) == SAMPLE_PRET && samples_poids() == 654560, "Aurora deux fois : %u octets",
             samples_poids());
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_PRE_SUIV);
    VERIFIER(!strcmp(P.samples[PISTE_BASSE], "petit"), "› depuis Aurora : « %s »", P.samples[PISTE_BASSE]);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(!strcmp(P.samples[PISTE_BASSE], "aurora"), "‹ depuis petit : « %s »", P.samples[PISTE_BASSE]);
    toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(prereglage_de(PISTE_BASSE) == NB_PREREGLAGES - 1 && !P.samples[PISTE_BASSE][0]
                 && samples_etat(PISTE_BASSE) == SAMPLE_AUCUN && samples_etat(t) == SAMPLE_PRET,
             "‹ depuis Aurora : préréglage %d, « %s »", prereglage_de(PISTE_BASSE), P.samples[PISTE_BASSE]);

    // Sa page : Sample à la place d'Osc, le reste comme avant.
    toucher(W_PISTE, t);
    for (int g = 0; g <= GROUPE_PIANO; g++)
    {
        toucher(W_GROUPE, g);
        VERIFIER(present(W_CHAMP, F_SAMPLE) == (g == 0) && !present(W_CHAMP, F_PARAM + P_FORME1)
                     && present(W_CHAMP, F_PARAM + P_COUPURE) == (g == 1), "groupe %d d'un sample", g);
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "son-sample-%d", g);
        if (g < 3 || g == GROUPE_PIANO)
            capture(nom);
    }
    toucher(W_GROUPE, 0);
    // Régler : les demi-tons (A tenu + →), le désaccord au stylet, le départ.
    regler(F_PARAM + P_DEMITONS, KEY_RIGHT);
    VERIFIER(P.pistes[t].patch.p[P_DEMITONS] == 25 && synthe_lire_patch(t)->p[P_DEMITONS] == 25, "demi-tons : %d",
             P.pistes[t].patch.p[P_DEMITONS]);
    toucher(W_CHAMP, F_DEPART);
    VERIFIER(P.pistes[t].patch.p[P_MIX] == DEPART_BOUCLE && synthe_lire_patch(t)->p[P_MIX] == DEPART_BOUCLE,
             "le départ touché : %d", P.pistes[t].patch.p[P_MIX]);
    verifier_ecrans();
    capture("son-sample-depart");
    toucher(W_CHAMP, F_DEPART);
    VERIFIER(P.pistes[t].patch.p[P_MIX] == 0, "le départ retouché : %d", P.pistes[t].patch.p[P_MIX]);
    // Les zones et la boucle ne se règlent pas ; le reste du son garde son nom.
    avant = P;
    regler(F_ZONES, KEY_RIGHT);
    regler(F_BOUCLE, KEY_UP);
    toucher(W_CHAMP, F_ZONES);
    toucher(W_CHAMP, F_BOUCLE);
    VERIFIER(!memcmp(&P, &avant, sizeof(P)), "les zones ou la boucle ont réglé quelque chose");
    toucher(W_GROUPE, 1);
    regler(F_PARAM + P_COUPURE, KEY_DOWN);
    VERIFIER(P.pistes[t].patch.p[P_COUPURE] == 117 && !strcmp(ui_essai_nom_son(t), "Aurora"), "le filtre : %d, « %s »",
             P.pistes[t].patch.p[P_COUPURE], ui_essai_nom_son(t));
    verifier_ecrans();
    capture("son-sample-filtre");
    // La case Sample : A tenu + → l'autre sample ; touchée, la vue des sons.
    toucher(W_GROUPE, 0);
    regler(F_SAMPLE, KEY_RIGHT);
    VERIFIER(strcmp(P.samples[t], "aurora") && samples_etat(t) == SAMPLE_PRET && present(W_CHAMP, F_SAMPLE),
             "l'autre sample : « %s », état %d", P.samples[t], samples_etat(t));
    verifier_ecrans();
    capture("son-sample-lourd-seul");       // Aurora partie, le lourd tient
    regler(F_SAMPLE, KEY_LEFT);
    VERIFIER(!strcmp(P.samples[t], "aurora"), "‹ dans la case : « %s »", P.samples[t]);
    toucher(W_CHAMP, F_SAMPLE);
    VERIFIER(ui_essai_sons() == page, "la case touchée : la vue à la page %d", ui_essai_sons());
    // Glisser dessus ne lit rien au passage.
    toucher(W_BOUTON, B_SONS);
    ui_essai_centre(W_CHAMP, F_SAMPLE, &x, &y);
    for (int i = 0; i <= 30; i += 5)
        image(0, true, x + i, y);
    image(0, false, x + 30, y);
    VERIFIER(!strcmp(P.samples[t], "aurora") && ui_essai_sons() < 0, "glisser sur la case : « %s »", P.samples[t]);
    // Un seul instrument, et le pad de Live : son nom.
    P.solo = 1;
    attendre(2);
    verifier_ecrans();
    P.solo = 0;
    touche(KEY_R);
    VERIFIER(!strcmp(ui_essai_nom_son(t), "Aurora"), "le pad : « %s »", ui_essai_nom_son(t));
    verifier_ecrans();
    capture("live-jouer-sample");
    touche(KEY_R);

    // Gardé avec le projet ; sa carte partie, la page dit qu'il manque.
    projet_t p = P;
    VERIFIER(projet_valider(&p) && !strcmp(p.samples[t], "aurora"), "le projet ne garde pas « %s »", p.samples[t]);
    faux_carte(true);
    poser_sample("petit", 20000);
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    toucher(W_ONGLET, PAGE_SON);
    VERIFIER(samples_etat(t) == SAMPLE_ABSENT && !strcmp(ui_essai_nom_son(t), "aurora"), "sans son fichier : état %d, « %s »",
             samples_etat(t), ui_essai_nom_son(t));
    verifier_ecrans();
    capture("son-sample-absent");
    toucher(W_CHAMP, F_ZONES);
    toucher(W_CHAMP, F_DEPART);
    regler(F_SAMPLE, KEY_RIGHT);
    VERIFIER(!strcmp(P.samples[t], "petit") && samples_etat(t) == SAMPLE_PRET, "→ depuis un absent : « %s »", P.samples[t]);
    verifier_ecrans();
    regler(F_SAMPLE, KEY_RIGHT);
    VERIFIER(!strcmp(P.samples[t], "petit") && strstr(ui_essai_message(), "Pas d'autre"), "un seul : « %s », « %s »",
             P.samples[t], ui_essai_message());

    // Le retirer : un préréglage. Osc revient, sa place est rendue.
    toucher(W_BOUTON, B_SONS);
    while (ui_essai_sons() != 0)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, 2);
    toucher(W_PREREGLAGE, 2);
    VERIFIER(!P.samples[t][0] && samples_etat(t) == SAMPLE_AUCUN && samples_poids() == 0 && prereglage_de(t) == 2,
             "retiré : « %s », état %d, %u octets, préréglage %d", P.samples[t], samples_etat(t), samples_poids(),
             prereglage_de(t));
    toucher(W_BOUTON, B_SONS);
    VERIFIER(present(W_CHAMP, F_PARAM + P_FORME1) && !present(W_CHAMP, F_SAMPLE), "Osc ne revient pas");
    verifier_ecrans();
}

static void essai_samples(void)
{
    titre("samples : un projet ouvert charge les siens ; absent, trop lourd, illisible : l'écran le dit");
    demarrer();
    poser_sample("aurora", 20000);
    poser_sample("lourd", SAMPLES_OCTETS_MAX / 2);
    faux_son("abime", son_octets, 1000);
    static const struct
    {
        const char *projet, *samples[NB_PISTES], *message;
        int etats[NB_PISTES];
    } CAS[] =
    {
        { "Tout va", { "aurora", "", "aurora", "" }, "« Tout va » ouvert", { SAMPLE_PRET, 0, SAMPLE_PRET, 0 } },
        { "Sans lui", { "", "nulle_part", "", "" }, "Basse : sample absent de la carte", { 0, SAMPLE_ABSENT, 0, 0 } },
        { "Le lourd", { "aurora", "", "", "lourd" }, "Mélodie : sample trop lourd", { SAMPLE_PRET, 0, 0, SAMPLE_LOURD } },
        { "Le casse", { "", "", "abime", "" }, "Arpège : sample illisible", { 0, 0, SAMPLE_ILLISIBLE, 0 } },
        { "Deux", { "nulle_part", "abime", "", "" }, "2 pistes sans leur sample",
          { SAMPLE_ABSENT, SAMPLE_ILLISIBLE, 0, 0 } },
        { "Aucun", { "", "", "", "" }, "« Aucun » ouvert", { 0, 0, 0, 0 } },
    };
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        projet_t p;
        char fichier[FICHIER_MAX];
        projet_defaut(&p);
        strcpy(p.nom, CAS[i].projet);
        for (int t = 0; t < NB_PISTES; t++)
            strcpy(p.samples[t], CAS[i].samples[t]);
        VERIFIER(stockage_enregistrer("", &p, fichier), "pas enregistré");
    }
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        ouvrir_projet(CAS[i].projet);
        attendre(2);
        VERIFIER(!strcmp(P.nom, CAS[i].projet) && !strcmp(ui_essai_message(), CAS[i].message), "« %s » : « %s »", P.nom,
                 ui_essai_message());
        for (int t = 0; t < NB_PISTES; t++)
            VERIFIER(samples_etat(t) == CAS[i].etats[t], "%s, piste %d : état %d", CAS[i].projet, t, samples_etat(t));
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "samples-%u", i);
        capture(nom);
        // Le message passe, et ne revient pas.
        attendre(160);
        VERIFIER(!ui_essai_message()[0], "%s : « %s » se redit", CAS[i].projet, ui_essai_message());
        projet_t p = P;
        VERIFIER(projet_valider(&p) && !strcmp(P.samples[0], CAS[i].samples[0]) && !strcmp(P.samples[3], CAS[i].samples[3]),
                 "%s : le projet a perdu ses noms", CAS[i].projet);
    }

    titre("samples : au démarrage, ce qui manque se dit une fois le logo parti");
    samples_oublier();
    synthe_init();
    projet_defaut(&P);
    strcpy(P.samples[PISTE_BASSE], "nulle_part");
    seq_init(&P);
    ensemble_init(&P);
    ui_init(&P, &C);
    attendre(60);
    VERIFIER(!ui_essai_message()[0] && samples_etat(PISTE_BASSE) == SAMPLE_ABSENT, "sous le logo : « %s »",
             ui_essai_message());
    attendre(40);
    VERIFIER(strstr(ui_essai_message(), "Basse : sample absent"), "le logo parti : « %s »", ui_essai_message());

    titre("samples : un miroir joue ceux de son chef s'il a les fichiers, les patchs sinon");
    C.wifi = 2;
    C.ens_box = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_MENER);         // le temps de garder une vue de chef
    faux_membres(1);
    faux_miroir(true);
    attendre(10);
    static page_miroir_t g;
    garder_page(&g, "samples");
    toucher(W_BOUTON, B_QUITTER);
    toucher(W_BOUTON, B_QUITTER);
    faux_miroir(false);
    faux_membres(0);
    attendre(4);
    strcpy(g.p.samples[PISTE_ACCORDS], "aurora");
    strcpy(g.p.samples[PISTE_BASSE], "pas_chez_lui");
    C.chef_ip[0] = 192;
    C.chef_ip[1] = 168;
    C.chef_ip[2] = 1;
    C.chef_ip[3] = 20;
    faux_chef_miroir(&g.p, g.vue);
    toucher(W_BOUTON, B_MIROIR);
    attendre(16);
    VERIFIER(seq_role() == ENS_MIROIR && !memcmp(&P, &g.p, sizeof(P)), "le miroir n'a pas le projet du chef (rôle %d)",
             seq_role());
    VERIFIER(samples_etat(PISTE_ACCORDS) == SAMPLE_PRET && samples_etat(PISTE_BASSE) == SAMPLE_ABSENT,
             "chez le miroir : %d, %d", samples_etat(PISTE_ACCORDS), samples_etat(PISTE_BASSE));
    // Le chef en change : le miroir suit.
    strcpy(g.p.samples[PISTE_ACCORDS], "");
    strcpy(g.p.samples[PISTE_MELODIE], "aurora");
    faux_chef_miroir(&g.p, g.vue);
    attendre(8);
    VERIFIER(samples_etat(PISTE_ACCORDS) == SAMPLE_AUCUN && samples_etat(PISTE_MELODIE) == SAMPLE_PRET,
             "le chef a changé : %d, %d", samples_etat(PISTE_ACCORDS), samples_etat(PISTE_MELODIE));
    verifier_ecrans();
    for (int i = 0; i < 62; i++)
        image(KEY_SELECT, false, 0, 0);
    image(0, false, 0, 0);
    attendre(2);
    C.ens_box = 0;
    reseau_couper();
}

// Les essais des lots du sampler (PLAN-SAMPLER.md), un fragment chacun, comme
// l'interface (source/ds/ui_<lot>.h) : ses parcours (essai_<lot>, appelé par
// main) et ses pages de Compo (cibles_<lot>, appelé par essai_cibles).
#include "interface_grain.h"
#include "interface_nuage_live.h"
#include "interface_futs.h"
#include "interface_sequence.h"
#include "interface_rendus.h"
#include "interface_sons.h"
#include "interface_progressions.h"

int main(int argc, char **argv)
{
    mkdir("captures", 0755);
    int etapes = argc > 1 ? atoi(argv[1]) : 2500;
    if (argc > 2)
        graine = (uint32_t)strtoul(argv[2], NULL, 0);
#if MACHINE_FORTE
    // « interface_32 » et « liste_32 » : l'essai compilé comme l'app iPhone
    // (NB_VOIX_MAX=32). Ce qui ne vit que sur une machine forte, le grain
    // d'abord, s'essaie ici : les lots du sampler, les cibles et les gestes
    // au hasard. Les essais d'avant restent à la DS (ils comptent ses voix et
    // sa mémoire). Un lot qui s'essaie des deux façons lit MACHINE_FORTE.
    essai_grain();
    essai_nuage();
    essai_futs();
    essai_sequence();
    essai_rendus();
    essai_biblio();
    essai_progressions();
    essai_cibles();
    essai_hasard(etapes);
    printf("%d essais d'interface (machine forte), %d échecs (%d images)\n", essais, echecs, images);
    return echecs ? 1 : 0;
#endif
    essai_pages();
    essai_sous_pages();
    essai_groupes();
    essai_prereglages();
    essai_familles();
    essai_vue_sons();
    essai_carte_des_sons();
    essai_pas();
    essai_batterie();
    essai_pages_pas();
    essai_coupures();
    essai_lecture();
    essai_accords();
    essai_clavier_accords();
    essai_projets();
    essai_au_mac();
    essai_du_mac();
    essai_reseau();
    essai_ensemble();
    essai_miroir();
    essai_samples();
    essai_page_sample();
    essai_couleurs();
    essai_processeur();
    essai_mise_a_jour();
    essai_autre_jeu();
    essai_live();
    essai_grain();
    essai_nuage();
    essai_futs();
    essai_sequence();
    essai_rendus();
    essai_biblio();
    essai_progressions();
    essai_cibles();
    essai_hasard(etapes);
    printf("%d essais d'interface, %d échecs (%d images)\n", essais, echecs, images);
    return echecs ? 1 : 0;
}
