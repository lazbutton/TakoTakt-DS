// TakoTakt Atelier : les bras qui jouent une machine (piste.machine). Ce que le séquenceur, un clavier ou l'app leur
// fait jouer part en messages MIDI, au lieu d'aller à leurs voix.
//
// Dans le fil du son. Chaque message porte l'heure où on l'entendrait ici, comme l'horloge envoyée (direct.h) : les deux
// tombent ensemble. Le fil des ordres les porte au port de la piste (lien/claviers), et sait aussi ce qui y sonne.
//
// Aucune note ne reste tenue : ce qui est parti est noté ici, et finit dès que la piste se tait (coupée, sa scène ne la
// joue plus, arrêt, un autre morceau), change de canal ou n'est plus une machine. Une fin que la file n'a pas prise se
// redit au tour d'après.
//
// À une même place, dans cet ordre, à une demi-milliseconde l'un de l'autre : la fin de la note d'avant, les molettes
// que le pas verrouille, sa note. Un pas qui glisse : sa note d'abord, puis la fin de celle d'avant. C'est ce qu'attend
// une machine à une voix pour glisser de l'une à l'autre.
//
// Une molette (macro.valeur) part en contrôle (piste.cc1 à cc8) quand elle tourne : à la main, par un pas ou une scène qui la
// retient, et quand ils la rendent. Ouvrir un morceau n'en envoie aucun : le son de la machine reste celui qu'on lui a fait.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

#include "materiel/ancre.h"
#include "materiel/midi.h"
#include "noyau/bloc.h"
#include "noyau/evenement.h"
#include "noyau/outils.h"
#include "registre_gen.h"
#include "sequence/sequenceur.h"

namespace atelier::sequence {

// Un message, et la piste d'où il part.
struct VersUneMachine {
    std::uint8_t tranche = 0;
    materiel::MessageMidi message;
};

class Dehors {
public:
    // Le fil des ordres : ce que met le son d'une machine à revenir par l'entrée jusqu'à la sortie, en secondes ; 0 : on ne
    // l'entend pas ici.
    void revenir(double secondes) noexcept { revient_.store(secondes, std::memory_order_relaxed); }
    // La note General MIDI de chaque fût, pour un kit : celle que Claviers::fut_de relit.
    static constexpr std::array<std::uint8_t, FUTS> NOTES_DES_FUTS = {36, 38, 42, 46, 39, 45, 56, 51};

    // ---- Le fil des ordres.
    bool relever(VersUneMachine& v) noexcept { return partent_.tirer(v); }
    // Une molette est à cette valeur (de 0 à 100) : tournée à la main, ou celle d'un morceau qui se construit à côté, que
    // « morceau_neuf » donne d'un coup sans que rien n'en parte.
    void molette(int tranche, int rang, double valeur) noexcept;
    void molette_du_morceau(int tranche, int rang, double valeur) noexcept;
    void morceau_neuf() noexcept;
    static std::uint8_t sept_bits(double valeur) noexcept [[clang::nonblocking]];
    // La carte fermée, le fil du son arrêté : plus rien ne sonne dehors, on vient de le relâcher.
    void oublier() noexcept;

    // ---- Le fil du son : ce que ce tour fait jouer à ces pistes. Leurs voix n'en entendent rien.
    void tour(const Sequenceur& seq, std::uint64_t trame, const materiel::Ancre& ancre, double retard, FileEvenements& file) noexcept [[clang::nonblocking]];

private:
    std::atomic<double> revient_{0};
    // Les 128 notes, un bit chacune. (std::bitset lève une exception hors de ses bornes : il ne va pas au fil du son.)
    struct Notes {
        std::array<std::uint64_t, 2> bits{};
        bool operator[](std::uint8_t n) const noexcept [[clang::nonblocking]] { return (bits[n >> 6 & 1] >> (n & 63) & 1) != 0; }
        void mettre(std::uint8_t n, bool oui) noexcept [[clang::nonblocking]] {
            const std::uint64_t b = std::uint64_t{1} << (n & 63);
            std::uint64_t& ou = bits[n >> 6 & 1];
            ou = oui ? ou | b : ou & ~b;
        }
        bool une() const noexcept [[clang::nonblocking]] { return (bits[0] | bits[1]) != 0; }
    };
    static constexpr std::size_t MOLETTES = reg::nb::macros;
    static constexpr std::uint8_t AUCUNE = 255;
    using Molettes = std::array<std::uint8_t, MOLETTES>;
    static constexpr Molettes RIEN = {AUCUNE, AUCUNE, AUCUNE, AUCUNE, AUCUNE, AUCUNE, AUCUNE, AUCUNE};
    struct Piste {
        Notes sonnent;          // parties, pas encore finies
        Notes a_finir;          // celles dont la file n'a pas pris la fin
        std::uint8_t canal = 0; // celui où elles sonnent
        double derniere = 0;    // l'heure du dernier message, en secondes : rien ne part avant ce qui est déjà parti
        std::int64_t liee = -1; // la trame où une note vient de glisser
        bool jouait = false;
        // Ses molettes : où elles sont, où un pas ou une scène les retient, ce que la machine en sait, et celles à lui dire.
        Molettes la{}, retenues = RIEN, dites = RIEN;
        std::uint8_t a_dire = 0;
    };

    bool envoyer(int t, double s, std::uint8_t etat, std::uint8_t a, std::uint8_t b) noexcept [[clang::nonblocking]];
    void commencer(int t, double s, std::uint8_t canal, std::uint8_t note, double velocite) noexcept [[clang::nonblocking]];
    void finir(int t, double s, std::uint8_t note) noexcept [[clang::nonblocking]];
    void tout_finir(int t, double s) noexcept [[clang::nonblocking]];
    void suivre_les_molettes(std::uint16_t machines) noexcept [[clang::nonblocking]];
    void dire_les_molettes(int t, double s, const Morceau& m) noexcept [[clang::nonblocking]];
    void frapper(int t, double s, std::uint8_t canal, std::uint8_t note, double velocite) noexcept [[clang::nonblocking]];

    static constexpr double AVANT_S = 0.001;    // une fin, avant la note qui la suit
    static constexpr double LIEE_S = 0.0005;    // celle d'une note liée, après la note qui en glisse
    static constexpr double MOLETTE_S = 0.0005; // une molette que le pas retient, avant sa note
    static constexpr double FRAPPE_S = 0.030;   // ce que dure la note d'un fût

    File<VersUneMachine> partent_{2048};
    std::array<std::array<std::atomic<std::uint8_t>, MOLETTES>, TRANCHES> tournees_{};
    std::atomic<std::uint32_t> morceaux_{0};        // impair : un morceau neuf donne les siennes, rien ne s'y lit
    // Au fil des ordres.
    std::array<Molettes, TRANCHES> du_morceau_{};
    // Au fil du son.
    std::uint32_t morceau_vu_ = 0;
    std::array<Piste, TRANCHES> pistes_;
    const materiel::Ancre* ancre_ = nullptr;        // celle du tour
};

}  // namespace atelier::sequence
