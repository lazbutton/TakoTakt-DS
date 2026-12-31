// TakoTakt Atelier : la console DS. Le cœur de la DS (source/coeur), compilé tel quel : son
// séquenceur, son synthé, sa batterie, à sa fréquence exacte.
//
// Elle rend des blocs de 32 trames en 16 bits, comme moteur_rendre sur la console : aucun échantillon
// n'est touché ici. Le passage à la fréquence de la carte est au rééchantillonneur.
//
// Le cœur garde son état dans des variables globales : une seule console par processus, menée par un
// seul fil à la fois. Ses fonctions ne vont pas dans le rappel de la carte son.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <vector>

#include "ds/sons.h"
#include "noyau/evenement.h"

namespace atelier::ds {

// La fréquence de la DS : son bus divisé par 1024, soit 32 728,498… Hz.
inline constexpr std::uint32_t HORLOGE_DS = 33513982;
inline constexpr std::uint32_t DIVISEUR_DS = 1024;
inline constexpr double FREQUENCE_DS = static_cast<double>(HORLOGE_DS) / DIVISEUR_DS;
inline constexpr int BLOC_DS = 32;          // trames d'un bloc
inline constexpr int PISTES_DS = 5;         // Accords, Basse, Arpège, Mélodie, Batterie
inline constexpr int BATTERIE_DS = 4;       // le rang de la batterie
inline constexpr int FUTS_DS = 3;
inline constexpr int VOIX_DS = 32;
inline constexpr int PAS_PAR_MESURE = 16;
inline constexpr int MESURE_MAX = 1023;     // le départ le plus loin (la position MIDI tient sur 14 bits)

// Où en est la lecture.
struct Place {
    bool lecture = false;
    double pas = 0;             // depuis le début du morceau, avec sa fraction
    int accord = 0;
    int scene = 0;
    int scene_suivante = -1;    // −1 : aucune n'attend
    int mesure_scene = 0;       // la mesure dans le cycle de la scène
    double tempo = 120;
};

// Les voix prises. La batterie n'en prend pas : son compte est celui des fûts qui sonnent, et il
// n'entre pas dans le total.
struct VoixPrises {
    int total = 0;
    std::array<int, PISTES_DS> pistes{};
};

class ConsoleDS {
public:
    // Vide au départ (« Sans titre », aucun pas).
    ConsoleDS();
    ~ConsoleDS();
    ConsoleDS(const ConsoleDS&) = delete;
    ConsoleDS& operator=(const ConsoleDS&) = delete;

    // Relit un projet de la DS (projet_relire, toutes ses versions) dans une console remise à neuf : le
    // même projet rend toujours le même son. Illisible : rend faux, et rien ne change. « sons » : les sons du Lab
    // qu'il nomme ; celui qui n'y est pas manque comme sur une carte qui ne l'a pas (la piste joue ses oscillateurs).
    bool charger(std::span<const std::uint8_t> sds, SonsDuLab sons = {});
    static bool lisible(std::span<const std::uint8_t> sds);
    void charger_demo();
    // Y a-t-il déjà une console dans ce programme ? En faire une seconde l'arrêterait.
    static bool une_la();
    // De quoi la prêter à un export du même programme : tout ce qu'elle joue et tout ce qu'on lui a demandé, mis de côté ;
    // puis repris, à l'arrêt, après que l'autre en a fait ce qu'il voulait.
    struct Etat;
    std::shared_ptr<const Etat> mettre_de_cote() const;
    void reprendre(const Etat& avant);
    static std::vector<std::uint8_t> projet_neuf();     // « Sans titre », aucun pas
    // Le projet tel qu'il joue (coupures, écoute seule et tempo compris), en .sds.
    std::vector<std::uint8_t> projet() const;

    // Lit depuis le premier temps de cette mesure (déjà en lecture : repart de là).
    void lire(int mesure);
    // Arrête : les notes passent en relâche, l'écho s'éteint seul.
    void arreter();
    bool lit() const;
    // Plus rien ne sonne : ni voix, ni frappe, ni écho.
    bool au_repos() const;

    // Rend un bloc : BLOC_DS trames stéréo entrelacées.
    void rendre(std::int16_t* sortie);

    // Jouer à la main. Une vélocité nulle relâche la note. Hors de ses pistes ou de ses fûts : rien.
    void note(int piste, int note, int velocite);
    void frapper(int fut, int velocite);
    void tout_relacher();

    // Une scène part selon le départ du projet (la mesure, aux 4 mesures, à la fin du cycle).
    void scene(int n);
    void couper(int piste, bool muet);
    void couper_fut(int fut, bool muet);
    // L'écoute seule : dès qu'une piste l'a, les autres se taisent. Plusieurs peuvent l'avoir. Comme
    // sur la DS, elle l'emporte sur le muet : une piste coupée et écoutée seule s'entend. Le tirage des
    // chances et les scènes n'en changent pas.
    void ecouter_seule(int piste, bool seule);
    // La piste est jouée par le moteur Atelier : ici elle se tait (ses notes en cours finissent
    // d'elles-mêmes), sans rien changer au reste.
    void cote_atelier(int piste, bool atelier);
    void tempo(double bpm);     // la DS joue à un tempo entier : le plus proche
    void swing(double pour_cent);
    void depart(int quoi);

    // Menée par le séquenceur Atelier : le sien se tait (ni lire, ni scene), et ce qu'elle joue lui vient
    // par « jouer », entre deux blocs. Ses sons, ses réglages et ses coupures restent. Charger un projet la
    // rend à elle-même.
    void menee(bool oui);
    // Un événement du bloc qui vient, « decalage » trames après son début : son synthé prend les notes au
    // début d'un bloc et les frappes à leur trame, comme quand son propre séquenceur les décide. Une note,
    // une frappe ; un arrêt (tranche : une piste, ou plus de quatre : toutes) ; une scène, dont elle
    // note les coupures. Le reste ne la regarde pas.
    void jouer(const Evenement& e, int decalage);
    // Les cibles qui jouent, une par bit (les pistes, puis les fûts) : les autres sont coupées.
    void coupures(std::uint32_t jouent);
    void pas_commence(std::uint32_t k, int trame);
    void duree_du_pas(int n);

    Place place() const;
    VoixPrises voix() const;
    // La longueur d'un tour, en mesures : après lui, les accords, les pistes et la batterie se retrouvent
    // ensemble à leur début. Au plus TOUR_MAX (sinon : le plus long d'entre eux).
    int tour() const;
    // Le bloc, compté depuis lire(0), où tombe le premier temps de cette mesure, au tempo du projet.
    std::uint64_t bloc_de_la_mesure(int mesure) const;
    // Le nom d'une piste (« Accords »…).
    static const char* nom_piste(int piste);
    // La piste s'entend : pas coupée, pas mise à l'écart par une écoute seule, et elle a de quoi jouer.
    bool s_entend(int piste) const;

    static constexpr int TOUR_MAX = 64;

private:
    void remettre_a_neuf(SonsDuLab sons = {});
    void appliquer_ecoutes();
    bool sonne(int piste) const;
    void relacher(int piste);
    std::unique_ptr<Etat> e_;
};

}  // namespace atelier::ds
