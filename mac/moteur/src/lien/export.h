// TakoTakt Atelier : l'export d'un WAV demandé par l'app, dans un processus à part.
//
// Le cœur de la DS n'a qu'un état par processus, et celui du moteur joue peut-être : l'export lance
// atelier-moteur --rendre, lui donne le projet sur son entrée, et lit son avance. Le fichier est donc
// celui de --rendre, octet pour octet, et la musique ne s'arrête pas pendant qu'il se fait.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

#include <sys/types.h>

namespace atelier::lien {

struct Demande {
    std::string vers;               // un fichier, ou un dossier pour les pistes séparées
    bool pistes = false;
    bool flottant = false;          // 32 bits flottants plutôt que 24 bits
    std::uint32_t frequence = 48000;
    int mesures = 0;                // 0 : un tour du morceau
};

class Export {
public:
    ~Export() { abandonner(); }

    bool en_cours() const { return pid_ > 0; }
    bool lancer(const std::vector<std::uint8_t>& sds, const Demande& demande, std::string& pourquoi);
    // Ce que dit l'autre processus : à surveiller, puis lire() quand il y a quelque chose.
    int fd() const { return dit_; }

    struct Etat {
        double part = 0;            // de 0 à 1
        bool fini = false, bon = false;
        std::string texte;          // pourquoi, s'il a échoué
    };
    Etat lire();
    void abandonner();
    const std::string& vers() const { return vers_; }

private:
    pid_t pid_ = -1;
    int dit_ = -1;
    double part_ = 0;
    std::string recu_, vers_;
};

}  // namespace atelier::lien
