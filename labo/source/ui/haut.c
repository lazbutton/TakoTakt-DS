// TakoTakt Lab : l'écran du haut, ce qu'on entend. Il ne se touche pas.
//
//   0 – 17    le nom du son, et sa forme (PATCH ou SAMPLE, son poids)
//   19 – 125  la vue : onde, spectre, niveau, mouvement, largeur, zones…
//   127 – 175 le réglage tenu, écrit en grand (ou le bandeau de X)
//   177 – 191 la chaîne (six modules du synthé, six de PUSH) et le niveau

#include <stdio.h>
#include <string.h>

#include "ds/carte.h"
#include "ds/micro.h"
#include "modele/historique.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "ui/pages.h"

#ifdef LABO_CHARGE
#include "ds/plateforme.h"
#endif

enum { Z_NOM = 1, Z_FILETS, Z_VUE_TITRE, Z_LECTURE, Z_CHAINE, Z_NIVEAU, Z_CHARGE, Z_L_NOM, Z_L_VALEUR, Z_L_NOTES };
#define CLE(z) (0x48000000u + (z))

// Les vues

#define VUES_MAX 24
static const vue_t *VUES[VUES_MAX];
static int nb_vues;
static const vue_t *vue;
static bool vue_changee;

void vues_inscrire(const vue_t *v)
{
    if (nb_vues < VUES_MAX)
        VUES[nb_vues++] = v;
}

bool haut_vue(const char *nom)
{
    const vue_t *v = NULL;
    for (int i = 0; i < nb_vues && nom; i++)
        if (!strcmp(VUES[i]->nom, nom))
            v = VUES[i];
    if (v != vue)
    {
        vue = v;
        vue_changee = true;
        if (v && v->ouvrir)
            v->ouvrir();
    }
    return v != NULL;
}

bool haut_vue_changee(void)
{
    bool c = vue_changee;
    vue_changee = false;
    return c;
}

const char *haut_vue_nom(void)
{
    return vue ? vue->nom : "";
}

void vue_titre(const char *titre, const char *droite)
{
    if (!droite)
        droite = "";
    if (!k_zone(CLE(Z_VUE_TITRE), sig_texte(sig_texte(sig(1, (uint32_t)(uintptr_t)vue), titre), droite)))
        return;
    k_effacer(VUE_X, VUE_Y + 2, VUE_L, VUE_DESSIN_Y - VUE_Y - 2);
    k_texte(VUE_X, 24, F_CAP, K_SECOND, titre);
    k_texte_droite(VUE_X + VUE_L, 24, F_CAP, K_SECOND, droite);
}

// Ce qui s'écrit en grand

#define TEXTE_MAX 40
typedef struct
{
    bool dit;
    char nom[TEXTE_MAX], valeur[TEXTE_MAX], unite[16], notes[3][TEXTE_MAX];
    int pour_mille;
    bool bandeau;
    char ligne1[TEXTE_MAX], ligne2[TEXTE_MAX];
    // La première ligne, si ce n'est pas le son en cours (haut_nommer)
    char titre[NOM_MAX];
    int forme;
    uint32_t poids;
} dit_t;
static dit_t H;
// Ce qui est à l'écran : ce que la page a dit, ou la case que tient la croix.
static struct
{
    char nom[TEXTE_MAX], valeur[TEXTE_MAX], unite[16], notes[3][TEXTE_MAX];
    int pour_mille;
} L;
static int niveau;      // la crête montrée, en pixels (0 à 48)

static void copier(char *dest, size_t n, const char *src)
{
    snprintf(dest, n, "%s", src ? src : "");
}

void haut_dire(const char *nom, const char *valeur, const char *unite, const char *note1, const char *note2,
               const char *note3, int pour_mille)
{
    H.dit = true;
    copier(H.nom, sizeof(H.nom), nom);
    copier(H.valeur, sizeof(H.valeur), valeur);
    copier(H.unite, sizeof(H.unite), unite);
    copier(H.notes[0], TEXTE_MAX, note1);
    copier(H.notes[1], TEXTE_MAX, note2);
    copier(H.notes[2], TEXTE_MAX, note3);
    H.pour_mille = pour_mille;
}

void haut_taire(void)
{
    H.dit = false;
}

void haut_nommer(const char *nom, int forme, uint32_t poids)
{
    copier(H.titre, sizeof(H.titre), nom);
    H.forme = forme;
    H.poids = poids;
}

void haut_bandeau(const char *ligne1, const char *ligne2)
{
    H.bandeau = ligne1 != NULL;
    copier(H.ligne1, TEXTE_MAX, ligne1);
    copier(H.ligne2, TEXTE_MAX, ligne2);
}

// Une parenthèse : ce que la page disait et sa vue, le temps d'une feuille qui a
// les siens.
static struct
{
    const page_t *de;
    dit_t dit;
    const vue_t *vue;
} garde;

void haut_garder(void)
{
    garde.de = page();
    garde.dit = H;
    garde.vue = vue;
    // Une question parle du son en cours.
    haut_nommer(NULL, 0, 0);
}

void haut_rendre(void)
{
    if (garde.de && garde.de == page())
    {
        H = garde.dit;
        haut_vue(garde.vue ? garde.vue->nom : NULL);
    }
    garde.de = NULL;
}

void haut_oublier(void)
{
    garde.de = NULL;
    memset(&H, 0, sizeof(H));
    memset(&L, 0, sizeof(L));
    vue = NULL;
    vue_changee = true;
    niveau = 0;
}

// Ce que l'aide d'un réglage dit de ce son-ci (les planches Push-Stack,
// Synth-Lfo, Synth-Osc, Synth-Mix-Take) ; les autres disent toujours la même chose.
static void aide_du_son(const son_t *s, int id, int v)
{
    switch (id)
    {
        case R_STACK_VOICES:
        {
            // Trois notes, les voix qu'elles demandent, et ce que le direct en joue
            // (le sample, lui, les a toutes).
            int direct = labo_voix_direct(s);
            snprintf(L.notes[1], TEXTE_MAX, "3 notes: %d voices.", 3 * v);
            if (3 * v > direct)
                snprintf(L.notes[2], TEXTE_MAX, "Live plays %d of them.", direct);
            else
                snprintf(L.notes[2], TEXTE_MAX, "TakoTakt DS has %d.", NB_VOIX);
            return;
        }
        case P_LFO_VITESSE:
        {
            // « 0.33 » : un tour en 3 secondes ; au-delà d'un hertz, des tours par seconde.
            int entier = 0, cent = 0, echelle = 10;
            const char *t = L.valeur;
            for (; *t >= '0' && *t <= '9'; t++)
                entier = entier * 10 + *t - '0';
            if (*t == '.')
                for (t++; *t >= '0' && *t <= '9' && echelle; t++, echelle /= 10)
                    cent += (*t - '0') * echelle;
            int chz = entier * 100 + cent, ds = chz ? (1000 + chz / 2) / chz : 0;
            if (chz > 100)
            {
                snprintf(L.notes[1], TEXTE_MAX, "%.30s turns", L.valeur);
                strcpy(L.notes[2], "every second.");
                return;
            }
            strcpy(L.notes[1], "One turn every");
            if (ds == 10)
                strcpy(L.notes[2], "second.");
            else if (ds >= 100 || ds % 10 == 0)
                snprintf(L.notes[2], TEXTE_MAX, "%d seconds.", (ds + 5) / 10);
            else
                snprintf(L.notes[2], TEXTE_MAX, "%d.%d seconds.", ds / 10, ds % 10);
            return;
        }
        case P_DESACCORD:
            if (s->patch.p[P_FORME1] == 0 && s->patch.p[P_FORME2] == 0)
                strcpy(L.notes[2], "the saws beat slowly.");
            return;
        case R_MICRO_LENGTH:
            // Une machine qui prend plus long que la DS le dit.
            if (prise_secondes_max() > 8)
                snprintf(L.notes[0], TEXTE_MAX, "2 to %d s at most.", (int)prise_secondes_max());
            return;
        case P_UNISSON:
            if (s->source == SOURCE_PRISE && v > 0)
            {
                static const char *const FOIS[] = { "The take played twice,", "The take three times,", "The take four times," };
                strcpy(L.notes[0], FOIS[v - 1]);
                strcpy(L.notes[1], "slightly apart: wider.");
                strcpy(L.notes[2], "More than 4: STACK.");
            }
            return;
        default:
            return;
    }
}

// La case que tient la croix : son titre, sa valeur, son aide ; sous le
// stylet, ce qu'elle valait avant le geste.
static void lire_case(void)
{
    memset(&L, 0, sizeof(L));
    L.pour_mille = -1;
    const page_t *p = page();
    int place = page_focus();
    if (!p || !p->cases || place < 0 || place >= p->nb_cases || p->cases[place] == R_AUCUN)
        return;
    int id = p->cases[place];
    const son_t *s = son();
    const reglage_t *r = &REGLAGES[id];
    copier(L.nom, TEXTE_MAX, reglage_titre(id));
    if (son_sans_objet(s, id))
    {
        strcpy(L.valeur, "–");
        strcpy(L.notes[0], "Nothing to set here");
        strcpy(L.notes[1], "for this sound.");
        return;
    }
    int v = son_lire(s, id), min = son_min(s, id), max = son_max(s, id);
    reglage_texte(id, v, L.valeur, L.unite);
    // (Un mot parmi d'autres, « On », « Wood », n'a pas de barre ; un nombre, « 4 », si.)
    const bool mot = r->texte == TX_CHOIX && !(L.valeur[0] >= '0' && L.valeur[0] <= '9');
    if (r->texte != TX_TOURS && !mot && max > min)
        L.pour_mille = (v - min) * 1000 / (max - min);
    int avant = son_avant(id);
    if (k_stylet() && son_geste_en_cours() && avant != v)
    {
        char texte[TEXTE_CASE];
        reglage_texte_case(id, avant, texte);
        snprintf(L.notes[0], TEXTE_MAX, "Was %s.", texte);
        strcpy(L.notes[1], "Lift the stylus:");
        strcpy(L.notes[2], "it stays.");
    }
    else
    {
        for (int k = 0; k < 3; k++)
            copier(L.notes[k], TEXTE_MAX, r->aide[k]);
        aide_du_son(s, id, v);
    }
}

// La carte ouverte : la page de la case que tient la croix, son mot, son lieu, ce
// qu'on y fait. Sur la page où l'on est : comment en partir ; la croix revenue
// dessus, où mène B.
static void lire_plan(void)
{
    const page_t *p = plan_case(), *retour = page_retour();
    memset(&L, 0, sizeof(L));
    L.pour_mille = -1;
    strcpy(L.nom, "MAP");
    copier(L.valeur, TEXTE_MAX, page_mot(p));
    // « Filter » ; LFO n'est pas un mot.
    if (strcmp(p->rail, "LFO"))
        for (char *c = L.valeur + 1; *c && L.valeur[0]; c++)
            if (*c >= 'A' && *c <= 'Z')
                *c = (char)(*c + 'a' - 'A');
    copier(L.unite, sizeof(L.unite), lieu_nom(p->lieu));
    if (plan_autre(p))
    {
        strcpy(L.valeur, "TakoTakt");
        strcpy(L.unite, "DS");
    }
    if (p != page())
    {
        for (int k = 0; k < 3; k++)
            copier(L.notes[k], TEXTE_MAX, p->quoi[k]);
        return;
    }
    // À côté d'un nom large (« History SOUND »), les deux dernières lignes se serrent.
    bool serre = k_largeur(F_GRANDE, L.valeur) + k_largeur(F_TITRE, L.unite) > 124;
    if (retour && plan_bouge())
    {
        snprintf(L.notes[0], TEXTE_MAX, "B goes back to %s,", page_mot(retour));
        strcpy(L.notes[1], serre ? "just before." : "where you came from.");
        strcpy(L.notes[2], serre ? "Again: here." : "B again: back here.");
        return;
    }
    strcpy(L.notes[0], "You are here. Touch a");
    strcpy(L.notes[1], serre ? "page, or cross" : "page, or move with the");
    strcpy(L.notes[2], serre ? "and press A." : "cross and press A.");
}

void haut_tache(void)
{
    if (vue && vue->tache)
        vue->tache();
    // Le niveau : la crête monte tout de suite et redescend d'un pixel par image.
    // Micro ouvert et Lab muet : c'est lui qu'elle montre. (Dans le nuage de GRAIN, le
    // Lab continue de jouer.)
    int son_sorti = labo_niveau(), px = (micro_ouvert() && labo_est_muet() ? micro_capture()->crete : son_sorti) * 48 / 32767;
    niveau = px > niveau ? px : (niveau > 0 ? niveau - 1 : 0);
    if (plan_ouvert())
    {
        lire_plan();
    }
    else if (H.dit)
    {
        memcpy(L.nom, H.nom, sizeof(L.nom));
        memcpy(L.valeur, H.valeur, sizeof(L.valeur));
        memcpy(L.unite, H.unite, sizeof(L.unite));
        memcpy(L.notes, H.notes, sizeof(L.notes));
        L.pour_mille = H.pour_mille;
    }
    else
    {
        lire_case();
    }
}

static int nb_caracteres(const char *t)
{
    int n = 0;
    for (; *t; t++)
        n += ((unsigned char)*t & 0xC0) != 0x80;
    return n;
}

// Ce qui est écrit sur la première ligne, pour l'essai.
static char premiere_ligne[NOM_MAX + 32];

static bool dans_export(void)
{
    return page() && page()->lieu == LIEU_EXPORT;
}

// Le poids du son en cours. Une prise dont le type fait autre chose (une table, une corde,
// une phrase, une nappe, une bande à rebours) pèse ce que la carte en écrira ; un nuage, sa
// prise, et dans EXPORT la nappe qu'elle y ajoute pour la DS. Sous X tenu, ce qui est cuit est le départ : le poids d'avant reste.
static uint32_t poids_du_son(const son_t *s, int type)
{
    static uint32_t vu;
    if (type == TYPE_NOTE || type == TYPE_KIT || type == TYPE_LOOP || (type == TYPE_CLOUD && !dans_export()))
        return son_poids(s);
    if (!historique_ecoute_depart())
        vu = carte_poids(s, NULL);
    return vu ? vu : son_poids(s);
}

static void dessiner_nom(void)
{
    const son_t *s = son();
    bool autre = H.titre[0] != 0;
    const char *nom = autre ? H.titre : s->nom;
    bool sample = (autre ? H.forme : son_forme(s)) == FORME_SAMPLE, modifie = !autre && son_modifie();
    // L'étiquette : PATCH, SAMPLE, ou le mot du type d'une prise qui ne sort pas comme
    // un sample ordinaire (KIT, LOOP, WAVE, PLUCK… ; les planches de la page des types).
    // Un rendu fini est un sample comme un autre. EXPORT dit ce qui sort : d'une corde,
    // d'une nappe, un sample.
    const int type = !autre && sample && s->source == SOURCE_PRISE && son_nb_pousses(s) == 0 ? son_lire(s, R_TYPE) : TYPE_NOTE;
    const uint32_t poids = autre ? H.poids : poids_du_son(s, type);
    const bool sort = dans_export() && type_sort_en_sample(type);
    const char *forme = !sample ? "PATCH" : type_etiquette(type) && !sort ? type_etiquette(type) : "SAMPLE";
    if (!k_zone(CLE(Z_NOM), sig(sig_texte(sig_texte(sig(2, poids), nom), forme), (uint32_t)(sample * 2 + modifie))))
        return;
    k_effacer(0, 0, LARGEUR, 18);
    char texte[12] = "";
    if (sample)
        son_texte_poids(poids, texte);
    snprintf(premiere_ligne, sizeof(premiere_ligne), "%s%s · %s%s%s", nom, modifie ? " · EDITED" : "", forme,
             sample ? " " : "", texte);
    int w = k_texte(MARGE, 4, F_FORTE, K_BLANC, nom);
    if (modifie)
        k_texte(MARGE + w + 6, 5, F_CAP, K_SECOND, "EDITED");
    // À droite : la pastille (pleine : un sample), la forme, le poids.
    int x = MARGE + LARGE;
    if (sample)
    {
        k_texte_droite(x, 5, F_CAP, K_SECOND, texte);
        x -= k_largeur(F_CAP, texte) + 4;
    }
    k_texte_droite(x, 5, F_CAP, K_TEXTE, forme);
    x -= k_largeur(F_CAP, forme) + 4 + 6;
    if (sample)
        d_arrondi(x, 6, 6, 6, 3, K_TEXTE);
    else
        d_cadre(x, 6, 6, 6, 3, K_TEXTE);
}

static void ecrire_notes(void)
{
    for (int k = 0; k < 3; k++)
        k_texte_droite(MARGE + LARGE, 132 + k * 11, F_PETITE, K_SECOND, L.notes[k]);
}

static void ecrire_valeur(void)
{
    // La valeur en grand ; trop longue, un cran plus petit. L'unité à sa suite,
    // sur la même ligne de base.
    bool grande = nb_caracteres(L.valeur) <= 9;
    int base = grande ? 164 : 161;
    int w = k_texte(MARGE, base - (grande ? 17 : 12), grande ? F_GRANDE : F_TITRE, K_BLANC, L.valeur);
    if (L.unite[0])
        k_texte(MARGE + w + 4, base - 12, F_TITRE, K_SECOND, L.unite);
    if (L.pour_mille >= 0)
    {
        int p = (LARGE * L.pour_mille + 500) / 1000;
        k_filet(MARGE, 171, LARGE);
        d_rect(MARGE, 170, p < 1 ? 1 : p, 3, K_BLANC);
    }
}

// Le haut de la valeur (l'accent d'une grande majuscule), et le bas de la dernière
// note : le filet de la valeur est dessous.
#define VALEUR_Y 141
#define NOTES_BAS 165

// Un réglage qu'on tire ne change que sa valeur et sa barre : le nom et l'aide, à
// eux seuls presque tout le texte, sont à part. Une valeur si longue qu'elle passe
// sous l'aide : tout ensemble.
static void dessiner_lecture(void)
{
    if (H.bandeau)
    {
        if (!k_zone(CLE(Z_LECTURE), sig_texte(sig_texte(sig(3, 1), H.ligne1), H.ligne2)))
            return;
        k_effacer(0, 127, LARGEUR, 49);
        d_rect(MARGE, 131, LARGE, 40, K_BLANC);
        k_texte(14, 136, F_CAP, K_NOIR, H.ligne1);
        k_texte_l(14, 149, LARGE - 12, F_TITRE, K_NOIR, H.ligne2);
        return;
    }
    int large = 0;
    uint32_t notes = 4, valeur = sig(sig_texte(sig_texte(5, L.valeur), L.unite), (uint32_t)L.pour_mille);
    for (int k = 0; k < 3; k++)
    {
        int l = k_largeur(F_PETITE, L.notes[k]);
        large = l > large ? l : large;
        notes = sig_texte(notes, L.notes[k]);
    }
    int xn = MARGE + LARGE - large - 4;     // où commence l'aide
    int w = k_largeur(nb_caracteres(L.valeur) <= 9 ? F_GRANDE : F_TITRE, L.valeur);
    if (L.unite[0])
        w += 4 + k_largeur(F_TITRE, L.unite);
    int nom = k_largeur(F_CAP, L.nom);
    if (MARGE + (w > nom ? w : nom) + 2 > xn)
    {
        if (!k_zone(CLE(Z_LECTURE), sig(sig_texte(notes, L.nom), valeur)))
            return;
        k_effacer(0, 127, LARGEUR, 49);
        k_texte(MARGE, 132, F_CAP, K_SECOND, L.nom);
        ecrire_valeur();
        ecrire_notes();
        return;
    }
    decoupe_t d = d_clip_lire();
    if (k_zone(CLE(Z_L_NOM), sig(sig_texte(6, L.nom), (uint32_t)xn)))
    {
        d_clip_et(0, 127, xn, VALEUR_Y - 127);
        k_effacer(0, 127, xn, VALEUR_Y - 127);
        k_texte(MARGE, 132, F_CAP, K_SECOND, L.nom);
        d_clip_remettre(d);
    }
    if (k_zone(CLE(Z_L_NOTES), sig(notes, (uint32_t)xn)))
    {
        d_clip_et(xn, 127, LARGEUR - xn, NOTES_BAS - 127);
        k_effacer(xn, 127, LARGEUR - xn, NOTES_BAS - 127);
        ecrire_notes();
        d_clip_remettre(d);
    }
    if (k_zone(CLE(Z_L_VALEUR), sig(valeur, (uint32_t)xn)))
    {
        d_clip_et(0, VALEUR_Y, LARGEUR, 176 - VALEUR_Y);
        k_effacer(0, VALEUR_Y, xn, 176 - VALEUR_Y);
        k_effacer(xn, NOTES_BAS, LARGEUR - xn, 176 - NOTES_BAS);
        ecrire_valeur();
        d_clip_remettre(d);
    }
}

static void dessiner_chaine(void)
{
    const son_t *s = son();
    const page_t *p = page();
    int module = p ? p->module : MODULE_AUCUN;
    uint32_t pousses = 0;
    for (int j = 0; j < NB_MODULES_PUSH; j++)
        pousses |= (uint32_t)son_pousse(s, j) << j;
    if (!k_zone(CLE(Z_CHAINE), sig(sig(4, (uint32_t)(module + 1)), pousses)))
        return;
    k_effacer(MARGE, 180, 113, 9);
    for (int i = 0; i < NB_MODULES_SYNTH; i++)
    {
        int x = MARGE + i * 9;
        if (module == i)
            d_rect(x, 182, 5, 5, K_BLANC);
        else
            d_cadre(x, 182, 5, 5, 0, K_MARQUE);
    }
    for (int j = 0; j < NB_MODULES_PUSH; j++)
    {
        int x = MARGE + NB_MODULES_SYNTH * 9 + 7 + j * 9;
        bool ici = module == NB_MODULES_SYNTH + j;
        if (pousses >> j & 1)
            d_rect(x, 182, 5, 5, ici ? K_BLANC : K_SECOND);
        else
            d_cadre(x, 182, 5, 5, 0, ici ? K_BLANC : K_MARQUE);
    }
}

void haut_dessiner(void)
{
    dessiner_nom();
    if (k_zone(CLE(Z_FILETS), 5))
    {
        k_filet(MARGE, 18, LARGE);
        k_filet(MARGE, 126, LARGE);
        k_filet(MARGE, 176, LARGE);
    }
    // La vue : sa place est vide à son arrivée (le socle oublie alors tout
    // l'écran), à elle de dessiner.
    if (vue && vue->dessiner)
    {
        d_clip(0, VUE_Y, LARGEUR, VUE_H);
        vue->dessiner();
        d_clip_tout();
    }
    dessiner_lecture();
    dessiner_chaine();
    if (k_zone(CLE(Z_NIVEAU), sig(7, (uint32_t)niveau)))
    {
        k_effacer(200, 183, 48, 3);
        k_filet(200, 184, 48);
        if (niveau > 0)
            d_rect(200, 183, niveau, 3, K_BLANC);
    }
#ifdef LABO_CHARGE
    // make CHARGE=1 : la charge du processeur, entre la chaîne et le niveau
    // (le tout, le son, l'écran, en % ; les décrochages).
    uint32_t c = (uint32_t)(charge_totale() | charge(CHARGE_SON) << 8 | charge(CHARGE_ECRAN) << 16);
    if (k_zone(CLE(Z_CHARGE), sig(sig(8, c), audio_decrochages())))
    {
        k_effacer(122, 179, 76, 11);
        k_textef(122, 181, F_PETITE, K_TEXTE, "%d S%d E%d D%u", charge_totale(), charge(CHARGE_SON), charge(CHARGE_ECRAN),
                 (unsigned)audio_decrochages());
    }
#endif
}

const char *ui_essai_lecture(int quoi)
{
    switch (quoi)
    {
        case 0: return L.nom;
        case 1: return L.valeur;
        case 2: return L.unite;
        case 6: return premiere_ligne;
        case 7: return H.bandeau ? H.ligne2 : "";
        default: return quoi <= 5 ? L.notes[quoi - 3] : "";
    }
}
