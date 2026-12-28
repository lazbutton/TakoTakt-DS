// TakoTakt avec la pieuvre. Réglages › Rendus : rendre le morceau en WAV, en reprendre une part dans le Lab, l'écho en grains. Fiche P30.
//
// La DS n'a pas cette section : elle ne la montre que comme miroir d'une machine forte qui l'a ouverte (l'iPhone). Tout ce qui n'est pas
// dessiné est celui de ../../../source/ds/ui_rendus.h, mot pour mot (les champs, les boutons, la vue du miroir, le rendu qui avance) : un
// changement de l'un se reporte dans l'autre. Son mode d'emploi, et ce que tout lot fournit, y sont en tête. Son essai : ../../../essais/interface_rendus.h.
#include "../../../source/ds/rendu_projet.h"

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
        snprintf(b, n, "%d.%d MB", centaines / 10, centaines % 10);
    else
        snprintf(b, n, "%d MB", (centaines + 5) / 10);
}

// --- L'écran ---------------------------------------------------------------------------------------------------------------------------
// Trois lignes, aux places de Réglages › Lecture : un titre, puis ce qu'il y a à dire à gauche et ce qu'on touche à droite.
#define RENDRE_H 30
#define RENDRE_L 64                 // un bouton au bout de la ligne
#define RENDRE_X (252 - RENDRE_L)

// Un mot à toucher : son mot finit près du bord droit de sa cible, qui commence en x.
static void toucher_rendu(int id, int x, int y, const char *texte, int gris)
{
    mot_touche(id, x, y, RENDRE_L, RENDRE_H, x + RENDRE_L - 5, y + 11, MOT_7, DROITE, gris, texte);
}

// Un nom, et dessous une ligne plus pâle, dans l pixels.
static void dire_rendu(int y, int l, const char *haut, const char *bas)
{
    if (!zone(DECOR_LOT(LOT_RENDUS, 3), sig_texte(sig_texte(sig(y, l), haut), bas)))
        return;
    const vue_t V = place_neuve(BAS, 4, y, l, RENDRE_H);
    char t[40];
    snprintf(t, sizeof(t), "%s", haut);
    const int taille = tenir(t, sizeof(t), l - 6);
    mot(&V, taille, PX(6), PX(y + 5 + (taille == MOT_7)), t, BLANC, GAUCHE);
    lib(&V, PX(6), PX(y + 19), bas, GRIS_MOT, GAUCHE);
}

// La ligne d'un rendu en cours : où il en est, ce qu'il pèse, Annuler.
static void barre_rendu(int y, const rendus_vus_t *r)
{
    const int l = RENDRE_X - 8, pour_cent = mini(r->part, 100);
    if (zone(DECOR_LOT(LOT_RENDUS, 5), sig(sig(y, r->part), r->poids)))
    {
        const vue_t V = place_neuve(BAS, 4, y, l, RENDRE_H);
        char t[24];
        if (r->part == PART_FIN)
            snprintf(t, sizeof(t), "%s", dire("L'écho s'éteint…"));
        else
            snprintf(t, sizeof(t), "%d", pour_cent);
        lib(&V, PX(6), PX(y + 6), t, BLANC, GAUCHE);
        texte_mo(r->poids, t, sizeof(t));
        lib(&V, PX(l), PX(y + 6), t, GRIS_MOT, DROITE);
        dessous(&V, PX(6), PX(l), PX(y + 21), ETEINT);
        if (pour_cent)
            dessous(&V, PX(6), PX(6) + PX(l - 6) * pour_cent / 100, PX(y + 21), BLANC);
    }
    toucher_rendu(B_R_ANNULER, RENDRE_X, y, "Annuler", BLANC);
}

static void rendus_dessiner(void)
{
    const rendus_vus_t *r = rendus_vus();
    // (un rendu en cours : l'autre ne part pas)
    const int titres = 400 + LOT_RENDUS * 50, encre = r->sorte ? FAIBLE : BLANC;
    char haut[40], bas[40];
    titre_lecture(titres, 6, 28, "RENDRE EN WAV");
    if (r->sorte == SORTE_MORCEAU)
        barre_rendu(38, r);
    else if (r->fini[0])
    {
        snprintf(haut, sizeof(haut), "%.*s.wav", VR_NOM - 1, r->fini);
        texte_mo(r->poids_fini, bas, sizeof(bas));
        dire_rendu(38, RENDRE_X - RENDRE_L - 8, haut, bas);
        toucher_rendu(B_R_PARTAGER, RENDRE_X - RENDRE_L, 38, "Partager", BLANC);
        toucher_rendu(B_R_RENDRE, RENDRE_X, 38, "Refaire", r->sorte ? FAIBLE : CLAIR);
    }
    else
    {
        // Le set, joué d'un bout à l'autre : une mesure dure 240 / tempo secondes.
        int mesures = 0;
        for (int s = 0; s < P->nb_scenes; s++)
            mesures += P->scenes[s].cycle;
        const int s = (mesures * 240 + P->tempo / 2) / P->tempo;
        snprintf(haut, sizeof(haut), "%s · %d %s", dire("Tout le set"), P->nb_scenes, dire(P->nb_scenes > 1 ? "scènes" : "scène"));
        snprintf(bas, sizeof(bas), "%d %s · %d:%02d", mesures, dire(mesures > 1 ? "mesures" : "mesure"), s / 60, s % 60);
        dire_rendu(38, RENDRE_X - 8, haut, bas);
        toucher_rendu(B_R_RENDRE, RENDRE_X, 38, "Rendre", encre);
    }

    titre_lecture(titres + 1, 6, 74, "REPRENDRE DANS LE LAB");
    if (r->sorte == SORTE_REPRISE)
        barre_rendu(84, r);
    else
    {
        static const int REPRISE[2] = { F_R_QUOI, F_R_MESURES };
        panneau_reglages(4, 84, 124, 32, REPRISE, 2, 0, NULL);
        toucher_rendu(B_R_REPRENDRE, RENDRE_X, 84, "Reprendre", encre);
    }

    titre_lecture(titres + 2, 6, 120, "ÉCHO EN GRAINS");
    static const int ECHO[4] = { F_R_ECHO + EG_INTERVALLE, F_R_ECHO + EG_PART, F_R_ECHO + EG_TAILLE, F_R_ECHO + EG_GEL };
    panneau_reglages(4, 130, 248, 32, ECHO, 4, 0, NULL);
}

// En haut : la bouteille pendant qu'un rendu se fait, comme pour un envoi au Mac ; sinon les disques.
static void haut_rendus(void)
{
    const rendus_vus_t *r = rendus_vus();
    if (!r->sorte)
    {
        haut_projet();
        return;
    }
    const etat_t E = { .v = { (int16_t)mini(r->part, 100) }, .actif = -1, .piste = -1, .nom = P->nom };
    if (haut_du(dessin_bouteille, &E, sig_texte(0, P->nom), true))
        haut_dessin(dessin_bouteille, &E);
    bande_morceau();
}
