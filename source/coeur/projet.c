// TakoTakt DS : le projet par défaut et la relecture d'un projet.

#include <stdio.h>
#include <string.h>
#include <strings.h>

#include "projet.h"

const char *const NOMS_CHOIX_BASSE[NB_CHOIX_BASSE] = { "R", "3", "5", "7", "8", "5b" };
const char *const NOMS_MODES_ARP[NB_MODES_ARP] = { "Haut", "Bas", "H-B", "Hasard" };
const char *const NOMS_PISTES[NB_PISTES + 1] = { "Accords", "Basse", "Arpège", "Mélodie", "Batterie" };
const char *const NOMS_PISTES_COURTS[NB_PISTES + 1] = { "ACC", "BAS", "ARP", "MEL", "BAT" };
const char *const NOMS_FUTS[NB_FUTS] = { "Kick", "Caisse", "Charley" };
const char *const NOMS_SONS_FUT[NB_SONS_FUT] = { "Accord", "Déclin", "Timbre", "Volume" };
const uint8_t NOTES_FUTS[NB_FUTS] = { 36, 38, 42 };

int fut_de_note(int note)
{
    int n = ((note % 12) + 12) % 12;
    return n < 2 ? FUT_KICK : (n < 6 ? FUT_CAISSE : FUT_CHARLEY);
}

void batterie_vide(batterie_t *b)
{
    // Kick rond, caisse claire plus bruit que corps, charley fermé.
    static const uint8_t SONS[NB_FUTS][NB_SONS_FUT] =
    {
        { 50, 70, 64, 110 },
        { 64, 64, 80, 95 },
        { 64, 40, 40, 80 },
    };
    memset(b, 0, sizeof(*b));
    b->longueur = NB_PAS;       // une mesure
    b->canal = 9;
    b->sortie = SORTIE_SYNTHE | SORTIE_MIDI;
    b->volume = 100;
    b->envoi = 100;
    memcpy(b->son, SONS, sizeof(SONS));
    for (int f = 0; f < NB_FUTS; f++)
        for (int i = 0; i < PAS_MAX; i++)
        {
            b->pas[f][i].val = NOTES_FUTS[f];
            b->pas[f][i].vel = 100;
            b->pas[f][i].duree = 1;
            b->pas[f][i].prob = 100;
        }
}

static void pas(piste_t *pi, int i, int val, int vel, int duree)
{
    pi->pas[i].on = 1;
    pi->pas[i].val = (uint8_t)val;
    pi->pas[i].vel = (uint8_t)vel;
    pi->pas[i].duree = (uint8_t)duree;
    pi->pas[i].prob = 100;
}

static void accord(projet_t *p, int i, int fond, int qualite, int renv, int octave)
{
    accord_t *a = &p->accords[i];
    a->fond = (uint8_t)fond;
    a->qualite = (uint8_t)qualite;
    a->renv = (uint8_t)renv;
    a->voicing = 0;
    a->octave = (int8_t)octave;
    a->duree = 4;
}

void projet_vide(projet_t *p)
{
    memset(p, 0, sizeof(*p));
    memcpy(p->magie, "SYDS", 4);
    p->version = PROJET_VERSION;
    p->taille = sizeof(projet_t);
    strcpy(p->nom, "Sans titre");
    p->tempo = 120;
    p->swing = SWING_DROIT;
    p->tonique = 0;
    p->mode = 0;
    p->nb_accords = 1;
    p->envoi_horloge = 1;
    p->echo_temps = 3;
    p->echo_retour = 50;
    p->echo_niveau = 70;
    p->volume = 100;
    for (int i = 0; i < NB_ACCORDS; i++)
        accord(p, i, 0, 0, 0, 3);

    static const char *const prereglage[NB_PISTES] = { "Pad chaud", "Basse ronde", "Pluck", "Lead carré" };
    for (int t = 0; t < NB_PISTES; t++)
    {
        piste_t *pi = &p->pistes[t];
        pi->longueur = NB_PAS;     // une mesure
        pi->canal = (uint8_t)t;
        pi->sortie = SORTIE_SYNTHE | SORTIE_MIDI;
        pi->etendue = 1;
        pi->patch = PREREGLAGES[prereglage_nomme(prereglage[t])].patch;
        for (int i = 0; i < PAS_MAX; i++)
        {
            pi->pas[i].val = t == PISTE_MELODIE ? 72 : 0;
            pi->pas[i].vel = 100;
            pi->pas[i].duree = 1;
            pi->pas[i].prob = 100;
        }
    }
    batterie_vide(&p->batterie);
    // Le set : une scène, où tout joue.
    p->nb_scenes = 1;
    p->depart = DEPART_MESURE;
    scene_nouvelle(&p->scenes[0], 1, JOUENT_TOUT);
}

// La démo : Bmaj7 deux mesures, Bm7, D, en Si majeur à 124 BPM avec un
// soupçon de swing. Quatre mesures en boucle : la mélodie et la batterie les
// font toutes, les accords, la basse et l'arpège tournent sur une mesure.
static void accord_temps(projet_t *p, int i, int fond, int qualite, int renv, int octave, int temps)
{
    accord(p, i, fond, qualite, renv, octave);
    p->accords[i].duree = (uint8_t)temps;
}

// Le son d'une piste de la démo : un préréglage, que la démo retouche.
static patch_t *son(piste_t *pi, const char *prereglage)
{
    pi->patch = PREREGLAGES[prereglage_nomme(prereglage)].patch;
    return &pi->patch;
}

static void frappe(batterie_t *b, int fut, int i, int vel, int prob)
{
    b->pas[fut][i].on = 1;
    b->pas[fut][i].vel = (uint8_t)vel;
    b->pas[fut][i].prob = (uint8_t)prob;
}

void projet_defaut(projet_t *p)
{
    projet_vide(p);
    strcpy(p->nom, "Démo");
    p->tempo = 124;
    p->swing = 51;
    p->tonique = 11;
    p->mode = 0;
    p->echo_temps = 6;                      // une noire et demie
    p->nb_accords = 3;
    accord_temps(p, 0, 11, 3, 0, 3, 8);     // Bmaj7, deux mesures
    accord_temps(p, 1, 11, 4, 0, 3, 4);     // Bm7
    accord_temps(p, 2, 2, 0, 0, 3, 4);      // D

    // Les accords : sept coups par mesure, une octave plus bas, par la flûte
    // à mi-volume.
    piste_t *acc = &p->pistes[PISTE_ACCORDS];
    static const uint8_t COUPS[] = { 0, 2, 3, 5, 8, 11, 14 };
    for (int k = 0; k < (int)sizeof(COUPS); k++)
        pas(acc, COUPS[k], 0, 100, 1);
    acc->octave = -1;
    son(acc, "Flûte")->p[P_VOLUME] = 52;

    // La basse : la fondamentale à chaque croche (la tierce pour commencer),
    // des notes fantômes entre elles. Le son : Reese en triangles, mono, le
    // filtre presque fermé et résonant, des enveloppes plus courtes.
    piste_t *bas = &p->pistes[PISTE_BASSE];
    pas(bas, 0, BASSE_TIERCE, 100, 1);
    for (int i = 2; i < NB_PAS; i += 2)
        pas(bas, i, BASSE_FOND, 100, 1);
    pas(bas, 3, BASSE_FOND, 27, 1);
    pas(bas, 5, BASSE_FOND, 20, 1);
    pas(bas, 11, BASSE_FOND, 41, 1);
    pas(bas, 15, BASSE_FOND, 23, 1);
    patch_t *s = son(bas, "Reese");
    s->p[P_FORME1] = s->p[P_FORME2] = 2;
    s->p[P_JEU] = 1;
    s->p[P_COUPURE] = 26;
    s->p[P_RESO] = 94;
    s->p[P_VELOCITE] = s->p[P_VEL_FILTRE] = 77;
    s->p[P_SATURATION] = 88;
    s->p[P_FD] = s->p[P_HD] = 58;
    s->p[P_FS] = s->p[P_HS] = 48;
    s->p[P_FR] = s->p[P_HR] = 29;
    s->p[P_AD] = 53;
    s->p[P_AS] = 62;
    s->p[P_AR] = 33;
    s->p[P_VOLUME] = 99;

    // L'arpège : seize doubles croches qui montent sur deux octaves, par le
    // chœur sans écho, plus sombre, à l'attaque plus vive.
    piste_t *arp = &p->pistes[PISTE_ARPEGE];
    arp->mode = ARP_HAUT;
    arp->etendue = 2;
    for (int i = 0; i < NB_PAS; i++)
        pas(arp, i, 0, 100, 1);
    s = son(arp, "Chœur");
    s->p[P_COUPURE] = 58;
    s->p[P_RESO] = 80;
    s->p[P_AA] = 48;
    s->p[P_LFO_VITESSE] = 63;
    s->p[P_VOLUME] = 58;
    s->p[P_ECHO] = 0;
    s->p[P_STEREO] = 92;
    s->p[P_TREMOLO] = 7;

    // La mélodie : une note par mesure, prise dans l'accord qui sonne (A#5,
    // la septième de Bmaj7, deux fois ; A5, celle de Bm7 ; F#5, la tierce de
    // D). Le son : « Caisse » (triangles et bruit) adoucie, une attaque
    // lente, le filtre plus fermé, beaucoup d'écho.
    piste_t *mel = &p->pistes[PISTE_MELODIE];
    mel->longueur = 4 * NB_PAS;
    pas(mel, 0, 94, 100, 1);
    pas(mel, 16, 94, 100, 1);
    pas(mel, 32, 93, 100, 1);
    pas(mel, 48, 90, 100, 1);
    s = son(mel, "Caisse");
    s->p[P_COUPURE] = 83;
    s->p[P_FA] = s->p[P_HA] = 27;
    s->p[P_AA] = 42;
    s->p[P_VOLUME] = 90;
    s->p[P_ECHO] = 62;

    // La batterie, sur quatre mesures : kick à chaque temps, caisse claire
    // sur les 2 et 4, charley entre les temps, et un petit charley avant le
    // dernier, trois fois sur quatre. Le kick au plus fort.
    batterie_t *b = &p->batterie;
    b->longueur = 4 * NB_PAS;
    b->son[FUT_KICK][SON_VOLUME] = 127;
    for (int m = 0; m < 4 * NB_PAS; m += NB_PAS)
    {
        for (int i = 0; i < NB_PAS; i += 4)
        {
            frappe(b, FUT_KICK, m + i, 100, 100);
            frappe(b, FUT_CHARLEY, m + i + 2, 100, 100);
        }
        frappe(b, FUT_CAISSE, m + 4, 100, 100);
        frappe(b, FUT_CAISSE, m + 12, 100, 100);
        frappe(b, FUT_CHARLEY, m + 13, 46, 76);
    }
    // Les relances : à la 2e mesure, deux kicks de plus et la dernière caisse
    // une double croche plus tard ; à la 4e, deux kicks plus doux, pas
    // toujours joués, et une caisse sur la dernière double croche.
    frappe(b, FUT_KICK, 27, 100, 100);
    frappe(b, FUT_KICK, 30, 100, 100);
    b->pas[FUT_CAISSE][28].on = 0;
    frappe(b, FUT_CAISSE, 29, 100, 100);
    frappe(b, FUT_KICK, 58, 70, 93);
    frappe(b, FUT_KICK, 63, 81, 79);
    frappe(b, FUT_CAISSE, 63, 100, 100);

    // Le set, en cycles de deux tours (ou quatre) des quatre mesures :
    // l'intro (les accords et l'arpège), le couplet sans la mélodie ni la
    // caisse, le refrain où tout joue, un pont (les accords et la mélodie),
    // le refrain encore, puis les accords seuls pour finir.
    static const struct
    {
        const char *nom;
        uint8_t cycle, jouent;
    } SET[] =
    {
        { "Intro", 8, 0x05 },
        { "Couplet", 16, 0xB7 },
        { "Refrain", 16, JOUENT_TOUT },
        { "Pont", 8, 0x09 },
        { "Refrain", 16, JOUENT_TOUT },
        { "Fin", 8, 0x01 },
    };
    p->nb_scenes = sizeof(SET) / sizeof(SET[0]);
    for (int i = 0; i < p->nb_scenes; i++)
    {
        scene_nouvelle(&p->scenes[i], i + 1, SET[i].jouent);
        strcpy(p->scenes[i].nom, SET[i].nom);
        p->scenes[i].cycle = SET[i].cycle;
    }
}

// Coupé à max − 1 octets sans couper un caractère en deux, les octets de
// contrôle ôtés, les espaces de bord aussi ; « defaut » s'il ne reste rien.
static void nom_borne(char *nom, int max, const char *defaut)
{
    char t[NOM_MAX];
    int n = 0;
    for (int i = 0; nom[i] && n < max - 1; )
    {
        unsigned char c = (unsigned char)nom[i];
        int l = c < 0x80 ? 1 : ((c & 0xE0) == 0xC0 ? 2 : ((c & 0xF0) == 0xE0 ? 3 : ((c & 0xF8) == 0xF0 ? 4 : 0)));
        if (l == 0)
        {
            i++;
            continue;
        }
        bool complet = true;
        for (int k = 1; k < l; k++)
            if (((unsigned char)nom[i + k] & 0xC0) != 0x80)
                complet = false;
        if (!complet)
        {
            i++;
            continue;
        }
        if (n + l > max - 1)
            break;
        if (!(l == 1 && c < 0x20) && c != 0x7F)
            for (int k = 0; k < l; k++)
                t[n++] = nom[i + k];
        i += l;
    }
    t[n] = 0;
    int a = 0;
    while (t[a] == ' ')
        a++;
    int b = n;
    while (b > a && t[b - 1] == ' ')
        b--;
    t[b] = 0;
    if (b <= a)
        strcpy(nom, defaut);
    else
        memmove(nom, t + a, (size_t)(b - a + 1));
}

void nom_propre(char *nom)
{
    nom_borne(nom, NOM_MAX, "Sans titre");
}

// Les lettres latines de U+00C0 à U+00FF sans leurs accents ("" : pas une
// lettre, × et ÷).
static const char *const SANS_ACCENT[64] =
{
    "a", "a", "a", "a", "a", "a", "ae", "c", "e", "e", "e", "e", "i", "i", "i", "i",
    "d", "n", "o", "o", "o", "o", "o", "", "o", "u", "u", "u", "u", "y", "th", "ss",
    "a", "a", "a", "a", "a", "a", "ae", "c", "e", "e", "e", "e", "i", "i", "i", "i",
    "d", "n", "o", "o", "o", "o", "o", "", "o", "u", "u", "u", "u", "y", "th", "y",
};

void projet_fichier_de(const char *nom, char fichier[FICHIER_MAX])
{
    int n = 0;
    bool separer = false;
    for (int i = 0; nom[i]; )
    {
        unsigned char c = (unsigned char)nom[i];
        int l = c < 0x80 ? 1 : ((c & 0xE0) == 0xC0 ? 2 : ((c & 0xF0) == 0xE0 ? 3 : ((c & 0xF8) == 0xF0 ? 4 : 1)));
        for (int k = 1; k < l; k++)
        {
            if (((unsigned char)nom[i + k] & 0xC0) != 0x80)
            {
                l = 1;      // UTF-8 abîmé : un octet à la fois
                break;
            }
        }
        const char *lettres = "";
        char ascii[2] = { 0, 0 };
        if (l == 1 && ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')))
            ascii[0] = (char)c;
        else if (l == 1 && c >= 'A' && c <= 'Z')
            ascii[0] = (char)(c - 'A' + 'a');
        if (ascii[0])
            lettres = ascii;
        else if (l == 2)
        {
            int u = (c & 0x1F) << 6 | ((unsigned char)nom[i + 1] & 0x3F);
            if (u >= 0xC0 && u <= 0xFF)
                lettres = SANS_ACCENT[u - 0xC0];
            else if (u == 0x152 || u == 0x153)
                lettres = "oe";
        }
        i += l;
        if (!lettres[0])
        {
            separer = n > 0;
            continue;
        }
        int lg = (int)strlen(lettres) + (separer ? 1 : 0);
        if (n + lg > FICHIER_MAX - 1)
            break;
        if (separer)
            fichier[n++] = '_';
        separer = false;
        for (int k = 0; lettres[k]; k++)
            fichier[n++] = lettres[k];
    }
    fichier[n] = 0;
    if (n == 0)
        strcpy(fichier, "projet");
}

// Le k-ième nom pour « base » (k = 1 : base ; puis base_2, base_3…), la base
// coupée pour que le numéro tienne.
static void fichier_numero(const char *base, int k, char fichier[FICHIER_MAX])
{
    char suffixe[8] = "";
    if (k > 1)
        snprintf(suffixe, sizeof(suffixe), "_%d", k);
    int lb = (int)strlen(base), ls = (int)strlen(suffixe);
    if (lb + ls > FICHIER_MAX - 1)
        lb = FICHIER_MAX - 1 - ls;
    while (lb > 1 && base[lb - 1] == '_')
        lb--;       // pas de « __2 » quand la coupure tombe sur un « _ »
    memcpy(fichier, base, (size_t)lb);
    strcpy(fichier + lb, suffixe);
}

#define COPIES_MAX 999

int projet_fichier_choisir(const char *nom, const char *actuel, bool (*pris)(const char *fichier, void *ctx),
                           void *ctx, char fichier[FICHIER_MAX])
{
    char base[FICHIER_MAX];
    projet_fichier_de(nom, base);
    if (actuel && actuel[0])
    {
        for (int k = 1; k <= COPIES_MAX; k++)
        {
            fichier_numero(base, k, fichier);
            if (!strcasecmp(fichier, actuel))      // la carte ne distingue pas Demo de demo
                return 1;
        }
    }
    for (int k = 1; k <= COPIES_MAX; k++)
    {
        fichier_numero(base, k, fichier);
        if (!pris(fichier, ctx))
            return 1;
    }
    fichier[0] = 0;
    return 0;
}

int projet_fichier_valide(const char *fichier)
{
    size_t n = strlen(fichier);
    if (n == 0 || n > FICHIER_MAX - 1 || fichier[0] == '.')
        return 0;
    for (size_t i = 0; i < n; i++)
    {
        unsigned char c = (unsigned char)fichier[i];
        if (c < 0x20 || c == 0x7F || c == '/' || c == '\\' || c == ':')
            return 0;
    }
    return 1;
}

void nom_scene_propre(char *nom, int n)
{
    char defaut[NOM_SCENE];
    snprintf(defaut, sizeof(defaut), "Scène %d", n);
    nom_borne(nom, NOM_SCENE, defaut);
}

void scene_nouvelle(scene_t *s, int n, uint8_t jouent)
{
    memset(s, 0, sizeof(*s));
    nom_scene_propre(s->nom, n);
    s->cycle = 8;
    s->jouent = jouent;
}

uint8_t projet_jouent(const projet_t *p)
{
    uint8_t j = 0;
    for (int t = 0; t < NB_PISTES; t++)
        j |= (uint8_t)(!p->pistes[t].muet << t);
    j |= (uint8_t)(!p->batterie.muet << NB_PISTES);
    j |= (uint8_t)((~p->batterie.muets & ((1 << NB_FUTS) - 1)) << (NB_PISTES + 1));
    return j;
}

void projet_faire_jouer(projet_t *p, uint8_t jouent)
{
    for (int t = 0; t < NB_PISTES; t++)
        p->pistes[t].muet = !(jouent >> t & 1);
    p->batterie.muet = !(jouent >> NB_PISTES & 1);
    p->batterie.muets = (uint8_t)(~(jouent >> (NB_PISTES + 1)) & ((1 << NB_FUTS) - 1));
}

// Le nom d'un fichier de son gardé dans un projet : celui dont on ne ferait
// pas un fichier s'oublie, et rien ne reste après son zéro final.
static void fichier_propre(char f[FICHIER_MAX])
{
    f[FICHIER_MAX - 1] = 0;
    size_t n = projet_fichier_valide(f) ? strlen(f) : 0;
    memset(f + n, 0, FICHIER_MAX - n);
}

// Les progressions

accord_t *projet_accords(const projet_t *p, int g)
{
    return (accord_t *)(g > 0 && g < NB_PROGRESSIONS ? p->progressions[g - 1] : p->accords);
}

uint8_t *projet_nb_accords(const projet_t *p, int g)
{
    return (uint8_t *)(g > 0 && g < NB_PROGRESSIONS ? &p->nb_progressions[g - 1] : &p->nb_accords);
}

int projet_progression(const projet_t *p, int scene)
{
    const int g = scene >= 0 && scene < p->nb_scenes && scene < NB_SCENES ? p->scenes[scene].progression : 0;
    return g < NB_PROGRESSIONS && *projet_nb_accords(p, g) ? g : 0;
}

int projet_tour(const projet_t *p, int g)
{
    int temps = 0;
    for (int i = 0; i < *projet_nb_accords(p, g); i++)
        temps += projet_accords(p, g)[i].duree;
    return temps;
}

int projet_accord_a(const projet_t *p, int g, uint32_t depuis, uint32_t t, uint32_t *debut)
{
    return accords_accord_a(projet_accords(p, g), *projet_nb_accords(p, g), depuis, t, debut);
}

int accords_accord_a(const accord_t *a, int nb, uint32_t depuis, uint32_t t, uint32_t *debut)
{
    uint32_t total = 0;
    for (int i = 0; i < nb; i++)
        total += a[i].duree * PPQN;
    *debut = depuis;
    if (total == 0)
        return 0;
    uint32_t pos = (t - depuis) % total;
    for (int i = 0; i < nb; i++)
    {
        const uint32_t d = a[i].duree * PPQN;
        if (pos < d)
        {
            *debut = t - pos;
            return i;
        }
        pos -= d;
    }
    return 0;
}

int projet_scenes_de(const projet_t *p, int g)
{
    int n = 0;
    for (int s = 0; s < p->nb_scenes; s++)
        n += projet_progression(p, s) == g;
    return n;
}

bool projet_memes_accords(const projet_t *p, int g, int h)
{
    const int n = *projet_nb_accords(p, g);
    return n == *projet_nb_accords(p, h) && !memcmp(projet_accords(p, g), projet_accords(p, h), (size_t)n * sizeof(accord_t));
}

// « vers » devient une copie de « de » pour une scène partie à « depart » : elle commence au temps où « de » en est quand
// « vers » se met à compter.
static void copier_progression(projet_t *p, int de, int vers, uint32_t depart)
{
    const accord_t *a = projet_accords(p, de);
    accord_t *b = projet_accords(p, vers);
    int nb = *projet_nb_accords(p, de), k = 0;
    const int tour = projet_tour(p, de);
    const int ecart = (int)((int32_t)(projet_progression_depuis(vers, depart) - projet_progression_depuis(de, depart)) / PPQN);
    int reste = tour ? (ecart % tour + tour) % tour : 0;
    while (k < nb && reste >= a[k].duree)
        reste -= a[k++].duree;
    memcpy(b, a, sizeof(p->accords));
    for (int i = 0; i < nb && k; i++)
        b[i] = a[(k + i) % nb];
    if (reste && nb < NB_ACCORDS)
    {
        b[nb] = b[0];
        b[nb++].duree = (uint8_t)reste;
        b[0].duree = (uint8_t)(b[0].duree - reste);
    }
    *projet_nb_accords(p, vers) = (uint8_t)nb;
}

bool projet_detacher_a(projet_t *p, int scene, uint32_t depart)
{
    const int g = projet_progression(p, scene);
    if (projet_scenes_de(p, g) < 2)
        return false;
    int libre = 0;          // (à huit scènes, dont deux ensemble, il y en a toujours une)
    for (int h = NB_PROGRESSIONS - 1; h > 0; h--)
        if (!projet_scenes_de(p, h) && (!*projet_nb_accords(p, h) || !libre || *projet_nb_accords(p, libre)))
            libre = h;
    copier_progression(p, g, libre, depart);
    p->scenes[scene].progression = (uint8_t)libre;
    return true;
}

void projet_donner_progression(projet_t *p, int scene, int g, uint32_t depart)
{
    const int avant = projet_progression(p, scene);
    if (g < 0 || g >= NB_PROGRESSIONS || scene < 0 || scene >= p->nb_scenes)
        return;
    if (!*projet_nb_accords(p, g))
        copier_progression(p, avant, g, depart);
    p->scenes[scene].progression = (uint8_t)g;
    if (!avant || projet_scenes_de(p, avant))
        return;
    for (int h = 0; h < NB_PROGRESSIONS; h++)
        if (h != avant && projet_memes_accords(p, avant, h))
        {
            memset(projet_accords(p, avant), 0, sizeof(p->accords));
            *projet_nb_accords(p, avant) = 0;
            return;
        }
}

static void borner_accords(accord_t *a)
{
    for (int i = 0; i < NB_ACCORDS; i++, a++)
    {
        a->fond = (uint8_t)borner(a->fond, 0, 11);
        a->qualite = (uint8_t)borner(a->qualite, 0, NB_QUALITES - 1);
        a->renv = (uint8_t)borner(a->renv, 0, 3);
        a->voicing = (uint8_t)borner(a->voicing, 0, NB_VOICINGS - 1);
        a->octave = (int8_t)borner(a->octave, 0, 6);
        a->duree = (uint8_t)borner(a->duree, 1, 16);
    }
}

bool projet_d_aujourd_hui(const void *octets)
{
    const uint8_t *o = octets;
    return !memcmp(o, "SYDS", 4) && (o[4] | o[5] << 8) == PROJET_VERSION && (o[6] | o[7] << 8) == sizeof(projet_t);
}

int projet_valider(projet_t *p)
{
    if (!projet_d_aujourd_hui(p))
        return 0;
    p->nom[NOM_MAX - 1] = 0;
    nom_propre(p->nom);
    p->tempo = (uint16_t)borner(p->tempo, 40, 240);
    p->swing = (uint8_t)borner(p->swing, SWING_DROIT, SWING_MAX);
    p->solo = p->solo ? 1 : 0;
    p->septiemes = p->septiemes ? 1 : 0;
    p->tonique = (uint8_t)borner(p->tonique, 0, 11);
    p->mode = (uint8_t)borner(p->mode, 0, NB_MODES - 1);
    p->nb_accords = (uint8_t)borner(p->nb_accords, 1, NB_ACCORDS);
    p->horloge = p->horloge ? 1 : 0;
    p->envoi_horloge = p->envoi_horloge ? 1 : 0;
    p->echo_temps = (uint8_t)borner(p->echo_temps, 1, 16);
    p->echo_retour = (uint8_t)borner(p->echo_retour, 0, 127);
    p->echo_niveau = (uint8_t)borner(p->echo_niveau, 0, 127);
    p->volume = (uint8_t)borner(p->volume, 0, 127);
    borner_accords(p->accords);
    for (int g = 1; g < NB_PROGRESSIONS; g++)
    {
        uint8_t *nb = projet_nb_accords(p, g);
        *nb = (uint8_t)borner(*nb, 0, NB_ACCORDS);
        if (*nb)
            borner_accords(projet_accords(p, g));
        else
            memset(projet_accords(p, g), 0, sizeof(p->accords));
    }
    for (int t = 0; t < NB_PISTES; t++)
    {
        piste_t *pi = &p->pistes[t];
        pi->longueur = (uint8_t)borner(pi->longueur, 1, PAS_MAX);
        pi->canal = (uint8_t)borner(pi->canal, 0, 15);
        pi->sortie &= SORTIE_SYNTHE | SORTIE_MIDI;
        pi->octave = (int8_t)borner(pi->octave, -3, 3);
        pi->muet = pi->muet ? 1 : 0;
        pi->mode = (uint8_t)borner(pi->mode, 0, t == PISTE_ARPEGE ? NB_MODES_ARP - 1 : 3);
        pi->etendue = (uint8_t)borner(pi->etendue, 1, 3);
        for (int i = 0; i < PAS_MAX; i++)
        {
            pas_t *s = &pi->pas[i];
            s->on = s->on ? 1 : 0;
            s->val = (uint8_t)borner(s->val, 0, t == PISTE_BASSE ? NB_CHOIX_BASSE - 1 : 127);
            s->vel = (uint8_t)borner(s->vel, 1, 127);
            s->duree = (uint8_t)borner(s->duree, 1, 16);
            s->prob = (uint8_t)borner(s->prob, 0, 100);
        }
        for (int i = 0; i < NB_PARAMS; i++)
            pi->patch.p[i] = (uint8_t)borner(pi->patch.p[i], 0, PARAMS[i].max);
    }
    batterie_t *b = &p->batterie;
    b->longueur = (uint8_t)borner(b->longueur, 1, PAS_MAX);
    b->canal = (uint8_t)borner(b->canal, 0, 15);
    b->sortie &= SORTIE_SYNTHE | SORTIE_MIDI;
    b->muet = b->muet ? 1 : 0;
    for (int f = 0; f < NB_FUTS; f++)
    {
        for (int i = 0; i < PAS_MAX; i++)
        {
            pas_t *s = &b->pas[f][i];
            s->on = s->on ? 1 : 0;
            s->val = (uint8_t)borner(s->val, 0, 127);
            s->vel = (uint8_t)borner(s->vel, 1, 127);
            s->duree = (uint8_t)borner(s->duree, 1, FRAPPES_MAX);
            s->prob = (uint8_t)borner(s->prob, 0, 100);
        }
        for (int k = 0; k < NB_SONS_FUT; k++)
            b->son[f][k] = (uint8_t)borner(b->son[f][k], 0, 127);
        b->echo[f] = (uint8_t)borner(b->echo[f], 0, 127);
        b->modele[f] = (uint8_t)borner(b->modele[f], 0, nb_modeles_fut(f) - 1);
    }
    b->reserve = 0;
    b->muets &= (1 << NB_FUTS) - 1;
    b->volume = (uint8_t)borner(b->volume, 0, 127);
    b->envoi = (uint8_t)borner(b->envoi, 0, 127);
    memset(b->reserve7, 0, sizeof(b->reserve7));
    // Le set : les scènes d'après la dernière sont vides.
    p->nb_scenes = (uint8_t)borner(p->nb_scenes, 1, NB_SCENES);
    p->depart = (uint8_t)borner(p->depart, 0, NB_DEPARTS - 1);
    memset(p->reserve8, 0, sizeof(p->reserve8));
    for (int i = 0; i < NB_SCENES; i++)
    {
        scene_t *s = &p->scenes[i];
        if (i >= p->nb_scenes)
        {
            memset(s, 0, sizeof(*s));
            continue;
        }
        s->nom[NOM_SCENE - 1] = 0;
        nom_scene_propre(s->nom, i + 1);
        s->cycle = (uint8_t)borner(s->cycle, 1, CYCLE_MAX);
        s->progression = (uint8_t)projet_progression(p, i);
        s->reserve = 0;
    }
    p->scene = p->scene < p->nb_scenes ? p->scene : 0;
    // Les samples : un nom dont on ne ferait pas un fichier s'oublie.
    for (int t = 0; t < NB_PISTES; t++)
        fichier_propre(p->samples[t]);
    // Le sampler : chaque octet d'un nuage dans ses bornes (commun.h).
    static const uint8_t ECHO_GRAIN_MAX[ECHO_GRAIN_OCTETS] = { 5, 127, 127, 1 };
    for (int t = 0; t < NB_PISTES; t++)
    {
        grain_octets_borner(p->grains[t]);
        for (int i = 0; i < PAS_MAX; i++)
            p->places[t][i] = (uint8_t)borner(p->places[t][i], 0, PLACE_PAS_MAX);
        fichier_propre(p->samples2[t]);
        p->envers[t] = (uint8_t)borner(p->envers[t], 0, NB_ENVERS - 1);
    }
    for (int f = 0; f < NB_FUTS; f++)
    {
        fichier_propre(p->samples_futs[f]);
        p->etouffe[f] = (uint8_t)borner(p->etouffe[f], 0, ETOUFFE_MAX);
    }
    for (int i = 0; i < ECHO_GRAIN_OCTETS; i++)
        p->echo_grain[i] = (uint8_t)borner(p->echo_grain[i], 0, ECHO_GRAIN_MAX[i]);
    memset(p->reserve9, 0, sizeof(p->reserve9));
    return 1;
}

// Les versions d'avant, telles qu'elles s'écrivaient, avec 16 pas par piste
// (PAS_V5). La version 2 : des patchs de 32 réglages, le swing en impulsions
// (0 à 3) ; la version 1, la même sans le nom.
typedef struct
{
    pas_t pas[PAS_V5];
    uint8_t longueur, canal, sortie;
    int8_t octave;
    uint8_t muet, mode, etendue, reserve;
    uint8_t patch[32];
} piste_v2_t;

typedef struct
{
    char magie[4];
    uint16_t version, taille;
    char nom[NOM_MAX];
    uint16_t tempo;
    uint8_t swing, tonique, mode, nb_accords, horloge, envoi_horloge, echo_temps,
            echo_retour, echo_niveau, volume, septiemes, reserve[3];
    accord_t accords[NB_ACCORDS];
    piste_v2_t pistes[NB_PISTES];
} projet_v2_t;

#define TAILLE_V1 (sizeof(projet_v2_t) - NOM_MAX)

// Les versions 3 à 5 : l'en-tête et les accords d'aujourd'hui, puis les
// pistes et la batterie à 16 pas. La version 4 s'arrêtait au son choisi des
// fûts (modele), la version 3 avant la batterie.
#define PARAMS_V5 40

typedef struct
{
    pas_t pas[PAS_V5];
    uint8_t longueur, canal, sortie;
    int8_t octave;
    uint8_t muet, mode, etendue, reserve;
    uint8_t patch[PARAMS_V5];
} piste_v5_t;

typedef struct
{
    pas_t pas[NB_FUTS][PAS_V5];
    uint8_t longueur, canal, sortie, muet;
    uint8_t son[NB_FUTS][NB_SONS_FUT];
    uint8_t echo[NB_FUTS];
    uint8_t reserve;
    uint8_t modele[NB_FUTS];
    uint8_t muets;
    uint8_t reserve5[4];
} batterie_v5_t;

typedef struct
{
    uint8_t entete[offsetof(projet_t, pistes)];
    piste_v5_t pistes[NB_PISTES];
    batterie_v5_t batterie;
} projet_v5_t;

_Static_assert(sizeof(projet_v5_t) == TAILLE_V5, "la version 5 d'un projet ne se relirait plus");
_Static_assert(offsetof(projet_v5_t, batterie) + offsetof(batterie_v5_t, modele) == TAILLE_V4,
               "la version 4 d'un projet ne se relirait plus");
_Static_assert(offsetof(projet_v5_t, batterie) == TAILLE_V3, "la version 3 d'un projet ne se relirait plus");

// La version 10 : le projet d'aujourd'hui, arrêté avant les progressions B à H.
_Static_assert(offsetof(projet_t, progressions) == TAILLE_V10, "la version 10 d'un projet ne se relirait plus");
_Static_assert(sizeof(projet_t) == TAILLE_V10 + (NB_PROGRESSIONS - 1) * (sizeof(accord_t) * NB_ACCORDS + 1) + 1,
               "le projet a changé de taille : une version de plus");

// Les versions 6 à 9 : celui de la version 10, à ses patchs près, qui avaient 40
// réglages. La version 6 s'arrêtait au set, la 7 aux samples, la 8 au sampler.
typedef struct
{
    uint8_t debut[offsetof(piste_t, patch)];
    uint8_t patch[NB_PARAMS_V9];
} piste_v9_t;

#define SUITE_V9 offsetof(projet_t, batterie)       // d'ici à la fin de la version 10, rien n'a changé que la place

typedef struct
{
    uint8_t entete[offsetof(projet_t, pistes)];
    piste_v9_t pistes[NB_PISTES];
    uint8_t suite[TAILLE_V10 - SUITE_V9];
} projet_v9_t;

#define PLACE_V9(champ) (offsetof(projet_v9_t, suite) + offsetof(projet_t, champ) - SUITE_V9)
_Static_assert(PARAMS_V5 == NB_PARAMS_V9, "de la version 3 à la 9, un patch a 40 réglages");
_Static_assert(PLACE_V9(nb_scenes) == TAILLE_V6, "la version 6 d'un projet ne se relirait plus");
_Static_assert(PLACE_V9(samples) == TAILLE_V7, "la version 7 d'un projet ne se relirait plus");
_Static_assert(PLACE_V9(grains) == TAILLE_V8, "la version 8 d'un projet ne se relirait plus");
_Static_assert(sizeof(projet_v9_t) == TAILLE_V9, "la version 9 d'un projet ne se relirait plus");
// Un champ ajouté se reporte dans morceaux/sds.py, qui écrit la version 9.
_Static_assert(TAILLE_V10 == TAILLE_V9 + NB_PISTES * (NB_PARAMS - NB_PARAMS_V9), "de la version 9 à la 10, les patchs seuls");

static void depuis_v2(const projet_v2_t *a, projet_t *p)
{
    static const uint8_t SWING_V2[4] = { 50, 58, 67, 75 };
    projet_vide(p);
    memcpy(p->nom, a->nom, NOM_MAX);
    p->tempo = a->tempo;
    p->swing = SWING_V2[a->swing > 3 ? 3 : a->swing];
    p->tonique = a->tonique;
    p->mode = a->mode;
    p->nb_accords = a->nb_accords;
    p->horloge = a->horloge;
    p->envoi_horloge = a->envoi_horloge;
    p->echo_temps = a->echo_temps;
    p->echo_retour = a->echo_retour;
    p->echo_niveau = a->echo_niveau;
    p->volume = a->volume;
    p->septiemes = a->septiemes;
    memcpy(p->accords, a->accords, sizeof(p->accords));
    for (int t = 0; t < NB_PISTES; t++)
    {
        const piste_v2_t *x = &a->pistes[t];
        piste_t *pi = &p->pistes[t];
        memcpy(pi->pas, x->pas, sizeof(x->pas));
        pi->longueur = x->longueur;
        pi->canal = x->canal;
        pi->sortie = x->sortie;
        pi->octave = x->octave;
        pi->muet = x->muet;
        pi->mode = x->mode;
        pi->etendue = x->etendue;
        memcpy(pi->patch.p, x->patch, sizeof(x->patch));
        patch_completer(&pi->patch);
    }
}

// Les pas d'après le 16e sont ceux d'un projet vide (éteints) ; sans la
// batterie (version 3), celle d'un projet vide.
static void depuis_v5(const projet_v5_t *a, bool avec_batterie, projet_t *p)
{
    projet_vide(p);
    memcpy(p, a->entete, sizeof(a->entete));
    p->version = PROJET_VERSION;
    p->taille = sizeof(projet_t);
    for (int t = 0; t < NB_PISTES; t++)
    {
        const piste_v5_t *x = &a->pistes[t];
        piste_t *pi = &p->pistes[t];
        memcpy(pi->pas, x->pas, sizeof(x->pas));
        pi->longueur = x->longueur;
        pi->canal = x->canal;
        pi->sortie = x->sortie;
        pi->octave = x->octave;
        pi->muet = x->muet;
        pi->mode = x->mode;
        pi->etendue = x->etendue;
        pi->reserve = x->reserve;
        memcpy(pi->patch.p, x->patch, sizeof(x->patch));
    }
    if (!avec_batterie)
        return;
    const batterie_v5_t *y = &a->batterie;
    batterie_t *b = &p->batterie;
    for (int f = 0; f < NB_FUTS; f++)
        memcpy(b->pas[f], y->pas[f], sizeof(y->pas[f]));
    b->longueur = y->longueur;
    b->canal = y->canal;
    b->sortie = y->sortie;
    b->muet = y->muet;
    memcpy(b->son, y->son, sizeof(b->son));
    memcpy(b->echo, y->echo, sizeof(b->echo));
    memcpy(b->modele, y->modele, sizeof(b->modele));
    b->muets = y->muets;
}

// Les « taille » premiers octets d'un projet des versions 6 à 9 ; ce que la version
// n'avait pas reste celui d'un projet vide.
static void depuis_v9(const uint8_t *o, size_t taille, projet_t *p)
{
    projet_vide(p);
    memcpy(p, o, offsetof(projet_t, pistes));
    p->version = PROJET_VERSION;
    p->taille = sizeof(projet_t);
    for (int t = 0; t < NB_PISTES; t++)
    {
        const uint8_t *x = o + offsetof(projet_v9_t, pistes) + (size_t)t * sizeof(piste_v9_t);
        memcpy(&p->pistes[t], x, sizeof(piste_v9_t));
    }
    memcpy((uint8_t *)p + SUITE_V9, o + offsetof(projet_v9_t, suite), taille - offsetof(projet_v9_t, suite));
}

// Les patchs d'un projet d'avant la version 10, une fois ses samples lus : sur une piste
// qui en joue un, la quatrième case du LFO ne menait rien.
static void patchs_depuis_v9(projet_t *p)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        patch_depuis_v9(&p->pistes[t].patch);
        if (p->samples[t][0])
            p->pistes[t].patch.p[P_LFO_LARGEUR] = 0;
    }
}

// Un projet d'avant le set : une scène, ce qu'il jouait.
static int sans_set(projet_t *p)
{
    patchs_depuis_v9(p);
    p->scenes[0].jouent = projet_jouent(p);
    return projet_valider(p);
}

int projet_relire(const void *octets, size_t taille, projet_t *p)
{
    const uint8_t *o = octets;
    if (taille < 8 || memcmp(o, "SYDS", 4) != 0)
        return 0;
    uint16_t version = (uint16_t)(o[4] | o[5] << 8);
    if (version == PROJET_VERSION && taille >= sizeof(projet_t))
    {
        if (!projet_d_aujourd_hui(o))
            return 0;
        memcpy(p, o, sizeof(projet_t));
        return projet_valider(p);
    }
    if (version == 10 && taille >= TAILLE_V10)
    {
        // Une seule progression, celle du morceau : toutes ses scènes la jouent (les autres ne sont pas écrites).
        if ((o[6] | o[7] << 8) != TAILLE_V10)
            return 0;
        memset(p, 0, sizeof(projet_t));
        memcpy(p, o, TAILLE_V10);
        p->version = PROJET_VERSION;
        p->taille = sizeof(projet_t);
        return projet_valider(p);
    }
    static const uint16_t TAILLES_V9[4] = { TAILLE_V6, TAILLE_V7, TAILLE_V8, TAILLE_V9 };
    if (version >= 7 && version <= 9 && taille >= TAILLES_V9[version - 6])
    {
        // La version 8, sans le sampler (des zéros : chaque sample d'un trait, les
        // fûts à leurs modèles) ; la version 7, sans sample non plus.
        depuis_v9(o, TAILLES_V9[version - 6], p);
        patchs_depuis_v9(p);
        return projet_valider(p);
    }
    if (version == 6 && taille >= TAILLE_V6)
    {
        // Sans le set : une scène, ce que jouait le projet ; la batterie à
        // son volume et son envoi tels quels.
        depuis_v9(o, TAILLE_V6, p);
        p->batterie.volume = 100;
        p->batterie.envoi = 100;
        return sans_set(p);
    }
    static union
    {
        projet_v2_t v2;
        projet_v5_t v5;
    } a;
    if (version >= 3 && version <= 5)
    {
        // La version 4 : chaque fût a son premier son (celui d'avant),
        // aucun n'est coupé ; la version 3, une batterie vide.
        static const uint16_t TAILLES[3] = { TAILLE_V3, TAILLE_V4, TAILLE_V5 };
        size_t t = TAILLES[version - 3];
        if (taille < t)
            return 0;
        memset(&a.v5, 0, sizeof(a.v5));
        memcpy(&a.v5, o, t);
        depuis_v5(&a.v5, version > 3, p);
        return sans_set(p);
    }
    if (version == 2 && taille >= sizeof(projet_v2_t))
    {
        memcpy(&a.v2, o, sizeof(a.v2));
        depuis_v2(&a.v2, p);
        return sans_set(p);
    }
    if (version == 1 && taille >= TAILLE_V1)
    {
        memcpy(&a.v2, o, 8);
        memcpy((uint8_t *)&a.v2 + 8 + NOM_MAX, o + 8, TAILLE_V1 - 8);
        strcpy(a.v2.nom, "Ancien projet");
        depuis_v2(&a.v2, p);
        return sans_set(p);
    }
    return 0;
}

size_t projet_a_ecrire(void *octets)
{
    uint8_t *o = octets, ecrites = 0;
    for (int g = 0; g < NB_PROGRESSIONS - 1; g++)
        ecrites |= o[offsetof(projet_t, nb_progressions) + g];
    if (ecrites || !projet_d_aujourd_hui(o))
        return sizeof(projet_t);
    o[4] = 10;
    o[6] = TAILLE_V10 & 255;
    o[7] = TAILLE_V10 >> 8;
    return TAILLE_V10;
}

int projet_nom_de(const void *octets, size_t taille, char *nom)
{
    const uint8_t *o = octets;
    if (taille < 8 || memcmp(o, "SYDS", 4) != 0)
        return 0;
    uint16_t version = (uint16_t)(o[4] | o[5] << 8);
    if (version == 1)
    {
        strcpy(nom, "Ancien projet");
        return 1;
    }
    if (version < 2 || version > PROJET_VERSION || taille < PROJET_ENTETE)
        return 0;
    memcpy(nom, o + 8, NOM_MAX);
    nom[NOM_MAX - 1] = 0;
    nom_propre(nom);
    return 1;
}
