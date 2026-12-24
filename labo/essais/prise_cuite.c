// TakoTakt Lab, essais : la prise gardée et le sample qu'on en cuit
// (../source/modele/prise_cuite.c).
//
//   make prise_cuite && ./prise_cuite          (./prise_cuite 5000 : plus de réglages au hasard)
//
// Ce que KEEP propose ; chaque coupe comparée à un calcul naïf, trame par trame ;
// des réglages au hasard, où ce qui est recuit par petits bouts doit égaler, à
// l'octet, ce qu'on cuit d'un coup ; la couture ; rien ne claque quand un
// réglage change sous une note tenue ; de bout en bout, du micro à la carte et
// retour, le même son à l'octet.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "modele/historique.h"
#include "prise_essai.h"

static int tirages = 1500;

static uint32_t alea = 12345;
static int tirer(int de, int a)
{
    alea = alea * 1664525u + 1013904223u;
    return de + (int)((alea >> 8) % (uint32_t)(a - de + 1));
}

static uint32_t trame(int cs)
{
    return (uint32_t)cs * PRISE_FREQ / 100;
}

// ---------------------------------------------------------------------------

static int changees;
static void compter(void)
{
    changees++;
}

static void essai_garde(void)
{
    banc_titre("KEEP : la prise gardée intacte, le découpage et la note proposés");
    banc_demarrer();
    VERIFIER(prise_cuite() == NULL && prise_tete() == -1, "des oscillateurs : pas de sample");
    const prise_t *p = essai_prendre(FAUX_VOIX, DEPART_TENU);
    VERIFIER(p->note == 69 && p->bouclable, "le faux micro : note %d, bouclable %d", p->note, p->bouclable);
    void (*avant_)(void) = prise_changee;
    prise_changee = compter;
    VERIFIER(essai_garder(p) && changees == 1, "gardée, et dite %d fois", changees);
    prise_changee = avant_;
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    VERIFIER(g && nb == p->nb && !memcmp(g, p->pcm, nb * 2), "la prise gardée n'est pas celle du micro");
    VERIFIER(son()->source == SOURCE_PRISE && prise_de(son()), "la source");
    uint32_t debut = trame(son_valeur(R_REC_START)), fin = trame(son_valeur(R_REC_END));
    VERIFIER(debut <= p->debut && p->debut - debut <= 165, "START %u pour %u", (unsigned)debut, (unsigned)p->debut);
    VERIFIER(abs((int)fin - (int)p->boucle.fin) <= 83, "END %u pour la boucle proposée %u", (unsigned)fin,
             (unsigned)p->boucle.fin);
    VERIFIER(abs((int)trame(son_valeur(R_REC_LOOP_AT)) - (int)p->boucle.debut) <= 83, "LOOP AT");
    VERIFIER(son_valeur(R_REC_ROOT) == 69 && son_valeur(R_REC_FINE) == p->centiemes, "ROOT %d, FINE %d",
             son_valeur(R_REC_ROOT), son_valeur(R_REC_FINE));
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_ON, "une note : LOOP On");
    const sample_t *s = prise_cuite();
    VERIFIER(s && s->frequence == 16364 && s->canaux == 1 && s->nb_zones == 1 && s->zones[0].racine == 69
                 && s->zones[0].centiemes == p->centiemes && s->zones[0].derniere == 127,
             "le sample cuit");
    // Le poids annoncé est celui du sample, à l'arrondi d'un centième de seconde près.
    VERIFIER(abs((int)son_poids(son()) - (int)sample_octets(s)) <= 4, "%u octets annoncés, %u cuits",
             (unsigned)son_poids(son()), (unsigned)sample_octets(s));
    // Les traits : la crête de chaque part.
    int pire = 0;
    for (int i = 0; i < PRISE_TRAITS; i++)
        pire = prise_traits()[i] > pire ? prise_traits()[i] : pire;
    VERIFIER(pire > 200, "l'onde : %d au plus haut", pire);

    banc_titre("une frappe : pas de note, pas de boucle, mais la sienne attend");
    p = essai_prendre(FAUX_FRAPPE, DEPART_SON);
    if (essai_garder(p))
    {
        VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF && prise_cuite()->zones[0].boucle == 0, "LOOP Off");
        VERIFIER(son_valeur(R_REC_ROOT) == 69 && son_valeur(R_REC_FINE) == 0, "ROOT à son départ");
    }
    else
        VERIFIER(0, "une frappe se garde");

    // Allumer LOOP mène END à la boucle proposée ; l'éteindre le ramène. Une voix
    // dont on tait la note sert de son sans note.
    prise_t sans = *essai_prendre(FAUX_VOIX, DEPART_TENU);
    sans.note = PRISE_SANS_NOTE;
    VERIFIER(essai_garder(&sans) && son_valeur(R_REC_LOOP) == REC_LOOP_OFF, "sans note : LOOP Off");
    int tout = son_valeur(R_REC_END), changements = historique_changements();
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    VERIFIER(abs((int)trame(son_valeur(R_REC_END)) - (int)sans.boucle.fin) <= 83 && son_valeur(R_REC_END) < tout,
             "LOOP allumé : END %d, de %d", son_valeur(R_REC_END), tout);
    VERIFIER(historique_changements() == changements + 1, "un seul geste : %d", historique_changements() - changements);
    son_regler(R_REC_LOOP, REC_LOOP_PING);
    son_regler(R_REC_LOOP, REC_LOOP_OFF);
    VERIFIER(son_valeur(R_REC_END) == tout, "LOOP éteint : END %d, était %d", son_valeur(R_REC_END), tout);
    // END déplacé à la main : il est à qui l'a posé.
    son_regler(R_REC_END, tout - 20);
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    VERIFIER(son_valeur(R_REC_END) == tout - 20, "END posé à la main reste : %d", son_valeur(R_REC_END));

    banc_titre("les longueurs : trop courte, trop longue");
    static int16_t pcm[PRISE_TRAMES_MAX];
    for (uint32_t i = 0; i < PRISE_TRAMES_MAX; i++)
        pcm[i] = (int16_t)(i * 7919);
    prise_t q = { .pcm = pcm, .nb = PRISE_TRAMES_MAX, .debut = 4000, .fin = PRISE_TRAMES_MAX, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&q), "la plus longue du micro");
    g = prise_gardee(&nb);
    VERIFIER(nb == GARDEE_MAX && !memcmp(g, pcm + 4000, (nb - 1000) * 2), "%u trames gardées", (unsigned)nb);
    VERIFIER(son_valeur(R_REC_START) == 0 && son_valeur(R_REC_END) == 800, "START %d, END %d", son_valeur(R_REC_START),
             son_valeur(R_REC_END));
    uint8_t recette[RECETTE_MAX];
    son_t lu = *son();
    VERIFIER(son_recette_lire(&lu, recette, son_recette_ecrire(son(), recette, sizeof(recette))), "sa recette se relit");
    q.nb = q.fin = GARDEE_MIN - 1;
    q.debut = 0;
    son_t avant = *son();
    VERIFIER(!prise_garder(&q, &avant) && !memcmp(&avant, son(), sizeof(avant)) && prise_gardee(&nb) && nb == GARDEE_MAX,
             "trop courte : rien ne change");
}

// ---------------------------------------------------------------------------

// La trame i de la prise dans le sens où on la joue.
static int16_t lue(const int16_t *g, uint32_t nb, bool envers, uint32_t i)
{
    return g[envers ? nb - 1 - i : i];
}

static void verifier_coupe(const char *quoi)
{
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    const sample_t *s = prise_cuite();
    VERIFIER(s && sample_valide(s), "%s : pas de sample", quoi);
    if (!s)
        return;
    const sample_zone_t *z = &s->zones[0];
    bool envers = son_valeur(R_REC_REVERSE);
    int loop = son_valeur(R_REC_LOOP);
    uint32_t debut = trame(son_valeur(R_REC_START)), fin = trame(son_valeur(R_REC_END)), at = trame(son_valeur(R_REC_LOOP_AT));
    fin = fin > nb ? nb : fin;
    uint32_t n = fin - debut;
    if (envers)
    {
        uint32_t d = nb - fin;
        fin = nb - debut;
        at = nb - at;
        debut = d;
    }
    uint32_t aller = loop == REC_LOOP_PING ? z->tete + (z->boucle + 2) / 2 : z->tete + z->boucle;
    VERIFIER(aller == n, "%s : %u trames de START à END, %u cuites", quoi, (unsigned)n, (unsigned)aller);
    if (aller != n)
        return;
    if (loop == REC_LOOP_OFF)
        VERIFIER(z->boucle == 0, "%s : LOOP Off boucle", quoi);
    else
    {
        // LOOP AT à 10 ms près, à moins qu'il ne reste un centième au bout.
        int ecart = (int)(debut + z->tete) - (int)at;
        VERIFIER(z->boucle >= 163 && (abs(ecart) <= 164 || (int)fin - (int)at < 330), "%s : la reprise à %d trames de LOOP AT",
                 quoi, ecart);
    }
    // Tout ce qui n'est pas le fondu est la prise, à l'octet.
    uint32_t fondu = loop == REC_LOOP_ON ? (uint32_t)son_valeur(R_REC_XFADE) * PRISE_FREQ / 1000 : 0;
    if (fondu > z->boucle)
        fondu = z->boucle;
    int faux = 0;
    for (uint32_t i = 0; i < n - fondu; i++)
        faux += z->ech[i] != lue(g, nb, envers, debut + i);
    VERIFIER(faux == 0, "%s : %d trames ne sont pas celles de la prise", quoi, faux);
    if (loop == REC_LOOP_PING)
    {
        faux = 0;
        for (uint32_t i = 0; i < z->boucle - n + z->tete; i++)
            faux += z->ech[n + i] != z->ech[n - 2 - i];
        VERIFIER(faux == 0 && z->ech[z->tete + z->boucle - 1] == z->ech[z->tete + 1], "%s : %d trames du retour", quoi, faux);
    }
    if (fondu && debut + z->tete > 0)
        VERIFIER(z->ech[n - 1] == lue(g, nb, envers, debut + z->tete - 1), "%s : la fin n'est pas celle d'avant la reprise", quoi);
}

static void regler_au_hasard(void)
{
    static const int IDS[] = { R_REC_START, R_REC_END, R_REC_LOOP_AT, R_REC_XFADE, R_REC_LOOP, R_REC_REVERSE, R_REC_ROOT, R_REC_FINE };
    int id = IDS[tirer(0, 7)];
    son_regler(id, tirer(son_min(son(), id), son_max(son(), id)));
}

static void essai_coupes(void)
{
    banc_titre("les coupes, trame par trame, et recuire par petits bouts comme d'un coup");
    static int16_t copie[2 * GARDEE_MAX], temoin[GARDEE_MAX];
    int comparees = 0;
    for (int tour = 0; tour < 4; tour++)
    {
        // La voix, puis des bruits de toutes les longueurs (tout écart s'y voit).
        const prise_t *p = essai_prendre(FAUX_VOIX, DEPART_TENU);
        static int16_t bruit[GARDEE_MAX];
        prise_t q = { .pcm = bruit, .note = PRISE_SANS_NOTE };
        if (tour)
        {
            q.nb = q.fin = tour == 1 ? GARDEE_MIN : tour == 2 ? 5000 : 60000;
            for (uint32_t i = 0; i < q.nb; i++)
                bruit[i] = (int16_t)(tirer(0, 40000) - 20000);
            p = &q;
        }
        VERIFIER(essai_garder(p), "tour %d", tour);
        uint32_t nb;
        const int16_t *g = prise_gardee(&nb);
        memcpy(temoin, g, nb * 2);
        verifier_coupe("telle quelle");
        labo_note_on(69, 100);
        for (int k = 0; k < tirages / 4; k++)
        {
            char quoi[64];
            regler_au_hasard();
            snprintf(quoi, sizeof(quoi), "tour %d, tirage %d", tour, k);
            verifier_coupe(quoi);
            int16_t sortie[BLOC * 2];
            labo_bloc(sortie);
            int tete = prise_tete();
            VERIFIER(tete >= -1 && tete < (int)nb, "%s : la tête à %d", quoi, tete);
            if (tete < 0 && labo_voix() == 0)
                labo_note_on(tirer(30, 100), 100);
            if (k % 10 == 0)
            {
                sample_t s = *prise_cuite();
                uint32_t n = s.zones[0].tete + s.zones[0].boucle;
                memcpy(copie, s.zones[0].ech, n * 2);
                // La même prise, reposée : tout se recuit d'un coup.
                prise_place();
                prise_posee(nb);
                labo_son(son());
                const sample_t *t = prise_cuite();
                VERIFIER(t && !memcmp(&s, t, sizeof(s)) && !memcmp(copie, t->zones[0].ech, n * 2),
                         "%s : recuite d'un coup, une autre", quoi);
                comparees++;
            }
        }
        VERIFIER(!memcmp(temoin, prise_gardee(NULL), nb * 2), "la prise gardée a changé");
        labo_silence();
    }
    printf("  %d cuissons comparées à une neuve\n", comparees);

    banc_titre("START et END poussent LOOP AT, et le laissent revenir dans le même geste");
    essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
    int at = son_valeur(R_REC_LOOP_AT), fin = son_valeur(R_REC_END);
    son_geste_debut();
    son_regler(R_REC_END, at - 10);
    VERIFIER(son_valeur(R_REC_LOOP_AT) == at - 11, "poussé : %d", son_valeur(R_REC_LOOP_AT));
    son_regler(R_REC_END, fin);
    VERIFIER(son_valeur(R_REC_LOOP_AT) == at, "revenu : %d, était %d", son_valeur(R_REC_LOOP_AT), at);
    son_geste_fin();
}

// ---------------------------------------------------------------------------

static void essai_couture(void)
{
    banc_titre("la couture : ni saut, ni creux, où que l'on pose LOOP AT");
    essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
    int debut = son_valeur(R_REC_START), fin = son_valeur(R_REC_END);
    double creux = 0.0, saut = 0.0;
    son_regler(R_REC_XFADE, 40);
    int n = 0;
    for (int at = debut + 10; at < fin - 15; at += 7, n++)
    {
        son_regler(R_REC_LOOP_AT, at);
        const sample_zone_t *z = &prise_cuite()->zones[0];
        const int16_t *e = z->ech;
        uint32_t total = z->tete + z->boucle;
        int pire = 0;
        for (uint32_t i = z->tete; i < total - 1; i++)
            pire = abs(e[i + 1] - e[i]) > pire ? abs(e[i + 1] - e[i]) : pire;
        saut = fmax(saut, (double)abs(e[z->tete] - e[total - 1]) / pire);
        // Le creux : la force de deux périodes, tout au long du fondu, contre celle
        // d'avant lui.
        int fondu = son_valeur(R_REC_XFADE) * PRISE_FREQ / 1000;
        double a = 1e30, b = 0.0;
        for (int i = 0; i < 75; i++)
            b += pow(e[total - fondu - 80 + i], 2);
        for (int de = 0; de + 75 <= fondu; de += 10)
        {
            double f = 0.0;
            for (int i = 0; i < 75; i++)
                f += pow(e[total - fondu + de + i], 2);
            a = fmin(a, f);
        }
        creux = fmin(creux, 10.0 * log10(a / b));
    }
    printf("  %d places : le saut, %.2f fois le plus grand de la boucle ; le creux, %.1f dB au pire\n", n, saut, creux);
    VERIFIER(saut <= 1.0, "un saut de %.2f fois le plus grand", saut);
    VERIFIER(creux > -2.0, "un creux de %.1f dB", creux);
}

// Le plus grand saut d'une trame à l'autre, à gauche, sur tant de blocs.
static int dernier;
static int saut_de(int blocs)
{
    int pire = 0;
    for (int b = 0; b < blocs; b++)
    {
        int16_t s[BLOC * 2];
        labo_bloc(s);
        for (int i = 0; i < BLOC; i++)
        {
            pire = abs(s[2 * i] - dernier) > pire ? abs(s[2 * i] - dernier) : pire;
            dernier = s[2 * i];
        }
    }
    return pire;
}

static void essai_sans_clic(void)
{
    banc_titre("sans clic : chaque réglage bouge sous une note tenue");
    static const int IDS[] = { R_REC_START, R_REC_END, R_REC_LOOP_AT, R_REC_XFADE, R_REC_REVERSE, R_REC_LOOP, R_REC_ROOT, R_REC_FINE };
    for (int k = 0; k < 8; k++)
    {
        labo_init();
        essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
        dernier = 0;
        labo_note_on(69, 100);
        saut_de(200);
        int calme = saut_de(1500), pire = 0, id = IDS[k];
        VERIFIER(calme > 100, "la note ne sonne pas : %d", calme);
        for (int i = 0; i < 60; i++)
        {
            // Une image de son entre deux réglages, comme sous le stylet. LOOP Off
            // laisserait la note finir : On et Ping seulement.
            int v = id == R_REC_LOOP      ? 1 + i % 2
                    : id == R_REC_REVERSE ? i % 2
                    : id == R_REC_ROOT    ? 69 + i % 2
                                          : son_valeur(id) + (i < 30 ? -1 : 1);
            son_regler(id, v);
            int s = saut_de(17);
            pire = s > pire ? s : pire;
        }
        printf("  %-8s le plus grand saut : %d, tenue sans y toucher : %d\n", REGLAGES[id].nom, pire, calme);
        VERIFIER(pire < calme * 7 / 4, "%s claque : %d contre %d", REGLAGES[id].nom, pire, calme);
        labo_silence();
    }
}

// ---------------------------------------------------------------------------

static int soufflees;
static void attente(void)
{
    static int16_t s[BLOC * 2];
    labo_rendre(s, BLOC);
    soufflees++;
}

static void essai_longue(void)
{
    banc_titre("huit secondes : le son se remplit pendant la cuisson");
    static int16_t pcm[GARDEE_MAX];
    for (uint32_t i = 0; i < GARDEE_MAX; i++)
        pcm[i] = (int16_t)(12000.0 * sin(i * 0.17));
    prise_t p = { .pcm = pcm, .nb = GARDEE_MAX, .fin = GARDEE_MAX, .note = PRISE_SANS_NOTE };
    synthe_attente = attente;
    soufflees = 0;
    VERIFIER(essai_garder(&p) && soufflees >= 60, "KEEP : %d fois", soufflees);
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    labo_note_on(60, 100);
    labo_note_on(67, 100);
    static const int SUITE[][2] = { { R_REC_LOOP, REC_LOOP_PING }, { R_REC_REVERSE, 1 }, { R_REC_LOOP, REC_LOOP_ON },
                                    { R_REC_LOOP, REC_LOOP_PING }, { R_REC_REVERSE, 0 } };
    for (int k = 0; k < 5; k++)
    {
        soufflees = 0;
        son_regler(SUITE[k][0], SUITE[k][1]);
        // À l'envers, LOOP AT est au bout : la boucle est courte, rien n'est long.
        int voulu = k == 2 || k == 3 ? 0 : 30;
        VERIFIER(soufflees >= voulu, "étape %d : le son rempli %d fois", k, soufflees);
        verifier_coupe("huit secondes");
        saut_de(100);
    }
    synthe_attente = NULL;
    labo_silence();
}

// ---------------------------------------------------------------------------
// De bout en bout

typedef struct
{
    uint8_t *octets;
    uint32_t n, max;
} memoire_t;

static bool ecrire(void *ctx, const void *octets, uint32_t n)
{
    memoire_t *m = ctx;
    if (m->n + n > m->max)
        return false;
    memcpy(m->octets + m->n, octets, n);
    m->n += n;
    return true;
}

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    memoire_t *m = ctx;
    if (position + n > m->n)
        return false;
    memcpy(octets, m->octets + position, n);
    return true;
}

#define BLOCS_ECOUTE 1500
static void ecouter(int16_t *sortie)
{
    // Le moteur repart de zéro : seul le son compte.
    son_t s = *son();
    labo_init();
    son_charger(&s, "again");
    labo_note_on(64, 100);
    labo_note_on(71, 90);
    for (int b = 0; b < BLOCS_ECOUTE; b++)
    {
        if (b == BLOCS_ECOUTE * 3 / 4)
            labo_relacher();
        labo_bloc(sortie + b * BLOC * 2);
    }
}

static void essai_bout_en_bout(void)
{
    banc_titre("de bout en bout : le micro, la prise, KEEP, REC, un filtre, enregistrer, relire");
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_SON)), "gardée");
    // REC : START au stylet, REVERSE et LOOP à la croix ; puis un filtre.
    VERIFIER(banc_ouvrir("synth_rec"), "REC");
    int x, y, avant = son_valeur(R_REC_START);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "le carré de START");
    banc_glisser(x, y, x + 20, y);
    VERIFIER(son_valeur(R_REC_START) > avant, "START n'a pas bougé");
    son_regler(R_REC_XFADE, 73);
    page_focus_poser(5);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_PING, "LOOP Ping par A");
    VERIFIER(banc_ouvrir("synth_filter"), "FILTER");
    son_regler(P_COUPURE, 70);
    son_regler(P_RESO, 60);
    son_nommer("Voix du soir");

    static int16_t a[BLOCS_ECOUTE * BLOC * 2], b[BLOCS_ECOUTE * BLOC * 2];
    static uint8_t octets[1 << 20];
    for (int loop = REC_LOOP_OFF; loop <= REC_LOOP_PING; loop++)
    {
        for (int envers = 0; envers < 2; envers++)
        {
            son_regler(R_REC_LOOP, loop);
            son_regler(R_REC_REVERSE, envers);
            ecouter(a);
            int crete = 0;
            for (int i = 0; i < BLOCS_ECOUTE * BLOC * 2; i++)
                crete = abs(a[i]) > crete ? abs(a[i]) : crete;
            VERIFIER(crete > 1000, "muet : %d", crete);

            // Enregistrer : le patch entier, la recette, la prise, le sample cuit.
            memoire_t m = { octets, 0, sizeof(octets) };
            uint8_t recette[RECETTE_MAX];
            const sample_t *s = prise_cuite();
            uint32_t nb, n = s->zones[0].tete + s->zones[0].boucle;
            fson_sample_t champs = { .frequence = s->frequence, .canaux = s->canaux, .nb_zones = 1,
                                     .zones = { { .racine = s->zones[0].racine, .centiemes = s->zones[0].centiemes,
                                                  .derniere = s->zones[0].derniere, .tete = s->zones[0].tete,
                                                  .boucle = s->zones[0].boucle } } };
            fson_son_t f = { .nom = son()->nom, .patch = &son()->patch, .recette = recette,
                             .recette_octets = (uint32_t)son_recette_ecrire(son(), recette, sizeof(recette)),
                             .prise = prise_gardee(&nb), .sample = &champs, .zones = { s->zones[0].ech } };
            f.prise_trames = nb;
            VERIFIER(fson_ecrire(&f, ecrire, &m) == FSON_OK, "l'écriture");
            son_t ecrit = *son();

            // Un autre son, une autre prise : plus rien du premier en mémoire.
            essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_SON));
            son_t autre;
            son_usine(&autre, 3);
            son_charger(&autre, "another");
            VERIFIER(prise_cuite() == NULL, "un son d'usine : plus de sample");

            // Relire.
            fson_lecteur_t l;
            son_t lu;
            son_init(&lu);
            VERIFIER(fson_ouvrir(&l, lire, &m, m.n) == FSON_OK && l.prise_trames == nb, "l'ouverture");
            VERIFIER(fson_lire_patch(&l, &lu.patch) == FSON_OK && fson_lire_recette(&l, recette, sizeof(recette)) == FSON_OK
                         && son_recette_lire(&lu, recette, (int)l.recette_octets),
                     "le patch et la recette");
            snprintf(lu.nom, NOM_MAX, "%s", l.entete.nom);
            VERIFIER(fson_lire_prise(&l, prise_place(), GARDEE_MAX) == FSON_OK, "la prise");
            prise_posee(l.prise_trames);
            VERIFIER(!strcmp(lu.nom, ecrit.nom) && !memcmp(&lu.patch, &ecrit.patch, sizeof(lu.patch))
                         && !memcmp(lu.lab, ecrit.lab, NB_REGLAGES_RECETTE * 2),
                     "le son relu n'est pas celui qu'on a écrit");
            son_charger(&lu, "loaded");
            // Le sample de la carte (celui de TakoTakt DS) et celui qu'on recuit.
            const sample_t *t = prise_cuite();
            static int16_t zone[2 * GARDEE_MAX];
            VERIFIER(fson_lire_zone(&l, 0, zone, sizeof(zone)) == FSON_OK, "la zone");
            VERIFIER(t && t->zones[0].tete + t->zones[0].boucle == n && t->zones[0].tete == l.sample.zones[0].tete
                         && !memcmp(zone, t->zones[0].ech, n * 2),
                     "loop %d, envers %d : le sample recuit n'est pas celui de la carte", loop, envers);
            ecouter(b);
            VERIFIER(!memcmp(a, b, sizeof(a)), "loop %d, envers %d : le son relu n'est pas le même", loop, envers);
        }
    }
}

int main(int argc, char **argv)
{
    if (argc > 1)
        tirages = atoi(argv[1]);
    essai_garde();
    essai_coupes();
    essai_couture();
    essai_sans_clic();
    essai_longue();
    essai_bout_en_bout();
    return banc_bilan("prise_cuite");
}
