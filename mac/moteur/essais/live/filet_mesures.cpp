// TakoTakt Atelier : ce que coûte d'attraper, et ce qu'on y perd (atelier-essais --banc attraper). Rien ne s'y juge : les
// tableaux sont dans src/live/LISEZMOI.md, « Attraper ».
#include <libproc.h>
#include <unistd.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <utility>
#include <variant>
#include <vector>

#include "essai.h"
#include "lien/boucle.h"
#include "live/boucle_rejouee.h"
#include "live/filet.h"
#include "moteur_lance.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::essais_live;

namespace {

namespace id = reg::id;

constexpr double TEMPO = 120;
constexpr std::size_t NOIRE = 24000, MARGE = live::Attrapee::MARGE;

// La même coupe, sur un son pris ailleurs que dans le filet ; « gain » : ce qu'on lui défait.
Prise prise_de(const Regie& r, std::size_t debut, double gain) {
    live::Attrapee a;
    a.suite = live::Attrapee::Suite::faite;
    a.mesures = 2;
    a.tempo = TEMPO;
    const banc::Son s = extrait(r, debut - MARGE, 8 * NOIRE + 2 * MARGE);
    for (std::size_t i = 0; i < s.g.size(); i++) {
        a.cotes[0].push_back(static_cast<float>(s.g[i] * gain));
        a.cotes[1].push_back(static_cast<float>(s.d[i] * gain));
    }
    for (std::size_t k = 0; k <= 8; k++) a.coupes[k] = MARGE + k * NOIRE;
    lien::Boucle b(std::move(a), 0);
    Prise p;
    p.dite = b.annonce();
    for (msg::AttrapeeSon m; b.suivant(m);) p.octets[m.tranche].insert(p.octets[m.tranche].end(), m.octets.octets.begin(), m.octets.octets.end());
    return p;
}

double rms(const banc::Son& s) {
    double e = 0;
    for (std::size_t i = 0; i < s.g.size(); i++) e += s.g[i] * s.g[i] + s.d[i] * s.d[i];
    return 10 * std::log10(e / (2 * static_cast<double>(s.g.size())));
}

// Le général : son volume, et un effet ou aucun. « geste » : tenu dans l'original.
struct Cas {
    const char* nom;
    double volume;
    std::uint8_t effet;
    bool geste;
};

void comparer_les_prises(const Cas& cas) {
    const auto regler_le_general = [&cas](Regie& r) {
        r.dire(msg::Reglage{GENERAL, 0, id::tranche_volume, cas.volume});
        if (cas.effet == reg::code_module::compresseur) {
            r.dire(msg::Effet{GENERAL, 0, cas.effet});
            r.dire(msg::Reglage{GENERAL, 0, id::compresseur_seuil, -20});
            r.dire(msg::Reglage{GENERAL, 0, id::compresseur_taux, 4});
        } else if (cas.effet != 0) {
            r.dire(msg::Effet{GENERAL, 0, cas.effet});
        }
    };
    Prise du_filet, de_la_sortie;
    banc::Son origine;
    {
        Regie r;
        poser_les_maquettes(r, TEMPO);
        regler_le_general(r);
        if (cas.geste) r.dire(msg::LiveDose{reg::geste::filtre, 0.6f});
        const std::size_t la = lire_jusqu_a(r, TEMPO, 4.5);
        du_filet = attraper(r);
        origine = extrait(r, la + 8 * NOIRE, 8 * NOIRE);
        de_la_sortie = prise_de(r, la + 8 * NOIRE, std::pow(10.0, -cas.volume / 20));
    }
    std::vector<double> coupes;
    for (std::size_t k = 0; k <= 8; k++) coupes.push_back(static_cast<double>(k * NOIRE));
    for (const Prise* p : {&du_filet, &de_la_sortie}) {
        Regie r;
        poser_la_boucle(r, *p, TEMPO);
        regler_le_general(r);
        const std::size_t la = lire_jusqu_a(r, TEMPO, 4.5);
        const banc::Son s = extrait(r, la + 8 * NOIRE, 8 * NOIRE);
        std::printf("    %-40s %-10s écart %4.0f dB, niveau %+5.2f dB\n", cas.nom, p == &du_filet ? "le filet" : "la sortie", comparer(origine, s, coupes).loin, rms(s) - rms(origine));
    }
}

}  // namespace

// Avant ou après le général : le même son, attrapé par le filet et à la sortie, puis rejoué.
BANC(attraper_avant_ou_apres) {
    for (const Cas& c : {Cas{"rien au général, le limiteur au repos", -14, 0, false}, Cas{"le limiteur travaille", 0, 0, false},
                         Cas{"un compresseur au général", -14, reg::code_module::compresseur, false},
                         Cas{"rien au général, un geste tenu", -14, 0, true}, Cas{"un compresseur, un geste tenu", -14, reg::code_module::compresseur, true}})
        comparer_les_prises(c);
}

// Le poids, et ce qu'on perdrait à la faire plus légère : le mono, 32 kHz.
BANC(attraper_poids) {
    for (const double tempo : {60.0, 82.0, 124.0, 180.0}) {
        Regie r;
        poser_les_maquettes(r, tempo);
        r.dire(msg::Reglage{GENERAL, 0, id::tranche_volume, -14});
        const std::size_t la = lire_jusqu_a(r, tempo, 2.1);
        const Prise p = attraper(r);
        const banc::Son s = extrait(r, la, static_cast<std::size_t>(8 * 60 * 48000 / tempo));
        banc::Signal cote(s.g.size()), milieu(s.g.size());
        for (std::size_t i = 0; i < s.g.size(); i++) {
            milieu[i] = 0.5 * (s.g[i] + s.d[i]);
            cote[i] = 0.5 * (s.g[i] - s.d[i]);
        }
        // Tout l'aigu que 32 kHz n'a plus, en énergie, par fenêtres de 1,4 s.
        double grave = 0, aigu = 0;
        for (std::size_t i = 0; i + 65536 <= s.g.size(); i += 65536) {
            const auto a = static_cast<std::ptrdiff_t>(i);
            const banc::Spectre sp = banc::spectre({s.g.begin() + a, s.g.begin() + a + 65536}, 48000);
            for (std::size_t k = 0; k < sp.db.size(); k++) (static_cast<double>(k) * sp.pas > 14700 ? aigu : grave) += std::pow(10.0, sp.db[k] / 10);
        }
        std::printf("    à %3.0f : %u Hz, %d canaux, %.2f Mo dans le morceau ; en mono, il manquerait le côté, à %.0f dB ; à 32 kHz, ce qui est au-dessus de 14,7 kHz, à %.0f dB\n", tempo,
                    p.dite.frequence, p.dite.canaux, static_cast<double>(p.poids()) / 1e6, banc::niveaux(cote).rms_db - banc::niveaux(milieu).rms_db, 10 * std::log10(aigu / (grave + aigu)));
    }
    for (const double f : {48000.0, 96000.0}) {
        live::Filet filet;
        filet.preparer(f);
        std::printf("    le filet, à %.0f Hz : %.0f Mo réservés\n", f, static_cast<double>(filet.reserves()) / 1e6);
    }
}

// Huit mesures, et chaque piste : ce que le filet prend pour de vrai à la machine, et ce qu'il coûte au fil du son.
BANC(attraper_huit_mesures) {
    constexpr double F = 48000;
    const auto occupe = [] {
        rusage_info_v4 r{};
        proc_pid_rusage(getpid(), RUSAGE_INFO_V4, reinterpret_cast<rusage_info_t*>(&r));
        return std::pair{static_cast<double>(r.ri_phys_footprint) / 1e6, static_cast<double>(r.ri_instructions)};
    };
    std::array<std::array<double, TOUR>, 2> x{};
    for (std::size_t i = 0; i < TOUR; i++) x[0][i] = 0.1 * static_cast<double>(i % 7), x[1][i] = -0.05 * static_cast<double>(i % 5);
    for (const int pistes : {0, 4, 8}) {
        for (const double tempo : {174.0, 120.0, 60.0, 40.0}) {
            live::Filet filet;
            const double avant = occupe().first;
            filet.preparer(F);
            const double prepare = occupe().first;
            const int tours = static_cast<int>(live::Filet::MESURES * 4 * 60 / tempo * F / TOUR) + 1500;
            double noires = 0;
            const double debut = occupe().second;
            for (int i = 0; i < tours; i++) {
                for (int k = 0; k < pistes; k++) filet.une_piste(k, x[0].data(), x[1].data());
                filet.a_l_entree(x[0].data(), x[1].data(), 0);
                filet.apres_les_gestes(0, x[0].data(), x[1].data(), TOUR);
                filet.ecrire(true, noires, tempo, 1, false);
                noires += TOUR * tempo / (60 * F);
                if (i % 24 == 0) filet.devancer();
            }
            const double milliards = (occupe().second - debut) / (tours * TOUR / F) * 1e-9;
            const auto maintenant = std::chrono::steady_clock::now();
            const live::Attrapee a = filet.attraper(8, pistes > 0 ? 0 : -1);
            const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - maintenant).count();
            std::printf("    %d pistes, à %3.0f : %5.1f Mo pris à la machine (%.1f au lancement), %.3f milliard d'instructions par seconde ; huit mesures %s en %.1f ms\n", pistes, tempo,
                        occupe().first - avant, prepare - avant, milliards, a.suite == live::Attrapee::Suite::faite ? "attrapées" : "MANQUÉES", ms);
        }
    }
}

// Par la vraie prise, à l'heure de l'horloge : ce que met une boucle à passer, et si la télémétrie l'a attendue.
BANC(attraper_par_la_prise) {
    Moteur m;
    if (!m.lancer()) return echec(__FILE__, __LINE__, "le moteur ne se lance pas");
    App app;
    if (!app.connecter(m.chemin) || !app.saluer()) return echec(__FILE__, __LINE__, "il ne répond pas");
    app.envoyer(msg::ProjetDebut{});
    dire_les_maquettes([&app](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { app.envoyer(msg::Reglage{t, rang, i, v}); });
    app.envoyer(msg::Reglage{MORCEAU, 0, id::morceau_tempo, 180});
    app.envoyer(msg::ProjetFin{});
    app.envoyer(msg::Transport{1, 0});
    const auto maintenant = [] { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count(); };
    const double debut = maintenant();
    double demandee = 0, finie = 0, dernier = debut, avant = 0, pendant = 0;
    std::size_t octets = 0, attendus = 0;
    while (maintenant() - debut < 6000 && (finie == 0 || maintenant() - finie < 300)) {
        msg::Message recu;
        if (app.recevoir(recu) != 1) break;
        const double t = maintenant();
        if (demandee == 0 && t - debut > 3100) {
            demandee = t;
            app.envoyer(msg::Attraper{1, 2});
        }
        if (std::holds_alternative<msg::Niveaux>(recu)) {
            if (t - debut > 500) (demandee > 0 && finie == 0 ? pendant : avant) = std::max(demandee > 0 && finie == 0 ? pendant : avant, t - dernier);
            dernier = t;
        } else if (const auto* a = std::get_if<msg::Attrapee>(&recu)) {
            for (const std::uint32_t n : a->trames) attendus += std::size_t{2} * a->canaux * n;
            if (a->suite != 0) return echec(__FILE__, __LINE__, "la boucle n'est pas là");
        } else if (const auto* s = std::get_if<msg::AttrapeeSon>(&recu)) {
            octets += s->octets.octets.size();
            if (octets == attendus) finie = t;
        }
    }
    std::printf("    %.2f Mo reçus en %.0f ms ; entre deux « niveaux », %.0f ms au pire pendant, %.0f ms sans elle\n", static_cast<double>(octets) / 1e6, finie - demandee, pendant, avant);
    if (finie == 0) echec(__FILE__, __LINE__, "la boucle n'arrive pas entière");
}

// Un bras seul, huit mesures : lui, puis la boucle qu'on en a attrapée pendant que tout jouait, deux tours.
ECOUTE(attraper_un_bras) {
    for (const int piste : {1, 4}) {
        Prise p;
        {
            Regie r;
            poser_les_maquettes(r, TEMPO);
            r.rendre(8);
            lire_jusqu_a(r, TEMPO, 8.5);
            p = attraper(r, 8, 0, piste);
        }
        banc::Signal g, d;
        for (const bool boucle : {false, true}) {
            Regie r;
            if (boucle) {
                poser_la_boucle(r, p, TEMPO);
            } else {
                poser_les_maquettes(r, TEMPO);
                for (const std::uint8_t retour : {std::uint8_t{5}, std::uint8_t{6}}) r.dire(msg::Reglage{retour, 0, id::tranche_muet, 1});
                r.dire(msg::Reglage{static_cast<std::uint8_t>(piste), 0, id::tranche_solo, 1});
            }
            r.rendre(8);
            const std::size_t la = lire_jusqu_a(r, TEMPO, 16.5);
            const banc::Son s = extrait(r, la, 16 * 4 * NOIRE);
            g.insert(g.end(), s.g.begin(), s.g.end());
            d.insert(d.end(), s.d.begin(), s.d.end());
        }
        banc::ecouter("live", piste == 4 ? "attraper-huit-mesures-kit" : "attraper-huit-mesures-basse", {g, d, 48000});
    }
}
