// TakoTakt Atelier : un coup, une frappe d'un fût du début à la fin de son son.
//
//   à la fréquence haute :  le corps (ou un sample) + la claque + le bruit (ou un son de la DS tel quel) → la saturation
//   à celle de la carte  :  → l'écrasement → les graves, les aigus → le volume, le pano, les envois
//
// Un fût en a quatre : une frappe nouvelle prend un coup libre, celui d'avant s'éteint en quelques
// millisecondes au lieu d'être coupé net (la DS, elle, coupe).
#pragma once

#include <cstdint>
#include <memory>
#include <vector>

#include "batterie/echantillon.h"
#include "batterie/lecture_ds.h"
#include "batterie/outils_son.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "registre_gen.h"

namespace atelier::batterie {

// Les réglages d'un fût que lit un coup. L'ordre n'engage à rien : c'est celui d'une table en mémoire. Les huit
// molettes changent les autres avant qu'il les lise (huit.h) ; un sample, lui, lit Tune et Decay dans les leurs.
#define ATELIER_REGLAGES_FUT(X)                                                                                              \
    X(fut_modele) X(fut_ds_accord) X(fut_ds_declin) X(fut_ds_timbre) X(fut_ds_volume) X(fut_groupe) X(fut_note) X(fut_couches) \
    X(fut_ds_couleur)                                                                                                        \
    X(fut_corps_actif) X(fut_corps_onde) X(fut_corps_accord) X(fut_corps_chute) X(fut_corps_vitesse) X(fut_corps_declin)     \
    X(fut_corps_courbe) X(fut_corps_fm) X(fut_corps_phase) X(fut_corps_niveau) X(fut_corps_rapport) X(fut_corps_second)      \
    X(fut_corps_second_declin)                                                                                               \
    X(fut_claque_actif) X(fut_claque_sorte) X(fut_claque_hauteur) X(fut_claque_duree) X(fut_claque_coupe_bas)                \
    X(fut_claque_durete) X(fut_claque_retard) X(fut_claque_hasard) X(fut_claque_velocite) X(fut_claque_niveau)               \
    X(fut_bruit_actif) X(fut_bruit_sorte) X(fut_bruit_filtre) X(fut_bruit_coupure) X(fut_bruit_reso) X(fut_bruit_declin)     \
    X(fut_bruit_attaque) X(fut_bruit_eclats) X(fut_bruit_stereo) X(fut_bruit_niveau) X(fut_bruit_accord) X(fut_bruit_mele)   \
    X(fut_bruit_ecart) X(fut_bruit_traine) X(fut_bruit_hasard)                                                               \
    X(fut_couleur_actif) X(fut_couleur_genre) X(fut_couleur_saturation) X(fut_couleur_ecrase) X(fut_couleur_graves)          \
    X(fut_couleur_aigus) X(fut_couleur_volume) X(fut_couleur_pano) X(fut_couleur_echo) X(fut_couleur_reverbe)                \
    X(fut_couleur_velocite)                                                                                                  \
    X(fut_huit_accord) X(fut_huit_couleur) X(fut_huit_saturation) X(fut_huit_bruit) X(fut_huit_claque) X(fut_huit_declin)    \
    X(fut_huit_largeur) X(fut_huit_espace)                                                                                   \
    X(fut_echantillon_actif) X(fut_echantillon_debut) X(fut_echantillon_fin) X(fut_echantillon_sens) X(fut_echantillon_niveau) \
    X(fut_echantillon_gain)

enum Cle : int {
#define X(nom) K_##nom,
    ATELIER_REGLAGES_FUT(X)
#undef X
    CLES
};
// Leurs codes, dans le même ordre.
extern const std::uint16_t CODES[CLES];

// Les niveaux. À 100 % et à la vélocité 127, un corps seul culmine à −3,1 dB : un peu plus haut que le
// plus fort des sons de la DS (−4,2 dB, le fût et la vélocité à fond, le volume du projet à 100).
inline constexpr double PLEIN = 0.70;
// Le bruit d'un bruit à 100 %, par rapport à celui de la DS : un filtre étroit en garde peu.
inline constexpr double PLEIN_BRUIT = 10, PLEIN_SOUFFLE = 2;
// Les niveaux des couches et le volume vont au carré, comme ceux de la DS : 50 % font −12 dB.
constexpr double gain_de(double niveau) noexcept { return niveau * niveau * 1e-4; }
double niveau_de(double gain);
// Le niveau d'un sample : le sien, et son gain par-dessus, en dB (S511).
double gain_du_sample(double niveau, double db) noexcept [[clang::nonblocking]];
// La Q du filtre du bruit à cette résonance (0 à 100 %) : de 0,25 à 64. À 12,5 %, deux pôles confondus.
double q_de(double reso) noexcept [[clang::nonblocking]];
double reso_de(double q);
// Le gain de la saturation à ce réglage (0 à 100 %) : de 0 (transparente) à 16. Et l'inverse.
double pousse_de(double saturation) noexcept [[clang::nonblocking]];
double saturation_de(double pousse);

struct Frappe {
    int fut = 0;
    double velocite = 1;                    // de 0 à 1
    const TamponDs* ds = nullptr;           // le son de la DS à rejouer tel quel ; nul : les couches
    int volume_ds = 100;                    // son volume (0 à 127)
    std::uint64_t graine = 0;               // propre à cette frappe
    const Echantillon* echantillon = nullptr;   // le sample du fût ; il ne sert que si ses réglages l'allument
};

class Coup {
public:
    void preparer(const Contexte& ctx, const std::vector<DemiBande>& cascade);
    int retard() const noexcept [[clang::nonblocking]] { return retard_; }

    void frapper(const Frappe& f, const double* const* v) noexcept [[clang::nonblocking]];
    // Ajoute son son à la sortie (et à « seul », en mono). « v » : les réglages du fût, dans l'ordre de Cle.
    void rendre(const Lot& lot, const double* const* v, const SortieInstrument& sortie, double* seul) noexcept [[clang::nonblocking]];
    // Il s'éteint en tant de millisecondes, à partir de l'instant où la frappe qui le remplace s'entendra. Ses
    // réglages restent ce qu'ils étaient : le verrou de la frappe nouvelle n'est pas pour lui.
    void eteindre(double ms, bool tout_de_suite = false) noexcept [[clang::nonblocking]];
    void couper() noexcept [[clang::nonblocking]] {
        sonne_ = false;
        echantillon_.lacher();
    }

    bool sonne() const noexcept [[clang::nonblocking]] { return sonne_; }
    bool s_eteint() const noexcept [[clang::nonblocking]] { return pas_fondu_ > 0; }
    double fondu() const noexcept [[clang::nonblocking]] { return fondu_; }
    // Un son de la DS joué tel quel : les huit molettes ne sont pas pour lui.
    bool tel_quel() const noexcept [[clang::nonblocking]] { return tel_quel_; }
    // Le sample que lit encore cette frappe.
    const Echantillon* echantillon() const noexcept [[clang::nonblocking]] { return sonne_ ? echantillon_.echantillon() : nullptr; }
    const TamponDs* tampon() const noexcept [[clang::nonblocking]] { return sonne_ && tel_quel_ ? lecture_.tampon() : nullptr; }

private:
    struct Filtre {                         // à variables d'état, sans retard dans sa boucle
        double ic1 = 0, ic2 = 0;
    };
    void corps(const Lot& lot, const double* const* v, double* h) noexcept [[clang::nonblocking]];
    void sample(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]];
    void claque(const Lot& lot, const double* const* v, double* h) noexcept [[clang::nonblocking]];
    void bruit(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]];
    void saturer(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]];
    void colorer(const Lot& lot, const double* const* v, double* g, double* d) noexcept [[clang::nonblocking]];
    void souffler(double* s, int n, Hasard& meme, Hasard& autre, const double* hasard) noexcept [[clang::nonblocking]];
    void lire_ds(double* s, int n) noexcept [[clang::nonblocking]];
    void rosir(double* s, int n, double* etat) noexcept [[clang::nonblocking]];
    void souffle_du_bruit(double* s, int n, int cote, const double* const* v) noexcept [[clang::nonblocking]];
    double decroitre(double& x, double pas_ms) noexcept [[clang::nonblocking]];

    // La carte.
    double par_ms_ = 48, fh_ = 384000, force_bruit_ = 1;
    int facteur_ = 8, retard_ = 0;
    double pole_rose_[7] = {}, poids_rose_[7] = {};

    // La frappe.
    bool sonne_ = false, tel_quel_ = false, large_ = false;
    // Un son de la DS tel quel, sans la couleur (fut.ds_couleur à 0) : la console, exactement. La saturation,
    // l'écrasement, les graves, les aigus et le volume de la couleur sont alors ceux de ses couches, pas les siens.
    bool pur_ = false;
    double velocite_ = 1, avant_ = 1, apres_ = 1;       // ce que la vélocité donne avant et après la saturation
    int queue_ = 0;                                     // les trames qui restent à sortir des filtres
    double fondu_ = 1, pas_fondu_ = 0;
    int attente_fondu_ = 0;
    bool fige_ = false;
    double derniers_[CLES] = {}, figes_[CLES][LOT_MAX] = {};
    const double* vue_figee_[CLES] = {};

    // Le corps.
    double ph1_ = 0, ph2_ = 0, inc_ = 0, exces_ = 1, x1_ = 0, x2_ = 0, a1_ = 0, a2_ = 0, fm_ = 0;
    bool corps_fini_ = false;
    // Le sample, à la place du corps.
    LectureEchantillon echantillon_;
    Montee e_montee_[2];
    bool remplace_ = false;                             // il joue, et le corps se tait ; même s'il n'a rien à lire
    int e_cotes_ = 1, e_reste_ = 0;                     // les trames qui restent dans son filtre, une fois lu
    // La claque.
    double cph1_ = 0, cph2_ = 0, cexces_ = 1, cx_ = 0, ca_ = 0, cage_ = 0, clp_ = 0, chp_ = 0, c_hauteur_ = 1, c_niveau_ = 1;
    bool claque_finie_ = false, claque_partie_ = false;
    Hasard c_meme_, c_autre_;
    Montee c_montee_;
    // Le bruit.
    double bage_ = 0, bx_ = 0, ba_ = 0, mph_[6] = {};
    int eclats_ = 1;
    bool bruit_fini_ = false;
    Hasard b_meme_[2], b_autre_[2];
    double rose_[2][7] = {};
    Filtre filtre_[2];
    double coupure_vue_ = -1, reso_vue_ = -1, fa1_ = 0, fa2_ = 0, fa3_ = 0, fk_ = 0, fnorme_ = 1;
    Montee b_montee_[2];
    // Le son de la DS.
    LectureDs lecture_;
    // La saturation : l'entrée d'avant, et la primitive de la courbe à cet endroit.
    double u_[2] = {}, pousse_ = 0;
    bool sature_ = false;
    // Le retour, puis la couleur.
    Retour retour_[2];
    double ecrase_ = 1, grave_[2] = {}, aigu_[2] = {}, continu_[2] = {};
    double k_grave_ = 0, k_aigu_ = 0, k_continu_ = 0, k_monte_ = 0, k_descend_ = 0;
};

}  // namespace atelier::batterie
