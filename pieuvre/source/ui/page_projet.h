// TakoTakt avec la pieuvre. Réglages › Projet, Écran. Fiche P13.

#define LIGNES_LISTE 3

static void rafraichir_liste(void)
{
    U.nb_liste = stockage_lister(liste_projets, PROJETS_MAX);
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

// Le projet en cours, la liste de la carte (des rangées de 22, triées par
// nom), puis cinq boutons : Enregistrer, Ouvrir, Copie…, Mac (l'envoyer à
// TakoTakt Atelier par le Wi-Fi) et ⋯, qui montre à leur place les autres
// actions (Nouveau, Démo, Renommer, Supprimer).
static void reglages_projet(void)
{
    if (!U.liste_valide)
        rafraichir_liste();

    // Le projet en cours
    bool enregistre = C->fichier[0] != 0;
    char entete_[48];
    if (!stockage_pret())
        strcpy(entete_, "· pas de carte : rien ne s'enregistre");
    else
        snprintf(entete_, sizeof(entete_), "· %d projet%s sur la carte", U.nb_liste, U.nb_liste > 1 ? "s" : "");
    if (zone(cle(W_DECOR, 70), sig_texte(sig_texte(sig(enregistre, stockage_pret()), P->nom), entete_)))
    {
        sous(0, 25, LARGEUR, 34);
        int w = tx(6, 37, &POLICE_CAPITALE, C_LEGENDE, "EN COURS");
        tx_l(10 + w, 37, 240 - w, &POLICE_PETITE, C_LEGENDE, entete_);
        w = tx_l(6, 54, 244, &POLICE_FORTE, C_TEXTE, P->nom);
        if (!enregistre && w < 140)
            tx(12 + w, 54, &POLICE_PETITE, C_LEGENDE, "pas encore enregistré");
        d_clip_tout();
    }

    // La liste, et où l'on en est
    uint32_t sg = sig(sig_texte(sig_texte(sig(U.nb_liste, U.liste_haut), U.choix), C->fichier), stockage_pret());
    for (int r = 0; r < LIGNES_LISTE; r++)
    {
        int i = U.liste_haut + r;
        if (i < U.nb_liste)
        {
            ajouter(W_PROJET, r, 4, 62 + r * 22, 210, 22);
            sg = sig(sig_texte(sig_texte(sg, liste_projets[i].fichier), liste_projets[i].nom), focus(W_PROJET, r));
        }
    }
    if (zone(cle(W_DECOR, 71), sg))
    {
        sous(4, 60, 218, 70);
        d_panneau(4, 60, 218, 70, 4, C_PANNEAU, C_RELEVE);
        if (U.nb_liste == 0)
            tx(14, 76, &POLICE_PETITE, C_LEGENDE, stockage_pret() ? "Aucun projet enregistré" : "Pas de carte");
        for (int r = 0; r < LIGNES_LISTE && U.liste_haut + r < U.nb_liste; r++)
        {
            const fiche_projet_t *f = &liste_projets[U.liste_haut + r];
            int y = 62 + r * 22;
            if (!strcmp(f->fichier, U.choix))
                d_arrondi(6, y, 206, 21, 4, melange(C_CASE, C_ACCENT, 4));
            else if (r)
                d_rect(12, y - 1, 194, 1, C_CASE);
            if (focus(W_PROJET, r))
                d_cadre(6, y, 206, 21, 4, C_BLANC);
            tx_l(14, y + 14, 134, &POLICE_TEXTE, C_TEXTE, f->nom);
            if (!strcmp(f->fichier, C->fichier))
            {
                d_arrondi(152, y + 8, 5, 5, 2, C_ACCENT);
                tx(160, y + 14, &POLICE_CAPITALE, C_ACCENT, "EN COURS");
            }
        }
        // L'ascenseur
        d_arrondi(216, 64, 2, 62, 1, C_CASE);
        if (U.nb_liste > LIGNES_LISTE)
        {
            int lg = 62 * LIGNES_LISTE / U.nb_liste, y = 64 + 62 * U.liste_haut / U.nb_liste;
            if (lg < 4)
                lg = 4;
            if (y + lg > 126)
                y = 126 - lg;
            d_arrondi(216, y, 2, lg, 1, C_SECOND);
        }
        else
        {
            d_arrondi(216, 64, 2, 62, 1, C_SECOND);
        }
        d_clip_tout();
    }
    bouton(B_LISTE_HAUT, 226, 60, 26, 34, ICONE_HAUT, NULL, STYLE_NORMAL);
    bouton(B_LISTE_BAS, 226, 96, 26, 34, ICONE_BAS, NULL, STYLE_NORMAL);

    // Les actions : les quatre principales, ou celles de ⋯ ; pendant un envoi à
    // l'Atelier, où il en est.
    const int y = 134, h = 24;
    if (atelier_occupe())
    {
        int pour_cent;
        const int e = atelier_etat(&pour_cent);
        char ou[40];
        if (e == ATELIER_ENVOIE)
            snprintf(ou, sizeof(ou), "Vers l'Atelier · %d %%", pour_cent);
        else
            strcpy(ou, e == ATELIER_WIFI ? "Se connecte au Wi-Fi…" : "Cherche l'Atelier…");
        if (zone(cle(W_DECOR, 72), sig_texte(sig(e, pour_cent), ou)))
        {
            sous(4, y, 184, h);
            d_panneau(4, y, 184, h, 4, C_PANNEAU, C_RELEVE);
            d_icone(11, y + 5, ICONE_WIFI, e == ATELIER_ENVOIE ? C_ACCENT : C_ATTENTE);
            tx(31, y + 11, &POLICE_PETITE, C_TEXTE, ou);
            d_arrondi(31, y + 16, 150, 3, 1, C_CASE);
            if (pour_cent)
                d_arrondi(31, y + 16, 150 * pour_cent / 100 < 3 ? 3 : 150 * pour_cent / 100, 3, 1, C_ACCENT);
            d_clip_tout();
        }
        bouton_p(B_AU_MAC_ARRETER, 192, y, 60, h, -1, "Arrêter", STYLE_DANGER, &POLICE_PETITE, 4);
        return;
    }
    if (U.suite)
    {
        bouton_p(B_NOUVEAU, 4, y, 50, h, -1, "Nouveau", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_DEMO, 57, y, 44, h, -1, "Démo", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_RENOMMER, 104, y, 52, h, -1, "Renommer", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_SUPPR_PROJET, 159, y, 55, h, -1, "Supprimer", STYLE_DANGER, &POLICE_PETITE, 4);
    }
    else
    {
        bouton_p(B_ENREGISTRER, 4, y, 68, h, -1, "Enregistrer", STYLE_PLEIN, &POLICE_PETITE, 4);
        bouton_p(B_CHARGER, 75, y, 44, h, -1, "Ouvrir", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_ENREG_SOUS, 122, y, 42, h, -1, "Copie…", STYLE_NORMAL, &POLICE_PETITE, 4);
        bouton_p(B_AU_MAC, 167, y, 48, h, ICONE_WIFI, "Mac", STYLE_NORMAL, &POLICE_PETITE, 4);
    }
    bouton_p(B_SUITE, 218, y, 34, h, ICONE_SUITE, NULL, U.suite ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_TEXTE, 4);
}

// Réglages › Écran : la couleur d'accent, en quatre cartes (le logo, les
// pistes dans cette couleur).
static const char *const NOMS_ACCENTS[NB_PALETTES] = { "Rose", "Lilas", "Menthe", "Ambre" };
static const char *const NOTES_ACCENTS[NB_PALETTES] =
{
    "par défaut", "Mélodie en rose", "Arpège en lilas", "le plus chaud"
};

static void carte_couleur(int n, int x, int y)
{
    const int l = 123, h = 44;
    ajouter(W_COULEUR, n, x, y, l, h);
    bool choisi = palette_choisie() == n, f = focus(W_COULEUR, n);
    if (!zone(cle(W_COULEUR, n), sig(sig(n, choisi), f)))
        return;
    couleur_t acc = palette_accent(n);
    sous(x, y, l, h);
    d_panneau(x, y, l, h, 4, choisi ? melange(C_PANNEAU, acc, 3) : C_PANNEAU, C_RELEVE);
    if (f)
        d_cadre(x, y, l, h, 4, C_BLANC);
    else if (choisi)
        d_cadre(x, y, l, h, 4, melange(C_PANNEAU, acc, 8));
    // Le logo de TakoTakt dans cette couleur
    d_arrondi(x + 7, y + 7, 30, 30, 4, C_ECRAN);
    for (int r = 0; r < 4; r++)
        for (int c = 0; c < 4; c++)
            d_arrondi(x + 9 + c * 7, y + 9 + r * 7, 5, 5, 1, r == 0 || c == 1 || c == 2 ? acc : C_CASE);
    tx(x + 44, y + 17, &POLICE_FORTE, C_TEXTE, NOMS_ACCENTS[n]);
    for (int k = 0; k <= NB_PISTES; k++)
        d_arrondi(x + 44 + k * 8, y + 22, 5, 5, 2, COUL[k]);
    tx(x + 44, y + 38, &POLICE_PETITE, choisi ? C_SECOND : C_LEGENDE, NOTES_ACCENTS[n]);
    // Le bouton rond
    d_arrondi(x + 108, y + 7, 9, 9, 4, C_ECRAN);
    d_cadre(x + 108, y + 7, 9, 9, 4, choisi ? acc : C_CREUX);
    if (choisi)
        d_arrondi(x + 110, y + 9, 5, 5, 2, acc);
    d_clip_tout();
}

// Sur l'iPhone, le bas de la page est à l'app (maj_… de plateforme.h) : sa
// version, ce que GitHub en a, et le bouton qui cherche la dernière ou
// l'installe.
static void ligne_app(const maj_t *m)
{
    if (zone(cle(W_DECOR, 74), sig(sig(sig(m->etat, m->version), m->nouvelle), 2)))
    {
        sous(0, 133, 172, 28);
        char v[24], e[32];
        if (m->version)
            snprintf(v, sizeof(v), "Version %lu", (unsigned long)m->version);
        else
            strcpy(v, "Version de travail");
        int w = tx(6, 145, &POLICE_CAPITALE, C_LEGENDE, "APP");
        tx(10 + w, 145, &POLICE_PETITE, C_TEXTE, v);
        couleur_t c = C_LEGENDE;
        switch (m->etat)
        {
            case MAJ_RECHERCHE: strcpy(e, "Recherche sur GitHub…"); c = C_SECOND; break;
            case MAJ_A_JOUR: strcpy(e, "À jour"); c = C_SECOND; break;
            case MAJ_AUCUNE: strcpy(e, "Aucune version publiée"); break;
            case MAJ_NOUVELLE:
                snprintf(e, sizeof(e), "Version %lu publiée", (unsigned long)m->nouvelle);
                c = C_ACCENT;
                break;
            case MAJ_INSTALLATION: strcpy(e, "Installation par iOS…"); c = C_ATTENTE; break;
            case MAJ_ECHEC: strcpy(e, "GitHub ne répond pas"); c = C_ALERTE; break;
            default: strcpy(e, "Mises à jour sur GitHub"); break;
        }
        tx(6, 157, &POLICE_PETITE, c, e);
        d_clip_tout();
    }
    bool occupe = m->etat == MAJ_RECHERCHE || m->etat == MAJ_INSTALLATION;
    bool installer = m->etat == MAJ_NOUVELLE || m->etat == MAJ_INSTALLATION;
    bouton_p(B_MAJ, 172, 136, 80, 24, -1, installer ? "Installer" : "Chercher",
             occupe ? STYLE_DISCRET : (m->etat == MAJ_NOUVELLE ? STYLE_PLEIN : STYLE_NORMAL), &POLICE_PETITE, 4);
}

// Sur la DS, le bas de la page est à l'autre jeu : le Lab est une ROM à part,
// que celle-ci lance (autre_jeu.h).
static void ligne_lab(void)
{
    if (zone(cle(W_DECOR, 74), 3))
    {
        sous(0, 133, 172, 28);
        tx(6, 145, &POLICE_CAPITALE, C_LEGENDE, "TAKOTAKT LAB");
        tx(6, 157, &POLICE_PETITE, C_SECOND, "L'éditeur de sons");
        d_clip_tout();
    }
    bouton_p(B_AUTRE_JEU, 172, 136, 80, 24, -1, "Ouvrir", U.depart_images ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_PETITE, 4);
}

static void reglages_ecran(void)
{
    entete(73, 4, 35, 248, "COULEUR D'ACCENT", NULL, 0);
    for (int n = 0; n < NB_PALETTES; n++)
        carte_couleur(n, 4 + (n % 2) * 125, 39 + (n / 2) * 48);
    maj_t m;
    maj_lire(&m);
    if (m.etat != MAJ_ABSENTE)
        ligne_app(&m);
    else if (autre_jeu_ici())
        ligne_lab();
    else if (zone(cle(W_DECOR, 74), 1))
    {
        sous(0, 133, LARGEUR, 28);
        tx(6, 145, &POLICE_PETITE, C_SECOND, "Pour l'interface et la piste Accords.");
        tx(6, 157, &POLICE_PETITE, C_LEGENDE, "Gardée sur la carte, pour tous les projets.");
        d_clip_tout();
    }
}

// L'écran du haut : à refaire (P13)
static void haut_projet(void) { haut_connexion(); }
static void haut_ecran(void) { haut_connexion(); }
