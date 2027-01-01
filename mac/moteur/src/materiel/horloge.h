// TakoTakt Atelier : deux cartes, deux horloges. Chacune compte ses trames ; l'heure de la machine, notée de temps en temps à
// côté du compte, est ce qu'elles ont en commun. D'une suite de ces points, la droite qui passe entre eux : quelle trame à quelle
// heure, et à quelle cadence la carte tourne vraiment.
//
// Rien ici n'est pour le fil du son (là, c'est ancre.h, qui suit au fur et à mesure). On a tout sous la main, le passé comme la
// suite : la cadence est une médiane, qu'un trou ou un réveil en retard ne tire pas à lui.
#pragma once

#include <span>

namespace atelier::materiel {

struct PointDHorloge {
    double trame = 0;
    double seconde = 0;         // celle de la machine
};

struct Droite {
    double trame0 = 0, seconde0 = 0;
    double cadence = 48000;     // trames par seconde de la machine

    double trame_a(double s) const noexcept { return trame0 + (s - seconde0) * cadence; }
    double seconde_a(double trame) const noexcept { return seconde0 + (trame - trame0) / cadence; }
};

// Juste autour de cette seconde ; loin d'elle, la cadence fait foi. « nominale » : celle que la carte annonce, dont une vraie ne
// s'écarte jamais de plus d'un millième. Aucun point : faux.
bool tracer(std::span<const PointDHorloge> points, double autour, double nominale, Droite& droite);

}  // namespace atelier::materiel
