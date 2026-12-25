// TakoTakt Lab, essais : GRAIN, le calcul (source/moteur/nuage.c, fiche E15).
//
//   make -C labo/essais nuage && (cd labo/essais && ./nuage)
//   ./nuage voir      en plus, les chiffres
//   ./nuage cout      rien de tout cela : ce que coûte un bloc (à compiler en -O2)
//
// Sur la DS, GRAIN ne change pas un octet. Sur une machine forte : le nuage
// garde le niveau et la hauteur, le gel tient une note lâchée, rien ne claque,
// le retour s'éteint, le micro reste sous son plafond, et le rendu en sample
// redonne ce que joue le direct.

#include <math.h>
#include <stdlib.h>
#include <time.h>

#include "banc.h"
#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "ds/micro.h"
#include "faux_ds.h"
#include "faux_micro.h"
#include "modele/prise.h"
#include "moteur/nuage.h"
#include "moteur/rendu_sample.h"

#define HZ 32728.5
#define S_BLOCS(s) ((int)((s) * HZ / BLOC))
#define LONG_BLOCS 13312        // 13 s
static bool voir;
static int16_t a[LONG_BLOCS * 2 * BLOC], b[LONG_BLOCS * 2 * BLOC];

static double db(double x)
{
    return 20 * log10(x > 1e-9 ? x : 1e-9);
}

static double efficace(const int16_t *x, int blocs)
{
    double s = 0;
    for (int i = 0; i < blocs * 2 * BLOC; i++)
        s += (double)x[i] * x[i];
    return sqrt(s / (blocs * 2 * BLOC));
}

static int crete(const int16_t *x, int blocs)
{
    int c = 0;
    for (int i = 0; i < blocs * 2 * BLOC; i++)
        c = abs(x[i]) > c ? abs(x[i]) : c;
    return c;
}

// L'amplitude d'une fréquence, côté gauche, sous une fenêtre de Hann.
static double raie(const int16_t *x, int blocs, double hz)
{
    double c = 0, s = 0;
    const int n = blocs * BLOC;
    for (int i = 0; i < n; i++)
    {
        double w = 1 - cos(2 * M_PI * i / n), v = x[2 * i] * w;
        c += v * cos(2 * M_PI * hz * i / HZ);
        s += v * sin(2 * M_PI * hz * i / HZ);
    }
    return 2 * sqrt(c * c + s * s) / n;
}

// La plus grande cassure (le saut du saut), côté gauche.
static int cassure(const int16_t *x, int blocs)
{
    int k = 0;
    for (int i = 2; i < blocs * BLOC; i++)
    {
        int d = abs(x[2 * i] - 2 * x[2 * i - 2] + x[2 * i - 4]);
        k = d > k ? d : k;
    }
    return k;
}

static void demarrer(bool forte)
{
    labo_init();
    labo_muet(false);
    labo_puissance(forte);
}

static nuage_reglages_t regles(int melange)
{
    return (nuage_reglages_t){ .marche = 1, .taille = 90, .densite = 90, .largeur = 0, .melange = (uint8_t)melange };
}

// Un sinus de cette force dans le nuage seul, à la suite.
static double phase;
static void sinus(int16_t *x, int blocs, double hz, double force)
{
    for (int k = 0; k < blocs; k++, x += 2 * BLOC)
    {
        for (int i = 0; i < BLOC; i++, phase += hz / HZ)
            x[2 * i] = x[2 * i + 1] = (int16_t)lrint(force * sin(2 * M_PI * phase));
        nuage_bloc(x);
    }
}

// Une note du Lab, « tenue » blocs, puis lâchée, d'un son à GRAIN.
static void note(const son_t *s, int16_t *x, int tenue, int blocs)
{
    labo_silence();
    son_charger(s, "essai");
    labo_muet(true);
    labo_muet(false);
    labo_note_on(57, 100);
    for (int k = 0; k < blocs; k++)
    {
        if (k == tenue)
            labo_note_off(57);
        labo_bloc(x + k * 2 * BLOC);
    }
    labo_silence();
}

static son_t orgue(void)
{
    son_t s;
    son_usine(&s, prereglage_nomme("Orgue"));
    return s;
}

static void essai_ds(void)
{
    banc_titre("sur la DS, GRAIN ne change pas un octet ; éteint ou MIX à 0, sur une machine forte non plus");
    son_t sec = orgue(), grain = sec;
    son_ecrire(&grain, R_GRAIN_ON, 1);
    son_ecrire(&grain, R_GRAIN_MIX, 100);
    son_ecrire(&grain, R_GRAIN_FEEDBACK, 60);
    const int n = S_BLOCS(1);
    demarrer(false);
    note(&sec, a, n / 2, n);
    demarrer(false);
    note(&grain, b, n / 2, n);
    VERIFIER(crete(a, n) > 1000 && !memcmp(a, b, (size_t)n * 4 * BLOC), "la DS : GRAIN change le son");
    VERIFIER(labo_rendu_memoire(&grain) == labo_rendu_memoire(&sec), "la DS : GRAIN allonge le rendu");
    demarrer(true);
    note(&sec, a, n / 2, n);
    demarrer(true);
    son_ecrire(&grain, R_GRAIN_MIX, 0);
    note(&grain, b, n / 2, n);
    VERIFIER(!memcmp(a, b, (size_t)n * 4 * BLOC), "MIX à 0 change le son");
    VERIFIER(labo_rendu_memoire(&grain) > labo_rendu_memoire(&sec), "forte : le rendu n'attend pas le nuage");
    demarrer(true);
    son_ecrire(&grain, R_GRAIN_MIX, 100);
    note(&grain, b, n / 2, n);
    VERIFIER(memcmp(a, b, (size_t)n * 4 * BLOC) != 0, "forte : GRAIN ne change rien");
    demarrer(true);
    note(&grain, a, n / 2, n);
    VERIFIER(!memcmp(a, b, (size_t)n * 4 * BLOC), "deux fois la même note : pas les mêmes octets");
}

static void essai_nuage(void)
{
    banc_titre("le nuage garde le niveau et la hauteur d'un son ; INTERVAL en ajoute une ; WIDTH l'ouvre");
    demarrer(true);
    nuage_reglages_t r = regles(100);
    const int n = S_BLOCS(1);
    nuage_regler(&r);
    nuage_vider();
    sinus(a, 2 * n, 440, 8000);
    double e = db(efficace(a + n * 2 * BLOC, n) / (8000 / sqrt(2))), h = db(raie(a + n * 2 * BLOC, n, 440) / 8000);
    if (voir)
        printf("  un sinus : %+.2f dB, à sa hauteur %+.2f dB\n", e, h);
    VERIFIER(fabs(e) < 1 && fabs(h) < 1, "un sinus sort à %+.2f dB, %+.2f à sa hauteur", e, h);
    VERIFIER(a[2 * BLOC * n] == a[2 * BLOC * n + 1], "WIDTH à 0 : au milieu");
    r.intervalle = INTERVALLE_AIGU;
    nuage_regler(&r);
    nuage_vider();
    sinus(a, 2 * n, 440, 8000);
    h = db(raie(a + n * 2 * BLOC, n, 880) / 8000);
    VERIFIER(h > -14, "l'octave au-dessus : %.1f dB", h);
    r.intervalle = 0;
    r.largeur = 100;
    nuage_regler(&r);
    nuage_vider();
    sinus(a, 2 * n, 440, 8000);
    double cote = 0, tout = 0;
    for (int i = n * BLOC; i < 2 * n * BLOC; i++)
    {
        cote += fabs((double)a[2 * i] - a[2 * i + 1]);
        tout += fabs((double)a[2 * i]) + fabs((double)a[2 * i + 1]);
    }
    VERIFIER(cote > 0.08 * tout, "WIDTH à 100 : %.2f", cote / tout);

    // Vidé (avant chaque note d'un rendu), il repart de la même graine.
    r.dispersion = 110;
    nuage_regler(&r);
    for (int k = 0; k < 2; k++)
    {
        nuage_vider();
        phase = 0;
        sinus(k ? b : a, n, 440, 8000);
    }
    VERIFIER(!memcmp(a, b, (size_t)n * 4 * BLOC), "vidé deux fois : pas les mêmes octets");
}

static void essai_gel(void)
{
    banc_titre("FREEZE : le nuage tient une note après qu'elle est lâchée ; lâché, il s'éteint");
    son_t s = orgue();
    son_ecrire(&s, R_GRAIN_ON, 1);
    son_ecrire(&s, R_GRAIN_SIZE, 100);
    son_ecrire(&s, R_GRAIN_DENSITY, 100);
    son_ecrire(&s, R_GRAIN_MIX, 100);
    son_t libre = s;
    son_ecrire(&s, R_GRAIN_FREEZE, 1);
    const int n = S_BLOCS(1);
    demarrer(true);
    note(&s, a, n, 8 * n);
    nuage_etat_t etat = nuage_etat();
    VERIFIER(etat.gele && !etat.attend, "gelé");
    demarrer(true);
    note(&libre, b, n, 8 * n);
    double tenue = efficace(a + n * BLOC, n / 2), apres = efficace(a + 6 * n * 2 * BLOC, n),
           sans = efficace(b + 6 * n * 2 * BLOC, n);
    double f = 440 * exp2((57 - 69) / 12.0) * HZ / 32768, ra = raie(a + 6 * n * 2 * BLOC, n, f),
           rt = raie(a + n * BLOC, n / 2, f);
    if (voir)
        printf("  tenue %.0f, cinq secondes après %.0f, sans FREEZE %.1f ; la note %.0f puis %.0f\n", tenue, apres, sans, rt, ra);
    VERIFIER(tenue > 300 && fabs(db(apres / tenue)) < 3, "5 s après la note lâchée : %.1f dB", db(apres / tenue));
    VERIFIER(fabs(db(ra / rt)) < 4, "sa hauteur : %.1f dB", db(ra / rt));
    VERIFIER(sans < tenue / 300, "sans FREEZE, il en reste %.1f", sans);

    // Dégelé : il se tait, sans claquer.
    demarrer(true);
    nuage_reglages_t r = regles(100);
    nuage_regler(&r);
    nuage_vider();
    sinus(a, n, 200, 8000);
    r.gel = 1;
    nuage_regler(&r);
    sinus(a, n, 200, 0);
    VERIFIER(nuage_etat().gele && efficace(a + n * BLOC, n / 2) > 4000, "gelé : %.0f", efficace(a + n * BLOC, n / 2));
    r.gel = 0;
    nuage_regler(&r);
    sinus(a, 2 * n, 200, 0);
    // Le son repart à rebours : un angle, deux fois sa pente au plus (614 ici). Un clic : des milliers.
    VERIFIER(cassure(a, 2 * n) < 650, "dégelé, une cassure de %d", cassure(a, 2 * n));
    VERIFIER(crete(a + n * 2 * BLOC, n) == 0, "dégelé, il reste %d", crete(a + n * 2 * BLOC, n));

    banc_titre("FREEZE attend un son : jamais du silence");
    nuage_vider();
    r.gel = 1;
    nuage_regler(&r);
    sinus(a, 3 * n, 200, 0);
    VERIFIER(nuage_etat().attend && !nuage_etat().gele && !crete(a, 3 * n), "rien n'a sonné : il attend");
    sinus(a, n / 4, 200, 8000);
    VERIFIER(nuage_etat().attend, "un quart de seconde ne suffit pas tant que ça sonne");
    sinus(a, n / 2, 200, 8000);
    VERIFIER(nuage_etat().gele, "une demi-seconde, si");
    r.dispersion = 127;
    nuage_regler(&r);
    sinus(a, 3 * n, 200, 0);
    double bas = 1e9;
    for (int k = 0; k < 20; k++)
        bas = fmin(bas, efficace(a + (n + k * n / 20) * 2 * BLOC, n / 20));
    VERIFIER(bas > 800, "dispersé, il passe sur le silence d'avant : %.0f au plus bas", bas);
    // Un son court : ce qu'il a donné.
    r.dispersion = 0;
    r.gel = 0;
    nuage_regler(&r);
    nuage_vider();
    r.gel = 1;
    nuage_regler(&r);
    for (int k = 0; k < 40; k++)
        sinus(a, S_BLOCS(0.005), 300, 9000 * exp(-k * 0.005 / 0.05));
    sinus(a, 2 * n, 300, 0);
    VERIFIER(nuage_etat().gele && efficace(a + n * 2 * BLOC, n) > 600, "un son de 50 ms : %.0f", efficace(a + n * 2 * BLOC, n));
}

static void essai_clics(void)
{
    banc_titre("allumer, éteindre, MIX, tout régler sous un son : rien ne claque");
    demarrer(true);
    const int n = S_BLOCS(0.25);
    nuage_reglages_t r = regles(100);
    nuage_regler(&r);
    nuage_vider();
    r.marche = 0;
    nuage_regler(&r);
    sinus(a, n, 200, 8000);
    int sain = 0;
    for (int k = 0; k < 12; k++)
    {
        r.marche = k % 3 != 2;
        r.melange = (uint8_t)(k % 2 ? 100 : 30);
        r.taille = (uint8_t)(40 + 7 * k);
        r.densite = (uint8_t)(127 - 8 * k);
        r.gel = k == 4 || k == 7;
        r.retour = (uint8_t)(k * 5);
        nuage_regler(&r);
        sinus(a + 2 * BLOC, n, 200, 8000);
        int c = cassure(a + 2 * BLOC, n);
        sain = c > sain ? c : sain;
    }
    if (voir)
        printf("  la plus grande cassure : %d (un sinus nu : 12)\n", sain);
    VERIFIER(sain < 120, "une cassure de %d", sain);
}

static void essai_retour(void)
{
    banc_titre("FEEDBACK nourrit le nuage, reste borné, et s'éteint ; nuage_memoire dit quand");
    demarrer(true);
    const int n = S_BLOCS(1);
    double restes[2];
    for (int k = 0; k < 2; k++)
    {
        nuage_reglages_t r = regles(100);
        r.retour = (uint8_t)(100 * k);
        nuage_regler(&r);
        nuage_vider();
        sinus(a, n, 300, 8000);
        sinus(a, n, 300, 0);
        restes[k] = efficace(a + S_BLOCS(0.35) * 2 * BLOC, S_BLOCS(0.2));
    }
    VERIFIER(restes[1] > 4 * restes[0] + 50, "0,35 s après le son : %.0f sans retour, %.0f avec", restes[0], restes[1]);
    static const uint8_t CAS[6][5] =    // SIZE, DENSITY, SPRAY, INTERVAL, FEEDBACK
    {
        { 64, 64, 20, 0, 0 }, { 64, 64, 20, 0, 100 }, { 127, 127, 0, 0, 80 }, { 40, 127, 127, 1, 80 }, { 100, 100, 60, 5, 60 },
        { 10, 127, 0, 2, 100 },
    };
    for (int k = 0; k < 6; k++)
    {
        nuage_reglages_t r = { 1, CAS[k][0], CAS[k][1], CAS[k][2], CAS[k][3], 60, 0, CAS[k][4], 100 };
        nuage_regler(&r);
        nuage_vider();
        for (int t = 0; t < 4; t++)
            sinus(a, n, 300, 16000);
        VERIFIER(crete(a, n) <= 32767, "cas %d : %d", k, crete(a, n));
        double plein = efficace(a, n);
        const int m = (int)(nuage_memoire(&r) / BLOC) + 1;
        sinus(a, m, 300, 0);
        sinus(a, n / 4, 300, 0);
        double reste = db(efficace(a, n / 4) / plein);
        if (voir)
            printf("  cas %d : plein %.0f, %.1f dB après %.2f s\n", k, plein, reste, m * BLOC / HZ);
        VERIFIER(reste < -40, "cas %d : %.1f dB après %.2f s", k, reste, m * BLOC / HZ);
    }
}

// ---------------------------------------------------------------------------
// Le micro

static void donner_sinus(double *ph, double hz, double force, int nb)
{
    int16_t x[2048];
    for (int i = 0; i < nb; i++, *ph += hz / HZ)
        x[i] = (int16_t)lrint(700 + force * sin(2 * M_PI * *ph));
    nuage_micro_donner(x, (uint32_t)nb);
}

static void essai_micro(void)
{
    banc_titre("le micro dans le nuage : sa hauteur, son niveau ; fermé, il n'entre plus");
    demarrer(true);
    VERIFIER(prise_freq() == 32728, "une machine forte donne du 32 kHz : %u", (unsigned)prise_freq());
    nuage_reglages_t r = regles(100);
    nuage_regler(&r);
    nuage_vider();
    nuage_micro(true, true);
    double ph = 0;
    const int n = S_BLOCS(1);
    int faits = 0;
    // Une image : 546 trames du micro, autant du son ; elles n'arrivent pas toutes à l'heure.
    memset(a, 0, sizeof(a));
    for (int image = 0; faits < 3 * n; image++)
    {
        int combien = image % 7 == 3 ? 0 : image % 7 == 4 ? 1092 : 546;
        donner_sinus(&ph, 1000, 8000, combien);
        for (int k = 0; k < 17 && faits < 3 * n; k++, faits++)
            nuage_bloc(a + faits * 2 * BLOC);
    }
    const int16_t *fin = a + 2 * n * 2 * BLOC;
    double h = db(raie(fin, n, 1000) / 8000), image_ = db(raie(fin, n, HZ / 2 - 1000) / 8000), e = efficace(fin, n) * sqrt(2);
    if (voir)
        printf("  1 kHz au micro : %+.2f dB, son image %.1f dB, en tout %.0f, une cassure de %d\n", h, image_, e, cassure(fin, n));
    VERIFIER(fabs(h) < 1.5 && fabs(db(e / 8000)) < 1.5, "1 kHz : %+.2f dB, en tout %+.2f", h, db(e / 8000));
    VERIFIER(image_ < -50, "son image à 15 kHz : %.1f dB", image_);
    VERIFIER(cassure(a, 3 * n) < 1200, "une cassure de %d (un sinus nu : 295)", cassure(a, 3 * n));
    nuage_micro(false, false);
    memset(a, 0, sizeof(a));
    for (int k = 0; k < 2 * n; k++)
    {
        donner_sinus(&ph, 1000, 8000, 34);
        nuage_bloc(a + k * 2 * BLOC);
    }
    VERIFIER(crete(a + n * 2 * BLOC, n) == 0, "fermé, il reste %d", crete(a + n * 2 * BLOC, n));

    banc_titre("au haut-parleur, un accrochage ne monte pas : MIX et la crête sous leur plafond");
    // La sortie revient dans le micro, quatre fois plus forte.
    for (int casque = 0; casque < 2; casque++)
    {
        r = regles(100);
        r.retour = 100;
        nuage_regler(&r);
        nuage_vider();
        nuage_micro(true, casque);
        ph = 0;
        donner_sinus(&ph, 500, 3000, 800);
        memset(a, 0, sizeof(a));
        for (int k = 0; k < 4 * n; k++)
        {
            int16_t *x = a + k * 2 * BLOC, m[BLOC / 2];
            nuage_bloc(x);
            for (int i = 0; i < BLOC / 2; i++)
                m[i] = (int16_t)borner(4 * x[4 * i] + (int)(3000 * sin(2 * M_PI * 500 * (k * BLOC / 2 + i) / (HZ / 2))), -32768, 32767);
            nuage_micro_donner(m, BLOC / 2);
        }
        int c = crete(a, 4 * n);
        if (voir)
            printf("  la boucle fermée, %s casque : une crête de %d, MIX %d\n", casque ? "avec" : "sans", c, nuage_etat().melange);
        VERIFIER(nuage_etat().melange == (casque ? 100 : NUAGE_PLAFOND), "MIX %d", nuage_etat().melange);
        VERIFIER(casque ? c > 2 * NUAGE_CRETE_MAX : c <= NUAGE_CRETE_MAX && c > 500, "%s casque : une crête de %d",
                 casque ? "avec" : "sans", c);
    }
    nuage_micro(false, false);

    banc_titre("le micro n'entre pas dans un rendu : nuage_vider vide sa file");
    r = regles(100);
    nuage_regler(&r);
    nuage_micro(true, true);
    donner_sinus(&ph, 1000, 8000, 1000);
    nuage_micro(false, false);
    nuage_vider();
    memset(a, 0, sizeof(a));
    for (int k = 0; k < n; k++)
        nuage_bloc(a + k * 2 * BLOC);
    VERIFIER(crete(a, n) == 0, "il en sort %d", crete(a, n));
}

// ---------------------------------------------------------------------------
// N'importe quoi : bornes, et la même chose deux fois

static void essai_hasard(void)
{
    banc_titre("des réglages au hasard, en jouant : ni débordement, ni son qui s'emballe, deux fois les mêmes octets");
    for (int fois = 0; fois < 2; fois++)
    {
        int16_t *x = fois ? b : a;
        demarrer(true);
        nuage_vider();
        uint32_t h = 12345;
        phase = 0;
        for (int k = 0; k < 600; k++)
        {
            int t[14];
            for (int i = 0; i < 14; i++)
            {
                h = h * 1664525u + 1013904223u;
                t[i] = (int)(h >> 8 & 0xFFFF);
            }
            nuage_reglages_t r = { t[0] % 8 != 0, (uint8_t)(t[1] % 128), (uint8_t)(t[2] % 128), (uint8_t)(t[3] % 128),
                                   (uint8_t)(t[4] % 6), (uint8_t)(t[5] % 101), t[6] % 3 == 0, (uint8_t)(t[7] % 101),
                                   (uint8_t)(t[8] % 101) };
            nuage_regler(&r);
            nuage_micro(t[9] & 1, t[10] & 1);
            donner_sinus(&(double){ 0 }, 700, 20000, t[11] % 900);
            sinus(x + k * 16 * 2 * BLOC, 16, 100 + t[12] % 3000, t[13] % 32000);
        }
        nuage_micro(false, false);
    }
    VERIFIER(!memcmp(a, b, 600 * 16 * 4 * BLOC), "deux fois : pas les mêmes octets");
}

// ---------------------------------------------------------------------------
// Le rendu en sample contre le direct

static int16_t *capture;
static uint32_t captures;
static void garder(int zone, uint32_t bloc, const int16_t *son_)
{
    if (zone == 0 && bloc < LONG_BLOCS)
    {
        memcpy(capture + bloc * 2 * BLOC, son_, 4 * BLOC);
        captures = bloc + 1;
    }
}

static void rendre(const son_t *s)
{
    demarrer(true);
    rendu_oublier();
    son_charger(s, "essai");
    captures = 0;
    rendu_espion = garder;
    VERIFIER(rendu_commencer(s), "refusé");
    for (int k = 0; k < 6000 && rendu()->etat == RENDU_EN_COURS; k++)
    {
        rendu_avancer();
        faux_temps(16715);
    }
    VERIFIER(rendu()->etat == RENDU_FINI, "pas fini");
    rendu_espion = NULL;
}

static double correlation(const int16_t *x, const int16_t *y, int trames, double *niveau)
{
    double xy = 0, xx = 0, yy = 0;
    for (int i = 0; i < 2 * trames; i++)
    {
        xy += (double)x[i] * y[i];
        xx += (double)x[i] * x[i];
        yy += (double)y[i] * y[i];
    }
    *niveau = db(sqrt(yy / (xx + 1e-9)));
    return xy / sqrt(xx * yy + 1e-9);
}

static int garde_(int tete)
{
    return tete - 512 * BLOC;
}

static void essai_rendu(void)
{
    static const int16_t CAS[][8] =     // SIZE, DENSITY, SPRAY, INTERVAL, WIDTH, FREEZE, FEEDBACK, MIX
    {
        { 64, 64, 20, 0, 60, 0, 0, 50 },
        { 105, 90, 90, 1, 100, 0, 50, 80 },
        { 110, 100, 60, 0, 60, 1, 0, 100 },
    };
    capture = b;
    for (int k = 0; k < 3; k++)
    {
        banc_titre(k == 2 ? "gelé : le rendu, deux fois à l'octet, relu contre le direct, et la boucle tient"
                          : "le rendu, deux fois à l'octet, relu contre le direct");
        son_t s = orgue();
        son_ecrire(&s, R_GRAIN_ON, 1);
        for (int i = 0; i < 8; i++)
            son_ecrire(&s, R_GRAIN_SIZE + i, CAS[k][i]);
        son_ecrire(&s, R_EXPORT_RATE, 1);
        son_ecrire(&s, R_EXPORT_STEREO, 1);
        son_ecrire(&s, R_EXPORT_ZONES, 0);
        son_ecrire(&s, R_EXPORT_LOOP, 0);
        rendre(&s);
        const sample_t *q = rendu_sample();
        if (!q)
            continue;
        uint32_t octets = sample_octets(q);
        int16_t *premier = malloc(octets);
        memcpy(premier, q->zones[0].ech, octets);
        rendre(&s);
        q = rendu_sample();
        VERIFIER(q && sample_octets(q) == octets && !memcmp(premier, q->zones[0].ech, octets), "deux rendus diffèrent");
        free(premier);
        if (!q)
            continue;
        const sample_zone_t *z = &q->zones[0];
        const int racine = z->racine, tete = (int)z->tete, boucle = (int)z->boucle, joues = (tete + 3 * boucle) / BLOC;
        VERIFIER(boucle > 0 && joues < LONG_BLOCS, "une boucle de %d", boucle);

        // Le sample, joué par le synthé de TakoTakt DS (à la DS), contre ce que
        // le Lab a calculé : la tête, moins son dernier fondu.
        int16_t *lu = calloc((size_t)joues, 4 * BLOC);
        patch_t p = *rendu_patch();
        const double perdu = db(rendu_gain() / 4096.0);
        synthe_init();
        synthe_solo(true);
        synthe_patch(0, &p);
        synthe_sample(0, q);
        synthe_note_on(0, racine, son_lire(&s, R_PLAY_VELOCITY));
        for (int i = 0; i < joues; i++)
            synthe_bloc(lu + i * 2 * BLOC);
        double niveau = 0, c = 0;
        if (voir)
            printf("  la crête du Lab %d, du sample %d, relu %d ; le volume %d au lieu de %d\n", crete(b, garde_(tete) / BLOC),
                   crete(z->ech, tete / BLOC), crete(lu, garde_(tete) / BLOC), p.p[P_VOLUME], son_lire(&s, P_VOLUME));
        const int garde = garde_(tete), de = 2048;
        // TakoTakt DS repasse le son par le passe-haut de sa sortie (5 Hz) : le
        // Lab l'y passe ici une fois de plus.
        int16_t *haut = malloc((size_t)garde * 4);
        for (int v = 0; v < 2; v++)
        {
            double y = 0, x1 = 0;
            for (int i = 0; i < garde; i++)
            {
                y += b[2 * i + v] - x1 - y / 1024;
                x1 = b[2 * i + v];
                haut[2 * i + v] = (int16_t)lrint(y);
            }
        }
        for (int d = -2; d <= 2; d++)
        {
            double n1, r1 = correlation(haut + 2 * de, lu + 2 * (de + d), garde - de, &n1);
            if (r1 > c)
                c = r1, niveau = n1;
        }
        if (voir)
        {
            printf("  tête %d, boucle %d, par huitièmes :", tete, boucle);
            for (int h = 0; h < 8; h++)
            {
                double nh, ch = correlation(haut + 2 * (garde / 8 * h), lu + 2 * (garde / 8 * h), garde / 8, &nh);
                printf(" %.3f %+.1f", ch, nh);
            }
            printf("\n");
        }
        double tour2 = efficace(lu + (tete + boucle) / BLOC * 2 * BLOC, boucle / BLOC), t = efficace(lu + tete / 2 / BLOC * 2 * BLOC, tete / 2 / BLOC);

        // Et le direct : la même note, jouée au clavier.
        demarrer(true);
        son_charger(&s, "essai");
        labo_muet(true);
        labo_muet(false);
        labo_note_on(racine, son_lire(&s, R_PLAY_VELOCITY));
        for (int i = 0; i < garde / BLOC; i++)
            labo_bloc(a + i * 2 * BLOC);
        labo_silence();
        double nd, cd = correlation(a, b, garde / BLOC * BLOC, &nd);
        if (voir)
            printf("  cas %d : relu %.5f, %+.2f dB ; direct %.5f, %+.2f dB ; la boucle à %+.2f dB de la tête ; %d s calculées\n", k,
                   c, niveau, cd, nd, db(tour2 / t), (int)(captures * BLOC / HZ));
        // Un son trop fort pour le volume du patch y perd ce que dit rendu_gain.
        VERIFIER(c > 0.999 && fabs(niveau - perdu) < 0.3, "relu contre le Lab : %.5f, %+.2f dB (%+.2f au bout du volume)", c, niveau, perdu);
        VERIFIER(cd > 0.999 && fabs(nd) < 0.3, "le direct contre le rendu : %.5f, %+.2f dB", cd, nd);
        VERIFIER(fabs(db(tour2 / t)) < 3, "la boucle : %+.2f dB de la tête", db(tour2 / t));
        free(lu);
        free(haut);
    }
    rendu_oublier();
}

// ---------------------------------------------------------------------------

static void cout(void)
{
    demarrer(true);
    static const uint8_t CAS[4][4] = { { 64, 64, 20, 0 }, { 100, 100, 60, 0 }, { 127, 127, 127, 1 }, { 127, 127, 0, 0 } };
    for (int k = 0; k < 4; k++)
    {
        nuage_reglages_t r = { 1, CAS[k][0], CAS[k][1], CAS[k][2], CAS[k][3], 60, 0, 50, 50 };
        nuage_regler(&r);
        nuage_vider();
        sinus(a, S_BLOCS(2), 300, 8000);
        struct timespec t0, t1;
        clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t0);
        const int n = S_BLOCS(8);
        sinus(a, n, 300, 8000);
        clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t1);
        double s = (double)(t1.tv_sec - t0.tv_sec) + (double)(t1.tv_nsec - t0.tv_nsec) * 1e-9;
        printf("SIZE %d, DENSITY %d, SPRAY %d : %.2f %% du temps\n", CAS[k][0], CAS[k][1], CAS[k][2], 100 * s / (n * BLOC / HZ));
    }
}

int main(int argc, char **argv)
{
    voir = argc > 1 && !strcmp(argv[1], "voir");
    if (argc > 1 && !strcmp(argv[1], "cout"))
    {
        cout();
        return 0;
    }
    essai_ds();
    essai_nuage();
    essai_gel();
    essai_clics();
    essai_retour();
    essai_micro();
    essai_hasard();
    essai_rendu();
    return banc_bilan("nuage");
}
