// TakoTakt Atelier : un seul moteur à la fois dans une app. Le cœur de la DS n'a qu'un état par programme (ds/console.h) : un
// second l'arrêterait. L'app et le banc prennent la place, et la rendent.
#pragma once

#include <atomic>

namespace atelier::embarque {

inline constexpr const char* DEJA_UN = "An engine is already running in this app";

class UnSeul {
public:
    static bool prendre() { return !pris_.exchange(true); }
    static void rendre() { pris_.store(false); }

private:
    static inline std::atomic<bool> pris_{false};
};

}  // namespace atelier::embarque
