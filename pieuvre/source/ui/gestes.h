// TakoTakt avec la pieuvre. Ce que font la croix, les touches et le stylet. Rien n'y dessine.

// Navigation

static int index_de(int c)
{
    for (int i = 0; i < nbW; i++)
        if (cle(W[i].genre, W[i].id) == c)
            return i;
    return -1;
}

// Le rang d'un pas touché, dans la page vue (pour la batterie, un pas du
// fût choisi).
static int rang_du_pas(int id)
{
    return debut_vue() + id % NB_PAS;
}

// L'élément du pas choisi.
static int id_du_pas(void)
{
    return U.pas % NB_PAS;
}

// La croix au bord d'une page de pas : → sur son dernier pas mène au premier
// de la page suivante, ← sur son premier au dernier de la page d'avant (dans
// la longueur), dans la même rangée. Rend faux si elle ne change pas de page.
static bool passer_page(uint32_t dir)
{
    int f = index_de(U.focus);
    if (U.page != PAGE_PAS || f < 0 || W[f].genre != W_PAS || !(dir & (KEY_LEFT | KEY_RIGHT)))
        return false;
    int j = W[f].id % NB_PAS, p = page_vue();
    int q = (dir & KEY_RIGHT) ? (j == NB_PAS - 1 ? p + 1 : -1) : (j == 0 ? p - 1 : -1);
    if (q < 0 || q >= pages_choisies())
        return false;
    U.pas = q * NB_PAS + ((dir & KEY_RIGHT) ? 0 : NB_PAS - 1);
    U.suivre = false;
    U.focus = cle(W_PAS, W[f].id - j + U.pas % NB_PAS);
    return true;
}

static void choisir(const widget_t *w)
{
    if (w->genre == W_PIANO)
        return;
    U.focus = cle(w->genre, w->id);
    if (w->genre == W_PAS)
        U.pas = rang_du_pas(w->id);
    else if (w->genre == W_ACCORD && w->id < nb_accords())
        U.accord = w->id;
}

static void deplacer(uint32_t dir)
{
    int f = index_de(U.focus);
    if (f < 0)
    {
        for (int i = 0; i < nbW; i++)
            if (W[i].genre != W_PIANO && W[i].genre != W_ONGLET)
            {
                choisir(&W[i]);
                return;
            }
        return;
    }
    // La vue des sons : ↓ depuis la ligne du nom mène aux sons, sous ‹ et le
    // nom celui de gauche, sous › celui de droite (les onglets, mieux
    // alignés sur le nom, passeraient devant).
    int id = W[f].id;
    if (U.page == PAGE_SON && vue_ouverte() && (dir & KEY_DOWN) && W[f].genre == W_BOUTON
        && (id == B_PRE_PREC || id == B_SONS || id == B_PRE_SUIV))
    {
        int i = index_de(cle(W_PREREGLAGE, id == B_PRE_SUIV ? 1 : 0));
        if (i < 0)              // la carte n'en a qu'un
            i = index_de(cle(W_PREREGLAGE, 0));
        if (i >= 0)
        {
            choisir(&W[i]);
            return;
        }
    }
    // Les scènes de la page Accords : entre les degrés et elles, la croix passe par ‹, › ou OWN CHORDS, que des cases mieux alignées
    // feraient sauter.
    const bool par_ligne = index_de(cle(W_BOUTON, B_SIENS)) >= 0
                           && ((dir & KEY_UP) ? W[f].genre == W_SCENE : (dir & KEY_DOWN) && (W[f].genre == W_DEGRE || U.focus == cle(W_BOUTON, B_SEPT)));
    int cx = W[f].x * 2 + W[f].l, cy = W[f].y * 2 + W[f].h;
    int meilleur = -1, score_min = 1 << 30;
    for (int i = 0; i < nbW; i++)
    {
        if (i == f || W[i].genre == W_PIANO)
            continue;
        // De la vue des sons, → et ← restent aux sons : le nom, juste au-dessus
        // du premier, passerait devant celui d'à côté.
        if (W[f].genre == W_PREREGLAGE && (dir & (KEY_LEFT | KEY_RIGHT)) && W[i].genre == W_BOUTON && W[i].id == B_SONS)
            continue;
        if (par_ligne && (W[i].genre != W_BOUTON || W[i].id < B_ACCORDS_MOINS || W[i].id > B_SIENS))
            continue;
        int dx = W[i].x * 2 + W[i].l - cx, dy = W[i].y * 2 + W[i].h - cy;
        int prim, sec;
        if (dir & KEY_RIGHT) { prim = dx; sec = dy; }
        else if (dir & KEY_LEFT) { prim = -dx; sec = dy; }
        else if (dir & KEY_DOWN) { prim = dy; sec = dx; }
        else { prim = -dy; sec = dx; }
        if (prim <= 0)
            continue;
        int score = prim + 3 * abs(sec);
        if (score < score_min)
        {
            score_min = score;
            meilleur = i;
        }
    }
    if (meilleur >= 0)
        choisir(&W[meilleur]);
}

static void changer_page(int page)
{
    if (page == U.page)
        return;
    seq_lacher_directes();
    U.note_y = -1;
    // Ce qui se tenait au doigt se lâche : le solo, un geste, le filtre.
    if (U.solo)
    {
        seq_solo(-1);
        U.solo = false;
    }
    U.geste_doigt = -1;
    U.xy_tenu = false;
    lots_lacher();
    // La tonalité ouverte et les autres actions des projets se referment.
    U.ton_ouvert = false;
    U.scenes_ouvertes = false;
    U.suite = false;
    U.sons_ouverts = false;
    U.sons_fut = false;
    if (page == PAGE_REGLAGES && U.section == SECTION_PROJET && stockage_vivant)
        U.liste_valide = false;
    U.page = page;
    U.focus = -1;
    U.touche = -1;
}

// L'accord choisi prend les notes les plus proches de celui d'avant (le premier : du dernier), on l'entend, puis le suivant est
// choisi : des appuis répétés parcourent la suite.
static void lier_accord(void)
{
    accord_t *const A = les_accords();
    const int n = nb_accords(), i = borner(U.accord, 0, n - 1);
    if (n > 1)
        accord_lier(&A[(i + n - 1) % n], &A[i]);
    seq_ecouter_accord(&A[i]);
    U.accord = (i + 1) % n;
}

static void inserer_accord(void)
{
    accord_t *const A = les_accords();
    const int nb = nb_accords();
    if (nb >= NB_ACCORDS)
        return;
    for (int i = nb; i > U.accord + 1; i--)
        A[i] = A[i - 1];
    A[U.accord + 1] = A[U.accord];
    *projet_nb_accords(P, U.progression) = (uint8_t)(nb + 1);
    U.accord++;
    U.focus = cle(W_ACCORD, U.accord);
    char nom[24];
    passer(COPIE, nom_accord(accord_choisi(), nom), NULL, 0);
}

static void supprimer_accord(void)
{
    accord_t *const A = les_accords();
    const int nb = nb_accords() - 1;
    if (nb < 1)
        return;
    char nom[24];
    passer(BALAI, nom_accord(accord_choisi(), nom), NULL, 0);
    for (int i = U.accord; i < nb; i++)
        A[i] = A[i + 1];
    *projet_nb_accords(P, U.progression) = (uint8_t)nb;
    U.accord = borner(U.accord, 0, nb - 1);
    U.focus = cle(W_ACCORD, U.accord);
}

static void sauver_config(void)
{
    if (stockage_pret())
        config_ecrire(C);
}

// Le projet dans le fichier de son nom, venu de « actuel » ("" : une
// copie) : il devient le projet en cours de la carte, et le choisi de la
// liste.
static bool enregistrer(const char *actuel)
{
    char fichier[FICHIER_MAX];
    if (!stockage_enregistrer(actuel, P, fichier))
        return false;
    strcpy(C->fichier, fichier);
    strcpy(U.choix, fichier);
    sauver_config();
    U.liste_valide = false;
    return true;
}

// Passer à TakoTakt Lab. D'abord tout se tait et l'écran le dit ; la carte se
// lit quelques images plus tard, le message devant les yeux et les fins de notes
// parties au Mac.
#define DEPART_IMAGES 8
static char chemin_lab[AUTRE_CHEMIN];

void ui_autre_jeu(void)
{
    if (!autre_jeu_ici() || est_miroir() || U.depart_images)
        return;
    if (!stockage_pret())
    {
        message(MSG_ALERTE, "Pas de carte : pas de Lab");
        return;
    }
    if (!autre_jeu_trouver(ROM_LAB, chemin_lab))
    {
        message(MSG_ALERTE, ROM_LAB " n'est pas sur la carte");
        return;
    }
    seq_lacher_directes();
    U.note_y = -1;
    if (seq_joue())
        seq_arret();
    if (atelier_occupe())
        atelier_arreter();      // ses sons ouverts se ferment, et l'Atelier l'apprend, le temps qu'on parte
    message(MSG_ATTENTE, "TakoTakt Lab s'ouvre…");
    U.depart_images = DEPART_IMAGES;
}

// La ROM du Lab d'abord, en entier : tant qu'elle n'est pas en mémoire, rien
// n'est quitté. Puis le projet tel qu'il est, pour le retour, et le réseau.
static void partir_au_lab(void)
{
    samples_oublier();      // sa place ; ui_tache les relit si on reste
    int lu = autre_jeu_charger(chemin_lab);
    if (lu != AUTRE_PRET)
    {
        message(MSG_ALERTE, lu == AUTRE_MEMOIRE ? "Pas assez de mémoire pour le Lab" : ROM_LAB " ne se lit pas");
        return;
    }
    ensemble_quitter();
    reseau_fermer_session();        // le BY part pendant que la carte s'écrit
    if (!stockage_reprise_garder(P))
    {
        autre_jeu_oublier();
        message(MSG_ALERTE, "Échec de l'écriture");
        passer(OUPS, dire("Carte"), NULL, 0);
        return;
    }
    sauver_config();
    reseau_couper();
    autre_jeu_partir();
}

// L'envoi d'un projet : un projet reçu d'un chef (ou illisible) ; chez le
// chef, son envoi fini.
static void messages_envoi(void)
{
    const envoi_t *v = ensemble_envoi();
    if (v->recus != U.recus_vus)
    {
        U.recus_vus = v->recus;
        if (v->pret && U.page == PAGE_REGLAGES && U.section == SECTION_ENSEMBLE)
            message(MSG_ATTENTE, "Projet reçu de %s", v->de);
        else if (v->pret)
            message(MSG_ATTENTE, "Projet reçu : Réglages › Ensemble");
    }
    if (v->illisibles != U.illisibles_vus)
    {
        U.illisibles_vus = v->illisibles;
        message(MSG_ALERTE, "Projet reçu illisible (autre version)");
    }
    if (U.envoi_suivi && !v->actif)
    {
        U.envoi_suivi = false;
        int recus = 0, tous = 0;
        for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        {
            if (v->membres[aid].etat == ENVOI_RIEN)
                continue;
            tous++;
            recus += v->membres[aid].etat == ENVOI_RECU;
        }
        if (tous && recus == tous)
            message(MSG_OK, "« %s » reçu par %d DS", v->nom, recus);
        else if (tous)
            message(MSG_ALERTE, "Projet reçu par %d DS sur %d", recus, tous);
    }
}

// Un morceau de l'Atelier est sur la carte : choisi dans la liste, il ne reste
// qu'à l'ouvrir. Ses sons sont dans la famille Carte.
static void morceau_du_mac(void)
{
    char fichier[FICHIER_MAX];
    ui_message("« %s » reçu du Mac", atelier_range(fichier));
    lister_sons(entre_deux);
    rafraichir_liste();
    strcpy(U.choix, fichier);
    for (int i = 0; i < U.nb_liste; i++)
        if (!strcmp(liste_projets[i].fichier, fichier))
        {
            if (i < U.liste_haut || i >= U.liste_haut + LIGNES_LISTE)
                U.liste_haut = borner(i - 1, 0, U.nb_liste > LIGNES_LISTE ? U.nb_liste - LIGNES_LISTE : 0);
            if (U.page == PAGE_REGLAGES && U.section == SECTION_PROJET)
                U.focus = cle(W_PROJET, i - U.liste_haut);
        }
    passer(COFFRE, atelier_range(NULL), NULL, 0);
}

// L'envoi à l'Atelier, ou ce qui en vient, fini : comment.
static void messages_atelier(void)
{
    const int e = atelier_etat(NULL);
    if (e == ATELIER_RIEN || atelier_occupe())
        return;
    switch (e)
    {
        case ATELIER_RANGE: morceau_du_mac(); break;
        case ATELIER_ILLISIBLE: message(MSG_ALERTE, "Cette DS ne sait pas le lire"); break;
        case ATELIER_PLEINE: message(MSG_ALERTE, "La carte est pleine"); break;
        case ATELIER_CARTE: message(MSG_ALERTE, "Échec de l'écriture"); break;
        case ATELIER_RECU: message(MSG_OK, "Le morceau est dans l'Atelier"); break;
        case ATELIER_REFUSE: message(MSG_ALERTE, "L'Atelier ne sait pas le lire : mets-le à jour"); break;
        case ATELIER_SANS_WIFI:
            message(MSG_ALERTE, C->wifi ? "Pas de Wi-Fi : Réglages › MIDI" : "Choisis un réseau : Réglages › MIDI");
            passer(OUPS, dire(C->wifi ? "Pas de Wi-Fi" : "Aucun réseau"), NULL, 0);
            break;
        case ATELIER_ABSENT:
            message(MSG_ALERTE, atelier_recoit() ? "Rien n'est venu du Mac" : "Aucun Atelier : ouvre son onglet Wi-Fi");
            break;
        default: message(MSG_ALERTE, "L'Atelier ne répond plus"); break;
    }
    atelier_arreter();
}

// En Live, START lance la scène choisie, et arrête au premier temps de la
// mesure suivante (encore : tout de suite).
static void lecture(void)
{
    // Un membre d'un ensemble demande au chef, qui lance ou arrête pour tous.
    if (seq_role() == ENS_MEMBRE)
    {
        ens_t *e = ensemble();
        bool lancer = !e->chef_joue;
        ens_demander(e, lancer);
        message(MSG_ATTENTE, lancer ? "Départ demandé au chef" : "Arrêt demandé au chef");
    }
    else if (P->horloge && seq_role() == ENS_SEUL)
    {
        message(MSG_ATTENTE, "Horloge externe : lance la lecture sur le Mac");
    }
    else if (atelier_etat(NULL) == ATELIER_ARRIVE)
    {
        message(MSG_ATTENTE, "Un morceau arrive du Mac");      // la carte s'écrit : pas de lecture
    }
    else if (live())
    {
        if (!seq_joue())
        {
            seq_scene(scene_courante(), 1);
            seq_lecture();
        }
        else if (seq_scene_en_attente() == SCENE_FIN)
        {
            seq_arret();
        }
        else
        {
            U.fin_du_set = false;
            seq_scene(SCENE_FIN, 1);
            message(MSG_ATTENTE, "Arrêt à la mesure");
        }
    }
    else if (seq_joue())
    {
        seq_arret();
    }
    else
    {
        seq_lecture();
    }
}

static void appuyer(int id)
{
    // Le bouton d'un lot : à son fragment.
    if (lot_du_bouton(id) >= 0)
    {
        lot_appuyer(id);
        return;
    }
    // Live : quand une scène part ; couper une tranche (à la mesure ; L
    // tenu : tout de suite).
    if (id >= B_DEPART && id < B_DEPART + NB_DEPARTS)
    {
        P->depart = (uint8_t)(id - B_DEPART);
        return;
    }
    if (id >= B_MIX_COUPER && id < B_FIN_LIVE)
    {
        couper(id - B_MIX_COUPER, !U.l_tenu);
        return;
    }
    // La batterie, page Son : couper le fût (L tenu : à la mesure suivante).
    if (id >= B_COUPER_FUT && id < B_FIN_FUTS)
    {
        int f = id - B_COUPER_FUT;
        U.fut = f;
        bool a_la_mesure = (keysHeld() & KEY_L) != 0;
        couper(COUPURE_FUT + f, a_la_mesure);
        if (!a_la_mesure && !est_coupe(COUPURE_FUT + f))
            seq_frapper(f, 100);
        return;
    }
    switch (id)
    {
        case B_LECTURE:
            lecture();
            break;
        case B_MODE:
            basculer_mode();
            break;
        case B_REJOUER:
            rejouer();
            break;
        case B_SUIVANTE:
            suivante();
            break;
        case B_REVENIR:
            revenir();
            break;
        case B_GARDER:
            garder(scene_courante());
            break;
        case B_TEMPO_MOINS:
        case B_TEMPO_PLUS:
            if (P->horloge && seq_role() == ENS_SEUL)
                message(MSG_ATTENTE, "Horloge externe : le tempo vient du Mac");
            else
                champ_ecrire(F_TEMPO, P->tempo + (id == B_TEMPO_PLUS ? 1 : -1));
            break;
        case B_TAPER:
            taper_tempo();
            break;
        case B_CYCLE_MOINS:
        case B_CYCLE_PLUS:
            changer_cycle(id == B_CYCLE_PLUS ? 1 : -1);
            break;
        case B_GARDER_ICI:
            garder(borner(U.scene, 0, P->nb_scenes - 1));
            break;
        case B_RENOMMER_SCENE:
            ouvrir_clavier(B_RENOMMER_SCENE);
            break;
        case B_SUPPR_SCENE:
            supprimer_scene();
            break;
        case B_SIENS:
            prendre_les_siens();
            break;
        case B_EFFACER:
            if (confirmer(B_EFFACER, "Effacer les pas ? Appuie encore"))
            {
                for (int i = 0; i < PAS_MAX; i++)
                    pas_de(i)->on = 0;
                if (batterie_choisie())
                {
                    ui_message("%s effacé", NOMS_FUTS[U.fut]);
                    passer(BALAI, dire(NOMS_FUTS[U.fut]), NULL, 0);
                }
                else
                {
                    sequence_effacer();
                    ui_message("Piste effacée");
                    passer(BALAI, dire(NOMS_PISTES[U.piste]), NULL, 0);
                }
            }
            break;
        case B_ONGLET_PAS:
        case B_ONGLET_PISTE:
            U.onglet_pas = id - B_ONGLET_PAS;
            break;
        case B_TONALITE:
            U.ton_ouvert = !U.ton_ouvert;
            U.scenes_ouvertes = false;
            break;
        case B_SCENE_ACCORDS:
            U.scenes_ouvertes = !U.scenes_ouvertes;
            U.ton_ouvert = false;
            break;
        case B_ACCORDS_MOINS:
        case B_ACCORDS_PLUS:
            passer_accords(id == B_ACCORDS_PLUS ? 1 : -1);
            break;
        case B_SUITE:
            U.suite = !U.suite;
            break;
        case B_APPRENDRE:
            if (du_chef("Accords"))
                break;
            U.apprendre = !U.apprendre;
            message(U.apprendre ? MSG_ATTENTE : MSG_OK, U.apprendre ? "Joue un accord au clavier MIDI" : "Apprentissage fini");
            if (U.apprendre)
                passer(ENREGISTRE, NULL, NULL, duree_du_morceau() / 4);
            break;
        case B_LIER:
            if (!du_chef("Accords"))
                lier_accord();
            break;
        case B_INSERER:
            if (!du_chef("Accords"))
                inserer_accord();
            break;
        case B_SUPPRIMER:
            if (!du_chef("Accords"))
                supprimer_accord();
            break;
        case B_SEPT:
            if (!du_chef("Accords"))
                P->septiemes = !P->septiemes;
            break;
        case B_PRE_PREC:
        case B_PRE_SUIV:
        {
            int sens = id == B_PRE_SUIV ? 1 : -1;
            // La vue des sons ouverte : sa page.
            if (vue_ouverte())
            {
                int de = premiere_page_sons(), n = nb_pages_sons() - de;
                U.page_sons = de + (borner(U.page_sons, de, de + n - 1) - de + sens + n) % n;
                break;
            }
            // L tenu : d'une famille à l'autre. (Un fût qui joue son sample
            // revient d'abord à son modèle.)
            if (batterie_choisie())
            {
                const int f = U.fut, m = borner(P->batterie.modele[f], 0, nb_modeles_fut(f) - 1);
                choisir_son(futs_au_sample(f) ? m : keysHeld() & KEY_L ? batterie_famille_voisine(f, m, sens) : batterie_voisin(f, m, sens));
                break;
            }
            int p = son_courant();
            donner_son(keysHeld() & KEY_L ? saut_de_famille(p, sens) : son_voisin(p, sens));
            break;
        }
        case B_SONS:
            // Ouverte à la page du son de la piste ; la carte relue là où
            // elle peut avoir changé (sur une carte SD, le son décrocherait)
            // (la batterie choisie : celle du fût, si son fragment s'en sert)
            if (batterie_choisie() && !futs_vue())
                break;
            *vue_des_sons() = !*vue_des_sons();
            if (vue_ouverte() && stockage_vivant)
                lister_sons(entre_deux);
            U.page_sons = 0;
            page_du_son();
            break;
        case B_OCT_MOINS:
            U.octave_clavier = borner(U.octave_clavier - 1, 0, 6);
            break;
        case B_OCT_PLUS:
            U.octave_clavier = borner(U.octave_clavier + 1, 0, 6);
            break;
        case B_MENER:
        {
            // Par la box, le Wi-Fi doit être connecté (Réglages › MIDI).
            bool box = C->ens_box && ensemble_etat() != ENS_E_RECHERCHE;
            if (box && reseau_etat() != WIFI_CONNECTE)
            {
                message(MSG_ATTENTE, "Connecte d'abord le Wi-Fi (MIDI)");
                passer(OUPS, dire("Pas de Wi-Fi"), NULL, 0);
            }
            else if (ensemble_mener(box))
                ui_message("Tu mènes l'ensemble");
            else
                message(MSG_ALERTE, "%s", box ? "La prise réseau refuse" : ensemble_texte());
            break;
        }
        case B_REJOINDRE:
        case B_MIROIR:
            if (id == B_REJOINDRE && (ensemble_etat() == ENS_E_RECHERCHE || !C->ens_box))
            {
                if (!ensemble_chercher())
                    message(MSG_ALERTE, "%s", ensemble_texte());
            }
            else if (reseau_etat() != WIFI_CONNECTE)
            {
                message(MSG_ATTENTE, "Connecte d'abord le Wi-Fi (MIDI)");
                passer(OUPS, dire("Pas de Wi-Fi"), NULL, 0);
            }
            else if (!C->chef_ip[0])
            {
                message(MSG_ATTENTE, "Règle d'abord l'adresse du chef");
            }
            else if (ensemble_rejoindre_adresse(C->chef_ip, id == B_MIROIR))
            {
                sauver_config();
                message(MSG_ATTENTE, id == B_MIROIR ? "Miroir : écrit au chef…" : "Écrit au chef…");
            }
            else
            {
                message(MSG_ALERTE, "La prise réseau refuse");
            }
            break;
        case B_ENVOYER:
            // À chaque membre, pas aux miroirs (leurs touches ne font rien).
            if (ensemble_etat() != ENS_E_CHEF)
                break;
            if (ensemble_envoyer())
            {
                U.envoi_suivi = true;
                message(MSG_ATTENTE, "Envoi de « %s »", P->nom);
            }
            else
            {
                message(MSG_ATTENTE, "%s", ens_nb_miroirs(ensemble()) ? "Un miroir ne reçoit pas le projet"
                                                                     : "Aucun membre à qui l'envoyer");
            }
            break;
        case B_RECU_OUVRIR:
        {
            // Le projet reçu remplace celui en cours, pas encore enregistré.
            envoi_t *v = ensemble_envoi();
            if (!v->pret || !confirmer(B_RECU_OUVRIR, "Ouvrir le projet reçu ? Appuie encore"))
                break;
            *P = v->recu;
            envoi_oublier(v);
            appliquer_projet();
            C->fichier[0] = 0;
            sauver_config();
            ui_message("« %s » ouvert", P->nom);
            passer(ATTEND, P->nom, NULL, 0);
            break;
        }
        case B_RECU_GARDER:
        {
            // Sur la carte, dans un fichier à lui ; le projet en cours reste.
            envoi_t *v = ensemble_envoi();
            char fichier[FICHIER_MAX];
            if (!v->pret)
                break;
            if (!stockage_pret())
            {
                message(MSG_ALERTE, "Pas de carte : Ouvrir, ou Ignorer");
            }
            else if (stockage_enregistrer("", &v->recu, fichier))
            {
                envoi_oublier(v);
                U.liste_valide = false;
                ui_message("« %s » gardé", v->recu.nom);
            }
            else
            {
                message(MSG_ALERTE, "Échec de l'écriture");
                passer(OUPS, dire("Carte"), NULL, 0);
            }
            break;
        }
        case B_RECU_IGNORER:
            envoi_oublier(ensemble_envoi());
            ui_message("Projet reçu ignoré");
            break;
        case B_PAR_BOX:
            C->ens_box = !C->ens_box;
            sauver_config();
            ui_message(C->ens_box ? "Par la box : sur le Wi-Fi" : "Sans box : DS à DS");
            break;
        case B_AU_MAC:
            if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
                message(MSG_ATTENTE, "La radio sert à l'ensemble");
            else
                atelier_envoyer(P, C);
            break;
        case B_AU_MAC_ARRETER:
            ui_message(atelier_recoit() ? "Réception arrêtée" : "Envoi arrêté");
            atelier_arreter();
            break;
        case B_DU_MAC:
            // La lecture s'arrêtera quand il arrivera : pas au milieu d'un ensemble.
            if (ensemble_etat() != ENS_E_AUCUN)
                message(MSG_ATTENTE, "Quitte d'abord l'ensemble");
            else if (!stockage_pret())
                message(MSG_ALERTE, "Pas de carte");
            else
            {
                U.suite = false;
                atelier_recevoir(C);
                if (atelier_occupe())
                    message(MSG_ATTENTE, "Choisis cette DS dans l'Atelier");
            }
            break;
        case B_SON_ICI:
            C->muet_miroir = !C->muet_miroir;
            sauver_config();
            son_ailleurs();
            ui_message(C->muet_miroir ? "Son ici coupé quand un miroir suit" : "Son ici, miroir ou pas");
            break;
        case B_MAJ:
        {
            maj_t m;
            maj_lire(&m);
            if (m.etat == MAJ_NOUVELLE)
                maj_installer();
            else if (m.etat != MAJ_RECHERCHE && m.etat != MAJ_INSTALLATION)
                maj_chercher();
            break;
        }
        case B_AUTRE_JEU:
            if ((seq_joue() || ensemble_etat() != ENS_E_AUCUN || atelier_occupe())
                && !confirmer(B_AUTRE_JEU, ensemble_etat() != ENS_E_AUCUN ? "Tu quitteras l'ensemble. Appuie encore"
                                           : atelier_recoit() ? "La réception s'arrêtera. Appuie encore"
                                           : atelier_occupe() ? "L'envoi au Mac s'arrêtera. Appuie encore"
                                                              : "La lecture s'arrêtera. Appuie encore"))
                break;
            ui_autre_jeu();
            break;
        case B_SOUS_PAGE:
        case B_SOUS_PAGE + 1:
        case B_SOUS_PAGE + 2:
            if (U.groupe < NB_GROUPES)
                U.sous[U.groupe] = (uint8_t)borner(id - B_SOUS_PAGE, 0, nb_sous_pages(U.groupe) - 1);
            break;
        case B_QUITTER:
            if (ensemble_etat() == ENS_E_CHEF && ens_nb_membres(ensemble()) > 0
                && !confirmer(B_QUITTER, "Les membres perdront le chef. Appuie encore"))
                break;
            ensemble_quitter();
            U.nb_chefs = 0;
            ui_message("Ensemble quitté");
            break;
        case B_WIFI:
            if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
            {
                message(MSG_ATTENTE, "La radio sert à l'ensemble");
                break;
            }
            changer_page(PAGE_WIFI);
            if (reseau_etat() == WIFI_ETEINT || reseau_etat() == WIFI_ECHEC)
                reseau_chercher();
            break;
        case B_SESSION:
        {
            const rtp_t *r = reseau_rtp();
            if (ensemble_etat() != ENS_E_AUCUN && !ensemble_par_box())
                message(MSG_ATTENTE, "La radio sert à l'ensemble");
            else if (rtp_actif(r))
            {
                reseau_fermer_session();
                C->automatique = 0;
                sauver_config();
            }
            else if (reseau_etat() == WIFI_VEILLE && C->wifi)
            {
                C->automatique = 1;
                sauver_config();
                reseau_demarrer(C);
            }
            else if (reseau_etat() != WIFI_CONNECTE)
            {
                message(MSG_ATTENTE, "Connecte d'abord le Wi-Fi");
                passer(OUPS, dire("Pas de Wi-Fi"), NULL, 0);
            }
            else
            {
                reseau_session(C->ip, C->port);
                C->automatique = 1;
                sauver_config();
            }
            break;
        }
        case B_WIFI_FIXE:
            C->wifi_fixe = !C->wifi_fixe;
            sauver_config();
            U.sans_besoin = 0;
            ui_message(C->wifi_fixe ? "Wi-Fi toujours allumé" : "Wi-Fi en veille quand rien n'est en MIDI");
            break;
        case B_ENREGISTRER:
            if (!stockage_pret())
            {
                message(MSG_ALERTE, "Pas de carte : rien d'enregistré");
                passer(OUPS, dire("Pas de carte"), NULL, 0);
                break;
            }
            if (!C->fichier[0])
            {
                ouvrir_clavier(B_ENREG_SOUS);
                break;
            }
            if (enregistrer(C->fichier))
            {
                ui_message("« %s » enregistré", P->nom);
                passer(COFFRE, P->nom, NULL, 0);
            }
            else
            {
                message(MSG_ALERTE, "Échec de l'écriture");
                passer(OUPS, dire("Carte"), NULL, 0);
            }
            break;
        case B_ENREG_SOUS:
            if (!stockage_pret())
            {
                message(MSG_ALERTE, "Pas de carte : rien d'enregistré");
                passer(OUPS, dire("Pas de carte"), NULL, 0);
            }
            else
                ouvrir_clavier(B_ENREG_SOUS);
            break;
        case B_RENOMMER:
            ouvrir_clavier(B_RENOMMER);
            break;
        case B_CLAVIER_ANNULER:
            if (lot_du_bouton(U.clavier_but) >= 0)
            {
                lot_clavier(U.clavier_but, CLAVIER_ANNULE);
                break;
            }
            if (U.clavier_but == B_RENOMMER_SCENE)
            {
                changer_page(PAGE_SCENES);
                break;
            }
            changer_page(PAGE_REGLAGES);
            U.section = SECTION_PROJET;
            break;
        case B_CLAVIER_OK:
            if (lot_du_bouton(U.clavier_but) >= 0)
            {
                lot_clavier(U.clavier_but, CLAVIER_VALIDE);
                break;
            }
            if (U.clavier_but == B_RENOMMER_SCENE)
            {
                int k = borner(U.scene, 0, P->nb_scenes - 1);
                // Coupé à la taille d'un nom de scène (un caractère coupé en
                // deux s'ôte : nom_scene_propre).
                char nom[NOM_SCENE];
                memcpy(nom, U.nom_edite, NOM_SCENE - 1);
                nom[NOM_SCENE - 1] = 0;
                nom_scene_propre(nom, k + 1);
                strcpy(P->scenes[k].nom, nom);
                changer_page(PAGE_SCENES);
                break;
            }
        {
            char nom[NOM_MAX];
            strcpy(nom, U.nom_edite);
            nom_propre(nom);
            strcpy(P->nom, nom);
            // Une copie va dans un nouveau fichier ; le projet en cours,
            // renommé, change de fichier.
            if (U.clavier_but == B_ENREG_SOUS || C->fichier[0])
            {
                if (enregistrer(U.clavier_but == B_ENREG_SOUS ? "" : C->fichier))
                {
                    ui_message("« %s » enregistré", P->nom);
                    passer(COFFRE, P->nom, NULL, 0);
                }
                else
                {
                    message(MSG_ALERTE, "Échec de l'écriture");
                    passer(OUPS, dire("Carte"), NULL, 0);
                }
            }
            U.liste_valide = false;
            changer_page(PAGE_REGLAGES);
            U.section = SECTION_PROJET;
            break;
        }
        case B_CHARGER:
        {
            const fiche_projet_t *f = fiche_choisie();
            if (!f)
            {
                message(MSG_ATTENTE, "Choisis un projet dans la liste");
                break;
            }
            if (!confirmer(B_CHARGER, "Ouvrir ce projet ? Appuie encore"))
                break;
            if (stockage_charger(f->fichier, P))
            {
                appliquer_projet();
                strcpy(C->fichier, f->fichier);
                sauver_config();
                ui_message("« %s » ouvert", P->nom);
                passer(ATTEND, P->nom, NULL, 0);
            }
            else
            {
                message(MSG_ALERTE, "Projet illisible");
            }
            break;
        }
        case B_SUPPR_PROJET:
        {
            const fiche_projet_t *f = fiche_choisie();
            if (!f)
            {
                message(MSG_ATTENTE, "Choisis un projet dans la liste");
                break;
            }
            if (!confirmer(B_SUPPR_PROJET, "Supprimer de la carte ? Appuie encore"))
                break;
            if (stockage_supprimer(f->fichier))
            {
                if (!strcmp(C->fichier, f->fichier))
                {
                    C->fichier[0] = 0;
                    sauver_config();
                }
                U.choix[0] = 0;
                U.liste_valide = false;
                ui_message("Projet supprimé");
                passer(BALAI, dire("Projet"), NULL, 0);
            }
            else
            {
                message(MSG_ALERTE, "Échec de la suppression");
                passer(OUPS, dire("Carte"), NULL, 0);
            }
            break;
        }
        case B_LISTE_HAUT:
            U.liste_haut = borner(U.liste_haut - LIGNES_LISTE, 0, U.nb_liste);
            break;
        case B_LISTE_BAS:
            if (U.liste_haut + LIGNES_LISTE < U.nb_liste)
                U.liste_haut += LIGNES_LISTE;
            break;
        case B_NOUVEAU:
            if (confirmer(B_NOUVEAU, "Nouveau projet vide ? Appuie encore"))
            {
                projet_vide(P);
                appliquer_projet();
                C->fichier[0] = 0;
                sauver_config();
                ui_message("Nouveau projet");
                passer(OEUF, dire(P->nom), NULL, 0);
            }
            break;
        case B_DEMO:
            if (confirmer(B_DEMO, "Ouvrir la démo ? Appuie encore"))
            {
                projet_defaut(P);
                appliquer_projet();
                C->fichier[0] = 0;
                sauver_config();
                ui_message("Démo ouverte");
                passer(ATTEND, dire(P->nom), NULL, 0);
            }
            break;
        case B_RETOUR:
            changer_page(PAGE_REGLAGES);
            break;
        case B_WFC:
            reseau_wfc();
            C->wifi = 1;
            sauver_config();
            changer_page(PAGE_REGLAGES);
            break;
        case B_CHERCHER:
            reseau_chercher();
            U.nb_aps = 0;
            break;
        case B_COUPER:
            reseau_couper();
            C->automatique = 0;
            sauver_config();
            break;
        default:
            break;
    }
}

static void activer(const widget_t *w)
{
    switch (w->genre)
    {
        case W_ONGLET:
            changer_page(page_de_l_onglet(w->id));
            break;
        case W_PAD:
            couper(w->id, !U.l_tenu);
            break;
        case W_SCENE:
            if (U.page == PAGE_ACCORDS)
                montrer_scene(w->id);
            else
                toucher_scene(w->id);
            break;
        case W_CIBLE:
            U.cibles ^= (uint8_t)(1 << w->id);
            break;
        case W_PISTE:
            if (U.piste != w->id)
            {
                seq_lacher_directes();
                U.note_y = -1;
            }
            if (U.piste == w->id && (U.page == PAGE_PAS || U.page == PAGE_SON))
                couper(w->id, false);       // toucher la piste choisie la coupe
            U.piste = w->id;
            page_du_son();
            break;
        case W_FUT:
        {
            // Le fût touché se fait entendre sur la page Son ; sur la page
            // Pas, il se tait, comme ses pas.
            bool entendre = U.page == PAGE_SON;
            if ((U.page == PAGE_PAS || U.page == PAGE_SON) && U.fut == w->id)
            {
                // Comme les pastilles des pistes : toucher le fût déjà
                // choisi le coupe, ou le rétablit.
                couper(COUPURE_FUT + w->id, false);
                if (entendre && !est_coupe(COUPURE_FUT + w->id))
                    seq_frapper(w->id, 100);
                break;
            }
            U.fut = w->id;
            if (entendre)
                seq_frapper(w->id, 100);
            break;
        }
        case W_GROUPE:
            // (L'onglet Grain : son fragment sait s'il était déjà choisi.)
            if (w->id == GROUPE_GRAIN)
                grain_ouvrir(U.groupe == GROUPE_GRAIN);
            // L'onglet choisi, touché de nouveau : sa sous-page suivante.
            else if (U.groupe == w->id && nb_sous_pages(w->id) > 1)
                U.sous[w->id] = (uint8_t)((U.sous[w->id] + 1) % nb_sous_pages(w->id));
            U.groupe = w->id;
            break;
        case W_PREREGLAGE:
            toucher_son(w->id, false);
            break;
        case W_SECTION:
            if (w->id == SECTION_PROJET && U.section != SECTION_PROJET && stockage_vivant)
                U.liste_valide = false;
            if (w->id != U.section)
                U.suite = false;
            U.section = w->id;
            break;
        case W_PROJET:
            if (U.liste_haut + w->id < U.nb_liste)
                strcpy(U.choix, liste_projets[U.liste_haut + w->id].fichier);
            break;
        case W_TOUCHE:
        {
            const touche_t *t = NULL;
            int couche = U.chiffres ? 1 : 0, r = w->id / 10, k = w->id % 10;
            if (r < 4 && k < 10)
                t = &TOUCHES[couche][r][k];
            if (t && t->t)
                taper(t->t);
            break;
        }
        case W_PAS:
            U.pas = rang_du_pas(w->id);
            if (U.pas < longueur_choisie())
            {
                pas_t *s = pas_choisi();
                s->on = !s->on;
                if (s->on)
                    entendre_pas_ecrit();
            }
            break;
        case W_CHAMP:
        {
            if (w->id == F_SAMPLE)
            {
                appuyer(B_SONS);        // la vue des sons, à la page du sien
                break;
            }
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            // (Une forme, un filtre… de la page Son : jusqu'à huit choix.)
            if (mx > mn && mx - mn <= (w->id >= F_PARAM && w->id < F_PARAM + NB_PARAMS ? 7 : 3))
            {
                int v = champ_lire(w->id) + 1;
                champ_ecrire(w->id, v > mx ? mn : v);
            }
            break;
        }
        case W_PAGE:
            if (w->id < pages_choisies())
                toucher_page(w->id);
            else
                allonger(w->id);
            break;
        case W_ACCORD:
            if (w->id >= nb_accords() && du_chef("Accords"))
                break;
            if (w->id >= nb_accords())
            {
                accord_t *const A = les_accords();
                for (int i = nb_accords(); i <= w->id; i++)
                    A[i] = A[nb_accords() - 1];
                *projet_nb_accords(P, U.progression) = (uint8_t)(w->id + 1);
            }
            U.accord = w->id;
            U.accord_montre = true;
            U.scenes_ouvertes = false;      // ses réglages reviennent
            seq_ecouter_accord(accord_choisi());
            break;
        case W_DEGRE:
            if (du_chef("Accords"))
                break;
            accord_degre(P->tonique, P->mode, w->id, P->septiemes, accord_choisi());
            accord_choisi()->renv = 0;
            U.scenes_ouvertes = false;
            seq_ecouter_accord(accord_choisi());
            break;
        case W_BOUTON:
            appuyer(w->id);
            break;
        case W_COULEUR:
            // La couleur d'accent : tout se redessine, et la carte la garde.
            if (w->id != palette_choisie())
            {
                C->accent = (uint8_t)w->id;
                palette_choisir(w->id);
                zones_oublier(HAUT);
                zones_oublier(BAS);
                sauver_config();
            }
            break;
        case W_CHEF:
            if (w->id < U.nb_chefs)
            {
                const chef_trouve_t *c = &U.chefs[w->id];
                if (!c->ouvert)
                    message(MSG_ATTENTE, "L'ensemble de %s est complet", c->nom);
                else if (ensemble_rejoindre(c))
                    message(MSG_ATTENTE, "Rejoint %s…", c->nom);
                else
                    message(MSG_ALERTE, "%s ne répond plus", c->nom);
            }
            break;
        case W_AP:
            if (w->id < U.nb_aps)
            {
                const point_acces_t *ap = &U.aps[w->id];
                if (reseau_rejoindre(ap))
                {
                    C->wifi = ap->wfc ? 1 : 2;
                    strncpy(C->ssid, ap->ssid, 32);
                    sauver_config();
                    changer_page(PAGE_REGLAGES);
                }
                else
                {
                    message(MSG_ALERTE, "Impossible de rejoindre %s", ap->ssid);
                }
            }
            break;
        default:
            break;
    }
}

static void ajuster(const widget_t *w, uint32_t dir)
{
    int d = (dir & (KEY_RIGHT | KEY_UP)) ? 1 : -1;
    bool vertical = (dir & (KEY_UP | KEY_DOWN)) != 0;
    switch (w->genre)
    {
        case W_CHAMP:
        {
            if (w->id == F_SAMPLE)
            {
                int k = sample_voisin(d);
                if (k >= 0)
                    donner_son(k);
                else
                    message(MSG_ATTENTE, sample_vu()->nb > 1 ? "Les autres samples ne tiennent pas"
                                                             : "Pas d'autre sample sur la carte");
                break;
            }
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            champ_ecrire(w->id, champ_lire(w->id) + (vertical ? d * g : d));
            break;
        }
        case W_PAS:
        {
            U.pas = rang_du_pas(w->id);
            pas_t *s = pas_choisi();
            if (U.pas >= longueur_choisie())
                break;
            if (batterie_choisie())
            {
                // ← → la vélocité, ↑ ↓ la chance
                if (vertical)
                    s->prob = (uint8_t)borner(s->prob + 10 * d, 0, 100);
                else
                    s->vel = (uint8_t)borner(s->vel + 10 * d, 1, 127);
            }
            else if (U.piste == PISTE_MELODIE)
                s->val = (uint8_t)(vertical ? note_decaler(s->val, d) : borner(s->val + 12 * d, 0, 127));
            else if (U.piste == PISTE_BASSE)
                s->val = (uint8_t)borner(s->val + d, 0, NB_CHOIX_BASSE - 1);
            else if (vertical)
                s->duree = (uint8_t)borner(s->duree + d, 1, 16);
            else
                s->vel = (uint8_t)borner(s->vel + 10 * d, 1, 127);
            s->on = 1;
            entendre_pas_ecrit();
            break;
        }
        case W_ACCORD:
        {
            if (w->id >= nb_accords() || du_chef("Accords"))
                break;
            U.accord = w->id;
            accord_t *a = accord_choisi();
            if (vertical)
                a->qualite = (uint8_t)((a->qualite + d + NB_QUALITES) % NB_QUALITES);
            else
                a->fond = (uint8_t)((a->fond + d + 12) % 12);
            if (a->renv >= QUALITES[a->qualite].n)
                a->renv = 0;
            seq_ecouter_accord(a);
            break;
        }
        default:
            break;
    }
}

// Écran tactile

static void tactile(uint32_t appuye, uint32_t tenu, uint32_t lache)
{
    touchPosition tp;
    if (appuye & KEY_TOUCH)
    {
        touchRead(&tp);
        U.touche = -1;
        U.glisse = false;
        U.tx0 = tp.px;
        U.ty0 = tp.py;
        for (int i = nbW - 1; i >= 0; i--)
        {
            widget_t *w = &W[i];
            if (tp.px < w->x || tp.px >= w->x + w->l || tp.py < w->y || tp.py >= w->y + w->h)
                continue;
            // L tenu, l'autre geste : en Compo, une pastille ou un fût
            // touché se coupe ou se rétablit au premier temps de la mesure
            // suivante, sans être choisi ; en Live, un pad (une tranche,
            // Revenir) le fait tout de suite. Le relâcher ne change alors pas
            // d'onglet. R tenu et l'écran touché : au relâcher de R, revenir
            // à l'autre mode.
            if (tenu & KEY_R)
                U.r_utilisee = true;
            if (tenu & KEY_L)
            {
                U.epaule_utilisee = true;
                if (!live() && (w->genre == W_PISTE || w->genre == W_FUT))
                {
                    couper(w->genre == W_PISTE ? w->id : COUPURE_FUT + w->id, true);
                    break;
                }
            }
            choisir(w);
            switch (w->genre)
            {
                case W_PIANO:
                    U.touche = cle(w->genre, w->id);
                    U.note_piano = note_piano(tp.px, tp.py);
                    seq_note_directe(U.piste, U.note_piano, 100);
                    break;
                case W_PREREGLAGE:
                    if (!toucher_son(w->id, true))
                        break;
                    U.touche = cle(w->genre, w->id);
                    U.note_piano = base_clavier();
                    seq_note_directe(U.piste, U.note_piano, 100);
                    break;
                case W_ONGLET:
                case W_PISTE:
                case W_FUT:
                case W_GROUPE:
                case W_SECTION:
                case W_PROJET:
                    activer(w);
                    break;
                case W_CHAMP:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = champ_lire(w->id);
                    break;
                case W_PAS:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = pas_de(rang_du_pas(w->id))->val;
                    break;
                case W_ACCORD:
                    U.touche = cle(w->genre, w->id);
                    U.v0 = w->id < nb_accords() ? les_accords()[w->id].octave : 0;
                    break;
                case W_PAD:
                    U.touche = cle(w->genre, w->id);
                    U.pad_images = 0;
                    break;
                case W_GESTE:
                    U.touche = cle(w->genre, w->id);
                    U.geste_doigt = w->id;
                    break;
                case W_XY:
                    U.touche = cle(w->genre, w->id);
                    U.xy_tenu = true;
                    toucher_xy(tp.px, tp.py);
                    break;
                case W_XY2:
                    U.touche = cle(w->genre, w->id);
                    nuage_toucher(tp.px, tp.py);
                    break;
                default:
                    U.touche = cle(w->genre, w->id);
                    break;
            }
            if (w->genre == W_CHAMP && champ_mix(w->id))
                toucher_mix(w, tp.px, tp.py);
            break;
        }
        return;
    }

    int t = U.touche >= 0 ? index_de(U.touche) : -1;
    if ((tenu & KEY_TOUCH) && t >= 0)
    {
        touchRead(&tp);
        const widget_t *w = &W[t];
        int dx = tp.px - U.tx0, dy = tp.py - U.ty0;
        // Live : un pad tenu fait le solo ; le filtre et la table de mixage
        // suivent le doigt ; un geste se tient.
        if (w->genre == W_PAD)
        {
            if (!U.solo && ++U.pad_images >= SOLO_IMAGES)
            {
                U.solo = true;
                seq_solo(w->id);
            }
            return;
        }
        if (w->genre == W_XY)
        {
            toucher_xy(tp.px, tp.py);
            return;
        }
        if (w->genre == W_XY2)
        {
            nuage_toucher(tp.px, tp.py);
            return;
        }
        if (w->genre == W_GESTE)
            return;
        if (w->genre == W_CHAMP && champ_mix(w->id))
        {
            toucher_mix(w, tp.px, tp.py);
            return;
        }
        if (w->genre == W_PIANO)
        {
            if (tp.py >= PIANO_Y - 1 && tp.py < PIANO_Y + PIANO_H)
            {
                int n = note_piano(tp.px, tp.py);
                if (n != U.note_piano)
                {
                    seq_note_directe(U.piste, U.note_piano, 0);
                    U.note_piano = n;
                    seq_note_directe(U.piste, n, 100);
                }
            }
            return;
        }
        if (!U.glisse && (abs(dx) > 5 || abs(dy) > 5))
            U.glisse = true;
        if (!U.glisse)
            return;
        if (w->genre == W_CHAMP && w->id == F_SAMPLE)
            return;             // chaque sample traversé se lirait sur la carte
        if (w->genre == W_CHAMP)
        {
            // Glisser vers la droite ou vers le haut augmente.
            int mn, mx, g;
            bornes(w->id, &mn, &mx, &g);
            int px = mx - mn > 40 ? 2 : (mx - mn > 12 ? 4 : 10);
            int v = U.v0 + (dx - dy) / px;
            if (v != champ_lire(w->id))
                champ_ecrire(w->id, v);
        }
        else if (w->genre == W_ACCORD && w->id < nb_accords())
        {
            // Glisser sur un accord : son octave, un cran tous les 12 pixels
            // (vers le haut : plus haut). On l'entend à chaque cran.
            int v = borner(U.v0 - dy / 12, 0, 6);
            if (v != champ_lire(F_ACC_OCTAVE))
            {
                champ_ecrire(F_ACC_OCTAVE, v);
                char nom[24];
                accord_nom(accord_choisi(), nom);
                message(MSG_OK, "%s : octave %d", nom, v);
            }
        }
        else if (w->genre == W_PAS && rang_du_pas(w->id) < longueur_choisie())
        {
            pas_t *s = pas_de(rang_du_pas(w->id));
            int v = s->val;
            if (U.piste == PISTE_MELODIE)
                v = note_decaler(U.v0, -dy / 5);
            else if (U.piste == PISTE_BASSE)
                v = borner(U.v0 - dy / 8, 0, NB_CHOIX_BASSE - 1);
            if (v != s->val)
            {
                s->val = (uint8_t)v;
                s->on = 1;
                entendre_pas_ecrit();
            }
        }
        return;
    }

    if (lache & KEY_TOUCH)
    {
        if (t >= 0)
        {
            const widget_t *w = &W[t];
            if (w->genre == W_PIANO || w->genre == W_PREREGLAGE)
            {
                seq_note_directe(U.piste, U.note_piano, 0);
            }
            else if (w->genre == W_PAD)
            {
                // Lâché : le solo finit ; sinon, c'était un toucher.
                if (U.solo)
                {
                    seq_solo(-1);
                    U.solo = false;
                }
                else
                {
                    activer(w);
                }
            }
            else if (w->genre == W_GESTE || w->genre == W_XY || w->genre == W_XY2
                     || (w->genre == W_CHAMP && champ_mix(w->id)))
            {
                // déjà fait en touchant
            }
            else if (!U.glisse)
            {
                activer(w);
            }
        }
        U.touche = -1;
        U.geste_doigt = -1;
        U.xy_tenu = false;
        lots_lacher();
    }
}

static void apprendre(void)
{
    if (!U.apprendre || U.page != PAGE_ACCORDS || seq_role() == ENS_MEMBRE)
        return;
    uint8_t n[8];
    int k = seq_notes_tenues(n, 8);
    if (k < 2)
        return;
    accord_t a = *accord_choisi();
    if (!accord_reconnaitre(n, k, &a))
        return;
    a.voicing = 0;
    if (memcmp(&a, accord_choisi(), sizeof(a)) != 0)
    {
        *accord_choisi() = a;
        char nom[24];
        accord_nom(&a, nom);
        ui_message("Appris : %s", nom);
    }
}

static void touche_y(bool appuye)
{
    if (U.page == PAGE_SON && batterie_choisie())
    {
        if (appuye)
            seq_frapper(U.fut, 100);
        return;
    }
    if (U.page == PAGE_SON)
    {
        if (appuye)
        {
            U.note_y = base_clavier();
            seq_note_directe(U.piste, U.note_y, 100);
        }
        else if (U.note_y >= 0)
        {
            seq_note_directe(U.piste, U.note_y, 0);
            U.note_y = -1;
        }
        return;
    }
    if (!appuye)
        return;
    if (U.page == PAGE_ACCORDS)
        seq_ecouter_accord(accord_choisi());
    else if (U.page == PAGE_PAS)
        ecouter_pas();
}
