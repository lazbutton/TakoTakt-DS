// TakoTakt Lab, essais : l'historique et X tenu (fiche L15).
//
//   make historique && ./historique          (./historique 40 : plus de graines)
//
// Revenir à chaque geste rend le son d'alors, à l'octet ; X tenu passe au son de
// départ et en revient sans clic, avec les voix de chacun ; une prise suit.

#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/mouvement.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"

static uint32_t graine = 1;
static int tirer(int n) { return (int)((hasard_suivant(&graine) >> 8) % (uint32_t)n); }

// Un réglage au hasard, à une autre valeur si possible ; pas ceux du micro.
static void regler_au_hasard(void)
{
    int id = tirer(R_MICRO_LENGTH), min = son_min(son(), id), max = son_max(son(), id);
    son_regler(id, min + tirer(max - min + 1));
}

static void demarrer(void)
{
    labo_init();
    labo_muet(false);
    rendu_oublier();
    phrase_arreter();
    phrase_essai(false);
    labo_silence();
    mouvement_placer(0);
    son_demarrer();
}

static const char *ligne(int k)
{
    static char texte[4][HISTORIQUE_TEXTE + 16];
    static int i;
    char quoi[HISTORIQUE_TEXTE];
    const char *ou;
    historique_ligne(k, quoi, &ou);
    i = (i + 1) % 4;
    snprintf(texte[i], sizeof(texte[i]), "%s|%s", quoi, ou);
    return texte[i];
}
#define LIGNE(k, attendu) VERIFIER(!strcmp(ligne(k), attendu), "ligne %d : « %s », attendu « %s »", k, ligne(k), attendu)

// Le moteur joue ce son : le patch, la pile.
static bool moteur_joue(const son_t *s)
{
    const pile_t *q = &S.pistes[PISTE_LABO].pile_reglee;
    bool pile = son_lire(s, R_STACK_ON) != 0;
    return !memcmp(synthe_lire_patch(PISTE_LABO), &s->patch, sizeof(patch_t))
           && (q->voix != 0) == pile && (!pile || (q->voix == son_lire(s, R_STACK_VOICES) && q->ecart == son_lire(s, R_STACK_DETUNE)));
}

// ---------------------------------------------------------------------------

#define GESTES 200

// Le même son : le nom, la source, chaque réglage, sauf PLAY et le micro (ils ne
// marquent pas le son).
static bool meme_a_play_pres(const son_t *a, const son_t *b)
{
    for (int id = 0; id < NB_REGLAGES; id++)
        if (!reglage_de_play(id) && !reglage_du_micro(id) && son_lire(a, id) != son_lire(b, id))
            return false;
    return a->source == b->source;
}

static void essai_deux_cents(int graines)
{
    banc_titre("200 gestes au hasard, revenir à chacun : le son d'alors, à l'octet");
    static son_t etats[GESTES + 1];
    int retours = 0;
    for (int g = 1; g <= graines; g++)
    {
        graine = (uint32_t)g * 7919u;
        demarrer();
        if (g % 2 == 0)
        {
            VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "une prise");
        }
        son_t d = *son();
        const uint32_t version = prise_version();
        int n = 0;
        etats[0] = d;
        labo_note_on(57, 100);
        while (n < GESTES)
        {
            // Un geste : un à douze réglages (plus que n'en note un geste).
            son_geste_debut();
            for (int k = 1 + (tirer(3) ? tirer(3) : tirer(12)); k > 0; k--)
                regler_au_hasard();
            int avant = historique_changements();
            son_geste_fin();
            if (historique_changements() == avant)
                continue;                   // tout était revenu
            etats[++n] = *son();
            if (n % 50)
                continue;
            // Chaque ligne, dans le désordre, puis Now.
            int lignes = historique_nb_lignes(), gardes = n < HISTORIQUE_MAX ? n : HISTORIQUE_MAX;
            VERIFIER(lignes == gardes + 2 && historique_changements() == n, "%d lignes après %d gestes, %d changements", lignes, n,
                     historique_changements());
            for (int k = 0; k < lignes; k++)
            {
                int l = (k * 37 + 5) % lignes;
                VERIFIER(historique_revenir(l) && historique_ici() == l, "revenir à la ligne %d : %d", l, historique_ici());
                const son_t *voulu = l == 0 ? &etats[n] : l == lignes - 1 ? &d : &etats[n - l];
                VERIFIER(!memcmp(son(), voulu, sizeof(son_t)), "graine %d, geste %d, ligne %d : un autre son", g, n, l);
                VERIFIER(moteur_joue(son()), "ligne %d : le moteur joue autre chose", l);
                VERIFIER(historique_changements() == (l == lignes - 1 ? 0 : n - l), "ligne %d : %d changements", l,
                         historique_changements());
                // (Une coupe d'un KIT posée à la main n'est pas un réglage : elle reste, et
                // le départ n'est plus tout à fait lui. Seule elle change la prise ici.)
                VERIFIER(son_modifie() == (!meme_a_play_pres(son(), &d) || prise_version() != version), "ligne %d : EDITED", l);
                VERIFIER(historique_nb_lignes() == lignes, "revenir n'ajoute ni n'ôte de ligne");
                retours++;
                int16_t bloc[2 * BLOC];
                labo_bloc(bloc);
            }
            VERIFIER(historique_revenir(0) && !memcmp(son(), &etats[n], sizeof(son_t)), "Now : le dernier son");
        }
    }
    printf("  %d retours, %d octets de moments\n", retours, (int)(HISTORIQUE_MAX * sizeof(son_t)));
}

static void essai_coupe(void)
{
    banc_titre("un geste après un retour coupe la suite ; 64 gestes au plus, le départ toujours");
    demarrer();
    son_t d = *son(), s[8];
    s[0] = d;
    for (int k = 1; k < 8; k++)
    {
        son_regler(P_COUPURE, 60 + k);
        s[k] = *son();
    }
    VERIFIER(historique_nb_lignes() == 9, "%d lignes", historique_nb_lignes());
    historique_revenir(3);                  // avant le 5e geste : quatre
    VERIFIER(!memcmp(son(), &s[4], sizeof(son_t)) && historique_changements() == 4, "avant le 5e geste");
    son_regler(P_RESO, 99);
    VERIFIER(historique_nb_lignes() == 7 && historique_ici() == 0 && historique_changements() == 5, "la suite coupée : %d lignes",
             historique_nb_lignes());
    LIGNE(1, "RESO 20 > 99|FILTER");
    historique_revenir(1);
    VERIFIER(!memcmp(son(), &s[4], sizeof(son_t)), "avant ce geste : le son du retour");
    historique_revenir(6);
    VERIFIER(!memcmp(son(), &d, sizeof(son_t)) && !son_modifie(), "le départ, plus EDITED");
    son_regler(P_VOLUME, 50);
    VERIFIER(historique_nb_lignes() == 3 && historique_changements() == 1, "un geste depuis le départ : il ne reste que lui");
    VERIFIER(!historique_revenir(3) && !historique_revenir(-1), "pas de telle ligne");

    // Au-delà de 64 : le plus ancien s'en va, le départ reste.
    demarrer();
    for (int k = 0; k < 100; k++)
        son_regler(P_COUPURE, k % 2 ? 61 + k : 1 + k);
    VERIFIER(historique_nb_lignes() == HISTORIQUE_MAX + 2 && historique_changements() == 100, "%d lignes, %d changements",
             historique_nb_lignes(), historique_changements());
    historique_revenir(HISTORIQUE_MAX);
    VERIFIER(historique_changements() == 36 && son_valeur(P_COUPURE) == 96, "la plus ancienne ligne : %d changements, %d",
             historique_changements(), son_valeur(P_COUPURE));
    LIGNE(HISTORIQUE_MAX + 1, "Pad chaud loaded|START");
    historique_revenir(HISTORIQUE_MAX + 1);
    VERIFIER(!memcmp(son(), &d, sizeof(son_t)) && historique_changements() == 0, "le départ après 100 gestes");
    historique_revenir(0);
    VERIFIER(historique_changements() == 100 && son_valeur(P_COUPURE) == 160 - 33, "Now de nouveau : %d", son_valeur(P_COUPURE));

    // Un geste encore ouvert : il finit, et la ligne demandée est la même.
    demarrer();
    son_regler(P_COUPURE, 70);
    son_regler(P_COUPURE, 80);
    son_geste_debut();
    son_regler(P_RESO, 90);
    historique_revenir(1);                  // celle du 80
    VERIFIER(son_valeur(P_COUPURE) == 70 && son_valeur(P_RESO) == 20, "sous un geste ouvert : %d, %d", son_valeur(P_COUPURE),
             son_valeur(P_RESO));
    VERIFIER(historique_nb_lignes() == 5, "le geste ouvert a sa ligne");
}

static void essai_lignes(void)
{
    banc_titre("les lignes : les textes de la planche, et les autres");
    demarrer();
    son_regler(P_COUPURE, 65);
    son_regler(R_STACK_ON, 1);
    son_regler(R_STACK_VOICES, 5);
    son_regler(R_SPACE_ON, 1);
    LIGNE(0, "Now|");
    LIGNE(1, "SPACE On|PUSH");
    LIGNE(2, "STACK Voices 3 > 5|PUSH");
    LIGNE(3, "STACK On|PUSH");
    char x[TEXTE_CASE], attendu[64];
    reglage_texte_case(P_COUPURE, 65, x);
    snprintf(attendu, sizeof(attendu), "CUTOFF 552 > %s|FILTER", x);
    LIGNE(4, attendu);
    LIGNE(5, "Pad chaud loaded|START");
    char vers[HISTORIQUE_TEXTE];
    historique_vers(4, vers);
    VERIFIER(!strcmp(vers, "Before cutoff"), "où mène la ligne : %s", vers);
    historique_vers(5, vers);
    VERIFIER(!strcmp(vers, "The start"), "la dernière : %s", vers);
    historique_vers(0, vers);
    VERIFIER(!strcmp(vers, "Now"), "la première : %s", vers);

    demarrer();
    son_regler(P_FORME1, 1);
    LIGNE(1, "WAVE 1 Saw > Square|OSC");
    son_regler(P_PAN, 52);
    LIGNE(1, "PAN Center > L 12|AMP");
    son_regler(P_PAN, 50);
    LIGNE(1, "PAN L 12 > L 14|AMP");
    son_regler(R_MOTION_1_TO, 1);
    LIGNE(1, "MOTION 1 to Cutoff > Pan|PUSH");
    son_regler(R_PLAY_TEMPO, 120);
    LIGNE(1, "TEMPO 90 > 120|PLAY");
    son_regler(R_EXPORT_LOOP, 1);
    LIGNE(1, "LOOP 4.0 > 2.0 s|EXPORT");
    son_regler(P_UNISSON, 1);
    LIGNE(1, "UNISON 1 voice > 2 voices|MIX");
    son_regler(R_SPACE_ON, 1);
    son_regler(R_SPACE_ON, 0);
    LIGNE(1, "SPACE Off|PUSH");
    son_geste_debut();
    son_regler(R_STACK_ON, 1);
    son_regler(R_STACK_VOICES, 5);
    son_geste_fin();
    LIGNE(1, "STACK On, voices|PUSH");
    // Un carré de graphe : le réglage qui a le plus bougé d'abord.
    son_geste_debut();
    son_regler(P_COUPURE, 62);
    son_regler(P_RESO, 70);
    son_geste_fin();
    LIGNE(1, "RESO 20 > 70, CUTOFF|FILTER");
    son_geste_debut();
    son_regler(P_AA, 0);
    son_regler(P_AD, 10);
    son_regler(P_AS, 127);
    son_geste_fin();
    VERIFIER(strstr(ligne(1), ", +2|ENV") != NULL, "trois réglages d'un coup : %s", ligne(1));
    // Aucun texte ne déborde ni n'est vide, pour tout réglage.
    for (int id = 0; id < R_MICRO_LENGTH; id++)
    {
        demarrer();
        int min = son_min(son(), id), max = son_max(son(), id);
        // Ce qui n'a qu'une valeur pour ce son ne fait pas de ligne : le type tant qu'un
        // seul est livré, la prise choisie, le coup d'un kit (les types, fiche T00).
        if (min == max)
        {
            VERIFIER(id == R_TYPE || id == R_NOTE_TAKE || id == R_KIT_HIT, "réglage %d : une seule valeur", id);
            continue;
        }
        son_regler(id, son_valeur(id) == max ? min : max);
        const char *t = ligne(1);
        VERIFIER(historique_nb_lignes() == 3 && strlen(t) > 4 && strlen(t) < HISTORIQUE_TEXTE && t[strlen(t) - 1] != '|',
                 "réglage %d : « %s »", id, t);
        VERIFIER(k_largeur(F_TEXTE, strtok((char *)t, "|")) < 190, "réglage %d : %d pixels", id, k_largeur(F_TEXTE, t));
    }
}

static void essai_ce_qui_reste(void)
{
    banc_titre("le micro et le nom ne sont pas de l'historique ; enregistré, EDITED, ce qu'on perdrait");
    demarrer();
    VERIFIER(son_regler(R_MICRO_GAIN, 3), "le gain du micro");
    VERIFIER(historique_nb_lignes() == 2 && !son_modifie() && historique_changements() == 0, "un réglage du micro ne change pas le son");
    son_geste_debut();
    son_regler(R_MICRO_LENGTH, 2);
    son_regler(P_COUPURE, 70);
    son_geste_fin();
    LIGNE(1, "CUTOFF 552 > 918 Hz|FILTER");
    son_nommer("Aurora");
    son_regler(R_MICRO_LENGTH, 0);
    historique_revenir(1);
    VERIFIER(son_valeur(P_COUPURE) == 60 && !strcmp(son()->nom, "Aurora") && son_valeur(R_MICRO_LENGTH) == 0
             && son_valeur(R_MICRO_GAIN) == 3, "revenir garde le nom et le micro : %s, %d", son()->nom, son_valeur(R_MICRO_LENGTH));
    VERIFIER(!son_modifie(), "comme au départ : plus EDITED");

    char noms[40];
    demarrer();
    VERIFIER(historique_a_perdre(noms, sizeof(noms), 30) == 0 && !noms[0], "rien à perdre");
    son_regler(P_COUPURE, 65);
    son_regler(R_STACK_VOICES, 5);
    son_regler(R_SPACE_ON, 1);
    int n = historique_a_perdre(noms, sizeof(noms), 30);
    VERIFIER(n == 3 && !strcmp(noms, "Cutoff, Stack, Space."), "la planche : %d, « %s »", n, noms);
    VERIFIER(historique_a_perdre(NULL, 0, 0) == 3, "sans les noms");
    son_regler(R_STACK_ON, 1);
    son_regler(R_STACK_DETUNE, 30);
    n = historique_a_perdre(noms, sizeof(noms), 30);
    VERIFIER(n == 5 && !strcmp(noms, "Cutoff, Stack, Space."), "un module se dit une fois : %d, « %s »", n, noms);
    son_regler(P_FR, 90);
    son_regler(P_LFO_VITESSE, 90);
    n = historique_a_perdre(noms, sizeof(noms), 30);
    VERIFIER(n == 7 && strlen(noms) <= 30 && strstr(noms, ", +"), "trop : on compte : %d, « %s »", n, noms);
    // Enregistré : c'est à lui qu'on compare.
    son_marquer(false);
    VERIFIER(historique_a_perdre(noms, sizeof(noms), 30) == 0, "enregistré : rien à perdre");
    historique_revenir(1);
    VERIFIER(son_modifie() && historique_a_perdre(noms, sizeof(noms), 30) == 1, "revenu avant : un autre son que le fichier");
    historique_revenir(0);
    VERIFIER(!son_modifie(), "revenu à ce qui est enregistré");
    historique_revenir(historique_nb_lignes() - 1);
    VERIFIER(son_modifie() && historique_a_perdre(noms, sizeof(noms), 30) == 7, "le départ non plus n'est pas le fichier");
    // PLAY fait une ligne, sans marquer le son : rien ne se perd.
    demarrer();
    son_regler(R_PLAY_PHRASE, PHRASE_BASS);
    VERIFIER(historique_changements() == 1 && historique_a_perdre(NULL, 0, 0) == 0 && !son_modifie(), "la phrase n'est pas le son");
    son_regler(P_COUPURE, 70);
    son_regler(R_PLAY_TEMPO, 120);
    historique_revenir(2);
    VERIFIER(!son_modifie() && son_valeur(R_PLAY_PHRASE) == PHRASE_BASS && son_valeur(R_PLAY_TEMPO) == 90,
             "revenu avant la coupure, la phrase seule changée : pas EDITED");
    // Tout, au hasard : jamais hors du tampon.
    for (int k = 0; k < 300; k++)
    {
        regler_au_hasard();
        char petit[24];
        n = historique_a_perdre(noms, sizeof(noms), 30);
        historique_a_perdre(petit, sizeof(petit), 100);
        VERIFIER(strlen(noms) <= 31 && (n == 0 || noms[strlen(noms) - 1] == '.'), "« %s »", noms);
    }
}

// ---------------------------------------------------------------------------
// Une prise

// Le sample cuit, tel que le lirait le synthé : une empreinte.
static uint32_t empreinte(void)
{
    const sample_t *s = &S.pistes[PISTE_LABO].sample;
    if (!s->nb_zones)
        return 0;
    const sample_zone_t *z = &s->zones[0];
    uint32_t h = z->tete * 31u + z->boucle * 17u + z->racine * 7u + (uint32_t)z->centiemes;
    for (uint32_t i = 0; i < z->tete + z->boucle; i++)
        h = h * 16777619u ^ (uint16_t)z->ech[i];
    return h | 1;
}

static void essai_prise(void)
{
    banc_titre("une prise : KEEP repart de zéro, chaque moment et X rejouent sa coupe, à l'octet");
    demarrer();
    son_regler(P_COUPURE, 90);
    VERIFIER(empreinte() == 0, "des oscillateurs");
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "KEEP");
    VERIFIER(historique_nb_lignes() == 2 && historique_changements() == 0 && !son_modifie(), "l'historique repart de la prise");
    LIGNE(1, "Take 1 kept|START");
    uint32_t e[40], depart = empreinte();
    VERIFIER(depart != 0, "la prise se joue");
    int n = 0;
    graine = 77;
    e[0] = depart;
    while (n < 39)
    {
        int id = R_REC_START + tirer(8), min = son_min(son(), id), max = son_max(son(), id);
        int avant = historique_changements();
        son_regler(id, min + tirer(max - min + 1));
        if (historique_changements() != avant)
            e[++n] = empreinte();
    }
    for (int k = 0; k < 41; k++)
    {
        int l = k * 17 % 41;
        historique_revenir(l);
        uint32_t voulu = l == 40 ? depart : e[n - l];
        VERIFIER(empreinte() == voulu, "ligne %d : une autre coupe", l);
        historique_ecouter_depart(true);
        VERIFIER(empreinte() == depart, "X : la prise telle que gardée");
        historique_ecouter_depart(false);
        VERIFIER(empreinte() == voulu, "X lâché : une autre coupe");
    }
    // Une autre prise : la sienne, et son historique à elle.
    VERIFIER(essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_SON)), "une autre");
    uint32_t autre = empreinte();
    VERIFIER(autre != depart && historique_nb_lignes() == 2, "une autre prise, un autre historique");
    son_regler(R_REC_REVERSE, 1);
    historique_ecouter_depart(true);
    VERIFIER(empreinte() == autre, "X : celle-ci");
    historique_ecouter_depart(false);
    // Puis un son d'usine : plus de prise, à aucun moment.
    son_t s;
    son_usine(&s, 3);
    son_charger(&s, "Super scie loaded");
    son_regler(P_COUPURE, 30);
    historique_revenir(1);
    VERIFIER(empreinte() == 0 && son()->source == SOURCE_OSC, "les oscillateurs");
    // Sous X, START passe LOOP AT : le son reste dans ses bornes.
    essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
    historique_ecouter_depart(true);
    son_regler(R_REC_START, son_valeur(R_REC_END) - 3);
    son_t t = *son();
    son_borner(&t);
    VERIFIER(!memcmp(&t, son(), sizeof(t)), "hors de ses bornes sous X");
    historique_ecouter_depart(false);
}

// ---------------------------------------------------------------------------
// X tenu : ce qu'on entend

#define TRAMES 4096
static int16_t A[2 * TRAMES], B[2 * TRAMES];

static void rendre(int16_t *s, int trames)
{
    for (int i = 0; i < trames; i += BLOC)
        labo_bloc(s + 2 * i);
}

static void jeter(int ms)
{
    int16_t b[2 * BLOC];
    for (int i = 0; i < ms * 33 / 32; i++)
        labo_bloc(b);
}

// La plus forte cassure de l'onde : sa dérivée seconde.
static int cassure(const int16_t *s, int de, int a)
{
    int pire = 0;
    for (int i = de < 2 ? 2 : de; i < a; i++)
        for (int c = 0; c < 2; c++)
        {
            int d = s[2 * i + c] - 2 * s[2 * i - 2 + c] + s[2 * i - 4 + c];
            pire = abs(d) > pire ? abs(d) : pire;
        }
    return pire;
}

static void accord(bool tenu)
{
    static const uint8_t N[3] = { 45, 52, 60 };
    for (int i = 0; i < 3; i++)
    {
        if (tenu)
            labo_note_on(N[i], 100);
        else
            labo_note_off(N[i]);
    }
}

static void essai_meme_son(void)
{
    banc_titre("X sur un son qui n'a pas changé : rien ne s'entend, à l'octet (sous MOTION, à un centième)");
    static const int16_t SONS[][8] =
    {
        { R_AUCUN },
        { R_STACK_ON, 1, R_MOTION_ON, 1, R_AUCUN },
        { R_CHORUS_ON, 1, R_SPACE_ON, 1, R_TONE_ON, 1, R_AUCUN },
        { P_ECHO, 127, R_PLAY_TEMPO, 40, P_LFO_FILTRE, 60, R_AUCUN },   // l'écho le plus long : tout le tampon
        { P_JEU, 1, P_UNISSON, 3, P_GLISSE, 60, R_AUCUN },
    };
    for (unsigned k = 0; k < sizeof(SONS) / sizeof(SONS[0]); k++)
    {
        for (int x = 0; x < 2; x++)
        {
            demarrer();
            son_t s = *son();
            for (int i = 0; SONS[k][i] != R_AUCUN; i += 2)
                son_ecrire(&s, SONS[k][i], SONS[k][i + 1]);
            son_charger(&s, "essai");
            accord(true);
            jeter(1500);
            int16_t *sortie = x ? B : A;
            for (int m = 0; m < 4; m++)
            {
                if (x)
                    historique_ecouter_depart(m % 2 == 0);
                // La seconde fois, au milieu du fondu.
                rendre(sortie + 2 * m * (TRAMES / 4), TRAMES / 4);
            }
            accord(false);
        }
        int ecart = 0, crete = 0;
        for (int i = 0; i < 2 * TRAMES; i++)
        {
            ecart = abs(A[i] - B[i]) > ecart ? abs(A[i] - B[i]) : ecart;
            crete = abs(A[i]) > crete ? abs(A[i]) : crete;
        }
        // Sous MOTION, le pano et le niveau bougent sans cesse et le synthé les
        // suit avec un léger retard, que X rattrape : un centième, dans le fondu.
        VERIFIER(crete > 1000 && ecart <= (k == 1 ? crete / 100 : 0), "son %u : X s'entend (%d sur %d)", k, ecart, crete);
    }
}

static void essai_clic(void)
{
    banc_titre("X, à l'aller et au retour : pas de clic, quel que soit l'écart des deux sons");
    // Des sons sans arête (triangles, sinus, filtrés) : un saut s'y verrait.
    static const char *const DOUX[] = { "Pad chaud", "Sub", "Flûte", "Orgue", "Pad octave", "Brume", "Theremin", "Vibraphone" };
    double pire = 0;
    int cas = 0;
    graine = 5;
    for (int k = 0; k < 160; k++)
    {
        demarrer();
        son_t s;
        son_usine(&s, prereglage_nomme(DOUX[tirer(8)]));
        son_ecrire(&s, P_FORME1, 2 + tirer(2));
        son_ecrire(&s, P_FORME2, 2 + tirer(2));
        son_ecrire(&s, P_AA, 0);
        son_ecrire(&s, P_AS, 100);
        son_ecrire(&s, P_BRUIT, 0);
        son_ecrire(&s, P_ECHO, tirer(2) * 100);
        // L'écho le plus long, une seconde : l'attaque de l'accord n'y revient
        // qu'entre deux mesures.
        son_ecrire(&s, R_PLAY_TEMPO, 40);
        son_charger(&s, "essai");
        son_regler(P_VOLUME, 60 + tirer(68));
        son_regler(P_PAN, tirer(128));
        son_regler(P_COUPURE, 40 + tirer(36));
        son_regler(P_FORME1, 2 + tirer(2));
        son_regler(P_DEMITONS, 12 + tirer(25));
        son_regler(P_UNISSON, tirer(4));
        if (tirer(2))
            son_regler(R_STACK_ON, 1);
        if (tirer(3) == 0)
            son_regler(R_TONE_ON, 1);
        if (tirer(3) == 0)
            son_regler(R_CHORUS_ON, 1);
        accord(true);
        jeter(395 + tirer(10));
        for (int sens = 0; sens < 2; sens++)
        {
            rendre(A, TRAMES / 2);
            historique_ecouter_depart(sens == 0);
            rendre(A + TRAMES, TRAMES / 2);         // le fondu, et ce qui le suit
            jeter(150);
            rendre(B, TRAMES);
            int avant = cassure(A, 0, TRAMES / 2), apres = cassure(B, 0, TRAMES);
            int la = cassure(A, TRAMES / 2 - 2, TRAMES);
            int borne = avant > apres ? avant : apres;
            double r = (double)la / (borne + 20);
            pire = r > pire ? r : pire;
            VERIFIER(r < 1.6, "cas %d, sens %d : une cassure de %d, %d avant et %d après", k, sens, la, avant, apres);
            cas++;
        }
        accord(false);
    }
    printf("  %d passages, la pire cassure %.2f fois celle des deux sons\n", cas, pire);
}

// L'écho garde le fondu, pas un saut : la cassure de sa première répétition.
static void essai_clic_echo(void)
{
    banc_titre("X : la première répétition de l'écho n'a pas de clic non plus");
    int avant = 0, apres = 0, la = 0;
    for (int k = 0; k < 12; k++)                    // à autant de phases de la note
    {
        demarrer();
        son_t s;
        son_usine(&s, prereglage_nomme("Sub"));
        son_ecrire(&s, P_ECHO, 127);
        son_ecrire(&s, P_VOLUME, 90);
        son_ecrire(&s, R_PLAY_TEMPO, 40);           // une seconde
        son_charger(&s, "essai");
        son_regler(P_VOLUME, 40);
        labo_note_on(45, 60);
        jeter(1300 + k);
        rendre(B, TRAMES);
        int c = cassure(B, 0, TRAMES);
        avant = c > avant ? c : avant;
        historique_ecouter_depart(true);
        jeter(300);
        rendre(B, TRAMES);                          // le son seul, l'écho pas encore
        c = cassure(B, 0, TRAMES);
        jeter(1000 - 300 - 125 - 60);
        rendre(A, TRAMES);                          // la répétition du passage
        int r = cassure(A, 0, TRAMES);
        la = r > la ? r : la;
        jeter(300);
        rendre(B, TRAMES);                          // le son et son écho, sans passage
        r = cassure(B, 0, TRAMES);
        c = r > c ? r : c;
        apres = c > apres ? c : apres;
        historique_ecouter_depart(false);
    }
    printf("  %d, contre %d et %d\n", la, avant, apres);
    VERIFIER(la < (avant > apres ? avant : apres) * 3 / 2, "un clic une répétition plus tard : %d, %d avant et %d après", la, avant,
             apres);
}

static int voix_de(int note)
{
    int n = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        n += S.voix[i].etat == VOIX_TENUE && S.voix[i].note == note;
    return n;
}

static void essai_voix(void)
{
    banc_titre("X sous des notes tenues : les voix de chaque son, aucune note sans fin");
    demarrer();
    son_t s = *son();
    son_ecrire(&s, P_AA, 20);
    son_charger(&s, "essai");
    son_regler(R_STACK_ON, 1);
    son_regler(R_STACK_VOICES, 4);
    son_regler(R_STACK_LOW_OCT, 50);
    labo_note_on(57, 90);
    labo_note_on(64, 90);
    jeter(300);
    VERIFIER(voix_de(57) == 5 && voix_de(64) == 5, "la pile : %d et %d voix", voix_de(57), voix_de(64));
    int32_t env = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE && S.voix[i].note == 57)
            env = S.voix[i].env_a;
    historique_ecouter_depart(true);
    VERIFIER(voix_de(57) == 1 && voix_de(64) == 1, "X : une voix par note, comme le son de départ : %d et %d", voix_de(57), voix_de(64));
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE && S.voix[i].note == 57)
            VERIFIER(S.voix[i].env_a == env && S.voix[i].etape_a != ETAPE_ATTAQUE, "la note ne repart pas de son attaque");
    jeter(100);
    historique_ecouter_depart(false);
    VERIFIER(voix_de(57) == 5 && voix_de(64) == 5, "X lâché : la pile revient : %d et %d", voix_de(57), voix_de(64));
    // Une note lâchée sous X l'est aussi après.
    historique_ecouter_depart(true);
    labo_note_off(57);
    historique_ecouter_depart(false);
    VERIFIER(voix_de(57) == 0 && voix_de(64) == 5, "lâchée sous X : %d", voix_de(57));
    labo_note_off(64);
    jeter(50);
    VERIFIER(voix_de(64) == 0, "toutes lâchées");

    // Poly d'un côté, Mono ou Legato de l'autre, dans les deux sens.
    for (int jeu = 1; jeu < 3; jeu++)
        for (int sens = 0; sens < 2; sens++)
        {
            demarrer();
            s = *son();
            son_ecrire(&s, P_JEU, sens ? jeu : 0);
            son_charger(&s, "essai");
            son_regler(P_JEU, sens ? 0 : jeu);
            accord(true);
            jeter(100);
            int poly = 0, mono = 0;
            for (int x = 1; x >= 0; x--)
            {
                historique_ecouter_depart(x);
                jeter(30);
                int tenues = voix_de(45) + voix_de(52) + voix_de(60);
                if (son_lire(historique_entendu(), P_JEU))
                    mono = tenues;
                else
                    poly = tenues;
            }
            VERIFIER(poly == 3 && mono == 1, "jeu %d, sens %d : %d voix en Poly, %d en Mono", jeu, sens, poly, mono);
            historique_ecouter_depart(true);
            accord(false);
            jeter(30);
            VERIFIER(voix_de(45) + voix_de(52) + voix_de(60) == 0, "jeu %d, sens %d : une note sans fin sous X", jeu, sens);
            historique_ecouter_depart(false);
            VERIFIER(voix_de(45) + voix_de(52) + voix_de(60) == 0, "jeu %d, sens %d : une note sans fin", jeu, sens);
        }

    // En mono, celle qui attend revient quand on lâche celle qui sonne.
    demarrer();
    son_regler(P_JEU, 1);
    s = *son();
    son_charger(&s, "essai");
    son_regler(P_COUPURE, 20);
    labo_note_on(45, 100);
    labo_note_on(52, 100);
    historique_ecouter_depart(true);
    labo_note_off(52);
    VERIFIER(voix_de(45) == 1 && voix_de(52) == 0, "la note qui attendait sonne : %d", voix_de(45));
    labo_note_off(45);
    VERIFIER(voix_de(45) == 0, "et se lâche");
    historique_ecouter_depart(false);

    // Au hasard : des notes, X, des réglages, des retours ; à la fin, le silence.
    graine = 11;
    for (int k = 0; k < 60; k++)
    {
        demarrer();
        bool tenue[128] = { false };
        for (int i = 0; i < 40; i++)
        {
            int note = 40 + tirer(30);
            switch (tirer(6))
            {
                case 0:
                case 1:
                    if (tenue[note])
                        labo_note_off(note);
                    else
                        labo_note_on(note, 1 + tirer(127));
                    tenue[note] = !tenue[note];
                    break;
                case 2:
                    historique_ecouter_depart(!historique_ecoute_depart());
                    break;
                case 3:
                    historique_revenir(tirer(historique_nb_lignes()));
                    break;
                default:
                    // Pas le jeu : le cœur y laisse des notes sans fin (corrigé
                    // dans main par da24661) ; il change ici par X et les retours.
                    if (historique_changements() == 0)
                    {
                        son_t t = *son();
                        son_ecrire(&t, P_JEU, tirer(3));
                        son_ecrire(&t, P_AR, 5);
                        if (!historique_ecoute_depart())
                            son_charger(&t, "essai");
                    }
                    son_regler(tirer(2) ? R_STACK_ON + tirer(8) : tirer(2) ? P_UNISSON : P_COUPURE, tirer(100));
                    break;
            }
            jeter(3);
        }
        historique_ecouter_depart(false);
        for (int n = 0; n < 128; n++)
            if (tenue[n])
                labo_note_off(n);
        int restent = 0;
        for (int i = 0; i < VOIX_MAX; i++)
            restent += S.voix[i].etat == VOIX_TENUE;
        VERIFIER(restent == 0, "tour %d : %d voix sans fin", k, restent);
    }
}

static void essai_sous_x(void)
{
    banc_titre("sous X : un réglage change le son en cours et s'entend au lâcher ; un rendu n'en sait rien");
    demarrer();
    son_regler(P_COUPURE, 90);
    historique_ecouter_depart(true);
    son_regler(P_RESO, 77);
    son_regler(R_STACK_ON, 1);
    VERIFIER(moteur_joue(historique_son_depart()) && son_valeur(P_RESO) == 77, "X : on entend toujours le départ");
    historique_revenir(1);
    VERIFIER(moteur_joue(historique_son_depart()) && !son_valeur(R_STACK_ON), "revenir sous X : on entend toujours le départ");
    historique_ecouter_depart(false);
    VERIFIER(moteur_joue(son()) && son_valeur(P_RESO) == 77, "X lâché : le son en cours");

    // Pendant un rendu, X ne touche pas au synthé ; à la fin, tenu, on entend le départ.
    son_regler(R_CHORUS_ON, 1);
    son_regler(R_EXPORT_ZONES, 0);
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    static int16_t seul[2 * 60000];
    uint32_t octets = 0;
    for (int x = 0; x < 2; x++)
    {
        VERIFIER(rendu_commencer(son()), "le rendu commence");
        int images = 0;
        while (rendu()->etat == RENDU_EN_COURS && images < 5000)
        {
            rendu_avancer();
            if (x && images++ % 3 == 0)
                historique_ecouter_depart(!historique_ecoute_depart());
        }
        VERIFIER(rendu()->etat == RENDU_FINI, "le rendu finit");
        if (x && !historique_ecoute_depart())
            historique_ecouter_depart(true);
        const sample_zone_t *z = &rendu_sample()->zones[0];
        uint32_t n = (z->tete + z->boucle) * rendu_sample()->canaux * 2u;
        VERIFIER(n <= sizeof(seul), "%u octets", (unsigned)n);
        if (!x)
        {
            octets = n;
            memcpy(seul, z->ech, n);
        }
        else
        {
            VERIFIER(n == octets && !memcmp(seul, z->ech, n), "X a changé le sample");
        }
        if (!x)
            rendu_oublier();
    }
    rendu_oublier();
    VERIFIER(moteur_joue(historique_son_depart()), "X tenu à la fin du rendu : le départ");
    historique_ecouter_depart(false);
    VERIFIER(moteur_joue(son()), "puis le son en cours");
    // X tenu quand le rendu commence et finit.
    historique_ecouter_depart(true);
    rendu_commencer(son());
    rendu_annuler();
    VERIFIER(moteur_joue(historique_son_depart()), "le rendu annulé sous X : le départ");
    historique_ecouter_depart(false);
}

int main(int argc, char **argv)
{
    int graines = argc > 1 ? atoi(argv[1]) : 6;
    essai_deux_cents(graines);
    essai_coupe();
    essai_lignes();
    essai_ce_qui_reste();
    essai_prise();
    essai_meme_son();
    essai_clic();
    essai_clic_echo();
    essai_voix();
    essai_sous_x();
    return banc_bilan("historique");
}
