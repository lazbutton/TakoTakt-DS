// TakoTakt Lab, essais : les coups d'un KIT (../source/modele/cuire_kit.c,
// ../source/moteur/jeu_kit.c ; fiche T12).
//
//   make kit && ./kit
//
// Six coups accordés, de synthèse : une zone par coup, telle quelle, à partir de C1 ;
// un son d'avant garde ses touches ; TUNE au spectre de ce qui sort du Lab, LEVEL aux
// échantillons ; CHOKE voix par voix ; les coupes, l'historique, X tenu ; enregistré,
// rouvert, récrit à l'octet. Comme la DS, puis comme l'iPhone.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/cuire_kit.h"
#include "modele/historique.h"
#include "modele/type.h"
#include "prise_essai.h"

static bool forte;

#define NB_COUPS 6
static const double PLACES[NB_COUPS] = { 10, 400, 800, 1200, 1600, 2000 };     // en ms
static const double FORCES[NB_COUPS] = { 24000, 8000, 16000, 6000, 20000, 9000 };
static const double HERTZ[NB_COUPS] = { 440, 523, 392, 660, 330, 587 };
#define DUREE_MS 2400

static uint32_t ms(double t) { return (uint32_t)(t * prise_freq() / 1000.0); }

// Six notes frappées, qui s'éteignent en 80 ms.
static void garder(void)
{
    const uint32_t nb = ms(DUREE_MS);
    int16_t *pcm = calloc(nb, sizeof(int16_t));
    for (int k = 0; k < NB_COUPS; k++)
        for (uint32_t i = ms(PLACES[k]), i0 = i; i < nb && i < i0 + ms(360); i++)
        {
            const double t = (double)(i - i0) / prise_freq();
            pcm[i] = (int16_t)lrint(FORCES[k] * exp(-t / 0.08) * sin(2 * M_PI * HERTZ[k] * t));
        }
    const prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(pcm);
}

static void demarrer(void)
{
    banc_demarrer();
    faux_carte_vider();
    labo_puissance(forte);
    carte_init();
    garder();
}

static void kit(void)
{
    demarrer();
    type_changer(TYPE_KIT);
}

static double crete_de(const sample_zone_t *z)
{
    double m = 0;
    for (uint32_t i = 0; i < z->tete; i++)
        m = fmax(m, abs(z->ech[i]));
    return m;
}

static double efficace(const int16_t *x, uint32_t n)
{
    double s = 0;
    for (uint32_t i = 0; i < n; i++)
        s += (double)x[i] * x[i];
    return sqrt(s / n);
}

// ---------------------------------------------------------------------------

static void essai_zones(void)
{
    banc_titre("six coups : une zone chacun, telle quelle, à partir de C1");
    kit();
    const sample_t *s = prise_cuite();
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    VERIFIER(s && s->nb_zones == NB_COUPS && kit_nb() == NB_COUPS, "%d zones, %d coups", s ? s->nb_zones : 0, kit_nb());
    for (int k = 0; k < kit_nb(); k++)
    {
        const sample_zone_t *z = &s->zones[k];
        const uint32_t *b = kit_bords();
        VERIFIER(z->racine == 36 + k && kit_note(k) == 36 + k && z->derniere == (k == NB_COUPS - 1 ? 127 : 36 + k) && !z->boucle
                 && !z->centiemes, "la zone %d : racine %d, jusqu'à %d", k, z->racine, z->derniere);
        VERIFIER(z->tete == b[k + 1] - b[k] && !memcmp(z->ech, g + b[k], z->tete * 2), "le coup %d n'est pas la prise", k);
        VERIFIER(k == 0 || fabs(b[k] * 1000.0 / prise_freq() - PLACES[k]) <= 3, "le coup %d à %.1f ms", k, b[k] * 1000.0 / prise_freq());
    }

    banc_titre("à l'envers : chacun sur sa touche, à rebours");
    son_regler(R_REC_REVERSE, 1);
    s = prise_cuite();
    bool envers = s->nb_zones == NB_COUPS;
    for (int k = 0; k < s->nb_zones; k++)
        for (uint32_t i = 0; envers && i < s->zones[k].tete; i++)
            envers = s->zones[k].ech[i] == g[kit_bords()[k + 1] - 1 - i];
    VERIFIER(envers, "à l'envers");

    banc_titre("un son d'avant les types, coupé par SLICES : ses touches, à partir de ROOT");
    demarrer();
    son_regler(R_REC_ROOT, 48);
    son_regler(R_SLICE_MODE, SLICE_HITS);
    s = prise_cuite();
    VERIFIER(son_valeur(R_TYPE) == TYPE_KIT && !type_choisi(son()) && s->nb_zones == NB_COUPS && s->zones[0].racine == 48
             && kit_note(2) == 50 && prise_tranche_note(2) == 50, "le premier coup sur %d", s->zones[0].racine);
}

// La hauteur de ce qui sort du Lab, en hertz : le sommet du spectre autour de celle
// qu'on attend, d'un pas de deux centièmes de demi-ton.
static double hauteur(int note, double attendue)
{
    enum { N = 8192 };
    static double x[N];
    int16_t bloc[BLOC * 2];
    labo_silence();
    for (int i = 0; i < 40; i++)
        labo_bloc(bloc);
    labo_note_on(note, 127);
    for (int i = 0; i < N; i += BLOC)
    {
        labo_bloc(bloc);
        for (int k = 0; k < BLOC; k++)
            x[i + k] = (bloc[2 * k] + bloc[2 * k + 1]) * (0.5 - 0.5 * cos(2 * M_PI * (i + k) / N));
    }
    labo_silence();
    const double fs = (double)HORLOGE_BUS / TOPS_PAR_TRAME;
    double mieux = 0, ou = 0;
    for (int c = -100; c <= 100; c++)
    {
        const double f = attendue * pow(2, c / 1200.0), w = 2 * M_PI * f / fs;
        double re = 0, im = 0;
        for (int i = 0; i < N; i++)
        {
            re += x[i] * cos(w * i);
            im += x[i] * sin(w * i);
        }
        if (re * re + im * im > mieux)
        {
            mieux = re * re + im * im;
            ou = f;
        }
    }
    return ou;
}

static void essai_accord(void)
{
    banc_titre("TUNE : un coup accordé sonne à 5 centièmes, les autres ne bougent pas");
    kit();
    son_regler(R_KIT_HIT, 2);
    const double a_plat = hauteur(38, HERTZ[2]);
    for (int t = -24; t <= 24; t += 9)      // −24, −15, −6, +3, +12, +21
    {
        son_regler(R_KIT_TUNE, t);
        const double f = hauteur(38, HERTZ[2] * pow(2, t / 12.0)), ecart = 1200 * log2(f / a_plat) - 100 * t;
        VERIFIER(fabs(ecart) <= 5, "%+d demi-tons : %.1f Hz, à %.1f centièmes", t, f, ecart);
    }
    son_regler(R_KIT_TUNE, 3);
    VERIFIER(fabs(1200 * log2(hauteur(37, HERTZ[1]) / HERTZ[1])) <= 5 && prise_cuite()->zones[1].racine == 37, "son voisin a bougé");
    VERIFIER(prise_cuite()->zones[2].derniere == 38 && kit_note(2) == 38, "sa touche a bougé");
}

static void essai_niveau(void)
{
    banc_titre("LEVEL : à 0,2 dB, sans toucher aux autres coups ni à la prise");
    kit();
    uint32_t nb;
    son_regler(R_KIT_HIT, 3);
    for (int d = -12; d <= 12; d++)
    {
        son_regler(R_KIT_LEVEL, d);
        const int16_t *g = prise_gardee(&nb);
        const sample_t *s = prise_cuite();
        const uint32_t *b = kit_bords();
        const double lu = 20 * log10(efficace(s->zones[3].ech, s->zones[3].tete) / efficace(g + b[3], b[4] - b[3]));
        VERIFIER(fabs(lu - d) <= 0.2, "%+d dB : %+.2f", d, lu);
        VERIFIER(!memcmp(s->zones[2].ech, g + b[2], s->zones[2].tete * 2), "%+d dB : le coup d'à côté a changé", d);
    }

    banc_titre("LEVEL : le coup le plus fort monté de 12 dB n'écrête pas, l'écart y est");
    son_regler(R_KIT_LEVEL, 0);
    son_regler(R_KIT_HIT, 0);
    son_regler(R_KIT_LEVEL, 12);
    const int16_t *g = prise_gardee(&nb);
    const sample_t *s = prise_cuite();
    const uint32_t *b = kit_bords();
    double db[NB_COUPS];
    for (int k = 0; k < NB_COUPS; k++)
        db[k] = 20 * log10(efficace(s->zones[k].ech, s->zones[k].tete) / efficace(g + b[k], b[k + 1] - b[k]));
    for (int k = 1; k < NB_COUPS; k++)
        VERIFIER(fabs(db[0] - db[k] - 12) <= 0.2, "le coup %d : %.2f dB d'écart", k, db[0] - db[k]);
    VERIFIER(crete_de(&s->zones[0]) > 32000, "la crête : %.0f", crete_de(&s->zones[0]));
    son_regler(R_KIT_LEVEL, 0);
    s = prise_cuite();
    VERIFIER(!memcmp(s->zones[4].ech, g + b[4], s->zones[4].tete * 2), "à 0 dB, la prise même");
}

static bool sonne(int coup)
{
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && S.voix[i].zone == coup + 1)
            return true;
    return false;
}

static void bloc(int n)
{
    int16_t s[BLOC * 2];
    while (n--)
        labo_bloc(s);
}

static void grouper(int coup, int groupe)
{
    son_regler(R_KIT_HIT, coup);
    son_regler(R_KIT_CHOKE, groupe);
}

static void essai_groupe(void)
{
    banc_titre("CHOKE : deux coups d'un même groupe ne sonnent jamais ensemble");
    kit();
    son_regler(P_AR, 100);                  // une longue relâche : elle ne les sauve pas
    grouper(0, 1);
    grouper(1, 1);
    grouper(2, 2);
    grouper(4, 2);
    static const int GROUPE[NB_COUPS] = { 1, 1, 2, 0, 2, 0 };
    uint32_t alea = 5;
    int ensemble = 0;
    for (int essai = 0; essai < 400; essai++)
    {
        alea = alea * 1664525u + 1013904223u;
        const int k = (int)(alea >> 16) % NB_COUPS;
        labo_note_on(36 + k, 100);
        bloc(1);
        VERIFIER(sonne(k), "le coup %d ne sonne pas", k);
        for (int i = 0; i < NB_COUPS; i++)
            for (int j = 0; j < i; j++)
            {
                VERIFIER(!GROUPE[i] || GROUPE[i] != GROUPE[j] || !sonne(i) || !sonne(j), "%d et %d ensemble", i, j);
                ensemble += sonne(i) && sonne(j);
            }
        if (alea >> 30 == 0)
            labo_note_off(36 + k);
        bloc((int)(alea >> 8) % 20);
    }
    VERIFIER(ensemble > 100, "sans groupe commun, ils se recouvrent (%d)", ensemble);
    // Le même coup rejoué ne s'éteint pas lui-même.
    labo_silence();
    labo_note_on(36, 100);
    bloc(4);
    labo_note_on(36, 100);
    bloc(2);
    VERIFIER(sonne(0), "rejoué, il se tait");
    labo_silence();
}

static void essai_coupes(void)
{
    banc_titre("les coupes : aux attaques, en parts égales, à la main, et retour");
    kit();
    uint32_t auto_[TRANCHES_MAX + 1], main_[TRANCHES_MAX + 1];
    memcpy(auto_, kit_bords(), sizeof(auto_));
    int de, a;
    son_regler(R_KIT_HIT, 2);
    kit_centiemes(2, &de, &a);
    VERIFIER(abs(de - 80) <= 1 && abs(a - 120) <= 1, "le coup 3 : %d à %d", de, a);
    // Son début : la coupe y va, CUTS passe à Hand, les autres restent.
    son_regler(R_KIT_START, 90);
    VERIFIER(son_valeur(R_KIT_CUTS) == KIT_HAND && kit_nb() == NB_COUPS && kit_bords()[2] == 90u * prise_freq() / 100, "à la main : %u",
             (unsigned)kit_bords()[2]);
    VERIFIER(kit_bords()[1] == auto_[1] && kit_bords()[3] == auto_[3], "les autres coupes ont bougé");
    // Sa fin, tirée trop loin : elle s'arrête à la suivante.
    son_regler(R_KIT_END, 700);
    VERIFIER(kit_bords()[3] + prise_freq() / 100 == kit_bords()[4], "la fin passe la coupe suivante");
    memcpy(main_, kit_bords(), sizeof(main_));
    son_regler(R_KIT_CUTS, KIT_HITS);
    VERIFIER(!memcmp(kit_bords(), auto_, (NB_COUPS + 1) * sizeof(auto_[0])), "Hits : les attaques");
    son_regler(R_KIT_CUTS, KIT_HAND);
    VERIFIER(!memcmp(kit_bords(), main_, (NB_COUPS + 1) * sizeof(auto_[0])), "Hand : celles de la main, gardées");
    // En parts égales : COUNT, et leurs bords ne se tirent pas.
    son_regler(R_KIT_CUTS, KIT_EQUAL);
    const int parts = son_valeur(R_SLICE_COUNT);
    VERIFIER(kit_nb() == parts && prise_cuite()->nb_zones == parts, "%d parts pour %d", kit_nb(), parts);
    for (int k = 0; k < kit_nb(); k++)
        VERIFIER(abs((int)prise_cuite()->zones[k].tete - (int)(ms(DUREE_MS) / (uint32_t)parts)) <= (int)prise_freq() / 100, "la part %d", k);
    const uint32_t bord = kit_bords()[2];
    son_regler(R_KIT_START, 100);
    VERIFIER(!kit_bord_libre(2) && kit_bord_libre(0) && kit_bords()[2] == bord && son_valeur(R_KIT_CUTS) == KIT_EQUAL, "un bord égal a bougé");
    // Le dernier coup choisi, puis moins de coups : HIT redescend, avec ses cases.
    son_regler(R_KIT_HIT, parts - 1);
    son_regler(R_KIT_TUNE, 7);
    son_regler(R_KIT_CUTS, KIT_HITS);
    VERIFIER(son_valeur(R_KIT_HIT) == NB_COUPS - 1 && son_valeur(R_KIT_TUNE) == 0, "HIT %d, TUNE %d", son_valeur(R_KIT_HIT), son_valeur(R_KIT_TUNE));
    // Les bouts : START et END de REC, sans passer le coup d'à côté.
    son_regler(R_KIT_HIT, 0);
    son_regler(R_KIT_START, 2);
    VERIFIER(son_valeur(R_REC_START) == 2 && kit_bords()[0] == 2u * prise_freq() / 100, "START de REC : %d", son_valeur(R_REC_START));
    kit_centiemes(0, &de, &a);
    son_regler(R_KIT_END, a);
    son_regler(R_KIT_START, a - 1);
    VERIFIER(kit_bords()[1] >= kit_bords()[0] + prise_freq() / 100, "le début passe la première coupe");
    son_regler(R_KIT_HIT, kit_nb() - 1);
    son_regler(R_KIT_END, 230);
    VERIFIER(son_valeur(R_REC_END) == 230 && kit_bords()[kit_nb()] == 230u * prise_freq() / 100, "END de REC : %d", son_valeur(R_REC_END));

    banc_titre("un son d'avant, retouché dans SLICE : ses coupes jouent ; Hits les défait");
    demarrer();
    son_regler(R_SLICE_MODE, SLICE_HITS);
    prise_coupe_poser(2, ms(900));
    VERIFIER(kit_bords()[2] == ms(900) && son_valeur(R_KIT_CUTS) == KIT_HITS && !type_choisi(son()), "la coupe de SLICE ne joue pas");
    son_regler(R_KIT_CUTS, KIT_HAND);
    VERIFIER(kit_bords()[2] == ms(900), "Hand : la même");
    son_regler(R_KIT_CUTS, KIT_HITS);
    VERIFIER(abs((int)kit_bords()[2] - (int)ms(800)) <= (int)ms(3), "Hits : l'attaque");
}

static void essai_cases(void)
{
    banc_titre("HIT échange TUNE, LEVEL et CHOKE ; l'historique et X les suivent");
    kit();
    const int depart = historique_changements();
    son_regler(R_KIT_TUNE, 5);
    son_regler(R_KIT_HIT, 3);
    VERIFIER(son_valeur(R_KIT_TUNE) == 0, "le coup 4 a l'accord du coup 1");
    son_regler(R_KIT_TUNE, -4);
    son_regler(R_KIT_LEVEL, 6);
    son_regler(R_KIT_HIT, 0);
    VERIFIER(son_valeur(R_KIT_TUNE) == 5 && son_valeur(R_KIT_LEVEL) == 0, "le coup 1 : %d", son_valeur(R_KIT_TUNE));
    VERIFIER(prise_cuite()->zones[0].racine == 31 && prise_cuite()->zones[3].racine == 43, "les racines %d, %d", prise_cuite()->zones[0].racine,
             prise_cuite()->zones[3].racine);
    VERIFIER(historique_changements() == depart + 5, "%d gestes", historique_changements() - depart);
    // Ligne après ligne, chaque accord se défait.
    historique_revenir(1);                  // avant HIT 1
    VERIFIER(son_valeur(R_KIT_HIT) == 3 && son_valeur(R_KIT_LEVEL) == 6, "avant HIT");
    historique_revenir(2);                  // avant LEVEL
    VERIFIER(son_valeur(R_KIT_LEVEL) == 0 && type_detail()->coups[3].niveau == 0 && prise_cuite()->zones[3].racine == 43, "avant LEVEL");
    historique_revenir(3);                  // avant TUNE
    VERIFIER(type_detail()->coups[3].accord == 0 && prise_cuite()->zones[3].racine == 39, "avant TUNE du coup 4");
    historique_revenir(5);                  // avant TUNE du coup 1
    VERIFIER(son_valeur(R_KIT_HIT) == 0 && prise_cuite()->zones[0].racine == 36, "avant tout : %d", prise_cuite()->zones[0].racine);
    // X tenu : on entend le départ (une NOTE), puis le kit revient tel quel.
    son_regler(R_KIT_HIT, 2);
    son_regler(R_KIT_TUNE, 9);
    historique_ecouter_depart(true);
    VERIFIER(prise_cuite()->nb_zones == 1, "sous X : %d zones", prise_cuite()->nb_zones);
    historique_ecouter_depart(false);
    VERIFIER(prise_cuite()->nb_zones == NB_COUPS && prise_cuite()->zones[2].racine == 29 && son_valeur(R_KIT_TUNE) == 9, "au lâcher");
    // HIT changé sous X : au lâcher, les cases sont celles du nouveau coup.
    historique_ecouter_depart(true);
    son_regler(R_KIT_HIT, 5);
    historique_ecouter_depart(false);
    VERIFIER(son_valeur(R_KIT_HIT) == 5 && son_valeur(R_KIT_TUNE) == 0 && prise_cuite()->zones[5].racine == 41 && prise_cuite()->zones[2].racine == 29,
             "HIT sous X : TUNE %d", son_valeur(R_KIT_TUNE));
    // Un autre type, et retour : tout y est.
    type_changer(TYPE_NOTE);
    VERIFIER(prise_cuite()->nb_zones == 1, "NOTE");
    type_changer(TYPE_KIT);
    VERIFIER(prise_cuite()->zones[2].racine == 29, "de retour, l'accord du coup 3");
}

static uint8_t *contenu(const char *fichier, size_t *n)
{
    char ch[160];
    snprintf(ch, sizeof(ch), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", fichier);
    FILE *f = fopen(ch, "rb");
    uint8_t *buf = calloc(1, 1u << 20);
    *n = f ? fread(buf, 1, 1u << 20, f) : 0;
    if (f)
        fclose(f);
    return buf;
}

static void essai_fichier(void)
{
    banc_titre("enregistré, rouvert : le même sample, à l'octet, et le même fichier");
    kit();
    grouper(1, 1);
    son_regler(R_KIT_TUNE, 3);
    grouper(4, 2);
    son_regler(R_KIT_LEVEL, 12);
    son_regler(R_KIT_HIT, 0);
    son_regler(R_KIT_LEVEL, -5);
    son_regler(R_KIT_END, 30);
    char fichier[FICHIER_MAX];
    son_nommer("Kit");
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    son_marquer(false);
    size_t n, m;
    uint8_t *avant = contenu(fichier, &n);
    const sample_t cuit = *prise_cuite();
    int16_t *ech[TRANCHES_MAX];
    for (int k = 0; k < cuit.nb_zones; k++)
        ech[k] = memcpy(malloc(cuit.zones[k].tete * 2), cuit.zones[k].ech, cuit.zones[k].tete * 2);
    garder();                               // une autre prise entre-temps
    VERIFIER(type_detail_vide(type_detail()), "une prise neuve garde l'accord des coups");
    son_t r;
    VERIFIER(carte_charger(fichier, &r), "pas rouvert");
    son_charger(&r, "Kit loaded");
    const sample_t *s = prise_cuite();
    VERIFIER(s && s->nb_zones == cuit.nb_zones && !son_modifie(), "%d zones, EDITED %d", s ? s->nb_zones : 0, son_modifie());
    for (int k = 0; s && k < cuit.nb_zones && k < s->nb_zones; k++)
    {
        const sample_zone_t *a = &s->zones[k], *b = &cuit.zones[k];
        VERIFIER(a->racine == b->racine && a->derniere == b->derniere && a->tete == b->tete && !memcmp(a->ech, ech[k], a->tete * 2),
                 "le coup %d n'est plus le même", k);
        free(ech[k]);
    }
    VERIFIER(kit_groupe(son(), 1) == 1 && kit_groupe(son(), 4) == 2 && !kit_groupe(son(), 0), "les groupes");
    VERIFIER(carte_enregistrer_dans(son(), fichier), "pas récrit");
    uint8_t *apres = contenu(fichier, &m);
    VERIFIER(n && n == m && !memcmp(avant, apres, n), "récrit : pas à l'octet (%u, %u)", (unsigned)n, (unsigned)m);

    // Enregistré sur un autre coup que le premier : rouvert, chaque coup a encore le sien.
    son_regler(R_KIT_HIT, 4);
    VERIFIER(carte_enregistrer_dans(son(), fichier) && carte_charger(fichier, &r), "le coup 5 choisi");
    son_charger(&r, "Kit loaded");
    const int h = son_valeur(R_KIT_HIT);
    VERIFIER(son_valeur(R_KIT_LEVEL) == type_detail()->coups[h].niveau && type_detail()->coups[0].niveau == -5 && type_detail()->coups[4].niveau == 12
             && !son_modifie(), "HIT %d, LEVEL %d", h, son_valeur(R_KIT_LEVEL));
    son_regler(P_COUPURE, 60);
    historique_revenir(1);
    VERIFIER(type_detail()->coups[0].niveau == -5 && type_detail()->coups[4].niveau == 12, "défaire autre chose change un coup");
    free(avant);
    free(apres);
    faux_carte_vider();
}

int main(void)
{
    for (int f = 0; f < 2; f++)
    {
        forte = f;
        printf("%s\n", forte ? "comme l'iPhone" : "comme la DS");
        essai_zones();
        essai_accord();
        essai_niveau();
        essai_groupe();
        essai_coupes();
        essai_cases();
        essai_fichier();
    }
    return banc_bilan("kit");
}
