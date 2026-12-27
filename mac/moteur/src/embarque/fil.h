// TakoTakt Atelier : un fil avec la pile d'un programme. Le fil des ordres et le rendu sont, sur le Mac, le fil principal
// d'atelier-moteur, qui a 8 Mo de pile ; un fil ordinaire en a seize fois moins.
#pragma once

#include <functional>
#include <memory>

#include <pthread.h>
#include <pthread/qos.h>

namespace atelier::embarque {

class Fil {
public:
    // Nul : le système n'en donne pas. « urgence » : sa part du processeur, après les fils du son (QOS_CLASS_…).
    static std::unique_ptr<Fil> lancer(const char* nom, qos_class_t urgence, std::function<void()> quoi);
    // Attend qu'il ait fini.
    ~Fil();
    Fil(const Fil&) = delete;
    Fil& operator=(const Fil&) = delete;

private:
    Fil() = default;
    static void* tourner(void* moi);
    const char* nom_ = "";
    std::function<void()> quoi_;
    pthread_t fil_{};
};

}  // namespace atelier::embarque
