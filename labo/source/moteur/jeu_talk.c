// TakoTakt Lab : TALK, ce qu'il fait quand une note part, et les gestes de ses pages
// (fiche T18). Le mode d'emploi : moteur/jeu.h. La phrase : modele/parole.h.
//
// ADVANCE, sur une machine forte :
//  - Run : la phrase file. Une note la prend où elle en est ; elle avance tant qu'on tient
//    une note, attend quand il n'y en a plus, et reprend au début après une seconde ;
//  - Step : chaque note part de la syllabe suivante, la dit une fois, et se tait à sa fin ;
//  - Hold : de même, mais la syllabe tient : la tête s'arrête sur sa voyelle, où elle va et
//    vient lentement (figée, elle bourdonnerait). Une note de plus fait passer à la syllabe
//    suivante toutes celles qu'on tient, comme un chœur : le nuage n'a qu'une vitesse.
// Des notes parties ensemble (à ACCORD près) disent la même syllabe ; en legato, une note
// liée continue celle d'avant. START reprend à la première.
//
// La tête d'un nuage avance d'un pas connu à chaque bloc : elle se compte ici, sans rien
// demander au moteur de grains.
//
// Sur la DS, le socle joue la prise comme une note ; GLIDE seul y sert.

#include <string.h>

#include "coeur/synthe_interne.h"
#include "modele/parole.h"
#include "modele/phrase.h"
#include "modele/prise.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

#define ACCORD 25                   // en blocs (des millisecondes) : un accord joué à la main
#define ATTENTE 1024                // Run : une seconde sans note
#define LENTE 10                    // Hold : la tête, sur la voyelle, au cinquième de sa vitesse
#define DEMI_GRAIN 20               // en millièmes de seconde : un grain s'entend avant sa place
#define NOTES_MAX 16
#define DITES_MAX 8                 // les syllabes qu'on suit à la fois (Step, plusieurs voix)

typedef struct
{
    bool la;                        // suivie : sa fin n'est pas passée
    int8_t syllabe;                 // −1 : la phrase (Run)
    bool tenue;                     // Hold : elle est sur sa voyelle
    int8_t sens;                    // et y va dans ce sens
    uint32_t bloc;                  // le premier qu'elle joue
    int64_t ou;                     // sa tête, en trames de la phrase × 65 536
} dite_t;

static struct
{
    dite_t d[DITES_MAX];
    int derniere;                   // la plus récente de d ; −1
    struct
    {
        uint8_t note, velocite;
        int8_t dite;                // son rang dans d
    } n[NOTES_MAX];
    int nb;                         // les notes tenues, de la plus ancienne à la dernière
    int suivante;                   // la syllabe de la prochaine note
    int8_t note_de[PAROLE_MAX];
    int64_t fil;                    // Run : où en est la phrase
    int silence;                    // et depuis combien de blocs plus rien ne la tient
    uint32_t bloc;
    uint32_t serie;                 // la phrase qu'on suit (parole_serie)
    bool phrase_jouait;
    int32_t pas;                    // ce dont la tête a avancé au bloc qui se calcule
    int glisse;                     // les blocs où GLIDE tient encore le réglage du patch
} J = { .derniere = -1 };

// ---------------------------------------------------------------------------
// GLIDE : la glisse du synthé, à la place de celle du patch le temps qu'elle dure. Elle ne
// reste jamais au synthé : le type changé, le patch est le sien.

static void glisser(const son_t *s)
{
    const int g = parole_glisse(s);
    if (synthe_lire_patch(PISTE_LABO)->p[P_GLISSE] != g)
        synthe_param(PISTE_LABO, P_GLISSE, g);
    J.glisse = 1 + 2 * son_lire(s, R_TALK_GLIDE);
}

static void rendre_la_glisse(const son_t *s)
{
    if (J.glisse && !--J.glisse)
        synthe_param(PISTE_LABO, P_GLISSE, s->patch.p[P_GLISSE]);
}

// ---------------------------------------------------------------------------
// Ce qu'on tient

static void tout_oublier(void)
{
    memset(J.d, 0, sizeof(J.d));
    J.derniere = -1;
    J.nb = 0;
    J.silence = ATTENTE;            // Run : la prochaine note prend la phrase à son début
    J.suivante = 0;
    memset(J.note_de, -1, sizeof(J.note_de));
}

// Une note encore tenue : une voix la joue, ou (en mono, en legato) elle attend son tour.
static bool tient(int note)
{
    const piste_synthe_t *ps = &S.pistes[PISTE_LABO];
    for (int i = 0; ps->c.jeu != JEU_POLY && i < ps->nb_pile; i++)
        if (ps->pile[i] == note)
            return true;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE && S.voix[i].piste == PISTE_LABO && S.voix[i].note == note)
            return true;
    return false;
}

static void oter(int i)
{
    memmove(&J.n[i], &J.n[i + 1], (size_t)(J.nb - 1 - i) * sizeof(J.n[0]));
    J.nb--;
}

static void oter_note(int note)
{
    for (int i = J.nb - 1; i >= 0; i--)
        if (J.n[i].note == note)
            oter(i);
}

// Celles que le synthé ne tient plus (tout relâché, une voix prise par une autre).
static void trier(void)
{
    for (int i = J.nb - 1; i >= 0; i--)
        if (!tient(J.n[i].note))
            oter(i);
}

static bool portee(int dite)        // une note tenue la dit
{
    for (int i = 0; i < J.nb; i++)
        if (J.n[i].dite == dite)
            return true;
    return false;
}

static void ajouter(int note, int velocite, int dite)
{
    oter_note(note);
    if (J.nb == NOTES_MAX)
        oter(0);
    J.n[J.nb].note = (uint8_t)note;
    J.n[J.nb].velocite = (uint8_t)velocite;
    J.n[J.nb++].dite = (int8_t)dite;
}

// La phrase a changé de découpage : ce qu'on suivait n'y veut plus rien dire.
static const parole_t *phrase(void)
{
    const parole_t *p = parole_jouee();
    if (!p || !p->nb)
        return NULL;
    if (J.serie != parole_serie())
    {
        J.serie = parole_serie();
        tout_oublier();
    }
    return p;
}

// ---------------------------------------------------------------------------
// Une note part

static void jouer(int note, int velocite, int place)
{
    synthe_grain_place(PISTE_LABO, place);
    synthe_note_on(PISTE_LABO, note, velocite);
    synthe_grain_place(PISTE_LABO, -1);
}

static int64_t trames(uint32_t t) { return (int64_t)t << 16; }

// D'où part une syllabe : de son début ; à l'envers, de sa fin ; la tête à l'arrêt, de sa
// voyelle. En places.
static int place_de(const parole_t *p, int k, int vitesse)
{
    const syllabe_t *y = &p->s[k];
    if (vitesse > 100)
        return y->place;
    const uint32_t la = vitesse == 100 ? y->tenue : y->a;
    return borner((int)(((uint64_t)la * PAROLE_PLACES + p->trames / 2) / p->trames), y->place, PAROLE_PLACES);
}

static int nouvelle_dite(int syllabe, int64_t ou)
{
    int i = 0;
    for (int k = 0; k < DITES_MAX; k++)
    {
        if (!J.d[k].la && !portee(k))
        {
            i = k;
            break;
        }
        i = (int32_t)(J.d[k].bloc - J.d[i].bloc) < 0 ? k : i;
    }
    J.d[i] = (dite_t){ .la = true, .syllabe = (int8_t)syllabe, .sens = 1, .bloc = J.bloc + 1, .ou = ou };
    J.derniere = i;
    return i;
}

bool jeu_talk_note(const son_t *s, int note, int velocite)
{
    glisser(s);
    const parole_t *p = phrase();
    if (!labo_est_forte() || !p)
        return false;                               // le socle la joue
    // START : la phrase de PLAY commence, les mots aussi.
    if (phrase_joue() && !J.phrase_jouait)
        tout_oublier();
    J.phrase_jouait = phrase_joue();
    trier();

    const int avance = son_lire(s, R_TALK_ADVANCE), vitesse = parole_vitesse(s);
    const int jeu = S.pistes[PISTE_LABO].c.jeu;
    if (avance == PAROLE_RUN)
    {
        if (!J.nb && J.silence >= ATTENTE)
            J.fil = vitesse < 100 ? trames(p->trames) - 1 : trames(p->s[0].de);
        J.silence = 0;
        const int place = borner((int)((J.fil / p->trames * PAROLE_PLACES + 32768) >> 16), 0, PAROLE_PLACES);
        jouer(note, velocite, place);
        ajouter(note, velocite, -1);
        return true;
    }

    int d = J.derniere;
    const bool ensemble = d >= 0 && J.d[d].syllabe >= 0 && J.d[d].syllabe < p->nb && (int32_t)(J.bloc - J.d[d].bloc) < ACCORD;
    // Liée : le synthé ne fait que glisser, la syllabe continue.
    if (jeu == JEU_LEGATO && J.nb && d >= 0)
    {
        synthe_note_on(PISTE_LABO, note, velocite);
        ajouter(note, velocite, d);
        J.note_de[J.d[d].syllabe] = (int8_t)note;
        return true;
    }
    const int k = ensemble ? J.d[d].syllabe : J.suivante % p->nb;
    const int place = place_de(p, k, vitesse);
    if (!ensemble)
    {
        if (k == 0)
            memset(J.note_de, -1, sizeof(J.note_de));
        J.suivante = (k + 1) % p->nb;
        d = nouvelle_dite(k, trames((uint32_t)((uint64_t)p->trames * (unsigned)place / PAROLE_PLACES)));
        // Hold : celles qu'on tient passent à cette syllabe avec elle. (En mono, une seule
        // voix sonne : les notes qui attendent la reprendront où elle en est.)
        for (int i = 0; (avance == PAROLE_HOLD || jeu != JEU_POLY) && i < J.nb; i++)
        {
            J.n[i].dite = (int8_t)d;
            if (jeu == JEU_POLY && J.n[i].note != note)
                jouer(J.n[i].note, J.n[i].velocite, place);
        }
    }
    jouer(note, velocite, place);
    ajouter(note, velocite, d);
    J.note_de[k] = (int8_t)note;
    return true;
}

bool jeu_talk_fin(const son_t *s, int note)
{
    (void)s;
    oter_note(note);
    return false;                                   // le socle la finit
}

// ---------------------------------------------------------------------------
// À chaque bloc

// La syllabe est dite : ses notes se relâchent, comme si on les avait lâchées. (En mono,
// de la plus ancienne à celle qui sonne : aucune ne doit reprendre.)
static void finir(int d)
{
    J.d[d].la = false;
    const bool mono = S.pistes[PISTE_LABO].c.jeu != JEU_POLY;
    for (int i = 0; i < J.nb;)
    {
        if (!mono && J.n[i].dite != d)
        {
            i++;
            continue;
        }
        const int note = J.n[i].note;
        oter(i);
        synthe_note_off(PISTE_LABO, note);
    }
}

// Run : la syllabe où en est la phrase.
static int syllabe_du_fil(const parole_t *p)
{
    int k = 0;
    while (k < p->nb - 1 && J.fil >= trames(p->s[k + 1].de))
        k++;
    return k;
}

static int64_t absolu(int64_t v) { return v < 0 ? -v : v; }

// Ce que la tête fait pendant ce bloc (G_VITESSE).
static int suivre(const son_t *s, const parole_t *p)
{
    const int avance = son_lire(s, R_TALK_ADVANCE), voulue = parole_vitesse(s);
    if (avance == PAROLE_RUN)
    {
        if (!J.nb)
        {
            J.silence += J.silence < ATTENTE;
            return voulue;
        }
        const int64_t l = trames(p->trames);
        J.fil = ((J.fil + J.pas) % l + l) % l;
        J.silence = 0;
        const int k = syllabe_du_fil(p);
        if (k == 0 && voulue > 100)
            memset(J.note_de + 1, -1, sizeof(J.note_de) - 1);
        J.note_de[k] = (int8_t)J.n[J.nb - 1].note;
        return voulue;
    }
    const int64_t marge = trames(prise_freq() * DEMI_GRAIN / 2000);
    bool court = false, finie = false;
    int vitesse = voulue;
    for (int i = 0; i < DITES_MAX; i++)
    {
        dite_t *d = &J.d[i];
        if (!d->la)
            continue;
        if (d->syllabe < 0 || d->syllabe >= p->nb || !portee(i))
        {
            d->la = false;                          // plus personne ne la dit
            continue;
        }
        const syllabe_t *y = &p->s[d->syllabe];
        if (d->bloc != J.bloc)
            d->ou += J.pas;                         // ce qu'elle a fait au bloc d'avant
        if (voulue == 100)
        {
            court = true;                           // à l'arrêt, elle ne finit pas
            continue;
        }
        if (avance == PAROLE_HOLD)
        {
            const int64_t milieu = trames(y->tenue), large = trames(y->large);
            if (!d->tenue && (voulue > 100 ? d->ou >= milieu : d->ou <= milieu))
            {
                d->tenue = true;
                d->sens = voulue > 100 ? 1 : -1;
            }
            if (d->tenue)
            {
                if (absolu(d->ou - milieu) >= large)
                    d->sens = d->ou > milieu ? -1 : 1;
                vitesse = large > trames(32) ? 100 + d->sens * LENTE : 100;
            }
            court = true;
            continue;
        }
        if (voulue > 100 ? d->ou >= trames(y->a) - marge : d->ou <= trames(y->de) + marge)
        {
            finir(i);
            finie = true;
        }
        else
        {
            court = true;
        }
    }
    // Step, la dernière dite : la tête attend là, qu'on n'entende pas la syllabe d'après
    // pendant que la note s'éteint.
    static bool arretee;
    if (avance == PAROLE_STEP)
    {
        arretee = !court && (finie || (arretee && !J.nb));
        return arretee ? 100 : voulue;
    }
    arretee = false;
    return vitesse;
}

void jeu_talk_bloc(const son_t *s)
{
    J.bloc++;
    rendre_la_glisse(s);
    if (!phrase_joue())
        J.phrase_jouait = false;
    const parole_t *p = phrase();
    if (!labo_est_forte() || !p)
        return;
    parole_garder();
    trier();
    const int v = suivre(s, p);
    // La vitesse de la tête est dans le bloc du nuage : le type changé, le moteur redonne
    // le sien, et rien n'en reste.
    if (S.pistes[PISTE_LABO].grain[G_VITESSE] != v)
    {
        uint8_t bloc[GRAIN_OCTETS];
        son_nuage(s, bloc);
        bloc[G_VITESSE] = (uint8_t)v;
        synthe_grain(PISTE_LABO, bloc);
    }
    J.pas = (int32_t)((int64_t)(v - 100) * BLOC * 65536 / 50 * (int64_t)prise_freq() / SAMPLE_FREQ_PLEINE);
}

// ---------------------------------------------------------------------------
// Pour les pages

int jeu_talk_dite(void)
{
    const parole_t *p = parole_jouee();
    if (!p || !p->nb || J.serie != parole_serie())
        return -1;
    if (son_valeur(R_TALK_ADVANCE) == PAROLE_RUN)
    {
        if (!J.nb && J.silence >= ATTENTE)
            return -1;
        return syllabe_du_fil(p);
    }
    return J.derniere >= 0 && J.d[J.derniere].syllabe < p->nb ? J.d[J.derniere].syllabe : -1;
}

bool jeu_talk_sonne(void)
{
    return J.nb > 0 && jeu_talk_dite() >= 0;
}

int jeu_talk_suivante(void)
{
    const parole_t *p = parole_jouee();
    return p && p->nb && J.serie == parole_serie() ? J.suivante % p->nb : 0;
}

int jeu_talk_note_de(int k)
{
    return k >= 0 && k < PAROLE_MAX && J.serie == parole_serie() ? J.note_de[k] : -1;
}

void jeu_talk_choisir(int k)
{
    const parole_t *p = phrase();
    if (!p || k < 0 || k >= p->nb)
        return;
    J.suivante = k;
    J.derniere = -1;                                // pas la même que celle d'avant, même tout de suite après
    J.fil = trames(p->s[k].de);
    J.silence = 0;
}

void jeu_talk_quitter(void)
{
    J.glisse = J.glisse ? 1 : 0;
    rendre_la_glisse(son());
    tout_oublier();
}
