// TakoTakt DS : le projet rendu sans l'entendre (rendu_projet.h).

#include "rendu_projet.h"

#if MACHINE_FORTE && !LABO

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../coeur/sequenceur.h"
#include "../coeur/synthe_interne.h"
#include "../coeur/wav.h"
#include "plateforme.h"
#include "samples.h"

#define TRANCHE_MS 4            // d'un remplissage du son à l'autre
#define TRANCHE_TRAMES 16384    // au plus, même quand l'horloge n'avance pas (la fausse DS)
#define PAR_FOIS (16 * BLOC)    // calculées avant de regarder l'heure et d'écrire
// Ce qui résonne après la fin du morceau : jusqu'au silence, 12 s au plus,
// la dernière seconde en fondu (un écho qui ne s'éteint pas).
#define QUEUE_MAX TRAMES_MS(12000)
#define QUEUE_FONDU TRAMES_MS(1000)

// Ce qui attend sa tranche : le synthé du rendu (S, et la batterie, à côté de
// lui), et son projet.
typedef struct
{
    synthe_t s;
    futs_t futs;
    voix_t voix[VOIX_MAX];
    projet_t projet;
} atelier_t;

static struct
{
    int etat;
    atelier_t *a;               // NULL hors d'un rendu
    wav_ecrit_t wav;
    bool morceau;
    int scene;                  // le morceau : celle qu'on attend d'entendre pour demander la suivante
    uint32_t trames, duree;     // calculées ; jusqu'à la dernière mesure
    uint32_t samples;           // samples_version au départ
    char fichier[FICHIER_MAX + 16];     // depuis takotakt/
    char chemin[256];
    // Ce que le direct a de branché, débranché le temps d'une tranche.
    void (*attente)(void);
#ifdef ESSAI_HOTE
    void (*espion)(int, int, int, int);
#endif
} R;

static void echanger(void *a, void *b, size_t n)
{
    uint8_t *x = a, *y = b, t[4096];
    while (n)
    {
        size_t k = n < sizeof(t) ? n : sizeof(t);
        memcpy(t, x, k);
        memcpy(x, y, k);
        memcpy(y, t, k);
        x += k;
        y += k;
        n -= k;
    }
}

// Le direct et le rendu changent de place : à appeler par deux.
static void echanger_tout(void)
{
    voix_t *voix = S.voix;      // les mêmes voix des deux côtés : leur contenu change
    moteur_echanger();
    echanger(&S, &R.a->s, sizeof(S));
    echanger(&FUTS, &R.a->futs, sizeof(FUTS));
    echanger(voix, R.a->voix, sizeof(R.a->voix));
}

static void entrer(void)
{
    // Un fût qui se recalcule remplirait le son du direct : pas d'ici.
    R.attente = synthe_attente;
    synthe_attente = NULL;
#ifdef ESSAI_HOTE
    R.espion = synthe_espion;
    synthe_espion = NULL;
#endif
    echanger_tout();
}

static void sortir(void)
{
    echanger_tout();
    synthe_attente = R.attente;
#ifdef ESSAI_HOTE
    synthe_espion = R.espion;
#endif
}

// Le synthé en place garde ses réglages (patchs, samples, nuages, batterie,
// processeur) et perd tout ce qui dépend de ce qu'il a joué : ses voix, ses
// échos, ses gestes, ses phases, ses hasards reviennent à ce que pose
// synthe_init. Un état ajouté au synthé qui avance en jouant s'ajoute ici.
static void synthe_neuf(void)
{
    synthe_silence();
    synthe_begayer(0);
    S.muet = false;
    S.voix_limite = VOIX_MAX;   // le garde-fou est au direct : rien ne presse ici
    S.garde_fou_passe = false;
    S.echo_pos = 0;
    S.echo_calme = ECHO_MAX;    // synthe_silence vient de le vider
    S.clic_debut = -1;
    S.clic_reste = 0;
#if SAMPLES
    S.stereo_sonne = false;
#endif
    for (int p = 0; p < NB_PISTES; p++)
    {
        synthe_grain_geste(p, -1, -1, -1);
        synthe_grain_place(p, -1);
    }
    // Un bloc de silence : le volume et l'écho, qui glissaient, sont à leur valeur,
    // et le nuage de l'écho repartira de rien (repartir_du_silence).
    int16_t rien[BLOC * 2];
    synthe_bloc(rien);
    S.horloge = 0;
    S.crete_g = S.crete_d = 0;
    memset(S.voix, 0, VOIX_MAX * sizeof(voix_t));
    for (int v = 0; v < VOIX_MAX; v++)
    {
        S.voix[v].bruit = 0x12345u + (uint32_t)v * 7919u;
        S.voix[v].h1 = S.voix[v].h2 = INT32_MIN;
    }
    for (int p = 0; p < NB_PISTES; p++)
    {
        piste_synthe_t *ps = &S.pistes[p];
        ps->lfo_phase = 0;
        ps->lfo = ps->lfo_tenu = 0;
        ps->lfo_hasard = 0xC0FFEEu + (uint32_t)p;
        ps->lfo2_phase = 0;
        ps->lfo2 = ps->lfo2_tenu = ps->lfo_quitte = ps->lfo2_quitte = 0;
        ps->lfo2_hasard = 0xBADCAFEu + (uint32_t)p;
        ps->lfo_monte = ps->lfo2_monte = UN_Q24;
        ps->derniere = -1;
        ps->nb_pile = 0;
#if AVEC_GRAINS
        ps->tete_place = -1;
        memset(&ps->tete, 0, sizeof(ps->tete));
#endif
    }
#if AVEC_GRAINS
    S.grain_suivant = S.grain_temps.pas = 0;
    memset(S.nuages, 0, sizeof(S.nuages));
#endif
    synthe_grain_graine(0);     // le hasard des nuages ne suit pas S.horloge
}

#ifdef ESSAI_HOTE
void rendu_projet_synthe_neuf(void)
{
    synthe_neuf();
}
#endif

static bool pris(const char *fichier, void *dossier)
{
    char nom[FICHIER_MAX + 4], chemin[sizeof(R.chemin)];
    snprintf(nom, sizeof(nom), "%s.wav", fichier);
    FILE *f = stockage_chemin(dossier, nom, chemin, sizeof(chemin)) ? fopen(chemin, "rb") : NULL;
    if (f)
        fclose(f);
    return f != NULL;
}

// Le fichier : le nom du projet, et de la piste demandée seule.
static bool creer(const projet_t *p, int cible, const char *dossier)
{
    char nom[NOM_MAX + 16], fichier[FICHIER_MAX];
    if (cible == RENDU_TOUT)
        snprintf(nom, sizeof(nom), "%.*s", NOM_MAX, p->nom);
    else
        snprintf(nom, sizeof(nom), "%.*s %s", NOM_MAX, p->nom, NOMS_PISTES[cible]);
    char complet[FICHIER_MAX + 4];
    if (!projet_fichier_choisir(nom, "", pris, (void *)dossier, fichier))
        return false;
    snprintf(complet, sizeof(complet), "%s.wav", fichier);
    if (!stockage_chemin(dossier, complet, R.chemin, sizeof(R.chemin))
        || !wav_creer(&R.wav, R.chemin, SAMPLE_FREQ_PLEINE, 2))
        return false;
    snprintf(R.fichier, sizeof(R.fichier), "%s/%s", dossier, complet);
    return true;
}

bool rendu_projet_lancer(const projet_t *p, int cible, int mesures, const char *dossier)
{
    if (R.etat == RENDU_EN_COURS || seq_role() == ENS_MIROIR || cible < RENDU_TOUT || cible > PISTE_BATTERIE
        || mesures < 0 || mesures > CYCLE_MAX)
        return false;
    R.fichier[0] = 0;
    R.trames = R.duree = 0;
    R.a = malloc(sizeof(*R.a));
    if (!R.a || !creer(p, cible, dossier))
    {
        free(R.a);
        R.a = NULL;
        R.etat = RENDU_CARTE;
        return false;
    }

    projet_t *q = &R.a->projet;
    *q = *p;
    // Suivre une horloge n'a pas de sens ici : le tempo qu'on entend.
    if (q->horloge && seq_horloge_recue())
        q->tempo = (uint16_t)borner((seq_tempo_x10() + 5) / 10, 40, 240);
    q->horloge = 0;
    seq_arret();

    // Le synthé du rendu part de celui du direct : tout ce qu'on lui a donné
    // (les samples, les nuages, un fût…), d'où que cela vienne.
    R.a->s = S;
    R.a->futs = FUTS;
    memcpy(R.a->voix, S.voix, sizeof(R.a->voix));
    const int scene = seq_scene_jouee();    // celle qu'on entend : des mesures se rendent avec ses accords
    entrer();
    moteur_neuf(q);
    seq_partir_de(scene);
    synthe_casque(CASQUE_STEREO);       // ni clic, ni synthé et batterie séparés
    synthe_neuf();
    seq_solo(cible);
    R.morceau = mesures == RENDU_MORCEAU;
    R.scene = 0;
    if (R.morceau)
    {
        mesures = 0;
        for (int s = 0; s < q->nb_scenes; s++)
            mesures += q->scenes[s].cycle;
        seq_scene(0, 1);
    }
    seq_lecture();
    R.duree = moteur_trame_impulsion((uint32_t)mesures * 4 * PPQN);
    sortir();
    R.samples = samples_version();
    R.etat = RENDU_EN_COURS;
    return true;
}

// Fini, ou pas : le fichier gardé seulement s'il est entier.
static void finir(int etat)
{
    bool ecrit = wav_finir(&R.wav);
    if (etat == RENDU_FINI && !ecrit)
        etat = RENDU_CARTE;
    if (etat != RENDU_FINI)
        remove(R.chemin);
    free(R.a);
    R.a = NULL;
    R.etat = etat;
}

// La suite du set : une scène qu'on entend enfin demande celle d'après, à la
// fin de son cycle ; la dernière, la fin du set.
static void enchainer(void)
{
    const projet_t *q = &R.a->projet;
    if (R.scene >= q->nb_scenes || seq_scene_jouee() != R.scene || !seq_scene_impulsions())
        return;
    int cycle = q->scenes[R.scene++].cycle;
    seq_scene(R.scene < q->nb_scenes ? R.scene : SCENE_FIN, cycle);
}

static bool fini(void)
{
    if (R.trames < R.duree)
        return false;
    return !R.morceau || synthe_au_repos() || R.trames - R.duree >= QUEUE_MAX;
}

// Une tranche, le rendu en place : au plus tant de tops et TRANCHE_TRAMES. Faux
// si l'écriture a manqué.
static bool tranche(uint32_t tops)
{
    uint32_t t0 = horloge_tops();
    for (uint32_t faites = 0; faites < TRANCHE_TRAMES && !fini() && horloge_tops() - t0 < tops;)
    {
        int16_t son[PAR_FOIS * 2];
        uint32_t n = 0;
        while (n < PAR_FOIS && !fini())
        {
            // Bloc par bloc : la scène d'après se demande à l'heure. Le
            // dernier s'arrête à la trame de la dernière mesure.
            uint32_t k = BLOC, reste = R.duree - R.trames;
            if (!R.morceau && reste < k)
                k = reste;
            moteur_rendre(son + n * 2, (int)k);
            if (R.morceau)
                enchainer();
            for (uint32_t i = 0; R.morceau && i < k; i++)
            {
                uint32_t t = R.trames + i;
                if (t < R.duree + QUEUE_MAX - QUEUE_FONDU)
                    continue;
                int32_t g = t < R.duree + QUEUE_MAX ? (int32_t)(((uint64_t)(R.duree + QUEUE_MAX - t) << 15) / QUEUE_FONDU) : 0;
                son[(n + i) * 2] = (int16_t)(son[(n + i) * 2] * g / 32768);
                son[(n + i) * 2 + 1] = (int16_t)(son[(n + i) * 2 + 1] * g / 32768);
            }
            n += k;
            R.trames += k;
        }
        faites += n;
        if (!wav_ecrire(&R.wav, son, n))
            return false;
    }
    return true;
}

bool rendu_projet_avancer(int ms)
{
    if (R.etat != RENDU_EN_COURS)
        return false;
    const uint32_t une = horloge_frequence() / 1000, t0 = horloge_tops();
    const uint32_t depart = R.trames;
    do
    {
        // Un sample rendu à la mémoire : le synthé du rendu le lirait encore.
        if (samples_version() != R.samples)
        {
            finir(RENDU_SAMPLE);
            return false;
        }
        entrer();
        bool ok = tranche(une * TRANCHE_MS), bout = fini();
        sortir();
        if (!ok || bout)
            finir(ok ? RENDU_FINI : RENDU_CARTE);
        audio_tache();
    }
    while (R.etat == RENDU_EN_COURS && horloge_tops() - t0 + une * TRANCHE_MS / 2 < une * (uint32_t)(ms > 0 ? ms : 0)
           && R.trames - depart < 4 * TRANCHE_TRAMES);
    return R.etat == RENDU_EN_COURS;
}

void rendu_projet_annuler(void)
{
    if (R.etat == RENDU_EN_COURS)
        finir(RENDU_ANNULE);
}

int rendu_projet_etat(void)
{
    return R.etat;
}

bool rendu_projet_en_cours(void)
{
    return R.etat == RENDU_EN_COURS;
}

int rendu_projet_part(void)
{
    if (R.etat == RENDU_FINI)
        return 1000;
    return R.duree ? (int)(R.trames < R.duree ? (uint64_t)R.trames * 1000 / R.duree : 1000) : 0;
}

uint32_t rendu_projet_trames(void)
{
    return R.trames;
}

uint32_t rendu_projet_octets(void)
{
    return wav_octets(R.trames, 2);
}

const char *rendu_projet_fichier(void)
{
    return R.fichier;
}

#endif
