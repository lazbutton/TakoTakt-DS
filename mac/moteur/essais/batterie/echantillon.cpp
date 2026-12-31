// TakoTakt Atelier : le sample d'un fût (S305). Il ressort comme il est entré ; monté, il ne se replie pas ; le remplacer en
// jouant ne claque pas ; il se redit à l'export ; un sample qu'on ne sait pas lire est refusé.
#include <algorithm>
#include <cmath>
#include <numbers>

#include "batterie/echantillon.h"
#include "batterie/kits_dusine.h"
#include "lien/projet.h"
#include "sequence/conducteur.h"

using namespace atelier;
using namespace atelier::banc;
using batterie::Echantillon;
using batterie::Valeurs;
namespace id = reg::id;

namespace {

using Octets = std::vector<std::uint8_t>;

Octets en_16_bits(const std::vector<Signal>& cotes) {
    Octets o;
    for (std::size_t i = 0; i < cotes[0].size(); i++)
        for (const Signal& c : cotes) {
            const auto v = static_cast<std::uint16_t>(static_cast<std::int16_t>(std::lround(std::clamp(c[i], -1.0, 1.0) * 32767)));
            o.push_back(static_cast<std::uint8_t>(v & 255));
            o.push_back(static_cast<std::uint8_t>(v >> 8));
        }
    return o;
}
std::shared_ptr<const Echantillon> sample(const std::vector<Signal>& cotes, double frequence = 48000) {
    const Octets o = en_16_bits(cotes);
    return batterie::echantillon_de(o.data(), o.size(), frequence, static_cast<int>(cotes.size()));
}
// Un son qui ressemble à une frappe : des sinus qui meurent, une attaque franche.
Signal frappe_de(double hz, double secondes, double frequence = 48000, double phase = 0.7) {
    Signal s(static_cast<std::size_t>(secondes * frequence));
    for (std::size_t i = 0; i < s.size(); i++) {
        const double t = static_cast<double>(i) / frequence;
        s[i] = std::exp(-7 * t / secondes) * (0.5 * std::sin(2 * std::numbers::pi * hz * t + phase) + 0.3 * std::sin(2 * std::numbers::pi * 7.3 * hz * t));
    }
    return s;
}
const Valeurs ALLUME = {{id::fut_echantillon_actif, 1}};
Valeurs avec(std::initializer_list<batterie::Valeur> plus) {
    Valeurs v = ALLUME;
    v.insert(v.end(), plus);
    return v;
}

}  // namespace

ESSAI(futs_sample_ressort_comme_il_est_entre) {
    // À sa hauteur, à la fréquence de la carte : le fichier, à 3,1 dB près (le niveau d'un corps à fond). Des deux côtés.
    // Son attaque monte en 5 ms : ce qu'un départ à vif a au-dessus de 20 kHz, les filtres du chemin l'ôtent, à raison.
    std::vector<Signal> cotes = {frappe_de(180, 0.6), frappe_de(260, 0.6, 48000, 0.2)};
    for (Signal& c : cotes)
        for (std::size_t i = 0; i < 240; i++) c[i] *= 0.5 - 0.5 * std::cos(std::numbers::pi * static_cast<double>(i) / 240);
    const auto e = sample(cotes);
    const batterie::SonSeul s = batterie::rendre_seul(3, ALLUME, 0.7, 1, 48000, e.get());
    for (int c = 0; c < 2; c++) {
        Signal veut(s.g.size(), 0.0);
        for (std::size_t i = 0; i < cotes[static_cast<std::size_t>(c)].size(); i++)
            veut[i] = batterie::PLEIN * static_cast<double>(std::lround(cotes[static_cast<std::size_t>(c)][i] * 32767)) / 32768;
        // Sous 18 kHz : au-dessus, les filtres du chemin ôtent aussi un peu du bruit des 16 bits.
        Signal ecart(c == 0 ? s.g : s.d);
        for (std::size_t i = 0; i < ecart.size(); i++) ecart[i] -= veut[i];
        const double reste = spectre(ecart, 48000).pic(20, 18000) - spectre(veut, 48000).pic(20, 18000);
        std::printf("    côté %d : %.1f dB\n", c, reste);
        VERIFIER(reste < -110);
    }
    // D'une autre fréquence que la carte, la même note. Mono, il va des deux côtés.
    const Signal la = [] { Signal x(88200); for (std::size_t i = 0; i < x.size(); i++) x[i] = 0.5 * std::sin(2 * std::numbers::pi * 440 * static_cast<double>(i) / 44100); return x; }();
    const batterie::SonSeul t = batterie::rendre_seul(0, ALLUME, 1.9, 1, 48000, sample({la}, 44100).get());
    VERIFIER(t.g == t.d);
    VERIFIER(std::fabs(cents(hauteur_hz(Son{t.g, t.d, 48000}.depuis(0.1, 1.5).g, 48000, 440), 440)) < 0.05);
    // À l'envers, du bout au début.
    const batterie::SonSeul envers = batterie::rendre_seul(3, avec({{id::fut_echantillon_sens, 1}}), 0.7, 1, 48000, e.get());
    Signal miroir(cotes[0].rbegin(), cotes[0].rend());
    miroir.resize(envers.g.size(), 0.0);
    VERIFIER(nul_db(miroir, [&] { Signal x(envers.g); for (double& v : x) v /= batterie::PLEIN; return x; }()) < -40);
}

ESSAI(futs_sample_monte_sans_se_replier) {
    // Un son riche (des harmoniques jusqu'à 20 kHz), monté de deux octaves puis de sept demi-tons, et descendu d'une octave.
    const double f0 = 400;
    Signal riche(96000, 0.0);
    for (int h = 1; h * f0 < 20000; h++)
        for (std::size_t i = 0; i < riche.size(); i++) riche[i] += 0.02 * std::sin(2 * std::numbers::pi * h * f0 * static_cast<double>(i) / 48000 + h * h);
    const auto e = sample({riche});
    for (double dt : {24.0, 7.0, -12.0}) {
        const double k = std::exp2(dt / 12), secondes = std::min(1.9, 1.9 / k);
        const batterie::SonSeul s = batterie::rendre_seul(0, avec({{id::fut_huit_accord, dt}}), secondes, 1, 48000, e.get());
        const Repliement r = repliement(Son{s.g, s.d, 48000}.depuis(0.05, secondes - 0.1).g, 48000, f0 * k);
        std::printf("    %+3.0f demi-tons : la plus forte raie étrangère à %.1f dB (%.0f Hz)\n", dt, r.pire_db, r.pire_hz);
        VERIFIER(r.pire_db < -80);
    }
}

ESSAI(futs_sample_change_en_jouant_sans_claquer) {
    // Un son grave qui dure. On le remplace, on change son début, sa fin, son sens au milieu des frappes : rien ne claque
    // plus fort qu'une frappe seule, et la frappe qui sonne finit sur l'ancien, au bit près.
    const auto grave = sample({frappe_de(50, 2, 48000, 0)}), autre = sample({frappe_de(70, 2, 48000, 0)});
    auto etabli = [&](Etabli& e) {
        for (auto [nom, x] : {std::pair{"fut_echantillon.actif", 1.0}}) e.regler(atelier::PISTE_BATTERIE, nom, x, 0);
        VERIFIER(e.moteur().echantillon(atelier::PISTE_BATTERIE, 0, grave) == Atelier::Suite::fait);
        e.rendre(0.1);
    };
    Etabli seule;
    etabli(seule);
    seule.frapper(0, 110);
    const Son entiere = seule.rendre(1.5);

    Etabli e;
    etabli(e);
    e.frapper(0, 110);
    Son s = e.rendre(0.5);
    VERIFIER(e.moteur().echantillon(atelier::PISTE_BATTERIE, 0, autre) == Atelier::Suite::fait);
    e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.debut", 30);
    e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.fin", 60);
    e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.sens", 1);
    suite(s, e.rendre(1.0));
    VERIFIER(nul_db(entiere.g, s.g) < -300);
    // Frappé dix fois pendant qu'il change, début, fin et sens compris.
    Son t;
    for (int k = 0; k < 12; k++) {
        e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.debut", 7.3 * k);
        e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.fin", 100 - 1.7 * k);
        e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.sens", k % 2);
        e.moteur().echantillon(atelier::PISTE_BATTERIE, 0, k % 3 == 0 ? grave : autre);
        e.frapper(0, 110);
        suite(t, e.rendre(0.13 + 0.01 * k));
    }
    std::printf("    une frappe %.1f dB, changé en jouant %.1f dB\n", cassure_db(entiere.g), cassure_db(t.g));
    VERIFIER(cassure_db(t.g) < -40);
    // Retiré : sa place se tait, et le fil des ordres reprend tous ceux qui sont partis.
    e.moteur().echantillon(atelier::PISTE_BATTERIE, 0, nullptr);
    e.rendre(3);
    e.frapper(0, 110);
    VERIFIER(niveaux(e.rendre(0.3).g).crete_db < -150);
    e.moteur().ramasser();
    VERIFIER(autre.use_count() == 1);
}

ESSAI(futs_sample_les_huit_valent_pour_lui) {
    const auto e = sample({frappe_de(200, 1)});
    auto rendre = [&](std::initializer_list<batterie::Valeur> plus) { return batterie::rendre_seul(1, avec(plus), 1.2, 1, 48000, e.get()); };
    const batterie::SonSeul nu = rendre({});
    // Decay l'éteint plus tôt ; Noise et Snap ajoutent leur couche ; Drive le sature ; Width écarte le bruit ajouté.
    VERIFIER(duree_ms(rendre({{id::fut_huit_declin, 0.4}}).g, 48000) < 0.7 * duree_ms(nu.g, 48000));
    VERIFIER(nul_db(nu.g, rendre({{id::fut_huit_declin, 0.999}}).g) < -40);
    for (std::uint16_t k : {id::fut_huit_bruit, id::fut_huit_claque, id::fut_huit_saturation, id::fut_huit_couleur}) VERIFIER(nul_db(nu.g, rendre({{k, 60}}).g) > -40);
    const batterie::SonSeul large = rendre({{id::fut_huit_bruit, 50}, {id::fut_huit_largeur, 80}});
    VERIFIER(large.g != large.d);
    // Un modèle de la DS joué tel quel laisse sa place au sample.
    VERIFIER(nul_db(nu.g, rendre({{id::fut_modele, 2}, {id::fut_couches, 0}}).g) < -300);
}

ESSAI(futs_sample_se_refuse_ou_se_redit) {
    const Octets o = en_16_bits({frappe_de(200, 0.2)});
    VERIFIER(batterie::echantillon_de(o.data(), o.size(), 48000, 1) != nullptr);
    VERIFIER(batterie::echantillon_de(o.data(), 0, 48000, 1) == nullptr);
    VERIFIER(batterie::echantillon_de(o.data(), 3, 48000, 1) == nullptr);
    VERIFIER(batterie::echantillon_de(o.data(), o.size(), 4000, 1) == nullptr);
    VERIFIER(batterie::echantillon_de(o.data(), o.size(), 48000, 3) == nullptr);
    // Une minute passe, une trame de plus non.
    const auto minute = static_cast<std::size_t>(2 * 48000 * batterie::Echantillon::SECONDES_MAX);
    const Octets long_(minute + 4, 0);
    VERIFIER(batterie::echantillon_de(long_.data(), minute, 48000, 1) != nullptr);
    VERIFIER(batterie::echantillon_de(long_.data(), long_.size(), 48000, 1) == nullptr);
    // Ce que l'export relit : le même message, et un fût vidé n'en a plus.
    lien::ProjetDit dit;
    msg::FutEchantillon m{atelier::PISTE_BATTERIE, 2, "clac.wav", 44100, 1, {o}};
    dit.noter(m);
    dit.noter(msg::FutEchantillon{atelier::PISTE_BATTERIE, 3, "autre.wav", 44100, 1, {o}});
    dit.noter(msg::FutEchantillon{atelier::PISTE_BATTERIE, 3, "", 44100, 1, {}});
    msg::Decoupeur d;
    d.ajouter(dit.en_trames());
    std::vector<std::uint8_t> corps;
    int vus = 0;
    while (d.suivante(corps)) {
        msg::Message lu;
        std::uint16_t code = 0;
        VERIFIER(msg::decoder(corps, lu, code) == msg::Lu::ok);
        if (const auto* e = std::get_if<msg::FutEchantillon>(&lu)) {
            vus++;
            VERIFIER(*e == m);
        }
    }
    VERIFIER(vus == 1);
}

BANC(futs_sample_cout) {
    // Huit samples stéréo de quatre secondes, contre huit fûts en couches ; à leur hauteur, puis montés de cinq demi-tons.
    auto cout = [](bool samples, double dt) {
        Etabli e;
        const auto s = sample({frappe_de(90, 4, 44100), frappe_de(130, 4, 44100)}, 44100);
        for (int f = 0; f < FUTS; f++) {
            if (samples) {
                e.regler(atelier::PISTE_BATTERIE, "fut_echantillon.actif", 1, f);
                e.regler(atelier::PISTE_BATTERIE, "fut_huit.accord", dt, f);
                e.moteur().echantillon(atelier::PISTE_BATTERIE, static_cast<std::uint8_t>(f), s);
            } else poser(e, f, batterie::modele(f, 4));
        }
        e.rendre(0.1);
        double crete = SILENCE_DB;
        const double s_ = calcul_s([&] {
            for (int k = 0; k < 8; k++) {
                for (int f = 0; f < FUTS; f++) e.frapper(f, 100);
                crete = std::max(crete, niveaux(e.rendre(0.25).g).crete_db);
            }
        });
        VERIFIER(crete > -30);
        return s_;
    };
    dire_cout("huit fûts en couches", cout(false, 0), 2);
    dire_cout("huit samples stéréo, à leur hauteur", cout(true, 0), 2);
    dire_cout("huit samples stéréo, montés de cinq demi-tons", cout(true, 5), 2);
    const Octets o = en_16_bits({frappe_de(90, 4), frappe_de(130, 4)});
    std::printf("    préparer un sample de quatre secondes : %.0f ms\n", 1000 * calcul_s([&] { (void)batterie::echantillon_de(o.data(), o.size(), 48000, 2); }));
}

ECOUTE(futs_samples) {
    // Un sample fabriqué (deux sinus qui meurent), à sa hauteur, monté, descendu, à l'envers, raccourci, sali.
    const auto e = sample({frappe_de(170, 0.5), frappe_de(171, 0.5)});
    Son s;
    for (const Valeurs& v : {ALLUME, avec({{id::fut_huit_accord, 7}}), avec({{id::fut_huit_accord, -12}}), avec({{id::fut_echantillon_sens, 1}}), avec({{id::fut_huit_declin, 0.4}}),
                             avec({{id::fut_huit_saturation, 60}}), avec({{id::fut_huit_claque, 60}, {id::fut_huit_bruit, 25}})}) {
        const batterie::SonSeul x = batterie::rendre_seul(1, v, 1.0, 1, 48000, e.get());
        suite(s, {x.g, x.d, 48000});
    }
    ecouter("futs", "Sample fabriqué, sept façons", s);
}
