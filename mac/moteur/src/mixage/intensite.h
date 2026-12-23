// TakoTakt Atelier : l'intensité, en LUFS, d'après la norme ITU-R BS.1770 (et EBU R 128 pour ses durées).
//
// Deux moitiés. MesureK tourne dans le fil du son : le filtre K (un plateau qui monte les aigus de 4 dB, comme
// la tête de l'auditeur ; un coupe-bas à 38 Hz), puis l'énergie de chaque dixième de seconde. Intensite tourne
// ailleurs : elle en fait l'intensité des trois dernières secondes, et celle du morceau. Celle-ci ne compte
// que ce qui joue : les blocs de 400 ms (tous les 100 ms) au-dessus de −70 LUFS, puis, parmi eux, ceux qui ne
// sont pas à plus de 10 LU sous leur moyenne.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace atelier::mixage {

// Rien qui se mesure.
inline constexpr double SANS_INTENSITE = -200;

// L'énergie d'un dixième de seconde : la moyenne des carrés, les deux côtés ajoutés, après le filtre K.
struct DixiemeK {
    double energie = 0;
    std::uint32_t lecture = 0;      // le rang de la lecture où il tombe : un autre, et la mesure du morceau repart
};

// Un filtre d'ordre 2, sous sa forme directe transposée.
struct FiltreK {
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
};
// Les deux étages du filtre K à cette fréquence. À 48 kHz, ce sont les coefficients que donne la norme.
FiltreK plateau_k(double frequence);
FiltreK coupe_bas_k(double frequence);

class MesureK {
public:
    void preparer(double frequence);
    // La lecture commence : le dixième en cours s'oublie, le suivant part de cette trame.
    void recommencer() noexcept [[clang::nonblocking]] {
        lecture_++;
        somme_ = 0;
        trames_ = 0;
    }
    std::uint32_t lecture() const noexcept [[clang::nonblocking]] { return lecture_; }
    // Ses filtres gardaient un « pas un nombre » : ils se vident, et le dixième en cours s'oublie.
    void assainir() noexcept [[clang::nonblocking]] {
        for (Etat& e : cotes_) e = {};
        somme_ = 0;
        trames_ = 0;
    }
    // Lit n trames (moins d'un dixième de seconde). Vrai : un dixième s'achève, il est dans « fait ».
    bool lire(const double* gauche, const double* droite, int n, DixiemeK& fait) noexcept [[clang::nonblocking]];

private:
    struct Etat {
        double x[2] = {}, y[2] = {};
    };
    FiltreK plateau_, coupe_;
    Etat cotes_[2];
    int par_dixieme_ = 4800, trames_ = 0;
    double somme_ = 0;
    std::uint32_t lecture_ = 0;
};

class Intensite {
public:
    Intensite();
    void ajouter(const DixiemeK& d);
    // En LUFS ; SANS_INTENSITE : le silence.
    double courte() const;          // les trois dernières secondes, silence d'avant compris
    double morceau() const;         // depuis le début de la lecture

private:
    static constexpr int COURTE = 30, PAR_BLOC = 4;
    // Les blocs au-dessus de −70 LUFS, rangés par centième de LU : des heures de musique tiennent dans la même
    // place, et chaque case garde la somme exacte de ses énergies.
    static constexpr double SEUIL = -70, HAUT = 30;
    static constexpr int PAR_LU = 100, CASES = static_cast<int>(HAUT - SEUIL) * PAR_LU;
    std::array<double, COURTE> derniers_{};
    std::size_t ou_ = 0;
    int du_morceau_ = 0;            // les dixièmes depuis le début de la lecture (PAR_BLOC au plus)
    std::uint32_t lecture_ = 0;
    std::vector<double> energies_;
    std::vector<std::uint64_t> nombres_;
};

// L'énergie d'un bloc en LUFS, et l'inverse.
double lufs(double energie);
double energie_de(double lufs);

}  // namespace atelier::mixage
