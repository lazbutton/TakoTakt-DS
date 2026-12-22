// TakoTakt Atelier : relire un son de la DS à la fréquence de la carte.
//
// Le même filtre que ds/reechantillonneur.h (un sinus cardinal sous une fenêtre de Kaiser : plat jusqu'à
// 15 kHz, les images sous −120 dB), mais il lit un son déjà calculé, donc sans attendre l'avenir, et sans
// rien allouer.
#pragma once

#include <cstdint>

#include "batterie/son_ds.h"

namespace atelier::batterie {

// Un son calculé, avec du silence autour pour que le filtre n'ait pas de bord à éviter.
struct TamponDs {
    static constexpr int MARGE = 160;
    std::int16_t place[MARGE + SON_DS_MAX + MARGE] = {};
    SonDs son;
    int n = 0;                      // sa longueur ; 0 : rien dedans
    std::int16_t* debut() noexcept [[clang::nonblocking]] { return place + MARGE; }
    const std::int16_t* debut() const noexcept [[clang::nonblocking]] { return place + MARGE; }
    // Le silence d'après la fin : le tampon a pu porter un son plus long.
    void finir(int longueur) noexcept [[clang::nonblocking]];
};

class LectureDs {
public:
    // Hors du fil du son : la table du filtre se calcule la première fois, une pour tout le programme.
    void preparer(double frequence);
    // Commence tant de trames avant le son : ce que le filtre en fait déjà entendre.
    void commencer(const TamponDs* t, int avant) noexcept [[clang::nonblocking]];
    // n trames de plus, sur ±1.
    void lire(double* sortie, int n) noexcept [[clang::nonblocking]];
    bool finie() const noexcept [[clang::nonblocking]] { return tampon_ == nullptr || ici_ > tampon_->n + TamponDs::MARGE; }
    const TamponDs* tampon() const noexcept [[clang::nonblocking]] { return tampon_; }

private:
    const TamponDs* tampon_ = nullptr;
    const double* filtre_ = nullptr;
    double pas_ = 1;
    int ici_ = 0;                   // la trame de la DS juste avant l'instant lu…
    double reste_ = 0;              // … et ce qui l'en sépare
};

}  // namespace atelier::batterie
