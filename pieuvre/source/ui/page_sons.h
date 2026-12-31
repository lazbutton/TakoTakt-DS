// TakoTakt avec la pieuvre. Compo › Son : la vue des sons et le piano. Fiche P22 (avec lot_sons.h).
//
// En bas, au trait de la maquette (`ligneDuSon`, `basSon` et `piano` de maquette/pages.js). En haut : la carte du ciel (une famille est
// une constellation, un son une étoile ; celui qu'on écoute brille), le cactus quand la carte est vide ou absente, et la pieuvre au
// clavier dans l'onglet ♪.

#include "../dessins/piano.h"

// Les boutons de la vue : l'étoile et le ••• de chaque case, puis la ligne et le panneau.
enum
{
    BS_ETOILE = B_BIBLIO,               // + la case (8)
    BS_PLUS = B_BIBLIO + SONS_PAGE,     // + la case (8)
    BS_TRI = B_BIBLIO + 2 * SONS_PAGE,  // 16
    BS_CHERCHER,
    BS_PREC,                            // ‹ › d'une recherche
    BS_SUIV,
    BS_RETOUR,                          // le panneau ⋯
    BS_FAVORI,
    BS_ETIQUETTE,
    BS_RENOMMER,
    BS_DUPLIQUER,
    BS_SUPPRIMER,
};
_Static_assert(BS_SUPPRIMER < B_BIBLIO + 40, "les boutons de la vue des sons");

// Page Son

// Le piano de l'onglet ♪ : deux octaves et le C d'après, en touches de 16 pixels
#define PIANO_X 8
#define PIANO_Y 105
#define PIANO_H 53
#define PIANO_NOIRE_H 32
#define PIANO_TOUCHE 16
#define PIANO_BLANCHES 15

static int base_clavier(void)
{
    return 12 * (U.octave_clavier + 2);
}

// La note sous un point du piano de la page Son.
static int note_piano(int px, int py)
{
    int base = base_clavier();
    if (py < PIANO_Y + PIANO_NOIRE_H)
    {
        for (int k = 0; k < PIANO_BLANCHES - 1; k++)
        {
            if (k % 7 == 2 || k % 7 == 6)
                continue;
            int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 5;
            if (px >= bx && px < bx + 10)
                return base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        }
    }
    int k = borner((px - PIANO_X) / PIANO_TOUCHE, 0, PIANO_BLANCHES - 1);
    return base + 12 * (k / 7) + BLANCHES[k % 7];
}

// Le piano au trait, des colonnes xa à xb - 1 ; les touches qui sonnent (`on`, un bit par note depuis la plus grave) en blanc de la teinte de
// la piste.
static void peindre_piano(int xa, int xb, uint32_t on)
{
    const vue_t V = place_neuve(BAS, xa, PIANO_Y - 2, xb - xa, PIANO_H + 4);
    const vue_t F = vue_gras(&V, PART(0.7)), T = vue_teinte(&V, TEINTES_PISTES[U.piste]);
    const int droite = PIANO_X + PIANO_BLANCHES * PIANO_TOUCHE;
    if (xa > PIANO_X + 4 && xb < droite - 4)
        for (int k = 0; k < 2; k++)             // du cadre, on ne voit ici que ses deux longs côtés
            ligne(&V, PX(xa - 4), k ? PX(PIANO_Y + PIANO_H) : PX(PIANO_Y), PX(xb + 4), k ? PX(PIANO_Y + PIANO_H) : PX(PIANO_Y), GRIS_MOT);
    else
        cadre(&V, PX(PIANO_X - 1), PX(PIANO_Y - 1), PX(PIANO_BLANCHES * PIANO_TOUCHE + 2), PX(PIANO_H + 2), PX(3), GRIS_MOT);
    #define DEDANS(x, l) ((x) < xb + 2 && (x) + (l) > xa - 2)
    for (int i = 1; i < PIANO_BLANCHES; i++)
        if (DEDANS(PIANO_X + i * PIANO_TOUCHE, 1))
            ligne(&F, PX(PIANO_X + i * PIANO_TOUCHE), PX(PIANO_Y + 1), PX(PIANO_X + i * PIANO_TOUCHE), PX(PIANO_Y + PIANO_H - 1), FAIBLE);
    for (int i = 0; i < PIANO_BLANCHES; i++)
        if (on >> (12 * (i / 7) + BLANCHES[i % 7]) & 1 && DEDANS(PIANO_X + i * PIANO_TOUCHE, PIANO_TOUCHE))
            cadre(&T, PX(PIANO_X + i * PIANO_TOUCHE), PX(PIANO_Y), PX(PIANO_TOUCHE), PX(PIANO_H), PX(2), BLANC);
    for (int i = 0; i < PIANO_BLANCHES - 1; i++)
    {
        const int x = PIANO_X + (i + 1) * PIANO_TOUCHE - 5;
        if (i % 7 == 2 || i % 7 == 6 || !DEDANS(x, 10))
            continue;
        const bool elle_sonne = on >> (12 * (i / 7) + BLANCHES[i % 7] + 1) & 1;
        vider(&V, x, PIANO_Y, 10, PIANO_NOIRE_H);
        cadre(elle_sonne ? &T : &V, PX(x), PX(PIANO_Y - 1), PX(10), PX(PIANO_NOIRE_H + 1), PX(2), elle_sonne ? BLANC : GRIS_MOT);
    }
    #undef DEDANS
}

// Une note qui commence ou finit ne fait refaire que ses touches : le piano entier coûte cinq millisecondes.
static void piano(void)
{
    static uint32_t vues;               // les notes que montre l'écran
    ajouter(W_PIANO, 0, PIANO_X, PIANO_Y, PIANO_BLANCHES * PIANO_TOUCHE, PIANO_H);
    const int base = base_clavier();
    uint32_t on = 0;
    for (int n = 0; n <= 24; n++)
        on |= (uint32_t)(U.notes[base + n] == U.piste + 1) << n;
    const bool tout = zone(cle(W_DECOR, 33), sig(base, U.piste)), bouge = zone(cle(W_PIANO, 0), sig(on, 1));
    if (tout)
        peindre_piano(PIANO_X - 2, PIANO_X + PIANO_BLANCHES * PIANO_TOUCHE + 2, on);
    else if (bouge)
        for (int i = 0; i < PIANO_BLANCHES; i++)
        {
            const uint32_t change = on ^ vues;
            const int note = 12 * (i / 7) + BLANCHES[i % 7], x = PIANO_X + i * PIANO_TOUCHE;
            if (change >> note & 1)
                peindre_piano(x - 2, x + PIANO_TOUCHE + 2, on);
            if (i < PIANO_BLANCHES - 1 && i % 7 != 2 && i % 7 != 6 && change >> (note + 1) & 1)
                peindre_piano(x + PIANO_TOUCHE - 7, x + PIANO_TOUCHE + 7, on);
        }
    vues = on;
}

// − ou + de l'octave du piano.
static void signe_octave(int id, int x, bool plus)
{
    ajouter(W_BOUTON, id, x, 78, 30, 24);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig(sig(id, f), x)))
        return;
    const vue_t V = place_neuve(BAS, x, 78, 30, 24);
    if (f)
        croix_cadre(&V, x, 78, 30, 24);
    if (plus)
        signe_plus(&V, PX(x + 15), PX(89), CLAIR);
    else
        signe_moins(&V, PX(x + 15), PX(89), CLAIR);
}

// L'onglet ♪ : l'octave (son C le plus grave), puis le piano.
static void page_piano(void)
{
    if (zone(cle(W_DECOR, 32), 1))
    {
        const vue_t V = place_neuve(BAS, 0, 81, 46, 16);
        lib(&V, PX(6), PX(86), dire("Octave"), GRIS_MOT, GAUCHE);
    }
    signe_octave(B_OCT_MOINS, 48, false);
    char oct[8];
    texte_note(base_clavier(), oct);
    if (zone(cle(W_DECOR, 31), sig_texte(0, oct)))
    {
        const vue_t V = place_neuve(BAS, 79, 81, 35, 18);
        mot(&V, MOT_10, PX(97), PX(85), oct, BLANC, MILIEU);
    }
    signe_octave(B_OCT_PLUS, 114, true);
    piano();
}

// La ligne du son, la vue ouverte : sa page (ou la recherche), que ‹ › tournent, puis le tri et la loupe (lot_sons.h).
static void ligne_des_sons(void)
{
    fleche_du_son(biblio_fleche(B_PRE_PREC), 4, 12, -1);
    ajouter(W_BOUTON, B_SONS, 37, LIGNE_SON_Y, 122, 22);
    const bool f = focus(W_BOUTON, B_SONS);
    if (zone(cle(W_BOUTON, B_SONS), sig(sig(sig(f, 2), biblio_sig_titre()), nb_pages_sons())))
    {
        // (Le cadre commence trois pixels avant le mot.)
        const vue_t V = place_neuve(BAS, 34, LIGNE_SON_Y, 125, 22);
        if (f)
            croix_cadre(&V, 34, LIGNE_SON_Y, 125, 22);
        char t[64];
        biblio_titre(t);
        const int x = PX(37) + mot(&V, MOT_10, PX(37), PX(34), t, BLANC, GAUCHE);
        trait(&V, (pt_t[3]){ pt(x + PX(7), PX(41)), pt(x + PX(11), PX(36.5)), pt(x + PX(15), PX(41)) }, 3, BLANC);
    }
    biblio_ligne();
    fleche_du_son(biblio_fleche(B_PRE_SUIV), 222, 244, 1);
}

// La vue des sons : quatre rangées de deux, de 54 à 156
#define VUE_SONS_Y 54

// Le mot à droite d'une case : la famille d'un préréglage au premier de la sienne ; d'un son de la carte, son étiquette au premier de
// celles qui la portent, sinon son type. "" : rien.
static const char *mot_de_case(int k, int i, uint8_t marque)
{
    if (k < NB_PREREGLAGES && batterie_choisie())
        return i == 0 || batterie_famille(U.fut, k) != batterie_famille(U.fut, k - 1) ? dire(batterie_famille(U.fut, k)) : "";
    if (k < NB_PREREGLAGES)
        return i == 0 || famille_de(k) != famille_de(k - 1) ? dire(famille(k)) : "";
    const int e = marque & 0x7F;
    if (e && !(marque >> 7) && (i == 0 || k == NB_PREREGLAGES || (biblio_marque(k - 1, i - 1) & 0x7F) != e))
        return dire(biblio_nom_etiquette(e));
    return dire(biblio_nom_type(biblio_type(k, i)));
}

// La vue des sons : huit par page, en deux colonnes de quatre. La croix a son cadre ; celui de la piste est souligné de sa teinte ; à
// droite, la famille, l'étiquette ou le type (mot_de_case). Le toucher le fait entendre, le second le donne (lot_sons.h). Ceux de la
// carte ont un point : plein, un sample ; creux, des réglages ; un favori, son étoile. Celui qu'on écoute (sinon celui de la piste),
// s'il est de la carte, a son étoile et son •••. Sans aucun son, c'est l'écran du haut qui le dit.
static void vue_sons(int p, couleur_t c)
{
    (void)c;
    if (biblio_panneau_ouvert())
    {
        biblio_panneau();
        return;
    }
    const int outils = biblio_case_outils(U.page_sons);
    for (int i = 0; i < SONS_PAGE; i++)
    {
        const int k = biblio_place(U.page_sons, i);
        const int x = i % 2 ? 130 : 4, y = VUE_SONS_Y + i / 2 * 26;
        const bool la = k >= 0, lab = k >= NB_PREREGLAGES, sien = la && k == p, o = i == outils && lab;
        const bool f = la && focus(W_PREREGLAGE, i), fe = o && focus(W_BOUTON, BS_ETOILE + i), fp = o && focus(W_BOUTON, BS_PLUS + i);
        const char *nom = !la ? "" : (!lab ? dire_usine(k)
                              : (est_miroir() ? DU_CHEF.page[i] : sons_carte[k - NB_PREREGLAGES].entete.nom));
        const bool sample = lab && (est_miroir() ? DU_CHEF.samples >> i & 1 : !patch_de_place(k));
        if (la)
            ajouter(W_PREREGLAGE, i, x, y, o ? 74 : 122, 24);
        if (o)
        {
            ajouter(W_BOUTON, BS_ETOILE + i, x + 74, y, 24, 24);
            ajouter(W_BOUTON, BS_PLUS + i, x + 98, y, 24, 24);
        }
        const uint8_t marque = lab ? biblio_marque(k, i) : 0;
        const int type = lab ? biblio_type(k, i) : 0;
        const bool favori = marque >> 7;
        const char *droit = la && !o ? mot_de_case(k, i, marque) : "";
        if (!zone(cle(W_PREREGLAGE, i),
                  sig(sig_texte(sig_texte(sig(sig(sig(sig(sig(sig(k, sien), f), fe), fp), o), U.piste), nom), droit),
                      sig(sig(marque, sample), x * 256 + y + type * 65536))))
            continue;
        const vue_t V = place_neuve(BAS, x, y, 122, 24);
        if (!la)
            continue;
        const vue_t T = vue_teinte(&V, TEINTES_PISTES[U.piste]), G = vue_gras(&T, PART(0.6));
        if (f)
            croix_cadre(&V, x, y, 122, 24);
        else if (fe || fp)
            croix_cadre(&V, x + (fe ? 74 : 98), y, 24, 24);
        const bool blanc = f || sien || fe || fp;
        int x1 = x + 8;
        if (lab)
        {
            x1 = x + 17;
            if (sample)
                point_gris(f ? &T : &V, PX(x + 9), PX(y + 12), f ? BLANC : GRIS_MOT, PART(1.6));
            else
            {
                const vue_t R = vue_gras(&V, PART(0.6));
                anneau(&R, PX(x + 9), PX(y + 12), PX(1.8), f ? BLANC : GRIS_MOT);
            }
        }
        // La place du nom : jusqu'au mot de droite, qui s'en va le premier ; à côté de l'étoile et du •••, jusqu'à l'étoile.
        // Le type d'un sample du Lab, lui, reste, comme dans le jeu : le nom rapetisse, puis se coupe.
        const int etoile_l = favori && !o ? 14 : 0;
        int lr = droit[0] ? largeur_mot(MOT_7, droit) / PX(1) : 0;
        char t[NOM_MAX + 8];
        snprintf(t, sizeof(t), "%s", nom);
        if (lr && largeur_mot(MOT_10, t) > PX(x + 116 - x1 - lr - 6 - etoile_l))
        {
            droit = type && !o ? dire(biblio_nom_type(type)) : "";
            lr = droit[0] ? largeur_mot(MOT_7, droit) / PX(1) : 0;
        }
        const int taille = tenir(t, sizeof(t), o ? x + 84 - x1 : x + 116 - x1 - (lr ? lr + 6 : 0) - etoile_l);
        const int w = mot(&V, taille, PX(x1), PX(y + 7 + (taille == MOT_7)), t, blanc ? BLANC : CLAIR, GAUCHE);
        if (sien)
            ligne(&G, PX(x1), PX(y + 20.5), PX(x1) + w, PX(y + 20.5), BLANC);
        if (o)
        {
            etoile(favori ? &T : &V, PX(x + 90), PX(y + 12), favori ? BLANC : GRIS_MOT);
            for (int d = -5; d <= 5; d += 5)
                point_gris(&V, PX(x + 109 + d), PX(y + 12), CLAIR, PART(0.9));
            continue;
        }
        if (lr)
            lib(&V, PX(x + 116), PX(y + 9), droit, FAIBLE, DROITE);
        if (favori)
            etoile(&T, PX(x + 116 - (lr ? lr + 2 : 0) - 6), PX(y + 12), BLANC);
    }
}

// L'écran du haut de la vue des sons (celle d'un fût aussi) et du piano (l'aiguillage : HAUTS_SON, page_son.h).

// La case de la page qui porte la place k, −1 si aucune.
static int case_de_place(int k)
{
    for (int i = 0; k >= 0 && i < SONS_PAGE; i++)
        if (biblio_place(U.page_sons, i) == k)
            return i;
    return -1;
}

// Le son que le ciel montre : celui du panneau ou qu'on écoute (`ecoute`), sinon celui de la piste s'il est sur la page, sinon le
// premier de la page ; −1 : la page n'en a pas.
static int son_montre(bool *ecoute)
{
    int k = biblio_montre();
    *ecoute = k >= 0 && (biblio_panneau_ouvert() || case_de_place(k) >= 0);
    if (*ecoute)
        return k;
    k = batterie_choisie() ? futs_place() : son_courant();
    return case_de_place(k) >= 0 ? k : biblio_place(U.page_sons, 0);
}

static const char *nom_de_place(int k)
{
    if (k < NB_PREREGLAGES)
        return dire_usine(k);
    if (!est_miroir())
        return sons_carte[k - NB_PREREGLAGES].entete.nom;
    const int i = case_de_place(k);
    return i < 0 ? "" : DU_CHEF.page[i];
}

// Ce qu'est le son de la piste, sur la ligne de son nom.
static void bande_piano(void)
{
    bande_son(U.piste, NULL, resume_ecrit(resume_du_son));
}

static void bande_sons(void)
{
    if (batterie_choisie())
    {
        bande_fut();
        return;
    }
    char t[96];
    bool ecoute;
    const int k = son_montre(&ecoute), i = case_de_place(k);
    if (ecoute && k >= NB_PREREGLAGES && (!est_miroir() || i >= 0))
    {
        // Un son de la carte qu'on écoute : ce qu'il est.
        const bool sample = est_miroir() ? DU_CHEF.samples >> i & 1 : !patch_de_place(k);
        const int type = biblio_type(k, i);
        if (!sample)
            snprintf(t, sizeof(t), "%s", dire("Réglages seuls"));
        else if (type)
            snprintf(t, sizeof(t), "%s · %s", dire("Sample"), dire(biblio_nom_type(type)));
        else
            snprintf(t, sizeof(t), "%s", dire("Sample"));
    }
    else
    {
        bande_piano();
        return;
    }
    bande_son(U.piste, NULL, t);
}

// Ce que joue ce qui est choisi : le son de la piste ; pour un fût, son sample, sinon son modèle.
static const char *nom_du_choisi(void)
{
    if (!batterie_choisie())
        return nom_son_ecran(piste_son());
    const char *sample = futs_nom_sample(U.fut);
    return sample ? sample : dire_modele(U.fut, P->batterie.modele[U.fut]);
}

// La carte du ciel, celle d'un fût aussi ; la carte vide ou absente, le cactus.
static void haut_sons(void)
{
    bool ecoute;
    const int k = son_montre(&ecoute);
    if (k < 0)
    {
        const bool sans = est_miroir() ? DU_CHEF.pas_de_carte : !stockage_pret();
        etat_t E = { .v = { (int16_t)seq_joue() }, .actif = -1, .piste = -1 };
        E.nom = dire(sans ? "Pas de carte" : "Aucun son");
        E.dits[0] = dire(sans ? "Remets-la" : "Fais-en un dans le Lab");
        if (haut_du(dessin_cactus, &E, sig(sans, 1), seq_joue()))
            haut_dessin(dessin_cactus, &E);
    }
    else
    {
        static char nom[NOM_MAX + 8];
        // L'étoile choisie bat à chaque note : en jouant, ou tant qu'on écoute le son (un miroir n'a pas la note écoutée ici).
        const bool bat = !batterie_choisie() && (seq_joue() || biblio_montre() >= 0);
        etat_t E = { .actif = -1, .piste = (int8_t)(bat ? piste_son() : -1), .cachette = (uint8_t)elle(), .nom = nom };
        // Le nom : celui qu'on écoute, sinon le son de la piste ; la constellation, celle de la page.
        snprintf(nom, sizeof(nom), "%s", ecoute ? nom_de_place(k) : nom_du_choisi());
        if (k >= NB_PREREGLAGES)
        {
            E.v[0] = 3;             // la carte : le cerf-volant des solos
            E.v[1] = (int16_t)(k - NB_PREREGLAGES);
            E.v[2] = (int16_t)biblio_visibles();
            E.dits[0] = dire("Carte");
        }
        else if (batterie_choisie())
        {
            // Un modèle du fût : ses familles ont leurs figures à elles.
            static const uint8_t FIGURE[] = { 5, 2, 1, 6, 4, 7, 0, 8 };
            const int de = batterie_famille_voisine(U.fut, k, 0), a = batterie_famille_voisine(U.fut, k, 1);
            int rang = 0;
            for (int m = 0; m != de && rang < (int)sizeof(FIGURE) - 1; m = batterie_famille_voisine(U.fut, m, 1))
                rang++;
            E.v[0] = FIGURE[rang];
            E.v[1] = (int16_t)(batterie_rang(U.fut, k) - batterie_rang(U.fut, de));
            E.v[2] = (int16_t)(batterie_rang(U.fut, a > de ? a : nb_modeles_fut(U.fut)) - batterie_rang(U.fut, de));
            E.dits[0] = dire(batterie_famille(U.fut, k));
        }
        else
        {
            const int f = famille_de(k), de = debut_famille(f);
            int a = NB_PREREGLAGES;                             // la famille d'après commence là
            for (int g = f + 1; g < FAMILLE_CARTE; g++)
                if (debut_famille(g) >= 0)
                {
                    a = debut_famille(g);
                    break;
                }
            // Dans l'ordre de FAMILLES (sons.h). Les accords courts partagent la clé des claviers, à leur nom.
            static const uint8_t FIGURE[] = { 0, 1, 2, 2, 3, 8, 4, 5, 6, 7 };
            _Static_assert(sizeof(FIGURE) == FAMILLE_CARTE, "une figure du ciel par famille");
            E.v[0] = f < 0 ? 0 : FIGURE[f];
            if (f == 3)
                E.dits[0] = dire("Stabs");
            E.v[1] = (int16_t)(k - de);
            E.v[2] = (int16_t)(a - de);
        }
        if (haut_du(dessin_ciel, &E, sig_texte(sig(k >= NB_PREREGLAGES, E.v[2]), nom), seq_joue()))
            haut_dessin(dessin_ciel, &E);
    }
    bande_sons();
}

// La pieuvre au clavier : ses mains sur les notes qui sonnent ; à défaut, sur la dernière jouée.
static void haut_piano(void)
{
    piano_t K = { 0 };
    for (int n = 0; n < 128 && K.nb < PIANO_NOTES; n++)
        if (U.notes[n] == U.piste + 1)
            K.n[K.nb++] = (uint8_t)n;
    K.tenues = (uint8_t)((1 << K.nb) - 1);
    const note_jouee_t *q = &MUSIQUE.note[piste_son()];
    if (!K.nb && q->age < JAMAIS)
    {
        K.n[0] = q->note;
        K.nb = 1;
    }
    uint32_t s = sig(sig(K.nb, K.tenues), U.piste);
    for (int i = 0; i < K.nb; i++)
        s = sig(s, K.n[i]);
    etat_t E = { .actif = -1, .piste = (int8_t)piste_son(), .plus = &K };
    E.dits[0] = dire(NOMS_PISTES[U.piste]);
    E.nom = nom_son_ecran(piste_son());
    if (haut_du(dessin_piano, &E, sig_texte(s, E.nom), seq_joue()))
        haut_dessin(dessin_piano, &E);
    bande_piano();
}
