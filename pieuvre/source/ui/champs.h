// TakoTakt avec la pieuvre. Les champs : ce qu'une case de réglage lit, écrit, ses bornes, son nom, sa valeur en clair.

// Champs : lire, écrire, bornes, nom, texte

// Réglages › Pistes : cinq pistes, batterie comprise (F_T_… + 4).
static int piste_du_champ(int id)
{
    if (id >= F_T_CANAL && id < F_T_MUET + NB_PISTES + 1)
        return (id - F_T_CANAL) % (NB_PISTES + 1);
    return U.piste;
}

// Le fût d'un champ de la table de mixage (F_F_… + fût), ou le fût choisi.
static int fut_du_champ(int id)
{
    if (id >= F_F_VOLUME && id < F_F_VOLUME + NB_FUTS)
        return id - F_F_VOLUME;
    if (id >= F_F_ECHO && id < F_F_ECHO + NB_FUTS)
        return id - F_F_ECHO;
    return U.fut;
}

// Les champs d'une piste nommée (F_T_…) se comportent comme ceux de la
// piste choisie ; ceux d'un fût nommé (F_F_…), comme ceux du fût choisi.

static int champ_genre(int id)
{
    if (id >= F_SON && id < F_SON + NB_SONS_FUT)
        return F_SON;
    if (id >= F_T_CANAL && id < F_T_CANAL + NB_PISTES + 1)
        return F_CANAL;
    if (id >= F_T_SORTIE && id < F_T_SORTIE + NB_PISTES + 1)
        return F_SORTIE;
    if (id >= F_T_MUET && id < F_T_MUET + NB_PISTES + 1)
        return F_MUET;
    if (id >= F_F_VOLUME && id < F_F_VOLUME + NB_FUTS)
        return F_F_VOLUME;
    if (id >= F_F_ECHO && id < F_F_ECHO + NB_FUTS)
        return F_F_ECHO;
    if (id >= F_MIX_VOLUME && id < F_MIX_VOLUME + NB_PISTES + 1)
        return F_MIX_VOLUME;
    if (id >= F_MIX_ECHO && id < F_MIX_ECHO + NB_PISTES + 1)
        return F_MIX_ECHO;
    return id;
}

static void bornes(int id, int *mn, int *mx, int *grand)
{
    *mn = 0;
    *grand = 1;
    if (lot_du_champ(id) >= 0)
    {
        *mx = 0;
        lot_bornes(id, mn, mx, grand);
        return;
    }
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            if (U.piste == PISTE_MELODIE)
            {
                *mx = 127;
                *grand = 12;
            }
            else
            {
                *mx = U.piste == PISTE_BASSE ? NB_CHOIX_BASSE - 1 : 0;
            }
            break;
        case F_PAS_VEL: *mn = 1; *mx = 127; *grand = 10; break;
        case F_SON:
        case F_F_VOLUME:
        case F_F_ECHO:
        case F_MIX_VOLUME:
        case F_MIX_ECHO: *mx = 127; *grand = 10; break;
        case F_PAS_DUREE:
            // Un pas de batterie : ses frappes
            *mn = 1;
            *mx = batterie_choisie() ? FRAPPES_MAX : 16;
            *grand = batterie_choisie() ? 1 : 4;
            break;
        case F_PAS_PROB: *mx = 100; *grand = 10; break;
        case F_LONGUEUR: *mn = 1; *mx = PAS_MAX; *grand = NB_PAS; break;
        case F_OCTAVE: *mn = -3; *mx = 3; break;
        case F_MODE: *mx = U.piste == PISTE_ARPEGE ? NB_MODES_ARP - 1 : 3; break;
        case F_ETENDUE: *mn = 1; *mx = 3; break;
        case F_CANAL: *mx = 15; *grand = 4; break;
        case F_SORTIE: *mn = 1; *mx = 3; break;
        case F_MUET: *mx = 1; break;
        case F_FOND: *mx = 11; *grand = 7; break;
        case F_QUALITE: *mx = NB_QUALITES - 1; *grand = 4; break;
        case F_RENV: *mx = 3; break;
        case F_VOICING: *mx = NB_VOICINGS - 1; break;
        case F_ACC_OCTAVE: *mx = 6; break;
        case F_ACC_DUREE: *mn = 1; *mx = 16; *grand = 4; break;
        case F_TONIQUE: *mx = 11; *grand = 7; break;
        case F_PROGRESSION: *mx = NB_PROGRESSIONS - 1; break;
        case F_GAMME: *mx = NB_MODES - 1; break;
        case F_CLAVIER: *mx = 6; break;
        case F_TEMPO: *mn = 40; *mx = 240; *grand = 10; break;
        case F_SWING: *mn = SWING_DROIT; *mx = SWING_MAX; *grand = 5; break;
        case F_HORLOGE:
        case F_SOLO:
        case F_ENVOI: *mx = 1; break;
        case F_JACK: *mx = NB_CASQUES - 1; break;
        case F_PROC: *mn = PROC_LEGER; *mx = PROC_HAUT; break;
        case F_ECHO_T: *mn = 1; *mx = 16; *grand = 4; break;
        case F_ECHO_R:
        case F_ECHO_N:
        case F_VOLUME: *mx = 127; *grand = 10; break;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3:
        case F_CHEF0:
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: *mx = 255; *grand = 10; break;
        case F_PORT: *mn = 1024; *mx = 65534; *grand = 100; break;
        case F_SAMPLE: *mx = sample_vu()->nb ? sample_vu()->nb - 1 : 0; break;
        case F_ZONES: *mn = *mx = sample_vu()->zones; break;
        case F_DEPART: *mx = sample_vu()->boucle ? 1 : 0; break;
        default:
            if (id >= F_PARAM)
            {
                *mx = PARAMS[id - F_PARAM].max;
                *grand = *mx > 20 ? 10 : (*mx > 10 ? 3 : 1);
            }
            else
            {
                *mx = 0;
            }
            break;
    }
}

static int champ_lire(int id)
{
    if (lot_du_champ(id) >= 0)
        return lot_lire(id);
    // La piste du champ, ou la batterie (pi nul) : sa longueur, son canal…
    int t = piste_du_champ(id);
    const piste_t *pi = t < NB_PISTES ? &P->pistes[t] : NULL;
    const batterie_t *b = &P->batterie;
    const pas_t *s = pas_choisi();
    const accord_t *a = accord_choisi();
    switch (champ_genre(id))
    {
        case F_PAS_VAL: return s->val;
        case F_PAS_VEL: return s->vel;
        case F_PAS_DUREE: return s->duree;
        case F_PAS_PROB: return s->prob;
        case F_LONGUEUR: return pi ? pi->longueur : b->longueur;
        case F_OCTAVE: return pi ? pi->octave : 0;
        case F_MODE: return pi ? pi->mode : 0;
        case F_ETENDUE: return pi ? pi->etendue : 1;
        case F_CANAL: return pi ? pi->canal : b->canal;
        case F_SORTIE: return pi ? pi->sortie : b->sortie;
        case F_MUET: return pi ? pi->muet : b->muet;
        case F_SON: return b->son[U.fut][id - F_SON];
        case F_F_VOLUME: return b->son[fut_du_champ(id)][SON_VOLUME];
        case F_F_ECHO: return b->echo[fut_du_champ(id)];
        case F_MIX_VOLUME:
            return id - F_MIX_VOLUME < NB_PISTES ? P->pistes[id - F_MIX_VOLUME].patch.p[P_VOLUME] : b->volume;
        case F_MIX_ECHO:
            return id - F_MIX_ECHO < NB_PISTES ? P->pistes[id - F_MIX_ECHO].patch.p[P_ECHO] : b->envoi;
        case F_FOND: return a->fond;
        case F_QUALITE: return a->qualite;
        case F_RENV: return a->renv;
        case F_VOICING: return a->voicing;
        case F_ACC_OCTAVE: return a->octave;
        case F_ACC_DUREE: return a->duree;
        case F_TONIQUE: return P->tonique;
        case F_PROGRESSION: return projet_progression(P, U.scene);
        case F_GAMME: return P->mode;
        case F_CLAVIER: return U.octave_clavier;
        case F_TEMPO: return P->tempo;
        case F_SWING: return P->swing;
        case F_HORLOGE: return P->horloge;
        case F_ENVOI: return P->envoi_horloge;
        case F_ECHO_T: return P->echo_temps;
        case F_ECHO_R: return P->echo_retour;
        case F_ECHO_N: return P->echo_niveau;
        case F_VOLUME: return P->volume;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: return C->ip[id - F_IP0];
        case F_CHEF0:
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: return C->chef_ip[id - F_CHEF0];
        case F_PORT: return C->port;
        case F_JACK: return C->sortie_jack;
        case F_SOLO: return P->solo;
        case F_PROC: return config_processeur(C);
        case F_SAMPLE: return sample_vu()->rang - 1;
        case F_ZONES: return sample_vu()->zones;
        case F_DEPART: return patch_son()->p[P_MIX] == DEPART_BOUCLE;
        case F_BOUCLE: return sample_vu()->boucle;
        default:
            return id >= F_PARAM ? patch_son()->p[id - F_PARAM] : 0;
    }
}

static void champ_ecrire(int id, int v)
{
    if ((id == F_TEMPO && du_chef("Tempo")) || (id >= F_FOND && id <= F_GAMME && du_chef("Accords")))
        return;
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    v = borner(v, mn, mx);
    if (lot_du_champ(id) >= 0)
    {
        lot_ecrire(id, v);
        return;
    }
    int t = piste_du_champ(id);
    piste_t *pi = t < NB_PISTES ? &P->pistes[t] : NULL;
    batterie_t *b = &P->batterie;
    pas_t *s = pas_choisi();
    accord_t *a = accord_choisi();
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            s->val = (uint8_t)v;
            if (s->on)
                entendre_pas_ecrit();
            break;
        case F_PAS_VEL: s->vel = (uint8_t)v; break;
        case F_PAS_DUREE: s->duree = (uint8_t)v; break;
        case F_PAS_PROB: s->prob = (uint8_t)v; break;
        case F_LONGUEUR: *(pi ? &pi->longueur : &b->longueur) = (uint8_t)v; break;
        case F_OCTAVE: if (pi) pi->octave = (int8_t)v; break;
        case F_MODE: if (pi) pi->mode = (uint8_t)v; break;
        case F_ETENDUE: if (pi) pi->etendue = (uint8_t)v; break;
        case F_CANAL: *(pi ? &pi->canal : &b->canal) = (uint8_t)v; break;
        case F_SORTIE: *(pi ? &pi->sortie : &b->sortie) = (uint8_t)v; break;
        case F_MUET: *(pi ? &pi->muet : &b->muet) = (uint8_t)v; break;
        case F_SON:
            // Le son est recalculé (quelques ms), puis on l'entend.
            b->son[U.fut][id - F_SON] = (uint8_t)v;
            synthe_batterie(U.fut, b->modele[U.fut], b->son[U.fut]);
            seq_frapper(U.fut, 100);
            break;
        case F_F_VOLUME:
        {
            // Le volume seul ne recalcule pas le son.
            int f = fut_du_champ(id);
            b->son[f][SON_VOLUME] = (uint8_t)v;
            synthe_batterie(f, b->modele[f], b->son[f]);
            seq_frapper(f, 100);
            break;
        }
        case F_F_ECHO:
        {
            int f = fut_du_champ(id);
            b->echo[f] = (uint8_t)v;
            synthe_batterie_echo(f, v);
            seq_frapper(f, 100);
            break;
        }
        case F_MIX_VOLUME:
        case F_MIX_ECHO:
        {
            // Live › Mixage : le volume ou l'écho d'une piste (son patch,
            // glissé par le synthé), ou de toute la batterie.
            bool vol = champ_genre(id) == F_MIX_VOLUME;
            int k = id - (vol ? F_MIX_VOLUME : F_MIX_ECHO);
            if (k < NB_PISTES)
            {
                P->pistes[k].patch.p[vol ? P_VOLUME : P_ECHO] = (uint8_t)v;
                synthe_param(k, vol ? P_VOLUME : P_ECHO, v);
            }
            else
            {
                *(vol ? &b->volume : &b->envoi) = (uint8_t)v;
                synthe_batterie_kit(b->volume, b->envoi);
            }
            message(MSG_OK, "%s : %s %d", NOMS_PISTES[k], vol ? "volume" : "écho", v);
            break;
        }
        case F_FOND:
            a->fond = (uint8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_QUALITE:
            a->qualite = (uint8_t)v;
            if (a->renv >= QUALITES[v].n)
                a->renv = (uint8_t)(QUALITES[v].n - 1);
            seq_ecouter_accord(a);
            break;
        case F_RENV:
            a->renv = (uint8_t)borner(v, 0, QUALITES[a->qualite].n - 1);
            seq_ecouter_accord(a);
            break;
        case F_VOICING:
            a->voicing = (uint8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_ACC_OCTAVE:
            a->octave = (int8_t)v;
            seq_ecouter_accord(a);
            break;
        case F_ACC_DUREE: a->duree = (uint8_t)v; break;
        case F_TONIQUE: P->tonique = (uint8_t)v; break;
        case F_PROGRESSION: donner_lettre(v); break;
        case F_GAMME: P->mode = (uint8_t)v; break;
        case F_CLAVIER: U.octave_clavier = v; break;
        case F_TEMPO:
            P->tempo = (uint16_t)v;
            seq_appliquer();
            break;
        case F_SWING: P->swing = (uint8_t)v; break;
        case F_HORLOGE:
            if (v != P->horloge)
            {
                seq_arret();
                P->horloge = (uint8_t)v;
                seq_appliquer();
            }
            break;
        case F_ENVOI: P->envoi_horloge = (uint8_t)v; break;
        case F_ECHO_T: P->echo_temps = (uint8_t)v; seq_appliquer(); break;
        case F_ECHO_R: P->echo_retour = (uint8_t)v; seq_appliquer(); break;
        case F_ECHO_N: P->echo_niveau = (uint8_t)v; seq_appliquer(); break;
        case F_VOLUME: P->volume = (uint8_t)v; seq_appliquer(); break;
        case F_IP0:
        case F_IP1:
        case F_IP2:
        case F_IP3: C->ip[id - F_IP0] = (uint8_t)v; break;
        case F_CHEF0:
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: C->chef_ip[id - F_CHEF0] = (uint8_t)v; break;
        case F_PORT: C->port = (uint16_t)v; break;
        case F_JACK:
            C->sortie_jack = (uint8_t)v;
            synthe_casque((casque_t)v);
            sauver_config();
            ui_message("%s", v == CASQUE_SEPARE ? "Casque : le synthé à gauche, la batterie à droite"
                             : v == CASQUE_CLIC ? "Casque : le son à gauche, le clic à droite" : "Casque : stéréo");
            break;
        case F_PROC:
            C->processeur = (uint8_t)v;
            synthe_processeur(v);
            sauver_config();
            ui_message("Processeur %s : %d voix", v == PROC_LEGER ? "léger" : v == PROC_MAX ? "au maximum" : "normal",
                       synthe_voix_du_mode());
            break;
        case F_SOLO:
            P->solo = (uint8_t)v;
            seq_appliquer();
            break;
        case F_DEPART:
            // La place du mélange des oscillateurs, sans objet ici (synthe_sample)
            patch_son()->p[P_MIX] = v ? DEPART_BOUCLE : 0;
            synthe_param(piste_son(), P_MIX, patch_son()->p[P_MIX]);
            break;
        default:
            if (id >= F_PARAM)
            {
                patch_son()->p[id - F_PARAM] = (uint8_t)v;
                synthe_param(piste_son(), id - F_PARAM, v);
            }
            break;
    }
}

static const char *champ_nom(int id)
{
    if (lot_du_champ(id) >= 0)
        return lot_nom(id);
    switch (champ_genre(id))
    {
        case F_PAS_VAL: return "Note";
        case F_PAS_VEL: return "Vélocité";
        case F_PAS_DUREE: return batterie_choisie() ? "Frappes" : "Durée";
        case F_PAS_PROB: return "Chance";
        case F_SON: return NOMS_SONS_FUT[id - F_SON];
        case F_F_VOLUME:
        case F_MIX_VOLUME: return "Volume";
        case F_F_ECHO:
        case F_MIX_ECHO: return "Écho";
        case F_LONGUEUR: return "Longueur";
        case F_OCTAVE: return "Octave";
        case F_MODE: return U.piste == PISTE_ARPEGE ? "Sens" : "Égrenage";
        case F_ETENDUE: return "Étendue";
        case F_CANAL: return "Canal";
        case F_SORTIE: return "Sortie";
        case F_MUET: return "Muet";
        case F_FOND: return "Fondam.";
        case F_QUALITE: return "Qualité";
        case F_RENV: return "Renvers.";
        case F_VOICING: return "Voicing";
        case F_ACC_OCTAVE: return "Octave";
        case F_ACC_DUREE: return "Durée";
        case F_TONIQUE: return "Tonalité";
        case F_PROGRESSION: return "Accords";
        case F_GAMME: return "Gamme";
        case F_CLAVIER: return "Clavier";
        case F_TEMPO: return "Tempo";
        case F_SWING: return "Swing";
        case F_HORLOGE: return "Horloge";
        case F_ENVOI: return "Envoi";
        case F_ECHO_T: return "Écho";
        case F_ECHO_R: return "Retour";
        case F_ECHO_N: return "Niveau";
        case F_VOLUME: return "Volume";
        case F_IP0: return "Adresse";
        case F_IP1:
        case F_IP2:
        case F_IP3: return "";
        case F_CHEF0: return "Chef";
        case F_CHEF1:
        case F_CHEF2:
        case F_CHEF3: return "";
        case F_PORT: return "Port";
        case F_JACK: return "Casque";
        case F_SOLO: return "Sons";
        case F_PROC: return "Processeur";
        case F_SAMPLE: return "Sample";
        case F_ZONES: return "Zones";
        case F_DEPART: return "Départ";
        case F_BOUCLE: return "Boucle";
        default:
            return id >= F_PARAM ? nom_reglage(id - F_PARAM) : "";
    }
}

static void champ_texte(int id, int v, char *b)
{
    static const char *const SORTIES[4] = { "Aucune", "Synthé", "MIDI", "Les 2" };
    static const char *const BASSES[NB_CHOIX_BASSE] = { "Fond.", "Tierce", "Quinte", "7e", "Octave", "5te bas" };
    if (lot_du_champ(id) >= 0)
    {
        lot_texte(id, v, b);
        return;
    }
    switch (champ_genre(id))
    {
        case F_PAS_VAL:
            if (U.piste == PISTE_MELODIE)
                texte_note(v, b);
            else if (U.piste == PISTE_BASSE)
                strcpy(b, BASSES[borner(v, 0, NB_CHOIX_BASSE - 1)]);
            else
                strcpy(b, "Accord");
            break;
        case F_PAS_DUREE:
            if (batterie_choisie())
            {
                sprintf(b, "×%d", v);
                break;
            }
            // fallthrough
        case F_LONGUEUR:
            sprintf(b, "%d pas", v);
            break;
        case F_ECHO_T: sprintf(b, "%d/16", v); break;
        case F_TEMPO: sprintf(b, "%d BPM", v); break;
        case F_PAS_PROB: sprintf(b, "%d %%", v); break;
        case F_SON: batterie_texte(U.fut, P->batterie.modele[U.fut], id - F_SON, v, b); break;
        case F_OCTAVE:
            if (v)
                sprintf(b, "%+d", v);
            else
                strcpy(b, "0");
            break;
        case F_MODE:
            if (U.piste == PISTE_ARPEGE)
                strcpy(b, NOMS_MODES_ARP[borner(v, 0, NB_MODES_ARP - 1)]);
            else if (v == 0)
                strcpy(b, "Non");
            else
                sprintf(b, "%d", v);
            break;
        case F_ETENDUE: sprintf(b, "%d oct.", v); break;
        case F_CANAL: sprintf(b, "%d", v + 1); break;
        case F_SORTIE: strcpy(b, SORTIES[v & 3]); break;
        case F_MUET:
        case F_ENVOI: strcpy(b, v ? "Oui" : "Non"); break;
        case F_JACK: strcpy(b, v == CASQUE_SEPARE ? "Séparé" : v == CASQUE_CLIC ? "Son + clic" : "Stéréo"); break;
        case F_FOND:
        case F_TONIQUE: strcpy(b, NOMS_NOTES[borner(v, 0, 11)]); break;
        case F_QUALITE:
            strcpy(b, QUALITES[borner(v, 0, NB_QUALITES - 1)].nom[0] ? QUALITES[v].nom : "maj");
            break;
        case F_RENV: sprintf(b, "%d", v); break;        // « 0 », comme la maquette
        case F_PROGRESSION: sprintf(b, "%c", 'A' + v); break;
        case F_VOICING: strcpy(b, NOMS_VOICINGS[borner(v, 0, NB_VOICINGS - 1)]); break;
        case F_ACC_OCTAVE: sprintf(b, "%d", v); break;
        case F_ACC_DUREE: sprintf(b, "%d temps", v); break;
        case F_GAMME: strcpy(b, NOMS_MODES[borner(v, 0, NB_MODES - 1)]); break;
        case F_CLAVIER: texte_note(12 * (v + 2), b); break;
        case F_SWING:
            if (v <= SWING_DROIT)
                strcpy(b, "Non");
            else
                sprintf(b, "%d %%", v);
            break;
        case F_SOLO: strcpy(b, v ? "Un seul" : "Par piste"); break;
        case F_PROC: strcpy(b, v == PROC_LEGER ? "Léger" : v == PROC_MAX ? "Max" : "Normal"); break;
        case F_HORLOGE: strcpy(b, v ? "Externe" : "Interne"); break;
        case F_SAMPLE:
        {
            const char *nom = nom_son_de(piste_son());
            snprintf(b, NOM_MAX, "%s", nom ? nom : "");
            break;
        }
        case F_DEPART: strcpy(b, v ? "Boucle" : "Tête"); break;
        case F_BOUCLE:
            if (!v)
                strcpy(b, "Non");
            else if (v < 1000)
                sprintf(b, "%d ms", v);
            else
                sprintf(b, "%d,%d s", v / 1000, v / 100 % 10);
            break;
        default:
            if (id >= F_PARAM)
                synthe_texte_valeur(id - F_PARAM, v, b);
            else
                sprintf(b, "%d", v);
            break;
    }
}

// L'origine d'un potentiomètre : le zéro d'un réglage bipolaire.
static int champ_origine(int id, int mn)
{
    if (lot_du_champ(id) >= 0)
        return lot_origine(id, mn);
    if (id >= F_PARAM)
    {
        int c = synthe_param_centre(id - F_PARAM);
        return c >= 0 ? c : mn;
    }
    if (id == F_OCTAVE)
        return 0;
    return mn;
}

// Ce que l'écran en écrit : le nom et la valeur, par la table des textes (textes.h), qui dit autrement un même mot d'un réglage à
// l'autre.
static const char *champ_dit(int id)
{
    const char *pour = NULL;
    if (id == F_PARAM + P_FILTRE)
        pour = "type";
    else if (id == F_PARAM + P_LFO_TEMPO || id == F_PARAM + P_LFO2_TEMPO)
        pour = "LFO";
    else if (id == F_PARAM + P_PHASE)
        pour = "voix";
    else if (champ_genre(id) == F_SON)
        pour = "fût";
    return dire_pour(champ_nom(id), pour);
}

static void champ_valeur(int id, int v, char *t, int taille)
{
    char b[NOM_MAX + 8];
    champ_texte(id, v, b);
    if (id == F_SAMPLE)
        snprintf(t, (size_t)taille, "%s", b);        // le nom d'un fichier : à lui
    else if (id == F_ETENDUE)
        snprintf(t, (size_t)taille, "%d", v);        // « 2 oct. » : son nom le dit déjà
    else if (id == F_BOUCLE && !v)
        snprintf(t, (size_t)taille, "-");             // sans boucle
    else if (id == F_BOUCLE && v >= 1000)
        snprintf(t, (size_t)taille, "%d.%d", v / 1000, v / 100 % 10);    // « 4,0 s » : en dessous d'une seconde, des millisecondes
    else if (id == F_PARAM + P_UNISSON)
        snprintf(t, (size_t)taille, "%d", v + 1);    // « Non », « 2 voix » : combien de voix, une comprise
    else if (id == F_QUALITE && !strcmp(b, "maj7#11"))
        snprintf(t, (size_t)taille, "MA#11");        // en entier, la case le couperait
    else if (id == F_QUALITE && !strncmp(b, "mMaj", 4))
        snprintf(t, (size_t)taille, "-MA%.8s", b + 4);
    else if (id == F_QUALITE && b[0] == 'm' && strncmp(b, "maj", 3))
        snprintf(t, (size_t)taille, "MIN%.12s", b + 1);
    else
        dire_valeur(t, taille, b, id == F_PARAM + P_FILTRE ? "filtre" : id == F_PAS_VAL ? "basse" : NULL);
}
