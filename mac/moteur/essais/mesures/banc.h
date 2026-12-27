// TakoTakt Atelier : le banc de mesure. De quoi chiffrer un son avant de l'écouter.
//
// Le mode d'emploi, mesure par mesure, avec un exemple : essais/mesures/LISEZMOI.md. Chaque mesure a
// son essai contre un signal connu (essais/mesures/banc_essais.cpp) : elle le retrouve à 0,1 dB près,
// et le plus souvent à 0,001.
//
// Les niveaux sont en dB par rapport à la pleine échelle : un sinus d'amplitude 1 fait 0 dB. Les
// signaux sont des std::vector<double>, un canal ; un Son en porte deux et sa fréquence.
#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <utility>
#include <vector>

#include "noyau/atelier.h"

namespace atelier::banc {

using Signal = std::vector<double>;

struct Son {
    Signal g, d;
    double frequence = 48000;
    // Les secondes à partir de « debut » (pour laisser passer une attaque avant de mesurer).
    Son depuis(double debut_s, double duree_s = 1e9) const;
    Signal mono() const;        // la moyenne des deux côtés
};

inline constexpr double SILENCE_DB = -400;
double en_db(double amplitude);

// ---- Fabriquer un signal connu.
Signal sinus(double hz, double amplitude, double frequence, std::size_t n, double phase = 0);
Signal silence(std::size_t n);
// Du bruit blanc semé, de −amplitude à amplitude.
Signal bruit(double amplitude, std::size_t n, std::uint64_t graine = 1);
Signal somme(const Signal& a, const Signal& b);

// ---- Les niveaux.
struct Niveaux {
    double crete_db = SILENCE_DB;
    double rms_db = SILENCE_DB;
};
Niveaux niveaux(const Signal& s);

// ---- Le spectre. Fenêtre de Blackman-Harris à 7 termes : ses lobes sont sous −180 dB, ce qu'on lit
// à −130 dB est bien dans le signal. La longueur est ramenée à une puissance de 2 (la fin est coupée).
struct Spectre {
    std::vector<double> db;     // une case tous les « pas » Hz, de 0 à la moitié de la fréquence (quatre fois plus
                                // fin que la longueur du signal ne le demande : une raie s'y lit à 0,02 dB près)
    double pas = 0;
    // Le niveau le plus haut entre deux fréquences, et où.
    double pic(double de_hz, double a_hz, double* ou_hz = nullptr) const;
};
Spectre spectre(const Signal& s, double frequence);
// Le niveau exact d'une raie de cette fréquence (un sinus de cette hauteur dans le signal) : juste même
// si elle ne tombe pas sur une case du spectre.
double raie_db(const Signal& s, double frequence, double hz);
// La hauteur d'un son tenu, en Hz, cherchée autour de « vers_hz » (à un demi-ton près) : juste à mieux
// qu'un centième de cent. Et l'écart entre deux hauteurs, en cents.
double hauteur_hz(const Signal& s, double frequence, double vers_hz);
double cents(double hz, double reference_hz);

// ---- Le repliement : dans un son de fondamentale f0, tout ce qui n'est pas une de ses harmoniques.
struct Repliement {
    double pire_db = SILENCE_DB;        // la plus forte raie étrangère, par rapport à la plus forte harmonique
    double pire_hz = 0;
    double total_db = SILENCE_DB;       // toute l'énergie étrangère, par rapport à celle des harmoniques
};
// Cherche jusqu'à « jusqu_a_hz » (20 kHz : ce qu'on entend). Le signal doit être tenu, sans attaque ni fin.
Repliement repliement(const Signal& s, double frequence, double f0, double jusqu_a_hz = 20000);

// ---- La distorsion : les harmoniques 2 à N d'un sinus de fréquence f0, par rapport à lui (THD, en dB).
double distorsion_db(const Signal& s, double frequence, double f0, int harmoniques = 10);

// ---- La réponse en fréquence d'un traitement : son gain à une fréquence, mesuré avec un sinus.
// « traiter » reçoit un sinus et rend ce qu'il devient (même longueur) ; ce qui est mesuré est la
// seconde moitié, une fois le régime établi. « neuf » remet le traitement à zéro entre deux fréquences.
using Traitement = std::function<Signal(const Signal& entree)>;
double gain_db(const Traitement& traiter, double frequence, double hz, std::size_t n = 32768, double amplitude = 0.5);
// La même à plusieurs fréquences : des paires (Hz, dB).
std::vector<std::pair<double, double>> reponse(const Traitement& traiter, double frequence, const std::vector<double>& hz);
// Des fréquences réparties comme l'oreille les entend, de « de » à « a ».
std::vector<double> frequences_log(double de_hz, double a_hz, int nombre);

// ---- L'enveloppe : le volume au fil du temps.
// La crête de chaque tranche de « pas_ms » millisecondes.
Signal enveloppe(const Signal& s, double frequence, double pas_ms = 1);
// Le temps, en ms, où le volume passe pour la première fois au-dessus (ou, « descend », pour la dernière
// fois au-dessus) de cette part de sa crête. −1 : jamais.
double instant_ms(const Signal& s, double frequence, double part, bool descend = false);

// ---- Les clics : le plus grand saut d'un échantillon au suivant (en dB), et le plus grand écart à la
// ligne droite entre ses deux voisins (une cassure). Un son lisse de fréquence f et d'amplitude A ne
// saute pas de plus de 2π·f·A / fréquence : au-delà, c'est un clic.
double saut_db(const Signal& s);
double cassure_db(const Signal& s);

// ---- L'essai du nul : ce qui reste de a − b, par rapport au niveau de a (RMS, en dB). « retard » : b
// est en retard de tant d'échantillons sur a. −400 : les deux sont les mêmes.
double nul_db(const Signal& a, const Signal& b, int retard = 0);
// Le retard de b sur a, en échantillons, cherché de 0 à « au_plus » : celui qui les fait le mieux se recouvrir.
int retard_de(const Signal& a, const Signal& b, int au_plus);

// ---- Les nombres dénormaux qu'un signal contient (il ne devrait y en avoir aucun).
std::size_t denormaux(const Signal& s);
// Fait tourner « f » sans la coupure des dénormaux, le temps de vérifier qu'un module n'en fabrique pas.
void avec_denormaux(const std::function<void()>& f);

// ---- L'empreinte d'un rendu : la même pour deux rendus identiques au bit près.
std::uint64_t empreinte(const Son& s);

// ---- Le coût : le temps de calcul que prend « f », en secondes (celui du processeur, pas de l'horloge :
// la machine peut être chargée). « tout » : en comptant tous les fils du programme.
double calcul_s(const std::function<void()>& f, bool tout = false);
// Vrai quand les essais sont compilés avec un sanitaire (AddressSanitizer, RealtimeSanitizer). Le temps de
// calcul n'y dit plus rien du coût : une borne de coût ne s'affirme que sans eux.
bool sous_sanitaire();
// Écrit une ligne de mesure, alignée : « quoi » et la part d'un cœur que prennent « calcul » secondes de
// calcul pour « son » secondes de son.
void dire_cout(const std::string& quoi, double calcul, double son);

// ---- L'établi : un moteur Atelier hors ligne, pour mesurer un module en situation.
//   banc::Etabli e;                                   // 48 kHz, un fil, les vrais modules
//   e.regler(0, "filtre1.coupure", 800);              // un réglage de la piste 0, par son identifiant
//   e.note(0, 60, 100);  Son a = e.rendre(1.0);       // une seconde tenue
//   e.relacher(0, 60);   Son b = e.rendre(0.5);
struct OptionsEtabli {
    double frequence = 48000;
    int fils = 0;
    bool exemples = false;          // ne prendre que les modules d'exemple de l'ossature
    std::uint64_t graine = 1;
    int facteur = 0;                // la puissance (S404) : 8, 4 ou 2 ; 0 : celle du Mac
};
class Etabli {
public:
    explicit Etabli(const OptionsEtabli& o = {});
    ~Etabli();
    Atelier& moteur() { return *moteur_; }
    // Les réglages passent tout de suite (sans glisser) tant qu'aucun son n'a été rendu depuis neuf().
    void regler(int tranche, const std::string& id, double valeur, int rang = 0);
    void note(int piste, int note, int velocite = 100);
    void relacher(int piste, int note);
    void frapper(int fut, int velocite = 100);
    // Pose un effet du registre par le nom de son module (« saturation ») ; faux : personne ne le fait.
    bool effet(int tranche, int emplacement, const std::string& module);
    void fil(int piste, int place, int source, const std::string& cible, double quantite, int cible_rang = 0);
    Son rendre(double secondes);
    // Tout repart de rien : un autre projet, aux valeurs par défaut.
    void neuf();
    double frequence() const { return options_.frequence; }

private:
    OptionsEtabli options_;
    std::unique_ptr<Atelier> moteur_;
    bool projet_ouvert_ = false;
};

// ---- Un effet seul, dans son emplacement : pour les cinq vérifications que tout effet doit passer.
struct MesuresEffet {
    double nul_a_zero_db = 0;       // à 0 % de mélange, ce qui reste de sortie − entrée (retard compté) : sous −120
    double coupe_db = 0;            // emplacement.actif à 0 : pareil
    // La plus forte cassure du son (par rapport à sa crête) quand chaque réglage continu va d'un bout à
    // l'autre de sa course, sur un sinus grave qui ne s'arrête pas ; et la même mesure sans rien toucher :
    // ce que l'effet fait de lui-même (−74 dB s'il laisse le sinus pur).
    double clic_db = SILENCE_DB;
    double clic_reference_db = SILENCE_DB;
    // Changer un réglage ne clique pas : pas plus de cassure que ce que l'effet fait déjà seul, ou sous
    // −30 dB. Un saut franc de 0,3 dB au sommet de l'onde fait −30 dB, un saut de 3 dB −11 ; la rampe de
    // 10 ms de la table des réglages, sur 70 dB de course, −35.
    bool sans_clic() const { return clic_db < std::max(-30.0, clic_reference_db + 6); }
    std::size_t denormaux = 0;      // dans sa sortie, après une impulsion puis dix secondes de silence
    int retard_annonce = 0;
    int retard_mesure = 0;          // celui du son traité à 100 % de mélange (−1 : il ne se mesure pas : l'effet n'a rien de l'entrée)
    double cout = 0;                // la part d'un cœur, à 48 kHz, sur du bruit
};
// « module » : le nom du module de l'effet dans le registre. « reglages » : ceux à poser d'abord (par
// leur identifiant), pour mesurer l'effet dans un état donné.
MesuresEffet mesurer_effet(const std::string& module, const std::vector<std::pair<std::string, double>>& reglages = {});
// Passe un son dans un effet posé seul sur une tranche (le fader à 0 dB, rien d'autre) : pour toute
// autre mesure, et pour l'avant / après à écouter.
Son passer_effet(const std::string& module, const std::vector<std::pair<std::string, double>>& reglages, const Son& entree);

// ---- À écouter : écrit un WAV dans mac/build/ecoute/<dossier>/<nom>.wav (make -C mac ecoute).
bool ecouter(const std::string& dossier, const std::string& nom, const Son& s);

}  // namespace atelier::banc
