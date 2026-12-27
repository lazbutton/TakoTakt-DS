// TakoTakt Atelier : le suréchantillonnage. Monter à 2, 4, 8 ou 16 fois la fréquence de la carte, en
// revenir, sans rien replier dans ce qu'on entend.
//
// Une cascade de filtres (sinus cardinal sous fenêtre de Kaiser, phase linéaire), un par doublement. Ce
// qu'elle tient, mesuré par essais/noyau/surech.cpp à 44,1, 48, 88,2 et 96 kHz :
//   - plat à ±0,01 dB jusqu'à 20 kHz ;
//   - sous −120 dB pour tout ce qui se replierait, à quelque hauteur que ce soit : rien ne passe au-dessus de
//     la moitié de la fréquence de la carte, ni au retour, ni à la montée (les images).
// Entre 20 kHz et cette moitié, elle descend.
//
// Pourquoi se soucier de ce qui se replie au-dessus de 20 kHz, qui ne s'entend pas ? Parce qu'un effet qui
// sature le mêle au reste et ramène leurs différences dans ce qu'on entend : à −68 dB pour une Saturation sur
// une scie à C5, à −35 pour un Pli. Un filtre demi-bande, moitié moins long, coupe en son milieu et laisse donc
// passer les deux côtés de cette limite : il ne sert qu'aux étages d'avant, où rien ne s'y trouve.
//
// La batterie garde une cascade « douce », tout en demi-bandes : moitié moins chère pour ses trente-deux coups,
// et ce qu'elle replie entre 20 et 24 kHz ne revient pas à plus de −79 dB à travers un Pli (−94 ailleurs),
// puisque les effets, eux, ne laissent plus passer d'images.
//
// Son retard est un nombre entier de trames de la carte (retard()).
//
//   Descente : de la fréquence haute à celle de la carte. C'est par elle que revient le son des voix.
//   Surech   : monter, calculer, redescendre : pour un effet qui sature (voir effets/LISEZMOI.md).
#pragma once

#include <vector>

namespace atelier {

// Le filtre d'un étage : son coefficient du centre, et ceux des décalages impairs (1, 3, 5…) de part et
// d'autre. Un demi-bande s'arrête là : ses décalages pairs valent zéro. Le dernier étage, plus raide, les a tous.
struct DemiBande {
    int c = 0;                      // le décalage du centre : le filtre a 2c + 1 coefficients
    double centre = 0.5;
    std::vector<double> a;          // a[j] : le coefficient du décalage 2j + 1
    std::vector<double> pairs;      // pairs[j] : celui du décalage 2j + 2 ; vide : un demi-bande

    // Son gain à cette fréquence, comptée en part de la fréquence où il travaille (0 à 0,5).
    double gain(double f) const;
};

// La cascade pour revenir de « facteur » fois la fréquence de la carte : du filtre qui travaille le
// plus haut à celui qui travaille le plus bas. « raide » : rien au-dessus de la moitié de la fréquence de la
// carte ; sinon, rien de ce qui se replierait sous 20 kHz.
std::vector<DemiBande> concevoir_cascade(double frequence, int facteur, bool raide = false);
// La dernière fréquence gardée plate : 20 kHz, ou un peu moins si la carte est sous 44,1 kHz.
double bande_plate(double frequence);

// La moitié des échantillons d'un canal.
class EtageBas {
public:
    void preparer(const DemiBande& f, int entrees_max);
    void vider() noexcept [[clang::nonblocking]];
    // n pair ; « sorties » reçoit n / 2 échantillons (peut être « entrees »).
    void passer(const double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]];

private:
    DemiBande f_;
    std::vector<double> h_;     // tous ses coefficients, si ce n'est pas un demi-bande
    std::vector<double> t_;     // les 2c derniers échantillons, puis ceux qui arrivent
    std::vector<double> u_;     // les mêmes, les pairs puis les impairs : un brouillon du demi-bande
};

// Le double des échantillons d'un canal.
class EtageHaut {
public:
    void preparer(const DemiBande& f, int entrees_max);
    void vider() noexcept [[clang::nonblocking]];
    // « sorties » reçoit 2n échantillons (pas « entrees »).
    void passer(const double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]];

private:
    DemiBande f_;
    std::vector<double> h_;     // tous ses coefficients, doublés ; ou, plus raide, ceux de chaque parité, à la suite
    int par_parite_ = 0;        // combien, alors, par parité (0 : un demi-bande)
    std::vector<double> t_;
};

// De la fréquence haute à celle de la carte, en stéréo.
class Descente {
public:
    // « trames_max » : le plus grand nombre de trames de la carte rendu par un appel.
    Descente(double frequence, int facteur, int trames_max);

    int facteur() const noexcept { return facteur_; }
    // Le retard, en trames de la carte : un nombre entier.
    int retard() const noexcept { return retard_; }
    // Sa queue, en trames de la carte : toute la longueur de ses filtres, le double de son retard. Après autant
    // de trames de silence, elle a tout rendu et elle est vide. Qui l'arrête plus tôt (au retard, elle n'en est
    // qu'à la moitié) y laisse la fin du son d'avant, qui sortira avec le suivant.
    int queue() const noexcept { return queue_; }
    void vider() noexcept [[clang::nonblocking]];
    // n trames de la carte : n × facteur échantillons lus de chaque côté, n écrits. Les entrées sont
    // abîmées (elles servent de brouillon).
    void passer(double* gauche, double* droite, int n, double* sortie_g, double* sortie_d) noexcept [[clang::nonblocking]];

private:
    int facteur_, retard_, queue_;
    std::vector<EtageBas> g_, d_;
};

// Monter, puis redescendre, en stéréo. Un effet qui crée des harmoniques calcule entre les deux.
class Surech {
public:
    // « facteur » : 1 (rien), 2, 4, 8 ou 16.
    Surech(double frequence, int facteur, int trames_max);

    int facteur() const noexcept { return facteur_; }
    // Le retard de l'aller et du retour, en trames de la carte : un nombre entier.
    int retard() const noexcept { return retard_; }
    void vider() noexcept [[clang::nonblocking]];
    // n trames lues, n × facteur échantillons écrits de chaque côté.
    void monter(const double* gauche, const double* droite, int n, double* haut_g, double* haut_d) noexcept [[clang::nonblocking]];
    // n × facteur échantillons lus (et abîmés), n trames écrites.
    void descendre(double* haut_g, double* haut_d, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]];

private:
    int facteur_, retard_ = 0;
    std::vector<EtageHaut> mg_, md_;
    std::vector<EtageBas> dg_, dd_;
    std::vector<double> brouillon_g_, brouillon_d_;
};

}  // namespace atelier
