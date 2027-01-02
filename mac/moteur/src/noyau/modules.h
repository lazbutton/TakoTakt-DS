// TakoTakt Atelier : les interfaces des modules du son. FIGÉES : une dizaine de fiches codent contre
// elles en même temps. On y ajoute à la fin (une méthode qui a un corps par défaut), on n'y change rien.
//
// Les règles communes :
//   - preparer() tourne hors du fil du son, avant toute autre méthode : c'est là, et dans le
//     constructeur, qu'on alloue, qu'on calcule ses tables, qu'on demande ses ports (noyau/ports.h).
//     Il peut revenir (la carte a changé de fréquence) : il remet alors tout à neuf.
//   - tout le reste tourne dans le fil du son et porte [[clang::nonblocking]] : ni allocation, ni
//     verrou, ni appel système, ni journal. Le compilateur le refuse, RealtimeSanitizer le vérifie.
//   - un module ne garde aucun état hors de lui-même (ni variable globale, ni static) : il en existe un
//     par voix ou par emplacement, et deux pistes se calculent en même temps dans deux fils.
//   - tout est en double. Les réglages arrivent dans leur unité, une valeur par trame (lot.r), déjà
//     lissés et modulés : un module ne les lisse pas une seconde fois.
//   - le hasard vient d'un Hasard semé par DebutNote::graine ou Contexte::graine, jamais d'ailleurs.
//
// Un module s'inscrit lui-même (fabrique::Inscription, plus bas) : aucun fichier commun à modifier.
// Le mode d'emploi de chaque sorte, avec son exemple : voix/LISEZMOI.md, effets/LISEZMOI.md,
// batterie/LISEZMOI.md.
#pragma once

#include <cstdint>
#include <memory>

#include "noyau/bloc.h"
#include "noyau/evenement.h"

namespace atelier {

struct PlanGrille;
struct ReglagesFil;
namespace batterie {
struct Echantillon;
}
namespace mixage {
struct NiveauxDesVoix;
}

// Un unisson de voix entières (melange.unisson « Voix », comme sur la DS) : chaque unité sort seule des
// oscillateurs, en mono, sans son gain ni son côté, pour avoir sa saturation et son filtre à elle. Ses
// gains de chaque côté viennent après les filtres : n + 1 valeurs, au début du lot puis à la fin de
// chaque trame, à mener en ligne droite.
struct VoixEntieres {
    static constexpr int MAX = 7;
    int n = 0;                                  // combien de voix (0 : aucune)
    const double* son[MAX] = {};                // lot.nh échantillons chacune, à la fréquence haute
    const double* gain_g[MAX] = {};
    const double* gain_d[MAX] = {};
};

// Les oscillateurs d'une voix : tout ce qui fabrique son onde avant les filtres (les trois
// oscillateurs, leur unisson, leurs modes, le sous-oscillateur, le bruit, leur mélange).
class Oscillateur {
public:
    virtual ~Oscillateur() = default;
    virtual void preparer(const Contexte& ctx) = 0;
    // Une note commence sur cette voix. « liee » : la précédente n'est pas relâchée, la phase continue.
    virtual void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] = 0;
    // Écrit lot.nh échantillons de chaque côté, à la fréquence haute. La hauteur est lot.hauteur (une
    // valeur par trame, à mener en ligne droite d'une trame à l'autre).
    virtual void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] = 0;
    // Après rendre() : les voix entières de ce lot, s'il y en a (melange.unisson « Voix ») ; nul sinon.
    // « gauche » et « droite » sont alors à zéro : tout le son est dans les voix, pour Filtre::rendre_voix.
    virtual const VoixEntieres* voix_entieres() const noexcept [[clang::nonblocking]] { return nullptr; }
};

// Les voix entières, chacune à ses gains, ajoutées dans « gauche » et « droite » (lot.nh échantillons).
inline void sommer_voix(const Lot& lot, const VoixEntieres& v, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const int facteur = lot.ctx->facteur;
    for (int u = 0; u < v.n; u++) {
        const double* son = v.son[u];
        for (int i = 0; i < lot.n; i++) {
            double g = v.gain_g[u][i], d = v.gain_d[u][i];
            const double pg = (v.gain_g[u][i + 1] - g) * lot.ctx->inv_facteur, pd = (v.gain_d[u][i + 1] - d) * lot.ctx->inv_facteur;
            for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                g += pg;
                d += pd;
                gauche[j] += son[j] * g;
                droite[j] += son[j] * d;
            }
        }
    }
}

// Les filtres d'une voix : les deux filtres et leur routage.
class Filtre {
public:
    virtual ~Filtre() = default;
    virtual void preparer(const Contexte& ctx) = 0;
    // Une note commence : une note liée garde la mémoire des filtres, une autre la vide.
    virtual void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] = 0;
    // Filtre sur place lot.nh échantillons de chaque côté, à la fréquence haute.
    virtual void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] = 0;
    // Un unisson de voix entières : filtre chaque voix à part s'il sait le faire, et rend leur somme, chacune
    // à ses gains, dans « gauche » et « droite » (à zéro en arrivant). Sans cela : leur somme, puis rendre().
    virtual void rendre_voix(const Lot& lot, const VoixEntieres& voix, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        sommer_voix(lot, voix, gauche, droite);
        rendre(lot, gauche, droite);
    }
};

// Où en est une enveloppe (S812) : son segment, compté comme dans « enveloppes » (0 : au repos ; 1 : le délai ; 2 : l'attaque ;
// 3 : le palier ; 4 : le déclin ; 5 : le maintien ; 6 : la relâche), la part qui en est faite, et ce qu'elle vaut, de 0 à 1.
struct OuEnveloppe {
    std::uint8_t segment = 0;
    double place = 0, niveau = 0;
};

// Une source de modulation : une enveloppe, un LFO, le suiveur… Elle écrit une valeur par trame sur le
// bus ; la grille (voix/modulation/grille.h) la mène aux réglages. De 0 à 1 pour une source d'un seul
// signe (enveloppe, vélocité, macro, suiveur, molette, toucher), de −1 à 1 pour les autres (LFO, note,
// hasard) : bipolaire() de noyau/grille.h le dit.
class SourceModulation {
public:
    virtual ~SourceModulation() = default;
    virtual void preparer(const Contexte& ctx) = 0;
    // Pour une source de voix : la note commence, puis est relâchée. Jamais appelés pour une source de piste.
    virtual void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] = 0;
    virtual void relacher() noexcept [[clang::nonblocking]] = 0;
    // Elle garde un échantillon qui n'est pas un nombre (noyau/garde.h) : elle repart de rien, comme à une note neuve. Une
    // source de piste, qu'aucune note ne fait repartir, le dit elle-même si elle garde quelque chose.
    virtual void repartir() noexcept [[clang::nonblocking]] { attaquer(DebutNote{}); }
    // Écrit lot.n valeurs. Pour une source de piste, lot.hauteur est nul.
    virtual void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] = 0;
    // L'enveloppe de l'ampli seulement : relâchée et revenue à zéro, la voix est rendue aux autres.
    virtual bool finie() const noexcept [[clang::nonblocking]] { return false; }
    // Un LFO : où il en est dans son cycle, de 0 à 1, à la fin du dernier lot rendu ; négatif : pas de cycle.
    virtual double phase() const noexcept [[clang::nonblocking]] { return -1; }
    // Une enveloppe : où elle en est, à la fin du dernier lot rendu.
    virtual OuEnveloppe ou_en_est_elle() const noexcept [[clang::nonblocking]] { return {}; }
};

// Un effet, dans un emplacement d'une tranche. Il rend le son traité seul : le mélange avec le son
// d'entrée (son réglage « melange »), la coupure (emplacement.actif) et le retard du son d'entrée sont
// faits par l'emplacement (effets/chaine.h). À 0 % de mélange la sortie est donc l'entrée, retardée de
// retard().
class Effet {
public:
    virtual ~Effet() = default;
    virtual void preparer(const Contexte& ctx) = 0;
    // Oublie tout son passé (ses lignes à retard, ses filtres) : il vient d'être posé, ou la lecture repart.
    virtual void vider() noexcept [[clang::nonblocking]] = 0;
    // Traite sur place lot.n trames, à la fréquence de la carte. lot.r[n] : son réglage « n ».
    virtual void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] = 0;
    // Son retard, en trames de la carte, un nombre entier qui ne change pas tant que preparer() ne revient pas.
    virtual int retard() const noexcept [[clang::nonblocking]] { return 0; }
    // Un effet de dynamique : de combien il baisse le son en ce moment, en dB (0 ou plus), pour l'écran.
    virtual double reduction_db() const noexcept [[clang::nonblocking]] { return 0; }
    // Le plus long silence que sa sortie peut faire, son entrée finie, avant de sonner encore : une répétition
    // d'écho. Passé ce temps de silence, la chaîne le croit éteint et ne le calcule plus. En secondes. (Huit : une
    // mesure entière à 40 BPM en fait six.)
    virtual double silence_s() const noexcept [[clang::nonblocking]] { return 8; }
};

// Où un instrument rend un lot : à la fréquence de la carte. « gauche » et « droite » sont à écrire.
// Les envois sont à zéro en arrivant : ce qu'il y ajoute part aux retours Écho et Réverbe sans passer
// par les effets de sa piste (les envois propres à chaque fût).
struct SortieInstrument {
    double* gauche = nullptr;
    double* droite = nullptr;
    double* echo[2] = {nullptr, nullptr};
    double* reverbe[2] = {nullptr, nullptr};
};

// Ce qui joue les notes d'une piste : le synthé à voix (voix/synthe.h), la batterie.
class Instrument {
public:
    virtual ~Instrument() = default;
    virtual void preparer(const Contexte& ctx) = 0;
    // Un événement de sa piste (NoteJouee, NoteRelachee, Frappe, Arret : tout relâcher). Appelé au
    // début du tour, pour tous ceux du tour, dans l'ordre, et toujours par le même fil, une piste
    // après l'autre : c'est le moment de prendre une voix. L'instrument les garde, et joue chacun
    // quand arrive le lot dont le début (lot.debut) est son instant (evenement.quand).
    virtual void evenement(const Evenement& e) noexcept [[clang::nonblocking]] = 0;
    // Rend lot.n trames à la fréquence de la carte. Peut tourner dans un autre fil que evenement(), jamais
    // en même temps que lui ; deux pistes le font en même temps.
    virtual void rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] = 0;
    // Les voix qui sonnent.
    virtual int voix() const noexcept [[clang::nonblocking]] = 0;
    // Plus rien ne sonne ni ne sonnera sans un nouvel événement : la piste saute son calcul.
    virtual bool au_repos() const noexcept [[clang::nonblocking]] = 0;
    // Son retard, en trames de la carte.
    virtual int retard() const noexcept [[clang::nonblocking]] { return 0; }
    // Les sources de modulation de sa dernière voix (sources()[numéro][i]), pour un fil qui mène une
    // source de voix à un réglage de la piste (un effet) ; nul : aucune.
    virtual const double* const* sources() const noexcept [[clang::nonblocking]] { return nullptr; }
    // La hauteur de sa dernière voix pendant le dernier lot rendu (en demi-tons, 60 = C3, glissé et molette
    // compris : lot.n valeurs), pour un effet de la piste qui suit la note (lot.hauteur) ; nul : elle ne sonne
    // pas, ou l'instrument n'a pas de hauteur (la batterie).
    virtual const double* hauteur() const noexcept [[clang::nonblocking]] { return nullptr; }
    // La batterie : le son de ce fût pendant le dernier lot rendu (mono, lot.n valeurs), que suivent le
    // suiveur et la pompe des autres pistes ; nul : pas de fût de ce rang.
    virtual const double* fut(int f) const noexcept [[clang::nonblocking]] {
        (void)f;
        return nullptr;
    }
    // Les fils de sa piste (noyau/grille.h) : le plan (nul : aucun fil) et les réglages de chaque fil, par
    // place. Le plan vit tant qu'un autre n'est pas venu le remplacer ; les réglages, autant que la piste.
    virtual void fils(const PlanGrille* plan, const ReglagesFil* reglages) noexcept [[clang::nonblocking]] {
        (void)plan;
        (void)reglages;
    }
    // Les réglages de sa piste, tels que lot.r les donne : la même table, qui vit autant que lui. Pour en
    // lire un dans evenement() (table[port][0] : sa valeur au dernier lot rendu).
    virtual void reglages(const double* const* table) noexcept [[clang::nonblocking]] { (void)table; }
    // Un échantillon qui n'est pas un nombre est sorti de lui (noyau/garde.h) : il jette tout ce qu'il garde d'un lot à
    // l'autre et repart. Une note tenue se refait entendre, depuis son attaque.
    virtual void repartir() noexcept [[clang::nonblocking]] {}
    // Les sondes de l'écran : à partir du prochain lot, noter là le son de chaque étage de sa dernière voix
    // (nul : plus rien). Elles ne changent rien au son.
    virtual void sonder(EtagesVoix* etages) noexcept [[clang::nonblocking]] { (void)etages; }
    // La source de modulation de ce numéro dans sa dernière voix (nul : aucune ne sonne, ou elle n'y est pas).
    virtual const SourceModulation* source(std::uint8_t numero) const noexcept [[clang::nonblocking]] {
        (void)numero;
        return nullptr;
    }
    // Sa piste a changé de sorte (piste.sorte) : un autre la joue. Il rend d'un coup tout ce qu'il tenait, et ne garde rien
    // pour le jour où il y reviendra. Dans le fil d'evenement(), entre deux tours.
    virtual void taire() noexcept [[clang::nonblocking]] {}
    // On va lui demander sa fin en avance (Tranche::rendre_la_fin) : ce qu'il lit du dehors n'est pas encore arrivé.
    virtual void finir() noexcept [[clang::nonblocking]] {}
    // Un kit : le sample de ce fût (nul : il n'en a plus), à partir de la frappe suivante. Il reste à la tranche, qui ne le
    // rend que quand plus personne ne le lit : lit_echantillon() le demande, lacher_echantillon() l'impose, sans fondu.
    virtual void echantillon(int fut, const batterie::Echantillon* e) noexcept [[clang::nonblocking]] {
        (void)fut;
        (void)e;
    }
    virtual bool lit_echantillon(const batterie::Echantillon* e) const noexcept [[clang::nonblocking]] {
        (void)e;
        return false;
    }
    virtual void lacher_echantillon(const batterie::Echantillon* e) noexcept [[clang::nonblocking]] { (void)e; }
    // Comme sonder(), pour les niveaux (mixage/etages.h) : à chaque lot rendu, écrire là ceux de toutes ses voix ensemble (nul :
    // plus rien). Qui n'a pas de voix à nous n'y écrit rien.
    virtual void mesurer(mixage::NiveauxDesVoix* niveaux) noexcept [[clang::nonblocking]] { (void)niveaux; }
};

// La fabrique : qui fait quoi. Un module s'inscrit par une variable de fichier, dans son .cpp :
//
//   namespace { const fabrique::Inscription moi(fabrique::VRAI, +[]() -> std::unique_ptr<Oscillateur> { return std::make_unique<MesOscillateurs>(); }); }
//
// Pour les oscillateurs, les filtres, une source et la batterie, le plus haut rang l'emporte : les
// exemples de l'ossature sont au rang EXEMPLE, un vrai module prend VRAI et les remplace sans y toucher.
namespace fabrique {

inline constexpr int EXEMPLE = 0;
inline constexpr int VRAI = 1;

// Une source vit dans chaque voix (une enveloppe, un LFO recalé à la note) ou une fois par piste (le suiveur).
enum class Niveau : std::uint8_t { voix, piste };

using FaitOscillateur = std::unique_ptr<Oscillateur> (*)();
using FaitFiltre = std::unique_ptr<Filtre> (*)();
using FaitSource = std::unique_ptr<SourceModulation> (*)(std::uint8_t numero);
using FaitEffet = std::unique_ptr<Effet> (*)();
using FaitInstrument = std::unique_ptr<Instrument> (*)();

struct Inscription {
    Inscription(int rang, FaitOscillateur f);
    Inscription(int rang, FaitFiltre f);
    // « numero » : celui de la source (reg::source::lfo1…).
    Inscription(int rang, std::uint8_t numero, Niveau niveau, FaitSource f);
    // « sorte » : le code du module de l'effet (reg::code_module::saturation…). Un seul par sorte.
    Inscription(std::uint8_t sorte, FaitEffet f);
    // Le kit : la batterie (la piste 4), et toute autre piste qui en est un.
    Inscription(int rang, FaitInstrument f);
};

// Combien se sont inscrits. L'éditeur de liens jette d'une archive un fichier que rien n'appelle : le moteur serait muet, sans
// rien dire (embarque/LISEZMOI.md).
int inscrits();

std::unique_ptr<Oscillateur> oscillateur();
std::unique_ptr<Filtre> filtre();
// Nul : personne ne fait cette source (elle vaut alors zéro).
std::unique_ptr<SourceModulation> source(std::uint8_t numero);
Niveau niveau_de(std::uint8_t numero);
// Nul : personne ne fait cet effet (le moteur répond « ignore »).
std::unique_ptr<Effet> effet(std::uint8_t sorte);
std::unique_ptr<Instrument> batterie();

// Pour les essais de l'ossature : ne prendre que les exemples, quoi qu'il soit inscrit d'autre. Leurs
// mesures ne changent pas quand un vrai module arrive.
void exemples_seulement(bool oui);
// Pour un essai : met cet effet à la place de celui de la sorte, et rend celui d'avant, à remettre à la fin.
FaitEffet remplacer_effet(std::uint8_t sorte, FaitEffet f);

}  // namespace fabrique

}  // namespace atelier
