// TakoTakt Lab : la page export_form (fiche L21).
//
// Planches : Export-Patch, Export-Sample, Export-Recording. Ce que le son
// devient sur la carte, et pourquoi : des réglages (un patch), un son rendu (un
// module de PUSH allumé), ou une prise telle quelle : d'un trait, en nuage, ou le
// rendu que CLOUD ou SAMPLE vient d'en faire. La forme se calcule (son_forme) ;
// la page ne fait que la dire.
//
// Au stylet, les interrupteurs des modules allumés et le bouton. Aux touches :
// ← → d'un interrupteur à l'autre puis au bouton (là au départ), A bascule
// l'interrupteur tenu, ou appuie sur le bouton (socle).

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/sample.h"
#include "ds/carte.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"

enum { BOUTON_ENREGISTRER = 1, BOUTON_SUIVANT, BOUTON_MODULE };     // BOUTON_MODULE + j : un interrupteur
// Ce que la page montre ; NUAGE et RENDU : une prise que rien ne pousse, aussi.
enum { PATCH, SAMPLE, PRISE, NUAGE, RENDU };

static const char *const MODULES[NB_MODULES_PUSH] = { "STACK", "MOTION", "CHORUS", "SPACE", "TONE", "GRAIN" };
static const char *const NOMBRES[NB_MODULES_PUSH] = { "one", "two", "three", "four", "five", "six" };

static struct
{
    // Les modules montrés : allumés depuis que la page est là (un interrupteur
    // éteint reste à l'écran tant qu'un autre est allumé).
    uint32_t vus;
    int focus;          // l'interrupteur que tient la croix, −1 : le bouton
} E = { .focus = -1 };

static uint32_t allumes(void)
{
    uint32_t m = 0;
    for (int j = 0; j < NB_MODULES_PUSH; j++)
        m |= (uint32_t)son_pousse(son(), j) << j;
    return m;
}

static int forme(void)
{
    if (son_forme(son()) == FORME_PATCH)
        return PATCH;
    if (son_nb_pousses(son()))
        return SAMPLE;
    return carte_ecriture(son()) == ECRIRE_SAMPLE            ? RENDU
           : son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS ? NUAGE
                                                      : PRISE;
}

// Les modules montrés, dans l'ordre de la chaîne ; rend leur nombre.
static int montres(int j[NB_MODULES_PUSH])
{
    int n = 0;
    for (int k = 0; k < NB_MODULES_PUSH; k++)
        if (E.vus >> k & 1)
            j[n++] = k;
    return n;
}

static void ouvrir(void)
{
    E.vus = allumes();
    E.focus = -1;
}

// L'écran du haut : « FORM », la forme, et ce qui l'a décidée.
static void dire(int f)
{
    char deux[40];
    switch (f)
    {
        case PATCH:
            haut_dire("FORM", "Patch", "", "The Lab decides:", "nothing in PUSH is on.", NULL, -1);
            break;
        case PRISE:
            haut_dire("FORM", "Sample", "", "Nothing in PUSH is on:", "the recording goes", "out as it is.", -1);
            break;
        case NUAGE:
            haut_dire("FORM", "Sample", "", "Nothing in PUSH is on:", "the recording goes", "out with its cloud.", -1);
            break;
        case RENDU:
            haut_dire("FORM", "Sample", "", "The recording has been", "rendered: the render", "goes out.", -1);
            break;
        default:
        {
            int n = son_nb_pousses(son());
            snprintf(deux, sizeof(deux), "%s PUSH module%s", NOMBRES[n - 1], n > 1 ? "s" : "");
            haut_dire("FORM", "Sample", "", "The Lab decides:", deux, n > 1 ? "are on." : "is on.", -1);
            break;
        }
    }
}

static void tache(void)
{
    uint32_t m = allumes();
    E.vus = m ? E.vus | m : 0;
    int j[NB_MODULES_PUSH];
    if (E.focus >= montres(j))
        E.focus = -1;
    int f = forme();
    haut_vue(f == PATCH ? "onde" : f == SAMPLE ? "champ" : f == RENDU ? "rendu" : "prise");
    dire(f);
}

// Le titre et les trois phrases.
static void dessiner_texte(int f)
{
    int n = son_nb_pousses(son());
    uint32_t g = sig(sig(1, (uint32_t)f), (uint32_t)n);
    if (!k_zone(K_CLE(1), g))
        return;
    // Jusqu'à la ligne 115 : les jambages de la troisième phrase (y 104) descendent
    // à 114, et les interrupteurs commencent à 116.
    k_effacer(0, 28, LARGEUR, 88);
    k_texte(MARGE, 32, F_CAP, K_SECOND, "THIS SOUND GOES OUT AS");
    k_texte(MARGE, 46, F_GRANDE, K_BLANC, f == PATCH ? "Patch" : "Sample");
    if (f == PATCH)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, "Nothing in PUSH is on.");
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, "TakoTakt DS plays it live and can still");
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, "change every setting.");
    }
    else if (f == PRISE)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, "Your recording, as it is.");
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, "TakoTakt DS plays it through its filter,");
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, "envelopes and LFO: they stay editable.");
    }
    else if (f == NUAGE)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, "Your recording, as a cloud of grains.");
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, "The iPhone plays the cloud, a DS plays");
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, labo_est_forte() ? "it straight: for a DS, render it first." : "it straight.");
    }
    else if (f == RENDU)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, "Your recording, rendered.");
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, "The iPhone and the DS both play it. The");
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, "take itself stays in the file, unchanged.");
    }
    else
    {
        char ligne[40];
        static const char *const COMBIEN[NB_MODULES_PUSH] = { "One", "Two", "Three", "Four", "Five", "Six" };
        snprintf(ligne, sizeof(ligne), "%s PUSH module%s on.", COMBIEN[n - 1], n > 1 ? "s are" : " is");
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, ligne);
        snprintf(ligne, sizeof(ligne), "TakoTakt DS cannot compute %s live:", n > 1 ? "them" : "it");
        k_texte(MARGE, 89, F_TEXTE, K_SECOND, ligne);
        k_texte(MARGE, 102, F_TEXTE, K_SECOND, "the Lab renders the sound.");
    }
}

// La ligne du poids : un patch, une prise telle quelle, ou son rendu.
static void dessiner_poids(int f)
{
    char ligne[64], poids[12];
    if (f == PATCH)
    {
        snprintf(ligne, sizeof(ligne), "%d SETTINGS · %d BYTES ON THE CARD", NB_PARAMS, POIDS_PATCH);
    }
    else if (f == RENDU)
    {
        const sample_t *a = rendu_sample();
        son_texte_poids(sample_octets(a), poids);
        snprintf(ligne, sizeof(ligne), "%d ZONE%s · %d K · %s ON THE CARD", a->nb_zones, a->nb_zones > 1 ? "S" : "",
                 a->frequence > 24000 ? 32 : 16, poids);
    }
    else
    {
        // La longueur gardée ; le poids : celui du sample cuit (le retour de
        // LOOP Ping compris), sinon celui de son_poids.
        int cs = son_valeur(R_REC_END) - son_valeur(R_REC_START), dixiemes = (cs + 5) / 10;
        const sample_t *cuite = prise_cuite();
        son_texte_poids(cuite ? sample_octets(cuite) : son_poids(son()), poids);
        snprintf(ligne, sizeof(ligne), "%d.%d S · %d K · %s ON THE CARD", dixiemes / 10, dixiemes % 10,
                 prise_freq() > 24000 ? 32 : 16, poids);
    }
    if (!k_zone(K_CLE(2), sig_texte(2, ligne)))
        return;
    k_effacer(0, 120, LARGEUR, 16);
    k_texte(MARGE, 124, F_CAP, K_SECOND, ligne);
}

// Un interrupteur : le nom, la pastille ON ou OFF (celle de k_inter), et le
// cadre de la croix. Des cibles de boutons, pas d'interrupteur : A seul, sur
// cette page, appuie sur le bouton plein.
static void dessiner_module(int j, int place, int x, int l, bool serre, int marge)
{
    bool allume = son_pousse(son(), j), focus = E.focus == place;
    bool enfonce = k_tenu(CIBLE_BOUTON, BOUTON_MODULE + j) && k_stylet()->dedans;
    k_cible(CIBLE_BOUTON, BOUTON_MODULE + j, x, 116, l, 22);
    if (!k_zone(K_CLE(10 + j), sig(sig(sig(3, (uint32_t)(x * 8 + l * 2048 + serre)), (uint32_t)allume),
                                   (uint32_t)(focus * 2 + enfonce))))
        return;
    k_effacer(x, 116, l, 22);
    int px = x + marge, pl = l - 2 * marge;
    if (!serre)
    {
        k_texte(x + 3, 124, F_CAP, K_TEXTE, MODULES[j]);
        pl = 28;
        px = x + l - 3 - pl;
    }
    const char *mot = serre ? MODULES[j] : allume ? "ON" : "OFF";
    if (allume)
    {
        d_arrondi(px, 120, pl, 13, 6, enfonce ? K_TEXTE : K_BLANC);
        k_texte_centre(px, 123, pl, F_CAP, K_NOIR, mot);
    }
    else
    {
        d_cadre(px, 120, pl, 13, 6, enfonce ? K_BLANC : K_MARQUE);
        k_texte_centre(px, 123, pl, F_CAP, K_SECOND, mot);
    }
    if (focus)
        d_cadre(x, 116, l, 22, 2, K_BLANC);
}

static void dessiner_modules(void)
{
    int j[NB_MODULES_PUSH], n = montres(j);
    // Jusqu'à trois, comme la planche : le nom et la pastille, tous les 84.
    // Au-delà, ils ne tiennent plus : le nom dans la pastille, tous les 48. Les
    // six ne tiennent pas à largeurs égales : chaque pastille à la largeur de
    // son nom, deux pixels de marge dedans, deux entre elles.
    for (int i = 0, x6 = MARGE + 2; i < n; i++)
    {
        int w = k_largeur(F_CAP, MODULES[j[i]]);
        if (n <= 3)
        {
            int pas = w + 5 > 40 ? w + 5 : 40;
            dessiner_module(j[i], i, MARGE - 3 + i * 84, pas + 28 + 6, false, 2);
        }
        else if (n <= 5)
        {
            dessiner_module(j[i], i, MARGE - 1 + i * 48, 48, true, 2);
        }
        else
        {
            dessiner_module(j[i], i, x6, w + 6, true, 1);
            x6 += w + 6;
        }
    }
}

static void dessiner(void)
{
    int f = forme();
    dessiner_texte(f);
    if (f == SAMPLE)
    {
        dessiner_modules();
        int n = son_nb_pousses(son());
        const char *mot = son()->source == SOURCE_PRISE
                              ? (n > 1 ? "Turn them off to send the take as it is." : "Turn it off to send the take as it is.")
                          : n == 1 ? "Turn it off to stay a patch."
                          : n == 2 ? "Turn both off to stay a patch."
                                   : "Turn them all off to stay a patch.";
        if (k_zone(K_CLE(3), sig_texte(4, mot)))
        {
            k_effacer(0, 142, 186, 18);
            k_texte(MARGE, 146, F_PETITE, K_SECOND, mot);
        }
        k_bouton(BOUTON_SUIVANT, 188, 140, 60, 20, "NEXT", BOUTON_PLEIN);
    }
    else
    {
        dessiner_poids(f);
        k_bouton(BOUTON_ENREGISTRER, 188, 140, 60, 20, "SAVE", BOUTON_PLEIN);
    }
}

static void basculer(int j)
{
    son_regler(reglage_inter(j), !son_valeur(reglage_inter(j)));
}

static void toucher(const stylet_t *s)
{
    if (k_appui(s, CIBLE_BOUTON, BOUTON_ENREGISTRER))
        export_enregistrer();
    else if (k_appui(s, CIBLE_BOUTON, BOUTON_SUIVANT))
        page_ouvrir("export_sample");
    else
        for (int j = 0; j < NB_MODULES_PUSH; j++)
            if (k_appui(s, CIBLE_BOUTON, BOUTON_MODULE + j))
                basculer(j);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    int j[NB_MODULES_PUSH], n = forme() == SAMPLE ? montres(j) : 0;
    if (!n)
        return 0;
    // ← → : un interrupteur après l'autre, puis le bouton (−1), en rond.
    if (appuyees & (KEY_LEFT | KEY_RIGHT))
    {
        int i = E.focus < 0 ? n : E.focus;
        i = (i + (appuyees & KEY_RIGHT ? 1 : n)) % (n + 1);
        E.focus = i == n ? -1 : i;
    }
    // A sur un interrupteur : il bascule, et le socle n'en voit rien.
    if (E.focus >= 0 && ((appuyees | tenues | lachees) & KEY_A))
    {
        if (appuyees & KEY_A)
            basculer(j[E.focus]);
        return KEY_A;
    }
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "export_form",
    .lieu = LIEU_EXPORT,
    .rang = 0,
    .rail = "FORM",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .quoi = { "What the sound becomes", "on the card: settings,", "or a sample." },
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
