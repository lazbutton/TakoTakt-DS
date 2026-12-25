// TakoTakt DS : le WAV, écrit et lu par blocs.

#include <string.h>

#include "wav.h"

#define PCM 1
#define FLOTTANT 3
#define ETENDU 0xFFFE           // le vrai format est plus loin dans « fmt »

// Les octets d'un WAV, le plus faible d'abord.

static void poser16(uint8_t *o, uint32_t v)
{
    o[0] = (uint8_t)v;
    o[1] = (uint8_t)(v >> 8);
}

static void poser32(uint8_t *o, uint32_t v)
{
    poser16(o, v);
    poser16(o + 2, v >> 16);
}

static uint32_t prendre16(const uint8_t *o)
{
    return (uint32_t)o[0] | (uint32_t)o[1] << 8;
}

static uint32_t prendre32(const uint8_t *o)
{
    return prendre16(o) | prendre16(o + 2) << 16;
}

// Écrire

static bool entete(wav_ecrit_t *w)
{
    uint8_t e[WAV_ENTETE];
    uint32_t octets = w->trames * w->canaux * 2u;
    memcpy(e, "RIFF", 4);
    poser32(e + 4, WAV_ENTETE - 8 + octets);
    memcpy(e + 8, "WAVEfmt ", 8);
    poser32(e + 16, 16);
    poser16(e + 20, PCM);
    poser16(e + 22, w->canaux);
    poser32(e + 24, w->frequence);
    poser32(e + 28, w->frequence * w->canaux * 2u);
    poser16(e + 32, w->canaux * 2u);
    poser16(e + 34, 16);
    memcpy(e + 36, "data", 4);
    poser32(e + 40, octets);
    return fwrite(e, 1, sizeof(e), w->f) == sizeof(e);
}

bool wav_creer(wav_ecrit_t *w, const char *chemin, uint32_t frequence, int canaux)
{
    memset(w, 0, sizeof(*w));
    if (canaux < 1 || canaux > 2)
        return false;
    w->f = fopen(chemin, "wb");
    if (!w->f)
        return false;
    w->frequence = frequence;
    w->canaux = (uint8_t)canaux;
    w->echec = !entete(w);
    return true;
}

bool wav_ecrire(wav_ecrit_t *w, const int16_t *ech, uint32_t trames)
{
    if (!w->f || w->echec)
        return false;
    // Les longueurs d'un WAV tiennent sur 32 bits.
    if (trames > (UINT32_MAX - WAV_ENTETE) / (w->canaux * 2u) - w->trames)
    {
        w->echec = true;
        return false;
    }
    // (Toutes les machines d'ici rangent leurs mots comme un WAV.)
    size_t n = (size_t)trames * w->canaux;
    if (fwrite(ech, 2, n, w->f) != n)
        w->echec = true;
    else
        w->trames += trames;
    return !w->echec;
}

bool wav_finir(wav_ecrit_t *w)
{
    if (!w->f)
        return false;
    bool ok = !w->echec && fseek(w->f, 0, SEEK_SET) == 0 && entete(w);
    ok = fclose(w->f) == 0 && ok;
    w->f = NULL;
    return ok;
}

uint32_t wav_octets(uint32_t trames, int canaux)
{
    return WAV_ENTETE + trames * (uint32_t)canaux * 2u;
}

// Lire

int wav_ouvrir(wav_lu_t *l, const char *chemin)
{
    memset(l, 0, sizeof(*l));
    l->f = fopen(chemin, "rb");
    if (!l->f)
        return WAV_ABSENT;

    uint8_t e[40];
    int refus = WAV_AUTRE;
    long taille = -1;
    if (fseek(l->f, 0, SEEK_END) == 0)
        taille = ftell(l->f);
    if (taille < 12 || fseek(l->f, 0, SEEK_SET) != 0 || fread(e, 1, 12, l->f) != 12 || memcmp(e, "RIFF", 4)
        || memcmp(e + 8, "WAVE", 4))
        goto refuser;

    // Les morceaux, dans l'ordre : « fmt » vient avant « data », le reste se saute.
    refus = WAV_VIDE;
    long ou = 12;
    while (ou <= taille - 8)
    {
        if (fseek(l->f, ou, SEEK_SET) != 0 || fread(e, 1, 8, l->f) != 8)
            goto refuser;
        uint32_t n = prendre32(e + 4);
        uint32_t reste = (uint32_t)(taille - ou - 8);
        if (!memcmp(e, "fmt ", 4))
        {
            uint32_t k = n < sizeof(e) ? n : sizeof(e);
            if (k < 16 || fread(e, 1, k, l->f) != k)
                goto refuser;
            uint32_t format = prendre16(e), canaux = prendre16(e + 2), bits = prendre16(e + 14);
            if (format == ETENDU && k >= 26)
                format = prendre16(e + 24);
            l->frequence = prendre32(e + 4);
            l->octets_trame = (uint16_t)prendre16(e + 12);
            l->flottant = format == FLOTTANT;
            refus = WAV_FORMAT;
            if (!l->frequence || !canaux || canaux > 64)
                goto refuser;
            if (l->flottant ? bits != 32 && bits != 64
                            : format != PCM || (bits != 8 && bits != 16 && bits != 24 && bits != 32))
                goto refuser;
            if (l->octets_trame != canaux * bits / 8)
                goto refuser;
            refus = WAV_VIDE;
            l->bits = (uint8_t)bits;
            l->canaux_fichier = (uint16_t)canaux;
            l->canaux = canaux > 1 ? 2 : 1;
        }
        else if (!memcmp(e, "data", 4))
        {
            if (!l->bits)
                goto refuser;       // rien ne dit ce que sont ces octets
            // Coupé, ou sans sa longueur : ce qui est là.
            if (n > reste || (n == 0 && reste >= l->octets_trame))
                n = reste;
            l->debut = ou + 8;
            l->trames = n / l->octets_trame;
            if (!l->trames || !wav_aller(l, 0))
                goto refuser;
            return WAV_OK;
        }
        if (n > reste)
            break;
        ou += 8 + (long)n + (long)(n & 1);      // un morceau impair est suivi d'un octet
    }

refuser:
    fclose(l->f);
    l->f = NULL;
    return refus;
}

static int16_t en_16(double v)
{
    // Pas un nombre : du silence.
    if (!(v > -32768.0))
        return v == v ? INT16_MIN : 0;
    if (v >= 32767.0)
        return INT16_MAX;
    return (int16_t)(v < 0 ? v - 0.5 : v + 0.5);
}

// Un échantillon du fichier en 16 bits, arrondi au plus proche.
static int16_t echantillon(const wav_lu_t *l, const uint8_t *o)
{
    switch (l->bits)
    {
        case 8: return (int16_t)((o[0] - 128) * 256);       // sans signe, seul de son espèce
        case 16: return (int16_t)prendre16(o);
        case 24:
        {
            int32_t v = (int32_t)(prendre16(o) << 8 | (uint32_t)o[2] << 24) >> 8;
            v = (v + 128) >> 8;
            return (int16_t)(v > INT16_MAX ? INT16_MAX : v);
        }
        case 32:
            if (l->flottant)
            {
                float x;
                uint32_t m = prendre32(o);
                memcpy(&x, &m, 4);
                return en_16(x * 32768.0);
            }
            else
            {
                int64_t v = ((int64_t)(int32_t)prendre32(o) + 32768) >> 16;
                return (int16_t)(v > INT16_MAX ? INT16_MAX : v);
            }
        default:
        {
            double x;
            uint64_t m = prendre32(o) | (uint64_t)prendre32(o + 4) << 32;
            memcpy(&x, &m, 8);
            return en_16(x * 32768.0);
        }
    }
}

uint32_t wav_lire(wav_lu_t *l, int16_t *ech, uint32_t trames)
{
    if (!l->f)
        return 0;
    if (trames > l->trames - l->place)
        trames = l->trames - l->place;
    uint8_t o[1024];            // deux trames au moins, même de 64 canaux de 64 bits
    const uint32_t par_fois = sizeof(o) / l->octets_trame, octets = l->bits / 8u;
    uint32_t lues = 0;
    while (lues < trames)
    {
        uint32_t n = trames - lues < par_fois ? trames - lues : par_fois;
        uint32_t k = (uint32_t)fread(o, l->octets_trame, n, l->f);
        for (uint32_t i = 0; i < k; i++)
            for (uint32_t c = 0; c < l->canaux; c++)
                *ech++ = echantillon(l, o + i * l->octets_trame + c * octets);
        lues += k;
        if (k < n)
            break;              // la carte retirée : ce qui a été lu
    }
    l->place += lues;
    return lues;
}

bool wav_aller(wav_lu_t *l, uint32_t trame)
{
    if (!l->f)
        return false;
    if (trame > l->trames)
        trame = l->trames;
    if (fseek(l->f, l->debut + (long)trame * l->octets_trame, SEEK_SET) != 0)
        return false;
    l->place = trame;
    return true;
}

void wav_fermer(wav_lu_t *l)
{
    if (l->f)
        fclose(l->f);
    l->f = NULL;
}
