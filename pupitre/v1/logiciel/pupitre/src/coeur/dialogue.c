#include "dialogue.h"
#include <string.h>

static const uint8_t TETE[4] = { 0xF0, 0x7D, 0x54, 0x4B };
static const uint8_t MOT_DE_PASSE[5] = { 'F', 'L', 'A', 'S', 'H' };

void dialogue_init(dialogue_t *d)
{
    memset(d, 0, sizeof(*d));
    d->rang = -1;
}

void dialogue_oublier_maison(dialogue_t *d)
{
    volatile char *p = d->maison;                   // volatile : que le compilateur ne se dispense pas de l'effacer
    for (unsigned i = 0; i < sizeof(d->maison); i++)
        p[i] = 0;
    p = d->passe;
    for (unsigned i = 0; i < sizeof(d->passe); i++)
        p[i] = 0;
    d->n_maison = d->n_passe = 0;
}

// Le nom puis le mot de passe : leur longueur, et chaque octet en deux moitiés (ils peuvent porter des accents).
static void maison(dialogue_t *d, int k, uint8_t o)
{
    if (k == 0)
    {
        dialogue_oublier_maison(d);
        d->n_maison = o;
        d->juste = o <= 32;
        return;
    }
    if (!d->juste)
        return;
    const int fin = 1 + 2 * d->n_maison;
    if (k == fin)
    {
        d->n_passe = o;
        d->juste = o <= 64;
        return;
    }
    char *ou = k < fin ? d->maison : d->passe;
    const int i = k < fin ? k - 1 : k - fin - 1, max = k < fin ? 2 * d->n_maison : 2 * d->n_passe;
    if (i >= max || o > 15)
    {
        d->juste = false;
        return;
    }
    ou[i / 2] = (char)(i & 1 ? (uint8_t)ou[i / 2] | o : o << 4);
}

// La fin d'un message : il ne compte que s'il est entier.
static int finir(dialogue_t *d)
{
    const int rang = d->rang;
    d->rang = -1;
    if (rang < 5)
        return DIT_RIEN;
    switch (d->mot)
    {
        case MOT_BONJOUR: return DIT_BONJOUR;
        case MOT_IMAGE:
            if (d->juste && rang > 7 && suites_fini(&d->suites))
            {
                d->images++;
                return DIT_IMAGE;
            }
            d->abimees++;
            return DIT_RIEN;
        case MOT_LUMIERE: return rang == 6 ? DIT_LUMIERE : DIT_RIEN;
        case MOT_ADIEU: return DIT_ADIEU;
        case MOT_LOGICIEL: return rang == 10 && d->code == 5 ? DIT_LOGICIEL : DIT_RIEN;
        case MOT_ETAT: return DIT_ETAT;
        case MOT_RESEAU: return rang == 6 ? DIT_RESEAU : DIT_RIEN;
        case MOT_PORTE: return rang == 6 ? DIT_PORTE : DIT_RIEN;
        case MOT_CHEMIN: return rang == 6 && d->valeur <= 1 ? DIT_CHEMIN : DIT_RIEN;
        case MOT_MAISON:
            if (d->juste && rang == 5 + 2 + 2 * d->n_maison + 2 * d->n_passe)
                return DIT_MAISON;
            dialogue_oublier_maison(d);
            return DIT_RIEN;
        default: return DIT_RIEN;
    }
}

static int octet(dialogue_t *d, uint8_t o)
{
    if (o >= 0xF8)                      // l'horloge et ses pareils passent au milieu de tout
        return DIT_RIEN;
    if (o == 0xF0)
    {
        d->rang = 1;
        d->mot = 0;
        d->juste = true;
        d->code = 0;
        return DIT_RIEN;
    }
    if (o == 0xF7)
        return d->rang < 0 ? (d->rang = -1, DIT_RIEN) : finir(d);
    if (o & 0x80)                       // un autre message coupe celui-ci
    {
        if (d->rang > 5 && d->mot == MOT_IMAGE)
            d->abimees++;
        d->rang = -1;
        return DIT_RIEN;
    }
    if (d->rang < 0)
        return DIT_RIEN;
    const int r = d->rang < 30000 ? d->rang++ : d->rang;
    if (r < 4)
    {
        if (o != TETE[r])
            d->rang = -2;
        return DIT_RIEN;
    }
    if (r == 4)
    {
        d->mot = o;
        return DIT_RIEN;
    }
    if (d->mot == MOT_IMAGE)
    {
        if (r == 5)
            d->y = o;
        else if (r == 6)
        {
            d->h = (uint8_t)(o + 1);
            d->juste = d->y < ECRAN_H_ && d->y + d->h <= ECRAN_H_;
            suites_debut(&d->suites, d->brouillon + (d->juste ? d->y * ECRAN_L : 0), d->juste ? d->h * ECRAN_L : 0);
        }
        else if (d->juste)
            d->juste = suites_octet(&d->suites, o);
    }
    else if (d->mot == MOT_LUMIERE || d->mot == MOT_RESEAU || d->mot == MOT_PORTE || d->mot == MOT_CHEMIN)
        d->valeur = o;
    else if (d->mot == MOT_MAISON)
        maison(d, r - 5, o);
    else if (d->mot == MOT_LOGICIEL && r - 5 < 5 && o == MOT_DE_PASSE[r - 5])
        d->code++;
    return DIT_RIEN;
}

int dialogue_paquet(dialogue_t *d, const uint8_t p[4])
{
    int n, dit = DIT_RIEN;
    switch (p[0] & 15)                  // la sorte du paquet dit combien de ses trois octets comptent
    {
        case 0x4: case 0x7: n = 3; break;
        case 0x5: case 0xF: n = 1; break;
        case 0x6: n = 2; break;
        default: return DIT_RIEN;       // une note, un contrôle : le Pupitre n'en attend pas
    }
    for (int i = 1; i <= n; i++)
    {
        const int q = octet(d, p[i]);
        if (q)
            dit = q;
    }
    return dit;
}

int dialogue_paquets(const uint8_t *m, int n, uint8_t *p)
{
    int k = 0;
    for (int i = 0; i < n; i += 3, k++, p += 4)
    {
        const int reste = n - i;
        p[0] = reste > 3 ? 4 : (uint8_t)(4 + reste);        // 5, 6 ou 7 : la fin, avec un, deux ou trois octets
        for (int j = 0; j < 3; j++)
            p[1 + j] = j < reste ? m[i + j] : 0;
    }
    return k;
}

int dialogue_moi(uint8_t *o, int version, const uint8_t mac[6])
{
    int n = 0;
    memcpy(o, TETE, 4);
    n = 4;
    o[n++] = MOT_BONJOUR + 0x40;
    o[n++] = DIALOGUE_VERSION;
    o[n++] = (uint8_t)(version >> 7 & 127);
    o[n++] = (uint8_t)(version & 127);
    o[n++] = 5;                         // ses molettes
    o[n++] = ECRAN_L / 8;               // son écran, en huit points
    o[n++] = ECRAN_H_ / 8;
    for (int i = 0; i < 6; i++)         // laquelle : son adresse, un demi-octet à la fois
    {
        o[n++] = mac[i] >> 4;
        o[n++] = mac[i] & 15;
    }
    o[n++] = 0xF7;
    return n;
}

int dialogue_texte(uint8_t *o, int place, int mot, const char *s)
{
    int n = 4;
    memcpy(o, TETE, 4);
    o[n++] = (uint8_t)(mot + 0x40);
    for (; *s && n < place - 1; s++)
        o[n++] = (uint8_t)*s & 0x80 ? '?' : (uint8_t)*s;
    o[n++] = 0xF7;
    return n;
}
