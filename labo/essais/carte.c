// TakoTakt Lab : essais de la carte (fiche L18), sur un dossier du Mac.
//
// modele/carte_sons.c tel qu'il tourne sur la DS, sur build/carte/ à la place
// de la carte : un patch, une prise et un sample rendu enregistrés, retrouvés
// dans la liste et rouverts avec leur recette ; le même nom, renommer,
// supprimer, les fichiers abîmés, la carte absente, les projets lus.
//
// Et ce que le fichier garde de chaque type (fiche T23) : écrit, relu par le lecteur du
// cœur et par un lecteur d'avant, rouvert et récrit à l'octet ; la nappe d'un CLOUD (le
// nuage de l'iPhone à l'échantillon près, ce que la DS joue), la vitesse d'une bande, le
// tempo d'une boucle. `./carte nappe` : ce que coûte une nappe, sur le Mac.

#include <dirent.h>
#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "coeur/grain.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/historique.h"
#include "modele/type.h"
#include "moteur/bande.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"

enum { CARD_LOAD = 3 };     // le bouton de la page sound_card

#define SONS FAUX_CARTE_RACINE "/takotakt/sons"

static fiche_son_t liste[16];

static int usine(const char *nom)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (!strcmp(PREREGLAGES[i].nom, nom))
            return i;
    VERIFIER(0, "pas de préréglage %s", nom);
    return 0;
}

static void charger_usine(const char *nom)
{
    son_t s;
    son_usine(&s, usine(nom));
    son_charger(&s, "essai");
}

// Des réglages que garde la recette, hors de leurs départs.
static void retoucher(int coupure)
{
    son_regler(P_COUPURE, coupure);
    son_regler(R_PLAY_TEMPO, 133);
    son_regler(R_EXPORT_ZONES, 2);
}

static bool present(const char *chemin)
{
    struct stat st;
    return stat(chemin, &st) == 0;
}

static int nb_fichiers(void)
{
    DIR *d = opendir(SONS);
    int n = 0;
    struct dirent *e;
    while (d && (e = readdir(d)) != NULL)
        n += e->d_name[0] != '.';
    if (d)
        closedir(d);
    return n;
}

static uint8_t *contenu(const char *chemin, size_t *n)
{
    FILE *f = fopen(chemin, "rb");
    if (!f)
        return NULL;
    static uint8_t buf[2u << 20];
    *n = fread(buf, 1, sizeof(buf), f);
    fclose(f);
    return buf;
}

static void ecrire_fichier(const char *chemin, const void *octets, size_t n)
{
    FILE *f = fopen(chemin, "wb");
    fwrite(octets, 1, n, f);
    fclose(f);
}

typedef struct
{
    FILE *f;
} lecture_t;

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    FILE *f = ((lecture_t *)ctx)->f;
    return fseek(f, position, SEEK_SET) == 0 && fread(octets, 1, n, f) == n;
}

static bool ouvrir(const char *fichier, fson_lecteur_t *l, lecture_t *c)
{
    char ch[160];
    snprintf(ch, sizeof(ch), SONS "/%s.son", fichier);
    struct stat st;
    if (stat(ch, &st) != 0 || !(c->f = fopen(ch, "rb")))
        return false;
    return fson_ouvrir(l, lire, c, (uint32_t)st.st_size) == FSON_OK;
}

static void meme_reglages(const son_t *a, const son_t *b, const char *quoi)
{
    VERIFIER(!memcmp(&a->patch, &b->patch, sizeof(a->patch)), "%s : le patch", quoi);
    VERIFIER(a->source == b->source, "%s : la source %d, %d", quoi, a->source, b->source);
    for (int i = 0; i < NB_REGLAGES_RECETTE; i++)
        VERIFIER(a->lab[i] == b->lab[i], "%s : %s vaut %d au lieu de %d", quoi, REGLAGES[NB_PARAMS + i].nom, b->lab[i],
                 a->lab[i]);
}

static void demarrer(void)
{
    faux_carte_vider();
    banc_demarrer();
}

static void essai_patch(void)
{
    banc_titre("un patch : enregistré, retrouvé, rouvert avec sa recette");
    demarrer();
    VERIFIER(carte_prete(), "pas de carte");
    VERIFIER(carte_lister(liste, 16) == 0, "la carte vide n'est pas vide");
    VERIFIER(!present(FAUX_CARTE_RACINE "/takotakt"), "des dossiers créés avant toute écriture");

    charger_usine("Brume");
    retoucher(80);
    son_nommer("Brume large");
    VERIFIER(carte_ecriture(son()) == ECRIRE_PATCH, "un patch à écrire");
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    VERIFIER(!strcmp(fichier, "brume_large"), "fichier « %s »", fichier);
    VERIFIER(present(SONS "/brume_large.son") && nb_fichiers() == 1, "%d fichiers", nb_fichiers());
    VERIFIER(carte_existe("brume_large") && !carte_existe("brume"), "existe");

    int n = carte_lister(liste, 16);
    VERIFIER(n == 1, "%d sons", n);
    VERIFIER(!strcmp(liste[0].nom, "Brume large") && liste[0].forme == FORME_PATCH && liste[0].zones == 0, "la fiche");
    VERIFIER(!strcmp(liste[0].origine, "Brume") && liste[0].recette, "FROM « %s »", liste[0].origine);

    son_t avant = *son();
    charger_usine("Pad chaud");
    son_t r;
    VERIFIER(carte_charger("brume_large", &r), "pas rouvert");
    VERIFIER(!strcmp(r.nom, "Brume large"), "nom « %s »", r.nom);
    meme_reglages(&avant, &r, "rouvert");
    VERIFIER(r.lab[R_PLAY_TEMPO - NB_PARAMS] == 133, "le tempo de la recette");

    // Rouvert puis réenregistré : il garde d'où il vient.
    son_charger(&r, "Brume large loaded");
    son_regler(P_COUPURE, 90);
    VERIFIER(carte_enregistrer(son(), fichier) && !strcmp(fichier, "brume_large"), "réenregistré « %s »", fichier);
    n = carte_lister(liste, 16);
    VERIFIER(n == 1 && !strcmp(liste[0].origine, "Brume"), "origine « %s » après %d", liste[0].origine, n);
    VERIFIER(carte_charger("brume_large", &r) && r.patch.p[P_COUPURE] == 90, "le remplacé");
    // Sous un autre nom : il vient de celui-ci.
    son_nommer("Brume basse");
    VERIFIER(carte_enregistrer(son(), fichier) && !strcmp(fichier, "brume_basse"), "« %s »", fichier);
    carte_lister(liste, 16);
    VERIFIER(!strcmp(liste[0].nom, "Brume basse") && !strcmp(liste[0].origine, "Brume large"), "%s FROM « %s »",
             liste[0].nom, liste[0].origine);
}

static void essai_noms(void)
{
    banc_titre("le même nom, un autre nom pour le même fichier, renommer, supprimer");
    demarrer();
    char fichier[FICHIER_MAX], nouveau[FICHIER_MAX];
    charger_usine("Pad chaud");
    son_nommer("Aurora");
    VERIFIER(!carte_cible("Aurora", fichier) && !strcmp(fichier, "aurora"), "libre : « %s »", fichier);
    VERIFIER(carte_enregistrer(son(), fichier), "Aurora");
    VERIFIER(carte_cible("aURORA", fichier) && !strcmp(fichier, "aurora"), "pris, sans la casse : « %s »", fichier);
    son_regler(P_COUPURE, 33);
    VERIFIER(carte_enregistrer(son(), fichier) && nb_fichiers() == 1, "remplacé, %d fichiers", nb_fichiers());
    son_t r;
    VERIFIER(carte_charger("aurora", &r) && r.patch.p[P_COUPURE] == 33, "le nouveau");

    // Un autre nom qui donnerait le même fichier : à côté, sans toucher au premier.
    son_nommer("Aurora!");
    VERIFIER(!carte_cible("Aurora!", fichier) && !strcmp(fichier, "aurora_2"), "à côté : « %s »", fichier);
    VERIFIER(carte_enregistrer(son(), fichier) && nb_fichiers() == 2, "%d fichiers", nb_fichiers());
    VERIFIER(carte_charger("aurora", &r) && !strcmp(r.nom, "Aurora"), "le premier touché : « %s »", r.nom);

    // Renommer
    size_t taille_avant;
    contenu(SONS "/aurora.son", &taille_avant);
    VERIFIER(carte_renommer("aurora", "Nuit blanche", nouveau) && !strcmp(nouveau, "nuit_blanche"), "« %s »", nouveau);
    VERIFIER(!present(SONS "/aurora.son") && present(SONS "/nuit_blanche.son"), "les fichiers");
    size_t taille;
    contenu(SONS "/nuit_blanche.son", &taille);
    VERIFIER(taille == taille_avant, "le reste a changé : %zu, %zu", taille, taille_avant);
    VERIFIER(carte_charger("nuit_blanche", &r) && !strcmp(r.nom, "Nuit blanche") && r.patch.p[P_COUPURE] == 33,
             "le renommé");
    VERIFIER(!carte_renommer("nuit_blanche", "aurora!", nouveau), "un nom déjà pris");
    VERIFIER(present(SONS "/nuit_blanche.son") && carte_charger("nuit_blanche", &r) && !strcmp(r.nom, "Nuit blanche"),
             "un refus a changé le fichier");
    VERIFIER(!carte_renommer("nuit_blanche", "", nouveau), "un nom vide");
    VERIFIER(carte_renommer("nuit_blanche", "NUIT BLANCHE", nouveau) && !strcmp(nouveau, "nuit_blanche"),
             "la casse : « %s »", nouveau);
    VERIFIER(carte_charger("nuit_blanche", &r) && !strcmp(r.nom, "NUIT BLANCHE"), "« %s »", r.nom);

    // La liste, par nom ; supprimer
    int n = carte_lister(liste, 16);
    VERIFIER(n == 2 && !strcmp(liste[0].nom, "Aurora!") && !strcmp(liste[1].nom, "NUIT BLANCHE"), "%d : %s, %s", n,
             liste[0].nom, liste[1].nom);
    VERIFIER(carte_supprimer("aurora_2") && !carte_existe("aurora_2") && carte_lister(liste, 16) == 1, "supprimé");
    VERIFIER(!carte_supprimer("aurora_2"), "supprimé deux fois");
    VERIFIER(!carte_supprimer("../aurora"), "un chemin");
}

static void essai_prise(void)
{
    banc_titre("une prise telle quelle : enregistrée, rouverte, le même son à l'octet");
    demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise n'est pas gardée");
    son_nommer("Ma voix");
    uint32_t nb;
    const int16_t *p = prise_gardee(&nb);
    static int16_t gardee[GARDEE_MAX];
    memcpy(gardee, p, nb * sizeof(int16_t));
    VERIFIER(son_forme(son()) == FORME_SAMPLE && carte_ecriture(son()) == ECRIRE_PRISE, "à écrire : %d", carte_ecriture(son()));
    const sample_t *cuite = carte_sample(son());
    VERIFIER(cuite != NULL && cuite->nb_zones == 1, "le sample de la prise");
    uint32_t octets = sample_octets(cuite);
    static int16_t ech[2 * GARDEE_MAX];
    memcpy(ech, cuite->zones[0].ech, octets);
    uint32_t tete = cuite->zones[0].tete, boucle = cuite->zones[0].boucle;
    son_t avant = *son();

    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier) && !strcmp(fichier, "ma_voix"), "pas enregistrée « %s »", fichier);
    int n = carte_lister(liste, 16);
    VERIFIER(n == 1 && liste[0].forme == FORME_SAMPLE && liste[0].zones == 1 && liste[0].poids == octets, "la fiche : %u",
             (unsigned)liste[0].poids);
    lecture_t c;
    fson_lecteur_t l;
    VERIFIER(ouvrir("ma_voix", &l, &c), "illisible");
    VERIFIER(l.prise_trames == nb, "prise de %u trames au lieu de %u", (unsigned)l.prise_trames, (unsigned)nb);
    static int16_t lue[2 * GARDEE_MAX];
    VERIFIER(fson_lire_prise(&l, lue, GARDEE_MAX) == FSON_OK && !memcmp(lue, gardee, nb * 2), "la prise écrite");
    VERIFIER(fson_lire_zone(&l, 0, lue, sizeof(lue)) == FSON_OK && !memcmp(lue, ech, octets), "le sample écrit");
    patch_t patch;
    VERIFIER(fson_lire_patch(&l, &patch) == FSON_OK && !memcmp(&patch, &avant.patch, sizeof(patch)), "le patch entier");
    fclose(c.f);

    // Une autre prise gardée par-dessus, puis celle-ci rouverte.
    VERIFIER(essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_TENU)), "l'autre prise");
    son_t r;
    VERIFIER(carte_charger("ma_voix", &r), "pas rouverte");
    son_charger(&r, "Ma voix loaded");
    uint32_t nb2;
    const int16_t *p2 = prise_gardee(&nb2);
    VERIFIER(nb2 == nb && !memcmp(p2, gardee, nb * 2), "la prise rouverte : %u trames", (unsigned)nb2);
    meme_reglages(&avant, son(), "rouverte");
    VERIFIER(son()->prise_trames == avant.prise_trames, "prise_trames");
    const sample_t *c2 = prise_cuite();
    VERIFIER(c2 && c2->zones[0].tete == tete && c2->zones[0].boucle == boucle && sample_octets(c2) == octets
                 && !memcmp(c2->zones[0].ech, ech, octets),
             "le son rouvert n'est pas le même");

    // Abîmée : refusée, et la prise gardée reste.
    size_t taille;
    uint8_t *o = contenu(SONS "/ma_voix.son", &taille);
    o[taille - 100] ^= 0x55;
    ecrire_fichier(SONS "/ma_voix.son", o, taille);
    VERIFIER(essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_TENU)), "l'autre prise");
    uint32_t nb3;
    const int16_t *p3 = prise_gardee(&nb3);
    static int16_t autre[GARDEE_MAX];
    memcpy(autre, p3, nb3 * 2);
    VERIFIER(!carte_charger("ma_voix", &r), "un fichier abîmé rouvert");
    uint32_t nb4;
    const int16_t *p4 = prise_gardee(&nb4);
    VERIFIER(nb4 == nb3 && !memcmp(p4, autre, nb3 * 2), "la prise gardée a changé");
}

// Un son écrit, et ce que dit son fichier de sa prise.
static bool ecrit(const char *nom, fson_lecteur_t *l)
{
    char fichier[FICHIER_MAX];
    lecture_t c;
    son_nommer(nom);
    if (!carte_enregistrer(son(), fichier) || strcmp(fichier, nom) || !ouvrir(fichier, l, &c))
        return false;
    fclose(c.f);
    return true;
}

static void garder_du_bruit(uint32_t nb, int decalage)
{
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    for (uint32_t i = 0; i < nb; i++)
        pcm[i] = (int16_t)((i * 7919u + (i >> 9) * 31u + (uint32_t)decalage) & 0xFFFF);
    prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "%u trames pas gardées", (unsigned)nb);
    free(pcm);
}

static bool meme_prise(const int16_t *pcm, uint32_t nb)
{
    uint32_t n;
    const int16_t *g = prise_gardee(&n);
    return g && n == nb && !memcmp(g, pcm, nb * sizeof(int16_t));
}

static int16_t *copier_prise(uint32_t *nb)
{
    const int16_t *g = prise_gardee(nb);
    int16_t *c = malloc((*nb + 1) * sizeof(int16_t));
    memcpy(c, g, *nb * sizeof(int16_t));
    return c;
}

static void essai_prise_forte(void)
{
    banc_titre("une machine forte : une minute à 32 kHz, enregistrée, rouverte, à l'octet");
    demarrer();
    labo_puissance(true);
    son_t r;
    static fson_lecteur_t l;
    uint32_t nb, bpm;
    uint16_t temps;
    garder_du_bruit(prise_gardee_max(), 0);
    son_regler(R_REC_LOOP_AT, 5000);
    son_regler(R_REC_LOOP, REC_LOOP_PING);
    int16_t *minute = copier_prise(&nb);
    const son_t avant = *son();
    VERIFIER(nb == 60 * 32728 && son_valeur(R_REC_END) == 6000 && son_valeur(R_REC_LOOP_AT) == 5000, "%u trames, END %d", (unsigned)nb,
             son_valeur(R_REC_END));
    sample_t cuite = *prise_cuite();
    int16_t *ech = malloc(sample_octets(&cuite));
    memcpy(ech, cuite.zones[0].ech, sample_octets(&cuite));
    VERIFIER(cuite.frequence == 32728 && cuite.zones[0].boucle > 10 * 32728, "cuite à %u Hz", (unsigned)cuite.frequence);
    VERIFIER(ecrit("minute", &l) && !l.prise_trames && l.prises[0].trames == nb && l.prises[0].frequence == 32728 && !l.tempo.milli_bpm,
             "PR01 : %u trames, PRIS : %u", (unsigned)l.prises[0].trames, (unsigned)l.prise_trames);
    essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_TENU));
    VERIFIER(carte_charger("minute", &r) && !carte_trop_longue(), "pas rouverte");
    son_charger(&r, "loaded");
    VERIFIER(meme_prise(minute, nb), "la minute rouverte n'est pas la même");
    meme_reglages(&avant, son(), "la minute");
    const sample_t *c = prise_cuite();
    VERIFIER(c && sample_octets(c) == sample_octets(&cuite) && !memcmp(c->zones[0].ech, ech, sample_octets(&cuite)), "recuite, une autre");
    free(ech);
    free(minute);

    banc_titre("la même sur la DS : refusée, en le disant, et rien ne bouge");
    banc_demarrer();
    essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
    int16_t *la = copier_prise(&nb);
    const son_t s = *son();
    VERIFIER(!carte_charger("minute", &r) && carte_trop_longue(), "une minute ouverte par la DS");
    VERIFIER(meme_prise(la, nb) && !memcmp(&s, son(), sizeof(s)), "le refus a changé la prise");
    VERIFIER(!carte_charger("absent", &r) && !carte_trop_longue(), "un fichier absent dit trop long");
    // CARD le dit.
    VERIFIER(banc_ouvrir("sound_card") && banc_toucher(CIBLE_BOUTON, CARD_LOAD), "LOAD");
    banc_attendre(20);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Too long") && !strcmp(son()->nom, s.nom), "CARD : « %s », %s", ui_essai_lecture(1), son()->nom);
    banc_capture("Sound-Card-too-long");
    free(la);

    banc_titre("une prise courte de l'iPhone : la DS l'ouvre, à 16 kHz ; ses places et sa note ne bougent pas");
    labo_puissance(true);
    essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
    prise_tempo_poser(98500, 4);
    int16_t *courte = copier_prise(&nb);
    const son_t iphone = *son();
    VERIFIER(ecrit("courte", &l) && l.prises[0].trames == nb && l.tempo.milli_bpm == 98500 && l.tempo.temps == 4, "« TEMP » : %u",
             (unsigned)l.tempo.milli_bpm);
    banc_demarrer();
    VERIFIER(carte_charger("courte", &r), "la DS ne l'ouvre pas");
    son_charger(&r, "loaded");
    uint32_t moitie;
    prise_gardee(&moitie);
    VERIFIER(moitie == (nb + 1) / 2 && prise_de(son()), "%u trames de %u", (unsigned)moitie, (unsigned)nb);
    meme_reglages(&iphone, son(), "sur la DS");
    VERIFIER(prise_tempo(&bpm, &temps) && bpm == 98500 && temps == 4, "le tempo rouvert : %u, %u", (unsigned)bpm, temps);
    int note, centiemes;
    VERIFIER(prise_note(prise_gardee(NULL), 5000, moitie - 5000, &note, &centiemes) && note == 69 && abs(centiemes + 12) <= 3,
             "sa note : %d %+d", note, centiemes);
    VERIFIER(prise_cuite() && prise_cuite()->frequence == 16364, "cuite à %u Hz", prise_cuite() ? prise_cuite()->frequence : 0u);
    free(courte);

    banc_titre("un son de la DS sur l'iPhone : rouvert, réenregistré, son « PRIS » à l'octet");
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas gardée");
    int16_t *ds = copier_prise(&nb);
    const son_t de_la_ds = *son();
    VERIFIER(ecrit("ds", &l) && l.prise_trames == nb && !l.prises[0].trames, "la DS écrit PRIS : %u", (unsigned)l.prise_trames);
    labo_puissance(true);
    VERIFIER(carte_charger("ds", &r), "l'iPhone ne l'ouvre pas");
    son_charger(&r, "loaded");
    uint32_t double_;
    prise_gardee(&double_);
    VERIFIER(double_ == 2 * nb && prise_cuite()->frequence == 32728, "%u trames de %u", (unsigned)double_, (unsigned)nb);
    meme_reglages(&de_la_ds, son(), "sur l'iPhone");
    son_regler(P_COUPURE, 77);
    VERIFIER(ecrit("retour", &l) && l.prise_trames == nb && !l.prises[0].trames, "réécrite : PRIS %u", (unsigned)l.prise_trames);
    // Enregistrer ne change ni le son en cours, ni sa prise.
    VERIFIER(prise_de(son()) && son()->prise_trames == double_, "le son en cours a changé");
    banc_demarrer();
    VERIFIER(carte_charger("retour", &r), "la DS ne rouvre pas son retour");
    son_charger(&r, "loaded");
    VERIFIER(meme_prise(ds, nb), "la prise n'est plus la même au retour");
    VERIFIER(son_valeur(P_COUPURE) == 77 && son_valeur(R_REC_END) == son_lire(&de_la_ds, R_REC_END)
                 && son_valeur(R_REC_LOOP_AT) == son_lire(&de_la_ds, R_REC_LOOP_AT),
             "ses réglages au retour");
    free(ds);
    labo_puissance(false);
}

static void rendre(void)
{
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    for (int i = 0; i < 3000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    VERIFIER(rendu()->etat == RENDU_FINI, "état %d", rendu()->etat);
}

static void essai_rendu(void)
{
    banc_titre("un sample rendu : refusé avant, enregistré après, rouvert avec sa recette");
    demarrer();
    charger_usine("Pad chaud");
    son_regler(R_SPACE_ON, 1);
    son_regler(R_STACK_ON, 1);
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    son_regler(R_EXPORT_ZONES, 1);
    son_nommer("Aurora");
    VERIFIER(carte_ecriture(son()) == ECRIRE_A_RENDRE && !carte_sample(son()), "à rendre : %d", carte_ecriture(son()));
    char fichier[FICHIER_MAX];
    VERIFIER(!carte_enregistrer(son(), fichier), "écrit sans rendu");
    VERIFIER(!present(FAUX_CARTE_RACINE "/takotakt"), "un refus a écrit");

    rendre();
    VERIFIER(carte_ecriture(son()) == ECRIRE_SAMPLE, "à écrire : %d", carte_ecriture(son()));
    const sample_t *s = rendu_sample();
    patch_t attendu = *rendu_patch();
    son_t avant = *son();
    VERIFIER(carte_enregistrer(son(), fichier) && !strcmp(fichier, "aurora"), "« %s »", fichier);
    lecture_t c;
    fson_lecteur_t l;
    VERIFIER(ouvrir("aurora", &l, &c), "illisible");
    VERIFIER(l.sample.nb_zones == s->nb_zones && l.sample.frequence == s->frequence && l.sample.canaux == s->canaux,
             "la forme du sample");
    VERIFIER(l.entete.poids == sample_octets(s), "le poids %u au lieu de %u", (unsigned)l.entete.poids,
             (unsigned)sample_octets(s));
    for (int z = 0; z < s->nb_zones; z++)
    {
        static int16_t lu[1u << 20];
        uint32_t n = fson_octets_zone(&l.sample, z);
        VERIFIER(fson_lire_zone(&l, z, lu, sizeof(lu)) == FSON_OK && !memcmp(lu, s->zones[z].ech, n), "la zone %d", z);
        VERIFIER(l.sample.zones[z].racine == s->zones[z].racine && l.sample.zones[z].tete == s->zones[z].tete
                     && l.sample.zones[z].boucle == s->zones[z].boucle,
                 "les champs de la zone %d", z);
    }
    patch_t patch;
    VERIFIER(fson_lire_patch(&l, &patch) == FSON_OK && !memcmp(&patch, &attendu, sizeof(patch)), "le patch neutre");
    VERIFIER(l.prise_trames == 0, "pas de prise");
    fclose(c.f);

    son_t r;
    VERIFIER(carte_charger("aurora", &r), "pas rouvert");
    VERIFIER(r.lab[R_SPACE_ON - NB_PARAMS] == 1 && r.lab[R_STACK_ON - NB_PARAMS] == 1 && son_forme(&r) == FORME_SAMPLE,
             "la recette poussée");
    meme_reglages(&avant, &r, "rendu rouvert");

    // Le même poids, un autre son : la carte le voit, sans l'aide d'aucune page.
    int coupure = son_valeur(P_COUPURE);
    son_regler(P_COUPURE, coupure + 1);
    VERIFIER(carte_ecriture(son()) == ECRIRE_A_RENDRE && !carte_enregistrer(son(), fichier), "la coupure changée : le rendu d'avant écrit");
    son_regler(P_COUPURE, coupure);
    VERIFIER(carte_ecriture(son()) == ECRIRE_SAMPLE, "la coupure revenue");
    son_regler(R_EXPORT_ZONES, 2);
    VERIFIER(carte_ecriture(son()) == ECRIRE_A_RENDRE, "un rendu périmé écrit");
    rendu_oublier();
}

static void essai_abimes(void)
{
    banc_titre("les fichiers abîmés, inconnus, à venir");
    demarrer();
    charger_usine("Verre");
    son_nommer("Verre doux");
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "Verre doux");
    size_t taille;
    uint8_t *o = contenu(SONS "/verre_doux.son", &taille);
    static uint8_t copie[4096];
    VERIFIER(taille <= sizeof(copie), "un patch de %zu octets", taille);
    memcpy(copie, o, taille);
    // Coupé, puis un réglage faux.
    ecrire_fichier(SONS "/coupe.son", copie, taille - 8);
    copie[FSON_ENTETE + 20] ^= 1;
    ecrire_fichier(SONS "/faux.son", copie, taille);
    ecrire_fichier(SONS "/vide.son", "", 0);
    ecrire_fichier(SONS "/pas_un_son.son", "bonjour", 7);
    ecrire_fichier(SONS "/.cache.son", copie, taille);
    int n = carte_lister(liste, 16);
    bool bons = true;
    for (int i = 0; i < n; i++)
        bons = bons && strcmp(liste[i].fichier, "coupe") && strcmp(liste[i].fichier, "vide")
               && strcmp(liste[i].fichier, "pas_un_son") && liste[i].fichier[0] != '.';
    VERIFIER(bons, "un fichier illisible dans la liste");
    son_t r;
    VERIFIER(!carte_charger("coupe", &r) && !carte_charger("faux", &r) && !carte_charger("vide", &r)
                 && !carte_charger("pas_un_son", &r) && !carte_charger("absent", &r),
             "un fichier faux rouvert");
}

static bool ecrire_vers(void *ctx, const void *octets, uint32_t n)
{
    return fwrite(octets, 1, n, ctx) == n;
}

static void essai_sans_recette(void)
{
    banc_titre("un son sans recette (pas fait par le Lab)");
    demarrer();
    char fichier[FICHIER_MAX];
    charger_usine("Pad chaud");
    VERIFIER(carte_enregistrer(son(), fichier), "le dossier");
    static patch_t p;
    p = PREREGLAGES[usine("Verre")].patch;
    fson_son_t s = { .nom = "Ailleurs", .patch = &p };
    FILE *f = fopen(SONS "/ailleurs.son", "wb");
    VERIFIER(fson_ecrire(&s, ecrire_vers, f) == FSON_OK, "écrit");
    fclose(f);
    carte_lister(liste, 16);
    VERIFIER(!strcmp(liste[0].nom, "Ailleurs") && !liste[0].recette && !liste[0].origine[0], "sa fiche");
    son_t r;
    VERIFIER(carte_charger("ailleurs", &r) && r.source == SOURCE_OSC && r.patch.p[P_FORME1] == p.p[P_FORME1], "son patch");
}

static void essai_absente(void)
{
    banc_titre("sans carte : rien ne s'écrit, tout le reste répond ; LOOK AGAIN la retrouve");
    demarrer();
    faux_carte(false);
    VERIFIER(!carte_regarder() && !carte_prete(), "la carte absente est là");
    char fichier[FICHIER_MAX], nouveau[FICHIER_MAX];
    charger_usine("Pad chaud");
    VERIFIER(!carte_enregistrer(son(), fichier), "enregistré sans carte");
    son_t r;
    fiche_projet_lab_t projets[4];
    static projet_t pr;
    VERIFIER(carte_lister(liste, 16) == 0 && !carte_existe("aurora") && !carte_charger("aurora", &r)
                 && !carte_supprimer("aurora") && !carte_renommer("aurora", "a", nouveau) && carte_projets(projets, 4) == 0
                 && !carte_projet("demo", &pr) && !carte_cible("Aurora", fichier),
             "la carte absente répond");
    faux_carte(true);
    VERIFIER(carte_regarder() && carte_prete(), "la carte revenue");
    VERIFIER(carte_enregistrer(son(), fichier), "enregistré au retour");
}

static void essai_projets(void)
{
    banc_titre("les projets de TakoTakt DS, lus sans y toucher ; l'ancien dossier synthe-ds repris");
    demarrer();
    mkdir(FAUX_CARTE_RACINE "/synthe-ds", 0777);
    mkdir(FAUX_CARTE_RACINE "/synthe-ds/projets", 0777);
    static projet_t p, lu;
    projet_defaut(&p);
    snprintf(p.nom, NOM_MAX, "Démo");
    ecrire_fichier(FAUX_CARTE_RACINE "/synthe-ds/projets/demo.sds", &p, sizeof(p));
    char fichier[FICHIER_MAX];
    charger_usine("Pad chaud");
    VERIFIER(carte_enregistrer(son(), fichier), "enregistré");
    VERIFIER(!present(FAUX_CARTE_RACINE "/synthe-ds") && present(FAUX_CARTE_RACINE "/takotakt/projets/demo.sds"),
             "synthe-ds n'a pas suivi");
    fiche_projet_lab_t projets[4];
    int n = carte_projets(projets, 4);
    VERIFIER(n == 1 && !strcmp(projets[0].fichier, "demo") && !strcmp(projets[0].nom, "Démo"), "%d projets", n);
    size_t avant, apres;
    contenu(FAUX_CARTE_RACINE "/takotakt/projets/demo.sds", &avant);
    VERIFIER(carte_projet("demo", &lu) && !strcmp(lu.nom, "Démo") && !memcmp(lu.pistes, p.pistes, sizeof(p.pistes)),
             "le projet relu");
    contenu(FAUX_CARTE_RACINE "/takotakt/projets/demo.sds", &apres);
    VERIFIER(avant == apres, "le projet a changé");
}

// ---------------------------------------------------------------------------
// Ce que le fichier garde de chaque type (fiche T23)

// Un fichier en mémoire, et le lecteur du cœur dessus.
typedef struct
{
    uint8_t *o;
    size_t n;
    fson_lecteur_t l;
    int16_t *zones[FSON_ZONES_MAX];
    uint8_t grain[GRAIN_OCTETS];
} fichier_t;

static bool lire_memoire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    const fichier_t *f = ctx;
    if (position + n > f->n)
        return false;
    memcpy(octets, f->o + position, n);
    return true;
}

static void fermer(fichier_t *f)
{
    free(f->o);
    for (int z = 0; z < FSON_ZONES_MAX; z++)
        free(f->zones[z]);
    memset(f, 0, sizeof(*f));
}

// Tout ce que TakoTakt DS en lit, chaque morceau vérifié.
static bool lire_tout(fichier_t *f)
{
    static uint8_t tampon[FSON_BLOC];
    if (fson_ouvrir(&f->l, lire_memoire, f, (uint32_t)f->n) != FSON_OK || fson_verifier(&f->l, tampon, sizeof(tampon)) != FSON_OK)
        return false;
    if (f->l.grain && fson_lire_grain(&f->l, f->grain) != FSON_OK)
        return false;
    for (int z = 0; z < f->l.sample.nb_zones; z++)
    {
        const uint32_t n = fson_octets_zone(&f->l.sample, z);
        f->zones[z] = malloc(n);
        if (fson_lire_zone(&f->l, z, f->zones[z], n) != FSON_OK)
            return false;
    }
    return true;
}

// Le son en cours, écrit sous ce nom puis relu.
static bool ecrire_et_lire(const char *nom, fichier_t *f)
{
    char fichier[FICHIER_MAX], ch[160];
    memset(f, 0, sizeof(*f));
    son_nommer(nom);
    if (!carte_enregistrer(son(), fichier))
        return false;
    snprintf(ch, sizeof(ch), SONS "/%s.son", fichier);
    FILE *e = fopen(ch, "rb");
    struct stat st;
    if (!e || stat(ch, &st) != 0)
        return false;
    f->n = (size_t)st.st_size;
    f->o = malloc(f->n);
    const bool lu = fread(f->o, 1, f->n, e) == f->n;
    fclose(e);
    return lu && lire_tout(f);
}

static sample_t sample_du_fichier(const fichier_t *f)
{
    sample_t a;
    memset(&a, 0, sizeof(a));
    a.frequence = f->l.sample.frequence;
    a.canaux = f->l.sample.canaux;
    a.nb_zones = f->l.sample.nb_zones;
    a.cycle = f->l.table.cycle;
    a.nb_cycles = f->l.table.nb_cycles;
    for (int z = 0; z < a.nb_zones; z++)
        a.zones[z] = (sample_zone_t){ .ech = f->zones[z], .tete = f->l.sample.zones[z].tete, .boucle = f->l.sample.zones[z].boucle,
                                      .racine = f->l.sample.zones[z].racine, .centiemes = f->l.sample.zones[z].centiemes,
                                      .derniere = f->l.sample.zones[z].derniere };
    return a;
}

static uint32_t mot32(const uint8_t *o)
{
    return o[0] | (uint32_t)o[1] << 8 | (uint32_t)o[2] << 16 | (uint32_t)o[3] << 24;
}

// Un lecteur d'avant les types ne connaît pas « TYPE ». Celui du cœur l'apprendra peut-être
// (fiche T30) : une étiquette que personne ne connaît, au même endroit, dit s'il se saute.
static void lecteur_d_avant(const fichier_t *f, const char *quand)
{
    fichier_t g = { .n = f->n, .o = malloc(f->n) };
    memcpy(g.o, f->o, f->n);
    uint8_t *m = g.o + FSON_ENTETE;
    VERIFIER(!memcmp(m, "TYPE", 4) && mot32(m + 4) == 1, "%s : pas de « TYPE » après l'en-tête", quand);
    memcpy(m, "QQQQ", 4);
    const uint32_t crc = fson_crc(0, m, 8);
    for (int i = 0; i < 4; i++)
        m[8 + i] = (uint8_t)(crc >> (8 * i));
    patch_t a, b;
    VERIFIER(lire_tout(&g) && fson_lire_patch(&g.l, &a) == FSON_OK && fson_lire_patch(&f->l, &b) == FSON_OK
             && !memcmp(&a, &b, sizeof(a)) && !strcmp(g.l.entete.nom, f->l.entete.nom), "%s : un lecteur d'avant le refuse", quand);
    VERIFIER(!memcmp(&g.l.sample, &f->l.sample, sizeof(g.l.sample)) && !memcmp(g.grain, f->grain, GRAIN_OCTETS)
             && !memcmp(&g.l.tempo, &f->l.tempo, sizeof(g.l.tempo)) && !memcmp(&g.l.table, &f->l.table, sizeof(g.l.table)),
             "%s : un lecteur d'avant y lit autre chose", quand);
    for (int z = 0; z < f->l.sample.nb_zones; z++)
        VERIFIER(!memcmp(g.zones[z], f->zones[z], fson_octets_zone(&f->l.sample, z)), "%s : la zone %d", quand, z);
    fermer(&g);
}

// Écrit, lu par le cœur, rouvert, récrit : les mêmes octets. « tel_quel » : les zones sont
// celles qu'on entend ici, à l'octet. Le fichier reste à l'appelant.
static void aller_retour(const char *quand, bool tel_quel, fichier_t *f)
{
    // (Une table est au rendu : rouvert, le son n'en a plus. Elle se vérifie à part.)
    type_finir();           // la corde d'un PLUCK : celle qui partira
    const sample_t cuite = *carte_sample(son());
    const uint32_t octets = sample_octets(&cuite);
    int16_t *ech[SAMPLE_ZONES_MAX];
    for (int z = 0; z < cuite.nb_zones; z++)
    {
        const size_t n = (cuite.zones[z].tete + cuite.zones[z].boucle) * sizeof(int16_t);
        ech[z] = malloc(n);
        memcpy(ech[z], cuite.zones[z].ech, n);
    }
    uint32_t nappe;
    const uint32_t annonce = carte_poids(son(), &nappe);
    const son_t avant = *son();
    const detail_types_t detail = *type_detail();
    VERIFIER(ecrire_et_lire(quand, f), "%s : pas écrit, ou illisible", quand);
    VERIFIER(f->l.entete.poids == annonce, "%s : %u octets annoncés, %u écrits", quand, (unsigned)annonce, (unsigned)f->l.entete.poids);
    if (type_choisi(&avant))
    {
        VERIFIER(f->o[FSON_ENTETE + 12] == son_lire(&avant, R_TYPE), "%s : « TYPE » dit %d", quand, f->o[FSON_ENTETE + 12]);
        lecteur_d_avant(f, quand);
    }
    else
    {
        VERIFIER(!memcmp(f->o + FSON_ENTETE, "PATC", 4), "%s : un type que personne n'a choisi est dit", quand);
    }
    if (tel_quel)
    {
        VERIFIER(f->l.sample.nb_zones == cuite.nb_zones && f->l.entete.poids == octets && f->l.sample.frequence == cuite.frequence,
                 "%s : %d zones de %u octets", quand, f->l.sample.nb_zones, (unsigned)f->l.entete.poids);
        for (int z = 0; z < cuite.nb_zones; z++)
        {
            const fson_zone_t *q = &f->l.sample.zones[z];
            VERIFIER(q->racine == cuite.zones[z].racine && q->centiemes == cuite.zones[z].centiemes && q->tete == cuite.zones[z].tete
                     && q->boucle == cuite.zones[z].boucle && q->derniere == cuite.zones[z].derniere
                     && !memcmp(f->zones[z], ech[z], (q->tete + q->boucle) * sizeof(int16_t)), "%s : la zone %d n'est pas celle qui joue", quand, z);
        }
    }
    for (int z = 0; z < cuite.nb_zones; z++)
        free(ech[z]);

    // Un autre son par-dessus, puis celui-ci rouvert.
    char fichier[FICHIER_MAX];
    projet_fichier_de(quand, fichier);
    son_t r;
    son_init(&r);
    son_charger(&r, "autre");
    type_detail_poser(NULL);
    VERIFIER(carte_charger(fichier, &r), "%s : pas rouvert", quand);
    son_charger(&r, "loaded");
    VERIFIER(son_valeur(R_TYPE) == son_lire(&avant, R_TYPE) && type_choisi(son()) == type_choisi(&avant)
             && !memcmp(type_detail(), &detail, sizeof(detail)), "%s : rouvert, il est %s", quand, type_mot(son_valeur(R_TYPE)));
    meme_reglages(&avant, son(), quand);
    fichier_t g;
    VERIFIER(ecrire_et_lire(quand, &g), "%s : pas récrit", quand);
    size_t ou = 0;
    while (ou < f->n && ou < g.n && f->o[ou] == g.o[ou])
        ou++;
    VERIFIER(g.n == f->n && ou == f->n, "%s : récrit, il change à l'octet %zu (%zu, %zu)", quand, ou, f->n, g.n);
    fermer(&g);
}

static void garder_voix(void)
{
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise n'est pas gardée");
}

static void essai_types(bool forte)
{
    banc_titre(forte ? "les neuf types sur une machine forte : écrits, lus par le cœur et par un lecteur d'avant, récrits à l'octet"
                     : "les neuf types sur la DS : écrits, lus par le cœur et par un lecteur d'avant, récrits à l'octet");
    fichier_t f;
    demarrer();
    labo_puissance(forte);
    garder_voix();
    char nom[NOM_MAX];
    for (int t = 0; t < NB_TYPES; t++)
    {
        type_changer(t);
        prise_tempo_poser(0, 0);            // une boucle rouverte a rendu le sien à la prise
        snprintf(nom, sizeof(nom), "%s", type_nom(t));
        const bool nappe = forte && t == TYPE_CLOUD;
        aller_retour(nom, !nappe, &f);
        // (Sur une machine forte, un TALK chante par grains.)
        VERIFIER(f.l.grain == (t == TYPE_CLOUD || t == TYPE_WAVE || (forte && t == TYPE_TALK)), "%s : « GRAI » %d", nom, f.l.grain);
        if (f.l.grain)
            VERIFIER(f.grain[G_LECTURE] == (t == TYPE_WAVE ? LECTURE_TABLE : LECTURE_GRAINS), "%s : le nuage se lit %d", nom, f.grain[0]);
        VERIFIER((f.l.tempo.milli_bpm != 0) == (t == TYPE_LOOP), "%s : un tempo de %u", nom, (unsigned)f.l.tempo.milli_bpm);
        fermer(&f);
    }

    // Avec ce que chacun règle, et ce que le son garde pour lui.
    type_changer(TYPE_KIT);
    son_regler(R_KIT_TUNE, 3);
    type_detail_ecrire()->coups[1].accord = -2;
    type_detail_ecrire()->coups[0].groupe = 1;
    type_detail_change();
    aller_retour("Kit regle", true, &f);
    fermer(&f);
    type_changer(TYPE_PAD);
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    VERIFIER(prise_faite_poser(g, nb / 2, TYPE_PAD), "la prise faite");
    prise_recuire();                    // comme MAKE : c'est elle qui joue
    aller_retour("Nappe faite", true, &f);
    VERIFIER(f.l.prises[1].trames == nb / 2, "la nappe faite part avec le son : %u trames", (unsigned)f.l.prises[1].trames);
    fermer(&f);
    // Le nuage d'un type, ses hasards et sa fenêtre : la recette le rend tel qu'on l'a réglé.
    demarrer();
    labo_puissance(forte);
    garder_voix();
    type_changer(TYPE_CLOUD);
    son_regler(R_CLOUD_WINDOW_FROM, 20);
    son_regler(R_CLOUD_WINDOW_TO, 90);
    son_regler(R_CLOUD_SPRAY_POS, 40);
    son_regler(R_CLOUD_DRIFT, 1);
    aller_retour("Nuage regle", !forte, &f);
    fermer(&f);

    // Un son que personne n'a typé : son fichier est celui d'avant.
    demarrer();
    labo_puissance(forte);
    garder_voix();
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    VERIFIER(son_valeur(R_TYPE) == TYPE_CLOUD && !type_choisi(son()), "un nuage d'avant");
    aller_retour("Avant", true, &f);
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    VERIFIER(f.l.grain && !memcmp(f.grain, bloc, GRAIN_OCTETS), "son nuage n'est pas celui qu'on entend");
    fermer(&f);
    labo_puissance(false);
}

// ---------------------------------------------------------------------------
// Des prises d'une même hauteur, ou presque

// Une courte prise de plus, à cette hauteur (en centièmes de demi-ton).
static void ajouter_a(int hauteur)
{
    static int16_t pcm[4000];
    for (int i = 0; i < 4000; i++)
        pcm[i] = (int16_t)(8000 * sin(i * (0.05 + 0.01 * prises_nb(son()))));
    const prise_t p = { .pcm = pcm, .nb = 4000, .fin = 4000, .note = PRISE_SANS_NOTE };
    if (!prises_nb(son()))
        VERIFIER(essai_garder(&p), "pas gardée");
    else
        VERIFIER(prises_ajouter(&p) == PRISE_AJOUTEE, "pas ajoutée");
    const int racine = (hauteur + 50) / 100;
    son_regler(R_REC_ROOT, racine);
    son_regler(R_REC_FINE, hauteur - 100 * racine);
}

// Chaque prise a sa zone, chaque zone sa touche, et la note que dit la prise la fait
// entendre, elle. Là où couper à mi-chemin suffit, rien d'autre ne coupe.
static void zones_partagees(const char *quand)
{
    const sample_t *s = prise_cuite();
    const int n = prises_nb(son());
    VERIFIER(s && s->nb_zones == n && s->zones[n - 1].derniere == 127, "%s : %d zones", quand, s ? s->nb_zones : 0);
    int milieu[SAMPLE_ZONES_MAX];
    bool suffit = true;
    for (int z = 0; z + 1 < n; z++)
    {
        const sample_zone_t *a = &s->zones[z], *b = a + 1;
        VERIFIER(100 * a->racine + a->centiemes <= 100 * b->racine + b->centiemes, "%s : la zone %d mal rangée", quand, z);
        VERIFIER(a->derniere < b->derniere, "%s : les zones %d et %d finissent à %d et %d", quand, z, z + 1, a->derniere, b->derniere);
        milieu[z] = (100 * (a->racine + b->racine) + a->centiemes + b->centiemes) / 200;
        suffit = suffit && (!z || milieu[z - 1] < milieu[z]);
    }
    for (int z = 0; suffit && z + 1 < n; z++)
        VERIFIER(s->zones[z].derniere == milieu[z], "%s : la zone %d finit à %d, plus à %d", quand, z, s->zones[z].derniere, milieu[z]);
    for (int i = 0; i < n; i++)
    {
        prise_vue_t v;
        uint32_t de, a;
        VERIFIER(prises_choisir(i) && prises_vue(i, &v), "%s : la prise %d", quand, i + 1);
        const int z = prise_zone(&de, &a);
        s = prise_cuite();
        VERIFIER(sample_zone_de(s, v.note) == z, "%s : la prise %d s'entend sur %d, où joue la zone %d", quand, i + 1, v.note,
                 sample_zone_de(s, v.note));
        VERIFIER(v.note == v.racine || sample_zone_de(s, v.racine) != z, "%s : la prise %d s'entend sur %d, pas sur sa note", quand, i + 1,
                 v.note);
    }
}

static void essai_meme_hauteur(bool forte)
{
    banc_titre(forte ? "des prises d'une même hauteur, sur une machine forte" : "des prises d'une même hauteur : enregistrées, rouvertes");
    fichier_t f;
    char nom[NOM_MAX];
    for (int type = -1; type <= TYPE_NOTE; type++)
        for (int nb = 2; nb <= 4; nb++)
        {
            demarrer();
            labo_puissance(forte);
            garder_voix();
            if (type >= 0)
                type_changer(type);
            while (prises_nb(son()) < nb)
                VERIFIER(prises_ajouter(essai_prendre(FAUX_VOIX, DEPART_TENU)) == PRISE_AJOUTEE, "la prise %d", prises_nb(son()) + 1);
            snprintf(nom, sizeof(nom), "Meme %d %d", nb, type + 1);
            zones_partagees(nom);
            char fichier[FICHIER_MAX];
            const bool ecrit = carte_enregistrer(son(), fichier);
            VERIFIER(ecrit, "%s : pas enregistré", nom);
            if (!ecrit)
                continue;
            aller_retour(nom, true, &f);
            VERIFIER(prises_nb(son()) == nb && f.l.sample.nb_zones == nb, "%s : rouvert, %d prises", nom, prises_nb(son()));
            for (int i = 0; i < nb; i++)
                VERIFIER(f.l.prises[i].trames, "%s : la prise %d n'est pas dans le fichier", nom, i + 1);
            zones_partagees(nom);
            fermer(&f);
        }

    // Trois du même La : la touche du milieu est la sienne, quel que soit leur FINE.
    for (int fine = -50; fine < 50; fine += 7)
    {
        demarrer();
        labo_puissance(forte);
        for (int k = 0; k < 3; k++)
            ajouter_a(6900 + fine);
        const sample_t *s = prise_cuite();
        VERIFIER(s->zones[0].derniere == 68 && s->zones[1].derniere == 69, "FINE %d : jusqu'à %d, %d", fine, s->zones[0].derniere,
                 s->zones[1].derniere);
    }

    // Aux bouts de ROOT, seize à la fois ; puis des hauteurs au hasard, serrées ou non.
    for (int essai = 0; essai < 42; essai++)
    {
        const int large = essai % 3 == 0 ? 150 : essai % 3 == 1 ? 900 : 7200;
        const int nb = essai < 2 ? PRISES_MAX : 2 + rand() % (PRISES_MAX - 1), bas = 2400 + rand() % (7201 - large);
        demarrer();
        labo_puissance(forte);
        for (int k = 0; k < nb; k++)
            ajouter_a(essai == 0 ? 2350 : essai == 1 ? 9650 : bas + rand() % large);
        snprintf(nom, sizeof(nom), "Serre %d", essai);
        zones_partagees(nom);
        VERIFIER(ecrire_et_lire(nom, &f) && f.l.sample.nb_zones == nb, "%s : pas écrit, ou illisible", nom);
        fermer(&f);
    }
    labo_puissance(false);
}

static void essai_boucle(void)
{
    banc_titre("LOOP : le tempo de la prise, celui de ses cases, et celui d'un rendu par EXPORT");
    fichier_t f;
    demarrer();
    garder_voix();
    type_changer(TYPE_LOOP);
    // Rien de réglé, pas de tempo trouvé : ses cases (120, deux mesures).
    VERIFIER(ecrire_et_lire("Sans tempo", &f) && f.l.tempo.milli_bpm == 120000 && f.l.tempo.temps == 8, "le tempo des cases : %u, %u",
             (unsigned)f.l.tempo.milli_bpm, f.l.tempo.temps);
    fermer(&f);
    // Celui qu'on a trouvé, tant que ses cases n'ont pas bougé.
    prise_tempo_poser(98500, 4);
    VERIFIER(ecrire_et_lire("Trouve", &f) && f.l.tempo.milli_bpm == 98500 && f.l.tempo.temps == 4, "le tempo trouvé : %u, %u",
             (unsigned)f.l.tempo.milli_bpm, f.l.tempo.temps);
    fermer(&f);
    son_regler(R_LOOP_TEMPO, 1240);
    son_regler(R_LOOP_BARS, 0);
    aller_retour("Regle", true, &f);
    VERIFIER(f.l.tempo.milli_bpm == 124000 && f.l.tempo.temps == 4 && f.l.sample.nb_zones == son_valeur(R_SLICE_COUNT), "réglé : %u, %u, %d zones",
             (unsigned)f.l.tempo.milli_bpm, f.l.tempo.temps, f.l.sample.nb_zones);
    fermer(&f);
    // Un autre type n'a que celui de la prise.
    type_changer(TYPE_NOTE);
    VERIFIER(ecrire_et_lire("Note", &f) && f.l.tempo.milli_bpm == 124000, "NOTE : le tempo de la prise, %u", (unsigned)f.l.tempo.milli_bpm);
    fermer(&f);

    // Rendu par les zones d'EXPORT, un kit n'a plus une touche par coup : TakoTakt DS y lit
    // une note. Rouvert, c'est toujours un kit.
    demarrer();
    garder_voix();
    type_changer(TYPE_KIT);
    son_regler(R_TONE_ON, 1);
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    son_regler(R_EXPORT_ZONES, 1);
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    for (int i = 0; i < 3000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    son_t r;
    VERIFIER(ecrire_et_lire("Kit rendu", &f) && f.o[FSON_ENTETE + 12] == TYPE_NOTE, "un kit rendu : « TYPE » %d", f.o[FSON_ENTETE + 12]);
    fermer(&f);
    VERIFIER(carte_charger("kit_rendu", &r) && son_lire(&r, R_TYPE) == TYPE_KIT && type_choisi(&r), "rouvert : %s", type_mot(son_lire(&r, R_TYPE)));
    rendu_oublier();
}

static void essai_table(void)
{
    banc_titre("WAVE : la table et son nuage, avec le son entier");
    demarrer();
    labo_puissance(true);
    garder_voix();
    type_changer(TYPE_WAVE);
    son_regler(R_CLOUD_MODE, CLOUD_TABLE);
    son_regler(R_CLOUD_POSITION, 50);
    enum { CYCLE = 256, CYCLES = 64 };
    int16_t *ech = malloc(CYCLE * CYCLES * sizeof(int16_t));
    for (int c = 0; c < CYCLES; c++)
        for (int i = 0; i < CYCLE; i++)
            ech[c * CYCLE + i] = (int16_t)(8000 * sin(2 * M_PI * i / CYCLE) + 100 * c * sin(6 * M_PI * i / CYCLE));
    int16_t copie[CYCLE * CYCLES];
    memcpy(copie, ech, sizeof(copie));
    sample_t a = { .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = 1, .cycle = CYCLE, .nb_cycles = CYCLES,
                   .zones = { { .ech = ech, .tete = CYCLE * (CYCLES - 1), .boucle = CYCLE, .racine = 48, .derniere = 127 } } };
    VERIFIER(rendu_adopter(son(), &a, COUTURE_FERMEE), "la table n'est pas prise");
    fichier_t f;
    VERIFIER(carte_poids(son(), NULL) == sizeof(copie) && ecrire_et_lire("Table", &f), "pas écrite");
    VERIFIER(f.l.table.cycle == CYCLE && f.l.table.nb_cycles == CYCLES && !memcmp(f.zones[0], copie, sizeof(copie)), "« TABL » : %u × %u",
             f.l.table.cycle, f.l.table.nb_cycles);
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    VERIFIER(f.l.grain && f.grain[G_LECTURE] == LECTURE_TABLE && !memcmp(f.grain, bloc, GRAIN_OCTETS) && f.o[FSON_ENTETE + 12] == TYPE_WAVE,
             "la place dans la table : %d pour %d", f.grain[G_PLACE], bloc[G_PLACE]);
    lecteur_d_avant(&f, "la table");
    fermer(&f);
    rendu_oublier();
    labo_puissance(false);
}

// Une note de ce sample par le synthé, comme TakoTakt DS : « bloc » NULL, d'un trait.
static int16_t *jouer(const sample_t *a, const uint8_t *bloc, int note, int blocs)
{
    static const uint8_t RIEN[GRAIN_OCTETS];
    int16_t *s = calloc((size_t)blocs * BLOC * 2, sizeof(int16_t));
    son_t init;
    son_init(&init);
    synthe_silence();
    synthe_patch(PISTE_LABO, &init.patch);
    synthe_pile(PISTE_LABO, NULL);
    VERIFIER(synthe_sample(PISTE_LABO, a), "le synthé refuse le sample");
    synthe_grain(PISTE_LABO, bloc ? bloc : RIEN);
    synthe_grain_graine(77);
    synthe_note_on(PISTE_LABO, note, 100);
    for (int i = 0; i < blocs; i++)
        synthe_bloc(s + i * BLOC * 2);
    // Plus rien ne lit ce sample, qui n'est peut-être qu'à l'essai.
    synthe_silence();
    synthe_grain(PISTE_LABO, RIEN);
    synthe_sample(PISTE_LABO, NULL);
    return s;
}

static double efficace(const int16_t *s, int de, int a)
{
    double e = 0;
    for (int i = de * BLOC * 2; i < a * BLOC * 2; i++)
        e += (double)s[i] * s[i];
    return sqrt(e / ((a - de) * BLOC * 2));
}

// Le plus grand saut d'une trame à l'autre, de la trame « de » à « a ».
static int saut(const int16_t *s, int de, int a)
{
    int m = 0;
    for (int i = de + 1; i < a; i++)
        m = abs(s[2 * i] - s[2 * i - 2]) > m ? abs(s[2 * i] - s[2 * i - 2]) : m;
    return m;
}

static void essai_nappe(void)
{
    banc_titre("CLOUD : la prise et sa nappe dans un seul sample ; le même nuage sur l'iPhone, une nappe sur la DS");
    demarrer();
    labo_puissance(true);
    garder_voix();
    type_changer(TYPE_CLOUD);
    son_regler(R_CLOUD_SPRAY_POS, 50);
    son_regler(R_CLOUD_SPRAY_PAN, 60);
    son_regler(R_EXPORT_LOOP, 1);
    son_regler(R_CLOUD_WINDOW, 100);        // toute la prise, quoi que la page de CLOUD en fasse un jour
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    VERIFIER(bloc[G_FENETRE_DE] == 0 && bloc[G_FENETRE_A] == 127, "la fenêtre du nuage : %d à %d", bloc[G_FENETRE_DE], bloc[G_FENETRE_A]);
    const sample_t prise = *prise_cuite();
    const uint32_t trames = prise.zones[0].tete + prise.zones[0].boucle;
    int16_t *ech = malloc(trames * sizeof(int16_t));
    memcpy(ech, prise.zones[0].ech, trames * sizeof(int16_t));
    const uint32_t version = prise_version();
    uint32_t octets;
    carte_poids(son(), &octets);
    fichier_t f;
    VERIFIER(ecrire_et_lire("Nuage", &f), "pas écrit");
    VERIFIER(rendu()->etat != RENDU_FINI && rendu()->etat != RENDU_EN_COURS && !labo_est_muet(), "l'écriture laisse un rendu (%d)", rendu()->etat);
    VERIFIER(prise_version() == version && prise_cuite() && prise_cuite()->zones[0].racine == prise.zones[0].racine
             && prise_cuite()->zones[0].centiemes == prise.zones[0].centiemes
             && !memcmp(prise_cuite()->zones[0].ech, ech, trames * sizeof(int16_t)), "le son en cours a changé");
    const fson_zone_t *z = &f.l.sample.zones[0];
    const uint32_t total = z->tete + z->boucle;
    VERIFIER(f.l.sample.nb_zones == 1 && total == trames + octets / 2 && z->boucle && z->tete >= trames
             && z->racine == prise.zones[0].racine && z->centiemes == prise.zones[0].centiemes, "la zone : %u + %u pour %u + %u",
             (unsigned)z->tete, (unsigned)z->boucle, (unsigned)trames, (unsigned)octets / 2);
    VERIFIER(!memcmp(f.zones[0], ech, trames * sizeof(int16_t)), "la prise n'est pas intacte dans le sample");
    VERIFIER(abs((int)z->boucle - 2 * 32728) < 32728 / 40, "la boucle dure %.2f s", z->boucle / 32728.0);
    // La fenêtre finit à la trame où finit la prise.
    VERIFIER(f.grain[G_FENETRE_DE] == 0 && (uint64_t)total * f.grain[G_FENETRE_A] / 127 == trames, "la fenêtre finit à %u, la prise à %u",
             (unsigned)((uint64_t)total * f.grain[G_FENETRE_A] / 127), (unsigned)trames);
    uint8_t autre[GRAIN_OCTETS];
    memcpy(autre, f.grain, sizeof(autre));
    autre[G_FENETRE_A] = bloc[G_FENETRE_A];
    VERIFIER(!memcmp(autre, bloc, GRAIN_OCTETS), "le reste du nuage a changé");

    // L'iPhone : le même nuage, à l'échantillon, à sa note et ailleurs. (Sans la boucle de
    // la prise : dans la fenêtre du fichier, la tête du nuage reprend à son début.)
    sample_t seule = prise;
    seule.zones[0].ech = ech;
    seule.zones[0].tete = trames;
    seule.zones[0].boucle = 0;
    const sample_t double_ = sample_du_fichier(&f);
    enum { BLOCS = 3000 };
    static const int NOTES[] = { 69, 57, 76 };
    for (int i = 0; i < 3; i++)
    {
        int16_t *ici = jouer(&seule, bloc, NOTES[i], BLOCS), *la = jouer(&double_, f.grain, NOTES[i], BLOCS);
        VERIFIER(efficace(ici, 0, BLOCS) > 100 && !memcmp(ici, la, BLOCS * BLOC * 2 * sizeof(int16_t)), "note %d : un autre nuage (%.0f, %.0f)",
                 NOTES[i], efficace(ici, 0, BLOCS), efficace(la, 0, BLOCS));
        free(ici);
        free(la);
    }

    // La DS : la prise d'un trait, puis la nappe qui tourne, sans clic, au niveau du nuage.
    // (La note jouée est juste : la prise, à quelques centièmes d'elle, se lit d'autant
    // plus vite. « sortie » : où une de ses trames s'entend.)
    const double vite = pow(2, -z->centiemes / 1200.0);
#define SORTIE(trame) ((int)((trame) / vite))
    const int racine = z->racine, fin = SORTIE(trames) / BLOC, tours = fin + 3 * (int)(z->boucle / BLOC) + 200;
    int16_t *ds = jouer(&double_, NULL, racine, tours), *trait = jouer(&seule, NULL, racine, fin), *nuage = jouer(&seule, bloc, racine, tours);
    int ecart = 0;
    while (ecart < (fin - 2) * BLOC * 2 && ds[ecart] == trait[ecart])
        ecart++;
    VERIFIER(ecart == (fin - 2) * BLOC * 2, "la DS ne joue pas d'abord la prise : elle s'en écarte à la trame %d sur %u", ecart / 2,
             (unsigned)trames);
    const double tenue = efficace(ds, fin + 100, tours), souhait = efficace(nuage, fin + 100, tours);
    VERIFIER(tenue > souhait * 0.5 && tenue < souhait * 2, "la nappe tient à %.0f, le nuage à %.0f", tenue, souhait);
    double creux = 1e9;
    for (int b = fin; b + 50 < tours; b += 25)
    {
        const double e = efficace(ds, b, b + 50);
        creux = e < creux ? e : creux;
    }
    VERIFIER(creux > tenue / 8, "la nappe s'éteint : %.0f pour %.0f", creux, tenue);
    const int calme = saut(ds, (fin + 100) * BLOC, (fin + 100) * BLOC + (int)z->boucle / 2);
    VERIFIER(saut(ds, (fin - 4) * BLOC, (fin + 40) * BLOC) < 3 * calme, "un clic où la nappe entre : %d, %d ailleurs",
             saut(ds, (fin - 4) * BLOC, (fin + 40) * BLOC), calme);
    for (int k = 1; k <= 3; k++)
    {
        const int ici = SORTIE(z->tete + (uint32_t)k * z->boucle);
        VERIFIER(saut(ds, ici - 200, ici + 200) < 3 * calme, "un clic au tour %d : %d, %d ailleurs", k, saut(ds, ici - 200, ici + 200), calme);
    }
#undef SORTIE
    free(ds);
    free(trait);
    free(nuage);
    fermer(&f);

    // Une fenêtre réglée se resserre ; une prise longue, une très courte.
    son_regler(R_CLOUD_WINDOW_FROM, 32);
    son_regler(R_CLOUD_WINDOW_TO, 96);
    VERIFIER(ecrire_et_lire("Fenetre", &f), "pas écrit");
    {
        const uint32_t n = f.l.sample.zones[0].tete + f.l.sample.zones[0].boucle;
        const double pas = n / 127.0, de = n * (double)f.grain[G_FENETRE_DE] / 127, a = n * (double)f.grain[G_FENETRE_A] / 127;
        son_nuage(son(), bloc);
        VERIFIER(fabs(de - trames * (double)bloc[G_FENETRE_DE] / 127) <= pas / 2 + 1
                 && fabs(a - trames * (double)bloc[G_FENETRE_A] / 127) <= pas / 2 + 1, "la fenêtre : %.0f à %.0f", de, a);
    }
    fermer(&f);
    son_regler(R_CLOUD_WINDOW_FROM, 90);
    son_regler(R_CLOUD_WINDOW_TO, 91);
    son_nuage(son(), bloc);
    VERIFIER(ecrire_et_lire("Etroite", &f) && f.grain[G_FENETRE_DE] != f.grain[G_FENETRE_A], "une fenêtre étroite se ferme");
    fermer(&f);

    // Sans mémoire pour la rendre : le nuage part seul, comme sur la DS.
    rendu_sans_memoire = true;
    VERIFIER(ecrire_et_lire("Sans nappe", &f) && f.l.entete.poids == trames * 2 && f.grain[G_FENETRE_A] == bloc[G_FENETRE_A], "sans mémoire : %u octets, fenêtre %d",
             (unsigned)f.l.entete.poids, f.grain[G_FENETRE_A]);
    rendu_sans_memoire = false;
    fermer(&f);
    free(ech);

    static const double DUREES[] = { 0.05, 0.3, 12, 60 };
    for (int i = 0; i < 4; i++)
    {
        demarrer();
        labo_puissance(true);
        const uint32_t nb = (uint32_t)(DUREES[i] * prise_freq());
        garder_du_bruit(nb, 3);
        type_changer(TYPE_CLOUD);
        son_regler(R_CLOUD_WINDOW, 100);
        VERIFIER(ecrire_et_lire("Duree", &f), "%.2f s : pas écrit", DUREES[i]);
        const uint32_t n = f.l.sample.zones[0].tete + f.l.sample.zones[0].boucle, garde = sample_octets(prise_cuite()) / 2;
        carte_poids(son(), &octets);
        VERIFIER(n == garde + octets / 2 && (uint64_t)n * f.grain[G_FENETRE_A] / 127 == garde, "%.2f s : %u trames, fenêtre %d", DUREES[i],
                 (unsigned)n, f.grain[G_FENETRE_A]);
        VERIFIER(i == 0 || (octets > 4 * 65456 && octets < 5 * 65456 + 65456 / 2), "%.2f s : une nappe de %.1f s", DUREES[i], octets / 65456.0);
        fermer(&f);
    }
    labo_puissance(false);
}

static void essai_bande(void)
{
    banc_titre("TAPE : SPEED dans la racine des zones, à rebours les trames retournées");
    demarrer();
    garder_voix();
    type_changer(TYPE_TAPE);
    static const int VITESSES[] = { 100, 200, 50, 75, -100, -200, 0 };
    for (int boucle = 0; boucle < 2; boucle++)
        for (int i = 0; i < 7; i++)
        {
            const int v = VITESSES[i];
            char nom[NOM_MAX];
            snprintf(nom, sizeof(nom), "Bande %s %d%s", v < 0 ? "moins" : "a", abs(v), boucle ? " b" : "");
            son_regler(R_REC_LOOP, boucle ? REC_LOOP_ON : REC_LOOP_OFF);
            son_regler(R_TAPE_SPEED, v);
            fichier_t f;
            aller_retour(nom, v == 100 || v == 0, &f);
            const sample_zone_t *z = &prise_cuite()->zones[0];
            const fson_zone_t *q = &f.l.sample.zones[0];
            const double voulue = z->racine * 100 + z->centiemes - (v ? 1200 * log2(abs(v) / 100.0) : 0);
            VERIFIER(fabs(q->racine * 100 + q->centiemes - voulue) <= 0.51, "%s : la zone est à %d %+d", nom, q->racine, q->centiemes);
            if (v < 0)
            {
                const uint32_t n = boucle ? z->boucle : z->tete;
                const int16_t *fin = z->ech + z->tete + z->boucle;
                bool envers = q->tete + q->boucle == n && (boucle ? q->tete == 0 : q->boucle == 0);
                for (uint32_t k = 0; envers && k < n; k++)
                    envers = f.zones[0][k] == fin[-1 - (int32_t)k];
                VERIFIER(envers, "%s : %u + %u trames, pas à l'envers", nom, (unsigned)q->tete, (unsigned)q->boucle);
            }
            // Ce que TakoTakt DS joue du fichier (d'un trait) est ce que joue la bande du Lab.
            if (v)
            {
                enum { BLOCS = 700 };
                const sample_t lu = sample_du_fichier(&f), ici = *prise_cuite();
                bande_regler(&(bande_reglages_t){ .vitesse = bande_pourcent(v) });
                int16_t *bande = jouer(&ici, NULL, z->racine, BLOCS);
                bande_regler(NULL);
                int16_t *trait = jouer(&lu, NULL, z->racine, BLOCS);
                // (La racine compte en centièmes : à 200 ms, l'écart reste sous la trame.)
                double ecart = 0, fort = 1;
                for (int k = 20 * BLOC * 2; k < 100 * BLOC * 2; k++)
                {
                    ecart += (double)(bande[k] - trait[k]) * (bande[k] - trait[k]);
                    fort += (double)bande[k] * bande[k];
                }
                VERIFIER(fort > 1e6 && ecart < fort / 100, "%s : l'écart est à %.1f dB du son", nom, 10 * log10(ecart / fort + 1e-12));
                free(bande);
                free(trait);
            }
            fermer(&f);
        }
}

// Ce que coûte une nappe, sur le Mac : à lire, pas à vérifier.
static void mesurer_nappe(void)
{
    demarrer();
    labo_puissance(true);
    garder_voix();
    type_changer(TYPE_CLOUD);
    for (int epais = 0; epais <= 3; epais++)
        for (int l = 1; l <= 3; l++)
        {
            son_regler(R_CLOUD_THICK, epais);
            son_regler(R_EXPORT_LOOP, l);
            char fichier[FICHIER_MAX];
            const clock_t t0 = clock();
            carte_enregistrer(son(), fichier);
            printf("THICK %d, LOOP %d s : %.0f ms\n", epais, 1 << l, (clock() - t0) * 1000.0 / CLOCKS_PER_SEC);
        }
}

// Le son à rouvrir au retour de TakoTakt DS (ui/tako.c), noté une fois.
static void essai_reprise(void)
{
    banc_titre("la reprise : le son rouvert au retour de TakoTakt DS");
    faux_carte(true);
    faux_carte_vider();
    banc_demarrer();
    son_t s;
    VERIFIER(carte_init() && !carte_reprise(&s), "une reprise sur une carte neuve");
    // Un son de la carte : son fichier, tel qu'il y est.
    char f[FICHIER_MAX];
    charger_usine("Pad octave");
    retoucher(40);
    son_nommer("Aurora");
    VERIFIER(carte_enregistrer(son(), f), "Aurora ne s'enregistre pas");
    son_regler(P_COUPURE, 90);      // retouché depuis, laissé tomber
    carte_reprise_garder("Aurora");
    VERIFIER(carte_reprise(&s) && !strcmp(s.nom, "Aurora") && son_lire(&s, P_COUPURE) == 40, "Aurora : %s, coupure %d",
             s.nom, son_lire(&s, P_COUPURE));
    VERIFIER(!carte_reprise(&s), "rouvert deux fois");
    // Un son d'usine.
    carte_reprise_garder("Pad octave");
    VERIFIER(carte_reprise(&s) && !strcmp(s.nom, "Pad octave"), "un son d'usine : %s", s.nom);
    // Ni l'un ni l'autre : rien, et rien de ce qui était noté avant.
    carte_reprise_garder("Aurora");
    carte_reprise_garder("Nulle part");
    VERIFIER(!carte_reprise(&s), "un son qui n'est nulle part : %s", s.nom);
    // Le fichier s'en va entre-temps ; un chemin n'est pas un nom.
    carte_reprise_garder("Aurora");
    VERIFIER(carte_supprimer(f) && !carte_reprise(&s), "un fichier parti se rouvre");
    FILE *r = fopen(FAUX_CARTE_RACINE "/takotakt/reprise.lab", "wb");
    VERIFIER(r && fputs("C../sons/aurora", r) >= 0 && fclose(r) == 0 && !carte_reprise(&s), "un chemin passe");
    faux_carte(false);
    carte_init();
    carte_reprise_garder("Pad octave");
    VERIFIER(!carte_reprise(&s), "sans carte");
    faux_carte(true);
    carte_init();
}

int main(int argc, char **argv)
{
    if (argc > 1 && !strcmp(argv[1], "nappe"))
    {
        mesurer_nappe();
        return 0;
    }
    essai_patch();
    essai_noms();
    essai_prise();
    essai_prise_forte();
    essai_rendu();
    essai_abimes();
    essai_sans_recette();
    essai_absente();
    essai_projets();
    essai_types(false);
    essai_types(true);
    essai_meme_hauteur(false);
    essai_meme_hauteur(true);
    essai_boucle();
    essai_table();
    essai_nappe();
    essai_bande();
    essai_reprise();
    faux_carte_vider();
    return banc_bilan("carte");
}
