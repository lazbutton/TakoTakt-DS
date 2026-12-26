// TakoTakt Lab : la page sound_projet (fiche L14).
//
// Planche : Sound-Project. Le son d'une piste d'un projet de TakoTakt DS. Deux
// listes : les projets de takotakt/projets/, puis les quatre pistes de celui
// qu'on ouvre. Le projet n'est que lu (carte_projet : projet_relire), rien n'y
// est écrit. La croix va d'une ligne à l'autre ; A ouvre ou charge ; BACK et B
// reviennent en arrière.
//
// Le son d'une piste est son patch : celui d'un son d'usine porte son nom (au
// mixage près, comme dans TakoTakt DS), un autre celui du projet et de la
// piste. En « un seul instrument », les quatre pistes jouent le son de la
// première. Une piste qui lit un sample ne se charge pas ici : elle se rouvre
// par CARD.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ui/attente.h"
#include "ui/pages.h"
#include "ui/pages/sound_commun.h"
#include "ui/pages/sound_projet.h"
#include "ui/vues/portrait.h"

#define PROJETS_MAX 64
#define VISIBLES 4
#define LIGNE_Y 44
#define LIGNE_H 24
#define SEUIL 8
#define CRAN 20

enum { B_RETOUR, B_OUI };               // BACK ; OPEN ou LOAD

static const source_projets_t CARTE = { carte_prete, carte_projets, carte_projet, carte_compter_projets };
static const source_projets_t *source = &CARTE;

static struct
{
    bool pistes;                        // les pistes d'un projet, sinon la liste des projets
    int nb, focus, haut, haut_pose;     // les projets
    int piste;                          // la piste que tient la croix
    bool glisse;
    char fichier[FICHIER_MAX];          // le projet ouvert
    uint32_t vu;                        // ce que l'écran du haut dit
} U;
static fiche_projet_lab_t liste[PROJETS_MAX];
static projet_t projet;

void sound_projet_source(const source_projets_t *s)
{
    source = s ? s : &CARTE;
    memset(&U, 0, sizeof(U));
}

// Le son d'une piste

static const patch_t *patch_de(int t)
{
    return &projet.pistes[projet.solo ? 0 : t].patch;
}

static const char *sample_de(int t)
{
    return projet.samples[projet.solo ? 0 : t];
}

// Le son d'usine dont ce patch est la copie, au mixage près ; −1 : aucun.
static int usine_de(const patch_t *p)
{
    int presque = -1;
    for (int k = 0; k < NB_PREREGLAGES; k++)
    {
        const patch_t *q = &PREREGLAGES[k].patch;
        if (!memcmp(p, q, sizeof(patch_t)))
            return k;
        bool pareil = presque < 0;
        for (int i = 0; pareil && i < NB_PARAMS; i++)
            pareil = i == P_VOLUME || i == P_PAN || i == P_ECHO || p->p[i] == q->p[i];
        if (pareil)
            presque = k;
    }
    return presque;
}

// Ce que dit la ligne : le son d'usine, le fichier d'un sample, ou un son retouché.
static const char *libelle(int t)
{
    if (sample_de(t)[0])
        return sample_de(t);
    int k = usine_de(patch_de(t));
    return k >= 0 ? PREREGLAGES[k].nom : "Edited sound";
}

// Le nom qu'il prend une fois chargé.
static void nommer(int t, char nom[NOM_MAX])
{
    int k = usine_de(patch_de(t));
    // Entier d'abord ; nom_propre le coupe à NOM_MAX sans casser un caractère.
    char tampon[2 * NOM_MAX] = { 0 };
    if (k >= 0)
        snprintf(tampon, sizeof(tampon), "%s", PREREGLAGES[k].nom);
    else
        snprintf(tampon, sizeof(tampon), "%s %s", projet.nom, NOMS_PISTES[t]);
    nom_propre(tampon);
    memcpy(nom, tampon, NOM_MAX);
}

static void son_de_piste(int t, son_t *s)
{
    son_init(s);
    s->patch = *patch_de(t);
    son_borner(s);
    nommer(t, s->nom);
}

// Aller et venir

static int haut_max(void)
{
    return U.nb > VISIBLES ? U.nb - VISIBLES : 0;
}

static void montrer_focus(void)
{
    if (U.focus < U.haut)
        U.haut = U.focus;
    else if (U.focus >= U.haut + VISIBLES)
        U.haut = U.focus - VISIBLES + 1;
    if (U.haut > haut_max())
        U.haut = haut_max();
}

static void retour(void)
{
    if (U.pistes)
    {
        U.pistes = false;
        montrer_focus();
    }
    else
    {
        page_ouvrir("sound_new");
    }
}

static void ouvrir_projet(void)
{
    if (U.focus >= U.nb || !source->lire(liste[U.focus].fichier, &projet))
    {
        haut_dire("FROM A PROJECT", "Unreadable", "", "This project can't", "be read.", "", -1);
        return;
    }
    strcpy(U.fichier, liste[U.focus].fichier);
    U.pistes = true;
    U.piste = 0;
}

static void charger(void)
{
    if (sample_de(U.piste)[0])
        return;
    son_t s;
    char nom[NOM_MAX], quoi[NOM_MAX + 12], ligne[NOM_MAX + 8];
    son_de_piste(U.piste, &s);
    en_capitales(nom, sizeof(nom), s.nom);
    snprintf(quoi, sizeof(quoi), "LOADING %s", nom);
    snprintf(ligne, sizeof(ligne), "%s loaded", s.nom);
    charger_demande(&s, quoi, ligne);
}

static void agir(void)
{
    if (U.pistes)
        charger();
    else
        ouvrir_projet();
}

static void lister(void)
{
    U.nb = source->prete() ? source->lister(liste, PROJETS_MAX) : 0;
    // Au retour d'une autre page : les pistes du même projet, s'il est encore là.
    int ici = -1;
    for (int i = 0; i < U.nb; i++)
        if (U.fichier[0] && !strcmp(liste[i].fichier, U.fichier))
            ici = i;
    if (ici >= 0)
        U.focus = ici;
    else
        U.pistes = false;
    if (U.focus >= U.nb)
        U.focus = U.nb ? U.nb - 1 : 0;
    montrer_focus();
    U.vu = 0;
}

static void ouvrir(void)
{
    if (source->prete() && source->compter && source->compter() > FICHIERS_VITE)
    {
        U.nb = 0;
        haut_dire("FROM A PROJECT", "Reading", "", "Each project is", "opened to list it.", "", -1);
        attente_demander("Reading the card…", lister);
        return;
    }
    lister();
}

static void fermer(void)
{
    attente_oublier();
    apercu_fin();
}

// L'écran du haut : ce que tient la croix, et le patch d'une piste (vue
// « portrait ») quand ce n'est pas le son en cours.

static void decrire(int t)
{
    static const char *const NOMS[3] = { "WAVES", "FILTER", "PLAYS" };
    son_t s;
    son_de_piste(t, &s);
    if (!memcmp(&s.patch, &son()->patch, sizeof(patch_t)) && !strcmp(s.nom, son()->nom))
    {
        portrait_taire();
        return;
    }
    char a[TEXTE_CASE], b[TEXTE_CASE], ondes[64], filtre[64], jeu[64], titre[40];
    reglage_texte_case(P_FORME1, son_lire(&s, P_FORME1), a);
    reglage_texte_case(P_FORME2, son_lire(&s, P_FORME2), b);
    int mix = son_lire(&s, P_MIX);
    if (son_lire(&s, P_MODE) == MODE_MIX && (mix == 0 || mix == 127))
    {
        snprintf(ondes, sizeof(ondes), "%s", mix ? b : a);
    }
    else
    {
        int n = snprintf(ondes, sizeof(ondes), "%s + %s", a, b);
        if (son_lire(&s, P_DESACCORD) != REGLAGES[P_DESACCORD].centre)
        {
            reglage_texte_case(P_DESACCORD, son_lire(&s, P_DESACCORD), a);
            snprintf(ondes + n, sizeof(ondes) - (size_t)n, ", %s", a);
        }
    }
    reglage_texte_case(P_FILTRE, son_lire(&s, P_FILTRE), a);
    reglage_texte_case(P_COUPURE, son_lire(&s, P_COUPURE), b);
    snprintf(filtre, sizeof(filtre), "%s %s", a, b);
    reglage_texte_case(P_JEU, son_lire(&s, P_JEU), a);
    reglage_texte_case(P_UNISSON, son_lire(&s, P_UNISSON), b);
    snprintf(jeu, sizeof(jeu), "%s, %s a note", a, b);
    int k = usine_de(&s.patch);
    snprintf(titre, sizeof(titre), "%s · PROJECT", k >= 0 ? FAMILLES_USINE[usine_famille(k)] : "A TRACK");
    const char *const valeurs[3] = { ondes, filtre, jeu };
    portrait_dire(titre, NOMS, valeurs);
}

// « TRACK 1 OF FINAL » : le nom du projet coupé à ce que la place tient.
static void avec_projet(char *dest, size_t n, const char *avant, const char *nom, const char *apres, int place)
{
    char capitales[NOM_MAX];
    en_capitales(capitales, sizeof(capitales), nom);
    size_t l = strlen(capitales);
    snprintf(dest, n, "%s%s%s", avant, capitales, apres);
    while (l && k_largeur(F_CAP, dest) > place)
    {
        do
            l--;
        while (l && ((unsigned char)capitales[l] & 0xC0) == 0x80);
        capitales[l] = 0;
        snprintf(dest, n, "%s%s%s", avant, capitales, apres);
    }
}

static void dire(void)
{
    uint32_t g = sig(sig(sig(sig(3, (uint32_t)U.pistes), (uint32_t)U.focus), (uint32_t)U.piste), (uint32_t)U.nb);
    g = sig_texte(sig_texte(g, son()->nom), U.fichier);
    if (g == U.vu)
        return;
    U.vu = g;
    if (!U.pistes)
    {
        portrait_taire();
        if (!source->prete())
            haut_dire("FROM A PROJECT", "No card", "", "Projects are read", "from the SD card.", "", -1);
        else if (!U.nb)
            haut_dire("FROM A PROJECT", "No project", "", "TakoTakt DS keeps", "them on the card.", "", -1);
        else
            haut_dire("PICK A PROJECT", liste[U.focus].nom, "", "Then the sound of", "one of its tracks.", "", -1);
        return;
    }
    char sur[64], piste[24];
    snprintf(piste, sizeof(piste), "TRACK %d OF ", U.piste + 1);
    // Les notes tiennent la droite de la même ligne : le nom du projet se coupe avant elles.
    bool sample = sample_de(U.piste)[0];
    const char *const NOTES[2][3] =
    {
        { "The project is only", "read: nothing in it", "changes." },
        { "This track plays a", "sample: open it", "from CARD." },
    };
    int place = LARGE - 8;
    for (int k = 0; k < 3; k++)
    {
        int l = LARGE - 8 - k_largeur(F_PETITE, NOTES[sample][k]);
        place = l < place ? l : place;
    }
    avec_projet(sur, sizeof(sur), piste, projet.nom, "", place);
    haut_dire(sur, sample ? sample_de(U.piste) : libelle(U.piste), "", NOTES[sample][0], NOTES[sample][1],
              NOTES[sample][2], -1);
    if (sample)
        portrait_taire();
    else
        decrire(U.piste);
}

static void tache(void)
{
    if (attente_en_cours())
    {
        attente_tache();
        return;
    }
    apercu_tache();
    if (!feuille_ouverte())
        dire();
}

// Le dessin

static void entete(const char *droite)
{
    if (!k_zone(K_CLE(0), sig_texte(4, droite)))
        return;
    k_effacer(MARGE, 28, LARGE, 13);
    k_texte(MARGE, 31, F_CAP, K_SECOND, "FROM A PROJECT");
    k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, droite);
}

static void dessiner(void)
{
    if (attente_en_cours())
    {
        attente_dessiner("FROM A PROJECT");
        return;
    }
    char droite[64] = "";
    if (U.pistes)
        avec_projet(droite, sizeof(droite), "", projet.nom, projet.solo ? " · 1 INSTRUMENT" : " · 4 TRACKS",
                    LARGE - k_largeur(F_CAP, "FROM A PROJECT") - 8);
    else if (U.nb)
        snprintf(droite, sizeof(droite), "%d PROJECT%s", U.nb, U.nb > 1 ? "S" : "");
    entete(droite);

    bool rien = !U.pistes && !U.nb;
    if (U.pistes)
    {
        for (int t = 0; t < NB_PISTES; t++)
        {
            char nom[NOM_MAX];
            en_capitales(nom, sizeof(nom), NOMS_PISTES[t]);
            k_ligne(t, MARGE, LIGNE_Y + t * LIGNE_H, LARGE, LIGNE_H, libelle(t), NULL, nom, MARQUE_AUCUNE, t == U.piste);
        }
    }
    else
    {
        if (U.nb > VISIBLES)
            k_cible(CIBLE_SURFACE, 0, MARGE, LIGNE_Y, LARGE, VISIBLES * LIGNE_H);
        for (int k = 0; k < VISIBLES && U.haut + k < U.nb; k++)
        {
            int i = U.haut + k;
            k_ligne(k, MARGE, LIGNE_Y + k * LIGNE_H, LARGE, LIGNE_H, liste[i].nom, NULL, NULL, MARQUE_AUCUNE,
                    i == U.focus);
        }
        int h = VISIBLES * LIGNE_H;
        if (k_zone(K_CLE(1), sig(sig(5, (uint32_t)U.nb), (uint32_t)U.haut)))
        {
            k_effacer(250, LIGNE_Y, 2, h);
            if (U.nb > VISIBLES)
            {
                d_rect(250, LIGNE_Y, 2, h, K_FILET);
                d_rect(250, LIGNE_Y + h * U.haut / U.nb, 2, h * VISIBLES / U.nb, K_SECOND);
            }
        }
        if (rien && k_zone(K_CLE(2), sig(6, source->prete())))
        {
            k_effacer(MARGE, 73, LARGE, 16);
            k_texte_centre(MARGE, 76, LARGE, F_TEXTE, K_SECOND,
                           source->prete() ? "No project on the card." : "No card.");
        }
    }
    k_bouton(B_RETOUR, MARGE, 142, 60, 18, "BACK", BOUTON_CONTOUR);
    bool peut = U.pistes ? !sample_de(U.piste)[0] : U.nb > 0;
    k_bouton(B_OUI, 188, 142, 60, 18, U.pistes ? "LOAD" : "OPEN", peut ? BOUTON_PLEIN : BOUTON_POINTILLE);
}

// Les gestes

static void toucher(const stylet_t *s)
{
    if (attente_en_cours())
        return;
    if (s->genre == CIBLE_BOUTON)
    {
        if (k_appui(s, CIBLE_BOUTON, B_RETOUR))
            retour();
        else if (k_appui(s, CIBLE_BOUTON, B_OUI))
            agir();
        return;
    }
    if (s->genre != CIBLE_LIGNE && s->genre != CIBLE_SURFACE)
        return;
    if (U.pistes)
    {
        if (s->genre == CIBLE_LIGNE && s->phase == STYLET_POSE)
            U.piste = s->id;
        return;
    }
    if (s->phase == STYLET_POSE)
    {
        U.haut_pose = U.haut;
        U.glisse = false;
        if (s->genre == CIBLE_LIGNE)
            U.focus = U.haut + s->id;
    }
    int d = s->y - s->y0;
    if (d >= SEUIL || d <= -SEUIL)
        U.glisse = true;
    if (U.glisse)
    {
        int haut = U.haut_pose - d / CRAN;
        U.haut = haut < 0 ? 0 : haut > haut_max() ? haut_max() : haut;
        U.focus = U.focus < U.haut ? U.haut : U.focus >= U.haut + VISIBLES ? U.haut + VISIBLES - 1 : U.focus;
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if (attente_en_cours())
        return KEY_TOUTES;
    int *vise = U.pistes ? &U.piste : &U.focus;
    int n = U.pistes ? NB_PISTES : U.nb;
    if ((appuyees & KEY_UP) && *vise > 0)
        (*vise)--;
    else if ((appuyees & KEY_DOWN) && *vise + 1 < n)
        (*vise)++;
    if (!U.pistes)
        montrer_focus();
    uint32_t prises = KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN | KEY_A;
    if (appuyees & KEY_A)
        agir();
    // B revient des pistes à la liste ; de la liste, le socle revient à NEW.
    else if ((appuyees & KEY_B) && U.pistes)
    {
        retour();
        prises |= KEY_B;
    }
    return prises;
}

static const page_t PAGE_ =
{
    .nom = "sound_projet",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = NULL,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .quoi = { "The sound of a track,", "taken from a project", "of TakoTakt DS." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
