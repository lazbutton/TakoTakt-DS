// TakoTakt Atelier : ce que fait la batterie de ses frappes. Une reprise ne clique pas, le fermé étouffe
// l'ouvert, un même projet rend le même fichier, un verrou n'est que pour sa frappe.
#include "batterie/outils_batterie.h"
#include "noyau/ports.h"
#include "noyau/table.h"

using namespace atelier;
using namespace atelier::banc;
namespace id = reg::id;

namespace {

void suite(Son& a, const Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

void evenement(Etabli& e, Sorte s, int rang, double valeur, std::uint16_t reglage = 0) {
    Evenement x;
    x.sorte = s;
    x.tranche = PISTE_BATTERIE;
    x.rang = static_cast<std::uint16_t>(rang);
    x.valeur = valeur;
    x.id = reglage;
    x.note = static_cast<std::uint8_t>(rang);
    e.moteur().jouer(x);
}

// Rend tant de trames : les tours sont de 64, un nombre quelconque de trames change l'instant des frappes.
Son trames(Etabli& e, int n) { return e.rendre(n / e.frequence()); }

}  // namespace

ESSAI(batterie_une_frappe_repetee_ne_clique_pas) {
    // Un kick grave, sa claque ôtée : le moindre saut s'y voit. Il est repris à tout moment de son déclin, de
    // 3 ms à 200. La plus forte cassure ne dépasse pas celle d'une seule frappe.
    const batterie::Valeurs kick = {{id::fut_couches, 1}, {id::fut_corps_accord, 45}, {id::fut_corps_chute, 7}, {id::fut_corps_declin, 900}};
    for (const batterie::Valeurs& v : {kick, tel_quel(1, {64, 127, 20, 110}), en_couches(0, 0, {}), batterie::modele(0, 4)}) {
        const double seule = cassure_db(frappe(0, v, 1, 110).g);
        double pire = SILENCE_DB;
        for (int ecart : {140, 300, 700, 1111, 2048, 3333, 5000, 9600}) {
            Etabli e;
            poser(e, 0, v);
            Son s;
            for (int k = 0; k < 12; k++) {
                e.frapper(0, 110);
                suite(s, trames(e, ecart));
            }
            suite(s, e.rendre(0.3));
            pire = std::max(pire, cassure_db(s.g));
        }
        std::printf("    une frappe %.1f dB, reprise %.1f dB\n", seule, pire);
        VERIFIER(pire < seule + 1);
    }
}

ESSAI(batterie_une_reprise_eteint_celle_d_avant) {
    // Une frappe forte puis une faible : cinq millisecondes après, seule la faible s'entend.
    Etabli e;
    const batterie::Valeurs v = {{id::fut_couches, 1}, {id::fut_corps_accord, 60}, {id::fut_corps_declin, 3000}, {id::fut_corps_chute, 0}};
    poser(e, 0, v);
    e.frapper(0, 127);
    e.rendre(0.1);
    e.frapper(0, 20);
    const Son s = e.rendre(0.3);
    const Son seule = frappe(0, v, 0.3, 20);
    VERIFIER(nul_db(seule.depuis(0.006).g, s.depuis(0.006).g) < -150);
}

ESSAI(batterie_le_ferme_etouffe_l_ouvert) {
    const batterie::Valeurs ouvert = batterie::modele(3, 5), ferme = batterie::modele(2, 4);
    auto jouer = [&](int groupe) {
        Etabli e;
        poser(e, 3, ouvert);
        poser(e, 2, ferme);
        for (int f : {2, 3}) e.regler(PISTE_BATTERIE, "fut.groupe", groupe, f);
        e.frapper(3, 110);
        e.rendre(0.08);
        e.frapper(2, 1);                    // presque muet : ce qui reste est l'ouvert
        return e.rendre(0.3).depuis(0.05);
    };
    VERIFIER(niveaux(jouer(0).g).rms_db > -50);
    VERIFIER(niveaux(jouer(1).g).rms_db < -65);
    // Au même instant, le fermé l'emporte, dans un ordre ou dans l'autre.
    for (bool ouvert_d_abord : {true, false}) {
        Etabli e;
        poser(e, 3, ouvert);
        poser(e, 2, ferme);
        for (int f : {2, 3}) e.regler(PISTE_BATTERIE, "fut.groupe", 1, f);
        e.frapper(ouvert_d_abord ? 3 : 2, 100);
        e.frapper(ouvert_d_abord ? 2 : 3, 100);
        VERIFIER(niveaux(e.rendre(0.5).depuis(0.2).g).crete_db < -70);
    }
}

ESSAI(batterie_le_meme_projet_rend_le_meme_son) {
    auto jouer = [](std::uint64_t graine, bool decoupe) {
        Etabli e({48000, 0, false, graine});
        for (int f = 0; f < FUTS; f++) poser(e, f, batterie::modele(f, 4 + f % 4));
        Son s;
        for (int k = 0; k < 16; k++) {
            e.frapper(k % FUTS, 60 + 4 * k);
            if (decoupe)
                for (int j = 0; j < 5; j++) suite(s, trames(e, 1280));
            else suite(s, trames(e, 6400));
        }
        return s;
    };
    const Son a = jouer(1, false);
    VERIFIER(empreinte(a) == empreinte(jouer(1, false)) && empreinte(a) == empreinte(jouer(1, true)));
    VERIFIER(empreinte(a) != empreinte(jouer(2, false)));       // une autre graine : un autre hasard
    VERIFIER(niveaux(a.g).crete_db < 0 && denormaux(a.g) == 0);
}

ESSAI(batterie_le_hasard_d_une_frappe) {
    // À 0, chaque frappe est la même ; à 100, une autre, de même force.
    for (double hasard : {0.0, 100.0}) {
        Etabli e;
        poser(e, 2, {{id::fut_couches, 1}, {id::fut_corps_actif, 0}, {id::fut_bruit_niveau, 40}, {id::fut_bruit_declin, 100}, {id::fut_bruit_hasard, hasard}});
        e.frapper(2);
        const Son a = trames(e, 12800);
        e.frapper(2);
        const Son b = trames(e, 12800);
        const double nul = nul_db(a.g, b.g);
        VERIFIER(hasard > 0 ? nul > 0 : nul < -100);
        VERIFIER_PROCHE(energie_db(a.g), energie_db(b.g), 1);
    }
}

ESSAI(batterie_un_verrou_n_est_que_pour_sa_frappe) {
    // Le volume verrouillé à zéro sur la seconde frappe : la première, encore pleine, s'éteint sans clic.
    const batterie::Valeurs v = {{id::fut_couches, 1}, {id::fut_corps_accord, 45}, {id::fut_corps_chute, 0}, {id::fut_corps_declin, 4000}};
    Etabli e;
    poser(e, 0, v);
    e.frapper(0, 127);
    Son s = e.rendre(0.105);
    evenement(e, Sorte::Reglage, 0, 0, id::fut_couleur_volume);
    e.frapper(0, 127);
    suite(s, e.rendre(0.1));
    VERIFIER(cassure_db(s.g) < cassure_db(frappe(0, v, 0.3, 127).g) + 1);
    VERIFIER(niveaux(s.depuis(0.12).g).crete_db < -150);
    evenement(e, Sorte::ReglageRendu, 0, 0, id::fut_couleur_volume);
    e.frapper(0, 127);
    VERIFIER(niveaux(e.rendre(0.1).g).crete_db > -6);
}

ESSAI(batterie_tourner_un_reglage_ne_clique_pas) {
    // Chaque réglage continu du corps et de la couleur, d'un bout à l'autre, pendant un son tenu.
    const batterie::Valeurs v = {{id::fut_couches, 1}, {id::fut_corps_accord, 110}, {id::fut_corps_chute, 0}, {id::fut_corps_declin, 10000}, {id::fut_corps_niveau, 60}};
    auto cassure = [](const Son& s) { return cassure_db(s.depuis(0.02).g) - niveaux(s.depuis(0.02).g).crete_db; };
    for (std::uint16_t r : {id::fut_corps_niveau, id::fut_corps_fm, id::fut_corps_second, id::fut_corps_chute, id::fut_couleur_saturation, id::fut_couleur_ecrase, id::fut_couleur_graves,
                            id::fut_couleur_aigus, id::fut_couleur_volume, id::fut_couleur_pano}) {
        const reg::Reglage& x = *reg::trouver(r);
        Etabli e;
        poser(e, 0, v);
        e.frapper(0);
        Son s = e.rendre(0.1);
        for (double vers : {x.max, x.min, x.defaut}) {
            e.regler(PISTE_BATTERIE, x.id, vers);
            suite(s, e.rendre(0.1));
        }
        const double c = cassure(s);
        // La table mène un réglage en ligne droite en dix millisecondes : la cassure de cette pente est ce que vaut
        // sa course en 480 trames (−40 dB pour un gain qui va de 0,1 à 8). Ce qui enrichit le son (la FM, le second
        // son, la saturation) le casse davantage de lui-même : on ne compare alors qu'à un clic franc.
        const bool enrichit = r == id::fut_corps_fm || r == id::fut_corps_second || r == id::fut_corps_chute || r == id::fut_couleur_saturation || r == id::fut_couleur_aigus;
        if (!(c < (enrichit ? -25 : -40))) std::printf("    %s : %.1f dB\n", x.id, c);
        VERIFIER(c < (enrichit ? -25 : -40));
    }
}

ESSAI(batterie_les_envois_le_pano_et_la_mesure_de_chaque_fut) {
    // L'instrument seul, sans le moteur : ce qu'il ajoute aux envois, et ce que suit la pompe.
    Contexte ctx;
    ctx.regler(48000);
    Table table(48000);
    batterie::Batterie b;
    b.preparer(ctx);
    b.reglages(table.vue());
    auto regler = [&](int f, std::uint16_t r, double v) { table.poser(ports::de(*reg::trouver(r), static_cast<std::uint16_t>(f)), v, true); };
    regler(1, id::fut_couches, 1);
    regler(1, id::fut_corps_accord, 1000);
    regler(1, id::fut_corps_chute, 0);
    regler(1, id::fut_corps_declin, 5000);
    regler(1, id::fut_couleur_pano, 50);
    regler(1, id::fut_couleur_echo, 40);
    regler(1, id::fut_couleur_reverbe, 10);
    Evenement e;
    e.sorte = Sorte::NoteJouee;
    regler(1, id::fut_note, 38);
    table.avancer(1);
    table.avancer(1);
    e.note = 38;                        // une note du clavier frappe le fût qui la porte
    e.valeur = 127;
    b.evenement(e);
    VERIFIER(!b.au_repos());
    double g[LOT_MAX], d[LOT_MAX], echo[2][LOT_MAX], reverbe[2][LOT_MAX], sommes[7] = {};
    for (int k = 0; k < 600; k++) {
        table.avancer(LOT_MAX);
        Lot lot;
        lot.ctx = &ctx;
        lot.n = LOT_MAX;
        lot.nh = LOT_MAX * ctx.facteur;
        lot.debut = 0;
        lot.r = table.vue();
        for (double* p : {echo[0], echo[1], reverbe[0], reverbe[1]}) std::fill_n(p, LOT_MAX, 0.0);
        b.rendre(lot, {g, d, {echo[0], echo[1]}, {reverbe[0], reverbe[1]}});
        for (int i = 0; i < LOT_MAX; i++) {
            const double* const t[7] = {g, d, echo[0], echo[1], reverbe[1], b.fut(1), b.fut(0)};
            for (int q = 0; q < 7; q++) sommes[q] += t[q][i] * t[q][i];
        }
    }
    auto rapport = [&](int a, int x) { return std::sqrt(sommes[a] / sommes[x]); };
    VERIFIER_PROCHE(rapport(0, 1), 0.5, 1e-9);
    VERIFIER_PROCHE(rapport(2, 0), 0.4, 1e-9);
    VERIFIER_PROCHE(rapport(3, 1), 0.4, 1e-9);
    VERIFIER_PROCHE(rapport(4, 1), 0.1, 1e-9);
    VERIFIER_PROCHE(rapport(5, 1), 1, 1e-9);
    VERIFIER(sommes[6] == 0 && b.voix() == 1);
    VERIFIER(b.sources()[reg::source::velocite][0] == 1);
}

ESSAI(batterie_s_arrete_et_revient_au_repos) {
    Etabli e;
    poser(e, 0, {{id::fut_couches, 1}, {id::fut_corps_declin, 10000}, {id::fut_corps_accord, 60}});
    e.frapper(0, 127);
    e.rendre(0.2);
    evenement(e, Sorte::Arret, 0, 0);
    const Son s = e.rendre(0.5);
    VERIFIER(niveaux(s.depuis(0, 0.05).g).crete_db > -8 && niveaux(s.depuis(0.33).g).crete_db < -200);
    // Chaque modèle finit de lui-même.
    for (int m = 4; m < 8; m++) {
        Etabli x;
        for (int f = 0; f < FUTS; f++) {
            poser(x, f, batterie::modele(f, m));
            x.frapper(f, 100);
        }
        bool repos = false;
        for (int k = 0; k < 24 && !repos; k++) {
            x.rendre(0.5);
            Releve r;
            while (x.moteur().relever(r)) repos = r.voix[PISTE_BATTERIE] == 0;
        }
        VERIFIER(repos);
    }
}

ESSAI(batterie_un_reglage_de_la_ds_change_en_jouant) {
    // Le son se recalcule entre deux lots ; une frappe qui n'attend pas a déjà le bon.
    Etabli e;
    poser(e, 0, tel_quel(0, {}));
    e.frapper(0);
    trames(e, 2560);
    Son dernier;
    for (int k = 0; k < 30; k++) {
        e.regler(PISTE_BATTERIE, "fut.ds_accord", 40 + k, 0);
        e.regler(PISTE_BATTERIE, "fut.modele", k % 4, 0);
        e.frapper(0);
        dernier = trames(e, k == 29 ? 24000 : 64 * (1 + k % 3));
    }
    const Son seul = frappe(0, tel_quel(1, {69, 64, 64, 100}), 0.5);
    VERIFIER(nul_db(seul.depuis(0.01).g, dernier.depuis(0.01).g) < -200);
}
