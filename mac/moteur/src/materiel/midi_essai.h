// TakoTakt Atelier : de faux ports MIDI pour l'app entière à l'essai (S73) : le moteur que lance l'app joue avec des
// appareils écrits d'avance, menés par l'essai, sans qu'aucun vrai port ne s'ouvre.
//
//   atelier-moteur --prise <chemin> --sans-son --faux-midi <dossier>
//
// Une option du programme, comme --journal, que l'app ne donne jamais : dans un essai, son moteur est un script qui
// l'ajoute (app/essais/app/faux-ports.ts), et seule une app en mode d'essai prend un autre moteur que le sien. Et le
// programme la refuse sans --sans-son, qu'une app publiée ne donne pas non plus.
//
// Dans le dossier :
//   ports.txt   écrit par l'essai, une ligne par port : « e » (une entrée) ou « s » (une sortie), son identifiant, son
//               nom, séparés par des tabulations. Relu à l'ouverture, et quand l'essai dit « ports »
//   ordres      un tube fait par le moteur. L'essai y écrit une ligne par ordre : « ports », ou « joue », l'entrée et
//               les octets d'un message en hexadécimal. Lus d'un fil à lui, comme de celui de Core MIDI
//   dit.txt     écrit par le moteur, à la suite, une ligne par fait : « ouvert » ; « joue » et « envoi », la trame du
//               moteur, l'heure du Mac (en µs), le port, les octets ; « perdu », un envoi vers un port qui n'est pas là.
//               Un message daté dit encore de combien il part avant son heure (en µs ; négatif : en retard)
//
// Les trames disent où en était le morceau, l'heure combien de temps a passé : sur une machine chargée, la sortie muette
// saute des blocs, et ses trames comptent alors moins que l'heure.
#pragma once

#include <cstdint>
#include <cstdio>
#include <functional>
#include <map>
#include <mutex>
#include <span>
#include <string>
#include <thread>
#include <utility>
#include <vector>

#include "materiel/midi.h"

namespace atelier::materiel {

class MidiDEssai final : public Midi {
public:
    explicit MidiDEssai(std::string dossier) : dossier_(std::move(dossier)) {}
    ~MidiDEssai() override;
    MidiDEssai(const MidiDEssai&) = delete;
    MidiDEssai& operator=(const MidiDEssai&) = delete;

    // Où en est le moteur : à donner avant que rien ne s'ouvre.
    std::function<std::uint64_t()> trame = [] { return std::uint64_t{0}; };

    // L'heure du Mac, celle qui date les messages MIDI, en microsecondes.
    static std::uint64_t heure();

    bool ouvrir(Reception& reception) override;
    std::vector<PortMidi> entrees() override;
    std::vector<PortMidi> sorties() override;
    bool brancher(const std::string& id, int entree) override;
    void debrancher(const std::string& id) override;
    void envoyer(const std::string& sortie, const MessageMidi& m) override;
    void envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) override;

private:
    void lire_les_ports();
    void ecouter();
    void obeir(const std::string& ligne);
    void jouer(const std::string& id, const std::vector<std::uint8_t>& octets);
    void porter(const std::string& sortie, std::span<const std::uint8_t> octets, long long avance);
    void dire(const char* quoi, const std::string& port, std::span<const std::uint8_t> octets, long long avance = 0);

    std::string dossier_;
    Reception* reception_ = nullptr;
    int ordres_ = -1;
    int fin_[2] = {-1, -1};
    std::thread fil_;

    std::mutex verrou_;
    // Sous le verrou.
    std::vector<PortMidi> entrees_, sorties_;
    std::map<std::string, int> branchees_;
    std::FILE* dit_ = nullptr;
};

}  // namespace atelier::materiel
