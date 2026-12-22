// TakoTakt Atelier : la prise du moteur. L'app s'y connecte, dit bonjour avec le secret que le
// moteur a reçu sur son entrée standard, puis parle le protocole (mac/contrats/messages.json).
//
// Une seule app à la fois. Le moteur s'arrête quand son entrée standard se ferme : c'est l'app qui
// la tient ouverte, et le système la ferme si l'app plante.
#pragma once

#include <cstdint>
#include <functional>
#include <string>
#include <vector>

#include "protocole_gen.h"

namespace atelier::lien {

class Serveur {
public:
    // Ce que le moteur fait d'un message, une fois le bonjour passé. « code » : celui de la trame ;
    // un message de code inconnu arrive en std::monostate.
    using Recu = std::function<void(const msg::Message& m, std::uint16_t code, Serveur& serveur)>;

    Serveur(std::string chemin, std::string secret, std::string version);
    ~Serveur();
    Serveur(const Serveur&) = delete;
    Serveur& operator=(const Serveur&) = delete;

    // Crée la prise et écoute. Rend faux et dit pourquoi si elle ne s'ouvre pas.
    bool ouvrir(std::string& pourquoi);
    // Sert jusqu'à au_revoir, un signal d'arrêt, ou la fermeture de « fd_vie » (l'entrée standard).
    void servir(int fd_vie, const Recu& recu);
    // Envoie un message à l'app, s'il y en a une.
    template <typename M>
    void envoyer(const M& m) {
        envoi_.clear();
        msg::coder(m, envoi_);
        ecrire();
    }

private:
    void accepter();
    void lire(const Recu& recu);
    void traiter(const std::vector<std::uint8_t>& corps, const Recu& recu);
    void ecrire();
    void lacher();

    std::string chemin_, secret_, version_;
    int ecoute_ = -1;
    int app_ = -1;
    bool liee_ = false;         // la prise est à nous : à retirer en partant
    bool saluee_ = false;       // l'app a dit bonjour avec le bon secret
    bool finie_ = false;
    msg::Decoupeur decoupeur_;
    std::vector<std::uint8_t> envoi_;
};

// Un signal d'arrêt (SIGTERM, SIGINT) fait finir servir() : à installer une fois, avant.
void installer_signaux();

}  // namespace atelier::lien
