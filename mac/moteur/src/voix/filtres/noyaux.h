// TakoTakt Atelier : les noyaux des filtres. Ce qui se calcule à chaque échantillon, à la fréquence
// haute : le filtre d'état et sa saturation, le peigne, le filtre de la DS.
#pragma once

#include <algorithm>
#include <cmath>

#include "voix/filtres/sature.h"

namespace atelier::voix::filtres {

// ---- Le filtre d'état, sans retard dans sa boucle, la saturation dedans.
//
// En analogique (le temps compté en périodes de la coupure) :
//     w     = entrée + (2 − k) bande            ce qui entre, plus ce que la résonance réinjecte
//     haut  = s(w) − 2 bande − bas              s : la courbe de sature.h
//     bande' = haut        bas' = bande
// Tant que w reste sous 1, s(w) = w : haut = entrée − k bande − bas, le filtre d'état ordinaire. Au-delà,
// l'entrée et la réinjection se partagent la courbe : un son poussé fort s'écrête et sa résonance
// s'efface ; sans entrée, avec k négatif, la courbe arrête la montée de l'oscillation.
//
// En numérique, s(w) = w − e(w) : la part droite passe par les intégrateurs trapézoïdaux, sans retard
// (c'est le filtre d'état ordinaire, que accord.h règle) ; l'excès e y entre lissé en triangle
// (sature.h), donc sans repliement. Ce triangle finit sur l'échantillon en cours : l'équation de
// « bande » garde une seule inconnue et une seule racine, que Newton trouve en deux ou trois pas, et
// seulement quand la courbe travaille.
struct EtatVariable {
    double bande = 0, bas = 0, w = 0;
    double queue = 0;       // ce que le segment d'avant laisse d'excès au triangle suivant
};

// Un échantillon. « c » : l'entrée, déjà poussée. Rend haut, bande et bas tels qu'ils étaient un
// échantillon plus tôt : c'est l'instant pour lequel vaut l'excès lissé, et les trois sorties doivent
// être prises au même instant pour se mélanger juste. Le filtre a donc un échantillon de retard.
inline void etat_sature(EtatVariable& e, double c, double g, double k, double& haut, double& bande, double& bas) noexcept [[clang::nonblocking]] {
    const double q = 2 - k;
    const double un = 1 + g * (k + g);
    const double r = e.bande * (1 - g * (2 + g)) - 2 * g * e.bas;
    double b = (r + g * (e.w + c - 2 * e.queue)) / un;
    double w = c + q * b;
    double ex = e.queue;
    if (e.queue != 0 || std::fabs(w) > 1 || std::fabs(e.w) > 1) {
        const double carre = (1 + g) * (1 + g);
        bool resolu = false;
        if (std::fabs(e.w) >= 2) {
            // Sur le plafond de la courbe, l'excès suit w en ligne droite : l'équation n'a plus de courbe,
            // elle se résout d'un coup. C'est le cas de presque tous les échantillons d'un son poussé fort.
            const double plafond = std::copysign(1.5, e.w);
            const double ea = e.w - plafond;
            // carre b − g (w0 + w) + 2 g (queue + ea / 3 + (w − plafond) / 6) − r = 0, avec w = c + q b.
            const double b1 = (r + g * (e.w + c) - 2 * g * (e.queue + ea * (1.0 / 3) + (c - plafond) * (1.0 / 6))) / (carre - g * q * (2.0 / 3));
            const double w1 = c + q * b1;
            if (std::fabs(w1) >= 2 && (w1 > 0) == (e.w > 0)) {      // w est resté sur le même plafond
                b = b1;
                w = w1;
                const double eb = w - plafond;
                ex = e.queue + ea * (1.0 / 3) + eb * (1.0 / 6);
                e.queue = ea * (1.0 / 6) + eb * (1.0 / 3);
                resolu = true;
            }
        }
        if (!resolu) {
            Segment s = exces_segment<Courbe>(e.w, w);
            for (int tour = 0; tour < 5; tour++) {
                const double ecart = carre * b - g * (e.w + w) + 2 * g * (e.queue + s.debut) - r;
                const double pas = ecart / (un + 2 * g * q * s.pente);
                b -= pas;
                w = c + q * b;
                s = exces_segment<Courbe>(e.w, w);
                if (std::fabs(pas) <= 1e-10 * (1 + std::fabs(b))) break;
            }
            ex = e.queue + s.debut;
            e.queue = s.fin;
        }
    }
    haut = e.w - ex - 2 * e.bande - e.bas;
    bande = e.bande;
    bas = e.bas;
    e.bas += g * (b + e.bande);
    e.bande = b;
    e.w = w;
}

// Le même sans la courbe (la seconde paire du Bas 24, les formants) : rien à résoudre.
inline double etat_lineaire(EtatVariable& e, double c, double g, double k) noexcept [[clang::nonblocking]] {
    const double r = e.bande * (1 - g * (2 + g)) - 2 * g * e.bas;
    const double b = (r + g * (e.w + c)) / (1 + g * (k + g));
    const double w = c + (2 - k) * b;
    const double l = e.bas + g * (b + e.bande);
    e.bande = b;
    e.bas = l;
    e.w = w;
    return w - 2 * b - l;
}

// ---- Lire une ligne à retard entre deux cases : Lagrange d'ordre 3. Avec « d » de 1 à 2, les quatre
// cases sont autour du point lu : le gain ne dépasse jamais 1, une boucle ne peut pas s'emballer.
inline void lagrange(double d, double h[4]) noexcept [[clang::nonblocking]] {
    const double a = d - 1, b = d - 2, c = d - 3;
    h[0] = -a * b * c * (1.0 / 6);
    h[1] = d * b * c * 0.5;
    h[2] = -d * a * c * 0.5;
    h[3] = d * a * b * (1.0 / 6);
}

// ---- Le peigne : y(t) = s(v(t)), v(t) = entrée + retour × y(t − D), la courbe dans la boucle.
//
// La ligne garde v, et la courbe s'applique à la lecture : son excès, lissé en triangle, vaut pour le
// point lu un échantillon plus tôt, donc on lit un échantillon plus loin. La boucle dure alors
// exactement D, que la courbe travaille ou non : un peigne qui s'entretient reste juste.
//
// Deux retouches dans la boucle :
//   - un amortissement léger (trois points, 0,5 % de perte à 20 kHz) : sans lui, le timbre d'un peigne
//     qui s'entretient dépendrait de la part de case où tombe son retard ;
//   - le continu en est retiré (un passe-haut à 0,05 % de la coupure) : c'est lui que la boucle porte le
//     mieux, et un peigne qui s'entretient finirait collé à une valeur fixe. Il avance la hauteur de
//     0,14 cent au plus.
// La sortie est s(v), avec un échantillon de retard (celui du lissage).
//
// Le retard ne saute pas : il va vers sa valeur d'un demi-échantillon par échantillon au plus (la ligne
// est alors lue entre la moitié et une fois et demie sa vitesse). Une ligne lue plus vite que cela
// claque. Un peigne met donc 85 ms à parcourir toute sa course : une modulation ordinaire (un vibrato,
// une enveloppe) ne s'en aperçoit pas, un saut de coupure devient un glissé très court.
inline constexpr int PEIGNE_TAILLE = 16384;         // 23,4 Hz au plus bas à 384 kHz
inline constexpr double PEIGNE_AMORTI_HZ = 283000;  // la perte d'un tour à la fréquence f : (f / 283 kHz)²
inline constexpr double PEIGNE_CONTINU = 0.0005;    // la coupure du passe-haut de la boucle, en part de celle du peigne
// Son coefficient pour un retard de D échantillons.
constexpr double peigne_continu(double retard) noexcept { return 2 * 3.141592653589793 * PEIGNE_CONTINU / retard; }
inline double peigne_amorti(double frequence_haute) noexcept [[clang::nonblocking]] {
    const double a = frequence_haute / (2 * 3.141592653589793 * PEIGNE_AMORTI_HZ);
    return a * a;
}
struct EtatPeigne {
    double* ligne = nullptr;
    int place = 0;
    double v1 = 0, v2 = 0;      // les deux v d'avant
    double queue_v = 0;         // l'excès laissé par le segment d'avant, pour la sortie
    double lu1 = 0, lu2 = 0;    // les deux lectures d'avant
    double queue_lu = 0;        // l'excès laissé par le segment d'avant, pour la boucle
    double continu = 0;         // ce que la boucle porte de continu
    double retard = 0;          // le retard où en est la ligne (0 : pas encore posé)
};
inline constexpr double PEIGNE_GLISSE = 0.5;
// Un échantillon. « c » : l'entrée, déjà poussée. « retard » : D, en échantillons (5 au moins).
inline double peigne(EtatPeigne& e, double c, double retard, double retour, double amorti, double continu) noexcept [[clang::nonblocking]] {
    e.retard = e.retard > 0 ? e.retard + std::clamp(retard - e.retard, -PEIGNE_GLISSE, PEIGNE_GLISSE) : retard;
    // La ligne a un échantillon de retard de plus (celui de l'amortissement), et on lit un échantillon
    // en avance : y vaudra pour la lecture d'avant.
    const double d = e.retard - 2;
    const int i0 = static_cast<int>(d) - 1;
    double h[4];
    lagrange(d - i0, h);
    const int m = PEIGNE_TAILLE - 1, p = e.place - i0;
    const double lu = h[0] * e.ligne[p & m] + h[1] * e.ligne[(p - 1) & m] + h[2] * e.ligne[(p - 2) & m] + h[3] * e.ligne[(p - 3) & m];
    const double y = e.lu1 - exces_lisse<Courbe>(e.queue_lu, e.lu1, lu);
    e.lu2 = e.lu1;
    e.lu1 = lu;
    const double v = c + retour * y;
    const double amortie = amorti * (v + e.v2) + (1 - 2 * amorti) * e.v1;
    e.continu += continu * (amortie - e.continu);
    e.ligne[e.place] = amortie - e.continu;
    e.place = (e.place + 1) & m;
    const double sortie = e.v1 - exces_lisse<Courbe>(e.queue_v, e.v1, v);
    e.v2 = e.v1;
    e.v1 = v;
    return sortie;
}

// ---- Le filtre de la DS. Sur la console, c'est un filtre d'état à intégrateurs trapézoïdaux calculé
// à 32 728,5 Hz : sa réponse est étirée par cette fréquence-là (un passe-bas y a un zéro à 16 364 Hz),
// et c'est sa couleur. Pour la retrouver à la fréquence haute, on garde ses équations telles quelles et
// on donne à ses deux mémoires la durée d'une trame de la DS : une ligne à retard de 11,7 échantillons
// (à 384 kHz), lue entre deux cases. Sa réponse est alors celle de la console jusqu'à 16 kHz, sans son
// calcul en entiers.
inline constexpr int DS_LIGNE = 64;
struct EtatDs {
    double ic1[DS_LIGNE] = {}, ic2[DS_LIGNE] = {};
    int place = 0;
    double y = 0, queue = 0;    // l'entrée poussée d'avant et ce qu'elle laisse d'excès, pour la saturation
    double x = 0;               // l'entrée d'avant
};
// Un échantillon. « h », « i0 » : la lecture d'une trame de la DS en arrière. Rend bande (v1) et bas (v2).
inline void ds_pas(EtatDs& e, const double h[4], int i0, double x, double a1, double a2, double a3, double& v1, double& v2) noexcept [[clang::nonblocking]] {
    const int m = DS_LIGNE - 1, p = e.place - i0;
    const double ic1 = h[0] * e.ic1[p & m] + h[1] * e.ic1[(p - 1) & m] + h[2] * e.ic1[(p - 2) & m] + h[3] * e.ic1[(p - 3) & m];
    const double ic2 = h[0] * e.ic2[p & m] + h[1] * e.ic2[(p - 1) & m] + h[2] * e.ic2[(p - 2) & m] + h[3] * e.ic2[(p - 3) & m];
    const double v3 = x - ic2;
    v1 = a1 * ic1 + a2 * v3;
    v2 = ic2 + a2 * ic1 + a3 * v3;
    e.ic1[e.place] = 2 * v1 - ic1;
    e.ic2[e.place] = 2 * v2 - ic2;
    e.place = (e.place + 1) & m;
}

}  // namespace atelier::voix::filtres
