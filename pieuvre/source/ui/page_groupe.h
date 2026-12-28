// TakoTakt avec la pieuvre. Réglages › Ensemble. Fiche P12.

// Réglages › Ensemble : plusieurs DS sans box. Une mène (le chef : son
// tempo, ses départs, ses accords), les autres la rejoignent. En haut l'état,
// puis les boutons, puis les chefs trouvés, les membres du chef, ou le chef
// d'un membre.

// « 1,2 ms » d'une durée en µs.
static void texte_ms(uint32_t us, char *b, int n)
{
    uint32_t d = (us + 50) / 100;
    snprintf(b, (size_t)n, "%lu,%lu ms", (unsigned long)(d / 10), (unsigned long)(d % 10));
}

static couleur_t couleur_ensemble(int e)
{
    switch (e)
    {
        case ENS_E_CHEF:
        case ENS_E_MEMBRE: return C_OK;
        case ENS_E_PREPARATION:
        case ENS_E_RECHERCHE:
        case ENS_E_CONNEXION: return C_ATTENTE;
        case ENS_E_PERDU:
        case ENS_E_IMPOSSIBLE: return C_ALERTE;
        default: return C_ETEINT;
    }
}

// Une ligne de la liste : une pastille, un nom, un détail ; à droite, une
// valeur. Dessinée sur 21 de haut ; touchable, sa cible en prend 22.
static void ligne_ensemble(int cle_z, int y, couleur_t p, const char *nom, const char *detail, const char *droite,
                           bool touchable, bool f)
{
    const int h = 21;
    uint32_t sg = sig_texte(sig_texte(sig_texte(sig(sig(sig(p, touchable), f), y), nom), detail), droite);
    if (!zone(cle_z, sg))
        return;
    sous(4, y, 248, h);
    d_panneau(4, y, 248, h, 4, f ? C_RELEVE : C_PANNEAU, f ? C_GRIS7 : C_RELEVE);
    if (f)
        d_cadre(4, y, 248, h, 4, C_BLANC);
    d_arrondi(11, y + 8, 5, 5, 2, p);
    int w = tx_l(21, y + 14, 110, &POLICE_TEXTE, C_TEXTE, nom);
    tx_l(27 + w, y + 14, 150 - w, &POLICE_PETITE, C_LEGENDE, detail);
    tx_d(246, y + 14, &POLICE_PETITE, touchable ? C_TEXTE : C_SECOND, droite);
    d_clip_tout();
}

// Le projet reçu d'un chef, sur les deux dernières lignes (de 118 à
// BARRE_Y) : son nom et d'où il vient, puis Ouvrir, Garder (sur la carte),
// Ignorer. Pendant qu'il arrive (un membre), la dernière : où il en est.
// Rend les lignes prises.
static int bloc_recu(void)
{
    const envoi_t *v = ensemble_envoi();
    char a[16], b[40];
    if (ens_est_miroir(ensemble()))
        return 0;       // un miroir montre l'écran du chef, ses touches ne font rien
    if (v->pret)
    {
        snprintf(b, sizeof(b), "de %s", v->de);
        ligne_ensemble(cle(W_DECOR, 230), 118, C_OK, v->recu.nom, b, "reçu", false, false);
        bouton(B_RECU_OUVRIR, 4, 140, 80, 22, -1, "Ouvrir", STYLE_PLEIN);
        bouton(B_RECU_GARDER, 88, 140, 80, 22, -1, "Garder", STYLE_NORMAL);
        bouton(B_RECU_IGNORER, 172, 140, 80, 22, -1, "Ignorer", STYLE_DISCRET);
        return 2;
    }
    int recus, nb;
    if (seq_role() == ENS_MEMBRE && envoi_arrive(v, horloge_tops64(), &recus, &nb))
    {
        snprintf(a, sizeof(a), "%d/%d", recus, nb);
        snprintf(b, sizeof(b), "de %s", v->r_de);
        ligne_ensemble(cle(W_DECOR, 230), 140, C_ATTENTE, "Un projet", b, a, false, false);
        return 1;
    }
    return 0;
}

static void reglages_ensemble(void)
{
    int e = ensemble_etat();
    const ens_t *en = ensemble();
    bool box = ensemble_par_box();
    char ligne[64], a[24], b[16], ipt[20];
    couleur_t ce = couleur_ensemble(e);
    if (e == ENS_E_RECHERCHE)
        U.nb_chefs = ensemble_liste(U.chefs, 4);
    texte_ip(reseau_ip(), ipt, sizeof(ipt));
    switch (e)
    {
        case ENS_E_IMPOSSIBLE:
            strcpy(ligne, "Le sans-fil local ne répond pas ici");
            break;
        case ENS_E_PREPARATION:
            strcpy(ligne, "La radio change de mode…");
            break;
        case ENS_E_RECHERCHE:
            strcpy(ligne, U.nb_chefs ? "Touche le chef à rejoindre" : "Aucun chef : une DS doit mener");
            break;
        case ENS_E_CONNEXION:
            snprintf(ligne, sizeof(ligne), box ? "Écrit à %s…" : "Rejoint %s…", en->chef[0] ? en->chef : "le chef");
            break;
        case ENS_E_CHEF:
            // Par la box, les membres ont besoin de son adresse.
            if (box)
                snprintf(ligne, sizeof(ligne), "Par la box · ton adresse %s", ipt);
            else
                strcpy(ligne, "Ton tempo et tes accords, pour tous");
            break;
        case ENS_E_MEMBRE:
            if (ens_est_miroir(en))
                snprintf(ligne, sizeof(ligne), "Miroir de %s : son jeu, son écran", en->chef);
            else
                snprintf(ligne, sizeof(ligne), "Tempo et accords de %s", en->chef);
            break;
        case ENS_E_PERDU:
            snprintf(ligne, sizeof(ligne), "Cherche %s ; la lecture continue", en->chef);
            break;
        default:
            strcpy(ligne, "Une DS mène, les autres la suivent");
            break;
    }
    if (zone(cle(W_DECOR, 200), sig_texte(sig_texte(sig(e, ce), ensemble_texte()), ligne)))
    {
        sous(4, 27, 248, 28);
        d_panneau(4, 27, 248, 28, 4, C_PANNEAU, C_RELEVE);
        d_icone(11, 34, ICONE_WIFI, ce == C_ETEINT ? C_LEGENDE : ce);
        int w = tx(31, 39, &POLICE_TEXTE, C_TEXTE, "Ensemble");
        tx(36 + w, 39, &POLICE_PETITE, ce == C_ETEINT ? C_LEGENDE : ce, ensemble_texte());
        tx_l(31, 51, 218, &POLICE_PETITE, C_LEGENDE, ligne);
        d_clip_tout();
    }

    // Les boutons
    if (e == ENS_E_AUCUN || e == ENS_E_IMPOSSIBLE)
    {
        // Par la box, une troisième façon : le miroir (un téléphone qui
        // double la DS).
        if (C->ens_box)
        {
            bouton(B_MENER, 4, 58, 80, 24, -1, "Mener", STYLE_PLEIN);
            bouton(B_REJOINDRE, 88, 58, 80, 24, -1, "Rejoindre", STYLE_NORMAL);
            bouton(B_MIROIR, 172, 58, 80, 24, -1, "Miroir", STYLE_NORMAL);
        }
        else
        {
            bouton(B_MENER, 4, 58, 122, 24, -1, "Mener", STYLE_PLEIN);
            bouton(B_REJOINDRE, 130, 58, 122, 24, -1, "Rejoindre", STYLE_NORMAL);
        }
        // Sans box (DS à DS) ou par la box (le Wi-Fi, un émulateur aussi) ;
        // par la box, l'adresse de cette DS et celle du chef à rejoindre.
        bascule(B_PAR_BOX, 4, 86, 122, 22, "Par la box", C->ens_box);
        const char *wifi = reseau_etat() == WIFI_CONNECTE ? ipt : "Wi-Fi à connecter (MIDI)";
        if (zone(cle(W_DECOR, 206), sig_texte(sig(C->ens_box, reseau_etat() == WIFI_CONNECTE), wifi)))
        {
            sous(130, 86, 122, 22);
            if (C->ens_box)
            {
                tx(134, 95, &POLICE_CAPITALE, C_LEGENDE, "CETTE DS");
                tx_l(134, 105, 118, &POLICE_PETITE, reseau_etat() == WIFI_CONNECTE ? C_TEXTE : C_ATTENTE, wifi);
            }
            d_clip_tout();
        }
        // Un projet reçu qui attend (l'ensemble quitté) : à la place de
        // l'adresse du chef ou de l'aide.
        if (bloc_recu())
            return;
        if (C->ens_box)
        {
            entete(207, 4, 121, 248, "ADRESSE DU CHEF", NULL, 0);
            static const int CHEF[4] = { F_CHEF0, F_CHEF1, F_CHEF2, F_CHEF3 };
            static const uint8_t LARGEURS[4] = { 62, 62, 62, 62 };
            rack_x(4, 125, 248, 30, 0, R_CENTRE | R_SANS_FILET | R_ADRESSE, C_ACCENT, CHEF, 4, LARGEURS, 4);
            return;
        }
        static const char *const AIDE[2] = {
            "Sans box : DS à DS, pas de MIDI vers le Mac.",
            "Par la box : sur le Wi-Fi, un émulateur aussi.",
        };
        for (int i = 0; i < 2; i++)
        {
            int y = 113 + i * 21;
            if (zone(cle(W_DECOR, 208 + i), sig_texte(i, AIDE[i])))
            {
                sous(4, y, 248, 20);
                tx(10, y + 14, &POLICE_PETITE, i == 0 ? C_SECOND : C_LEGENDE, AIDE[i]);
                d_clip_tout();
            }
        }
        return;
    }
    else if (e == ENS_E_RECHERCHE)
    {
        bouton(B_MENER, 4, 58, 80, 24, -1, "Mener", STYLE_NORMAL);
        bouton(B_REJOINDRE, 88, 58, 80, 24, -1, "Chercher", STYLE_NORMAL);
        bouton(B_QUITTER, 172, 58, 80, 24, -1, "Quitter", STYLE_DANGER);
    }
    else if (e == ENS_E_CHEF && box)
    {
        // Par la box, un miroir (un téléphone) peut jouer le son à sa place :
        // Son ici éteint, cette DS se tait tant qu'un miroir la suit.
        bouton(B_ENVOYER, 4, 58, 80, 24, -1, "Envoyer", STYLE_PLEIN);
        bascule(B_SON_ICI, 88, 58, 80, 24, "Son ici", !C->muet_miroir);
        bouton(B_QUITTER, 172, 58, 80, 24, -1, "Quitter", STYLE_DANGER);
    }
    else if (e == ENS_E_CHEF)
    {
        bouton(B_ENVOYER, 4, 58, 122, 24, -1, "Envoyer le projet", STYLE_PLEIN);
        bouton(B_QUITTER, 130, 58, 122, 24, -1, "Quitter", STYLE_DANGER);
    }
    else
    {
        bouton(B_QUITTER, 4, 58, 248, 24, -1, "Quitter l'ensemble", STYLE_DANGER);
    }

    // La liste
    char nb[12];
    morceau_t m[1] = { { nb, C_LEGENDE, 5 } };
    nb[0] = 0;
    const char *titre = "COMMENT";
    if (e == ENS_E_RECHERCHE)
    {
        titre = "CHEFS TROUVÉS";
        snprintf(nb, sizeof(nb), "%d", U.nb_chefs);
    }
    else if (e == ENS_E_CHEF)
    {
        titre = "MEMBRES";
        snprintf(nb, sizeof(nb), "%d", ens_nb_membres(en));
    }
    else if (e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION)
    {
        titre = "CHEF";
    }
    entete(201, 4, 92, 248, titre, m, nb[0] ? 1 : 0);

    // Trois lignes, de 96 à BARRE_Y ; chez un membre, le projet reçu prend
    // les dernières.
    int pris = e == ENS_E_MEMBRE || e == ENS_E_PERDU || e == ENS_E_CONNEXION ? bloc_recu() : 0;
    for (int i = 0; i < 3 - pris; i++)
    {
        int y = 96 + i * 22;
        int cz = cle(W_DECOR, 202 + i);
        if (e == ENS_E_RECHERCHE && i < U.nb_chefs)
        {
            const chef_trouve_t *c = &U.chefs[i];
            ajouter(W_CHEF, i, 4, y, 248, 22);
            snprintf(ligne, sizeof(ligne), "%d/%d DS", c->membres, c->max);
            snprintf(a, sizeof(a), "%s", c->ouvert ? "Rejoindre" : "Complet");
            ligne_ensemble(cle(W_CHEF, i), y, c->force > 50 ? C_OK : (c->force > 20 ? C_ATTENTE : C_ALERTE), c->nom,
                           ligne, a, c->ouvert, focus(W_CHEF, i));
            continue;
        }
        if (e == ENS_E_CHEF)
        {
            // Le i-ième membre présent
            int k = 0, aid = 1;
            for (; aid <= ENS_MEMBRES_MAX; aid++)
                if (en->membres[aid].present && k++ == i)
                    break;
            if (aid <= ENS_MEMBRES_MAX)
            {
                const ens_membre_t *mb = &en->membres[aid];
                const envoi_t *v = ensemble_envoi();
                ligne[0] = 0;
                a[0] = 0;
                // Le projet envoyé, où il en est ; sinon l'aller-retour (un
                // miroir ne reçoit pas le projet).
                switch (v->membres[aid].etat)
                {
                    case ENVOI_EN_COURS:
                        snprintf(ligne, sizeof(ligne), "projet %d/%d", envoi_morceaux(v, aid), v->nb);
                        break;
                    case ENVOI_RECU: strcpy(ligne, "projet reçu"); break;
                    case ENVOI_ILLISIBLE: strcpy(ligne, "projet illisible"); break;
                    case ENVOI_PERDU: strcpy(ligne, "projet pas reçu"); break;
                    default:
                        if (mb->aller_retour)
                        {
                            texte_ms(ens_us(mb->aller_retour), b, sizeof(b));
                            snprintf(ligne, sizeof(ligne), mb->miroir ? "miroir · %s" : "aller-retour %s", b);
                        }
                        else if (mb->miroir)
                        {
                            strcpy(ligne, "miroir");
                        }
                        break;
                }
                if (mb->etat & ENS_CALE)
                {
                    texte_ms((uint32_t)abs(mb->ecart_us), b, sizeof(b));
                    snprintf(a, sizeof(a), "écart %s", b);
                }
                else
                    strcpy(a, mb->repond ? "pas calé" : "arrive…");
                ligne_ensemble(cz, y, mb->etat & ENS_CALE ? C_OK : C_ATTENTE, mb->nom, ligne, a, false, false);
                continue;
            }
        }
        if ((e == ENS_E_MEMBRE || e == ENS_E_PERDU) && i == 0)
        {
            bool muet = e == ENS_E_PERDU || ens_chef_muet(en, horloge_tops64());
            snprintf(ligne, sizeof(ligne), ens_est_miroir(en) ? "miroir" : "%d DS en tout", en->nb_chef);
            if (en->aller_retour)
            {
                texte_ms(ens_us(en->aller_retour), b, sizeof(b));
                snprintf(ligne + strlen(ligne), sizeof(ligne) - strlen(ligne), " · aller-retour %s", b);
            }
            int32_t ec = seq_ecart_chef();
            uint32_t us = (uint32_t)(((int64_t)(ec < 0 ? -ec : ec) * 1000000 * TOPS_PAR_TRAME) / ((int64_t)HORLOGE_BUS * 65536));
            bool miroir = ens_est_miroir(en);
            if (muet)
                strcpy(a, "muet");
            else if (!en->cale)
                strcpy(a, "se cale…");
            else if (miroir && !en->mir.pret)
                strcpy(a, "reçoit l'état…");
            else if (miroir)
                strcpy(a, en->mir.tard ? "en retard" : "à l'heure");
            else
            {
                texte_ms(us, b, sizeof(b));
                snprintf(a, sizeof(a), "écart %s", b);
            }
            bool bon = en->cale && (!miroir || en->mir.pret);
            ligne_ensemble(cz, y, muet ? C_ALERTE : (bon ? C_OK : C_ATTENTE), en->chef, ligne, a, false, false);
            continue;
        }
        // Une ligne d'aide, ou rien.
        static const char *const AIDE_SEULE[3] = {
            "Mener : ton tempo, tes départs, tes accords.",
            "Rejoindre : jouer sur ceux d'une DS qui mène.",
            "Pendant l'ensemble, pas de MIDI vers le Mac.",
        };
        static const char *const AIDE_MEMBRE[3] = {
            "",
            "START demande au chef de lancer ou d'arrêter.",
            "Tes pas et tes sons restent les tiens.",
        };
        static const char *const AIDE_MIROIR[3] = {
            "",
            "L'écran suit celui du chef, ses sons aussi.",
            "SELECT tenu : quitter le miroir.",
        };
        static const char *const AIDE_CHEF[3] = {
            "Les autres DS : Réglages › Ensemble › Rejoindre.",
            "START lance et arrête pour tous.",
            "Envoyer : ton projet, à chaque membre.",
        };
        const char *t = "";
        if (e == ENS_E_AUCUN || e == ENS_E_IMPOSSIBLE)
            t = AIDE_SEULE[i];
        else if (e == ENS_E_MEMBRE || e == ENS_E_PERDU)
            t = ens_est_miroir(en) ? AIDE_MIROIR[i] : AIDE_MEMBRE[i];
        else if (e == ENS_E_CHEF && ens_nb_membres(en) == 0)
            t = AIDE_CHEF[i];
        else if (e == ENS_E_RECHERCHE && i == 0)
            t = "Recherche…";
        if (zone(cz, sig_texte(sig(e, i), t)))
        {
            sous(4, y, 248, 21);
            tx(10, y + 14, &POLICE_PETITE, i == 0 ? C_SECOND : C_LEGENDE, t);
            d_clip_tout();
        }
    }
}

// L'écran du haut : à refaire (P12)
static void haut_groupe(void) { haut_connexion(); }
