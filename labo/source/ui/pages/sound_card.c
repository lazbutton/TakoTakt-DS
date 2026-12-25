// TakoTakt Lab : la page sound_card (fiches L18 et E26).
//
// Planches : Sound-Card, Sound-Delete, Sound-No-Card. Les sons enregistrés sur
// la carte : LOAD les rouvre avec leur recette (après la question de
// sound_perdre), RENAME ouvre le clavier à la place de la liste, DELETE demande.
// Au stylet, on touche une ligne, et glisser fait défiler ; à la croix, ↑ ↓ d'une
// ligne à l'autre, ← → d'un bouton à l'autre, A l'appuie (LOAD au départ).
//
// Rangée (fiche E26) : une étoile par ligne, les favoris d'abord, puis par nom
// ou par date (BY NAME, BY DATE) ; SEARCH demande un bout de nom ou d'étiquette
// au clavier (CLEAR l'ôte) ; TAG ouvre la liste courte des étiquettes. Étoile
// et étiquette s'écrivent dans le fichier (« ETIQ ») ; le tri et la recherche
// n'y touchent pas : le tri tient jusqu'à ce qu'on quitte le Lab, la recherche
// jusqu'à ce qu'on quitte la page. ← → passent aussi par l'étoile de la ligne,
// SEARCH et le tri.
//
// La liste se lit sur la carte à l'arrivée sur la page et après un geste qui la
// change : ouvrir des fichiers peut faire décrocher le son. S'il y en a beaucoup,
// et avant un sample à relire (une prise se vérifie en entier), un mot d'abord :
// l'écran s'arrête (ui/attente.h).

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ds/carte.h"
#include "moteur/rendu_sample.h"
#include "ui/attente.h"
#include "ui/clavier.h"
#include "ui/pages.h"
#include "ui/vues/portrait.h"

#define LIGNES 4
#define LIGNE_Y 48
#define LIGNE_H 22
#define BOUTONS_Y 142
#define HAUT_Y 27                   // SEARCH et le tri, en haut
#define ETOILE_X MARGE
#define ETOILE_L 24
#define SON_X (ETOILE_X + ETOILE_L)
#define SON_L (LARGE - ETOILE_L)
#define ETIQ_Y 48                   // la liste des étiquettes : deux colonnes de cinq
#define ETIQ_PAS 22
#define ETIQ_L 116

enum
{
    B_SUPPRIMER = 1, B_RENOMMER, B_CHARGER, B_REGARDER, B_ETIQUETER, B_CHERCHER, B_TRIER,
    B_ETOILE = 10,                  // + la ligne
    B_ANNULER_ETIQ = 20,
    B_ETIQ = 30,                    // + son rang dans ETIQUETTES
};
enum { Z_TITRE = 1, Z_VIDE, Z_BARRE, Z_CADRE, Z_TITRE_ETIQ, Z_CADRE_ETIQ, Z_ETOILE = 16 };
#define CLE(z) K_CLE(0x200 + (z))

// Ce que tient la croix.
enum { C_SUPPRIMER, C_RENOMMER, C_ETIQUETER, C_CHARGER, C_ETOILE, C_CHERCHER, C_TRIER, NB_C };

// DELETE, RENAME, TAG, LOAD : la place de chacun, en bas.
static const struct
{
    int x, l;
} BOUTONS[4] = { { 8, 54 }, { 68, 54 }, { 128, 54 }, { 192, 56 } };
// SEARCH et le tri, en haut.
#define CHERCHER_X 140
#define CHERCHER_L 48
#define TRIER_X 194
#define TRIER_L 54

#define NB_ETIQ 10
static const char *const ETIQUETTES[NB_ETIQ] =
{
    "", "Kick", "Snare", "Hat", "Perc", "Bass", "Voice", "Pad", "Texture", "Loop",
};
static const char *const MOTS_ETIQ[NB_ETIQ] =
{
    "NONE", "KICK", "SNARE", "HAT", "PERC", "BASS", "VOICE", "PAD", "TEXTURE", "LOOP",
};

// Leurs cibles, dans l'ordre de BOUTONS.
static const int B_DES_BOUTONS[4] = { B_SUPPRIMER, B_RENOMMER, B_ETIQUETER, B_CHARGER };

static fiche_son_t liste[SONS_MAX];
static int16_t vue[SONS_MAX];       // les rangs de « liste » que la recherche garde
static struct
{
    int nb, nv, sel, haut;          // nv : ceux de « vue » ; sel et haut y comptent
    int bouton;                     // C_…
    bool par_date;                  // gardé d'une arrivée à l'autre
    char cherche[NOM_MAX];          // "" : tout
    bool etiquetage;                // la liste des étiquettes à la place des sons
    int choix;                      // celle que tient la croix
    int glisse_depart;
    bool glisse;
    bool dire;                      // l'écran du haut est à réécrire
    char choisi[FICHIER_MAX];       // le fichier de la ligne choisie, pour le retrouver
    char charge[FICHIER_MAX];       // celui du son en cours, s'il vient de la carte
    char renomme[FICHIER_MAX], renomme_nom[NOM_MAX];
} P;

static fiche_son_t *courant(void)
{
    return &liste[vue[P.sel]];
}

static void choisir(int i)
{
    if (P.nv == 0)
        return;
    P.sel = i < 0 ? 0 : (i >= P.nv ? P.nv - 1 : i);
    if (P.sel < P.haut)
        P.haut = P.sel;
    if (P.sel >= P.haut + LIGNES)
        P.haut = P.sel - LIGNES + 1;
    memcpy(P.choisi, courant()->fichier, FICHIER_MAX);
    P.dire = true;
}

// Un nom plié pour la recherche : sans majuscules ni accents.
static void plier(const char *t, char *d, int n)
{
    // Les lettres accentuées (UTF-8, C3 80 à C3 BF) et leur lettre nue.
    static const char SANS[] = "aaaaaaaceeeeiiiidnooooo*ouuuuyts" "aaaaaaaceeeeiiiidnooooo/ouuuuyty";
    int w = 0;
    for (const unsigned char *c = (const unsigned char *)t; *c && w < n - 1; c++)
    {
        unsigned char x = *c;
        if (x == 0xC3 && (c[1] & 0xC0) == 0x80)
            x = (unsigned char)SANS[*++c - 0x80];
        else if (x >= 'A' && x <= 'Z')
            x = (unsigned char)(x - 'A' + 'a');
        d[w++] = (char)x;
    }
    d[w] = 0;
}

static bool correspond(const fiche_son_t *f, const char *quoi)
{
    char t[NOM_MAX + FSON_ETIQUETTE];
    plier(f->nom, t, sizeof(t));
    if (strstr(t, quoi))
        return true;
    plier(f->etiquette, t, sizeof(t));
    return strstr(t, quoi) != NULL;
}

// Refaire la vue d'après la recherche, sur le même son s'il y est encore.
static void filtrer(void)
{
    char quoi[NOM_MAX];
    plier(P.cherche, quoi, sizeof(quoi));
    P.nv = 0;
    int sel = 0;
    for (int i = 0; i < P.nb; i++)
        if (!quoi[0] || correspond(&liste[i], quoi))
        {
            if (!strcmp(liste[i].fichier, P.choisi))
                sel = P.nv;
            vue[P.nv++] = (int16_t)i;
        }
    int max = P.nv > LIGNES ? P.nv - LIGNES : 0;
    if (P.haut > max)
        P.haut = max;
    choisir(sel);
    P.dire = true;
}

static void relire(void)
{
    P.nb = carte_lister(liste, SONS_MAX);
    carte_trier(liste, P.nb, P.par_date);
    filtrer();
}

static bool a_lire;         // la liste attend que le mot soit à l'écran

static void lire_la_liste(void)
{
    a_lire = false;
    relire();
}

// La famille d'un son d'usine (les mêmes que la vue portrait), NULL sinon.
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

// Ce que l'écran du haut dit du son choisi : le titre, FORM, FROM, SAVED, ou,
// pour le supprimer, FORM, SIZE, FROM.
static void portrait_du(const fiche_son_t *f, bool supprimer)
{
    const char *fam = famille(f->origine[0] ? f->origine : f->nom);
    char titre[24], forme[32], poids[24], texte[12];
    snprintf(titre, sizeof(titre), "%s · CARD", fam ? fam : "LAB");
    if (f->forme == FORME_PATCH)
        snprintf(forme, sizeof(forme), "Patch, %d settings", NB_PARAMS);
    else
        snprintf(forme, sizeof(forme), "Sample, %d zone%s", f->zones, f->zones > 1 ? "s" : "");
    son_texte_poids(f->poids, texte);
    snprintf(poids, sizeof(poids), "%s%s", texte, f->poids < 1000 ? " bytes" : "");
    const char *origine = f->origine[0] ? f->origine : "–";
    const char *noms[3] = { "FORM", supprimer ? "SIZE" : "FROM", supprimer ? "FROM" : "SAVED" };
    const char *valeurs[3] = { forme, supprimer ? poids : origine,
                               supprimer ? origine : (f->recette ? "From the Lab" : "Not by the Lab") };
    portrait_dire(titre, noms, valeurs);
}

static void decrire(void)
{
    if (!carte_prete())
    {
        portrait_taire();
        haut_dire("CARD", "None", "", "Nothing is lost: the", "sound stays in the Lab.", "", -1);
    }
    else if (P.nb == 0)
    {
        portrait_taire();
        haut_dire("ON THE CARD", "Empty", "", "EXPORT › SAVE puts", "a sound here.", "", -1);
    }
    else if (P.nv == 0)
    {
        portrait_taire();
        haut_dire("SEARCH", P.cherche, "", "No sound matches.", "CLEAR shows them all.", "", -1);
    }
    else
    {
        portrait_du(courant(), false);
        haut_dire("ON THE CARD", courant()->nom, "", "A filled dot: a sample.", "A hollow dot: a patch.", "", -1);
    }
}

// Charger

static char a_charger[FICHIER_MAX], a_charger_nom[NOM_MAX];
static bool a_charger_sample;

static void charger_enfin(void)
{
    if (a_lire)
        lire_la_liste();        // on arrivait de SAVED : pour ce qu'elle a à dire
    son_t s;
    if (!carte_charger(a_charger, &s))
    {
        if (carte_trop_longue())
            haut_dire("CARD", "Too long", "", "Its take is over 8 s:", "only the iPhone Lab", "can open it.", -1);
        else
            haut_dire("CARD", "Unreadable", "", "The file is damaged,", "or from a newer Lab.", "", -1);
        return;
    }
    // Un rendu fini vaut pour le son d'avant : il s'en va avec lui.
    rendu_oublier();
    char quoi[NOM_MAX + 8];
    snprintf(quoi, sizeof(quoi), "%s loaded", s.nom);
    son_charger(&s, quoi);
    memcpy(P.charge, a_charger, FICHIER_MAX);
    P.dire = true;
}

static void charger_suite(void)
{
    page_ouvrir("sound_card");  // repris de la page SAVED (SAVE FIRST)
    if (!a_charger_sample && !a_lire)
    {
        charger_enfin();
        return;
    }
    haut_dire("LOADING", a_charger_nom, "", "", "", "", -1);
    P.dire = false;
    attente_demander("Loading…", charger_enfin);
}

static void charger(void)
{
    char nom[NOM_MAX * 2], quoi[64];
    memcpy(a_charger, courant()->fichier, FICHIER_MAX);
    memcpy(a_charger_nom, courant()->nom, NOM_MAX);
    a_charger_sample = courant()->forme == FORME_SAMPLE;
    clavier_majuscules(courant()->nom, nom, sizeof(nom));
    snprintf(quoi, sizeof(quoi), "LOADING %s", nom);
    sound_perdre(quoi, charger_suite);
}

// Supprimer

static char a_supprimer[FICHIER_MAX];

static void supprimer_repondu(bool oui)
{
    if (oui && !carte_supprimer(a_supprimer))
    {
        haut_dire("CARD", "Failed", "", "Could not delete:", "check the card.", "", -1);
        return;
    }
    if (oui)
    {
        if (!strcmp(P.charge, a_supprimer))
            P.charge[0] = 0;
        relire();
    }
    P.dire = true;
}

static void supprimer(void)
{
    const fiche_son_t *f = courant();
    memcpy(a_supprimer, f->fichier, FICHIER_MAX);
    char titre[64], ligne[48], poids[12];
    snprintf(titre, sizeof(titre), "Delete %s?", f->nom);
    bool sample = f->forme == FORME_SAMPLE;
    son_texte_poids(f->poids, poids);
    snprintf(ligne, sizeof(ligne), "The sample leaves the card: %s back.", poids);
    feuille_t q =
    {
        .sur = "ON THE CARD",
        .titre = titre,
        .lignes = { sample ? ligne : "The patch leaves the card.",
                    sample ? "A TakoTakt DS project that plays it" : "A project that took it keeps",
                    sample ? "falls silent on that track." : "its own copy of it." },
        .non = "CANCEL",
        .oui = "DELETE",
        .reponse = supprimer_repondu,
    };
    feuille_ouvrir(&q);
    portrait_du(f, true);
    haut_dire("DELETE", f->nom, "", "A patch is copied into", "the project. A sample", "is not: it stays here.", -1);
    P.dire = false;
}

// Renommer : le clavier à la place de la liste.

static void nom_change(const char *nom)
{
    char fichier[FICHIER_MAX], son_[FICHIER_MAX + 4];
    projet_fichier_de(nom, fichier);
    snprintf(son_, sizeof(son_), "%s.son", nom[0] ? fichier : "");
    haut_dire("RENAME", nom, "", "takotakt/sons/", nom[0] ? son_ : "", "", -1);
}

static void renommer_annule(void)
{
    clavier_fermer();
    P.dire = true;
}

static void renommer_valide(const char *nom)
{
    char nouveau[FICHIER_MAX];
    if (strcmp(nom, P.renomme_nom) != 0)
    {
        if (!carte_renommer(P.renomme, nom, nouveau))
        {
            haut_dire("RENAME", nom, "", "Another sound has this", "name, or the card", "cannot write.", -1);
            return;
        }
        // Le son en cours venait de ce fichier : il prend le nouveau nom.
        bool en_cours = !strcmp(P.charge, P.renomme) && !strcmp(son()->nom, P.renomme_nom);
        memcpy(P.choisi, nouveau, FICHIER_MAX);
        if (!strcmp(P.charge, P.renomme))
            memcpy(P.charge, nouveau, FICHIER_MAX);
        relire();
        // Le nom tel que la carte l'a mis en règle (la recherche peut le cacher).
        for (int i = 0; en_cours && i < P.nb; i++)
            if (!strcmp(liste[i].fichier, nouveau))
                son_nommer(liste[i].nom);
    }
    clavier_fermer();
    P.dire = true;
}

static const demande_t RENOMMER =
{
    .titre = "RENAME THE SOUND",
    .valider = "RENAME",
    .oui = renommer_valide,
    .non = renommer_annule,
    .change = nom_change,
};

static void renommer(void)
{
    memcpy(P.renomme, courant()->fichier, FICHIER_MAX);
    memcpy(P.renomme_nom, courant()->nom, NOM_MAX);
    clavier_ouvrir(courant()->nom, &RENOMMER);
}

// Chercher : un bout de nom ou d'étiquette, au clavier.

static void recherche_change(const char *texte)
{
    haut_dire("SEARCH", texte, "", "Part of a name or a tag.", "Accents do not count.", "", -1);
}

static void recherche_annulee(void)
{
    clavier_fermer();
    P.dire = true;
}

static void recherche_validee(const char *texte)
{
    snprintf(P.cherche, sizeof(P.cherche), "%s", texte);
    clavier_fermer();
    P.haut = 0;
    filtrer();
}

static const demande_t CHERCHER =
{
    .titre = "FIND A SOUND",
    .valider = "FIND",
    .oui = recherche_validee,
    .non = recherche_annulee,
    .change = recherche_change,
};

// SEARCH, ou CLEAR quand on cherche déjà.
static void chercher(void)
{
    if (P.cherche[0])
    {
        P.cherche[0] = 0;
        filtrer();
    }
    else
        clavier_ouvrir("", &CHERCHER);
}

static void trier(void)
{
    P.par_date = !P.par_date;
    carte_trier(liste, P.nb, P.par_date);
    filtrer();
}

// Marquer : l'étoile et l'étiquette récrivent le fichier (l'écran s'arrête).

static char a_marquer[FICHIER_MAX];
static uint8_t a_marquer_favori;
static char a_marquer_etiquette[FSON_ETIQUETTE];

static void marquer_enfin(void)
{
    uint32_t date;
    if (!carte_marquer(a_marquer, a_marquer_favori, a_marquer_etiquette, &date))
    {
        haut_dire("CARD", "Failed", "", "Could not mark it:", "check the card.", "", -1);
        P.dire = false;
        return;
    }
    for (int i = 0; i < P.nb; i++)
        if (!strcmp(liste[i].fichier, a_marquer))
        {
            liste[i].favori = a_marquer_favori;
            memcpy(liste[i].etiquette, a_marquer_etiquette, FSON_ETIQUETTE);
            liste[i].date = date;
        }
    carte_trier(liste, P.nb, P.par_date);
    filtrer();
}

static void marquer(const fiche_son_t *f, uint8_t favori, const char *etiquette, const char *mot)
{
    memcpy(a_marquer, f->fichier, FICHIER_MAX);
    a_marquer_favori = favori;
    memset(a_marquer_etiquette, 0, sizeof(a_marquer_etiquette));
    snprintf(a_marquer_etiquette, sizeof(a_marquer_etiquette), "%s", etiquette);
    attente_demander(mot, marquer_enfin);
}

// L'étoile d'une ligne : favori ou non ; le son choisi reste le même.
static void etoiler(int ligne)
{
    choisir(P.haut + ligne);
    const fiche_son_t *f = courant();
    marquer(f, !f->favori, f->etiquette, "Marking…");
}

static void etiqueter(void)
{
    const fiche_son_t *f = courant();
    P.etiquetage = true;
    P.choix = 0;
    for (int k = 0; k < NB_ETIQ; k++)
        if (!strcmp(f->etiquette, ETIQUETTES[k]))
            P.choix = k;
    haut_dire("TAG", f->nom, "", "One word to find it by.", "It is kept in its file.", "", -1);
    P.dire = false;
}

static void etiquette_annulee(void)
{
    P.etiquetage = false;
    P.dire = true;
}

static void etiquette_prise(int k)
{
    const fiche_son_t *f = courant();
    P.etiquetage = false;
    P.dire = true;
    if (strcmp(f->etiquette, ETIQUETTES[k]) != 0)
        marquer(f, f->favori, ETIQUETTES[k], "Tagging…");
}

static void regarder(void)
{
    if (carte_regarder())
        relire();
    P.dire = true;
}

// « touch CARD again » (planche Sound-No-Card).
static void encore(void)
{
    if (!carte_prete() && !feuille_ouverte())
        regarder();
}

static void appuyer(int bouton)
{
    if (P.nb == 0)
        return;
    if (bouton == C_CHERCHER)
        chercher();
    else if (bouton == C_TRIER)
        trier();
    else if (P.nv == 0)
        return;
    else if (bouton == C_SUPPRIMER)
        supprimer();
    else if (bouton == C_RENOMMER)
        renommer();
    else if (bouton == C_ETIQUETER)
        etiqueter();
    else if (bouton == C_ETOILE)
        etoiler(P.sel - P.haut);
    else
        charger();
}

// La page

static void ouvrir(void)
{
    clavier_fermer();
    if (!carte_prete())
        carte_regarder();
    P.bouton = C_CHARGER;
    P.etiquetage = false;
    if (carte_compter() > FICHIERS_VITE)
    {
        P.nb = P.nv = 0;
        a_lire = true;
        P.dire = false;
        haut_dire("ON THE CARD", "Reading", "", "Each sound is opened", "to list it.", "", -1);
        attente_demander("Reading the card…", lire_la_liste);
        return;
    }
    relire();
    // Dit tout de suite, pas à la première tâche : la vue est déjà là.
    decrire();
    P.dire = false;
}

static void fermer(void)
{
    clavier_fermer();
    attente_oublier();
    a_lire = false;
    P.etiquetage = false;
    P.cherche[0] = 0;
    portrait_taire();
}

static void tache(void)
{
    if (attente_en_cours())
    {
        attente_tache();
        return;
    }
    if (!clavier_ouvert() && P.dire && !feuille_ouverte())
    {
        decrire();
        P.dire = false;
    }
}

// Un bloc sans carte, ou vide : le titre en grand et trois lignes.
static void message(const char *titre, const char *a, const char *b, const char *c)
{
    if (!k_zone(CLE(Z_VIDE), sig_texte(sig_texte(1, titre), a)))
        return;
    k_effacer(MARGE, 56, LARGE, 68);
    k_texte(MARGE, 62, F_TITRE, K_BLANC, titre);
    k_texte(MARGE, 84, F_TEXTE, K_SECOND, a);
    k_texte(MARGE, 97, F_TEXTE, K_SECOND, b);
    k_texte(MARGE, 110, F_TEXTE, K_SECOND, c);
}

// Une étoile de 9 sur 9, pleine ou creuse, à la main : les polices n'en ont pas.
static void etoile(int x, int y, bool pleine, couleur_t c)
{
    static const uint16_t PLEINE[9] = { 0x010, 0x010, 0x038, 0x1FF, 0x0FE, 0x07C, 0x07C, 0x0EE, 0x082 };
    static const uint16_t CREUSE[9] = { 0x010, 0x028, 0x028, 0x1EF, 0x082, 0x044, 0x054, 0x0AA, 0x0C6 };
    const uint16_t *t = pleine ? PLEINE : CREUSE;
    for (int r = 0; r < 9; r++)
        for (int k = 0; k < 9;)
        {
            if (!(t[r] >> (8 - k) & 1))
            {
                k++;
                continue;
            }
            int n = 1;
            while (k + n < 9 && (t[r] >> (8 - k - n) & 1))
                n++;
            d_rect(x + k, y + r, n, 1, c);
            k += n;
        }
}

// Le haut : « 4 SOUNDS · 1.0 M » (les poids ensemble, en milliers ou en
// millions), ou ce qu'on cherche ; SEARCH et le tri.
static void dessiner_titre(bool carte)
{
    uint32_t total = 0;
    for (int i = 0; i < P.nb; i++)
        total += liste[i].poids;
    uint32_t g = sig(sig(sig(2, (uint32_t)P.nb), sig(total, carte)), (uint32_t)P.nv);
    if (k_zone(CLE(Z_TITRE), sig_texte(g, P.cherche)))
    {
        k_effacer(0, 24, 136, 22);
        if (carte)
        {
            char texte[NOM_MAX * 2 + 32], poids[12];
            if (total < 1000)
                snprintf(poids, sizeof(poids), "%u BYTES", (unsigned)total);
            else if (total < 1000000)
                son_texte_poids(total, poids);
            else
                snprintf(poids, sizeof(poids), "%u.%u M", (unsigned)((total + 50000) / 1000000),
                         (unsigned)((total + 50000) / 100000 % 10));
            char quoi[NOM_MAX * 2];
            clavier_majuscules(P.cherche, quoi, sizeof(quoi));  // F_CAP : des capitales
            if (P.cherche[0])
                snprintf(texte, sizeof(texte), "%d OF %d: %s", P.nv, P.nb, quoi);
            else
                snprintf(texte, sizeof(texte), "%d SOUND%s · %s", P.nb, P.nb == 1 ? "" : "S", poids);
            k_texte_l(MARGE, 33, 128, F_CAP, K_SECOND, texte);
        }
        else
            k_texte(MARGE, 33, F_CAP, K_SECOND, "ON THE CARD");
    }
    if (carte && P.nb)
    {
        k_bouton(B_CHERCHER, CHERCHER_X, HAUT_Y, CHERCHER_L, 18, P.cherche[0] ? "CLEAR" : "SEARCH", BOUTON_CONTOUR);
        k_bouton(B_TRIER, TRIER_X, HAUT_Y, TRIER_L, 18, P.par_date ? "BY DATE" : "BY NAME", BOUTON_CONTOUR);
    }
}

static void dessiner_etiquettes(void)
{
    const fiche_son_t *f = courant();
    if (k_zone(CLE(Z_TITRE_ETIQ), sig_texte(1, f->nom)))
    {
        k_effacer(0, 24, 188, 22);
        k_texte_l(MARGE, 33, 176, F_CAP, K_SECOND, "TAG THE SOUND");
    }
    k_bouton(B_ANNULER_ETIQ, 196, HAUT_Y, 52, 18, "CANCEL", BOUTON_CONTOUR);
    int sienne = 0;
    for (int k = 0; k < NB_ETIQ; k++)
        if (!strcmp(f->etiquette, ETIQUETTES[k]))
            sienne = k;
    for (int k = 0; k < NB_ETIQ; k++)
        k_bouton(B_ETIQ + k, MARGE + (k % 2) * 124, ETIQ_Y + 2 + (k / 2) * ETIQ_PAS, ETIQ_L, 18, MOTS_ETIQ[k],
                 k == sienne ? BOUTON_PLEIN : BOUTON_CONTOUR);
    // Le cadre de la croix.
    if (k_zone(CLE(Z_CADRE_ETIQ), (uint32_t)P.choix + 1u))
        for (int k = 0; k < NB_ETIQ; k++)
            d_cadre(MARGE + (k % 2) * 124 - 2, ETIQ_Y + (k / 2) * ETIQ_PAS, ETIQ_L + 4, ETIQ_PAS, 0,
                    P.choix == k ? K_BLANC : K_NOIR);
}

static void dessiner(void)
{
    if (attente_en_cours())
    {
        attente_dessiner("ON THE CARD");
        return;
    }
    if (clavier_ouvert())
    {
        clavier_dessiner();
        return;
    }
    bool carte = carte_prete();
    if (carte && P.etiquetage)
    {
        dessiner_etiquettes();
        return;
    }
    dessiner_titre(carte);
    if (!carte)
    {
        message("No card.", "You can load, shape and play any sound.", "Saving needs a card: put one in, then",
                "touch CARD again.");
        k_bouton(B_REGARDER, 172, BOUTONS_Y, 76, 18, "LOOK AGAIN", BOUTON_CONTOUR);
        return;
    }
    if (P.nb == 0)
    {
        message("Nothing saved yet.", "A sound you save from EXPORT comes", "here. Load it, rename it, delete it.", "");
        return;
    }
    if (P.nv == 0)
    {
        message("No match.", "No sound has this in its name or tag.", "CLEAR shows them all again.", "");
        return;
    }
    for (int i = 0; i < LIGNES && P.haut + i < P.nv; i++)
    {
        const fiche_son_t *f = &liste[vue[P.haut + i]];
        char droite[24], poids[12];
        bool sample = f->forme == FORME_SAMPLE;
        son_texte_poids(f->poids, poids);
        if (sample)
            snprintf(droite, sizeof(droite), "SAMPLE · %s", poids);
        else
            snprintf(droite, sizeof(droite), "PATCH");
        int y = LIGNE_Y + i * LIGNE_H;
        bool choisie = P.haut + i == P.sel, cadre = choisie && P.bouton == C_ETOILE;
        k_cible(CIBLE_BOUTON, B_ETOILE + i, ETOILE_X, y, ETOILE_L, LIGNE_H);
        if (k_zone(CLE(Z_ETOILE + i), sig(sig(5, f->favori), (uint32_t)cadre)))
        {
            k_effacer(ETOILE_X, y, ETOILE_L, LIGNE_H);
            etoile(ETOILE_X + 7, y + 6, f->favori, f->favori ? K_BLANC : K_SECOND);
            if (cadre)
                d_cadre(ETOILE_X, y, ETOILE_L, LIGNE_H, 2, K_BLANC);
        }
        k_ligne(i, SON_X, y, SON_L, LIGNE_H, f->nom, f->etiquette, droite, sample ? MARQUE_PLEINE : MARQUE_CREUSE,
                choisie);
    }
    // La barre de défilement, quand il y en a plus qu'à l'écran.
    if (P.nv > LIGNES && k_zone(CLE(Z_BARRE), sig(sig(3, (uint32_t)P.haut), (uint32_t)P.nv)))
    {
        int h = LIGNES * LIGNE_H, pouce = h * LIGNES / P.nv;
        pouce = pouce < 8 ? 8 : pouce;
        k_effacer(250, LIGNE_Y, 2, h);
        d_rect(250, LIGNE_Y, 2, h, K_FILET);
        d_rect(250, LIGNE_Y + (h - pouce) * P.haut / (P.nv - LIGNES), 2, pouce, K_SECOND);
    }
    static const char *const MOTS[4] = { "DELETE", "RENAME", "TAG", "LOAD" };
    for (int i = 0; i < 4; i++)
        k_bouton(B_DES_BOUTONS[i], BOUTONS[i].x, BOUTONS_Y, BOUTONS[i].l, 18, MOTS[i],
                 i == C_CHARGER ? BOUTON_PLEIN : BOUTON_CONTOUR);
    // Le cadre de la croix, quand elle n'est ni sur LOAD ni sur l'étoile.
    if (k_zone(CLE(Z_CADRE), (uint32_t)P.bouton + 4u))
    {
        for (int i = 0; i < 3; i++)
            d_cadre(BOUTONS[i].x - 2, BOUTONS_Y - 2, BOUTONS[i].l + 4, 22, 0, P.bouton == i ? K_BLANC : K_NOIR);
        d_cadre(CHERCHER_X - 2, HAUT_Y - 2, CHERCHER_L + 4, 22, 0, P.bouton == C_CHERCHER ? K_BLANC : K_NOIR);
        d_cadre(TRIER_X - 2, HAUT_Y - 2, TRIER_L + 4, 22, 0, P.bouton == C_TRIER ? K_BLANC : K_NOIR);
    }
}

static void toucher(const stylet_t *s)
{
    if (attente_en_cours())
        return;
    if (clavier_ouvert())
    {
        clavier_toucher(s);
        return;
    }
    if (P.etiquetage)
    {
        if (k_appui(s, CIBLE_BOUTON, B_ANNULER_ETIQ))
            etiquette_annulee();
        for (int k = 0; k < NB_ETIQ; k++)
            if (k_appui(s, CIBLE_BOUTON, B_ETIQ + k))
            {
                etiquette_prise(k);
                return;
            }
        return;
    }
    if (k_appui(s, CIBLE_BOUTON, B_REGARDER))
        regarder();
    for (int i = 0; i < 4; i++)
        if (k_appui(s, CIBLE_BOUTON, B_DES_BOUTONS[i]))
            appuyer(i);
    if (k_appui(s, CIBLE_BOUTON, B_CHERCHER))
        chercher();
    if (k_appui(s, CIBLE_BOUTON, B_TRIER))
        trier();
    for (int i = 0; i < LIGNES; i++)
        if (k_appui(s, CIBLE_BOUTON, B_ETOILE + i) && P.haut + i < P.nv)
        {
            etoiler(i);
            return;
        }
    if (s->genre != CIBLE_LIGNE)
        return;
    if (s->phase == STYLET_POSE)
    {
        P.glisse_depart = P.haut;
        P.glisse = false;
        return;
    }
    int d = s->y0 - s->y;
    if (d >= 12 || d <= -12)
        P.glisse = true;
    if (P.glisse && P.nv > LIGNES)
    {
        // La liste suit le stylet : une ligne tous les LIGNE_H pixels.
        int haut = P.glisse_depart + (d + (d > 0 ? LIGNE_H / 2 : -LIGNE_H / 2)) / LIGNE_H;
        int max = P.nv - LIGNES;
        haut = haut < 0 ? 0 : (haut > max ? max : haut);
        if (haut != P.haut)
        {
            P.haut = haut;
            int sel = P.sel < haut ? haut : (P.sel >= haut + LIGNES ? haut + LIGNES - 1 : P.sel);
            choisir(sel);
            P.haut = haut;
        }
    }
    else if (!P.glisse && s->phase == STYLET_LEVE && s->dedans)
    {
        P.bouton = C_CHARGER;
        choisir(P.haut + s->id);
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    if (attente_en_cours())
        return KEY_TOUTES;
    if (clavier_ouvert())
        return clavier_touches(appuyees, tenues, lachees);
    if (!carte_prete())
    {
        if (appuyees & KEY_A)
            regarder();
        return KEY_A;
    }
    if (P.nb == 0)
        return 0;
    if (P.etiquetage)
    {
        if (appuyees & KEY_B)
            etiquette_annulee();
        else
        {
            // Deux colonnes : ↑ ↓ d'une rangée, ← → d'une colonne.
            if (appuyees & (KEY_UP | KEY_DOWN))
                P.choix = (P.choix + (appuyees & KEY_DOWN ? 2 : NB_ETIQ - 2)) % NB_ETIQ;
            if (appuyees & (KEY_LEFT | KEY_RIGHT))
                P.choix ^= 1;
            if (appuyees & KEY_A)
                etiquette_prise(P.choix);
        }
        return KEY_A | KEY_B | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT;
    }
    if (P.nv == 0)
    {
        if (appuyees & KEY_A)
            chercher();             // CLEAR
        return KEY_A | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT;
    }
    if (appuyees & (KEY_UP | KEY_DOWN))
    {
        // L'étoile reste tenue d'une ligne à l'autre.
        if (P.bouton != C_ETOILE)
            P.bouton = C_CHARGER;
        choisir(P.sel + (appuyees & KEY_DOWN ? 1 : -1));
    }
    if (appuyees & (KEY_LEFT | KEY_RIGHT))
        P.bouton = (P.bouton + (appuyees & KEY_RIGHT ? 1 : NB_C - 1)) % NB_C;
    if (appuyees & KEY_A)
        appuyer(P.bouton);
    return KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT | KEY_A;
}

static const page_t PAGE_ =
{
    .nom = "sound_card",
    .lieu = LIEU_SOUND,
    .rang = 1,
    .rail = "CARD",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .quoi = { "The sounds you saved:", "load, rename, tag", "or delete them." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .encore = encore,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
