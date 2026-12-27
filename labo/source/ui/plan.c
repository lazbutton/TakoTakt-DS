// TakoTakt Lab : la carte du son, que SELECT ouvre (fiche T05 de PLAN-TYPES.md).
//
// Planches : Map-Open, Map-Hidden, Map-Back. (« Plan » dans le code : « carte » y
// est la carte SD.) Toutes les pages de ce son, lieu par lieu, à la place du rail,
// de la page et de la barre :
//
//   SOUND            ses pages
//   SYNTH            la source (le premier onglet et son tour), puis la chaîne
//   PUSH             les six modules, un point au-dessus de ceux qui sont allumés
//   PLAY | EXPORT    côte à côte
//   TAKOTAKT DS      en haut à droite, sur la DS : l'autre ROM (tako.c), pas une page
//
// Rien n'est écrit ici d'une page : les rangées se lisent dans la table du socle
// (pages_onglet), une page qui s'inscrit y entre seule. Soulignée en blanc, la page
// où l'on est ; en gris, celle où mène B.
//
// Au stylet, une case touchée s'ouvre. Aux touches : la croix d'une case à l'autre,
// A l'ouvre ; SELECT, R et L sautent au lieu d'après, d'avant, sur sa dernière page ;
// B referme. La page d'en dessous reste ouverte : elle avance, le son joue, et B la
// rend telle quelle. L'écran du haut lit la case que tient la croix (haut.c).

#include <nds.h>

#include "ui/pages.h"

// Six rangées : SYNTH en a deux, PLAY et EXPORT se partagent la dernière ligne. Une
// septième, dans le titre, n'a que TAKOTAKT DS (vide là où il n'y a pas d'autre ROM).
enum { RANGEE_SOUND, RANGEE_SOURCE, RANGEE_CHAINE, RANGEE_PUSH, RANGEE_PLAY, RANGEE_EXPORT, RANGEE_AUTRE, NB_RANGEES };
#define NB_LIGNES 6                     // des rangées de haut en bas, pour ↑ et ↓
#define RANGEE_MAX 12
#define CASE_HAUT 22
#define CASE_LARGE 48                   // cinq cases par ligne
#define CASE_ETROITE 44                 // PLAY et EXPORT
#define EXPORT_X 116
#define SERRE 4                         // ce qu'il faut autour d'un mot dans sa case
#define ENTRE_DEUX 12                   // de PLAY à EXPORT quand ils se serrent

typedef struct
{
    const page_t *p;
    int16_t x, l;
} case_t;

typedef struct
{
    case_t c[RANGEE_MAX];
    int n;
    int x, l;                           // sa place, d'un bord à l'autre
} rangee_t;

static const struct
{
    uint8_t lieu, ligne;
    int16_t y;                          // le haut de ses cases
} RANGEES[NB_RANGEES] =
{
    { LIEU_SOUND, 1, 36 }, { LIEU_SYNTH, 2, 71 }, { LIEU_SYNTH, 3, 93 },
    { LIEU_PUSH, 4, 128 }, { LIEU_PLAY, 5, 163 }, { LIEU_EXPORT, 5, 163 }, { LIEU_EXPORT, 0, 0 },
};

static const page_t AUTRE_JEU =
{
    .nom = "takotakt_ds", .lieu = LIEU_EXPORT, .rang = RANG_AUCUN, .rail = "TAKOTAKT DS", .module = MODULE_AUCUN,
    .quoi = { "The sequencer.", "The Lab reopens", "on this sound." },
};
#define AUTRE_LARGE 84

static struct
{
    bool ouvert;
    const page_t *vise;                 // la case que tient la croix
    int x;                              // la colonne où ↑ et ↓ restent
    bool bouge;                         // la croix a quitté la case d'arrivée
} C;
static rangee_t R[NB_RANGEES];          // refait à chaque geste et à chaque passage

// Les rangées

static int large_du_mot(const page_t *p)
{
    return k_largeur(F_CAP, page_mot(p));
}

static int somme_des_mots(const rangee_t *r)
{
    int somme = 0;
    for (int k = 0; k < r->n; k++)
        somme += large_du_mot(r->c[k].p);
    return somme;
}

// Des cases à largeurs égales, si elles y tiennent toutes.
static bool egales(rangee_t *r, int x, int l, int pas)
{
    if (r->n * pas > l)
        return false;
    for (int k = 0; k < r->n; k++)
        if (large_du_mot(r->c[k].p) > pas - SERRE)
            return false;
    r->x = x;
    r->l = l;
    for (int k = 0; k < r->n; k++)
        r->c[k] = (case_t){ r->c[k].p, (int16_t)(x + k * pas), (int16_t)pas };
    return true;
}

// Sinon chacune la largeur de son mot, et le même vide entre tous.
static void au_mot(rangee_t *r, int x, int l, int vide)
{
    r->x = x;
    r->l = l;
    for (int k = 0; k < r->n; k++)
    {
        int w = large_du_mot(r->c[k].p) + vide;
        r->c[k].x = (int16_t)x;
        r->c[k].l = (int16_t)w;
        x += w;
    }
}

static void ajouter(rangee_t *r, int lieu, int de, int a)
{
    for (int rang = de; rang < a; rang++)
    {
        const page_t *tour[TOUR_MAX];
        int n = pages_onglet(lieu, rang, tour);
        for (int k = 0; k < n; k++)
            if (tour[k]->rail && tour[k]->dessiner && r->n < RANGEE_MAX)
                r->c[r->n++].p = tour[k];
    }
}

static void ranger(void)
{
    R[RANGEE_AUTRE].n = tako_ici();
    R[RANGEE_AUTRE].x = R[RANGEE_AUTRE].c[0].x = MARGE + LARGE - AUTRE_LARGE;
    R[RANGEE_AUTRE].l = R[RANGEE_AUTRE].c[0].l = AUTRE_LARGE;
    R[RANGEE_AUTRE].c[0].p = &AUTRE_JEU;
    for (int i = 0; i < RANGEE_AUTRE; i++)
    {
        R[i].n = 0;
        ajouter(&R[i], RANGEES[i].lieu, i == RANGEE_CHAINE ? 1 : 0, i == RANGEE_SOURCE ? 1 : RAIL_MAX);
    }
    for (int i = 0; i < RANGEE_PLAY; i++)
        if (!egales(&R[i], MARGE, LARGE, CASE_LARGE))
            au_mot(&R[i], MARGE, LARGE, (LARGE - somme_des_mots(&R[i])) / R[i].n);
    rangee_t *p = &R[RANGEE_PLAY], *e = &R[RANGEE_EXPORT];
    if (egales(p, MARGE, 2 * CASE_ETROITE, CASE_ETROITE)
        && egales(e, EXPORT_X, MARGE + LARGE - EXPORT_X, CASE_ETROITE))
        return;
    // Trop de mots pour la planche (CLOUD dans EXPORT) : les deux se partagent la ligne.
    int mots = p->n + e->n, vide = mots ? (LARGE - ENTRE_DEUX - somme_des_mots(p) - somme_des_mots(e)) / mots : 0;
    int large_e = somme_des_mots(e) + e->n * vide;
    au_mot(p, MARGE, somme_des_mots(p) + p->n * vide, vide);
    au_mot(e, MARGE + LARGE - large_e, large_e, vide);
}

static bool trouver(const page_t *p, int *rangee, int *place)
{
    for (int i = 0; i < NB_RANGEES; i++)
        for (int k = 0; k < R[i].n; k++)
            if (R[i].c[k].p == p)
            {
                *rangee = i;
                *place = k;
                return true;
            }
    return false;
}

static int milieu(const case_t *c)
{
    return c->x + c->l / 2;
}

static void viser(const page_t *p)
{
    int i, k;
    if (!p || !trouver(p, &i, &k))
        return;
    C.vise = p;
    C.x = milieu(&R[i].c[k]);
}

// La case d'une page : la sienne ; celle de son onglet (Record sous NEW, REC à la
// place d'OSC) ; à défaut, la première du lieu (l'accueil de PUSH).
static const page_t *case_de(const page_t *p, int lieu)
{
    int i, k;
    if (p && trouver(p, &i, &k))
        return p;
    const page_t *tour[TOUR_MAX];
    if (p && pages_onglet(p->lieu, p->rang, tour) > 0 && trouver(tour[0], &i, &k))
        return tour[0];
    for (i = 0; i < RANGEE_AUTRE; i++)
        if (RANGEES[i].lieu == lieu && R[i].n)
            return R[i].c[0].p;
    return NULL;
}

// Ouvrir, fermer

bool plan_ouvert(void)
{
    return C.ouvert;
}

const page_t *plan_case(void)
{
    return C.ouvert ? C.vise : NULL;
}

bool plan_bouge(void)
{
    return C.bouge;
}

void plan_ouvrir(void)
{
    const page_t *p = page();
    ranger();
    C.vise = NULL;
    C.bouge = false;
    if (p)
        viser(case_de(p, p->lieu));
    C.ouvert = C.vise != NULL;
}

void plan_fermer(void)
{
    C.ouvert = false;
    C.vise = NULL;
}

static void aller_a(const page_t *p)
{
    plan_fermer();                      // même la page où l'on est : la carte se referme
    if (plan_autre(p))
        tako_demander();
    else
        page_ouvrir(p->nom);
}

bool plan_autre(const page_t *p)
{
    return p == &AUTRE_JEU;
}

int plan_essai_id(const page_t *p)
{
    int i, k;
    ranger();
    return C.ouvert && trouver(p, &i, &k) ? PLAN_CASE + i * RANGEE_MAX + k : -1;
}

// Les gestes

static void lieu_voisin(int sens)
{
    int lieu = C.vise->lieu;
    for (int k = 0; k < NB_LIEUX; k++)
    {
        lieu = (lieu + sens + NB_LIEUX) % NB_LIEUX;
        const page_t *p = case_de(lieu_derniere(lieu), lieu);
        if (p)
        {
            viser(p);
            return;
        }
    }
}

// ↑ et ↓ : la ligne voisine qui a des cases, la plus proche de la colonne.
static void ligne_voisine(int rangee, int sens)
{
    for (int ligne = RANGEES[rangee].ligne + sens; ligne >= 0 && ligne < NB_LIGNES; ligne += sens)
    {
        const page_t *trouvee = NULL;
        int proche = LARGEUR;
        for (int i = 0; i < NB_RANGEES; i++)
            for (int k = 0; k < R[i].n && RANGEES[i].ligne == ligne; k++)
            {
                int d = milieu(&R[i].c[k]) - C.x;
                if ((d < 0 ? -d : d) < proche)
                {
                    proche = d < 0 ? -d : d;
                    trouvee = R[i].c[k].p;
                }
            }
        if (trouvee)
        {
            C.vise = trouvee;           // la colonne, elle, ne change pas
            return;
        }
    }
}

// ← et → : la case voisine de la ligne, en rond (de PLAY à EXPORT aussi).
static void case_voisine(int rangee, int place, int sens)
{
    int k = place + sens;
    int i = rangee;
    if (k < 0 || k >= R[i].n)
    {
        for (int j = 1; j <= NB_RANGEES; j++)
        {
            i = (rangee + sens * j + NB_RANGEES) % NB_RANGEES;
            if (RANGEES[i].ligne == RANGEES[rangee].ligne && R[i].n)
                break;
        }
        k = sens > 0 ? 0 : R[i].n - 1;
    }
    viser(R[i].c[k].p);
}

void plan_touches(uint32_t appuyees, uint32_t rep)
{
    ranger();
    int i, k;
    if (!trouver(C.vise, &i, &k))       // le son a changé dessous
    {
        const page_t *p = page();
        viser(case_de(C.vise, p ? p->lieu : 0));
        if (!trouver(C.vise, &i, &k))
        {
            plan_fermer();
            return;
        }
    }
    const page_t *avant = C.vise;
    if (appuyees & KEY_B)
    {
        plan_fermer();
        return;
    }
    if (appuyees & KEY_A)
    {
        aller_a(C.vise);
        return;
    }
    if (appuyees & (KEY_SELECT | KEY_R))
        lieu_voisin(1);
    else if (appuyees & KEY_L)
        lieu_voisin(-1);
    else if (rep & KEY_RIGHT)
        case_voisine(i, k, 1);
    else if (rep & KEY_LEFT)
        case_voisine(i, k, -1);
    else if (rep & KEY_DOWN)
        ligne_voisine(i, 1);
    else if (rep & KEY_UP)
        ligne_voisine(i, -1);
    if (C.vise != avant)
        C.bouge = true;
}

void plan_toucher(int id)
{
    ranger();
    int i = (id - PLAN_CASE) / RANGEE_MAX, k = (id - PLAN_CASE) % RANGEE_MAX;
    if (i >= 0 && i < NB_RANGEES && k < R[i].n)
        aller_a(R[i].c[k].p);
}

// Le dessin

enum { Z_TITRE = 0, Z_LIEU = 1, Z_RANGEE = 8 };
#define CLE(z) (0x504C4100u + (uint32_t)(z))

static void dessiner_rangee(int i, const page_t *ici, const page_t *retour)
{
    const rangee_t *r = &R[i];
    const int y = RANGEES[i].y;
    uint32_t g = sig(sig(1, (uint32_t)r->n), (uint32_t)(r->x * 256 + r->l));
    uint32_t etats[RANGEE_MAX];
    for (int k = 0; k < r->n; k++)
    {
        const page_t *p = r->c[k].p;
        bool allume = p->lieu == LIEU_PUSH && p->module >= MODULE_STACK && son_pousse(son(), p->module - MODULE_STACK);
        etats[k] = (uint32_t)((p == C.vise) | (p == ici) << 1 | (p == retour) << 2 | allume << 3);
        g = sig_texte(sig(sig(g, etats[k]), (uint32_t)(r->c[k].x * 256 + r->c[k].l)), page_mot(p));
        k_cible(CIBLE_ONGLET, PLAN_CASE + i * RANGEE_MAX + k, r->c[k].x, y, r->c[k].l, CASE_HAUT);
    }
    if (!k_zone(CLE(Z_RANGEE + i), g))
        return;
    k_effacer(r->x, y, r->l, CASE_HAUT);
    for (int k = 0; k < r->n; k++)
    {
        const int x = r->c[k].x, l = r->c[k].l;
        const bool croix = etats[k] & 1, la = etats[k] & 2;
        k_texte_centre(x, y + 8, l, F_CAP, croix || la ? K_BLANC : K_TEXTE, page_mot(r->c[k].p));
        if (etats[k] & 8)
            d_rect(x + l / 2 - 1, y + 2, 3, 3, K_BLANC);
        if (la || (etats[k] & 4))
            d_rect(x + l / 2 - 10, y + 19, 20, 2, la ? K_BLANC : K_MARQUE);
        if (croix)
            d_cadre(x + 1, y, l - 2, CASE_HAUT, 2, K_BLANC);
    }
}

// Le nom d'un lieu au-dessus de ses cases, et le filet qui le prolonge.
static void dessiner_lieu(int lieu, int y, int x, int fin)
{
    if (!k_zone(CLE(Z_LIEU + lieu), sig(sig(2, (uint32_t)x), (uint32_t)fin)))
        return;
    k_effacer(x, y, fin - x, 7);
    int l = k_texte(x, y, F_CAP, K_SECOND, lieu_nom(lieu));
    k_filet(x + l + 4, y + 3, fin - x - l - 4);
}

void plan_dessiner(void)
{
    ranger();
    const bool autre = R[RANGEE_AUTRE].n;
    if (k_zone(CLE(Z_TITRE), 1u + autre))
    {
        k_effacer(0, 0, autre ? R[RANGEE_AUTRE].x : LARGEUR, RAIL_H);
        int l = k_texte(MARGE, 8, F_CAP, K_BLANC, "MAP");
        if (autre)
            k_texte(MARGE + l + 8, 8, F_CAP, K_SECOND, "B CLOSES");
        else
            k_texte_droite(MARGE + LARGE, 8, F_CAP, K_SECOND, "B CLOSES");
        k_filet(0, RAIL_H, LARGEUR);
    }
    dessiner_lieu(LIEU_SOUND, 27, MARGE, MARGE + LARGE);
    dessiner_lieu(LIEU_SYNTH, 62, MARGE, MARGE + LARGE);
    dessiner_lieu(LIEU_PUSH, 119, MARGE, MARGE + LARGE);
    dessiner_lieu(LIEU_PLAY, 154, MARGE, R[RANGEE_PLAY].x + R[RANGEE_PLAY].l);
    dessiner_lieu(LIEU_EXPORT, 154, R[RANGEE_EXPORT].x, MARGE + LARGE);
    // Où l'on est, où mène B. D'une sous-page (Record), c'est son onglet, comme dans le rail.
    const page_t *p = page(), *ici = p, *retour = page_retour();
    if (p && !p->rail && p->rang >= 0)
        ici = case_de(p, p->lieu);
    for (int i = 0; i < NB_RANGEES; i++)
        if (i != RANGEE_AUTRE || autre)
            dessiner_rangee(i, ici, retour);
}
