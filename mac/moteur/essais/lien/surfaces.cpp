// TakoTakt Atelier : les surfaces de contrôle dans le moteur entier (S61) : ce qui arrive d'un pad va à l'app et ne
// joue rien, pendant que les touches du même appareil jouent ; ce que l'app envoie à un appareil ; les notes
// ramenées dans la gamme. Les ports sont écrits d'avance (MidiALaMain, regie.h).
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <initializer_list>
#include <string>
#include <thread>
#include <utility>
#include <vector>

#include "lien/gamme.h"
#include "lien/regie.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
using Octets = std::vector<std::uint8_t>;

namespace {

constexpr std::uint16_t CANAL_10 = 1 << 9;

std::string joue(const Regie& r, std::size_t de = 0) {
    std::string s;
    for (std::size_t i = de; i < r.espion->nombre; i++) {
        const Evenement& e = r.espion->vus[i].e;
        const std::string ou = std::to_string(e.tranche) + ":" + std::to_string(e.note);
        if (e.sorte == Fait::NoteJouee) s += "note " + ou + ", ";
        else if (e.sorte == Fait::NoteRelachee) s += "fin " + ou + ", ";
        else if (e.sorte == Fait::Frappe) s += "fut " + std::to_string(e.rang) + ", ";
    }
    return s;
}

// Un appareil qui a des touches (canal 1) et des pads (canal 10), et sa sortie.
void brancher_un_appareil(Regie& r) {
    r.midi->ports = {{"appareil", "Un appareil", false}, {"autre", "Un autre", false}};
    r.midi->vers_ou = {{"horloge", "Horloge", false}, {"lumieres", "Un appareil", false}};
}

struct Dites {
    std::vector<std::uint64_t> trames;      // où les notes des touches sont entrées
    std::vector<double> attendues;
    std::vector<msg::SurfaceMidi> surface;
    std::vector<std::pair<double, Octets>> pads;
};

// Des touches jouées au hasard des blocs, comme l'essai de S40 (claviers_les_notes_datees_dans_le_moteur_entier),
// avec ou sans une pluie de pads, de pressions et de molettes du même appareil.
Dites jouer(double fs, std::uint32_t bloc, bool avec_les_pads) {
    Dites d;
    Regie r(fs, bloc);
    brancher_un_appareil(r);
    r.dire(msg::MidiSurface{"appareil", CANAL_10, {28}});
    r.dire(msg::MidiLire{});
    r.noter_les(d.surface);
    r.rendre(2);
    const double h0 = r.heure;
    const std::uint64_t t0 = r.trames() + static_cast<std::uint64_t>(r.moteur->atelier().entrees_en_attente());
    Hasard h(bloc), p(7);
    r.reveil = [&h] { return 0.0001 * h.unite(); };
    double quand = h0 + 0.001;
    std::size_t k = 0;
    for (int b = 0; b < 60; b++) {
        for (; quand < r.heure; quand += 0.0037 + 0.004 * h.unite()) {
            const bool debut = d.attendues.size() % 2 == 0;
            r.midi->jouer("appareil", Regie::tops(quand), {debut ? 0x90 : 0x80, 60, 100});
            d.attendues.push_back(static_cast<double>(t0) + (quand - h0) * fs + bloc + 0.001 * fs);
            for (int i = 0; avec_les_pads && i < 3; i++, k++) {
                const std::array<std::array<int, 3>, 5> gestes = {{{0x99, 36, 90}, {0xA9, 36, static_cast<int>(127 * p.unite())}, {0xB0, 28, 65}, {0xB9, 7, 3}, {0x89, 36, 0}}};
                const auto& g = gestes[k % gestes.size()];
                const double la = quand + 0.0002 * i;
                r.midi->jouer("appareil", Regie::tops(la), {g[0], g[1], g[2]});
                d.pads.push_back({la, {static_cast<std::uint8_t>(g[0]), static_cast<std::uint8_t>(g[1]), static_cast<std::uint8_t>(g[2])}});
            }
        }
        r.rendre(1);
    }
    r.rendre(3);
    VERIFIER(!r.bloquee);
    for (std::size_t i = 0; i < r.espion->nombre; i++) d.trames.push_back(r.espion->vus[i].trame);
    return d;
}

}  // namespace

// La promesse de la fiche : le pad arrive à l'app avec son heure et ne joue rien ; la touche du même appareil sonne
// au même échantillon que s'il n'y avait pas de pads.
ESSAI(surfaces_les_pads_a_l_app_les_touches_a_la_piste) {
    for (const auto& [fs, bloc] : {std::pair{48000.0, 512u}, {44100.0, 441u}, {96000.0, 1000u}}) {
        const Dites sans = jouer(fs, bloc, false), avec = jouer(fs, bloc, true);
        VERIFIER(sans.trames.size() > 80 && sans.trames == avec.trames && avec.trames.size() == avec.attendues.size());
        std::int64_t pire = 0;
        for (std::size_t i = 0; i < std::min(avec.trames.size(), avec.attendues.size()); i++)
            pire = std::max<std::int64_t>(pire, std::llabs(static_cast<std::int64_t>(avec.trames[i]) - static_cast<std::int64_t>(std::floor(avec.attendues[i]))));
        // La même borne que S40 : le tremblement de la carte, et l'arrondi des dates.
        VERIFIER(pire <= static_cast<std::int64_t>(0.0001 * fs) + 1);
        VERIFIER(sans.surface.empty() && avec.surface.size() == avec.pads.size() && avec.pads.size() > 200);
        double ecart = 0;
        bool pareils = true;
        for (std::size_t i = 0; i < std::min(avec.surface.size(), avec.pads.size()); i++) {
            ecart = std::max(ecart, std::fabs(avec.surface[i].heure - avec.pads[i].first));
            pareils = pareils && avec.surface[i].entree == "appareil" && avec.surface[i].message.octets == avec.pads[i].second;
        }
        VERIFIER(pareils && ecart < 1e-6);
        if (au_banc)
            std::printf("  %.0f Hz, blocs de %u : %zu notes, %lld trame(s) au pire ; %zu messages de surface à l'app, leur heure à %.3f µs près\n", fs, bloc,
                        avec.trames.size(), static_cast<long long>(pire), avec.surface.size(), 1e6 * ecart);
    }
}
SEQUENCE_AU_BANC(surfaces_les_pads_a_l_app_les_touches_a_la_piste)

// Ce qui va à l'app tel quel, ce qui reste au clavier.
ESSAI(surfaces_le_partage) {
    Regie r;
    brancher_un_appareil(r);
    std::vector<msg::SurfaceMidi> surface;
    std::vector<msg::ControleMidi> boutons;
    r.noter_les(surface);
    r.noter_les(boutons);
    r.dire(msg::MidiLire{});
    r.dire(msg::MidiSurface{"appareil", CANAL_10, {28, 74, 200}});       // 200 : pas un contrôle, laissé
    auto m = [&r](std::initializer_list<int> octets) { r.midi->jouer("appareil", Regie::tops(r.heure), octets); };
    const std::vector<Octets> tels_quels = {{0x99, 36, 100}, {0xA9, 36, 45}, {0xD9, 80}, {0xE9, 0, 64}, {0xB9, 64, 127}, {0xB9, 120, 0},
                                            {0x99, 36, 0}, {0xB0, 28, 65}, {0xB3, 74, 1}, {0xC0, 5}};
    for (const Octets& o : tels_quels) o.size() == 2 ? m({o[0], o[1]}) : m({o[0], o[1], o[2]});
    r.midi->jouer_exclusif("appareil", Regie::tops(r.heure), {0xF0, 0x47, 0x7F, 0x4F, 0xF7});
    m({0xB0, 71, 127});                     // un autre bouton : comme avant
    m({0xB0, 1, 60});                       // la molette de modulation : à la piste
    m({0xF8});                              // l'horloge : à personne, le morceau est en INT
    m({0x90, 60, 90});
    r.rendre(3);
    VERIFIER(surface.size() == tels_quels.size() + 1);
    for (std::size_t i = 0; i < std::min(surface.size(), tels_quels.size()); i++) VERIFIER(surface[i].message.octets == tels_quels[i]);
    VERIFIER(!surface.empty() && surface.back().message.octets == (Octets{0xF0, 0x47, 0x7F, 0x4F, 0xF7}));
    VERIFIER(boutons.size() == 1 && boutons[0].numero == 71);
    VERIFIER_TEXTE(joue(r), "note 0:60, ");

    // L'autre appareil, dont on n'a rien dit : tout joue, et ses exclusifs se perdent.
    surface.clear();
    std::size_t vus = r.espion->nombre;
    r.midi->jouer("autre", Regie::tops(r.heure), {0x99, 36, 100});
    r.midi->jouer("autre", Regie::tops(r.heure), {0xC0, 5});
    r.midi->jouer_exclusif("autre", Regie::tops(r.heure), {0xF0, 1, 0xF7});
    r.rendre(3);
    VERIFIER(surface.empty());
    VERIFIER_TEXTE(joue(r, vus), "note 0:36, ");

    // Débranché puis rebranché, il garde son rôle ; éteint, il ne dit rien ; rendu à lui-même, ses pads jouent.
    vus = r.espion->nombre;
    r.midi->ports.erase(r.midi->ports.begin());
    r.midi->vers->ports_changes();
    r.rendre(2);
    r.midi->ports.push_back({"appareil", "Un appareil", false});
    r.midi->vers->ports_changes();
    r.rendre(2);
    m({0x99, 37, 100});
    r.rendre(2);
    VERIFIER(surface.size() == 1);
    r.dire(msg::MidiEntree{"appareil", 0, 255, 0});
    m({0x99, 37, 100});
    r.rendre(2);
    VERIFIER(surface.size() == 1);
    r.dire(msg::MidiEntree{"appareil", 1, 255, 0});
    r.dire(msg::MidiSurface{"appareil", 0, {}});
    m({0x99, 38, 100});
    r.rendre(3);
    VERIFIER(surface.size() == 1);
    VERIFIER_TEXTE(joue(r, vus), "fin 0:60, note 0:38, ");
}

// Une touche tenue dont le canal devient une surface : sa fin irait à l'app, et la note tiendrait toujours.
ESSAI(surfaces_rien_ne_reste_tenu) {
    Regie r;
    brancher_un_appareil(r);
    r.dire(msg::MidiLire{});
    auto m = [&r](std::initializer_list<int> octets) { r.midi->jouer("appareil", Regie::tops(r.heure), octets); };
    m({0x90, 60, 90});
    m({0x99, 40, 90});
    r.rendre(3);
    std::size_t vus = r.espion->nombre;
    r.dire(msg::MidiSurface{"appareil", CANAL_10, {}});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "fin 0:40, ");
    // La pédale devient un bouton de la surface pendant qu'elle garde une note.
    vus = r.espion->nombre;
    m({0xB0, 64, 127});
    m({0x80, 60, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "");
    r.dire(msg::MidiSurface{"appareil", CANAL_10, {64}});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "fin 0:60, ");
}

// Un pad n'est pas une note : il ne réveille pas la carte. Et l'app l'apprend quand même.
ESSAI(surfaces_la_carte_dort) {
    Regie r;
    brancher_un_appareil(r);
    std::vector<msg::SurfaceMidi> surface;
    r.noter_les(surface);
    r.dire(msg::MidiSurface{"appareil", 0xFFFF, {}});
    r.dire(msg::MidiLire{});
    r.moteur->fermer();
    r.midi->jouer("appareil", Regie::tops(r.heure), {0x90, 60, 90});
    r.moteur->ronde();
    VERIFIER(r.sortie->rappel == nullptr && surface.size() == 1);
}

// Le fil des ordres occupé pendant qu'un pad appuie : la pression se perd avant le relâché.
ESSAI(surfaces_un_relache_ne_se_perd_pas) {
    Regie r;
    brancher_un_appareil(r);
    std::vector<msg::SurfaceMidi> surface;
    r.noter_les(surface);
    r.dire(msg::MidiSurface{"appareil", 0xFFFF, {}});
    r.dire(msg::MidiLire{});
    r.midi->jouer("appareil", 1, {0x90, 60, 90});
    for (int i = 0; i < 5000; i++) r.midi->jouer("appareil", 1, {i % 2 == 0 ? 0xA0 : 0xD0, 60, i % 128});
    r.midi->jouer("appareil", 1, {0x80, 60, 0});
    r.rendre(1);
    VERIFIER(surface.size() > 500 && surface.size() < 1024);
    VERIFIER(!surface.empty() && surface.back().message.octets == (Octets{0x80, 60, 0}));
}

// 80 messages d'un coup, en pleine lecture : dans l'ordre, entiers, au bon appareil. (Le faux port refuse un envoi
// venu du fil du son.)
ESSAI(surfaces_les_lumieres_partent_dans_l_ordre) {
    Regie r;
    brancher_un_appareil(r);
    msg::MidiEnvoyer envoi{"lumieres", {}};
    std::vector<Octets> attendus;
    for (int i = 0; i < 80; i++) {
        attendus.push_back(i == 40 ? Octets{0xF0, 0, 0x20, 0x6B, 0x7F, 0x42, 1, 2, 3, 0xF7} : Octets{0x96, static_cast<std::uint8_t>(i), static_cast<std::uint8_t>(127 - i)});
        envoi.messages.octets.insert(envoi.messages.octets.end(), attendus.back().begin(), attendus.back().end());
    }
    r.dire(envoi);
    VERIFIER(r.midi->envois.empty());           // le MIDI n'est pas ouvert : rien ne part
    r.dire(msg::MidiLire{});
    r.dire(msg::Transport{1, 0});
    for (int fois = 0; fois < 20; fois++) {
        r.midi->envois.clear();
        r.dire(envoi);
        VERIFIER(r.midi->envois.size() == 80);  // tout de suite, sans attendre un bloc
        for (std::size_t i = 0; i < std::min<std::size_t>(r.midi->envois.size(), 80); i++)
            VERIFIER(r.midi->envois[i].first == "lumieres" && r.midi->envois[i].second == attendus[i]);
        r.rendre(2);
    }
    VERIFIER(r.decrochages() == 0 && r.midi->partis.empty());

    // Ce qui ne se lit pas : rien ne part, et le moteur le dit. Un appareil inconnu : rien, sans un mot.
    std::vector<msg::Erreur> erreurs;
    r.noter_les(erreurs);
    r.midi->envois.clear();
    r.dire(msg::MidiEnvoyer{"lumieres", {{0x90, 1, 2, 0x90, 3}}});
    r.dire(msg::MidiEnvoyer{"lumieres", {Octets(lien::Claviers::ENVOI_MAX + 1, 0xF8)}});
    VERIFIER(r.midi->envois.empty() && erreurs.size() == 2 && erreurs[0].code == msg::erreur::protocole);
    r.dire(msg::MidiEnvoyer{"parti", {{0x90, 1, 2}}});
    r.dire(msg::MidiEnvoyer{"lumieres", {}});
    VERIFIER(r.midi->envois.empty() && erreurs.size() == 2);
}

// L'appareil se débranche au trentième message, en tenant une touche et un pad ; Core MIDI le dit d'un autre fil,
// pendant l'envoi, et une note arrive encore : personne n'attend personne.
ESSAI(surfaces_debranche_en_plein_envoi) {
    Regie r;
    brancher_un_appareil(r);
    std::vector<msg::MidiPorts> ports;
    std::vector<msg::SurfaceMidi> surface;
    r.dire(msg::MidiSurface{"appareil", CANAL_10, {}});
    r.dire(msg::MidiLire{});
    r.noter_les(ports);
    r.noter_les(surface);
    r.midi->jouer("appareil", Regie::tops(r.heure), {0x90, 60, 90});
    r.midi->jouer("appareil", Regie::tops(r.heure), {0x99, 36, 90});
    r.rendre(3);
    r.midi->a_chaque_envoi = [&r] {
        if (r.midi->envois.size() != 30) return;
        std::thread([&r] {
            r.midi->jouer("appareil", Regie::tops(r.heure), {0x99, 37, 90});
            r.midi->ports.erase(r.midi->ports.begin());
            r.midi->vers_ou.pop_back();
            r.midi->vers->ports_changes();
        }).join();
    };
    msg::MidiEnvoyer envoi{"lumieres", {}};
    for (std::uint8_t i = 0; i < 80; i++) envoi.messages.octets.insert(envoi.messages.octets.end(), {0x90, i, 5});
    const std::size_t vus = r.espion->nombre;
    r.dire(envoi);
    VERIFIER(r.midi->envois.size() == 30);
    r.dire(envoi);
    r.rendre(3);
    VERIFIER(r.midi->envois.size() == 30 && r.midi->branchees.size() == 1);
    VERIFIER_TEXTE(joue(r, vus), "fin 0:60, ");
    VERIFIER(surface.size() == 2 && ports.size() == 1 && ports[0].entrees.size() == 1 && ports[0].sorties.size() == 1);
    // Rebranché : il s'allume de nouveau.
    r.midi->a_chaque_envoi = {};
    brancher_un_appareil(r);
    r.midi->vers->ports_changes();
    r.rendre(1);
    r.dire(envoi);
    VERIFIER(r.midi->envois.size() == 110 && ports.size() == 2);
}

// Les huit modes, contre une table écrite ici : la note rendue est dans la gamme, aucune n'est plus près, et à
// égalité c'est la plus basse. Le dernier, le phrygien dominant, n'est pas à la console.
ESSAI(surfaces_les_huit_modes) {
    const std::array<const char*, 8> modes = {"101011010101", "101101011010", "101101010110", "110101011010", "101010110101", "101011010110", "101101011001", "110011011010"};
    for (std::uint8_t tonique = 0; tonique < 12; tonique++)
        for (std::uint8_t mode = 0; mode < 8; mode++) {
            const auto dedans = [&](int n) { return n >= 0 && n <= 127 && modes[mode][static_cast<std::size_t>((n - tonique + 12) % 12)] == '1'; };
            int avant = 0;
            for (int n = 0; n < 128; n++) {
                int attendue = -1;
                for (int c = 0; c < 128; c++)
                    if (dedans(c) && (attendue < 0 || std::abs(c - n) < std::abs(attendue - n))) attendue = c;
                const int rendue = lien::Gamme{tonique, mode}.ramener(static_cast<std::uint8_t>(n));
                VERIFIER(rendue == attendue && rendue >= avant);
                avant = rendue;
            }
        }
}

ESSAI(surfaces_ramenees_dans_la_gamme) {
    Regie r;
    brancher_un_appareil(r);
    std::vector<msg::NoteJouee> dites;
    r.noter_les(dites);
    r.dire(msg::MidiLire{});
    r.dire(msg::MidiGamme{"appareil", 1});
    auto m = [&r](std::initializer_list<int> octets) { r.midi->jouer("appareil", Regie::tops(r.heure), octets); };
    // En C majeur : C# joue C, et l'app l'apprend ainsi. L'autre appareil est libre.
    m({0x90, 61, 90});
    m({0x80, 61, 0});
    r.midi->jouer("autre", Regie::tops(r.heure), {0x90, 61, 90});
    r.midi->jouer("autre", Regie::tops(r.heure), {0x80, 61, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r), "note 0:60, fin 0:60, note 0:61, fin 0:61, ");
    VERIFIER(dites.size() == 4 && dites[0].note == 60 && dites[2].note == 61);
    // Deux touches sur la même note : elle repart à la seconde, et finit avec la dernière.
    std::size_t vus = r.espion->nombre;
    m({0x90, 60, 90});
    m({0x90, 61, 90});
    m({0x80, 60, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "note 0:60, fin 0:60, note 0:60, ");
    vus = r.espion->nombre;
    // La tonalité change, puis la gamme se libère, une touche tenue : elle finit la note qu'elle a jouée.
    r.dire(msg::Reglage{255, 0, reg::id::morceau_tonique, 1});
    m({0x90, 62, 90});                      // en C# majeur, D joue C#
    r.dire(msg::MidiGamme{"appareil", 0});
    m({0x80, 61, 0});
    m({0x80, 62, 0});
    m({0x90, 62, 90});
    m({0x80, 62, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "note 0:61, fin 0:60, fin 0:61, note 0:62, fin 0:62, ");
    // Un projet entier : sa tonalité ne vaut qu'à sa fin. A mineur harmonique : G joue G#, plus près que F.
    vus = r.espion->nombre;
    r.dire(msg::MidiGamme{"appareil", 1});
    r.dire(msg::ProjetDebut{});
    r.dire(msg::Reglage{255, 0, reg::id::morceau_tonique, 9});
    r.dire(msg::Reglage{255, 0, reg::id::morceau_mode, 6});
    m({0x90, 67, 90});                      // encore en C# majeur : F#
    m({0x80, 67, 0});
    r.rendre(3);
    r.dire(msg::ProjetFin{});
    m({0x90, 67, 90});
    m({0x80, 67, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "note 0:66, fin 0:66, note 0:68, fin 0:68, ");
    // Un projet sans tonalité revient à C majeur. La batterie garde ses fûts.
    vus = r.espion->nombre;
    r.dire(msg::ProjetDebut{});
    r.dire(msg::ProjetFin{});
    m({0x90, 68, 90});
    m({0x80, 68, 0});
    r.dire(msg::MidiPiste{4});
    m({0x90, 42, 90});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "note 0:67, fin 0:67, fut 2, ");
}
