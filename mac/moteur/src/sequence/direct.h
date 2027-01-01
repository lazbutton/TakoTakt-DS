// TakoTakt Atelier : ce qui arrive du dehors pendant que le séquenceur joue. Les notes d'un clavier, à
// l'échantillon ; une horloge MIDI à suivre ; et ce qui repart : la nôtre, et la place où chaque note est
// tombée, pour la capture.
//
// Tout porte l'heure du Mac. L'ancre (materiel/ancre.h) la change en trames du moteur :
//   - une note jouée à une heure sonne toujours le même temps après : un bloc de la carte et une
//     milliseconde. Moins, et elle dépendrait de l'endroit du bloc où elle est arrivée ;
//   - celle qui joue suit ce qu'elle entend : la note est rangée à la place du morceau qui sortait alors
//     des haut-parleurs ;
//   - l'horloge reçue se suit de même : l'impulsion et ce qu'on entend tombent ensemble. Le retard de la
//     carte se rattrape donc en avance, sauf au départ, que rien n'annonce : la première note vient en
//     retard, et le séquenceur la rattrape en pressant le pas (d'un quart au plus) sur un demi-temps.
//
// Trois fils : ceux qui donnent (recevoir, noter), celui du son (bloc, avancer), et celui des ordres pour
// le reste. Aucun n'attend l'autre.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

#include "materiel/ancre.h"
#include "materiel/midi.h"
#include "noyau/evenement.h"
#include "noyau/outils.h"
#include "sequence/dehors.h"
#include "sequence/sequenceur.h"
#include "sequence/suiveur.h"

namespace atelier::sequence {

// Ce qu'on joue ou ce qu'une autre machine commande, et quand (en tops de l'horloge de Mach ; 0 : tout de suite).
struct Recu {
    enum class Quoi : std::uint8_t {
        note,           // tranche, note, velocite (0 : relâchée)
        frappe,         // note : le fût ; velocite
        horloge,        // une impulsion
        depart,         // du début, à la prochaine impulsion
        reprise,        // d'où l'on était, ou de la place dite
        arret,
        place,          // place : en doubles croches ; pour la prochaine reprise
    };
    std::uint64_t heure = 0;
    Quoi quoi = Quoi::note;
    std::uint8_t tranche = 0, note = 0, velocite = 0;
    std::uint16_t place = 0;
};

// Une note jouée à la main, et où en était ce qu'on entendait.
struct NoteDite {
    std::uint8_t tranche = 0, note = 0, velocite = 0;
    bool midi = false;          // d'un clavier MIDI ; sinon, de l'app
    bool lecture = false;
    double pas = 0;             // en doubles croches depuis le début du morceau (Place::pas)
};

enum class Horloge : std::uint8_t {
    aucune,     // rien n'arrive (ou le morceau est en INT)
    recue,      // elle bat, à l'arrêt
    suivie,     // le séquenceur joue avec elle
};

class Direct {
public:
    // ---- Le fil qui reçoit (un à la fois : lien/claviers y veille).
    bool recevoir(const Recu& r) noexcept { return recus_.pousser(r); }

    // ---- Le fil des ordres.
    // Une note que l'app fait jouer elle-même : seule sa place compte.
    void noter(const Recu& r) noexcept { notees_.pousser(r); }
    bool relever(NoteDite& n) noexcept { return dites_.tirer(n); }
    // L'horloge envoyée, à porter à la sortie choisie. Rien n'y vient sans « envoyer ».
    bool relever(materiel::MessageMidi& m) noexcept { return a_envoyer_.tirer(m); }
    void envoyer(bool oui) noexcept { envoie_.store(oui, std::memory_order_relaxed); }
    bool envoie() const noexcept { return envoie_.load(std::memory_order_relaxed); }
    // Les bras qui jouent une machine (dehors.h) : leurs notes, à porter au port de chacun.
    Dehors& dehors() noexcept { return dehors_; }
    Horloge horloge() const noexcept { return etat_.load(std::memory_order_relaxed); }
    double tempo() const noexcept { return tempo_.load(std::memory_order_relaxed); }
    // La carte s'ouvre (son fil ne tourne pas encore) : sa fréquence, et les trames d'un événement à l'oreille : celles de la
    // carte, puis celles du moteur, qui changent en route (retarder).
    void repartir(double frequence, std::uint32_t carte, std::uint32_t moteur = 0) noexcept;
    // Carte fermée : ce qui était pour elle se perd.
    void oublier() noexcept;

    // ---- Le fil du son.
    // Ce que le moteur met désormais d'un événement à sa sortie (Meneur::retarder) : un effet qui regarde en avant, l'avance prise
    // pour une machine. L'horloge et les notes envoyées le suivent.
    void retarder(int trames) noexcept [[clang::nonblocking]] { retard_ = carte_ + trames; }
    void bloc(std::uint64_t heure, std::uint64_t trame, std::uint32_t n) noexcept [[clang::nonblocking]] {
        ancre_.bloc(heure, static_cast<double>(trame), n);
    }
    // Un tour du séquenceur, à partir de cette trame, coupé là où quelque chose arrive.
    void avancer(Sequenceur& seq, std::uint64_t trame, FileEvenements& file) noexcept [[clang::nonblocking]];

    // Ce que dure le chemin d'une note, en trames, et celles arrivées trop tard pour lui.
    double attente() const noexcept [[clang::nonblocking]] { return ancre_.plus_grand_bloc() + MARGE_S * ancre_.frequence(); }
    std::uint32_t tardives() const noexcept { return tardives_.load(std::memory_order_relaxed); }

private:
    // Ce qui attend sa trame.
    struct Prevu {
        std::int64_t trame = 0;
        Recu recu;
        std::int64_t impulsion = -1;    // un départ : l'impulsion du morceau où il tombe
    };
    // Où en était le morceau au début d'un tour. Pendant le décompte, « pas » est avant le départ.
    struct Passe {
        std::uint64_t trame = ~std::uint64_t{0};
        double pas = 0, par_trame = 0, depart = 0;
        bool lecture = false;
    };

    // La trame où tombe ce message, et celle qu'on entendait alors.
    std::int64_t quand_de(const Recu& r, std::uint64_t trame) const noexcept [[clang::nonblocking]];
    void prendre(Sequenceur& seq, std::uint64_t trame) noexcept [[clang::nonblocking]];
    void prevoir(const Prevu& p) noexcept [[clang::nonblocking]];
    void faire(Sequenceur& seq, const Prevu& p, std::uint64_t trame, FileEvenements& file, std::uint32_t quand) noexcept [[clang::nonblocking]];
    void dire(const Recu& r, bool midi, std::uint64_t trame) noexcept [[clang::nonblocking]];
    void battre(Sequenceur& seq, const Recu& r) noexcept [[clang::nonblocking]];
    void suivre(Sequenceur& seq, std::uint64_t trame) noexcept [[clang::nonblocking]];
    void emettre(const Sequenceur& seq, std::uint64_t trame) noexcept [[clang::nonblocking]];
    void emettre(double s, std::uint8_t etat, int place = -1) noexcept [[clang::nonblocking]];

    static constexpr double MARGE_S = 0.001;
    static constexpr double AVANCE_S = 0.040;       // l'horloge envoyée part d'avance : un fil des ordres occupé ne la retarde pas
    static constexpr int PREVUS = 256;
    static constexpr std::size_t PASSES = 2048;     // 1,4 s à 96 kHz : le retard d'un casque sans fil y tient

    File<Recu> recus_{1024}, notees_{256};
    File<NoteDite> dites_{512};
    File<materiel::MessageMidi> a_envoyer_{512};
    std::atomic<bool> envoie_{false};
    std::atomic<Horloge> etat_{Horloge::aucune};
    std::atomic<double> tempo_{0};
    std::atomic<std::uint32_t> tardives_{0};

    // Au fil du son.
    materiel::Ancre ancre_;
    double carte_ = 0, retard_ = 0;
    std::array<Prevu, PREVUS> prevus_;
    int nb_prevus_ = 0;
    std::array<Passe, PASSES> passes_;

    Dehors dehors_;

    Suiveur suiveur_;
    bool suit_ = false;
    std::int64_t decalage_ = 0;         // de l'impulsion reçue à celle du morceau
    std::int64_t depart_ = -1;          // demandé : l'impulsion du morceau qui tombe avec la prochaine reçue
    std::int64_t reprise_ = 0;          // d'où repart une reprise
    double tempo_dit_ = 0;

    std::uint32_t departs_ = 0;         // ceux que l'horloge envoyée a dits
    std::int64_t prochaine_ = 0;        // l'impulsion à envoyer
    double envoyee_ = 0;                // l'heure de la dernière chose envoyée
};

}  // namespace atelier::sequence
