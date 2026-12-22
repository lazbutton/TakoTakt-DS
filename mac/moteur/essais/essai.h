// TakoTakt Atelier : les essais du moteur, sans dépendance.
//
//   ESSAI(nom) { VERIFIER(…); }     un essai : il tourne avec « make -C mac essais »
//   BANC(nom) { … }                  une mesure : elle tourne avec « make -C mac banc »
//   ECOUTE(nom) { … }                un son à écouter : il écrit dans dossier_ecoute()
//                                    avec « make -C mac ecoute »
//
// Un fichier .cpp posé sous essais/ s'inscrit seul : rien d'autre à modifier.
#pragma once

#include <cmath>
#include <cstdio>
#include <string>

namespace atelier::essais {

enum class Sorte { essai, banc, ecoute };

struct Inscription {
    Inscription(Sorte sorte, const char* nom, void (*f)());
};

// Un échec de l'essai en cours.
void echec(const char* fichier, int ligne, const std::string& texte);
// Le chemin de atelier-moteur, à côté des essais.
const std::string& chemin_moteur();
// Où écrire les WAV à écouter (mac/build/ecoute/…).
const std::string& dossier_ecoute();

}  // namespace atelier::essais

#define ATELIER_CAS(sorte, nom)                                                                             \
    static void cas_##nom();                                                                                \
    static const ::atelier::essais::Inscription inscription_##nom(::atelier::essais::Sorte::sorte, #nom, cas_##nom); \
    static void cas_##nom()
#define ESSAI(nom) ATELIER_CAS(essai, nom)
#define BANC(nom) ATELIER_CAS(banc, nom)
#define ECOUTE(nom) ATELIER_CAS(ecoute, nom)

#define VERIFIER(condition)                                                            \
    do {                                                                               \
        if (!(condition)) ::atelier::essais::echec(__FILE__, __LINE__, #condition);    \
    } while (0)

// Deux nombres égaux à « tolerance » près.
#define VERIFIER_PROCHE(a, b, tolerance)                                                                      \
    do {                                                                                                      \
        double va_ = (a), vb_ = (b);                                                                          \
        if (!(std::fabs(va_ - vb_) <= (tolerance)))                                                           \
            ::atelier::essais::echec(__FILE__, __LINE__,                                                      \
                                     std::string(#a " = ") + std::to_string(va_) + ", attendu " + std::to_string(vb_)); \
    } while (0)

// Deux textes égaux.
#define VERIFIER_TEXTE(a, b)                                                                                   \
    do {                                                                                                       \
        std::string va_ = (a), vb_ = (b);                                                                      \
        if (va_ != vb_)                                                                                        \
            ::atelier::essais::echec(__FILE__, __LINE__, std::string(#a " = « ") + va_ + " », attendu « " + vb_ + " »"); \
    } while (0)
