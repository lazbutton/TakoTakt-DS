// TakoTakt Atelier : le moteur Atelier. Huit tranches (cinq pistes, deux retours, le général), 32 voix
// à partager, une équipe de fils, et de quoi tout changer sans que le fil du son attende.
//
// Deux sortes de fils lui parlent, et jamais par les mêmes méthodes :
//   - le fil des ordres (un seul : celui de la prise, ou un essai) : regler(), poser_effet(), note()…
//     Rien de ce qu'il fait ne bloque le son : un ordre part dans une file, que le fil du son lit au
//     début de chaque tour. Ce qu'il faut allouer (un effet, un plan de modulation, un projet entier)
//     l'est ici, et ce que le fil du son n'emploie plus revient ici pour être libéré (ramasser()).
//   - le fil du son : rendre(), ou ajouter() pour la carte. Sans équipe (hors ligne), tout se calcule
//     dans le fil qui appelle, et le son est le même, au bit près.
//
// Un tour (64 trames), dans l'ordre : les ordres ; les voix éteintes rendues ; les événements du
// meneur (le séquenceur) et du clavier, donnés aux pistes ; les cinq pistes, chacune dans son fil ;
// puis, dans le fil du son, les deux retours, le général, le mélange.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>

#include "noyau/equipe.h"
#include "noyau/evenement.h"
#include "noyau/grille.h"
#include "noyau/outils.h"
#include "noyau/tranche.h"
#include "voix/synthe.h"

namespace atelier {

// Ce qui fait jouer : le séquenceur (sequence/meneur.h). Appelé à chaque tour, dans le fil du son : d'abord
// voir_les_ordres, puis le moteur prend les siens, puis faire_les_ordres et tour.
class Meneur {
public:
    virtual ~Meneur() = default;
    // Met dans « file » les événements des TOUR trames qui viennent (quand : de 0 à TOUR − 1, triés), et
    // dit dans « ctx » où en est le morceau : tempo, lecture, noires.
    virtual void tour(Contexte& ctx, FileEvenements& file) noexcept [[clang::nonblocking]] = 0;
    // Le meneur et le moteur ont chacun leur file d'ordres. Un ordre donné au moteur, puis un au meneur
    // (un projet, puis « lire ») : le second ne doit pas se faire sans le premier. Le meneur note donc les
    // ordres venus jusqu'ici avant que le moteur ne lise les siens, et ne fait que ceux-là. Il ne les
    // fait pas du tout tant qu'un projet attend de prendre la place : ils sont pour lui.
    virtual void voir_les_ordres() noexcept [[clang::nonblocking]] {}
    virtual void faire_les_ordres() noexcept [[clang::nonblocking]] {}
    // Les pistes que le séquenceur laisse jouer, une par bit. Une scène peut rétablir une piste coupée :
    // sa tranche ne la fait plus taire.
    virtual std::uint32_t jouent() const noexcept [[clang::nonblocking]] { return 0; }
    // Le rang du projet qui joue (PourLaDS::projet).
    virtual std::uint32_t projet() const noexcept [[clang::nonblocking]] { return 0; }
};

// Ce que la console DS doit faire, et la trame du moteur où cela tombe : les notes et les frappes d'une
// piste de son côté, les scènes, et les arrêts (tranche : la piste qui se tait, elle passe à l'Atelier ;
// TOUT : la lecture s'arrête).
struct PourLaDS {
    static constexpr std::uint8_t TOUT = 255;
    std::uint64_t trame = 0;
    std::uint32_t projet = 0;       // Meneur::projet, quand cela a été décidé
    Evenement evenement;
};

// Ce qu'on entend, relevé toutes les dix millisecondes environ.
struct Releve {
    std::uint64_t trame = 0;                        // la trame du moteur où finit ce relevé
    std::array<mixage::Niveaux, TRANCHES> tranches;
    std::array<double, FUTS> futs{};                // la crête de chaque fût
    std::array<std::uint8_t, PISTES> voix{};        // les voix de chaque piste (la batterie : ses fûts qui sonnent)
    std::uint8_t voix_total = 0;                    // celles des quatre pistes d'instrument, sur 32
    bool repos = true;                              // plus rien ne sonne
};

struct OptionsAtelier {
    double frequence = 48000;
    int fils = 0;                   // ceux de l'équipe ; 0 : tout dans le fil qui appelle
    std::uint64_t graine = 1;
};

class Atelier {
public:
    explicit Atelier(const OptionsAtelier& options);
    ~Atelier();
    Atelier(const Atelier&) = delete;
    Atelier& operator=(const Atelier&) = delete;

    const Contexte& contexte() const noexcept { return ctx_; }
    Equipe& equipe() noexcept { return *equipe_; }

    // ---- Le fil des ordres.
    enum class Suite : std::uint8_t {
        fait,           // pris
        inconnu,        // un réglage ou un effet que le moteur ne connaît pas : « ignore »
        hors_portee,    // une tranche ou un rang hors de la portée du réglage : « erreur »
        pas_pour_lui,   // un réglage connu, que le moteur Atelier ne joue pas (un pas, un accord : le séquenceur)
        plein           // la file des ordres est pleine : l'ordre est perdu (le fil du son ne tourne pas ?)
    };
    // Un réglage, dans son unité ; il est borné ici.
    Suite regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
    // Pose l'effet de cette sorte dans un emplacement, à ses valeurs par défaut (0 : le retire).
    Suite poser_effet(std::uint8_t tranche, std::uint8_t emplacement, std::uint8_t sorte);
    Suite deplacer_effet(std::uint8_t tranche, std::uint8_t de, std::uint8_t vers);
    // Pose un fil à cette place de la table de la piste (source 255 : le retire).
    Suite poser_fil(std::uint8_t tranche, std::uint16_t place, std::uint8_t source, std::uint16_t cible_rang, std::uint16_t cible_id);
    Suite molette(std::uint8_t tranche, std::uint8_t quoi, double valeur);
    // Le dessin à la main d'un LFO d'une piste (0 à 3) ; sans aucun point, il n'en a plus.
    Suite dessiner(std::uint8_t tranche, std::uint8_t lfo, const Dessin::Point* points, int nombre);
    // Un événement à jouer au prochain tour (une note du clavier, une frappe d'un pad).
    Suite jouer(const Evenement& e);
    // Un projet entier : entre les deux, tout ce qui est réglé, posé, branché va à un projet construit à
    // côté, parti des valeurs par défaut ; à la fin, il prend la place de celui qui joue (le son d'avant
    // s'éteint en 3 ms).
    void projet_debut();
    void projet_fin();
    // Libère ce que le fil du son n'emploie plus. À appeler de temps en temps.
    void ramasser();
    // Les relevés depuis la dernière fois.
    bool relever(Releve& r) noexcept { return releves_.tirer(r); }
    // Le séquenceur. À brancher avant que le son tourne.
    void mener(Meneur* meneur) noexcept { meneur_ = meneur; }
    // Ce que la console DS doit faire. À lire après chaque rendu.
    File<PourLaDS>& vers_la_ds() noexcept { return vers_la_ds_; }
    // La piste est du côté DS (piste.cote) : ses notes vont à la console.
    bool cote_ds(std::uint8_t piste) const noexcept { return piste < PISTES && (chantier_ != nullptr ? miroir_chantier_ : miroir_).cote_ds[piste]; }
    // La carte a changé de fréquence : tout est préparé à nouveau, les réglages restent. À appeler quand
    // le fil du son ne tourne pas ; ce qui sonnait se tait.
    void frequence(double f);
    // Le fil du son ne tourne pas : ce qui attendait qu'il le lise se fait ici, dans le fil des ordres.
    // Sans cela, la file se remplirait tant que la carte est fermée.
    void a_l_arret();
    // Pour le banc seulement, sans équipe et quand le son ne tourne pas : les nombres dénormaux ne sont
    // plus coupés, pour voir si un module en fabrique.
    void garder_les_denormaux(bool oui) noexcept { ctx_.denormaux_gardes = oui; }
    // La sorte de l'effet posé dans un emplacement (0 : vide), vue du fil des ordres.
    std::uint8_t sorte(std::uint8_t tranche, std::uint8_t emplacement) const noexcept;
    // Le retard du moteur, des notes à sa sortie, en trames (sans les effets posés).
    int retard() const noexcept;

    // ---- Le fil du son.
    // Rend n trames, de −1 à 1.
    void rendre(double* gauche, double* droite, std::size_t n) noexcept [[clang::nonblocking]];
    // Pour la carte : n trames entrelacées, où est déjà le son de la console DS. Elles entrent dans le
    // général avec les pistes de l'Atelier, et en ressortent. Dès qu'un bloc n'est pas un multiple de 64
    // trames, le son sort 64 trames plus tard.
    void ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]];
    // Les trames rendues depuis le début, et les événements perdus (une file pleine).
    std::uint64_t trames() const noexcept [[clang::nonblocking]] { return trame_publiee_.load(std::memory_order_relaxed); }
    std::uint32_t perdus() const noexcept { return perdus_.load(std::memory_order_relaxed); }
    // Les trames qu'ajouter() a reçues et pas encore calculées (moins de 64).
    int entrees_en_attente() const noexcept [[clang::nonblocking]] { return decale_ ? nb_entree_ : 0; }

private:
    // Les huit tranches d'un projet, et ce que le fil des ordres en sait.
    struct Montage {
        std::unique_ptr<Tranche> tranches[TRANCHES];
        double tempo = 120;
    };
    struct Miroir {
        FilPose fils[PISTES][FILS];
        std::uint8_t sortes[TRANCHES][EMPLACEMENTS] = {};
        bool cote_ds[PISTES] = {};
    };
    struct Commande {
        enum class Quoi : std::uint8_t { reglage, fil, effet, deplacer, plan, molette, evenement, montage, dessin };
        Quoi quoi = Quoi::reglage;
        std::uint8_t tranche = 0;
        std::uint8_t a = 0, b = 0;
        std::uint16_t rang = 0, id = 0;
        double valeur = 0;
        void* objet = nullptr;
        Evenement evenement;
    };
    struct Dechet {
        enum class Quoi : std::uint8_t { effet, plan, montage, dessin };
        Quoi quoi = Quoi::effet;
        void* objet = nullptr;
    };

    static constexpr int DECHETS_MAX = 8;
    static constexpr int CLAVIER_MAX = 64;

    Montage* monter();
    // Fait ce que dit un ordre, sur le projet qui joue (dans le fil du son) ou sur celui qui se construit
    // à côté (dans le fil des ordres). Ce qui ne sert plus est rendu dans « rendus », jamais libéré ici.
    void appliquer(Montage& m, const Commande& c, bool a_cote, Dechet* rendus, int& nb) noexcept [[clang::nonblocking]];
    Suite ordonner(const Commande& c);
    void replanifier(std::uint8_t tranche);
    static void liberer(const Dechet& d);
    void jeter(const Dechet& d) noexcept [[clang::nonblocking]];
    void servir() noexcept [[clang::nonblocking]];
    void changer_de_projet() noexcept [[clang::nonblocking]];
    void a_la_ds(std::uint32_t quand, const Evenement& e) noexcept [[clang::nonblocking]];
    void tour(const double* entree_g, const double* entree_d, double* sortie_g, double* sortie_d) noexcept [[clang::nonblocking]];
    static void rendre_piste(void* moi, int rang) noexcept [[clang::nonblocking]];
    void noter() noexcept [[clang::nonblocking]];

    Contexte ctx_;
    std::unique_ptr<Equipe> equipe_;
    voix::Reserve reserve_;
    Meneur* meneur_ = nullptr;

    // Au fil des ordres.
    Miroir miroir_, miroir_chantier_;
    Montage* chantier_ = nullptr;

    // Entre les fils.
    File<Commande> commandes_{4096};
    File<Dechet> poubelle_{4096};
    File<Releve> releves_{256};
    File<PourLaDS> vers_la_ds_{1024};
    std::atomic<std::uint64_t> trame_publiee_{0};
    std::atomic<std::uint32_t> perdus_{0};

    // Au fil du son.
    Montage* montage_ = nullptr;
    Montage* montage_suivant_ = nullptr;
    double fondu_ = 1, pas_fondu_ = 0;      // le son du projet d'avant s'éteint, celui du nouveau arrive
    Ecoutes ecoutes_;
    bool entendues_[PISTES] = {true, true, true, true, true};
    bool cote_ds_[PISTES] = {};
    static constexpr int EVENEMENTS_MAX = 512;
    Evenement evenements_[EVENEMENTS_MAX];
    Evenement du_clavier_[CLAVIER_MAX];
    int nb_clavier_ = 0;
    int p_muet_, p_solo_, p_cote_;
    Releve releve_;
    int tours_releve_ = 0;
    // Entre le bloc de la carte et les tours. rendre() : ce qui reste du dernier tour. ajouter() : quand
    // un bloc ne tombe pas sur un tour, ce qui est entré et pas encore calculé, et le tour d'avant qui sort.
    double entree_[2][TOUR] = {};
    double sortie_[2][TOUR] = {};
    int nb_entree_ = 0, nb_sortie_ = 0;
    bool decale_ = false;
};

}  // namespace atelier
