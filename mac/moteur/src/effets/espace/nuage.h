// TakoTakt Atelier : un nuage de grains. Les dernières secondes du son sont gardées dans un tampon ; un grain
// en relit un morceau, à sa vitesse (plus haut, plus bas, à l'envers), sous une fenêtre qui le fait entrer et
// sortir sans clic. Les Grains et le Gel sont deux façons de les faire naître.
//
//   - un grain se lit finement (lecture.h) : transposé vers le haut, son noyau s'élargit et ce qui se
//     replierait est retiré d'abord ;
//   - geler : l'écriture s'arrête (en 5 ms, pour que le son gardé finisse à zéro) et reprend de même. Les
//     grains nés avant, qui suivaient l'écriture de près, la rattraperaient : tant qu'il en reste, elle
//     continue d'avancer en n'écrivant que du silence, et ils finissent dedans ;
//   - un grain ne lit jamais par-dessus l'écriture : né trop près d'elle ou trop loin, il est déplacé, ou
//     raccourci ;
//   - au plus 48 grains à la fois, moins s'ils sont transposés haut (leur lecture coûte plus) : au-delà, un
//     grain de plus ne naît pas.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>

#include "effets/espace/lecture.h"

namespace atelier::effets::espace {

class Nuage {
public:
    static constexpr int GRAINS = 48;
    static constexpr int PRISES_EN_TOUT = 16 * GRAINS;      // ce que la lecture de tous les grains peut coûter
    static constexpr double PORTE_S = 0.005;
    static constexpr double DUREE_MIN = 32;                 // trames : pas de grain plus court

    void preparer(double frequence, double secondes) {
        noyaux_ = &Noyaux::communs();
        tampon_.preparer(static_cast<std::size_t>(secondes * frequence));
        pas_porte_ = 1 / (PORTE_S * frequence);
        garde_ = PORTE_S * frequence + 2;
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] {
        tampon_.vider();
        taire();
        porte_ = 1;
        vide_ = 0;
        gele_ = false;
    }
    // Plus aucun grain.
    void taire() noexcept [[clang::nonblocking]] {
        for (Grain& g : grains_) g.vivant = false;
        prises_ = 0;
        vivants_ = anciens_ = 0;
    }
    void geler(bool oui) noexcept [[clang::nonblocking]] { gele_ = oui; }
    bool gele() const noexcept [[clang::nonblocking]] { return gele_; }
    int vivants() const noexcept [[clang::nonblocking]] { return vivants_; }
    // Le plus loin qu'un grain peut aller chercher, en trames.
    double au_plus() const noexcept [[clang::nonblocking]] { return tampon_.au_plus() - garde_; }

    // Une trame de plus dans le tampon (rien, s'il est gelé).
    void ecrire(Paire x) noexcept [[clang::nonblocking]] {
        porte_ = couleur::glisser(porte_, gele_ ? 0 : 1, pas_porte_);
        if (porte_ > 0) {
            tampon_.ecrire(x * porte_);
            vide_ = 0;
        } else if (anciens_ > 0) {
            tampon_.ecrire(Paire{});
            vide_ += 1;
        }
    }

    // Un grain naît : il commence « retard » trames derrière l'écriture, se lit à « vitesse » (négative : à
    // l'envers), dure « duree » trames. « carre » : sa fenêtre est un sinus au carré (deux grains qui se
    // chevauchent à moitié font un volume constant s'ils lisent le même son) ; sinon un sinus (une énergie
    // constante s'ils ne lisent pas le même). Faux : il n'y avait plus de place.
    bool naitre(double retard, double vitesse, double duree, Paire gain, bool carre) noexcept [[clang::nonblocking]] {
        const Noyau& noyau = noyaux_->pour(std::fabs(vitesse));
        if (vivants_ >= GRAINS || prises_ + noyau.prises > PRISES_EN_TOUT) return false;
        // Son retard change au fil de sa vie : il s'éloigne de l'écriture s'il lit moins vite qu'elle n'avance,
        // il la rattrape sinon. Elle avance, ou pas (gelée) ; et gelée, elle peut repartir.
        const double marge = noyau.prises / 2 + 2;
        const double loin = au_plus() - vide_;
        const double libre = 1 - vitesse, tenu = -vitesse;
        double recule = std::max(0.0, std::max(libre, gele_ ? tenu : libre)), rattrape = std::max(0.0, gele_ ? -tenu : -libre);
        if ((recule + rattrape) * duree > loin - marge) duree = 0.98 * (loin - marge) / (recule + rattrape);
        if (duree < DUREE_MIN) return false;
        retard = std::clamp(retard, marge + rattrape * duree, loin - recule * duree);
        for (Grain& g : grains_) {
            if (g.vivant) continue;
            g.vivant = true;
            // Gelé, on compte depuis la fin du son gardé, pas depuis le silence écrit ensuite.
            g.position = static_cast<double>(tampon_.tete() + tampon_.taille()) - vide_ - retard;
            g.ancien = !gele_;
            if (g.ancien) anciens_++;
            g.vitesse = vitesse;
            g.reste = static_cast<int>(duree);
            // La fenêtre : une demi-période de sinus sur la durée, par récurrence.
            const double angle = couleur::PI / std::floor(duree);
            g.c = 2 * std::cos(angle);
            g.s1 = 0;
            g.s2 = -std::sin(angle);
            g.carre = carre;
            g.gain = gain;
            g.noyau = &noyau;
            prises_ += noyau.prises;
            vivants_++;
            return true;
        }
        return false;
    }

    // Ce que rendent tous les grains à cette trame ; ils avancent.
    Paire rendre() noexcept [[clang::nonblocking]] {
        Paire somme{};
        if (vivants_ == 0) return somme;
        const auto taille = static_cast<double>(tampon_.taille());
        for (Grain& g : grains_) {
            if (!g.vivant) continue;
            const double s = g.c * g.s1 - g.s2;
            g.s2 = g.s1;
            g.s1 = s;
            somme += tampon_.en(g.position, *g.noyau) * (g.gain * (g.carre ? s * s : s));
            g.position += g.vitesse;
            if (g.position >= 2 * taille) g.position -= taille;
            else if (g.position < taille) g.position += taille;
            if (--g.reste <= 1) {
                g.vivant = false;
                prises_ -= g.noyau->prises;
                vivants_--;
                if (g.ancien) anciens_--;
            }
        }
        return somme;
    }

private:
    struct Grain {
        bool vivant = false, carre = true, ancien = false;
        double position = 0, vitesse = 1;
        int reste = 0;
        double c = 0, s1 = 0, s2 = 0;
        Paire gain{};
        const Noyau* noyau = nullptr;
    };

    const Noyaux* noyaux_ = nullptr;
    Tampon<Paire> tampon_;
    Grain grains_[GRAINS];
    int prises_ = 0, vivants_ = 0, anciens_ = 0;
    double porte_ = 1, pas_porte_ = 0, garde_ = 0, vide_ = 0;
    bool gele_ = false;
};

}  // namespace atelier::effets::espace
