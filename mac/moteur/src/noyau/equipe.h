// TakoTakt Atelier : l'équipe. Les fils qui calculent les pistes en même temps que le fil du son.
//
// Le fil du son distribue les tâches d'un tour (une par piste) et en prend lui-même : il n'attend
// jamais qu'un autre fil se réveille. Si personne ne vient, il fait tout, comme s'il était seul. Il
// ne fait qu'un appel au système par fil à réveiller (un sémaphore de Mach, qui ne bloque pas).
//
// Avec une carte, ses fils entrent dans le groupe de travail audio de la carte (os_workgroup) : le
// système sait alors qu'ils travaillent pour la même échéance que le fil du son, et les place sur les
// mêmes cœurs. Sans carte (--sans-son, les essais), ce sont des fils ordinaires.
#pragma once

#include <atomic>
#include <cstdint>
#include <thread>
#include <vector>

namespace atelier {

class Equipe {
public:
    using Tache = void (*)(void* moi, int rang) noexcept [[clang::nonblocking]];

    // « fils » : ceux qui aident le fil du son (0 : il est seul).
    explicit Equipe(int fils);
    ~Equipe();
    Equipe(const Equipe&) = delete;
    Equipe& operator=(const Equipe&) = delete;

    int fils() const noexcept { return static_cast<int>(fils_.size()); }
    // Fait tache(moi, rang) pour chaque rang de 0 à n − 1, et revient quand toutes sont finies.
    void faire(Tache tache, void* moi, int n) noexcept [[clang::nonblocking]];
    // Le groupe de travail de la carte (un os_workgroup_t, ou nul), et la période de son rappel : les
    // fils y entrent à leur prochain réveil et prennent la priorité du son. Nul : ils en sortent.
    void rejoindre(void* groupe, double periode_s);

private:
    void tourner(int moi);

    struct Fil;
    std::vector<Fil*> fils_;
    // Le nombre de tâches (en haut) et la prochaine à prendre (en bas), publiés d'un seul coup.
    std::atomic<std::uint64_t> etat_{0};
    std::atomic<int> restantes_{0};
    std::atomic<Tache> tache_{nullptr};
    std::atomic<void*> moi_{nullptr};
    std::atomic<void*> groupe_{nullptr};
    std::atomic<double> periode_{0};
    std::atomic<std::uint32_t> version_groupe_{0};
    std::atomic<bool> fini_{false};
};

}  // namespace atelier
