// TakoTakt Atelier : un paquet .vst3 chargé dans ce processus. Charger, c'est exécuter le code d'un autre : seuls le font
// le moteur pour un plugin qu'on a posé, et le programme à part qui le fait se présenter (recherche.h).
#pragma once

#include <memory>
#include <string>
#include <vector>

#include "plugins/liste.h"
#include "plugins/vst3.h"

namespace atelier::plugins {

class Module {
public:
    // Le paquet de ce chemin, chargé s'il ne l'est pas encore ; nul, et pourquoi (en anglais, pour l'écran). Un paquet
    // chargé le reste jusqu'à la fin du programme : beaucoup de plugins plantent quand on les décharge, et le reprendre est
    // gratuit. Au fil principal.
    static Module* prendre(const std::string& chemin, std::string& pourquoi);

    // Les effets qu'il porte, tels qu'il les présente.
    std::vector<Trouve> presenter() const;
    // Un objet de cette classe, ou nul.
    template <typename I>
    IPtr<I> creer(const Steinberg::TUID classe) const {
        void* p = nullptr;
        if (fabrique_->createInstance(classe, I::iid, &p) != Steinberg::kResultOk || p == nullptr) return nullptr;
        return Steinberg::owned(static_cast<I*>(p));
    }

private:
    explicit Module(std::string chemin) : chemin_(std::move(chemin)) {}
    bool charger(std::string& pourquoi);

    std::string chemin_;
    IPtr<Steinberg::IPluginFactory> fabrique_;
};

}  // namespace atelier::plugins
