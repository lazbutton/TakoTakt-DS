// TakoTakt Atelier : un fil avec la pile d'un programme (voir fil.h).
#include "embarque/fil.h"

#include <cstddef>
#include <utility>

namespace atelier::embarque {

namespace {
constexpr std::size_t PILE = 8u << 20;
}

std::unique_ptr<Fil> Fil::lancer(const char* nom, qos_class_t urgence, std::function<void()> quoi) {
    std::unique_ptr<Fil> f(new Fil);
    f->nom_ = nom;
    f->quoi_ = std::move(quoi);
    pthread_attr_t a;
    if (pthread_attr_init(&a) != 0) return nullptr;
    pthread_attr_setstacksize(&a, PILE);
    pthread_attr_set_qos_class_np(&a, urgence, 0);
    const int rate = pthread_create(&f->fil_, &a, tourner, f.get());
    pthread_attr_destroy(&a);
    if (rate != 0) f->fil_ = nullptr;
    return rate == 0 ? std::move(f) : nullptr;
}

Fil::~Fil() {
    if (fil_ != nullptr) pthread_join(fil_, nullptr);
}

void* Fil::tourner(void* moi) {
    const auto* f = static_cast<const Fil*>(moi);
    pthread_setname_np(f->nom_);
    f->quoi_();
    return nullptr;
}

}  // namespace atelier::embarque
