// L'essai du miroir sourd de la box (box/jni/spectateur.c), sur le Mac :
// un chef d'ensemble.c, avec son horloge à lui, et la box qui le suit.
// outils/box.sh le compile et le lance avant de fabriquer l'appli.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../jni/spectateur.h"

static int verifications, echecs;

#define VERIFIER(ok, ...)                                                                                              \
    do                                                                                                                 \
    {                                                                                                                  \
        verifications++;                                                                                               \
        if (!(ok))                                                                                                     \
        {                                                                                                              \
            echecs++;                                                                                                  \
            printf("ÉCHEC (%s:%d) : ", __FILE__, __LINE__);                                                            \
            printf(__VA_ARGS__);                                                                                       \
            printf("\n");                                                                                              \
        }                                                                                                              \
    } while (0)

// L'heure du chef : la sienne, 7 s d'avance sur la box (deux horloges).
#define DECALAGE_NS 7000000000ull
#define TRAJET_NS 1500000ull        // 1,5 ms d'un appareil à l'autre
#define MS 1000000ull

static uint64_t chef_base;      // les tops de la trame 0 du chef

static uint64_t chef_tops(uint64_t ns)
{
    return spect_tops(ns + DECALAGE_NS);
}

static uint64_t chef_tops_de_trame(uint32_t trame)
{
    return chef_base + (uint64_t)trame * TOPS_PAR_TRAME;
}

static bool chef_trame_de_tops(uint64_t tops, uint32_t *trame)
{
    if (tops < chef_base)
        return false;
    *trame = (uint32_t)((tops - chef_base) / TOPS_PAR_TRAME);
    return true;
}

// La trame du chef où l'on entend « ns » (heure de la box).
static uint32_t chef_trame(uint64_t ns)
{
    uint32_t t = 0;
    chef_trame_de_tops(chef_tops(ns), &t);
    return t;
}

static projet_t P;
static ens_t chef;
static uint8_t live[SEQ_MIROIR_ETAT] = { 1, (uint8_t)SCENE_AUCUNE, 0xFF, 0, 2, 0, 0, 0 };
static uint64_t ns = 50000000000ull;   // l'heure de la box : 50 s après son démarrage
static int reponses;

static void au_chef(const uint8_t *r, int n, uint64_t quand)
{
    if (n > 0)
    {
        ens_recevoir_membre(&chef, 1, r, n, chef_tops(quand));
        reponses++;
    }
}

// 20 ms : la trame du chef (son repère : il joue, 120 BPM depuis la trame
// 0), puis le flot du miroir, et les réponses de la box.
static void tour(void)
{
    uint8_t b[MIR_PAQUET], r[ENS_TAILLE_MEMBRE];
    uint64_t ct = chef_tops(ns);
    ens_associes(&chef, 1 << 1);
    // à 120 BPM, 48 impulsions par seconde depuis la trame 0 : la dernière
    // décidée (62 ms d'avance) et sa trame
    seq_repere_t rep = { .joue = true, .departs = 1, .tempo = 120 };
    rep.tick = (uint32_t)((chef_tops(ns + 60 * MS) - chef_base) * 48 / HORLOGE_BUS);
    rep.trame = (uint32_t)((uint64_t)rep.tick * HORLOGE_BUS / 48 / TOPS_PAR_TRAME);
    spect_repere_chef(&rep);
    if (ens_a_envoyer(&chef, ct))
    {
        int n = ens_trame_chef(&chef, ct, b);
        au_chef(r, spect_recevoir(b, n, ns + TRAJET_NS, ns + TRAJET_NS + 200000, r), ns + 2 * TRAJET_NS + 200000);
    }
    uint8_t patchs[NB_PISTES * NB_PARAMS];
    for (int t = 0; t < NB_PISTES; t++)
        memcpy(patchs + t * NB_PARAMS, P.pistes[t].patch.p, NB_PARAMS);
    ens_miroir_etat(&chef, ct, patchs, live);
    int n = ens_miroir_paquet(&chef, 1, ct, b);
    if (n)
        au_chef(r, spect_recevoir(b, n, ns + TRAJET_NS, ns + TRAJET_NS, r), ns + 2 * TRAJET_NS);
    ns += 20 * MS;
}

int main(void)
{
    projet_defaut(&P);
    strcpy(P.nom, "Jam du soir");
    P.tempo = 120;
    static const ens_horloge_t hc = { chef_tops_de_trame, chef_trame_de_tops };
    chef_base = chef_tops(ns) - 3 * (uint64_t)HORLOGE_BUS;     // son son a démarré 3 s plus tôt
    ens_init(&chef, &P, &hc, "Laz", 0x0101);
    ens_mener(&chef, true);

    // La box rejoint : son bonjour dit un miroir sourd.
    spect_init("Box", 0xB0C5, ns);
    spect_rejoindre(ns);
    spect_decision_t d[64];
    int nd = spect_decisions(d, 64);
    VERIFIER(nd == 2 && d[0].type == SEQ_M_OUBLIER && d[1].type == SEQ_M_RELACHER && !d[0].date,
             "rejoindre oublie et relâche tout : %d décisions", nd);
    uint8_t r[ENS_TAILLE_MEMBRE];
    int n = spect_bonjour(r);
    VERIFIER(n > ENS_REPONSE_MIN, "le bonjour : %d octets", n);
    VERIFIER((r[30] & 5) == 5, "un miroir sourd : %02X", r[30]);
    ens_associes(&chef, 1 << 1);
    au_chef(r, n, ns + TRAJET_NS);
    VERIFIER(ens_nb_miroirs(&chef) == 1 && ens_nb_miroirs_sonores(&chef) == 0,
             "le chef : %d miroirs, %d sonores", ens_nb_miroirs(&chef), ens_nb_miroirs_sonores(&chef));
    spect_etat_t e;
    spect_etat(&e, ns);
    VERIFIER(!e.suit && !e.cale && !spect_projet() && !spect_live(), "rien avant le chef");

    // Deux secondes d'échanges : l'heure du chef, l'état entier.
    for (int i = 0; i < 100; i++)
        tour();
    spect_etat(&e, ns);
    VERIFIER(e.suit && e.cale && e.pret, "il suit %d, calé %d, prêt %d", e.suit, e.cale, e.pret);
    VERIFIER(e.joue && e.tempo == 120, "le chef joue %d, à %d BPM", e.joue, e.tempo);
    const projet_t *p = spect_projet();
    VERIFIER(p && !strcmp(p->nom, "Jam du soir") && p->tempo == 120 && e.projets == 1, "le projet du chef : %s",
             p ? p->nom : "(aucun)");
    VERIFIER(spect_live() && !memcmp(spect_live(), live, SEQ_MIROIR_ETAT), "l'état du Live");
    VERIFIER(e.tick_ns > ns && e.tick_ns < ns + 100 * MS, "le repère : dans %lld ms",
             (long long)((int64_t)(e.tick_ns - ns) / (int64_t)MS));
    // Le repère : l'impulsion tick s'entend à tick_ns ; à 120 BPM, la trame 0
    // du chef (l'impulsion 0) est 3 s avant la box.
    int64_t zero = (int64_t)e.tick_ns - (int64_t)e.tick * 1000000000 / 48;
    int64_t attendu = (int64_t)ns - 100 * 20 * (int64_t)MS - 3000000000;
    VERIFIER(llabs(zero - attendu) < 2 * (int64_t)MS, "l'impulsion 0 à %+lld µs de sa place",
             (long long)((zero - attendu) / 1000));
    // Le saut de l'état entier oublie et relâche tout, rien d'autre.
    nd = spect_decisions(d, 64);
    bool rien = true;
    for (int i = 0; i < nd; i++)
        rien &= (d[i].type == SEQ_M_OUBLIER || d[i].type == SEQ_M_RELACHER) && !d[i].date;
    VERIFIER(nd == 2 && rien, "%d décisions sans que le chef décide", nd);

    // Des décisions du chef, datées de son heure (62 ms d'avance) : la box
    // les a avec l'heure où on les entend ici.
    uint64_t quand = ns + 62 * MS;
    seq_miroir_t on = { SEQ_M_ON, 1, 48, 100, true, chef_trame(quand), 0, 0 };
    seq_miroir_t off = { SEQ_M_OFF, 1, 48, 0, true, chef_trame(quand + 250 * MS), 0, 0 };
    seq_miroir_t pos = { SEQ_M_POSITION, 3, 5, 0, true, chef_trame(quand), 960, 912 };
    seq_miroir_t frappe = { SEQ_M_FRAPPE, 0, 110, 7, true, chef_trame(quand), 0, 0 };
    seq_miroir_t main_ = { SEQ_M_ON, 3, 72, 90, false, 0, 0, 0 };      // jouée à la main : tout de suite
    ens_miroir_decision(&chef, &pos);
    ens_miroir_decision(&chef, &on);
    ens_miroir_decision(&chef, &frappe);
    ens_miroir_decision(&chef, &off);
    ens_miroir_decision(&chef, &main_);
    for (int i = 0; i < 3; i++)
        tour();
    nd = spect_decisions(d, 64);
    VERIFIER(nd == 5, "%d décisions reçues sur 5", nd);
    if (nd == 5)
    {
        VERIFIER(d[0].type == SEQ_M_POSITION && d[0].a == 3 && d[0].b == 5 && d[0].v1 == 960 && d[0].v2 == 912, "la position");
        VERIFIER(d[1].type == SEQ_M_ON && d[1].a == 1 && d[1].b == 48 && d[1].c == 100, "la note");
        VERIFIER(d[2].type == SEQ_M_FRAPPE && d[2].a == 0 && d[2].b == 110, "la frappe");
        VERIFIER(d[3].type == SEQ_M_OFF && d[3].b == 48, "son relâché");
        VERIFIER(d[4].type == SEQ_M_ON && !d[4].date && d[4].b == 72, "la note jouée à la main, sans date");
        for (int i = 0; i < 4; i++)
            VERIFIER(d[i].date, "décision %d datée", i);
        int64_t ecart = (int64_t)d[1].ns - (int64_t)quand;
        VERIFIER(llabs(ecart) < 1 * (int64_t)MS, "la note entendue à %+lld µs de son heure", (long long)(ecart / 1000));
        ecart = (int64_t)d[3].ns - (int64_t)(quand + 250 * MS);
        VERIFIER(llabs(ecart) < 1 * (int64_t)MS, "son relâché à %+lld µs", (long long)(ecart / 1000));
    }

    // Le chef change de projet : la box l'a.
    strcpy(P.nom, "Autre");
    P.tempo = 97;
    // et une scène y prend ses accords à elle
    VERIFIER(projet_detacher(&P, 2) && projet_progression(&P, 2) == 1, "la scène 3 joue la progression %d", projet_progression(&P, 2));
    projet_accords(&P, 1)[0].fond = 6;
    for (int i = 0; i < 10; i++)
        tour();
    spect_etat(&e, ns);
    p = spect_projet();
    VERIFIER(p && !strcmp(p->nom, "Autre") && p->tempo == 97 && e.projets == 2 && projet_progression(p, 2) == 1
             && projet_accords(p, 1)[0].fond == 6 && *projet_nb_accords(p, 1) == P.nb_accords, "le nouveau projet : %s, %u",
             p ? p->nom : "(aucun)", e.projets);

    // Le chef se tait : plus suivi au bout d'une seconde.
    ns += 1500 * MS;
    spect_etat(&e, ns);
    VERIFIER(spect_chef_muet(ns) && !e.suit, "le chef muet n'est plus suivi");
    VERIFIER(spect_recevoir((const uint8_t *)"XX", 2, ns, ns, r) == 0 && spect_recevoir(NULL, 0, ns, ns, r) == 0,
             "un paquet étranger");

    // Il revient : la box le reprend, sans rien perdre du projet.
    for (int i = 0; i < 50; i++)
        tour();
    spect_etat(&e, ns);
    VERIFIER(e.suit && e.cale, "repris : il suit %d, calé %d", e.suit, e.cale);

    // L'horloge : des ns aux tops et retour, sans débordement sur des jours.
    uint64_t jours = 9ull * 24 * 3600 * 1000000000ull + 123456789;
    VERIFIER(llabs((int64_t)spect_ns(spect_tops(jours)) - (int64_t)jours) < 100, "neuf jours en tops");

    printf("box (spectateur) : %d vérifications, %d échec%s\n", verifications, echecs, echecs > 1 ? "s" : "");
    return echecs ? 1 : 0;
}
