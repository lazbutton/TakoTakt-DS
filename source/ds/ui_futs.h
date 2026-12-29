// TakoTakt DS : la batterie : le sample d'un fût, l'étouffement (fiche E13 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, colonne par panneau_reglages,
// rack et rack_x, bouton, bouton_p, bascule, entete, zone, sous, tx…, message,
// appuyer, changer_page, ouvrir_clavier, est_miroir, sample_vu, donner_son…).
// ui.c n'appelle d'ici que les fonctions ci-dessous, déclarées dans son bloc
// « Les lots du sampler » : leurs signatures ne changent pas, et aucune ne
// manque (une fonction sans objet reste vide). Tout le reste est à toi :
// tes états (un « static struct » ici, pas dans U), tes fonctions.
//
// Ce qui t'est réservé (ui_ids.h) :
//   champs   F_FUTS à F_FUTS + 15
//   boutons  B_FUTS à B_FUTS + 7 ; le premier, B_FUT_SAMPLE, est le bouton « Sample » que ui.c dessine
//   décors   DECOR_LOT(LOT_FUTS, 0 à 49)
//   la vue   VUE_FUTS (32) octets
//
// Ce que tout fragment fournit (futs_…) :
//   futs_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   futs_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   futs_lire(id)         sa valeur.
//   futs_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   futs_nom(id)          son nom, au-dessus de la valeur.
//   futs_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   futs_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   futs_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   futs_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   futs_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   futs_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   futs_vue_ecrire(v), futs_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_FUTS, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_futs de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_futs.h.
//
// Ta place : la page Son de la batterie (page_son_batterie), le fût choisi étant U.fut.
//   futs_segment()         le bouton « Sample » est-il là, à droite du nom du son du fût choisi ? ui.c le dessine ;
//                          touché, il arrive à futs_appuyer(B_FUT_SAMPLE) : ouvre la vue des sons, à la carte.
//   futs_au_sample(fut)    ce fût joue-t-il son sample ? (Le bouton « Sample » est alors allumé.)
//   futs_modele(fut)       un modèle vient d'être touché pour ce fût (choisir_son) : son sample s'en va.
//   futs_champs(ids)       les quatre cases du panneau du timbre : Accord, Déclin et Timbre y sont déjà (tu peux
//                          les remplacer) ; écris la tienne dans ids[3] (l'étouffement), rends 1, sinon 0.
//   futs_vue()             la vue des sons sert-elle au fût ? Vrai : tant qu'elle est ouverte (U.sons_ouverts) sur
//                          la page Son de la batterie, elle prend la place de la page, avec sa ligne (‹, « Sons
//                          1 / 5 », ›), les pages de ses modèles puis celles de la carte ; B, ou le nom, la
//                          referme.
//   futs_place()           la place, dans la liste des sons, de ce que joue le fût choisi : son modèle (avant
//                          NB_PREREGLAGES), ou son sample (place_du_sample(fichier)), −1 s'il n'est pas sur la
//                          carte : la vue s'ouvre à sa page et le montre choisi.
//   futs_donner(k)         le son de la place k touché dans cette vue (k < 0 : une case vide) : un modèle, le
//                          fût le prend (choisir_son) ; s'il est un
//                          sample (patch_de_place(k) == NULL ; sons_carte[k − NB_PREREGLAGES] dit son fichier), le
//                          fût le prend, et tu le fais entendre (seq_frapper) ; sinon dis pourquoi (message).
//                          Vrai s'il l'a pris.
//   futs_nom_sample(fut)   le nom du sample que joue ce fût, NULL s'il joue un modèle : l'écran du haut et Live
//                          disent alors « Kick <ce nom> » (il entre dans leurs signatures). Un miroir n'a pas la
//                          carte du chef : ce nom passe par ta zone de la vue.
//   futs_haut(c)           l'écran du haut de la page Son de la batterie, sous son titre (à partir de y = 37 ;
//                          c : la couleur de la batterie) : vrai si tu l'as dessiné (le fût choisi joue son
//                          sample : son onde, son poids), faux pour laisser la forme et les sons du modèle.

// Mes champs : l'étouffement, et trois cases éteintes, qui prennent la place
// d'Accord, Déclin et Timbre quand le fût joue son sample : ils ne règlent que
// le modèle (futs_champs).
#define F_ETOUFFE F_FUTS
#define F_FUT_ETEINT (F_FUTS + 1)       // 3

// Ce que l'écran dit des samples des fûts : l'état et le nom de chacun, le
// reste du fût choisi. Il tient dans la zone de la vue : un miroir a les
// fichiers que nomme le projet, pas la carte de son chef.
#define ONDE_FUT 38                     // son onde, en colonnes
typedef struct
{
    uint8_t etat[NB_FUTS];              // SAMPLE_…
    uint16_t grandes[NB_FUTS];          // les capitales de son nom (futs_nom)
    uint16_t ko, ms;                    // son poids, sa durée
    int16_t rang;                       // parmi les sons de la carte, −1 : absent
    uint8_t onde[ONDE_FUT];             // sa crête à chaque colonne, de 0 à ONDE_MAX
} futs_vu_t;

static struct
{
    bool su;                            // les samples de cette version sont donnés au synthé
    uint32_t version;
    char dit[NB_FUTS][FICHIER_MAX];     // le sample refusé, déjà dit
    char projet[FICHIER_MAX];           // dans ce projet
    int16_t rang[NB_FUTS];              // le dernier trouvé (futs_rang)
    char nom[NB_FUTS][NOM_MAX];
    futs_vu_t vu, chef;                 // ici ; chez un miroir, celui du chef
    bool onde_sue;                      // vu : ce qui vient des échantillons, pour ce fût et cette version
    int onde_fut;
    uint32_t onde_version;
} FU;
_Static_assert(13 + (ONDE_FUT + 1) / 2 <= VUE_FUTS && SONS_LAB_MAX <= 255 && NB_FUTS == 3, "les fûts dans la vue du miroir");

// Les samples que samples.c a chargés, au synthé ; repris avant que leur
// mémoire soit rendue.
static void futs_retirer(int fut)
{
    synthe_fut_sample(fut, NULL);
}

static void futs_tenir(void)
{
    if (FU.su && FU.version == samples_version())
        return;
    FU.su = true;
    FU.version = samples_version();
    for (int f = 0; f < NB_FUTS; f++)
        synthe_fut_sample(f, samples_fut(f));
}

// Le projet nomme un autre sample pour ce fût ("" : aucun) : lu et donné au
// synthé tout de suite. Des zéros après le nom : le projet se compare à l'octet.
static void futs_nommer(int fut, const char *fichier)
{
    char neuf[FICHIER_MAX] = "";
    snprintf(neuf, sizeof(neuf), "%s", fichier);
    memset(neuf + strlen(neuf), 0, sizeof(neuf) - strlen(neuf));
    memcpy(P->samples_futs[fut], neuf, FICHIER_MAX);
    U.sans_sample |= samples_accorder(P);
    futs_tenir();
}

// Le rang de son fichier parmi les sons de la carte, −1 s'il n'y est pas. La
// liste peut avoir été relue : le rang gardé se vérifie.
static int futs_rang(int fut)
{
    const char *fichier = P->samples_futs[fut];
    int r = FU.rang[fut];
    if (!fichier[0])
        return -1;
    if (r < 0 || r >= nb_sons_carte || sons_carte[r].entete.forme != FSON_SAMPLE
        || strcasecmp(sons_carte[r].fichier, fichier))
    {
        int k = place_du_sample(fichier);
        r = k < 0 ? -1 : k - NB_PREREGLAGES;
        FU.rang[fut] = (int16_t)r;
    }
    return r;
}

// Son nom : celui du fichier (que le miroir a, avec le projet), ses « _ » en
// espaces, et les capitales du nom écrit dedans (un bit par lettre, les seize
// premières). « Kick 808 » est dans kick_808.son.
static char futs_minuscule(char c)
{
    return c >= 'A' && c <= 'Z' ? (char)(c - 'A' + 'a') : c;
}

static uint16_t futs_capitales(int fut)
{
    const char *fichier = P->samples_futs[fut];
    int r = futs_rang(fut);
    const char *nom = r < 0 ? "" : sons_carte[r].entete.nom;
    uint16_t bits = 0;
    for (int i = 0; i < 16 && nom[i] && fichier[i]; i++)
    {
        if (fichier[i] == '_')
            continue;
        if (futs_minuscule(nom[i]) != futs_minuscule(fichier[i]))
            return i ? bits : 1;        // un accent : la suite ne tombe plus en face
        bits |= (uint16_t)((nom[i] != futs_minuscule(nom[i])) << i);
    }
    return nom[0] ? bits : 1;
}

static const futs_vu_t *futs_vu(void)
{
    if (est_miroir())
        return &FU.chef;
    futs_vu_t *v = &FU.vu;
    for (int f = 0; f < NB_FUTS; f++)
    {
        v->etat[f] = (uint8_t)samples_etat(SAMPLES_FUT + f);
        v->grandes[f] = futs_capitales(f);
    }
    const int f = U.fut;
    v->rang = (int16_t)futs_rang(f);
    if (FU.onde_sue && FU.onde_fut == f && FU.onde_version == samples_version())
        return v;
    FU.onde_sue = true;
    FU.onde_fut = f;
    FU.onde_version = samples_version();
    v->ko = v->ms = 0;
    memset(v->onde, 0, sizeof(v->onde));
    const sample_t *s = samples_fut(f);
    if (!s)
        return v;
    const sample_zone_t *z = &s->zones[0];
    const uint32_t trames = z->tete + z->boucle;
    v->ko = (uint16_t)borner((int)(sample_octets(s) / 1000), 1, 65535);
    v->ms = (uint16_t)borner((int)((uint64_t)trames * 1000 / s->frequence), 1, 65535);
    // Son onde : 64 trames par colonne, comme celle d'une piste (relever_onde).
    int crete[ONDE_FUT], haut = 1;
    for (int i = 0; i < ONDE_FUT; i++)
    {
        uint32_t de = (uint32_t)((uint64_t)trames * (unsigned)i / ONDE_FUT);
        uint32_t a = (uint32_t)((uint64_t)trames * (unsigned)(i + 1) / ONDE_FUT);
        uint32_t saut = ((a - de) / 64) | 1;
        crete[i] = 0;
        for (uint32_t k = de; k < a; k += saut)
            for (int cote = 0; cote < s->canaux; cote++)
            {
                int x = abs(z->ech[k * s->canaux + (unsigned)cote]);
                crete[i] = x > crete[i] ? x : crete[i];
            }
        haut = crete[i] > haut ? crete[i] : haut;
    }
    for (int i = 0; i < ONDE_FUT; i++)
        v->onde[i] = (uint8_t)((crete[i] * ONDE_MAX + haut / 2) / haut);
    return v;
}

// Mes champs.
static void futs_bornes(int id, int *mn, int *mx, int *grand)
{
    if (id == F_ETOUFFE)
        *mx = ETOUFFE_MAX;
}

static int futs_origine(int id, int mn)
{
    return mn;
}

static int futs_lire(int id)
{
    return id == F_ETOUFFE ? P->etouffe[U.fut] : 0;
}

static void futs_ecrire(int id, int v)
{
    if (id != F_ETOUFFE)
        return;
    P->etouffe[U.fut] = (uint8_t)v;
    seq_appliquer();
}

static const char *futs_nom(int id)
{
    if (id >= F_FUT_ETEINT && id < F_FUT_ETEINT + 3)
        return champ_nom(F_SON + id - F_FUT_ETEINT);
    return "Étouffe";
}

static void futs_texte(int id, int v, char *b)
{
    if (v)
        sprintf(b, "Gr. %d", v);
    else
        strcpy(b, "Non");
}

static uint32_t futs_sig(int id)
{
    return 0;
}

// « Sample » : la vue des sons, à la page du sien, sinon à la première de la
// carte (le nom du son, lui, l'ouvre à la page de ce que joue le fût).
static void futs_appuyer(int id)
{
    if (id != B_FUT_SAMPLE)
        return;
    appuyer(B_SONS);
    if (vue_ouverte() && U.page_sons < pages_usine())
        U.page_sons = pages_usine();
}

static const char *futs_clavier(int but, int moment)
{
    return "";
}

static void futs_lacher(void)
{
}

// Un sample refusé se dit une fois par projet : après le logo, et une fois lu
// le message d'avant (celui des pistes, le projet ouvert).
static void futs_dire(void)
{
    if (strcmp(FU.projet, C->fichier))
    {
        memcpy(FU.projet, C->fichier, FICHIER_MAX);
        memset(FU.dit, 0, sizeof(FU.dit));
    }
    if (U.accueil > 0 || U.message_images > 0)
        return;
    int nb = 0, lui = 0;
    for (int f = 0; f < NB_FUTS; f++)
    {
        if (samples_etat(SAMPLES_FUT + f) <= SAMPLE_PRET)
            FU.dit[f][0] = 0;
        else if (strcmp(FU.dit[f], P->samples_futs[f]))
        {
            memcpy(FU.dit[f], P->samples_futs[f], FICHIER_MAX);
            nb++;
            lui = f;
        }
    }
    int etat = samples_etat(SAMPLES_FUT + lui);
    if (nb > 1)
        message(MSG_ALERTE, "%d fûts sans leur sample", nb);
    else if (nb)
        message(MSG_ALERTE, "%s : sample %s", NOMS_FUTS[lui],
                etat == SAMPLE_ABSENT ? "absent de la carte" : etat == SAMPLE_LOURD ? "trop lourd" : "illisible");
}

static void futs_tache(int moment)
{
    if (moment == TACHE_INIT)
    {
        memset(&FU, 0, sizeof(FU));
        samples_fut_retire = futs_retirer;
    }
    else if (moment == TACHE_DEBUT)
    {
        futs_tenir();
        futs_dire();
    }
}

// Ma zone de la vue du miroir :
//   0, 1      l'état de chaque fût, sur 3 bits
//   2 à 7     les capitales de son nom, deux octets chacun
//   8 à 31    du fût choisi, la batterie choisie : Ko, ms (deux octets chacun),
//             son rang sur la carte + 1, son onde sur 4 bits par colonne
static void futs_vue_ecrire(uint8_t *v)
{
    if (!P->samples_futs[0][0] && !P->samples_futs[1][0] && !P->samples_futs[2][0])
        return;
    const futs_vu_t *s = futs_vu();
    int etats = 0;
    for (int f = 0; f < NB_FUTS; f++)
    {
        etats |= s->etat[f] << (3 * f);
        v[2 + 2 * f] = (uint8_t)s->grandes[f];
        v[3 + 2 * f] = (uint8_t)(s->grandes[f] >> 8);
    }
    v[0] = (uint8_t)etats;
    v[1] = (uint8_t)(etats >> 8);
    if (!batterie_choisie())
        return;
    v[8] = (uint8_t)s->ko;
    v[9] = (uint8_t)(s->ko >> 8);
    v[10] = (uint8_t)s->ms;
    v[11] = (uint8_t)(s->ms >> 8);
    v[12] = (uint8_t)(s->rang + 1);
    for (int i = 0; i < ONDE_FUT; i++)
        v[13 + i / 2] |= (uint8_t)(s->onde[i] << (i % 2 * 4));
}

static void futs_vue_lire(const uint8_t *v)
{
    futs_vu_t *s = &FU.chef;
    int etats = v[0] | v[1] << 8;
    for (int f = 0; f < NB_FUTS; f++)
    {
        s->etat[f] = (uint8_t)borner(etats >> (3 * f) & 7, SAMPLE_AUCUN, SAMPLE_ILLISIBLE);
        s->grandes[f] = (uint16_t)(v[2 + 2 * f] | v[3 + 2 * f] << 8);
    }
    s->ko = (uint16_t)(v[8] | v[9] << 8);
    s->ms = (uint16_t)(v[10] | v[11] << 8);
    s->rang = (int16_t)(v[12] - 1);
    for (int i = 0; i < ONDE_FUT; i++)
        s->onde[i] = (uint8_t)borner(v[13 + i / 2] >> (i % 2 * 4) & 15, 0, ONDE_MAX);
}

// La batterie.
static bool futs_segment(void)
{
    return true;
}

// Absent de la carte, ou trop lourd, il reste choisi (sur une autre carte, il y
// sera) ; le modèle joue à sa place.
static bool futs_au_sample(int fut)
{
    return P->samples_futs[fut][0] != 0;
}

static void futs_modele(int fut)
{
    if (futs_au_sample(fut))
        futs_nommer(fut, "");
}

// L'étouffement, à droite du timbre. Le fût joue son sample : Accord, Déclin et
// Timbre n'y feraient rien, leurs cases s'éteignent.
static int futs_champs(int ids[4])
{
    if (futs_au_sample(U.fut) && futs_vu()->etat[U.fut] == SAMPLE_PRET)
        for (int k = 0; k < 3; k++)
            ids[k] = F_FUT_ETEINT + k;
    ids[3] = F_ETOUFFE;
    return 1;
}

static bool futs_vue(void)
{
    return true;
}

static int futs_place(void)
{
    if (!futs_au_sample(U.fut))
        return borner(P->batterie.modele[U.fut], 0, nb_modeles_fut(U.fut) - 1);
    int r = est_miroir() ? FU.chef.rang : futs_rang(U.fut);
    return r < 0 ? -1 : NB_PREREGLAGES + r;
}

// Une piste ou un fût le joue déjà : le donner ne coûte aucune place.
static bool futs_charge(const char *fichier)
{
    for (int q = 0; q < SAMPLES_DEMANDES; q++)
    {
        const char *lui = q < SAMPLES_SECOND ? P->samples[q] : q < SAMPLES_FUT ? P->samples2[q - SAMPLES_SECOND]
                                                                              : P->samples_futs[q - SAMPLES_FUT];
        if (samples_etat(q) == SAMPLE_PRET && !strcasecmp(lui, fichier))
            return true;
    }
    return false;
}

// Comme donner_sample : refusé, et dit, le fût garde ce qu'il jouait.
static bool futs_donner(int k)
{
    if (k < 0)
        return false;
    if (k < NB_PREREGLAGES)
    {
        choisir_son(k);         // un de ses sons à lui
        return true;
    }
    if (patch_de_place(k))
    {
        message(MSG_ATTENTE, "Des réglages : un fût prend un sample");
        return false;
    }
    const fiche_lab_t *s = &sons_carte[k - NB_PREREGLAGES];
    const int f = U.fut;
    const bool charge = futs_charge(s->fichier);
    const uint32_t reste = samples_reste(SAMPLES_FUT + f), ko = s->entete.poids / 1000;
    char a[16], b[16], avant[FICHIER_MAX];
    if (!charge && s->entete.poids > reste)
    {
        message(MSG_ALERTE, "Trop lourd : %s, il en reste %s", texte_ko(ko + (ko == reste / 1000), a),
                texte_ko(reste / 1000, b));
        return false;
    }
    memcpy(avant, P->samples_futs[f], FICHIER_MAX);
    futs_nommer(f, s->fichier);
    const int etat = samples_etat(SAMPLES_FUT + f);
    if (etat != SAMPLE_PRET)
    {
        futs_nommer(f, avant);
        message(MSG_ALERTE, etat == SAMPLE_LOURD ? "Pas assez de mémoire pour ce sample" : "Ce sample ne se lit pas");
        return false;
    }
    if (!charge)
        message(MSG_OK, "%s chargés, il en reste %s", texte_ko(ko, a),
                texte_ko((SAMPLES_OCTETS_MAX - samples_poids()) / 1000, b));
    seq_frapper(f, 100);
    return true;
}

static const char *futs_nom_sample(int fut)
{
    const char *fichier = P->samples_futs[fut];
    if (!fichier[0])
        return NULL;
    const uint16_t grandes = est_miroir() ? FU.chef.grandes[fut] : futs_capitales(fut);
    char *nom = FU.nom[fut];
    int n = 0;
    for (; n < NOM_MAX - 1 && fichier[n]; n++)
    {
        char c = fichier[n] == '_' ? ' ' : fichier[n];
        nom[n] = n < 16 && (grandes >> n & 1) && c >= 'a' && c <= 'z' ? (char)(c - 'a' + 'A') : c;
    }
    // Pas de lettre coupée en deux (UTF-8), si le nom du fichier est plus long.
    while (fichier[n] && n > 0 && ((unsigned char)fichier[n] & 0xC0) == 0x80)
        n--;
    nom[n] = 0;
    return nom;
}

// L'écran du haut : l'onde du sample et sa durée, son poids ; s'il manque,
// pourquoi. Puis ce qui le règle : son volume, son écho, son étouffement.
static bool futs_haut(couleur_t c)
{
    const int f = U.fut;
    if (!futs_au_sample(f))
        return false;
    const futs_vu_t *v = futs_vu();
    const int etat = v->etat[f];
    uint32_t sg = sig(sig(sig(sig(sig(f, etat), v->ko), v->ms), P->batterie.muet), c);
    for (int i = 0; i < ONDE_FUT; i++)
        sg = sig(sg, v->onde[i]);
    if (zone(DECOR_LOT(LOT_FUTS, 0), sg))
    {
        const int x = 4, y = 37, x0 = x + 6, L = 236, ym = y + 51;
        char t[16];
        const bool pret = etat == SAMPLE_PRET;
        panneau_haut(x, y, 248, 106, "SAMPLE", pret ? texte_ko(v->ko, t) : "", false, c);
        if (!pret)
        {
            tx_c(x, y + 52, 248, &POLICE_TEXTE, C_ALERTE, etat == SAMPLE_LOURD ? "Trop lourd"
                                                          : etat == SAMPLE_ILLISIBLE ? "Illisible" : "Absent de la carte");
            tx_c(x, y + 66, 248, &POLICE_PETITE, C_LEGENDE, "Le modèle joue");
        }
        else
        {
            d_rect(x0, ym, L, 1, C_CASE);
            for (int i = 0; i < ONDE_FUT; i++)
            {
                int h = v->onde[i] * 5 / 2;
                d_rect(x0 + 5 + i * 6, ym - h, 4, 2 * h + 1, c);
            }
            for (int k = 0; k < 3; k++)
                d_rect(x0 + k * 118, y + 93, 1, 3, C_CREUX);
            tx(x0, y + 102, &POLICE_PETITE, C_LEGENDE, "0");
            txf(x0 + 118, y + 102, &POLICE_PETITE, C_LEGENDE, "%d ms", v->ms / 2);
            snprintf(t, sizeof(t), "%d ms", v->ms);
            tx_d(x + 242, y + 102, &POLICE_PETITE, C_LEGENDE, t);
        }
        d_clip_tout();
    }
    const batterie_t *b = &P->batterie;
    const int ids[3] = { F_F_VOLUME + f, F_F_ECHO + f, F_ETOUFFE };
    const int valeurs[3] = { b->son[f][SON_VOLUME], b->echo[f], P->etouffe[f] };
    int eclaire = -1;
    for (int k = 0; k < 3; k++)
        if (U.focus_haut == cle(W_CHAMP, ids[k]))
            eclaire = k;
    if (zone(DECOR_LOT(LOT_FUTS, 1), sig(sig(sig(sig(sig(f, eclaire), valeurs[0]), valeurs[1]), valeurs[2]), c)))
    {
        static const char *const NOMS[3] = { "VOLUME", "ÉCHO", "ÉTOUFFE" };
        sous(0, 146, LARGEUR, 30);
        for (int k = 0; k < 3; k++)
        {
            const int x = 4 + k * 83, l = 82;
            char t[24];
            if (k < 2)
                sprintf(t, "%d", valeurs[k]);
            else
                futs_texte(F_ETOUFFE, valeurs[k], t);
            d_panneau(x, 147, l, 27, 4, C_FACADE, C_CASE);
            if (k == eclaire)
                d_cadre(x, 147, l, 27, 4, melange(C_FACADE, c, 7));
            tx(x + 5, 157, &POLICE_CAPITALE, k == eclaire ? c : C_LEGENDE, NOMS[k]);
            valeur_unite(x + 5, 169, t, "");
        }
        d_clip_tout();
    }
    return true;
}
