// SON, VOICE : LA PLACE D'UNE PISTE, un phare, la nuit (`maquette/dessins-ds/phare.js`). Son faisceau se pose sur l'eau, là où est le
// son : à gauche, à droite, ou devant nous ; STEREO agrandit sa tache ; ECHO la prolonge en éclats, de plus en plus courts et faibles ;
// VOLUME est le halo autour de la lanterne. Il brille à chaque note. En haut, la piste, et la valeur qu'on tourne.
// v : PAN (-64 à 63), STEREO, ECHO, VOLUME (0 à 127) ; dits[actif] : la valeur ; nom : la piste ; plus : un phare_t.
//
// PAN va jusqu'à 50 dans la maquette, 64 ici : le faisceau est au bord quand le son y est. Porté sans la cachette, que la page ne
// demande jamais.
#include "env.h"

#define X PT(64)
#define Y PT(14)
#define PIED PT(29)
#define HORIZON PT(25)

static int fois(int n, int k) { return (n * k) >> 8; }

// La tour, son balcon au gris n, son fût au gris `fut`
static void tour(const vue_t *V, int n, int fut)
{
    ligne(V, X - PT(5), PT(19), X + PT(5), PT(19), n);
    trait(V, (pt_t[4]){ pt(X - PT(3), PT(19.8)), pt(X - PT(3), PIED), pt(X + PT(3), PIED), pt(X + PT(3), PT(19.8)) }, 4, fut);
    for (int c = -1; c <= 1; c += 2)
        trait(V, (pt_t[3]){ pt(X + c * PT(7), PIED + PT(1.6)), pt(X + c * PT(4.6), PIED), pt(X + c * PT(3), PIED) }, 3, fut);
}

// Les deux points où les bords du faisceau touchent sa tache
static void bords(pt_t B[2], int cx, int cy, int rx, int ry)
{
    if (rx < PT(2))
    {   // presque un point
        B[0] = pt(cx - rx, cy);
        B[1] = pt(cx + rx, cy);
        return;
    }
    // sur le cercle unité, en 1/64 : d, la lanterne vue du centre ; les tangentes sont à d / d² et à racine(d² - 1) / d² de côté
    const int p = (X - cx) * 64 / rx, q = (Y - cy) * 64 / ry, d2 = p * p + q * q, w = (int)racine((uint32_t)maxi(0, d2 - 4096));
    for (int k = 0; k < 2; k++)
    {
        const int c = k ? 1 : -1;
        B[k] = pt(cx + rx * (p * 64 - c * q * w) / d2, cy + ry * (q * 64 + c * p * w) / d2);
    }
}

void dessin_phare(const vue_t *V, const etat_t *E, const musique_t *M)
{
    static const uint16_t LARGE[17] = { 0, 28, 49, 67, 84, 101, 117, 132, 147, 162, 176, 190, 203, 217, 230, 243, 256 };     // (i / 16) ^ 0,8
    static const char *const NOMS[4] = { "PAN", "STEREO", "ECHO", "VOLUME" };
    const phare_t *Q = E->plus;
    const int actif = E->actif;
    const bool libre = actif < 0, arret = Q && Q->arret;
    #define PART_DE(i) (libre || actif == (i) ? 256 : PART(0.42))
    const int feu = arret ? PART(0.67) : E->piste >= 0 && E->piste < 5 ? M->niveau[E->piste] : 0;
    const int a = E->v[0] * 15401 / 64, sx = sinus(a), sy = cosinus(a);                        // 0,235 tour au bord
    const int s16 = E->v[1] * 4096 / 127, R = PT(19) * mel(LARGE[s16 >> 8], LARGE[mini(16, (s16 >> 8) + 1)], s16 & 255) >> 8;
    // la tache de lumière, sur l'eau : au milieu, elle vient vers nous, plus près et plus grande, bien au large de la tour
    const int s2 = (sy * sy) >> 14, pres = (((s2 * s2) >> 14) * s2) >> 20;                         // sy^6, 256 pour 1
    const int cx = X + ((PT(29) * sx) >> 14), cy = PIED + PT(3) + ((PT(8) * sy) >> 14) + pres / 4;
    const int rx = R + ((R * fois(PART(0.45), pres)) >> 8), ry = mini(PT(6) - pres / 4, rx * 77 >> 8);
    pt_t *P = brouillon;

    // le volume : un halo dans la brume ; puis l'horizon
    const int m = E->v[3] * 1024 / 127;                                                         // en 1/256 de halo
    for (int k = 0; k * 256 < m; k++)
        trait(V, P, arc(P, X, Y, PT(10 + k * 3), PT(10 + k * 3), TOUR(-0.32), TOUR(0.32), 0),
              fois(fois(mel(GRIS(9), GRIS(4), k * 256 / 3), mini(m - k * 256, 256)), PART_DE(3)));
    ligne(V, 0, HORIZON, PT(127), HORIZON, libre ? GRIS(5) : GRIS(3));
    // la tour ; la lumière vient vers nous : elle passe devant, et la tour s'efface derrière elle, d'autant plus qu'elle est de face
    const int bois = libre ? GRIS(12) : GRIS(6), fut = maxi(GRIS(3), fois(bois, mel(256, PART(0.35), mini(256, s2 * 294 >> 14))));
    cacher(V, (pt_t[4]){ pt(X - PT(3), PT(19)), pt(X + PT(3), PT(19)), pt(X + PT(3), PIED), pt(X - PT(3), PIED) }, 4);
    tour(V, bois, fut);
    // le faisceau : ses deux bords, sa tache
    const int n = actif == 0 || actif == 1 ? GRIS(15) : fois(mel(GRIS(10), GRIS(15), feu), PART_DE(0));
    pt_t B[2];
    bords(B, cx, cy, rx, ry);
    cacher(V, (pt_t[3]){ pt(X, Y), B[0], B[1] }, 3);
    const int na = arc(P, cx, cy, rx, ry, 0, TOUR(1), 0);
    cacher(V, P, na);
    tour(V, fois(bois, PART(0.35)), fut);
    trait(V, P, na, n);
    for (int k = 0; k < 2; k++)
        trait_degrade(V, (pt_t[2]){ pt(X, Y), B[k] }, 2, fois(n, mel(256, PART(0.3), pres)), fois(n, mel(256, PART(0.9), pres)));

    souffler();
    // l'écho : des éclats sur l'eau, au-delà, de plus en plus courts et faibles ; la lumière y court à chaque temps. De face, ils se
    // décalent d'un côté puis de l'autre, comme un reflet
    static const int8_t DE_COTE[5] = { -4, 5, -3, 4, -1 };
    const int e = E->v[2] * 256 / 127, court = arret ? PART(1.05) : (int)(M->position % PAS(4)) * 6 / 4, haut = cy + ry + PT(3);
    const int ecart = mini(PT(3), (PT(57) - haut) / 4), petit = mini(PT(1), R / 8);
    for (int k = 0, l = mel(mini(fois(R, PART(0.6)), PT(8)), fois(rx, PART(0.56)), pres), g = GRIS(14); k * 256 < e * 5; k++)
    {
        const int x = cx + ((sx * (fois(R, PART(0.55)) + PT(2 + k * 5))) >> 14) + fois(petit, pres) * DE_COTE[k], y = haut + k * ecart;
        const int loin = court - k * 256, eclat = mel(PART(0.6), PART(1.1), decroit(loin * loin >> 8)), long_ = maxi(PT(0.5), l);
        ligne(V, x - long_, y, x + long_, y, mini(GRIS(15), fois(fois(fois(g, mini(256, e * 5 - k * 256)), eclat), PART_DE(2))));
        l = fois(l, PART(0.78));
        g = fois(g, mel(PART(0.62), PART(0.86), e));
    }

    // la lanterne, d'où part la lumière
    cacher(V, (pt_t[5]){ pt(X - PT(3), PT(18.9)), pt(X - PT(4), PT(10)), pt(X, PT(6)), pt(X + PT(4), PT(10)), pt(X + PT(3), PT(18.9)) }, 5);
    for (int c = -1; c <= 1; c += 2)
        ligne(V, X + c * PT(3), PT(10.1), X + c * PT(3), PT(18.9), bois);
    ligne(V, X, PT(6), X, PT(4.6), bois);
    trait(V, (pt_t[4]){ pt(X - PT(4), PT(10)), pt(X, PT(6)), pt(X + PT(4), PT(10)), pt(X - PT(4), PT(10)) }, 4, bois);
    ligne(V, X, PT(13), X, PT(15), mel(GRIS(7), GRIS(15), feu));

    // la piste, aussi grande qu'elle tient dans le ciel à gauche ; la valeur qu'on tourne
    const char *nom = E->nom ? E->nom : "";
    const int gris = libre ? GRIS(15) : GRIS(6), r = largeur_ecart(3, nom, 2) <= 44 ? 3 : largeur_ecart(2, nom, 2) <= 44 ? 2 : 0;
    if (r)
        texte_ecart(V, r, PT(1), PT(1), nom, gris, 2);
    else
        texte(V, 0, PT(1), PT(1), nom, gris);
    char t[8];
    if (!libre)
        texte_a_droite(V, 3, PT(126), PT(1), dit(E, actif, t), GRIS(15));
    for (int i = 0; i < 4; i++)
        texte_au_centre(V, 0, PT(16 + i * 32), PT(59), NOMS[i], gris_mot(actif, i));
    #undef PART_DE
}
