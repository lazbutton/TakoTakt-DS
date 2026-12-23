// TakoTakt Atelier : la prise du moteur. L'app s'y connecte, dit bonjour avec le secret que le
// moteur a reçu sur son entrée standard, puis parle le protocole (mac/contrats/messages.json).
//
// Une seule app à la fois, celle qui a lancé ce moteur. Il s'arrête quand son entrée standard se ferme :
// c'est l'app qui la tient ouverte, et le système la ferme si l'app plante.
//
// Il n'attend jamais l'app : ce qu'elle ne lit pas assez vite reste dans une file, et ce qui n'a de
// sens que tout de suite (la position, les niveaux) se jette plutôt que de s'y ajouter.
#pragma once

#include <cstddef>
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
    // « ronde », si elle est donnée, est appelée après chaque réveil ; elle rend les millisecondes
    // d'ici la prochaine (négatif : seulement au prochain message).
    using Ronde = std::function<int()>;
    void servir(int fd_vie, const Recu& recu, const Ronde& ronde = {});
    // Appelle « lisible » quand ce descripteur a quelque chose à lire (ou se ferme). −1 : plus aucun.
    void surveiller(int fd, std::function<void()> lisible);
    // Le même, pour un autre descripteur (le MIDI) : les deux se surveillent ensemble.
    void surveiller_aussi(int fd, std::function<void()> lisible);
    // Une app est là, et elle a dit bonjour.
    bool app_la() const { return app_ >= 0 && saluee_; }
    // Envoie un message à l'app, s'il y en a une.
    template <typename M>
    void envoyer(const M& m) {
        if (temoin) {
            std::vector<std::uint8_t> trame;
            msg::coder(m, trame);
            temoin(trame);
        }
        if (app_ < 0) return;
        msg::coder(m, attente_);
        ecrire();
    }
    // Le même, jeté si l'app n'a pas encore lu ce qui précède. Rend vrai s'il est parti.
    template <typename M>
    bool envoyer_si_libre(const M& m) {
        if (!app_la() || !attente_.empty()) return false;
        envoyer(m);
        return true;
    }

    // Pour un essai sans app : chaque trame qui lui serait envoyée.
    std::function<void(const std::vector<std::uint8_t>& trame)> temoin;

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
    std::size_t avant_bonjour_ = 0;     // les octets reçus de qui ne l'a pas encore dit
    bool finie_ = false;
    msg::Decoupeur decoupeur_;
    std::vector<std::uint8_t> attente_;     // ce que l'app n'a pas encore pris
    int surveille_ = -1, surveille_aussi_ = -1;
    std::function<void()> lisible_, lisible_aussi_;
};

// Un signal d'arrêt (SIGTERM, SIGINT) fait finir servir() : à installer une fois, avant.
void installer_signaux();

}  // namespace atelier::lien
