// Essai d'interface, fiche E22 de PLAN-SAMPLER.md (../source/ui/lot_sons.h) :
// la vue des sons : pré-écoute, favoris, étiquettes, renommer.
//
// Un fragment d'interface.c, qui l'inclut juste avant main : tout ce qu'il
// définit plus haut se voit d'ici (VERIFIER, titre, demarrer, image, attendre,
// touche, stylet, toucher, toucher_en_tenant, present, regler, capture,
// verifier_ecrans, verifier_projet, cibles_compo, ouvrir_projet, sons_du_lab,
// poser_sample…). verifier_ecrans() compare les deux écrans à un dessin
// complet : appelle-le après chaque geste, puis capture("…") (les captures
// vont dans captures/interface/captures/ : regarde-les). Le miroir : mène par la box et
// garde tes pages (garder_page), puis rejoins un faux chef qui les montre
// (faux_chef_miroir) et compare l'écran du bas, comme essai_miroir.

// Les boutons de la vue (l'ordre de l'énumération de lot_sons.h).
#define BIB_ETOILE(i) (B_BIBLIO + (i))
#define BIB_PLUS(i) (B_BIBLIO + 8 + (i))
#define BIB_TRI (B_BIBLIO + 16)
#define BIB_CHERCHER (B_BIBLIO + 17)
#define BIB_PREC (B_BIBLIO + 18)
#define BIB_SUIV (B_BIBLIO + 19)
#define BIB_RETOUR (B_BIBLIO + 20)
#define BIB_FAVORI (B_BIBLIO + 21)
#define BIB_ETIQUETTE (B_BIBLIO + 22)
#define BIB_RENOMMER (B_BIBLIO + 23)
#define BIB_DUPLIQUER (B_BIBLIO + 24)
#define BIB_SUPPRIMER (B_BIBLIO + 25)

#define PAGE_CARTE ((NB_PREREGLAGES + 7) / 8)

// La carte des essais, dans l'ordre des dates : Verre doux (un patch), Aurora
// (un sample), Nuit blanche (un sample), Brume large (un patch), petit (un
// sample). Rangée par nom : Aurora, Brume large, Nuit blanche, petit, Verre doux.
static void biblio_carte(void)
{
    brume_large = PREREGLAGES[prereglage_nomme("Brume")].patch;
    brume_large.p[P_COUPURE] ^= 5;
    brume_large.p[P_VOLUME] = 71;
    poser_son("Verre doux", &PREREGLAGES[prereglage_nomme("Verre")].patch);
    poser_aurora("Aurora");
    poser_son("Nuit blanche", NULL);
    poser_son("Brume large", &brume_large);
    poser_sample("petit", 20000);
}

// La page Son de la piste choisie, sa vue à la première page de la carte.
static void biblio_ouvrir(void)
{
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_sons() < 0)
        toucher(W_BOUTON, B_SONS);      // (la vue relit la carte : stockage_vivant)
    for (int i = 0; i < 16 && ui_essai_sons() != PAGE_CARTE; i++)
        toucher(W_BOUTON, B_PRE_PREC);
    VERIFIER(ui_essai_sons() == PAGE_CARTE, "la carte : page %d", ui_essai_sons());
}

// La case tenue au stylet (lâchée par biblio_lacher_la).
static void biblio_tenir(int i)
{
    int x, y;
    VERIFIER(ui_essai_centre(W_PREREGLAGE, i, &x, &y), "la case %d n'est pas là", i);
    image(0, true, x, y);
    image(0, true, x, y);
    attendre(0);
}

static void biblio_lacher_la(int i)
{
    int x, y;
    if (!ui_essai_centre(W_PREREGLAGE, i, &x, &y))
        x = y = 0;
    image(0, false, x, y);
}

// Le nom que dit la piste après avoir donné la case i (deux touchers).
static const char *biblio_donner(int i)
{
    toucher(W_PREREGLAGE, i);
    toucher(W_PREREGLAGE, i);
    return ui_essai_nom_son(P.solo ? 0 : ui_essai_piste());
}

// La case qui porte l'étoile et le ⋯, −1 : aucune.
static int biblio_case_marquee(void)
{
    for (int i = 0; i < 8; i++)
        if (present(W_BOUTON, BIB_PLUS(i)))
            return i;
    return -1;
}

static bool biblio_sur_la_carte(const char *fichier)
{
    son_ouvert_t o;
    if (!stockage_son_ouvrir(fichier, &o))
        return false;
    stockage_son_fermer(&o);
    return true;
}

static void essai_biblio_ecoute(void)
{
    titre("Vue des sons : un premier toucher fait entendre sans rien donner, le second donne ; A donne");
    demarrer();
    toucher(W_ONGLET, PAGE_SON);
    const int t = P.solo ? 0 : ui_essai_piste();
    toucher(W_BOUTON, B_SONS);
    projet_t avant = P;
    biblio_tenir(3);
    VERIFIER(!memcmp(&P, &avant, sizeof(P)), "la pré-écoute a écrit au projet");
    VERIFIER(synthe_voix_actives() > 0, "%s écouté : %d voix", PREREGLAGES[3].nom, synthe_voix_actives());
    VERIFIER(!memcmp(synthe_lire_patch(t), &PREREGLAGES[3].patch, sizeof(patch_t)), "%s : le synthé ne le joue pas",
             PREREGLAGES[3].nom);
    verifier_projet();
    verifier_ecrans();
    capture("biblio-ecoute");
    biblio_lacher_la(3);
    attendre(60 * 4);
    VERIFIER(synthe_voix_actives() == 0, "%d voix après avoir lâché", synthe_voix_actives());
    // Lâché, le synthé garde le son écouté (sa queue reste la sienne).
    VERIFIER(!memcmp(synthe_lire_patch(t), &PREREGLAGES[3].patch, sizeof(patch_t)), "lâché : le synthé a repris");
    toucher(W_PREREGLAGE, 3);
    VERIFIER(prereglage_de(t) == 3, "le second toucher n'a pas donné : préréglage %d", prereglage_de(t));
    VERIFIER(!memcmp(synthe_lire_patch(t), &PREREGLAGES[3].patch, sizeof(patch_t)), "donné : le synthé ne le joue pas");
    attendre(60 * 4);
    verifier_ecrans();

    titre("Vue des sons : la vue fermée ou la piste changée, le synthé reprend le son de la piste");
    toucher(W_PREREGLAGE, 5);
    VERIFIER(memcmp(synthe_lire_patch(t), &P.pistes[t].patch, sizeof(patch_t)), "rien n'est écouté");
    toucher(W_BOUTON, B_SONS);      // fermée
    VERIFIER(!memcmp(synthe_lire_patch(t), &P.pistes[t].patch, sizeof(patch_t)) && prereglage_de(t) == 3,
             "la vue fermée : le synthé garde l'écouté");
    verifier_ecrans();
    toucher(W_BOUTON, B_SONS);
    toucher(W_PREREGLAGE, 6);
    const int autre = t == PISTE_BASSE ? PISTE_ARPEGE : PISTE_BASSE;
    toucher(W_PISTE, autre);
    VERIFIER(P.solo || !memcmp(synthe_lire_patch(t), &P.pistes[t].patch, sizeof(patch_t)),
             "la piste changée : le synthé garde l'écouté sur l'ancienne");
    toucher(W_PISTE, t);
    verifier_projet();
    verifier_ecrans();
    // A donne tout de suite, même après une écoute (le premier son touché, →,
    // A : le deuxième) ; B referme.
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_SONS);
    toucher(W_PREREGLAGE, 0);
    touche(KEY_RIGHT);
    touche(KEY_A);
    VERIFIER(prereglage_de(t) == 1, "A : préréglage %d", prereglage_de(t));
    VERIFIER(!memcmp(synthe_lire_patch(t), &P.pistes[t].patch, sizeof(patch_t)), "A : le synthé ne joue pas le donné");
    touche(KEY_B);
    VERIFIER(ui_essai_sons() < 0, "B ne referme pas la vue");
    verifier_ecrans();

    titre("Vue des sons : un sample de la carte s'écoute sans peser au projet, puis se donne");
    biblio_carte();
    biblio_ouvrir();
    avant = P;
    biblio_tenir(0);        // Aurora
    patch_t attendu = patch_aurora();
    attendu.p[P_DEMITONS] = 24;
    attendu.p[P_DESACCORD] = 50;
    attendu.p[P_MIX] = 0;
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && samples_etat(t) == SAMPLE_AUCUN && samples_poids() == 0,
             "Aurora écoutée : le projet la nomme (« %s », %u octets)", P.samples[t], samples_poids());
    VERIFIER(synthe_voix_actives() > 0 && !memcmp(synthe_lire_patch(t), &attendu, sizeof(patch_t)),
             "Aurora écoutée : %d voix, pas ses réglages", synthe_voix_actives());
    verifier_ecrans();
    capture("biblio-ecoute-sample");
    biblio_lacher_la(0);
    attendre(60 * 6);
    toucher(W_PREREGLAGE, 0);
    VERIFIER(!strcmp(P.samples[t], "aurora") && samples_etat(t) == SAMPLE_PRET
                 && !strcmp(ui_essai_message(), MACHINE_FORTE ? "654 Ko chargés, il en reste 63 345 Ko"
                                                             : "654 Ko chargés, il en reste 1 393 Ko"),
             "Aurora donnée : « %s », état %d, « %s »", P.samples[t], samples_etat(t), ui_essai_message());
    verifier_projet();
    verifier_ecrans();
    // Le sien se réécoute sans rien charger.
    toucher(W_PREREGLAGE, 0);
    VERIFIER(!strcmp(P.samples[t], "aurora"), "réécoutée : « %s »", P.samples[t]);
    // Un sample pendant qu'une piste en joue un : l'écoute s'efface devant lui.
    toucher(W_PREREGLAGE, 2);       // Nuit blanche, écoutée
    VERIFIER(!strcmp(P.samples[t], "aurora"), "Nuit blanche écoutée : « %s »", P.samples[t]);
    toucher(W_BOUTON, B_SONS);
    verifier_projet();
    verifier_ecrans();

    titre("Vue des sons : sur la DS qui joue, un sample ne s'ouvre pas pour l'écouter");
    biblio_ouvrir();
    stockage_vivant = false;
    touche(KEY_START);
    VERIFIER(seq_joue(), "la lecture ne part pas");
    avant = P;
    toucher(W_PREREGLAGE, 2);       // Nuit blanche
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && strstr(ui_essai_message(), "Arrête la lecture"),
             "en jouant : « %s »", ui_essai_message());
    verifier_ecrans();
    capture("biblio-ds-joue");
    toucher(W_PREREGLAGE, 2);       // le second toucher donne tout de même
    VERIFIER(!strcmp(P.samples[t], "nuit_blanche"), "le second toucher : « %s »", P.samples[t]);
    // Et un patch s'écoute en jouant : il est déjà en mémoire.
    avant = P;
    biblio_tenir(1);        // Brume large
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && !memcmp(synthe_lire_patch(t), &brume_large, sizeof(patch_t)),
             "un patch en jouant : pas écouté");
    biblio_lacher_la(1);
    touche(KEY_START);
    stockage_vivant = true;
    verifier_ecrans();
}

static void essai_biblio_rangement(void)
{
    titre("Vue des sons : le tri par nom ou par date");
    demarrer();
    biblio_carte();
    biblio_ouvrir();
    VERIFIER(!strcmp(biblio_donner(0), "Aurora"), "par nom : « %s »", ui_essai_nom_son(ui_essai_piste()));
    toucher(W_BOUTON, BIB_TRI);
    verifier_ecrans();
    capture("biblio-tri-date");
    VERIFIER(!strcmp(biblio_donner(0), "petit"), "par date : « %s »", ui_essai_nom_son(ui_essai_piste()));
    VERIFIER(!strcmp(biblio_donner(4), "Verre doux"), "par date, le dernier : « %s »", ui_essai_nom_son(ui_essai_piste()));
    toucher(W_BOUTON, BIB_TRI);
    VERIFIER(!strcmp(biblio_donner(0), "Aurora"), "de nouveau par nom : « %s »", ui_essai_nom_son(ui_essai_piste()));
    verifier_ecrans();

    titre("Vue des sons : l'étoile met un son devant");
    const int t = P.solo ? 0 : ui_essai_piste();
    toucher(W_PREREGLAGE, 4);       // Verre doux : écouté, son étoile avec lui
    VERIFIER(biblio_case_marquee() == 4, "l'étoile à la case %d", biblio_case_marquee());
    toucher(W_BOUTON, BIB_ETOILE(4));
    verifier_ecrans();
    capture("biblio-favori");
    VERIFIER(biblio_case_marquee() == 0, "favori : la case marquée est %d", biblio_case_marquee());
    VERIFIER(!strcmp(biblio_donner(0), "Verre doux") && !P.samples[t][0], "favori devant : « %s »",
             ui_essai_nom_son(t));
    toucher(W_PREREGLAGE, 0);
    toucher(W_BOUTON, BIB_ETOILE(0));
    VERIFIER(!strcmp(biblio_donner(0), "Aurora"), "sans étoile : « %s »", ui_essai_nom_son(t));
    verifier_ecrans();

    titre("Vue des sons : le panneau du ⋯, les étiquettes rangent la carte");
    toucher(W_PREREGLAGE, 3);       // petit, écouté
    toucher(W_BOUTON, BIB_PLUS(3));
    VERIFIER(present(W_BOUTON, BIB_RETOUR) && present(W_BOUTON, BIB_SUPPRIMER) && !present(W_PREREGLAGE, 0),
             "le panneau n'est pas là");
    VERIFIER(!memcmp(synthe_lire_patch(t), &P.pistes[t].patch, sizeof(patch_t)), "le panneau ouvert : l'écoute reste");
    verifier_ecrans();
    capture("biblio-panneau");
    toucher(W_BOUTON, BIB_ETIQUETTE);
    verifier_ecrans();
    capture("biblio-etiquette");
    toucher(W_BOUTON, BIB_RETOUR);
    VERIFIER(present(W_PREREGLAGE, 0), "Retour ne ferme pas le panneau");
    verifier_ecrans();
    capture("biblio-groupes");
    VERIFIER(!strcmp(biblio_donner(0), "petit"), "rangé par étiquette : « %s »", ui_essai_nom_son(t));
    // Neuf de plus : plus d'étiquette.
    toucher(W_BOUTON, BIB_PLUS(0));
    for (int i = 0; i < 9; i++)
        toucher(W_BOUTON, BIB_ETIQUETTE);
    toucher(W_BOUTON, BIB_RETOUR);
    VERIFIER(!strcmp(biblio_donner(0), "Aurora"), "sans étiquette : « %s »", ui_essai_nom_son(t));
    verifier_ecrans();

    titre("Vue des sons : la recherche au clavier, sans majuscule ni accent, par le nom ou l'étiquette");
    toucher(W_BOUTON, BIB_CHERCHER);
    VERIFIER(ui_essai_page() == PAGE_CLAVIER, "le clavier : page %d", ui_essai_page());
    verifier_ecrans();
    capture("biblio-clavier-chercher");
    taper("br");
    toucher(W_BOUTON, B_CLAVIER_OK);
    VERIFIER(ui_essai_page() == PAGE_SON && ui_essai_sons() == PAGE_CARTE, "après : page %d, vue %d", ui_essai_page(),
             ui_essai_sons());
    VERIFIER(present(W_PREREGLAGE, 0) && !present(W_PREREGLAGE, 1) && present(W_BOUTON, BIB_PREC)
                 && !present(W_BOUTON, B_PRE_PREC),
             "« br » : un seul résultat");
    verifier_ecrans();
    capture("biblio-recherche");
    toucher(W_BOUTON, BIB_SUIV);
    VERIFIER(ui_essai_sons() == PAGE_CARTE, "une seule page de résultats : %d", ui_essai_sons());
    VERIFIER(!strcmp(biblio_donner(0), "Brume large"), "le résultat : « %s »", ui_essai_nom_son(t));
    toucher(W_BOUTON, BIB_CHERCHER);
    VERIFIER(present(W_BOUTON, B_PRE_PREC) && present(W_PREREGLAGE, 4), "la recherche ne s'efface pas");
    verifier_ecrans();
    toucher(W_BOUTON, BIB_CHERCHER);
    taper("zzz");
    toucher(W_BOUTON, B_CLAVIER_OK);
    VERIFIER(strstr(ui_essai_message(), "Aucun son") && present(W_BOUTON, B_PRE_PREC), "rien trouvé : « %s »",
             ui_essai_message());
    verifier_ecrans();
    // Par le nom français de l'étiquette.
    VERIFIER(stockage_son_marquer("petit", 0, "Snare"), "petit ne se marque pas");
    toucher(W_BOUTON, B_SONS);
    biblio_ouvrir();
    toucher(W_BOUTON, BIB_CHERCHER);
    taper("caisse");
    toucher(W_BOUTON, B_CLAVIER_OK);
    VERIFIER(present(W_PREREGLAGE, 0) && !present(W_PREREGLAGE, 1) && !strcmp(biblio_donner(0), "petit"),
             "« caisse » : « %s »", ui_essai_nom_son(t));
    // Une autre page de l'appli : la recherche s'oublie.
    toucher(W_ONGLET, PAGE_PAS);
    biblio_ouvrir();
    VERIFIER(present(W_BOUTON, B_PRE_PREC) && present(W_PREREGLAGE, 4), "la recherche survit à un changement de page");
    verifier_ecrans();
}

static void essai_biblio_fichiers(void)
{
    titre("Vue des sons : renommer garde la piste, son second sample et son fût");
    demarrer();
    biblio_carte();
    biblio_ouvrir();
    const int t = P.solo ? 0 : ui_essai_piste();
    VERIFIER(!strcmp(biblio_donner(0), "Aurora"), "Aurora : « %s »", ui_essai_nom_son(t));
    const int autre = t == PISTE_BASSE ? PISTE_ARPEGE : PISTE_BASSE;
    strcpy(P.samples2[autre], "aurora");
    strcpy(P.samples_futs[1], "aurora");
    attendre(4);
    toucher(W_BOUTON, BIB_PLUS(0));
    toucher(W_BOUTON, BIB_RENOMMER);
    VERIFIER(ui_essai_page() == PAGE_CLAVIER, "le clavier : page %d", ui_essai_page());
    verifier_ecrans();
    capture("biblio-clavier-renommer");
    // Annuler ne change rien, le panneau reste.
    toucher(W_BOUTON, B_CLAVIER_ANNULER);
    VERIFIER(present(W_BOUTON, BIB_RENOMMER) && biblio_sur_la_carte("aurora"), "Annuler");
    verifier_ecrans();
    toucher(W_BOUTON, BIB_RENOMMER);
    taper("boreale");
    toucher(W_BOUTON, B_CLAVIER_OK);
    VERIFIER(biblio_sur_la_carte("boreale") && !biblio_sur_la_carte("aurora"), "le fichier n'est pas renommé");
    VERIFIER(!strcmp(P.samples[t], "boreale") && !strcmp(P.samples2[autre], "boreale")
                 && !strcmp(P.samples_futs[1], "boreale") && samples_etat(t) == SAMPLE_PRET,
             "le projet : « %s », « %s », « %s », état %d", P.samples[t], P.samples2[autre], P.samples_futs[1],
             samples_etat(t));
    // (Le clavier met la majuscule du début.)
    VERIFIER(strstr(ui_essai_message(), "Renommé") && !strcmp(ui_essai_nom_son(t), "Boreale"),
             "« %s », « %s »", ui_essai_message(), ui_essai_nom_son(t));
    VERIFIER(present(W_BOUTON, BIB_DUPLIQUER), "le panneau n'est plus là");
    verifier_projet();
    verifier_ecrans();
    capture("biblio-renomme");

    titre("Vue des sons : dupliquer");
    toucher(W_BOUTON, BIB_DUPLIQUER);
    VERIFIER(biblio_sur_la_carte("boreale_2") && biblio_sur_la_carte("boreale") && !strcmp(P.samples[t], "boreale")
                 && strstr(ui_essai_message(), "Copié") && present(W_PREREGLAGE, 0),
             "la copie : « %s »", ui_essai_message());
    verifier_projet();
    verifier_ecrans();
    capture("biblio-copie");

    titre("Vue des sons : supprimer se touche deux fois ; la piste revient à son patch, le fût à son modèle");
    const int i = biblio_case_marquee();        // le son de la piste
    VERIFIER(i >= 0, "pas de ⋯ sur le son de la piste");
    if (i < 0)
        return;
    toucher(W_BOUTON, BIB_PLUS(i));
    toucher(W_BOUTON, BIB_SUPPRIMER);
    VERIFIER(biblio_sur_la_carte("boreale") && strstr(ui_essai_message(), "Appuie encore"), "un toucher : « %s »",
             ui_essai_message());
    verifier_ecrans();
    capture("biblio-supprimer");
    toucher(W_BOUTON, BIB_SUPPRIMER);
    VERIFIER(!biblio_sur_la_carte("boreale") && biblio_sur_la_carte("boreale_2"), "le fichier est encore là");
    VERIFIER(!P.samples[t][0] && !P.samples2[autre][0] && !P.samples_futs[1][0] && samples_etat(t) == SAMPLE_AUCUN,
             "le projet : « %s », « %s », « %s »", P.samples[t], P.samples2[autre], P.samples_futs[1]);
    VERIFIER(strstr(ui_essai_message(), "supprimé") && present(W_PREREGLAGE, 0), "« %s »", ui_essai_message());
    verifier_projet();
    verifier_ecrans();
    capture("biblio-supprime");

    titre("Vue des sons : sur la DS qui joue, la carte ne s'écrit pas");
    toucher(W_PREREGLAGE, 0);
    const int j = biblio_case_marquee();
    VERIFIER(j >= 0, "pas de ⋯ sur le son écouté");
    if (j < 0)
        return;
    toucher(W_BOUTON, BIB_PLUS(j));
    stockage_vivant = false;
    touche(KEY_START);
    static const int BOUTONS[] = { BIB_FAVORI, BIB_ETIQUETTE, BIB_DUPLIQUER, BIB_SUPPRIMER, BIB_RENOMMER };
    for (unsigned n = 0; n < sizeof(BOUTONS) / sizeof(BOUTONS[0]); n++)
    {
        toucher(W_BOUTON, BOUTONS[n]);
        VERIFIER(strstr(ui_essai_message(), "Arrête la lecture") && ui_essai_page() == PAGE_SON,
                 "en jouant, le bouton %u : « %s »", n, ui_essai_message());
    }
    verifier_ecrans();
    touche(KEY_START);
    stockage_vivant = true;
}

// Le type d'un son de la fausse carte : « TYPE » entre son en-tête et la suite,
// comme le Lab le pose (type < 0 : le fichier tel quel, reposé). Il redevient
// le plus récent.
static void biblio_typer(const char *fichier, int type)
{
    const uint32_t plus = type < 0 ? 0 : 20;
    son_ouvert_t o;
    VERIFIER(stockage_son_ouvrir(fichier, &o) && o.octets + plus <= sizeof(son_octets), "« %s » à typer", fichier);
    uint8_t *t = son_octets;
    stockage_son_lire(&o, 0, t, FSON_ENTETE);
    stockage_son_lire(&o, FSON_ENTETE, t + FSON_ENTETE + plus, o.octets - FSON_ENTETE);
    const uint32_t n = o.octets + plus;
    stockage_son_fermer(&o);
    if (plus)
    {
        uint8_t *m = t + FSON_ENTETE;
        memset(m, 0, plus);
        memcpy(m, "TYPE\1", 5);
        m[12] = (uint8_t)type;
        const uint32_t c1 = fson_crc(0, m, 8), c2 = fson_crc(0, m + 12, 4);
        memcpy(m + 8, &c1, 4);
        memcpy(m + 16, &c2, 4);
        memcpy(t + 8, &n, 4);
        const uint32_t c = fson_crc(0, t, 60);
        memcpy(t + 60, &c, 4);
    }
    VERIFIER(stockage_son_supprimer(fichier), "« %s » ne s'ôte pas", fichier);
    faux_son(fichier, t, n);
}

// Les pixels de l'écran du bas qui diffèrent d'« avant », dans un rectangle.
static int biblio_ecart(const uint16_t *avant, int x, int y, int l, int h)
{
    const uint16_t *bas = dessin_image(BAS);
    int n = 0;
    for (int j = y; j < y + h; j++)
        for (int i = x; i < x + l; i++)
            n += bas[j * LARGEUR + i] != avant[j * LARGEUR + i];
    return n;
}

// La vue relue de la carte, à la première page de celle-ci, le focus au même
// endroit.
static void biblio_rouvrir(void)
{
    toucher(W_ONGLET, PAGE_PAS);
    biblio_ouvrir();
    attendre(4);
}

static void essai_biblio_types(void)
{
    titre("Vue des sons : le type d'un sample du Lab, à côté de son nom ; un son qui n'en dit pas ne change pas");
    demarrer();
    faux_carte(true);
    // Par nom : A à H ; E sans type, F un patch qui en dirait un.
    static const char *const NOMS[8] = { "Ah longue", "Batterie", "Cour", "Drone de la nuit", "Eau", "Fil", "Grange", "Hiver" };
    static const char *const FICHIERS[8] = { "ah_longue", "batterie", "cour", "drone_de_la_nuit", "eau", "fil", "grange", "hiver" };
    static const int TYPES[8] = { FSON_TYPE_NOTE, FSON_TYPE_KIT, FSON_TYPE_LOOP, FSON_TYPE_CLOUD, -1, FSON_TYPE_TAPE,
                                  FSON_TYPE_TALK, FSON_TYPE_PLUCK };
    for (int i = 0; i < 8; i++)
        poser_son(NOMS[i], i == 5 ? &brume_large : NULL);
    biblio_rouvrir();
    static uint16_t avant[HAUTEUR * LARGEUR];
    memcpy(avant, dessin_image(BAS), sizeof(avant));
    // Un type à venir : l'écran d'un son sans type.
    for (int i = 0; i < 8; i++)
        biblio_typer(FICHIERS[i], 9);
    biblio_rouvrir();
    VERIFIER(biblio_ecart(avant, 0, 0, LARGEUR, HAUTEUR) == 0, "un type à venir se montre");
    faux_carte(true);
    for (int i = 0; i < 8; i++)
        poser_son(NOMS[i], i == 5 ? &brume_large : NULL);
    for (int i = 0; i < 8; i++)
        if (TYPES[i] >= 0)
            biblio_typer(FICHIERS[i], TYPES[i]);
    biblio_rouvrir();
    int dans = 0;
    for (int i = 0; i < 8; i++)
    {
        const int e = biblio_ecart(avant, i % 2 ? 130 : 4, 54 + i / 2 * 26, 122, 24);
        dans += e;
        VERIFIER((e > 0) == (i != 4 && i != 5), "« %s » : %d pixels changés", NOMS[i], e);
    }
    VERIFIER(biblio_ecart(avant, 0, 0, LARGEUR, HAUTEUR) == dans, "le type déborde de sa case");
    verifier_ecrans();
    capture("biblio-types");

    titre("Vue des sons : le type avec un favori, une étiquette, et sur le son choisi");
    VERIFIER(stockage_son_marquer("grange", 1, "") && stockage_son_marquer("cour", 0, "Loop")
                 && stockage_son_marquer("batterie", 0, "Loop") && stockage_son_marquer("hiver", 0, "Kick"), "marquer");
    biblio_typer("eau", FSON_TYPE_WAVE);
    biblio_rouvrir();
    verifier_ecrans();
    capture("biblio-types-ranges");
    const int t = P.solo ? 0 : ui_essai_piste();
    for (int i = 0; i < 8; i++)
    {
        biblio_donner(i);
        verifier_ecrans();
        verifier_projet();
        if (i == 1)
            capture("biblio-types-choisi");
    }

    titre("Son : le type du sample de la piste, à côté de son nom ; rien pour un préréglage");
    // La même carte, avec les types puis sans : seule la ligne du nom change.
    static const struct { int i; const char *capture; } LUS[] = { { 6, "son-type" }, { 3, "son-type-long" } };
    for (unsigned n = 0; n < 2; n++)
    {
        const int lu = LUS[n].i;
        for (int types = 1; types >= 0; types--)
        {
            faux_carte(true);
            for (int i = 0; i < 8; i++)
                poser_son(NOMS[i], i == 5 ? &brume_large : NULL);
            for (int i = 0; types && i < 8; i++)
                if (TYPES[i] >= 0)
                    biblio_typer(FICHIERS[i], TYPES[i]);
            biblio_rouvrir();
            biblio_donner(lu);
            VERIFIER(!strcmp(ui_essai_nom_son(t), NOMS[lu]), "« %s » au lieu de « %s »", ui_essai_nom_son(t), NOMS[lu]);
            toucher(W_BOUTON, B_SONS);
            attendre(300);          // le message du chargement s'efface
            verifier_ecrans();
            if (types)
            {
                capture(LUS[n].capture);
                memcpy(avant, dessin_image(BAS), sizeof(avant));
            }
        }
        const int ligne = biblio_ecart(avant, 37, 28, 182, 22);
        VERIFIER(ligne > 0, "« %s » : la ligne ne dit pas son type", NOMS[lu]);
        VERIFIER(biblio_ecart(avant, 0, 0, LARGEUR, HAUTEUR) == ligne, "« %s » : le type change autre chose que sa ligne",
                 NOMS[lu]);
    }
}

// Un nuage du Lab porte, derrière sa prise, une nappe qui tourne : la piste y part (Départ ›
// Boucle). Tout autre son part de son début, un nuage dont la boucle est dans la prise aussi.
static void essai_biblio_depart(void)
{
    titre("Vue des sons : un nuage du Lab part dans sa nappe ; les autres, de leur début");
    demarrer();
    faux_carte(true);
    static const struct { const char *nom, *fichier; int type, de, a, tete; bool depart; } SONS[] =
    {
        { "Avec nappe", "avec_nappe", FSON_TYPE_CLOUD, 10, 60, 12000, true },
        { "Boucle lue", "boucle_lue", FSON_TYPE_CLOUD, 0, 127, 12000, false },
        { "Court", "court", FSON_TYPE_CLOUD, 10, 60, 24000, false },       // sans boucle
        { "Dit nappe", "dit_nappe", FSON_TYPE_PAD, 10, 60, 12000, false },
    };
    static int16_t ech[24000];
    for (int i = 0; i < 24000; i++)
        ech[i] = (int16_t)(i * 331 % 20000 - 10000);
    for (int i = 0; i < 4; i++)
    {
        uint8_t grain[GRAIN_OCTETS];
        grain_defaut(grain);
        grain[G_LECTURE] = LECTURE_GRAINS;
        grain[G_FENETRE_DE] = (uint8_t)SONS[i].de;
        grain[G_FENETRE_A] = (uint8_t)SONS[i].a;
        fson_sample_t s = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1,
                            .zones = { { .racine = 60, .derniere = 127, .tete = (uint32_t)SONS[i].tete,
                                         .boucle = 24000 - (uint32_t)SONS[i].tete } } };
        fson_son_t f = { .nom = SONS[i].nom, .patch = &PREREGLAGES[0].patch, .sample = &s, .zones = { ech }, .grain = grain };
        son_n = 0;
        VERIFIER(fson_ecrire(&f, son_ecrire, NULL) == FSON_OK, "« %s » ne s'écrit pas", SONS[i].nom);
        faux_son(SONS[i].fichier, son_octets, son_n);
        biblio_typer(SONS[i].fichier, SONS[i].type);
    }
    biblio_rouvrir();
    const int t = P.solo ? 0 : ui_essai_piste();
    for (int i = 0; i < 4; i++)
    {
        // Le premier toucher le fait entendre, le second le donne : le même départ.
        toucher(W_PREREGLAGE, i);
        VERIFIER(strcmp(P.samples[t], SONS[i].fichier) && (synthe_lire_patch(t)->p[P_MIX] == DEPART_BOUCLE) == SONS[i].depart,
                 "« %s » écouté : départ %d", SONS[i].nom, synthe_lire_patch(t)->p[P_MIX]);
        toucher(W_PREREGLAGE, i);
        VERIFIER(!strcmp(P.samples[t], SONS[i].fichier) && P.pistes[t].patch.p[P_MIX] == (SONS[i].depart ? DEPART_BOUCLE : 0)
                     && synthe_lire_patch(t)->p[P_MIX] == P.pistes[t].patch.p[P_MIX],
                 "« %s » donné : « %s », départ %d", SONS[i].nom, P.samples[t], P.pistes[t].patch.p[P_MIX]);
        verifier_projet();
        verifier_ecrans();
        attendre(10);
    }
    biblio_donner(0);
    toucher(W_BOUTON, B_SONS);
    toucher(W_GROUPE, 0);
    attendre(300);
    verifier_ecrans();
    capture("son-nuage-nappe");
    toucher(W_CHAMP, F_DEPART);
    VERIFIER(P.pistes[t].patch.p[P_MIX] == 0, "Départ retouché : %d", P.pistes[t].patch.p[P_MIX]);
}

// Le miroir n'a pas la carte : ce que la vue en montre passe par sa zone.
static void essai_biblio_miroir(void)
{
    titre("Vue des sons : le miroir montre la liste de son chef");
    demarrer();
    C.wifi = 2;
    C.ens_box = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_MENER);
    attendre(2);
    faux_membres(1);
    faux_miroir(true);
    attendre(10);
    static page_miroir_t pages[7];
    int np = 0;
    biblio_carte();
    biblio_typer("aurora", FSON_TYPE_CLOUD);
    biblio_typer("petit", FSON_TYPE_TAPE);
    biblio_ouvrir();
    toucher(W_BOUTON, BIB_TRI);
    toucher(W_PREREGLAGE, 4);
    toucher(W_BOUTON, BIB_ETOILE(4));
    garder_page(&pages[np++], "biblio-favori");
    toucher(W_BOUTON, BIB_PLUS(0));
    toucher(W_BOUTON, BIB_ETIQUETTE);
    garder_page(&pages[np++], "biblio-panneau");
    toucher(W_BOUTON, BIB_RETOUR);
    garder_page(&pages[np++], "biblio-groupes");
    toucher(W_BOUTON, BIB_CHERCHER);
    taper("br");
    toucher(W_BOUTON, B_CLAVIER_OK);
    garder_page(&pages[np++], "biblio-recherche");
    toucher(W_BOUTON, BIB_CHERCHER);
    for (int i = 0; i < 16 && ui_essai_sons() != 0; i++)
        toucher(W_BOUTON, B_PRE_SUIV);
    toucher(W_PREREGLAGE, 2);
    garder_page(&pages[np++], "biblio-usine");
    // Le type d'un sample de la piste : dans la vue, puis sur sa page Son.
    biblio_ouvrir();
    for (int i = 0; i < 8 && strcmp(P.samples[P.solo ? 0 : ui_essai_piste()], "aurora"); i++)
        biblio_donner(i);
    garder_page(&pages[np++], "biblio-type");
    toucher(W_BOUTON, B_SONS);
    garder_page(&pages[np++], "son-type");
    toucher(W_BOUTON, B_SONS);
    toucher(W_BOUTON, B_SONS);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_QUITTER);
    toucher(W_BOUTON, B_QUITTER);
    faux_miroir(false);
    faux_membres(0);
    attendre(4);

    faux_carte(true);       // sa carte à lui n'a aucun de ces sons
    ui_init(&P, &C);
    attendre(94);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    C.chef_ip[0] = 192;
    C.chef_ip[1] = 168;
    C.chef_ip[2] = 1;
    C.chef_ip[3] = 20;
    faux_chef_miroir(&pages[0].p, pages[0].vue);
    toucher(W_BOUTON, B_MIROIR);
    attendre(12);
    VERIFIER(seq_role() == ENS_MIROIR, "pas miroir : rôle %d", seq_role());
    for (int k = 0; k < np; k++)
    {
        faux_chef_miroir(&pages[k].p, pages[k].vue);
        attendre(6);
        const uint16_t *bas = dessin_image(BAS);
        int diff = 0;
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
            diff += bas[i] != pages[k].bas[i];
        if (diff)
        {
            char nom[64];
            snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-%s.png", pages[k].nom);
            png_ecrire(nom, pages[k].bas, bas, 2);
        }
        VERIFIER(diff == 0, "%s : %d pixels de l'écran du bas diffèrent de ceux du chef", pages[k].nom, diff);
        verifier_ecrans();
    }
    for (int i = 0; i < 62; i++)
        image(KEY_SELECT, false, 0, 0);
    image(0, false, 0, 0);
    attendre(2);
    C.ens_box = 0;
    reseau_couper();
}

// Tes parcours. main l'appelle avant essai_cibles et les gestes au hasard :
// commence par titre("…") et demarrer(), comme les autres essais.
static void essai_biblio(void)
{
    essai_biblio_ecoute();
    essai_biblio_rangement();
    essai_biblio_fichiers();
    essai_biblio_types();
    essai_biblio_depart();
    essai_biblio_miroir();
}

// Tes pages de Compo, une par une : cibles_compo("…") vérifie qu'aucune cible
// n'y est sous 24 × 22. essai_cibles l'appelle à sa fin, en Compo, et attend
// que tu rendes l'écran en Compo.
static void cibles_biblio(void)
{
    faux_carte(true);       // les essais d'avant ont rempli la leur
    biblio_carte();
    toucher(W_ONGLET, PAGE_PAS);
    toucher(W_PISTE, PISTE_BASSE);
    biblio_ouvrir();
    cibles_compo("Son, la vue des sons");
    toucher(W_PREREGLAGE, 0);
    cibles_compo("Son, un son écouté");
    toucher(W_BOUTON, BIB_PLUS(0));
    cibles_compo("Son, le panneau d'un son");
    toucher(W_BOUTON, BIB_RENOMMER);
    cibles_compo("Son, le clavier d'un son");
    toucher(W_BOUTON, B_CLAVIER_ANNULER);
    toucher(W_BOUTON, BIB_CHERCHER);
    taper("a");
    toucher(W_BOUTON, B_CLAVIER_OK);
    cibles_compo("Son, une recherche");
    toucher(W_ONGLET, PAGE_PAS);
}
