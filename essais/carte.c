// TakoTakt DS : essais de la carte sur le Mac (make -C essais).
//
// source/ds/stockage.c tel qu'il tourne sur la DS, sur un dossier du Mac
// (essais/carte-essai/, vidé à chaque essai) à la place de la carte : les
// fichiers nommés d'après leur projet, renommés avec lui, les copies du même
// nom, les fichiers venus du Mac, et la reprise de ce qui vient d'avant (les
// fichiers numérotés, les 8 emplacements, les réglages de 56 octets avec le
// numéro du projet en cours) ; et les sons du Lab (takotakt/sons/).

#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include <fat.h>

#include "../source/ds/autre_jeu.h"
#include "../source/ds/plateforme.h"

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
    printf("[carte] %s\n", t);
}

// La carte : un dossier du Mac.

#define RACINE "carte-essai"

bool fatInitDefault(void) { return true; }
const char *fatGetDefaultDrive(void) { return RACINE "/"; }

static void vider(const char *dossier)
{
    DIR *d = opendir(dossier);
    if (!d)
        return;
    struct dirent *e;
    while ((e = readdir(d)) != NULL)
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
    closedir(d);
}

static void carte_vide(void)
{
    vider(RACINE);
    mkdir(RACINE, 0777);
}

static bool present(const char *chemin)
{
    struct stat st;
    return stat(chemin, &st) == 0;
}

// Les fichiers .sds du dossier des projets, triés, séparés par des espaces.
static void contenu(char *t, size_t n)
{
    char noms[64][64];
    int nb = 0;
    DIR *d = opendir(RACINE "/takotakt/projets");
    struct dirent *e;
    while (d && (e = readdir(d)) != NULL && nb < 64)
        if (e->d_name[0] != '.')
            snprintf(noms[nb++], sizeof(noms[0]), "%s", e->d_name);
    if (d)
        closedir(d);
    qsort(noms, (size_t)nb, sizeof(noms[0]), (int (*)(const void *, const void *))strcmp);
    t[0] = 0;
    for (int i = 0; i < nb; i++)
        snprintf(t + strlen(t), n - strlen(t), "%s%s", i ? " " : "", noms[i]);
}

static void ecrire_fichier(const char *chemin, const void *data, size_t taille)
{
    FILE *f = fopen(chemin, "wb");
    if (f)
    {
        fwrite(data, 1, taille, f);
        fclose(f);
    }
}

static projet_t projet_nomme(const char *nom)
{
    projet_t p;
    projet_vide(&p);
    snprintf(p.nom, sizeof(p.nom), "%s", nom);
    return p;
}

static int mains;            // combien de fois la carte a rendu la main au son
static void rendre_la_main(void)
{
    mains++;
}

static long taille_de(const char *chemin);

static void essai_nommes(void)
{
    titre("une carte neuve");
    carte_vide();
    VERIFIER(stockage_init() && stockage_pret(), "la carte n'est pas prête");
    VERIFIER(present(RACINE "/takotakt/projets"), "pas de dossier des projets");
    fiche_projet_t liste[8];
    VERIFIER(stockage_lister(liste, 8, NULL) == 0, "une carte neuve a des projets");

    titre("le fichier porte le nom du projet");
    char f[FICHIER_MAX], t[512];
    projet_t p = projet_nomme("Démo");
    VERIFIER(stockage_enregistrer("", &p, f) && !strcmp(f, "demo"), "Démo dans « %s »", f);
    VERIFIER(present(RACINE "/takotakt/projets/demo.sds"), "pas de demo.sds");
    char courant[FICHIER_MAX];
    strcpy(courant, f);
    VERIFIER(stockage_enregistrer(courant, &p, f) && !strcmp(f, "demo"), "réenregistré dans « %s »", f);

    titre("une copie du même nom, puis un projet renommé");
    VERIFIER(stockage_enregistrer("", &p, f) && !strcmp(f, "demo_2"), "la copie dans « %s »", f);
    p = projet_nomme("Mon morceau");
    VERIFIER(stockage_enregistrer(courant, &p, courant) && !strcmp(courant, "mon_morceau"), "renommé dans « %s »",
             courant);
    contenu(t, sizeof(t));
    VERIFIER(!strcmp(t, "demo_2.sds mon_morceau.sds"), "sur la carte : %s", t);

    titre("la liste, triée par nom, et ce qu'on y lit");
    int n = stockage_lister(liste, 8, NULL);
    VERIFIER(n == 2 && !strcmp(liste[0].nom, "Démo") && !strcmp(liste[0].fichier, "demo_2")
             && !strcmp(liste[1].nom, "Mon morceau") && !strcmp(liste[1].fichier, "mon_morceau"),
             "%d : %s (%s), %s (%s)", n, liste[0].nom, liste[0].fichier, liste[1].nom, liste[1].fichier);
    projet_t lu;
    VERIFIER(stockage_charger("mon_morceau", &lu) && !strcmp(lu.nom, "Mon morceau"), "relu « %s »", lu.nom);
    VERIFIER(stockage_existe("demo_2") && !stockage_existe("demo"), "existe : demo_2 %d, demo %d",
             stockage_existe("demo_2"), stockage_existe("demo"));

    titre("la version du fichier : la 10 tant que tout est en A, la 11 dès qu'une scène a ses accords ; un illisible ne touche à rien");
    {
        uint8_t o[8] = { 0 };
        projet_t q;
        projet_defaut(&q);
        strcpy(q.nom, "Par scène");
        VERIFIER(stockage_enregistrer("", &q, f) && taille_de(RACINE "/takotakt/projets/par_scene.sds") == TAILLE_V10, "%ld octets",
                 taille_de(RACINE "/takotakt/projets/par_scene.sds"));
        FILE *g = fopen(RACINE "/takotakt/projets/par_scene.sds", "rb");
        VERIFIER(g && fread(o, 1, 8, g) == 8 && o[4] == 10 && q.version == PROJET_VERSION, "version %d", o[4]);
        if (g)
            fclose(g);
        VERIFIER(stockage_charger("par_scene", &lu) && !memcmp(&lu, &q, sizeof(q)), "en version 10, il ne revient pas tel quel");
        VERIFIER(projet_detacher(&q, 2) && stockage_enregistrer(f, &q, f)
                 && taille_de(RACINE "/takotakt/projets/par_scene.sds") == (long)sizeof(projet_t), "à deux progressions : %ld octets",
                 taille_de(RACINE "/takotakt/projets/par_scene.sds"));
        VERIFIER(stockage_charger("par_scene", &lu) && !memcmp(&lu, &q, sizeof(q)), "à deux progressions, il ne revient pas tel quel");
        o[4] = PROJET_VERSION + 1;
        ecrire_fichier(RACINE "/takotakt/projets/par_scene.sds", o, sizeof(o));
        lu = q;
        VERIFIER(!stockage_charger("par_scene", &lu) && !memcmp(&lu, &q, sizeof(q)), "illisible, il a changé le projet ouvert");
        VERIFIER(stockage_supprimer("par_scene"), "pas supprimé");
    }

    titre("un fichier venu du Mac, avec son nom à lui");
    p = projet_nomme("Venu du Mac");
    ecrire_fichier(RACINE "/takotakt/projets/Copie de Mac.sds", &p, sizeof(p));
    ecrire_fichier(RACINE "/takotakt/projets/._Copie de Mac.sds", "\0\0", 2);  // ce que le Mac laisse
    ecrire_fichier(RACINE "/takotakt/projets/notes.txt", "x", 1);
    n = stockage_lister(liste, 8, NULL);
    VERIFIER(n == 3 && !strcmp(liste[2].fichier, "Copie de Mac"), "%d projets, le dernier « %s »", n,
             n == 3 ? liste[2].fichier : "");
    mains = 0;
    VERIFIER(stockage_lister(liste, 8, rendre_la_main) == 3 && mains == 3, "la main rendue %d fois au son pour 3 projets", mains);
    VERIFIER(stockage_charger("Copie de Mac", &lu) && !strcmp(lu.nom, "Venu du Mac"), "pas relu");
    strcpy(courant, "Copie de Mac");
    VERIFIER(stockage_enregistrer(courant, &lu, courant) && !strcmp(courant, "venu_du_mac"),
             "réenregistré dans « %s »", courant);
    VERIFIER(!present(RACINE "/takotakt/projets/Copie de Mac.sds"), "l'ancien nom reste");

    titre("supprimer ; un nom qui sortirait du dossier");
    VERIFIER(stockage_supprimer("demo_2") && !stockage_existe("demo_2"), "demo_2 reste");
    p = projet_nomme("Victime");
    ecrire_fichier(RACINE "/takotakt/victime.sds", &p, sizeof(p));
    VERIFIER(!stockage_charger("../victime", &lu) && !stockage_supprimer("../victime")
             && !stockage_existe("../victime"), "un chemin hors du dossier est accepté");
    VERIFIER(!stockage_charger("", &lu) && !stockage_supprimer("") && !stockage_existe(""),
             "un fichier vide est accepté");
    p = projet_nomme("Démo");
    VERIFIER(stockage_enregistrer("../victime", &p, f) && !strcmp(f, "demo")
             && present(RACINE "/takotakt/victime.sds"), "venu d'un chemin hors du dossier : « %s »", f);

    titre("les réglages : le projet en cours par son fichier");
    config_t c, r;
    config_defaut(&c);
    strcpy(c.fichier, "mon_morceau");
    c.accent = 2;
    c.muet_miroir = 1;
    VERIFIER(config_ecrire(&c) && config_lire(&r) && !strcmp(r.fichier, "mon_morceau") && r.accent == 2
                 && r.muet_miroir == 1,
             "relu « %s », accent %d, son ici %d", r.fichier, r.accent, !r.muet_miroir);
    c.muet_miroir = 9;
    VERIFIER(config_ecrire(&c) && config_lire(&r) && r.muet_miroir == 1, "son ici éteint relu %d", r.muet_miroir);
    c.muet_miroir = 0;
    strcpy(c.fichier, "../x");
    config_ecrire(&c);
    VERIFIER(config_lire(&r) && !r.fichier[0], "un fichier hors du dossier relu : « %s »", r.fichier);

    titre("les réglages : le processeur ; ceux d'avant lui (88 octets) se relisent, avec celui de la machine");
    config_defaut(&c);
    VERIFIER(c.processeur == PROC_DEFAUT && config_processeur(&c) == PROC_NORMAL, "par défaut : %d, la DS : %d",
             c.processeur, config_processeur(&c));
    strcpy(c.fichier, "mon_morceau");
    c.processeur = PROC_LEGER;
    VERIFIER(config_ecrire(&c) && config_lire(&r) && r.processeur == PROC_LEGER && config_processeur(&r) == PROC_LEGER,
             "léger relu %d", r.processeur);
    // Venu de l'iPhone (le maximum), ou abîmé : celui de la machine.
    c.processeur = PROC_MAX;
    VERIFIER(config_ecrire(&c) && config_lire(&r) && r.processeur == PROC_DEFAUT, "le maximum relu %d sur la DS",
             r.processeur);
    c.processeur = 200;
    VERIFIER(config_ecrire(&c) && config_lire(&r) && r.processeur == PROC_DEFAUT, "200 relu %d", r.processeur);
    c.processeur = PROC_LEGER;
    c.accent = 1;
    ecrire_fichier(RACINE "/takotakt/reglages.bin", &c, CONFIG_TAILLE_2);
    VERIFIER(config_lire(&r) && r.processeur == PROC_DEFAUT && r.accent == 1 && !strcmp(r.fichier, "mon_morceau"),
             "les réglages d'avant le processeur : relus %d, accent %d, « %s »", r.processeur, r.accent, r.fichier);
    ecrire_fichier(RACINE "/takotakt/reglages.bin", &c, CONFIG_TAILLE_2 - 1);
    VERIFIER(!config_lire(&r), "des réglages coupés court sont acceptés");
}

// Les sons du Lab

#define SONS RACINE "/takotakt/sons/"

static bool ecrire_son(void *ctx, const void *octets, uint32_t n)
{
    return fwrite(octets, 1, n, ctx) == n;
}

// Écrit un .son comme le Lab : un patch, ou un sample d'une zone.
static patch_t son(const char *chemin, const char *nom, int prereglage, bool sample)
{
    static int16_t trames[6000];
    static const uint8_t recette[90] = { 1, 2, 3 };
    fson_sample_t s = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1,
                        .zones = { { .racine = 60, .derniere = 127, .tete = 5000, .boucle = 1000 } } };
    fson_son_t x = { .nom = nom, .patch = &PREREGLAGES[prereglage].patch, .recette = recette, .recette_octets = 90,
                     .sample = sample ? &s : NULL, .zones = { trames } };
    FILE *f = fopen(chemin, "wb");
    VERIFIER(f && fson_ecrire(&x, ecrire_son, f) == FSON_OK, "%s ne s'écrit pas", chemin);
    if (f)
        fclose(f);
    return PREREGLAGES[prereglage].patch;
}

// Change un octet d'un fichier, ou (octet −1) le coupe là.
static void abimer(const char *chemin, long ou, int octet)
{
    if (octet < 0)
    {
        VERIFIER(truncate(chemin, ou) == 0, "%s ne se coupe pas", chemin);
        return;
    }
    FILE *f = fopen(chemin, "r+b");
    fseek(f, ou, SEEK_SET);
    fputc(octet, f);
    fclose(f);
}

static int entre_deux;

static void entre(void)
{
    entre_deux++;
}

static void essai_sons(void)
{
    titre("les sons du Lab : le dossier créé au démarrage ; sans lui, ou vide, aucun son");
    carte_vide();
    VERIFIER(stockage_init() && present(SONS), "pas de dossier des sons");
    rmdir(SONS);
    static fiche_lab_t l[SONS_LAB_MAX];
    VERIFIER(stockage_lister_sons(l, SONS_LAB_MAX, NULL) == 0, "des sons sans dossier");
    mkdir(SONS, 0777);
    VERIFIER(stockage_lister_sons(l, SONS_LAB_MAX, entre) == 0 && entre_deux == 0, "des sons dans un dossier vide");

    titre("les sons du Lab : un patch et ses réglages, un sample et son poids, triés par nom");
    patch_t verre = son(SONS "verre_doux.son", "Verre doux", 3, false);
    patch_t brume = son(SONS "BRUME~1.SON", "brume large", 2, false);     // l'extension comme FAT l'écrit
    son(SONS "aurora.son", "Aurora", 0, true);
    ecrire_fichier(SONS "._aurora.son", "\0\0", 2);     // ce que le Mac laisse
    ecrire_fichier(SONS "notes.txt", "x", 1);
    int n = stockage_lister_sons(l, SONS_LAB_MAX, entre);
    VERIFIER(n == 3 && entre_deux == 3, "%d sons, %d fois entre deux", n, entre_deux);
    VERIFIER(!strcmp(l[0].entete.nom, "Aurora") && l[0].entete.forme == FSON_SAMPLE && l[0].entete.poids == 12000
                 && l[0].entete.nb_zones == 1 && !strcmp(l[0].fichier, "aurora"),
             "le sample : « %s » (%s), forme %d, %u octets", l[0].entete.nom, l[0].fichier, l[0].entete.forme,
             (unsigned)l[0].entete.poids);
    VERIFIER(!strcmp(l[1].entete.nom, "brume large") && l[1].entete.forme == FSON_PATCH
                 && !memcmp(&l[1].patch, &brume, sizeof(brume)) && !strcmp(l[1].fichier, "BRUME~1"),
             "le patch : « %s » (%s)", l[1].entete.nom, l[1].fichier);
    VERIFIER(!strcmp(l[2].entete.nom, "Verre doux") && !memcmp(&l[2].patch, &verre, sizeof(verre)), "l'autre : « %s »",
             l[2].entete.nom);
    VERIFIER(stockage_lister_sons(l, 2, NULL) == 2, "plus de sons que la liste n'en tient");

    titre("les sons du Lab : coupés, abîmés, d'une version à venir ou pas des sons, ils n'y sont pas");
    son(SONS "coupe.son", "Coupé", 1, false);
    abimer(SONS "coupe.son", 100, -1);
    son(SONS "abime.son", "Abîmé", 1, false);
    abimer(SONS "abime.son", 64 + 12 + 5, 200);     // un réglage du patch : l'en-tête, lui, est bon
    son(SONS "demain.son", "Demain", 1, false);
    abimer(SONS "demain.son", 4, 2);
    ecrire_fichier(SONS "vide.son", "", 0);
    ecrire_fichier(SONS "projet.son", "SDSP rien d'un son", 18);
    mkdir(SONS "dossier.son", 0777);
    n = stockage_lister_sons(l, SONS_LAB_MAX, NULL);
    VERIFIER(n == 3 && !strcmp(l[0].entete.nom, "Aurora") && !strcmp(l[2].entete.nom, "Verre doux"),
             "%d sons, le premier « %s »", n, l[0].entete.nom);
}

// Un fichier de la carte, entier, en mémoire.
static uint8_t *contenu_de(const char *chemin, long *n)
{
    FILE *f = fopen(chemin, "rb");
    *n = 0;
    if (!f)
        return NULL;
    fseek(f, 0, SEEK_END);
    *n = ftell(f);
    rewind(f);
    uint8_t *o = malloc((size_t)*n + 1);
    *n = (long)fread(o, 1, (size_t)*n, f);
    fclose(f);
    return o;
}

static const fiche_lab_t *fiche_de(const fiche_lab_t *l, int n, const char *fichier)
{
    for (int i = 0; i < n; i++)
        if (!strcmp(l[i].fichier, fichier))
            return &l[i];
    return NULL;
}

// « TYPE » entre l'en-tête et la suite d'un .son, comme le Lab le pose.
static void typer(const char *chemin, uint8_t type)
{
    long n;
    uint8_t *o = contenu_de(chemin, &n), *t = malloc((size_t)n + 20);
    memcpy(t, o, FSON_ENTETE);
    memcpy(t + FSON_ENTETE, "TYPE\1\0\0\0", 8);
    memset(t + FSON_ENTETE + 8, 0, 12);
    t[FSON_ENTETE + 12] = type;
    memcpy(t + FSON_ENTETE + 20, o + FSON_ENTETE, (size_t)n - FSON_ENTETE);
    const uint32_t c1 = fson_crc(0, t + FSON_ENTETE, 8), c2 = fson_crc(0, t + FSON_ENTETE + 12, 4), octets = (uint32_t)n + 20;
    memcpy(t + FSON_ENTETE + 8, &c1, 4);
    memcpy(t + FSON_ENTETE + 16, &c2, 4);
    memcpy(t + 8, &octets, 4);
    const uint32_t c = fson_crc(0, t, 60);
    memcpy(t + 60, &c, 4);
    ecrire_fichier(chemin, t, (int)octets);
    free(o);
    free(t);
}

static int attentes_copie;
static void attente_copie(void)
{
    attentes_copie++;
}

static void essai_ranger(void)
{
    titre("ranger les sons : la liste donne le favori, l'étiquette, la date et ce que le fichier porte de plus");
    carte_vide();
    VERIFIER(stockage_init() && present(RACINE "/takotakt/import") && present(RACINE "/takotakt/rendus"),
             "pas de dossiers import/ et rendus/");
    static fiche_lab_t l[SONS_LAB_MAX];
    son(SONS "aurora.son", "Aurora", 0, true);
    son(SONS "verre_doux.son", "Verre doux", 3, false);
    // Un son du sampler, comme le Lab l'écrira : rangé, avec un nuage, un tempo, une table et une prise.
    static int16_t trames[6000];
    static const uint8_t nuage[GRAIN_OCTETS] = { 1, 40, 60, 64, 150 };
    const fson_sample_t fs = { .frequence = FSON_FREQ_HAUTE, .canaux = 1, .nb_zones = 1,
                               .zones = { { .racine = 60, .derniere = 127, .tete = 2048, .boucle = 0 } } };
    const fson_tempo_t tempo = { 120000, 8 };
    const fson_table_t table = { 256, 8 };
    fson_etiquette_t rangee;
    fson_etiquette_regler(&rangee, 1, "Texture");
    fson_son_t x = { .nom = "Nappe", .patch = &PREREGLAGES[1].patch, .sample = &fs, .zones = { trames }, .grain = nuage,
                     .tempo = &tempo, .table = &table, .etiquette = &rangee,
                     .prises = { [2] = { FSON_FREQ_HAUTE, 3000 } }, .prises_ech = { [2] = trames } };
    FILE *f = fopen(SONS "nappe.son", "wb");
    VERIFIER(f && fson_ecrire(&x, ecrire_son, f) == FSON_OK && fclose(f) == 0, "le son du sampler ne s'écrit pas");
    int n = stockage_lister_sons(l, SONS_LAB_MAX, NULL);
    const fiche_lab_t *a = fiche_de(l, n, "aurora"), *v = fiche_de(l, n, "verre_doux"), *np = fiche_de(l, n, "nappe");
    VERIFIER(n == 3 && a && v && np, "%d sons", n);
    if (!a || !v || !np)
        return;
    VERIFIER(!a->etiquette.favori && !a->etiquette.texte[0] && !a->sampler && !v->etiquette.favori && !v->sampler,
             "un son d'avant est rangé : favori %d, « %s », %d", a->etiquette.favori, a->etiquette.texte, a->sampler);
    VERIFIER(np->etiquette.favori == 1 && !strcmp(np->etiquette.texte, "Texture")
                 && np->sampler == (FICHE_NUAGE | FICHE_TEMPO | FICHE_TABLE | FICHE_PRISES),
             "le son du sampler : favori %d, « %s », %d", np->etiquette.favori, np->etiquette.texte, np->sampler);
    VERIFIER(!a->type && !v->type && !np->type, "un type sans « TYPE » : %d, %d, %d", a->type, v->type, np->type);
    // Le type que le Lab a écrit : celui d'un sample, pas celui d'un patch.
    static const char *const TYPES[2] = { SONS "nappe.son", SONS "verre_doux.son" };
    long tn[2];
    uint8_t *tel_quel[2];
    for (int i = 0; i < 2; i++)
    {
        tel_quel[i] = contenu_de(TYPES[i], &tn[i]);
        typer(TYPES[i], FSON_TYPE_CLOUD);
    }
    n = stockage_lister_sons(l, SONS_LAB_MAX, NULL);
    v = fiche_de(l, n, "verre_doux");
    np = fiche_de(l, n, "nappe");
    VERIFIER(n == 3 && v && np && np->type == FSON_TYPE_CLOUD + 1 && !v->type && np->etiquette.favori == 1,
             "typés : %d sons, %d et %d", n, np ? np->type : -1, v ? v->type : -1);
    for (int i = 0; i < 2; i++)
    {
        ecrire_fichier(TYPES[i], tel_quel[i], (int)tn[i]);
        free(tel_quel[i]);
    }
    n = stockage_lister_sons(l, SONS_LAB_MAX, NULL);
    a = fiche_de(l, n, "aurora");
    VERIFIER(n == 3 && a && !fiche_de(l, n, "nappe")->type, "le type reste après son morceau");
    struct stat st;
    VERIFIER(stat(SONS "aurora.son", &st) == 0 && a->date == (uint32_t)st.st_mtime && a->date > 1700000000u,
             "la date d'Aurora : %u", a->date);

    titre("ranger les sons : marquer (sur place, ou en recopiant un son d'avant), le reste du fichier ne bouge pas");
    long avant_n, apres_n;
    uint8_t *avant = contenu_de(SONS "nappe.son", &avant_n);
    VERIFIER(stockage_son_marquer("nappe", 0, "  Pad  "), "marquer un son rangé");
    uint8_t *apres = contenu_de(SONS "nappe.son", &apres_n);
    int changes = 0;
    for (long i = 0; i < avant_n && i < apres_n; i++)
        changes += avant[i] != apres[i];
    VERIFIER(avant_n == apres_n && changes > 0 && changes <= 20, "sur place : %ld octets puis %ld, %d changés", avant_n,
             apres_n, changes);
    free(avant);
    free(apres);
    avant = contenu_de(SONS "aurora.son", &avant_n);
    synthe_attente = attente_copie;
    VERIFIER(stockage_son_marquer("aurora", 1, "Loop"), "marquer un son d'avant");
    synthe_attente = NULL;
    apres = contenu_de(SONS "aurora.son", &apres_n);
    VERIFIER(apres_n == avant_n + FSON_ETIQ_MORCEAU && !memcmp(avant + 64, apres + 64 + FSON_ETIQ_MORCEAU, (size_t)avant_n - 64)
                 && !present(SONS "aurora.son.tmp"), "recopié : %ld octets puis %ld", avant_n, apres_n);
    VERIFIER(attentes_copie >= 3, "le son rempli %d fois pendant la copie", attentes_copie);
    free(avant);
    free(apres);
    VERIFIER(stockage_son_marquer("aurora", 1, ""), "marquer une seconde fois");
    n = stockage_lister_sons(l, SONS_LAB_MAX, NULL);
    a = fiche_de(l, n, "aurora");
    np = fiche_de(l, n, "nappe");
    VERIFIER(n == 3 && a && np && a->etiquette.favori == 1 && !a->etiquette.texte[0] && !np->etiquette.favori
                 && !strcmp(np->etiquette.texte, "Pad") && a->entete.poids == 12000
                 && np->sampler == (FICHE_NUAGE | FICHE_TEMPO | FICHE_TABLE | FICHE_PRISES),
             "après : Aurora favori %d « %s », Nappe favori %d « %s »", a ? a->etiquette.favori : -1,
             a ? a->etiquette.texte : "", np ? np->etiquette.favori : -1, np ? np->etiquette.texte : "");
    VERIFIER(!stockage_son_marquer("nulle_part", 1, "x") && !stockage_son_marquer("../projets/demo", 1, "x"),
             "marquer un son qui n'existe pas");
    // Un fichier abîmé ne se recopie pas : il reste tel quel, sans fichier à côté.
    son(SONS "abime.son", "Abîmé", 2, true);
    abimer(SONS "abime.son", 300, 77);
    avant = contenu_de(SONS "abime.son", &avant_n);
    VERIFIER(!stockage_son_marquer("abime", 1, "Kick") && !stockage_son_dupliquer("abime", (char[FICHIER_MAX]){ 0 }),
             "un son abîmé se range ou se copie");
    apres = contenu_de(SONS "abime.son", &apres_n);
    VERIFIER(avant_n == apres_n && !memcmp(avant, apres, (size_t)avant_n) && !present(SONS "abime.son.tmp")
                 && !present(SONS "abime_2.son") && !present(SONS "abime_2.son.tmp"), "le son abîmé a changé");
    free(avant);
    free(apres);
    remove(SONS "abime.son");

    titre("ranger les sons : renommer (le fichier suit le nom), dupliquer (le premier fichier libre), supprimer");
    char fichier[FICHIER_MAX] = "";
    VERIFIER(stockage_son_renommer("aurora", "Aube  claire", fichier) && !strcmp(fichier, "aube_claire")
                 && present(SONS "aube_claire.son") && !present(SONS "aurora.son"), "renommé dans « %s »", fichier);
    VERIFIER(stockage_son_renommer("aube_claire", "AUBE CLAIRE", fichier) && !strcmp(fichier, "aube_claire"),
             "le même fichier pour le même nom : « %s »", fichier);
    // Le nom d'un autre son : le fichier d'à côté.
    VERIFIER(stockage_son_renommer("verre_doux", "Nappe", fichier) && !strcmp(fichier, "nappe_2")
                 && present(SONS "nappe_2.son") && present(SONS "nappe.son"), "le nom d'un autre : « %s »", fichier);
    char copie[FICHIER_MAX] = "";
    VERIFIER(stockage_son_dupliquer("nappe", copie) && !strcmp(copie, "nappe_3"), "dupliqué dans « %s »", copie);
    avant = contenu_de(SONS "nappe.son", &avant_n);
    apres = contenu_de(SONS "nappe_3.son", &apres_n);
    VERIFIER(avant_n == apres_n && avant && apres && !memcmp(avant, apres, (size_t)avant_n) && !present(SONS "nappe_3.son.tmp"),
             "la copie n'est pas le fichier (%ld octets, %ld)", avant_n, apres_n);
    free(avant);
    free(apres);
    n = stockage_lister_sons(l, SONS_LAB_MAX, NULL);
    VERIFIER(n == 4 && !strcmp(l[0].entete.nom, "AUBE CLAIRE") && l[0].etiquette.favori == 1 && l[0].entete.forme == FSON_SAMPLE
                 && !strcmp(l[1].entete.nom, "Nappe") && !strcmp(l[2].entete.nom, "Nappe") && !strcmp(l[3].entete.nom, "Nappe")
                 && !strcmp(l[1].fichier, "nappe") && !strcmp(l[2].fichier, "nappe_2") && l[2].entete.forme == FSON_PATCH
                 && !memcmp(&l[2].patch, &PREREGLAGES[3].patch, sizeof(patch_t)),
             "%d sons : « %s » (%s), « %s » (%s), « %s » (%s)", n, l[0].entete.nom, l[0].fichier, l[1].entete.nom,
             l[1].fichier, l[2].entete.nom, l[2].fichier);
    VERIFIER(stockage_son_supprimer("nappe_2") && !present(SONS "nappe_2.son") && !stockage_son_supprimer("nappe_2")
                 && !stockage_son_supprimer("../reglages") && stockage_lister_sons(l, SONS_LAB_MAX, NULL) == 3,
             "supprimer");
    VERIFIER(!stockage_son_renommer("nulle_part", "X", fichier) && !stockage_son_dupliquer("nulle_part", copie),
             "ranger un son qui n'existe pas");
    // Un projet n'est pas un son : ni renommé, ni marqué.
    ecrire_fichier(SONS "faux.son", "SYDS pas un son du tout, mais assez long pour un en-tête de soixante-quatre octets", 80);
    VERIFIER(!stockage_son_renommer("faux", "Vrai", fichier) && present(SONS "faux.son") && !stockage_son_marquer("faux", 1, ""),
             "autre chose qu'un son se range");

    titre("les dossiers partagés : le chemin d'un fichier d'import/ ou de rendus/, pas d'ailleurs");
    char ch[200];
    VERIFIER(stockage_chemin(DOSSIER_RENDUS, "demo.wav", ch, sizeof(ch)) && !strcmp(ch, RACINE "/takotakt/rendus/demo.wav"),
             "le chemin : %s", ch);
    rmdir(RACINE "/takotakt/import");
    VERIFIER(stockage_chemin(DOSSIER_IMPORT, "Prise du 25.wav", ch, sizeof(ch)) && present(RACINE "/takotakt/import"),
             "le dossier n'est pas refait");
    f = fopen(ch, "wb");
    VERIFIER(f != NULL, "%s ne s'ouvre pas", ch);
    if (f)
        fclose(f);
    VERIFIER(!stockage_chemin(DOSSIER_IMPORT, "../reglages.bin", ch, sizeof(ch))
                 && !stockage_chemin("..", "x.wav", ch, sizeof(ch)) && !stockage_chemin(DOSSIER_IMPORT, "", ch, sizeof(ch))
                 && !stockage_chemin(DOSSIER_IMPORT, ".cache", ch, sizeof(ch))
                 && !stockage_chemin(DOSSIER_IMPORT, "demo.wav", ch, 20), "un chemin dangereux, ou trop long");
}

// Les réglages d'avant : 56 octets, le numéro du projet en cours.
static void reglages_d_avant(uint16_t numero)
{
    config_t c;
    config_defaut(&c);
    c.ip[3] = 42;
    c.accent = 3;
    c.ancien_projet = numero;
    ecrire_fichier(RACINE "/takotakt/reglages.bin", &c, CONFIG_TAILLE_1);
}

static long taille_de(const char *chemin)
{
    struct stat st;
    return stat(chemin, &st) == 0 ? (long)st.st_size : -1;
}

static void essai_reprise(void)
{
    titre("reprise : les fichiers numérotés et les 8 emplacements");
    carte_vide();
    mkdir(RACINE "/takotakt", 0777);
    mkdir(RACINE "/takotakt/projets", 0777);
    projet_t a = projet_nomme("Démo"), b = projet_nomme("Mon morceau"), v = projet_nomme("Vieux");
    ecrire_fichier(RACINE "/takotakt/projets/0001.sds", &a, sizeof(a));
    ecrire_fichier(RACINE "/takotakt/projets/0002.sds", &b, sizeof(b));
    ecrire_fichier(RACINE "/takotakt/projets/0003.sds", &a, sizeof(a));
    ecrire_fichier(RACINE "/takotakt/projets/0005.sds", "pas un projet", 13);
    ecrire_fichier(RACINE "/takotakt/projet4.sds", &v, sizeof(v));
    reglages_d_avant(2);
    VERIFIER(stockage_init(), "la carte n'est pas prête");
    char t[512];
    contenu(t, sizeof(t));
    VERIFIER(!strcmp(t, "0005.sds demo.sds demo_2.sds mon_morceau.sds vieux.sds"), "sur la carte : %s", t);
    VERIFIER(!present(RACINE "/takotakt/projet4.sds"), "l'emplacement 4 reste");

    titre("reprise : le projet en cours des réglages d'avant");
    config_t c;
    config_defaut(&c);
    VERIFIER(config_lire(&c) && !strcmp(c.fichier, "mon_morceau") && c.ancien_projet == 0,
             "en cours « %s », numéro %d", c.fichier, c.ancien_projet);
    VERIFIER(c.ip[3] == 42 && c.accent == 3 && c.muet_miroir == 0, "réglages perdus : ip %d, accent %d, son ici %d",
             c.ip[3], c.accent, !c.muet_miroir);
    VERIFIER(taille_de(RACINE "/takotakt/reglages.bin") == (long)sizeof(config_t), "réglages de %ld octets",
             taille_de(RACINE "/takotakt/reglages.bin"));

    titre("reprise : une seconde fois, rien ne bouge");
    VERIFIER(stockage_init(), "la carte n'est pas prête");
    char t2[512];
    contenu(t2, sizeof(t2));
    VERIFIER(!strcmp(t, t2), "sur la carte : %s", t2);
    config_t c2;
    VERIFIER(config_lire(&c2) && !memcmp(&c, &c2, sizeof(c)), "les réglages ont changé");

    titre("reprise : le projet en cours effacé avant");
    carte_vide();
    mkdir(RACINE "/takotakt", 0777);
    mkdir(RACINE "/takotakt/projets", 0777);
    ecrire_fichier(RACINE "/takotakt/projets/0001.sds", &a, sizeof(a));
    reglages_d_avant(7);
    VERIFIER(stockage_init(), "la carte n'est pas prête");
    VERIFIER(config_lire(&c) && !c.fichier[0] && c.ancien_projet == 0 && c.accent == 3,
             "en cours « %s », numéro %d", c.fichier, c.ancien_projet);

    titre("reprise : les réglages d'avant sans projet en cours");
    carte_vide();
    mkdir(RACINE "/takotakt", 0777);
    reglages_d_avant(0);
    VERIFIER(stockage_init() && config_lire(&c) && !c.fichier[0] && c.accent == 3, "réglages d'avant illisibles");
    VERIFIER(taille_de(RACINE "/takotakt/reglages.bin") == CONFIG_TAILLE_1, "réécrits sans raison");

    titre("reprise : le dossier synthe-ds");
    carte_vide();
    mkdir(RACINE "/synthe-ds", 0777);
    ecrire_fichier(RACINE "/synthe-ds/projet1.sds", &b, sizeof(b));
    VERIFIER(stockage_init(), "la carte n'est pas prête");
    contenu(t, sizeof(t));
    VERIFIER(!strcmp(t, "mon_morceau.sds") && !present(RACINE "/synthe-ds"), "sur la carte : %s", t);
}

// Le projet gardé en passant par le Lab (autre_jeu.h) : une fois, hors de la liste.
static void essai_retour_du_lab(void)
{
    titre("passer par le Lab : le projet tel qu'il était, une fois");
    carte_vide();
    VERIFIER(stockage_init(), "pas de carte");
    projet_t p, lu;
    projet_defaut(&p);
    VERIFIER(!stockage_reprise(&lu), "une reprise sur une carte neuve");
    p.tempo = 151;
    VERIFIER(stockage_reprise_garder(&p), "pas gardé");
    fiche_projet_t liste[4];
    VERIFIER(stockage_lister(liste, 4, NULL) == 0, "la reprise est dans la liste des projets");
    VERIFIER(stockage_reprise(&lu) && lu.tempo == 151 && !strcmp(lu.nom, p.nom), "relu : tempo %d", lu.tempo);
    lu.tempo = 99;
    VERIFIER(!stockage_reprise(&lu) && lu.tempo == 99, "relu deux fois");
    // Abîmée : le projet de la carte, et elle s'en va.
    FILE *f = fopen(RACINE "/takotakt/reprise.sds", "wb");
    VERIFIER(f && fwrite("rien", 1, 4, f) == 4 && fclose(f) == 0, "pas écrite");
    VERIFIER(!stockage_reprise(&lu) && lu.tempo == 99, "une reprise abîmée se relit");
    struct stat st;
    VERIFIER(stat(RACINE "/takotakt/reprise.sds", &st) != 0, "la reprise abîmée reste");
}

static void poser(const char *chemin)
{
    FILE *f = fopen(chemin, "wb");
    VERIFIER(f && fclose(f) == 0, "%s ne s'écrit pas", chemin);
}

// Où est l'autre ROM, et ce que dit son en-tête.
static void essai_autre_rom(void)
{
    titre("l'autre ROM : la trouver sur la carte");
    carte_vide();
    char ch[AUTRE_CHEMIN];
    VERIFIER(!autre_jeu_ici(), "le Mac saurait changer de ROM");
    VERIFIER(!autre_jeu_trouver(ROM_LAB, ch), "trouvée sur une carte vide : %s", ch);
    mkdir(RACINE "/Films", 0777);
    mkdir(RACINE "/Games", 0777);
    mkdir(RACINE "/.Trashes", 0777);
    mkdir(RACINE "/Films/" ROM_LAB, 0777);          // un dossier de ce nom n'en est pas une
    poser(RACINE "/.Trashes/" ROM_LAB);
    poser(RACINE "/Games/" ROM_TAKOTAKT);
    VERIFIER(!autre_jeu_trouver(ROM_LAB, ch), "trouvée où elle n'est pas : %s", ch);
    poser(RACINE "/Games/" ROM_LAB);
    VERIFIER(autre_jeu_trouver(ROM_LAB, ch) && !strcmp(ch, RACINE "/Games/" ROM_LAB), "dans un dossier : %s", ch);
    poser(RACINE "/" ROM_LAB);
    VERIFIER(autre_jeu_trouver(ROM_LAB, ch) && !strcmp(ch, RACINE "/" ROM_LAB), "à la racine d'abord : %s", ch);

    titre("l'autre ROM : son en-tête");
    // Celui de takotakt-lab.nds, aux valeurs de ndstool ; « regler » change un mot
    // et refait la somme.
    uint8_t e[ROM_ENTETE] = { 0 };
    rom_programme_t a, b;
    static const uint32_t MOTS[8] = { 0x4000, 0x02000800, 0x02000000, 0xACC8C, 0xB0E00, 0x02380000, 0x02380000, 0x90D4 };
    const uint32_t taille = 0xB0E00 + 0x90D4;
    struct { int mot; uint32_t v, taille; bool bonne; } CAS[] = {
        { 0, MOTS[0], taille, true },
        { 0, MOTS[0], taille - 1, false },          // coupée
        { 0, MOTS[0], 100, false },
        { 0, 0x100, taille, false },                // le programme dans l'en-tête
        { 1, 0x01FFFFFC, taille, false },           // il commence avant lui
        { 2, 0x02000002, taille, false },
        { 2, 0x02380000, taille, false },           // l'ARM9 à la place de l'ARM7
        { 3, 0, taille, false },
        { 3, 0xFFFFFFF0, taille, false },
        { 3, 0x380004, 0x800000, false },           // l'ARM9 déborde sur l'ARM7
        { 6, 0x037F8000, taille, false },           // un ARM7 qui ne se pose pas en mémoire principale
        { 7, 0x60004, 0x800000, false },            // l'ARM7 déborde sur les sauts
    };
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        for (int m = 0; m < 8; m++)
        {
            uint32_t v = m == CAS[i].mot ? CAS[i].v : MOTS[m];
            memcpy(e + 0x20 + 4 * m, &v, 4);
        }
        uint32_t c = 0xFFFF;
        for (int k = 0; k < 0x15E; k++)
            for (int bit = 0; bit < 8; bit++)
            {
                uint32_t x = (c ^ (uint32_t)(e[k] >> bit)) & 1;
                c = x ? c >> 1 ^ 0xA001 : c >> 1;
            }
        e[0x15E] = (uint8_t)c;
        e[0x15F] = (uint8_t)(c >> 8);
        VERIFIER(autre_jeu_entete(e, CAS[i].taille, &a, &b) == CAS[i].bonne, "le cas %u", i);
        if (!i)
            VERIFIER(a.place == 0x4000 && a.entree == 0x02000800 && b.vers == 0x02380000 && b.octets == 0x90D4, "mal lu");
    }
    memcpy(e + 0x20, MOTS, sizeof(MOTS));
    e[0x15E] ^= 1;
    VERIFIER(!autre_jeu_entete(e, taille, &a, &b), "une somme fausse passe");

    // Les vraies ROM, si elles sont compilées.
    static const char *const ROMS[] = { "../" ROM_TAKOTAKT, "../labo/" ROM_LAB };
    for (int i = 0; i < 2; i++)
    {
        FILE *f = fopen(ROMS[i], "rb");
        if (!f)
            continue;
        size_t n = fread(e, 1, sizeof(e), f);
        fseek(f, 0, SEEK_END);
        VERIFIER(n == sizeof(e) && autre_jeu_entete(e, (uint32_t)ftell(f), &a, &b), "%s ne se lancerait pas", ROMS[i]);
        fclose(f);
    }
}

int main(void)
{
    essai_nommes();
    essai_sons();
    essai_ranger();
    essai_reprise();
    essai_retour_du_lab();
    essai_autre_rom();
    vider(RACINE);
    rmdir(RACINE);
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
