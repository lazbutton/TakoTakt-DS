// TakoTakt DS : l'onglet Grain de la page Son (fiche E10 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, case_reglage par panneau_reglages,
// rack et rack_x, bouton, bouton_p, bascule, entete, zone, sous, tx…, message,
// appuyer, changer_page, ouvrir_clavier, est_miroir, sample_vu, donner_son…).
// ui.c n'appelle d'ici que les fonctions ci-dessous, déclarées dans son bloc
// « Les lots du sampler » : leurs signatures ne changent pas, et aucune ne
// manque (une fonction sans objet reste vide). Tout le reste est à toi :
// tes états (un « static struct » ici, pas dans U), tes fonctions.
//
// Ce qui t'est réservé (ui_ids.h) :
//   champs   F_GRAIN + G_… (les GRAIN_OCTETS octets du bloc d'un nuage, nommés par grain.h : F_GRAIN + G_TAILLE…),
//            puis F_GRAIN_PLUS à F_GRAIN_PLUS + 15 (la lecture, le sens, le second sample, le nuage tout fait…)
//   boutons  B_GRAIN à B_GRAIN + 15
//   décors   DECOR_LOT(LOT_GRAIN, 0 à 49)
//   la vue   VUE_GRAIN (48) octets
//   l'onglet W_GROUPE, GROUPE_GRAIN (U.groupe le vaut quand il est choisi ; il est déjà dans la vue)
//
// Ce que tout fragment fournit (grain_…) :
//   grain_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   grain_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   grain_lire(id)         sa valeur.
//   grain_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   grain_nom(id)          son nom, au-dessus de la valeur.
//   grain_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   grain_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   grain_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   grain_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   grain_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   grain_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   grain_vue_ecrire(v), grain_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_GRAIN, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_grain de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_grain.h.
//
// Ta place : la page Son d'une piste du synthé qui nomme un sample.
//   grain_onglet()         cette piste a-t-elle l'onglet Grain ? (ui.c a déjà vérifié qu'elle est du synthé et
//                          nomme un sample ; à toi : une machine forte, et chez un miroir ce que dit le chef, par
//                          ta zone de la vue.) Vrai : sept onglets de 35 de large au lieu de six, Grain le
//                          deuxième, après Sample. Faux : U.groupe quitte GROUPE_GRAIN de lui-même.
//   grain_ouvrir(deja)     l'onglet Grain touché (ou A) ; deja : il était déjà choisi (de quoi tourner tes pages
//                          de huit cases).
//   grain_dessiner()       l'onglet choisi : tout ce qui est sous les onglets, de y = 80 à 158, x de 4 à 252.
//                          Comme les autres groupes : panneau_reglages(4, 80, 248, 38, ids, 4, 0, NULL) et
//                          panneau_reglages(4, 120, 248, 38, ids + 4, 4, 0, NULL).
//   grain_haut(p, c, eclaire)   l'écran du haut, à la place du panneau SAMPLE (haut_son_sample : x 4, y 37,
//                          122 × 68, par panneau_haut) : l'onde (sample_vu()->onde), la fenêtre, la tête de
//                          lecture. p : le patch ; c : la couleur de la piste ; eclaire : l'onglet Grain est
//                          choisi. Rend faux pour laisser le panneau SAMPLE. (Chaque image de l'écran du haut
//                          est comparée à un dessin complet : la tête de lecture entre dans la signature.)
//   grain_donne(piste)     la piste vient de recevoir un son (donner_son, jamais chez un miroir) : un sample de
//                          la carte (a_sample(piste) ; samples_grain(piste) rend alors le nuage de son fichier,
//                          son morceau « GRAI », ou NULL), ou un préréglage (son sample est parti). À toi de
//                          mettre d'accord avec lui, dans le projet, le nuage, le sens et le second sample de
//                          la piste : un son du Lab réglé en nuage joue alors en nuage sans rien régler.
// Les choix d'une piste qui ne sont pas dans le bloc (la lecture d'un trait, par grains ou en table d'ondes : c'est
// G_LECTURE ; le sens : envers[] du projet ; le second sample) sont des champs de plus (F_GRAIN_PLUS + …), dans
// tes pages : l'onglet Sample est plein, et ses cases sont choisies dans page_son, que tu ne touches pas.

// Ce que c'est devenu (E10).
//
// L'onglet a quatre pages, que l'onglet touché de nouveau (ou A) tourne ; quatre
// traits sous lui disent laquelle :
//   0  la lecture (d'un trait, par grains, en table d'ondes), le nuage par note
//      ou un seul, le second sample et sa part ; dessous, les nuages tout faits.
//      D'un trait : la lecture et le sens ; en table : le cycle et ce qui le
//      pousse. L'onglet n'a alors que cette page ;
//   1  ce qui se joue le plus : taille, densité, place, vitesse, gel, et trois
//      des hasards (dispersion : la place ; désaccord : la hauteur ; largeur :
//      le pano) ;
//   2  le dernier (nuances : le niveau), la forme, la fenêtre, l'intervalle, les
//      grains à rebours, l'épaisseur ;
//   3  le tempo, et ce qui pousse la place et la taille.
// Une piste qui revient à la lecture d'un trait garde son bloc, G_LECTURE seul à
// 0 : le nuage revient tel qu'il était. Un bloc tout à zéro commence par
// grain_defaut.
//
// Le second sample se choisit dans sa case, en glissant (ou A tenu + la croix) :
// son nom défile, et la carte n'est lue qu'une fois lâchée. Un autre écran peut
// le donner par grain_donner_second.
// (Le moteur a sa propre grain_lire, que l'interface n'appelle pas ; celle d'ici
// tient son nom d'ui.c.)
#define grain_lire grain_lire_du_moteur
#include "../../../source/coeur/grain.h"
#undef grain_lire

enum { PAGE_G_LECTURE, PAGE_G_JEU, PAGE_G_MATIERE, PAGE_G_TEMPS, NB_PAGES_G };
enum { F_G_SENS = F_GRAIN_PLUS, F_G_SECOND };
#define TETE_L 110              // la tête de lecture, en pixels de l'onde (deux par colonne)

static struct
{
    int page;                   // PAGE_G_…, d'une piste par grains
    int tete;                   // la tête dans l'onde, + 1 ; 0 : aucun nuage ne sonne
    int voulu, voulu_piste;     // le second sample qu'on fait défiler (son rang, 0 : aucun) ; −1 : rien
    bool donnes;                // les seconds samples ont été donnés au synthé…
    uint32_t version;           // … à cette samples_version
    char manque[NB_PISTES][FICHIER_MAX];    // le second sample refusé déjà dit
    uint32_t traits;            // les nuages que cette console joue d'un trait, déjà dits (0 : aucun)
    bool a_dire;
    // Un miroir : ce que dit le chef.
    struct
    {
        bool onglet, table, tempo;
        int rang, cycles;
        char second[NOM_MAX];
    } chef;
} GN;

static uint8_t *bloc_grain(void)
{
    return P->grains[piste_son()];
}

static bool par_grains(void)
{
    return bloc_grain()[G_LECTURE] == LECTURE_GRAINS;
}

static int page_grain(void)
{
    return par_grains() ? GN.page : PAGE_G_LECTURE;
}

// Les cycles du sample de la piste choisie, si son fichier en fait une table
// d'ondes ; 0 sinon.
static int cycles_grain(void)
{
    if (est_miroir())
        return GN.chef.table ? GN.chef.cycles : 0;
    const sample_t *s = samples_lire(piste_son());
    return s && s->cycle ? s->nb_cycles : 0;
}

// Son fichier dit le tempo de sa boucle : G_SUIVRE a de quoi suivre.
static bool tempo_grain(void)
{
    return est_miroir() ? GN.chef.tempo : samples_tempo(piste_son()) != NULL;
}

// Le sample de rang r de la carte (de 1 à sample_vu()->nb) ; NULL : aucun.
static const fiche_lab_t *grain_sample_de_rang(int r)
{
    for (int i = 0; i < nb_sons_carte; i++)
        if (sons_carte[i].entete.forme == FSON_SAMPLE && --r == 0)
            return &sons_carte[i];
    return NULL;
}

// Le rang du second sample de la piste choisie (celui qu'on fait défiler) ; 0 :
// aucun, ou il n'est pas sur la carte.
static int grain_rang_second(void)
{
    if (est_miroir())
        return GN.chef.rang;
    if (GN.voulu >= 0)
        return GN.voulu;
    const char *fichier = P->samples2[piste_son()];
    int r = 0;
    for (int i = 0; fichier[0] && i < nb_sons_carte; i++)
        if (sons_carte[i].entete.forme == FSON_SAMPLE)
        {
            r++;
            if (!strcasecmp(sons_carte[i].fichier, fichier))
                return r;
        }
    return 0;
}

// Son nom ; son fichier s'il n'est pas sur la carte ; "" : aucun.
static const char *grain_nom_second(void)
{
    if (est_miroir())
        return GN.chef.second;
    const fiche_lab_t *s = grain_sample_de_rang(grain_rang_second());
    return s ? s->entete.nom : (GN.voulu >= 0 ? "" : P->samples2[piste_son()]);
}

// Le nuage tout fait dont ce bloc a les réglages, −1 : aucun.
static int nuage_tout_fait(const uint8_t *bloc)
{
    for (int n = 0; n < NB_NUAGES && bloc[G_LECTURE] == LECTURE_GRAINS; n++)
    {
        uint8_t b[GRAIN_OCTETS];
        memcpy(b, bloc, sizeof(b));
        grain_prereglage(n, b);
        if (!memcmp(b, bloc, sizeof(b)))
            return n;
    }
    return -1;
}

// Les champs
static void grain_bornes(int id, int *mn, int *mx, int *grand)
{
    const uint8_t *b = bloc_grain();
    if (id == F_G_SENS)
        *mx = NB_ENVERS - 1;
    else if (id == F_G_SECOND)
        *mx = sample_vu()->nb;
    else if (id < F_GRAIN_PLUS)
        *mx = grain_borne(id - F_GRAIN);
    *grand = *mx > 10 && id < F_GRAIN_PLUS ? 10 : 1;
    // Ce qui n'aurait pas d'effet se lit « — ».
    switch (id - F_GRAIN)
    {
        case G_LECTURE:
            if (!cycles_grain() && b[G_LECTURE] != LECTURE_TABLE)
                *mx = LECTURE_GRAINS;
            break;
        case G_DENSITE: *mx = b[G_TEMPO] ? 0 : *mx; break;
        case G_INT_PART: *mx = b[G_INTERVALLE] ? *mx : 0; break;
        case G_MELANGE: *mx = P->samples2[piste_son()][0] ? *mx : 0; break;
        case G_SUIVRE: *mx = tempo_grain() ? *mx : 0; break;
        default: break;
    }
}

static int grain_origine(int id, int mn)
{
    const int c = id < F_GRAIN_PLUS ? grain_centre(id - F_GRAIN) : -1;
    return c >= 0 ? c : mn;
}

static int grain_lire(int id)
{
    if (id == F_G_SENS)
        return P->envers[piste_son()];
    if (id == F_G_SECOND)
        return grain_rang_second();
    return id < F_GRAIN_PLUS ? bloc_grain()[id - F_GRAIN] : 0;
}

// Le bloc n'a jamais été réglé : tout à zéro (la lecture mise à part).
static bool bloc_vierge(const uint8_t *b)
{
    for (int i = G_LECTURE + 1; i < GRAIN_OCTETS; i++)
        if (b[i])
            return false;
    return true;
}

static void grain_ecrire(int id, int v)
{
    int mn = 0, mx = 0, g = 1;
    grain_bornes(id, &mn, &mx, &g);
    if (mx <= mn)
        return;                 // une case éteinte garde sa valeur
    const int t = piste_son();
    uint8_t *b = bloc_grain();
    if (id == F_G_SENS)
    {
        P->envers[t] = (uint8_t)v;
        synthe_envers(t, v);
        return;
    }
    if (id == F_G_SECOND)
    {
        GN.voulu = v;            // donné une fois lâché (grain_tache)
        GN.voulu_piste = t;
        return;
    }
    if (id >= F_GRAIN_PLUS)
        return;
    if (id == F_GRAIN + G_LECTURE && v != LECTURE_TRAIT && bloc_vierge(b))
        grain_defaut(b);
    b[id - F_GRAIN] = (uint8_t)v;
    synthe_grain(t, b);
}

static const char *grain_nom(int id)
{
    static const char *const NOMS[NB_G] =
    {
        [G_LECTURE] = "Lecture", [G_TAILLE] = "Taille", [G_DENSITE] = "Densité", [G_PLACE] = "Place",
        [G_VITESSE] = "Vitesse", [G_GEL] = "Gel", [G_D_PLACE] = "Dispersion", [G_D_HAUTEUR] = "Désaccord",
        [G_D_PAN] = "Largeur", [G_D_NIVEAU] = "Nuances", [G_FORME] = "Forme", [G_FENETRE_DE] = "Début",
        [G_FENETRE_A] = "Fin", [G_INTERVALLE] = "Intervalle", [G_INT_PART] = "Sa part", [G_ENVERS] = "À rebours",
        [G_TEMPO] = "Tempo", [G_LFO_PLACE] = "LFO place", [G_LFO_TAILLE] = "LFO taille", [G_ENV_PLACE] = "Env. place",
        [G_VEL_PLACE] = "Vél. place", [G_NUAGE] = "Nuage", [G_EPAIS] = "Épaisseur", [G_MELANGE] = "Sa part",
        [G_SUIVRE] = "Boucle",
    };
    if (id == F_G_SENS)
        return "Sens";
    if (id == F_G_SECOND)
        return "2e sample";
    if (id >= F_GRAIN + NB_G)
        return "";
    if (bloc_grain()[G_LECTURE] == LECTURE_TABLE)
    {
        // La table d'ondes : la place est un cycle.
        if (id == F_GRAIN + G_PLACE)
            return "Cycle";
        if (id == F_GRAIN + G_LFO_PLACE)
            return "LFO cycle";
        if (id == F_GRAIN + G_ENV_PLACE)
            return "Env. cycle";
    }
    return NOMS[id - F_GRAIN];
}

// Le cycle d'une table que donne une place, de 1 à n.
static int grain_cycle_de(int place, int n)
{
    return n > 1 ? 1 + (place * (n - 1) + 63) / 127 : 1;
}

static const char *const DIVISIONS_G[NB_TEMPOS] = { "Libre", "1/4", "1/8", "1/8 T", "1/16", "1/16 T", "1/32" };

// « 3,2 /s », « 29 /s »
static void grain_texte_densite(const uint8_t *bloc, char *b)
{
    int c = grain_densite_c(bloc[G_DENSITE]) * grain_couches(bloc[G_EPAIS]);
    if (c < 1000)
        sprintf(b, "%d,%d /s", c / 100, c / 10 % 10);
    else
        sprintf(b, "%d /s", (c + 50) / 100);
}

static void grain_texte_taille(int v, char *b)
{
    int d = grain_taille_dms(v);
    if (d < 100)
        sprintf(b, "%d,%d ms", d / 10, d % 10);
    else
        sprintf(b, "%d ms", (d + 5) / 10);
}

static void grain_texte(int id, int v, char *b)
{
    static const char *const LECTURES[NB_LECTURES] = { "D'un trait", "Grains", "Table" };
    static const char *const SENS[NB_ENVERS] = { "À l'endroit", "À l'envers", "Un sur deux" };
    static const char *const FORMES[NB_FORMES_GRAIN] = { "Cloche", "Triangle", "Percus.", "Inversée" };
    static const char *const INTERVALLES[NB_INTERVALLES] =
    {
        "Aucun", "+1 oct.", "-1 oct.", "Quinte", "Quarte", "2 oct."
    };
    if (id == F_G_SENS)
    {
        strcpy(b, SENS[borner(v, 0, NB_ENVERS - 1)]);
        return;
    }
    if (id == F_G_SECOND)
    {
        const char *nom = grain_nom_second();
        snprintf(b, 24, "%s", nom[0] ? nom : "Aucun");
        return;
    }
    const uint8_t *bloc = bloc_grain();
    switch (id - F_GRAIN)
    {
        case G_LECTURE: strcpy(b, LECTURES[borner(v, 0, NB_LECTURES - 1)]); break;
        case G_TAILLE: grain_texte_taille(v, b); break;
        case G_DENSITE: grain_texte_densite(bloc, b); break;
        case G_VITESSE:
            if (v == 100)
                strcpy(b, "Arrêt");
            else
                sprintf(b, "%+d %%", (v - 100) * 2);
            break;
        case G_GEL: strcpy(b, v ? "Oui" : "Non"); break;
        case G_D_HAUTEUR:
            // En centièmes, puis en demi-tons
            v = grain_hauteur_c(v);
            if (v < 100)
                sprintf(b, "%d c", v);
            else
                sprintf(b, "%d,%d dt", v / 100, v / 10 % 10);
            break;
        case G_PLACE:
            if (bloc[G_LECTURE] == LECTURE_TABLE)
            {
                sprintf(b, "%d", grain_cycle_de(v, cycles_grain()));
                break;
            }
            // fallthrough
        case G_D_PLACE:
        case G_D_PAN:
        case G_D_NIVEAU:
        case G_FENETRE_DE:
        case G_FENETRE_A:
        case G_MELANGE: sprintf(b, "%d %%", (v * 100 + 63) / 127); break;
        case G_FORME: strcpy(b, FORMES[borner(v, 0, NB_FORMES_GRAIN - 1)]); break;
        case G_INTERVALLE: strcpy(b, INTERVALLES[borner(v, 0, NB_INTERVALLES - 1)]); break;
        case G_INT_PART:
        case G_ENVERS: sprintf(b, "%d %%", v); break;
        case G_TEMPO: strcpy(b, DIVISIONS_G[borner(v, 0, NB_TEMPOS - 1)]); break;
        case G_LFO_PLACE:
        case G_LFO_TAILLE:
        case G_ENV_PLACE:
        case G_VEL_PLACE:
            if (v == 64)
                strcpy(b, "0");
            else
                sprintf(b, "%+d", v - 64);
            break;
        case G_NUAGE: strcpy(b, v ? "Un seul" : "Par note"); break;
        case G_EPAIS: sprintf(b, "%d grains", grain_a_la_fois(v)); break;
        case G_SUIVRE: strcpy(b, v ? "Au tempo" : "Libre"); break;
        default: sprintf(b, "%d", v); break;
    }
}

static uint32_t grain_sig(int id)
{
    if (id == F_G_SECOND)
        return sig_texte(1, grain_nom_second());
    if (id == F_GRAIN + G_DENSITE)
        return bloc_grain()[G_EPAIS];
    if (id == F_GRAIN + G_PLACE)
        return sig(bloc_grain()[G_LECTURE], cycles_grain());
    return 0;
}

// Le second sample

// Le sample de rang r de la carte (0 : aucun) devient le second de la piste. Lu
// tout de suite ; refusé, et dit, s'il est trop lourd ou ne se lit pas : la piste
// garde alors celui qu'elle avait. Rend vrai s'il est à elle.
static bool grain_donner_second(int t, int r)
{
    const int q = SAMPLES_SECOND + t;
    char *la = P->samples2[t], avant[FICHIER_MAX], a[16], b[16];
    const fiche_lab_t *s = grain_sample_de_rang(r);
    if (!s)
    {
        memset(la, 0, FICHIER_MAX);     // sa mémoire se rend à l'image suivante (samples_accorder)
        return r == 0;
    }
    if (!strcasecmp(la, s->fichier) && samples_etat(q) == SAMPLE_PRET)
        return true;
    bool charge = false;                // un autre le joue déjà : il ne pèse rien de plus
    for (int i = 0; i < NB_PISTES; i++)
        charge |= (samples_etat(i) == SAMPLE_PRET && !strcasecmp(P->samples[i], s->fichier))
                  || (samples_etat(SAMPLES_SECOND + i) == SAMPLE_PRET && !strcasecmp(P->samples2[i], s->fichier));
    const uint32_t reste = samples_reste(q), ko = s->entete.poids / 1000;
    if (!charge && s->entete.poids > reste)
    {
        message(MSG_ALERTE, "Trop lourd : %s, il en reste %s", texte_ko(ko + (ko == reste / 1000), a),
                texte_ko(reste / 1000, b));
        return false;
    }
    memcpy(avant, la, FICHIER_MAX);
    memset(la, 0, FICHIER_MAX);
    strcpy(la, s->fichier);
    U.sans_sample |= samples_accorder(P);
    const int etat = samples_etat(q);
    if (etat != SAMPLE_PRET)
    {
        memcpy(la, avant, FICHIER_MAX);
        U.sans_sample |= samples_accorder(P);
        message(MSG_ALERTE, etat == SAMPLE_LOURD ? "Pas assez de mémoire pour ce sample" : "Ce sample ne se lit pas");
        return false;
    }
    if (!P->grains[t][G_MELANGE])
    {
        P->grains[t][G_MELANGE] = 64;   // il s'entend aussitôt, un grain sur deux
        synthe_grain(t, P->grains[t]);
    }
    if (!charge)
        message(MSG_OK, "%s chargés, il en reste %s", texte_ko(ko, a),
                texte_ko((SAMPLES_OCTETS_MAX - samples_poids()) / 1000, b));
    return true;
}

// Sa mémoire va se rendre : le synthé n'en lit plus rien.
static void grain_retirer_second(int piste)
{
    synthe_sample2(piste, NULL);
}

// Les seconds samples en mémoire, donnés au synthé dès qu'ils changent.
static void grain_accorder_seconds(void)
{
    if (GN.donnes && GN.version == samples_version())
        return;
    GN.donnes = true;
    GN.version = samples_version();
    for (int t = 0; t < NB_PISTES; t++)
        synthe_sample2(t, samples_second(t));
}

// Ce qui manque se dit une fois, comme les samples des pistes (accorder_samples),
// et jamais par-dessus une alerte qui se lit encore.
static bool grain_peut_dire(void)
{
    return U.accueil <= 0 && !(U.message_images > 0 && U.message_sorte == MSG_ALERTE);
}

static void grain_dire_seconds(void)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        const int etat = samples_etat(SAMPLES_SECOND + t);
        if (etat <= SAMPLE_PRET)
            GN.manque[t][0] = 0;
        else if (strcmp(GN.manque[t], P->samples2[t]) && grain_peut_dire())
        {
            memcpy(GN.manque[t], P->samples2[t], FICHIER_MAX);
            message(MSG_ALERTE, "%s : second sample %s", NOMS_PISTES[t],
                    etat == SAMPLE_ABSENT ? "absent" : etat == SAMPLE_LOURD ? "trop lourd" : "illisible");
        }
    }
}

// Une console sans grains (la DS, la 3DS) joue un nuage d'un trait, et le dit :
// une fois par projet qu'on ouvre ou par son qu'on donne. Chez un miroir, une
// fois, pas à chaque réglage de son chef.
static void grain_dire_traits(void)
{
    uint32_t s = 0;
    for (int t = 0; t < NB_PISTES; t++)
        if (P->grains[t][G_LECTURE] == LECTURE_GRAINS && samples_etat(t) == SAMPLE_PRET)
        {
            s = sig_texte(sig(s, t + 1), P->samples[t]);
            for (int i = 0; i < GRAIN_OCTETS; i++)
                s = sig(s, P->grains[t][i]);
            s |= 1;
        }
    if (!s)
        GN.a_dire = false;
    else if (s != GN.traits && !(est_miroir() && GN.traits))
        GN.a_dire = true;
    GN.traits = s;
    if (GN.a_dire && grain_peut_dire())
    {
        GN.a_dire = false;
        message(MSG_ATTENTE, "Nuage : joué d'un trait sur cette console");
    }
}

// Les boutons : les nuages tout faits. (Aucun n'ouvre le clavier.)
static void grain_appuyer(int id)
{
    // Un nuage tout fait ; d'un trait ou en table, la piste passe aux grains.
    if (grain_prereglage(id - B_GRAIN, bloc_grain()))
        synthe_grain(piste_son(), bloc_grain());
}

static const char *grain_clavier(int but, int moment)
{
    return "";
}

static void grain_lacher(void)
{
}

// La tête du nuage de la piste choisie, à sa place dans l'onde.
static int grain_relever_tete(void)
{
    if (!MACHINE_FORTE || U.page != PAGE_SON || batterie_choisie() || !a_sample(piste_son()) || !par_grains())
        return 0;
    // (Un seul instrument : le son de la première piste, les notes de la choisie.)
    const int tete = synthe_grain_tete(U.piste, NULL);
    if (tete < 0)
        return 0;
    const uint8_t *b = bloc_grain();
    const int de = b[G_FENETRE_DE] < b[G_FENETRE_A] ? b[G_FENETRE_DE] : b[G_FENETRE_A];
    const int l = abs(b[G_FENETRE_A] - b[G_FENETRE_DE]);
    return 1 + borner((int)((de * 65535ll + (int64_t)l * tete) * (TETE_L - 1) / (127 * 65535ll)), 0, TETE_L - 1);
}

static void grain_tache(int moment)
{
    switch (moment)
    {
        case TACHE_INIT:
            memset(&GN, 0, sizeof(GN));
            GN.voulu = -1;
            samples_second_retire = grain_retirer_second;
            break;
        case TACHE_DEBUT:
            grain_accorder_seconds();
            if (MACHINE_FORTE)
                grain_dire_seconds();
            else
                grain_dire_traits();
            if (est_miroir())
                GN.voulu = -1;
            break;
        default:
            if (GN.voulu >= 0 && U.touche < 0 && !U.a_tenu)
            {
                const int r = GN.voulu;
                GN.voulu = -1;
                grain_donner_second(GN.voulu_piste, r);
            }
            GN.tete = grain_relever_tete();
            break;
    }
}

// La zone de la vue du miroir : huit octets, puis le nom du second sample.
enum { VG_DRAPEAUX, VG_PAGE, VG_RANG, VG_TETE, VG_CYCLES, VG_SECOND = 8 };
_Static_assert(VG_SECOND + NOM_MAX <= VUE_GRAIN && SAMPLE_CYCLES_MAX <= 256, "le grain dans la vue du miroir");

static void grain_vue_ecrire(uint8_t *v)
{
    v[VG_DRAPEAUX] = MACHINE_FORTE;
    if (!MACHINE_FORTE || batterie_choisie() || !a_sample(piste_son()))
        return;
    const int n = cycles_grain();
    v[VG_DRAPEAUX] |= (uint8_t)((n > 0) << 1 | tempo_grain() << 2);
    v[VG_PAGE] = (uint8_t)GN.page;
    v[VG_RANG] = (uint8_t)grain_rang_second();
    v[VG_TETE] = (uint8_t)GN.tete;
    v[VG_CYCLES] = (uint8_t)(n ? n - 1 : 0);
    snprintf((char *)v + VG_SECOND, NOM_MAX, "%s", grain_nom_second());
}

static void grain_vue_lire(const uint8_t *v)
{
    GN.chef.onglet = v[VG_DRAPEAUX] & 1;
    GN.chef.table = v[VG_DRAPEAUX] >> 1 & 1;
    GN.chef.tempo = v[VG_DRAPEAUX] >> 2 & 1;
    GN.page = borner(v[VG_PAGE], 0, NB_PAGES_G - 1);
    GN.chef.rang = borner(v[VG_RANG], 0, SONS_LAB_MAX);
    GN.tete = borner(v[VG_TETE], 0, TETE_L);
    GN.chef.cycles = v[VG_CYCLES] + 1;
    texte_recu(GN.chef.second, v + VG_SECOND, NOM_MAX);
}

// L'onglet Grain.
static bool grain_onglet(void)
{
    return est_miroir() ? GN.chef.onglet : MACHINE_FORTE;
}

static void grain_ouvrir(bool deja)
{
    // Ouvert : sur ce qui se joue, si la piste a déjà son nuage. Retouché : la suivante.
    if (!deja)
        GN.page = par_grains() ? PAGE_G_JEU : PAGE_G_LECTURE;
    else if (par_grains())
        GN.page = (GN.page + 1) % NB_PAGES_G;
}

static void grain_dessiner(void)
{
#define O(octet) (F_GRAIN + (octet))
    static const int JEU[8] = { O(G_TAILLE), O(G_DENSITE), O(G_PLACE), O(G_VITESSE),
                                O(G_GEL), O(G_D_PLACE), O(G_D_HAUTEUR), O(G_D_PAN) };
    static const int MATIERE[8] = { O(G_D_NIVEAU), O(G_FORME), O(G_FENETRE_DE), O(G_FENETRE_A),
                                    O(G_INTERVALLE), O(G_INT_PART), O(G_ENVERS), O(G_EPAIS) };
    static const int TEMPS[6] = { O(G_TEMPO), O(G_SUIVRE), O(G_VEL_PLACE),
                                  O(G_LFO_PLACE), O(G_LFO_TAILLE), O(G_ENV_PLACE) };
    static const int TRAIT[2] = { O(G_LECTURE), F_G_SENS };
    static const int NUAGE[4] = { O(G_LECTURE), O(G_NUAGE), F_G_SECOND, O(G_MELANGE) };
    static const int TABLE[4] = { O(G_LECTURE), O(G_PLACE), O(G_LFO_PLACE), O(G_ENV_PLACE) };
#undef O
    const int page = page_grain(), lecture = bloc_grain()[G_LECTURE];
    // Quatre traits sous l'onglet : la page
    if (zone(DECOR_LOT(LOT_GRAIN, 0), sig(sig(par_grains() ? page + 1 : 0, couleur_piste()), 1)))
    {
        sous(39, 77, 36, 3);
        for (int i = 0; i < NB_PAGES_G && par_grains(); i++)
            d_rect(41 + i * 8, 77, 7, 2, i == page ? couleur_piste() : C_RELEVE);
        d_clip_tout();
    }
    if (page != PAGE_G_LECTURE)
    {
        const int *ids = page == PAGE_G_JEU ? JEU : page == PAGE_G_MATIERE ? MATIERE : TEMPS;
        const int n = page == PAGE_G_TEMPS ? 3 : 4;
        panneau_reglages(4, 80, 248, 38, ids, n, 0, NULL);
        panneau_reglages(4, 120, 248, 38, ids + n, n, 0, NULL);
        return;
    }
    // (Le second sample prend la place de son nom.)
    static const uint8_t LARGEURS[4] = { 56, 56, 88, 48 };
    if (lecture == LECTURE_GRAINS)
        panneau_reglages(4, 80, 248, 38, NUAGE, 4, 0, LARGEURS);
    else if (lecture == LECTURE_TABLE)
        panneau_reglages(4, 80, 248, 38, TABLE, 4, 0, NULL);
    else
        panneau_reglages(4, 80, 248, 38, TRAIT, 2, 0, NULL);
    // Les nuages tout faits ; celui de la piste allumé
    static const uint8_t XN[NB_NUAGES + 1] = { 4, 46, 92, 143, 192, 254 };
    if (zone(DECOR_LOT(LOT_GRAIN, 1), 1))
    {
        sous(4, 120, 248, 12);
        tx(6, 130, &POLICE_PETITE, C_LEGENDE, "Nuages tout faits");
        d_clip_tout();
    }
    const int fait = nuage_tout_fait(bloc_grain());
    for (int i = 0; i < NB_NUAGES; i++)
        bouton_p(B_GRAIN + i, XN[i], 134, XN[i + 1] - XN[i] - 2, 24, -1, NOMS_NUAGES[i],
                 i == fait ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_PETITE, 4);
}

// L'écran du haut : l'onde, et ce qu'en lit la piste. Par grains : la fenêtre
// (le reste en sombre), la place d'où partent les grains (dessous), la tête de
// lecture (en blanc). En table : le cycle.
static bool grain_haut(const uint8_t *p, couleur_t c, bool eclaire)
{
    const sample_vu_t *v = sample_vu();
    const uint8_t *b = bloc_grain();
    const int lecture = b[G_LECTURE];
    if (!grain_onglet() || v->etat != SAMPLE_PRET || (lecture == LECTURE_TRAIT && !eclaire))
        return false;
    const int n = cycles_grain(), sens = P->envers[piste_son()];
    uint32_t sg = sig(sig(sig(sig(sig(c, eclaire), 7), GN.tete), n), sens);
    for (int i = 0; i < NB_G; i++)
        sg = sig(sg, b[i]);
    for (int i = 0; i < ONDE_L; i++)
        sg = sig(sg, v->onde[i]);
    if (!zone(DECOR_LOT(LOT_GRAIN, 10), sg))
        return true;
    const int x = 4, y = 37, ym = y + 32, x0 = x + 6;
    char t[24] = "";
    const int fait = nuage_tout_fait(b);
    if (lecture == LECTURE_GRAINS)
        snprintf(t, sizeof(t), "%s", fait >= 0 ? NOMS_NUAGES[fait] : "");
    else if (lecture == LECTURE_TABLE)
        snprintf(t, sizeof(t), n > 1 ? "%d cycles" : "%d cycle", n);
    else
        grain_texte(F_G_SENS, sens, t);
    static const char *const LEGENDES[NB_LECTURES] = { "D'UN TRAIT", "GRAIN", "TABLE" };
    panneau_haut(x, y, 122, 68, LEGENDES[borner(lecture, 0, NB_LECTURES - 1)], t, eclaire, c);
    int de = 0, a = TETE_L;             // la fenêtre, en pixels
    if (lecture == LECTURE_GRAINS)
    {
        de = b[G_FENETRE_DE] * TETE_L / 127;
        a = b[G_FENETRE_A] * TETE_L / 127;
        if (de > a)
        {
            int k = de;
            de = a;
            a = k;
        }
    }
    for (int i = 0; i < ONDE_L; i++)
        d_rect(x0 + i * 2, ym - v->onde[i], 1, 2 * v->onde[i] + 1,
               i * 2 + 1 < de || i * 2 >= a ? melange(C_FACADE, c, 4) : c);
    if (lecture != LECTURE_TRAIT)
    {
        for (int yy = y + 17; yy < y + 48; yy += 4)
        {
            if (de > 0)
                d_rect(x0 + de - 1, yy, 1, 2, C_SECOND);
            if (a < TETE_L)
                d_rect(x0 + a, yy, 1, 2, C_SECOND);
        }
        const int place = x0 + de + b[G_PLACE] * (a > de ? a - de - 1 : 0) / 127;
        d_rect(place, y + 48, 1, 1, C_TEXTE);
        d_rect(place - 1, y + 49, 3, 2, C_TEXTE);
        if (GN.tete)
            d_rect(x0 + GN.tete - 1, y + 16, 1, 32, C_BLANC);
    }
    if (lecture == LECTURE_GRAINS)
    {
        grain_texte_taille(b[G_TAILLE], t);
        const char *u = separer_unite(t);
        valeur_unite(x + 6, y + 63, t, u);
        if (b[G_TEMPO])
            strcpy(t, DIVISIONS_G[b[G_TEMPO] % NB_TEMPOS]);
        else
            grain_texte_densite(b, t);
        tx_d(x + 116, y + 63, &POLICE_PETITE, C_SECOND, t);
        if (b[G_GEL])
            tx_c(x, y + 63, 122, &POLICE_PETITE, c, "Gel");
    }
    else if (lecture == LECTURE_TABLE)
    {
        char sur[16];
        snprintf(t, sizeof(t), "%d", grain_cycle_de(b[G_PLACE], n));
        snprintf(sur, sizeof(sur), "sur %d", n);
        valeur_unite(x + 6, y + 63, t, sur);
    }
    else
        tx_d(x + 116, y + 63, &POLICE_PETITE, C_LEGENDE, texte_ko(v->ko, t));
    d_clip_tout();
    return true;
}

// Départ d'un son du Lab qu'on donne à une piste. Un nuage fait sur l'iPhone porte, derrière
// sa prise, une nappe qui tourne, pour qui ne calcule pas les grains (labo/source/modele/
// carte_sons.c, « La nappe de CLOUD ») : la note part droit dedans. Elle se reconnaît à ce
// que la fenêtre du nuage finit avant la boucle : une boucle que le nuage lit est la prise.
static int depart_du_sample(int type, const uint8_t *grain, const sample_t *s)
{
    const sample_zone_t *z = s ? &s->zones[0] : NULL;
    if (type != FSON_TYPE_CLOUD + 1 || !grain || !z || s->nb_zones != 1 || !z->boucle || grain[G_LECTURE] != LECTURE_GRAINS)
        return 0;
    const uint32_t fin = grain[G_FENETRE_DE] > grain[G_FENETRE_A] ? grain[G_FENETRE_DE] : grain[G_FENETRE_A];
    return (uint64_t)fin * (z->tete + z->boucle) <= (uint64_t)127 * z->tete ? DEPART_BOUCLE : 0;
}

// Un son vient d'être donné à la piste : le nuage de son fichier avec lui, sinon
// d'un trait ; à l'endroit, et seul.
static void grain_donne(int piste)
{
    const uint8_t *sien = a_sample(piste) ? samples_grain(piste) : NULL;
    if (sien)
        memcpy(P->grains[piste], sien, GRAIN_OCTETS);
    else
        memset(P->grains[piste], 0, GRAIN_OCTETS);
    P->envers[piste] = ENVERS_NON;
    memset(P->samples2[piste], 0, FICHIER_MAX);
    if (GN.voulu_piste == piste)
        GN.voulu = -1;
    synthe_grain(piste, P->grains[piste]);
    synthe_envers(piste, ENVERS_NON);
    // L'onglet reste ouvert d'un son à l'autre : sur ce qu'il a à montrer.
    if (!sien)
        GN.page = PAGE_G_LECTURE;
}

// L'onglet Grain (l'aiguillage : HAUTS_SON, page_son.h) : l'ancien écran du haut, en attendant.
static void bande_grain(void)
{
    bande_resume();
}

static void haut_grain(void)
{
    haut_son_avant();
}
