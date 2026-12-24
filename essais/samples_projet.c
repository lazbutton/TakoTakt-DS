// TakoTakt DS : essais des samples d'un projet (make -C essais).
//
// source/ds/samples.c et stockage.c tels qu'ils tournent sur la DS, sur un
// dossier du Mac (essais/samples-essai/) à la place de la carte : un projet
// chargé avec ses samples joue au bit près comme si on les donnait soi-même au
// synthé ; ce qui manque, ne tient pas ou ne se lit pas laisse jouer le patch ;
// la mémoire se compte, se partage et se rend.

#include <dirent.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sanitizer/allocator_interface.h>
#include <sys/stat.h>
#include <unistd.h>

#include <fat.h>

#include "../source/coeur/sequenceur.h"
#include "../source/ds/plateforme.h"
#include "../source/ds/samples.h"

static int echecs, essais;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[samples] %s\n", t);
}

static uint32_t graine = 0x5A3B1E5;
static uint32_t au_hasard(uint32_t n)
{
    return (hasard_suivant(&graine) >> 8) % n;
}

// La carte : un dossier du Mac.

#define RACINE "samples-essai"
#define SONS RACINE "/takotakt/sons/"

bool fatInitDefault(void) { return true; }
const char *fatGetDefaultDrive(void) { return RACINE "/"; }

static void vider(const char *dossier)
{
    DIR *d = opendir(dossier);
    struct dirent *e;
    while (d && (e = readdir(d)) != NULL)
    {
        if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, ".."))
            continue;
        char ch[512];
        snprintf(ch, sizeof(ch), "%s/%s", dossier, e->d_name);
        struct stat st;
        if (stat(ch, &st) == 0 && S_ISDIR(st.st_mode))
        {
            vider(ch);
            rmdir(ch);
        }
        else
        {
            remove(ch);
        }
    }
    if (d)
        closedir(d);
}

// La mémoire prêtée, un bloc par zone ; elle se refuse au-delà de « place ».
static size_t place = SIZE_MAX, prise;
static int reserves;

static void *reserver(size_t n)
{
    static uint32_t poids;
    if (samples_poids() != poids)       // un sample de plus, ou de moins
        prise = 0;
    poids = samples_poids();
    reserves++;
    if (poids + prise + n > place)
        return NULL;
    prise += n;
    return malloc(n);
}

// Des sons du Lab, gardés en mémoire pour les donner soi-même au synthé.

typedef struct
{
    sample_t s;
    patch_t patch;
} son_t;

static bool ecrire(void *f, const void *octets, uint32_t n)
{
    return fwrite(octets, 1, n, f) == n;
}

// « octets » par zone à peu près : une onde qui n'est celle d'aucun patch.
static son_t un_son(const char *fichier, int zones, int canaux, int frequence, uint32_t tete, uint32_t boucle)
{
    son_t x;
    memset(&x, 0, sizeof(x));
    x.patch = PREREGLAGES[prereglage_nomme("Orgue")].patch;
    x.s.frequence = (uint16_t)frequence;
    x.s.canaux = (uint8_t)canaux;
    x.s.nb_zones = (uint8_t)zones;
    fson_sample_t fs = { .frequence = x.s.frequence, .canaux = x.s.canaux, .nb_zones = x.s.nb_zones };
    fson_son_t f = { .nom = fichier, .patch = &x.patch, .sample = &fs };
    for (int z = 0; z < zones; z++)
    {
        uint32_t n = (tete + boucle) * (uint32_t)canaux;
        int16_t *ech = malloc(n * sizeof(int16_t));
        for (uint32_t i = 0; i < n; i++)
            ech[i] = (int16_t)(9000 * sin(i * (0.021 + 0.004 * z)) + 5000 * sin(i * 0.13 + z) + (int)(i % 61) * 40);
        int racine = 40 + 88 * z / zones, derniere = z == zones - 1 ? 127 : 40 + 88 * (z + 1) / zones - 6;
        x.s.zones[z] = (sample_zone_t){ .ech = ech, .tete = tete, .boucle = boucle, .racine = (uint8_t)racine,
                                        .centiemes = (int8_t)(z * 7 - 10), .derniere = (uint8_t)derniere };
        fs.zones[z] = (fson_zone_t){ .racine = (uint8_t)racine, .centiemes = (int8_t)(z * 7 - 10),
                                     .derniere = (uint8_t)derniere, .tete = tete, .boucle = boucle };
        f.zones[z] = ech;
    }
    char ch[128];
    snprintf(ch, sizeof(ch), SONS "%s.son", fichier);
    FILE *o = fopen(ch, "wb");
    VERIFIER(o && fson_ecrire(&f, ecrire, o) == FSON_OK, "%s ne s'écrit pas", ch);
    if (o)
        fclose(o);
    return x;
}

static void rendre_son(son_t *x)
{
    for (int z = 0; z < x->s.nb_zones; z++)
        free((void *)(uintptr_t)x->s.zones[z].ech);
}

// Change un octet d'un fichier (−1 : en ôte la fin, à partir de là).
static void abimer(const char *fichier, long ou, int octet)
{
    char ch[128];
    snprintf(ch, sizeof(ch), SONS "%s.son", fichier);
    if (octet < 0)
    {
        VERIFIER(truncate(ch, ou) == 0, "%s ne se coupe pas", ch);
        return;
    }
    FILE *f = fopen(ch, "r+b");
    fseek(f, ou, SEEK_SET);
    int avant = fgetc(f);
    fseek(f, ou, SEEK_SET);
    fputc(avant ^ octet, f);
    fclose(f);
}

static void copier(const char *de, const char *vers)
{
    char a[128], b[128];
    snprintf(a, sizeof(a), SONS "%s.son", de);
    snprintf(b, sizeof(b), SONS "%s.son", vers);
    FILE *f = fopen(a, "rb"), *g = fopen(b, "wb");
    int c;
    while ((c = fgetc(f)) != EOF)
        fputc(c, g);
    fclose(f);
    fclose(g);
}

// La DS s'allume : un synthé neuf, le projet au séquenceur.
static void allumer(projet_t *p)
{
    samples_oublier();
    synthe_init();
    seq_init(p);
}

#define TRAMES (2046 * BLOC)     // des blocs entiers : chaque lecture commence comme la précédente
static void jouer(int16_t son[2 * TRAMES])
{
    seq_lecture();
    moteur_rendre(son, TRAMES);
    seq_arret();
    // La fin d'un essai ne déborde pas sur le suivant.
    synthe_silence();
}

static int attentes;
static void attente(void)
{
    attentes++;
}

static son_t aurora, basse;

static void essai_carte(void)
{
    titre("un projet à samples, chargé de la carte, joue comme si on les donnait soi-même au synthé");
    static projet_t p, lu;
    static int16_t carte[2 * TRAMES], direct[2 * TRAMES], patch[2 * TRAMES];
    projet_defaut(&p);
    strcpy(p.nom, "Aux samples");
    strcpy(p.samples[PISTE_ACCORDS], "aurora");
    strcpy(p.samples[PISTE_BASSE], "basse");
    char fichier[FICHIER_MAX];
    VERIFIER(stockage_enregistrer("", &p, fichier) && !strcmp(fichier, "aux_samples"), "enregistré dans « %s »", fichier);
    VERIFIER(stockage_charger(fichier, &lu) && !memcmp(&lu, &p, sizeof(p)), "le projet ne revient pas tel quel");

    allumer(&lu);
    attentes = 0;
    synthe_attente = attente;
    samples_reserver = reserver;
    VERIFIER(samples_accorder(&lu) == 0, "des samples refusés");
    synthe_attente = NULL;
    for (int t = 0; t < NB_PISTES; t++)
        VERIFIER(samples_etat(t) == (t <= PISTE_BASSE ? SAMPLE_PRET : SAMPLE_AUCUN), "piste %d : état %d", t,
                 samples_etat(t));
    VERIFIER(samples_poids() == sample_octets(&aurora.s) + sample_octets(&basse.s), "%u octets", samples_poids());
    VERIFIER((uint32_t)attentes >= samples_poids() / FSON_BLOC, "le son rempli %d fois pour %u octets", attentes,
             samples_poids());
    int faits = reserves;
    VERIFIER(samples_accorder(&lu) == 0 && reserves == faits, "relu sans raison");
    jouer(carte);

    p = lu;
    allumer(&p);
    VERIFIER(synthe_sample(PISTE_ACCORDS, &aurora.s) && synthe_sample(PISTE_BASSE, &basse.s), "un sample refusé");
    jouer(direct);
    int ecart = -1;
    for (int i = 0; i < 2 * TRAMES && ecart < 0; i++)
        if (carte[i] != direct[i])
            ecart = i / 2;
    VERIFIER(ecart < 0, "la trame %d n'est pas celle de la lecture directe", ecart);

    allumer(&p);
    jouer(patch);
    long somme = 0;
    for (int i = 0; i < 2 * TRAMES; i++)
        somme += labs((long)carte[i] - patch[i]);
    VERIFIER(somme / (2 * TRAMES) > 100, "les samples ne s'entendent pas (écart moyen %ld)", somme / (2 * TRAMES));
}

static void essai_refus(void)
{
    titre("absent, illisible, sans sample, trop lourd, sans carte : la piste joue son patch et garde le nom");
    static projet_t p, sans;
    static int16_t a[2 * TRAMES], b[2 * TRAMES];
    copier("aurora", "abime");
    abimer("abime", 4000, 0x20);        // un échantillon de la première zone
    copier("aurora", "coupe");
    abimer("coupe", 5000, -1);
    copier("aurora", "a_venir");
    abimer("a_venir", 4, 0x08);         // une autre version : l'en-tête ne se croit plus
    fson_son_t f = { .nom = "Patch seul", .patch = &aurora.patch };
    FILE *o = fopen(SONS "patch.son", "wb");
    fson_ecrire(&f, ecrire, o);
    fclose(o);
    // Au-delà du plafond, sans en garder deux millions d'octets de plus ici.
    son_t lourd = un_son("lourd", 1, 2, SAMPLE_FREQ_PLEINE, 0, SAMPLES_OCTETS_MAX / 4 + 1);
    rendre_son(&lourd);

    static const struct { const char *fichier; int etat; } CAS[] =
    {
        { "nulle_part", SAMPLE_ABSENT }, { "abime", SAMPLE_ILLISIBLE }, { "coupe", SAMPLE_ILLISIBLE },
        { "a_venir", SAMPLE_ILLISIBLE }, { "patch", SAMPLE_ILLISIBLE }, { "lourd", SAMPLE_LOURD },
        { "../sons/aurora", SAMPLE_ABSENT },
    };
    projet_defaut(&sans);
    allumer(&sans);
    jouer(b);
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        p = sans;
        strcpy(p.samples[PISTE_ACCORDS], CAS[i].fichier);
        allumer(&p);
        VERIFIER(samples_accorder(&p) == 1u << PISTE_ACCORDS, "%s : le refus n'est pas dit", CAS[i].fichier);
        VERIFIER(samples_etat(PISTE_ACCORDS) == CAS[i].etat && !samples_lire(PISTE_ACCORDS), "%s : état %d",
                 CAS[i].fichier, samples_etat(PISTE_ACCORDS));
        VERIFIER(samples_poids() == 0, "%s : %u octets gardés", CAS[i].fichier, samples_poids());
        VERIFIER(samples_accorder(&p) == 0, "%s : le refus se redit à chaque image", CAS[i].fichier);
        VERIFIER(!strcmp(p.samples[PISTE_ACCORDS], CAS[i].fichier), "le nom ne reste pas");
        jouer(a);
        VERIFIER(!memcmp(a, b, sizeof(a)), "%s : la piste ne joue pas son patch", CAS[i].fichier);
    }

    // Le fichier arrive ensuite (l'iPhone) : le projet rouvert le trouve.
    strcpy(p.samples[PISTE_ACCORDS], "arrive");
    samples_accorder(&p);
    copier("basse", "arrive");
    VERIFIER(samples_etat(PISTE_ACCORDS) == SAMPLE_ABSENT, "état %d", samples_etat(PISTE_ACCORDS));
    samples_oublier();
    VERIFIER(samples_accorder(&p) == 0 && samples_etat(PISTE_ACCORDS) == SAMPLE_PRET, "rouvert : état %d",
             samples_etat(PISTE_ACCORDS));
}

static void essai_memoire(void)
{
    titre("la mémoire : un fichier pour deux pistes, le plafond, rendue quand plus rien ne la joue");
    static projet_t p;
    projet_vide(&p);
    allumer(&p);
    strcpy(p.samples[0], "aurora");
    strcpy(p.samples[2], "Aurora");     // la carte ne distingue pas les deux
    VERIFIER(samples_accorder(&p) == 0 && samples_poids() == sample_octets(&aurora.s), "partagé : %u octets",
             samples_poids());
    VERIFIER(samples_lire(0) == samples_lire(2) && samples_lire(0), "deux copies du même fichier");
    VERIFIER(samples_reste(1) == SAMPLES_OCTETS_MAX - samples_poids() && samples_reste(0) == samples_reste(1),
             "il resterait %u à la piste 1, %u à la piste 0", samples_reste(1), samples_reste(0));
    p.samples[0][0] = 0;
    VERIFIER(samples_accorder(&p) == 0 && samples_etat(0) == SAMPLE_AUCUN && samples_etat(2) == SAMPLE_PRET
             && samples_reste(2) == SAMPLES_OCTETS_MAX, "l'autre piste a perdu le sien");
    p.samples[2][0] = 0;
    VERIFIER(samples_accorder(&p) == 0 && samples_poids() == 0, "%u octets gardés pour rien", samples_poids());

    // Deux moitiés du plafond tiennent juste ; rien de plus.
    son_t m1 = un_son("moitie_1", 2, 1, SAMPLE_FREQ_DEMI, 0, SAMPLES_OCTETS_MAX / 8);
    son_t m2 = un_son("moitie_2", 1, 2, SAMPLE_FREQ_PLEINE, SAMPLES_OCTETS_MAX / 16, SAMPLES_OCTETS_MAX / 16);
    rendre_son(&m1);
    rendre_son(&m2);
    son_t petit = un_son("petit", 1, 1, SAMPLE_FREQ_DEMI, 1, 0);        // une trame, deux octets
    rendre_son(&petit);
    strcpy(p.samples[0], "moitie_1");
    strcpy(p.samples[1], "moitie_2");
    strcpy(p.samples[2], "petit");
    VERIFIER(samples_accorder(&p) == 1u << 2 && samples_poids() == SAMPLES_OCTETS_MAX && samples_reste(2) == 0,
             "%u octets, il en reste %u", samples_poids(), samples_reste(2));
    VERIFIER(samples_etat(2) == SAMPLE_LOURD, "deux octets de trop : état %d", samples_etat(2));

    // Les places se donnent dans l'ordre des pistes : la piste 2 garde la
    // sienne quand la 3 change, pas quand la 0 en a besoin ; et le résultat est
    // celui d'un projet qu'on ouvre.
    strcpy(p.samples[1], "");
    strcpy(p.samples[2], "moitie_2");
    strcpy(p.samples[3], "basse");
    VERIFIER(samples_accorder(&p) == 1u << 3 && samples_etat(2) == SAMPLE_PRET && samples_etat(3) == SAMPLE_LOURD,
             "la piste 3 : %d", samples_etat(3));
    strcpy(p.samples[1], "aurora");
    samples_accorder(&p);
    int etats[NB_PISTES];
    for (int t = 0; t < NB_PISTES; t++)
        etats[t] = samples_etat(t);
    VERIFIER(etats[1] == SAMPLE_PRET && etats[2] == SAMPLE_LOURD, "aurora avant moitie_2 : %d, %d", etats[1], etats[2]);
    samples_oublier();
    samples_accorder(&p);
    for (int t = 0; t < NB_PISTES; t++)
        VERIFIER(samples_etat(t) == etats[t], "rouvert, la piste %d passe de %d à %d", t, etats[t], samples_etat(t));

    titre("la mémoire : la DS n'en a plus, ou plus d'un seul tenant");
    projet_vide(&p);
    allumer(&p);
    samples_accorder(&p);
    prise = 0;
    place = sample_octets(&aurora.s) / 2;   // la première zone passe, pas les autres
    strcpy(p.samples[1], "aurora");
    size_t octets = __sanitizer_get_current_allocated_bytes();
    VERIFIER(samples_accorder(&p) == 2 && samples_etat(1) == SAMPLE_LOURD && samples_poids() == 0,
             "une mémoire trop petite : état %d, %u octets", samples_etat(1), samples_poids());
    VERIFIER(__sanitizer_get_current_allocated_bytes() == octets, "les premières zones ne sont pas rendues");
    place = SIZE_MAX;
    samples_oublier();
    VERIFIER(samples_accorder(&p) == 0 && samples_etat(1) == SAMPLE_PRET, "revenue : état %d", samples_etat(1));
    // Pas de place à côté d'aurora : tout se relit, et le premier l'emporte.
    place = sample_octets(&basse.s);
    strcpy(p.samples[0], "basse");
    VERIFIER(samples_accorder(&p) == 2 && samples_etat(0) == SAMPLE_PRET && samples_etat(1) == SAMPLE_LOURD,
             "relu dans l'ordre : %d, %d", samples_etat(0), samples_etat(1));
    place = SIZE_MAX;
}

// Une piste qui attend son sample se tait, sans jouer entre-temps les
// oscillateurs de son patch ; le reste continue. Le son est rendu pendant la
// lecture, comme sur la DS.
static int16_t pendant[2 * BLOC * 4096];
static int rendus;
static void rendre_pendant(void)
{
    if (rendus < 4096)
        moteur_rendre(pendant + 2 * BLOC * rendus++, BLOC);
}

static int crete(const int16_t *s, int trames)
{
    int c = 0;
    for (int i = 0; i < 2 * trames; i++)
        c = abs(s[i]) > c ? abs(s[i]) : c;
    return c;
}

static void essai_pendant(void)
{
    titre("pendant la lecture : la piste se tait en 20 ms, sans passer par ses oscillateurs");
    static projet_t p;
    projet_vide(&p);
    p.echo_niveau = 0;
    patch_t *pa = &p.pistes[0].patch;
    *pa = PREREGLAGES[prereglage_nomme("Orgue")].patch;
    pa->p[P_ECHO] = 0;
    strcpy(p.samples[0], "aurora");
    allumer(&p);
    samples_accorder(&p);
    static int16_t s[2 * 8192];
    synthe_note_on(0, 60, 100);
    moteur_rendre(s, 8192);
    VERIFIER(crete(s, 8192) > 1000, "la note ne sonne pas (%d)", crete(s, 8192));
    strcpy(p.samples[0], "moitie_1");
    rendus = 0;
    synthe_attente = rendre_pendant;
    samples_accorder(&p);
    synthe_attente = NULL;
    int debut = TRAMES_MS(20) / BLOC + 1;
    VERIFIER(rendus > debut + 20, "seulement %d blocs pendant la lecture", rendus);
    int c = crete(pendant + 2 * BLOC * debut, (rendus - debut) * BLOC);
    VERIFIER(c <= 2, "la piste sonne encore pendant la lecture (%d)", c);
    int saut = 0;
    int16_t dernier = s[2 * 8191];
    for (int i = 0; i < rendus * BLOC; i++)
    {
        saut = abs(pendant[2 * i] - dernier) > saut ? abs(pendant[2 * i] - dernier) : saut;
        dernier = pendant[2 * i];
    }
    int normal = 0;
    for (int i = 1; i < 8192; i++)
        normal = abs(s[2 * i] - s[2 * i - 2]) > normal ? abs(s[2 * i] - s[2 * i - 2]) : normal;
    VERIFIER(saut <= normal * 5 / 4, "un claquement : un saut de %d (au plus %d dans la note)", saut, normal);
    synthe_note_off(0, 60);
    synthe_note_on(0, 62, 100);
    moteur_rendre(s, 8192);
    VERIFIER(samples_etat(0) == SAMPLE_PRET && crete(s, 8192) > 1000, "le nouveau sample ne sonne pas (%d)",
             crete(s, 8192));
}

// Pendant la lecture, le garde-fou voit un processeur plein et des décrochages
// (ouvrir un fichier dépasse l'avance du son sur la 3DS) : il n'ôte rien. Il
// revient à la demi-seconde d'après.
static void fenetre_pleine(void)
{
    synthe_garde_fou(0, 60, true);
}

static void essai_garde_fou(void)
{
    titre("le garde-fou n'ôte pas de voix pour une carte lente, et revient ensuite");
    static projet_t p;
    projet_vide(&p);
    allumer(&p);
    samples_accorder(&p);
    int avant = synthe_voix_permises();
    strcpy(p.samples[0], "aurora");
    synthe_attente = fenetre_pleine;
    samples_accorder(&p);
    synthe_attente = NULL;
    VERIFIER(synthe_voix_permises() == avant, "%d voix au lieu de %d pendant la lecture", synthe_voix_permises(), avant);
    fenetre_pleine();       // celle que la lecture finissait
    VERIFIER(synthe_voix_permises() == avant, "%d voix au lieu de %d juste après", synthe_voix_permises(), avant);
    fenetre_pleine();
    VERIFIER(synthe_voix_permises() < avant, "le garde-fou ne revient pas (%d voix)", synthe_voix_permises());
    // Un fichier absent coûte aussi une ouverture.
    synthe_init();
    strcpy(p.samples[0], "nulle_part");
    samples_accorder(&p);
    fenetre_pleine();
    VERIFIER(synthe_voix_permises() == avant, "%d voix au lieu de %d, un fichier absent", synthe_voix_permises(), avant);
}

// Des noms au hasard sur les pistes, pendant que ça joue : jamais plus que le
// plafond, toujours le résultat d'un projet qu'on ouvre, et aucune lecture dans
// une mémoire rendue (AddressSanitizer).
static void essai_hasard(void)
{
    titre("au hasard : 400 projets de suite pendant que ça joue");
    static const char *const NOMS[] = { "", "", "aurora", "basse", "AURORA", "moitie_1", "moitie_2", "petit", "nulle_part",
                                        "abime", "patch", "lourd", "arrive" };
    static projet_t p;
    projet_defaut(&p);
    allumer(&p);
    size_t octets = __sanitizer_get_current_allocated_bytes();
    seq_lecture();
    static int16_t s[2 * 1200];
    int prets = 0, lourds = 0;
    for (int i = 0; i < 400; i++)
    {
        int combien = 1 + (int)au_hasard(3);
        for (int k = 0; k < combien; k++)
            snprintf(p.samples[au_hasard(NB_PISTES)], FICHIER_MAX, "%s", NOMS[au_hasard(sizeof(NOMS) / sizeof(NOMS[0]))]);
        p.solo = au_hasard(8) == 0;
        seq_appliquer();
        if (au_hasard(6) == 0)
            samples_oublier();
        rendus = 0;
        synthe_attente = i % 3 ? rendre_pendant : NULL;
        samples_accorder(&p);
        synthe_attente = NULL;
        moteur_rendre(s, 1 + (int)au_hasard(1200));
        VERIFIER(samples_poids() <= SAMPLES_OCTETS_MAX, "%u octets", samples_poids());
        int etats[NB_PISTES];
        for (int t = 0; t < NB_PISTES; t++)
        {
            etats[t] = samples_etat(t);
            VERIFIER((etats[t] == SAMPLE_PRET) == (samples_lire(t) != NULL)
                     && (etats[t] == SAMPLE_AUCUN) == !p.samples[t][0], "piste %d, « %s » : état %d", t, p.samples[t],
                     etats[t]);
            prets += etats[t] == SAMPLE_PRET;
            lourds += etats[t] == SAMPLE_LOURD;
        }
        if (i % 8 == 0)
        {
            samples_oublier();
            samples_accorder(&p);
            for (int t = 0; t < NB_PISTES; t++)
                VERIFIER(samples_etat(t) == etats[t], "projet %d rouvert, piste %d : %d au lieu de %d", i, t,
                         samples_etat(t), etats[t]);
        }
    }
    VERIFIER(prets > 100 && lourds > 20, "%d prêts, %d trop lourds : le hasard n'essaie rien", prets, lourds);
    seq_arret();
    projet_vide(&p);
    samples_accorder(&p);
    VERIFIER(samples_poids() == 0 && __sanitizer_get_current_allocated_bytes() == octets, "%zu octets gardés",
             __sanitizer_get_current_allocated_bytes() - octets);
}

int main(void)
{
    vider(RACINE);
    mkdir(RACINE, 0777);
    static projet_t vide;
    synthe_init();
    projet_vide(&vide);
    strcpy(vide.samples[0], "aurora");
    VERIFIER(samples_accorder(&vide) == 1 && samples_etat(0) == SAMPLE_ABSENT, "sans carte : état %d", samples_etat(0));
    VERIFIER(stockage_init(), "pas de carte");
    aurora = un_son("aurora", 3, 2, SAMPLE_FREQ_PLEINE, 7000, 9000);
    basse = un_son("basse", 1, 1, SAMPLE_FREQ_DEMI, 30000, 0);
    essai_carte();
    essai_refus();
    essai_memoire();
    essai_pendant();
    essai_garde_fou();
    essai_hasard();
    rendre_son(&aurora);
    rendre_son(&basse);
    vider(RACINE);
    rmdir(RACINE);
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
