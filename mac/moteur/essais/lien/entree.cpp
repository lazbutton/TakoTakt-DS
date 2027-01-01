// TakoTakt Atelier : ce qui entre (materiel/entree.h, materiel/ruban.h, lien/prise.h), le moteur entier mené par ses messages.
//
// Un câble ramène la sortie dans l'entrée, à travers deux cartes qui ne tournent pas pareil et dont on connaît les retards : ce
// que joue le moteur doit revenir à sa place. Rien n'y dépend de l'heure : l'essai fait tourner les deux cartes lui-même.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "live/boucle_rejouee.h"
#include "materiel/entree.h"
#include "noyau/outils.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::essais_live;

namespace {

// Une entrée que l'essai fait tourner : ce qui y entre est une fonction de l'heure.
class EntreeALaMain final : public materiel::Entree {
public:
    std::vector<materiel::DescriptionEntree> lister() override { return {{"cable", "Câble", canaux, {frequence}}}; }
    std::string celle_du_systeme() override { return "cable"; }
    materiel::RefusEntree ouvrir(const std::string& id, materiel::EntreeOuverte& o, std::string& pourquoi) override {
        if (refus != materiel::RefusEntree::aucun || (!id.empty() && id != "cable")) {
            pourquoi = "no";
            return refus != materiel::RefusEntree::aucun ? refus : materiel::RefusEntree::absente;
        }
        o = {"cable", "Câble", frequence, bloc, canaux, retard};
        return materiel::RefusEntree::aucun;
    }
    materiel::RefusEntree demarrer(materiel::Arrivee& a, std::string&) override {
        vers = &a;
        return materiel::RefusEntree::aucun;
    }
    void fermer() override { vers = nullptr; }
    Change changement() override { return std::exchange(change, Change::rien); }

    // Tous les tampons finis d'entrer à cette heure. « air » : ce qu'il y a dans l'air (ou le câble) à telle seconde.
    void jusqu_a(double heure, const std::function<void(double, float*)>& air) {
        const double f = frequence * (1 + derive);
        std::vector<float> t(2 * static_cast<std::size_t>(bloc));
        for (; entree + bloc / f <= heure; entree += bloc / f) {
            for (std::uint32_t i = 0; i < bloc; i++) air(entree + i / f - retard / static_cast<double>(frequence), &t[2 * static_cast<std::size_t>(i)]);
            if (vers != nullptr && !(saute && saute(entree))) vers->recevoir(t.data(), t.data() + (canaux == 1 ? 0 : 1), 2, bloc, Regie::tops(entree), Regie::tops(heure));
        }
    }

    double frequence = 48000, derive = 0;
    std::uint32_t bloc = 256, canaux = 2, retard = 120;
    materiel::RefusEntree refus = materiel::RefusEntree::aucun;
    Change change = Change::rien;
    std::function<bool(double)> saute;          // la carte perd ce tampon
    double entree = 1000;                       // l'heure où entre la première trame du prochain tampon
    materiel::Arrivee* vers = nullptr;
};

struct Cartes {
    double sortie = 48000, entree = 48000;
    double derive_sortie = 0, derive_entree = 0;    // ce dont chacune s'écarte de sa fréquence
    std::uint32_t bloc = 512, tampon = 256;
    bool dit_l_heure = true;                        // la sortie dit l'heure où chaque bloc sort ; sinon, celle de l'appel, qui tremble
};

// Le moteur, ses deux cartes, et le câble de l'une à l'autre.
struct Banc {
    double convertir_s = 0.0013;                    // de l'appel à la sortie de la carte, un bloc en plus
    explicit Banc(const Cartes& c) : cartes(c), r(c.sortie, c.bloc) {
        auto x = std::make_unique<EntreeALaMain>();
        e = x.get();
        e->frequence = c.entree;
        e->derive = c.derive_entree;
        e->bloc = c.tampon;
        r.moteur->entree(std::move(x));
        r.moteur->horloge([this] { return Regie::tops(r.heure); });
        r.noter_les(suites);
        r.noter_les(prises);
        r.noter_les(sons);
        r.noter_les(ouvertes);
        r.noter_les(niveaux);
        if (!c.dit_l_heure) r.reveil = [this] { return 0.0003 * tremble.unite(); };
    }
    // Un bloc de la sortie, puis ce qui a fini d'entrer pendant ce temps.
    void jouer(int blocs) {
        for (int k = 0; k < blocs; k++) {
            const double f = cartes.sortie * (1 + cartes.derive_sortie), duree = cartes.bloc / f;
            // Sans l'heure de la carte, il ne reste que l'appel : rien entre lui et l'oreille, dans ce que dit la sortie à la main.
            const double sort = r.heure + (cartes.dit_l_heure ? duree + convertir_s : 0);
            debuts.push_back({r.g.size(), sort});
            r.sortie->rappel->sortira(cartes.dit_l_heure ? Regie::tops(sort) : 0);
            const double avant = r.heure;
            r.rendre(1);
            r.heure = avant + duree;
            e->jusqu_a(r.heure, [this](double s, float* ou) { dans_le_cable(s, ou); });
            maintenant(r.heure);
        }
    }
    void jouer_s(double secondes) { jouer(static_cast<int>(std::ceil(secondes * cartes.sortie / cartes.bloc))); }

    // La trame (et une part) de ce qu'a reçu la carte qui s'entend à cette seconde.
    double place(double s) const {
        auto b = std::upper_bound(debuts.begin(), debuts.end(), s, [](double x, const auto& d) { return x < d.second; });
        if (b == debuts.begin()) return -1;
        --b;
        return static_cast<double>(b->first) + (s - b->second) * cartes.sortie * (1 + cartes.derive_sortie);
    }
    void dans_le_cable(double s, float* ou) const {
        if (air) return air(s, ou);
        ou[0] = ou[1] = 0;
        const double p = place(s);
        // Juste une trame, à un cheveu près : la même carte des deux côtés rend les mêmes octets.
        const double entier = std::fabs(p - std::round(p)) < 1e-4 ? std::round(p) : std::floor(p), x = p - entier < 1e-4 ? 0 : p - entier;
        const auto i = static_cast<std::ptrdiff_t>(entier);
        if (i < 1 || i + 2 >= static_cast<std::ptrdiff_t>(r.g.size())) return;
        for (int c = 0; c < 2; c++) {
            const double* s0 = (c == 0 ? r.g.data() : r.d.data()) + i;
            const double a = s0[-1], b = s0[0], cc = s0[1], d = s0[2];
            ou[c] = static_cast<float>(x == 0 ? b : b + 0.5 * x * (cc - a + x * (2 * a - 5 * b + 4 * cc - d + x * (3 * (b - cc) + d - a))));
        }
    }

    void prendre(std::uint8_t depart, std::uint8_t mesures, float seuil = -36) { r.dire(msg::EntreePrendre{++jeton, depart, mesures, seuil}); }
    std::uint8_t etat() const { return suites.empty() ? 255 : suites.back().etat; }
    bool finie() const { return !prises.empty() && prises.back().jeton == jeton && recues() == prises.back().trames; }
    std::size_t recues() const {
        std::size_t n = 0;
        for (const auto& s : sons)
            if (s.jeton == jeton) n += s.octets.octets.size();
        return prises.empty() ? 0 : n / 3 / prises.back().canaux;
    }
    // Jusqu'à ce qu'elle soit là.
    bool attendre(double secondes) {
        for (double s = 0; s < secondes && !finie() && etat() != 3; s += cartes.bloc / cartes.sortie) jouer(1);
        for (int k = 0; k < 400 && !finie() && etat() == 2; k++) r.moteur->ronde();
        return finie();
    }
    // Un côté de la prise.
    std::vector<double> son(int cote) const {
        std::vector<double> y;
        const msg::EntreePrise& p = prises.back();
        std::vector<std::uint8_t> o;
        for (const auto& s : sons)
            if (s.jeton == jeton) o.insert(o.end(), s.octets.octets.begin(), s.octets.octets.end());
        const std::size_t c = p.canaux == 1 ? 0 : static_cast<std::size_t>(cote);
        for (std::size_t i = 0; i < p.trames; i++) {
            const std::uint8_t* b = &o[3 * (i * p.canaux + c)];
            const auto v = static_cast<std::int32_t>(static_cast<std::uint32_t>(b[0]) << 8 | static_cast<std::uint32_t>(b[1]) << 16 | static_cast<std::uint32_t>(b[2]) << 24);
            y.push_back(v / 2147483648.0);
        }
        return y;
    }

    Cartes cartes;
    Regie r;
    EntreeALaMain* e = nullptr;
    std::function<void(double, float*)> air;            // à la place du câble
    std::function<void(double)> maintenant = [](double) {};
    std::vector<std::pair<std::size_t, double>> debuts;
    std::vector<msg::EntreeSuite> suites;
    std::vector<msg::EntreePrise> prises;
    std::vector<msg::EntreePriseSon> sons;
    std::vector<msg::EntreeOuverte> ouvertes;
    std::vector<msg::EntreeNiveau> niveaux;
    std::uint32_t jeton = 0;
    Hasard tremble{7};
};

double entre(const std::vector<double>& x, double ou) {
    const double e = std::floor(ou), p = ou - e;
    const auto i = static_cast<std::ptrdiff_t>(e);
    if (i < 0 || i + 1 >= static_cast<std::ptrdiff_t>(x.size())) return 0;
    return x[static_cast<std::size_t>(i)] * (1 - p) + x[static_cast<std::size_t>(i) + 1] * p;
}

// De combien « y » (à fy) est en retard sur « x » (à fx, à partir de sa place « de »), en secondes, sur ce morceau de y : là où les
// deux se ressemblent le plus, au centième de trame.
double retard_de(const std::vector<double>& y, double fy, const std::vector<double>& x, double fx, double de, double a_s, double duree_s) {
    const auto ressemble = [&](double retard) {
        double xy = 0, xx = 0;
        for (double t = a_s; t < a_s + duree_s; t += 1 / fy) {
            const double a = entre(y, t * fy), b = entre(x, de + (t - retard) * fx);
            xy += a * b;
            xx += b * b;
        }
        return xx > 0 ? xy / std::sqrt(xx) : 0;
    };
    double mieux = 0, haut = -1e9;
    for (double pas : {1e-4, 1e-5, 1e-6}) {
        const double ici = mieux, loin = pas == 1e-4 ? 0.006 : 12 * pas;
        for (double t = ici - loin; t <= ici + loin; t += pas)
            if (const double v = ressemble(t); v > haut) {
                haut = v;
                mieux = t;
            }
    }
    return mieux;
}

double crete(const std::vector<double>& x) {
    double c = 0;
    for (const double v : x) c = std::max(c, std::fabs(v));
    return c;
}

// Le morceau joue ; à la barre d'après « geste », tant de mesures se prennent. Rend les retards au début et à la fin.
std::array<double, 2> prendre_le_morceau(Banc& b, double tempo, int mesures, double geste, double& barre) {
    poser_les_maquettes(b.r, tempo);
    b.r.heure = 1000 + 4 * b.cartes.bloc / b.cartes.sortie;
    b.r.dire(msg::EntreeOuvrir{""});
    b.jouer_s(0.3);
    b.r.dire(msg::Transport{1, 0});
    // Un bloc qui ne tombe pas sur un tour : le morceau part au début de celui qui est entamé.
    const double debut = static_cast<double>(b.r.g.size()) - b.r.moteur->atelier().entrees_en_attente();
    b.jouer(1);
    const double la = debut + b.r.moteur->atelier().retard(), noire = 60 * b.cartes.sortie / tempo;
    b.jouer_s(geste * 60 / tempo);
    b.prendre(2, static_cast<std::uint8_t>(mesures));
    VERIFIER(b.attendre((mesures + 2) * 4 * 60 / tempo));
    if (!b.finie()) return {1, 1};
    const msg::EntreePrise& p = b.prises.back();
    VERIFIER(p.mesures == mesures);
    VERIFIER_PROCHE(p.tempo, tempo, 1e-9);
    VERIFIER_PROCHE(p.trames, mesures * 240 / tempo * p.frequence, 1);
    barre = p.noire;
    const std::vector<double> y = b.son(0);
    const double de = la + p.noire * noire, longueur = mesures * 240 / tempo, morceau = std::min(1.0, longueur / 2);
    return {retard_de(y, p.frequence, b.r.g, b.cartes.sortie, de, 0.01, morceau), retard_de(y, p.frequence, b.r.g, b.cartes.sortie, de, longueur - morceau - 0.01, morceau)};
}

}  // namespace

ESSAI(entree_la_prise_revient_a_sa_place) {
    // La même carte, deux cartes qui s'écartent, d'autres fréquences, une sortie qui ne dit que l'heure de son réveil.
    const Cartes CAS[] = {
        {44100, 44100, 0, 0, 512, 512, true},
        {48000, 48000, 0, 0, 512, 256, true},
        {96000, 96000, 0, 0, 512, 512, true},
        {48000, 44100, 80e-6, -60e-6, 480, 441, true},
        {44100, 48000, -50e-6, 50e-6, 300, 128, true},
        {48000, 48000, 0, 0, 512, 256, false},
    };
    for (const Cartes& c : CAS) {
        Banc b(c);
        double barre = 0;
        const auto retards = prendre_le_morceau(b, 124, 2, 2.3, barre);
        std::printf("    sortie %.0f Hz %+.0f ppm, entrée %.0f Hz %+.0f ppm%s : %+.3f ms au début, %+.3f ms à la fin\n", c.sortie, 1e6 * c.derive_sortie, c.entree, 1e6 * c.derive_entree,
                    c.dit_l_heure ? "" : ", l'heure d'un réveil", 1000 * retards[0], 1000 * retards[1]);
        if (!b.finie()) return;
        VERIFIER_PROCHE(barre, 4, 1e-9);
        VERIFIER(std::fabs(retards[0]) < 0.0005 && std::fabs(retards[1]) < 0.0005);
        VERIFIER(b.prises.back().frequence == static_cast<std::uint32_t>(c.entree));
    }
}

ESSAI_DE_MESURE(entree_deux_horloges_qui_s_ecartent) {
    // Seize secondes, cent quarante millionièmes d'écart : deux millisecondes un quart à la fin, si l'on n'y faisait rien.
    Banc b({48000, 48000, 80e-6, -60e-6, 512, 256, true});
    double barre = 0;
    const auto retards = prendre_le_morceau(b, 120, 8, 1.5, barre);
    std::printf("    huit mesures, 140 ppm : %+.3f ms au début, %+.3f ms à la fin\n", 1000 * retards[0], 1000 * retards[1]);
    VERIFIER(std::fabs(retards[0]) < 0.0003 && std::fabs(retards[1]) < 0.0003);
}

ESSAI(entree_la_meme_carte_rend_les_memes_octets) {
    // Une seule horloge : la prise n'est pas recalculée. Ce qui est sorti revient tel quel, aux 24 bits du fichier près.
    Banc b({48000, 48000, 0, 0, 512, 512, true});
    b.convertir_s = 62.0 / 48000;               // des trames entières : ce qui passe dans le câble n'est pas recalculé non plus
    double barre = 0;
    prendre_le_morceau(b, 120, 1, 2.5, barre);
    if (!b.finie()) return;
    const std::vector<double> y = b.son(0);
    std::size_t la = 0;
    double pire = 1;
    for (std::size_t p = 0; p + y.size() < b.r.g.size(); p++) {
        double e = 0;
        for (std::size_t i = 0; i < y.size() && e < pire; i += 1) e = std::max(e, std::fabs(y[i] - b.r.g[p + i]));
        if (e < pire) {
            pire = e;
            la = p;
        }
    }
    std::printf("    l'écart le plus grand, trame à trame : %.2f pas de 24 bits\n", pire * 8388608);
    VERIFIER(la > 0 && pire < 1.1 / 8388608);
}

ESSAI(entree_ne_change_pas_un_octet_de_ce_qui_joue) {
    const auto jouer = [](bool ecouter) {
        Banc b({});
        poser_les_maquettes(b.r, 120);
        if (ecouter) b.r.dire(msg::EntreeOuvrir{""});
        b.r.dire(msg::Transport{1, 0});
        b.jouer_s(0.5);
        if (ecouter) b.prendre(0, 1);
        b.jouer_s(2.5);
        if (ecouter) VERIFIER(b.finie());
        return std::pair{b.r.g, b.r.d};
    };
    VERIFIER(jouer(false) == jouer(true));
}

ESSAI(entree_le_doigt_un_peu_en_retard) {
    // Un dixième de seconde après la barre, c'est encore elle ; un quart de seconde, la suivante.
    const std::pair<double, double> CAS[] = {{4.15, 4}, {4.6, 8}, {3.9, 4}};
    for (const auto& [geste, attendue] : CAS) {
        Banc b({});
        double barre = 0;
        const auto retards = prendre_le_morceau(b, 120, 1, geste, barre);
        VERIFIER_PROCHE(barre, attendue, 1e-9);
        VERIFIER(std::fabs(retards[0]) < 0.0005);
    }
}

ESSAI(entree_attend_la_lecture_puis_prend_la_premiere_barre) {
    Banc b({});
    poser_les_maquettes(b.r, 120);
    b.r.dire(msg::EntreeOuvrir{""});
    b.jouer_s(0.2);
    b.prendre(2, 1);
    b.jouer_s(0.5);
    VERIFIER(b.etat() == 0);
    VERIFIER_PROCHE(static_cast<double>(b.suites.back().reste), -1, 0);
    b.r.dire(msg::Transport{1, 0});
    const double la = static_cast<double>(b.r.g.size());
    b.jouer(1);
    const double debut = la + b.r.moteur->atelier().retard();
    VERIFIER(b.attendre(4));
    if (!b.finie()) return;
    VERIFIER_PROCHE(b.prises.back().noire, 0, 1e-9);
    const double retard = retard_de(b.son(0), 48000, b.r.g, 48000, debut, 0, 1);
    std::printf("    la première barre, à %+.3f ms\n", 1000 * retard);
    VERIFIER(std::fabs(retard) < 0.0005);
}

ESSAI(entree_a_l_arret_compte_au_tempo_du_morceau) {
    // Rien ne joue et rien n'a joué : une mesure dure ce que dit le morceau, tempo changé depuis compris.
    Banc b({});
    poser_les_maquettes(b.r, 90);
    b.r.dire(msg::EntreeOuvrir{""});
    for (const double tempo : {90.0, 150.0}) {
        b.r.dire(msg::Reglage{MORCEAU, 0, reg::id::morceau_tempo, tempo});
        b.jouer_s(0.2);
        b.prendre(0, 1);
        VERIFIER(b.attendre(4));
        if (!b.finie()) return;
        VERIFIER_PROCHE(b.prises.back().tempo, tempo, 1e-9);
        VERIFIER_PROCHE(b.prises.back().trames, 240 / tempo * 48000, 1);
        VERIFIER(b.prises.back().mesures == 1 && b.prises.back().noire == -1);
    }
}

ESSAI(entree_part_au_premier_son) {
    // Un coup de 200 Hz qui monte en deux millisecondes, à une seconde et des poussières : tout le coup y est, et rien avant.
    Banc b({});
    double coup = 0;
    b.air = [&coup](double s, float* ou) {
        const double t = coup > 0 ? s - coup : -1;
        ou[0] = ou[1] = static_cast<float>(t < 0 ? 0.0005 * std::sin(700 * s) : 0.5 * std::min(t / 0.002, 1.0) * std::exp(-6 * t) * std::cos(2 * std::numbers::pi * 200 * t));
    };
    b.r.dire(msg::EntreeOuvrir{""});
    b.jouer_s(0.3);
    b.prendre(1, 0);
    b.jouer_s(1);
    VERIFIER(b.etat() == 0);
    coup = b.r.heure + 0.1234;
    b.jouer_s(1);
    VERIFIER(b.etat() == 1);
    b.r.dire(msg::EntreeArreter{b.jeton});
    VERIFIER(b.attendre(0.5));
    if (!b.finie()) return;
    const std::vector<double> y = b.son(0);
    std::size_t i = 0;
    while (i < y.size() && std::fabs(y[i]) < 0.002) i++;
    std::printf("    le coup commence à %.2f ms de la prise, %zu trames en tout, canaux %u\n", static_cast<double>(i) / 48, y.size(), b.prises.back().canaux);
    VERIFIER(i < 96);
    VERIFIER_PROCHE(crete(y), 0.5 * std::exp(-0.02), 0.02);
    VERIFIER(b.prises.back().canaux == 1 && b.prises.back().mesures == 0 && b.prises.back().noire < 0);
    // Le niveau dit la même crête.
    float haut = 0;
    for (const auto& n : b.niveaux) haut = std::max(haut, n.gauche);
    VERIFIER_PROCHE(static_cast<double>(haut), crete(y), 0.01);
}

ESSAI(entree_libre_se_referme_sur_la_barre) {
    // Libre, partie d'une barre : arrêtée à un vingtième de seconde de la troisième, avant ou après, elle fait deux mesures.
    for (const double ecart : {-0.05, 0.05}) {
        Banc b({});
        poser_les_maquettes(b.r, 120);
        b.r.dire(msg::EntreeOuvrir{""});
        b.r.dire(msg::Transport{1, 0});
        b.jouer_s(0.02);
        b.prendre(2, 0);
        b.jouer_s(4 + ecart);
        VERIFIER(b.etat() == 1);
        b.r.dire(msg::EntreeArreter{b.jeton});
        VERIFIER(b.attendre(1));
        if (!b.finie()) return;
        VERIFIER(b.prises.back().mesures == 2 && b.prises.back().trames == 192000);
    }
    // Loin d'une barre, elle s'arrête sous le doigt ; comptée, elle s'arrête aussi, et ne compte plus.
    for (const std::uint8_t mesures : {std::uint8_t{0}, std::uint8_t{4}}) {
        Banc b({});
        poser_les_maquettes(b.r, 120);
        b.r.dire(msg::EntreeOuvrir{""});
        b.r.dire(msg::Transport{1, 0});
        b.jouer_s(0.02);
        b.prendre(2, mesures);
        b.jouer_s(3);
        b.r.dire(msg::EntreeArreter{b.jeton});
        VERIFIER(b.attendre(1));
        if (!b.finie()) return;
        VERIFIER(b.prises.back().mesures == 0);
        VERIFIER_PROCHE(b.prises.back().trames / 48000.0, 3, 0.05);
    }
}

ESSAI(entree_debranchee_garde_ce_qu_elle_a) {
    Banc b({});
    poser_les_maquettes(b.r, 120);
    b.r.dire(msg::EntreeOuvrir{""});
    b.r.dire(msg::Transport{1, 0});
    b.jouer_s(0.5);
    b.prendre(0, 4);
    b.jouer_s(3);
    b.e->change = materiel::Entree::Change::partie;
    b.r.moteur->ronde();
    VERIFIER(!b.ouvertes.empty() && b.ouvertes.back().ouverte == 0 && b.ouvertes.back().pourquoi == 3);
    for (int k = 0; k < 200 && !b.finie(); k++) b.r.moteur->ronde();
    VERIFIER(b.finie());
    if (!b.finie()) return;
    VERIFIER_PROCHE(b.prises.back().trames / 48000.0, 3, 0.05);
    VERIFIER(b.prises.back().mesures == 0 && b.r.moteur->arrivee().ruban() == nullptr);
}

ESSAI(entree_ce_qui_ne_se_prend_pas_se_dit) {
    Banc b({});
    b.prendre(0, 1);                            // fermée
    VERIFIER(b.etat() == 3);
    b.r.dire(msg::EntreeOuvrir{"ailleurs"});
    VERIFIER(b.ouvertes.back().ouverte == 0 && b.ouvertes.back().pourquoi == 2);
    b.e->refus = materiel::RefusEntree::permission;
    b.r.dire(msg::EntreeOuvrir{""});
    VERIFIER(b.ouvertes.back().ouverte == 0 && b.ouvertes.back().pourquoi == 1);
    b.e->refus = materiel::RefusEntree::aucun;
    b.r.dire(msg::EntreeOuvrir{""});
    VERIFIER(b.ouvertes.back().ouverte == 1 && b.ouvertes.back().nom == "Câble" && b.ouvertes.back().canaux == 2);
    // Arrêtée avant de commencer ; oubliée en route : plus rien n'en vient.
    b.prendre(2, 1);
    b.r.dire(msg::EntreeArreter{b.jeton});
    VERIFIER(b.etat() == 3);
    b.prendre(0, 1);
    b.jouer_s(1);
    b.r.dire(msg::EntreeOublier{b.jeton});
    const std::size_t dites = b.suites.size();
    b.jouer_s(2);
    VERIFIER(b.suites.size() == dites && b.prises.empty());
    b.r.dire(msg::EntreeFermer{});
    VERIFIER(b.ouvertes.back().ouverte == 0 && b.ouvertes.back().pourquoi == 0);
}

ESSAI(entree_un_trou_ne_decale_rien) {
    // La carte perd trois tampons au milieu : du silence à leur place, et la suite tombe toujours juste.
    Banc b({48000, 48000, 0, 0, 512, 256, true});
    double trou = 1e9;
    b.e->saute = [&trou](double s) { return s > trou && s < trou + 0.016; };
    b.maintenant = [&](double s) {
        if (b.etat() == 1 && trou > 1e8) trou = s + 0.5;
    };
    double barre = 0;
    const auto retards = prendre_le_morceau(b, 124, 2, 2.3, barre);
    VERIFIER(b.r.moteur->arrivee().ruban()->trous() == 1);
    VERIFIER(std::fabs(retards[0]) < 0.0005 && std::fabs(retards[1]) < 0.0005);
}
