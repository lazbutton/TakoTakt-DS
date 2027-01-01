// Essai d'interface, fiche E21 de PLAN-SAMPLER.md (../source/ui/lot_rendus.h) :
// Réglages › Rendus : rendre, reprendre, l'écho granulaire.
//
// Un fragment d'interface.c, qui l'inclut juste avant main : tout ce qu'il
// définit plus haut se voit d'ici.
//
// Sur une machine forte (interface_32, liste_32) : la démo rendue au stylet et le
// WAV relu, une reprise pour le Lab, l'annulation, le partage ; un fût en sample,
// un écho en grains, rendus deux fois et comparés au direct. Sur la DS (interface,
// liste) : la section n'existe pas, sauf dans un miroir, qui montre celle de son
// chef ; elle garde ces écrans-là dans captures/rendus-miroir.bin, et la machine
// forte, qui passe après elle, y compare les siens, au pixel près.

#include <unistd.h>

#include "../../source/coeur/wav.h"
#include "../../source/ds/rendu_projet.h"

enum { R_QUOI = F_RENDUS, R_MESURES, R_ECHO };      // R_ECHO + EG_…
enum { R_RENDRE = B_RENDUS, R_ANNULER, R_PARTAGER, R_REPRENDRE };

#define FICHIER_MIROIR_R "captures/rendus-miroir.bin"

static void suivre_r(const projet_t *p, const uint8_t *vue, bool premier)
{
    if (premier)
        suivre_g(p, vue);
    else
        faux_chef_miroir(p, vue);
    attendre(6);
}

#if !MACHINE_FORTE

static void essai_rendus(void)
{
    titre("rendus, sur la DS : pas de section ; un miroir montre celle de son chef");
    demarrer();
    toucher(W_ONGLET, PAGE_REGLAGES);
    VERIFIER(!present(W_SECTION, SECTION_RENDUS) && present(W_SECTION, SECTION_ENSEMBLE), "une section Rendus sur la DS");
    static page_miroir_t g;
    mener_g();
    toucher(W_SECTION, SECTION_ECRAN);
    attendre(160);
    garder_page(&g, "reglages");
    ne_plus_mener_g();
    FILE *f = fopen(FICHIER_MIROIR_R, "wb");
    VERIFIER(f != NULL, "%s ne s'écrit pas", FICHIER_MIROIR_R);
    // Ce qu'écrirait un chef qui a la section (son rang est l'octet 7 de la vue) :
    // rien, un morceau à 42 %, ce qui résonne, un morceau rendu, une reprise.
    for (int k = 0; k < 5; k++)
    {
        uint8_t *v = g.vue + VUE_LOTS + VUE_GRAIN + VUE_NUAGE + VUE_FUTS + VUE_SEQUENCE;
        g.vue[7] = SECTION_RENDUS;
        memset(v, 0, VUE_RENDUS);
        v[0] = (uint8_t)(1 | (k == 1 || k == 2 ? 1 : k == 4 ? 2 : 0) << 1);
        v[1] = (uint8_t)(k | (k % 3) << 4);
        v[2] = k == 1 ? 42 : k == 2 ? 101 : 77;
        v[3] = (uint8_t)(k * 31);
        v[5] = 0xE1;
        v[6] = (uint8_t)(k == 3);
        if (k > 2)
            strcpy((char *)v + 8, "un_nom_de_vingt_trois_c");
        g.p.echo_grain[EG_INTERVALLE] = (uint8_t)k;
        g.p.echo_grain[EG_PART] = 64;
        g.p.echo_grain[EG_TAILLE] = (uint8_t)(k > 2 ? 40 * (k - 2) : 0);
        g.p.echo_grain[EG_GEL] = k == 4;
        suivre_r(&g.p, g.vue, !k);
        VERIFIER(ui_essai_section() == SECTION_RENDUS && present(W_SECTION, SECTION_RENDUS)
                     && present(W_BOUTON, R_ANNULER) == (k == 1 || k == 2 || k == 4) && present(W_BOUTON, R_PARTAGER) == (k > 2)
                     && present(W_CHAMP, R_QUOI) == (k != 4) && present(W_CHAMP, R_ECHO),
                 "le miroir, vue %d : section %d", k, ui_essai_section());
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "rendus-miroir-ds-%d", k);
        capture(nom);
        static ecran_garde_t e;
        e.p = g.p;
        memcpy(e.vue, g.vue, ENS_VUE);
        memcpy(e.bas, dessin_image(BAS), sizeof(e.bas));
        if (f)
            fwrite(&e, sizeof(e), 1, f);
    }
    if (f)
        fclose(f);
    // Une vue abîmée se borne.
    memset(g.vue + VUE_LOTS + VUE_GRAIN + VUE_NUAGE + VUE_FUTS + VUE_SEQUENCE, 255, VUE_RENDUS);
    suivre_r(&g.p, g.vue, false);
    verifier_ecrans();
    // Le miroir quitté, la section s'en va, et rien n'est à annuler.
    ne_plus_suivre_g();
    VERIFIER(!present(W_SECTION, SECTION_RENDUS) && ui_essai_section() != SECTION_RENDUS, "la section reste après le miroir");
    verifier_ecrans();
}

static void cibles_rendus(void)
{
}

#else

// Le WAV du dernier rendu, relu : ses trames (0 : illisible).
#define TRAMES_R (12 * 32768)
static int16_t son_r[2][2 * TRAMES_R];

static bool chemin_r(char *chemin, size_t n)
{
    const char *f = rendu_projet_fichier(), *barre = strchr(f, '/');
    char dossier[32];
    snprintf(dossier, sizeof(dossier), "%.*s", barre ? (int)(barre - f) : 0, f);
    return barre && stockage_chemin(dossier, barre + 1, chemin, n);
}

static uint32_t relire_r(int16_t *son)
{
    char chemin[300];
    wav_lu_t l;
    if (!chemin_r(chemin, sizeof(chemin)) || wav_ouvrir(&l, chemin) != WAV_OK)
        return 0;
    uint32_t n = l.canaux == 2 && l.bits == 16 && l.frequence == SAMPLE_FREQ_PLEINE ? wav_lire(&l, son, TRAMES_R) : 0;
    n = n == l.trames && wav_octets(n, 2) == rendu_projet_octets() ? n : 0;
    wav_fermer(&l);
    return n;
}

static int crete_r(const int16_t *son, uint32_t trames)
{
    int c = 0;
    for (uint32_t i = 0; i < 2 * trames; i++)
        c = abs(son[i]) > c ? abs(son[i]) : c;
    return c;
}

// Ôte le fichier du dernier rendu (les essais d'après repartent des mêmes noms).
static void oter_r(void)
{
    char chemin[300];
    if (chemin_r(chemin, sizeof(chemin)))
        unlink(chemin);
}

static uint32_t mesure_r(int mesures)
{
    return (uint32_t)(240.0 / P.tempo * mesures * HORLOGE_BUS / TOPS_PAR_TRAME + 0.5);
}

static void page_rendus(void)
{
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_RENDUS);
    VERIFIER(ui_essai_section() == SECTION_RENDUS, "section %d", ui_essai_section());
}

// Jusqu'au bout du rendu en cours ; les images qu'il a prises.
static int finir_r(void)
{
    int n = 0;
    for (; n < 400 && rendu_projet_en_cours(); n++)
        attendre(1);
    attendre(1);
    return n;
}

static void essai_rendus_ecran(void)
{
    titre("rendus : la démo rendue en WAV au stylet, le fichier relu, partagé");
    demarrer();
    // Son set est long : deux scènes d'une mesure.
    P.nb_scenes = 2;
    P.scenes[0].cycle = P.scenes[1].cycle = 1;
    P.scenes[0].jouent = JOUENT_TOUT;
    page_rendus();
    verifier_ecrans();
    capture("rendus");
    VERIFIER(present(W_BOUTON, R_RENDRE) && present(W_BOUTON, R_REPRENDRE) && !present(W_BOUTON, R_ANNULER)
                 && !present(W_BOUTON, R_PARTAGER), "les boutons du départ");
    touche(KEY_START);
    attendre(10);
    VERIFIER(seq_joue(), "pas en lecture");
    toucher(W_BOUTON, R_RENDRE);
    VERIFIER(!seq_joue() && rendu_projet_en_cours() && present(W_BOUTON, R_ANNULER) && !present(W_BOUTON, R_RENDRE),
             "le rendu ne part pas : état %d", rendu_projet_etat());
    verifier_ecrans();
    capture("rendus-en-cours");
    toucher(W_BOUTON, R_REPRENDRE);
    VERIFIER(!rendu_projet_en_cours() || strstr(ui_essai_message(), "en cours"), "deux rendus à la fois : « %s »", ui_essai_message());
    // Il avance sur les autres pages aussi.
    toucher(W_ONGLET, PAGE_PAS);
    finir_r();
    VERIFIER(rendu_projet_etat() == RENDU_FINI && strstr(ui_essai_message(), ".wav est rendu"), "état %d, « %s »",
             rendu_projet_etat(), ui_essai_message());
    page_rendus();
    verifier_ecrans();
    capture("rendus-fini");
    VERIFIER(!strcmp(rendu_projet_fichier(), "rendus/demo.wav"), "le fichier : %s", rendu_projet_fichier());
    uint32_t n = relire_r(son_r[0]);
    VERIFIER(n > mesure_r(2) && crete_r(son_r[0], n) > 3000 && crete_r(son_r[0] + 2 * (n - 40), 40) < 100,
             "le WAV : %u trames, une crête de %d", n, crete_r(son_r[0], n));
    printf("  la démo, deux mesures et ce qui résonne : %u trames relues, une crête de %d\n", n, crete_r(son_r[0], n));

    int quoi;
    const char *fichier;
    faux_coque(true);
    toucher(W_BOUTON, R_PARTAGER);
    int demandes = faux_coque_demandes(&quoi, &fichier);
    VERIFIER(demandes == 1 && quoi == COQUE_PARTAGER && !strcmp(fichier, "rendus/demo.wav"), "partagé : %d demandes, %d, %s", demandes,
             quoi, fichier);
    faux_coque(false);
    toucher(W_BOUTON, R_PARTAGER);
    VERIFIER(strstr(ui_essai_message(), "partage"), "sans coque : « %s »", ui_essai_message());
    char demo[300];
    chemin_r(demo, sizeof(demo));

    titre("rendus : aux touches, annulé ; une piste reprise dans le Lab ; ce qui échoue se dit");
    // Le curseur suit : A lance, A annule.
    toucher(W_BOUTON, R_RENDRE);
    VERIFIER(rendu_projet_en_cours(), "Refaire ne part pas");
    char chemin[300];
    VERIFIER(chemin_r(chemin, sizeof(chemin)) && !access(chemin, F_OK) && !strcmp(rendu_projet_fichier(), "rendus/demo_2.wav"),
             "le second fichier : %s", rendu_projet_fichier());
    touche(KEY_A);
    VERIFIER(rendu_projet_etat() == RENDU_ANNULE && access(chemin, F_OK) && strstr(ui_essai_message(), "annulé"),
             "A sur Annuler : état %d, « %s »", rendu_projet_etat(), ui_essai_message());
    VERIFIER(present(W_BOUTON, R_PARTAGER) && !access(demo, F_OK), "le premier morceau est perdu");
    verifier_ecrans();
    unlink(demo);

    // La basse, une mesure, coupée dans le projet : elle s'entend quand même.
    P.pistes[PISTE_BASSE].muet = 1;
    regler(R_QUOI, KEY_RIGHT);
    regler(R_QUOI, KEY_RIGHT);
    toucher(W_CHAMP, R_MESURES);
    verifier_ecrans();
    capture("rendus-basse");
    toucher(W_BOUTON, R_REPRENDRE);
    verifier_ecrans();
    finir_r();
    n = relire_r(son_r[0]);
    VERIFIER(!strcmp(rendu_projet_fichier(), "import/demo_basse.wav") && strstr(ui_essai_message(), "vers le Lab"), "%s, « %s »",
             rendu_projet_fichier(), ui_essai_message());
    VERIFIER(abs((int)(n - mesure_r(1))) < 2 && crete_r(son_r[0], n) > 1000, "la basse : %u trames pour %u, une crête de %d", n,
             mesure_r(1), crete_r(son_r[0], n));
    verifier_ecrans();
    capture("rendus-repris");
    oter_r();
    P.pistes[PISTE_BASSE].muet = 0;
    // Tout au bout, la batterie.
    for (int i = 0; i < 5; i++)
        regler(R_QUOI, KEY_RIGHT);
    toucher(W_BOUTON, R_REPRENDRE);
    finir_r();
    VERIFIER(!strcmp(rendu_projet_fichier(), "import/demo_batterie.wav"), "%s", rendu_projet_fichier());
    oter_r();

    // Pas de carte.
    faux_carte(false);
    toucher(W_BOUTON, R_REPRENDRE);
    VERIFIER(rendu_projet_etat() == RENDU_CARTE && !present(W_BOUTON, R_ANNULER) && strstr(ui_essai_message(), "carte"),
             "sans carte : état %d, « %s »", rendu_projet_etat(), ui_essai_message());
    verifier_ecrans();
    faux_carte(true);
}

static void essai_rendus_echo(void)
{
    titre("rendus : l'écho en grains se règle, s'entend, se rend deux fois pareil");
    demarrer();
    page_rendus();
    static const uint8_t RIEN[ECHO_GRAIN_OCTETS];
    VERIFIER(!memcmp(P.echo_grain, RIEN, sizeof(RIEN)), "la démo a un écho en grains");
    P.echo_niveau = 110;
    P.echo_retour = 70;
    seq_appliquer();
    toucher(W_BOUTON, R_REPRENDRE);
    finir_r();
    uint32_t n = relire_r(son_r[0]);
    oter_r();
    regler(R_ECHO + EG_PART, KEY_RIGHT);
    VERIFIER(!P.echo_grain[EG_PART], "une part sans intervalle se règle");
    regler(R_ECHO + EG_INTERVALLE, KEY_RIGHT);
    VERIFIER(P.echo_grain[EG_INTERVALLE] == 1 && P.echo_grain[EG_PART] == 64, "l'intervalle : %d, sa part %d",
             P.echo_grain[EG_INTERVALLE], P.echo_grain[EG_PART]);
    verifier_ecrans();
    capture("rendus-echo");
    regler(R_ECHO + EG_TAILLE, KEY_UP);
    VERIFIER(P.echo_grain[EG_TAILLE] == 10, "la taille : %d", P.echo_grain[EG_TAILLE]);
    toucher(W_CHAMP, R_ECHO + EG_GEL);
    VERIFIER(P.echo_grain[EG_GEL] == 1, "le gel ne prend pas");
    toucher(W_CHAMP, R_ECHO + EG_GEL);
    VERIFIER(!P.echo_grain[EG_GEL], "le gel ne se relâche pas");
    verifier_ecrans();
    verifier_projet();
    toucher(W_BOUTON, R_REPRENDRE);
    finir_r();
    uint32_t m = relire_r(son_r[1]);
    oter_r();
    VERIFIER(n && n == m && memcmp(son_r[0], son_r[1], n * 4), "l'écho en grains ne change rien au son (%u trames)", n);
    touche(KEY_START);
    attendre(40);
    touche(KEY_START);
    toucher(W_BOUTON, R_REPRENDRE);
    finir_r();
    m = relire_r(son_r[0]);
    oter_r();
    VERIFIER(n == m && !memcmp(son_r[0], son_r[1], n * 4), "deux rendus d'un écho en grains diffèrent");
}

// Ce que le direct joue du même projet, du même départ (comme rendu_direct
// d'iphone.c).
static void direct_r(int16_t *son, uint32_t trames)
{
    int16_t reste[BLOC * 2];
    seq_init(&P);
    rendu_projet_synthe_neuf();
    while (moteur_trames_sorties() % BLOC)
        moteur_rendre(reste, 1);
    rendu_projet_synthe_neuf();
    seq_lecture();
    for (uint32_t t = 0; t < trames;)
    {
        const uint32_t n = trames - t < 700 ? trames - t : 700;
        moteur_rendre(son + 2 * t, (int)n);
        t += n;
    }
    seq_arret();
}

static uint32_t ecarts_r(uint32_t n)
{
    uint32_t e = 0;
    for (uint32_t i = 0; i < n; i++)
        e += son_r[0][2 * i] != son_r[1][2 * i] || son_r[0][2 * i + 1] != son_r[1][2 * i + 1];
    return e;
}

static void essai_rendus_futs(void)
{
    titre("rendus : des fûts en samples, un écho en grains gelé : le même son qu'en direct, quoi qu'il s'y passe");
    demarrer();
    poser_kit();
    aller_au_fut(FUT_KICK);
    donner_au_fut(KIT_KICK);
    aller_au_fut(FUT_CHARLEY);
    donner_au_fut(KIT_OUVERT);
    P.batterie.muet = 0;
    P.etouffe[FUT_KICK] = P.etouffe[FUT_CHARLEY] = 1;
    P.batterie.echo[FUT_KICK] = P.batterie.echo[FUT_CHARLEY] = 100;
    P.echo_niveau = 100;
    P.echo_retour = 60;
    seq_appliquer();
    attendre(4);
    VERIFIER(samples_fut(FUT_KICK) && samples_fut(FUT_CHARLEY), "les fûts n'ont pas leurs samples");
    for (int cas = 0; cas < 3; cas++)
    {
        static const uint8_t ECHO[3][ECHO_GRAIN_OCTETS] = { { 0 }, { 5, 90, 70, 0 }, { 1, 64, 90, 1 } };
        memcpy(P.echo_grain, ECHO[cas], ECHO_GRAIN_OCTETS);
        seq_appliquer();
        VERIFIER(rendu_projet_lancer(&P, RENDU_TOUT, 4, DOSSIER_IMPORT), "cas %d : pas lancé", cas);
        while (rendu_projet_avancer(1))
            ;
        const uint32_t n = relire_r(son_r[0]);
        oter_r();
        VERIFIER(n > 65536 && crete_r(son_r[0], n) > 3000, "cas %d : %u trames", cas, n);
        direct_r(son_r[1], n);
        VERIFIER(!ecarts_r(n), "cas %d : %u trames sur %u ne sont pas celles du direct", cas, ecarts_r(n), n);
        // De nouveau, le direct touché entre deux tranches : une frappe étouffée,
        // un modèle à la place du sample, un autre groupe, un écho d'un autre réglage.
        const projet_t garde = P;
        VERIFIER(rendu_projet_lancer(&P, RENDU_TOUT, 4, DOSSIER_IMPORT), "cas %d : pas relancé", cas);
        while (rendu_projet_avancer(1))
        {
            static int16_t bout[2 * 700];
            const uint8_t dur[NB_SONS_FUT] = { 20, 30, 40, 50 };
            synthe_frappe(FUT_KICK, 127, 0);
            synthe_frappe(FUT_CHARLEY, 127, 9);
            synthe_batterie(FUT_CAISSE, 1, dur);
            synthe_etouffe(FUT_CHARLEY, 0);
            synthe_fut_sample(FUT_KICK, NULL);
            synthe_echo_grain(ECHO[(cas + 1) % 3]);
            moteur_rendre(bout, 700);
        }
        const uint32_t m = relire_r(son_r[0]);
        oter_r();
        VERIFIER(m == n && !ecarts_r(n), "cas %d : ce que le direct a joué s'entend dans le rendu (%u trames sur %u)", cas,
                 ecarts_r(n), n);
        P = garde;
        seq_appliquer();
        synthe_fut_sample(FUT_KICK, samples_fut(FUT_KICK));
        printf("  cas %d : %u trames, celles du direct, deux fois\n", cas, n);
    }
}

static void essai_rendus_miroir(void)
{
    titre("rendus : le miroir montre la page de son chef");
    static page_miroir_t pages[4];
    demarrer();
    P.nb_scenes = 1;
    P.scenes[0].cycle = 8;
    projet_valider(&P);         // les scènes ôtées sont à zéro, comme chez le miroir
    mener_g();
    page_rendus();
    regler(R_QUOI, KEY_RIGHT);
    regler(R_ECHO + EG_INTERVALLE, KEY_RIGHT);
    attendre(160);
    garder_page(&pages[0], "rendus");
    toucher(W_BOUTON, R_RENDRE);
    image(0, false, 0, 0);
    VERIFIER(rendu_projet_en_cours(), "le rendu est déjà fini");
    // (garder_page attend quatre images : le rendu y avance. Prise telle quelle.)
    pages[1] = pages[0];
    pages[1].nom = "rendus-en-cours";
    memcpy(pages[1].vue, ensemble()->vue, ENS_VUE);
    memcpy(pages[1].bas, dessin_image(BAS), sizeof(pages[1].bas));
    finir_r();
    oter_r();
    attendre(160);
    garder_page(&pages[2], "rendus-fini");
    toucher(W_BOUTON, R_REPRENDRE);
    finir_r();
    oter_r();
    garder_page(&pages[3], "rendus-repris");        // le message encore là
    ne_plus_mener_g();

    demarrer();
    for (int k = 0; k < 4; k++)
    {
        suivre_r(&pages[k].p, pages[k].vue, !k);
        comparer_au_chef(&pages[k], false);
    }
    // Et ce que montre une DS en miroir, le même (l'essai de la DS l'a gardé).
    FILE *f = fopen(FICHIER_MIROIR_R, "rb");
    if (!f)
        printf("  (pas de %s : passer d'abord ./interface pour comparer au miroir d'une DS)\n", FICHIER_MIROIR_R);
    static ecran_garde_t e;
    int lus = 0;
    for (; f && fread(&e, sizeof(e), 1, f) == 1; lus++)
    {
        suivre_r(&e.p, e.vue, false);
        int bas = 0;
        for (int i = 26 * LARGEUR; i < HAUTEUR * LARGEUR; i++)
            bas += dessin_image(BAS)[i] != e.bas[i];
        VERIFIER(!bas, "le miroir d'une DS, écran %d : %d pixels diffèrent", lus, bas);
    }
    if (f)
        fclose(f);
    printf("  %d écrans d'un miroir DS comparés\n", lus);
    ne_plus_suivre_g();
    // Rien du chef ne reste.
    page_rendus();
    VERIFIER(!present(W_BOUTON, R_PARTAGER) && present(W_BOUTON, R_RENDRE), "le fichier du chef reste après le miroir");
    verifier_ecrans();
}

static void essai_rendus(void)
{
    essai_rendus_ecran();
    essai_rendus_echo();
    essai_rendus_futs();
    essai_rendus_miroir();
}

// La page, un rendu en cours sur chaque ligne, un morceau rendu.
static void cibles_rendus(void)
{
    page_rendus();
    cibles_compo("Rendus");
    P.nb_scenes = 1;
    P.scenes[0].cycle = 8;
    toucher(W_BOUTON, R_RENDRE);
    VERIFIER(present(W_BOUTON, R_ANNULER), "le rendu est déjà fini");
    cibles_compo("Rendus, un rendu en cours");
    finir_r();
    oter_r();
    cibles_compo("Rendus, un morceau rendu");
    toucher(W_BOUTON, R_REPRENDRE);
    toucher(W_BOUTON, rendu_projet_en_cours() ? R_ANNULER : R_RENDRE);
    cibles_compo("Rendus, après une reprise");
    finir_r();
    oter_r();
}

#endif
