// TakoTakt Atelier : jouer et mesurer un son de la sonothèque (voir mesurer_son.h).
#include "outils/mesurer_son.h"

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <mutex>
#include <numbers>
#include <utility>
#include <vector>

#include "effets/dynamique/crete.h"
#include "mixage/intensite.h"
#include "noyau/atelier.h"
#include "registre_gen.h"

namespace atelier::outils {

namespace {

constexpr int PRELUDE = 16 * TOUR;      // le fondu d'un projet qui arrive
constexpr int NOTE_MAX = 127;

double db(double puissance) { return puissance > 0 ? 10 * std::log10(puissance) : -400; }

using Complexe = std::complex<double>;

// Une transformée de Fourier sur place (une puissance de deux).
void fourier(std::vector<Complexe>& x) {
    const std::size_t n = x.size();
    for (std::size_t i = 1, j = 0; i < n; i++) {
        std::size_t bit = n >> 1;
        for (; (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(x[i], x[j]);
    }
    std::vector<Complexe> w(n / 2);
    for (std::size_t k = 0; k < n / 2; k++) w[k] = std::polar(1.0, -2 * std::numbers::pi * static_cast<double>(k) / static_cast<double>(n));
    for (std::size_t l = 2; l <= n; l <<= 1)
        for (std::size_t i = 0; i < n; i += l)
            for (std::size_t k = 0; k < l / 2; k++) {
                const Complexe u = x[i + k], v = x[i + k + l / 2] * w[k * (n / l)];
                x[i + k] = u + v;
                x[i + k + l / 2] = u - v;
            }
}

// La puissance de chaque case d'un morceau, les deux côtés ajoutés. Fenêtre de Blackman-Harris (−92 dB).
std::vector<double> puissances(const Stereo& s, std::size_t debut, std::size_t n) {
    std::vector<double> p(n / 2, 0.0);
    std::vector<Complexe> x(n);
    for (const std::vector<double>* cote : {&s.g, &s.d}) {
        for (std::size_t i = 0; i < n; i++) {
            const double t = 2 * std::numbers::pi * static_cast<double>(i) / static_cast<double>(n);
            const double w = 0.35875 - 0.48829 * std::cos(t) + 0.14128 * std::cos(2 * t) - 0.01168 * std::cos(3 * t);
            x[i] = debut + i < cote->size() ? w * (*cote)[debut + i] : 0.0;
        }
        fourier(x);
        for (std::size_t k = 0; k < n / 2; k++) p[k] += std::norm(x[k]);
    }
    return p;
}

double puissance(const Stereo& s, std::ptrdiff_t de, std::ptrdiff_t a) {
    double somme = 0;
    const std::ptrdiff_t n = static_cast<std::ptrdiff_t>(s.g.size());
    for (std::ptrdiff_t i = std::max<std::ptrdiff_t>(0, de); i < std::min(a, n); i++) {
        const auto k = static_cast<std::size_t>(i);
        somme += s.g[k] * s.g[k] + s.d[k] * s.d[k];
    }
    return a > de ? somme / (2.0 * static_cast<double>(a - de)) : 0;
}

// Un son où le hasard pèse : son volume se lit par tranches plus longues (S14).
bool bruite(const Son& s) {
    namespace id = reg::id;
    const std::pair<std::uint16_t, std::uint16_t> osc[3] = {{id::osc1_onde, id::melange_osc1}, {id::osc2_onde, id::melange_osc2}, {id::osc3_onde, id::melange_osc3}};
    double bruit = valeur_de(s.reglages, id::melange_bruit), tout = bruit;
    for (const auto& [onde, niveau] : osc) {
        const double n = valeur_de(s.reglages, niveau);
        tout += n;
        if (valeur_de(s.reglages, onde) == 4) bruit += n;
    }
    return tout > 0 && bruit / tout > 0.2;
}

// Rangés pour qu'un son qui sort des visées le montre vite.
constexpr int JEUX[NB_JEUX][2] = {{60, 110}, {40, 50}, {84, 110}, {40, 110}, {84, 50}, {60, 50}};
bool est_espace(std::uint8_t sorte) { return sorte == reg::code_module::reverbe || sorte == reg::code_module::echo; }

constexpr double TENUE_S = 1.0, SUITE_S = 0.7;

// L'attaque et la durée d'un kit (ms) : celles de son fût du milieu, chacun frappé seul. Un fût muet ne compte pas.
void mesurer_les_futs(const Son& s, double& attaque, double& duree) {
    constexpr std::ptrdiff_t F = 384;       // 8 ms
    constexpr double MS = 1000.0 * F / FREQUENCE_MESURE;
    std::vector<double> attaques, durees;
    for (std::size_t f = 0; f < s.futs.size(); f++) {
        const Stereo x = jouer(s, {{{0, static_cast<int>(f), 100}}, 3});
        const auto n = static_cast<std::ptrdiff_t>(x.g.size()) / F;
        std::vector<double> e;
        for (std::ptrdiff_t k = 0; k < n; k++) e.push_back(puissance(x, k * F, (k + 1) * F));
        const double fort = *std::max_element(e.begin(), e.end());
        if (fort <= 0) continue;
        const auto debut = std::find_if(e.begin(), e.end(), [&](double p) { return p >= 0.49 * fort; });
        const auto fin = std::find_if(e.rbegin(), e.rend(), [&](double p) { return p >= 1e-3 * fort; });
        attaques.push_back(MS * static_cast<double>(debut - e.begin()));
        durees.push_back(MS * static_cast<double>(e.rend() - fin));
    }
    const auto milieu = [](std::vector<double>& v) {
        std::sort(v.begin(), v.end());
        return v.empty() ? 0.0 : 0.5 * (v[(v.size() - 1) / 2] + v[v.size() / 2]);
    };
    attaque = milieu(attaques);
    duree = milieu(durees);
}

}  // namespace

Partition phrase(const Son& s) {
    Partition p;
    if (s.kit()) {
        // Un kit : deux mesures à 120, tous ses fûts. Les rangs sont ceux d'adresses.json.
        for (int pas = 0; pas < 32; pas++) {
            const double t = pas * 0.125;
            if (pas % 8 == 0 || pas == 22) p.gestes.push_back({t, 0, 110});
            if (pas % 16 == 8) p.gestes.push_back({t, 1, 110});
            if (pas % 2 == 0 && pas % 16 != 14) p.gestes.push_back({t, 2, pas % 4 == 0 ? 100 : 70});
            if (pas % 16 == 14) p.gestes.push_back({t, 3, 100});
            if (pas == 24) p.gestes.push_back({t, 4, 100});
            if (pas == 27 || pas == 29) p.gestes.push_back({t, 5, 100});
            if (pas % 16 == 3 || pas % 16 == 11) p.gestes.push_back({t, 6, 90});
            if (pas == 16) p.gestes.push_back({t, 7, 100});
        }
        p.duree = 6;
        return p;
    }
    // Un accord mineur égrené puis tenu, puis six notes, à 120 : ce qu'il faut pour entendre une nappe se lever, et un
    // son bref se répéter. Un son à une seule voix y finit sur la dernière note de l'accord.
    const auto note = [&](double debut, double tenue, int ecart, int velocite) {
        const int n = std::min(NOTE_MAX, s.note + ecart);
        p.gestes.push_back({debut, n, velocite});
        p.gestes.push_back({debut + tenue, n, 0});
    };
    note(0, 2.4, 0, 90);
    note(0.125, 2.275, 3, 90);
    note(0.25, 2.15, 7, 100);
    note(3, 0.9, 0, 110);
    note(4, 0.45, 7, 90);
    note(4.5, 0.45, 12, 100);
    note(5, 0.2, 10, 70);
    note(5.25, 0.2, 7, 80);
    note(5.5, 0.5, 0, 110);
    std::stable_sort(p.gestes.begin(), p.gestes.end(), [](const Geste& a, const Geste& b) { return a.quand < b.quand; });
    p.duree = 8;
    return p;
}

Partition une_note(int note, int velocite, double tenue_s, double suite_s) {
    return {{{0, note, velocite}, {tenue_s, note, 0}}, tenue_s + suite_s};
}

Stereo jouer(const Son& s, const Partition& p, const Jouer& comment) {
    const std::uint8_t t = s.kit() ? PISTE_BATTERIE : 0;
    std::unique_ptr<Atelier> m;
    {
        // Les tables communes se fabriquent au premier moteur : un seul à la fois.
        static std::mutex verrou;
        const std::lock_guard<std::mutex> garde(verrou);
        m = std::make_unique<Atelier>(OptionsAtelier{comment.frequence, 0, comment.graine});
        m->projet_debut();
        for (std::size_t e = 0; e < s.effets.size(); e++) {
            const auto ou = static_cast<std::uint8_t>(e);
            if (s.effets[e].sorte == 0) continue;
            m->poser_effet(t, ou, s.effets[e].sorte);
            for (const Valeur& v : s.effets[e].reglages) m->regler(t, ou, v.id, v.valeur);
            if (comment.sans_espace && est_espace(s.effets[e].sorte)) m->regler(t, ou, reg::id::emplacement_actif, 0);
        }
        if (comment.retours) {
            constexpr std::uint8_t ECHO = RETOUR_ECHO, REVERBE = RETOUR_REVERBE;
            m->poser_effet(ECHO, 0, reg::code_module::echo);
            m->regler(ECHO, 0, reg::id::echo_melange, 100);
            m->poser_effet(REVERBE, 0, reg::code_module::reverbe);
            m->regler(REVERBE, 0, reg::id::reverbe_melange, 100);
        }
        for (std::size_t f = 0; f < s.fils.size(); f++) {
            const auto place = static_cast<std::uint16_t>(f);
            if (s.fils[f].source == 255) continue;
            m->poser_fil(t, place, s.fils[f].source, s.fils[f].cible_rang, s.fils[f].cible);
            for (const Valeur& v : s.fils[f].reglages) m->regler(t, place, v.id, v.valeur);
        }
        for (const Valeur& v : s.reglages) m->regler(t, 0, v.id, v.valeur);
        for (std::size_t f = 0; f < s.futs.size(); f++)
            for (const Valeur& v : s.futs[f]) m->regler(t, static_cast<std::uint16_t>(f), v.id, v.valeur);
        for (std::size_t k = 0; k < s.macros.size(); k++)
            for (const Valeur& v : s.macros[k].reglages) m->regler(t, static_cast<std::uint16_t>(k), v.id, v.valeur);
        for (std::size_t l = 0; l < s.dessins.size(); l++)
            if (!s.dessins[l].empty()) m->dessiner(t, static_cast<std::uint8_t>(l), s.dessins[l].data(), static_cast<int>(s.dessins[l].size()));
        m->projet_fin();
    }
    std::vector<double> g(PRELUDE), d(PRELUDE);
    m->rendre(g.data(), d.data(), g.size());
    // Le retard du moteur (ses voix, les effets) n'est pas dans le son.
    const auto retard = static_cast<std::size_t>(m->retard());
    const std::size_t n = static_cast<std::size_t>(p.duree * comment.frequence) + retard;
    Stereo r;
    r.g.assign(n, 0.0);
    r.d.assign(n, 0.0);
    std::size_t ici = 0;
    const auto avancer = [&](std::size_t jusqu_a) {
        jusqu_a = std::min(n, jusqu_a);
        if (jusqu_a > ici) m->rendre(&r.g[ici], &r.d[ici], jusqu_a - ici);
        ici = std::max(ici, jusqu_a);
        m->ramasser();
        Releve releve;
        while (m->relever(releve)) {}
    };
    for (const Geste& q : p.gestes) {
        // Un événement se prend au début d'un tour.
        avancer(static_cast<std::size_t>(std::lround(q.quand * comment.frequence / TOUR)) * TOUR);
        Evenement e;
        e.tranche = t;
        e.valeur = q.velocite;
        if (s.kit()) {
            e.sorte = Sorte::Frappe;
            e.rang = static_cast<std::uint16_t>(q.note);
        } else {
            e.sorte = q.velocite > 0 ? Sorte::NoteJouee : Sorte::NoteRelachee;
            e.note = static_cast<std::uint8_t>(q.note);
        }
        m->jouer(e);
    }
    avancer(n);
    r.g.erase(r.g.begin(), r.g.begin() + static_cast<std::ptrdiff_t>(retard));
    r.d.erase(r.d.begin(), r.d.begin() + static_cast<std::ptrdiff_t>(retard));
    if (comment.sans_espace) {
        const double part = part_directe(s);
        for (std::vector<double>* cote : {&r.g, &r.d})
            for (double& x : *cote) x *= part;
    }
    return r;
}

double part_directe(const Son& s) {
    double part = 1;
    for (const EffetSon& e : s.effets)
        if (est_espace(e.sorte) && valeur_de(e.reglages, reg::id::emplacement_actif) != 0)
            part *= 1 - 0.01 * valeur_de(e.reglages, e.sorte == reg::code_module::reverbe ? reg::id::reverbe_melange : reg::id::echo_melange);
    return part;
}

double intensite_de(const Stereo& s, double* crete_db) {
    mixage::MesureK k;
    mixage::Intensite i;
    k.preparer(FREQUENCE_MESURE);
    constexpr std::size_t PAS = 480;
    for (std::size_t de = 0; de + PAS <= s.g.size(); de += PAS) {
        mixage::DixiemeK d;
        if (k.lire(&s.g[de], &s.d[de], static_cast<int>(PAS), d)) i.ajouter(d);
    }
    if (crete_db != nullptr) {
        effets::dynamique::CreteEntre entre;
        double haut = 0;
        for (std::size_t n = 0; n < s.g.size(); n++) {
            double g = 0, d = 0;
            entre.lire(s.g[n], s.d[n], true, g, d);
            haut = std::max({haut, g, d});
        }
        *crete_db = db(haut * haut);
    }
    return i.morceau();
}

double largeur_de(const Stereo& s) {
    double milieu = 0, cote = 0;
    for (std::size_t i = 0; i < s.g.size(); i++) {
        const double a = s.g[i] + s.d[i], b = s.g[i] - s.d[i];
        milieu += a * a;
        cote += b * b;
    }
    return milieu + cote > 0 ? 100 * cote / (milieu + cote) : 0;
}

MesuresSon mesurer(const Son& s) {
    MesuresSon m;
    const Stereo ph = jouer(s, phrase(s));
    m.intensite = intensite_de(ph, &m.crete);
    for (std::size_t i = 0; i < ph.g.size(); i++) m.fini = m.fini && std::isfinite(ph.g[i]) && std::isfinite(ph.d[i]);
    m.largeur = largeur_de(ph);

    // La note : tenue une seconde, puis de quoi s'éteindre. Un kit : la phrase.
    const double tenue = 1.0;
    const Stereo n = s.kit() ? ph : jouer(s, une_note(s.note, 100, tenue, 6));
    constexpr std::size_t F = 384;      // 8 ms
    const std::size_t nf = n.g.size() / F;
    std::vector<double> e(nf);
    double fort = 0;
    for (std::size_t k = 0; k < nf; k++) {
        e[k] = std::sqrt(puissance(n, static_cast<std::ptrdiff_t>(k * F), static_cast<std::ptrdiff_t>((k + 1) * F)));
        m.fini = m.fini && std::isfinite(e[k]);
        fort = std::max(fort, e[k]);
    }
    m.forme.assign(44, 0.0);
    if (fort <= 0) return m;
    std::size_t att = 0, fin = nf - 1;
    while (att < nf && e[att] < 0.7 * fort) att++;
    while (fin > 0 && e[fin] < 0.0316 * fort) fin--;
    constexpr double MS = 1000.0 * F / FREQUENCE_MESURE;
    m.attaque = static_cast<double>(att) * MS;
    m.duree = static_cast<double>(fin + 1) * MS;
    // Un kit : sa phrase dure ce que dure la phrase, et son plus fort est au deuxième temps si sa caisse l'emporte. Il
    // serait parmi les nappes sur la carte : son attaque et sa durée sont celles de ses fûts.
    if (s.kit()) mesurer_les_futs(s, m.attaque, m.duree);
    for (std::size_t c = 0; c < m.forme.size(); c++) {
        double haut = 0;
        for (auto k = static_cast<std::size_t>(static_cast<double>(c) * 50 / MS); k < std::min(nf, static_cast<std::size_t>(static_cast<double>(c + 1) * 50 / MS) + 1); k++) haut = std::max(haut, e[k]);
        m.forme[c] = std::round(100 * haut / fort);
    }
    // La brillance : le centre du spectre, en octaves, pesé en amplitude, de 20 Hz à 16 kHz, tant que le son
    // s'entend et qu'il est tenu. À 70 dB sous sa plus forte raie, une case ne compte plus.
    constexpr std::size_t N = 8192;
    const std::size_t dernier = std::clamp<std::size_t>((fin + 1) * F, N, static_cast<std::size_t>(tenue * FREQUENCE_MESURE));
    std::vector<double> spectre(N / 2, 0.0);
    for (std::size_t de = 0; de + N <= dernier + N / 2; de += N / 2) {
        const std::vector<double> p = puissances(n, de, N);
        for (std::size_t k = 0; k < p.size(); k++) spectre[k] += p[k];
    }
    double haut = 0, poids = 0, somme = 0;
    const double la_case = FREQUENCE_MESURE / N;
    for (std::size_t k = 4; k < spectre.size(); k++) haut = std::max(haut, spectre[k]);
    for (std::size_t k = 4; k < static_cast<std::size_t>(16000 / la_case); k++) {
        if (spectre[k] < haut * 1e-7) continue;
        const double a = std::sqrt(spectre[k]);
        poids += a;
        somme += a * std::log2(static_cast<double>(k) * la_case);
    }
    m.brillance = poids > 0 ? std::exp2(somme / poids) : 0;
    double moyenne = 0;
    for (std::size_t i = 0; i < dernier; i++) moyenne += 0.5 * (n.g[i] + n.d[i]);
    moyenne /= static_cast<double>(dernier);
    m.continu = db(moyenne * moyenne) - db(puissance(n, 0, static_cast<std::ptrdiff_t>(dernier)));
    return m;
}

Stereo jouer_un_jeu(const Son& s, int jeu, bool sans_espace) {
    Jouer comment;
    comment.sans_espace = sans_espace;
    return jouer(s, une_note(JEUX[jeu][0], JEUX[jeu][1], TENUE_S, SUITE_S), comment);
}

Jeux jouer_les_jeux(const Son& s, bool sans_espace) {
    Jeux j;
    for (int k = 0; k < NB_JEUX; k++) j.sons.push_back(jouer_un_jeu(s, k, sans_espace));
    return j;
}

void comparer_un(const Son& a, int jeu, const Stereo& sa, const Stereo& sb, EcartSons& e) {
    const auto etendre = [](double& bas, double& haut, double de, double vers) {
        bas = std::min(bas, de);
        haut = std::max(haut, vers);
    };
    const bool bruit = bruite(a);
    const std::ptrdiff_t pas = bruit ? 4800 : (JEUX[jeu][0] < 48 ? 1920 : 960);
    const auto tranches = static_cast<std::ptrdiff_t>(sa.g.size()) / pas, tenues = static_cast<std::ptrdiff_t>(TENUE_S * FREQUENCE_MESURE) / pas;
    std::vector<double> v;
    for (std::ptrdiff_t i = 0; i < tranches; i++) v.push_back(puissance(sa, i * pas, (i + 1) * pas));
    const double fort = *std::max_element(v.begin(), v.end());
    // Presque muet (un son que son filtre coupe à cette note) : rien à comparer.
    if (fort < 1e-8) return;
    // Le volume au fil du temps, sur 30 dB, à deux millisecondes près : la mesure de S14.
    for (std::ptrdiff_t i = 0; i < tranches; i++) {
        const double va = v[static_cast<std::size_t>(i)];
        if (va < fort * 1e-3) continue;
        double bas = 1e30, haut = 0;
        for (std::ptrdiff_t decalage = -96; decalage <= 96; decalage += 24) {
            if (i * pas + decalage < 0 || (i + 1) * pas + decalage > static_cast<std::ptrdiff_t>(sb.g.size())) continue;
            const double w = puissance(sb, i * pas + decalage, (i + 1) * pas + decalage);
            bas = std::min(bas, w);
            haut = std::max(haut, w);
        }
        // De quoi monter b pour y tenir : l'écart le plus favorable de chaque côté.
        etendre(e.enveloppe_bas, e.enveloppe_haut, db(haut) - db(va), db(bas) - db(va));
    }
    // La tenue : la plus longue suite de tranches à moins de 12 dB de la plus forte.
    std::ptrdiff_t debut = 0, fin = 0, depuis = 0;
    double forte = 0;
    for (std::ptrdiff_t i = 0; i < tenues; i++) forte = std::max(forte, v[static_cast<std::size_t>(i)]);
    for (std::ptrdiff_t i = 0; i <= tenues; i++) {
        if (i < tenues && v[static_cast<std::size_t>(i)] >= forte / 16) continue;
        if (i - depuis > fin - debut) debut = depuis, fin = i;
        depuis = i + 1;
    }
    debut *= pas;
    fin *= pas;
    if (fin <= debut) return;
    if (fin - debut > 14400) debut += 2400;
    const double niveau = db(puissance(sb, debut, fin)) - db(puissance(sa, debut, fin));
    etendre(e.niveau_bas, e.niveau_haut, niveau, niveau);
    // La hauteur : le centre de la plus forte raie de « a », à 70 centièmes près (les voix d'un unisson).
    std::size_t n = 32768;
    while (n > static_cast<std::size_t>(fin - debut)) n /= 2;
    if (n < 8192 || bruit) return;
    const double la_case = FREQUENCE_MESURE / static_cast<double>(4 * n);
    // Quatre fois plus de cases que de trames : le reste de la fenêtre est du silence.
    const auto fine = [&](const Stereo& s) {
        Stereo m;
        m.g.assign(s.g.begin() + debut, s.g.begin() + debut + static_cast<std::ptrdiff_t>(n));
        m.d.assign(s.d.begin() + debut, s.d.begin() + debut + static_cast<std::ptrdiff_t>(n));
        for (std::size_t i = 0; i < n; i++) {
            const double w = 0.5 - 0.5 * std::cos(2 * std::numbers::pi * static_cast<double>(i) / static_cast<double>(n));
            m.g[i] *= w * w;
            m.d[i] *= w * w;
        }
        std::vector<double> p(2 * n, 0.0);
        std::vector<Complexe> x(4 * n);
        for (const std::vector<double>* cote : {&m.g, &m.d}) {
            std::fill(x.begin(), x.end(), Complexe{});
            std::copy(cote->begin(), cote->end(), x.begin());
            fourier(x);
            for (std::size_t k = 0; k < p.size(); k++) p[k] += std::norm(x[k]);
        }
        return p;
    };
    const std::vector<double> pa = fine(sa), pb = fine(sb);
    const auto de = static_cast<std::size_t>(30 / la_case), jusque = std::min(pa.size(), static_cast<std::size_t>(12000 / la_case));
    const auto ou = static_cast<std::size_t>(std::max_element(pa.begin() + static_cast<std::ptrdiff_t>(de), pa.begin() + static_cast<std::ptrdiff_t>(jusque)) - pa.begin());
    const auto centre = [&](const std::vector<double>& p) {
        double poids = 0, somme = 0;
        const auto milieu = static_cast<double>(ou);
        for (auto k = static_cast<std::size_t>(milieu * std::exp2(-70.0 / 1200)); k <= static_cast<std::size_t>(milieu * std::exp2(70.0 / 1200)) + 1 && k < p.size(); k++) {
            poids += p[k];
            somme += p[k] * static_cast<double>(k);
        }
        return poids > 0 ? somme / poids : milieu;
    };
    const double cents = 1200 * std::log2(centre(pb) / centre(pa));
    if (e.hauteur == SANS_MESURE || std::fabs(cents) > std::fabs(e.hauteur)) e.hauteur = cents;
}

EcartSons comparer(const Son& a, const Jeux& de_a, const Jeux& de_b) {
    EcartSons e = EcartSons::rien();
    for (std::size_t j = 0; j < de_a.sons.size(); j++) comparer_un(a, static_cast<int>(j), de_a.sons[j], de_b.sons[j], e);
    return e;
}

void EcartSons::decaler(double de_db) {
    for (double* x : {&niveau_bas, &niveau_haut, &enveloppe_bas, &enveloppe_haut}) *x += de_db;
}
double EcartSons::gain_bas(double n, double e) const { return std::max(-n - niveau_bas, -e - enveloppe_bas); }
double EcartSons::gain_haut(double n, double e) const { return std::min(n - niveau_haut, e - enveloppe_haut); }
double EcartSons::niveau() const { return niveau_bas > niveau_haut ? 0 : std::fabs(niveau_bas) > std::fabs(niveau_haut) ? niveau_bas : niveau_haut; }
double EcartSons::enveloppe() const {
    // Dans la marge des deux millisecondes, l'écart est nul.
    const double sous = std::min(0.0, enveloppe_bas), sur = std::max(0.0, enveloppe_haut);
    return -sous > sur ? sous : sur;
}

double ecart_de_timbre(const Stereo& a, const Stereo& b) {
    constexpr std::size_t N = 8192;
    const auto bandes = [](const Stereo& s) {
        std::vector<double> total(N / 2, 0.0);
        for (std::size_t de = 0; de + N <= s.g.size(); de += N / 2) {
            const std::vector<double> p = puissances(s, de, N);
            for (std::size_t k = 0; k < p.size(); k++) total[k] += p[k];
        }
        std::vector<double> r;
        double tout = 0;
        for (double f = 50; f < 16000; f *= std::cbrt(2.0)) {
            double p = 0;
            for (auto k = static_cast<std::size_t>(f * N / FREQUENCE_MESURE); k < static_cast<std::size_t>(f * std::cbrt(2.0) * N / FREQUENCE_MESURE); k++) p += total[k];
            r.push_back(p);
            tout += p;
        }
        for (double& p : r) p /= std::max(tout, 1e-30);
        return r;
    };
    const std::vector<double> x = bandes(a), y = bandes(b);
    double somme = 0;
    int combien = 0;
    for (std::size_t i = 0; i < x.size(); i++) {
        // Une bande qu'on entend, chez l'un ou chez l'autre : à moins de 50 dB du tout.
        if (std::max(x[i], y[i]) < 1e-5) continue;
        somme += std::fabs(db(std::max(y[i], 1e-6)) - db(std::max(x[i], 1e-6)));
        combien++;
    }
    return combien > 0 ? somme / combien : 0;
}

}  // namespace atelier::outils
