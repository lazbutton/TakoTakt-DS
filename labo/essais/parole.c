// TakoTakt Lab, essais : TALK (PLAN-TYPES.md, fiche T18), sans écran : ses syllabes, la
// phrase remise sur sa note, ce que chaque note en dit.
//
// Une phrase de synthèse, cinq voyelles à cinq formants : la phrase cuite se juge à sa
// hauteur (FLATTEN), à la place du formant (FORMANT), au niveau de ses consonnes (BREATH) ;
// ce qui sort du Lab, à la voyelle qu'on y entend, à sa hauteur et à sa durée. Comme
// l'iPhone, puis comme la DS ; enregistrée, rouverte des deux côtés.
//
//   ./parole cout       ce que coûte une phrase sur le Mac
//   ./parole ecouter    des phrases en WAV dans captures/

#include <math.h>
#include <stdlib.h>
#include <time.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/historique.h"
#include "modele/parole.h"
#include "modele/phrase.h"
#include "moteur/jeu.h"
#include "talk_essai.h"

static const talk_voix_t VOIX = { .note = 52, .ton = 3, .consonne = 1, .souffle = 12 };

static void demarrer(bool forte, const talk_voix_t *v)
{
    banc_demarrer();
    labo_puissance(forte);
    carte_init();
    talk_essai_prise(v);
    labo_silence();
    jeu_talk_quitter();         // rien de l'essai d'avant : la première note dit la première syllabe
}

// ---------------------------------------------------------------------------
// Les mesures

// La hauteur de x (n trames à « freq ») près de « vers », en demi-tons : le retard de
// plusieurs périodes (« fois » au plus : une seule pour une voix qui glisse) où le son se
// ressemble le plus. −1 : il ne s'y ressemble pas.
static double hauteur_en(const double *x, int n, double freq, double vers, int fois)
{
    const double p0 = freq / (440.0 * pow(2, (vers - 69) / 12));
    fois = (int)fmax(1, fmin(fois, n / 2 / p0));
    double mieux = -1, ou = 0;
    // À grands pas d'une période seule d'abord, puis « fois » périodes, plus fin.
    for (int passe = 0; passe < 2; passe++)
    {
        const int m = passe ? fois : 1;
        const double de = passe ? ou * m - m * 0.6 : p0 * 0.7, a = passe ? ou * m + m * 0.6 : p0 * 1.4;
        const int bas = (int)fmax(2, floor(de)), haut = (int)ceil(a);
        double r[4096], best = -1;
        int la = bas;
        for (int l = bas - 1; l <= haut + 1 && l - bas + 1 < 4096; l++)
        {
            double s = 0, ea = 1, eb = 1;
            for (int i = 0; i + l < n; i++)
            {
                s += x[i] * x[i + l];
                ea += x[i] * x[i];
                eb += x[i + l] * x[i + l];
            }
            r[l - bas + 1] = s / sqrt(ea * eb);
            if (l >= bas && l <= haut && r[l - bas + 1] > best)
            {
                best = r[l - bas + 1];
                la = l;
            }
        }
        const double g = r[la - bas], c = r[la - bas + 1], h = r[la - bas + 2], creux = g - 2 * c + h;
        ou = (la + (creux < 0 ? 0.5 * (g - h) / creux : 0)) / m;
        mieux = best;
    }
    return mieux < 0.6 ? -1 : 69 + 12 * log2(freq / ou / 440.0);
}
static double hauteur_de(const double *x, int n, double freq, double vers) { return hauteur_en(x, n, freq, vers, 6); }

// La force de x autour de « hz » (une bande de 300 Hz), par Goertzel tous les 25 Hz.
static double bande(const double *x, int n, double freq, double hz)
{
    double s = 0;
    for (double f = hz - 150; f <= hz + 150; f += 25)
    {
        double re = 0, im = 0;
        for (int i = 0; i < n; i++)
        {
            const double w = 0.5 - 0.5 * cos(2 * M_PI * i / n);
            re += w * x[i] * cos(2 * M_PI * f * i / freq);
            im += w * x[i] * sin(2 * M_PI * f * i / freq);
        }
        s += re * re + im * im;
    }
    return s;
}

// La voyelle qu'on entend, ses formants déplacés d'autant (1 : à leur place) ; −1 : rien.
static int voyelle(const double *x, int n, double freq, double fois)
{
    int k = -1;
    double mieux = 0;
    for (int q = 0; q < TALK_SYLLABES; q++)
    {
        const double v = bande(x, n, freq, TALK_FORMANTS[q] * fois);
        if (v > mieux)
        {
            mieux = v;
            k = q;
        }
    }
    return k;
}

static double efficace(const double *x, int n)
{
    double s = 0;
    for (int i = 0; i < n; i++)
        s += x[i] * x[i];
    return sqrt(s / (n ? n : 1));
}

// La phrase cuite, en flottant.
static double PHRASE[1 << 18];
static int phrase_cuite(void)
{
    const sample_t *s = prise_cuite();
    const int n = s ? (int)(s->zones[0].tete + s->zones[0].boucle) : 0;
    for (int i = 0; i < n; i++)
        PHRASE[i] = s->zones[0].ech[i];
    return n;
}

static uint32_t empreinte(void)
{
    const sample_t *s = prise_cuite();
    uint32_t h = 2166136261u;
    for (uint32_t i = 0; s && i < s->zones[0].tete + s->zones[0].boucle; i++)
        h = (h ^ (uint16_t)s->zones[0].ech[i]) * 16777619u;
    return s ? (h ^ s->nb_zones) * 16777619u ^ s->zones[0].racine : 0;
}

// Ce qui sort du Lab : « ms » millisecondes de plus, en mono.
#define FREQ_SORTIE ((double)HORLOGE_BUS / TOPS_PAR_TRAME)
static double SORTIE[1 << 19];
static int nb_sortie;
static void ecouter(int ms_)
{
    for (int b = 0; b < ms_ && nb_sortie + BLOC <= (int)(sizeof(SORTIE) / sizeof(SORTIE[0])); b++)
    {
        int16_t s[2 * BLOC];
        labo_bloc(s);
        for (int i = 0; i < BLOC; i++)
            SORTIE[nb_sortie++] = (s[2 * i] + s[2 * i + 1]) / 2.0;
    }
}
static const double *a_ms(int ms_) { return SORTIE + ms_ * BLOC; }
static double note_sortie(int note) { return note + 12 * log2(FREQ_SORTIE / FREQ_ECH); }    // le Lab entier sonne 2 centièmes sous le diapason

// ---------------------------------------------------------------------------

static void essai_syllabes(bool forte)
{
    banc_titre(forte ? "les syllabes, sur l'iPhone" : "les syllabes, sur la DS");
    demarrer(forte, &VOIX);
    const parole_t *p = parole_lire();
    VERIFIER(p->nb == TALK_SYLLABES, "Auto : %d syllabes", p->nb);
    for (int k = 0; k < p->nb && k < TALK_SYLLABES; k++)
    {
        const double ecart = 1000 * ((double)p->s[k].debut / prise_freq() - TALK_DEBUTS[k] * TALK_SECONDES);
        VERIFIER(fabs(ecart) < 25, "la syllabe %d à %.1f ms de sa place", k + 1, ecart);
        VERIFIER(p->s[k].fin == (k + 1 < p->nb ? p->s[k + 1].debut : p->fin), "elle finit où commence la suivante");
    }
    VERIFIER((p->trames != 0) == forte && (parole_jouee() != NULL) == forte, "la phrase cuite : %u trames", (unsigned)p->trames);

    son_regler(R_TALK_CUTS, PAROLE_EQUAL);
    p = parole_lire();
    VERIFIER(p->nb == TALK_SYLLABES, "Equal : %d parts", p->nb);
    for (int k = 1; k + 1 < p->nb; k++)
        VERIFIER(abs((int)(p->s[k].fin - p->s[k].debut) - (int)(p->s[0].fin - p->s[0].debut)) <= 2, "la part %d n'est pas égale", k + 1);

    // Hand part de ce qu'on entend, puis se pose à la main ; l'historique la défait.
    son_regler(R_TALK_CUTS, PAROLE_HAND);
    uint8_t v[PAROLE_MAX];
    VERIFIER(parole_places(v) == TALK_SYLLABES && abs(v[1] - (int)lround(TALK_DEBUTS[1] * 127)) <= 2, "Hand : %d coupes, la deuxième à %d",
             parole_places(v), v[1]);
    const uint8_t deux[2] = { 10, 60 };
    parole_poser(deux, 2);
    p = parole_lire();
    VERIFIER(p->nb == 2 && parole_places(v) == 2 && v[0] == 10 && v[1] == 60 && p->s[1].place == 60, "posées : %d, à %d et %d", p->nb, v[0], v[1]);
    // START avancé d'une demi-seconde : elles restent où elles étaient dans la prise.
    const uint32_t la = p->s[1].debut;
    son_regler(R_REC_START, 10);
    p = parole_lire();
    VERIFIER(p->nb == 2 && abs((int)(p->s[1].debut - la)) <= (int)prise_freq() / 90, "START les a déplacées de %d trames", (int)(p->s[1].debut - la));
    son_regler(R_REC_START, 100);
    VERIFIER(parole_lire()->nb == 1, "celle d'avant START s'en va");
    historique_revenir(1);
    VERIFIER(parole_lire()->nb == 2, "l'historique la rend : %d", parole_lire()->nb);

    // À l'envers, la dernière se dit la première.
    demarrer(forte, &VOIX);
    son_regler(R_REC_REVERSE, 1);
    p = parole_lire();
    VERIFIER(p->nb == TALK_SYLLABES && p->s[0].debut > p->s[1].debut && p->s[0].place < p->s[1].place, "à l'envers");

    // Du silence, puis une phrase d'un seul mot : jamais zéro syllabe.
    demarrer(forte, &(talk_voix_t){ .note = 52, .ton = 0, .consonne = 0, .souffle = 0 });
    son_regler(R_REC_END, 10);
    son_regler(R_REC_START, 5);
    VERIFIER(parole_lire()->nb >= 1 && prise_cuite() && sample_valide(prise_cuite()), "50 ms : %d", parole_lire()->nb);
}

// La hauteur de la phrase cuite au milieu de chaque voyelle, contre ce qu'on attend.
static double pire_ecart(double plat, double *ecart_max_au_centre)
{
    const parole_t *p = parole_lire();
    const int n = phrase_cuite(), large = (int)(prise_freq() * (plat == 100 ? 0.08 : 0.03));
    double pire = 0, loin = 0;
    int mesurees = 0;
    // (Une voix qui glisse ne se mesure que sur les voyelles graves : les harmoniques serrées
    // des deux dernières ne se ressemblent plus d'une période à l'autre.)
    for (int k = 0; k < (plat == 100 ? p->nb : 3); k++)
        for (int q = 0; q < 3; q++)
        {
            // De 80 à 240 ms après le début de la syllabe.
            const int de = (int)p->s[k].de + (int)(prise_freq() * (0.07 + 0.05 * q));
            // (L'oreille peut entendre une syllabe de trop dans une fin soufflée : rien n'y chante.)
            if (de + large > n || p->origine[(int)((de + large / 2.0) * PAROLE_POINTS / n)] == PAROLE_SANS_VOIX)
                continue;
            mesurees++;
            const double u = (p->debut + de + large / 2.0) / (TALK_SECONDES * prise_freq());
            // (La note du synthé, comme la prise : 2 centièmes sous le diapason.)
            const double h = hauteur_en(PHRASE + de, large, 32768.0 * prise_freq() / 32728, p->note, plat == 100 ? 6 : 1);
            VERIFIER(h > 0, "FLATTEN %.0f : pas de voix à la syllabe %d", plat, k + 1);
            const double centre = p->note, voulu = centre + (1 - plat / 100) * talk_ton(&VOIX, u);
            pire = fmax(pire, fabs(h - voulu));
            loin = fmax(loin, fabs(h - centre));
        }
    VERIFIER(mesurees >= (plat == 100 ? 12 : 7), "FLATTEN %.0f : %d mesures seulement", plat, mesurees);
    *ecart_max_au_centre = 100 * loin;
    return 100 * pire;
}

// L'intonation mesurée, contre celle qu'on a chantée : des voix graves et aiguës, nettes ou
// soufflées ; jamais une octave à côté.
static void essai_intonation(void)
{
    banc_titre("l'intonation : de 98 à 523 Hz, nette et soufflée");
    static const double NOTES[] = { 43, 48, 52, 57, 60, 64, 69, 72 };
    for (int i = 0; i < 16; i++)
    {
        const talk_voix_t v = { .note = NOTES[i / 2], .ton = i % 4 == 3 ? 5 : 3, .consonne = 1, .souffle = i & 1 ? 120 : 12 };
        demarrer(true, &v);
        const parole_t *p = parole_lire();
        int mesurees = 0, loin = 0;
        double pire = 0;
        for (int k = 0; k < PAROLE_POINTS; k++)
        {
            if (p->origine[k] == PAROLE_SANS_VOIX)
                continue;
            const double trame = p->debut + (k + 0.5) * (p->fin - p->debut) / PAROLE_POINTS, u = trame / (TALK_SECONDES * prise_freq());
            // (Elle se compte depuis le milieu de la voix, à une note près celui qu'on a donné.)
            const double ecart = fabs(p->origine[k] / 100.0 - talk_ton(&v, u));
            mesurees++;
            loin += ecart > 1.6;
            pire = fmax(pire, ecart);
        }
        VERIFIER(mesurees > 60 && !loin && p->nb >= TALK_SYLLABES && p->nb <= TALK_SYLLABES + 1, "voix de %.0f, souffle %.0f : %d mesures, %d loin (%.1f demi-tons au pire), %d syllabes",
                 v.note, v.souffle, mesurees, loin, pire, p->nb);
        VERIFIER(abs(p->note - (int)v.note) <= 1 || abs(son_valeur(R_REC_ROOT) - (int)v.note) <= 7, "sa note : %d", p->note);
        double au_centre;
        pire = pire_ecart(100, &au_centre);
        VERIFIER(pire < 5, "voix de %.0f, à plat : à %.1f centièmes", v.note, pire);
    }
}

static void essai_phrase(void)
{
    banc_titre("la phrase cuite : FLATTEN");
    demarrer(true, &VOIX);
    double loin;
    uint32_t nb;
    prise_gardee(&nb);
    const sample_t *s = prise_cuite();
    VERIFIER(s && s->nb_zones == 1 && !s->zones[0].boucle && parole_lire()->trames == parole_lire()->fin - parole_lire()->debut,
             "une zone, aussi longue que la prise");
    VERIFIER(son_valeur(R_TALK_FLATTEN) == 100 && abs(parole_lire()->note - 52) <= 1 && s->zones[0].racine == parole_lire()->note
             && !s->zones[0].centiemes, "sa note : %d", parole_lire()->note);
    double e = pire_ecart(100, &loin);
    VERIFIER(e < 4, "FLATTEN 100 : à %.1f centièmes de sa note", e);
    printf("  FLATTEN 100 : %.1f centièmes au pire\n", e);
    const uint32_t a_plat = empreinte();
    son_regler(R_TALK_FLATTEN, 0);
    // (Le milieu de la voix n'est pas tout à fait celui de son intonation.)
    e = pire_ecart(0, &loin);
    VERIFIER(e < 80 && loin > 150, "FLATTEN 0 : à %.0f centièmes de l'intonation, qui va à %.0f", e, loin);
    const double tout = loin;
    son_regler(R_TALK_FLATTEN, 50);
    pire_ecart(50, &loin);
    VERIFIER(fabs(loin - tout / 2) < 40, "FLATTEN 50 : elle va à %.0f au lieu de %.0f", loin, tout / 2);
    son_regler(R_TALK_FLATTEN, 100);
    VERIFIER(empreinte() == a_plat, "les mêmes réglages ne redonnent pas les mêmes échantillons");
    parole_liberer();
    son_regler(R_TALK_FLATTEN, 99);
    son_regler(R_TALK_FLATTEN, 98);
    son_regler(R_TALK_FLATTEN, 100);
    VERIFIER(empreinte() == a_plat, "refaite de zéro, elle n'est pas la même");
    type_changer(TYPE_NOTE);
    banc_attendre(3);
    type_changer(TYPE_TALK);
    VERIFIER(empreinte() == a_plat, "changé de type et revenu, elle n'est pas la même");

    banc_titre("la phrase cuite : rien de demandé, la prise telle quelle");
    demarrer(true, &VOIX);
    // À la main, chaque coupe est déjà sur sa place : le temps ne bouge pas. La note de la
    // phrase au milieu même de la voix : la seule chose que FLATTEN 0 y change.
    uint8_t v[PAROLE_MAX];
    parole_poser(v, parole_places(v));
    son_regler(R_TALK_FLATTEN, 0);
    son_regler(R_TALK_BREATH, 100);
    const int n = phrase_cuite();
    const int16_t *prise = prise_gardee(&nb);
    double ea = 0, eb = 0;
    const int f = (int)prise_freq();
    double plus = 0;
    for (int i = 0; i < n; i++)
    {
        const double x = prise[parole_lire()->debut + (uint32_t)i];
        ea += x * x;
        eb += PHRASE[i] * PHRASE[i];
    }
    // (La voix va à une note entière : ses périodes se resserrent d'un rien, et s'ajoutent un peu moins bien.)
    VERIFIER(fabs(20 * log10(sqrt(eb / ea))) < 1.5, "le niveau a changé de %.2f dB", 20 * log10(sqrt(eb / ea)));
    // Les consonnes, à l'identique ou presque (leur début : la fin touche déjà la voyelle).
    for (int k = 0; k < TALK_SYLLABES; k++)
        for (int i = (int)((TALK_DEBUTS[k] * TALK_SECONDES + 0.002) * f); i < (int)((TALK_DEBUTS[k] * TALK_SECONDES + 0.013) * f); i++)
            plus = fmax(plus, fabs(prise[i] - PHRASE[i - (int)parole_lire()->debut]));
    VERIFIER(plus <= 2, "une consonne s'écarte de %.0f", plus);

    banc_titre("la phrase cuite : chaque syllabe commence sur sa place");
    demarrer(true, &VOIX);
    son_regler(R_TALK_BREATH, 100);
    const parole_t *p = parole_lire();
    phrase_cuite();
    prise = prise_gardee(&nb);
    for (int k = 0; k < p->nb; k++)
    {
        // Le début de la consonne, dans la prise et dans la phrase : le décalage où ils se
        // ressemblent le plus, à 6 ms près.
        const int l = f * 20 / 1000, jeu = f * 6 / 1000;
        double mieux = -1;
        int ou = 0;
        for (int d = -jeu; d <= jeu; d++)
        {
            double ab = 0, aa = 1, bb = 1;
            for (int i = 0; i < l; i++)
            {
                const int a = (int)p->s[k].debut + i, b = (int)p->s[k].de + i + d;
                const double x = a < (int)nb ? prise[a] : 0, y = b >= 0 && b < (int)p->trames ? PHRASE[b] : 0;
                ab += x * y;
                aa += x * x;
                bb += y * y;
            }
            if (ab / sqrt(aa * bb) > mieux)
            {
                mieux = ab / sqrt(aa * bb);
                ou = d;
            }
        }
        VERIFIER(p->s[k].de == (uint32_t)((uint64_t)p->trames * p->s[k].place / PAROLE_PLACES) && mieux > 0.95 && abs(ou) <= f / 2000,
                 "la syllabe %d est à %.1f ms de sa place (%.2f)", k + 1, 1000.0 * ou / f, mieux);
    }

    banc_titre("la phrase cuite : FORMANT, BREATH");
    demarrer(true, &VOIX);
    p = parole_lire();
    static const int FORMANTS[] = { 0, 7, 12, -7 };
    for (int i = 0; i < 4; i++)
    {
        son_regler(R_TALK_FORMANT, FORMANTS[i]);
        phrase_cuite();
        const double fois = pow(2, FORMANTS[i] / 12.0);
        for (int k = 0; k < 4; k++)
        {
            const double *x = PHRASE + p->s[k].de + (int)(0.08 * f);
            const int large = (int)(0.1 * f), entendue = voyelle(x, large, f, fois);
            VERIFIER(entendue == k, "FORMANT %d : la voyelle %d s'entend comme la %d", FORMANTS[i], k + 1, entendue + 1);
            const double h = hauteur_de(x, large, 32768.0 * f / 32728, p->note);
            VERIFIER(fabs(h - p->note) < 0.06, "FORMANT %d : la note bouge à %.2f", FORMANTS[i], h);
        }
        p = parole_lire();
    }
    son_regler(R_TALK_FORMANT, 0);
    double consonne[3], chante[3];
    static const int SOUFFLES[] = { 100, 25, 0 };
    for (int i = 0; i < 3; i++)
    {
        son_regler(R_TALK_BREATH, SOUFFLES[i]);
        phrase_cuite();
        p = parole_lire();
        // (La consonne de la troisième : après 45 ms, sa voyelle.)
        consonne[i] = efficace(PHRASE + p->s[2].de + (int)(0.004 * f), (int)(0.018 * f));
        chante[i] = efficace(PHRASE + p->s[2].de + (int)(0.09 * f), (int)(0.1 * f));
    }
    VERIFIER(fabs(20 * log10(consonne[1] / consonne[0]) + 6.02) < 0.6, "BREATH 25 : la consonne à %.1f dB", 20 * log10(consonne[1] / consonne[0]));
    VERIFIER(consonne[2] < consonne[0] * 0.02, "BREATH 0 : il en reste %.0f sur %.0f", consonne[2], consonne[0]);
    VERIFIER(fabs(20 * log10(chante[2] / chante[0])) < 1, "BREATH change la voix de %.1f dB", 20 * log10(chante[2] / chante[0]));

    banc_titre("ROOT loin de la voix : la phrase reste sur la voix ; parole_caler le ramène");
    son_regler(R_TALK_BREATH, 20);
    son_regler(R_REC_ROOT, 84);
    VERIFIER(abs(parole_lire()->note - 52) <= 1 && prise_cuite()->zones[0].racine == parole_lire()->note, "ROOT 84 : la phrase est en %d",
             parole_lire()->note);
    VERIFIER(parole_caler() && abs(son_valeur(R_REC_ROOT) - 52) <= 1 && parole_lire()->note == son_valeur(R_REC_ROOT) && !parole_caler(),
             "calé : ROOT %d", son_valeur(R_REC_ROOT));
    son_regler(R_REC_ROOT, 55);
    VERIFIER(parole_lire()->note == 55 && !parole_caler() && pire_ecart(100, &loin) < 5, "ROOT proche fait foi : %d", parole_lire()->note);

    banc_titre("une prise sans voix : elle reste ce qu'elle est");
    demarrer(true, &(talk_voix_t){ .note = 52, .ton = 0, .consonne = 0, .souffle = 3000 });
    son_regler(R_TALK_BREATH, 100);
    VERIFIER(prise_cuite() && sample_valide(prise_cuite()) && parole_lire()->nb >= 1, "du bruit");
}

// Une note jouée seule, le temps qu'elle se dise ; où elle commence dans SORTIE.
static int jouer(int note, int tenue_ms, int apres_ms)
{
    const int de = nb_sortie / BLOC;
    labo_note_on(note, 110);
    ecouter(tenue_ms);
    labo_note_off(note);
    ecouter(apres_ms);
    return de;
}

// Ce que dure la syllabe entendue depuis « de » : tant qu'elle passe le douzième du niveau de
// sa voyelle. Si bas, ce sont ses deux bords francs qu'on mesure, la consonne qui part et la
// note qui se tait, et non la pente de la voyelle, où 1 dB vaut 30 ms.
static double duree_ms(int de, int sur, int voyelle_ms)
{
    const double *x = a_ms(de);
    static double env[4096];
    for (int b = 0; b < sur; b++)
        env[b] = efficace(x + (b > 10 ? b - 10 : 0) * BLOC, 21 * BLOC);
    const double seuil = efficace(x + voyelle_ms * BLOC, 60 * BLOC) / 12;
    int debut = 0, fin = sur - 1;
    while (debut < sur && env[debut] < seuil)
        debut++;
    while (fin > 0 && env[fin] < seuil)
        fin--;
    return fin - debut;
}

static void essai_step(void)
{
    banc_titre("Step : cinq notes disent les cinq syllabes, puis reprennent");
    demarrer(true, &VOIX);
    son_regler(R_TALK_GLIDE, 0);
    VERIFIER(son_valeur(R_TALK_ADVANCE) == PAROLE_STEP, "Step au départ");
    const int racine = parole_lire()->note;
    static const int NOTES[7] = { 0, 4, -5, 7, 2, 12, -12 };
    nb_sortie = 0;
    for (int i = 0; i < 7; i++)
    {
        const int note = racine + NOTES[i], de = jouer(note, 700, 150);
        const double fois = pow(2, NOTES[i] / 12.0);
        const double *x = a_ms(de + 90);
        const int large = 90 * BLOC, entendue = voyelle(x, large, FREQ_SORTIE, fois);
        VERIFIER(entendue == i % 5, "la note %d dit la syllabe %d au lieu de %d", i + 1, entendue + 1, i % 5 + 1);
        VERIFIER(jeu_talk_dite() == i % 5 && jeu_talk_suivante() == (i + 1) % 5 && jeu_talk_note_de(i % 5) == note, "ce que la page en lit : %d",
                 jeu_talk_dite() + 1);
        const double h = hauteur_de(x, large, FREQ_SORTIE, note);
        VERIFIER(100 * fabs(h - note_sortie(note)) < 10, "la note %d sonne à %.1f centièmes", note, 100 * (h - note_sortie(note)));
        // Tenue plus longtemps que la syllabe : elle s'est tue, et n'a pas dit la suivante.
        VERIFIER(efficace(a_ms(de + 640), 60 * BLOC) < 0.02 * efficace(x, large), "la note tenue ne s'est pas tue");
    }

    banc_titre("Step : d'une octave à l'autre, une syllabe dure autant");
    double d[4];
    static const int OCTAVES[4] = { 0, 12, -12, 7 };
    for (int i = 0; i < 4; i++)
    {
        nb_sortie = 0;
        jeu_talk_choisir(1);
        jouer(racine + OCTAVES[i], 900, 100);
        d[i] = duree_ms(0, 900, 70);
        VERIFIER(fabs(d[i] / d[0] - 1) < 0.03, "à %+d demi-tons : %.0f ms au lieu de %.0f", OCTAVES[i], d[i], d[0]);
    }
    printf("  la syllabe 2 : %.0f ms, %.0f à l'octave, %.0f à l'octave du dessous\n", d[0], d[1], d[2]);
    // Et SPEED la change, elle : deux fois plus lente, deux fois plus vite, à rebours.
    son_regler(R_TALK_SPEED, 50);
    nb_sortie = 0;
    jeu_talk_choisir(1);
    jouer(racine, 1400, 100);
    double lente = duree_ms(0, 1400, 140);
    VERIFIER(fabs(lente / d[0] - 2) < 0.12, "SPEED 50 : %.2f fois plus longue", lente / d[0]);
    son_regler(R_TALK_SPEED, 200);
    nb_sortie = 0;
    jeu_talk_choisir(1);
    jouer(racine, 900, 100);
    VERIFIER(fabs(duree_ms(0, 900, 35) / d[0] - 0.5) < 0.08, "SPEED 200 : %.2f fois plus longue", duree_ms(0, 900, 35) / d[0]);
    son_regler(R_TALK_SPEED, -100);
    nb_sortie = 0;
    jeu_talk_choisir(1);
    jouer(racine, 900, 100);
    VERIFIER(voyelle(a_ms(200), 90 * BLOC, FREQ_SORTIE, 1) == 1 && efficace(a_ms(20), 60 * BLOC) < 0.8 * efficace(a_ms(260), 60 * BLOC)
             && efficace(a_ms(700), 100 * BLOC) < 60, "SPEED –100 : à rebours");
    son_regler(R_TALK_SPEED, 0);
    nb_sortie = 0;
    jeu_talk_choisir(3);
    jouer(racine, 1500, 50);
    VERIFIER(voyelle(a_ms(1300), 90 * BLOC, FREQ_SORTIE, 1) == 3, "SPEED 0 : la voyelle tient");
    son_regler(R_TALK_SPEED, 100);

    banc_titre("Step : un accord dit la même syllabe ; START reprend à la première");
    jeu_talk_choisir(2);
    ecouter(50);
    labo_note_on(racine, 100);
    ecouter(8);
    labo_note_on(racine + 4, 100);
    ecouter(8);
    labo_note_on(racine + 7, 100);
    ecouter(3);
    VERIFIER(jeu_talk_dite() == 2 && jeu_talk_suivante() == 3, "l'accord : la %d, puis la %d", jeu_talk_dite() + 1, jeu_talk_suivante() + 1);
    ecouter(60);
    labo_note_on(racine + 12, 100);
    VERIFIER(jeu_talk_dite() == 3, "une note plus tard : la %d", jeu_talk_dite() + 1);
    labo_relacher();
    ecouter(300);
    VERIFIER(!jeu_talk_sonne(), "tout relâché, une syllabe sonne encore");
    son_regler(R_PLAY_PHRASE, PHRASE_ARP);
    phrase_lancer();
    ecouter(5);
    VERIFIER(jeu_talk_dite() == 0, "START : la %d", jeu_talk_dite() + 1);
    phrase_arreter();
    ecouter(500);
    VERIFIER(!labo_voix(), "des voix restent : %d", labo_voix());

    banc_titre("Step en mono et en legato");
    son_regler(P_JEU, JEU_MONO);
    jeu_talk_choisir(0);
    labo_note_on(racine, 100);
    ecouter(120);
    labo_note_on(racine + 5, 100);
    ecouter(20);
    VERIFIER(jeu_talk_dite() == 1, "mono, une seconde note : la %d", jeu_talk_dite() + 1);
    ecouter(900);
    VERIFIER(!labo_voix(), "mono : la syllabe dite, la note d'avant ne reprend pas (%d voix)", labo_voix());
    labo_note_off(racine);
    labo_note_off(racine + 5);
    son_regler(P_JEU, JEU_LEGATO);
    jeu_talk_choisir(0);
    labo_note_on(racine, 100);
    ecouter(120);
    labo_note_on(racine + 5, 100);
    ecouter(20);
    VERIFIER(jeu_talk_dite() == 0 && jeu_talk_suivante() == 1, "legato : la même syllabe continue (%d)", jeu_talk_dite() + 1);
    labo_note_off(racine);
    labo_note_off(racine + 5);
    ecouter(400);
    VERIFIER(!labo_voix(), "legato : des voix restent");
}

static void essai_run_et_hold(void)
{
    banc_titre("Run : la phrase file d'une note à l'autre");
    demarrer(true, &VOIX);
    son_regler(R_TALK_GLIDE, 0);
    son_regler(R_TALK_ADVANCE, PAROLE_RUN);
    const parole_t *p = parole_lire();
    const int racine = p->note;
    const double ms_ = prise_freq() / 1000.0;
    nb_sortie = 0;
    labo_note_on(racine, 110);
    ecouter(600);
    // La deuxième note prend la phrase où elle en est.
    labo_note_off(racine);
    labo_note_on(racine + 5, 110);
    ecouter(1700);
    for (int k = 0; k < 4; k++)
    {
        const int la = (int)((p->s[k].de - p->s[0].de) / ms_) + 90;
        VERIFIER(voyelle(a_ms(la), 90 * BLOC, FREQ_SORTIE, la > 600 ? pow(2, 5 / 12.0) : 1) == k, "à %d ms, ce n'est pas la syllabe %d", la, k + 1);
    }
    labo_note_off(racine + 5);
    ecouter(300);
    // Moins d'une seconde sans note : elle attendait. Plus : du début.
    const int ici = jeu_talk_dite();
    VERIFIER(ici == 4, "elle s'est arrêtée à la %d", ici + 1);
    ecouter(1200);
    VERIFIER(jeu_talk_dite() == -1, "après une seconde, elle attend encore");
    nb_sortie = 0;
    jouer(racine, 300, 100);
    VERIFIER(voyelle(a_ms(100), 90 * BLOC, FREQ_SORTIE, 1) == 0, "elle ne reprend pas au début");

    banc_titre("Hold : la voyelle tient, à la note, sans changer de niveau ; la suivante l'emmène");
    demarrer(true, &VOIX);
    son_regler(R_TALK_GLIDE, 0);
    son_regler(R_TALK_ADVANCE, PAROLE_HOLD);
    p = parole_lire();
    nb_sortie = 0;
    labo_note_on(racine, 110);
    ecouter(3000);
    double bas = 1e9, haut = 0;
    for (int t = 400; t < 2900; t += 100)
    {
        const double e = efficace(a_ms(t), 100 * BLOC), h = hauteur_de(a_ms(t), 90 * BLOC, FREQ_SORTIE, racine);
        bas = fmin(bas, e);
        haut = fmax(haut, e);
        VERIFIER(voyelle(a_ms(t), 90 * BLOC, FREQ_SORTIE, 1) == 0, "à %d ms, une autre syllabe", t);
        VERIFIER(100 * fabs(h - note_sortie(racine)) < 10, "à %d ms, à %.1f centièmes", t, 100 * (h - note_sortie(racine)));
    }
    VERIFIER(20 * log10(haut / bas) < 4, "la voyelle va de %.0f à %.0f", bas, haut);
    // Une note de plus : les deux passent à la suivante, comme un chœur.
    nb_sortie = 0;
    labo_note_on(racine + 7, 110);
    VERIFIER(jeu_talk_dite() == 1 && jeu_talk_note_de(1) == racine + 7, "la note de plus dit la %d", jeu_talk_dite() + 1);
    ecouter(1500);
    VERIFIER(labo_voix() == 2, "%d voix", labo_voix());
    labo_note_off(racine + 7);
    ecouter(300);
    nb_sortie = 0;
    ecouter(300);
    VERIFIER(voyelle(a_ms(100), 90 * BLOC, FREQ_SORTIE, 1) == 1 && efficace(a_ms(100), 90 * BLOC) > 200, "celle qui restait n'a pas suivi");
    labo_note_off(racine);
    ecouter(400);
    VERIFIER(!labo_voix(), "Hold : une voix reste");
}

static void essai_glide(void)
{
    banc_titre("GLIDE : la glisse d'une note à l'autre, et le patch la reprend");
    demarrer(true, &VOIX);
    const int racine = parole_lire()->note;
    son_regler(P_GLISSE, 11);
    static const int GLISSES[3] = { 0, 60, 200 };
    double a_mi[3];
    for (int i = 0; i < 3; i++)
    {
        son_regler(R_TALK_GLIDE, GLISSES[i]);
        labo_silence();
        ecouter(50);
        jeu_talk_choisir(0);
        jouer(racine, 60, 300);
        // La hauteur de la voix elle-même : à la moitié du temps annoncé.
        labo_note_on(racine + 12, 110);
        ecouter(GLISSES[i] ? GLISSES[i] / 2 : 2);
        int32_t h = -1;
        for (int v = 0; v < VOIX_MAX; v++)
            if (S.voix[v].etat == VOIX_TENUE)
                h = S.voix[v].hauteur;
        a_mi[i] = (racine + 12) - h / 256.0;
        VERIFIER(i ? a_mi[i] > 0.1 && a_mi[i] < 1.2 : fabs(a_mi[i]) < 0.01, "GLIDE %d ms : à %.2f demi-tons au milieu", GLISSES[i], a_mi[i]);
        ecouter(GLISSES[i] / 2 + 5);
        VERIFIER(S.pistes[PISTE_LABO].patch.p[P_GLISSE] == parole_glisse(son()) || !GLISSES[i], "la glisse de TALK");
        ecouter(500);
        VERIFIER(S.pistes[PISTE_LABO].patch.p[P_GLISSE] == 11, "la glisse du patch n'est pas revenue : %d", S.pistes[PISTE_LABO].patch.p[P_GLISSE]);
        labo_note_off(racine + 12);
    }
    // Le type changé en pleine glisse : le patch est rendu en quittant la page.
    banc_ouvrir("synth_talk");
    labo_note_on(racine, 100);
    type_changer(TYPE_NOTE);
    banc_attendre(4);
    labo_note_off(racine);
    VERIFIER(S.pistes[PISTE_LABO].patch.p[P_GLISSE] == 11, "le type changé : %d", S.pistes[PISTE_LABO].patch.p[P_GLISSE]);
    VERIFIER(son_valeur(P_GLISSE) == 11, "le son n'a pas changé");
}

static void essai_ds(void)
{
    banc_titre("sur la DS : la prise comme une note, sans nuage");
    demarrer(false, &VOIX);
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    uint32_t nb;
    const int16_t *prise = prise_gardee(&nb);
    const sample_t *s = prise_cuite();
    const uint32_t l = parole_lire()->fin - parole_lire()->debut;
    VERIFIER(bloc[G_LECTURE] == LECTURE_TRAIT && s->nb_zones == 1 && s->zones[0].tete == l && !s->zones[0].boucle
             && !memcmp(s->zones[0].ech, prise + parole_lire()->debut, l * sizeof(int16_t)), "la prise d'un trait");
    VERIFIER(!prise_faite(NULL, NULL), "rien de fait ici");
    nb_sortie = 0;
    son_regler(R_REC_ROOT, 52);
    son_regler(R_TALK_GLIDE, 0);
    labo_note_on(52 + 12, 110);
    ecouter(1500);
    // Une octave plus haut, deux fois plus vite : la deuxième syllabe est là à mi-temps.
    const int la = (int)((TALK_DEBUTS[1] * TALK_SECONDES * 1000 - son_valeur(R_REC_START) * 10) / 2) + 45;
    VERIFIER(voyelle(a_ms(la), 60 * BLOC, FREQ_SORTIE, 2) == 1 && jeu_talk_dite() == -1, "elle ne se joue pas comme une note");
    // Une phrase pas encore écoutée attend que plus rien ne sonne.
    son_regler(R_REC_END, son_valeur(R_REC_END) - 5);
    labo_note_on(52, 110);
    ecouter(20);
    VERIFIER(labo_voix() && parole_lire()->nb == 0, "l'oreille passe pendant qu'une note sonne");
    labo_silence();
    VERIFIER(parole_lire()->nb == TALK_SYLLABES, "puis elle entend %d syllabes", parole_lire()->nb);
    // Comme une note : sa boucle aussi. Sur l'iPhone, la phrase ne connaît ni elle, ni les
    // tranches du sampler.
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    VERIFIER(prise_cuite()->zones[0].boucle, "LOOP n'y fait rien");
    demarrer(true, &VOIX);
    const uint32_t avant = empreinte();
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    s = prise_cuite();
    VERIFIER(s->nb_zones == 1 && !s->zones[0].boucle && empreinte() == avant, "les réglages du sampler s'en mêlent");
}

static void essai_carte(void)
{
    banc_titre("enregistrée par l'iPhone, rouverte ici, puis sur une DS");
    demarrer(true, &VOIX);
    faux_carte_vider();
    carte_init();
    parole_caler();
    son_regler(R_TALK_FORMANT, 2);
    uint8_t v[PAROLE_MAX];
    const int n = parole_places(v);
    v[1] += 3;
    parole_poser(v, n);
    // À l'image d'après, elle est gardée ; écrite avant (« SAVE » aussitôt), elle l'est aussi.
    uint32_t nb;
    int type;
    type_avancer();
    const int16_t *f = prise_faite(&nb, &type);
    VERIFIER(f && type == TYPE_TALK && nb == parole_lire()->trames && !memcmp(f, prise_cuite()->zones[0].ech, nb * sizeof(int16_t)),
             "la phrase n'est pas gardée avec le son");
    char fichier[FICHIER_MAX];
    son_regler(R_TALK_FORMANT, 3);
    const uint32_t avant = empreinte();
    const int note = parole_lire()->note;
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    f = prise_faite(&nb, &type);
    VERIFIER(f && !memcmp(f, prise_cuite()->zones[0].ech, nb * sizeof(int16_t)), "écrite avec la phrase d'avant");
    son_t r;
    VERIFIER(carte_charger(fichier, &r), "pas rouvert");
    son_charger(&r, "Take 7 loaded");
    ecouter(5);
    type_avancer();
    VERIFIER(empreinte() == avant && !son_modifie() && parole_places(v) == n, "rouverte : pas la même, ou « EDITED » (%d)", son_modifie());
    // Un réglage tiré : la phrase ne se garde qu'à la fin du geste.
    son_geste_debut();
    son_regler(R_TALK_FORMANT, 5);
    type_avancer();
    f = prise_faite(&nb, &type);
    VERIFIER(f && memcmp(f, prise_cuite()->zones[0].ech, nb * sizeof(int16_t)), "gardée en plein geste");
    son_geste_fin();
    type_avancer();
    f = prise_faite(&nb, &type);
    VERIFIER(f && !memcmp(f, prise_cuite()->zones[0].ech, nb * sizeof(int16_t)), "pas gardée une fois le geste fini");

    banc_demarrer();
    labo_puissance(false);
    carte_init();
    VERIFIER(carte_charger(fichier, &r), "la DS ne le rouvre pas");
    son_charger(&r, "Take 7 loaded");
    f = prise_faite(&nb, &type);
    const sample_t *s = prise_cuite();
    VERIFIER(f && type == TYPE_TALK && s && s->zones[0].ech == f && s->zones[0].racine == note && s->frequence == SAMPLE_FREQ_DEMI,
             "la DS ne joue pas la phrase à plat");
    ecouter(5);
    VERIFIER(!son_modifie(), "la rouvrir l'a changée");
    nb_sortie = 0;
    son_regler(R_TALK_GLIDE, 0);
    labo_note_on(note + 3, 110);
    ecouter(500);
    const double h = hauteur_de(a_ms(260), 90 * BLOC, FREQ_SORTIE, note + 3);
    VERIFIER(100 * fabs(h - note_sortie(note + 3)) < 10, "sur la DS, à %.1f centièmes", 100 * (h - note_sortie(note + 3)));
    labo_silence();
    // START retouché ici : la phrase faite là-bas ne vaut plus, la prise joue.
    son_regler(R_REC_START, son_valeur(R_REC_START) + 40);
    prise_gardee(&nb);
    VERIFIER(prise_cuite()->zones[0].ech != f, "elle joue encore la phrase d'avant");
    faux_carte_vider();
}

// X tenu : on entend la phrase du départ ; lâché, la sienne, sans la recalculer.
static void essai_depart(void)
{
    banc_titre("X tenu, la phrase du départ");
    demarrer(true, &VOIX);
    son_t s = *son();
    son_charger(&s, "Take 7 loaded");
    const uint32_t depart = empreinte();
    son_regler(R_TALK_FORMANT, 7);
    const uint32_t ici = empreinte();
    VERIFIER(ici != depart, "FORMANT ne change rien");
    historique_ecouter_depart(true);
    ecouter(20);
    VERIFIER(empreinte() == depart, "sous X, ce n'est pas le départ");
    historique_ecouter_depart(false);
    ecouter(20);
    VERIFIER(empreinte() == ici, "lâché, ce n'est plus le sien");
}

static double secondes(void) { return (double)clock() / CLOCKS_PER_SEC; }

static void cout(void)
{
    demarrer(true, &VOIX);
    double t = secondes();
    const int fois = 20;
    for (int i = 0; i < fois; i++)
    {
        son_regler(R_REC_START, i & 1);
        son_regler(R_TALK_FLATTEN, 50 + i);
    }
    printf("  mesurer et refaire 2,6 s : %.1f ms\n", 1000 * (secondes() - t) / fois);
    t = secondes();
    for (int i = 0; i < fois; i++)
        son_regler(R_TALK_FLATTEN, 20 + i);
    printf("  refaire : %.1f ms\n", 1000 * (secondes() - t) / fois);
    // La plus longue : 60 s, ces 2,6 s bout à bout.
    uint32_t nb;
    int16_t *pcm = talk_essai_pcm(&VOIX, &nb);
    const uint32_t tout = 60 * prise_freq();
    int16_t *longue = prise_neuve(tout);
    for (uint32_t i = 0; longue && i < tout; i++)
        longue[i] = pcm[i % nb];
    free(pcm);
    son_t s = *son();
    s.prise_trames = tout;
    son_ecrire(&s, R_REC_START, 0);
    son_ecrire(&s, R_REC_END, 6000);
    prise_posee(tout);
    t = secondes();
    son_charger(&s, "60 s");
    printf("  mesurer et refaire 60 s : %.0f ms\n", 1000 * (secondes() - t));
    t = secondes();
    son_regler(R_TALK_FLATTEN, 50);
    printf("  refaire : %.1f ms\n", 1000 * (secondes() - t));
}

static void ecrire_wav(const char *nom)
{
    FILE *f = fopen(nom, "wb");
    if (!f)
        return;
    const uint32_t octets = (uint32_t)nb_sortie * 2, hz = 32728;
    const uint32_t tete[11] = { 0x46464952, 36 + octets, 0x45564157, 0x20746d66, 16, 0x00010001, hz, hz * 2, 0x00100002, 0x61746164, octets };
    fwrite(tete, 4, 11, f);
    for (int i = 0; i < nb_sortie; i++)
    {
        const int16_t v = (int16_t)SORTIE[i];
        fwrite(&v, 2, 1, f);
    }
    fclose(f);
}

static void a_ecouter(void)
{
    static const char *const NOMS[3] = { "captures/talk-run.wav", "captures/talk-step.wav", "captures/talk-hold.wav" };
    for (int a = 0; a < 3; a++)
    {
        demarrer(true, &VOIX);
        son_regler(R_TALK_ADVANCE, a);
        nb_sortie = 0;
        static const int NOTES[8] = { 0, 3, 7, 5, 3, 12, 10, 7 };
        for (int i = 0; i < 8; i++)
            jouer(parole_lire()->note + NOTES[i], 380, 40);
        ecrire_wav(NOMS[a]);
    }
}

int main(int argc, char **argv)
{
    if (argc > 1 && !strcmp(argv[1], "cout"))
    {
        cout();
        return 0;
    }
    if (argc > 1 && !strcmp(argv[1], "ecouter"))
    {
        a_ecouter();
        return 0;
    }
    essai_syllabes(true);
    essai_syllabes(false);
    essai_intonation();
    essai_phrase();
    essai_step();
    essai_run_et_hold();
    essai_glide();
    essai_ds();
    essai_carte();
    essai_depart();
    return banc_bilan("parole");
}
