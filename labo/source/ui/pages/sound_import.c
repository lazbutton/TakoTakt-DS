// TakoTakt Lab : la page sound_import (PLAN-SAMPLER.md, E25).
//
// IMPORT : les WAV de takotakt/import/ (modele/importer.h), ceux que la coque de
// l'iPhone a convertis et ceux que TakoTakt DS a rendus. Un fichier touché
// devient la prise d'un son neuf, après la question de sound_perdre, et la grille
// des types s'ouvre pour dire ce que c'est ; ALL fait de chaque fichier un son de
// la carte, sans en remplacer un.
// CHOOSE A FILE et CHOOSE A FOLDER demandent à la coque d'en apporter : là
// seulement où il y en a une. La demande ne rend rien : la page relit le dossier
// toutes les demi-secondes, et choisit ce qui y arrive.
//
// Au stylet, on touche une ligne, et glisser fait défiler ; à la croix, ↑ ↓
// d'une ligne à l'autre, ← → d'un bouton à l'autre, A l'appuie.
//
// Le travail se fait par étapes (une par image), le Lab muet : une étape est
// plus longue que l'avance du son. B ou STOP l'arrête, quitter la page aussi.
// Les sons déjà enregistrés par ALL restent.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "ds/carte.h"
#include "ds/plateforme.h"
#include "modele/importer.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/attente.h"
#include "ui/clavier.h"
#include "ui/pages.h"
#include "ui/pages/sound_type.h"
#include "ui/vues/portrait.h"

#define LIGNES 4
#define LIGNE_Y 42
#define LIGNE_H 24
#define BOUTONS_Y 142
#define RELIRE_TOUS 30          // images entre deux lectures du dossier (avec une coque)

enum { B_FICHIER = 1, B_DOSSIER, B_TOUT, B_REGARDER, B_ARRETER };
enum { Z_TITRE = 1, Z_VIDE, Z_BARRE, Z_CADRE, Z_TRAVAIL };
#define CLE(z) K_CLE(0x300 + (z))

// Ce que la liste sait d'un fichier, son en-tête lu (une image chacun).
typedef struct
{
    import_fichier_t f;
    bool lu;
    import_info_t info;
} ligne_t;

static struct
{
    ligne_t *liste;                 // réservée tant que la page est là
    int nb, sel, haut;
    int bouton;                     // ce que tient la croix : −1 la liste, sinon un bouton
    int glisse_depart;
    bool glisse;
    bool dire;                      // l'écran du haut est à réécrire
    bool coque;
    int images;
    int bilan_faits, bilan_rates;   // après ALL ; bilan_faits < 0 : rien à dire
} P;

// Ce qu'on importe. Hors de P : la suite de sound_perdre peut venir d'une autre page.
static struct
{
    bool travail;                   // une étape à chaque image
    bool tout;
    char fichier[IMPORT_NOM_MAX];   // celui qu'on fait
    char (*fichiers)[IMPORT_NOM_MAX];   // ALL : tous
    int nb, i, faits, rates;
} A;

// ---------------------------------------------------------------------------
// La liste

static void choisir(int i)
{
    if (P.nb == 0)
        return;
    P.sel = i < 0 ? 0 : (i >= P.nb ? P.nb - 1 : i);
    if (P.sel < P.haut)
        P.haut = P.sel;
    if (P.sel >= P.haut + LIGNES)
        P.haut = P.sel - LIGNES + 1;
    P.dire = true;
}

// Relire le dossier ; ce qui y arrive est choisi.
static void relire(bool arrivees)
{
    import_fichier_t *lus = malloc(IMPORT_MAX * sizeof(*lus));
    if (!lus || !P.liste)
    {
        free(lus);
        return;
    }
    int n = carte_prete() ? import_lister(lus, IMPORT_MAX) : 0;
    bool pareil = n == P.nb;
    for (int i = 0; pareil && i < n; i++)
        pareil = !strcmp(lus[i].nom, P.liste[i].f.nom) && lus[i].octets == P.liste[i].f.octets;
    if (pareil)
    {
        free(lus);
        return;
    }
    ligne_t *avant = malloc((size_t)(P.nb ? P.nb : 1) * sizeof(*avant));
    int nb_avant = avant ? P.nb : 0;
    if (avant)
        memcpy(avant, P.liste, (size_t)nb_avant * sizeof(*avant));
    char choisi[IMPORT_NOM_MAX] = "";
    if (P.sel < P.nb)
        memcpy(choisi, P.liste[P.sel].f.nom, IMPORT_NOM_MAX);
    int sel = 0, neuf = -1;
    for (int i = 0; i < n; i++)
    {
        P.liste[i] = (ligne_t){ .f = lus[i] };
        bool connu = false;
        for (int k = 0; k < nb_avant; k++)
            if (!strcmp(avant[k].f.nom, lus[i].nom) && avant[k].f.octets == lus[i].octets)
            {
                P.liste[i] = avant[k];
                connu = true;
                break;
            }
        if (!connu && neuf < 0)
            neuf = i;
        if (!strcmp(lus[i].nom, choisi))
            sel = i;
    }
    P.nb = n;
    int max = P.nb > LIGNES ? P.nb - LIGNES : 0;
    if (P.haut > max)
        P.haut = max;
    P.sel = 0;
    choisir(arrivees && neuf >= 0 ? neuf : sel);
    P.dire = true;
    free(avant);
    free(lus);
}

// L'en-tête d'un fichier ; vrai s'il vient d'être lu.
static bool lire_ligne(int i)
{
    if (i < 0 || i >= P.nb || P.liste[i].lu)
        return false;
    P.liste[i].info = import_regarder(P.liste[i].f.nom);
    P.liste[i].lu = true;
    return true;
}

// ---------------------------------------------------------------------------
// Ce que disent les lignes et l'écran du haut

static void texte_frequence(uint32_t f, char *t, size_t n)
{
    if (f == 2 * PRISE_FREQ || f == PRISE_FREQ)
        snprintf(t, n, "%u", (unsigned)(f / 1000));
    else
    {
        unsigned d = (unsigned)((f + 50) / 100);
        if (d % 10)
            snprintf(t, n, "%u.%u", d / 10, d % 10);
        else
            snprintf(t, n, "%u", d / 10);
    }
}

static void texte_duree(const import_info_t *i, char *t, size_t n)
{
    uint64_t dixiemes = i->frequence ? ((uint64_t)i->trames * 10 + i->frequence / 2) / i->frequence : 0;
    unsigned d = dixiemes < 599999 ? (unsigned)dixiemes : 599999;      // 999 minutes
    if (d < 1000)
        snprintf(t, n, "%u.%u", d / 10, d % 10);
    else
        snprintf(t, n, "%u:%02u", d / 600, d / 10 % 60);
}

// À droite d'une ligne : « 2.4 S · 44.1 K », ou pourquoi pas.
static void texte_droite(const ligne_t *l, char *t, size_t n)
{
    t[0] = 0;
    if (!l->lu)
        return;
    const import_info_t *i = &l->info;
    if (i->refus == IMPORT_IPHONE)
        snprintf(t, n, "NEEDS IPHONE");
    else if (i->refus == IMPORT_COURT)
        snprintf(t, n, "TOO SHORT");
    else if (i->refus != IMPORT_OK)
        snprintf(t, n, "UNREADABLE");
    else if (i->coupe)
        snprintf(t, n, "FIRST %u S", (unsigned)prise_secondes_max());
    else
    {
        char d[12], f[12];
        texte_duree(i, d, sizeof(d));
        texte_frequence(i->frequence, f, sizeof(f));
        snprintf(t, n, "%s S · %s K", d, f);
    }
}

static void sans_wav(const char *fichier, char *t, size_t n)
{
    size_t l = strlen(fichier);
    l = l > 4 ? l - 4 : 0;
    snprintf(t, n, "%.*s", (int)l, fichier);
}

static void dire_refus(int refus)
{
    static const char *const QUOI[][3] =
    {
        [IMPORT_ILLISIBLE] = { "Unreadable", "Not a WAV file that", "the Lab can read." },
        [IMPORT_COURT]     = { "Too short", "Under two hundredths", "of a second." },
        [IMPORT_IPHONE]    = { "Needs iPhone", "The DS cannot resample:", "16 or 32 kHz only." },
        [IMPORT_MEMOIRE]   = { "No memory", "This file does not", "fit: try a shorter one." },
    };
    if (refus > IMPORT_OK && refus <= IMPORT_MEMOIRE)
        haut_dire("IMPORT", QUOI[refus][0], "", QUOI[refus][1], QUOI[refus][2], "", -1);
}

static void decrire(void)
{
    portrait_taire();
    if (!carte_prete())
    {
        haut_dire("IMPORT", "No card", "", "The files to import", "are read from the card.", "", -1);
        return;
    }
    if (P.bilan_faits >= 0)
    {
        char v[24], r[32] = "";
        snprintf(v, sizeof(v), "%d sound%s", P.bilan_faits, P.bilan_faits == 1 ? "" : "s");
        if (P.bilan_rates)
            snprintf(r, sizeof(r), "%d file%s not imported.", P.bilan_rates, P.bilan_rates == 1 ? "" : "s");
        haut_dire("IMPORTED", v, "", "Saved on the card.", r, "", -1);
        return;
    }
    if (P.nb == 0)
    {
        haut_dire("IMPORT", "Empty", "", "A WAV file in", "takotakt/import/", "shows up here.", -1);
        return;
    }
    const ligne_t *l = &P.liste[P.sel];
    if (!l->lu)
        return;
    const import_info_t *i = &l->info;
    char nom[IMPORT_NOM_MAX];
    sans_wav(l->f.nom, nom, sizeof(nom));
    if (i->refus != IMPORT_OK)
    {
        dire_refus(i->refus);
        return;
    }
    char forme[32], duree[24], poids[16], f[12], d[16];
    texte_frequence(i->frequence, f, sizeof(f));
    texte_duree(i, d, sizeof(d));
    snprintf(forme, sizeof(forme), "%s kHz, %s", f, i->canaux == 2 ? "stereo" : "mono");
    snprintf(duree, sizeof(duree), "%s s", d);
    son_texte_poids(l->f.octets, poids);
    static const char *const NOMS[3] = { "WAV", "LENGTH", "SIZE" };
    const char *valeurs[3] = { forme, duree, poids };
    portrait_dire("IMPORT", NOMS, valeurs);
    if (i->coupe)
    {
        char n2[32];
        snprintf(n2, sizeof(n2), "Its first %u s come in,", (unsigned)prise_secondes_max());
        haut_dire("IMPORT", nom, "", "A new sound, in mono.", n2, "the rest stays out.", -1);
    }
    else
        haut_dire("IMPORT", nom, "", "A new sound, in mono,", "at full level, its note", "and its loop found.", -1);
}

// ---------------------------------------------------------------------------
// Le travail

static void fin_du_travail(void)
{
    A.travail = false;
    import_oublier();
    free(A.fichiers);
    A.fichiers = NULL;
    if (labo_est_muet())
    {
        labo_silence();
        labo_muet(false);
    }
    P.dire = true;
}

// La prise traitée devient la source d'un son neuf, chargé. NULL : raté.
static bool poser_le_son(const prise_t *p, son_t *s)
{
    if (!prise_garder(p, s))
        return false;
    prise_garder_entiere(s);
    son_garder_play(s);
    char quoi[NOM_MAX + 40];
    if (import_coupe())
        snprintf(quoi, sizeof(quoi), "%s imported, first %u s", s->nom, (unsigned)prise_secondes_max());
    else
        snprintf(quoi, sizeof(quoi), "%s imported", s->nom);
    rendu_oublier();
    son_charger(s, quoi);
    return true;
}

static void preparer_le_son(son_t *s)
{
    son_init(s);
    import_nom_du_son(A.fichier, s->nom);
    if (!s->nom[0])
        strcpy(s->nom, "Import");
}

static void suivant(void);

// ALL : un fichier est prêt ; son son va sur la carte sous un nom libre.
static bool enregistrer_celui_ci(const prise_t *p)
{
    son_t s;
    char cible[FICHIER_MAX];
    preparer_le_son(&s);
    if (!import_nom_libre(s.nom, cible) || !poser_le_son(p, &s))
        return false;
    if (!carte_enregistrer_dans(son(), cible))
        return false;
    son_marquer(false);
    return true;
}

static void finir_tout(void)
{
    P.bilan_faits = A.faits;
    P.bilan_rates = A.rates;
    fin_du_travail();
}

static void suivant(void)
{
    while (A.i < A.nb)
    {
        memcpy(A.fichier, A.fichiers[A.i], IMPORT_NOM_MAX);
        if (import_commencer(A.fichier))
            return;
        A.rates++;
        A.i++;
    }
    finir_tout();
}

// L'étape d'une image.
static void avancer(void)
{
    phrase_arreter();
    if (import_avancer())
        return;
    const prise_t *p = import_prise();
    if (A.tout)
    {
        if (p && enregistrer_celui_ci(p))
            A.faits++;
        else
            A.rates++;
        import_oublier();
        A.i++;
        suivant();
        return;
    }
    const int echec = import_echec();
    son_t s;
    preparer_le_son(&s);
    const bool pose = p && poser_le_son(p, &s);
    fin_du_travail();
    P.dire = false;
    if (pose)
        sound_type_importee();          // la grille : ce qu'est ce fichier
    else if (p)
        haut_dire("IMPORT", "Failed", "", "Too short, or not", "enough memory.", "", -1);
    else
        dire_refus(echec);
}

static void commencer(void)
{
    P.bilan_faits = -1;
    rendu_oublier();                // sa place en mémoire sert à l'import
    phrase_arreter();
    labo_silence();
    labo_muet(true);
    A.travail = true;
    portrait_taire();
    haut_dire("IMPORT", "Reading", "", "The Lab is silent", "meanwhile.", "", -1);
    P.dire = false;
}

static void importer_un(void)
{
    page_ouvrir("sound_import");    // repris de la page SAVED (SAVE FIRST)
    A.tout = false;
    commencer();
    if (!import_commencer(A.fichier))
    {
        const int echec = import_echec();
        fin_du_travail();
        P.dire = false;
        dire_refus(echec);
    }
}

// Un fichier de la liste : ce qu'il a d'interdit, puis la question des
// changements.
static void appuyer_ligne(void)
{
    if (P.sel >= P.nb)
        return;
    P.bilan_faits = -1;
    lire_ligne(P.sel);
    const ligne_t *l = &P.liste[P.sel];
    if (l->info.refus != IMPORT_OK)
    {
        portrait_taire();
        dire_refus(l->info.refus);
        P.dire = false;
        return;
    }
    memcpy(A.fichier, l->f.nom, IMPORT_NOM_MAX);
    char nom[NOM_MAX], maj[NOM_MAX * 2], quoi[64];
    import_nom_du_son(A.fichier, nom);
    clavier_majuscules(nom, maj, sizeof(maj));
    snprintf(quoi, sizeof(quoi), "IMPORTING %s", maj);
    sound_perdre(quoi, importer_un);
}

static void importer_tout(void)
{
    page_ouvrir("sound_import");
    if (!P.nb)
        return;
    free(A.fichiers);
    A.fichiers = malloc((size_t)P.nb * sizeof(*A.fichiers));
    if (!A.fichiers)
    {
        haut_dire("IMPORT", "Failed", "", "Not enough memory.", "", "", -1);
        return;
    }
    A.nb = P.nb;
    for (int i = 0; i < A.nb; i++)
        memcpy(A.fichiers[i], P.liste[i].f.nom, IMPORT_NOM_MAX);
    A.i = A.faits = A.rates = 0;
    A.tout = true;
    commencer();
    suivant();
}

static void tout_repondu(bool oui)
{
    P.dire = true;
    if (!oui)
        return;
    char quoi[40];
    snprintf(quoi, sizeof(quoi), "IMPORTING %d FILE%s", P.nb, P.nb == 1 ? "" : "S");
    sound_perdre(quoi, importer_tout);
}

static void demander_tout(void)
{
    char titre[32], trop[40];
    snprintf(titre, sizeof(titre), "Import %d file%s?", P.nb, P.nb == 1 ? "" : "s");
    snprintf(trop, sizeof(trop), "Over %u s, only the start comes in.", (unsigned)prise_secondes_max());
    feuille_ouvrir(&(feuille_t){
        .sur = "IMPORT ALL",
        .titre = titre,
        .lignes = { "Each file becomes a sound on the card.", "No sound there is replaced.", trop },
        .non = "CANCEL",
        .oui = "IMPORT",
        .reponse = tout_repondu,
    });
}

static void arreter(void)
{
    if (A.tout)
        finir_tout();
    else
        fin_du_travail();
}

// ---------------------------------------------------------------------------
// Les boutons

// Ceux que montre la page, de gauche à droite ; rend leur nombre.
static int boutons(int ids[3])
{
    int n = 0;
    if (!carte_prete())
    {
        ids[n++] = B_REGARDER;
        return n;
    }
    if (P.coque)
    {
        ids[n++] = B_FICHIER;
        ids[n++] = B_DOSSIER;
    }
    if (P.nb)
        ids[n++] = B_TOUT;
    return n;
}

static void place_bouton(int id, int *x, int *l)
{
    *x = id == B_FICHIER ? 8 : id == B_DOSSIER ? 102 : id == B_TOUT ? 210 : 172;
    *l = id == B_FICHIER ? 90 : id == B_DOSSIER ? 104 : id == B_TOUT ? 38 : 76;
}

static void regarder(void)
{
    if (carte_regarder())
        relire(false);
    P.dire = true;
}

static void appuyer(int id)
{
    P.bilan_faits = -1;
    P.dire = true;
    if (id == B_FICHIER)
        coque_demander(COQUE_IMPORTER, NULL);
    else if (id == B_DOSSIER)
        coque_demander(COQUE_IMPORTER_DOSSIER, NULL);
    else if (id == B_TOUT)
        demander_tout();
    else if (id == B_REGARDER)
        regarder();
}

// ---------------------------------------------------------------------------
// La page

static void ouvrir(void)
{
    P.liste = malloc(IMPORT_MAX * sizeof(*P.liste));
    P.nb = P.sel = P.haut = P.images = 0;
    P.bouton = -1;
    P.bilan_faits = -1;
    P.coque = coque_demander(COQUE_PRESENTE, NULL);
    if (!carte_prete())
        carte_regarder();
    relire(false);
    P.dire = true;
}

static void fermer(void)
{
    if (A.travail)
        fin_du_travail();
    free(P.liste);
    P.liste = NULL;
    P.nb = 0;
    portrait_taire();
}

static void tache(void)
{
    if (A.travail)
    {
        avancer();
        return;
    }
    if (feuille_ouverte())
        return;
    if (P.coque && carte_prete() && ++P.images >= RELIRE_TOUS)
    {
        P.images = 0;
        relire(true);
    }
    // Un en-tête par image, ceux qu'on voit : le choisi d'abord.
    if (!lire_ligne(P.sel))
        for (int i = P.haut; i < P.haut + LIGNES; i++)
            if (lire_ligne(i))
                break;
    if (P.dire && (!P.nb || P.liste[P.sel].lu))
    {
        decrire();
        P.dire = false;
    }
}

static void message(const char *titre, const char *a, const char *b, const char *c)
{
    if (!k_zone(CLE(Z_VIDE), sig_texte(sig_texte(sig_texte(sig_texte(1, titre), a), b), c)))
        return;
    k_effacer(MARGE, 56, LARGE, 68);
    k_texte(MARGE, 62, F_TITRE, K_BLANC, titre);
    k_texte(MARGE, 84, F_TEXTE, K_SECOND, a);
    k_texte(MARGE, 97, F_TEXTE, K_SECOND, b);
    k_texte(MARGE, 110, F_TEXTE, K_SECOND, c);
}

static void dessiner_travail(void)
{
    int part = import_part();
    if (k_zone(CLE(Z_TRAVAIL), sig(sig(sig_texte(4, A.fichier), (uint32_t)part), (uint32_t)A.i)))
    {
        char nom[IMPORT_NOM_MAX], n[24];
        sans_wav(A.fichier, nom, sizeof(nom));
        k_effacer(MARGE, 56, LARGE, 68);
        k_texte(MARGE, 62, F_TITRE, K_BLANC, "Importing…");
        k_texte_l(MARGE, 84, LARGE, F_TEXTE, K_SECOND, nom);
        d_rect(MARGE, 102, LARGE, 2, K_FILET);
        d_rect(MARGE, 102, LARGE * part / 100, 2, K_BLANC);
        if (A.tout)
        {
            snprintf(n, sizeof(n), "%d / %d", A.i + 1, A.nb);
            k_texte_droite(MARGE + LARGE, 112, F_CAP, K_SECOND, n);
        }
    }
    k_bouton(B_ARRETER, 90, BOUTONS_Y, 76, 18, "STOP", BOUTON_CONTOUR);
}

static void dessiner(void)
{
    if (k_zone(CLE(Z_TITRE), sig(2, (uint32_t)P.nb)))
    {
        k_effacer(0, 24, LARGEUR, 16);
        k_texte(MARGE, 31, F_CAP, K_SECOND, "IMPORT");
        if (P.nb)
        {
            char n[24];
            snprintf(n, sizeof(n), "%d FILE%s", P.nb, P.nb == 1 ? "" : "S");
            k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, n);
        }
    }
    if (A.travail)
    {
        dessiner_travail();
        return;
    }
    if (!carte_prete())
        message("No card.", "The files to import are read from the card:", "put one in, then touch LOOK AGAIN.", "");
    else if (P.nb == 0 && P.coque)
        message("Nothing to import.", "Choose a file or a folder:", "its sounds come here as WAV files.", "");
    else if (P.nb == 0)
        message("Nothing to import.", "Copy WAV files into takotakt/import/", "on the card. The DS reads 16 and",
                "32 kHz files.");
    for (int i = 0; i < LIGNES && P.haut + i < P.nb; i++)
    {
        const ligne_t *l = &P.liste[P.haut + i];
        char nom[IMPORT_NOM_MAX], droite[32];
        sans_wav(l->f.nom, nom, sizeof(nom));
        texte_droite(l, droite, sizeof(droite));
        k_ligne(i, MARGE, LIGNE_Y + i * LIGNE_H, LARGE, LIGNE_H, nom, NULL, droite, MARQUE_AUCUNE, P.haut + i == P.sel);
    }
    if (P.nb > LIGNES && k_zone(CLE(Z_BARRE), sig(sig(3, (uint32_t)P.haut), (uint32_t)P.nb)))
    {
        int h = LIGNES * LIGNE_H, pouce = h * LIGNES / P.nb;
        pouce = pouce < 8 ? 8 : pouce;
        k_effacer(250, LIGNE_Y, 2, h);
        d_rect(250, LIGNE_Y, 2, h, K_FILET);
        d_rect(250, LIGNE_Y + (h - pouce) * P.haut / (P.nb - LIGNES), 2, pouce, K_SECOND);
    }
    int ids[3];
    const int n = boutons(ids);
    for (int k = 0; k < n; k++)
    {
        static const char *const MOTS[] = { "", "CHOOSE A FILE", "CHOOSE A FOLDER", "ALL", "LOOK AGAIN" };
        int x, l;
        place_bouton(ids[k], &x, &l);
        k_bouton(ids[k], x, BOUTONS_Y, l, 18, MOTS[ids[k]], ids[k] == B_FICHIER ? BOUTON_PLEIN : BOUTON_CONTOUR);
    }
    // Le cadre de la croix, quand elle est sur un bouton.
    if (k_zone(CLE(Z_CADRE), sig(sig(5, (uint32_t)(P.bouton + 1)), (uint32_t)n)))
        for (int k = 0; k < n; k++)
        {
            int x, l;
            place_bouton(ids[k], &x, &l);
            d_cadre(x - 2, BOUTONS_Y - 2, l + 4, 22, 0, P.bouton == k ? K_BLANC : K_NOIR);
        }
}

static void toucher(const stylet_t *s)
{
    if (A.travail)
    {
        if (k_appui(s, CIBLE_BOUTON, B_ARRETER))
            arreter();
        return;
    }
    int ids[3];
    const int n = boutons(ids);
    for (int k = 0; k < n; k++)
        if (k_appui(s, CIBLE_BOUTON, ids[k]))
        {
            P.bouton = -1;
            appuyer(ids[k]);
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
    if (P.glisse && P.nb > LIGNES)
    {
        // La liste suit le stylet : une ligne tous les LIGNE_H pixels.
        int haut = P.glisse_depart + (d + (d > 0 ? LIGNE_H / 2 : -LIGNE_H / 2)) / LIGNE_H;
        int max = P.nb - LIGNES;
        haut = haut < 0 ? 0 : (haut > max ? max : haut);
        if (haut != P.haut)
        {
            P.haut = haut;
            choisir(P.sel < haut ? haut : (P.sel >= haut + LIGNES ? haut + LIGNES - 1 : P.sel));
            P.haut = haut;
        }
    }
    else if (!P.glisse && s->phase == STYLET_LEVE && s->dedans)
    {
        P.bouton = -1;
        choisir(P.haut + s->id);
        appuyer_ligne();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if (A.travail)
    {
        if (appuyees & KEY_B)
            arreter();
        return KEY_TOUTES;
    }
    int ids[3];
    const int n = boutons(ids);
    if (P.bouton >= n)
        P.bouton = -1;
    if ((appuyees & (KEY_UP | KEY_DOWN)) && P.nb)
    {
        P.bouton = -1;
        P.bilan_faits = -1;
        choisir(P.sel + (appuyees & KEY_DOWN ? 1 : -1));
    }
    if ((appuyees & (KEY_LEFT | KEY_RIGHT)) && n)
    {
        // −1 (la liste, ou le premier bouton sans liste), puis les boutons, en rond.
        int places = n + 1;
        P.bouton = (P.bouton + 1 + (appuyees & KEY_RIGHT ? 1 : places - 1)) % places - 1;
    }
    if (appuyees & KEY_A)
    {
        if (P.bouton >= 0)
            appuyer(ids[P.bouton]);
        else if (P.nb && carte_prete())
            appuyer_ligne();
        else if (n)
            appuyer(ids[0]);
    }
    return KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT | KEY_A;
}

static const page_t PAGE_ =
{
    .nom = "sound_import",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = "IMPORT",
    .tour = 1,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .quoi = { "WAV files from takotakt/", "import: each one", "becomes a take." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
