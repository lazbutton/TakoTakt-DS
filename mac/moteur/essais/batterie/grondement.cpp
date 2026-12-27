// TakoTakt Atelier : Rumble (S302). Il est dans le grave, il s'efface sous chaque kick et revient, il s'arrête ; à 0, le kit
// rend les mêmes octets.
#include <algorithm>
#include <cmath>

#include "batterie/kits_dusine.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Un kick tous les quatre pas, au tempo d'une tekno.
struct Noires final : Meneur {
    double tempo = 170;
    int kicks = 16, faits = 0;
    double prochain = 0;
    std::uint64_t trame = 0;
    void tour(Contexte& ctx, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        ctx.tempo = tempo;
        while (faits < kicks && prochain < static_cast<double>(trame + TOUR)) {
            Evenement e;
            e.sorte = Sorte::Frappe;
            e.tranche = atelier::PISTE_BATTERIE;
            e.quand = static_cast<std::uint32_t>(prochain - static_cast<double>(trame));
            e.rang = 0;
            e.valeur = 110;
            file.ajouter(e);
            faits++;
            prochain += 60 / tempo * ctx.frequence;
        }
        trame += TOUR;
    }
};

// Les kicks d'un kit, et Rumble à cette quantité.
Son jouer(const char* kit, double quantite, double secondes, double creux = 100, int kicks = 16) {
    Etabli e;
    Noires noires;
    noires.kicks = kicks;
    poser(e, 0, futs_du_kit(kit)[0].v);
    e.regler(atelier::PISTE_BATTERIE, "grondement.quantite", quantite);
    e.regler(atelier::PISTE_BATTERIE, "grondement.creux", creux);
    e.moteur().mener(&noires);
    Son s = e.rendre(secondes);
    e.moteur().mener(nullptr);
    return s;
}
Signal moins(const Signal& a, const Signal& b) {
    Signal s(a);
    for (std::size_t i = 0; i < s.size(); i++) s[i] -= b[i];
    return s;
}
double rms_db(const Signal& s, double de_s, double a_s) {
    const auto a = s.begin() + static_cast<std::ptrdiff_t>(de_s * 48000), b = s.begin() + static_cast<std::ptrdiff_t>(a_s * 48000);
    return niveaux(Signal(a, b)).rms_db;
}
// La part de l'énergie entre deux fréquences, en dB sous le tout.
double part_db(const Signal& s, double de, double a) {
    const Spectre x = spectre(s, 48000);
    double tout = 0, la = 0;
    for (std::size_t k = 0; k < x.db.size(); k++) {
        const double e = std::pow(10, x.db[k] / 10), hz = static_cast<double>(k) * x.pas;
        tout += e;
        if (hz >= de && hz < a) la += e;
    }
    return 10 * std::log10(la / tout + 1e-30);
}

}  // namespace

ESSAI(futs_rumble_gronde_sous_le_kick) {
    const double noire = 60.0 / 170;
    for (const char* kit : {"beton", "forge"}) {
        const Son sans = jouer(kit, 0, 5.6);
        for (double q : {20.0, 50.0, 80.0}) {
            const Son avec = jouer(kit, q, 5.6);
            const Signal r = moins(avec.g, sans.g);
            VERIFIER(empreinte({r, moins(avec.d, sans.d), 48000}) == empreinte({r, r, 48000}));        // au centre
            // Sous le kick (de 15 à 60 ms après lui), et quand il est revenu (les 60 dernières millisecondes avant le suivant).
            // L'établi rend quelques tours avant de rendre la main : le départ d'un kick se cherche.
            std::size_t depart = 12000;
            while (depart + 1 < sans.g.size() && std::fabs(sans.g[depart]) < 0.02) depart++;
            const double t = static_cast<double>(depart) / 48000 + 7 * noire;
            const double dessous = rms_db(r, t + 0.015, t + 0.060), revenu = rms_db(r, t + noire - 0.060, t + noire);
            const Signal tenu(r.begin() + 96000, r.begin() + 96000 + 131072);
            const double haut = part_db(tenu, 150, 24000), bas = part_db(tenu, 0, 25);
            std::printf("    %-6s à %2.0f : kick %.1f dB RMS, crête %.1f ; Rumble %.1f dB RMS, crête %.1f ; il s'efface de %.1f dB ; au-dessus de 150 Hz %.1f dB, sous 25 Hz %.1f dB\n", kit, q,
                        niveaux(sans.g).rms_db, niveaux(sans.g).crete_db, revenu, niveaux(r).crete_db, revenu - dessous, haut, bas);
            VERIFIER(revenu - dessous > 20);
            VERIFIER(haut < -12);
            VERIFIER(cassure_db(r) < -60);
        }
    }
}

ESSAI(futs_rumble_s_arrete) {
    // Seize kicks, puis rien : la queue meurt, le kit revient au repos. Et ramené à 0 en pleine queue, il se tait tout de suite.
    const Son s = moins(jouer("beton", 60, 12).g, jouer("beton", 0, 12).g).empty() ? Son{} : jouer("beton", 60, 12);
    VERIFIER(niveaux(s.depuis(10).g).crete_db < -140);
    Etabli e;
    poser(e, 0, futs_du_kit("beton")[0].v);
    e.regler(atelier::PISTE_BATTERIE, "grondement.quantite", 80);
    e.frapper(0, 120);
    e.rendre(1.0);
    VERIFIER(niveaux(e.rendre(0.1).g).crete_db > -60);
    e.regler(atelier::PISTE_BATTERIE, "grondement.quantite", 0);
    const Son fin = e.rendre(0.3);
    VERIFIER(cassure_db(fin.g) < -60);
    VERIFIER(niveaux(fin.depuis(0.1).g).crete_db < -140);
}

BANC(futs_rumble_cout) {
    // La salle seule, sans le kit : vingt secondes, un kick de temps en temps.
    Contexte ctx;
    ctx.regler(48000);
    batterie::Grondement g;
    g.preparer(ctx);
    double q[LOT_MAX], hz[LOT_MAX], ms[LOT_MAX], creux[LOT_MAX], son[LOT_MAX], gauche[LOT_MAX] = {}, droite[LOT_MAX] = {};
    std::fill_n(q, LOT_MAX, 60.0);
    std::fill_n(hz, LOT_MAX, 95.0);
    std::fill_n(ms, LOT_MAX, 900.0);
    std::fill_n(creux, LOT_MAX, 100.0);
    Lot lot;
    lot.ctx = &ctx;
    lot.n = LOT_MAX;
    const SansDenormaux sans;
    dire_cout("Rumble", calcul_s([&] {
                  for (int k = 0; k < 60000; k++) {
                      if (k % 1000 == 0) g.frapper(33);
                      for (int i = 0; i < LOT_MAX; i++) son[i] = (k % 1000 < 100 ? 0.5 : 0) * std::sin(0.007 * (16 * k + i));
                      g.rendre(lot, {q, hz, ms, creux}, son, gauche, droite);
                  }
              }), 20);
}

ECOUTE(futs_rumble) {
    for (const char* kit : {"beton", "forge"}) {
        Son s;
        for (double q : {0.0, 20.0, 50.0, 80.0}) suite(s, jouer(kit, q, 8 * 60.0 / 170, 100, 8));
        ecouter("futs", std::string("Rumble 0, 20, 50, 80, kick de ") + kit, s);
    }
}
