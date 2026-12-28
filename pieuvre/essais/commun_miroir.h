// Un miroir, contre la maquette. Fiche P30. Inclus par commun.c, dont il prend les outils ; seul : ./commun miroir
//
// Le chef est la même console, l'instant d'avant : on l'amène dans l'état voulu, on garde la vue qu'il écrit, puis on en devient le miroir
// (le faux chef de ../../essais/faux_ds.c la renvoie). Il ne joue pas : un miroir qui joue, et toutes les autres pages, sont dans duel.c.
static uint8_t vue_du_chef[ENS_VUE]; static projet_t projet_du_chef;
static void mener_puis_suivre(void (*mener)(void))
{
    demarrer(); attendre(92); C.ens_box = 1; memcpy(C.chef_ip, (uint8_t[4]){ 192, 168, 1, 20 }, 4); reseau_wfc(); attendre(2); ensemble_mener(true); mener(); attendre(3);
    memcpy(vue_du_chef, ensemble()->vue, ENS_VUE); projet_du_chef = P; ensemble_quitter(); attendre(4); projet_vide(&P); seq_appliquer(); faux_chef_miroir(&projet_du_chef, vue_du_chef); ensemble_rejoindre_adresse(C.chef_ip, true); attendre(220);
    verifier(seq_role() == ENS_MIROIR && ensemble()->mir.pret && !memcmp(&P, &projet_du_chef, sizeof P), "le miroir n'a pas l'état de son chef");
}
static void chef_au_pas(void) { toucher(W_PISTE, 1); toucher(W_PAS, 5); toucher(W_PAS, 5); attendre(200); }
static void chef_en_live(void) { P.scenes[5].jouent |= 1 << PISTE_ARPEGE; P.pistes[PISTE_BASSE].patch = *usine("Reese"); P.pistes[PISTE_ARPEGE].patch = *usine("Chœur"); live_ouvrir(2, 0); }
// La ligne d'état : MIRROR, à sa place (le Wi-Fi et la session, à droite, sont ceux d'ici)
static void etat_miroir(const char *etat) { char t[64]; snprintf(t, sizeof t, "%s-etat", etat); compare(t, etat, HAUT, 120, 0, 56, 17, MOYEN_INTERFACE); verifier(marge(HAUT, 0, 191), t); cadres(t); ecrans("miroir", etat); }
static void essai_miroir(void)
{
    mener_puis_suivre(chef_au_pas); verifier(ui_essai_page() == PAGE_PAS, "la page du chef"); etat_miroir("miroir-pas");
    // (en haut, la maquette range mal la gamme de la basse, comme pour `pas-basse` : seule la bande se compare)
    compare("miroir-pas-bande", "miroir-pas", HAUT, 0, 145, 256, 30, MOYEN_INTERFACE); compare("miroir-pas-bas", "miroir-pas", BAS, 0, 0, 256, 192, MOYEN_INTERFACE);
    // ses touches ne font rien, et il le dit
    static uint8_t avant[192][256]; memcpy(avant, ecran_image[BAS], sizeof avant); touche(KEY_X); touche(KEY_DOWN); toucher(W_PAS, 2); toucher(W_ONGLET, 2); attendre(2); verifier(!memcmp(avant, ecran_image[BAS], sizeof avant) && !memcmp(&P, &projet_du_chef, sizeof P), "une touche du miroir a changé quelque chose");
    ecrans("miroir", "aide"); ensemble_quitter();
    mener_puis_suivre(chef_en_live); etat_miroir("miroir-jouer"); compare("miroir-jouer-tete", "miroir-jouer", BAS, 0, 0, 256, 42, MOYEN_INTERFACE); compare("miroir-jouer-pads-1", "miroir-jouer", BAS, 0, 42, 256, 25, MOYEN_INTERFACE); compare("miroir-jouer-pads-2", "miroir-jouer", BAS, 0, 88, 256, 25, MOYEN_INTERFACE);       // (leurs noms : dessous, la maquette joue)
    compare("miroir-jouer-onglets", "miroir-jouer", BAS, 0, 162, 216, 30, MOYEN_INTERFACE); ensemble_quitter();
}
