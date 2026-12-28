// TakoTakt avec la pieuvre : l'interface (les deux écrans, les touches, l'écran tactile).
//
// Celle de TakoTakt DS (../../../source/ds/ui.c), copiée le 28 décembre 2026 et découpée, une page par fichier : mêmes pages, mêmes
// places, mêmes gestes, mêmes touches ; le dessin seul change, page après page (PLAN.md). La carte de ce dossier et la marche à suivre
// pour refaire une page : ../../CLAUDE.md.
//
// Deux modes, que la gâchette R échange : Compo, l'atelier (Pas, Accords, Son, Réglages), et Live, la scène (Jouer, Scènes, Gestes,
// Mixage). L'écran du haut : la ligne d'état, un dessin, une bande, le pied (haut.h). En bas, la page et la barre d'onglets.
//
// Chaque image refait la liste des éléments de la page (la croix, A et l'écran tactile s'en servent) ; un élément ne se redessine
// que si ce qu'il montre a changé.
//
//   Croix            aller d'un élément à l'autre (au bord d'une page de pas : la page voisine)
//   A                activer (allumer un pas, choisir, appuyer)
//   A tenu + croix   régler : ← → ±1, ↑ ↓ ±10 (sur un pas : la note)
//   B                éteindre le pas ; retour
//   X                couper la piste       Y   écouter
//   R                Compo ⇄ Live ; tenu : l'autre mode, le temps de le tenir
//   L                onglet suivant (au relâcher)      SELECT  piste suivante
//   L tenu + toucher l'autre geste : une piste ou un fût se coupe ou se rétablit à la mesure suivante (Live : un pad, une tranche,
//                    Revenir, tout de suite plutôt qu'à la mesure)
//   START            lecture / arrêt (Live : la scène choisie ; l'arrêt à la mesure)
//
// En Live, ← rejoue la scène et → passe à la suivante ; Y, X et B tenus font Break, Roulement et Écho.

#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#include <nds.h>

#include "../../../source/coeur/batterie.h"
#include "../../../source/coeur/sequenceur.h"
#include "../../../source/coeur/synthe.h"
#include "../../../source/ds/autre_jeu.h"
#include "../../../source/ds/samples.h"
#include "../../../source/ds/ui.h"
#include "../../../source/ds/ui_ids.h"      // les champs, les boutons, la vue du miroir : ceux de l'autre interface
#include "../dessins/dessins.h"
#include "../dessins/pas.h"
#include "../dessins/kaleidoscope.h"
#include "../dessins/roue.h"
#include "../dessins/son.h"
#include "../dessins/tenus.h"
#include "../moments/moments.h"
#include "../outils/outils.h"
#include "cadence.h"
#include "dessin.h"
#include "lfo_vivant.h"
#include "textes.h"

// L'interface est UN programme en plusieurs fichiers : une fiche de PLAN.md, ses fichiers. Tout y est « static » (le
// compilateur dit ce qui ne sert plus) et se voit de partout ; ce qui est appelé plus haut que sa place est déclaré dans
// declarations.h.
#include "base.h"
#include "declarations.h"
#include "champs.h"
#include "elements.h"
#include "onglets.h"
#include "sons.h"
#include "musique.h"
#include "haut.h"
#include "passages.h"
#include "live.h"
#include "connexion.h"
#include "accueil.h"
#include "page_pas.h"
#include "page_accords.h"
#include "page_son.h"
#include "page_son_env.h"
#include "page_sons.h"
#include "page_futs.h"
#include "page_sample.h"
#include "page_lecture.h"
#include "page_midi.h"
#include "page_groupe.h"
#include "page_projet.h"
#include "page_clavier.h"
#include "page_jouer.h"
#include "page_tenir.h"
#include "lot_grain.h"
#include "lot_nuage.h"
#include "lot_futs.h"
#include "lot_sequence.h"
#include "../../../source/ds/ui_rendus.h"      // pas sur la DS : l'autre interface en est seule maîtresse
#include "lot_sons.h"
#include "gestes.h"
#include "miroir.h"

static void page_reglages(void)
{
    sections();
    switch (U.section)
    {
        case SECTION_LECTURE: reglages_lecture(); break;
        case SECTION_PISTES: reglages_pistes(); break;
        case SECTION_MIDI: reglages_midi(); break;
        case SECTION_ECRAN: reglages_ecran(); break;
        case SECTION_ENSEMBLE: reglages_ensemble(); break;
        case SECTION_RENDUS: rendus_dessiner(); break;      // de 25 à 161 (ui_rendus.h)
        default: reglages_projet(); break;
    }
}

// En haut, chaque page de Réglages et chaque onglet de Live a la sienne, dans son fichier : le dessin et sa bande.
static void haut_reglages(void)
{
    if (U.page == PAGE_CLAVIER)
        haut_clavier();
    else if (U.page == PAGE_WIFI)
        haut_wifi();
    else
        switch (U.section)
        {
            case SECTION_LECTURE: haut_lecture(); break;
            case SECTION_PISTES: haut_pistes(); break;
            case SECTION_MIDI: haut_midi(); break;
            case SECTION_PROJET: haut_projet(); break;
            case SECTION_ECRAN: haut_ecran(); break;
            case SECTION_ENSEMBLE: haut_groupe(); break;
            default: haut_lecture(); break;     // (les rendus : pas sur la DS)
        }
}

static void haut_du_live(void)
{
    if (U.page == PAGE_CLAVIER)
        haut_clavier();
    else if (U.page == PAGE_GESTES)
        haut_gestes();
    else
        haut_live();
}

// Quel écran du haut on montre : un autre, et il repart d'un écran vide.
static int quel_haut(void)
{
    if (U.page == PAGE_CLAVIER || U.page == PAGE_GESTES)
        return U.page;
    return live() ? PAGE_JOUER : U.page == PAGE_REGLAGES ? 32 + U.section : U.page == PAGE_SON ? 64 + quel_son() : U.page;
}

// Appelé entre deux panneaux : le tampon du son est rempli même quand un
// écran entier est à redessiner.
void (*ui_entre_deux)(void);

static void entre_deux(void)
{
    if (ui_entre_deux)
        ui_entre_deux();
}

// La bande de la page. (Son, Réglages et Live d'avant leur fiche n'en ont pas : leur ancien dessin prend sa place.)
static void bande(void)
{
    if (live())
        bande_live();
    else if (U.page == PAGE_PAS || U.page == PAGE_ACCORDS)
        bande_progression();
    else if (U.page == PAGE_SON)
        bande_du_son();
    else if (U.page == PAGE_WIFI || (U.page == PAGE_REGLAGES && U.section == SECTION_MIDI))
        bande_midi();
    else
        bande_morceau();
}

static void dessiner_haut(void)
{
    dessin_ecran(HAUT);
    if (U.accueil > 0)
    {
        haut_accueil();
        return;
    }
    barre_etat();
    entre_deux();
    // Le dessin de la page et sa bande ; ou le moment qui passe, et la bande.
    if (haut_moment())
        bande();
    else if (live())
        haut_du_live();
    else
        switch (U.page)
        {
            case PAGE_PAS: haut_piste(); bande(); break;
            case PAGE_ACCORDS: haut_accords(); bande(); break;
            case PAGE_SON: haut_son(); break;
            default: haut_reglages(); break;
        }
    entre_deux();
    pied();
}

// Économie : le Wi-Fi et la session MIDI ne servent que si le projet se sert
// du MIDI (une piste qui y sort, l'horloge externe, ou l'horloge envoyée au
// Mac). Sans besoin pendant 10 s, la session se ferme et la DS se déconnecte ;
// le besoin revenu, la DS se reconnecte comme au démarrage. Jamais pendant
// qu'on règle le Wi-Fi ou la session.
#define VEILLE_IMAGES 600       // 10 s

static bool besoin_midi(void)
{
    // L'ensemble par la box passe par le Wi-Fi, l'envoi à l'Atelier aussi.
    if (C->wifi_fixe || P->horloge || P->envoi_horloge || ensemble_par_box() || atelier_occupe())
        return true;
    for (int t = 0; t < NB_PISTES; t++)
        if (P->pistes[t].sortie & SORTIE_MIDI)
            return true;
    return (P->batterie.sortie & SORTIE_MIDI) != 0;
}

static void economie(void)
{
    // La radio sert à l'ensemble (sans box) : ni Wi-Fi à rallumer, ni veille.
    if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
    {
        U.sans_besoin = 0;
        return;
    }
    int e = reseau_etat();
    if (besoin_midi())
    {
        U.sans_besoin = 0;
        if (C->automatique && C->wifi && (e == WIFI_ETEINT || e == WIFI_VEILLE))
        {
            reseau_demarrer(C);
            if (e == WIFI_VEILLE)
                ui_message("Wi-Fi rallumé : le projet se sert du MIDI");
        }
        return;
    }
    bool reglage = U.page == PAGE_WIFI
                   || (U.page == PAGE_REGLAGES && (U.section == SECTION_MIDI || U.section == SECTION_ENSEMBLE));
    if ((e != WIFI_CONNECTE && e != WIFI_CONNEXION) || reglage)
    {
        U.sans_besoin = 0;
        return;
    }
    if (++U.sans_besoin >= VEILLE_IMAGES)
    {
        U.sans_besoin = 0;
        reseau_veille();
        message(MSG_ATTENTE, "Wi-Fi en veille : rien n'est en MIDI");
    }
}

// Son ici éteint (Réglages › Ensemble, le chef par la box) : tant qu'un
// miroir le suit (pas la box, sourde), le son ne se calcule que chez lui ;
// cette DS se tait (ses
// notes, ses décisions et son heure ne changent pas). Sans miroir, ou le
// dernier parti, elle rejoue. Écrit à chaque image.
static void son_ailleurs(void)
{
#if defined(MESURE) && MESURE == 3
    // make MESURE=3 : la démo comme si un miroir la jouait.
    synthe_muet(true);
#else
    synthe_muet(C->muet_miroir && ens_nb_miroirs_sonores(ensemble()) > 0);
#endif
}

// Les samples que nomme le projet, relus dès qu'il change ; ce qui manque se
// dit (au démarrage, une fois le logo passé).
static void accorder_samples(void)
{
    U.sans_sample |= samples_accorder(P);
    if (!U.sans_sample || U.accueil > 0)
        return;
    int t = __builtin_ctz(U.sans_sample), etat = samples_etat(t);
    if (U.sans_sample & (U.sans_sample - 1))
        message(MSG_ALERTE, "%d pistes sans leur sample", __builtin_popcount(U.sans_sample));
    else if (etat > SAMPLE_PRET)
        message(MSG_ALERTE, "%s : sample %s", NOMS_PISTES[t],
                etat == SAMPLE_ABSENT ? "absent de la carte" : etat == SAMPLE_LOURD ? "trop lourd" : "illisible");
    U.sans_sample = 0;
}

#if defined(MESURE_PAGE) && MESURE_PAGE == 9
// make MESURE=2 PAGE=9 : la ROM se promène seule sur toutes les pages, pendant que la démo joue, puis ouvre un projet de la carte
// (CARTE=<dossier> outils/mesurer.sh …), l'enregistre, et recommence avec lui ; au tour d'après, le projet suivant. Chaque étape s'écrit au
// journal de l'émulateur, et chaque minute de la DS : ce que la charge a fait de pire, et les décrochages (outils/promenade.sh).
static void promener(void)
{
    static int images, etape, pire;
    const int par = 25;                 // images par étape
    pire = maxi(pire, images > 600 ? charge_totale() : 0);
    if (images && images % 3600 == 0)
        fprintf(stderr, "Minute %d : au pire %d, %u decrochages\n", images / 3600, pire, (unsigned)audio_decrochages());
    if (++images % par)
        return;
    const int e = etape % 40, tour = etape / 40;
    etape++;
    char quoi[40] = "";
    if (e < 10)
    {
        U.mode = MODE_COMPO;
        changer_page(PAGE_PAS);
        U.piste = e / 2;
        U.onglet_pas = e & 1;
        snprintf(quoi, sizeof(quoi), "pas, piste %d, onglet %d", e / 2, e & 1);
    }
    else if (e < 12)
    {
        changer_page(PAGE_ACCORDS);
        U.ton_ouvert = e & 1;
        snprintf(quoi, sizeof(quoi), "accords %d", e & 1);
    }
    else if (e < 25)
    {
        static const uint8_t G[13][2] = { { 0, 0 }, { 1, 0 }, { 2, 0 }, { 2, 1 }, { 2, 2 }, { 3, 0 }, { 3, 1 }, { 4, 0 }, { 4, 1 }, { 5, 0 }, { 0, 0 }, { 0, 0 }, { 0, 0 } };
        changer_page(PAGE_SON);
        U.piste = e == 24 ? PISTE_BATTERIE : (e & 3);
        U.groupe = G[e - 12][0];
        if (U.groupe < NB_GROUPES)
            U.sous[U.groupe] = G[e - 12][1];
        U.sons_ouverts = e == 22 || e == 23;
        U.page_sons = e == 23 ? nb_pages_sons() - 1 : 0;
        snprintf(quoi, sizeof(quoi), "son, groupe %d.%d%s", G[e - 12][0], G[e - 12][1], U.sons_ouverts ? ", les sons" : "");
    }
    else if (e < 25 + NB_SECTIONS)
    {
        U.sons_ouverts = false;
        changer_page(PAGE_REGLAGES);
        U.section = e - 25;
        snprintf(quoi, sizeof(quoi), "section %d", U.section);
    }
    else if (e == 31 || e == 32)
    {
        if (e == 31)
            changer_page(PAGE_WIFI);
        else
            ouvrir_clavier(B_ENREG_SOUS);
        snprintf(quoi, sizeof(quoi), e == 31 ? "reseaux" : "clavier");
    }
    else if (e < 37)
    {
        U.mode = MODE_LIVE;
        changer_page(PAGE_JOUER + e - 33);
        snprintf(quoi, sizeof(quoi), "live %d", e - 33);
    }
    else if (e == 37)
    {
        U.mode = MODE_COMPO;
        U.section = SECTION_PROJET;
        changer_page(PAGE_REGLAGES);
        snprintf(quoi, sizeof(quoi), "les projets");
    }
    else if (e == 38)
    {
        fprintf(stderr, "Promenade : %d projets sur la carte\n", U.nb_liste);
        if (U.nb_liste)
        {
            strcpy(U.choix, liste_projets[tour % U.nb_liste].fichier);
            appuyer(B_CHARGER);
            appuyer(B_CHARGER);
            seq_lecture();
        }
        snprintf(quoi, sizeof(quoi), "ouvert : %s", P->nom);
    }
    else
    {
        const uint32_t t = horloge_ms();
        if (P->nom[0] && tour < U.nb_liste)
            appuyer(B_ENREGISTRER);
        snprintf(quoi, sizeof(quoi), "enregistre, %u ms", (unsigned)(horloge_ms() - t));
    }
    // (Sans « % » : melonDS y chercherait une variable.)
    fprintf(stderr, "Promenade : %s ; charge %d, %u decrochages\n", quoi, charge_totale(), (unsigned)audio_decrochages());
}
#endif

void ui_tache(void)
{
    scanKeys();
    uint32_t appuye = keysDown(), lache = keysUp(), tenu = keysHeld(), rep = keysDownRepeat();

    if (U.message_images > 0)
        U.message_images--;
    if (U.accueil > 0)
        U.accueil--;
    accorder_samples();
    lots_tache(TACHE_DEBUT);
    economie();
    uint8_t ip_mac[4];
    int port_mac;
    if (reseau_mac_invite(ip_mac, &port_mac)
        && (memcmp(ip_mac, C->ip, 4) != 0 || port_mac != C->port))
    {
        memcpy(C->ip, ip_mac, 4);
        C->port = (uint16_t)port_mac;
        sauver_config();
        ui_message("Mac : %u.%u.%u.%u", (unsigned)ip_mac[0], (unsigned)ip_mac[1], (unsigned)ip_mac[2],
                   (unsigned)ip_mac[3]);
    }
    if (U.page == PAGE_REGLAGES || U.page == PAGE_WIFI)
    {
        if (U.releve_images-- <= 0 || CX.etat_wifi != reseau_etat() || CX.etat_rtp != reseau_rtp()->etat
            || CX.etat_ens != ensemble_etat() || CX.nb_ens != ens_nb_membres(ensemble()))
        {
            relever_connexion();
            U.releve_images = 11;
        }
    }
    else
        U.releve_images = 0;
    if (U.confirmer_images > 0)
        U.confirmer_images--;
    son_ailleurs();
    // Le miroir montre l'écran du chef : ses touches ne font rien.
    if (seq_role() == ENS_MIROIR)
    {
        tache_miroir(appuye, tenu);
        return;
    }
    U.l_tenu = (tenu & KEY_L) != 0;
    messages_envoi();
    messages_atelier();
    // On part au Lab : plus rien ne se touche.
    if (U.depart_images)
    {
        U.touche = -1;
        U.a_tenu = false;
        if (--U.depart_images == 0)
            partir_au_lab();
        return;
    }

    if (seq_role() == ENS_MEMBRE)
        U.accord = borner(U.accord, 0, P->nb_accords - 1);
    if (appuye & KEY_START)
        lecture();
    if (appuye & KEY_SELECT)
    {
        seq_lacher_directes();
        U.note_y = -1;
        U.piste = (U.piste + 1) % (NB_PISTES + 1);
        page_du_son();
    }
    // L : l'onglet suivant au relâcher, s'il n'a pas servi (L tenu +
    // toucher : l'autre geste).
    if (appuye & KEY_L)
        U.epaule_utilisee = false;
    if ((lache & KEY_L) && !U.epaule_utilisee)
        onglet_suivant();
    // R : l'autre mode tout de suite ; tenu (ou l'écran touché pendant), on
    // y revient au relâcher.
    if (appuye & KEY_R)
    {
        U.r_images = 0;
        U.r_utilisee = false;
        basculer_mode();
    }
    else if ((tenu & KEY_R) && U.r_images >= 0)
    {
        U.r_images++;
    }
    if (lache & KEY_R)
    {
        if (U.r_images >= R_TENU_IMAGES || U.r_utilisee)
            basculer_mode();
        U.r_images = -1;
    }
    // En Live, X, Y et B tenus sont des gestes (plus bas).
    bool en_live = page_live(U.page);
    if ((appuye & KEY_X) && !en_live)
    {
        uint8_t *muet = muet_de(U.piste);
        *muet = !*muet;
        message(MSG_OK, "%s %s", NOMS_PISTES[U.piste], *muet ? "coupée" : "rétablie");
        if (*muet && !seq_joue())
            passer(CHUT, dire(NOMS_PISTES[U.piste]), NULL, 0);
    }
    if ((appuye & KEY_Y) && !en_live)
        touche_y(true);
    if (lache & KEY_Y)
        touche_y(false);
    if ((appuye & KEY_B) && !en_live)
    {
        int f = index_de(U.focus);
        if (U.page == PAGE_WIFI)
            changer_page(PAGE_REGLAGES);
        else if (U.page == PAGE_CLAVIER)
            appuyer(B_CLAVIER_ANNULER);
        else if (U.page == PAGE_SON && vue_ouverte())
            *vue_des_sons() = false;
        else if (f >= 0 && W[f].genre == W_PAS)
            pas_de(rang_du_pas(W[f].id))->on = 0;
    }

    if (appuye & KEY_A)
    {
        U.a_tenu = true;
        U.a_utilise = false;
    }
    uint32_t dir = rep & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (dir)
    {
        int f = index_de(U.focus);
        if (U.a_tenu && (tenu & KEY_A) && f >= 0)
        {
            ajuster(&W[f], dir);
            U.a_utilise = true;
        }
        else if (en_live && (dir & (KEY_LEFT | KEY_RIGHT)))
        {
            // Live : ← rejoue la scène, → la suivante (sans répétition).
            if (appuye & KEY_RIGHT)
                suivante();
            else if (appuye & KEY_LEFT)
                rejouer();
        }
        else if (!passer_page(dir))
        {
            deplacer(dir);
        }
    }
    if (lache & KEY_A)
    {
        int f = index_de(U.focus);
        if (U.a_tenu && !U.a_utilise && f >= 0)
            activer(&W[f]);
        U.a_tenu = false;
    }

    tactile(appuye, tenu, lache);
    seq_piste_clavier(U.page == PAGE_ACCORDS ? PISTE_ACCORDS : U.piste);
    apprendre();

    // Live : les gestes tenus au doigt, ou par Y, X et B.
    en_live = page_live(U.page);
    // (Ceux du nuage, après eux : au doigt seulement.)
    bool g[NB_GESTES_TOUS] =
    {
        U.geste_doigt == GESTE_BREAK || (en_live && (tenu & KEY_Y)),
        U.geste_doigt == GESTE_ROULEMENT || (en_live && (tenu & KEY_X)),
        U.geste_doigt == GESTE_ECHO || (en_live && (tenu & KEY_B)),
    };
    for (int k = NB_GESTES; k < NB_GESTES_TOUS; k++)
        g[k] = U.geste_doigt == k;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        if (g[k] != U.geste[k])
        {
            U.geste[k] = g[k];
            geste(k, g[k]);
        }
    appliquer_gestes();
    // La fin du set (ou l'arrêt à la mesure) entendue : l'arrêt. Après la
    // fin du set, la première scène est choisie et se remet en place.
    if (seq_fini())
    {
        seq_arret();
        if (U.fin_du_set)
        {
            U.scene = 0;
            seq_scene(0, 1);
            message(MSG_OK, "Fin du set");
        }
        U.fin_du_set = false;
    }
    // La scène choisie suit celle qu'on entend.
    int sv = seq_scene_jouee();
    if (seq_joue() && sv != U.scene_vue)
        U.scene = scene_jouee();
    U.scene_vue = seq_joue() ? sv : -1;

    // La page vue reste dans la longueur de la piste choisie (une autre
    // piste, une longueur raccourcie). En lecture, elle suit la page qui
    // joue, sauf pendant qu'on touche l'écran ou qu'on tient A : un pas
    // qu'on règle ne change pas sous le stylet.
    if (page_vue() >= pages_choisies())
        voir_page(pages_choisies() - 1);
    // L'onglet Grain n'est qu'aux pistes à nuage.
    if (U.groupe == GROUPE_GRAIN && !onglet_grain())
        U.groupe = 0;
    int joue = seq_pas(U.piste);
    if (U.suivre && joue >= 0 && joue / NB_PAS != page_vue() && !(tenu & (KEY_TOUCH | KEY_A)))
        voir_page(joue / NB_PAS);

    // Les niveaux de sortie : la crête, qui retombe doucement.
    int cg, cd;
    synthe_cretes(&cg, &cd);
    U.ng = cg > U.ng ? cg : U.ng * 7 / 8;
    U.nd = cd > U.nd ? cd : U.nd * 7 / 8;
    U.focus_haut = U.focus;
    relever_musique();
    tache_passages();
    lots_tache(TACHE_FIN);
#if defined(MESURE_PAGE) && MESURE_PAGE == 9
    promener();
#endif
    // Ses miroirs montrent ce que montre l'écran (l'état se compare alors) ;
    // écrite dès qu'elle mène par la box, un miroir qui arrive l'a juste.
    if (ensemble_etat() == ENS_E_CHEF && ensemble_par_box())
    {
        vue_ecrire(ensemble()->vue);
        ensemble()->vue_n++;
    }
}

void ui_dessiner(int ecran)
{
    synthe_notes(U.notes);
    if (ecran == HAUT)
    {
        dessin_ecran(HAUT);
        // Une autre page : repartir d'un écran vide plutôt que dessiner deux
        // fois (Jouer, Scènes et Mixage ont le même en haut).
        const int haut = quel_haut();
        if (haut != U.page_haut)
        {
            zones_oublier(HAUT);
            cadence_oublier();
            U.page_haut = haut;
        }
        zones_debut();
        dessiner_haut();
        if (zones_changees())
        {
            zones_oublier(HAUT);
            zones_debut();
            dessiner_haut();
            zones_changees();
        }
        return;
    }

    dessin_ecran(BAS);
    // Une autre page, ou le message qui apparaît ou s'en va : tout redessiner.
    if (U.page != U.page_dessinee)
    {
        zones_oublier(BAS);
        U.page_dessinee = U.page;
    }

    for (int passe = 0; passe < 3; passe++)
    {
        zones_debut();
        nbW = 0;
        switch (U.page)
        {
            case PAGE_PAS: page_pas(); break;
            case PAGE_ACCORDS: page_accords(); break;
            case PAGE_SON: page_son(); break;
            case PAGE_REGLAGES: page_reglages(); break;
            case PAGE_CLAVIER: page_clavier(); break;
            case PAGE_JOUER: page_jouer(); break;
            case PAGE_SCENES: page_scenes(); break;
            case PAGE_GESTES: page_gestes(); break;
            case PAGE_MIXAGE: page_mixage(); break;
            default: page_wifi(); break;
        }
        entre_deux();
        barre_onglets();

        // D'autres éléments qu'au passage d'avant (groupe Osc/Filtre/Env/LFO,
        // piste, section) : tout redessiner.
        if (zones_changees())
        {
            zones_oublier(BAS);
            continue;
        }
        // Aucun élément choisi (page changée) : le premier utile, et on
        // redessine pour le montrer tout de suite. (En Live, rien : on y
        // touche, la croix y lance les scènes.)
        if (index_de(U.focus) < 0 && !page_live(U.page))
        {
            // De préférence le pas ou l'accord déjà choisi : changer de page ne
            // fait pas perdre la sélection.
            bool trouve = false;
            int prefere = U.page == PAGE_PAS ? index_de(cle(W_PAS, id_du_pas()))
                          : (U.page == PAGE_ACCORDS ? index_de(cle(W_ACCORD, U.accord)) : -1);
            if (prefere >= 0)
            {
                choisir(&W[prefere]);
                trouve = true;
            }
            for (int i = 0; i < nbW && !trouve; i++)
            {
                int g = W[i].genre;
                if (g == W_PAS || g == W_ACCORD || g == W_CHAMP || g == W_AP || g == W_PROJET || g == W_TOUCHE
                    || g == W_COULEUR)
                {
                    choisir(&W[i]);
                    trouve = true;
                }
            }
            if (trouve)
                continue;
        }
        break;
    }
}

void ui_carte_changee(void)
{
    if (est_miroir())
        return;         // un miroir montre la carte de son chef
    lister_sons(entre_deux);
    samples_oublier();  // ui_tache les relit
}

void ui_init(projet_t *projet, config_t *config)
{
    P = projet;
    C = config;
    palette_choisir(C->accent);
    synthe_processeur(config_processeur(C));
    memset(&U, 0, sizeof(U));
    U.focus = -1;
    U.touche = -1;
    U.accord_joue = -1;
    U.accueil = ACCUEIL_IMAGES;
    U.confirmer = -1;
    U.note_y = -1;
    U.page_dessinee = -1;
    U.page_haut = -1;
    U.octave_clavier = 2;
    U.suivre = true;
    strcpy(U.choix, config->fichier);
    U.mode = MODE_COMPO;
    U.page_autre = PAGE_JOUER;
    U.r_images = -1;
    U.scene_vue = -1;
    U.geste_doigt = -1;
    U.cibles = (1 << PISTE_ACCORDS) | (1 << PISTE_ARPEGE);
    U.accent_miroir = -1;
    memset(&DU_CHEF, 0, sizeof(DU_CHEF));
    memset(SU, 0, sizeof(SU));
    SV.su = false;
    oublier_musique();
    passage_fini();
    lister_sons(NULL);
    lots_tache(TACHE_INIT);
#ifdef MESURE
    U.page = PAGE_REGLAGES;     // la mesure du processeur, en haut
#ifdef MESURE_PAGE              // make MESURE=2 PAGE=… : une autre page
    static const uint8_t PAGES[6] = { PAGE_REGLAGES, PAGE_PAS, PAGE_SON, PAGE_SON, PAGE_ACCORDS, PAGE_JOUER };
    U.page = PAGES[MESURE_PAGE % 6];
    int groupe_mesure = GROUPE_FILTRE;
#if MESURE_PAGE >= 50                   // Son : 50 à 55 ses onglets, 60 à 65 leur deuxième sous-page, 72 PITCH ; 58 la vue des sons, 59 la batterie
    U.page = PAGE_SON;
    groupe_mesure = MESURE_PAGE % 10 <= GROUPE_PIANO ? MESURE_PAGE % 10 : 0;
    if (groupe_mesure < NB_GROUPES)
        U.sous[groupe_mesure] = MESURE_PAGE / 10 - 5;
    U.sons_ouverts = MESURE_PAGE == 58;
    U.piste = MESURE_PAGE == 59 ? PISTE_BATTERIE : 0;
#elif MESURE_PAGE >= 40                 // 40 Jouer, 41 Scènes, 42 Tenir, 43 Mixage
    U.page = PAGE_JOUER + MESURE_PAGE % 10;
#elif MESURE_PAGE == 36                 // les réseaux
    U.page = PAGE_WIFI;
#elif MESURE_PAGE >= 30                 // 30 à 35 : les sections de Réglages
    U.page = PAGE_REGLAGES;
    U.section = MESURE_PAGE % 10;
#elif MESURE_PAGE >= 20                 // 20 Accords, 21 la tonalité
    U.page = PAGE_ACCORDS;
    U.ton_ouvert = MESURE_PAGE % 10;
#elif MESURE_PAGE >= 10                 // 10 à 14 : la page Pas de chaque piste ; 15 à 19 : la piste entière
    U.page = PAGE_PAS;
    U.piste = MESURE_PAGE % 5;
    U.onglet_pas = MESURE_PAGE >= 15;
#endif
    U.mode = page_live(U.page) ? MODE_LIVE : MODE_COMPO;
    U.groupe = groupe_mesure;
#endif
#endif
    keysSetRepeat(20, 5);
}

#ifdef ESSAI_HOTE
// Pour le banc d'essai (essais/interface.c)
int ui_essai_page(void) { return U.page; }
const musique_t *ui_essai_musique(void) { return &MUSIQUE; }
int ui_essai_moment(void) { return MO.quel; }
int ui_essai_mode(void) { return U.mode; }
int ui_essai_scene(void) { return U.scene; }
int ui_essai_section(void) { return U.section; }
int ui_essai_groupe(void) { return U.groupe; }
int ui_essai_sous_page(void) { return U.groupe < NB_GROUPES ? U.sous[U.groupe] : 0; }
int ui_essai_sons(void) { return U.sons_ouverts || U.sons_fut ? U.page_sons : -1; }
const char *ui_essai_nom_son(int piste)
{
    const char *nom = nom_son_de(piste);
    return nom ? nom : "";
}
int ui_essai_octave_clavier(void) { return U.octave_clavier; }
int ui_essai_piste(void) { return U.piste; }
int ui_essai_fut(void) { return U.fut; }
int ui_essai_pas(void) { return U.pas; }
bool ui_essai_suivre(void) { return U.suivre; }
int ui_essai_accord(void) { return U.accord; }
int ui_essai_nb_elements(void) { return nbW; }
const char *ui_essai_message(void) { return U.message_images > 0 ? U.message : ""; }
const char *ui_essai_nom_edite(void) { return U.nom_edite; }
int ui_essai_nb_projets(void) { return U.nb_liste; }

void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h)
{
    const widget_t *w = &W[i];
    *genre = w->genre;
    *id = w->id;
    *x = w->x;
    *y = w->y;
    *l = w->l;
    *h = w->h;
}

bool ui_essai_centre(int genre, int id, int *x, int *y)
{
    for (int i = 0; i < nbW; i++)
    {
        if (W[i].genre == genre && W[i].id == id)
        {
            *x = W[i].x + W[i].l / 2;
            *y = W[i].y + W[i].h / 2;
            return true;
        }
    }
    return false;
}
#endif
