// TakoTakt Atelier : le journal des messages, pour rejouer une panne (atelier-moteur --journal <fichier>).
//
// Une ligne par message reçu : la trame du moteur Atelier quand il arrive, celle quand il est fait (entre les
// deux, le fil du son a pu tourner : ses ordres sont coupés là), puis ses octets, tels que sur la prise. Un essai
// le relit et le rejoue sans l'app (essais/garde/rejouer.h). L'app ne le demande jamais : c'est une option du
// programme, pas un message.
#pragma once

#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

#include "protocole_gen.h"

namespace atelier::lien {

class Journal {
public:
    Journal() = default;
    ~Journal();
    Journal(const Journal&) = delete;
    Journal& operator=(const Journal&) = delete;

    bool ouvrir(const std::string& chemin);
    bool ouvert() const { return f_ != nullptr; }
    // Dans le fil des messages, une fois le message fait.
    void noter(const msg::Message& m, std::uint64_t arrive, std::uint64_t fait);
    // Une ligne de plus, pour qui lit : elle commence par « # ».
    void dire(const std::string& ligne);

private:
    std::FILE* f_ = nullptr;
    std::vector<std::uint8_t> octets_;
};

}  // namespace atelier::lien
