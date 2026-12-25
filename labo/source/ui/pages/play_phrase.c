// TakoTakt Lab : la page play_phrase (fiche L16 ; YOURS, TRACK et DRONE, fiche T22).
//
// Planches : Play-Phrase (des oscillateurs), Note-Phrase-Yours, Note-Phrase-Track,
// Cloud-Phrase. Les phrases en haut, les notes de celle qu'on a choisie (la tête de
// lecture en blanc), puis ses cases.
//
//  - Des oscillateurs : CHORD, CHORDS, ARP, BASS, LEAD. Une prise : CHORDS à LEAD, YOURS
//    et TRACK, que la carte garde avec elle ; CLOUD et PAD : DRONE d'abord. L'accord tenu
//    y reste à Y. Une phrase réglée ailleurs qui n'a pas d'onglet ici joue quand même, et
//    l'écran du haut la nomme.
//  - YOURS : RECORD arme la prise, on joue sur KEYS, elle tourne. CLEAR l'efface.
//  - TRACK : la piste d'un projet de la carte, lu quand on le choisit (le geste fini),
//    jamais à chaque image. Le projet choisi donne son tempo à TEMPO. Ce que garde le son
//    est le nom du fichier ; PROJECT n'est que son rang dans la liste d'aujourd'hui.
//
// Une phrase se choisit à son onglet ; aux touches, la croix vers le haut
// depuis la première rangée de cases passe à la suivante. L'écran du haut dit
// la phrase ; pendant qu'on règle une case (stylet ou A tenu), il dit la case.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ds/carte.h"
#include "modele/phrase.h"
#include "modele/phrase_plus.h"
#include "modele/type.h"
#include "ui/attente.h"
#include "ui/pages.h"

// Les cases de chaque phrase
static const int16_t CASES[] =
{
    R_PLAY_KEY, R_PLAY_OCTAVE, R_PLAY_TEMPO, R_PLAY_VELOCITY, R_PLAY_LENGTH, R_PLAY_HOLD,
};
static const int16_t CASES_YOURS[] = { R_PLAY_BARS, R_PLAY_GRID, R_PLAY_TEMPO, R_PLAY_CLICK };
static const int16_t CASES_TRACK[] = { R_PLAY_PROJECT, R_PLAY_TRACK, R_PLAY_TEMPO, R_PLAY_OCTAVE };
static const int16_t CASES_DRONE[] =
{
    R_PLAY_KEY, R_PLAY_OCTAVE, R_PLAY_CHORD, R_PLAY_VELOCITY, R_PLAY_FADE, R_PLAY_HOLD,
};
#define NB(t) ((int)(sizeof(t) / sizeof((t)[0])))

// Les onglets
static const char *const MOTS[NB_PHRASES_TYPES] = { "CHORD", "CHORDS", "ARP", "BASS", "LEAD", "YOURS", "TRACK", "DRONE" };
static const uint8_t POUR_OSCILLATEURS[] = { PHRASE_CHORD, PHRASE_CHORDS, PHRASE_ARP, PHRASE_BASS, PHRASE_LEAD };
static const uint8_t POUR_UNE_PRISE[] = { PHRASE_CHORDS, PHRASE_ARP, PHRASE_BASS, PHRASE_LEAD, PHRASE_YOURS, PHRASE_TRACK };
static const uint8_t POUR_UNE_MATIERE[] = { PHRASE_DRONE, PHRASE_CHORDS, PHRASE_ARP, PHRASE_YOURS, PHRASE_TRACK };

static int onglets(const uint8_t **liste)
{
    int type = son()->source == SOURCE_PRISE ? son_valeur(R_TYPE) : -1;
    if (type < 0)
    {
        *liste = POUR_OSCILLATEURS;
        return NB(POUR_OSCILLATEURS);
    }
    if (type == TYPE_CLOUD || type == TYPE_PAD)
    {
        *liste = POUR_UNE_MATIERE;
        return NB(POUR_UNE_MATIERE);
    }
    *liste = POUR_UNE_PRISE;
    return NB(POUR_UNE_PRISE);
}

enum { B_CLEAR, B_RECORD };

#define ONGLET_Y 26
// Le dessin des notes : 240 × 46, un peu plus pour le dernier trait ; quatre zones.
#define NOTES_Y 50
#define NOTES_H 46
#define ZONES 4
#define ZONE_L (GRAPHE_L / ZONES)

// Ce que montre le dessin, pris dans tache : le son du moteur peut tourner
// pendant qu'on dessine.
static struct
{
    int phrase, etat;       // PHRASE_…, YOURS_…
    phrase_note_t notes[PHRASE_NOTES_MAX];
    int nb, longueur;
    int place;              // −1 : rien ne joue
    uint32_t sig;           // les notes
    int haut, bas;          // la plus aiguë et la plus grave
    int pas10;              // un demi-ton, en dixièmes de pixel
    bool vide, impossible;  // YOURS : rien à effacer ; ce son joue son motif ou sa boucle
} V;

// ---------------------------------------------------------------------------
// TRACK : les projets de la carte

#define PROJETS_MAX 64
static struct
{
    fiche_projet_lab_t liste[PROJETS_MAX];
    int nb;
    bool la;                    // la liste est lue
    bool neuve;                 // et pas encore accordée au son
    char vu[FICHIER_MAX];       // le projet du son à la dernière image
    int rang, piste;            // PROJECT et TRACK, de même
    bool perdu;                 // son projet n'est pas sur la carte
    bool a_lire, propose;       // la piste a changé ; le tempo du projet va à TEMPO
} C;

// Dans une case, un nom tient sur TEXTE_VALEUR − 1 octets, sans couper un caractère.
static const char *nom_projet(int i)
{
    static char nom[TEXTE_VALEUR];
    int n = 0;
    if (i >= 0 && i < C.nb)
        while (C.liste[i].nom[n] && n < TEXTE_VALEUR - 1)
        {
            nom[n] = C.liste[i].nom[n];
            n++;
        }
    if (n == TEXTE_VALEUR - 1 && ((unsigned char)C.liste[i].nom[n] & 0xC0) == 0x80)
    {
        while (n > 0 && ((unsigned char)nom[n - 1] & 0xC0) == 0x80)
            n--;
        n -= n > 0;
    }
    nom[n] = 0;
    return nom;
}

static void lister(void)
{
    C.nb = carte_projets(C.liste, PROJETS_MAX);
    C.la = C.neuve = true;
    reglage_projets_poser(nom_projet, C.nb);
}

static void oublier_projets(void)
{
    attente_oublier();
    C.la = false;
    reglage_projets_poser(NULL, 0);
}

static void choisir_projet(int i)
{
    detail_types_t *d = type_detail_ecrire();
    memset(d->projet, 0, sizeof(d->projet));
    snprintf(d->projet, sizeof(d->projet), "%s", C.liste[i].fichier);
    memcpy(C.vu, d->projet, sizeof(C.vu));
    C.rang = i;
    C.perdu = false;
    C.a_lire = C.propose = true;
}

static void suivre_projet(void)
{
    if (!C.la)
    {
        if (carte_compter_projets() > FICHIERS_VITE)
        {
            attente_demander("Loading…", lister);
            return;
        }
        lister();
    }
    const char *fichier = type_detail()->projet;
    if (C.neuve || memcmp(fichier, C.vu, sizeof(C.vu)))
    {
        // La liste, ou un autre son : PROJECT va au rang de celui du son.
        if (C.neuve)
            phrase_piste_oublier();
        C.neuve = false;
        memcpy(C.vu, fichier, sizeof(C.vu));
        int i = 0;
        while (i < C.nb && strcmp(C.liste[i].fichier, fichier))
            i++;
        C.perdu = fichier[0] && i == C.nb;
        // (Pas dans la liste, il reste où il est, à moins qu'elle soit plus courte.)
        son_regler(R_PLAY_PROJECT, i < C.nb ? i : son_valeur(R_PLAY_PROJECT));
        C.rang = son_valeur(R_PLAY_PROJECT);
        C.a_lire = true;
        C.propose = false;
        if (!fichier[0] && C.nb)
            choisir_projet(borner(C.rang, 0, C.nb - 1));        // rien de choisi : celui que montre la case
    }
    else if (son_valeur(R_PLAY_PROJECT) != C.rang && C.nb)
    {
        choisir_projet(borner(son_valeur(R_PLAY_PROJECT), 0, C.nb - 1));
        C.rang = son_valeur(R_PLAY_PROJECT);
    }
    if (son_valeur(R_PLAY_TRACK) != C.piste)
    {
        C.piste = son_valeur(R_PLAY_TRACK);
        C.a_lire = true;
    }
    if (!C.a_lire || k_stylet() || (keysHeld() & KEY_A))
        return;                 // la carte se lit le geste fini
    C.a_lire = false;
    if (type_detail()->projet[0])
        type_detail_ecrire()->piste = (uint8_t)C.piste;
    phrase_piste_ouvrir();
    if (C.propose && phrase_piste_tempo())
        son_regler(R_PLAY_TEMPO, phrase_piste_tempo());
    C.propose = false;
}

// ---------------------------------------------------------------------------
// Ce que dit l'écran du haut

static void dire(const char *valeur, const char *l1, const char *l2, const char *l3)
{
    haut_dire("PHRASE", valeur, "", l1, l2, l3, -1);
}

static void dire_yours(void)
{
    static const char *const DUREES[] = { "for one bar. It loops,", "for two bars. It loops,", "for four bars. It loops," };
    if (V.etat == YOURS_ARMEE)
        dire("Yours", "Now play on KEYS: the", "first note starts it.", "");
    else if (V.etat == YOURS_PRISE)
        haut_dire("PHRASE", "Yours", "", "Recording. At the end", "it loops by itself.", "", 1000 * borner(V.place, 0, V.longueur) / V.longueur);
    else
        dire("Yours", "RECORD, then play KEYS", DUREES[borner(son_valeur(R_PLAY_BARS), 0, 2)], "and is saved with it.");
}

static void dire_track(void)
{
    char valeur[24], de[2 * NOM_MAX];
    snprintf(valeur, sizeof(valeur), "Track %d", son_valeur(R_PLAY_TRACK) + 1);
    if (!C.la)
        dire(valeur, "Reading the projects", "of the card.", "");
    else if (!C.nb)
        dire(valeur, "No project on the card.", "Save one in", "TakoTakt DS.");
    else if (C.perdu)
        dire(valeur, "The project of this", "sound is not on the", "card. Choose another.");
    else
    {
        // Le nom, coupé à ce que la valeur en grand lui laisse.
        char nom[NOM_MAX];
        snprintf(nom, sizeof(nom), "%s", phrase_piste_projet());
        const int place = LARGE - k_largeur(F_GRANDE, valeur) - 8;
        for (;;)
        {
            snprintf(de, sizeof(de), "From %s, on the card:", nom);
            int n = (int)strlen(nom);
            if (!n || k_largeur(F_PETITE, de) <= place)
                break;
            do
                nom[--n] = 0;
            while (n > 0 && ((unsigned char)phrase_piste_projet()[n] & 0xC0) == 0x80);
        }
        if (V.nb)
            dire(valeur, de, "the notes this sound", "is going to play.");
        else
            dire(valeur, de, "no notes here on", "this track.");
    }
}

static void dire_phrase(void)
{
    char accords[PHRASE_TEXTE];
    switch (V.phrase)
    {
        case PHRASE_YOURS: dire_yours(); break;
        case PHRASE_TRACK: dire_track(); break;
        case PHRASE_DRONE:
            if (son()->source == SOURCE_PRISE && son_valeur(R_TYPE) == TYPE_CLOUD)
                dire("Drone", "One chord, held. The", "cloud moves inside it:", "hear it breathe.");
            else
                dire("Drone", "One chord, held.", "It comes in slowly:", "hear it breathe.");
            break;
        default:
            phrase_accords(accords);
            dire(REGLAGES[R_PLAY_PHRASE].choix[V.phrase], accords, "START plays and stops.", "Y: one chord, any time.");
            break;
    }
}

// ---------------------------------------------------------------------------

static page_t PAGE_;

// Les cases de la phrase choisie ; aucune pendant qu'on lit la carte.
static void poser_cases(void)
{
    const int16_t *cases = CASES;
    int nb = NB(CASES);
    switch (son_valeur(R_PLAY_PHRASE))
    {
        case PHRASE_YOURS: cases = CASES_YOURS; nb = NB(CASES_YOURS); break;
        case PHRASE_TRACK: cases = CASES_TRACK; nb = NB(CASES_TRACK); break;
        case PHRASE_DRONE: cases = CASES_DRONE; nb = NB(CASES_DRONE); break;
        default: break;
    }
    PAGE_.cases = cases;
    PAGE_.nb_cases = (uint8_t)(attente_en_cours() ? 0 : nb);
    if (page_focus() < 0)
        page_focus_poser(0);
}

static void relever(void)
{
    V.phrase = son_valeur(R_PLAY_PHRASE);
    V.etat = yours_etat();
    V.vide = phrase_yours_vide();
    int type = son()->source == SOURCE_PRISE ? son_valeur(R_TYPE) : -1;
    V.impossible = type == TYPE_KIT || type == TYPE_LOOP;
    V.nb = phrase_notes(V.notes, PHRASE_NOTES_MAX);
    V.longueur = phrase_longueur();
    V.place = phrase_place();
    V.haut = 0;
    V.bas = 127;
    uint32_t g = sig(sig(1, (uint32_t)V.phrase), (uint32_t)V.longueur);
    for (int i = 0; i < V.nb; i++)
    {
        const phrase_note_t *n = &V.notes[i];
        V.haut = n->note > V.haut ? n->note : V.haut;
        V.bas = n->note < V.bas ? n->note : V.bas;
        g = sig(sig(sig(g, (uint32_t)n->debut), (uint32_t)n->fin), n->note);
    }
    V.sig = g;
    // L'étendue de la phrase tient dans 36 pixels ; un demi-ton, 2,2 au plus (2,8 pour
    // YOURS et 4 pour TRACK, comme leurs planches).
    int plus = V.phrase == PHRASE_YOURS ? 28 : V.phrase == PHRASE_TRACK ? 40 : 22, etendue = V.nb ? V.haut - V.bas : 0;
    V.pas10 = etendue * plus > 360 ? 360 / etendue : plus;
}

static void tache(void)
{
    attente_tache();
    if (son_valeur(R_PLAY_PHRASE) != PHRASE_TRACK)
    {
        if (C.la || attente_en_cours())
            oublier_projets();
    }
    else if (!attente_en_cours())
        suivre_projet();
    poser_cases();
    relever();

    // En haut : la phrase, sauf pendant qu'on règle une case.
    const stylet_t *s = k_stylet();
    if ((s && s->genre == CIBLE_CASE) || (keysHeld() & KEY_A))
        haut_taire();
    else
        dire_phrase();
}

static int rangee(int note)
{
    return 23 - (2 * note - V.haut - V.bas) * V.pas10 / 20;
}

static int colonne(int impulsion)
{
    return impulsion * GRAPHE_L / V.longueur;
}

// Les traits : les mesures ; les noires quand elles ont la place (dans quatre mesures de
// YOURS, toutes les deux).
static void traits(int *pas, int *mesure)
{
    *pas = ZONE_L;
    *mesure = GRAPHE_L;
    if (V.phrase == PHRASE_YOURS)
    {
        *mesure = GRAPHE_L * PHRASE_MESURE / V.longueur;
        *pas = *mesure == GRAPHE_L ? ZONE_L : ZONE_L / 2;
    }
}

// Un quart du dessin : ses traits, les notes qui le traversent, la tête.
static void dessiner_zone(int m)
{
    const bool ici = V.phrase < NB_PHRASES;         // les phrases d'ici : la mesure en cours en blanc
    int x0 = m * ZONE_L, l = ZONE_L + (m == ZONES - 1);
    int tete = V.place >= 0 ? borner(colonne(V.place), 0, GRAPHE_L - 1) : -1;
    if (tete < x0 || tete >= x0 + l)
        tete = -1;
    bool joue = ici && tete >= 0;
    if (!k_zone(K_CLE(1 + m), sig(sig(V.sig, (uint32_t)m), (uint32_t)tete)))
        return;
    decoupe_t d = d_clip_lire();
    d_clip_et(GRAPHE_X + x0, NOTES_Y, l, NOTES_H);
    k_effacer(GRAPHE_X + x0, NOTES_Y, l, NOTES_H);
    int pas, mesure;
    traits(&pas, &mesure);
    for (int x = 0; x <= GRAPHE_L; x += pas)
        d_rect(GRAPHE_X + x, NOTES_Y, 1, NOTES_H, x % mesure == 0 ? K_MARQUE : K_FILET);
    const bool large = ici || V.phrase == PHRASE_DRONE;
    for (int i = 0; i < V.nb; i++)
    {
        const phrase_note_t *n = &V.notes[i];
        int a = colonne(n->debut) + (large ? 2 : 1), b = colonne(n->fin) - (large ? 3 : 1);
        if (b < a + 1)
            b = a + 1;
        d_rect(GRAPHE_X + a, NOTES_Y + rangee(n->note), b - a, 2, joue ? K_BLANC : K_TEXTE);
    }
    if (tete >= 0)
        d_rect(GRAPHE_X + tete, NOTES_Y, 1, NOTES_H, K_BLANC);
    d_clip_remettre(d);
}

static bool en_prise(void)
{
    return V.etat == YOURS_ARMEE || V.etat == YOURS_PRISE;
}

static void dessiner_yours(void)
{
    k_bouton(B_CLEAR, 8, 138, 56, 18, "CLEAR", V.vide ? BOUTON_POINTILLE : BOUTON_CONTOUR);
    if (k_zone(K_CLE(8), sig(8, (uint32_t)V.etat)))
    {
        k_effacer(66, 140, 120, 14);
        k_texte_centre(64, 143, 124, F_CAP, K_SECOND,
                       V.etat == YOURS_ARMEE ? "NOW PLAY ON KEYS" : V.etat == YOURS_PRISE ? "RECORDING" : "THEN PLAY ON KEYS");
    }
    k_bouton(B_RECORD, 188, 138, 60, 18, en_prise() ? "STOP" : "RECORD", V.impossible ? BOUTON_POINTILLE : BOUTON_PLEIN);
}

static void dessiner(void)
{
    if (attente_en_cours())
    {
        attente_dessiner("ON THE CARD");
        return;
    }
    const uint8_t *liste;
    int n = onglets(&liste), l = LARGE / n;
    for (int i = 0; i < n; i++)
        k_onglet(liste[i], MARGE + i * l, ONGLET_Y, l, CIBLE_MIN_H, MOTS[liste[i]], liste[i] == V.phrase);
    for (int m = 0; m < ZONES; m++)
        dessiner_zone(m);
    if (V.phrase == PHRASE_YOURS)
        dessiner_yours();
    else if (V.phrase == PHRASE_TRACK && k_zone(K_CLE(9), sig(9, C.nb != 0)))
    {
        k_effacer(MARGE, 136, LARGE, 20);
        k_texte(MARGE, 140, F_TEXTE, K_SECOND, C.nb ? "Only read: the project never changes." : "No project on the card.");
    }
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_ONGLET && k_appui(s, CIBLE_ONGLET, s->id))
        son_regler(R_PLAY_PHRASE, s->id);
    else if (k_appui(s, CIBLE_BOUTON, B_CLEAR))
        phrase_effacer();
    else if (k_appui(s, CIBLE_BOUTON, B_RECORD))
    {
        if (en_prise())
            phrase_arreter();
        else
            phrase_enregistrer();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    if (attente_en_cours())
        return KEY_TOUTES;
    // Vers le haut depuis la première rangée : la phrase suivante.
    int place = page_focus();
    if ((appuyees & KEY_UP) && !(tenues & KEY_A) && place >= 0 && place < 4)
    {
        const uint8_t *liste;
        int n = onglets(&liste), i = 0;
        while (i < n && liste[i] != son_valeur(R_PLAY_PHRASE))
            i++;
        son_regler(R_PLAY_PHRASE, liste[i < n ? (i + 1) % n : 0]);
        return KEY_UP;
    }
    return 0;
}

static void ouvrir(void)
{
    // Un nuage : ses grains, et l'accord (Cloud-Phrase).
    if (son()->source == SOURCE_PRISE && son_valeur(R_TYPE) == TYPE_CLOUD)
        haut_vue("cloud");
    C.piste = -1;
    poser_cases();
}

static page_t PAGE_ =
{
    .nom = "play_phrase",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "PHRASE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "niveau",
    .quoi = { "What START plays while", "you set the sound.", "Y plays one chord." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = oublier_projets,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
