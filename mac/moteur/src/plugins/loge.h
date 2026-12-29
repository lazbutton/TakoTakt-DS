// TakoTakt Atelier : la loge d'un plugin. Un emplacement qui porte l'effet « plugin » en a une dès qu'il est posé, vide, et la
// piste que joue un synthé en plugin aussi (voix/plugin.h, S641) ; le
// fil des ordres y met un plugin, l'en change, le répare, sans que l'effet bouge de sa chaîne ni que ses réglages (le
// mélange, allumé) repartent de rien.
//
// Elle est à deux : l'effet (effets/plugin.h) ou le synthé, dans le fil du son, et le rangement (rangement.h), dans le fil des ordres.
// Une porte les départage : le fil du son essaie, et si l'autre est dedans il passe son tour sans attendre.
#pragma once

#include <array>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <memory>
#include <vector>

#include "noyau/bloc.h"
#include "noyau/boutons.h"

namespace atelier::plugins {

class Plugin;

// Un tour à la fois, toujours entier : un lot (de 1 à 16 trames) ferait quatre appels au moins au lieu d'un, et des plugins
// supportent mal des blocs qui changent de taille. C'est la plus petite taille qu'ils reçoivent dans les autres hôtes.
inline constexpr int TRAMES = TOUR;

// Ce que mènent les huit places pendant un bloc : quel bouton tient chacune, et ce qu'il vaut à chaque trame.
struct Menes {
    std::array<BoutonTenu, PLACES> boutons{};
    // Celui qu'une place vient de lâcher : ce qu'il vaut désormais, dit au plugin une fois.
    struct Lache {
        bool la = false;
        std::uint32_t bouton = 0;
        double valeur = 0;
    };
    std::array<Lache, PLACES> laches{};
    double valeurs[PLACES][TRAMES] = {};
    bool tenu(std::uint32_t bouton) const noexcept [[clang::nonblocking]] {
        for (const BoutonTenu& b : boutons)
            if (b.tient && b.bouton == bouton) return true;
        return false;
    }
    // Ce que tiennent les places à partir du prochain lot. « avant » : ce que valaient leurs réglages, sans rien qui les mène.
    // Un bouton lâché y reste.
    void tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]] {
        const std::array<BoutonTenu, PLACES> partants = boutons;
        boutons = p.boutons;
        for (std::size_t k = 0; k < PLACES; k++)
            if (partants[k].tient && !tenu(partants[k].bouton)) laches[k] = {true, partants[k].bouton, avant[k]};
    }
};

// Ce que joue un synthé pendant un bloc : ses notes, dans l'ordre de leurs trames, et les trois molettes (reg::molette) à chaque
// trame, la hauteur de −1 à 1, les autres de 0 à 1.
struct Jeu {
    struct Note {
        int trame = 0;
        std::uint8_t note = 0;
        bool part = false;                  // sinon elle finit
        double velocite = 0;                // de 0 à 1
        std::int32_t numero = 0;            // le même du début à la fin
    };
    // Bien plus qu'un tour n'en porte. Les dernières places sont aux fins de notes : aucune ne se perd.
    static constexpr int NOTES_MAX = 1024, FINS = 128;
    std::array<Note, NOTES_MAX> notes{};
    int nombre = 0;
    double molettes[3][TRAMES] = {};
    bool ajouter(const Note& n) noexcept [[clang::nonblocking]] {
        if (nombre >= (n.part ? NOTES_MAX - FINS : NOTES_MAX)) return false;
        int k = nombre++;
        for (; k > 0 && notes[static_cast<std::size_t>(k - 1)].trame > n.trame; k--) notes[static_cast<std::size_t>(k)] = notes[static_cast<std::size_t>(k - 1)];
        notes[static_cast<std::size_t>(k)] = n;
        return true;
    }
};

class Loge {
public:
    Loge();
    ~Loge();
    Loge(const Loge&) = delete;
    Loge& operator=(const Loge&) = delete;

    // ---- Le fil des ordres.
    // La fréquence et la manière de l'emplacement : celles du plugin aussi.
    void preparer(const Contexte& ctx);
    double frequence() const { return frequence_; }
    bool hors_ligne() const { return hors_ligne_; }
    // Met ce plugin à la place de celui qui y est (nul : plus aucun). Le son passe sans lui le temps d'un fondu.
    void installer(std::unique_ptr<Plugin> p);
    Plugin* plugin() const { return plugin_.get(); }
    // De temps en temps : répare un plugin qui a rendu autre chose que du son, le relance s'il le demande, lui fait prendre
    // les gestes que rien ne porte, rend ce qu'il montre. Vrai : le retard ou la présence ont changé.
    bool ronde();
    // Avant de lui donner un état : ce qu'on a tourné jusque-là passe d'abord. Un geste encore en attente se ferait sinon après,
    // et déferait l'annulation que l'app vient de demander.
    void porter_les_gestes();
    // Les places (noyau/boutons.h). Avant de lire son état : ce que valent leurs réglages est arrivé au plugin, sans ce qui les
    // mène. Quand il joue, le fil du son le lui porte ; sinon, c'est fait ici. « menees » : celles que mène un fil ou un pas,
    // un bit chacune ; celles-là n'y arrivent que s'il ne joue pas.
    void accorder(std::uint8_t menees);
    // Rien n'y passe depuis un moment : le plugin ne reçoit plus rien du fil du son. Et combien de blocs y sont passés.
    bool dort();
    std::uint32_t blocs() const { return blocs_.load(); }
    // De temps en temps, comme la ronde : les places qu'on a réglées pendant que rien ne joue.
    void porter_les_places(std::uint8_t menees);
    // Les places se taisent, le temps qu'un état leur donne leur valeur ; elles reprennent avec la prochaine (reparler).
    void taire_les_places() { taites_ = true; }
    void reparler() noexcept [[clang::nonblocking]] { taites_.store(false, std::memory_order_release); }
    // Il a recommencé trop souvent : le son passe sans lui, jusqu'à ce qu'on le repose.
    bool ecarte() const { return ecarte_; }
    // Le retard de l'emplacement : un bloc, et celui du plugin. Vide : aucun.
    int retard() const noexcept [[clang::nonblocking]] { return retard_.load(std::memory_order_relaxed); }

    // ---- Le fil du son.
    // Rien ne se traite ici : le son d'entrée passe tel quel.
    bool passe() const noexcept [[clang::nonblocking]] { return !ouverte_.load(std::memory_order_acquire); }
    // Un nombre qui change dès que ce qui est dedans repart de rien : l'emplacement le fait alors arriver comme un effet neuf.
    std::uint32_t vague() const noexcept [[clang::nonblocking]] { return vague_.load(std::memory_order_acquire); }
    double silence_s() const noexcept [[clang::nonblocking]] { return silence_s_.load(std::memory_order_relaxed); }
    // Un bloc. Sans plugin, ou s'il n'est pas là : du silence, que l'emplacement remplace par le son d'entrée. « jeu » : ce que
    // joue un synthé. Faux : rien n'est arrivé au plugin, ni son, ni notes.
    bool bloc(const Contexte& ctx, const double (&entree)[2][TRAMES], double (&sortie)[2][TRAMES], Menes& menes, const Jeu* jeu = nullptr) noexcept [[clang::nonblocking]];
    void vider() noexcept [[clang::nonblocking]];
    // L'emplacement a fini son fondu : il ne demandera plus rien avant que la loge ne rouvre.
    void s_endormir() noexcept [[clang::nonblocking]] { endormie_.store(true, std::memory_order_release); }

    // Les loges faites depuis la dernière fois dans ce fil, dans l'ordre, sauf celles qui ne servent déjà plus. L'effet se
    // construit dans la fabrique, qui ne connaît que sa sorte : c'est par ici que le rangement le retrouve.
    static std::vector<std::shared_ptr<Loge>> prendre_les_neuves();
    static std::shared_ptr<Loge> neuve();

private:
    enum Dedans : int { PERSONNE, LE_SON, LES_ORDRES };
    // Le fil des ordres est dedans, tant qu'elle vit.
    class Fermee {
    public:
        explicit Fermee(Loge& l);
        ~Fermee() { l_.porte_.store(PERSONNE, std::memory_order_release); }
        Fermee(const Fermee&) = delete;
        Fermee& operator=(const Fermee&) = delete;

    private:
        Loge& l_;
    };
    // Le fil du son est-il pris dans ce plugin depuis des secondes ? Il n'en reviendra pas, et rien ne peut l'en sortir.
    void veiller(bool tourne);
    // Le son se passe de lui, en fondu : à faire avant de lui couper la parole. Rend la main quand c'est fait.
    void s_effacer();
    // Ce qui est dedans a changé, la porte encore tenue ; puis, la porte rendue, le son y revient. Dans l'autre ordre, un fil
    // des ordres que le système suspend entre les deux ferait manquer au plugin les blocs de son arrivée.
    void ranger();
    void rouvrir() { ouverte_ = plugin_ != nullptr && !ecarte_; }
    bool entrer() noexcept [[clang::nonblocking]] {
        int personne = PERSONNE;
        return porte_.compare_exchange_strong(personne, LE_SON, std::memory_order_acquire);
    }
    void sortir() noexcept [[clang::nonblocking]] { porte_.store(PERSONNE, std::memory_order_release); }

    std::unique_ptr<Plugin> plugin_;            // à qui tient la porte
    double frequence_ = 48000;
    bool hors_ligne_ = false, ecarte_ = false;
    int fautes_ = 0;
    std::uint32_t blocs_vus_ = 0;
    int rondes_figees_ = 0;
    std::chrono::steady_clock::time_point fige_depuis_;
    std::uint32_t blocs_comptes_ = 0;
    std::chrono::steady_clock::time_point dernier_bloc_;

    std::atomic<int> porte_{PERSONNE};
    std::atomic<bool> ouverte_{false};          // il y a un plugin, et il va bien
    std::atomic<bool> endormie_{true};
    std::atomic<bool> malade_{false};           // il a rendu autre chose que du son : le fil des ordres le relancera
    std::atomic<bool> taites_{false};           // rien des places ne va au plugin
    std::atomic<int> retard_{0};
    std::atomic<std::uint32_t> vague_{0}, blocs_{0};
    std::atomic<double> silence_s_{0};
};

}  // namespace atelier::plugins
