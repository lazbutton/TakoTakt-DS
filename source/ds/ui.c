// TakoTakt DS : l'interface.
//
// En haut : le transport, la frise des accords (avec la tête de lecture), le
// grand nom de l'accord, un clavier de cinq octaves et les quatre pistes.
// En bas : quatre pages (Pas, Accords, Son, Réglages) et la barre d'onglets.
//
// Chaque image refait la liste des éléments de la page (la croix, A et
// l'écran tactile s'en servent) ; un élément ne se redessine que si ce qu'il
// montre a changé.
//
//   Croix            aller d'un élément à l'autre
//   A                activer (allumer un pas, choisir, appuyer)
//   A tenu + croix   régler : ← → ±1, ↑ ↓ ±10 (sur un pas : la note)
//   B                éteindre le pas ; retour
//   X                couper la piste       Y   écouter
//   L / R            page (au relâcher)    SELECT  piste suivante
//   L / R tenu + toucher une pastille ou un fût : le couper ou le rétablir
//                    (L : à la mesure suivante ; R : tout de suite)
//   START            lecture / arrêt

#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "../coeur/batterie.h"
#include "../coeur/sequenceur.h"
#include "../coeur/synthe.h"
#include "dessin.h"
#include "ui.h"
#include "ui_ids.h"

static void changer_page(int page);
static void appuyer(int id);

static const char *const NOMS_PAGES[NB_PAGES] = { "Pas", "Accords", "Son", "Réglages" };
static const int ICONES_PAGES[NB_PAGES] = { ICONE_PAS, ICONE_ACCORDS, ICONE_SON, ICONE_REGLAGES };
static const char *const NOMS_SECTIONS[NB_SECTIONS] = { "Lecture", "Pistes", "MIDI", "Projet" };

enum { STYLE_NORMAL, STYLE_PLEIN, STYLE_ALLUME, STYLE_DISCRET };

typedef struct
{
    int16_t x, y, l, h;
    uint8_t genre;
    int16_t id;
} widget_t;

#define W_MAX 80
static widget_t W[W_MAX];
static int nbW;

static projet_t *P;
static config_t *C;
static fiche_projet_t liste_projets[PROJETS_MAX];

static const couleur_t COUL[NB_PISTES + 1] = { C_AMBRE, C_BLEU, C_VERT, C_VIOLET, C_CYAN };

// Géométrie de l'écran du bas
#define BARRE_Y   162
#define CONTENU_Y 24

static struct
{
    int page, piste, pas, accord, groupe, octave_clavier, section;
    int fut;                    // le fût choisi de la batterie
    int focus;                  // clé de l'élément choisi : genre × 1000 + id
    bool apprendre;
    char message[48];
    int message_images;
    int releve_images;
    int sans_besoin;        // images de suite sans besoin du MIDI (la veille du Wi-Fi)
    int accueil;            // images restantes du logo à l'écran du haut, au démarrage
    int page_haut;          // la page que montre l'écran du haut      // avant le prochain relevé du panneau Réglages
    int confirmer, confirmer_images;
    bool a_tenu, a_utilise;
    bool epaule_utilisee;       // L ou R a servi à couper : pas de changement de page au relâcher
    int touche;                 // clé de l'élément touché, −1 sinon
    bool glisse;
    int tx0, ty0, v0, note_piano, note_y;
    point_acces_t aps[8];
    int nb_aps;
    uint8_t notes[128];
    int page_dessinee;
    int ng, nd;                 // niveaux de sortie affichés (crêtes qui retombent)

    // Projets
    int nb_liste, liste_haut, choix;    // choix : le numéro du projet choisi
    bool liste_valide;
    int clavier_but;            // ce que fera le clavier : B_ENREG_SOUS ou B_RENOMMER
    char nom_edite[NOM_MAX];
    bool maj, chiffres;
} U;

static int cle(int genre, int id)
{
    return genre * 1000 + id;
}

static bool batterie_choisie(void)
{
    return U.piste == PISTE_BATTERIE;
}

// La piste du synthé choisie. Jamais la batterie, qui a ses pas et ses
// réglages à part (pas_de, longueur_choisie, muet_de) : l'essai d'interface
// s'arrête si on s'y trompe.
static piste_t *piste(void)
{
#ifdef ESSAI_HOTE
    if (batterie_choisie())
    {
        fprintf(stderr, "piste() appelée sur la batterie\n");
        abort();
    }
#endif
    return &P->pistes[batterie_choisie() ? 0 : U.piste];
}

// La piste dont la page Son règle le son : la sienne, ou la première quand
// le projet n'a qu'un instrument.
static int piste_son(void)
{
    return P->solo ? 0 : piste() - P->pistes;
}

static patch_t *patch_son(void)
{
    return &P->pistes[piste_son()].patch;
}

// Les pas de la piste choisie : pour la batterie, ceux du fût choisi.
static pas_t *pas_de(int i)
{
    return batterie_choisie() ? &P->batterie.pas[U.fut][i] : &piste()->pas[i];
}

static int longueur_choisie(void)
{
    return batterie_choisie() ? P->batterie.longueur : piste()->longueur;
}

static uint8_t *muet_de(int t)
{
    return t == PISTE_BATTERIE ? &P->batterie.muet : &P->pistes[t].muet;
}

static pas_t *pas_choisi(void)
{
    return pas_de(U.pas);
}

static accord_t *accord_choisi(void)
{
    return &P->accords[U.accord];
}

void ui_message(const char *format, ...)
{
    va_list va;
    va_start(va, format);
    vsnprintf(U.message, sizeof(U.message), format, va);
    va_end(va);
    U.message_images = 150;
}

static bool confirmer(int id, const char *question)
{
    if (U.confirmer == id && U.confirmer_images > 0)
    {
        U.confirmer = -1;
        return true;
    }
    U.confirmer = id;
    U.confirmer_images = 180;
    ui_message("%s", question);
    return false;
}

static void appliquer_projet(void)
{
    seq_arret();
    for (int t = 0; t < NB_PISTES; t++)
        synthe_patch(t, &P->pistes[t].patch);
    seq_appliquer();
    U.accord = borner(U.accord, 0, P->nb_accords - 1);
}

// « mineur », « dorien » : le nom du mode au milieu d'une phrase.
static void mode_minuscule(char *b)
{
    strcpy(b, NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)]);
    if (b[0] >= 'A' && b[0] <= 'Z')
        b[0] = (char)(b[0] - 'A' + 'a');
}

// Écouter

static void ecouter_pas(void)
{
    if (batterie_choisie())
    {
        seq_frapper(U.fut, pas_choisi()->vel);
        return;
    }
    const piste_t *pi = piste();
    const pas_t *s = pas_choisi();
    const accord_t *a = &P->accords[seq_accord()];
    switch (U.piste)
    {
        case PISTE_MELODIE:
            seq_ecouter_note(U.piste, s->val + pi->octave * 12, s->vel);
            break;
        case PISTE_BASSE:
            seq_ecouter_note(U.piste, seq_note_basse(a, s->val, pi->octave), s->vel);
            break;
        case PISTE_ACCORDS:
            seq_ecouter_accord(a);
            break;
        default:
        {
            uint8_t n[NOTES_ACCORD_MAX];
            accord_notes(a, n);
            seq_ecouter_note(U.piste, n[0] + pi->octave * 12, s->vel);
            break;
        }
    }
}

static int note_decaler(int n, int k)
{
    while (k > 0)
    {
        n = gamme_proche(borner(n + 1, 0, 127), P->tonique, P->mode, 1);
        k--;
    }
    while (k < 0)
    {
        n = gamme_proche(borner(n - 1, 0, 127), P->tonique, P->mode, -1);
        k++;
    }
    return borner(n, 0, 127);
}

// Champs : lire, écrire, bornes, nom, texte

static int piste_du_champ(int id)
{
    if (id >= F_T_CANAL && id < F_T_MUET + NB_PISTES)
        return (id - F_T_CANAL) % 4;
    return U.piste;
}

// Les champs d'une piste nommée (F_T_…) se comportent comme ceux de la
// piste choisie.
static void sauver_config(void);

static int champ_genre(int id)
{
    if (id >= F_SON && id < F_SON + NB_SONS_FUT)
        return F_SON;
    if (id >= F_T_CANAL && id < F_T_CANAL + 4)
        return F_CANAL;
    if (id >= F_T_SORTIE && id < F_T_SORTIE + 4)
        return F_SORTIE;
    if (id >= F_T_MUET && id < F_T_MUET + 4)
        return F_MUET;
    return id;
}

static void bornes(int id, int *mn, int *mx, int *grand)
{
    *mn = 0;
    *grand = 1;
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            if (U.piste == PISTE_MELODIE)
            {
                *mx = 127;
                *grand = 12;
            }
            else
            {
                *mx = U.piste == PISTE_BASSE ? NB_CHOIX_BASSE - 1 : 0;
            }
            break;
        case F_PAS_VEL: *mn = 1; *mx = 127; *grand = 10; break;
        case F_SON:
        case F_FUT_ECHO: *mx = 127; *grand = 10; break;
        case F_FUT_MODELE: *mx = NB_MODELES_FUT - 1; break;
        case F_PAS_DUREE: *mn = 1; *mx = 16; *grand = 4; break;
        case F_PAS_PROB: *mx = 100; *grand = 10; break;
        case F_LONGUEUR: *mn = 1; *mx = NB_PAS; *grand = 4; break;
        case F_OCTAVE: *mn = -3; *mx = 3; break;
        case F_MODE: *mx = U.piste == PISTE_ARPEGE ? NB_MODES_ARP - 1 : 3; break;
        case F_ETENDUE: *mn = 1; *mx = 3; break;
        case F_CANAL: *mx = 15; *grand = 4; break;
        case F_SORTIE: *mn = 1; *mx = 3; break;
        case F_MUET: *mx = 1; break;
        case F_FOND: *mx = 11; *grand = 7; break;
        case F_QUALITE: *mx = NB_QUALITES - 1; *grand = 4; break;
        case F_RENV: *mx = 3; break;
        case F_VOICING: *mx = NB_VOICINGS - 1; break;
        case F_ACC_OCTAVE: *mx = 6; break;
        case F_ACC_DUREE: *mn = 1; *mx = 16; *grand = 4; break;
        case F_TONIQUE: *mx = 11; *grand = 7; break;
        case F_GAMME: *mx = NB_MODES - 1; break;
        case F_CLAVIER: *mx = 6; break;
        case F_TEMPO: *mn = 40; *mx = 240; *grand = 10; break;
        case F_SWING: *mn = SWING_DROIT; *mx = SWING_MAX; *grand = 5; break;
        case F_HORLOGE:
        case F_SOLO:
        case F_ENVOI: *mx = 1; break;
        case F_JACK: *mx = NB_CASQUES - 1; break;
        case F_ECHO_T: *mn = 1; *mx = 16; *grand = 4; break;
        case F_ECHO_R:
        case F_ECHO_N:
        case F_VOLUME: *mx = 127; *grand = 10; break;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: *mx = 255; *grand = 10; break;
        case F_PORT: *mn = 1024; *mx = 65534; *grand = 100; break;
        default:
            if (id >= F_PARAM)
            {
                *mx = PARAMS[id - F_PARAM].max;
                *grand = *mx > 10 ? 10 : 1;
            }
            else
            {
                *mx = 0;
            }
            break;
    }
}

static int champ_lire(int id)
{
    // La piste du champ, ou la batterie (pi nul) : sa longueur, son canal…
    int t = piste_du_champ(id);
    const piste_t *pi = t < NB_PISTES ? &P->pistes[t] : NULL;
    const batterie_t *b = &P->batterie;
    const pas_t *s = pas_choisi();
    const accord_t *a = accord_choisi();
    switch (champ_genre(id))
    {
        case F_PAS_VAL: return s->val;
        case F_PAS_VEL: return s->vel;
        case F_PAS_DUREE: return s->duree;
        case F_PAS_PROB: return s->prob;
        case F_LONGUEUR: return pi ? pi->longueur : b->longueur;
        case F_OCTAVE: return pi ? pi->octave : 0;
        case F_MODE: return pi ? pi->mode : 0;
        case F_ETENDUE: return pi ? pi->etendue : 1;
        case F_CANAL: return pi ? pi->canal : b->canal;
        case F_SORTIE: return pi ? pi->sortie : b->sortie;
        case F_MUET: return pi ? pi->muet : b->muet;
        case F_SON: return b->son[U.fut][id - F_SON];
        case F_FUT_ECHO: return b->echo[U.fut];
        case F_FUT_MODELE: return b->modele[U.fut];
        case F_FOND: return a->fond;
        case F_QUALITE: return a->qualite;
        case F_RENV: return a->renv;
        case F_VOICING: return a->voicing;
        case F_ACC_OCTAVE: return a->octave;
        case F_ACC_DUREE: return a->duree;
        case F_TONIQUE: return P->tonique;
        case F_GAMME: return P->mode;
        case F_CLAVIER: return U.octave_clavier;
        case F_TEMPO: return P->tempo;
        case F_SWING: return P->swing;
        case F_HORLOGE: return P->horloge;
        case F_ENVOI: return P->envoi_horloge;
        case F_ECHO_T: return P->echo_temps;
        case F_ECHO_R: return P->echo_retour;
        case F_ECHO_N: return P->echo_niveau;
        case F_VOLUME: return P->volume;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: return C->ip[id - F_IP0];
        case F_PORT: return C->port;
        case F_JACK: return C->sortie_jack;
        case F_SOLO: return P->solo;
        default:
            return id >= F_PARAM ? patch_son()->p[id - F_PARAM] : 0;
    }
}

static void champ_ecrire(int id, int v)
{
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    v = borner(v, mn, mx);
    int t = piste_du_champ(id);
    piste_t *pi = t < NB_PISTES ? &P->pistes[t] : NULL;
    batterie_t *b = &P->batterie;
    pas_t *s = pas_choisi();
    accord_t *a = accord_choisi();
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            s->val = (uint8_t)v;
            if (s->on)
                ecouter_pas();
            break;
        case F_PAS_VEL: s->vel = (uint8_t)v; break;
        case F_PAS_DUREE: s->duree = (uint8_t)v; break;
        case F_PAS_PROB: s->prob = (uint8_t)v; break;
        case F_LONGUEUR: *(pi ? &pi->longueur : &b->longueur) = (uint8_t)v; break;
        case F_OCTAVE: if (pi) pi->octave = (int8_t)v; break;
        case F_MODE: if (pi) pi->mode = (uint8_t)v; break;
        case F_ETENDUE: if (pi) pi->etendue = (uint8_t)v; break;
        case F_CANAL: *(pi ? &pi->canal : &b->canal) = (uint8_t)v; break;
        case F_SORTIE: *(pi ? &pi->sortie : &b->sortie) = (uint8_t)v; break;
        case F_MUET: *(pi ? &pi->muet : &b->muet) = (uint8_t)v; break;
        case F_SON:
            // Le son est recalculé (quelques ms), puis on l'entend.
            b->son[U.fut][id - F_SON] = (uint8_t)v;
            synthe_batterie(U.fut, b->modele[U.fut], b->son[U.fut]);
            seq_frapper(U.fut, 100);
            break;
        case F_FUT_MODELE:
            b->modele[U.fut] = (uint8_t)v;
            synthe_batterie(U.fut, v, b->son[U.fut]);
            seq_frapper(U.fut, 100);
            break;
        case F_FUT_ECHO:
            b->echo[U.fut] = (uint8_t)v;
            synthe_batterie_echo(U.fut, v);
            seq_frapper(U.fut, 100);
            break;
        case F_FOND:
            a->fond = (uint8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_QUALITE:
            a->qualite = (uint8_t)v;
            if (a->renv >= QUALITES[v].n)
                a->renv = (uint8_t)(QUALITES[v].n - 1);
            seq_ecouter_accord(a);
            break;
        case F_RENV:
            a->renv = (uint8_t)borner(v, 0, QUALITES[a->qualite].n - 1);
            seq_ecouter_accord(a);
            break;
        case F_VOICING:
            a->voicing = (uint8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_ACC_OCTAVE:
            a->octave = (int8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_ACC_DUREE: a->duree = (uint8_t)v; break;
        case F_TONIQUE: P->tonique = (uint8_t)v; break;
        case F_GAMME: P->mode = (uint8_t)v; break;
        case F_CLAVIER: U.octave_clavier = v; break;
        case F_TEMPO:
            P->tempo = (uint16_t)v;
            seq_appliquer();
            break;
        case F_SWING: P->swing = (uint8_t)v; break;
        case F_HORLOGE:
            if (v != P->horloge)
            {
                seq_arret();
                P->horloge = (uint8_t)v;
                seq_appliquer();
            }
            break;
        case F_ENVOI: P->envoi_horloge = (uint8_t)v; break;
        case F_ECHO_T: P->echo_temps = (uint8_t)v; seq_appliquer(); break;
        case F_ECHO_R: P->echo_retour = (uint8_t)v; seq_appliquer(); break;
        case F_ECHO_N: P->echo_niveau = (uint8_t)v; seq_appliquer(); break;
        case F_VOLUME: P->volume = (uint8_t)v; seq_appliquer(); break;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: C->ip[id - F_IP0] = (uint8_t)v; break;
        case F_PORT: C->port = (uint16_t)v; break;
        case F_JACK:
            C->sortie_jack = (uint8_t)v;
            synthe_casque((casque_t)v);
            sauver_config();
            break;
        case F_SOLO:
            P->solo = (uint8_t)v;
            seq_appliquer();
            break;
        default:
            if (id >= F_PARAM)
            {
                patch_son()->p[id - F_PARAM] = (uint8_t)v;
                synthe_param(piste_son(), id - F_PARAM, v);
            }
            break;
    }
}

static const char *champ_nom(int id)
{
    switch (champ_genre(id))
    {
        case F_PAS_VAL: return "Note";
        case F_PAS_VEL: return "Vélocité";
        case F_PAS_DUREE: return "Durée";
        case F_PAS_PROB: return "Chance";
        case F_SON: return NOMS_SONS_FUT[id - F_SON];
        case F_FUT_ECHO: return "Écho";
        case F_FUT_MODELE: return "Son";
        case F_LONGUEUR: return "Longueur";
        case F_OCTAVE: return "Octave";
        case F_MODE: return U.piste == PISTE_ARPEGE ? "Sens" : "Égrenage";
        case F_ETENDUE: return "Étendue";
        case F_CANAL: return "Canal";
        case F_SORTIE: return "Sortie";
        case F_MUET: return "Muet";
        case F_FOND: return "Fondam.";
        case F_QUALITE: return "Qualité";
        case F_RENV: return "Renvers.";
        case F_VOICING: return "Voicing";
        case F_ACC_OCTAVE: return "Octave";
        case F_ACC_DUREE: return "Durée";
        case F_TONIQUE: return "Tonalité";
        case F_GAMME: return "Gamme";
        case F_CLAVIER: return "Clavier";
        case F_TEMPO: return "Tempo";
        case F_SWING: return "Swing";
        case F_HORLOGE: return "Horloge";
        case F_ENVOI: return "Envoi";
        case F_ECHO_T: return "Écho";
        case F_ECHO_R: return "Retour";
        case F_ECHO_N: return "Niveau";
        case F_VOLUME: return "Volume";
        case F_IP0: return "IP";
        case F_IP1:
        case F_IP2:
        case F_IP3: return "";
        case F_PORT: return "Port";
        case F_JACK: return "Casque";
        case F_SOLO: return "Sons";
        default:
            return id >= F_PARAM ? PARAMS[id - F_PARAM].nom : "";
    }
}

static void champ_texte(int id, int v, char *b)
{
    static const char *const SORTIES[4] = { "Aucune", "Synthé", "MIDI", "Les 2" };
    static const char *const BASSES[NB_CHOIX_BASSE] = { "Fond.", "Tierce", "Quinte", "7e", "Octave", "5te bas" };
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            if (U.piste == PISTE_MELODIE)
                texte_note(v, b);
            else if (U.piste == PISTE_BASSE)
                strcpy(b, BASSES[borner(v, 0, NB_CHOIX_BASSE - 1)]);
            else
                strcpy(b, "Accord");
            break;
        case F_PAS_DUREE:
        case F_LONGUEUR:
            sprintf(b, "%d pas", v);
            break;
        case F_ECHO_T: sprintf(b, "%d/16", v); break;
        case F_PAS_PROB: sprintf(b, "%d %%", v); break;
        case F_SON: batterie_texte(U.fut, P->batterie.modele[U.fut], id - F_SON, v, b); break;
        case F_FUT_MODELE: strcpy(b, NOMS_MODELES[U.fut][borner(v, 0, NB_MODELES_FUT - 1)]); break;
        case F_OCTAVE:
            if (v)
                sprintf(b, "%+d", v);
            else
                strcpy(b, "0");
            break;
        case F_MODE:
            if (U.piste == PISTE_ARPEGE)
                strcpy(b, NOMS_MODES_ARP[borner(v, 0, NB_MODES_ARP - 1)]);
            else if (v == 0)
                strcpy(b, "Non");
            else
                sprintf(b, "%d", v);
            break;
        case F_ETENDUE: sprintf(b, "%d oct.", v); break;
        case F_CANAL: sprintf(b, "%d", v + 1); break;
        case F_SORTIE: strcpy(b, SORTIES[v & 3]); break;
        case F_MUET:
        case F_ENVOI: strcpy(b, v ? "Oui" : "Non"); break;
        case F_JACK: strcpy(b, v == CASQUE_SEPARE ? "Séparé" : v == CASQUE_CLIC ? "Son + clic" : "Stéréo"); break;
        case F_FOND:
        case F_TONIQUE: strcpy(b, NOMS_NOTES[borner(v, 0, 11)]); break;
        case F_QUALITE:
            strcpy(b, QUALITES[borner(v, 0, NB_QUALITES - 1)].nom[0] ? QUALITES[v].nom : "maj");
            break;
        case F_RENV:
            if (v)
                sprintf(b, "%d", v);
            else
                strcpy(b, "Non");
            break;
        case F_VOICING: strcpy(b, NOMS_VOICINGS[borner(v, 0, NB_VOICINGS - 1)]); break;
        case F_ACC_OCTAVE: sprintf(b, "%d", v); break;
        case F_ACC_DUREE: sprintf(b, "%d temps", v); break;
        case F_GAMME: strcpy(b, NOMS_MODES[borner(v, 0, NB_MODES - 1)]); break;
        case F_CLAVIER: texte_note(12 * (v + 2), b); break;
        case F_SWING:
            if (v <= SWING_DROIT)
                strcpy(b, "Non");
            else
                sprintf(b, "%d %%", v);
            break;
        case F_SOLO: strcpy(b, v ? "Un seul" : "Par piste"); break;
        case F_HORLOGE: strcpy(b, v ? "Externe" : "Interne"); break;
        default:
            if (id >= F_PARAM)
                synthe_texte_valeur(id - F_PARAM, v, b);
            else
                sprintf(b, "%d", v);
            break;
    }
}

// L'origine d'un potentiomètre : le zéro d'un réglage bipolaire.
static int champ_origine(int id, int mn)
{
    if (id >= F_PARAM)
    {
        int c = synthe_param_centre(id - F_PARAM);
        return c >= 0 ? c : mn;
    }
    if (id == F_OCTAVE)
        return 0;
    return mn;
}

// Éléments

static void ajouter(int genre, int id, int x, int y, int l, int h)
{
    if (nbW == W_MAX)
        return;
    widget_t *w = &W[nbW++];
    w->genre = (uint8_t)genre;
    w->id = (int16_t)id;
    w->x = (int16_t)x;
    w->y = (int16_t)y;
    w->l = (int16_t)l;
    w->h = (int16_t)h;
}

static bool focus(int genre, int id)
{
    return U.focus == cle(genre, id);
}

static couleur_t couleur_piste(void)
{
    return COUL[U.piste];
}

// Une case de réglage, haute de 30 : son nom, sa valeur, et une jauge (en
// segments pour un choix court, depuis le centre pour un réglage bipolaire).
static void cellule(int id, int x, int y, int l)
{
    ajouter(W_CHAMP, id, x, y, l, 30);
    bool f = focus(W_CHAMP, id);
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    bool actif = mx > mn;
    int v = champ_lire(id);
    couleur_t c = (U.page == PAGE_ACCORDS || U.page == PAGE_REGLAGES) ? C_AMBRE : couleur_piste();
    const char *nom = champ_nom(id);
    uint32_t s = sig(sig(sig(sig(sig(sig(sig(id, v), f), actif), c), U.piste), U.fut), P->batterie.modele[U.fut]);
    s = sig_texte(s, nom);
    if (!zone(cle(W_CHAMP, id), s))
        return;

    d_rect(x, y, l, 30, C_FOND);
    d_arrondi(x, y, l, 30, 4, f ? C_CASE_HAUTE : C_PANNEAU);
    if (f)
        d_cadre(x, y, l, 30, 4, C_TRAIT_FORT);
    int lt = l - 10;
    d_texte_l(x + 5, y + 1, lt, &POLICE_PETITE, f ? C_SECOND : C_LEGENDE, nom);
    char t[24];
    if (actif)
        champ_texte(id, v, t);
    else
        strcpy(t, "—");
    const police_t *p = d_largeur(&POLICE_TEXTE, t) <= lt ? &POLICE_TEXTE : &POLICE_PETITE;
    d_texte_l(x + 5, y + 11, lt, p, actif ? C_TEXTE : C_LEGENDE, t);
    if (!actif)
        return;

    int jy = y + 25, n = mx - mn + 1;
    if (n <= 8)
    {
        // Un segment par choix
        int lseg = (lt - (n - 1) * 2) / n;
        for (int i = 0; i < n; i++)
            d_arrondi(x + 5 + i * (lseg + 2), jy, lseg, 2, 1, mn + i == v ? c : C_TRAIT_FORT);
        return;
    }
    d_arrondi(x + 5, jy, lt, 2, 1, C_TRAIT_FORT);
    int o = champ_origine(id, mn);
    int xo = x + 5 + (o - mn) * lt / (mx - mn);
    int xv = x + 5 + (v - mn) * lt / (mx - mn);
    if (xv > xo)
        d_rect(xo, jy, xv - xo, 2, c);
    else if (xv < xo)
        d_rect(xv, jy, xo - xv, 2, c);
    if (o != mn)
        d_rect(xo, jy - 1, 1, 4, C_SECOND);
    d_arrondi(borner(xv - 1, x + 5, x + 5 + lt - 3), jy - 1, 3, 4, 1, C_TEXTE);
}

static void bouton(int id, int x, int y, int l, int h, int icone, const char *texte, int style)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    uint32_t s = sig(sig(sig(id, f), style), icone);
    s = sig_texte(s, texte ? texte : "");
    if (!zone(cle(W_BOUTON, id), s))
        return;
    couleur_t fond, encre;
    switch (style)
    {
        case STYLE_PLEIN: fond = C_TEXTE; encre = C_FOND; break;
        case STYLE_ALLUME: fond = melange(C_CASE, C_AMBRE, 5); encre = C_AMBRE; break;
        case STYLE_DISCRET: fond = C_FOND; encre = C_SECOND; break;
        default: fond = C_CASE; encre = C_TEXTE; break;
    }
    if (f && style != STYLE_PLEIN && style != STYLE_ALLUME)
        fond = C_CASE_HAUTE;
    d_rect(x, y, l, h, C_FOND);
    d_arrondi(x, y, l, h, 4, fond);
    if (f)
        d_cadre(x, y, l, h, 4, style == STYLE_PLEIN ? C_SECOND : C_TRAIT_FORT);
    int lt = texte ? d_largeur(&POLICE_TEXTE, texte) : 0;
    int li = icone >= 0 ? 14 : 0;
    int total = lt + li + (lt && li ? 5 : 0);
    int x0 = x + (l - total) / 2;
    if (icone >= 0)
        d_icone(x0, y + (h - 14) / 2, icone, encre);
    if (texte)
        d_texte(x0 + li + (li ? 5 : 0), y + (h - d_hauteur(&POLICE_TEXTE)) / 2 + 1, &POLICE_TEXTE, encre, texte);
}

// Barre d'onglets et lecture

static void barre_onglets(void)
{
    int page = U.page >= NB_PAGES ? PAGE_REGLAGES : U.page;
    if (zone(cle(W_DECOR, 1), 1))
    {
        d_rect(0, BARRE_Y, LARGEUR, HAUTEUR - BARRE_Y, C_PANNEAU);
        d_rect(0, BARRE_Y, LARGEUR, 1, C_TRAIT);
    }
    for (int i = 0; i < NB_PAGES; i++)
    {
        int x = 2 + i * 52, l = 51;
        ajouter(W_ONGLET, i, x, BARRE_Y, l, HAUTEUR - BARRE_Y);
        bool choisi = page == i;
        bool f = focus(W_ONGLET, i);
        if (!zone(cle(W_ONGLET, i), sig(choisi, f)))
            continue;
        d_rect(x, BARRE_Y + 1, l, HAUTEUR - BARRE_Y - 1, C_PANNEAU);
        if (choisi || f)
            d_arrondi(x, BARRE_Y + 3, l, HAUTEUR - BARRE_Y - 5, 5, f ? C_CASE_HAUTE : C_CASE);
        couleur_t c = choisi ? C_TEXTE : C_LEGENDE;
        d_icone(x + (l - 14) / 2, BARRE_Y + 4, ICONES_PAGES[i], c);
        d_texte_centre(x, BARRE_Y + 17, l, &POLICE_PETITE, c, NOMS_PAGES[i]);
    }

    // Lecture
    bool joue = seq_joue();
    int x = 212, y = BARRE_Y + 4, l = 41, h = HAUTEUR - BARRE_Y - 8;
    ajouter(W_BOUTON, B_LECTURE, x - 2, BARRE_Y, LARGEUR - x + 2, HAUTEUR - BARRE_Y);
    bool f = focus(W_BOUTON, B_LECTURE);
    if (zone(cle(W_BOUTON, B_LECTURE), sig(sig(joue, f), P->horloge)))
    {
        d_rect(x - 2, BARRE_Y + 1, LARGEUR - x + 2, HAUTEUR - BARRE_Y - 1, C_PANNEAU);
        couleur_t fond = joue ? melange(C_CASE, C_VERT, 6) : C_CASE;
        if (f)
            fond = melange(fond, C_TEXTE, 2);
        d_arrondi(x, y, l, h, 6, fond);
        if (P->horloge)
            d_texte_centre(x, y + 6, l, &POLICE_PETITE, C_BLEU, "EXT");
        else
            d_icone(x + (l - 14) / 2, y + (h - 14) / 2, joue ? ICONE_ARRET : ICONE_LECTURE, joue ? C_VERT : C_TEXTE);
    }
}

// Coupures : une piste (0 à 3), la batterie, ou un fût (COUPURE_FUT + fût)

static bool est_coupe(int cible)
{
    if (cible < NB_PISTES)
        return P->pistes[cible].muet;
    if (cible == PISTE_BATTERIE)
        return P->batterie.muet;
    return (P->batterie.muets >> (cible - COUPURE_FUT)) & 1;
}

// Tout de suite, ou au premier temps de la mesure suivante (en lecture).
static void couper(int cible, bool a_la_mesure)
{
    seq_couper(cible, a_la_mesure);
    const char *nom = cible < COUPURE_FUT ? NOMS_PISTES[cible] : NOMS_FUTS[cible - COUPURE_FUT];
    // Les pistes (et la caisse) au féminin ; le kick et le charley au masculin.
    bool m = cible == COUPURE_FUT + FUT_KICK || cible == COUPURE_FUT + FUT_CHARLEY;
    bool c = est_coupe(cible);
    if (a_la_mesure && seq_joue())
    {
        // En attente, ce qui se fera ; annulée, ce qui ne se fera pas.
        if (seq_coupures_en_attente() >> cible & 1)
            ui_message("%s %s à la mesure", nom, c ? (m ? "rétabli" : "rétablie") : (m ? "coupé" : "coupée"));
        else
            ui_message("%s : %s", nom, c ? "retour annulé" : "coupure annulée");
        return;
    }
    ui_message("%s %s", nom, c ? (m ? "coupé" : "coupée") : (m ? "rétabli" : "rétablie"));
}

// Pastilles des pistes (en-tête des pages Pas et Son), batterie comprise. Un
// cadre ambre : une coupure attend la mesure suivante.

static bool batterie_sonne(void)
{
    for (int f = 0; f < NB_FUTS; f++)
        if (synthe_frappe_en_cours(f))
            return true;
    return false;
}

static void pastilles(void)
{
    for (int t = 0; t <= NB_PISTES; t++)
    {
        int x = 4 + t * 50, y = 2, l = t == NB_PISTES ? 50 : 49, h = 18;
        ajouter(W_PISTE, t, x, 0, l, 21);
        bool muet = *muet_de(t);
        bool choisi = U.piste == t, f = focus(W_PISTE, t);
        bool sonne = t == PISTE_BATTERIE && batterie_sonne();
        bool attente = seq_coupures_en_attente() >> t & 1;
        for (int n = 0; n < 128; n++)
            sonne |= U.notes[n] == t + 1;
        if (!zone(cle(W_PISTE, t), sig(sig(sig(sig(choisi, f), muet), sonne), attente)))
            continue;
        d_rect(x, 0, l, 21, C_FOND);
        d_arrondi(x, y, l - 1, h, 5, choisi ? C_CASE_HAUTE : C_PANNEAU);
        if (attente)
            d_cadre(x, y, l - 1, h, 5, C_AMBRE);
        else if (f)
            d_cadre(x, y, l - 1, h, 5, C_TRAIT_FORT);
        couleur_t c = muet ? C_LEGENDE : COUL[t];
        d_arrondi(x + 4, y + 6, 5, 5, 2, sonne && !muet ? C_TEXTE : c);
        d_texte_l(x + 12, y + 3, l - 13, &POLICE_PETITE, muet ? C_LEGENDE : (choisi ? C_TEXTE : C_SECOND),
                  NOMS_PISTES[t]);
        if (muet)
            d_rect(x + 12, y + 10, d_largeur(&POLICE_PETITE, NOMS_PISTES[t]), 1, C_ROUGE);
    }
}

// Un fût de la batterie : son nom (barré s'il est coupé ; en grand, son son
// et sa durée), une pastille qui s'allume quand il sonne, un cadre ambre
// quand une coupure attend la mesure suivante. Le toucher le choisit et le
// fait entendre ; toucher le fût déjà choisi le coupe ou le rétablit.
static void dessiner_fut(int f, int x, int y, int l, int h)
{
    ajouter(W_FUT, f, x, y, l, h);
    const batterie_t *b = &P->batterie;
    bool choisi = U.fut == f, foc = focus(W_FUT, f), sonne = synthe_frappe_en_cours(f);
    bool coupe = (b->muets >> f) & 1, attente = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
    const uint8_t *son = b->son[f];
    int modele = b->modele[f];
    bool grand = h >= 30;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(sig(f, choisi), foc), sonne), h), b->muet), coupe), modele), attente);
    if (grand)
        for (int k = 0; k < NB_SONS_FUT; k++)
            sg = sig(sg, son[k]);
    if (!zone(cle(W_FUT, f), sg))
        return;
    couleur_t c = b->muet || coupe ? C_LEGENDE : COUL[PISTE_BATTERIE];
    d_rect(x, y, l, h, C_FOND);
    d_arrondi(x, y, l, h, 4, choisi ? melange(C_CASE, c, 4) : C_CASE);
    if (attente)
        d_cadre(x, y, l, h, 4, C_AMBRE);
    else if (foc)
        d_cadre(x, y, l, h, 4, C_TEXTE);
    d_arrondi(x + 5, y + (grand ? 8 : 5), 5, 5, 2, sonne && !coupe ? C_TEXTE : (choisi ? c : C_TRAIT_FORT));
    const police_t *pol = grand ? &POLICE_TEXTE : &POLICE_PETITE;
    int ty = y + (grand ? 2 : 1);
    d_texte_l(x + 14, ty, l - 16, pol, coupe ? C_LEGENDE : (choisi ? C_TEXTE : C_SECOND), NOMS_FUTS[f]);
    if (coupe)
        d_rect(x + 14, ty + (grand ? 9 : 7), d_largeur(pol, NOMS_FUTS[f]), 1, C_ROUGE);
    if (!grand)
        return;
    char d[16], ligne[40];
    batterie_texte(f, modele, SON_DECLIN, son[SON_DECLIN], d);
    snprintf(ligne, sizeof(ligne), "%s · %s", NOMS_MODELES[f][modele], d);
    d_texte_l(x + 5, y + h - 15, l - 8, &POLICE_PETITE, C_LEGENDE, ligne);
}

// Page Pas

static void dessiner_pas(int i, int x, int y)
{
    const int l = 29, h = 26;
    ajouter(W_PAS, i, x, y, l, h);
    const pas_t *s = pas_de(i);
    bool f = focus(W_PAS, i);
    bool dans = i < longueur_choisie();
    bool joue = seq_pas(U.piste) == i;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(i, s->on), s->val), s->vel), s->duree), s->prob), f), joue);
    sg = sig(sig(sig(sg, dans), U.piste), U.fut);
    if (!zone(cle(W_PAS, i), sg))
        return;

    couleur_t c = couleur_piste();
    d_rect(x, y, l, h, C_FOND);
    d_clip(x, y, l, h);
    couleur_t fond, encre;
    if (!dans)
    {
        fond = C_PANNEAU;
        encre = C_TRAIT_FORT;
    }
    else if (s->on)
    {
        fond = melange(C_CASE, c, 7 + s->vel * 8 / 127);
        encre = C_FOND;
    }
    else
    {
        fond = i % 4 == 0 ? C_CASE_HAUTE : C_CASE;
        encre = i % 4 == 0 ? C_SECOND : C_LEGENDE;
    }
    d_arrondi(x, y, l, h, 4, fond);
    if (joue)
        d_arrondi(x + 3, y + 2, l - 6, 2, 1, C_TEXTE);
    if (f)
        d_cadre(x, y, l, h, 4, C_TEXTE);

    if (!s->on || !dans)
    {
        d_textef(x + 4, y + 6, &POLICE_PETITE, encre, "%d", i + 1);
        d_clip_tout();
        return;
    }
    switch (U.piste)
    {
        case PISTE_BASSE:
            d_texte(x + 4, y + 4, &POLICE_TEXTE, encre, NOMS_CHOIX_BASSE[borner(s->val, 0, NB_CHOIX_BASSE - 1)]);
            break;
        default:
            d_arrondi(x + 4, y + 8, 5, 5, 2, encre);
            break;
    }
    char d[12] = "";
    if (s->duree > 1)
        sprintf(d, "×%d", s->duree);
    if (s->prob < 100)
        strcat(d, "?");
    if (d[0])
        d_texte_droite(x + l - 3, y + 13, &POLICE_PETITE, encre, d);
    // Vélocité
    d_rect(x + 3, y + h - 4, (l - 6) * s->vel / 127, 2, encre);
    d_clip_tout();
}

static void page_pas(void)
{
    pastilles();
    for (int i = 0; i < NB_PAS; i++)
        dessiner_pas(i, 4 + (i % 8) * 31, i < 8 ? 24 : 52);

    // La batterie : le fût dont on voit les pas, ses pas, puis son son.
    if (batterie_choisie())
    {
        for (int f = 0; f < NB_FUTS; f++)
            dessiner_fut(f, 4 + f * 61, 79, 60, 14);
        bouton(B_EFFACER, 188, 79, 64, 14, ICONE_CORBEILLE, NULL, STYLE_DISCRET);
        cellule(F_PAS_VEL, 4, 95, 61);
        cellule(F_PAS_PROB, 66, 95, 61);
        cellule(F_FUT_MODELE, 128, 95, 61);
        cellule(F_FUT_ECHO, 190, 95, 62);
        for (int k = 0; k < NB_SONS_FUT; k++)
            cellule(F_SON + k, 4 + k * 62, 127, k == 3 ? 62 : 61);
        return;
    }

    // Ligne d'état : le pas choisi, l'accord en cours
    char ligne[64];
    char nom[24];
    accord_nom(&P->accords[seq_accord()], nom);
    snprintf(ligne, sizeof(ligne), "Pas %d  ·  %s  ·  %s", U.pas + 1, NOMS_PISTES[U.piste], nom);
    if (zone(cle(W_DECOR, 10), sig_texte(sig(piste()->muet, 0), ligne)))
    {
        d_rect(0, 79, 186, 14, C_FOND);
        d_clip(0, 79, 184, 14);
        int w = d_texte(6, 80, &POLICE_PETITE, C_LEGENDE, ligne);
        if (piste()->muet)
            d_texte(14 + w, 80, &POLICE_PETITE, C_ROUGE, "coupée");
        d_clip_tout();
    }
    bouton(B_EFFACER, 188, 79, 64, 14, ICONE_CORBEILLE, NULL, STYLE_DISCRET);

    cellule(F_PAS_VAL, 4, 95, 61);
    cellule(F_PAS_VEL, 66, 95, 61);
    cellule(F_PAS_DUREE, 128, 95, 61);
    cellule(F_PAS_PROB, 190, 95, 62);

    cellule(F_LONGUEUR, 4, 127, 61);
    cellule(F_OCTAVE, 66, 127, 61);
    switch (U.piste)
    {
        case PISTE_ACCORDS:
            cellule(F_MODE, 128, 127, 61);
            cellule(F_CANAL, 190, 127, 62);
            break;
        case PISTE_ARPEGE:
            cellule(F_MODE, 128, 127, 61);
            cellule(F_ETENDUE, 190, 127, 62);
            break;
        default:
            cellule(F_CANAL, 128, 127, 61);
            cellule(F_SORTIE, 190, 127, 62);
            break;
    }
}

// Page Accords

static const char *qualite_courte(int q)
{
    const char *n = QUALITES[borner(q, 0, NB_QUALITES - 1)].nom;
    if (!strcmp(n, "7sus4"))
        return "7sus";
    if (!strcmp(n, "mMaj7"))
        return "mM7";
    return n;
}

static void dessiner_accord(int i, int x, int y)
{
    const int l = 29, h = 22;
    ajouter(W_ACCORD, i, x, y, l, h);
    bool f = focus(W_ACCORD, i);
    const accord_t *a = &P->accords[i];
    bool dans = i < P->nb_accords;
    bool joue = seq_joue() && seq_accord() == i;
    uint32_t sg = sig(sig(sig(sig(sig(sig(i, dans), f), joue), a->fond), a->qualite), a->duree);
    sg = sig(sig(sg, i == P->nb_accords), U.accord == i);
    if (!zone(cle(W_ACCORD, i), sg))
        return;
    d_rect(x, y, l, h, C_FOND);
    if (!dans)
    {
        d_arrondi(x, y, l, h, 4, f ? C_CASE_HAUTE : C_PANNEAU);
        if (i == P->nb_accords)
            d_icone(x + 8, y + 4, ICONE_PLUS, C_LEGENDE);
        if (f)
            d_cadre(x, y, l, h, 4, C_TEXTE);
        return;
    }
    couleur_t fond = joue ? C_AMBRE : melange(C_CASE, C_AMBRE, U.accord == i ? 6 : 3);
    couleur_t encre = joue ? C_FOND : C_AMBRE;
    d_arrondi(x, y, l, h, 4, fond);
    if (f)
        d_cadre(x, y, l, h, 4, C_TEXTE);
    d_texte_l(x + 3, y - 1, l - 4, &POLICE_TEXTE, encre, NOMS_NOTES[a->fond % 12]);
    d_texte_l(x + 3, y + 10, l - 4, &POLICE_PETITE, joue ? C_FOND : C_SECOND, qualite_courte(a->qualite));
}

static void page_accords(void)
{
    int temps = 0;
    for (int i = 0; i < P->nb_accords; i++)
        temps += P->accords[i].duree;
    char info[48];
    char mode[16];
    mode_minuscule(mode);
    snprintf(info, sizeof(info), "%s %s  ·  %d accord%s  ·  %d temps", NOMS_NOTES[P->tonique], mode,
             P->nb_accords, P->nb_accords > 1 ? "s" : "", temps);
    if (zone(cle(W_DECOR, 20), sig_texte(0, info)))
    {
        d_rect(0, 0, 150, CONTENU_Y, C_FOND);
        d_texte_l(6, 5, 142, &POLICE_PETITE, C_SECOND, info);
    }
    bouton(B_ECOUTER, 152, 3, 24, 18, ICONE_ECOUTE, NULL, STYLE_DISCRET);
    bouton(B_APPRENDRE, 177, 3, 24, 18, ICONE_ROND, NULL, U.apprendre ? STYLE_ALLUME : STYLE_DISCRET);
    bouton(B_INSERER, 202, 3, 24, 18, ICONE_PLUS, NULL, STYLE_DISCRET);
    bouton(B_SUPPRIMER, 227, 3, 26, 18, ICONE_CORBEILLE, NULL, STYLE_DISCRET);

    for (int i = 0; i < NB_ACCORDS; i++)
        dessiner_accord(i, 4 + (i % 8) * 31, i < 8 ? 24 : 47);

    // Degrés de la tonalité
    const accord_t *a = accord_choisi();
    for (int d = 0; d < 7; d++)
    {
        int x = 4 + d * 31, y = 72;
        ajouter(W_DEGRE, d, x, y, 29, 22);
        accord_t x_a = *a;
        accord_degre(P->tonique, P->mode, d, P->septiemes, &x_a);
        bool egal = x_a.fond == a->fond;
        bool f = focus(W_DEGRE, d);
        char t[12];
        texte_degre(P->mode, d, P->septiemes, t);
        if (!zone(cle(W_DEGRE, d), sig(sig(sig(sig(egal, f), x_a.fond), x_a.qualite), P->septiemes)))
            continue;
        d_rect(x, y, 29, 22, C_FOND);
        d_arrondi(x, y, 29, 22, 4, egal ? melange(C_CASE, C_AMBRE, 5) : (f ? C_CASE_HAUTE : C_CASE));
        if (f)
            d_cadre(x, y, 29, 22, 4, C_TEXTE);
        d_clip(x, y, 29, 22);
        const police_t *pd = d_largeur(&POLICE_TEXTE, t) <= 27 ? &POLICE_TEXTE : &POLICE_PETITE;
        d_texte_centre(x, pd == &POLICE_TEXTE ? y - 1 : y + 1, 29, pd, egal ? C_AMBRE : C_TEXTE, t);
        char n[16];
        snprintf(n, sizeof(n), "%s%s", NOMS_NOTES[x_a.fond], qualite_courte(x_a.qualite));
        d_texte_centre(x, y + 10, 29, &POLICE_PETITE, C_LEGENDE, n);
        d_clip_tout();
    }
    bouton(B_SEPT, 221, 72, 31, 22, -1, "7e", P->septiemes ? STYLE_ALLUME : STYLE_NORMAL);

    cellule(F_FOND, 4, 97, 61);
    cellule(F_QUALITE, 66, 97, 61);
    cellule(F_RENV, 128, 97, 61);
    cellule(F_VOICING, 190, 97, 62);
    cellule(F_ACC_OCTAVE, 4, 128, 61);
    cellule(F_ACC_DUREE, 66, 128, 61);
    cellule(F_TONIQUE, 128, 128, 61);
    cellule(F_GAMME, 190, 128, 62);
}

// Page Son

static const int BLANCHES[7] = { 0, 2, 4, 5, 7, 9, 11 };

static bool noire(int n)
{
    int c = n % 12;
    return c == 1 || c == 3 || c == 6 || c == 8 || c == 10;
}

#define PIANO_X 9
#define PIANO_Y 133
#define PIANO_H 26
#define PIANO_TOUCHE 17

static int base_clavier(void)
{
    return 12 * (U.octave_clavier + 2);
}

// La note sous un point du piano de la page Son.
static int note_piano(int px, int py)
{
    int base = base_clavier();
    if (py < PIANO_Y + 17)
    {
        for (int k = 0; k < 13; k++)
        {
            if (k % 7 == 2 || k % 7 == 6)
                continue;
            int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 6;
            if (px >= bx && px < bx + 10)
                return base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        }
    }
    int k = borner((px - PIANO_X) / PIANO_TOUCHE, 0, 13);
    return base + 12 * (k / 7) + BLANCHES[k % 7];
}

static void piano(void)
{
    ajouter(W_PIANO, 0, PIANO_X, PIANO_Y, 14 * PIANO_TOUCHE, PIANO_H);
    int base = base_clavier();
    uint32_t sg = sig(base, U.piste);
    for (int n = base; n < base + 24; n++)
        sg = sig(sg, U.notes[n] == U.piste + 1);
    if (!zone(cle(W_PIANO, 0), sg))
        return;
    couleur_t c = couleur_piste();
    d_rect(0, PIANO_Y - 1, LARGEUR, PIANO_H + 1, C_FOND);
    for (int k = 0; k < 14; k++)
    {
        int n = base + 12 * (k / 7) + BLANCHES[k % 7];
        int x = PIANO_X + k * PIANO_TOUCHE;
        d_arrondi(x, PIANO_Y, PIANO_TOUCHE - 1, PIANO_H, 3, U.notes[n] == U.piste + 1 ? c : C_TOUCHE);
    }
    for (int k = 0; k < 13; k++)
    {
        if (k % 7 == 2 || k % 7 == 6)
            continue;
        int n = base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 6;
        d_arrondi(bx, PIANO_Y - 1, 10, 18, 2, U.notes[n] == U.piste + 1 ? c : C_NOIRE);
    }
}

static int prereglage_courant(void)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (!memcmp(&PREREGLAGES[i].patch, patch_son(), sizeof(patch_t)))
            return i;
    return -1;
}

// La batterie : les trois fûts en grand (toucher : choisir et entendre),
// le son du fût choisi, et où va la batterie.
static void page_son_batterie(void)
{
    for (int f = 0; f < NB_FUTS; f++)
        dessiner_fut(f, 4 + f * 83, 24, 82, 38);
    for (int k = 0; k < NB_SONS_FUT; k++)
        cellule(F_SON + k, 4 + k * 62, 66, k == 3 ? 62 : 61);
    cellule(F_FUT_MODELE, 4, 98, 61);
    cellule(F_FUT_ECHO, 66, 98, 61);
    cellule(F_LONGUEUR, 128, 98, 61);
    cellule(F_SORTIE, 190, 98, 62);
    cellule(F_CANAL, 4, 130, 61);
    if (zone(cle(W_DECOR, 32), 1))
    {
        d_rect(66, 130, LARGEUR - 66, 30, C_FOND);
        d_texte(72, 133, &POLICE_PETITE, C_LEGENDE, "Notes MIDI : Kick C1,");
        d_texte(72, 145, &POLICE_PETITE, C_LEGENDE, "Caisse D1, Charley F#1");
    }
}

static void page_son(void)
{
    pastilles();
    if (batterie_choisie())
    {
        page_son_batterie();
        return;
    }

    // Préréglage et octave du clavier
    int p = prereglage_courant();
    bouton(B_PRE_PREC, 4, 24, 22, 20, ICONE_GAUCHE, NULL, STYLE_NORMAL);
    if (zone(cle(W_DECOR, 30), sig(p, U.piste)))
    {
        d_rect(27, 24, 128, 20, C_FOND);
        d_arrondi(27, 24, 128, 20, 4, C_PANNEAU);
        d_texte_centre(27, 26, 128, &POLICE_TEXTE, p >= 0 ? C_TEXTE : C_SECOND,
                       p >= 0 ? PREREGLAGES[p].nom : "Modifié");
    }
    bouton(B_PRE_SUIV, 156, 24, 22, 20, ICONE_DROITE, NULL, STYLE_NORMAL);
    bouton(B_OCT_MOINS, 184, 24, 20, 20, ICONE_MOINS, NULL, STYLE_NORMAL);
    char oct[8];
    texte_note(base_clavier(), oct);
    if (zone(cle(W_DECOR, 31), sig_texte(0, oct)))
    {
        d_rect(205, 24, 26, 20, C_FOND);
        d_texte_centre(205, 26, 26, &POLICE_TEXTE, C_SECOND, oct);
    }
    bouton(B_OCT_PLUS, 232, 24, 20, 20, ICONE_PLUS, NULL, STYLE_NORMAL);

    // Groupes de réglages
    for (int g = 0; g < NB_GROUPES; g++)
    {
        int x = 4 + g * 50, y = 47, l = g == NB_GROUPES - 1 ? 48 : 49, h = 17;
        ajouter(W_GROUPE, g, x, y, l, h);
        bool choisi = U.groupe == g, f = focus(W_GROUPE, g);
        if (!zone(cle(W_GROUPE, g), sig(sig(choisi, f), U.piste)))
            continue;
        d_rect(x, y, l, h, C_FOND);
        d_arrondi(x, y, l, h, 4, choisi ? C_CASE_HAUTE : C_PANNEAU);
        if (f)
            d_cadre(x, y, l, h, 4, C_TRAIT_FORT);
        d_texte_centre(x, y + 2, l, &POLICE_PETITE, choisi ? couleur_piste() : C_LEGENDE, NOMS_GROUPES[g]);
    }
    for (int i = 0; i < 8; i++)
        cellule(F_PARAM + U.groupe * 8 + i, 4 + (i % 4) * 62, i < 4 ? 67 : 98, i % 4 == 3 ? 62 : 61);

    piano();
}

// Page Réglages

static void sections(void)
{
    for (int s = 0; s < NB_SECTIONS; s++)
    {
        int x = 4 + s * 62, y = 2, l = s == 3 ? 61 : 60, h = 18;
        ajouter(W_SECTION, s, x, 0, l, 21);
        bool choisi = U.section == s && U.page == PAGE_REGLAGES, f = focus(W_SECTION, s);
        if (!zone(cle(W_SECTION, s), sig(choisi, f)))
            continue;
        d_rect(x, 0, l, 21, C_FOND);
        d_arrondi(x, y, l, h, 5, choisi ? C_CASE_HAUTE : C_PANNEAU);
        if (f)
            d_cadre(x, y, l, h, 5, C_TRAIT_FORT);
        d_texte_centre(x, y + 3, l, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, NOMS_SECTIONS[s]);
    }
}

static void titre(int cle_decor, int x, int y, const char *t)
{
    if (zone(cle(W_DECOR, cle_decor), sig_texte(0, t)))
    {
        d_rect(x, y, LARGEUR - x, 12, C_FOND);
        d_texte(x, y, &POLICE_PETITE, C_LEGENDE, t);
    }
}

static void reglages_lecture(void)
{
    titre(40, 6, 25, "Horloge");
    cellule(F_TEMPO, 4, 37, 61);
    cellule(F_SWING, 66, 37, 61);
    cellule(F_HORLOGE, 128, 37, 61);
    cellule(F_ENVOI, 190, 37, 62);
    titre(41, 6, 71, "Écho et sortie");
    cellule(F_ECHO_T, 4, 83, 61);
    cellule(F_ECHO_R, 66, 83, 61);
    cellule(F_ECHO_N, 128, 83, 61);
    cellule(F_VOLUME, 190, 83, 62);
    // Le casque : stéréo ; le son à gauche et un clic à droite, pour qu'un
    // logiciel se cale sur la DS par une entrée de sa carte son ; ou séparé,
    // le synthé à gauche et la batterie à droite. Les sons :
    // un par piste, ou un seul instrument pour toutes, avec deux fois plus
    // de voix.
    cellule(F_JACK, 4, 121, 61);
    cellule(F_SOLO, 66, 121, 61);
    const char *aide1 = C->sortie_jack == CASQUE_SEPARE ? "G : synthé, D : batterie"
                        : C->sortie_jack == CASQUE_CLIC  ? "G : son, D : clic"
                        : (P->horloge ? "Suit l'horloge du Mac" : "Donne le tempo");
    char aide2[32];
    snprintf(aide2, sizeof(aide2), P->solo ? "%d voix, son d'Accords" : "%d voix, un son par piste",
             P->solo ? NB_VOIX_SOLO : NB_VOIX);
    if (zone(cle(W_DECOR, 42), sig_texte(sig_texte(0, aide1), aide2)))
    {
        d_rect(130, 117, 126, 40, C_FOND);
        d_texte_l(132, 124, 122, &POLICE_PETITE, C_LEGENDE, aide1);
        d_texte_l(132, 137, 122, &POLICE_PETITE, C_LEGENDE, aide2);
    }
}

static void reglages_pistes(void)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        int y = 26 + t * 33;
        if (zone(cle(W_DECOR, 50 + t), sig(t, P->pistes[t].muet)))
        {
            d_rect(0, y, 66, 30, C_FOND);
            d_arrondi(8, y + 12, 7, 7, 3, P->pistes[t].muet ? C_LEGENDE : COUL[t]);
            d_texte(20, y + 8, &POLICE_TEXTE, C_TEXTE, NOMS_PISTES[t]);
        }
        cellule(F_T_CANAL + t, 66, y, 61);
        cellule(F_T_SORTIE + t, 128, y, 61);
        cellule(F_T_MUET + t, 190, y, 62);
    }
}

// Vert : ouverte et synchronisée ; ambre : en cours ; rouge : en défaut.
static couleur_t couleur_session(const rtp_t *r)
{
    switch (r->etat)
    {
        case RTP_ARRET:
            return C_LEGENDE;
        case RTP_CONNECTE:
            return r->t_synchro ? C_VERT : C_AMBRE;
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES:
            return C_AMBRE;
        default:
            return C_ROUGE;
    }
}

static void reglages_midi(void)
{
    const rtp_t *r = reseau_rtp();
    uint32_t ip = reseau_ip();
    char ligne[64], ligne2[64];
    snprintf(ligne, sizeof(ligne), "Wi-Fi  ·  %s", reseau_texte());
    if (ip)
        snprintf(ligne2, sizeof(ligne2), "Adresse de la DS : %lu.%lu.%lu.%lu", (unsigned long)(ip & 255),
                 (unsigned long)((ip >> 8) & 255), (unsigned long)((ip >> 16) & 255), (unsigned long)(ip >> 24));
    else if (reseau_etat() == WIFI_VEILLE)
        strcpy(ligne2, "Déconnecté : rien n'est en MIDI");
    else
        strcpy(ligne2, "Réseau ouvert, WEP, ou réglé en WFC");
    if (zone(cle(W_DECOR, 60), sig_texte(sig_texte(reseau_etat(), ligne), ligne2)))
    {
        d_rect(4, 25, 180, 32, C_FOND);
        d_arrondi(4, 25, 180, 32, 4, C_PANNEAU);
        int e = reseau_etat();
        d_icone(10, 34, ICONE_WIFI, e == WIFI_CONNECTE ? C_VERT : (e == WIFI_ETEINT || e == WIFI_VEILLE ? C_LEGENDE : C_AMBRE));
        d_texte(30, 27, &POLICE_TEXTE, C_TEXTE, ligne);
        d_texte(30, 42, &POLICE_PETITE, C_LEGENDE, ligne2);
    }
    bouton(B_WIFI, 188, 25, 64, 32, -1, "Réseaux", STYLE_NORMAL);

    titre(61, 6, 59, "Session MIDI réseau du Mac");
    cellule(F_IP0, 4, 71, 48);
    cellule(F_IP1, 53, 71, 48);
    cellule(F_IP2, 102, 71, 48);
    cellule(F_IP3, 151, 71, 48);
    cellule(F_PORT, 200, 71, 52);

    bool session = rtp_actif(r);
    bouton(B_SESSION, 4, 105, 166, 24, ICONE_MIDI, session ? "Fermer la session" : "Connecter au Mac",
           session ? STYLE_NORMAL : STYLE_PLEIN);
    // Auto : le Wi-Fi se met en veille quand rien ne se sert du MIDI. Fixe :
    // toujours allumé (pour jouer la DS au clavier du Mac, par exemple).
    bouton(B_WIFI_FIXE, 174, 105, 78, 24, -1, C->wifi_fixe ? "Wi-Fi fixe" : "Wi-Fi auto", STYLE_NORMAL);

    char detail[48];
    rtp_texte_detail(r, C->port, horloge_100us(), detail, sizeof(detail));
    if (reseau_etat() == WIFI_VEILLE && C->automatique)
        snprintf(ligne, sizeof(ligne), "Session : en veille, reprend avec le MIDI");
    else
        snprintf(ligne, sizeof(ligne), "Session : %s", detail);
    // Les paquets : ce qui part, ce qui arrive, ce qui est refusé.
    paquets_t pq;
    reseau_paquets(&pq);
    if (r->etat == RTP_ARRET && !pq.envoyes)
        strcpy(ligne2, "Mac : Configuration audio et MIDI › Réseau");
    else if (pq.echecs || pq.rejetes)
        snprintf(ligne2, sizeof(ligne2), "Envoyés %lu · reçus %lu · refusés %lu (%d) · file %lu", (unsigned long)pq.envoyes,
                 (unsigned long)pq.recus, (unsigned long)(pq.echecs + pq.rejetes), pq.erreur, (unsigned long)pq.file);
    else
        snprintf(ligne2, sizeof(ligne2), "Envoyés %lu · reçus %lu · trames %lu · file %lu", (unsigned long)pq.envoyes,
                 (unsigned long)pq.recus, (unsigned long)pq.emis, (unsigned long)pq.file);
    if (zone(cle(W_DECOR, 62), sig_texte(sig_texte(r->etat, ligne), ligne2)))
    {
        d_rect(0, 132, LARGEUR, 28, C_FOND);
        d_arrondi(8, 137, 6, 6, 3, couleur_session(r));
        d_texte(20, 133, &POLICE_PETITE, C_SECOND, ligne);
        d_texte_l(20, 145, 232, &POLICE_PETITE, C_LEGENDE, ligne2);
    }
}

#define LIGNES_LISTE 5

static void rafraichir_liste(void)
{
    U.nb_liste = stockage_lister(liste_projets, PROJETS_MAX);
    U.liste_valide = true;
    if (U.liste_haut > U.nb_liste - LIGNES_LISTE)
        U.liste_haut = U.nb_liste - LIGNES_LISTE;
    if (U.liste_haut < 0)
        U.liste_haut = 0;
}

static const fiche_projet_t *fiche_choisie(void)
{
    for (int i = 0; i < U.nb_liste; i++)
        if (liste_projets[i].numero == U.choix)
            return &liste_projets[i];
    return NULL;
}

static void reglages_projet(void)
{
    if (!U.liste_valide)
        rafraichir_liste();

    // Le projet en cours
    bool enregistre = C->projet != 0;
    char entete[48];
    if (!stockage_pret())
        strcpy(entete, "Pas de carte : rien ne s'enregistre");
    else
        snprintf(entete, sizeof(entete), "En cours  ·  %d projet%s sur la carte", U.nb_liste,
                 U.nb_liste > 1 ? "s" : "");
    if (zone(cle(W_DECOR, 70), sig_texte(sig_texte(sig(enregistre, stockage_pret()), P->nom), entete)))
    {
        d_rect(0, 22, 186, 26, C_FOND);
        d_texte(6, 23, &POLICE_PETITE, C_LEGENDE, entete);
        int w = d_texte(6, 33, &POLICE_FORTE, C_TEXTE, P->nom);
        if (!enregistre)
            d_texte(12 + w, 35, &POLICE_PETITE, C_LEGENDE, "pas encore enregistré");
    }
    bouton(B_RENOMMER, 188, 26, 64, 20, -1, "Renommer", STYLE_NORMAL);

    // La liste, triée par nom
    for (int r = 0; r < LIGNES_LISTE; r++)
    {
        int i = U.liste_haut + r, y = 50 + r * 15;
        const fiche_projet_t *f = i < U.nb_liste ? &liste_projets[i] : NULL;
        uint32_t sg = sig(sig(i, U.nb_liste), U.liste_haut);
        if (f)
        {
            ajouter(W_PROJET, r, 4, y, 222, 14);
            sg = sig(sig(sig(sig_texte(sg, f->nom), f->numero == U.choix), f->numero == C->projet),
                     focus(W_PROJET, r));
        }
        if (!zone(cle(W_PROJET, r), sg))
            continue;
        d_rect(4, y, 222, 14, C_FOND);
        if (!f)
        {
            if (r == 0)
                d_texte(10, y, &POLICE_PETITE, C_LEGENDE,
                        stockage_pret() ? "Aucun projet enregistré" : "Pas de carte");
            continue;
        }
        bool choisi = f->numero == U.choix, fo = focus(W_PROJET, r);
        d_arrondi(4, y, 222, 14, 3, choisi ? C_CASE_HAUTE : (r % 2 ? C_PANNEAU : C_CASE));
        if (fo)
            d_cadre(4, y, 222, 14, 3, C_TEXTE);
        d_texte_l(10, y, 150, &POLICE_TEXTE, C_TEXTE, f->nom);
        if (f->numero == C->projet)
        {
            d_arrondi(170, y + 5, 5, 5, 2, C_AMBRE);
            d_texte(178, y + 1, &POLICE_PETITE, C_AMBRE, "en cours");
        }
    }
    bouton(B_LISTE_HAUT, 230, 50, 22, 36, ICONE_HAUT, NULL, STYLE_NORMAL);
    bouton(B_LISTE_BAS, 230, 88, 22, 36, ICONE_BAS, NULL, STYLE_NORMAL);
    bouton(B_ENREGISTRER, 4, 127, 81, 16, -1, "Enregistrer", STYLE_PLEIN);
    bouton(B_ENREG_SOUS, 87, 127, 82, 16, -1, "Copie…", STYLE_NORMAL);
    bouton(B_CHARGER, 171, 127, 81, 16, -1, "Ouvrir", STYLE_NORMAL);
    bouton(B_SUPPR_PROJET, 4, 145, 81, 16, -1, "Supprimer", STYLE_NORMAL);
    bouton(B_NOUVEAU, 87, 145, 82, 16, -1, "Nouveau", STYLE_NORMAL);
    bouton(B_DEMO, 171, 145, 81, 16, -1, "Démo", STYLE_NORMAL);
}

// Page Clavier : nommer un projet

typedef struct
{
    const char *t;      // ce que la touche écrit, ou son rôle
    uint8_t u;          // largeur, en touches
} touche_t;

#define T_MAJ "\x01"
#define T_EFF "\x02"
#define T_COUCHE "\x03"

static const touche_t TOUCHES[2][4][10] =
{
    {
        { { "a", 1 }, { "z", 1 }, { "e", 1 }, { "r", 1 }, { "t", 1 }, { "y", 1 }, { "u", 1 }, { "i", 1 }, { "o", 1 }, { "p", 1 } },
        { { "q", 1 }, { "s", 1 }, { "d", 1 }, { "f", 1 }, { "g", 1 }, { "h", 1 }, { "j", 1 }, { "k", 1 }, { "l", 1 }, { "m", 1 } },
        { { T_MAJ, 1 }, { "w", 1 }, { "x", 1 }, { "c", 1 }, { "v", 1 }, { "b", 1 }, { "n", 1 }, { "é", 1 }, { "è", 1 }, { T_EFF, 1 } },
        { { T_COUCHE, 2 }, { "à", 1 }, { "ç", 1 }, { " ", 4 }, { "-", 1 }, { "'", 1 }, { NULL, 0 } },
    },
    {
        { { "1", 1 }, { "2", 1 }, { "3", 1 }, { "4", 1 }, { "5", 1 }, { "6", 1 }, { "7", 1 }, { "8", 1 }, { "9", 1 }, { "0", 1 } },
        { { "ê", 1 }, { "ô", 1 }, { "î", 1 }, { "û", 1 }, { "ù", 1 }, { "ë", 1 }, { "ï", 1 }, { "ü", 1 }, { "(", 1 }, { ")", 1 } },
        { { T_MAJ, 1 }, { "#", 1 }, { "&", 1 }, { "+", 1 }, { "=", 1 }, { "!", 1 }, { "?", 1 }, { ",", 1 }, { ".", 1 }, { T_EFF, 1 } },
        { { T_COUCHE, 2 }, { "/", 1 }, { ":", 1 }, { " ", 4 }, { "_", 1 }, { "@", 1 }, { NULL, 0 } },
    },
};

#define CLAVIER_Y 60
#define TOUCHE_L 25
#define TOUCHE_H 23

// La majuscule d'un caractère du clavier (UTF-8), s'il en a une.
static void majuscule(const char *c, char *d)
{
    static const char *const PAIRES[][2] =
    {
        { "é", "É" }, { "è", "È" }, { "ê", "Ê" }, { "à", "À" }, { "ç", "Ç" }, { "ô", "Ô" }, { "î", "Î" },
        { "û", "Û" }, { "ù", "Ù" }, { "ë", "Ë" }, { "ï", "Ï" }, { "ü", "Ü" },
    };
    if (c[0] >= 'a' && c[0] <= 'z' && !c[1])
    {
        d[0] = (char)(c[0] - 'a' + 'A');
        d[1] = 0;
        return;
    }
    for (unsigned i = 0; i < sizeof(PAIRES) / sizeof(PAIRES[0]); i++)
    {
        if (!strcmp(c, PAIRES[i][0]))
        {
            strcpy(d, PAIRES[i][1]);
            return;
        }
    }
    strcpy(d, c);
}

static void taper(const char *t)
{
    if (!strcmp(t, T_MAJ))
    {
        U.maj = !U.maj;
        return;
    }
    if (!strcmp(t, T_COUCHE))
    {
        U.chiffres = !U.chiffres;
        return;
    }
    size_t n = strlen(U.nom_edite);
    if (!strcmp(t, T_EFF))
    {
        // Ôter le dernier caractère entier (UTF-8)
        while (n > 0 && ((unsigned char)U.nom_edite[n - 1] & 0xC0) == 0x80)
            n--;
        if (n > 0)
            n--;
        U.nom_edite[n] = 0;
        return;
    }
    char c[8];
    if (U.maj || n == 0)
        majuscule(t, c);
    else
        strcpy(c, t);
    if (n + strlen(c) > NOM_MAX - 1)
    {
        ui_message("Le nom est complet");
        return;
    }
    strcat(U.nom_edite, c);
    U.maj = false;
}

static void ouvrir_clavier(int but)
{
    U.clavier_but = but;
    strcpy(U.nom_edite, P->nom);
    U.maj = false;
    U.chiffres = false;
    changer_page(PAGE_CLAVIER);
}

static void page_clavier(void)
{
    bouton(B_CLAVIER_ANNULER, 4, 2, 60, 18, -1, "Annuler", STYLE_DISCRET);
    if (zone(cle(W_DECOR, 90), sig(U.clavier_but, 0)))
    {
        d_rect(66, 0, 120, 22, C_FOND);
        d_texte_centre(66, 4, 120, &POLICE_FORTE, C_TEXTE,
                       U.clavier_but == B_RENOMMER ? "Renommer" : "Nouvelle copie");
    }
    bouton(B_CLAVIER_OK, 188, 2, 64, 18, -1, "Valider", STYLE_PLEIN);

    // Le nom, avec son curseur
    if (zone(cle(W_DECOR, 91), sig_texte(0, U.nom_edite)))
    {
        d_rect(0, 24, LARGEUR, 32, C_FOND);
        d_arrondi(4, 26, 248, 28, 5, C_PANNEAU);
        d_cadre(4, 26, 248, 28, 5, C_TRAIT_FORT);
        int w = d_texte(12, 31, &POLICE_TITRE, C_TEXTE, U.nom_edite);
        d_rect(13 + w, 31, 2, 19, C_AMBRE);
        char reste[16];
        snprintf(reste, sizeof(reste), "%d", (int)(NOM_MAX - 1 - strlen(U.nom_edite)));
        d_texte_droite(246, 40, &POLICE_PETITE, C_LEGENDE, reste);
    }

    int couche = U.chiffres ? 1 : 0;
    for (int r = 0; r < 4; r++)
    {
        int col = 0;
        for (int k = 0; k < 10 && TOUCHES[couche][r][k].t; k++)
        {
            const touche_t *t = &TOUCHES[couche][r][k];
            int x = 3 + col * TOUCHE_L, y = CLAVIER_Y + r * (TOUCHE_H + 2), l = t->u * TOUCHE_L - 2;
            int id = r * 10 + k;
            col += t->u;
            ajouter(W_TOUCHE, id, x, y, l, TOUCHE_H);
            bool f = focus(W_TOUCHE, id);
            bool speciale = t->t[0] > 0 && t->t[0] < 4;
            bool allumee = (!strcmp(t->t, T_MAJ) && U.maj) || (!strcmp(t->t, T_COUCHE) && U.chiffres);
            char aff[8];
            if (!speciale && (U.maj || !U.nom_edite[0]))
                majuscule(t->t, aff);
            else
                strcpy(aff, t->t);
            if (!zone(cle(W_TOUCHE, id), sig_texte(sig(sig(sig(id, f), allumee), couche), aff)))
                continue;
            d_rect(x, y, l, TOUCHE_H, C_FOND);
            couleur_t fond = allumee ? melange(C_CASE, C_AMBRE, 5) : (speciale ? C_PANNEAU : C_CASE);
            d_arrondi(x, y, l, TOUCHE_H, 4, f ? C_CASE_HAUTE : fond);
            if (f)
                d_cadre(x, y, l, TOUCHE_H, 4, C_TEXTE);
            couleur_t encre = allumee ? C_AMBRE : C_TEXTE;
            if (!strcmp(t->t, T_EFF))
                d_icone(x + (l - 14) / 2, y + 4, ICONE_EFFACER, encre);
            else if (!strcmp(t->t, T_MAJ))
                d_icone(x + (l - 14) / 2, y + 4, ICONE_HAUT, encre);
            else if (!strcmp(t->t, T_COUCHE))
                d_texte_centre(x, y + 4, l, &POLICE_PETITE, encre, U.chiffres ? "abc" : "123 éô");
            else if (!strcmp(t->t, " "))
                d_texte_centre(x, y + 4, l, &POLICE_PETITE, C_LEGENDE, "espace");
            else
                d_texte_centre(x, y + 3, l, &POLICE_TEXTE, encre, aff);
        }
    }
}

static void page_reglages(void)
{
    sections();
    switch (U.section)
    {
        case SECTION_LECTURE: reglages_lecture(); break;
        case SECTION_PISTES: reglages_pistes(); break;
        case SECTION_MIDI: reglages_midi(); break;
        default: reglages_projet(); break;
    }
}

// Page Wi-Fi

static void page_wifi(void)
{
    bouton(B_RETOUR, 4, 2, 26, 18, ICONE_GAUCHE, NULL, STYLE_DISCRET);
    if (zone(cle(W_DECOR, 80), sig_texte(reseau_etat(), reseau_texte())))
    {
        d_rect(32, 0, 116, CONTENU_Y, C_FOND);
        d_texte(34, 3, &POLICE_FORTE, C_TEXTE, "Wi-Fi");
        d_texte_l(74, 5, 72, &POLICE_PETITE, C_LEGENDE, reseau_texte());
    }
    bouton(B_COUPER, 150, 2, 48, 18, -1, "Couper", STYLE_DISCRET);
    bouton(B_CHERCHER, 200, 2, 53, 18, -1, "Chercher", STYLE_NORMAL);
    bouton(B_WFC, 4, 24, 248, 22, -1, "Réglages Wi-Fi de la console (WFC)", STYLE_NORMAL);

    if (reseau_etat() == WIFI_RECHERCHE)
        U.nb_aps = reseau_liste(U.aps, 4);
    for (int i = 0; i < 4; i++)
    {
        int y = 50 + i * 27;
        uint32_t sg = 0;
        if (i < U.nb_aps)
        {
            sg = sig_texte(sig(sig(sig(U.aps[i].force / 20, U.aps[i].securite), U.aps[i].wfc),
                               focus(W_AP, i)), U.aps[i].ssid);
            ajouter(W_AP, i, 4, y, 248, 26);
        }
        else
        {
            sg = sig(i, reseau_etat());
        }
        if (!zone(cle(W_AP, i), sg))
            continue;
        d_rect(4, y, 248, 26, C_FOND);
        if (i >= U.nb_aps)
        {
            if (i == 0)
                d_texte(10, y + 6, &POLICE_PETITE, C_LEGENDE,
                        reseau_etat() == WIFI_RECHERCHE ? "Recherche des réseaux…" : "Aucun réseau");
            continue;
        }
        const point_acces_t *ap = &U.aps[i];
        bool possible = ap->wfc || ap->securite == 0;
        bool f = focus(W_AP, i);
        d_arrondi(4, y, 248, 26, 4, f ? C_CASE_HAUTE : C_PANNEAU);
        if (f)
            d_cadre(4, y, 248, 26, 4, C_TEXTE);
        // Force : quatre barres
        for (int b = 0; b < 4; b++)
            d_rect(12 + b * 4, y + 16 - b * 3, 3, 4 + b * 3, ap->force > b * 25 ? C_TEXTE : C_TRAIT_FORT);
        d_texte_l(34, y + 1, 150, &POLICE_TEXTE, possible ? C_TEXTE : C_LEGENDE, ap->ssid);
        static const char *const SECU[4] = { "Ouvert", "WEP", "WPA", "WPA2" };
        d_textef(34, y + 13, &POLICE_PETITE, C_LEGENDE, "%s%s", SECU[ap->securite & 3],
                 ap->wfc ? " · réglé en WFC" : (possible ? "" : " · mot de passe : régler en WFC"));
    }
}

// Écran du haut : l'en-tête (transport, état), un panneau qui suit la page du
// bas, et la sortie (niveaux, voix).

#define SORTIE_Y 151

static void haut_entete(void)
{
    bool joue = seq_joue();
    int tempo = seq_tempo_x10();
    uint32_t t = seq_impulsion();
    const rtp_t *r = reseau_rtp();
    int cpu = charge_totale();
    uint32_t mesure = t / (PPQN * 4) + 1, temps = (t / PPQN) % 4 + 1, pas = (t / TICKS_PAS) % 4 + 1;
    uint32_t sg = sig(sig(sig(sig(sig(sig(joue, tempo), P->horloge), reseau_etat()), r->etat), cpu),
                      joue ? (mesure << 8 | temps << 4 | pas) : 0);
    sg = sig(sig(sg, seq_horloge_recue()), audio_decrochage_recent());
    bool message = U.message_images > 0;
    sg = sig_texte(sig(sg, message), message ? U.message : "");
    if (!zone(cle(W_DECOR, 100), sg))
        return;
    d_rect(0, 0, LARGEUR, 21, C_PANNEAU);
    d_rect(0, 21, LARGEUR, 1, C_TRAIT);
    if (message)
    {
        // Un message (une confirmation, un résultat) prend l'en-tête : il ne
        // cache rien de l'écran tactile.
        d_rect(0, 0, LARGEUR, 21, melange(C_PANNEAU, C_AMBRE, 3));
        d_arrondi(6, 7, 6, 6, 3, C_AMBRE);
        d_texte_l(18, 3, 234, &POLICE_TEXTE, C_TEXTE, U.message);
        return;
    }
    d_icone(6, 4, joue ? ICONE_LECTURE : ICONE_ARRET, joue ? C_VERT : C_LEGENDE);
    int w = d_textef(24, 1, &POLICE_TITRE, C_TEXTE, "%d,%d", tempo / 10, tempo % 10);
    d_texte(27 + w, 7, &POLICE_PETITE, C_LEGENDE, "BPM");
    int x = 50 + w;
    d_arrondi(x, 5, 24, 12, 3, P->horloge ? melange(C_CASE, C_BLEU, 5) : C_CASE);
    d_texte_centre(x, 6, 24, &POLICE_PETITE, P->horloge ? C_BLEU : C_SECOND, P->horloge ? "EXT" : "INT");
    if (joue)
        d_textef(x + 32, 4, &POLICE_FORTE, C_TEXTE, "%lu.%lu.%lu", (unsigned long)mesure, (unsigned long)temps,
                 (unsigned long)pas);
    else if (P->horloge)
        d_texte(x + 32, 6, &POLICE_PETITE, seq_horloge_recue() ? C_BLEU : C_LEGENDE,
                seq_horloge_recue() ? "Horloge reçue" : "Attend le Mac");
    // État : Wi-Fi, MIDI, processeur (rouge s'il manque de marge ou que le
    // son a décroché depuis le démarrage)
    int e = reseau_etat();
    d_icone(170, 4, ICONE_WIFI, e == WIFI_CONNECTE ? C_VERT : (e == WIFI_ETEINT || e == WIFI_VEILLE ? C_TRAIT_FORT : C_AMBRE));
    d_icone(187, 4, ICONE_MIDI, r->etat == RTP_CONNECTE ? C_VERT : (r->etat == RTP_ARRET ? C_TRAIT_FORT : C_ROUGE));
    char c[16];
    snprintf(c, sizeof(c), "%d %%", cpu);
    int lc = d_largeur(&POLICE_PETITE, c);
    d_texte(250 - lc - d_largeur(&POLICE_PETITE, "CPU "), 6, &POLICE_PETITE, C_LEGENDE, "CPU");
    d_texte_droite(250, 6, &POLICE_PETITE, cpu > 85 || audio_decrochage_recent() ? C_ROUGE : C_SECOND, c);
}

static void degre_de(const accord_t *a, char *deg)
{
    deg[0] = 0;
    bool sept = QUALITES[a->qualite].n > 3;
    for (int d = 0; d < 7; d++)
    {
        accord_t x = *a;
        accord_degre(P->tonique, P->mode, d, sept, &x);
        if (x.fond == a->fond && x.qualite == a->qualite)
        {
            texte_degre(P->mode, d, sept, deg);
            return;
        }
    }
}

// La progression en frise : chaque accord aussi large que sa durée, la tête
// de lecture par double croche.
static void frise(uint32_t cle_zone, int y0, int H)
{
    const int x0 = 4, L = 248;
    int total = 0;
    for (int i = 0; i < P->nb_accords; i++)
        total += P->accords[i].duree;
    if (total <= 0)
        return;
    bool joue = seq_joue();
    int courant = seq_accord();
    uint32_t tick = seq_impulsion() % (uint32_t)(total * PPQN);
    tick -= tick % TICKS_PAS;
    int tete = joue ? x0 + (int)(tick * L / (total * PPQN)) : -1;
    uint32_t sg = sig(sig(sig(sig(total, courant), tete), joue), H);
    for (int i = 0; i < P->nb_accords; i++)
    {
        const accord_t *a = &P->accords[i];
        sg = sig(sig(sig(sig(sg, a->fond), a->qualite), a->duree), a->renv);
    }
    sg = sig(sig(sig(sg, P->tonique), P->mode), U.page == PAGE_ACCORDS ? U.accord : -1);
    if (!zone(cle_zone, sg))
        return;
    d_rect(0, y0 - 2, LARGEUR, H + 4, C_FOND);
    int acc = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        const accord_t *a = &P->accords[i];
        int xa = x0 + acc * L / total;
        acc += a->duree;
        int xb = x0 + acc * L / total;
        bool c = i == courant && joue;
        bool choisi = U.page == PAGE_ACCORDS && i == U.accord;
        d_arrondi(xa, y0, xb - xa - 2, H, 4, c ? C_AMBRE : melange(C_CASE, C_AMBRE, choisi ? 6 : 3));
        // Le nom entier s'il tient, son degré aussi s'il reste de la place ;
        // sinon en petit, puis la fondamentale seule, au milieu de la case :
        // jamais un nom coupé.
        char nom[24], deg[12];
        snprintf(nom, sizeof(nom), "%s%s", NOMS_NOTES[a->fond % 12], QUALITES[a->qualite].nom);
        degre_de(a, deg);
        int boite = xb - xa - 2, place = boite - 5, x = xa + 4;
        const police_t *pol = &POLICE_TEXTE;
        if (d_largeur(pol, nom) > place)
            pol = &POLICE_PETITE;
        if (d_largeur(pol, nom) > place)
        {
            snprintf(nom, sizeof(nom), "%s", NOMS_NOTES[a->fond % 12]);
            deg[0] = 0;
            place = boite - 1;
            pol = &POLICE_TEXTE;
            if (d_largeur(pol, nom) > place)
                pol = &POLICE_PETITE;
            if (d_largeur(pol, nom) > place)
                nom[0] = 0;
            x = xa + (boite - d_largeur(pol, nom)) / 2;
        }
        d_clip(xa, y0, boite - 1, H);
        int w = d_texte(x, y0 + (H - (pol == &POLICE_TEXTE ? 15 : 11)) / 2, pol, c ? C_FOND : C_AMBRE, nom);
        if (deg[0] && w + 4 + d_largeur(&POLICE_PETITE, deg) <= place)
            d_texte(x + w + 4, y0 + (H - 11) / 2, &POLICE_PETITE, c ? C_FOND : C_SECOND, deg);
        d_clip_tout();
    }
    if (tete >= 0)
        d_rect(tete, y0 - 2, 2, H + 4, C_TEXTE);
}

static void titre_piste(int y, const char *droite)
{
    bool muet = *muet_de(U.piste);
    couleur_t c = COUL[U.piste];
    d_arrondi(6, y + 5, 7, 7, 3, muet ? C_LEGENDE : c);
    const char *nom = U.page == PAGE_SON && P->solo && !batterie_choisie() ? "Instrument" : NOMS_PISTES[U.piste];
    int w = d_texte(17, y, &POLICE_FORTE, C_TEXTE, nom);
    if (muet)
        d_texte(23 + w, y + 2, &POLICE_PETITE, C_ROUGE, "coupée");
    if (droite)
        d_texte_droite(250, y + 2, &POLICE_PETITE, C_SECOND, droite);
}

// Page Pas, la batterie : ses trois rangées de pas, le fût et le pas choisis,
// la tête de lecture.
static void haut_batterie(void)
{
    const batterie_t *b = &P->batterie;
    couleur_t c = COUL[PISTE_BATTERIE];
    int courant = seq_pas(PISTE_BATTERIE);
    uint32_t sg = sig(sig(sig(sig(sig(U.fut, U.pas), courant), b->longueur), b->muet), batterie_sonne());
    sg = sig(sg, b->muets);
    for (int f = 0; f < NB_FUTS; f++)
    {
        sg = sig(sig(sg, synthe_frappe_en_cours(f)), b->modele[f]);
        for (int i = 0; i < NB_PAS; i++)
            sg = sig(sig(sig(sg, b->pas[f][i].on), b->pas[f][i].vel), b->pas[f][i].prob);
    }
    if (zone(cle(W_DECOR, 122), sg))
    {
        d_rect(0, 22, LARGEUR, 102, C_FOND);
        char droite[40];
        snprintf(droite, sizeof(droite), "%s %s · pas %d", NOMS_FUTS[U.fut], NOMS_MODELES[U.fut][b->modele[U.fut]],
                 U.pas + 1);
        titre_piste(25, droite);

        const int x0 = 58, cw = 12, y0 = 46, rh = 22;
        d_arrondi(x0 - 2, y0 - 2, NB_PAS * cw + 4, NB_FUTS * rh + 2, 4, C_PANNEAU);
        if (U.pas < b->longueur)
            d_rect(x0 + U.pas * cw, y0, cw, NB_FUTS * rh - 2, C_CASE);
        for (int k = 1; k < 4; k++)
            d_rect(x0 + k * 4 * cw, y0, 1, NB_FUTS * rh - 2, C_TRAIT);
        for (int f = 0; f < NB_FUTS; f++)
        {
            int y = y0 + f * rh;
            bool choisi = f == U.fut, coupe = (b->muets >> f) & 1;
            d_arrondi(6, y + 7, 5, 5, 2,
                      synthe_frappe_en_cours(f) && !coupe ? C_TEXTE : (choisi && !coupe ? c : C_TRAIT_FORT));
            int w = d_texte(15, y + 3, &POLICE_PETITE, coupe ? C_TRAIT_FORT : (choisi ? C_TEXTE : C_LEGENDE),
                            NOMS_FUTS[f]);
            if (coupe)
                d_rect(15, y + 10, w, 1, C_ROUGE);
            for (int i = 0; i < NB_PAS; i++)
            {
                const pas_t *s = &b->pas[f][i];
                int x = x0 + i * cw + 1;
                if (i >= b->longueur)
                    continue;
                if (!s->on)
                {
                    d_rect(x + 4, y + 9, 2, 2, C_TRAIT_FORT);
                    continue;
                }
                // Plus clair quand plus fort ; une chance sous 100 % : moins haut.
                couleur_t k = b->muet || coupe ? C_TRAIT_FORT : melange(C_CASE, c, 7 + s->vel * 8 / 127);
                int hp = s->prob < 100 ? 10 : 18;
                d_arrondi(x, y + 1 + (18 - hp) / 2, cw - 2, hp, 2, k);
            }
        }
        if (b->longueur < NB_PAS)
            d_rect(x0 + b->longueur * cw, y0, (NB_PAS - b->longueur) * cw, NB_FUTS * rh - 2, C_FOND);
        if (courant >= 0)
            d_rect(x0 + courant * cw, y0, 2, NB_FUTS * rh - 2, C_TEXTE);
    }
    frise(cle(W_DECOR, 121), 126, 20);
}

// Page Pas : ce que la piste joue vraiment sur l'accord en cours.
static void haut_piste(void)
{
    if (batterie_choisie())
    {
        haut_batterie();
        return;
    }
    const piste_t *pi = piste();
    int t = U.piste;
    const accord_t *a = &P->accords[seq_accord()];
    couleur_t c = COUL[t];
    int courant = seq_pas(t);
    uint8_t notes[NB_PAS][NOTES_ACCORD_MAX];
    int nb[NB_PAS];
    int bas = 127, haut = 0, rangs[NB_PAS];
    seq_rangs_arpege(t, rangs);
    uint32_t sg = sig(sig(sig(sig(t, courant), U.pas), pi->longueur), pi->muet);
    sg = sig(sig(sig(sig(sig(sg, a->fond), a->qualite), a->renv), a->voicing), (uint32_t)a->octave);
    for (int i = 0; i < NB_PAS; i++)
    {
        const pas_t *s = &pi->pas[i];
        nb[i] = 0;
        if (i < pi->longueur && s->on)
            nb[i] = seq_notes_du_pas(t, i, a, rangs[i], notes[i]);
        for (int j = 0; j < nb[i]; j++)
        {
            if (notes[i][j] < bas)
                bas = notes[i][j];
            if (notes[i][j] > haut)
                haut = notes[i][j];
            sg = sig(sg, notes[i][j]);
        }
        sg = sig(sig(sig(sg, s->on), s->vel), s->duree);
    }
    if (!zone(cle(W_DECOR, 120), sg))
        goto frise_bas;
    {
        if (haut < bas)
        {
            bas = 60;
            haut = 71;
        }
        while (haut - bas < 11)
        {
            if (bas > 0)
                bas--;
            if (haut - bas < 11 && haut < 127)
                haut++;
        }

        d_rect(0, 22, LARGEUR, 102, C_FOND);
        char nom[24], droite[16];
        accord_nom(a, nom);
        snprintf(droite, sizeof(droite), "Pas %d", U.pas + 1);
        titre_piste(25, droite);
        int w = d_largeur(&POLICE_FORTE, NOMS_PISTES[t]);
        if (!pi->muet)
        {
            d_texte(23 + w, 27, &POLICE_PETITE, C_LEGENDE, "sur");
            d_texte(40 + w, 27, &POLICE_PETITE, C_AMBRE, nom);
        }

        // Le piano-roll : 16 colonnes de 14 pixels, une rangée par demi-ton
        // (de 1 à 6 pixels ; au-delà de 74 demi-tons, mis à l'échelle).
        const int x0 = 30, cw = 14, y0 = 44, H = 74;
        int r = haut - bas + 1;
        int hp = H / r;
        if (hp > 6)
            hp = 6;
        int total = hp >= 1 ? r * hp : H;
        int yb = y0 + (H - total) / 2;
        // La rangée d'une note, et sa hauteur
        #define RANG_Y(n) (yb + (hp >= 1 ? (haut - (n)) * hp : (haut - (n)) * H / r))
        int hn = hp > 2 ? hp - 1 : (hp >= 1 ? hp : 1);
        d_arrondi(x0 - 2, y0 - 2, NB_PAS * cw + 4, H + 4, 4, C_PANNEAU);
        d_clip(x0 - 2, y0 - 2, NB_PAS * cw + 4, H + 4);
        if (U.pas < pi->longueur)
            d_rect(x0 + U.pas * cw, y0, cw, H, C_CASE);
        for (int b = 1; b < 4; b++)
            d_rect(x0 + b * 4 * cw, y0, 1, H, C_TRAIT);
        // Une étiquette par octave, ou une sur deux si elles sont serrées
        int px_octave = hp >= 1 ? 12 * hp : 12 * H / r;
        int pas_octave = px_octave < 10 ? 24 : 12;
        for (int n = bas; n <= haut; n++)
        {
            if (n % 12 != 0)
                continue;
            int y = RANG_Y(n) + hn - 1;
            d_rect(x0, y, NB_PAS * cw, 1, C_TRAIT);
            if (n % pas_octave == 0)
            {
                char e[8];
                texte_note(n, e);
                d_clip(0, y0 - 2, x0 - 2, H + 4);
                d_texte_droite(x0 - 4, y - 7, &POLICE_PETITE, C_LEGENDE, e);
                d_clip(x0 - 2, y0 - 2, NB_PAS * cw + 4, H + 4);
            }
        }
        for (int i = 0; i < NB_PAS; i++)
        {
            const pas_t *s = &pi->pas[i];
            int d = s->duree < pi->longueur - i ? s->duree : pi->longueur - i;
            for (int j = 0; j < nb[i]; j++)
            {
                int y = RANG_Y(notes[i][j]);
                d_rect(x0 + i * cw + 1, y, d * cw - 2, hn,
                       pi->muet ? C_TRAIT_FORT : melange(C_CASE, c, 7 + s->vel * 8 / 127));
            }
        }
        if (pi->longueur < NB_PAS)
            d_rect(x0 + pi->longueur * cw, y0, (NB_PAS - pi->longueur) * cw, H, C_FOND);
        if (courant >= 0)
            d_rect(x0 + courant * cw, y0, 2, H, C_TEXTE);
        d_clip_tout();
        #undef RANG_Y
    }
frise_bas:
    frise(cle(W_DECOR, 121), 126, 20);
}

// Page Accords : l'accord choisi en détail, et les suites courantes.
static const int8_t SUITES[7][4] =
{
    { 3, 4, 5, 1 },     // I    → IV, V, vi, ii
    { 4, 6, 0, 3 },     // ii   → V, vii, I, IV
    { 5, 3, 1, 0 },     // iii  → vi, IV, ii, I
    { 4, 0, 1, 5 },     // IV   → V, I, ii, vi
    { 0, 5, 3, 2 },     // V    → I, vi, IV, iii
    { 3, 1, 4, 0 },     // vi   → IV, ii, V, I
    { 0, 2, 5, 4 },     // vii  → I, iii, vi, V
};

static const char *const INTERVALLES[12] =
{
    "R", "b9", "9", "3m", "3", "4", "b5", "5", "#5", "6", "7", "7M"
};

static void haut_accords(void)
{
    const accord_t *a = accord_choisi();
    uint8_t notes[NOTES_ACCORD_MAX];
    int n = accord_notes(a, notes);
    uint32_t sg = sig(sig(sig(sig(sig(sig(U.accord, a->fond), a->qualite), a->renv), a->voicing), a->octave), a->duree);
    sg = sig(sig(sig(sig(sg, P->nb_accords), P->tonique), P->mode), P->septiemes);
    if (zone(cle(W_DECOR, 130), sg))
    {
        d_rect(0, 22, LARGEUR, 104, C_FOND);
        char nom[24], deg[12];
        accord_nom(a, nom);
        degre_de(a, deg);
        int w = d_texte(6, 22, &POLICE_GRANDE, C_AMBRE, nom);
        if (deg[0])
            d_texte(14 + w, 33, &POLICE_TITRE, C_LEGENDE, deg);
        d_textef(250 - d_largeur(&POLICE_PETITE, "Accord 00 / 00"), 27, &POLICE_PETITE, C_LEGENDE,
                 "Accord %d / %d", U.accord + 1, P->nb_accords);
        char d[16];
        snprintf(d, sizeof(d), "%d temps", a->duree);
        d_texte_droite(250, 39, &POLICE_PETITE, C_SECOND, d);

        // Les intervalles, de la basse à l'aigu
        int x = 7;
        for (int i = 0; i < n; i++)
        {
            int iv = ((notes[i] - a->fond) % 12 + 12) % 12;
            x += d_texte(x, 56, &POLICE_TEXTE, iv == 0 ? C_AMBRE : C_SECOND, INTERVALLES[iv]) + 10;
        }

        // Le voicing sur trois octaves
        int base = (notes[0] / 12) * 12;
        const int kw = 11, x0 = 12, y0 = 74, h = 34;
        int k = 0;
        for (int m = base; m < base + 36; m++)
        {
            if (noire(m))
                continue;
            bool dans = false, racine = false;
            for (int i = 0; i < n; i++)
                if (notes[i] == m)
                    dans = true, racine = m % 12 == a->fond;
            d_arrondi(x0 + k * kw, y0, kw - 1, h, 2,
                      racine ? C_AMBRE : (dans ? melange(C_TOUCHE, C_AMBRE, 9) : C_TOUCHE));
            k++;
        }
        k = 0;
        for (int m = base; m < base + 36; m++)
        {
            if (!noire(m))
            {
                k++;
                continue;
            }
            bool dans = false, racine = false;
            for (int i = 0; i < n; i++)
                if (notes[i] == m)
                    dans = true, racine = m % 12 == a->fond;
            d_arrondi(x0 + k * kw - 4, y0, 7, 21, 2, racine ? C_AMBRE : (dans ? melange(C_NOIRE, C_AMBRE, 10) : C_NOIRE));
        }

        // Les suites courantes, d'après le degré de l'accord dans la tonalité
        int degre = -1;
        for (int dd = 0; dd < 7; dd++)
        {
            accord_t x_a = *a;
            accord_degre(P->tonique, P->mode, dd, false, &x_a);
            if (x_a.fond == a->fond)
                degre = dd;
        }
        static const int8_t PAR_DEFAUT[4] = { 0, 3, 4, 5 };
        const int8_t *suites = degre >= 0 ? SUITES[degre] : PAR_DEFAUT;
        d_texte(6, 112, &POLICE_PETITE, C_LEGENDE, degre >= 0 ? "Ensuite, souvent" : "Accords de la tonalité");
        for (int i = 0; i < 4; i++)
        {
            accord_t x_a = *a;
            accord_degre(P->tonique, P->mode, suites[i], P->septiemes, &x_a);
            char nn[16], dg[12];
            snprintf(nn, sizeof(nn), "%s%s", NOMS_NOTES[x_a.fond], QUALITES[x_a.qualite].nom);
            texte_degre(P->mode, suites[i], P->septiemes, dg);
            int cx = 92 + i * 41;
            d_arrondi(cx, 109, 39, 16, 4, C_CASE);
            d_texte_l(cx + 3, 109, 35, &POLICE_PETITE, C_TEXTE, nn);
            (void)dg;
        }
    }
    frise(cle(W_DECOR, 131), 128, 18);
}

// Page Son : enveloppes, filtre, LFO de la piste.
static void enveloppe(int x, int bas, int hauteur, int a, int d, int s, int r, couleur_t c)
{
    int wa = 4 + a * 24 / 127, wd = 4 + d * 24 / 127, ws = 18, wr = 4 + r * 24 / 127;
    int ys = bas - s * hauteur / 127;
    int pts[5][2] = { { x, bas }, { x + wa, bas - hauteur }, { x + wa + wd, ys },
                      { x + wa + wd + ws, ys }, { x + wa + wd + ws + wr, bas } };
    for (int i = 0; i < 4; i++)
    {
        d_ligne(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c);
        d_ligne(pts[i][0], pts[i][1] - 1, pts[i + 1][0], pts[i + 1][1] - 1, c);
    }
}

// log2 à un centième près, d'après les bits du flottant.
static float log2_approche(float x)
{
    union { float f; uint32_t u; } v = { x };
    float e = (float)((int)((v.u >> 23) & 255) - 128);
    v.u = (v.u & 0x007FFFFFu) | 0x3F800000u;
    float m = v.f;
    return e + (-0.34484843f * m + 2.02466578f) * m - 0.67487759f;
}

// Page Son, la batterie : la forme du son calculé du fût choisi, sur toute sa
// durée (le plus grand écart de chaque colonne).
static void haut_son_batterie(void)
{
    const uint8_t *son = P->batterie.son[U.fut];
    int modele = P->batterie.modele[U.fut];
    int n;
    const int16_t *t = synthe_son_batterie(U.fut, &n);
    uint32_t sg = sig(sig(sig(sig(U.fut, n), P->batterie.muet), P->batterie.canal), P->batterie.echo[U.fut]);
    sg = sig(sg, modele);
    for (int k = 0; k < NB_SONS_FUT; k++)
        sg = sig(sg, son[k]);
    if (!zone(cle(W_DECOR, 141), sg))
        return;
    d_rect(0, 22, LARGEUR, 128, C_FOND);
    char droite[40], note[8];
    texte_note(NOTES_FUTS[U.fut], note);
    snprintf(droite, sizeof(droite), "%s %s · MIDI %s", NOMS_FUTS[U.fut], NOMS_MODELES[U.fut][modele], note);
    titre_piste(25, droite);

    couleur_t c = COUL[PISTE_BATTERIE];
    const int x0 = 10, L = 236, ym = 84, A = 36;
    d_arrondi(4, 42, 248, 86, 4, C_PANNEAU);
    d_rect(x0, ym, L, 1, C_TRAIT);
    for (int i = 0; n > 0 && i < L; i++)
    {
        int a = i * n / L, z = (i + 1) * n / L;
        int bas = 0, haut = 0;
        for (int j = a; j < z; j++)
        {
            if (t[j] < bas)
                bas = t[j];
            if (t[j] > haut)
                haut = t[j];
        }
        int yh = ym - haut * A / 32768, yb = ym - bas * A / 32768;
        d_rect(x0 + i, yh, 1, yb - yh + 1, c);
    }
    char d[16], ligne[96], a[16], tb[16];
    batterie_texte(U.fut, modele, SON_DECLIN, son[SON_DECLIN], d);
    d_texte_droite(246, 44, &POLICE_PETITE, C_LEGENDE, d);
    batterie_texte(U.fut, modele, SON_ACCORD, son[SON_ACCORD], a);
    batterie_texte(U.fut, modele, SON_TIMBRE, son[SON_TIMBRE], tb);
    snprintf(ligne, sizeof(ligne), "Accord %s · Timbre %s · Volume %d · Écho %d", a, tb, son[SON_VOLUME],
             P->batterie.echo[U.fut]);
    d_texte(6, 132, &POLICE_PETITE, C_SECOND, ligne);
}

static void haut_son(void)
{
    if (batterie_choisie())
    {
        haut_son_batterie();
        return;
    }
    const uint8_t *p = patch_son()->p;
    couleur_t c = COUL[U.piste];
    int pr = prereglage_courant();
    uint32_t sg = sig(sig(sig(U.piste, pr), piste()->muet), P->solo);
    for (int i = 0; i < NB_PARAMS; i++)
        sg = sig(sg, p[i]);
    if (!zone(cle(W_DECOR, 140), sg))
        return;
    d_rect(0, 22, LARGEUR, 128, C_FOND);

    // Les oscillateurs en une ligne : « Scie sync Carré +7 · Mono · 3 voix ».
    static const char *const LIENS[NB_MODES_OSC] = { "+", "sync", "FM", "anneau" };
    char osc[96], f1[12], f2[12], dt[12], uni[16] = "";
    synthe_texte_valeur(P_FORME1, p[P_FORME1], f1);
    synthe_texte_valeur(P_FORME2, p[P_FORME2], f2);
    synthe_texte_valeur(P_DEMITONS, p[P_DEMITONS], dt);
    char jeu0[12];
    synthe_texte_valeur(P_JEU, p[P_JEU], jeu0);
    if (p[P_UNISSON])
        snprintf(uni, sizeof(uni), " · %d voix", p[P_UNISSON] + 1);
    snprintf(osc, sizeof(osc), "%s %s %s%s%s · %s%s", f1, LIENS[p[P_MODE] % NB_MODES_OSC], f2,
             p[P_DEMITONS] == 24 ? "" : " ", p[P_DEMITONS] == 24 ? "" : dt, jeu0, uni);
    titre_piste(25, osc);
    int w = d_largeur(&POLICE_FORTE, P->solo ? "Instrument" : NOMS_PISTES[U.piste]);
    d_texte(23 + w + (piste()->muet ? 34 : 0), 27, &POLICE_PETITE, pr >= 0 ? C_SECOND : C_LEGENDE,
            pr >= 0 ? PREREGLAGES[pr].nom : "Modifié");

    // Enveloppes : filtre (estompée) et ampli
    d_arrondi(4, 42, 122, 66, 4, C_PANNEAU);
    d_texte(10, 43, &POLICE_PETITE, C_LEGENDE, "Enveloppes");
    d_texte_droite(120, 43, &POLICE_PETITE, melange(C_PANNEAU, c, 8), "filtre");
    d_texte_droite(88, 43, &POLICE_PETITE, c, "ampli");
    enveloppe(12, 102, 44, p[P_FA], p[P_FD], p[P_FS], p[P_FR], melange(C_PANNEAU, c, 7));
    enveloppe(12, 102, 44, p[P_AA], p[P_AD], p[P_AS], p[P_AR], c);

    // Filtre : la réponse en fréquence, de 20 Hz à 16 kHz, de +18 à −30 dB.
    static const char *const TYPES[3] = { "Passe-bas", "Passe-bande", "Passe-haut" };
    char fc_txt[12];
    synthe_texte_valeur(P_COUPURE, p[P_COUPURE], fc_txt);
    d_arrondi(130, 42, 122, 66, 4, C_PANNEAU);
    d_textef(136, 43, &POLICE_PETITE, C_LEGENDE, "%s %s", TYPES[p[P_FILTRE] % 3], fc_txt);
    {
        // En flottants simples, sans pow ni log par point (la DS les émule) :
        // les fréquences se suivent d'un même rapport, et le log est approché.
        const int x0 = 136, L = 110, haut0 = 56, H = 48;
        float note = 20.0f + p[P_COUPURE] * 112.0f / 127.0f;
        float fc = 440.0f * exp2f((note - 69.0f) / 12.0f);
        if (fc > 0.45f * FREQ_ECH)
            fc = 0.45f * FREQ_ECH;
        float k = 2.0f - p[P_RESO] * 1.92f / 127.0f;
        int y0db = haut0 + 18;
        d_rect(x0, y0db, L, 1, C_TRAIT);
        int xc = x0 + (int)(log2_approche(fc / 20.0f) / 9.643856f * (L - 1));   // log2(800)
        d_rect(xc, haut0, 1, H, C_TRAIT_FORT);
        int py = -1;
        const float rapport = 1.0634495f;      // 800^(1/109)
        float wv = 20.0f / fc;
        for (int i = 0; i < L; i++, wv *= rapport)
        {
            float w2 = wv * wv, re = 1.0f - w2, im = k * wv;
            float den = re * re + im * im;
            float m2 = p[P_FILTRE] == 0 ? 1.0f / den : (p[P_FILTRE] == 1 ? w2 / den : w2 * w2 / den);
            float db = 3.0103f * log2_approche(m2 + 1e-12f);
            int y = y0db - (int)db;
            y = borner(y, haut0, haut0 + H - 1);
            d_rect(x0 + i, y, 1, haut0 + H - y, melange(C_PANNEAU, c, 3));
            if (py >= 0)
                d_ligne(x0 + i - 1, py, x0 + i, y, c);
            py = y;
        }
    }

    // LFO : sa forme sur un cycle, et où il va
    d_arrondi(4, 112, 248, 36, 4, C_PANNEAU);
    {
        const int x0 = 10, L = 56, ym = 130, A = 10;
        int py = 0;
        uint32_t hasard = 12345;
        int tenu = 0;
        for (int i = 0; i <= L; i++)
        {
            int ph = i * 256 / L;           // 0 à 256
            int v;
            switch (p[P_LFO_FORME])
            {
                case 0: v = ph < 128 ? -A + ph * 2 * A / 128 : A - (ph - 128) * 2 * A / 128; break;
                case 1: v = ph < 128 ? A : -A; break;
                case 2: v = A - ph * 2 * A / 256; break;
                case 3:
                    if (i % 14 == 0)
                        tenu = (int)(hasard_suivant(&hasard) % (2 * A + 1)) - A;
                    v = tenu;
                    break;
                default: v = (int)(A * sin(ph * 2.0 * M_PI / 256.0)); break;
            }
            int y = ym - v;
            if (i)
                d_ligne(x0 + i - 1, py, x0 + i, y, c);
            py = y;
        }
    }
    char forme[12], vit[16], glisse[12], jeu[12];
    synthe_texte_valeur(P_LFO_FORME, p[P_LFO_FORME], forme);
    synthe_texte_valeur(P_LFO_VITESSE, p[P_LFO_VITESSE], vit);
    synthe_texte_valeur(P_GLISSE, p[P_GLISSE], glisse);
    synthe_texte_valeur(P_JEU, p[P_JEU], jeu);
    d_textef(76, 114, &POLICE_TEXTE, C_TEXTE, "LFO %s · %s", forme, vit);
    if (p[P_GLISSE])
        d_textef(76, 131, &POLICE_PETITE, C_LEGENDE, "vibrato %d · filtre %d · glisse %s",
                 p[P_LFO_HAUTEUR], p[P_LFO_FILTRE], glisse);
    else
        d_textef(76, 131, &POLICE_PETITE, C_LEGENDE, "vibrato %d · filtre %d · largeur %d",
                 p[P_LFO_HAUTEUR], p[P_LFO_FILTRE], p[P_LFO_LARGEUR]);
    (void)jeu;
}

// Page Réglages : la connexion, l'horloge, les messages, le processeur.
// Ce que montre le panneau, relevé cinq fois par seconde (ui_tache) : un
// compteur qui change à chaque note ne fait pas redessiner à chaque image.
static struct
{
    char wifi[64], mac[80], session[48], horloge[64], midi[64];
    couleur_t p_wifi, p_mac, p_session, p_horloge, p_midi;
    midi_vu_t j[4];
    char lignes[4][40];
    int nj;
    int parts[NB_CHARGES];
    uint32_t decrochages;
    int etat_wifi, etat_rtp;    // au relevé : un changement le refait aussitôt
} CX;

static void relever_connexion(void)
{
    const rtp_t *r = reseau_rtp();
    uint32_t ip = reseau_ip();
    if (ip)
        snprintf(CX.wifi, sizeof(CX.wifi), "%s · DS %lu.%lu.%lu.%lu", reseau_texte(), (unsigned long)(ip & 255),
                 (unsigned long)((ip >> 8) & 255), (unsigned long)((ip >> 16) & 255), (unsigned long)(ip >> 24));
    else
        snprintf(CX.wifi, sizeof(CX.wifi), "%s", reseau_texte());
    if (r->nom_distant[0])
        snprintf(CX.mac, sizeof(CX.mac), "%u.%u.%u.%u : %u · %.20s", C->ip[0], C->ip[1], C->ip[2], C->ip[3],
                 C->port, r->nom_distant);
    else
        snprintf(CX.mac, sizeof(CX.mac), "%u.%u.%u.%u : %u", C->ip[0], C->ip[1], C->ip[2], C->ip[3], C->port);
    rtp_texte_detail(r, C->port, horloge_100us(), CX.session, sizeof(CX.session));
    int tempo = seq_tempo_x10();
    int ecart = seq_horloge_ecart_us();
    if (!P->horloge)
        snprintf(CX.horloge, sizeof(CX.horloge), "Interne · %d BPM · %s", P->tempo,
                 P->envoi_horloge ? "envoyée au Mac" : "pas envoyée");
    else if (seq_horloge_marge_ms() >= 0)
        // Datée : la DS joue chaque impulsion à l'heure du Mac, plus ce retard.
        snprintf(CX.horloge, sizeof(CX.horloge), "Externe · %d,%d BPM · retard %d ms", tempo / 10, tempo % 10,
                 seq_horloge_marge_ms());
    else if (seq_horloge_recue())
        snprintf(CX.horloge, sizeof(CX.horloge), "Externe · %d,%d BPM · écart %d,%d ms", tempo / 10,
                 tempo % 10, ecart / 1000, (ecart % 1000) / 100);
    else
        snprintf(CX.horloge, sizeof(CX.horloge), "Externe · rien reçu");
    uint32_t recus, envoyes, hr, he;
    seq_compteurs(&recus, &envoyes, &hr, &he);
    // L'horloge comptée est celle qui compte : reçue du Mac, ou envoyée.
    uint32_t h = P->horloge ? hr : he;
    snprintf(CX.midi, sizeof(CX.midi), "%lu reçu%s · %lu envoyé%s · horloge %lu", (unsigned long)recus,
             recus > 1 ? "s" : "", (unsigned long)envoyes, envoyes > 1 ? "s" : "", (unsigned long)h);
    int e = reseau_etat();
    CX.p_wifi = e == WIFI_CONNECTE ? C_VERT : (e == WIFI_ETEINT || e == WIFI_VEILLE ? C_LEGENDE : C_AMBRE);
    CX.p_mac = r->etat == RTP_CONNECTE ? C_VERT : C_LEGENDE;
    CX.p_session = couleur_session(r);
    CX.p_horloge = !P->horloge ? C_VERT : (seq_horloge_recue() ? C_VERT : C_LEGENDE);
    CX.p_midi = recus + envoyes ? C_VERT : C_LEGENDE;
    CX.nj = seq_journal(CX.j, 4);
    for (int i = 0; i < CX.nj; i++)
        texte_midi(&CX.j[i], CX.lignes[i]);
    for (int i = 0; i < NB_CHARGES; i++)
        CX.parts[i] = charge(i);
    CX.decrochages = audio_decrochages();
    CX.etat_wifi = reseau_etat();
    CX.etat_rtp = r->etat;
}

static void haut_connexion(void)
{
    // Cinq lignes, le journal et le processeur : chacun sa zone.
    const char *noms[5] = { "Wi-Fi", "Mac", "Session", "Horloge", "MIDI" };
    const char *valeurs[5] = { CX.wifi, CX.mac, CX.session, CX.horloge, CX.midi };
    couleur_t pastilles[5] = { CX.p_wifi, CX.p_mac, CX.p_session, CX.p_horloge, CX.p_midi };
    for (int i = 0; i < 5; i++)
    {
        int y = 25 + 14 * i;
        int haut = i == 0 ? 22 : y - 1, bas = y + 13;
        if (!zone(cle(W_DECOR, 150 + i), sig_texte(pastilles[i], valeurs[i])))
            continue;
        d_rect(0, haut, LARGEUR, bas - haut, C_FOND);
        d_clip(0, haut, LARGEUR, bas - haut);
        d_texte(6, y, &POLICE_PETITE, C_LEGENDE, noms[i]);
        d_arrondi(58, y + 4, 5, 5, 2, pastilles[i]);
        d_texte_l(68, y - 1, 184, &POLICE_TEXTE, C_TEXTE, valeurs[i]);
        d_clip_tout();
    }

    uint32_t sj = (uint32_t)CX.nj;
    for (int i = 0; i < CX.nj; i++)
        sj = sig(sig_texte(sj, CX.lignes[i]), CX.j[i].envoye);
    if (zone(cle(W_DECOR, 156), sj))
    {
        d_rect(0, 94, LARGEUR, 26, C_FOND);
        for (int i = 0; i < CX.nj; i++)
        {
            int x = 6 + (i % 2) * 124, y = 95 + (i / 2) * 12;
            bool env = CX.j[i].envoye;
            d_arrondi(x, y + 1, 30, 11, 3, melange(C_CASE, env ? C_AMBRE : C_BLEU, 5));
            d_texte_centre(x, y, 30, &POLICE_PETITE, env ? C_AMBRE : C_BLEU, env ? "envoi" : "reçu");
            d_texte_l(x + 34, y, 88, &POLICE_PETITE, C_SECOND, CX.lignes[i]);
        }
        if (CX.nj == 0)
            d_texte(6, 95, &POLICE_PETITE, C_TRAIT_FORT, "Aucun message MIDI");
    }

    // Le processeur : une barre par poste
    uint32_t sp = CX.decrochages;
    for (int i = 0; i < NB_CHARGES; i++)
        sp = sig(sp, (uint32_t)CX.parts[i]);
    if (!zone(cle(W_DECOR, 155), sp))
        return;
    d_rect(0, 120, LARGEUR, 30, C_FOND);
    d_texte(6, 121, &POLICE_PETITE, C_LEGENDE, "Processeur");
    static const couleur_t COULEURS[NB_CHARGES] = { C_TRAIT, C_VERT, C_BLEU, C_VIOLET };
    static const char *const NOMS[NB_CHARGES] = { "libre", "son", "écran", "réseau" };
    int x = 62;
    for (int i = 1; i <= NB_CHARGES; i++)
    {
        int q = i % NB_CHARGES;      // son, écran, réseau, puis libre
        int l = CX.parts[q] * 188 / 100;
        if (x + l > 250)
            l = 250 - x;
        if (l > 0)
            d_rect(x, 124, l, 6, COULEURS[q]);
        x += l;
    }
    if (x < 250)
        d_rect(x, 124, 250 - x, 6, C_TRAIT);
    char leg[96];
    snprintf(leg, sizeof(leg), "%s %d · %s %d · %s %d · %s %d %%  ·  décrochages %lu", NOMS[1], CX.parts[1],
             NOMS[2], CX.parts[2], NOMS[3], CX.parts[3], NOMS[0], CX.parts[0], (unsigned long)CX.decrochages);
    d_texte(6, 134, &POLICE_PETITE, CX.decrochages ? C_ROUGE : C_SECOND, leg);
}

// La sortie : niveaux gauche et droite, voix.
static int seuils[38];

static int hauteur_niveau(int crete)
{
    if (!seuils[0])
    {
        for (int i = 0; i < 38; i++)
            seuils[i] = (int)(32767.0 * pow(10.0, (((i + 1) * 48.0 / 38.0) - 48.0) / 20.0));
    }
    int h = 0;
    while (h < 38 && crete >= seuils[h])
        h++;
    return h;
}

static void haut_sortie(void)
{
    int hg = hauteur_niveau(U.ng), hd = hauteur_niveau(U.nd);
    int voix = synthe_voix_actives();
    bool sonne[NB_PISTES] = { false };
    for (int n = 0; n < 128; n++)
        if (U.notes[n])
            sonne[U.notes[n] - 1] = true;
    const int y0 = SORTIE_Y + 1, H = 37;

    // Les niveaux : deux barres de 38 segments, 48 dB
    if (zone(cle(W_DECOR, 161), sig(hg, hd)))
    {
        d_rect(4, y0, 200, H, C_FOND);
        d_arrondi(4, y0, 200, H, 4, C_PANNEAU);
        d_texte(10, y0 + 2, &POLICE_PETITE, C_LEGENDE, "Sortie");
        for (int c = 0; c < 2; c++)
        {
            int y = y0 + 17 + c * 10, h = c ? hd : hg;
            for (int i = 0; i < 38; i++)
            {
                couleur_t col = i >= 35 ? C_ROUGE : (i >= 29 ? C_AMBRE : C_VERT);
                d_rect(10 + i * 5, y, 4, 6, i < h ? col : melange(C_PANNEAU, col, 2));
            }
        }
    }

    // Les voix et l'activité des pistes
    int permises = synthe_voix_permises();
    uint32_t sv = sig(sig(voix, permises), (uint32_t)(sonne[0] | sonne[1] << 1 | sonne[2] << 2 | sonne[3] << 3));
    for (int t = 0; t < NB_PISTES; t++)
        sv = sig(sv, P->pistes[t].muet);
    if (zone(cle(W_DECOR, 162), sv))
    {
        d_rect(206, y0, 50, H, C_FOND);
        d_arrondi(206, y0, 46, H, 4, C_PANNEAU);
        int w = d_textef(212, y0 + 2, &POLICE_FORTE, C_TEXTE, "%d", voix);
        // Moins que le mode n'en permet : le garde-fou du processeur en a retiré.
        d_textef(214 + w, y0 + 5, &POLICE_PETITE, permises < synthe_voix_du_mode() ? C_AMBRE : C_LEGENDE,
                 "/%d voix", permises);
        for (int t = 0; t < NB_PISTES; t++)
            d_arrondi(212 + t * 9, y0 + 24, 6, 6, 3,
                      P->pistes[t].muet ? C_TRAIT : (sonne[t] ? COUL[t] : melange(C_PANNEAU, COUL[t], 4)));
    }
}

// Appelé entre deux panneaux : le tampon du son est rempli même quand un
// écran entier est à redessiner.
void (*ui_entre_deux)(void);

static void entre_deux(void)
{
    if (ui_entre_deux)
        ui_entre_deux();
}

// Le logo de TakoTakt (build/icon.svg du dépôt TakoTakt) : 4 × 4 pads, ceux
// qui dessinent un T allumés en ambre, sur un carré arrondi sombre. Montré à
// l'écran du haut au démarrage, le temps de se rendre utile (l'écran du bas,
// lui, répond tout de suite).
#define ACCUEIL_IMAGES 90       // 1,5 s

static void haut_accueil(void)
{
    if (!zone(cle(W_DECOR, 190), 1))
        return;
    d_rect(0, 0, LARGEUR, HAUTEUR, C_FOND);
    const int cote = 112, x0 = (LARGEUR - cote) / 2, y0 = 22;
    const int pad = 20, ecart = 6, marge = (cote - 4 * pad - 3 * ecart) / 2;
    d_arrondi(x0, y0, cote, cote, 24, RVB(0x1C, 0x1C, 0x21));
    // La lueur derrière le T
    d_arrondi(x0 + marge - 3, y0 + marge - 3, 4 * pad + 3 * ecart + 6, pad + 6, 8, melange(C_FOND, C_AMBRE, 2));
    d_arrondi(x0 + marge + pad + ecart - 3, y0 + marge - 3, 2 * pad + ecart + 6, 4 * pad + 3 * ecart + 6, 8,
              melange(C_FOND, C_AMBRE, 2));
    for (int r = 0; r < 4; r++)
        for (int c = 0; c < 4; c++)
        {
            bool allume = r == 0 || c == 1 || c == 2;
            d_arrondi(x0 + marge + c * (pad + ecart), y0 + marge + r * (pad + ecart), pad, pad, 5,
                      allume ? C_AMBRE : C_CASE);
        }
    d_texte_centre(0, y0 + cote + 10, LARGEUR, &POLICE_GRANDE, C_TEXTE, "TakoTakt");
    d_texte_centre(0, y0 + cote + 38, LARGEUR, &POLICE_PETITE, C_LEGENDE, "Synthé, accords, séquenceur");
}

static void dessiner_haut(void)
{
    dessin_ecran(HAUT);
    if (U.accueil > 0)
    {
        haut_accueil();
        return;
    }
    haut_entete();
    entre_deux();
    switch (U.page)
    {
        case PAGE_PAS: haut_piste(); break;
        case PAGE_ACCORDS: haut_accords(); break;
        case PAGE_SON: haut_son(); break;
        default: haut_connexion(); break;
    }
    entre_deux();
    haut_sortie();
}

// Navigation

static int index_de(int c)
{
    for (int i = 0; i < nbW; i++)
        if (cle(W[i].genre, W[i].id) == c)
            return i;
    return -1;
}

static void choisir(const widget_t *w)
{
    if (w->genre == W_PIANO)
        return;
    U.focus = cle(w->genre, w->id);
    if (w->genre == W_PAS)
        U.pas = w->id;
    else if (w->genre == W_ACCORD && w->id < P->nb_accords)
        U.accord = w->id;
}

static void deplacer(uint32_t dir)
{
    int f = index_de(U.focus);
    if (f < 0)
    {
        for (int i = 0; i < nbW; i++)
            if (W[i].genre != W_PIANO && W[i].genre != W_ONGLET)
            {
                choisir(&W[i]);
                return;
            }
        return;
    }
    int cx = W[f].x * 2 + W[f].l, cy = W[f].y * 2 + W[f].h;
    int meilleur = -1, score_min = 1 << 30;
    for (int i = 0; i < nbW; i++)
    {
        if (i == f || W[i].genre == W_PIANO)
            continue;
        int dx = W[i].x * 2 + W[i].l - cx, dy = W[i].y * 2 + W[i].h - cy;
        int prim, sec;
        if (dir & KEY_RIGHT) { prim = dx; sec = dy; }
        else if (dir & KEY_LEFT) { prim = -dx; sec = dy; }
        else if (dir & KEY_DOWN) { prim = dy; sec = dx; }
        else { prim = -dy; sec = dx; }
        if (prim <= 0)
            continue;
        int score = prim + 3 * abs(sec);
        if (score < score_min)
        {
            score_min = score;
            meilleur = i;
        }
    }
    if (meilleur >= 0)
        choisir(&W[meilleur]);
}

static void changer_page(int page)
{
    if (page == U.page)
        return;
    seq_lacher_directes();
    U.note_y = -1;
    if (page == PAGE_REGLAGES && U.section == SECTION_PROJET)
        U.liste_valide = false;
    U.page = page;
    U.focus = -1;
    U.touche = -1;
}

static void inserer_accord(void)
{
    if (P->nb_accords >= NB_ACCORDS)
        return;
    for (int i = P->nb_accords; i > U.accord + 1; i--)
        P->accords[i] = P->accords[i - 1];
    P->accords[U.accord + 1] = P->accords[U.accord];
    P->nb_accords++;
    U.accord++;
    U.focus = cle(W_ACCORD, U.accord);
}

static void supprimer_accord(void)
{
    if (P->nb_accords <= 1)
        return;
    for (int i = U.accord; i < P->nb_accords - 1; i++)
        P->accords[i] = P->accords[i + 1];
    P->nb_accords--;
    U.accord = borner(U.accord, 0, P->nb_accords - 1);
    U.focus = cle(W_ACCORD, U.accord);
}

static void sauver_config(void)
{
    if (stockage_pret())
        config_ecrire(C);
}

static void lecture(void)
{
    if (P->horloge)
        ui_message("Horloge externe : lance la lecture sur le Mac");
    else if (seq_joue())
        seq_arret();
    else
        seq_lecture();
}

static void appuyer(int id)
{
    switch (id)
    {
        case B_LECTURE:
            lecture();
            break;
        case B_EFFACER:
            if (confirmer(B_EFFACER, "Effacer les pas ? Appuie encore"))
            {
                for (int i = 0; i < NB_PAS; i++)
                    pas_de(i)->on = 0;
                if (batterie_choisie())
                    ui_message("%s effacé", NOMS_FUTS[U.fut]);
                else
                    ui_message("Piste effacée");
            }
            break;
        case B_ECOUTER:
            seq_ecouter_accord(accord_choisi());
            break;
        case B_APPRENDRE:
            U.apprendre = !U.apprendre;
            ui_message(U.apprendre ? "Joue un accord au clavier MIDI" : "Apprentissage fini");
            break;
        case B_INSERER:
            inserer_accord();
            break;
        case B_SUPPRIMER:
            supprimer_accord();
            break;
        case B_SEPT:
            P->septiemes = !P->septiemes;
            break;
        case B_PRE_PREC:
        case B_PRE_SUIV:
        {
            int p = prereglage_courant();
            if (p < 0)
                p = id == B_PRE_SUIV ? -1 : 0;
            p = (p + (id == B_PRE_SUIV ? 1 : -1) + NB_PREREGLAGES) % NB_PREREGLAGES;
            *patch_son() = PREREGLAGES[p].patch;
            synthe_patch(piste_son(), patch_son());
            break;
        }
        case B_OCT_MOINS:
            U.octave_clavier = borner(U.octave_clavier - 1, 0, 6);
            break;
        case B_OCT_PLUS:
            U.octave_clavier = borner(U.octave_clavier + 1, 0, 6);
            break;
        case B_WIFI:
            changer_page(PAGE_WIFI);
            if (reseau_etat() == WIFI_ETEINT || reseau_etat() == WIFI_ECHEC)
                reseau_chercher();
            break;
        case B_SESSION:
        {
            const rtp_t *r = reseau_rtp();
            if (rtp_actif(r))
            {
                reseau_fermer_session();
                C->automatique = 0;
                sauver_config();
            }
            else if (reseau_etat() == WIFI_VEILLE && C->wifi)
            {
                C->automatique = 1;
                sauver_config();
                reseau_demarrer(C);
            }
            else if (reseau_etat() != WIFI_CONNECTE)
            {
                ui_message("Connecte d'abord le Wi-Fi");
            }
            else
            {
                reseau_session(C->ip, C->port);
                C->automatique = 1;
                sauver_config();
            }
            break;
        }
        case B_WIFI_FIXE:
            C->wifi_fixe = !C->wifi_fixe;
            sauver_config();
            U.sans_besoin = 0;
            ui_message(C->wifi_fixe ? "Wi-Fi toujours allumé" : "Wi-Fi en veille quand rien n'est en MIDI");
            break;
        case B_ENREGISTRER:
            if (!stockage_pret())
            {
                ui_message("Pas de carte : rien d'enregistré");
                break;
            }
            if (!C->projet)
            {
                ouvrir_clavier(B_ENREG_SOUS);
                break;
            }
            if (stockage_enregistrer(C->projet, P))
            {
                sauver_config();
                U.liste_valide = false;
                ui_message("« %s » enregistré", P->nom);
            }
            else
            {
                ui_message("Échec de l'écriture");
            }
            break;
        case B_ENREG_SOUS:
            if (!stockage_pret())
                ui_message("Pas de carte : rien d'enregistré");
            else
                ouvrir_clavier(B_ENREG_SOUS);
            break;
        case B_RENOMMER:
            ouvrir_clavier(B_RENOMMER);
            break;
        case B_CLAVIER_ANNULER:
            changer_page(PAGE_REGLAGES);
            U.section = SECTION_PROJET;
            break;
        case B_CLAVIER_OK:
        {
            char nom[NOM_MAX];
            strcpy(nom, U.nom_edite);
            nom_propre(nom);
            strcpy(P->nom, nom);
            if (U.clavier_but == B_ENREG_SOUS || C->projet)
            {
                int numero = U.clavier_but == B_ENREG_SOUS ? stockage_numero_libre() : C->projet;
                if (!numero)
                    ui_message("La carte n'a plus de numéro libre");
                else if (stockage_enregistrer(numero, P))
                {
                    C->projet = (uint16_t)numero;
                    U.choix = numero;
                    sauver_config();
                    ui_message("« %s » enregistré", P->nom);
                }
                else
                {
                    ui_message("Échec de l'écriture");
                }
            }
            U.liste_valide = false;
            changer_page(PAGE_REGLAGES);
            U.section = SECTION_PROJET;
            break;
        }
        case B_CHARGER:
        {
            const fiche_projet_t *f = fiche_choisie();
            if (!f)
            {
                ui_message("Choisis un projet dans la liste");
                break;
            }
            if (!confirmer(B_CHARGER, "Ouvrir ce projet ? Appuie encore"))
                break;
            if (stockage_charger(f->numero, P))
            {
                appliquer_projet();
                C->projet = f->numero;
                sauver_config();
                ui_message("« %s » ouvert", P->nom);
            }
            else
            {
                ui_message("Projet illisible");
            }
            break;
        }
        case B_SUPPR_PROJET:
        {
            const fiche_projet_t *f = fiche_choisie();
            if (!f)
            {
                ui_message("Choisis un projet dans la liste");
                break;
            }
            if (!confirmer(B_SUPPR_PROJET, "Supprimer de la carte ? Appuie encore"))
                break;
            int numero = f->numero;
            if (stockage_supprimer(numero))
            {
                if (C->projet == numero)
                {
                    C->projet = 0;
                    sauver_config();
                }
                U.choix = 0;
                U.liste_valide = false;
                ui_message("Projet supprimé");
            }
            else
            {
                ui_message("Échec de la suppression");
            }
            break;
        }
        case B_LISTE_HAUT:
            U.liste_haut = borner(U.liste_haut - LIGNES_LISTE, 0, U.nb_liste);
            break;
        case B_LISTE_BAS:
            if (U.liste_haut + LIGNES_LISTE < U.nb_liste)
                U.liste_haut += LIGNES_LISTE;
            break;
        case B_NOUVEAU:
            if (confirmer(B_NOUVEAU, "Nouveau projet vide ? Appuie encore"))
            {
                projet_vide(P);
                appliquer_projet();
                C->projet = 0;
                sauver_config();
                ui_message("Nouveau projet");
            }
            break;
        case B_DEMO:
            if (confirmer(B_DEMO, "Ouvrir la démo ? Appuie encore"))
            {
                projet_defaut(P);
                appliquer_projet();
                C->projet = 0;
                sauver_config();
                ui_message("Démo ouverte");
            }
            break;
        case B_RETOUR:
            changer_page(PAGE_REGLAGES);
            break;
        case B_WFC:
            reseau_wfc();
            C->wifi = 1;
            sauver_config();
            changer_page(PAGE_REGLAGES);
            break;
        case B_CHERCHER:
            reseau_chercher();
            U.nb_aps = 0;
            break;
        case B_COUPER:
            reseau_couper();
            C->automatique = 0;
            sauver_config();
            break;
        default:
            break;
    }
}

static void activer(const widget_t *w)
{
    switch (w->genre)
    {
        case W_ONGLET:
            changer_page(w->id);
            break;
        case W_PISTE:
            if (U.piste != w->id)
            {
                seq_lacher_directes();
                U.note_y = -1;
            }
            if (U.piste == w->id && (U.page == PAGE_PAS || U.page == PAGE_SON))
                couper(w->id, false);       // toucher la piste choisie la coupe
            U.piste = w->id;
            break;
        case W_FUT:
            if ((U.page == PAGE_PAS || U.page == PAGE_SON) && U.fut == w->id)
            {
                // Comme les pastilles des pistes : toucher le fût déjà
                // choisi le coupe, ou le rétablit (et le fait entendre).
                couper(COUPURE_FUT + w->id, false);
                if (!est_coupe(COUPURE_FUT + w->id))
                    seq_frapper(w->id, 100);
                break;
            }
            U.fut = w->id;
            seq_frapper(w->id, 100);
            break;
        case W_GROUPE:
            U.groupe = w->id;
            break;
        case W_SECTION:
            if (w->id == SECTION_PROJET && U.section != SECTION_PROJET)
                U.liste_valide = false;
            U.section = w->id;
            break;
        case W_PROJET:
            if (U.liste_haut + w->id < U.nb_liste)
                U.choix = liste_projets[U.liste_haut + w->id].numero;
            break;
        case W_TOUCHE:
        {
            const touche_t *t = NULL;
            int couche = U.chiffres ? 1 : 0, r = w->id / 10, k = w->id % 10;
            if (r < 4 && k < 10)
                t = &TOUCHES[couche][r][k];
            if (t && t->t)
                taper(t->t);
            break;
        }
        case W_PAS:
            U.pas = w->id;
            if (w->id < longueur_choisie())
            {
                pas_t *s = pas_choisi();
                s->on = !s->on;
                if (s->on)
                    ecouter_pas();
            }
            break;
        case W_CHAMP:
        {
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            if (mx > mn && mx - mn <= 3)
            {
                int v = champ_lire(w->id) + 1;
                champ_ecrire(w->id, v > mx ? mn : v);
            }
            break;
        }
        case W_ACCORD:
            if (w->id >= P->nb_accords)
            {
                for (int i = P->nb_accords; i <= w->id; i++)
                    P->accords[i] = P->accords[P->nb_accords - 1];
                P->nb_accords = (uint8_t)(w->id + 1);
            }
            U.accord = w->id;
            seq_ecouter_accord(accord_choisi());
            break;
        case W_DEGRE:
            accord_degre(P->tonique, P->mode, w->id, P->septiemes, accord_choisi());
            accord_choisi()->renv = 0;
            seq_ecouter_accord(accord_choisi());
            break;
        case W_BOUTON:
            appuyer(w->id);
            break;
        case W_AP:
            if (w->id < U.nb_aps)
            {
                const point_acces_t *ap = &U.aps[w->id];
                if (reseau_rejoindre(ap))
                {
                    C->wifi = ap->wfc ? 1 : 2;
                    strncpy(C->ssid, ap->ssid, 32);
                    sauver_config();
                    changer_page(PAGE_REGLAGES);
                }
                else
                {
                    ui_message("Réseau protégé : règle-le en WFC");
                }
            }
            break;
        default:
            break;
    }
}

static void ajuster(const widget_t *w, uint32_t dir)
{
    int d = (dir & (KEY_RIGHT | KEY_UP)) ? 1 : -1;
    bool vertical = (dir & (KEY_UP | KEY_DOWN)) != 0;
    switch (w->genre)
    {
        case W_CHAMP:
        {
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            champ_ecrire(w->id, champ_lire(w->id) + (vertical ? d * g : d));
            break;
        }
        case W_PAS:
        {
            U.pas = w->id;
            pas_t *s = pas_choisi();
            if (w->id >= longueur_choisie())
                break;
            if (batterie_choisie())
            {
                // ← → la vélocité, ↑ ↓ la chance
                if (vertical)
                    s->prob = (uint8_t)borner(s->prob + 10 * d, 0, 100);
                else
                    s->vel = (uint8_t)borner(s->vel + 10 * d, 1, 127);
            }
            else if (U.piste == PISTE_MELODIE)
                s->val = (uint8_t)(vertical ? note_decaler(s->val, d) : borner(s->val + 12 * d, 0, 127));
            else if (U.piste == PISTE_BASSE)
                s->val = (uint8_t)borner(s->val + d, 0, NB_CHOIX_BASSE - 1);
            else if (vertical)
                s->duree = (uint8_t)borner(s->duree + d, 1, 16);
            else
                s->vel = (uint8_t)borner(s->vel + 10 * d, 1, 127);
            s->on = 1;
            ecouter_pas();
            break;
        }
        case W_ACCORD:
        {
            if (w->id >= P->nb_accords)
                break;
            U.accord = w->id;
            accord_t *a = accord_choisi();
            if (vertical)
                a->qualite = (uint8_t)((a->qualite + d + NB_QUALITES) % NB_QUALITES);
            else
                a->fond = (uint8_t)((a->fond + d + 12) % 12);
            if (a->renv >= QUALITES[a->qualite].n)
                a->renv = 0;
            seq_ecouter_accord(a);
            break;
        }
        default:
            break;
    }
}

// Écran tactile

static void tactile(uint32_t appuye, uint32_t tenu, uint32_t lache)
{
    touchPosition tp;
    if (appuye & KEY_TOUCH)
    {
        touchRead(&tp);
        U.touche = -1;
        U.glisse = false;
        U.tx0 = tp.px;
        U.ty0 = tp.py;
        for (int i = nbW - 1; i >= 0; i--)
        {
            widget_t *w = &W[i];
            if (tp.px < w->x || tp.px >= w->x + w->l || tp.py < w->y || tp.py >= w->y + w->h)
                continue;
            // L ou R tenu : une pastille ou un fût touché se coupe ou se
            // rétablit d'un seul toucher, sans être choisi ; L au premier
            // temps de la mesure suivante, R tout de suite. Le relâcher ne
            // change alors pas de page.
            if (tenu & (KEY_L | KEY_R))
            {
                U.epaule_utilisee = true;
                if (w->genre == W_PISTE || w->genre == W_FUT)
                {
                    couper(w->genre == W_PISTE ? w->id : COUPURE_FUT + w->id, (tenu & KEY_L) != 0);
                    break;
                }
            }
            choisir(w);
            switch (w->genre)
            {
                case W_PIANO:
                    U.touche = cle(w->genre, w->id);
                    U.note_piano = note_piano(tp.px, tp.py);
                    seq_note_directe(U.piste, U.note_piano, 100);
                    break;
                case W_ONGLET:
                case W_PISTE:
                case W_FUT:
                case W_GROUPE:
                case W_SECTION:
                case W_PROJET:
                    activer(w);
                    break;
                case W_CHAMP:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = champ_lire(w->id);
                    break;
                case W_PAS:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = pas_de(w->id)->val;
                    break;
                default:
                    U.touche = cle(w->genre, w->id);
                    break;
            }
            break;
        }
        return;
    }

    int t = U.touche >= 0 ? index_de(U.touche) : -1;
    if ((tenu & KEY_TOUCH) && t >= 0)
    {
        touchRead(&tp);
        const widget_t *w = &W[t];
        int dx = tp.px - U.tx0, dy = tp.py - U.ty0;
        if (w->genre == W_PIANO)
        {
            if (tp.py >= PIANO_Y - 1 && tp.py < PIANO_Y + PIANO_H)
            {
                int n = note_piano(tp.px, tp.py);
                if (n != U.note_piano)
                {
                    seq_note_directe(U.piste, U.note_piano, 0);
                    U.note_piano = n;
                    seq_note_directe(U.piste, n, 100);
                }
            }
            return;
        }
        if (!U.glisse && (abs(dx) > 5 || abs(dy) > 5))
            U.glisse = true;
        if (!U.glisse)
            return;
        if (w->genre == W_CHAMP)
        {
            // Glisser vers la droite ou vers le haut augmente.
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            int px = mx - mn > 40 ? 2 : (mx - mn > 12 ? 4 : 10);
            int v = U.v0 + (dx - dy) / px;
            if (v != champ_lire(w->id))
                champ_ecrire(w->id, v);
        }
        else if (w->genre == W_PAS && w->id < longueur_choisie())
        {
            pas_t *s = pas_de(w->id);
            int v = s->val;
            if (U.piste == PISTE_MELODIE)
                v = note_decaler(U.v0, -dy / 5);
            else if (U.piste == PISTE_BASSE)
                v = borner(U.v0 - dy / 8, 0, NB_CHOIX_BASSE - 1);
            if (v != s->val)
            {
                s->val = (uint8_t)v;
                s->on = 1;
                ecouter_pas();
            }
        }
        return;
    }

    if (lache & KEY_TOUCH)
    {
        if (t >= 0)
        {
            const widget_t *w = &W[t];
            if (w->genre == W_PIANO)
                seq_note_directe(U.piste, U.note_piano, 0);
            else if (!U.glisse)
                activer(w);
        }
        U.touche = -1;
    }
}

static void apprendre(void)
{
    if (!U.apprendre || U.page != PAGE_ACCORDS)
        return;
    uint8_t n[8];
    int k = seq_notes_tenues(n, 8);
    if (k < 2)
        return;
    accord_t a = *accord_choisi();
    if (!accord_reconnaitre(n, k, &a))
        return;
    a.voicing = 0;
    if (memcmp(&a, accord_choisi(), sizeof(a)) != 0)
    {
        *accord_choisi() = a;
        char nom[24];
        accord_nom(&a, nom);
        ui_message("Appris : %s", nom);
    }
}

static void touche_y(bool appuye)
{
    if (U.page == PAGE_SON && batterie_choisie())
    {
        if (appuye)
            seq_frapper(U.fut, 100);
        return;
    }
    if (U.page == PAGE_SON)
    {
        if (appuye)
        {
            U.note_y = base_clavier();
            seq_note_directe(U.piste, U.note_y, 100);
        }
        else if (U.note_y >= 0)
        {
            seq_note_directe(U.piste, U.note_y, 0);
            U.note_y = -1;
        }
        return;
    }
    if (!appuye)
        return;
    if (U.page == PAGE_ACCORDS)
        seq_ecouter_accord(accord_choisi());
    else if (U.page == PAGE_PAS)
        ecouter_pas();
}

// Économie : le Wi-Fi et la session MIDI ne servent que si le projet se sert
// du MIDI (une piste qui y sort, l'horloge externe, ou l'horloge envoyée au
// Mac). Sans besoin pendant 10 s, la session se ferme et la DS se déconnecte ;
// le besoin revenu, la DS se reconnecte comme au démarrage. Jamais pendant
// qu'on règle le Wi-Fi ou la session.
#define VEILLE_IMAGES 600       // 10 s

static bool besoin_midi(void)
{
    if (C->wifi_fixe || P->horloge || P->envoi_horloge)
        return true;
    for (int t = 0; t < NB_PISTES; t++)
        if (P->pistes[t].sortie & SORTIE_MIDI)
            return true;
    return (P->batterie.sortie & SORTIE_MIDI) != 0;
}

static void economie(void)
{
    int e = reseau_etat();
    if (besoin_midi())
    {
        U.sans_besoin = 0;
        if (C->automatique && C->wifi && (e == WIFI_ETEINT || e == WIFI_VEILLE))
        {
            reseau_demarrer(C);
            if (e == WIFI_VEILLE)
                ui_message("Wi-Fi rallumé : le projet se sert du MIDI");
        }
        return;
    }
    bool reglage = U.page == PAGE_WIFI || (U.page == PAGE_REGLAGES && U.section == SECTION_MIDI);
    if ((e != WIFI_CONNECTE && e != WIFI_CONNEXION) || reglage)
    {
        U.sans_besoin = 0;
        return;
    }
    if (++U.sans_besoin >= VEILLE_IMAGES)
    {
        U.sans_besoin = 0;
        reseau_veille();
        ui_message("Wi-Fi en veille : rien n'est en MIDI");
    }
}

void ui_tache(void)
{
    scanKeys();
    uint32_t appuye = keysDown(), lache = keysUp(), tenu = keysHeld(), rep = keysDownRepeat();

    if (U.message_images > 0)
        U.message_images--;
    if (U.accueil > 0)
        U.accueil--;
    economie();
    uint8_t ip_mac[4];
    int port_mac;
    if (reseau_mac_invite(ip_mac, &port_mac)
        && (memcmp(ip_mac, C->ip, 4) != 0 || port_mac != C->port))
    {
        memcpy(C->ip, ip_mac, 4);
        C->port = (uint16_t)port_mac;
        sauver_config();
        ui_message("Mac : %u.%u.%u.%u", (unsigned)ip_mac[0], (unsigned)ip_mac[1], (unsigned)ip_mac[2],
                   (unsigned)ip_mac[3]);
    }
    if (U.page == PAGE_REGLAGES || U.page == PAGE_WIFI)
    {
        if (U.releve_images-- <= 0 || CX.etat_wifi != reseau_etat() || CX.etat_rtp != reseau_rtp()->etat)
        {
            relever_connexion();
            U.releve_images = 11;
        }
    }
    else
        U.releve_images = 0;
    if (U.confirmer_images > 0)
        U.confirmer_images--;

    if (appuye & KEY_START)
        lecture();
    if (appuye & KEY_SELECT)
    {
        seq_lacher_directes();
        U.note_y = -1;
        U.piste = (U.piste + 1) % (NB_PISTES + 1);
    }
    // L et R changent de page au relâcher, s'ils n'ont pas servi à couper.
    if (appuye & (KEY_L | KEY_R))
        U.epaule_utilisee = false;
    if ((lache & KEY_L) && !U.epaule_utilisee)
        changer_page(((U.page >= NB_PAGES ? PAGE_REGLAGES : U.page) + NB_PAGES - 1) % NB_PAGES);
    if ((lache & KEY_R) && !U.epaule_utilisee)
        changer_page(((U.page >= NB_PAGES ? PAGE_REGLAGES : U.page) + 1) % NB_PAGES);
    if (appuye & KEY_X)
    {
        uint8_t *muet = muet_de(U.piste);
        *muet = !*muet;
        ui_message("%s %s", NOMS_PISTES[U.piste], *muet ? "coupée" : "rétablie");
    }
    if (appuye & KEY_Y)
        touche_y(true);
    if (lache & KEY_Y)
        touche_y(false);
    if (appuye & KEY_B)
    {
        int f = index_de(U.focus);
        if (U.page == PAGE_WIFI)
            changer_page(PAGE_REGLAGES);
        else if (U.page == PAGE_CLAVIER)
            appuyer(B_CLAVIER_ANNULER);
        else if (f >= 0 && W[f].genre == W_PAS)
            pas_de(W[f].id)->on = 0;
    }

    if (appuye & KEY_A)
    {
        U.a_tenu = true;
        U.a_utilise = false;
    }
    uint32_t dir = rep & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (dir)
    {
        int f = index_de(U.focus);
        if (U.a_tenu && (tenu & KEY_A) && f >= 0)
        {
            ajuster(&W[f], dir);
            U.a_utilise = true;
        }
        else
        {
            deplacer(dir);
        }
    }
    if (lache & KEY_A)
    {
        int f = index_de(U.focus);
        if (U.a_tenu && !U.a_utilise && f >= 0)
            activer(&W[f]);
        U.a_tenu = false;
    }

    tactile(appuye, tenu, lache);
    seq_piste_clavier(U.page == PAGE_ACCORDS ? PISTE_ACCORDS : U.piste);
    apprendre();

    // Les niveaux de sortie : la crête, qui retombe doucement.
    int cg, cd;
    synthe_cretes(&cg, &cd);
    U.ng = cg > U.ng ? cg : U.ng * 7 / 8;
    U.nd = cd > U.nd ? cd : U.nd * 7 / 8;
}

void ui_dessiner(int ecran)
{
    synthe_notes(U.notes);
    if (ecran == HAUT)
    {
        dessin_ecran(HAUT);
        // Une autre page : repartir d'un écran vide plutôt que dessiner deux fois.
        if (U.page != U.page_haut)
        {
            zones_oublier(HAUT);
            U.page_haut = U.page;
        }
        zones_debut();
        dessiner_haut();
        if (zones_changees())
        {
            zones_oublier(HAUT);
            zones_debut();
            dessiner_haut();
            zones_changees();
        }
        return;
    }

    dessin_ecran(BAS);
    // Une autre page, ou le message qui apparaît ou s'en va : tout redessiner.
    if (U.page != U.page_dessinee)
    {
        zones_oublier(BAS);
        U.page_dessinee = U.page;
    }

    for (int passe = 0; passe < 3; passe++)
    {
        zones_debut();
        nbW = 0;
        switch (U.page)
        {
            case PAGE_PAS: page_pas(); break;
            case PAGE_ACCORDS: page_accords(); break;
            case PAGE_SON: page_son(); break;
            case PAGE_REGLAGES: page_reglages(); break;
            case PAGE_CLAVIER: page_clavier(); break;
            default: page_wifi(); break;
        }
        entre_deux();
        barre_onglets();

        // D'autres éléments qu'au passage d'avant (groupe Osc/Filtre/Env/LFO,
        // piste, section) : tout redessiner.
        if (zones_changees())
        {
            zones_oublier(BAS);
            continue;
        }
        // Aucun élément choisi (page changée) : le premier utile, et on
        // redessine pour le montrer tout de suite.
        if (index_de(U.focus) < 0)
        {
            // De préférence le pas ou l'accord déjà choisi : changer de page ne
            // fait pas perdre la sélection.
            bool trouve = false;
            int prefere = U.page == PAGE_PAS ? index_de(cle(W_PAS, U.pas))
                          : (U.page == PAGE_ACCORDS ? index_de(cle(W_ACCORD, U.accord)) : -1);
            if (prefere >= 0)
            {
                choisir(&W[prefere]);
                trouve = true;
            }
            for (int i = 0; i < nbW && !trouve; i++)
            {
                int g = W[i].genre;
                if (g == W_PAS || g == W_ACCORD || g == W_CHAMP || g == W_AP || g == W_PROJET || g == W_TOUCHE)
                {
                    choisir(&W[i]);
                    trouve = true;
                }
            }
            if (trouve)
                continue;
        }
        break;
    }
}

void ui_init(projet_t *projet, config_t *config)
{
    P = projet;
    C = config;
    memset(&U, 0, sizeof(U));
    U.focus = -1;
    U.touche = -1;
    U.accueil = ACCUEIL_IMAGES;
    U.confirmer = -1;
    U.note_y = -1;
    U.page_dessinee = -1;
    U.page_haut = -1;
    U.octave_clavier = 2;
    U.choix = config->projet;
#ifdef MESURE
    U.page = PAGE_REGLAGES;     // la mesure du processeur, en haut
#endif
    keysSetRepeat(20, 5);
}

#ifdef ESSAI_HOTE
// Pour le banc d'essai (essais/interface.c)
int ui_essai_page(void) { return U.page; }
int ui_essai_section(void) { return U.section; }
int ui_essai_groupe(void) { return U.groupe; }
int ui_essai_piste(void) { return U.piste; }
int ui_essai_fut(void) { return U.fut; }
int ui_essai_pas(void) { return U.pas; }
int ui_essai_accord(void) { return U.accord; }
int ui_essai_nb_elements(void) { return nbW; }
const char *ui_essai_message(void) { return U.message_images > 0 ? U.message : ""; }
const char *ui_essai_nom_edite(void) { return U.nom_edite; }
int ui_essai_nb_projets(void) { return U.nb_liste; }

void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h)
{
    const widget_t *w = &W[i];
    *genre = w->genre;
    *id = w->id;
    *x = w->x;
    *y = w->y;
    *l = w->l;
    *h = w->h;
}

bool ui_essai_centre(int genre, int id, int *x, int *y)
{
    for (int i = 0; i < nbW; i++)
    {
        if (W[i].genre == genre && W[i].id == id)
        {
            *x = W[i].x + W[i].l / 2;
            *y = W[i].y + W[i].h / 2;
            return true;
        }
    }
    return false;
}
#endif
