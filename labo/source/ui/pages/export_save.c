// TakoTakt Lab : la page export_save (fiche L18).
//
// Planches : Export-Name, Export-Replace, Export-Saved. Nommer le son puis
// l'enregistrer sur la carte : un patch, une prise telle quelle, ou le sample
// qu'un rendu vient de finir. Un son de ce nom déjà là : une question avant de
// le remplacer. Sans carte, ou pour un son poussé pas encore rendu (ou retouché
// depuis son rendu), la page le dit et mène ailleurs.
//
// Écrire fige l'écran (un gros sample prend des secondes ; chercher le nom ouvre
// chaque fichier de la carte) : « Saving… » s'affiche d'abord, sur les deux écrans,
// et l'écriture part ensuite. Quitter la page avant n'écrit rien.
//
// Venu de SAVE FIRST (sound_perdre), le bouton plein de SAVED reprend ce qui
// attendait, à la place de NEW SOUND.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/sample.h"
#include "ds/carte.h"
#include "modele/type.h"
#include "moteur/rendu_sample.h"
#include "ui/clavier.h"
#include "ui/pages.h"

enum { E_NOM, E_ECRIT, E_FAIT, E_SANS_CARTE, E_A_RENDRE };
enum { B_REGLER = 1, B_NEUF, B_REGARDER, B_RENDRE, B_REPRENDRE };
// La ROM dessine un écran par image et l'envoie à la suivante : « Saving… » est
// devant les yeux à la troisième.
#define IMAGES_AVANT_ECRIRE 3
enum { Z_TEXTE = 1, Z_CADRE };
#define CLE(z) K_CLE(0x400 + (z))

static struct
{
    int etat;
    int bouton;             // ce que tient la croix sur SAVED : 0 KEEP SHAPING, 1 le bouton plein
    int images;             // depuis que « Saving… » est demandé
    bool remplacer;         // la question est répondue
    char cible[FICHIER_MAX];    // le fichier où ce nom s'écrit (carte_cible)
    bool trop_lourd;
    char retour[24];        // la page d'où export_enregistrer a appelé
    char nom[NOM_MAX + 2];  // le son enregistré (nom_propre regarde deux octets au-delà)
} E;

static void preparer(void);

// Le nom, au clavier

static void dire_nom(const char *nom, const char *deja)
{
    char fichier[FICHIER_MAX], son_[FICHIER_MAX + 4];
    projet_fichier_de(nom, fichier);
    snprintf(son_, sizeof(son_), "%s.son", deja ? deja : fichier);
    haut_dire("SAVE AS", nom, "", "takotakt/sons/", nom[0] ? son_ : "", deja ? "is already there." : "", -1);
}

static void nom_change(const char *nom)
{
    dire_nom(nom, NULL);
}

static void annuler(void)
{
    const char *vers = E.retour[0] ? E.retour : "export_form";
    clavier_fermer();
    page_ouvrir(vers);
}

// Le poids, pour l'écran du haut : « 654 » et « K ».
static void dire_fait(const sample_t *smp, uint32_t poids)
{
    if (!smp)
    {
        haut_dire("ON THE CARD", "Patch", "", "40 settings. In a", "TakoTakt DS project", "it is copied in.", -1);
        return;
    }
    char valeur[12], note1[32], note2[32], reste[12], a[8], b[8];
    son_texte_poids(poids, valeur);
    char *k = strchr(valeur, 'K');
    if (k && k > valeur && k[-1] == ' ')
        k[-1] = 0;
    texte_note(smp->zones[0].racine, a);
    texte_note(smp->zones[smp->nb_zones - 1].racine, b);
    if (smp->nb_zones > 1)
        snprintf(note1, sizeof(note1), "%d zones · %s to %s", smp->nb_zones, a, b);
    else
        snprintf(note1, sizeof(note1), "1 zone · %s", a);
    // Ce qu'un projet de TakoTakt DS tient de samples, là où tourne le Lab.
    const uint32_t projet = rendu_poids_projet();
    uint32_t libre = poids < projet ? projet - poids : 0;
    son_texte_poids(libre, reste);
    snprintf(note2, sizeof(note2), "%s left for samples", reste);
    int pm = poids < projet ? (int)((uint64_t)poids * 1000 / projet) : 1000;
    haut_dire("ON THE CARD", valeur, k ? "K" : "", note1, note2, "in a project.", pm);
}

static void enregistrer(const char *propre)
{
    son_t s = *son();
    memcpy(s.nom, propre, NOM_MAX);
    // Avant d'écrire : ce qui part, une fois fini, et ce qu'il pèse.
    type_finir();
    const sample_t *smp = carte_sample(&s);
    uint32_t poids = smp ? carte_poids(&s, NULL) : POIDS_PATCH;
    if (!carte_enregistrer_dans(&s, E.cible))
    {
        E.etat = E_NOM;
        haut_dire("CARD", "Failed", "", "Could not write. The", "sound stays in the", "Lab: check the card.", -1);
        return;
    }
    son_nommer(propre);
    son_marquer(false);
    memcpy(E.nom, propre, NOM_MAX);
    clavier_fermer();
    E.etat = E_FAIT;
    E.bouton = 1;
    dire_fait(smp, poids);
}

static void demander(bool remplacer)
{
    E.etat = E_ECRIT;
    E.images = 0;
    E.remplacer = remplacer;
    nom_change(clavier_nom());
}

static void valider(const char *nom)
{
    (void)nom;
    demander(false);
}

static void remplacer_repondu(bool oui)
{
    if (oui)
        demander(true);
    else
        nom_change(clavier_nom());
}

// Le mot est à l'écran : écrire, ou demander d'abord si le nom est pris. Le nom ne
// se cherche qu'une fois : la question répondue, le fichier est connu.
static void ecrire(void)
{
    char propre[NOM_MAX + 2] = { 0 };
    snprintf(propre, NOM_MAX, "%s", clavier_nom());
    nom_propre(propre);
    if (E.remplacer || !carte_cible(propre, E.cible))
    {
        enregistrer(propre);
        return;
    }
    E.etat = E_NOM;
    char titre[64], ligne[64];
    snprintf(titre, sizeof(titre), "%s is already there.", propre);
    snprintf(ligne, sizeof(ligne), "Projects that play %s will play", propre);
    feuille_t q =
    {
        .sur = "ON THE CARD",
        .titre = titre,
        .lignes = { "Replace it?", ligne, "the new one. Or go back and rename." },
        .non = "BACK",
        .oui = "REPLACE",
        .reponse = remplacer_repondu,
    };
    feuille_ouvrir(&q);
    dire_nom(propre, E.cible);
}

static const demande_t NOMMER =
{
    .titre = "NAME THE SOUND",
    .valider = "SAVE",
    .oui = valider,
    .non = annuler,
    .change = nom_change,
};

// Arriver : ce que la page peut faire du son en cours.
static void preparer(void)
{
    clavier_fermer();
    haut_taire();
    E.bouton = 1;
    if (!carte_prete() && !carte_regarder())
    {
        E.etat = E_SANS_CARTE;
        haut_vue("portrait");
        haut_dire("CARD", "None", "", "Nothing is lost: the", "sound stays in the Lab.", "", -1);
        return;
    }
    int quoi = carte_ecriture(son());
    haut_vue(quoi == ECRIRE_SAMPLE ? "rendu" : "portrait");
    if (quoi == ECRIRE_A_RENDRE)
    {
        E.etat = E_A_RENDRE;
        E.trop_lourd = son_poids(son()) > rendu_poids_max();
        haut_dire("SAVE", E.trop_lourd ? "Too big" : "Render", "", "A pushed sound is", "saved as a sample.", "", -1);
        return;
    }
    E.etat = E_NOM;
    clavier_ouvrir(son()->nom, &NOMMER);
}

// Nommer le son et l'enregistrer (les autres pages d'EXPORT).
void export_enregistrer(void)
{
    const page_t *p = page();
    bool ici = p && !strcmp(p->nom, "export_save");
    if (!ici)
        snprintf(E.retour, sizeof(E.retour), "%s", p ? p->nom : "");
    if (ici)
        preparer();
    else
        page_ouvrir("export_save");
}

static void fermer(void)
{
    clavier_fermer();
    E.retour[0] = 0;
}

static void texte_fait(void)
{
    if (!k_zone(CLE(Z_TEXTE), sig_texte(sig_texte(sig(1, (uint32_t)E.etat), E.nom), sound_attente() ? sound_attente() : "")))
        return;
    k_effacer(MARGE, 24, LARGE, 112);
    k_texte(MARGE, 32, F_CAP, K_SECOND, "SAVED");
    const police_t *p = k_largeur(F_GRANDE, E.nom) <= LARGE ? F_GRANDE : F_TITRE;
    k_texte_l(MARGE, p == F_GRANDE ? 46 : 50, LARGE, p, K_BLANC, E.nom);
    k_texte(MARGE, 78, F_TEXTE, K_TEXTE, "On the card, with its recipe:");
    k_texte(MARGE, 91, F_TEXTE, K_SECOND, "the Lab can open it again and change it.");
    const char *attente = sound_attente();
    k_texte(MARGE, 112, F_CAP, K_SECOND, attente ? "STILL WAITING" : "IN TAKOTAKT DS");
    if (attente)
        k_texte_l(MARGE, 125, LARGE, F_CAP, K_TEXTE, attente);
    else
        k_texte(MARGE, 124, F_TEXTE, K_TEXTE, "Son › the list of sounds › Carte");
}

static void tache(void)
{
    if (E.etat == E_ECRIT && ++E.images >= IMAGES_AVANT_ECRIRE)
        ecrire();
    // Arrivé X tenu : la prise n'était pas celle du son, elle l'est au lâcher.
    else if (E.etat == E_A_RENDRE && carte_ecriture(son()) != ECRIRE_A_RENDRE)
        preparer();
}

static void dessiner(void)
{
    switch (E.etat)
    {
        case E_NOM:
            clavier_dessiner();
            break;
        case E_ECRIT:
            if (k_zone(CLE(Z_TEXTE), sig(4, 0)))
            {
                k_effacer(MARGE, 24, LARGE, 112);
                k_texte(MARGE, 31, F_CAP, K_SECOND, "SAVE");
                k_texte(MARGE, 62, F_TITRE, K_BLANC, "Saving…");
                k_texte(MARGE, 84, F_TEXTE, K_SECOND, "The screen stops while the card writes.");
            }
            break;
        case E_FAIT:
            texte_fait();
            k_bouton(B_REGLER, 8, 140, 84, 20, "KEEP SHAPING", BOUTON_CONTOUR);
            if (sound_attente())
                k_bouton(B_REPRENDRE, 178, 140, 70, 20, "CONTINUE", BOUTON_PLEIN);
            else
                k_bouton(B_NEUF, 178, 140, 70, 20, "NEW SOUND", BOUTON_PLEIN);
            // Le cadre de la croix, quand elle est sur KEEP SHAPING.
            if (k_zone(CLE(Z_CADRE), (uint32_t)E.bouton + 4u))
                d_cadre(6, 138, 88, 24, 0, E.bouton == 0 ? K_BLANC : K_NOIR);
            break;
        case E_SANS_CARTE:
            if (k_zone(CLE(Z_TEXTE), sig(2, 0)))
            {
                k_effacer(MARGE, 24, LARGE, 112);
                k_texte(MARGE, 31, F_CAP, K_SECOND, "SAVE");
                k_texte(MARGE, 62, F_TITRE, K_BLANC, "No card.");
                k_texte(MARGE, 84, F_TEXTE, K_SECOND, "You can load, shape and play any sound.");
                k_texte(MARGE, 97, F_TEXTE, K_SECOND, "Saving needs a card: put one in, then");
                k_texte(MARGE, 110, F_TEXTE, K_SECOND, "touch LOOK AGAIN.");
            }
            k_bouton(B_REGARDER, 172, 142, 76, 18, "LOOK AGAIN", BOUTON_CONTOUR);
            break;
        default:
            if (k_zone(CLE(Z_TEXTE), sig(3, E.trop_lourd)))
            {
                k_effacer(MARGE, 24, LARGE, 112);
                k_texte(MARGE, 31, F_CAP, K_SECOND, "SAVE");
                k_texte(MARGE, 62, F_TITRE, K_BLANC, E.trop_lourd ? "Too big." : "Not rendered yet.");
                k_texte(MARGE, 84, F_TEXTE, K_SECOND, E.trop_lourd ? "Its sample would pass 1 024 K:" : "A pushed sound is saved as a sample:");
                k_texte(MARGE, 97, F_TEXTE, K_SECOND, E.trop_lourd ? "fewer zones or a shorter loop." : "render it first, then save it.");
            }
            k_bouton(B_RENDRE, 188, 140, 60, 20, E.trop_lourd ? "SAMPLE" : "RENDER", BOUTON_PLEIN);
            break;
    }
}

static void appuyer(int bouton)
{
    switch (bouton)
    {
        case B_REGLER: lieu_ouvrir(LIEU_SYNTH); break;
        case B_NEUF: page_ouvrir("sound_new"); break;
        case B_REGARDER: preparer(); break;
        case B_RENDRE: page_ouvrir("export_sample"); break;
        case B_REPRENDRE: sound_reprendre(); break;
    }
}

static void toucher(const stylet_t *s)
{
    if (E.etat == E_ECRIT)
        return;
    if (clavier_ouvert())
    {
        clavier_toucher(s);
        return;
    }
    for (int b = B_REGLER; b <= B_REPRENDRE; b++)
        if (k_appui(s, CIBLE_BOUTON, b))
            appuyer(b);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    if (E.etat == E_ECRIT)
        return KEY_A | KEY_B | KEY_X | KEY_Y | KEY_L | KEY_R | KEY_START | KEY_SELECT | KEY_UP | KEY_DOWN | KEY_LEFT
               | KEY_RIGHT;
    if (clavier_ouvert())
        return clavier_touches(appuyees, tenues, lachees);
    if (E.etat == E_FAIT)
    {
        if (appuyees & (KEY_LEFT | KEY_RIGHT))
            E.bouton = !E.bouton;
        if (appuyees & KEY_A)
            appuyer(!E.bouton ? B_REGLER : sound_attente() ? B_REPRENDRE : B_NEUF);
        else if (appuyees & KEY_B)
            appuyer(B_REGLER);
        return KEY_A | KEY_B | KEY_LEFT | KEY_RIGHT;
    }
    if (E.etat == E_SANS_CARTE)
    {
        if (appuyees & KEY_A)
            preparer();
        return KEY_A;
    }
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "export_save",
    .lieu = LIEU_EXPORT,
    .rang = 2,
    .rail = "SAVE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",       // « rendu » pour un sample rendu (preparer)
    .quoi = { "Give it a name, and", "write it to the card." },
    .ouvrir = preparer,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
