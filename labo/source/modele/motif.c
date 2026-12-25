// TakoTakt Lab : les motifs de PLAY (voir motif.h).

#include <string.h>

#include "modele/motif.h"
#include "moteur/moteur.h"

void a_jouer_faire(const a_jouer_t *notes, int n)
{
    for (int i = 0; i < n; i++)
    {
        if (notes[i].quoi == JOUER_ON)
            labo_note_on(notes[i].note, notes[i].velocite);
        else if (notes[i].quoi == JOUER_OFF)
            labo_note_off(notes[i].note);
    }
}

// ---------------------------------------------------------------------------
// L'horloge

#define BASE (60u * HORLOGE_BUS)            // un tic
_Static_assert((uint64_t)TOPS_PAR_TRAME * 240u * TICS_NOIRE < 0xFFFFFFFFu, "la vitesse tient sur 32 bits");

// Ce qui est posé dans le bloc ouvert ; un seul joueur en ouvre un à la fois.
typedef struct
{
    uint32_t tic;
    uint8_t rang;           // au même tic : le plus petit d'abord
    a_jouer_t e;
} pose_t;
static pose_t poses[A_JOUER_MAX];
static int nb_poses;

enum { RANG_COUPE, RANG_ON, RANG_OFF_LIE };

static uint32_t vitesse_de(int tempo)
{
    return TOPS_PAR_TRAME * (uint32_t)borner(tempo, 40, 240) * TICS_NOIRE;
}

uint32_t joueur_tics(uint32_t trames, int tempo)
{
    return (uint32_t)((uint64_t)trames * vitesse_de(tempo) / BASE);
}

void joueur_lancer(joueur_t *j, bool lie)
{
    memset(j, 0, sizeof(*j));
    j->joue = true;
    j->lie = lie;
}

void joueur_ouvrir(joueur_t *j, int tempo)
{
    j->vitesse = vitesse_de(tempo);
    // Le dernier tic qui tombe dans le bloc est celui de sa dernière trame. Une
    // quarantaine de tours au plus : moins cher qu'une division sur 64 bits.
    uint64_t t = j->reste + (uint64_t)j->vitesse * (BLOC - 1);
    uint32_t dernier = j->tic;
    for (; t >= BASE; t -= BASE)
        dernier++;
    j->nb = dernier + 1 - j->de;
    nb_poses = 0;
}

static void poser(uint32_t tic, int rang, int quoi, int note, int velocite)
{
    if (nb_poses < A_JOUER_MAX)
        poses[nb_poses++] = (pose_t){ tic, (uint8_t)rang, { 0, (uint8_t)quoi, (uint8_t)note, (uint8_t)velocite } };
}

static void tenue_oter(joueur_t *j, int i)
{
    // L'ordre reste : la plus ancienne en tête.
    for (int k = i + 1; k < j->nb_tenues; k++)
        j->tenues[k - 1] = j->tenues[k];
    j->nb_tenues--;
}

void joueur_note(joueur_t *j, uint32_t tic, int note, int velocite, uint32_t duree)
{
    // Il reste toujours la place des fins de tout ce qui est tenu.
    if (note < 0 || note > 127 || nb_poses + 2 + j->nb_tenues >= A_JOUER_MAX)
        return;
    uint32_t fin = tic + duree;
    for (int i = 0; i < j->nb_tenues; i++)
    {
        if (j->tenues[i].note != note)
            continue;
        if (j->tenues[i].debut == tic)
        {
            // Deux fois la même au même tic (deux notes calées ensemble) : une seule, la plus longue.
            if (duree == JOUEUR_SANS_FIN)
                j->tenues[i].sans_fin = true;
            else if ((int32_t)(fin - j->tenues[i].fin) > 0)
                j->tenues[i].fin = fin;
            return;
        }
        // Encore tenue : lâchée d'abord, pour qu'elle reparte.
        bool finie = !j->tenues[i].sans_fin && (int32_t)(j->tenues[i].fin - tic) < 0;
        poser(finie ? j->tenues[i].fin : tic, RANG_COUPE, JOUER_OFF, note, 0);
        tenue_oter(j, i);
        break;
    }
    if (j->nb_tenues == JOUEUR_TENUES)
    {
        // Trop de notes : la plus ancienne s'en va, sauf si toutes partent ici.
        if (j->tenues[0].debut == tic)
            return;
        poser(tic, RANG_COUPE, JOUER_OFF, j->tenues[0].note, 0);
        tenue_oter(j, 0);
    }
    poser(tic, RANG_ON, JOUER_ON, note, borner(velocite, 1, 127));
    j->tenues[j->nb_tenues].debut = tic;
    j->tenues[j->nb_tenues].fin = fin;
    j->tenues[j->nb_tenues].note = (uint8_t)note;
    j->tenues[j->nb_tenues].sans_fin = duree == JOUEUR_SANS_FIN;
    j->nb_tenues++;
}

void joueur_lacher(joueur_t *j, uint32_t tic, int note)
{
    for (int i = 0; i < j->nb_tenues; i++)
        if (j->tenues[i].note == note)
        {
            j->tenues[i].fin = tic;
            j->tenues[i].sans_fin = false;
        }
}

void joueur_clic(joueur_t *j, uint32_t tic, bool fort)
{
    if (nb_poses + 1 + j->nb_tenues < A_JOUER_MAX)
        poser(tic, RANG_COUPE, fort ? JOUER_CLIC_FORT : JOUER_CLIC, 0, 0);
}

// La première trame du bloc qui ne précède pas ce tic.
static int trame_de(const joueur_t *j, uint32_t tic)
{
    if ((int32_t)(tic - j->tic) <= 0)
        return 0;
    uint64_t t = (uint64_t)(tic - j->tic) * BASE - j->reste;
    return borner((int)((t + j->vitesse - 1) / j->vitesse), 0, BLOC - 1);
}

int joueur_fermer(joueur_t *j, a_jouer_t notes[A_JOUER_MAX])
{
    for (int i = 0; i < j->nb_tenues; )
    {
        if (j->tenues[i].sans_fin || (int32_t)(j->tenues[i].fin - (j->de + j->nb)) >= 0)
        {
            i++;
            continue;
        }
        // Une fin déjà passée (un réglage changé) : tout de suite.
        uint32_t fin = j->tenues[i].fin;
        poser((int32_t)(fin - j->de) < 0 ? j->de : fin, j->lie ? RANG_OFF_LIE : RANG_COUPE, JOUER_OFF,
              j->tenues[i].note, 0);
        tenue_oter(j, i);
    }
    // Dans l'ordre : le tic, puis le rang, puis l'ordre où elles ont été posées.
    for (int i = 1; i < nb_poses; i++)
    {
        pose_t p = poses[i];
        int k = i;
        for (; k > 0; k--)
        {
            int32_t d = (int32_t)(poses[k - 1].tic - p.tic);
            if (d < 0 || (d == 0 && poses[k - 1].rang <= p.rang))
                break;
            poses[k] = poses[k - 1];
        }
        poses[k] = p;
    }
    int n = nb_poses;
    for (int i = 0; i < n; i++)
    {
        notes[i] = poses[i].e;
        notes[i].trame = (uint8_t)(i && poses[i].tic == poses[i - 1].tic ? notes[i - 1].trame : trame_de(j, poses[i].tic));
    }
    nb_poses = 0;
    // Le bloc suivant.
    uint64_t t = j->reste + (uint64_t)j->vitesse * BLOC;
    for (; t >= BASE; t -= BASE)
        j->tic++;
    j->reste = (uint32_t)t;
    j->de += j->nb;
    return n;
}

int joueur_arreter(joueur_t *j, a_jouer_t notes[A_JOUER_MAX])
{
    int n = 0;
    for (int i = 0; i < j->nb_tenues; i++)
        notes[n++] = (a_jouer_t){ 0, JOUER_OFF, j->tenues[i].note, 0 };
    j->nb_tenues = 0;
    j->joue = false;
    return n;
}

// ---------------------------------------------------------------------------
// BEAT

// Les motifs tout faits : un rang par coup, dans l'ordre de la prise (le grave,
// le claquant, puis les petits), deux mesures. « X » fort, « x » moyen, « o »
// doux. La première mesure de TEK est celle de la planche.
#define RANGS 6
static const char *const MOTIFS[BEAT_YOURS][RANGS] =
{
    {   // FOUR : le coup à chaque temps, le second sur 2 et 4, le troisième entre
        "X...X...X...X..." "X...X...X...X...",
        "....X.......X..." "....X.......X...",
        "..X...X...X...X." "..X...X...X...X.",
        "................" "..............x.",
        "................" "................",
        "................" "...............x",
    },
    {   // BREAK : le premier se déplace, le second a des fantômes
        "X.X.......XX...." "X.X.......X.....",
        "....X..o.o..X..o" "....X..o.o....X.",
        "X.x.X.x.X.x.X.x." "X.x.X.x.X.x.X.x.",
        "................" "..........x.....",
        "................" "................",
        "..............x." "................",
    },
    {   // TEK
        "X...X...X...X..." "X...X...X...X.X.",
        "....X.......X..." "....X.......X...",
        "..X...X...X...X." "..X...X...X...X.",
        ".......X.......X" ".......X.....X.X",
        "................" "................",
        "..........X....." "..X.......X.....",
    },
    {   // HALF : à demi-tempo, le second sur le 3
        "X.........X....." "X..X......X.....",
        "........X......." "........X......o",
        "X...x...X...x..." "X...x...X...x.x.",
        "......x........." "......x.........",
        "................" "................",
        "................" "............x...",
    },
};

int beat_force(int motif, const beat_yours_t *y, int coup, int pas)
{
    if (coup < 0 || coup >= BEAT_COUPS || pas < 0 || pas >= BEAT_PAS_MAX)
        return FORCE_RIEN;
    if (motif == BEAT_YOURS)
        return y ? y->forces[coup][pas >> 2] >> (2 * (pas & 3)) & 3 : FORCE_RIEN;
    if (motif < 0 || motif > BEAT_YOURS || coup >= RANGS)
        return FORCE_RIEN;
    switch (MOTIFS[motif][coup][pas])
    {
        case 'X': return FORCE_FORT;
        case 'x': return FORCE_MOYEN;
        case 'o': return FORCE_DOUX;
        default: return FORCE_RIEN;
    }
}

void beat_poser(beat_yours_t *y, int coup, int pas, int force)
{
    if (coup < 0 || coup >= BEAT_COUPS || pas < 0 || pas >= BEAT_PAS_MAX)
        return;
    int d = 2 * (pas & 3);
    uint8_t *o = &y->forces[coup][pas >> 2];
    *o = (uint8_t)((*o & ~(3 << d)) | borner(force, FORCE_RIEN, FORCE_FORT) << d);
}

bool beat_basculer(beat_yours_t *y, int coup, int pas)
{
    bool joue = beat_force(BEAT_YOURS, y, coup, pas) == FORCE_RIEN;
    beat_poser(y, coup, pas, joue ? FORCE_FORT : FORCE_RIEN);
    return joue;
}

void beat_effacer(beat_yours_t *y)
{
    memset(y, 0, sizeof(*y));
}

bool beat_vide(const beat_yours_t *y)
{
    static const beat_yours_t VIDE;
    return !memcmp(y, &VIDE, sizeof(VIDE));
}

void beat_copier(beat_yours_t *y, int motif)
{
    if (motif < 0 || motif >= BEAT_YOURS)
        return;
    beat_effacer(y);
    for (int c = 0; c < RANGS; c++)
        for (int p = 0; p < BEAT_PAS_MAX; p++)
            beat_poser(y, c, p, beat_force(motif, NULL, c, p));
}

static struct
{
    joueur_t j;
    uint32_t debut;             // le tic où commence le pas suivant, avant SWING
    int pas;                    // son rang
    int ici;                    // le dernier joué
    int8_t saute[BEAT_COUPS];   // le pas que le doigt vient de jouer, à ne pas redire ; −1
} B = { .ici = -1 };

void beat_lancer(void)
{
    joueur_lancer(&B.j, false);
    B.debut = 0;
    B.pas = 0;
    B.ici = -1;
    memset(B.saute, -1, sizeof(B.saute));
}

int beat_arreter(a_jouer_t notes[A_JOUER_MAX])
{
    B.ici = -1;
    return joueur_arreter(&B.j, notes);
}

bool beat_joue(void)
{
    return B.j.joue;
}

int beat_place(void)
{
    return B.j.joue ? B.ici : -1;
}

// De combien un pas est retardé.
static uint32_t retard_pas(int pas, int swing)
{
    return pas & 1 ? (uint32_t)borner(swing, 0, 100) * (TICS_PAS / 200) : 0;
}

static int nombre_pas(const beat_t *b)
{
    return b->pas <= 8 ? 8 : (b->pas <= 16 ? 16 : 32);
}

int beat_bloc(const beat_t *b, const beat_yours_t *y, a_jouer_t notes[A_JOUER_MAX])
{
    static const uint8_t PART[4] = { 0, 40, 70, 100 };
    if (!B.j.joue)
        return 0;
    joueur_ouvrir(&B.j, b->tempo);
    B.pas &= nombre_pas(b) - 1;
    for (;;)
    {
        uint32_t t = B.debut + retard_pas(B.pas, b->swing);
        if ((int32_t)(t - (B.j.de + B.j.nb)) >= 0)
            break;
        if ((int32_t)(t - B.j.de) < 0)
            t = B.j.de;             // SWING baissé entre-temps
        for (int c = 0; c < b->coups && c < BEAT_COUPS; c++)
        {
            int f = beat_force(b->motif, y, c, B.pas);
            if (f && B.saute[c] != B.pas)
                joueur_note(&B.j, t, b->note + c, b->velocite * PART[f] / 100, JOUEUR_SANS_FIN);
            if (B.saute[c] == B.pas)
                B.saute[c] = -1;
        }
        B.ici = B.pas;
        B.debut += TICS_PAS;
        B.pas = (B.pas + 1) & (nombre_pas(b) - 1);
    }
    return joueur_fermer(&B.j, notes);
}

int beat_taper(const beat_t *b, beat_yours_t *y, int coup, int velocite, int retard)
{
    if (coup < 0 || coup >= BEAT_COUPS)
        return -1;
    int n = nombre_pas(b), mieux = 0;
    if (!B.j.joue)
    {
        beat_lancer();
    }
    else
    {
        // Où en était ce qu'on entendait, compté du début du pas suivant.
        int32_t ou = (int32_t)(B.j.tic - B.debut) - (int32_t)joueur_tics((uint32_t)borner(retard, 0, 8192), b->tempo);
        int32_t ecart = INT32_MAX;
        for (int k = 1; k >= -n; k--)
        {
            int32_t d = ou - (k * (int32_t)TICS_PAS + (int32_t)retard_pas(B.pas + k, b->swing));
            if (d < 0)
                d = -d;
            if (d < ecart)
            {
                ecart = d;
                mieux = k;
            }
        }
    }
    int pas = (B.pas + mieux) & (n - 1);
    if (mieux >= 0)
        B.saute[coup] = (int8_t)pas;        // pas encore joué : le doigt l'a fait
    int v = velocite * 100 / borner(b->velocite, 1, 127);
    beat_poser(y, coup, pas, v < 55 ? FORCE_DOUX : (v < 85 ? FORCE_MOYEN : FORCE_FORT));
    return pas;
}

// ---------------------------------------------------------------------------
// L'ordre d'une boucle

static struct
{
    joueur_t j;
    int n;                                  // les cases
    uint32_t bords[BOUCLE_TRANCHES + 1];    // tels que reçus
    int mesures;
    uint32_t place[BOUCLE_TRANCHES + 1];    // les mêmes, en tics depuis le début de la boucle
    uint32_t debut;             // le tic où commence la case suivante, avant SWING
    int la_case, tour;          // la case suivante ; le tour de la boucle
    int ici, tranche, tour_ici; // ce qui joue
    int touchee;                // le pad qui attend sa case ; −1
    int tenue;                  // le pad encore tenu ; −1
    int cases_tenues;           // les cases qu'il a déjà prises
    uint32_t begaie, begaie_pas, fin;   // la prochaine redite, leur écart, la fin de la case
    bool notee;
} L = { .ici = -1, .touchee = -1, .tenue = -1 };

#define BEGAIE_MIN (TICS_PAS / 4)           // jamais plus serré : 15 ms à 240

static uint32_t boucle_longueur(void)
{
    return L.place[L.n];
}

void boucle_couper(const uint32_t *bords, int n, int mesures)
{
    n = borner(n, 1, BOUCLE_TRANCHES);
    mesures = borner(mesures, 1, 16);
    if (n == L.n && mesures == L.mesures && !memcmp(bords, L.bords, sizeof(bords[0]) * (size_t)(n + 1)))
        return;
    // Où en était la boucle.
    uint32_t avant = L.n ? (boucle_longueur() + L.place[L.la_case] - (L.debut - L.j.tic)) % boucle_longueur() : 0;
    memcpy(L.bords, bords, sizeof(bords[0]) * (size_t)(n + 1));
    L.n = n;
    L.mesures = mesures;
    uint32_t longueur = (uint32_t)mesures * TICS_MESURE, total = bords[n] - bords[0];
    for (int i = 0; i <= n; i++)
        L.place[i] = total ? (uint32_t)((uint64_t)(bords[i] - bords[0]) * longueur / total) : (uint32_t)i * longueur / (uint32_t)n;
    if (!L.j.joue)
        return;
    // En lecture : la même place, et la première case qui n'est pas commencée.
    avant %= longueur;
    L.la_case = 0;
    while (L.la_case < n && L.place[L.la_case] < avant)
        L.la_case++;
    L.debut = L.j.tic + L.place[L.la_case] - avant;
    if (L.la_case == n)
    {
        L.la_case = 0;
        L.tour++;
    }
    if (L.touchee >= n)
        L.touchee = -1;
    if (L.tenue >= n)
        L.tenue = -1;
    if (L.ici >= n)
        L.ici = n - 1;
}

int boucle_cases(void)
{
    return L.n;
}

void boucle_lancer(void)
{
    if (!L.n)
        return;
    joueur_lancer(&L.j, false);
    L.debut = L.begaie = L.fin = 0;
    L.la_case = L.tour = L.tour_ici = L.tranche = L.cases_tenues = 0;
    L.ici = L.touchee = L.tenue = -1;
}

int boucle_arreter(a_jouer_t notes[A_JOUER_MAX])
{
    L.ici = L.touchee = L.tenue = -1;
    return joueur_arreter(&L.j, notes);
}

bool boucle_joue(void)
{
    return L.j.joue;
}

int boucle_place(int *tranche)
{
    if (tranche)
        *tranche = L.j.joue && L.ici >= 0 ? L.tranche : -1;
    return L.j.joue ? L.ici : -1;
}

int boucle_passe(void)
{
    return L.j.joue ? L.tour_ici : 0;
}

int boucle_tete(void)
{
    if (!L.j.joue)
        return -1;
    uint32_t longueur = boucle_longueur();
    uint32_t t = (L.place[L.la_case] + longueur - (L.debut - L.j.tic)) % longueur;
    return (int)(t * 1000 / longueur);
}

bool boucle_toucher(int tranche)
{
    if (!L.j.joue || tranche < 0 || tranche >= L.n)
        return false;
    if (L.tenue == tranche)
        return true;                        // déjà tenue
    L.cases_tenues = 0;
    L.touchee = L.tenue = tranche;
    return true;
}

void boucle_lever(void)
{
    L.tenue = -1;
    L.cases_tenues = 0;
}

int boucle_tranche(int ordre, const ordre_yours_t *y, int la_case, int n, int tour)
{
    if (la_case < 0 || la_case >= n || n > BOUCLE_TRANCHES)
        return 0;
    switch (ordre)
    {
        case ORDRE_DEMI: return ((tour & 1) * n + la_case) / 2;
        case ORDRE_DOUBLE: return 2 * la_case % n;
        case ORDRE_ENVERS: return n - 1 - la_case;
        case ORDRE_YOURS:
        {
            int t = y ? y->tranches[la_case] : 0;
            return t >= 1 && t <= n ? t - 1 : la_case;
        }
        default: return la_case;
    }
}

void boucle_copier(ordre_yours_t *y, int ordre, int n)
{
    ordre_yours_t neuf = { { 0 } };
    for (int i = 0; i < n && i < BOUCLE_TRANCHES; i++)
        neuf.tranches[i] = (uint8_t)(boucle_tranche(ordre, y, i, n, 0) + 1);
    *y = neuf;
}

bool boucle_notee(void)
{
    bool n = L.notee;
    L.notee = false;
    return n;
}

static uint32_t retard_case(int i, int swing)
{
    return i & 1 ? (L.place[i + 1] - L.place[i]) * (uint32_t)borner(swing, 0, 100) / 200 : 0;
}

int boucle_bloc(const boucle_t *b, ordre_yours_t *y, a_jouer_t notes[A_JOUER_MAX])
{
    if (!L.j.joue)
        return 0;
    joueur_ouvrir(&L.j, b->tempo);
    uint32_t apres = L.j.de + L.j.nb;
    int gate = borner(b->gate, 10, 100);
    for (;;)
    {
        // Le bégaiement, tant que le pad qui joue est tenu : la tranche repart, et
        // va au bout de la case si on la lâche.
        while (L.begaie_pas && L.tenue >= 0 && L.tenue == L.tranche && L.cases_tenues && (int32_t)(L.begaie - apres) < 0
               && (int32_t)(L.fin - L.begaie) >= (int32_t)L.begaie_pas)
        {
            uint32_t t = (int32_t)(L.begaie - L.j.de) < 0 ? L.j.de : L.begaie;
            joueur_note(&L.j, t, b->note + L.tranche, b->velocite, (L.fin - t) * (uint32_t)gate / 100);
            L.begaie += L.begaie_pas;
        }
        int i = L.la_case;
        uint32_t t = L.debut + retard_case(i, b->swing);
        if ((int32_t)(t - apres) >= 0)
            break;
        if ((int32_t)(t - L.j.de) < 0)
            t = L.j.de;
        int suivante = i + 1 == L.n ? 0 : i + 1;
        uint32_t duree = L.place[i + 1] - L.place[i];
        L.fin = L.debut + duree + retard_case(suivante, b->swing);
        int tr = L.touchee >= 0 ? L.touchee : L.tenue;
        if (tr >= 0 && b->prise && y && y->tranches[i] != tr + 1)
        {
            y->tranches[i] = (uint8_t)(tr + 1);
            L.notee = true;
        }
        if (L.tenue >= 0)
            L.cases_tenues++;
        L.touchee = -1;
        L.tranche = tr >= 0 ? tr : boucle_tranche(b->ordre, y, i, L.n, L.tour);
        L.ici = i;
        L.tour_ici = L.tour;
        if ((int32_t)(L.fin - t) > 0)       // une case vide ne joue rien
        {
            uint32_t d = (L.fin - t) * (uint32_t)gate / 100;
            joueur_note(&L.j, t, b->note + L.tranche, b->velocite, d ? d : 1);
            int parts = L.cases_tenues > 1 ? 4 : 2;
            while (parts > 1 && (L.fin - t) / (uint32_t)parts < BEGAIE_MIN)
                parts /= 2;
            L.begaie_pas = parts > 1 ? (L.fin - t) / (uint32_t)parts : 0;
            L.begaie = t + L.begaie_pas;
        }
        L.debut += duree;
        L.la_case = suivante;
        if (!suivante)
            L.tour++;
    }
    return joueur_fermer(&L.j, notes);
}
