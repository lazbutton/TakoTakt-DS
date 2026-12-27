// TakoTakt Atelier : un plugin VST3 qui tourne. Un par emplacement où il est posé.
//
// Deux fils lui parlent, comme VST3 le prévoit : le fil principal le crée, l'allume, lui donne et lui prend son état ; le
// fil du son lui passe des blocs. Ce qui ne doit pas se croiser (l'éteindre pendant un bloc), c'est la loge qui le garde
// (loge.h). Donner ou prendre un état pendant qu'il joue est permis : le plugin s'en arrange, tous les hôtes le font.
//
// Sa fenêtre (fenetre.h) est à lui : elle se ferme avant qu'il parte, quelle que soit la raison de son départ.
#pragma once

#include <array>
#include <atomic>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <mutex>
#include <span>
#include <string>
#include <vector>

#include "noyau/bloc.h"
#include "noyau/outils.h"
#include "plugins/hote.h"
#include "plugins/liste.h"
#include "plugins/loge.h"
#include "plugins/temoin.h"
#include "plugins/vst3.h"

namespace atelier::plugins {

class Fenetre;
class Module;
struct Ouverture;

class Plugin {
public:
    // Charge ce plugin et l'allume ; nul, et pourquoi (en anglais, pour l'écran).
    static std::unique_ptr<Plugin> charger(const Trouve& lequel, double frequence, bool hors_ligne, std::string& pourquoi);
    ~Plugin();
    Plugin(const Plugin&) = delete;
    Plugin& operator=(const Plugin&) = delete;

    const Trouve& lequel() const { return lequel_; }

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
    bool donner(std::span<const std::uint8_t> octets, std::string& pourquoi);
    // Un geste sur un de ses réglages (de 0 à 1), comme le fait sa fenêtre. Il le prend au bloc suivant.
    void regler(vst::ParamID id, double valeur);
    bool gestes_en_attente() const { return gestes_.attente() > 0; }
    // Depuis la dernière fois : il demande à être relancé ; son état a changé (l'app doit le relire : Rangement::ronde).
    bool demande_a_repartir() { return a_relancer_.exchange(false); }
    bool a_change() { return change_.exchange(false); }
    // Ce qu'il a dit en jouant (ses aiguilles) va à sa moitié qui montre.
    void montrer();
    // Sa moitié qui montre ; nulle s'il n'en a pas.
    vst::IEditController* controle() const { return controle_; }
    // Ouvre sa fenêtre ; faux, et pourquoi (en anglais, pour l'écran). Le fil du son ne l'attend pas : la loge reste ouverte.
    bool ouvrir_fenetre(const Ouverture& o, std::string& pourquoi);
    void fermer_fenetre();
    // Nulle : elle n'est pas ouverte.
    Fenetre* fenetre() const { return fenetre_.get(); }

    // ---- Le fil du son.
    // Un bloc, de « entree » à « sortie ». Faux : ce qu'il a rendu n'est pas du son, ou il a levé une exception.
    bool bloc(const Contexte& ctx, const double (&entree)[2][TRAMES], double (&sortie)[2][TRAMES]) noexcept [[clang::nonblocking]];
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
        tresult PLUGIN_API beginEdit(vst::ParamID) override { return Steinberg::kResultOk; }
        tresult PLUGIN_API performEdit(vst::ParamID id, vst::ParamValue valeur) override;
        tresult PLUGIN_API endEdit(vst::ParamID) override;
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
    // Ses entrées ou ses sorties : la première est la nôtre, les autres (une entrée de côté) sont muettes.
    struct Bus {
        std::vector<vst::AudioBusBuffers> bus;
        std::vector<std::vector<void*>> canaux;
        int nombre() const { return static_cast<int>(bus.size()); }
    };

    explicit Plugin(Trouve lequel);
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
    void passer(const Contexte& ctx, int trames);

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
    AucunEvenement notes_, notes_rendues_;
    vst::ProcessContext ou_en_est_{};

    // Entre les fils.
    File<Geste> gestes_{1024}, aiguilles_{1024};
    std::mutex un_geste_a_la_fois_;             // entre ceux qui en font ; le fil du son ne le prend jamais
    std::atomic<bool> a_relancer_{false}, change_{false};
    std::atomic<std::chrono::steady_clock::time_point> etat_donne_{};
};

}  // namespace atelier::plugins
