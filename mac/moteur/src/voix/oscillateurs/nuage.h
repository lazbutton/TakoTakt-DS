// TakoTakt Atelier : le son que joue une voix, lu par grains (S751).
//
//   Nuage            ce que demandent les réglages « nuage. », à un instant
//   LectureNuage     une voix qui lit son son ainsi : un nuage par voix de l'unisson, à la fréquence haute
//
// Le calcul est celui de la DS et du Lab (source/coeur/grain.c, grain_bloc), appelé tel quel : à sa fréquence, 32 trames à la
// fois. Ce qu'il rend passe à la fréquence haute par le filtre des samples (batterie/echantillon.h), sans retard : les trames
// que lit le filtre au-delà de l'instant sont calculées d'avance. Un nuage ne finit pas : l'enveloppe de la voix l'éteint.
//
// Les réglages y vont d'un cran d'octet à l'autre, comme sur la DS, sauf la place, la taille et la vitesse, qui se poussent en
// continu : un LFO y glisse.
#pragma once

#include <cstdint>
#include <memory>

#include "batterie/echantillon.h"
#include "voix/oscillateurs/sample.h"

namespace atelier::voix::osc {

// Dans l'unité des réglages (contrats/reglages/nuage.json) ; « debut », « fin » et « a_l_envers » sont ceux du sample.
struct Nuage {
    double taille = 100, densite = 30, place = 0, vitesse = 100;
    double ecart_place = 0, ecart_hauteur = 0, ecart_pan = 0, ecart_niveau = 0;
    double part = 50, envers = 0;
    int forme = 0, intervalle = 0, tempo = 0, couches = 0;
    bool gel = false, suivi_tempo = false;
    double debut = 0, fin = 100;
    bool boucle = true;             // la boucle de son fichier, s'il en a une
    bool a_l_envers = false;
};

class LectureNuage {
public:
    static constexpr int UNITES = 4;                    // celles de l'unisson, comme sur la DS
    static constexpr int GRAINS = 64;                   // à la fois dans une voix, toutes ses unités comprises

    // Ce qui entoure le nuage à cet instant.
    struct Instant {
        Nuage nuage;
        int unites = 1;
        double vitesses[UNITES] = {};                   // en trames du son par échantillon haut
        double gauche[UNITES] = {}, droite[UNITES] = {};
        double tempo = 120;
        double pas = -1;                                // où en est le morceau, en doubles croches ; négatif : il ne joue pas
        bool muet = false;                              // il avance sans qu'on l'entende
    };

    LectureNuage();
    ~LectureNuage();
    LectureNuage(const LectureNuage&) = delete;
    LectureNuage& operator=(const LectureNuage&) = delete;

    void preparer(double frequence_haute);
    // Une note part. Si la voix sonnait encore (Mono), le passage au nouveau départ ne claque pas.
    void commencer(const SonDePiste& son, int note, std::uint64_t graine, bool sonnait) noexcept [[clang::nonblocking]];
    void lacher() noexcept [[clang::nonblocking]] { trames_ = nullptr; }
    double racine() const noexcept [[clang::nonblocking]] { return trames_ != nullptr ? trames_->racine : 60; }

    // n échantillons hauts, des deux côtés. « instant » : demandé seulement quand un bloc de plus se calcule, une fois par
    // milliseconde.
    template <class DitInstant>
    void lire(int n, double* gauche, double* droite, DitInstant instant) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            while (manque()) {
                const Instant t = instant();
                un_bloc(t);
            }
            sonder(gauche[i], droite[i]);
        }
    }

private:
    static constexpr int TAMPON = 512;                  // des trames rendues : ce que lit le filtre, et de quoi ne pas reculer souvent
    struct Nuages;

    bool manque() const noexcept [[clang::nonblocking]] { return static_cast<int>(ici_) + filtre_.moitie >= fin_; }
    void un_bloc(const Instant& t) noexcept [[clang::nonblocking]];
    void sonder(double& gauche, double& droite) noexcept [[clang::nonblocking]];

    batterie::RangeesDeLecture filtre_;
    std::unique_ptr<Nuages> n_;
    const SonDePiste* son_ = nullptr;
    const SonDePiste::Trames* trames_ = nullptr;
    double par_ = 0;                                    // trames de la console par échantillon haut
    double ici_ = 0;                                    // la place du filtre dans le tampon
    int fin_ = 0;                                       // ce qui y est rendu
    float g_[TAMPON] = {}, d_[TAMPON] = {};
    int lues_ = 0;                                      // les unités qui ont joué depuis le départ de la note
    std::uint32_t graine_ = 0;
    double libre_ = 0;                                  // le temps de la note, en doubles croches, quand le morceau ne joue pas
    double cotes_[UNITES][2] = {};                      // les gains de chaque unité au bloc d'avant
    double dernier_[2] = {}, saut_[2] = {};
    int raccord_ = 0;                                   // comme LectureSample
};

}  // namespace atelier::voix::osc
