// TakoTakt avec la pieuvre. Ce qu'on sait du Wi-Fi, de la session du Mac et de l'ensemble, relevé cinq fois par seconde.

// Page Réglages : la chaîne Wi-Fi → Mac → session, l'horloge, le MIDI, le
// processeur. Ce que montre le panneau, relevé cinq fois par seconde
// (ui_tache) : un compteur qui change à chaque note ne fait pas redessiner à
// chaque image.
static struct
{
    char wifi[40], wifi_sous[24], mac[24], mac_sous[48], session[16], session_sous[48];
    char horloge[40], horloge_sous[32], midi[48], midi_sous[24];
    couleur_t p_wifi, p_mac, p_session, p_horloge, p_midi;
    bool lien_mac, lien_session;
    midi_vu_t j;
    char ligne[40];
    int nj;
    int parts[NB_CHARGES], total;
    uint32_t decrochages;
    int permises, du_mode;
    int etat_wifi, etat_rtp, etat_ens, nb_ens;  // au relevé : un changement le refait aussitôt
    const char *leg[3], *leg2[2];       // les légendes des nœuds et des cartes
    bool vue_ensemble;                  // la radio sert à l'ensemble
} CX = { .leg = { "WI-FI", "MAC", "SESSION" }, .leg2 = { "HORLOGE", "MIDI" } };

// L'ensemble (Réglages › Ensemble, ou une DS dans un ensemble) : la chaîne
// devient radio → chef → membres, les cartes l'horloge et les accords.
static void relever_ensemble(void)
{
    const ens_t *en = ensemble();
    int e = ensemble_etat();
    bool chef = e == ENS_E_CHEF, membre = e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION;
    bool miroir = membre && ens_est_miroir(en);
    bool muet = e == ENS_E_PERDU || (membre && ens_chef_muet(en, horloge_tops64()));
    int n = chef ? ens_nb_membres(en) : (membre ? en->nb_chef : 0);
    CX.leg[0] = "RADIO";
    CX.leg[1] = "CHEF";
    CX.leg[2] = "MEMBRES";
    CX.leg2[1] = "ACCORDS";
    char b[16];

    bool box = ensemble_par_box();
    strcpy(CX.wifi, e == ENS_E_AUCUN ? "Wi-Fi" : (box ? "Par la box" : "Sans box"));
    if (box)
        texte_ip(reseau_ip(), CX.wifi_sous, sizeof(CX.wifi_sous));
    else
        snprintf(CX.wifi_sous, sizeof(CX.wifi_sous), "%s", ensemble_texte());
    CX.p_wifi = box && reseau_etat() != WIFI_CONNECTE ? C_ALERTE : couleur_ensemble(e);

    if (chef)
    {
        snprintf(CX.mac, sizeof(CX.mac), "%s", en->nom);
        strcpy(CX.mac_sous, "cette DS");
        CX.p_mac = C_OK;
    }
    else if (membre)
    {
        snprintf(CX.mac, sizeof(CX.mac), "%s", en->chef);
        CX.mac_sous[0] = 0;
        if (muet)
            strcpy(CX.mac_sous, "muet");
        else if (en->aller_retour)
        {
            texte_ms(ens_us(en->aller_retour), b, sizeof(b));
            snprintf(CX.mac_sous, sizeof(CX.mac_sous), "aller-retour %s", b);
        }
        CX.p_mac = muet ? C_ALERTE : (en->cale ? C_OK : C_ATTENTE);
    }
    else
    {
        strcpy(CX.mac, "Aucun");
        strcpy(CX.mac_sous, e == ENS_E_RECHERCHE ? "cherché…" : "");
        CX.p_mac = C_ETEINT;
    }

    int calees = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        calees += chef && en->membres[aid].present && (en->membres[aid].etat & ENS_CALE);
    if (chef)
    {
        snprintf(CX.session, sizeof(CX.session), "%d DS", n);
        snprintf(CX.session_sous, sizeof(CX.session_sous), n ? "%d calée%s" : "aucune", calees,
                 calees > 1 ? "s" : "");
    }
    else if (membre)
    {
        snprintf(CX.session, sizeof(CX.session), "%d DS", n > 1 ? n - 1 : 0);
        strcpy(CX.session_sous, "avec le chef");
    }
    else
    {
        strcpy(CX.session, "0 DS");
        CX.session_sous[0] = 0;
    }
    CX.p_session = (chef && n) || (membre && en->cale && !muet) ? C_OK : C_ETEINT;
    CX.lien_mac = chef || (e == ENS_E_MEMBRE && !muet);
    CX.lien_session = chef ? n > 0 : (e == ENS_E_MEMBRE && en->cale && !muet);

    if (chef)
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Mène · %d BPM", P->tempo);
        snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), n ? "donnée à %d DS" : "à personne encore", n);
    }
    else if (membre)
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "%s · %d BPM", miroir ? "Miroir" : "Suit", P->tempo);
        int32_t ec = seq_ecart_chef();
        uint32_t us = (uint32_t)(((int64_t)(ec < 0 ? -ec : ec) * 1000000 * TOPS_PAR_TRAME) / ((int64_t)HORLOGE_BUS * 65536));
        texte_ms(us, b, sizeof(b));
        if (miroir && en->cale)
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), en->mir.tard ? "%lu en retard" : "à son heure",
                     (unsigned long)en->mir.tard);
        else if (seq_joue() && en->cale)
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), "écart %s", b);
        else
            strcpy(CX.horloge_sous, en->chef_joue ? "se cale…" : "attend le chef");
    }
    else
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Interne · %d BPM", P->tempo);
        CX.horloge_sous[0] = 0;
    }
    CX.p_horloge = C_OK;
    // Sans box, pas de MIDI pendant l'ensemble : la radio lui sert. Par la
    // box, la session du Mac continue.
    if (e != ENS_E_AUCUN && !box)
    {
        CX.nj = 0;
        CX.vue_ensemble = true;
    }
    char mode[16];
    mode_minuscule(mode);
    snprintf(CX.midi, sizeof(CX.midi), "%d accord%s", P->nb_accords, P->nb_accords > 1 ? "s" : "");
    snprintf(CX.midi_sous, sizeof(CX.midi_sous), "%s %s", NOMS_NOTES[borner(P->tonique, 0, 11)], mode);
    CX.p_midi = (chef && n) || (membre && en->accords_changes) ? C_OK : C_ETEINT;
    if (membre)
        snprintf(CX.midi + strlen(CX.midi), sizeof(CX.midi) - strlen(CX.midi), " du chef");
    if (miroir)
        CX.p_midi = en->mir.pret ? C_OK : C_ATTENTE;
}

static void relever_connexion(void)
{
    const rtp_t *r = reseau_rtp();
    uint32_t ip = reseau_ip();
    int e = reseau_etat();
    // Wi-Fi : le réseau et l'adresse de la DS, ou son état
    if (ip)
    {
        snprintf(CX.wifi, sizeof(CX.wifi), "%s", C->wifi == 2 && C->ssid[0] ? C->ssid : "WFC");
        texte_ip(ip, CX.wifi_sous, sizeof(CX.wifi_sous));
    }
    else
    {
        snprintf(CX.wifi, sizeof(CX.wifi), "%s", reseau_texte());
        CX.wifi_sous[0] = 0;
    }
    // Le Mac : son adresse, son port ou le nom de sa session
    snprintf(CX.mac, sizeof(CX.mac), "%u.%u.%u.%u", C->ip[0], C->ip[1], C->ip[2], C->ip[3]);
    if (r->nom_distant[0])
        snprintf(CX.mac_sous, sizeof(CX.mac_sous), "%.24s", r->nom_distant);
    else
        snprintf(CX.mac_sous, sizeof(CX.mac_sous), "port %u", C->port);
    // La session : son état en un mot, le détail dessous
    static const char *const ETATS[] = { "Arrêtée", "Invitation", "Invitation", "Ouverte", "Refusée", "Muette",
                                         "Fermée", "Coupée" };
    char detail[48];
    rtp_texte_detail(r, C->port, horloge_100us(), detail, sizeof(detail));
    snprintf(CX.session, sizeof(CX.session), "%s", ETATS[borner(r->etat, 0, 7)]);
    const char *sep = strstr(detail, " · ");
    if (r->etat == RTP_SANS_REPONSE)
        snprintf(CX.session_sous, sizeof(CX.session_sous), "%s", detail);
    else if (r->etat == RTP_INVITE_CTRL || r->etat == RTP_INVITE_DONNEES)
        snprintf(CX.session_sous, sizeof(CX.session_sous), "%s", detail + (strlen(detail) > 11 ? 11 : 0));
    else
        snprintf(CX.session_sous, sizeof(CX.session_sous), "%s", sep ? sep + 4 : "");
    // L'horloge
    int tempo = seq_tempo_x10();
    int ecart = seq_horloge_ecart_us();
    if (!P->horloge)
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Interne · %d BPM", P->tempo);
        strcpy(CX.horloge_sous, P->envoi_horloge ? "envoyée au Mac" : "pas envoyée");
    }
    else
    {
        snprintf(CX.horloge, sizeof(CX.horloge), "Externe · %d,%d BPM", tempo / 10, tempo % 10);
        if (seq_horloge_marge_ms() >= 0)
            // Datée : la DS joue chaque impulsion à l'heure du Mac, plus ce retard.
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), "retard %d ms", seq_horloge_marge_ms());
        else if (seq_horloge_recue())
            snprintf(CX.horloge_sous, sizeof(CX.horloge_sous), "écart %d,%d ms", ecart / 1000, (ecart % 1000) / 100);
        else
            strcpy(CX.horloge_sous, "rien reçu");
    }
    uint32_t recus, envoyes, hr, he;
    seq_compteurs(&recus, &envoyes, &hr, &he);
    // L'horloge comptée est celle qui compte : reçue du Mac, ou envoyée.
    uint32_t h = P->horloge ? hr : he;
    snprintf(CX.midi, sizeof(CX.midi), "%lu reçu%s · %lu envoyé%s", (unsigned long)recus, recus > 1 ? "s" : "",
             (unsigned long)envoyes, envoyes > 1 ? "s" : "");
    snprintf(CX.midi_sous, sizeof(CX.midi_sous), "horloge %lu", (unsigned long)h);
    CX.p_wifi = couleur_wifi(e);
    CX.p_mac = r->etat == RTP_CONNECTE ? C_OK : C_ETEINT;
    CX.p_session = couleur_session(r);
    CX.p_horloge = !P->horloge || seq_horloge_recue() ? C_OK : C_ETEINT;
    CX.p_midi = recus + envoyes ? C_OK : C_ETEINT;
    CX.lien_mac = e == WIFI_CONNECTE;
    CX.lien_session = r->etat == RTP_CONNECTE;
    CX.nj = seq_journal(&CX.j, 1);
    if (CX.nj)
        texte_midi(&CX.j, CX.ligne);
    for (int i = 0; i < NB_CHARGES; i++)
        CX.parts[i] = charge(i);
    CX.total = charge_totale();
    CX.decrochages = audio_decrochages();
    CX.permises = synthe_voix_permises();
    CX.du_mode = synthe_voix_du_mode();
    CX.etat_wifi = e;
    CX.etat_rtp = r->etat;
    CX.etat_ens = ensemble_etat();
    CX.nb_ens = ens_nb_membres(ensemble());
    CX.leg[0] = "WI-FI";
    CX.leg[1] = "MAC";
    CX.leg[2] = "SESSION";
    CX.leg2[0] = "HORLOGE";
    CX.leg2[1] = "MIDI";
    CX.vue_ensemble = false;
    if (CX.etat_ens != ENS_E_AUCUN || (U.page == PAGE_REGLAGES && U.section == SECTION_ENSEMBLE))
        relever_ensemble();
}
