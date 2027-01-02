#include "pages.h"
#include <stdio.h>
#include <string.h>

#define TENU_REGLER 2000        // ms : une molette tenue sans tourner, sur les pages de la carte : elle apprend ses molettes
#define TENU_MENU 800           // 1 et 4 ensemble
#define MENU_OUBLI 20000
#define CHOIX_MS 2600           // une adresse montrée, un « dehors ? » posé
#define CALME_MS 60000          // sans un geste : la lumière de repos
#define ABANDON_MS 30000
#define FRAPPE_MS 25000         // un appareil frappe à l'écran pendant ce temps ; ensuite il attend sur la page du pont
#define REGLE_MS 1500           // la molette qu'on vient de tourner reste en blanc
static const int COLONNES[4] = { 16, 48, 80, 112 };     // le milieu de chaque molette, à l'écran
static const int RONDS[NB_MOLETTES][2] = { { 4, 38 }, { 36, 38 }, { 68, 38 }, { 100, 38 }, { 4, 6 } };

void reglages_defaut(reglages_t *r)
{
    memset(r, 0, sizeof(*r));
    r->version = REGLAGES_VERSION;
    r->lumiere = 80;
    r->repos = 20;
    r->sommeil = 20;
    appris_defaut(&r->appris);
}

bool reglages_justes(const reglages_t *r)
{
    return r->version == REGLAGES_VERSION && r->appris_fait <= 1 && r->retourne <= 1 && r->lumiere <= 100 && r->repos <= 100
           && r->sommeil >= 1 && r->sommeil <= 60 && r->reseau <= 1 && r->chemin <= 1 && appris_juste(&r->appris);
}

static void film(pages_t *p, int lequel, uint32_t ms)
{
    if (p->film_la == lequel)
        return;
    p->film_la = lequel;
    film_lancer(&p->film, lequel, ms, p->toile);
    p->refaire = true;
}

static void moment(pages_t *p, int lequel, uint32_t ms)
{
    p->moment = (uint8_t)lequel;
    p->moment_ms = ms;
    p->film_la = -1;                // le film reprend du début
    p->refaire = true;
}

void pages_init(pages_t *p, const reglages_t *r, mains_t *mains, pont_t *pont, uint32_t ms)
{
    memset(p, 0, sizeof(*p));
    p->r = *r;
    p->mains = mains;
    p->pont = pont;
    p->geste_ms = p->app_ms = p->image_ms = ms;
    p->choisi = -1;
    p->contraste = 1;
    son_init(&p->son);
    p->dessin.actif = -1;
    moment(p, MOMENT_ALLUMAGE, ms);
}

static void garder(pages_t *p) { p->a_garder = true; }
static int borner(int v, int a, int b) { return v < a ? a : v > b ? b : v; }

// L'app est partie : la carte reprend, à son accueil.
static void app_partie(pages_t *p)
{
    if (p->app)
        p->page = PAGE_FICELLE;
    p->app = p->hote_la = p->menu = false;
    p->refaire = true;
}

// --- La DS ------------------------------------------------------------------------------------------------------------------

// Ses pages à l'écran, et les molettes à elle.
static bool chez_la_ds(const pages_t *p) { return p->ds && !p->app && !p->menu && p->r.appris_fait; }

void pages_ds(pages_t *p, bool la, uint32_t ms)
{
    if (la == p->ds)
        return;
    p->ds = la;
    p->refaire = true;
    p->dessin.actif = -1;
    if (la)
    {
        p->geste_ms = ms;               // elle se réveille pour le dire
        p->menu = false;
    }
    else if (!p->app)
    {
        p->page = p->menu ? p->page : PAGE_FICELLE;
        p->menu = false;
    }
}

// Ce qu'on sait de ses réglages, pour sa page : ce qu'elle montre, et ce que mènent les molettes.
static void relever_ds(pages_t *p)
{
    page_ds_t *d = &p->dessin;
    memcpy(d->v, p->son.v, sizeof(d->v));
    d->su = p->son.su;
    d->connus = p->son.connus;
    d->vers = p->son.vers;
    d->bras = p->son.bras;
    if (d->bras != BRAS_INCONNU && !page_ds_sert(d, d->page))      // revenue, elle n'a encore rien dit : on reste où l'on était
        d->page = DS_IRIS;
}

static void sur_ds(pages_t *p, const geste_t *g, uint32_t ms)
{
    page_ds_t *d = &p->dessin;
    const int m = g->molette;
    relever_ds(p);
    if (m == TAKO)
    {
        for (int c = g->quoi == GESTE_TOURNE ? g->crans : 0; c; c += c > 0 ? -1 : 1)
            do
                d->page = (uint8_t)((d->page + (c > 0 ? 1 : NB_PAGES_DS - 1)) % NB_PAGES_DS);
            while (!page_ds_sert(d, d->page));
        d->actif = g->quoi == GESTE_TOURNE ? -1 : d->actif;
        return;
    }
    const int k = regle_ds(d, m);
    if (g->quoi == GESTE_TOURNE && k == REGLE_VERS)
        p->son.vers = (uint8_t)borner(p->son.vers + g->crans, 0, 3);
    else if (g->quoi == GESTE_TOURNE && k >= 0)
        son_tourner(&p->son, k, g->crans, p->bas[m] != 0, ms);
    else if (g->quoi == GESTE_LACHE && (k == S_LFO_VITESSE || k == S_LFO_TEMPO) && p->bas[m] == 1 && !p->tournee[m])
        son_caler(&p->son, ms);                 // un clic sur RATE : au tempo, ou libre
    else
        return;
    d->actif = (int8_t)m;
    p->dessin_ms = ms;
}

// --- Vers le Mac ------------------------------------------------------------------------------------------------------------

static void midi(pages_t *p, int a, int b, int c)
{
    const uint8_t apres = (uint8_t)((p->midi_e + 1) % PAGES_MIDI);
    if (a == 0xB0 && p->midi_e != p->midi_l)            // le même réglage encore en attente : un seul message, la somme
    {
        uint8_t *m = p->midi[(p->midi_e + PAGES_MIDI - 1) % PAGES_MIDI];
        const int s = m[2] + c - 64;
        if (m[0] == a && m[1] == b && s >= 1 && s <= 127)
        {
            m[2] = (uint8_t)s;
            return;
        }
    }
    if (apres == p->midi_l)
        return;
    p->midi[p->midi_e][0] = (uint8_t)a;
    p->midi[p->midi_e][1] = (uint8_t)b;
    p->midi[p->midi_e][2] = (uint8_t)c;
    p->midi_e = apres;
}

bool pages_midi(pages_t *p, uint8_t m[3])
{
    while (p->midi_l != p->midi_e)
    {
        memcpy(m, p->midi[p->midi_l], 3);
        p->midi_l = (uint8_t)((p->midi_l + 1) % PAGES_MIDI);
        if (m[0] != 0xB0 || m[2] != 64)                 // un cran à droite, un à gauche : rien
            return true;
    }
    return false;
}

static void au_mac(pages_t *p, const geste_t *g)
{
    if (g->quoi == GESTE_TOURNE)
        midi(p, 0xB0, 16 + g->molette, 64 + g->crans);
    else
        midi(p, 0x90, g->molette, g->quoi == GESTE_APPUIE ? 127 : 0);
}

// --- Elle apprend ses molettes ----------------------------------------------------------------------------------------------

static void regler(pages_t *p, uint32_t ms)
{
    // Pendant ce temps les gestes disent le groupe de broches, pas la molette.
    p->essai = p->r.appris;
    appris_t nu;
    appris_defaut(&nu);
    memcpy(nu.demi, p->mains->appris.demi, sizeof(nu.demi));
    p->mains->appris = nu;
    memset(p->cumul, 0, sizeof(p->cumul));
    memset(p->bas, 2, sizeof(p->bas));      // celle qu'on tient encore se lèvera : ce n'est pas un clic
    p->etape = 0;
    p->app = false;
    moment(p, MOMENT_ENDROIT, ms);
}

static void regle(pages_t *p, bool fait, uint32_t ms)
{
    if (fait)
    {
        memcpy(p->essai.demi, p->mains->appris.demi, sizeof(p->essai.demi));
        p->r.appris = p->essai;
        p->r.appris_fait = 1;
        garder(p);
    }
    p->mains->appris = p->r.appris;
    memset(p->bas, 0, sizeof(p->bas));
    p->page = PAGE_FICELLE;
    moment(p, fait ? MOMENT_BRAVO : MOMENT_RIEN, ms);
}

static bool deja_apprise(const pages_t *p, int groupe)
{
    for (int k = 0; k < p->etape; k++)
        if (p->essai.place[groupe] == k && p->tournee[groupe])
            return true;
    return false;
}

static void apprendre(pages_t *p, const geste_t *g, uint32_t ms)
{
    const int k = g->molette;               // ici : le groupe de broches
    if (p->moment == MOMENT_ENDROIT)
    {
        if (g->quoi == GESTE_TOURNE)
        {
            p->cumul[k] = (int8_t)(p->cumul[k] + g->crans);
            if (p->cumul[k] >= 3 || p->cumul[k] <= -3)
            {
                p->cumul[k] = 0;
                p->r.retourne ^= 1;
                garder(p);
                p->refaire = true;
            }
        }
        else if (g->quoi == GESTE_LACHE && ms - p->moment_ms > 400 && p->bas[k] != 2)
        {
            memset(p->cumul, 0, sizeof(p->cumul));
            memset(p->tournee, 0, sizeof(p->tournee));
            moment(p, MOMENT_TOURNE, ms);
        }
    }
    else if (p->moment == MOMENT_TOURNE && g->quoi == GESTE_TOURNE && !deja_apprise(p, k))
    {
        p->cumul[k] = (int8_t)(p->cumul[k] + g->crans);
        p->refaire = true;
        if (p->cumul[k] >= 3 || p->cumul[k] <= -3)
        {
            p->essai.place[k] = p->etape;
            p->essai.sens[k] = p->cumul[k] > 0 ? 1 : -1;
            p->tournee[k] = true;
            p->groupe = (uint8_t)k;
            moment(p, MOMENT_CLIQUE, ms);
        }
    }
    else if (p->moment == MOMENT_CLIQUE && g->quoi == GESTE_LACHE && k == p->groupe)
    {
        memset(p->cumul, 0, sizeof(p->cumul));
        if (++p->etape < NB_MOLETTES)
            moment(p, MOMENT_TOURNE, ms);
        else
            regle(p, appris_juste(&p->essai), ms);
    }
}

// --- Les gestes -------------------------------------------------------------------------------------------------------------

static int appareil(const pages_t *p, int molette)      // celui au-dessus de cette molette (1 à 3), sa place parmi les présents
{
    int l[PONT_PRESENTS];
    const int n = p->pont ? pont_liste(p->pont, l, PONT_PRESENTS) : 0, i = p->defile + molette - 1;
    return p->r.reseau && i >= 0 && i < n ? l[i] : -1;
}

static void sur_pont(pages_t *p, const geste_t *g, uint32_t ms)
{
    const int m = g->molette;
    if (m == MOLETTE_1 && g->quoi == GESTE_LACHE)
    {
        p->r.reseau ^= 1;
        p->defile = 0;
        garder(p);
    }
    else if (m == MOLETTE_1 && g->quoi == GESTE_TOURNE)
    {
        int l[PONT_PRESENTS];
        const int n = p->pont ? pont_liste(p->pont, l, PONT_PRESENTS) : 0;
        p->defile = (uint8_t)borner(p->defile + g->crans, 0, n > 3 ? n - 3 : 0);
        p->choisi = -1;
    }
    else if (m >= MOLETTE_2 && m <= MOLETTE_4 && g->quoi != GESTE_APPUIE && appareil(p, m) >= 0)
    {
        if (g->quoi == GESTE_LACHE && pont_attend(p->pont, appareil(p, m)))
        {
            pont_accepter(p->pont, appareil(p, m), ms);     // celui-là attend encore : le clic le laisse entrer
            p->choisi = -1;
            return;
        }
        if (g->quoi == GESTE_TOURNE)
        {
            p->choisi = (int8_t)m;
            p->dehors = false;
        }
        else if (p->choisi == m && p->dehors)
        {
            pont_oublier(p->pont, appareil(p, m));
            p->choisi = -1;
        }
        else
        {
            p->choisi = (int8_t)m;
            p->dehors = true;
        }
        p->choix_ms = ms;
    }
}

static void sur_ecran(pages_t *p, const geste_t *g)
{
    uint8_t *quoi[3] = { &p->r.lumiere, &p->r.repos, &p->r.sommeil };
    static const uint8_t DEPART[3] = { 80, 20, 20 }, BAS[3] = { 5, 0, 1 }, HAUT[3] = { 100, 100, 60 }, PAS[3] = { 5, 5, 1 };
    const int m = g->molette;
    if (m <= MOLETTE_3 && g->quoi == GESTE_TOURNE)
        *quoi[m] = (uint8_t)borner(*quoi[m] + g->crans * PAS[m], BAS[m], HAUT[m]);
    else if (m <= MOLETTE_3 && g->quoi == GESTE_LACHE)
        *quoi[m] = DEPART[m];
    else if (m == MOLETTE_4 && g->quoi == GESTE_LACHE)
        p->r.retourne ^= 1;
    else
        return;
    garder(p);
}

void pages_geste(pages_t *p, const geste_t *g, uint32_t ms)
{
    const int m = g->molette;
    p->geste_ms = ms;
    p->refaire = true;
    if (g->quoi == GESTE_APPUIE)
    {
        p->bas[m] = 1;
        p->bas_ms[m] = ms;
        p->tournee[m] = p->moment >= MOMENT_TOURNE && p->moment <= MOMENT_CLIQUE ? p->tournee[m] : false;
    }
    else if (g->quoi == GESTE_TOURNE && p->bas[m] && !(p->moment >= MOMENT_ENDROIT && p->moment <= MOMENT_CLIQUE))
        p->tournee[m] = true;

    if (p->moment >= MOMENT_ENDROIT && p->moment <= MOMENT_CLIQUE)
        apprendre(p, g, ms);
    else if (g->quoi == GESTE_LACHE && p->bas[m] == 2)
        ;                                               // ce clic a déjà servi
    else if (p->moment == MOMENT_TOC && g->quoi == GESTE_APPUIE && (m == MOLETTE_1 || m == MOLETTE_4))
    {
        const int i = pont_frappe(p->pont, false);
        if (m == MOLETTE_4)
            pont_accepter(p->pont, i, ms);
        else
            pont_refuser(p->pont, i, ms);
        p->bas[m] = 2;
        moment(p, MOMENT_RIEN, ms);
    }
    else if (p->app && !p->menu)
        au_mac(p, g);
    else if (chez_la_ds(p))
        sur_ds(p, g, ms);
    else
    {
        p->menu_ms = ms;
        if (m == TAKO && g->quoi == GESTE_TOURNE && !p->bas[TAKO] && p->r.appris_fait)
        {
            const int premiere = p->menu ? PAGE_PONT : PAGE_FICELLE, n = NB_PAGES - premiere;
            p->page = (uint8_t)(premiere + ((p->page - premiere + g->crans) % n + n) % n);
            p->choisi = -1;
            p->defile = 0;
            if (p->page == PAGE_PONT && p->pont)
                pont_pardonner(p->pont);                // on regarde qui est là : un refusé peut frapper à nouveau
        }
        else if (p->page == PAGE_FICELLE)
            au_mac(p, g);                               // sans l'app, il reste un contrôleur MIDI comme un autre
        else if (g->quoi == GESTE_LACHE && (p->bas[m] != 1 || p->tournee[m]))
            ;                                           // sur les pages de la carte, un clic compte quand la molette se lève
        else if (p->page == PAGE_PONT)
            sur_pont(p, g, ms);
        else
            sur_ecran(p, g);
    }
    if (g->quoi == GESTE_LACHE)
        p->bas[m] = 0;
}

void pages_app(pages_t *p, int dit, const dialogue_t *d, uint32_t ms)
{
    if (dit == DIT_RIEN || dit == DIT_ETAT || dit == DIT_LOGICIEL || dit == DIT_MAISON)
        return;
    // Le réseau et sa porte, menés du Mac : sans prendre l'écran.
    if (dit == DIT_RESEAU)
    {
        p->r.reseau = d->valeur != 0;
        garder(p);
        p->refaire = true;
        return;
    }
    if (dit == DIT_CHEMIN)
    {
        p->r.chemin = d->valeur;
        garder(p);
        return;
    }
    if (dit == DIT_PORTE)
    {
        const int i = p->pont ? pont_frappe(p->pont, true) : -1;
        if (i >= 0 && d->valeur)
            pont_accepter(p->pont, i, ms);
        else if (i >= 0)
            pont_refuser(p->pont, i, ms);
        p->refaire = true;
        return;
    }
    if (dit == DIT_ADIEU)
    {
        app_partie(p);
        return;
    }
    p->app_ms = ms;
    if (!p->app && !(p->moment >= MOMENT_ENDROIT && p->moment <= MOMENT_CLIQUE))
    {
        p->app = true;
        p->menu = false;
        p->depuis_ms = ms;
        p->refaire = true;
    }
    if (dit == DIT_IMAGE)
    {
        uint8_t *la = p->hote + d->y * ECRAN_L;
        const uint8_t *neuf = d->brouillon + d->y * ECRAN_L;
        const size_t n = (size_t)d->h * ECRAN_L;
        if (!p->hote_la || memcmp(la, neuf, n) != 0)
        {
            memcpy(la, neuf, n);
            p->image_ms = ms;
            p->refaire = true;
        }
        p->hote_la = true;
    }
    else if (dit == DIT_LUMIERE)
    {
        p->r.lumiere = (uint8_t)borner(d->valeur, 5, 100);
        garder(p);
    }
}

// --- L'image ----------------------------------------------------------------------------------------------------------------

// Au-dessus d'une molette : un mot, sa valeur dessous, et son unité en petit s'il en faut une.
static void colonne(uint8_t *v, int c, const char *mot, const char *valeur, const char *unite, int y, int gris)
{
    const int l = texte_large(FIN2, valeur), u = unite ? 2 + texte_large(PETIT, unite) : 0, x = COLONNES[c] - (l + u - 1) / 2;
    texte_centre(v, PETIT, COLONNES[c], y, mot, gris > 7 ? 7 : gris);
    texte(v, FIN2, x, y + 7, valeur, gris);
    if (unite)
        texte(v, PETIT, x + l + 2, y + 11, unite, gris > 7 ? 7 : gris);
}

// Un nom à sa place : coupé au dernier mot entier, sinon à la lettre.
static void abreger(char *nom, int police, int large)
{
    char *plus = strchr(nom, '(');              // « Moon (And It Went Like) » : MOON
    if (plus > nom + 2 && texte_large(police, nom) > large)
        *plus = 0;
    while (texte_large(police, nom) > large)
    {
        char *blanc = strrchr(nom, ' ');
        if (blanc && blanc > nom + 2)
            *blanc = 0;
        else
            nom[strlen(nom) - 1] = 0;
    }
}

static void image_pont(pages_t *p, uint32_t ms)
{
    uint8_t *v = p->vue;
    char s[24], nom[12];
    if (!p->r.reseau || p->radio == RADIO_FATIGUEE)
        for (int i = 0; i < ECRAN_POINTS; i++)
            v[i] = (uint8_t)(v[i] * 2 / 5);
    static const char *const RADIO[] = { "...", "...", "ON", "OFF" };
    colonne(v, 0, "WIFI", p->r.reseau ? RADIO[p->radio] : "OFF", NULL, 47, 15);
    if (p->radio == RADIO_FATIGUEE)
        texte(v, PETIT, 2, 2, "LOW POWER", 15);
    if (!p->r.reseau || p->radio != RADIO_ALLUMEE)
        return;
    texte(v, PETIT, 2, 2, "PUPITRE", 9);
    static const char *const MAISON[] = { NULL, "HOME...", "HOME", "WRONG PASS", "NO HOME" };
    if (MAISON[p->maison])
        texte(v, PETIT, 2, 10, MAISON[p->maison], p->maison == MAISON_RELIEE ? 15 : 7);
    int vus = 0;
    for (int m = MOLETTE_2; m <= MOLETTE_4; m++)
    {
        const int i = appareil(p, m);
        if (i < 0)
            continue;
        vus++;
        const present_t *a = &p->pont->presents[i];
        pont_nom(p->pont, i, nom);
        nom[7] = 0;
        if (p->choisi == m && p->dehors)
        {
            colonne(v, m, nom, "OUT ?", NULL, 47, 15);
            continue;
        }
        if (pont_attend(p->pont, i))
        {
            colonne(v, m, nom, "IN ?", NULL, 47, 15);
            continue;
        }
        const bool repond = a->cote == COTE_AIR && a->reponse_ms && ms - a->reponse_ms < 5000 && a->rtt;
        if (repond)
            snprintf(s, sizeof(s), "%d", a->rtt < 10 ? 1 : (a->rtt + 5) / 10);
        else
            snprintf(s, sizeof(s), "%s", a->cote == COTE_CABLE ? "USB" : "-");
        colonne(v, m, nom, s, repond ? "MS" : NULL, 47, p->choisi < 0 || p->choisi == m ? 15 : 5);
        if (p->choisi == m)
        {
            uint8_t ip[4];
            const bool sue = pont_ip(p->pont, i, ip);
            snprintf(s, sizeof(s), sue ? "%d.%d.%d.%d" : "...", ip[0], ip[1], ip[2], ip[3]);
            effacer(v, 0, 0, 60, 9);
            texte(v, PETIT, 2, 2, s, 15);
        }
    }
    if (!vus)
        texte(v, PETIT, 34, 55, "NOBODY YET", 7);
}

static void image_ecran(pages_t *p)
{
    char s[12];
    snprintf(s, sizeof(s), "%d", p->r.lumiere);
    colonne(p->vue, 0, "BRIGHT", s, NULL, 46, 15);
    snprintf(s, sizeof(s), "%d", p->r.repos);
    colonne(p->vue, 1, "DIM", s, NULL, 46, 15);
    snprintf(s, sizeof(s), "%d", p->r.sommeil);
    colonne(p->vue, 2, "SLEEP", s, "MIN", 46, 15);
    colonne(p->vue, 3, "FLIP", p->r.retourne ? "ON" : "OFF", NULL, 46, 15);
}

static void image_apprend(pages_t *p, uint32_t ms)
{
    memset(p->vue, 0, sizeof(p->vue));
    const bool clic = p->moment == MOMENT_CLIQUE;
    const int angle = (int)((ms - p->moment_ms) / 70);
    texte_droite(p->vue, FIN3, 125, 6, clic ? "CLICK" : "TURN >", 15);
    for (int k = 0; k < NB_MOLETTES; k++)
    {
        const bool ici = k == p->etape, faite = k < p->etape;
        rond(p->vue, RONDS[k][0], RONDS[k][1], ici && !clic ? angle : 0, faite || (ici && clic && (ms - p->moment_ms) / 350 % 2), ici ? 15 : faite ? 8 : 3);
    }
}

// Quel film, pour où l'on en est ; −1 : aucun, l'image est toute à nous ou à l'app.
static int film_voulu(pages_t *p, uint32_t ms)
{
    switch (p->moment)
    {
        case MOMENT_ALLUMAGE: case MOMENT_ENDROIT: return FILM_ALLUMAGE;
        case MOMENT_TOURNE: case MOMENT_CLIQUE: return -1;
        case MOMENT_BRAVO: return FILM_BRAVO;
        case MOMENT_TOC: return FILM_TOC;
        case MOMENT_PIGEON: return FILM_PIGEON;
        default: break;
    }
    if (p->app && !p->menu)
        return p->hote_la ? -1 : FILM_FICELLE_APP;
    if (chez_la_ds(p))
        return -1;
    if (p->page == PAGE_PONT)
        return p->passe && p->r.reseau ? FILM_PONT_PASSE : FILM_PONT;
    if (p->page == PAGE_ECRAN)
        return FILM_REVERBERE;
    if (!p->r.appris_fait)
        return FILM_APPREND;
    if (ms - p->geste_ms > 3 * CALME_MS)
        return FILM_VEILLE;
    return p->mac ? FILM_FICELLE_MAC : FILM_FICELLE;
}

static void composer(pages_t *p, uint32_t ms)
{
    p->a_dessiner = p->moment == MOMENT_RIEN && chez_la_ds(p);
    if (p->a_dessiner)
    {
        relever_ds(p);
        return;
    }
    if (p->moment == MOMENT_TOURNE || p->moment == MOMENT_CLIQUE)
    {
        image_apprend(p, ms);
        return;
    }
    if (p->moment == MOMENT_RIEN && p->app && !p->menu && p->hote_la)
    {
        memcpy(p->vue, p->hote, sizeof(p->vue));
        return;
    }
    memcpy(p->vue, p->toile, sizeof(p->vue));
    if (p->moment == MOMENT_ENDROIT)
        texte_centre(p->vue, PETIT, 64, 58, "TURN: FLIP   CLICK: OK", 9);
    else if (p->moment == MOMENT_BRAVO)
        texte(p->vue, FIN4, 3, 18, "READY", 15);
    else if (p->moment == MOMENT_TOC)
    {
        char nom[12];
        const int i = pont_frappe(p->pont, false);
        if (i >= 0)
        {
            pont_nom(p->pont, i, nom);
            const bool long_ = texte_large(FIN3, nom) > 52;
            texte(p->vue, long_ ? FIN2 : FIN3, 3, 4, nom, 15);
            texte(p->vue, PETIT, 4, long_ ? 17 : 21, "KNOCKS", 7);
        }
        texte_centre(p->vue, FIN2, COLONNES[0], 54, "NO", 9);
        texte_centre(p->vue, FIN2, COLONNES[3], 54, "YES", 15);
    }
    else if (p->moment == MOMENT_PIGEON)
    {
        char nom[25];
        memcpy(nom, p->pont->colis_nom, sizeof(nom));
        abreger(nom, PETIT, 60);
        texte(p->vue, PETIT, 4, 26, nom, 8);
    }
    else if (p->moment == MOMENT_ALLUMAGE || (p->app && !p->menu))
        ;
    else if (p->page == PAGE_PONT)
        image_pont(p, ms);
    else if (p->page == PAGE_ECRAN)
        image_ecran(p);
    else if (!p->r.appris_fait)
    {
        texte(p->vue, FIN4, 71, 38, "HOLD", 15);
        texte(p->vue, PETIT, 71, 58, "A KNOB, 2 SEC", 8);
    }
}

static void tenir(pages_t *p, uint32_t ms)
{
    // 1 et 4 ensemble : les pages de la carte, par-dessus celles de l'app ; encore, et on y revient.
    if (p->bas[MOLETTE_1] == 1 && p->bas[MOLETTE_4] == 1 && !p->tournee[MOLETTE_1] && !p->tournee[MOLETTE_4]
        && ms - p->bas_ms[MOLETTE_1] > TENU_MENU && ms - p->bas_ms[MOLETTE_4] > TENU_MENU && (p->app || (p->ds && p->r.appris_fait)))
    {
        if (!p->menu && p->app)             // l'app a vu ces deux molettes s'enfoncer : elle les voit se lever
        {
            midi(p, 0x90, MOLETTE_1, 0);
            midi(p, 0x90, MOLETTE_4, 0);
        }
        p->bas[MOLETTE_1] = p->bas[MOLETTE_4] = 2;
        p->menu = !p->menu;
        p->page = PAGE_PONT;
        p->menu_ms = ms;
        p->refaire = true;
    }
    // Une molette tenue deux secondes, sur la page d'accueil : elle apprend ses molettes (n'importe laquelle, tant qu'elle ne les
    // connaît pas ; Tako ensuite).
    if (p->moment == MOMENT_RIEN && !p->app && !p->menu && !chez_la_ds(p) && p->page == PAGE_FICELLE)
        for (int m = 0; m < NB_MOLETTES; m++)
            if (p->bas[m] == 1 && !p->tournee[m] && ms - p->bas_ms[m] > TENU_REGLER && (m == TAKO || !p->r.appris_fait))
            {
                midi(p, 0x90, m, 0);
                regler(p, ms);
                return;
            }
}

static void moments(pages_t *p, uint32_t ms)
{
    const uint32_t depuis = ms - p->moment_ms;
    switch (p->moment)
    {
        case MOMENT_ALLUMAGE:
            if (p->film_la == FILM_ALLUMAGE && film_fini(&p->film, ms) && depuis > 2900)
                moment(p, MOMENT_RIEN, ms);
            break;
        case MOMENT_ENDROIT: case MOMENT_TOURNE: case MOMENT_CLIQUE:
            if (ms - p->geste_ms > ABANDON_MS)
                regle(p, false, ms);
            else if (p->moment != MOMENT_ENDROIT && ms - p->texte_ms >= 40)
            {
                p->texte_ms = ms;
                p->refaire = true;
            }
            break;
        case MOMENT_BRAVO:
            if (depuis > 2600)
                moment(p, MOMENT_RIEN, ms);
            break;
        case MOMENT_TOC:
            if (p->pont && depuis > FRAPPE_MS)
                pont_taire(p->pont, pont_frappe(p->pont, false), ms);       // personne ne répond : il reste, il ne frappe plus
            if (!p->pont || pont_frappe(p->pont, false) < 0)
                moment(p, MOMENT_RIEN, ms);
            break;
        case MOMENT_PIGEON:
            if (depuis > 4200 && !pont_colis_passe(p->pont, ms))
                moment(p, MOMENT_RIEN, ms);
            break;
        default:
            if (!p->pont)
                break;
            if (pont_frappe(p->pont, false) >= 0)
            {
                p->geste_ms = ms;           // elle se réveille pour le dire
                moment(p, MOMENT_TOC, ms);
            }
            else if (pont_colis(p->pont))
            {
                p->geste_ms = ms;
                moment(p, MOMENT_PIGEON, ms);
            }
            break;
    }
}

bool pages_tic(pages_t *p, uint32_t ms)
{
    if (p->app && ms - p->app_ms > DIALOGUE_SILENCE)
        app_partie(p);
    if (p->menu && ms - p->menu_ms > MENU_OUBLI)
    {
        p->menu = false;
        p->refaire = true;
    }
    tenir(p, ms);
    moments(p, ms);
    if (p->son.vu && chez_la_ds(p))
        p->refaire = true;
    p->son.vu = false;
    if (p->dessin.actif >= 0 && ms - p->dessin_ms > REGLE_MS)
    {
        p->dessin.actif = -1;
        p->refaire = true;
    }
    if (p->choisi >= 0 && ms - p->choix_ms > CHOIX_MS)
    {
        p->choisi = -1;
        p->refaire = true;
    }
    if (p->pont && ms - p->octets_ms >= 500)            // des voitures sur le pont quand quelque chose passe vraiment
    {
        uint32_t o = 0;
        for (int i = 0; i < PONT_PRESENTS; i++)
            if (p->pont->presents[i].pris && p->pont->presents[i].cote == COTE_AIR)
                o += p->pont->presents[i].octets;
        p->passe = o - p->octets > 6000 && o > p->octets;
        p->octets = o;
        p->octets_ms = ms;
        if (p->page == PAGE_PONT)
            p->refaire = true;                          // et les temps de réponse se relisent
    }

    const int f = film_voulu(p, ms);
    if (f >= 0)
    {
        film(p, f, ms);
        if (film_avancer(&p->film, ms, p->toile))
            p->refaire = true;
    }
    else
        p->film_la = -1;

    // La lumière : pleine sous les mains, basse au calme, éteinte après un long sommeil. Une image de l'app qui bouge compte.
    const uint32_t vivant = p->app && (int32_t)(p->image_ms - p->geste_ms) > 0 ? p->image_ms : p->geste_ms, calme = ms - vivant;
    const int v = calme > p->r.sommeil * 60000u ? 0 : calme > CALME_MS && p->moment == MOMENT_RIEN ? p->r.repos : p->r.lumiere;
    const uint8_t contraste = (uint8_t)(v ? borner(v * v * 255 / 10000, 4, 255) : calme > p->r.sommeil * 60000u ? 0 : 1);
    if (contraste != p->contraste)
    {
        p->contraste = contraste;
        p->refaire = true;
    }
    if (!p->refaire)
        return false;
    p->refaire = false;
    composer(p, ms);
    return true;
}
