// Un chef d'essai pour la box, sans DS : le protocole d'ensemble.c tel quel
// (ses trames, le flot du miroir), en UDP sur le port 5008, qui joue la
// progression de la démo à 120 BPM : l'accord à chaque mesure, la basse à
// chaque temps, l'arpège en doubles croches, kick, caisse et charley. Il
// décide 62 ms en avance, comme une DS, puis s'arrête et se tait.
//
//   outils/box.sh --chef [secondes]   le lance sur le téléphone (adb) et y
//                                     fait suivre l'appli (127.0.0.1)

#include <arpa/inet.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>

#include "../jni/spectateur.h"

#define TEMPO 120
#define AVANCE_NS 62000000ull

static projet_t P;
static ens_t chef;
static uint64_t base;       // les tops de la trame 0 du chef
static uint64_t depart;     // les tops de l'impulsion 0

static uint64_t ns_maintenant(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (uint64_t)t.tv_sec * 1000000000u + (uint64_t)t.tv_nsec;
}

static uint64_t tops_de_trame(uint32_t trame)
{
    return base + (uint64_t)trame * TOPS_PAR_TRAME;
}

static bool trame_de_tops(uint64_t tops, uint32_t *trame)
{
    if (tops < base)
        return false;
    *trame = (uint32_t)((tops - base) / TOPS_PAR_TRAME);
    return true;
}

// L'impulsion k : ses tops (TEMPO × PPQN impulsions par minute), sa trame.
static uint64_t tops_impulsion(uint32_t k)
{
    return depart + (uint64_t)k * HORLOGE_BUS * 60 / (TEMPO * PPQN);
}

static uint32_t trame_impulsion(uint32_t k)
{
    uint32_t t = 0;
    trame_de_tops(tops_impulsion(k), &t);
    return t;
}

// Comme le séquenceur (capter) : une décision datée du début du bloc du son
// où tombe l'impulsion ; une frappe, de sa trame exacte (c : son décalage
// dans le bloc).
static void decider(int type, int a, int b, int c, uint32_t k, uint32_t v1, uint32_t v2)
{
    uint32_t t = trame_impulsion(k), bloc = t - t % BLOC;
    if (type == SEQ_M_FRAPPE)
        c = (int)(t - bloc);
    seq_miroir_t m = { (uint8_t)type, (uint8_t)a, (uint8_t)b, (uint8_t)c, true, bloc + (type == SEQ_M_FRAPPE ? (uint32_t)c : 0),
                       v1, v2 };
    ens_miroir_decision(&chef, &m);
}

// Ce que joue l'impulsion k.
static void jouer(uint32_t k)
{
    int n = P.nb_accords ? P.nb_accords : 1;
    uint32_t mesure = k / (PPQN * 4), dans = k % (PPQN * 4);
    int a = (int)(mesure % (uint32_t)n);
    uint8_t notes[NOTES_ACCORD_MAX];
    int nn = accord_notes(&P.accords[a], notes);
    // comme le séquenceur : la position après chaque impulsion, son compte avancé
    decider(SEQ_M_POSITION, a, 0, 0, k, k + 1, mesure * PPQN * 4);
    if (dans == 0)
        for (int i = 0; i < nn; i++)
            decider(SEQ_M_ON, 0, notes[i], 90, k, 0, 0);
    if (dans == PPQN * 4 - 2)
        for (int i = 0; i < nn; i++)
            decider(SEQ_M_OFF, 0, notes[i], 0, k, 0, 0);
    if (dans % PPQN == 0 && nn)
        decider(SEQ_M_ON, 1, notes[0] - 12, 110, k, 0, 0);
    if (dans % PPQN == PPQN / 2 && nn)
        decider(SEQ_M_OFF, 1, notes[0] - 12, 0, k, 0, 0);
    if (dans % (PPQN / 4) == 0 && nn)
        decider(SEQ_M_ON, 2, notes[(dans / (PPQN / 4)) % (uint32_t)nn] + 12, 70, k, 0, 0);
    if (dans % (PPQN / 4) == PPQN / 8 && nn)
        decider(SEQ_M_OFF, 2, notes[(dans / (PPQN / 4)) % (uint32_t)nn] + 12, 0, k, 0, 0);
    // la mélodie : une note par croche, sur les notes de l'accord, une
    // octave plus haut, avec un silence à la fin de chaque mesure
    static const int8_t motif[8] = { 0, 2, 1, 3, 2, 1, 0, -1 };
    if (nn && dans % (PPQN / 2) == 0 && motif[dans / (PPQN / 2)] >= 0)
        decider(SEQ_M_ON, 3, notes[motif[dans / (PPQN / 2)] % nn] + 12 + (mesure % 2 ? 2 : 0), 95, k, 0, 0);
    if (nn && dans % (PPQN / 2) == PPQN / 2 - 2 && motif[dans / (PPQN / 2)] >= 0)
        decider(SEQ_M_OFF, 3, notes[motif[dans / (PPQN / 2)] % nn] + 12 + (mesure % 2 ? 2 : 0), 0, k, 0, 0);
    if (dans % (PPQN * 2) == 0)
        decider(SEQ_M_FRAPPE, 0, 120, 0, k, 0, 0);
    if (dans % (PPQN * 2) == PPQN)
        decider(SEQ_M_FRAPPE, 1, 110, 0, k, 0, 0);
    if (dans % (PPQN / 2) == 0)
        decider(SEQ_M_FRAPPE, 2, dans % PPQN ? 60 : 90, 0, k, 0, 0);
}

int main(int argc, char **argv)
{
    int secondes = argc > 1 ? atoi(argv[1]) : 40;
    if (secondes < 10)
        secondes = 10;
    projet_defaut(&P);
    strcpy(P.nom, "Essai de la box");
    P.tempo = TEMPO;
    static const ens_horloge_t h = { tops_de_trame, trame_de_tops };
    uint64_t t0 = ns_maintenant();
    base = spect_tops(t0);
    depart = spect_tops(t0 + 3000000000ull);    // la lecture part à 3 s
    ens_init(&chef, &P, &h, "Chef d'essai", 0xC4EF);
    ens_mener(&chef, true);

    int s = socket(AF_INET, SOCK_DGRAM, 0);
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_port = htons(5008);
    a.sin_addr.s_addr = INADDR_ANY;
    if (s < 0 || bind(s, (struct sockaddr *)&a, sizeof(a)) < 0)
    {
        perror("le port 5008");
        return 1;
    }
    fcntl(s, F_SETFL, fcntl(s, F_GETFL) | O_NONBLOCK);
    struct
    {
        bool la;
        struct sockaddr_in a;
        uint64_t vu;
    } m[ENS_MEMBRES_MAX + 1];
    memset(m, 0, sizeof(m));

    uint8_t b[MIR_PAQUET + 64];
    uint8_t live[SEQ_MIROIR_ETAT] = { 0, (uint8_t)SCENE_AUCUNE, (uint8_t)-1 };   // aucune scène attendue, pas de solo
    uint32_t decidee = 0;       // la prochaine impulsion à décider
    bool joue = false, arrete = false;
    uint64_t fin = t0 + (uint64_t)secondes * 1000000000u, arret = fin - 5000000000ull;
    printf("chef d'essai : %d s, 120 BPM, lecture à 3 s, arrêt à %d s\n", secondes, secondes - 5);
    fflush(stdout);
    while (ns_maintenant() < fin)
    {
        uint64_t ns = ns_maintenant(), t = spect_tops(ns);
        // les réponses
        for (;;)
        {
            struct sockaddr_in de;
            socklen_t l = sizeof(de);
            int n = (int)recvfrom(s, b, sizeof(b), 0, (struct sockaddr *)&de, &l);
            if (n <= 0)
                break;
            if (n < ENS_REPONSE_MIN || b[0] != 'T' || b[1] != 'K')
                continue;
            int aid = 0, libre = 0;
            for (int i = 1; i <= ENS_MEMBRES_MAX; i++)
            {
                if (m[i].la && m[i].a.sin_addr.s_addr == de.sin_addr.s_addr && m[i].a.sin_port == de.sin_port)
                    aid = i;
                if (!m[i].la && !libre)
                    libre = i;
            }
            if (!aid && libre)
            {
                aid = libre;
                m[aid].la = true;
                m[aid].a = de;
                printf("membre %d : %s\n", aid, inet_ntoa(de.sin_addr));
                fflush(stdout);
            }
            if (!aid)
                continue;
            m[aid].vu = ns;
            ens_recevoir_membre(&chef, aid, b, n, spect_tops(ns_maintenant()));
        }
        uint16_t masque = 0;
        for (int i = 1; i <= ENS_MEMBRES_MAX; i++)
        {
            if (m[i].la && ns - m[i].vu > 3000000000ull)
                m[i].la = false;
            if (m[i].la)
                masque |= (uint16_t)(1 << i);
        }
        ens_associes(&chef, masque);

        // la lecture : décider jusqu'à 62 ms d'avance
        if (!joue && !arrete && tops_impulsion(0) <= t + spect_tops(AVANCE_NS))
            joue = true;
        if (joue && ns >= arret)
        {
            joue = false;
            arrete = true;
            seq_miroir_t r = { SEQ_M_RELACHER, 0, 0, 0, false, 0, 0, 0 };
            ens_miroir_decision(&chef, &r);
        }
        while (joue && tops_impulsion(decidee) <= t + spect_tops(AVANCE_NS))
            jouer(decidee++);
        live[0] = joue;

        // la trame du chef, toutes les 20 ms (aussitôt au départ et à l'arrêt)
        seq_repere_t rep = { .joue = joue, .departs = 1, .tempo = TEMPO, .tick = decidee ? decidee - 1 : 0,
                             .trame = decidee ? trame_impulsion(decidee - 1) : 0 };
        spect_repere_chef(&rep);
        if (ens_a_envoyer(&chef, t))
        {
            int n = ens_trame_chef(&chef, t, b);
            for (int i = 1; i <= ENS_MEMBRES_MAX; i++)
                if (m[i].la)
                    sendto(s, b, (size_t)n, 0, (struct sockaddr *)&m[i].a, sizeof(m[i].a));
        }
        // le flot du miroir
        uint8_t patchs[NB_PISTES * NB_PARAMS];
        for (int p = 0; p < NB_PISTES; p++)
            memcpy(patchs + p * NB_PARAMS, P.pistes[p].patch.p, NB_PARAMS);
        ens_miroir_etat(&chef, t, patchs, live);
        for (int i = 1; i <= ENS_MEMBRES_MAX; i++)
        {
            if (!m[i].la)
                continue;
            int n = ens_miroir_paquet(&chef, i, t, b);
            if (n)
                sendto(s, b, (size_t)n, 0, (struct sockaddr *)&m[i].a, sizeof(m[i].a));
        }
        usleep(1000);
    }
    printf("chef d'essai : fini, %u impulsions, %d miroirs (%d sonores)\n", decidee, ens_nb_miroirs(&chef),
           ens_nb_miroirs_sonores(&chef));
    close(s);
    return 0;
}
