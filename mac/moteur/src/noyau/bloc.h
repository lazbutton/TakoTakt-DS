// TakoTakt Atelier : le bloc de calcul. Ce que tout module du moteur Atelier reçoit et rend.
//
// Trois tailles, de la plus grande à la plus petite :
//   - le bloc de la carte (128, 512… trames) : le moteur le découpe, les modules ne le voient pas ;
//   - le TOUR (64 trames) : le pas du moteur. Les voix se prennent et se rendent entre deux tours, les
//     pistes se calculent chacune dans son fil pendant un tour ;
//   - le LOT (1 à 16 trames) : ce qu'un module calcule d'un coup. Un lot ne contient aucun événement :
//     une note, un verrou tombent toujours à son début.
//
// Deux fréquences : celle de la carte (les réglages, les modulations, les effets : une valeur par
// trame), et la fréquence haute (facteur × celle de la carte) où se calculent les voix.
#pragma once

#include <array>
#include <cstdint>

namespace atelier {

namespace voix::osc {
struct SonDePiste;
}

inline constexpr int TOUR = 64;
inline constexpr int LOT_MAX = 16;
inline constexpr int FACTEUR_MAX = 16;     // à l'export ; en jouant, 8 au plus
inline constexpr int HAUT_MAX = LOT_MAX * FACTEUR_MAX;     // échantillons d'un lot à la fréquence haute

// Les tranches, dans l'ordre du contrat (adresses.json) : cinq pistes (Accords, Basse, Arpège, Mélodie, Batterie), les
// retours Écho et Réverbe, le général, puis trois pistes de plus (S102), posées à la fin pour qu'aucune adresse ne
// bouge. Une piste se reconnaît donc par est_piste(), jamais par « t < PISTES », et se parcourt par LES_PISTES.
inline constexpr int TRANCHES = 11;
inline constexpr int PISTES = 8;
inline constexpr int PISTE_BATTERIE = 4;
inline constexpr int RETOUR_ECHO = 5;
inline constexpr int RETOUR_REVERBE = 6;
inline constexpr int GENERAL = 7;
inline constexpr int PISTE_DE_PLUS = 8;             // la première des trois ; comme les quatre premières
inline constexpr int PISTES_DE_LA_DS = 5;           // les tranches 0 à 4 : les seules que joue la console DS
inline constexpr std::array<std::uint8_t, PISTES> LES_PISTES = {0, 1, 2, 3, 4, 8, 9, 10};
constexpr bool est_piste(int tranche) noexcept [[clang::nonblocking]] {
    return (tranche >= 0 && tranche < RETOUR_ECHO) || (tranche >= PISTE_DE_PLUS && tranche < TRANCHES);
}
// Une piste qui peut être un instrument, et l'est tant que piste.sorte n'en fait pas un kit (Tranche::est_un_kit). La
// batterie, elle, est toujours un kit.
// Son rang parmi les huit, de 0 à 7 : le bit d'un masque de pistes (live/live.h). Pour une piste seulement.
constexpr int rang_de_piste(int tranche) noexcept [[clang::nonblocking]] { return tranche < 5 ? tranche : tranche - 3; }
static_assert(rang_de_piste(LES_PISTES[4]) == 4 && rang_de_piste(LES_PISTES[5]) == 5 && rang_de_piste(LES_PISTES[7]) == 7);
constexpr bool est_instrument(int tranche) noexcept [[clang::nonblocking]] { return est_piste(tranche) && tranche != PISTE_BATTERIE; }
inline constexpr int INSTRUMENTS = PISTES - 1;

inline constexpr int FUTS = 8;
inline constexpr int EMPLACEMENTS = 8;
// Le synthé en plugin d'une piste (S641) a sa place à la suite de ses effets : même portée, un rang de plus.
inline constexpr int RANG_DU_SYNTHE = EMPLACEMENTS;
inline constexpr int RANGS_D_EFFET = EMPLACEMENTS + 1;
inline constexpr int VOIX = 32;             // à partager entre les sept pistes d'instrument
inline constexpr int SOURCES = 24;          // les numéros des sources de modulation vont de 0 à 23

// Le suréchantillonnage des voix : huit fois à 44,1 et 48 kHz, quatre à 88,2 et 96, deux au-delà.
constexpr int facteur_pour(double frequence) noexcept { return frequence < 60000 ? 8 : (frequence < 120000 ? 4 : 2); }
// La puissance (S404) : une machine moins forte peut les calculer moins finement, quatre ou deux fois. Jamais plus que
// ci-dessus. 0 : pas de choix. C'est un réglage de l'app, jamais du morceau, et l'export n'en tient pas compte.
constexpr int facteur_choisi(double frequence, int voulu) noexcept {
    const int plein = facteur_pour(frequence), rond = voulu >= 8 ? 8 : (voulu >= 4 ? 4 : 2);
    return voulu <= 0 || rond > plein ? plein : rond;
}
// À l'export, hors ligne : le double. Seize fois à 44,1 et 48 kHz.
constexpr int facteur_hors_ligne(double frequence) noexcept { return 2 * facteur_pour(frequence); }

// Les cibles : ce qu'on coupe, ce qu'une scène fait jouer, ce qu'écoutent la pompe et le suiveur. Les cinq premières
// pistes, les huit fûts, puis les trois pistes de plus : l'ordre de scene.accords à scene.piste8, et des choix de
// pompe.source et suiveur.source. Seize en tout : un ensemble de cibles est un masque de seize bits.
inline constexpr int CIBLES = PISTES + FUTS;
inline constexpr int CIBLE_FUT = PISTES_DE_LA_DS;           // celle du premier fût
inline constexpr int CIBLE_DE_PLUS = CIBLE_FUT + FUTS;      // celle de la première piste de plus
constexpr int cible_de_piste(int tranche) noexcept [[clang::nonblocking]] {
    return tranche < PISTE_DE_PLUS ? tranche : tranche - PISTE_DE_PLUS + CIBLE_DE_PLUS;
}
static_assert(CIBLES == 16 && cible_de_piste(TRANCHES - 1) == CIBLES - 1);

// Ce qui vaut pour tout le moteur pendant un lot.
struct Contexte {
    double frequence = 48000;           // celle de la carte
    int facteur = 8;                    // la fréquence haute en vaut tant de fois
    double frequence_haute = 384000;
    double inv_facteur = 0.125;
    double tempo = 120;                 // morceau.tempo
    bool lecture = false;               // le séquenceur joue
    double noires = 0;                  // où en est le morceau au début du lot, en noires (si lecture)
    std::uint64_t trame = 0;            // la trame du début du lot, comptée depuis le lancement du moteur
    std::uint64_t graine = 0;           // celle du moteur : tout hasard en descend
    bool denormaux_gardes = false;      // pour le banc seulement : les nombres dénormaux ne sont pas coupés
    // L'export : rien ne presse, le calcul est plus fin là où naissent des harmoniques. À lire dans preparer().
    bool hors_ligne = false;
    int puissance = 0;                  // le facteur choisi au lancement (facteur_choisi)

    constexpr void regler(double f) noexcept {
        frequence = f;
        facteur = hors_ligne ? facteur_hors_ligne(f) : facteur_choisi(f, puissance);
        frequence_haute = f * facteur;
        inv_facteur = 1.0 / facteur;
    }
};

// Le son de chaque piste et de chaque fût au tour d'avant (64 trames plus tôt, exactement) : ce qu'écoutent
// le suiveur et la pompe. Une piste ne lit jamais le son qu'une autre calcule dans le même tour : c'est
// ce qui permet de les calculer en même temps, et de rendre la même chose en un fil ou en cinq.
struct Ecoutes {
    double pistes[TRANCHES][2][TOUR] = {};  // par tranche (celles qui sont des pistes) ; après les effets, avant le volume
    double futs[FUTS][TOUR] = {};           // mono ; ceux de la batterie seule : un autre kit s'écoute en entier, par sa piste
    // Le tour de cette cible, d'un côté ; nul : elle n'existe pas.
    const double* de(int cible, int cote) const noexcept [[clang::nonblocking]] {
        if (cible < 0 || cible >= CIBLES) return nullptr;
        if (cible >= CIBLE_DE_PLUS) return pistes[cible - CIBLE_DE_PLUS + PISTE_DE_PLUS][cote];
        return cible >= CIBLE_FUT ? futs[cible - CIBLE_FUT] : pistes[cible][cote];
    }
};

// Une note qui commence.
struct DebutNote {
    int piste = 0;
    int note = 60;                  // C3 = 60, comme la DS
    double velocite = 1;            // de 0 à 1 (la vélocité MIDI / 127)
    bool liee = false;              // jouée sans relâcher la précédente (Legato) : rien ne repart, la hauteur glisse
    bool reprise = false;           // la voix sonnait encore (Mono) : oscillateurs et filtres gardent leur état,
                                    // les enveloppes repartent de là où elles sont
    std::uint64_t graine = 0;       // propre à cette note : même projet, même fichier
    bool rebours = false;           // un pas sur deux de sa piste : le sens d'un son du Lab qui en change à chaque note
};

// Un LFO dessiné à la main, sur un cycle : ses points, triés par place. Le message lfo_dessin le pose.
struct Dessin {
    struct Point {
        float x = 0;        // sa place dans le cycle, de 0 à 1
        float y = 0;        // sa valeur, de 0 à 1
        float courbe = 0;   // la courbure du segment qui le suit, de −1 à 1
    };
    static constexpr int POINTS_MAX = 256;
    int nombre = 0;
    Point points[POINTS_MAX];
};
inline constexpr int DESSINS = 4;           // un par LFO

// Un lot : ce qu'un module calcule d'un coup.
struct Lot {
    const Contexte* ctx = nullptr;
    int debut = 0;                  // sa première trame dans le tour (pour lire les Ecoutes : ecoutes->…[debut + i])
    int n = 0;                      // ses trames, de 1 à LOT_MAX
    int nh = 0;                     // n × ctx->facteur : ses échantillons à la fréquence haute
    // Les réglages, dans leur unité : r[port][i] pour la trame i. Le port vient de noyau/ports.h. Pour un
    // effet, le port est le « n » du réglage dans son module. Dans une voix, seuls les réglages de rang 0
    // (ports::piste) y sont.
    const double* const* r = nullptr;
    const Ecoutes* ecoutes = nullptr;
    // Pour une voix seulement.
    const double* hauteur = nullptr;    // la note jouée, en demi-tons (60 = C3), glissé et molette compris : n valeurs
    double velocite = 0;                // de 0 à 1
    int note = 0;                       // la note jouée, sans glissé
    // Les sources de modulation de la piste : bus[numéro][i] (reg::source::…), une valeur par trame. Une
    // source que rien ne fait vaut zéro. Dans une voix, ses propres sources y sont aussi.
    const double* const* bus = nullptr;
    // La molette de hauteur de la piste, de −1 à 1, une valeur par trame (déjà comptée dans « hauteur »).
    const double* flexion = nullptr;
    // La tranche où ce lot se calcule (0 à 10).
    int tranche = 0;
    // Les LFO dessinés de la piste : dessins[lfo] pour le LFO de ce rang (0 à 3) ; nul : il n'a pas de dessin.
    const Dessin* const* dessins = nullptr;
    // Le son du Lab que ses voix jouent à la place de l'oscillateur 1 ; nul : l'oscillateur. Il vaut pour ce lot : un autre
    // peut avoir pris sa place au suivant, et celui-ci être libéré.
    const voix::osc::SonDePiste* son = nullptr;
};

// Le son à chaque étage d'une voix pendant un lot, pour les sondes de l'écran : une valeur par trame, la
// moyenne des deux côtés et des échantillons hauts.
struct EtagesVoix {
    double melange[LOT_MAX] = {};       // la sortie des oscillateurs
    double filtres[LOT_MAX] = {};       // après les filtres
    double ampli[LOT_MAX] = {};         // après l'enveloppe, le volume et le pano
};

}  // namespace atelier
