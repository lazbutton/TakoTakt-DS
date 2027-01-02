// TakoTakt Atelier : un message bien formé tiré des octets du fuzz (voir lecteur.h).
#include <array>
#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <vector>

#include "ds/son_d_essai.h"
#include "fuzz/lecteur.h"
#include "impression/aac.h"
#include "noyau/bloc.h"

namespace atelier::fuzz {

namespace {

constexpr int NB_TRANCHES = TRANCHES;
constexpr std::uint8_t MORCEAU = reg::tranche::morceau;

// Une tranche où ce réglage a sa place, presque toujours.
std::uint8_t tranche_de(Lecteur& l, const reg::Reglage& r) {
    const std::uint8_t v = l.u8();
    if (v >= 240) return v;
    if (reg::adresse_valide(r, MORCEAU, 0)) return MORCEAU;
    for (int k = 0; k < NB_TRANCHES; k++) {
        const auto t = static_cast<std::uint8_t>((v + k) % NB_TRANCHES);
        if (reg::adresse_valide(r, t, 0)) return t;
    }
    return static_cast<std::uint8_t>(v % NB_TRANCHES);
}

// Une piste, presque toujours : son rang parmi les huit, puis n'importe quoi.
std::uint8_t piste_de(Lecteur& l) {
    const std::uint8_t k = l.rang8(PISTES);
    return k < PISTES ? LES_PISTES[k] : k;
}

// Combien de rangs a sa portée, essayés un à un une fois pour toutes.
std::uint16_t rang_de(Lecteur& l, const reg::Reglage& r) {
    static std::array<int, 32> rangs{};
    int& n = rangs[static_cast<std::size_t>(r.portee)];
    for (int t = 0; n == 0 && t <= int{MORCEAU}; t++)
        while (reg::adresse_valide(r, static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(n))) n++;
    return l.rang16(n > 0 ? n : 1);
}

}  // namespace

msg::Message un_message(Lecteur& l, std::span<const std::uint8_t> sds) {
    const std::uint8_t quoi = l.u8();
    // Les réglages d'abord : c'est le gros d'un projet.
    if (quoi < 90) {
        const reg::Reglage& r = l.reglage();
        const std::uint8_t t = tranche_de(l, r);
        return msg::Reglage{t, rang_de(l, r), l.u8() < 250 ? r.code : l.u16(), l.valeur(r.min, r.max)};
    }
    if (quoi < 120) {
        const reg::Reglage& r = l.reglage();
        const std::uint8_t t = tranche_de(l, r);
        // Celui d'une frappe, pour un réglage de fût hors de la batterie, et une fois sur quatre pour ce que tous partagent.
        const bool frappe = t != PISTE_BATTERIE && (r.portee == reg::Portee::fut || (r.portee != reg::Portee::son && l.u8() % 4 == 0));
        if (frappe) return msg::VerrouFrappe{t, l.rang16(2048), rang_de(l, r), r.code, l.valeur(r.min, r.max), static_cast<std::uint8_t>(l.u8() % 4)};
        return msg::Verrou{t, l.rang16(t == PISTE_BATTERIE ? 2048 : 256), rang_de(l, r), r.code, l.valeur(r.min, r.max), static_cast<std::uint8_t>(l.u8() % 4)};
    }
    if (quoi < 135) {
        msg::Reglages m;
        const reg::Reglage& premier = l.reglage();
        m.tranche = tranche_de(l, premier);
        for (int n = l.entre(0, 24); n > 0; n--) {
            const reg::Reglage& r = l.reglage();
            m.valeurs.push_back({rang_de(l, r), r.code, l.valeur(r.min, r.max)});
        }
        return m;
    }
    if (quoi < 155) return msg::Effet{l.rang8(NB_TRANCHES), l.rang8(EMPLACEMENTS), l.u8() < 240 ? reg::EFFETS[l.u8() % reg::NB_EFFETS] : l.u8()};
    if (quoi < 160) return msg::EffetDeplacer{l.rang8(NB_TRANCHES), l.rang8(EMPLACEMENTS), l.rang8(EMPLACEMENTS)};
    if (quoi < 185) {
        const reg::Reglage& r = l.reglage();
        return msg::Fil{piste_de(l), l.rang16(static_cast<int>(reg::nb::fils)), l.rang8(24), rang_de(l, r), r.code};
    }
    if (quoi < 192) {
        msg::LfoDessin m;
        m.tranche = piste_de(l);
        m.lfo = l.rang8(4);
        for (int n = l.entre(0, 70); n > 0 && !l.fini(); n--)
            m.points.push_back({static_cast<float>(l.valeur(0, 1)), static_cast<float>(l.valeur(0, 1)), static_cast<float>(l.valeur(-1, 1))});
        return m;
    }
    if (quoi < 202) return msg::Transport{static_cast<std::uint8_t>(l.u8() % 4 != 0), l.rang16(64)};
    // Une scène, ou la variation d'une seule piste (S510), parfois rendue à sa scène.
    if (quoi < 203) return msg::Scene{l.rang8(8)};
    if (quoi < 204) return msg::SectionLancer{l.rang8(16)};
    if (quoi < 205) {
        const std::uint8_t quelle = l.u8() % 4 == 0 ? std::uint8_t{255} : l.rang8(17);
        // La même, comme une case de scène (51001) : elle peut aussi faire taire la piste.
        if (l.u8() % 2 == 0) return msg::PisteCase{piste_de(l), quelle};
        return msg::PisteVariation{piste_de(l), quelle};
    }
    if (quoi < 207) return msg::SceneDeplacer{l.rang8(16), l.rang8(16), l.rang8(17)};
    if (quoi < 222) return msg::Note{piste_de(l), l.rang8(128), l.rang8(128)};
    if (quoi < 226) return msg::Frappe{l.rang8(8), l.rang8(128)};
    if (quoi < 227) return msg::FutRouler{piste_de(l), l.rang8(8), l.rang8(5), l.rang8(128)};
    if (quoi < 229) return msg::FrappePiste{piste_de(l), l.rang8(8), l.rang8(128)};
    // La sorte d'une piste, qui change sous ce qu'elle joue : trop rare si elle ne venait que des réglages.
    if (quoi < 230) return msg::Reglage{piste_de(l), 0, reg::id::piste_sorte, static_cast<double>(l.u8() % 2)};
    if (quoi < 234) return msg::Molette{piste_de(l), l.rang8(4), static_cast<float>(l.valeur(-1, 1))};
    // Un geste du live, parfois inconnu, à une dose parfois folle.
    if (quoi < 235) return msg::LiveDose{l.rang8(static_cast<int>(reg::geste::NOMBRE)), l.u8() % 3 == 0 ? 0.0f : static_cast<float>(l.valeur(-1, 1))};
    // Les pistes qu'il prend, ce que fait son doigt (S513).
    if (quoi < 236) {
        const std::uint8_t g = l.rang8(static_cast<int>(reg::geste::NOMBRE));
        if (l.u8() % 2 == 0) return msg::LiveViser{g, l.u8()};
        return msg::LiveAxe{g, l.rang8(2), static_cast<float>(l.valeur(-1, 1))};
    }
    switch (quoi) {
        case 236: return msg::ToutRelacher{};
        case 237:
        case 238: return msg::ProjetDebut{};
        case 239: return msg::ProjetFin{};
        // La partie qui tourne (S452) : celle qu'un téléphone confie au moteur en passant derrière, ou aucune, ou une sorte qui n'existe pas.
        case 240: return msg::PartieTenue{l.rang8(3)};
        case 241:
        case 242: {
            msg::DsProjet m;
            m.sds.octets.assign(sds.begin(), sds.end());
            for (int n = l.u8() % 32; n > 0 && !m.sds.octets.empty(); n--) {
                const std::uint8_t ou = l.u8();
                m.sds.octets[(ou | l.u8() << 8) % m.sds.octets.size()] = l.u8();
            }
            return m;
        }
        case 243:
            if (l.u8() % 2 == 0) return msg::EcouteMesures{l.rang8(NB_TRANCHES), l.rang8(2)};
            return msg::Ecoute{l.rang8(NB_TRANCHES), l.u8()};
        // Ce qui vient de passer (S511), même quand rien n'a joué ; une demande sur deux, pendant qu'une autre part encore.
        case 244:
            if (const int n = l.u8() % 4; n != 0) {
                if (n == 1) return msg::AttraperPiste{l.u8(), l.rang8(9), l.rang8(NB_TRANCHES)};
                return msg::Attraper{l.u8(), l.rang8(9)};
            }
            return msg::SortiesLire{};
        case 245: return msg::MidiLire{};
        case 246: return msg::MidiEntree{l.u8() % 2 != 0 ? "clavier" : "ds", static_cast<std::uint8_t>(l.u8() % 2), l.u8(), static_cast<std::uint8_t>(l.u8() % 2)};
        case 247:
            if (l.u8() % 2 != 0) return msg::PistePort{piste_de(l), l.u8() % 3 != 0 ? "sortie" : ""};
            return msg::MidiSortie{l.u8() % 2 != 0 ? "sortie" : ""};
        case 248: return msg::MidiPiste{piste_de(l)};
        // Rare : fermer une carte prend un dixième de seconde.
        case 249: {
            constexpr double FREQUENCES[] = {44100, 48000, 88200, 96000};
            constexpr std::uint32_t BLOCS[] = {16, 64, 128, 480, 512, 1024};
            return msg::Sortie{"main", FREQUENCES[l.u8() % 4], BLOCS[l.u8() % 6]};
        }
        case 250: {
            msg::MidiSurface m{l.u8() % 2 != 0 ? "clavier" : "ds", l.u16(), {}};
            for (int n = l.u8() % 8; n > 0; n--) m.controles.push_back(l.u8());
            return m;
        }
        case 251: return msg::MidiGamme{l.u8() % 2 != 0 ? "clavier" : "ds", static_cast<std::uint8_t>(l.u8() % 2)};
        case 252: {
            msg::MidiEnvoyer m{l.u8() % 2 != 0 ? "sortie" : "", {}};
            for (int n = l.entre(0, 40); n > 0 && !l.fini(); n--) m.messages.octets.push_back(l.u8());
            return m;
        }
        case 253: return msg::LireDeroule{l.rang8(8), l.rang16(64)};
        // Toujours refusé, par sa sorte et par son chemin : le fuzz n'écrit pas de fichier, et ne lance pas de processus.
        case 254: return msg::ExporterDeroule{"/dev/null/x.wav", static_cast<std::uint8_t>(l.u8() | 2), l.u8(), static_cast<std::uint32_t>(l.u16()) * 2};
        default: break;
    }
    // Les plugins (S203). Il n'y en a aucun ici, et le moteur ne sait pas où en chercher (plugins/liste.h) : ce qui compte est
    // ce qu'il fait de ceux qui manquent, et d'un état qui n'en est pas un.
    const std::uint8_t tranche = l.rang8(NB_TRANCHES), emplacement = l.rang8(RANGS_D_EFFET);
    // Leurs fenêtres (S222) non plus : sans plugin, la réponse est un refus, et Cocoa n'est jamais appelé.
    switch (l.u8() % 21) {
        case 0:
        case 1: return msg::Effet{tranche, emplacement, reg::code_module::plugin};
        case 2:
        case 3: return msg::Plugin{tranche, emplacement, l.u8() % 4 != 0 ? "00112233445566778899AABBCCDDEEFF" : std::string(l.u8(), 'x')};
        case 4: {
            msg::PluginEtat m{tranche, emplacement, {}};
            for (const char c : {'V', 'S', 'T', '3'}) m.etat.octets.push_back(static_cast<std::uint8_t>(c));
            for (int n = l.entre(0, 90); n > 0 && !l.fini(); n--) m.etat.octets.push_back(l.u8());
            return m;
        }
        case 5: return msg::PluginEtatLire{tranche, emplacement};
        case 6: return msg::PluginsLire{static_cast<std::uint8_t>(l.u8() % 2)};
        case 7: return msg::PluginOuvrir{tranche, emplacement, std::string(l.u8(), 'x')};
        case 8: return msg::PluginFermer{tranche, emplacement};
        case 9: {
            msg::FutOndeLire m;
            m.cle = l.u8();
            m.fut = l.rang8(8);
            m.couche = l.rang8(4);
            m.velocite = l.u8();
            m.colonnes = l.rang16(2048);
            m.duree = static_cast<float>(l.valeur(0, 500));
            for (int n = l.entre(0, 12); n > 0 && !l.fini(); n--) {
                const reg::Reglage& r = l.reglage();
                m.reglages.push_back({0, r.code, l.valeur(r.min, r.max)});
            }
            return m;
        }
        case 10: {
            // Un sample, presque toujours lisible : quelques trames, une fréquence et des canaux parfois impossibles.
            msg::FutEchantillon m{piste_de(l), l.rang8(8), "x", l.u8() % 8 != 0 ? 8000 + 4 * static_cast<std::uint32_t>(l.u16()) : l.u16(), static_cast<std::uint8_t>(1 + l.u8() % 2), {}};
            for (int n = l.entre(0, 64); n > 0 && !l.fini(); n--) m.octets.octets.insert(m.octets.octets.end(), 4, l.u8());
            // Rangé en AAC, une fois sur quatre : ces octets n'en sont jamais, et ce qu'il dit durer est n'importe quoi.
            if (l.u8() % 4 == 0) return msg::FutEchantillonSerre{m.tranche, m.fut, m.nom, m.frequence, m.canaux, static_cast<std::uint32_t>(l.u16()) * l.u8(), l.u16(), m.octets};
            return m;
        }
        case 11: {
            // Un son du Lab, une fois sur deux intact, sinon abîmé de quelques octets (ses CRC le refusent), ou aucun.
            static const std::vector<std::uint8_t> SON = essais::son_d_essai({.harmoniques = 2});
            msg::SonLab m{l.u8() % 2 != 0 ? "x" : "y", {SON}};
            for (int n = l.u8() % 2 != 0 ? 0 : l.entre(1, 8); n > 0 && !l.fini(); n--) {
                const std::uint8_t ou = l.u8();
                m.octets.octets[(ou | l.u8() << 8) % SON.size()] = l.u8();
            }
            if (l.u8() % 8 == 0) m.octets.octets.clear();
            return m;
        }
        case 12: return msg::PisteSon{l.u8() % 16 != 0 ? piste_de(l) : l.u8(), l.u8() % 4 == 0 ? "" : (l.u8() % 2 != 0 ? "x" : "y"), l.rang8(2), l.rang8(3)};
        // Les boutons d'un plugin (S640) : des places qui n'existent pas, la même deux fois, une valeur qui n'en est pas une. Sans
        // plugin, elles se gardent ; le réglage d'une place vide aussi.
        case 13: {
            msg::PluginTenir m{tranche, emplacement, {}};
            for (int n = l.entre(0, 12); n > 0 && !l.fini(); n--) m.places.push_back({l.rang8(8), l.u8() % 4 != 0 ? l.u16() : 0xFFFFFFFFu, l.valeur(-1, 1)});
            return m;
        }
        case 14: return msg::PluginBoutonsLire{tranche, emplacement};
        case 15: return msg::PluginValeurLire{tranche, emplacement, l.u16(), l.valeur(-1, 1)};
        case 16: {
            msg::PluginEtatCharger m{tranche, emplacement, {}};
            for (const char c : {'V', 'S', 'T', '3'}) m.etat.octets.push_back(static_cast<std::uint8_t>(c));
            for (int n = l.entre(0, 90); n > 0 && !l.fini(); n--) m.etat.octets.push_back(l.u8());
            return m;
        }
        case 17: return msg::EcouteEffets{l.rang8(NB_TRANCHES)};
        // Un synthé en plugin (S641), même là où il n'a pas sa place. Il n'y en a aucun ici : la piste garde ses voix.
        case 18: return msg::PisteSynthe{l.u8() % 8 != 0 ? piste_de(l) : l.u8(), static_cast<std::uint8_t>(l.u8() % 4 != 0 ? 1 : 0)};
        case 19: {
            // Une boucle imprimée (S642) : vraie, abîmée, ou avec des nombres impossibles ; ou plus de boucle.
            static const std::vector<std::uint8_t> SON = impression::coder_aac(std::vector<float>(2 * 6000, 0.25f), 48000);
            const std::uint8_t abime = l.u8();
            msg::PisteImprimee m{piste_de(l), l.rang8(4), 24, 2000, 2112, -6, {SON}};
            if (abime % 4 == 0) m.octets.octets.clear();
            if (abime % 4 == 1)
                for (int n = l.entre(1, 8); n > 0 && !l.fini(); n--) m.octets.octets[l.u16() % m.octets.octets.size()] = l.u8();
            if (abime % 4 == 2) {
                m.impulsions = l.u16();
                m.trames = static_cast<std::uint32_t>(l.u16()) * l.u8();
                m.tete = static_cast<std::uint32_t>(l.u16()) * l.u8();
                m.gain = l.u8() - 128.0;
            }
            return m;
        }
        // L'entrée son (57230 à 57235) : dans le désordre, des jetons qui ne répondent à rien, un départ et des mesures hors du compte.
        case 20: {
            const std::uint32_t jeton = l.u8() % 3;
            switch (l.u8() % 6) {
                case 0: return msg::EntreesLire{};
                case 1: return msg::EntreeOuvrir{l.u8() % 4 != 0 ? "" : std::string(l.u8(), 'x')};
                case 2: return msg::EntreeFermer{};
                case 3: return msg::EntreeArreter{jeton};
                case 4: return msg::EntreeOublier{jeton};
                default: return msg::EntreePrendre{jeton, l.rang8(4), l.rang8(10), static_cast<float>(l.valeur(-80, 0))};
            }
        }
        default: return msg::Note{piste_de(l), l.rang8(128), static_cast<std::uint8_t>(1 + l.u8() % 127)};
    }
}

}  // namespace atelier::fuzz
