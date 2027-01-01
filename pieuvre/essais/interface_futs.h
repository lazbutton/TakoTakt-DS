// Essai d'interface, fiche E13 de PLAN-SAMPLER.md (../source/ui/lot_futs.h) :
// la batterie : le sample d'un fût, l'étouffement.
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

#define FUTS_PAGE ((NB_PREREGLAGES + 7) / 8)                // la vue des sons : la première page de la carte
enum { KIT_BRUME, KIT_CASSE, KIT_KICK, KIT_OUVERT, NB_KIT };    // ses places, par nom

static int16_t kick_de_laz[BATTERIE_MAX];
static int kick_de_laz_n;

// Un sample d'une zone, écrit comme par le Lab dans son_octets.
static void ecrire_zone(const char *nom, const int16_t *ech, uint32_t tete, uint32_t boucle, int frequence, int canaux)
{
    const fson_sample_t s = { .frequence = (uint16_t)frequence, .canaux = (uint8_t)canaux, .nb_zones = 1,
                              .zones = { { .racine = 60, .derniere = 127, .tete = tete, .boucle = boucle } } };
    const fson_son_t x = { .nom = nom, .patch = &PREREGLAGES[0].patch, .sample = &s, .zones = { ech } };
    son_n = 0;
    VERIFIER(fson_ecrire(&x, son_ecrire, NULL) == FSON_OK, "« %s » ne s'écrit pas", nom);
}

// Un kit sur la carte : des réglages, un fichier abîmé, un kick (le Tek de la
// ROM, à l'échantillon) et un charley ouvert (une seconde et demie, stéréo, à
// 16 kHz, avec une boucle).
static void poser_kit(void)
{
    enum { TETE = 16364, BOUCLE = 8182 };
    const uint8_t son[NB_SONS_FUT] = { 60, 70, 90, 100 };
    kick_de_laz_n = batterie_calculer(FUT_KICK, 4, son, kick_de_laz, NULL);
    faux_carte(true);
    poser_son("Brume large", &PREREGLAGES[prereglage_nomme("Brume")].patch);
    ecrire_zone("Kick 808 Laz", kick_de_laz, (uint32_t)kick_de_laz_n, 0, FSON_FREQ_HAUTE, 1);
    faux_son("kick_808_laz", son_octets, son_n);
    fson_renommer(son_octets, "Casse");
    son_octets[son_n - 100] ^= 4;       // son en-tête va bien, pas ses échantillons
    faux_son("casse", son_octets, son_n);
    int16_t *o = malloc((TETE + BOUCLE) * 2 * sizeof(int16_t));
    uint32_t h = 1;
    for (int i = 0; i < (TETE + BOUCLE) * 2; i++)
    {
        h = h * 1664525u + 1013904223u;
        o[i] = (int16_t)(((int32_t)(h >> 17) - 16384) / 2 * (TETE + BOUCLE - i / 3) / (TETE + BOUCLE));
    }
    ecrire_zone("Ouvert", o, TETE, BOUCLE, FSON_FREQ_BASSE, 2);
    faux_son("ouvert", son_octets, son_n);
    free(o);
}

// La batterie, page Son, ce fût choisi.
static void aller_au_fut(int f)
{
    toucher(W_ONGLET, PAGE_SON);
    if (ui_essai_piste() != PISTE_BATTERIE)
        toucher(W_PISTE, PISTE_BATTERIE);
    if (ui_essai_fut() != f)
        toucher(W_FUT, f);
}

// Le son du fût choisi, pris dans la vue des sons, refermée.
static void donner_au_fut(int place)
{
    toucher(W_BOUTON, B_FUT_SAMPLE);
    toucher(W_PREREGLAGE, place);
    touche(KEY_B);
}

// Une frappe seule, dans le silence : ce qui sort.
static void frappe_seule(int f, int16_t *sortie, int blocs)
{
    synthe_silence();
    for (int i = 0; i < 40; i++)
        synthe_bloc(sortie);
    synthe_frappe(f, 100, 5);
    for (int i = 0; i < blocs; i++)
        synthe_bloc(sortie + i * BLOC * 2);
    synthe_silence();
}

// Deux pages du chef et du miroir comparées, au pixel près : l'écran du bas, et
// celui du haut sous son titre.
static void comparer_au_chef(const page_miroir_t *g, bool haut)
{
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    VERIFIER(ui_essai_page() == g->page && ui_essai_mode() == g->mode && !memcmp(&P, &g->p, sizeof(P)),
             "%s : page %d, mode %d", g->nom, ui_essai_page(), ui_essai_mode());
    int bas = 0, en_haut = 0;
    for (int i = 0; i < HAUTEUR * LARGEUR; i++)
    {
        bas += dessin_image(BAS)[i] != g->bas[i];
        en_haut += haut && i >= 37 * LARGEUR && i < 176 * LARGEUR && dessin_image(HAUT)[i] != g->haut[i];
    }
    VERIFIER(!bas && !en_haut, "%s : %d pixels du bas et %d du haut diffèrent de ceux du chef", g->nom, bas, en_haut);
    char nom[64];
    if (bas || en_haut)
    {
        snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-%s.png", g->nom);
        png_ecrire(nom, g->haut, g->bas, 2);
    }
    verifier_ecrans();
    snprintf(nom, sizeof(nom), "miroir-%s", g->nom);
    capture(nom);
}

static void essai_futs_miroir(void)
{
    titre("Batterie en samples : le miroir montre ceux de son chef, que sa carte n'a pas");
    static page_miroir_t pages[4];
    demarrer();
    poser_kit();
    aller_au_fut(FUT_KICK);
    donner_au_fut(KIT_KICK);
    aller_au_fut(FUT_CHARLEY);
    donner_au_fut(KIT_OUVERT);
    toucher(W_CHAMP, F_FUTS);
    C.wifi = 2;
    C.ens_box = 1;
    reseau_demarrer(&C);
    attendre(2);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_MENER);
    attendre(200);          // les messages s'en vont
    aller_au_fut(FUT_CHARLEY);
    attendre(120);
    garder_page(&pages[0], "futs-sample");
    toucher(W_BOUTON, B_FUT_SAMPLE);
    garder_page(&pages[1], "futs-vue");
    touche(KEY_B);
    aller_au_fut(FUT_CAISSE);
    attendre(120);
    garder_page(&pages[2], "futs-modele");
    touche(KEY_R);
    garder_page(&pages[3], "futs-live");
    touche(KEY_R);
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_BOUTON, B_QUITTER);       // personne ne le suit : sans rien demander
    attendre(2);
    VERIFIER(ensemble_etat() == ENS_E_AUCUN, "le chef n'a pas quitté : %s", ensemble_texte());

    faux_carte(true);
    projet_vide(&P);
    ui_init(&P, &C);
    seq_appliquer();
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
    VERIFIER(ensemble_etat() == ENS_E_MEMBRE && seq_role() == ENS_MIROIR, "miroir : %s", ensemble_texte());
    attendre(260);          // « sans leur sample » : le message s'en va
    for (int k = 0; k < 4; k++)
        comparer_au_chef(&pages[k], k == 0 || k == 2);
    VERIFIER(FUTS.groupe[FUT_CHARLEY] == 1 && samples_etat(SAMPLES_FUT + FUT_KICK) == SAMPLE_ABSENT,
             "le miroir : groupe %d, état %d", FUTS.groupe[FUT_CHARLEY], samples_etat(SAMPLES_FUT + FUT_KICK));
    // Une vue abîmée ne sort de rien (UBSan regarde).
    uint8_t folle[ENS_VUE];
    memcpy(folle, pages[0].vue, ENS_VUE);
    memset(folle + VUE_LOTS + VUE_GRAIN + VUE_NUAGE, 0xFF, VUE_FUTS);
    faux_chef_miroir(&pages[0].p, folle);
    attendre(6);
    verifier_ecrans();
    for (int i = 0; i < 62; i++)
        image(KEY_SELECT, false, 0, 0);
    image(0, false, 0, 0);
    attendre(2);
    VERIFIER(seq_role() == ENS_SEUL, "le miroir n'est pas quitté");
    verifier_ecrans();
    C.ens_box = 0;
    reseau_couper();
}

static void essai_futs(void)
{
    titre("Batterie : un kick de la carte remplace le modèle, à l'échantillon");
    demarrer();
    poser_kit();
    aller_au_fut(FUT_KICK);
    VERIFIER(present(W_BOUTON, B_FUT_SAMPLE) && present(W_CHAMP, F_FUTS) && present(W_CHAMP, F_SON),
             "ni Sample ni Étouffe");
    verifier_ecrans();
    capture("futs-modele");
    toucher(W_BOUTON, B_FUT_SAMPLE);
    VERIFIER(ui_essai_sons() == FUTS_PAGE, "Sample : la vue des sons à la page %d", ui_essai_sons());
    VERIFIER(present(W_PREREGLAGE, NB_KIT - 1) && !present(W_PREREGLAGE, NB_KIT), "la carte n'en montre pas %d", NB_KIT);
    verifier_ecrans();
    // Des réglages, un fichier abîmé, une case vide : dit, et rien ne change.
    projet_t avant = P;
    toucher(W_PREREGLAGE, KIT_BRUME);
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && strstr(ui_essai_message(), "un fût prend un sample"), "des réglages : « %s »",
             ui_essai_message());
    toucher(W_PREREGLAGE, KIT_CASSE);
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && strstr(ui_essai_message(), "ne se lit pas") && samples_poids() == 0,
             "l'abîmé : « %s », %u octets", ui_essai_message(), samples_poids());
    attendre(2);
    VERIFIER(!batterie_entendue(), "un refus fait entendre le kick");
    toucher(W_PREREGLAGE, KIT_KICK);
    VERIFIER(!strcmp(P.samples_futs[FUT_KICK], "kick_808_laz") && samples_etat(SAMPLES_FUT + FUT_KICK) == SAMPLE_PRET
                 && synthe_frappe_en_cours(FUT_KICK) && strstr(ui_essai_message(), "chargés"),
             "le kick : « %s », état %d, « %s »", P.samples_futs[FUT_KICK], samples_etat(SAMPLES_FUT + FUT_KICK),
             ui_essai_message());
    verifier_ecrans();
    verifier_projet();
    capture("futs-sons");
    touche(KEY_B);
    VERIFIER(ui_essai_sons() < 0 && present(W_BOUTON, B_FUT_SAMPLE), "B ne referme pas la vue");
    attendre(60);
    verifier_ecrans();
    capture("futs-kick");

    // À l'échantillon : le même son en modèle (le Tek, aux mêmes réglages).
    enum { BLOCS = BATTERIE_MAX / BLOC + 20 };
    static int16_t a[BLOCS * BLOC * 2], b[BLOCS * BLOC * 2];
    const uint8_t tek[NB_SONS_FUT] = { 60, 70, 90, P.batterie.son[FUT_KICK][SON_VOLUME] };
    frappe_seule(FUT_KICK, a, BLOCS);
    synthe_fut_sample(FUT_KICK, NULL);
    frappe_seule(FUT_KICK, b, BLOCS);
    VERIFIER(memcmp(a, b, sizeof(a)) != 0, "le sample sonne comme le modèle du projet");
    synthe_batterie(FUT_KICK, 4, tek);
    frappe_seule(FUT_KICK, b, BLOCS);
    VERIFIER(memcmp(a, b, sizeof(a)) == 0, "le kick de la carte ne sonne pas comme ses échantillons");
    seq_appliquer();
    synthe_fut_sample(FUT_KICK, samples_fut(FUT_KICK));

    titre("Batterie : le volume et l'écho du fût valent pour son sample, pas Accord, Déclin et Timbre");
    VERIFIER(!present(W_CHAMP, F_SON) && !present(W_CHAMP, F_SON + 2) && present(W_CHAMP, F_FUTS + 1), "Accord reste allumé");
    avant = P;
    for (int k = 1; k <= 3; k++)
    {
        toucher(W_CHAMP, F_FUTS + k);
        regler(F_FUTS + k, KEY_UP);
    }
    VERIFIER(!memcmp(&P, &avant, sizeof(P)), "une case éteinte règle quelque chose");
    regler(F_F_VOLUME + FUT_KICK, KEY_DOWN);
    regler(F_F_ECHO + FUT_KICK, KEY_UP);
    VERIFIER(P.batterie.son[FUT_KICK][SON_VOLUME] < avant.batterie.son[FUT_KICK][SON_VOLUME]
                 && P.batterie.echo[FUT_KICK] > avant.batterie.echo[FUT_KICK], "le volume ou l'écho ne se règle pas");
    frappe_seule(FUT_KICK, b, BLOCS);
    int ca = 0, cb = 0;
    for (int i = 0; i < BLOCS * BLOC * 2; i++)
    {
        ca = abs(a[i]) > ca ? abs(a[i]) : ca;
        cb = abs(b[i]) > cb ? abs(b[i]) : cb;
    }
    VERIFIER(cb < ca && cb > ca / 4, "le volume baissé : crête %d au lieu de %d", cb, ca);
    attendre(1);
    verifier_ecrans();
    capture("futs-kick-volume");

    titre("Batterie : l'étouffement se règle ; le charley fermé coupe l'ouvert");
    aller_au_fut(FUT_CAISSE);
    donner_au_fut(KIT_OUVERT);
    VERIFIER(!strcmp(P.samples_futs[FUT_CAISSE], "ouvert"), "l'ouvert : « %s »", P.samples_futs[FUT_CAISSE]);
    synthe_silence();
    synthe_frappe(FUT_CAISSE, 100, 0);
    synthe_frappe(FUT_CHARLEY, 100, 0);
    attendre(6);
    VERIFIER(synthe_frappe_en_cours(FUT_CAISSE), "sans groupe, l'ouvert s'arrête");
    toucher(W_CHAMP, F_FUTS);
    aller_au_fut(FUT_CHARLEY);
    for (int g = 1; g <= ETOUFFE_MAX + 1; g++)
    {
        toucher(W_CHAMP, F_FUTS);
        VERIFIER(P.etouffe[FUT_CHARLEY] == g % (ETOUFFE_MAX + 1) && FUTS.groupe[FUT_CHARLEY] == P.etouffe[FUT_CHARLEY],
                 "touché %d fois : groupe %d, au synthé %d", g, P.etouffe[FUT_CHARLEY], FUTS.groupe[FUT_CHARLEY]);
    }
    regler(F_FUTS, KEY_RIGHT);
    VERIFIER(P.etouffe[FUT_CHARLEY] == 1 && P.etouffe[FUT_CAISSE] == 1 && P.etouffe[FUT_KICK] == 0, "groupes %d, %d, %d",
             P.etouffe[0], P.etouffe[1], P.etouffe[2]);
    verifier_projet();
    verifier_ecrans();
    capture("futs-etouffe");
    aller_au_fut(FUT_CAISSE);
    attendre(120);
    verifier_ecrans();
    capture("futs-ouvert");
    synthe_silence();
    synthe_frappe(FUT_CAISSE, 100, 0);
    attendre(6);
    VERIFIER(synthe_frappe_en_cours(FUT_CAISSE), "l'ouvert ne tient pas");
    synthe_frappe(FUT_CHARLEY, 100, 0);
    attendre(1);
    VERIFIER(!synthe_frappe_en_cours(FUT_CAISSE), "le fermé ne coupe pas l'ouvert");

    titre("Batterie : le séquenceur frappe les samples, une fois ou plusieurs ; Live dit leurs noms");
    for (int f = 0; f < NB_FUTS; f++)
        for (int i = 0; i < NB_PAS; i++)
        {
            P.batterie.pas[f][i].on = f == FUT_KICK && i % 4 == 0;
            P.batterie.pas[f][i].duree = 3;
        }
    toucher(W_BOUTON, B_LECTURE);
    bool sonne = false;
    for (int i = 0; i < 60; i++)
    {
        attendre(1);
        sonne |= synthe_frappe_en_cours(FUT_KICK);
    }
    VERIFIER(sonne, "le séquenceur ne frappe pas le kick");
    verifier_ecrans();
    toucher(W_BOUTON, B_LECTURE);
    attendre(2);
    touche(KEY_R);
    verifier_ecrans();
    capture("futs-live");
    touche(KEY_R);

    titre("Batterie : un modèle touché, le sample s'en va ; gardé avec le projet ; absent, le modèle joue");
    aller_au_fut(FUT_CAISSE);
    choisir_modele(1);
    VERIFIER(!P.samples_futs[FUT_CAISSE][0] && P.batterie.modele[FUT_CAISSE] == 1 && !samples_fut(FUT_CAISSE)
                 && synthe_frappe_en_cours(FUT_CAISSE) && present(W_CHAMP, F_SON),
             "la caisse : « %s », modèle %d", P.samples_futs[FUT_CAISSE], P.batterie.modele[FUT_CAISSE]);
    VERIFIER(samples_poids() == (uint32_t)kick_de_laz_n * 2, "sa mémoire n'est pas rendue : %u octets", samples_poids());
    verifier_ecrans();
    verifier_projet();
    aller_au_fut(FUT_KICK);
    faux_carte(true);
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    aller_au_fut(FUT_KICK);
    VERIFIER(samples_etat(SAMPLES_FUT + FUT_KICK) == SAMPLE_ABSENT && !strcmp(P.samples_futs[FUT_KICK], "kick_808_laz")
                 && !strcmp(ui_essai_message(), "Kick : sample absent de la carte"), "sans sa carte : état %d, « %s »",
             samples_etat(SAMPLES_FUT + FUT_KICK), ui_essai_message());
    frappe_seule(FUT_KICK, b, BLOCS);
    cb = 0;
    for (int i = 0; i < BLOCS * BLOC * 2; i++)
        cb = abs(b[i]) > cb ? abs(b[i]) : cb;
    VERIFIER(cb > 1000 && present(W_CHAMP, F_SON), "sans son sample, le modèle ne joue pas (crête %d)", cb);
    attendre(1);
    verifier_ecrans();
    capture("futs-absent");
    // Dit une fois.
    attendre(300);
    const char *m = ui_essai_message();
    VERIFIER(!strstr(m, "absent"), "redit : « %s »", m);

#if !MACHINE_FORTE
    titre("Batterie : un sample trop lourd pour ce qui reste se refuse ; le fût garde le sien");
    poser_kit();
    poser_sample("lourd", SAMPLES_OCTETS_MAX / 2 - 1000);
    projet_defaut(&P);
    ui_init(&P, &C);
    seq_appliquer();
    attendre(96);
    aller_au_fut(FUT_KICK);
    donner_au_fut(KIT_KICK);
    avant = P;
    aller_au_fut(FUT_CAISSE);
    donner_au_fut(KIT_KICK + 1);        // « lourd » se range entre Kick et Ouvert
    VERIFIER(!memcmp(&P, &avant, sizeof(P)) && strstr(ui_essai_message(), "Trop lourd"), "le lourd : « %s »",
             ui_essai_message());
    // Le même kick sur un autre fût ne pèse rien de plus.
    const uint32_t poids = samples_poids();
    donner_au_fut(KIT_KICK);
    VERIFIER(samples_poids() == poids && samples_fut(FUT_CAISSE) && samples_fut(FUT_KICK), "deux fois : %u octets",
             samples_poids());
    verifier_ecrans();
#endif

    essai_futs_miroir();
}

// Mes pages de Compo : chaque fût (le segment Sample, l'étouffement), sa vue
// des sons, un fût qui joue son sample.
static void cibles_futs(void)
{
    toucher(W_ONGLET, PAGE_SON);
    const int piste = ui_essai_piste();
    poser_kit();
    for (int f = 0; f < NB_FUTS; f++)
    {
        aller_au_fut(f);
        cibles_compo("Son, la batterie, un fût et Sample");
        toucher(W_BOUTON, B_FUT_SAMPLE);
        cibles_compo("Son, la vue des sons d'un fût");
        toucher(W_PREREGLAGE, KIT_OUVERT);
        touche(KEY_B);
        cibles_compo("Son, un fût et son sample");
    }
    if (piste != PISTE_BATTERIE)
        toucher(W_PISTE, piste);
}
