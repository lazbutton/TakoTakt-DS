// TakoTakt Atelier : la paillasse des filtres. Le module des filtres seul, tel que la voix l'emploie
// (fabrique::filtre(), des lots, des réglages une valeur par trame), nourri d'un signal qu'on choisit, à
// la fréquence haute. Rien d'autre du moteur n'y passe : ni oscillateur, ni enveloppe, ni ampli.
//
//   Paillasse p;                                    // 48 kHz : la fréquence haute est 384 kHz
//   p.regler("filtre1.type", filtres::BAS24);
//   p.regler("filtre1.coupure", 800);
//   p.mener("filtre1.coupure", [](double t) { return 20 * std::pow(1000, t / 0.001); });   // t en secondes
//   p.note(60);
//   banc::Signal sortie = p.passer(banc::sinus(1000, 0.1, p.haute(), 38400));
#pragma once

#include <complex>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include "mesures/banc.h"
#include "noyau/modules.h"

namespace atelier::essais_filtres {

class Paillasse {
public:
    explicit Paillasse(double frequence = 48000);

    double frequence() const { return ctx_.frequence; }
    double haute() const { return ctx_.frequence_haute; }
    int facteur() const { return ctx_.facteur; }

    // Un réglage, par son identifiant : il prend sa valeur tout de suite (la paillasse ne lisse rien).
    void regler(const std::string& id, double valeur);
    // Un réglage qui bouge : sa valeur à chaque trame, selon le temps écoulé depuis cet appel (en secondes).
    void mener(const std::string& id, std::function<double(double)> f);
    // L'enveloppe du filtre (la source env_filtre du bus), de 0 à 1.
    void enveloppe(double valeur);
    void mener_enveloppe(std::function<double(double)> f);
    // La hauteur de la voix, en demi-tons, si elle glisse (sinon : la note).
    void mener_hauteur(std::function<double(double)> f);
    // Une note commence : la mémoire des filtres se vide, sauf si elle est liée ou reprise.
    void note(int note, int velocite = 100, bool liee = false, bool reprise = false);
    // La taille des lots (1 à 16 trames ; 0 : des tailles au hasard, semées).
    void lots(int trames) { lot_ = trames; }

    // Passe un signal de la fréquence haute dans les filtres. Sa longueur est ramenée à un nombre
    // entier de trames.
    banc::Son passer(const banc::Signal& gauche, const banc::Signal& droite);
    banc::Signal passer(const banc::Signal& mono);
    // n échantillons de silence en entrée (un filtre qui s'entretient).
    banc::Signal silence(std::size_t n);

    // Revient à la fréquence de la carte, par le filtre de retour des voix (noyau/surech.h).
    banc::Son descendre(const banc::Son& haut) const;
    banc::Son descendre(const banc::Signal& haut) const;

private:
    int port(const std::string& id) const;

    Contexte ctx_;
    std::unique_ptr<Filtre> filtre_;
    std::vector<std::vector<double>> valeurs_;      // par port : LOT_MAX valeurs
    std::vector<const double*> r_;
    std::vector<std::vector<double>> bus_;
    std::vector<const double*> sources_;
    struct Meneur {
        int port;
        std::function<double(double)> f;
        std::uint64_t depuis;
    };
    std::vector<Meneur> meneurs_;
    std::function<double(double)> enveloppe_, hauteur_;
    std::uint64_t enveloppe_depuis_ = 0, hauteur_depuis_ = 0;
    std::uint64_t trame_ = 0;
    int note_ = 60;
    double velocite_ = 100.0 / 127;
    int lot_ = LOT_MAX;
    std::uint64_t hasard_ = 0x9E3779B97F4A7C15ull;
};

// ---- Des signaux d'essai, à la fréquence qu'on veut.
// Une scie faite de ses harmoniques, une à une, jusqu'à « jusqu_a_hz » : elle ne contient rien d'autre.
banc::Signal scie(double hz, double amplitude, double frequence, std::size_t n, double jusqu_a_hz);
// Une impulsion d'un échantillon.
banc::Signal impulsion(double amplitude, std::size_t n);

// ---- La réponse en fréquence, par l'impulsion : ce que vaut la transformée de la sortie à « hz »,
// rapportée à l'impulsion d'entrée. Juste pour un filtre linéaire dont la réponse s'est éteinte avant la
// fin du signal ; « reste » dit ce qu'il en restait (le dernier centième, par rapport à la crête).
std::complex<double> transformee(const banc::Signal& s, double frequence, double hz);
double reste_db(const banc::Signal& s);

}  // namespace atelier::essais_filtres
