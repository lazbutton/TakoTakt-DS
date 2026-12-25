// TakoTakt Lab : essais de la carte (fiche L18), sur un dossier du Mac.
//
// modele/carte_sons.c tel qu'il tourne sur la DS, sur build/carte/ à la place
// de la carte : un patch, une prise et un sample rendu enregistrés, retrouvés
// dans la liste et rouverts avec leur recette ; le même nom, renommer,
// supprimer, les fichiers abîmés, la carte absente, les projets lus.

#include <dirent.h>
#include <stdlib.h>
#include <sys/stat.h>
#include <unistd.h>

#include "banc.h"
#include "coeur/fichier_son.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/historique.h"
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

int main(void)
{
    essai_patch();
    essai_noms();
    essai_prise();
    essai_prise_forte();
    essai_rendu();
    essai_abimes();
    essai_sans_recette();
    essai_absente();
    essai_projets();
    faux_carte_vider();
    return banc_bilan("carte");
}
