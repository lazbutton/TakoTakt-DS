// TakoTakt Atelier : un morceau entier joué hors ligne, bloc par bloc (voir morceau.h).
#include "mesures/morceau.h"

#include <algorithm>
#include <array>
#include <cstdlib>
#include <ctime>
#include <fstream>
#include <iterator>
#include <utility>

#include "essai.h"
#include "outils/lecture.h"
#include "protocole_gen.h"
#include "registre_gen.h"

namespace atelier::banc {

namespace {

namespace id = reg::id;
const std::string VECTEURS = ATELIER_VECTEURS;

std::string dossier_des_sons() {
    const char* dit = std::getenv("SONS_DOSSIER");
    return dit != nullptr ? dit : VECTEURS + "/../../sons";
}

double temps_du_fil() { return static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) * 1e-9; }

// Les effets qui complètent une piste, des quatre familles, dans l'ordre où on les prend.
constexpr std::array<const char*, 16> EN_PLUS = {"compresseur", "egaliseur", "saturation", "chorus",  "echo",   "phaser",  "reverbe", "limiteur",
                                                 "distorsion",  "flanger",   "filtre",     "largeur", "exciteur", "tremolo", "pli",     "rotatif"};

}  // namespace

lien::ProjetDit la_demo_cote_atelier() {
    lien::ProjetDit p = lien::ProjetDit::depuis_ds(essais::octets_de(VECTEURS + "/import/demo.sds"));
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) p.noter(msg::Reglage{t, 0, id::piste_cote, 1});
    return p;
}

void poser_le_son(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete) {
    std::ifstream f(dossier_des_sons() + "/" + son + ".json");
    const std::string texte((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    outils::Son s;
    std::string pourquoi;
    if (!outils::lire_son(texte, s, pourquoi)) {
        essais::echec(__FILE__, __LINE__, son + " : " + pourquoi);
        return;
    }
    for (std::size_t e = 0; e < s.effets.size(); e++) {
        if (s.effets[e].sorte == 0) continue;
        p.noter(msg::Effet{tranche, static_cast<std::uint8_t>(e), s.effets[e].sorte});
        for (const outils::Valeur& v : s.effets[e].reglages) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(e), v.id, v.valeur});
    }
    for (std::size_t k = 0; k < s.fils.size(); k++) {
        if (s.fils[k].source == 255) continue;
        p.noter(msg::Fil{tranche, static_cast<std::uint16_t>(k), s.fils[k].source, s.fils[k].cible_rang, s.fils[k].cible});
        for (const outils::Valeur& v : s.fils[k].reglages) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(k), v.id, v.valeur});
    }
    for (const outils::Valeur& v : s.reglages) p.noter(msg::Reglage{tranche, 0, v.id, v.valeur});
    // Un kit : les réglages de ses fûts.
    for (std::size_t k = 0; k < s.futs.size(); k++)
        for (const outils::Valeur& v : s.futs[k]) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(k), v.id, v.valeur});
    for (std::size_t k = 0; k < s.macros.size(); k++)
        for (const outils::Valeur& v : s.macros[k].reglages) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(k), v.id, v.valeur});
    for (const outils::Valeur& v : s.tranche) p.noter(msg::Reglage{tranche, 0, v.id, v.valeur});
    if (complete) remplir_d_effets(p, tranche, &s);
}

void remplir_d_effets(lien::ProjetDit& p, std::uint8_t tranche, const outils::Son* deja) {
    std::array<std::uint8_t, EMPLACEMENTS> pris{};
    if (deja != nullptr)
        for (std::size_t e = 0; e < deja->effets.size() && e < pris.size(); e++) pris[e] = deja->effets[e].sorte;
    // Chaque piste commence ailleurs dans la liste : les seize effets servent tous.
    std::size_t suivant = 3 * static_cast<std::size_t>(tranche);
    for (std::size_t e = 0; e < pris.size(); e++) {
        if (pris[e] != 0) continue;
        for (std::size_t essai = 0; essai < EN_PLUS.size(); essai++) {
            const std::uint8_t sorte = outils::module_nomme(EN_PLUS[suivant++ % EN_PLUS.size()]);
            if (sorte == 0 || std::find(pris.begin(), pris.end(), sorte) != pris.end()) continue;
            pris[e] = sorte;
            p.noter(msg::Effet{tranche, static_cast<std::uint8_t>(e), sorte});
            break;
        }
    }
}

lien::ProjetDit la_demo_poussee() {
    lien::ProjetDit p = la_demo_cote_atelier();
    // La basse, les accords, l'arpège, la mélodie : les sons poussés les plus proches de ceux de la démo.
    poser_le_son(p, 0, "basses/reese_pousse");
    poser_le_son(p, 1, "nappes/super_scie_pousse");
    poser_le_son(p, 2, "claviers/pluck_pousse");
    poser_le_son(p, 3, "solos/flute_pousse");
    remplir_d_effets(p, PISTE_BATTERIE);
    p.noter(msg::Effet{RETOUR_ECHO, 0, outils::module_nomme("echo")});
    p.noter(msg::Effet{RETOUR_REVERBE, 0, outils::module_nomme("reverbe")});
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) {
        p.noter(msg::Reglage{t, 0, id::tranche_envoi_echo, 20});
        p.noter(msg::Reglage{t, 0, id::tranche_envoi_reverbe, 20});
        // Huit effets à la file montent le niveau : chaque piste baissée, le limiteur du général travaille sans écraser.
        p.noter(msg::Reglage{t, 0, id::tranche_volume, -12});
    }
    return p;
}

void poser_un_motif(lien::ProjetDit& p, std::uint8_t tranche, sequence::Sens sens, int octaves, int division, int depuis, int tous_les) {
    p.noter(msg::Reglage{tranche, 0, id::motif_sens, static_cast<double>(sens)});
    p.noter(msg::Reglage{tranche, 0, id::motif_octaves, static_cast<double>(octaves)});
    p.noter(msg::Reglage{tranche, 0, id::motif_division, static_cast<double>(division)});
    for (int k = depuis; k < 16; k += tous_les) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(k), id::pas_actif, 1});
}

void poser_un_kit(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete) {
    if (tranche != PISTE_BATTERIE) p.noter(msg::Reglage{tranche, 0, id::piste_sorte, 1});
    poser_le_son(p, tranche, son, complete);
    p.noter(msg::Reglage{tranche, 0, id::motif_longueur, 16});
    for (int f = 0; f < FUTS; f++)
        for (int k = 0; k < 64; k++) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(f * 64 + k), id::frappe_actif, k < 16 && k % 2 == f % 2 ? 1.0 : 0.0});
}

lien::ProjetDit la_demo_poussee_a_huit(int kits) {
    constexpr int CROCHE = 1, DOUBLE_CROCHE = 3;
    lien::ProjetDit p = la_demo_poussee();
    if (kits > 1) poser_un_kit(p, 8, "kits/neon");
    else poser_le_son(p, 8, "basses/basse_acide_pousse");
    poser_le_son(p, 9, "claviers/stab_quinte_pousse");
    poser_le_son(p, 10, "cloches/verre_pousse");
    if (kits < 2) poser_un_motif(p, 8, sequence::Sens::joue, 1, DOUBLE_CROCHE, 0, 1);
    poser_un_motif(p, 9, sequence::Sens::accord, 1, DOUBLE_CROCHE, 2, 4);
    poser_un_motif(p, 10, sequence::Sens::descend, 2, CROCHE, 0, 1);
    for (std::uint8_t t = PISTE_DE_PLUS; t < TRANCHES; t++) {
        p.noter(msg::Reglage{t, 0, id::tranche_envoi_echo, 20});
        p.noter(msg::Reglage{t, 0, id::tranche_envoi_reverbe, 20});
        p.noter(msg::Reglage{t, 0, id::tranche_volume, -12});
    }
    return p;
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
