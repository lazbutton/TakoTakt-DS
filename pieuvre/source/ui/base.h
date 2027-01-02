// TakoTakt avec la pieuvre. L'état de l'interface, les éléments, ce qui est choisi, les messages, écouter ; et les lots du sampler
// (lot_….h), ce que chacun fournit. Rien n'y dessine.

// Les onglets de chaque mode
static const char *const NOMS_ONGLETS[2][NB_PAGES] =
{
    { "Pas", "Accords", "Son", "Réglages" },
    { "Jouer", "Scènes", "Gestes", "Mixage" },
};
static const char *const NOMS_SECTIONS[NB_SECTIONS] = { "Lecture", "Pistes", "MIDI", "Projet", "Écran", "Ensemble" };

// Boutons : second (relevé), primaire (l'accent), allumé, fantôme, danger,
// et en attente (relevé, l'encre d'attente : ce qui se fera à la mesure)
enum { STYLE_NORMAL, STYLE_PLEIN, STYLE_ALLUME, STYLE_DISCRET, STYLE_DANGER, STYLE_ATTENTE };

// Le sens d'un message (le pied de l'écran du haut en prend la couleur)
enum { MSG_OK, MSG_ATTENTE, MSG_ALERTE };

typedef struct
{
    int16_t x, y, l, h;
    uint8_t genre;
    int16_t id;
} widget_t;

#define W_MAX 80
static widget_t W[W_MAX];
static int nbW;

static projet_t *P;
static config_t *C;
static fiche_projet_t liste_projets[PROJETS_MAX];

// Les couleurs des pistes, batterie comprise, et leurs teintes pour le crayon.
#define COUL (PAL.piste)
static const uint8_t TEINTES_PISTES[NB_PISTES + 1] = { ROSE, BLEU, MENTHE, LILAS, AQUA };


// Géométrie de l'écran du bas : la barre d'onglets en dessous de BARRE_Y.
// En Compo, des cibles d'au moins 24 × 22 pour le stylet : le rail des
// pistes (ou des sections), les pas, une ligne (segments et pages), un
// panneau de réglages.
#define BARRE_Y   162
#define RAIL_H    22        // le rail : 2 à 24
#define GRILLE_Y  28        // les pas : 28 à 55 et 57 à 84
#define PAS_L     29
#define PAS_H     27
#define LIGNE_Y   89        // segments et pages : 89 à 111
#define PANNEAU_Y 115       // le panneau de réglages : 115 à 157
#define PANNEAU_H 42

// Huit colonnes de 29 (les pas, les accords, les degrés), les quatre d'un
// temps groupées
static const uint8_t X8[8] = { 4, 35, 66, 97, 130, 161, 192, 223 };

static struct
{
    int page, piste, pas, accord, groupe, octave_clavier, section;
    int progression;            // celle dont cette image montre les accords (suivre_progression)
    uint8_t sous[NB_GROUPES];   // Son : la sous-page de chaque groupe (Env, LFO, Plus)
    int fut;                    // le fût choisi de la batterie
    bool suivre;                // la page des pas suit la lecture
    int onglet_pas;             // Pas : le panneau du pas (0) ou celui de la piste (1)
    bool ton_ouvert;            // Accords : le panneau montre la tonalité et la gamme
    bool scenes_ouvertes;       // Accords : il montre les scènes et leurs accords (jamais les deux)
    // Accords, l'écran du haut en lecture : il suit l'accord qui joue, ou
    // montre l'accord choisi (touché, réglé) jusqu'au prochain accord
    bool accord_montre;
    int accord_joue;            // l'accord qui jouait à la dernière image, −1 à l'arrêt
    uint32_t accord_vu;         // la signature de l'accord choisi à la dernière image
    bool sons_ouverts;          // Son : la vue des sons, au lieu des réglages
    bool sons_fut;              // Son, la batterie : la même, ouverte pour le fût choisi (lot_futs.h)
    int page_sons;              // sa page, de huit sons
    bool suite;                 // Réglages › Projet : ⋯, les autres actions
    int focus;                  // clé de l'élément choisi : genre × 1000 + id
    int focus_haut;             // le même, relevé par ui_tache pour l'écran du haut (l'écran du bas peut
                                // le changer en se dessinant : le haut reste celui de l'image commencée)
    bool apprendre;
    char message[48];
    int message_images;
    int message_sorte;          // MSG_OK, MSG_ATTENTE ou MSG_ALERTE
    int releve_images;
    int sans_besoin;        // images de suite sans besoin du MIDI (la veille du Wi-Fi)
    int accueil;            // images restantes du logo à l'écran du haut, au démarrage
    int page_haut;          // la page que montre l'écran du haut      // avant le prochain relevé du panneau Réglages
    int confirmer, confirmer_images;
    bool a_tenu, a_utilise;
    bool epaule_utilisee;       // L ou R a servi à couper : pas de changement de page au relâcher
    int touche;                 // clé de l'élément touché, −1 sinon
    bool glisse;
    int tx0, ty0, v0, note_piano, note_y;
    point_acces_t aps[8];
    int nb_aps;
    chef_trouve_t chefs[4];     // Réglages › Ensemble : les chefs trouvés
    int nb_chefs;
    bool envoi_suivi;           // le chef a envoyé son projet : le dire quand c'est fini
    uint32_t recus_vus, illisibles_vus;     // les projets reçus déjà dits
    uint8_t notes[128];
    int page_dessinee;
    int ng, nd;                 // niveaux de sortie affichés (crêtes qui retombent)

    // Projets
    int nb_liste, liste_haut;
    char choix[FICHIER_MAX];    // le fichier du projet choisi dans la liste ("" : aucun)
    bool liste_valide;
    int clavier_but;            // ce que fera le clavier : B_ENREG_SOUS, B_RENOMMER ou B_RENOMMER_SCENE
    char nom_edite[NOM_MAX];
    bool maj, chiffres;

    // Les deux modes
    int mode;                   // MODE_COMPO ou MODE_LIVE
    int page_autre;             // la page où l'on était dans l'autre mode
    int r_images;               // R tenu depuis tant d'images (−1 : relâché)
    bool r_utilisee;            // l'écran touché pendant R : revenir au relâcher
    bool l_tenu;                // L tenu à cette image : l'autre geste

    // Live
    int scene;                  // la scène choisie (elle suit celle qu'on entend)
    int scene_vue;              // la dernière scène entendue
    bool fin_du_set;            // Suivante a demandé la fin du set : après, la première scène
    int pad_images;             // un pad tenu depuis tant d'images
    bool solo;                  // le pad tenu fait le solo
    bool geste[NB_GESTES_TOUS]; // tenus, au doigt ou par Y, X, B
    int geste_doigt;            // le geste tenu au doigt, −1 sinon
    uint8_t break_coupes;       // les cibles que Break a coupées, à rendre sur le 1
    uint8_t cibles;             // les pistes que visent le filtre et l'écho (bits 0 à 3)
    int xy_x, xy_y;             // le décalage du filtre, en pixels du pavé (0 : le centre)
    bool xy_tenu;
    bool gestes_appliques;      // le synthé a reçu un filtre ou un écho décalés
    uint32_t tapes[5];          // Taper : les trames du son des dernières frappes
    int nb_tapes;

    // Le miroir
    uint16_t message_n;         // les messages montrés (un miroir en voit ainsi un nouveau)
    uint16_t message_n_vu;      // le miroir : le dernier du chef qu'il a montré
    uint32_t vues_lues;         // le miroir : la dernière vue du chef reprise
    int select_images;          // le miroir : SELECT tenu depuis tant d'images
    int aide_images;            // le miroir : son aide se montre (la vue n'y touche pas)
    int accent_miroir;          // le miroir : la couleur du chef (−1 : la sienne)

    bool ancien_dit;            // la console d'avant qui suit ce chef a été nommée (accords_d_un_ancien)
    uint32_t sans_sample;       // les pistes dont le sample vient d'être refusé, pas encore dit (bits)
    int depart_images;          // vers le Lab : les images à attendre encore (0 : on ne part pas)
} U;

// L'écran qui se dessine, numéroté ; 0 : aucun, on est dans la tâche, tout peut encore changer.
static uint32_t dessin_n;

static int cle(int genre, int id)
{
    return genre * 1000 + id;
}

// Les notes n à n + 3 du synthé, d'un coup : nul quand aucune ne sonne.
static uint32_t quatre_notes(int n)
{
    uint32_t v;
    memcpy(&v, U.notes + n, 4);
    return v;
}

static bool batterie_choisie(void)
{
    return U.piste == PISTE_BATTERIE;
}

// La piste du synthé choisie. Jamais la batterie, qui a ses pas et ses
// réglages à part (pas_de, longueur_choisie, muet_de) : l'essai d'interface
// s'arrête si on s'y trompe.
static piste_t *piste(void)
{
#ifdef ESSAI_HOTE
    if (batterie_choisie())
    {
        fprintf(stderr, "piste() appelée sur la batterie\n");
        abort();
    }
#endif
    return &P->pistes[batterie_choisie() ? 0 : U.piste];
}

// La piste dont la page Son règle le son : la sienne, ou la première quand
// le projet n'a qu'un instrument.
static int piste_son(void)
{
    return P->solo ? 0 : piste() - P->pistes;
}

static patch_t *patch_son(void)
{
    return &P->pistes[piste_son()].patch;
}

// Les pas de la piste choisie : pour la batterie, ceux du fût choisi.
static pas_t *pas_de(int i)
{
    return batterie_choisie() ? &P->batterie.pas[U.fut][i] : &piste()->pas[i];
}

static int longueur_choisie(void)
{
    return batterie_choisie() ? P->batterie.longueur : piste()->longueur;
}

// Les pages de pas : une par 16 pas (une mesure) de la longueur de la piste
// choisie. Les deux écrans montrent celle du pas choisi ; y aller, c'est y
// choisir le pas à la même place.
#define PAGES_MAX (PAS_MAX / NB_PAS)

static int pages_choisies(void)
{
    return (longueur_choisie() + NB_PAS - 1) / NB_PAS;
}

static int page_vue(void)
{
    return U.pas / NB_PAS;
}

static int debut_vue(void)
{
    return page_vue() * NB_PAS;
}

// La page p (dans la longueur : au plus la dernière, au plus son dernier pas).
static void voir_page(int p)
{
    int i = p * NB_PAS + U.pas % NB_PAS, l = longueur_choisie();
    U.pas = borner(i < l ? i : l - 1, 0, PAS_MAX - 1);
}

// Aller soi-même à une page : elle ne suit plus la lecture.
static void aller_page(int p)
{
    voir_page(p);
    U.suivre = false;
}

// La piste nomme un sample : il joue à la place de ses oscillateurs, ou il
// manque (samples_etat le dit) et elle joue son patch.
static bool a_sample(int t)
{
    return P->samples[t][0] != 0;
}

// Ce que l'écran dit du sample de la piste choisie (sample_vu, avec la vue des
// sons ; chez un miroir, celui du chef).
#define ONDE_L 55               // son onde, en colonnes
typedef struct
{
    uint8_t etat;               // SAMPLE_…
    uint8_t zones;              // 0 tant qu'il ne joue pas, comme les cinq suivants
    uint8_t grave, aigu;        // les racines de la première et de la dernière
    uint8_t debut;              // la colonne où commence la boucle, ONDE_L sans boucle
    uint16_t boucle;            // en ms, 0 sans boucle
    uint8_t onde[ONDE_L];       // sa crête à chaque colonne, de 0 à ONDE_MAX
    uint16_t ko;                // son poids, en milliers d'octets
    uint8_t nb, rang;           // les samples de la carte ; sa place parmi eux + 1, 0 s'il n'y est pas
} sample_vu_t;
#define ONDE_MAX 14

static uint8_t *muet_de(int t)
{
    return t == PISTE_BATTERIE ? &P->batterie.muet : &P->pistes[t].muet;
}

static pas_t *pas_choisi(void)
{
    return pas_de(U.pas);
}

// Les accords qu'on voit et qu'on écrit : ceux de la scène qu'on entend (seq_progression). L'image commencée garde les siens :
// le son se remplit pendant qu'elle se dessine, et une scène peut partir.
static int nb_accords(void)
{
    int nb = *projet_nb_accords(P, U.progression);
    if (seq_role() == ENS_MEMBRE)
        seq_accords(&nb);
    return nb;
}

static accord_t *les_accords(void)
{
    // Un membre d'un ensemble montre ceux de son chef, qui ne sont pas à son projet (du_chef empêche d'y écrire).
    int nb;
    return seq_role() == ENS_MEMBRE ? (accord_t *)seq_accords(&nb) : projet_accords(P, U.progression);
}

static accord_t *accord_choisi(void)
{
    return &les_accords()[U.accord];
}

// Le rang de celui qu'on entend, dans ceux qu'on voit.
static int accord_joue(void)
{
    return seq_progression() == U.progression ? borner(seq_accord(), 0, nb_accords() - 1) : 0;
}

// À chaque image, avant les gestes : une scène qui a d'autres accords vient de partir. Ce que le doigt ou A réglait était à ceux
// d'avant : il le lâche.
static void suivre_progression(void)
{
    const int g = seq_progression();
    if (g != U.progression && U.page == PAGE_ACCORDS)
    {
        U.touche = -1;
        U.a_utilise = true;
        U.accord_montre = false;
    }
    U.progression = g;
    U.accord = borner(U.accord, 0, nb_accords() - 1);
}

#define MESSAGE_IMAGES 150      // un message se montre 2,5 s

static void message_va(int sorte, const char *format, va_list va)
{
    vsnprintf(U.message, sizeof(U.message), format, va);
    U.message_images = MESSAGE_IMAGES;
    U.message_sorte = sorte;
    U.message_n++;
}

void ui_message(const char *format, ...)
{
    va_list va;
    va_start(va, format);
    message_va(MSG_OK, format, va);
    va_end(va);
}

// Un message d'un sens donné : ok (fait), attente (une question, une
// coupure à venir), alerte (un échec).
static void message(int sorte, const char *format, ...) __attribute__((format(printf, 2, 3)));

static void message(int sorte, const char *format, ...)
{
    va_list va;
    va_start(va, format);
    message_va(sorte, format, va);
    va_end(va);
}

static bool confirmer(int id, const char *question)
{
    if (U.confirmer == id && U.confirmer_images > 0)
    {
        U.confirmer = -1;
        return true;
    }
    U.confirmer = id;
    U.confirmer_images = 180;
    message(MSG_ATTENTE, "%s", question);
    return false;
}

static void appliquer_projet(void)
{
    seq_arret();
    for (int t = 0; t < NB_PISTES; t++)
        synthe_patch(t, &P->pistes[t].patch);
    seq_appliquer();
    samples_oublier();  // ui_tache relit ceux de ce projet
    seq_projet_change();
    U.scene = seq_scene_jouee();        // celle où il était ; un morceau tout en A, sa première
    suivre_progression();
}

// Un membre d'un ensemble joue le tempo et les accords de son chef : il ne
// les change pas (le chef les remettrait aussitôt). Rend vrai, avec un
// message, si c'est le cas.
static bool du_chef(const char *quoi)
{
    if (seq_role() != ENS_MEMBRE)
        return false;
    message(MSG_ATTENTE, "%s du chef de l'ensemble", quoi);
    return true;
}

// Écouter

static void ecouter_pas(void)
{
    if (batterie_choisie())
    {
        seq_frapper(U.fut, pas_choisi()->vel);
        return;
    }
    const piste_t *pi = piste();
    const pas_t *s = pas_choisi();
    const accord_t *a = seq_accord_entendu();
    switch (U.piste)
    {
        case PISTE_MELODIE:
            seq_ecouter_note(U.piste, s->val + pi->octave * 12, s->vel);
            break;
        case PISTE_BASSE:
            seq_ecouter_note(U.piste, seq_note_basse(a, s->val, pi->octave), s->vel);
            break;
        case PISTE_ACCORDS:
            seq_ecouter_accord(a);
            break;
        default:
        {
            uint8_t n[NOTES_ACCORD_MAX];
            accord_notes(a, n);
            seq_ecouter_note(U.piste, n[0] + pi->octave * 12, s->vel);
            break;
        }
    }
}

// Un pas écrit (allumé, réglé) se fait entendre, sauf à la batterie : on
// l'écrit en jouant, et une frappe de plus casserait le rythme. Y l'écoute.
static void entendre_pas_ecrit(void)
{
    if (!batterie_choisie())
        ecouter_pas();
}

static int note_decaler(int n, int k)
{
    while (k > 0)
    {
        n = gamme_proche(borner(n + 1, 0, 127), P->tonique, P->mode, 1);
        k--;
    }
    while (k < 0)
    {
        n = gamme_proche(borner(n - 1, 0, 127), P->tonique, P->mode, -1);
        k++;
    }
    return borner(n, 0, 127);
}

// Les lots du sampler (PLAN-SAMPLER.md). Chacun écrit sa part de l'interface
// dans un fragment, inclus plus bas (juste avant ui_tache : il voit tout ce
// fichier), son mode d'emploi en tête :
//   lot_grain.h        l'onglet Grain de la page Son (E10)
//   lot_nuage.h   Live › Gestes : le nuage, le gel, le bégaiement (E12)
//   lot_futs.h         la batterie : le sample d'un fût, l'étouffement (E13)
//   lot_sequence.h     la page Pas : la place d'un pas (E20)
//   lot_rendus.h       Réglages › Rendus : rendre, reprendre, l'écho granulaire (E21)
//   lot_sons.h         la vue des sons : pré-écoute, favoris, étiquettes, renommer (E22)
// Ses champs, ses boutons et sa zone de la vue du miroir lui sont réservés
// dans ui_ids.h. Ce fichier-ci lui renvoie tout ce qui les touche (les six
// fonctions des champs, appuyer, le clavier, la tâche, la vue), et l'appelle
// là où sa place est faite ; un fragment vide ne change rien à l'écran.

// Une place à l'écran.
typedef struct
{
    int16_t x, y, l, h;
} place_t;

// Les moments de la tâche d'un lot : ui_init (tout remettre à zéro) ; à
// chaque image, les samples du projet tout juste accordés (chez un miroir
// aussi) ; puis, sauf chez un miroir, après les touches et les gestes de
// l'image, juste avant que la vue du miroir s'écrive.
enum { TACHE_INIT, TACHE_DEBUT, TACHE_FIN };
// Le clavier ouvert pour un bouton d'un lot (ouvrir_clavier, puis écrire
// U.nom_edite) : son titre, puis Valider (le texte est dans U.nom_edite) ou
// Annuler ; le fragment revient lui-même à sa page (changer_page).
enum { CLAVIER_TITRE, CLAVIER_VALIDE, CLAVIER_ANNULE };

// Une zone de décor d'un lot (zone(DECOR_LOT(LOT_…, n), signature)), n de 0 à 49.
#define DECOR_LOT(lot, n) cle(W_DECOR, 400 + (lot) * 50 + (n))

#define POUR_LES_LOTS(X) \
    X(GRAIN, grain) X(NUAGE, nuage) X(FUTS, futs) X(SEQUENCE, sequence) X(RENDUS, rendus) X(BIBLIO, biblio)

// Ce que chaque fragment fournit (le lot « grain » : grain_bornes, grain_lire…).
#define X(L, l)                                                             \
    static void l##_bornes(int id, int *mn, int *mx, int *grand);          \
    static int l##_origine(int id, int mn);                                 \
    static int l##_lire(int id);                                            \
    static void l##_ecrire(int id, int v);                                  \
    static const char *l##_nom(int id);                                     \
    static void l##_texte(int id, int v, char *b);                          \
    static uint32_t l##_sig(int id);                                        \
    static void l##_appuyer(int id);                                        \
    static const char *l##_clavier(int but, int moment);                    \
    static void l##_lacher(void);                                           \
    static void l##_tache(int moment);                                      \
    static void l##_vue_ecrire(uint8_t *v);                                 \
    static void l##_vue_lire(const uint8_t *v);
POUR_LES_LOTS(X)
#undef X

// Et ce que ui.c demande à un seul, là où sa place est faite.
// L'onglet Grain de la page Son (page_son, haut_son, activer)
static bool grain_onglet(void);
static void grain_ouvrir(bool deja);
static void grain_dessiner(void);
static void grain_donne(int piste);     // donner_son : la piste vient de recevoir un son
static int depart_du_sample(int type, const uint8_t *grain, const sample_t *s);     // et d'où partent ses notes
// Live › Gestes (pave_xy, geste_pad, page_gestes, tactile, geste)
static bool nuage_la(void);
static place_t nuage_place_xy(int n);
static place_t nuage_place_geste(int g);
static void nuage_dessiner(void);
static void nuage_toucher(int px, int py);
static void nuage_geste(int g, bool tenu);
// La batterie (ligne_du_fut, choisir_son, nom_son_fut, page_son_batterie, haut_son_batterie, la vue des sons)
static bool futs_segment(void);
static bool futs_au_sample(int fut);
static void futs_modele(int fut);
static int futs_champs(int ids[4]);
static bool futs_vue(void);
static int futs_place(void);
static bool futs_donner(int k);
static const char *futs_nom_sample(int fut);
static bool futs_haut(couleur_t c);
// La page Pas (page_pas, dessiner_pas)
static int sequence_champs(int *ids);
static void sequence_effacer(void);
static uint32_t sequence_sig_pas(int i);
static void sequence_pas(int i, int x, int y, int l, int h);
// Réglages › Rendus (sections, page_reglages)
static bool rendus_section(void);
static void rendus_dessiner(void);
// La vue des sons (toucher_son)
static bool biblio_toucher(int k, bool stylet);

// Le lot d'un champ ou d'un bouton, −1 s'il n'est à aucun.
static int lot_de(int id, const int16_t debuts[NB_LOTS + 1])
{
    if (id < debuts[0] || id >= debuts[NB_LOTS])
        return -1;
    int k = 0;
    while (id >= debuts[k + 1])
        k++;
    return k;
}

static int lot_du_champ(int id)
{
    static const int16_t F[NB_LOTS + 1] = { F_GRAIN, F_NUAGE, F_FUTS, F_SEQUENCE, F_RENDUS, F_BIBLIO, F_LOTS_FIN };
    return lot_de(id, F);
}

static int lot_du_bouton(int id)
{
    static const int16_t B[NB_LOTS + 1] = { B_GRAIN, B_NUAGE, B_FUTS, B_SEQUENCE, B_RENDUS, B_BIBLIO, B_LOTS_FIN };
    return lot_de(id, B);
}

// Les renvois : le champ ou le bouton d'un lot, à son fragment.
static void lot_bornes(int id, int *mn, int *mx, int *grand)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: l##_bornes(id, mn, mx, grand); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static int lot_origine(int id, int mn)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_origine(id, mn);
        POUR_LES_LOTS(X)
#undef X
        default: return mn;
    }
}

static int lot_lire(int id)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_lire(id);
        POUR_LES_LOTS(X)
#undef X
        default: return 0;
    }
}

static void lot_ecrire(int id, int v)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: l##_ecrire(id, v); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static const char *lot_nom(int id)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_nom(id);
        POUR_LES_LOTS(X)
#undef X
        default: return "";
    }
}

static void lot_texte(int id, int v, char *b)
{
    b[0] = 0;
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: l##_texte(id, v, b); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static uint32_t lot_sig(int id)
{
    switch (lot_du_champ(id))
    {
#define X(L, l) case LOT_##L: return l##_sig(id);
        POUR_LES_LOTS(X)
#undef X
        default: return 0;
    }
}

static void lot_appuyer(int id)
{
    switch (lot_du_bouton(id))
    {
#define X(L, l) case LOT_##L: l##_appuyer(id); break;
        POUR_LES_LOTS(X)
#undef X
        default: break;
    }
}

static const char *lot_clavier(int but, int moment)
{
    switch (lot_du_bouton(but))
    {
#define X(L, l) case LOT_##L: return l##_clavier(but, moment);
        POUR_LES_LOTS(X)
#undef X
        default: return "";
    }
}

// Ce que le stylet tenait se lâche (le stylet levé, une autre page, le
// miroir quitté).
static void lots_lacher(void)
{
#define X(L, l) l##_lacher();
    POUR_LES_LOTS(X)
#undef X
}

static void lots_tache(int moment)
{
#define X(L, l) l##_tache(moment);
    POUR_LES_LOTS(X)
#undef X
}

static const int BLANCHES[7] = { 0, 2, 4, 5, 7, 9, 11 };

// Ce que la vue demande à son fragment (lot_sons.h, E22).
static int biblio_place(int page, int i);
static int biblio_case_outils(int page);
static uint8_t biblio_marque(int k, int i);
static int biblio_type(int k, int i);
static int biblio_type_piste(void);
static const char *biblio_nom_type(int type);
static const char *biblio_nom_etiquette(int e);
static int biblio_montre(void);
static int biblio_visibles(void);
static bool biblio_panneau_ouvert(void);
static void biblio_panneau(void);
static void biblio_ligne(void);
static void biblio_titre(char t[64]);
static uint32_t biblio_sig_titre(void);
static int biblio_fleche(int bouton_usuel);
static void biblio_oublier_ecoute(void);
