// TakoTakt Atelier : l'export d'un WAV demandé par l'app, dans un processus à part.
//
// Le cœur de la DS n'a qu'un état par processus, et celui du moteur joue peut-être : l'export lance
// atelier-moteur --rendre --messages, lui redit tout le projet sur son entrée (lien/projet.h), et lit son
// avance. La musique ne s'arrête pas pendant qu'il se fait.
#pragma once

#include <cstdint>
#include <string>
#include <thread>
#include <vector>

#include <sys/types.h>

namespace atelier::lien {

struct Demande {
    std::string vers;               // un fichier, ou un dossier pour les pistes séparées
    bool pistes = false;
    bool flottant = false;          // 32 bits flottants plutôt que 24 bits
    std::uint32_t frequence = 48000;
    int mesures = 0;                // 0 : un tour du morceau
    bool deroule = false;           // le morceau entier, scène après scène, plutôt que ces mesures
};

class Export {
public:
    ~Export() { abandonner(); }

    bool en_cours() const { return pid_ > 0; }
    // « projet » : ses trames, de projet_debut à projet_fin.
    bool lancer(std::vector<std::uint8_t> projet, const Demande& demande, std::string& pourquoi);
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
    std::thread ecrit_;             // donne le projet, plus grand que ne le garde un tuyau, sans faire attendre personne
    int dit_ = -1;
    double part_ = 0;
    std::string recu_, vers_;
};

}  // namespace atelier::lien
