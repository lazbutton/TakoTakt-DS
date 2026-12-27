// TakoTakt Lab, essais : les tranches et les prises d'un son
// (../source/modele/prise_cuite.c, la recette 3 de son.c, la carte ; fiche E23).
//
//   make tranches && ./tranches
//
// Un break de synthèse coupé à ses coups, à 3 ms près ; les parts égales ; les coupes
// posées à la main, ce qui les garde et ce qui les défait. Plusieurs prises : la même
// prise cuite à l'octet près, qu'on la règle ou qu'elle dorme, quels que soient ses
// réglages ; par hauteur, en kit ; ajouter, choisir, ôter, les refus. Et le fichier :
// quatre prises enregistrées, rouvertes à l'octet, d'une machine à l'autre, abîmées.
//
// Tout passe comme la DS puis comme l'iPhone (AddressSanitizer y voit ce qui lirait
// une prise rendue).

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/historique.h"
#include "prise_essai.h"

static uint32_t alea = 777;
static int tirer(int de, int a)
{
    alea = alea * 1664525u + 1013904223u;
    return de + (int)((alea >> 8) % (uint32_t)(a - de + 1));
}

static bool forte;

static void demarrer(void)
{
    banc_demarrer();
    faux_carte_vider();
    labo_puissance(forte);
    carte_init();
}

static uint32_t ms(double t) { return (uint32_t)(t * prise_freq() / 1000.0); }

static void bloc(int n)
{
    int16_t s[BLOC * 2];
    while (n--)
        labo_bloc(s);
}

// ---------------------------------------------------------------------------
// Les sons

static const faux_fond_t FOND = { .souffle = 60, .zero = 0 };

// Huit coups d'une mesure à 125 à la noire, swingués, qui se recouvrent : grosse
// caisse, charley, caisse claire, charley…
static const double COUPS[8] = { 0, 252, 480, 731, 960, 1212, 1440, 1692 };
#define BREAK_MS 1920
static prise_t faire_break(void)
{
    const uint32_t nb = ms(BREAK_MS);
    double *x = calloc(nb, sizeof(double));
    faux_graine(3);
    for (int k = 0; k < 8; k++)
        faux_frappe(x, nb, ms(COUPS[k]), k % 2 ? 7000 : 17000, k % 2 ? 18 : 90, k % 4 == 0 ? 62 : k % 4 == 2 ? 190 : 0);
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_convertir(x, nb, &FOND, pcm);
    free(x);
    return (prise_t){ .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
}

static prise_t faire_voix(int note, int centiemes, int duree_ms)
{
    const uint32_t nb = ms(duree_ms);
    double *x = calloc(nb, sizeof(double));
    faux_voix_t v = { .note = note, .centiemes = centiemes, .fin = nb, .attaque = 0.02, .relache = 0.05, .force = 12000 };
    faux_voix(x, nb, &v);
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_convertir(x, nb, &FOND, pcm);
    free(x);
    return (prise_t){ .pcm = pcm, .nb = nb, .fin = nb, .note = note, .centiemes = centiemes };
}

static void garder(prise_t p)
{
    VERIFIER(essai_garder(&p), "pas gardée");
    free(p.pcm);
}

static int ajouter(prise_t p)
{
    int r = prises_ajouter(&p);
    free(p.pcm);
    return r;
}

// Le sample tel qu'il joue, recopié : ses zones et leurs échantillons.
typedef struct
{
    sample_t s;
    int16_t *ech[SAMPLE_ZONES_MAX];
} photo_t;

static uint32_t trames_de(const sample_zone_t *z) { return z->tete + z->boucle; }

static photo_t photo(void)
{
    photo_t p = { 0 };
    const sample_t *s = prise_cuite();
    VERIFIER(s && sample_valide(s), "pas de sample");
    if (!s)
        return p;
    p.s = *s;
    for (int z = 0; z < s->nb_zones; z++)
    {
        p.ech[z] = malloc(trames_de(&s->zones[z]) * sizeof(int16_t));
        memcpy(p.ech[z], s->zones[z].ech, trames_de(&s->zones[z]) * sizeof(int16_t));
    }
    return p;
}

static void jeter(photo_t *p)
{
    for (int z = 0; z < SAMPLE_ZONES_MAX; z++)
        free(p->ech[z]);
    memset(p, 0, sizeof(*p));
}

static bool meme_photo(const photo_t *p)
{
    const sample_t *s = prise_cuite();
    if (!s || s->nb_zones != p->s.nb_zones || s->frequence != p->s.frequence)
        return false;
    for (int z = 0; z < s->nb_zones; z++)
    {
        const sample_zone_t *a = &s->zones[z], *b = &p->s.zones[z];
        if (a->tete != b->tete || a->boucle != b->boucle || a->racine != b->racine || a->centiemes != b->centiemes
            || a->derniere != b->derniere || memcmp(a->ech, p->ech[z], trames_de(a) * sizeof(int16_t)))
            return false;
    }
    return true;
}

// ---------------------------------------------------------------------------

static void essai_tranches(void)
{
    banc_titre("un break de huit coups : huit tranches, chaque coupe à 3 ms près");
    demarrer();
    garder(faire_break());
    uint32_t b[TRANCHES_MAX + 1], nb;
    VERIFIER(prise_tranches(b) == 1 && prise_cuite()->nb_zones == 1, "SLICES Off : d'une pièce");
    son_regler(R_REC_ROOT, 48);
    son_regler(R_SLICE_MODE, SLICE_HITS);
    int n = prise_tranches(b);
    VERIFIER(n == 8 && prise_cuite()->nb_zones == 8, "%d tranches", n);
    double pire = 0;
    for (int k = 1; k < 8 && n == 8; k++)
    {
        double ecart = b[k] * 1000.0 / prise_freq() - COUPS[k];
        pire = fabs(ecart) > pire ? fabs(ecart) : pire;
        VERIFIER(fabs(ecart) <= 3.0, "la coupe %d : %.2f ms à côté", k, ecart);
    }
    printf("  au pire, une coupe est à %.2f ms de son coup\n", pire);
    // Chacune sur sa note, telle quelle, d'un trait.
    const int16_t *g = prise_gardee(&nb);
    const sample_t *s = prise_cuite();
    for (int k = 0; k < s->nb_zones; k++)
    {
        const sample_zone_t *z = &s->zones[k];
        VERIFIER(z->racine == 48 + k && z->derniere == (k == n - 1 ? 127 : 48 + k) && !z->centiemes && !z->boucle, "la zone %d", k);
        VERIFIER(z->tete == b[k + 1] - b[k] && !memcmp(z->ech, g + b[k], z->tete * 2), "la tranche %d n'est pas la prise", k);
        VERIFIER(prise_tranche_note(k) == 48 + k, "sa note : %d", prise_tranche_note(k));
    }
    // Plus que de coups : il n'en invente pas ; moins : les plus forts.
    son_regler(R_SLICE_COUNT, 16);
    VERIFIER(prise_tranches(b) == 8, "seize demandées, huit coups : %d", prise_tranches(b));
    son_regler(R_SLICE_COUNT, 4);
    n = prise_tranches(b);
    bool forts = n == 4;
    for (int k = 1; k < n; k++)
        forts &= fabs(b[k] * 1000.0 / prise_freq() - COUPS[2 * k]) <= 3.0;
    VERIFIER(forts, "quatre : la grosse caisse et la caisse claire (%d)", n);
    // La tête de lecture suit la tranche jouée.
    labo_silence();
    labo_note_on(50, 100);
    bloc(6);
    int t = prise_tete();
    VERIFIER(t >= (int)b[2] && t < (int)b[3], "la tête à %d, dans [%u, %u[", t, (unsigned)b[2], (unsigned)b[3]);
    labo_silence();

    banc_titre("les tranches à l'envers : chacune sur sa touche, à rebours");
    son_regler(R_REC_REVERSE, 1);
    s = prise_cuite();
    g = prise_gardee(&nb);
    bool envers = s->nb_zones == 4;
    for (int k = 0; k < s->nb_zones; k++)
        for (uint32_t i = 0; envers && i < s->zones[k].tete; i++)
            envers = s->zones[k].ech[i] == g[b[k + 1] - 1 - i];
    VERIFIER(envers, "à l'envers");
    son_regler(R_REC_REVERSE, 0);
    // La boucle de REC n'y fait rien ; SLICES éteint, elle revient.
    son_regler(R_REC_LOOP, REC_LOOP_PING);
    VERIFIER(!prise_cuite()->zones[1].boucle && son_sans_objet(son(), R_REC_LOOP) && son_sans_objet(son(), R_REC_FINE), "sans boucle");
    son_regler(R_SLICE_MODE, SLICE_OFF);
    VERIFIER(prise_cuite()->nb_zones == 1 && prise_cuite()->zones[0].boucle && !son_sans_objet(son(), R_REC_LOOP), "la boucle revient");
    son_regler(R_REC_LOOP, REC_LOOP_OFF);

    banc_titre("en parts égales, entre START et END");
    son_regler(R_REC_START, 20);
    son_regler(R_REC_END, 180);
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    for (int c = 2; c <= 16; c++)
    {
        son_regler(R_SLICE_COUNT, c);
        n = prise_tranches(b);
        VERIFIER(n == c && b[0] == 20 * prise_freq() / 100 && b[n] == 180 * prise_freq() / 100, "%d parts pour %d", n, c);
        for (int k = 0; k < n; k++)
            VERIFIER(abs((int)(b[k + 1] - b[k]) - (int)((b[n] - b[0]) / (uint32_t)n)) <= 1, "la part %d", k);
    }
    // Trop court pour tant : jamais moins d'un centième de seconde.
    son_regler(R_REC_END, 25);
    VERIFIER(prise_tranches(b) == 5, "cinq centièmes : %d parts", prise_tranches(b));
    // ROOT au plus haut : la dernière reste une note.
    son_regler(R_REC_END, 180);
    son_regler(R_REC_ROOT, 127);
    const int haute = son_max(son(), R_REC_ROOT);
    VERIFIER(prise_cuite()->zones[0].racine == haute && prise_cuite()->zones[15].racine == haute + 15 && haute + 15 <= 127,
             "ROOT au plus haut : de %d à %d", prise_cuite()->zones[0].racine, prise_cuite()->zones[15].racine);

    banc_titre("rien que du souffle, ou une note tenue : pas de coups inventés");
    prise_t p = faire_voix(57, 0, 1500);
    garder(p);
    son_regler(R_SLICE_MODE, SLICE_HITS);
    VERIFIER(prise_tranches(b) == 1, "une note tenue : %d tranches", prise_tranches(b));
    p = (prise_t){ .nb = ms(1000), .fin = ms(1000), .note = PRISE_SANS_NOTE, .pcm = malloc(ms(1000) * 2) };
    double *x = calloc(p.nb, sizeof(double));
    faux_convertir(x, p.nb, &(faux_fond_t){ .souffle = 3000 }, p.pcm);
    free(x);
    garder(p);
    son_regler(R_SLICE_MODE, SLICE_HITS);
    VERIFIER(prise_tranches(b) == 1, "du bruit : %d tranches", prise_tranches(b));
    // Un silence parfait, et la plus courte prise.
    garder((prise_t){ .pcm = calloc(ms(500), 2), .nb = ms(500), .fin = ms(500), .note = PRISE_SANS_NOTE });
    son_regler(R_SLICE_MODE, SLICE_HITS);
    VERIFIER(prise_tranches(b) == 1, "du silence");
    // (Deux trames de plus : END compte en centièmes entiers.)
    const uint32_t courte = prise_gardee_min() + 2;
    garder((prise_t){ .pcm = calloc(courte, 2), .nb = courte, .fin = courte, .note = PRISE_SANS_NOTE });
    son_regler(R_SLICE_MODE, SLICE_HITS);
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    VERIFIER(prise_tranches(b) == 2, "deux centièmes de seconde : %d", prise_tranches(b));
}

static void essai_retouches(void)
{
    banc_titre("une coupe posée à la main : bornée, gardée avec ses réglages, défaite");
    demarrer();
    garder(faire_break());
    son_regler(R_SLICE_MODE, SLICE_HITS);
    son_marquer(false);
    uint32_t auto_[TRANCHES_MAX + 1], b[TRANCHES_MAX + 1], v = prise_version();
    int n = prise_tranches(auto_);
    VERIFIER(!prise_coupes_retouchees() && prise_coupe_poser(3, auto_[3] + 100), "poser");
    prise_tranches(b);
    VERIFIER(b[3] == auto_[3] + 100 && b[2] == auto_[2] && prise_coupes_retouchees(), "la coupe 3 à %u", (unsigned)b[3]);
    VERIFIER(prise_cuite()->zones[2].tete == b[3] - b[2], "le sample suit");
    VERIFIER(prise_version() != v && son_modifie() && historique_a_perdre(NULL, 0, 0) > 0, "un rendu d'avant vaut encore, ou rien à perdre");
    // Entre ses voisines.
    prise_coupe_poser(3, 0);
    prise_tranches(b);
    VERIFIER(b[3] == b[2] + prise_freq() / 100, "contre celle d'avant : %u", (unsigned)(b[3] - b[2]));
    prise_coupe_poser(3, 0xFFFFFFFF);
    prise_tranches(b);
    VERIFIER(b[4] == b[3] + prise_freq() / 100, "contre celle d'après : %u", (unsigned)(b[4] - b[3]));
    VERIFIER(!prise_coupe_poser(0, 5) && !prise_coupe_poser(n, 5), "les bouts ne sont pas des coupes");
    // Un autre nombre : les coupes calculées ; de retour : celles de la main.
    son_regler(R_SLICE_COUNT, 4);
    VERIFIER(!prise_coupes_retouchees() && prise_cuite()->nb_zones == 4, "un autre nombre");
    son_regler(R_SLICE_COUNT, 8);
    uint32_t c[TRANCHES_MAX + 1];
    prise_tranches(c);
    VERIFIER(prise_coupes_retouchees() && !memcmp(b, c, sizeof(b[0]) * 9), "de retour, elles y sont");
    // START passé derrière elles : elles attendent.
    son_regler(R_REC_START, 40);
    VERIFIER(!prise_coupes_retouchees() && prise_tranches(c) >= 2, "START derrière une coupe");
    historique_revenir(historique_ici() + 1);
    prise_tranches(c);
    VERIFIER(prise_coupes_retouchees() && !memcmp(b, c, sizeof(b[0]) * 9), "l'historique rend START, et les coupes");
    // Revenir en arrière ne fait pas croire que tout est enregistré.
    while (historique_revenir(historique_ici() + 1) && historique_ici() < historique_nb_lignes() - 1)
        ;
    VERIFIER(son_modifie() && historique_a_perdre(NULL, 0, 0) > 0, "une coupe perdue sans question");
    historique_revenir(1);                  // avant START : les coupes de la main jouent
    prise_coupes_oublier();
    prise_tranches(c);
    VERIFIER(!prise_coupes_retouchees() && !memcmp(auto_, c, sizeof(c[0]) * 9), "défaites");
    son_marquer(false);
    VERIFIER(!son_modifie() && historique_a_perdre(NULL, 0, 0) == 0, "enregistré : plus rien à perdre");

    banc_titre("la prise récrite par un outil : les coupes de la main suivent");
    prise_coupe_poser(5, auto_[5] + 60);
    prise_tranches(b);
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    int16_t *deux = malloc(2 * nb * sizeof(int16_t));
    for (uint32_t i = 0; i < 2 * nb; i++)
        deux[i] = g[i / 2];
    VERIFIER(prise_remplacer(deux, 2 * nb), "récrite");
    son_regler(R_REC_END, son_max(son(), R_REC_END));
    prise_tranches(c);
    VERIFIER(prise_coupes_retouchees() && abs((int)c[5] - 2 * (int)b[5]) <= 1, "la coupe 5 à %u, de %u", (unsigned)c[5], (unsigned)b[5]);
    free(deux);
}

// ---------------------------------------------------------------------------

static void rec_au_hasard(void)
{
    son_regler(R_REC_START, tirer(0, 30));
    son_regler(R_REC_END, tirer(40, 150));
    son_regler(R_REC_LOOP_AT, tirer(0, 140));
    son_regler(R_REC_XFADE, tirer(0, 2) ? tirer(0, 500) : 0);
    son_regler(R_REC_LOOP, tirer(0, 2));
    son_regler(R_REC_REVERSE, tirer(0, 1));
}

static void essai_prises(void)
{
    banc_titre("trois prises par hauteur : une zone chacune, jusqu'à mi-chemin");
    demarrer();
    VERIFIER(prises_nb(son()) == 0 && !prises_choisir(0) && !prises_oter(), "des oscillateurs : pas de prise");
    prise_t p = faire_voix(60, 0, 900);
    VERIFIER(ajouter(p) == PRISES_IMPOSSIBLE, "rien à quoi l'ajouter");
    garder(faire_voix(67, 5, 800));
    son_regler(P_COUPURE, 70);
    son_regler(R_CHORUS_ON, 1);
    son_regler(R_CHORUS_ON, 0);
    son_marquer(false);
    VERIFIER(prises_nb(son()) == 1 && prises_choisie() == 0, "une prise");
    VERIFIER(ajouter(faire_voix(60, -10, 900)) == PRISE_AJOUTEE, "la deuxième");
    VERIFIER(son_modifie() && historique_a_perdre(NULL, 0, 0) > 0, "une prise de plus se perdrait sans question");
    VERIFIER(ajouter(faire_voix(64, 0, 1000)) == PRISE_AJOUTEE, "la troisième");
    VERIFIER(prises_nb(son()) == 3 && prises_choisie() == 2 && son_valeur(R_REC_ROOT) == 64, "la neuve est choisie");
    VERIFIER(son_valeur(P_COUPURE) == 70 && !strcmp(son()->nom, "Take 1"), "le reste du son n'a pas bougé");
    const sample_t *s = prise_cuite();
    VERIFIER(s->nb_zones == 3 && s->zones[0].racine == 60 && s->zones[0].centiemes == -10 && s->zones[1].racine == 64
                 && s->zones[2].racine == 67 && s->zones[0].derniere == 61 && s->zones[1].derniere == 65 && s->zones[2].derniere == 127,
             "%d zones : %d, %d, %d ; jusqu'à %d, %d, %d", s->nb_zones, s->zones[0].racine, s->zones[1].racine, s->zones[2].racine,
             s->zones[0].derniere, s->zones[1].derniere, s->zones[2].derniere);
    VERIFIER(son_poids(son()) + 8 >= sample_octets(s) && son_poids(son()) <= sample_octets(s) + 8 * 700, "%u octets annoncés, %u cuits",
             (unsigned)son_poids(son()), (unsigned)sample_octets(s));
    // La tête ne se montre que sur la prise choisie.
    labo_silence();
    labo_note_on(64, 100);
    bloc(8);
    VERIFIER(prise_tete() > 0, "la choisie joue : %d", prise_tete());
    labo_silence();
    labo_note_on(60, 100);
    bloc(8);
    VERIFIER(prise_tete() == -1, "une autre joue : %d", prise_tete());

    banc_titre("en kit : chacune sur sa touche, telle quelle");
    son_regler(R_TAKES_LAYOUT, TAKES_KIT);
    s = prise_cuite();
    for (int k = 0; k < 3; k++)
    {
        prise_vue_t v;
        VERIFIER(s->zones[k].racine == KIT_NOTE + k && !s->zones[k].centiemes && s->zones[k].derniere == (k == 2 ? 127 : KIT_NOTE + k),
                 "la touche %d", k);
        VERIFIER(prises_vue(k, &v) && v.note == KIT_NOTE + k && v.racine == (k == 0 ? 67 : k == 1 ? 60 : 64), "la vue %d", k);
    }
    VERIFIER(son_sans_objet(son(), R_REC_ROOT) && son_sans_objet(son(), R_REC_FINE), "ROOT n'a pas d'objet dans un kit");
    son_regler(R_TAKES_LAYOUT, TAKES_PITCH);
    VERIFIER(!son_sans_objet(son(), R_REC_ROOT), "ROOT, par hauteur");

    banc_titre("une prise réglée ou qui dort : les mêmes échantillons, à l'octet");
    for (int essai = 0; essai < 60; essai++)
    {
        if (essai % 7 == 6)
            labo_note_on(tirer(55, 72), 100);       // sous une note tenue
        rec_au_hasard();
        son_regler(R_TAKES_LAYOUT, tirer(0, 1));
        photo_t avant = photo();
        int ici = prises_choisie();
        for (int k = 1; k <= 3; k++)
        {
            VERIFIER(prises_choisir((ici + k) % 3), "choisir");
            VERIFIER(meme_photo(&avant), "essai %d : la prise %d choisie, le sample a changé", essai, (ici + k) % 3 + 1);
            bloc(2);
        }
        jeter(&avant);
        prises_choisir(tirer(0, 2));
        if (essai % 7 == 6)
            labo_silence();
    }

    banc_titre("choisir n'est pas changer ; ôter, si");
    son_marquer(false);
    prises_choisir((prises_choisie() + 1) % 3);
    VERIFIER(!son_modifie() && historique_a_perdre(NULL, 0, 0) == 0, "choisir dit « EDITED »");
    son_regler(P_COUPURE, 60);
    prises_choisir((prises_choisie() + 1) % 3);
    VERIFIER(son_modifie() && historique_a_perdre(NULL, 0, 0) > 0, "un changement d'avant oublié par le choix");
    VERIFIER(prises_choisir(1) && prises_oter() && prises_nb(son()) == 2 && prises_choisie() == 1 && son_valeur(R_REC_ROOT) == 64,
             "la deuxième ôtée : ROOT %d", son_valeur(R_REC_ROOT));
    VERIFIER(prise_cuite()->nb_zones == 2, "%d zones", prise_cuite()->nb_zones);
    bloc(4);
    VERIFIER(prises_oter() && prises_nb(son()) == 1 && son_valeur(R_REC_ROOT) == 67 && prise_cuite()->nb_zones == 1, "il reste la première");
    VERIFIER(!prises_oter(), "la dernière ne s'ôte pas");
    bloc(4);

    banc_titre("la prise choisie coupée en tranches joue seule ; récrite, les autres restent");
    ajouter(faire_break());
    son_regler(R_SLICE_MODE, SLICE_HITS);
    VERIFIER(prise_cuite()->nb_zones == 8 && prises_nb(son()) == 2, "%d zones", prise_cuite()->nb_zones);
    prise_coupe_poser(2, 9000);
    prises_choisir(0);
    VERIFIER(!prise_coupes_retouchees(), "les coupes d'une prise passées à l'autre");
    prises_choisir(1);
    VERIFIER(prise_coupes_retouchees(), "les coupes perdues en changeant de prise");
    son_regler(R_SLICE_MODE, SLICE_OFF);
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    int16_t *copie = malloc(nb * sizeof(int16_t));
    memcpy(copie, g, nb * sizeof(int16_t));
    photo_t avant = photo();
    VERIFIER(prise_remplacer(copie, nb) && prises_nb(son()) == 2 && meme_photo(&avant), "la même récrite");
    VERIFIER(prise_remplacer(copie, nb / 2) && prises_nb(son()) == 2 && prise_cuite()->nb_zones == 2, "la moitié");
    jeter(&avant);
    free(copie);

    banc_titre("seize au plus, et pas trop lourd ; KEEP refait un son à une prise");
    int r = PRISE_AJOUTEE, n = prises_nb(son());
    while (r == PRISE_AJOUTEE && n < 40)
        r = ajouter(faire_voix(50 + n, 0, 150)), n += r == PRISE_AJOUTEE;
    VERIFIER(r == PRISES_PLEINES && n == 16 && prise_cuite()->nb_zones == 16, "%d prises, refus %d", n, r);
    VERIFIER(ajouter((prise_t){ .pcm = calloc(10, 2), .nb = 10, .fin = 10 }) == PRISE_COURTE, "dix trames");
    garder(faire_voix(60, 0, 500));
    VERIFIER(prises_nb(son()) == 1 && prise_cuite()->nb_zones == 1, "KEEP : %d prises", prises_nb(son()));
    if (!forte)
    {
        for (r = PRISE_AJOUTEE; r == PRISE_AJOUTEE && prises_nb(son()) < 16;)
            r = ajouter(faire_voix(60, 0, 7900));
        VERIFIER(r == PRISES_LOURDES && prises_nb(son()) == 4, "huit secondes à la fois : %d prises, refus %d", prises_nb(son()), r);
        // La DS garde une prise neuve dans son tampon fixe, où l'une d'elles dort.
        prises_choisir(1);
        garder(faire_voix(62, 0, 700));
        VERIFIER(prises_nb(son()) == 1 && prise_cuite()->zones[0].racine == 62, "une prise neuve par-dessus");
        bloc(4);
    }
    // Un autre son, puis rien de tout cela ne joue.
    son_t s2;
    son_init(&s2);
    son_charger(&s2, "init");
    VERIFIER(prises_nb(son()) == 0 && !prise_cuite(), "des oscillateurs");
}

// ---------------------------------------------------------------------------

static void enregistrer(const char *nom)
{
    char fichier[FICHIER_MAX];
    son_nommer(nom);
    VERIFIER(carte_enregistrer(son(), fichier) && !strcmp(fichier, nom), "%s : pas écrit", nom);
}

static bool rouvrir(const char *nom)
{
    son_t s;
    if (!carte_charger(nom, &s))
        return false;
    son_charger(&s, "loaded");
    return true;
}

static uint32_t somme_des_prises(void)
{
    uint32_t h = 1;
    int ici = prises_choisie(), n = prises_nb(son());
    for (int i = 0; i < n; i++)
    {
        uint32_t nb;
        prises_choisir(i);
        const int16_t *g = prise_gardee(&nb);
        for (uint32_t k = 0; k < nb; k++)
            h = (h ^ (uint16_t)g[k]) * 16777619u;
        h = (h ^ nb) * 16777619u;
        for (int id = R_REC_START; id <= R_REC_XFADE; id++)
            h = (h ^ (uint32_t)son_valeur(id)) * 16777619u;
    }
    prises_choisir(ici);
    return h;
}

static bool lire_fichier(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    return fseek(ctx, (long)position, SEEK_SET) == 0 && fread(octets, 1, n, ctx) == n;
}

static const char *chemin(const char *nom)
{
    static char ch[160];
    snprintf(ch, sizeof(ch), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", nom);
    return ch;
}

// La version du format, dans l'en-tête d'un fichier.
static int tete_de(const char *nom)
{
    uint8_t o[6] = { 0 };
    FILE *f = fopen(chemin(nom), "rb");
    if (f && fread(o, 1, 6, f) != 6)
        o[4] = 0;
    if (f)
        fclose(f);
    return o[4] | o[5] << 8;
}

// Un kit de quatre prises : une voix en boucle, une à l'envers, un break aux coupes
// retouchées, une voix en aller et retour.
static void faire_kit(void)
{
    garder(faire_voix(60, 3, 900));
    son_regler(R_REC_LOOP_AT, 30);
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    son_regler(R_REC_XFADE, 40);
    ajouter(faire_voix(64, 0, 700));
    son_regler(R_REC_REVERSE, 1);
    ajouter(faire_break());
    prise_tempo_poser(125000, 4);
    son_regler(R_SLICE_MODE, SLICE_HITS);
    prise_coupe_poser(1, 5000);
    son_regler(R_SLICE_MODE, SLICE_OFF);
    ajouter(faire_voix(67, -8, 1100));
    son_regler(R_REC_LOOP_AT, 50);
    son_regler(R_REC_LOOP, REC_LOOP_PING);
    son_regler(R_TAKES_LAYOUT, TAKES_KIT);
    prises_choisir(2);
}

static void essai_fichier(void)
{
    banc_titre("un kit de quatre prises : enregistré, rouvert, à l'octet");
    demarrer();
    faire_kit();
    photo_t kit = photo();
    const uint32_t somme = somme_des_prises();
    const son_t avant = *son();
    VERIFIER(son_modifie(), "pas « EDITED »");
    enregistrer("kit");
    static fson_lecteur_t l;
    FILE *f = fopen(chemin("kit"), "rb");
    fseek(f, 0, SEEK_END);
    uint32_t octets = (uint32_t)ftell(f);
    VERIFIER(fson_ouvrir(&l, lire_fichier, f, octets) == FSON_OK && l.sample.nb_zones == 4 && !l.prise_trames && l.prises[3].trames
                 && !l.prises[4].trames && tete_de("kit") == FSON_VERSION && !l.tempo.milli_bpm,
             "le fichier : version %d, %d zones", tete_de("kit"), l.sample.nb_zones);
    fclose(f);
    garder(faire_voix(50, 0, 300));
    VERIFIER(rouvrir("kit") && prises_nb(son()) == 4 && prises_choisie() == 2, "rouvert : %d prises", prises_nb(son()));
    VERIFIER(meme_photo(&kit), "il ne joue plus le même kit");
    VERIFIER(somme_des_prises() == somme, "ses prises ne sont plus les mêmes");
    VERIFIER(!memcmp(avant.lab, son()->lab, sizeof(avant.lab)) && avant.prise_trames == son()->prise_trames, "ses réglages");
    uint32_t bpm;
    uint16_t temps;
    VERIFIER(prise_tempo(&bpm, &temps) && bpm == 125000 && temps == 4, "le tempo de la troisième");
    son_regler(R_SLICE_MODE, SLICE_HITS);
    uint32_t b[TRANCHES_MAX + 1];
    prise_tranches(b);
    VERIFIER(prise_coupes_retouchees() && b[1] == 5000, "sa coupe retouchée : %u", (unsigned)b[1]);
    son_regler(R_SLICE_MODE, SLICE_OFF);
    VERIFIER(prises_choisir(0) && !prise_tempo(NULL, NULL), "le tempo d'une prise passé à l'autre");

    banc_titre("un fichier abîmé ou coupé : refusé, et rien ne bouge");
    uint8_t *tout = malloc(octets), *b2 = malloc(octets);
    f = fopen(chemin("kit"), "rb");
    VERIFIER(fread(tout, 1, octets, f) == octets, "relu");
    fclose(f);
    photo_t la = photo();
    const son_t s = *son();
    for (int k = 0; k < 40; k++)
    {
        memcpy(b2, tout, octets);
        uint32_t n = octets;
        if (k % 4 == 0)
            n = (uint32_t)tirer(64, (int)octets - 1);
        else
            b2[tirer(64, (int)octets - 1)] ^= (uint8_t)(1 << tirer(0, 7));
        f = fopen(chemin("casse"), "wb");
        fwrite(b2, 1, n, f);
        fclose(f);
        son_t r;
        VERIFIER(!carte_charger("casse", &r), "essai %d : ouvert", k);
        VERIFIER(prises_nb(son()) == 4 && !memcmp(&s, son(), sizeof(s)) && meme_photo(&la), "essai %d : le refus a changé le son", k);
    }
    jeter(&la);
    free(tout);
    free(b2);

    banc_titre("neuf prises et plus, jusqu'à seize zones ; une seule aux coupes retouchées");
    while (prises_nb(son()) < 16)
        ajouter(faire_voix(48 + prises_nb(son()), 0, 200));
    photo_t seize = photo();
    enregistrer("seize");
    VERIFIER(tete_de("seize") == FSON_VERSION, "seize zones : version %d", tete_de("seize"));
    garder(faire_break());
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    prise_coupe_poser(4, 12340);
    photo_t coupee = photo();
    enregistrer("coupee");
    VERIFIER(rouvrir("seize") && prises_nb(son()) == 16 && meme_photo(&seize), "seize prises");
    VERIFIER(rouvrir("coupee") && prises_nb(son()) == 1 && prise_coupes_retouchees() && meme_photo(&coupee), "une prise coupée à la main");
    f = fopen(chemin("coupee"), "rb");
    fseek(f, 0, SEEK_END);
    VERIFIER(fson_ouvrir(&l, lire_fichier, f, (uint32_t)ftell(f)) == FSON_OK && (l.prise_trames != 0) == !forte && l.sample.nb_zones == 8,
             "« PRIS » sur la DS, « PR01 » ailleurs");
    fclose(f);
    // Sans retouche : la recette d'avant, et « TEMP » dans le fichier.
    prise_coupes_oublier();
    prise_tempo_poser(125000, 4);
    enregistrer("simple");
    VERIFIER(rouvrir("simple") && prises_nb(son()) == 1 && !prise_coupes_retouchees() && prise_tempo(NULL, NULL), "une prise simple");
    jeter(&seize);
    jeter(&coupee);

    banc_titre(forte ? "un kit de l'iPhone ouvert par la DS" : "un kit de la DS ouvert par l'iPhone, et rendu à la DS à l'octet");
    labo_init();
    labo_puissance(!forte);
    carte_init();
    son_demarrer();
    VERIFIER(rouvrir("kit") && prises_nb(son()) == 4 && prise_cuite()->nb_zones == 4 && prise_cuite()->frequence == prise_freq(),
             "sur l'autre machine : %d prises", prises_nb(son()));
    son_regler(R_SLICE_MODE, SLICE_HITS);
    prise_tranches(b);
    VERIFIER(prise_coupes_retouchees() && abs((int)b[1] - (forte ? 2500 : 10000)) <= 1, "sa coupe : %u", (unsigned)b[1]);
    son_regler(R_SLICE_MODE, SLICE_OFF);
    bloc(8);
    if (!forte)
    {
        enregistrer("retour");
        labo_init();
        carte_init();
        son_demarrer();
        VERIFIER(rouvrir("retour") && meme_photo(&kit) && somme_des_prises() == somme, "le kit n'est plus le même au retour");
    }
    jeter(&kit);
}

static void essai_recette(void)
{
    banc_titre("la recette 3 : aller et retour, octets au hasard");
    demarrer();
    faire_kit();
    static detail_prises_t d, r;
    static uint8_t buf[RECETTE_PRISES_MAX], b[RECETTE_PRISES_MAX];
    VERIFIER(prises_detail(son(), &d) && d.nb == 4, "le détail");
    int n = son_recette_ecrire_prises(son(), &d, buf, sizeof(buf));
    VERIFIER(n > 0 && buf[2] == 3 && !son_recette_ecrire_prises(son(), &d, buf, n - 1), "%d octets", n);
    n = son_recette_ecrire_prises(son(), &d, buf, sizeof(buf));
    son_t s = *son();
    VERIFIER(son_recette_lire_prises(&s, &r, buf, n) && !memcmp(&d, &r, sizeof(d)) && !memcmp(&s, son(), sizeof(s)), "relue");
    VERIFIER(!son_recette_lire_prises(&s, &r, buf, n - 1) && !memcmp(&s, son(), sizeof(s)), "coupée");
    int lues = 0;
    for (int k = 0; k < 4000; k++)
    {
        memcpy(b, buf, sizeof(b));
        for (int i = tirer(1, 4); i > 0; i--)
            b[tirer(0, n - 1)] = (uint8_t)tirer(0, 255);
        int l = tirer(0, 3) ? n : tirer(0, n);
        if (!son_recette_lire_prises(&s, &r, b, l))
            continue;
        lues++;
        bool ok = r.nb <= PRISES_MAX && (!r.nb || r.choisie < r.nb);
        for (int i = 0; i < r.nb; i++)
            ok &= r.p[i].coupes.nb < TRANCHES_MAX;
        for (int id = NB_PARAMS; id < R_MICRO_LENGTH; id++)
            ok &= son_lire(&s, id) >= son_min(&s, id) && son_lire(&s, id) <= son_max(&s, id);
        VERIFIER(ok, "abîmée, lue hors des bornes (essai %d)", k);
    }
    VERIFIER(lues > 500, "des recettes abîmées se lisent (%d)", lues);
}

int main(void)
{
    for (int k = 0; k < 2; k++)
    {
        forte = k == 1;
        printf("%s\n", forte ? "— comme l'iPhone" : "— comme la DS");
        essai_tranches();
        essai_retouches();
        essai_prises();
        essai_fichier();
        essai_recette();
    }
    labo_puissance(false);
    return banc_bilan("tranches");
}
