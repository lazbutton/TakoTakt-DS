// TakoTakt Atelier : la pompe, menée par une autre piste ou par un fût, dans un vrai moteur.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <string>
#include <string_view>
#include <utility>


#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_dynamique;

namespace {

constexpr int MENEE = 1, MENEUSE = 3;
constexpr double SOURCE_MELODIE = 3, SOURCE_KICK = 5;

// La piste 1 tient un sinus aigu, sous la pompe ; la piste 3 (un sinus aussi, coupé : on ne l'entend pas)
// la mène. Les modules d'exemple de l'ossature : ces mesures ne bougent pas quand un vrai module arrive.
struct Montage {
    Etabli e;
    // Des tours entiers : une note jouée ensuite part à la première trame rendue.
    Son rendre(double secondes) { return e.rendre(std::ceil(secondes * e.frequence() / TOUR) * TOUR / e.frequence()); }
    explicit Montage(const Reglages& r, double f = 48000) : e({f, 0, true, 1}) {
        e.effet(MENEE, 0, "pompe");
        e.regler(MENEE, "pompe.source", SOURCE_MELODIE, 0);
        for (const auto& [id, v] : r) e.regler(MENEE, id, v, 0);
        for (int t : {MENEE, MENEUSE}) {
            e.regler(t, "env_ampli.attaque", 0);
            e.regler(t, "env_ampli.relache", 1);
        }
        e.regler(MENEUSE, "tranche.muet", 1);
        e.note(MENEE, 108, 127);
        rendre(0.5);
    }
    // Le gain de la pompe, en part (1 : rien), d'après l'amplitude de la note tenue.
    Signal gain(const Son& s) const {
        // En quadrature : deux échantillons à un quart de période près donnent l'amplitude, sans attendre une crête.
        const double w = 2 * 3.14159265358979 * 440 * std::exp2((108 - 69) / 12.0) / e.frequence();
        Signal g(s.g.size() - 1);
        for (std::size_t i = 0; i + 1 < s.g.size(); i++) {
            const double a = s.g[i], b = (s.g[i + 1] - a * std::cos(w)) / std::sin(w);
            g[i] = std::hypot(a, b);
        }
        return g;
    }
};

}  // namespace

ESSAI(pompe_menee_par_une_autre_piste) {
    double pire = 0;
    for (double f : {44100.0, 48000.0, 96000.0})
        for (const auto& [attaque, tient, relache] : {std::array{5.0, 30.0, 60.0}, std::array{20.0, 100.0, 300.0}}) {
            Montage m({{"pompe.quantite", 80}, {"pompe.attaque", attaque}, {"pompe.tient", tient}, {"pompe.relache", relache}}, f);
            const double plein = niveaux(m.gain(m.rendre(0.05))).crete_db;
            const double u = std::pow(10.0, plein / 20);
            const double ms = 1000 / f;
            // Entre 10 et 90 % du chemin, un demi-cosinus passe 59,03 % de son temps : ni le retard de la source
            // (64 trames, et celui de ses voix) ni sa propre attaque n'y comptent.
            auto quand = [&](const Signal& g, double p, bool vers_le_haut) { return static_cast<double>(passe(g, 0, u * (1 - 0.8 * p), vers_le_haut)) * ms; };
            m.e.note(MENEUSE, 100, 127);
            const Signal descend = m.gain(m.rendre(0.2));
            VERIFIER_PROCHE(descend[descend.size() - 10] / u, 0.2, 0.001);
            m.e.relacher(MENEUSE, 100);
            const Signal monte = m.gain(m.rendre(1e-3 * (tient + relache) + 0.05));
            const double a = (quand(descend, 0.9, false) - quand(descend, 0.1, false)) / 0.5903, re = (quand(monte, 0.1, true) - quand(monte, 0.9, true)) / 0.5903;
            const double part = quand(descend, 0.01, false), tenu = quand(monte, 0.99, true);
            std::printf("    %5.0f Hz : attaque %4.1f → %5.2f ms ; relâche %5.1f → %6.2f ms ; réagit en %.1f ms, tient %.1f ms (%g réglés)\n", f, attaque, a, relache, re, part, tenu, tient);
            pire = std::max({pire, std::fabs(a / attaque - 1), std::fabs(re / relache - 1)});
            VERIFIER(part < 3.5 + 0.1 * attaque && tenu > tient && tenu < tient + 6 + 0.1 * relache);
        }
    std::printf("    les temps : %.1f %% d'écart au plus\n", 100 * pire);
    VERIFIER(pire < 0.05);
}

ESSAI(pompe_quantite_courbe_et_seuil) {
    // La profondeur est la quantité, exactement, quelle que soit la force de la source.
    for (double quantite : {0.0, 50.0, 100.0})
        for (int velocite : {60, 127}) {
            Montage m({{"pompe.quantite", quantite}, {"pompe.seuil", -30}});
            const double plein = niveaux(m.gain(m.rendre(0.05))).crete_db;
            m.e.note(MENEUSE, 60, velocite);
            const Signal g = m.gain(m.rendre(0.3));
            VERIFIER_PROCHE(g[g.size() - 10] / std::pow(10.0, plein / 20), 1 - quantite / 100, 0.001);
        }
    // Sous le seuil, rien : le même son au bit près que sans la note qui mène.
    Montage a({{"pompe.seuil", 0}}), b({{"pompe.seuil", 0}});
    a.e.note(MENEUSE, 60, 40);
    VERIFIER(nul_db(b.e.rendre(0.2).g, a.e.rendre(0.2).g) == SILENCE_DB);
    // La courbe : la moitié de la remontée au neuvième du temps, à la moitié, aux huit neuvièmes.
    for (const auto& [courbe, part] : {std::pair{-100.0, 1 / 9.0}, std::pair{0.0, 0.5}, std::pair{100.0, 8 / 9.0}}) {
        Montage m({{"pompe.quantite", 100}, {"pompe.tient", 0}, {"pompe.relache", 900}, {"pompe.courbe", courbe}});
        const double u = std::pow(10.0, niveaux(m.gain(m.rendre(0.05))).crete_db / 20);
        m.e.note(MENEUSE, 100, 127);
        m.rendre(0.1);
        m.e.relacher(MENEUSE, 100);
        const double ici = static_cast<double>(passe(m.gain(m.rendre(1)), 0, 0.5 * u, true)) / 48000 / 0.9;
        std::printf("    courbe %+4.0f %% : la moitié du chemin à %.3f du temps (attendu %.3f)\n", courbe, ici, part);
        VERIFIER_PROCHE(ici, part, 0.01);
    }
}

ESSAI(pompe_sous_un_fut_en_un_fil_ou_en_cinq) {
    // Menée par le kick, et le même rendu au bit près quel que soit le nombre de fils.
    Son rendus[2];
    for (int k = 0; k < 2; k++) {
        Etabli e({48000, k == 0 ? 0 : 4, true, 1});
        e.effet(MENEE, 0, "pompe");
        e.regler(MENEE, "pompe.source", SOURCE_KICK, 0);
        e.regler(MENEE, "pompe.quantite", 100, 0);
        e.regler(MENEE, "pompe.seuil", -30, 0);
        e.regler(PISTE_BATTERIE, "tranche.muet", 1);
        e.note(MENEE, 84, 127);
        e.rendre(0.3);
        const double avant = niveaux(e.rendre(0.1).g).crete_db;
        e.frapper(0, 120);
        rendus[k] = e.rendre(0.4);
        VERIFIER(niveaux(rendus[k].depuis(0.01, 0.02).g).crete_db < avant - 40);
        VERIFIER(cassure_db(rendus[k].g) < avant - 20);
    }
    VERIFIER(empreinte(rendus[0]) == empreinte(rendus[1]));
}

ESSAI(pompe_dans_son_emplacement) {
    const MesuresEffet m = mesurer_effet("pompe");
    VERIFIER(m.nul_a_zero_db < -120 && m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_annonce == 0 && m.retard_mesure == 0);
    // Rien ne joue ici : elle est transparente. Ce que ses réglages font pendant qu'elle est baissée :
    // chacun va d'un bout à l'autre sous une source tenue.
    std::printf("    coût : %.2f %% d'un cœur\n", 100 * m.cout);
    double pire = SILENCE_DB, repos = SILENCE_DB;
    std::string qui;
    for (const std::string& id : reglages_continus("pompe")) {
        const reg::Reglage* r = reg::trouver(std::string_view(id));
        Etabli e({48000, 0, true, 1});
        e.effet(MENEE, 0, "pompe");
        e.regler(MENEE, "pompe.source", SOURCE_MELODIE, 0);
        e.regler(MENEE, "pompe.attaque", 10, 0);
        e.regler(MENEUSE, "tranche.muet", 1);
        e.note(MENEE, 45, 127);
        e.note(MENEUSE, 60, 127);
        e.rendre(0.3);
        repos = std::max(repos, cassure_db(e.rendre(0.2).g));
        for (double v : {r->min, r->max, r->defaut}) {
            e.regler(MENEE, id, v, 0);
            const double c = cassure_db(e.rendre(0.2).g);
            if (c > pire) {
                pire = c;
                qui = id;
            }
        }
    }
    // La plus raide : la quantité, toute sa course en 10 ms (le lissage de la table), 1 / 480 par trame.
    const double borne = en_db(0.5 / 480 + std::pow(2 * 3.14159265358979 * 110 / 48000, 2));
    std::printf("    le réglage qui casse le plus : %s, %.1f dB (au repos %.1f, la borne %.1f)\n", qui.c_str(), pire, repos, borne);
    VERIFIER(pire < borne + 3);
}

ECOUTE(dynamique_pompe) {
    for (int avec = 0; avec < 2; avec++) {
        Etabli e;
        if (avec == 1) {
            e.effet(0, 0, "pompe");
            e.regler(0, "pompe.source", SOURCE_KICK, 0);
            e.regler(0, "pompe.quantite", 85, 0);
            e.regler(0, "pompe.seuil", -8, 0);
            e.regler(0, "pompe.relache", 260, 0);
        }
        e.regler(0, "tranche.volume", -20);
        e.regler(PISTE_BATTERIE, "tranche.volume", -6);
        e.regler(PISTE_BATTERIE, "fut_corps.declin", 90, 0);        // un kick court : la nappe a le temps de remonter
        for (int n : {47, 59, 62, 66, 69}) e.note(0, n, 100);
        Son tout;
        for (int k = 0; k < 8; k++) {
            e.frapper(0, 115);
            const Son s = e.rendre(60.0 / 124);
            tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
            tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
        }
        ecouter("effets", avec == 1 ? "pompe apres" : "pompe avant", tout);
    }
}
