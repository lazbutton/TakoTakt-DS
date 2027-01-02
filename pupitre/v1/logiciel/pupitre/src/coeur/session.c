#include "session.h"
#include "trames.h"

#define MOT(a, b) ((a) << 8 | (b))
#define NOM "Pupitre"

void session_init(session_t *s, const uint8_t mac[6])
{
    memset(s, 0, sizeof(*s));
    s->moi = lire32(mac + 2) ^ 0x54414B4Fu;
}

static void tete(uint8_t *o, int mot)
{
    o[0] = o[1] = 0xFF;
    mettre16(o + 2, mot);
}

static int mot(const uint8_t *b, int n) { return n >= 4 && b[0] == 0xFF && b[1] == 0xFF ? lire16(b + 2) : 0; }

bool session_invite(const uint8_t *b, int n, uint32_t *jeton)
{
    if (n < 16 || mot(b, n) != MOT('I', 'N'))
        return false;
    *jeton = lire32(b + 8);
    return true;
}

bool session_parle(const uint8_t *b, int n)
{
    return (n >= 13 && (b[0] & 0xC0) == 0x80) || mot(b, n) == MOT('C', 'K') || mot(b, n) == MOT('R', 'S');
}

bool session_d_elle(const session_t *s, const uint8_t *b, int n) { return n >= 13 && (b[0] & 0xC0) == 0x80 && lire32(b + 8) == s->elle; }

static int accord(const session_t *s, uint8_t *o)
{
    tete(o, MOT('O', 'K'));
    mettre32(o + 4, 2);                 // la version du protocole
    mettre32(o + 8, s->jeton);
    mettre32(o + 12, s->moi);
    memcpy(o + 16, NOM, sizeof(NOM));
    return 16 + (int)sizeof(NOM);
}

int session_decrocher(session_t *s, const uint8_t *b, int n, uint32_t ms, uint8_t *o)
{
    uint32_t jeton;
    if (!session_invite(b, n, &jeton))
        return 0;
    s->etat = SESSION_APPEL;
    s->jeton = jeton;
    s->elle = lire32(b + 12);
    s->vu_ms = ms;
    s->accuse = false;
    return accord(s, o);
}

int session_recevoir(session_t *s, int port, const uint8_t *b, int n, uint32_t ms, uint8_t *o)
{
    uint32_t jeton;
    if (s->etat == SESSION_RIEN)
        return 0;
    if (session_invite(b, n, &jeton))
    {
        // Notre accord s'est perdu, et elle répète : on le redit, sans rien reprendre du début.
        if (jeton != s->jeton)
            return 0;
        s->vu_ms = ms;
        if (port == PORT_DONNEES && s->etat == SESSION_APPEL)
        {
            s->etat = SESSION_OUVERTE;
            s->ouvertures++;
        }
        return accord(s, o);
    }
    switch (mot(b, n))
    {
        case MOT('C', 'K'):
            if (n < 36 || lire32(b + 4) != s->elle || port != PORT_DONNEES)
                return 0;
            s->vu_ms = ms;
            if (b[8] != 0)
                return 0;
            if (s->etat == SESSION_APPEL)   // elle ne demande l'heure qu'une fois en ligne : une vieille invitation nous avait trompés
            {
                s->etat = SESSION_OUVERTE;
                s->ouvertures++;
            }
            tete(o, MOT('C', 'K'));         // elle demande l'heure : la sienne, puis la nôtre, en dixièmes de ms
            mettre32(o + 4, s->moi);
            mettre32(o + 8, 1u << 24);
            memcpy(o + 12, b + 12, 8);
            mettre32(o + 20, (uint32_t)((uint64_t)ms * 10 >> 32));
            mettre32(o + 24, ms * 10);
            memset(o + 28, 0, 8);
            return 36;
        case MOT('B', 'Y'):
            if (n >= 16 && lire32(b + 12) == s->elle)
                s->etat = SESSION_RIEN;
            return 0;
        case MOT('R', 'S'):
            if (n < 12 || lire32(b + 4) != s->elle || port != PORT_CONTROLE)
                return 0;
            s->recu = (uint16_t)lire16(b + 8);
            s->accuse = true;
            s->vu_ms = ms;
            return 0;
        default:
            break;
    }
    if (port == PORT_DONNEES && session_d_elle(s, b, n))
        s->vu_ms = ms;                      // ses notes, son horloge, et ce que lit session_lire
    return 0;
}

void session_lire(const uint8_t *b, int n, void (*dire)(void *ctx, const uint8_t m[3]), void *ctx)
{
    int i = 12 + 4 * (b[0] & 15);           // les sources, une extension : la DS n'en met pas
    if (n < 13 || (b[0] & 0xD0) != 0x80 || i >= n)
        return;
    const uint8_t h = b[i++];
    int fin = h & 15;
    if (h & 0x80)
    {
        if (i >= n)
            return;
        fin = fin << 8 | b[i++];
    }
    fin = i + fin < n ? i + fin : n;
    uint8_t statut = 0;
    for (bool duree = h & 0x20; i < fin; duree = true)
    {
        for (int k = 0; duree && k < 4 && i < fin && (b[i++] & 0x80); k++)
            ;                               // le temps depuis le précédent, sur quatre octets au plus
        if (i >= fin)
            return;
        uint8_t m[3] = { b[i] & 0x80 ? b[i++] : statut };
        const int l = m[0] >= 0xF8 ? 0 : (m[0] & 0xE0) == 0xC0 ? 1 : 2;
        if (m[0] < 0x80 || (m[0] >= 0xF0 && m[0] < 0xF8) || i + l > fin)
            return;                         // elle n'envoie rien d'autre : on ne sait pas lire la suite
        for (int k = 0; k < l; k++)
            m[1 + k] = b[i++] & 127;
        if (l)
            statut = m[0];
        dire(ctx, m);
    }
}

int session_midi(session_t *s, const uint8_t *m, int combien, uint32_t ms, uint8_t *o)
{
    const int liste = 4 * combien - 1, debut = liste > 15 ? 14 : 13;
    if (s->etat != SESSION_OUVERTE || combien < 1 || debut + liste > SESSION_PAQUET)
        return 0;
    o[0] = 0x80;
    o[1] = 0x61;
    mettre16(o + 2, s->seq++);
    mettre32(o + 4, ms * 10);
    mettre32(o + 8, s->moi);
    if (liste > 15)
    {
        o[12] = 0x80;
        o[13] = (uint8_t)liste;
    }
    else
        o[12] = (uint8_t)liste;
    uint8_t *q = o + debut;
    for (int i = 0; i < combien; i++)
    {
        if (i)
            *q++ = 0;                       // tout de suite après le précédent
        memcpy(q, m + 3 * i, 3);
        q += 3;
    }
    return debut + liste;
}

int session_raccrocher(session_t *s, uint8_t *o)
{
    tete(o, MOT('B', 'Y'));
    mettre32(o + 4, 2);
    mettre32(o + 8, s->jeton);
    mettre32(o + 12, s->moi);
    s->etat = SESSION_RIEN;
    return 16;
}
