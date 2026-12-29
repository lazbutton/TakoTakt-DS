// TakoTakt Atelier : quel plugin est dans quel emplacement (un effet, ou à RANG_DU_SYNTHE le synthé d'une piste), dans quel état, d'après ce que l'app en a dit. Au fil des
// ordres. Un pour le projet qui joue, un pour celui qui se construit, un dans l'export.
//
// Il garde ce qu'on lui a dit même quand il ne peut rien en faire : un plugin qui manque garde son état, le rend tel quel,
// et le reçoit s'il arrive (une recherche qui finit).
#pragma once

#include <array>
#include <chrono>
#include <cstdint>
#include <functional>
#include <map>
#include <memory>
#include <optional>
#include <span>
#include <string>
#include <vector>

#include "noyau/bloc.h"
#include "noyau/boutons.h"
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
        // Les boutons (S640) : ce que tiennent les places, celui qui vient de bouger, un morceau de la liste (faux : l'app n'a
        // pas lu le précédent, il est à redire).
        std::function<void(const msg::PluginPlaces&)> tenues;
        std::function<void(const msg::PluginTourne&)> tourne;
        std::function<bool(const msg::PluginBoutons&)> boutons;
        // Et au moteur du son : ce que tiennent les places d'un emplacement, avec les réglages qui en changent (faux : il ne l'a
        // pas pris). Il dit en retour celles que mène un fil ou un pas, un bit chacune.
        std::function<bool(std::uint8_t tranche, std::uint8_t emplacement, const BoutonsTenus&)> tenir;
        std::function<std::uint8_t(std::uint8_t tranche, std::uint8_t emplacement)> menees;
    };

    // Ce que ce message change : effet, effet_deplacer, piste_synthe, plugin, plugin_etat, plugin_etat_charger, plugin_tenir. Un effet « plugin » vient d'être posé dans
    // l'atelier : sa loge est la première des neuves. « cherche » : la liste n'est pas finie, un plugin inconnu peut y
    // arriver. Rend ce qui n'a pas marché (en anglais, pour l'écran), ou rien.
    std::string noter(const msg::Message& m, const Liste& liste, bool cherche, const Dire& dire);
    // La liste a changé : ceux qui manquaient sont peut-être là. « tous » : ceux qu'on avait refusés ou écartés aussi.
    void revoir(const Liste& liste, bool cherche, bool tous, const Dire& dire);
    // De temps en temps (Loge::ronde) : ce qu'ils ont fait, ce qu'on a tourné dans leurs fenêtres, celles qu'on a fermées.
    // Vrai : il y a un plugin, il faut revenir.
    bool ronde(const Dire& dire);

    // ---- Les places et les boutons.
    // Le réglage de cette place vaut maintenant cela, de son côté du moteur : le plugin l'apprend.
    void regler(std::uint8_t tranche, std::uint8_t emplacement, int place, double valeur);
    // On vient de tourner chez ce plugin un bouton que tient une place : elle le suit tout de suite.
    void suivre(Plugin& p, const Dire& dire);
    static void quand_on_tourne(std::function<void(Plugin&)> f);
    // La liste de ses boutons partira par morceaux, à chaque ronde ; vrai tant qu'il en reste à dire.
    void lire_les_boutons(std::uint8_t tranche, std::uint8_t emplacement);
    bool a_des_boutons_a_dire() const;
    // Cette valeur d'un bouton (négative : la sienne), écrite par le plugin ; rien : il n'est pas là, ou n'a pas ce bouton.
    std::optional<msg::PluginValeur> valeur(std::uint8_t tranche, std::uint8_t emplacement, std::uint32_t bouton, double valeur);

    // ---- Les fenêtres (fenetre.h). Une se ferme aussi quand son emplacement change de plugin ou n'en a plus.
    // « visible » faux : elle existe sans être mise à l'écran.
    void ouvrir_fenetre(const msg::PluginOuvrir& o, bool visible, const Dire& dire);
    void fermer_fenetre(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    void fermer_les_fenetres(const Dire& dire);

    // L'état du plugin d'un emplacement ; faux : il n'y en a pas là. « pourquoi » : il n'a pas voulu le donner. Un bouton que mène
    // un fil ou un pas y est à sa base, celle de son réglage : jamais où il en est.
    bool lire(std::uint8_t tranche, std::uint8_t emplacement, msg::PluginEtatDit& etat, std::string& pourquoi, const Dire& dire);
    // Les trames d'un projet (de projet_debut à projet_fin), avec les plugins qu'on entend et leurs états du moment. Ceux qui
    // manquent n'y sont pas : l'export est ce qu'on entend.
    void ajouter_a(std::vector<std::uint8_t>& trames, const Dire& dire);
    // L'inverse, dans l'export : les plugins que disent ces trames, dans l'atelier où elles viennent d'être relues.
    void relire(std::span<const std::uint8_t> trames, const Liste& liste, const Dire& dire);
    // Celui qui ne joue pas alors qu'on l'a dit : son nom, et pourquoi (en anglais). Vide : tous jouent. Un export qui s'en
    // passerait sans le dire rendrait un autre morceau.
    std::string en_defaut() const;

    bool vide() const;
    // Pour l'essai : la loge de cet emplacement, ou nulle.
    Loge* loge(std::uint8_t tranche, std::uint8_t emplacement) const;

private:
    // Ce que tient une place : son bouton, et ce que vaut son réglage, sans ce qui le mène.
    struct Tenue {
        bool tient = false;
        std::uint32_t bouton = 0;
        double base = 0;
    };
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
        std::array<Tenue, PLACES> tenues{};     // ses places, que le plugin soit là ou non
        int boutons_dits = -1;                  // jusqu'où l'on en est de la liste ; négatif : personne ne l'attend
        std::chrono::steady_clock::time_point touche_dite{};
    };
    Case* de(std::uint8_t tranche, std::uint8_t emplacement);
    Plugin* plugin(std::uint8_t tranche, std::uint8_t emplacement) const;
    void suivre_ses_gestes(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    void noter_les_places(const msg::PluginTenir& m, const Dire& dire);
    void tenir(std::uint8_t tranche, std::uint8_t emplacement, std::uint8_t changees, std::uint8_t poser, const Dire& dire);
    void suivre_les_places(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    void dire_les_touches(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    void dire_les_boutons(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);
    void oublier_les_doubles();
    // Ce qu'il y a dans cet emplacement s'en va ; « loge » : celle de ce qui y arrive, ou nulle.
    void vider(std::uint8_t tranche, std::uint8_t emplacement, std::shared_ptr<Loge> loge, const Dire& dire);
    void lire_au_double(Plugin& p, const Loge& l, std::vector<std::uint8_t>& etat, std::string& pourquoi);
    // Cherche son plugin, le charge, lui donne son état ; et dit ce qu'il en est.
    std::string garnir(std::uint8_t tranche, std::uint8_t emplacement, const Liste& liste, bool cherche, const Dire& dire);
    void dire_d_elle(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire);

    std::array<std::array<Case, RANGS_D_EFFET>, TRANCHES> cases_;
    // Un second exemplaire, muet, d'un plugin dont un fil ou un pas mène un bouton (lire_au_double) : un par plugin, chargé la
    // première fois qu'on lit son état.
    std::map<std::string, std::shared_ptr<Plugin>> doubles_;
};

}  // namespace atelier::plugins
