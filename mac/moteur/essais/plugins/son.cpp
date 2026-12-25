// TakoTakt Atelier : le son d'un plugin dans son emplacement. Son gain, son retard rattrapé, ce qu'il devient quand on le
// pose, le coupe, le règle ; et ce qu'on entend quand il n'est pas là, ou qu'il rend n'importe quoi.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <span>
#include <string>
#include <thread>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "plugins/outils_plugins.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais;
using plugins::Loge;

namespace {

// Pose l'effet « plugin » dans un emplacement de l'établi, et rend sa loge, vide.
std::shared_ptr<Loge> poser(Etabli& e, int tranche, int emplacement) {
    Loge::prendre_les_neuves();
    VERIFIER(e.effet(tranche, emplacement, "plugin"));
    const auto neuves = Loge::prendre_les_neuves();
    VERIFIER(neuves.size() == 1);
    return neuves.empty() ? nullptr : neuves[0];
}

// Un sinus tenu à 208 Hz (le même que essais/effets/poser.cpp) : rien n'en est au-dessus de 3,5 kHz.
void tenir(Etabli& e, int piste = 0) {
    e.regler(piste, "osc1.onde", 3);
    e.regler(piste, "filtre1.actif", 0);
    e.note(piste, 56, 110);
}

double la_haut(const Son& s) {
    double pire = SILENCE_DB;
    for (const Signal* c : {&s.g, &s.d})
        for (std::size_t a = 0; a + 2048 <= c->size(); a += 512) {
            const Signal bout(c->begin() + static_cast<std::ptrdiff_t>(a), c->begin() + static_cast<std::ptrdiff_t>(a + 2048));
            pire = std::max(pire, spectre(bout, s.frequence).pic(3500, 20000));
        }
    return pire;
}

Signal fin(const Signal& s, std::size_t depuis) { return {s.begin() + static_cast<std::ptrdiff_t>(depuis), s.end()}; }

}  // namespace

ESSAI(plugins_le_gain_attendu_au_retard_dit) {
    // Sans lui, puis avec lui à ×0,5 : le même son, 6,02 dB plus bas, plus tard de ce qu'il annonce.
    Signal sans;
    for (const double frequence : {44100.0, 48000.0, 96000.0}) {
        Son s[2];
        int retard[2] = {};
        for (int k = 0; k < 2; k++) {
            Etabli e({frequence, 0, true, 1});
            if (k == 1) {
                const auto loge = poser(e, 0, 0);
                loge->installer(charge(GAIN, etat_du_gain(0.25, 300.0 / RETARD_DU_PLUGIN), frequence));
                VERIFIER(loge->retard() == TOUR + 300);
            }
            e.note(0, 69, 127);
            s[k] = e.rendre(0.4);
            retard[k] = e.moteur().retard();
        }
        VERIFIER(retard[1] == retard[0] + TOUR + 300);
        Signal attendu(s[0].g.size(), 0.0);
        for (std::size_t i = static_cast<std::size_t>(TOUR + 300); i < attendu.size(); i++) attendu[i] = 0.5 * s[0].g[i - TOUR - 300];
        VERIFIER(niveaux(s[0].g).crete_db > -20);
        // (Le sien commence plus tard : la même durée de l'un et de l'autre.)
        VERIFIER_PROCHE(niveaux(s[1].g).crete_db - niveaux(attendu).crete_db, 0, 0.0001);
        VERIFIER_PROCHE(niveaux(attendu).crete_db - niveaux(s[0].g).crete_db, -6.02, 0.01);
        // Le plugin calcule en 64 bits : ce qui reste est zéro, exactement.
        VERIFIER(nul_db(attendu, s[1].g) == SILENCE_DB);
    }
}

ESSAI(plugins_un_retard_long_n_en_decale_aucune) {
    // La même note sur deux pistes, l'une à travers un plugin qui retarde de 8 192 trames (le double du plus long de nos
    // effets) et ne fait rien d'autre : chacune seule rend le même son, au même instant, dès la première note.
    for (const double retard : {0.0, 0.1, 1.0}) {
        Son seule[2];
        for (int k = 0; k < 2; k++) {
            Etabli e({48000, 0, true, 1});
            const auto loge = poser(e, 0, 3);
            loge->installer(charge(GAIN, etat_du_gain(0.5, retard)));
            for (int t : {0, 1}) e.regler(t, "melange.osc1", 20);
            e.regler(k, "tranche.solo", 1);
            e.note(0, 69, 127);
            e.note(1, 69, 127);
            seule[k] = e.rendre(0.5);
            VERIFIER(e.moteur().alignement().pistes >= loge->retard() && loge->retard() == TOUR + static_cast<int>(std::lround(retard * RETARD_DU_PLUGIN)));
        }
        VERIFIER(niveaux(seule[0].g).crete_db > -20);
        VERIFIER(nul_db(seule[0].g, seule[1].g) == SILENCE_DB && nul_db(seule[0].d, seule[1].d) == SILENCE_DB);
    }
}

ESSAI(plugins_absent_ou_coupe_le_son_passe_au_bit_pres) {
    // L'effet posé sans plugin : rien n'a changé, pas même d'une trame. Le plugin coupé : l'entrée, retardée de lui.
    Son temoin, vide, coupe, a_zero;
    int plus_tard = 0;
    for (Son* s : {&temoin, &vide, &coupe, &a_zero}) {
        Etabli e({48000, 0, true, 1});
        if (s != &temoin) {
            const auto loge = poser(e, 0, 1);
            if (s != &vide) loge->installer(charge(GAIN, etat_du_gain(0.1, 0.02)));
            if (s == &coupe) e.regler(0, "emplacement.actif", 0, 1);
            if (s == &a_zero) e.regler(0, "plugin.melange", 0, 1);
            if (s != &vide) plus_tard = loge->retard();
        }
        e.note(0, 64, 100);
        *s = e.rendre(0.3);
    }
    VERIFIER(niveaux(temoin.g).crete_db > -20 && plus_tard > TOUR);
    VERIFIER(empreinte(temoin) == empreinte(vide));
    for (const Son* s : {&coupe, &a_zero}) VERIFIER(nul_db(temoin.g, s->g, plus_tard) == SILENCE_DB && nul_db(temoin.d, s->d, plus_tard) == SILENCE_DB);
}

ESSAI(plugins_arriver_partir_se_couper_ne_claque_pas) {
    // Sous un sinus tenu, chaque geste, plusieurs fois : ce qui paraît au-dessus de 3,5 kHz serait un claquement. Le son
    // tourne dans un autre fil, comme en jouant : la loge attend que l'emplacement se soit effacé.
    Etabli e({48000, 0, true, 1});
    const auto loge = poser(e, 0, 0);
    tenir(e);
    Son tout;
    std::atomic<bool> fini{false};
    std::atomic<std::size_t> rendues{0};
    std::thread carte([&] {
        while (!fini) {
            const Son s = e.rendre(512.0 / 48000);
            tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
            tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
            rendues = tout.g.size();
            std::this_thread::sleep_for(std::chrono::microseconds(200));
        }
    });
    struct Fait {
        int quoi;
        std::size_t de, a;
    };
    std::vector<Fait> faits;
    const auto attendre = [&](std::size_t trames) {
        for (const std::size_t jusqu_a = rendues + trames; rendues < jusqu_a;) std::this_thread::sleep_for(std::chrono::microseconds(200));
    };
    attendre(9600);
    const std::size_t debut = rendues;
    for (int fois = 0; fois < 4; fois++) {
        const auto geste = [&](int quoi, const auto& faire) {
            loge->ronde();
            attendre(static_cast<std::size_t>(700 * fois));
            const std::size_t de = rendues - 4096;
            faire();
            attendre(16000);
            faits.push_back({quoi, de, rendues});
        };
        geste(0, [&] { loge->installer(charge(GAIN, etat_du_gain(0.2, 0.05))); });
        geste(1, [&] { e.regler(0, "emplacement.actif", 0); });
        geste(2, [&] { e.regler(0, "emplacement.actif", 1); });
        // Un autre, plus en retard encore, à sa place ; puis son retard change ; puis plus rien.
        geste(3, [&] { loge->installer(charge(GAIN, etat_du_gain(0.8, 0.8))); });
        geste(4, [&] {
            loge->plugin()->regler(1, 0.1);
            loge->ronde();
        });
        geste(5, [&] { loge->installer(nullptr); });
    }
    fini = true;
    carte.join();
    const auto part = [&tout](std::size_t de, std::size_t a) {
        const auto i = static_cast<std::ptrdiff_t>(de), j = static_cast<std::ptrdiff_t>(a);
        return Son{Signal(tout.g.begin() + i, tout.g.begin() + j), Signal(tout.d.begin() + i, tout.d.begin() + j), 48000};
    };
    std::array<double, 6> pire;
    pire.fill(SILENCE_DB);
    for (const Fait& f : faits) {
        const Son s = part(f.de, f.a);
        pire[static_cast<std::size_t>(f.quoi)] = std::max(pire[static_cast<std::size_t>(f.quoi)], la_haut(s));
        // Et chaque geste s'est entendu : ×0,4, l'entrée, ×0,4, ×1,6, ×1,6, l'entrée.
        constexpr double VOLUMES[] = {-7.96, 0, -7.96, 4.08, 4.08, 0};
        const double seul = niveaux(part(debut - 4096, debut).g).rms_db;
        VERIFIER_PROCHE(niveaux(part(f.a - 4096, f.a).g).rms_db - seul, VOLUMES[f.quoi], 0.3);
    }
    std::printf("    arrive %.0f dB, se coupe %.0f, revient %.0f, change %.0f, retarde autrement %.0f, s'en va %.0f\n", pire[0], pire[1], pire[2], pire[3], pire[4], pire[5]);
    for (const double p : pire) VERIFIER(p < -90);
}

ESSAI(plugins_un_geste_s_entend_et_se_garde) {
    // Tourner un réglage pendant qu'il joue, comme le fait sa fenêtre : au bloc suivant. À l'arrêt : dans son état quand même.
    Etabli e({48000, 0, true, 1});
    const auto loge = poser(e, 0, 0);
    loge->installer(charge(GAIN));
    e.note(0, 69, 127);
    const Son avant = e.rendre(0.3);
    VERIFIER(!loge->plugin()->a_change());
    loge->plugin()->regler(0, 0.125);
    const Son apres = e.rendre(0.3);
    VERIFIER_PROCHE(niveaux(fin(apres.g, 4800)).rms_db - niveaux(fin(avant.g, 4800)).rms_db, -12.04, 0.05);
    VERIFIER(loge->plugin()->a_change() && !loge->plugin()->a_change());
    std::vector<std::uint8_t> etat;
    std::string pourquoi;
    VERIFIER(loge->plugin()->lire(etat, pourquoi) && reglages_du_gain(etat).gain == 0.125);
    // Plus rien ne joue : la ronde le lui fait prendre.
    e.relacher(0, 69);
    e.rendre(12);
    loge->ronde();
    loge->plugin()->regler(0, 0.75);
    loge->ronde();
    VERIFIER(!loge->plugin()->gestes_en_attente() && loge->plugin()->lire(etat, pourquoi) && reglages_du_gain(etat).gain == 0.75);
    // Son aiguille est allée à sa moitié qui montre.
    e.note(0, 69, 127);
    e.rendre(0.2);
    loge->ronde();
    VERIFIER(loge->plugin()->controle()->getParamNormalized(3) > 0.01);
}

ESSAI(plugins_son_retard_change_en_jouant) {
    Etabli e({48000, 0, true, 1});
    const auto loge = poser(e, 0, 0);
    loge->installer(charge(GAIN));
    tenir(e);
    e.rendre(0.3);
    VERIFIER(loge->retard() == TOUR && !loge->ronde());
    loge->plugin()->regler(1, 0.25);
    e.rendre(0.05);
    // Il demande à repartir : la ronde le fait, et le dit.
    VERIFIER(loge->ronde() && loge->retard() == TOUR + RETARD_DU_PLUGIN / 4);
    e.rendre(0.3);
    VERIFIER(e.moteur().alignement().pistes >= loge->retard() && !loge->ronde());
    // Le son est revenu, entier.
    const Son s = e.rendre(0.3);
    VERIFIER(la_haut(s) < -100 && niveaux(s.g).crete_db > -20);
}

ESSAI(plugins_n_importe_quoi_s_ecarte) {
    // Pas un nombre, un infini, une exception : rien n'en sort, le son passe sans lui, et après trois fautes il ne revient
    // plus. Le garde-fou de la tranche, lui, n'a rien eu à faire.
    for (const double folie : {0.3, 0.5, 0.7}) {
        Etabli e({48000, 0, true, 1});
        const auto loge = poser(e, 0, 0);
        loge->installer(charge(GAIN));
        tenir(e);
        const double normal = niveaux(e.rendre(0.3).depuis(0.1).g).rms_db;
        loge->plugin()->regler(2, folie);
        int fautes = 0;
        for (int k = 0; k < 10 && !loge->ecarte(); k++) {
            const Son s = e.rendre(0.1);
            VERIFIER(std::all_of(s.g.begin(), s.g.end(), [](double v) { return std::fabs(v) <= 1; }));
            fautes += loge->passe() ? 1 : 0;
            loge->ronde();
        }
        VERIFIER(loge->ecarte() && loge->passe() && fautes == 3);
        const Son s = e.rendre(0.4);
        VERIFIER_PROCHE(niveaux(s.depuis(0.1).g).rms_db, normal, 0.02);
        VERIFIER(e.moteur().ecartes() == 0);
        // Reposé, sage : il rejoue.
        loge->installer(charge(GAIN, etat_du_gain(0.25)));
        VERIFIER(!loge->ecarte());
        VERIFIER_PROCHE(niveaux(e.rendre(0.4).depuis(0.2).g).rms_db, normal - 6.02, 0.05);
    }
}

ESSAI(plugins_un_plugin_mono_en_32_bits) {
    // La moyenne des deux côtés y entre, et ce qu'il rend va aux deux.
    Son s[2];
    for (int k = 0; k < 2; k++) {
        Etabli e({48000, 0, true, 1});
        if (k == 1) {
            const auto loge = poser(e, 0, 0);
            loge->installer(charge(MONO));
            VERIFIER(loge->silence_s() >= 3600);        // sa queue est sans fin
        }
        e.note(0, 69, 127);
        s[k] = e.rendre(0.3);
    }
    Signal attendu(s[0].g.size(), 0.0);
    for (std::size_t i = TOUR; i < attendu.size(); i++) attendu[i] = 0.25 * (s[0].g[i - TOUR] + s[0].d[i - TOUR]);
    VERIFIER(nul_db(attendu, s[1].g) < -130 && s[1].g == s[1].d);
}

ESSAI(plugins_l_etat_est_un_vstpreset_et_un_faux_se_refuse) {
    const auto p = charge(GAIN);
    std::vector<std::uint8_t> etat, encore;
    std::string pourquoi;
    VERIFIER(p->donner(etat_du_gain(0.3, 0.125, 0), pourquoi) && p->lire(etat, pourquoi));
    // Aller, retour : les mêmes réglages ; les messages de l'hôte sont passés entre ses deux moitiés (le 1 de la seconde).
    plugins::EtatLu lu;
    VERIFIER(plugins::lire_etat(etat, lu) && lu.id == GAIN && lu.fenetre.size() == 8 && lu.fenetre[4] == 1);
    VERIFIER(std::string(etat.begin(), etat.begin() + 4) == "VST3" && std::string(etat.begin() + 8, etat.begin() + 40) == GAIN);
    const auto q = charge(GAIN);
    VERIFIER(q->donner(etat, pourquoi) && q->lire(encore, pourquoi));
    const ReglagesDuGain r = reglages_du_gain(encore);
    VERIFIER(r.gain == 0.3 && r.retard == 0.125 && r.folie == 0 && encore.size() == etat.size());
    // Sa seconde moitié a bien reçu le sien : son compteur a monté.
    VERIFIER(plugins::lire_etat(encore, lu) && lu.fenetre[0] == 1);
    // Refusés, et le plugin garde celui qu'il a : d'un autre, coupé n'importe où, abîmé, trop gros.
    VERIFIER(!q->donner(etat_du_gain(0.9, 0, 0, MONO), pourquoi) && pourquoi == "This state belongs to another plugin");
    for (std::size_t n = 0; n < etat.size(); n++) VERIFIER(!q->donner(std::span(etat).first(n), pourquoi));
    for (std::size_t i = 40; i < 48; i++) {
        std::vector<std::uint8_t> abime = etat;
        abime[i] ^= 0xFF;
        VERIFIER(!q->donner(abime, pourquoi));
    }
    std::vector<std::uint8_t> gros = etat;
    gros.resize(plugins::ETAT_MAX + 1);
    VERIFIER(!q->donner(gros, pourquoi));
    VERIFIER(q->lire(encore, pourquoi) && reglages_du_gain(encore).gain == 0.3);
    // Et des milliers d'autres, au hasard : aucun ne fait lire hors des octets donnés (AddressSanitizer le dirait).
    Hasard h(7);
    for (int k = 0; k < 20000; k++) {
        std::vector<std::uint8_t> x = etat;
        for (int m = 0; m < 1 + k % 6; m++) x[static_cast<std::size_t>(h.suivant() % x.size())] = static_cast<std::uint8_t>(h.suivant());
        if (!plugins::lire_etat(x, lu)) continue;
        for (const auto part : {lu.calcul, lu.fenetre})
            VERIFIER(part.empty() || (part.data() >= x.data() && part.data() + part.size() <= x.data() + x.size()));
    }
}

ESSAI(plugins_la_carte_change_de_frequence) {
    Etabli e({44100, 0, true, 1});
    const auto loge = poser(e, 0, 0);
    loge->installer(charge(GAIN, etat_du_gain(0.25, 0.01), 44100));
    e.note(0, 69, 127);
    e.rendre(0.1);
    // Il s'éteint, se règle et se rallume (le plugin d'essai plante si on le règle allumé).
    e.moteur().frequence(96000);
    VERIFIER(loge->frequence() == 96000 && !loge->passe());
    e.note(0, 69, 127);
    VERIFIER(niveaux(e.rendre(0.3).g).crete_db > -30);
}

BANC(plugins_ce_que_coute_la_loge) {
    // Un plugin qui ne fait presque rien : ce qui reste est à nous (amasser un bloc, la barrière, l'emplacement).
    const Signal b = bruit(0.3, 48000);
    double calcul[2] = {};
    for (int k = 0; k < 2; k++) {
        Etabli e;
        e.regler(0, "osc1.onde", 0);
        if (k == 1)
            for (int n = 0; n < 8; n++) poser(e, 0, n)->installer(charge(MONO));
        e.note(0, 48, 100);
        e.rendre(0.2);
        calcul[k] = calcul_s([&] { e.rendre(4); });
    }
    dire_cout("un emplacement « plugin », plugin d'essai compris", (calcul[1] - calcul[0]) / 8, 4);
}

ECOUTE(plugins_le_plugin_d_essai) {
    // La même note, puis à travers le plugin d'essai : deux fois moins fort, 21 ms plus tard. (De vrais plugins : à la main.)
    for (int k = 0; k < 2; k++) {
        Etabli e;
        if (k == 1) poser(e, 0, 0)->installer(charge(GAIN, etat_du_gain(0.25, 0.125)));
        e.note(0, 57, 110);
        Son s = e.rendre(1);
        e.relacher(0, 57);
        const Son queue = e.rendre(1);
        s.g.insert(s.g.end(), queue.g.begin(), queue.g.end());
        s.d.insert(s.d.end(), queue.d.begin(), queue.d.end());
        ecouter("plugins", k == 0 ? "sans" : "avec le plugin d'essai", s);
    }
}
