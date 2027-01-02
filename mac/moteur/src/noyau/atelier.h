// TakoTakt Atelier : le moteur Atelier. Onze tranches (huit pistes, deux retours, le général), 32 voix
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
// meneur (le séquenceur) et du clavier, donnés aux pistes ; les huit pistes, réparties entre les fils ;
// puis, dans le fil du son, les deux retours, le général, le mélange.
//
// Tout ce qui part ensemble s'entend ensemble (aligner) : une piste attend celle qui retarde le plus, et les
// deux côtés s'attendent l'un l'autre. La console DS calcule d'avance et sonne bien après l'instant décidé :
// ce que le séquenceur fait jouer du côté Atelier attend alors son tour. Une note du clavier, elle, part tout
// de suite.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>

#include "live/filet.h"
#include "live/reperes.h"
#include "impression/lecteur.h"
#include "live/live.h"
#include "mixage/fondu.h"
#include "noyau/clics.h"
#include "noyau/equipe.h"
#include "noyau/evenement.h"
#include "noyau/grille.h"
#include "noyau/outils.h"
#include "noyau/tranche.h"
#include "voix/machine.h"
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
    // fait pas du tout tant qu'un projet attend de prendre la place (ils sont pour lui), ni tant qu'un ordre du moteur
    // attend son tour (Atelier::servir).
    virtual void voir_les_ordres() noexcept [[clang::nonblocking]] {}
    virtual void faire_les_ordres() noexcept [[clang::nonblocking]] {}
    // Les cibles que le séquenceur laisse jouer, une par bit (cible_de_piste). Une scène peut rétablir une piste coupée :
    // sa tranche ne la fait plus taire.
    virtual std::uint32_t jouent() const noexcept [[clang::nonblocking]] { return 0; }
    // Les pistes (leurs cibles) qu'un geste du live fait entendre quoi qu'il arrive, même coupées, même quand une autre est écoutée seule.
    virtual std::uint32_t forcent() const noexcept [[clang::nonblocking]] { return 0; }
    // Celles qu'un geste du live fait taire (Break) : une machine branchée, qui n'attend pas de note, le demande.
    virtual std::uint32_t taisent() const noexcept [[clang::nonblocking]] { return 0; }
    // Ce que met désormais ce qu'il décide à sortir du moteur, en trames (Alignement::total). À chaque tour.
    virtual void retarder(int) noexcept [[clang::nonblocking]] {}
    // Le rang du projet qui joue (PourLaDS::projet).
    virtual std::uint32_t projet() const noexcept [[clang::nonblocking]] { return 0; }
    // Une piste est du côté de la console DS : il lui faut aussi le début de chaque double croche (Sorte::Pas).
    virtual void dire_les_pas(bool) noexcept [[clang::nonblocking]] {}
};

// Ce qui arrive du dehors (materiel/entree.h), pour les pistes que joue une machine branchée (piste.entree).
class Dehors {
public:
    virtual ~Dehors() = default;
    // Écrit les n trames qui suivent, à la fréquence de la carte ; du silence exact quand rien n'arrive.
    virtual void lire(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] = 0;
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
    std::array<double, FUTS> futs{};                // la crête de chaque fût de la batterie
    std::uint16_t kits = 0;                         // les autres pistes qui sont des kits, une par bit (leur tranche)
    std::array<std::array<float, FUTS>, TRANCHES> futs_des_kits{};      // et la crête de leurs fûts
    std::array<std::uint8_t, TRANCHES> voix{};      // les voix de chaque piste (un kit : ses fûts qui sonnent)
    std::uint8_t voix_total = 0;                    // celles des instruments, sur 32 : un kit n'en prend pas
    bool repos = true;                              // plus rien ne sonne
    bool console = true;                            // le son de la console DS va au général (non : un retour, une piste de plus écoutés seuls)
    // De combien baissent les effets de dynamique, au plus fort, en dB ; et le limiteur du général.
    std::array<std::array<float, EMPLACEMENTS>, TRANCHES> baisses{};
    double baisse_limiteur = 0;
    double vraie_crete = 0;                         // de ce qui sort, entre les échantillons
    double commun = 0;                              // de ce qui sort : la somme de gauche × droite (tranches[GENERAL].energie)
    std::uint32_t lecture = 0;                      // le rang de la lecture : un autre, elle a recommencé
    // La tranche que l'écran regarde (−1 : aucune), et ce qu'il montre de ses modulations.
    int regardee = -1;
    Tranche::Modulations modulations;
    // Celle dont il veut les niveaux et les enveloppes (−1 : aucune ; Atelier::mesurer).
    int mesuree = -1;
    mixage::NiveauxDesEtages etages;
    Tranche::Enveloppes enveloppes;
    int retard_effets = 0;                          // de l'étage du mélange à la sortie de ses effets, en trames
};

struct OptionsAtelier {
    double frequence = 48000;
    int fils = 0;                   // ceux de l'équipe ; 0 : tout dans le fil qui appelle
    std::uint64_t graine = 1;
    // Le bout du général : son limiteur, l'intensité et la vraie crête (mixage/maitre.h). Le vrai moteur et
    // l'export l'ont ; l'établi des essais non, pour mesurer un module sans rien derrière lui.
    bool maitre = false;
    bool hors_ligne = false;        // l'export : le calcul le plus fin (Contexte::hors_ligne)
    // Les effets du live, devant ce bout (live/live.h), et le filet qui garde ce qui vient de passer (live/filet.h). Le vrai
    // moteur seul : ils ne s'exportent pas.
    bool live = false;
    int facteur = 0;                // la puissance : les voix à 8, 4 ou 2 fois la fréquence de la carte ; 0 : ce qu'elle demande (noyau/bloc.h)
};

// Comment tout tombe ensemble, en trames (Atelier::aligner).
struct Alignement {
    int pistes = 0;                 // le retard de la piste la plus en retard
    int retours = 0;                // celui des effets du retour le plus en retard
    int tours = 0;                  // les tours qu'attend ce que décide le séquenceur, pour la console ou pour une machine
    int reste = 0;                  // ce qui manque encore, moins d'un tour
    int console = 0;                // ce qu'attend la console, si c'est elle qui est en avance
    int general = 0;                // le retard du général, pour tous
    // De l'instant décidé par le séquenceur à l'entrée du général, et à la sortie.
    int avant_general() const noexcept [[clang::nonblocking]] { return pistes + retours + tours * TOUR + reste; }
    int total() const noexcept [[clang::nonblocking]] { return avant_general() + general; }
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
    // Un réglage, dans son unité ; il est borné ici. Avec piste.sorte, la piste devient un kit, qui se construit ici, ou
    // redevient un instrument.
    Suite regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
    // Pose l'effet de cette sorte dans un emplacement, à ses valeurs par défaut (0 : le retire).
    Suite poser_effet(std::uint8_t tranche, std::uint8_t emplacement, std::uint8_t sorte);
    Suite deplacer_effet(std::uint8_t tranche, std::uint8_t de, std::uint8_t vers);
    // Une piste d'instrument a un synthé en plugin à la place de ses voix, dont la loge est encore vide, ou n'en a plus.
    Suite poser_synthe(std::uint8_t tranche, bool present);
    // Ce que tiennent les places de l'effet « plugin » de cet emplacement, ou du synthé (RANG_DU_SYNTHE). « a_ce_qui_joue » : au projet qu'on entend, même
    // pendant qu'un autre se construit (un bouton qu'on tourne dans une fenêtre).
    Suite tenir(std::uint8_t tranche, std::uint8_t emplacement, const BoutonsTenus& b, bool a_ce_qui_joue = false);
    // Pose un fil à cette place de la table de la piste (source 255 : le retire).
    Suite poser_fil(std::uint8_t tranche, std::uint16_t place, std::uint8_t source, std::uint16_t cible_rang, std::uint16_t cible_id);
    Suite molette(std::uint8_t tranche, std::uint8_t quoi, double valeur);
    // Le dessin à la main d'un LFO d'une piste (0 à 3) ; sans aucun point, il n'en a plus.
    Suite dessiner(std::uint8_t tranche, std::uint8_t lfo, const Dessin::Point* points, int nombre);
    // Le sample d'un fût d'une piste ; nul : il n'en a plus. Une frappe qui sonne finit sur celui d'avant.
    Suite echantillon(std::uint8_t tranche, std::uint8_t fut, std::shared_ptr<const batterie::Echantillon> e);
    // La boucle imprimée d'une variation de cette piste (impression/) ; nulle : elle n'en a plus.
    Suite boucle(std::uint8_t tranche, std::uint8_t variation, std::shared_ptr<const impression::Boucle> b);
    // Le son du Lab d'une piste d'instrument, à la place de son oscillateur 1 ; nul : il revient.
    Suite son_de_piste(std::uint8_t tranche, std::shared_ptr<const voix::osc::SonDePiste> son);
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
    // L'entrée que jouent les pistes branchées ; nul : elles se taisent. À brancher avant que le son tourne.
    void brancher(Dehors* dehors) noexcept { dehors_ = dehors; }
    // Elles se taisent quoi qu'il arrive : le haut-parleur de l'appareil reviendrait dans son micro.
    void taire_les_machines(bool oui) noexcept { machines_muettes_.store(oui, std::memory_order_relaxed); }
    // Ce morceau a une piste branchée à l'entrée, qu'un kit ne cache pas.
    bool a_une_machine() const noexcept {
        const Miroir& m = chantier_ != nullptr ? miroir_chantier_ : miroir_;
        for (const int t : LES_PISTES)
            if (m.machines[t] && !m.kits[t]) return true;
        return false;
    }
    // Cette piste est branchée à l'entrée, et l'entend : un kit la garde sans la jouer.
    bool est_branchee(std::uint8_t piste) const noexcept {
        const Miroir& m = chantier_ != nullptr ? miroir_chantier_ : miroir_;
        return m.machines[piste] && !m.kits[piste];
    }
    // Ce que le moteur met de retard à ce qui lui arrive du dehors, en trames : celui de ses pistes, sans ce que le séquenceur
    // prend d'avance, et l'aller vers la fréquence haute.
    int retard_du_dehors() const noexcept { return retard_dehors_.load(std::memory_order_relaxed); }
    // Dont l'aller vers la fréquence haute : le seul que n'a pas une note jouée ici.
    int montee_du_dehors() const noexcept { return montee_dehors_.load(std::memory_order_relaxed); }
    // Le son d'une machine que joue une piste revient par l'entrée : le séquenceur décide tant de trames plus tôt, et tout le
    // reste l'attend, comme pour la console. Pris à l'arrêt seulement : en lecture, la musique ferait un bond. Les notes jouées à
    // la main n'attendent pas.
    void devancer(int trames) noexcept { avance_voulue_.store(trames, std::memory_order_relaxed); }
    // Ce qu'il en prend en ce moment, en trames.
    int avance() const noexcept { return avance_prise_.load(std::memory_order_relaxed); }
    // Ce que la console DS doit faire. À lire après chaque rendu.
    File<PourLaDS>& vers_la_ds() noexcept { return vers_la_ds_; }
    // La piste est du côté DS (piste.cote) : ses notes vont à la console. Jamais une des trois de plus, ni un kit que la
    // console ne connaît pas.
    bool cote_ds(std::uint8_t piste) const noexcept {
        const Miroir& m = chantier_ != nullptr ? miroir_chantier_ : miroir_;
        return piste < PISTES_DE_LA_DS && m.cote_ds[piste] && !m.kits[piste] && !m.machines[piste];
    }
    // La carte a changé de fréquence : tout est préparé à nouveau, les réglages restent. À appeler quand
    // le fil du son ne tourne pas ; ce qui sonnait se tait.
    void frequence(double f);
    // Ce qui sonnait se tait, les réglages restent. De même : le fil du son ne tourne pas.
    void vider();
    // Le fil du son ne tourne pas : ce qui attendait qu'il le lise se fait ici, dans le fil des ordres.
    // Sans cela, la file se remplirait tant que la carte est fermée.
    void a_l_arret();
    // Pour le banc seulement, sans équipe et quand le son ne tourne pas : les nombres dénormaux ne sont
    // plus coupés, pour voir si un module en fabrique.
    void garder_les_denormaux(bool oui) noexcept { ctx_.denormaux_gardes = oui; }
    // La sorte de l'effet posé dans un emplacement (0 : vide), vue du fil des ordres.
    std::uint8_t sorte(std::uint8_t tranche, std::uint8_t emplacement) const noexcept;
    // Le retard du moteur, en trames : de l'instant où le séquenceur décide à la sortie. Tout y est : les
    // voix, les effets, ce que l'on attend pour tomber ensemble, le général. Il suit le dernier tour rendu.
    int retard() const noexcept { return retard_publie_.load(std::memory_order_relaxed); }
    // La console DS sonne tant de trames après ce que lui dit vers_la_ds() (0 : il n'y en a pas). Tant qu'une
    // piste est de son côté, l'autre côté l'attend. À appeler quand le fil du son ne tourne pas.
    void console(int retard) noexcept { retard_console_ = retard; }
    // Le garde-fou : où cette tranche a rendu autre chose que du son depuis la dernière fois (garde::Etage, un bit
    // chacun) ; et les lots écartés depuis le début, toutes tranches confondues. 0 partout, sauf un défaut du moteur.
    std::uint8_t prendre_pannes(int tranche) noexcept { return pannes_[static_cast<std::size_t>(tranche)].exchange(0, std::memory_order_relaxed); }
    std::uint32_t ecartes() const noexcept { return ecartes_.load(std::memory_order_relaxed); }
    // Ce que l'écran regarde : le fil d'une piste (−1 : aucune), les spectres.
    void ecouter(int sondes, bool spectres) noexcept {
        sondes_voulues_.store(sondes, std::memory_order_relaxed);
        spectres_voulus_.store(spectres, std::memory_order_relaxed);
    }
    // Et la tranche dont il veut le son avant et après ses effets (−1 : aucune) ; puis de combien ils le retardent.
    void ecouter_les_effets(int tranche) noexcept { effets_voulus_.store(tranche, std::memory_order_relaxed); }
    // Et celle dont il veut le niveau à chaque étage, et où en sont les enveloppes de sa dernière note (−1 : aucune) ; puis s'il
    // veut le temps que prend chacune (S812).
    void mesurer(int tranche, bool charge) noexcept {
        mesuree_voulue_.store(tranche, std::memory_order_relaxed);
        charge_voulue_.store(charge, std::memory_order_relaxed);
    }
    // Ce que cette tranche a pris de calcul tant qu'on le voulait, en tops de l'horloge de Mach : il ne fait que croître.
    std::uint64_t tops_de(int tranche) const noexcept { return tops_[static_cast<std::size_t>(tranche)].load(std::memory_order_relaxed); }
    int retard_des_effets() const noexcept { return retard_effets_.load(std::memory_order_relaxed); }
    const mixage::PriseEffets& prise_effets() const noexcept { return prise_effets_; }
    const mixage::PriseSondes& prise_sondes() const noexcept { return prise_sondes_; }
    const mixage::PriseSpectre& prise_spectre(int tranche) const noexcept { return prises_spectre_[static_cast<std::size_t>(tranche)]; }
    // Les dixièmes de seconde de ce qui sort, pour l'intensité, depuis la dernière fois.
    bool relever_dixieme(mixage::DixiemeK& d) noexcept { return dixiemes_.tirer(d); }
    // L'intensité et la vraie crête du morceau repartent (la lecture que mène la console ; celle du
    // séquenceur le fait d'elle-même).
    Suite recommencer_les_mesures();
    // La dose d'un geste du live, de 0 à 1 (reg::geste::…). Hors du projet : un autre la garde, et la file n'y est pour rien.
    void doser(std::uint8_t geste, double dose) noexcept {
        if (geste >= reg::geste::NOMBRE) return;
        doses_[geste] = dose;
        donner_le_geste(geste);
    }
    // Un de ses deux axes (live/live.h), de −1 à 1 ; 0 : au repos. Hors du projet, de même.
    void incliner(std::uint8_t geste, std::uint8_t axe, double valeur);
    // Les pistes qu'il prend, un bit chacune (rang_de_piste) : TOUT, tout ce qui sort, la console comprise, comme au départ ;
    // 0 : rien. Une piste du côté DS n'a pas de son ici : elle ne se vise pas.
    static constexpr std::uint8_t TOUT = 255;
    void viser(std::uint8_t geste, std::uint8_t pistes);
    // Ce qui vient de passer, qu'on peut attraper ; nul : ce moteur n'en garde rien.
    const live::Filet* filet() const noexcept { return filet_.get(); }
    // Où en est le morceau dans ce qui sort, et quand on l'entend (live/reperes.h) : ce qui cale une prise.
    live::Reperes& reperes() noexcept [[clang::nonblocking]] { return reperes_; }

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
    // Pour l'export, après chaque tour rendu : ce que la tranche (une piste, un retour) vient de donner au général, tout
    // aligné ; si plus rien ne sonne ; où tout tombe.
    const double* contribution(int tranche, int cote) const noexcept { return montage_->tranches[tranche]->sortie(cote); }
    bool au_repos() const noexcept { return repos_; }
    // Le son de la console va-t-il au général ? Non, quand on n'écoute qu'un retour, ou qu'une piste qu'elle ne connaît pas.
    bool entend_la_console() const noexcept { return porte_console_.ouverte(); }
    const Alignement& alignement() const noexcept { return alignement_; }

private:
    // Les onze tranches d'un projet, et ce que le fil des ordres en sait.
    struct Montage {
        std::unique_ptr<Tranche> tranches[TRANCHES];
        double tempo = 120;
    };
    struct Miroir {
        FilPose fils[TRANCHES][FILS];
        std::uint8_t sortes[TRANCHES][RANGS_D_EFFET] = {};
        bool cote_ds[PISTES_DE_LA_DS] = {};
        bool kits[TRANCHES] = {};           // cette piste est un kit (la batterie n'y est pas : elle l'est toujours)
        bool machines[TRANCHES] = {};       // son son vient de l'entrée
    };
    struct Commande {
        enum class Quoi : std::uint8_t { reglage, fil, effet, deplacer, plan, molette, evenement, montage, dessin, mesures, sorte, echantillon, son, tenir, synthe, boucle, machine };
        Quoi quoi = Quoi::reglage;
        std::uint8_t tranche = 0;
        std::uint8_t a = 0, b = 0;
        std::uint16_t rang = 0, id = 0;
        double valeur = 0;
        void* objet = nullptr;
        Evenement evenement;
    };
    struct Dechet {
        enum class Quoi : std::uint8_t { effet, plan, montage, dessin, kit, echantillon, son, tenir, synthe, boucle, machine };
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
    Suite changer_de_sorte(std::uint8_t tranche, bool kit);
    Suite brancher_une_machine(std::uint8_t tranche, bool oui);
    void ecouter_le_dehors(Montage& m, std::uint32_t jouent, std::uint32_t taisent) noexcept [[clang::nonblocking]];
    void replanifier(std::uint8_t tranche);
    static void liberer(const Dechet& d);
    void jeter(const Dechet& d) noexcept [[clang::nonblocking]];
    // « ca_tourne » : des trames passent d'un appel à l'autre, un ordre peut donc attendre le tour suivant. Faux : il en
    // reste un qui attend, et ceux du meneur attendent après lui.
    bool servir(bool ca_tourne) noexcept [[clang::nonblocking]];
    void changer_de_projet() noexcept [[clang::nonblocking]];
    void a_la_ds(std::uint32_t quand, const Evenement& e) noexcept [[clang::nonblocking]];
    void aligner(Montage& m) noexcept [[clang::nonblocking]];
    // La console joue cette piste : son côté (piste.cote) le dit, et elle n'est ni un kit qu'elle ignore ni une machine branchée.
    bool a_la_console(const Montage& m, int t) const noexcept [[clang::nonblocking]] {
        return t < PISTES_DE_LA_DS && (t == PISTE_BATTERIE || (!m.tranches[t]->est_un_kit() && m.tranches[t]->machine() == nullptr)) && m.tranches[t]->table().cible(p_cote_) < 0.5;
    }
    void differer(std::uint32_t quand, const Evenement& e) noexcept [[clang::nonblocking]];
    void oublier_les_differes() noexcept [[clang::nonblocking]];
    void tour(const double* entree_g, const double* entree_d, double* sortie_g, double* sortie_d) noexcept [[clang::nonblocking]];
    static void rendre_piste(void* moi, int k) noexcept [[clang::nonblocking]];
    // Une tranche, et le temps qu'elle prend si on le veut.
    void rendre_une(int t, bool entendue, bool directe) noexcept [[clang::nonblocking]];
    void donner_le_geste(std::uint8_t geste) noexcept;
    void passer_par_les_gestes(live::Live& vises, double* const* vers) noexcept [[clang::nonblocking]];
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
    std::array<std::atomic<std::uint8_t>, TRANCHES> pannes_{};
    std::atomic<std::uint32_t> ecartes_{0};

    // Au fil du son.
    Montage* montage_ = nullptr;
    Montage* montage_suivant_ = nullptr;
    double fondu_ = 1, pas_fondu_ = 0;      // le son du projet d'avant s'éteint, celui du nouveau arrive
    Ecoutes ecoutes_;
    // Par tranche, pour celles qui sont des pistes.
    bool entendues_[TRANCHES] = {};
    bool directes_[TRANCHES] = {};          // son son va au général (sinon, ses envois seulement)
    bool cote_ds_[TRANCHES] = {};
    Dehors* dehors_ = nullptr;
    voix::SonDuDehors du_dehors_;           // le tour qui vient d'en arriver
    std::atomic<bool> machines_muettes_{false};
    std::atomic<int> retard_dehors_{0}, montee_dehors_{0};
    std::atomic<int> avance_voulue_{0}, avance_prise_{0};
    int avance_ = 0;                        // en trames, par tours entiers
    bool pour_la_console_ = false;          // ce qu'attend le séquenceur, c'est elle
    bool forcees_[TRANCHES] = {};           // un geste du live la fait entendre, ou vient de le faire et elle finit
    static constexpr int EVENEMENTS_MAX = 512;
    Evenement evenements_[EVENEMENTS_MAX];
    Evenement du_clavier_[CLAVIER_MAX];
    int nb_clavier_ = 0;
    int p_muet_, p_solo_, p_cote_;

    // Ce que le séquenceur a décidé et qui attend la console : ses événements, et l'état du morceau à chacun
    // des derniers tours.
    struct Moment {
        double tempo = 120, noires = 0;
        bool lecture = false;
        std::uint32_t jouent = 0, forcent = 0, taisent = 0;
    };
    struct Differe {
        std::uint64_t trame = 0;
        Evenement evenement;
    };
    static constexpr int TOURS_MAX = 1024, DIFFERES_MAX = 4096;       // des puissances de 2
    Contexte mene_;                         // celui que reçoit le meneur, qui y garde l'état du morceau
    std::unique_ptr<Moment[]> moments_ = std::make_unique<Moment[]>(TOURS_MAX);
    std::unique_ptr<Differe[]> differes_ = std::make_unique<Differe[]>(DIFFERES_MAX);
    std::uint64_t premier_differe_ = 0, nb_differes_ = 0;       // le rang du premier, et le compte de tous
    std::uint64_t tours_ = 0;
    int retard_console_ = 0;
    Alignement alignement_;
    std::atomic<int> retard_publie_{0};
    mixage::LigneRetard attente_console_;
    mixage::Porte porte_console_;           // son son se tait quand on n'écoute qu'un retour, ou qu'une piste qu'elle ignore
    // Les mesures repartent quand la lecture s'entend : dans tant de trames (−1 : elles ne repartent pas).
    int mesures_dans_ = -1;
    bool avec_maitre_ = false, repos_ = true;
    std::unique_ptr<live::Live> live_;
    // Les mêmes gestes sur les pistes qu'on vise. Il ne se construit que la première fois qu'on en vise (fil des ordres), et
    // reste ; le fil du son le voit alors.
    std::unique_ptr<live::Live> vises_;
    std::atomic<live::Live*> vises_la_{nullptr};
    std::array<double, reg::geste::NOMBRE> doses_{};                // telles qu'on les a dites (fil des ordres)
    std::array<std::array<double, 2>, reg::geste::NOMBRE> axes_{};
    std::array<std::uint8_t, reg::geste::NOMBRE> epargnees_{};      // les pistes que chacun ne prend pas ; 0 : il prend tout
    std::unique_ptr<live::Filet> filet_;
    live::Reperes reperes_;
    Clics clics_;           // muets sans l'étage du live : l'export n'en a pas

    // Pour l'écran.
    std::atomic<int> sondes_voulues_{-1};
    std::atomic<bool> spectres_voulus_{false};
    std::atomic<int> effets_voulus_{-1}, retard_effets_{0};
    std::atomic<int> mesuree_voulue_{-1};
    std::atomic<bool> charge_voulue_{false};
    std::array<std::atomic<std::uint64_t>, TRANCHES> tops_{};
    int mesuree_ = -1;                      // au fil du son : celle dont « etages_ » s'accumule
    mixage::NiveauxDesEtages etages_;
    mixage::PriseSondes prise_sondes_;
    mixage::PriseEffets prise_effets_;
    std::array<mixage::PriseSpectre, TRANCHES> prises_spectre_;
    File<mixage::DixiemeK> dixiemes_{64};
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
