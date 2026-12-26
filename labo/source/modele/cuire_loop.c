// TakoTakt Lab : LOOP, ce qu'il cuit et son nuage (fiche T14 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle », et cuire_loop.h.
//
// Une zone par tranche, dans les trois façons de suivre le tempo : PLAY joue
// chaque tranche sur son temps (modele/motif.h), et ce que FOLLOW change est la
// façon de la lire : telle quelle (Slices), par grains à la vitesse du tempo
// (Stretch), à la vitesse de la bande (Speed ; moteur/jeu_loop.c règle les deux).

#include <string.h>

#include "coeur/grain.h"
#include "modele/cuire_loop.h"
#include "modele/prise.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"

#define TEMPO_MIN 400           // en dixièmes, les bornes de la case
#define TEMPO_MAX 2400
#define NB_MESURES 4            // 1, 2, 4, 8 : par rang

static inline uint32_t umin(uint32_t a, uint32_t b) { return a < b ? a : b; }

static uint32_t trames_de(int centiemes) { return (uint32_t)centiemes * prise_freq() / 100u; }

// Ce que durent des mesures de quatre temps : « num » / tempo secondes, le tempo en
// dixièmes (num : 2 400 par mesure).
static uint32_t duree_trames(int mesures, int tempo)
{
    return (uint32_t)(((uint64_t)prise_freq() * 2400u * (unsigned)mesures + (unsigned)tempo / 2) / (unsigned)tempo);
}

static int duree_centiemes(int mesures, int tempo)
{
    return (240000 * mesures + tempo / 2) / tempo;
}

// La prise entière, en centièmes de seconde : le plus loin qu'aille END.
static int prise_au_plus(const son_t *s)
{
    int t = (int)((uint64_t)s->prise_trames * 100u / prise_freq());
    return t < reglage_max(R_REC_END) ? t : reglage_max(R_REC_END);
}

// ---------------------------------------------------------------------------
// La boucle

static bool tempo_au_depart(const son_t *s)
{
    return son_lire(s, R_LOOP_TEMPO) == REGLAGES[R_LOOP_TEMPO].depart
           && son_lire(s, R_LOOP_BARS) == REGLAGES[R_LOOP_BARS].depart;
}

uint32_t loop_tempo_su(const son_t *s)
{
    uint32_t milli = 0;
    if (prise_de(s) && prise_tempo(&milli, NULL))
        return milli;
    return tempo_au_depart(s) ? 0 : (uint32_t)son_lire(s, R_LOOP_TEMPO) * 100u;
}

// Combien de mesures fait cette longueur : à un tempo su, le compte le plus près ;
// sinon celui qui la met entre 80 et 160. Par rang.
static int compter_mesures(uint32_t longueur, uint32_t milli_su)
{
    int mieux = 0;
    uint64_t loin = 0;
    for (int k = 0; k < NB_MESURES; k++)
    {
        const uint64_t milli = 240000ull * (1u << k) * prise_freq() / longueur;
        const uint64_t vise = milli_su ? milli_su : 113137;     // au milieu de 80 et 160, en octaves
        // L'écart en octaves, sans logarithme : le plus grand sur le plus petit.
        const uint64_t e = milli > vise ? (milli << 16) / vise : (vise << 16) / (milli ? milli : 1);
        if (k == 0 || e < loin)
        {
            mieux = k;
            loin = e;
        }
    }
    return mieux;
}

void loop_lire(const son_t *s, loop_t *l)
{
    memset(l, 0, sizeof(*l));
    l->mesures = 1;
    const uint32_t total = s->prise_trames;
    if (s->source != SOURCE_PRISE || !total)
        return;
    const int tempo = son_lire(s, R_LOOP_TEMPO);
    l->fin = umin(trames_de(son_lire(s, R_REC_END)), total);
    l->fin = l->fin ? l->fin : 1;
    l->debut = umin(trames_de(son_lire(s, R_REC_START)), l->fin - 1);
    l->longueur = l->fin - l->debut;
    l->mesures = loi_mesures(son_lire(s, R_LOOP_BARS));
    // D'accord : au centième d'END près, et au dixième de TEMPO près.
    const uint32_t dite = duree_trames(l->mesures, tempo);
    const uint32_t ecart = dite > l->longueur ? dite - l->longueur : l->longueur - dite;
    l->juste = ecart <= prise_freq() / 100u + dite / (2u * (unsigned)tempo) + 1;
    if (l->juste)
    {
        l->longueur = dite;
        l->fin = umin(l->debut + dite, total);
        l->milli_bpm = (uint32_t)tempo * 100u;
        return;
    }
    // END au bout : la prise entière, jusqu'à sa dernière trame.
    if (son_lire(s, R_REC_END) >= prise_au_plus(s))
        l->fin = total;
    l->longueur = l->fin - l->debut;
    l->mesures = 1 << compter_mesures(l->longueur, loop_tempo_su(s));
    l->milli_bpm = (uint32_t)(240000ull * (unsigned)l->mesures * prise_freq() / l->longueur);
}

// Le tempo de la boucle est celui de la prise : le fichier le dit (« TEMP »), et
// TakoTakt DS s'en sert.
static void dire_le_tempo(void)
{
    loop_t l;
    uint32_t milli;
    uint16_t temps;
    loop_lire(son(), &l);
    if (!l.juste)
        return;
    prise_tempo(&milli, &temps);
    if (milli != l.milli_bpm || temps != 4 * l.mesures)
        prise_tempo_poser(l.milli_bpm, (uint16_t)(4 * l.mesures));
}

// ---------------------------------------------------------------------------
// Ce qu'un réglage entraîne

// START et END sur ces mesures, à ce tempo ; START recule si la fin de la prise
// l'y oblige. L'ordre garde START avant END en route.
static void poser_bornes(int debut, int mesures, int tempo)
{
    const int l = duree_centiemes(mesures, tempo), tout = prise_au_plus(son());
    if (debut + l > tout)
        debut = tout - l;
    if (debut < 0)
        return;                             // plus long que la prise : rien à caler
    if (debut < son_valeur(R_REC_START))
        son_regler(R_REC_START, debut);
    son_regler(R_REC_END, debut + l);
    son_regler(R_REC_START, debut);
}

// Le plus grand rang de mesures qui tient dans la prise à ce tempo ; −1 : aucun.
static int plus_de_mesures(int tempo)
{
    int k = NB_MESURES - 1;
    while (k >= 0 && duree_centiemes(1 << k, tempo) > prise_au_plus(son()))
        k--;
    return k;
}

static void suivre_tempo(void)
{
    int tempo = son_valeur(R_LOOP_TEMPO), rang = son_valeur(R_LOOP_BARS);
    int tient = plus_de_mesures(tempo);
    if (tient < 0)
    {
        // Pas même une mesure : le tempo s'arrête à celui où la prise en fait une.
        const int tout = prise_au_plus(son());
        tempo = tout ? (240000 + tout - 1) / tout : TEMPO_MAX;
        tempo = tempo > TEMPO_MAX ? TEMPO_MAX : tempo;
        son_regler(R_LOOP_TEMPO, tempo);
        tient = 0;
    }
    rang = rang > tient ? tient : rang;
    son_regler(R_LOOP_BARS, rang);
    poser_bornes(son_valeur(R_REC_START), 1 << rang, tempo);
}

static void suivre_mesures(void)
{
    const int tempo = son_valeur(R_LOOP_TEMPO), tient = plus_de_mesures(tempo);
    int rang = son_valeur(R_LOOP_BARS);
    // Au bout de ce qui tient : la case touchée de nouveau revient à une mesure.
    if (rang > tient)
        rang = tient <= 0 || son_avant(R_LOOP_BARS) == tient ? 0 : tient;
    son_regler(R_LOOP_BARS, rang);
    if (tient < 0)
        suivre_tempo();
    else
        poser_bornes(son_valeur(R_REC_START), 1 << rang, tempo);
}

static void suivre_fin(void)
{
    const int l = son_valeur(R_REC_END) - son_valeur(R_REC_START);
    int rang = son_valeur(R_LOOP_BARS);
    while (rang > 0 && (240000 << rang) / l > TEMPO_MAX)
        rang--;
    while (rang < NB_MESURES - 1 && (240000 << rang) / l < TEMPO_MIN)
        rang++;
    const int tempo = ((240000 << rang) + l / 2) / l;
    son_regler(R_LOOP_BARS, rang);
    son_regler(R_LOOP_TEMPO, borner(tempo, TEMPO_MIN, TEMPO_MAX));
    if (tempo < TEMPO_MIN || tempo > TEMPO_MAX)
        poser_bornes(son_valeur(R_REC_START), 1 << rang, borner(tempo, TEMPO_MIN, TEMPO_MAX));
}

static int compte_de(int coupes) { return 4 << borner(coupes, 0, 2); }

static void suivre_coupes(int id)
{
    const int coupes = son_valeur(R_LOOP_CUTS), mode = son_valeur(R_SLICE_MODE);
    if (id == R_LOOP_CUTS)
    {
        // Coupé aux attaques par SLICE : CUTS reprend la main.
        if (coupes != LOOP_COUPES_HITS && mode == SLICE_HITS)
            son_regler(R_SLICE_MODE, SLICE_OFF);
        son_regler(R_SLICE_COUNT, coupes == LOOP_COUPES_HITS ? TRANCHES_MAX : compte_de(coupes));
    }
    else if (id == R_SLICE_MODE)
    {
        if (mode == SLICE_HITS)
            son_regler(R_LOOP_CUTS, LOOP_COUPES_HITS);
        else if (coupes == LOOP_COUPES_HITS)
        {
            const int n = son_valeur(R_SLICE_COUNT), c = n <= 4 ? 0 : n <= 8 ? 1 : 2;
            son_regler(R_LOOP_CUTS, c);
            son_regler(R_SLICE_COUNT, compte_de(c));
        }
    }
    else if (coupes != LOOP_COUPES_HITS)
    {
        // COUNT va de 4 en 8 et en 16, dans le sens où on le pousse.
        const int n = son_valeur(R_SLICE_COUNT), ici = compte_de(coupes);
        const int c = n == ici ? coupes : borner(n > ici ? (n > 8 ? 2 : coupes + 1) : (n <= 4 ? 0 : coupes - 1), 0, 2);
        son_regler(R_LOOP_CUTS, c);
        son_regler(R_SLICE_COUNT, compte_de(c));
    }
}

// Vrai : la boucle a bougé, ou son compte de mesures.
static bool entrainer(int id)
{
    loop_t l;
    switch (id)
    {
        case R_LOOP_TEMPO:
            suivre_tempo();
            break;
        case R_LOOP_BARS:
            suivre_mesures();
            break;
        case R_REC_START:
        {
            // La boucle glisse, à la durée que disent TEMPO et BARS.
            const int tempo = son_valeur(R_LOOP_TEMPO), mesures = loi_mesures(son_valeur(R_LOOP_BARS));
            if (duree_centiemes(mesures, tempo) <= prise_au_plus(son()))
                poser_bornes(son_valeur(R_REC_START), mesures, tempo);
            else
                suivre_fin();
            break;
        }
        case R_REC_END:
            suivre_fin();
            break;
        case R_LOOP_CUTS:
        case R_SLICE_MODE:
        case R_SLICE_COUNT:
            suivre_coupes(id);
            return false;
        case R_AUCUN:
            // Un son qui revient (l'historique, un fichier) : son tempo avec lui.
            loop_lire(son(), &l);
            return type_choisi(son()) && l.juste && !tempo_au_depart(son());
        default:
            return false;
    }
    // LOOP AT ne sert pas ici, mais reste entre START et END, comme son_borner le veut.
    son_regler(R_REC_LOOP_AT, son_valeur(R_REC_LOOP_AT));
    return true;
}

static bool en_calage;                      // loop_caler pose les quatre réglages lui-même

bool loop_caler(uint32_t milli_bpm, uint32_t debut, int mesures)
{
    const son_t *s = son();
    const int tout = prise_au_plus(s);
    loop_t l;
    // Entendu au double, ou à la moitié : les mêmes mesures, comptées autrement.
    for (; milli_bpm > TEMPO_MAX * 100u; milli_bpm /= 2)
        mesures /= 2;
    for (; milli_bpm && milli_bpm < TEMPO_MIN * 100u; milli_bpm *= 2)
        mesures *= 2;
    const int tempo = (int)((milli_bpm + 50) / 100);
    loop_lire(s, &l);
    if (!milli_bpm || !l.milli_bpm)
        return false;
    int rang = 0;
    while (rang < NB_MESURES - 1 && 1 << rang < mesures)
        rang++;
    if (!mesures)
        rang = compter_mesures(l.longueur, milli_bpm);
    while (rang >= 0 && duree_centiemes(1 << rang, tempo) > tout)
        rang--;
    if (rang < 0)
        return false;
    const bool seul = !son_geste_en_cours();
    if (seul)
        son_geste_debut();
    // Les quatre d'un coup : aucun n'entraîne les autres en route. (START : le centième
    // d'avant, celui d'où vient cette trame si elle en vient.)
    en_calage = true;
    son_regler(R_LOOP_TEMPO, tempo);
    son_regler(R_LOOP_BARS, rang);
    poser_bornes((int)((uint64_t)(debut + 1) * 100u / prise_freq()), 1 << rang, tempo);
    son_regler(R_REC_LOOP_AT, son_valeur(R_REC_LOOP_AT));
    en_calage = false;
    dire_le_tempo();
    if (seul)
        son_geste_fin();
    return true;
}

void loop_compter(void)
{
    loop_t l;
    son_t s = *son();
    loop_lire(&s, &l);
    if (!l.milli_bpm || l.juste)
        return;
    int rang = 0;
    while (1 << rang < l.mesures)
        rang++;
    son_ecrire(&s, R_LOOP_TEMPO, (int)((l.milli_bpm + 50) / 100));
    son_ecrire(&s, R_LOOP_BARS, rang);
    if (memcmp(&s, son(), sizeof(s)))
        son_remettre(&s);
}

// ---------------------------------------------------------------------------
// Les tranches

int loop_tranches(const son_t *s, uint32_t bords[TRANCHES_MAX + 1])
{
    loop_t l;
    loop_lire(s, &l);
    if (!l.milli_bpm)
        return 0;
    // Une tranche d'un centième de seconde au moins, comme celles du sampler.
    const uint32_t mini = umin(prise_freq() / 100u, l.fin - l.debut);
    const bool hits = son_lire(s, R_LOOP_CUTS) == LOOP_COUPES_HITS;
    uint32_t autres[TRANCHES_MAX + 1];
    int m = 0;
    if (s == son() && prise_de(s) && prise_coupes_retouchees())
        m = prise_tranches(autres);
    else if (hits && prise_de(s))
        m = prise_decouper(SLICE_HITS, son_lire(s, R_SLICE_COUNT), autres);
    int n = 1;
    bords[0] = l.debut;
    if (m || hits)
    {
        // Leurs coupes, entre les bords de la boucle.
        for (int k = 1; k < m; k++)
            if (autres[k] >= bords[n - 1] + mini && autres[k] + mini <= l.fin)
                bords[n++] = autres[k];
    }
    else
    {
        // Des parts égales des mesures, à la trame.
        const int parts = compte_de(son_lire(s, R_LOOP_CUTS));
        for (int k = 1; k < parts; k++)
        {
            const uint32_t ou = l.debut + (uint32_t)(((uint64_t)l.longueur * (unsigned)k + (unsigned)parts / 2) / (unsigned)parts);
            if (ou > bords[n - 1] && ou < l.fin)
                bords[n++] = ou;
        }
    }
    bords[n] = l.fin;
    return n;
}

int loop_suivi(const son_t *s)
{
    const int suivi = son_lire(s, R_LOOP_FOLLOW);
    return suivi == LOOP_STRETCH && !labo_est_forte() ? LOOP_SLICES : suivi;
}

static int pitch_cuit;

int loop_pitch_cuit(void)
{
    return pitch_cuit;
}

void cuire_loop(cuisson_t *c)
{
    if (c->son == son() && !en_calage && entrainer(c->id))
        dire_le_tempo();
    pitch_cuit = son_lire(c->son, R_PLAY_PITCH);
    uint32_t bords[TRANCHES_MAX + 1];
    const int n = loop_tranches(c->son, bords);
    if (n < 1 || bords[n] > c->trames)
        return;
    // La touche de la première : ROOT, comme prise_tranche_note. PITCH est dans la
    // racine : la même touche, lue plus haut ou plus bas, sans rien rééchantillonner.
    const int touche = borner(son_lire(c->son, R_REC_ROOT), 0, 128 - n);
    sample_t *s = c->sample;
    s->nb_zones = (uint8_t)n;
    s->cycle = s->nb_cycles = 0;
    for (int k = 0; k < n; k++)
    {
        s->zones[k] = (sample_zone_t){ .ech = c->jouee + (c->envers ? c->trames - bords[k + 1] : bords[k]),
                                       .tete = bords[k + 1] - bords[k],
                                       .racine = (uint8_t)borner(touche + k - pitch_cuit, 0, 127),
                                       .derniere = (uint8_t)(k == n - 1 ? 127 : touche + k) };
        c->bords[k] = bords[k];
    }
    c->bords[n] = bords[n];
    *c->nb_tranches = n;
}

void nuage_loop(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    if (loop_suivi(s) != LOOP_STRETCH)
        return;
    // Un nuage réglé dans GRAIN garde ses grains. Sinon des grains courts et serrés :
    // un coup reste un coup, et le son se retrouve à la vitesse où il a été pris.
    if (bloc[G_LECTURE] != LECTURE_GRAINS)
    {
        grain_defaut(bloc);
        while (bloc[G_TAILLE] > 0 && grain_taille_dms(bloc[G_TAILLE]) > 500)
            bloc[G_TAILLE]--;
        while (bloc[G_DENSITE] < grain_borne(G_DENSITE) && grain_densite_c(bloc[G_DENSITE]) < 5000)
            bloc[G_DENSITE]++;
    }
    // La tête va à la vitesse du son, que le tempo multiplie (jeu_loop_bloc, et
    // TakoTakt DS d'après le tempo du fichier) : la hauteur ne bouge pas.
    bloc[G_VITESSE] = 150;
    bloc[G_GEL] = 0;
    bloc[G_SUIVRE] = 1;
}
