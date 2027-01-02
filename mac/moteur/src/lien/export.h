// TakoTakt Atelier : l'export d'un WAV demandé par l'app, pendant que le moteur continue. Deux façons :
//
//   - dans un processus à part (ExportAPart, ici) : celle du Mac. Le cœur de la DS n'a qu'un état par processus, et celui du
//     moteur joue peut-être : l'export lance atelier-moteur --rendre --messages, lui redit tout le projet sur son entrée
//     (lien/projet.h), et lit son avance. La musique ne s'arrête pas pendant qu'il se fait.
//   - dans le même programme (embarque/export_ici.h) : un téléphone n'en lance pas d'autre.
#pragma once

#include <cstdint>
#include <string>
#include <thread>
#include <vector>

#include <sys/types.h>

#include "outils/rendre.h"

namespace atelier::ds {
class ConsoleDS;
}

namespace atelier::lien {

struct Demande {
    std::string vers;               // un fichier, ou un dossier pour les pistes séparées
    bool pistes = false;
    int bits = 24;                  // 24, 16, ou 32 (flottants)
    std::uint32_t frequence = 48000;
    int mesures = 0;                // 0 : un tour du morceau
    bool deroule = false;           // le morceau entier, scène après scène, plutôt que ces mesures
    int depuis = 0;                 // d'où se compte la boucle, et si elle tourne sur son cycle (outils::Rendu)
    bool tenue = false;
    ds::ConsoleDS* console = nullptr;       // celle du moteur, prêtée à un export du même programme
};

// La même, pour qui rend.
inline outils::Rendu rendu_de(const Demande& d) {
    outils::Rendu quoi;
    quoi.frequence = d.frequence;
    quoi.format = d.bits == 16 ? outils::FormatWav::entier16 : (d.bits == 24 ? outils::FormatWav::entier24 : outils::FormatWav::flottant32);
    quoi.mesures = d.deroule ? 0 : d.mesures;
    quoi.deroule = d.deroule;
    quoi.depuis = d.deroule ? 0 : d.depuis;
    quoi.tenue = d.tenue && !d.deroule;
    quoi.pistes = d.pistes;
    return quoi;
}

// Une impression (PRINT, S642) : un bras rendu en boucles (impression/imprimer.h).
struct AImprimer {
    std::string vers;
    std::uint8_t tranche = 0;
    std::uint16_t variations = 0;       // un bit par variation
    std::uint32_t impulsions = 0;
};

class Export {
public:
    Export() = default;
    virtual ~Export() = default;
    Export(const Export&) = delete;
    Export& operator=(const Export&) = delete;

    // Il se fait dans ce programme : un morceau qui a une piste du côté de la DS y prend la console du moteur.
    virtual bool ici() const = 0;
    virtual bool en_cours() const = 0;
    // « projet » : ses trames, de projet_debut à projet_fin.
    virtual bool lancer(std::vector<std::uint8_t> projet, const Demande& demande, std::string& pourquoi) = 0;
    // De même, une impression : il n'y a qu'un rendu à la fois. Un téléphone n'imprime pas, il n'a pas de plugin.
    virtual bool imprimer(std::vector<std::uint8_t>, const AImprimer&, std::string& pourquoi) {
        pourquoi = "this device cannot print";
        return false;
    }
    // De quoi le suivre : à surveiller, puis lire() quand il y a quelque chose.
    virtual int fd() const = 0;

    struct Etat {
        double part = 0;            // de 0 à 1
        bool fini = false, bon = false;
        std::string texte;          // pourquoi, s'il a échoué
        std::vector<outils::FichierMesure> mesures;     // fini et bon : chaque fichier écrit
    };
    virtual Etat lire() = 0;
    // Au retour, il ne se fait plus, et n'a rien laissé.
    virtual void abandonner() = 0;
    const std::string& vers() const { return vers_; }

protected:
    // Ce qui l'empêcherait de partir, le même des deux façons ; vide : rien.
    std::string refus(const std::string& vers) const;
    std::string vers_;
};

inline std::string Export::refus(const std::string& vers) const {
    if (en_cours()) return "un export est déjà en cours";
    // Un chemin relatif le serait au dossier du moteur, que l'app ne connaît pas.
    if (vers.empty() || vers[0] != '/') return "le chemin de l'export doit être entier";
    return {};
}

class ExportAPart final : public Export {
public:
    ~ExportAPart() override { arreter(); }
    bool ici() const override { return false; }
    bool en_cours() const override { return pid_ > 0; }
    bool lancer(std::vector<std::uint8_t> projet, const Demande& demande, std::string& pourquoi) override;
    bool imprimer(std::vector<std::uint8_t> projet, const AImprimer& d, std::string& pourquoi) override;
    int fd() const override { return dit_; }
    Etat lire() override;
    void abandonner() override { arreter(); }

private:
    // Lance ce programme avec ces mots, et lui donne le projet sur son entrée.
    bool partir(std::vector<std::uint8_t> projet, const std::string& vers, std::vector<std::string> mots, std::string& pourquoi);
    void arreter();
    pid_t pid_ = -1;
    std::thread ecrit_;             // donne le projet, plus grand que ne le garde un tuyau, sans faire attendre personne
    int dit_ = -1;
    double part_ = 0;
    std::vector<outils::FichierMesure> mesures_;
    std::string recu_;
};

}  // namespace atelier::lien
