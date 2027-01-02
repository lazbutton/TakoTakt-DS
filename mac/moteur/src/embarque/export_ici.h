// TakoTakt Atelier : l'export dans le même programme, pour l'app d'un téléphone, qui n'en lance pas d'autre. Un second moteur
// rend le morceau dans un fil à lui, sans hâte, avec le calcul le plus fin : ce que fait « atelier-moteur --rendre », et le
// même fichier, octet pour octet.
//
// Le premier joue pendant ce temps, sauf si le morceau a une piste du côté de la DS : le cœur de la DS n'a qu'un état par
// programme, donc Moteur arrête la musique et prête sa console (Demande::console).
#pragma once

#include <atomic>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

#include "embarque/fil.h"
#include "lien/export.h"

namespace atelier::embarque {

class ExportIci final : public lien::Export {
public:
    ~ExportIci() override { arreter(); }
    bool ici() const override { return true; }
    bool en_cours() const override { return fil_ != nullptr; }
    bool lancer(std::vector<std::uint8_t> projet, const lien::Demande& demande, std::string& pourquoi) override;
    int fd() const override { return dit_[0]; }
    Etat lire() override;
    void abandonner() override { arreter(); }

private:
    void rendre(const std::vector<std::uint8_t>& projet, const lien::Demande& d);
    void arreter();
    void finir();

    std::unique_ptr<Fil> fil_;
    int dit_[2] = {-1, -1};                 // un octet à chaque centième, et un à la fin : de quoi réveiller qui le suit
    std::atomic<double> part_{0};
    std::atomic<bool> arrete_{false}, fini_{false};
    // Au fil du rendu, puis à celui qui l'a attendu.
    bool bon_ = false;
    std::string pourquoi_;
    std::vector<outils::FichierMesure> mesures_;
};

}  // namespace atelier::embarque
