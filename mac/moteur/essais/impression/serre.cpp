// TakoTakt Atelier : un long sample rangé en AAC (S731). Chaque trame revient à sa place, une boucle n'y prend pas de couture,
// une découpe se recolle, et un fût comme une piste le jouent comme ils joueraient l'original.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#include "ds/son_d_essai.h"
#include "ds/sons.h"
#include "essai.h"
#include "impression/serre.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "voix/oscillateurs/sample.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::impression;

namespace {

using Octets = std::vector<std::uint8_t>;

void mettre32(Octets& o, std::uint32_t v) {
    for (int k = 0; k < 4; k++) o.push_back(static_cast<std::uint8_t>(v >> 8 * k));
}
std::uint32_t prendre32(const Octets& o, std::size_t i) { return o[i] | static_cast<std::uint32_t>(o[i + 1]) << 8 | static_cast<std::uint32_t>(o[i + 2]) << 16 | static_cast<std::uint32_t>(o[i + 3]) << 24; }
Octets en_octets(const std::vector<std::int16_t>& x) {
    Octets o;
    for (const std::int16_t v : x) {
        o.push_back(static_cast<std::uint8_t>(v));
        o.push_back(static_cast<std::uint8_t>(static_cast<std::uint16_t>(v) >> 8));
    }
    return o;
}
std::vector<std::int16_t> en_entiers(const Octets& o, std::size_t de, std::size_t n) {
    std::vector<std::int16_t> x(n);
    for (std::size_t i = 0; i < n; i++) x[i] = static_cast<std::int16_t>(static_cast<std::uint16_t>(o[de + 2 * i] | o[de + 2 * i + 1] << 8));
    return x;
}

// Une musique d'essai : trois notes qui bougent, un souffle, un coup sec par demi-seconde.
std::vector<std::int16_t> musique(double secondes, double f, int canaux, double tour = 0) {
    std::vector<std::int16_t> x;
    std::uint32_t h = 7;
    const auto n = static_cast<std::size_t>(secondes * f);
    const double pas = tour > 0 ? 1 / tour : 0;          // en Hz : tout y tombe juste sur le tour
    const auto juste = [pas](double hz) { return pas > 0 ? std::round(hz / pas) * pas : hz; };
    for (std::size_t i = 0; i < n; i++) {
        const double t = static_cast<double>(i) / f, coup = std::fmod(t, 0.5);
        h = h * 1664525 + 1013904223;
        const double souffle = static_cast<double>(h >> 16) / 32768 - 1;
        for (int c = 0; c < canaux; c++) {
            const double v = 0.25 * std::sin(2 * M_PI * juste(c == 0 ? 220 : 331) * t) + 0.15 * std::sin(2 * M_PI * juste(1234) * t) + (tour > 0 ? 0 : 0.35 * std::exp(-60 * coup) * souffle + 0.01 * souffle);
            x.push_back(static_cast<std::int16_t>(std::lrint(32767 * v)));
        }
    }
    return x;
}
// L'écart de l'un à l'autre, sous le niveau du premier, en dB.
double ecart_db(const std::vector<std::int16_t>& a, const std::vector<std::int16_t>& b) {
    double e = 0, s = 1e-9;
    for (std::size_t i = 0; i < std::min(a.size(), b.size()); i++) {
        const double x = a[i], y = b[i];
        e += (x - y) * (x - y);
        s += x * x;
    }
    return 10 * std::log10(e / s + 1e-15);
}

struct Zone {
    std::size_t tete, boucle, ou;           // « ou » : ses échantillons dans le fichier
};
struct Lu {
    std::size_t canaux = 0;
    double frequence = 0;
    std::vector<Zone> zones;
};
Lu lire(const Octets& son) {
    Lu l;
    for (std::size_t la = 64; la < son.size();) {
        const std::string quoi(son.begin() + static_cast<std::ptrdiff_t>(la), son.begin() + static_cast<std::ptrdiff_t>(la) + 4);
        const std::size_t n = prendre32(son, la + 4);
        if (quoi == "SAMP") {
            l.frequence = son[la + 12] | son[la + 13] << 8;
            l.canaux = son[la + 14];
            for (std::size_t z = 0; z < son[la + 15]; z++) l.zones.push_back({prendre32(son, la + 20 + 12 * z), prendre32(son, la + 24 + 12 * z), 0});
        } else if (quoi.starts_with("ZON")) l.zones[std::string("123456789ABCDEFG").find(quoi[3])].ou = la + 12;
        la += 16 + (n + 3) / 4 * 4;
    }
    return l;
}
// Le même .son, serré : la loi de l'app (app/src/modele/serre.ts), que son essai compare à celle-ci par le vrai moteur.
Octets serrer_son(const Octets& son, std::uint32_t croise = 0) {
    const Lu l = lire(son);
    std::vector<std::int16_t> x;
    for (const Zone& z : l.zones) {
        const std::vector<std::int16_t> y = en_entiers(son, z.ou, (z.tete + z.boucle) * l.canaux);
        x.insert(x.end(), y.begin(), y.end());
        if (croise == 0 && z.boucle > 0)
            for (std::size_t i = 0; i < SUITE * l.canaux; i++) x.push_back(y[z.tete * l.canaux + i % (z.boucle * l.canaux)]);
    }
    const Serre s = serrer(en_octets(x), l.frequence, static_cast<int>(l.canaux));
    Octets o(son.begin(), son.begin() + 64), dedans;
    for (std::size_t la = 64; la < son.size();) {
        const std::size_t n = 16 + (prendre32(son, la + 4) + 3) / 4 * 4;
        if (std::memcmp(&son[la], "ZON", 3) != 0) o.insert(o.end(), son.begin() + static_cast<std::ptrdiff_t>(la), son.begin() + static_cast<std::ptrdiff_t>(la + n));
        la += n;
    }
    mettre32(dedans, croise);
    mettre32(dedans, s.tete);
    mettre32(dedans, s.trames);
    dedans.insert(dedans.end(), s.octets.begin(), s.octets.end());
    const std::size_t la = o.size();
    for (const char c : {'A', 'A', 'C', ' '}) o.push_back(static_cast<std::uint8_t>(c));
    mettre32(o, static_cast<std::uint32_t>(dedans.size()));
    mettre32(o, fson_crc(0, &o[la], 8));
    dedans.resize((dedans.size() + 3) / 4 * 4);
    o.insert(o.end(), dedans.begin(), dedans.end());
    mettre32(o, fson_crc(0, dedans.data(), static_cast<std::uint32_t>(dedans.size())));
    o[36] = FORME_SERREE;
    for (const auto& [ou, v] : {std::pair<std::size_t, std::uint32_t>{8, static_cast<std::uint32_t>(o.size())}}) for (int k = 0; k < 4; k++) o[ou + static_cast<std::size_t>(k)] = static_cast<std::uint8_t>(v >> 8 * k);
    const std::uint32_t crc = fson_crc(0, o.data(), 60);
    for (int k = 0; k < 4; k++) o[60 + static_cast<std::size_t>(k)] = static_cast<std::uint8_t>(crc >> 8 * k);
    return o;
}

}  // namespace

ESSAI(impression_serre_chaque_trame_a_sa_place) {
    for (const int canaux : {1, 2})
        for (const double f : {8000.0, 32728.0, 44100.0, 48000.0}) {
            const std::vector<std::int16_t> x = musique(5, f, canaux);
            const Serre s = serrer(en_octets(x), f, canaux);
            const std::vector<std::int16_t> y = deplier(s.octets, canaux, s.trames, s.tete);
            VERIFIER(y.size() == x.size());
            const double juste = ecart_db(x, y);
            std::printf("    %d canal, %.0f Hz : %.1f dB, %.0f kbit/s\n", canaux, f, juste, static_cast<double>(s.octets.size()) * 8 / 5 / 1000);
            VERIFIER(juste < (f > 30000 ? -20 : -12));
            // Une trame plus tôt ou plus tard, l'écart remonte.
            const auto c = static_cast<std::ptrdiff_t>(canaux);
            VERIFIER(ecart_db({x.begin() + c, x.end()}, y) > juste + 1 && ecart_db(x, {y.begin() + c, y.end()}) > juste + 1);
        }
    VERIFIER(serrer({}, 48000, 2).octets.empty() && serrer(Octets(8), 48000, 3).octets.empty() && serrer(Octets(8), 1, 1).octets.empty());
}

ESSAI(impression_serre_une_boucle_sans_couture) {
    // Un son qui tourne juste : tête puis boucle, deux zones, un canal ou deux.
    for (const int canaux : {1, 2}) {
        SonDEssai e;
        e.racines = {45, 60};
        e.canaux = canaux;
        e.frequence = FSON_FREQ_HAUTE;
        const Octets son = son_d_essai(e), serre = serrer_son(son), rendu = deplier_son(serre);
        VERIFIER(est_serre(serre) && !est_serre(son) && rendu.size() == son.size());
        const Lu l = lire(son);
        for (const Zone& z : l.zones) {
            const std::size_t c = l.canaux, n = z.tete + z.boucle;
            const std::vector<std::int16_t> a = en_entiers(son, z.ou, n * c), b = en_entiers(rendu, z.ou, n * c);
            // Ce que l'AAC ajoute, lu en tournant trois tours : à la couture, il ne casse pas plus qu'ailleurs.
            std::vector<double> ecart;
            for (std::size_t i = 0; i < z.tete + 3 * z.boucle; i++) {
                const std::size_t la = i < n ? i : z.tete + (i - z.tete) % z.boucle;
                ecart.push_back((static_cast<double>(b[la * c]) - a[la * c]) / 32768);
            }
            double ailleurs = 0, couture = 0;
            for (std::size_t i = 1; i < ecart.size(); i++) {
                const std::size_t k = i < z.tete ? z.tete - i : (i - z.tete) % z.boucle;
                double& ou = k < 2 ? couture : ailleurs;
                ou = std::max(ou, std::fabs(ecart[i] - ecart[i - 1]));
            }
            std::printf("    %zu canal : %.1f dB, la plus forte marche %.1f dB à la couture, %.1f dB ailleurs\n", c, ecart_db(a, b), 20 * std::log10(couture + 1e-9), 20 * std::log10(ailleurs + 1e-9));
            VERIFIER(ecart_db(a, b) < -25 && couture < 1.5 * ailleurs);
        }
        // Et la voix le lit : la même note, au même niveau.
        const auto lu = ds::SonDuLab::lire(serre);
        VERIFIER(lu != nullptr && lu->pour_les_voix(false, 0) != nullptr && lu->pour_les_voix(false, 0)->zones.size() == 2);
    }
}

ESSAI(impression_serre_une_decoupe_se_recolle) {
    // Quatre tranches d'un seul tenant, qui partagent 32 trames : bout à bout, elles redonnent ce que rend le flux.
    constexpr std::uint32_t CROISE = 32;
    const std::vector<std::int16_t> x = musique(1.2, 32728, 2);
    const Serre s = serrer(en_octets(x), 32728, 2);
    const std::vector<std::int16_t> droit = deplier(s.octets, 2, s.trames, s.tete);
    // Un .son à quatre zones, ses longueurs récrites.
    SonDEssai e;
    e.racines = {36, 37, 38, 39};
    e.canaux = 2;
    e.frequence = FSON_FREQ_HAUTE;
    e.boucle = false;
    Octets o = serrer_son(son_d_essai(e), CROISE);
    const std::vector<std::uint32_t> coupes = {0, 7000, 7500, 30001, s.trames};
    std::size_t samp = 64, aac = 64;
    while (std::memcmp(&o[samp], "SAMP", 4) != 0) samp += 16 + (prendre32(o, samp + 4) + 3) / 4 * 4;
    while (std::memcmp(&o[aac], "AAC ", 4) != 0) aac += 16 + (prendre32(o, aac + 4) + 3) / 4 * 4;
    const auto poser = [&o](std::size_t ou, std::uint32_t v) { for (int k = 0; k < 4; k++) o[ou + static_cast<std::size_t>(k)] = static_cast<std::uint8_t>(v >> 8 * k); };
    for (std::size_t z = 0; z < 4; z++) {
        poser(samp + 20 + 12 * z, coupes[z + 1] - coupes[z] + (z < 3 ? CROISE : 0));
        poser(samp + 24 + 12 * z, 0);
    }
    poser(samp + 64, fson_crc(0, &o[samp + 12], 52));
    o.resize(aac + 12);
    mettre32(o, CROISE);
    mettre32(o, s.tete);
    mettre32(o, s.trames);
    o.insert(o.end(), s.octets.begin(), s.octets.end());
    const std::size_t n = o.size() - aac - 12;
    o.resize(aac + 12 + (n + 3) / 4 * 4);
    poser(aac + 4, static_cast<std::uint32_t>(n));
    poser(aac + 8, fson_crc(0, &o[aac], 8));
    mettre32(o, fson_crc(0, &o[aac + 12], static_cast<std::uint32_t>(o.size() - aac - 12)));
    poser(8, static_cast<std::uint32_t>(o.size()));
    poser(60, fson_crc(0, o.data(), 60));

    const Octets rendu = deplier_son(o);
    VERIFIER(!rendu.empty());
    const Lu l = lire(rendu);
    std::vector<double> somme(droit.size() + 2 * CROISE);
    for (std::size_t z = 0; z < l.zones.size(); z++) {
        const std::vector<std::int16_t> y = en_entiers(rendu, l.zones[z].ou, l.zones[z].tete * 2);
        for (std::size_t i = 0; i < y.size(); i++) somme[2 * coupes[z] + i] += y[i];
    }
    double pire = 0;
    for (std::size_t i = 0; i < droit.size(); i++) pire = std::max(pire, std::fabs(somme[i] - droit[i]));
    VERIFIER(pire <= 1.5);
}

ESSAI(impression_serre_abime_se_refuse) {
    SonDEssai e;
    const Octets bon = serrer_son(son_d_essai(e));
    VERIFIER(ds::SonDuLab::lire(bon) != nullptr);
    std::uint32_t h = 3;
    int lus = 0;
    for (int k = 0; k < 300; k++) {
        Octets o = bon;
        h = h * 1664525 + 1013904223;
        if (k % 3 == 0) o.resize((h >> 4) % o.size());
        else o[(h >> 4) % o.size()] ^= static_cast<std::uint8_t>(1 + (h >> 28));
        lus += ds::SonDuLab::lire(o) != nullptr ? 1 : 0;
    }
    VERIFIER(lus == 0);         // ses CRC voient tout
    // Un fût dit une longueur qu'il n'a pas, trop longue, ou d'une fréquence impossible.
    const Serre s = serrer(en_octets(musique(1, 48000, 1)), 48000, 1);
    msg::FutEchantillonSerre m{4, 0, "x", 48000, 1, s.trames, s.tete, {s.octets}};
    VERIFIER(lien::echantillon_du(m) != nullptr && lien::echantillon_du(m)->n == 48000);
    for (const auto& [f, c, t, tete] : std::vector<std::tuple<std::uint32_t, std::uint8_t, std::uint32_t, std::uint32_t>>{
             {48000, 1, 90000, s.tete}, {48000, 1, 4'000'000'000u, s.tete}, {48000, 1, s.trames, 4'000'000'000u}, {48000, 3, s.trames, s.tete}, {48000, 0, s.trames, s.tete}, {7, 1, s.trames, s.tete}, {48000, 1, 0, s.tete}})
        VERIFIER(lien::echantillon_du(msg::FutEchantillonSerre{4, 0, "x", f, c, t, tete, {s.octets}}) == nullptr);
}

ESSAI(impression_serre_un_fut_le_joue) {
    const std::vector<std::int16_t> x = musique(6, 44100, 2);
    const Serre s = serrer(en_octets(x), 44100, 2);
    const auto jouer = [&](bool serre, bool export_) {
        Regie r;
        lien::ProjetDit dit;
        const auto dire = [&](const auto& m) {
            r.dire(m);
            dit.noter(m);
        };
        dire(msg::Reglage{atelier::PISTE_BATTERIE, 0, reg::id::fut_echantillon_actif, 1});
        // Le plus récent l'emporte, quelle que soit sa forme.
        if (serre) {
            dire(msg::FutEchantillon{atelier::PISTE_BATTERIE, 0, "x", 48000, 1, {Octets(9600, 40)}});
            dire(msg::FutEchantillonSerre{atelier::PISTE_BATTERIE, 0, "x", 44100, 2, s.trames, s.tete, {s.octets}});
        } else {
            dire(msg::FutEchantillonSerre{atelier::PISTE_BATTERIE, 0, "x", 44100, 2, s.trames, s.tete, {s.octets}});
            dire(msg::FutEchantillon{atelier::PISTE_BATTERIE, 0, "x", 44100, 2, {en_octets(x)}});
        }
        if (export_) {
            int vus = 0;
            msg::Decoupeur d;
            d.ajouter(dit.en_trames());
            std::vector<std::uint8_t> corps;
            while (d.suivante(corps)) {
                msg::Message m;
                std::uint16_t code = 0;
                VERIFIER(msg::decoder(corps, m, code) == msg::Lu::ok);
                vus += std::holds_alternative<msg::FutEchantillonSerre>(m) ? 1 : std::holds_alternative<msg::FutEchantillon>(m) ? 10 : 0;
            }
            VERIFIER(vus == (serre ? 1 : 10));
        }
        r.rendre(4);
        r.dire(msg::Frappe{0, 110});
        r.rendre(500);
        return r.g;
    };
    const std::vector<double> a = jouer(false, true), b = jouer(true, true);
    VERIFIER(a.size() == b.size());
    double e = 0, n = 1e-12;
    for (std::size_t i = 0; i < a.size(); i++) e += (a[i] - b[i]) * (a[i] - b[i]), n += a[i] * a[i];
    std::printf("    un fût de six secondes, serré contre l'original : %.1f dB\n", 10 * std::log10(e / n));
    VERIFIER(banc::niveaux(a).crete_db > -30 && 10 * std::log10(e / n) < -20);
}

ESSAI(impression_serre_ranger_et_deplier_par_messages) {
    Regie r;
    std::vector<msg::SampleSerre> serres;
    std::vector<msg::SampleDeplie> deplies;
    r.noter_les(serres);
    const std::vector<std::int16_t> x = musique(2, 32728, 1);
    r.dire(msg::SampleSerrer{5, 32728, 1, {en_octets(x)}});
    r.dire(msg::SampleSerrer{6, 32728, 7, {en_octets(x)}});
    for (int k = 0; k < 5000 && serres.size() < 2; k++) {
        std::this_thread::sleep_for(std::chrono::milliseconds(2));
        r.rendre(1);
    }
    VERIFIER(serres.size() == 2 && serres[0].jeton == 5 && serres[0].trames == x.size() && serres[1].jeton == 6 && serres[1].octets.octets.empty());
    r.noter_les(deplies);
    r.dire(msg::SampleDeplier{8, 1, serres[0].trames, serres[0].tete, serres[0].octets});
    for (int k = 0; k < 5000 && deplies.empty(); k++) {
        std::this_thread::sleep_for(std::chrono::milliseconds(2));
        r.rendre(1);
    }
    VERIFIER(deplies.size() == 1 && deplies[0].jeton == 8 && deplies[0].octets.octets.size() == 2 * x.size());
    VERIFIER(ecart_db(x, en_entiers(deplies[0].octets.octets, 0, x.size())) < -20);
}

ESSAI(impression_serre_une_minute_depliee_passe_la_prise) {
    // Le vrai moteur, par sa prise : deux réponses de huit et onze mégaoctets, demandées ensemble, sans qu'il lâche l'app.
    const Serre a = serrer(Octets(60 * 32728 * 4, 9), 32728, 2), b = serrer(Octets(60 * 48000 * 4, 9), 48000, 2);
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::SampleDeplier{1, 2, a.trames, a.tete, {a.octets}});
    app.envoyer(msg::SampleDeplier{2, 2, b.trames, b.tete, {b.octets}});
    msg::SampleDeplie r;
    VERIFIER(app.guetter(r) && r.jeton == 1 && r.octets.octets.size() == 60 * 32728 * 4);
    VERIFIER(app.guetter(r) && r.jeton == 2 && r.octets.octets.size() == 60 * 48000 * 4);
}

BANC(impression_serre_cout) {
    // Une minute en stéréo : ranger, déplier, préparer pour un fût.
    for (const double f : {32728.0, 48000.0}) {
        const Octets o = en_octets(musique(60, f, 2));
        Serre s;
        const double ranger = banc::calcul_s([&] { s = serrer(o, f, 2); });
        std::vector<std::int16_t> y;
        const double deplie = banc::calcul_s([&] { y = deplier(s.octets, 2, s.trames, s.tete); });
        const Octets p = en_octets(y);
        const double prepare = banc::calcul_s([&] { (void)batterie::echantillon_de(p.data(), p.size(), f, 2); });
        std::printf("    une minute à %.0f Hz : rangée en %.0f ms, %.2f Mo en base 64 (%.2f sans), dépliée en %.0f ms, prête pour un fût en %.0f ms\n", f, 1000 * ranger,
                    static_cast<double>(s.octets.size()) * 4 / 3 / 1e6, static_cast<double>(o.size()) * 4 / 3 / 1e6, 1000 * deplie, 1000 * prepare);
    }
}
