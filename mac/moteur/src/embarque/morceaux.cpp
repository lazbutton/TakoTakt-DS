// TakoTakt Atelier : les morceaux qui mesurent la charge (voir morceaux.h).
#include "embarque/morceaux.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <numbers>
#include <utility>

#include "noyau/bloc.h"
#include "noyau/outils.h"
#include "protocole_gen.h"
#include "registre_gen.h"

namespace atelier::morceaux {

namespace {

namespace id = reg::id;

// Les effets qui complètent une piste, des quatre familles, dans l'ordre où on les prend.
constexpr std::array<const char*, 16> EN_PLUS = {"compresseur", "egaliseur", "saturation", "chorus",  "echo",   "phaser",  "reverbe", "limiteur",
                                                 "distorsion",  "flanger",   "filtre",     "largeur", "exciteur", "tremolo", "pli",     "rotatif"};

}  // namespace

lien::ProjetDit la_demo(const Sources& de) {
    lien::ProjetDit p = lien::ProjetDit::depuis_ds(de.demo);
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) p.noter(msg::Reglage{t, 0, id::piste_cote, 1});
    return p;
}

void poser_le_son(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete, const Sources& de) {
    const std::string texte = de.son(son);
    outils::Son s;
    std::string pourquoi;
    if (!outils::lire_son(texte, s, pourquoi)) {
        if (de.rate) de.rate(son + " : " + pourquoi);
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

lien::ProjetDit la_demo_poussee(const Sources& de) {
    lien::ProjetDit p = la_demo(de);
    // La basse, les accords, l'arpège, la mélodie : les sons poussés les plus proches de ceux de la démo.
    poser_le_son(p, 0, "basses/reese_pousse", true, de);
    poser_le_son(p, 1, "nappes/super_scie_pousse", true, de);
    poser_le_son(p, 2, "claviers/pluck_pousse", true, de);
    poser_le_son(p, 3, "solos/flute_pousse", true, de);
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

void poser_un_kit(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete, const Sources& de) {
    if (tranche != PISTE_BATTERIE) p.noter(msg::Reglage{tranche, 0, id::piste_sorte, 1});
    poser_le_son(p, tranche, son, complete, de);
    p.noter(msg::Reglage{tranche, 0, id::motif_longueur, 16});
    for (int f = 0; f < FUTS; f++)
        for (int k = 0; k < 64; k++) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(f * 64 + k), id::frappe_actif, k < 16 && k % 2 == f % 2 ? 1.0 : 0.0});
}

void poser_une_boucle(lien::ProjetDit& p, std::uint8_t tranche, bool complete) {
    // Une noire à 100 : plus longue qu'il ne faut au morceau, chaque tranche se fait couper par la suivante, comme une boucle
    // jouée plus vite qu'on ne l'a prise. Du bruit et trois notes, toujours les mêmes.
    constexpr std::uint32_t FREQUENCE = 48000;
    constexpr std::size_t TRAMES = FREQUENCE * 6 / 10;
    if (tranche != PISTE_BATTERIE) p.noter(msg::Reglage{tranche, 0, id::piste_sorte, 1});
    p.noter(msg::Reglage{tranche, 0, id::motif_longueur, 32});
    Hasard hasard(511);
    for (std::uint8_t f = 0; f < FUTS; f++) {
        msg::FutEchantillon e{tranche, f, "Loop", FREQUENCE, 2, {}};
        e.octets.octets.reserve(4 * TRAMES);
        for (std::size_t i = 0; i < TRAMES; i++) {
            const double t = static_cast<double>(i) / FREQUENCE, eteint = std::exp(-6 * t);
            for (int cote = 0; cote < 2; cote++) {
                const double y = 0.3 * std::sin(2 * std::numbers::pi * 55 * (1 + f % 3) * t) + 0.2 * std::sin(2 * std::numbers::pi * (440 + 110 * f + 3 * cote) * t) + 0.3 * eteint * hasard.signe();
                const auto v = static_cast<std::uint16_t>(static_cast<std::int16_t>(std::lround(24000 * y)));
                e.octets.octets.push_back(static_cast<std::uint8_t>(v & 0xFF));
                e.octets.octets.push_back(static_cast<std::uint8_t>(v >> 8));
            }
        }
        p.noter(e);
        p.noter(msg::Reglage{tranche, f, id::fut_echantillon_actif, 1});
        p.noter(msg::Reglage{tranche, f, id::fut_groupe, 1});
        for (int k = 0; k < 64; k++) p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(f * 64 + k), id::frappe_actif, k == 4 * f ? 1.0 : 0.0});
        p.noter(msg::Reglage{tranche, static_cast<std::uint16_t>(f * 64 + 4 * f), id::frappe_velocite, 127});
    }
    if (complete) remplir_d_effets(p, tranche);
}

std::vector<msg::Message> les_gestes(bool visent) {
    namespace geste = reg::geste;
    std::vector<msg::Message> l;
    int k = 0;
    for (const std::uint8_t g : {geste::filtre, geste::echo, geste::reverbe, geste::distorsion, geste::gel, geste::hachoir, geste::bits, geste::flanger, geste::grains, geste::infini}) {
        if (visent) l.push_back(msg::LiveViser{g, static_cast<std::uint8_t>(0b111 << (k++ % 6))});
        l.push_back(msg::LiveDose{g, 1});
    }
    return l;
}

lien::ProjetDit la_demo_poussee_a_huit(const Sources& de, int kits) {
    constexpr int CROCHE = 1, DOUBLE_CROCHE = 3;
    lien::ProjetDit p = la_demo_poussee(de);
    if (kits > 1) poser_un_kit(p, 8, "kits/neon", true, de);
    else poser_le_son(p, 8, "basses/basse_acide_pousse", true, de);
    poser_le_son(p, 9, "claviers/stab_quinte_pousse", true, de);
    poser_le_son(p, 10, "cloches/verre_pousse", true, de);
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

lien::ProjetDit la_demo_a_grains(const Sources& de) {
    lien::ProjetDit p = la_demo_poussee_a_huit(de);
    p.noter(msg::SonLab{"essai", {de.lab}});
    // La piste des accords est déjà une nappe ; le stab de la piste 9 en devient une, sans quoi ses nuages mourraient aussitôt.
    poser_le_son(p, 9, "nappes/super_scie_pousse", true, de);
    for (const std::uint8_t t : {std::uint8_t{1}, std::uint8_t{9}}) {
        p.noter(msg::PisteSon{t, "essai", 1, 0});
        // La nappe d'essais/voix/oscillateurs/nuage.cpp.
        for (const auto& [quoi, v] : {std::pair{id::nuage_lecture, 1.0}, std::pair{id::nuage_taille, 417.0}, std::pair{id::nuage_densite, 21.0},
                                      std::pair{id::nuage_couches, 1.0}, std::pair{id::nuage_vitesse, 20.0}, std::pair{id::nuage_ecart_place, 75.0},
                                      std::pair{id::nuage_ecart_pan, 70.0}})
            p.noter(msg::Reglage{t, 0, quoi, v});
    }
    return p;
}

}  // namespace atelier::morceaux
