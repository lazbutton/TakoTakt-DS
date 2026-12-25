// TakoTakt Lab : la table de tous les réglages.
//
// Les 40 du synthé gardent leur P_… et leurs bornes (PARAMS du cœur) ; leurs
// textes reprennent les lois de synthe_texte_valeur, écrites à l'anglaise.
// Ceux du Lab suivent, dans l'ordre de la planche « Où va quoi ». Les textes de
// l'écran sont en anglais, tels que les planches les écrivent.
//
// Une aide : trois lignes de AIDE_MAX (24) caractères au plus, que l'écran du
// haut écrit à droite du réglage tenu (l'essai du modèle les compte). Le
// signe moins s'écrit « – » (U+2013, que les polices de la ROM ont).

#include <stdio.h>
#include <string.h>

#include "modele/prise.h"
#include "modele/son.h"
#include "moteur/moteur.h"

static const char *const FORMES[] = { "Saw", "Square", "Tri", "Sine", "Noise" };
static const char *const FILTRES[] = { "Low", "Band", "High" };
static const char *const JEUX[] = { "Poly", "Mono", "Legato" };
static const char *const LFOS[] = { "Tri", "Square", "Saw", "Random", "Sine" };
static const char *const MODES[] = { "Mix", "Sync", "FM", "Ring" };
static const char *const OFF_ON[] = { "Off", "On" };
static const char *const BOUCLES[] = { "Off", "On", "Ping" };
static const char *const PHASES[] = { "Free", "Locked" };
static const char *const VERS[] = { "Cutoff", "Pan", "Pitch", "Width", "Level" };
static const char *const ALLURES[] = { "Sine", "Tri", "Saw", "Square" };
static const char *const TOURS[] = { "1", "2", "3", "4", "6", "8" };
static const char *const CHORUS[] = { "Light", "Rich", "Wide" };
static const char *const ESPACES[] = { "Room", "Hall", "Plate", "Cloud" };
static const char *const NIVEAUX[] = { "Auto", "As is" };
static const char *const PHRASES[] = { "Chord", "Chords", "Arp", "Bass", "Lead" };
static const char *const TONS[] = { "C minor", "C# minor", "D minor", "D# minor", "E minor", "F minor",
                                    "F# minor", "G minor", "G# minor", "A minor", "A# minor", "B minor" };
static const char *const ZONES[] = { "1", "2", "3", "4", "6", "8" };
static const char *const TETES[] = { "0.5 s", "1.0 s", "2.0 s", "4.0 s" };
static const char *const BOUCLES_S[] = { "1.0 s", "2.0 s", "4.0 s", "8.0 s" };
static const char *const FREQS[] = { "16 k", "32 k" };
// LENGTH : les trois premières sur la DS, les six sur une machine forte (reglage_max).
static const char *const DUREES[] = { "2 s", "4 s", "8 s", "15 s", "30 s", "60 s" };
static const char *const DEPARTS[] = { "Hold", "Sound" };
static const char *const GAINS[] = { "Low", "Mid", "High", "Max" };
// Le sampler. Les choix du nuage sont dans l'ordre des octets du bloc (grain.h).
static const char *const LECTURES[] = { "Straight", "Grains", "Table" };
static const char *const GRAINS[] = { "Bell", "Tri", "Perc", "Reverse" };
static const char *const INTERVALLES[] = { "Off", "Oct up", "Oct down", "Fifth", "Fourth", "Both oct" };
static const char *const DIVISIONS[] = { "Free", "1/4", "1/8", "1/8 T", "1/16", "1/16 T", "1/32" };
static const char *const NUAGES[] = { "Per note", "One" };
static const char *const EPAISSEURS[] = { "16", "48", "100", "200" };
static const char *const TRANCHES[] = { "Off", "Hits", "Equal" };
static const char *const DISPOSITIONS[] = { "Pitch", "Kit" };
static const char *const MESURES[] = { "1 bar", "2 bars", "4 bars", "8 bars" };

#define PLEINE JAUGE_PLEINE
#define MILIEU JAUGE_MILIEU
#define CRANS JAUGE_CRANS
// Les formes les plus courantes d'une ligne de la table.
#define NOMBRE(nom, titre, min, max, depart, unite, ...) \
    { nom, titre, min, max, depart, 0, PLEINE, TX_NOMBRE, unite, NULL, { __VA_ARGS__ } }
#define SIGNE(nom, titre, min, max, depart, centre, unite, ...) \
    { nom, titre, min, max, depart, centre, MILIEU, TX_SIGNE, unite, NULL, { __VA_ARGS__ } }
#define CHOIX(nom, titre, noms, depart, ...) \
    { nom, titre, 0, (int16_t)(sizeof(noms) / sizeof(noms[0]) - 1), depart, 0, CRANS, TX_CHOIX, "", noms, { __VA_ARGS__ } }
#define LOI(nom, titre, min, max, depart, loi, ...) \
    { nom, titre, min, max, depart, 0, PLEINE, loi, "", NULL, { __VA_ARGS__ } }
#define ENVELOPPE "1 ms to 10 s", "Squares: attack, decay", "and sustain, release."
#define SAUTS "Some grains jump: an", "octave, a fifth or", "a fourth."
#define TAILLE "5 to 500 ms", "How long each grain", "lasts."
#define DENSITE "1 to 100 a second", "How many grains start.", ""
#define SAMPLE "On: the sound goes out", "as a sample."

// La plus longue prise que la table sache dire : 60 s, en centièmes.
#define REC_CENTIEMES 6000

const reglage_t REGLAGES[NB_REGLAGES] =
{
    // SYNTH · OSC
    [P_FORME1] = CHOIX("WAVE 1", NULL, FORMES, 0, "Saw, Square, Tri, Sine", "or Noise.", "The first oscillator."),
    [P_FORME2] = CHOIX("WAVE 2", NULL, FORMES, 0, "Saw, Square, Tri, Sine", "or Noise.", "The second oscillator."),
    [P_DEMITONS] = SIGNE("SEMI", "SEMITONES", 0, 48, 24, 24, "", "–24 to +24 semitones", "Osc 2 against osc 1.", ""),
    [P_DESACCORD] = SIGNE("FINE", NULL, 0, 100, 50, 50, "c", "–50 to +50", "Osc 2 against osc 1:",
                          "the waves beat slowly."),
    [P_LARGEUR] = NOMBRE("WIDTH", "PULSE WIDTH", 0, 127, 0, "", "0 to 127", "How thin the square", "wave is. 0: even."),
    [P_MODE] = CHOIX("MODE", "OSC MODE", MODES, 0, "Mix: side by side.", "Sync, FM, Ring: osc 2", "shapes osc 1."),
    [P_FM] = NOMBRE("FM", "FM AMOUNT", 0, 127, 0, "", "0 to 127", "How hard osc 2 bends", "osc 1. FM mode only."),
    [P_ENV_MOD] = SIGNE("ENV MOD", NULL, 0, 127, 64, 64, "", "–64 to +63", "The filter envelope", "moves pitch or FM."),
    // SYNTH · MIX
    [P_MIX] = NOMBRE("MIX", "OSC MIX", 0, 127, 0, "", "0: osc 1 alone.", "127: osc 2 alone.", "64: both."),
    [P_SUB] = NOMBRE("SUB", NULL, 0, 127, 0, "", "0 to 127", "A square one octave", "below."),
    [P_BRUIT] = NOMBRE("NOISE", NULL, 0, 127, 0, "", "0 to 127", "White noise, mixed in", "before the filter."),
    [P_UNISSON] = { "UNISON", NULL, 0, 3, 0, 0, CRANS, TX_VOIX, "", NULL,
                    { "1 to 4, played live.", "More than 4:", "PUSH › STACK." } },
    [P_ECART] = LOI("SPREAD", NULL, 0, 127, 40, TX_SYNTHE, "0 to 50 cents", "How far apart the", "unison voices are."),
    [P_STEREO] = NOMBRE("STEREO", NULL, 0, 127, 90, "", "0 to 127", "How wide the unison", "voices sit."),
    // SYNTH · FILTER
    [P_FILTRE] = CHOIX("TYPE", "FILTER TYPE", FILTRES, 0, "Low: cuts the highs.", "Band: keeps a band.",
                       "High: cuts the lows."),
    [P_COUPURE] = LOI("CUTOFF", NULL, 0, 127, 127, TX_SYNTHE, "26 Hz to 16.7 kHz", "Square: across, cutoff;",
                      "up, resonance."),
    [P_RESO] = NOMBRE("RESO", "RESONANCE", 0, 127, 0, "", "0 to 127", "A peak at the cutoff.", "High: it whistles."),
    [P_ENV_FILTRE] = SIGNE("ENV", "FILTER ENVELOPE", 0, 127, 64, 64, "", "–64 to +63", "How far the envelope",
                           "moves the cutoff."),
    [P_SUIVI] = NOMBRE("KEY", "KEY FOLLOW", 0, 127, 64, "", "0 to 127", "High notes open the", "filter more."),
    [P_VELOCITE] = NOMBRE("VELO", "VELOCITY", 0, 127, 0, "", "0 to 127", "Hard notes open the", "filter more."),
    [P_SATURATION] = NOMBRE("DRIVE", NULL, 0, 127, 0, "", "0 to 127", "Grit before the filter.", ""),
    // SYNTH · ENV
    [P_AA] = LOI("AMP A", "AMP ATTACK", 0, 127, 0, TX_SYNTHE, ENVELOPPE),
    [P_AD] = LOI("AMP D", "AMP DECAY", 0, 127, 0, TX_SYNTHE, ENVELOPPE),
    [P_AS] = NOMBRE("AMP S", "AMP SUSTAIN", 0, 127, 127, "", "0 to 127", "Where the level rests", "while you hold."),
    [P_AR] = LOI("AMP R", "AMP RELEASE", 0, 127, 20, TX_SYNTHE, ENVELOPPE),
    [P_FA] = LOI("FLT A", "FILTER ATTACK", 0, 127, 0, TX_SYNTHE, ENVELOPPE),
    [P_FD] = LOI("FLT D", "FILTER DECAY", 0, 127, 0, TX_SYNTHE, ENVELOPPE),
    [P_FS] = NOMBRE("FLT S", "FILTER SUSTAIN", 0, 127, 127, "", "0 to 127", "Where the cutoff rests", "while you hold."),
    [P_FR] = LOI("FLT R", "FILTER RELEASE", 0, 127, 0, TX_SYNTHE, ENVELOPPE),
    // SYNTH · LFO
    [P_LFO_FORME] = CHOIX("SHAPE", "LFO SHAPE", LFOS, 0, "Tri, Square, Saw,", "Random or Sine.", ""),
    [P_LFO_VITESSE] = LOI("RATE", NULL, 0, 127, 40, TX_SYNTHE, "0.05 to 20 Hz", "How fast the LFO turns.", ""),
    [P_LFO_HAUTEUR] = NOMBRE("PITCH", "LFO TO PITCH", 0, 127, 0, "", "0 to 127", "Vibrato.", ""),
    [P_LFO_FILTRE] = NOMBRE("FILTER", "LFO TO FILTER", 0, 127, 0, "", "0 to 127", "The LFO moves the", "cutoff."),
    [P_LFO_LARGEUR] = NOMBRE("WIDTH", "LFO TO WIDTH", 0, 127, 0, "", "0 to 127", "The LFO moves the",
                             "width of the squares."),
    [P_TREMOLO] = NOMBRE("TREMOLO", "LFO TO LEVEL", 0, 127, 0, "", "0 to 127", "The LFO moves the", "volume."),
    // SYNTH · AMP
    [P_VOLUME] = NOMBRE("VOLUME", NULL, 0, 127, 100, "", "0 to 127", "TakoTakt DS keeps", "this volume."),
    [P_PAN] = { "PAN", NULL, 0, 127, 64, 64, MILIEU, TX_PAN, "", NULL, { "Left to right.", "", "" } },
    [P_ECHO] = NOMBRE("ECHO", "ECHO SEND", 0, 127, 0, "", "0 to 127", "How much goes to the", "echo of TakoTakt DS."),
    [P_GLISSE] = LOI("GLIDE", NULL, 0, 127, 0, TX_SYNTHE, "Off, then longer.", "Each note slides from", "the one before."),
    [P_JEU] = CHOIX("PLAY", "PLAY MODE", JEUX, 0, "Poly: chords.", "Mono: one note, retrig.", "Legato: tied notes."),

    // SYNTH · REC : la prise comme source (les temps en centièmes de seconde)
    // (dans la table, jusqu'à la plus longue prise d'une machine forte ; reglage_max dit celle de la machine)
    [R_REC_START] = LOI("START", "TAKE START", 0, REC_CENTIEMES, 0, TX_CENTIEMES, "Where the take begins.",
                        "Drag the left square.", ""),
    [R_REC_END] = LOI("END", "TAKE END", 0, REC_CENTIEMES, 800, TX_CENTIEMES, "Where the take ends.", "Drag the right square.", ""),
    [R_REC_ROOT] = LOI("ROOT", "ROOT NOTE", 24, 96, 69, TX_NOTE, "The note the take was", "sung at. The Lab",
                       "proposes it."),
    [R_REC_FINE] = SIGNE("FINE", "ROOT FINE", -50, 50, 0, 0, "c", "–50 to +50 cents", "Tunes the take.", ""),
    [R_REC_REVERSE] = CHOIX("REVERSE", NULL, OFF_ON, 0, "Plays the take", "backwards.", ""),
    [R_REC_LOOP] = CHOIX("LOOP", "TAKE LOOP", BOUCLES, 1, "Off: the take ends.", "On: it loops forward.",
                         "Ping: there and back."),
    [R_REC_LOOP_AT] = LOI("LOOP AT", NULL, 0, REC_CENTIEMES, 0, TX_CENTIEMES, "The end fades into", "this point over XFADE:",
                          "no click at the seam."),
    [R_REC_XFADE] = NOMBRE("XFADE", "CROSSFADE", 0, 500, 40, "ms", "0 to 500 ms", "How long the end fades",
                           "into the loop point."),

    // PUSH · STACK
    [R_STACK_ON] = CHOIX("STACK", NULL, OFF_ON, 0, "Up to 7 voices a note.", SAMPLE),
    [R_STACK_VOICES] = { "VOICES", "VOICES A NOTE", 1, 7, 3, 0, CRANS, TX_NOMBRE, "voices", NULL,
                         { "1 to 7", "More voices than", "TakoTakt DS can play." } },
    [R_STACK_DETUNE] = NOMBRE("DETUNE", NULL, 0, 50, 18, "c", "0 to 50 cents", "Spread over the voices", "of a note."),
    [R_STACK_WIDTH] = NOMBRE("WIDTH", "STACK WIDTH", 0, 100, 80, "", "0 to 100", "0: all in the middle.",
                             "100: from left to right."),
    [R_STACK_DRIFT] = NOMBRE("DRIFT", NULL, 0, 100, 12, "", "0 to 100", "Each voice wanders", "slowly, on its own."),
    [R_STACK_LOW_OCT] = NOMBRE("LOW OCT", "LOW OCTAVE", 0, 100, 0, "", "0 to 100", "A voice one octave",
                               "below, at this level."),
    [R_STACK_HIGH_OCT] = NOMBRE("HIGH OCT", "HIGH OCTAVE", 0, 100, 0, "", "0 to 100", "A voice one octave",
                                "above, at this level."),
    [R_STACK_PHASE] = CHOIX("PHASE", NULL, PHASES, 0, "Free: each note differs.", "Locked: every note",
                            "starts the same."),
    // PUSH · MOTION
    [R_MOTION_ON] = CHOIX("MOTION", NULL, OFF_ON, 0, "Two slow movements.", SAMPLE),
    [R_MOTION_1_TO] = CHOIX("1 TO", "MOTION 1 · TO", VERS, MOTION_CUTOFF, "Cutoff, Pan, Pitch,", "Width or Level.", ""),
    [R_MOTION_1_SHAPE] = CHOIX("1 SHAPE", "MOTION 1 · SHAPE", ALLURES, 0, "Sine, Tri, Saw or", "Square.", ""),
    [R_MOTION_1_TURNS] = { "1 TURNS", "MOTION 1 · TURNS", 0, 5, 0, 0, CRANS, TX_TOURS, "a loop", TOURS,
                           { "1, 2, 3, 4, 6 or 8", "Whole turns: the loop", "closes without a seam." } },
    [R_MOTION_1_DEPTH] = NOMBRE("1 DEPTH", "MOTION 1 · DEPTH", 0, 100, 30, "", "0 to 100", "How far it moves.", ""),
    [R_MOTION_2_TO] = CHOIX("2 TO", "MOTION 2 · TO", VERS, MOTION_PAN, "Cutoff, Pan, Pitch,", "Width or Level.", ""),
    [R_MOTION_2_SHAPE] = CHOIX("2 SHAPE", "MOTION 2 · SHAPE", ALLURES, 1, "Sine, Tri, Saw or", "Square.", ""),
    [R_MOTION_2_TURNS] = { "2 TURNS", "MOTION 2 · TURNS", 0, 5, 2, 0, CRANS, TX_TOURS, "a loop", TOURS,
                           { "1, 2, 3, 4, 6 or 8", "Whole turns: the loop", "closes without a seam." } },
    [R_MOTION_2_DEPTH] = NOMBRE("2 DEPTH", "MOTION 2 · DEPTH", 0, 100, 20, "", "0 to 100", "How far it moves.", ""),
    // PUSH · CHORUS
    [R_CHORUS_ON] = CHOIX("CHORUS", NULL, OFF_ON, 0, "Three delays, a third", "apart. On: the sound",
                          "goes out as a sample."),
    [R_CHORUS_TYPE] = CHOIX("TYPE", "CHORUS TYPE", CHORUS, 1, "Light, Rich or Wide.", "", ""),
    [R_CHORUS_RATE] = LOI("RATE", "CHORUS RATE", 0, 100, 50, TX_CHORUS, "0.05 to 5 Hz", "Rates snap to the",
                          "loop, like MOTION."),
    [R_CHORUS_DEPTH] = NOMBRE("DEPTH", "CHORUS DEPTH", 0, 100, 40, "", "0 to 100", "How far the delays", "swing."),
    [R_CHORUS_WIDTH] = NOMBRE("WIDTH", "CHORUS WIDTH", 0, 100, 100, "", "0 to 100", "0: mono. 100: the three",
                              "delays spread wide."),
    [R_CHORUS_MIX] = NOMBRE("MIX", "CHORUS MIX", 0, 100, 35, "", "0 to 100", "0: dry. 100: only the", "chorus."),
    // PUSH · SPACE
    [R_SPACE_ON] = CHOIX("SPACE", NULL, OFF_ON, 0, "A reverb.", SAMPLE),
    [R_SPACE_TYPE] = CHOIX("TYPE", "SPACE TYPE", ESPACES, 1, "Room, Hall, Plate or", "Cloud.", ""),
    [R_SPACE_SIZE] = NOMBRE("SIZE", NULL, 0, 100, 60, "", "0 to 100", "How big the space is.", ""),
    [R_SPACE_DECAY] = LOI("DECAY", NULL, 0, 100, 64, TX_DECAY, "0.3 to 12 s", "The tail turns in the",
                          "loop. AMP R fades it."),
    [R_SPACE_DAMP] = NOMBRE("DAMP", NULL, 0, 100, 40, "", "0 to 100", "The highs of the tail", "die sooner."),
    [R_SPACE_PRE] = NOMBRE("PRE", "PRE-DELAY", 0, 100, 20, "ms", "0 to 100 ms", "A gap before the", "space answers."),
    [R_SPACE_MIX] = NOMBRE("MIX", "SPACE MIX", 0, 100, 30, "", "0 to 100", "0: dry. 100: only the", "space."),
    // PUSH · TONE
    [R_TONE_ON] = CHOIX("TONE", NULL, OFF_ON, 0, "Three bands and a", "grain. On: the sound", "goes out as a sample."),
    [R_TONE_LOW] = SIGNE("LOW", NULL, -12, 12, 0, 0, "dB", "–12 to +12 dB", "LEVEL Auto: measured,",
                         "set like factory sounds."),
    [R_TONE_MID] = SIGNE("MID", NULL, -12, 12, 0, 0, "dB", "–12 to +12 dB", "LEVEL Auto: measured,",
                         "set like factory sounds."),
    [R_TONE_MID_AT] = LOI("MID AT", NULL, 0, 100, 47, TX_MILIEU, "100 Hz to 8 kHz", "Where MID acts.", ""),
    [R_TONE_HIGH] = SIGNE("HIGH", NULL, -12, 12, 0, 0, "dB", "–12 to +12 dB", "LEVEL Auto: measured,",
                          "set like factory sounds."),
    [R_TONE_DRIVE] = NOMBRE("DRIVE", "TONE DRIVE", 0, 100, 0, "", "0 to 100", "A soft grain.", ""),
    [R_TONE_LEVEL] = CHOIX("LEVEL", NULL, NIVEAUX, 0, "Auto: measured, set", "like factory sounds.", "As is: left alone."),

    // PLAY
    [R_PLAY_PHRASE] = CHOIX("PHRASE", NULL, PHRASES, PHRASE_CHORDS, "Dmaj7 C#m7 D#/F# Dmaj7", "START plays and stops.",
                            "Y: one chord, any time."),
    [R_PLAY_KEY] = CHOIX("KEY", NULL, TONS, 6, "The key of the phrase.", "", ""),
    [R_PLAY_OCTAVE] = { "OCTAVE", NULL, 1, 5, 3, 0, CRANS, TX_NOMBRE, "", NULL, { "1 to 5", "", "" } },
    [R_PLAY_TEMPO] = NOMBRE("TEMPO", NULL, 40, 240, 90, "BPM", "40 to 240 BPM", "", ""),
    [R_PLAY_VELOCITY] = NOMBRE("VELOCITY", NULL, 1, 127, 100, "", "1 to 127", "How hard the phrase", "plays."),
    [R_PLAY_LENGTH] = NOMBRE("LENGTH", "NOTE LENGTH", 10, 100, 100, "%", "10 to 100 %", "How long each note",
                             "lasts. 100: tied."),
    [R_PLAY_HOLD] = CHOIX("HOLD", NULL, OFF_ON, 0, "KEYS: notes stay down", "until touched again.", ""),

    // EXPORT · SAMPLE
    [R_EXPORT_LOW] = LOI("LOW", "LOWEST NOTE", 24, 84, 36, TX_NOTE, "C0 to C5", "The lowest note the", "sample plays."),
    [R_EXPORT_HIGH] = LOI("HIGH", "HIGHEST NOTE", 24, 84, 83, TX_NOTE, "C0 to C5", "The highest note the",
                          "sample plays."),
    [R_EXPORT_ZONES] = CHOIX("ZONES", NULL, ZONES, 3, "One note rendered a", "zone. The rest:", "transposed."),
    [R_EXPORT_HEAD] = CHOIX("HEAD", NULL, TETES, 1, "The attack, played", "once before the loop.", ""),
    [R_EXPORT_LOOP] = CHOIX("LOOP", "LOOP LENGTH", BOUCLES_S, 2, "What turns while a", "note is held.", ""),
    [R_EXPORT_STEREO] = CHOIX("STEREO", NULL, OFF_ON, 0, "On: twice the size.", "", ""),
    [R_EXPORT_RATE] = CHOIX("RATE", NULL, FREQS, 0, "16 k: half the size.", "32 k: all the highs.", ""),

    // PUSH · GRAIN (E15) : ce que joue le Lab passe par un nuage de grains
    [R_GRAIN_ON] = CHOIX("GRAIN", NULL, OFF_ON, 0, "A cloud of grains.", SAMPLE),
    [R_GRAIN_SIZE] = NOMBRE("SIZE", "GRAIN SIZE", 0, 127, 64, "", TAILLE),
    [R_GRAIN_DENSITY] = NOMBRE("DENSITY", "GRAIN DENSITY", 0, 127, 64, "", "3 to 300 a second", "How many grains start.", ""),
    [R_GRAIN_SPRAY] = NOMBRE("SPRAY", "GRAIN SPRAY", 0, 127, 20, "", "0 to 127", "Each grain starts a", "little elsewhere."),
    [R_GRAIN_INTERVAL] = CHOIX("INTERVAL", "GRAIN INTERVAL", INTERVALLES, 0, SAUTS),
    [R_GRAIN_WIDTH] = NOMBRE("WIDTH", "GRAIN WIDTH", 0, 100, 60, "", "0 to 100", "0: all in the middle.",
                             "100: from left to right."),
    [R_GRAIN_FREEZE] = CHOIX("FREEZE", "GRAIN FREEZE", OFF_ON, 0, "On: the cloud keeps", "what it holds.", ""),
    [R_GRAIN_FEEDBACK] = NOMBRE("FEEDBACK", "GRAIN FEEDBACK", 0, 100, 0, "", "0 to 100", "The cloud feeds", "itself again."),
    [R_GRAIN_MIX] = NOMBRE("MIX", "GRAIN MIX", 0, 100, 50, "", "0 to 100", "0: dry. 100: only the", "cloud."),

    // SYNTH · REC › GRAIN (E16) : le nuage de la prise, octet par octet du bloc
    [R_CLOUD_MODE] = CHOIX("MODE", "TAKE PLAYBACK", LECTURES, CLOUD_STRAIGHT, "Straight: as recorded.", "Grains: a cloud.",
                           "Table: one cycle held."),
    // Les départs du nuage sont ceux du moteur (grain_defaut de source/coeur/grain.c) :
    // l'essai des accroches les compare un à un.
    [R_CLOUD_SIZE] = NOMBRE("SIZE", "GRAIN SIZE", 0, 127, 83, "", TAILLE),
    [R_CLOUD_DENSITY] = NOMBRE("DENSITY", "GRAIN DENSITY", 0, 127, 93, "", DENSITE),
    [R_CLOUD_POSITION] = NOMBRE("POSITION", NULL, 0, 127, 0, "", "Where grains start,", "inside the window.",
                                "Table: which cycle."),
    [R_CLOUD_SPEED] = { "SPEED", "HEAD SPEED", 0, 200, 150, 100, MILIEU, TX_VITESSE, "%", NULL,
                        { "–200 to +200 %", "0: the head stands.", "+100: as recorded." } },
    [R_CLOUD_FREEZE] = CHOIX("FREEZE", NULL, OFF_ON, 0, "On: the head stops", "where it is.", ""),
    [R_CLOUD_SPRAY_POS] = NOMBRE("SPRAY", "SPRAY · POSITION", 0, 127, 0, "", "0 to 127", "Each grain starts a",
                                 "little elsewhere."),
    [R_CLOUD_SPRAY_PITCH] = NOMBRE("S PITCH", "SPRAY · PITCH", 0, 127, 0, "", "0 to 127", "Each grain a little",
                                   "higher or lower."),
    [R_CLOUD_SPRAY_PAN] = NOMBRE("S PAN", "SPRAY · PAN", 0, 127, 0, "", "0 to 127", "Each grain on its", "own side."),
    [R_CLOUD_SPRAY_LEVEL] = NOMBRE("S LEVEL", "SPRAY · LEVEL", 0, 127, 0, "", "0 to 127", "Each grain at its",
                                   "own level."),
    [R_CLOUD_SHAPE] = CHOIX("SHAPE", "GRAIN SHAPE", GRAINS, 0, "Bell, Tri, Perc or", "Reverse: how a grain", "fades in and out."),
    [R_CLOUD_WINDOW_FROM] = NOMBRE("WIN FROM", "WINDOW · FROM", 0, 127, 0, "", "0 to 127", "The cloud stays",
                                   "inside the window."),
    [R_CLOUD_WINDOW_TO] = NOMBRE("WIN TO", "WINDOW · TO", 0, 127, 127, "", "0 to 127", "The cloud stays",
                                 "inside the window."),
    [R_CLOUD_INTERVAL] = CHOIX("INTERVAL", "GRAIN INTERVAL", INTERVALLES, 0, SAUTS),
    [R_CLOUD_INT_PART] = NOMBRE("INT PART", "INTERVAL · PART", 0, 100, 50, "%", "0 to 100 %", "How many grains", "jump."),
    [R_CLOUD_REVERSE] = NOMBRE("REVERSE", "GRAINS REVERSED", 0, 100, 0, "%", "0 to 100 %", "How many grains",
                               "play backwards."),
    [R_CLOUD_SYNC] = CHOIX("SYNC", "GRAIN SYNC", DIVISIONS, 0, "Free, or grains on a", "division of the beat.", ""),
    [R_CLOUD_LFO_POS] = SIGNE("LFO POS", "LFO TO POSITION", 0, 127, 64, 64, "", "–64 to +63", "The LFO moves where",
                              "grains start."),
    [R_CLOUD_LFO_SIZE] = SIGNE("LFO SIZE", "LFO TO SIZE", 0, 127, 64, 64, "", "–64 to +63", "The LFO moves the",
                               "grain size."),
    [R_CLOUD_ENV_POS] = SIGNE("ENV POS", "ENV TO POSITION", 0, 127, 64, 64, "", "–64 to +63", "The filter envelope",
                              "moves the position."),
    [R_CLOUD_VEL_POS] = SIGNE("VEL POS", "VELOCITY TO POSITION", 0, 127, 64, 64, "", "–64 to +63", "Hard notes start",
                              "further in."),
    [R_CLOUD_CLOUDS] = CHOIX("CLOUDS", NULL, NUAGES, 0, "Per note: each note", "has its cloud.", "One: all share it."),
    [R_CLOUD_THICK] = { "THICK", "THICKNESS", 0, 3, 0, 0, CRANS, TX_TOURS, "grains", EPAISSEURS,
                        { "16, 48, 100 or 200", "grains at once, at", "most." } },
    [R_CLOUD_BLEND] = NOMBRE("BLEND", "SECOND SOUND", 0, 127, 0, "", "0 to 127", "How many grains come",
                             "from the second sound."),
    [R_CLOUD_FOLLOW] = CHOIX("FOLLOW", "FOLLOW TEMPO", OFF_ON, 0, "On: the head follows", "the tempo of the", "project."),

    // SYNTH · REC › SLICE, TAKES (E23)
    [R_SLICE_MODE] = CHOIX("SLICES", NULL, TRANCHES, SLICE_OFF, "Hits: cut at each hit.", "Equal: even parts.",
                           "Each slice: one note."),
    [R_SLICE_COUNT] = NOMBRE("COUNT", "SLICE COUNT", 2, 16, 8, "slices", "2 to 16", "How many slices.", ""),
    [R_TAKES_LAYOUT] = CHOIX("LAYOUT", "TAKES LAYOUT", DISPOSITIONS, TAKES_PITCH, "Pitch: takes sorted", "by note, transposed.",
                             "Kit: one take a key."),

    // RECORD : le micro
    [R_MICRO_LENGTH] = CHOIX("LENGTH", "TAKE LENGTH", DUREES, 1, "2, 4 or 8 s at most.", "", ""),
    [R_MICRO_START] = CHOIX("START", "RECORD START", DEPARTS, MICRO_HOLD, "Hold: while you hold.",
                            "Sound: at the first", "sound, hands free."),
    [R_MICRO_GAIN] = CHOIX("GAIN", "MIC GAIN", GAINS, 1, "The four gains of the", "DS microphone.", ""),

    // SYNTH · REC › TOOLS (E17), EXPORT › CLOUD (E24) : ce qu'un outil fera de la prise
    [R_TOOL_STRETCH] = NOMBRE("STRETCH", "TIME STRETCH", 50, 200, 100, "%", "50 to 200 %", "Longer or shorter,",
                              "at the same pitch."),
    [R_TOOL_PITCH] = SIGNE("PITCH", "PITCH SHIFT", -12, 12, 0, 0, "", "–12 to +12 semitones", "Higher or lower,",
                           "at the same length."),
    [R_TOOL_BARS] = CHOIX("BARS", "FIT TO TEMPO", MESURES, 0, "The loop stretched to", "whole bars at the", "tempo of PLAY."),
    [R_TOOL_CLEAN] = NOMBRE("CLEAN", "CLEAN AMOUNT", 0, 100, 50, "", "0 to 100", "How much hiss and", "rumble comes off."),
    [R_TOOL_SMEAR] = NOMBRE("SMEAR", "SMEAR LENGTH", 10, 100, 20, "x", "10 to 100 times", "The take stretched", "into a still pad."),
};

// Les lois : de 0 à 100, en progression géométrique.
static const uint16_t T_DECAY_MS[101] =
{
    300, 311, 323, 335, 348, 361, 374, 388, 403, 418, 434, 450,
    467, 485, 503, 522, 541, 562, 583, 605, 627, 651, 675, 701,
    727, 754, 783, 812, 843, 874, 907, 941, 977, 1013, 1052, 1091,
    1132, 1175, 1219, 1265, 1312, 1361, 1412, 1466, 1521, 1578, 1637, 1699,
    1762, 1829, 1897, 1969, 2043, 2119, 2199, 2282, 2367, 2456, 2549, 2644,
    2744, 2847, 2954, 3065, 3180, 3300, 3424, 3552, 3686, 3824, 3968, 4117,
    4272, 4432, 4599, 4772, 4951, 5137, 5330, 5530, 5738, 5954, 6177, 6410,
    6650, 6900, 7160, 7429, 7708, 7998, 8298, 8610, 8933, 9269, 9617, 9979,
    10354, 10743, 11147, 11565, 12000,
};
static const uint16_t T_MILIEU_HZ[101] =
{
    100, 104, 109, 114, 119, 124, 130, 136, 142, 148, 155, 162,
    169, 177, 185, 193, 202, 211, 220, 230, 240, 251, 262, 274,
    286, 299, 312, 326, 341, 356, 372, 389, 406, 425, 444, 464,
    484, 506, 529, 552, 577, 603, 630, 658, 688, 718, 751, 784,
    819, 856, 894, 934, 976, 1020, 1066, 1114, 1163, 1216, 1270, 1327,
    1386, 1448, 1513, 1581, 1652, 1726, 1803, 1884, 1968, 2057, 2149, 2245,
    2345, 2451, 2560, 2675, 2795, 2920, 3051, 3187, 3330, 3479, 3635, 3798,
    3968, 4146, 4332, 4526, 4728, 4940, 5162, 5393, 5634, 5887, 6150, 6426,
    6714, 7015, 7329, 7657, 8000,
};
static const uint16_t T_CHORUS_CHZ[101] =
{
    5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8,
    9, 9, 10, 10, 10, 11, 11, 12, 13, 13, 14, 14,
    15, 16, 17, 17, 18, 19, 20, 21, 22, 23, 24, 25,
    26, 27, 29, 30, 32, 33, 35, 36, 38, 40, 42, 44,
    46, 48, 50, 52, 55, 57, 60, 63, 66, 69, 72, 76,
    79, 83, 87, 91, 95, 100, 104, 109, 115, 120, 126, 132,
    138, 144, 151, 158, 166, 173, 182, 190, 199, 208, 218, 229,
    239, 251, 262, 275, 288, 301, 315, 330, 346, 362, 379, 397,
    416, 435, 456, 477, 500,
};

int loi_decay_ms(int v) { return T_DECAY_MS[borner(v, 0, 100)]; }
int loi_milieu_hz(int v) { return T_MILIEU_HZ[borner(v, 0, 100)]; }
int loi_chorus_chz(int v) { return T_CHORUS_CHZ[borner(v, 0, 100)]; }

static const uint8_t T_SIX[6] = { 1, 2, 3, 4, 6, 8 };
int loi_tours(int v) { return T_SIX[borner(v, 0, 5)]; }
int loi_zones(int v) { return T_SIX[borner(v, 0, 5)]; }
int loi_tete_ms(int v) { return 500 << borner(v, 0, 3); }
int loi_boucle_ms(int v) { return 1000 << borner(v, 0, 3); }
static const uint8_t T_MICRO_S[6] = { 2, 4, 8, 15, 30, 60 };
int loi_micro_s(int v) { return T_MICRO_S[borner(v, 0, 5)]; }
int loi_epais(int v) { return (int)(const int[]){ 16, 48, 100, 200 }[borner(v, 0, 3)]; }
int loi_mesures(int v) { return 1 << borner(v, 0, 3); }

// Les bornes de la table que la machine resserre : la plus longue prise (8 s
// sur la DS), et donc ses temps.
int reglage_max(int id)
{
    switch (id)
    {
        case R_REC_START:
        case R_REC_END:
        case R_REC_LOOP_AT:
        {
            int cs = (int)prise_secondes_max() * 100;
            return cs < REGLAGES[id].max ? cs : REGLAGES[id].max;
        }
        case R_MICRO_LENGTH:
        {
            int v = REGLAGES[id].max;
            while (v > 0 && (uint32_t)loi_micro_s(v) > prise_secondes_max())
                v--;
            return v;
        }
        default:
            return REGLAGES[id].max;
    }
}

const char *reglage_titre(int id)
{
    const reglage_t *r = &REGLAGES[id];
    return r->titre ? r->titre : r->nom;
}

int reglage_module(int id)
{
    static const int8_t SYNTH[NB_PARAMS] =
    {
        [P_FORME1] = MODULE_OSC, [P_FORME2] = MODULE_OSC, [P_DEMITONS] = MODULE_OSC, [P_DESACCORD] = MODULE_OSC,
        [P_LARGEUR] = MODULE_OSC, [P_MODE] = MODULE_OSC, [P_FM] = MODULE_OSC, [P_ENV_MOD] = MODULE_OSC,
        [P_MIX] = MODULE_MIX, [P_SUB] = MODULE_MIX, [P_BRUIT] = MODULE_MIX, [P_UNISSON] = MODULE_MIX,
        [P_ECART] = MODULE_MIX, [P_STEREO] = MODULE_MIX,
        [P_FILTRE] = MODULE_FILTER, [P_COUPURE] = MODULE_FILTER, [P_RESO] = MODULE_FILTER,
        [P_ENV_FILTRE] = MODULE_FILTER, [P_SUIVI] = MODULE_FILTER, [P_VELOCITE] = MODULE_FILTER,
        [P_SATURATION] = MODULE_FILTER,
        [P_FA] = MODULE_ENV, [P_FD] = MODULE_ENV, [P_FS] = MODULE_ENV, [P_FR] = MODULE_ENV,
        [P_AA] = MODULE_ENV, [P_AD] = MODULE_ENV, [P_AS] = MODULE_ENV, [P_AR] = MODULE_ENV,
        [P_LFO_FORME] = MODULE_LFO, [P_LFO_VITESSE] = MODULE_LFO, [P_LFO_HAUTEUR] = MODULE_LFO,
        [P_LFO_FILTRE] = MODULE_LFO, [P_LFO_LARGEUR] = MODULE_LFO, [P_TREMOLO] = MODULE_LFO,
        [P_VOLUME] = MODULE_AMP, [P_PAN] = MODULE_AMP, [P_ECHO] = MODULE_AMP, [P_GLISSE] = MODULE_AMP,
        [P_JEU] = MODULE_AMP,
    };
    if (id < 0 || id >= NB_REGLAGES)
        return MODULE_AUCUN;
    if (id < NB_PARAMS)
        return SYNTH[id];
    if (id <= R_REC_XFADE)
        return MODULE_OSC;
    if (id <= R_STACK_PHASE)
        return MODULE_STACK;
    if (id <= R_MOTION_2_DEPTH)
        return MODULE_MOTION;
    if (id <= R_CHORUS_MIX)
        return MODULE_CHORUS;
    if (id <= R_SPACE_MIX)
        return MODULE_SPACE;
    if (id <= R_TONE_LEVEL)
        return MODULE_TONE;
    if (id >= R_GRAIN_ON && id <= R_GRAIN_MIX)
        return MODULE_GRAIN;
    if (reglage_de_rec(id))
        return MODULE_OSC;
    return MODULE_AUCUN;
}

// Les textes

// Un nombre signé : « +16 », « –3 » (le tiret demi-cadratin sert de moins), « 0 ».
static void signe(char *buf, int v)
{
    if (v == 0)
        strcpy(buf, "0");
    else if (v > 0)
        sprintf(buf, "+%d", v);
    else
        sprintf(buf, "–%d", -v);
}

// Un texte du synthé (« 552Hz », « 1,2k », « 331ms », « 0,33Hz », « 16c »,
// « Non ») en deux morceaux à l'anglaise : le nombre, la virgule devenue un
// point, puis l'unité.
static void du_synthe(int id, int v, char *val, char *unite)
{
    char fr[16];
    synthe_texte_valeur(id, v, fr);
    int n = 0;
    while ((fr[n] >= '0' && fr[n] <= '9') || fr[n] == ',' || fr[n] == '+' || fr[n] == '-')
        n++;
    if (n == 0)
    {
        strcpy(val, "Off");     // « Non » : la glisse éteinte
        return;
    }
    for (int i = 0; i < n; i++)
        val[i] = fr[i] == ',' ? '.' : fr[i];
    val[n] = 0;
    const char *u = fr + n;
    strcpy(unite, !strcmp(u, "k") ? "kHz" : (!strcmp(u, "c") ? "cents" : u));
}

// Des dixièmes ou des centièmes : « 3.2 », « 0.12 ».
static void decimales(char *buf, int v, int diviseur)
{
    if (diviseur == 10)
        sprintf(buf, "%d.%d", v / 10, v % 10);
    else
        sprintf(buf, "%d.%02d", v / 100, v % 100);
}

void reglage_texte(int id, int v, char val[TEXTE_VALEUR], char unite[TEXTE_UNITE])
{
    val[0] = unite[0] = 0;
    if (id < 0 || id >= NB_REGLAGES)
        return;
    const reglage_t *r = &REGLAGES[id];
    v = borner(v, r->min, r->max);
    switch (r->texte)
    {
        case TX_SIGNE:
            signe(val, v - r->centre);
            strcpy(unite, !strcmp(r->unite, "c") ? "cents" : r->unite);
            break;
        case TX_CHOIX:
        {
            // « 1.0 s », « 16 k » : un nombre et son unité ; « A minor », « As is » : un seul mot.
            const char *nom = r->choix[v - r->min];
            const char *esp = strrchr(nom, ' ');
            if (esp && nom[0] >= '0' && nom[0] <= '9' && strlen(esp + 1) < TEXTE_UNITE)
            {
                snprintf(val, TEXTE_VALEUR, "%.*s", (int)(esp - nom), nom);
                strcpy(unite, esp + 1);
            }
            else
            {
                snprintf(val, TEXTE_VALEUR, "%s", nom);
            }
            break;
        }
        case TX_TOURS:
            strcpy(val, r->choix[v - r->min]);
            strcpy(unite, r->unite);
            break;
        case TX_SYNTHE:
            du_synthe(id, v, val, unite);
            break;
        case TX_PAN:
            if (v == r->centre)
                strcpy(val, "Center");
            else
                sprintf(val, "%c %d", v < r->centre ? 'L' : 'R', v < r->centre ? r->centre - v : v - r->centre);
            break;
        case TX_VOIX:
            sprintf(val, "%d", v + 1);
            strcpy(unite, v ? "voices" : "voice");
            break;
        case TX_NOTE:
            texte_note(v, val);
            break;
        case TX_CENTIEMES:
            decimales(val, v, 100);
            strcpy(unite, "s");
            break;
        case TX_DECAY:
        {
            int ms = loi_decay_ms(v);
            if (ms < 10000)
                decimales(val, (ms + 50) / 100, 10);
            else
                sprintf(val, "%d", (ms + 500) / 1000);
            strcpy(unite, "s");
            break;
        }
        case TX_MILIEU:
        {
            int hz = loi_milieu_hz(v);
            if (hz < 1000)
                sprintf(val, "%d", hz);
            else
                decimales(val, (hz + 50) / 100, 10);
            strcpy(unite, hz < 1000 ? "Hz" : "kHz");
            break;
        }
        case TX_CHORUS:
            decimales(val, loi_chorus_chz(v), 100);
            strcpy(unite, "Hz");
            break;
        case TX_VITESSE:
            signe(val, (v - r->centre) * 2);
            strcpy(unite, r->unite);
            break;
        default:
            if (id == R_PLAY_LENGTH && v == r->max)
            {
                strcpy(val, "Tied");
                break;
            }
            sprintf(val, "%d", v);
            strcpy(unite, r->unite);
            break;
    }
}

void reglage_texte_case(int id, int v, char buf[TEXTE_CASE])
{
    char val[TEXTE_VALEUR], unite[TEXTE_UNITE];
    reglage_texte(id, v, val, unite);
    // Dans une case, les centièmes s'abrègent (« +8 c ») ; un nombre de voix
    // de la pile et un tempo se lisent sans unité.
    const char *u = !strcmp(unite, "cents") ? "c" : unite;
    if (id == R_STACK_VOICES || id == R_PLAY_TEMPO || id == R_CLOUD_THICK || id == R_SLICE_COUNT)
        u = "";
    if (u[0])
        snprintf(buf, TEXTE_CASE, "%s %s", val, u);
    else
        snprintf(buf, TEXTE_CASE, "%s", val);
}
