// Synthé DS : essais du cœur sur le Mac (make -C essais).
//
// Vérifie les accords, le synthé (aucun préréglage muet ni saturé, filtre
// stable), le séquenceur (horloge interne, swing, horloge externe), le MIDI
// réseau (deux sessions reliées l'une à l'autre) et la relecture d'un projet.
// Écrit aussi essais/demo.wav : 16 secondes du morceau de démonstration.
// « ./essais tekno » écrit seulement essais/tekno-1.sds à tekno-4.sds et leurs
// .wav : quatre projets de tekno, chacun recopié de quatre mesures d'un
// morceau mesuré.
// « ./essais prereglages » écrit seulement essais/prereglages/ : chaque
// préréglage sur une courte phrase, pour l'écouter.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <stddef.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#include "../source/coeur/accords.h"
#include "../source/coeur/batterie.h"
#include "../source/coeur/ensemble.h"
#include "../source/coeur/envoi.h"
#include "../source/coeur/projet.h"
#include "../source/coeur/rtpmidi.h"
#include "../source/coeur/sequenceur.h"
#include "../source/coeur/synthe_interne.h"     // diviser_ffffffff
#include "../source/coeur/synthe.h"
#include "../source/ds/horloge_calcul.h"

static int echecs, essais;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[essai] %s\n", t);
}

// Les vraies trames du son par seconde (commun.h) : 32 728,5.
#define TRAMES_S ((double)HORLOGE_BUS / TOPS_PAR_TRAME)

// Accords

static void essai_accords(void)
{
    titre("accords");
    accord_t a = { 0, 2, 0, 0, 3, 4 };    // C7, C3
    uint8_t n[NOTES_ACCORD_MAX];
    int c = accord_notes(&a, n);
    VERIFIER(c == 4 && n[0] == 60 && n[1] == 64 && n[2] == 67 && n[3] == 70,
             "C7 = %d notes %d %d %d %d", c, n[0], n[1], n[2], n[3]);
    char nom[24];
    accord_nom(&a, nom);
    VERIFIER(strcmp(nom, "C7") == 0, "nom %s", nom);

    a.renv = 1;
    c = accord_notes(&a, n);
    VERIFIER(n[0] == 64 && n[3] == 72, "C7/E : %d … %d", n[0], n[3]);
    accord_nom(&a, nom);
    VERIFIER(strcmp(nom, "C7/E") == 0, "nom %s", nom);

    a.renv = 0;
    a.voicing = 1;      // drop 2 : G descend
    c = accord_notes(&a, n);
    VERIFIER(n[0] == 55 && n[1] == 60, "drop 2 : %d %d", n[0], n[1]);
    a.voicing = 3;      // + basse
    c = accord_notes(&a, n);
    VERIFIER(c == 5 && n[0] == 48, "+basse : %d notes, %d", c, n[0]);

    // Degrés de Do majeur
    static const char *const triades[7] = { "C", "Dm", "Em", "F", "G", "Am", "Bdim" };
    static const char *const septiemes[7] = { "Cmaj7", "Dm7", "Em7", "Fmaj7", "G7", "Am7", "Bm7b5" };
    for (int d = 0; d < 7; d++)
    {
        accord_t x = { 0, 0, 0, 0, 3, 4 };
        accord_degre(0, 0, d, false, &x);
        accord_nom(&x, nom);
        VERIFIER(strcmp(nom, triades[d]) == 0, "degré %d : %s", d + 1, nom);
        accord_degre(0, 0, d, true, &x);
        accord_nom(&x, nom);
        VERIFIER(strcmp(nom, septiemes[d]) == 0, "degré %d en septième : %s", d + 1, nom);
    }
    char deg[12];
    texte_degre(0, 6, false, deg);
    VERIFIER(strcmp(deg, "vii°") == 0, "vii° : %s", deg);
    texte_degre(0, 4, true, deg);
    VERIFIER(strcmp(deg, "V7") == 0, "V7 : %s", deg);
    texte_degre(1, 0, false, deg);
    VERIFIER(strcmp(deg, "i") == 0, "i : %s", deg);

    // Reconnaître
    accord_t r = { 0 };
    uint8_t do_mi[3] = { 64, 67, 72 };
    VERIFIER(accord_reconnaitre(do_mi, 3, &r) && r.fond == 0 && r.qualite == 0 && r.renv == 1,
             "C/E reconnu : fond %d qualité %d renv %d", r.fond, r.qualite, r.renv);
    c = accord_notes(&r, n);
    VERIFIER(n[0] == 64, "C/E rejoué : basse %d", n[0]);
    uint8_t lam7[4] = { 57, 60, 64, 67 };
    VERIFIER(accord_reconnaitre(lam7, 4, &r) && r.fond == 9 && r.qualite == 4 && r.renv == 0,
             "Am7 reconnu : fond %d qualité %d", r.fond, r.qualite);
    uint8_t do6[4] = { 48, 64, 67, 69 };
    VERIFIER(accord_reconnaitre(do6, 4, &r) && r.fond == 0 && r.qualite == 12,
             "C6 (basse C) : fond %d qualité %d", r.fond, r.qualite);
    uint8_t bruit[3] = { 60, 61, 62 };
    VERIFIER(!accord_reconnaitre(bruit, 3, &r), "trois demi-tons ne font pas un accord");

    texte_note(60, nom);
    VERIFIER(strcmp(nom, "C3") == 0, "MIDI 60 = %s", nom);
    VERIFIER(gamme_contient(69, 0, 0) && !gamme_contient(61, 0, 0), "gamme de C");
    VERIFIER(gamme_proche(61, 0, 0, 1) == 62, "C# monte à D");
}

// Synthé

typedef struct
{
    double rms, crete, moyenne;
    int satures;
} mesure_t;

static mesure_t rendre(int trames, int16_t *garder)
{
    mesure_t m = { 0 };
    int16_t bloc[BLOC * 2];
    double somme = 0, carres = 0;
    for (int t = 0; t < trames; t += BLOC)
    {
        synthe_bloc(bloc);
        for (int i = 0; i < BLOC * 2; i++)
        {
            double x = bloc[i] / 32768.0;
            somme += x;
            carres += x * x;
            if (fabs(x) > m.crete)
                m.crete = fabs(x);
            if (bloc[i] >= 32767 || bloc[i] <= -32768)
                m.satures++;
        }
        if (garder)
            memcpy(garder + t * 2, bloc, sizeof(bloc));
    }
    m.rms = sqrt(carres / (trames * 2));
    m.moyenne = somme / (trames * 2);
    return m;
}

static void essai_synthe(void)
{
    // L'écran reconnaît un préréglage à ses réglages (Son, Live : volume, pano
    // et écho à part) et le retrouve par son nom (prereglage_nomme).
    titre("préréglages : noms uniques, réglages dans leurs bornes, deux sons jamais pareils");
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        const prereglage_t *a = &PREREGLAGES[i];
        VERIFIER(prereglage_nomme(a->nom) == i, "%s : le nom est déjà pris par %s", a->nom,
                 PREREGLAGES[prereglage_nomme(a->nom)].nom);
        VERIFIER(strlen(a->nom) > 0 && strlen(a->nom) <= 13, "« %s » : nom vide ou trop long", a->nom);
        for (int k = 0; k < NB_PARAMS; k++)
            VERIFIER(a->patch.p[k] <= PARAMS[k].max, "%s : %s à %d (au plus %d)", a->nom, PARAMS[k].nom,
                     a->patch.p[k], PARAMS[k].max);
        for (int j = 0; j < i; j++)
        {
            bool pareil = true;
            for (int k = 0; k < NB_PARAMS && pareil; k++)
                pareil = k == P_VOLUME || k == P_PAN || k == P_ECHO || a->patch.p[k] == PREREGLAGES[j].patch.p[k];
            VERIFIER(!pareil, "%s et %s : le même son", a->nom, PREREGLAGES[j].nom);
        }
    }

    titre("synthé : chaque préréglage sonne, sans saturer");
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        synthe_init();
        synthe_echo(FREQ_ECH / 4, 0, 0);
        synthe_patch(0, &PREREGLAGES[i].patch);
        int notes[4] = { 57, 60, 64, 67 };
        for (int j = 0; j < 4; j++)
            synthe_note_on(0, notes[j], 100);
        // Le premier huitième de seconde à part : une percussion est finie
        // bien avant la seconde.
        mesure_t m0 = rendre(FREQ_ECH / 8, NULL), m = rendre(FREQ_ECH * 7 / 8, NULL);
        for (int j = 0; j < 4; j++)
            synthe_note_off(0, notes[j]);
        mesure_t fin = rendre(FREQ_ECH * 12, NULL);
        double moyenne = (m0.moyenne + 7 * m.moyenne) / 8;
        printf("  %-12s rms %.3f puis %.3f crête %.3f moyenne %+.4f\n", PREREGLAGES[i].nom, m0.rms, m.rms,
               fmax(m0.crete, m.crete), moyenne);
        VERIFIER(fmax(m0.rms, m.rms) > 0.02, "%s : trop faible (rms %.4f)", PREREGLAGES[i].nom, fmax(m0.rms, m.rms));
        VERIFIER(m0.satures + m.satures < FREQ_ECH / 100, "%s : %d échantillons saturés", PREREGLAGES[i].nom,
                 m0.satures + m.satures);
        VERIFIER(fabs(moyenne) < 0.02, "%s : composante continue %.4f", PREREGLAGES[i].nom, moyenne);
        VERIFIER(synthe_voix_actives() == 0, "%s : %d voix encore actives 12 s après", PREREGLAGES[i].nom,
                 synthe_voix_actives());
        VERIFIER(fin.rms < 0.05, "%s : la relâche ne s'éteint pas", PREREGLAGES[i].nom);
    }

    titre("synthé : filtre stable, résonance au maximum, coupure balayée");
    for (int type = 0; type < 3; type++)
    {
        synthe_init();
        synthe_echo(100, 0, 0);
        synthe_param(0, P_FILTRE, type);
        synthe_param(0, P_RESO, 127);
        synthe_param(0, P_AS, 127);
        synthe_param(0, P_SATURATION, 127);
        synthe_note_on(0, 36, 127);
        synthe_note_on(0, 96, 127);
        double crete = 0;
        for (int c = 0; c <= 127; c += 4)
        {
            synthe_param(0, P_COUPURE, c);
            mesure_t m = rendre(FREQ_ECH / 16, NULL);
            if (m.crete > crete)
                crete = m.crete;
        }
        mesure_t m = rendre(FREQ_ECH / 4, NULL);
        VERIFIER(m.rms < 0.95, "filtre %d : instable (rms %.3f)", type, m.rms);
        VERIFIER(m.rms > 0.001, "filtre %d : muet", type);
    }

    titre("synthé : polyphonie, vol de voix, mono et legato");
    synthe_init();
    // La basse et la mélodie sont monophoniques : l'arpège seul prend plus
    // de voix qu'il n'y en a.
    for (int n = 40; n < 40 + 3 * (NB_VOIX + 2); n++)
        synthe_note_on(1 + (n % 3), n, 90);
    VERIFIER(synthe_voix_actives() == NB_VOIX, "%d voix au lieu de %d", synthe_voix_actives(), NB_VOIX);
    // Le pied de l'écran du haut colore les voix par piste : chacune compte.
    int par_piste[NB_PISTES];
    int total = synthe_voix_par_piste(par_piste);
    VERIFIER(total == NB_VOIX && par_piste[0] == 0 && par_piste[1] + par_piste[2] + par_piste[3] == NB_VOIX
             && par_piste[1] > 0 && par_piste[2] > 0 && par_piste[3] > 0,
             "voix par piste : %d (%d, %d, %d, %d)", total, par_piste[0], par_piste[1], par_piste[2], par_piste[3]);
    synthe_silence();
    synthe_param(2, P_JEU, 2);
    synthe_note_on(2, 60, 100);
    synthe_note_on(2, 64, 100);
    VERIFIER(synthe_voix_actives() == 1, "legato : %d voix", synthe_voix_actives());
    synthe_note_off(2, 64);
    uint8_t notes[128];
    synthe_notes(notes);
    VERIFIER(notes[60] == 3, "legato : revient au C tenu");
    synthe_note_off(2, 60);
    synthe_notes(notes);
    VERIFIER(notes[60] == 0, "legato : relâché");

    char t[16];
    synthe_texte_valeur(P_AA, 0, t);
    VERIFIER(strcmp(t, "1,0ms") == 0, "attaque 0 = %s", t);
    synthe_texte_valeur(P_AA, 127, t);
    VERIFIER(strcmp(t, "10s") == 0, "attaque 127 = %s", t);
    synthe_texte_valeur(P_DEMITONS, 12, t);
    VERIFIER(strcmp(t, "-12") == 0, "demi-tons = %s", t);
}

// Séquenceur

static projet_t P;

typedef struct
{
    int notes[NB_PISTES];
    int horloges, departs, arrets;
    uint32_t trame_note[64];
    int nb_trames;
} compte_t;

static void compter_midi(compte_t *c)
{
    uint8_t b[512];
    int n;
    while ((n = seq_midi_a_envoyer(b, sizeof(b))) > 0)
    {
        for (int i = 0; i < n;)
        {
            uint8_t st = b[i];
            if (st == 0xF8) { c->horloges++; i++; continue; }
            if (st == 0xFA) { c->departs++; i++; continue; }
            if (st == 0xFC) { c->arrets++; i++; continue; }
            if ((st & 0xF0) == 0x90 && b[i + 2])
            {
                int canal = st & 15;
                if (canal < NB_PISTES)
                    c->notes[canal]++;
                if (canal == PISTE_MELODIE && c->nb_trames < 64)
                    c->trame_note[c->nb_trames++] = moteur_trames();
            }
            i += 3;
        }
    }
}

// Les débuts de notes de la piste Mélodie, à leur trame exacte (l'heure que
// porte chaque message MIDI).
static int notes_datees(uint32_t *trames, int max)
{
    midi_horodate_t e;
    int n = 0;
    while (seq_midi_horodate(&e))
        if ((e.m[0] & 0xF0) == 0x90 && (e.m[0] & 15) == PISTE_MELODIE && e.n == 3 && e.m[2] && n < max)
            trames[n++] = e.trame;
    return n;
}

// Le jeu (Poly, Mono, Legato) changé sous des notes tenues.

// Les notes tenues d'une piste, dans l'ordre des hauteurs, sur 128 octets ;
// rend leur nombre, et dans *voix celui de leurs voix.
static int tenues_de(int piste, uint8_t notes[128], int *voix)
{
    int n = 0;
    memset(notes, 0, 128);
    *voix = 0;
    for (int i = 0; i < NB_VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE && S.voix[i].piste == piste)
        {
            n += !notes[S.voix[i].note];
            notes[S.voix[i].note] = 1;
            ++*voix;
        }
    return n;
}

static bool seule_tenue(int piste, int note, int voix)
{
    uint8_t n[128];
    int v;
    return tenues_de(piste, n, &v) == 1 && n[note] && v == voix;
}

static bool rien_de_tenu(int piste)
{
    uint8_t n[128];
    int v;
    return tenues_de(piste, n, &v) == 0;
}

static void blocs(int n)
{
    int16_t bloc[BLOC * 2];
    while (n-- > 0)
        synthe_bloc(bloc);
}

// Le changement, par le réglage seul ou par un son entier.
static void donner_jeu(int piste, int jeu, bool entier)
{
    if (entier)
    {
        patch_t p = *synthe_lire_patch(piste);
        p.p[P_JEU] = (uint8_t)jeu;
        synthe_patch(piste, &p);
    }
    else
    {
        synthe_param(piste, P_JEU, jeu);
    }
}

static void essai_changer_jeu(void)
{
    static const int ACCORD[3] = { 60, 64, 67 };
    static const int ORDRES[6][3] = { { 0, 1, 2 }, { 0, 2, 1 }, { 1, 0, 2 }, { 1, 2, 0 }, { 2, 0, 1 }, { 2, 1, 0 } };
    uint8_t n[128];
    int v;

    titre("synthé : Poly vers Mono ou Legato sous un accord tenu, la dernière note reste, rien ne sonne sans fin");
    // Par le réglage ou par un son entier, de une à trois voix par note, sur
    // la piste elle-même ou sur une autre qui joue le son de la première (un
    // seul instrument), les trois notes relâchées dans chaque ordre.
    for (int cas = 0; cas < 2 * 2 * 2 * 3 * 6; cas++)
    {
        int jeu = cas & 1 ? JEU_LEGATO : JEU_MONO;
        bool entier = cas >> 1 & 1, solo = cas >> 2 & 1;
        int uni = (cas >> 3) % 3, piste = solo ? 2 : 0;
        const int *ordre = ORDRES[(cas >> 3) / 3];
        synthe_init();
        synthe_solo(solo);
        synthe_param(0, P_JEU, JEU_POLY);
        synthe_param(0, P_UNISSON, uni);
        synthe_param(0, P_AA, 0);
        synthe_param(0, P_AR, 0);
        for (int i = 0; i < 3; i++)
            synthe_note_on(piste, ACCORD[i], 100);
        blocs(50);
        donner_jeu(0, jeu, entier);
        VERIFIER(seule_tenue(piste, 67, uni + 1), "cas %d : au changement, pas la dernière note seule", cas);
        // Chaque note lâchée : la dernière encore tenue s'entend, sans attaque.
        bool la[3] = { true, true, true };
        int relancees = 0;
        for (int i = 0; i < 3; i++)
        {
            synthe_note_off(piste, ACCORD[ordre[i]]);
            la[ordre[i]] = false;
            int reste = la[2] ? 2 : (la[1] ? 1 : (la[0] ? 0 : -1));
            VERIFIER(reste < 0 ? rien_de_tenu(piste) : seule_tenue(piste, ACCORD[reste], uni + 1),
                     "cas %d : après %d relâchées, pas la bonne note", cas, i + 1);
            for (int k = 0; k < NB_VOIX_MAX; k++)
                relancees += S.voix[k].etat == VOIX_TENUE && S.voix[k].etape_a == ETAPE_ATTAQUE;
        }
        VERIFIER(relancees == 0, "cas %d : une note relancée", cas);
        blocs(3000);
        VERIFIER(synthe_voix_actives() == 0, "cas %d : %d voix sonnent sans fin", cas, synthe_voix_actives());
    }

    titre("synthé : Mono ou Legato vers Poly, la note entendue continue seule, jusqu'à son relâché");
    for (int cas = 0; cas < 8; cas++)
    {
        int jeu = cas & 1 ? JEU_LEGATO : JEU_MONO, piste = cas & 4 ? 1 : 0;
        synthe_init();
        synthe_solo(piste != 0);
        synthe_param(0, P_JEU, jeu);
        synthe_param(0, P_AR, 0);
        for (int i = 0; i < 3; i++)
            synthe_note_on(piste, ACCORD[i], 100);
        blocs(50);
        donner_jeu(0, JEU_POLY, cas & 2);
        VERIFIER(seule_tenue(piste, 67, 1), "cas %d : au changement", cas);
        synthe_note_off(piste, 64);
        VERIFIER(seule_tenue(piste, 67, 1), "cas %d : une note muette relâchée", cas);
        synthe_note_on(piste, 72, 100);
        VERIFIER(tenues_de(piste, n, &v) == 2 && n[67] && n[72], "cas %d : une note de plus", cas);
        synthe_note_off(piste, 72);
        // Un aller et retour : les notes encore tenues ne sont pas oubliées.
        donner_jeu(0, jeu, cas & 2);
        synthe_note_off(piste, 67);
        VERIFIER(seule_tenue(piste, 60, 1), "cas %d : revenu en mono, la note tenue ne revient pas", cas);
        donner_jeu(0, JEU_POLY, cas & 2);
        synthe_note_off(piste, 60);
        blocs(3000);
        VERIFIER(synthe_voix_actives() == 0, "cas %d : %d voix sonnent sans fin", cas, synthe_voix_actives());
    }

    titre("synthé : de Mono à Legato, ou d'un son mono à un autre, les notes tenues restent connues");
    for (int cas = 0; cas < 4; cas++)
    {
        synthe_init();
        synthe_param(0, P_JEU, cas & 1 ? JEU_LEGATO : JEU_MONO);
        synthe_param(0, P_UNISSON, 2);
        synthe_note_on(0, 48, 100);
        synthe_note_on(0, 50, 100);
        blocs(10);
        donner_jeu(0, cas & 1 ? JEU_MONO : JEU_LEGATO, cas & 2);
        synthe_note_off(0, 50);
        VERIFIER(seule_tenue(0, 48, 3), "cas %d : pas de retour à la note tenue", cas);
        // Moins de voix par note : celles en trop se relâchent.
        synthe_param(0, P_UNISSON, 0);
        VERIFIER(seule_tenue(0, 48, 1), "cas %d : l'unisson réduit laisse des voix", cas);
        synthe_note_on(0, 55, 100);
        VERIFIER(seule_tenue(0, 55, 1), "cas %d : deux notes en mono", cas);
        synthe_note_off(0, 55);
        synthe_note_off(0, 48);
        VERIFIER(rien_de_tenu(0), "cas %d : encore tenue", cas);
    }

    titre("synthé : un seul instrument, le jeu d'une autre piste que la première ne change rien");
    synthe_init();
    synthe_solo(true);
    synthe_param(0, P_JEU, JEU_LEGATO);
    synthe_note_on(2, 60, 100);
    synthe_note_on(2, 64, 100);
    donner_jeu(2, JEU_MONO, false);
    donner_jeu(2, JEU_POLY, true);
    synthe_note_off(2, 64);
    VERIFIER(seule_tenue(2, 60, 1), "pas de retour à la note tenue");
    synthe_note_off(2, 60);
    VERIFIER(rien_de_tenu(2), "encore tenue");

    titre("synthé : vers Mono, une note qui s'éteint encore ne prend pas la place de celle qui est tenue");
    synthe_init();
    synthe_param(0, P_JEU, JEU_POLY);
    synthe_param(0, P_AR, 100);
    synthe_note_on(0, 60, 100);
    synthe_note_on(0, 64, 100);
    blocs(200);
    synthe_note_off(0, 64);
    blocs(5);
    synthe_param(0, P_JEU, JEU_MONO);
    VERIFIER(seule_tenue(0, 60, 1) && synthe_voix_actives() == 2, "au changement : %d voix", synthe_voix_actives());
    synthe_note_on(0, 67, 100);
    VERIFIER(seule_tenue(0, 67, 1), "deux notes en mono");
    synthe_note_off(0, 67);
    synthe_note_off(0, 60);
    VERIFIER(rien_de_tenu(0), "encore tenue");

    titre("synthé : une voix d'un unisson mono prise par une autre piste, les autres se relâchent");
    synthe_init();
    synthe_param(1, P_JEU, JEU_MONO);
    synthe_param(1, P_UNISSON, 1);
    synthe_param(1, P_AR, 0);
    synthe_param(0, P_JEU, JEU_POLY);
    synthe_param(0, P_UNISSON, 0);
    synthe_param(0, P_AR, 0);
    synthe_note_on(1, 40, 100);
    for (int i = 0; i < NB_VOIX - 1; i++)
        synthe_note_on(0, 50 + i, 100);
    VERIFIER(seule_tenue(1, 40, 1), "la voix n'est pas prise : l'essai ne vérifie rien");
    synthe_note_off(1, 40);
    VERIFIER(rien_de_tenu(1), "l'autre voix de l'unisson reste tenue");
    synthe_relacher_tout();
    blocs(3000);
    VERIFIER(synthe_voix_actives() == 0, "%d voix sonnent sans fin", synthe_voix_actives());

    titre("synthé : un son réglé sans voix, comme sur la box, qui n'appelle pas synthe_init");
    synthe_init();
    voix_t *voix = S.voix;
    S.voix = NULL;
    donner_jeu(0, JEU_MONO, false);
    synthe_param(0, P_UNISSON, 2);
    donner_jeu(0, JEU_LEGATO, true);
    S.voix = voix;
    VERIFIER(synthe_lire_patch(0)->p[P_JEU] == JEU_LEGATO, "le jeu n'est pas pris");

    titre("synthé : jeu, unisson, sons et notes au hasard : seules les touches tenues sonnent, une par piste en mono");
    uint32_t h = 0x7A3C1E5Du;
#define TIRER(max) ((int)(hasard_suivant(&h) % (uint32_t)(max)))
    int fausses = 0, doubles = 0, restes = 0;
    for (int tour = 0; tour < 300; tour++)
    {
        static bool touche[NB_PISTES][128];
        memset(touche, 0, sizeof(touche));
        synthe_init();
        synthe_solo(TIRER(2));
        for (int coup = 0; coup < 120; coup++)
        {
            int p = TIRER(NB_PISTES), note = 48 + TIRER(12), jeu = TIRER(3);
            switch (TIRER(8))
            {
                case 0:
                    donner_jeu(p, jeu, TIRER(2));
                    break;
                case 1:
                    synthe_param(p, P_UNISSON, TIRER(4));
                    break;
                case 2:
                    synthe_patch(p, &PREREGLAGES[TIRER(NB_PREREGLAGES)].patch);
                    break;
                case 3:
                    blocs(TIRER(20));
                    break;
                default:
                    if (touche[p][note])
                        synthe_note_off(p, note);
                    else
                        synthe_note_on(p, note, 100);
                    touche[p][note] = !touche[p][note];
                    break;
            }
            for (int q = 0; q < NB_PISTES; q++)
            {
                int notes = tenues_de(q, n, &v);
                for (int k = 0; k < 128; k++)
                    fausses += n[k] && !touche[q][k];
                doubles += notes > 1 && son_de(q)->c.jeu != JEU_POLY;
            }
        }
        for (int p = 0; p < NB_PISTES; p++)
            for (int k = 0; k < 128; k++)
                if (touche[p][k])
                    synthe_note_off(p, k);
        for (int p = 0; p < NB_PISTES; p++)
            restes += tenues_de(p, n, &v);
    }
#undef TIRER
    VERIFIER(fausses == 0, "%d fois une note sonne sans sa touche", fausses);
    VERIFIER(doubles == 0, "%d fois deux notes sur une piste mono", doubles);
    VERIFIER(restes == 0, "%d notes tenues, toutes les touches relâchées", restes);
}

// Unisson, un seul instrument, garde-fou du processeur, modes des oscillateurs
static void essai_voix_et_modes(void)
{
    int16_t bloc[BLOC * 2];

    titre("synthé : unisson, de 1 à 4 voix par note, dans la limite du mode");
    for (int u = 0; u < 4; u++)
    {
        synthe_init();
        patch_t p = PREREGLAGES[prereglage_nomme("Pad chaud")].patch;
        p.p[P_UNISSON] = (uint8_t)u;
        synthe_patch(0, &p);
        synthe_note_on(0, 60, 100);
        synthe_bloc(bloc);
        VERIFIER(synthe_voix_actives() == u + 1, "unisson %d : %d voix", u + 1, synthe_voix_actives());
        synthe_note_on(0, 64, 100);
        synthe_note_on(0, 67, 100);
        synthe_bloc(bloc);
        int attendu = 3 * (u + 1) < NB_VOIX ? 3 * (u + 1) : NB_VOIX;
        VERIFIER(synthe_voix_actives() <= NB_VOIX && synthe_voix_actives() >= attendu - (u + 1),
                 "unisson %d, trois notes : %d voix", u + 1, synthe_voix_actives());
        synthe_relacher_tout();
        for (int t = 0; t < FREQ_ECH * 12 && synthe_voix_actives(); t += BLOC)
            synthe_bloc(bloc);
        VERIFIER(synthe_voix_actives() == 0, "unisson %d : des voix restent", u + 1);
    }

    titre("synthé : unisson mono et legato, une note après l'autre");
    synthe_init();
    {
        patch_t p = PREREGLAGES[prereglage_nomme("Pad chaud")].patch;
        p.p[P_UNISSON] = 2;
        p.p[P_JEU] = 2;     // legato
        synthe_patch(1, &p);
        synthe_note_on(1, 48, 100);
        synthe_note_on(1, 50, 100);
        synthe_note_on(1, 52, 100);
        synthe_bloc(bloc);
        VERIFIER(synthe_voix_actives() == 3, "legato à 3 voix : %d voix", synthe_voix_actives());
        uint8_t n[128];
        synthe_notes(n);
        VERIFIER(n[52] == 2 && !n[48] && !n[50], "legato : la dernière note seule");
        synthe_note_off(1, 52);
        synthe_notes(n);
        VERIFIER(n[50] == 2, "legato : retour à la note tenue");
        synthe_note_off(1, 50);
        synthe_note_off(1, 48);
        synthe_notes(n);
        int tenues = 0;
        for (int i = 0; i < 128; i++)
            tenues += n[i] != 0;
        VERIFIER(tenues == 0, "legato : %d notes encore tenues", tenues);
    }

    titre("synthé : un seul instrument, 14 voix, le son de la première piste");
    synthe_init();
    synthe_solo(true);
    VERIFIER(synthe_voix_du_mode() == NB_VOIX_SOLO && synthe_voix_permises() == NB_VOIX_SOLO, "%d voix permises",
             synthe_voix_permises());
    {
        patch_t muet = PREREGLAGES[0].patch;
        muet.p[P_VOLUME] = 0;
        synthe_patch(2, &muet);     // le son propre de l'Arpège : muet, mais pas joué
        for (int i = 0; i < NB_VOIX_SOLO; i++)
            synthe_note_on(i % NB_PISTES, 40 + i * 2, 100);
        mesure_t m = rendre(FREQ_ECH / 4, NULL);
        VERIFIER(synthe_voix_actives() == NB_VOIX_SOLO, "%d voix au lieu de %d", synthe_voix_actives(), NB_VOIX_SOLO);
        VERIFIER(m.rms > 0.05 && m.satures < FREQ_ECH / 100, "un instrument : rms %.3f, %d saturés", m.rms, m.satures);
        synthe_note_on(3, 100, 100);
        synthe_bloc(bloc);
        VERIFIER(synthe_voix_actives() <= NB_VOIX_SOLO, "une note de trop : %d voix", synthe_voix_actives());
    }
    synthe_solo(false);
    for (int t = 0; t < FREQ_ECH * 12 && synthe_voix_actives(); t += BLOC)
        synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == 0, "après le retour à 4 sons : %d voix", synthe_voix_actives());
    for (int i = 0; i < NB_VOIX + 4; i++)
        synthe_note_on(0, 40 + i, 100);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == NB_VOIX, "4 sons : %d voix au lieu de %d", synthe_voix_actives(), NB_VOIX);

    titre("synthé : garde-fou du processeur");
    synthe_init();
    synthe_solo(true);
    for (int i = 0; i < NB_VOIX_SOLO; i++)
        synthe_note_on(0, 40 + i * 2, 100);
    synthe_bloc(bloc);
    synthe_garde_fou(5, 60, false);
    synthe_bloc(bloc);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_permises() == NB_VOIX_SOLO - 1 && synthe_voix_actives() == NB_VOIX_SOLO - 1,
             "peu de temps libre : %d permises, %d actives", synthe_voix_permises(), synthe_voix_actives());
    synthe_garde_fou(40, 50, true);
    synthe_bloc(bloc);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_permises() == NB_VOIX_SOLO - 3 && synthe_voix_actives() == NB_VOIX_SOLO - 3,
             "décrochage : %d permises, %d actives", synthe_voix_permises(), synthe_voix_actives());
    synthe_garde_fou(5, 10, false);
    VERIFIER(synthe_voix_permises() == NB_VOIX_SOLO - 3, "le son n'y est pour rien : %d", synthe_voix_permises());
    for (int i = 0; i < 40; i++)
        synthe_garde_fou(i < 30 ? 2 : 3, 90, false);
    VERIFIER(synthe_voix_permises() == VOIX_PLANCHER, "plancher : %d", synthe_voix_permises());
    for (int i = 0; i < 40; i++)
        synthe_garde_fou(60, 20, false);
    VERIFIER(synthe_voix_permises() == NB_VOIX_SOLO, "retour : %d", synthe_voix_permises());

    titre("synthé : le processeur léger (8 voix, 10 en un seul instrument), normal ; le maximum, sans voix en plus ici, est le normal");
    synthe_init();
    VERIFIER(synthe_processeur_lu() == PROC_NORMAL && synthe_voix_du_mode() == NB_VOIX, "au départ : processeur %d, %d voix",
             synthe_processeur_lu(), synthe_voix_du_mode());
    synthe_processeur(PROC_LEGER);
    VERIFIER(synthe_voix_du_mode() == NB_VOIX_LEGER && synthe_voix_permises() == NB_VOIX_LEGER, "léger : %d voix, %d permises",
             synthe_voix_du_mode(), synthe_voix_permises());
    for (int n = 40; n < 40 + 3 * (NB_VOIX + 2); n++)
        synthe_note_on(1 + (n % 3), n, 90);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == NB_VOIX_LEGER, "léger : %d voix jouent", synthe_voix_actives());
    synthe_solo(true);
    VERIFIER(synthe_voix_du_mode() == NB_VOIX_LEGER_SOLO, "léger, un seul instrument : %d voix", synthe_voix_du_mode());
    synthe_solo(false);
    // Normal : les notes suivantes ont plus de voix ; léger de nouveau, celles
    // en trop se taisent en un bloc, et le garde-fou ne remonte pas au-delà.
    synthe_processeur(PROC_NORMAL);
    for (int n = 40; n < 40 + 3 * (NB_VOIX + 2); n++)
        synthe_note_on(1 + (n % 3), n, 90);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == NB_VOIX, "normal : %d voix jouent", synthe_voix_actives());
    synthe_processeur(PROC_LEGER);
    synthe_bloc(bloc);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == NB_VOIX_LEGER, "repassé en léger : %d voix jouent encore", synthe_voix_actives());
    for (int i = 0; i < 40; i++)
        synthe_garde_fou(60, 20, false);
    VERIFIER(synthe_voix_permises() == NB_VOIX_LEGER, "le garde-fou passe le léger : %d", synthe_voix_permises());
    synthe_processeur(PROC_MAX);
    VERIFIER(synthe_processeur_lu() == PROC_NORMAL && synthe_voix_du_mode() == NB_VOIX,
             "le maximum sans voix en plus : processeur %d, %d voix", synthe_processeur_lu(), synthe_voix_du_mode());
    synthe_processeur(PROC_DEFAUT);
    int defaut = synthe_processeur_lu();
    synthe_processeur(99);
    VERIFIER(defaut == PROC_NORMAL && synthe_processeur_lu() == PROC_NORMAL, "des valeurs inconnues : %d, %d", defaut,
             synthe_processeur_lu());

    titre("synthé : modes des oscillateurs, chaque forme, bornés et sans composante continue");
    for (int mode = 0; mode < NB_MODES_OSC; mode++)
        for (int f1 = 0; f1 < 5; f1++)
            for (int f2 = 0; f2 < 5; f2++)
            {
                synthe_init();
                synthe_echo(FREQ_ECH / 4, 0, 0);
                patch_t p = PREREGLAGES[prereglage_nomme("Orgue")].patch;
                p.p[P_MODE] = (uint8_t)mode;
                p.p[P_FORME1] = (uint8_t)f1;
                p.p[P_FORME2] = (uint8_t)f2;
                p.p[P_DEMITONS] = 31;
                p.p[P_MIX] = 90;
                p.p[P_LARGEUR] = 100;
                p.p[P_FM] = 80;
                p.p[P_ENV_MOD] = 100;
                p.p[P_SUB] = 60;
                p.p[P_SATURATION] = 0;
                p.p[P_FD] = 90;
                p.p[P_FS] = 40;
                synthe_patch(0, &p);
                synthe_note_on(0, 45, 100);
                synthe_note_on(0, 69, 100);
                synthe_note_on(0, 93, 100);
                mesure_t m = rendre(FREQ_ECH / 2, NULL);
                VERIFIER(m.rms > 0.01 && m.satures < FREQ_ECH / 100 && fabs(m.moyenne) < 0.02,
                         "mode %d, formes %d et %d : rms %.3f, %d saturés, moyenne %+.4f", mode, f1, f2, m.rms,
                         m.satures, m.moyenne);
            }

    titre("synthé : synchro à 1:1 = la scie seule (le saut adouci est juste)");
    {
        // L'esclave à la hauteur du maître repart à zéro quand il y
        // retournerait de lui-même : le son doit être celui de la scie du
        // maître, sauts adoucis compris.
        static int16_t a[FREQ_ECH / 4 * 2], b[FREQ_ECH / 4 * 2];
        for (int k = 0; k < 2; k++)
        {
            synthe_init();
            synthe_echo(FREQ_ECH / 4, 0, 0);
            patch_t p = PREREGLAGES[prereglage_nomme("Sync lead")].patch;
            p.p[P_JEU] = 0;
            p.p[P_MODE] = k ? MODE_SYNC : MODE_MIX;
            p.p[P_FORME1] = p.p[P_FORME2] = 0;
            p.p[P_MIX] = k ? 127 : 0;
            p.p[P_DEMITONS] = 24;
            p.p[P_DESACCORD] = 50;
            p.p[P_ENV_MOD] = 64;
            p.p[P_COUPURE] = 127;
            p.p[P_ENV_FILTRE] = 64;
            p.p[P_LFO_HAUTEUR] = 0;
            p.p[P_LFO_FILTRE] = 0;
            synthe_patch(0, &p);
            synthe_note_on(0, 79, 100);
            rendre(FREQ_ECH / 4, k ? b : a);
        }
        double diff = 0, tout = 0;
        for (int i = 2048; i < FREQ_ECH / 4; i++)
        {
            double d = a[2 * i] - b[2 * i];
            diff += d * d;
            tout += (double)a[2 * i] * a[2 * i];
        }
        VERIFIER(tout > 0 && sqrt(diff / tout) < 0.02, "synchro 1:1 : écart %.4f", sqrt(diff / tout));
    }
}

static void essai_sequenceur(void)
{
    titre("séquenceur : horloge interne");
    synthe_init();
    projet_vide(&P);
    P.tempo = 120;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    // Mélodie : un pas sur deux
    for (int i = 0; i < NB_PAS; i += 2)
    {
        P.pistes[PISTE_MELODIE].pas[i].on = 1;
        P.pistes[PISTE_MELODIE].pas[i].val = 60;
    }
    seq_init(&P);
    seq_lecture();
    compte_t c = { 0 };
    int16_t tampon[BLOC * 2];
    // Deux secondes à 120 : quatre temps, 96 impulsions, 16 doubles croches.
    // (On s'arrête 4 ms avant : la 97e tomberait pile sur la fin.)
    for (int t = 0; t < FREQ_ECH * 2 - 4 * BLOC; t += BLOC)
    {
        moteur_rendre(tampon, BLOC);
        compter_midi(&c);
    }
    VERIFIER(c.departs == 1, "un départ (%d)", c.departs);
    VERIFIER(c.horloges >= 95 && c.horloges <= 97, "%d impulsions en 2 s à 120", c.horloges);
    VERIFIER(c.notes[PISTE_MELODIE] == 8, "%d notes de mélodie (8 attendues)", c.notes[PISTE_MELODIE]);
    // Écart entre deux notes : deux doubles croches = 8192 trames à 120.
    if (c.nb_trames >= 3)
    {
        int ecart = (int)(c.trame_note[2] - c.trame_note[1]);
        VERIFIER(abs(ecart - 8192) <= BLOC, "écart %d trames (8192 attendues)", ecart);
    }
    seq_arret();
    compter_midi(&c);
    VERIFIER(c.arrets == 1, "un arrêt (%d)", c.arrets);

    titre("séquenceur : swing au pour-cent, à la trame");
    // Une paire de doubles croches à 120 BPM : 8 182,1 vraies trames ; le pas
    // impair tombe à « swing » % de la paire, entre deux impulsions s'il le faut.
    const double paire = TRAMES_S * 60 / 120 / 2;
    static const int SWINGS[] = { 50, 51, 54, 58, 61, 63, 66, 67, 70, 72, 75 };
    for (unsigned n = 0; n < sizeof(SWINGS) / sizeof(SWINGS[0]); n++)
    {
        projet_vide(&P);
        P.tempo = 120;
        P.swing = (uint8_t)SWINGS[n];
        for (int t = 0; t < NB_PISTES; t++)
            P.pistes[t].sortie = SORTIE_MIDI;
        for (int i = 0; i < 4; i++)
        {
            P.pistes[PISTE_MELODIE].pas[i].on = 1;
            P.pistes[PISTE_MELODIE].pas[i].val = 60 + i;
        }
        seq_init(&P);
        seq_lecture();
        uint32_t tr[64];
        int nb = 0;
        for (int t = 0; t < FREQ_ECH * 3 / 4; t += BLOC)
        {
            moteur_rendre(tampon, BLOC);
            nb += notes_datees(tr + nb, 64 - nb);
        }
        VERIFIER(nb >= 4, "swing %d %% : %d notes", SWINGS[n], nb);
        if (nb < 4)
            continue;
        int a = (int)(tr[1] - tr[0]);
        int b = (int)(tr[2] - tr[1]);
        int d = (int)(tr[3] - tr[2]);
        int voulu = (int)lround(SWINGS[n] * paire / 100);
        VERIFIER(abs(a - voulu) <= 2 && fabs(a + b - paire) <= 2 && abs(d - voulu) <= 2,
                 "swing %d %% : %d puis %d puis %d trames (voulu %d)", SWINGS[n], a, b, d, voulu);
        seq_arret();
    }

    titre("séquenceur : horloge externe et départ du Mac");
    projet_vide(&P);
    P.horloge = 1;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    for (int i = 0; i < NB_PAS; i++)
    {
        P.pistes[PISTE_MELODIE].pas[i].on = 1;
        P.pistes[PISTE_MELODIE].pas[i].val = 60;
    }
    seq_init(&P);
    memset(&c, 0, sizeof(c));
    uint8_t fa = 0xFA, f8 = 0xF8;
    seq_midi_recu(&fa, 1);
    // 100 BPM : une impulsion toutes les 32768*60/(100*24) = 819,2 trames.
    double prochaine = 0;
    int recues = 0;
    for (int t = 0; t < FREQ_ECH * 3; t += BLOC)
    {
        while (prochaine <= t)
        {
            seq_midi_recu(&f8, 1);
            recues++;
            prochaine += 819.2;
        }
        moteur_rendre(tampon, BLOC);
        compter_midi(&c);
    }
    int attendu = (recues + 5) / 6;
    VERIFIER(abs(c.notes[PISTE_MELODIE] - attendu) <= 1, "%d notes pour %d impulsions (≈ %d)",
             c.notes[PISTE_MELODIE], recues, attendu);
    VERIFIER(c.horloges == 0, "en externe, la DS n'envoie pas d'horloge (%d)", c.horloges);
    int tempo = seq_tempo_x10();
    VERIFIER(abs(tempo - 1000) <= 15, "tempo mesuré %d,%d", tempo / 10, tempo % 10);

    // Un paquet réseau qui apporte trois impulsions d'un coup : elles ne
    // sortent pas toutes dans le même bloc.
    titre("séquenceur : impulsions groupées étalées");
    int avant = c.notes[PISTE_MELODIE];
    for (int k = 0; k < 6; k++)
        seq_midi_recu(&f8, 1);
    moteur_rendre(tampon, BLOC);
    compter_midi(&c);
    VERIFIER(c.notes[PISTE_MELODIE] - avant <= 1, "pas plus d'une note par bloc");

    uint8_t fc = 0xFC;
    seq_midi_recu(&fc, 1);
    VERIFIER(!seq_joue(), "arrêt reçu");

    titre("démo : Bmaj7 Bm7 D, quatre mesures à 124 BPM en Si majeur");
    projet_defaut(&P);
    int pas_tour = 0;       // le tour des accords, en pas
    {
        static const char *const attendus[] = { "Bmaj7", "Bm7", "D" };
        const int n = (int)(sizeof(attendus) / sizeof(attendus[0]));
        char suite[256] = "";
        bool memes = P.nb_accords == n;
        for (int i = 0; i < P.nb_accords; i++)
        {
            char nom[24];
            accord_nom(&P.accords[i], nom);
            strcat(suite, nom);
            strcat(suite, " ");
            memes = memes && i < n && !strcmp(nom, attendus[i]);
            pas_tour += P.accords[i].duree * 4;
        }
        VERIFIER(memes, "accords de la démo : %s", suite);
        VERIFIER(pas_tour == 4 * NB_PAS, "%d pas au lieu de 4 mesures", pas_tour);
        VERIFIER(P.tempo == 124 && P.swing == 51 && P.tonique == 11 && P.mode == 0, "tempo %d, swing %d, tonalité %d %d",
                 P.tempo, P.swing, P.tonique, P.mode);
        // La mélodie et la batterie font le tour des accords ; les autres
        // pistes, une mesure.
        VERIFIER(P.pistes[PISTE_MELODIE].longueur == pas_tour && P.batterie.longueur == pas_tour,
                 "mélodie de %d pas, batterie de %d", P.pistes[PISTE_MELODIE].longueur, P.batterie.longueur);
        projet_t v = P;
        VERIFIER(projet_valider(&v) && !memcmp(&v, &P, sizeof(P)), "la démo sort de ses bornes");
    }

    titre("démo : chaque note de la mélodie est une note de l'accord qui sonne");
    {
        // A#5 sur Bmaj7 (deux fois), A5 sur Bm7, F#5 sur D.
        const piste_t *mel = &P.pistes[PISTE_MELODIE];
        int notes = 0, fautes = 0;
        for (int i = 0; i < mel->longueur; i++)
        {
            if (!mel->pas[i].on)
                continue;
            int n = mel->pas[i].val + mel->octave * 12;
            int a = 0, debut = 0;
            while (a < P.nb_accords - 1 && debut + P.accords[a].duree * 4 <= i % pas_tour)
                debut += P.accords[a++].duree * 4;
            uint8_t t[NOTES_ACCORD_MAX];
            int c = accord_notes(&P.accords[a], t);
            bool dedans = false;
            for (int k = 0; k < c; k++)
                dedans |= (n - t[k] + 120) % 12 == 0;
            notes++;
            if (!dedans && fautes++ < 3)
            {
                char nom[24], note[8];
                accord_nom(&P.accords[a], nom);
                texte_note(n, note);
                printf("  pas %d : %s n'est pas dans %s\n", i + 1, note, nom);
            }
        }
        VERIFIER(notes == 4 && fautes == 0, "%d notes, %d hors de leur accord", notes, fautes);
    }

    titre("séquenceur : le morceau de démonstration joue toutes ses pistes");
    projet_defaut(&P);
    seq_init(&P);
    seq_lecture();
    memset(&c, 0, sizeof(c));
    int16_t *wav = malloc((size_t)FREQ_ECH * 16 * 4);
    for (int t = 0; t < FREQ_ECH * 16; t += BLOC)
    {
        moteur_rendre(wav + t * 2, BLOC);
        compter_midi(&c);
    }
    for (int t = 0; t < NB_PISTES; t++)
        VERIFIER(c.notes[t] > 4, "piste %s : %d notes", NOMS_PISTES[t], c.notes[t]);
    double carres = 0, crete = 0;
    int satures = 0;
    for (int i = 0; i < FREQ_ECH * 16 * 2; i++)
    {
        double x = wav[i] / 32768.0;
        carres += x * x;
        if (fabs(x) > crete)
            crete = fabs(x);
        satures += wav[i] >= 32767 || wav[i] <= -32768;
    }
    double rms = sqrt(carres / (FREQ_ECH * 16 * 2));
    printf("  démo : rms %.3f (%.1f dB), crête %.3f, %d échantillons au plafond\n", rms,
           20 * log10(rms), crete, satures);
    VERIFIER(rms > 0.05 && rms < 0.5, "niveau de la démo %.3f", rms);

    FILE *f = fopen("demo.wav", "wb");
    if (f)
    {
        uint32_t donnees = FREQ_ECH * 16 * 4;
        uint8_t h[44] = { 'R', 'I', 'F', 'F' };
        uint32_t v;
        v = 36 + donnees; memcpy(h + 4, &v, 4);
        memcpy(h + 8, "WAVEfmt ", 8);
        v = 16; memcpy(h + 16, &v, 4);
        uint16_t s = 1; memcpy(h + 20, &s, 2);
        s = 2; memcpy(h + 22, &s, 2);
        v = FREQ_ECH; memcpy(h + 24, &v, 4);
        v = FREQ_ECH * 4; memcpy(h + 28, &v, 4);
        s = 4; memcpy(h + 32, &s, 2);
        s = 16; memcpy(h + 34, &s, 2);
        memcpy(h + 36, "data", 4);
        memcpy(h + 40, &donnees, 4);
        fwrite(h, 1, 44, f);
        fwrite(wav, 1, donnees, f);
        fclose(f);
    }
    free(wav);

    titre("projet : relecture");
    projet_t q = P;
    VERIFIER(projet_valider(&q) == 1, "le projet par défaut se relit");
    q.version = 99;
    VERIFIER(projet_valider(&q) == 0, "une autre version est refusée");
    q = P;
    q.tempo = 999;
    q.pistes[0].pas[3].duree = 200;
    projet_valider(&q);
    VERIFIER(q.tempo == 240 && q.pistes[0].pas[3].duree == 16, "valeurs bornées");
}

// MIDI réseau : deux sessions reliées par des files en mémoire.

typedef struct
{
    rtp_t r;
    uint8_t recu[256];
    int nb_recu;
    struct { int canal, len; uint8_t b[600]; } boite[32];
    int nb_boite;
} bout_t;

static bout_t A, B;

static void envoi(void *ctx, int canal, const uint8_t *buf, int len)
{
    bout_t *dest = ctx == &A ? &B : &A;
    if (dest->nb_boite < 32 && len <= 600)
    {
        dest->boite[dest->nb_boite].canal = canal;
        dest->boite[dest->nb_boite].len = len;
        memcpy(dest->boite[dest->nb_boite].b, buf, (size_t)len);
        dest->nb_boite++;
    }
}

static void midi_recu(void *ctx, const uint8_t *msg, int len)
{
    bout_t *b = ctx;
    for (int i = 0; i < len && b->nb_recu < 256; i++)
        b->recu[b->nb_recu++] = msg[i];
}

static void distribuer(uint64_t t)
{
    for (int tour = 0; tour < 8; tour++)
    {
        bout_t *bouts[2] = { &A, &B };
        for (int k = 0; k < 2; k++)
        {
            bout_t *x = bouts[k];
            int n = x->nb_boite;
            x->nb_boite = 0;
            for (int i = 0; i < n; i++)
                rtp_recevoir(&x->r, x->boite[i].canal, x->boite[i].b, x->boite[i].len, t);
        }
    }
}

// Des pistes de plus d'une page : chaque pas joue à son tour, une piste
// recommence après sa longueur, un pas au-delà ne joue pas.
static void essai_pistes_longues(void)
{
    titre("séquenceur : des pistes jusqu'à 64 pas, chacune sa longueur, la batterie aussi");
    synthe_init();
    seq_midi_ouvert(false);
    projet_vide(&P);
    P.tempo = 240;
    for (int t = 0; t < NB_PISTES; t++)
    {
        P.pistes[t].sortie = SORTIE_MIDI;
        P.pistes[t].canal = (uint8_t)t;
    }
    P.batterie.sortie = SORTIE_MIDI;
    piste_t *mel = &P.pistes[PISTE_MELODIE];
    mel->longueur = PAS_MAX;
    static const int PAS_MEL[3] = { 0, 40, PAS_MAX - 1 };
    for (int k = 0; k < 3; k++)
    {
        mel->pas[PAS_MEL[k]].on = 1;
        mel->pas[PAS_MEL[k]].val = (uint8_t)(60 + k);
    }
    piste_t *basse = &P.pistes[PISTE_BASSE];
    basse->longueur = 37;
    basse->pas[36].on = 1;
    basse->pas[50].on = 1;      // au-delà de la longueur
    P.batterie.longueur = 48;
    P.batterie.pas[FUT_KICK][47].on = 1;
    P.batterie.pas[FUT_CAISSE][55].on = 1;      // au-delà
    seq_init(&P);
    seq_lecture();
    int16_t tampon[BLOC * 2];
    int mel_n[3] = { 0 }, faux = 0, basses = 0, kicks = 0, pas_max = -1;
    // Deux tours de 64 pas (128 doubles croches)
    for (;;)
    {
        moteur_rendre(tampon, BLOC);
        uint8_t b[512];
        int n = seq_midi_a_envoyer(b, sizeof(b));
        if (seq_impulsion() >= 2 * PAS_MAX * TICKS_PAS)
            break;
        if (seq_pas(PISTE_MELODIE) > pas_max)
            pas_max = seq_pas(PISTE_MELODIE);
        for (int i = 0; i < n; i += b[i] >= 0xF8 ? 1 : 3)
        {
            if ((b[i] & 0xF0) != 0x90 || !b[i + 2])
                continue;
            int canal = b[i] & 15, k = b[i + 1] - 60;
            if (canal == PISTE_MELODIE && k >= 0 && k < 3 && seq_pas(PISTE_MELODIE) == PAS_MEL[k])
                mel_n[k]++;
            else if (canal == PISTE_BASSE && seq_pas(PISTE_BASSE) == 36)
                basses++;
            else if (canal == P.batterie.canal && b[i + 1] == NOTES_FUTS[FUT_KICK]
                     && seq_pas(PISTE_BATTERIE) == 47)
                kicks++;
            else if (faux++ < 3)
                printf("  note %d sur le canal %d, aux pas %d, %d et %d\n", b[i + 1], canal + 1,
                       seq_pas(PISTE_MELODIE), seq_pas(PISTE_BASSE), seq_pas(PISTE_BATTERIE));
        }
    }
    seq_arret();
    VERIFIER(pas_max == PAS_MAX - 1, "la mélodie de 64 pas ne va que jusqu'au pas %d", pas_max + 1);
    VERIFIER(mel_n[0] == 2 && mel_n[1] == 2 && mel_n[2] == 2, "mélodie, pas 1, 41 et 64 : %d, %d et %d fois sur 2",
             mel_n[0], mel_n[1], mel_n[2]);
    // La basse de 37 pas joue aux pas 37, 74 et 111 des 128 ; la batterie
    // de 48, aux pas 48 et 96.
    VERIFIER(basses == 3, "basse de 37 pas : son 37e pas joué %d fois (3 attendues)", basses);
    VERIFIER(kicks == 2, "batterie de 48 pas : son 48e pas joué %d fois (2 attendues)", kicks);
    VERIFIER(faux == 0, "%d notes jouées hors de leur pas, ou au-delà d'une longueur", faux);
}

// L'égrenage de la piste Accords : ses notes partent l'une après l'autre.

typedef struct
{
    int note, vel, debut, fin;      // en impulsions depuis le départ ; fin : −1, pas finie
} note_jouee_t;

// Joue P du début, « impulsions » impulsions, et rend dans l'ordre les notes
// parties en MIDI de la piste Accords (son horloge envoyée compte le temps).
static int notes_jouees(int impulsions, note_jouee_t *t, int max)
{
    seq_init(&P);
    seq_lecture();
    int nb = 0, imp = -1;
    int16_t tampon[BLOC * 2];
    while (imp < impulsions)
    {
        moteur_rendre(tampon, BLOC);
        midi_horodate_t e;
        while (seq_midi_horodate(&e))
        {
            if (e.m[0] == 0xF8 && ++imp >= impulsions)
                break;
            if (e.n < 3 || (e.m[0] & 15) != PISTE_ACCORDS)
                continue;
            bool depart = (e.m[0] & 0xF0) == 0x90 && e.m[2];
            if (!depart)
            {
                for (int i = nb - 1; i >= 0; i--)
                    if (t[i].note == e.m[1] && t[i].fin < 0)
                    {
                        t[i].fin = imp;
                        break;
                    }
            }
            else if (nb < max)
            {
                t[nb++] = (note_jouee_t){ e.m[1], e.m[2], imp, -1 };
            }
        }
    }
    seq_arret();
    midi_horodate_t e;
    while (seq_midi_horodate(&e))
        ;
    return nb;
}

// Le projet d'un essai d'égrenage : un accord, la piste Accords seule, en MIDI.
static void projet_egrene(int qualite, int voicing, int egrenage)
{
    projet_vide(&P);
    P.tempo = 240;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    P.accords[0].qualite = (uint8_t)qualite;
    P.accords[0].voicing = (uint8_t)voicing;
    P.pistes[PISTE_ACCORDS].mode = (uint8_t)egrenage;
}

static void essai_egrenage(void)
{
    // De trois à six notes : C, C7, C9, et C9 avec sa basse.
    static const struct { int qualite, voicing, n; } ACCORDS[] = { { 0, 0, 3 }, { 2, 0, 4 }, { 16, 0, 5 }, { 16, 3, 6 } };
    const int nb_accords = (int)(sizeof(ACCORDS) / sizeof(ACCORDS[0]));
    static note_jouee_t t[512];
    synthe_init();
    seq_midi_ouvert(false);

    titre("égrenage : chaque note finit avec son pas, une impulsion au moins après son départ");
    for (int a = 0; a < nb_accords; a++)
        for (int egrenage = 0; egrenage <= 3; egrenage++)
            for (int duree = 1; duree <= 3; duree++)
            {
                projet_egrene(ACCORDS[a].qualite, ACCORDS[a].voicing, egrenage);
                P.pistes[PISTE_ACCORDS].pas[0].on = 1;
                P.pistes[PISTE_ACCORDS].pas[0].duree = (uint8_t)duree;
                int nb = notes_jouees(NB_PAS * TICKS_PAS, t, 512);
                VERIFIER(nb == ACCORDS[a].n, "%d notes, égrenage %d : %d jouées", ACCORDS[a].n, egrenage, nb);
                for (int j = 0; j < nb; j++)
                {
                    int debut = j * egrenage, fin = duree * TICKS_PAS;
                    if (fin <= debut)
                        fin = debut + 1;
                    VERIFIER(t[j].debut == debut && t[j].fin == fin,
                             "%d notes, égrenage %d, durée %d, note %d : de %d à %d (voulu : de %d à %d)", ACCORDS[a].n,
                             egrenage, duree, j + 1, t[j].debut, t[j].fin, debut, fin);
                }
            }

    titre("égrenage : aucune note en retard quand les pas se recouvrent");
    for (int a = 0; a < nb_accords; a++)
        for (int egrenage = 1; egrenage <= 3; egrenage++)
            for (int duree = 1; duree <= 4; duree++)
            {
                projet_egrene(ACCORDS[a].qualite, ACCORDS[a].voicing, egrenage);
                for (int i = 0; i < NB_PAS; i++)
                {
                    P.pistes[PISTE_ACCORDS].pas[i].on = 1;
                    P.pistes[PISTE_ACCORDS].pas[i].duree = (uint8_t)duree;
                }
                uint8_t notes[NOTES_ACCORD_MAX];
                int n = accord_notes(&P.accords[0], notes), impulsions = 2 * NB_PAS * TICKS_PAS;
                int nb = notes_jouees(impulsions, t, 512), attendues = 0, retards = 0;
                for (int j = 0; j < n; j++)
                    attendues += (impulsions - j * egrenage + TICKS_PAS - 1) / TICKS_PAS;
                for (int i = 0; i < nb; i++)
                {
                    int j = 0;
                    while (j < n - 1 && notes[j] != t[i].note)
                        j++;
                    retards += (t[i].debut - j * egrenage) % TICKS_PAS != 0;
                }
                VERIFIER(nb == attendues && retards == 0,
                         "%d notes, égrenage %d, durée %d : %d jouées sur %d, %d en retard", n, egrenage, duree, nb,
                         attendues, retards);
            }

    // C9 puis G7 : le D du premier part douze impulsions après son pas, celui
    // du second six après le sien, donc ensemble. Celui du G7 doit rester.
    titre("égrenage : deux fois la même note à la même impulsion, la dernière décidée reste");
    for (int duree = 1; duree <= 3; duree++)
    {
        projet_egrene(16, 0, 3);
        P.nb_accords = 2;
        P.accords[1].fond = 7;
        P.accords[1].qualite = 2;
        P.accords[0].duree = P.accords[1].duree = 1;
        for (int i = 0; i < NB_PAS; i++)
        {
            P.pistes[PISTE_ACCORDS].pas[i].on = 1;
            P.pistes[PISTE_ACCORDS].pas[i].vel = (uint8_t)(i + 1);      // dit de quel pas elle vient
            P.pistes[PISTE_ACCORDS].pas[i].duree = (uint8_t)duree;
        }
        int nb = notes_jouees(NB_PAS * TICKS_PAS, t, 512), ensemble = 0, fautes = 0;
        for (int i = 0; i < nb; i++)
            for (int j = i + 1; j < nb && t[j].debut == t[i].debut; j++)
                if (t[j].note == t[i].note)
                {
                    ensemble++;
                    fautes += t[j].vel < t[i].vel;
                }
        VERIFIER(ensemble > 0 && fautes == 0, "durée %d : %d fois ensemble, %d fois celle du pas d'avant reste", duree,
                 ensemble, fautes);
    }
}

static void essai_rtp(void)
{
    titre("MIDI réseau : session, synchro, notes");
    memset(&A, 0, sizeof(A));
    memset(&B, 0, sizeof(B));
    rtp_init(&A.r, 0x11111111, "Synthe DS", envoi, midi_recu, &A);
    rtp_init(&B.r, 0x22222222, "Mac", envoi, midi_recu, &B);
    uint64_t t = 1000;
    rtp_connecter(&A.r, t);
    distribuer(t);
    VERIFIER(A.r.etat == RTP_CONNECTE, "A connecté (%s)", rtp_texte_etat(&A.r));
    VERIFIER(B.r.etat == RTP_CONNECTE, "B connecté (%s)", rtp_texte_etat(&B.r));
    VERIFIER(strcmp(A.r.nom_distant, "Mac") == 0, "nom distant « %s »", A.r.nom_distant);

    uint8_t notes[] = { 0x90, 60, 100, 0x90, 64, 90, 0xF8, 0x80, 60, 0, 0xB0, 74, 33, 0xC0, 5,
                        0x90, 67, 80, 0x90, 72, 70 };
    t += 20;
    VERIFIER(rtp_envoyer_midi(&A.r, notes, sizeof(notes), t) == 1, "envoi");
    distribuer(t);
    VERIFIER(B.nb_recu == (int)sizeof(notes) && memcmp(B.recu, notes, sizeof(notes)) == 0,
             "reçu %d octets sur %d", B.nb_recu, (int)sizeof(notes));

    // Synchro d'horloge relancée
    t += 20000;
    rtp_tache(&A.r, t);
    distribuer(t);
    VERIFIER(A.r.nb_ck == 1, "synchro relancée (%d)", A.r.nb_ck);

    // Un paquet à la manière du Mac : statut courant, durées delta, journal.
    titre("MIDI réseau : paquet avec statut courant et journal");
    B.nb_recu = 0;
    uint8_t p[] = { 0x80, 0x61, 0x00, 0x07, 0, 0, 0, 1, 0x22, 0x22, 0x22, 0x22,
                    0x49,                   // J=1, longueur 9
                    0x90, 0x3C, 0x40,       // note on
                    0x00, 0x3E, 0x40,       // delta 0, statut courant
                    0x81, 0x10, 0xF8,       // delta sur deux octets, horloge
                    0x00,                   // (dernier octet de la liste : delta seul)
                    0x8A, 0x00, 0x00 };     // journal (ignoré)
    rtp_recevoir(&A.r, RTP_DONNEES, p, sizeof(p), t);
    VERIFIER(A.nb_recu >= 7, "messages lus : %d octets", A.nb_recu);

    // Fermeture par le Mac
    rtp_fermer(&B.r);
    distribuer(t);
    VERIFIER(A.r.etat == RTP_FERME, "fermé par l'autre (%s)", rtp_texte_etat(&A.r));

    // Personne en face : relances puis abandon.
    titre("MIDI réseau : sans réponse");
    rtp_t seul;
    rtp_init(&seul, 1, "x", envoi, midi_recu, &A);
    rtp_connecter(&seul, 0);
    for (int s = 1; s <= 15; s++)
        rtp_tache(&seul, (uint64_t)s * 10000);
    VERIFIER(seul.etat == RTP_SANS_REPONSE, "état %s", rtp_texte_etat(&seul));
}

// Robustesse

static uint32_t graine_r = 0xBADC0FFE;

static uint32_t au_hasard(uint32_t n)
{
    return hasard_suivant(&graine_r) % n;
}

// Les notes MIDI envoyées, par canal et par note : allumées moins éteintes.
static int tenues[16][128];
static int ordre_melodie[4096], nb_ordre;

static void suivre_midi(void)
{
    uint8_t b[512];
    int n;
    while ((n = seq_midi_a_envoyer(b, sizeof(b))) > 0)
    {
        for (int i = 0; i < n;)
        {
            uint8_t st = b[i];
            int l = st >= 0xF8 ? 1 : ((st & 0xF0) == 0xC0 || (st & 0xF0) == 0xD0 ? 2 : 3);
            if ((st & 0xF0) == 0x90 && b[i + 2])
            {
                tenues[st & 15][b[i + 1]]++;
                if ((st & 15) == 3 && nb_ordre < 4096)
                    ordre_melodie[nb_ordre++] = b[i + 1];
            }
            else if ((st & 0xF0) == 0x80 || ((st & 0xF0) == 0x90 && !b[i + 2]))
            {
                if (tenues[st & 15][b[i + 1]] > 0)
                    tenues[st & 15][b[i + 1]]--;
            }
            i += l;
        }
    }
}

static int total_tenues(void)
{
    int t = 0;
    for (int c = 0; c < 16; c++)
        for (int k = 0; k < 128; k++)
            t += tenues[c][k];
    return t;
}

static void essai_notes_tenues(void)
{
    titre("robustesse : aucune note MIDI tenue, quoi qu'on change pendant la lecture");
    synthe_init();
    projet_defaut(&P);
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_SYNTHE | SORTIE_MIDI;
    seq_init(&P);
    memset(tenues, 0, sizeof(tenues));
    int16_t tampon[BLOC * 2];
    for (int tour = 0; tour < 40; tour++)
    {
        seq_lecture();
        for (int k = 0; k < 400; k++)
        {
            moteur_rendre(tampon, BLOC);
            if (au_hasard(20) == 0)
            {
                // Une modification au hasard pendant que ça joue
                piste_t *pi = &P.pistes[au_hasard(NB_PISTES)];
                pas_t *s = &pi->pas[au_hasard(PAS_MAX)];
                switch (au_hasard(8))
                {
                    case 0: s->on = !s->on; break;
                    case 1: s->duree = (uint8_t)(1 + au_hasard(16)); break;
                    case 2: pi->canal = (uint8_t)au_hasard(16); break;
                    case 3: pi->sortie = (uint8_t)(1 + au_hasard(3)); break;
                    case 4: pi->longueur = (uint8_t)(1 + au_hasard(PAS_MAX)); break;
                    case 5: pi->mode = (uint8_t)au_hasard(4); break;
                    case 6: P.accords[au_hasard(P.nb_accords)].qualite = (uint8_t)au_hasard(NB_QUALITES); break;
                    default: seq_note_directe((int)au_hasard(NB_PISTES), 40 + (int)au_hasard(40), 100); break;
                }
            }
            suivre_midi();
        }
        seq_arret();
        suivre_midi();
        VERIFIER(total_tenues() == 0, "tour %d : %d notes MIDI tenues après l'arrêt", tour, total_tenues());
        memset(tenues, 0, sizeof(tenues));
    }
}

static void essai_horloge_irreguliere(void)
{
    titre("robustesse : horloge externe irrégulière et groupée, pas dans l'ordre");
    synthe_init();
    projet_vide(&P);
    P.horloge = 1;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    // Mélodie : 16 notes qui montent, une par pas
    for (int i = 0; i < NB_PAS; i++)
    {
        P.pistes[PISTE_MELODIE].pas[i].on = 1;
        P.pistes[PISTE_MELODIE].pas[i].val = (uint8_t)(48 + i);
    }
    seq_init(&P);
    nb_ordre = 0;
    memset(tenues, 0, sizeof(tenues));
    uint8_t fa = 0xFA, f8 = 0xF8, fc = 0xFC;
    seq_midi_recu(&fa, 1);
    int16_t tampon[BLOC * 2];
    int recues = 0;
    double prochaine = 0;
    for (int t = 0; recues < 24 * 4 * 16; t += BLOC)
    {
        // 125 BPM, avec ±3 ms d'écart, et parfois 2 à 4 impulsions d'un coup
        while (prochaine <= t)
        {
            int paquet = au_hasard(10) == 0 ? 2 + (int)au_hasard(3) : 1;
            for (int k = 0; k < paquet; k++)
            {
                seq_midi_recu(&f8, 1);
                recues++;
            }
            prochaine += paquet * 655.36 + ((int)au_hasard(200) - 100);
        }
        moteur_rendre(tampon, BLOC);
        suivre_midi();
    }
    for (int k = 0; k < 200; k++)
    {
        moteur_rendre(tampon, BLOC);
        suivre_midi();
    }
    int sauts = 0;
    for (int i = 1; i < nb_ordre; i++)
        if (ordre_melodie[i] != 48 + (ordre_melodie[i - 1] - 48 + 1) % 16)
            sauts++;
    VERIFIER(sauts == 0, "%d pas sautés ou doublés sur %d", sauts, nb_ordre);
    VERIFIER(abs(nb_ordre - recues / 6) <= 1, "%d pas joués pour %d impulsions", nb_ordre, recues);
    seq_midi_recu(&fc, 1);
    suivre_midi();
    VERIFIER(total_tenues() == 0, "%d notes tenues après l'arrêt du Mac", total_tenues());
}

static void essai_patchs_au_hasard(void)
{
    titre("robustesse : 200 patchs au hasard, sortie bornée, aucune voix qui fuit");
    int16_t bloc[BLOC * 2];
    for (int k = 0; k < 200; k++)
    {
        synthe_init();
        patch_t p;
        for (int i = 0; i < NB_PARAMS; i++)
            p.p[i] = (uint8_t)au_hasard(PARAMS[i].max + 1u);
        p.p[P_AR] = (uint8_t)au_hasard(100);   // relâche ≤ 1,5 s pour finir l'essai
        p.p[P_FR] = (uint8_t)au_hasard(100);
        int piste = (int)au_hasard(NB_PISTES);
        synthe_patch(piste, &p);
        synthe_echo(FREQ_ECH / 8, (int)au_hasard(128), (int)au_hasard(128));
        int notes[12];
        for (int j = 0; j < 12; j++)
        {
            notes[j] = (int)au_hasard(128);
            synthe_note_on(piste, notes[j], 1 + (int)au_hasard(127));
        }
        double carres = 0;
        int fin = 0;
        for (int t = 0; t < FREQ_ECH / 2; t += BLOC)
        {
            synthe_bloc(bloc);
            for (int i = 0; i < BLOC * 2; i++)
                carres += (bloc[i] / 32768.0) * (bloc[i] / 32768.0);
        }
        for (int j = 0; j < 12; j++)
            synthe_note_off(piste, notes[j]);
        for (int t = 0; t < FREQ_ECH * 4 && synthe_voix_actives(); t += BLOC)
            synthe_bloc(bloc), fin = t;
        double rms = sqrt(carres / (FREQ_ECH / 2 * 2));
        VERIFIER(rms < 1.0, "patch %d : rms %.3f", k, rms);
        VERIFIER(synthe_voix_actives() == 0, "patch %d : %d voix encore là 4 s après (relâche %d)", k,
                 synthe_voix_actives(), p.p[P_AR]);
        (void)fin;
    }
}

static void essai_rtp_hasard(void)
{
    titre("robustesse : 20 000 paquets RTP-MIDI tronqués ou au hasard");
    memset(&A, 0, sizeof(A));
    memset(&B, 0, sizeof(B));
    rtp_init(&A.r, 0x11111111, "Synthe DS", envoi, midi_recu, &A);
    rtp_init(&B.r, 0x22222222, "Mac", envoi, midi_recu, &B);
    rtp_connecter(&A.r, 0);
    distribuer(0);
    uint8_t p[600];
    for (int k = 0; k < 20000; k++)
    {
        int len = (int)au_hasard(sizeof(p));
        for (int i = 0; i < len; i++)
            p[i] = (uint8_t)au_hasard(256);
        switch (au_hasard(4))
        {
            case 0: if (len > 2) { p[0] = 0xFF; p[1] = 0xFF; } break;          // une commande de session
            case 1: if (len > 1) { p[0] = 0x80; p[1] = 0x61; } break;          // un paquet RTP
            case 2: if (len > 13) { p[0] = 0x80; p[12] = 0x8F; p[13] = 0xFF; } break;   // longueur énorme
            default: break;
        }
        A.nb_recu = 0;
        rtp_recevoir(&A.r, (int)au_hasard(2), p, len, (uint64_t)k);
        A.nb_boite = B.nb_boite = 0;
    }
    VERIFIER(1, "pas de plantage");
    titre("robustesse : le Mac invite la DS");
    rtp_t ds;
    rtp_init(&ds, 0x33333333, "Synthe DS", envoi, midi_recu, &A);
    uint8_t in[24] = { 0xFF, 0xFF, 'I', 'N', 0, 0, 0, 2, 0, 0, 0, 7, 0x44, 0x44, 0x44, 0x44, 'M', 'a', 'c', 0 };
    A.nb_boite = B.nb_boite = 0;
    rtp_recevoir(&ds, RTP_CTRL, in, 20, 100);
    VERIFIER(ds.etat == RTP_INVITE_DONNEES && B.nb_boite == 1, "après l'invitation de contrôle : %s", rtp_texte_etat(&ds));
    rtp_recevoir(&ds, RTP_DONNEES, in, 20, 120);
    VERIFIER(ds.etat == RTP_CONNECTE && !strcmp(ds.nom_distant, "Mac"), "après l'invitation de données : %s",
             rtp_texte_etat(&ds));
}

// Un projet écrit dans le format d'une version d'avant (1 à 5), d'après sa
// description et octet par octet, sans les types de projet.c : l'en-tête et
// les accords (ceux d'aujourd'hui ; la version 1, sans le nom), puis chaque
// piste : ses 16 premiers pas (5 octets chacun), longueur, canal, sortie,
// octave, muet, mode, étendue, réserve et son patch (32 réglages jusqu'à la
// version 2, 40 ensuite) ; depuis la version 4, la batterie : 3 × 16 pas,
// longueur, canal, sortie, muet, les 3 × 4 réglages des sons, les 3 envois
// d'écho et une réserve ; en version 5, le son choisi des 3 fûts, les fûts
// coupés et 4 octets de réserve. Rend le nombre d'octets.
static size_t ecrire_ancien(const projet_t *p, int version, uint8_t *o);

// Un projet des versions 6 à 9, octet par octet : celui d'aujourd'hui, mais des patchs
// de 40 réglages, arrêté où s'arrêtait la version (« fin », sa taille).
static void ecrire_v9(const projet_t *p, int version, size_t fin, uint8_t *o)
{
    static uint8_t tout[sizeof(projet_t)];
    const uint8_t *x = (const uint8_t *)p;
    size_t n = offsetof(projet_t, pistes);
    memcpy(tout, x, n);
    for (int t = 0; t < NB_PISTES; t++)
    {
        const size_t piste = offsetof(piste_t, patch) + 40;
        memcpy(tout + n, &p->pistes[t], piste);
        n += piste;
    }
    memcpy(tout + n, x + offsetof(projet_t, batterie), sizeof(projet_t) - offsetof(projet_t, batterie));
    memcpy(o, tout, fin);
    o[4] = (uint8_t)version;
    o[5] = 0;
    o[6] = (uint8_t)(fin & 255);
    o[7] = (uint8_t)(fin >> 8);
}

// Ce qu'en rend la relecture : ses patchs, au même son (patch_depuis_v9).
static void patchs_attendus(projet_t *p)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        patch_depuis_v9(&p->pistes[t].patch);
        if (p->samples[t][0])
            p->pistes[t].patch.p[P_LFO_LARGEUR] = 0;
    }
}

static size_t ecrire_ancien(const projet_t *p, int version, uint8_t *o)
{
    size_t n, entete = offsetof(projet_t, pistes);
    if (version == 1)
    {
        memcpy(o, p, 8);
        memcpy(o + 8, (const uint8_t *)p + 8 + NOM_MAX, entete - 8 - NOM_MAX);
        n = entete - NOM_MAX;
    }
    else
    {
        memcpy(o, p, entete);
        n = entete;
    }
    #define OCTET(v) (o[n++] = (uint8_t)(v))
    #define PAS_ANCIEN(s) (OCTET((s)->on), OCTET((s)->val), OCTET((s)->vel), OCTET((s)->duree), OCTET((s)->prob))
    for (int t = 0; t < NB_PISTES; t++)
    {
        const piste_t *pi = &p->pistes[t];
        for (int i = 0; i < 16; i++)
            PAS_ANCIEN(&pi->pas[i]);
        OCTET(pi->longueur);
        OCTET(pi->canal);
        OCTET(pi->sortie);
        OCTET(pi->octave);
        OCTET(pi->muet);
        OCTET(pi->mode);
        OCTET(pi->etendue);
        OCTET(pi->reserve);
        for (int k = 0; k < (version <= 2 ? 32 : 40); k++)
            OCTET(pi->patch.p[k]);
    }
    if (version >= 4)
    {
        const batterie_t *b = &p->batterie;
        for (int f = 0; f < 3; f++)
            for (int i = 0; i < 16; i++)
                PAS_ANCIEN(&b->pas[f][i]);
        OCTET(b->longueur);
        OCTET(b->canal);
        OCTET(b->sortie);
        OCTET(b->muet);
        for (int f = 0; f < 3; f++)
            for (int k = 0; k < 4; k++)
                OCTET(b->son[f][k]);
        for (int f = 0; f < 3; f++)
            OCTET(b->echo[f]);
        OCTET(0);
        if (version >= 5)
        {
            for (int f = 0; f < 3; f++)
                OCTET(b->modele[f]);
            OCTET(b->muets);
            for (int k = 0; k < 4; k++)
                OCTET(0);
        }
    }
    #undef PAS_ANCIEN
    #undef OCTET
    o[4] = (uint8_t)version;
    o[5] = 0;
    o[6] = (uint8_t)(n & 255);
    o[7] = (uint8_t)(n >> 8);
    return n;
}

// Une carte de noms pour projet_fichier_choisir : pris s'il est dans la
// liste (terminée par NULL, ou de 4), sans distinguer la casse.
static bool essai_pris(const char *fichier, void *ctx)
{
    const char *const *pris = ctx;
    for (int i = 0; i < 4 && pris[i]; i++)
        if (!strcasecmp(pris[i], fichier))
            return true;
    return false;
}

static bool essai_tout_pris(const char *fichier, void *ctx)
{
    return true;
}

static void essai_fichiers(void)
{
    titre("robustesse : fichiers de projet abîmés");
    projet_t p, q;
    projet_defaut(&p);
    // Des pas jusqu'au 64e, sur des longueurs différentes
    p.pistes[PISTE_MELODIE].longueur = PAS_MAX;
    p.pistes[PISTE_MELODIE].pas[PAS_MAX - 1].on = 1;
    p.pistes[PISTE_MELODIE].pas[PAS_MAX - 1].val = 77;
    p.pistes[PISTE_BASSE].longueur = 37;
    p.pistes[PISTE_BASSE].pas[36].on = 1;
    p.batterie.longueur = 48;
    p.batterie.pas[FUT_CAISSE][47].on = 1;
    VERIFIER(projet_relire(&p, sizeof(p), &q) && !memcmp(&p, &q, sizeof(p)), "un projet ne se relit pas tel quel");
    VERIFIER(!projet_relire(&p, sizeof(p) - 1, &q), "un fichier coupé est accepté");
    // Octets au hasard derrière un en-tête juste : relus et bornés
    for (int k = 0; k < 500; k++)
    {
        uint8_t o[sizeof(projet_t)];
        for (size_t i = 0; i < sizeof(o); i++)
            o[i] = (uint8_t)au_hasard(256);
        memcpy(o, &p, 8);
        if (projet_relire(o, sizeof(o), &q))
        {
            projet_t r = q;
            VERIFIER(projet_valider(&r) && !memcmp(&r, &q, sizeof(q)), "un projet relu n'est pas dans ses bornes");
        }
    }
    projet_t r = p;
    r.pistes[PISTE_MELODIE].longueur = 0;
    r.batterie.longueur = 200;
    VERIFIER(projet_valider(&r) && r.pistes[PISTE_MELODIE].longueur == 1 && r.batterie.longueur == PAS_MAX,
             "longueurs bornées : %d et %d", r.pistes[PISTE_MELODIE].longueur, r.batterie.longueur);

    titre("projets : un sample par piste (version 8), un nom de fichier dangereux ou abîmé s'oublie");
    r = p;
    strcpy(r.samples[0], "aurora");
    strcpy(r.samples[1], "Copie de Mac");
    strcpy(r.samples[3], "trente_et_un_octets_tout_juste_");
    VERIFIER(strlen(r.samples[3]) == FICHIER_MAX - 1 && projet_relire(&r, sizeof(r), &q) && !memcmp(&r, &q, sizeof(r)),
             "les noms ne reviennent pas : « %s », « %s », « %s »", q.samples[0], q.samples[1], q.samples[3]);
    strcpy(r.samples[0], "../projets/demo");
    strcpy(r.samples[1], ".cache");
    static const char RESTE[] = "a\0reste d'un autre nom";
    memcpy(r.samples[2], RESTE, sizeof(RESTE));
    memset(r.samples[3], 'x', FICHIER_MAX);      // sans zéro final
    VERIFIER(projet_relire(&r, sizeof(r), &q) && !q.samples[0][0] && !q.samples[1][0] && !strcmp(q.samples[2], "a")
             && strlen(q.samples[3]) == FICHIER_MAX - 1, "noms gardés : « %s », « %s », « %s », « %.32s »", q.samples[0],
             q.samples[1], q.samples[2], q.samples[3]);
    int restes = 0;
    for (int t = 0; t < NB_PISTES; t++)
        for (size_t i = strlen(q.samples[t]); i < FICHIER_MAX; i++)
            restes += q.samples[t][i] != 0;
    VERIFIER(restes == 0, "%d octets après la fin des noms", restes);

    titre("projets : la version 7 se relit telle quelle, sans sample");
    {
        // La version 7 : arrêtée avant les samples.
        static uint8_t o[TAILLE_V7];
        projet_defaut(&p);
        p.scenes[2].cycle = 12;
        p.batterie.envoi = 33;
        ecrire_v9(&p, 7, TAILLE_V7, o);
        patchs_attendus(&p);
        memset(&q, 0xAA, sizeof(q));
        VERIFIER(projet_relire(o, TAILLE_V7, &q) && !memcmp(&q, &p, sizeof(q)),
                 "un projet de la version 7 n'est pas repris tel quel");
        VERIFIER(!projet_relire(o, TAILLE_V7 - 1, &q), "un projet v7 coupé est accepté");
        char nom[NOM_MAX];
        VERIFIER(projet_nom_de(o, TAILLE_V7, nom) && !strcmp(nom, p.nom), "nom d'un projet v7 : %s", nom);
    }

    titre("projets : la version 8 se relit telle quelle, sans rien du sampler (le fichier de référence aussi)");
    {
        // La version 8 : arrêtée avant le sampler.
        static uint8_t o[TAILLE_V8];
        projet_defaut(&p);
        strcpy(p.samples[1], "aurora");
        p.batterie.modele[FUT_CAISSE] = 2;
        p.pistes[1].patch.p[P_LFO_LARGEUR] = 50;    // sans effet sur un sample : il n'en prend pas
        ecrire_v9(&p, 8, TAILLE_V8, o);
        patchs_attendus(&p);
        memset(&q, 0xAA, sizeof(q));
        VERIFIER(projet_relire(o, TAILLE_V8, &q) && !memcmp(&q, &p, sizeof(q)),
                 "un projet de la version 8 n'est pas repris tel quel");
        VERIFIER(!projet_relire(o, TAILLE_V8 - 1, &q), "un projet v8 coupé est accepté");
        char nom[NOM_MAX];
        VERIFIER(projet_nom_de(o, TAILLE_V8, nom) && !strcmp(nom, p.nom), "nom d'un projet v8 : %s", nom);

        // Le fichier qu'a écrit le code d'avant (essais/references/, décembre
        // 2026) : ses octets reviennent tels quels, la suite à zéro.
        FILE *f = fopen("references/projet_v8.sds", "rb");
        VERIFIER(f, "references/projet_v8.sds : introuvable");
        size_t lu = f ? fread(o, 1, sizeof(o), f) : 0;
        bool fin = f && fgetc(f) == EOF;
        if (f)
            fclose(f);
        memset(&q, 0xAA, sizeof(q));
        VERIFIER(lu == TAILLE_V8 && fin && o[4] == 8 && projet_relire(o, lu, &q), "la référence : %zu octets, version %d", lu, o[4]);
        // (Hors des patchs, dont l'essai du son dit ce qu'ils deviennent.)
        static uint8_t encore[TAILLE_V8];
        ecrire_v9(&q, 8, TAILLE_V8, encore);
        for (int t = 0; t < NB_PISTES; t++)
        {
            size_t ou = offsetof(projet_t, pistes) + (size_t)t * (offsetof(piste_t, patch) + 40) + offsetof(piste_t, patch);
            memcpy(encore + ou, o + ou, 40);
        }
        VERIFIER(q.version == PROJET_VERSION && q.taille == sizeof(projet_t) && !memcmp(encore, o, TAILLE_V8),
                 "la référence ne revient pas à l'identique");
        int restes = 0;
        for (size_t i = offsetof(projet_t, grains); i < sizeof(q); i++)
            restes += ((uint8_t *)&q)[i] != 0;
        VERIFIER(restes == 0, "%d octets du sampler dans un projet d'avant", restes);
        VERIFIER(!strcmp(q.nom, "Référence v8") && q.tempo == 97 && q.swing == 58 && !strcmp(q.samples[0], "aurora")
                 && !strcmp(q.samples[2], "nuit_blanche") && q.scenes[0].cycle == 12 && q.scenes[0].jouent == 0x5B
                 && q.batterie.modele[FUT_KICK] == 3 && q.batterie.pas[FUT_CHARLEY][5].duree == 3
                 && q.pistes[PISTE_BASSE].longueur == 37, "la référence : « %s », %d BPM, « %s »", q.nom, q.tempo,
                 q.samples[0]);
    }

    titre("projets : la démo d'avant la version 10 (le fichier de référence) est celle d'aujourd'hui");
    {
        static uint8_t o[TAILLE_V9 + 1];
        FILE *f = fopen("references/demo_v9.sds", "rb");
        VERIFIER(f, "references/demo_v9.sds : introuvable");
        size_t lu = f ? fread(o, 1, sizeof(o), f) : 0;
        if (f)
            fclose(f);
        projet_defaut(&p);
        VERIFIER(lu == TAILLE_V9 && o[4] == 9 && projet_relire(o, lu, &q), "la démo d'avant : %zu octets, version %d", lu, o[4]);
        for (int t = 0; t < NB_PISTES; t++)
            for (int k = 0; k < NB_PARAMS; k++)
                VERIFIER(q.pistes[t].patch.p[k] == p.pistes[t].patch.p[k], "%s, %s (%d) : %d avant, %d aujourd'hui", NOMS_PISTES[t],
                         PARAMS[k].nom, k, q.pistes[t].patch.p[k], p.pistes[t].patch.p[k]);
        VERIFIER(!memcmp(&p, &q, sizeof(p)), "la démo d'avant n'est plus celle d'aujourd'hui");
    }

    titre("projets : le sampler (version 9) revient tel quel ; hors de ses bornes, il y est remis");
    {
        projet_defaut(&p);
        static const uint8_t NUAGE[GRAIN_OCTETS] = { 1, 127, 127, 127, 200, 1, 127, 127, 127, 127, 3, 127, 127, 5, 100, 100,
                                                     6, 127, 127, 127, 127, 1, 3, 127, 1 };
        memcpy(p.grains[PISTE_ARPEGE], NUAGE, GRAIN_OCTETS);
        p.grains[PISTE_BASSE][0] = 2;
        p.places[PISTE_ARPEGE][0] = PLACE_PAS_MAX;
        p.places[PISTE_ARPEGE][PAS_MAX - 1] = 1;
        strcpy(p.samples2[PISTE_ARPEGE], "nuit_blanche");
        strcpy(p.samples2[PISTE_MELODIE], "trente_et_un_octets_tout_juste_");
        p.envers[PISTE_ACCORDS] = ENVERS_OUI;
        p.envers[PISTE_MELODIE] = ENVERS_ALTERNE;
        strcpy(p.samples_futs[FUT_KICK], "kick_de_la_carte");
        strcpy(p.samples_futs[FUT_CHARLEY], "charley");
        p.etouffe[FUT_CHARLEY] = ETOUFFE_MAX;
        p.etouffe[FUT_CAISSE] = 1;
        static const uint8_t ECHO[ECHO_GRAIN_OCTETS] = { 5, 127, 127, 1 };
        memcpy(p.echo_grain, ECHO, sizeof(ECHO));
        memset(&q, 0xAA, sizeof(q));
        VERIFIER(projet_relire(&p, sizeof(p), &q) && !memcmp(&p, &q, sizeof(p)), "le sampler ne revient pas tel quel");
        // La version 9 : le projet d'aujourd'hui, des patchs de 40 réglages.
        {
            static uint8_t o[TAILLE_V9];
            projet_t v9 = p, attendu = p;
            ecrire_v9(&v9, 9, TAILLE_V9, o);
            patchs_attendus(&attendu);
            memset(&q, 0xAA, sizeof(q));
            VERIFIER(projet_relire(o, TAILLE_V9, &q) && !memcmp(&q, &attendu, sizeof(q)),
                     "un projet de la version 9 n'est pas repris au même son");
            VERIFIER(!projet_relire(o, TAILLE_V9 - 1, &q), "un projet v9 coupé est accepté");
        }
        VERIFIER(sizeof(projet_t) == 4312, "un projet de %zu octets", sizeof(projet_t));

        r = p;
        memset(r.grains, 255, sizeof(r.grains));
        memset(r.places, 255, sizeof(r.places));
        memset(r.envers, 255, sizeof(r.envers));
        memset(r.etouffe, 255, sizeof(r.etouffe));
        memset(r.echo_grain, 255, sizeof(r.echo_grain));
        memset(r.reserve9, 255, sizeof(r.reserve9));
        strcpy(r.samples2[0], "../projets/demo");
        strcpy(r.samples_futs[1], ".cache");
        memset(r.samples_futs[2], 'x', FICHIER_MAX);        // sans zéro final
        VERIFIER(projet_relire(&r, sizeof(r), &q), "un sampler hors de ses bornes rend le projet illisible");
        int hors = 0;
        for (int t = 0; t < NB_PISTES; t++)
        {
            hors += memcmp(q.grains[t], NUAGE, 25) != 0 || q.grains[t][0] != 2;     // la lecture : jusqu'à la table d'ondes
            for (int i = 25; i < GRAIN_OCTETS; i++)
                hors += q.grains[t][i] != 0;                                        // la réserve
            for (int i = 0; i < PAS_MAX; i++)
                hors += q.places[t][i] != PLACE_PAS_MAX;
            hors += q.envers[t] != NB_ENVERS - 1;
        }
        VERIFIER(hors == 1 * NB_PISTES, "%d valeurs du sampler hors de leurs bornes", hors - NB_PISTES);
        for (int f = 0; f < NB_FUTS; f++)
            VERIFIER(q.etouffe[f] == ETOUFFE_MAX, "le fût %d étouffé par le groupe %d", f, q.etouffe[f]);
        VERIFIER(!memcmp(q.echo_grain, ECHO, sizeof(ECHO)), "l'écho granulaire : %d %d %d %d", q.echo_grain[0],
                 q.echo_grain[1], q.echo_grain[2], q.echo_grain[3]);
        VERIFIER(!q.samples2[0][0] && !q.samples_futs[1][0] && strlen(q.samples_futs[2]) == FICHIER_MAX - 1
                 && !strcmp(q.samples2[PISTE_ARPEGE], "nuit_blanche"), "noms du sampler : « %s », « %s », « %.32s »",
                 q.samples2[0], q.samples_futs[1], q.samples_futs[2]);
        int restes = 0;
        for (size_t i = 0; i < sizeof(q.reserve9); i++)
            restes += q.reserve9[i] != 0;
        VERIFIER(restes == 0, "%d octets de réserve gardés", restes);
        projet_t encore = q;
        VERIFIER(projet_valider(&encore) && !memcmp(&encore, &q, sizeof(q)), "validé deux fois, le sampler change");
    }

    titre("projets : la version 6 se relit, avec une scène (ce qu'elle jouait) et la batterie telle quelle");
    projet_defaut(&p);
    p.pistes[PISTE_ARPEGE].muet = 1;
    p.batterie.muets = 1 << FUT_CAISSE;
    {
        // La version 6 : le projet d'aujourd'hui sans le set, la batterie
        // sans volume ni envoi (des octets de réserve, nuls).
        static uint8_t o[sizeof(projet_t)];
        projet_t v6 = p;
        v6.batterie.volume = v6.batterie.envoi = 0;
        ecrire_v9(&v6, 6, TAILLE_V6, o);
        projet_t attendu = p;
        patchs_attendus(&attendu);
        memset(attendu.scenes, 0, sizeof(attendu.scenes));
        attendu.nb_scenes = 1;
        scene_nouvelle(&attendu.scenes[0], 1, projet_jouent(&p));
        VERIFIER(projet_relire(o, TAILLE_V6, &q) && !memcmp(&q, &attendu, sizeof(q)),
                 "un projet de la version 6 n'est pas repris tel quel");
        VERIFIER(q.scenes[0].jouent == (JOUENT_TOUT & ~(1 << PISTE_ARPEGE) & ~(1 << (COUPURE_FUT + FUT_CAISSE)))
                 && q.batterie.volume == 100 && q.batterie.envoi == 100 && !strcmp(q.scenes[0].nom, "Scène 1"),
                 "version 6 : la scène joue %02X, la batterie à %d et %d, « %s »", q.scenes[0].jouent,
                 q.batterie.volume, q.batterie.envoi, q.scenes[0].nom);
        VERIFIER(!projet_relire(o, TAILLE_V6 - 1, &q), "un projet v6 coupé est accepté");
    }

    titre("projets : les versions 1 à 5 (16 pas) se relisent, les pas d'après éteints");
    projet_defaut(&p);
    // Une version d'avant n'avait que 16 pas : ceux d'après, comme dans un
    // projet vide (la démo en a jusqu'au 64e).
    projet_vide(&q);
    for (int t = 0; t < NB_PISTES; t++)
        memcpy(&p.pistes[t].pas[PAS_V5], &q.pistes[t].pas[PAS_V5], sizeof(pas_t) * (PAS_MAX - PAS_V5));
    for (int f = 0; f < NB_FUTS; f++)
        memcpy(&p.batterie.pas[f][PAS_V5], &q.batterie.pas[f][PAS_V5], sizeof(pas_t) * (PAS_MAX - PAS_V5));
    p.pistes[PISTE_BASSE].longueur = 12;
    p.pistes[PISTE_ARPEGE].pas[15].on = 1;
    p.batterie.longueur = 14;
    p.batterie.modele[FUT_CAISSE] = 2;
    p.batterie.muets = 1 << FUT_CHARLEY;
    static const size_t TAILLES[6] = { 0, 600, 624, TAILLE_V3, TAILLE_V4, TAILLE_V5 };
    for (int v = 5; v >= 1; v--)
    {
        // Ce que la relecture doit rendre : le projet tel quel pour la
        // version 5 (ses pas d'après le 16e sont déjà ceux d'un projet vide) ;
        // sans le son choisi ni les fûts coupés pour la 4 ; sans batterie
        // pour la 3 ; et pour la 2 (et la 1, sans nom) le swing en
        // impulsions (2 : 67 %) et des patchs de 32 réglages, complétés.
        projet_t ecrit = p, attendu = p;
        if (v <= 4)
        {
            memset(attendu.batterie.modele, 0, sizeof(attendu.batterie.modele));
            attendu.batterie.muets = 0;
        }
        if (v <= 3)
            batterie_vide(&attendu.batterie);
        if (v <= 2)
        {
            ecrit.swing = 2;
            attendu.swing = 67;
            for (int t = 0; t < NB_PISTES; t++)
                patch_completer(&attendu.pistes[t].patch);
        }
        patchs_attendus(&attendu);
        if (v == 1)
            strcpy(attendu.nom, "Ancien projet");
        // Le set : une scène, ce qu'il jouait.
        memset(attendu.scenes, 0, sizeof(attendu.scenes));
        attendu.nb_scenes = 1;
        attendu.depart = DEPART_MESURE;
        scene_nouvelle(&attendu.scenes[0], 1, projet_jouent(&attendu));
        static uint8_t o[1024];
        size_t n = ecrire_ancien(&ecrit, v, o);
        VERIFIER(n == TAILLES[v], "version %d : %d octets au lieu de %d", v, (int)n, (int)TAILLES[v]);
        bool lu = projet_relire(o, n, &q);
        VERIFIER(lu && !memcmp(&q, &attendu, sizeof(q)), "un projet de la version %d n'est pas repris tel quel", v);
        for (int t = 0; lu && t < NB_PISTES; t++)
            for (int i = 16; i < PAS_MAX; i++)
                VERIFIER(!q.pistes[t].pas[i].on && q.pistes[t].pas[i].prob == 100,
                         "version %d : le pas %d de la piste %d est allumé", v, i + 1, t);
        char nom[NOM_MAX];
        VERIFIER(projet_nom_de(o, n, nom) && !strcmp(nom, attendu.nom), "nom d'un projet v%d : %s", v, nom);
        VERIFIER(!projet_relire(o, n - 1, &q), "un projet v%d coupé est accepté", v);
    }

    titre("robustesse : noms de projet");
    char n1[NOM_MAX] = "  Mon morceau  ";
    nom_propre(n1);
    VERIFIER(!strcmp(n1, "Mon morceau"), "« %s »", n1);
    char n2[NOM_MAX] = "";
    nom_propre(n2);
    VERIFIER(!strcmp(n2, "Sans titre"), "nom vide : « %s »", n2);
    char n3[NOM_MAX] = "a\x01" "b\x7F" "c";
    nom_propre(n3);
    VERIFIER(!strcmp(n3, "abc"), "caractères de contrôle : « %s »", n3);
    char n4[NOM_MAX] = { 'x', 'x', 'x', (char)0xC3 };    // un é coupé en deux
    nom_propre(n4);
    VERIFIER(!strcmp(n4, "xxx"), "UTF-8 coupé : « %s »", n4);

    titre("fichiers de projet : le nom en snake_case");
    static const char *const NOMS[][2] =
    {
        { "Démo", "demo" },
        { "Mon morceau", "mon_morceau" },
        { "  L'été   2 ", "l_ete_2" },
        { "ÉTÉ À ÇA", "ete_a_ca" },
        { "Cœur & Âme", "coeur_ame" },
        { "ïîôûùüëêèà", "iiouuueeea" },
        { "Straße", "strasse" },
        { "TakoTakt Live", "takotakt_live" },
        { "(Essai) #3 !", "essai_3" },
        { "déjà_vu-2", "deja_vu_2" },
        { "×÷", "projet" },
        { "", "projet" },
        { "日本", "projet" },
        { "a日b", "a_b" },
        { "abcdefghijklmnopqrstuvw", "abcdefghijklmnopqrstuvw" },
    };
    for (unsigned i = 0; i < sizeof(NOMS) / sizeof(NOMS[0]); i++)
    {
        char f[FICHIER_MAX];
        projet_fichier_de(NOMS[i][0], f);
        VERIFIER(!strcmp(f, NOMS[i][1]), "« %s » : %s au lieu de %s", NOMS[i][0], f, NOMS[i][1]);
        VERIFIER(projet_fichier_valide(f), "« %s » donne un fichier refusé : %s", NOMS[i][0], f);
    }
    // Tout nom de projet donne un fichier sûr, qui tient (UTF-8 abîmé compris).
    srand(7);
    for (int i = 0; i < 20000; i++)
    {
        char nom[NOM_MAX], f[FICHIER_MAX];
        int n = rand() % NOM_MAX;
        for (int k = 0; k < n; k++)
            nom[k] = (char)(1 + rand() % 255);
        nom[n] = 0;
        projet_fichier_de(nom, f);
        bool sur = projet_fichier_valide(f) && f[0] != '_' && f[strlen(f) - 1] != '_' && !strstr(f, "__");
        for (const char *c = f; *c; c++)
            sur = sur && ((*c >= 'a' && *c <= 'z') || (*c >= '0' && *c <= '9') || *c == '_');
        VERIFIER(sur, "un nom au hasard donne « %s »", f);
        if (!sur)
            break;
    }

    titre("fichiers de projet : un nom libre, ou celui d'où il vient");
    {
        // Une carte de noms (comme FAT : sans distinguer la casse).
        static const char *const PRIS[] = { "demo", "demo_2", "DEMO_4", "final" };
        struct { const char *nom, *actuel, *attendu; } cas[] =
        {
            { "Démo", "", "demo_3" },           // une copie : le premier libre
            { "Démo", "demo_2", "demo_2" },     // réenregistré : il reste où il est
            { "Démo", "Demo_4", "demo_4" },     // pareil, sans la casse
            { "Démo", "final", "demo_3" },      // renommé : un nouveau fichier
            { "Final", "final", "final" },
            { "Autre", "demo", "autre" },
            { "Démo", "demo_12", "demo_12" },   // venu de demo_12 : il y reste
            { "Démo 2", "", "demo_2_2" },       // demo_2 pris par une copie de Démo
        };
        for (unsigned i = 0; i < sizeof(cas) / sizeof(cas[0]); i++)
        {
            char f[FICHIER_MAX];
            int ok = projet_fichier_choisir(cas[i].nom, cas[i].actuel, essai_pris, (void *)PRIS, f);
            VERIFIER(ok && !strcmp(f, cas[i].attendu), "« %s » depuis « %s » : %s au lieu de %s", cas[i].nom,
                     cas[i].actuel, f, cas[i].attendu);
        }
        // Un nom long : le numéro tient, la base est coupée.
        char f[FICHIER_MAX];
        static const char *const LONG[] = { "abcdefghijklmnopqrstuvwxyz_abcd", NULL };
        projet_fichier_choisir("abcdefghijklmnopqrstuvwxyz abcde", "", essai_pris, (void *)LONG, f);
        VERIFIER(!strcmp(f, "abcdefghijklmnopqrstuvwxyz_ab_2"), "nom long : %s", f);
        // Tout est pris : aucun.
        VERIFIER(!projet_fichier_choisir("Démo", "", essai_tout_pris, NULL, f) && !f[0], "tout pris : %s", f);
    }
}

// Le rang d'un accord qui n'est qu'à lui parmi huit progressions : sa fondamentale et son octave. Le kᵉ (84 au plus).
static accord_t accord_unique(int k, int duree)
{
    return (accord_t){ (uint8_t)(k % 12), 0, 0, 0, (int8_t)(k / 12 % 7), (uint8_t)duree };
}

// Huit progressions de trois à dix accords, chacun unique, et huit scènes : « ordre » dit ce que joue chacune.
static void huit_progressions(projet_t *p, const uint8_t ordre[NB_SCENES])
{
    static const uint8_t DUREES[NB_PROGRESSIONS][4] = { { 4, 4, 2, 6 }, { 3, 1, 4, 4 }, { 5, 2, 2, 1 }, { 8, 8, 1, 3 },
                                                        { 1, 1, 1, 2 }, { 4, 4, 4, 4 }, { 7, 3, 2, 2 }, { 16, 2, 1, 1 } };
    for (int g = 0, k = 0; g < NB_PROGRESSIONS; g++)
    {
        const int nb = 3 + g;
        *projet_nb_accords(p, g) = (uint8_t)nb;
        for (int i = 0; i < nb; i++)
            projet_accords(p, g)[i] = accord_unique(k++, DUREES[g][i % 4]);
    }
    p->nb_scenes = NB_SCENES;
    for (int s = 0; s < NB_SCENES; s++)
    {
        scene_nouvelle(&p->scenes[s], s + 1, JOUENT_TOUT);
        p->scenes[s].progression = ordre[s];
    }
}

static const uint8_t DANS_L_ORDRE[NB_SCENES] = { 0, 1, 2, 3, 4, 5, 6, 7 };

static void essai_progressions_projet(void)
{
    static projet_t p, q, r;
    titre("progressions : huit scènes, huit progressions reviennent telles quelles ; hors de leurs bornes, elles y sont remises");
    projet_defaut(&p);
    huit_progressions(&p, DANS_L_ORDRE);
    // (au-delà du dernier accord, rien n'a de sens : la relecture y met ce qu'elle veut, une fois)
    VERIFIER(projet_relire(&p, sizeof(p), &q), "illisible");
    p = q;
    VERIFIER(projet_relire(&p, sizeof(p), &q) && !memcmp(&p, &q, sizeof(p)), "elles ne reviennent pas telles quelles");
    for (int g = 0, k = 0; g < NB_PROGRESSIONS; g++)
    {
        VERIFIER(*projet_nb_accords(&q, g) == 3 + g && projet_progression(&q, g) == g, "%c : %d accords, la scène %d joue %c",
                 'A' + g, *projet_nb_accords(&q, g), g + 1, 'A' + projet_progression(&q, g));
        for (int i = 0; i < 3 + g; i++, k++)
            VERIFIER(projet_accords(&q, g)[i].fond == k % 12 && projet_accords(&q, g)[i].octave == k / 12, "%c, accord %d",
                     'A' + g, i + 1);
    }
    VERIFIER(projet_accords(&q, 0) == q.accords && projet_nb_accords(&q, 0) == &q.nb_accords, "A n'est plus à sa place");
    VERIFIER(projet_progression(&q, -1) == 0 && projet_progression(&q, NB_SCENES) == 0, "une scène qui n'existe pas");

    r = p;
    memset(r.progressions, 255, sizeof(r.progressions));
    memset(r.nb_progressions, 255, sizeof(r.nb_progressions));
    r.scene = 255;
    for (int s = 0; s < NB_SCENES; s++)
    {
        r.scenes[s].progression = (uint8_t)(s < 4 ? 255 - s : s);
        r.scenes[s].reserve = 255;
    }
    r.nb_progressions[5] = 0;       // G n'est pas écrite : la scène 7, qui la demande, joue A
    VERIFIER(projet_relire(&r, sizeof(r), &q), "des progressions hors de leurs bornes rendent le projet illisible");
    int hors = 0;
    for (int g = 1; g < NB_PROGRESSIONS; g++)
        for (int i = 0; i < NB_ACCORDS; i++)
        {
            const accord_t *a = &projet_accords(&q, g)[i];
            if (g == 6)
                hors += a->fond || a->qualite || a->renv || a->voicing || a->octave || a->duree;
            else
                hors += a->fond != 11 || a->qualite != NB_QUALITES - 1 || a->renv != 3 || a->voicing != NB_VOICINGS - 1
                        || a->octave != 0 || a->duree != 16;
        }
    VERIFIER(hors == 0, "%d accords hors de leurs bornes", hors);
    for (int s = 0; s < NB_SCENES; s++)
        VERIFIER(q.scenes[s].progression == (s < 4 || s == 6 ? 0 : s) && !q.scenes[s].reserve, "la scène %d joue %c", s + 1,
                 'A' + q.scenes[s].progression);
    VERIFIER(*projet_nb_accords(&q, 1) == NB_ACCORDS && *projet_nb_accords(&q, 6) == 0 && !q.scene,
             "B : %d accords, G : %d, la scène %d", *projet_nb_accords(&q, 1), *projet_nb_accords(&q, 6), q.scene + 1);
    r = q;
    VERIFIER(projet_valider(&r) && !memcmp(&r, &q, sizeof(q)), "validées deux fois, elles changent");

    titre("progressions : la version 10 se relit telle quelle, tout dans A ; elle reprend ses octets");
    {
        static uint8_t o[TAILLE_V10];
        projet_defaut(&p);
        strcpy(p.samples[1], "aurora");
        p.pistes[2].patch.p[NB_PARAMS - 1] = 1;     // un réglage de la version 10
        p.scenes[2].cycle = 12;
        memcpy(o, &p, TAILLE_V10);
        o[4] = 10;
        o[6] = TAILLE_V10 & 255;
        o[7] = TAILLE_V10 >> 8;
        memset(&q, 0xAA, sizeof(q));
        VERIFIER(projet_relire(o, TAILLE_V10, &q) && !memcmp(&q, &p, sizeof(q)), "un projet de la version 10 n'est pas repris tel quel");
        VERIFIER(!memcmp((uint8_t *)&q + 8, o + 8, TAILLE_V10 - 8), "la version 10 ne revient pas à l'octet près");
        int restes = 0;
        for (size_t i = TAILLE_V10; i < sizeof(q); i++)
            restes += ((uint8_t *)&q)[i] != 0;
        for (int s = 0; s < NB_SCENES; s++)
            restes += q.scenes[s].progression != 0;
        VERIFIER(restes == 0, "%d octets de progression dans un projet d'avant", restes);
        VERIFIER(!projet_relire(o, TAILLE_V10 - 1, &q), "un projet v10 coupé est accepté");
        char nom[NOM_MAX];
        VERIFIER(projet_nom_de(o, TAILLE_V10, nom) && !strcmp(nom, p.nom), "nom d'un projet v10 : %s", nom);
        // Un fichier refusé ne touche pas à ce qu'on lui a donné : la carte relit droit dans le projet.
        r = q = p;
        o[6]++;
        VERIFIER(!projet_relire(o, TAILLE_V10, &q) || !memcmp(&q, &r, sizeof(q)), "un fichier refusé a changé le projet");
        static uint8_t faux[sizeof(projet_t)];
        memcpy(faux, &p, sizeof(p));
        faux[6]++;
        faux[20] ^= 1;
        q = p;
        VERIFIER(!projet_relire(faux, sizeof(faux), &q) && !memcmp(&q, &p, sizeof(q)), "un fichier refusé a changé le projet");
    }

    titre("progressions : un fichier de la version 10 (celui de référence) revient à l'octet près ; une seule progression de plus, non");
    {
        static uint8_t o[TAILLE_V10 + 1];
        FILE *f = fopen("references/projet_v10.sds", "rb");
        VERIFIER(f, "references/projet_v10.sds : introuvable");
        size_t lu = f ? fread(o, 1, sizeof(o), f) : 0;
        if (f)
            fclose(f);
        VERIFIER(lu == TAILLE_V10 && o[4] == 10 && projet_relire(o, lu, &q), "la référence : %zu octets, version %d", lu, o[4]);
        VERIFIER(!strcmp(q.nom, "Référence v10") && q.version == PROJET_VERSION && q.nb_accords == 6 && q.accords[3].fond == 3
                 && !strcmp(q.samples2[2], "nuit_blanche") && q.scenes[3].cycle == 12, "la référence : « %s »", q.nom);
        r = q;
        VERIFIER(projet_a_ecrire(&r) == TAILLE_V10 && !memcmp(&r, o, TAILLE_V10), "réécrite, elle n'est plus la même");
        VERIFIER(projet_relire(&r, TAILLE_V10, &p) && !memcmp(&p, &q, sizeof(p)), "elle ne se relit plus");
        r = q;
        VERIFIER(projet_detacher(&r, 1), "le couplet n'a pas ses accords");
        p = r;
        VERIFIER(projet_a_ecrire(&p) == sizeof(projet_t) && !memcmp(&p, &r, sizeof(p)), "à deux progressions, elle s'écrit sans la seconde");
        r.version++;
        VERIFIER(projet_a_ecrire(&r) == sizeof(projet_t) && r.version == PROJET_VERSION + 1, "une version inconnue a changé");
    }

    titre("progressions : des octets au hasard, relus, sont dans leurs bornes, et chaque scène joue une progression écrite");
    projet_defaut(&p);
    for (int k = 0; k < 2000; k++)
    {
        static uint8_t o[sizeof(projet_t)];
        for (size_t i = 0; i < sizeof(o); i++)
            o[i] = (uint8_t)au_hasard(256);
        memcpy(o, &p, 8);
        if (k % 2)          // des nombres d'accords qui ont un sens, une fois sur deux
            for (int g = 1; g < NB_PROGRESSIONS; g++)
                o[offsetof(projet_t, nb_progressions) + g - 1] = (uint8_t)au_hasard(4);
        VERIFIER(projet_relire(o, sizeof(o), &q), "illisible");
        bool bon = true;
        for (int s = 0; s < q.nb_scenes; s++)
            bon &= projet_progression(&q, s) < NB_PROGRESSIONS && *projet_nb_accords(&q, projet_progression(&q, s)) >= 1;
        for (int g = 0; g < NB_PROGRESSIONS; g++)
            for (int i = 0; i < *projet_nb_accords(&q, g); i++)
            {
                const accord_t *a = &projet_accords(&q, g)[i];
                bon &= *projet_nb_accords(&q, g) <= NB_ACCORDS && a->fond <= 11 && a->qualite < NB_QUALITES && a->renv <= 3
                       && a->voicing < NB_VOICINGS && a->octave >= 0 && a->octave <= 6 && a->duree >= 1 && a->duree <= 16;
            }
        r = q;
        VERIFIER(bon && projet_valider(&r) && !memcmp(&r, &q, sizeof(q)), "tirage %d : hors de ses bornes", k);
        if (!bon)
            break;
    }
}

// Les morceaux transcrits (morceaux/*.sds, écrits par morceaux/*.py) : la DS
// relit chacun tel quel, sous le nom de fichier qu'elle lui donnerait, et ses
// sons sont des préréglages de la ROM, à leur volume près.
static void essai_morceaux(void)
{
    titre("morceaux : chaque projet transcrit se relit tel quel, ses sons sont des préréglages");
    static const struct
    {
        const char *nom;
        int tempo, nb_accords;
        const char *sons[NB_PISTES];
    } MORCEAUX[] =
    {
        { "Rëd Blue", 116, 9, { "Stab large", "Basse tenue", "Pad octave", "Lead carré" } },
        { "Moon (And It Went Like)", 59, 4, { "Pad pulsé", "Sub glissé", "Pluck", "Voix" } },
    };
    for (unsigned i = 0; i < sizeof(MORCEAUX) / sizeof(MORCEAUX[0]); i++)
    {
        char fichier[FICHIER_MAX], chemin[64];
        static uint8_t octets[TAILLE_V9 + 1], encore[TAILLE_V9];
        static projet_t p;
        projet_fichier_de(MORCEAUX[i].nom, fichier);
        snprintf(chemin, sizeof(chemin), "../morceaux/%s.sds", fichier);
        FILE *f = fopen(chemin, "rb");
        VERIFIER(f, "%s : introuvable", chemin);
        if (!f)
            continue;
        size_t lu = fread(octets, 1, sizeof(octets), f);
        fclose(f);
        bool relu = lu == TAILLE_V9 && projet_relire(octets, lu, &p);     // sds.py écrit la version 9
        VERIFIER(relu, "%s : %zu octets, illisible", chemin, lu);
        if (!relu)
            continue;
        // Ses patchs exceptés, que la version 10 relit au même son (ceux des préréglages, plus bas).
        ecrire_v9(&p, 9, TAILLE_V9, encore);
        for (int t = 0; t < NB_PISTES; t++)
        {
            size_t ou = offsetof(projet_t, pistes) + (size_t)t * (offsetof(piste_t, patch) + 40) + offsetof(piste_t, patch);
            memcpy(encore + ou, octets + ou, 40);
        }
        VERIFIER(!memcmp(octets, encore, sizeof(encore)), "%s : la validation le change", chemin);
        VERIFIER(!strcmp(p.nom, MORCEAUX[i].nom), "%s : nommé « %s »", chemin, p.nom);
        VERIFIER(p.tempo == MORCEAUX[i].tempo && p.nb_accords == MORCEAUX[i].nb_accords, "%s : %d BPM, %d accords",
                 chemin, p.tempo, p.nb_accords);
        // La grille fait un nombre entier de tours des pistes (64 pas) : elle
        // ne tourne pas contre elles.
        int temps = 0;
        for (int a = 0; a < p.nb_accords; a++)
            temps += p.accords[a].duree;
        VERIFIER(temps > 0 && (temps * 4) % PAS_MAX == 0, "%s : une grille de %d temps", chemin, temps);
        for (int t = 0; t < NB_PISTES; t++)
        {
            int r = prereglage_nomme(MORCEAUX[i].sons[t]);
            VERIFIER(!strcmp(PREREGLAGES[r].nom, MORCEAUX[i].sons[t]), "pas de préréglage « %s »", MORCEAUX[i].sons[t]);
            for (int k = 0; k < NB_PARAMS; k++)
                VERIFIER(k == P_VOLUME || p.pistes[t].patch.p[k] == PREREGLAGES[r].patch.p[k],
                         "%s, %s : %s à %d (%d dans « %s »)", chemin, NOMS_PISTES[t], PARAMS[k].nom,
                         p.pistes[t].patch.p[k], PREREGLAGES[r].patch.p[k], PREREGLAGES[r].nom);
        }
    }
}

static void essai_accords_partout(void)
{
    titre("robustesse : tous les accords, renversements, voicings, octaves");
    int fautes = 0;
    for (int f = 0; f < 12; f++)
        for (int q = 0; q < NB_QUALITES; q++)
            for (int r = 0; r < 4; r++)
                for (int v = 0; v < NB_VOICINGS; v++)
                    for (int o = 0; o <= 6; o++)
                    {
                        accord_t a = { (uint8_t)f, (uint8_t)q, (uint8_t)r, (uint8_t)v, (int8_t)o, 4 };
                        uint8_t n[NOTES_ACCORD_MAX];
                        int c = accord_notes(&a, n);
                        bool bon = c >= 2 && c <= NOTES_ACCORD_MAX;
                        for (int i = 1; i < c; i++)
                            bon &= n[i - 1] <= n[i];
                        char nom[24];
                        accord_nom(&a, nom);
                        bon &= nom[0] != 0;
                        if (!bon && fautes++ < 3)
                            printf("  accord %d %d %d %d %d : %d notes\n", f, q, r, v, o, c);
                    }
    VERIFIER(fautes == 0, "%d accords mal formés", fautes);
}

// LINK : relier un accord à celui d'avant ne change que sa place (renversement, octave, « + Basse »).
static void essai_accords_lies(void)
{
    titre("accords liés");
    // Partout : la fondamentale, la sorte et la durée restent ; la fondamentale reste dessous.
    int fautes = 0;
    for (int f = 0; f < 12; f++)
        for (int q = 0; q < NB_QUALITES; q++)
            for (int f2 = 0; f2 < 12; f2++)
                for (int q2 = 0; q2 < NB_QUALITES; q2++)
                {
                    const accord_t avant = { (uint8_t)f, (uint8_t)q, (uint8_t)(f2 % 3), 0, (int8_t)(q2 % 7), 4 };
                    accord_t a = { (uint8_t)f2, (uint8_t)q2, 0, 0, 3, 7 };
                    accord_lier(&avant, &a);
                    uint8_t n[NOTES_ACCORD_MAX];
                    accord_notes(&a, n);
                    if (!(a.fond == f2 && a.qualite == q2 && a.duree == 7 && n[0] % 12 == f2) && fautes++ < 3)
                        printf("  %d %d puis %d %d : %d %d %d, basse %d\n", f, q, f2, q2, a.fond, a.qualite, a.duree, n[0]);
                }
    VERIFIER(fautes == 0, "%d accords mal reliés", fautes);
    // Une suite partie de Cm9, « + Basse », octave 3 : chacun relié au précédent.
    static const struct { uint8_t fond, qualite, renv; int8_t octave; uint8_t notes[6]; const char *nom; } SUITE_LIEE[] =
    {
        { 5, 18, 2, 2, { 53, 60, 63, 65, 67, 68 }, "Fm9" },
        { 10, 22, 3, 1, { 46, 56, 58, 62, 65, 67 }, "A#13" },
        { 3, 17, 2, 2, { 51, 58, 62, 63, 65, 67 }, "D#maj9" },
        { 8, 27, 3, 1, { 44, 55, 56, 60, 62, 63 }, "G#maj7#11" },
        { 2, 5, 1, 2, { 50, 53, 56, 60, 62 }, "Dm7b5" },
        { 7, 24, 3, 1, { 43, 53, 55, 56, 59, 62 }, "G7b9" },
    };
    accord_t avant = { 0, 18, 0, 3, 3, 4 };
    for (int i = 0; i < (int)(sizeof(SUITE_LIEE) / sizeof(SUITE_LIEE[0])); i++)
    {
        accord_t a = { SUITE_LIEE[i].fond, SUITE_LIEE[i].qualite, 0, 0, 3, 4 };
        accord_lier(&avant, &a);
        uint8_t n[NOTES_ACCORD_MAX];
        const int c = accord_notes(&a, n), attendu = SUITE_LIEE[i].notes[5] ? 6 : 5;
        bool memes = c == attendu;
        for (int k = 0; memes && k < c; k++)
            memes = n[k] == SUITE_LIEE[i].notes[k];
        VERIFIER(memes && a.renv == SUITE_LIEE[i].renv && a.octave == SUITE_LIEE[i].octave && a.voicing == 3,
                 "%s : renv %d octave %d voicing %d, %d notes %d %d %d %d %d %d", SUITE_LIEE[i].nom, a.renv, a.octave,
                 a.voicing, c, n[0], n[1], n[2], n[3], n[4], c > 5 ? n[5] : 0);
        avant = a;
    }
}

// Joue le projet P « secondes » et compte les notes jouées qui ne sont pas
// celles que montre l'écran du haut (seq_notes_du_pas au rang de
// seq_rangs_arpege, sur l'accord en cours).
static void notes_affichees(const char *quoi, int secondes)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        P.pistes[t].sortie = SORTIE_MIDI;
        P.pistes[t].canal = (uint8_t)t;
        for (int i = 0; i < PAS_MAX; i++)
            P.pistes[t].pas[i].prob = 100;
    }
    P.pistes[PISTE_ACCORDS].mode = 0;   // sans égrenage
    seq_init(&P);
    seq_lecture();
    int16_t tampon[BLOC * 2];
    int fautes = 0, vues = 0;
    static uint8_t attendues[NB_PISTES][PAS_MAX][NOTES_ACCORD_MAX];
    int nb_att[NB_PISTES][PAS_MAX];
    for (int k = 0; k < FREQ_ECH * secondes / BLOC; k++)
    {
        // L'accord change au début d'un temps, avec le pas qui y tombe : on
        // lit celui du bloc qui vient d'être calculé (un pas au plus par bloc).
        moteur_rendre(tampon, BLOC);
        const accord_t *accord = &P.accords[seq_accord()];
        for (int t = 0; t < NB_PISTES; t++)
        {
            // Page par page, comme l'écran les montre
            for (int debut = 0; debut < PAS_MAX; debut += NB_PAS)
            {
                int rangs[NB_PAS];
                seq_rangs_arpege(t, debut, rangs);
                for (int j = 0; j < NB_PAS; j++)
                {
                    int i = debut + j;
                    nb_att[t][i] = 0;
                    if (P.pistes[t].pas[i].on && i < P.pistes[t].longueur)
                        nb_att[t][i] = seq_notes_du_pas(t, i, accord, rangs[j], attendues[t][i]);
                }
            }
        }
        uint8_t b[512];
        int n = seq_midi_a_envoyer(b, sizeof(b));
        for (int i = 0; i < n;)
        {
            uint8_t st = b[i];
            int l = st >= 0xF8 ? 1 : 3;
            // Les pistes du synthé (canaux 1 à 4) ; la batterie a son essai.
            if ((st & 0xF0) == 0x90 && b[i + 2] && (st & 15) < NB_PISTES)
            {
                int t = st & 15, pas = seq_pas(t);
                bool trouve = false;
                for (int j = 0; pas >= 0 && j < nb_att[t][pas]; j++)
                    trouve |= attendues[t][pas][j] == b[i + 1];
                vues++;
                if (!trouve && fautes++ < 3)
                    printf("  %s : piste %d, pas %d : note %d jouée, pas montrée\n", quoi, t, pas, b[i + 1]);
            }
            i += l;
        }
    }
    VERIFIER(fautes == 0 && vues > 50, "%s : %d notes sur %d ne sont pas celles montrées", quoi, fautes, vues);
}

static void essai_notes_affichees(void)
{
    titre("robustesse : les notes montrées en haut sont celles qui jouent");
    synthe_init();
    // La démo : un accord de deux mesures, l'arpège continue d'une
    // mesure à l'autre. 36 s : plus de quatre tours de ses quatre mesures.
    projet_defaut(&P);
    P.pistes[PISTE_ARPEGE].mode = ARP_HAUT_BAS;
    notes_affichees("démo", 36);

    // Des accords de trois temps (ils changent au milieu d'une mesure), un
    // arpège de 10 pas, du swing.
    projet_defaut(&P);
    for (int i = 0; i < P.nb_accords; i++)
        P.accords[i].duree = 3;
    P.pistes[PISTE_ARPEGE].longueur = 10;
    P.pistes[PISTE_ARPEGE].mode = ARP_HAUT;
    P.swing = 62;
    notes_affichees("accords de 3 temps, arpège de 10 pas, swing", 12);

    // Des pistes plus longues qu'une page : un arpège de 40 pas (des pas
    // éteints, d'autres allumés au-delà du 16e), une mélodie de 64, une
    // basse de 23, sur des accords de trois temps.
    projet_defaut(&P);
    for (int i = 0; i < P.nb_accords; i++)
        P.accords[i].duree = 3;
    piste_t *arp = &P.pistes[PISTE_ARPEGE];
    arp->longueur = 40;
    arp->mode = ARP_HAUT_BAS;
    for (int i = 0; i < 40; i++)
        arp->pas[i].on = (uint8_t)(i % 5 != 2);
    piste_t *mel = &P.pistes[PISTE_MELODIE];
    mel->longueur = PAS_MAX;
    for (int i = 16; i < PAS_MAX; i += 3)
    {
        mel->pas[i].on = 1;
        mel->pas[i].val = (uint8_t)(60 + i % 12);
    }
    P.pistes[PISTE_BASSE].longueur = 23;
    P.pistes[PISTE_BASSE].pas[20].on = 1;
    notes_affichees("arpège de 40 pas, mélodie de 64, basse de 23", 20);

    // Un seul accord : l'arpège repart à chaque tour (ici chaque mesure),
    // comme l'écran le montre.
    projet_defaut(&P);
    P.nb_accords = 1;
    P.accords[0].duree = 4;
    P.pistes[PISTE_ARPEGE].mode = ARP_HAUT_BAS;
    notes_affichees("un seul accord", 8);

    // Le même, écouté : chaque mesure commence sur la même note d'arpège
    // (Am sur deux octaves en haut-bas : 10 pas par cycle, pas 16).
    projet_defaut(&P);
    P.nb_accords = 1;
    P.accords[0].duree = 4;
    P.pistes[PISTE_ARPEGE].mode = ARP_HAUT_BAS;
    for (int t = 0; t < NB_PISTES; t++)
    {
        P.pistes[t].sortie = SORTIE_MIDI;
        P.pistes[t].canal = (uint8_t)t;
        P.pistes[t].muet = t != PISTE_ARPEGE;
        for (int i = 0; i < NB_PAS; i++)
            P.pistes[t].pas[i].prob = 100;
    }
    seq_init(&P);
    seq_lecture();
    int16_t tampon[BLOC * 2];
    int premieres[4] = { 0 }, nb_mesures = 0, pas_vu = -1;
    while (nb_mesures < 4 && seq_impulsion() < 4 * 4 * PPQN + PPQN)
    {
        moteur_rendre(tampon, BLOC);
        uint8_t b[512];
        int n = seq_midi_a_envoyer(b, sizeof(b));
        for (int i = 0; i < n; i += b[i] >= 0xF8 ? 1 : 3)
            if (b[i] == (0x90 | PISTE_ARPEGE) && b[i + 2] && seq_pas(PISTE_ARPEGE) == 0 && pas_vu != 0
                && nb_mesures < 4)
                premieres[nb_mesures++] = b[i + 1];
        pas_vu = seq_pas(PISTE_ARPEGE);
    }
    VERIFIER(nb_mesures == 4 && premieres[1] == premieres[0] && premieres[2] == premieres[0]
             && premieres[3] == premieres[0], "un seul accord : l'arpège ne repart pas à chaque mesure "
             "(%d mesures, %d %d %d %d)", nb_mesures, premieres[0], premieres[1], premieres[2], premieres[3]);
}

// Un faux Mac, écrit d'après la description du protocole (RFC 6295 et
// AppleMIDI), sans rien reprendre de rtpmidi.c. Comme macOS, il ferme une
// session qui n'a pas eu de synchro (CK 0) depuis une minute.

#define FM_SECONDE 10000u

typedef struct { int canal, len; uint8_t b[600]; } fm_paquet_t;
typedef struct { fm_paquet_t p[64]; int n; } fm_file_t;

static fm_file_t vers_mac, vers_ds;

static void fm_pousser(fm_file_t *f, int canal, const uint8_t *b, int len)
{
    if (f->n < 64 && len <= 600)
    {
        f->p[f->n].canal = canal;
        f->p[f->n].len = len;
        memcpy(f->p[f->n].b, b, (size_t)len);
        f->n++;
    }
}

static uint16_t fm_lit16(const uint8_t *b) { return (uint16_t)(b[0] << 8 | b[1]); }
static uint32_t fm_lit32(const uint8_t *b) { return (uint32_t)b[0] << 24 | (uint32_t)b[1] << 16 | (uint32_t)b[2] << 8 | b[3]; }
static uint64_t fm_lit64(const uint8_t *b) { return (uint64_t)fm_lit32(b) << 32 | fm_lit32(b + 4); }
static void fm_ecr32(uint8_t *b, uint32_t v) { b[0] = (uint8_t)(v >> 24); b[1] = (uint8_t)(v >> 16); b[2] = (uint8_t)(v >> 8); b[3] = (uint8_t)v; }
static void fm_ecr64(uint8_t *b, uint64_t v) { fm_ecr32(b, (uint32_t)(v >> 32)); fm_ecr32(b + 4, (uint32_t)v); }

typedef struct
{
    bool present, donnees;          // invitation acceptée : contrôle, puis données
    uint32_t jeton, ssrc;
    char nom[64];
    uint64_t t_ck0;                 // le dernier CK 0 reçu (ou l'ouverture)
    uint64_t t1, t2;                // le dernier CK 1 envoyé, pour vérifier le CK 2
    int synchros, ck2_faux;
    bool seq_connu;
    uint16_t seq_attendu;
    int seq_trous;
    uint8_t statut;
    uint8_t midi[4096];
    int nb_midi;
} fm_participant_t;

static struct
{
    uint32_t ssrc;
    bool sourd;                     // le réseau est coupé, dans les deux sens
    bool refuse;                    // répond NO aux invitations
    int ok_perdus;                  // OK du port de données qui se perdent
    bool initiateur;                // c'est le Mac qui a invité la DS
    uint64_t t_ck_mac;              // initiateur : son dernier CK 0
    fm_participant_t p;
    int coupures, byes, invitations, refus, ck_hors_donnees, mal_formes;
} M;

static uint8_t fm_ds_midi[4096];
static int fm_nb_ds_midi;
static rtp_t *fm_ds;                // la DS, pour lire l'heure de chaque message
static uint64_t fm_heures[64];
static int fm_nb_heures;

static void fm_ds_envoie(void *ctx, int canal, const uint8_t *b, int len)
{
    (void)ctx;
    if (!M.sourd)
        fm_pousser(&vers_mac, canal, b, len);
}

static void fm_ds_recoit_midi(void *ctx, const uint8_t *m, int len)
{
    (void)ctx;
    if (fm_ds && fm_nb_heures < 64)
        fm_heures[fm_nb_heures++] = fm_ds->heure_msg;
    if (fm_nb_ds_midi + len <= (int)sizeof(fm_ds_midi))
    {
        memcpy(fm_ds_midi + fm_nb_ds_midi, m, (size_t)len);
        fm_nb_ds_midi += len;
    }
}

static void fm_envoie(int canal, const uint8_t *b, int len)
{
    if (!M.sourd)
        fm_pousser(&vers_ds, canal, b, len);
}

// IN, OK, NO, BY : FF FF | deux lettres | version 2 | jeton | SSRC | nom
static void fm_session(int canal, char a, char b, uint32_t jeton, bool nom)
{
    uint8_t p[64] = { 0xFF, 0xFF, (uint8_t)a, (uint8_t)b };
    fm_ecr32(p + 4, 2);
    fm_ecr32(p + 8, jeton);
    fm_ecr32(p + 12, M.ssrc);
    int n = 16;
    if (nom)
    {
        strcpy((char *)p + 16, "Session RTP 1");
        n += 14;
    }
    fm_envoie(canal, p, n);
}

static void fm_ck(int compte, uint64_t t1, uint64_t t2, uint64_t t3)
{
    uint8_t p[36] = { 0xFF, 0xFF, 'C', 'K' };
    fm_ecr32(p + 4, M.ssrc);
    p[8] = (uint8_t)compte;
    fm_ecr64(p + 12, t1);
    fm_ecr64(p + 20, t2);
    fm_ecr64(p + 28, t3);
    fm_envoie(RTP_DONNEES, p, 36);
}

static double fm_vitesse = 1.0;     // celle de l'horloge du Mac, par rapport à la DS

static uint64_t fm_heure(uint64_t t)
{
    return (uint64_t)((double)t * fm_vitesse) + 987654321u;     // l'horloge du Mac n'est pas celle de la DS
}

static void fm_rtp(const uint8_t *b, int len)
{
    fm_participant_t *q = &M.p;
    if (len < 13 || b[0] != 0x80 || (b[1] & 0x7F) != 0x61 || fm_lit32(b + 8) != q->ssrc)
    {
        M.mal_formes++;
        return;
    }
    uint16_t seq = fm_lit16(b + 2);
    if (q->seq_connu && seq != q->seq_attendu)
        q->seq_trous++;
    q->seq_connu = true;
    q->seq_attendu = (uint16_t)(seq + 1);
    int i = 12;
    uint8_t h = b[i++];
    int l = h & 0x0F;
    if (h & 0x80)
        l = (l << 8) | b[i++];
    bool z = (h & 0x20) != 0;
    int fin = i + l;
    if (fin > len)
    {
        M.mal_formes++;
        return;
    }
    bool premier = true;
    while (i < fin)
    {
        if (!premier || z)
        {
            int k = 0;
            while (i < fin && (b[i] & 0x80) && k++ < 3)
                i++;
            i++;
        }
        premier = false;
        if (i >= fin)
            break;
        uint8_t st = (b[i] & 0x80) ? b[i++] : q->statut;
        int n = st >= 0xF8 ? 0 : (((st & 0xF0) == 0xC0 || (st & 0xF0) == 0xD0) ? 1 : 2);
        if (i + n > fin)
        {
            M.mal_formes++;
            break;
        }
        if (q->nb_midi + 1 + n <= (int)sizeof(q->midi))
        {
            q->midi[q->nb_midi++] = st;
            memcpy(q->midi + q->nb_midi, b + i, (size_t)n);
            q->nb_midi += n;
        }
        if (st < 0xF0)
            q->statut = st;
        i += n;
    }
}

static void fm_recoit(int canal, const uint8_t *b, int len, uint64_t t)
{
    fm_participant_t *q = &M.p;
    if (len >= 4 && b[0] == 0xFF && b[1] == 0xFF)
    {
        char a = (char)b[2], c = (char)b[3];
        if (a == 'I' && c == 'N')
        {
            M.invitations++;
            if (len < 17 || fm_lit32(b + 4) != 2 || b[len - 1] != 0)
            {
                M.mal_formes++;
                return;
            }
            uint32_t jeton = fm_lit32(b + 8), ssrc = fm_lit32(b + 12);
            if (M.refuse)
            {
                M.refus++;
                fm_session(canal, 'N', 'O', jeton, false);
                return;
            }
            if (canal == RTP_CTRL)
            {
                memset(q, 0, sizeof(*q));
                q->present = true;
                q->jeton = jeton;
                q->ssrc = ssrc;
                snprintf(q->nom, sizeof(q->nom), "%s", (const char *)b + 16);
                q->t_ck0 = t;
                fm_session(RTP_CTRL, 'O', 'K', jeton, true);
            }
            else if (q->present && q->ssrc == ssrc && q->jeton == jeton)
            {
                q->donnees = true;
                q->t_ck0 = t;
                if (M.ok_perdus > 0)
                    M.ok_perdus--;
                else
                    fm_session(RTP_DONNEES, 'O', 'K', jeton, true);
            }
        }
        else if (a == 'O' && c == 'K' && M.initiateur && len >= 16)
        {
            // La DS accepte l'invitation du Mac : contrôle, puis données.
            if (canal == RTP_CTRL)
            {
                q->ssrc = fm_lit32(b + 12);
                fm_session(RTP_DONNEES, 'I', 'N', q->jeton, true);
            }
            else
            {
                q->donnees = true;
                M.t_ck_mac = 0;
            }
        }
        else if (a == 'B' && c == 'Y')
        {
            if (len >= 16 && q->present && fm_lit32(b + 12) == q->ssrc)
            {
                M.byes++;
                q->present = q->donnees = false;
            }
        }
        else if (a == 'C' && c == 'K')
        {
            if (canal != RTP_DONNEES)
                M.ck_hors_donnees++;
            if (len != 36 || !q->present || !q->donnees || fm_lit32(b + 4) != q->ssrc)
                return;
            int compte = b[8];
            if (compte == 0)
            {
                q->t_ck0 = t;
                q->t1 = fm_lit64(b + 12);
                q->t2 = fm_heure(t);
                fm_ck(1, q->t1, q->t2, 0);
            }
            else if (compte == 1 && M.initiateur)
            {
                fm_ck(2, fm_lit64(b + 12), fm_lit64(b + 20), fm_heure(t));
                q->synchros++;
            }
            else if (compte == 2)
            {
                if (fm_lit64(b + 12) == q->t1 && fm_lit64(b + 20) == q->t2)
                    q->synchros++;
                else
                    q->ck2_faux++;
            }
        }
        return;
    }
    if (canal == RTP_DONNEES && q->present && q->donnees)
        fm_rtp(b, len);
}

static void fm_tache(uint64_t t)
{
    fm_participant_t *q = &M.p;
    if (M.initiateur)
    {
        if (q->present && q->donnees && (!M.t_ck_mac || t - M.t_ck_mac >= 10 * FM_SECONDE))
        {
            M.t_ck_mac = t;
            fm_ck(0, fm_heure(t), 0, 0);
        }
        return;
    }
    // macOS : sans synchro depuis une minute, la session est fermée.
    if (q->present && q->donnees && t - q->t_ck0 > 60 * FM_SECONDE)
    {
        M.coupures++;
        q->present = q->donnees = false;
    }
}

static uint64_t fm_t;

// Ce qui a été envoyé au pas d'avant arrive maintenant.
static void fm_livrer(rtp_t *ds)
{
    static fm_file_t f, g;
    f = vers_mac;
    g = vers_ds;
    vers_mac.n = vers_ds.n = 0;
    for (int i = 0; i < f.n; i++)
        if (!M.sourd)
            fm_recoit(f.p[i].canal, f.p[i].b, f.p[i].len, fm_t);
    for (int i = 0; i < g.n; i++)
        if (!M.sourd)
            rtp_recevoir(ds, g.p[i].canal, g.p[i].b, g.p[i].len, fm_t);
}

// Avance de « duree » (en 0,1 ms), par pas de 10 ms ; chaque paquet met un
// pas à arriver.
static void fm_avancer(rtp_t *ds, uint64_t duree)
{
    for (uint64_t fin = fm_t + duree; fm_t < fin; fm_t += 100)
    {
        fm_livrer(ds);
        rtp_tache(ds, fm_t);
        fm_tache(fm_t);
    }
}

static void fm_init(rtp_t *ds)
{
    memset(&M, 0, sizeof(M));
    M.ssrc = 0x4D414331;
    vers_mac.n = vers_ds.n = 0;
    fm_nb_ds_midi = 0;
    fm_nb_heures = 0;
    fm_ds = ds;
    fm_t = 123456;
    rtp_init(ds, 0x5D5D1234, "Synthe DS", fm_ds_envoie, fm_ds_recoit_midi, NULL);
}

static bool fm_ouverte(const rtp_t *ds)
{
    return ds->etat == RTP_CONNECTE && M.p.present && M.p.donnees;
}

static void essai_horloge_ds(void)
{
    titre("horloge de la DS : TIMER1 et TIMER2, 200 s, tours de TIMER2");
    const uint16_t recharge = (uint16_t)(65536 - 33513);    // TIMER_FREQ(1000) à 33,5 MHz
    horloge_etat_t e = { 0, 0 };
    uint64_t avant = 0, tops = 0;
    int fautes = 0;
    while (tops < 200ull * 33513000u)
    {
        tops += 1 + au_hasard(3000000);           // lue toutes les 0 à 90 ms
        uint64_t ms = tops / 33513;
        uint16_t t1 = (uint16_t)(recharge + tops % 33513);
        uint64_t h = horloge_etendre(&e, (uint16_t)ms, t1, recharge);
        if (h != tops || h < avant)
            fautes++;
        avant = h;
    }
    VERIFIER(fautes == 0, "%d lectures fausses", fautes);
}

static void essai_midi_horodate(void)
{
    titre("MIDI horodaté : chaque impulsion à sa trame exacte, quels que soient les remplissages");
    synthe_init();
    projet_defaut(&P);
    P.tempo = 110;
    P.swing = SWING_DROIT;      // chaque pas sur une impulsion
    P.envoi_horloge = 1;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    seq_init(&P);
    midi_horodate_t e;
    while (seq_midi_horodate(&e))
        ;
    seq_lecture();
    static int16_t tampon[2048 * 2];
    uint32_t f8[2000];
    int nb = 0, notes_hors = 0;
    uint32_t derniere_f8 = 0;
    // 2 000 remplissages au hasard font de 3,4 à 3,9 s de son selon le tirage,
    // parfois moins de 151 impulsions : on rend au moins 4 s (176 impulsions),
    // en finissant par des remplissages qui ne tirent rien (les essais suivants
    // tirent les mêmes nombres qu'avant).
    const uint32_t a_rendre = (uint32_t)(4 * TRAMES_S);
    uint32_t trames = 0;
    for (int k = 0; (k < 2000 || trames < a_rendre) && nb < 2000; k++)
    {
        // Des remplissages de 1 à 700 trames, comme quand l'écran retarde le son
        uint32_t n = k < 2000 ? 1 + au_hasard(au_hasard(8) ? 40 : 700) : 256;
        moteur_rendre(tampon, (int)n);
        trames += n;
        while (seq_midi_horodate(&e))
        {
            if (e.m[0] == 0xF8 && nb < 2000)
                f8[nb++] = derniere_f8 = e.trame;
            else if ((e.m[0] & 0xF0) == 0x90 && e.m[2] && nb && e.trame != derniere_f8)
                notes_hors++;
        }
    }
    double attendu = TRAMES_S * 60.0 / (110 * PPQN);
    int fautes = 0;
    for (int i = 1; i < nb; i++)
    {
        double d = (double)(f8[i] - f8[i - 1]) - attendu;
        if (d > 1.0 || d < -1.0)
            fautes++;
    }
    double total = (double)(f8[nb - 1] - f8[0]) / (nb - 1);
    VERIFIER(nb > 150 && fautes == 0, "%d impulsions en %u trames, %d hors de ±1 trame de %.2f", nb, trames, fautes,
             attendu);
    VERIFIER(total > attendu - 0.01 && total < attendu + 0.01, "période moyenne %.3f au lieu de %.3f", total, attendu);
    VERIFIER(notes_hors == 0, "%d notes pas à la trame de leur impulsion", notes_hors);

    titre("MIDI horodaté : l'heure d'une trame, d'après des remplissages irréguliers du flux");
    const uint32_t tops_s = HORLOGE_BUS, tampon_son = 1024;
    flux_t f = { 0, false };
    // Le vrai son : la trame n est entendue à t0 + n × 1024 tops ; la boucle
    // remplit le tampon toutes les 0,3 à 25 ms, et lit l'horloge un peu avant.
    uint64_t t0 = 5000000, t = t0 - 1024ull * TOPS_PAR_TRAME, rendues = 0;
    double pire = 0;
    for (int k = 0; k < 20000; k++)
    {
        t += 10000 + au_hasard(au_hasard(10) ? 1000000 : 8000000);
        // Jouées à l'heure t : celles avant la trame (t − t0) × fréquence
        uint64_t jouees = t > t0 ? (t - t0) / TOPS_PAR_TRAME : 0;
        uint64_t voulu = jouees + tampon_son;
        uint32_t rempli = (uint32_t)(voulu - rendues);
        uint64_t lu = t - au_hasard(200);           // l'horloge lue juste avant
        flux_mesurer(&f, lu, rendues, rempli, tampon_son, TOPS_PAR_TRAME);
        rendues = voulu;
        if (k > 2000)
        {
            double vrai = (double)t0 + (double)rendues * TOPS_PAR_TRAME;
            double ecart = ((double)flux_heure(&f, rendues, TOPS_PAR_TRAME) - vrai) / tops_s * 1000.0;
            if (ecart < 0)
                ecart = -ecart;
            if (ecart > pire)
                pire = ecart;
        }
    }
    VERIFIER(pire < 0.1, "l'heure d'une trame s'écarte de %.3f ms", pire);
}

static void essai_sortie_clic(void)
{
    titre("sortie son + clic : une impulsion par double croche, à la trame, pleine en tête de mesure");
    synthe_init();
    projet_defaut(&P);
    P.tempo = 120;
    seq_init(&P);
    synthe_casque(CASQUE_CLIC);
    static int16_t t[2048 * 2];
    int16_t droite_avant = 0;
    uint32_t n = 0, debuts[64], niveaux[64], largeurs[64], largeur = 0;
    int nb = 0, hors = 0;
    bool gauche_vivante = false;
    // Un peu à l'arrêt : rien à droite
    for (int k = 0; k < 50; k++)
    {
        moteur_rendre(t, 512);
        for (int i = 0; i < 512; i++)
            hors += t[2 * i + 1] != 0;
    }
    VERIFIER(hors == 0, "%d trames non nulles à droite à l'arrêt", hors);
    seq_lecture();
    uint32_t depart = moteur_trames_sorties();
    while (nb < 40)
    {
        int l = 1 + (int)au_hasard(700);
        moteur_rendre(t, l);
        for (int i = 0; i < l; i++, n++)
        {
            int16_t d = t[2 * i + 1];
            gauche_vivante |= t[2 * i] != 0;
            if (d && !droite_avant && nb < 64)
            {
                debuts[nb] = n;
                niveaux[nb] = (uint32_t)d;
                nb++;
                largeur = 0;
            }
            if (d)
            {
                largeur++;
                if (nb && nb <= 64)
                    largeurs[nb - 1] = largeur;
                if (d != CLIC_FORT && d != CLIC_FAIBLE)
                    hors++;
            }
            droite_avant = d;
        }
    }
    (void)depart;
    int fautes = 0;
    // Une double croche à 120 BPM : 4 091,06 vraies trames ; chaque impulsion
    // à la trame près de sa place depuis la première.
    const double dc = TRAMES_S * 60 / 120 / 4;
    for (int i = 0; i < nb; i++)
    {
        int ecart_i = (int)lround((double)(debuts[i] - debuts[0]) - i * dc);
        if (fautes < 3 && ((ecart_i > 1 || ecart_i < -1) || (largeurs[i] != CLIC_DUREE && i < nb - 1)
                           || niveaux[i] != (uint32_t)(i % 16 == 0 ? CLIC_FORT : CLIC_FAIBLE)))
            printf("  impulsion %d : écart %u, largeur %u, niveau %u\n", i, i ? debuts[i] - debuts[i - 1] : 0,
                   largeurs[i], niveaux[i]);
        if (ecart_i > 1 || ecart_i < -1)        // à la trame près (30 µs)
            fautes++;
        if (largeurs[i] != CLIC_DUREE && i < nb - 1)    // la dernière peut être coupée
            fautes++;
        if (niveaux[i] != (uint32_t)(i % 16 == 0 ? CLIC_FORT : CLIC_FAIBLE))
            fautes++;
    }
    VERIFIER(fautes == 0 && hors == 0, "%d impulsions : %d fautes (écart, largeur ou niveau), %d valeurs autres",
             nb, fautes, hors);
    VERIFIER(gauche_vivante, "rien à gauche : le son manque");
    seq_arret();
    synthe_casque(CASQUE_STEREO);
}

// Une demi-seconde de son (en blocs), puis encore une seconde pour la queue de
// l'écho : l'énergie de chaque côté, et si L et R ont été égaux tout du long.
static void casque_ecouter(double *g, double *d, bool *egaux)
{
    static int16_t b[BLOC * 2];
    *g = *d = 0;
    *egaux = true;
    for (int k = 0; k < 3 * FREQ_ECH / 2 / BLOC; k++)
    {
        if (k == FREQ_ECH / 2 / BLOC)
            synthe_note_off(0, 60);
        synthe_bloc(b);
        for (int i = 0; i < BLOC; i++)
        {
            *g += (double)b[2 * i] * b[2 * i];
            *d += (double)b[2 * i + 1] * b[2 * i + 1];
            *egaux &= b[2 * i] == b[2 * i + 1];
        }
    }
}

// Le synthé prêt (une note qui s'envoie à l'écho), et la batterie envoyée à
// l'écho elle aussi, dans la sortie « mode » ; rien ne sonne encore.
static void casque_preparer(casque_t mode)
{
    synthe_init();
    synthe_casque(mode);
    patch_t p = PREREGLAGES[0].patch;
    p.p[P_ECHO] = 127;
    synthe_patch(0, &p);
    synthe_echo(FREQ_ECH / 8, 100, 127);
    batterie_t bat;
    batterie_vide(&bat);
    for (int f = 0; f < NB_FUTS; f++)
    {
        synthe_batterie(f, 0, bat.son[f]);
        synthe_batterie_echo(f, 127);
    }
}

static void essai_sortie_separee(void)
{
    titre("sortie séparée : le synthé et son écho à gauche, la batterie seule et sèche à droite");
    double g, d;
    bool egaux;

    casque_preparer(CASQUE_SEPARE);
    VERIFIER(synthe_casque_mode() == CASQUE_SEPARE, "mode %d", synthe_casque_mode());
    synthe_note_on(0, 60, 120);
    casque_ecouter(&g, &d, &egaux);
    VERIFIER(g > 1e8 && d == 0, "une note sans batterie : gauche %.0f, droite %.0f (muette attendue)", g, d);

    casque_preparer(CASQUE_SEPARE);
    synthe_frappe(FUT_KICK, 127, 0);
    synthe_frappe(FUT_CAISSE, 127, 3);
    synthe_frappe(FUT_CHARLEY, 127, 7);
    casque_ecouter(&g, &d, &egaux);
    VERIFIER(d > 1e8 && g == 0, "une frappe sans note : droite %.0f, gauche %.0f (muette attendue, écho compris)", d,
             g);

    // Les deux ensemble : chacun de son côté, au même niveau que seul.
    casque_preparer(CASQUE_SEPARE);
    synthe_frappe(FUT_KICK, 127, 0);
    casque_ecouter(&g, &d, &egaux);
    double kick = d;
    casque_preparer(CASQUE_SEPARE);
    synthe_note_on(0, 60, 120);
    synthe_frappe(FUT_KICK, 127, 0);
    casque_ecouter(&g, &d, &egaux);
    // (À un rien près : seule, la frappe finie, le silence coupe aussi la
    // queue du passe-haut de sortie, que la note laisse aller.)
    VERIFIER(g > 1e8 && fabs(d - kick) < kick * 1e-3, "note et frappe : gauche %.0f, droite %.0f (%.0f seule)", g,
             d, kick);

    // En stéréo, rien ne change : la batterie au centre, avec son écho.
    casque_preparer(CASQUE_STEREO);
    synthe_frappe(FUT_KICK, 127, 0);
    casque_ecouter(&g, &d, &egaux);
    double stereo_g = g;
    VERIFIER(g > 1e8 && d > 1e8 && !egaux, "stéréo : la frappe et son écho ping-pong (g %.0f, d %.0f, égaux %d)", g,
             d, egaux);
    casque_preparer(CASQUE_STEREO);
    synthe_batterie_echo(FUT_KICK, 0);
    synthe_frappe(FUT_KICK, 127, 0);
    casque_ecouter(&g, &d, &egaux);
    VERIFIER(g > 1e8 && egaux && g < stereo_g, "stéréo, sèche : au centre (égaux %d, g %.0f)", egaux, g);
    // Sèche, la batterie a le même niveau qu'à droite en sortie séparée.
    VERIFIER(g == kick, "stéréo sèche %.0f, séparée %.0f : niveaux différents", g, kick);

    // En son + clic, la batterie reste dans le son (à gauche), le clic à droite.
    casque_preparer(CASQUE_CLIC);
    synthe_frappe(FUT_KICK, 127, 0);
    casque_ecouter(&g, &d, &egaux);
    VERIFIER(g > 1e8 && d == 0, "son + clic à l'arrêt : gauche %.0f, droite %.0f", g, d);

    synthe_casque((casque_t)7);
    VERIFIER(synthe_casque_mode() == CASQUE_STEREO, "une sortie inconnue donne %d", synthe_casque_mode());
}

// Son ici éteint (un miroir joue le son à sa place) : le synthé ne calcule
// plus rien, mais tout avance comme si. La démo jouée deux fois, avec et
// sans son, comparée au bloc près : les mêmes notes et frappes au synthé
// (l'espion), à la même trame ; les mêmes voix prises (une voix relâchée se
// libère quand elle l'aurait fait), les mêmes frappes en cours, le même pas
// à l'écran, le même clic à droite.
typedef struct
{
    uint32_t trame;
    uint8_t quoi, a, b, c;
} ailleurs_evt_t;
#define AILLEURS_EVTS 30000
#define AILLEURS_BLOCS 9000     // ≈ 8,8 s : 6 s de lecture, puis les relâches
static ailleurs_evt_t ailleurs_evts[2][AILLEURS_EVTS];
static int ailleurs_nb[2], ailleurs_qui;
static uint32_t ailleurs_debut;

typedef struct
{
    uint8_t voix[NB_PISTES];
    int8_t pas[NB_PISTES];
    uint8_t frappes;
    uint32_t clic;          // l'empreinte de la droite
} ailleurs_bloc_t;
static ailleurs_bloc_t ailleurs_blocs[2][AILLEURS_BLOCS];

static void ailleurs_espion(int quoi, int a, int b, int c)
{
    int q = ailleurs_qui;
    if (ailleurs_nb[q] < AILLEURS_EVTS)
        ailleurs_evts[q][ailleurs_nb[q]++] = (ailleurs_evt_t){ moteur_trames_sorties() - ailleurs_debut,
                                                               (uint8_t)quoi, (uint8_t)a, (uint8_t)b, (uint8_t)c };
}

// La démo, sortie « son + clic » ; rend l'énergie de la gauche et les blocs
// calculés.
static void ailleurs_jouer(int q, bool muet, double *gauche, uint32_t *calcules)
{
    static int16_t son[BLOC * 2];
    // Le bloc entamé se finit, puis quelques blocs de silence : les deux
    // lectures partent du même endroit du flux.
    if (moteur_trames_sorties() % BLOC)
        moteur_rendre(son, BLOC - (int)(moteur_trames_sorties() % BLOC));
    synthe_init();
    projet_defaut(&P);
    seq_init(&P);
    synthe_casque(CASQUE_CLIC);
    synthe_muet(muet);
    for (int b = 0; b < 4; b++)
        moteur_rendre(son, BLOC);
    ailleurs_qui = q;
    ailleurs_nb[q] = 0;
    ailleurs_debut = moteur_trames_sorties();
    synthe_espion = ailleurs_espion;
    uint32_t c0 = synthe_blocs_calcules;
    *gauche = 0;
    seq_lecture();
    for (int b = 0; b < AILLEURS_BLOCS; b++)
    {
        if (b == AILLEURS_BLOCS * 2 / 3)
            seq_arret();
        moteur_rendre(son, BLOC);
        ailleurs_bloc_t *k = &ailleurs_blocs[q][b];
        int n[NB_PISTES];
        synthe_voix_par_piste(n);
        k->frappes = 0;
        for (int t = 0; t < NB_PISTES; t++)
        {
            k->voix[t] = (uint8_t)n[t];
            k->pas[t] = (int8_t)seq_pas(t);
        }
        for (int f = 0; f < NB_FUTS; f++)
            k->frappes |= (uint8_t)(synthe_frappe_en_cours(f) << f);
        uint32_t h = 2166136261u;
        for (int i = 0; i < BLOC; i++)
        {
            h = (h ^ (uint16_t)son[2 * i + 1]) * 16777619u;
            *gauche += (double)son[2 * i] * son[2 * i];
        }
        k->clic = h;
    }
    synthe_espion = NULL;
    *calcules = synthe_blocs_calcules - c0;
    synthe_muet(false);
    synthe_casque(CASQUE_STEREO);
}

static void essai_son_ailleurs(void)
{
    titre("son ici éteint : rien de calculé, la gauche muette ; mêmes notes, voix, frappes, pas et clic, au bloc près");
    double g[2];
    uint32_t calcules[2];
    ailleurs_jouer(0, false, &g[0], &calcules[0]);
    ailleurs_jouer(1, true, &g[1], &calcules[1]);
    VERIFIER(g[0] > 1e9 && calcules[0] > AILLEURS_BLOCS / 2, "avec le son : énergie %.0f, %u blocs calculés", g[0],
             calcules[0]);
    VERIFIER(g[1] == 0 && calcules[1] == 0, "sans son : énergie %.0f, %u blocs calculés", g[1], calcules[1]);
    int notes = 0, ons = 0;
    for (int i = 0; i < ailleurs_nb[0] && i < ailleurs_nb[1]; i++)
    {
        const ailleurs_evt_t *a = &ailleurs_evts[0][i], *b = &ailleurs_evts[1][i];
        if (memcmp(a, b, sizeof(*a)) != 0)
            break;
        notes++;
        ons += a->quoi == ESPION_ON;
    }
    VERIFIER(ailleurs_nb[0] > 300 && ons > 100 && ailleurs_nb[0] < AILLEURS_EVTS && notes == ailleurs_nb[0]
                 && ailleurs_nb[1] == ailleurs_nb[0],
             "%d et %d notes et frappes au synthé ; les mêmes jusqu'à la %de", ailleurs_nb[0], ailleurs_nb[1],
             notes + 1);
    int b = 0, prises = 0, libres_apres = 0;
    for (; b < AILLEURS_BLOCS; b++)
    {
        const ailleurs_bloc_t *x = &ailleurs_blocs[0][b], *y = &ailleurs_blocs[1][b];
        if (memcmp(x, y, sizeof(*x)) != 0)
            break;
        for (int t = 0; t < NB_PISTES; t++)
            prises += x->voix[t];
    }
    for (int t = 0; t < NB_PISTES; t++)
        libres_apres += ailleurs_blocs[1][AILLEURS_BLOCS - 1].voix[t] == 0;
    if (b < AILLEURS_BLOCS)
    {
        const ailleurs_bloc_t *x = &ailleurs_blocs[0][b], *y = &ailleurs_blocs[1][b];
        printf("  bloc %d : voix %d %d %d %d / %d %d %d %d, frappes %x / %x, clic %08x / %08x\n", b, x->voix[0],
               x->voix[1], x->voix[2], x->voix[3], y->voix[0], y->voix[1], y->voix[2], y->voix[3], x->frappes,
               y->frappes, x->clic, y->clic);
    }
    VERIFIER(b == AILLEURS_BLOCS && prises > 1000 && libres_apres == NB_PISTES,
             "voix, frappes, pas ou clic différents au bloc %d sur %d (%d voix·blocs, %d pistes libres à la fin)", b,
             AILLEURS_BLOCS, prises, libres_apres);

    titre("son ici éteint puis rallumé : l'écho d'avant vidé, une note tenue se fait entendre au bloc suivant");
    synthe_init();
    patch_t p = PREREGLAGES[0].patch;
    p.p[P_ECHO] = 127;
    p.p[P_AA] = 0;
    synthe_patch(0, &p);
    synthe_echo(FREQ_ECH / 8, 100, 127);
    static int16_t s[BLOC * 2];
    synthe_note_on(0, 60, 120);
    for (int k = 0; k < 300; k++)
        synthe_bloc(s);
    synthe_note_off(0, 60);
    for (int k = 0; k < 30; k++)
        synthe_bloc(s);
    VERIFIER(!synthe_au_repos(), "l'écho ne sonne plus avant d'éteindre le son");
    synthe_muet(true);
    VERIFIER(synthe_est_muet(), "le son n'est pas éteint");
    // La relâche finit sans rien faire entendre ; la voix se libère.
    int entendu = 0, blocs = 0;
    for (; blocs < 10 * FREQ_ECH / BLOC && synthe_voix_actives(); blocs++)
    {
        synthe_bloc(s);
        for (int i = 0; i < 2 * BLOC; i++)
            entendu += s[i] != 0;
    }
    VERIFIER(entendu == 0 && blocs > 10 && synthe_au_repos(), "sans son : %d échantillons, la voix libre après %d blocs",
             entendu, blocs);
    synthe_muet(false);
    uint32_t c0 = synthe_blocs_calcules;
    for (int k = 0; k < 2 * FREQ_ECH / BLOC; k++)
    {
        synthe_bloc(s);
        for (int i = 0; i < 2 * BLOC; i++)
            entendu += s[i] != 0;
    }
    VERIFIER(entendu == 0 && synthe_blocs_calcules == c0, "le son rallumé fait entendre l'écho d'avant : %d échantillons",
             entendu);
    synthe_muet(true);
    synthe_note_on(0, 64, 120);
    for (int k = 0; k < 20; k++)
        synthe_bloc(s);
    VERIFIER(synthe_voix_actives() > 0, "une note jouée sans son ne prend pas de voix");
    synthe_muet(false);
    int premier = -1;
    for (int k = 0; k < 4 && premier < 0; k++)
    {
        synthe_bloc(s);
        for (int i = 0; i < 2 * BLOC && premier < 0; i++)
            if (s[i])
                premier = k;
    }
    VERIFIER(premier == 0, "la note tenue revient au bloc %d", premier);
    synthe_note_off(0, 64);
}

static void essai_repos(void)
{
    titre("repos : le silence ne se calcule pas, mais la queue de l'écho s'entend jusqu'au bout");
    synthe_init();
    static int16_t b[BLOC * 2];
    for (int k = 0; k < 2 * FREQ_ECH / BLOC; k++)
        synthe_bloc(b);
    VERIFIER(synthe_au_repos(), "pas au repos après 2 s de silence");
    // Une note, l'écho à fond : la queue dure après la fin de la voix.
    patch_t p = PREREGLAGES[0].patch;
    p.p[P_ECHO] = 127;
    p.p[P_AA] = 0;          // attaque immédiate
    p.p[P_AR] = 0;
    synthe_patch(0, &p);
    synthe_echo(FREQ_ECH / 8, 100, 127);
    synthe_note_on(0, 60, 120);
    VERIFIER(!synthe_au_repos(), "au repos avec une note");
    int16_t crete = 0;
    for (int k = 0; k < 8; k++)         // les 8 premiers blocs : 8 ms
    {
        synthe_bloc(b);
        for (int i = 0; i < BLOC * 2; i++)
            crete = b[i] > crete ? b[i] : crete;
    }
    VERIFIER(crete > 100, "la note ne sonne pas tout de suite (crête %d)", crete);
    for (int k = 0; k < FREQ_ECH / 4 / BLOC; k++)
        synthe_bloc(b);
    synthe_note_off(0, 60);
    int blocs_voix = 0;
    while (synthe_voix_actives() && blocs_voix < 4 * FREQ_ECH / BLOC)
    {
        synthe_bloc(b);
        blocs_voix++;
    }
    // La voix finie, l'écho sonne encore
    double queue = 0;
    for (int k = 0; k < FREQ_ECH / 2 / BLOC; k++)
    {
        synthe_bloc(b);
        for (int i = 0; i < BLOC * 2; i++)
            queue += (double)b[i] * b[i];
    }
    VERIFIER(queue > 1e6, "la queue de l'écho a été coupée (énergie %.0f)", queue);
    // Puis le repos, et des blocs tout à zéro
    int k = 0;
    while (!synthe_au_repos() && k < 30 * FREQ_ECH / BLOC)
    {
        synthe_bloc(b);
        k++;
    }
    int non_nuls = 0;
    for (int j = 0; j < 100; j++)
    {
        synthe_bloc(b);
        for (int i = 0; i < BLOC * 2; i++)
            non_nuls += b[i] != 0;
    }
    VERIFIER(synthe_au_repos() && non_nuls == 0, "repos %d après %d blocs, %d échantillons non nuls", synthe_au_repos(), k,
             non_nuls);
    // Le clic continue au repos
    synthe_casque(CASQUE_CLIC);
    synthe_clic(5, CLIC_FORT);
    synthe_bloc(b);
    VERIFIER(b[2 * 5 + 1] == CLIC_FORT && b[2 * 4 + 1] == 0, "pas de clic au repos (%d)", b[2 * 5 + 1]);
    synthe_casque(CASQUE_STEREO);
}

// Un réglage changé d'un coup en jouant : deux rendus identiques sauf ce
// réglage, leur rapport échantillon par échantillon est le gain entendu. Il
// ne doit jamais sauter (un saut s'entend comme un craquement), et doit
// arriver vite à sa valeur.
#define GL_TRAMES (FREQ_ECH * 9 / 10 / BLOC * BLOC)
#define GL_ECHO (FREQ_ECH / 16)
static int16_t gl_ref[GL_TRAMES * 2], gl_regle[GL_TRAMES * 2];

enum { GL_VOLUME, GL_VOLUME_SON, GL_PAN, GL_ENVOI, GL_NIVEAU, GL_RETOUR };

static void gl_changer(int quoi, int v)
{
    switch (quoi)
    {
        case GL_VOLUME: synthe_volume(v); break;
        case GL_VOLUME_SON: synthe_param(0, P_VOLUME, v); break;
        case GL_PAN: synthe_param(0, P_PAN, v); break;
        case GL_ENVOI: synthe_param(0, P_ECHO, v); break;
        case GL_NIVEAU: synthe_echo(GL_ECHO, 127, v); break;
        default: synthe_echo(GL_ECHO, v, 100); break;
    }
}

// Deux notes tenues, l'écho muet ; pour l'envoi, le son tout à droite et
// l'écho seul à gauche ; pour le niveau et le retour de l'écho, sa seule
// traîne, les notes finies. valeurs : prises à 0,25 s puis à 0,6 s (NULL :
// la référence, sans changement). casque : la sortie (séparée : le synthé et
// l'écho en mono à gauche).
static void gl_rendre(int16_t *sortie, int quoi, const int *valeurs, casque_t casque)
{
    synthe_init();
    synthe_casque(casque);
    patch_t p = PREREGLAGES[prereglage_nomme("Pad chaud")].patch;
    p.p[P_AA] = 0;          // attaque immédiate, maintien plein : un son tenu
    p.p[P_AS] = 127;
    p.p[P_AR] = 0;
    bool traine = quoi == GL_NIVEAU || quoi == GL_RETOUR;
    p.p[P_ECHO] = traine ? 127 : 64;
    if (traine)
        p.p[P_VOLUME] = 127;        // une traîne assez forte pour se lire jusqu'au bout
    if (quoi == GL_ENVOI)
        p.p[P_PAN] = 127;
    synthe_patch(0, &p);
    synthe_volume(100);
    synthe_echo(GL_ECHO, traine ? 127 : 0, quoi == GL_ENVOI || traine ? 100 : 0);
    synthe_note_on(0, 57, 70);
    synthe_note_on(0, 64, 70);
    if (traine)
    {
        int16_t b[BLOC * 2];
        for (int t = 0; t < FREQ_ECH / 4; t += BLOC)
            synthe_bloc(b);
        synthe_note_off(0, 57);
        synthe_note_off(0, 64);
        while (synthe_voix_actives())
            synthe_bloc(b);
    }
    for (int t = 0; t < GL_TRAMES; t += BLOC)
    {
        if (valeurs && t == FREQ_ECH / 4 / BLOC * BLOC)
            gl_changer(quoi, valeurs[0]);
        if (valeurs && t == FREQ_ECH * 6 / 10 / BLOC * BLOC)
            gl_changer(quoi, valeurs[1]);
        synthe_bloc(sortie + t * 2);
    }
}

// Le gain du rendu réglé par rapport à la référence, sur un canal, dans les
// 16 trames qui finissent à i : par leurs différences d'une trame à
// l'autre, qu'un reste continu ne trouble pas (le passe-haut de sortie en
// laisse un, qui décline, quand le niveau change). Faux là où la référence
// bouge trop peu pour le lire.
static bool gl_gain(int canal, int i, double *g)
{
    double num = 0, den = 0;
    for (int j = i - 15; j <= i; j++)
    {
        double dr = gl_ref[2 * j + canal] - gl_ref[2 * (j - 1) + canal];
        double dx = gl_regle[2 * j + canal] - gl_regle[2 * (j - 1) + canal];
        num += dr * dx;
        den += dr * dr;
    }
    if (den < 16 * 50.0 * 50.0)
        return false;
    *g = num / den;
    return true;
}

// La plus grande pente du gain sur un canal (0 : gauche, 1 : droite, -1 :
// les deux), par trame, d'une fenêtre de 16 trames à la suivante, et le gain
// moyen sur [de, a[ (en trames). Un saut de g d'un coup se lit g / 16.
static double gl_saut(int canal, int de, int a, double *moyen, int *lus)
{
    static double g[GL_TRAMES];
    static bool ok[GL_TRAMES];
    double saut = 0, somme = 0;
    int n = 0;
    *lus = 0;
    for (int c = 0; c < 2; c++)
    {
        if (canal >= 0 && c != canal)
            continue;
        for (int i = 16; i < GL_TRAMES; i++)
        {
            ok[i] = gl_gain(c, i, &g[i]);
            if (!ok[i])
                continue;
            (*lus)++;
            if (i >= 32 && ok[i - 16])
                saut = fmax(saut, fabs(g[i] - g[i - 16]) / 16);
            if (i >= de && i < a)
            {
                somme += g[i];
                n++;
            }
        }
    }
    *moyen = n ? somme / n : -1;
    return saut;
}

// Le gain attendu une fois le réglage à v (-1 : le retour de l'écho, qui
// s'accumule d'une répétition à l'autre).
static double gl_attendu(int quoi, int canal, int v)
{
    int vp = PREREGLAGES[prereglage_nomme("Pad chaud")].patch.p[P_VOLUME];
    switch (quoi)
    {
        case GL_VOLUME:
        case GL_NIVEAU: return v / 100.0;
        case GL_VOLUME_SON: return (double)v * v / (vp * vp);
        case GL_PAN:
            // Pano du préréglage : 64, le centre (128 de chaque côté).
            return canal == 0 ? (v <= 64 ? 128 : (127 - v) * 128 / 63) / 128.0 : (v >= 64 ? 128 : v * 2) / 128.0;
        case GL_ENVOI: return (v * 128 / 127) / (double)(64 * 128 / 127);
        default: return -1;
    }
}

static void essai_glisse(void)
{
    titre("réglé d'un coup en jouant, ça glisse sans marche : volumes, pano, envoi, niveau et retour de l'écho");
    static const struct
    {
        int quoi, canal;
        const char *nom;
        int valeurs[2];
        casque_t casque;
    } CAS[] = {
        { GL_VOLUME, -1, "volume général", { 20, 127 }, CASQUE_STEREO },
        { GL_VOLUME_SON, -1, "volume du son", { 30, 127 }, CASQUE_STEREO },
        { GL_PAN, 0, "pano (gauche)", { 0, 127 }, CASQUE_STEREO },
        { GL_PAN, 1, "pano (droite)", { 0, 127 }, CASQUE_STEREO },
        { GL_ENVOI, 0, "envoi d'écho", { 10, 127 }, CASQUE_STEREO },
        { GL_NIVEAU, -1, "niveau de l'écho", { 20, 127 }, CASQUE_STEREO },
        { GL_RETOUR, -1, "retour de l'écho", { 70, 127 }, CASQUE_STEREO },
        // Le casque séparé : le synthé et l'écho à gauche, rien à droite.
        { GL_VOLUME, 0, "volume (séparé)", { 20, 127 }, CASQUE_SEPARE },
        { GL_NIVEAU, 0, "niveau (séparé)", { 20, 127 }, CASQUE_SEPARE },
    };
    VERIFIER(PREREGLAGES[prereglage_nomme("Pad chaud")].patch.p[P_PAN] == 64, "le Pad chaud n'est plus au centre");
    for (size_t k = 0; k < sizeof(CAS) / sizeof(CAS[0]); k++)
    {
        gl_rendre(gl_ref, CAS[k].quoi, NULL, CAS[k].casque);
        gl_rendre(gl_regle, CAS[k].quoi, CAS[k].valeurs, CAS[k].casque);
        // Sous le coude de la saturation douce : le rapport des deux rendus
        // est alors le gain seul.
        int crete = 0;
        for (int i = 0; i < GL_TRAMES * 2; i++)
            crete = abs(gl_regle[i]) > crete ? abs(gl_regle[i]) : crete;
        double bas, haut;
        int lus;
        double saut = gl_saut(CAS[k].canal, FREQ_ECH * 45 / 100, FREQ_ECH * 59 / 100, &bas, &lus);
        gl_saut(CAS[k].canal, FREQ_ECH * 8 / 10, GL_TRAMES, &haut, &lus);
        double a_bas = gl_attendu(CAS[k].quoi, CAS[k].canal, CAS[k].valeurs[0]);
        double a_haut = gl_attendu(CAS[k].quoi, CAS[k].canal, CAS[k].valeurs[1]);
        printf("  %-17s saut %.4f, puis %.3f et %.3f (attendus %.3f et %.3f), crête %d, %d lus\n", CAS[k].nom, saut,
               bas, haut, a_bas, a_haut, crete, lus);
        VERIFIER(crete < 24576 && lus > GL_TRAMES / 2, "%s : crête %d, %d échantillons lus", CAS[k].nom, crete, lus);
        VERIFIER(saut < 0.01, "%s : le gain bouge de %.3f par trame", CAS[k].nom, saut);
        if (a_bas >= 0)
            VERIFIER(fabs(bas - a_bas) < 0.01 + 0.02 * a_bas && fabs(haut - a_haut) < 0.01 + 0.02 * a_haut,
                     "%s : %.3f et %.3f au lieu de %.3f et %.3f", CAS[k].nom, bas, haut, a_bas, a_haut);
        else
            VERIFIER(bas >= 0 && bas < 0.7, "%s : la traîne ne baisse pas (%.3f)", CAS[k].nom, bas);
    }

    // L'envoi d'un fût vers l'écho est pris à la frappe, comme son volume :
    // changé pendant une frappe, il attend la suivante.
    titre("écho de la batterie : changé pendant une frappe, pris à la suivante");
    for (int k = 0; k < 2; k++)
    {
        synthe_init();
        static const uint8_t son[NB_SONS_FUT] = { 64, 100, 64, 100 };
        synthe_batterie(FUT_KICK, 0, son);
        synthe_echo(GL_ECHO, 0, 127);
        synthe_batterie_echo(FUT_KICK, 0);
        synthe_frappe(FUT_KICK, 100, 0);
        for (int t = 0; t < GL_TRAMES; t += BLOC)
        {
            if (k && t == 4 * BLOC)
                synthe_batterie_echo(FUT_KICK, 127);
            if (t == GL_TRAMES / 2 / BLOC * BLOC)
                synthe_frappe(FUT_KICK, 100, 0);
            synthe_bloc((k ? gl_regle : gl_ref) + t * 2);
        }
    }
    int avant = 0, apres = 0;
    for (int i = 0; i < GL_TRAMES * 2; i++)
        *(i < GL_TRAMES ? &avant : &apres) += gl_ref[i] != gl_regle[i];
    VERIFIER(avant == 0 && apres > 1000, "%d échantillons changés pendant la frappe, %d à la suivante", avant, apres);
}

// Le temps de l'écho changé en jouant : la lecture passe de l'ancien temps
// au nouveau par un fondu. Un sinus, l'écho seul à gauche : une lecture qui
// saute ferait sauter le signal ; avec le fondu, il ne bouge pas plus d'une
// trame à l'autre que le sinus lui-même.
static const int TEMPS_ECHO[] = { FREQ_ECH / 16, FREQ_ECH / 10, FREQ_ECH / 7, FREQ_ECH / 5, FREQ_ECH / 13, FREQ_ECH / 9 };
// Le premier au départ, puis à 0,2, 0,3, 0,4 et 0,5 s ; le dernier trois
// blocs plus tard, pendant le fondu d'avant : il attend sa fin.
static const int QUAND_ECHO[] = { 0, FREQ_ECH / 5 / BLOC * BLOC, FREQ_ECH * 3 / 10 / BLOC * BLOC,
                                  FREQ_ECH * 4 / 10 / BLOC * BLOC, FREQ_ECH / 2 / BLOC * BLOC,
                                  FREQ_ECH / 2 / BLOC * BLOC + 3 * BLOC };
#define NB_TEMPS_ECHO ((int)(sizeof(TEMPS_ECHO) / sizeof(TEMPS_ECHO[0])))

// premier, dernier : les temps pris (de TEMPS_ECHO), à leur heure ; casque :
// la sortie (séparée : le son et l'écho mêlés à gauche).
static void temps_rendre(int16_t *sortie, int premier, int dernier, casque_t casque)
{
    synthe_init();
    synthe_casque(casque);
    patch_t p = PREREGLAGES[prereglage_nomme("Pad chaud")].patch;
    p.p[P_FORME1] = 3;      // un sinus seul : ni osc 2, ni sub, ni bruit, ni LFO, filtre ouvert
    p.p[P_MIX] = 0;
    p.p[P_SUB] = 0;
    p.p[P_BRUIT] = 0;
    p.p[P_MODE] = MODE_MIX;
    p.p[P_UNISSON] = 0;
    p.p[P_FILTRE] = 0;
    p.p[P_COUPURE] = 127;
    p.p[P_RESO] = 0;
    p.p[P_ENV_FILTRE] = 64;
    p.p[P_SATURATION] = 0;
    p.p[P_LFO_HAUTEUR] = p.p[P_LFO_FILTRE] = p.p[P_LFO_LARGEUR] = p.p[P_TREMOLO] = 0;
    p.p[P_AA] = 0;
    p.p[P_AS] = 127;
    p.p[P_PAN] = 127;       // le son à droite, l'écho seul à gauche
    p.p[P_ECHO] = 127;
    synthe_patch(0, &p);
    synthe_echo(TEMPS_ECHO[premier], 0, 127);
    synthe_note_on(0, 57, 100);
    for (int t = 0; t < GL_TRAMES; t += BLOC)
    {
        for (int k = premier + 1; k <= dernier; k++)
            if (t == QUAND_ECHO[k])
                synthe_echo(TEMPS_ECHO[k], 0, 127);
        synthe_bloc(sortie + t * 2);
    }
}

// Le plus grand écart d'une trame à la suivante, à gauche, sur [de, a[.
static int temps_pas(const int16_t *s, int de, int a)
{
    int m = 0;
    for (int i = de + 1; i < a; i++)
        m = abs(s[2 * i] - s[2 * (i - 1)]) > m ? abs(s[2 * i] - s[2 * (i - 1)]) : m;
    return m;
}

static void essai_temps_echo_casque(casque_t casque)
{
    // La référence : chaque temps, fixe du début à la fin. Le son et l'écho
    // mêlés (en séparé) s'ajoutent plus ou moins selon le temps ; pendant un
    // fondu, le mélange des deux lectures n'est jamais plus fort que le plus
    // fort des deux temps.
    static int16_t fin[GL_TRAMES * 2];
    int debut = TEMPS_ECHO[0] + 2 * BLOC;
    int pas_ref = 0, crete = 0;
    for (int k = 0; k < NB_TEMPS_ECHO; k++)
    {
        temps_rendre(fin, k, k, casque);        // le dernier y reste : le temps final, dès le début
        int pk = temps_pas(fin, debut, GL_TRAMES);
        pas_ref = pk > pas_ref ? pk : pas_ref;
        for (int i = 0; i < GL_TRAMES; i++)
            crete = abs(fin[2 * i]) > crete ? abs(fin[2 * i]) : crete;
    }
    temps_rendre(gl_regle, 0, NB_TEMPS_ECHO - 1, casque);
    int pas = temps_pas(gl_regle, debut, GL_TRAMES);
    // Une fois les fondus finis, la lecture est au dernier temps : le même
    // signal que celui qui l'a eu dès le début, à un reste continu près (le
    // passe-haut se souvient de ce qui a changé).
    int ecart = 0;
    for (int i = FREQ_ECH * 8 / 10; i < GL_TRAMES; i++)
    {
        int d = abs((gl_regle[2 * i] - gl_regle[2 * (i - 1)]) - (fin[2 * i] - fin[2 * (i - 1)]));
        ecart = d > ecart ? d : ecart;
    }
    printf("  %s : crête %d ; d'une trame à l'autre : %d au plus à temps fixe, %d en changeant ; écart final %d\n",
           casque == CASQUE_SEPARE ? "séparé" : "stéréo", crete, pas_ref, pas, ecart);
    VERIFIER(crete > 3000 && crete < 24576, "écho : crête %d", crete);
    VERIFIER(pas <= pas_ref * 6 / 5,
             "temps de l'écho : le signal saute de %d d'une trame à l'autre (%d au plus à temps fixe)", pas, pas_ref);
    VERIFIER(ecart <= 2, "temps de l'écho : pas au dernier temps à la fin (écart %d)", ecart);
}

static void essai_temps_echo(void)
{
    titre("écho : son temps changé en jouant, un fondu de l'ancien au nouveau");
    essai_temps_echo_casque(CASQUE_STEREO);
    essai_temps_echo_casque(CASQUE_SEPARE);
}

static void essai_faux_mac(void)
{
    rtp_t ds;
    char d[64];

    titre("session contre un faux Mac : cinq minutes, notes, synchros");
    fm_init(&ds);
    rtp_connecter(&ds, fm_t);
    rtp_texte_detail(&ds, 5004, fm_t, d, sizeof(d));
    VERIFIER(!strcmp(d, "Invitation 5004 · 1/12"), "détail « %s »", d);
    fm_avancer(&ds, FM_SECONDE);
    VERIFIER(fm_ouverte(&ds), "pas ouverte : DS %s, Mac %d/%d", rtp_texte_etat(&ds), M.p.present, M.p.donnees);
    VERIFIER(!strcmp(M.p.nom, "Synthe DS") && !strcmp(ds.nom_distant, "Session RTP 1"), "noms « %s » « %s »",
             M.p.nom, ds.nom_distant);
    uint8_t attendu[4096];
    int nb_attendu = 0, envois = 0;
    for (int s = 0; s < 300; s++)
    {
        uint8_t m[6] = { 0x90, (uint8_t)(48 + s % 24), 100, 0x80, (uint8_t)(48 + s % 24), 0 };
        if (rtp_envoyer_midi(&ds, m, 6, fm_t) && nb_attendu + 6 <= (int)sizeof(attendu))
        {
            memcpy(attendu + nb_attendu, m, 6);
            nb_attendu += 6;
            envois++;
        }
        fm_avancer(&ds, FM_SECONDE);
        if (!fm_ouverte(&ds))
            break;
    }
    VERIFIER(M.coupures == 0 && fm_ouverte(&ds), "le Mac a coupé %d fois (DS %s)", M.coupures, rtp_texte_etat(&ds));
    VERIFIER(M.p.synchros >= 30 && M.p.ck2_faux == 0, "%d synchros terminées, %d CK 2 faux", M.p.synchros,
             M.p.ck2_faux);
    VERIFIER(M.ck_hors_donnees == 0 && M.mal_formes == 0, "%d CK hors du port de données, %d paquets mal formés",
             M.ck_hors_donnees, M.mal_formes);
    VERIFIER(envois == 300 && M.p.nb_midi == nb_attendu && !memcmp(M.p.midi, attendu, (size_t)nb_attendu),
             "notes : %d envois, %d octets lus sur %d", envois, M.p.nb_midi, nb_attendu);
    VERIFIER(M.p.seq_trous == 0, "%d trous dans les numéros de paquet", M.p.seq_trous);
    VERIFIER(ds.latence >= 50 && ds.latence <= 150, "latence %d (0,1 ms)", (int)ds.latence);
    rtp_texte_detail(&ds, 5004, fm_t, d, sizeof(d));
    VERIFIER(!strncmp(d, "Ouverte · ", 11) && strstr(d, " ms"), "détail « %s »", d);

    titre("session : le OK du port de données se perd");
    fm_init(&ds);
    M.ok_perdus = 2;
    rtp_connecter(&ds, fm_t);
    fm_avancer(&ds, 5 * FM_SECONDE);
    VERIFIER(fm_ouverte(&ds), "pas ouverte après deux OK perdus : %s", rtp_texte_etat(&ds));
    fm_avancer(&ds, 120 * FM_SECONDE);
    VERIFIER(M.coupures == 0 && fm_ouverte(&ds), "coupée ensuite (%d)", M.coupures);

    titre("session : le Mac oublie la DS (redémarré), elle s'en rend compte et revient");
    int ouvertures = (int)ds.ouvertures;
    memset(&M.p, 0, sizeof(M.p));
    fm_avancer(&ds, 33 * FM_SECONDE);
    VERIFIER(ds.etat == RTP_PERDU || ds.etat == RTP_INVITE_CTRL || fm_ouverte(&ds), "après 33 s : %s",
             rtp_texte_etat(&ds));
    fm_avancer(&ds, 10 * FM_SECONDE);
    VERIFIER(fm_ouverte(&ds) && (int)ds.ouvertures == ouvertures + 1, "pas revenue : %s, %u ouvertures",
             rtp_texte_etat(&ds), ds.ouvertures);
    fm_avancer(&ds, 90 * FM_SECONDE);
    VERIFIER(M.coupures == 0 && fm_ouverte(&ds), "recoupée (%d)", M.coupures);

    titre("session : le Mac ferme (BY), la DS réinvite");
    fm_session(RTP_CTRL, 'B', 'Y', M.p.jeton, false);
    M.p.present = M.p.donnees = false;
    fm_avancer(&ds, FM_SECONDE);
    VERIFIER(ds.etat == RTP_FERME, "après le BY : %s", rtp_texte_etat(&ds));
    rtp_texte_detail(&ds, 5004, fm_t, d, sizeof(d));
    VERIFIER(!strcmp(d, "Fermée par le Mac · essai dans 4 s"), "détail « %s »", d);
    fm_avancer(&ds, 6 * FM_SECONDE);
    VERIFIER(fm_ouverte(&ds), "pas rouverte : %s", rtp_texte_etat(&ds));

    titre("session : le Mac injoignable, puis de retour");
    fm_init(&ds);
    M.sourd = true;
    rtp_connecter(&ds, fm_t);
    fm_avancer(&ds, 14 * FM_SECONDE);
    rtp_texte_detail(&ds, 5004, fm_t, d, sizeof(d));
    VERIFIER(ds.etat == RTP_SANS_REPONSE && !strncmp(d, "5004 muet · essai dans ", 24), "état %s, « %s »",
             rtp_texte_etat(&ds), d);
    M.sourd = false;
    fm_avancer(&ds, 8 * FM_SECONDE);
    VERIFIER(fm_ouverte(&ds), "pas ouverte une fois le Mac revenu : %s", rtp_texte_etat(&ds));

    titre("session : le port de données du Mac ne répond pas");
    fm_init(&ds);
    M.ok_perdus = 1000;
    rtp_connecter(&ds, fm_t);
    fm_avancer(&ds, 14 * FM_SECONDE);
    rtp_texte_detail(&ds, 5004, fm_t, d, sizeof(d));
    VERIFIER(!strncmp(d, "5005 muet", 9), "détail « %s »", d);

    titre("session : refusée, puis acceptée");
    fm_init(&ds);
    M.refuse = true;
    rtp_connecter(&ds, fm_t);
    fm_avancer(&ds, FM_SECONDE);
    VERIFIER(ds.etat == RTP_REFUSE, "état %s", rtp_texte_etat(&ds));
    M.refuse = false;
    fm_avancer(&ds, 12 * FM_SECONDE);
    VERIFIER(fm_ouverte(&ds), "pas ouverte après le refus : %s", rtp_texte_etat(&ds));

    titre("session : fermée par la DS, sans relance");
    rtp_fermer(&ds);
    fm_avancer(&ds, FM_SECONDE);
    VERIFIER(!M.p.present && M.byes == 1, "le Mac garde la DS (%d BY)", M.byes);
    int invitations = M.invitations;
    fm_avancer(&ds, 30 * FM_SECONDE);
    VERIFIER(ds.etat == RTP_ARRET && M.invitations == invitations, "relancée après fermeture (%s)",
             rtp_texte_etat(&ds));

    titre("session : le Mac invite la DS et synchronise");
    fm_init(&ds);
    M.initiateur = true;
    M.p.present = true;
    M.p.jeton = 0xABCD0001;
    fm_session(RTP_CTRL, 'I', 'N', M.p.jeton, true);
    fm_avancer(&ds, 2 * FM_SECONDE);
    VERIFIER(ds.etat == RTP_CONNECTE && ds.invite && M.p.donnees, "DS %s, données %d", rtp_texte_etat(&ds),
             M.p.donnees);
    fm_avancer(&ds, 180 * FM_SECONDE);
    VERIFIER(ds.etat == RTP_CONNECTE && M.p.synchros >= 17, "après 3 min : %s, %d synchros", rtp_texte_etat(&ds),
             M.p.synchros);
    uint8_t note[] = { 0x80, 0x61, 0x12, 0x34, 0, 0, 0, 0, 0x4D, 0x41, 0x43, 0x31, 0x03, 0x90, 0x3C, 0x64 };
    fm_envoie(RTP_DONNEES, note, sizeof(note));
    fm_avancer(&ds, FM_SECONDE);
    VERIFIER(fm_nb_ds_midi == 3 && fm_ds_midi[1] == 0x3C, "note du Mac : %d octets", fm_nb_ds_midi);

    titre("session : l'heure des paquets du Mac, dans l'horloge de la DS");
    int64_t vrai = 987654321;       // fm_heure : l'horloge du Mac a cette avance
    VERIFIER(ds.decalage_connu && ds.decalage - vrai <= 2 && vrai - ds.decalage <= 2,
             "décalage %lld au lieu de %lld", (long long)ds.decalage, (long long)vrai);
    // Trois impulsions : la première 20 ms après l'envoi, puis 12,5 ms entre elles
    uint64_t prevue = fm_t + 200;
    uint32_t ts = (uint32_t)fm_heure(prevue);
    uint8_t horloges[] = { 0x80, 0x61, 0x12, 0x35, (uint8_t)(ts >> 24), (uint8_t)(ts >> 16), (uint8_t)(ts >> 8),
                           (uint8_t)ts, 0x4D, 0x41, 0x43, 0x31,
                           0x05, 0xF8, 0x7D, 0xF8, 0x7D, 0xF8 };    // F8, Δ125, F8, Δ125, F8
    fm_nb_heures = 0;
    fm_envoie(RTP_DONNEES, horloges, sizeof(horloges));
    fm_avancer(&ds, 2 * FM_SECONDE);
    bool bon = fm_nb_heures == 3;
    for (int i = 0; bon && i < 3; i++)
        bon = fm_heures[i] + 2 >= prevue + (uint64_t)i * 125 && fm_heures[i] <= prevue + (uint64_t)i * 125 + 2;
    VERIFIER(bon, "heures DS : %d messages, %llu %llu %llu au lieu de %llu +0/125/250", fm_nb_heures,
             (unsigned long long)fm_heures[0], (unsigned long long)fm_heures[1], (unsigned long long)fm_heures[2],
             (unsigned long long)prevue);
    // Un horodatage qui tombe à des heures de là : pas d'heure, plutôt qu'une fausse.
    horloges[4] ^= 0x40;
    fm_nb_heures = 0;
    fm_envoie(RTP_DONNEES, horloges, sizeof(horloges));
    fm_avancer(&ds, FM_SECONDE);
    VERIFIER(fm_nb_heures == 3 && fm_heures[0] == 0, "heure d'un horodatage absurde : %llu",
             (unsigned long long)fm_heures[0]);

    // Un Mac dont l'horloge va 1 % plus vite (le quartz d'un émulateur), puis
    // 100 ppm : après une minute de synchros, l'heure DS d'un paquet reste juste.
    static const double vitesses[2] = { 1.01, 1.0001 };
    for (int v = 0; v < 2; v++)
    {
        titre(v ? "session : horloge du Mac à +100 ppm" : "session : horloge du Mac à +1 %");
        fm_init(&ds);
        fm_vitesse = vitesses[v];
        M.initiateur = true;
        M.p.present = true;
        M.p.jeton = 0xABCD0002;
        fm_session(RTP_CTRL, 'I', 'N', M.p.jeton, true);
        fm_avancer(&ds, 90 * FM_SECONDE);
        int pire = 0;
        for (int essai = 0; essai < 20; essai++)
        {
            uint64_t prevue_v = fm_t + 300;
            uint32_t ts_v = (uint32_t)fm_heure(prevue_v);
            uint8_t h[] = { 0x80, 0x61, 0x12, 0x36, (uint8_t)(ts_v >> 24), (uint8_t)(ts_v >> 16),
                            (uint8_t)(ts_v >> 8), (uint8_t)ts_v, 0x4D, 0x41, 0x43, 0x31, 0x01, 0xF8 };
            fm_nb_heures = 0;
            fm_envoie(RTP_DONNEES, h, sizeof(h));
            fm_avancer(&ds, 3 * FM_SECONDE + 100 * (uint64_t)essai);
            int ecart = fm_nb_heures ? (int)((int64_t)fm_heures[0] - (int64_t)prevue_v) : 9999;
            if (ecart < 0)
                ecart = -ecart;
            if (ecart > pire)
                pire = ecart;
        }
        VERIFIER(pire <= 10, "l'heure DS s'écarte de %d (0,1 ms), pente %.6f", pire, ds.pente);
    }
    fm_vitesse = 1.0;
}

// L'horloge du Mac à 125 BPM, datée : l'impulsion k a l'heure H_base + k ×
// H_PERIODE (en trames du son) et arrive retard_mac(k) trames plus tard. Le
// Wi-Fi ordinaire : 0 à 15 ms ; une hésitation : six impulsions de suite en
// retard de H_retard.
#define H_PERIODE 655u
static uint32_t H_base, H_retard;
static int H_hesitations[4], H_nb;

static int retard_mac(int k)
{
    for (int i = 0; i < H_nb; i++)
        if (k >= H_hesitations[i] && k < H_hesitations[i] + 6)
            return (int)H_retard;
    return (k * 37) % (int)TRAMES_MS(15);
}

// Du son, bloc par bloc, jusqu'à l'arrivée de l'impulsion k1 (et 300 ms de
// plus si « finir ») ; les notes jouées s'ajoutent à notes[].
static int horloge_mac(int *k, int k1, bool finir, uint32_t *notes, int nb, int max)
{
    static int16_t t[BLOC * 2];
    uint8_t f8 = 0xF8;
    midi_horodate_t e;
    uint32_t fin = 0;
    for (;;)
    {
        moteur_rendre(t, BLOC);
        uint32_t maintenant = moteur_trames_sorties();
        while (*k < k1 && (int32_t)(maintenant - (H_base + (uint32_t)*k * H_PERIODE)) >= retard_mac(*k))
        {
            seq_midi_recu_a(&f8, 1, true, H_base + (uint32_t)*k * H_PERIODE);
            (*k)++;
        }
        while (seq_midi_horodate(&e))
            if ((e.m[0] & 0xF0) == 0x90 && e.m[2] && nb < max)
                notes[nb++] = e.trame;
        if (*k < k1)
            continue;
        if (!finir)
            break;
        if (!fin)
            fin = maintenant + TRAMES_MS(300);
        else if ((int32_t)(maintenant - fin) >= 0)
            break;
    }
    return nb;
}

// Les notes (une par double croche, donc toutes les 6 impulsions) à leur
// place sur la grille de la première, à la trame près : rend le nombre de
// celles qui n'y sont pas, de j0 à j1 ; « ecart_min » reçoit le plus petit
// écart entre deux notes.
static int hors_grille(const uint32_t *notes, int j0, int j1, int32_t *ecart_min)
{
    int hors = 0;
    *ecart_min = INT32_MAX;
    for (int j = j0; j < j1; j++)
    {
        int32_t d = (int32_t)(notes[j] - notes[j0]) - (int32_t)((uint32_t)(j - j0) * 6 * H_PERIODE);
        if (d > 1 || d < -1)
            hors++;
        if (j > j0 && (int32_t)(notes[j] - notes[j - 1]) < *ecart_min)
            *ecart_min = (int32_t)(notes[j] - notes[j - 1]);
    }
    return hors;
}

static void essai_horloge_hesitations(void)
{
    titre("horloge externe datée : une hésitation du Wi-Fi ne décale pas la DS");
    synthe_init();
    projet_vide(&P);
    P.horloge = 1;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    for (int i = 0; i < NB_PAS; i++)
    {
        P.pistes[PISTE_MELODIE].pas[i].on = 1;
        P.pistes[PISTE_MELODIE].pas[i].val = (uint8_t)(48 + i);
    }
    seq_init(&P);
    static uint32_t notes[400];
    uint8_t fa = 0xFA, fc = 0xFC, f8 = 0xF8;
    H_base = moteur_trames_sorties() + 2000;
    H_nb = 0;
    seq_midi_recu_a(&fa, 1, true, H_base - 10);
    int k = 0, nb = horloge_mac(&k, 300, false, notes, 0, 400);
    int marge0 = seq_horloge_marge_ms(), avant = nb;
    // Six impulsions en retard de 120 ms : deux fois la marge.
    H_retard = TRAMES_MS(120);
    H_hesitations[0] = 330;
    H_nb = 1;
    nb = horloge_mac(&k, 600, true, notes, nb, 400);
    int32_t ecart_min;
    int hors = hors_grille(notes, 0, nb, &ecart_min);
    VERIFIER(seq_horloge_marge_ms() == marge0, "la marge a bougé : %d ms, puis %d ms", marge0,
             seq_horloge_marge_ms());
    VERIFIER(seq_horloge_en_retard() >= 6, "%u impulsions en retard", seq_horloge_en_retard());
    VERIFIER(nb > avant + 40 && hors >= 1 && hors <= 2, "%d notes, %d hors de la grille (1 ou 2 attendues : "
             "celles de l'hésitation)", nb, hors);
    VERIFIER(hors_grille(notes, 0, avant, &ecart_min) == 0, "avant l'hésitation, des notes hors de la grille");
    // Après l'hésitation, la DS est revenue à sa place : la dernière note
    // sur la grille de la première.
    int32_t d = (int32_t)(notes[nb - 1] - notes[0]) - (int32_t)((uint32_t)(nb - 1) * 6 * H_PERIODE);
    VERIFIER(d >= -1 && d <= 1, "la dernière note est à %+d trames de sa place", (int)d);
    hors_grille(notes, 0, nb, &ecart_min);
    VERIFIER(ecart_min >= (int32_t)(3 * H_PERIODE) - 1, "deux notes à %d trames seulement : un fla", (int)ecart_min);

    titre("horloge externe datée : des retards qui reviennent font grandir la marge, une fois");
    projet_vide(&P);
    P.horloge = 1;
    for (int i = 0; i < NB_PAS; i++)
    {
        P.pistes[PISTE_MELODIE].pas[i].on = 1;
        P.pistes[PISTE_MELODIE].pas[i].val = (uint8_t)(48 + i);
        P.pistes[PISTE_MELODIE].sortie = SORTIE_MIDI;
    }
    seq_init(&P);
    H_base = moteur_trames_sorties() + 2000;
    H_nb = 0;
    seq_midi_recu_a(&fa, 1, true, H_base - 10);
    k = 0;
    nb = horloge_mac(&k, 300, false, notes, 0, 400);
    marge0 = seq_horloge_marge_ms();
    // Trois hésitations de 120 ms en 1,2 s : la marge grandit d'un coup, du
    // retard qui manquait (60 ms) et de 5 ms ; puis ne bouge plus.
    H_hesitations[0] = 330;
    H_hesitations[1] = 360;
    H_hesitations[2] = 390;
    H_nb = 3;
    nb = horloge_mac(&k, 450, false, notes, nb, 400);
    int marge1 = seq_horloge_marge_ms();
    int apres = nb;
    nb = horloge_mac(&k, 900, true, notes, nb, 400);
    VERIFIER(marge1 >= marge0 + 60 && marge1 <= marge0 + 70, "marge %d ms, puis %d ms (≈ +65 attendus)", marge0,
             marge1);
    VERIFIER(seq_horloge_marge_ms() == marge1, "la marge a encore bougé : %d ms", seq_horloge_marge_ms());
    VERIFIER(hors_grille(notes, apres, nb, &ecart_min) == 0 && nb > apres + 60,
             "après, des notes hors de leur nouvelle grille (%d notes)", nb - apres);

    titre("horloge externe datée : à l'arrêt, la marge s'apprend d'une impulsion en retard");
    // Le Mac reprend son horloge un peu plus tard (le son a continué sans elle).
    H_base = moteur_trames_sorties() + 1000 - (uint32_t)k * H_PERIODE;
    seq_midi_recu_a(&fc, 1, true, H_base + (uint32_t)k * H_PERIODE);
    H_nb = 0;
    nb = horloge_mac(&k, k + 30, false, notes, 0, 400);
    VERIFIER(!seq_joue(), "l'arrêt du Mac n'a pas arrêté la DS");
    int marge2 = seq_horloge_marge_ms();
    // Une impulsion qui arrive 40 ms après la trame où elle devait jouer
    uint32_t ideale = moteur_trames_sorties() - TRAMES_MS(marge2 + 40);
    seq_midi_recu_a(&f8, 1, true, ideale);
    VERIFIER(seq_horloge_marge_ms() >= marge2 + 44 && seq_horloge_marge_ms() <= marge2 + 47,
             "marge %d ms après un retard de 40 ms (≈ %d attendus)", seq_horloge_marge_ms(), marge2 + 45);
}

// Le tempo en vraies trames : la DS donne 120 BPM, pas 119,86.
static void essai_tempo_minute(void)
{
    titre("horloge interne : 120 BPM pendant une minute, la 2 880e impulsion à 60 s, à la trame près");
    synthe_init();
    projet_vide(&P);
    P.tempo = 120;
    P.envoi_horloge = 1;
    seq_init(&P);
    midi_horodate_t e;
    static int16_t t[BLOC * 2];
    moteur_rendre(t, BLOC);
    while (seq_midi_horodate(&e))
        ;
    seq_lecture();
    uint32_t premiere = 0, derniere = 0;
    int n = 0;
    while (n <= 2880)
    {
        moteur_rendre(t, BLOC);
        while (seq_midi_horodate(&e))
            if (e.m[0] == 0xF8)
            {
                if (n == 0)
                    premiere = e.trame;
                if (n == 2880)
                    derniere = e.trame;
                n++;
            }
    }
    double secondes = (derniere - premiere) / TRAMES_S;
    VERIFIER(fabs(secondes - 60.0) * TRAMES_S <= 1.0, "2 880 impulsions en %.5f s (60 attendues : %+.1f trames)",
             secondes, (secondes - 60.0) * TRAMES_S);
    seq_arret();
}

// L'avance du séquenceur quand le MIDI part vers un Mac.
static casque_t avance_casque = CASQUE_SEPARE;

static void avance_preparer(bool ouvert)
{
    // Le bloc entamé se finit : le son repart d'un bloc entier.
    static int16_t reste[BLOC * 2];
    if (moteur_trames_sorties() % BLOC)
        moteur_rendre(reste, BLOC - (int)(moteur_trames_sorties() % BLOC));
    synthe_init();
    projet_defaut(&P);
    P.envoi_horloge = 1;
    seq_init(&P);
    synthe_casque(avance_casque);
    seq_midi_ouvert(ouvert);
}

static void essai_avance(void)
{
    titre("avance : ouverte, le séquenceur décide 62 ms plus tôt");
    avance_preparer(true);
    VERIFIER(seq_avance() == 64 * BLOC, "avance %u trames", seq_avance());
    P.horloge = 1;
    VERIFIER(seq_avance() == 0, "en horloge externe, une avance de %u trames", seq_avance());
    P.horloge = 0;
    P.envoi_horloge = 0;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_SYNTHE;
    P.batterie.sortie = SORTIE_SYNTHE;
    VERIFIER(seq_avance() == 0, "rien ne part en MIDI, une avance de %u trames", seq_avance());
    seq_midi_ouvert(false);

    enum { N = FREQ_ECH * 4, A = 64 * BLOC };
    static int16_t son[2][N * 2], t[512 * 2];
    static uint32_t midi[2][3000];
    static int32_t ecart_envoi[2][3000];
    static uint8_t octets[2][3000];
    for (int casque = 0; casque < 2; casque++)
    {
    avance_casque = casque ? CASQUE_CLIC : CASQUE_SEPARE;
    titre(casque ? "avance : le clic du casque, à l'échantillon près comme sans avance"
                 : "avance : la démo sonne à l'échantillon près comme sans avance, et son MIDI part 62 ms plus tôt");
    // Sans avance, la lecture part A trames plus tard : les deux font sonner
    // leur première impulsion à la même trame (comptée depuis le début de
    // chacune), et le synthé (dont certains états tournent avec le temps)
    // part du même état. Avec, un bloc d'abord : la session était ouverte.
    int nb[2] = { 0, 0 };
    for (int r = 0; r < 2; r++)
    {
        avance_preparer(r == 1);
        midi_horodate_t e;
        uint32_t origine = moteur_trames_sorties();
        for (int i = 0; i < N; i += BLOC)
        {
            if (i == (r == 0 ? A + BLOC : BLOC))
            {
                while (seq_midi_horodate(&e))
                    ;
                seq_lecture();
            }
            moteur_rendre(son[r] + 2 * i, BLOC);
            uint32_t maintenant = moteur_trames_sorties();
            while (seq_midi_horodate(&e))
                if (nb[r] < 3000)
                {
                    midi[r][nb[r]] = e.trame - origine;
                    // Le temps qu'a le message avant de sonner, compté
                    // depuis la fin du bloc qui l'a fait partir.
                    ecart_envoi[r][nb[r]] = (int32_t)(e.trame - maintenant);
                    octets[r][nb[r]] = e.m[0];
                    nb[r]++;
                }
        }
        seq_arret();
        synthe_casque(CASQUE_STEREO);
    }
    // Les mêmes messages, aux mêmes trames.
    int pareils = 0, compares = 0;
    uint32_t fin = midi[0][0] + N - 2 * A;
    for (int i = 0; i < nb[0] && i < nb[1] && (int32_t)(midi[0][i] - fin) < 0; i++)
    {
        compares++;
        pareils += midi[1][i] == midi[0][i] && octets[1][i] == octets[0][i];
    }
    VERIFIER(compares > 200 && pareils == compares, "%d messages sur %d à la même trame", pareils, compares);
    int differences[2] = { 0, 0 };
    for (int i = 0; i < N; i++)
        for (int c = 0; c < 2; c++)
            differences[c] += son[1][2 * i + c] != son[0][2 * i + c];
    VERIFIER(differences[1] == 0, "%s : %d échantillons différents", casque ? "clic" : "batterie", differences[1]);
    VERIFIER(differences[0] == 0, "synthé : %d échantillons différents", differences[0]);
    int32_t pire[2] = { INT32_MAX, INT32_MAX };
    for (int r = 0; r < 2; r++)
        for (int i = 0; i < nb[r]; i++)
            if (ecart_envoi[r][i] < pire[r])
                pire[r] = ecart_envoi[r][i];
    VERIFIER(pire[1] >= pire[0] + A, "le MIDI part au plus %d trames avant de sonner (%d sans avance)",
             (int)pire[1], (int)pire[0]);
    }
    avance_casque = CASQUE_SEPARE;

    titre("avance : arrêtée n'importe quand, aucune note ne reste tenue sur le Mac");
    int tenues_max = 0, arrets_avant = 0;
    for (int essai = 0; essai < 40; essai++)
    {
        avance_preparer(true);
        midi_horodate_t e;
        moteur_rendre(t, BLOC);
        while (seq_midi_horodate(&e))
            ;
        seq_lecture();
        int blocs = 1 + (int)au_hasard(3000);
        static midi_horodate_t recus[6000];
        int n = 0;
        for (int b = 0; b < blocs; b++)
        {
            moteur_rendre(t, 1 + (int)au_hasard(200));
            while (seq_midi_horodate(&e) && n < 6000)
                recus[n++] = e;
            if (au_hasard(500) == 0)
                seq_midi_ouvert(au_hasard(2));      // la session va et vient
        }
        seq_arret();
        while (seq_midi_horodate(&e) && n < 6000)
            recus[n++] = e;
        // Le Mac les joue dans l'ordre de leurs heures.
        for (int i = 1; i < n; i++)
            for (int j = i; j > 0 && (int32_t)(recus[j].trame - recus[j - 1].trame) < 0; j--)
            {
                midi_horodate_t x = recus[j];
                recus[j] = recus[j - 1];
                recus[j - 1] = x;
            }
        int tenues[16][128];
        memset(tenues, 0, sizeof(tenues));
        int total = 0;
        bool arret_vu = false;
        for (int i = 0; i < n; i++)
        {
            uint8_t st = recus[i].m[0];
            if (st == 0xFC)
                arret_vu = true;
            else if (st == 0xF8 && arret_vu)
                arrets_avant++;     // une impulsion après l'arrêt
            else if ((st & 0xF0) == 0x90 && recus[i].m[2])
            {
                tenues[st & 15][recus[i].m[1]]++;
                total++;
            }
            else if ((st & 0xF0) == 0x80 || (st & 0xF0) == 0x90)
            {
                if (tenues[st & 15][recus[i].m[1]] > 0)
                {
                    tenues[st & 15][recus[i].m[1]]--;
                    total--;
                }
            }
        }
        if (total > tenues_max)
            tenues_max = total;
    }
    VERIFIER(tenues_max == 0, "%d notes restent tenues sur le Mac après l'arrêt", tenues_max);
    VERIFIER(arrets_avant == 0, "%d impulsions datées après l'arrêt", arrets_avant);
    seq_midi_ouvert(false);

    titre("avance : la session qui va et vient ne perd ni ne double aucune impulsion");
    avance_preparer(false);
    P.tempo = 120;
    seq_appliquer();
    {
        midi_horodate_t e;
        moteur_rendre(t, BLOC);
        while (seq_midi_horodate(&e))
            ;
        seq_lecture();
        uint32_t prec = 0;
        int n = 0, fautes = 0;
        const double periode = TRAMES_S * 60 / (120 * PPQN);
        uint32_t premiere = 0;
        for (int b = 0; b < 4000; b++)
        {
            if (b % 300 == 150)
                seq_midi_ouvert(!(b / 300 % 2));
            moteur_rendre(t, 1 + (int)au_hasard(64));
            while (seq_midi_horodate(&e))
                if (e.m[0] == 0xF8)
                {
                    if (!n)
                        premiere = e.trame;
                    else
                    {
                        double place = premiere + n * periode;
                        if (fabs((double)e.trame - place) > 1.0 || (int32_t)(e.trame - prec) <= 0)
                            fautes++;
                    }
                    prec = e.trame;
                    n++;
                }
        }
        VERIFIER(n > 100 && fautes == 0, "%d impulsions, %d hors de leur place", n, fautes);
        seq_arret();
        seq_midi_ouvert(false);
    }

    titre("avance : l'écran montre le pas qu'on entend, pas celui qui est décidé");
    avance_preparer(true);
    {
        midi_horodate_t e;
        moteur_rendre(t, BLOC);
        while (seq_midi_horodate(&e))
            ;
        seq_lecture();
        int dernier = -1, changements = 0, avec_kick = 0, fautes = 0;
        static uint32_t notes_kick[400];
        int nk = 0;
        for (int b = 0; b < 8000; b++)
        {
            moteur_rendre(t, BLOC);
            while (seq_midi_horodate(&e))
                if (e.m[0] == (0x90 | P.batterie.canal) && e.m[1] == NOTES_FUTS[FUT_KICK] && e.m[2] && nk < 400)
                    notes_kick[nk++] = e.trame;
            int pas = seq_pas(PISTE_BATTERIE);
            if (pas != dernier && pas >= 0)
            {
                changements++;
                // Le pas vient de commencer à sonner, dans le bloc qu'on vient
                // de rendre : sa frappe (partie en MIDI bien avant) est datée
                // de ce bloc, pas d'un bloc à venir.
                const pas_t *k = &P.batterie.pas[FUT_KICK][pas];
                if (k->on && k->prob >= 100)
                {
                    avec_kick++;
                    uint32_t bloc = moteur_trames_sorties() - BLOC;
                    bool vue = false;
                    for (int i = 0; i < nk; i++)
                        vue |= notes_kick[i] - bloc <= BLOC;
                    fautes += !vue;
                }
            }
            dernier = pas;
        }
        VERIFIER(changements > 30 && avec_kick > 8 && fautes == 0, "%d pas montrés (%d avec un kick), %d avant "
                 "d'être entendus", changements, avec_kick, fautes);
        seq_arret();
        seq_midi_ouvert(false);
    }
}

// L'horloge externe datée : des impulsions qui arrivent par paquets, en retard
// d'un temps variable, sont jouées à intervalles exacts.
static void essai_horloge_datee(void)
{
    titre("horloge externe datée : impulsions groupées et en retard, jouées régulièrement");
    synthe_init();
    projet_vide(&P);
    P.horloge = 1;
    for (int t = 0; t < NB_PISTES; t++)
        P.pistes[t].sortie = SORTIE_MIDI;
    for (int i = 0; i < NB_PAS; i++)
    {
        P.pistes[PISTE_MELODIE].pas[i].on = 1;
        P.pistes[PISTE_MELODIE].pas[i].val = (uint8_t)(48 + i);
    }
    seq_init(&P);
    static int16_t tampon[2048 * 2];
    midi_horodate_t e;
    const uint32_t periode = 655;           // 125 BPM, en trames par impulsion
    uint32_t base = moteur_trames_sorties() + 2000;
    uint8_t fa = 0xFA, f8 = 0xF8;
    seq_midi_recu_a(&fa, 1, true, base - 10);
    uint32_t notes[400];
    int nb = 0, k = 0, attente = 0;
    while (k < 2000)
    {
        moteur_rendre(tampon, 1 + (int)au_hasard(au_hasard(8) ? 40 : 600));
        uint32_t maintenant = moteur_trames_sorties();
        // Les impulsions arrivent 0 à 25 ms après leur heure, souvent par paquets
        while (k < 2000 && (int32_t)(maintenant - (base + k * periode)) >= attente)
        {
            seq_midi_recu_a(&f8, 1, true, base + k * periode);
            k++;
            if (!au_hasard(4))
                attente = (int)au_hasard(FREQ_ECH * 25 / 1000);
        }
        while (seq_midi_horodate(&e))
            if ((e.m[0] & 0xF0) == 0x90 && e.m[2] && nb < 400)
                notes[nb++] = e.trame;
    }
    int fautes = 0;
    for (int i = 1; i < nb; i++)
    {
        int32_t d = (int32_t)(notes[i] - notes[i - 1]) - (int32_t)(6 * periode);
        if (d > 1 || d < -1)
        {
            if (fautes < 4)
                printf("  pas %d : %+d trames\n", i, (int)d);
            fautes++;
        }
    }
    VERIFIER(nb > 300 && fautes == 0, "%d pas joués, %d hors de ±1 trame de %u", nb, fautes, 6 * periode);
    int marge = seq_horloge_marge_ms();
    VERIFIER(marge >= 45 && marge <= 60, "marge %d ms", marge);
    VERIFIER(seq_tempo_x10() >= 1249 && seq_tempo_x10() <= 1252, "tempo %d,%d", seq_tempo_x10() / 10,
             seq_tempo_x10() % 10);

    essai_horloge_hesitations();
}


// Batterie

static int16_t son_bat[BATTERIE_MAX];

static int passages_zero(const int16_t *x, int debut, int fin)
{
    int z = 0;
    for (int i = debut + 1; i < fin; i++)
        z += (x[i - 1] < 0) != (x[i] < 0);
    return z;
}

// Les raccourcis du calcul du son (rendu.itcm.arm.c), qui doivent donner
// exactement ce que donnait le calcul direct.
static void essai_rendu_rapide(void)
{
    titre("synthé : la division du filtre par réciproque, juste pour chaque dénominateur de 2^16 à 2^23");
    synthe_init();
    uint32_t faux = 0;
    for (uint32_t d = 1u << 16; d < 1u << 23; d++)
        faux += diviser_ffffffff(d) != 0xFFFFFFFFu / d;
    VERIFIER(faux == 0, "%u quotients faux", faux);

    titre("synthé : la crête est le plus fort de la sortie, saturation douce comprise");
    for (int fort = 0; fort < 2; fort++)
    {
        synthe_init();
        synthe_volume(fort ? 127 : 30);
        patch_t p = PREREGLAGES[prereglage_nomme("Super scie")].patch;
        p.p[P_VOLUME] = 127;
        p.p[P_JEU] = 0;
        synthe_patch(0, &p);
        for (int n = 0; n < (fort ? 6 : 1); n++)
            synthe_note_on(0, 40 + 5 * n, 127);
        int g, d, ecarts = 0, au_dela = 0;
        synthe_cretes(&g, &d);
        for (int b = 0; b < 300; b++)
        {
            int16_t bloc[BLOC * 2];
            synthe_bloc(bloc);
            int mg = 0, md = 0;
            for (int i = 0; i < BLOC; i++)
            {
                int l = abs(bloc[2 * i]), r = abs(bloc[2 * i + 1]);
                mg = l > mg ? l : mg;
                md = r > md ? r : md;
            }
            au_dela += mg > 24576 || md > 24576;
            synthe_cretes(&g, &d);
            ecarts += g != mg || d != md;
        }
        VERIFIER(ecarts == 0, "%s : %d blocs où la crête n'est pas le plus fort", fort ? "fort" : "doux", ecarts);
        VERIFIER(fort ? au_dela > 0 : au_dela == 0, "%s : %d blocs au-delà du seuil de la saturation douce",
                 fort ? "fort" : "doux", au_dela);
    }

    titre("synthé : la hauteur gardée d'un bloc à l'autre suit une note liée, à l'aller et au retour");
    synthe_init();
    synthe_echo(FREQ_ECH / 4, 0, 0);
    {
        patch_t p = PREREGLAGES[prereglage_nomme("Orgue")].patch;
        p.p[P_JEU] = 2;             // legato : la même voix change de hauteur
        p.p[P_GLISSE] = 0;
        p.p[P_MIX] = 0;             // l'oscillateur 1 seul, un sinus
        p.p[P_LFO_HAUTEUR] = 0;
        p.p[P_ENV_MOD] = 64;
        p.p[P_UNISSON] = 0;
        synthe_patch(0, &p);
        // A2 tenu, A3 lié par-dessus, puis A3 lâché : retour à A2 (220,
        // 440 puis 220 Hz), toujours la même voix.
        static const int notes[3] = { 57, 69, 57 };
        static int16_t g[FREQ_ECH / 4];
        for (int k = 0; k < 3; k++)
        {
            if (k < 2)
                synthe_note_on(0, notes[k], 100);
            else
                synthe_note_off(0, notes[1]);
            for (int t = 0; t < FREQ_ECH / 4; t += BLOC)
            {
                int16_t bloc[BLOC * 2];
                synthe_bloc(bloc);
                for (int i = 0; i < BLOC; i++)
                    g[t + i] = bloc[2 * i];
            }
            // De 1/16 à 1/4 de seconde : 2 passages par période.
            int z = passages_zero(g, FREQ_ECH / 16, FREQ_ECH / 4);
            double attendu = 2.0 * 440.0 * pow(2.0, (notes[k] - 69) / 12.0) * (3.0 / 16.0);
            VERIFIER(fabs(z - attendu) < 4 && synthe_voix_actives() == 1,
                     "note %d : %d passages par zéro au lieu de %.0f, %d voix", notes[k], z, attendu,
                     synthe_voix_actives());
        }
        synthe_relacher_tout();
    }
}

static void ecrire_wav(const char *nom, const int16_t *t, int trames)
{
    FILE *f = fopen(nom, "wb");
    if (!f)
        return;
    uint32_t donnees = (uint32_t)trames * 4, v;
    uint8_t h[44] = { 'R', 'I', 'F', 'F' };
    v = 36 + donnees; memcpy(h + 4, &v, 4);
    memcpy(h + 8, "WAVEfmt ", 8);
    v = 16; memcpy(h + 16, &v, 4);
    uint16_t s = 1; memcpy(h + 20, &s, 2);
    s = 2; memcpy(h + 22, &s, 2);
    v = FREQ_ECH; memcpy(h + 24, &v, 4);
    v = FREQ_ECH * 4; memcpy(h + 28, &v, 4);
    s = 4; memcpy(h + 32, &s, 2);
    s = 16; memcpy(h + 34, &s, 2);
    memcpy(h + 36, "data", 4);
    memcpy(h + 40, &donnees, 4);
    fwrite(h, 1, 44, f);
    fwrite(t, 1, donnees, f);
    fclose(f);
}

// Les notes de la batterie (canal 10) depuis la dernière lecture : leurs
// débuts à leur trame exacte (l'heure que porte chaque message MIDI), fût
// par fût, et le compte de ce qui reste tenu.
typedef struct
{
    uint32_t trame[NB_FUTS][256];
    uint8_t vel[NB_FUTS][256];
    int nb[NB_FUTS], tenues[NB_FUTS];
} frappes_t;

static void frappes_datees(frappes_t *x)
{
    midi_horodate_t e;
    while (seq_midi_horodate(&e))
    {
        if (e.n != 3 || (e.m[0] & 15) != 9 || ((e.m[0] & 0xF0) != 0x90 && (e.m[0] & 0xF0) != 0x80))
            continue;
        int f = fut_de_note(e.m[1]);
        if ((e.m[0] & 0xF0) == 0x90 && e.m[2])
        {
            if (x->nb[f] < 256)
            {
                x->vel[f][x->nb[f]] = e.m[2];
                x->trame[f][x->nb[f]++] = e.trame;
            }
            x->tenues[f]++;
        }
        else
        {
            x->tenues[f]--;
        }
    }
}

// Les frappes que fait le synthé : leur compte par fût, et leur trame dans le son.
static int frappes_synthe[NB_FUTS], frappes_nb;
static uint32_t frappes_trames[64];

static void frappes_espion(int quoi, int a, int b, int c)
{
    if (quoi != ESPION_FRAPPE)
        return;
    frappes_synthe[a]++;
    if (frappes_nb < 64)
        frappes_trames[frappes_nb++] = moteur_trames_sorties() + (uint32_t)c;
}

static void projet_tekno(projet_t *p, int quel);

// Un pas de batterie à deux ou trois frappes (pas_t.duree).
static void essai_frappes(void)
{
    static int16_t tampon[BLOC * 2];
    static frappes_t x;
    // Une double croche à 120 BPM : 4 091 vraies trames ; une impulsion : 682.
    const double pas = TRAMES_S * 60 / 120 / 4, impulsion = pas / TICKS_PAS;

    titre("frappes : deux ou trois par pas, à parts égales du pas, à la trame, au synthé comme en MIDI");
    projet_vide(&P);
    P.tempo = 120;
    P.swing = SWING_DROIT;
    batterie_t *b = &P.batterie;
    b->pas[FUT_KICK][0].on = b->pas[FUT_KICK][1].on = b->pas[FUT_KICK][2].on = 1;
    b->pas[FUT_KICK][0].duree = 2;
    b->pas[FUT_KICK][0].vel = 90;
    b->pas[FUT_KICK][1].duree = 3;
    b->pas[FUT_CAISSE][2].on = 1;
    b->pas[FUT_CAISSE][2].duree = 2;
    seq_init(&P);
    memset(frappes_synthe, 0, sizeof(frappes_synthe));
    synthe_espion = frappes_espion;
    seq_lecture();
    memset(&x, 0, sizeof(x));
    // Les quatre premiers pas, sans atteindre la fin de la mesure
    for (int t = 0; t < (int)(pas * 4); t += BLOC)
    {
        moteur_rendre(tampon, BLOC);
        frappes_datees(&x);
    }
    seq_arret();
    frappes_datees(&x);
    synthe_espion = NULL;
    {
        // Le kick : deux au pas 1, trois au pas 2, une au pas 3 ; la caisse : deux au pas 3.
        static const double KICK[6] = { 0, 0.5, 1, 1 + 1 / 3.0, 1 + 2 / 3.0, 2 }, CAISSE[2] = { 2, 2.5 };
        int pire = 0;
        for (int k = 0; k < 6 && k < x.nb[FUT_KICK]; k++)
        {
            int d = abs((int)(x.trame[FUT_KICK][k] - x.trame[FUT_KICK][0]) - (int)lround(KICK[k] * pas));
            pire = d > pire ? d : pire;
        }
        for (int k = 0; k < 2 && k < x.nb[FUT_CAISSE]; k++)
        {
            int d = abs((int)(x.trame[FUT_CAISSE][k] - x.trame[FUT_KICK][0]) - (int)lround(CAISSE[k] * pas));
            pire = d > pire ? d : pire;
        }
        printf("  kick %d, caisse %d ; le plus grand écart à l'heure voulue : %d trames\n", x.nb[FUT_KICK],
               x.nb[FUT_CAISSE], pire);
        VERIFIER(x.nb[FUT_KICK] == 6 && x.nb[FUT_CAISSE] == 2 && x.nb[FUT_CHARLEY] == 0 && pire <= 2,
                 "kick %d, caisse %d, charley %d, écart %d", x.nb[FUT_KICK], x.nb[FUT_CAISSE], x.nb[FUT_CHARLEY], pire);
        VERIFIER(x.vel[FUT_KICK][0] == 90 && x.vel[FUT_KICK][1] == 90 && x.vel[FUT_KICK][2] == 100,
                 "vélocités %d, %d, %d", x.vel[FUT_KICK][0], x.vel[FUT_KICK][1], x.vel[FUT_KICK][2]);
        VERIFIER(frappes_synthe[FUT_KICK] == 6 && frappes_synthe[FUT_CAISSE] == 2 && frappes_synthe[FUT_CHARLEY] == 0,
                 "le synthé a frappé %d kicks, %d caisses", frappes_synthe[FUT_KICK], frappes_synthe[FUT_CAISSE]);
        VERIFIER(x.tenues[FUT_KICK] == 0 && x.tenues[FUT_CAISSE] == 0, "notes tenues après l'arrêt : kick %d, caisse %d",
                 x.tenues[FUT_KICK], x.tenues[FUT_CAISSE]);
    }

    titre("frappes : avec du swing, elles se partagent le pas tel qu'il dure, à la trame, entre deux impulsions");
    static const int SWINGS[] = { 51, 54, 58, 63, 67, 72, 75 };
    for (unsigned n = 0; n < sizeof(SWINGS) / sizeof(SWINGS[0]); n++)
    {
        projet_vide(&P);
        P.tempo = 120;
        P.swing = (uint8_t)SWINGS[n];
        b = &P.batterie;
        // Deux frappes aux pas 1 et 2 (un pair, un impair), trois aux pas 3 et 4
        for (int i = 0; i < 4; i++)
        {
            b->pas[FUT_KICK][i].on = 1;
            b->pas[FUT_KICK][i].duree = i < 2 ? 2 : 3;
        }
        seq_init(&P);
        seq_lecture();
        memset(&x, 0, sizeof(x));
        for (int t = 0; t < (int)(pas * 4); t += BLOC)
        {
            moteur_rendre(tampon, BLOC);
            frappes_datees(&x);
        }
        seq_arret();
        frappes_datees(&x);
        // Le début de chaque pas : le pas impair à « swing » % de la paire.
        double debut[5] = { 0, 2 * pas * SWINGS[n] / 100, 2 * pas, 2 * pas + 2 * pas * SWINGS[n] / 100, 4 * pas };
        double voulu[10];
        for (int i = 0, k = 0; i < 4; i++)
            for (int j = 0; j < (i < 2 ? 2 : 3); j++)
                voulu[k++] = debut[i] + j * (debut[i + 1] - debut[i]) / (i < 2 ? 2 : 3);
        double pire = 0;
        for (int k = 0; k < 10 && k < x.nb[FUT_KICK]; k++)
        {
            double d = fabs((double)(x.trame[FUT_KICK][k] - x.trame[FUT_KICK][0]) - voulu[k]);
            pire = d > pire ? d : pire;
        }
        // À 75 %, le pas impair ne dure plus que trois impulsions : ses trois
        // frappes sont à une impulsion l'une de l'autre.
        VERIFIER(x.nb[FUT_KICK] == 10 && pire <= 3 && x.tenues[FUT_KICK] == 0,
                 "swing %d %% : %d frappes, écart %.1f trames, %d tenues (une impulsion : %.0f trames)", SWINGS[n],
                 x.nb[FUT_KICK], pire, x.tenues[FUT_KICK], impulsion);
    }

    titre("frappes : session ouverte, décidées 62 ms en avance, le synthé les frappe aux mêmes écarts");
    {
        // Le même motif (du swing, des pas à deux et trois frappes) sans
        // l'avance puis avec : les écarts d'une frappe à la suivante, dans
        // le son, sont les mêmes à la trame près.
        int ecarts[2][9], nbr[2];
        uint32_t avance[2];
        for (int r = 0; r < 2; r++)
        {
            if (moteur_trames_sorties() % BLOC)
                moteur_rendre(tampon, BLOC - (int)(moteur_trames_sorties() % BLOC));
            synthe_init();
            projet_vide(&P);
            P.tempo = 120;
            P.swing = 58;
            P.envoi_horloge = 1;
            b = &P.batterie;
            for (int i = 0; i < 4; i++)
            {
                b->pas[FUT_KICK][i].on = 1;
                b->pas[FUT_KICK][i].duree = i < 2 ? 2 : 3;
            }
            seq_init(&P);
            seq_midi_ouvert(r == 1);
            avance[r] = seq_avance();
            frappes_nb = 0;
            synthe_espion = frappes_espion;
            seq_lecture();
            memset(&x, 0, sizeof(x));
            for (int t = 0; t < (int)(pas * 6); t += BLOC)
            {
                moteur_rendre(tampon, BLOC);
                frappes_datees(&x);
            }
            seq_arret();
            frappes_datees(&x);
            synthe_espion = NULL;
            nbr[r] = frappes_nb;
            for (int k = 0; k < 9; k++)
                ecarts[r][k] = k + 1 < frappes_nb ? (int)(frappes_trames[k + 1] - frappes_trames[k]) : -1;
        }
        seq_midi_ouvert(false);
        int pire = 0;
        for (int k = 0; k < 9; k++)
            pire = abs(ecarts[0][k] - ecarts[1][k]) > pire ? abs(ecarts[0][k] - ecarts[1][k]) : pire;
        printf("  avance de %u puis %u trames ; écarts : %d %d %d… ; au plus %d trame de différence\n", avance[0],
               avance[1], ecarts[1][0], ecarts[1][1], ecarts[1][2], pire);
        VERIFIER(avance[0] == 0 && avance[1] == 64 * BLOC && nbr[0] == 10 && nbr[1] == 10 && pire <= 1,
                 "avance %u et %u, %d et %d frappes, %d trames de différence", avance[0], avance[1], nbr[0], nbr[1],
                 pire);
        synthe_init();
    }

    titre("frappes : la chance décide du pas entier ; un fût coupé en plein pas se tait tout de suite");
    {
        projet_vide(&P);
        P.tempo = 120;
        b = &P.batterie;
        b->longueur = 4;
        b->pas[FUT_KICK][0].on = 1;
        b->pas[FUT_KICK][0].duree = 3;
        b->pas[FUT_KICK][0].prob = 50;
        seq_init(&P);
        seq_lecture();
        memset(&x, 0, sizeof(x));
        for (int t = 0; t < (int)(pas * 4 * 60); t += BLOC)     // soixante tours
        {
            moteur_rendre(tampon, BLOC);
            frappes_datees(&x);
        }
        seq_arret();
        frappes_datees(&x);
        // Par tour (4 pas) : trois frappes ou aucune.
        int tours[61] = { 0 }, pleins = 0, vides = 0, autres = 0;
        for (int k = 0; k < x.nb[FUT_KICK]; k++)
        {
            int tour = (int)(((double)(x.trame[FUT_KICK][k] - x.trame[FUT_KICK][0]) + pas / 2) / (pas * 4));
            if (tour >= 0 && tour < 61)
                tours[tour]++;
        }
        for (int k = 0; k < 55; k++)
        {
            pleins += tours[k] == 3;
            vides += tours[k] == 0;
            autres += tours[k] != 0 && tours[k] != 3;
        }
        printf("  chance de 50 %% : %d tours à trois frappes, %d sans, %d autrement\n", pleins, vides, autres);
        VERIFIER(autres == 0 && pleins >= 10 && vides >= 10, "%d tours pleins, %d vides, %d autres", pleins, vides, autres);

        // Le kick coupé dès sa première frappe : les deux autres ne viennent pas.
        b->pas[FUT_KICK][0].prob = 100;
        seq_lecture();
        memset(&x, 0, sizeof(x));
        for (int t = 0; t < (int)(pas * 3); t += BLOC)
        {
            moteur_rendre(tampon, BLOC);
            frappes_datees(&x);
            if (x.nb[FUT_KICK])
                b->muets |= 1 << FUT_KICK;
        }
        seq_arret();
        frappes_datees(&x);
        VERIFIER(x.nb[FUT_KICK] == 1 && x.tenues[FUT_KICK] == 0, "kick coupé : %d frappes, %d tenues", x.nb[FUT_KICK],
                 x.tenues[FUT_KICK]);
        b->muets = 0;
    }

    titre("frappes : un projet les garde et les borne ; ceux d'avant n'en ont qu'une par pas");
    {
        projet_t q;
        projet_defaut(&q);
        int plus = 0;
        for (int f = 0; f < NB_FUTS; f++)
            for (int i = 0; i < PAS_MAX; i++)
                plus += q.batterie.pas[f][i].duree != 1;
        VERIFIER(plus == 0, "la démo a %d pas de batterie à plusieurs frappes", plus);
        q.batterie.pas[FUT_KICK][3].duree = 2;
        q.batterie.pas[FUT_CAISSE][5].duree = 3;
        q.batterie.pas[FUT_CHARLEY][7].duree = 9;
        q.batterie.modele[FUT_KICK] = 5;
        q.batterie.modele[FUT_CAISSE] = NB_MODELES_FUT;       // un son d'une ROM d'après : ramené au dernier
        VERIFIER(projet_valider(&q) == 1, "le projet ne se relit plus");
        VERIFIER(q.batterie.pas[FUT_KICK][3].duree == 2 && q.batterie.pas[FUT_CAISSE][5].duree == 3
                 && q.batterie.pas[FUT_CHARLEY][7].duree == FRAPPES_MAX, "frappes %d, %d, %d",
                 q.batterie.pas[FUT_KICK][3].duree, q.batterie.pas[FUT_CAISSE][5].duree,
                 q.batterie.pas[FUT_CHARLEY][7].duree);
        VERIFIER(q.batterie.modele[FUT_KICK] == 5 && q.batterie.modele[FUT_CAISSE] == nb_modeles_fut(FUT_CAISSE) - 1, "sons %d et %d",
                 q.batterie.modele[FUT_KICK], q.batterie.modele[FUT_CAISSE]);
    }

    titre("frappes : les quatre projets tekno (« ./essais tekno ») se relisent ; les deux roulements du 2e");
    {
        for (int k = 0; k < 4; k++)
        {
            projet_tekno(&P, k);
            static projet_t q;
            q = P;
            VERIFIER(projet_valider(&q) == 1 && !memcmp(&q, &P, sizeof(P)), "le projet tekno %d change à la relecture",
                     k + 1);
        }
        // Le 2e, quatre mesures à 177 BPM : 16 kicks sur les temps, trois de
        // plus à contretemps (un dans la 1re mesure, deux dans la 4e), et
        // deux roulements : quatre triples croches (×2) à la fin de la 3e
        // mesure, six frappes (×3) au 2e contretemps de la 4e ; la caisse un
        // temps sur deux ; le charley à contretemps, et une fois de plus par
        // mesure.
        projet_tekno(&P, 1);
        const double pas177 = TRAMES_S * 60 / 177 / 4;
        seq_init(&P);
        seq_lecture();
        memset(&x, 0, sizeof(x));
        while (seq_impulsion() < 64 * TICKS_PAS)
        {
            moteur_rendre(tampon, BLOC);
            frappes_datees(&x);
        }
        seq_arret();
        frappes_datees(&x);
        int n = x.nb[FUT_KICK];
        printf("  kick %d, caisse %d, charley %d\n", n, x.nb[FUT_CAISSE], x.nb[FUT_CHARLEY]);
        VERIFIER(n == 29 && x.nb[FUT_CAISSE] == 8 && x.nb[FUT_CHARLEY] == 20, "kick %d, caisse %d, charley %d", n,
                 x.nb[FUT_CAISSE], x.nb[FUT_CHARLEY]);
        // Dans l'ordre : 13 kicks jusqu'au 4e temps de la 3e mesure, les
        // quatre du roulement ×2 (à une triple croche d'écart), trois, puis
        // les six du roulement ×3 (à un tiers de double croche).
        if (n == 29)
        {
            for (int k = 14; k <= 16; k++)
            {
                int e = (int)(x.trame[FUT_KICK][k] - x.trame[FUT_KICK][k - 1]);
                VERIFIER(fabs(e - pas177 / 2) <= 2, "roulement ×2 : %d trames (une triple croche : %.0f)", e, pas177 / 2);
            }
            for (int k = 21; k <= 25; k++)
            {
                int e = (int)(x.trame[FUT_KICK][k] - x.trame[FUT_KICK][k - 1]);
                VERIFIER(fabs(e - pas177 / 3) <= 2, "roulement ×3 : %d trames (un tiers de double croche : %.0f)", e,
                         pas177 / 3);
            }
        }
        VERIFIER(x.tenues[FUT_KICK] == 0 && x.tenues[FUT_CAISSE] == 0 && x.tenues[FUT_CHARLEY] == 0, "des notes tenues");
        seq_midi_ouvert(false);
        uint8_t m[512];
        while (seq_midi_a_envoyer(m, sizeof(m)) > 0)
            ;
    }
    synthe_silence();
}

// Comme sur la DS pendant un calcul : du son, et le séquenceur qui revient
// demander un autre son (seq_appliquer, horloge externe).
static int appels_attente;

static void attente_essai(void)
{
    appels_attente++;
    int16_t t[BLOC * 2];
    synthe_bloc(t);
    static const uint8_t autre[NB_SONS_FUT] = { 10, 100, 10, 100 };
    synthe_batterie(FUT_KICK, 0, autre);
}

static void essai_batterie(void)
{
    // (les autres, ceux de la fabrique : essais/fabrique.c)
    static const int PREMIERS[NB_FUTS] = { 6, 5, 5 };
    titre("batterie : chacun des 16 premiers sons, aux réglages extrêmes, sonne, culmine et s'éteint sans clic");
    static const uint8_t VAL[3] = { 0, 64, 127 };
    int fautes = 0, sons = 0;
    VERIFIER(nb_modeles_fut(FUT_KICK) == NB_MODELES_FUT && nb_modeles_fut(FUT_CAISSE) <= NB_MODELES_FUT
             && nb_modeles_fut(FUT_CHARLEY) <= NB_MODELES_FUT, "le nombre de sons des fûts");
    // (la vue des sons d'un fût les met aux pages des derniers préréglages)
    VERIFIER(NB_PREREGLAGES >= NB_MODELES_FUT, "%d préréglages, %d modèles", NB_PREREGLAGES, NB_MODELES_FUT);
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = 0; m < NB_MODELES_FUT; m++)
            VERIFIER((NOMS_MODELES[f][m] != NULL) == (m < nb_modeles_fut(f)), "le nom du son %d du fût %d", m, f);
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = 0; m < PREMIERS[f]; m++)
        for (int a = 0; a < 3; a++)
            for (int d = 0; d < 3; d++)
                for (int t = 0; t < 3; t++)
                {
                    uint8_t son[NB_SONS_FUT] = { VAL[a], VAL[d], VAL[t], 100 };
                    int n = batterie_calculer(f, m, son, son_bat, NULL);
                    int crete = 0;
                    double debut = 0, fin = 0;
                    for (int i = 0; i < n; i++)
                    {
                        int v = abs(son_bat[i]);
                        crete = v > crete ? v : crete;
                        if (i < n / 10)
                            debut += (double)son_bat[i] * son_bat[i];
                        if (i >= n - n / 10)
                            fin += (double)son_bat[i] * son_bat[i];
                    }
                    int attendu = batterie_duree_ms(f, m, VAL[d]) * FREQ_ECH / 1000;
                    // La caisse Tek ne s'éteint pas : elle ne tombe que de
                    // 10 dB puis elle est coupée (son dernier huitième) ; son
                    // dernier dixième reste 16 dB sous le premier, pas 30.
                    bool coupee = f == FUT_CAISSE && m == 4;
                    bool bon = n >= 64 && n <= BATTERIE_MAX && abs(n - attendu) <= FREQ_ECH / 1000 + 1
                               && abs(crete - BATTERIE_CRETE) <= 2 && fin < debut / (coupee ? 40 : 1000)
                               && abs(son_bat[n - 1]) <= BATTERIE_CRETE / 64;
                    sons++;
                    if (!bon && fautes++ < 3)
                        printf("  %s %s %d/%d/%d : %d trames (%d attendues), crête %d, fin/début %.5f, dernière %d\n",
                               NOMS_FUTS[f], NOMS_MODELES[f][m], VAL[a], VAL[d], VAL[t], n, attendu, crete,
                               debut > 0 ? fin / debut : -1.0, son_bat[n - 1]);
                }
    VERIFIER(fautes == 0 && sons == 16 * 27, "%d sons sur %d hors de leurs bornes", fautes, sons);

    titre("batterie : les premiers sons d'un fût diffèrent les uns des autres");
    {
        // Aux réglages de départ : la corrélation de deux sons (sur leur
        // longueur commune) reste loin de 1, et leurs durées s'écartent ou
        // non selon leur modèle.
        static int16_t autre[BATTERIE_MAX];
        batterie_t b;
        batterie_vide(&b);
        double pire = 0;
        int f_pire = 0, m1 = 0, m2 = 0;
        for (int f = 0; f < NB_FUTS; f++)
            for (int i = 0; i < PREMIERS[f]; i++)
                for (int j = i + 1; j < PREMIERS[f]; j++)
                {
                    int na = batterie_calculer(f, i, b.son[f], son_bat, NULL);
                    int nb = batterie_calculer(f, j, b.son[f], autre, NULL);
                    int n = na < nb ? na : nb;
                    double ab = 0, aa = 0, bb = 0;
                    for (int k = 0; k < n; k++)
                    {
                        ab += (double)son_bat[k] * autre[k];
                        aa += (double)son_bat[k] * son_bat[k];
                        bb += (double)autre[k] * autre[k];
                    }
                    double c = fabs(ab) / sqrt(aa * bb + 1);
                    if (c > pire)
                    {
                        pire = c;
                        f_pire = f;
                        m1 = i;
                        m2 = j;
                    }
                }
        printf("  les plus proches : %s %s et %s (corrélation %.2f)\n", NOMS_FUTS[f_pire], NOMS_MODELES[f_pire][m1],
               NOMS_MODELES[f_pire][m2], pire);
        VERIFIER(pire < 0.9, "%s %s et %s : corrélation %.2f", NOMS_FUTS[f_pire], NOMS_MODELES[f_pire][m1],
                 NOMS_MODELES[f_pire][m2], pire);
    }

    titre("batterie : le kick tombe vers son accord, plus grave quand l'accord baisse");
    uint8_t grave[NB_SONS_FUT] = { 0, 80, 64, 100 }, aigu[NB_SONS_FUT] = { 127, 80, 64, 100 };
    batterie_calculer(FUT_KICK, 0, grave, son_bat, NULL);
    // En passages par zéro par seconde : les 10 premières ms, puis de 100 à 200 ms.
    int z_debut = passages_zero(son_bat, 0, FREQ_ECH / 100) * 100;
    int z_grave = passages_zero(son_bat, FREQ_ECH / 10, FREQ_ECH / 5) * 10;
    batterie_calculer(FUT_KICK, 0, aigu, son_bat, NULL);
    int z_aigu = passages_zero(son_bat, FREQ_ECH / 10, FREQ_ECH / 5) * 10;
    printf("  kick grave : %d Hz au début, %d Hz ensuite ; aigu : %d Hz\n", z_debut / 2, z_grave / 2, z_aigu / 2);
    VERIFIER(z_debut > 3 * z_grave && z_aigu > 3 * z_grave, "kick : %d, %d puis %d passages par seconde", z_debut,
             z_grave, z_aigu);

    titre("batterie : le kick Tek tombe de 5,6 fois son accord en 8,3 ms, puis tient son accord");
    {
        // Accordé à 57 Hz, 800 ms : la hauteur mesurée entre deux montées
        // par zéro. La loi : 57 × (1 + 5,6 e^(−t/8,3 ms)), après un clac de
        // 1 ms : le premier cycle est court (plus de 300 Hz), le cycle qui
        // commence après 5 ms vers 190 Hz, celui d'après 20 ms vers 60 Hz
        // (il commence à 27 ms) ; de 100 à 250 ms, 57 Hz.
        uint8_t tek[NB_SONS_FUT] = { 59, 127, 64, 100 };
        int n = batterie_calculer(FUT_KICK, 4, tek, son_bat, NULL);
        int montees[64], nm = 0;
        for (int i = 1; i < n && nm < 64; i++)
            if (son_bat[i - 1] < 0 && son_bat[i] >= 0)
                montees[nm++] = i;
        double premier = nm > 1 ? (double)FREQ_ECH / montees[0] : 0;    // de la trame 0 à la première montée
        double a5 = 0, a20 = 0, a60 = 0, tenu = 0;
        int cycles = 0;
        for (int k = 1; k < nm; k++)
        {
            double hz = (double)FREQ_ECH / (montees[k] - montees[k - 1]);
            if (a5 == 0 && montees[k - 1] >= FREQ_ECH * 5 / 1000)
                a5 = hz;
            if (a20 == 0 && montees[k - 1] >= FREQ_ECH * 20 / 1000)
                a20 = hz;
            if (a60 == 0 && montees[k - 1] >= FREQ_ECH * 60 / 1000)
                a60 = hz;
            if (montees[k - 1] >= FREQ_ECH / 10 && montees[k] < FREQ_ECH / 4)
            {
                tenu += hz;
                cycles++;
            }
        }
        tenu = cycles ? tenu / cycles : 0;
        printf("  premier cycle %.0f Hz, %.0f Hz après 5 ms, %.0f Hz après 20 ms, %.1f Hz à 60 ms, %.1f Hz de 100 à 250 ms\n",
               premier, a5, a20, a60, tenu);
        VERIFIER(premier > 300 && a5 > 140 && a5 < 240 && a20 > 58 && a20 < 80 && fabs(a60 - 57) < 3 && fabs(tenu - 57) < 1,
                 "Tek : %.0f Hz, %.0f Hz, %.0f Hz, %.1f Hz, %.1f Hz", premier, a5, a20, a60, tenu);
        // L'attaque est en retrait : la crête des deux premières ms vers 30 %
        // de celle du son (le niveau part de 25 % et monte en 26 ms de
        // constante de temps), pleine de 100 à 120 ms.
        int clac = 0, plein = 0;
        for (int i = 0; i < FREQ_ECH * 2 / 1000; i++)
            clac = abs(son_bat[i]) > clac ? abs(son_bat[i]) : clac;
        for (int i = FREQ_ECH * 100 / 1000; i < FREQ_ECH * 120 / 1000; i++)
            plein = abs(son_bat[i]) > plein ? abs(son_bat[i]) : plein;
        printf("  crête des 2 premières ms : %d ; de 100 à 120 ms : %d (un son culmine à %d)\n", clac, plein, BATTERIE_CRETE);
        VERIFIER(clac > BATTERIE_CRETE * 20 / 100 && clac < BATTERIE_CRETE * 40 / 100 && plein > BATTERIE_CRETE * 95 / 100,
                 "Tek : attaque à %d, note à %d", clac, plein);

        // La chute suit l'accord (elle part de 5,6 fois l'accord au-dessus) :
        // le cycle qui commence après 5 ms est encore à plus de 1,8 fois
        // l'accord, que le kick soit accordé à 40 ou à 100 Hz (plus haut
        // pour le second, dont ce cycle commence plus tôt).
        double rel[2] = { 0, 0 };
        for (int k = 0; k < 2; k++)
        {
            uint8_t son[NB_SONS_FUT] = { k ? 110 : 26, 127, 64, 100 };
            double hz_accord = 30.0 * pow(4.0, son[SON_ACCORD] / 127.0);
            n = batterie_calculer(FUT_KICK, 4, son, son_bat, NULL);
            int avant = -1;
            for (int i = 1; i < n && rel[k] == 0; i++)
                if (son_bat[i - 1] < 0 && son_bat[i] >= 0)
                {
                    if (avant >= FREQ_ECH * 5 / 1000)
                        rel[k] = (double)FREQ_ECH / (i - avant) / hz_accord;
                    avant = i;
                }
        }
        printf("  après 5 ms : %.2f fois l'accord à 40 Hz, %.2f fois à 100 Hz\n", rel[0], rel[1]);
        VERIFIER(rel[0] > 1.8 && rel[1] > rel[0] && rel[1] < 4, "Tek : %.2f et %.2f fois l'accord après 5 ms",
                 rel[0], rel[1]);
    }

    titre("batterie : le Timbre du Tek ne change pas sa tenue, son Déclin ne change pas sa couleur");
    {
        // La tenue : le son est tenu plein son premier quart ; le niveau de
        // 15 à 20 % de sa durée puis de 20 à 25 %, au dB près, peu ou très
        // saturé ; et le dernier dixième, 30 dB dessous (il finit à −48 dB).
        // La couleur : la part de l'harmonique 3 (à 3 × 57 Hz), mesurée sur
        // quatre cycles tenus (de 60 à 130 ms), la même pour un son de 588 ms
        // et un de 800, et plus forte quand le Timbre monte (la tangente
        // hyperbolique, puis le grain).
        double h3[4];
        static const uint8_t REGLAGES[4][2] = { { 110, 20 }, { 127, 20 }, { 110, 100 }, { 127, 100 } };   // déclin, timbre
        for (int k = 0; k < 4; k++)
        {
            uint8_t tek[NB_SONS_FUT] = { 59, REGLAGES[k][0], REGLAGES[k][1], 100 };
            int n = batterie_calculer(FUT_KICK, 4, tek, son_bat, NULL);
            double e2 = 0, e3 = 0, e10 = 0;
            for (int i = 15 * n / 100; i < 20 * n / 100; i++)
                e2 += (double)son_bat[i] * son_bat[i];
            for (int i = 20 * n / 100; i < 25 * n / 100; i++)
                e3 += (double)son_bat[i] * son_bat[i];
            for (int i = 9 * n / 10; i < n; i++)
                e10 += (double)son_bat[i] * son_bat[i];
            double tenue = 10 * log10(e3 / e2), fin = 10 * log10((e10 * 0.5 + 1) / e2);
            // Les parts à 57 et 171 Hz, par corrélation.
            double p[2];
            for (int h = 0; h < 2; h++)
            {
                double f = 57.0 * (h ? 3 : 1), re = 0, im = 0;
                int a = FREQ_ECH * 60 / 1000, z = a + (int)(FREQ_ECH * 4 / 57.0);
                VERIFIER(z <= n / 4, "la mesure sort de la tenue (%d trames, %d tenues)", z, n / 4);
                for (int i = a; i < z; i++)
                {
                    re += son_bat[i] * cos(2 * M_PI * f * i / FREQ_ECH);
                    im += son_bat[i] * sin(2 * M_PI * f * i / FREQ_ECH);
                }
                p[h] = sqrt(re * re + im * im);
            }
            h3[k] = 20 * log10(p[1] / p[0]);
            printf("  déclin %3d, timbre %3d : tenue %+.1f dB, fin %.0f dB, harmonique 3 à %.1f dB\n", REGLAGES[k][0],
                   REGLAGES[k][1], tenue, fin, h3[k]);
            VERIFIER(fabs(tenue) < 1 && fin < -30 && fin > -55, "Tek %d/%d : tenue %+.1f dB, fin %.0f dB", REGLAGES[k][0],
                     REGLAGES[k][1], tenue, fin);
        }
        VERIFIER(fabs(h3[0] - h3[1]) < 1.5 && fabs(h3[2] - h3[3]) < 1.5 && h3[2] > h3[0] + 6,
                 "Tek : harmonique 3 à %.1f et %.1f dB (timbre 20), %.1f et %.1f dB (timbre 100)", h3[0], h3[1], h3[2],
                 h3[3]);
    }

    titre("batterie : le grain du Tek met des harmoniques dans le médium, le Timbre bas n'en a pas");
    {
        // Accordé à 62 Hz, 354 ms (la tenue : 88 ms). De 30 à 88 ms, la part
        // de 500 Hz à 2 kHz (un passe-haut et un passe-bas d'un pôle) contre
        // tout le son : au Timbre 30 (pas de grain : le haut de la chute et
        // la tangente seuls), 34 dB dessous ; au Timbre 69 (13 % de grain :
        // le kick mesuré), 3 dB de plus ; au Timbre 110, 4 dB de plus encore
        // (là, le grain s'arrondit : il ne monte plus si haut).
        double part[3];
        static const uint8_t TIMBRES[3] = { 30, 69, 110 };
        for (int k = 0; k < 3; k++)
        {
            uint8_t tek[NB_SONS_FUT] = { 66, 82, TIMBRES[k], 100 };
            int n = batterie_calculer(FUT_KICK, 4, tek, son_bat, NULL);
            double ah = exp(-2 * M_PI * 500.0 / FREQ_ECH), ab = exp(-2 * M_PI * 2000.0 / FREQ_ECH);
            double b1 = 0, b2 = 0, h1 = 0, h2 = 0, e = 0, em = 0;
            for (int i = 0; i < n && i < FREQ_ECH * 88 / 1000; i++)
            {
                double x = son_bat[i];
                // deux passe-haut à 500 Hz puis deux passe-bas à 2 kHz
                b1 = ah * b1 + (1 - ah) * x;
                double y = x - b1;
                b2 = ah * b2 + (1 - ah) * y;
                y -= b2;
                h1 = ab * h1 + (1 - ab) * y;
                h2 = ab * h2 + (1 - ab) * h1;
                if (i >= FREQ_ECH * 30 / 1000)
                {
                    e += x * x;
                    em += h2 * h2;
                }
            }
            part[k] = 10 * log10(em / e + 1e-12);
            printf("  timbre %3d : de 500 Hz à 2 kHz, %.1f dB sous le son\n", TIMBRES[k], part[k]);
        }
        VERIFIER(part[0] < -32 && part[1] > part[0] + 2.5 && part[1] < -26 && part[2] > part[1] + 3,
                 "Tek : médium à %.1f, %.1f et %.1f dB", part[0], part[1], part[2]);
    }

    titre("batterie : le kick Zap fait une longue chute, pure au Timbre le plus bas, saturée au plus haut");
    {
        // Accordé à 50 Hz, le plus long. La hauteur, entre deux montées par
        // zéro : après 35 ms, encore au-dessus de 90 Hz au Timbre 0 (la
        // chute ample) et de 65 Hz à 127 (la chute courte), quand le Tek y
        // est déjà à son accord ; à 50 Hz de 100 à 250 ms. L'harmonique 3,
        // sur quatre cycles tenus : presque absente au Timbre 0, forte à 127.
        double a35[2] = { 0, 0 }, h3[2];
        for (int k = 0; k < 2; k++)
        {
            uint8_t son[NB_SONS_FUT] = { 47, 127, k ? 127 : 0, 100 };
            int n = batterie_calculer(FUT_KICK, 5, son, son_bat, NULL);
            int avant = -1;
            double tenu = 0;
            int cycles = 0;
            for (int i = 1; i < n; i++)
            {
                if (!(son_bat[i - 1] < 0 && son_bat[i] >= 0))
                    continue;
                if (avant >= 0)
                {
                    double hz = (double)FREQ_ECH / (i - avant);
                    if (a35[k] == 0 && avant >= FREQ_ECH * 35 / 1000)
                        a35[k] = hz;
                    if (avant >= FREQ_ECH / 10 && i < FREQ_ECH / 4)
                    {
                        tenu += hz;
                        cycles++;
                    }
                }
                avant = i;
            }
            tenu = cycles ? tenu / cycles : 0;
            double p[2];
            for (int h = 0; h < 2; h++)
            {
                double f = 50.0 * (h ? 3 : 1), re = 0, im = 0;
                for (int i = FREQ_ECH * 120 / 1000; i < FREQ_ECH * 200 / 1000; i++)
                {
                    re += son_bat[i] * cos(2 * M_PI * f * i / FREQ_ECH);
                    im += son_bat[i] * sin(2 * M_PI * f * i / FREQ_ECH);
                }
                p[h] = sqrt(re * re + im * im);
            }
            h3[k] = 20 * log10(p[1] / p[0] + 1e-9);
            printf("  timbre %3d : %.0f Hz à 35 ms, %.1f Hz tenu, harmonique 3 à %.0f dB\n", son[SON_TIMBRE], a35[k], tenu,
                   h3[k]);
            VERIFIER(a35[k] > (k ? 65 : 90) && fabs(tenu - 50) < 1.5, "Zap : %.0f Hz à 35 ms, %.1f Hz tenu", a35[k],
                     tenu);
        }
        VERIFIER(a35[0] > a35[1] + 15, "Zap : la chute ample %.0f Hz, la courte %.0f Hz à 35 ms", a35[0], a35[1]);
        VERIFIER(h3[0] < -24 && h3[1] > -14, "Zap : harmonique 3 à %.0f dB (pur) et %.0f dB (saturé)", h3[0], h3[1]);
        // Le Tek, lui, est à son accord après 35 ms.
        uint8_t tek[NB_SONS_FUT] = { 47, 127, 0, 100 };
        int n = batterie_calculer(FUT_KICK, 4, tek, son_bat, NULL), avant = -1;
        double tek35 = 0;
        for (int i = 1; i < n && tek35 == 0; i++)
            if (son_bat[i - 1] < 0 && son_bat[i] >= 0)
            {
                if (avant >= FREQ_ECH * 35 / 1000)
                    tek35 = (double)FREQ_ECH / (i - avant);
                avant = i;
            }
        VERIFIER(tek35 < 60, "Tek : %.0f Hz à 35 ms", tek35);
    }

    titre("batterie : la caisse Tek et le charley Tek, du bruit dans une bande que règle l'Accord");
    {
        // La part d'un son au-dessous de « fc » (deux passe-bas d'un pôle) et sa
        // ressemblance à lui-même un cycle de « hz » plus tard (proche de 1 :
        // une bande étroite autour de hz ; proche de 0 : large).
        #define PART_GRAVE(n, fc, sortie)                                               \
            do {                                                                        \
                double a_ = exp(-2 * M_PI * (fc) / FREQ_ECH), b1_ = 0, b2_ = 0, e_ = 0, g_ = 0; \
                for (int i_ = 0; i_ < (n); i_++)                                        \
                {                                                                       \
                    b1_ = a_ * b1_ + (1 - a_) * son_bat[i_];                            \
                    b2_ = a_ * b2_ + (1 - a_) * b1_;                                    \
                    e_ += (double)son_bat[i_] * son_bat[i_];                            \
                    g_ += b2_ * b2_;                                                    \
                }                                                                       \
                (sortie) = 10 * log10(g_ / e_ + 1e-12);                                 \
            } while (0)
        // Le charley : le nombre de passages par zéro suit l'Accord (2 à
        // 11 kHz ; un peu au-dessus du centre dans le bas, où les passe-haut
        // retiennent le bas de la bande).
        int z[3];
        double etroit[2], grave;
        for (int k = 0; k < 3; k++)
        {
            uint8_t son[NB_SONS_FUT] = { (uint8_t)(k * 63), 127, 100, 100 };
            int n = batterie_calculer(FUT_CHARLEY, 4, son, son_bat, NULL);
            z[k] = passages_zero(son_bat, 0, n / 4) * 4 * FREQ_ECH / n / 2;
        }
        printf("  charley Tek étroit : %d, %d et %d Hz aux accords 0, 63 et 126\n", z[0], z[1], z[2]);
        VERIFIER(z[0] > 2000 && z[0] < 3200 && z[1] > 4200 && z[1] < 5800 && z[2] > 9000 && z[2] < 12500,
                 "charley Tek : %d, %d, %d Hz",
                 z[0], z[1], z[2]);
        // Le Timbre resserre la bande : à 6 kHz, le son se ressemble d'un
        // cycle au suivant bien plus à 127 (Q 6) qu'à 0 (Q 0,3).
        for (int k = 0; k < 2; k++)
        {
            uint8_t son[NB_SONS_FUT] = { 82, 127, (uint8_t)(k * 127), 100 };
            int n = batterie_calculer(FUT_CHARLEY, 4, son, son_bat, NULL);
            int tau = (int)(FREQ_ECH / (2000.0 * pow(5.5, 82 / 127.0)) + 0.5);
            double c = 0, e = 0;
            for (int i = 0; i + tau < n / 4; i++)
            {
                c += (double)son_bat[i] * son_bat[i + tau];
                e += (double)son_bat[i] * son_bat[i];
            }
            etroit[k] = c / e;
        }
        // Et rien dans le bas : sous 1 kHz, plus de 25 dB sous le son (deux
        // passe-haut à 0,35 fois le centre).
        {
            uint8_t son[NB_SONS_FUT] = { 82, 127, 30, 100 };
            int n = batterie_calculer(FUT_CHARLEY, 4, son, son_bat, NULL);
            PART_GRAVE(n, 1000.0, grave);
        }
        printf("  ressemblance à un cycle : %.2f (large), %.2f (étroit) ; sous 1 kHz : %.0f dB\n", etroit[0], etroit[1], grave);
        VERIFIER(etroit[1] > 0.6 && etroit[0] < etroit[1] - 0.3 && grave < -25, "charley Tek : %.2f, %.2f, %.0f dB", etroit[0],
                 etroit[1], grave);

        // La caisse : du bruit autour de l'Accord (2,8 à 11 kHz), et un corps
        // à 280 Hz que le Timbre ajoute ; elle ne s'éteint pas, elle est
        // coupée : aux trois quarts de sa durée, moins de 10 dB sous son début.
        int zc[2];
        double corps[2], tenue;
        for (int k = 0; k < 2; k++)
        {
            uint8_t son[NB_SONS_FUT] = { (uint8_t)(k * 127), 64, 0, 100 };
            int n = batterie_calculer(FUT_CAISSE, 4, son, son_bat, NULL);
            zc[k] = passages_zero(son_bat, 0, n / 2) * 2 * FREQ_ECH / n / 2;
        }
        for (int k = 0; k < 2; k++)
        {
            uint8_t son[NB_SONS_FUT] = { 64, 64, (uint8_t)(k * 127), 100 };
            int n = batterie_calculer(FUT_CAISSE, 4, son, son_bat, NULL);
            PART_GRAVE(n / 8, 500.0, corps[k]);
        }
        {
            uint8_t son[NB_SONS_FUT] = { 64, 64, 0, 100 };
            int n = batterie_calculer(FUT_CAISSE, 4, son, son_bat, NULL);
            double debut = 0, tard = 0;
            for (int i = 0; i < n / 10; i++)
                debut += (double)son_bat[i] * son_bat[i];
            for (int i = n * 7 / 10; i < n * 8 / 10; i++)
                tard += (double)son_bat[i] * son_bat[i];
            tenue = 10 * log10(tard / debut);
        }
        printf("  caisse Tek : %d et %d Hz aux accords 0 et 127 ; sous 500 Hz, %.0f dB (timbre 0) et %.0f dB (127) ; de 70 à 80 %% de sa durée : %.1f dB\n",
               zc[0], zc[1], corps[0], corps[1], tenue);
        VERIFIER(zc[0] > 2000 && zc[0] < 4500 && zc[1] > 7000 && zc[1] > zc[0] * 2, "caisse Tek : %d et %d Hz", zc[0], zc[1]);
        VERIFIER(corps[0] < -25 && corps[1] > corps[0] + 12, "caisse Tek : corps à %.0f et %.0f dB", corps[0], corps[1]);
        VERIFIER(tenue > -10 && tenue < -4, "caisse Tek : %.1f dB aux trois quarts", tenue);
        #undef PART_GRAVE
    }

    titre("batterie : le volume seul ne recalcule rien ; une frappe tombe à sa trame, sans voix");
    synthe_init();
    synthe_echo(8000, 0, 0);
    uint8_t son[NB_SONS_FUT] = { 64, 40, 40, 80 };
    synthe_batterie(FUT_CHARLEY, 0, son);
    int n;
    int16_t *t = (int16_t *)synthe_son_batterie(FUT_CHARLEY, &n);
    int16_t garde = t[5];
    t[5] = 12345;      // une marque : un nouveau calcul l'effacerait
    son[SON_VOLUME] = 127;
    synthe_batterie(FUT_CHARLEY, 0, son);
    VERIFIER(t[5] == 12345, "le volume seul a recalculé le son");
    t[5] = garde;
    son[SON_DECLIN] = 60;
    synthe_batterie(FUT_CHARLEY, 0, son);
    int n2;
    synthe_son_batterie(FUT_CHARLEY, &n2);
    VERIFIER(n2 > n, "le déclin n'a pas recalculé le son (%d puis %d trames)", n, n2);
    int16_t sortie[BLOC * 2];
    synthe_frappe(FUT_CHARLEY, 127, 10);
    synthe_bloc(sortie);
    int premiere = -1;
    for (int i = 0; i < BLOC && premiere < 0; i++)
        if (sortie[2 * i] || sortie[2 * i + 1])
            premiere = i;
    VERIFIER(premiere == 10, "la frappe tombe à la trame %d au lieu de 10", premiere);
    VERIFIER(synthe_frappe_en_cours(FUT_CHARLEY) && synthe_voix_actives() == 0, "frappe %d, %d voix",
             synthe_frappe_en_cours(FUT_CHARLEY), synthe_voix_actives());
    synthe_silence();
    VERIFIER(!synthe_frappe_en_cours(FUT_CHARLEY), "le silence laisse la frappe");

    titre("batterie : l'envoi d'écho d'un fût : rien à 0, ses répétitions au-delà");
    {
        // Un charley de 68 ms, un écho d'un quart de seconde sans retour :
        // de 0,2 à 0,4 s, on n'entend que sa répétition.
        double apres[2];
        for (int k = 0; k < 2; k++)
        {
            synthe_init();
            synthe_echo(FREQ_ECH / 4, 0, 127);
            uint8_t hh[NB_SONS_FUT] = { 64, 40, 40, 100 };
            synthe_batterie(FUT_CHARLEY, 0, hh);
            synthe_batterie_echo(FUT_CHARLEY, k ? 100 : 0);
            synthe_frappe(FUT_CHARLEY, 110, 0);
            apres[k] = 0;
            for (int b = 0; b < FREQ_ECH * 4 / 10 / BLOC; b++)
            {
                synthe_bloc(sortie);
                if (b * BLOC >= FREQ_ECH / 5)
                    for (int i = 0; i < BLOC * 2; i++)
                        apres[k] += (double)sortie[i] * sortie[i];
            }
        }
        printf("  de 0,2 à 0,4 s : énergie %.0f sans écho, %.0f avec\n", apres[0], apres[1]);
        // Sans écho, il ne reste que quelques unités (la fin du passe-haut de
        // sortie) ; avec, au moins 20 dB de plus.
        VERIFIER(apres[1] > 100 * apres[0] && apres[1] > 1e8, "écho du charley : %.0f sans, %.0f avec", apres[0],
                 apres[1]);
        synthe_init();
    }

    titre("batterie : un calcul fait tourner le son, sans calcul l'un dans l'autre");
    uint8_t long_kick[NB_SONS_FUT] = { 80, 127, 64, 100 };
    synthe_attente = attente_essai;
    synthe_frappe(FUT_KICK, 100, 0);
    synthe_batterie(FUT_KICK, 0, long_kick);
    synthe_attente = NULL;
    int nk;
    synthe_son_batterie(FUT_KICK, &nk);
    int nk_attendu = batterie_calculer(FUT_KICK, 0, long_kick, son_bat, NULL);
    const int16_t *tk = synthe_son_batterie(FUT_KICK, &nk);
    VERIFIER(appels_attente >= 20 && nk == nk_attendu && !memcmp(tk, son_bat, (size_t)nk * 2),
             "%d attentes, %d trames au lieu de %d, ou un son mêlé", appels_attente, nk, nk_attendu);

    titre("batterie : la démo la joue sur le canal 10, une note par fût allumé, sans note tenue");
    projet_defaut(&P);
    for (int k = 0; k < NB_PISTES; k++)
        P.pistes[k].sortie = SORTIE_SYNTHE;
    seq_init(&P);
    seq_lecture();
    int notes[128] = { 0 }, ouvertes[128] = { 0 }, autres = 0;
    bool entendue[NB_FUTS] = { false };
    int16_t tampon[BLOC * 2];
    static int16_t wav[FREQ_ECH * 6 * 2];
    int ecrites = 0;
    // Deux mesures, jusqu'à la première impulsion de la troisième (exclue)
    while (seq_impulsion() < 2 * NB_PAS * TICKS_PAS)
    {
        moteur_rendre(tampon, BLOC);
        if (ecrites + BLOC <= FREQ_ECH * 6)
        {
            memcpy(wav + ecrites * 2, tampon, sizeof(tampon));
            ecrites += BLOC;
        }
        for (int f = 0; f < NB_FUTS; f++)
            entendue[f] |= synthe_frappe_en_cours(f);
        uint8_t b[512];
        int m = seq_midi_a_envoyer(b, sizeof(b));
        for (int i = 0; i < m; i += b[i] >= 0xF8 ? 1 : 3)
        {
            if ((b[i] & 0xF0) != 0x90 && (b[i] & 0xF0) != 0x80)
                continue;
            if ((b[i] & 15) != 9)
            {
                autres++;
                continue;
            }
            if ((b[i] & 0xF0) == 0x90 && b[i + 2])
            {
                notes[b[i + 1]]++;
                ouvertes[b[i + 1]]++;
            }
            else
                ouvertes[b[i + 1]]--;
        }
    }
    seq_arret();
    uint8_t b[512];
    int m = seq_midi_a_envoyer(b, sizeof(b));
    for (int i = 0; i < m; i += b[i] >= 0xF8 ? 1 : 3)
        if (((b[i] & 0xF0) == 0x80 || ((b[i] & 0xF0) == 0x90 && !b[i + 2])) && (b[i] & 15) == 9)
            ouvertes[b[i + 1]]--;
    int tenues = 0, hors = 0;
    for (int k = 0; k < 128; k++)
    {
        tenues += ouvertes[k] != 0;
        if (k != 36 && k != 38 && k != 42)
            hors += notes[k];
    }
    printf("  deux mesures : kick %d, caisse %d, charley %d\n", notes[36], notes[38], notes[42]);
    VERIFIER(notes[36] == 10 && notes[38] == 4 && notes[42] >= 8 && notes[42] <= 10 && hors == 0 && autres == 0,
             "kick %d, caisse %d, charley %d, %d autres notes, %d sur d'autres canaux", notes[36], notes[38],
             notes[42], hors, autres);
    VERIFIER(tenues == 0, "%d notes de batterie restent tenues après l'arrêt", tenues);
    VERIFIER(entendue[FUT_KICK] && entendue[FUT_CAISSE] && entendue[FUT_CHARLEY], "un fût ne s'entend pas");

    titre("batterie : coupée, elle ne joue plus");
    P.batterie.muet = 1;
    synthe_silence();       // le kick de relance de la 2e mesure sonnerait encore
    seq_lecture();
    int frappes = 0;
    for (int k = 0; k < FREQ_ECH * 2 / BLOC; k++)
    {
        moteur_rendre(tampon, BLOC);
        for (int f = 0; f < NB_FUTS; f++)
            frappes += synthe_frappe_en_cours(f);
        compte_t c = { 0 };
        compter_midi(&c);
    }
    seq_arret();
    VERIFIER(frappes == 0, "%d blocs de frappe avec la batterie coupée", frappes);
    P.batterie.muet = 0;

    titre("batterie : un fût coupé ne joue plus, les autres si");
    P.batterie.muets = 1 << FUT_CAISSE;
    seq_lecture();
    int frappes_fut[NB_FUTS] = { 0 }, notes_caisse = 0;
    for (int k = 0; k < FREQ_ECH * 3 / BLOC; k++)
    {
        moteur_rendre(tampon, BLOC);
        for (int f = 0; f < NB_FUTS; f++)
            frappes_fut[f] += synthe_frappe_en_cours(f);
        uint8_t m[512];
        int nm = seq_midi_a_envoyer(m, sizeof(m));
        for (int i = 0; i < nm; i += m[i] >= 0xF8 ? 1 : 3)
            notes_caisse += (m[i] & 0xF0) == 0x90 && m[i + 2] && m[i + 1] == 38;
    }
    seq_arret();
    VERIFIER(frappes_fut[FUT_CAISSE] == 0 && notes_caisse == 0 && frappes_fut[FUT_KICK] > 0
             && frappes_fut[FUT_CHARLEY] > 0, "caisse coupée : %d blocs, %d notes ; kick %d, charley %d",
             frappes_fut[FUT_CAISSE], notes_caisse, frappes_fut[FUT_KICK], frappes_fut[FUT_CHARLEY]);
    P.batterie.muets = 0;

    // Pour l'oreille : les sons de chaque fût, seuls et sans écho (aux
    // réglages de départ), puis deux mesures de la démo.
    {
        static int16_t seuls[NB_FUTS * NB_MODELES_FUT * (FREQ_ECH / 2) * 2];     // une demi-seconde par son
        int k = 0;
        batterie_t b;
        batterie_vide(&b);
        synthe_silence();
        for (int f = 0; f < NB_FUTS; f++)
        {
            synthe_batterie_echo(f, 0);
            for (int m = 0; m < nb_modeles_fut(f); m++)
            {
                synthe_batterie(f, m, b.son[f]);
                synthe_frappe(f, 110, 0);
                for (int j = 0; j < FREQ_ECH / 2 / BLOC; j++, k += BLOC)
                    synthe_bloc(seuls + k * 2);
            }
        }
        static int16_t tout[(NB_FUTS * NB_MODELES_FUT * (FREQ_ECH / 2) + FREQ_ECH * 6) * 2];
        memcpy(tout, seuls, (size_t)k * 4);
        memcpy(tout + k * 2, wav, (size_t)ecrites * 4);
        ecrire_wav("batterie.wav", tout, k + ecrites);
    }

    titre("coupures : à la mesure suivante, au premier temps et avant ses notes ; annulées ; à l'arrêt");
    {
        projet_defaut(&P);
        for (int k = 0; k < NB_PISTES; k++)
            P.pistes[k].sortie = SORTIE_MIDI;
        // La mélodie de la démo joue au premier pas de chaque mesure : une
        // note de plus après la demande.
        P.pistes[PISTE_MELODIE].pas[10] = P.pistes[PISTE_MELODIE].pas[0];
        seq_init(&P);
        seq_lecture();
        // Au milieu de la première mesure : la mélodie et le kick, pour la suivante.
        while (seq_impulsion() < 2 * PPQN)
        {
            moteur_rendre(tampon, BLOC);
            compte_t c = { 0 };
            compter_midi(&c);
        }
        seq_couper(PISTE_MELODIE, true);
        seq_couper(COUPURE_FUT + FUT_KICK, true);
        seq_couper(PISTE_BASSE, true);
        seq_couper(PISTE_BASSE, true);      // annulée
        bool attend = !P.pistes[PISTE_MELODIE].muet && P.batterie.muets == 0
                      && seq_coupures_en_attente() == ((1u << PISTE_MELODIE) | (1u << (COUPURE_FUT + FUT_KICK)));
        int mel[2] = { 0 }, kick[2] = { 0 }, basse[2] = { 0 };
        while (seq_impulsion() < 2 * 4 * PPQN)
        {
            moteur_rendre(tampon, BLOC);
            int mes = seq_impulsion() > 4 * PPQN ? 1 : 0;
            uint8_t m[512];
            int nm = seq_midi_a_envoyer(m, sizeof(m));
            for (int i = 0; i < nm; i += m[i] >= 0xF8 ? 1 : 3)
                if ((m[i] & 0xF0) == 0x90 && m[i + 2])
                {
                    mel[mes] += (m[i] & 15) == PISTE_MELODIE;
                    basse[mes] += (m[i] & 15) == PISTE_BASSE;
                    kick[mes] += (m[i] & 15) == 9 && m[i + 1] == 36;
                }
        }
        printf("  mélodie %d puis %d notes, kick %d puis %d, basse %d puis %d\n", mel[0], mel[1], kick[0], kick[1],
               basse[0], basse[1]);
        VERIFIER(attend && mel[0] > 0 && mel[1] == 0 && kick[0] > 0 && kick[1] == 0 && basse[1] > 0
                 && P.pistes[PISTE_MELODIE].muet && P.batterie.muets == 1 << FUT_KICK && !P.pistes[PISTE_BASSE].muet
                 && seq_coupures_en_attente() == 0, "attente %d, mélodie %d/%d, kick %d/%d, basse %d", attend,
                 mel[0], mel[1], kick[0], kick[1], basse[1]);
        // En attente à l'arrêt : faite à l'arrêt ; à l'arrêt : tout de suite.
        seq_couper(PISTE_MELODIE, true);
        seq_arret();
        bool arret = !P.pistes[PISTE_MELODIE].muet && seq_coupures_en_attente() == 0;
        seq_couper(PISTE_ACCORDS, true);
        VERIFIER(arret && P.pistes[PISTE_ACCORDS].muet && seq_coupures_en_attente() == 0,
                 "à l'arrêt : mélodie %d, accords %d, attente %x", P.pistes[PISTE_MELODIE].muet,
                 P.pistes[PISTE_ACCORDS].muet, seq_coupures_en_attente());
        compte_t c = { 0 };
        compter_midi(&c);
    }

    titre("batterie : le clavier MIDI frappe les fûts (C le kick, E la caisse, A# le charley)");
    seq_piste_clavier(PISTE_BATTERIE);
    uint8_t coupure = synthe_lire_patch(PISTE_MELODIE)->p[P_COUPURE];
    static const uint8_t RECUES[3] = { 48, 64, 70 };
    bool frappee[NB_FUTS] = { false };
    for (int k = 0; k < 3; k++)
    {
        synthe_silence();
        uint8_t on[3] = { 0x90, RECUES[k], 100 }, off[3] = { 0x80, RECUES[k], 0 };
        seq_midi_recu(on, 3);
        frappee[k] = synthe_frappe_en_cours(k);
        seq_midi_recu(off, 3);
    }
    uint8_t cc[3] = { 0xB0, 74, 3 };
    seq_midi_recu(cc, 3);
    VERIFIER(frappee[0] && frappee[1] && frappee[2], "fûts frappés : %d %d %d", frappee[0], frappee[1], frappee[2]);
    VERIFIER(synthe_lire_patch(PISTE_MELODIE)->p[P_COUPURE] == coupure && synthe_voix_actives() == 0,
             "un CC ou une note reçus pour la batterie sont allés au synthé");
    seq_piste_clavier(PISTE_ACCORDS);
}

// Ce que la DS dit au Pupitre : le bras montré et ses vingt-trois réglages, en un paquet, quand ils changent et une fois par seconde.
static int lire_dits(uint8_t *m)
{
    midi_horodate_t e;
    int n = 0;
    uint32_t trame = 0;
    bool ensemble = true;
    while (seq_midi_horodate(&e))
    {
        ensemble = ensemble && (!n || e.trame == trame);
        trame = e.trame;
        memcpy(m + n, e.m, e.n);
        n += e.n;
    }
    VERIFIER(ensemble, "des messages de trames différentes : deux paquets au lieu d'un");
    return n;
}

static void essai_pupitre(void)
{
    titre("le Pupitre : la DS dit son bras et ses réglages, et rien à personne d'autre");
    static projet_t P;
    projet_defaut(&P);
    synthe_init();
    seq_init(&P);
    seq_appliquer();
    uint8_t m[256], av[3];
    lire_dits(m);
    #define TOURS(ms) do { for (int i_ = 0; i_ < (ms); i_++) seq_bloc(); } while (0)
    // Personne, ou un Mac : pas un mot.
    for (int k = 0; k < 200; k++)
    {
        seq_piste_clavier(k % 5);
        seq_dire_son(false);
        TOURS(17);
    }
    VERIFIER(!lire_dits(m), "des réglages sont partis vers un Mac");
    // Il arrive : tout, d'un coup. Puis rien tant que rien ne change, sauf une fois par seconde.
    seq_piste_clavier(PISTE_BASSE);
    seq_dire_son(true);
    int n = lire_dits(m), justes = 0;
    enum { REGLES = 19, TOUT = 2 + 3 * (REGLES + 4), DE_L_ECHO = 2 + 3 * 3 };
    static const struct { uint8_t cc, id; } QUOI[REGLES] =
    {
        { 1, P_LFO_HAUTEUR }, { 7, P_VOLUME }, { 10, P_PAN }, { 71, P_RESO }, { 72, P_AR }, { 73, P_AA }, { 74, P_COUPURE }, { 75, P_AD }, { 91, P_ECHO },
        { 70, P_SATURATION }, { 94, P_BRUIT }, { 79, P_AS }, { 93, P_STEREO }, { 80, P_LFO_FORME }, { 76, P_LFO_VITESSE }, { 81, P_LFO_TEMPO },
        { 77, P_LFO_FILTRE }, { 92, P_TREMOLO }, { 95, P_LFO_LARGEUR },
    };
    for (int k = 0; k < REGLES; k++)
        for (int i = 2; i < n; i += 3)
            justes += m[i] == 0xB2 && m[i + 1] == QUOI[k].cc && m[i + 2] == P.pistes[PISTE_BASSE].patch.p[QUOI[k].id];
    for (int i = 2; i < n; i += 3)      // et ce que mène son timbre, et l'écho du morceau
        justes += (m[i + 1] == 83 && m[i + 2] == patch_timbre(&P.pistes[PISTE_BASSE].patch, false)) || (m[i + 1] == 12 && m[i + 2] == P.echo_temps) || (m[i + 1] == 13 && m[i + 2] == P.echo_retour) || (m[i + 1] == 14 && m[i + 2] == P.echo_niveau);
    VERIFIER(n == TOUT && m[0] == 0xC0 && m[1] == PISTE_BASSE && justes == REGLES + 4, "%d octets, %d réglages justes", n, justes);
    int fois = 0;
    for (int k = 0; k < 600; k++)       // dix secondes
    {
        TOURS(17);
        seq_dire_son(true);
        fois += lire_dits(m) != 0;
    }
    VERIFIER(fois >= 9 && fois <= 11, "redit %d fois en dix secondes", fois);
    midi_vu_t vus[8];
    VERIFIER(!seq_journal(vus, 8) || !vus[0].envoye, "le journal MIDI s'en remplit");
    // Un réglage touché, un bras changé : dit à l'image même. Ce que le Pupitre règle lui-même ne lui est pas répété.
    TOURS(60);
    P.pistes[PISTE_BASSE].patch.p[P_RESO] ^= 1;
    seq_dire_son(true);
    VERIFIER(lire_dits(m) == TOUT, "un réglage touché ne se dit pas");
    TOURS(60);
    P.echo_temps = P.echo_temps == 4 ? 5 : 4;
    seq_dire_son(true);
    VERIFIER(lire_dits(m) == TOUT, "l'écho touché ne se dit pas");
    seq_piste_clavier(PISTE_MELODIE);
    seq_dire_son(true);
    VERIFIER(lire_dits(m) == TOUT && m[1] == PISTE_MELODIE, "un bras changé ne se dit pas");
    TOURS(60);
    uint8_t cc[3] = { 0xB0 + 1 + PISTE_MELODIE, 74, 33 };
    seq_midi_recu(cc, 3);
    seq_dire_son(true);
    VERIFIER(P.pistes[PISTE_MELODIE].patch.p[P_COUPURE] == 33 && !lire_dits(m), "la DS répète au Pupitre ce qu'il vient de dire");
    // Le canal 2 à 5 nomme un bras, montré ou non ; le canal 1, celui qu'on montre (un Pupitre d'avant). Sans lui, tout canal est au bras
    // montré, comme toujours.
    cc[0] = 0xB0 + 1 + PISTE_ACCORDS;
    cc[2] = 44;
    seq_midi_recu(cc, 3);
    VERIFIER(P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE] == 44 && P.pistes[PISTE_MELODIE].patch.p[P_COUPURE] == 33, "le bras nommé");
    cc[0] = 0xB0;
    cc[2] = 55;
    seq_midi_recu(cc, 3);
    VERIFIER(P.pistes[PISTE_MELODIE].patch.p[P_COUPURE] == 55, "le canal 1 : le bras montré");
    // Ce qu'il est seul à mener : chaque valeur dans ses bornes, et le synthé la joue. Ce que mène le timbre ne se règle pas.
    for (int k = 9; k < REGLES; k++)
        for (int v = 127; v >= 0; v -= 127)
        {
            const uint8_t c[3] = { 0xB0 + 1 + PISTE_MELODIE, QUOI[k].cc, (uint8_t)v };
            seq_midi_recu(c, 3);
            const int la = P.pistes[PISTE_MELODIE].patch.p[QUOI[k].id];
            VERIFIER(la == (v ? PARAMS[QUOI[k].id].max : 0) && synthe_lire_patch(PISTE_MELODIE)->p[QUOI[k].id] == la, "le contrôle %d à %d : %d", QUOI[k].cc, v, la);
        }
    static const uint8_t ECHO[3][4] = { { 12, 127, 16, 1 }, { 13, 127, 127, 0 }, { 14, 127, 127, 0 } };     // son contrôle, tout en haut, ce que cela donne, et tout en bas
    for (int q = 0; q < 2; q++)         // pour un bras ou pour la batterie : c'est celui du morceau
        for (int k = 0; k < 3; k++)
            for (int bas = 0; bas < 2; bas++)
            {
                const uint8_t c[3] = { (uint8_t)(0xB0 + 1 + (q ? PISTE_BATTERIE : PISTE_MELODIE)), ECHO[k][0], bas ? 0 : 127 };
                seq_midi_recu(c, 3);
                const int la = k == 0 ? P.echo_temps : k == 1 ? P.echo_retour : P.echo_niveau;
                VERIFIER(la == ECHO[k][2 + bas], "l'écho, le contrôle %d : %d", ECHO[k][0], la);
            }
    TOURS(60);
    seq_dire_son(true);
    VERIFIER(!lire_dits(m), "la DS répète au Pupitre ce qu'il vient de dire");
    const patch_t sien = P.pistes[PISTE_MELODIE].patch;
    const uint8_t timbre[3] = { 0xB0 + 1 + PISTE_MELODIE, 83, 1 }, fut[3] = { 0xB0 + 1 + PISTE_BATTERIE, 74, 5 };
    seq_midi_recu(timbre, 3);
    seq_midi_recu(fut, 3);
    VERIFIER(!memcmp(&sien, &P.pistes[PISTE_MELODIE].patch, sizeof(sien)) && P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE] == 44, "ce qui ne se règle pas");
    // Un Mac, un clavier : ces contrôles-là n'y font rien, comme avant.
    seq_dire_son(false);
    const projet_t avant = P;
    for (int k = 9; k < REGLES + 3; k++)
    {
        const uint8_t c[3] = { 0xB0 + 3, k < REGLES ? QUOI[k].cc : ECHO[k - REGLES][0], 77 };
        seq_midi_recu(c, 3);
    }
    VERIFIER(!memcmp(&avant, &P, sizeof(P)), "un contrôle du Pupitre, venu d'un Mac, a changé le projet");
    cc[0] = 0xB0 + 1 + PISTE_ACCORDS;
    cc[2] = 66;
    seq_midi_recu(cc, 3);
    VERIFIER(P.pistes[PISTE_ACCORDS].patch.p[P_COUPURE] == 44 && P.pistes[PISTE_MELODIE].patch.p[P_COUPURE] == 66, "un Mac sur le canal 2 ne règle plus le bras montré");
    // La batterie : son nom, et l'écho. Un seul instrument : le son du premier bras, quel que soit celui qu'on montre.
    seq_piste_clavier(PISTE_BATTERIE);
    seq_dire_son(true);
    n = lire_dits(m);
    VERIFIER(n == DE_L_ECHO && m[0] == 0xC0 && m[1] == PISTE_BATTERIE && m[2] == 0xB1 + PISTE_BATTERIE && m[3] == 12, "la batterie : %d octets", n);
    P.solo = 1;
    seq_piste_clavier(PISTE_ARPEGE);
    seq_dire_son(true);
    n = lire_dits(m);
    memcpy(av, m + 2, 3);
    VERIFIER(n == TOUT && m[1] == PISTE_ARPEGE && av[0] == 0xB0 + 1 + PISTE_ARPEGE && av[2] == P.pistes[0].patch.p[P_LFO_HAUTEUR], "un seul instrument");
    TOURS(60);
    cc[0] = 0xB0 + 1 + PISTE_ARPEGE;
    cc[2] = 77;
    seq_midi_recu(cc, 3);
    seq_dire_son(true);
    VERIFIER(P.pistes[0].patch.p[P_COUPURE] == 77 && !lire_dits(m), "un seul instrument, réglé du Pupitre");
    seq_dire_son(false);
    seq_piste_clavier(PISTE_ACCORDS);
    #undef TOURS
}

// Le set (Live) : des scènes qui partent au premier temps d'une mesure, la
// fin du set, le solo, le roulement, le volume et l'envoi de la batterie.

#define MESURE_I (PPQN * 4)

typedef struct
{
    int notes[16];
    int vel_min[16], vel_max[16];
    int notes_fut[NB_FUTS];
    int vel_caisse[64];
    int nb_caisse;
} canaux_t;

// Les débuts de notes envoyés en MIDI, canal par canal.
static void compter_canaux(canaux_t *c)
{
    uint8_t b[512];
    int n;
    while ((n = seq_midi_a_envoyer(b, sizeof(b))) > 0)
        for (int i = 0; i < n;)
        {
            uint8_t st = b[i];
            if (st >= 0xF8 || st == 0xFA || st == 0xFC)
            {
                i++;
                continue;
            }
            if ((st & 0xF0) == 0x90 && b[i + 2])
            {
                int k = st & 15, v = b[i + 2];
                if (!c->notes[k] || v < c->vel_min[k])
                    c->vel_min[k] = v;
                if (v > c->vel_max[k])
                    c->vel_max[k] = v;
                c->notes[k]++;
                if (k == 9)
                {
                    c->notes_fut[fut_de_note(b[i + 1])]++;
                    if (fut_de_note(b[i + 1]) == FUT_CAISSE && c->nb_caisse < 64)
                        c->vel_caisse[c->nb_caisse++] = v;
                }
            }
            i += 3;
        }
}

// Joue jusqu'à l'impulsion entendue t (et compte ce qui part en MIDI).
static void jouer_jusqu_a(uint32_t t, canaux_t *c)
{
    int16_t tampon[BLOC * 2];
    static canaux_t perdus;
    for (int i = 0; i < 20000 && seq_impulsion() < t; i++)
    {
        moteur_rendre(tampon, BLOC);
        compter_canaux(c ? c : &perdus);
    }
}

// Les pas allumés d'une rangée, de « de » à « a » (exclu).
static int pas_allumes(const pas_t *pas, int de, int a)
{
    int n = 0;
    for (int i = de; i < a; i++)
        n += pas[i].on;
    return n;
}

static void set_preparer(void)
{
    projet_defaut(&P);
    for (int t = 0; t < NB_PISTES; t++)
    {
        P.pistes[t].sortie = SORTIE_MIDI;
        P.pistes[t].canal = (uint8_t)t;
        for (int i = 0; i < PAS_MAX; i++)
            P.pistes[t].pas[i].prob = 100;
    }
    for (int f = 0; f < NB_FUTS; f++)
        for (int i = 0; i < PAS_MAX; i++)
            P.batterie.pas[f][i].prob = 100;
    P.batterie.sortie = SORTIE_MIDI;
    P.batterie.canal = 9;
    P.envoi_horloge = 0;
    seq_midi_ouvert(false);
    seq_init(&P);
}

static void essai_set(void)
{
    titre("set : à l'arrêt, une scène se met en place tout de suite");
    set_preparer();
    seq_scene(1, 1);
    VERIFIER(projet_jouent(&P) == P.scenes[1].jouent && seq_scene_jouee() == 1
             && seq_scene_en_attente() == SCENE_AUCUNE, "le couplet : joue %02X, scène %d, attente %d",
             projet_jouent(&P), seq_scene_jouee(), seq_scene_en_attente());
    seq_scene(SCENE_FIN, 1);
    VERIFIER(seq_scene_en_attente() == SCENE_AUCUNE && !seq_fini(), "à l'arrêt, la fin du set attend");

    titre("set : en lecture, la scène suivante part au premier temps de la mesure suivante");
    seq_lecture();
    canaux_t c;
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I / 2, &c);
    VERIFIER(c.notes[PISTE_MELODIE] == 0 && c.notes_fut[FUT_CAISSE] == 0 && c.notes_fut[FUT_KICK] > 0,
             "le couplet joue sans la mélodie ni la caisse (%d, %d, kick %d)", c.notes[PISTE_MELODIE],
             c.notes_fut[FUT_CAISSE], c.notes_fut[FUT_KICK]);
    seq_scene(2, 1);
    VERIFIER(seq_scene_en_attente() == 2 && seq_scene_jouee() == 1 && projet_jouent(&P) == P.scenes[1].jouent,
             "le refrain attend la mesure (attente %d, scène %d)", seq_scene_en_attente(), seq_scene_jouee());
    VERIFIER(seq_scene_reste() == MESURE_I - seq_impulsion(), "il part dans %u impulsions", seq_scene_reste());
    jouer_jusqu_a(MESURE_I - 1, NULL);
    VERIFIER(seq_scene_jouee() == 1, "le refrain part avant la mesure");
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I + 2, &c);
    VERIFIER(seq_scene_jouee() == 2 && seq_scene_en_attente() == SCENE_AUCUNE
             && projet_jouent(&P) == JOUENT_TOUT && seq_scene_impulsions() <= 2,
             "à la mesure : scène %d, attente %d, joue %02X, %u impulsions", seq_scene_jouee(),
             seq_scene_en_attente(), projet_jouent(&P), seq_scene_impulsions());
    VERIFIER(c.notes[PISTE_MELODIE] == 1, "la mélodie entre sur le 1 (%d notes)", c.notes[PISTE_MELODIE]);

    titre("set : aux 4 mesures de la scène qui joue, puis à la fin de son cycle");
    jouer_jusqu_a(MESURE_I * 2 + 10, NULL);       // la 2e mesure du refrain
    seq_scene(3, 4);
    VERIFIER(seq_scene_reste() == MESURE_I * 5 - seq_impulsion(), "le pont part dans %u impulsions (%u attendues)",
             seq_scene_reste(), MESURE_I * 5 - seq_impulsion());
    jouer_jusqu_a(MESURE_I * 5 - 1, NULL);
    VERIFIER(seq_scene_jouee() == 2 && seq_scene_en_attente() == 3, "le pont part avant ses 4 mesures");
    jouer_jusqu_a(MESURE_I * 5 + 1, NULL);
    VERIFIER(seq_scene_jouee() == 3 && projet_jouent(&P) == P.scenes[3].jouent, "le pont n'est pas parti (%d)",
             seq_scene_jouee());
    jouer_jusqu_a(MESURE_I * 7 + 3, NULL);        // la 3e mesure du pont, d'un cycle de 8
    seq_scene(4, P.scenes[3].cycle);
    jouer_jusqu_a(MESURE_I * 13 - 1, NULL);
    VERIFIER(seq_scene_jouee() == 3, "le refrain part avant la fin du cycle du pont");
    jouer_jusqu_a(MESURE_I * 13 + 1, NULL);
    VERIFIER(seq_scene_jouee() == 4, "le refrain ne part pas à la fin du cycle (%d)", seq_scene_jouee());

    titre("set : redemandée, la scène qui attend s'annule ; une autre la remplace");
    seq_scene(5, 1);
    seq_scene(5, 1);
    VERIFIER(seq_scene_en_attente() == SCENE_AUCUNE, "l'attente n'est pas annulée (%d)", seq_scene_en_attente());
    seq_scene(5, 1);
    seq_scene(0, 1);
    VERIFIER(seq_scene_en_attente() == 0, "l'intro ne remplace pas la fin (%d)", seq_scene_en_attente());
    seq_scene(0, 1);
    jouer_jusqu_a(MESURE_I * 14 + 1, NULL);
    VERIFIER(seq_scene_jouee() == 4 && projet_jouent(&P) == JOUENT_TOUT, "une scène annulée est partie (%d)",
             seq_scene_jouee());

    titre("set : la fin du set, plus aucune note dès le premier temps");
    seq_scene(SCENE_FIN, 1);
    jouer_jusqu_a(MESURE_I * 15 - 1, NULL);
    VERIFIER(!seq_fini(), "le set finit avant la mesure");
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I * 17, &c);
    int toutes = 0;
    for (int k = 0; k < 16; k++)
        toutes += c.notes[k];
    VERIFIER(seq_fini() && toutes == 0, "après la fin : fini %d, %d notes", seq_fini(), toutes);
    seq_arret();
    VERIFIER(!seq_fini() && seq_scene_jouee() == 4, "arrêté : fini %d, scène %d", seq_fini(), seq_scene_jouee());

    titre("set : l'arrêt oublie la scène qui attend ; la lecture repart avec la scène choisie");
    seq_lecture();
    seq_scene(1, 1);
    seq_arret();
    VERIFIER(seq_scene_en_attente() == SCENE_AUCUNE && seq_scene_jouee() == 4 && projet_jouent(&P) == JOUENT_TOUT,
             "à l'arrêt : attente %d, scène %d", seq_scene_en_attente(), seq_scene_jouee());

    titre("set : le solo, même coupée, et rien d'autre ; un fût seul");
    set_preparer();
    P.pistes[PISTE_BASSE].muet = 1;
    seq_solo(PISTE_BASSE);
    seq_lecture();
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I, &c);
    // Les notes de la démo, mesure par mesure (sa batterie en a quatre).
    int basse = pas_allumes(P.pistes[PISTE_BASSE].pas, 0, NB_PAS);
    const batterie_t *bd = &P.batterie;
    VERIFIER(basse > 0 && c.notes[PISTE_BASSE] == basse
             && c.notes[PISTE_ACCORDS] + c.notes[PISTE_ARPEGE] + c.notes[PISTE_MELODIE] + c.notes[9] == 0,
             "solo de la basse : %d notes sur %d, et %d %d %d %d", c.notes[PISTE_BASSE], basse,
             c.notes[PISTE_ACCORDS], c.notes[PISTE_ARPEGE], c.notes[PISTE_MELODIE], c.notes[9]);
    seq_solo(COUPURE_FUT + FUT_KICK);
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I * 2, &c);
    int kicks = pas_allumes(bd->pas[FUT_KICK], NB_PAS, 2 * NB_PAS);
    VERIFIER(kicks > 0 && c.notes_fut[FUT_KICK] == kicks && c.notes[9] == kicks && c.notes[PISTE_BASSE] == 0,
             "solo du kick : %d kicks sur %d, %d notes de batterie, %d de basse", c.notes_fut[FUT_KICK], kicks,
             c.notes[9], c.notes[PISTE_BASSE]);
    seq_solo(-1);
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I * 3, &c);
    int caisses = pas_allumes(bd->pas[FUT_CAISSE], 2 * NB_PAS, 3 * NB_PAS);
    VERIFIER(c.notes[PISTE_BASSE] == 0 && c.notes[PISTE_ACCORDS] > 0 && caisses > 0
             && c.notes_fut[FUT_CAISSE] == caisses, "sans solo : basse %d (coupée), accords %d, caisse %d sur %d",
             c.notes[PISTE_BASSE], c.notes[PISTE_ACCORDS], c.notes_fut[FUT_CAISSE], caisses);

    titre("set : le roulement, la caisse à chaque double croche et de plus en plus fort, même coupée");
    P.batterie.muets = 1 << FUT_CAISSE;
    seq_roulement(true);
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I * 4, &c);
    bool monte = c.nb_caisse == NB_PAS;
    for (int i = 1; i < c.nb_caisse; i++)
        monte &= c.vel_caisse[i] >= c.vel_caisse[i - 1];
    kicks = pas_allumes(bd->pas[FUT_KICK], 3 * NB_PAS, 4 * NB_PAS);
    VERIFIER(monte && c.vel_caisse[0] < 60 && c.vel_caisse[NB_PAS - 1] == 127 && c.notes_fut[FUT_KICK] == kicks,
             "roulement : %d caisses de %d à %d, %d kicks sur %d", c.nb_caisse, c.vel_caisse[0],
             c.vel_caisse[c.nb_caisse > 0 ? c.nb_caisse - 1 : 0], c.notes_fut[FUT_KICK], kicks);
    seq_roulement(false);
    memset(&c, 0, sizeof(c));
    jouer_jusqu_a(MESURE_I * 5, &c);
    VERIFIER(c.notes_fut[FUT_CAISSE] == 0, "lâché, le roulement continue (%d)", c.notes_fut[FUT_CAISSE]);
    seq_arret();

    titre("set : avec l'avance du MIDI, l'écran change de scène quand on l'entend");
    set_preparer();
    seq_midi_ouvert(true);
    seq_scene(1, 1);
    seq_lecture();
    jouer_jusqu_a(MESURE_I / 2, NULL);
    seq_scene(2, 1);
    int16_t tampon[BLOC * 2];
    int decide = -1, entendu = -1;
    for (int b = 0; b < 5000 && entendu < 0; b++)
    {
        moteur_rendre(tampon, BLOC);
        compter_canaux(&c);
        if (decide < 0 && projet_jouent(&P) == JOUENT_TOUT)
            decide = b;
        if (entendu < 0 && seq_scene_jouee() == 2)
            entendu = b;
    }
    VERIFIER(decide >= 0 && entendu - decide >= 62 && entendu - decide <= 66,
             "décidée au bloc %d, entendue au bloc %d (64 plus tard attendus)", decide, entendu);
    VERIFIER(seq_scene_en_attente() == SCENE_AUCUNE, "entendue, elle attend encore");
    seq_arret();
    seq_midi_ouvert(false);

    titre("set : le volume et l'envoi de toute la batterie, pris à la frappe");
    {
        int16_t bloc[BLOC * 2];
        double pic[3] = { 0 }, queue[3] = { 0 };
        static const int VOL[3] = { 100, 50, 100 }, ENV[3] = { 100, 100, 0 };
        for (int r = 0; r < 3; r++)
        {
            synthe_init();
            batterie_t b;
            batterie_vide(&b);
            synthe_batterie(FUT_CAISSE, 0, b.son[FUT_CAISSE]);
            synthe_batterie_echo(FUT_CAISSE, 127);
            synthe_echo(FREQ_ECH / 8, 60, 127);
            synthe_batterie_kit(VOL[r], ENV[r]);
            synthe_frappe(FUT_CAISSE, 127, 0);
            for (int i = 0; i < FREQ_ECH; i += BLOC)
            {
                synthe_bloc(bloc);
                for (int k = 0; k < BLOC; k++)
                {
                    double v = fabs((double)bloc[2 * k]);
                    if (i < FREQ_ECH / 10)
                        pic[r] = v > pic[r] ? v : pic[r];
                    else if (i > FREQ_ECH / 2)
                        queue[r] += v;
                }
            }
        }
        VERIFIER(fabs(pic[1] / pic[0] - 0.25) < 0.03, "à 50, la caisse à %.3f de son niveau (0,25 attendu)",
                 pic[1] / pic[0]);
        VERIFIER(queue[0] > 0 && queue[2] == 0, "l'écho de la batterie : %.0f, et %.0f sans envoi", queue[0],
                 queue[2]);
    }
}

#define DETACHER_ICI(p, s) projet_detacher_a(p, s, seq_scene_depart())

// Les progressions : ce que joue le séquenceur, contre la règle écrite ici une seconde fois.

// L'accord de l'impulsion t dans la progression g d'une scène partie à l'impulsion « depart » : A se compte depuis le début
// du morceau, les autres depuis leur scène.
static const accord_t *accord_de_la_regle(const projet_t *p, int g, uint32_t depart, uint32_t t)
{
    const accord_t *a = g ? p->progressions[g - 1] : p->accords;
    const int nb = g ? p->nb_progressions[g - 1] : p->nb_accords;
    uint32_t pos = g ? t - depart : t, tour = 0;
    for (int i = 0; i < nb; i++)
        tour += a[i].duree * 24u;
    pos %= tour;
    while (pos >= a->duree * 24u)
        pos -= a++->duree * 24u;
    return a;
}

// Les scènes parties, et quand.
typedef struct
{
    int scene[512];
    uint32_t depart[512];
    int n;
} parties_t;

static int partie_a(const parties_t *d, uint32_t t)
{
    int k = d->n - 1;
    while (k > 0 && d->depart[k] > t)
        k--;
    return k;
}

// Le morceau des essais : les accords à chaque pas, en MIDI seulement, l'horloge envoyée (elle date les notes en impulsions).
static void progressions_preparer(const uint8_t ordre[NB_SCENES])
{
    projet_vide(&P);
    huit_progressions(&P, ordre);
    P.tempo = 240;
    P.envoi_horloge = 1;
    for (int t = 0; t < NB_PISTES; t++)
    {
        P.pistes[t].sortie = SORTIE_MIDI;
        P.pistes[t].canal = (uint8_t)t;
    }
    for (int i = 0; i < PAS_MAX; i++)
        P.pistes[PISTE_ACCORDS].pas[i].on = 1;
    VERIFIER(projet_valider(&P), "le morceau des essais est illisible");
    seq_init(&P);
}

// Ce que le séquenceur a envoyé : chaque note des accords est-elle de l'accord que dit la règle ? « t » : les impulsions
// comptées jusqu'ici.
static void juger_les_accords(const parties_t *d, uint32_t *t, int *notes, int *fautes)
{
    uint8_t b[512];
    int n;
    while ((n = seq_midi_a_envoyer(b, sizeof(b))) > 0)
        for (int i = 0; i < n;)
        {
            if (b[i] >= 0xF8)
            {
                *t += b[i++] == 0xF8;
                continue;
            }
            if ((b[i] & 0xF0) == 0x90 && b[i + 2] && (b[i] & 15) == PISTE_ACCORDS)
            {
                const uint32_t ici = *t - 1;        // l'impulsion 0 est la première envoyée
                const int k = partie_a(d, ici);
                const int g = P.scenes[d->scene[k]].progression;
                uint8_t attendues[NOTES_ACCORD_MAX];
                const int nb = accord_notes(accord_de_la_regle(&P, g, d->depart[k], ici), attendues);
                bool la = false;
                for (int j = 0; j < nb; j++)
                    la |= attendues[j] == b[i + 1];
                (*notes)++;
                if (!la && (*fautes)++ < 4)
                    printf("  impulsion %u, scène %d (%c) partie à %u : la note %d au lieu de %d\n", ici, d->scene[k] + 1, 'A' + g,
                           d->depart[k], b[i + 1], attendues[0]);
            }
            i += 3;
        }
}

// Une lecture, des scènes lancées au hasard ; « avance » : une session MIDI ouverte, tout se décide 62 ms avant.
static void progressions_jouer(bool avance, int tours, uint32_t graine)
{
    static parties_t d;
    int16_t tampon[BLOC * 2];
    uint32_t h = graine, t = 0;
    int notes = 0, fautes = 0, ecran = 0, lancees = 0, en_avance_sur = 0;
    seq_midi_ouvert(avance);
    seq_scene(0, 1);
    seq_lecture();
    d.n = 1;
    d.scene[0] = 0;
    d.depart[0] = 0;
    for (int b = 0; b < tours; b++)
    {
        h = h * 1664525u + 1013904223u;
        if (d.n < 500 && h >> 24 < 3 && seq_scene_en_attente() == SCENE_AUCUNE)
        {
            const int s = (int)(h >> 8 & 7), m = h >> 12 & 1 ? 1 : 4;
            seq_scene(s, m);
            d.scene[d.n] = s;
            d.depart[d.n++] = seq_impulsion() + seq_scene_reste();
            VERIFIER(d.depart[d.n - 1] % MESURE_I == 0 && d.depart[d.n - 1] >= seq_impulsion(), "elle partirait à %u",
                     d.depart[d.n - 1]);
            lancees++;
        }
        moteur_rendre(tampon, BLOC);
        juger_les_accords(&d, &t, &notes, &fautes);
        en_avance_sur += t > seq_impulsion() + 2;
        // L'écran dit l'accord de la dernière impulsion entendue.
        if (seq_impulsion())
        {
            const uint32_t v = seq_impulsion() - 1;
            const int k = partie_a(&d, v), g = P.scenes[d.scene[k]].progression;
            const accord_t *a = accord_de_la_regle(&P, g, d.depart[k], v);
            ecran += memcmp(seq_accord_entendu(), a, sizeof(*a)) != 0 || seq_progression() != g || seq_scene_jouee() != d.scene[k]
                     || seq_progression_impulsions() != (g ? v + 1 - d.depart[k] : v + 1);
        }
    }
    VERIFIER(notes > tours / 30 && fautes == 0, "%d notes sur %d ne sont pas de l'accord de leur temps", fautes, notes);
    VERIFIER(ecran == 0, "l'écran montre %d fois un autre accord que celui qu'on entend", ecran);
    VERIFIER(lancees > 20 && (en_avance_sur > tours / 2) == avance, "%d scènes lancées, décidées en avance %d fois sur %d", lancees,
             en_avance_sur, tours);
    seq_arret();
    compter_midi(&(compte_t){ 0 });
    seq_midi_ouvert(false);
}

// Joue jusqu'à l'impulsion « a », chaque note jugée d'après une seule scène partie à « depart », dans la progression de q.
static void jouer_et_juger(const projet_t *q, int scene, uint32_t depart, uint32_t a, const char *quoi)
{
    static parties_t d;
    static projet_t la;
    int16_t tampon[BLOC * 2];
    uint32_t t = seq_impulsion();
    int notes = 0, fautes = 0;
    d.n = 1;
    d.scene[0] = scene;
    d.depart[0] = depart;
    for (int i = 0; i < 30000 && seq_impulsion() < a; i++)
    {
        if (P.horloge && i % 11 == 0)
            seq_midi_recu((const uint8_t[1]){ 0xF8 }, 1);
        moteur_rendre(tampon, BLOC);
        la = P;
        P = *q;
        P.envoi_horloge = 0;
        // (l'horloge suivie ne se renvoie pas : chaque note est de l'impulsion qui vient de jouer)
        uint8_t b[512];
        int n;
        while ((n = seq_midi_a_envoyer(b, sizeof(b))) > 0)
            for (int k = 0; k < n; k += b[k] >= 0xF8 ? 1 : 3)
                if ((b[k] & 0xF0) == 0x90 && b[k + 2] && (b[k] & 15) == PISTE_ACCORDS)
                {
                    const int g = P.scenes[scene].progression;
                    uint8_t attendues[NOTES_ACCORD_MAX];
                    accord_notes(accord_de_la_regle(&P, g, depart, seq_impulsion() - 1), attendues);
                    bool bonne = false;
                    for (int j = 0; j < 3; j++)
                        bonne |= attendues[j] == b[k + 1];
                    notes++;
                    fautes += !bonne;
                }
        P = la;
    }
    (void)t;
    VERIFIER(notes > 10 && fautes == 0, "%s : %d notes sur %d ne sont pas celles attendues", quoi, fautes, notes);
}

static void essai_progressions_reprendre(void)
{
    static projet_t q, garde;
    int16_t tampon[BLOC * 2];
    titre("progressions : un morceau rouvert repart de la scène où il était, avec ses accords");
    progressions_preparer(DANS_L_ORDRE);
    seq_scene(2, 1);
    garde = P;
    VERIFIER(projet_relire(&garde, projet_a_ecrire(&garde), &q), "illisible");
    seq_scene(5, 1);                // (un autre, à côté)
    P = q;
    seq_init(&P);
    VERIFIER(seq_progression() == 2 && seq_scene_jouee() == 2, "rouvert : la scène %d, %c", seq_scene_jouee() + 1, 'A' + seq_progression());
    seq_lecture();
    jouer_jusqu_a(1, NULL);
    q = P;
    jouer_et_juger(&q, 2, 0, 400, "rouvert");
    // En lecture, la scène qui part est celle qu'on garde, comme ses coupures.
    seq_scene(4, 1);
    jouer_jusqu_a(MESURE_I * 5 + 10, NULL);
    garde = P;
    seq_arret();
    VERIFIER(projet_relire(&garde, projet_a_ecrire(&garde), &q), "illisible");
    P = q;
    seq_init(&P);
    VERIFIER(seq_progression() == 4, "gardé en jouant : %c", 'A' + seq_progression());
    q.scenes[4].progression = 200;
    q.nb_scenes = 4;
    VERIFIER(projet_relire(&q, sizeof(q), &P), "illisible");
    seq_init(&P);
    VERIFIER(seq_scene_jouee() == 0, "une scène qui n'est plus là : la %d", seq_scene_jouee() + 1);

    titre("progressions : l'horloge du Mac, arrêtée puis reprise à sa position ; la scène n'a pas bougé");
    for (int sens = 0; sens < 3; sens++)
    {
        progressions_preparer(DANS_L_ORDRE);
        P.horloge = 1;
        seq_appliquer();
        seq_midi_recu((const uint8_t[1]){ 0xFA }, 1);
        #define JUSQU_A(t) for (int i = 0; i < 60000 && seq_impulsion() < (t); i++) \
            { if (i % 11 == 0) seq_midi_recu((const uint8_t[1]){ 0xF8 }, 1); moteur_rendre(tampon, BLOC); }
        #define POSITION(t) seq_midi_recu((const uint8_t[3]){ 0xF2, (uint8_t)((t) / TICKS_PAS & 127), (uint8_t)((t) / TICKS_PAS >> 7) }, 3)
        JUSQU_A(MESURE_I * 9 + 20);
        seq_scene(3, 1);
        JUSQU_A(MESURE_I * 11 + 48);
        VERIFIER(seq_scene_jouee() == 3 && seq_accord() == 0, "D, partie à la mesure 11 : la scène %d, l'accord %d", seq_scene_jouee() + 1,
                 seq_accord() + 1);
        JUSQU_A(MESURE_I * 13 + 30);
        VERIFIER(seq_accord() == 1, "à la neuvième noire de D : l'accord %d", seq_accord() + 1);
        seq_midi_recu((const uint8_t[1]){ 0xFC }, 1);
        moteur_rendre(tampon, BLOC);
        while (seq_midi_a_envoyer((uint8_t[512]){ 0 }, 512) > 0) {}
        q = P;
        if (sens == 0)
        {   // où l'on était
            POSITION(MESURE_I * 13 + 36);
            VERIFIER(seq_accord() == 1, "à l'arrêt, à la même place : l'accord %d", seq_accord() + 1);
            seq_midi_recu((const uint8_t[1]){ 0xFB }, 1);
            jouer_et_juger(&q, 3, MESURE_I * 10, MESURE_I * 16, "reprise où elle était");
        }
        else if (sens == 1)
        {   // avant le début de la scène : elle commence là
            POSITION(MESURE_I * 4 + 12);
            seq_midi_recu((const uint8_t[1]){ 0xFB }, 1);
            jouer_et_juger(&q, 3, MESURE_I * 4, MESURE_I * 9, "reprise avant son début");
        }
        else
        {   // une autre, choisie à l'arrêt, puis la position
            seq_scene(6, 1);
            POSITION(MESURE_I * 20 + 6);
            q = P;
            seq_midi_recu((const uint8_t[1]){ 0xFB }, 1);
            jouer_et_juger(&q, 6, MESURE_I * 20, MESURE_I * 24, "choisie à l'arrêt");
        }
        seq_midi_recu((const uint8_t[1]){ 0xFC }, 1);
        moteur_rendre(tampon, BLOC);
    }

    titre("progressions : revenu avant le début d'une scène en A, qui prend alors ses accords ; ils avancent");
    {
        static const uint8_t TOUT_A[NB_SCENES] = { 0 };
        progressions_preparer(TOUT_A);
        P.horloge = 1;
        seq_appliquer();
        seq_midi_recu((const uint8_t[1]){ 0xFA }, 1);
        JUSQU_A(MESURE_I * 9 + 20);
        seq_scene(3, 1);
        JUSQU_A(MESURE_I * 11);
        seq_midi_recu((const uint8_t[1]){ 0xFC }, 1);
        POSITION(MESURE_I * 2);
        P.scenes[3].progression = 4;            // E : cinq accords de un et deux temps
        seq_midi_recu((const uint8_t[1]){ 0xFB }, 1);
        moteur_rendre(tampon, BLOC);
        while (seq_midi_a_envoyer((uint8_t[512]){ 0 }, 512) > 0) {}
        q = P;
        jouer_et_juger(&q, 3, MESURE_I * 2, MESURE_I * 5, "ses accords avancent");
        seq_midi_recu((const uint8_t[1]){ 0xFC }, 1);
        moteur_rendre(tampon, BLOC);
    }

    titre("progressions : une scène qui prend ses accords en jouant ; rien ne change à l'oreille");
    for (int cas = 0; cas < 40; cas++)
    {
        static const uint8_t TOUT_A[NB_SCENES] = { 0 };
        progressions_preparer(TOUT_A);
        P.nb_accords = (uint8_t)(1 + cas % 7);
        for (int i = 0; i < P.nb_accords; i++)
            P.accords[i] = accord_unique(20 + i, 1 + (cas * 5 + i * 3) % 7);
        seq_lecture();
        seq_scene(2, 1);
        jouer_jusqu_a(MESURE_I * (uint32_t)(1 + cas % 5) - 20, NULL);
        seq_scene(4, 1);
        jouer_jusqu_a(MESURE_I * (uint32_t)(1 + cas % 5) + 10 + (uint32_t)(cas * 7), NULL);
        q = P;
        const accord_t entendu = *seq_accord_entendu();
        VERIFIER(seq_scene_jouee() == 4 && DETACHER_ICI(&P, 4), "cas %d : pas détachée", cas);
        VERIFIER(seq_accord_entendu()->fond == entendu.fond && seq_accord_entendu()->qualite == entendu.qualite,
                 "cas %d : l'écran montre l'accord %d, %d de B au lieu de %d", cas, seq_accord() + 1, seq_accord_entendu()->fond, entendu.fond);
        VERIFIER(projet_progression(&P, 4) == 1 && projet_tour(&P, 1) == projet_tour(&P, 0), "cas %d : %c, un tour de %d temps au lieu de %d",
                 cas, 'A' + projet_progression(&P, 4), projet_tour(&P, 1), projet_tour(&P, 0));
        char quoi[48];
        snprintf(quoi, sizeof(quoi), "détachée en jouant, cas %d", cas);
        jouer_et_juger(&q, 4, 0, seq_impulsion() + MESURE_I * 8, quoi);
        seq_arret();
        while (seq_midi_a_envoyer((uint8_t[512]){ 0 }, 512) > 0) {}
    }
}

static void essai_progressions_regle(void)
{
    synthe_init();
    titre("progressions : huit scènes lancées au hasard, chaque temps porte l'accord que dit la règle");
    static const uint8_t MELEES[NB_SCENES] = { 2, 0, 5, 5, 0, 7, 1, 3 };
    progressions_preparer(DANS_L_ORDRE);
    progressions_jouer(false, 60000, 1);
    progressions_preparer(MELEES);
    progressions_jouer(false, 60000, 2);

    titre("progressions : décidées 62 ms avant le son, jamais l'accord de la scène d'avant");
    progressions_preparer(DANS_L_ORDRE);
    progressions_jouer(true, 60000, 3);
    progressions_preparer(MELEES);
    progressions_jouer(true, 60000, 4);

    titre("progressions : à l'arrêt, celle d'où l'on repartira ; une scène rejouée reprend la sienne au début");
    progressions_preparer(DANS_L_ORDRE);
    seq_scene(3, 1);
    VERIFIER(seq_progression() == 3 && !memcmp(seq_accord_entendu(), &P.progressions[2][0], sizeof(accord_t)), "à l'arrêt : %c",
             'A' + seq_progression());
    seq_lecture();
    jouer_jusqu_a(MESURE_I * 2 + 30, NULL);
    VERIFIER(seq_accord() == 1, "D, à la neuvième noire : l'accord %d", seq_accord() + 1);
    seq_scene(3, 1);                // elle-même
    jouer_jusqu_a(MESURE_I * 3 + 30, NULL);
    VERIFIER(seq_scene_jouee() == 3 && seq_accord() == 0 && seq_progression_impulsions() == seq_impulsion() - MESURE_I * 3,
             "rejouée : l'accord %d, %u impulsions", seq_accord() + 1, seq_progression_impulsions());
    seq_scene(0, 1);
    jouer_jusqu_a(MESURE_I * 4 + 30, NULL);
    // A dure 10 temps (4 + 4 + 2) : au 17e temps du morceau, son deuxième accord.
    VERIFIER(seq_progression() == 0 && seq_accord() == 1 && seq_progression_impulsions() == seq_impulsion(),
             "A, prise où elle en est : l'accord %d", seq_accord() + 1);
    P.scenes[0].progression = 4;    // elle en change pendant qu'elle joue : depuis son début à elle
    jouer_jusqu_a(MESURE_I * 4 + 60, NULL);
    VERIFIER(seq_progression() == 4 && seq_accord() == 2, "E donnée en jouant : %c, l'accord %d", 'A' + seq_progression(),
             seq_accord() + 1);
    *projet_nb_accords(&P, 4) = 1;  // moins d'accords que le rang de celui qui jouait
    VERIFIER(seq_accord() == 0, "l'accord %d d'une progression d'un accord", seq_accord() + 1);
    seq_arret();
    P.scenes[0].progression = 2;
    VERIFIER(seq_progression() == 2 && !memcmp(seq_accord_entendu(), &P.progressions[1][0], sizeof(accord_t)),
             "changée à l'arrêt : %c", 'A' + seq_progression());
    compter_midi(&(compte_t){ 0 });
}

// Ensemble : jouer à plusieurs DS

static void ens_preparer(int role)
{
    // Le bloc entamé se finit : chaque DS part d'un bloc entier.
    static int16_t reste[BLOC * 2];
    if (moteur_trames_sorties() % BLOC)
        moteur_rendre(reste, BLOC - (int)(moteur_trames_sorties() % BLOC));
    seq_ensemble(ENS_SEUL);
    synthe_init();
    projet_defaut(&P);
    P.envoi_horloge = 1;
    seq_init(&P);
    seq_midi_ouvert(false);
    seq_ensemble(role);
}

// Ce que fait le chef, au bloc donné.
enum { EV_DEPART = 1, EV_TEMPO, EV_ARRET, EV_ACCORD };
typedef struct
{
    int bloc, quoi, valeur;
} ens_ev_t;

#define ENS_BLOCS 9000      // ≈ 8,8 s
#define ENS_MAX 20000

typedef struct
{
    uint32_t emis;          // trames depuis l'origine du chef
    seq_repere_t r;         // sa trame aussi
} ens_rep_t;

static ens_rep_t ens_reps[ENS_BLOCS];
static uint32_t ens_arrivees[ENS_BLOCS];
static int ens_nb_reps;
static int64_t ens_f8[2][ENS_MAX];      // les impulsions d'horloge du chef (0) et du membre (1)
static midi_horodate_t ens_msg[2][ENS_MAX];     // leurs autres messages
static int ens_nb_f8[2], ens_nb_msg[2];

static void ens_capter(int qui, uint32_t origine)
{
    midi_horodate_t e;
    while (seq_midi_horodate(&e))
    {
        e.trame -= origine;
        if (e.m[0] == 0xF8 && ens_nb_f8[qui] < ENS_MAX)
            ens_f8[qui][ens_nb_f8[qui]++] = e.trame;
        else if (e.m[0] != 0xF8 && e.m[0] != 0xFA && e.m[0] != 0xFC && ens_nb_msg[qui] < ENS_MAX)
            ens_msg[qui][ens_nb_msg[qui]++] = e;
    }
}

static void ens_evenement(const ens_ev_t *ev)
{
    switch (ev->quoi)
    {
        case EV_DEPART: seq_lecture(); break;
        case EV_ARRET: seq_arret(); break;
        case EV_TEMPO:
            P.tempo = (uint16_t)ev->valeur;
            seq_appliquer();
            break;
        case EV_ACCORD:
            P.accords[0].fond = (uint8_t)ev->valeur;
            P.accords[0].qualite = 1;
            P.tonique = (uint8_t)ev->valeur;
            break;
        default: break;
    }
}

// Une horloge en tops d'après les trames (le chef de ens_chef_jouer n'en lit
// pas l'heure).
static uint64_t ens_tops_simples(uint32_t trame)
{
    return (uint64_t)trame * TOPS_PAR_TRAME;
}

static bool ens_trame_simple(uint64_t tops, uint32_t *trame)
{
    *trame = (uint32_t)(tops / TOPS_PAR_TRAME);
    return true;
}

// Le chef joue son scénario ; ses repères sont gardés quand il les
// enverrait (ens_a_envoyer : toutes les 20 ms, aussitôt à un départ, un
// arrêt, un tempo changé, et plus vite après un départ ou un arrêt).
static void ens_chef_jouer(const ens_ev_t *ev, int nev)
{
    static int16_t son[BLOC * 2];
    static ens_t chef;
    static uint8_t trame[ENS_TAILLE_CHEF];
    const ens_horloge_t h = { ens_tops_simples, ens_trame_simple };
    ens_preparer(ENS_CHEF);
    ens_init(&chef, &P, &h, "Chef", 1);
    ens_mener(&chef, false);
    ens_nb_reps = ens_nb_f8[0] = ens_nb_msg[0] = 0;
    uint32_t o = moteur_trames_sorties();
    int k = 0;
    for (int b = 0; b < ENS_BLOCS; b++)
    {
        for (; k < nev && ev[k].bloc == b; k++)
            ens_evenement(&ev[k]);
        moteur_rendre(son, BLOC);
        ens_capter(0, o);
        uint64_t t = ens_tops_simples((uint32_t)(b + 1) * BLOC);
        if (ens_a_envoyer(&chef, t))
        {
            seq_repere_t r;
            seq_repere(&r);
            ens_trame_chef(&chef, t, trame);
            r.trame -= o;
            r.trame_change -= o;
            ens_reps[ens_nb_reps].emis = (uint32_t)(b + 1) * BLOC;
            ens_reps[ens_nb_reps++].r = r;
        }
    }
}

// Un membre suit ces repères. Ses trames sont celles du chef plus
// « decalage » (elles s'entendent au même moment). Chaque repère lui arrive
// « retard » trames après son envoi, plus un hasard jusqu'à « alea », dans
// l'ordre ; « perte » sur 100 se perdent ; ceux envoyés avant « des » ne lui
// arrivent pas (il rejoint plus tard).
static void ens_membre_jouer(uint32_t retard, uint32_t alea, int perte, uint32_t des, int32_t decalage)
{
    static int16_t son[BLOC * 2];
    ens_preparer(ENS_MEMBRE);
    ens_nb_f8[1] = ens_nb_msg[1] = 0;
    uint32_t o = moteur_trames_sorties();
    for (int k = 0; k < ens_nb_reps; k++)
    {
        int64_t a = (int64_t)ens_reps[k].emis + decalage + retard + (alea ? au_hasard(alea) : 0);
        if (a < 0)
            a = 0;
        ens_arrivees[k] = k && (uint32_t)a < ens_arrivees[k - 1] ? ens_arrivees[k - 1] : (uint32_t)a;
    }
    int k = 0;
    for (int b = 0; b < ENS_BLOCS + 100; b++)
    {
        uint32_t maintenant = (uint32_t)b * BLOC;
        for (; k < ens_nb_reps && ens_arrivees[k] <= maintenant; k++)
        {
            if (ens_reps[k].emis < des || (perte && (int)au_hasard(100) < perte))
                continue;
            seq_repere_t r = ens_reps[k].r;
            r.trame += o + (uint32_t)decalage;
            r.trame_change += o + (uint32_t)decalage;
            seq_suivre(&r);
        }
        moteur_rendre(son, BLOC);
        ens_capter(1, o);
    }
}

// Les impulsions du chef entre « de » et « a » (en trames) : celles du
// membre, à la place de chacune ? Le plus grand écart (trames) et le nombre
// de chaque côté.
static int64_t ens_comparer(int64_t de, int64_t a, int64_t decalage, int *nc, int *nm)
{
    int64_t pire = 0;
    *nc = *nm = 0;
    int j = 0;
    for (int i = 0; i < ens_nb_f8[0]; i++)
    {
        int64_t c = ens_f8[0][i];
        if (c < de || c >= a)
            continue;
        (*nc)++;
        while (j + 1 < ens_nb_f8[1] && llabs(ens_f8[1][j + 1] - decalage - c) <= llabs(ens_f8[1][j] - decalage - c))
            j++;
        int64_t d = ens_nb_f8[1] ? llabs(ens_f8[1][j] - decalage - c) : INT32_MAX;
        if (d > pire)
            pire = d;
    }
    for (int i = 0; i < ens_nb_f8[1]; i++)
        if (ens_f8[1][i] - decalage >= de && ens_f8[1][i] - decalage < a)
            (*nm)++;
    return pire;
}

static void essai_ensemble_suivre(void)
{
    titre("ensemble : le membre joue chaque impulsion du chef à sa trame (départ, tempo, redépart, arrêt)");
    const ens_ev_t ev[] = {
        { 300, EV_DEPART, 0 },  { 3000, EV_TEMPO, 137 }, { 3700, EV_TEMPO, 138 }, { 5000, EV_DEPART, 0 },
        { 6000, EV_TEMPO, 90 }, { 8000, EV_ARRET, 0 },
    };
    ens_chef_jouer(ev, (int)(sizeof(ev) / sizeof(ev[0])));
    VERIFIER(seq_avance() == 64 * BLOC, "le chef décide %u trames en avance", seq_avance());
    VERIFIER(ens_nb_f8[0] > 300, "le chef a joué %d impulsions", ens_nb_f8[0]);

    // Arrivés de 1 à 16 ms après leur envoi, un sur dix perdu, ses trames
    // décalées de 12 345.
    ens_membre_jouer(TRAMES_MS(1), TRAMES_MS(15), 10, 0, 12345);
    VERIFIER(!seq_joue(), "le membre joue encore après l'arrêt du chef");
    // Au redépart et à l'arrêt, le chef se tait aussitôt : les impulsions
    // qu'il avait décidées d'avance (62 ms) ne sonnent pas, ni chez lui ni
    // chez le membre (seulement en MIDI, chez le chef).
    int nc, nm, nc2, nm2;
    int64_t pire = ens_comparer(0, 5000 * BLOC, 12345, &nc, &nm);
    int64_t pire2 = ens_comparer(5000 * BLOC + 64 * BLOC + BLOC, 8000 * BLOC, 12345, &nc2, &nm2);
    VERIFIER(nc == nm && nc2 == nm2 && nc + nc2 > 300 && pire <= 1 && pire2 <= 1,
             "%d puis %d impulsions du chef, %d puis %d du membre, au pire à %lld puis %lld trames", nc, nc2, nm, nm2,
             (long long)pire, (long long)pire2);
    int apres = 0;
    for (int i = 0; i < ens_nb_f8[1]; i++)
        apres += ens_f8[1][i] - 12345 > 8000 * BLOC + TRAMES_MS(17) || (ens_f8[1][i] - 12345 > 5000 * BLOC + TRAMES_MS(17)
                                                                       && ens_f8[1][i] - 12345 < 5000 * BLOC + 64 * BLOC);
    VERIFIER(apres == 0, "%d impulsions du membre après l'arrêt ou le redépart du chef", apres);
    // Les mêmes notes, aux mêmes trames, jusqu'au redépart.
    int pareils = 0, compares = 0, nb_membre = 0;
    for (int i = 0; i < ens_nb_msg[1]; i++)
        nb_membre += (int64_t)ens_msg[1][i].trame - 12345 < 5000 * BLOC;
    for (int i = 0; i < ens_nb_msg[0] && i < ens_nb_msg[1] && ens_msg[0][i].trame < 5000 * BLOC; i++)
    {
        const midi_horodate_t *a = &ens_msg[0][i], *b = &ens_msg[1][i];
        compares++;
        pareils += a->n == b->n && memcmp(a->m, b->m, a->n) == 0 && llabs((int64_t)b->trame - 12345 - a->trame) <= 1;
    }
    VERIFIER(compares > 200 && nb_membre == compares && pareils == compares,
             "%d messages du chef, %d du membre, %d pareils", compares, nb_membre, pareils);
    VERIFIER(P.tempo == 90, "le membre finit à %d BPM (le chef : 90)", P.tempo);

    titre("ensemble : un membre qui rejoint en pleine lecture se cale à la première impulsion");
    ens_membre_jouer(TRAMES_MS(2), TRAMES_MS(10), 0, (uint32_t)TRAMES_MS(2000), -777);
    pire = ens_comparer(TRAMES_MS(2100), 5000 * BLOC, -777, &nc, &nm);
    pire2 = ens_comparer(5000 * BLOC + 64 * BLOC + BLOC, 8000 * BLOC, -777, &nc2, &nm2);
    VERIFIER(nc == nm && nc2 == nm2 && nc + nc2 > 200 && pire <= 1 && pire2 <= 1,
             "%d puis %d impulsions du chef, %d puis %d du membre, au pire à %lld puis %lld trames", nc, nc2, nm, nm2,
             (long long)pire, (long long)pire2);
    int avant = 0;
    for (int i = 0; i < ens_nb_f8[1]; i++)
        avant += ens_f8[1][i] + 777 < TRAMES_MS(2000);
    VERIFIER(avant == 0, "%d impulsions avant d'avoir rejoint", avant);

    titre("ensemble : seul, le membre garde la lecture au tempo du chef ; le chef sans membre aussi");
    ens_preparer(ENS_MEMBRE);
    seq_midi_ouvert(true);      // par la box, une session avec le Mac : pas d'avance pour autant
    VERIFIER(seq_avance() == 0, "un membre décide %u trames en avance", seq_avance());
    seq_midi_ouvert(false);
    seq_repere_t r = { .joue = true, .departs = 1, .tempo = 133, .trame = moteur_trames_sorties() + 200 };
    seq_suivre(&r);
    static int16_t son[BLOC * 2];
    for (int b = 0; b < 300; b++)
        moteur_rendre(son, BLOC);
    VERIFIER(seq_joue() && P.tempo == 133, "le membre joue %d, à %d BPM", seq_joue(), P.tempo);
    seq_lecture();
    VERIFIER(seq_impulsion() > 0, "START sur un membre a relancé sa lecture");
    seq_ensemble(ENS_SEUL);
    uint32_t t0 = seq_impulsion();
    for (int b = 0; b < 300; b++)
        moteur_rendre(son, BLOC);
    VERIFIER(seq_joue() && seq_impulsion() > t0 + 10, "seul, il continue : impulsion %u puis %u", t0, seq_impulsion());
    seq_arret();
    seq_ensemble(ENS_CHEF);
    P.horloge = 1;      // l'horloge externe du projet ne compte plus
    seq_lecture();
    for (int b = 0; b < 100; b++)
        moteur_rendre(son, BLOC);
    VERIFIER(seq_joue() && seq_impulsion() > 0, "le chef en horloge externe ne joue pas");
    seq_repere(&r);
    VERIFIER(r.joue && r.departs == 1, "le repère du chef : joue %d, départ %d", r.joue, r.departs);
    seq_arret();
    seq_repere(&r);
    VERIFIER(!r.joue, "le repère d'un chef arrêté joue encore");
    seq_ensemble(ENS_SEUL);
}

// Le protocole

static uint32_t ens_o[2];       // l'origine des trames du chef (0) et du membre (1)
static int64_t ens_b[2];        // l'heure (dans leurs tops) où leur origine s'entend

static uint64_t ens_tops_chef(uint32_t trame)
{
    return (uint64_t)(ens_b[0] + (int64_t)(int32_t)(trame - ens_o[0]) * TOPS_PAR_TRAME);
}

static bool ens_trame_membre_de(uint64_t tops, uint32_t *trame)
{
    int64_t d = (int64_t)tops - ens_b[1];
    if (d < 0)
        return false;
    *trame = ens_o[1] + (uint32_t)(d / TOPS_PAR_TRAME);
    return true;
}

static uint64_t ens_tops_membre(uint32_t trame)
{
    return (uint64_t)(ens_b[1] + (int64_t)(int32_t)(trame - ens_o[1]) * TOPS_PAR_TRAME);
}

static bool ens_trame_chef_de(uint64_t tops, uint32_t *trame)
{
    int64_t d = (int64_t)tops - ens_b[0];
    if (d < 0)
        return false;
    *trame = ens_o[0] + (uint32_t)(d / TOPS_PAR_TRAME);
    return true;
}

static bool nom_utf8_propre(const char *n)
{
    size_t l = strlen(n);
    if (l == 0 || l >= NOM_MAX)
        return false;
    for (size_t i = 0; i < l;)
    {
        unsigned char c = (unsigned char)n[i];
        int k = c < 0x80 ? 1 : ((c & 0xE0) == 0xC0 ? 2 : ((c & 0xF0) == 0xE0 ? 3 : ((c & 0xF8) == 0xF0 ? 4 : 0)));
        if (!k || (k == 1 && c < 0x20) || i + (size_t)k > l)
            return false;
        for (int j = 1; j < k; j++)
            if (((unsigned char)n[i + j] & 0xC0) != 0x80)
                return false;
        i += (size_t)k;
    }
    return true;
}

// Un chef et un membre, chacun huit scènes : le chef lance les siennes (« ordre » : leurs progressions), et ses trames arrivent
// au membre de 1 à « retard » ms après, « perte » sur cent perdues, l'une dépassant l'autre. Le membre joue les accords du chef, à
// leur impulsion, sans avoir ses scènes ; dans son projet, seule A peut devenir celle du chef.
typedef struct
{
    uint64_t arrivee;
    int n;
    uint8_t octets[ENS_TAILLE_CHEF];
} ens_prog_t;

static int plus_tot(const void *a, const void *b)
{
    const uint64_t x = ((const ens_prog_t *)a)->arrivee, y = ((const ens_prog_t *)b)->arrivee;
    return (x > y) - (x < y);
}

static void ens_progressions(const uint8_t ordre[NB_SCENES], int perte, int retard, bool chef_d_avant)
{
    static int16_t son[BLOC * 2];
    static ens_prog_t vol[ENS_BLOCS];
    static parties_t d;
    static ens_t chef, membre;
    static projet_t sien;
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    bool avec_a = false;
    for (int s = 0; s < NB_SCENES; s++)
        avec_a |= !ordre[s];
    int nb = 0;
    uint32_t t = 0, h = 77;
    int notes = 0, fautes = 0;
    ens_preparer(ENS_SEUL);
    progressions_preparer(ordre);
    ens_b[0] = ens_b[1] = 5000000000LL;
    ens_o[0] = moteur_trames_sorties();
    ens_init(&chef, &P, &hc, "Laz", 1);
    ens_mener(&chef, false);
    seq_scene(0, 1);
    d.n = 1;
    d.scene[0] = 0;
    d.depart[0] = 0;
    for (int b = 0; b < ENS_BLOCS; b++)
    {
        if (b == 300)
            seq_lecture();
        h = h * 1664525u + 1013904223u;
        if (b > 300 && d.n < 500 && h >> 24 < 8 && seq_scene_en_attente() == SCENE_AUCUNE)
        {
            d.scene[d.n] = (int)(h >> 8 & 7);
            seq_scene(d.scene[d.n], 1);
            d.depart[d.n++] = seq_impulsion() + seq_scene_reste();
        }
        moteur_rendre(son, BLOC);
        juger_les_accords(&d, &t, &notes, &fautes);
        const uint64_t ici = ens_tops_chef(moteur_trames_sorties());
        if (!ens_a_envoyer(&chef, ici))
            continue;
        vol[nb].n = ens_trame_chef(&chef, ici, vol[nb].octets);
        if (chef_d_avant)
            vol[nb].n -= 5;         // la trame d'avant les progressions s'arrêtait là
        if (b > 2000 && perte && (int)au_hasard(100) < perte)
            continue;
        vol[nb++].arrivee = ici + (1 + au_hasard((uint32_t)retard)) * HORLOGE_BUS / 1000;
    }
    qsort(vol, (size_t)nb, sizeof(vol[0]), plus_tot);
    VERIFIER(notes > 300 && fautes == 0 && d.n > 6, "le chef : %d notes, %d fautes, %d scènes", notes, fautes, d.n);
    sien = P;
    // Le membre : un autre projet, où A est tout autre chose, et ses scènes ont leurs progressions à elles.
    seq_ensemble(ENS_SEUL);
    progressions_preparer(DANS_L_ORDRE);
    for (int i = 0; i < NB_ACCORDS; i++)
        P.accords[i] = accord_unique(83 - i, 3);
    ens_o[1] = moteur_trames_sorties();
    ens_init(&membre, &P, &hm, "Sam", 2);
    ens_rejoindre(&membre, "Laz", false);
    t = 0;
    notes = fautes = 0;
    int j = 0, ecran = 0;
    uint8_t m[512];
    static projet_t son_projet;
    for (int b = 0; b < ENS_BLOCS - 100; b++)       // (la dernière trame du chef ne dit rien d'après elle)
    {
        const uint64_t ici = ens_tops_membre(moteur_trames_sorties());
        for (; j < nb && vol[j].arrivee <= ici; j++)
            ens_recevoir_chef(&membre, vol[j].octets, vol[j].n, vol[j].arrivee);
        moteur_rendre(son, BLOC);
        // Jugé sur le projet du chef.
        son_projet = P;
        P = sien;
        juger_les_accords(&d, &t, &notes, &fautes);
        P = son_projet;
        if (seq_impulsion())
        {
            const uint32_t v = seq_impulsion() - 1;
            const int k = partie_a(&d, v), g = sien.scenes[d.scene[k]].progression;
            ecran += memcmp(seq_accord_entendu(), accord_de_la_regle(&sien, g, d.depart[k], v), sizeof(accord_t)) != 0
                     || seq_progression() != g || seq_progression_impulsions() != (g ? v + 1 - d.depart[k] : v + 1);
        }
    }
    VERIFIER(notes > 300 && fautes == 0 && ecran == 0, "le membre, %d %% de pertes : %d notes, %d fautes, %d à l'écran", perte, notes,
             fautes, ecran);
    // Son morceau : ses progressions à lui restent ; sa progression A aussi, sauf que celle du chef la remplace, comme toujours.
    VERIFIER(P.progressions[2][0].fond == accord_unique(3 + 4 + 5, 1).fond, "ses autres progressions ont changé");
    if (avec_a)
        VERIFIER(!memcmp(P.accords, sien.accords, sizeof(P.accords)) && P.nb_accords == sien.nb_accords,
                 "sa progression A n'est pas celle du chef (%d accords)", P.nb_accords);
    else
        for (int i = 0; i < NB_ACCORDS; i++)
            VERIFIER(P.accords[i].fond == (83 - i) % 12 && P.accords[i].octave == (83 - i) / 12 && P.nb_accords == 3,
                     "son accord %d de A n'est plus le sien", i + 1);
    seq_ensemble(ENS_SEUL);
    while (seq_midi_a_envoyer(m, sizeof(m)) > 0) {}
}

static void essai_ensemble_progressions(void)
{
    titre("ensemble : le membre joue les accords de la scène du chef, à l'impulsion où elle commence");
    graine_r = 0x840;
    static const uint8_t MELEES[NB_SCENES] = { 1, 0, 2, 2, 3, 0, 7, 5 }, TOUT_A[NB_SCENES] = { 0 }, SANS_A[NB_SCENES] = { 3, 1, 2, 6, 3, 1, 7, 5 };
    ens_progressions(MELEES, 0, 15, false);
    ens_progressions(MELEES, 20, 15, false);

    titre("ensemble : une trame en dépasse une autre, les accords d'avant ne reviennent pas ; le morceau du membre garde son A");
    ens_progressions(SANS_A, 0, 45, false);

    titre("ensemble : un chef d'avant les progressions ; ses accords valent depuis le début du morceau");
    ens_progressions(TOUT_A, 0, 15, true);

    titre("ensemble : une vieille trame, arrivée après une neuve, ne change rien ; un chef redémarré, si");
    {
        static ens_t chef, membre;
        static uint8_t vieille[ENS_TAILLE_CHEF], neuve[ENS_TAILLE_CHEF], autre[ENS_TAILLE_CHEF];
        const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
        const uint64_t ms = HORLOGE_BUS / 1000, t = 9000 * ms;
        ens_preparer(ENS_SEUL);
        progressions_preparer(DANS_L_ORDRE);
        ens_init(&chef, &P, &hc, "Laz", 1);
        ens_mener(&chef, true);
        seq_scene(2, 1);
        const int n = ens_trame_chef(&chef, t, vieille);
        seq_scene(5, 1);
        ens_trame_chef(&chef, t + 20 * ms, neuve);
        seq_scene(1, 1);
        ens_trame_chef(&chef, 300 * ms, autre);         // son horloge est repartie de zéro
        ens_init(&membre, &P, &hm, "Sam", 2);
        ens_rejoindre(&membre, "Laz", true);
        ens_recevoir_chef(&membre, neuve, n, 20000 * ms);
        VERIFIER(seq_progression() == 5, "la neuve : %c", 'A' + seq_progression());
        ens_recevoir_chef(&membre, vieille, n, 20004 * ms);
        int nb;
        VERIFIER(seq_progression() == 5 && !memcmp(seq_accords(&nb), projet_accords(&P, 5), sizeof(P.accords)) && nb == 8,
                 "la vieille : %c, %d accords", 'A' + seq_progression(), nb);
        ens_recevoir_chef(&membre, autre, n, 21000 * ms);
        VERIFIER(seq_progression() == 1, "le chef redémarré : %c", 'A' + seq_progression());
        seq_ensemble(ENS_SEUL);
    }

    titre("ensemble : le chef sait si un membre est d'avant les progressions");
    {
        static ens_t chef, membre;
        uint8_t m[ENS_TAILLE_MEMBRE];
        const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
        ens_preparer(ENS_SEUL);
        ens_init(&membre, &P, &hm, "Sam", 2);
        membre.role = ENS_MEMBRE;
        ens_init(&chef, &P, &hc, "Laz", 1);
        ens_mener(&chef, true);
        ens_associes(&chef, 1 << 2 | 1 << 4);
        const int n = ens_trame_membre(&membre, m);
        VERIFIER(n <= ENS_TAILLE_MEMBRE && !ens_sans_progressions(&chef), "personne n'a répondu : « %s »", ens_sans_progressions(&chef));
        ens_recevoir_membre(&chef, 2, m, n, 1000000);
        VERIFIER(!ens_sans_progressions(&chef), "un membre d'aujourd'hui est dit d'avant");
        memcpy(m + 12, "Vieux\0", 6);
        ens_recevoir_membre(&chef, 4, m, n - 1, 1000000);        // sa réponse s'arrêtait là
        VERIFIER(ens_sans_progressions(&chef) && !strcmp(ens_sans_progressions(&chef), "Vieux"), "le membre d'avant : « %s »",
                 ens_sans_progressions(&chef) ? ens_sans_progressions(&chef) : "(aucun)");
        ens_recevoir_membre(&chef, 4, m, n, 1000000);
        VERIFIER(!ens_sans_progressions(&chef), "mis à jour, il est encore dit d'avant");
        ens_quitter(&chef);
    }
}

static bool projet_dans_ses_bornes(const projet_t *p)
{
    bool ok = p->tempo >= 40 && p->tempo <= 240 && p->tonique <= 11 && p->mode < NB_MODES && p->nb_accords >= 1
              && p->nb_accords <= NB_ACCORDS && p->septiemes <= 1;
    for (int i = 0; i < NB_ACCORDS; i++)
    {
        const accord_t *a = &p->accords[i];
        ok = ok && a->fond <= 11 && a->qualite < NB_QUALITES && a->renv <= 3 && a->voicing < NB_VOICINGS
             && a->octave >= 0 && a->octave <= 6 && a->duree >= 1 && a->duree <= 16;
    }
    return ok;
}

static void essai_ensemble_protocole(void)
{
    titre("ensemble : les noms, les demandes de départ et d'arrêt, les membres associés");
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    ens_preparer(ENS_SEUL);
    ens_o[0] = ens_o[1] = moteur_trames_sorties();
    ens_b[0] = 5000000000LL;
    ens_b[1] = 9000000000LL;
    static ens_t chef, membre;
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&membre, &P, &hm, "Élodie la batteuse", 0xBEEF);
    ens_rejoindre(&membre, "Laz", false);
    VERIFIER(seq_role() == ENS_MEMBRE && strcmp(membre.chef, "Laz") == 0, "rôle %d, chef %s", seq_role(), membre.chef);
    ens_mener(&chef, false);
    VERIFIER(seq_role() == ENS_CHEF, "rôle %d", seq_role());
    ens_associes(&chef, 1 << 3 | 1 << 5);
    VERIFIER(ens_nb_membres(&chef) == 2 && strcmp(chef.membres[3].nom, "DS") == 0, "%d membres", ens_nb_membres(&chef));

    uint8_t c[ENS_TAILLE_CHEF], m[ENS_TAILLE_MEMBRE];
    uint64_t t = 7000000000ULL;
    VERIFIER(ens_a_envoyer(&chef, t), "le chef n'envoie pas sa première trame");
    int n = ens_trame_chef(&chef, t, c);
    VERIFIER(n <= ENS_TAILLE_CHEF && n > 150, "une trame du chef de %d octets", n);
    VERIFIER(!ens_a_envoyer(&chef, t + HORLOGE_BUS / 100), "le chef renvoie 10 ms après");
    VERIFIER(ens_a_envoyer(&chef, t + HORLOGE_BUS / 50), "le chef n'envoie pas 20 ms après");
    int nm = ens_trame_membre(&membre, m);
    VERIFIER(nm <= ENS_TAILLE_MEMBRE, "une réponse de %d octets", nm);
    // Sa réponse, 1,2 ms après l'envoi : son nom (coupé à 16 octets, sans
    // couper un caractère), l'aller-retour.
    ens_recevoir_membre(&chef, 3, m, nm, t + HORLOGE_BUS * 12 / 10000);
    const ens_membre_t *mb = &chef.membres[3];
    VERIFIER(strcmp(mb->nom, "Élodie la batte") == 0 && nom_utf8_propre(mb->nom), "le nom reçu : « %s »", mb->nom);
    VERIFIER(mb->id == 0xBEEF && abs((int)ens_us(mb->aller_retour) - 1200) <= 1, "id %04X, aller-retour %u µs", mb->id,
             ens_us(mb->aller_retour));
    ens_init(&membre, &P, &hm, "\x01\x02\xC3", 7);
    VERIFIER(strcmp(membre.nom, "DS") == 0, "un nom illisible devient « %s »", membre.nom);
    ens_init(&membre, &P, &hm, "Élodie", 0xBEEF);
    membre.role = ENS_MEMBRE;

    // Les demandes : la première réponse ne fait rien, puis chaque demande
    // nouvelle lance ou arrête le chef ; la même redite, rien.
    VERIFIER(!seq_joue(), "le chef joue");
    ens_demander(&membre, true);
    n = ens_trame_membre(&membre, m);
    ens_recevoir_membre(&chef, 3, m, n, t + 1000);
    VERIFIER(seq_joue() && chef.demandes == 1, "la demande de départ : joue %d, %u demandes", seq_joue(), chef.demandes);
    ens_recevoir_membre(&chef, 3, m, n, t + 2000);
    seq_arret();
    ens_recevoir_membre(&chef, 3, m, n, t + 3000);
    VERIFIER(!seq_joue() && chef.demandes == 1, "la même demande redite relance le chef");
    ens_demander(&membre, true);
    ens_demander(&membre, false);
    seq_lecture();
    n = ens_trame_membre(&membre, m);
    ens_recevoir_membre(&chef, 3, m, n, t + 4000);
    VERIFIER(!seq_joue() && chef.demandes == 2, "la demande d'arrêt : joue %d", seq_joue());
    // Un autre membre (aid 5) qui demande à sa première réponse : rien.
    ens_recevoir_membre(&chef, 5, m, n, t + 5000);
    VERIFIER(chef.demandes == 2, "la première réponse d'un membre a fait une demande");
    ens_associes(&chef, 1 << 5);
    VERIFIER(ens_nb_membres(&chef) == 1 && !chef.membres[3].present, "le membre parti est encore là");

    titre("ensemble : le membre reçoit l'aller-retour, les accords, la tonalité et le tempo du chef");
    ens_associes(&chef, 1 << 3 | 1 << 5);
    projet_t chef_p = P;    // ce que le chef enverra
    chef_p.tempo = 97;
    chef_p.tonique = 4;
    chef_p.mode = 2;
    chef_p.septiemes = 1;
    chef_p.nb_accords = 3;
    for (int i = 0; i < NB_ACCORDS; i++)
        chef_p.accords[i] = (accord_t){ (uint8_t)(i % 12), (uint8_t)(i % 5), (uint8_t)(i % 3), (uint8_t)(i % 4),
                                        (int8_t)(2 + i % 3), (uint8_t)(1 + i % 8) };
    chef.p = &chef_p;
    t += HORLOGE_BUS;
    uint8_t c0[ENS_TAILLE_CHEF];
    int n0 = ens_trame_chef(&chef, t, c0);
    ens_recevoir_membre(&chef, 3, m, nm, t + HORLOGE_BUS / 1000);       // 1 ms
    n = ens_trame_chef(&chef, t + HORLOGE_BUS / 50, c);
    ens_preparer(ENS_MEMBRE);
    ens_rejoindre(&membre, "Laz", false);
    // Le membre se cale après quatre trames ; la seconde lui dit l'aller-retour
    // de l'échange de la première.
    uint64_t tm = 9100000000ULL;
    ens_recevoir_chef(&membre, c0, n0, tm);
    for (int i = 1; i < 4; i++)
        ens_recevoir_chef(&membre, c, n, tm + (uint64_t)i * HORLOGE_BUS / 50);
    VERIFIER(membre.cale && abs((int)ens_us(membre.aller_retour) - 1000) <= 2, "calé %d, aller-retour %u µs", membre.cale,
             ens_us(membre.aller_retour));
    VERIFIER(P.tonique == 4 && P.mode == 2 && P.septiemes == 1 && P.nb_accords == 3
                 && memcmp(P.accords, chef_p.accords, sizeof(P.accords)) == 0 && membre.accords_changes == 1,
             "les accords du chef : tonique %d, mode %d, %d accords, %u changements", P.tonique, P.mode, P.nb_accords,
             membre.accords_changes);
    VERIFIER(P.tempo == 97, "le tempo du chef à l'arrêt : %d", P.tempo);
    VERIFIER(membre.nb_chef == 3 && !membre.chef_joue, "%d DS dans l'ensemble", membre.nb_chef);
    VERIFIER(!ens_chef_muet(&membre, tm + HORLOGE_BUS / 2) && ens_chef_muet(&membre, tm + HORLOGE_BUS * 2),
             "le chef muet");
    P.accords[1].fond = 11;     // le membre change un accord : le chef le remet
    chef.p = &chef_p;
    seq_ensemble(ENS_CHEF);
    n = ens_trame_chef(&chef, t + HORLOGE_BUS, c);
    seq_ensemble(ENS_MEMBRE);
    ens_recevoir_chef(&membre, c, n, tm + HORLOGE_BUS);
    VERIFIER(P.accords[1].fond == chef_p.accords[1].fond && membre.accords_changes == 2, "l'accord du membre reste");
    n = ens_trame_membre(&membre, m);
    VERIFIER(m[8] & ENS_CALE, "la réponse ne dit pas « calé »");
    seq_ensemble(ENS_SEUL);

    titre("ensemble : un départ ou un arrêt part aussitôt, puis encore trois fois toutes les 4 ms ; un tempo, une fois");
    ens_preparer(ENS_SEUL);
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_mener(&chef, false);
    t = 7000000000ULL;
    ens_trame_chef(&chef, t, c);
    {
        // Le départ à 30 ms, un tempo changé à 80 ms, l'arrêt à 130 ms ; une
        // trame demandée chaque milliseconde.
        static const int attendus[] = { 20, 30, 34, 38, 42, 62, 80, 100, 120, 130, 134, 138, 142, 162, 182 };
        enum { NB_ATTENDUS = sizeof(attendus) / sizeof(attendus[0]) };
        int envois[64], nb = 0;
        static int16_t son[BLOC * 2];
        for (int ms = 1; ms < 200; ms++)
        {
            if (ms == 30)
                seq_lecture();
            if (ms == 80)
            {
                P.tempo = 100;
                seq_appliquer();
            }
            if (ms == 130)
                seq_arret();
            moteur_rendre(son, BLOC);
            uint64_t tm = t + (uint64_t)ms * HORLOGE_BUS / 1000;
            if (ens_a_envoyer(&chef, tm))
            {
                if (nb < 64)
                    envois[nb++] = ms;
                ens_trame_chef(&chef, tm, c);
            }
        }
        bool pareils = nb == NB_ATTENDUS;
        for (int i = 0; pareils && i < nb; i++)
            pareils = envois[i] == attendus[i];
        char texte[256] = "";
        for (int i = 0; i < nb && strlen(texte) < sizeof(texte) - 8; i++)
            snprintf(texte + strlen(texte), sizeof(texte) - strlen(texte), " %d", envois[i]);
        VERIFIER(pareils, "les trames du chef à%s ms", texte);
    }
    seq_ensemble(ENS_SEUL);

    titre("ensemble par la box : l'aller-retour sans le temps où le membre garde la trame, le nom du chef");
    ens_preparer(ENS_SEUL);
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_mener(&chef, true);
    ens_associes(&chef, 1 << 2);
    t = 7000000000ULL;
    int n1 = ens_trame_chef(&chef, t, c);
    uint8_t num1 = c[3];
    uint8_t c2[ENS_TAILLE_CHEF];
    ens_trame_chef(&chef, t + HORLOGE_BUS / 50, c2);
    ens_init(&membre, &P, &hm, "Sam", 0x5A5A);
    membre.role = ENS_MEMBRE;
    membre.par_box = true;
    membre.numero_recu = num1;
    // Il a gardé la première trame 4 ms ; sa réponse arrive 25 ms après son
    // envoi, après la seconde trame : 21 ms de trajet.
    n = ens_trame_membre_a(&membre, m, HORLOGE_BUS / 250);
    ens_recevoir_membre(&chef, 2, m, n, t + HORLOGE_BUS / 40);
    VERIFIER(abs((int)ens_us(chef.membres[2].aller_retour) - 21000) <= 2, "aller-retour par la box : %u µs",
             ens_us(chef.membres[2].aller_retour));
    membre.numero_recu = (uint8_t)(num1 + 7);       // une trame jamais envoyée : rien
    n = ens_trame_membre_a(&membre, m, 0);
    ens_recevoir_membre(&chef, 2, m, n, t + HORLOGE_BUS / 30);
    VERIFIER(abs((int)ens_us(chef.membres[2].aller_retour) - 21000) <= 2, "une réponse à une trame inconnue compte");
    ens_rejoindre(&membre, "192.168.1.20", true);
    VERIFIER(seq_role() == ENS_MEMBRE && strcmp(membre.chef, "192.168.1.20") == 0, "le chef avant sa première trame : %s",
             membre.chef);
    ens_recevoir_chef(&membre, c, n1, 9000000000ULL);
    VERIFIER(strcmp(membre.chef, "Laz") == 0, "le nom du chef d'après sa trame : %s", membre.chef);
    seq_ensemble(ENS_SEUL);

    titre("ensemble : 20 000 trames abîmées, au hasard ou d'après de vraies");
    ens_preparer(ENS_SEUL);
    ens_mener(&chef, false);
    chef.p = &P;
    t = 7000000000ULL;
    uint8_t vraie_c[ENS_TAILLE_CHEF], vraie_m[ENS_TAILLE_MEMBRE];
    int nvc = ens_trame_chef(&chef, t, vraie_c), nvm = ens_trame_membre(&membre, vraie_m);
    ens_associes(&chef, 0xFFFE);
    int mauvais = 0;
    for (int essai = 0; essai < 20000; essai++)
    {
        uint8_t b[ENS_TAILLE_CHEF + 8];
        int len;
        bool pour_chef = essai & 1;
        if (essai % 4 < 2)
        {
            len = (int)au_hasard(sizeof(b));
            for (int i = 0; i < len; i++)
                b[i] = (uint8_t)au_hasard(256);
            if (au_hasard(2))
            {
                b[0] = 'T';
                b[1] = 'K';
                b[2] = 1;
            }
        }
        else
        {
            len = pour_chef ? nvm : nvc;
            memcpy(b, pour_chef ? vraie_m : vraie_c, (size_t)len);
            for (int k = 3 + (int)au_hasard(20); k > 0; k--)
                b[3 + au_hasard((uint32_t)len - 3)] = (uint8_t)au_hasard(256);
        }
        if (pour_chef)
        {
            ens_recevoir_membre(&chef, (int)au_hasard(20) - 2, b, len, t + au_hasard(1000000));
        }
        else
        {
            membre.role = ENS_MEMBRE;
            seq_ensemble(ENS_MEMBRE);
            ens_recevoir_chef(&membre, b, len, 9000000000ULL + au_hasard(100000000));
            seq_ensemble(ENS_CHEF);
        }
        if (!projet_dans_ses_bornes(&P))
            mauvais++;
        for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
            if (chef.membres[aid].repond && !nom_utf8_propre(chef.membres[aid].nom))
                mauvais++;
    }
    VERIFIER(mauvais == 0, "%d fois un projet hors de ses bornes ou un nom illisible", mauvais);
    seq_ensemble(ENS_SEUL);
    seq_arret();
}

// L'écart appris par un membre, d'après des trames du chef faites à la main.
// La trame k part à l'heure t0 + k × 20 ms du chef ; le membre l'a « aller »
// µs plus tard, plus « attente[k] » où elle a attendu chez lui sans que
// l'aller-retour le compte (son heure : celle du chef + « ecart ») ; sa
// réponse revient au chef « ar[k] » µs après l'envoi.
static void ens_trames_a_la_main(ens_t *chef, ens_t *membre, uint64_t t0, int64_t ecart, int nb, uint32_t aller,
                                 const uint32_t *attente, const uint32_t *ar)
{
    for (int k = 0; k < nb; k++)
    {
        uint8_t c[ENS_TAILLE_CHEF], m[ENS_TAILLE_MEMBRE];
        uint64_t t = t0 + (uint64_t)k * HORLOGE_BUS / 50;
        int n = ens_trame_chef(chef, t, c);
        ens_recevoir_chef(membre, c, n, t + (uint64_t)ecart + (uint64_t)(aller + attente[k]) * HORLOGE_BUS / 1000000);
        n = ens_trame_membre(membre, m);
        ens_recevoir_membre(chef, 1, m, n, t + (uint64_t)ar[k] * HORLOGE_BUS / 1000000);
    }
}

static void essai_ensemble_ecart(void)
{
    titre("ensemble : l'écart d'un lot, sans les échanges dont la trame a attendu chez le membre ni les plus lents");
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    static ens_t chef, membre;
    const uint64_t t0 = 7000000000ULL;
    const int64_t ecart = 4000000000LL;     // l'heure du membre moins celle du chef
    ens_preparer(ENS_SEUL);
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&membre, &P, &hm, "Sam", 0x5A5A);
    ens_mener(&chef, false);
    ens_associes(&chef, 1 << 1);
    ens_rejoindre(&membre, "Laz", false);
    // L'aller et le retour : 500 µs. Huit trames ont attendu 3 ms chez le
    // membre et leur échange paraît le plus rapide (600 µs) : à lui seul, il
    // ferait l'écart 3,2 ms trop grand, et ils sont trop nombreux pour que la
    // moyenne du milieu les écarte. Cinq autres sont lents (9 ms, le retour
    // seul) : ils le feraient 4 ms trop petit.
    uint32_t attente[25] = { 0 }, ar[25];
    for (int k = 0; k < 25; k++)
    {
        bool a = k % 3 == 1 && k < 24, lent = k == 2 || k == 8 || k == 14 || k == 20 || k == 23;
        attente[k] = a ? 3000 : 0;
        ar[k] = a ? 600 : (lent ? 9000 : 1000);
    }
    ens_trames_a_la_main(&chef, &membre, t0, ecart, 25, 500, attente, ar);
    int64_t faux = ens_decalage(&membre, t0 + (uint64_t)ecart) - ecart;
    VERIFIER(membre.cale && membre.nb_points == 1 && llabs(faux) <= HORLOGE_BUS / 1000000 * 2,
             "calé %d, %d points, l'écart faux de %lld µs", membre.cale, membre.nb_points,
             (long long)(faux * 1000000 / HORLOGE_BUS));

    titre("ensemble par la box : un premier échange lent (31 ms) ne fait pas oublier l'heure du chef");
    ens_preparer(ENS_SEUL);
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&membre, &P, &hm, "Sam", 0x5A5A);
    ens_mener(&chef, true);
    ens_associes(&chef, 1 << 1);
    ens_rejoindre(&membre, "Laz", true);
    // L'aller et le retour : 1 ms ; le premier retour : 30 ms. Les arrivées
    // suivantes ne sont pas « bien plus tôt que possible ».
    uint32_t sans_attente[30] = { 0 }, ar2[30];
    for (int k = 0; k < 30; k++)
        ar2[k] = k ? 2000 : 31000;
    ens_trames_a_la_main(&chef, &membre, t0, ecart, 30, 1000, sans_attente, ar2);
    faux = ens_decalage(&membre, t0 + (uint64_t)ecart) - ecart;
    VERIFIER(membre.cale && membre.nb_points == 1 && abs((int)ens_us(membre.aller_retour) - 2000) <= 5
                 && llabs(faux) <= HORLOGE_BUS / 1000000 * 2,
             "calé %d, %d points, aller-retour %u µs, l'écart faux de %lld µs", membre.cale, membre.nb_points,
             ens_us(membre.aller_retour), (long long)(faux * 1000000 / HORLOGE_BUS));
    seq_ensemble(ENS_SEUL);
}

// Deux DS par le protocole, chacune son horloge (des quartz qui ne vont pas
// à la même vitesse), des trames retardées au hasard : les impulsions du
// membre s'entendent à celles du chef.

#define ENS_TRAMES_MAX 1000
typedef struct
{
    uint8_t octets[ENS_TAILLE_CHEF];
    int n;
    double envoi, aller;    // l'heure vraie de l'envoi et le trajet, en secondes
    double lecture;         // par la box : le temps avant que la boucle du membre la lise
} ens_paquet_t;
static ens_paquet_t ens_paquets[ENS_TRAMES_MAX];

// Le membre (1) peut être un émulateur sur un téléphone (Delta) : il calcule
// la console image par image, une image de emu_vitesse × EMU_IMAGE s
// émulées en EMU_CALCUL s, puis attend la suivante (toutes les EMU_IMAGE s
// vraies) ; et parfois une image calculée trop tard l'arrête un moment (les
// arrêts, à des heures vraies), sans qu'il rattrape ensuite. Ce qui lui
// arrive pendant l'attente ou un arrêt, il le voit à la reprise ; son son,
// le téléphone le joue d'un trait.
#define EMU_IMAGE (1.0 / 60)
#define EMU_CALCUL 0.004
#define EMU_ARRETS 64
static bool emu_actif;
static double emu_vitesse;
static double emu_arret_de[EMU_ARRETS], emu_arret_d[EMU_ARRETS];
static int emu_nb_arrets;

// L'heure vraie sans les arrêts passés, et l'inverse.
static double emu_sans_arrets(double r)
{
    double d = 0;
    for (int i = 0; i < emu_nb_arrets; i++)
        if (r > emu_arret_de[i])
            d += fmin(emu_arret_d[i], r - emu_arret_de[i]);
    return r - d;
}
static double emu_avec_arrets(double r)
{
    // Rangés par heure : chacun commence, sans les arrêts d'avant, à son
    // heure moins leur durée.
    double d = 0;
    for (int i = 0; i < emu_nb_arrets; i++)
        if (r + d > emu_arret_de[i])
            d += emu_arret_d[i];
    return r + d;
}
// Les secondes émulées à une heure vraie ; l'heure vraie où elles se
// calculent ; celle où elles s'entendent.
static double emu_emulees(double r)
{
    double rp = emu_sans_arrets(r), f = EMU_IMAGE * emu_vitesse, k = floor(rp / EMU_IMAGE);
    return k * f + f * fmin(1.0, (rp - k * EMU_IMAGE) / EMU_CALCUL);
}
static double emu_calculees(double s)
{
    double f = EMU_IMAGE * emu_vitesse, k = floor(s / f);
    return emu_avec_arrets(k * EMU_IMAGE + EMU_CALCUL * (s - k * f) / f);
}
static double emu_entendues(double s)
{
    double f = EMU_IMAGE * emu_vitesse, k = floor(s / f);
    return emu_avec_arrets(k * EMU_IMAGE + EMU_IMAGE * (s - k * f) / f);
}
// L'heure vraie où l'émulateur lit ce qui arrive à r : tout de suite s'il
// calcule, sinon à la reprise (l'image suivante, la fin d'un arrêt).
static double emu_lu(double r)
{
    if (!emu_actif)
        return r;
    double s = emu_emulees(r);
    for (int i = 0; i < 10000 && emu_emulees(r + 1e-4) <= s + 1e-9; i++)
        r += 1e-4;
    return r;
}

// Les tops d'une DS à l'heure vraie (secondes), et l'inverse ; l'heure vraie
// où elle fait entendre l'instant de ces tops.
static double ens_ppm[2], ens_zero[2];
static int64_t ens_tops(int qui, double s)
{
    if (qui == 1 && emu_actif)
        s = emu_emulees(s);
    return (int64_t)(ens_zero[qui] + s * HORLOGE_BUS * (1 + ens_ppm[qui] * 1e-6));
}
static double ens_secondes(int qui, int64_t tops)
{
    double s = ((double)tops - ens_zero[qui]) / (HORLOGE_BUS * (1 + ens_ppm[qui] * 1e-6));
    return qui == 1 && emu_actif ? emu_calculees(s) : s;
}
static double ens_entendues(int qui, int64_t tops)
{
    double s = ((double)tops - ens_zero[qui]) / (HORLOGE_BUS * (1 + ens_ppm[qui] * 1e-6));
    return qui == 1 && emu_actif ? emu_entendues(s) : s;
}

// Un trajet : 0,4 ms et un peu (par la box : 1 à 3 ms), parfois une
// hésitation (jusqu'à 25 ms de plus).
static bool ens_box;
static double ens_trajet(void)
{
    double d = ens_box ? 0.001 + au_hasard(2000) * 1e-6 : 0.0004 + au_hasard(600) * 1e-6;
    if (au_hasard(10) == 0)
        d += au_hasard(15000) * 1e-6;
    if (au_hasard(100) == 0)
        d += 0.025;
    return d;
}

// Un tirage : le chef joue son scénario, le membre le suit. Au pire, l'écart
// de ses impulsions à celles du chef jusqu'à l'arrêt, puis au second départ,
// et l'écart que le membre a mesuré (µs).
static void ens_horloges_tirage(bool box, int tirage, int64_t *pire_1, int64_t *pire_2, int64_t *pire_mesure)
{
    ens_box = box;
    static int16_t son[BLOC * 2];
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    static ens_t chef, membre, virtuel;
    ens_ppm[0] = 37;
    ens_ppm[1] = -52;
    ens_zero[0] = 4.1e9;
    ens_zero[1] = 1.3e10;
    const ens_ev_t ev[] = {
        { 400, EV_DEPART, 0 }, { 2500, EV_ACCORD, 7 }, { 3500, EV_TEMPO, 131 }, { 6000, EV_ARRET, 0 },
        { 6500, EV_DEPART, 0 }, { 8500, EV_ARRET, 0 },
    };
    const int nev = (int)(sizeof(ev) / sizeof(ev[0]));

    // Le chef : chaque bloc rendu, il entend 1024 trames (son tampon) plus tôt.
    ens_preparer(ENS_SEUL);
    ens_o[0] = moteur_trames_sorties();
    ens_b[0] = ens_tops(0, 0.0) + 1024 * TOPS_PAR_TRAME;
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&virtuel, &P, &hm, "Sam", 0x5A5A);
    ens_mener(&chef, box);
    ens_associes(&chef, 1 << 1);
    ens_nb_f8[0] = ens_nb_msg[0] = 0;
    int np = 0, k = 0;
    for (int b = 0; b < ENS_BLOCS && np < ENS_TRAMES_MAX; b++)
    {
        for (; k < nev && ev[k].bloc == b; k++)
            ens_evenement(&ev[k]);
        moteur_rendre(son, BLOC);
        ens_capter(0, ens_o[0]);
        uint64_t maintenant = (uint64_t)(ens_b[0] + ((int64_t)(b + 1) * BLOC - 1024) * TOPS_PAR_TRAME);
        if (!ens_a_envoyer(&chef, maintenant))
            continue;
        ens_paquet_t *pq = &ens_paquets[np++];
        pq->n = ens_trame_chef(&chef, maintenant, pq->octets);
        pq->envoi = ens_secondes(0, (int64_t)maintenant);
        pq->aller = ens_trajet();
        pq->lecture = box ? au_hasard(1000) * 1e-6 : 0;
        // La réponse du membre, au retour. Par la box, il la fait quand sa
        // boucle a lu la trame, un peu plus tard, et le chef la lit aussi un
        // peu plus tard.
        uint8_t m[ENS_TAILLE_MEMBRE];
        double garde = box ? au_hasard(5000) * 1e-6 : 0;
        virtuel.numero_recu = pq->octets[3];
        int nm = ens_trame_membre_a(&virtuel, m, (uint64_t)(garde * HORLOGE_BUS));
        double retour = pq->envoi + pq->aller + pq->lecture + garde + ens_trajet() + (box ? au_hasard(1000) * 1e-6 : 0);
        ens_recevoir_membre(&chef, 1, m, nm, (uint64_t)ens_tops(0, retour));
    }
    projet_t chef_p = P;
    VERIFIER(np > 400, "tirage %d : %d trames du chef", tirage, np);

    // Le membre reçoit chaque trame à l'heure vraie de son arrivée.
    ens_preparer(ENS_SEUL);
    ens_o[1] = moteur_trames_sorties();
    ens_b[1] = ens_tops(1, 0.0) + 1024 * TOPS_PAR_TRAME;
    ens_init(&membre, &P, &hm, "Sam", 0x5A5A);
    ens_rejoindre(&membre, "Laz", box);
    ens_nb_f8[1] = ens_nb_msg[1] = 0;
    double arrivee = 0;
    int j = 0;
    int64_t pire_ecart = 0;
    for (int b = 0; b < ENS_BLOCS + 100; b++)
    {
        int64_t maintenant = ens_b[1] + ((int64_t)b * BLOC - 1024) * TOPS_PAR_TRAME;
        double s = ens_secondes(1, maintenant);
        while (j < np)
        {
            double a = ens_paquets[j].envoi + ens_paquets[j].aller;
            if (a < arrivee)
                a = arrivee;
            if (a > s)
                break;
            arrivee = a;
            ens_recevoir_chef(&membre, ens_paquets[j].octets, ens_paquets[j].n,
                              (uint64_t)ens_tops(1, a + ens_paquets[j].lecture));
            j++;
        }
        moteur_rendre(son, BLOC);
        ens_capter(1, ens_o[1]);
        if (seq_joue() && b > 2000 && llabs(seq_ecart_chef()) > pire_ecart)
            pire_ecart = llabs(seq_ecart_chef());
    }
    VERIFIER(membre.cale && membre.aller_retour > 0, "tirage %d : calé %d, aller-retour %u µs", tirage, membre.cale,
             ens_us(membre.aller_retour));
    // L'heure vraie où chaque impulsion s'entend.
    for (int q = 0; q < 2; q++)
        for (int i = 0; i < ens_nb_f8[q]; i++)
            ens_f8[q][i] = (int64_t)(ens_secondes(q, ens_b[q] + ens_f8[q][i] * TOPS_PAR_TRAME) * 1e6);   // µs
    int nc, nmb;
    // Une seconde et demie pour se caler (les premiers points, la pente qui
    // vient), puis jusqu'à l'arrêt ; puis le second départ.
    // Par la box, les trajets varient plus : 400 µs au pire (sans box, 250).
    const int64_t tolere = box ? 400 : 250;
    *pire_1 = ens_comparer(1500000, 5800000, 0, &nc, &nmb);
    VERIFIER(nc == nmb && nc > 150 && *pire_1 <= tolere, "tirage %d : %d impulsions du chef, %d du membre, au pire à %lld µs",
             tirage, nc, nmb, (long long)*pire_1);
    *pire_2 = ens_comparer(6600000, 8200000, 0, &nc, &nmb);
    VERIFIER(nc == nmb && nc > 60 && *pire_2 <= tolere,
             "tirage %d, second départ : %d impulsions du chef, %d du membre, au pire à %lld µs", tirage, nc, nmb,
             (long long)*pire_2);
    *pire_mesure = pire_ecart * 1000000 * TOPS_PAR_TRAME / ((int64_t)HORLOGE_BUS * 65536);
    VERIFIER(!seq_joue(), "tirage %d : le membre joue encore après l'arrêt", tirage);
    VERIFIER(strcmp(membre.chef, "Laz") == 0, "tirage %d : le chef s'appelle « %s »", tirage, membre.chef);
    VERIFIER(P.tempo == 131 && P.tonique == 7 && memcmp(P.accords, chef_p.accords, sizeof(P.accords)) == 0,
             "tirage %d : le membre finit à %d BPM, tonique %d", tirage, P.tempo, P.tonique);
    seq_ensemble(ENS_SEUL);
}

// Le premier tirage suit le hasard des essais ; les autres partent de
// graines fixes, puis le hasard reprend où il en était. L'écart appris ne
// tient pas à un tirage heureux.
static void essai_ensemble_horloges(bool box)
{
    titre(box ? "ensemble par la box : deux horloges, des trajets de 1 à 28 ms, des réponses lues et faites jusqu'à 1 et 5 ms "
                "plus tard : le membre s'entend avec le chef (quatre tirages)"
              : "ensemble : deux horloges (+37 et −52 ppm), des trajets au hasard : le membre s'entend avec le chef "
                "(quatre tirages)");
    static const uint32_t graines[] = { 0x12345678, 0x31415926, 0x27182818 };
    int64_t pire_1 = 0, pire_2 = 0, pire_mesure = 0;
    uint32_t suite = graine_r;
    for (int i = 0; i <= 3; i++)
    {
        if (i == 1)
            suite = graine_r;
        if (i)
            graine_r = graines[i - 1];
        int64_t a, b, c;
        ens_horloges_tirage(box, i + 1, &a, &b, &c);
        pire_1 = a > pire_1 ? a : pire_1;
        pire_2 = b > pire_2 ? b : pire_2;
        pire_mesure = c > pire_mesure ? c : pire_mesure;
    }
    graine_r = suite;
    printf("  au pire %lld puis %lld µs du chef ; l'écart mesuré par le membre, au pire %lld µs\n", (long long)pire_1,
           (long long)pire_2, (long long)pire_mesure);
}

// Le miroir : un chef et son miroir par la box, chacun son horloge, des
// trajets de 1 à 28 ms et des paquets perdus dans les deux sens. Le chef
// joue avec un miroir simulé (le protocole seul, qui répond) ; ce que ce
// miroir a reçu, à l'heure où il l'a reçu, est rejoué ensuite à un vrai
// miroir (le séquenceur et le synthé). L'espion du synthé note chaque note,
// chaque frappe, chaque relâché, à l'heure vraie où le son les fait.

#define MIR_JOURNAL 6000
typedef struct
{
    double arrivee;         // l'heure vraie de son arrivée (secondes)
    int n;
    uint8_t octets[MIR_PAQUET];
} mir_paquet_t;
static mir_paquet_t mir_journal[MIR_JOURNAL];     // ce que le miroir a reçu, dans l'ordre
static int mir_nb_journal;

#define MIR_VOL 512
static mir_paquet_t mir_vers_miroir[MIR_VOL], mir_vers_chef[MIR_VOL];
static int mir_nb_vm, mir_nb_vc;
static int mir_perte;                   // sur 100, dans chaque sens
static double mir_noir_de, mir_noir_a;  // tout se perd entre ces heures vraies

static void mir_envoyer(mir_paquet_t *vol, int *nb, const uint8_t *b, int n, double envoi)
{
    if ((mir_perte && (int)au_hasard(100) < mir_perte) || (envoi >= mir_noir_de && envoi < mir_noir_a)
        || *nb == MIR_VOL)
        return;
    mir_paquet_t *p = &vol[(*nb)++];
    p->arrivee = envoi + ens_trajet();
    p->n = n;
    memcpy(p->octets, b, (size_t)n);
}

// Le premier arrivé (au plus tard à s) : son rang, −1 sans.
static int mir_prochain(const mir_paquet_t *vol, int nb, double s)
{
    int k = -1;
    for (int i = 0; i < nb; i++)
        if (vol[i].arrivee <= s && (k < 0 || vol[i].arrivee < vol[k].arrivee))
            k = i;
    return k;
}

typedef struct
{
    int64_t us;             // l'heure vraie où le son le fait
    uint8_t quoi, a, b;
} mir_evt_t;
#define MIR_EVTS 60000
static mir_evt_t mir_evts[2][MIR_EVTS];
static int mir_nb_evts[2], mir_qui;
static bool mir_chef_muet;      // le chef, Son ici éteint : il ne calcule rien

static void mir_espion(int quoi, int a, int b, int c)
{
    int q = mir_qui;
    if (mir_nb_evts[q] == MIR_EVTS)
        return;
    uint32_t f = moteur_trames_sorties() + (uint32_t)(quoi == ESPION_FRAPPE ? c : 0);
    int64_t tops = (int64_t)(q == 0 ? ens_tops_chef(f) : ens_tops_membre(f));
    mir_evt_t *e = &mir_evts[q][mir_nb_evts[q]++];
    e->us = (int64_t)(ens_entendues(q, tops) * 1e6);
    e->quoi = (uint8_t)quoi;
    e->a = (uint8_t)a;
    e->b = quoi == ESPION_RELACHER ? 0 : (uint8_t)b;
}

// Ce que le chef fait en plus d'un ensemble ordinaire.
enum { EV_MAIN = 10, EV_FILTRE, EV_PAS, EV_SCENE, EV_SOLO, EV_ROULEMENT, EV_VUE };

static void mir_evenement(ens_t *chef, const ens_ev_t *ev)
{
    switch (ev->quoi)
    {
        case EV_MAIN: seq_note_directe(PISTE_MELODIE, 79, ev->valeur); break;
        case EV_FILTRE: synthe_param(PISTE_ACCORDS, P_COUPURE, ev->valeur); break;
        case EV_PAS: P.pistes[PISTE_MELODIE].pas[ev->valeur].on ^= 1; break;
        case EV_SCENE: seq_scene(ev->valeur, 1); break;
        case EV_SOLO: seq_solo(ev->valeur); break;
        case EV_ROULEMENT: seq_roulement(ev->valeur != 0); break;
        case EV_VUE: chef->vue[0] = (uint8_t)ev->valeur; chef->vue[ENS_VUE - 1] = (uint8_t)~ev->valeur; break;
        default: ens_evenement(ev); break;
    }
}

// Les événements du chef entre « de » et « a » (µs) retrouvés chez le
// miroir, de même sorte, dans l'ordre, à 120 ms au plus : l'écart de chacun.
// Ceux à moins de 80 ms d'un geste fait sur le moment (« sur_le_moment »)
// comptent à part. Rend le nombre de ceux qui manquent.
static int mir_hors;     // décidés en avance, mais à plus de 900 µs (arrivés en retard)

static int mir_comparer(int64_t de, int64_t a, const int64_t *sur_le_moment, int nm, int64_t *pire, int64_t *pire_moment,
                        int *n, int *trop)
{
    static bool pris[MIR_EVTS];
    memset(pris, 0, sizeof(pris));
    int manque = 0, j0 = 0;
    *pire = *pire_moment = 0;
    *n = 0;
    for (int i = 0; i < mir_nb_evts[0]; i++)
    {
        const mir_evt_t *c = &mir_evts[0][i];
        if (c->us < de || c->us >= a)
            continue;
        (*n)++;
        // Pas un événement du miroir d'avant la fenêtre (celui d'un autre).
        while (j0 < mir_nb_evts[1] && (mir_evts[1][j0].us < c->us - 120000 || mir_evts[1][j0].us < de - 5000))
            j0++;
        int k = -1;
        for (int j = j0; j < mir_nb_evts[1] && mir_evts[1][j].us <= c->us + 120000; j++)
        {
            const mir_evt_t *m = &mir_evts[1][j];
            if (!pris[j] && m->quoi == c->quoi && m->a == c->a && m->b == c->b)
            {
                k = j;
                break;
            }
        }
        if (k < 0)
        {
            manque++;
            continue;
        }
        pris[k] = true;
        int64_t d = llabs(mir_evts[1][k].us - c->us);
        bool moment = false;
        for (int g = 0; g < nm; g++)
            moment |= c->us >= sur_le_moment[g] - 5000 && c->us < sur_le_moment[g] + 80000;
        if (moment)
            *pire_moment = d > *pire_moment ? d : *pire_moment;
        else
            *pire = d > *pire ? d : *pire;
        mir_hors += !moment && d > 900;
    }
    *trop = 0;
    for (int j = 0; j < mir_nb_evts[1]; j++)
        if (!pris[j] && mir_evts[1][j].us >= de + 120000 && mir_evts[1][j].us < a - 120000
            && mir_evts[1][j].quoi != ESPION_RELACHER)
            (*trop)++;
    return manque;
}

// Le chef joue « ev » ; son miroir le rejoint au bloc « arrivee ». Puis le
// vrai miroir rejoue ce que le simulé a reçu. Rend vrai si tout s'est
// passé comme le chef.
static void mir_scenario(const char *nom, const ens_ev_t *ev, int nev, int arrivee, int perte, double noir_de,
                         double noir_a)
{
    titre(nom);
    static int16_t son[BLOC * 2];
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    static ens_t chef, virtuel, membre;
    ens_box = true;
    mir_perte = perte;
    mir_noir_de = noir_de;
    mir_noir_a = noir_a;
    ens_ppm[0] = 37;
    ens_ppm[1] = -52;
    ens_zero[0] = 4.1e9;
    ens_zero[1] = 1.3e10;
    mir_nb_journal = mir_nb_vm = mir_nb_vc = 0;
    mir_nb_evts[0] = mir_nb_evts[1] = 0;

    // Le chef, la démo un peu changée : de la chance sur les pas de
    // l'arpège, qui part au hasard (ce que le miroir ne peut pas deviner).
    ens_preparer(ENS_SEUL);
    for (int i = 0; i < PAS_MAX; i += 2)
        P.pistes[PISTE_ARPEGE].pas[i].prob = 55;
    P.pistes[PISTE_ARPEGE].mode = ARP_HASARD;
    ens_o[0] = moteur_trames_sorties();
    ens_b[0] = ens_tops(0, 0.0) + 1024 * TOPS_PAR_TRAME;
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&virtuel, &P, &hm, "Tel", 0x7E1E);
    ens_mener(&chef, true);
    virtuel.role = ENS_MEMBRE;
    virtuel.par_box = true;
    virtuel.mir.voulu = true;
    virtuel.mir.a_recaler = true;
    virtuel.mir.virtuel = true;
    mir_qui = 0;
    synthe_espion = mir_espion;
    synthe_muet(mir_chef_muet);
    uint32_t chef_calcules = synthe_blocs_calcules, chef_entendu = 0, chef_trames = moteur_trames_sorties();
    int64_t moment[16];
    int nmoment = 0, k = 0;
    for (int b = 0; b < ENS_BLOCS; b++)
    {
        uint64_t maintenant = (uint64_t)(ens_b[0] + ((int64_t)(b + 1) * BLOC - 1024) * TOPS_PAR_TRAME);
        double s = ens_secondes(0, (int64_t)maintenant);
        bool la = b >= arrivee;
        if (b == arrivee)
        {
            // Il écrit au chef, qui le compte.
            uint8_t r[ENS_TAILLE_MEMBRE];
            int nr = ens_trame_membre(&virtuel, r);
            mir_envoyer(mir_vers_chef, &mir_nb_vc, r, nr, s);
        }
        ens_associes(&chef, la ? 1 << 1 : 0);
        int i;
        while ((i = mir_prochain(mir_vers_miroir, mir_nb_vm, s)) >= 0)
        {
            mir_paquet_t *p = &mir_vers_miroir[i];
            if (mir_nb_journal < MIR_JOURNAL)
                mir_journal[mir_nb_journal++] = *p;
            int64_t tm = ens_tops(1, p->arrivee);
            bool repondre = true;
            if (p->octets[1] == 'K')
                ens_recevoir_chef(&virtuel, p->octets, p->n, (uint64_t)tm);
            else
                repondre = ens_miroir_recevoir(&virtuel, p->octets, p->n, (uint64_t)tm);
            if (repondre)
            {
                // Comme reseau.c : le temps qu'il a gardé la dernière trame
                // du chef (pas ce paquet), que l'aller-retour ne compte pas.
                // Un émulateur répond quand il l'a lu.
                uint8_t r[ENS_TAILLE_MEMBRE];
                double garde = au_hasard(1000) * 1e-6, lu = emu_lu(p->arrivee);
                uint64_t tr = (uint64_t)ens_tops(1, lu + garde);
                int nr = ens_trame_membre_a(&virtuel, r, virtuel.t_vu ? tr - virtuel.t_vu : 0);
                mir_envoyer(mir_vers_chef, &mir_nb_vc, r, nr, lu + garde);
            }
            mir_vers_miroir[i] = mir_vers_miroir[--mir_nb_vm];
        }
        while ((i = mir_prochain(mir_vers_chef, mir_nb_vc, s)) >= 0)
        {
            ens_recevoir_membre(&chef, 1, mir_vers_chef[i].octets, mir_vers_chef[i].n,
                                (uint64_t)ens_tops(0, mir_vers_chef[i].arrivee));
            mir_vers_chef[i] = mir_vers_chef[--mir_nb_vc];
        }
        for (; k < nev && ev[k].bloc == b; k++)
        {
            mir_evenement(&chef, &ev[k]);
            if (ev[k].quoi == EV_MAIN || ev[k].quoi == EV_ARRET)
                moment[nmoment++] = (int64_t)(ens_secondes(0, (int64_t)ens_tops_chef(moteur_trames_sorties())) * 1e6);
        }
        moteur_rendre(son, BLOC);
        for (int t = 0; t < 2 * BLOC; t++)
            chef_entendu += son[t] != 0;
        maintenant = (uint64_t)(ens_b[0] + ((int64_t)(b + 1) * BLOC - 1024) * TOPS_PAR_TRAME);
        if (ens_nb_membres(&chef) && ens_a_envoyer(&chef, maintenant))
        {
            uint8_t c[ENS_TAILLE_CHEF];
            int n = ens_trame_chef(&chef, maintenant, c);
            mir_envoyer(mir_vers_miroir, &mir_nb_vm, c, n, s);
        }
        // Comme reseau.c : ce qu'il a fait jouer et son état au flot, puis le
        // paquet du miroir. L'interface écrit sa vue à chaque image.
        if (b % 17 == 0)
            chef.vue_n++;
        seq_miroir_capter(ens_nb_miroirs(&chef) > 0);
        seq_miroir_t m;
        while (seq_miroir_lire(&m))
            ens_miroir_decision(&chef, &m);
        uint8_t patchs[NB_PISTES * NB_PARAMS], sq[SEQ_MIROIR_ETAT];
        for (int t = 0; t < NB_PISTES; t++)
            memcpy(patchs + t * NB_PARAMS, synthe_lire_patch(t)->p, NB_PARAMS);
        seq_miroir_etat(sq);
        ens_miroir_etat(&chef, maintenant, patchs, sq);
        static uint8_t pq[MIR_PAQUET];
        int n = ens_miroir_paquet(&chef, 1, maintenant, pq);
        if (n)
            mir_envoyer(mir_vers_miroir, &mir_nb_vm, pq, n, s);
    }
    seq_miroir_capter(false);
    chef_calcules = synthe_blocs_calcules - chef_calcules;
    chef_trames = moteur_trames_sorties() - chef_trames;
    synthe_muet(false);
    // Sans son, le flux continue (les décisions en avance et l'heure du chef
    // en dépendent) : pas un échantillon calculé, rien d'entendu.
    if (mir_chef_muet)
        VERIFIER(chef_calcules == 0 && chef_entendu == 0 && chef_trames == ENS_BLOCS * BLOC,
                 "le chef sans son : %u blocs calculés, %u échantillons entendus, %u trames sorties", chef_calcules,
                 chef_entendu, chef_trames);
    else
        VERIFIER(chef_calcules > ENS_BLOCS / 2 && chef_entendu > 0, "le chef : %u blocs calculés, %u échantillons",
                 chef_calcules, chef_entendu);
    static projet_t chef_p;
    chef_p = P;
    patch_t chef_patchs[NB_PISTES];
    for (int t = 0; t < NB_PISTES; t++)
        chef_patchs[t] = *synthe_lire_patch(t);
    uint8_t chef_vue[ENS_VUE];
    memcpy(chef_vue, chef.vue, ENS_VUE);
    uint32_t paquets = chef.mir.paquets, etats = chef.mir.etats;

    // Le vrai miroir, parti d'un autre projet : il reçoit ce que le simulé a
    // reçu, à la même heure.
    ens_preparer(ENS_SEUL);
    projet_vide(&P);
    P.tempo = 77;
    seq_init(&P);
    ens_o[1] = moteur_trames_sorties();
    ens_b[1] = ens_tops(1, 0.0) + 1024 * TOPS_PAR_TRAME;
    ens_init(&membre, &P, &hm, "Tel", 0x7E1E);
    ens_rejoindre_miroir(&membre, "Laz");
    VERIFIER(seq_role() == ENS_MIROIR && ens_est_miroir(&membre), "rôle %d", seq_role());
    mir_qui = 1;
    int j = 0;
    bool solo_vu = false, pret_vu = false, cale_vu = false;
    double pret_s = 0, cale_s = 0;
    for (int b = 0; b < ENS_BLOCS + 200; b++)
    {
        int64_t maintenant = ens_b[1] + ((int64_t)b * BLOC - 1024) * TOPS_PAR_TRAME;
        double s = ens_secondes(1, maintenant);
        for (; j < mir_nb_journal && mir_journal[j].arrivee <= s; j++)
        {
            const mir_paquet_t *p = &mir_journal[j];
            if (p->octets[1] == 'K')
                ens_recevoir_chef(&membre, p->octets, p->n, (uint64_t)ens_tops(1, p->arrivee));
            else
                ens_miroir_recevoir(&membre, p->octets, p->n, (uint64_t)ens_tops(1, p->arrivee));
        }
        moteur_rendre(son, BLOC);
        solo_vu |= seq_solo_cible() == PISTE_BASSE;
        if (membre.mir.pret && !pret_vu)
        {
            pret_vu = true;
            pret_s = s;
        }
        if (membre.cale && !cale_vu)
        {
            cale_vu = true;
            cale_s = s;
        }
    }
    synthe_espion = NULL;

    double arrivee_s = (arrivee + 1) * BLOC / TRAMES_S;
    VERIFIER(pret_vu && pret_s - arrivee_s < 0.3, "le miroir a tout l'état %.0f ms après son arrivée",
             (pret_s - arrivee_s) * 1000);
    // Comparés depuis qu'il a tout l'état et l'heure du chef (avant, ce que
    // le chef décide en avance ne peut pas se jouer à son heure), et que
    // cette heure est affinée (la première demi-seconde, à quelques ms
    // près) ; sans le réseau, et le temps de le retrouver, rien n'est
    // attendu.
    VERIFIER(cale_vu && cale_s - arrivee_s < 0.2, "le miroir connaît l'heure du chef %.0f ms après son arrivée",
             (cale_s - arrivee_s) * 1000);
    int64_t de = (int64_t)(((pret_s > cale_s + 0.5 ? pret_s : cale_s + 0.5) + 0.1) * 1e6), fin = (int64_t)(ENS_BLOCS * BLOC / TRAMES_S * 1e6) - 200000;
    int64_t pire, pire_moment, pire2 = 0, pire_moment2 = 0;
    int n, trop, n2 = 0, trop2 = 0, manque2 = 0;
    mir_hors = 0;
    int manque = mir_comparer(de, noir_a > noir_de ? (int64_t)(noir_de * 1e6) : fin, moment, nmoment, &pire,
                              &pire_moment, &n, &trop);
    if (noir_a > noir_de)
        manque2 = mir_comparer((int64_t)((noir_a + 0.25) * 1e6), fin, moment, nmoment, &pire2, &pire_moment2, &n2,
                               &trop2);
    VERIFIER(n + n2 > 150 && manque + manque2 == 0 && trop + trop2 == 0,
             "%d notes, frappes et relâchés du chef : %d manquent, %d de trop", n + n2, manque + manque2, trop + trop2);
    pire = pire2 > pire ? pire2 : pire;
    pire_moment = pire_moment2 > pire_moment ? pire_moment2 : pire_moment;
    n += n2;
    // Décidées en avance : à leur heure, au bloc près (une trame du son
    // tombe dans un bloc de 0,98 ms) ; une perte reprise trop tard en met
    // rarement une un peu après, jouée aussitôt.
    if (emu_actif)
    {
        // Dans un émulateur : à une image (16,7 ms) et un arrêt près, plus ce
        // qui reste de l'heure à suivre (moins de 10 ms) ; rien d'oublié :
        // l'heure du chef a reculé à chaque arrêt, il l'a suivie.
        VERIFIER(pire <= 50000, "dans l'émulateur : au pire %lld µs", (long long)pire);
        VERIFIER(membre.mir.tard == 0 && membre.mir.recalages > 0, "dans l'émulateur : %u en retard, %u recalages",
                 membre.mir.tard, membre.mir.recalages);
    }
    else
    {
        VERIFIER(mir_hors * 100 <= n && pire <= 25000, "décidées en avance : %d sur %d à plus de 900 µs, au pire %lld µs",
                 mir_hors, n, (long long)pire);
    }
    VERIFIER(pire_moment <= 60000, "jouées sur le moment : au pire %lld µs après le chef", (long long)pire_moment);
    VERIFIER(memcmp(&P, &chef_p, sizeof(P)) == 0, "le projet du miroir n'est pas celui du chef");
    bool sons = true;
    for (int t = 0; t < NB_PISTES; t++)
        sons &= memcmp(synthe_lire_patch(t), &chef_patchs[t], sizeof(patch_t)) == 0;
    VERIFIER(sons, "le son d'une piste n'est pas celui du chef");
    const uint8_t *vue = ens_miroir_vue(&membre);
    VERIFIER(vue && memcmp(vue, chef_vue, ENS_VUE) == 0, "la vue du miroir n'est pas celle du chef");
    VERIFIER(solo_vu && seq_solo_cible() == -1, "le solo du chef : vu %d, à la fin %d", solo_vu, seq_solo_cible());
    VERIFIER(!seq_joue() && seq_pas(PISTE_BASSE) == -1, "le miroir joue encore après l'arrêt du chef");
    printf("  %d événements, au pire %lld µs (%d à plus de 900 µs ; sur le moment : %lld µs) ; %u paquets, "
           "%u états entiers, %u sauts, %u en retard, %u recalages\n", n, (long long)pire, mir_hors, (long long)pire_moment,
           paquets, etats, membre.mir.sauts, membre.mir.tard, membre.mir.recalages);
    seq_ensemble(ENS_SEUL);
    VERIFIER(seq_role() == ENS_SEUL && !seq_joue(), "le miroir quitté joue");
    ens_box = false;
}

// Le chef et un miroir simulé, de paquet en paquet : ce que le chef envoie
// arrive (sauf « perdu »), sa réponse revient. Rend le nombre de paquets.
static int mir_echanger(ens_t *chef, ens_t *m, uint64_t *t, int fois, bool perdu)
{
    int np = 0;
    static uint8_t pq[MIR_PAQUET];
    for (int i = 0; i < fois; i++)
    {
        *t += HORLOGE_BUS / 1000;
        uint8_t patchs[NB_PISTES * NB_PARAMS] = { 0 }, sq[SEQ_MIROIR_ETAT] = { 0 };
        chef->vue_n++;
        ens_miroir_etat(chef, *t, patchs, sq);
        int n = ens_miroir_paquet(chef, 1, *t, pq);
        if (!n || perdu)
            continue;
        np++;
        if (ens_miroir_recevoir(m, pq, n, *t + 100))
        {
            uint8_t r[ENS_TAILLE_MEMBRE];
            int nr = ens_trame_membre_a(m, r, 0);
            ens_recevoir_membre(chef, 1, r, nr, *t + 200);
        }
    }
    return np;
}

static void essai_miroir_protocole(void)
{
    titre("miroir : l'état entier à l'arrivée, un saut reçu deux fois, le flot débordé, un chef qui repart");
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    static ens_t chef, v;
    ens_preparer(ENS_SEUL);
    ens_o[0] = ens_o[1] = moteur_trames_sorties();
    ens_b[0] = 5000000000LL;
    ens_b[1] = 9000000000LL;
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&v, &P, &hm, "Tel", 0x7E1E);
    ens_mener(&chef, true);
    ens_associes(&chef, 1 << 1);
    v.role = ENS_MEMBRE;
    v.par_box = true;
    v.mir.voulu = v.mir.a_recaler = v.mir.virtuel = true;
    uint64_t t = 7000000000ULL;
    uint8_t r[ENS_TAILLE_MEMBRE];
    int nr = ens_trame_membre(&v, r);
    VERIFIER(nr <= ENS_TAILLE_MEMBRE && (r[30] & 3) == 3, "la réponse d'un miroir : %d octets, %02X", nr, r[30]);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    VERIFIER(ens_nb_miroirs(&chef) == 1 && chef.membres[1].recaler, "le chef ne voit pas son miroir");
    VERIFIER(ens_nb_miroirs_sonores(&chef) == 1 && !chef.membres[1].sourd, "un miroir qui joue, compté sourd");
    // Un miroir sourd (la box) : toujours un miroir, mais Son ici ne le compte pas.
    v.mir.sourd = true;
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    VERIFIER((r[30] & 4) && ens_nb_miroirs(&chef) == 1 && ens_nb_miroirs_sonores(&chef) == 0,
             "le miroir sourd : %02X, %d miroirs, %d sonores", r[30], ens_nb_miroirs(&chef),
             ens_nb_miroirs_sonores(&chef));
    v.mir.sourd = false;
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    VERIFIER(ens_nb_miroirs_sonores(&chef) == 1, "redevenu sonore");
    int np = mir_echanger(&chef, &v, &t, 20, false);
    VERIFIER(v.mir.pret && v.mir.sauts == 1 && !v.mir.a_recaler && chef.mir.etats == 1 && !chef.membres[1].saut,
             "l'état entier en %d paquets : prêt %d, %u sauts, %u états", np, v.mir.pret, v.mir.sauts, chef.mir.etats);
    VERIFIER(chef.membres[1].recu == chef.mir.ecrit && v.mir.recu == chef.mir.ecrit, "reçu %u, écrit %u",
             v.mir.recu, chef.mir.ecrit);
    VERIFIER(mir_echanger(&chef, &v, &t, 20, false) == 0, "le chef envoie sans rien de nouveau");

    // Le saut redit (le premier paquet, encore) : rien ne se refait.
    chef.membres[1].saut = true;
    chef.membres[1].saut_o = v.mir.saut_o;
    chef.membres[1].envoye = v.mir.saut_o;
    chef.membres[1].t_paquet = 0;
    uint32_t recu = v.mir.recu;
    mir_echanger(&chef, &v, &t, 5, false);
    VERIFIER(v.mir.sauts == 1 && v.mir.recu == recu && !chef.membres[1].saut, "le même saut refait : %u sauts",
             v.mir.sauts);

    // Des décisions, sans qu'il réponde : le flot les garde ; au-delà de
    // MIR_FLOT, le chef ne peut plus les lui renvoyer : l'état entier.
    seq_miroir_t m = { SEQ_M_ON, 1, 60, 100, true, 0, 0, 0 };
    for (int i = 0; i < 300; i++)
        ens_miroir_decision(&chef, &m);
    mir_echanger(&chef, &v, &t, 40, true);
    VERIFIER(!chef.membres[1].recaler && chef.mir.etats == 1, "le chef redit tout trop tôt");
    for (int i = 0; i < MIR_FLOT / 22; i++)
        ens_miroir_decision(&chef, &m);
    mir_echanger(&chef, &v, &t, 40, true);
    mir_echanger(&chef, &v, &t, 40, false);
    VERIFIER(chef.mir.etats == 2 && v.mir.sauts == 2 && v.mir.pret && v.mir.recu == chef.mir.ecrit,
             "le flot débordé : %u états, %u sauts, prêt %d", chef.mir.etats, v.mir.sauts, v.mir.pret);

    // Le chef repart (un autre flot) : le miroir le dit, le chef lui redit tout.
    uint16_t id = chef.mir.id;
    t += HORLOGE_BUS;
    ens_mener(&chef, true);
    ens_associes(&chef, 1 << 1);
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    mir_echanger(&chef, &v, &t, 1, false);      // le nouveau flot
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    mir_echanger(&chef, &v, &t, 20, false);
    VERIFIER(chef.mir.id != id && v.mir.id_recu == chef.mir.id && v.mir.sauts == 3 && v.mir.pret,
             "un chef reparti : flot %04X (avant %04X), reçu %04X, %u sauts", chef.mir.id, id, v.mir.id_recu,
             v.mir.sauts);
    // Un miroir qui ne l'est plus : le chef ne lui envoie plus rien.
    v.mir.voulu = false;
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    ens_miroir_decision(&chef, &m);
    VERIFIER(ens_nb_miroirs(&chef) == 0 && mir_echanger(&chef, &v, &t, 5, false) == 0, "%d miroirs",
             ens_nb_miroirs(&chef));

    titre("miroir : 20 000 paquets abîmés, au hasard ou d'après de vrais, au miroir et au chef");
    // De vrais paquets : l'état entier et des décisions du chef.
    static uint8_t vrais[24][MIR_PAQUET];
    int nv[24], nb_vrais = 0;
    ens_preparer(ENS_SEUL);
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_mener(&chef, true);
    ens_associes(&chef, 1 << 1);
    ens_init(&v, &P, &hm, "Tel", 0x7E1E);
    v.role = ENS_MEMBRE;
    v.par_box = true;
    v.mir.voulu = v.mir.a_recaler = true;
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    for (int i = 0; i < 60 && nb_vrais < 24; i++)
    {
        t += HORLOGE_BUS / 1000;
        seq_miroir_t d = { (uint8_t)au_hasard(SEQ_M_NB), (uint8_t)au_hasard(8), (uint8_t)au_hasard(128),
                           (uint8_t)au_hasard(128), au_hasard(2), (uint32_t)au_hasard(100000), au_hasard(1000), 0 };
        ens_miroir_decision(&chef, &d);
        uint8_t patchs[NB_PISTES * NB_PARAMS], sq[SEQ_MIROIR_ETAT];
        for (int k = 0; k < (int)sizeof(patchs); k++)
            patchs[k] = (uint8_t)au_hasard(256);
        for (int k = 0; k < (int)sizeof(sq); k++)
            sq[k] = (uint8_t)au_hasard(256);
        chef.vue_n++;
        ens_miroir_etat(&chef, t, patchs, sq);
        nv[nb_vrais] = ens_miroir_paquet(&chef, 1, t, vrais[nb_vrais]);
        if (nv[nb_vrais])
            nb_vrais++;
    }
    static projet_t le_sien;
    projet_vide(&le_sien);
    seq_init(&le_sien);
    static ens_t membre;
    ens_init(&membre, &le_sien, &hm, "Tel", 0x7E1E);
    ens_rejoindre_miroir(&membre, "Laz");
    membre.cale = true;
    int mauvais = 0;
    static int16_t son[BLOC * 2];
    for (int essai = 0; essai < 20000; essai++)
    {
        static uint8_t b[MIR_PAQUET + 8];
        int len;
        if (essai % 3 == 0)
        {
            len = (int)au_hasard(sizeof(b));
            for (int i = 0; i < len; i++)
                b[i] = (uint8_t)au_hasard(256);
            if (au_hasard(2) && len > 3)
            {
                b[0] = 'T';
                b[1] = 'M';
                b[2] = 1;
            }
        }
        else
        {
            int k = (int)au_hasard((uint32_t)nb_vrais);
            len = nv[k];
            memcpy(b, vrais[k], (size_t)len);
            if (essai % 3 == 2)
                for (int c = 1 + (int)au_hasard(12); c > 0; c--)
                    b[au_hasard((uint32_t)len)] = (uint8_t)au_hasard(256);
        }
        ens_miroir_recevoir(&membre, b, len, 9000000000ULL + (uint64_t)essai * 30000);
        ens_recevoir_membre(&chef, (int)au_hasard(20) - 2, b, len, t + (uint64_t)essai);
        if (essai % 16 == 0)
            moteur_rendre(son, BLOC);
        bool ok = projet_dans_ses_bornes(&le_sien) && seq_scene_jouee() >= 0 && seq_scene_jouee() < NB_SCENES
                  && seq_accord() >= 0 && seq_accord() < NB_ACCORDS && seq_solo_cible() >= -1
                  && seq_solo_cible() < NB_COUPURES && seq_scene_en_attente() >= SCENE_AUCUNE
                  && seq_scene_en_attente() <= SCENE_FIN;
        for (int pi = 0; pi <= PISTE_BATTERIE; pi++)
            ok = ok && seq_pas(pi) >= -1 && seq_pas(pi) < PAS_MAX;
        const uint8_t *vue = ens_miroir_vue(&membre);
        ok = ok && (!vue || (vue >= membre.mir.etat && vue + ENS_VUE <= membre.mir.etat + MIR_ETAT));
        if (!ok)
            mauvais++;
    }
    VERIFIER(mauvais == 0, "%d fois un projet ou un état du Live hors de ses bornes", mauvais);
    VERIFIER(membre.mir.recus > 5000, "%u paquets lus", membre.mir.recus);
    seq_ensemble(ENS_SEUL);
}

// Le paquet que le chef enverrait maintenant (sans le livrer) ; un paquet
// livré au miroir, et sa réponse au chef.
static int mir_paquet_chef(ens_t *chef, uint64_t t, uint8_t *pq)
{
    uint8_t patchs[NB_PISTES * NB_PARAMS] = { 0 }, sq[SEQ_MIROIR_ETAT] = { 0 };
    ens_miroir_etat(chef, t, patchs, sq);
    return ens_miroir_paquet(chef, 1, t, pq);
}

static void mir_livrer(ens_t *chef, ens_t *m, const uint8_t *pq, int n, uint64_t t)
{
    if (n && ens_miroir_recevoir(m, pq, n, t + 100))
    {
        uint8_t r[ENS_TAILLE_MEMBRE];
        int nr = ens_trame_membre_a(m, r, 0);
        ens_recevoir_membre(chef, 1, r, nr, t + 200);
    }
}

// Ce qui faisait perdre des notes au miroir, paquet par paquet : un paquet
// perdu, ou dépassé par le suivant (le miroir le jetait : un trou, que le
// chef ne reprenait qu'après son délai) ; un paquet de saut retardé, arrivé
// après un saut plus récent (le miroir revenait en arrière dans le flot, où
// le chef ne le cherchait plus : sourd jusqu'à ce que le flot déborde) ; une
// demande de l'état entier d'avant un saut, arrivée après lui (un saut de
// plus : tout ce qui attendait oublié).
static void essai_miroir_pertes(void)
{
    titre("miroir : un paquet perdu ou dépassé, un vieux saut, une vieille demande : rien ne se perd");
    const ens_horloge_t hc = { ens_tops_chef, ens_trame_chef_de }, hm = { ens_tops_membre, ens_trame_membre_de };
    static ens_t chef, v;
    ens_preparer(ENS_SEUL);
    ens_o[0] = ens_o[1] = moteur_trames_sorties();
    ens_b[0] = 5000000000LL;
    ens_b[1] = 9000000000LL;
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_init(&v, &P, &hm, "Tel", 0x7E1E);
    ens_mener(&chef, true);
    ens_associes(&chef, 1 << 1);
    v.role = ENS_MEMBRE;
    v.par_box = true;
    v.mir.voulu = v.mir.a_recaler = v.mir.virtuel = true;
    uint64_t t = 7000000000ULL;
    uint8_t r[ENS_TAILLE_MEMBRE];
    int nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    mir_echanger(&chef, &v, &t, 20, false);
    VERIFIER(v.mir.pret && v.mir.recu == chef.mir.ecrit, "l'état entier : prêt %d, reçu %u, écrit %u", v.mir.pret,
             v.mir.recu, chef.mir.ecrit);

    // Des notes décidées en avance, un lot toutes les 10 ms. Le premier se
    // perd : le suivant le refait. Le troisième arrive après le quatrième :
    // le quatrième l'avait déjà refait.
    static uint8_t pq[8][MIR_PAQUET];
    int n[8];
    for (int i = 0; i < 4; i++)
    {
        seq_miroir_t d = { SEQ_M_ON, 1, (uint8_t)(60 + i), 100, true, 0, 0, 0 };
        ens_miroir_decision(&chef, &d);
        t += HORLOGE_BUS / 100;
        n[i] = mir_paquet_chef(&chef, t, pq[i]);
        VERIFIER(n[i], "le lot %d sans paquet", i);
        if (i == 1)
        {
            mir_livrer(&chef, &v, pq[1], n[1], t);
            VERIFIER(v.mir.recu == chef.mir.ecrit, "un paquet perdu : le miroir a reçu %u, le chef a écrit %u",
                     v.mir.recu, chef.mir.ecrit);
        }
    }
    mir_livrer(&chef, &v, pq[3], n[3], t);
    mir_livrer(&chef, &v, pq[2], n[2], t);
    VERIFIER(v.mir.recu == chef.mir.ecrit && chef.membres[1].recu == chef.mir.ecrit,
             "un paquet dépassé : le miroir a reçu %u, le chef a écrit %u", v.mir.recu, chef.mir.ecrit);

    // Un saut (des décisions perdues chez le chef) : son premier paquet est
    // retardé, le chef le redit, le miroir le fait. Puis un autre saut.
    // Le premier paquet arrive enfin : un saut d'avant, rien ne se refait.
    ens_miroir_perte(&chef);
    t += HORLOGE_BUS / 1000;
    int nv = mir_paquet_chef(&chef, t, pq[4]);
    VERIFIER(nv && (pq[4][3] & 1), "le premier paquet d'un saut : %d octets, drapeaux %02X", nv, pq[4][3]);
    mir_echanger(&chef, &v, &t, 10, true);
    mir_echanger(&chef, &v, &t, 40, false);
    uint32_t sauts = v.mir.sauts;
    VERIFIER(sauts == 2 && !chef.membres[1].saut && v.mir.recu == chef.mir.ecrit, "le saut redit : %u sauts",
             v.mir.sauts);
    ens_miroir_perte(&chef);
    mir_echanger(&chef, &v, &t, 20, false);
    VERIFIER(v.mir.sauts == 3 && v.mir.recu == chef.mir.ecrit, "un autre saut : %u sauts", v.mir.sauts);
    mir_livrer(&chef, &v, pq[4], nv, t);
    seq_miroir_t d = { SEQ_M_ON, 1, 72, 100, true, 0, 0, 0 };
    for (int i = 0; i < 5; i++)
    {
        ens_miroir_decision(&chef, &d);
        mir_echanger(&chef, &v, &t, 10, false);
    }
    VERIFIER(v.mir.sauts == 3 && v.mir.recu == chef.mir.ecrit,
             "le vieux saut : %u sauts, le miroir a reçu %u, le chef a écrit %u", v.mir.sauts, v.mir.recu,
             chef.mir.ecrit);

    // Le miroir demande l'état entier ; le chef le lui dit. Sa demande, en
    // retard, arrive encore : pas un saut de plus.
    v.mir.a_recaler = true;
    nr = ens_trame_membre(&v, r);
    uint8_t vieille[ENS_TAILLE_MEMBRE];
    memcpy(vieille, r, sizeof(vieille));
    ens_recevoir_membre(&chef, 1, r, nr, t);
    mir_echanger(&chef, &v, &t, 20, false);
    uint32_t etats = chef.mir.etats;
    sauts = v.mir.sauts;
    VERIFIER(sauts == 4 && !v.mir.a_recaler && !chef.membres[1].saut, "la demande : %u sauts", v.mir.sauts);
    ens_recevoir_membre(&chef, 1, vieille, nr, t + 300);
    mir_echanger(&chef, &v, &t, 20, false);
    VERIFIER(chef.mir.etats == etats && v.mir.sauts == sauts && v.mir.recu == chef.mir.ecrit,
             "la vieille demande : %u états (avant %u), %u sauts", chef.mir.etats, etats, v.mir.sauts);
    // Une nouvelle demande, elle, est servie tout de suite ; celle d'un
    // miroir reparti de rien aussi, une fois passées les vieilles.
    v.mir.a_recaler = true;
    nr = ens_trame_membre(&v, r);
    ens_recevoir_membre(&chef, 1, r, nr, t);
    mir_echanger(&chef, &v, &t, 20, false);
    VERIFIER(chef.mir.etats == etats + 1 && v.mir.sauts == sauts + 1 && v.mir.recu == chef.mir.ecrit,
             "une nouvelle demande : %u états, %u sauts", chef.mir.etats, v.mir.sauts);
    ens_init(&v, &P, &hm, "Tel", 0x7E1E);
    v.role = ENS_MEMBRE;
    v.par_box = true;
    v.mir.voulu = v.mir.a_recaler = v.mir.virtuel = true;
    for (int i = 0; i < 100 && !v.mir.pret; i++)
    {
        t += HORLOGE_BUS / 100;
        nr = ens_trame_membre(&v, r);
        ens_recevoir_membre(&chef, 1, r, nr, t);
        mir_echanger(&chef, &v, &t, 1, false);
    }
    VERIFIER(v.mir.pret && v.mir.recu == chef.mir.ecrit && chef.mir.etats == etats + 2,
             "un miroir reparti de rien : prêt %d, %u états", v.mir.pret, chef.mir.etats);
    seq_ensemble(ENS_SEUL);
}

static void essai_miroir(void)
{
    const ens_ev_t ev[] = {
        { 500, EV_DEPART, 0 }, { 900, EV_VUE, 3 }, { 1500, EV_MAIN, 100 }, { 1700, EV_MAIN, 0 },
        { 2000, EV_FILTRE, 20 }, { 2300, EV_FILTRE, 90 }, { 2500, EV_PAS, 5 }, { 2600, EV_PAS, 6 },
        { 3000, EV_SCENE, 1 }, { 3500, EV_SOLO, PISTE_BASSE }, { 4000, EV_SOLO, -1 },
        { 4200, EV_ROULEMENT, 1 }, { 4600, EV_ROULEMENT, 0 }, { 5000, EV_TEMPO, 131 }, { 5200, EV_VUE, 9 },
        { 6000, EV_ARRET, 0 }, { 6500, EV_DEPART, 0 }, { 7000, EV_ACCORD, 4 }, { 8500, EV_ARRET, 0 },
    };
    const int nev = (int)(sizeof(ev) / sizeof(ev[0]));
    mir_scenario("miroir : le chef joue (hasard, main, filtre, pas, scène, solo, roulement, tempo, arrêts), "
                 "5 % de paquets perdus : le miroir fait de même, à la même heure",
                 ev, nev, 50, 5, 0, 0);
    mir_scenario("miroir : il arrive en pleine lecture, puis 0,6 s sans réseau : l'état entier, puis la suite",
                 ev, nev, 3200, 3, 7.4, 8.0);

    // Dans Delta : le téléphone calcule la console à 60 images par seconde
    // (une console en fait 59,83 : 0,29 % trop vite), et rate parfois une
    // image : 30 arrêts de 12 à 18 ms, au moins 50 ms l'un après l'autre.
    // Chacun recule l'heure du chef chez le miroir : il l'oubliait (rien ne
    // jouait le temps de la retrouver, 80 ms).
    graine_r = 0x0DE17A;
    emu_vitesse = 60 / 59.8261;
    emu_nb_arrets = 30;
    double a = 1.2;
    for (int i = 0; i < emu_nb_arrets; i++)
    {
        emu_arret_d[i] = (12000 + au_hasard(6001)) * 1e-6;
        emu_arret_de[i] = a + 0.05 + au_hasard(200000) * 1e-6;
        a = emu_arret_de[i] + emu_arret_d[i];
    }
    emu_actif = true;
    mir_scenario("miroir : dans un émulateur (Delta), à 60 images par seconde, 30 images ratées (12 à 18 ms) : "
                 "il suit l'heure du chef sans l'oublier, aucune note perdue",
                 ev, nev, 50, 5, 0, 0);
    emu_actif = false;
    mir_chef_muet = true;
    mir_scenario("miroir : le chef sans son ici, rien de calculé ; le miroir fait de même, à la même heure",
                 ev, nev, 50, 5, 0, 0);
    mir_chef_muet = false;
}

// Envoyer un projet : le chef et ses membres, reliés par une liaison
// simulée qui perd des paquets (en ‰), dans un sens et dans l'autre.

typedef struct
{
    envoi_t *v;
    int aid;
    int perte, perte_accuse;    // ‰
    bool fausser;               // le morceau qui lui complète l'envoi, faussé une fois
    bool parti;
} lien_t;

// Une milliseconde après l'autre, jusqu'à ce que le chef n'ait plus rien à
// envoyer ou au bout de max_ms. Rend les millisecondes passées.
static int envoi_simuler(envoi_t *chef, lien_t *b, int nb, uint64_t *t, int max_ms, int *paquets, int *rafale_max)
{
    static uint8_t buf[ENVOI_TAILLE_PAQUET], acc[ENVOI_TAILLE_ACCUSE];
    int ms = 0;
    for (; ms < max_ms && chef->actif; ms++)
    {
        *t += HORLOGE_BUS / 1000;
        uint16_t la = 0;
        for (int k = 0; k < nb; k++)
            if (!b[k].parti)
                la |= (uint16_t)(1u << b[k].aid);
        int n, aid, d_un_coup = 0;
        while ((n = envoi_paquet(chef, *t, la, &aid, buf)) > 0)
        {
            (*paquets)++;
            d_un_coup++;
            VERIFIER(n <= ENVOI_TAILLE_PAQUET && n > ENVOI_ENTETE, "un paquet de %d octets", n);
            lien_t *d = NULL;
            for (int k = 0; k < nb; k++)
                if (b[k].aid == aid)
                    d = &b[k];
            VERIFIER(d && !d->parti, "un paquet pour le membre %d, qui n'est pas là", aid);
            if (!d || (int)au_hasard(1000) < d->perte)
                continue;
            // Faussé quand il complète l'envoi (octet 4 : le morceau, 5 :
            // leur nombre) : le CRC le voit forcément. Plus tôt, son renvoi
            // (un accusé perdu) pourrait le remplacer avant la fin.
            if (d->fausser && d->v->r_actif
                && d->v->r_acquis == (((1u << buf[5]) - 1u) & ~(1u << buf[4])))
            {
                buf[ENVOI_ENTETE + 17] ^= 0x40;
                d->fausser = false;
            }
            int na = envoi_recevoir(d->v, buf, n, *t, "Laz", acc);
            VERIFIER(na == ENVOI_TAILLE_ACCUSE, "pas d'accusé (%d)", na);
            if ((int)au_hasard(1000) >= d->perte_accuse)
                envoi_accuse(chef, aid, acc, na, *t + HORLOGE_BUS / 2000);
        }
        if (d_un_coup > *rafale_max)
            *rafale_max = d_un_coup;
    }
    return ms;
}

static void essai_envoi(void)
{
    // Son propre hasard : un essai d'avant qui tire autrement ne le déplace
    // pas.
    graine_r = 0xBADC0FFE;
    titre("envoi d'un projet : deux membres, sans perte");
    static envoi_t chef, m1, m2, m3;
    static projet_t p, q;
    projet_defaut(&p);
    strcpy(p.nom, "Démo envoyée");
    p.tempo = 131;
    p.pistes[2].pas[40].on = 1;
    projet_detacher(&p, 2);         // deux progressions : le projet entier
    envoi_init(&chef);
    envoi_init(&m1);
    envoi_init(&m2);
    int nb = (int)((sizeof(projet_t) + ENVOI_MORCEAU - 1) / ENVOI_MORCEAU);
    VERIFIER(nb <= ENVOI_MORCEAUX_MAX, "%d morceaux", nb);
    uint64_t t = 5000000000ULL;
    envoi_projet(&chef, &p, 1 << 2 | 1 << 7, t);
    VERIFIER(chef.actif && chef.nb == nb && chef.membres[2].etat == ENVOI_EN_COURS && chef.membres[3].etat == ENVOI_RIEN,
             "l'envoi ne part pas");
    lien_t b[3] = { { &m1, 2, 0, 0, false, false }, { &m2, 7, 0, 0, false, false }, { &m3, 9, 0, 0, false, false } };
    int paquets = 0, rafale = 0;
    int ms = envoi_simuler(&chef, b, 2, &t, 10000, &paquets, &rafale);
    VERIFIER(!chef.actif && chef.membres[2].etat == ENVOI_RECU && chef.membres[7].etat == ENVOI_RECU,
             "pas reçu : %d, %d (%d ms)", chef.membres[2].etat, chef.membres[7].etat, ms);
    VERIFIER(paquets == 2 * nb, "%d paquets pour %d morceaux à deux membres", paquets, nb);
    VERIFIER(rafale <= ENVOI_RAFALE && ms <= 2 * nb * ENVOI_ECART_MS + 5, "%d ms, %d paquets d'un coup", ms, rafale);
    VERIFIER(m1.pret && m2.pret && m1.recus == 1 && strcmp(m1.de, "Laz") == 0, "les membres n'ont pas le projet");
    VERIFIER(memcmp(&m1.recu, &p, sizeof(p)) == 0 && memcmp(&m2.recu, &p, sizeof(p)) == 0,
             "le projet reçu n'est pas celui envoyé");
    printf("  %d morceaux de %d octets, %d paquets, %d ms\n", nb, ENVOI_MORCEAU, paquets, ms);

    titre("envoi d'un projet : 30 % des paquets et des accusés perdus, un morceau faussé, un membre qui part");
    envoi_init(&m1);
    envoi_init(&m2);
    envoi_init(&m3);
    envoi_oublier(&m1);
    p.tempo = 97;
    strcpy(p.nom, "Perdu en route");
    envoi_projet(&chef, &p, 1 << 2 | 1 << 7 | 1 << 9, t);
    lien_t c[3] = { { &m1, 2, 300, 300, false, false }, { &m2, 7, 300, 300, true, false }, { &m3, 9, 300, 0, false, false } };
    paquets = rafale = 0;
    // Le troisième part en route : au plus tôt à 40 ms, quand il a un
    // morceau (ses quatre ou cinq premiers peuvent être tous perdus).
    ms = envoi_simuler(&chef, c, 3, &t, 40, &paquets, &rafale);
    while (!m3.r_acquis && ms < 400)
        ms += envoi_simuler(&chef, c, 3, &t, 4, &paquets, &rafale);
    VERIFIER(envoi_morceaux(&chef, 9) < nb, "le troisième a tout reçu en %d ms", ms);
    {
        int r3, n3;
        VERIFIER(envoi_arrive(&m3, t, &r3, &n3) && r3 > 0 && r3 < nb && n3 == nb, "le troisième reçoit : %d/%d", r3, n3);
        VERIFIER(!envoi_arrive(&m3, t + HORLOGE_BUS * 11 / 10, &r3, &n3), "plus rien n'arrive depuis 1,1 s");
    }
    c[2].parti = true;
    ms += envoi_simuler(&chef, c, 3, &t, 10000, &paquets, &rafale);
    VERIFIER(!chef.actif && chef.membres[2].etat == ENVOI_RECU && chef.membres[7].etat == ENVOI_RECU
                 && chef.membres[9].etat == ENVOI_PERDU,
             "états %d %d %d (%d ms)", chef.membres[2].etat, chef.membres[7].etat, chef.membres[9].etat, ms);
    VERIFIER(ms < 3000, "%d ms pour un projet avec 30 %% de pertes", ms);
    VERIFIER(m2.crc_faux == 1 && m2.recus == 1, "le morceau faussé : %u CRC faux, %u reçus", m2.crc_faux, m2.recus);
    VERIFIER(m1.pret && m2.pret && !m3.pret && memcmp(&m1.recu, &p, sizeof(p)) == 0
                 && memcmp(&m2.recu, &p, sizeof(p)) == 0,
             "le projet reçu malgré les pertes n'est pas le bon");
    printf("  %d paquets, %d ms\n", paquets, ms);

    titre("envoi d'un projet : un tour envoie au moins 4 paquets, ce qui manque repart chacun à son tour");
    {
        // Il manque deux morceaux (5 et 9) au membre : 5, 9, 5, 9, puis
        // l'attente des accusés ; le 9 accusé, le 5 seul repart 4 fois.
        static uint8_t buf[ENVOI_TAILLE_PAQUET];
        envoi_projet(&chef, &p, 1 << 2, t);
        chef.membres[2].acquis = ((1u << nb) - 1u) & ~(1u << 5 | 1u << 9);
        int ordre[16], quand[16], np = 0, aid = 0;
        for (int k = 1; k <= 500 && np < 16; k++)
        {
            uint64_t tk = t + (uint64_t)k * HORLOGE_BUS / 1000;
            if (k == 300)
            {
                // Un accusé : il a le 9.
                static uint8_t acc[ENVOI_TAILLE_ACCUSE] = { 'T', 'Q', 2 };      // la version de l'envoi (envoi.c)
                acc[3] = chef.numero;
                acc[4] = (uint8_t)chef.taille;
                acc[5] = (uint8_t)(chef.taille >> 8);
                for (int o = 0; o < 4; o++)
                    acc[6 + o] = (uint8_t)(chef.crc >> 8 * o);
                uint32_t a = chef.membres[2].acquis | 1u << 9;
                acc[10] = (uint8_t)a;
                acc[11] = (uint8_t)(a >> 8);
                acc[13] = (uint8_t)(a >> 16);
                acc[14] = (uint8_t)(a >> 24);
                envoi_accuse(&chef, 2, acc, sizeof(acc), tk);
            }
            while (np < 16 && envoi_paquet(&chef, tk, 1 << 2, &aid, buf) > 0)
            {
                ordre[np] = buf[4];
                quand[np++] = k;
            }
        }
        VERIFIER(np == 12 && ordre[0] == 5 && ordre[1] == 9 && ordre[2] == 5 && ordre[3] == 9,
                 "%d paquets : %d %d %d %d", np, ordre[0], ordre[1], ordre[2], ordre[3]);
        VERIFIER(quand[3] - quand[0] <= 3 * ENVOI_ECART_MS && quand[4] - quand[3] >= ENVOI_TOUR_MS
                     && quand[4] - quand[3] <= ENVOI_TOUR_MS + 1,
                 "le tour : %d à %d ms, le suivant à %d ms", quand[0], quand[3], quand[4]);
        VERIFIER(ordre[4] == 5 && ordre[5] == 9 && ordre[6] == 5 && ordre[7] == 9 && ordre[8] == 5 && ordre[9] == 5
                     && ordre[10] == 5 && ordre[11] == 5 && quand[8] > 300 && quand[8] - quand[7] >= ENVOI_TOUR_MS,
                 "après l'accusé du 9 : %d %d %d %d à %d ms", ordre[8], ordre[9], ordre[10], ordre[11], quand[8]);
        envoi_arreter(&chef);
    }

    titre("envoi d'un projet : 19 morceaux à deux progressions, 16 tout en A, qu'une DS d'avant lit ; une DS plus vieille ne lit pas ces "
          "paquets");
    {
        static uint8_t buf[ENVOI_TAILLE_PAQUET], acc[ENVOI_TAILLE_ACCUSE];
        int aid = 0;
        envoi_projet(&chef, &p, 1 << 2, t);
        VERIFIER(chef.nb == 19 && chef.taille == 4312 && ENVOI_TAILLE_PAQUET == ENS_TAILLE_CHEF,
                 "%d morceaux pour %d octets, des paquets de %d", chef.nb, chef.taille, ENVOI_TAILLE_PAQUET);
        int n = envoi_paquet(&chef, t + HORLOGE_BUS, 1 << 2, &aid, buf);
        VERIFIER(n == ENVOI_TAILLE_PAQUET && buf[2] == 2 && envoi_sorte(buf, n) == PAQUET_MORCEAU, "un paquet de %d octets", n);
        // Les paquets d'avant (version 1, des morceaux de 200 octets) ne sont
        // plus des morceaux ni des accusés : rien n'en est pris.
        buf[2] = 1;
        envoi_init(&m3);
        VERIFIER(envoi_sorte(buf, n) == PAQUET_AUTRE && envoi_recevoir(&m3, buf, n, t, "Chef", acc) == 0 && !m3.r_actif,
                 "un morceau de la version 1 est pris");
        envoi_arreter(&chef);
        projet_defaut(&q);
        envoi_projet(&chef, &q, 1 << 2, t);
        VERIFIER(chef.nb == 16 && chef.taille == TAILLE_V10 && chef.octets[4] == 10, "tout en A : %d morceaux, version %d", chef.nb,
                 chef.octets[4]);
        envoi_arreter(&chef);

        // Un chef d'avant les progressions : son projet de la version 10, en 16 morceaux. Le membre le prend ; l'accusé dit
        // les 16 là où ce chef les lit, et le reste est nul.
        static uint8_t v10[sizeof(projet_t)];
        memcpy(v10, &q, sizeof(q));
        projet_a_ecrire(v10);
        const uint32_t crc = envoi_crc(v10, TAILLE_V10);
        envoi_init(&m3);
        int na = 0;
        for (int i = 0; i < 16; i++)
        {
            const int l = i < 15 ? ENVOI_MORCEAU : TAILLE_V10 - 15 * ENVOI_MORCEAU;
            const uint8_t entete[ENVOI_ENTETE] = { 'T', 'P', 2, 7, (uint8_t)i, 16, TAILLE_V10 & 255, TAILLE_V10 >> 8,
                                                   (uint8_t)crc, (uint8_t)(crc >> 8), (uint8_t)(crc >> 16), (uint8_t)(crc >> 24) };
            memcpy(buf, entete, sizeof(entete));
            memcpy(buf + ENVOI_ENTETE, v10 + i * ENVOI_MORCEAU, (size_t)l);
            na = envoi_recevoir(&m3, buf, ENVOI_ENTETE + l, t, "Chef", acc);
        }
        VERIFIER(na == ENVOI_TAILLE_ACCUSE && m3.pret && acc[10] == 255 && acc[11] == 255 && acc[12] == ENVOI_RECU && !acc[13]
                 && !acc[14] && !acc[15], "l'envoi d'un chef d'avant : prêt %d, état %d", m3.pret, acc[12]);
        VERIFIER(!memcmp(&m3.recu, &q, sizeof(q)), "l'envoi d'un chef d'avant n'est pas son projet");
    }

    titre("envoi d'un projet : un membre muet est abandonné, un membre revenu le reçoit");
    envoi_init(&m1);
    envoi_projet(&chef, &p, 1 << 2, t);
    lien_t muet[1] = { { &m1, 2, 1000, 1000, false, false } };
    paquets = rafale = 0;
    ms = envoi_simuler(&chef, muet, 1, &t, 20000, &paquets, &rafale);
    VERIFIER(!chef.actif && chef.membres[2].etat == ENVOI_PERDU && ms >= ENVOI_ABANDON_MS && ms <= ENVOI_ABANDON_MS + 10,
             "abandonné après %d ms (état %d)", ms, chef.membres[2].etat);
    VERIFIER(paquets < 4 * nb * ENVOI_ABANDON_MS / ENVOI_TOUR_MS, "%d paquets pour un membre muet", paquets);
    // Un accusé qui montre un progrès : l'envoi reprend pour lui.
    {
        static uint8_t buf[ENVOI_TAILLE_PAQUET], acc[ENVOI_TAILLE_ACCUSE];
        envoi_t *v = &chef;
        int n = 0;
        // Le premier morceau, tel que le chef l'enverrait.
        v->membres[2].etat = ENVOI_EN_COURS;
        v->membres[2].t_progres = t;
        v->membres[2].envoyes = 0;
        v->actif = true;
        v->t_cadence = 0;
        int aid = 0;
        n = envoi_paquet(v, t, 1 << 2, &aid, buf);
        VERIFIER(n > 0 && aid == 2, "pas de paquet (%d, %d)", n, aid);
        v->membres[2].etat = ENVOI_PERDU;
        v->actif = false;
        int na = envoi_recevoir(&m1, buf, n, t, "Laz", acc);
        envoi_accuse(v, 2, acc, na, t);
        VERIFIER(v->actif && v->membres[2].etat == ENVOI_EN_COURS, "revenu : état %d", v->membres[2].etat);
        lien_t r[1] = { { &m1, 2, 0, 0, false, false } };
        envoi_simuler(&chef, r, 1, &t, 10000, &paquets, &rafale);
        VERIFIER(m1.pret && chef.membres[2].etat == ENVOI_RECU, "le membre revenu n'a pas le projet");
    }

    titre("envoi d'un projet : un nouveau remplace l'ancien, un morceau d'avant ne change rien");
    {
        static uint8_t ancien[ENVOI_TAILLE_PAQUET], acc[ENVOI_TAILLE_ACCUSE];
        envoi_init(&m1);
        strcpy(p.nom, "Premier");
        envoi_projet(&chef, &p, 1 << 2, t);
        int aid, n0 = envoi_paquet(&chef, t + HORLOGE_BUS, 1 << 2, &aid, ancien);
        lien_t r[1] = { { &m1, 2, 0, 0, false, false } };
        paquets = rafale = 0;
        envoi_simuler(&chef, r, 1, &t, 10000, &paquets, &rafale);
        VERIFIER(m1.pret && strcmp(m1.recu.nom, "Premier") == 0 && m1.recus == 1, "le premier : « %s »", m1.recu.nom);
        q = p;
        strcpy(q.nom, "Second");
        q.swing = 60;
        envoi_projet(&chef, &q, 1 << 2, t);
        // Le second, à moitié : le premier attend toujours.
        envoi_simuler(&chef, r, 1, &t, 12, &paquets, &rafale);
        VERIFIER(m1.pret && strcmp(m1.recu.nom, "Premier") == 0 && m1.r_actif, "à moitié : « %s »", m1.recu.nom);
        envoi_simuler(&chef, r, 1, &t, 10000, &paquets, &rafale);
        VERIFIER(m1.pret && strcmp(m1.recu.nom, "Second") == 0 && m1.recu.swing == 60 && m1.recus == 2,
                 "le second : « %s »", m1.recu.nom);
        envoi_oublier(&m1);
        // Un morceau du premier, en retard : rien ne change ; un morceau du
        // second renvoyé : accusé, sans le reprendre.
        envoi_recevoir(&m1, ancien, n0, t, "Laz", acc);
        VERIFIER(!m1.pret && m1.recus == 2, "un morceau d'avant a changé le projet reçu");
        static uint8_t buf[ENVOI_TAILLE_PAQUET];
        chef.membres[2].etat = ENVOI_EN_COURS;
        chef.membres[2].acquis = 0;
        chef.membres[2].envoyes = 0;
        chef.membres[2].t_progres = t;
        chef.actif = true;
        int n = envoi_paquet(&chef, t + HORLOGE_BUS, 1 << 2, &aid, buf);
        int na = envoi_recevoir(&m1, buf, n, t, "Laz", acc);
        envoi_accuse(&chef, 2, acc, na, t + HORLOGE_BUS);
        VERIFIER(!m1.pret && m1.recus == 2 && chef.membres[2].etat == ENVOI_RECU,
                 "un morceau renvoyé : prêt %d, %u reçus, état %d", m1.pret, m1.recus, chef.membres[2].etat);
    }

    titre("envoi d'un projet : illisible (une version plus récente), dit au chef");
    envoi_init(&m1);
    q = p;
    q.version = PROJET_VERSION + 1;
    envoi_projet(&chef, &q, 1 << 2, t);
    lien_t r[1] = { { &m1, 2, 0, 0, false, false } };
    paquets = rafale = 0;
    envoi_simuler(&chef, r, 1, &t, 10000, &paquets, &rafale);
    VERIFIER(!m1.pret && m1.illisibles == 1 && chef.membres[2].etat == ENVOI_ILLISIBLE && !chef.actif,
             "illisible : prêt %d, état %d", m1.pret, chef.membres[2].etat);

    titre("envoi d'un projet : des paquets au hasard ne font rien");
    {
        static uint8_t buf[300], acc[ENVOI_TAILLE_ACCUSE];
        envoi_init(&m1);
        envoi_projet(&chef, &p, 1 << 2, t);
        envoi_membre_t avant = chef.membres[2];
        for (int k = 0; k < 20000; k++)
        {
            int n = (int)au_hasard(sizeof(buf));
            for (int i = 0; i < n; i++)
                buf[i] = (uint8_t)au_hasard(256);
            if (n >= 3 && au_hasard(2))
            {
                buf[0] = 'T';
                buf[1] = au_hasard(2) ? 'P' : 'Q';
                buf[2] = 1;
                if (n > 7 && au_hasard(2))
                {
                    buf[5] = (uint8_t)au_hasard(20);
                    buf[6] = (uint8_t)au_hasard(256);
                    buf[7] = (uint8_t)au_hasard(14);
                }
            }
            int na = envoi_recevoir(&m1, buf, n, t, "?", acc);
            VERIFIER(na == 0 || na == ENVOI_TAILLE_ACCUSE, "un accusé de %d octets", na);
            envoi_accuse(&chef, 1 + (int)au_hasard(ENS_MEMBRES_MAX + 2) - 1, buf, n, t);
        }
        VERIFIER(!m1.pret && m1.recus == 0 && memcmp(&avant, &chef.membres[2], sizeof(avant)) == 0,
                 "des paquets au hasard ont changé l'envoi");
        uint8_t tk[ENS_TAILLE_CHEF] = { 'T', 'K', 1 };
        VERIFIER(envoi_sorte(tk, sizeof(tk)) == PAQUET_ENSEMBLE && envoi_sorte(tk, 2) == PAQUET_AUTRE,
                 "une trame de l'ensemble n'est pas reconnue");
        VERIFIER(envoi_crc((const uint8_t *)"123456789", 9) == 0xCBF43926u, "CRC-32 : %08X",
                 envoi_crc((const uint8_t *)"123456789", 9));
    }
}

// Pour écouter les préréglages (« ./essais prereglages ») : un fichier par
// préréglage dans essais/prereglages/, sur la même phrase (un arpège montant,
// puis l'accord tenu et sa relâche) en C3, en C1 pour les basses, avec de
// l'écho.
static void ecrire_prereglages(void)
{
    mkdir("prereglages", 0755);
    int basses = prereglage_nomme("Basse ronde"), claviers = prereglage_nomme("Pluck");
    // Des blocs entiers (rendre() calcule BLOC trames à la fois)
    const int noire = FREQ_ECH / 4, tenue = 200 * BLOC, accord = FREQ_ECH * 5 / 4, queue = FREQ_ECH * 2;
    const int trames = 4 * noire + accord + queue;
    int16_t *son = malloc((size_t)trames * 4);
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        synthe_init();
        synthe_echo(TRAMES_MS(375), 45, 64);
        synthe_patch(0, &PREREGLAGES[i].patch);
        int base = i >= basses && i < claviers ? 36 : 60, t = 0;
        static const int ARPEGE[4] = { 0, 4, 7, 12 };
        for (int k = 0; k < 4; k++)
        {
            synthe_note_on(0, base + ARPEGE[k], 100);
            rendre(tenue, son + t * 2);
            synthe_note_off(0, base + ARPEGE[k]);
            rendre(noire - tenue, son + (t + tenue) * 2);
            t += noire;
        }
        for (int k = 0; k < 3; k++)
            synthe_note_on(0, base + ARPEGE[k], 100);
        rendre(accord, son + t * 2);
        t += accord;
        synthe_relacher_tout();
        rendre(queue, son + t * 2);
        char fichier[FICHIER_MAX], chemin[64];
        projet_fichier_de(PREREGLAGES[i].nom, fichier);
        snprintf(chemin, sizeof(chemin), "prereglages/%02d_%s.wav", i + 1, fichier);
        ecrire_wav(chemin, son, trames);
    }
    free(son);
    printf("%d préréglages écrits dans essais/prereglages/\n", NB_PREREGLAGES);
}

// Pour l'oreille (« ./essais tekno ») : quatre projets de tekno, chacun
// recopié de quatre mesures précises d'un morceau de hardtek. Rien n'y est
// inventé : chaque son et sa place viennent d'un relevé de ces mesures (le
// niveau de 27 bandes d'un tiers d'octave par huitième de double croche, les
// raies du spectre là où un son joue seul, le kick moyen du morceau), comparé
// au même relevé du rendu. Écrit essais/tekno-1.sds à tekno-4.sds (les
// fichiers des projets, à copier dans takotakt/projets/ de la carte) et
// essais/tekno-1.wav à tekno-4.wav (huit mesures de chacun : deux tours).
//
// Les morceaux ne sont pas au diapason : chaque son accordé l'est au centième
// (patch_tekno : l'oscillateur 2 seul, désaccordé). Ce que chaque projet
// contient est dit dans projet_tekno, son par son, avec ce qui a été mesuré.
// Sur leurs quatre mesures, l'écart moyen du rendu au morceau (pondéré par le
// niveau) est de 2,5 dB, 1,4 dB, 3,0 dB et 2,2 dB.
#define NB_TEKNO 4

static void note_tekno(piste_t *pi, int i, int val, int vel, int duree)
{
    pi->pas[i].on = 1;
    pi->pas[i].val = (uint8_t)val;
    pi->pas[i].vel = (uint8_t)vel;
    pi->pas[i].duree = (uint8_t)duree;
}

static void frappe_tekno(batterie_t *b, int fut, int i, int vel, int frappes)
{
    b->pas[fut][i].on = 1;
    b->pas[fut][i].vel = (uint8_t)vel;
    b->pas[fut][i].duree = (uint8_t)frappes;
}

static void fut_tekno(batterie_t *b, int fut, int modele, int accord, int declin, int timbre, int volume)
{
    b->modele[fut] = (uint8_t)modele;
    b->son[fut][SON_ACCORD] = (uint8_t)accord;
    b->son[fut][SON_DECLIN] = (uint8_t)declin;
    b->son[fut][SON_TIMBRE] = (uint8_t)timbre;
    b->son[fut][SON_VOLUME] = (uint8_t)volume;
}

// Un patch nu, où tout est dit : l'oscillateur 2 seul (c'est lui qu'on accorde
// au centième : les morceaux ne sont pas au diapason), filtre grand ouvert,
// enveloppe en porte (plein tant que la note dure, coupé en 4 ms), une voix,
// ni écho, ni LFO. Ce que le son a de plus s'écrit après.
static uint8_t *patch_tekno(piste_t *pi, int forme, int centiemes, int volume)
{
    uint8_t *s = pi->patch.p;
    memset(s, 0, NB_PARAMS);
    s[P_FORME1] = s[P_FORME2] = (uint8_t)forme;
    s[P_DEMITONS] = 24;
    s[P_DESACCORD] = (uint8_t)(50 + centiemes);
    s[P_MIX] = 127;
    s[P_JEU] = 1;
    s[P_COUPURE] = 127;
    s[P_ENV_FILTRE] = 64;
    s[P_FS] = 127;
    s[P_AS] = 127;
    s[P_AR] = 20;
    s[P_VOLUME] = (uint8_t)volume;
    s[P_PAN] = 64;
    s[P_ENV_MOD] = 64;
    s[P_ECART] = 40;
    return s;
}

static void projet_tekno(projet_t *p, int quel)
{
    static const struct { const char *nom; uint16_t tempo; uint8_t fond, qualite; } QUI[NB_TEKNO] =
    {
        { "Tekno 1", 163, 6, 0 },       // la fondamentale : celle du « ouin » (Fa#)
        { "Tekno 2", 177, 11, 1 },      // celle du kick et de la basse (Si)
        { "Tekno 3", 165, 5, 1 },       // celle de la basse (Fa)
        { "Tekno 4", 175, 4, 1 },       // celle de la basse (Mi)
    };
    quel = borner(quel, 0, NB_TEKNO - 1);
    projet_vide(p);
    strcpy(p->nom, QUI[quel].nom);
    p->tempo = QUI[quel].tempo;
    p->swing = SWING_DROIT;
    p->tonique = QUI[quel].fond;
    p->mode = QUI[quel].qualite;
    p->echo_temps = 3;
    p->echo_retour = 35;
    p->echo_niveau = 60;
    p->volume = 100;
    p->nb_accords = 1;
    p->accords[0].fond = QUI[quel].fond;
    p->accords[0].qualite = QUI[quel].qualite;
    p->accords[0].octave = 3;
    p->accords[0].duree = 4;
    batterie_t *b = &p->batterie;
    b->longueur = 64;
    piste_t *accords = &p->pistes[PISTE_ACCORDS], *basse = &p->pistes[PISTE_BASSE];
    piste_t *arpege = &p->pistes[PISTE_ARPEGE], *melodie = &p->pistes[PISTE_MELODIE];
    uint8_t *s;
    // Le kick à chaque temps, le charley à contretemps : les quatre.
    for (int t = 0; t < 16; t++)
    {
        frappe_tekno(b, FUT_KICK, t * 4, 127, 1);
        frappe_tekno(b, FUT_CHARLEY, t * 4 + 2, 110, 1);
    }
    switch (quel)
    {
        case 0:
        {
            // Le premier morceau, ses mesures 49 à 52 (de 1:10,8 à 1:16,7),
            // relevées pas à pas.
            fut_tekno(b, FUT_KICK, 4, 59, 125, 108, 100);       // Tek, 57 Hz, 772 ms : il tient tout le temps, le suivant le coupe
            fut_tekno(b, FUT_CAISSE, 1, 70, 40, 20, 80);        // Clap, bref : du bruit de 650 Hz à 2,6 kHz
            fut_tekno(b, FUT_CHARLEY, 4, 92, 70, 50, 84);       // Tek, autour de 6,9 kHz
            // Le kick fait aussi la basse : tenu jusqu'au suivant, ou coupé
            // net après deux doubles croches (une frappe de vélocité 1 le
            // coupe : elle rejoue le son 42 dB dessous). Mesure 2 : le 2e
            // temps coupé, puis trois kicks en 3 + 3 + 2 doubles croches, un
            // plus faible entre les deux premiers. Mesure 4 : un de plus avant
            // le 2e temps, et les trois suivants coupés.
            #define COUPER(i) frappe_tekno(b, FUT_KICK, (i), 1, 1)
            COUPER(16 + 6);
            b->pas[FUT_KICK][16 + 12].on = 0;
            frappe_tekno(b, FUT_KICK, 16 + 10, 40, 1);
            frappe_tekno(b, FUT_KICK, 16 + 11, 127, 1);
            frappe_tekno(b, FUT_KICK, 16 + 14, 127, 1);
            frappe_tekno(b, FUT_KICK, 48 + 3, 127, 1);
            COUPER(48 + 6);
            COUPER(48 + 10);
            COUPER(48 + 14);
            #undef COUPER
            // La caisse (un bruit de médium) : sur les temps 2 et 4, et à
            // chaque contretemps, sous le charley. Le charley : à
            // contretemps, et 9 dB dessous sur la double croche d'après, aux
            // temps 1 et 3 ; plus fort à la fin des mesures paires.
            for (int t = 0; t < 16; t++)
                frappe_tekno(b, FUT_CAISSE, t * 4 + 2, 110, 1);
            for (int m = 0; m < 4; m++)
            {
                frappe_tekno(b, FUT_CAISSE, m * 16 + 4, 110, 1);
                frappe_tekno(b, FUT_CAISSE, m * 16 + 12, 110, 1);
                frappe_tekno(b, FUT_CHARLEY, m * 16 + 3, 39, 1);
                frappe_tekno(b, FUT_CHARLEY, m * 16 + 11, m == 1 ? 70 : (m == 3 ? 110 : 39), 1);
            }
            frappe_tekno(b, FUT_CHARLEY, 16 + 15, 110, 1);
            // Le bip : un carré en Mi (334 Hz, 21 centièmes au-dessus du
            // diapason), quatre doubles croches à cheval sur le début de la
            // phrase (deux avant, deux après). Le morceau l'alterne avec un
            // Ré toutes les quatre mesures : la boucle n'a que le Mi.
            s = patch_tekno(melodie, 1, 21, 60);
            s[P_JEU] = 2;
            s[P_FILTRE] = 2;
            s[P_COUPURE] = 62;
            s[P_AR] = 62;
            melodie->longueur = 64;
            note_tekno(melodie, 62, 64, 110, 3);
            note_tekno(melodie, 0, 64, 110, 2);
            // À contretemps, un bruit bref dans le grave-médium (autour de
            // 280 Hz, 60 ms) : l'arpège le joue, d'un bruit filtré.
            p->accords[0].fond = 10;
            p->accords[0].duree = 1;
            s = patch_tekno(arpege, 4, 0, 127);
            s[P_FORME1] = 4;
            s[P_MIX] = 0;
            s[P_COUPURE] = 50;
            s[P_RESO] = 70;
            s[P_SATURATION] = 127;
            s[P_AD] = 88;
            s[P_AS] = 0;
            s[P_AR] = 60;
            arpege->longueur = 64;
            arpege->mode = ARP_HAUT;
            arpege->etendue = 1;
            for (int t = 0; t < 16; t++)
                note_tekno(arpege, t * 4 + 2, 0, 110, 2);
            // L'harmonique 4 du kick (228 Hz), forte sur ce kick-là (20 dB
            // sous sa fondamentale, tenue avec lui) et que la saturation
            // seule ne donne pas : un sinus que la basse joue avec chaque
            // kick, aussi longtemps que lui.
            s = patch_tekno(basse, 3, -36, 34);
            s[P_AA] = 45;
            s[P_AD] = 112;
            s[P_AS] = 0;
            basse->octave = 1;
            basse->longueur = 64;
            for (int i = 0; i < 64; i++)
            {
                const pas_t *k = &b->pas[FUT_KICK][i];
                if (!k->on || k->vel < 30)
                    continue;
                int duree = 1;
                while (duree < 4 && !b->pas[FUT_KICK][(i + duree) % 64].on)
                    duree++;
                note_tekno(basse, i, BASSE_FOND, k->vel, duree);
            }
            accords->muet = 1;
            break;
        }

        case 1:
        {
            // Le deuxième morceau, ses mesures 49 à 52 (de 1:05,4 à 1:10,8),
            // relevées pas à pas.
            fut_tekno(b, FUT_KICK, 4, 66, 81, 66, 100);         // Tek, 62 Hz, 347 ms, 12 % de grain
            fut_tekno(b, FUT_CAISSE, 4, 64, 28, 40, 100);       // Tek : du bruit autour de 5,6 kHz, 100 ms, coupée net
            fut_tekno(b, FUT_CHARLEY, 4, 70, 82, 30, 88);       // Tek, large, autour de 5,1 kHz, 195 ms
            // Le kick : à chaque temps ; un de plus à contretemps (à la
            // place de la basse) à la fin de la 1re mesure et deux fois dans
            // la 4e ; deux roulements : quatre triples croches à la fin de
            // la 3e mesure, six frappes (×3) au 2e temps de la 4e.
            frappe_tekno(b, FUT_KICK, 14, 127, 1);
            frappe_tekno(b, FUT_KICK, 48 + 2, 127, 1);
            frappe_tekno(b, FUT_KICK, 48 + 10, 127, 1);
            frappe_tekno(b, FUT_KICK, 32 + 14, 127, 2);
            frappe_tekno(b, FUT_KICK, 32 + 15, 127, 2);
            frappe_tekno(b, FUT_KICK, 48 + 6, 127, 3);
            frappe_tekno(b, FUT_KICK, 48 + 7, 127, 3);
            // La caisse : un temps sur deux, sur le kick. Le charley : à
            // contretemps, et une fois de plus (la double croche d'après le
            // 3e contretemps) dans les mesures 1 et 4.
            for (int m = 0; m < 4; m++)
            {
                frappe_tekno(b, FUT_CAISSE, m * 16, 127, 1);
                frappe_tekno(b, FUT_CAISSE, m * 16 + 8, 127, 1);
            }
            frappe_tekno(b, FUT_CHARLEY, 11, 110, 1);
            frappe_tekno(b, FUT_CHARLEY, 48 + 11, 110, 1);
            frappe_tekno(b, FUT_CHARLEY, 16 + 11, 45, 1);       // le même, 9 dB dessous, dans les mesures 2 et 3
            frappe_tekno(b, FUT_CHARLEY, 32 + 11, 45, 1);
            // À contretemps, deux sons ensemble, là où le kick ne les
            // remplace pas. La basse : un sinus à 63 Hz (Si, 35 centièmes
            // au-dessus du diapason), à peine saturé (harmonique 3 vers
            // −15 dB, comme mesuré), aussi fort que le kick ; il monte en
            // 13 ms et s'éteint en 0,3 s après une double croche.
            static const uint8_t CONTRETEMPS[] = { 2, 6, 10, 18, 22, 26, 30, 34, 38, 42, 62 };
            // L'accord : Mi5 (Mi et Si), d'un temps. La basse en joue la
            // quinte grave (Si), l'arpège la fondamentale (Mi) ; la mélodie
            // est libre.
            p->accords[0].fond = 4;
            p->accords[0].qualite = 20;
            p->accords[0].duree = 1;
            s = patch_tekno(basse, 3, 35, 127);
            s[P_COUPURE] = 90;
            s[P_SATURATION] = 3;
            s[P_AA] = 35;
            s[P_AR] = 80;
            basse->octave = 0;
            basse->longueur = 64;
            // Et une scie à l'octave (126 Hz), 19 dB sous la basse, les deux
            // doubles croches, coupée par le kick : claire aux contretemps
            // des temps 1 et 3 des mesures impaires (la première double
            // croche ouverte et forte, la seconde refermée, 4 dB dessous),
            // plus sombre ailleurs. La vélocité ouvre son filtre.
            s = patch_tekno(melodie, 0, 35, 62);
            s[P_COUPURE] = 60;
            s[P_VELOCITE] = 100;
            melodie->longueur = 64;
            for (unsigned k = 0; k < sizeof(CONTRETEMPS); k++)
            {
                int i = CONTRETEMPS[k];
                bool claire = i / 16 % 2 == 0 && (i % 16 == 2 || i % 16 == 10);
                note_tekno(basse, i, BASSE_QUINTE_GRAVE, 127, 1);
                if (claire)
                {
                    note_tekno(melodie, i, 47, 127, 1);
                    note_tekno(melodie, i + 1, 47, 64, 1);
                }
                else
                    note_tekno(melodie, i, 47, 88, 2);
            }
            // Dans les mesures paires, un carré en Mi (167 Hz) tient tout
            // le 3e temps, jusqu'au kick suivant, dans un passe-bande qui
            // monte de 450 Hz à 1,1 kHz en 0,17 s : ses harmoniques 5 à 13
            // enflent pendant que la 3 faiblit (mesuré pas à pas).
            s = patch_tekno(arpege, 1, 25, 64);
            s[P_FILTRE] = 1;
            s[P_COUPURE] = 56;
            s[P_RESO] = 50;
            s[P_ENV_FILTRE] = 78;
            s[P_FA] = 71;
            s[P_AR] = 25;
            arpege->octave = -1;
            arpege->longueur = 64;
            arpege->mode = ARP_HAUT;
            arpege->etendue = 1;
            note_tekno(arpege, 16 + 8, 0, 110, 4);
            note_tekno(arpege, 48 + 8, 0, 110, 4);
            // Dans les mesures impaires, un bruit bref dans le médium (de
            // 250 Hz à 2 kHz) sur la double croche d'avant le 3e temps.
            s = patch_tekno(accords, 4, 0, 64);
            s[P_FORME1] = 4;
            s[P_MIX] = 0;
            s[P_JEU] = 0;
            s[P_FILTRE] = 1;
            s[P_COUPURE] = 72;
            s[P_AD] = 62;
            s[P_AS] = 0;
            accords->longueur = 64;
            note_tekno(accords, 7, 0, 100, 1);
            note_tekno(accords, 32 + 7, 0, 100, 1);
            break;
        }

        case 2:
        {
            // Le troisième morceau, ses mesures 49 à 52 (de 1:09,9 à 1:15,7),
            // relevées pas à pas.
            fut_tekno(b, FUT_KICK, 5, 47, 68, 3, 100);          // Zap pur, 50 Hz, 274 ms
            fut_tekno(b, FUT_CAISSE, 1, 30, 110, 127, 100);     // Clap : du bruit de 410 Hz à 1,7 kHz, et sa traîne
            fut_tekno(b, FUT_CHARLEY, 4, 82, 60, 30, 70);       // Tek, autour de 5,9 kHz
            // Le kick : à chaque temps, et un de plus au dernier contretemps
            // des mesures 1 et 4 ; au 3e contretemps de la mesure 4, un
            // roulement (×2) à la place de la basse.
            frappe_tekno(b, FUT_KICK, 14, 127, 1);
            frappe_tekno(b, FUT_KICK, 48 + 14, 127, 1);
            frappe_tekno(b, FUT_KICK, 48 + 10, 110, 2);
            frappe_tekno(b, FUT_KICK, 48 + 11, 110, 2);
            // La caisse (un bruit de médium, toujours le même) : sur les
            // temps 2 et 4 ; plus forte sur le 1er temps des mesures 1, 3 et
            // 4, à la fin de la mesure 2 et au 3e temps de la mesure 4.
            for (int m = 0; m < 4; m++)
            {
                frappe_tekno(b, FUT_CAISSE, m * 16 + 4, 80, 1);
                frappe_tekno(b, FUT_CAISSE, m * 16 + 12, 80, 1);
            }
            frappe_tekno(b, FUT_CAISSE, 0, 127, 1);
            frappe_tekno(b, FUT_CAISSE, 16 + 12, 127, 1);
            frappe_tekno(b, FUT_CAISSE, 16 + 15, 127, 1);
            frappe_tekno(b, FUT_CAISSE, 32, 127, 1);
            frappe_tekno(b, FUT_CAISSE, 48, 127, 1);
            frappe_tekno(b, FUT_CAISSE, 48 + 8, 127, 1);
            // Le charley : à contretemps ; une fois de plus à la fin des
            // mesures 2 (6 dB dessous) et 4.
            frappe_tekno(b, FUT_CHARLEY, 16 + 15, 55, 1);
            frappe_tekno(b, FUT_CHARLEY, 48 + 15, 110, 1);
            // La basse : à contretemps, deux doubles croches, coupée par le
            // kick. Un carré en Fa (43,3 Hz) dans un passe-bas à 230 Hz
            // (mesuré : harmoniques 1, 3, 5, 7 à 0, −10, −20, −29 dB), qui
            // monte en 40 ms.
            p->accords[0].fond = 5;
            p->accords[0].qualite = 20;         // Fa5
            p->accords[0].duree = 4;
            s = patch_tekno(basse, 1, -14, 84);
            s[P_COUPURE] = 36;
            s[P_RESO] = 70;
            s[P_ENV_FILTRE] = 68;
            s[P_FD] = 82;
            s[P_FS] = 0;
            s[P_AA] = 52;
            s[P_AR] = 25;
            basse->octave = -1;
            basse->longueur = 64;
            for (int t = 0; t < 16; t++)
                if (t * 4 + 2 != 14 && t * 4 + 2 != 48 + 10 && t * 4 + 2 != 48 + 14)
                    note_tekno(basse, t * 4 + 2, BASSE_FOND, 127, 2);
            // Dans la 1re mesure, un son tenu à l'octave (Fa, 86,6 Hz), dont
            // on entend surtout l'harmonique 3 (260 Hz) : une scie dans un
            // passe-bande à 260 Hz, toute la mesure. L'arpège la joue (la
            // fondamentale de l'accord).
            s = patch_tekno(arpege, 0, -14, 60);
            s[P_FILTRE] = 1;
            s[P_COUPURE] = 45;
            s[P_RESO] = 96;
            s[P_AA] = 50;
            s[P_AR] = 50;
            arpege->octave = -2;
            arpege->longueur = 64;
            arpege->mode = ARP_HAUT;
            arpege->etendue = 1;
            note_tekno(arpege, 0, 0, 100, 16);
            // Le bip : un carré en Do (260 Hz) que module un autre deux
            // octaves dessous (des raies tous les 50 à 65 Hz autour de ses
            // harmoniques, comme mesuré), deux doubles croches au 3e
            // contretemps de la mesure 4, à la place de la basse.
            s = patch_tekno(melodie, 1, -13, 64);
            s[P_MIX] = 0;
            s[P_DESACCORD] = 50;
            s[P_DEMITONS] = 0;
            s[P_MODE] = MODE_FM;
            s[P_FM] = 55;
            melodie->longueur = 64;
            note_tekno(melodie, 48 + 10, 60, 110, 2);
            accords->muet = 1;
            break;
        }

        default:
        {
            // Le quatrième morceau, ses mesures 57 à 60 (de 1:16,9 à 1:22,4),
            // relevées pas à pas.
            fut_tekno(b, FUT_KICK, 5, 37, 62, 62, 100);         // Zap saturé, 45 Hz, 246 ms
            fut_tekno(b, FUT_CAISSE, 1, 32, 85, 60, 112);       // Clap : du bruit de 420 Hz à 1,7 kHz
            fut_tekno(b, FUT_CHARLEY, 4, 88, 58, 80, 122);      // Tek, étroit, autour de 6,5 kHz, 105 ms
            // Le kick : à chaque temps, et un de plus au 2e contretemps des
            // mesures paires (à la place de la basse). Le clap : sur les
            // temps 2 et 4.
            frappe_tekno(b, FUT_KICK, 16 + 6, 127, 1);
            frappe_tekno(b, FUT_KICK, 48 + 6, 127, 1);
            for (int m = 0; m < 4; m++)
            {
                frappe_tekno(b, FUT_CAISSE, m * 16 + 4, 127, 1);
                frappe_tekno(b, FUT_CAISSE, m * 16 + 12, 127, 1);
                frappe_tekno(b, FUT_CAISSE, m * 16 + 15, 100, 1);   // et, un peu moins fort, à la fin de la mesure
            }
            // Le charley (6,9 kHz) : fort à contretemps ; 16 dB dessous sur
            // chaque kick, dont il fait le souffle (mesuré : un bruit de 6 à
            // 13 kHz qui dure 110 ms sur chaque temps) ; une fois de plus à
            // la fin de la 2e mesure.
            for (int t = 0; t < 16; t++)
            {
                frappe_tekno(b, FUT_CHARLEY, t * 4, 28, 1);
                frappe_tekno(b, FUT_CHARLEY, t * 4 + 2, 115, 1);
            }
            frappe_tekno(b, FUT_CHARLEY, 16 + 15, 81, 1);
            // Un second charley, plus grave (du bruit dans une bande étroite
            // autour de 5,6 kHz), de part et d'autre du 3e contretemps ; trois
            // de suite à la fin de la 4e mesure. La DS n'a qu'un charley :
            // l'arpège le joue, d'un bruit filtré.
            p->accords[0].duree = 1;
            s = patch_tekno(arpege, 4, 0, 85);
            s[P_FORME1] = 4;
            s[P_MIX] = 0;
            s[P_FILTRE] = 1;
            s[P_COUPURE] = 103;
            s[P_RESO] = 116;
            s[P_AD] = 69;
            s[P_AS] = 0;
            arpege->longueur = 64;
            arpege->mode = ARP_HAUT;
            arpege->etendue = 1;
            for (int m = 0; m < 4; m++)
            {
                note_tekno(arpege, m * 16 + 9, 0, 110, 1);
                note_tekno(arpege, m * 16 + 11, 0, 110, 1);
            }
            for (int i = 48 + 13; i < 64; i++)
                note_tekno(arpege, i, 0, 110, 1);
            // La basse : à contretemps, deux doubles croches. Un carré en Mi
            // (42,3 Hz, 45 centièmes au-dessus du diapason) dans un
            // passe-haut très résonant à 120 Hz : c'est son harmonique 3 (127 Hz)
            // qu'on entend, le son le plus fort du morceau (mesuré :
            // harmoniques 1, 3, 5, 7, 9, 15 à −10, 0, −11, −21, −20, −26 dB),
            // la fondamentale dessous. Elle faiblit de 5 dB sur sa seconde
            // double croche.
            s = patch_tekno(basse, 1, 45, 127);
            s[P_FILTRE] = 2;
            s[P_COUPURE] = 30;
            s[P_RESO] = 116;
            s[P_AD] = 91;
            s[P_AS] = 0;
            s[P_AR] = 30;
            basse->octave = -1;
            basse->longueur = 64;
            // Sa fondamentale, que le passe-haut retient : un sinus à la
            // même note, tenu les deux doubles croches (la mélodie le joue).
            s = patch_tekno(melodie, 3, 45, 60);
            s[P_AA] = 30;
            melodie->longueur = 64;
            for (int t = 0; t < 16; t++)
                if (t * 4 + 2 != 16 + 6 && t * 4 + 2 != 48 + 6)
                {
                    note_tekno(basse, t * 4 + 2, BASSE_FOND, 127, 2);
                    note_tekno(melodie, t * 4 + 2, 28, 127, 2);
                }
            accords->muet = 1;
            p->volume = 80;             // la basse est forte : de la marge avant la saturation de la sortie
            break;
        }
    }
    // Ces patchs-là sont écrits comme avant la version 10, en 40 réglages (patch_tekno a mis
    // les autres à zéro, leur courbe aussi) : au même son. Ceux qu'il n'a pas touchés sont
    // des préréglages, déjà d'aujourd'hui.
    for (int t = 0; t < NB_PISTES; t++)
        if (!p->pistes[t].patch.p[P_FC])
            patch_depuis_v9(&p->pistes[t].patch);
    // La scène dit ce qui joue : ce qui n'est pas coupé.
    uint8_t jouent = 0xF0;
    for (int t = 0; t < NB_PISTES; t++)
        if (!p->pistes[t].muet)
            jouent |= (uint8_t)(1 << t);
    scene_nouvelle(&p->scenes[0], 1, jouent);
    p->scenes[0].cycle = 4;
}

// Niveau moyen, crête et échantillons au plafond d'un son.
static void niveaux_tekno(const int16_t *wav, int n, double *moyen, double *crete, int *plafond)
{
    double carres = 0;
    int c = 0;
    *plafond = 0;
    for (int i = 0; i < n * 2; i++)
    {
        carres += (double)wav[i] * wav[i];
        c = abs(wav[i]) > c ? abs(wav[i]) : c;
        *plafond += wav[i] >= 32767 || wav[i] <= -32767;
    }
    *moyen = 10 * log10(carres / (n * 2.0) / (32768.0 * 32768.0) + 1e-12);
    *crete = 20 * log10(c / 32768.0 + 1e-9);
}

static void ecrire_tekno(void)
{
    for (int quel = 0; quel < NB_TEKNO; quel++)
    {
        char chemin[32];
        synthe_init();
        projet_tekno(&P, quel);
        if (projet_valider(&P) != 1)
        {
            printf("le projet tekno %d ne se relit pas\n", quel + 1);
            return;
        }
        snprintf(chemin, sizeof(chemin), "tekno-%d.sds", quel + 1);
        FILE *f = fopen(chemin, "wb");
        if (f)
        {
            fwrite(&P, 1, sizeof(P), f);
            fclose(f);
        }
        for (int t = 0; t < NB_PISTES; t++)
            P.pistes[t].sortie = SORTIE_SYNTHE;
        P.batterie.sortie = SORTIE_SYNTHE;
        P.envoi_horloge = 0;
        seq_init(&P);
        // Huit mesures, puis une seconde pour la fin des sons.
        const int max = (int)(32 * 60.0 / P.tempo * FREQ_ECH) + FREQ_ECH * 2;
        int16_t *wav = malloc((size_t)max * 4);
        int n = 0, voix_max = 0, fin = -1;
        seq_lecture();
        while (n + BLOC <= max && (fin < 0 || n < fin + FREQ_ECH))
        {
            if (fin < 0 && seq_impulsion() >= 8 * PPQN * 4)
            {
                seq_arret();
                fin = n;
            }
            moteur_rendre(wav + n * 2, BLOC);
            n += BLOC;
            int v = synthe_voix_actives();
            voix_max = v > voix_max ? v : voix_max;
            uint8_t m[512];
            while (seq_midi_a_envoyer(m, sizeof(m)) > 0)
                ;
        }
        double moyen, crete;
        int plafond;
        niveaux_tekno(wav, n, &moyen, &crete, &plafond);
        snprintf(chemin, sizeof(chemin), "tekno-%d.wav", quel + 1);
        ecrire_wav(chemin, wav, n);
        free(wav);
        printf("tekno-%d.sds et .wav : %d BPM, %.1f s, au plus %d voix ; niveau moyen %.1f dB, crête %.1f dB, %d au plafond\n",
               quel + 1, P.tempo, (double)n / FREQ_ECH, voix_max, moyen, crete, plafond);
    }
}

// La batterie en samples et l'étouffement (E13 de PLAN-SAMPLER.md)

#define TRAMES_FUT (BLOC * 1200)    // un peu plus d'une seconde

static int16_t fut_a[TRAMES_FUT * 2], fut_b[TRAMES_FUT * 2];

static sample_t sample_de(const int16_t *ech, int tete, int boucle, int frequence, int canaux)
{
    sample_t s;
    memset(&s, 0, sizeof(s));
    s.frequence = (uint16_t)frequence;
    s.canaux = (uint8_t)canaux;
    s.nb_zones = 1;
    s.zones[0] = (sample_zone_t){ .ech = ech, .tete = (uint32_t)tete, .boucle = (uint32_t)boucle, .racine = 60,
                                  .derniere = 127 };
    return s;
}

// Le synthé tel qu'au démarrage, un modèle par fût, l'écho audible.
static void futs_neufs(int casque)
{
    synthe_init();
    synthe_casque((casque_t)casque);
    synthe_echo(3000, 60, 90);
    batterie_t b;
    batterie_vide(&b);
    for (int f = 0; f < NB_FUTS; f++)
    {
        synthe_batterie(f, 0, b.son[f]);
        synthe_batterie_echo(f, f == FUT_KICK ? 70 : 0);
    }
}

static void rendre_futs(int16_t *sortie, int blocs)
{
    for (int i = 0; i < blocs; i++)
        synthe_bloc(sortie + i * BLOC * 2);
}

// Le premier échantillon qui diffère, −1 : aucun.
static int ecart_futs(const int16_t *a, const int16_t *b, int trames)
{
    for (int i = 0; i < trames * 2; i++)
        if (a[i] != b[i])
            return i / 2;
    return -1;
}

static void essai_futs_samples(void)
{
    titre("batterie : le sample d'un fût joue à l'échantillon ce que jouait son modèle");
    static int16_t copie[NB_FUTS][BATTERIE_MAX], stereo[BATTERIE_MAX * 2], double_[BATTERIE_MAX * 2];
    for (int casque = 0; casque < NB_CASQUES; casque++)
        for (int f = 0; f < NB_FUTS; f++)
        {
            int n, ecarts = 0;
            futs_neufs(casque);
            synthe_frappe(f, 100, 7);
            rendre_futs(fut_a, 300);
            synthe_frappe(f, 60, 31);       // une seconde la coupe et repart, comme les frappes d'un pas
            rendre_futs(fut_a + 300 * BLOC * 2, 900);
            memcpy(copie[f], synthe_son_batterie(f, &n), sizeof(copie[f]));
            // Mono ; stéréo, les deux côtés pareils ; la tête et la boucle, à la suite.
            for (int i = 0; i < n * 2; i++)
                stereo[i] = copie[f][i / 2];
            const sample_t s[2] = { sample_de(copie[f], n, 0, SAMPLE_FREQ_PLEINE, 1),
                                    sample_de(stereo, n, 0, SAMPLE_FREQ_PLEINE, 2) };
            for (int k = 0; k < 2; k++)
            {
                futs_neufs(casque);
                VERIFIER(synthe_fut_sample(f, &s[k]), "le sample est refusé");
                synthe_frappe(f, 100, 7);
                rendre_futs(fut_b, 300);
                synthe_frappe(f, 60, 31);
                rendre_futs(fut_b + 300 * BLOC * 2, 900);
                ecarts += ecart_futs(fut_a, fut_b, TRAMES_FUT) >= 0;
            }
            // Rendu, le modèle revient ; un modèle recalculé sous un sample ne le coupe pas.
            VERIFIER(synthe_fut_sample(f, NULL), "NULL est refusé");
            VERIFIER(ecarts == 0, "%s, casque %d : %d sons sur 2 diffèrent du modèle", NOMS_FUTS[f], casque, ecarts);
        }

    titre("batterie : en sortie séparée, à droite, ce que la stéréo joue sans écho, à l'échantillon");
    for (int k = 0; k < 3; k++)
    {
        // Un modèle, puis un sample stéréo à la demi-fréquence, puis étouffé.
        for (int casque = 0; casque < 2; casque++)
        {
            futs_neufs(casque ? CASQUE_SEPARE : CASQUE_STEREO);
            synthe_batterie_echo(FUT_KICK, 0);
            for (int i = 0; i < 8000; i++)
                stereo[2 * i] = stereo[2 * i + 1] = (int16_t)(i % 90 * 200 - 9000);
            const sample_t s = sample_de(stereo, 8000, 0, SAMPLE_FREQ_DEMI, 2);
            if (k)
                synthe_fut_sample(FUT_KICK, &s);
            synthe_etouffe(FUT_KICK, k == 2);
            synthe_etouffe(FUT_CAISSE, k == 2);
            synthe_frappe(FUT_KICK, 100, 7);
            rendre_futs(casque ? fut_b : fut_a, 60);
            synthe_frappe(FUT_CAISSE, 80, 3);
            rendre_futs((casque ? fut_b : fut_a) + 60 * BLOC * 2, 1140);
        }
        int e = -1, crete = 0;
        for (int i = 0; i < TRAMES_FUT && e < 0; i++)
        {
            crete = abs(fut_a[2 * i + 1]) > crete ? abs(fut_a[2 * i + 1]) : crete;
            if (fut_a[2 * i + 1] != fut_b[2 * i + 1] || fut_b[2 * i])
                e = i;
        }
        VERIFIER(e < 0 && crete > 2000, "cas %d : la sortie séparée diffère à la trame %d (crête %d)", k, e, crete);
    }

    titre("batterie : un sample à la demi-fréquence, en stéréo, avec une boucle ; le modèle revient");
    {
        int n;
        futs_neufs(CASQUE_STEREO);
        const int16_t *son = synthe_son_batterie(FUT_KICK, &n);
        memcpy(copie[0], son, sizeof(copie[0]));
        const int demi = n / 2;
        for (int i = 0; i < demi; i++)
        {
            int suivante = copie[0][i + 1 < demi ? i + 1 : i];
            double_[2 * i] = copie[0][i];
            double_[2 * i + 1] = (int16_t)(copie[0][i] + (((suivante - copie[0][i]) * 16384) >> 15));
        }
        const sample_t bas = sample_de(copie[0], demi, 0, SAMPLE_FREQ_DEMI, 1),
                       haut = sample_de(double_, demi * 2, 0, SAMPLE_FREQ_PLEINE, 1);
        synthe_fut_sample(FUT_KICK, &haut);
        synthe_frappe(FUT_KICK, 100, 3);
        rendre_futs(fut_a, 1200);
        futs_neufs(CASQUE_STEREO);
        synthe_fut_sample(FUT_KICK, &bas);
        synthe_frappe(FUT_KICK, 100, 3);
        rendre_futs(fut_b, 1200);
        int e = ecart_futs(fut_a, fut_b, TRAMES_FUT);
        VERIFIER(e < 0, "la demi-fréquence diffère à la trame %d", e);

        // Un seul côté : l'autre se tait (sans écho).
        for (int i = 0; i < n; i++)
        {
            stereo[2 * i] = copie[0][i];
            stereo[2 * i + 1] = 0;
        }
        futs_neufs(CASQUE_STEREO);
        synthe_batterie_echo(FUT_KICK, 0);
        const sample_t gauche = sample_de(stereo, n, 0, SAMPLE_FREQ_PLEINE, 2);
        synthe_fut_sample(FUT_KICK, &gauche);
        synthe_frappe(FUT_KICK, 100, 0);
        rendre_futs(fut_b, 1200);
        int cg = 0, cd = 0;
        for (int i = 0; i < TRAMES_FUT; i++)
        {
            cg = abs(fut_b[2 * i]) > cg ? abs(fut_b[2 * i]) : cg;
            cd = abs(fut_b[2 * i + 1]) > cd ? abs(fut_b[2 * i + 1]) : cd;
        }
        VERIFIER(cg > 4000 && cd <= 1, "un sample à gauche : %d à gauche, %d à droite", cg, cd);

        // La tête puis la boucle, une fois ; coupée en plein son, elle s'éteint sur FUT_FONDU trames.
        static int16_t plat[4000];
        for (int i = 0; i < 4000; i++)
            plat[i] = i % 64 < 32 ? 12000 : -12000;
        futs_neufs(CASQUE_STEREO);
        const sample_t tourne = sample_de(plat, 1000, 3000, SAMPLE_FREQ_PLEINE, 1);
        synthe_fut_sample(FUT_KICK, &tourne);
        synthe_batterie_echo(FUT_KICK, 0);
        synthe_frappe(FUT_KICK, 100, 0);
        rendre_futs(fut_b, 1200);
        int plein = abs(fut_b[2 * 3800]), fin = abs(fut_b[2 * 3999]), apres = 0;
        for (int i = 4000; i < TRAMES_FUT; i++)
            apres = abs(fut_b[2 * i]) > apres ? abs(fut_b[2 * i]) : apres;
        VERIFIER(plein > 2000 && fin < plein / 8 && apres < plein / 8 && !synthe_frappe_en_cours(FUT_KICK),
                 "tête et boucle : %d en plein son, %d à la fin, %d après", plein, fin, apres);

        // Le modèle recalculé pendant qu'un sample joue : il ne le coupe pas ; un sample illisible : le modèle.
        synthe_frappe(FUT_KICK, 100, 0);
        rendre_futs(fut_b, 4);
        const uint8_t autre[NB_SONS_FUT] = { 80, 80, 80, 100 };
        synthe_batterie(FUT_KICK, 2, autre);
        VERIFIER(synthe_frappe_en_cours(FUT_KICK), "le modèle recalculé coupe le sample");
        VERIFIER(synthe_fut_sample(FUT_KICK, &tourne) && synthe_frappe_en_cours(FUT_KICK), "le même sample redonné le coupe");
        sample_t faux = tourne;
        faux.zones[0].ech = NULL;
        VERIFIER(!synthe_fut_sample(FUT_KICK, &faux) && !synthe_frappe_en_cours(FUT_KICK), "un sample illisible est pris");
        VERIFIER(!synthe_fut_sample(NB_FUTS, &tourne) && !synthe_fut_sample(-1, NULL), "un fût qui n'existe pas");
        futs_neufs(CASQUE_STEREO);
        synthe_batterie(FUT_KICK, 2, autre);
        synthe_frappe(FUT_KICK, 100, 0);
        rendre_futs(fut_a, 1200);
        futs_neufs(CASQUE_STEREO);
        synthe_fut_sample(FUT_KICK, &tourne);
        synthe_batterie(FUT_KICK, 2, autre);
        synthe_fut_sample(FUT_KICK, NULL);
        synthe_frappe(FUT_KICK, 100, 0);
        rendre_futs(fut_b, 1200);
        e = ecart_futs(fut_a, fut_b, TRAMES_FUT);
        VERIFIER(e < 0, "le modèle revenu diffère à la trame %d", e);
    }

    titre("batterie : la démo, ses trois fûts en samples de leurs modèles, est la même à l'échantillon");
    {
        static projet_t P;
        static int16_t bloc[2][BLOC * 2];
        const int blocs = (int)(16 * TRAMES_S / BLOC);
        int16_t *a = malloc((size_t)blocs * sizeof(bloc[0]));
        int premier = -1;
        for (int k = 0; k < 2; k++)
        {
            synthe_init();
            projet_defaut(&P);
            P.swing = 62;
            for (int f = 0; f < NB_FUTS; f++)
                for (int i = 0; i < PAS_MAX; i += 3)
                    P.batterie.pas[f][i].duree = (uint8_t)(1 + i % FRAPPES_MAX);
            seq_init(&P);
            seq_appliquer();
            for (int f = 0; f < NB_FUTS && k; f++)
            {
                int n;
                const int16_t *son = synthe_son_batterie(f, &n);
                memcpy(copie[f], son, sizeof(copie[f]));
                const sample_t s = sample_de(copie[f], n, 0, SAMPLE_FREQ_PLEINE, 1);
                synthe_fut_sample(f, &s);
            }
            seq_lecture();
            for (int i = 0; i < blocs; i++)
            {
                moteur_rendre(bloc[k], BLOC);
                if (!k)
                    memcpy(a + i * BLOC * 2, bloc[0], sizeof(bloc[0]));
                else if (premier < 0 && memcmp(a + i * BLOC * 2, bloc[1], sizeof(bloc[1])))
                    premier = i;
                uint8_t m[512];
                while (seq_midi_a_envoyer(m, sizeof(m)) > 0)
                    ;
            }
            seq_arret();
        }
        free(a);
        VERIFIER(premier < 0, "la démo en samples diffère au bloc %d sur %d", premier, blocs);
    }
}

// L'ouvert sonne sur la caisse, le fermé frappe sur le charley, « au » blocs
// plus tard, à la trame « d » ; rend les trames où l'ouvert sonne encore après
// le début de ce bloc (au bloc près).
static int ouvert_coupe(const sample_t *ouvert, int ga, int gb, int au, int d, bool muet)
{
    futs_neufs(CASQUE_STEREO);
    synthe_batterie_echo(FUT_KICK, 0);
    synthe_muet(muet);
    synthe_etouffe(FUT_CAISSE, ga);
    synthe_etouffe(FUT_CHARLEY, gb);
    synthe_fut_sample(FUT_CAISSE, ouvert);
    synthe_frappe(FUT_CAISSE, 100, au ? 0 : d);
    rendre_futs(fut_b, au);
    synthe_frappe(FUT_CHARLEY, 100, d);
    int blocs = 0;
    while (synthe_frappe_en_cours(FUT_CAISSE) && au + blocs < 1200)
    {
        synthe_bloc(fut_b + (au + blocs) * BLOC * 2);
        blocs++;
    }
    synthe_muet(false);
    return blocs * BLOC;
}

static void essai_etouffement(void)
{
    titre("batterie : le charley fermé coupe l'ouvert de son groupe, en 4 ms, sans clic");
    static int16_t son[20000];
    for (int i = 0; i < 20000; i++)
        son[i] = (int16_t)(12000 * sin(2 * M_PI * 220 * i / TRAMES_S));
    const sample_t s = sample_de(son, 20000, 0, SAMPLE_FREQ_PLEINE, 1);
    const int reste = 20000 - 100 * BLOC;       // ce qu'il lui restait
    for (int muet = 0; muet < 2; muet++)
    {
        for (int d = 0; d < BLOC; d += 5)
        {
            int n = ouvert_coupe(&s, 1, 1, 100, d, muet), attendu = (d + FUT_FONDU + BLOC - 1) / BLOC * BLOC;
            VERIFIER(n == attendu, "à la trame %d, muet %d : l'ouvert sonne %d trames au lieu de %d", d, muet, n, attendu);
        }
        int n = ouvert_coupe(&s, 0, 0, 100, 5, muet), entier = (reste + BLOC - 1) / BLOC * BLOC;
        VERIFIER(n == entier, "sans groupe : %d trames au lieu de %d", n, entier);
        n = ouvert_coupe(&s, 1, 2, 100, 5, muet);
        VERIFIER(n == entier, "deux groupes : %d trames au lieu de %d", n, entier);
        n = ouvert_coupe(&s, 2, 0, 100, 5, muet);
        VERIFIER(n == entier, "le fermé sans groupe : %d trames au lieu de %d", n, entier);
        n = ouvert_coupe(&s, 3, 3, 0, 5, muet);
        VERIFIER(n > 19000, "frappés à la même trame, l'un a coupé l'autre : %d trames", n);
    }

    // Dites dans l'autre ordre, dans un même bloc : la plus tardive coupe l'autre.
    futs_neufs(CASQUE_STEREO);
    synthe_etouffe(FUT_CAISSE, 1);
    synthe_etouffe(FUT_CHARLEY, 1);
    synthe_fut_sample(FUT_CAISSE, &s);
    synthe_fut_sample(FUT_CHARLEY, &s);
    synthe_frappe(FUT_CHARLEY, 100, 20);
    synthe_frappe(FUT_CAISSE, 100, 5);
    VERIFIER(S.bat_long[FUT_CAISSE] == 15 + FUT_FONDU && S.bat_long[FUT_CHARLEY] == 20000,
             "dans le désordre : %d et %d trames", S.bat_long[FUT_CAISSE], S.bat_long[FUT_CHARLEY]);

    // Le modèle d'un fût s'étouffe aussi ; frappé de nouveau, il sonne en entier.
    int long_modele;
    ouvert_coupe(NULL, 1, 1, 2, 9, false);
    synthe_son_batterie(FUT_CAISSE, &long_modele);
    VERIFIER(long_modele > 1000, "la caisse ne dure que %d trames", long_modele);
    int n = ouvert_coupe(NULL, 1, 1, 2, 9, false);
    VERIFIER(n == (9 + FUT_FONDU + BLOC - 1) / BLOC * BLOC, "un modèle étouffé : %d trames", n);
    synthe_frappe(FUT_CAISSE, 100, 0);
    rendre_futs(fut_b, 10);
    VERIFIER(synthe_frappe_en_cours(FUT_CAISSE), "frappé de nouveau, il reste étouffé");

    // Ce qu'on entend : le même son jusqu'à la trame du coup, puis une rampe
    // jusqu'à rien (le fermé, ici, à volume nul).
    for (int k = 0; k < 2; k++)
    {
        futs_neufs(CASQUE_STEREO);
        const uint8_t rien[NB_SONS_FUT] = { 64, 64, 64, 0 };
        synthe_batterie(FUT_CHARLEY, 0, rien);
        synthe_fut_sample(FUT_CAISSE, &s);
        synthe_etouffe(FUT_CAISSE, k);
        synthe_etouffe(FUT_CHARLEY, k);
        synthe_frappe(FUT_CAISSE, 100, 0);
        rendre_futs(k ? fut_b : fut_a, 100);
        synthe_frappe(FUT_CHARLEY, 100, 11);
        rendre_futs((k ? fut_b : fut_a) + 100 * BLOC * 2, 100);
    }
    const int coup = 100 * BLOC + 11;
    int e = ecart_futs(fut_a, fut_b, 200 * BLOC), saut = 0, saut_avant = 0;
    for (int i = 1; i < 200 * BLOC; i++)
    {
        int d = abs(fut_b[2 * i] - fut_b[2 * i - 2]);
        if (i < coup)
            saut_avant = d > saut_avant ? d : saut_avant;
        else
            saut = d > saut ? d : saut;
    }
    int queue = 0;
    for (int i = coup + FUT_FONDU; i < 200 * BLOC; i++)
        queue = abs(fut_b[2 * i]) > queue ? abs(fut_b[2 * i]) : queue;
    VERIFIER(e > coup && e <= coup + 3, "la coupe s'entend à la trame %d au lieu de %d", e, coup + 1);
    VERIFIER(saut <= saut_avant * 5 / 4 && queue < 400, "la coupe claque : %d d'une trame à l'autre (%d avant), %d après",
             saut, saut_avant, queue);

    titre("batterie : le groupe d'un fût vient du projet");
    static projet_t P;
    synthe_init();
    projet_defaut(&P);
    seq_init(&P);
    P.etouffe[FUT_CAISSE] = P.etouffe[FUT_CHARLEY] = 2;
    seq_appliquer();
    VERIFIER(FUTS.groupe[FUT_KICK] == 0 && FUTS.groupe[FUT_CAISSE] == 2 && FUTS.groupe[FUT_CHARLEY] == 2,
             "groupes : %d, %d, %d", FUTS.groupe[0], FUTS.groupe[1], FUTS.groupe[2]);
}

// Le grain dans le séquenceur (fiche E20 de PLAN-SAMPLER.md). La DS, que cet essai
// compile, n'a pas de nuage : on y suit ce que le séquenceur donne au synthé, et une
// table d'ondes, que mène aussi la place d'un pas. Les nuages eux-mêmes (les grains sur
// les divisions du pas, la boucle au tempo) s'entendent dans pieuvre/essais/interface_sequence.h.

#define PLACES_VUES 256
typedef struct
{
    uint8_t piste, note;
    int8_t place;               // celle qu'aura la note : −1, celle de la piste
} place_vue_t;
static place_vue_t places_vues[PLACES_VUES];
static int nb_places_vues;

static void places_espion(int quoi, int a, int b, int c)
{
    if (quoi == ESPION_ON && nb_places_vues < PLACES_VUES)
        places_vues[nb_places_vues++] = (place_vue_t){ (uint8_t)a, (uint8_t)b, S.pistes[a].place_suivante };
}

// La mélodie a une note par pas (60 + le pas), deux places sur trois ; les accords
// s'égrènent, le premier avec une place, le second sans.
static void projet_a_places(projet_t *p)
{
    projet_vide(p);
    p->tempo = 120;
    p->swing = 62;
    piste_t *m = &p->pistes[PISTE_MELODIE], *a = &p->pistes[PISTE_ACCORDS];
    m->longueur = a->longueur = 16;
    m->octave = a->octave = 0;
    m->sortie = a->sortie = SORTIE_SYNTHE | SORTIE_MIDI;
    for (int i = 0; i < 16; i++)
    {
        m->pas[i] = (pas_t){ .on = 1, .val = (uint8_t)(60 + i), .vel = 100, .duree = 1, .prob = 100 };
        p->places[PISTE_MELODIE][i] = (uint8_t)(i % 3 ? i * 8 + 1 : 0);
    }
    a->mode = 3;
    a->pas[0] = a->pas[8] = (pas_t){ .on = 1, .vel = 100, .duree = 4, .prob = 100 };
    p->places[PISTE_ACCORDS][0] = 40;
}

// Un sinus, ou son troisième harmonique : les passages par zéro, montants.
static int passages_par_zero(const int16_t *son, int de, int n)
{
    int k = 0;
    for (int i = de + 1; i < de + n; i++)
        k += son[2 * i - 2] < 0 && son[2 * i] >= 0;
    return k;
}

static void essai_places_et_temps(void)
{
    static int16_t bloc[BLOC * 2];
    static seq_miroir_t dites[4096];
    int nb_dites = 0;
    for (int avance = 0; avance < 2; avance++)
    {
        titre(avance ? "places des pas : de même quand le séquenceur décide en avance, et ce qu'en reçoit un miroir"
                     : "places des pas : chaque note a celle de son pas, l'égrenage compris ; une note à la main, aucune");
        synthe_init();
        projet_a_places(&P);
        seq_init(&P);
        seq_midi_ouvert(avance);
        if (avance)
            seq_miroir_capter(true);
        nb_places_vues = 0;
        synthe_espion = places_espion;
        seq_lecture();
        int restees = 0;
        // Une mesure de 65 457 trames, moins de quoi ne pas entamer la suivante (l'avance comprise).
        for (int b = 0; b < (avance ? 1960 : 2030); b++)
        {
            moteur_rendre(bloc, BLOC);
            for (int t = 0; t < NB_PISTES; t++)
                restees += S.pistes[t].place_suivante != -1;
            uint8_t midi[512];
            while (seq_midi_a_envoyer(midi, sizeof(midi)))
                ;
            while (avance && nb_dites < 4096 && seq_miroir_lire(&dites[nb_dites]))
                nb_dites++;
        }
        const int jouees = nb_places_vues;
        int melodie = 0, accords = 0, fausses = 0, rang = 0;
        for (int i = 0; i < jouees; i++)
            accords += places_vues[i].piste == PISTE_ACCORDS;
        for (int i = 0; i < jouees; i++)
        {
            const place_vue_t *v = &places_vues[i];
            const int pas = v->note - 60;
            if (v->piste == PISTE_MELODIE)
            {
                melodie++;
                fausses += v->place != (pas % 3 ? pas * 8 : -1);
            }
            else if (v->piste == PISTE_ACCORDS)
                fausses += v->place != (rang++ < accords / 2 ? 39 : -1);    // le premier accord, puis le second
        }
        VERIFIER(melodie == 16 && accords >= 6 && accords % 2 == 0 && !fausses && !restees,
                 "%d notes de mélodie, %d d'accords, %d places fausses, %d restées après la note", melodie, accords,
                 fausses, restees);
        if (!avance)
        {
            seq_note_directe(PISTE_MELODIE, 100, 90);
            VERIFIER(nb_places_vues == jouees + 1 && places_vues[jouees].place == -1, "à la main : la place %d",
                     places_vues[jouees].place);
            seq_note_directe(PISTE_MELODIE, 100, 0);
        }
        synthe_espion = NULL;
        if (avance)
            seq_miroir_capter(false);
        seq_arret();
    }
    seq_midi_ouvert(false);

    // Le temps : la première piste dit chaque pas, sa durée (swing compris) et sa trame.
    // À 120 : une impulsion fait 681,84 trames ; à 62 %, un pas pair dure 7,44 impulsions,
    // un pas impair 4,56.
    const double impulsion = TRAMES_S * 60 / 120 / PPQN;
    int nb_pas = 0, pires = 0, faux = 0;
    uint32_t avant = 0, duree = 0;
    for (int i = 0; i < nb_dites; i++)
    {
        const seq_miroir_t *m = &dites[i];
        if (m->type != SEQ_M_PAS)
            continue;
        if (m->a)
        {
            faux += m->v1 != 0;
            continue;
        }
        const int voulu = (int)(impulsion * (nb_pas & 1 ? 4.56 : 7.44));
        faux += !m->date || m->v2 != (uint32_t)nb_pas || abs((int)m->v1 - voulu) > 1 || m->c >= BLOC;
        if (nb_pas && abs((int)(m->trame - avant - duree)) > pires)
            pires = abs((int)(m->trame - avant - duree));
        avant = m->trame;
        duree = m->v1;
        nb_pas++;
    }
    VERIFIER(nb_pas >= 16 && !faux && pires <= 2, "%d pas dits, %d faux, %d trames au pire entre un pas et la fin du précédent",
             nb_pas, faux, pires);

    titre("places des pas : le miroir les donne aux mêmes notes, à toute trame ; ce qui est absurde ne fait rien");
    static place_vue_t chef[PLACES_VUES];
    const int nb_chef = nb_places_vues;
    memcpy(chef, places_vues, sizeof(chef));
    synthe_init();
    seq_init(&P);
    seq_ensemble(ENS_MIROIR);
    nb_places_vues = 0;
    synthe_espion = places_espion;
    uint32_t t0 = 0;
    bool connu = false;
    for (int i = 0; i < nb_dites && !connu; i++)
        if (dites[i].date)
        {
            t0 = dites[i].trame;
            connu = true;
        }
    const uint32_t la = moteur_trames_sorties() + 1024 + 13;    // pas au bord d'un bloc, comme chez un vrai miroir
    for (int b = 0, i = 0; b < 2200; b++)
    {
        for (; i < nb_dites; i++)
        {
            seq_miroir_t m = dites[i];
            if (!m.date)
                continue;
            m.trame = m.trame - t0 + la;
            if ((int32_t)(m.trame - moteur_trames_sorties()) > 1500)
                break;
            seq_miroir_jouer(&m);
        }
        moteur_rendre(bloc, BLOC);
    }
    // (Le chef a décidé un peu plus loin qu'il n'a joué : le miroir peut finir une note plus tard.)
    int pareilles = 0;
    while (pareilles < nb_chef && pareilles < nb_places_vues
           && !memcmp(&chef[pareilles], &places_vues[pareilles], sizeof(chef[0])))
        pareilles++;
    VERIFIER(nb_chef > 20 && pareilles == nb_chef, "%d notes sur %d ont la place du chef (%d jouées)", pareilles, nb_chef,
             nb_places_vues);
    nb_places_vues = 0;
    seq_miroir_t folle = { SEQ_M_ON, PISTE_MELODIE, 60, 100, false, 0, 0x80000005u, 0 };
    seq_miroir_jouer(&folle);
    folle = (seq_miroir_t){ SEQ_M_PAS, 0, 3, 255, true, moteur_trames_sorties() + 40, 0xFFFFFFFFu, 0xFFFFFFFFu };
    seq_miroir_jouer(&folle);
    folle.v1 = 5000;
    seq_miroir_jouer(&folle);
    for (int b = 0; b < 8; b++)
        moteur_rendre(bloc, BLOC);
    VERIFIER(nb_places_vues == 1 && places_vues[0].place == -1, "une place absurde : %d", places_vues[0].place);
    synthe_espion = NULL;
    seq_ensemble(ENS_SEUL);

    titre("places des pas : retrouvées dans le son, le cycle d'une table d'ondes, un par pas");
    enum { CYCLE = 256, TEMPS = 16364 };
    static int16_t ondes[2 * CYCLE], son[2 * 4 * TEMPS];
    for (int i = 0; i < CYCLE; i++)
    {
        ondes[i] = (int16_t)(12000 * sin(2 * M_PI * i / CYCLE));
        ondes[CYCLE + i] = (int16_t)(12000 * sin(2 * M_PI * 3 * i / CYCLE));
    }
    sample_t table = sample_de(ondes, 2 * CYCLE, 0, SAMPLE_FREQ_PLEINE, 1);
    table.cycle = CYCLE;
    table.nb_cycles = 2;
    synthe_init();
    projet_vide(&P);
    P.tempo = 120;
    P.echo_niveau = 0;
    piste_t *m = &P.pistes[PISTE_MELODIE];
    uint8_t *p = m->patch.p;
    m->patch = PREREGLAGES[0].patch;
    p[P_COUPURE] = p[P_AS] = p[P_FS] = 127;
    p[P_RESO] = p[P_AA] = p[P_AD] = p[P_AR] = p[P_LFO_FILTRE] = p[P_LFO_HAUTEUR] = p[P_ECHO] = p[P_UNISSON] = p[P_MIX] = 0;
    p[P_BRUIT] = p[P_SUB] = p[P_SATURATION] = p[P_TREMOLO] = 0;
    p[P_ENV_FILTRE] = 64;
    p[P_DEMITONS] = 24;
    p[P_DESACCORD] = 50;
    m->longueur = 16;
    m->octave = 0;
    static const uint8_t PLACES[4] = { 0, 128, 1, 128 };        // celle de la piste, le dernier cycle, le premier
    for (int t = 0; t < 4; t++)
    {
        m->pas[4 * t] = (pas_t){ .on = 1, .val = 60, .vel = 100, .duree = 2, .prob = 100 };
        P.places[PISTE_MELODIE][4 * t] = PLACES[t];
    }
    grain_defaut(P.grains[PISTE_MELODIE]);
    P.grains[PISTE_MELODIE][G_LECTURE] = LECTURE_TABLE;
    seq_init(&P);
    VERIFIER(synthe_sample(PISTE_MELODIE, &table), "la table est refusée");
    moteur_rendre(son, BLOC);
    seq_lecture();
    moteur_rendre(son, 4 * TEMPS);
    seq_arret();
    int passages[4];
    for (int t = 0; t < 4; t++)
        passages[t] = passages_par_zero(son, t * TEMPS + 1500, 6000);
    printf("  passages par zéro à chaque temps : %d, %d, %d, %d\n", passages[0], passages[1], passages[2], passages[3]);
    VERIFIER(passages[0] > 20 && abs(passages[2] - passages[0]) <= 2 && abs(passages[1] - 3 * passages[0]) <= 4
                 && abs(passages[3] - passages[1]) <= 2,
             "les pas ne jouent pas leur cycle : %d, %d, %d, %d passages", passages[0], passages[1], passages[2], passages[3]);
    synthe_sample(PISTE_MELODIE, NULL);
    synthe_init();
}

int main(int argc, char **argv)
{
    if (argc > 1 && !strcmp(argv[1], "prereglages"))
    {
        synthe_init();
        ecrire_prereglages();
        return 0;
    }
    if (argc > 1 && !strcmp(argv[1], "tekno"))
    {
        synthe_init();
        ecrire_tekno();
        return 0;
    }
    synthe_init();
    essai_accords();
    essai_accords_lies();
    essai_synthe();
    essai_changer_jeu();
    essai_voix_et_modes();
    essai_sequenceur();
    essai_pistes_longues();
    essai_egrenage();
    essai_rtp();
    essai_notes_tenues();
    essai_horloge_irreguliere();
    essai_patchs_au_hasard();
    essai_rtp_hasard();
    essai_horloge_ds();
    essai_sortie_clic();
    essai_pupitre();
    essai_sortie_separee();
    essai_son_ailleurs();
    essai_repos();
    essai_glisse();
    essai_temps_echo();
    essai_midi_horodate();
    essai_faux_mac();
    essai_horloge_datee();
    essai_tempo_minute();
    essai_avance();
    essai_fichiers();
    essai_progressions_projet();
    essai_morceaux();
    essai_accords_partout();
    essai_notes_affichees();
    essai_batterie();
    essai_frappes();
    essai_set();
    essai_progressions_regle();
    essai_progressions_reprendre();
    essai_ensemble_suivre();
    essai_ensemble_protocole();
    essai_ensemble_progressions();
    essai_ensemble_ecart();
    essai_ensemble_horloges(false);
    essai_ensemble_horloges(true);
    essai_miroir_protocole();
    essai_miroir_pertes();
    essai_miroir();
    essai_envoi();
    essai_rendu_rapide();
    essai_futs_samples();
    essai_etouffement();
    essai_places_et_temps();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
