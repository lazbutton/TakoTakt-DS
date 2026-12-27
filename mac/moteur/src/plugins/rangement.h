// TakoTakt Atelier : quel plugin est dans quel emplacement, dans quel état, d'après ce que l'app en a dit. Au fil des
// ordres. Un pour le projet qui joue, un pour celui qui se construit, un dans l'export.
//
// Il garde ce qu'on lui a dit même quand il ne peut rien en faire : un plugin qui manque garde son état, le rend tel quel,
// et le reçoit s'il arrive (une recherche qui finit).
#pragma once

#include <array>
#include <chrono>
#include <cstdint>
#include <functional>
#include <memory>
#include <optional>
#include <span>
#include <string>
#include <vector>

#include "noyau/bloc.h"
#include "plugins/liste.h"
#include "plugins/places.h"
#include "protocole_gen.h"

namespace atelier::plugins {

class Loge;
class Plugin;

// plugin_dit.presence.
enum class Presence : std::uint8_t { manque = 0, la = 1, refuse = 2, ecarte = 3, attend = 4 };

class Rangement {
public:
    // Ce qu'il a à dire à l'app (vide : personne n'écoute), et où étaient les fenêtres.
    struct Dire {
        std::function<void(const msg::PluginDit&)> plugin;
        std::function<void(const msg::PluginFenetre&)> fenetre;
        std::function<void(const msg::PluginChange&)> change;
        Places* places = nullptr;
    };

    // Ce que ce message change : effet, effet_deplacer, plugin, plugin_etat. Un effet « plugin » vient d'être posé dans
    // l'atelier : sa loge est la première des neuves. « cherche » : la liste n'est pas finie, un plugin inconnu peut y
    // arriver. Rend ce qui n'a pas marché (en anglais, pour l'écran), ou rien.
    std::string noter(const msg::Message& m, const Liste& liste, bool cherche, const Dire& dire);
    // La liste a changé : ceux qui manquaient sont peut-être là. « tous » : ceux qu'on avait refusés ou écartés aussi.
    void revoir(const Liste& liste, bool cherche, bool tous, const Dire& dire);
    // De temps en temps (Loge::ronde) : ce qu'ils ont fait, ce qu'on a tourné dans leurs fenêtres, celles qu'on a fermées.
    // Vrai : il y a un plugin, il faut revenir.
    bool ronde(const Dire& dire);

    // ---- Les fenêtres (fenetre.h). Une se ferme aussi quand son emplacement change de plugin ou n'en a plus.
    // « visible » faux : elle existe sans être mise à l'écran.
    void ouvrir_fenetre(const msg::PluginOuvrir& o, bool visible, const Dire& dire);
    void fermer_fenetre(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    void fermer_les_fenetres(const Dire& dire);

    // L'état du plugin d'un emplacement ; faux : il n'y en a pas là. « pourquoi » : il n'a pas voulu le donner.
    bool lire(std::uint8_t tranche, std::uint8_t emplacement, msg::PluginEtatDit& etat, std::string& pourquoi) const;
    // Les trames d'un projet (de projet_debut à projet_fin), avec les plugins qu'on entend et leurs états du moment. Ceux qui
    // manquent n'y sont pas : l'export est ce qu'on entend.
    void ajouter_a(std::vector<std::uint8_t>& trames) const;
    // L'inverse, dans l'export : les plugins que disent ces trames, dans l'atelier où elles viennent d'être relues.
    void relire(std::span<const std::uint8_t> trames, const Liste& liste);
    // Celui qui ne joue pas alors qu'on l'a dit : son nom, et pourquoi (en anglais). Vide : tous jouent. Un export qui s'en
    // passerait sans le dire rendrait un autre morceau.
    std::string en_defaut() const;

    bool vide() const;
    // Pour l'essai : la loge de cet emplacement, ou nulle.
    Loge* loge(std::uint8_t tranche, std::uint8_t emplacement) const;

private:
    struct Case {
        std::shared_ptr<Loge> loge;             // nulle : l'emplacement ne porte pas l'effet « plugin »
        std::string id;                         // vide : aucun plugin n'y est dit
        std::vector<std::uint8_t> etat;         // le dernier que l'app a dit
        Presence presence = Presence::manque;
        std::string pourquoi, nom, editeur;
        msg::PluginDit dit;                     // le dernier message
        std::optional<Place> place;             // où était sa fenêtre
        bool a_change = false;                  // son état a changé, et l'app ne le sait pas encore
        std::chrono::steady_clock::time_point change_dit{};
    };
    Case* de(std::uint8_t tranche, std::uint8_t emplacement);
    Plugin* plugin(std::uint8_t tranche, std::uint8_t emplacement) const;
    void suivre_ses_gestes(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    // Cherche son plugin, le charge, lui donne son état ; et dit ce qu'il en est.
    std::string garnir(std::uint8_t tranche, std::uint8_t emplacement, const Liste& liste, bool cherche, const Dire& dire);
    void dire_d_elle(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);

    std::array<std::array<Case, EMPLACEMENTS>, TRANCHES> cases_;
};

}  // namespace atelier::plugins
