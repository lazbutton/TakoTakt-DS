// Le duel (duel.c) : ce qu'il lit de l'interface. Inclus à sa suite (duel_interface.c) : tout y est « static ».
#include "duel.h"

// Tout ce que montre un écran, en texte, une chose par ligne : celui du chef et celui du miroir doivent être le même.
#define DIT(...) do { if (n < taille - 200) n += snprintf(t + n, (size_t)(taille - n), __VA_ARGS__); } while (0)
int duel_regard(char *t, int taille)
{
    int n = 0; t[0] = 0;
    DIT("page %d, mode %d, l'autre %d\n", U.page, U.mode, U.page_autre); DIT("piste %d, pas %d, accord %d, onglet %d\n", U.piste, U.pas, U.accord, U.onglet_pas);
    DIT("progression %c, de %d accords :", 'A' + U.progression, nb_accords()); for (int i = 0; i < nb_accords(); i++) { const accord_t *a = &les_accords()[i]; DIT(" %d.%d.%d.%d", a->fond, a->qualite, a->octave, a->duree); } DIT("\n");
    DIT("groupe %d.%d, fut %d, section %d\n", U.groupe, U.groupe < NB_GROUPES ? U.sous[U.groupe] : 0, U.fut, U.section);
    DIT("ton %d, scènes %d, suite %d, suivre %d, apprendre %d, fin %d, solo %d, l %d\n", U.ton_ouvert, U.scenes_ouvertes, U.suite, U.suivre, U.apprendre, U.fin_du_set, U.solo, U.l_tenu);
    DIT("clavier %d %d, octave %d, but %d, nom %s\n", U.maj, U.chiffres, U.octave_clavier, U.page == PAGE_CLAVIER ? U.clavier_but : 0, U.nom_edite);
    DIT("scene %d, gestes", U.scene); for (int k = 0; k < NB_GESTES_TOUS; k++) DIT(" %d", U.geste[k]);
    DIT(", doigt %d, cibles %d, filtre %d %d %d, break %d\n", U.geste_doigt, U.cibles, U.xy_tenu, U.xy_x, U.xy_y, U.break_coupes);
    DIT("croix %d, sons %d %d, page %d\n", U.focus, U.sons_ouverts, U.sons_fut, U.sons_ouverts || U.sons_fut ? U.page_sons : 0);
    DIT("accent %d, carte %d sons\n", palette_choisie(), nb_sons_lab()); for (int p = 0; p < NB_PISTES; p++) { const char *s = nom_son_de(p); DIT("son %d : %s\n", p, s ? s : "(retouche)"); }

    if (!batterie_choisie() && a_sample(piste_son())) { const sample_vu_t *s = sample_vu(); DIT("sample %d %d %d %d %d %d %d %d %d :", s->etat, s->zones, s->grave, s->aigu, s->debut, s->nb, s->rang, s->ko, s->boucle); for (int i = 0; i < ONDE_L; i++) DIT("%x", s->onde[i]); DIT("\n"); }
    if (P->samples_futs[0][0] || P->samples_futs[1][0] || P->samples_futs[2][0])
    {
        const futs_vu_t *f = futs_vu(); DIT("futs %d %d %d, %d %d %d", f->etat[0], f->etat[1], f->etat[2], f->grandes[0], f->grandes[1], f->grandes[2]);
        if (batterie_choisie()) { DIT(", %d ko, %d ms, rang %d :", f->ko, f->ms, f->rang); for (int i = 0; i < ONDE_FUT; i++) DIT("%x", f->onde[i]); }
        DIT("\n");
    }
    const int lecture = batterie_choisie() ? LECTURE_TRAIT : sequence_lecture();
    DIT("nuage %d %d %d, %d %d, sequence %d %d, onglet grain %d, rendus %d\n", NV.la, NV.begaie, NV.tenu, NV.nuages, NV.tables, lecture, lecture == LECTURE_TABLE ? sequence_cycles() : 0, grain_onglet(), rendus_section());
    if (U.page == PAGE_SON && U.groupe == GROUPE_GRAIN) DIT("grain %d, second %d %s\n", GN.page, grain_rang_second(), grain_nom_second());
    if (U.section == SECTION_RENDUS) { const rendus_vus_t *r = rendus_vus(); DIT("rendus %d %d %d, fini %.23s\n", r->sorte, r->quoi, r->mesures, r->fini); }
    if (U.sons_ouverts || U.sons_fut)
        for (int i = 0; i < SONS_PAGE; i++)
        {
            const int k = biblio_place(U.page_sons, i); if (k < 0) continue;
            if (k < NB_PREREGLAGES) DIT("vue %d : %s\n", i, PREREGLAGES[k].nom);
            else DIT("vue %d : %s, %x %d\n", i, est_miroir() ? DU_CHEF.page[i] : sons_carte[k - NB_PREREGLAGES].entete.nom, biblio_marque(k, i), biblio_type(k, i));
        }
    // Ce qui se touche, dans l'ordre des numéros (les places ne sont pas les mêmes d'une interface à l'autre) ; un réglage, avec sa valeur
    // et ses bornes. Pas les pages du réseau : là, chacun montre le sien.
    if (U.page == PAGE_WIFI || (U.page == PAGE_REGLAGES && (U.section == SECTION_MIDI || U.section == SECTION_ENSEMBLE || U.section == SECTION_PROJET || U.section == SECTION_ECRAN))) return n;
    int cles[W_MAX], nb = nbW; for (int i = 0; i < nb; i++) cles[i] = cle(W[i].genre, W[i].id);
    for (int i = 1; i < nb; i++) for (int k = i; k > 0 && cles[k - 1] > cles[k]; k--) { const int c = cles[k]; cles[k] = cles[k - 1]; cles[k - 1] = c; }
    for (int i = 0; i < nb; i++)
    {
        const int genre = cles[i] / 1000, id = cles[i] % 1000;
        if (genre != W_CHAMP) { DIT("%d/%d\n", genre, id); continue; }
        // Pas le casque ni le processeur : ce sont ceux de la machine, chacune montre les siens. Et le texte d'une valeur, seulement s'il
        // dépend d'autre chose (la carte, un nuage) : les deux interfaces n'écrivent pas tout pareil (« Non », « 0 »).
        if (id == F_PROC || id == F_JACK) continue;
        char b[NOM_MAX + 40] = ""; int mn, mx, g; bornes(id, &mn, &mx, &g); const int v = champ_lire(id);
        if (id == F_SAMPLE || (mx > mn && (id == F_ZONES || id == F_BOUCLE || lot_du_champ(id) >= 0))) champ_texte(id, v, b);
        DIT("champ %d : %d dans %d-%d %s\n", id, v, mn, mx, b);
    }
    return n;
}
#undef DIT

void duel_vue_ecrire(uint8_t v[ENS_VUE]) { vue_ecrire(v); }
void duel_vue_lire(const uint8_t v[ENS_VUE]) { vue_lire(v); }
#define DANS(v, a, b) ((v) >= (a) && (v) <= (b))
bool duel_bornes(void)
{
    const sample_vu_t *s = &DU_CHEF.sample; bool ok = true; for (int i = 0; i < ONDE_L; i++) ok &= s->onde[i] <= ONDE_MAX;
    for (int t = 0; t < NB_PISTES; t++) ok &= DANS(DU_CHEF.place[t], -1, NB_PREREGLAGES + DU_CHEF.nb - 1) && memchr(DU_CHEF.piste[t], 0, NOM_MAX);
    for (int i = 0; i < SONS_PAGE; i++) ok &= memchr(DU_CHEF.page[i], 0, NOM_MAX) != NULL;
    return ok && DANS(U.page, 0, PAGE_DERNIERE) && DANS(U.page_autre, 0, PAGE_DERNIERE) && DANS(U.mode, MODE_COMPO, MODE_LIVE) && DANS(U.piste, 0, PISTE_BATTERIE) && DANS(U.pas, 0, PAS_MAX - 1) && DANS(U.accord, 0, nb_accords() - 1) && U.progression == seq_progression()
           && DANS(U.groupe, 0, GROUPE_GRAIN) && DANS(U.section, 0, NB_SECTIONS - 1 + rendus_section()) && DANS(U.fut, 0, NB_FUTS - 1) && DANS(U.onglet_pas, 0, 1) && DANS(U.octave_clavier, 0, 6) && DANS(U.scene, 0, NB_SCENES - 1)
           && DANS(U.geste_doigt, -1, NB_GESTES_TOUS - 1) && DANS(U.xy_x, -69, 69) && DANS(U.xy_y, -51, 51) && DANS(U.page_sons, 0, nb_pages_sons() - 1) && DANS(DU_CHEF.nb, 0, SONS_LAB_MAX) && DANS(s->etat, SAMPLE_AUCUN, SAMPLE_ILLISIBLE) && DANS(s->debut, 0, ONDE_L)
           && s->rang <= s->nb && DANS(U.message_sorte, MSG_OK, MSG_ALERTE) && memchr(U.message, 0, sizeof U.message) && memchr(U.nom_edite, 0, NOM_MAX);
}
#undef DANS
bool duel_present(int genre, int id) { int x, y; return ui_essai_centre(genre, id, &x, &y); }
const char *duel_message(void) { return U.message_images > 0 ? U.message : ""; }

// Les deux écrans, tels qu'ils se sont dessinés par morceaux, contre un dessin complet ; combien de pixels diffèrent.
static uint16_t duel_avant[HAUTEUR * LARGEUR], duel_apres[HAUTEUR * LARGEUR];
int duel_ecrans(void)
{
    int faux = 0;
    for (int e = 0; e < 2; e++)
    {
        duel_image(e, duel_avant); zones_oublier(e); ui_dessiner(e); duel_image(e, duel_apres);
        for (int i = 0; i < HAUTEUR * LARGEUR; i++) faux += duel_avant[i] != duel_apres[i];
    }
    return faux + duel_regles();
}
