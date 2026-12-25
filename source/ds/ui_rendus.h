// TakoTakt DS : Réglages › Rendus : rendre, reprendre, l'écho granulaire (fiche E21 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, colonne par panneau_reglages,
// rack et rack_x, bouton, bouton_p, bascule, entete, zone, sous, tx…, message,
// appuyer, changer_page, ouvrir_clavier, est_miroir, sample_vu, donner_son…).
// ui.c n'appelle d'ici que les fonctions ci-dessous, déclarées dans son bloc
// « Les lots du sampler » : leurs signatures ne changent pas, et aucune ne
// manque (une fonction sans objet reste vide). Tout le reste est à toi :
// tes états (un « static struct » ici, pas dans U), tes fonctions.
//
// Ce qui t'est réservé (ui_ids.h) :
//   champs   F_RENDUS à F_RENDUS + 23
//   boutons  B_RENDUS à B_RENDUS + 23
//   décors   DECOR_LOT(LOT_RENDUS, 0 à 49)
//   la vue   VUE_RENDUS (32) octets
//   la section  W_SECTION, SECTION_RENDUS (U.section le vaut quand elle est choisie ; elle est déjà dans la vue)
//
// Ce que tout fragment fournit (rendus_…) :
//   rendus_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   rendus_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   rendus_lire(id)         sa valeur.
//   rendus_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   rendus_nom(id)          son nom, au-dessus de la valeur.
//   rendus_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   rendus_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   rendus_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   rendus_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   rendus_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   rendus_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   rendus_vue_ecrire(v), rendus_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_RENDUS, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_rendus de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_rendus.h.
//
// Ta place : une septième section des Réglages, « Rendus », après Ensemble. (Réglages › Projet et › Lecture sont
// pleines : tes trois lignes ont leur page, plutôt qu'une place prise à d'autres.)
//   rendus_section()       la section est-elle là ? (Une machine forte ; chez un miroir, ce que dit le chef.) Vrai :
//                          les sept sections se serrent dans le rail.
//   rendus_dessiner()      la section choisie : toute la page sous le rail, de y = 25 à 161. Trois lignes comme
//                          celles de Réglages › Lecture (un titre : entete(n, 4, 34, 248, "…", NULL, 0), puis un
//                          panneau de 30 de haut : rack(4, 38, 248, ids, 4) ; de même à 80 et 84, à 126 et 130) :
//                          rendre le morceau en WAV, reprendre dans le Lab, l'écho granulaire. Le numéro d'un
//                          titre est une clé de décor : passe 400 + LOT_RENDUS * 50 + n (celle de DECOR_LOT).
// Un bouton de 24 de haut au moins ; la barre d'un rendu en cours : un décor, redessiné quand sa signature change.

#include "rendu_projet.h"

// La page, ses trois lignes : RENDRE EN WAV (ce que fait le set, « Rendre » ;
// puis le fichier, son poids, « Partager »), REPRENDRE DANS LE LAB (quoi,
// combien de mesures, « Reprendre » : le fichier va dans takotakt/import/), et
// l'ÉCHO EN GRAINS (synthe_echo_grain, quatre octets du projet). La ligne dont le
// rendu est en cours montre sa barre, et « Annuler ».
enum { F_R_QUOI = F_RENDUS, F_R_MESURES, F_R_ECHO, F_R_FIN = F_R_ECHO + ECHO_GRAIN_OCTETS };
enum { B_R_RENDRE = B_RENDUS, B_R_ANNULER, B_R_PARTAGER, B_R_REPRENDRE };
enum { SORTE_AUCUNE, SORTE_MORCEAU, SORTE_REPRISE, NB_SORTES_R };
static const uint8_t MESURES_R[3] = { 1, 2, 4 };
#define PART_FIN 101                // les mesures sont calculées : reste ce qui résonne

// Ce que montre l'écran hors du projet : à nous, ou au chef (le miroir).
typedef struct
{
    uint8_t sorte;                  // SORTE_… : le rendu en cours
    uint8_t part;                   // en pour cent, ou PART_FIN
    uint16_t poids;                 // et ce qu'il pèse, en centaines de Ko
    uint8_t quoi, mesures;          // à reprendre : 0 tout, sinon la piste + 1 ; rang dans MESURES_R
    uint16_t poids_fini;
    char fini[FICHIER_MAX];         // le dernier morceau rendu, sans « .wav » ; "" : aucun
} rendus_vus_t;

static struct
{
    rendus_vus_t moi, chef;
    bool section_chef;
} RN;

static rendus_vus_t *rendus_vus(void)
{
    return est_miroir() ? &RN.chef : &RN.moi;
}

// L'écho passe-t-il par un nuage (comme synthe_echo_grain) ? Une part seule n'en
// demande pas.
static bool echo_en_grains(void)
{
    return P->echo_grain[EG_INTERVALLE] || P->echo_grain[EG_TAILLE] || P->echo_grain[EG_GEL];
}

// Tes champs.
static void rendus_bornes(int id, int *mn, int *mx, int *grand)
{
    switch (id)
    {
        case F_R_QUOI: *mx = NB_PISTES + 1; break;
        case F_R_MESURES: *mx = 2; break;
        case F_R_ECHO + EG_INTERVALLE: *mx = NB_INTERVALLES - 1; break;
        case F_R_ECHO + EG_PART: *mx = P->echo_grain[EG_INTERVALLE] ? 127 : 0; *grand = 10; break;
        case F_R_ECHO + EG_TAILLE: *mx = 127; *grand = 10; break;
        case F_R_ECHO + EG_GEL: *mx = 1; break;
        default: break;
    }
}

static int rendus_origine(int id, int mn)
{
    return mn;
}

static int rendus_lire(int id)
{
    if (id == F_R_QUOI)
        return rendus_vus()->quoi;
    if (id == F_R_MESURES)
        return rendus_vus()->mesures;
    return id < F_R_FIN ? P->echo_grain[id - F_R_ECHO] : 0;
}

static void rendus_ecrire(int id, int v)
{
    if (id == F_R_QUOI)
        RN.moi.quoi = (uint8_t)v;
    else if (id == F_R_MESURES)
        RN.moi.mesures = (uint8_t)v;
    else if (id < F_R_FIN)
    {
        const int k = id - F_R_ECHO;
        if (k == EG_PART && !P->echo_grain[EG_INTERVALLE])
            return;                 // une case éteinte garde sa valeur
        if (k == EG_INTERVALLE && v && !P->echo_grain[EG_PART])
            P->echo_grain[EG_PART] = 64;    // un intervalle sans part ne s'entendrait pas
        P->echo_grain[k] = (uint8_t)v;
        synthe_echo_grain(P->echo_grain);
    }
}

static const char *rendus_nom(int id)
{
    static const char *const NOMS[] = { "Quoi", "Mesures", "Intervalle", "Sa part", "Taille", "Gel" };
    return id < F_R_FIN ? NOMS[id - F_RENDUS] : "";
}

static void rendus_texte(int id, int v, char *b)
{
    static const char *const INTERVALLES[NB_INTERVALLES] = { "Aucun", "+1 oct.", "-1 oct.", "Quinte", "Quarte", "2 oct." };
    switch (id)
    {
        case F_R_QUOI: strcpy(b, v ? NOMS_PISTES[v - 1] : "Tout"); break;
        case F_R_MESURES: sprintf(b, "%d", MESURES_R[v]); break;
        case F_R_ECHO + EG_INTERVALLE: strcpy(b, INTERVALLES[v]); break;
        case F_R_ECHO + EG_PART: sprintf(b, "%d %%", (v * 100 + 63) / 127); break;
        case F_R_ECHO + EG_TAILLE:
        {
            const int dms = grain_taille_dms(v);
            if (!v)
                strcpy(b, echo_en_grains() ? "Auto" : "Aucune");
            else if (dms < 100)
                sprintf(b, "%d,%d ms", dms / 10, dms % 10);
            else
                sprintf(b, "%d ms", (dms + 5) / 10);
            break;
        }
        case F_R_ECHO + EG_GEL: strcpy(b, v ? "Oui" : "Non"); break;
        default: break;
    }
}

static uint32_t rendus_sig(int id)
{
    return id == F_R_ECHO + EG_TAILLE ? echo_en_grains() : 0;
}

// Lance un rendu, ou dit pourquoi il ne part pas. Le curseur passe à Annuler, qui
// prend la place du bouton.
static void rendus_lancer(int sorte)
{
    rendus_vus_t *r = &RN.moi;
    if (r->sorte)
    {
        message(MSG_ATTENTE, "Un rendu est déjà en cours");
        return;
    }
    const bool morceau = sorte == SORTE_MORCEAU;
    if (!rendu_projet_lancer(P, morceau || !r->quoi ? RENDU_TOUT : r->quoi - 1, morceau ? RENDU_MORCEAU : MESURES_R[r->mesures],
                             morceau ? DOSSIER_RENDUS : DOSSIER_IMPORT))
    {
        message(MSG_ALERTE, "La carte refuse le fichier");
        return;
    }
    r->sorte = (uint8_t)sorte;
    r->part = 0;
    r->poids = 0;
    U.focus = cle(W_BOUTON, B_R_ANNULER);
}

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void rendus_appuyer(int id)
{
    switch (id)
    {
        case B_R_RENDRE: rendus_lancer(SORTE_MORCEAU); break;
        case B_R_REPRENDRE: rendus_lancer(SORTE_REPRISE); break;
        case B_R_ANNULER: rendu_projet_annuler(); break;        // (rendus_suivre le dit)
        case B_R_PARTAGER:
        {
            char chemin[FICHIER_MAX + 16];
            snprintf(chemin, sizeof(chemin), DOSSIER_RENDUS "/%s.wav", RN.moi.fini);
            if (RN.moi.fini[0] && !coque_demander(COQUE_PARTAGER, chemin))
                message(MSG_ALERTE, "Pas de partage ici");
            break;
        }
        default: break;
    }
}

static const char *rendus_clavier(int but, int moment)
{
    return "";
}

static void rendus_lacher(void)
{
}

static uint16_t centaines_de_ko(uint32_t octets)
{
    const uint32_t c = (octets + 50000) / 100000;
    return (uint16_t)(c < 1 ? 1 : c > 65535 ? 65535 : c);
}

// Le rendu avance de dix millisecondes par image ; fini, on dit ce qu'il a donné.
static void rendus_suivre(void)
{
    rendus_vus_t *r = &RN.moi;
    if (!r->sorte)
        return;
    rendu_projet_avancer(10);
    const int part = rendu_projet_part();
    r->part = (uint8_t)(part >= 1000 ? PART_FIN : part / 10);
    r->poids = centaines_de_ko(rendu_projet_octets());
    if (rendu_projet_en_cours())
        return;

    const bool morceau = r->sorte == SORTE_MORCEAU;
    r->sorte = SORTE_AUCUNE;
    char nom[FICHIER_MAX];
    const char *f = strrchr(rendu_projet_fichier(), '/');
    snprintf(nom, sizeof(nom), "%s", f ? f + 1 : "");
    char *point = strrchr(nom, '.');
    if (point)
        *point = 0;
    switch (rendu_projet_etat())
    {
        case RENDU_FINI:
            if (morceau)
            {
                strcpy(r->fini, nom);
                r->poids_fini = r->poids;
                message(MSG_OK, "%s.wav est rendu", nom);
            }
            else
                message(MSG_OK, "Glisse vers le Lab : %s", nom);
            break;
        case RENDU_ANNULE: message(MSG_ATTENTE, "Rendu annulé"); break;
        case RENDU_SAMPLE: message(MSG_ALERTE, "Un sample a changé : à refaire"); break;
        default: message(MSG_ALERTE, "La carte est pleine ou absente"); break;
    }
    if (U.focus == cle(W_BOUTON, B_R_ANNULER))
        U.focus = cle(W_BOUTON, !morceau ? B_R_REPRENDRE : r->fini[0] ? B_R_PARTAGER : B_R_RENDRE);
}

static void rendus_tache(int moment)
{
    if (moment == TACHE_INIT)
    {
        rendu_projet_annuler();
        memset(&RN, 0, sizeof(RN));
        RN.moi.mesures = 2;
    }
    else if (moment == TACHE_FIN)
        rendus_suivre();
    else if (est_miroir())
    {
        // Le projet est celui du chef, maintenant : le nôtre ne se rend plus.
        rendu_projet_annuler();
        RN.moi.sorte = SORTE_AUCUNE;
    }
    else if (U.section == SECTION_RENDUS && !MACHINE_FORTE)
        U.section = SECTION_PROJET;     // le miroir quitté, la page n'est plus
}

// Ta zone de la vue du miroir : huit octets, puis le nom du morceau rendu.
enum { VR_DRAPEAUX, VR_QUOI, VR_PART, VR_POIDS, VR_POIDS_FINI = VR_POIDS + 2, VR_LIBRE = VR_POIDS_FINI + 2, VR_FINI };
#define VR_NOM (VUE_RENDUS - VR_FINI)       // il y est coupé (ce que l'écran montre aussi : dire_rendu)
_Static_assert(VR_NOM == 24 && VR_NOM <= FICHIER_MAX, "les rendus dans la vue du miroir");

static void rendus_vue_ecrire(uint8_t *v)
{
    const rendus_vus_t *r = &RN.moi;
    v[VR_DRAPEAUX] = (uint8_t)(MACHINE_FORTE | r->sorte << 1);
    if (!MACHINE_FORTE)
        return;
    v[VR_QUOI] = (uint8_t)(r->quoi | r->mesures << 4);
    v[VR_PART] = r->part;
    v[VR_POIDS] = (uint8_t)r->poids;
    v[VR_POIDS + 1] = (uint8_t)(r->poids >> 8);
    v[VR_POIDS_FINI] = (uint8_t)r->poids_fini;
    v[VR_POIDS_FINI + 1] = (uint8_t)(r->poids_fini >> 8);
    snprintf((char *)v + VR_FINI, VR_NOM, "%s", r->fini);
}

static void rendus_vue_lire(const uint8_t *v)
{
    rendus_vus_t *r = &RN.chef;
    RN.section_chef = v[VR_DRAPEAUX] & 1;
    r->sorte = (uint8_t)borner(v[VR_DRAPEAUX] >> 1, 0, NB_SORTES_R - 1);
    r->quoi = (uint8_t)borner(v[VR_QUOI] & 15, 0, NB_PISTES + 1);
    r->mesures = (uint8_t)borner(v[VR_QUOI] >> 4, 0, 2);
    r->part = (uint8_t)borner(v[VR_PART], 0, PART_FIN);
    r->poids = (uint16_t)(v[VR_POIDS] | v[VR_POIDS + 1] << 8);
    r->poids_fini = (uint16_t)(v[VR_POIDS_FINI] | v[VR_POIDS_FINI + 1] << 8);
    texte_recu(r->fini, v + VR_FINI, VR_NOM);
}

// Réglages › Rendus.
static bool rendus_section(void)
{
    return est_miroir() ? RN.section_chef : MACHINE_FORTE;
}

static void texte_mo(uint16_t centaines, char *b, size_t n)
{
    if (centaines < 1000)
        snprintf(b, n, "%d,%d Mo", centaines / 10, centaines % 10);
    else
        snprintf(b, n, "%d Mo", (centaines + 5) / 10);
}

#define PANNEAU_R 30                // la hauteur d'une ligne
#define RENDRE_L 64                 // un bouton au bout de la ligne
#define RENDRE_X (252 - RENDRE_L)

// Deux lignes de texte dans un panneau.
static void dire_rendu(int decor, int y, int l, const char *haut, const char *bas)
{
    if (!zone(DECOR_LOT(LOT_RENDUS, decor), sig_texte(sig_texte(sig(y, l), haut), bas)))
        return;
    sous(4, y, l, PANNEAU_R);
    d_panneau(4, y, l, PANNEAU_R, 4, C_PANNEAU, C_RELEVE);
    tx_l(10, y + 13, l - 12, &POLICE_TEXTE, C_TEXTE, haut);
    tx_l(10, y + 25, l - 12, &POLICE_PETITE, C_SECOND, bas);
    d_clip_tout();
}

// La ligne d'un rendu en cours : où il en est, ce qu'il pèse, Annuler.
static void barre_rendu(int y, const rendus_vus_t *r)
{
    const int l = RENDRE_X - 8;
    if (zone(DECOR_LOT(LOT_RENDUS, 5), sig(sig(y, r->part), r->poids)))
    {
        char t[24], mo[16];
        const int pour_cent = r->part > 100 ? 100 : r->part;
        if (r->part == PART_FIN)
            strcpy(t, "L'écho s'éteint…");
        else
            snprintf(t, sizeof(t), "%d %%", pour_cent);
        texte_mo(r->poids, mo, sizeof(mo));
        sous(4, y, l, PANNEAU_R);
        d_panneau(4, y, l, PANNEAU_R, 4, C_PANNEAU, C_RELEVE);
        tx(10, y + 14, &POLICE_TEXTE, C_TEXTE, t);
        tx_d(l - 2, y + 14, &POLICE_PETITE, C_SECOND, mo);
        d_arrondi(10, y + 20, l - 12, 4, 2, C_CREUX);
        if (pour_cent * (l - 12) / 100 >= 4)
            d_arrondi(10, y + 20, pour_cent * (l - 12) / 100, 4, 2, C_ACCENT);
        d_clip_tout();
    }
    bouton(B_R_ANNULER, RENDRE_X, y, RENDRE_L, PANNEAU_R, -1, "Annuler", STYLE_DANGER);
}

static void rendus_dessiner(void)
{
    const rendus_vus_t *r = rendus_vus();
    const int titres = 400 + LOT_RENDUS * 50, occupe = r->sorte ? STYLE_DISCRET : STYLE_NORMAL;
    entete(titres, 4, 34, 248, "RENDRE EN WAV", NULL, 0);
    if (r->sorte == SORTE_MORCEAU)
        barre_rendu(38, r);
    else if (r->fini[0])
    {
        char nom[VR_NOM + 4], mo[16];
        snprintf(nom, sizeof(nom), "%.*s.wav", VR_NOM - 1, r->fini);
        texte_mo(r->poids_fini, mo, sizeof(mo));
        dire_rendu(3, 38, RENDRE_X - 8 - RENDRE_L - 4, nom, mo);
        bouton(B_R_PARTAGER, RENDRE_X - RENDRE_L - 4, 38, RENDRE_L, PANNEAU_R, -1, "Partager", STYLE_PLEIN);
        bouton(B_R_RENDRE, RENDRE_X, 38, RENDRE_L, PANNEAU_R, -1, "Refaire", occupe);
    }
    else
    {
        // Le set, joué d'un bout à l'autre : une mesure dure 240 / tempo secondes.
        char haut[40], bas[40];
        int mesures = 0;
        for (int s = 0; s < P->nb_scenes; s++)
            mesures += P->scenes[s].cycle;
        const int s = (mesures * 240 + P->tempo / 2) / P->tempo;
        snprintf(haut, sizeof(haut), "Tout le set : %d scène%s", P->nb_scenes, P->nb_scenes > 1 ? "s" : "");
        snprintf(bas, sizeof(bas), "%d mesure%s, %d min %02d", mesures, mesures > 1 ? "s" : "", s / 60, s % 60);
        dire_rendu(3, 38, RENDRE_X - 8, haut, bas);
        bouton(B_R_RENDRE, RENDRE_X, 38, RENDRE_L, PANNEAU_R, -1, "Rendre", occupe);
    }

    entete(titres + 1, 4, 80, 248, "REPRENDRE DANS LE LAB", NULL, 0);
    if (r->sorte == SORTE_REPRISE)
        barre_rendu(84, r);
    else
    {
        static const int REPRISE[2] = { F_R_QUOI, F_R_MESURES };
        rack(4, 84, RENDRE_X - 8, REPRISE, 2);
        bouton(B_R_REPRENDRE, RENDRE_X, 84, RENDRE_L, PANNEAU_R, -1, "Reprendre", occupe);
    }

    entete(titres + 2, 4, 126, 248, "ÉCHO EN GRAINS", NULL, 0);
    static const int ECHO[4] = { F_R_ECHO + EG_INTERVALLE, F_R_ECHO + EG_PART, F_R_ECHO + EG_TAILLE, F_R_ECHO + EG_GEL };
    rack(4, 130, 248, ECHO, 4);
}
