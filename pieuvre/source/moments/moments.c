// Les moments : voir moments.h.
#include <string.h>
#include "moments.h"
#include "films.h"

// --- Rejouer ----------------------------------------------------------------------------------------------------------------------------

static int seize(const uint8_t *p) { return (int16_t)(p[0] | p[1] << 8); }

// Une ligne : son premier point, puis d'un écart à l'autre.
static int derouler(pt_t *P, const uint8_t *f, int x, int y)
{
    int n = *f++; P[0] = pt(x * 4, y * 4);
    for (int i = 1; i < n; i++)
    {
        if (*f == 128) { x += seize(f + 1); y += seize(f + 3); f += 5; } else { x += (int8_t)f[0]; y += (int8_t)f[1]; f += 2; }
        P[i] = pt(x * 4, y * 4);
    }
    return n;
}
static void rejouer(const vue_t *V, const film_t *F, int i)
{
    static pt_t P[255]; vue_t W = *V;
    for (int s = F->images[i]; s < F->images[i + 1]; s++)
    {
        const geste_t *G = &F->gestes[F->suites[s] & 1023];
        for (int n = F->suites[s] >> 10; n >= 0; n--, G++)
        {
            const uint8_t *f = F->formes + G->forme; const int x = G->x * 4, y = G->y * 4;
            switch (G->sorte)
            {
                case TRAIT: trait(&W, P, derouler(P, f, G->x, G->y), G->gris); break;
                case GROS: trait_epais(&W, P, derouler(P, f + 2, G->x, G->y), G->gris, seize(f)); break;
                case GRAIN: grain_gros(&W, x, y, G->gris, f[0] * 16); break;
                case CARRE: carre(&W, x, y, f[0] * 4, f[1] * 4, G->gris); break;
                case CACHE: cacher(&W, P, derouler(P, f, G->x, G->y)); break;
                default: W = vue_fenetre(V, f[0], f[1], f[2], f[3]);
            }
        }
    }
}

// --- Les mots ---------------------------------------------------------------------------------------------------------------------------

#define SOUS GRIS(8)                            // un nom, sous son titre
// Vider un rectangle donné en points : les pixels dont le milieu est dedans, comme `cacher`, six fois moins cher.
static void vider_points(const vue_t *V, int x0, int y0, int x1, int y1)
{
    #define BORD(o, p) (((o) + (p) * V->z + 511) >> 10)
    const int x = BORD(V->x, x0), y = BORD(V->y, y0); vider(V, x, y, BORD(V->x, x1) - x, BORD(V->y, y1) - y);
    #undef BORD
}
// Un nom en petites capitales, raccourci pour `l` points.
static void nom(const vue_t *V, int x, int y, const char *s, int l, int cote, int gris)
{
    char t[48]; if (!s) return;
    bref(t, sizeof t, s, l);
    if (cote == GAUCHE) texte(V, 0, x, y, t, gris); else if (cote == DROITE) texte_a_droite(V, 0, x, y, t, gris); else texte_au_centre(V, 0, x, y, t, gris);
}
// Le nom d'une scène au plus grand qui tienne : `large` points en 5 et en 4, `serre` en 3 ; rend son rayon.
static int rayon(const char *s, int large, int serre) { for (int r = 5; r > 2; r--) if (largeur_texte(r, s) <= (r > 3 ? large : serre)) return r; return 2; }

// ETIRE : les notes du motif dans leur cadre, puis les mêmes encore, qui naissent.
static void motif(const vue_t *V, const int16_t *plus, const moment_t *M)
{
    const int l = plus[0], pas = plus[1], tire = plus[2]; int bas = 127, haut = 0;
    for (int i = 0; i < M->nb; i++) { bas = mini(bas, M->notes[i].note); haut = maxi(haut, M->notes[i].note); }
    const int h = maxi(haut - bas, 1);
    for (int m = 0; m < 2; m++) for (int i = 0; i < M->nb; i++)
    {
        const motif_t *q = &M->notes[i];
        const int x = (PT(64 - l + 3) + (q->pas + 16 * m) * pas + 32) & ~63, e = maxi(PT(1), q->longueur * pas - PT(2)), y = PT(36) - (q->note - bas) * PT(6) / h;
        if (x + e < PT(64 + l - 1)) ligne(V, x, y, x + e, y, m ? (GRIS(15) * tire) >> 8 : GRIS(9));
    }
}

// Un signe en UTF-8 : ses octets ; ceux d'un texte.
static int octets(const char *s) { int n = 1; while (n < 4 && (s[n] & 0xC0) == 0x80) n++; return n; }
static int signes(const char *s) { int n = 0; for (; *s; s += octets(s)) n++; return n; }

// DROP : le nom est posé sur l'eau, en deux moitiés qui s'écartent quand elle tombe ; au choc, chaque lettre part en l'air, d'autant plus
// haut qu'elle est près, puis retombe et flotte. `age` : depuis le choc, en 1/256 de pas.
static void lettres_du_drop(const vue_t *V, const int16_t *plus, int age, const char *s)
{
    enum { EAU = 50, TROU = 14 };
    const int ouvre = plus[0], bond = plus[1], bat = plus[2], n = signes(s); const int16_t *houle = plus + 3;
    char cotes[2][32] = { "", "" }; int l[2], r = 5; if (!n) return;
    const char *milieu = s; for (int i = 0; i < (n + 1) / 2; i++) milieu += octets(milieu);
    memcpy(cotes[0], s, (size_t)(milieu - s)); strcpy(cotes[1], milieu);
    for (; r > 2; r--) if (maxi(largeur_texte(r, cotes[0]), largeur_texte(r, n > 1 ? cotes[1] : "I")) <= 62 - TROU) break;
    const int e = ecart_fin(r); l[0] = largeur_texte(r, cotes[0]); l[1] = n > 1 ? largeur_texte(r, cotes[1]) : 0;
    const int serre = 64 - (l[0] + e + l[1]) / 2;
    for (int c = 0, i = 0; c < 2; c++)
    {
        int x = mel(PT(serre + (c ? l[0] + e : 0)), PT(c ? 64 + TROU : 64 - TROU + 1 - l[0]), ouvre);
        for (const char *p = cotes[c]; *p; p += octets(p), i++)
        {
            char signe[5] = ""; memcpy(signe, p, (size_t)octets(p)); const int w = largeur_texte(r, signe), d = absolu(x + PT(w) / 2 - PT(64)) >> 6;
            const int v = age - ((d - TROU) * 37 >> 3), vol = PAS(6.2) - (d * 33 >> 3);         // 0,018 et 0,016 pas par point
            int h = age < 0 ? bond : 0;
            if (v > 0 && v < vol) { const int f = (((v * (vol - v)) << 2) / vol * 256) / vol; h = (((EAU - 4 * r - 5) * f >> 2) * (218 + ((hasard(i, 3) * 77) >> 16))) >> 8; }      // une cloche, à 15 % près
            int monte = 0; for (int q = maxi(x, 0) >> 7, z = mini((x + PT(w)) >> 7, 63); q <= z; q++) monte = maxi(monte, houle[q]);
            const int y = maxi(PT(1), PT(EAU - 3 - 4 * r) - monte - h - (v >= vol ? bat : 0));
            vider_points(V, x - PT(0.4), y - PT(0.4), x + PT(w) - PT(0.6), y + PT(4 * r) + PT(0.4)); texte(V, r, x, y, signe, GRIS(15)); x += PT(w + e);
        }
    }
}

static void mots(const vue_t *V, int quel, int temps, const int16_t *plus, const moment_t *M)
{
    char t[24]; const char *quoi = M->quoi ? M->quoi : ""; int r;
    switch (quel)
    {
        case COFFRE: texte(V, 4, PT(3), PT(20), "SAVED", GRIS(15)); nom(V, PT(4), PT(43), M->mot, 58, GAUCHE, SOUS); break;
        case CARILLON: court(t, sizeof t, quoi, 3); texte_a_droite(V, 6, PT(125), PT(5), t, GRIS(15)); nom(V, PT(125), PT(34), M->mot, 48, DROITE, SOUS); break;
        case BALAI: texte(V, 4, PT(3), PT(3), "CLEAR", GRIS(15)); nom(V, PT(124), PT(15), M->mot, 60, DROITE, SOUS); break;
        case ETIRE: motif(V, plus, M); texte(V, 4, PT(2), PT(2), "DOUBLE", GRIS(15)); nombre(t, M->valeur, false); strcat(t, " BARS"); texte_a_droite(V, 0, PT(125), PT(13), t, SOUS); break;
        case COPIE: texte_au_centre(V, 3, PT(64), PT(42), "COPY", GRIS(15)); nom(V, PT(64), PT(58), M->mot, 120, MILIEU, SOUS); break;
        case OUPS: texte_au_centre(V, 3, PT(64), PT(1), "OOPS", GRIS(15)); nom(V, PT(64), PT(18), M->mot, 120, MILIEU, SOUS); break;
        case OEUF: texte(V, 4, PT(68), PT(8), "NEW", GRIS(15)); texte(V, 4, PT(68), PT(30), "SONG", GRIS(15)); nom(V, PT(69), PT(53), M->mot, 57, GAUCHE, SOUS); break;
        case CASQUE: texte_a_droite(V, 3, PT(126), PT(19), "LISTEN", GRIS(15)); nom(V, PT(125), PT(38), M->mot, 46, DROITE, SOUS); break;
        case LOUPE: texte(V, 3, PT(3), PT(14), M->quoi ? M->quoi : "MISSING", GRIS(15)); nom(V, PT(4), PT(33), M->mot, 66, GAUCHE, SOUS); break;
        case ENREGISTRE: texte(V, 4, PT(60), PT(9), "REC", GRIS(15)); texte_a_droite(V, 4, PT(125), PT(9), nombre(t, M->valeur, false), GRIS(15)); texte_a_droite(V, 0, PT(125), PT(29), M->valeur > 1 ? "BARS" : "BAR", GRIS(7)); break;
        case ATTEND: texte(V, 3, PT(3), PT(26), "LOADING", GRIS(15)); nom(V, PT(3), PT(45), M->mot, 62, GAUCHE, SOUS); break;
        case CHUT: texte(V, 5, PT(4), PT(8), "MUTE", GRIS(15)); nom(V, PT(4), PT(36), M->mot, 68, GAUCHE, SOUS); break;
        case TAPE: texte_a_droite(V, 8, PT(125), PT(12), nombre(t, borne(M->valeur, 0, 999), false), GRIS(15)); texte(V, 0, PT(113), PT(53), "TAP", SOUS); break;
        case BOCAL: court(t, sizeof t, quoi, 9); if (signes(t) > 6) texte_ecart(V, 3, PT(50), PT(20), t, GRIS(15), 2); else texte(V, 4, PT(50), PT(20), t, GRIS(15)); nom(V, PT(51), PT(45), M->mot, 75, GAUCHE, SOUS); break;
        default:
            court(t, sizeof t, M->mot ? M->mot : "", 9); if (!*t) return;
            if (quel == INTRO) { r = rayon(t, 56, 63); texte(V, r, PT(2), PT(61 - 4 * r), t, GRIS(15)); }
            else if (quel == VERSE) { r = rayon(t, 62, 66); texte_a_droite(V, r, PT(125), PT(30 - 2 * r), t, GRIS(15)); }
            else if (quel == OUTRO) { r = rayon(t, 58, 66); texte(V, r, PT(3), PT(26 - 2 * r), t, GRIS(15)); }
            else if (quel == DROP) lettres_du_drop(V, plus, temps - PAS(4), t);
            else
            {   // BREAK : il s'éclaire doucement, loin d'elle
                r = rayon(t, 57, 58); const int n = (15 * lisse((temps + PAS(2)) / 6) + 128) >> 8;
                vider_points(V, 0, 0, PT(largeur_texte(r, t) + 5), PT(4 * r + 6)); texte(V, r, PT(2), PT(2), t, GRIS(1) * maxi(1, n));
            }
    }
}

// --- Quelle image -----------------------------------------------------------------------------------------------------------------------

int32_t moment_dure(int quel) { return quel < 0 || quel >= NB_MOMENTS || quel == BOUTEILLE ? 0 : quel == YOYO ? PAS(10) : FILMS[quel].dure * PAS(1); }
int moment_image(int quel, int32_t temps)
{
    if (quel < 0 || quel >= NB_MOMENTS) return 0;
    if (quel == BOUTEILLE || quel == YOYO) return maxi(temps, 0) / PAS(1);
    const film_t *F = &FILMS[quel]; if (temps == REPOS) return F->nb - 1;
    const int i = maxi(temps, 0) / PAS(1); return F->boucle ? i % F->boucle : mini(i, F->nb - 1);
}
void moment_du_film(const vue_t *V, const void *film, int quel, int i, const moment_t *M)
{
    const film_t *F = film; rejouer(V, F, i); mots(V, quel, F->de + i * PAS(1), F->plus ? F->plus + i * F->nb_plus : 0, M);
}
void moment(const vue_t *V, int quel, int32_t temps, const moment_t *M)
{
    if (quel < 0 || quel >= NB_MOMENTS) return;
    const int i = moment_image(quel, temps);
    if (quel != BOUTEILLE && quel != YOYO) { moment_du_film(V, &FILMS[quel], quel, i, M); return; }
    const etat_t E = { .v = { M->valeur }, .actif = -1, .piste = -1, .nom = M->mot }; const musique_t T = { .horloge = (uint32_t)(i * PAS(1)) };
    (quel == YOYO ? dessin_yoyo : dessin_bouteille)(V, &E, &T);
}
