// TakoTakt Atelier : ce que coûtent huit pistes pleines à côté de cinq, et combien de fils il leur faut (S102).
// « atelier-essais --banc huit_pistes ». Le temps est celui du processeur, le plus court de plusieurs passages bloc par
// bloc (morceau.h). Sur une machine très chargée, qui ralentit ses cœurs, même celui-là gonfle de moitié : les
// instructions, elles, sont les mêmes à un millième près. C'est leur rapport qui se compare.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

#include <libproc.h>
#include <sys/resource.h>
#include <unistd.h>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"
#include "outils/json.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

namespace id = reg::id;

constexpr double SECONDES = 5, F = 48000;
const int PASSAGES = std::getenv("PASSAGES") != nullptr ? std::max(1, std::atoi(std::getenv("PASSAGES"))) : 5;

// Le temps de chaque bloc de ce projet, le plus court de plusieurs passages.
TempsDesBlocs mesurer(const lien::ProjetDit& projet, int bloc) {
    TempsDesBlocs mieux;
    for (int p = 0; p < PASSAGES; p++) {
        MorceauJoue m(projet, F, 0);
        m.lire();
        m.rendre(0.5, bloc);
        TempsDesBlocs t;
        m.rendre(SECONDES, bloc, nullptr, nullptr, &t);
        if (mieux.empty()) mieux = t;
        for (std::size_t i = 0; i < mieux.size(); i++) mieux[i] = std::min(mieux[i], t[i]);
    }
    return mieux;
}

// Les instructions qu'a faites ce programme depuis son lancement.
double instructions() {
    rusage_info_v4 r{};
    proc_pid_rusage(getpid(), RUSAGE_INFO_V4, reinterpret_cast<rusage_info_t*>(&r));
    return static_cast<double>(r.ri_instructions);
}
// Celles que demande une seconde de ce projet, en milliards ; « voix » : le plus qu'il en tient à la fois.
double instructions_par_seconde(const lien::ProjetDit& projet, int& voix) {
    MorceauJoue m(projet, F, 0);
    m.lire();
    m.rendre(0.5, 128);
    const double avant = instructions();
    for (int k = 0; k < 10 * SECONDES; k++) {
        m.rendre(0.1, 128);
        int ici = 0;
        for (const int t : LES_PISTES) ici += est_instrument(t) ? m.voix(t) : 0;
        voix = std::max(voix, ici);
    }
    return (instructions() - avant) / SECONDES * 1e-9;
}

struct Part {
    double moyenne = 0, centieme = 0, pire = 0;
};
Part en_part(TempsDesBlocs t, int bloc) {
    Part p;
    for (const double x : t) p.moyenne += x / static_cast<double>(t.size());
    std::sort(t.begin(), t.end());
    const double duree = bloc / F;
    return {100 * p.moyenne / duree, 100 * t[t.size() * 99 / 100] / duree, 100 * t.back() / duree};
}

// Le projet où il ne reste que cette piste (−1 : aucune) : les autres n'ont plus un pas ni un effet.
lien::ProjetDit seulement(lien::ProjetDit p, int piste) {
    for (const std::uint8_t t : LES_PISTES) {
        if (t == piste) continue;
        for (std::uint16_t k = 0; k < (t == reg::tranche::batterie ? 512 : 64); k++)
            p.noter(msg::Reglage{t, k, t == reg::tranche::batterie ? id::frappe_actif : id::pas_actif, 0});
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) p.noter(msg::Effet{t, e, 0});
    }
    return p;
}

// Le morceau des maquettes à huit pistes. La sixième est celle de compo/donnees.json (l'acide) ; des accords à
// contretemps et une cloche qui descend font les deux dernières.
lien::ProjetDit le_morceau_a_huit() {
    constexpr int CROCHE = 1, DOUBLE_CROCHE = 3;
    constexpr std::uint8_t ACIDE = 8, CONTRETEMPS = 9, CLOCHE = 10;
    lien::ProjetDit p;
    essais::dire_les_maquettes([&p](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { p.noter(msg::Reglage{t, rang, i, v}); });
    const std::vector<std::uint8_t> octets = essais::octets_de(std::string(ATELIER_VECTEURS) + "/../../maquettes/compo/donnees.json");
    outils::Json d;
    std::string pourquoi;
    if (!outils::lire_json({octets.begin(), octets.end()}, d, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
    constexpr std::array<int, 8> GAMME = {0, 2, 4, 5, 7, 9, 11, 12};
    p.noter(msg::Reglages{ACIDE, {{0, id::motif_sens, static_cast<double>(sequence::Sens::joue)}, {0, id::motif_suit, 0}, {0, id::motif_longueur, 64}, {0, id::motif_octave, -2}}});
    for (const outils::Json& x : d["acide"]["notes"].liste) {
        const auto k = static_cast<std::uint16_t>(x["pas"].n);
        p.noter(msg::Reglages{ACIDE, {{k, id::pas_actif, 1}, {k, id::pas_note, 71.0 + GAMME[static_cast<std::size_t>(x["rangee"].n)]}, {k, id::pas_duree, x["duree"].n},
                                      {k, id::pas_velocite, std::round(110 * x["force"].n)}}});
    }
    poser_un_motif(p, CONTRETEMPS, sequence::Sens::accord, 1, DOUBLE_CROCHE, 2, 4);
    poser_un_motif(p, CLOCHE, sequence::Sens::descend, 2, CROCHE, 0, 1);
    p.noter(msg::Reglage{CLOCHE, 0, id::motif_octave, 1});
    struct Piste {
        std::uint8_t tranche;
        const char* son;
        double volume, pano, echo, reverbe;
    };
    for (const Piste& x : {Piste{0, "solos/flute_pousse", 0, 0, 31, 24}, Piste{1, "basses/reese_pousse", 0, 0, 0, 6}, Piste{2, "nappes/choeur_pousse", 3, -18, 12, 38},
                           Piste{3, "solos/lead_chant_pousse", 0, 12, 40, 30}, Piste{4, "kits/neon", -1, 0, 0, 8}, Piste{ACIDE, "basses/basse_acide_pousse", 0, 24, 22, 10},
                           Piste{CONTRETEMPS, "claviers/stab_quinte_pousse", -7, -30, 25, 30}, Piste{CLOCHE, "cloches/glockenspiel", -3, 40, 30, 45}}) {
        poser_le_son(p, x.tranche, x.son, false);
        p.noter(msg::Reglages{x.tranche, {{0, id::tranche_volume, x.volume}, {0, id::tranche_pano, x.pano}, {0, id::tranche_envoi_echo, x.echo}, {0, id::tranche_envoi_reverbe, x.reverbe}}});
    }
    p.noter(msg::Effet{RETOUR_ECHO, 0, reg::code_module::echo});
    p.noter(msg::Effet{RETOUR_REVERBE, 0, reg::code_module::reverbe});
    p.noter(msg::Reglage{GENERAL, 0, id::general_continu, 1});
    return p;
}

}  // namespace

BANC(huit_pistes_charge) {
    std::printf("    Huit effets dans chaque piste, les deux retours, le général et son limiteur ; 48 kHz, 128 trames, un fil.\n");
    const auto dire = [](const char* quoi, const lien::ProjetDit& p) {
        const Part c = en_part(mesurer(p, 128), 128);
        int voix = 0;
        const double milliards = instructions_par_seconde(p, voix);
        std::printf("    %-49s %2d voix ; %6.2f milliards d'instructions par seconde ; %6.2f %% d'un cœur ; 99 blocs sur 100 sous %5.1f %% de leur durée, le pire %5.1f %%\n", quoi, voix,
                    milliards, c.moyenne, c.centieme, c.pire);
        std::fflush(stdout);
    };
    dire("la démo, côté Atelier, cinq pistes", la_demo_cote_atelier());
    dire("la démo poussée, cinq pistes pleines", la_demo_poussee());
    dire("la démo poussée à huit pistes pleines", la_demo_poussee_a_huit());
    dire("les mêmes huit pistes, sans une note ni un effet", seulement(la_demo_poussee_a_huit(), -1));
    // Les mêmes notes sur cinq pistes, puis sur huit, sans un effet de plus : ce que coûtent les voix seules.
    const auto sans_effets = [](lien::ProjetDit p) {
        for (const std::uint8_t t : LES_PISTES)
            for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) p.noter(msg::Effet{t, e, 0});
        return p;
    };
    dire("les cinq pistes pleines, sans leurs effets", sans_effets(la_demo_poussee()));
    dire("les huit pistes pleines, sans leurs effets", sans_effets(la_demo_poussee_a_huit()));
}

// Combien de fils. Ce que coûte chaque piste à chaque tour, mesurée seule ; puis les tours refaits sur le papier, les
// pistes prises dans l'ordre par le premier fil libre, comme le fait l'équipe. Le fil du son fait ensuite le reste seul.
BANC(huit_pistes_combien_de_fils) {
    const lien::ProjetDit projet = la_demo_poussee_a_huit();
    const TempsDesBlocs reste = mesurer(seulement(projet, -1), TOUR);
    std::array<TempsDesBlocs, PISTES> pistes;
    for (std::size_t k = 0; k < pistes.size(); k++) {
        pistes[k] = mesurer(seulement(projet, LES_PISTES[k]), TOUR);
        double somme = 0;
        for (std::size_t i = 0; i < reste.size(); i++) {
            pistes[k][i] = std::max(0.0, pistes[k][i] - reste[i]);
            somme += pistes[k][i];
        }
        std::printf("    la tranche %2d, seule : %5.2f %% d'un cœur\n", LES_PISTES[k], 100 * somme / (static_cast<double>(reste.size()) * TOUR / F));
    }
    std::printf("    Le tour le plus long que verrait le fil du son, en part de sa durée (99 sur 100 ; le pire), selon le nombre de\n");
    std::printf("    fils, lui compris : tous sur des cœurs rapides ; puis ceux d'après le quatrième sur un cœur économe, 2,5 fois plus lent.\n");
    for (const std::size_t combien : {PISTES, PISTES_DE_LA_DS})
        for (std::size_t fils = 1; fils <= combien; fils++) {
            Part parts[2];
            for (const bool lents : {false, true}) {
                TempsDesBlocs tours;
                for (std::size_t i = 0; i < reste.size(); i++) {
                    std::vector<double> libre(fils, 0.0);
                    for (std::size_t k = 0; k < combien; k++) {
                        const auto w = static_cast<std::size_t>(std::min_element(libre.begin(), libre.end()) - libre.begin());
                        libre[w] += pistes[k][i] * (lents && w >= 4 ? 2.5 : 1.0);
                    }
                    tours.push_back(reste[i] + *std::max_element(libre.begin(), libre.end()));
                }
                parts[lents ? 1 : 0] = en_part(tours, TOUR);
            }
            std::printf("    %zu pistes, %zu fil%s : %5.1f %% ; %5.1f %%   (cœurs économes : %5.1f %% ; %5.1f %%)\n", combien, fils, fils > 1 ? "s" : " ", parts[0].centieme,
                        parts[0].pire, parts[1].centieme, parts[1].pire);
        }
}

// À écouter : seize mesures.
ECOUTE(huit_pistes_un_morceau) {
    outils::Rendu quoi;
    quoi.mesures = 16;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(le_morceau_a_huit().en_trames(), essais::dossier_ecoute() + "/huit-pistes.wav", quoi, faits, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
    else std::printf("    %s : %.1f s, %.1f LUFS, vraie crête %.1f dB\n", faits.fichiers.at(0).c_str(), faits.secondes, faits.intensite, 20 * std::log10(faits.vraie_crete));
}

// Le niveau de chacune de ses pistes : aucune ne doit se perdre dans les autres.
BANC(huit_pistes_niveaux_du_morceau) {
    const essais::Dossier d;
    outils::Rendu quoi;
    quoi.mesures = 4;
    quoi.pistes = true;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(le_morceau_a_huit().en_trames(), d / "pistes", quoi, faits, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
    for (const std::string& f : faits.fichiers) {
        const Niveaux n = niveaux(essais::lire_wav(f).gauche);
        std::printf("    %-16s crête %6.1f dB, %6.1f dB RMS\n", f.substr(f.rfind('/') + 1).c_str(), n.crete_db, n.rms_db);
    }
}
