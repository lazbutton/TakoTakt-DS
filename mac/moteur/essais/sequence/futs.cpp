// TakoTakt Atelier : ce qu'un kit joue de plus ou de moins que son motif (sequence/futs.h, S301), par le séquenceur seul.
// Energy et Fill contre les vecteurs que l'app relit aussi (contrats/vecteurs/futs/jeu.json) ; une longueur par fût ; les
// roulements sous le doigt. Et ce qui ne doit pas bouger : le reste, à l'échantillon.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <iterator>
#include <memory>
#include <string>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"
#include "outils/lecture.h"
#include "registre_gen.h"
#include "sequence/futs.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
namespace geste = reg::geste;

constexpr int BATTERIE_ = reg::tranche::batterie, KICK = 0, CAISSE = 1, CHARLEY = 2, TOM = 5, PERC = 6, FUTS_ = FUTS, PAS_ = 64;

using Ligne = std::vector<std::array<int, 3>>;      // un pas, sa vélocité, ses coups
void ecrire(essais::Atelier& a, int fut, const Ligne& l) {
    for (int k = 0; k < PAS_; k++) regler(a, BATTERIE_, fut * PAS_ + k, id::frappe_actif, 0);
    for (const auto& [k, v, r] : l) {
        regler(a, BATTERIE_, fut * PAS_ + k, id::frappe_actif, 1);
        regler(a, BATTERIE_, fut * PAS_ + k, id::frappe_velocite, v);
        regler(a, BATTERIE_, fut * PAS_ + k, id::frappe_roulement, r);
    }
}
Ligne ligne(const std::string& l) {
    Ligne r;
    for (int k = 0; k < PAS_; k++) {
        const char c = l[static_cast<std::size_t>(k) % l.size()];
        if (c != '-') r.push_back({k, c == '#' ? 100 : c == 'o' ? 72 : 45, 1});
    }
    return r;
}

// Un kit tekno, à ce tempo : de quoi entendre les fills et les roulements par-dessus autre chose.
struct UnKit {
    essais::Atelier a;
    explicit UnKit(double tempo = 120, double swing = 50, double frequence = 48000) : a(frequence) {
        a.charger();
        regler(a, 255, 0, id::morceau_tempo, tempo);
        regler(a, 255, 0, id::morceau_swing, swing);
        regler(a, BATTERIE_, 0, id::motif_longueur, 64);
        const char* const lignes[] = {"#---#---#---#---", "----#-------#--+", "-+-o-+-o", "--#-"};
        for (int f = 0; f < 4; f++) ecrire(a, f, ligne(lignes[f]));
    }
    double pas() const { return a.s->par_impulsion() * 6; }                        // une double croche, en échantillons
    // Jusqu'à ce pas de la lecture qui a commencé à « depart ».
    void jusqu_au_pas(double p, std::uint32_t bloc = 64) { a.jusqua(depart + static_cast<std::int64_t>(std::ceil(p * pas())), bloc); }
    void lire() {
        a.s->lire(0);
        depart = a.t;
        a.evts.clear();
    }
    std::int64_t depart = 0;
    // Les frappes d'un fût, en pas depuis le départ.
    std::vector<double> frappes(int fut) const {
        std::vector<double> v;
        for (const Evt& x : a.evts)
            if (x.e.sorte == Fait::Frappe && x.e.tranche == BATTERIE_ && x.e.rang == fut) v.push_back(static_cast<double>(x.t - depart) / pas());
        return v;
    }
};

// Ce qu'on entend de huit fûts sur soixante-quatre pas, en un nombre : la même empreinte que l'app (FNV-1a).
std::uint32_t empreinte(const std::vector<Evt>& evts, std::int64_t depart, double pas) {
    struct Case {
        int velocite = 0, coups = 0, tune = 0;
    };
    std::array<std::array<Case, PAS_>, FUTS> cases{};
    std::array<int, FUTS> tune{};
    for (const Evt& x : evts) {
        if (x.e.tranche != BATTERIE_ || x.e.rang >= FUTS) continue;
        if (x.e.sorte == Fait::Reglage && x.e.id == id::fut_huit_accord) tune[x.e.rang] = static_cast<int>(x.e.valeur);
        if (x.e.sorte == Fait::ReglageRendu && x.e.id == id::fut_huit_accord) tune[x.e.rang] = 0;
        if (x.e.sorte != Fait::Frappe) continue;
        const auto k = static_cast<std::size_t>(static_cast<double>(x.t - depart) / pas + 1e-9);
        if (k >= PAS_) continue;
        Case& c = cases[x.e.rang][k];
        c = {static_cast<int>(x.e.valeur), c.coups + 1, tune[x.e.rang]};
    }
    std::uint32_t h = 0x811C9DC5u;
    const auto octet = [&h](int v) { h = (h ^ static_cast<std::uint32_t>(v)) * 0x01000193u; };
    for (const auto& l : cases)
        for (const Case& c : l) {
            octet(c.coups > 0 ? 1 : 0);
            octet(c.velocite);
            octet(c.coups);
            octet(c.coups > 0 ? c.tune + 64 : 0);
        }
    return h;
}

bool memes(const std::vector<Evt>& a, std::int64_t depart_a, const std::vector<Evt>& b, std::int64_t depart_b) {
    return std::equal(a.begin(), a.end(), b.begin(), b.end(), [&](const Evt& x, const Evt& y) {
        return x.t - depart_a == y.t - depart_b && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.rang == y.e.rang && x.e.valeur == y.e.valeur;
    });
}
// Les frappes d'un fût entre deux pas.
std::size_t entre(const std::vector<double>& v, double de, double a) {
    return static_cast<std::size_t>(std::count_if(v.begin(), v.end(), [&](double x) { return x >= de - 1e-3 && x < a - 1e-3; }));
}

}  // namespace

ESSAI(futs_les_vecteurs_d_energy_et_de_fill) {
    const std::vector<std::uint8_t> octets = octets_de(std::string(ATELIER_VECTEURS) + "/futs/jeu.json");
    const Json d = Json::lire({octets.begin(), octets.end()});
    VERIFIER(d.genre == Json::objet && d["cas"].taille() >= 8);
    int justes = 0;
    for (const Json& c : d["cas"].valeurs) {
        UnKit k;
        for (std::size_t f = 0; f < FUTS; f++) {
            Ligne l;
            for (const Json& x : c["futs"][f].valeurs) l.push_back({static_cast<int>(x[0].n), static_cast<int>(x[1].n), static_cast<int>(x[2].n)});
            ecrire(k.a, static_cast<int>(f), l);
            regler(k.a, BATTERIE_, static_cast<int>(f), id::fut_jeu_longueur, c["longueurs"][f].n);
        }
        // Les fûts que la scène fait jouer : elle est lancée, dans la boucle.
        const int comptent = static_cast<int>(c["comptent"].n);
        for (int f = 0; f < FUTS_; f++) regler(k.a, 255, 0, static_cast<std::uint16_t>(id::scene_fut1 + f), comptent >> f & 1);
        k.a.s->lancer_scene(0);
        regler(k.a, BATTERIE_, 0, id::motif_longueur, c["longueur"].n);
        regler(k.a, BATTERIE_, 0, id::motif_division, c["division"].n);
        if (c["variation"].genre == Json::nombre) regler(k.a, BATTERIE_, 0, id::motif_depart, c["variation"].n);
        const double pas = k.a.s->par_impulsion() * seq::DIVISIONS[static_cast<std::size_t>(c["division"].n)];
        const auto jouer = [&] {
            k.lire();
            k.a.jusqua(k.depart + static_cast<std::int64_t>(64 * pas), 4096);
            return empreinte(k.a.evts, k.depart, pas);
        };
        for (int e = -50; e <= 50; e++) {
            regler(k.a, BATTERIE_, 0, id::motif_energie, e);
            const std::uint32_t la = jouer(), voulu = static_cast<std::uint32_t>(c["energies"][static_cast<std::size_t>(e + 50)].n);
            if (la != voulu) std::printf("    %s, énergie %d : %u au lieu de %u\n", c["nom"].s.c_str(), e, la, voulu);
            VERIFIER(la == voulu);
            justes += la == voulu;
        }
        regler(k.a, BATTERIE_, 0, id::motif_energie, 0);
        for (int r = 0; r < seq::futs::FILLS; r++) {
            k.a.s->doser(geste::relance, (r + 1) / 4.0);
            const std::uint32_t la = jouer(), voulu = static_cast<std::uint32_t>(c["fills"][static_cast<std::size_t>(r)].n);
            if (la != voulu) std::printf("    %s, fill %d : %u au lieu de %u\n", c["nom"].s.c_str(), r, la, voulu);
            VERIFIER(la == voulu);
            justes += la == voulu;
        }
        VERIFIER(k.a.s->oublies() == 0 && k.a.s->retenus() == 0 && k.a.en_ordre);
    }
    std::printf("    %d jeux, les mêmes que l'app\n", justes);
}

ESSAI(futs_l_energie_tournee_puis_rendue_ne_laisse_rien) {
    UnKit temoin(143.7, 57), k(143.7, 57);
    for (UnKit* x : {&temoin, &k}) x->lire();
    // D'un bout à l'autre pendant deux mesures, par la main ; puis comme c'est écrit.
    for (int i = 0; i <= 100; i++) {
        k.a.s->doser(geste::energie, i / 50.0 - 1);
        k.jusqu_au_pas(i * 0.32);
    }
    k.a.s->doser(geste::energie, 0);
    k.jusqu_au_pas(32.5);
    temoin.jusqu_au_pas(32.5);
    VERIFIER(k.a.evts.size() != temoin.a.evts.size());
    for (UnKit* x : {&temoin, &k}) x->a.evts.clear();
    for (UnKit* x : {&temoin, &k}) x->jusqu_au_pas(96.5);
    VERIFIER(!k.a.evts.empty() && memes(k.a.evts, k.depart, temoin.a.evts, temoin.depart));
}

ESSAI(futs_l_energie_d_une_scene_part_avec_elle) {
    UnKit k;
    regler(k.a, 255, 0, id::morceau_nb_scenes, 2);
    for (int s = 0; s < 2; s++) regler(k.a, 255, s, id::scene_cycle, 1);
    regler(k.a, 255, 1, id::scene_energie, -50);
    k.a.s->lire_deroule(0, 0);
    k.depart = k.a.t;
    k.jusqu_au_pas(40);
    VERIFIER(k.frappes(KICK).size() == 5 && k.frappes(CAISSE).size() == 3 && k.frappes(CHARLEY).size() == 8);
    VERIFIER_PROCHE(k.frappes(KICK).back(), 16, 1e-3);      // de la seconde mesure, le premier temps seul
}

ESSAI(futs_l_energie_ne_compte_que_les_futs_de_la_scene) {
    // Trois scènes d'une mesure : tout le kit, puis le charley seul à −25, puis tout le kit à −25. Le charley, le plus
    // léger, se tairait en entier s'il se comparait aux autres.
    const auto jouer = [](bool caisse_coupee) {
        auto k = std::make_unique<UnKit>();
        regler(k->a, 255, 0, id::morceau_nb_scenes, 3);
        for (int s = 0; s < 3; s++) {
            regler(k->a, 255, s, id::scene_cycle, 1);
            if (s > 0) regler(k->a, 255, s, id::scene_energie, -25);
        }
        for (const int f : {KICK, CAISSE, 3}) regler(k->a, 255, 1, static_cast<std::uint16_t>(id::scene_fut1 + f), 0);
        if (caisse_coupee) regler(k->a, BATTERIE_, CAISSE, id::fut_jeu_muet, 1);
        k->a.s->lire_deroule(0, 0);
        k->depart = k->a.t;
        k->jusqu_au_pas(56);
        return k;
    };
    const auto k = jouer(false);
    const std::vector<double> charley = k->frappes(CHARLEY);
    VERIFIER(entre(charley, 0, 16) == 8 && entre(charley, 32, 48) == 0);
    VERIFIER(entre(charley, 16, 32) >= 4 && entre(charley, 16, 32) < 8);
    // Couper la caisse à la main ne change rien aux autres.
    const auto coupe = jouer(true);
    VERIFIER(coupe->frappes(CAISSE).empty() && !k->frappes(CAISSE).empty());
    for (const int f : {KICK, CHARLEY, 3}) VERIFIER(coupe->frappes(f) == k->frappes(f));
}

ESSAI(futs_une_boucle_de_douze_contre_soixante_quatre_tombe_juste) {
    // Une heure de morceau : la perc de douze pas, et le kick de soixante-quatre.
    UnKit k(123.7);
    ecrire(k.a, KICK, {{0, 100, 1}});
    ecrire(k.a, PERC, {{0, 100, 1}, {7, 72, 1}});
    regler(k.a, BATTERIE_, PERC, id::fut_jeu_longueur, 12);
    for (const int f : {1, 2, 3}) ecrire(k.a, f, {});
    k.lire();
    const double fin = std::floor(3600.0 * 48000 / k.pas());
    k.jusqu_au_pas(fin, 8192);
    double pire = 0;
    const std::vector<double> kick = k.frappes(KICK), perc = k.frappes(PERC);
    for (std::size_t i = 0; i < kick.size(); i++) pire = std::max(pire, std::fabs(kick[i] - 64.0 * static_cast<double>(i)));
    for (std::size_t i = 0; i < perc.size(); i++) pire = std::max(pire, std::fabs(perc[i] - (12.0 * static_cast<double>(i / 2) + (i % 2 == 0 ? 0 : 7))));
    std::printf("    une heure : %zu coups de kick, %zu de perc, à %.2f échantillon au pire\n", kick.size(), perc.size(), pire * k.pas());
    VERIFIER(kick.size() == static_cast<std::size_t>(std::ceil(fin / 64)) && perc.size() >= static_cast<std::size_t>(fin / 6) - 1 && pire * k.pas() <= 1);
    // Rendue à son motif, elle le suit.
    regler(k.a, BATTERIE_, PERC, id::fut_jeu_longueur, 0);
    k.lire();
    k.jusqu_au_pas(128);
    VERIFIER(k.frappes(PERC).size() == 4);
}

ESSAI(futs_un_fill_tenu_finit_ou_on_le_lache) {
    // À cheval sur une barre et sur un changement de scène : du pas 14 au pas 20.
    UnKit temoin, k;
    for (UnKit* x : {&temoin, &k}) {
        regler(x->a, 255, 0, id::morceau_nb_scenes, 2);
        for (int s = 0; s < 2; s++) regler(x->a, 255, s, id::scene_cycle, 1);
        x->a.s->lire_deroule(0, 0);
        x->depart = x->a.t;
    }
    k.jusqu_au_pas(13.3);
    k.a.s->doser(geste::relance, 0.25);
    k.jusqu_au_pas(19.6);
    k.a.s->doser(geste::relance, 0);
    for (UnKit* x : {&temoin, &k}) x->jusqu_au_pas(40);
    // Le premier fill : la caisse à 14 et 15 (trois et quatre coups), puis de 16 à 19 (un, rien, un, rien), le kick à 16 et 19.
    const std::vector<double> caisse = k.frappes(CAISSE), kick = k.frappes(KICK);
    VERIFIER(entre(caisse, 14, 15) == 3 && entre(caisse, 15, 16) == 4 && entre(caisse, 16, 20) == 2);
    VERIFIER(entre(kick, 14, 20) == 2 && entre(k.frappes(CHARLEY), 14, 20) == 0);
    for (int f = 0; f < 4; f++) VERIFIER(entre(k.frappes(f), 20, 40) == entre(temoin.frappes(f), 20, 40) && entre(k.frappes(f), 0, 14) == entre(temoin.frappes(f), 0, 14));
    // Le tom y monte et y descend ; lâché, il est rendu au premier pas qu'il joue.
    std::vector<double> tunes;
    for (const Evt& x : k.a.evts)
        if (x.e.sorte == Fait::Reglage && x.e.id == id::fut_huit_accord && x.e.rang == TOM) tunes.push_back(x.e.valeur);
    VERIFIER((tunes == std::vector<double>{7, 4}));
    // Tenu à la fin du déroulé : rien ne joue après elle.
    k.a.s->lire_deroule(1, 0);
    k.depart = k.a.t;
    k.a.evts.clear();
    k.a.s->doser(geste::relance, 0.25);
    k.jusqu_au_pas(24);
    // Treize coups de caisse par demi-mesure : un, un, deux, deux, trois, quatre.
    VERIFIER(entre(k.frappes(CAISSE), 0, 16) == 2 * 13);
    VERIFIER(entre(k.frappes(CAISSE), 16, 24) == 0 && !k.a.s->place().lecture);
}

ESSAI(futs_les_fills_viennent_seuls_a_tour_de_role) {
    UnKit temoin, k;
    regler(k.a, BATTERIE_, 0, id::motif_relance, 1);       // toutes les quatre mesures
    for (UnKit* x : {&temoin, &k}) {
        x->lire();
        x->jusqu_au_pas(20 * 16);
    }
    for (int m = 0; m < 20; m++) {
        const double d = m * 16;
        for (int f = 0; f < FUTS_; f++) {
            const std::vector<double> ici = k.frappes(f), la = temoin.frappes(f);
            VERIFIER(entre(ici, d, d + 8) == entre(la, d, d + 8));
            if (m % 4 != 3) VERIFIER(entre(ici, d + 8, d + 16) == entre(la, d + 8, d + 16));
        }
    }
    const auto a_la_fin = [&](int f, int m) { return entre(k.frappes(f), m * 16 + 8, m * 16 + 16); };
    VERIFIER(a_la_fin(CAISSE, 3) == 13 && a_la_fin(TOM, 3) == 3 && a_la_fin(CHARLEY, 3) == 0);
    VERIFIER(a_la_fin(CAISSE, 7) == 3 && a_la_fin(KICK, 7) == 1 && a_la_fin(CHARLEY, 7) == 4);
    VERIFIER(a_la_fin(TOM, 11) == 4 && a_la_fin(KICK, 11) == 2);
    VERIFIER(a_la_fin(PERC, 15) == 4 && a_la_fin(CAISSE, 19) == 13);
}

ESSAI(futs_un_roulement_tombe_sur_la_grille) {
    constexpr double PAS_DU[] = {0, 1, 2.0 / 3, 0.5, 0.25};
    for (const double tempo : {87.0, 124.0, 174.0})
        for (int pas = 1; pas <= 4; pas++) {
            UnKit temoin(tempo), k(tempo);
            regler(k.a, BATTERIE_, PERC, id::fut_jeu_muet, 1);
            for (UnKit* x : {&temoin, &k}) x->lire();
            k.jusqu_au_pas(2.3);
            k.a.s->rouler_un_fut(BATTERIE_, CAISSE, pas, 90);
            k.a.s->rouler_un_fut(BATTERIE_, PERC, pas, 70);         // coupée, et elle s'entend
            VERIFIER(k.a.s->forcent() == 1u << cible_de_piste(BATTERIE_));
            k.jusqu_au_pas(64.1);
            k.a.s->rouler_un_fut(BATTERIE_, CAISSE, 0, 0);
            k.a.s->rouler_un_fut(BATTERIE_, PERC, 0, 0);
            k.jusqu_au_pas(96);
            temoin.jusqu_au_pas(96);
            double pire = 0;
            for (const int f : {CAISSE, PERC}) {
                const std::vector<double> coups = k.frappes(f);
                const std::size_t avant = entre(coups, 0, 2.3), pendant = entre(coups, 2.3, 64.1);
                const double premier = std::ceil(2.3 / PAS_DU[pas]);
                for (std::size_t i = 0; i < pendant; i++)
                    pire = std::max(pire, std::fabs(coups[avant + i] - (premier + static_cast<double>(i)) * PAS_DU[pas]) * k.pas());
                VERIFIER(pendant == static_cast<std::size_t>(std::floor(64.1 / PAS_DU[pas]) - premier) + 1);
            }
            VERIFIER(pire <= 1 && k.a.s->forcent() == 0);
            // Lâchée, la caisse reprend son motif ; les autres n'ont rien vu.
            VERIFIER(entre(k.frappes(CAISSE), 65, 96) == entre(temoin.frappes(CAISSE), 65, 96) && entre(k.frappes(PERC), 65, 96) == 0);
            VERIFIER(k.frappes(KICK) == temoin.frappes(KICK) && k.frappes(CHARLEY) == temoin.frappes(CHARLEY));
        }
}

ESSAI(futs_un_roulement_change_de_pas_suit_le_swing_et_cede_a_break) {
    UnKit k(124, 62);
    // À l'arrêt, une seule frappe ; puis il roule avec la lecture.
    k.a.s->rouler_un_fut(BATTERIE_, KICK, 1, 80);
    k.a.jusqua(48000, 64);
    VERIFIER(k.frappes(KICK).size() == 1 && k.a.evts.front().e.valeur == 80);
    k.lire();
    k.jusqu_au_pas(4.9);
    k.a.s->rouler_un_fut(BATTERIE_, KICK, 3, 80);
    k.jusqu_au_pas(8.9);
    std::vector<double> ou = k.frappes(KICK), attendus;
    for (int i = 0; i < 18; i++) {
        const double place = 0.5 * i, paire = std::floor(place / 2) * 2, x = place - paire;
        if (place < 5 && i % 2 != 0) continue;
        const double la = paire + (x < 1 ? x * 1.24 : 1.24 + (x - 1) * 0.76);
        if (la < 8.9) attendus.push_back(la);
    }
    VERIFIER(ou.size() == attendus.size());
    for (std::size_t i = 0; i < std::min(ou.size(), attendus.size()); i++) VERIFIER_PROCHE(ou[i], attendus[i], 2 / k.pas());
    // Break retient le kick, même sous le doigt ; rendu, il roule encore.
    k.a.s->doser(geste::break_, 0.5);
    k.jusqu_au_pas(16);
    VERIFIER(entre(k.frappes(KICK), 8.9, 16) == 0);
    k.a.s->doser(geste::break_, 0);
    k.jusqu_au_pas(24);
    VERIFIER(entre(k.frappes(KICK), 16, 24) == 16);
    // Une lecture neuve repart de son début.
    k.lire();
    k.jusqu_au_pas(4);
    VERIFIER(k.frappes(KICK).size() == 8);
    // Le Roulement du live tient la caisse : un doigt de plus n'y ajoute rien.
    k.a.s->doser(geste::roulement, 0.5);
    k.a.s->rouler_un_fut(BATTERIE_, CAISSE, 4, 80);
    k.jusqu_au_pas(8);
    VERIFIER(entre(k.frappes(CAISSE), 4, 8) == 4);
    // Une piste qui n'est pas un kit n'en fait rien.
    k.a.s->rouler_un_fut(0, 0, 1, 80);
    VERIFIER(k.a.s->forcent() == 1u << cible_de_piste(BATTERIE_));
}

// --- À écouter : build/ecoute/futs/ -----------------------------------------------------------------

namespace {

constexpr double TEMPO = 170, MESURE_S = 240 / TEMPO;

// Le rythme des maquettes, sur le kit Béton.
lien::ProjetDit le_rythme() {
    lien::ProjetDit p;
    const auto dire = [&p](std::uint8_t t, int rang, std::uint16_t i, double v) { p.noter(msg::Reglage{t, static_cast<std::uint16_t>(rang), i, v}); };
    dire(255, 0, id::morceau_tempo, TEMPO);
    dire(255, 0, id::morceau_swing, 53);
    banc::poser_le_son(p, BATTERIE_, "kits/beton", false);
    dire(BATTERIE_, 0, id::motif_longueur, 64);
    const std::string kick = "#---#---#---#---", ouvert = "--#---#---#---#-";
    const std::string lignes[] = {kick + kick + kick + "#---#---#---#-o-", "----#-------#-------#-------#--+----#-------#-------#--+----#-o#", "-+-o-+-o",
                                  ouvert + ouvert + ouvert + "--#---#---#-----", "------------o-------------------------------o-------o-------#---",
                                  "---o------o--------o------o--o-----o------o--------o--o---o--o--", "--o--+-o--+-", "----------------"};
    for (int f = 0; f < FUTS_; f++)
        for (const auto& [k, v, r] : ligne(lignes[f])) {
            dire(BATTERIE_, f * PAS_ + k, id::frappe_actif, 1);
            dire(BATTERIE_, f * PAS_ + k, id::frappe_velocite, v);
        }
    dire(BATTERIE_, CHARLEY, id::fut_jeu_longueur, 16);
    dire(BATTERIE_, PERC, id::fut_jeu_longueur, 12);
    return p;
}
using Suite_ = std::vector<std::pair<double, std::vector<sequence::Commande>>>;
void a_ecouter(const std::string& nom, const lien::ProjetDit& projet, const Suite_& suite) {
    banc::MorceauJoue m(projet, 48000, 0, 1, true);
    banc::Son s;
    m.lire();
    for (const auto& [mesures, commandes] : suite) {
        m.conducteur().envoyer(commandes);
        m.rendre(mesures * MESURE_S, TOUR, &s.g, &s.d);
    }
    banc::ecouter("futs", nom, s);
    std::printf("    %s : %.1f s\n", nom.c_str(), static_cast<double>(s.g.size()) / 48000);
}
using Quoi = sequence::Commande::Quoi;
sequence::Commande energie(double v) { return {.quoi = Quoi::regler, .tranche = BATTERIE_, .id = id::motif_energie, .valeur = v}; }
sequence::Commande fill(double v) { return {.quoi = Quoi::doser, .rang = geste::relance, .valeur = v}; }
sequence::Commande rouler(int f, int pas) {
    return {.quoi = Quoi::rouler, .tranche = BATTERIE_, .pas = static_cast<std::uint16_t>(pas), .rang = static_cast<std::uint16_t>(f), .valeur = 100};
}

}  // namespace

ECOUTE(futs_sequence) {
    // Quatre mesures chacune : tout en bas, plus léger, comme c'est écrit, plus chargé, tout en haut.
    a_ecouter("Energy de -50 a +50", le_rythme(), {{4, {energie(-50)}}, {4, {energie(-25)}}, {4, {energie(0)}}, {4, {energie(25)}}, {4, {energie(50)}}, {1, {energie(0)}}});
    // Une mesure et demie telle quelle, une demie de fill, quatre fois ; puis le premier tenu une mesure entière.
    a_ecouter("Les quatre fills", le_rythme(), {{1.5, {}}, {0.5, {fill(0.25)}}, {1.5, {fill(0)}}, {0.5, {fill(0.5)}}, {1.5, {fill(0)}}, {0.5, {fill(0.75)}},
                                               {1.5, {fill(0)}}, {0.5, {fill(1)}}, {1, {fill(0)}}, {1, {fill(0.25)}}, {2, {fill(0)}}});
    a_ecouter("Un roulement", le_rythme(), {{1, {}}, {1, {rouler(CAISSE, 1)}}, {0.5, {rouler(CAISSE, 2)}}, {0.25, {rouler(CAISSE, 3)}}, {0.25, {rouler(CAISSE, 4)}},
                                           {2, {rouler(CAISSE, 0)}}, {1, {rouler(CHARLEY, 3), rouler(PERC, 2)}}, {2, {rouler(CHARLEY, 0), rouler(PERC, 0)}}});
    // Le kick sur soixante-quatre pas, la perc sur douze : elle ne retombe avec lui que toutes les trois boucles.
    lien::ProjetDit p;
    const auto dire = [&p](std::uint8_t t, int rang, std::uint16_t i, double v) { p.noter(msg::Reglage{t, static_cast<std::uint16_t>(rang), i, v}); };
    dire(255, 0, id::morceau_tempo, TEMPO);
    banc::poser_le_son(p, BATTERIE_, "kits/beton", false);
    dire(BATTERIE_, 0, id::motif_longueur, 64);
    const std::string deux[] = {"#---#---#---#---#---#---#---#---#---#---#---#---#---#---#-#-#-o-", "o--+--o-+--o"};
    for (int i = 0; i < 2; i++)
        for (const auto& [k, v, r] : ligne(deux[i])) {
            const int f = i == 0 ? KICK : PERC;
            dire(BATTERIE_, f * PAS_ + k, id::frappe_actif, 1);
            dire(BATTERIE_, f * PAS_ + k, id::frappe_velocite, v);
        }
    dire(BATTERIE_, PERC, id::fut_jeu_longueur, 12);
    a_ecouter("Un kick de 64 contre une perc de 12", p, {{12, {}}});
}
