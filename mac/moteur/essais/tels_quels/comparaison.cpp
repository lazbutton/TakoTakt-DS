// TakoTakt Atelier : la console DS d'un côté, le moteur Atelier de l'autre (voir comparaison.h).
#include "tels_quels/comparaison.h"

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "ds/reechantillonneur.h"
#include "ds/sons_coeur.h"
#include "noyau/bloc.h"
#include "noyau/outils.h"
#include "registre_gen.h"

extern "C" {
#include "synthe_interne.h"
}

namespace atelier::tels_quels {

bool detail = false;

// Sous −55 dB de la pleine échelle, on ne compare plus : le souffle de la console (ses 16 bits, l'arrondi
// de son filtre, −68 dB sur un son tenu) y pèse plus de 0,2 dB. Le côté presque muet d'un son tout à
// gauche, le creux d'un trémolo à fond sur un son faible.
constexpr double PLANCHER = 3.16e-6;
// Une raie de moins de seize pas de la sortie de la console (−66 dB) n'y est plus juste à 1,5 dB près.
constexpr double PLANCHER_RAIE_DB = -66;
// Une raie de la console que l'Atelier n'a pas : sous −55 dB c'est son souffle, pas une raie qui manque.
constexpr double PLANCHER_MANQUE_DB = -55;

using banc::Signal;
using banc::Son;

namespace {

constexpr double FREQUENCE = 48000;
constexpr double FREQUENCE_DS = static_cast<double>(HORLOGE_BUS) / TOPS_PAR_TRAME;
// L'établi rend 1 024 trames avant la première note (le fondu d'un projet qui arrive) : la console
// tourne aussi longtemps avant la sienne, pour que les deux LFO en soient au même point.
constexpr int BLOCS_AVANT = 22;
// Les phases de départ des unités d'un oscillateur « recalé » de l'Atelier (voix/oscillateurs).
constexpr double DEPARTS[4] = {0, 0.6180339887, 0.2360679775, 0.8541019662};

// La console prend une note au début d'un bloc (32 trames à 32 728,5 Hz), le moteur au début d'un tour
// (64 trames à 48 kHz). Quinze blocs durent onze tours, à 0,6 µs près : une tenue comptée en « mailles »
// finit au même instant des deux côtés.
constexpr int BLOCS_PAR_MAILLE = 15, TOURS_PAR_MAILLE = 11;
int mailles_de(double secondes) { return std::max(1, static_cast<int>(std::lround(secondes * FREQUENCE / (TOURS_PAR_MAILLE * TOUR)))); }
int blocs_de(double secondes) { return mailles_de(secondes) * BLOCS_PAR_MAILLE; }
double tenue_exacte(double secondes) { return mailles_de(secondes) * TOURS_PAR_MAILLE * TOUR / FREQUENCE; }

// Le passe-haut de la sortie de la console (« sortir », rendu.itcm.arm.c) : un pôle, 1/1024 de moins à
// chaque trame de la DS, soit 5 Hz. Il retire la composante continue d'un son (une FM, une synchro, une
// saturation en font) et laisse une traîne quand la note se coupe. Le général de l'Atelier n'en a pas
// (à S19) : la mesure le pose sur son rendu, pour comparer les sons et non les sorties.
void passe_haut_de_la_console(Signal& s) {
    const double r = std::exp(-FREQUENCE_DS / (1024 * FREQUENCE));
    double x1 = 0, y1 = 0;
    for (double& x : s) {
        const double y = r * (y1 + x - x1);
        x1 = x, y1 = y;
        x = y;
    }
}

// Ce qu'on compare : de 20 Hz à 14 kHz, par les mêmes filtres des deux côtés. Au-dessous, rien ne
// s'entend ; au-dessus de 16,4 kHz la console n'a rien (c'est la moitié de sa fréquence), et l'Atelier
// continue : un bruit blanc y prend 1,7 dB de plus à pleine bande.
void bande_mesuree(Signal& s) {
    const double w = std::tan(std::numbers::pi * 20 / FREQUENCE), q = std::numbers::sqrt2, n = 1 / (1 + q * w + w * w);
    const double b0 = n, b1 = -2 * n, a1 = 2 * (w * w - 1) * n, a2 = (1 - q * w + w * w) * n;
    double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (double& x : s) {
        const double y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
        x2 = x1, x1 = x, y2 = y1, y1 = y;
        x = y;
    }
    // Un sinus cardinal sous une fenêtre de Blackman : plat jusqu'à 13 kHz, −80 dB à 15,5 kHz.
    constexpr int MOITIE = 96;
    static const std::vector<double> h = [] {
        std::vector<double> c(2 * MOITIE + 1);
        const double fc = 14250 / FREQUENCE;
        double somme = 0;
        for (int i = -MOITIE; i <= MOITIE; i++) {
            const double t = std::numbers::pi * i, fenetre = 0.42 + 0.5 * std::cos(t / MOITIE) + 0.08 * std::cos(2 * t / MOITIE);
            c[static_cast<std::size_t>(i + MOITIE)] = (i == 0 ? 2 * fc : std::sin(2 * fc * t) / t) * fenetre;
            somme += c[static_cast<std::size_t>(i + MOITIE)];
        }
        for (double& x : c) x /= somme;
        return c;
    }();
    Signal r(s.size(), 0.0);
    for (std::size_t i = 0; i < s.size(); i++) {
        double y = 0;
        for (int k = -MOITIE; k <= MOITIE; k++) {
            const std::ptrdiff_t j = static_cast<std::ptrdiff_t>(i) + k;
            if (j >= 0 && j < static_cast<std::ptrdiff_t>(s.size())) y += h[static_cast<std::size_t>(k + MOITIE)] * s[static_cast<std::size_t>(j)];
        }
        r[i] = y;
    }
    s = std::move(r);
}

Son par_la_console(const patch_t& son, const Jeu& jeu, const Options& o, double& silence_s) {
    // Le cœur de la DS tel que la console du moteur le règle : 32 voix, les oscillateurs calculés finement.
    synthe_init();
    synthe_processeur(o.oscillateurs_fins ? PROC_MAX : PROC_NORMAL);
    synthe_patch(0, &son);
    if (o.sample) {
        synthe_sample(0, &o.sample->coeur().sample);
        synthe_envers(0, o.envers);
        if (o.nuage != nullptr) {
            synthe_grain(0, o.nuage);
            synthe_grain_graine(static_cast<std::uint32_t>(o.tirage) * 7919U);
        }
    }
    // Un autre tirage : d'autres graines pour le bruit des voix (celles de synthe_init, décalées).
    if (o.tirage != 0)
        for (int v = 0; v < VOIX_MAX; v++) S.voix[v].bruit = 0x12345u + static_cast<std::uint32_t>(v + 64 * o.tirage) * 7919u;
    // Son écho : le temps d'un pas à 120 à la noire, en trames entières, comme le séquenceur de la console le compte.
    if (o.echo) synthe_echo(static_cast<int>(FREQUENCE_DS * 60 / (120 * 4)) * o.echo_temps, o.echo_retour, o.echo_niveau);
    const int tenue = blocs_de(jeu.tenue_s), suite = static_cast<int>(jeu.suite_s * FREQUENCE_DS / BLOC) + 8;
    const int puis = jeu.puis >= 0 ? blocs_de(jeu.puis_s) : -1;
    std::vector<std::int16_t> s(static_cast<std::size_t>(tenue + suite) * 2 * BLOC), avant(2 * BLOC);
    for (int b = 0; b < BLOCS_AVANT; b++) synthe_bloc(avant.data());
    synthe_note_on(0, jeu.note, jeu.velocite);
    if (o.caler_les_phases)
        for (int v = 0; v < VOIX_MAX; v++) {
            voix_t& voix = S.voix[v];
            if (voix.etat == VOIX_LIBRE) continue;
            voix.ph1 = voix.ph2 = static_cast<std::uint32_t>(DEPARTS[voix.uni & 3] * 4294967296.0);
        }
    int repos = -1;
    for (int b = 0; b < tenue + suite; b++) {
        if (b == puis) synthe_note_on(0, jeu.puis, jeu.velocite);
        if (b == tenue) {
            synthe_note_off(0, jeu.note);
            if (jeu.puis >= 0) synthe_note_off(0, jeu.puis);
        }
        synthe_bloc(&s[static_cast<std::size_t>(b) * 2 * BLOC]);
        if (b >= tenue && repos < 0 && synthe_au_repos()) repos = b + 1;
    }
    silence_s = repos >= 0 ? repos * BLOC / FREQUENCE_DS : 1e9;
    // À la fréquence de la carte, par le rééchantillonneur de la console.
    ds::Reechantillonneur r(FREQUENCE);
    Son rendu;
    rendu.frequence = FREQUENCE;
    rendu.g.resize(r.sorties_au_plus(s.size() / 2));
    rendu.d.resize(rendu.g.size());
    const std::size_t n = r.passer(s.data(), s.size() / 2, rendu.g.data(), rendu.d.data());
    rendu.g.resize(n);
    rendu.d.resize(n);
    return rendu;
}

Son par_l_atelier(const patch_t& son, const Jeu& jeu, const Options& o) {
    outils::SonAtelier a = outils::importer_son(son.p, 100, o.sample ? outils::Source::sample : outils::Source::oscillateurs, o.nuage);
    if (o.echo) outils::envoyer_les_voix_entieres(a, son.p);       // comme dans un projet
    banc::Etabli e({FREQUENCE, 0, false, static_cast<std::uint64_t>(1 + o.tirage)});
    auto nom = [](std::uint16_t id) { return std::string(reg::trouver(id)->id); };
    for (const outils::Valeur& v : a.son) e.regler(0, nom(v.id), v.valeur);
    if (o.caler_les_phases) e.regler(0, "osc2.phase", 1);
    if (!o.voix_entieres) e.regler(0, "melange.unisson", 0);
    if (o.glisse_droite) e.regler(0, "melange.glisse_loi", 0);
    int place = 0;
    for (const outils::Fil& f : a.fils) {
        e.fil(0, place, f.source, nom(f.cible), f.quantite);
        e.regler(0, "fil.sens", f.autour ? 1 : 0, place);
        e.regler(0, "fil.decalage", f.decalage, place);
        e.regler(0, "fil.lissage", f.lissage, place);
        place++;
    }
    for (const outils::Valeur& v : a.tranche) e.regler(0, nom(v.id), v.valeur);
    if (o.echo) {
        // L'écho du projet, sur le retour Écho, comme l'import le pose.
        const outils::EchoAtelier echo = outils::importer_echo(o.echo_temps, o.echo_retour, o.echo_niveau);
        e.effet(RETOUR_ECHO, 0, "echo");
        for (const outils::Valeur& v : echo.effet) e.regler(RETOUR_ECHO, nom(v.id), v.valeur, 0);
        for (const outils::Valeur& v : echo.tranche) e.regler(RETOUR_ECHO, nom(v.id), v.valeur);
    }
    if (o.sample) e.moteur().son_de_piste(0, o.sample->pour_les_voix(son.p[P_MIX] == DEPART_BOUCLE, o.envers));
    const int retard = e.moteur().retard();
    e.note(0, jeu.note, jeu.velocite);
    Son rendu;
    if (jeu.puis >= 0) {
        rendu = e.rendre(tenue_exacte(jeu.puis_s));
        e.note(0, jeu.puis, jeu.velocite);
        const Son reste = e.rendre(tenue_exacte(jeu.tenue_s) - tenue_exacte(jeu.puis_s));
        rendu.g.insert(rendu.g.end(), reste.g.begin(), reste.g.end());
        rendu.d.insert(rendu.d.end(), reste.d.begin(), reste.d.end());
        e.relacher(0, jeu.puis);
    } else {
        rendu = e.rendre(tenue_exacte(jeu.tenue_s));
    }
    e.relacher(0, jeu.note);
    const Son fin = e.rendre(jeu.suite_s + retard / FREQUENCE);
    rendu.g.insert(rendu.g.end(), fin.g.begin(), fin.g.end());
    rendu.d.insert(rendu.d.end(), fin.d.begin(), fin.d.end());
    rendu.g.erase(rendu.g.begin(), rendu.g.begin() + retard);
    rendu.d.erase(rendu.d.begin(), rendu.d.begin() + retard);
    return rendu;
}

double carre_moyen(const Signal& s, std::size_t de, std::size_t a) {
    double somme = 0;
    a = std::min(a, s.size());
    for (std::size_t i = de; i < a; i++) somme += s[i] * s[i];
    return a > de ? somme / static_cast<double>(a - de) : 0;
}

// Le volume au fil du temps : la moyenne des carrés de chaque tranche de « pas » trames.
std::vector<double> volume(const Signal& s, std::size_t pas, std::size_t jusqu_a) {
    std::vector<double> v;
    for (std::size_t i = 0; i + pas <= std::min(jusqu_a, s.size()); i += pas) v.push_back(carre_moyen(s, i, i + pas));
    return v;
}

double db10(double puissance) { return puissance > 0 ? 10 * std::log10(puissance) : banc::SILENCE_DB; }

Signal morceau(const Signal& s, std::size_t de, std::size_t n) {
    Signal m(n, 0.0);
    for (std::size_t i = 0; i < n && de + i < s.size(); i++) m[i] = s[de + i];
    return m;
}

// Les sommets d'un spectre entre 30 Hz et 12 kHz, à moins de « sous » dB du plus haut : leur fréquence.
std::vector<double> sommets(const banc::Spectre& sp, double sous, double* plus_haut = nullptr) {
    const auto de = static_cast<std::size_t>(30 / sp.pas), a = std::min(sp.db.size() - 1, static_cast<std::size_t>(12000 / sp.pas));
    double haut = banc::SILENCE_DB;
    for (std::size_t i = de; i <= a; i++) haut = std::max(haut, sp.db[i]);
    if (plus_haut != nullptr) *plus_haut = haut;
    // Le lobe de la fenêtre fait une trentaine de cases de large : un sommet domine ses voisines.
    constexpr std::size_t VOISINES = 40;
    std::vector<double> f;
    for (std::size_t i = de; i <= a; i++) {
        if (sp.db[i] < haut - sous) continue;
        bool sommet = true;
        for (std::size_t k = i > VOISINES ? i - VOISINES : 0; k <= std::min(sp.db.size() - 1, i + VOISINES) && sommet; k++)
            sommet = sp.db[k] < sp.db[i] || (sp.db[k] == sp.db[i] && k >= i);
        if (sommet) f.push_back(static_cast<double>(i) * sp.pas);
    }
    return f;
}

// Une transformée de Fourier rapide, sur place (n : une puissance de deux).
void fourier(std::vector<std::complex<double>>& x) {
    const std::size_t n = x.size();
    for (std::size_t i = 1, j = 0; i < n; i++) {
        std::size_t bit = n >> 1;
        for (; (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(x[i], x[j]);
    }
    for (std::size_t longueur = 2; longueur <= n; longueur <<= 1) {
        const std::complex<double> w = std::polar(1.0, -2 * std::numbers::pi / static_cast<double>(longueur));
        for (std::size_t i = 0; i < n; i += longueur) {
            std::complex<double> wk = 1;
            for (std::size_t k = 0; k < longueur / 2; k++, wk *= w) {
                const std::complex<double> u = x[i + k], v = x[i + k + longueur / 2] * wk;
                x[i + k] = u + v;
                x[i + k + longueur / 2] = u - v;
            }
        }
    }
}

// La puissance d'un morceau de son par bandes jusqu'à 12 kHz : d'un tiers d'octave depuis 100 Hz, ou d'une
// octave depuis 200 Hz (assez larges pour que le niveau d'un bruit y soit le sien à quelques dixièmes de
// dB près sur une demi-seconde). Des fenêtres de 85 ms qui se recouvrent aux trois quarts, la première à
// cheval sur le début : chaque instant du morceau pèse le même poids, son attaque comprise. Une seule grande
// fenêtre pèserait surtout le milieu, et un son qui bouge vite (une hauteur qui tombe en 50 ms) s'y lirait mal.
std::vector<double> bandes(const Signal& s, std::size_t debut, std::size_t fin, bool octaves) {
    constexpr std::size_t N = 4096;
    std::vector<double> puissance(N / 2, 0.0);
    std::vector<std::complex<double>> x(N);
    int fenetres = 0;
    for (std::ptrdiff_t de = static_cast<std::ptrdiff_t>(debut) - static_cast<std::ptrdiff_t>(3 * N / 4); de < static_cast<std::ptrdiff_t>(fin); de += N / 4) {
        for (std::size_t i = 0; i < N; i++) {
            const std::ptrdiff_t j = de + static_cast<std::ptrdiff_t>(i);
            const double v = j >= static_cast<std::ptrdiff_t>(debut) && j < static_cast<std::ptrdiff_t>(std::min(fin, s.size())) ? s[static_cast<std::size_t>(j)] : 0.0;
            // Blackman-Harris à quatre termes : ce qu'une bande forte verse dans sa voisine reste 92 dB dessous.
            const double t = 2 * std::numbers::pi * static_cast<double>(i) / N;
            x[i] = v * (0.35875 - 0.48829 * std::cos(t) + 0.14128 * std::cos(2 * t) - 0.01168 * std::cos(3 * t));
        }
        fourier(x);
        for (std::size_t i = 0; i < N / 2; i++) puissance[i] += std::norm(x[i]);
        fenetres++;
    }
    // En puissance vraie (un sinus d'amplitude 1 : un demi), moyenne des fenêtres. La somme des carrés de
    // la fenêtre : 0,2580 × N.
    for (double& p : puissance) p *= 2 / (0.2580 * N * N * std::max(1, fenetres));
    std::vector<double> b;
    const double pas = octaves ? 2 : std::cbrt(2.0), case_hz = FREQUENCE / N;
    for (double f = octaves ? 200 : 100; f < 12000; f *= pas) {
        double p = 0;
        for (auto i = static_cast<std::size_t>(f / case_hz); i < std::min(N / 2, static_cast<std::size_t>(std::min(12800.0, pas * f) / case_hz)); i++) p += puissance[i];
        b.push_back(p);
    }
    return b;
}

// Le son bouge vite pendant la note : un vibrato, l'enveloppe sur la hauteur (en FM, sur l'indice), ou un
// LFO de plus de 2 Hz sur le volume, la coupure ou la largeur d'un carré. Ses raies sont alors des
// grappes que la fenêtre ne sépare pas.
bool son_qui_bouge(const patch_t& p) {
    const bool carre = p.p[P_FORME1] == FORME_CARRE || p.p[P_FORME2] == FORME_CARRE;
    const bool lfo_rapide = p.p[P_LFO_VITESSE] >= 80 && (p.p[P_TREMOLO] != 0 || p.p[P_LFO_FILTRE] != 0 || (carre && p.p[P_LFO_LARGEUR] != 0));
    return p.p[P_LFO_HAUTEUR] != 0 || p.p[P_ENV_MOD] != 64 || lfo_rapide;
}

// La coupure d'un son pour une note, en demi-tons (comme « rendre_voix » la compte) : la plus basse et la
// plus haute de la note, et celle où elle se tient.
struct Coupure {
    double basse, haute, tenue;
};
Coupure coupure_de(const patch_t& p, int note, int velocite) {
    const double fixe = 20 + p.p[P_COUPURE] * 112 / 127.0 + (note - 60) * p.p[P_SUIVI] / 127.0 + (velocite - 64) * p.p[P_VEL_FILTRE] * 0.75 / 256;
    const double env = (p.p[P_ENV_FILTRE] - 64) * 1.125, lfo = p.p[P_LFO_FILTRE] * 97 / 256.0;
    return {fixe + std::min(0.0, env) - lfo, fixe + std::max(0.0, env) + lfo, fixe + env * p.p[P_FS] / 127.0};
}
// Les notes et les vélocités du tableau : une raison vaut pour le son, quel que soit le jeu.
constexpr int NOTES[3] = {40, 60, 84}, VELOCITES[2] = {110, 50};

bool filtre_presque_ferme(const patch_t& p) {
    for (int note : NOTES)
        for (int velocite : VELOCITES) {
            const Coupure c = coupure_de(p, note, velocite);
            // Sous 200 Hz (la note 56), les coefficients de la console n'ont plus que quelques unités.
            if (c.basse < 56) return true;
            // La note à plus de 24 dB sous sa crête : 12 dB par octave en bas et en haut, 6 en bande.
            const double ecart = p.p[P_FILTRE] == FILTRE_BAS ? note - c.tenue : (c.tenue - note) / (p.p[P_FILTRE] == FILTRE_BANDE ? 2 : 1);
            if (ecart > 24) return true;
        }
    return false;
}

// La hauteur menée hors de ce que la console sait jouer (ses notes 0 à 127 : de 8 Hz à 12,5 kHz).
bool hauteur_hors_de_portee(const patch_t& p) {
    const double env = p.p[P_MODE] == MODE_FM ? 0 : (p.p[P_ENV_MOD] - 64) * 195 / 256.0, vibrato = (p.p[P_LFO_HAUTEUR] * p.p[P_LFO_HAUTEUR] / 127) * 24 / 256.0;
    const double second = p.p[P_MIX] != 0 || p.p[P_MODE] != MODE_MIX ? p.p[P_DEMITONS] - 24 : 0;
    for (int note : NOTES)
        if (note + std::max(0.0, env) + vibrato + std::max(0.0, second) > 127 || note + std::min(0.0, env) - vibrato + std::min(0.0, second) < 16) return true;
    return false;
}

bool lfo_au_hasard(const patch_t& p) {
    return p.p[P_LFO_FORME] == LFO_HASARD && (p.p[P_LFO_HAUTEUR] != 0 || p.p[P_LFO_FILTRE] != 0 || p.p[P_LFO_LARGEUR] != 0 || p.p[P_TREMOLO] != 0);
}

}  // namespace

double part_de_bruit(const patch_t& p) {
    // La puissance d'une onde de ±1 : scie, carré, triangle, sinus, bruit.
    static const double PUISSANCE[5] = {1 / 3.0, 1.0, 1 / 3.0, 0.5, 1 / 3.0};
    const int f1 = std::min<int>(p.p[P_FORME1], 4), f2 = std::min<int>(p.p[P_FORME2], 4), mode = p.p[P_MODE];
    const double m2 = p.p[P_MIX] / 127.0, m1 = 1 - m2, sub = p.p[P_SUB] / 127.0, bruit = std::pow(p.p[P_BRUIT] / 127.0, 2.5);
    double sons = sub * sub, bruits = bruit * bruit / 3;
    auto ajouter = [&](double niveau, double puissance, bool du_bruit) { (du_bruit ? bruits : sons) += niveau * niveau * puissance; };
    switch (mode) {
        case MODE_SYNC:
            ajouter(m1, PUISSANCE[f1], f1 == FORME_BRUIT);
            ajouter(m2, PUISSANCE[f2], false);      // un esclave de bruit est une scie
            break;
        case MODE_FM:
            ajouter(m1, 0.5, f2 == FORME_BRUIT);    // un sinus plié par du bruit est du bruit
            ajouter(m2, PUISSANCE[f2], f2 == FORME_BRUIT);
            break;
        case MODE_ANNEAU:
            ajouter(m1, PUISSANCE[f1], f1 == FORME_BRUIT);
            ajouter(m2, PUISSANCE[f1] * PUISSANCE[f2], f1 == FORME_BRUIT || f2 == FORME_BRUIT);
            break;
        default:
            ajouter(m1, PUISSANCE[f1], f1 == FORME_BRUIT);
            ajouter(m2, PUISSANCE[f2], f2 == FORME_BRUIT);
            break;
    }
    return sons + bruits > 0 ? bruits / (sons + bruits) : 0;
}

bool tient(const Ecarts& e) {
    auto dans = [](double v, double visee) { return v == SANS || std::fabs(v) <= visee; };
    return dans(e.hauteur, VISEE_HAUTEUR) && dans(e.niveau, VISEE_NIVEAU) && dans(e.enveloppe, VISEE_ENVELOPPE) && dans(e.harmoniques, VISEE_HARMONIQUES);
}

Ecarts pire(const Ecarts& a, const Ecarts& b) {
    auto pire_de = [](double x, double y) {
        if (x == SANS) return y;
        if (y == SANS) return x;
        return std::fabs(x) >= std::fabs(y) ? x : y;
    };
    Ecarts e;
    e.hauteur = pire_de(a.hauteur, b.hauteur);
    e.niveau = pire_de(a.niveau, b.niveau);
    e.enveloppe = pire_de(a.enveloppe, b.enveloppe);
    e.harmoniques = pire_de(a.harmoniques, b.harmoniques);
    e.en_plus = a.en_plus == SANS ? b.en_plus : (b.en_plus == SANS ? a.en_plus : std::max(a.en_plus, b.en_plus));
    e.raies = a.raies + b.raies;
    e.muet = a.muet && b.muet;
    e.en_bandes = a.en_bandes || b.en_bandes;
    return e;
}

Rendus rendre(const patch_t& son, const Jeu& jeu, const Options& o) {
    // Sans son écho, sauf si on le demande.
    patch_t p = son;
    if (!o.echo) p.p[P_ECHO] = 0;
    Rendus r;
    r.console = par_la_console(p, jeu, o, r.silence_s);
    r.atelier = par_l_atelier(p, jeu, o);
    return r;
}

namespace {

// Un côté des deux rendus.
Ecarts mesurer_un_cote(const patch_t& son, const Jeu& jeu, const Signal& ds, const Signal& at, double silence_s) {
    Ecarts e;
    const auto tenue = static_cast<std::size_t>(mailles_de(jeu.tenue_s) * TOURS_PAR_MAILLE * TOUR);
    // Jusqu'au silence de la console : au-delà elle ne sort plus rien, d'un coup (voir Rendus).
    const std::size_t tout = std::min({ds.size(), at.size(), silence_s < 1e8 ? static_cast<std::size_t>(silence_s * FREQUENCE) : ds.size()});
    // Un bruit se compare par octaves. Un son dont la hauteur ou l'indice de FM bouge, par tiers d'octave :
    // ses raies sont étalées, et les plus faibles portent surtout les marches de la console (sa hauteur va
    // par 256es de demi-ton, un bloc à la fois). Seules comptent les bandes à moins de 20 dB de la plus
    // forte : celles qui portent le timbre s'accordent au dixième de dB ; plus bas, entre deux harmoniques,
    // il ne reste que le claquement de l'attaque et le souffle de la console, qui ne se ressemblent pas.
    const bool bruit = part_de_bruit(son) >= 0.02 || lfo_au_hasard(son);
    e.en_bandes = bruit || son_qui_bouge(son);

    // Le volume au fil du temps, par tranches de 20 ms ; 40 pour une note grave (plus d'une période par
    // tranche), 100 pour un bruit (assez de bruit par tranche pour que son niveau soit le sien).
    const std::size_t pas = bruit ? 4800 : (jeu.note < 48 ? 1920 : 960);
    const std::vector<double> vds = volume(ds, pas, tout);
    double fort = 0;
    for (double v : vds) fort = std::max(fort, v);
    if (fort < 1e-9) {
        e.muet = true;
        return e;
    }
    // À deux millisecondes près : c'est le grain de la console. Ses enveloppes et son LFO avancent d'un
    // bloc à la fois (1 ms) et son volume va en ligne droite d'un bloc au suivant : le front d'un LFO
    // carré tombe jusqu'à 1,5 ms après son heure. Et dans la console du moteur l'onde a 0,7 ms de retard
    // sur son enveloppe (le filtre demi-bande de ses oscillateurs fins) : quand le volume tombe de
    // plusieurs dB par milliseconde, une tranche pèse surtout son début, et ce qu'elle mesure dépend de la
    // phase de l'onde à cet instant. On lit donc la tranche de l'Atelier à tous les décalages de −2 à
    // +2 ms : l'écart est ce qui dépasse.
    // Sur 30 dB sous la tranche la plus forte. Plus bas, la console laisse après chaque note une traîne de
    // quelques hertz que l'Atelier n'a pas : l'arrondi de son filtre fait une composante continue, que son
    // passe-haut de sortie rend en 30 ms quand la note se coupe.
    e.enveloppe = 0;
    for (std::size_t i = 0; i < vds.size(); i++) {
        if (vds[i] < fort * 1e-3 || vds[i] < PLANCHER) continue;
        double bas = 1e30, haut = 0;
        for (int decalage = -96; decalage <= 96; decalage += 12) {
            const std::ptrdiff_t de = static_cast<std::ptrdiff_t>(i * pas) + decalage;
            if (de < 0 || static_cast<std::size_t>(de) + pas > at.size()) continue;
            const double v = carre_moyen(at, static_cast<std::size_t>(de), static_cast<std::size_t>(de) + pas);
            bas = std::min(bas, v);
            haut = std::max(haut, v);
        }
        if (haut == 0 && bas > 1e29) continue;
        const double ecart = vds[i] > haut ? db10(haut) - db10(vds[i]) : (vds[i] < bas ? db10(bas) - db10(vds[i]) : 0);
        if (std::fabs(ecart) > std::fabs(e.enveloppe)) e.enveloppe = ecart;
    }

    // La tenue : la plus longue suite de tranches à moins de 12 dB de la plus forte, avant le relâché.
    std::size_t debut = 0, fin = 0;
    {
        const std::size_t tranches = std::min(vds.size(), tenue / pas);
        double forte = 0;
        for (std::size_t i = 0; i < tranches; i++) forte = std::max(forte, vds[i]);
        std::size_t depuis = 0;
        for (std::size_t i = 0; i <= tranches; i++) {
            if (i < tranches && vds[i] >= forte / 16) continue;
            if (i - depuis > fin - debut) debut = depuis, fin = i;
            depuis = i + 1;
        }
        debut *= pas;
        fin *= pas;
    }
    if (fin <= debut) return e;
    // Une longue tenue : sans son attaque.
    if (fin - debut > 14400) debut += 2400;

    if (carre_moyen(ds, debut, fin) >= PLANCHER) e.niveau = db10(carre_moyen(at, debut, fin)) - db10(carre_moyen(ds, debut, fin));

    if (e.en_bandes) {
        const std::vector<double> bds = bandes(ds, debut, fin, bruit), bat = bandes(at, debut, fin, bruit);
        double forte = 0;
        for (double b : bds) forte = std::max(forte, b);
        e.harmoniques = 0;
        for (std::size_t i = 0; i < bds.size(); i++) {
            if (detail) std::printf("      bande %2zu  console %7.2f  atelier %7.2f  %+6.2f%s\n", i, db10(bds[i] / forte), db10(bat[i] / forte), db10(bat[i]) - db10(bds[i]), bds[i] < forte * 1e-2 ? "  (non comptée)" : "");
            if (bds[i] < forte * 1e-2 || bds[i] < PLANCHER) continue;
            e.raies++;
            const double ecart = db10(bat[i]) - db10(bds[i]);
            if (std::fabs(ecart) > std::fabs(e.harmoniques)) e.harmoniques = ecart;
        }
        if (bruit) return e;
    }
    // Le spectre de la tenue : la même puissance de deux des deux côtés.
    std::size_t n = 32768;
    while (n > fin - debut) n /= 2;
    if (n < 2048) return e;
    const Signal sds = morceau(ds, debut, n), sat = morceau(at, debut, n);
    const banc::Spectre spds = banc::spectre(sds, FREQUENCE), spat = banc::spectre(sat, FREQUENCE);
    // La hauteur : celle de la plus forte raie, si la tenue dure assez et que le son en a une.
    if (n >= 8192) {
        double ou = 0;
        const double pic = spds.pic(30, 12000, &ou);
        // Sous un vibrato de plus d'un quart de ton, la plus forte raie n'est plus la note ; sous un vibrato
        // qui saute (un LFO carré, en scie ou au hasard), il y en a deux.
        const int vibrato = (son.p[P_LFO_HAUTEUR] * son.p[P_LFO_HAUTEUR] / 127) * 24;
        const bool lisse = son.p[P_LFO_FORME] == LFO_TRIANGLE || son.p[P_LFO_FORME] == LFO_SINUS;
        const bool vibrato_profond = vibrato > 128 || (!lisse && vibrato > 8);
        if (!vibrato_profond && std::pow(10.0, pic / 10) / 2 > 0.02 * carre_moyen(sds, 0, n)) {
            if (son.p[P_UNISSON] == 0) {
                e.hauteur = banc::cents(banc::hauteur_hz(sat, FREQUENCE, ou), banc::hauteur_hz(sds, FREQUENCE, ou));
            } else {
                // Un unisson : plusieurs raies de même force à quelques centièmes ; la plus forte n'est pas
                // forcément la même des deux côtés. La hauteur est le centre de leur grappe (à ±70 centièmes).
                auto centre = [&](const banc::Spectre& sp) {
                    double poids = 0, somme = 0;
                    for (auto i = static_cast<std::size_t>(ou * std::exp2(-70.0 / 1200) / sp.pas); i <= static_cast<std::size_t>(ou * std::exp2(70.0 / 1200) / sp.pas) && i < sp.db.size(); i++) {
                        const double p = std::pow(10.0, sp.db[i] / 10);
                        poids += p;
                        somme += p * static_cast<double>(i) * sp.pas;
                    }
                    return somme / poids;
                };
                e.hauteur = banc::cents(centre(spat), centre(spds));
            }
        }
    }
    if (e.en_bandes) return e;
    // Raie par raie, jusqu'à 40 dB sous la plus forte.
    double haut_ds = 0;
    const std::vector<double> raies_ds = sommets(spds, 40, &haut_ds);
    const std::vector<double> raies = sommets(spat, 40);
    e.harmoniques = 0;
    // D'abord ce que la console a en plus : ses raies que l'Atelier n'a pas, ou 10 dB plus bas. À moins de
    // 30 dB de sa plus forte et au-dessus de −55 dB, c'est une raie qui manque à l'Atelier : un écart. Plus
    // bas, c'est son repliement (un anneau de deux ondes riches, un carré très étroit) ou son souffle : il
    // dit jusqu'où ses raies se lisent.
    double sale = banc::SILENCE_DB;
    for (double f : raies_ds) {
        const double la = banc::raie_db(sds, FREQUENCE, f), ici = banc::raie_db(sat, FREQUENCE, f);
        if (ici > la - 10) continue;
        e.en_plus = e.en_plus == SANS ? la - haut_ds : std::max(e.en_plus, la - haut_ds);
        if (la - haut_ds > -30 && la > PLANCHER_MANQUE_DB) {
            if (detail) std::printf("      raie %8.1f Hz  console %7.2f  atelier %7.2f  %+6.2f  (elle manque à l'Atelier)\n", f, la, ici, ici - la);
            if (std::fabs(ici - la) > std::fabs(e.harmoniques)) e.harmoniques = ici - la;
        } else {
            sale = std::max(sale, la);
        }
    }
    // Puis les raies de l'Atelier (le son propre), lues des deux côtés à la même fréquence. Une raie qui
    // ne dépasse pas de 16 dB le repliement de la console ne s'y lit plus à 1,5 dB près : on ne la compare pas.
    for (double f : raies) {
        const double la = banc::raie_db(sds, FREQUENCE, f), ici = banc::raie_db(sat, FREQUENCE, f), ecart = ici - la;
        if (std::max(la, ici) < sale + 16 || std::max(la, ici) < PLANCHER_RAIE_DB) continue;
        if (detail) std::printf("      raie %8.1f Hz  console %7.2f  atelier %7.2f  %+6.2f\n", f, la, ici, ecart);
        e.raies++;
        if (std::fabs(ecart) > std::fabs(e.harmoniques)) e.harmoniques = ecart;
    }
    return e;
}

}  // namespace

Ecarts mesurer(const patch_t& son, const Jeu& jeu, const Rendus& r) {
    const bool centre = r.console.g == r.console.d && r.atelier.g == r.atelier.d;
    auto preparer = [](Signal s, bool atelier) {
        if (atelier) passe_haut_de_la_console(s);
        bande_mesuree(s);
        return s;
    };
    // Un son au centre : les deux côtés sont les mêmes.
    if (centre) return mesurer_un_cote(son, jeu, preparer(r.console.g, false), preparer(r.atelier.g, true), r.silence_s);
    // Un côté à plus de 20 dB sous l'autre (un son presque tout à gauche) ne se mesure pas : on ne l'entend
    // pas sous l'autre, et le souffle de la console y pèse.
    const double pg = carre_moyen(r.console.g, 0, r.console.g.size()), pd = carre_moyen(r.console.d, 0, r.console.d.size());
    const bool gauche = pg >= pd * 0.01, droite = pd >= pg * 0.01;
    Ecarts e;
    if (gauche) e = mesurer_un_cote(son, jeu, preparer(r.console.g, false), preparer(r.atelier.g, true), r.silence_s);
    if (droite) {
        const Ecarts d = mesurer_un_cote(son, jeu, preparer(r.console.d, false), preparer(r.atelier.d, true), r.silence_s);
        const int raies = gauche ? e.raies : d.raies;
        e = gauche ? pire(e, d) : d;
        e.raies = raies;
    }
    return e;
}

Ecarts comparer(const patch_t& son, const Jeu& jeu, const Options& o) {
    if (part_de_bruit(son) < 0.02) return mesurer(son, jeu, rendre(son, jeu, o));
    Ecarts moyenne;
    double somme[4] = {};
    int combien[4] = {};
    for (int k = 0; k < TIRAGES; k++) {
        Options tirage = o;
        tirage.tirage = o.tirage + k;
        const Ecarts e = mesurer(son, jeu, rendre(son, jeu, tirage));
        if (k == 0) moyenne = e;
        const double v[4] = {e.hauteur, e.niveau, e.enveloppe, e.harmoniques};
        for (int i = 0; i < 4; i++)
            if (v[i] != SANS) somme[i] += v[i], combien[i]++;
    }
    double* const champs[4] = {&moyenne.hauteur, &moyenne.niveau, &moyenne.enveloppe, &moyenne.harmoniques};
    for (int i = 0; i < 4; i++) *champs[i] = combien[i] > 0 ? somme[i] / combien[i] : SANS;
    return moyenne;
}

const std::vector<Raison>& raisons() {
    static const std::vector<Raison> r = {
        {"hasard du LFO", "le LFO au hasard ne tire pas les mêmes valeurs des deux côtés",
         [](const patch_t& p) { return lfo_au_hasard(p); }, [](patch_t& p) { p.p[P_LFO_FORME] = LFO_SINUS; }},
        {"sous-oscillateur de l'unisson", "un sous-oscillateur par voix d'unisson, des deux côtés depuis S35 : des carrés graves qui battent, et que la saturation mêle au reste",
         [](const patch_t& p) { return p.p[P_UNISSON] > 0 && p.p[P_SUB] > 0; }, [](patch_t& p) { p.p[P_SUB] = 0; }},
        {"saturation de l'unisson", "chaque voix d'un unisson a sa saturation, des deux côtés depuis S35 ; celle de la DS, en entiers, se replie, et les écarts de chaque voix s'ajoutent",
         [](const patch_t& p) { return p.p[P_UNISSON] > 0 && p.p[P_SATURATION] > 0; }, [](patch_t& p) { p.p[P_SATURATION] = 0; }},
        {"bruit", "du bruit : chaque côté tire le sien (trois tirages, l'écart moyen) ; borné à 16,4 kHz des deux côtés depuis S35",
         [](const patch_t& p) { return part_de_bruit(p) > 0; },
         [](patch_t& p) {
             p.p[P_BRUIT] = 0;
             if (p.p[P_FORME1] == FORME_BRUIT) p.p[P_FORME1] = FORME_SINUS;
             if (p.p[P_FORME2] == FORME_BRUIT) p.p[P_FORME2] = FORME_SINUS;
         }},
        {"unisson", "les voix d'un unisson : leurs écarts au 256e de demi-ton sur la DS, leurs phases en Sync",
         [](const patch_t& p) { return p.p[P_UNISSON] > 0; }, [](patch_t& p) { p.p[P_UNISSON] = 0; }},
        {"saturation", "la saturation de la DS, en entiers et repliée ; celle de l'Atelier ne se replie pas",
         [](const patch_t& p) { return p.p[P_SATURATION] > 0; }, [](patch_t& p) { p.p[P_SATURATION] = 0; }},
        {"coupure menée hors de sa course", "le LFO mène la coupure au-delà de sa course ; bornée après l'enveloppe, le clavier et la vélocité des deux côtés depuis S35",
         [](const patch_t& p) {
             // La coupure réglée, plus ou moins ce que le LFO y ajoute (P_LFO_FILTRE × 97 / 256 demi-tons).
             const double note = 20 + p.p[P_COUPURE] * 112 / 127.0, lfo = p.p[P_LFO_FILTRE] * 97 / 256.0;
             return p.p[P_LFO_FILTRE] != 0 && (note + lfo > 135.3 || note - lfo < 15.5);
         },
         [](patch_t& p) { p.p[P_LFO_FILTRE] = 0; }},
        {"filtre presque fermé", "le filtre retire presque tout le son (la note plus de 24 dB sous sa crête), ou sa coupure passe sous 200 Hz : la console y calcule avec des coefficients de quelques unités, et son filtre ne descend pas sous −40 dB",
         [](const patch_t& p) { return filtre_presque_ferme(p); },
         [](patch_t& p) {
             p.p[P_FILTRE] = FILTRE_BAS;
             p.p[P_COUPURE] = 127;
             p.p[P_RESO] = 0;
             p.p[P_ENV_FILTRE] = 64;
             p.p[P_SUIVI] = 0;
             p.p[P_LFO_FILTRE] = 0;
         }},
        {"hauteur hors de portée", "l'enveloppe ou le vibrato mènent la hauteur hors de ce que la console sait jouer (de 8 Hz à 12,5 kHz) : elle s'y arrête, l'Atelier continue",
         [](const patch_t& p) { return hauteur_hors_de_portee(p); },
         [](patch_t& p) {
             p.p[P_ENV_MOD] = 64;
             p.p[P_LFO_HAUTEUR] = 0;
         }},
        {"synchro aux extrêmes", "en Sync, un esclave plus grave que son maître ne fait jamais un tour, et un maître de bruit en cache les fronts : il ne reste que des corrections de fronts, qui ne sont pas les mêmes",
         [](const patch_t& p) { return p.p[P_MODE] == MODE_SYNC && (p.p[P_FORME1] == FORME_BRUIT || p.p[P_DEMITONS] < 24 || p.p[P_ENV_MOD] < 64); },
         [](patch_t& p) { p.p[P_MODE] = MODE_MIX; }},
        // Ce n'est pas le son qui change, c'est la console, réglée comme la DS elle-même. Seule, elle est essayée
        // la première ; avec les autres, à cette place.
        {"retard des oscillateurs fins", "dans la console du moteur, l'onde a 0,7 ms de retard sur ses enveloppes (le filtre demi-bande de ses oscillateurs fins) ; sur la DS elle-même, et dans l'Atelier, aucun : contre la console réglée comme la DS, le son tient les visées",
         [](const patch_t&) { return true; }, [](patch_t&) {}, [](Options& o) { o.oscillateurs_fins = false; }},
        {"enveloppe rapide sur la coupure", "la console recalcule sa coupure un bloc à la fois (1 ms), d'après l'enveloppe à la fin du bloc : menée de plusieurs demi-tons par milliseconde, elle a jusqu'à une milliseconde d'avance",
         [](const patch_t& p) { return p.p[P_ENV_FILTRE] != 64 && p.p[P_FD] < 64; }, [](patch_t& p) { p.p[P_ENV_FILTRE] = 64; }},
        {"LFO rapide", "un LFO de plus de 12 Hz qui mène la hauteur, la coupure, la largeur ou le volume : sur la console il avance d'un bloc à la fois (1 ms), et une tranche de la mesure n'en couvre qu'un cycle ou moins ; un écart de phase d'une milliseconde s'y lit en décibels. Ralenti, le même son tient les visées",
         [](const patch_t& p) { return p.p[P_LFO_VITESSE] > 100 && (p.p[P_LFO_HAUTEUR] != 0 || p.p[P_LFO_FILTRE] != 0 || p.p[P_LFO_LARGEUR] != 0 || p.p[P_TREMOLO] != 0); },
         [](patch_t& p) { p.p[P_LFO_VITESSE] = 40; }},
        {"enveloppe sur la hauteur", "l'enveloppe mène la hauteur ou l'indice de FM, en quelques millisecondes : le moindre écart d'enveloppe déplace le spectre",
         [](const patch_t& p) { return p.p[P_ENV_MOD] != 64; }, [](patch_t& p) { p.p[P_ENV_MOD] = 64; }},
    };
    return r;
}

patch_t son_depouille(patch_t son) {
    // L'enveloppe sur la hauteur reste : elle se traduit, c'est sa mesure qui est fine. Le LFO rapide aussi
    // (S35) : les cent sons dépouillés restent ceux de S14.
    for (const Raison& r : raisons())
        if (r.autrement == nullptr && std::string(r.nom) != "enveloppe sur la hauteur" && std::string(r.nom) != "LFO rapide" && r.concerne(son)) r.oter(son);
    return son;
}

patch_t son_au_hasard(std::uint64_t graine) {
    Hasard h(graine);
    patch_t p;
    for (int i = 0; i < NB_PARAMS; i++) p.p[i] = static_cast<std::uint8_t>(h.suivant() % (PARAMS[i].max + 1u));
    p.p[P_VOLUME] = static_cast<std::uint8_t>(64 + p.p[P_VOLUME] / 2);
    return p;
}

}  // namespace atelier::tels_quels
