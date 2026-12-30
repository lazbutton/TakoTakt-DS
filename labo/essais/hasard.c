// TakoTakt Lab, essais : le tirage (RANDOM, fiche L15).
//
//   make hasard && ./hasard          (./hasard voir : dix mille, chaque crête mesurée jusqu'au bout ;
//                                     ./hasard ecouter : seize tirages en WAV dans captures/)
//
// Cinq mille tirages : aucun muet (la crête mesurée, à trois hauteurs), aucun réglage
// hors de ses bornes, chacun dans la famille de son départ.

#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/hasard.h"
#include "modele/historique.h"

static const char *const FAMILLES[HASARD_FAMILLES] = { "PADS", "BASS", "KEYS", "LEADS", "BELLS", "PERC", "FX" };

#define SECONDE (32768 / BLOC)
// La plus faible crête permise, une note à la vélocité 100 : −36 dB partout,
// −31 dB à la hauteur où le son sort le mieux.
#define PARTOUT 520
#define AU_MIEUX 900

// La crête d'une note tenue une seconde (avant que l'écho la répète) ; s'arrête
// dès qu'elle passe « assez ». « phase » : où en est le LFO quand elle commence.
static int crete(const patch_t *p, int note, int assez, uint32_t phase)
{
    static son_t s;
    son_init(&s);
    s.patch = *p;
    labo_silence();
    labo_son(&s);
    S.pistes[PISTE_LABO].lfo_phase = phase;
    for (int i = 0; i < VOIX_MAX; i++)          // les phases des ondes, les mêmes à chaque mesure
        S.voix[i].bruit = 0x12345u + (uint32_t)i * 7919u;
    labo_note_on(note, 100);
    int pire = 0;
    for (int b = 0; b < SECONDE && pire < assez; b++)
    {
        int16_t x[2 * BLOC];
        labo_bloc(x);
        for (int i = 0; i < 2 * BLOC; i++)
            pire = abs(x[i]) > pire ? abs(x[i]) : pire;
    }
    labo_note_off(note);
    return pire;
}

// Les trois hauteurs où l'on écoute un son : grave, au milieu, aigu ; une basse
// se joue une octave plus bas.
static int note_de(int famille, int k)
{
    static const uint8_t NOTES[3] = { 40, 57, 72 };
    return NOTES[k] - (famille == 1 ? 12 : 0);
}

static bool dans_ses_bornes(const son_t *s)
{
    for (int id = 0; id < NB_REGLAGES; id++)
        if (son_lire(s, id) < son_min(s, id) || son_lire(s, id) > son_max(s, id))
            return false;
    return true;
}

static void essai_familles(void)
{
    banc_titre("chaque son d'usine est de sa famille");
    int debut = 0, vues[HASARD_FAMILLES] = { 0 };
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        int f = hasard_famille(&PREREGLAGES[i].patch);
        VERIFIER(f >= debut && f < HASARD_FAMILLES, "%s : la famille %d après %d", PREREGLAGES[i].nom, f, debut);
        debut = f;
        vues[f]++;
    }
    int total = 0;
    for (int f = 0; f < HASARD_FAMILLES; f++)
    {
        VERIFIER(vues[f] >= 4, "%s : %d sons", FAMILLES[f], vues[f]);
        total += vues[f];
    }
    VERIFIER(total == NB_PREREGLAGES, "%d sons", total);
    // Un son retouché reste de sa famille.
    patch_t p = PREREGLAGES[prereglage_nomme("Reese")].patch;
    p.p[P_COUPURE] += 10;
    p.p[P_RESO] += 10;
    VERIFIER(hasard_famille(&p) == 1, "Reese retouchée : %s", FAMILLES[hasard_famille(&p)]);
}

static void essai_mille(int tirages, bool voir)
{
    banc_titre("des tirages : aucun muet, aucun réglage hors de ses bornes, la famille tenue");
    labo_init();
    labo_muet(false);
    // Le plus faible des sons d'usine, à chacune des trois notes.
    int usine[3] = { 32767, 32767, 32767 };
    for (int i = 0; i < NB_PREREGLAGES; i++)
        for (int k = 0; k < 3; k++)
        {
            int c = crete(&PREREGLAGES[i].patch, note_de(hasard_famille(&PREREGLAGES[i].patch), k), 32767, 0);
            usine[k] = c < usine[k] ? c : usine[k];
        }
    printf("  le son d'usine le plus faible : %d, %d, %d (notes 40, 57, 72 ; une basse, une octave plus bas)\n", usine[0], usine[1], usine[2]);

    uint32_t graine = 1;
    int faible = 32767, memes = 0, retenues[HASARD_FAMILLES] = { 0 }, tires[HASARD_FAMILLES] = { 0 };
    static patch_t avant;
    for (int t = 0; t < tirages; t++)
    {
        // De chaque son d'usine à son tour, un sur trois poussé.
        static son_t s;
        int k = t % NB_PREREGLAGES;
        son_t depart;
        son_usine(&depart, k);
        son_ecrire(&depart, R_STACK_ON, t % 3 == 0);
        son_ecrire(&depart, R_PLAY_PHRASE, PHRASE_BASS);
        son_ecrire(&depart, R_EXPORT_ZONES, 1);
        son_ecrire(&depart, R_MICRO_GAIN, 3);
        s = depart;
        int f = hasard_famille(&depart.patch);
        VERIFIER(hasard_tirer(&s, &graine), "tirage %d : rien", t);
        VERIFIER(dans_ses_bornes(&s), "tirage %d : un réglage hors de ses bornes", t);
        VERIFIER(son_forme(&s) == FORME_PATCH && s.source == SOURCE_OSC, "tirage %d : pas un patch", t);
        VERIFIER(!strcmp(s.nom, "Random"), "tirage %d : « %s »", t, s.nom);
        VERIFIER(s.patch.p[P_JEU] == depart.patch.p[P_JEU] && s.patch.p[P_PAN] == depart.patch.p[P_PAN]
                 && s.patch.p[P_GLISSE] == depart.patch.p[P_GLISSE], "tirage %d : le jeu, la glisse, le pano se gardent", t);
        VERIFIER(son_lire(&s, R_PLAY_PHRASE) == PHRASE_BASS && son_lire(&s, R_EXPORT_ZONES) == 1 && son_lire(&s, R_MICRO_GAIN) == 3,
                 "tirage %d : PLAY, EXPORT et le micro se gardent", t);
        VERIFIER(memcmp(&s.patch, &depart.patch, sizeof(patch_t)) != 0, "tirage %d : le son de départ", t);
        memes += !memcmp(&s.patch, &avant, sizeof(patch_t));
        avant = s.patch;
        tires[f]++;
        retenues[f] += hasard_famille(&s.patch) == f;
        // Un son tiré s'entend aux trois hauteurs, et bien à l'une d'elles.
        int fort = 0;
        for (int j = 0; j < 3; j++)
        {
            int c = crete(&s.patch, note_de(f, j), voir ? 32767 : 2500, 0);
            faible = c < faible ? c : faible;
            fort = c > fort ? c : fort;
            if (c < PARTOUT)
                for (int id = 0; id < NB_PARAMS; id++)
                    printf("%s%s %d", id ? ", " : "  ", PARAMS[id].nom, s.patch.p[id]);
            VERIFIER(c >= PARTOUT, "tirage %d (%s, de %s) : une crête de %d à la note %d", t, FAMILLES[f], PREREGLAGES[k].nom, c, note_de(f, j));
        }
        // Un LFO lent ne la cache pas : jouée dans son creux, elle s'entend.
        for (uint32_t q = 1; q < 4 && s.patch.p[P_LFO_VITESSE] < 60; q++)
        {
            int c = crete(&s.patch, note_de(f, 1), voir ? 32767 : 2500, q << 30);
            VERIFIER(c >= PARTOUT, "tirage %d (%s, de %s) : une crête de %d au creux du LFO", t, FAMILLES[f], PREREGLAGES[k].nom, c);
        }
        VERIFIER(fort >= AU_MIEUX, "tirage %d (%s, de %s) : %d au plus fort", t, FAMILLES[f], PREREGLAGES[k].nom, fort);
    }
    printf("  %d tirages, la crête la plus faible %d ; restent dans leur famille :", tirages, faible);
    int tenues = 0;
    for (int f = 0; f < HASARD_FAMILLES; f++)
    {
        printf(" %s %d/%d", FAMILLES[f], retenues[f], tires[f]);
        tenues += retenues[f];
    }
    printf("\n");
    VERIFIER(memes == 0, "%d tirages pareils au précédent", memes);
    VERIFIER(tenues * 100 >= tirages * 80, "%d sur %d seulement restent dans leur famille", tenues, tirages);
}

static void essai_graine(void)
{
    banc_titre("la même graine donne le même son ; d'une prise, un patch");
    son_t a, b;
    son_usine(&a, 0);
    b = a;
    uint32_t g = 42, h = 42, zero = 0;
    hasard_tirer(&a, &g);
    hasard_tirer(&b, &h);
    VERIFIER(!memcmp(&a, &b, sizeof(a)) && g == h && g != 42, "la même graine");
    hasard_tirer(&b, &h);
    VERIFIER(memcmp(&a.patch, &b.patch, sizeof(patch_t)) != 0, "le tirage suivant est un autre");
    VERIFIER(hasard_tirer(&a, &zero) && zero != 0, "une graine à zéro");

    son_t p;
    son_usine(&p, 0);
    p.source = SOURCE_PRISE;
    p.prise_trames = 2 * FREQ_16K;
    son_borner(&p);
    VERIFIER(hasard_tirer(&p, &g) && p.source == SOURCE_OSC && p.prise_trames == 0, "d'une prise : des oscillateurs");

    // Chargé, l'historique repart, sans question à poser.
    labo_init();
    son_demarrer();
    son_regler(P_COUPURE, 90);
    son_t s = *son();
    hasard_tirer(&s, &g);
    son_charger(&s, "Random rolled");
    VERIFIER(historique_nb_lignes() == 2 && !son_modifie() && historique_a_perdre(NULL, 0, 0) == 0, "un tirage chargé repart de zéro");
}

// Pour l'oreille : seize tirages de la nappe, de la basse… deux notes chacun.
static void ecrire_wav(const char *nom, const int16_t *s, uint32_t trames)
{
    FILE *f = fopen(nom, "wb");
    if (!f)
        return;
    uint32_t n = trames * 4, riff = n + 36, fmt = 16, freq = FREQ_32K, debit = FREQ_32K * 4;
    uint16_t pcm = 1, voies = 2, bloc = 4, bits = 16;
    fwrite("RIFF", 4, 1, f); fwrite(&riff, 4, 1, f); fwrite("WAVEfmt ", 8, 1, f); fwrite(&fmt, 4, 1, f);
    fwrite(&pcm, 2, 1, f); fwrite(&voies, 2, 1, f); fwrite(&freq, 4, 1, f); fwrite(&debit, 4, 1, f);
    fwrite(&bloc, 2, 1, f); fwrite(&bits, 2, 1, f); fwrite("data", 4, 1, f); fwrite(&n, 4, 1, f);
    fwrite(s, 4, trames, f);
    fclose(f);
}

static void ecouter(void)
{
    static int16_t son_[2 * 32768 * 3 * 16];
    mkdir("captures", 0755);
    for (int f = 0; f < HASARD_FAMILLES; f++)
    {
        uint32_t graine = 2026, n = 0;
        labo_init();
        for (int t = 0; t < 16; t++)
        {
            son_t s;
            int k = 0;
            while (hasard_famille(&PREREGLAGES[k].patch) != f)
                k++;
            son_usine(&s, k);
            hasard_tirer(&s, &graine);
            labo_silence();
            labo_son(&s);
            for (int b = 0; b < 3 * SECONDE; b++, n += BLOC)
            {
                if (b == 0 || b == SECONDE)
                    labo_note_on(f == 1 ? 33 : 57, 100), labo_note_on(f == 1 ? 33 : b ? 65 : 64, 100);
                if (b == SECONDE - 60 || b == 2 * SECONDE)
                    labo_relacher();
                labo_bloc(son_ + 2 * n);
            }
        }
        char nom[64];
        snprintf(nom, sizeof(nom), "captures/hasard-%s.wav", FAMILLES[f]);
        ecrire_wav(nom, son_, n);
        printf("  %s\n", nom);
    }
}

int main(int argc, char **argv)
{
    bool voir = argc > 1 && !strcmp(argv[1], "voir");
    essai_familles();
    essai_graine();
    essai_mille(voir ? 10000 : 5000, voir);
    if (argc > 1 && !strcmp(argv[1], "ecouter"))
        ecouter();
    return banc_bilan("hasard");
}
