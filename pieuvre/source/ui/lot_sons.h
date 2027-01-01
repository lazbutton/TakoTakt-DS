// TakoTakt DS : la vue des sons : pré-écoute, favoris, étiquettes, renommer (fiche E22 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, case_reglage par panneau_reglages,
// rack_x, bouton, bascule, segment, zone, place_neuve, message,
// appuyer, changer_page, ouvrir_clavier, est_miroir, sample_vu, donner_son…).
// ui.c n'appelle d'ici que les fonctions ci-dessous, déclarées dans son bloc
// « Les lots du sampler » : leurs signatures ne changent pas, et aucune ne
// manque (une fonction sans objet reste vide). Tout le reste est à toi :
// tes états (un « static struct » ici, pas dans U), tes fonctions.
//
// Ce qui t'est réservé (ui_ids.h) :
//   champs   F_BIBLIO à F_BIBLIO + 15
//   boutons  B_BIBLIO à B_BIBLIO + 39 (de quoi donner une étoile et un ⋯ à chacun des huit sons d'une page)
//   décors   DECOR_LOT(LOT_BIBLIO, 0 à 49)
//   la vue   VUE_BIBLIO (64) octets
// (Tes fonctions s'appellent biblio_… : sons_… est déjà pris dans ui.c.)
//
// Ce que tout fragment fournit (biblio_…) :
//   biblio_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   biblio_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   biblio_lire(id)         sa valeur.
//   biblio_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   biblio_nom(id)          son nom, au-dessus de la valeur.
//   biblio_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   biblio_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   biblio_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   biblio_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   biblio_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   biblio_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   biblio_vue_ecrire(v), biblio_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { const vue_t V = place_neuve(BAS, x, y, l, h); … }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_BIBLIO, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_biblio de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : pieuvre/essais/interface_sons.h.
//
// Ta place : la vue des sons de la page Son. Dans ui.c, elle est à toi aussi (vue_sons, lister_sons, donner_son,
// toucher_son) : aucune autre fiche de ta vague n'y touche. Depuis E13, elle sert aussi à un fût (la batterie
// choisie : page_son l'ouvre sur les seules pages de la carte, premiere_page_sons ; le son touché va à
// futs_donner) : garde ce chemin.
//   biblio_toucher(k, stylet)   le son de la place k touché dans la vue, pour une piste du synthé (au stylet, ou
//                          par A ; k < 0 : une case vide). Vrai : tu t'en occupes et rien n'est donné à la piste
//                          (le premier toucher : le faire entendre ; le stylet levé : biblio_lacher). Faux : ui.c
//                          le donne à la piste (donner_son) et le fait entendre tant que le stylet le tient.

// Ce que c'est devenu (E22).
//
// Au stylet, un premier toucher fait entendre un son sans le donner (la
// pré-écoute, tant qu'on le tient) ; le même, touché de nouveau, est donné. A
// donne tout de suite. La pré-écoute ne change rien au projet : le synthé
// joue seul le son écouté, sur la piste choisie (dans la boucle aussi), et
// reprend le sien dès que la vue se ferme, que la piste change ou qu'un autre
// son est écouté. Un sample se lit dans une mémoire à part, à la place restée
// libre sur les samples du projet. Sur la DS et la 3DS (stockage_vivant faux),
// un fichier de la carte ne s'ouvre pas pendant la lecture, qui décrocherait :
// un sample ne s'écoute qu'à l'arrêt (le second toucher le donne tout de même).
//
// Le son écouté (ou, sans écoute, celui de la piste), s'il est de la carte, a
// une étoile et un ⋯. Le ⋯ ouvre son panneau, à la place des sons : favori,
// étiquette (la liste du Lab), renommer, dupliquer, supprimer (deux fois).
// Sur la ligne du haut : le tri (nom ou date) et la recherche au clavier.
//
// La famille Carte se range : les favoris d'abord, puis par étiquette, puis par
// nom ou par date ; une recherche met ses résultats devant et cache le reste.
// C'est l'ordre de sons_carte lui-même qui change : tout le reste de l'écran
// (‹ ›, L, le second sample du grain, le miroir) le suit.

#define ECOUTE_AUCUNE (-1)

// (Les boutons de la vue, BS_…, sont dans page_sons.h, qui les pose.)

// Les étiquettes du Lab (« ETIQ ») et leur nom à l'écran. Une autre : « Autre ».
#define NB_ETIQUETTES 9
static const char *const ETIQUETTES[NB_ETIQUETTES][2] =
{
    { "Kick", "Kick" }, { "Snare", "Caisse" }, { "Hat", "Charley" }, { "Perc", "Percu." },
    { "Bass", "Basse" }, { "Voice", "Voix" }, { "Pad", "Nappe" }, { "Texture", "Texture" }, { "Loop", "Boucle" },
};
#define ETIQUETTE_AUTRE (NB_ETIQUETTES + 1)

// Le type de sampling d'un son du Lab (« TYPE », fiche T30 de
// labo/PLAN-TYPES.md) : son mot à l'écran. « Nuage » et « Table », ceux de
// l'onglet Grain ; « Parole », « Voix » étant une étiquette.
static const char *const TYPES_LAB[FSON_NB_TYPES] =
{
    [FSON_TYPE_NOTE] = "Note", [FSON_TYPE_KIT] = "Kit", [FSON_TYPE_LOOP] = "Boucle", [FSON_TYPE_WAVE] = "Table",
    [FSON_TYPE_PLUCK] = "Corde", [FSON_TYPE_TALK] = "Parole", [FSON_TYPE_CLOUD] = "Nuage", [FSON_TYPE_PAD] = "Nappe",
    [FSON_TYPE_TAPE] = "Bande",
};

// D'un type gardé plus un ; 0, un son qui n'en dit pas : "".
static const char *biblio_nom_type(int type)
{
    return type >= 1 && type <= FSON_NB_TYPES ? TYPES_LAB[type - 1] : "";
}

// L'étiquette d'un son : 0 aucune, 1 à NB_ETIQUETTES, ETIQUETTE_AUTRE.
static int biblio_etiquette(const fiche_lab_t *s)
{
    if (!s->etiquette.texte[0])
        return 0;
    for (int i = 0; i < NB_ETIQUETTES; i++)
        if (!strcasecmp(s->etiquette.texte, ETIQUETTES[i][0]))
            return i + 1;
    return ETIQUETTE_AUTRE;
}

static const char *biblio_nom_etiquette(int e)
{
    return e <= 0 ? "" : e > NB_ETIQUETTES ? "Autre" : ETIQUETTES[e - 1][1];
}

static struct
{
    // Le rangement
    uint8_t tri;                        // 0 nom, 1 date
    char cherche[NOM_MAX];              // "" : pas de recherche
    int nb_trouves;                     // les premiers de la carte, quand elle tient
    char donne[NB_PISTES][FICHIER_MAX]; // biblio_retenir
    // La pré-écoute : le son écouté (un préréglage, ou le fichier d'un son de
    // la carte), la piste qui l'entend, sa note tenue.
    bool ecoute;
    int usine;                          // le préréglage, ECOUTE_AUCUNE pour la carte
    char fichier[FICHIER_MAX];          // le fichier de la carte, "" : préréglage
    int piste;
    int note;                           // −1 : aucune tenue
    bool pris;                          // le synthé joue autre chose que le projet
    // Un sample écouté : ses échantillons à part, gardés tant qu'il est joué.
    sample_t sample;
    int16_t *ech[SAMPLE_ZONES_MAX];
    uint32_t version;                   // samples_version() au début de l'écoute
    // Le ⋯ : le fichier du son dont le panneau est ouvert ("" : fermé).
    char menu[FICHIER_MAX];
    // Ce que le chef en montre (la zone de la vue).
    struct
    {
        uint8_t tri, ecoute_case, nb_visibles, menu_case, menu_favori, menu_etiquette;
        bool cherche, ecoute, menu;
        uint8_t cases[SONS_PAGE];       // 0x80 favori, 4 bits d'étiquette
        uint8_t types[SONS_PAGE];       // FSON_TYPE_… + 1, 0 : aucun
        uint8_t type_piste;
        char texte[NOM_MAX];
    } chef;
} BI;

// La recherche

// Sans majuscule ni accent, pour comparer.
static void biblio_plier(const char *s, char *d, int n)
{
    static const char *const ACCENTS[][2] =
    {
        { "é", "e" }, { "è", "e" }, { "ê", "e" }, { "ë", "e" }, { "É", "e" }, { "È", "e" }, { "Ê", "e" },
        { "à", "a" }, { "â", "a" }, { "À", "a" }, { "ç", "c" }, { "Ç", "c" }, { "î", "i" }, { "ï", "i" },
        { "ô", "o" }, { "ö", "o" }, { "ù", "u" }, { "û", "u" }, { "ü", "u" },
    };
    int k = 0;
    while (*s && k < n - 1)
    {
        unsigned char c = (unsigned char)*s;
        if (c >= 0x80)
        {
            unsigned i = 0;
            for (; i < sizeof(ACCENTS) / sizeof(ACCENTS[0]); i++)
                if (!strncmp(s, ACCENTS[i][0], strlen(ACCENTS[i][0])))
                    break;
            if (i < sizeof(ACCENTS) / sizeof(ACCENTS[0]))
            {
                d[k++] = ACCENTS[i][1][0];
                s += strlen(ACCENTS[i][0]);
                continue;
            }
        }
        d[k++] = (char)(c >= 'A' && c <= 'Z' ? c - 'A' + 'a' : c);
        s++;
    }
    d[k] = 0;
}

// Le texte cherché est dans le nom, ou dans le nom de son étiquette.
static bool biblio_trouve(const fiche_lab_t *s)
{
    char q[NOM_MAX], n[NOM_MAX + 8], e[16];
    biblio_plier(BI.cherche, q, sizeof(q));
    biblio_plier(s->entete.nom, n, sizeof(n));
    biblio_plier(biblio_nom_etiquette(biblio_etiquette(s)), e, sizeof(e));
    return strstr(n, q) != NULL || (e[0] && strstr(e, q) != NULL);
}

// Le rangement : ce que cherche la recherche, les favoris, l'étiquette (les
// sans étiquette à la fin), puis le nom ou la date (le plus récent d'abord).
static int biblio_comparer(const void *a, const void *b)
{
    const fiche_lab_t *x = a, *y = b;
    if (BI.cherche[0])
    {
        int m = (int)biblio_trouve(y) - (int)biblio_trouve(x);
        if (m)
            return m;
    }
    int f = (int)(y->etiquette.favori != 0) - (int)(x->etiquette.favori != 0);
    if (f)
        return f;
    int ex = biblio_etiquette(x), ey = biblio_etiquette(y);
    ex = ex ? ex : ETIQUETTE_AUTRE + 1;
    ey = ey ? ey : ETIQUETTE_AUTRE + 1;
    if (ex != ey)
        return ex - ey;
    if (BI.tri && x->date != y->date)
        return x->date < y->date ? 1 : -1;
    return fiches_comparer(a, b);
}

// Avant que la liste change : le son de la carte donné à chaque piste, que
// ui.c retient par sa place, se retient par son fichier.
static void biblio_retenir(void)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        int k = SU[t].donne - 1 - NB_PREREGLAGES;
        memset(BI.donne[t], 0, FICHIER_MAX);
        if (k >= 0 && k < nb_sons_carte)
            memcpy(BI.donne[t], sons_carte[k].fichier, FICHIER_MAX);
    }
}

// Range la liste de la carte (après biblio_retenir). Ce que ui.c retient par
// place (le son donné à chaque piste, les samples refusés, ce qu'il a
// cherché) suit.
static void biblio_ranger(void)
{
    qsort(sons_carte, (size_t)nb_sons_carte, sizeof(sons_carte[0]), biblio_comparer);
    BI.nb_trouves = 0;
    while (BI.cherche[0] && BI.nb_trouves < nb_sons_carte && biblio_trouve(&sons_carte[BI.nb_trouves]))
        BI.nb_trouves++;
    for (int t = 0; t < NB_PISTES; t++)
    {
        SU[t].su = false;
        if (!BI.donne[t][0])
            continue;
        SU[t].donne = 0;
        for (int i = 0; i < nb_sons_carte; i++)
            if (!strcmp(sons_carte[i].fichier, BI.donne[t]))
                SU[t].donne = NB_PREREGLAGES + i + 1;
    }
    memset(sons_refuses, 0, sizeof(sons_refuses));
    SV.su = false;
}

// Retenir puis ranger, quand seul l'ordre change.
static void biblio_reordonner(void)
{
    biblio_retenir();
    biblio_ranger();
}

static bool biblio_cherche(void)
{
    return est_miroir() ? BI.chef.cherche : BI.cherche[0] != 0;
}

// Les sons de la carte que la vue montre.
static int biblio_visibles(void)
{
    if (!biblio_cherche())
        return nb_sons_lab();
    return est_miroir() ? BI.chef.nb_visibles : BI.nb_trouves;
}

// La place de la case i d'une page ; −1 : vide, ou cachée par la recherche.
static int biblio_place(int page, int i)
{
    int k = place_dans_page(page, i);
    if (k >= 0 && biblio_cherche() && (k < NB_PREREGLAGES || k - NB_PREREGLAGES >= biblio_visibles()))
        return -1;
    return k;
}

// Les pages de la vue : toutes, ou celles des résultats d'une recherche, qui
// sont dans les pages de la carte.
static int biblio_premiere_page(void)
{
    return biblio_cherche() ? pages_usine() : premiere_page_sons();
}

static int biblio_nb_pages(void)
{
    if (!biblio_cherche())
        return nb_pages_sons() - premiere_page_sons();
    int n = (biblio_visibles() + SONS_PAGE - 1) / SONS_PAGE;
    return n ? n : 1;
}

// Le rang d'un son de la carte d'après son fichier, −1 s'il n'y est plus.
static int biblio_rang(const char *fichier)
{
    for (int i = 0; fichier[0] && i < nb_sons_carte; i++)
        if (!strcmp(sons_carte[i].fichier, fichier))
            return i;
    return -1;
}

// La place du son écouté, −1 si rien ne l'est ou s'il est parti.
static int biblio_place_ecoutee(void)
{
    if (!BI.ecoute)
        return -1;
    if (BI.usine != ECOUTE_AUCUNE)
        return BI.usine;
    int r = biblio_rang(BI.fichier);
    return r < 0 ? -1 : NB_PREREGLAGES + r;
}

// La case de la page où est le son de la carte « fichier », −1 : pas sur elle.
static int biblio_case_de(int page, const char *fichier)
{
    const int r = biblio_rang(fichier);
    for (int i = 0; r >= 0 && i < SONS_PAGE; i++)
        if (biblio_place(page, i) == NB_PREREGLAGES + r)
            return i;
    return -1;
}

// La page de la vue va à un son de la carte.
static void biblio_voir(const char *fichier)
{
    int r = biblio_rang(fichier);
    if (r >= 0)
        U.page_sons = page_de_place(NB_PREREGLAGES + r);
}

// La pré-écoute

static void biblio_lacher_note(void)
{
    if (BI.note < 0)
        return;
    seq_note_directe(BI.piste, BI.note, 0);
    BI.note = -1;
}

// Le synthé reprend le son du projet sur la piste écoutée, la mémoire du
// sample écouté est rendue.
static void biblio_defaire(void)
{
    biblio_lacher_note();
    if (BI.pris)
    {
        const int t = BI.piste;
        synthe_patch(t, &P->pistes[t].patch);
        synthe_sample(t, samples_lire(t));      // avant de rendre la mémoire
        synthe_grain(t, P->grains[t]);
        synthe_envers(t, P->envers[t]);
        BI.pris = false;
    }
    for (int z = 0; z < SAMPLE_ZONES_MAX; z++)
    {
        free(BI.ech[z]);
        BI.ech[z] = NULL;
    }
    memset(&BI.sample, 0, sizeof(BI.sample));
}

static void biblio_oublier_ecoute(void)
{
    if (!BI.ecoute && !BI.pris)
        return;
    biblio_defaire();
    BI.ecoute = false;
}

static bool biblio_lire_octets(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    bool la = stockage_son_lire(ctx, position, octets, n);
    synthe_garde_fou_passer();
    if (synthe_attente)
        synthe_attente();       // le flux du son reste rempli
    return la;
}

// Le fichier « s » dans la mémoire de l'écoute, ses réglages dans « patch »
// (au neutre pour ce que le Lab n'écoutait pas, comme donner_sample), son
// nuage dans « grain ». SAMPLE_…
static int biblio_charger(const fiche_lab_t *s, patch_t *patch, uint8_t *grain)
{
    static fson_lecteur_t l;
    son_ouvert_t o;
    synthe_garde_fou_passer();
    if (!stockage_son_ouvrir(s->fichier, &o))
        return SAMPLE_ABSENT;
    int etat = SAMPLE_ILLISIBLE;
    if (fson_ouvrir(&l, biblio_lire_octets, &o, o.octets) == FSON_OK && l.entete.forme == FSON_SAMPLE
        && fson_lire_patch(&l, patch) == FSON_OK)
    {
        etat = SAMPLE_PRET;
        BI.sample.frequence = l.sample.frequence;
        BI.sample.canaux = l.sample.canaux;
        BI.sample.cycle = l.table.cycle;
        BI.sample.nb_cycles = l.table.nb_cycles;
        memset(grain, 0, GRAIN_OCTETS);
        if (l.grain && fson_lire_grain(&l, grain) != FSON_OK)
            etat = SAMPLE_ILLISIBLE;
        for (int z = 0; etat == SAMPLE_PRET && z < l.sample.nb_zones; z++)
        {
            const fson_zone_t *de = &l.sample.zones[z];
            uint32_t n = fson_octets_zone(&l.sample, z);
            BI.ech[z] = malloc(n);
            if (!BI.ech[z])
                etat = SAMPLE_LOURD;
            else if (fson_lire_zone(&l, z, BI.ech[z], n) != FSON_OK)
                etat = SAMPLE_ILLISIBLE;
            else
            {
                BI.sample.zones[z] = (sample_zone_t){ .ech = BI.ech[z], .tete = de->tete, .boucle = de->boucle,
                                                      .racine = de->racine, .centiemes = de->centiemes,
                                                      .derniere = de->derniere };
                BI.sample.nb_zones = (uint8_t)(z + 1);
            }
        }
    }
    stockage_son_fermer(&o);
    synthe_garde_fou_passer();
    if (etat == SAMPLE_PRET)
    {
        patch->p[P_DEMITONS] = 24;
        patch->p[P_DESACCORD] = 50;
        patch->p[P_MIX] = (uint8_t)depart_du_sample(s->type, grain, &BI.sample);
        grain[G_MELANGE] = 0;       // le second sample est celui d'avant
    }
    return etat;
}

// Le synthé prend le son de la place k sur la piste t ; faux s'il ne peut pas
// le faire entendre (et le dit).
static bool biblio_preparer(int t, int k)
{
    const patch_t *q = patch_de_place(k);
    if (q)
    {
        synthe_patch(t, q);
        synthe_sample(t, NULL);
        synthe_grain(t, (const uint8_t[GRAIN_OCTETS]){ 0 });
        BI.pris = true;
        return true;
    }
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    // Le sien : le synthé le joue déjà tel que le projet le dit.
    if (a_sample(t) && samples_etat(t) == SAMPLE_PRET && !strcasecmp(P->samples[t], s->fichier))
        return true;
    if (!stockage_vivant && seq_joue())
    {
        message(MSG_ATTENTE, "Arrête la lecture pour l'écouter");
        return false;
    }
    // La place qu'il prendrait, puis celle qu'il reste à côté de ce qui est là.
    char a[16], b[16];
    const uint32_t poids = s->entete.poids, reste = samples_reste(t), ko = poids / 1000;
    if (!sample_charge(s->fichier) && poids > reste)
    {
        message(MSG_ALERTE, "Trop lourd : %s, il en reste %s", texte_ko(ko + (ko == reste / 1000), a),
                texte_ko(reste / 1000, b));
        return false;
    }
    if (poids > SAMPLES_OCTETS_MAX - samples_poids())
    {
        message(MSG_ATTENTE, "Pas la place pour l'écouter : touche encore");
        return false;
    }
    patch_t patch;
    uint8_t grain[GRAIN_OCTETS];
    int etat = biblio_charger(s, &patch, grain);
    if (etat != SAMPLE_PRET || !sample_valide(&BI.sample))
    {
        message(MSG_ALERTE, etat == SAMPLE_LOURD ? "Pas assez de mémoire pour ce sample" : "Ce sample ne se lit pas");
        if (etat != SAMPLE_LOURD)
            sons_refuses[k - NB_PREREGLAGES] = true;        // ‹ › le passent
        biblio_defaire();
        return false;
    }
    synthe_patch(t, &patch);
    synthe_grain(t, grain);
    synthe_envers(t, ENVERS_NON);
    synthe_sample(t, &BI.sample);
    BI.pris = true;
    return true;
}

// Le premier toucher d'un son : on l'entend, sur la piste choisie.
static void biblio_ecouter(int k)
{
    biblio_oublier_ecoute();
    BI.ecoute = true;
    BI.piste = piste_son();
    BI.version = samples_version();
    BI.usine = k < NB_PREREGLAGES ? k : ECOUTE_AUCUNE;
    BI.fichier[0] = 0;
    if (k >= NB_PREREGLAGES)
        memcpy(BI.fichier, sons_carte[k - NB_PREREGLAGES].fichier, FICHIER_MAX);
    if (!biblio_preparer(BI.piste, k))
        return;             // (choisi quand même : un second toucher le donne)
    BI.note = base_clavier();
    seq_note_directe(BI.piste, BI.note, 100);
}

// La vue des sons

static bool biblio_toucher(int k, bool stylet)
{
    if (BI.menu[0])
        return true;
    if (k < 0)
        return false;
    // A donne tout de suite ; le même son touché de nouveau aussi. (Le son
    // écouté se défait dans donner_son.)
    if (!stylet || biblio_place_ecoutee() == k)
        return false;
    biblio_ecouter(k);
    return true;
}

// La case de la page qui porte une étoile et un ⋯ : le son écouté s'il est de
// la carte et sur la page, sinon celui de la piste ; −1 : aucune.
static int biblio_case_outils(int page)
{
    if (est_miroir() && BI.chef.ecoute)
    {
        const int i = BI.chef.ecoute_case - 1;      // un préréglage n'a ni étoile ni ⋯
        return i >= 0 && biblio_place(page, i) >= NB_PREREGLAGES ? i : -1;
    }
    const int cherche = !est_miroir() && BI.ecoute ? biblio_place_ecoutee()
                        : batterie_choisie() ? futs_place() : son_courant();
    for (int i = 0; i < SONS_PAGE && cherche >= NB_PREREGLAGES; i++)
        if (biblio_place(page, i) == cherche)
            return i;
    return -1;
}

// Le favori et l'étiquette de la case i (une place de la carte).
static uint8_t biblio_marque(int k, int i)
{
    if (est_miroir())
        return BI.chef.cases[i];
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    return (uint8_t)((s->etiquette.favori ? 0x80 : 0) | biblio_etiquette(s));
}

// Le type de la case i (une place de la carte), et celui du sample de la piste
// choisie : FSON_TYPE_… + 1, 0 s'il n'en a pas (ou si son fichier manque).
static int biblio_type(int k, int i)
{
    return est_miroir() ? BI.chef.types[i] : sons_carte[k - NB_PREREGLAGES].type;
}

static int biblio_type_piste(void)
{
    if (est_miroir())
        return BI.chef.type_piste;
    if (batterie_choisie() || !a_sample(piste_son()))
        return 0;
    const int k = son_courant();
    return k >= NB_PREREGLAGES ? sons_carte[k - NB_PREREGLAGES].type : 0;
}

// La ligne du haut, la vue ouverte : le tri et la recherche.
static void biblio_ligne(void)
{
    const bool date = est_miroir() ? BI.chef.tri : BI.tri;
    ajouter(W_BOUTON, BS_TRI, 162, 28, 28, 22);
    bool f = focus(W_BOUTON, BS_TRI);
    if (zone(cle(W_BOUTON, BS_TRI), sig(date, f)))
    {
        const vue_t V = place_neuve(BAS, 162, 28, 28, 22);
        if (f)
            croix_cadre(&V, 162, 28, 28, 22);
        lib(&V, PX(176), PX(35), dire(date ? "Date" : "Nom"), GRIS_MOT, MILIEU);
    }
    ajouter(W_BOUTON, BS_CHERCHER, 192, 28, 28, 22);
    const bool actif = biblio_cherche();
    f = focus(W_BOUTON, BS_CHERCHER);
    if (!zone(cle(W_BOUTON, BS_CHERCHER), sig(sig(actif, f), U.piste)))
        return;
    const vue_t V = place_neuve(BAS, 192, 28, 28, 22);
    if (f)
        croix_cadre(&V, 192, 28, 28, 22);
    loupe(&V, PX(206), PX(39), actif ? BLANC : CLAIR);
    if (actif)
    {
        const vue_t T = vue_teinte(&V, TEINTES_PISTES[U.piste]);
        dessous(&T, PX(199), PX(213), PX(49), BLANC);
    }
}

// ‹ et › : les mêmes boutons qu'ailleurs, les miens pendant une recherche
// (ils ne tournent que ses résultats).
static int biblio_fleche(int bouton_usuel)
{
    if (!biblio_cherche())
        return bouton_usuel;
    return bouton_usuel == B_PRE_PREC ? BS_PREC : BS_SUIV;
}

static bool biblio_panneau_ouvert(void)
{
    return est_miroir() ? BI.chef.menu : BI.menu[0] != 0;
}

// Ce dont dépend le titre.
static uint32_t biblio_sig_titre(void)
{
    uint32_t h = sig(sig(U.page_sons, biblio_nb_pages()), biblio_premiere_page());
    return sig_texte(h, est_miroir() ? BI.chef.texte : BI.cherche);
}

// Le texte de la ligne du nom, la vue ouverte : la recherche, sinon les préréglages ou la carte, et leur page. La recherche se raccourcit
// pour tenir avec le chevron.
static void biblio_titre(char t[64])
{
    const int de = biblio_premiere_page(), n = biblio_nb_pages();
    const int page = borner(U.page_sons - de, 0, n - 1) + 1;
    if (biblio_cherche())
    {
        char c[NOM_MAX + 8];
        snprintf(c, sizeof(c), "%s", est_miroir() ? BI.chef.texte : BI.cherche);
        for (int k = NOM_MAX;; k--)
        {
            snprintf(t, 64, "%s · %d/%d", c, page, n);
            if (k < 2 || largeur_mot(MOT_10, t) <= PX(105))
                break;
            court(c, sizeof(c), c, k);
        }
    }
    else if (U.page_sons < pages_usine())
        snprintf(t, 64, "%s %d/%d", dire("Sons"), page, n);
    else
    {
        const int cartes = nb_pages_sons() - pages_usine(), c = borner(U.page_sons - pages_usine(), 0, cartes - 1) + 1;
        if (cartes > 1)
            snprintf(t, 64, "%s %d/%d", dire("Carte"), c, cartes);
        else
            snprintf(t, 64, "%s", dire("Carte"));
    }
}

// La place du son que le ciel montre : celui du panneau, sinon celui qu'on écoute ; −1 : ni l'un ni l'autre.
static int biblio_montre(void)
{
    if (biblio_panneau_ouvert())
    {
        if (est_miroir())
            return BI.chef.menu_case ? biblio_place(U.page_sons, BI.chef.menu_case - 1) : -1;
        const int r = biblio_rang(BI.menu);
        return r < 0 ? -1 : NB_PREREGLAGES + r;
    }
    if (est_miroir())
        return BI.chef.ecoute && BI.chef.ecoute_case ? biblio_place(U.page_sons, BI.chef.ecoute_case - 1) : -1;
    return biblio_place_ecoutee();
}

// Une action du panneau : son mot, et ce qu'il a à dire. `teinte` : celle du mot (0 : blanc).
static void biblio_action(int id, int cx, int cy, const char *mot_, bool vif, int teinte, bool etoile_, bool pleine, bool attend)
{
    const int x = 4 + cx * 126, y = 80 + cy * 26;
    ajouter(W_BOUTON, id, x, y, 122, 24);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig_texte(sig(sig(sig(sig(sig(f, vif), teinte), etoile_), pleine), attend), mot_)))
        return;
    const vue_t V = place_neuve(BAS, x, y, 122, 24), T = vue_teinte(&V, teinte);
    if (f)
        croix_cadre(&V, x, y, 122, 24);
    const int gris = f || vif ? BLANC : CLAIR;
    if (etoile_)
    {
        const vue_t E = vue_teinte(&V, TEINTES_PISTES[U.piste]);
        etoile(pleine ? &E : &V, PX(x + 11), PX(y + 12), pleine ? BLANC : GRIS_MOT);
    }
    const int w = lib(teinte ? &T : &V, PX(x + 24), PX(y + 9), mot_, gris, GAUCHE);
    if (attend)
        dessous_attend(&V, PX(x + 24), PX(x + 24) + w, PX(y + 19));
}

// Le panneau du •••, à la place des sons (54 à 156) : le nom, qu'on touche pour le refermer, puis ranger.
static void biblio_panneau(void)
{
    const int r = est_miroir() ? -1 : biblio_rang(BI.menu);
    const int i = est_miroir() ? BI.chef.menu_case - 1 : -1;
    const char *nom = est_miroir() ? (i >= 0 && i < SONS_PAGE ? DU_CHEF.page[i] : "")
                                   : (r >= 0 ? sons_carte[r].entete.nom : "");
    const bool favori = est_miroir() ? BI.chef.menu_favori : r >= 0 && sons_carte[r].etiquette.favori;
    const int e = est_miroir() ? BI.chef.menu_etiquette : r >= 0 ? biblio_etiquette(&sons_carte[r]) : 0;
    ajouter(W_BOUTON, BS_RETOUR, 4, 54, 248, 24);
    const bool f = focus(W_BOUTON, BS_RETOUR);
    if (zone(cle(W_BOUTON, BS_RETOUR), sig_texte(sig(f, 3), nom)))
    {
        const vue_t V = place_neuve(BAS, 4, 54, 248, 24);
        if (f)
            croix_cadre(&V, 4, 54, 248, 24);
        chevron(&V, PX(12), PX(65), -1, CLAIR);
        char t[NOM_MAX + 8];
        snprintf(t, sizeof(t), "%s", nom);
        const int taille = tenir(t, sizeof(t), 222);
        mot(&V, taille, PX(24), PX(60 + (taille == MOT_7)), t, BLANC, GAUCHE);
    }
    biblio_action(BS_FAVORI, 0, 0, dire("Favori"), favori, 0, true, favori, false);
    char et[32], dit[32];
    snprintf(et, sizeof(et), "Étiquette : %s", e ? biblio_nom_etiquette(e) : "aucune");
    dire_tout(dit, sizeof(dit), et);
    biblio_action(BS_ETIQUETTE, 1, 0, dit, false, 0, false, false, false);
    biblio_action(BS_RENOMMER, 0, 1, dire("Renommer"), false, 0, false, false, false);
    biblio_action(BS_DUPLIQUER, 1, 1, dire("Dupliquer"), false, 0, false, false, false);
    const bool sur = U.confirmer == BS_SUPPRIMER && U.confirmer_images > 0;
    biblio_action(BS_SUPPRIMER, 0, 2, dire("Supprimer"), false, sur ? AMBRE : 0, false, false, sur);
}

// Ranger un son

// Sur la DS et la 3DS, écrire sur la carte en jouant ferait décrocher le son.
static bool biblio_carte_libre(void)
{
    if (stockage_vivant || !seq_joue())
        return true;
    message(MSG_ATTENTE, "Arrête la lecture d'abord");
    return false;
}

// Relit la fiche d'un son (son nom, ses marques, sa date) ; faux s'il ne se
// lit plus (elle reste).
static bool biblio_relire(int r)
{
    fiche_lab_t s = sons_carte[r];
    if (!son_fiche(&s))
        return false;
    sons_carte[r] = s;
    return true;
}

// Le favori et l'étiquette (texte) d'un son de la carte.
static void biblio_marquer(const char *fichier, uint8_t favori, const char *etiquette)
{
    if (!biblio_carte_libre())
        return;
    char f[FICHIER_MAX];
    memcpy(f, fichier, FICHIER_MAX);        // (« fichier » peut être dans la liste, qui se range)
    char texte[FSON_ETIQUETTE];
    snprintf(texte, sizeof(texte), "%s", etiquette);
    int r = biblio_rang(f);
    if (r < 0 || !stockage_son_marquer(f, favori, texte))
    {
        message(MSG_ALERTE, "Échec de l'écriture");
        passer(OUPS, dire("Carte"), NULL, 0);
        return;
    }
    biblio_retenir();
    if (!biblio_relire(r))
        fson_etiquette_regler(&sons_carte[r].etiquette, favori, texte);
    biblio_ranger();
    biblio_voir(f);
}

static void biblio_favori(int r)
{
    if (r >= 0)
        biblio_marquer(sons_carte[r].fichier, !sons_carte[r].etiquette.favori, sons_carte[r].etiquette.texte);
}

static void biblio_etiquette_suivante(int r)
{
    if (r < 0)
        return;
    int e = biblio_etiquette(&sons_carte[r]);
    e = e >= NB_ETIQUETTES ? 0 : e + 1;
    biblio_marquer(sons_carte[r].fichier, sons_carte[r].etiquette.favori, e ? ETIQUETTES[e - 1][0] : "");
}

// Le projet suit un fichier renommé (ou, « nouveau » vide, parti) : les deux
// samples de chaque piste et celui de chaque fût. Rien après un nom que des
// zéros : le projet se compare à l'octet.
static int biblio_reporter(const char *ancien, const char *nouveau)
{
    int n = 0;
    bool pistes[NB_PISTES] = { false };
    for (int t = 0; t < NB_PISTES; t++)
    {
        if (!strcasecmp(P->samples[t], ancien))
        {
            memset(P->samples[t], 0, FICHIER_MAX);
            strncpy(P->samples[t], nouveau, FICHIER_MAX - 1);
            pistes[t] = true;
            n++;
        }
        if (!strcasecmp(P->samples2[t], ancien))
        {
            memset(P->samples2[t], 0, FICHIER_MAX);
            strncpy(P->samples2[t], nouveau, FICHIER_MAX - 1);
            n++;
        }
    }
    for (int f = 0; f < NB_FUTS; f++)
        if (!strcasecmp(P->samples_futs[f], ancien))
        {
            futs_nommer(f, nouveau);
            n++;
        }
    if (n)
        U.sans_sample |= samples_accorder(P);
    // Parti : la piste revient à son patch, sans le nuage du fichier.
    for (int t = 0; !nouveau[0] && t < NB_PISTES; t++)
        if (pistes[t])
            grain_donne(t);
    return n;
}

static void biblio_renommer(const char *fichier, const char *nom)
{
    if (!nom[0] || !biblio_carte_libre())
        return;
    int r = biblio_rang(fichier);
    if (r < 0)
        return;
    char ancien[FICHIER_MAX], nouveau[FICHIER_MAX];
    memcpy(ancien, sons_carte[r].fichier, FICHIER_MAX);
    if (!stockage_son_renommer(ancien, nom, nouveau))
    {
        message(MSG_ALERTE, "Échec de l'écriture");
        passer(OUPS, dire("Carte"), NULL, 0);
        return;
    }
    biblio_retenir();
    char propre[NOM_MAX];
    snprintf(propre, sizeof(propre), "%s", nom);
    nom_propre(propre);
    memset(sons_carte[r].fichier, 0, FICHIER_MAX);
    memcpy(sons_carte[r].fichier, nouveau, strlen(nouveau));
    if (!biblio_relire(r))
        snprintf(sons_carte[r].entete.nom, sizeof(sons_carte[r].entete.nom), "%s", propre);
    memcpy(BI.menu, sons_carte[r].fichier, FICHIER_MAX);
    for (int t = 0; t < NB_PISTES; t++)
        if (!strcmp(BI.donne[t], ancien))
            memcpy(BI.donne[t], sons_carte[r].fichier, FICHIER_MAX);
    const int suivis = biblio_reporter(ancien, nouveau);
    biblio_ranger();
    biblio_voir(nouveau);
    // (Les autres projets de la carte, et celui-ci tant qu'il n'est pas
    // enregistré, nomment encore l'ancien fichier.)
    if (suivis && strcasecmp(ancien, nouveau))
        message(MSG_OK, "Renommé : enregistre le projet");
    else
        message(MSG_OK, "Renommé");
}

static void biblio_dupliquer(const char *fichier)
{
    if (!biblio_carte_libre())
        return;
    int r = biblio_rang(fichier);
    if (r < 0)
        return;
    if (nb_sons_carte >= SONS_LAB_MAX)
    {
        message(MSG_ATTENTE, "La liste est pleine");
        return;
    }
    char copie[FICHIER_MAX];
    if (!stockage_son_dupliquer(sons_carte[r].fichier, copie))
    {
        message(MSG_ALERTE, "Échec de l'écriture");
        passer(OUPS, dire("Carte"), NULL, 0);
        return;
    }
    biblio_retenir();
    fiche_lab_t s = sons_carte[r];
    memset(s.fichier, 0, FICHIER_MAX);
    memcpy(s.fichier, copie, strlen(copie));
    sons_carte[nb_sons_carte] = s;
    biblio_relire(nb_sons_carte);
    nb_sons_carte++;
    BI.menu[0] = 0;
    biblio_ranger();
    biblio_voir(copie);
    message(MSG_OK, "Copié");
    passer(COPIE, dire("Son"), NULL, 0);
}

static void biblio_supprimer(const char *fichier)
{
    if (!biblio_carte_libre())
        return;
    int r = biblio_rang(fichier);
    if (r < 0 || !confirmer(BS_SUPPRIMER, "Supprimer de la carte ? Appuie encore"))
        return;
    char parti[FICHIER_MAX];
    memcpy(parti, sons_carte[r].fichier, FICHIER_MAX);
    biblio_oublier_ecoute();
    if (!stockage_son_supprimer(parti))
    {
        message(MSG_ALERTE, "Échec de la suppression");
        passer(OUPS, dire("Carte"), NULL, 0);
        return;
    }
    biblio_retenir();
    memmove(&sons_carte[r], &sons_carte[r + 1], (size_t)(nb_sons_carte - r - 1) * sizeof(sons_carte[0]));
    nb_sons_carte--;
    BI.menu[0] = 0;
    biblio_reporter(parti, "");
    biblio_ranger();
    message(MSG_OK, "Son supprimé");
    passer(BALAI, dire("Son"), NULL, 0);
}

// Mes champs : aucun.
static void biblio_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int biblio_origine(int id, int mn)
{
    return mn;
}

static int biblio_lire(int id)
{
    return 0;
}

static void biblio_ecrire(int id, int v)
{
}

static const char *biblio_nom(int id)
{
    return "";
}

static void biblio_texte(int id, int v, char *b)
{
}

static uint32_t biblio_sig(int id)
{
    return 0;
}

// La vue rouverte après le clavier, à la page du son « fichier ».
static void biblio_revenir(const char *fichier)
{
    changer_page(PAGE_SON);
    *vue_des_sons() = true;
    biblio_voir(fichier);
}

// Mes boutons.
static void biblio_appuyer(int id)
{
    if (id >= BS_ETOILE && id < BS_PLUS + SONS_PAGE)
    {
        const int i = (id - BS_ETOILE) % SONS_PAGE;
        const int k = biblio_place(U.page_sons, i) - NB_PREREGLAGES;
        if (k < 0)
            return;
        if (id < BS_PLUS)
            biblio_favori(k);
        else
        {
            biblio_oublier_ecoute();
            memcpy(BI.menu, sons_carte[k].fichier, FICHIER_MAX);
        }
        return;
    }
    switch (id)
    {
        case BS_TRI:
        {
            const int r = biblio_rang(BI.menu);
            char f[FICHIER_MAX] = "";
            if (r >= 0)
                memcpy(f, sons_carte[r].fichier, FICHIER_MAX);
            BI.tri = !BI.tri;
            biblio_reordonner();
            biblio_voir(f);
            break;
        }
        case BS_CHERCHER:
            if (BI.cherche[0])
            {
                BI.cherche[0] = 0;
                biblio_reordonner();
                page_du_son();
            }
            else
            {
                ouvrir_clavier(BS_CHERCHER);
                U.nom_edite[0] = 0;
            }
            break;
        case BS_PREC:
        case BS_SUIV:
        {
            const int de = biblio_premiere_page(), n = biblio_nb_pages();
            const int sens = id == BS_SUIV ? 1 : -1;
            U.page_sons = de + (borner(U.page_sons - de, 0, n - 1) + sens + n) % n;
            break;
        }
        case BS_RETOUR:
            biblio_voir(BI.menu);
            BI.menu[0] = 0;
            break;
        case BS_FAVORI:
            biblio_favori(biblio_rang(BI.menu));
            break;
        case BS_ETIQUETTE:
            biblio_etiquette_suivante(biblio_rang(BI.menu));
            break;
        case BS_RENOMMER:
        {
            const int r = biblio_rang(BI.menu);
            if (r < 0 || !biblio_carte_libre())
                break;
            ouvrir_clavier(BS_RENOMMER);
            snprintf(U.nom_edite, NOM_MAX, "%s", sons_carte[r].entete.nom);
            break;
        }
        case BS_DUPLIQUER:
            biblio_dupliquer(BI.menu);
            break;
        case BS_SUPPRIMER:
            biblio_supprimer(BI.menu);
            break;
        default:
            break;
    }
}

static const char *biblio_clavier(int but, int moment)
{
    if (moment == CLAVIER_TITRE)
        return but == BS_CHERCHER ? "Chercher" : "Renommer";
    char f[FICHIER_MAX];
    memcpy(f, BI.menu, FICHIER_MAX);
    if (but == BS_RENOMMER)
    {
        if (moment == CLAVIER_VALIDE)
        {
            biblio_renommer(f, U.nom_edite);
            memcpy(f, BI.menu, FICHIER_MAX);
        }
        biblio_revenir(f);
        memcpy(BI.menu, f, FICHIER_MAX);        // le panneau reste ouvert
        return "";
    }
    if (moment == CLAVIER_VALIDE)
    {
        snprintf(BI.cherche, sizeof(BI.cherche), "%s", U.nom_edite);
        biblio_reordonner();
        if (BI.cherche[0] && !BI.nb_trouves)
        {
            message(MSG_ATTENTE, "Aucun son du Lab ne correspond");
            BI.cherche[0] = 0;
            biblio_reordonner();
        }
    }
    biblio_revenir("");
    if (BI.cherche[0])
        U.page_sons = pages_usine();
    else
        page_du_son();
    return "";
}

static void biblio_lacher(void)
{
    biblio_lacher_note();
}

// La vue des sons est là, ou le clavier qu'elle a ouvert.
static bool biblio_vivante(void)
{
    return (U.page == PAGE_SON && vue_ouverte())
           || (U.page == PAGE_CLAVIER && lot_du_bouton(U.clavier_but) == LOT_BIBLIO);
}

// Ce qui n'a plus lieu d'être : l'écoute d'une autre piste, d'une vue fermée
// ou d'un projet dont les samples ont changé ; la recherche et le panneau d'une
// vue fermée, ou d'un son parti.
static void biblio_veiller(void)
{
    if (BI.ecoute
        && (!(U.page == PAGE_SON && vue_ouverte()) || batterie_choisie() || piste_son() != BI.piste
            || samples_version() != BI.version))
        biblio_oublier_ecoute();
    if (!biblio_vivante())
    {
        if (BI.cherche[0])
        {
            BI.cherche[0] = 0;
            biblio_reordonner();
        }
        BI.menu[0] = 0;
    }
    // Pendant une recherche, la vue reste sur les pages des résultats.
    if (BI.cherche[0] && U.page == PAGE_SON)
        U.page_sons = borner(U.page_sons, biblio_premiere_page(), biblio_premiere_page() + biblio_nb_pages() - 1);
    // Le panneau se ferme quand son son n'est plus sur la page (‹ › tournées, supprimé).
    if (BI.menu[0] && U.page == PAGE_SON && biblio_case_de(U.page_sons, BI.menu) < 0)
        BI.menu[0] = 0;
}

static void biblio_tache(int moment)
{
    if (moment == TACHE_INIT)
    {
        // (La mémoire de l'essai précédent se rend ; le synthé est neuf.)
        for (int z = 0; z < SAMPLE_ZONES_MAX; z++)
            free(BI.ech[z]);
        memset(&BI, 0, sizeof(BI));
        BI.note = -1;
        biblio_ranger();
        return;
    }
    if (est_miroir())
        return;
    biblio_veiller();
}

// Ma zone de la vue du miroir (64 octets) :
//   0         bits : tri par date, recherche, un son écouté, panneau ⋯ ouvert
//   1         la case écoutée + 1 (0 : pas sur la page)
//   2         les sons de la carte visibles (recherche)
//   3         la case du son du panneau + 1
//   4         son favori (bit 0) et son étiquette (bits 1 à 4)
//   5         le type du sample de la piste choisie (FSON_TYPE_… + 1, 0 : aucun)
//   8 à 15    le favori et l'étiquette de chaque case de la page
//   16 à 39   le texte cherché
//   40 à 47   le type de chaque case de la page
// (La case qui porte l'étoile et le ⋯ : celle du son écouté, sinon celle du son de la piste.)
#define VB_TYPES (16 + NOM_MAX)
_Static_assert(VB_TYPES + SONS_PAGE <= VUE_BIBLIO && SONS_PAGE <= 8, "la vue des sons dans la vue du miroir");

static void biblio_vue_ecrire(uint8_t *v)
{
    const int menu = biblio_rang(BI.menu);
    v[0] = (uint8_t)(BI.tri | (BI.cherche[0] != 0) << 1 | BI.ecoute << 2 | (menu >= 0) << 3);
    v[2] = (uint8_t)BI.nb_trouves;
    v[5] = (uint8_t)biblio_type_piste();
    memcpy(v + 16, BI.cherche, NOM_MAX);
    if (menu >= 0)
        v[4] = (uint8_t)((sons_carte[menu].etiquette.favori != 0) | biblio_etiquette(&sons_carte[menu]) << 1);
    if (!U.sons_ouverts && !U.sons_fut)
        return;
    const int e = biblio_place_ecoutee();
    for (int i = 0; i < SONS_PAGE; i++)
    {
        const int k = biblio_place(U.page_sons, i);
        if (k < 0)
            continue;
        if (k == e)
            v[1] = (uint8_t)(i + 1);
        if (k < NB_PREREGLAGES)
            continue;
        const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
        v[8 + i] = (uint8_t)((s->etiquette.favori ? 0x80 : 0) | biblio_etiquette(s));
        v[VB_TYPES + i] = s->type;
        if (k - NB_PREREGLAGES == menu)
            v[3] = (uint8_t)(i + 1);
    }
}

static void biblio_vue_lire(const uint8_t *v)
{
    BI.chef.tri = v[0] & 1;
    BI.chef.cherche = v[0] >> 1 & 1;
    BI.chef.ecoute = v[0] >> 2 & 1;
    BI.chef.menu = v[0] >> 3 & 1;
    BI.chef.ecoute_case = (uint8_t)borner(v[1], 0, SONS_PAGE);
    BI.chef.nb_visibles = v[2];
    BI.chef.menu_case = (uint8_t)borner(v[3], 0, SONS_PAGE);
    BI.chef.menu_favori = v[4] & 1;
    BI.chef.menu_etiquette = (uint8_t)borner(v[4] >> 1 & 15, 0, ETIQUETTE_AUTRE);
    BI.chef.type_piste = (uint8_t)borner(v[5], 0, FSON_NB_TYPES);
    for (int i = 0; i < SONS_PAGE; i++)
    {
        BI.chef.cases[i] = (uint8_t)((v[8 + i] & 0x80) | borner(v[8 + i] & 0x7F, 0, ETIQUETTE_AUTRE));
        BI.chef.types[i] = (uint8_t)borner(v[VB_TYPES + i], 0, FSON_NB_TYPES);
    }
    texte_recu(BI.chef.texte, v + 16, NOM_MAX);
}
