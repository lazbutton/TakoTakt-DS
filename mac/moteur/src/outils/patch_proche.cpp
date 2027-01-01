// TakoTakt Atelier : le patch de la DS qui s'approche le plus d'un son (voir patch_proche.h).
#include "outils/patch_proche.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <initializer_list>
#include <limits>
#include <utility>

#include "noyau/grille.h"
#include "outils/mesurer_son.h"
#include "registre_gen.h"
#include "voix/modulation/fil.h"

namespace atelier::outils {

namespace {

namespace id = reg::id;
namespace src = reg::source;

// ---- Un son, à plat : la valeur de chaque réglage à la place de celui-ci dans le registre, et ses fils.

int rang_de(std::uint16_t code) {
    static const std::vector<std::int16_t> RANGS = [] {
        std::vector<std::int16_t> r(65536, -1);
        for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) r[reg::REGLAGES[i].code] = static_cast<std::int16_t>(i);
        return r;
    }();
    return RANGS[code];
}

struct Vue {
    std::array<double, reg::NB_REGLAGES> v;
    std::vector<Fil> fils;

    Vue() : v(DEFAUTS) {}
    double operator[](std::uint16_t code) const { return v[static_cast<std::size_t>(rang_de(code))]; }
    int choix(std::uint16_t code) const { return static_cast<int>(std::lround((*this)[code])); }
    void poser(std::uint16_t code, double x) {
        const int r = rang_de(code);
        if (r >= 0) v[static_cast<std::size_t>(r)] = x;
    }

private:
    static const std::array<double, reg::NB_REGLAGES> DEFAUTS;
};
const std::array<double, reg::NB_REGLAGES> Vue::DEFAUTS = [] {
    std::array<double, reg::NB_REGLAGES> d{};
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) d[i] = reg::REGLAGES[i].defaut;
    return d;
}();

// Le même réglage d'un autre module de la même sorte : l'oscillateur 2, le filtre 2, le LFO 3.
constexpr std::uint16_t de(std::uint8_t module, std::uint16_t du_premier) { return static_cast<std::uint16_t>(module << 8 | (du_premier & 255)); }
constexpr std::uint8_t OSCS[3] = {reg::code_module::osc1, reg::code_module::osc2, reg::code_module::osc3};
constexpr std::uint8_t LFOS[4] = {reg::code_module::lfo1, reg::code_module::lfo2, reg::code_module::lfo3, reg::code_module::lfo4};
constexpr std::uint8_t SOURCES_LFO[4] = {src::lfo1, src::lfo2, src::lfo3, src::lfo4};
constexpr std::uint8_t ENVS[3] = {reg::code_module::env_ampli, reg::code_module::env_filtre, reg::code_module::env_mod};

enum : int { SCIE, CARRE, TRIANGLE, SINUS, BRUIT, TABLE };              // osc.onde
enum { LP_12, LP_24, HAUT, BANDE, CREUX, PEIGNE, FORMANT, DS_BAS, DS_BANDE, DS_HAUT, AOU };     // filtre.type
constexpr int TORSION_LARGEUR = 5;                                      // osc.torsion
constexpr double RIEN = 1e-9;                                           // une molette au repos, aux arrondis près
constexpr double FORCE_MOYENNE = 100.0 / 127;                           // la vélocité d'un pas neuf

// ---- Ce que la DS ne sait pas faire, ramené à ce qu'elle sait.

// Une source qui ne bouge pas, à ce qu'elle vaut ; faux : elle bouge, ou rien ne la tient (une molette au repos vaut 0).
bool arretee(const Son& s, std::uint8_t source, double& valeur) {
    if (source >= src::macro1 && source <= src::macro8) {
        const std::size_t k = source - src::macro1;
        valeur = k < s.macros.size() ? valeur_de(s.macros[k].reglages, id::macro_valeur) / 100 : 0;
        return true;
    }
    if (source == src::velocite) return valeur = FORCE_MOYENNE, true;
    if (source == src::molette || source == src::toucher) return valeur = 0, true;
    return false;
}

Vue a_plat(const Son& s) {
    Vue vue;
    for (const Valeur& x : s.reglages) vue.poser(x.id, x.valeur);
    for (const Valeur& x : s.tranche) vue.poser(x.id, x.valeur);

    // Les fils : ceux d'une source arrêtée s'ajoutent à leur réglage, les autres restent des fils, au dosage de leur « via ».
    std::vector<std::pair<std::uint16_t, double>> pousses;
    for (const FilSon& f : s.fils) {
        const reg::Reglage* cible = f.source == src::aucune ? nullptr : reg::trouver(f.cible);
        if (cible == nullptr || cible->portee == reg::Portee::effet) continue;
        ReglagesFil r;
        r.quantite = valeur_de(f.reglages, id::fil_quantite);
        r.courbe = static_cast<int>(valeur_de(f.reglages, id::fil_courbe));
        r.sens = static_cast<int>(valeur_de(f.reglages, id::fil_sens));
        r.via = static_cast<int>(valeur_de(f.reglages, id::fil_via));
        r.decalage = valeur_de(f.reglages, id::fil_decalage);
        double dose = 1, valeur = 0;
        if (const std::uint8_t via = modulation::source_via(r.via); via != src::aucune) arretee(s, via, dose);
        if (dose == 0 || r.quantite == 0) continue;
        if (!arretee(s, f.source, valeur)) {
            vue.fils.push_back({f.source, f.cible, r.quantite * dose, r.sens != 0, r.decalage, valeur_de(f.reglages, id::fil_lissage)});
            continue;
        }
        const double pousse = modulation::doser(r, f.source, valeur) * dose;
        const auto la = std::find_if(pousses.begin(), pousses.end(), [&](const auto& p) { return p.first == f.cible; });
        if (la == pousses.end()) pousses.emplace_back(f.cible, pousse);
        else la->second += pousse;
    }
    for (const auto& [code, pousse] : pousses) {
        if (std::fabs(pousse) < RIEN) continue;
        const reg::Reglage& r = *reg::trouver(code);
        if (r.etendue_mod > 0) vue.poser(code, vue[code] + pousse * r.etendue_mod);
        else vue.poser(code, reg::de_norme(r, std::clamp(reg::vers_norme(r, vue[code]) + pousse, 0.0, 1.0)));
    }
    // La longueur du son (Decay) étire ses déclins et ses relâches.
    if (const double longueur = vue[id::ampli_longueur]; longueur != 1)
        for (const std::uint8_t e : {ENVS[0], ENVS[1]})
            for (const std::uint16_t quoi : {id::env_ampli_declin, id::env_ampli_relache}) vue.poser(de(e, quoi), std::min(10000.0, vue[de(e, quoi)] * longueur));
    return vue;
}

Vue a_plat(const SonAtelier& s) {
    Vue vue;
    for (const Valeur& x : s.son) vue.poser(x.id, x.valeur);
    for (const Valeur& x : s.tranche) vue.poser(x.id, x.valeur);
    vue.fils = s.fils;
    return vue;
}

// ---- Les traits.

enum Trait : int {
    T_MODE, T_FM, T_ONDE1, T_LARGEUR1, T_ONDE2, T_LARGEUR2, T_HAUTEUR, T_ACCORD, T_BALANCE,
    T_SUB, T_SUB_ONDE, T_SUB_OCTAVE, T_BRUIT, T_JEU, T_GLISSE, T_VOIX, T_ECART, T_STEREO,
    T_FILTRE, T_COUPURE, T_RESO, T_ENV, T_SUIVI, T_VEL_FILTRE, T_SATURATION,
    T_AMPLI, T_ENV_FILTRE = T_AMPLI + 6, T_ENV_MOD = T_ENV_FILTRE + 6,          // attaque, palier, déclin, maintien, relâche, courbe
    T_MOD_1 = T_ENV_MOD + 6, T_MOD_2, T_MOD_FM,
    T_LFO1, T_LFO2 = T_LFO1 + 11,       // forme, vitesse, calé, départ, montée ; puis la hauteur, la coupure, le volume, la largeur, la FM, le pano
    T_VELOCITE = T_LFO2 + 11, T_ECHO,
    NB_TRAITS
};
constexpr int ENV_ATTAQUE = 0, ENV_PALIER = 1, ENV_DECLIN = 2, ENV_MAINTIEN = 3, ENV_RELACHE = 4, ENV_COURBE = 5;
constexpr int LFO_FORME = 0, LFO_VITESSE = 1, LFO_CALE = 2, LFO_DEPART = 3, LFO_MONTEE = 4, LFO_HAUTEUR = 5, LFO_COUPURE = 6, LFO_VOLUME = 7, LFO_LARGEUR = 8, LFO_FM = 9, LFO_PANO = 10;

constexpr bool est_un_choix(int t) {
    return t == T_MODE || t == T_ONDE1 || t == T_ONDE2 || t == T_SUB_ONDE || t == T_SUB_OCTAVE || t == T_JEU || t == T_FILTRE || t == T_LFO1 + LFO_FORME ||
           t == T_LFO1 + LFO_CALE || t == T_LFO1 + LFO_DEPART || t == T_LFO2 + LFO_FORME || t == T_LFO2 + LFO_CALE || t == T_LFO2 + LFO_DEPART;
}

// Une durée, sur une échelle où l'oreille compte pareil : 0 pour rien, 1 pour dix secondes.
double duree(double ms) { return std::log1p(std::max(0.0, ms)) / std::log1p(10000.0); }

// L'onde de la DS la plus proche de celle d'une table : Vowels, Glass, Shapes, Harmonics, Resonance, Organ, Pulse, Bell.
int onde_de(const Vue& v, std::uint8_t osc) {
    constexpr int TABLES[] = {SCIE, SINUS, TRIANGLE, SCIE, SCIE, SINUS, CARRE, SINUS};
    const int onde = v.choix(de(osc, id::osc1_onde));
    return onde == TABLE ? TABLES[std::clamp(v.choix(de(osc, id::osc1_table)), 0, 7)] : onde;
}
double niveau_de(const Vue& v, int osc) {
    constexpr std::uint16_t NIVEAUX[3] = {id::melange_osc1, id::melange_osc2, id::melange_osc3};
    return v[de(OSCS[osc], id::osc1_actif)] >= 0.5 ? v[NIVEAUX[osc]] / 100 : 0;
}
// Des demi-tons entiers, et ce qui reste, de −50 à 50 centièmes. Les deux bouts sont la même hauteur : l'import, qui s'écrit à sept
// chiffres, ne doit pas la faire passer d'un demi-ton à l'autre.
double demi_tons_de(double h) { return std::floor(h + 0.5 - 1e-3); }
double hauteur_de(const Vue& v, std::uint8_t osc) { return v[de(osc, id::osc1_demi_tons)] + v[de(osc, id::osc1_fin)] / 100; }

// Un filtre : sa sorte, parmi les cinq de la DS.
int sorte_du_filtre(int type) {
    switch (type) {
        case LP_24: return 3;
        case HAUT: case DS_HAUT: return 2;
        case BANDE: case FORMANT: case AOU: case DS_BANDE: return 1;
        case CREUX: return 4;
        default: return 0;
    }
}

// Ce qu'apportent les fils d'une source à un réglage, d'un bout à l'autre de sa course, en part de celle-ci.
double balance_de(const Vue& v, std::uint8_t source, std::initializer_list<std::uint16_t> cibles) {
    double plus = 0;
    for (const std::uint16_t cible : cibles) {
        double somme = 0;
        for (const Fil& f : v.fils)
            if (f.source == source && f.cible == cible) somme += f.quantite / 100 * (f.autour ? 1 : 0.5);
        plus = std::fabs(somme) > std::fabs(plus) ? somme : plus;
    }
    return plus;
}
double pousse_de(const Vue& v, std::uint8_t source, std::uint16_t cible) {
    double somme = 0;
    for (const Fil& f : v.fils)
        if (f.source == source && f.cible == cible) somme += f.quantite / 100;
    return somme;
}

}  // namespace

struct Traits {
    std::array<double, NB_TRAITS> v{};
    int demi_tons = 0;
};

namespace {

void d_une_enveloppe(const Vue& v, std::uint8_t module, double* t) {
    t[ENV_ATTAQUE] = duree(v[de(module, id::env_ampli_attaque)] + v[de(module, id::env_ampli_delai)]);
    t[ENV_PALIER] = duree(v[de(module, id::env_ampli_palier)]);
    t[ENV_DECLIN] = duree(v[de(module, id::env_ampli_declin)]);
    t[ENV_MAINTIEN] = v[de(module, id::env_ampli_maintien)] / 100;
    t[ENV_RELACHE] = duree(v[de(module, id::env_ampli_relache)]);
    t[ENV_COURBE] = v[de(module, id::env_ampli_courbe)] / 200;
}

// Ce qu'un LFO fait au son, et comment il tourne.
struct Lfo {
    double fait[6] = {};
    double force() const { return *std::max_element(fait, fait + 6); }
};
Lfo du_lfo(const Vue& v, int l) {
    const std::uint8_t s = SOURCES_LFO[l];
    Lfo f;
    // Le vibrato de la DS va au carré, jusqu'à un quart de la course ; sa coupure, jusqu'à 40 %.
    f.fait[0] = std::sqrt(std::min(4.0, std::fabs(balance_de(v, s, {id::osc1_fin, id::osc2_fin, id::osc3_fin})) / 0.25));
    f.fait[1] = std::fabs(balance_de(v, s, {id::filtre1_coupure, id::filtre2_coupure})) / 0.4;
    f.fait[2] = 2 * std::fabs(balance_de(v, s, {id::ampli_volume}));
    f.fait[3] = std::fabs(balance_de(v, s, {id::osc1_quantite, id::osc2_quantite}));
    f.fait[4] = std::fabs(balance_de(v, s, {id::melange_fm}));
    f.fait[5] = std::fabs(balance_de(v, s, {id::ampli_pano}));
    return f;
}
void du_mouvement(const Vue& v, int l, double* t) {
    enum { HASARD = 3, SINUS_LFO = 4, ESCALIER = 6, DESSINE = 7, DERIVE = 8 };
    // Les temps d'un tour, dans l'ordre de lfo.division.
    constexpr double TEMPS[] = {32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 4.0 / 3, 2.0 / 3, 1.0 / 3, 1.0 / 6, 1.5, 0.75, 0.375, 64, 1.25, 1.75};
    const std::uint8_t m = LFOS[l];
    const int forme = v.choix(de(m, id::lfo1_forme));
    t[LFO_FORME] = forme == HASARD && v[de(m, id::lfo1_lissage)] > 0 ? DERIVE : forme == ESCALIER ? HASARD : forme == DESSINE ? SINUS_LFO : forme;
    const bool cale = v[de(m, id::lfo1_synchro)] >= 0.5;
    // Un LFO rapide dépasse la console : elle tourne au plus vite, à 20 Hz.
    const double fois = v[de(m, id::lfo1_rapide)] >= 0.5 ? 16 : 1;
    const double hertz = cale ? 2 / TEMPS[std::clamp(v.choix(de(m, id::lfo1_division)), 0, static_cast<int>(std::size(TEMPS)) - 1)] : std::min(20.0, v[de(m, id::lfo1_vitesse)] * fois);      // à 120
    t[LFO_VITESSE] = std::log2(hertz / 0.05) / std::log2(400.0);
    t[LFO_CALE] = cale ? 1 : 0;
    t[LFO_DEPART] = v.choix(de(m, id::lfo1_depart)) != 0 ? 1 : 0;
    t[LFO_MONTEE] = duree(v[de(m, id::lfo1_montee)]);
}

Traits traits(const Vue& v, bool sample) {
    Traits r;
    double* t = r.v.data();

    // Deux oscillateurs : les plus forts, dans l'ordre. S'il n'y en a qu'un, il est le premier.
    int a = 0, b = 1;
    double na = niveau_de(v, 0), nb = niveau_de(v, 1);
    const int mode = v.choix(id::melange_mode);
    if (mode == MODE_MIX) {
        const double nc = niveau_de(v, 2);
        if (nc > std::min(na, nb)) (na < nb ? (a = 1, b = 2, na = nb, nb = nc) : (b = 2, nb = nc));
        if (na == 0 && nb > 0) std::swap(a, b), std::swap(na, nb);
    }
    const std::uint8_t o1 = OSCS[a], o2 = OSCS[b];
    if (sample) {
        // Un sample se transpose en entier.
        const double h = hauteur_de(v, OSCS[0]), demi = demi_tons_de(h);
        t[T_HAUTEUR] = demi / 12;
        t[T_ACCORD] = 2 * (h - demi);
    } else {
        t[T_MODE] = mode;
        t[T_FM] = mode == MODE_FM ? v[id::melange_fm] / 100 : 0;
        const auto largeur = [&](std::uint8_t o) { return v.choix(de(o, id::osc1_torsion)) == TORSION_LARGEUR ? v[de(o, id::osc1_quantite)] / 100 : 0; };
        t[T_ONDE1] = onde_de(v, o1);
        t[T_LARGEUR1] = largeur(o1);
        t[T_ONDE2] = onde_de(v, o2);
        t[T_LARGEUR2] = largeur(o2);
        const double h1 = hauteur_de(v, o1), ecart = hauteur_de(v, o2) - h1, demi = demi_tons_de(ecart);
        r.demi_tons = static_cast<int>(std::lround(h1));
        t[T_HAUTEUR] = demi / 12;
        t[T_ACCORD] = 2 * (ecart - demi);
        t[T_BALANCE] = na + nb > 0 ? nb / (na + nb) : 0;
    }

    // Ce qui s'ajoute à eux, à leur mesure : sur la DS, leur somme fait toujours 100 %.
    const double somme = sample ? std::max(na, 0.01) : na + nb > 0 ? na + nb : 1;
    t[T_SUB] = std::min(1.0, v[id::melange_sub] / 100 / somme);
    t[T_SUB_ONDE] = v.choix(id::melange_sub_onde) == 1 ? 1 : 0;
    t[T_SUB_OCTAVE] = v.choix(id::melange_sub_octave);
    // La course du bruit monte à la puissance 2,5.
    t[T_BRUIT] = std::pow(std::min(1.0, v[id::melange_bruit] / 100 / somme), 0.4);
    t[T_JEU] = v.choix(id::melange_jeu);
    t[T_GLISSE] = duree(v[id::melange_glisse]);
    const std::uint8_t large = nb > na && v[de(o2, id::osc1_unisson)] > v[de(o1, id::osc1_unisson)] ? o2 : o1;
    t[T_VOIX] = std::min(1.0, (v[de(large, id::osc1_unisson)] - 1) / 3);
    t[T_ECART] = v[de(large, id::osc1_ecart)] / 50;
    t[T_STEREO] = v[de(large, id::osc1_stereo)] / 100;

    // Un filtre : le premier, sauf s'il n'en fait pas partie et que le second est ordinaire.
    const auto actif = [&](std::uint8_t f) { return v[de(f, id::filtre1_actif)] >= 0.5; };
    const auto ordinaire = [&](std::uint8_t f) {
        const int type = v.choix(de(f, id::filtre1_type));
        return actif(f) && type != PEIGNE && type != FORMANT && type != AOU;
    };
    constexpr std::uint8_t F1 = reg::code_module::filtre1, F2 = reg::code_module::filtre2;
    const std::uint8_t f = !ordinaire(F1) && ordinaire(F2) ? F2 : F1;
    const bool filtre = actif(f) && v.choix(de(f, id::filtre1_type)) != PEIGNE;
    t[T_FILTRE] = filtre ? sorte_du_filtre(v.choix(de(f, id::filtre1_type))) : 0;
    t[T_COUPURE] = filtre ? std::log2(v[de(f, id::filtre1_coupure)] / 20) / std::log2(1000.0) : 1;
    t[T_RESO] = filtre ? v[de(f, id::filtre1_reso)] / 100 : 0;
    t[T_ENV] = filtre ? v[de(f, id::filtre1_env)] / 72 : 0;
    t[T_SUIVI] = filtre ? v[de(f, id::filtre1_suivi)] / 100 : 0;
    t[T_VEL_FILTRE] = filtre ? v[de(f, id::filtre1_velocite)] / 100 : 0;
    t[T_SATURATION] = std::sqrt((filtre ? v[de(f, id::filtre1_saturation)] : 0) / 100);

    // Les enveloppes. Celle qui mène la hauteur est la troisième ; à défaut, celle qui le fait.
    std::uint8_t mene = ENVS[2], source = src::env_mod;
    const auto monte = [&](std::uint8_t s) { return std::max({std::fabs(pousse_de(v, s, de(o1, id::osc1_fin))), std::fabs(pousse_de(v, s, de(o2, id::osc1_fin))), std::fabs(pousse_de(v, s, id::melange_fm))}); };
    if (monte(source) == 0) {
        if (monte(src::env_filtre) > 0) mene = ENVS[1], source = src::env_filtre;
        else if (monte(src::env_ampli) > 0) mene = ENVS[0], source = src::env_ampli;
    }
    d_une_enveloppe(v, ENVS[0], t + T_AMPLI);
    d_une_enveloppe(v, ENVS[1], t + T_ENV_FILTRE);
    d_une_enveloppe(v, mene, t + T_ENV_MOD);
    t[T_MOD_1] = pousse_de(v, source, de(o1, id::osc1_fin));
    t[T_MOD_2] = pousse_de(v, source, de(o2, id::osc1_fin));
    t[T_MOD_FM] = pousse_de(v, source, id::melange_fm) / 2;

    // Deux LFO : les deux premiers à leur place, un autre à celle d'un des deux qui ne fait rien.
    std::array<Lfo, 4> lfos;
    for (int l = 0; l < 4; l++) lfos[static_cast<std::size_t>(l)] = du_lfo(v, l);
    std::array<int, 2> pris = {0, 1};
    for (int l = 2; l < 4; l++)
        for (int& p : pris)
            if (lfos[static_cast<std::size_t>(p)].force() == 0 && lfos[static_cast<std::size_t>(l)].force() > 0) {
                p = l;
                break;
            }
    for (std::size_t k = 0; k < 2; k++) {
        double* m = t + (k == 0 ? T_LFO1 : T_LFO2);
        du_mouvement(v, pris[k], m);
        std::copy_n(lfos[static_cast<std::size_t>(pris[k])].fait, 6, m + LFO_HAUTEUR);
    }
    t[T_VELOCITE] = v[id::ampli_velocite] / 100;
    t[T_ECHO] = v[id::tranche_envoi_echo] / 100;
    return r;
}

// Ce que pèse chaque trait, d'après le son voulu : ce qu'il ne joue pas ne compte pas.
std::array<double, NB_TRAITS> poids(const Traits& voulu, bool sample) {
    const auto& t = voulu.v;
    std::array<double, NB_TRAITS> p{};
    const auto est = [&](Trait quoi, int choix) { return static_cast<int>(t[quoi]) == choix; };
    const auto si = [](double x, double plein) { return std::min(1.0, std::fabs(x) / plein); };
    const bool mix = est(T_MODE, MODE_MIX);
    const double second = sample ? 1 : !mix ? 1 : t[T_BALANCE] > 0 ? 0.2 + 0.8 * si(t[T_BALANCE], 0.4) : 0, premier = mix ? 1 - 0.8 * si(std::max(0.0, t[T_BALANCE] - 0.5), 0.5) : 1;
    if (!sample) {
        p[T_MODE] = 4;
        p[T_FM] = est(T_MODE, MODE_FM) ? 3 : 0;
        p[T_ONDE1] = 2 * premier;
        p[T_LARGEUR1] = est(T_ONDE1, CARRE) ? premier : 0;
        p[T_ONDE2] = 2 * second;
        p[T_LARGEUR2] = est(T_ONDE2, CARRE) ? second : 0;
        p[T_BALANCE] = 2;
    }
    p[T_HAUTEUR] = 4 * second;
    p[T_ACCORD] = second;
    p[T_SUB] = 1.5;
    p[T_SUB_ONDE] = 0.4 * si(t[T_SUB], 0.3);
    p[T_SUB_OCTAVE] = 1.5 * si(t[T_SUB], 0.3);
    p[T_BRUIT] = 1.5;
    p[T_JEU] = 1;
    p[T_GLISSE] = 1;
    p[T_VOIX] = 1;
    p[T_ECART] = p[T_STEREO] = t[T_VOIX] > 0 ? 1 : 0;
    p[T_FILTRE] = 2 * si(est(T_FILTRE, 0) || est(T_FILTRE, 3) ? 1.2 - t[T_COUPURE] : 1, 0.6);
    p[T_COUPURE] = 5;
    p[T_RESO] = 1.5;
    p[T_ENV] = 3;
    p[T_SUIVI] = 0.7;
    p[T_VEL_FILTRE] = 0.5;
    p[T_SATURATION] = 1.5;
    const auto enveloppe = [&](int la, double combien) {
        p[static_cast<std::size_t>(la + ENV_ATTAQUE)] = 2.5 * combien;
        p[static_cast<std::size_t>(la + ENV_PALIER)] = 0.7 * combien;
        p[static_cast<std::size_t>(la + ENV_DECLIN)] = 2.5 * combien * (0.05 + 0.95 * si(1 - t[static_cast<std::size_t>(la + ENV_MAINTIEN)], 0.3));
        p[static_cast<std::size_t>(la + ENV_MAINTIEN)] = 2 * combien;
        p[static_cast<std::size_t>(la + ENV_RELACHE)] = 1.5 * combien;
        p[static_cast<std::size_t>(la + ENV_COURBE)] = 0.5 * combien;
    };
    enveloppe(T_AMPLI, 1);
    enveloppe(T_ENV_FILTRE, si(t[T_ENV], 0.25));
    enveloppe(T_ENV_MOD, si(std::max({std::fabs(t[T_MOD_1]), std::fabs(t[T_MOD_2]), std::fabs(t[T_MOD_FM])}), 0.15));
    p[T_MOD_1] = 3 * premier;
    p[T_MOD_2] = 3 * second;
    p[T_MOD_FM] = est(T_MODE, MODE_FM) ? 3 : 0;
    for (const int la : {static_cast<int>(T_LFO1), static_cast<int>(T_LFO2)}) {
        const double* m = &t[static_cast<std::size_t>(la)];
        const double fait = si(*std::max_element(m + LFO_HAUTEUR, m + LFO_PANO + 1), 0.25);
        const auto donner = [&](int quoi, double combien) { p[static_cast<std::size_t>(la + quoi)] = combien; };
        donner(LFO_FORME, 0.7 * fait);
        donner(LFO_VITESSE, 2 * fait);
        donner(LFO_CALE, 0.4 * fait);
        donner(LFO_DEPART, 0.2 * fait);
        donner(LFO_MONTEE, 0.5 * fait);
        donner(LFO_HAUTEUR, 1.5);
        donner(LFO_COUPURE, 1.5);
        donner(LFO_VOLUME, 1);
        for (const int q : {LFO_LARGEUR, LFO_FM, LFO_PANO}) donner(q, 0.7);
    }
    p[T_VELOCITE] = 0.7;
    p[T_ECHO] = 1;
    return p;
}

double cout(const Traits& a, const Traits& b, const std::array<double, NB_TRAITS>& p) {
    double c = 0;
    for (std::size_t i = 0; i < NB_TRAITS; i++) {
        if (p[i] == 0) continue;
        c += p[i] * (est_un_choix(static_cast<int>(i)) ? (a.v[i] != b.v[i] ? 1.0 : 0.0) : std::fabs(a.v[i] - b.v[i]));
    }
    return c;
}

Traits du_patch(const patch_t& p, Source source) {
    SonAtelier s = importer_son(p.p, 100, source);
    envoyer_les_voix_entieres(s, p.p);
    return traits(a_plat(s), source == Source::sample);
}

// Un gain plus petit ne vaut pas de quitter ce qu'on a : l'import s'écrit à sept chiffres.
constexpr double PAREIL = 2e-6;
constexpr double LE_MEME = 5e-5;
constexpr int PASSES = 6;

// Avance le patch vers la couleur du son, réglage par réglage.
void affiner(const Son& son, patch_t& patch) {
    // Deux notes à une octave, l'une forte : assez pour la couleur, assez court pour les refaire cinquante fois.
    const Partition note = {{{0, son.note, 110}, {0.35, son.note, 0}, {0.4, std::min(son.note + 12, 127), 80}, {0.7, std::min(son.note + 12, 127), 0}}, 0.85};
    const Jouer sec{.sans_espace = true};
    const Stereo voulu = jouer(son, note, sec);
    const auto mesurer = [&](const patch_t& p) { return ecart_de_timbre(voulu, jouer(son_du_patch(p), note, sec)); };
    double la = mesurer(patch);
    if (!std::isfinite(la)) return;
    constexpr double VAUT_LE_COUP = 0.15;       // dB
    const auto essayer = [&](int param, int x) {
        x = std::clamp(x, 0, static_cast<int>(PARAMS[param].max));
        if (x == patch.p[param]) return false;
        patch_t q = patch;
        q.p[param] = static_cast<std::uint8_t>(x);
        const double e = mesurer(q);
        if (!(e < la - VAUT_LE_COUP)) return false;
        la = e;
        patch = q;
        return true;
    };
    // De proche en proche dans un sens, puis dans l'autre, à pas de plus en plus courts.
    const auto glisser = [&](int param, std::initializer_list<int> pas) {
        for (const int d : pas)
            for (const int sens : {-1, 1})
                while (essayer(param, patch.p[param] + sens * d)) {}
    };
    const auto choisir = [&](int param) {
        for (int x = 0; x <= PARAMS[param].max; x++) essayer(param, x);
    };
    for (int passe = 0; passe < 2; passe++) {
        const double debut = la;
        if (patch.p[P_MODE] != MODE_FM) choisir(P_FORME1);
        glisser(P_COUPURE, {24, 8, 3});
        if (patch.p[P_MIX] != 0) {
            choisir(P_FORME2);
            glisser(P_MIX, {32, 12});
        }
        glisser(P_SATURATION, {30, 10});
        glisser(P_RESO, {24});
        glisser(P_SUB, {24});
        glisser(P_BRUIT, {24});
        if (la > debut - 2 * VAUT_LE_COUP) break;
    }
}


}  // namespace

PatchProche patch_proche(const Son& son, const patch_t* depart, Source source) {
    const bool sample = source == Source::sample;
    const Traits voulu = traits(a_plat(son), sample);
    const auto p = poids(voulu, sample);
    PatchProche r;
    double la = std::numeric_limits<double>::infinity();
    if (depart != nullptr) {
        r.patch = *depart;
        la = cout(voulu, du_patch(r.patch, source), p);
    } else {
        for (int i = 0; i < NB_PREREGLAGES; i++)
            if (const double c = cout(voulu, du_patch(PREREGLAGES[i].patch, source), p); c < la) {
                la = c;
                r.patch = PREREGLAGES[i].patch;
            }
        // Ce que l'import ne dit pas ne se cherche pas : au neutre.
        for (const int i : {P_BRUIT_ENV, P_LOFI, P_DERIVE, P_VEL_HAUTEUR, P_SATUR_SORTE, P_PHASE}) r.patch.p[i] = 0;
        r.patch.p[P_VOLUME] = 100;
        r.patch.p[P_PAN] = 64;
    }
    for (int passe = 0; passe < PASSES && la > LE_MEME; passe++) {
        const double avant = la;
        for (int i = 0; i < NB_PARAMS; i++) {
            if (i == P_VOLUME || i == P_PAN) continue;
            std::uint8_t mieux = r.patch.p[i];
            for (int x = 0; x <= PARAMS[i].max; x++) {
                patch_t q = r.patch;
                q.p[i] = static_cast<std::uint8_t>(x);
                if (const double c = cout(voulu, du_patch(q, source), p); c < la - PAREIL) {
                    la = c;
                    mieux = q.p[i];
                }
            }
            r.patch.p[i] = mieux;
        }
        if (la >= avant - PAREIL) break;
    }
    // Ce que le patch trouvé ne dit pas de la hauteur du premier oscillateur entendu.
    r.demi_tons = voulu.demi_tons - du_patch(r.patch, source).demi_tons;
    double tout = 0;
    for (const double x : p) tout += x;
    r.le_meme = la <= LE_MEME && r.demi_tons == 0;
    r.ecart = r.le_meme ? 0 : 100 * la / tout;
    return r;
}

Approche approcher(const Son& son, PatchProche& trouve) {
    Approche a;
    a.niveau = 20 * std::log10(std::max(1e-4, valeur_de(son.reglages, id::ampli_volume) / 100));
    const bool effets = std::any_of(son.effets.begin(), son.effets.end(), [](const EffetSon& e) { return e.sorte != 0 && valeur_de(e.reglages, id::emplacement_actif) != 0; });
    if (trouve.le_meme && !effets) return a;

    const Partition ph = phrase(son);
    const Jouer sec{.sans_espace = true};
    const Stereo voulu = jouer(son, ph, sec);
    const auto rendre = [&](const patch_t& p) {
        Son s = son_du_patch(p);
        s.note = son.note;
        return jouer(s, ph, sec);
    };
    Stereo rendu = rendre(trouve.patch);
    a.timbre = ecart_de_timbre(voulu, rendu);
    constexpr double S_ENTEND = 2;              // dB
    if (!trouve.le_meme && a.timbre > S_ENTEND) {
        patch_t mieux = trouve.patch;
        affiner(son, mieux);
        // Ce qui va à deux notes ne va pas toujours à la phrase : elle a le dernier mot.
        if (Stereo autre = rendre(mieux); ecart_de_timbre(voulu, autre) < a.timbre) {
            a.timbre = ecart_de_timbre(voulu, autre);
            trouve.patch = mieux;
            rendu = std::move(autre);
        }
    }
    constexpr double MUET = -70;                // LUFS : là-dessous, rien à comparer
    const double ici = intensite_de(voulu), la = intensite_de(rendu);
    if (std::isfinite(ici) && std::isfinite(la) && ici > MUET && la > MUET) a.niveau = std::clamp(ici - la, -40.0, 40.0);
    return a;
}

double poser_au_mixage(patch_t& patch, int volume_general, double volume_db, double pano) {
    const auto lire = [&](const patch_t& p, std::uint16_t quoi) {
        for (const Valeur& v : importer_son(p.p, volume_general).tranche)
            if (v.id == quoi) return v.valeur;
        return 0.0;
    };
    const auto chercher = [&](int param, std::uint16_t quoi, double voulu) {
        double moindre = std::fabs(lire(patch, quoi) - voulu);
        std::uint8_t mieux = patch.p[param];
        for (int x = 0; x <= PARAMS[param].max; x++) {
            patch_t q = patch;
            q.p[param] = static_cast<std::uint8_t>(x);
            if (const double e = std::fabs(lire(q, quoi) - voulu); e < moindre - 1e-4) {
                moindre = e;
                mieux = q.p[param];
            }
        }
        patch.p[param] = mieux;
    };
    chercher(P_VOLUME, id::tranche_volume, volume_db);
    chercher(P_PAN, id::tranche_pano, pano);
    patch_t fort = patch;
    fort.p[P_VOLUME] = PARAMS[P_VOLUME].max;
    return std::max(0.0, volume_db - lire(fort, id::tranche_volume));
}

Son son_du_patch(const patch_t& patch, Source source) {
    const SonAtelier a = importer_son(patch.p, 100, source);
    Son s;
    s.nom = "DS";
    s.famille = FAMILLES[0];
    s.reglages = a.son;
    for (const Fil& f : a.fils)
        s.fils.push_back({f.source, f.cible, 0, {{id::fil_quantite, f.quantite}, {id::fil_sens, f.autour ? 1.0 : 0.0}, {id::fil_decalage, f.decalage}, {id::fil_lissage, f.lissage}}});
    return s;
}

}  // namespace atelier::outils
