// TakoTakt Atelier : d'un son de la DS à ses réglages de l'Atelier (voir importer_son.h).
//
// Les nombres de la console sont ceux de « cuire » (source/coeur/synthe.c) et de « rendre_voix »
// (rendu.itcm.arm.c) : une division entière y reste entière ici, pour retomber sur ce qu'elle joue.
#include "outils/importer_son.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <numbers>
#include <string>
#include <tuple>
#include <utility>
#include <vector>

#include "batterie/modeles.h"
#include "registre_gen.h"
#include "voix/filtres/depuis_ds.h"
#include "voix/modulation/ds.h"

extern "C" {
#include "grain.h"
}

namespace atelier::outils {

namespace {

namespace id = reg::id;

// Les rangs du registre que l'import pose.
enum { LIBRE = 0, RECALEE = 1 };                    // osc.phase
enum { TORSION_NON = 0, TORSION_LARGEUR = 5 };      // osc.torsion
enum { ONDE_SINUS = 0, ONDE_CARRE = 1 };            // melange.sub_onde
enum { BRUIT_DS = 3 };                              // melange.bruit_sorte
enum { UNISSON_VOIX = 1 };                          // melange.unisson
enum { GLISSE_EXPO = 1 };                           // melange.glisse_loi
enum { LFO_DERIVE_DS = 6 };                         // P_LFO_FORME : la dérive (synthe_interne.h)

// La fréquence où la console calcule, et celle où elle joue.
constexpr double FREQ_CALCUL = FREQ_ECH;
constexpr double FREQ_JOUEE = static_cast<double>(HORLOGE_BUS) / TOPS_PAR_TRAME;

// La moitié de la course de la largeur d'un carré, en part du cycle : de 50 % à 5 %, sur 65 536.
constexpr double COURSE_LARGEUR = 0.45 * 65536;

struct Liste {
    std::vector<Valeur> v;
    void poser(std::uint16_t i, double valeur) {
        const reg::Reglage* r = reg::trouver(i);
        v.push_back({i, r != nullptr ? reg::borner(*r, valeur) : valeur});
    }
};

// En décibels, comme le volume d'une tranche : tout en bas, il est fermé.
double en_db(double gain) { return gain > 0 ? std::max(-90.0, 20 * std::log10(gain)) : -90.0; }

// Les réglages d'un patch, bornés comme synthe_patch les borne.
struct Patch {
    int p[NB_PARAMS];
    explicit Patch(const std::uint8_t* brut) {
        for (int i = 0; i < NB_PARAMS; i++) p[i] = borner(brut[i], 0, PARAMS[i].max);
    }
    int operator[](int i) const { return p[i]; }
};

// ---- Un déclin ou une relâche de quelques blocs. La console n'en connaît que la valeur à la fin de chaque
// bloc (c, c², c³…) ; entre deux, son volume et son indice de FM vont en ligne droite, sa coupure et sa
// hauteur tiennent la valeur d'un bloc (une marche, vue ici depuis un demi-bloc avant la première). Tant
// qu'il dure plus d'une vingtaine de blocs, c'est l'exponentielle de voix/modulation/ds.h ; plus court, on
// cherche la durée et la courbe de l'Atelier qui passent au plus près de ce qu'elle joue.
enum class Entre { droite, marche };

double suit_la_console(double blocs, double c, Entre entre) {
    if (entre == Entre::marche) return std::pow(c, std::floor(blocs + 0.5));
    const double j = std::floor(blocs), f = blocs - j;
    return std::pow(c, j) * (1 - f) + std::pow(c, j + 1) * f;
}

// Le déclin de l'Atelier (voix/enveloppes) : de 1 à 0 en « u » de 0 à 1, k = ln 1000 × (1 − courbe / 100).
double suit_l_atelier(double u, double k) {
    if (u >= 1) return 0;
    return k < 1e-9 ? 1 - u : 1 - (1 - std::exp(-k * u)) / (1 - std::exp(-k));
}

constexpr double K_MILLE = 6.907755278982137;       // ln 1000
constexpr double BLOCS_COURTS = 24;                 // en deçà, on ajuste

struct Ajuste {
    double blocs = 0;       // la durée, en blocs
    double k = 1.2 * K_MILLE;
};
// « k_impose » < 0 : la courbe se cherche aussi (de droite à l'exponentielle de ds.h).
Ajuste ajuster_vraiment(double blocs_ds, Entre entre, double k_impose) {
    const double c = std::pow(0.001, 1 / blocs_ds), horizon = blocs_ds * 1.3 + 2;
    Ajuste mieux;
    double moindre = 1e300;
    for (int ik = 0; ik <= 12; ik++) {
        const double k = k_impose >= 0 ? k_impose : 0.1 * ik * K_MILLE;
        for (double duree = 0.4; duree < 3 * blocs_ds + 3; duree *= 1.02) {
            double erreur = 0;
            for (double t = 0.01; t < horizon; t += 0.02) {
                const double e = suit_l_atelier(t / duree, k) - suit_la_console(t, c, entre);
                erreur += e * e;
            }
            if (erreur < moindre) moindre = erreur, mieux = {duree, k};
        }
        if (k_impose >= 0) break;
    }
    return mieux;
}
// Chaque réponse se garde : chercher le patch le plus proche d'un son (patch_proche.cpp) redemande les mêmes des milliers de fois.
Ajuste ajuster(double blocs_ds, Entre entre, double k_impose = -1) {
    thread_local std::map<std::tuple<double, Entre, double>, Ajuste> gardes;
    const auto cle = std::make_tuple(blocs_ds, entre, k_impose);
    const auto la = gardes.find(cle);
    return la != gardes.end() ? la->second : gardes.emplace(cle, ajuster_vraiment(blocs_ds, entre, k_impose)).first->second;
}

}  // namespace

double accord_de_la_console() { return 1200 * std::log2(FREQ_JOUEE / FREQ_CALCUL); }

namespace {

// Comment se lit un sample : les octets de son bloc (source/coeur/grain.h) dans l'unité des réglages « nuage. ».
void importer_nuage(const std::uint8_t* brut, SonAtelier& s, Liste& son) {
    std::uint8_t b[GRAIN_OCTETS];
    std::memcpy(b, brut, sizeof b);
    grain_borner(b);
    if (b[G_LECTURE] == LECTURE_TRAIT) return;
    const bool grains = b[G_LECTURE] == LECTURE_GRAINS;
    auto part = [&](int octet) { return 100.0 * b[octet] / 127; };
    auto fil = [&](std::uint8_t source, std::uint16_t cible, int octet, double plein, bool autour, double decalage = 0) {
        if (b[octet] != 64) s.fils.push_back({source, cible, std::clamp(plein * (b[octet] - 64) / 63, -100.0, 100.0), autour, decalage, 0});
    };
    son.poser(id::nuage_lecture, b[G_LECTURE]);
    son.poser(id::nuage_place, part(G_PLACE));
    son.poser(id::nuage_gel, b[G_GEL]);
    // Gelée, la place ne suit plus que la vélocité, qui ne change pas d'un bout à l'autre d'une note.
    if (b[G_GEL] == 0) {
        fil(reg::source::lfo1, id::nuage_place, G_LFO_PLACE, 50, true);
        fil(reg::source::env_filtre, id::nuage_place, G_ENV_PLACE, 100, false);
    }
    // De la moitié en moins à la moitié en plus, rien à 64 sur 127.
    fil(reg::source::velocite, id::nuage_place, G_VEL_PLACE, 100.0 * 127 / 126, false, -100.0 * 64 / 127);
    if (!grains) return;
    son.poser(id::nuage_taille, 5 * std::pow(100.0, b[G_TAILLE] / 127.0));
    son.poser(id::nuage_densite, std::pow(100.0, b[G_DENSITE] / 127.0));
    son.poser(id::nuage_vitesse, 2.0 * (b[G_VITESSE] - 100));
    son.poser(id::nuage_ecart_place, part(G_D_PLACE));
    son.poser(id::nuage_ecart_hauteur, part(G_D_HAUTEUR));
    son.poser(id::nuage_ecart_pan, part(G_D_PAN));
    son.poser(id::nuage_ecart_niveau, part(G_D_NIVEAU));
    son.poser(id::nuage_forme, b[G_FORME]);
    son.poser(id::nuage_intervalle, b[G_INTERVALLE]);
    son.poser(id::nuage_part, b[G_INT_PART]);
    son.poser(id::nuage_envers, b[G_ENVERS]);
    son.poser(id::nuage_tempo, b[G_TEMPO]);
    son.poser(id::nuage_couches, b[G_EPAIS]);
    son.poser(id::nuage_suivi_tempo, b[G_SUIVRE]);
    son.poser(id::sample_debut, part(std::min(b[G_FENETRE_DE], b[G_FENETRE_A]) == b[G_FENETRE_DE] ? G_FENETRE_DE : G_FENETRE_A));
    son.poser(id::sample_fin, part(std::max(b[G_FENETRE_DE], b[G_FENETRE_A]) == b[G_FENETRE_A] ? G_FENETRE_A : G_FENETRE_DE));
    // ± deux octaves, sur les 6,6 de la course.
    fil(reg::source::lfo1, id::nuage_taille, G_LFO_TAILLE, 100 * 2 / std::log2(100.0), true);
}

}  // namespace

SonAtelier importer_son(const std::uint8_t* brut, int volume_general, Source source, const std::uint8_t* nuage) {
    const Patch p(brut);
    SonAtelier s;
    Liste son, tranche;
    const bool sample = source == Source::sample;
    // Un sample n'a ni mode, ni largeur, ni indice : il joue seul, comme l'oscillateur 1 d'un Mix.
    const int mode = sample ? static_cast<int>(MODE_MIX) : p[P_MODE];
    const int voix = p[P_UNISSON] + 1;
    const double accord = accord_de_la_console();
    auto fil = [&](std::uint8_t source, std::uint16_t cible, double quantite, bool autour, double decalage = 0, double lissage = 0) {
        if (quantite != 0) s.fils.push_back({source, cible, quantite, autour, decalage, lissage});
    };

    // ---- Les oscillateurs. Mêmes rangs d'onde et de mode que la DS, mêmes phases de départ.
    // Deux ondes que la DS ne joue pas comme elles se nomment : en FM la porteuse est un sinus quelle que
    // soit son onde (un bruit, ici, n'aurait pas d'unisson) ; en Sync un esclave de bruit est une scie.
    enum { SCIE = 0, CARRE = 1, SINUS = 3, BRUIT = 4 };
    // (Sous un sample, la première n'est rien : une scie, riche comme lui, pour qui lit les réglages sans le son.)
    const int forme[2] = {sample ? SCIE : (mode == MODE_FM && p[P_FORME1] == BRUIT ? SINUS : p[P_FORME1]), mode == MODE_SYNC && p[P_FORME2] == BRUIT ? SCIE : p[P_FORME2]};
    const std::uint16_t osc[2] = {reg::code_module::osc1 << 8, reg::code_module::osc2 << 8};
    auto de = [&](int o, std::uint16_t du_premier) { return static_cast<std::uint16_t>(osc[o] | (du_premier & 255)); };
    // L'écart de l'oscillateur 2 : des demi-tons, et des centièmes comptés au 256e de demi-ton.
    const int fin2 = (p[P_DESACCORD] - 50) * 256 / 100;
    // La largeur des carrés : la torsion Largeur, pour les carrés seulement (elle tordrait aussi les autres
    // ondes). En FM la porteuse est un sinus quelle que soit son onde : rien à tordre.
    const int moins_large = p[P_LARGEUR] * 29491 / 127;
    for (int o = 0; o < 2; o++) {
        son.poser(de(o, id::osc1_actif), 1);
        son.poser(de(o, id::osc1_onde), forme[o]);
        // (Un sample est transposé en entier, et relu à sa racine exactement comme il est.)
        const bool transpose = sample ? o == 0 : o == 1;
        son.poser(de(o, id::osc1_demi_tons), transpose ? p[P_DEMITONS] - 24 : 0);
        son.poser(de(o, id::osc1_fin), (transpose ? fin2 * 100 / 256.0 : 0) + (sample && o == 0 ? 0 : accord));
        // Le modulant d'une FM part avec sa porteuse, comme sur la DS ; ailleurs l'oscillateur 2 part d'où il veut.
        son.poser(de(o, id::osc1_phase), o == 0 || mode == MODE_FM ? RECALEE : LIBRE);
        const bool carre = !sample && forme[o] == CARRE && !(o == 0 && mode == MODE_FM) && (p[P_LARGEUR] != 0 || p[P_LFO_LARGEUR] != 0 || p[P_LFO2_TIMBRE] != 0);
        son.poser(de(o, id::osc1_torsion), carre ? TORSION_LARGEUR : TORSION_NON);
        son.poser(de(o, id::osc1_quantite), carre ? 100 * moins_large / COURSE_LARGEUR : 0);
        // L'unisson : les deux oscillateurs à la fois, mêmes écarts, mêmes côtés, mêmes gains.
        son.poser(de(o, id::osc1_unisson), voix);
        son.poser(de(o, id::osc1_ecart), (p[P_ECART] * 128 / 127) * 100 / 256.0);
        son.poser(de(o, id::osc1_stereo), (p[P_STEREO] * 128 / 127) * 100 / 128.0);
        // Le LFO sur la largeur : il s'ajoute à la quantité, dans son unité, et la mène au-delà de la moitié
        // du cycle comme sur la DS. Plus de largeur, moins de quantité.
        if (carre) {
            fil(reg::source::lfo1, de(o, id::osc1_quantite), -100 * (p[P_LFO_LARGEUR] * 232) / COURSE_LARGEUR, true);
            fil(reg::source::lfo2, de(o, id::osc1_quantite), -100 * (p[P_LFO2_TIMBRE] * 232) / COURSE_LARGEUR, true);
        }
    }

    // ---- Le mélange.
    const int m2 = sample ? 0 : p[P_MIX] * 128 / 127;
    son.poser(id::melange_osc1, (128 - m2) * 100 / 128.0);
    son.poser(id::melange_osc2, m2 * 100 / 128.0);
    son.poser(id::melange_mode, mode);
    // Un unisson de la DS : des voix entières. Chacune a son sous-oscillateur et son bruit, à leur niveau ;
    // sa saturation et son filtre ; le gain de l'unisson et son côté viennent après.
    son.poser(id::melange_unisson, UNISSON_VOIX);
    son.poser(id::melange_sub, (p[P_SUB] * 128 / 127) * 100 / 128.0);
    son.poser(id::melange_sub_onde, p[P_SUB_SORTE] == SUB_SINUS || p[P_SUB_SORTE] == SUB_SINUS_2 ? ONDE_SINUS : ONDE_CARRE);
    son.poser(id::melange_sub_octave, p[P_SUB_SORTE] >= SUB_CARRE_2 ? 1 : 0);
    son.poser(id::melange_bruit, voix::filtres::ds_vers_bruit(p[P_BRUIT]));
    // Le bruit de la console s'arrête à la moitié de sa fréquence : c'est lui que sa saturation reçoit.
    son.poser(id::melange_bruit_sorte, BRUIT_DS);
    son.poser(id::melange_jeu, p[P_JEU]);
    // La glisse de la DS approche sa note en exponentielle, à un millième de l'écart au bout de sa durée :
    // melange.glisse_loi « Expo », où melange.glisse vaut deux constantes de temps (le même retard moyen
    // sur la note que la droite).
    const double glisse_ms = 5 * std::pow(400.0, p[P_GLISSE] / 127.0) * FREQ_CALCUL / FREQ_JOUEE;
    son.poser(id::melange_glisse, p[P_GLISSE] != 0 ? 2 * glisse_ms / std::log(1000.0) : 0);
    son.poser(id::melange_glisse_loi, GLISSE_EXPO);
    // L'indice de la FM : sur la DS, 2^18 vaut 4π radians, comme les 100 % d'ici.
    constexpr double PLEIN_INDICE = 262144;
    son.poser(id::melange_fm, mode == MODE_FM ? 100 * (p[P_FM] * p[P_FM] * 1035 / 100) / PLEIN_INDICE : 0);

    // ---- La troisième enveloppe mène la hauteur (Mix, Anneau), celle de l'esclave (Sync) ou l'indice
    // (FM) : P_ENV_MOD. (Dans un son d'avant la version 10, elle a les réglages de celle du filtre.)
    const int env_mod = p[P_ENV_MOD] - 64;
    if (mode == MODE_FM) {
        fil(reg::source::env_mod, id::melange_fm, 100 * (env_mod * 2649) / PLEIN_INDICE, false);
    } else if (!sample || p[P_MODE] == MODE_MIX || p[P_MODE] == MODE_ANNEAU) {
        const double hauteur = 100 * (env_mod * 195 / 256.0) / 48;      // 100 % : 48 demi-tons
        if (mode != MODE_SYNC) fil(reg::source::env_mod, id::osc1_fin, hauteur, false);
        fil(reg::source::env_mod, id::osc2_fin, hauteur, false);
    }

    // ---- Le filtre : celui de la console (type DS), le second éteint.
    namespace f = voix::filtres;
    son.poser(id::filtre1_actif, 1);
    son.poser(id::filtre1_type, f::ds_vers_type(p[P_FILTRE]));
    son.poser(id::filtre1_coupure, f::ds_vers_coupure(p[P_COUPURE]));
    son.poser(id::filtre1_reso, f::ds_vers_reso(p[P_RESO]));
    son.poser(id::filtre1_env, f::ds_vers_env(p[P_ENV_FILTRE]));
    son.poser(id::filtre1_suivi, f::ds_vers_suivi(p[P_SUIVI]));
    son.poser(id::filtre1_velocite, f::ds_vers_velocite(p[P_VEL_FILTRE]));
    son.poser(id::filtre1_saturation, f::ds_vers_saturation(p[P_SATURATION]));
    son.poser(id::filtre1_melange, 100);
    son.poser(id::filtre2_actif, 0);
    son.poser(id::filtres_routage, 0);

    // ---- Les trois enveloppes. Celles de la console avancent d'un bloc à la fois (32 trames, 0,98 ms) :
    // voix/modulation/ds.h en donne les durées, ce qui suit les cale sur ses blocs.
    const double bloc_ms = 1000.0 * BLOC / FREQ_JOUEE;
    // Les blocs que dure un temps d'enveloppe (synthe_init : de 1 ms à 10 s).
    auto blocs_de = [](int temps) { return 0.001 * std::pow(10000.0, temps / 127.0) * FREQ_CALCUL / BLOC; };
    // L'attaque monte d'un pas entier par bloc (T_ATT) et n'arrive en haut qu'à la fin d'un bloc : elle y
    // reste jusque-là. Ce palier, en ms : de 0 à un bloc. Sans lui un son percussif part trop tôt.
    auto palier_de = [&](int attaque) {
        constexpr double UN = 16777216;         // 1 en Q24
        const double pas = std::clamp(std::floor(UN / blocs_de(attaque)), 1.0, UN);
        return (std::ceil(UN / pas) - UN / pas) * bloc_ms;
    };
    constexpr double DUREE_MAX = 10000;
    const modulation::ds::Enveloppe ampli = modulation::ds::enveloppe(p[P_AA], p[P_AD], p[P_AS], p[P_AR]);
    const modulation::ds::Enveloppe filtre = modulation::ds::enveloppe(p[P_FA], p[P_FD], p[P_FS], p[P_FR]);
    const modulation::ds::Enveloppe hauteur = modulation::ds::enveloppe(p[P_HA], p[P_HD], p[P_HS], p[P_HR]);
    // La tenue : elle s'ajoute au palier.
    auto tenue_de = [](int tenue) { return tenue > 0 ? modulation::ds::duree_ms(tenue) : 0; };
    struct Calee {
        std::uint16_t module;
        const modulation::ds::Enveloppe* e;
        int declin_ds, relache_ds;      // P_AD et P_AR, ou P_FD et P_FR
        Entre entre;
        double attaque, palier;
        int ronde;                      // P_AC, P_FC ou P_HC : 64, telle quelle
    };
    // (Dans la console du moteur, ce que jouent les oscillateurs fins sort 0,72 ms après leurs enveloppes ;
    // sur la DS, non. Retarder d'autant l'enveloppe qui les mène, ou allonger son palier, a été essayé :
    // les clics de FM n'y gagnent rien, et ils s'écartent alors de la DS elle-même.)
    const bool en_fm = mode == MODE_FM;
    const Calee enveloppes[3] = {
        // Le volume va en ligne droite d'un bloc au suivant : l'enveloppe telle quelle, et son palier.
        {reg::code_module::env_ampli << 8, &ampli, p[P_AD], p[P_AR], Entre::droite, ampli.attaque, palier_de(p[P_AA]) + tenue_de(p[P_AT]), p[P_AC]},
        // La coupure prend pour tout un bloc la valeur de sa fin : l'enveloppe du filtre a un bloc d'avance
        // au départ (une attaque d'un bloc est déjà en haut), un demi ensuite.
        {reg::code_module::env_filtre << 8, &filtre, p[P_FD], p[P_FR], Entre::marche, std::max(0.0, filtre.attaque - bloc_ms), palier_de(p[P_FA]) + bloc_ms / 2 + tenue_de(p[P_FT]), p[P_FC]},
        // La hauteur aussi, par marches ; l'indice de la FM, lui, va en ligne droite comme le volume.
        {reg::code_module::env_mod << 8, &hauteur, p[P_HD], p[P_HR], en_fm ? Entre::droite : Entre::marche,
         en_fm ? hauteur.attaque : std::max(0.0, hauteur.attaque - bloc_ms), palier_de(p[P_HA]) + (en_fm ? 0 : bloc_ms / 2) + tenue_de(p[P_HT]), p[P_HC]},
    };
    for (const Calee& c : enveloppes) {
        // L'enveloppe des oscillateurs : seulement si elle mène quelque chose.
        if (c.module == reg::code_module::env_mod << 8 && p[P_ENV_MOD] == 64) continue;
        // Le déclin et la relâche : ceux de ds.h, ou ajustés s'ils durent peu de blocs. Ils n'ont qu'une
        // courbe pour deux : celle du déclin s'il est court, sauf si la relâche est longue (une longue
        // relâche garde son exponentielle).
        double declin = c.e->declin, relache = c.e->relache, courbe = c.e->courbe;
        const double blocs_d = blocs_de(c.declin_ds), blocs_r = blocs_de(c.relache_ds);
        const bool d_court = blocs_d < BLOCS_COURTS, r_court = blocs_r < BLOCS_COURTS;
        if (d_court && r_court) {
            const Ajuste d = ajuster(blocs_d, c.entre);
            declin = d.blocs * bloc_ms;
            relache = ajuster(blocs_r, c.entre, d.k).blocs * bloc_ms;
            courbe = 100 * (1 - d.k / K_MILLE);
        } else if (d_court) {
            declin = ajuster(blocs_d, c.entre, K_MILLE * (1 - courbe / 100)).blocs * bloc_ms;
        } else if (r_court) {
            relache = ajuster(blocs_r, c.entre, K_MILLE * (1 - courbe / 100)).blocs * bloc_ms;
        }
        // Sa courbe : ronde, le déclin de l'Atelier se redresse ; sèche, il se creuse. (De près : la
        // console la pose par-dessus son exponentielle.)
        if (c.ronde != 64) courbe = std::clamp(courbe + (c.ronde - 64) * 0.9, -100.0, 100.0);
        auto d = [&](std::uint16_t de_l_ampli) { return static_cast<std::uint16_t>(c.module | (de_l_ampli & 255)); };
        son.poser(d(id::env_ampli_delai), 0);
        son.poser(d(id::env_ampli_attaque), c.attaque);
        son.poser(d(id::env_ampli_palier), std::min(DUREE_MAX, c.palier));
        son.poser(d(id::env_ampli_declin), std::min(DUREE_MAX, declin));
        son.poser(d(id::env_ampli_maintien), c.e->maintien);
        son.poser(d(id::env_ampli_relache), std::min(DUREE_MAX, relache));
        son.poser(d(id::env_ampli_courbe), courbe);
        son.poser(d(id::env_ampli_courbe_attaque), c.e->courbe_attaque);
        son.poser(d(id::env_ampli_boucle), 0);
    }

    // ---- Les deux LFO : par piste sur la DS. Ce qu'ils mènent passe par des fils.
    // Les divisions de lfo.division, dans l'ordre de P_LFO_TEMPO (le premier : libre).
    constexpr int DIVISIONS[NB_LFO_TEMPOS] = {3, 1, 2, 3, 4, 13, 5, 14, 10, 6, 11, 7, 12, 8};
    enum { DEPART_LIBRE = 0, DEPART_NOTE = 1 };         // lfo.depart
    const int timbre = patch_timbre(reinterpret_cast<const patch_t*>(brut), sample);
    struct DesLfo {
        std::uint8_t source;
        std::uint16_t module;
        int forme, vitesse, tempo, depart, hauteur, filtre, volume, timbre;
    };
    const DesLfo les_deux[2] = {
        {reg::source::lfo1, reg::code_module::lfo1 << 8, p[P_LFO_FORME], p[P_LFO_VITESSE], p[P_LFO_TEMPO], p[P_LFO_DEPART], p[P_LFO_HAUTEUR], p[P_LFO_FILTRE], p[P_TREMOLO], p[P_LFO_LARGEUR]},
        {reg::source::lfo2, reg::code_module::lfo2 << 8, p[P_LFO2_FORME], p[P_LFO2_VITESSE], p[P_LFO2_TEMPO], p[P_LFO2_DEPART], p[P_LFO2_HAUTEUR], p[P_LFO2_FILTRE], p[P_LFO2_VOLUME], p[P_LFO2_TIMBRE]},
    };
    for (const DesLfo& l : les_deux) {
        // Le second, s'il mène quelque chose : un son d'avant n'en a qu'un.
        if (l.source == reg::source::lfo2 && (l.hauteur | l.filtre | l.volume | l.timbre) == 0) continue;
        auto d = [&](std::uint16_t du_premier) { return static_cast<std::uint16_t>(l.module | (du_premier & 255)); };
        const modulation::ds::Lfo lfo = modulation::ds::lfo(l.forme, l.vitesse);
        son.poser(d(id::lfo1_forme), lfo.forme);
        son.poser(d(id::lfo1_vitesse), lfo.vitesse);
        // Ce que le LFO mène par marches (la hauteur, la coupure, la largeur) prend pour tout un bloc sa
        // valeur de la fin du bloc : un demi-bloc d'avance, que sa phase porte.
        son.poser(d(id::lfo1_phase), l.tempo != 0 ? lfo.phase : std::fmod(lfo.phase + 360 * lfo.vitesse * (bloc_ms / 2) / 1000, 360.0));
        son.poser(d(id::lfo1_synchro), l.tempo != 0 ? 1 : 0);
        if (l.tempo != 0) son.poser(d(id::lfo1_division), DIVISIONS[l.tempo]);
        son.poser(d(id::lfo1_depart), l.depart != 0 ? DEPART_NOTE : DEPART_LIBRE);
        // Le fondu (lfo_entree, synthe.c) : de 20 ms à 10 s.
        son.poser(d(id::lfo1_montee), l.depart > 1 ? std::min(DUREE_MAX, modulation::ds::duree_ms(40 + l.depart * 87 / 127)) : 0);
        // La dérive : un hasard qui va d'une valeur à l'autre en un tour.
        son.poser(d(id::lfo1_lissage), l.forme == LFO_DERIVE_DS ? std::min(1000.0, 1000 / lfo.vitesse) : 0);
        // Le vibrato : au carré, jusqu'à 11,9 demi-tons, sur les deux oscillateurs.
        const double vibrato = 100 * ((l.hauteur * l.hauteur / 127) * 24 / 256.0) / 48;
        fil(l.source, id::osc1_fin, vibrato, true);
        fil(l.source, id::osc2_fin, vibrato, true);
        fil(l.source, id::filtre1_coupure, f::ds_vers_lfo_filtre(l.filtre), true);
        // Le trémolo : le LFO ne fait que retirer du volume. Le volume de la console, lui, va en ligne droite
        // d'un bloc au suivant, sans avance : le front d'un LFO carré y prend une milliseconde au lieu de
        // claquer. Un lissage de 1,65 bloc a ce demi-bloc de retard (un saut y est fait à 99 %).
        fil(l.source, id::ampli_volume, 100 * (l.volume * 258) / 32768.0, false, -100, 1.65 * bloc_ms);
        // La quatrième case : la largeur d'un carré (plus haut), l'indice de la FM, ou le pano.
        if (timbre == TIMBRE_FM) fil(l.source, id::melange_fm, 100 * (l.timbre * 657) / PLEIN_INDICE, true);
        else if (timbre == TIMBRE_PANO) fil(l.source, id::ampli_pano, l.timbre / 1.27, true);
    }

    if (sample && nuage != nullptr) importer_nuage(nuage, s, son);

    // ---- L'ampli. La vélocité de la DS : 32 767 − (127 − v) × P_VELOCITE × 2, sur 32 768.
    son.poser(id::ampli_volume, 100);
    son.poser(id::ampli_pano, 0);
    son.poser(id::ampli_velocite, 100 * (p[P_VELOCITE] * 254) / 32768.0);

    // ---- La tranche. Le volume du son (au carré, sur 32 768) et celui du projet (sur 256).
    tranche.poser(id::tranche_volume, en_db((p[P_VOLUME] * p[P_VOLUME] * 2) / 32768.0 * (borner(volume_general, 0, 127) * 2) / 512.0));
    // Le pano de la DS baisse un côté, comme la balance d'une tranche.
    const int pan = p[P_PAN];
    const int pan_g = pan <= 64 ? 128 : (127 - pan) * 128 / 63, pan_d = pan >= 64 ? 128 : pan * 2;
    tranche.poser(id::tranche_pano, pan > 64 ? 100 * (128 - pan_g) / 128.0 : -100 * (128 - pan_d) / 128.0);
    tranche.poser(id::tranche_envoi_echo, (p[P_ECHO] * 128 / 127) * 100 / 128.0);
    // La console envoie à l'écho avant son pano (melanger, source/coeur/rendu.itcm.arm.c).
    tranche.poser(id::tranche_envois_avant, 1);

    s.son = std::move(son.v);
    s.tranche = std::move(tranche.v);
    return s;
}

void envoyer_les_voix_entieres(SonAtelier& son, const std::uint8_t* patch) {
    // De 1 à 4 voix (synthe.c) : au centre, ou à gauche et à droite, avec une au centre quand elles sont trois.
    const int voix = borner(patch[P_UNISSON], 0, 3) + 1, au_centre = voix % 2;
    const double de_cote = 1 - (borner(patch[P_STEREO], 0, 127) * 128 / 127) / 256.0;
    const double part = std::sqrt((au_centre + (voix - au_centre) * de_cote * de_cote) / voix);
    for (Valeur& v : son.tranche)
        if (v.id == id::tranche_envoi_echo) v.valeur = std::min(v.valeur / part, 100.0);
}

EchoAtelier importer_echo(int temps, int retour, int niveau) {
    Liste effet, tranche;
    // Calé sur le tempo, en pas, comme sur la DS.
    effet.poser(id::echo_synchro, 1);
    effet.poser(id::echo_temps_pas, borner(temps, 1, 16));
    // Le retour : 115 sur 128 au plus.
    effet.poser(id::echo_retour, (borner(retour, 0, 127) * 115 / 127) * 100 / 128.0);
    // D'un côté à l'autre : la gauche nourrit la droite, la droite la gauche.
    effet.poser(id::echo_croise, 1);
    effet.poser(id::echo_derive, 0);
    effet.poser(id::echo_efface, 0);
    // Le passe-bas des répétitions de la DS : un pôle, les 5/8 de l'écart à chaque trame. Là où il perd 3 dB.
    constexpr double a = 5.0 / 8;
    effet.poser(id::echo_coupe_haut, std::acos((1 + (1 - a) * (1 - a) - 2 * a * a) / (2 * (1 - a))) / (2 * std::numbers::pi) * FREQ_JOUEE);
    effet.poser(id::echo_coupe_bas, 20);
    // Sur un retour : rien que les répétitions.
    effet.poser(id::echo_melange, 100);
    tranche.poser(id::tranche_volume, en_db(borner(niveau, 0, 127) / 128.0));
    return {std::move(effet.v), std::move(tranche.v)};
}

KitAtelier importer_kit(const batterie_t& kit, int volume_general) {
    KitAtelier k;
    // Un son rejoué tel quel sort au niveau de la console, son volume général et celui du kit à 100 :
    // la tranche porte ce qui s'en écarte. Le volume du kit va au carré (synthe_batterie_kit).
    const int v = borner(kit.volume, 0, 127);
    const double gain_kit = (v * v * 4096 / 10000) / 4096.0, gain = gain_kit * borner(volume_general, 0, 127) / 100.0;
    Liste tranche;
    tranche.poser(id::tranche_volume, en_db(gain));
    k.tranche = std::move(tranche.v);
    // L'envoi d'un fût vers l'écho : le sien fois celui du kit (synthe_frappe), 128 au plus. Sur la DS il
    // part après le volume du kit ; ici avant le volume de la tranche : il en porte donc le gain.
    const int envoi_kit = borner(kit.envoi, 0, 127) * 4096 / 100;
    for (int f = 0; f < NB_FUTS; f++) {
        const int envoi = std::min(128, ((borner(kit.echo[f], 0, 127) * 128 / 127) * envoi_kit) >> 12);
        Liste fut;
        // Les couches qui refont le son du fût, prêtes pour fut.couches : tant qu'il reste à 0, le son de
        // la DS est rejoué tel quel, et ni leur saturation, ni leurs aigus, ni leur volume ne le touchent.
        const batterie::ReglagesDs ds{borner(kit.son[f][0], 0, 127), borner(kit.son[f][1], 0, 127), borner(kit.son[f][2], 0, 127), borner(kit.son[f][3], 0, 127)};
        // À six chiffres, comme modeles.json les écrit : pour les réglages d'un kit neuf, ce sont les mêmes nombres.
        for (const batterie::Valeur& c : batterie::couches_de_la_ds(f, borner(kit.modele[f], 0, nb_modeles_fut(f) - 1), ds)) {
            char six[32];
            std::snprintf(six, sizeof six, "%.6g", c.valeur);
            fut.poser(c.id, std::strtod(six, nullptr));
        }
        fut.poser(id::fut_couleur_echo, envoi * 100 / 128.0 * gain);
        k.futs[f] = std::move(fut.v);
    }
    return k;
}

Proche prereglage_proche(const std::uint8_t* brut) {
    const Patch p(brut);
    Proche proche;
    double moindre = 1e9;
    for (int i = 0; i < NB_PREREGLAGES; i++) {
        const Patch q(PREREGLAGES[i].patch.p);
        double ecart = 0;
        for (int k = 0; k < NB_PARAMS; k++) {
            // Un choix (une onde, un filtre, un mode…) est autre ou le même ; le reste se mesure sur sa course.
            const bool choix = PARAMS[k].max <= 7;
            ecart += choix ? (p[k] != q[k] ? 1.0 : 0.0) : std::abs(p[k] - q[k]) / static_cast<double>(PARAMS[k].max);
        }
        if (ecart < moindre) {
            moindre = ecart;
            proche = {i, PREREGLAGES[i].nom, 100 * ecart / static_cast<int>(NB_PARAMS)};
        }
    }
    return proche;
}

std::vector<Valeur> ecarts(const std::vector<Valeur>& v) {
    std::vector<Valeur> r;
    for (const Valeur& x : v) {
        const reg::Reglage* g = reg::trouver(x.id);
        if (g == nullptr || x.valeur != g->defaut) r.push_back(x);
    }
    return r;
}

namespace {

// Un nombre comme un projet l'écrit : entier pour un choix, sept chiffres sinon.
std::string nombre(const reg::Reglage& r, double v) {
    char t[40];
    if (r.genre != reg::Genre::continu) std::snprintf(t, sizeof t, "%d", static_cast<int>(std::lround(v)));
    else std::snprintf(t, sizeof t, "%.7g", v);
    return t;
}

// { "id": valeur, … } : ce qui s'écarte des valeurs par défaut, par ordre alphabétique.
std::string reglages_json(const std::vector<Valeur>& v, const Valeur* de_plus = nullptr, std::size_t combien = 0) {
    std::vector<std::pair<std::string, std::string>> paires;
    auto ajouter = [&](const Valeur& x) {
        const reg::Reglage* r = reg::trouver(x.id);
        if (r != nullptr && x.valeur != r->defaut) paires.emplace_back(r->id, nombre(*r, x.valeur));
    };
    for (const Valeur& x : v) ajouter(x);
    for (std::size_t i = 0; i < combien; i++) ajouter(de_plus[i]);
    std::sort(paires.begin(), paires.end());
    std::string s = "{";
    for (std::size_t i = 0; i < paires.size(); i++) s += (i > 0 ? ", \"" : "\"") + paires[i].first + "\": " + paires[i].second;
    return s + "}";
}

const char* nom_source(std::uint8_t source) {
    switch (source) {
        case reg::source::env_filtre: return "env_filtre";
        case reg::source::env_mod: return "env_mod";
        case reg::source::lfo1: return "lfo1";
        case reg::source::lfo2: return "lfo2";
        case reg::source::velocite: return "velocite";
        default: return "";
    }
}

std::string son_json(const SonAtelier& s) {
    std::string t = "{\"son\": {\"reglages\": " + reglages_json(s.son) + ", \"fils\": [";
    for (std::size_t i = 0; i < s.fils.size(); i++) {
        const Fil& f = s.fils[i];
        const Valeur r[4] = {{id::fil_quantite, f.quantite}, {id::fil_sens, f.autour ? 1.0 : 0.0}, {id::fil_decalage, f.decalage}, {id::fil_lissage, f.lissage}};
        t += std::string(i > 0 ? ", " : "") + "{\"source\": \"" + nom_source(f.source) + "\", \"cible\": \"" + reg::trouver(f.cible)->id +
             "\", \"reglages\": " + reglages_json({}, r, 4) + "}";
    }
    return t + "]}, \"tranche\": " + reglages_json(s.tranche) + "}";
}

}  // namespace

std::string champ_avec_sample(const projet_t& p) {
    std::string s = "[";
    for (int t = 0; t < NB_PISTES; t++) {
        // Un seul instrument : le son de la première piste, son sample compris.
        const int de = p.solo ? 0 : t;
        s += t > 0 ? ",\n" : "\n";
        if (p.samples[de][0] == 0) {
            s += "null";
            continue;
        }
        const patch_t& patch = p.pistes[de].patch;
        SonAtelier son = importer_son(patch.p, p.volume, Source::sample, p.grains[de]);
        envoyer_les_voix_entieres(son, patch.p);
        s += son_json(son);
    }
    return s + "]";
}

std::string champ_d_un_son(const patch_t& patch, Source source, const std::uint8_t* nuage) {
    SonAtelier son = importer_son(patch.p, 100, source, nuage);
    envoyer_les_voix_entieres(son, patch.p);
    return son_json(son);
}

std::string champ_atelier(const projet_t& p) {
    std::string s = "{\n\"pistes\": [";
    for (int t = 0; t < NB_PISTES; t++) {
        // Un seul instrument : toutes les pistes jouent le son de la première.
        const patch_t& patch = p.pistes[p.solo ? 0 : t].patch;
        SonAtelier son = importer_son(patch.p, p.volume);
        envoyer_les_voix_entieres(son, patch.p);
        s += "\n" + son_json(son) + ",";
    }
    const KitAtelier kit = importer_kit(p.batterie, p.volume);
    s += "\n{\"futs\": [";
    for (int f = 0; f < NB_FUTS; f++) s += std::string(f > 0 ? ", " : "") + "{\"reglages\": " + reglages_json(kit.futs[f]) + "}";
    s += "], \"tranche\": " + reglages_json(kit.tranche) + "}],\n";
    const EchoAtelier echo = importer_echo(p.echo_temps, p.echo_retour, p.echo_niveau);
    s += "\"retours\": [{\"effets\": [{\"sorte\": \"echo\", \"reglages\": " + reglages_json(echo.effet) + "}], \"tranche\": " +
         reglages_json(echo.tranche) + "}]\n}";
    // Rien sur le général : son coupe-continu (general.continu, le passe-haut de la sortie de la console)
    // reste coupé. La console a déjà le sien, et un projet importé s'exporte comme elle le rend, à l'octet près.
    return s;
}

}  // namespace atelier::outils
