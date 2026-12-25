// TakoTakt Lab : la page sound_card (fiche L18).
//
// Planches : Sound-Card, Sound-Delete, Sound-No-Card. Les sons enregistrés sur
// la carte : LOAD les rouvre avec leur recette (après la question de
// sound_perdre), RENAME ouvre le clavier à la place de la liste, DELETE demande.
// Au stylet, on touche une ligne, et glisser fait défiler ; à la croix, ↑ ↓ d'une
// ligne à l'autre, ← → d'un bouton à l'autre, A l'appuie (LOAD au départ).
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
#define LIGNE_Y 42
#define LIGNE_H 24
#define BOUTONS_Y 142

enum { B_SUPPRIMER = 1, B_RENOMMER, B_CHARGER, B_REGARDER };
enum { Z_TITRE = 1, Z_VIDE, Z_BARRE, Z_CADRE };
#define CLE(z) K_CLE(0x200 + (z))

static const struct
{
    int x, l;
} BOUTONS[3] = { { 8, 56 }, { 70, 56 }, { 192, 56 } };

static fiche_son_t liste[SONS_MAX];
static struct
{
    int nb, sel, haut;
    int bouton;                     // celui que tient la croix : 0 DELETE, 1 RENAME, 2 LOAD
    int glisse_depart;
    bool glisse;
    bool dire;                      // l'écran du haut est à réécrire
    char choisi[FICHIER_MAX];       // le fichier de la ligne choisie, pour le retrouver
    char charge[FICHIER_MAX];       // celui du son en cours, s'il vient de la carte
    char renomme[FICHIER_MAX], renomme_nom[NOM_MAX];
} P;

static void choisir(int i)
{
    if (P.nb == 0)
        return;
    P.sel = i < 0 ? 0 : (i >= P.nb ? P.nb - 1 : i);
    if (P.sel < P.haut)
        P.haut = P.sel;
    if (P.sel >= P.haut + LIGNES)
        P.haut = P.sel - LIGNES + 1;
    memcpy(P.choisi, liste[P.sel].fichier, FICHIER_MAX);
    P.dire = true;
}

static void relire(void)
{
    P.nb = carte_lister(liste, SONS_MAX);
    int sel = 0;
    for (int i = 0; i < P.nb; i++)
        if (!strcmp(liste[i].fichier, P.choisi))
            sel = i;
    int max = P.nb > LIGNES ? P.nb - LIGNES : 0;
    if (P.haut > max)
        P.haut = max;
    choisir(sel);
    P.dire = true;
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
    else
    {
        portrait_du(&liste[P.sel], false);
        haut_dire("ON THE CARD", liste[P.sel].nom, "", "A filled dot: a sample.", "A hollow dot: a patch.", "", -1);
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
    memcpy(a_charger, liste[P.sel].fichier, FICHIER_MAX);
    memcpy(a_charger_nom, liste[P.sel].nom, NOM_MAX);
    a_charger_sample = liste[P.sel].forme == FORME_SAMPLE;
    clavier_majuscules(liste[P.sel].nom, nom, sizeof(nom));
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
    const fiche_son_t *f = &liste[P.sel];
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
        if (en_cours && P.nb)
            son_nommer(liste[P.sel].nom);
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
    memcpy(P.renomme, liste[P.sel].fichier, FICHIER_MAX);
    memcpy(P.renomme_nom, liste[P.sel].nom, NOM_MAX);
    clavier_ouvrir(liste[P.sel].nom, &RENOMMER);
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
    if (bouton == 0)
        supprimer();
    else if (bouton == 1)
        renommer();
    else
        charger();
}

// La page

static void ouvrir(void)
{
    clavier_fermer();
    if (!carte_prete())
        carte_regarder();
    P.bouton = 2;
    if (carte_compter() > FICHIERS_VITE)
    {
        P.nb = 0;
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
    // « 4 SOUNDS · 1.0 M » : les poids ensemble, en milliers ou en millions.
    uint32_t total = 0;
    for (int i = 0; i < P.nb; i++)
        total += liste[i].poids;
    bool carte = carte_prete();
    if (k_zone(CLE(Z_TITRE), sig(sig(2, (uint32_t)P.nb), sig(total, carte))))
    {
        k_effacer(0, 24, LARGEUR, 16);
        k_texte(MARGE, 31, F_CAP, K_SECOND, "ON THE CARD");
        if (carte)
        {
            char poids[12], droite[32];
            if (total < 1000000)
                son_texte_poids(total, poids);
            else
                snprintf(poids, sizeof(poids), "%u.%u M", (unsigned)((total + 50000) / 1000000),
                         (unsigned)((total + 50000) / 100000 % 10));
            snprintf(droite, sizeof(droite), "%d SOUND%s · %s", P.nb, P.nb == 1 ? "" : "S", poids);
            k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, droite);
        }
    }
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
    for (int i = 0; i < LIGNES && P.haut + i < P.nb; i++)
    {
        const fiche_son_t *f = &liste[P.haut + i];
        char droite[24], poids[12];
        bool sample = f->forme == FORME_SAMPLE;
        son_texte_poids(f->poids, poids);
        if (sample)
            snprintf(droite, sizeof(droite), "SAMPLE · %s", poids);
        else
            snprintf(droite, sizeof(droite), "PATCH");
        k_ligne(i, MARGE, LIGNE_Y + i * LIGNE_H, LARGE, LIGNE_H, f->nom, NULL, droite,
                sample ? MARQUE_PLEINE : MARQUE_CREUSE, P.haut + i == P.sel);
    }
    // La barre de défilement, quand il y en a plus qu'à l'écran.
    if (P.nb > LIGNES && k_zone(CLE(Z_BARRE), sig(sig(3, (uint32_t)P.haut), (uint32_t)P.nb)))
    {
        int h = LIGNES * LIGNE_H, pouce = h * LIGNES / P.nb;
        pouce = pouce < 8 ? 8 : pouce;
        k_effacer(250, LIGNE_Y, 2, h);
        d_rect(250, LIGNE_Y, 2, h, K_FILET);
        d_rect(250, LIGNE_Y + (h - pouce) * P.haut / (P.nb - LIGNES), 2, pouce, K_SECOND);
    }
    static const char *const MOTS[3] = { "DELETE", "RENAME", "LOAD" };
    for (int i = 0; i < 3; i++)
        k_bouton(B_SUPPRIMER + i, BOUTONS[i].x, BOUTONS_Y, BOUTONS[i].l, 18, MOTS[i],
                 i == 2 ? BOUTON_PLEIN : BOUTON_CONTOUR);
    // Le cadre de la croix, quand elle n'est pas sur LOAD.
    if (k_zone(CLE(Z_CADRE), (uint32_t)P.bouton + 4u))
    {
        for (int i = 0; i < 2; i++)
        {
            int x = BOUTONS[i].x - 2, l = BOUTONS[i].l + 4;
            d_cadre(x, BOUTONS_Y - 2, l, 22, 0, P.bouton == i ? K_BLANC : K_NOIR);
        }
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
    if (k_appui(s, CIBLE_BOUTON, B_REGARDER))
        regarder();
    for (int i = 0; i < 3; i++)
        if (k_appui(s, CIBLE_BOUTON, B_SUPPRIMER + i))
            appuyer(i);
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
    if (P.glisse && P.nb > LIGNES)
    {
        // La liste suit le stylet : une ligne tous les LIGNE_H pixels.
        int haut = P.glisse_depart + (d + (d > 0 ? LIGNE_H / 2 : -LIGNE_H / 2)) / LIGNE_H;
        int max = P.nb - LIGNES;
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
        P.bouton = 2;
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
    if (appuyees & (KEY_UP | KEY_DOWN))
    {
        P.bouton = 2;
        choisir(P.sel + (appuyees & KEY_DOWN ? 1 : -1));
    }
    if (appuyees & (KEY_LEFT | KEY_RIGHT))
        P.bouton = (P.bouton + (appuyees & KEY_RIGHT ? 1 : 2)) % 3;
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
    .ouvrir = ouvrir,
    .fermer = fermer,
    .encore = encore,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
