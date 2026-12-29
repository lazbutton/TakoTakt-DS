// TakoTakt Atelier : un plugin VST3 qui tourne. Un par emplacement où il est posé.
//
// Deux fils lui parlent, comme VST3 le prévoit : le fil principal le crée, l'allume, lui donne et lui prend son état ; le
// fil du son lui passe des blocs. Ce qui ne doit pas se croiser (l'éteindre pendant un bloc), c'est la loge qui le garde
// (loge.h). Donner ou prendre un état pendant qu'il joue est permis : le plugin s'en arrange, tous les hôtes le font.
//
// Ses boutons (S640) : tout ce qu'il laisse mener du dehors, chacun un nombre de 0 à 1. Huit au plus sont tenus par les places de
// son emplacement (noyau/boutons.h) : le réglage de la place dit alors ce qu'ils valent, et ce qui en est mené (un LFO, un pas) ne va
// qu'à sa moitié qui calcule. L'autre, celle qui montre et qui se garde, ne voit que la base : ce que vaut le réglage seul.
//
// Sa fenêtre (fenetre.h) est à lui : elle se ferme avant qu'il parte, quelle que soit la raison de son départ.
#pragma once

#include <array>
#include <atomic>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <mutex>
#include <optional>
#include <span>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

#include "noyau/bloc.h"
#include "noyau/outils.h"
#include "noyau/boutons.h"
#include "plugins/hote.h"
#include "plugins/liste.h"
#include "plugins/loge.h"
#include "plugins/temoin.h"
#include "plugins/vst3.h"

namespace atelier::plugins {

class Fenetre;
class Module;
struct Ouverture;

// Un bouton d'un plugin, tel qu'il le présente. Ses valeurs vont de 0 à 1.
struct Bouton {
    std::uint32_t numero = 0;
    std::string nom, unite;
    double defaut = 0;
    std::uint32_t crans = 0;        // 0 : continu ; sinon les pas entre le bas et le haut
};

// Un bouton qui a bougé du côté du plugin.
struct Touche {
    std::uint32_t bouton = 0;
    int place = -1;                 // celle qui le tient
    bool geste = false;             // on l'a tourné ; sinon il a changé de lui-même
};

class Plugin {
public:
    // Charge ce plugin et l'allume ; nul, et pourquoi (en anglais, pour l'écran). « synthe » : pour qu'il joue des notes (S641) ;
    // il lui faut alors une entrée de notes, et non plus une entrée de son.
    static std::unique_ptr<Plugin> charger(const Trouve& lequel, double frequence, bool hors_ligne, std::string& pourquoi, bool synthe = false);
    ~Plugin();
    Plugin(const Plugin&) = delete;
    Plugin& operator=(const Plugin&) = delete;

    const Trouve& lequel() const { return lequel_; }
    bool synthe() const { return synthe_; }

    // ---- Le fil principal, pendant qu'aucun bloc ne passe.
    // À cette fréquence. Ce qui sonnait se perd.
    void preparer(double frequence, bool hors_ligne);
    // L'éteint et le rallume : ce qu'il demande quand son retard change, ou ce qui le remet d'aplomb.
    void relancer();
    // Lui fait prendre les gestes que personne n'a portés, par un bloc vide : rien ne joue, et son état doit les dire.
    void prendre_les_gestes();

    // ---- Le fil principal, même pendant qu'il joue.
    // Son retard à lui, en trames ; et le temps, en secondes, où il peut encore sonner après son entrée (3 600 : sans fin).
    int latence() const { return latence_; }
    double queue_s() const { return queue_s_; }
    // Son état, dans un .vstpreset (etat.h).
    bool lire(std::vector<std::uint8_t>& vers, std::string& pourquoi);
    // « suivent » : les places prendront ce qu'il dit de leurs boutons ; sinon elles l'emportent sur lui.
    bool donner(std::span<const std::uint8_t> octets, std::string& pourquoi, bool suivent = false);
    // Un geste sur un de ses réglages (de 0 à 1), comme le fait sa fenêtre. Il le prend au bloc suivant.
    void regler(vst::ParamID id, double valeur);
    bool gestes_en_attente() const { return gestes_.attente() > 0; }
    // Depuis la dernière fois : il demande à être relancé ; son état a changé (l'app doit le relire : Rangement::ronde).
    bool demande_a_repartir() { return a_relancer_.exchange(false); }
    bool a_change() { return change_.exchange(false); }
    // Ce qu'il a dit en jouant (ses aiguilles) va à sa moitié qui montre.
    void montrer();

    // Ses boutons. Combien il en présente, et celui de ce rang : rien si personne ne peut le mener (un vumètre).
    int nb_boutons() const { return controle_ ? controle_->getParameterCount() : 0; }
    std::optional<Bouton> bouton(int rang) const;
    // Celui de ce numéro ; rien : il ne l'a pas, ou plus.
    std::optional<Bouton> bouton_de(std::uint32_t numero);
    // Ce qu'il vaut ; tenu, sa base.
    double valeur(std::uint32_t numero) const;
    // Cette valeur, écrite par lui.
    std::string ecrit(std::uint32_t numero, double valeur) const;

    // Les places. Celle-ci tient ce bouton (ou plus rien), dont la base est là ; puis sa base change.
    void tenir(int place, const BoutonTenu& b, double base);
    void baser(int place, double base);
    bool tient() const;
    // L'utilisateur le tourne en ce moment, dans sa fenêtre : c'est souvent là qu'une place le prend.
    bool en_main(std::uint32_t bouton);
    const BoutonTenu& tenu(int place) const { return tenues_[static_cast<std::size_t>(place)].bouton; }
    double base(int place) const { return tenues_[static_cast<std::size_t>(place)].base; }
    // Sa moitié qui calcule a reçu la base de chacune, sauf celles-ci (un bit par place).
    bool bases_portees(std::uint8_t sauf) const;
    // Sa moitié qui montre les prend aussi, une fois l'autre arrivée : chez beaucoup de plugins c'est la même valeur, et la lui
    // dire plus tôt ferait sauter celle qui glisse. « menees » : les places que mène un fil ou un pas.
    void montrer_les_bases(std::uint8_t menees);
    // Les places dont le bouton a changé chez lui depuis la dernière fois (un bit chacune) : base() est la nouvelle. Et tout ce
    // qui a bougé, à dire à l'app.
    std::uint8_t a_suivre();
    std::vector<Touche> touches();
    // Ce qu'on tourne dans une fenêtre et que tient une place : dit tout de suite, dans le fil principal, à qui mène le son.
    static void quand_on_tourne(std::function<void(Plugin&)> f);

    // Sa moitié qui montre ; nulle s'il n'en a pas.
    vst::IEditController* controle() const { return controle_; }
    // Ouvre sa fenêtre ; faux, et pourquoi (en anglais, pour l'écran). Le fil du son ne l'attend pas : la loge reste ouverte.
    bool ouvrir_fenetre(const Ouverture& o, std::string& pourquoi);
    void fermer_fenetre();
    // Nulle : elle n'est pas ouverte.
    Fenetre* fenetre() const { return fenetre_.get(); }

    // ---- Le fil du son.
    // Un bloc, de « entree » à « sortie ». Faux : ce qu'il a rendu n'est pas du son, ou il a levé une exception.
    // « menes » : ce que mènent les places ; nul : elles se taisent. « jeu » : ce que joue un synthé ; nul : aucune note.
    bool bloc(const Contexte& ctx, const double (&entree)[2][TRAMES], double (&sortie)[2][TRAMES], Menes* menes, const Jeu* jeu = nullptr) noexcept [[clang::nonblocking]];
    // Oublie son passé : ses lignes à retard, ses filtres.
    void vider() noexcept [[clang::nonblocking]];

private:
    // Ce que le plugin dit de ses réglages, de sa fenêtre ou d'ailleurs.
    class Poignee final : public Prete<vst::IComponentHandler>, public vst::IComponentHandler2 {
    public:
        explicit Poignee(Plugin& p) : p_(p) {}
        virtual ~Poignee() = default;
        tresult PLUGIN_API queryInterface(const Steinberg::TUID iid, void** obj) override;
        Steinberg::uint32 PLUGIN_API addRef() override { return 1; }
        Steinberg::uint32 PLUGIN_API release() override { return 1; }
        tresult PLUGIN_API beginEdit(vst::ParamID id) override;
        tresult PLUGIN_API performEdit(vst::ParamID id, vst::ParamValue valeur) override;
        tresult PLUGIN_API endEdit(vst::ParamID id) override;
        tresult PLUGIN_API restartComponent(Steinberg::int32 quoi) override;
        tresult PLUGIN_API setDirty(Steinberg::TBool sale) override;
        tresult PLUGIN_API requestOpenEditor(Steinberg::FIDString) override { return Steinberg::kNotImplemented; }
        tresult PLUGIN_API startGroupEdit() override { return Steinberg::kResultOk; }
        tresult PLUGIN_API finishGroupEdit() override { return Steinberg::kResultOk; }

    private:
        Plugin& p_;
    };
    struct Geste {
        vst::ParamID id = 0;
        double valeur = 0;
    };
    // Une place, vue du fil principal.
    struct Tenue {
        BoutonTenu bouton;
        double base = 0;
        bool a_montrer = false;         // sa moitié qui montre ne l'a pas encore
        double montree = -1;            // ce qu'elle en a fait : elle arrondit parfois
    };
    // Ce que le plugin a reçu en dernier d'une place.
    struct Dit {
        bool la = false;
        std::uint32_t bouton = 0;
        double valeur = 0;
    };
    // Ses entrées ou ses sorties : la première est la nôtre, les autres (une entrée de côté) sont muettes.
    struct Bus {
        std::vector<vst::AudioBusBuffers> bus;
        std::vector<std::vector<void*>> canaux;
        int nombre() const { return static_cast<int>(bus.size()); }
    };

    Plugin(Trouve lequel, bool synthe);
    // Il dit de lui-même que son état a changé. Juste après qu'on lui en a donné un, ce n'est que l'écho de celui-là, souvent
    // rendu plus tard par la boucle du fil principal : l'app croirait à un geste, et une annulation s'annulerait elle-même.
    void il_dit_avoir_change();
    bool monter(std::string& pourquoi);
    bool ranger_les_bus(std::string& pourquoi);
    void ranger(vst::BusDirection sens, Bus& b, void* const (&notres)[2], void* autres);
    void eteindre();
    void allumer();
    template <typename F>
    bool franchir(const F& f) noexcept [[clang::nonblocking]];
    void passer(const Contexte& ctx, int trames, Menes* menes, const Jeu* jeu = nullptr);
    void porter(Menes& menes, int trames, const Jeu* jeu);
    void porter_les_notes(const Contexte& ctx, const Jeu& jeu);
    void porter_les_molettes(const Jeu& jeu, int trames, const Menes* menes);
    void chercher_les_molettes();
    int place_de(std::uint32_t bouton) const;
    void noter_la_touche(std::uint32_t bouton, int place, bool geste);
    void relire_les_valeurs(std::uint8_t menees);
    double lue(std::uint32_t numero) const;     // chez sa moitié qui montre

    Trouve lequel_;
    Module* module_ = nullptr;
    IPtr<vst::IComponent> composant_;
    IPtr<vst::IAudioProcessor> calcul_;
    IPtr<vst::IEditController> controle_;
    IPtr<vst::IConnectionPoint> du_composant_, du_controle_;
    bool un_seul_ = false;                      // les deux moitiés sont le même objet
    Poignee poignee_;
    temoin::Passage le_son_, les_ordres_;       // les deux fils peuvent y être ensemble (un état lu pendant qu'il joue)

    double frequence_ = 48000, queue_s_ = 0;
    bool hors_ligne_ = false, en_64_ = false, allume_ = false, joue_ = false;
    int latence_ = 0;
    std::unique_ptr<Fenetre> fenetre_;

    // Un bloc : ce qui y entre et en sort, dans la précision qu'il prend.
    std::array<std::array<double, TRAMES>, 2> entree_64_{}, sortie_64_{};
    std::array<std::array<float, TRAMES>, 2> entree_32_{}, sortie_32_{};
    std::array<double, TRAMES> muet_{}, perdu_{};         // les autres entrées, les autres sorties
    Bus entrees_, sorties_;
    Changements vers_lui_, de_lui_;
    const bool synthe_;
    Notes notes_;
    AucunEvenement notes_rendues_;
    // Les trois molettes d'un clavier (reg::molette) : le réglage que chacune mène chez ce synthé, s'il en a dit un, et ce qu'elle
    // lui a dit en dernier, de 0 à 1.
    struct Molette {
        bool la = false;
        vst::ParamID id = 0;
        double dite = 0;
    };
    std::array<Molette, 3> molettes_{};
    vst::ProcessContext ou_en_est_{};

    // À qui tient la porte de la loge : ce qu'il a reçu de chaque place.
    std::array<Dit, PLACES> dits_{};

    // Au fil principal ; un plugin peut dire ses gestes d'un autre, d'où le verrou.
    std::array<Tenue, PLACES> tenues_{};
    std::uint8_t menees_ = 0, a_suivre_ = 0;
    std::vector<std::uint32_t> en_main_;        // ceux que l'utilisateur tient dans sa fenêtre
    std::vector<Touche> touches_;
    bool recoit_ = false;                       // on lui donne un état, ou une base : ce qu'il en dit n'est que l'écho
    std::unordered_map<std::uint32_t, int> rangs_;      // de ses boutons, par numéro ; vide : à refaire
    const std::thread::id fil_ = std::this_thread::get_id();

    // Entre les fils.
    std::array<std::atomic<double>, PLACES> portees_;   // la dernière valeur que chaque place lui a portée
    std::atomic<bool> insiste_{false}, a_redire_{false};        // les places se redisent, changées ou non
    std::atomic<bool> a_relire_{false}, autre_liste_{false};    // ses valeurs, ses boutons ont changé de son fait
    File<Geste> gestes_{1024}, aiguilles_{1024};
    std::mutex un_geste_a_la_fois_;             // entre ceux qui en font ; le fil du son ne le prend jamais
    std::atomic<bool> a_relancer_{false}, change_{false};
    std::atomic<std::chrono::steady_clock::time_point> etat_donne_{};
};

}  // namespace atelier::plugins
