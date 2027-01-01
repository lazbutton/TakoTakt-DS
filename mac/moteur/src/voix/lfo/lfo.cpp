// TakoTakt Atelier : les quatre LFO d'une voix. Huit formes (dont le dessin à la main), en Hz (seize fois plus
// vite s'il le faut : il s'entend) ou calé sur le tempo, un départ (libre, à la note, à la mesure, une seule fois par
// note), une montée, une phase, un lissage.
//
// Chaque voix a les siens, mais un LFO « libre » est le même pour toutes : sa phase se calcule de
// l'heure du moteur (ou de la place dans le morceau), pas de l'instant où la voix est née. Calé pendant
// la lecture, il relit sa place à chaque lot : il ne peut pas dériver. Le mode d'emploi : LISEZMOI.md.
#include <algorithm>
#include <cmath>

#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::voix {

namespace {

enum Forme { TRIANGLE, CARRE, SCIE, HASARD, SINUS, DESCENTE, ESCALIER, DESSIN };
enum Depart { LIBRE, NOTE, MESURE, UNE_FOIS };
// Ceux que chaque note fait repartir.
constexpr bool a_la_note(int depart) noexcept { return depart == NOTE || depart == UNE_FOIS; }

constexpr double NOIRES_PAR_MESURE = 4;
constexpr int MARCHES = 8;                  // celles de l'escalier
constexpr std::int64_t AUCUNE = INT64_MIN;
constexpr double RATTRAPAGE_S = 0.005;      // un saut qui n'est pas de sa forme se rattrape en 5 ms
constexpr double RAPIDE = 16;               // ce que « Fast » multiplie : de 0,8 à 320 Hz
constexpr double FIN = 1 - 1e-9;            // où s'arrête celui qui ne passe qu'une fois : au bout de son cycle, pas au suivant

// Un cycle de chaque division, en noires (lfo.division) : droites, triolets, pointées ; puis seize mesures, et deux qui ne
// retombent pas sur la mesure, cinq et sept doubles croches.
constexpr double CYCLES[] = {32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 4.0 / 3, 2.0 / 3, 1.0 / 3, 1.0 / 6, 1.5, 0.75, 0.375, 64, 1.25, 1.75};

class Lfo : public SourceModulation {
public:
    explicit Lfo(std::uint8_t numero) : rang_(numero == reg::source::lfo4 ? 3 : numero - reg::source::lfo1) {
        const int module = reg::code_module::lfo1 + rang_;
        // Les quatre modules ont les mêmes réglages : celui du premier donne leurs « n ».
        auto port = [module](std::uint16_t id) { return ports::piste(static_cast<std::uint16_t>(module * 256 + (id & 255))); };
        p_forme_ = port(reg::id::lfo1_forme);
        p_vitesse_ = port(reg::id::lfo1_vitesse);
        p_synchro_ = port(reg::id::lfo1_synchro);
        p_division_ = port(reg::id::lfo1_division);
        p_depart_ = port(reg::id::lfo1_depart);
        p_montee_ = port(reg::id::lfo1_montee);
        p_phase_ = port(reg::id::lfo1_phase);
        p_lissage_ = port(reg::id::lfo1_lissage);
        p_rapide_ = port(reg::id::lfo1_rapide);
    }

    void preparer(const Contexte& ctx) override {
        inv_frequence_ = 1 / ctx.frequence;
        rattrapage_ = std::max(1, static_cast<int>(RATTRAPAGE_S * ctx.frequence));
        neuve_ = true;
        reprise_ = false;
        lissage_vu_ = -1;
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        if (note.liee) return;
        graine_note_ = note.graine;
        if (note.reprise) reprise_ = true;
        else neuve_ = true;
    }
    void relacher() noexcept [[clang::nonblocking]] override {}

    void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] override {
        const Contexte& c = *lot.ctx;
        const int n = lot.n;
        const int forme = static_cast<int>(lot.r[p_forme_][0]), depart = static_cast<int>(lot.r[p_depart_][0]);
        const Dessin* dessin = lot.dessins != nullptr ? lot.dessins[rang_] : nullptr;

        // Personne ne l'a lu pendant un moment (aucun fil ne s'en servait) : il reprend où il en serait.
        const double passees = neuve_ ? 0 : static_cast<double>(static_cast<std::int64_t>(c.trame - attendue_));
        attendue_ = c.trame + static_cast<std::uint64_t>(n);
        // La première trame où sa valeur saute sans que sa forme l'ait voulu (n : aucune).
        int casse = n;
        const bool arrete = depart != depart_vu_ && (depart == UNE_FOIS || depart_vu_ == UNE_FOIS);
        if (!neuve_ && (reprise_ || forme != forme_vue_ || dessin != dessin_vu_ || arrete)) casse = 0;
        forme_vue_ = forme;
        depart_vu_ = depart;
        dessin_vu_ = dessin;

        double x[LOT_MAX];              // où il en est, en cycles, tours entiers compris
        std::int64_t mesure[LOT_MAX];   // la mesure qui l'a fait repartir (0 : aucune)
        placer(lot, depart, passees, x, mesure, casse);
        if (depart == UNE_FOIS) {
            for (int i = 0; i < n; i++) x[i] = std::min(x[i], FIN);
            phase_ = std::min(phase_, 1.0);
        }
        const double* phase = lot.r[p_phase_];
        for (int i = 0; i < n; i++) x[i] += phase[i] * (1.0 / 360);
        ici_ = x[n - 1] - std::floor(x[n - 1]);

        former(lot, forme, dessin, depart, x, mesure, sortie);
        monter(lot, passees, sortie);
        rattraper(n, passees != 0, casse, sortie);
        lisser(lot, passees != 0, sortie);
        neuve_ = reprise_ = false;
    }
    double phase() const noexcept [[clang::nonblocking]] override { return ici_; }

private:
    double ici_ = 0;                // sa place dans le cycle, à la dernière trame
    // La place du LFO à chaque trame.
    void placer(const Lot& lot, int depart, double passees, double* x, std::int64_t* mesure, int& casse) noexcept [[clang::nonblocking]] {
        const Contexte& c = *lot.ctx;
        const int n = lot.n;
        const bool repart = neuve_ || (reprise_ && a_la_note(depart));
        const double noires = c.tempo * inv_frequence_ * (1.0 / 60);        // par trame
        const double trame = static_cast<double>(c.trame);
        std::fill_n(mesure, n, std::int64_t{0});

        if (lot.r[p_synchro_][0] >= 0.5) {
            const double cycle = CYCLES[std::clamp(static_cast<int>(lot.r[p_division_][0]), 0, static_cast<int>(std::size(CYCLES)) - 1)];
            const double pas = noires / cycle;
            if (c.lecture && !a_la_note(depart)) {
                // Calé : sa place est celle du morceau, relue à chaque lot.
                const bool a_la_mesure = depart == MESURE && cycle <= NOIRES_PAR_MESURE;
                double avant = phase_ + passees * pas;
                for (int i = 0; i < n; i++) {
                    double ici = c.noires + i * noires;
                    if (a_la_mesure) {
                        const double m = std::floor(ici / NOIRES_PAR_MESURE + 1e-12);
                        ici -= m * NOIRES_PAR_MESURE;
                        mesure[i] = static_cast<std::int64_t>(m);
                    }
                    x[i] = ici / cycle;
                    // La lecture a sauté, ou la mesure coupe un cycle : ce n'est pas la forme qui saute.
                    const double ecart = x[i] - avant;
                    if (!neuve_ && casse == n && std::fabs(ecart - std::round(ecart)) > 1e-4) casse = i;
                    avant = x[i] + pas;
                }
                phase_ = avant;
                return;
            }
            // À l'arrêt, une horloge au même tempo ; à la note, il compte ses trames depuis elle.
            if (repart) phase_ = a_la_note(depart) ? 0 : trame * pas;
            else phase_ += passees * pas;
            for (int i = 0; i < n; i++) x[i] = phase_ + i * pas;
            phase_ += n * pas;
            return;
        }

        const double* vitesse = lot.r[p_vitesse_];
        const double fois = lot.r[p_rapide_][0] >= 0.5 ? RAPIDE : 1;
        const bool a_la_mesure = depart == MESURE && c.lecture;
        if (repart) {
            phase_ = a_la_note(depart) ? 0 : trame * inv_frequence_ * (vitesse[0] * fois);
            mesure_ = AUCUNE;
        } else {
            phase_ += passees * inv_frequence_ * (vitesse[0] * fois);
        }
        for (int i = 0; i < n; i++) {
            if (a_la_mesure) {
                const double ici = c.noires + i * noires, m = std::floor(ici / NOIRES_PAR_MESURE + 1e-12);
                if (static_cast<std::int64_t>(m) != mesure_) {
                    // Une autre mesure : il repart, d'autant de cycles qu'il en a faits depuis son début.
                    mesure_ = static_cast<std::int64_t>(m);
                    phase_ = std::max(0.0, (ici - m * NOIRES_PAR_MESURE) * 60 / c.tempo * (vitesse[i] * fois));
                    if (!neuve_ && casse == n) casse = i;
                }
                mesure[i] = mesure_;
            }
            x[i] = phase_;
            phase_ += vitesse[i] * fois * inv_frequence_;
        }
    }

    void former(const Lot& lot, int forme, const Dessin* dessin, int depart, const double* x, const std::int64_t* mesure, double* v) noexcept [[clang::nonblocking]] {
        const int n = lot.n;
        double p[LOT_MAX];
        for (int i = 0; i < n; i++) p[i] = x[i] - std::floor(x[i]);
        switch (forme) {
            case TRIANGLE:
                // Il part de zéro vers le haut, comme le sinus.
                for (int i = 0; i < n; i++) v[i] = p[i] < 0.25 ? 4 * p[i] : (p[i] < 0.75 ? 2 - 4 * p[i] : 4 * p[i] - 4);
                break;
            case CARRE:
                for (int i = 0; i < n; i++) v[i] = p[i] < 0.5 ? 1 : -1;
                break;
            case SCIE:
                for (int i = 0; i < n; i++) v[i] = 2 * p[i] - 1;
                break;
            case HASARD:
                // Une valeur par cycle. Elle ne dépend que du rang du cycle : toutes les voix d'un LFO libre
                // ont la même, et le même projet rend le même fichier. À la note, chaque note a sa suite.
                for (int i = 0; i < n; i++) {
                    const double tour = std::floor(x[i]);
                    if ((i == 0 && (neuve_ || reprise_)) || tour != tour_ || mesure[i] != tour_mesure_ || depart != tour_depart_)
                        tirer(lot, depart, tour, mesure[i]);
                    v[i] = tire_;
                }
                break;
            case DESCENTE:
                for (int i = 0; i < n; i++) v[i] = 1 - 2 * p[i];
                break;
            case ESCALIER:
                for (int i = 0; i < n; i++) v[i] = std::floor(p[i] * MARCHES) * (2.0 / (MARCHES - 1)) - 1;
                break;
            case DESSIN:
                if (dessin == nullptr || dessin->nombre <= 0) std::fill_n(v, n, 0.0);       // pas encore dessiné
                else
                    for (int i = 0; i < n; i++) v[i] = 2 * dessiner(*dessin, p[i]) - 1;
                break;
            default:
                for (int i = 0; i < n; i++) v[i] = modulation::sinus_tour(p[i]);
                break;
        }
    }

    void tirer(const Lot& lot, int depart, double tour, std::int64_t mesure) noexcept [[clang::nonblocking]] {
        const std::uint64_t base = a_la_note(depart) ? graine_note_ : graine_de(lot.ctx->graine, 0x1F0u + static_cast<std::uint64_t>(lot.tranche));
        tire_ = Hasard(graine_de(base, static_cast<std::uint64_t>(static_cast<std::int64_t>(tour)) * 4 + static_cast<std::uint64_t>(rang_),
                                 static_cast<std::uint64_t>(mesure))).signe();
        tour_ = tour;
        tour_mesure_ = mesure;
        tour_depart_ = depart;
    }

    // Le dessin à cette place du cycle, de 0 à 1. Avant son premier point et après le dernier, il tient leur
    // valeur ; deux points à la même place font un saut. La courbure d'un segment : au-dessus de 0 il
    // passe au-dessus de la droite, au-dessous il se creuse (modulation::chemin, raideur 6,9 à fond).
    double dessiner(const Dessin& d, double p) noexcept [[clang::nonblocking]] {
        int s = segment_;
        if (s >= d.nombre || (s >= 0 && d.points[s].x > p) || (s + 1 < d.nombre && d.points[s + 1].x <= p)) {
            // Le dernier point à cette place ou avant elle (−1 : aucun).
            int bas = -1, haut = d.nombre;
            while (haut - bas > 1) {
                const int milieu = (bas + haut) / 2;
                if (d.points[milieu].x <= p) bas = milieu;
                else haut = milieu;
            }
            s = segment_ = bas;
        }
        if (s < 0) return d.points[0].y;
        const Dessin::Point& a = d.points[s];
        if (s + 1 >= d.nombre) return a.y;
        const Dessin::Point& b = d.points[s + 1];
        const double u = (p - a.x) / (static_cast<double>(b.x) - a.x), y = a.y, dy = static_cast<double>(b.y) - a.y;
        return y + dy * modulation::chemin(u, modulation::RAIDEUR * a.courbe * (dy < 0 ? -1 : 1));
    }

    // La montée : de rien à toute sa course depuis le début de la note.
    void monter(const Lot& lot, double passees, double* v) noexcept [[clang::nonblocking]] {
        const double* montee = lot.r[p_montee_];
        if (neuve_ || reprise_) monte_ = 0;
        if (monte_ >= 1) return;
        for (int i = 0; i < lot.n; i++) {
            const double trames = montee[i] * 0.001 * lot.ctx->frequence;
            monte_ = trames > 1 ? std::min(1.0, monte_ + (1 + (i == 0 ? passees : 0)) / trames) : 1;
            v[i] *= monte_;
        }
    }

    // Un saut qui n'est pas de sa forme (la note reprise, la lecture déplacée, une autre forme choisie) :
    // il part de la valeur d'avant et rejoint la nouvelle.
    void rattraper(int n, bool trou, int casse, double* v) noexcept [[clang::nonblocking]] {
        if (neuve_ || trou) reste_ = 0;
        else if (casse < n || reste_ > 0) {
            for (int i = 0; i < n; i++) {
                if (i == casse) {
                    ecart_ = (i == 0 ? derniere_ : v[i - 1]) - v[i];
                    reste_ = rattrapage_;
                }
                if (reste_ > 0) v[i] += ecart_ * modulation::doux(static_cast<double>(reste_--) / rattrapage_);
            }
        }
        derniere_ = v[n - 1];
    }

    void lisser(const Lot& lot, bool trou, double* v) noexcept [[clang::nonblocking]] {
        const double* lissage = lot.r[p_lissage_];
        if (neuve_ || trou) lisse_.poser(v[0]);
        if (lissage[0] <= 0 && lissage[lot.n - 1] <= 0) {
            lisse_.poser(v[lot.n - 1]);
            return;
        }
        for (int i = 0; i < lot.n; i++) {
            if (lissage[i] != lissage_vu_) {
                lissage_vu_ = lissage[i];
                part_ = modulation::Lisseur::part(lissage[i] * 0.001 * lot.ctx->frequence);
            }
            v[i] = lisse_.passer(v[i], part_);
        }
    }

    int rang_;
    int p_forme_, p_vitesse_, p_synchro_, p_division_, p_depart_, p_montee_, p_phase_, p_lissage_, p_rapide_;
    double inv_frequence_ = 1.0 / 48000;
    int rattrapage_ = 240;
    bool neuve_ = true, reprise_ = false;
    std::uint64_t graine_note_ = 0;
    std::uint64_t attendue_ = 0;            // la trame du lot qui devrait suivre
    double phase_ = 0;                      // en cycles, tours entiers compris
    std::int64_t mesure_ = AUCUNE;               // celle où il est reparti (départ à la mesure, en Hz)
    int forme_vue_ = SINUS, depart_vu_ = LIBRE;
    const Dessin* dessin_vu_ = nullptr;     // comparé seulement, jamais lu : il a pu être libéré
    int segment_ = -1;
    double tire_ = 0, tour_ = 0;            // le hasard : la valeur du cycle, et lequel
    std::int64_t tour_mesure_ = 0;
    int tour_depart_ = LIBRE;
    double monte_ = 0;
    double derniere_ = 0, ecart_ = 0;
    int reste_ = 0;
    modulation::Lisseur lisse_;
    double lissage_vu_ = -1, part_ = 1;
};

std::unique_ptr<SourceModulation> faire(std::uint8_t numero) { return std::make_unique<Lfo>(numero); }

const fabrique::Inscription un(fabrique::VRAI, reg::source::lfo1, fabrique::Niveau::voix, faire);
const fabrique::Inscription deux(fabrique::VRAI, reg::source::lfo2, fabrique::Niveau::voix, faire);
const fabrique::Inscription trois(fabrique::VRAI, reg::source::lfo3, fabrique::Niveau::voix, faire);
const fabrique::Inscription quatre(fabrique::VRAI, reg::source::lfo4, fabrique::Niveau::voix, faire);

}  // namespace

}  // namespace atelier::voix
