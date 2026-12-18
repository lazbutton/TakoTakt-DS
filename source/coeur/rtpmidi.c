// TakoTakt DS : le MIDI réseau d'Apple (voir rtpmidi.h).

#include <stdio.h>
#include <string.h>

#include "rtpmidi.h"

#define SECONDE         10000u      // en 0,1 ms
#define ESSAIS_MAX      12
#define SILENCE_MAX     (30 * SECONDE)
#define RELANCE         (5 * SECONDE)       // après un silence ou une fermeture
#define RELANCE_REFUS   (10 * SECONDE)
#define RELANCE_PERDU   (2 * SECONDE)

static void ecrire16(uint8_t *b, uint16_t v)
{
    b[0] = (uint8_t)(v >> 8);
    b[1] = (uint8_t)v;
}

static void ecrire32(uint8_t *b, uint32_t v)
{
    b[0] = (uint8_t)(v >> 24);
    b[1] = (uint8_t)(v >> 16);
    b[2] = (uint8_t)(v >> 8);
    b[3] = (uint8_t)v;
}

static void ecrire64(uint8_t *b, uint64_t v)
{
    ecrire32(b, (uint32_t)(v >> 32));
    ecrire32(b + 4, (uint32_t)v);
}

static uint16_t lire16(const uint8_t *b)
{
    return (uint16_t)((b[0] << 8) | b[1]);
}

static uint32_t lire32(const uint8_t *b)
{
    return ((uint32_t)b[0] << 24) | ((uint32_t)b[1] << 16) | ((uint32_t)b[2] << 8) | b[3];
}

static uint64_t lire64(const uint8_t *b)
{
    return ((uint64_t)lire32(b) << 32) | lire32(b + 4);
}

// Commandes de session : FF FF puis deux lettres.
#define CMD(a, b) (((a) << 8) | (b))

static void envoyer_invitation(rtp_t *r, int canal, int cmd)
{
    uint8_t b[16 + RTP_NOM_MAX];
    b[0] = 0xFF;
    b[1] = 0xFF;
    ecrire16(b + 2, (uint16_t)cmd);
    ecrire32(b + 4, 2);             // version du protocole
    ecrire32(b + 8, r->jeton);
    ecrire32(b + 12, r->ssrc);
    int n = (int)strlen(r->nom);
    memcpy(b + 16, r->nom, (size_t)n + 1);
    r->envoyer(r->ctx, canal, b, 16 + n + 1);
}

static void envoyer_ck(rtp_t *r, int compte, uint64_t t1, uint64_t t2, uint64_t t3)
{
    uint8_t b[36];
    b[0] = 0xFF;
    b[1] = 0xFF;
    ecrire16(b + 2, CMD('C', 'K'));
    ecrire32(b + 4, r->ssrc);
    b[8] = (uint8_t)compte;
    b[9] = b[10] = b[11] = 0;
    ecrire64(b + 12, t1);
    ecrire64(b + 20, t2);
    ecrire64(b + 28, t3);
    r->envoyer(r->ctx, RTP_DONNEES, b, 36);
}

static void envoyer_ck0(rtp_t *r, uint64_t t)
{
    r->attend_ck1 = true;
    r->ck_envoyes++;
    envoyer_ck(r, 0, t, 0, 0);
}

static void envoyer_by(rtp_t *r)
{
    uint8_t b[16];
    b[0] = 0xFF;
    b[1] = 0xFF;
    ecrire16(b + 2, CMD('B', 'Y'));
    ecrire32(b + 4, 2);
    ecrire32(b + 8, r->jeton);
    ecrire32(b + 12, r->ssrc);
    r->envoyer(r->ctx, RTP_CTRL, b, 16);
}

static void envoyer_rs(rtp_t *r)
{
    uint8_t b[12];
    b[0] = 0xFF;
    b[1] = 0xFF;
    ecrire16(b + 2, CMD('R', 'S'));
    ecrire32(b + 4, r->ssrc);
    ecrire16(b + 8, r->seq_recu);
    b[10] = b[11] = 0;
    r->envoyer(r->ctx, RTP_CTRL, b, 12);
}

void rtp_init(rtp_t *r, uint32_t ssrc, const char *nom, rtp_envoi_f envoyer,
              rtp_midi_f midi, void *ctx)
{
    memset(r, 0, sizeof(*r));
    r->ssrc = ssrc;
    r->jeton = ssrc ^ 0x5A5A1234u;
    strncpy(r->nom, nom, RTP_NOM_MAX - 1);
    r->envoyer = envoyer;
    r->midi = midi;
    r->ctx = ctx;
    r->seq = (uint16_t)(ssrc >> 7);
}

void rtp_connecter(rtp_t *r, uint64_t t)
{
    // Une session encore ouverte chez le Mac est fermée d'abord : il ne garde
    // pas deux fois la DS.
    if (r->etat == RTP_CONNECTE || r->etat == RTP_INVITE_DONNEES)
        envoyer_by(r);
    r->etat = RTP_INVITE_CTRL;
    r->invite = false;
    r->voulu = true;
    r->t_relance = 0;
    r->jeton += 0x10001u;
    r->essais = 1;
    r->t_essai = t;
    r->nom_distant[0] = 0;
    envoyer_invitation(r, RTP_CTRL, CMD('I', 'N'));
}

void rtp_fermer(rtp_t *r)
{
    if (r->etat == RTP_CONNECTE || r->etat == RTP_INVITE_DONNEES)
        envoyer_by(r);
    r->etat = RTP_ARRET;
    r->voulu = false;
    r->t_relance = 0;
}

bool rtp_actif(const rtp_t *r)
{
    return r->voulu || r->etat == RTP_CONNECTE || r->etat == RTP_INVITE_CTRL || r->etat == RTP_INVITE_DONNEES;
}

// La session s'arrête ; voulue, elle se relancera après « delai ».
static void interrompre(rtp_t *r, int etat, uint64_t t, uint64_t delai)
{
    r->etat = etat;
    r->attend_ck1 = false;
    r->t_relance = r->voulu ? t + delai : 0;
}

// Un échange de synchro terminé : t_ds est l'heure DS au milieu de l'échange,
// t_mac celle du Mac au même instant ; aller_retour sa durée. Les échanges
// lents (le Wi-Fi a hésité) comptent moins, ceux deux fois plus lents que la
// moyenne pas du tout.
static void noter_decalage(rtp_t *r, int64_t t_mac, int64_t t_ds, int64_t aller_retour)
{
    if (aller_retour < 0 || aller_retour > 5 * SECONDE)
        return;
    int64_t d = t_mac - t_ds;
    if (!r->decalage_connu)
    {
        r->aller_retour = (int32_t)aller_retour;
        r->decalage_connu = true;
        r->nb_points = 0;
    }
    else
    {
        r->aller_retour += (int32_t)((aller_retour - r->aller_retour) / 8);
        if (aller_retour > 2 * (int64_t)r->aller_retour + 20)
            return;
    }
    // Les huit derniers points ; la droite des moindres carrés, quand ils
    // couvrent au moins 5 s (avant, un décalage moyen sans pente).
    if (r->nb_points == 8)
        memmove(r->points, r->points + 1, 7 * sizeof(r->points[0]));
    else
        r->nb_points++;
    r->points[r->nb_points - 1].t = t_ds;
    r->points[r->nb_points - 1].d = d;
    int n = r->nb_points;
    int64_t t0 = r->points[n - 1].t, d0 = r->points[n - 1].d;
    double sx = 0, sy = 0;
    for (int i = 0; i < n; i++)
    {
        sx += (double)(r->points[i].t - t0);
        sy += (double)(r->points[i].d - d0);
    }
    double mx = sx / n, my = sy / n, sxx = 0, sxy = 0;
    for (int i = 0; i < n; i++)
    {
        double x = (double)(r->points[i].t - t0) - mx, y = (double)(r->points[i].d - d0) - my;
        sxx += x * x;
        sxy += x * y;
    }
    double pente = n >= 3 && t0 - r->points[0].t >= 5 * (int64_t)SECONDE && sxx > 0 ? sxy / sxx : 0;
    if (pente > 0.05 || pente < -0.05)
        pente = 0;          // plus de 5 % : une mesure fausse, pas un quartz
    r->pente = pente;
    r->t_ref = t0;
    r->decalage = d0 + (int64_t)(my - pente * mx);
}

int64_t rtp_decalage(const rtp_t *r, uint64_t t)
{
    return r->decalage + (int64_t)(r->pente * (double)((int64_t)t - r->t_ref));
}

uint64_t rtp_heure_ds(const rtp_t *r, uint32_t ts, uint64_t maintenant)
{
    if (!r->decalage_connu)
        return 0;
    // L'horodatage RTP est le bas (32 bits) de l'horloge du Mac.
    int64_t decalage = rtp_decalage(r, maintenant);
    int64_t mac_maintenant = (int64_t)maintenant + decalage;
    int64_t mac = mac_maintenant + (int32_t)(ts - (uint32_t)mac_maintenant);
    int64_t ds = mac - decalage;
    if (ds <= 0 || ds > (int64_t)maintenant + SECONDE || ds < (int64_t)maintenant - SECONDE)
        return 0;
    return (uint64_t)ds;
}

static void connectee(rtp_t *r, uint64_t t)
{
    r->etat = RTP_CONNECTE;
    r->nb_ck = 0;
    r->t_ck = t;
    r->t_vu = t;
    r->t_rs = t;
    r->statut = 0;
    r->attend_ck1 = false;
    r->t_synchro = 0;
    r->t_relance = 0;
    r->ouvertures++;
    if (!r->invite)
        envoyer_ck0(r, t);
}

static void session(rtp_t *r, int canal, const uint8_t *b, int len, uint64_t t)
{
    if (len < 4)
        return;
    int cmd = lire16(b + 2);

    switch (cmd)
    {
        case CMD('I', 'N'):
        {
            // Le Mac nous invite : on accepte (et on prend son jeton).
            if (len < 16)
                return;
            r->jeton = lire32(b + 8);
            r->ssrc_distant = lire32(b + 12);
            int n = len - 16;
            if (n > RTP_NOM_MAX - 1)
                n = RTP_NOM_MAX - 1;
            memcpy(r->nom_distant, b + 16, (size_t)n);
            r->nom_distant[n] = 0;
            envoyer_invitation(r, canal, CMD('O', 'K'));
            if (canal == RTP_CTRL)
            {
                r->invite = true;
                r->etat = RTP_INVITE_DONNEES;
                r->t_essai = t;
                r->essais = 0;
            }
            else
            {
                r->invite = true;
                connectee(r, t);
            }
            break;
        }

        case CMD('O', 'K'):
            if (len < 16 || lire32(b + 8) != r->jeton)
                return;
            r->ssrc_distant = lire32(b + 12);
            if (len > 16)
            {
                int n = len - 16;
                if (n > RTP_NOM_MAX - 1)
                    n = RTP_NOM_MAX - 1;
                memcpy(r->nom_distant, b + 16, (size_t)n);
                r->nom_distant[n] = 0;
            }
            if (r->etat == RTP_INVITE_CTRL && canal == RTP_CTRL)
            {
                r->etat = RTP_INVITE_DONNEES;
                r->essais = 1;
                r->t_essai = t;
                envoyer_invitation(r, RTP_DONNEES, CMD('I', 'N'));
            }
            else if (r->etat == RTP_INVITE_DONNEES && canal == RTP_DONNEES)
            {
                connectee(r, t);
            }
            break;

        case CMD('N', 'O'):
            if (len >= 12 && lire32(b + 8) == r->jeton
                && (r->etat == RTP_INVITE_CTRL || r->etat == RTP_INVITE_DONNEES))
                interrompre(r, RTP_REFUSE, t, RELANCE_REFUS);
            break;

        case CMD('B', 'Y'):
            // Seulement de celui avec qui on est en session.
            if (len >= 16 && lire32(b + 12) != r->ssrc_distant)
                return;
            if (r->etat == RTP_CONNECTE || r->etat == RTP_INVITE_CTRL || r->etat == RTP_INVITE_DONNEES)
                interrompre(r, RTP_FERME, t, RELANCE);
            break;

        case CMD('C', 'K'):
        {
            if (len < 36)
                return;
            r->t_vu = t;
            int compte = b[8];
            uint64_t t1 = lire64(b + 12), t2 = lire64(b + 20);
            if (compte == 0)
            {
                envoyer_ck(r, 1, t1, t, 0);
            }
            else if (compte == 1)
            {
                // La DS a lancé : t1 et t (DS) encadrent t2 (Mac).
                envoyer_ck(r, 2, t1, t2, t);
                if (t >= t1 && t - t1 < 10 * SECONDE)
                    r->latence = (int32_t)((t - t1) / 2);
                noter_decalage(r, (int64_t)t2, (int64_t)(t1 + (t - t1) / 2), (int64_t)(t - t1));
                r->attend_ck1 = false;
                r->t_synchro = t;
                r->synchros++;
            }
            else if (compte == 2)
            {
                // Le Mac a lancé : t1 et t3 (Mac) encadrent t2 (DS).
                uint64_t t3 = lire64(b + 28);
                if (t3 >= t1)
                    noter_decalage(r, (int64_t)(t1 + (t3 - t1) / 2), (int64_t)t2, (int64_t)(t3 - t1));
                r->t_synchro = t;
                r->synchros++;
            }
            break;
        }

        default:
            break;
    }
}

static int longueur_donnees(uint8_t st)
{
    if (st < 0xF0)
        return ((st & 0xF0) == 0xC0 || (st & 0xF0) == 0xD0) ? 1 : 2;
    switch (st)
    {
        case 0xF1:
        case 0xF3:
            return 1;
        case 0xF2:
            return 2;
        default:
            return 0;
    }
}

void rtp_lire_liste(rtp_t *r, const uint8_t *b, int len, bool z)
{
    int i = 0;
    bool premier = true;
    while (i < len)
    {
        if (!premier || z)
        {
            // Durée delta : 1 à 4 octets, le bit haut dit qu'il en suit un
            // autre ; en unités de l'horodatage RTP.
            uint32_t delta = 0;
            int k = 0;
            while (i < len && (b[i] & 0x80) && k < 3)
            {
                delta = (delta << 7) | (b[i] & 0x7F);
                i++;
                k++;
            }
            if (i < len)
                delta = (delta << 7) | (b[i] & 0x7F);
            i++;
            r->ts_courant += delta;
        }
        r->heure_msg = r->t_paquet ? rtp_heure_ds(r, r->ts_courant, r->t_paquet) : 0;
        premier = false;
        if (i >= len)
            break;

        uint8_t st;
        if (b[i] & 0x80)
        {
            st = b[i++];
        }
        else
        {
            st = r->statut;
            if (!st)
            {
                i++;
                continue;
            }
        }

        if (st >= 0xF8)
        {
            r->midi(r->ctx, &st, 1);
            continue;
        }
        if (st == 0xF0 || st == 0xF7)
        {
            // Sysex (ou un de ses morceaux) : ignoré jusqu'à sa fin.
            while (i < len && b[i] != 0xF7 && b[i] != 0xF0 && b[i] != 0xF4)
                i++;
            i++;
            r->statut = 0;
            continue;
        }

        int n = longueur_donnees(st);
        if (i + n > len)
            break;
        uint8_t msg[3] = { st, 0, 0 };
        bool bon = true;
        for (int j = 0; j < n; j++)
        {
            if (b[i + j] & 0x80)
                bon = false;
            msg[1 + j] = b[i + j];
        }
        if (!bon)
        {
            r->statut = 0;
            continue;
        }
        i += n;
        r->statut = st < 0xF0 ? st : 0;
        r->midi(r->ctx, msg, 1 + n);
    }
}

static void paquet_rtp(rtp_t *r, const uint8_t *b, int len, uint64_t t)
{
    if (len < 13 || (b[0] & 0xC0) != 0x80)
        return;
    int i = 12 + 4 * (b[0] & 0x0F);
    if (b[0] & 0x10)
    {
        if (i + 4 > len)
            return;
        i += 4 + 4 * lire16(b + i + 2);
    }
    if (i >= len)
        return;

    r->t_vu = t;
    r->seq_recu = lire16(b + 2);
    r->a_recu = true;
    r->paquets_recus++;

    uint8_t h = b[i++];
    int l = h & 0x0F;
    if (h & 0x80)
    {
        if (i >= len)
            return;
        l = (l << 8) | b[i++];
    }
    if (i + l > len)
        l = len - i;
    // Le journal de reprise (bit J) suit la liste : on ne s'en sert pas.
    r->ts_courant = lire32(b + 4);
    r->t_paquet = t;
    rtp_lire_liste(r, b + i, l, (h & 0x20) != 0);
    r->t_paquet = 0;
    r->heure_msg = 0;
}

void rtp_recevoir(rtp_t *r, int canal, const uint8_t *buf, int len, uint64_t t)
{
    if (len >= 4 && buf[0] == 0xFF && buf[1] == 0xFF)
        session(r, canal, buf, len, t);
    else if (canal == RTP_DONNEES && r->etat == RTP_CONNECTE)
        paquet_rtp(r, buf, len, t);
}

void rtp_tache(rtp_t *r, uint64_t t)
{
    switch (r->etat)
    {
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES:
            if (r->invite)
            {
                // Le Mac nous a invités sur le contrôle : il doit suivre sur
                // les données.
                if (t - r->t_essai > 10 * SECONDE)
                {
                    r->canal_muet = RTP_DONNEES;
                    interrompre(r, RTP_SANS_REPONSE, t, RELANCE);
                }
                break;
            }
            if (t - r->t_essai >= SECONDE)
            {
                if (r->essais >= ESSAIS_MAX)
                {
                    r->canal_muet = r->etat == RTP_INVITE_CTRL ? RTP_CTRL : RTP_DONNEES;
                    interrompre(r, RTP_SANS_REPONSE, t, RELANCE);
                    break;
                }
                r->essais++;
                r->t_essai = t;
                envoyer_invitation(r, r->etat == RTP_INVITE_CTRL ? RTP_CTRL : RTP_DONNEES,
                                   CMD('I', 'N'));
            }
            break;

        case RTP_CONNECTE:
            // Synchro d'horloge : six fois toutes les 1,5 s, puis toutes les 10 s.
            if (!r->invite || r->nb_ck < 6)
            {
                uint64_t ecart = r->nb_ck < 6 ? 15 * SECONDE / 10 : 10 * SECONDE;
                if (t - r->t_ck >= ecart)
                {
                    r->t_ck = t;
                    r->nb_ck++;
                    envoyer_ck0(r, t);
                }
            }
            if (r->a_recu && t - r->t_rs >= SECONDE)
            {
                r->t_rs = t;
                r->a_recu = false;
                envoyer_rs(r);
            }
            if (t - r->t_vu > SILENCE_MAX)
            {
                // Plus de réponse : le Mac a oublié la DS (redémarré, session
                // coupée de son côté). BY au cas où, puis une nouvelle
                // invitation si c'est la DS qui avait invité.
                envoyer_by(r);
                interrompre(r, RTP_PERDU, t, RELANCE_PERDU);
            }
            break;

        case RTP_SANS_REPONSE:
        case RTP_REFUSE:
        case RTP_FERME:
        case RTP_PERDU:
            if (r->voulu && r->t_relance && t >= r->t_relance)
                rtp_connecter(r, t);
            break;

        default:
            break;
    }
}

int rtp_envoyer_midi(rtp_t *r, const uint8_t *midi, int len, uint64_t t)
{
    if (r->etat != RTP_CONNECTE || len <= 0)
        return 0;

    static uint8_t b[14 + 1024];
    static uint8_t liste[1024];
    int l = 0;
    bool premier = true;
    for (int i = 0; i < len && l < (int)sizeof(liste) - 4;)
    {
        uint8_t st = midi[i];
        if (!(st & 0x80))
        {
            i++;
            continue;
        }
        int n = 1 + longueur_donnees(st);
        if (i + n > len)
            break;
        if (!premier)
            liste[l++] = 0;     // durée delta nulle
        premier = false;
        memcpy(liste + l, midi + i, (size_t)n);
        l += n;
        i += n;
    }
    if (l == 0)
        return 0;

    b[0] = 0x80;
    b[1] = 0x61;
    ecrire16(b + 2, r->seq++);
    ecrire32(b + 4, (uint32_t)t);
    ecrire32(b + 8, r->ssrc);
    int h;
    if (l <= 15)
    {
        b[12] = (uint8_t)l;
        h = 13;
    }
    else
    {
        b[12] = (uint8_t)(0x80 | (l >> 8));
        b[13] = (uint8_t)l;
        h = 14;
    }
    memcpy(b + h, liste, (size_t)l);
    r->envoyer(r->ctx, RTP_DONNEES, b, h + l);
    r->paquets_envoyes++;
    return 1;
}

const char *rtp_texte_etat(const rtp_t *r)
{
    switch (r->etat)
    {
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES:
            return "Invitation…";
        case RTP_CONNECTE:
            return "Connecté";
        case RTP_REFUSE:
            return "Refusé";
        case RTP_SANS_REPONSE:
            return "Sans réponse";
        case RTP_FERME:
            return "Fermé par le Mac";
        case RTP_PERDU:
            return "Coupé";
        default:
            return "Arrêté";
    }
}

void rtp_texte_detail(const rtp_t *r, int port, uint64_t t, char *buf, int n)
{
    char relance[24] = "";
    if (r->voulu && r->t_relance)
    {
        uint64_t reste = r->t_relance > t ? r->t_relance - t : 0;
        snprintf(relance, sizeof(relance), " · essai dans %d s", (int)((reste + SECONDE - 1) / SECONDE));
    }
    switch (r->etat)
    {
        case RTP_INVITE_CTRL:
        case RTP_INVITE_DONNEES:
            snprintf(buf, (size_t)n, "Invitation %d · %d/%d", r->etat == RTP_INVITE_CTRL ? port : port + 1,
                     r->essais, ESSAIS_MAX);
            break;
        case RTP_CONNECTE:
            if (!r->t_synchro)
                snprintf(buf, (size_t)n, "Ouverte · synchro…");
            else if (t - r->t_synchro > 25 * SECONDE)
                snprintf(buf, (size_t)n, "Ouverte · synchro muette %d s", (int)((t - r->t_synchro) / SECONDE));
            else
                snprintf(buf, (size_t)n, "Ouverte · %d,%d ms", (int)(r->latence / 10), (int)(r->latence % 10));
            break;
        case RTP_SANS_REPONSE:
            snprintf(buf, (size_t)n, "%d muet%s", r->canal_muet == RTP_CTRL ? port : port + 1, relance);
            break;
        case RTP_REFUSE:
            snprintf(buf, (size_t)n, "Refusée%s", relance);
            break;
        case RTP_FERME:
            snprintf(buf, (size_t)n, "Fermée par le Mac%s", relance);
            break;
        case RTP_PERDU:
            snprintf(buf, (size_t)n, "Coupée%s", relance);
            break;
        default:
            snprintf(buf, (size_t)n, "Arrêtée");
            break;
    }
}
