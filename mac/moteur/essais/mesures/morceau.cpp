// TakoTakt Atelier : un morceau entier joué hors ligne, bloc par bloc (voir morceau.h).
#include "mesures/morceau.h"

#include <algorithm>
#include <cstdlib>
#include <ctime>
#include <fstream>
#include <iterator>
#include <utility>

#include "embarque/morceaux.h"
#include "essai.h"
#include "outils/lecture.h"
#include "protocole_gen.h"
#include "registre_gen.h"

namespace atelier::banc {

namespace {

const std::string VECTEURS = ATELIER_VECTEURS;

std::string dossier_des_sons() {
    const char* dit = std::getenv("SONS_DOSSIER");
    return dit != nullptr ? dit : VECTEURS + "/../../sons";
}

// Lus sur le disque : ceux que le banc du téléphone porte en lui (src/embarque/morceaux.h).
const morceaux::Sources& du_disque() {
    static const morceaux::Sources s{essais::octets_de(VECTEURS + "/import/demo.sds"),
                                     [](const std::string& nom) {
                                         std::ifstream f(dossier_des_sons() + "/" + nom + ".json");
                                         return std::string((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
                                     },
                                     [](const std::string& pourquoi) { essais::echec(__FILE__, __LINE__, pourquoi); },
                                     essais::octets_de(VECTEURS + "/import/essai.son")};
    return s;
}

double temps_du_fil() { return static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) * 1e-9; }

}  // namespace

lien::ProjetDit la_demo_cote_atelier() { return morceaux::la_demo(du_disque()); }
void poser_le_son(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete) { morceaux::poser_le_son(p, tranche, son, complete, du_disque()); }
void remplir_d_effets(lien::ProjetDit& p, std::uint8_t tranche, const outils::Son* deja) { morceaux::remplir_d_effets(p, tranche, deja); }
lien::ProjetDit la_demo_poussee() { return morceaux::la_demo_poussee(du_disque()); }
lien::ProjetDit la_demo_poussee_a_huit(int kits) { return morceaux::la_demo_poussee_a_huit(du_disque(), kits); }
void poser_un_kit(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete) { morceaux::poser_un_kit(p, tranche, son, complete, du_disque()); }
void poser_un_motif(lien::ProjetDit& p, std::uint8_t tranche, sequence::Sens sens, int octaves, int division, int depuis, int tous_les) {
    morceaux::poser_un_motif(p, tranche, sens, octaves, division, depuis, tous_les);
}

MorceauJoue::MorceauJoue(const lien::ProjetDit& projet, double frequence, int fils, std::uint64_t graine, bool live)
    : atelier_(std::make_unique<Atelier>(OptionsAtelier{frequence, fils, graine, true, false, live})), frequence_(frequence) {
    conducteur_.frequence(frequence);
    atelier_->mener(&conducteur_);
    lien::ProjetLu lu;
    if (!lien::relire(projet.en_trames(), *atelier_, lu)) essais::echec(__FILE__, __LINE__, "le projet ne se relit pas");
    conducteur_.charger(std::move(lu.morceau));
    // Aucun fil du son ne tourne encore : tout se prend ici.
    atelier_->a_l_arret();
    conducteur_.a_l_arret();
    rendre(64.0 * TOUR / frequence, TOUR);
}

void MorceauJoue::lire() { conducteur_.envoyer({.quoi = sequence::Commande::Quoi::lire}); }
void MorceauJoue::arreter() { conducteur_.envoyer({.quoi = sequence::Commande::Quoi::arreter}); }

namespace {

CoutDesBlocs resumer(TempsDesBlocs temps, int bloc, double frequence) {
    CoutDesBlocs c;
    for (double t : temps) c.calcul += t;
    c.secondes = static_cast<double>(temps.size()) * bloc / frequence;
    if (temps.empty()) return c;
    std::sort(temps.begin(), temps.end());
    const double duree = bloc / frequence;
    c.pire = temps.back() / duree;
    c.centieme = temps[std::min(temps.size() - 1, temps.size() * 99 / 100)] / duree;
    return c;
}

}  // namespace

CoutDesBlocs au_plus_court(int passages, int bloc, double frequence, const std::function<TempsDesBlocs()>& un_passage) {
    TempsDesBlocs mieux;
    for (int p = 0; p < passages; p++) {
        const TempsDesBlocs t = un_passage();
        if (mieux.empty()) mieux = t;
        for (std::size_t i = 0; i < std::min(mieux.size(), t.size()); i++) mieux[i] = std::min(mieux[i], t[i]);
    }
    return resumer(std::move(mieux), bloc, frequence);
}

CoutDesBlocs MorceauJoue::rendre(double secondes, int bloc, std::vector<double>* g, std::vector<double>* d, TempsDesBlocs* note) {
    const auto n = static_cast<std::size_t>(bloc);
    const auto blocs = static_cast<std::size_t>(secondes * frequence_ / bloc + 0.5);
    std::vector<double> bg(n), bd(n), temps;
    temps.reserve(blocs);
    for (std::size_t b = 0; b < blocs; b++) {
        const double debut = temps_du_fil();
        atelier_->rendre(bg.data(), bd.data(), n);
        temps.push_back(temps_du_fil() - debut);
        if (g != nullptr) g->insert(g->end(), bg.begin(), bg.end());
        if (d != nullptr) d->insert(d->end(), bd.begin(), bd.end());
        // Ce que liraient la console et les écrans : à vider, comme le fait la ronde du moteur.
        PourLaDS pour;
        while (atelier_->vers_la_ds().tirer(pour)) {}
        Releve r;
        while (atelier_->relever(r)) dernier_ = r;
        mixage::DixiemeK dixieme;
        while (atelier_->relever_dixieme(dixieme)) {}
        sequence::PlaceDite place;
        while (conducteur_.relever(place)) {}
        if (b % 64 == 0) {
            atelier_->ramasser();
            conducteur_.ramasser();
        }
    }
    if (note != nullptr) *note = temps;
    return resumer(std::move(temps), bloc, frequence_);
}

}  // namespace atelier::banc
