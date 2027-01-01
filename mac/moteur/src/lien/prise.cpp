// TakoTakt Atelier : une prise de ce qui entre (voir prise.h).
#include "lien/prise.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <utility>
#include <vector>

#include "materiel/ancre.h"
#include "noyau/bloc.h"

namespace atelier::lien {

namespace {

constexpr std::size_t z(int i) noexcept { return static_cast<std::size_t>(i); }

// Relire à une autre cadence : un sinus cardinal sur 96 trames, fenêtre de Kaiser. Plat jusqu'à 20 kHz à 44,1 kHz, −100 dB à côté.
constexpr int PLACES = 1024, ZEROS = 48;
constexpr double BANDE = 0.95, KAISER = 10;
// D'un bout à l'autre de la prise : moins que cela ne se corrige pas, elle est copiée au bit près.
constexpr double JUSTE_S = 0.00025;
// Ce que le filtre lit de chaque côté, pour la moitié de la fréquence.
constexpr int BORD = 2 * ZEROS + 2;
constexpr double PLUS_COURTE_S = 0.02;
constexpr double NOIRES_PAR_MESURE = 4;
// Le premier son : on remonte à l'endroit où il sort du silence, un centième de seconde au plus.
constexpr double REMONTE_S = 0.01, SILENCE = 0.125;

double bessel(double x) {
    double s = 1, t = 1;
    for (int k = 1; k < 80; k++) {
        t *= x / (2 * k);
        s += t * t;
        if (t * t < 1e-20 * s) break;
    }
    return s;
}

}  // namespace

// ---- La prise faite

PriseFaite::PriseFaite(const materiel::Ruban& ruban, double debut, double pas, double secondes, msg::EntreePrise annonce) : annonce_(std::move(annonce)) {
    double frequence = ruban.frequence();
    const int canaux = ruban.canaux();
    const double ecart = std::fabs(pas - 1) * secondes;
    if (secondes * frequence * canaux * 3 > POIDS) {
        frequence /= 2;
        pas_ = 2 * pas;
    } else if (ecart >= JUSTE_S) {
        pas_ = pas;
    }
    annonce_.frequence = static_cast<std::uint32_t>(std::lround(frequence));
    annonce_.trames = static_cast<std::uint32_t>(std::max(std::lround(secondes * frequence), 1L));
    // Copiée : à la trame la plus proche.
    if (pas_ == 1) debut = std::floor(debut + 0.5);

    const auto premiere = static_cast<std::int64_t>(std::floor(debut)) - BORD;
    const auto longueur = static_cast<std::int64_t>(std::ceil(annonce_.trames * pas_)) + 2 * BORD + 1;
    const auto la = static_cast<std::int64_t>(ruban.premiere()), ecrites = static_cast<std::int64_t>(ruban.ecrites());
    bool deux = false;
    for (int c = 0; c < canaux; c++) {
        cotes_[c].assign(static_cast<std::size_t>(longueur), 0);
        // Avant l'ouverture de l'entrée, ou après sa fermeture : du silence.
        for (std::int64_t i = std::max<std::int64_t>(la - premiere, 0); i < longueur && premiere + i < ecrites; i++)
            cotes_[c][static_cast<std::size_t>(i)] = ruban.lire(c, static_cast<std::uint64_t>(premiere + i));
    }
    debut_ = debut - static_cast<double>(premiere);
    if (canaux == 2) deux = cotes_[0] != cotes_[1];
    annonce_.canaux = deux ? 2 : 1;
    double crete = 0;
    for (int c = 0; c < annonce_.canaux; c++)
        for (std::int64_t i = BORD; i < longueur - BORD; i++) crete = std::max(crete, static_cast<double>(std::fabs(cotes_[c][static_cast<std::size_t>(i)])));
    annonce_.crete = static_cast<float>(crete);
    if (pas_ == 1) return;

    const double serre = std::max(pas_, 1.0), bande = BANDE / serre;
    moitie_ = static_cast<int>(std::ceil(ZEROS * std::min(serre, 2.0)));
    filtre_.resize(z((PLACES + 1) * 2 * moitie_));
    for (int p = 0; p <= PLACES; p++) {
        double* w = &filtre_[z(p * 2 * moitie_)];
        double somme = 0;
        for (int j = 0; j < 2 * moitie_; j++) {
            const double x = j - (moitie_ - 1) - static_cast<double>(p) / PLACES, u = x / moitie_;
            const double sinc = x == 0 ? 1 : std::sin(std::numbers::pi * bande * x) / (std::numbers::pi * bande * x);
            w[j] = std::fabs(u) >= 1 ? 0 : bande * sinc * bessel(KAISER * std::sqrt(1 - u * u)) / bessel(KAISER);
            somme += w[j];
        }
        for (int j = 0; j < 2 * moitie_; j++) w[j] /= somme;
    }
}

double PriseFaite::lire(int cote, double ou) const {
    const std::vector<float>& x = cotes_[cote];
    if (filtre_.empty()) return static_cast<double>(x[static_cast<std::size_t>(ou)]);
    const double entier = std::floor(ou), p = (ou - entier) * PLACES, pe = std::floor(p), part = p - pe;
    const double* w = &filtre_[static_cast<std::size_t>(pe) * z(2 * moitie_)];
    const float* s = &x[static_cast<std::size_t>(entier) - z(moitie_ - 1)];
    double y = 0;
    for (int j = 0; j < 2 * moitie_; j++) y += static_cast<double>(s[j]) * (w[j] + part * (w[j + 2 * moitie_] - w[j]));
    return y;
}

bool PriseFaite::suivant(msg::EntreePriseSon& m) {
    if (trame_ >= annonce_.trames) return false;
    const std::uint32_t par_trame = 3u * annonce_.canaux, n = std::min(static_cast<std::uint32_t>(MORCEAU) / par_trame, annonce_.trames - trame_);
    m.jeton = annonce_.jeton;
    m.octets.octets.resize(static_cast<std::size_t>(n) * par_trame);
    std::uint8_t* o = m.octets.octets.data();
    for (std::uint32_t i = trame_; i < trame_ + n; i++)
        for (int c = 0; c < annonce_.canaux; c++) {
            const double y = std::clamp(lire(c, debut_ + i * pas_), -1.0, 1.0);
            const auto v = static_cast<std::uint32_t>(static_cast<std::int32_t>(std::min(std::lround(y * 8388608), 8388607L)));
            *o++ = static_cast<std::uint8_t>(v & 0xFF);
            *o++ = static_cast<std::uint8_t>(v >> 8 & 0xFF);
            *o++ = static_cast<std::uint8_t>(v >> 16 & 0xFF);
        }
    trame_ += n;
    return true;
}

// ---- Une prise qui se fait

Prise::Prise(const msg::EntreePrendre& demande, const materiel::Ruban& ruban, double retard, const live::Reperes& reperes, double tempo, double maintenant)
    : demande_(demande),
      ruban_(ruban),
      retard_(retard),
      reperes_(reperes),
      s_par_top_(materiel::secondes_par_top()),
      geste_(maintenant),
      epoque_(reperes.epoque()),
      cherchee_(ruban.ecrites()),
      tempo_(tempo > 0 ? tempo : 120),
      serie_(ruban.serie()) {
    if (demande_.mesures != 1 && demande_.mesures != 2 && demande_.mesures != 4 && demande_.mesures != 8) demande_.mesures = 0;
    if (!std::isfinite(demande_.seuil)) demande_.seuil = -36;
    if (demande_.depart != static_cast<std::uint8_t>(Depart::premier_son) && demande_.depart != static_cast<std::uint8_t>(Depart::barre)) partir(maintenant);
}

// La trame du ruban qui est entrée par le micro à cette heure.
double Prise::trame_du_ruban(double heure) const {
    materiel::Droite d;
    const double dans_la_carte = heure + retard_;
    const auto points = ruban_.points();
    if (!materiel::tracer(points, dans_la_carte, ruban_.frequence(), d)) return static_cast<double>(ruban_.ecrites());
    return d.trame_a(dans_la_carte);
}

// Elle commence par ce qu'on entendait à cette heure.
void Prise::partir(double heure) {
    etat_ = Etat::enregistre;
    debut_ = heure;
    reste_ = -1;
    // Le tempo et la place du morceau, à ce moment-là.
    const double f = reperes_.frequence();
    const auto points = reperes_.points(s_par_top_);
    const auto series = reperes_.series();
    epoque_ = reperes_.epoque();
    materiel::Droite d;
    if (materiel::tracer(points, heure, f, d)) {
        const double ici = d.trame_a(heure);
        for (auto s = series.rbegin(); s != series.rend(); ++s) {
            if (s->trame > ici + 2 * TOUR) continue;
            if (s->joue) {
                tempo_ = s->tempo;
                noire_ = std::max(s->noires_a(ici, f), 0.0);
            }
            break;
        }
    }
    mesures_ = demande_.mesures;
    const double mesure = NOIRES_PAR_MESURE * 60 / tempo_;
    while (mesures_ > 1 && mesures_ * mesure > materiel::Ruban::PRISE_S) mesures_ /= 2;
    if (mesures_ > 0) fin_ = debut_ + mesures_ * mesure;
}

// La barre qui vient, telle qu'on l'entend. Le morceau part, saute ou change de tempo avant elle : elle se recalcule.
void Prise::chercher_la_barre(double maintenant) {
    reste_ = -1;
    epoque_ = reperes_.epoque();
    const auto series = reperes_.series();
    if (series.empty() || !series.back().joue) return;
    const double f = reperes_.frequence();
    materiel::Droite d;
    const auto points = reperes_.points(s_par_top_);
    if (!materiel::tracer(points, maintenant, f, d)) return;
    const live::Reperes::Serie& s = series.back();
    const double par_noire = 60 / s.tempo;
    // D'où l'on cherche : le doigt, un peu avant ; ou le début de la série, si elle est venue après lui. Le premier tour d'un départ
    // a déjà un peu avancé (deux tours au plus).
    const double du_doigt = s.noires_a(d.trame_a(geste_), f) - DOIGT_S / par_noire;
    const double du_depart = s.noires - 2.0 * TOUR / (par_noire * f);
    const double barre = std::ceil(std::max(du_doigt, du_depart) / NOIRES_PAR_MESURE - 1e-9) * NOIRES_PAR_MESURE;
    const double quand = d.seconde_a(s.trame_a(barre, f));
    if (quand > maintenant) {
        reste_ = (quand - maintenant) / par_noire;
        return;
    }
    partir(quand);
    noire_ = barre + 0.0;       // la première barre : 0, et pas −0
}

void Prise::chercher_le_son() {
    const std::uint64_t ecrites = ruban_.ecrites();
    const auto seuil = static_cast<float>(std::pow(10.0, std::clamp(static_cast<double>(demande_.seuil), -90.0, 0.0) / 20));
    const auto fort = [&](std::uint64_t t, float s) { return std::fabs(ruban_.lire(0, t)) >= s || (ruban_.canaux() == 2 && std::fabs(ruban_.lire(1, t)) >= s); };
    for (cherchee_ = std::max(cherchee_, ruban_.premiere()); cherchee_ < ecrites; cherchee_++) {
        if (!fort(cherchee_, seuil)) continue;
        // D'où il monte : la dernière fois qu'il était à un huitième du seuil.
        const std::uint64_t loin = cherchee_ - std::min(cherchee_, static_cast<std::uint64_t>(REMONTE_S * ruban_.frequence()));
        std::uint64_t t = cherchee_;
        while (t > loin && fort(t - 1, static_cast<float>(SILENCE) * seuil)) t--;
        materiel::Droite d;
        const auto points = ruban_.points();
        // Autour de maintenant d'abord, puis autour de lui : l'heure de sa trame.
        if (!materiel::tracer(points, geste_, ruban_.frequence(), d)) return;
        materiel::tracer(points, d.seconde_a(static_cast<double>(t)), ruban_.frequence(), d);
        partir(d.seconde_a(static_cast<double>(t)) - retard_);
        return;
    }
}

void Prise::arreter(double maintenant) {
    if (etat_ == Etat::attend) {
        // Un son a pu arriver depuis la dernière ronde ; une barre, non : elle se serait dite.
        etat_ = Etat::aucune;
        return;
    }
    if (etat_ != Etat::enregistre) return;
    double fin = maintenant;
    int mesures = 0;
    if (demande_.mesures == 0 && demande_.depart == static_cast<std::uint8_t>(Depart::barre)) {
        // À la barre la plus proche, si le doigt n'en est pas loin : la boucle tourne.
        const double mesure = NOIRES_PAR_MESURE * 60 / tempo_, n = std::round((maintenant - debut_) / mesure);
        if (n >= 1 && std::fabs(debut_ + n * mesure - maintenant) <= DOIGT_S) {
            fin = debut_ + n * mesure;
            mesures = static_cast<int>(std::min(n, 255.0));
        }
    }
    if (fin_ > 0 && fin_ <= fin) return;        // elle finissait déjà
    fin_ = fin;
    mesures_ = mesures;
    if (fin_ - debut_ < PLUS_COURTE_S) etat_ = Etat::aucune;
}

void Prise::couper() {
    coupee_ = true;
    if (etat_ == Etat::attend) etat_ = Etat::aucune;
}

msg::EntreeSuite Prise::suivre(double maintenant) {
    if (etat_ == Etat::attend) {
        if (demande_.depart == static_cast<std::uint8_t>(Depart::barre)) chercher_la_barre(maintenant);
        else chercher_le_son();
    }
    const double plus_longue = debut_ + materiel::Ruban::PRISE_S;
    double faites = 0;
    if (etat_ == Etat::enregistre) {
        // Ce qu'il faut sur le ruban pour la finir, le bord du filtre compris.
        const double ecrites = static_cast<double>(ruban_.ecrites());
        const double fin = fin_ > 0 ? std::min(fin_, plus_longue) : plus_longue;
        if (ruban_.serie() != serie_) coupee_ = true;       // l'entrée s'est arrêtée longtemps : la suite n'en est plus
        faites = std::clamp(maintenant - debut_, 0.0, fin - debut_);
        if (maintenant >= fin || coupee_) {
            const double derniere = trame_du_ruban(fin) + BORD;
            if (ecrites >= derniere || coupee_) {
                if (ecrites < derniere) {
                    // Elle n'ira pas au bout : elle s'arrête à la dernière trame entrée.
                    fin_ = std::min(fin, debut_ + (ecrites - trame_du_ruban(debut_)) / ruban_.frequence());
                    mesures_ = 0;
                } else {
                    fin_ = fin;
                }
                etat_ = fin_ - debut_ < PLUS_COURTE_S ? Etat::aucune : Etat::faite;
                faites = std::max(fin_ - debut_, 0.0);
            }
        }
    }
    msg::EntreeSuite m{};
    m.jeton = demande_.jeton;
    m.etat = static_cast<std::uint8_t>(etat_);
    m.reste = static_cast<float>(reste_);
    m.secondes = static_cast<float>(faites);
    m.duree = static_cast<float>(fin_ > 0 && etat_ != Etat::attend ? fin_ - debut_ : 0);
    return m;
}

std::optional<PriseFaite> Prise::rendre() {
    if (etat_ != Etat::faite) return std::nullopt;
    // Combien de trames du ruban pour une de la prise : autant que l'entrée en compte pendant que la sortie en joue une, chacune à
    // sa fréquence. Sans sortie, ou ouverte depuis peu : ce que dit l'heure de la machine ferait foi, et c'est un.
    double pas = 1;
    const double f = reperes_.frequence(), milieu = (debut_ + fin_) / 2;
    materiel::Droite dehors, dedans;
    const auto joues = reperes_.points(s_par_top_), entres = ruban_.points();
    if (reperes_.epoque() == epoque_ && materiel::tracer(joues, milieu, f, dehors) && materiel::tracer(entres, milieu, ruban_.frequence(), dedans))
        pas = dedans.cadence / ruban_.frequence() / (dehors.cadence / f);

    msg::EntreePrise a{};
    a.jeton = demande_.jeton;
    a.mesures = static_cast<std::uint8_t>(mesures_);
    a.tempo = tempo_;
    a.noire = noire_;
    return PriseFaite(ruban_, trame_du_ruban(debut_), pas, fin_ - debut_, std::move(a));
}

}  // namespace atelier::lien
