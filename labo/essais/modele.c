// TakoTakt Lab, essais : le modèle et le moteur, sans écran.
//
// La table des réglages (chaque ligne complète, les textes des planches, les
// aides en trois lignes de 24 caractères), le son en cours (les bornes, les
// réglages sans objet, la forme et le poids), le chemin d'écriture et les
// gestes, la recette (aller et retour, octets abîmés), le moteur (un bloc, le
// silence, l'anneau de l'écoute), le rendu vu des pages.

#include <stdlib.h>

#include "banc.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "moteur/rendu_sample.h"

static int caracteres(const char *t)
{
    int n = 0;
    for (; *t; t++)
        n += ((unsigned char)*t & 0xC0) != 0x80;
    return n;
}

static const char *texte(int id, int v)
{
    static char buf[TEXTE_CASE];
    reglage_texte_case(id, v, buf);
    return buf;
}

static void essai_table(void)
{
    banc_titre("la table : chaque réglage a son nom, ses bornes, son départ, son aide");
    VERIFIER(NB_PARAMS == 68 && R_REC_START == NB_PARAMS, "les 68 du synthé d'abord");
    for (int id = 0; id < NB_REGLAGES; id++)
    {
        const reglage_t *r = &REGLAGES[id];
        VERIFIER(r->nom && r->nom[0], "le réglage %d n'a pas de nom", id);
        if (!r->nom)
            continue;
        VERIFIER(r->min < r->max, "%s : bornes %d à %d", r->nom, r->min, r->max);
        VERIFIER(r->depart >= r->min && r->depart <= r->max, "%s : départ %d hors de %d à %d", r->nom, r->depart, r->min,
                 r->max);
        VERIFIER(r->aide[0] && r->aide[0][0], "%s : pas d'aide", r->nom);
        for (int k = 0; k < 3; k++)
            VERIFIER(r->aide[k] && caracteres(r->aide[k]) <= AIDE_MAX, "%s : la ligne d'aide %d fait %d caractères (« %s »)",
                     r->nom, k, r->aide[k] ? caracteres(r->aide[k]) : -1, r->aide[k] ? r->aide[k] : "");
        VERIFIER(r->jauge == JAUGE_PLEINE || r->jauge == JAUGE_MILIEU || r->jauge == JAUGE_CRANS, "%s : jauge", r->nom);
        if (r->jauge == JAUGE_MILIEU)
            VERIFIER(r->centre > r->min && r->centre < r->max, "%s : le milieu %d hors des bornes", r->nom, r->centre);
        if (r->texte == TX_CHOIX || r->texte == TX_TOURS)
        {
            VERIFIER(r->choix != NULL, "%s : pas de choix", r->nom);
            for (int v = r->min; r->choix && v <= r->max; v++)
                VERIFIER(r->choix[v - r->min] && r->choix[v - r->min][0], "%s : le choix %d n'a pas de nom", r->nom, v);
        }
        // Chaque valeur a un texte, qui tient dans ses tampons.
        for (int v = r->min; v <= r->max; v++)
        {
            char val[TEXTE_VALEUR + 8] = "", unite[TEXTE_UNITE + 8] = "";
            memset(val, 0x7F, sizeof(val));
            memset(unite, 0x7F, sizeof(unite));
            reglage_texte(id, v, val, unite);
            VERIFIER(strlen(val) > 0 && strlen(val) < TEXTE_VALEUR && strlen(unite) < TEXTE_UNITE,
                     "%s à %d : « %s » « %s »", r->nom, v, val, unite);
        }
        // Le module : les 40 du synthé, REC et PUSH sont dans la chaîne ; GRAIN,
        // le nuage et les tranches de la prise aussi (le sampler).
        int m = reglage_module(id);
        // Le type et les blocs des types sont à la source, comme REC (fiche T00).
        if (id <= R_TONE_LEVEL || (id >= R_GRAIN_ON && id < R_JEU))
            VERIFIER(m >= 0 && m < NB_MODULES, "%s : hors de la chaîne", r->nom);
        else
            VERIFIER(m == MODULE_AUCUN, "%s : dans la chaîne (%d)", r->nom, m);
    }
    for (int id = 0; id < NB_PARAMS; id++)
        VERIFIER(REGLAGES[id].min == 0 && REGLAGES[id].max == PARAMS[id].max, "%s : les bornes du synthé (0 à %d)",
                 REGLAGES[id].nom, PARAMS[id].max);
    // Les interrupteurs des six modules de PUSH.
    for (int j = 0; j < NB_MODULES_PUSH; j++)
        VERIFIER(reglage_module(reglage_inter(j)) == MODULE_STACK + j && REGLAGES[reglage_inter(j)].max == 1,
                 "l'interrupteur du module %d", j);
}

static void essai_textes(void)
{
    banc_titre("les textes : ceux des planches, à l'anglaise");
    static const struct
    {
        int id, v;
        const char *attendu;
    } T[] =
    {
        // Le synthé : les lois de synthe_texte_valeur.
        { P_COUPURE, 60, "552 Hz" }, { P_COUPURE, 127, "17 kHz" }, { P_COUPURE, 0, "26 Hz" },
        { P_AA, 80, "331 ms" }, { P_AD, 90, "683 ms" }, { P_AR, 95, "982 ms" }, { P_FA, 85, "476 ms" },
        { P_DESACCORD, 58, "+8 c" }, { P_DESACCORD, 50, "0 c" }, { P_DESACCORD, 38, "–12 c" },
        { P_DEMITONS, 24, "0" }, { P_DEMITONS, 36, "+12" }, { P_ENV_FILTRE, 80, "+16" },
        { P_LFO_VITESSE, 40, "0.33 Hz" }, { P_PAN, 64, "Center" }, { P_PAN, 52, "L 12" }, { P_PAN, 70, "R 6" },
        { P_UNISSON, 0, "1 voice" }, { P_UNISSON, 1, "2 voices" }, { P_ECART, 40, "16 c" }, { P_GLISSE, 0, "Off" },
        { P_FORME1, 0, "Saw" }, { P_FORME2, 1, "Square" }, { P_FILTRE, 0, "Low" }, { P_JEU, 0, "Poly" },
        { P_LFO_FORME, 0, "Tri" }, { P_MODE, 3, "Ring" }, { P_VOLUME, 90, "90" },
        // Le Lab.
        { R_REC_START, 12, "0.12 s" }, { R_REC_END, 186, "1.86 s" }, { R_REC_ROOT, 69, "A3" }, { R_REC_FINE, -12, "–12 c" },
        { R_REC_LOOP, REC_LOOP_ON, "On" }, { R_REC_XFADE, 40, "40 ms" },
        { R_STACK_VOICES, 5, "5" }, { R_STACK_DETUNE, 18, "18 c" }, { R_STACK_PHASE, 0, "Free" },
        { R_MOTION_1_TO, MOTION_CUTOFF, "Cutoff" }, { R_MOTION_1_TURNS, 0, "1 a loop" }, { R_MOTION_2_TURNS, 2, "3 a loop" },
        { R_CHORUS_TYPE, 1, "Rich" }, { R_CHORUS_RATE, 50, "0.50 Hz" }, { R_CHORUS_RATE, 0, "0.05 Hz" },
        { R_SPACE_TYPE, 1, "Hall" }, { R_SPACE_DECAY, 64, "3.2 s" }, { R_SPACE_DECAY, 0, "0.3 s" },
        { R_SPACE_DECAY, 100, "12 s" }, { R_SPACE_PRE, 20, "20 ms" },
        { R_TONE_LOW, 2, "+2 dB" }, { R_TONE_MID, -3, "–3 dB" }, { R_TONE_MID_AT, 47, "784 Hz" },
        { R_TONE_MID_AT, 100, "8.0 kHz" }, { R_TONE_LEVEL, 0, "Auto" },
        { R_PLAY_PHRASE, PHRASE_CHORDS, "Chords" }, { R_PLAY_KEY, 9, "A minor" }, { R_PLAY_TEMPO, 90, "90" },
        { R_PLAY_LENGTH, 100, "Tied" }, { R_PLAY_LENGTH, 50, "50 %" }, { R_PLAY_HOLD, 0, "Off" },
        { R_EXPORT_LOW, 36, "C1" }, { R_EXPORT_HIGH, 83, "B4" }, { R_EXPORT_ZONES, 3, "4" }, { R_EXPORT_HEAD, 1, "1.0 s" },
        { R_EXPORT_LOOP, 2, "4.0 s" }, { R_EXPORT_RATE, 0, "16 k" },
        { R_MICRO_LENGTH, 1, "4 s" }, { R_MICRO_START, MICRO_HOLD, "Hold" }, { R_MICRO_GAIN, 1, "Mid" },
    };
    for (size_t i = 0; i < sizeof(T) / sizeof(T[0]); i++)
        VERIFIER(!strcmp(texte(T[i].id, T[i].v), T[i].attendu), "%s à %d : « %s » au lieu de « %s »", REGLAGES[T[i].id].nom,
                 T[i].v, texte(T[i].id, T[i].v), T[i].attendu);
    // En haut, la valeur et l'unité à part ; les centièmes en toutes lettres.
    char val[TEXTE_VALEUR], unite[TEXTE_UNITE];
    reglage_texte(P_DESACCORD, 58, val, unite);
    VERIFIER(!strcmp(val, "+8") && !strcmp(unite, "cents"), "FINE en haut : « %s » « %s »", val, unite);
    reglage_texte(P_COUPURE, 60, val, unite);
    VERIFIER(!strcmp(val, "552") && !strcmp(unite, "Hz"), "CUTOFF en haut : « %s » « %s »", val, unite);
    reglage_texte(R_STACK_VOICES, 5, val, unite);
    VERIFIER(!strcmp(val, "5") && !strcmp(unite, "voices"), "VOICES en haut : « %s » « %s »", val, unite);
    reglage_texte(R_EXPORT_LOOP, 2, val, unite);
    VERIFIER(!strcmp(val, "4.0") && !strcmp(unite, "s"), "LOOP en haut : « %s » « %s »", val, unite);
    reglage_texte(R_PLAY_KEY, 9, val, unite);
    VERIFIER(!strcmp(val, "A minor") && !unite[0], "KEY en haut : « %s » « %s »", val, unite);
    VERIFIER(!strcmp(reglage_titre(P_AA), "AMP ATTACK") && !strcmp(reglage_titre(P_COUPURE), "CUTOFF"), "les titres");
    // Les lois, pour le moteur.
    VERIFIER(loi_decay_ms(0) == 300 && loi_decay_ms(100) == 12000 && loi_milieu_hz(0) == 100 && loi_milieu_hz(100) == 8000
             && loi_chorus_chz(0) == 5 && loi_chorus_chz(100) == 500, "les bouts des lois");
    for (int v = 1; v <= 100; v++)
        VERIFIER(loi_decay_ms(v) > loi_decay_ms(v - 1) && loi_milieu_hz(v) > loi_milieu_hz(v - 1)
                 && loi_chorus_chz(v) >= loi_chorus_chz(v - 1), "les lois montent (%d)", v);
    VERIFIER(loi_tours(5) == 8 && loi_zones(3) == 4 && loi_tete_ms(1) == 1000 && loi_boucle_ms(2) == 4000
             && loi_micro_s(2) == 8, "les choix à nombres");
}

static void essai_son(void)
{
    banc_titre("un son : INIT, un son d'usine, les bornes, ce qui est sans objet");
    son_t s;
    son_init(&s);
    VERIFIER(s.source == SOURCE_OSC && son_forme(&s) == FORME_PATCH && son_poids(&s) == POIDS_PATCH, "INIT est un patch");
    for (int id = 0; id < NB_REGLAGES; id++)
        VERIFIER(son_lire(&s, id) == REGLAGES[id].depart, "INIT : %s à %d", REGLAGES[id].nom, son_lire(&s, id));
    VERIFIER(son_lire(&s, P_COUPURE) == 127 && son_lire(&s, P_FORME1) == 0 && son_lire(&s, P_MIX) == 0,
             "INIT : une scie, le filtre ouvert");
    son_usine(&s, prereglage_nomme("Pad chaud"));
    VERIFIER(!strcmp(s.nom, "Pad chaud") && son_lire(&s, P_COUPURE) == 60 && son_lire(&s, P_DESACCORD) == 58,
             "Pad chaud : %s, coupure %d", s.nom, son_lire(&s, P_COUPURE));
    VERIFIER(!memcmp(&s.patch, &PREREGLAGES[prereglage_nomme("Pad chaud")].patch, sizeof(patch_t)), "son patch");

    // Les bornes.
    son_ecrire(&s, P_COUPURE, 999);
    VERIFIER(son_lire(&s, P_COUPURE) == 127, "au-delà du haut : %d", son_lire(&s, P_COUPURE));
    son_ecrire(&s, P_COUPURE, -5);
    VERIFIER(son_lire(&s, P_COUPURE) == 0, "sous le bas : %d", son_lire(&s, P_COUPURE));
    son_ecrire(&s, R_TONE_MID, -40);
    VERIFIER(son_lire(&s, R_TONE_MID) == -12, "un réglage du Lab sous son bas : %d", son_lire(&s, R_TONE_MID));
    son_ecrire(&s, NB_REGLAGES, 3);
    son_ecrire(&s, -1, 3);
    VERIFIER(son_lire(&s, NB_REGLAGES) == 0 && son_lire(&s, -1) == 0, "hors de la table");
    // L'étendue du sample : le bas reste sous le haut.
    son_ecrire(&s, R_EXPORT_HIGH, 60);
    son_ecrire(&s, R_EXPORT_LOW, 72);
    VERIFIER(son_lire(&s, R_EXPORT_LOW) == 60, "LOW au-dessus de HIGH : %d", son_lire(&s, R_EXPORT_LOW));
    son_ecrire(&s, R_EXPORT_HIGH, 40);
    VERIFIER(son_lire(&s, R_EXPORT_HIGH) == 60, "HIGH sous LOW : %d", son_lire(&s, R_EXPORT_HIGH));
    // Le découpage tient dans la prise : 2,1 s.
    s.source = SOURCE_PRISE;
    s.prise_trames = FREQ_16K * 21 / 10;
    son_ecrire(&s, R_REC_END, 800);
    VERIFIER(son_lire(&s, R_REC_END) == 209 || son_lire(&s, R_REC_END) == 210, "END au bout de la prise : %d",
             son_lire(&s, R_REC_END));
    son_ecrire(&s, R_REC_END, 186);
    son_ecrire(&s, R_REC_START, 500);
    VERIFIER(son_lire(&s, R_REC_START) == 185, "START avant END : %d", son_lire(&s, R_REC_START));
    son_ecrire(&s, R_REC_START, 12);
    son_ecrire(&s, R_REC_LOOP_AT, 0);
    VERIFIER(son_lire(&s, R_REC_LOOP_AT) == 12, "LOOP AT après START : %d", son_lire(&s, R_REC_LOOP_AT));
    VERIFIER(son_forme(&s) == FORME_SAMPLE && son_poids(&s) == (uint32_t)(174 * FREQ_16K / 100) * 2,
             "une prise brute : un sample de %u octets", (unsigned)son_poids(&s));
    char poids[12];
    son_texte_poids(son_poids(&s), poids);
    VERIFIER(!strcmp(poids, "56 K"), "son poids : « %s »", poids);

    // Sans objet.
    VERIFIER(son_sans_objet(&s, P_MIX) && son_sans_objet(&s, P_FM), "sur une prise : MIX et FM sans objet");
    son_usine(&s, prereglage_nomme("Pad chaud"));
    VERIFIER(!son_sans_objet(&s, P_MIX) && son_sans_objet(&s, P_LARGEUR) && son_sans_objet(&s, P_LFO_LARGEUR)
             && son_sans_objet(&s, P_FM), "deux scies en Mix : ni largeur, ni FM");
    son_ecrire(&s, P_FORME2, 1);
    son_ecrire(&s, P_MODE, MODE_FM);
    VERIFIER(!son_sans_objet(&s, P_LARGEUR) && !son_sans_objet(&s, P_FM), "un carré, le mode FM : les deux ont un objet");
    son_ecrire(&s, P_UNISSON, 0);
    VERIFIER(son_sans_objet(&s, P_ECART) && son_sans_objet(&s, P_STEREO), "sans unisson : ni écart, ni largeur");

    banc_titre("la forme et le poids : un patch, puis un sample dès qu'un module de PUSH est allumé");
    son_usine(&s, 0);
    VERIFIER(son_forme(&s) == FORME_PATCH && son_nb_pousses(&s) == 0, "un son d'usine est un patch");
    son_ecrire(&s, R_STACK_ON, 1);
    VERIFIER(son_forme(&s) == FORME_SAMPLE && son_pousse(&s, 0) && !son_pousse(&s, 3) && son_nb_pousses(&s) == 1,
             "STACK allumé : un sample");
    // Quatre zones, 1 s de tête, 4 s de boucle, mono à 16 k : les 654 K des planches.
    VERIFIER(son_poids(&s) == 4u * 5u * FREQ_16K * 2u, "le poids : %u", (unsigned)son_poids(&s));
    son_texte_poids(son_poids(&s), poids);
    VERIFIER(!strcmp(poids, "654 K"), "« %s »", poids);
    son_ecrire(&s, R_EXPORT_STEREO, 1);
    son_texte_poids(son_poids(&s), poids);
    VERIFIER(!strcmp(poids, "1 309 K"), "en stéréo : « %s »", poids);
    son_texte_poids(POIDS_PATCH, poids);
    VERIFIER(!strcmp(poids, "92"), "un patch : « %s »", poids);
    son_ecrire(&s, R_STACK_ON, 0);
    VERIFIER(son_forme(&s) == FORME_PATCH, "éteint : de nouveau un patch");
}

static void essai_gestes(void)
{
    banc_titre("le chemin d'écriture : son_regler, les gestes, l'historique prévenu");
    labo_init();
    son_demarrer();
    VERIFIER(!strcmp(son()->nom, "Pad chaud") && !son_modifie() && historique_changements() == 0, "au démarrage : %s",
             son()->nom);
    VERIFIER(son_valeur(P_COUPURE) == 60, "sa coupure : %d", son_valeur(P_COUPURE));
    // Le moteur a reçu le patch.
    VERIFIER(!memcmp(synthe_lire_patch(PISTE_LABO), &son()->patch, sizeof(patch_t)), "le synthé joue le son en cours");

    // Hors d'un geste : un réglage, une ligne.
    VERIFIER(son_regler(P_COUPURE, 70) && son_valeur(P_COUPURE) == 70, "régler");
    VERIFIER(son_modifie() && historique_changements() == 1, "un changement : %d", historique_changements());
    VERIFIER(synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 70, "le synthé l'a reçu : %d",
             synthe_lire_patch(PISTE_LABO)->p[P_COUPURE]);
    VERIFIER(!son_regler(P_COUPURE, 70) && historique_changements() == 1, "la même valeur : rien");
    VERIFIER(son_regler(P_COUPURE, 500) && son_valeur(P_COUPURE) == 127, "borné : %d", son_valeur(P_COUPURE));
    VERIFIER(!son_regler(P_COUPURE, 500) && !son_regler(NB_REGLAGES, 1), "déjà au bout, hors de la table : rien");

    // Un geste : tout ce qui change entre son début et sa fin, une seule ligne.
    int avant = historique_changements();
    son_geste_debut();
    VERIFIER(son_geste_en_cours(), "le geste est ouvert");
    son_regler(P_COUPURE, 100);
    son_regler(P_COUPURE, 90);
    son_regler(P_RESO, 44);
    VERIFIER(son_avant(P_COUPURE) == 127 && son_avant(P_RESO) == 20 && son_avant(P_VOLUME) == son_valeur(P_VOLUME),
             "la valeur d'avant le geste : %d, %d", son_avant(P_COUPURE), son_avant(P_RESO));
    VERIFIER(historique_changements() == avant, "rien dans l'historique avant la fin");
    son_geste_fin();
    VERIFIER(!son_geste_en_cours() && historique_changements() == avant + 1, "une ligne pour le geste : %d",
             historique_changements() - avant);
    // Revenu à la valeur d'avant : pas de ligne.
    son_geste_debut();
    son_regler(P_RESO, 60);
    son_regler(P_RESO, 44);
    son_geste_fin();
    VERIFIER(historique_changements() == avant + 1, "un aller et retour ne laisse pas de ligne");
    son_geste_fin();
    VERIFIER(historique_changements() == avant + 1, "finir deux fois : rien");

    // Charger un autre son : l'histoire repart.
    son_t s;
    son_usine(&s, prereglage_nomme("Cordes"));
    son_charger(&s, "Cordes loaded");
    VERIFIER(!strcmp(son()->nom, "Cordes") && !son_modifie() && historique_changements() == 0, "Cordes chargé");
    VERIFIER(!memcmp(historique_son_depart(), son(), sizeof(son_t)), "le son de départ est gardé");
    son_regler(P_COUPURE, 10);
    VERIFIER(historique_son_depart()->patch.p[P_COUPURE] == 75, "le départ ne bouge pas : %d",
             historique_son_depart()->patch.p[P_COUPURE]);
    // X tenu : le moteur joue le départ, puis de nouveau le son en cours.
    historique_ecouter_depart(true);
    VERIFIER(synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 75 && son_valeur(P_COUPURE) == 10, "X tenu : le départ s'entend");
    historique_ecouter_depart(false);
    VERIFIER(synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 10, "X lâché : le son en cours");
    // Remettre un son : le moteur le reçoit, ni l'histoire ni le départ ne changent.
    son_t d = *historique_son_depart();
    int n = historique_changements();
    son_remettre(&d);
    VERIFIER(son_valeur(P_COUPURE) == 75 && historique_changements() == n && synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 75,
             "remis");
    son_nommer("Aurora");
    VERIFIER(!strcmp(son()->nom, "Aurora"), "renommé : %s", son()->nom);
    son_nommer("Un nom beaucoup trop long pour tenir dans un projet");
    VERIFIER(strlen(son()->nom) == NOM_MAX - 1, "un nom coupé à NOM_MAX : %zu", strlen(son()->nom));
    son_marquer(false);
    VERIFIER(!son_modifie(), "enregistré : plus « EDITED »");
}

static void essai_recette(void)
{
    banc_titre("la recette : aller et retour, octets abîmés, version à venir");
    son_t s, lu;
    son_usine(&s, 3);
    s.source = SOURCE_PRISE;
    s.prise_trames = 3 * FREQ_16K;
    son_ecrire(&s, R_REC_END, 250);
    son_ecrire(&s, R_REC_START, 20);
    son_ecrire(&s, R_REC_LOOP_AT, 90);
    son_ecrire(&s, R_STACK_ON, 1);
    son_ecrire(&s, R_STACK_VOICES, 5);
    son_ecrire(&s, R_TONE_MID, -3);
    son_ecrire(&s, R_PLAY_TEMPO, 123);
    son_ecrire(&s, R_EXPORT_ZONES, 5);
    uint8_t buf[RECETTE_MAX + 16];
    int n = son_recette_ecrire(&s, buf, sizeof(buf));
    VERIFIER(n > 0 && n <= RECETTE_MAX, "écrite : %d octets", n);
    VERIFIER(son_recette_ecrire(&s, buf, n - 1) == 0, "trop peu de place : rien");
    // Le patch et le nom n'y sont pas : on repart du même son, la recette retirée.
    lu = s;
    lu.source = SOURCE_OSC;
    lu.prise_trames = 0;
    for (int id = NB_PARAMS; id < NB_REGLAGES; id++)
        lu.lab[id - NB_PARAMS] = REGLAGES[id].depart;
    VERIFIER(son_recette_lire(&lu, buf, n), "relue");
    // Le micro n'est pas dans la recette : un réglage de la machine.
    for (int id = R_MICRO_LENGTH; id < NB_REGLAGES; id++)
        lu.lab[id - NB_PARAMS] = s.lab[id - NB_PARAMS];
    VERIFIER(!memcmp(&lu, &s, sizeof(s)), "le même son");
    // Une recette plus courte (un Lab d'avant) : ce qui manque reste au départ.
    son_t court = s;
    VERIFIER(son_recette_lire(&court, buf, 8 + 2 * 8) && son_lire(&court, R_REC_END) == 250
             && son_lire(&court, R_STACK_ON) == 0 && son_lire(&court, R_PLAY_TEMPO) == REGLAGES[R_PLAY_TEMPO].depart,
             "une recette courte");
    // Refusées, sans toucher au son.
    son_t temoin = s;
    uint8_t b[RECETTE_MAX + 16];
    memcpy(b, buf, sizeof(b));
    b[0] = 'X';
    VERIFIER(!son_recette_lire(&s, b, n) && !memcmp(&s, &temoin, sizeof(s)), "une autre marque");
    memcpy(b, buf, sizeof(b));
    b[2] = 99;
    VERIFIER(!son_recette_lire(&s, b, n) && !memcmp(&s, &temoin, sizeof(s)), "une version à venir");
    memcpy(b, buf, sizeof(b));
    b[3] = 7;
    VERIFIER(!son_recette_lire(&s, b, n), "une source inconnue");
    VERIFIER(!son_recette_lire(&s, buf, 5) && !son_recette_lire(&s, buf, n - 1), "coupée");
    memcpy(b, buf, sizeof(b));
    b[7] = 0x7F;
    VERIFIER(!son_recette_lire(&s, b, n) && !memcmp(&s, &temoin, sizeof(s)), "une prise de plus de huit secondes");
    // Des octets au hasard : refusés ou lus, jamais un réglage hors de ses bornes.
    uint32_t graine = 20261224;
    int lues = 0;
    for (int k = 0; k < 4000; k++)
    {
        memcpy(b, buf, sizeof(b));
        int abimes = 1 + (int)(hasard_suivant(&graine) % 6);
        for (int i = 0; i < abimes; i++)
            b[hasard_suivant(&graine) % (uint32_t)n] = (uint8_t)hasard_suivant(&graine);
        int longueur = k % 5 == 0 ? (int)(hasard_suivant(&graine) % (uint32_t)(n + 1)) : n;
        son_t r = temoin;
        if (!son_recette_lire(&r, b, longueur))
        {
            VERIFIER(!memcmp(&r, &temoin, sizeof(r)), "refusée, le son a pourtant changé (essai %d)", k);
            continue;
        }
        lues++;
        bool ok = r.source < NB_SOURCES && r.prise_trames <= 8u * FREQ_16K;
        for (int id = 0; id < NB_REGLAGES && ok; id++)
            ok = son_lire(&r, id) >= son_min(&r, id) && son_lire(&r, id) <= son_max(&r, id);
        VERIFIER(ok, "une recette abîmée lue avec un réglage hors de ses bornes (essai %d)", k);
    }
    VERIFIER(lues > 100, "des recettes abîmées se lisent quand même (%d)", lues);
}

static int crete(const int16_t *bloc, int trames)
{
    int c = 0;
    for (int i = 0; i < trames * 2; i++)
    {
        int v = bloc[i] < 0 ? -bloc[i] : bloc[i];
        c = v > c ? v : c;
    }
    return c;
}

static void essai_moteur(void)
{
    banc_titre("le moteur : un bloc, une note, le silence, l'écoute, le flux");
    labo_init();
    son_demarrer();
    int16_t bloc[BLOC * 2];
    labo_bloc(bloc);
    VERIFIER(crete(bloc, BLOC) == 0 && labo_voix() == 0, "au repos : le silence");
    labo_note_on(57, 100);
    int c = 0;
    for (int i = 0; i < 400; i++)
    {
        labo_bloc(bloc);
        c = crete(bloc, BLOC) > c ? crete(bloc, BLOC) : c;
    }
    VERIFIER(c > 1000 && labo_voix() >= 1, "une note s'entend : crête %d, %d voix", c, labo_voix());
    int niveau = labo_niveau();
    VERIFIER(niveau == c && labo_niveau() < niveau, "le niveau : la crête depuis la dernière lecture (%d, %d)", niveau, c);
    // L'anneau de l'écoute : les dernières trames sorties, la fin là où on écrira.
    int fin = -1;
    const int16_t *e = labo_ecoute(&fin);
    int dernier = (fin + ECOUTE_TRAMES - BLOC) % ECOUTE_TRAMES;
    VERIFIER(fin >= 0 && fin < ECOUTE_TRAMES && fin % BLOC == 0 && !memcmp(e + dernier * 2, bloc, sizeof(bloc)),
             "l'écoute garde le dernier bloc (fin %d)", fin);
    // Muet : le silence tout de suite, les voix coupées ; le son revient à la note suivante.
    labo_muet(true);
    labo_bloc(bloc);
    VERIFIER(labo_est_muet() && crete(bloc, BLOC) == 0, "muet");
    labo_muet(false);
    labo_note_on(60, 100);
    c = 0;
    for (int i = 0; i < 400; i++)
    {
        labo_bloc(bloc);
        c = crete(bloc, BLOC) > c ? crete(bloc, BLOC) : c;
    }
    VERIFIER(c > 1000, "le son revient : crête %d", c);
    labo_silence();
    labo_bloc(bloc);
    VERIFIER(labo_voix() == 0, "le silence coupe les voix");

    // Le flux : n'importe quelles longueurs, les mêmes trames que bloc par bloc.
    labo_init();
    son_demarrer();
    labo_note_on(57, 100);
    static int16_t a[2 * BLOC * 40], b[2 * BLOC * 40];
    for (int i = 0; i < 40; i++)
        labo_bloc(a + i * BLOC * 2);
    labo_init();
    son_demarrer();
    labo_note_on(57, 100);
    uint32_t avant = labo_trames_sorties();
    int fait = 0;
    static const int LONGUEURS[] = { 1, 31, 33, 546, 7, 100, 200, 362 };
    for (size_t i = 0; i < sizeof(LONGUEURS) / sizeof(LONGUEURS[0]); i++)
    {
        labo_rendre(b + fait * 2, LONGUEURS[i]);
        fait += LONGUEURS[i];
    }
    VERIFIER(fait == BLOC * 40 && labo_trames_sorties() - avant == (uint32_t)fait, "%d trames rendues", fait);
    VERIFIER(!memcmp(a, b, sizeof(a)), "le flux rend les mêmes trames que les blocs");

    banc_titre("la phrase posée par le socle : START tient une note, Y l'accord d'essai");
    labo_init();
    son_demarrer();
    phrase_lancer();
    for (int i = 0; i < 50; i++)
        labo_bloc(bloc);
    VERIFIER(phrase_joue() && labo_voix() >= 1, "START : %d voix", labo_voix());
    phrase_essai(true);
    for (int i = 0; i < 50; i++)
        labo_bloc(bloc);
    VERIFIER(phrase_essai_tenu() && labo_voix() >= 3, "Y tenu : %d voix", labo_voix());
    phrase_essai(false);
    phrase_arreter();
    VERIFIER(!phrase_joue() && !phrase_essai_tenu(), "arrêtée");
}

// Calculer tant de blocs ; rend le plus de voix qui aient sonné à la fois.
static int voix_au_plus(int blocs)
{
    int16_t bloc[BLOC * 2];
    int n = 0;
    for (int i = 0; i < blocs; i++)
    {
        labo_bloc(bloc);
        n = labo_voix() > n ? labo_voix() : n;
    }
    return n;
}

static void essai_voix(void)
{
    banc_titre("les voix du direct : une limite d'après ce qui est allumé, posée avant la note");
    labo_init();
    son_demarrer();
    son_t s;
    son_init(&s);
    VERIFIER(labo_voix_direct(&s) == 15, "rien d'allumé : %d", labo_voix_direct(&s));
    son_ecrire(&s, R_STACK_ON, 1);
    VERIFIER(labo_voix_direct(&s) == 15, "la pile seule : ses voix se comptent elles-mêmes (%d)", labo_voix_direct(&s));
    for (int k = 1; k < NB_MODULES_PUSH; k++)
    {
        int avant = labo_voix_direct(&s);
        son_ecrire(&s, reglage_inter(k), 1);
        // (GRAIN n'ôte rien tant que son calcul n'est pas mesuré sur la DS.)
        VERIFIER(labo_voix_direct(&s) < avant || k == MODULE_GRAIN - MODULE_STACK, "le module %d n'ôte rien : %d", k,
                 labo_voix_direct(&s));
    }
    VERIFIER(labo_voix_direct(&s) == 9, "tout allumé : %d", labo_voix_direct(&s));

    // STACK à 7 voix, trois notes, 21 demandées : jamais plus que la limite, dès
    // le premier bloc ; allumer un effet sous ces notes la baisse aussitôt.
    son_regler(R_STACK_ON, 1);
    son_regler(R_STACK_VOICES, 7);
    static const int NOTES[] = { 57, 60, 64 };
    for (int k = 0; k < 3; k++)
        labo_note_on(NOTES[k], 100);
    int n = voix_au_plus(20);
    VERIFIER(n == 15, "trois notes de 7 voix : %d", n);
    int attendues = 15;
    for (int k = 1; k < NB_MODULES_PUSH; k++)
    {
        son_regler(reglage_inter(k), 1);
        voix_au_plus(1);
        attendues = labo_voix_direct(son());
        VERIFIER(synthe_voix_permises() == attendues && voix_au_plus(20) <= attendues, "le module %d sous des notes : %d voix permises",
                 k, synthe_voix_permises());
    }
    VERIFIER(attendues == 9, "tout allumé : %d", attendues);
    // Un repos ne la fait pas monter ; un décrochage la baisse, puis elle revient à la limite, pas au-delà.
    for (int k = 0; k < 40; k++)
        labo_garde_fou(90, 0, 5, false);
    VERIFIER(synthe_voix_permises() == 9, "au repos : %d", synthe_voix_permises());
    for (int k = 0; k < 10; k++)
        labo_garde_fou(1, 40, 59, false);
    VERIFIER(synthe_voix_permises() == 9, "un écran qui se redessine ôte des voix : %d", synthe_voix_permises());
    labo_garde_fou(5, 0, 80, true);
    int basses = synthe_voix_permises();
    VERIFIER(basses < 9, "un décrochage : %d", basses);
    son_regler(R_SPACE_ON, 0);
    VERIFIER(synthe_voix_permises() == basses, "SPACE éteint : le garde-fou garde la main (%d)", synthe_voix_permises());
    for (int k = 0; k < 40; k++)
        labo_garde_fou(90, 0, 5, false);
    VERIFIER(synthe_voix_permises() == 12, "puis il les rend : %d", synthe_voix_permises());
    // Éteindre rend les voix aussitôt ; un autre son arrive avec les siennes ; X tenu aussi.
    son_regler(R_CHORUS_ON, 0);
    VERIFIER(synthe_voix_permises() == 13, "CHORUS éteint : %d", synthe_voix_permises());
    historique_ecouter_depart(true);
    VERIFIER(synthe_voix_permises() == 15, "X tenu, le son de départ : %d", synthe_voix_permises());
    historique_ecouter_depart(false);
    VERIFIER(synthe_voix_permises() == 13, "X lâché : %d", synthe_voix_permises());
    son_usine(&s, 0);
    son_charger(&s, "chargé");
    VERIFIER(synthe_voix_permises() == 15, "un son d'usine : %d", synthe_voix_permises());
    labo_silence();
}

static void essai_machine(void)
{
    banc_titre("la machine : le micro et PLAY ne sont pas au son");
    labo_init();
    son_demarrer();
    son_regler(R_MICRO_LENGTH, 2);
    son_regler(R_MICRO_START, MICRO_SOUND);
    son_regler(R_MICRO_GAIN, 3);
    VERIFIER(!son_modifie() && historique_nb_lignes() == 2, "LENGTH, START, GAIN : ni EDITED, ni une ligne");
    son_regler(R_PLAY_TEMPO, 120);
    son_regler(R_PLAY_PHRASE, PHRASE_BASS);
    VERIFIER(!son_modifie(), "PLAY ne marque pas le son");
    son_t s;
    son_usine(&s, 1);
    son_garder_play(&s);
    son_charger(&s, "chargé");
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 2 && son_valeur(R_MICRO_START) == MICRO_SOUND && son_valeur(R_MICRO_GAIN) == 3,
             "un autre son : le micro comme il était");
    VERIFIER(son_valeur(R_PLAY_TEMPO) == 120 && son_valeur(R_PLAY_PHRASE) == PHRASE_BASS && !son_modifie(), "et la phrase aussi");
    // Un son qui a sa phrase (sa recette) l'apporte ; jamais le micro.
    son_ecrire(&s, R_PLAY_TEMPO, 77);
    son_ecrire(&s, R_MICRO_GAIN, 0);
    son_charger(&s, "chargé");
    VERIFIER(son_valeur(R_PLAY_TEMPO) == 77 && son_valeur(R_MICRO_GAIN) == 3, "sa phrase, pas son micro : %d, %d",
             son_valeur(R_PLAY_TEMPO), son_valeur(R_MICRO_GAIN));
    son_demarrer();
    VERIFIER(son_valeur(R_PLAY_TEMPO) == 90 && son_valeur(R_MICRO_GAIN) == 1 && son_valeur(R_MICRO_LENGTH) == 1, "au démarrage, tout au départ");
}

static void essai_rendu(void)
{
    banc_titre("le rendu, vu des pages : les zones, l'état, annuler (le son est à rendu.c)");
    labo_init();
    son_demarrer();
    son_t s = *son();
    VERIFIER(!rendu_commencer(&s), "un patch ne se rend pas");
    son_ecrire(&s, R_SPACE_ON, 1);
    // Les notes des planches : C1 à B4 en quatre zones, G1, G2, G3, G4.
    static const int NOTES[4] = { 43, 55, 67, 79 }, DERNIERES[4] = { 47, 59, 71, 83 };
    for (int z = 0; z < 4; z++)
        VERIFIER(rendu_note_zone(&s, z) == NOTES[z] && rendu_derniere_zone(&s, z) == DERNIERES[z], "la zone %d : %d, jusqu'à %d",
                 z, rendu_note_zone(&s, z), rendu_derniere_zone(&s, z));
    // Toute étendue, tout nombre de zones : chaque note est dans sa zone, les zones se suivent.
    for (int bas = 24; bas <= 84; bas += 5)
    {
        for (int haut = bas; haut <= 84; haut += 7)
        {
            for (int k = 0; k <= 5; k++)
            {
                son_t e = s;
                son_ecrire(&e, R_EXPORT_HIGH, 84);
                son_ecrire(&e, R_EXPORT_LOW, bas);
                son_ecrire(&e, R_EXPORT_HIGH, haut);
                son_ecrire(&e, R_EXPORT_ZONES, k);
                int n = loi_zones(k), avant = bas - 1;
                bool ok = rendu_derniere_zone(&e, n - 1) == haut;
                for (int z = 0; z < n && ok; z++)
                {
                    int note = rendu_note_zone(&e, z), fin = rendu_derniere_zone(&e, z);
                    ok = note >= bas && note <= haut && fin >= avant && fin <= haut && note <= (fin > avant ? fin : haut);
                    avant = fin;
                }
                VERIFIER(ok, "de %d à %d en %d zones", bas, haut, n);
            }
        }
    }
    VERIFIER(rendu()->etat == RENDU_REPOS, "au repos");
    VERIFIER(rendu_commencer(&s) && rendu()->etat == RENDU_EN_COURS && labo_est_muet(), "commencé : le Lab se tait");
    VERIFIER(!rendu_commencer(&s), "pas deux à la fois");
    VERIFIER(rendu()->nb_zones == 4 && rendu()->zone == 0 && rendu()->note == 43 && rendu()->reste_s > 0, "la première zone");
    int images = 0, mille = 0;
    bool monte = true;
    while (rendu()->etat == RENDU_EN_COURS && images < 1000)
    {
        rendu_avancer();
        images++;
        monte = monte && rendu()->pour_mille >= mille && rendu()->note == rendu_note_zone(&s, rendu()->zone)
                && (rendu()->etat != RENDU_EN_COURS || rendu()->reste_s > 0);
        mille = rendu()->pour_mille;
    }
    VERIFIER(images > 4 && images < 1000 && monte, "sans reculer (%d images)", images);
    VERIFIER(rendu()->etat == RENDU_FINI && rendu()->pour_mille == 1000 && rendu()->octets == son_poids(&s)
             && !labo_est_muet(), "fini : %u octets, le Lab rejoue", (unsigned)rendu()->octets);
#ifdef SAMPLE_ZONES_MAX
    const sample_t *sample = rendu_sample();
    VERIFIER(sample && sample_valide(sample) && sample->nb_zones == 4 && sample->zones[1].racine == 55
             && sample->zones[3].derniere == 83, "le sample rendu est lisible");
#endif
    rendu_oublier();
    VERIFIER(rendu()->etat == RENDU_REPOS, "oublié");
    // Annuler à tout moment laisse tout propre.
    for (int quand = 0; quand < images; quand += images / 6)
    {
        rendu_commencer(&s);
        for (int i = 0; i < quand; i++)
            rendu_avancer();
        rendu_annuler();
        VERIFIER(rendu()->etat == RENDU_ANNULE && !labo_est_muet(), "annulé à l'image %d", quand);
        rendu_avancer();
        VERIFIER(rendu()->etat == RENDU_ANNULE, "plus rien n'avance");
    }
    // Trop lourd : refusé.
    son_ecrire(&s, R_EXPORT_STEREO, 1);
    VERIFIER(son_poids(&s) > SAMPLES_MAX && !rendu_commencer(&s) && !labo_est_muet(), "trop lourd : %u octets, refusé",
             (unsigned)son_poids(&s));
}

int main(void)
{
    // Avant tout, comme la ROM : les textes des réglages du synthé lisent les
    // tables que synthe_init calcule.
    labo_init();
    essai_table();
    essai_textes();
    essai_son();
    essai_gestes();
    essai_recette();
    essai_moteur();
    essai_voix();
    essai_machine();
    essai_rendu();
    return banc_bilan("modele");
}
