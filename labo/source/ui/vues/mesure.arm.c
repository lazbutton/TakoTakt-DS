// TakoTakt Lab : ce que partagent les vues (voir mesure.h). En ARM : des boucles
// sur le son, des produits de 64 bits, qu'en Thumb une fonction calcule.

#include <string.h>

#include "coeur/synthe_interne.h"
#include "moteur/moteur.h"
#include "ui/vues/mesure.h"

// L'écoute

ecoute_t ECOUTE;
static uint32_t blocs_lus;

void mesure_debut(void)
{
    ECOUTE.trames = ECOUTE.suite = 0;
    blocs_lus = labo_blocs();
}

// Deux trames de l'anneau du moteur (un mot chacune, la gauche en bas) font un
// mot de l'anneau mono : la mémoire principale écrit un mot au prix d'un
// demi-mot.
static void vers_mono(uint32_t *mono, const uint32_t *e)
{
    for (int k = 0; k < BLOC; k += 2)
    {
        uint32_t a = *e++, b = *e++;
        int32_t x = ((int16_t)a + ((int32_t)a >> 16)) >> 1, y = ((int16_t)b + ((int32_t)b >> 16)) >> 1;
        *mono++ = ((uint32_t)x & 0xFFFF) | (uint32_t)y << 16;
    }
}

static int crete_de(const uint32_t *e)
{
    int32_t haut = 0, bas = 0;
    for (int k = 0; k < BLOC; k += 2, e += 2)
    {
        uint32_t a = *e;
        int32_t g = (int16_t)a, d = (int32_t)a >> 16;
        haut = g > haut ? g : haut;
        haut = d > haut ? d : haut;
        bas = g < bas ? g : bas;
        bas = d < bas ? d : bas;
    }
    return borner(haut > -bas ? haut : -bas, 0, 32767);
}

int mesure_lire(int quoi)
{
    uint32_t n = labo_blocs() - blocs_lus;
    blocs_lus += n;
    if (n > BLOCS_LUS_MAX)
    {
        // Un trou : le moteur a déjà recouvert ce qui manque.
        n = BLOCS_LUS_MAX;
        ECOUTE.suite = 0;
    }
    int fin;
    const uint32_t *e = (const uint32_t *)(const void *)labo_ecoute(&fin);
    int i = (fin - (int)n * BLOC) & (ECOUTE_TRAMES - 1);
    for (uint32_t b = 0; b < n; b++)
    {
        if (quoi & LIRE_MONO)
        {
            uint32_t m = ECOUTE.trames & (MONO_TRAMES - 1);
            vers_mono((uint32_t *)(void *)(ECOUTE.mono + m), e + i);
            if (!m)
                vers_mono((uint32_t *)(void *)(ECOUTE.mono + MONO_TRAMES), e + i);
        }
        if (quoi & LIRE_CRETES)
            ECOUTE.cretes[b] = (int16_t)crete_de(e + i);
        i = (i + BLOC) & (ECOUTE_TRAMES - 1);
        ECOUTE.trames += BLOC;
    }
    ECOUTE.suite += n * BLOC;
    return (int)n;
}

_Static_assert(MONO_GARDE == BLOC && BLOCS_LUS_MAX * BLOC == ECOUTE_TRAMES && MONO_TRAMES % BLOC == 0, "les anneaux de l'écoute");

// Ce qui sonne

int mesure_note(void)
{
    int tenue = 128, relachee = 128;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat == VOIX_TENUE && v->note < tenue)
            tenue = v->note;
        else if (v->etat == VOIX_RELACHEE && v->note < relachee)
            relachee = v->note;
    }
    return tenue < 128 ? tenue : (relachee < 128 ? relachee : -1);
}

bool mesure_tenue(void)
{
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE)
            return true;
    return false;
}

uint32_t note_periode(int note)
{
    return T_INV[borner(note, 0, 127)];     // 2^48 / (2^32 / période)
}

int note_hertz(int note)
{
    return (int)(((uint64_t)T_INC[borner(note, 0, 127)] * FREQ_ECH + (1u << 31)) >> 32);
}

bool mesure_patch_change(uint32_t *vu)
{
    static patch_t avant;
    static uint32_t version = 1;
    const patch_t *p = synthe_lire_patch(PISTE_LABO);
    if (memcmp(p, &avant, sizeof(avant)))
    {
        avant = *p;
        version++;
    }
    bool change = *vu != version;
    *vu = version;
    return change;
}

lfo_t mesure_lfo(void)
{
    const piste_synthe_t *ps = &S.pistes[PISTE_LABO];
    return (lfo_t){ .forme = ps->c.lfo_forme, .phase = ps->lfo_phase, .pas = ps->c.lfo_pas, .hasard = ps->lfo_hasard,
                    .tenu = ps->lfo_tenu, .quitte = ps->lfo_quitte };
}

int32_t lfo_avancer(lfo_t *l)
{
    uint32_t avant = l->phase, p = avant + l->pas;
    l->phase = p;
    int32_t s = (int32_t)(p >> 16) - 32768;
    switch (l->forme)
    {
        case LFO_TRIANGLE: return 2 * (s < 0 ? -s : s) - 32768;
        case LFO_CARRE: return p < 0x80000000u ? 32767 : -32767;
        case LFO_SCIE: return -s;
        case LFO_HASARD:
        case LFO_DERIVE:
        {
            if (p < avant)
            {
                l->quitte = l->tenu;
                l->tenu = (int32_t)(hasard_suivant(&l->hasard) >> 16) - 32768;
            }
            if (l->forme == LFO_HASARD)
                return l->tenu;
            const int32_t q = (int32_t)(p >> 17), d = (((q * q) >> 15) * (98304 - 2 * q)) >> 15;
            return l->quitte + (((l->tenu - l->quitte) >> 1) * d >> 14);
        }
        case LFO_RAMPE: return s;
        case LFO_POMPE:
        {
            const int32_t r = 32767 - (int32_t)(p >> 17);
            return 32767 - ((((r * r) >> 15) * r) >> 14);
        }
        default: return T_SINUS[p >> 22];
    }
}

// L'onde

// L'angle de (x, y), en tours × 65 536, à un millième de tour près.
static uint32_t angle(int32_t y, int32_t x)
{
    uint32_t ax = x < 0 ? -(uint32_t)x : (uint32_t)x, ay = y < 0 ? -(uint32_t)y : (uint32_t)y;
    uint32_t petit = ax < ay ? ax : ay, grand = ax < ay ? ay : ax;
    if (!grand)
        return 0;
    while (grand >= 1u << 16)
    {
        grand >>= 1;
        petit >>= 1;
    }
    uint32_t r = (petit << 15) / grand;                             // 0 à 32 768
    uint32_t a = (r * (8192 + ((2847 * (32768 - r)) >> 15))) >> 15; // atan r, un huitième de tour au plus
    if (ay > ax)
        a = 16384 - a;
    if (x < 0)
        a = 32768 - a;
    return (y < 0 ? 65536 - a : a) & 0xFFFF;
}

// Deux raies d'un coup, sous une fenêtre de Hann (un accord y pèse peu) :
// l'octave du dessous et la fondamentale de la période cherchée.
#define CALAGE_POINTS 512

uint32_t onde_caler(const int16_t *x, uint32_t masque, uint32_t base, uint32_t periode, int doubles)
{
    uint32_t duree = periode * 2u * (unsigned)doubles, pas = duree / CALAGE_POINTS;
    uint32_t p = 32768;         // la trame la plus proche : l'arrondi ne décale rien
    int32_t c1 = 0, s1 = 0, c2 = 0, s2 = 0;
    int crete = 1;
    for (int i = 0; i < CALAGE_POINTS; i++, p += pas)
    {
        int v = x[(base + (p >> 16)) & masque];
        int a = i * doubles * (1024 / CALAGE_POINTS);
        crete = v > crete ? v : (-v > crete ? -v : crete);
        v = (v * (32767 - T_SINUS[(i * (1024 / CALAGE_POINTS) + 256) & 1023])) >> 16;
        c2 += (v * T_SINUS[(a + 256) & 1023]) >> 15;
        s2 += (v * T_SINUS[a & 1023]) >> 15;
        c1 += (v * T_SINUS[(2 * a + 256) & 1023]) >> 15;
        s1 += (v * T_SINUS[(2 * a) & 1023]) >> 15;
    }
    // Leur amplitude (la fenêtre en garde la moitié, le produit une autre).
    int d = CALAGE_POINTS / 4;
    uint32_t octave = (uint32_t)((c2 / d) * (c2 / d)) + (uint32_t)((s2 / d) * (s2 / d));
    uint32_t fonda = (uint32_t)((c1 / d) * (c1 / d)) + (uint32_t)((s1 / d) * (s1 / d));
    uint32_t seuil = (uint32_t)crete * (uint32_t)crete / 256;       // un seizième de la crête
    // a sin(2πt/P + φ) monte par zéro en t = −φ P / 2π.
    if (octave > seuil)
        return (uint32_t)(((uint64_t)(-angle(c2, s2) & 0xFFFF) * periode * 2) >> 16);
    if (fonda > seuil)
        return (uint32_t)(((uint64_t)(-angle(c1, s1) & 0xFFFF) * periode) >> 16);
    // Ni l'une ni l'autre (un anneau, du bruit) : un quart de période avant le
    // sommet de la première.
    int haut = -32768;
    uint32_t ou = 0;
    for (uint32_t i = 0; i < 64; i++)
    {
        uint32_t t = (periode >> 6) * i;
        int v = x[(base + (t >> 16)) & masque];
        if (v > haut)
        {
            haut = v;
            ou = i;
        }
    }
    return (periode >> 6) * ((ou + 48) & 63);
}

// Le son au repos : 120 points par période, le filtre du synthé (à état, à
// intégrateurs trapézoïdaux) mené quatre périodes à vide, puis quatre gardées.
#define TOUR (ONDE_POINTS / 2)

static int32_t forme(int f, uint32_t p, uint32_t largeur, uint32_t *bruit)
{
    int32_t s = (int32_t)(p >> 16) - 32768;
    switch (f)
    {
        case FORME_CARRE: return (p < largeur ? 32767 : -32768) - ((int32_t)(largeur >> 16) - 32768);
        case FORME_TRIANGLE: return 2 * (s < 0 ? -s : s) - 32768;
        case FORME_SINUS: return T_SINUS[p >> 22];
        case FORME_BRUIT: return (int32_t)(hasard_suivant(bruit) >> 16) - 32768;
        default: return s;
    }
}

int onde_au_repos(int16_t w[ONDE_POINTS + 1], int note)
{
    memset(w, 0, (ONDE_POINTS + 1) * sizeof(w[0]));
    if (son()->source == SOURCE_PRISE)
        return 0;
    const cuit_t *c = &S.pistes[PISTE_LABO].c;
    // Les oscillateurs. L'enveloppe de modulation, à son maintien, mène la
    // hauteur (Mix, Anneau), l'esclave (Synchro) ou l'indice (FM).
    int32_t env = (int32_t)(((int64_t)c->env_mod * env_lue(c->hs, c->hc)) >> 24);
    uint32_t inc1 = 0xFFFFFFFFu / TOUR + 1;
    int32_t ecart = c->ecart2 + (c->mode == MODE_SYNC ? env : 0);
    uint32_t inc2 = (uint32_t)borner((int)(((uint64_t)inc1 * exp2_q16(ecart / 12)) >> 24), 0, 0x7FFFFF) << 8;
    uint32_t indice = (uint32_t)borner(c->fm + env, 0, 1 << 18), largeur = (uint32_t)c->largeur << 16;
    // Le filtre : tan(π f / 120 fondamentales), jusqu'à 45 fondamentales.
    int32_t coupure = c->coupure + (int32_t)(((int64_t)c->env_filtre * env_lue(c->fs, c->fc)) >> 24) + (((note - 60) * 256 * c->suivi) >> 7);
    uint32_t rapport = exp2_q16(borner((coupure - note * 256) / 12, -8 * 256, 1406));
    int32_t a = (int32_t)(((uint64_t)rapport * 205887u / TOUR) >> 16);          // π en Q16
    int32_t a2q = mulq16(a, a);
    int32_t g = (int32_t)((int64_t)a * (15 * 65536 - a2q) / (15 * 65536 - 6 * a2q));
    int32_t k = c->k, a1 = (int32_t)(((uint64_t)1 << 32) / (65536 + (uint64_t)mulq16(g, g + k)));
    int32_t a2 = mulq16(g, a1), a3 = mulq16(g, a2), ic1 = 0, ic2 = 0;

    static int16_t x[512];
    uint32_t p1 = 0, p2 = 0, p3 = 0, b1 = 0x1234567u, b2 = 0x89ABCDEu;
    for (int i = -4 * TOUR; i < 4 * TOUR; i++)
    {
        int32_t o2 = forme(c->forme2, p2, largeur, &b2), v;
        if (c->mode == MODE_FM)
        {
            v = (T_SINUS[(p1 + (uint32_t)o2 * indice) >> 22] * c->m1 + o2 * c->m2) >> 7;
        }
        else
        {
            int32_t o1 = forme(c->forme1, p1, largeur, &b1);
            if (c->mode == MODE_ANNEAU)
                o2 = (int32_t)(((int64_t)o1 * o2) >> 15);
            v = (o1 * c->m1 + o2 * c->m2) >> 7;
        }
        v += ((p3 < 0x80000000u ? 32767 : -32768) * c->sub) >> 7;
        v += (((int32_t)(hasard_suivant(&b1) >> 16) - 32768) * c->bruit) >> 15;
        p1 += inc1;
        p2 = c->mode == MODE_SYNC && p1 < inc1 ? 0 : p2 + inc2;
        p3 += inc1 / 2;
        if (c->sat)
        {
            int32_t y = borner((v * (c->sat >> 1)) >> 7, -32768, 32768), y2 = (y * y) >> 15;
            v = (y * (49152 - (y2 >> 1))) >> 15;
        }
        int32_t v3 = v - ic2, v1 = mulq16(ic1, a1) + mulq16(v3, a2), v2 = ic2 + mulq16(ic1, a2) + mulq16(v3, a3);
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;
        v = c->filtre == FILTRE_BAS || c->filtre == FILTRE_BAS_24 ? v2
            : (c->filtre == FILTRE_BANDE ? v1 : v - mulq16(v1, k) - (c->filtre == FILTRE_HAUT ? v2 : 0));
        if (i >= 0)
            x[i] = (int16_t)borner(v / 4, -32768, 32767);
    }
    // Calée comme celle qu'on entend ; les quatre périodes gardées se suivent
    // en rond.
    uint32_t debut = onde_caler(x, 511, 0, TOUR << 16, 2) >> 16;
    int crete = 0;
    for (int i = 0; i <= ONDE_POINTS; i++)
    {
        int v = x[(debut + (unsigned)i) % (4 * TOUR)];
        w[i] = (int16_t)v;
        v = v < 0 ? -v : v;
        crete = v > crete ? v : crete;
    }
    return crete;
}

static struct
{
    onde_t o;
    int images;
    uint32_t patch;
    int crete;                  // ce que le dessin met à sa pleine hauteur
    int note_repos;
    bool repos_la;              // le son au repos est dans o
    uint8_t source;
} O;
#define NOTE_REPOS 57           // la planche : 220 Hz
#define CRETE_ENTENDUE 32       // en dessous, du silence (−60 dB)
#define CRETE_PLEINE 1024       // sous −30 dB, l'onde n'est plus agrandie : elle s'éteint à l'écran aussi

void onde_ouvrir(void)
{
    memset(&O, 0, sizeof(O));
    O.images = VUE_CADENCE - 1; // dès la première image
    O.o.note = O.note_repos = NOTE_REPOS;
    mesure_debut();
}

const onde_t *onde(void)
{
    return &O.o;
}

static uint8_t ligne(int v, int crete, int milieu, int demi)
{
    return (uint8_t)borner(milieu - (v * demi + (v < 0 ? -crete / 2 : crete / 2)) / crete, 0, VUE_DESSIN_H - 1);
}

// Ce qui sonne : faux s'il n'y a rien, ou pas encore assez.
static bool onde_vive(int milieu, int demi)
{
    int note = mesure_note();
    if (note < 0)
        note = O.o.note;        // la queue d'un écho : comme la dernière note
    // L'onde se cale sur une soixantaine de millisecondes, un nombre entier de
    // doubles périodes (deux au moins : elle part dans la première, il en faut
    // une à montrer). Sous C0, quatre périodes ne tiennent plus dans l'anneau :
    // on montre tout ce qu'il y a.
    uint32_t periode = note_periode(note), montre = 2 * periode;
    int doubles = borner((int)((2048u << 16) / montre), 2, CALAGE_DOUBLES);
    uint32_t duree = montre * (unsigned)doubles, besoin = (duree >> 16) + 2;
    bool calee = besoin <= MONO_TRAMES;
    if (!calee)
    {
        montre = (MONO_TRAMES - 2) << 16;
        besoin = MONO_TRAMES;
    }
    if (ECOUTE.suite < besoin)
        return O.o.vive;        // l'écoute vient de repartir : ce qui est là reste
    uint32_t base = ECOUTE.trames - besoin, debut = 0;
    if (calee)
        debut = onde_caler(ECOUTE.mono, MONO_TRAMES - 1, base, periode, doubles) + montre * (unsigned)(doubles - 2);
    int crete = 0;
    static int16_t v[VUE_COLONNES + 1];
    uint32_t pas = montre / VUE_COLONNES, p = debut;
    for (int i = 0; i <= VUE_COLONNES; i++, p += pas)
    {
        // Entre deux trames, une droite.
        int a = ECOUTE.mono[(base + (p >> 16)) & (MONO_TRAMES - 1)];
        int b = ECOUTE.mono[(base + (p >> 16) + 1) & (MONO_TRAMES - 1)];
        int x = a + (((b - a) * (int)((p >> 8) & 255)) >> 8);
        v[i] = (int16_t)x;
        x = x < 0 ? -x : x;
        crete = x > crete ? x : crete;
    }
    if (crete < CRETE_ENTENDUE)
        return false;
    // Le dessin remplit sa hauteur : la crête monte tout de suite, redescend
    // doucement.
    if (!O.o.vive || crete > O.crete)
        O.crete = crete;
    else
        O.crete -= (O.crete - crete) / 8;
    int pleine = O.crete > CRETE_PLEINE ? O.crete : CRETE_PLEINE;
    for (int i = 0; i <= VUE_COLONNES; i++)
        O.o.y[i] = ligne(v[i], pleine, milieu, demi);
    O.o.note = O.note_repos = note;
    return true;
}

void onde_tache(int milieu, int demi)
{
    mesure_lire(LIRE_MONO);
    if (++O.images < VUE_CADENCE)
        return;
    O.images = 0;
    bool vive = onde_vive(milieu, demi);
    bool change = mesure_patch_change(&O.patch) || O.source != son()->source;
    O.source = son()->source;
    if (vive)
    {
        O.o.vive = true;
        O.repos_la = false;
        vue_bornes_courbe(&O.o.bornes, O.o.y, milieu);
        return;
    }
    if (O.repos_la && !change)
        return;
    static int16_t w[ONDE_POINTS + 1];
    int crete = onde_au_repos(w, O.note_repos);
    for (int i = 0; i <= VUE_COLONNES; i++)
        O.o.y[i] = ligne(w[i], crete > 0 ? crete : 1, milieu, demi);
    vue_bornes_courbe(&O.o.bornes, O.o.y, milieu);
    O.o.vive = false;
    O.o.note = O.note_repos;
    O.repos_la = true;
}

// L'enveloppe (env_avancer du synthé)

void enveloppe_au_repos(uint8_t *niv, int n, uint32_t pas, int tenue)
{
    const cuit_t *c = &S.pistes[PISTE_LABO].c;
    int32_t e = 0, tient = 0;
    int etape = ETAPE_ATTAQUE;
    uint32_t suivant = 0;
    for (int i = 0, bloc = 0; i < n; i++, suivant += pas)
    {
        for (; bloc < (int)(suivant >> 16); bloc++)
        {
            if (bloc >= tenue)
                etape = ETAPE_RELACHE;
            if (etape == ETAPE_RELACHE)
            {
                e = (int32_t)(((int64_t)e * c->ar) >> 24);
            }
            else if (etape == ETAPE_ATTAQUE)
            {
                e += c->aa;
                if (e >= UN_Q24)
                {
                    e = UN_Q24;
                    etape = c->at ? ETAPE_TENUE : ETAPE_DECLIN;
                    tient = 0;
                }
            }
            else if (etape == ETAPE_TENUE)
            {
                tient += c->at;
                if (tient >= UN_Q24)
                    etape = ETAPE_DECLIN;
            }
            else
            {
                e = c->as + (int32_t)(((int64_t)(e - c->as) * c->ad) >> 24);
            }
        }
        niv[i] = (uint8_t)borner((env_lue(e, c->ac) + 32768) >> 16, 0, 255);
    }
}

// Le tracé

void vue_trace(const uint8_t *y, int x0, int x1, couleur_t c)
{
    for (int x = x0; x < x1; x++)
    {
        int a = y[x], b = y[x + 1];
        if (b > a)
            vue_rect(x, a, 1, b - a, c);
        else if (b < a)
            vue_rect(x, b + 1, 1, a - b, c);
        else
            vue_rect(x, a, 1, 1, c);
    }
}

void vue_bornes_debut(vue_bornes_t *b)
{
    for (int i = 0; i < VUE_BANDES_MAX; i++)
    {
        b->haut[0][i] = b->haut[1][i];
        b->bas[0][i] = b->bas[1][i];
        b->haut[1][i] = VUE_DESSIN_H;
        b->bas[1][i] = 0;
    }
}

void vue_bornes_courbe(vue_bornes_t *b, const uint8_t *y, int ligne)
{
    vue_bornes_debut(b);
    for (int i = 0; i < VUE_COLONNES / VUE_BANDE; i++)
    {
        vue_bornes(b, i, ligne, ligne);
        for (int x = i * VUE_BANDE; x <= (i + 1) * VUE_BANDE; x++)
            vue_bornes(b, i, y[x], y[x]);
    }
}

bool vue_bande(int cle, uint32_t signature, int x0, int x1, const vue_bornes_t *b)
{
    if (!k_zone(K_CLE(cle), signature))
        return false;
    int haut = 0, bas = VUE_DESSIN_H - 1;
    if (b)
    {
        haut = b->haut[0][cle] < b->haut[1][cle] ? b->haut[0][cle] : b->haut[1][cle];
        bas = b->bas[0][cle] > b->bas[1][cle] ? b->bas[0][cle] : b->bas[1][cle];
    }
    int h = bas >= haut ? bas - haut + 1 : 0;
    d_clip(VUE_X + x0, VUE_DESSIN_Y + haut, x1 - x0, h);
    k_effacer(VUE_X + x0, VUE_DESSIN_Y + haut, x1 - x0, h);
    return true;
}

void vue_bande_fin(void)
{
    d_clip(0, VUE_Y, LARGEUR, VUE_H);       // celle que pose haut.c autour d'une vue
}

// Un plateau ou une cloche, x2 = 2^(u / 256) sa distance au milieu au carré (sur
// 65 536), la2 = 256 log2(A²) : (x² + A²) / (x² + 1 / A²), en 256es de log2.
static inline int plateau(uint64_t x2, uint32_t haut, uint32_t bas)
{
    return log2_q8(x2 + haut) - log2_q8(x2 + bas);
}

void tone_courbe(int16_t *d10, int n, int pas, int grave, int milieu, int aigu, int milieu_hz)
{
    // 256 log2 de tan(π f / Fe) au milieu de chaque plateau (160 Hz, 5 200 Hz :
    // TAN_GRAVE et TAN_AIGU d'effets.arm.c) et de la cloche.
    const int c_grave = -1542, c_aigu = -224;
    int col = borner(((log2_q8((uint64_t)milieu_hz) - log2_q8(20)) * 6165) >> 8, 0, VUE_COLONNES * 256 - 1);
    int t0 = SPECTRE_TAN[col >> 8], c_cloche = t0 + (((SPECTRE_TAN[(col >> 8) + 1] - t0) * (col & 255)) >> 8);
    // 256 log2(A²) = 42,52 par dB.
    int lg = grave * 4252 / 100, lm = milieu * 4252 / 100, la = aigu * 4252 / 100;
    uint32_t gh = exp2_q16(lg), gb = exp2_q16(-lg), mh = exp2_q16(lm), mb = exp2_q16(-lm), ah = exp2_q16(la),
             ab = exp2_q16(-la);
    for (int i = 0; i < n; i++)
    {
        int t = SPECTRE_TAN[i * pas], l = 0;
        if (grave)
            l += plateau(exp2_q16(borner(2 * (t - c_grave), -4096, 3840)), gh, gb);
        if (aigu)
            l += plateau(exp2_q16(borner(2 * (c_aigu - t), -4096, 3840)), ah, ab);
        if (milieu)
        {
            // Q (r − 1 / r), Q = 0,87.
            int d = borner(t - c_cloche, -2560, 2560);
            int64_t x = (((int64_t)exp2_q16(d) - exp2_q16(-d)) * 57016) >> 16;
            l += plateau((uint64_t)(x * x) >> 16, mh, mb);
        }
        // 30,103 dixièmes de dB par octave de puissance.
        d10[i] = (int16_t)((l * 7706 + 32768) >> 16);
    }
}

// Des entiers

int log2_q8(uint64_t v)
{
    if (!v)
        return 0;
    int e = 63 - __builtin_clzll(v);
    // La mantisse, de 0 à 65 535, et la courbe de log2(1 + x) au-dessus de x.
    uint32_t x = (uint32_t)(e >= 16 ? v >> (e - 16) : v << (16 - e)) & 0xFFFF;
    uint32_t creux = (uint32_t)(((uint64_t)x * (65536 - x)) >> 16);
    x += (uint32_t)(((uint64_t)creux * (24904 - (x >> 4))) >> 16);
    return e * 256 + (int)((x + 128) >> 8);
}

uint32_t exp2_q16(int e)
{
    int n = e >> 8;
    if (n >= 16)
        return 0xFFFFFFFFu;
    if (n < -17)
        return 0;
    // 2^x sur [0, 1[ : 1 + 0,6565 x + 0,3435 x², à 0,3 % près.
    uint32_t x = (uint32_t)(e & 255) << 8;
    uint32_t m = 65536 + (uint32_t)(((uint64_t)x * (43024 + (((uint64_t)x * 22512) >> 16))) >> 16);
    return n >= 0 ? m << n : m >> -n;
}

uint32_t racine(uint64_t v)
{
    uint64_t r = 0, b = (uint64_t)1 << 62;
    while (b > v)
        b >>= 2;
    for (; b; b >>= 2)
    {
        if (v >= r + b)
        {
            v -= r + b;
            r = (r >> 1) + b;
        }
        else
        {
            r >>= 1;
        }
    }
    return (uint32_t)r;
}
