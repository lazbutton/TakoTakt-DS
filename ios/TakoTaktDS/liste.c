// TakoTakt DS sur l'iPhone : la liste de dessin.
//
// L'interface dessine ses deux écrans en pixels (256 × 192, dessin.c). Pour
// les redessiner à la définition de l'iPhone, l'app garde aussi ce qu'elle
// demande au dessin : rectangles, arrondis, cadres, traits, icônes, textes.
// Ce fichier prend la place de dessin.c dans l'app : il le contient, ses
// primitives renommées, qui dessinent toujours les pixels.
//
// L'interface ne redessine que les zones dont la signature change. La liste
// d'un écran est donc gardée zone par zone, dans l'ordre où un passage les
// parcourt : une zone redessinée remplace sa part, une zone qui ne l'est pas
// garde celle du passage d'avant. Ce qui se dessine hors d'une zone forme un
// groupe à lui, refait à chaque passage.
//
// À chaque image (dessin_envoyer), la liste d'un écran qui a changé est
// rejouée en pixels sur une image vide. Ce qui n'y change aucun pixel (un
// élément qui efface sa place avant de se dessiner) n'est pas publié, et
// l'image obtenue doit être celle de l'écran : les essais le vérifient à
// chaque image (labo/essais/liste, l'essai d'interface entier).
//
// Le Lab dessine avec les mêmes primitives (son kit, par dessin.h) : sa
// bibliothèque compile ce fichier pour lui (ios/TakoTaktLab/liste_lab.c), et
// sa liste se lit par lab_liste.

#include <pthread.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

// dessin.c entier, ce qu'on écoute renommé.
#define d_rect px_rect
#define d_arrondi px_arrondi
#define d_cadre px_cadre
#define d_panneau px_panneau
#define d_pointilles px_pointilles
#define d_ligne px_ligne
#define d_icone px_icone
#define d_potard px_potard
#define d_texte px_texte
#define d_textef px_textef
#define d_texte_centre px_texte_centre
#define d_texte_droite px_texte_droite
#define d_texte_l px_texte_l
#define zone px_zone
#define zones_debut px_zones_debut
#define zones_oublier px_zones_oublier
#define dessin_envoyer px_envoyer
#include "../../source/ds/dessin.c"
#undef d_rect
#undef d_arrondi
#undef d_cadre
#undef d_panneau
#undef d_pointilles
#undef d_ligne
#undef d_icone
#undef d_potard
#undef d_texte
#undef d_textef
#undef d_texte_centre
#undef d_texte_droite
#undef d_texte_l
#undef zone
#undef zones_debut
#undef zones_oublier
#undef dessin_envoyer

#include "Pont.h"
#include "console.h"
#include "liste.h"

// Un passage : ses éléments, groupés par zone.
#define ELEMENTS_MAX 8192
#define GROUPES_MAX 1024

typedef struct
{
    uint32_t cle;
    uint16_t debut, fin;        // ses éléments : de debut à fin (exclu)
    bool hors_zone;             // dessiné hors d'une zone : refait à chaque passage
} groupe_t;

typedef struct
{
    tako_element_t el[ELEMENTS_MAX];
    char textes[TAKO_TEXTES_MAX];
    groupe_t groupes[GROUPES_MAX];
    int n, nt, ng;
    bool pleine;                // elle déborde : pas publiée
} liste_t;

static liste_t listes[2][2];
static int gardee[2];           // listes[e][gardee[e]] : celle du dernier passage fini
static bool passage[2];         // un passage s'écrit dans l'autre
static bool faite[2];           // la liste gardée dit l'écran : un passage fini depuis le dernier oubli
static bool changee[2];         // à publier
static int ouvert[2];           // le groupe du passage où vont les éléments (−1 : aucun)
static int repere[2];           // où chercher la zone suivante dans la liste gardée
static bool rejoue;             // on rejoue une liste : rien ne se garde

static const police_t *const POLICES[6] = { &POLICE_PETITE, &POLICE_TEXTE, &POLICE_FORTE, &POLICE_TITRE,
                                            &POLICE_GRANDE, &POLICE_CAPITALE };

// Ce qui est publié : lu par un autre fil (la coque), sous verrou.
typedef struct
{
    tako_element_t el[TAKO_ELEMENTS_MAX];
    char textes[TAKO_TEXTES_MAX];
    int n, nt;
} publiee_t;

static pthread_mutex_t verrou = PTHREAD_MUTEX_INITIALIZER;
static publiee_t publiees[2], neuve;
static uint32_t numeros[2];
static tako_rect_t sales[2];        // ce qui a changé depuis la dernière lecture
static bool lues[2];                // lue au moins une fois
static uint16_t pub_accent, pub_blanc;
static bool pub_live;

static uint64_t rejouee[2];         // l'empreinte de la dernière liste rejouée

#ifdef ESSAI_HOTE
static int essai_rejouees, essai_ecarts, essai_max, essai_max_publies;
static uint16_t essai_ecran[2][HAUTEUR * LARGEUR];      // l'écran, la dernière fois qu'on l'a comparé
#endif

// --- Garder

static liste_t *en_cours(int e)
{
    return &listes[e][!gardee[e]];
}

// Le passage en cours devient la liste gardée.
static void finir(int e)
{
    if (!passage[e])
        return;
    passage[e] = false;
    gardee[e] ^= 1;
    faite[e] = true;
    changee[e] = true;
}

static int16_t court(int v)
{
    return (int16_t)(v < -32768 ? -32768 : (v > 32767 ? 32767 : v));
}

// Un élément de plus dans le passage, avec la découpe du moment ; NULL si
// rien ne se garde.
static tako_element_t *ajouter(int op, int x, int y, int l, int h, couleur_t c)
{
    int e = ecran;
    if (rejoue || !passage[e])
        return NULL;
    liste_t *L = en_cours(e);
    if (ouvert[e] < 0)
    {
        if (L->ng >= GROUPES_MAX)
        {
            L->pleine = true;
            return NULL;
        }
        ouvert[e] = L->ng;
        L->groupes[L->ng++] = (groupe_t){ 0, (uint16_t)L->n, (uint16_t)L->n, true };
    }
    if (L->n >= ELEMENTS_MAX)
    {
        L->pleine = true;
        return NULL;
    }
    tako_element_t *el = &L->el[L->n++];
    memset(el, 0, sizeof(*el));
    L->groupes[ouvert[e]].fin = (uint16_t)L->n;
    el->op = (uint8_t)op;
    el->x = court(x);
    el->y = court(y);
    el->l = court(l);
    el->h = court(h);
    el->c = c;
    el->cx0 = (int16_t)cx0;
    el->cy0 = (int16_t)cy0;
    el->cx1 = (int16_t)cx1;
    el->cy1 = (int16_t)cy1;
    return el;
}

// Rien du rectangle n'est dans la découpe : inutile de le garder.
static bool dehors(int x, int y, int l, int h)
{
    return l <= 0 || h <= 0 || x >= cx1 || y >= cy1 || x + l <= cx0 || y + h <= cy0;
}

static int texte_garder(liste_t *L, const char *t, int n)
{
    if (L->nt + n + 1 > TAKO_TEXTES_MAX)
    {
        L->pleine = true;
        return 0;
    }
    int debut = L->nt;
    memcpy(L->textes + debut, t, (size_t)n);
    L->textes[debut + n] = 0;
    L->nt += n + 1;
    return debut;
}

// Une zone qui ne se redessine pas : sa part du passage d'avant.
static void reprendre(int e, uint32_t cle)
{
    liste_t *A = &listes[e][gardee[e]], *L = en_cours(e);
    // Déjà venue dans ce passage : ses pixels sont ceux qu'elle vient de
    // dessiner, rien à reprendre du passage d'avant.
    for (int k = 0; k < L->ng; k++)
        if (!L->groupes[k].hors_zone && L->groupes[k].cle == cle)
            return;
    for (int k = 0; k < A->ng; k++)
    {
        int i = (repere[e] + k) % A->ng;
        const groupe_t *g = &A->groupes[i];
        if (g->hors_zone || g->cle != cle)
            continue;
        repere[e] = i + 1;
        if (L->ng >= GROUPES_MAX || L->n + (g->fin - g->debut) > ELEMENTS_MAX)
        {
            L->pleine = true;
            return;
        }
        groupe_t *n = &L->groupes[L->ng++];
        *n = (groupe_t){ cle, (uint16_t)L->n, (uint16_t)L->n, false };
        for (int j = g->debut; j < g->fin; j++)
        {
            tako_element_t el = A->el[j];
            if (el.op == TAKO_E_TEXTE)
                el.a = (int16_t)texte_garder(L, A->textes + (uint16_t)el.a, el.b);
            L->el[L->n++] = el;
        }
        n->fin = (uint16_t)L->n;
        return;
    }
    // Introuvable : elle n'a rien dessiné qu'on ait gardé (un passage sans
    // elle depuis). La liste ne dit plus l'écran ; elle le redira au
    // prochain passage complet.
    L->pleine = true;
}

void zones_debut(void)
{
    px_zones_debut();
    int e = ecran;
    finir(e);
    liste_t *L = en_cours(e);
    L->n = L->nt = L->ng = 0;
    L->pleine = false;
    passage[e] = true;
    ouvert[e] = -1;
    repere[e] = 0;
}

bool zone(uint32_t cle, uint32_t signature)
{
    bool a_dessiner = px_zone(cle, signature);
    int e = ecran;
    if (rejoue || !passage[e])
        return a_dessiner;
    liste_t *L = en_cours(e);
    ouvert[e] = -1;
    if (!a_dessiner)
        reprendre(e, cle);
    else if (L->ng >= GROUPES_MAX)
        L->pleine = true;
    else
    {
        ouvert[e] = L->ng;
        L->groupes[L->ng++] = (groupe_t){ cle, (uint16_t)L->n, (uint16_t)L->n, false };
    }
    return a_dessiner;
}

void zones_oublier(int e)
{
    px_zones_oublier(e);
    passage[e] = false;
    faite[e] = false;
    listes[e][gardee[e]].ng = 0;
}

// --- Les primitives, telles que l'interface les appelle

void d_rect(int x, int y, int l, int h, couleur_t c)
{
    if (!dehors(x, y, l, h))
        ajouter(TAKO_E_RECT, x, y, l, h, c);
    px_rect(x, y, l, h, c);
}

static uint8_t rayon(int r)
{
    return (uint8_t)(r < 0 ? 0 : (r > 255 ? 255 : r));
}

void d_arrondi(int x, int y, int l, int h, int r, couleur_t c)
{
    tako_element_t *el = dehors(x, y, l, h) ? NULL : ajouter(TAKO_E_ARRONDI, x, y, l, h, c);
    if (el)
        el->rayon = rayon(r);
    px_arrondi(x, y, l, h, r, c);
}

void d_cadre(int x, int y, int l, int h, int r, couleur_t c)
{
    tako_element_t *el = dehors(x, y, l, h) ? NULL : ajouter(TAKO_E_CADRE, x, y, l, h, c);
    if (el)
        el->rayon = rayon(r);
    px_cadre(x, y, l, h, r, c);
}

void d_panneau(int x, int y, int l, int h, int r, couleur_t fond, couleur_t relief)
{
    tako_element_t *el = dehors(x, y, l, h) ? NULL : ajouter(TAKO_E_PANNEAU, x, y, l, h, fond);
    if (el)
    {
        el->rayon = rayon(r);
        el->c2 = relief;
    }
    px_panneau(x, y, l, h, r, fond, relief);
}

void d_pointilles(int x, int y, int l, int h, couleur_t c)
{
    if (!dehors(x, y, l, h))
        ajouter(TAKO_E_POINTILLES, x, y, l, h, c);
    px_pointilles(x, y, l, h, c);
}

void d_ligne(int x0, int y0, int x1, int y1, couleur_t c)
{
    ajouter(TAKO_E_LIGNE, x0, y0, x1, y1, c);
    px_ligne(x0, y0, x1, y1, c);
}

void d_icone(int x, int y, int icone, couleur_t c)
{
    if (icone >= 0 && icone < NB_ICONES && !dehors(x, y, ICONES[icone].l, ICONES[icone].h))
    {
        tako_element_t *el = ajouter(TAKO_E_ICONE, x, y, ICONES[icone].l, ICONES[icone].h, c);
        if (el)
            el->a = (int16_t)icone;
    }
    px_icone(x, y, icone, c);
}

void d_potard(int x, int y, int v, int origine, couleur_t plein, couleur_t vide)
{
    tako_element_t *el = dehors(x, y, POTARD_TAILLE, POTARD_TAILLE)
                             ? NULL : ajouter(TAKO_E_POTARD, x, y, POTARD_TAILLE, POTARD_TAILLE, plein);
    if (el)
    {
        el->c2 = vide;
        el->a = court(v);
        el->b = court(origine);
    }
    px_potard(x, y, v, origine, plein, vide);
}

// Un texte : sa gauche, sa ligne de base, sa largeur sur la DS, et comment
// il était posé (à gauche, centré, calé à droite), pour le reposer de même
// avec une autre police.
static int texte(int x, int y, const police_t *p, couleur_t c, const char *t, int pose)
{
    int n = (int)strlen(t);
    if (n > 0 && n < 512)
    {
        int rang = 1;
        for (int i = 0; i < 6; i++)
            if (POLICES[i] == p)
                rang = i;
        tako_element_t *el = ajouter(TAKO_E_TEXTE, x, y + p->ascendante, d_largeur(p, t), 0, c);
        if (el)
        {
            el->police = (uint8_t)rang;
            el->pose = (uint8_t)pose;
            el->a = (int16_t)texte_garder(en_cours(ecran), t, n);
            el->b = (int16_t)n;
        }
    }
    return px_texte(x, y, p, c, t);
}

int d_texte(int x, int y, const police_t *p, couleur_t c, const char *t)
{
    return texte(x, y, p, c, t, TAKO_A_GAUCHE);
}

int d_textef(int x, int y, const police_t *p, couleur_t c, const char *f, ...)
{
    char buf[80];
    va_list va;
    va_start(va, f);
    vsnprintf(buf, sizeof(buf), f, va);
    va_end(va);
    return texte(x, y, p, c, buf, TAKO_A_GAUCHE);
}

void d_texte_centre(int x, int y, int l, const police_t *p, couleur_t c, const char *t)
{
    texte(x + (l - d_largeur(p, t)) / 2, y, p, c, t, TAKO_CENTRE);
}

void d_texte_droite(int x_droite, int y, const police_t *p, couleur_t c, const char *t)
{
    texte(x_droite - d_largeur(p, t), y, p, c, t, TAKO_A_DROITE);
}

void d_texte_l(int x, int y, int l, const police_t *p, couleur_t c, const char *t)
{
    int a0 = cx0, a1 = cx1, b0 = cy0, b1 = cy1;
    if (x + l < cx1)
        cx1 = x + l;
    texte(x, y, p, c, t, TAKO_A_GAUCHE);
    cx0 = a0;
    cx1 = a1;
    cy0 = b0;
    cy1 = b1;
}

// --- Rejouer, publier

static void rejouer(const tako_element_t *el, const char *textes)
{
    cx0 = el->cx0;
    cy0 = el->cy0;
    cx1 = el->cx1;
    cy1 = el->cy1;
    switch (el->op)
    {
        case TAKO_E_RECT: px_rect(el->x, el->y, el->l, el->h, el->c); break;
        case TAKO_E_ARRONDI: px_arrondi(el->x, el->y, el->l, el->h, el->rayon, el->c); break;
        case TAKO_E_CADRE: px_cadre(el->x, el->y, el->l, el->h, el->rayon, el->c); break;
        case TAKO_E_PANNEAU: px_panneau(el->x, el->y, el->l, el->h, el->rayon, el->c, el->c2); break;
        case TAKO_E_POINTILLES: px_pointilles(el->x, el->y, el->l, el->h, el->c); break;
        case TAKO_E_LIGNE: px_ligne(el->x, el->y, el->l, el->h, el->c); break;
        case TAKO_E_ICONE: px_icone(el->x, el->y, el->a, el->c); break;
        case TAKO_E_POTARD: px_potard(el->x, el->y, el->a, el->b, el->c, el->c2); break;
        case TAKO_E_TEXTE:
        {
            const police_t *p = POLICES[el->police < 6 ? el->police : 1];
            px_texte(el->x, el->y - p->ascendante, p, el->c, textes + (uint16_t)el->a);
            break;
        }
        default: break;
    }
}

// Où un élément peut toucher des pixels (dans sa découpe) ; faux : nulle part.
static bool emprise(const tako_element_t *el, tako_rect_t *r)
{
    int x0 = el->x, y0 = el->y, x1 = el->x + el->l, y1 = el->y + el->h;
    if (el->op == TAKO_E_LIGNE)
    {
        x0 = el->x < el->l ? el->x : el->l;
        x1 = (el->x < el->l ? el->l : el->x) + 1;
        y0 = el->y < el->h ? el->y : el->h;
        y1 = (el->y < el->h ? el->h : el->y) + 1;
    }
    else if (el->op == TAKO_E_TEXTE)
    {
        // de la marge : un accent dépasse en haut, une lettre à gauche
        const police_t *p = POLICES[el->police < 6 ? el->police : 1];
        x0 = el->x - 4;
        x1 = el->x + el->l + 4;
        y0 = el->y - p->ascendante - 4;
        y1 = el->y + p->descendante + 4;
    }
    if (x0 < el->cx0)
        x0 = el->cx0;
    if (y0 < el->cy0)
        y0 = el->cy0;
    if (x1 > el->cx1)
        x1 = el->cx1;
    if (y1 > el->cy1)
        y1 = el->cy1;
    *r = (tako_rect_t){ (int16_t)x0, (int16_t)y0, (int16_t)x1, (int16_t)y1 };
    return x0 < x1 && y0 < y1;
}

static void unir(tako_rect_t *a, tako_rect_t b)
{
    if (b.x0 >= b.x1 || b.y0 >= b.y1)
        return;
    if (a->x0 >= a->x1 || a->y0 >= a->y1)
    {
        *a = b;
        return;
    }
    if (b.x0 < a->x0)
        a->x0 = b.x0;
    if (b.y0 < a->y0)
        a->y0 = b.y0;
    if (b.x1 > a->x1)
        a->x1 = b.x1;
    if (b.y1 > a->y1)
        a->y1 = b.y1;
}

static bool pareils(const publiee_t *A, int i, const publiee_t *B, int j)
{
    tako_element_t a = A->el[i], b = B->el[j];
    if (a.op == TAKO_E_TEXTE && b.op == TAKO_E_TEXTE)
    {
        if (a.b != b.b || memcmp(A->textes + (uint16_t)a.a, B->textes + (uint16_t)b.a, (size_t)a.b))
            return false;
        a.a = b.a = 0;
    }
    return !memcmp(&a, &b, sizeof(a));
}

// Ce qui diffère d'une liste publiée à la suivante : le rectangle à redessiner.
static tako_rect_t difference(const publiee_t *A, const publiee_t *B)
{
    tako_rect_t sale = { 0, 0, 0, 0 }, r;
    int debut = 0, fa = A->n, fb = B->n;
    if (A->n == B->n)
    {
        for (int i = 0; i < A->n; i++)
        {
            if (pareils(A, i, B, i))
                continue;
            if (emprise(&A->el[i], &r))
                unir(&sale, r);
            if (emprise(&B->el[i], &r))
                unir(&sale, r);
        }
        return sale;
    }
    while (debut < fa && debut < fb && pareils(A, debut, B, debut))
        debut++;
    while (fa > debut && fb > debut && pareils(A, fa - 1, B, fb - 1))
    {
        fa--;
        fb--;
    }
    for (int i = debut; i < fa; i++)
        if (emprise(&A->el[i], &r))
            unir(&sale, r);
    for (int i = debut; i < fb; i++)
        if (emprise(&B->el[i], &r))
            unir(&sale, r);
    return sale;
}

static uint16_t brouillon[HAUTEUR * LARGEUR], avant[HAUTEUR * LARGEUR];

static void vider(int e)
{
    for (int i = 0; i < HAUTEUR * LARGEUR; i++)
        brouillon[i] = fond_de(e);
}

#ifdef ESSAI_HOTE
static void bilan(void)
{
    printf("[liste] %d listes rejouées, %d écarts (au plus %d éléments gardés, %d publiés)\n", essai_rejouees,
           essai_ecarts, essai_max, essai_max_publies);
    fflush(stdout);
    if (essai_ecarts)
        _exit(1);
}

int liste_essai_ecarts(void) { return essai_ecarts; }
int liste_essai_rejouees(void) { return essai_rejouees; }

static void ecart(int e, const char *quoi, const uint16_t *a, const uint16_t *b)
{
    essai_ecarts++;
    if (essai_ecarts > 8)
        return;
    int n = 0, x = -1, y = -1;
    for (int i = 0; i < HAUTEUR * LARGEUR; i++)
    {
        if (a[i] != b[i])
        {
            if (!n)
            {
                x = i % LARGEUR;
                y = i / LARGEUR;
            }
            n++;
        }
    }
    printf("  ÉCART [liste] écran %s, %s : %d pixels, le premier en %d, %d\n", e ? "du bas" : "du haut", quoi, n, x,
           y);
}
#endif

static uint64_t empreinte_de(const liste_t *L, int e)
{
    uint64_t h = 0xCBF29CE484222325ull ^ fond_de(e);
    const uint8_t *o = (const uint8_t *)L->el;
    for (size_t i = 0; i < (size_t)L->n * sizeof(L->el[0]); i++)
        h = (h ^ o[i]) * 0x100000001B3ull;
    for (int i = 0; i < L->nt; i++)
        h = (h ^ (uint8_t)L->textes[i]) * 0x100000001B3ull;
    return h | 1;
}

// La liste gardée d'un écran, rejouée sur une image vide : ce qui y change
// des pixels est publié.
static void publier(int e)
{
    const liste_t *L = &listes[e][gardee[e]];
    if (L->pleine)
        return;
    // La même qu'au passage d'avant (le plus souvent) : rien à rejouer. Les
    // essais vérifient que l'écran, lui non plus, n'a pas changé.
    uint64_t empreinte = empreinte_de(L, e);
    bool meme = empreinte == rejouee[e];
    rejouee[e] = empreinte;
#ifdef ESSAI_HOTE
    if (meme && memcmp(essai_ecran[e], tampon[e], sizeof(essai_ecran[e])))
        meme = false;
    memcpy(essai_ecran[e], tampon[e], sizeof(essai_ecran[e]));
#endif
    if (meme)
        return;
    // Comme avant chaque zone redessinée : le son ne doit pas attendre.
    if (dessin_pause)
        dessin_pause();
    uint16_t *vrai = px;
    int ancien = ecran, smin = sale_min[e], smax = sale_max[e];
    decoupe_t d = d_clip_lire();
    rejoue = true;
    ecran = e;
    px = brouillon;
    vider(e);
    neuve.n = neuve.nt = 0;
    // Le fond, toujours le premier.
    neuve.el[neuve.n++] = (tako_element_t){ .op = TAKO_E_RECT, .l = LARGEUR, .h = HAUTEUR, .c = fond_de(e),
                                            .cx1 = LARGEUR, .cy1 = HAUTEUR };
    bool pleine = false;
    for (int i = 0; i < L->n; i++)
    {
        const tako_element_t *el = &L->el[i];
        tako_rect_t r;
        if (!emprise(el, &r))
            continue;
        if (r.x0 < 0)
            r.x0 = 0;
        if (r.y0 < 0)
            r.y0 = 0;
        if (r.x1 > LARGEUR)
            r.x1 = LARGEUR;
        if (r.y1 > HAUTEUR)
            r.y1 = HAUTEUR;
        if (r.x0 >= r.x1 || r.y0 >= r.y1)
            continue;
        size_t large = (size_t)(r.x1 - r.x0) * sizeof(uint16_t);
        for (int y = r.y0; y < r.y1; y++)
            memcpy(&avant[y * LARGEUR + r.x0], &brouillon[y * LARGEUR + r.x0], large);
        rejouer(el, L->textes);
        bool change = false;
        for (int y = r.y0; y < r.y1 && !change; y++)
            change = memcmp(&avant[y * LARGEUR + r.x0], &brouillon[y * LARGEUR + r.x0], large) != 0;
        if (!change)
            continue;
        if (neuve.n >= TAKO_ELEMENTS_MAX)
        {
            pleine = true;
            break;
        }
        tako_element_t p = *el;
        if (p.op == TAKO_E_TEXTE)
        {
            // neuve.textes est aussi grand que ceux d'une liste : il ne déborde pas
            memcpy(neuve.textes + neuve.nt, L->textes + (uint16_t)el->a, (size_t)el->b + 1);
            p.a = (int16_t)neuve.nt;
            neuve.nt += el->b + 1;
        }
        neuve.el[neuve.n++] = p;
    }
#ifdef ESSAI_HOTE
    if (!essai_rejouees)
        atexit(bilan);
    essai_rejouees++;
    if (L->n > essai_max)
        essai_max = L->n;
    if (neuve.n > essai_max_publies)
        essai_max_publies = neuve.n;
    if (!pleine)
    {
        // L'image rejouée est celle de l'écran…
        if (memcmp(brouillon, tampon[e], sizeof(brouillon)))
            ecart(e, "la liste rejouée n'est pas l'écran", brouillon, tampon[e]);
        // … et ce qui est publié suffit à la refaire.
        if (dessin_pause)
            dessin_pause();
        memcpy(avant, brouillon, sizeof(avant));
        vider(e);
        for (int i = 1; i < neuve.n; i++)
            rejouer(&neuve.el[i], neuve.textes);
        if (memcmp(brouillon, avant, sizeof(brouillon)))
            ecart(e, "ce qui est publié ne refait pas l'image", brouillon, avant);
    }
#endif
    px = vrai;
    ecran = ancien;
    sale_min[e] = smin;
    sale_max[e] = smax;
    d_clip_remettre(d);
    rejoue = false;
    if (pleine)
        return;

    const publiee_t *P = &publiees[e];
    bool pareille = numeros[e] && P->n == neuve.n;
    for (int i = 0; pareille && i < neuve.n; i++)
        pareille = pareils(P, i, &neuve, i);
    if (pareille)
        return;
    tako_rect_t sale = numeros[e] ? difference(P, &neuve) : (tako_rect_t){ 0, 0, LARGEUR, HAUTEUR };
    pthread_mutex_lock(&verrou);
    memcpy(publiees[e].el, neuve.el, (size_t)neuve.n * sizeof(neuve.el[0]));
    memcpy(publiees[e].textes, neuve.textes, (size_t)neuve.nt);
    publiees[e].n = neuve.n;
    publiees[e].nt = neuve.nt;
    if (!++numeros[e])
        numeros[e] = 1;
    unir(&sales[e], sale);
    pub_accent = PAL.accent;
    pub_blanc = PAL.blanc;
    pub_live = bas_sombre;
    pthread_mutex_unlock(&verrou);
}

void dessin_envoyer(void)
{
    px_envoyer();
    for (int e = 0; e < 2; e++)
    {
        finir(e);
        if (changee[e] && faite[e])
        {
            changee[e] = false;
            publier(e);
        }
    }
}

int tako_liste(int e, uint32_t *numero, tako_element_t *el, int max, char *textes, int max_textes, tako_etat_t *etat)
{
    if (e < 0 || e > 1)
        return -1;
    int n = -1;
    pthread_mutex_lock(&verrou);
    if (numeros[e] && (numeros[e] != *numero || !lues[e]))
    {
        const publiee_t *P = &publiees[e];
        n = P->n < max ? P->n : max;
        memcpy(el, P->el, (size_t)n * sizeof(el[0]));
        memcpy(textes, P->textes, (size_t)(P->nt < max_textes ? P->nt : max_textes));
        etat->sale = lues[e] && *numero ? sales[e] : (tako_rect_t){ 0, 0, LARGEUR, HAUTEUR };
        etat->accent = pub_accent;
        etat->blanc = pub_blanc;
        etat->live = pub_live;
        sales[e] = (tako_rect_t){ 0, 0, 0, 0 };
        lues[e] = true;
        *numero = numeros[e];
    }
    pthread_mutex_unlock(&verrou);
    return n;
}
