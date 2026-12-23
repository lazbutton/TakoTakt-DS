// TakoTakt Atelier : poser, retirer, rendre, éteindre et rallumer un effet sous une note tenue (S46).
//
// Un effet qui a du retard (il suréchantillonne, ou il anticipe) se pose sur un son qui dure : son d'entrée
// retardé d'autant, puis le sien, qui ne vient qu'après ce retard. S42 l'avait entendu claquer dans l'app
// (−49 dB au-dessus de 3,5 kHz). Ici, chaque effet du registre, chaque geste, dans le moteur entier.
//
// La mesure : un sinus grave tenu n'a rien au-dessus de 3,5 kHz. Ce qui s'y montre pendant le geste est un
// claquement, sauf ce que l'effet y met de lui-même une fois là (une saturation, des bits) : on le compte.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <string>
#include <thread>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "noyau/modules.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double VISEE_DB = -90;

// Les effets du registre, par le nom de leur module.
std::vector<std::string> tous_les_effets() {
    std::vector<std::string> noms;
    for (std::size_t k = 0; k < reg::NB_REGLAGES; k++) {
        const reg::Reglage& r = reg::REGLAGES[k];
        if (r.portee != reg::Portee::effet || (r.code >> 8) == reg::code_module::emplacement) continue;
        const std::string id = r.id, nom = id.substr(0, id.find('.'));
        if (noms.empty() || noms.back() != nom) noms.push_back(nom);
    }
    return noms;
}

int retard_de_l_effet(const std::string& nom) {
    for (std::size_t k = 0; k < reg::NB_REGLAGES; k++) {
        const std::string id = reg::REGLAGES[k].id;
        if (id.substr(0, id.find('.')) != nom) continue;
        const auto effet = fabrique::effet(static_cast<std::uint8_t>(reg::REGLAGES[k].code >> 8));
        Contexte ctx;
        effet->preparer(ctx);
        return effet->retard();
    }
    return 0;
}

// Le plus haut qu'on voie entre 3,5 et 20 kHz, sous la crête du sinus, dans des fenêtres de 43 ms.
double la_haut(const Son& s) {
    constexpr std::size_t N = 2048, PAS = 512;
    double pire = SILENCE_DB;
    for (const Signal* c : {&s.g, &s.d})
        for (std::size_t a = 0; a + N <= c->size(); a += PAS) {
            const Signal bout(c->begin() + static_cast<std::ptrdiff_t>(a), c->begin() + static_cast<std::ptrdiff_t>(a + N));
            pire = std::max(pire, spectre(bout, s.frequence).pic(3500, 20000));
        }
    return pire;
}

// Un sinus tenu à 208 Hz : une demi-période y fait à peu près le retard d'un suréchantillonnage à 48 kHz, là où
// passer du son tel quel au son retardé fait le plus grand écart.
void tenir(Etabli& e) {
    e.regler(0, "osc1.onde", 3);
    e.regler(0, "filtre1.actif", 0);
}
constexpr int NOTE = 56;

struct Geste {
    double pendant = SILENCE_DB;        // là-haut, pendant le geste
    double de_lui_meme = SILENCE_DB;    // avant et après, quand rien ne bouge
    bool claque() const { return pendant >= std::max(VISEE_DB, de_lui_meme + 1); }
};

void ajouter(Son& a, const Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

using Faire = std::function<void(Etabli&)>;

// « avant » : ce qui est posé d'avance ; « geste » : ce qu'on fait sous la note, à trois places de l'onde ;
// « puis » : ce qu'on fait 50 ms après.
Geste mesurer_geste(const Faire& avant, const Faire& geste, const Faire& puis = {}, int places = 3) {
    Geste m;
    for (int k = 0; k < places; k++) {
        Etabli e;
        tenir(e);
        avant(e);
        e.note(0, NOTE, 127);
        e.rendre(0.5 + k * 3 * TOUR / 48000.0);
        m.de_lui_meme = std::max(m.de_lui_meme, la_haut(e.rendre(0.1)));
        // Le son d'avant avec celui d'après : une fenêtre ne voit rien de ce qui tombe à son tout début.
        Son s = e.rendre(0.05);
        geste(e);
        if (puis) {
            ajouter(s, e.rendre(0.05));
            puis(e);
        }
        ajouter(s, e.rendre(0.12));
        m.pendant = std::max(m.pendant, la_haut(s));
        e.rendre(0.3);
        m.de_lui_meme = std::max(m.de_lui_meme, la_haut(e.rendre(0.1)));
    }
    return m;
}

void rien(Etabli&) {}

// Quatre mesures à la fois : chacune a son moteur, elles ne se partagent rien.
void a_plusieurs(std::size_t combien, const std::function<void(std::size_t)>& faire) {
    std::atomic<std::size_t> suivant{0};
    std::vector<std::thread> fils;
    for (int f = 0; f < 4; f++)
        fils.emplace_back([&] {
            for (std::size_t k; (k = suivant.fetch_add(1)) < combien;) faire(k);
        });
    for (std::thread& f : fils) f.join();
}

// Les cinq gestes sur un effet, l'un après l'autre.
constexpr const char* GESTES[] = {"posé", "retiré", "retrait annulé", "éteint", "rallumé"};
std::array<Geste, 5> les_cinq_gestes(const std::string& nom, int places) {
    const auto module = [&nom](Etabli& e) {
        e.effet(0, 0, nom);
        // Ces deux-là mettent d'eux-mêmes de l'aigu dans un sinus, et cacheraient un claquement : adoucis.
        if (nom == "distorsion") e.regler(0, "distorsion.gain", 0, 0);
        if (nom == "hachoir") e.regler(0, "hachoir.lissage", 100, 0);
    };
    const auto retire = [](Etabli& e) { e.effet(0, 0, ""); };
    const auto eteint = [&module](Etabli& e) {
        module(e);
        e.regler(0, "emplacement.actif", 0, 0);
    };
    return {mesurer_geste(rien, module, {}, places), mesurer_geste(module, retire, {}, places), mesurer_geste(module, retire, module, places),
            mesurer_geste(module, [](Etabli& e) { e.regler(0, "emplacement.actif", 0, 0); }, {}, places),
            mesurer_geste(eteint, [](Etabli& e) { e.regler(0, "emplacement.actif", 1, 0); }, {}, places)};
}

}  // namespace

// Les treize effets qui ont du retard, et les autres : aucun geste ne claque. Sous un sanitaire, un effet sur
// cinq : le chemin est le même pour tous.
ESSAI(effets_poser_retirer_rallumer_sans_clic) {
    std::vector<std::string> noms;
    int en_retard = 0;
    const std::vector<std::string> tous = tous_les_effets();
    for (std::size_t k = 0; k < tous.size(); k += sous_sanitaire() ? 5 : 1) noms.push_back(tous[k]);
    for (const std::string& nom : tous) en_retard += retard_de_l_effet(nom) > 0;
    VERIFIER(tous.size() == 25 && en_retard == 13);
    std::vector<std::array<Geste, 5>> mesures(noms.size());
    a_plusieurs(noms.size(), [&](std::size_t k) { mesures[k] = les_cinq_gestes(noms[k], sous_sanitaire() ? 1 : 2); });
    double pire = SILENCE_DB;
    for (std::size_t k = 0; k < noms.size(); k++)
        for (std::size_t g = 0; g < 5; g++) {
            const Geste& m = mesures[k][g];
            pire = std::max(pire, m.pendant);
            if (m.claque()) std::printf("    %s, %s : %.0f dB là-haut (de lui-même : %.0f)\n", noms[k].c_str(), GESTES[g], m.pendant, m.de_lui_meme);
            VERIFIER(m.pendant < VISEE_DB);
        }
    std::printf("    %zu effets, cinq gestes : %.0f dB au plus entre 3,5 et 20 kHz\n", noms.size(), pire);
}

// Un effet en retard posé sur une piste : les autres l'attendent (Atelier::aligner), leur son glisse à sa place.
ESSAI(effets_poser_sur_la_piste_d_a_cote_sans_clic) {
    const Faire pose = [](Etabli& e) { e.effet(1, 0, "limiteur"); }, retire = [](Etabli& e) { e.effet(1, 0, ""); };
    const Geste p = mesurer_geste(rien, pose, {}, 1), r = mesurer_geste(pose, retire, {}, 1);
    std::printf("    un Limiteur posé sur la piste d'à côté : %.0f dB ; retiré : %.0f dB\n", p.pendant, r.pendant);
    VERIFIER(p.pendant < VISEE_DB && r.pendant < VISEE_DB);
}

// Des gestes plus rapides que leurs fondus : un effet remplacé avant d'être arrivé, retiré et rendu aussitôt.
ESSAI(effets_des_gestes_qui_se_bousculent_sans_clic) {
    Etabli e;
    tenir(e);
    e.effet(0, 0, "egaliseur");
    e.note(0, NOTE, 127);
    e.rendre(0.5);
    Son s = e.rendre(0.05);
    for (const char* nom : {"", "limiteur", "egaliseur", "", "chorus", "", "egaliseur", "limiteur", "egaliseur"}) {
        e.effet(0, 0, nom);
        ajouter(s, e.rendre(0.003));
    }
    ajouter(s, e.rendre(0.15));
    const double haut = la_haut(s);
    std::printf("    neuf gestes en 27 ms : %.0f dB\n", haut);
    VERIFIER(haut < VISEE_DB);
    // Le dernier posé est bien celui qu'on entend : un Égaliseur à plat, qui rend le son tel quel.
    VERIFIER_PROCHE(niveaux(e.rendre(0.1).g).crete_db, niveaux(s.depuis(0, 0.05).g).crete_db, 0.01);
}

// Posé coupé, puis remplacé avant que le retard n'ait fini de changer : il n'a jamais calculé, et n'a donc aucun
// réglage à garder. Calculer avec des zéros donnerait des « pas un nombre », que la chaîne garderait.
ESSAI(effets_pose_coupe_puis_remplace_aussitot) {
    for (const std::string& nom : tous_les_effets()) {
        Etabli e;
        tenir(e);
        e.note(0, NOTE, 127);
        e.rendre(0.2);
        e.effet(0, 0, nom);
        e.regler(0, "emplacement.actif", 0, 0);
        for (int tours = 0; tours < 4; tours++) e.rendre(TOUR / 48000.0);
        e.effet(0, 0, "limiteur");
        const Son s = e.rendre(0.1);
        const bool des_nombres = std::all_of(s.g.begin(), s.g.end(), [](double x) { return std::isfinite(x); });
        if (!des_nombres) std::printf("    %s : pas un nombre\n", nom.c_str());
        VERIFIER(des_nombres);
        VERIFIER(la_haut(s.depuis(0.002)) < -40 && niveaux(e.rendre(0.05).g).crete_db > -1);
    }
}

// Posé avant la première note, il est là dès qu'elle part : rien n'attend sur du silence.
ESSAI(effets_sur_du_silence_il_est_deja_la) {
    auto jouer = [](bool d_avance) {
        Etabli e;
        tenir(e);
        e.effet(0, 0, "tremolo");
        e.regler(0, "tremolo.profondeur", 0, 0);
        e.regler(0, "tremolo.melange", 100, 0);
        if (d_avance) e.rendre(0.05);
        e.note(0, NOTE, 127);
        return e.rendre(0.05);
    };
    VERIFIER(niveaux(jouer(false).g).crete_db > -1 && niveaux(jouer(true).g).crete_db > -1);
}

// Le tableau, effet par effet, à trois places de l'onde (make -C mac banc).
BANC(effets_poser) {
    std::printf("    %-13s %6s | %-13s | %-13s | %-13s | %-13s | %-13s\n", "effet", "retard", GESTES[0], GESTES[1], GESTES[2], GESTES[3], GESTES[4]);
    const std::vector<std::string> noms = tous_les_effets();
    std::vector<std::array<Geste, 5>> mesures(noms.size());
    a_plusieurs(noms.size(), [&](std::size_t k) { mesures[k] = les_cinq_gestes(noms[k], 3); });
    for (std::size_t k = 0; k < noms.size(); k++) {
        std::printf("    %-13s %6d", noms[k].c_str(), retard_de_l_effet(noms[k]));
        for (const Geste& m : mesures[k]) std::printf(" | %5.0f (%4.0f)%s", m.pendant, m.de_lui_meme, m.claque() ? "!" : " ");
        std::printf("\n");
    }
}

// Un Écho coupé pendant qu'il répète, rallumé dans le silence : ce qu'il gardait ne revient pas.
ESSAI(effets_rallume_il_a_tout_oublie) {
    Etabli e;
    tenir(e);
    e.effet(0, 0, "echo");
    e.regler(0, "echo.synchro", 0, 0);
    e.regler(0, "echo.temps", 400, 0);
    e.regler(0, "echo.retour", 90, 0);
    e.note(0, NOTE, 127);
    e.rendre(0.3);
    e.relacher(0, NOTE);
    e.regler(0, "emplacement.actif", 0, 0);
    e.rendre(1);
    e.regler(0, "emplacement.actif", 1, 0);
    const double reste = niveaux(e.rendre(1).g).crete_db;
    std::printf("    ce qui revient d'un Écho rallumé une seconde après : %.0f dB\n", reste);
    VERIFIER(reste < -100);
}
