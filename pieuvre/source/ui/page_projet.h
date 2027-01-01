// TakoTakt avec la pieuvre. Réglages › Projet, Écran. Fiche P13.
//
// En haut : les disques de la carte (la bouteille pendant que le morceau part au Mac) ; les quatre crayons de l'accent. En bas, au
// trait de la maquette (`basReglages`, maquette/pages.js).

#include "../dessins/disques.h"

#define LIGNES_LISTE 3

static void rafraichir_liste(void)
{
    U.nb_liste = stockage_lister(liste_projets, PROJETS_MAX, entre_deux);
    U.liste_valide = true;
    if (U.liste_haut > U.nb_liste - LIGNES_LISTE)
        U.liste_haut = U.nb_liste - LIGNES_LISTE;
    if (U.liste_haut < 0)
        U.liste_haut = 0;
}

static const fiche_projet_t *fiche_choisie(void)
{
    for (int i = 0; i < U.nb_liste; i++)
        if (U.choix[0] && !strcmp(liste_projets[i].fichier, U.choix))
            return &liste_projets[i];
    return NULL;
}

// Un mot qu'on touche, écrit à la place de la maquette (xm, ym : son point d'ancrage) dans sa cible.
static void mot_touche(int id, int x, int y, int l, int h, int xm, int ym, int taille, int cote, int gris, const char *fr)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig_texte(sig(sig(sig(sig(id, f), gris), x), y), fr)))
        return;
    const vue_t V = place_neuve(BAS, x, y, l, h);
    if (f)
        croix_cadre(&V, x, y, l, h);
    mot(&V, taille, PX(xm), PX(ym), dire(fr), gris, cote);
}

// Une des deux flèches de la liste ; grise quand il n'y a rien plus loin.
static void fleche_liste(int id, int y, int sens, bool va)
{
    ajouter(W_BOUTON, id, 224, y, 28, 34);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig(sig(sig(id, f), va), y)))
        return;
    const vue_t V = place_neuve(BAS, 224, y, 28, 34);
    if (f)
        croix_cadre(&V, 224, y, 28, 34);
    trait(&V, (pt_t[3]){ pt(PX(232), PX(y + 16 - sens * 3)), pt(PX(238), PX(y + 16 + sens * 3)), pt(PX(244), PX(y + 16 - sens * 3)) }, 3,
          va ? CLAIR : GRIS(3));
}

// Le nom du projet en cours, en grand s'il tient ; plus long, plus petit puis coupé. Suivi de ce qu'il en est sur la carte.
static void nom_en_cours(const vue_t *V, bool enregistre)
{
    const char *etat = dire(enregistre ? "enregistré" : "pas encore enregistré");
    const int place = 243 - 6 - largeur_mot(MOT_7, etat) / PX(1);
    char t[NOM_MAX + 8];
    snprintf(t, sizeof(t), "%s", P->nom);
    int taille = FIN_18;
    if (largeur_mot(FIN_18, t) > PX(place))
        taille = tenir(t, sizeof(t), place);
    const int w = mot(V, taille, PX(6), PX(taille == FIN_18 ? 38 : 45), t, BLANC, GAUCHE);
    lib(V, PX(12) + w, PX(49), etat, GRIS_MOT, GAUCHE);
}

// L'envoi à l'Atelier, ou ce qui en vient : où cela en est, à la place des actions ; cela s'arrête d'un toucher.
static void envoi_atelier(void)
{
    int pour_cent;
    const int e = atelier_etat(&pour_cent);
    const bool part = e == ATELIER_ENVOIE || e == ATELIER_ARRIVE;
    if (zone(cle(W_DECOR, 72), sig(sig(e, pour_cent), 1)))
    {
        const vue_t V = place_neuve(BAS, 4, 132, 192, 28), A = vue_teinte(&V, AMBRE);
        char ou[48];
        if (part)
            snprintf(ou, sizeof(ou), "%s · %d", dire(e == ATELIER_ARRIVE ? "De l'Atelier" : "Vers l'Atelier"), pour_cent);
        else
            snprintf(ou, sizeof(ou), "%s", dire(e == ATELIER_WIFI ? "Se connecte au Wi-Fi…" : e == ATELIER_ATTEND ? "Attend l'Atelier…" : "Cherche l'Atelier…"));
        ondes_petites(part ? &V : &A, PX(14), PX(151), BLANC);
        lib(part ? &V : &A, PX(28), PX(139), ou, BLANC, GAUCHE);
        if (!part)
            dessous_attend(&V, PX(28), PX(180), PX(152));
        else
        {
            const vue_t F = vue_gras(&V, PART(0.6)), G = vue_gras(&V, PART(0.9));
            ligne(&F, PX(28), PX(152), PX(180), PX(152), GRIS(3));
            if (pour_cent)
                ligne(&G, PX(28), PX(152), PX(28) + PX(152) * pour_cent / 100, PX(152), BLANC);
        }
    }
    mot_touche(B_AU_MAC_ARRETER, 196, 132, 56, 28, 248, 142, MOT_7, DROITE, CLAIR, "Arrêter");
}

// Le projet en cours, la liste de la carte (trois à la fois, triés par nom), puis les actions : Enregistrer, Ouvrir, Copie…, Mac
// (l'envoyer à TakoTakt Atelier par le Wi-Fi) et •••, qui montre à leur place les autres (Nouveau, Démo, Du Mac : en attendre un de
// lui, Renommer, Supprimer).
static void reglages_projet(void)
{
    if (!U.liste_valide)
        rafraichir_liste();

    // Le projet en cours, et combien il y en a sur la carte
    const bool enregistre = C->fichier[0] != 0, carte = stockage_pret();
    if (zone(cle(W_DECOR, 70), sig(sig_texte(sig(sig(enregistre, carte), U.nb_liste), P->nom), 2)))
    {
        const vue_t V = place_neuve(BAS, 4, 27, 248, 32);
        lib(&V, PX(6), PX(28), dire("EN COURS"), FAIBLE, GAUCHE);
        char t[48];
        if (!carte)
            snprintf(t, sizeof(t), "%s", dire("pas de carte : rien ne s'enregistre"));
        else
            snprintf(t, sizeof(t), "%d %s", U.nb_liste, dire(U.nb_liste == 1 ? "projet sur la carte" : "projets sur la carte"));
        lib(&V, PX(249), PX(28), t, FAIBLE, DROITE);
        nom_en_cours(&V, enregistre);
    }

    // Ceux de la carte : un trait sous celui qu'on a choisi ; la croix a son cadre
    if (U.nb_liste == 0 && zone(cle(W_DECOR, 71), sig(carte, 3)))
    {
        const vue_t V = place_neuve(BAS, 4, 61, 216, 69);
        lib(&V, PX(6), PX(74), dire(carte ? "Aucun projet enregistré" : "Pas de carte"), FAIBLE, GAUCHE);
    }
    for (int r = 0; r < LIGNES_LISTE && U.liste_haut + r < U.nb_liste; r++)
    {
        const fiche_projet_t *p = &liste_projets[U.liste_haut + r];
        const int y = 61 + r * 23;
        const bool f = focus(W_PROJET, r), choisi = !strcmp(p->fichier, U.choix), ouvert = !strcmp(p->fichier, C->fichier);
        ajouter(W_PROJET, r, 4, y, 216, 23);
        if (!zone(cle(W_PROJET, r), sig_texte(sig_texte(sig(sig(sig(r, f), choisi), ouvert), p->fichier), p->nom)))
            continue;
        const vue_t V = place_neuve(BAS, 4, y, 216, 23);
        if (f)
            croix_cadre(&V, 4, y, 216, 23);
        const char *ici = ouvert ? dire("ouvert ici") : "";
        char t[NOM_MAX + 8];
        snprintf(t, sizeof(t), "%s", p->nom);
        const int taille = tenir(t, sizeof(t), 204 - (ouvert ? largeur_mot(MOT_7, ici) / PX(1) + 8 : 0));
        const int w = mot(&V, taille, PX(10), PX(y + 5 + (taille == MOT_7)), t, f ? BLANC : CLAIR, GAUCHE);
        if (choisi && !f)
            dessous(&V, PX(10), PX(10) + w, PX(y + 18), BLANC);
        if (ouvert)
            lib(&V, PX(214), PX(y + 7), ici, BLANC, DROITE);
    }
    fleche_liste(B_LISTE_HAUT, 60, -1, U.liste_haut > 0);
    fleche_liste(B_LISTE_BAS, 96, 1, U.liste_haut + LIGNES_LISTE < U.nb_liste);

    // Les actions ; pendant un envoi à l'Atelier, où il en est
    if (atelier_occupe())
    {
        envoi_atelier();
        return;
    }
    if (U.suite)
    {
        mot_touche(B_NOUVEAU, 4, 132, 28, 28, 6, 142, MOT_7, GAUCHE, CLAIR, "Nouveau");
        mot_touche(B_DEMO, 33, 132, 36, 28, 51, 142, MOT_7, MILIEU, CLAIR, "Démo");
        mot_touche(B_DU_MAC, 71, 132, 46, 28, 94, 142, MOT_7, MILIEU, CLAIR, "Du Mac");
        mot_touche(B_RENOMMER, 119, 132, 49, 28, 145, 142, MOT_7, MILIEU, CLAIR, "Renommer");
        mot_touche(B_SUPPR_PROJET, 170, 132, 47, 28, 193, 142, MOT_7, MILIEU, CLAIR, "Supprimer");
    }
    else
    {
        mot_touche(B_ENREGISTRER, 4, 132, 66, 28, 6, 141, MOT_10, GAUCHE, BLANC, "Enregistrer");
        mot_touche(B_CHARGER, 73, 132, 44, 28, 95, 142, MOT_7, MILIEU, CLAIR, "Ouvrir");
        mot_touche(B_ENREG_SOUS, 120, 132, 44, 28, 142, 142, MOT_7, MILIEU, CLAIR, "Copie…");
        mot_touche(B_AU_MAC, 167, 132, 48, 28, 191, 142, MOT_7, MILIEU, CLAIR, "Mac");
    }
    ajouter(W_BOUTON, B_SUITE, 220, 132, 32, 28);
    const bool f = focus(W_BOUTON, B_SUITE);
    if (zone(cle(W_BOUTON, B_SUITE), sig(sig(f, U.suite), 4)))
    {
        const vue_t V = place_neuve(BAS, 220, 132, 32, 28);
        if (f)
            croix_cadre(&V, 220, 132, 32, 28);
        points_suite(&V, PX(235), PX(146), U.suite ? BLANC : CLAIR);
        if (U.suite)
            dessous(&V, PX(226), PX(244), PX(152), BLANC);
    }
}

// Réglages › Écran : la couleur d'accent, en quatre cartes : son nom, et ses couleurs en cinq points.
static const char *const NOMS_ACCENTS[NB_PALETTES] = { "Rose", "Lilas", "Menthe", "Ambre" };

static void carte_couleur(int n)
{
    static const uint8_t SES[NB_PALETTES][5] =
    {
        { ROSE, BLEU, MENTHE, LILAS, AQUA }, { LILAS, BLEU, MENTHE, ROSE, AQUA },
        { MENTHE, BLEU, LILAS, ROSE, AQUA }, { AMBRE, BLEU, MENTHE, LILAS, AQUA },
    };
    const int x = 4 + (n % 2) * 126, y = 38 + (n / 2) * 46;
    ajouter(W_COULEUR, n, x, y, 122, 42);
    const bool choisi = palette_choisie() == n, f = focus(W_COULEUR, n);
    if (!zone(cle(W_COULEUR, n), sig(sig(n, choisi), f)))
        return;
    const vue_t V = place_neuve(BAS, x, y, 122, 42);
    if (f)
        croix_cadre(&V, x, y, 122, 42);
    const int w = mot(&V, MOT_10, PX(x + 2), PX(y + 6), dire(NOMS_ACCENTS[n]), choisi ? BLANC : GRIS_MOT, GAUCHE);
    if (choisi)
    {
        const vue_t T = vue_teinte(&V, SES[n][0]);
        dessous(&T, PX(x + 2), PX(x + 2) + w, PX(y + 20), BLANC);
    }
    for (int k = 0; k < 5; k++)
    {
        const vue_t T = vue_teinte(&V, SES[n][k]);
        point_gris(&T, PX(x + 5 + k * 11), PX(y + 31), choisi ? BLANC : GRIS_MOT, PART(1.5));
    }
}

// Sur l'iPhone, le bas de la page est à l'app (maj_… de plateforme.h) : sa version, ce que GitHub en a, et le bouton qui cherche la
// dernière ou l'installe. La DS n'a pas de mise à jour (MAJ_ABSENTE) : la ROM n'en porte rien, ni le dessin ni les textes ;
// les essais sur le Mac, où B_MAJ se touche (pieuvre/essais/interface.c), le gardent.
#ifndef ARM9
static void ligne_app(const maj_t *m)
{
    if (zone(cle(W_DECOR, 74), sig(sig(sig(m->etat, m->version), m->nouvelle), 2)))
    {
        const vue_t V = place_neuve(BAS, 4, 133, 164, 28);
        char v[32], e[48];
        if (m->version)
            snprintf(v, sizeof(v), "%s %lu", dire("Version"), (unsigned long)m->version);
        else
            snprintf(v, sizeof(v), "%s", dire("Version de travail"));
        if (m->etat == MAJ_NOUVELLE)
            snprintf(e, sizeof(e), "%s %lu", dire("Version publiée"), (unsigned long)m->nouvelle);
        else
        {
            const char *s = "Mises à jour sur GitHub";
            switch (m->etat)
            {
                case MAJ_RECHERCHE: s = "Recherche sur GitHub…"; break;
                case MAJ_A_JOUR: s = "À jour"; break;
                case MAJ_AUCUNE: s = "Aucune version publiée"; break;
                case MAJ_INSTALLATION: s = "Installation par iOS…"; break;
                case MAJ_ECHEC: s = "GitHub ne répond pas"; break;
                default: break;
            }
            snprintf(e, sizeof(e), "%s", dire(s));
        }
        lib(&V, PX(6), PX(139), v, BLANC, GAUCHE);
        lib(&V, PX(6), PX(151), e, GRIS_MOT, GAUCHE);
    }
    const bool occupe = m->etat == MAJ_RECHERCHE || m->etat == MAJ_INSTALLATION;
    mot_touche(B_MAJ, 172, 132, 80, 28, 248, 142, MOT_7, DROITE, occupe ? FAIBLE : m->etat == MAJ_NOUVELLE ? BLANC : CLAIR,
               m->etat == MAJ_NOUVELLE || m->etat == MAJ_INSTALLATION ? "Installer" : "Chercher");
}
#endif

// Sur la DS, le bas de la page est à l'autre jeu : le Lab est une ROM à part, que celle-ci lance (autre_jeu.h).
static void ligne_lab(void)
{
    ajouter(W_BOUTON, B_AUTRE_JEU, 172, 132, 80, 28);
    const bool f = focus(W_BOUTON, B_AUTRE_JEU), part = U.depart_images != 0;
    if (zone(cle(W_DECOR, 74), 3))
    {
        const vue_t V = place_neuve(BAS, 4, 134, 164, 24);
        lib(&V, PX(6), PX(142), dire("TAKOTAKT LAB"), GRIS_MOT, GAUCHE);
    }
    if (!zone(cle(W_BOUTON, B_AUTRE_JEU), sig(f, part)))
        return;
    const vue_t V = place_neuve(BAS, 172, 132, 80, 28);
    if (f)
        croix_cadre(&V, 172, 132, 80, 28);
    const int w = mene(&V, PX(250), PX(142), dire("Ouvrir"), part ? BLANC : CLAIR);
    if (part)
        dessous(&V, PX(241) - w, PX(250), PX(154), BLANC);
}

static void reglages_ecran(void)
{
    if (zone(cle(W_DECOR, 73), 4))
    {
        const vue_t V = place_neuve(BAS, 4, 27, 120, 10);
        lib(&V, PX(6), PX(28), dire("COULEUR D'ACCENT"), FAIBLE, GAUCHE);
    }
    for (int n = 0; n < NB_PALETTES; n++)
        carte_couleur(n);
#ifndef ARM9
    maj_t m;
    maj_lire(&m);
    if (m.etat != MAJ_ABSENTE)
    {
        ligne_app(&m);
        return;
    }
#endif
    if (autre_jeu_ici())
        ligne_lab();
}

// L'écran du haut de Projet : les disques de la carte, celui qu'on a choisi (à défaut le projet ouvert) sorti de sa pochette ; la
// bouteille pendant que le morceau part au Mac, ou qu'il en vient (elle revient de l'horizon). La liste du jeu ne sait d'un projet que son fichier et son nom : le tempo, la
// tonalité et le tour du disque ne sont donnés qu'au projet ouvert.
static void haut_projet(void)
{
    int pour_cent;
    const int e = atelier_etat(&pour_cent);
    if (e == ATELIER_ENVOIE || e == ATELIER_ARRIVE)
    {
        const char *nom = e == ATELIER_ARRIVE ? atelier_nom() : P->nom;
        const etat_t E = { .v = { (int16_t)pour_cent, e == ATELIER_ARRIVE }, .actif = -1, .piste = -1, .nom = nom };
        if (haut_du(dessin_bouteille, &E, sig_texte(0, nom), true))
            haut_dessin(dessin_bouteille, &E);
        bande_morceau();
        return;
    }
    int ouvert = -1, choisi = -1;
    for (int i = 0; i < U.nb_liste; i++)
    {
        if (C->fichier[0] && !strcmp(liste_projets[i].fichier, C->fichier))
            ouvert = i;
        if (U.choix[0] && !strcmp(liste_projets[i].fichier, U.choix))
            choisi = i;
    }
    // Une carte vide : le projet en cours, seul sur l'étagère
    disques_t D = { .nb = U.nb_liste ? U.nb_liste : 1, .ouvert = U.nb_liste ? ouvert : 0, .tempo = (seq_tempo_x10() + 5) / 10 };
    const int i = !U.nb_liste ? 0 : choisi >= 0 ? choisi : maxi(ouvert, 0);
    const etat_t E = { .v = { (int16_t)i }, .actif = -1, .piste = -1, .nom = U.nb_liste ? liste_projets[i].nom : P->nom, .plus = &D };
    const uint32_t s = sig_texte(sig(sig(sig(sig(sig(D.nb, D.ouvert), D.tempo), P->tonique), P->mode), 5), E.nom);
    if (haut_du(dessin_disques, &E, s, seq_joue()))
    {
        char ton[16];
        snprintf(ton, sizeof(ton), "%s %s", NOMS_NOTES[P->tonique % 12], dire_pour(NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)], "court"));
        D.ton = ton;
        haut_dessin(dessin_disques, &E);
    }
    bande_morceau();
}

// L'écran du haut d'Écran : quatre crayons, celui de l'accent qui trace.
static void haut_ecran(void)
{
    const etat_t E = { .v = { (int16_t)palette_choisie() }, .actif = -1, .piste = -1, .cachette = (uint8_t)elle() };
    if (haut_du(dessin_crayons, &E, 0, seq_joue()))
        haut_dessin(dessin_crayons, &E);
    bande_morceau();
}
