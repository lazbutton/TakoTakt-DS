// TakoTakt Atelier : ce que joue le séquenceur. Le morceau, ses accords, ses scènes, le motif de
// chaque piste, ses pas, les frappes des fûts, et ce que des pas verrouillent.
//
// Les noms sont ceux du registre (contrats/reglages/morceau.json et pas.json), et les valeurs dans
// son unité. Tout est d'une taille fixe : le fil du son change un pas sans rien allouer. Un Morceau
// est gros (~1 Mo) : il se construit hors du fil du son, et jamais sur la pile.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>

#include "noyau/bloc.h"
#include "registre_gen.h"

namespace atelier::sequence {

// Les tranches et les cibles sont celles du moteur (noyau/bloc.h) : huit pistes, la batterie comprise.
using atelier::CIBLES;
using atelier::FUTS;
using atelier::PISTES;
inline constexpr int BATTERIE = reg::tranche::batterie;
inline constexpr int PAS = static_cast<int>(reg::nb::pas);
static_assert(PISTES == reg::nb::pistes && FUTS == reg::nb::futs && TRANCHES == reg::tranche::NOMBRE && PISTE_BATTERIE == BATTERIE);

// Une voie est une rangée de pas : les quatre premiers instruments, les huit fûts de la batterie, les trois instruments de
// plus, puis les huit fûts du kit que peut être chacune des sept autres pistes (S116). Une piste a donc deux rangées, celle
// d'un instrument et celle d'un kit : piste.sorte dit laquelle joue (Morceau::vit). Le hasard d'un pas vient de sa voie :
// celles d'avant n'ont pas bougé.
inline constexpr int VOIE_DE_PLUS = BATTERIE + FUTS;
inline constexpr int VOIE_DE_KIT = VOIE_DE_PLUS + INSTRUMENTS - BATTERIE;
inline constexpr int VOIES = VOIE_DE_KIT + INSTRUMENTS * FUTS;
// Ce que joue un morceau : une rangée par instrument, huit par kit.
inline constexpr int VOIES_VIVANTES = PISTES * FUTS;
constexpr bool est_un_fut(int voie) noexcept [[clang::nonblocking]] { return (voie >= BATTERIE && voie < VOIE_DE_PLUS) || voie >= VOIE_DE_KIT; }
// Son rang dans son kit, si c'est un fût.
constexpr int fut_de(int voie) noexcept [[clang::nonblocking]] { return voie < VOIE_DE_PLUS ? voie - BATTERIE : (voie - VOIE_DE_KIT) % FUTS; }
// La tranche d'une voie ; la voie d'un instrument, celle d'un fût.
constexpr int piste_de(int voie) noexcept [[clang::nonblocking]] {
    if (voie >= VOIE_DE_KIT) {
        const int rang = (voie - VOIE_DE_KIT) / FUTS;
        return rang < BATTERIE ? rang : rang - BATTERIE + PISTE_DE_PLUS;
    }
    return voie < BATTERIE ? voie : (voie < VOIE_DE_PLUS ? BATTERIE : voie - VOIE_DE_PLUS + PISTE_DE_PLUS);
}
constexpr int voie_de(int tranche) noexcept [[clang::nonblocking]] { return tranche < BATTERIE ? tranche : tranche - PISTE_DE_PLUS + VOIE_DE_PLUS; }
constexpr int voie_du_fut(int tranche, int fut) noexcept [[clang::nonblocking]] {
    if (tranche == BATTERIE) return BATTERIE + fut;
    return VOIE_DE_KIT + (tranche < BATTERIE ? tranche : tranche - PISTE_DE_PLUS + BATTERIE) * FUTS + fut;
}
static_assert(voie_du_fut(TRANCHES - 1, FUTS - 1) == VOIES - 1 && piste_de(VOIES - 1) == TRANCHES - 1 && voie_de(TRANCHES - 1) == VOIE_DE_KIT - 1);

// Une boucle dure un tour au plus, huit mesures à la double croche ; une boucle courte, la moitié d'un tour (pas_ecrit).
inline constexpr int PAS_PAR_MOITIE = 64, PAS_PAR_TOUR = 2 * PAS_PAR_MOITIE;
// Le rang d'une frappe dans son kit (la portée frappe du registre), par blocs de soixante-quatre pas : ceux des huit fûts
// d'abord, à leurs places d'avant S730 ; puis les soixante-quatre d'après, et ainsi de suite (S730, S831).
constexpr int rang_de_la_frappe(int fut, int k) noexcept [[clang::nonblocking]] { return (k / PAS_PAR_MOITIE * FUTS + fut) * PAS_PAR_MOITIE + k % PAS_PAR_MOITIE; }
constexpr int fut_du_rang(int rang) noexcept [[clang::nonblocking]] { return rang / PAS_PAR_MOITIE % FUTS; }
constexpr int pas_du_rang(int rang) noexcept [[clang::nonblocking]] { return rang / (FUTS * PAS_PAR_MOITIE) * PAS_PAR_MOITIE + rang % PAS_PAR_MOITIE; }
static_assert(rang_de_la_frappe(7, 63) == 511 && rang_de_la_frappe(0, 64) == 512 && fut_du_rang(FUTS * PAS - 1) == FUTS - 1 && pas_du_rang(FUTS * PAS - 1) == PAS - 1);

// Le numéro d'un pas dans sa tranche, tel que le prennent les verrous : son rang. Une frappe d'un kit de plus vient après
// les pas de l'instrument que sa piste peut être aussi.
constexpr std::uint16_t numero_de_la_frappe(int tranche, int rang) noexcept [[clang::nonblocking]] {
    return static_cast<std::uint16_t>(tranche == BATTERIE ? rang : PAS + rang);
}

// Les deux cent cinquante-six pas d'une piste font seize variations de seize, A à P (S510, S730, S831). Celle que joue sa
// boucle est l'endroit où elle commence à lire. Une boucle de soixante-quatre pas au plus tourne dans les quatre lettres où
// elle commence, A à D, E à H, I à L ou M à P : de D elle passe à A, comme avant que E à H existent ; de H, à E. Plus longue,
// elle tourne dans les huit où elle commence, A à H ou I à P : de H elle passe à A, comme avant que I à P existent.
inline constexpr int PAS_PAR_VARIATION = 16;
inline constexpr int VARIATIONS = PAS / PAS_PAR_VARIATION;
constexpr int pas_ecrit(int variation, int k, int tour) noexcept [[clang::nonblocking]] {
    const int de = variation * PAS_PAR_VARIATION;
    return de / tour * tour + (de % tour + k) % tour;
}
static_assert(PAS == 2 * PAS_PAR_TOUR && pas_ecrit(3, 16, PAS_PAR_MOITIE) == 0 && pas_ecrit(7, 16, PAS_PAR_MOITIE) == 64 && pas_ecrit(3, 16, PAS_PAR_TOUR) == 64);
static_assert(pas_ecrit(7, 16, PAS_PAR_TOUR) == 0 && pas_ecrit(15, 16, PAS_PAR_MOITIE) == 192 && pas_ecrit(15, 16, PAS_PAR_TOUR) == 128);

// Une cible se coupe ou s'écoute seule. Un ensemble de cibles est un masque, un bit par cible.
inline constexpr std::uint16_t TOUTES = 0xFFFF;
static_assert(TOUTES == (1u << CIBLES) - 1);

// Le temps musical se compte en impulsions, 24 par noire, comme sur la DS.
inline constexpr int IMPULSIONS_NOIRE = 24;
inline constexpr int IMPULSIONS_MESURE = 4 * IMPULSIONS_NOIRE;
// Ce que dure un pas, selon motif.division : 1/4, 1/8, 1/8 T, 1/16, 1/32.
inline constexpr std::array<int, 5> DIVISIONS = {24, 12, 8, 6, 3};
inline constexpr int TRIOLET = 2;

// motif.sens
enum class Sens : std::uint8_t { monte, descend, aller_retour, hasard, accord, joue };

inline constexpr std::uint16_t AUCUN_VERROU = 0xFFFF;

// pas.condition et frappe.condition, dans l'ordre du registre : quand ce pas joue. À partir de UN_TOUR, un tour sur tant.
enum Condition : std::uint8_t { TOUJOURS, PREMIER, PAS_PREMIER, DERNIER, EN_FILL, HORS_FILL, UN_TOUR };
struct UnTour {
    std::uint8_t le, sur;
};
inline constexpr std::array<UnTour, 17> TOURS = {{{1, 2}, {2, 2}, {1, 3}, {2, 3}, {3, 3}, {1, 4}, {2, 4}, {3, 4}, {4, 4},
                                                  {1, 8}, {2, 8}, {3, 8}, {4, 8}, {5, 8}, {6, 8}, {7, 8}, {8, 8}}};

// Un pas verrouille un réglage de sa piste : (rang, id) est son adresse dans la tranche.
struct Verrou {
    double valeur = 0;
    std::uint16_t rang = 0, id = 0;
    std::uint16_t suivant = AUCUN_VERROU;
};

// Un pas d'une piste (pas.*), ou une frappe d'un fût (frappe.*, qui n'a ni note, ni durée, ni degré,
// ni glisse).
struct Pas {
    double chance = 0, elan = 0, decalage = 0;
    double part = 100;              // ce que la note tient de son dernier pas, en % ; une frappe n'en a pas
    std::uint8_t note = 0, velocite = 0, duree = 0, roulement = 0, degre = 0, condition = TOUJOURS;
    bool actif = false, glisse = false;
    std::uint16_t verrous = AUCUN_VERROU;   // le premier de ses verrous
};

struct Motif {
    double humain = 0, swing = 0, egrenage = 0;
    Sens sens = Sens::monte;
    std::uint8_t octaves = 0, longueur = 0, division = 0;
    std::int8_t transposition = 0, octave = 0;
    bool suit = false;
    double energie = 0;             // d'un kit : de −50 à 50 (futs.h)
    std::uint8_t relance = 0;       // d'un kit : un fill tous les 0, 4, 8 ou 16 mesures, le rang du choix
    std::uint8_t depart = 0;        // la variation qu'elle joue, de 0 à 15
};

// Un accord d'une suite. Un morceau a seize suites, A à P, de seize accords au plus (S802) : celle d'A est la sienne, qui suit sa
// place ; les autres sont aux scènes qui les jouent (scene.suite), et commencent avec elles. Le rang d'un accord est toujours
// son adresse entière : suite × 16 + place.
inline constexpr int SUITES = static_cast<int>(reg::nb::suites);
inline constexpr int ACCORDS = static_cast<int>(reg::nb::accords);
constexpr int rang_d_accord(int suite, int place) noexcept [[clang::nonblocking]] { return suite * ACCORDS + place; }
static_assert(SUITES * ACCORDS == 256);

struct Accord {
    std::uint8_t fondamentale = 0, qualite = 0, renversement = 0, voicing = 0, duree = 0;
    std::int8_t octave = 0;
};

struct Scene {
    std::uint8_t cycle = 0;         // en mesures
    std::uint16_t jouent = 0;       // les cibles qu'elle fait jouer
    double energie = 0;             // ce qu'elle ajoute à celle de la batterie
    std::array<std::uint8_t, TRANCHES> variations{};    // par tranche : 0, celle de la piste ; 1 à 16, A à P
    double tempo = 0;               // 0 : celui du morceau
    std::uint8_t suite = 0;         // la suite d'accords qu'elle joue, de 0 (A) à 15 (P)
    // Les réglages qu'elle retient (S730), par tranche : le premier, dans la réserve des verrous.
    std::array<std::uint16_t, TRANCHES> sons = rien_de_retenu();

private:
    static constexpr std::array<std::uint16_t, TRANCHES> rien_de_retenu() noexcept {
        std::array<std::uint16_t, TRANCHES> r{};
        r.fill(AUCUN_VERROU);
        return r;
    }
};

class Morceau {
public:
    // Un morceau neuf : chaque réglage à sa valeur par défaut du registre, aucun pas.
    Morceau() noexcept;

    double tempo = 0, swing = 0;
    std::uint8_t nb_scenes = 0, depart = 0;
    // morceau.repart : chaque section repart de son premier pas, motifs et accords. Sinon, tout se compte depuis le début du
    // morceau, et une scène prend une boucle où elle en est.
    bool repart = false;
    bool externe = false, envoi_horloge = false;    // morceau.horloge : EXT ; le conducteur les lit
    std::array<std::uint8_t, SUITES> nb_accords{};          // combien d'accords a chaque suite
    std::array<Accord, SUITES * ACCORDS> accords{};         // à leur rang (rang_d_accord)
    std::array<Scene, reg::nb::scenes> scenes{};
    std::array<Motif, TRANCHES> motifs{};   // par tranche ; ceux des retours et du général ne servent pas
    std::array<std::array<Pas, PAS>, VOIES> pas{};
    std::uint16_t muets = 0, seules = 0;    // tranche.muet et tranche.solo ; fut_jeu.muet et fut_jeu.solo de la batterie
    // piste.sorte : les pistes qui sont des kits, un bit par tranche. La batterie l'est toujours.
    std::uint16_t kits = 1u << BATTERIE;
    // piste.imprime : les instruments que jouent leurs boucles imprimées (S642), un bit par tranche. Leurs pas ne font plus de
    // notes ; leurs verrous restent. Et les variations dont chacun a la boucle, un bit chacune : les autres jouent leurs notes.
    std::uint16_t imprimees = 0;
    std::array<std::uint16_t, TRANCHES> variations_imprimees{};
    static_assert(VARIATIONS <= 16);
    // piste.machine : les pistes qui jouent une machine par le MIDI, un bit par tranche ; piste.canal, de 0 à 15 ; et piste.cc1 à
    // cc8, le contrôle qu'envoie chaque molette (0 : aucun). Ce qu'on en fait : dehors.h.
    std::uint16_t machines = 0;
    std::array<std::uint8_t, TRANCHES> canaux{};
    std::array<std::array<std::uint8_t, reg::nb::macros>, TRANCHES> controles{};
    // fut_jeu.muet et fut_jeu.solo des autres kits, par tranche. Aucune scène ne les change : ils n'ont pas de cible.
    std::array<std::uint8_t, TRANCHES> futs_muets{}, futs_seuls{};
    // fut_jeu.longueur : la boucle de chaque fût, en pas ; 0 : celle de son motif. Et fut_huit.accord, sa hauteur : un fill
    // qui l'accorde part d'elle.
    std::array<std::array<std::uint8_t, FUTS>, TRANCHES> boucles{};
    std::array<std::array<double, FUTS>, TRANCHES> accords_des_futs{};
    // fut_jeu.decalage : de combien toutes les frappes d'un fût sont en retard (en avance, sous 0), en ms.
    std::array<std::array<double, FUTS>, TRANCHES> retards{};

    // Ce que dure la boucle d'une voie, en pas : la seule façon de la lire.
    int longueur_de(int voie) const noexcept [[clang::nonblocking]] {
        const auto t = static_cast<std::size_t>(piste_de(voie));
        const int sienne = est_un_fut(voie) ? boucles[t][static_cast<std::size_t>(fut_de(voie))] : 0;
        return sienne > 0 ? sienne : motifs[t].longueur;
    }

    // Les pas dans lesquels tourne une voie : la moitié de tour où elle commence, ou le tour si son motif ou sa boucle la dépasse.
    int tour_de(int voie) const noexcept [[clang::nonblocking]] {
        return motifs[static_cast<std::size_t>(piste_de(voie))].longueur > PAS_PAR_MOITIE || longueur_de(voie) > PAS_PAR_MOITIE ? PAS_PAR_TOUR : PAS_PAR_MOITIE;
    }

    // Le tempo d'une scène : le sien, ou celui du morceau. Le registre laisse écrire de 0 à 240 ; sous 40, c'est 40.
    static constexpr double TEMPO_MIN = 40;
    double tempo_de(int scene) const noexcept [[clang::nonblocking]] {
        const double sien = scenes[static_cast<std::size_t>(scene)].tempo;
        return sien <= 0 ? tempo : (sien < TEMPO_MIN ? TEMPO_MIN : sien);
    }

    // La variation que joue cette piste dans cette scène, de 0 à 15, tant qu'aucune n'est lancée à la main.
    int variation_de(int tranche, int scene) const noexcept [[clang::nonblocking]] {
        const auto t = static_cast<std::size_t>(tranche);
        const int dite = scenes[static_cast<std::size_t>(scene)].variations[t];
        return dite > 0 ? dite - 1 : motifs[t].depart;
    }

    bool est_un_kit(int tranche) const noexcept [[clang::nonblocking]] { return (kits >> tranche & 1) != 0; }
    // Son son vient de l'entrée (piste.entree) : ce qu'elle joue s'entend ici, et ses notes y relancent l'enveloppe de ses
    // filtres. Un kit garde le réglage sans rien en faire.
    std::uint16_t branchees = 0;
    bool est_branchee(int tranche) const noexcept [[clang::nonblocking]] { return ((branchees & ~kits) >> tranche & 1) != 0; }
    bool est_une_machine(int tranche) const noexcept [[clang::nonblocking]] { return (machines >> tranche & 1) != 0; }
    bool est_imprimee(int tranche) const noexcept [[clang::nonblocking]] { return (imprimees & ~kits) >> tranche & 1; }
    bool joue_sa_boucle(int tranche, int variation) const noexcept [[clang::nonblocking]] {
        return est_imprimee(tranche) && !est_une_machine(tranche) && (variations_imprimees[static_cast<std::size_t>(tranche)] >> variation & 1) != 0;
    }
    // Cette variation a une boucle, ou n'en a plus.
    void imprimer(int tranche, int variation, bool oui) noexcept [[clang::nonblocking]] {
        if (!est_instrument(static_cast<std::uint8_t>(tranche)) || variation < 0 || variation >= VARIATIONS) return;
        std::uint16_t& v = variations_imprimees[static_cast<std::size_t>(tranche)];
        v = static_cast<std::uint16_t>(oui ? v | 1u << variation : v & ~(1u << variation));
    }
    // Cette rangée est celle de sa piste, telle qu'elle est : d'un kit, les fûts ; d'un instrument, les pas.
    bool vit(int voie) const noexcept [[clang::nonblocking]] { return est_un_fut(voie) == est_un_kit(piste_de(voie)); }
    // Un fût d'un kit de plus est écouté seul : ce qui n'est pas isolé comme lui se tait.
    bool un_fut_seul() const noexcept [[clang::nonblocking]];
    // Cette voie s'entend, si les coupures et la scène laissent jouer « jouent », et si « ecoutees » est écouté seul (des
    // cibles). Une écoute seule l'emporte sur tout ; celle d'un fût, sur les autres fûts de son kit.
    bool s_entend(int voie, std::uint16_t jouent, std::uint16_t ecoutees) const noexcept [[clang::nonblocking]];

    // Pose un réglage à son adresse, dans ses bornes. Rend faux s'il n'est pas à nous (ou hors de sa
    // portée) : le séquenceur n'en fait rien, un autre module peut-être.
    bool regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) noexcept [[clang::nonblocking]];

    // Déplace une scène ; celles d'entre les deux places glissent d'un cran. Faux : une place n'existe pas.
    bool deplacer_scene(int de, int vers) noexcept [[clang::nonblocking]];

    // Un pas (ou une frappe) verrouille un réglage de sa tranche, ou le relâche ; « pas_ » : son numéro, soit son rang, et
    // numero_de_la_frappe() pour un kit de plus. Faux : ce réglage ne se verrouille pas, l'adresse est fausse, ou il n'y a
    // plus de place (VERROUS).
    bool verrouiller(std::uint8_t tranche, std::uint16_t pas_, std::uint16_t rang, std::uint16_t id,
                     double valeur) noexcept [[clang::nonblocking]];
    bool deverrouiller(std::uint8_t tranche, std::uint16_t pas_, std::uint16_t rang,
                       std::uint16_t id) noexcept [[clang::nonblocking]];

    // Une scène retient un réglage d'une piste, ou n'en dit plus rien. Les réglages qu'un pas de cette tranche peut verrouiller,
    // dans la même réserve. Faux : comme verrouiller.
    bool retenir(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) noexcept [[clang::nonblocking]];
    bool oublier(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) noexcept [[clang::nonblocking]];

    const Verrou& verrou(std::uint16_t i) const noexcept [[clang::nonblocking]] { return verrous_[i]; }

    // Le déroulé : les scènes dans l'ordre, chacune le temps de son cycle. La mesure où commence celle-ci ; celle
    // d'après la dernière (nb_scenes) : ce que dure le morceau.
    int debut_de(int scene) const noexcept [[clang::nonblocking]];

    // Le pas d'un instrument, ou la frappe d'un fût, peut-il verrouiller ce réglage ? L'instrument d'une piste n'est pas à
    // un fût, ni un fût à un instrument : leur adresse est bonne sur la même tranche, qui est l'un ou l'autre (piste.sorte).
    static constexpr bool a_lui(const reg::Reglage& r, bool frappe) noexcept [[clang::nonblocking]] {
        return r.portee != (frappe ? reg::Portee::son : reg::Portee::fut);
    }

    // La voie et le pas de ce numéro ; faux s'il n'est celui d'aucun.
    static bool situer(std::uint8_t tranche, std::uint16_t pas_, int& voie, int& i) noexcept [[clang::nonblocking]];

    // Les verrous de tout le morceau, en tout : ceux des pas, et ce que retiennent les scènes.
    static constexpr std::size_t VERROUS = 8192;

private:
    bool ajouter(std::uint16_t& premier, std::uint16_t rang, std::uint16_t id, double valeur) noexcept [[clang::nonblocking]];
    bool retirer(std::uint16_t& premier, std::uint16_t rang, std::uint16_t id) noexcept [[clang::nonblocking]];

    std::array<Verrou, VERROUS> verrous_;
    std::uint16_t libre_ = 0;       // le premier de ceux qui ne servent pas, chaînés
};

}  // namespace atelier::sequence
