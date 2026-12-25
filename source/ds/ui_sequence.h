// TakoTakt DS : la page Pas : la place d'un pas (fiche E20 de PLAN-SAMPLER.md).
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
//   champs   F_SEQUENCE à F_SEQUENCE + 7
//   boutons  B_SEQUENCE à B_SEQUENCE + 7
//   décors   DECOR_LOT(LOT_SEQUENCE, 0 à 49)
//   la vue   VUE_SEQUENCE (8) octets
//
// Ce que tout fragment fournit (sequence_…) :
//   sequence_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   sequence_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   sequence_lire(id)         sa valeur.
//   sequence_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   sequence_nom(id)          son nom, au-dessus de la valeur.
//   sequence_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   sequence_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   sequence_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   sequence_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   sequence_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   sequence_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   sequence_vue_ecrire(v), sequence_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_SEQUENCE, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_sequence de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_sequence.h.
//
// Ta place : la page Pas d'une piste du synthé, l'onglet « PAS n » (le pas choisi : pas_choisi(), U.pas).
//   sequence_champs(ids)   la case que tu ajoutes au panneau du pas, après Note, Vélocité, Durée et Chance : écris
//                          son champ dans ids[0] et rends 1 (une piste à nuage), sinon 0. Cinq cases de 49 au lieu
//                          de quatre de 62.
//   sequence_sig_pas(i)    ce que tu montres du pas i sur sa case de la grille (0 : rien) ; elle ne se redessine
//                          que si ce nombre change.
//   sequence_pas(i, x, y, l, h)   la case du pas i vient d'être dessinée (29 × 27, découpée) : ta marque dessus.

// Ce que c'est devenu (E20).
//
// La cinquième case : d'où part la note de ce pas dans le son (« Place »), ou le cycle
// qu'elle prend dans une table d'ondes (« Cycle ») ; tout en bas, « Piste » : celle que
// règle l'onglet Grain. Elle va dans projet_t.places ; le séquenceur la donne avec la
// note (sequenceur.c). Le pas d'une piste, le son de la première sous un seul instrument.
// Dans la grille, un point au bas d'un pas allumé qui a la sienne, là où elle est.
//
// La case n'est là que si la place s'entend ici : une piste par grains sur une machine
// forte, une table d'ondes partout. La DS garde donc les places d'un nuage sans les
// montrer (elle le joue d'un trait). Un miroir montre la case de son chef.
//
// Et les boucles qui suivent le tempo (G_SUIVRE) : dès que les samples en mémoire
// changent, le tempo que dit le fichier de chacun est donné au synthé.
// (grain.h est déjà là : ui_grain.h, inclus avant.)

enum { F_S_PLACE = F_SEQUENCE };

static struct
{
    bool donnees;               // les boucles ont été données au synthé…
    uint32_t version;           // … à cette samples_version
    int piste, allumes;         // la piste choisie, et ses pas allumés à l'image d'avant
    struct
    {
        uint8_t lecture;        // un miroir : ce que dit le chef (LECTURE_…, LECTURE_TRAIT : pas de case)
        int cycles;
    } chef;
} SQ;

// Comment la piste choisie lit son sample, quand la place d'un pas s'y entend ;
// LECTURE_TRAIT sinon.
static int sequence_lecture(void)
{
    if (est_miroir())
        return SQ.chef.lecture;
    if (batterie_choisie())
        return LECTURE_TRAIT;
    const int t = piste_son(), lecture = P->grains[t][G_LECTURE];
    const sample_t *s = a_sample(t) ? samples_lire(t) : NULL;
    if (s && ((lecture == LECTURE_TABLE && s->cycle) || (lecture == LECTURE_GRAINS && MACHINE_FORTE)))
        return lecture;
    return LECTURE_TRAIT;
}

// Les cycles de sa table.
static int sequence_cycles(void)
{
    if (est_miroir())
        return SQ.chef.cycles;
    return sequence_lecture() == LECTURE_TABLE ? samples_lire(piste_son())->nb_cycles : 0;
}

static uint8_t *place_du_pas(int i)
{
    return &P->places[batterie_choisie() ? 0 : U.piste][borner(i, 0, PAS_MAX - 1)];
}

// Le champ : 0, celle de la piste ; sinon la place + 1.
static void sequence_bornes(int id, int *mn, int *mx, int *grand)
{
    if (id != F_S_PLACE || sequence_lecture() == LECTURE_TRAIT)
        return;
    *mx = PLACE_PAS_MAX;
    *grand = 10;
}

static int sequence_origine(int id, int mn)
{
    return mn;
}

static int sequence_lire(int id)
{
    return id == F_S_PLACE ? *place_du_pas(U.pas) : 0;
}

static void sequence_ecrire(int id, int v)
{
    if (id == F_S_PLACE && sequence_lecture() != LECTURE_TRAIT)
        *place_du_pas(U.pas) = (uint8_t)v;
}

static const char *sequence_nom(int id)
{
    return sequence_lecture() == LECTURE_TABLE ? "Cycle" : "Place";
}

static void sequence_texte(int id, int v, char *b)
{
    if (!v)
        strcpy(b, "Piste");
    else if (sequence_lecture() == LECTURE_TABLE)
        sprintf(b, "%d", grain_cycle_de(v - 1, sequence_cycles()));
    else
        sprintf(b, "%d %%", ((v - 1) * 100 + 63) / 127);
}

static uint32_t sequence_sig(int id)
{
    return sig(sequence_lecture(), sequence_cycles());
}

// Ni bouton ni clavier.
static void sequence_appuyer(int id)
{
}

static const char *sequence_clavier(int but, int moment)
{
    return "";
}

static void sequence_lacher(void)
{
}

// Ce que dure chaque son à sa vitesse, d'après le tempo de son fichier : « temps » noires,
// en trames du son qui sort. Sans tempo, 0 : sa boucle ne suit rien.
static void sequence_donner_boucles(void)
{
    if (SQ.donnees && SQ.version == samples_version())
        return;
    SQ.donnees = true;
    SQ.version = samples_version();
    for (int t = 0; t < NB_PISTES; t++)
    {
        const fson_tempo_t *tempo = samples_tempo(t);
        const uint64_t trames = tempo ? (uint64_t)HORLOGE_BUS * 60000 / TOPS_PAR_TRAME * tempo->temps / tempo->milli_bpm : 0;
        synthe_grain_boucle(t, (uint32_t)trames, tempo ? tempo->temps * 4 : 0);
    }
}

// « Effacer » (la corbeille de la piste) éteint tous les pas d'un coup : leurs places s'en
// vont avec eux. Un pas seul, éteint puis rallumé, garde la sienne.
static void sequence_suivre_effacer(void)
{
    if (batterie_choisie())
    {
        SQ.allumes = 0;
        return;
    }
    int n = 0;
    for (int i = 0; i < PAS_MAX; i++)
        n += P->pistes[U.piste].pas[i].on != 0;
    if (SQ.piste == U.piste && SQ.allumes > 1 && !n)
        memset(P->places[U.piste], 0, PAS_MAX);
    SQ.piste = U.piste;
    SQ.allumes = n;
}

static void sequence_tache(int moment)
{
    if (moment == TACHE_INIT)
        memset(&SQ, 0, sizeof(SQ));
    else if (moment == TACHE_DEBUT)
        sequence_donner_boucles();      // (chez un miroir aussi : il joue ses propres samples)
    else
        sequence_suivre_effacer();
}

// La zone de la vue du miroir. (Les places sont dans le projet, le pas choisi dans la vue.)
enum { VS_LECTURE, VS_CYCLES };
_Static_assert(VS_CYCLES < VUE_SEQUENCE && SAMPLE_CYCLES_MAX <= 256, "la séquence dans la vue du miroir");

static void sequence_vue_ecrire(uint8_t *v)
{
    const int n = sequence_cycles();
    v[VS_LECTURE] = (uint8_t)sequence_lecture();
    v[VS_CYCLES] = (uint8_t)(n ? n - 1 : 0);
}

static void sequence_vue_lire(const uint8_t *v)
{
    SQ.chef.lecture = v[VS_LECTURE] < NB_LECTURES ? v[VS_LECTURE] : LECTURE_TRAIT;
    SQ.chef.cycles = v[VS_CYCLES] + 1;
}

// La page Pas.
static int sequence_champs(int *ids)
{
    if (sequence_lecture() == LECTURE_TRAIT)
        return 0;
    ids[0] = F_S_PLACE;
    return 1;
}

// La place que montre la case du pas i, + 1 ; 0 : rien.
static int sequence_marque(int i)
{
    const int v = *place_du_pas(i);
    return v && pas_de(i)->on && i < longueur_choisie() && sequence_lecture() != LECTURE_TRAIT ? v : 0;
}

static uint32_t sequence_sig_pas(int i)
{
    return (uint32_t)sequence_marque(i);
}

static void sequence_pas(int i, int x, int y, int l, int h)
{
    const int v = sequence_marque(i);
    if (v)
        d_rect(x + 3 + (v - 1) * (l - 9) / 127, y + h - 4, 3, 3, C_FACADE);
}
