// TakoTakt Lab, essais : la phrase, l'accord d'essai et le clavier, sans écran
// (fiche L16).
//
// Le synthé dit chaque note commencée et finie (synthe_espion) ; on les date en
// blocs calculés. Les notes attendues sont écrites ici, à la main ; leur date,
// celle que donne le tempo en secondes.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe.h"
#include "modele/phrase.h"

typedef struct
{
    int bloc, quoi, note, vel;
} trace_t;

#define TRACE_MAX 4096
static trace_t trace[TRACE_MAX], attendu[TRACE_MAX];
static int nb_trace, nb_attendu;
static uint32_t depart;         // le bloc d'avant le premier mesuré
static int tenues[128];         // ce que le synthé tient

static void espion(int quoi, int piste, int note, int velocite)
{
    (void)piste;
    if (quoi == ESPION_ON || quoi == ESPION_OFF)
    {
        tenues[note] = quoi == ESPION_ON;
        if (nb_trace < TRACE_MAX)
            trace[nb_trace++] = (trace_t){ (int)(labo_blocs() - depart) - 1, quoi, note, velocite };
    }
}

static int nb_tenues(void)
{
    int n = 0;
    for (int i = 0; i < 128; i++)
        n += tenues[i];
    return n;
}

static void blocs(int n)
{
    int16_t b[BLOC * 2];
    for (int i = 0; i < n; i++)
        labo_bloc(b);
}

static void reparer(void)
{
    phrase_arreter();
    phrase_essai(false);
    clavier_tout_lacher();
    labo_init();
    labo_muet(false);
    son_demarrer();
    blocs(2);
    memset(tenues, 0, sizeof(tenues));
    nb_trace = 0;
    depart = labo_blocs();
}

// Le bloc où tombe une impulsion, au tempo donné : sa date en secondes, comptée
// en trames de la vraie fréquence, arrondie au bloc qui suit.
static int bloc_de(int impulsion, int tempo)
{
    double s = impulsion * 60.0 / (PHRASE_NOIRE * (double)tempo);
    double trames = s * HORLOGE_BUS / TOPS_PAR_TRAME;
    return (int)ceil(trames / BLOC - 1e-7);
}

// Les notes attendues : mesure par mesure, à la double croche, pour Fa dièse
// mineur (la tonalité de départ), octave 3. Écrites à la main, note par note :
// Dmaj7, C#m7, D#/F#, Dmaj7.
typedef struct
{
    int pas, duree, note;
} note_t;

static const note_t CHORD_[] = { { 0, 16, 54 }, { 0, 16, 57 }, { 0, 16, 61 } };         // F#m : F#2 A2 C#3
static const note_t CHORDS_[4][4] =
{
    { { 0, 16, 50 }, { 0, 16, 54 }, { 0, 16, 57 }, { 0, 16, 61 } },        // Dmaj7 : D2 F#2 A2 C#3
    { { 0, 16, 49 }, { 0, 16, 52 }, { 0, 16, 56 }, { 0, 16, 59 } },        // C#m7 : C#2 E2 G#2 B2
    { { 0, 16, 54 }, { 0, 16, 58 }, { 0, 16, 63 }, { 0, 16, 67 } },        // D#/F# : F#2 A#2 D#3 G3
    { { 0, 16, 50 }, { 0, 16, 54 }, { 0, 16, 57 }, { 0, 16, 61 } },        // Dmaj7
};
static const int ARP_[4][4] = { { 50, 54, 57, 61 }, { 49, 52, 56, 59 }, { 54, 58, 63, 67 }, { 50, 54, 57, 61 } };
static const int ARP_ORDRE[16] = { 0, 1, 2, 3, 2, 1, 2, 1, 0, 1, 2, 3, 2, 1, 2, 1 };
static const int BASSE_[4][6] =
{
    { 38, 38, 50, 38, 45, 50 }, { 37, 37, 49, 37, 44, 49 }, { 42, 42, 54, 42, 49, 54 }, { 38, 38, 50, 38, 45, 50 },
};
static const int BASSE_PAS[6][2] = { { 0, 3 }, { 3, 3 }, { 6, 2 }, { 8, 4 }, { 12, 2 }, { 14, 2 } };
static const note_t LEAD_[4][4] =
{
    { { 0, 6, 73 }, { 6, 2, 69 }, { 8, 4, 71 }, { 12, 4, 73 } },        // C# A B C#
    { { 0, 6, 76 }, { 6, 2, 73 }, { 8, 8, 71 } },                       // E C# B
    { { 0, 6, 75 }, { 6, 2, 73 }, { 8, 4, 70 }, { 12, 4, 73 } },        // D# C# A# C#
    { { 0, 6, 69 }, { 6, 2, 68 }, { 8, 8, 66 } },                       // A G# F#
};
static const int LEAD_NB[4] = { 4, 3, 4, 3 };

// La mesure m de la phrase : ses notes.
static int mesure(int phrase, int m, note_t *n)
{
    int k = 0;
    switch (phrase)
    {
        case PHRASE_CHORD:
            for (; k < 3; k++)
                n[k] = CHORD_[k];
            break;
        case PHRASE_CHORDS:
            for (; k < 4; k++)
                n[k] = CHORDS_[m][k];
            break;
        case PHRASE_ARP:
            for (; k < 16; k++)
                n[k] = (note_t){ k, 1, ARP_[m][ARP_ORDRE[k]] };
            break;
        case PHRASE_BASS:
            for (; k < 6; k++)
                n[k] = (note_t){ BASSE_PAS[k][0], BASSE_PAS[k][1], BASSE_[m][k] };
            break;
        default:
            for (; k < LEAD_NB[m]; k++)
                n[k] = LEAD_[m][k];
            break;
    }
    return k;
}

static void ajouter(int bloc, int quoi, int note)
{
    if (nb_attendu < TRACE_MAX)
        attendu[nb_attendu++] = (trace_t){ bloc, quoi, note, 0 };
}

// Les notes sur trois boucles. « Chord » à 100 % : l'accord tenu ne repart pas
// d'une mesure à l'autre.
static void attendre_phrase(int phrase, int tempo, int longueur, int fin_bloc)
{
    static note_t n[512];
    static int debut[512], fin[512];
    int nb = 0;
    bool lies = longueur >= 100 && phrase == PHRASE_CHORD;
    for (int boucle = 0; boucle < 3; boucle++)
        for (int m = 0; m < 4; m++)
        {
            note_t ici[16];
            int k = mesure(phrase, m, ici);
            for (int i = 0; i < k; i++)
            {
                int d = (boucle * 4 + m) * PHRASE_MESURE + ici[i].pas * 24;
                int f = d + ici[i].duree * 24 * longueur / 100;
                bool liee = false;
                for (int j = nb - 1; j >= 0 && lies && !liee; j--)
                    if (n[j].note == ici[i].note && fin[j] == d)
                    {
                        fin[j] = f;
                        liee = true;
                    }
                if (!liee)
                {
                    n[nb] = ici[i];
                    debut[nb] = d;
                    fin[nb] = f;
                    nb++;
                }
            }
        }
    nb_attendu = 0;
    for (int i = 0; i < nb; i++)
    {
        if (bloc_de(debut[i], tempo) < fin_bloc)
            ajouter(bloc_de(debut[i], tempo), ESPION_ON, n[i].note);
        if (bloc_de(fin[i], tempo) < fin_bloc)
            ajouter(bloc_de(fin[i], tempo), ESPION_OFF, n[i].note);
    }
}

static int par_bloc(const void *a, const void *b)
{
    const trace_t *x = a, *y = b;
    if (x->bloc != y->bloc)
        return x->bloc - y->bloc;
    if (x->note != y->note)
        return x->note - y->note;
    return x->quoi - y->quoi;
}

static void essai_phrases(void)
{
    static const char *const NOMS[NB_PHRASES] = { "Chord", "Chords", "Arp", "Bass", "Lead" };
    static const int TEMPOS[2] = { 90, 150 };
    static const int LONGUEURS[2] = { 100, 50 };
    for (int phrase = 0; phrase < NB_PHRASES; phrase++)
        for (int t = 0; t < 2; t++)
            for (int l = 0; l < 2; l++)
            {
                char titre[96];
                snprintf(titre, sizeof(titre), "%s à %d BPM, LENGTH %d : les notes, à leur bloc", NOMS[phrase], TEMPOS[t],
                         LONGUEURS[l]);
                banc_titre(titre);
                reparer();
                son_regler(R_PLAY_PHRASE, phrase);
                son_regler(R_PLAY_TEMPO, TEMPOS[t]);
                son_regler(R_PLAY_LENGTH, LONGUEURS[l]);
                son_regler(R_PLAY_VELOCITY, 87);
                nb_trace = 0;
                depart = labo_blocs();
                // Deux boucles et un temps.
                int fin = bloc_de(2 * PHRASE_LONGUEUR + PHRASE_NOIRE, TEMPOS[t]);
                phrase_lancer();
                blocs(fin);
                attendre_phrase(phrase, TEMPOS[t], LONGUEURS[l], fin);

                // Une même note rejouée : lâchée d'abord ; une note qui en
                // remplace une autre : la neuve d'abord (le mono lié).
                for (int i = 0; i < nb_trace; i++)
                    for (int j = i + 1; j < nb_trace && trace[j].bloc == trace[i].bloc; j++)
                        VERIFIER(!(trace[i].quoi == ESPION_ON && trace[j].quoi == ESPION_OFF && trace[i].note == trace[j].note),
                                 "bloc %d : la note %d posée puis lâchée", trace[i].bloc, trace[i].note);
                for (int i = 0; i < nb_trace; i++)
                    if (trace[i].quoi == ESPION_ON)
                        VERIFIER(trace[i].vel == 87, "bloc %d : la vélocité %d", trace[i].bloc, trace[i].vel);
                qsort(trace, (size_t)nb_trace, sizeof(trace[0]), par_bloc);
                qsort(attendu, (size_t)nb_attendu, sizeof(attendu[0]), par_bloc);
                VERIFIER(nb_trace == nb_attendu, "%d notes, %d attendues", nb_trace, nb_attendu);
                for (int i = 0; i < nb_trace && i < nb_attendu; i++)
                {
                    bool pareil = par_bloc(&trace[i], &attendu[i]) == 0;
                    VERIFIER(pareil, "note %d : bloc %d %s %d, attendu bloc %d %s %d", i, trace[i].bloc,
                             trace[i].quoi == ESPION_ON ? "on" : "off", trace[i].note, attendu[i].bloc,
                             attendu[i].quoi == ESPION_ON ? "on" : "off", attendu[i].note);
                    if (!pareil)
                        break;
                }

                banc_titre("arrêter relâche tout");
                phrase_arreter();
                VERIFIER(!phrase_joue() && nb_tenues() == 0 && phrase_place() == -1, "%d notes encore tenues", nb_tenues());
                nb_trace = 0;
                blocs(3000);
                VERIFIER(nb_trace == 0, "%d notes après l'arrêt", nb_trace);
            }
}

// La liste des notes que rend phrase_notes, en texte.
static void essai_dessin(void)
{
    banc_titre("les notes pour le dessin : la tonalité, l'octave, LENGTH, les liaisons");
    reparer();
    phrase_note_t n[PHRASE_NOTES_MAX];
    int nb = phrase_notes(n, PHRASE_NOTES_MAX);
    // Chords : un accord de quatre notes par mesure, seize notes d'une mesure.
    VERIFIER(nb == 16 && n[4].debut == PHRASE_MESURE && n[4].fin == 2 * PHRASE_MESURE, "Chords : %d notes", nb);
    son_regler(R_PLAY_PHRASE, PHRASE_CHORD);
    nb = phrase_notes(n, PHRASE_NOTES_MAX);
    VERIFIER(nb == 3 && n[0].fin == PHRASE_LONGUEUR, "Chord, tenu : %d notes, jusqu'à %d", nb, n[0].fin);
    son_regler(R_PLAY_PHRASE, PHRASE_CHORDS);
    son_regler(R_PLAY_LENGTH, 50);
    nb = phrase_notes(n, PHRASE_NOTES_MAX);
    VERIFIER(nb == 16 && n[0].debut == 0 && n[0].fin == PHRASE_MESURE / 2, "LENGTH 50 : %d notes, %d à %d", nb, n[0].debut,
             n[0].fin);

    // Do mineur, octave 4 : G#maj7 (G# C D# G), Gm7 (G A# D F), A/C (C E A C#), G#maj7.
    son_regler(R_PLAY_KEY, 0);
    son_regler(R_PLAY_OCTAVE, 4);
    nb = phrase_notes(n, PHRASE_NOTES_MAX);
    static const int DO[16] = { 68, 72, 75, 79, 67, 70, 74, 77, 60, 64, 69, 73, 68, 72, 75, 79 };
    VERIFIER(nb == 16, "Do mineur : %d notes", nb);
    for (int i = 0; i < nb && i < 16; i++)
        VERIFIER(n[i].note == DO[i], "Do mineur, octave 4, note %d : %d, pas %d", i, n[i].note, DO[i]);
    char accords[PHRASE_TEXTE];
    phrase_accords(accords);
    VERIFIER(!strcmp(accords, "G#maj7 Gm7 A/C G#maj7"), "les accords : %s", accords);
    son_regler(R_PLAY_PHRASE, PHRASE_CHORD);
    phrase_accords(accords);
    VERIFIER(!strcmp(accords, "Cm, held."), "Chord : %s", accords);
    son_regler(R_PLAY_KEY, 6);
    son_regler(R_PLAY_PHRASE, PHRASE_CHORDS);
    phrase_accords(accords);
    VERIFIER(!strcmp(accords, "Dmaj7 C#m7 D#/F# Dmaj7"), "les accords : %s", accords);
    // Dans chaque tonalité, le texte tient sur une ligne de l'écran du haut.
    for (int ton = 0; ton < 12; ton++)
    {
        son_regler(R_PLAY_KEY, ton);
        phrase_accords(accords);
        VERIFIER(strlen(accords) <= 24, "ton %d : « %s », %d caractères", ton, accords, (int)strlen(accords));
    }
    son_regler(R_PLAY_KEY, 6);

    // Chaque phrase, à chaque tonalité et chaque octave : des notes jouables,
    // dans les quatre mesures, aucune de durée nulle.
    for (int phrase = 0; phrase < NB_PHRASES; phrase++)
        for (int ton = 0; ton < 12; ton++)
            for (int oct = 1; oct <= 5; oct++)
            {
                son_regler(R_PLAY_PHRASE, phrase);
                son_regler(R_PLAY_KEY, ton);
                son_regler(R_PLAY_OCTAVE, oct);
                son_regler(R_PLAY_LENGTH, 10);
                nb = phrase_notes(n, PHRASE_NOTES_MAX);
                VERIFIER(nb > 0, "phrase %d : aucune note", phrase);
                for (int i = 0; i < nb; i++)
                    VERIFIER(n[i].note >= 24 && n[i].note <= 112 && n[i].debut >= 0 && n[i].fin > n[i].debut
                             && n[i].fin <= PHRASE_LONGUEUR, "phrase %d, ton %d, octave %d : note %d de %d à %d",
                             phrase, ton, oct, n[i].note, n[i].debut, n[i].fin);
            }
}

static void essai_temps(void)
{
    banc_titre("le tempo changé en route : la place continue, sans saut");
    reparer();
    son_regler(R_PLAY_TEMPO, 90);
    phrase_lancer();
    int avant = 2000, apres = 1500;
    blocs(avant);
    son_regler(R_PLAY_TEMPO, 150);
    blocs(apres);
    double s_bloc = BLOC * (double)TOPS_PAR_TRAME / HORLOGE_BUS;
    int voulue = (int)(((avant - 1) * 90 + apres * 150) * s_bloc * PHRASE_NOIRE / 60.0);
    VERIFIER(abs(phrase_place() - voulue) <= 1, "à l'impulsion %d, pas %d", phrase_place(), voulue);

    banc_titre("la place revient au début après quatre mesures");
    reparer();
    son_regler(R_PLAY_TEMPO, 240);
    phrase_lancer();
    blocs(bloc_de(PHRASE_LONGUEUR, 240) + 1);
    VERIFIER(phrase_place() >= 0 && phrase_place() < 2, "place %d", phrase_place());
    phrase_arreter();
}

static void essai_accord(void)
{
    banc_titre("Y : l'accord de KEY à OCTAVE ; ses notes se lâchent même si KEY a changé");
    reparer();
    phrase_essai(true);
    VERIFIER(phrase_essai_tenu() && tenues[54] && tenues[57] && tenues[61] && nb_tenues() == 3, "Fa dièse mineur, octave 3");
    son_regler(R_PLAY_KEY, 0);
    phrase_essai(true);                  // la touche reste tenue : rien ne repart
    VERIFIER(nb_tenues() == 3 && tenues[54], "le même accord tant qu'il est tenu");
    phrase_essai(false);
    VERIFIER(nb_tenues() == 0, "%d notes après Y lâché", nb_tenues());
    son_regler(R_PLAY_OCTAVE, 4);
    phrase_essai(true);
    VERIFIER(tenues[60] && tenues[63] && tenues[67] && nb_tenues() == 3, "Do mineur, octave 4");
    phrase_essai(false);

    banc_titre("une note tenue par la phrase et par Y : elle ne s'éteint qu'au dernier qui la lâche");
    reparer();
    son_regler(R_PLAY_PHRASE, PHRASE_CHORD);
    phrase_lancer();
    blocs(10);
    phrase_essai(true);
    phrase_arreter();
    VERIFIER(tenues[54] && tenues[57] && tenues[61], "Y tient encore son accord");
    phrase_essai(false);
    VERIFIER(nb_tenues() == 0, "%d notes", nb_tenues());
}

static void essai_clavier(void)
{
    banc_titre("le clavier : poser, glisser, lever ; la force");
    reparer();
    clavier_poser(64, 112);
    VERIFIER(tenues[64] && clavier_tenue(64) && trace[nb_trace - 1].vel == 112, "posé");
    clavier_glisser(65, 40);
    VERIFIER(!tenues[64] && tenues[65] && nb_tenues() == 1, "glissé de Mi à Fa");
    nb_trace = 0;
    clavier_glisser(65, 40);
    VERIFIER(nb_trace == 0, "sur la même touche, rien ne repart");
    clavier_lever();
    VERIFIER(nb_tenues() == 0 && !clavier_tenue(65), "levé");

    banc_titre("HOLD : toucher garde, retoucher lâche, éteindre lâche tout");
    son_regler(R_PLAY_HOLD, 1);
    clavier_poser(69, 100);
    clavier_glisser(71, 100);
    clavier_lever();
    clavier_poser(72, 100);
    clavier_lever();
    clavier_poser(76, 100);
    clavier_lever();
    blocs(50);
    VERIFIER(tenues[69] && tenues[72] && tenues[76] && nb_tenues() == 3, "%d notes gardées (le glissé n'en ajoute pas)",
             nb_tenues());
    int n[8];
    VERIFIER(clavier_notes(n, 8) == 3 && n[0] == 69 && n[1] == 72 && n[2] == 76, "la liste des notes tenues");
    clavier_poser(72, 100);
    clavier_lever();
    VERIFIER(!tenues[72] && nb_tenues() == 2, "retouchée, lâchée");
    son_regler(R_PLAY_HOLD, 0);
    blocs(2);
    VERIFIER(nb_tenues() == 0 && clavier_notes(n, 8) == 0, "HOLD éteint : %d notes", nb_tenues());

    banc_titre("micro ouvert, rendu (labo_muet) : rien ne joue, la phrase s'arrête, le clavier lâche");
    reparer();
    phrase_lancer();
    son_regler(R_PLAY_HOLD, 1);
    clavier_poser(69, 100);
    clavier_lever();
    blocs(20);
    labo_muet(true);
    VERIFIER(!phrase_joue() && !clavier_tenue(69) && phrase_place() == -1, "muet : ni phrase ni clavier");
    nb_trace = 0;
    blocs(100);
    phrase_lancer();
    phrase_essai(true);
    clavier_poser(60, 100);
    VERIFIER(!phrase_essai_tenu() && !phrase_joue() && nb_trace == 0, "%d notes pendant le silence", nb_trace);
    labo_muet(false);
    nb_trace = 0;
    blocs(100);
    VERIFIER(!phrase_joue() && !clavier_tenue(69) && !clavier_tenue(60), "après : rien ne reprend seul");
    VERIFIER(nb_trace == 0 || trace[0].quoi == ESPION_OFF, "aucune note rejouée après le silence");
    phrase_lancer();
    blocs(3);
    VERIFIER(phrase_joue(), "et START relance");
    phrase_arreter();
}

int main(void)
{
    synthe_espion = espion;
    essai_phrases();
    essai_dessin();
    essai_temps();
    essai_accord();
    essai_clavier();
    return banc_bilan("phrase");
}
