// TakoTakt DS : essais du WAV sur le Mac (make -C essais).
//
// source/coeur/wav.c, sur de vrais fichiers (essais/wav-essai/, vidé à la fin) :
// ce qu'on écrit se relit à l'échantillon, et l'en-tête est celui du format,
// octet par octet ; les formats que la DS n'écrit pas (8, 24, 32 bits,
// flottant, étendu, à plusieurs canaux) sont faits ici à la main ; un fichier
// coupé ou abîmé au hasard ne fait rien lire hors de ses bornes.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include "../source/coeur/commun.h"
#include "../source/coeur/wav.h"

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

#define CHEMIN "wav-essai/essai.wav"

static uint32_t graine = 1;

static uint32_t hasard(uint32_t n)
{
    return hasard_suivant(&graine) % n;
}

// Un fichier fait à la main.

static uint8_t o[65536];
static uint32_t no;

static void oct(const void *p, uint32_t n)
{
    memcpy(o + no, p, n);
    no += n;
}

static void mot(uint32_t v, int n)
{
    for (int i = 0; i < n; i++)
        o[no++] = (uint8_t)(v >> (8 * i));
}

static void poser(uint32_t n)
{
    FILE *f = fopen(CHEMIN, "wb");
    fwrite(o, 1, n, f);
    fclose(f);
}

// L'en-tête, jusqu'aux octets de « data » (longueur « n », telle qu'on la dit).
static void entete(int format, int canaux, int frequence, int bits, uint32_t n, bool etendu)
{
    no = 0;
    oct("RIFF", 4);
    mot(0, 4);
    oct("WAVE", 4);
    oct("LIST", 4);             // un morceau à sauter, de longueur impaire
    mot(3, 4);
    oct("abc", 4);
    oct("fmt ", 4);
    mot(etendu ? 40 : 16, 4);
    mot(etendu ? 0xFFFE : (uint32_t)format, 2);
    mot((uint32_t)canaux, 2);
    mot((uint32_t)frequence, 4);
    mot((uint32_t)(frequence * canaux * bits / 8), 4);
    mot((uint32_t)(canaux * bits / 8), 2);
    mot((uint32_t)bits, 2);
    if (etendu)
    {
        mot(22, 2);
        mot((uint32_t)bits, 2);
        mot(3, 4);
        mot((uint32_t)format, 2);
        oct("\0\0\0\0\x10\0\x80\0\0\xAA\0\x38\x9B\x71", 14);
    }
    oct("data", 4);
    mot(n, 4);
}

static void essai_ecrire(void)
{
    printf("[wav] écrit puis relu, par blocs de toutes tailles\n");
    static int16_t son[2 * 20000], relu[2 * 20000];
    for (int i = 0; i < 40000; i++)
        son[i] = (int16_t)(hasard(65536) - 32768);
    son[0] = INT16_MIN;
    son[1] = INT16_MAX;
    for (int canaux = 1; canaux <= 2; canaux++)
    {
        const uint32_t trames = 19999;
        wav_ecrit_t w;
        VERIFIER(wav_creer(&w, CHEMIN, 32728, canaux), "ne se crée pas");
        for (uint32_t t = 0; t < trames;)
        {
            uint32_t n = 1 + hasard(700);
            n = n < trames - t ? n : trames - t;
            VERIFIER(wav_ecrire(&w, son + t * (uint32_t)canaux, n), "ne s'écrit pas à la trame %u", t);
            t += n;
        }
        VERIFIER(wav_finir(&w), "ne se finit pas");
        struct stat st;
        VERIFIER(stat(CHEMIN, &st) == 0 && st.st_size == (off_t)wav_octets(trames, canaux), "pèse %lld octets, pas %u",
                 (long long)st.st_size, wav_octets(trames, canaux));

        // L'en-tête, octet par octet.
        uint8_t e[44], attendu[44];
        FILE *f = fopen(CHEMIN, "rb");
        VERIFIER(fread(e, 1, 44, f) == 44, "pas d'en-tête");
        fclose(f);
        no = 0;
        oct("RIFF", 4);
        mot(36 + trames * (uint32_t)canaux * 2, 4);
        oct("WAVEfmt ", 8);
        mot(16, 4);
        mot(1, 2);
        mot((uint32_t)canaux, 2);
        mot(32728, 4);
        mot(32728 * (uint32_t)canaux * 2, 4);
        mot((uint32_t)canaux * 2, 2);
        mot(16, 2);
        oct("data", 4);
        mot(trames * (uint32_t)canaux * 2, 4);
        memcpy(attendu, o, 44);
        VERIFIER(!memcmp(e, attendu, 44), "l'en-tête n'est pas celui du format");

        wav_lu_t l;
        VERIFIER(wav_ouvrir(&l, CHEMIN) == WAV_OK && l.frequence == 32728 && l.canaux == canaux && l.trames == trames
                     && l.bits == 16 && !l.flottant,
                 "relu : %u Hz, %d canaux, %u trames, %d bits", l.frequence, l.canaux, l.trames, l.bits);
        memset(relu, 0, sizeof(relu));
        uint32_t t = 0, n;
        while ((n = wav_lire(&l, relu + t * (uint32_t)canaux, 1 + hasard(1500))) > 0)
            t += n;
        VERIFIER(t == trames && !memcmp(relu, son, trames * (size_t)canaux * 2), "relu : %u trames, ou pas les mêmes", t);
        // Aller à une trame ; au-delà de la fin.
        for (int k = 0; k < 20; k++)
        {
            uint32_t ou = hasard(trames);
            int16_t v[2] = { 0, 0 };
            VERIFIER(wav_aller(&l, ou) && wav_lire(&l, v, 1) == 1 && !memcmp(v, son + ou * (uint32_t)canaux, (size_t)canaux * 2),
                     "à la trame %u, pas la bonne", ou);
        }
        VERIFIER(wav_aller(&l, trames + 5) && wav_lire(&l, relu, 10) == 0, "lit après la fin");
        wav_fermer(&l);
        VERIFIER(wav_lire(&l, relu, 10) == 0 && !wav_aller(&l, 0), "fermé, il se lit encore");
    }

    wav_ecrit_t w;
    VERIFIER(!wav_creer(&w, CHEMIN, 44100, 3) && !wav_creer(&w, CHEMIN, 44100, 0), "trois canaux, ou aucun : accepté");
    VERIFIER(!wav_creer(&w, "wav-essai/pas/la.wav", 44100, 1) && !wav_ecrire(&w, son, 4) && !wav_finir(&w),
             "un dossier absent : accepté");
    // Trop long pour un WAV : refusé avant d'écrire, et wav_finir le redit.
    VERIFIER(wav_creer(&w, CHEMIN, 44100, 2), "ne se crée pas");
    w.trames = UINT32_MAX / 4 - 20;
    VERIFIER(!wav_ecrire(&w, son, 100) && !wav_ecrire(&w, son, 1) && !wav_finir(&w), "plus de 4 Go : accepté");
    // Une écriture qui manque (ici, un fichier ouvert en lecture seule) : dite
    // tout de suite et à la fin.
    VERIFIER(wav_creer(&w, CHEMIN, 44100, 2), "ne se crée pas");
    fclose(w.f);
    w.f = fopen(CHEMIN, "rb");
    VERIFIER(!wav_ecrire(&w, son, 20000) && !wav_finir(&w), "une écriture manquée ne se voit pas");
    // Une écriture interrompue (l'app tuée) : l'en-tête dit zéro, tout se relit.
    VERIFIER(wav_creer(&w, CHEMIN, 32728, 2) && wav_ecrire(&w, son, 500), "ne s'écrit pas");
    fclose(w.f);
    wav_lu_t l;
    VERIFIER(wav_ouvrir(&l, CHEMIN) == WAV_OK && l.trames == 500 && wav_lire(&l, relu, 1000) == 500
                 && !memcmp(relu, son, 2000),
             "une écriture interrompue ne se relit pas");
    wav_fermer(&l);
}

// Ce que vaut en 16 bits une valeur de −1 à 1.
static int en_16(double v)
{
    double r = floor(v * 32768 + 0.5);
    return (int)(r > 32767 ? 32767 : (r < -32768 ? -32768 : r));
}

static void essai_formats(void)
{
    printf("[wav] 8, 16, 24, 32 bits, flottant, étendu, de 1 à 6 canaux\n");
    static const struct { int format, bits; } F[] = { { 1, 8 }, { 1, 16 }, { 1, 24 }, { 1, 32 }, { 3, 32 }, { 3, 64 } };
    static const int FREQ[] = { 8000, 16364, 22050, 44100, 48000, 96000, 192000 };
    static double v[6 * 300];
    for (int cas = 0; cas < 6 * 6 * 2; cas++)
    {
        const int format = F[cas % 6].format, bits = F[cas % 6].bits, canaux = 1 + cas / 6 % 6, trames = 300;
        const int frequence = FREQ[cas % 7];
        const bool etendu = cas >= 36;
        entete(format, canaux, frequence, bits, (uint32_t)(trames * canaux * bits / 8), etendu);
        uint32_t debut = no;
        for (int i = 0; i < trames * canaux; i++)
        {
            v[i] = i == 0 ? -1.0 : (i == 1 ? 1.0 : sin(i * 0.37) * 0.999);
            double plein = ldexp(1.0, bits - 1), x = floor(v[i] * plein + 0.5);
            x = x > plein - 1 ? plein - 1 : x;
            if (format == 3 && bits == 32)
            {
                float f = (float)(i == 1 ? 1.7 : v[i]);     // au-delà de 1 : écrêté
                oct(&f, 4);
            }
            else if (format == 3)
            {
                double d = i == 1 ? 1.7 : v[i];
                oct(&d, 8);
            }
            else if (bits == 8)
            {
                mot((uint32_t)((int)x + 128), 1);
            }
            else
            {
                mot((uint32_t)(int32_t)x, bits / 8);
            }
        }
        VERIFIER(no - debut == (uint32_t)(trames * canaux * bits / 8), "l'essai se trompe de longueur");
        poser(no);
        wav_lu_t l;
        int r = wav_ouvrir(&l, CHEMIN);
        VERIFIER(r == WAV_OK, "%d bits, format %d, %d canaux%s : refusé (%d)", bits, format, canaux, etendu ? ", étendu" : "", r);
        if (r != WAV_OK)
            continue;
        int sortis = canaux > 1 ? 2 : 1;
        VERIFIER(l.frequence == (uint32_t)frequence && l.canaux == sortis && l.trames == (uint32_t)trames && l.bits == bits
                     && l.flottant == (format == 3) && l.canaux_fichier == canaux,
                 "%d bits, %d canaux : lu %u Hz, %d canaux, %u trames, %d bits", bits, canaux, l.frequence, l.canaux, l.trames,
                 l.bits);
        static int16_t s[600];
        uint32_t n = wav_lire(&l, s, 1000);
        VERIFIER(n == (uint32_t)trames, "%d bits, %d canaux : %u trames lues", bits, canaux, n);
        int pire = 0;
        for (int i = 0; i < trames; i++)
            for (int c = 0; c < sortis; c++)
            {
                int e = abs(s[i * sortis + c] - en_16(v[i * canaux + c]));
                pire = e > pire ? e : pire;
            }
        // Huit bits : à un demi-pas de 256 près (un entier au plus fort) ; le reste : à l'arrondi.
        VERIFIER(pire <= (bits == 8 ? 255 : 1), "%d bits, format %d, %d canaux : un écart de %d", bits, format, canaux, pire);
        VERIFIER(s[0] == -32768 && s[1] >= (bits == 8 ? 32512 : 32767), "les bords : %d et %d", s[0], s[1]);
        wav_fermer(&l);
    }

    // Pas des nombres : du silence ou le bord, jamais n'importe quoi.
    entete(3, 1, 44100, 32, 16, false);
    float f[4] = { NAN, INFINITY, -INFINITY, 0.5f };
    oct(f, 16);
    poser(no);
    wav_lu_t l;
    int16_t s[4];
    VERIFIER(wav_ouvrir(&l, CHEMIN) == WAV_OK && wav_lire(&l, s, 4) == 4 && s[0] == 0 && s[1] == 32767 && s[2] == -32768
                 && s[3] == 16384,
             "pas des nombres : %d, %d, %d, %d", s[0], s[1], s[2], s[3]);
    wav_fermer(&l);
}

static int ouvrir_o(uint32_t n)
{
    poser(n);
    wav_lu_t l;
    int r = wav_ouvrir(&l, CHEMIN);
    if (r == WAV_OK)
    {
        // Ce qu'il annonce se lit, ni plus ni moins, dans un bloc à sa taille.
        int16_t *s = malloc((size_t)l.trames * l.canaux * 2);
        VERIFIER(l.trames && wav_lire(&l, s, l.trames) == l.trames, "annonce %u trames, ne les donne pas", l.trames);
        VERIFIER(wav_lire(&l, s, 1) == 0, "une trame de trop");
        free(s);
        wav_fermer(&l);
    }
    else
    {
        VERIFIER(l.f == NULL, "refusé, mais resté ouvert");
    }
    return r;
}

static void essai_abimes(void)
{
    printf("[wav] coupé, d'un autre format, abîmé au hasard\n");
    remove(CHEMIN);
    wav_lu_t l;
    VERIFIER(wav_ouvrir(&l, CHEMIN) == WAV_ABSENT, "un fichier absent s'ouvre");
    VERIFIER(ouvrir_o(0) == WAV_AUTRE, "un fichier vide");
    memcpy(o, "SON1 du texte, pas un WAV", 25);
    VERIFIER(ouvrir_o(25) == WAV_AUTRE, "pas un WAV");
    entete(2, 1, 44100, 16, 100, false);
    VERIFIER(ouvrir_o(no + 100) == WAV_FORMAT, "un WAV compressé (ADPCM)");
    entete(1, 1, 44100, 12, 100, false);
    VERIFIER(ouvrir_o(no + 100) == WAV_FORMAT, "douze bits");
    entete(1, 0, 44100, 16, 100, false);
    VERIFIER(ouvrir_o(no + 100) == WAV_FORMAT, "aucun canal");
    entete(1, 1, 0, 16, 100, false);
    VERIFIER(ouvrir_o(no + 100) == WAV_FORMAT, "aucune fréquence");
    entete(1, 1, 44100, 16, 0, false);
    VERIFIER(ouvrir_o(no) == WAV_VIDE, "aucune trame");

    // Coupé à chaque octet : refusé jusqu'à la première trame, puis lu jusqu'à la coupe.
    entete(1, 2, 44100, 24, 60, false);
    uint32_t debut = no;
    memset(o + no, 0x55, 60);
    for (uint32_t n = 0; n <= debut + 60; n++)
    {
        int r = ouvrir_o(n);
        VERIFIER((r == WAV_OK) == (n >= debut + 6), "coupé à %u octets : %d", n, r);
    }
    // Une longueur sans fin (un enregistrement en flux) : jusqu'au bout.
    entete(1, 1, 44100, 16, 0xFFFFFFFFu, false);
    memset(o + no, 0x11, 200);
    poser(no + 200);
    VERIFIER(wav_ouvrir(&l, CHEMIN) == WAV_OK && l.trames == 100, "en flux : %u trames", l.trames);
    wav_fermer(&l);

    int bons = 0;
    for (int k = 0; k < 4000; k++)
    {
        entete(k & 1 ? 1 : 3, 1 + (int)hasard(3), 44100, k & 1 ? 24 : 32, 240, k & 2);
        for (int i = 0; i < 240; i++)
            o[no + (uint32_t)i] = (uint8_t)hasard(256);
        uint32_t n = no + 240;
        for (uint32_t i = 1 + hasard(4); i > 0; i--)
            o[hasard(no)] = (uint8_t)(hasard(3) ? hasard(256) : 0xFF);
        bons += ouvrir_o(hasard(4) ? n : hasard(n)) == WAV_OK;
    }
    VERIFIER(bons > 100 && bons < 3900, "abîmés au hasard : %d lus sur 4000, l'essai n'essaie rien", bons);
}

int main(void)
{
    mkdir("wav-essai", 0777);
    essai_ecrire();
    essai_formats();
    essai_abimes();
    remove(CHEMIN);
    rmdir("wav-essai");
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
