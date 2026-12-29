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
Geste mesurer_geste(const Faire& avant, const Faire& geste, const Faire& puis = {}, int places = 3, double frequence = 48000) {
    Geste m;
    for (int k = 0; k < places; k++) {
        Etabli e({frequence});
        tenir(e);
        avant(e);
        e.note(0, NOTE, 127);
        e.rendre(0.5 + k * 3 * TOUR / frequence);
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
    VERIFIER(tous.size() == 26 && en_retard == 13);     // « plugin » compris, vide ; plein : essais/plugins/son.cpp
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

// ---- Les réglages que lit un effet qu'on n'entend pas encore, ou plus (S41 et S46 ensemble). Celui qui arrive ou
// qui revient lit ceux du moment ; celui qui s'éteint, ses derniers, la table étant déjà au suivant.
namespace {

// Verrouille la sortie de l'Égaliseur de l'emplacement 0, à ce tour ; la rend à cet autre.
struct VerrouDeSortie : Meneur {
    double valeur = 0;
    int pose = 0, rendu = 1 << 30, tours = 0;
    void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        const int ici = tours++;
        if (ici != pose && ici != rendu) return;
        Evenement e;
        e.sorte = ici == pose ? atelier::Sorte::Reglage : atelier::Sorte::ReglageRendu;
        e.quand = 17;
        e.id = reg::id::egaliseur_sortie;
        e.valeur = valeur;
        file.ajouter(e);
    }
};

void des_tours(Etabli& e, Son& s, int combien) {
    for (int k = 0; k < combien; k++) ajouter(s, e.rendre(TOUR / 48000.0));
}

double crete_db(const Son& s) { return niveaux(s.g).crete_db; }

}  // namespace

ESSAI(effets_celui_qui_arrive_lit_les_reglages_du_moment) {
    // Un Égaliseur posé sous la note, et le même qui était là depuis toujours : ce qui change pendant qu'il tourne
    // sourd (5 tours), puis pendant qu'il monte (4), vaut pour les deux. Une fois arrivé, c'est le même son.
    const auto jouer = [](bool d_avance, int quand, bool verrou) {
        Etabli e;
        tenir(e);
        if (d_avance) e.effet(0, 0, "egaliseur");
        e.note(0, NOTE, 127);
        e.rendre(0.3);
        if (!d_avance) e.effet(0, 0, "egaliseur");
        VerrouDeSortie v;
        v.valeur = -12;
        v.pose = quand;
        if (verrou) e.moteur().mener(&v);
        Son s;
        des_tours(e, s, quand);
        if (!verrou) e.regler(0, "egaliseur.sortie", -12, 0);
        des_tours(e, s, 40 - quand);
        e.moteur().mener(nullptr);
        return s;
    };
    for (const bool verrou : {false, true})
        for (const int quand : {1, 3, 7}) {
            const Son pose = jouer(false, quand, verrou), la = jouer(true, quand, verrou);
            // Arrivé 112 + 240 + 240 trames après : dix tours.
            const double de = 10 * TOUR / 48000.0, ecart = nul_db(la.depuis(de).g, pose.depuis(de).g);
            if (ecart > -60) std::printf("    %s au tour %d : %.0f dB d'écart\n", verrou ? "verrouillé" : "réglé", quand, ecart);
            VERIFIER(ecart < -60);
            VERIFIER_PROCHE(crete_db(pose.depuis(30 * TOUR / 48000.0)), crete_db(la.depuis(0, 0.001)) - 12, 0.5);
        }
}

ESSAI(effets_rallume_il_lit_ce_qu_on_a_regle_pendant_qu_il_dormait) {
    // Réglé coupé, ou réglé depuis toujours : rallumés au même instant, le même son au bit près.
    const auto jouer = [](bool pendant) {
        Etabli e;
        tenir(e);
        e.effet(0, 0, "egaliseur");
        e.regler(0, "egaliseur.sortie", pendant ? 12 : -12, 0);
        e.note(0, NOTE, 127);
        e.rendre(0.2);
        e.regler(0, "emplacement.actif", 0, 0);
        e.rendre(0.1);
        e.regler(0, "egaliseur.sortie", -12, 0);
        e.rendre(0.1);
        e.regler(0, "emplacement.actif", 1, 0);
        return e.rendre(0.2);
    };
    const Son s = jouer(true);
    VERIFIER(empreinte(s) == empreinte(jouer(false)));
    VERIFIER(crete_db(s.depuis(0, 0.005)) - crete_db(s.depuis(0.1)) > 11);
}

ESSAI(effets_celui_qui_s_eteint_garde_ses_derniers_reglages) {
    Etabli e;
    tenir(e);
    e.effet(0, 0, "egaliseur");
    e.regler(0, "egaliseur.sortie", 12, 0);
    e.note(0, NOTE, 127);
    e.rendre(0.2);
    const double plein = crete_db(e.rendre(0.05));
    // Baissé, puis retiré : il remonte au son tel quel sans repasser par ses 12 dB d'avant.
    e.regler(0, "egaliseur.sortie", -24, 0);
    e.rendre(0.1);
    e.effet(0, 0, "");
    VERIFIER_PROCHE(crete_db(e.rendre(0.05)), plein - 12, 0.1);
    // Rendu, monté, puis retiré encore : il part de ses 12 dB, et non du premier départ.
    e.effet(0, 0, "egaliseur");
    e.regler(0, "egaliseur.sortie", 12, 0);
    e.rendre(0.1);
    e.effet(0, 0, "");
    VERIFIER(crete_db(e.rendre(0.006)) > plein - 3);
    // Un pas verrouille sa sortie, et on le retire là : il s'éteint verrouillé.
    e.effet(0, 0, "egaliseur");
    e.regler(0, "egaliseur.sortie", 12, 0);
    e.rendre(0.1);
    VerrouDeSortie v;
    v.valeur = -24;
    e.moteur().mener(&v);
    e.rendre(0.05);
    e.effet(0, 0, "");
    VERIFIER_PROCHE(crete_db(e.rendre(0.05)), plein - 12, 0.1);
    e.moteur().mener(nullptr);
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

// ---- Ranger (S620) : tirer un effet dans la chaîne, en jouant.

namespace {
// Une distorsion, un égaliseur qui lui ôte du grave, un écho court, un chorus lent : quatre effets dont l'ordre s'entend.
void quatre_effets(Etabli& e, const std::array<int, 4>& ou) {
    e.effet(0, ou[0], "distorsion");
    e.regler(0, "distorsion.gain", 18, ou[0]);
    e.effet(0, ou[1], "egaliseur");
    e.regler(0, "egaliseur.bande1_gain", -12, ou[1]);
    e.effet(0, ou[2], "echo");
    e.regler(0, "echo.synchro", 0, ou[2]);
    e.regler(0, "echo.temps", 40, ou[2]);
    e.regler(0, "echo.derive", 0, ou[2]);
    e.regler(0, "echo.retour", 0, ou[2]);
    e.effet(0, ou[3], "limiteur");
}
// Ce qui les sépare, en dB sous le second.
double ecart_db(const Son& a, const Son& b) {
    double e = 0, n = 1e-30;
    for (std::size_t i = 0; i < std::min(a.g.size(), b.g.size()); i++) {
        e += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]);
        n += b.g[i] * b.g[i];
    }
    return 10 * std::log10(e / n + 1e-30);
}
}  // namespace

// Sous une note tenue, un filtre mené par un LFO se range derrière un autre effet : rien là-haut. À 44,1 kHz aussi : le fondu
// n'y finit pas au bout d'un tour, et l'échange attend, lui, la fin du sien.
ESSAI(effets_ranger_sans_clic) {
    for (const double frequence : {48000.0, 44100.0}) for (const char* autre : {"limiteur", "egaliseur", "chorus"}) {
        const Faire avant = [autre](Etabli& e) {
            e.effet(0, 0, "fx_filtre");
            e.regler(0, "fx_filtre.coupure", 1200, 0);
            e.effet(0, 1, autre);
            e.regler(0, "lfo1.vitesse", 3);
            e.fil(0, 0, 1, "fx_filtre.coupure", 30, 0);
        };
        // Le fil suit son effet : il se redit à sa place neuve, comme le fait l'app.
        const Faire ranger = [](Etabli& e) {
            e.moteur().deplacer_effet(0, 0, 1);
            e.fil(0, 0, 1, "fx_filtre.coupure", 30, 1);
        };
        const Geste m = mesurer_geste(avant, ranger, {}, 3, frequence);
        std::printf("    le Filtre derrière « %s », à %.1f kHz : %.0f dB là-haut (de lui-même : %.0f)\n", autre, frequence / 1000, m.pendant, m.de_lui_meme);
        VERIFIER(!m.claque());
    }
}

// Tiré de plusieurs places d'un coup, les ordres arrivent avant que le premier fondu ait fini : aucun ne se perd, et ce
// qu'on règle entre-temps va au bon effet. La chaîne est alors celle qu'on aurait posée dans cet ordre.
ESSAI(effets_ranger_plusieurs_fois_dans_le_meme_fondu) {
    const auto finir = [](Etabli& e) {
        e.rendre(1.0);
        return e.rendre(0.2);
    };
    const auto partir = [](Etabli& e) {
        tenir(e);
        e.regler(0, "osc1.phase", 0);
    };
    Etabli a;
    partir(a);
    quatre_effets(a, {0, 1, 2, 3});
    a.note(0, NOTE, 127);
    a.rendre(0.2);
    a.moteur().deplacer_effet(0, 0, 1);
    a.moteur().deplacer_effet(0, 1, 2);
    a.moteur().deplacer_effet(0, 2, 3);
    // L'égaliseur est maintenant le premier, la distorsion la dernière.
    a.regler(0, "egaliseur.bande2_gain", 6, 0);
    a.regler(0, "distorsion.gain", 24, 3);
    a.effet(0, 2, "");
    const Son range = finir(a);

    Etabli b;
    partir(b);
    quatre_effets(b, {3, 0, 1, 2});
    b.note(0, NOTE, 127);
    b.rendre(0.2);
    b.regler(0, "egaliseur.bande2_gain", 6, 0);
    b.regler(0, "distorsion.gain", 24, 3);
    b.effet(0, 2, "");
    const Son pose = finir(b);
    const double e = ecart_db(range, pose);
    std::printf("    trois déplacements dans le même fondu, contre la chaîne posée dans cet ordre : %.0f dB\n", e);
    VERIFIER(e < -90);
}

namespace {
// Verrouille un réglage de la piste 0 au tour « pose », et le rend au tour « rend ».
struct UnVerrou : Meneur {
    std::uint16_t id = 0, rang = 0;
    double valeur = 0;
    int pose = 0, rend = 0, tours = 0;
    std::uint16_t rang_rendu = 0;
    void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        tours++;
        if (tours != pose && tours != rend) return;
        Evenement e;
        e.sorte = tours == pose ? Sorte::Reglage : Sorte::ReglageRendu;
        e.tranche = 0;
        e.rang = tours == pose ? rang : rang_rendu;
        e.id = id;
        e.valeur = valeur;
        file.ajouter(e);
    }
};
}  // namespace

// Un pas verrouille un effet pendant qu'il se range. Le séquenceur le nomme déjà à sa place neuve, où un autre est encore :
// le verrou va au bon effet, et n'en laisse rien à l'autre une fois rendu. Posé avant, il le rend à la place d'avant : là où
// il l'a posé.
ESSAI(effets_ranger_un_verrou_suit_son_effet) {
    struct Cas {
        const char* quoi;
        int pose, rend;             // les tours où le verrou se pose et se rend ; l'effet se range au centième
        bool avant;                 // posé à la place d'avant
    };
    constexpr int RANGE = 100;
    for (const Cas& c : {Cas{"posé pendant le fondu", 102, 1100, false}, Cas{"rendu pendant le fondu", 50, 102, true}, Cas{"rendu bien après", 50, 1100, true}}) {
        Son sons[2][2];
        for (const int range : {0, 1}) {
            Etabli e;
            tenir(e);
            e.regler(0, "osc1.phase", 0);
            quatre_effets(e, range != 0 ? std::array<int, 4>{0, 1, 2, 3} : std::array<int, 4>{3, 0, 1, 2});
            e.note(0, NOTE, 127);
            e.rendre(0.2);
            UnVerrou v;
            v.id = reg::id::egaliseur_bande1_gain;
            v.valeur = 12;
            v.pose = c.pose;
            v.rend = c.rend;
            v.rang = v.rang_rendu = c.avant && range != 0 ? 1 : 0;
            e.moteur().mener(&v);
            e.rendre(RANGE * TOUR / 48000.0);
            if (range != 0) e.moteur().deplacer_effet(0, 0, 3);      // la distorsion au bout : l'égaliseur devient le premier
            // Une seconde : ce que le limiteur et l'écho gardaient du trou est passé.
            e.rendre((1000 - RANGE) * TOUR / 48000.0);
            sons[range][0] = e.rendre(0.1);
            e.rendre(1);
            sons[range][1] = e.rendre(0.1);
            e.moteur().mener(nullptr);
        }
        const double tenu = ecart_db(sons[1][0], sons[0][0]), rendu = ecart_db(sons[1][1], sons[0][1]);
        std::printf("    un verrou %s : %.0f dB d'écart avec la chaîne posée dans cet ordre, %.0f une fois rendu\n", c.quoi, tenu, rendu);
        VERIFIER(tenu < -90 && rendu < -90);
    }
}
