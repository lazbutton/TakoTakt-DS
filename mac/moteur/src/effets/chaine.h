// TakoTakt Atelier : la chaîne d'effets d'une tranche. Huit emplacements, l'un après l'autre.
//
// Un emplacement fait autour de son effet ce que tous ont en commun, pour qu'aucun n'ait à le refaire :
//   - le mélange (le réglage « melange » de l'effet) entre le son d'entrée et le son traité ;
//   - le retard du son d'entrée, celui qu'annonce l'effet (Effet::retard) : les deux restent en phase ;
//   - emplacement.actif : l'effet coupé laisse passer l'entrée, sans clic, et ne calcule plus ;
//   - poser, changer, retirer un effet sans clic : celui d'avant s'éteint en 5 ms, le nouveau arrive de même.
// À 0 % de mélange ou coupé, la sortie est l'entrée retardée, au bit près.
//
// Un effet qui arrive (posé, ou rallumé) sur un son qui dure ne s'entend pas tout de suite. Vidé, il ne rend
// rien pendant son retard, et un son qui y entre d'un coup est une attaque, qu'une réverbe répercuterait : le son
// y entre donc en 5 ms, l'effet tourne sans qu'on l'entende le temps que cela en ressorte, puis son fondu monte.
// Le son d'entrée, lui, ne va au nouveau retard qu'une fois la ligne remplie : un emplacement vide n'y écrit rien.
// Sur du silence (le début d'un projet), rien de tout cela : il est là dès la première note.
//
// L'effet « plugin » (plugin.h) est le seul dont le retard change et qui peut n'être pas là, sans que rien soit posé : c'est
// son plugin qui arrive, qu'on écarte, ou qui le dit. L'emplacement le traite alors comme un effet coupé qu'on rallume.
#pragma once

#include <cstdlib>
#include <memory>
#include <vector>

#include "mixage/etages.h"
#include "noyau/modules.h"
#include "noyau/boutons.h"
#include "noyau/ports.h"
#include "noyau/table.h"

namespace atelier::effets {

class EffetPlugin;

inline constexpr int RETARD_MAX = 4096;         // trames : le plus long retard qu'un de nos effets peut annoncer, à 16 près (42 ms à 96 kHz)
inline constexpr int RETARD_PLUGIN = 16384;     // et un plugin (170 ms à 96 kHz) : ce que les autres tranches peuvent attendre
inline constexpr double FONDU_S = 0.005;

class Emplacement {
public:
    Emplacement();
    void preparer(const Contexte& ctx);
    // Pose cet effet (nul : aucun), déjà préparé. Celui d'avant s'éteint d'abord ; il est rendu par
    // retire() quand il ne sert plus, pour être libéré hors du fil du son. retire() est à appeler après
    // chaque poser() et après chaque tour, jusqu'à ce qu'il rende nul.
    void poser(Effet* effet, std::uint8_t sorte) noexcept [[clang::nonblocking]];
    Effet* retire() noexcept [[clang::nonblocking]];
    // Reprend l'effet en place, sans fondu : la tranche disparaît.
    Effet* arracher() noexcept {
        Effet* e = effet_;
        effet_ = nullptr;
        plugin_ = nullptr;
        return e;
    }
    // Ce que tiennent les places de l'effet « plugin » posé en dernier ici (effets/plugin.h) ; un autre effet n'en a pas.
    void tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]];
    // Le rang, dans la table, du premier réglage de cet emplacement : « r » est la vue de la table.
    void traiter(const Lot& lot, int premier_port, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    // Vide, il laisse passer un lot sans le garder : sa ligne ne dit plus ce qui vient de passer.
    void sauter() noexcept [[clang::nonblocking]] { gardees_ = 0; }
    // Un « pas un nombre » est sorti de la chaîne (noyau/garde.h) : l'effet se vide et revient comme on le pose, le son
    // d'entrée passant tel quel en attendant. Celui qui s'éteignait ne finit pas : le suivant prend sa place.
    void assainir() noexcept [[clang::nonblocking]];
    bool vide() const noexcept [[clang::nonblocking]] { return effet_ == nullptr && attente_ == nullptr && !attend_ && glisse_ >= 1; }
    // Celui d'un plugin se dit dès qu'il change : les autres tranches l'attendent avant même que du son passe ici.
    int retard() const noexcept [[clang::nonblocking]] { return plugin_ != nullptr ? retard_du_plugin() : retard_; }
    std::uint8_t sorte() const noexcept [[clang::nonblocking]] { return sorte_; }
    // De combien l'effet baisse le son, en dB (un effet de dynamique) ; et le plus long silence qu'il peut faire
    // avant de sonner encore, en secondes.
    double reduction_db() const noexcept [[clang::nonblocking]] { return effet_ != nullptr && presence_ * actif_ > 0 ? effet_->reduction_db() : 0; }
    double silence_s() const noexcept [[clang::nonblocking]] { return effet_ != nullptr ? effet_->silence_s() : 0; }
    // Son effet dit un silence plus long qu'à la dernière question (des Grains qu'on vient de geler). Un effet
    // qui arrive ne compte pas : il n'a encore rien à faire durer.
    bool silence_grandi() noexcept [[clang::nonblocking]] {
        const double s = silence_s(), avant = silence_vu_;
        silence_vu_ = s;
        return s > avant;
    }

private:
    void installer() noexcept [[clang::nonblocking]];
    void arriver() noexcept [[clang::nonblocking]];
    bool sur_du_silence() const noexcept [[clang::nonblocking]];
    int retard_du_plugin() const noexcept [[clang::nonblocking]];
    void suivre_le_plugin() noexcept [[clang::nonblocking]];
    // La ligne garde assez de trames pour ce retard. Celle de nos effets est courte : quarante d'entre elles tiennent dans
    // les caches. Un plugin qui retarde plus la rallonge, et la mémoire n'en est prise qu'alors.
    void rallonger(int retard) noexcept [[clang::nonblocking]];
    // Le fondu du retard n'est pas au milieu du chemin : un autre peut commencer.
    bool retard_pose() const noexcept [[clang::nonblocking]] { return glisse_ <= 0 || glisse_ >= 1; }

    Effet* effet_ = nullptr;        // celui qui joue
    EffetPlugin* plugin_ = nullptr; // le même, si c'en est un
    Effet* attente_ = nullptr;      // celui qui attend que l'autre s'éteigne
    Effet* retires_[4] = {};        // ceux qui ont fini, à libérer
    int nb_retires_ = 0;
    void jeter(Effet* e) noexcept [[clang::nonblocking]] {
        if (e != nullptr && nb_retires_ < 4) retires_[nb_retires_++] = e;
    }
    std::uint8_t sorte_ = 0, sorte_attente_ = 0;
    bool attend_ = false;
    int p_melange_ = -1;            // le « n » du réglage « melange » de l'effet, s'il en a un
    int retard_ = 0;
    double presence_ = 0;           // de 0 à 1 : l'effet arrive ou s'en va
    double silence_vu_ = 0;         // le silence de son effet à la dernière question
    double actif_ = 1;              // de 0 à 1 : emplacement.actif, sans clic
    double pas_fondu_ = 0;
    int fondu_ = 0;                 // le même, en trames
    double entree_ = 1;             // de 0 à 1 : le son entre dans l'effet qui arrive
    int sourd_ = 0;                 // les trames où il tourne encore sans qu'on l'entende
    bool droit_ = true;             // il arrive sur du silence : en ligne droite, sans attendre
    bool dort_ = false;             // coupé, il n'a pas calculé : sa mémoire est d'un autre temps
    // Les réglages de l'effet qui s'éteint, figés : la table est déjà à ceux du suivant.
    std::vector<double> figes_;
    double derniers_[ports::PAR_EMPLACEMENT] = {};      // leur dernière valeur, tant qu'il joue
    bool figes_a_jour_ = true;
    std::vector<const double*> vue_figee_;
    // Le son d'entrée, retardé. Quand le retard change, il passe de l'ancien au nouveau en fondu.
    struct Rendre {
        void operator()(double* p) const noexcept { std::free(p); }
    };
    std::unique_ptr<double[], Rendre> ligne_g_, ligne_d_;       // RETARD_PLUGIN places, dont « longueur_ » servent
    int longueur_ = RETARD_MAX;
    int ecrit_ = 0;
    int gardees_ = RETARD_MAX;      // (longueur_ au plus) les dernières trames de la ligne qui sont vraiment les dernières passées
    int retard_avant_ = 0;
    double glisse_ = 1;             // de 0 (l'ancien retard) à 1 (le nouveau)
};

class Chaine {
public:
    Chaine();
    void preparer(const Contexte& ctx);
    Emplacement& emplacement(int e) noexcept [[clang::nonblocking]] { return *ordre_[e]; }
    const Emplacement& emplacement(int e) const noexcept [[clang::nonblocking]] { return *ordre_[e]; }
    // L'effet de « de » va à « vers », ceux d'entre les deux glissent d'un cran. Le son de la chaîne
    // s'efface 5 ms, en S, le temps de l'échange. D'autres demandes d'ici là s'y ajoutent : tout se fait dans le même silence.
    void deplacer(int de, int vers) noexcept [[clang::nonblocking]];
    // Où est encore l'effet que les ordres nomment « rang » : ils comptent les déplacements demandés, pas les faits.
    int rang_present(int rang) const noexcept [[clang::nonblocking]] { return rang >= 0 && rang < EMPLACEMENTS ? a_venir_[rang] : rang; }
    // Le même, d'un coup : rien ne sonne (un projet qui se construit à côté).
    void echanger(int de, int vers) noexcept [[clang::nonblocking]];
    // Fait après le fondu : la table doit alors déplacer ses réglages. Rend vrai pour chaque échange, l'un après l'autre.
    bool a_deplacer(int& de, int& vers) noexcept [[clang::nonblocking]];
    // « niveaux » : où écrire ceux de ce lot, en entrant et après chaque emplacement, pour l'écran (nul : nulle part).
    void traiter(const Lot& lot, double* gauche, double* droite, mixage::NiveauxDesEffets* niveaux = nullptr) noexcept [[clang::nonblocking]];
    void assainir() noexcept [[clang::nonblocking]] {
        for (Emplacement& e : emplacements_) e.assainir();
    }
    // La somme des retards de ses effets, en trames.
    int retard() const noexcept [[clang::nonblocking]];
    bool vide() const noexcept [[clang::nonblocking]];
    // Le plus long silence de ses effets avant de sonner encore : l'un après l'autre, ils s'ajoutent.
    double silence_s() const noexcept [[clang::nonblocking]];
    // Un de ses effets dit un silence plus long qu'au tour d'avant : ce qui restait à attendre s'allonge.
    bool silence_grandi() noexcept [[clang::nonblocking]];

private:
    Emplacement emplacements_[EMPLACEMENTS];
    Emplacement* ordre_[EMPLACEMENTS] = {};     // un déplacement n'échange que ces adresses
    int premier_ = 0;
    double pas_ = 0;
    double niveau_ = 1;             // de 1 à 0 puis à 1 autour d'un déplacement
    int a_venir_[EMPLACEMENTS] = {};            // à ce rang ira l'effet qui est en ce moment à celui-là
    bool attend_ = false;                       // un déplacement est demandé
    bool pret_ = false;
};

}  // namespace atelier::effets
