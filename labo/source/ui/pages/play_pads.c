// TakoTakt Lab : la page play_pads, un pad par coup d'un KIT (fiche T13).
// Planche : Kit-Pads.
//
// Huit pads (seize plus petits au-delà de huit coups), chacun avec son numéro,
// sa note et sa forme. Frappé, un pad joue son coup par le chemin du clavier,
// plus fort en haut. Le doigt levé, sa note reste tenue : le coup va jusqu'à son
// bout, ou jusqu'au pad suivant (le clavier n'en tient qu'une au stylet) et à la
// sortie de la page.
//
// RECORD garde ce qu'on tape : le premier coup vide YOURS, met BEAT à YOURS et
// lance la lecture (START) ; chaque coup se pose au pas le plus proche de ce
// qu'on entendait (modele/motif.h). STOP finit, le motif continue de tourner.
//
// Un pad vide ouvre le micro : la prise, coupée du silence, s'ajoute au bout de
// celle du kit, et ses attaques deviennent des coups de plus. Les coups d'avant
// gardent leurs bords, à la main (CUTS Hand). HISTORY le défait.
//
// Le coup du dernier pad frappé devient HIT (et donc celui de BEAT) quand on
// quitte la page : le changer à chaque coup recuirait le sample sous le doigt.
//
// Aux touches : la croix choisit un pad, puis RECORD en bas ; A frappe, ou
// ouvre le micro, ou enregistre.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "ds/micro.h"
#include "modele/historique.h"
#include "modele/motif.h"
#include "modele/phrase.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/decoupe.h"

enum { B_ENREGISTRER };
enum { ETAT_REPOS, ETAT_TAPE, ETAT_PREND, ETAT_TRAITE };

#define PADS_PETITS 8               // jusqu'à huit coups, huit grands pads
#define PADS_MAX TRANCHES_MAX
#define PAD_PAS_X 60
#define PAD_L 58
#define PADS_Y 28
#define ONDE_COLONNES (PAD_L - 10)
#define MOT_Y 143
#define ENREG_X 188
#define ENREG_Y 138
#define ENREG_L 60
#define ENREG_H 18
#define VEL_BAS 30
// Les trames calculées et pas encore entendues : le tampon du flux de la DS
// (TAMPON_SON de ds/audio.c).
#define RETARD 1024

static struct
{
    uint8_t etat;
    uint8_t choisi;                 // le pad choisi, de 0
    bool bouton;                    // aux touches : la croix est sur RECORD
    bool premier;                   // RECORD : le premier coup est à venir
    bool arme;                      // le micro s'est posé, la prise attend le premier son
    uint32_t longueur;              // ce qu'on demande au micro, en trames
    int16_t *tampon;
    uint32_t version_choix;         // la prise quand le pad a été choisi (le coup à reporter dans HIT)
    bool choix_a_reporter;
    uint32_t tenus_hold;            // HOLD : les pads dont on tient la note
    char mot[36];                   // ce qu'il est advenu, "" : la ligne d'ordinaire
    // Les formes des pads, une par image après que la prise a changé
    uint32_t version;
    int coups, prochain;
    uint8_t onde[PADS_MAX][ONDE_COLONNES];
} P;
static prise_t prise;

// ---------------------------------------------------------------------------
// La géométrie

static int nb_pads(void)
{
    return kit_nb_coups() > PADS_PETITS ? PADS_MAX : PADS_PETITS;
}

static void place(int i, int *x, int *y, int *h)
{
    const bool petits = nb_pads() > PADS_PETITS;
    *x = MARGE + i % 4 * PAD_PAS_X;
    *y = PADS_Y + i / 4 * (petits ? 27 : 54);
    *h = petits ? 26 : 50;
}

// Plus fort en haut du pad.
static int velocite_en(int i, int y_stylet)
{
    int x, y, h;
    place(i, &x, &y, &h);
    const int d = borner(y_stylet - y, 0, h - 1);
    return 127 - d * (127 - VEL_BAS) / (h - 1);
}

// ---------------------------------------------------------------------------
// Frapper, et garder ce qu'on tape

static void choisir(int i)
{
    P.choisi = (uint8_t)i;
    P.bouton = false;
    P.choix_a_reporter = i < kit_nb_coups();
    P.version_choix = prise_version();
}

static void noter(int coup, int velocite)
{
    beat_yours_t *y = (beat_yours_t *)type_detail_ecrire()->motif;
    if (P.premier)
    {
        P.premier = false;
        beat_effacer(y);
        son_regler(R_PLAY_BEAT, BEAT_YOURS);
        if (!phrase_joue())
            phrase_lancer();        // START : la lecture du kit (modele/phrase.c, fiche T22)
        son_alterer();              // « EDITED », sans recuire : le motif n'est pas au sample
    }
    const beat_t b = {
        .motif = BEAT_YOURS,
        .pas = beat_pas(son_valeur(R_PLAY_STEPS)),
        .swing = son_valeur(R_PLAY_SWING),
        .tempo = son_valeur(R_PLAY_TEMPO),
        .velocite = son_valeur(R_PLAY_VELOCITY),
        .coups = kit_nb_coups(),
        .note = kit_note(0),
    };
    beat_taper(&b, y, coup, velocite, RETARD);
}

static void frapper(int coup, int velocite)
{
    const int note = kit_note(coup);
    // HOLD : un second coup sur la même note la lâcherait ; la rendre d'abord.
    if (son_valeur(R_PLAY_HOLD))
    {
        if (clavier_tenue(note))
            clavier_poser(note, velocite);
        P.tenus_hold |= 1u << coup;
    }
    clavier_poser(note, velocite);
    // Sous X on entend le son de départ : rien ne s'y écrit.
    if (P.etat == ETAT_TAPE && !historique_ecoute_depart())
        noter(coup, velocite);
}

static void lacher(void)
{
    clavier_lever();
    for (int k = 0; k < PADS_MAX; k++)
        if (P.tenus_hold >> k & 1 && son_valeur(R_PLAY_HOLD) && clavier_tenue(kit_note(k)))
            clavier_poser(kit_note(k), 0);
    P.tenus_hold = 0;
}

static void basculer_enregistrement(void)
{
    if (P.etat == ETAT_TAPE)
        P.etat = ETAT_REPOS;
    else if (P.etat == ETAT_REPOS && kit_nb_coups() && !historique_ecoute_depart())
    {
        P.etat = ETAT_TAPE;
        P.premier = true;
        P.mot[0] = 0;
    }
}

// ---------------------------------------------------------------------------
// Ajouter des coups au micro

static void dire_mot(const char *mot)
{
    snprintf(P.mot, sizeof(P.mot), "%s", mot);
}

// La fin de ce que joue le kit, en trames de la prise : END (au bout : toute la
// prise, sans l'arrondi aux centièmes).
static uint32_t fin_de_la_prise(void)
{
    uint32_t nb = 0;
    prise_gardee(&nb);
    if (son_valeur(R_REC_END) >= son_max(son(), R_REC_END))
        return nb;
    const uint64_t fin = (uint64_t)son_valeur(R_REC_END) * prise_freq() / 100;
    return fin < nb ? (uint32_t)fin : nb;
}

static void rendre_tampon(void)
{
    free(P.tampon);
    P.tampon = NULL;
}

// Le micro se ferme, le Lab se fait entendre, la page revient à ses pads.
static void reposer(const char *mot)
{
    micro_fermer();
    if (labo_est_muet())
    {
        labo_silence();
        labo_muet(false);
    }
    P.etat = ETAT_REPOS;
    dire_mot(mot);
    haut_vue("decoupe");
}

static void abandonner(const char *mot)
{
    reposer(mot);
    rendre_tampon();
}

static void ouvrir_micro(void)
{
    const uint32_t dispo_max = prise_gardee_max();
    if (!kit_nb_coups())
    {
        dire_mot("THE TAKE IS NOT HERE");
        return;
    }
    if (historique_ecoute_depart())
    {
        dire_mot("RELEASE X FIRST");
        return;
    }
    if (son_valeur(R_REC_REVERSE))          // à l'envers, l'ajout passerait devant
    {
        dire_mot("TURN REVERSE OFF FIRST");
        return;
    }
    if (kit_nb_coups() >= TRANCHES_MAX)
    {
        dire_mot("16 HITS AT MOST");
        return;
    }
    const uint32_t fin = fin_de_la_prise();
    const uint32_t dispo = dispo_max > fin ? dispo_max - fin : 0;
    uint32_t longueur = (uint32_t)loi_micro_s(son_valeur(R_MICRO_LENGTH)) * prise_freq();
    longueur = longueur < dispo ? longueur : dispo;
    if (longueur < prise_freq() / 10)
    {
        dire_mot("THE KIT IS FULL");
        return;
    }
    P.tampon = malloc((longueur + prise_avant()) * sizeof(int16_t));
    if (!P.tampon)
    {
        dire_mot("NO MEMORY LEFT");
        return;
    }
    lacher();
    phrase_arreter();
    labo_muet(true);
    micro_fermer();                 // tout repart de zéro, s'il était ouvert
    if (!micro_ouvrir())
    {
        rendre_tampon();
        reposer("NO MICROPHONE");
        return;
    }
    micro_regler_gain(son_valeur(R_MICRO_GAIN));
    P.longueur = longueur;
    P.arme = false;                 // armé une fois le micro posé : un premier coup se perdrait avant
    P.etat = ETAT_PREND;
    P.mot[0] = 0;
    haut_vue("prise");
}

// STOP, ou pleine : la traiter, une étape par image.
static void finir(void)
{
    micro_arreter();
    const capture_t *c = micro_capture();
    if (c->etat != CAPTURE_FINIE || c->nb < prise_freq() / 10)
    {
        abandonner("NOTHING WAS RECORDED");
        return;
    }
    const uint32_t nb = c->nb;
    micro_fermer();
    P.etat = ETAT_TRAITE;
    prise_commencer(&prise, P.tampon, nb, DEPART_SON);
}

// Les coups d'avant gardent leurs bords, les neufs commencent où la prise s'est
// ajoutée puis à ses attaques : CUTS Hand, chaque coupe posée. « avant » coups
// (bords), « fin » : où commence l'ajout.
static void couper(const uint32_t *bords, int avant, uint32_t fin)
{
    uint32_t voulus[TRANCHES_MAX], tous[TRANCHES_MAX + 1];
    int total = 0;
    for (int k = 0; k < avant; k++)
        voulus[total++] = bords[k];
    voulus[total++] = fin;
    const int n = prise_decouper(SLICE_HITS, TRANCHES_MAX, tous);
    for (int k = 1; k < n && total < TRANCHES_MAX; k++)
        if (tous[k] > fin + prise_freq() / 20)
            voulus[total++] = tous[k];
    son_t s = *son();
    son_ecrire(&s, R_SLICE_COUNT, total);
    son_ecrire(&s, R_KIT_CUTS, 2);      // Hand
    son_remettre(&s);
    if (prise_tranches(tous) != total)
    {
        // Moins d'attaques que de coups : partir de parts égales, où le nombre y
        // est à coup sûr. Le type se dit alors : il ne se déduit plus des coupes.
        s = *son();
        son_ecrire(&s, R_SLICE_MODE, SLICE_EQUAL);
        son_ecrire(&s, R_TYPE, TYPE_KIT);
        son_remettre(&s);
    }
    // Deux passes : une coupe ne passe pas ses voisines.
    for (int k = 1; k < total; k++)
        prise_coupe_poser(k, voulus[k]);
    for (int k = total - 1; k > 0; k--)
        prise_coupe_poser(k, voulus[k]);
    // Tout tombait déjà juste : rien ne s'est gardé « à la main ». Le faire.
    if (total > 1 && !prise_coupes_retouchees())
    {
        prise_coupe_poser(1, voulus[1] + 1);
        prise_coupe_poser(1, voulus[1]);
    }
}

static const char *ajouter(const int16_t *neuf, uint32_t nb)
{
    uint32_t anciennes = 0;
    const int16_t *pcm = prise_gardee(&anciennes);
    const uint32_t fin = fin_de_la_prise(), max = prise_gardee_max();
    uint32_t bords[TRANCHES_MAX + 1];
    const int avant = prise_tranches(bords);
    if (!pcm || !avant || fin >= max)
        return "THE KIT IS FULL";
    nb = nb < max - fin ? nb : max - fin;
    int16_t *tout = malloc((size_t)(fin + nb) * sizeof(int16_t));
    if (!tout)
        return "NO MEMORY LEFT";
    memcpy(tout, pcm, (size_t)fin * sizeof(int16_t));
    memcpy(tout + fin, neuf, (size_t)nb * sizeof(int16_t));
    const bool ouvert = historique_outil_debut();
    const bool remplacee = ouvert && prise_remplacer(tout, fin + nb);
    free(tout);
    if (!remplacee)
        return ouvert ? "NO MEMORY LEFT" : "NOT NOW";
    son_t s = *son();
    son_ecrire(&s, R_REC_END, son_max(&s, R_REC_END));
    son_remettre(&s);
    couper(bords, avant, fin);
    historique_outil_fin("ADD HITS");
    son_marquer(true);
    return "";
}

static void traitee(void)
{
    const int avant = kit_nb_coups();
    const char *mot = "ONLY NOISE CAME IN";
    reposer("");
    if (!prise.vide)
        mot = ajouter(P.tampon + prise.debut, prise.fin - prise.debut);
    rendre_tampon();
    const int apres = kit_nb_coups();
    if (!mot[0] && apres > avant)
    {
        snprintf(P.mot, sizeof(P.mot), "%d HIT%s ADDED", apres - avant, apres - avant > 1 ? "S" : "");
        choisir(avant);
    }
    else
        dire_mot(mot);
}

// ---------------------------------------------------------------------------
// Le dessin

static uint32_t sig_pad(int i, int coups)
{
    const bool la = i < coups;
    uint32_t g = sig(sig(sig(0x50414421u, (uint32_t)(la + 2 * (i == P.choisi))), (uint32_t)i), (uint32_t)nb_pads());
    if (!la)
        return g;
    g = sig(g, (uint32_t)kit_note(i));
    for (int c = 0; c < ONDE_COLONNES; c++)
        g = sig(g, P.onde[i][c]);
    return g;
}

static void dessiner_pad(int i, int coups)
{
    int x, y, h;
    place(i, &x, &y, &h);
    const bool la = i < coups, tenu = i == P.choisi, petit = h < 40;
    k_cible(CIBLE_TOUCHE, i, x, y, PAD_L, h);
    if (!k_zone(K_CLE(1 + i), sig_pad(i, coups)))
        return;
    k_effacer(x, y, PAD_L, h);
    if (!la)
    {
        d_cadre(x, y, PAD_L, h, 4, tenu ? K_BLANC : K_FILET);
        k_texte_centre(x, y + h / 2 - 5, PAD_L, F_FORTE, K_MARQUE, "+");
        return;
    }
    if (tenu)
        d_arrondi(x, y, PAD_L, h, 4, K_BLANC);
    else
        d_cadre(x, y, PAD_L, h, 4, K_MARQUE);
    char num[12], note[8];
    snprintf(num, sizeof(num), "%d", i + 1);
    texte_note(kit_note(i), note);
    k_texte(x + 5, y + (petit ? 3 : 4), F_FORTE, tenu ? K_NOIR : K_BLANC, num);
    k_texte_droite(x + PAD_L - 5, y + (petit ? 4 : 6), F_CAP, tenu ? K_NOIR : K_SECOND, note);
    const int haute = petit ? 9 : 18, milieu = y + h - 4 - haute / 2;
    for (int c = 0; c < ONDE_COLONNES; c++)
    {
        const int v = P.onde[i][c] * haute / 255;
        d_rect(x + 5 + c, milieu - v / 2, 1, v + 1, tenu ? K_NOIR : K_TEXTE);
    }
}

static const char *ligne_du_bas(void)
{
    const capture_t *c = micro_capture();
    switch (P.etat)
    {
        case ETAT_TAPE: return "TAP THE PADS: IT LOOPS";
        case ETAT_TRAITE: return "READING THE TAKE";
        case ETAT_PREND:
            if (!P.arme)
                return "THE MICROPHONE OPENS";
            return c->etat == CAPTURE_ATTEND ? "WAITING FOR THE FIRST SOUND" : "RECORDING";
        default: return P.mot[0] ? P.mot : "HIGHER ON A PAD IS LOUDER";
    }
}

static void dessiner(void)
{
    const int coups = kit_nb_coups();
    for (int i = 0; i < nb_pads(); i++)
        dessiner_pad(i, coups);
    const char *mot = ligne_du_bas();
    if (k_zone(K_CLE(30), sig_texte(0x4D4F5421u, mot)))
    {
        k_effacer(0, MOT_Y - 2, ENREG_X - 4, 13);
        k_texte(MARGE, MOT_Y, F_CAP, K_SECOND, mot);
    }
    const bool enregistre = P.etat == ETAT_TAPE || P.etat == ETAT_PREND;
    k_bouton(B_ENREGISTRER, ENREG_X, ENREG_Y, ENREG_L, ENREG_H, enregistre ? "STOP" : "RECORD",
             !coups || P.etat == ETAT_TRAITE ? BOUTON_POINTILLE : BOUTON_PLEIN);
    // La croix sur RECORD : un cadre autour.
    if (k_zone(K_CLE(31), 1 + P.bouton))
        d_cadre(ENREG_X - 2, ENREG_Y - 2, ENREG_L + 4, ENREG_H + 4, 4, P.bouton ? K_BLANC : K_NOIR);
}

static void dire(void)
{
    const int coups = kit_nb_coups(), i = P.choisi;
    char nom[12], note[8] = "–";
    snprintf(nom, sizeof(nom), "PAD %d", i + 1);
    if (i < coups)
        texte_note(kit_note(i), note);
    const char *l1, *l2, *l3;
    if (P.etat == ETAT_PREND || P.etat == ETAT_TRAITE)
    {
        strcpy(note, "REC");
        l1 = "Hit once or more, then";
        l2 = "STOP: the new hits join";
        l3 = "the kit.";
    }
    else if (P.etat == ETAT_TAPE)
    {
        l1 = "Tap the pads: it loops";
        l2 = "as YOURS. STOP keeps it.";
        l3 = "";
    }
    else if (i >= coups && coups)
    {
        l1 = "Empty. Tap it, or A:";
        l2 = "the microphone opens,";
        l3 = "its hits join the kit.";
    }
    else
    {
        l1 = "RECORD: tap a beat. It";
        l2 = "loops as YOURS, in BEAT.";
        l3 = "Empty pads: record more.";
    }
    haut_dire(nom, note, "", l1, l2, l3, -1);
}

// ---------------------------------------------------------------------------
// Les gestes

// Un appui sur RECORD, ou A.
static void appuyer_bouton(void)
{
    if (P.etat == ETAT_PREND)
        finir();
    else
        basculer_enregistrement();
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_TOUCHE && s->id < nb_pads())
    {
        if (P.etat != ETAT_REPOS && P.etat != ETAT_TAPE)
            return;
        const bool vide = s->id >= kit_nb_coups();
        if (s->phase == STYLET_POSE)
        {
            choisir(s->id);
            if (!vide)
                frapper(s->id, velocite_en(s->id, s->y));
        }
        else if (s->phase == STYLET_LEVE && s->dedans && vide)
        {
            if (P.etat == ETAT_TAPE)
                P.etat = ETAT_REPOS;
            ouvrir_micro();
        }
    }
    else if (k_appui(s, CIBLE_BOUTON, B_ENREGISTRER))
        appuyer_bouton();
}

// La croix, sur les pads puis RECORD.
static void croix(uint32_t k)
{
    const int n = nb_pads();
    if (P.bouton)
    {
        if (k & KEY_UP)
            P.bouton = false;
        return;
    }
    int i = P.choisi < n ? P.choisi : 0;
    if (k & KEY_LEFT)
        i = (i + n - 1) % n;
    if (k & KEY_RIGHT)
        i = (i + 1) % n;
    if (k & KEY_UP)
        i = i >= 4 ? i - 4 : i;
    if (k & KEY_DOWN)
    {
        if (i + 4 >= n)
        {
            P.bouton = true;
            return;
        }
        i += 4;
    }
    choisir(i);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    const uint32_t a_nous = (appuyees | tenues | lachees) & KEY_A;
    const uint32_t c = appuyees & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (P.etat == ETAT_PREND || P.etat == ETAT_TRAITE)
    {
        // Pendant la prise, A arrête, B abandonne.
        if (appuyees & KEY_B)
            abandonner("");
        else if ((appuyees & KEY_A) && P.etat == ETAT_PREND)
            finir();
        return a_nous | c | (appuyees & KEY_B);
    }
    if (c)
        croix(c);
    if (appuyees & KEY_A)
    {
        if (P.bouton)
            appuyer_bouton();
        else if (P.choisi < kit_nb_coups())
        {
            choisir(P.choisi);
            frapper(P.choisi, son_valeur(R_PLAY_VELOCITY));
        }
        else
        {
            P.etat = ETAT_REPOS;
            ouvrir_micro();
        }
    }
    return a_nous | c;
}

// La forme du pad suivant, quand la prise a changé.
static void formes(void)
{
    const int coups = kit_nb_coups();
    if (P.version != prise_version() || P.coups != coups)
    {
        P.version = prise_version();
        P.coups = coups;
        P.prochain = 0;
        memset(P.onde, 0, sizeof(P.onde));
    }
    if (P.prochain >= coups)
        return;
    const sample_t *s = prise_cuite();
    const sample_zone_t *z = &s->zones[P.prochain];
    for (int c = 0; c < ONDE_COLONNES; c++)
    {
        const uint32_t de = (uint32_t)((uint64_t)z->tete * (uint32_t)c / ONDE_COLONNES);
        const uint32_t a = (uint32_t)((uint64_t)z->tete * (uint32_t)(c + 1) / ONDE_COLONNES);
        int crete = 0;
        for (uint32_t i = de; i < a; i++)
        {
            const int v = z->ech[i * s->canaux];
            crete = v > crete ? v : -v > crete ? -v : crete;
        }
        P.onde[P.prochain][c] = (uint8_t)(crete >> 7 > 255 ? 255 : crete >> 7);
    }
    P.prochain++;
}

static void tache(void)
{
    if (P.etat == ETAT_PREND)
    {
        // Le bouton de lecture : la phrase ne s'entendrait pas, et elle
        // reprendrait toute seule au retour du son.
        if (phrase_joue())
        {
            phrase_arreter();
            labo_silence();
        }
        micro_avancer();
        if (!P.arme && capture_prete(micro_capture()))
        {
            P.arme = true;
            micro_prendre(P.tampon, P.longueur, DEPART_SON);
        }
        if (micro_capture()->etat == CAPTURE_FINIE)
            finir();
    }
    else if (P.etat == ETAT_TRAITE && !prise_avancer(&prise))
        traitee();
    // La lecture arrêtée (START) finit l'enregistrement d'un motif.
    else if (P.etat == ETAT_TAPE && !P.premier && !phrase_joue())
        P.etat = ETAT_REPOS;
    if (P.choisi >= nb_pads())
        P.choisi = 0;
    formes();
    vue_decoupe_choisir(P.choisi < kit_nb_coups() ? P.choisi : -1);
    dire();
}

static void ouvrir(void)
{
    const int n = kit_nb_coups();
    P.etat = ETAT_REPOS;
    P.choisi = (uint8_t)borner(son_valeur(R_KIT_HIT), 0, n > 0 ? n - 1 : 0);
    P.bouton = false;
    P.choix_a_reporter = false;
    P.tenus_hold = 0;
    P.mot[0] = 0;
    P.coups = -1;
    vue_decoupe_choisir(P.choisi < n ? P.choisi : -1);
}

static void fermer(void)
{
    if (P.etat == ETAT_PREND || P.etat == ETAT_TRAITE)
        abandonner("");
    P.etat = ETAT_REPOS;
    lacher();
    // La prise n'a pas bougé depuis : le coup choisi devient HIT (BEAT le suit).
    if (P.choix_a_reporter && P.version_choix == prise_version() && P.choisi < kit_nb_coups())
        son_regler(R_KIT_HIT, P.choisi);
    P.choix_a_reporter = false;
}

static const page_t PAGE_ =
{
    .nom = "play_pads",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "PADS",
    .source = POUR(TYPE_KIT),
    .module = MODULE_AUCUN,
    .vue = "decoupe",
    .quoi = { "One pad for each hit.", "RECORD keeps the", "beat you tap." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
