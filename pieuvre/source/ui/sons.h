// TakoTakt avec la pieuvre. Les sons qu'une piste peut prendre : les préréglages, ceux de la carte, le sample qu'elle joue ; en donner un.
// Ce qu'on en montre est dans page_sons.h, page_son.h et page_sample.h.

// Les sons qu'une piste peut prendre, chacun à sa place : les préréglages (de
// 0 à NB_PREREGLAGES − 1), puis ceux de la carte (la famille Carte : les .son
// faits dans TakoTakt Lab), lus au démarrage et, sur l'iPhone, relus chaque
// fois que la vue des sons s'ouvre (stockage_vivant). Les réglages d'un patch de la carte sont gardés avec la
// liste : le choisir, ou reconnaître celui d'une piste, ne lit rien.
#define SONS_PAGE 8         // la vue des sons : huit par page
static fiche_lab_t sons_carte[SONS_LAB_MAX];
static int nb_sons_carte;
static bool sons_refuses[SONS_LAB_MAX];     // un sample qui ne se lit pas : ‹ › le passent

// Un miroir montre la liste du chef, pas celle de sa propre carte : ce que
// son écran en dit arrive par la vue (vue_lire).
static struct
{
    int nb;                             // les sons de sa carte
    bool pas_de_carte;
    uint8_t samples;                    // la page montrée : ceux qui sont des samples (bits)
    char page[SONS_PAGE][NOM_MAX];      // et ses noms
    int place[NB_PISTES];               // le son de chaque piste, tel quel (−1 : retouché)
    char piste[NB_PISTES][NOM_MAX];     // son nom, s'il vient de la carte
    sample_vu_t sample;                 // celui de la piste choisie
} DU_CHEF;

static bool est_miroir(void)
{
    return seq_role() == ENS_MIROIR;
}

static int nb_sons_lab(void)
{
    return est_miroir() ? DU_CHEF.nb : nb_sons_carte;
}

// Les pages de la vue des sons : les préréglages, puis la carte, qui en a
// toujours une (vide, elle dit où ranger les sons).
static int pages_usine(void)
{
    return (NB_PREREGLAGES + SONS_PAGE - 1) / SONS_PAGE;
}

static int nb_pages_sons(void)
{
    int n = (nb_sons_lab() + SONS_PAGE - 1) / SONS_PAGE;
    return pages_usine() + (n ? n : 1);
}

// Elle s'ouvre pour une piste du synthé ou pour le fût choisi (lot_futs.h),
// chacun la sienne : la batterie choisie garde sa page tant qu'on n'ouvre
// pas celle du fût, et la vue d'une piste revient avec elle.
static bool *vue_des_sons(void)
{
    return batterie_choisie() ? &U.sons_fut : &U.sons_ouverts;
}

static bool vue_ouverte(void)
{
    return *vue_des_sons() && (!batterie_choisie() || futs_vue());
}

// Les places d'avant la carte : pour un fût, ses sons au choix (batterie.h).
static int nb_usine(void)
{
    return batterie_choisie() ? batterie_rang(U.fut, nb_modeles_fut(U.fut)) : NB_PREREGLAGES;
}

// Sa première page : pour un fût, celle de ses sons à lui (ses modèles), qui
// prennent la place des derniers préréglages (il y en a plus : essais.c le
// vérifie) ; la carte garde les siennes.
static int premiere_page_sons(void)
{
    return batterie_choisie() ? pages_usine() - (nb_usine() + SONS_PAGE - 1) / SONS_PAGE : 0;
}

// La place du son i de la page, −1 s'il n'y en a pas ; et la page d'une place.
// (La batterie choisie, une place d'avant la carte est un modèle du fût.)
static int place_dans_page(int page, int i)
{
    const int u = pages_usine() * SONS_PAGE;
    int k = page * SONS_PAGE + i;
    if (k >= u)
        return k - u < nb_sons_lab() ? NB_PREREGLAGES + k - u : -1;
    k -= premiere_page_sons() * SONS_PAGE;
    return batterie_choisie() ? batterie_au_rang(U.fut, k) : k < nb_usine() ? k : -1;
}

static int page_de_place(int k)
{
    if (k >= NB_PREREGLAGES)
        return pages_usine() + (k - NB_PREREGLAGES) / SONS_PAGE;
    return premiere_page_sons() + (batterie_choisie() ? batterie_rang(U.fut, k) : k) / SONS_PAGE;
}

// Le nom d'un modèle tel que l'écran l'écrit, et celui d'une place d'avant la carte.
static const char *dire_modele(int f, int m)
{
    return dire_pour(NOMS_MODELES[f][borner(m, 0, nb_modeles_fut(f) - 1)], "fût");
}

static const char *dire_usine(int k)
{
    return batterie_choisie() ? dire_modele(U.fut, k) : dire(PREREGLAGES[k].nom);
}

// Les réglages du son à cette place ; NULL pour un sample (les siens sont dans
// son fichier : donner_sample).
static const patch_t *patch_de_place(int k)
{
    if (k < NB_PREREGLAGES)
        return &PREREGLAGES[k].patch;
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    return s->entete.forme == FSON_PATCH ? &s->patch : NULL;
}

// La place du sample de ce fichier, −1 s'il n'est pas dans la liste. (La carte
// ne distingue pas Aurora d'aurora.)
static int place_du_sample(const char *fichier)
{
    for (int i = 0; i < nb_sons_carte; i++)
        if (sons_carte[i].entete.forme == FSON_SAMPLE && !strcasecmp(sons_carte[i].fichier, fichier))
            return NB_PREREGLAGES + i;
    return -1;
}

// Une piste le joue déjà : le donner ne coûte aucune place.
static bool sample_charge(const char *fichier)
{
    for (int t = 0; t < NB_PISTES; t++)
        if (samples_etat(t) == SAMPLE_PRET && !strcasecmp(P->samples[t], fichier))
            return true;
    return false;
}

// Ce son peut devenir celui de la piste : ‹ ›, L tenu et la case Sample
// s'arrêtent à ceux-là. Pas à un sample trop lourd pour ce qui reste, ni à un
// fichier qui ne s'est pas lu ; touchés dans la vue, ceux-là disent pourquoi.
static bool se_choisit(int k)
{
    if (patch_de_place(k))
        return true;
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    return !sons_refuses[k - NB_PREREGLAGES]
           && (s->entete.poids <= samples_reste(piste_son()) || sample_charge(s->fichier));
}

// Ce que joue chaque piste, cherché une fois par changement de son : sa
// place (−1 : retouché) et, son volume, son pano et son écho à part (ils se
// règlent au mixage), le préréglage et le patch de la carte les plus proches.
// Une piste à sample se reconnaît à son fichier : ses réglages ne sont que ce
// qui le joue, il garde son nom quand on les change.
static struct
{
    bool su;
    patch_t patch;
    char fichier[FICHIER_MAX];
    int donne;                  // la dernière place donnée à la piste, + 1
    uint32_t ecran, change;     // l'écran où on l'a déjà cherché (dessin_n) ; combien de fois il a changé
    int exact, usine, lab;
} SU[NB_PISTES];

static bool pareil_au_mixage_pres(const uint8_t *p, const uint8_t *q)
{
    for (int k = 0; k < NB_PARAMS; k++)
        if (k != P_VOLUME && k != P_PAN && k != P_ECHO && p[k] != q[k])
            return false;
    return true;
}

static void chercher_son(int t)
{
    // (pendant qu'un écran se dessine, rien ne change plus : une fois suffit)
    if (SU[t].su && dessin_n && SU[t].ecran == dessin_n)
        return;
    SU[t].ecran = dessin_n;
    const patch_t *p = &P->pistes[t].patch;
    if (SU[t].su && !memcmp(&SU[t].patch, p, sizeof(patch_t)) && !strcmp(SU[t].fichier, P->samples[t]))
        return;
    SU[t].su = true;
    SU[t].change++;
    SU[t].patch = *p;
    memcpy(SU[t].fichier, P->samples[t], FICHIER_MAX);
    SU[t].exact = SU[t].usine = SU[t].lab = -1;
    if (a_sample(t))
    {
        SU[t].exact = place_du_sample(P->samples[t]);
        return;
    }
    for (int k = NB_PREREGLAGES + nb_sons_carte - 1; k >= 0; k--)
    {
        const patch_t *q = patch_de_place(k);
        if (!q || !pareil_au_mixage_pres(p->p, q->p))
            continue;
        if (k < NB_PREREGLAGES)
            SU[t].usine = k;
        else
            SU[t].lab = k;
        // Le même son deux fois (un préréglage enregistré tel quel dans le
        // Lab) : celui qu'on a donné, sinon le premier.
        if ((SU[t].exact < 0 || SU[t].exact != SU[t].donne - 1) && !memcmp(p, q, sizeof(patch_t)))
            SU[t].exact = k;
    }
}

// La place du son d'une piste, −1 s'il est retouché (ou un sample qui n'est pas
// sur la carte).
static int son_de(int t)
{
    if (est_miroir())
        return DU_CHEF.place[t];
    chercher_son(t);
    return SU[t].exact;
}

static int son_courant(void)
{
    return son_de(piste_son());
}

// Le nom du son d'une piste : le sien tel quel, ou celui dont seul le mixage
// diffère ; NULL s'il est retouché. D'un sample absent de la carte, son fichier.
static const char *nom_son_de(int t)
{
    int k = son_de(t);
    if (est_miroir() && (k >= NB_PREREGLAGES || (k < 0 && DU_CHEF.piste[t][0])))
        return DU_CHEF.piste[t];
    if (k < 0 && a_sample(t))
        return P->samples[t];
    if (k < 0)
    {
        chercher_son(t);
        k = SU[t].usine >= 0 || est_miroir() ? SU[t].usine : SU[t].lab;
    }
    if (k < 0)
        return NULL;
    return k < NB_PREREGLAGES ? PREREGLAGES[k].nom : sons_carte[k - NB_PREREGLAGES].entete.nom;
}

// Ce nom tel que l'écran l'écrit : ceux d'usine en anglais, ceux de la carte tels quels.
static const char *nom_son_ecran(int t)
{
    const int k = son_de(t);
    const char *nom = nom_son_de(t);
    if (!nom)
        return dire("Modifié");
    return a_sample(t) || k >= NB_PREREGLAGES || (est_miroir() && nom == DU_CHEF.piste[t]) ? nom : dire(nom);
}

// Le sample de la piste choisie, relevé quand il change : son onde se lit dans
// ses échantillons, 64 par colonne (3 520 en tout, moins d'une milliseconde).
static struct
{
    bool su;
    char fichier[FICHIER_MAX];
    sample_t sample;
    sample_vu_t vu;
} SV;

static void relever_onde(const sample_t *s, sample_vu_t *v)
{
    // La zone du Do du milieu : celle qu'on joue le plus souvent.
    const sample_zone_t *z = &s->zones[sample_zone_de(s, 60)];
    const uint32_t trames = z->tete + z->boucle;
    int crete[ONDE_L], haut = 1;
    for (int i = 0; i < ONDE_L; i++)
    {
        uint32_t de = (uint32_t)((uint64_t)trames * (unsigned)i / ONDE_L);
        uint32_t a = (uint32_t)((uint64_t)trames * (unsigned)(i + 1) / ONDE_L);
        uint32_t saut = ((a - de) / 64) | 1;    // impair : jamais au pas d'une onde courte
        crete[i] = 0;
        for (uint32_t k = de; k < a; k += saut)
            for (int cote = 0; cote < s->canaux; cote++)
            {
                int x = abs(z->ech[k * s->canaux + (unsigned)cote]);
                crete[i] = x > crete[i] ? x : crete[i];
            }
        haut = crete[i] > haut ? crete[i] : haut;
    }
    for (int i = 0; i < ONDE_L; i++)
        v->onde[i] = (uint8_t)((crete[i] * ONDE_MAX + haut / 2) / haut);
    if (!z->boucle)
        return;
    v->debut = (uint8_t)((uint64_t)z->tete * ONDE_L / trames);
    uint64_t ms = (uint64_t)z->boucle * 1000 / s->frequence;
    v->boucle = ms > 65535 ? 65535 : ms < 1 ? 1 : (uint16_t)ms;
}

static const sample_vu_t *sample_vu(void)
{
    if (est_miroir())
        return &DU_CHEF.sample;
    int t = piste_son();
    const sample_t *s = samples_lire(t);
    int etat = samples_etat(t);
    if (SV.su && SV.vu.etat == etat && !strcmp(SV.fichier, P->samples[t])
        && (!s || !memcmp(&SV.sample, s, sizeof(sample_t))))
        return &SV.vu;
    SV.su = true;
    memcpy(SV.fichier, P->samples[t], FICHIER_MAX);
    memset(&SV.vu, 0, sizeof(SV.vu));
    sample_vu_t *v = &SV.vu;
    v->etat = (uint8_t)etat;
    v->debut = ONDE_L;
    for (int i = 0, k = place_du_sample(P->samples[t]); i < nb_sons_carte; i++)
        if (sons_carte[i].entete.forme == FSON_SAMPLE)
        {
            v->nb++;
            if (NB_PREREGLAGES + i == k)
            {
                v->rang = v->nb;
                v->ko = (uint16_t)(sons_carte[i].entete.poids / 1000 > 65535 ? 65535 : sons_carte[i].entete.poids / 1000);
            }
        }
    if (s)
    {
        memcpy(&SV.sample, s, sizeof(sample_t));
        v->ko = (uint16_t)(sample_octets(s) / 1000);
        v->zones = s->nb_zones;
        v->grave = s->zones[0].racine;
        v->aigu = s->zones[s->nb_zones - 1].racine;
        relever_onde(s, v);
    }
    return v;
}

// « 654 Ko », « 1 024 Ko »
static const char *texte_ko(uint32_t ko, char b[16])
{
    if (ko < 1000)
        snprintf(b, 16, "%u Ko", (unsigned)ko);
    else
        snprintf(b, 16, "%u %03u Ko", (unsigned)(ko / 1000), (unsigned)(ko % 1000));
    return b;
}

static void biblio_retenir(void);       // l'ordre de la liste (lot_sons.h)
static void biblio_ranger(void);

static void lister_sons(void (*entre)(void))
{
    biblio_retenir();
    memset(sons_refuses, 0, sizeof(sons_refuses));
    SV.su = false;
    nb_sons_carte = stockage_lister_sons(sons_carte, SONS_LAB_MAX, entre);
    for (int t = 0; t < NB_PISTES; t++)
        SU[t].su = false;
    biblio_ranger();
}

// Les familles des préréglages : synthe.c les range ainsi, chacune à partir
// du préréglage nommé ici. Une de plus après elles : la carte.
static const char *const FAMILLES[][2] =
{
    { "Pad chaud", "Nappe" }, { "Basse ronde", "Basse" }, { "Pluck", "Clavier" }, { "Stab quinte", "Stab" },
    { "Lead carré", "Solo" }, { "Chœur ah", "Voix" }, { "Verre", "Cloche" }, { "Kick", "Percu." },
    { "Oiseau", "Bruitage" }, { "Bourdon", "Texture" },
};
#define FAMILLE_CARTE ((int)(sizeof(FAMILLES) / sizeof(FAMILLES[0])))
#define NB_FAMILLES (FAMILLE_CARTE + 1)

// Le premier son de la famille f qui se choisit ; −1 s'il n'y en a pas.
static int debut_famille(int f)
{
    if (f == FAMILLE_CARTE)
    {
        for (int k = NB_PREREGLAGES; k < NB_PREREGLAGES + nb_sons_carte; k++)
            if (se_choisit(k))
                return k;
        return -1;
    }
    // (les préréglages ne bougent pas : cherchés une fois, à la première demande ; 0 : pas encore, 1 : absent)
    static int16_t DEBUTS[FAMILLE_CARTE];
    if (!DEBUTS[f])
    {
        const int k = prereglage_nomme(FAMILLES[f][0]);
        DEBUTS[f] = (int16_t)(strcmp(PREREGLAGES[k].nom, FAMILLES[f][0]) ? 1 : k + 2);
    }
    return DEBUTS[f] - 2;
}

// La famille du son à la place p : la dernière qui commence avant lui (−1 : aucune).
static int famille_de(int p)
{
    if (p >= NB_PREREGLAGES)
        return FAMILLE_CARTE;
    int f = -1;
    for (int i = 0; i < FAMILLE_CARTE; i++)
    {
        int k = debut_famille(i);
        if (k >= 0 && k <= p)
            f = i;
    }
    return f;
}

static const char *famille(int p)
{
    int i = famille_de(p);
    if (i == FAMILLE_CARTE)
        return "Carte";
    const char *f = i >= 0 ? FAMILLES[i][1] : "";
    // « Basse ronde · Basse » : la famille est déjà dans le nom.
    return strncmp(PREREGLAGES[p].nom, f, strlen(f)) ? f : "";
}

// L tenu + ‹ › : le premier son de la famille d'avant ou d'après (sens −1 ou
// 1). D'un son retouché, › mène à la première, ‹ à la dernière.
static int saut_de_famille(int p, int sens)
{
    int f = p >= 0 ? famille_de(p) : -1;
    if (f < 0)
        f = sens > 0 ? -1 : NB_FAMILLES;
    for (int n = 0; n < NB_FAMILLES; n++)
    {
        f = (f + sens + NB_FAMILLES) % NB_FAMILLES;
        if (debut_famille(f) >= 0)
            return debut_famille(f);
    }
    return p >= 0 ? p : 0;
}

// ‹ › : le son d'avant ou d'après qui se choisit.
static int son_voisin(int p, int sens)
{
    const int n = NB_PREREGLAGES + nb_sons_carte;
    if (p < 0)
        p = sens > 0 ? -1 : 0;
    do
        p = (p + sens + n) % n;
    while (!se_choisit(p));
    return p;
}

// La case Sample : le sample d'avant ou d'après de la carte ; −1 s'il n'y en a
// pas d'autre qui se choisisse.
static int sample_voisin(int sens)
{
    int ici = son_courant(), i = ici >= NB_PREREGLAGES ? ici - NB_PREREGLAGES : (sens > 0 ? -1 : 0);
    for (int n = 0; n < nb_sons_carte; n++)
    {
        i = (i + sens + nb_sons_carte) % nb_sons_carte;
        int k = NB_PREREGLAGES + i;
        if (k != ici && !patch_de_place(k) && se_choisit(k))
            return k;
    }
    return -1;
}

// Les réglages gardés avec un sample, dans son fichier.
static bool patch_du_sample(const char *fichier, patch_t *patch)
{
    son_ouvert_t o;
    synthe_garde_fou_passer();      // ouvrir un fichier peut dépasser l'avance du son (samples.c)
    if (!stockage_son_ouvrir(fichier, &o))
        return false;
    fson_lecteur_t l;
    bool ok = fson_ouvrir(&l, stockage_son_lire, &o, o.octets) == FSON_OK && fson_lire_patch(&l, patch) == FSON_OK;
    stockage_son_fermer(&o);
    synthe_garde_fou_passer();
    return ok;
}

// Le sample à la place k devient celui de la piste, avec les réglages de son
// fichier. Lu tout de suite : la note qui suit le joue. Refusé, et dit, s'il
// pèse plus que ce qui reste au projet ou s'il ne se lit pas : la piste garde
// alors ce qu'elle jouait.
static bool donner_sample(int t, int k)
{
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    const bool charge = sample_charge(s->fichier);
    const uint32_t reste = samples_reste(t), ko = s->entete.poids / 1000;
    char a[16], b[16];
    if (!charge && s->entete.poids > reste)
    {
        // (Le même nombre des deux côtés ne se comprendrait pas.)
        message(MSG_ALERTE, "Trop lourd : %s, il en reste %s", texte_ko(ko + (ko == reste / 1000), a),
                texte_ko(reste / 1000, b));
        return false;
    }
    patch_t q;
    char avant[FICHIER_MAX];
    memcpy(avant, P->samples[t], FICHIER_MAX);
    int etat = SAMPLE_ILLISIBLE;
    if (patch_du_sample(s->fichier, &q))
    {
        memset(P->samples[t], 0, FICHIER_MAX);      // rien après son nom : le projet se compare à l'octet
        strcpy(P->samples[t], s->fichier);
        U.sans_sample |= samples_accorder(P);
        etat = samples_etat(t);
    }
    if (etat != SAMPLE_PRET)
    {
        if (strcmp(P->samples[t], avant))
        {
            memcpy(P->samples[t], avant, FICHIER_MAX);
            U.sans_sample |= samples_accorder(P);
        }
        U.sans_sample &= ~(1u << t);
        sons_refuses[k - NB_PREREGLAGES] = true;
        message(MSG_ALERTE, etat == SAMPLE_LOURD ? "Pas assez de mémoire pour ce sample" : "Ce sample ne se lit pas");
        return false;
    }
    // Ce que le Lab n'écoutait pas pour un sample, et qui le mène ici
    // (synthe_sample) : au neutre, pour qu'il sonne comme là-bas.
    q.p[P_DEMITONS] = 24;
    q.p[P_DESACCORD] = 50;
    q.p[P_MIX] = (uint8_t)depart_du_sample(s->type, samples_grain(t), samples_lire(t));
    P->pistes[t].patch = q;
    synthe_patch(t, &q);
    if (!charge)
        message(MSG_OK, "%s chargés, il en reste %s", texte_ko(ko, a),
                texte_ko((SAMPLES_OCTETS_MAX - samples_poids()) / 1000, b));
    return true;
}

// Le son à la place k devient celui de la piste ; faux s'il est refusé.
static bool donner_son(int k)
{
    if (k < 0)
        return false;
    biblio_oublier_ecoute();    // la pré-écoute se défait avant que la piste change
    int t = piste_son();
    const patch_t *q = patch_de_place(k);
    if (!q)
    {
        // Un sample de la carte : le nuage de son fichier vient avec lui
        // (le lot du grain).
        if (!donner_sample(t, k))
            return false;
        grain_donne(t);
        return true;
    }
    *patch_son() = *q;
    SU[t].donne = k + 1;
    SU[t].su = false;
    synthe_patch(t, patch_son());
    if (a_sample(t))
    {
        // Le sample s'en va, et rend sa place.
        memset(P->samples[t], 0, FICHIER_MAX);
        U.sans_sample |= samples_accorder(P);
    }
    grain_donne(t);
    return true;
}

// Un son de la vue des sons touché (i : sa place dans la page ; au stylet, ou
// par A). Rend vrai si la piste le joue désormais : une note le fait alors
// entendre tant que le stylet le tient. La batterie choisie, c'est le fût qui
// prend son sample (lot_futs.h) ; sinon le fragment de la vue des sons peut le
// garder pour lui (la pré-écoute : lot_sons.h).
static bool toucher_son(int i, bool stylet)
{
    int k = biblio_place(U.page_sons, i);
    if (batterie_choisie())
    {
        futs_donner(k);
        return false;
    }
    if (biblio_toucher(k, stylet))
        return false;
    return donner_son(k);
}
