// TakoTakt Atelier : le son du Lab que joue une voix à la place de son premier oscillateur.
//
//   SonDePiste       ses zones, prêtes à lire : des flottants, la suite de la boucle derrière elle
//   LectureSample    une voix de l'unisson qui le lit, à la fréquence haute, à la hauteur qu'on lui dit
//
// Comme sur la DS (source/coeur/sample.h) : la zone est celle de la note demandée ; sa tête se joue une fois, puis sa boucle
// sans fin ; sans boucle, le son finit. À sa racine, elle se relit à la fréquence de la console. Le filtre est celui des
// samples de fûts (batterie/echantillon.h). Rien ne se replie : on lit à la fréquence haute, bien au-dessus de celle du son,
// et ce qui dépasse la bande s'en va avec le reste de la voix.
#pragma once

#include <cstdint>
#include <memory>
#include <span>
#include <vector>

#include "batterie/echantillon.h"

namespace atelier::voix::osc {

struct SonDePiste {
    // De part et d'autre des trames : ce que le filtre lit au-delà des bords.
    static constexpr int MARGE = 40;
    struct Zone {
        double racine = 60;                 // en demi-tons, centièmes compris
        int derniere = 127;                 // la dernière note qu'elle joue
        int tete = 0, boucle = 0;           // en trames ; boucle 0 : le son finit
        std::vector<float> cotes[2];        // MARGE + tete + boucle + 2 × MARGE : après la boucle, son début encore
    };
    double frequence = 16364;
    int canaux = 1;
    std::vector<Zone> zones;                // de la plus grave à la plus aiguë
    std::vector<Zone> a_l_envers;           // les mêmes à rebours, s'il s'y joue ; avec une boucle, elle seule
    bool depuis_la_boucle = false;          // une note part au début de la boucle, sans la tête
    int envers = 0;                         // 0 : à l'endroit ; 1 : à l'envers ; 2 : un sens sur deux

    // Une zone telle que le fichier la donne, ses canaux entrelacés.
    struct Brute {
        std::span<const std::int16_t> trames;
        std::uint32_t tete = 0, boucle = 0;
        double racine = 60;
        int derniere = 127;
    };
    static std::shared_ptr<const SonDePiste> faire(std::span<const Brute> zones, int canaux, double frequence, bool depuis_la_boucle, int envers);

    const Zone& zone_de(int note, bool rebours) const noexcept [[clang::nonblocking]] {
        const std::vector<Zone>& l = rebours && !a_l_envers.empty() ? a_l_envers : zones;
        std::size_t z = 0;
        while (z + 1 < l.size() && l[z].derniere < note) z++;
        return l[z];
    }
};

// Ce que tient le fil du son ; il se libère ailleurs.
struct SonDePisteTenu {
    std::shared_ptr<const SonDePiste> son;
};

class LectureSample {
public:
    void preparer() { filtre_ = batterie::rangees_de_lecture(); }
    // Une note part. Si la voix sonnait encore (Mono), le passage au nouveau départ ne claque pas.
    void commencer(const SonDePiste& son, int note, bool rebours, bool sonnait) noexcept [[clang::nonblocking]];
    void lacher() noexcept [[clang::nonblocking]] { zone_ = nullptr; }
    bool stereo() const noexcept [[clang::nonblocking]] { return zone_ != nullptr && !zone_->cotes[1].empty(); }
    double racine() const noexcept [[clang::nonblocking]] { return zone_ != nullptr ? zone_->racine : 60; }
    // n échantillons hauts, de « vitesse » à « vitesse + n × par » trames du son chacun. « droite » : écrite en stéréo.
    void lire(double vitesse, double par, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    // Le même chemin, sans le faire entendre.
    void avancer(double trames) noexcept [[clang::nonblocking]];

private:
    static constexpr int RACCORD = 2048;    // échantillons hauts : 5 ms à 384 kHz

    void retourner_dans_la_boucle() noexcept [[clang::nonblocking]];
    batterie::RangeesDeLecture filtre_;
    const SonDePiste::Zone* zone_ = nullptr;
    double ici_ = 0;                        // en trames, depuis le début de la zone
    double dernier_[2] = {}, saut_[2] = {};
    int raccord_ = 0;                       // ce qui reste du passage ; −1 : l'écart se prend au premier échantillon
};

}  // namespace atelier::voix::osc
