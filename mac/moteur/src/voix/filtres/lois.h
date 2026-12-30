// TakoTakt Atelier : les lois des filtres. Ce que vaut chaque réglage du registre (filtre1.*, filtre2.*)
// une fois arrivé au calcul. Le module (filtres.cpp), ses essais et l'import des sons de la DS (S14)
// lisent les mêmes : une loi ne s'écrit qu'ici.
#pragma once

#include <algorithm>
#include <cmath>
#include <numbers>

namespace atelier::voix::filtres {

// Les choix de filtre1.type, dans l'ordre du registre (on n'ajoute qu'à la fin).
enum Type : int { BAS12, BAS24, HAUT, BANDE, COUPE, PEIGNE, FORMANT, DS_BAS, DS_BANDE, DS_HAUT, AOU, NB_TYPES };

constexpr bool est_ds(int type) noexcept { return type >= DS_BAS && type <= DS_HAUT; }
// Ceux dont une voyelle tient lieu de coupure.
constexpr bool a_formants(int type) noexcept { return type == FORMANT || type == AOU; }

// ---- La coupure. Ce qui la déplace se compte en demi-tons, pour tous les types, comme sur la DS :
//   - l'enveloppe du filtre : filtreN.env demi-tons quand elle vaut 1 ;
//   - le clavier : filtreN.suivi % de l'écart à C3 (60). À 100 %, la coupure suit la note ;
//   - la vélocité : à 100 %, de −23,4 à +23,4 demi-tons autour de la vélocité 64 (la loi de la DS).
inline constexpr double NOTE_PIVOT = 60;
inline constexpr double VELOCITE_DT = 1.27 * 0.75 / 256;       // par % et par cran de vélocité (0 à 127) autour de 64
constexpr double decalage_dt(double env_dt, double enveloppe, double suivi_pct, double clavier, double velocite_pct, double velocite) noexcept {
    return env_dt * enveloppe + 0.01 * suivi_pct * (clavier - NOTE_PIVOT) + (127 * velocite - 64) * velocite_pct * VELOCITE_DT;
}
// Les bornes de la coupure une fois déplacée : de 10 Hz au dixième de la fréquence de calcul.
inline constexpr double COUPURE_MIN = 10;
constexpr double coupure_max(double frequence_haute) noexcept { return 0.1 * frequence_haute; }

// ---- La résonance (r : filtreN.reso / 100).
// Bas 12, Haut, Bande : l'amortissement va de √2 (la réponse la plus plate) à −0,05. Il passe par zéro
// à 96,6 % : au-delà le filtre s'entretient, et la saturation de sa boucle tient son niveau.
inline constexpr double AMORTI_NEGATIF = 0.05;
inline constexpr double RESO_ENTRETIEN = std::numbers::sqrt2 / (std::numbers::sqrt2 + AMORTI_NEGATIF);
constexpr double amortissement(double r) noexcept { return std::numbers::sqrt2 - (std::numbers::sqrt2 + AMORTI_NEGATIF) * r; }
// Un filtre qui s'entretient ne chante pas tout à fait à sa coupure : la courbe qui tient son niveau le
// ralentit (de 1,5 cent à −0,05 d'amortissement, mesuré ; cela va comme le carré de l'amortissement), et
// le demi-échantillon de retard de son lissage le presse (de −k sin(xc) / 2, xc = π coupure / fréquence
// de calcul : 3,5 cents à 10 kHz). Sa coupure est corrigée d'autant.
inline constexpr double CALAGE_ENTRETIEN = 8.7145e-4;
inline double calage_entretien(double k, double xc) noexcept [[clang::nonblocking]] {
    if (k >= 0) return 1;
    return (1 + CALAGE_ENTRETIEN * (k / AMORTI_NEGATIF) * (k / AMORTI_NEGATIF)) / (1 - 0.5 * k * std::sin(xc));
}
// Coupe : de √2 (un creux large) à 0,02 (une fente). Il ne s'entretient pas.
constexpr double amortissement_coupe(double r) noexcept { return std::numbers::sqrt2 - (std::numbers::sqrt2 - 0.02) * r; }

// Bas 24 : la réponse d'un filtre en échelle, (1 + K) / ((1 + s)⁴ + K), le gain en bas tenu à 1. Ses
// quatre pôles font deux filtres d'état à la suite : la paire A, qui résonne, et la paire B, amortie.
// « rho » = r / RESO_ENTRETIEN ; K = 4 rho⁴. À rho = 1 la paire A n'a plus d'amortissement ; au-delà
// elle garde la coupure et s'entretient.
struct Echelle {
    double fa, ka;      // la paire A : sa fréquence (en multiples de la coupure), son amortissement
    double fb, kb;      // la paire B
};
inline Echelle echelle(double r) noexcept [[clang::nonblocking]] {
    const double rho = r / RESO_ENTRETIEN;
    const double p = std::min(rho, 1.0);
    Echelle e;
    e.fa = std::sqrt((1 - p) * (1 - p) + p * p);
    e.ka = 2 * (1 - p) / e.fa;
    e.fb = std::sqrt((1 + p) * (1 + p) + p * p);
    e.kb = 2 * (1 + p) / e.fb;
    if (rho > 1) e.ka = -AMORTI_NEGATIF * (rho - 1) / (1 / RESO_ENTRETIEN - 1);
    return e;
}
constexpr double echelle_retour(double r) noexcept {
    const double p = std::min(r / RESO_ENTRETIEN, 1.0);
    return 4 * p * p * p * p;
}

// Peigne : une ligne à retard d'une période de la coupure, rebouclée. Le retour va de 0,5 à 1,04 ; il
// passe 1 à 92,6 % : au-delà le peigne s'entretient. Le niveau est ramené pour qu'un bruit garde sa
// force jusqu'à un retour de 0,9.
constexpr double peigne_retour(double r) noexcept { return 0.5 + 0.54 * r; }
inline double peigne_gain(double retour) noexcept [[clang::nonblocking]] {
    const double f = std::min(retour, 0.9);
    return std::sqrt(1 - f * f);
}

// Formant : trois passe-bande en parallèle, de signes alternés (sans creux entre deux formants), chacun
// de crête 1 fois son niveau. La résonance règle leur finesse, de 2,5 à 30 ; le niveau monte comme sa
// racine, pour que le son ne s'éteigne pas quand ils s'affinent.
inline constexpr int FORMANTS = 3;
inline constexpr int VOYELLES = 5;          // A, É, I, O, OU : filtreN.voyelle va de l'une à l'autre, 25 % par pas
struct Voyelle {
    double hz[FORMANTS];
    double db[FORMANTS];
};
// Des valeurs moyennes d'une voix d'homme, arrondies.
inline constexpr Voyelle TABLE_VOYELLES[VOYELLES] = {
    {{730, 1250, 2550}, {0, -5, -12}},      // A
    {{400, 2050, 2700}, {0, -12, -14}},     // É
    {{280, 2250, 3000}, {0, -16, -14}},     // I
    {{420, 820, 2500}, {0, -9, -20}},       // O
    {{300, 760, 2300}, {0, -14, -24}},      // OU
};
inline double formant_finesse(double r) noexcept [[clang::nonblocking]] { return 2.5 * std::pow(12.0, r); }
inline double formant_gain(double finesse) noexcept [[clang::nonblocking]] { return std::sqrt(finesse / 2.5); }
// Le formant « i » à cette place (filtreN.voyelle, de 0 à 100) : sa fréquence et son niveau (signé).
struct Formant {
    double hz, niveau;
};
inline Formant entre_voyelles(const Voyelle& a, const Voyelle& b, double t, int i) noexcept [[clang::nonblocking]] {
    const double hz = a.hz[i] * std::pow(b.hz[i] / a.hz[i], t);
    const double db = a.db[i] + (b.db[i] - a.db[i]) * t;
    return {hz, (i % 2 == 0 ? 1.0 : -1.0) * std::pow(10.0, db / 20)};
}
inline Formant formant(double voyelle_pct, int i) noexcept [[clang::nonblocking]] {
    const double place = std::clamp(voyelle_pct, 0.0, 100.0) * (VOYELLES - 1) / 100.0;
    const int v = std::min(static_cast<int>(place), VOYELLES - 2);
    return entre_voyelles(TABLE_VOYELLES[v], TABLE_VOYELLES[v + 1], place - v, i);
}
// AOU : les mêmes voyelles, sur le seul chemin d'une bouche qui s'ouvre : OU, O, A (filtreN.bouche, 50 % par pas). Fermée
// à 0 : une enveloppe l'ouvre, comme une coupure, et dit « aou » en retombant. Le Formant va de A à OU par É et I, dont le
// deuxième formant remonte à 2 250 Hz : le balayer dit « aéiou ».
inline constexpr int BOUCHE[] = {4, 3, 0};          // leurs rangs dans la table
inline constexpr int BOUCHES = 3;
inline Formant formant_de_la_bouche(double bouche_pct, int i) noexcept [[clang::nonblocking]] {
    const double place = std::clamp(bouche_pct, 0.0, 100.0) * (BOUCHES - 1) / 100.0;
    const int v = std::min(static_cast<int>(place), BOUCHES - 2);
    return entre_voyelles(TABLE_VOYELLES[BOUCHE[v]], TABLE_VOYELLES[BOUCHE[v + 1]], place - v, i);
}

// ---- La saturation (s : filtreN.saturation / 100), pour tous les types sauf ceux de la DS.
// Le signal entre dans la courbe (sature.h) multiplié par « pousse », de 0,5 (la courbe ne fait rien
// jusqu'à deux fois la pleine échelle) à 15,8 (+30 dB) ; la sortie est ramenée par « rendu », pour qu'un
// petit signal garde son niveau à 0 % et qu'un signal écrêté ne dépasse pas 1,3.
inline double sature_pousse(double s) noexcept [[clang::nonblocking]] { return 0.5 * std::exp(3.4538776394910684 * s); }
inline double sature_rendu(double s) noexcept [[clang::nonblocking]] { return 2 * std::exp(-0.25 * 3.4538776394910684 * s); }

// ---- Les types DS : le filtre de la console (source/coeur/rendu.itcm.arm.c), en flottants.
// Sa fréquence de calcul : celle pour laquelle sa table est faite (32 768 Hz), et celle où la console
// tourne vraiment (son bus divisé par 1024).
inline constexpr double DS_FREQUENCE_TABLE = 32768;
inline constexpr double DS_FREQUENCE = 33513982.0 / 1024;
// Sa coupure est bornée : de la note 0 à 0,45 fois sa fréquence.
inline constexpr double DS_COUPURE_MIN = 8.175798915643707;
inline constexpr double DS_COUPURE_MAX = 0.45 * DS_FREQUENCE_TABLE;
// Son amortissement : de 2 à 0,08 (5243 / 65536).
inline constexpr double DS_AMORTI_MIN = 5243.0 / 65536;
constexpr double ds_amortissement(double r) noexcept { return 2 - (2 - DS_AMORTI_MIN) * r; }
// Sa saturation, avant le filtre : le signal multiplié par 1 à 16, borné à ±1, puis 1,5 y − 0,5 y³. À
// 0 % elle n'existe pas ; elle entre en fondu jusqu'à son premier cran sur la DS (0,4167 %).
constexpr double ds_pousse(double s) noexcept { return 1 + 15 * s; }
inline constexpr double DS_SATURE_PREMIER_CRAN = (17.0 / 16 - 1) / 15;

}  // namespace atelier::voix::filtres
