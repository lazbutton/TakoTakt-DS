// TakoTakt Atelier : les sons du Lab d'un morceau de la DS, par les messages de l'app (son_lab, piste_son) : une piste
// joue le sien, la console aussi, l'export les emporte. Le morceau et le son : contrats/vecteurs/import/.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/projet_par_messages.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
const std::string ICI = std::string(ATELIER_VECTEURS) + "/import/";

// Ce que l'app dit de ce morceau, chaque piste de ce côté ; « sample » : la première piste lit le sien.
template <typename F>
void dire_le_morceau(F envoyer, int cote, bool sons, bool sample) {
    const std::vector<std::uint8_t> sds = octets_de(ICI + "samples.sds");
    if (sons) envoyer(msg::SonLab{"essai", {octets_de(ICI + "essai.son")}});
    dire_le_projet(sds, envoyer);
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) envoyer(msg::Reglage{t, 0, id::piste_cote, static_cast<double>(cote)});
    if (sample) envoyer(msg::PisteSon{0, "Essai", 1, 0});
}

struct Entendu {
    double crete = 0;
    std::vector<double> g;
};
// Une note de la première piste, une demi-seconde.
Entendu une_note(Regie& r) {
    r.dire(msg::Note{0, 60, 100});
    r.rendre(4);
    const std::size_t avant = r.g.size();
    r.rendre(48);
    r.dire(msg::Note{0, 60, 0});
    Entendu e;
    e.g = {r.g.begin() + static_cast<std::ptrdiff_t>(avant), r.g.end()};
    e.crete = banc::niveaux(e.g).crete_db;
    r.rendre(400);
    return e;
}
double ecart(const Entendu& a, const Entendu& b) {
    double x = 0;
    for (std::size_t i = 0; i < std::min(a.g.size(), b.g.size()); i++) x = std::max(x, std::fabs(a.g[i] - b.g[i]));
    return x;
}

banc::Son exporter(const lien::ProjetDit& p, const std::string& vers) {
    outils::Rendu quoi;
    quoi.format = outils::FormatWav::flottant32;
    quoi.mesures = 1;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(p.en_trames(), vers, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    const Wav w = lire_wav(vers);
    return {w.gauche, w.droite, static_cast<double>(w.frequence)};
}
double ecart(const banc::Son& a, const banc::Son& b) {
    double x = a.g.size() == b.g.size() ? 0 : 1;
    for (std::size_t i = 0; i < std::min(a.g.size(), b.g.size()); i++) x = std::max(x, std::fabs(a.g[i] - b.g[i]));
    return x;
}

}  // namespace

ESSAI(samples_une_piste_joue_le_sien) {
    Regie r;
    r.dire(msg::ProjetDebut{});
    dire_le_morceau([&r](const auto& m) { r.dire(m); }, 1, true, false);
    r.dire(msg::ProjetFin{});
    const Entendu sans = une_note(r);
    // La casse du nom ne compte pas ; dit en jouant, il vaut pour la note suivante.
    r.dire(msg::PisteSon{0, "ESSAI", 0, 0});
    const Entendu avec = une_note(r), encore = une_note(r);
    VERIFIER(sans.crete > -40 && avec.crete > -40 && ecart(sans, avec) > 0.01);
    VERIFIER(std::fabs(avec.crete - encore.crete) < 1);
    // Rendu à ses oscillateurs ; un nom que rien n'a dit fait de même.
    r.dire(msg::PisteSon{0, "", 0, 0});
    const Entendu rendu = une_note(r);
    r.dire(msg::PisteSon{0, "ailleurs", 0, 0});
    const Entendu inconnu = une_note(r);
    VERIFIER(std::fabs(rendu.crete - sans.crete) < 1 && std::fabs(inconnu.crete - sans.crete) < 1);
    // Changé sous une note tenue : jamais un claquement.
    r.dire(msg::Note{0, 60, 100});
    r.rendre(20);
    for (int i = 0; i < 6; i++) {
        r.dire(msg::PisteSon{0, i % 2 == 0 ? "essai" : "", 0, static_cast<std::uint8_t>(i % 3)});
        r.rendre(3);
    }
    VERIFIER(!r.bloquee && r.decrochages() == 0);
}

ESSAI(samples_un_fichier_abime_se_dit) {
    Regie r;
    std::vector<msg::Erreur> erreurs;
    r.noter_les(erreurs);
    std::vector<std::uint8_t> casse = octets_de(ICI + "essai.son");
    casse[casse.size() / 2] ^= 1;
    r.dire(msg::SonLab{"essai", {casse}});
    r.dire(msg::PisteSon{0, "essai", 0, 0});
    r.dire(msg::PisteSon{200, "essai", 7, 9});
    r.rendre(4);
    // Le son illisible, puis la piste qui n'en est pas une.
    VERIFIER(erreurs.size() == 2 && erreurs[0].code == msg::erreur::son_lab && erreurs[1].code == msg::erreur::adresse);
}

ESSAI(samples_l_export_les_emporte) {
    Dossier d;
    auto dit = [](int cote, bool sons, bool sample) {
        lien::ProjetDit p;
        dire_le_morceau([&p](const auto& m) { p.noter(m); }, cote, sons, sample);
        return p;
    };
    // Du côté de l'Atelier, la voix le lit ; du côté de la DS, la console. Sans lui, chacune joue ses oscillateurs.
    const banc::Son ici = exporter(dit(1, true, true), d / "ici.wav"), sans = exporter(dit(1, true, false), d / "sans.wav");
    const banc::Son console = exporter(dit(0, true, false), d / "console.wav"), nue = exporter(dit(0, false, false), d / "nue.wav");
    for (const banc::Son* s : {&ici, &sans, &console, &nue}) VERIFIER(banc::niveaux(s->g).crete_db > -40);
    VERIFIER(ecart(ici, sans) > 0.01 && ecart(console, nue) > 0.01);
    VERIFIER(ecart(ici, exporter(dit(1, true, true), d / "encore.wav")) == 0);
}
