// TakoTakt avec la pieuvre. Réglages › Lecture, Pistes. Fiche P11.

// Page Réglages

static void reglages_lecture(void)
{
    entete(40, 4, 34, 248, "HORLOGE", NULL, 0);
    static const int HORLOGE[4] = { F_TEMPO, F_SWING, F_HORLOGE, F_ENVOI };
    rack(4, 38, 248, HORLOGE, 4);
    entete(41, 4, 80, 248, "ÉCHO ET SORTIE", NULL, 0);
    static const int ECHO[4] = { F_ECHO_T, F_ECHO_R, F_ECHO_N, F_VOLUME };
    rack(4, 84, 248, ECHO, 4);
    // Le casque : stéréo ; le son à gauche et un clic à droite, pour qu'un
    // logiciel se cale sur la DS par une entrée de sa carte son ; ou séparé,
    // le synthé à gauche et la batterie à droite (un message le dit). Les
    // sons : un par piste, ou un seul instrument pour toutes, avec plus de
    // voix. Le processeur : léger (moins de voix, plus de marge), normal, ou
    // au maximum sur l'iPhone (toutes ses voix, le son le plus fin). À
    // droite, les voix qu'ils donnent.
    entete(43, 4, 126, 248, "CASQUE, SONS ET PROCESSEUR", NULL, 0);
    static const int CASQUE[3] = { F_JACK, F_SOLO, F_PROC };
    rack(4, 130, 186, CASQUE, 3);
    int voix = synthe_voix_du_mode();
    if (zone(cle(W_DECOR, 42), sig(sig(voix, P->solo), 3)))
    {
        sous(190, 130, 66, 30);
        txf(196, 142, &POLICE_PETITE, C_SECOND, "%d voix", voix);
        tx_l(196, 154, 58, &POLICE_PETITE, C_LEGENDE, P->solo ? "son d'Accords" : "un par piste");
        d_clip_tout();
    }
}

// Les cinq pistes, batterie comprise : canal, sortie, muet.
static void reglages_pistes(void)
{
    if (zone(cle(W_DECOR, 49), 1))
    {
        sous(0, 25, LARGEUR, 13);
        tx(6, 34, &POLICE_CAPITALE, C_LEGENDE, "PISTE");
        tx(76, 34, &POLICE_CAPITALE, C_LEGENDE, "CANAL");
        tx(138, 34, &POLICE_CAPITALE, C_LEGENDE, "SORTIE");
        tx(200, 34, &POLICE_CAPITALE, C_LEGENDE, "MUET");
        d_clip_tout();
    }
    static const uint8_t LARGEURS[3] = { 62, 62, 58 };
    for (int t = 0; t <= NB_PISTES; t++)
    {
        const int y = 38 + t * 25, h = 23;
        bool muet = *muet_de(t);
        support_debut(4, y, 248, h, 4, C_PANNEAU, C_RELEVE);
        if (zone(cle(W_DECOR, 50 + t), sig(t, muet)))
        {
            sous(4, y, 66, h);
            d_arrondi(10, y + 9, 6, 6, 3, muet ? C_ETEINT : COUL[t]);
            tx(20, y + 15, &POLICE_TEXTE, muet ? C_SECOND : C_TEXTE, NOMS_PISTES[t]);
            d_clip_tout();
        }
        support_fin();
        int ids[3] = { F_T_CANAL + t, F_T_SORTIE + t, F_T_MUET + t };
        rack_x(4, y, 248, h, 0, R_SANS_NOM, C_ACCENT, ids, 3, LARGEURS, 70);
    }
}

// L'écran du haut : à refaire (P11)
static void haut_lecture(void) { haut_connexion(); }
static void haut_pistes(void) { haut_connexion(); }
