// TakoTakt Atelier : les Grains et le Gel. Ce que relit un grain, à quelle hauteur, dans quel sens ; ce que
// tient un gel.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <utility>

#include "effets/espace/outils_espace.h"
#include "effets/espace/queues.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;
namespace queues = atelier::effets::espace::queues;

namespace {

// Des grains qui se relaient exactement : vingt par seconde, d'un dixième de seconde chacun.
const Reglages RELAIS = {{"grains.taille", 100}, {"grains.densite", 20}};

Signal depuis(const Signal& s, std::size_t debut) { return Signal(s.begin() + static_cast<std::ptrdiff_t>(std::min(debut, s.size())), s.end()); }
double rms_de(const Signal& s, std::size_t debut, std::size_t n) { return niveaux(Signal(s.begin() + static_cast<std::ptrdiff_t>(debut), s.begin() + static_cast<std::ptrdiff_t>(debut + n))).rms_db; }

}  // namespace

ESSAI(espace_grains) {
    commun("grains", {{"grains.position", 10}, {"grains.ecart", 30}, {"grains.hauteur", 7}});
    // Des grains qui se relaient laissent passer le sinus tel quel : le moindre clic s'y voit.
    VERIFIER(pire_clic("grains", RELAIS).pendant_db < -30);
    secouer("grains", 200);
}

// Sans hauteur, sans position ni écart, des grains qui se relaient rendent le son d'entrée, dix trames plus
// tard : la lecture d'un grain et le relais de deux fenêtres ne lui changent rien.
ESSAI(espace_grains_rendent_le_son) {
    const Son entree = des_deux(bruit(0.4, 48000, 6));
    const Son s = EffetNu("grains", RELAIS).passer(entree, 0);
    const Signal etabli = depuis(s.g, 9600), attendu = Signal(entree.g.begin() + 9600 - 9, entree.g.end() - 9);
    // (La fenêtre d'un grain se calcule par récurrence : deux fenêtres se complètent à −195 dB près.)
    VERIFIER(nul_db(attendu, etabli) < -180);
    std::printf("    des grains qui se relaient : le son d'entrée, neuf trames plus tard, à %.0f dB près\n", nul_db(attendu, etabli));
    // Les lots coupés n'importe où : le même son.
    VERIFIER(nul_db(s.g, EffetNu("grains", RELAIS).passer(entree).g) < -250);
}

// La hauteur : un grain relit plus vite ou moins vite. Et dans l'autre sens.
ESSAI(espace_grains_hauteur_et_sens) {
    const Son la = des_deux(sinus(440, 0.4, 48000, 96000));
    for (const auto& [demi_tons, hz] : {std::pair<double, double>{12, 880}, {-12, 220}, {7, 659.2551}, {24, 1760}}) {
        const Son s = EffetNu("grains", avec(RELAIS, {{"grains.hauteur", demi_tons}})).passer(la);
        double ou = 0;
        spectre(depuis(s.g, 48000), 48000).pic(100, 4000, &ou);
        VERIFIER(std::fabs(cents(ou, hz)) < 15);
    }
    // Des coups qui tombent vite et s'éteignent lentement : relus à l'envers, ils montent lentement et tombent vite.
    Signal coups(96000, 0.0);
    for (std::size_t i = 0; i < coups.size(); i++) coups[i] = 0.5 * std::exp(-static_cast<double>(i % 2400) / 240);
    auto qui_monte = [&](double sens) {
        const Son s = EffetNu("grains", avec(RELAIS, {{"grains.sens", sens}})).passer(des_deux(coups));
        int monte = 0, tout = 0;
        for (std::size_t i = 48000; i + 1 < s.g.size(); i++, tout++) monte += std::fabs(s.g[i + 1]) > std::fabs(s.g[i]) ? 1 : 0;
        return static_cast<double>(monte) / tout;
    };
    const double avant = qui_monte(0), arriere = qui_monte(1), hasard = qui_monte(2);
    VERIFIER(avant < 0.2 && arriere > 0.8);
    VERIFIER(hasard > 0.3 && hasard < 0.7);
}

// Transposé de deux octaves vers le haut, ce qui dépasserait la moitié de la fréquence est retiré avant de se
// replier : un sinus de 9 kHz (36 kHz une fois relu) ne revient pas à 12 kHz.
ESSAI(espace_grains_sans_repliement) {
    const Reglages haut = avec(RELAIS, {{"grains.hauteur", 24}});
    const Son replie = EffetNu("grains", haut).passer(des_deux(sinus(9000, 0.4, 48000, 96000)));
    const Son passe = EffetNu("grains", haut).passer(des_deux(sinus(1000, 0.4, 48000, 96000)));
    const double a12 = spectre(depuis(replie.g, 48000), 48000).pic(11000, 13000) - 20 * std::log10(0.4);
    const double a4 = spectre(depuis(passe.g, 48000), 48000).pic(3900, 4100) - 20 * std::log10(0.4);
    VERIFIER(a12 < -60);
    VERIFIER(a4 > -3);
    std::printf("    à +24 demi-tons : 9 kHz se replierait à 12 kHz, il y sort à %.0f dB ; 1 kHz sort à 4 kHz à %+.1f dB\n", a12, a4);
}

// Le volume reste celui du son, que les grains soient rares ou qu'il y en ait trente à la fois.
ESSAI(espace_grains_volume) {
    const Son entree = des_deux(bruit(0.3, 144000, 7));
    std::printf("    le son traité sous un bruit :");
    for (const auto& [taille, densite] : {std::pair<double, double>{90, 24}, {30, 60}, {300, 40}, {500, 60}, {40, 200}}) {
        const Son s = EffetNu("grains", {{"grains.taille", taille}, {"grains.densite", densite}, {"grains.ecart", 50}}).passer(entree);
        const double n = niveaux(depuis(s.mono(), 96000)).rms_db - niveaux(entree.g).rms_db;
        VERIFIER(n > -9 && n < 3);
        std::printf(" %g ms × %g/s %+.1f dB ;", taille, densite, n);
    }
    std::printf("\n");
}

// Gelés, les grains tournent sans fin dans ce qu'ils ont ; dégelés, ils s'arrêtent au temps dit.
ESSAI(espace_grains_geler_et_queue) {
    const Reglages r = {{"grains.position", 40}, {"grains.ecart", 60}};
    EffetNu e("grains", r);
    e.passer(des_deux(bruit(0.3, 144000, 8)));
    e.regler("grains.geler", 1);
    const Son tenu = e.passer(des_deux(silence(480000)));
    VERIFIER(rms_de(tenu.g, 432000, 48000) > rms_de(tenu.g, 0, 48000) - 6);
    VERIFIER(queues::grains(90, 40, 60, true) == queues::SANS_FIN);
    EffetNu libre("grains", r);
    const double avant = niveaux(libre.passer(des_deux(bruit(0.3, 144000, 8))).g).crete_db;
    const double dite = queues::grains(90, 40, 60, false);
    const Son fin = libre.passer(des_deux(silence(static_cast<std::size_t>((dite + 0.5) * 48000))));
    VERIFIER(niveaux(depuis(fin.g, static_cast<std::size_t>(dite * 48000))).crete_db < avant - 100);
    VERIFIER(niveaux(depuis(fin.g, static_cast<std::size_t>(0.5 * dite * 48000))).crete_db > avant - 100);
}

// ---- Le Gel.

ESSAI(espace_gel) {
    VERIFIER(pire_clic("gel", {}).pendant_db < -30);
    commun("gel", {{"gel.geler", 1}, {"gel.diffusion", 60}, {"gel.hauteur", 5}, {"gel.coupe_haut", 6000}});
    secouer("gel", 200);
    // Tant qu'il n'est pas gelé, le son traité est le son d'entrée.
    const Son entree = des_deux(bruit(0.4, 9600, 2));
    VERIFIER(nul_db(entree.g, EffetNu("gel").passer(entree, 0).g) == SILENCE_DB);
}

// Gelé, il tient : sans diffusion, une boucle de la taille dite, dont le raccord ne s'entend pas ; le son
// d'entrée n'est plus dans le son traité.
ESSAI(espace_gel_tient) {
    EffetNu e("gel", {{"gel.diffusion", 0}, {"gel.taille", 200}, {"gel.fondu", 20}});
    // Un accord tenu : de quoi juger le raccord.
    const Signal accord = somme(sinus(220, 0.2, 48000, 96000), somme(sinus(277.18, 0.15, 48000, 96000), sinus(329.63, 0.15, 48000, 96000)));
    e.passer(des_deux(accord));
    e.regler("gel.geler", 1);
    const Son tenu = e.passer(des_deux(silence(480000)));
    // La boucle : le son se répète toutes les 200 ms (9 600 trames), exactement.
    VERIFIER(nul_db(Signal(tenu.g.begin() + 48000, tenu.g.begin() + 96000), Signal(tenu.g.begin() + 57600, tenu.g.begin() + 105600)) < -200);
    // Il tient : dix secondes plus tard, le même niveau, celui du son d'avant à 1 dB près.
    const double niveau = rms_de(tenu.g, 48000, 48000);
    VERIFIER(std::fabs(rms_de(tenu.g, 432000, 48000) - niveau) < 0.01);
    VERIFIER(std::fabs(niveau - niveaux(accord).rms_db) < 1);
    // Le raccord : pas de cassure de plus que l'accord lui-même n'en a.
    VERIFIER(cassure_db(Signal(tenu.g.begin() + 48000, tenu.g.begin() + 96000)) < cassure_db(accord) + 1);
    // Le spectre est celui de l'accord : rien d'autre que ses trois notes au-dessus de −50 dB.
    const Spectre sp = spectre(Signal(tenu.g.begin() + 48000, tenu.g.end()), 48000);
    VERIFIER(sp.pic(400, 20000) < sp.pic(200, 240) - 50);
    std::printf("    tenu dix secondes : %+.2f dB par rapport au son d'avant ; hors de l'accord, %.0f dB sous lui\n", niveau - niveaux(accord).rms_db, sp.pic(400, 20000) - sp.pic(200, 240));

    // Dégelé : il s'en va dans le temps du fondu, puis le son traité redevient le son d'entrée.
    e.regler("gel.geler", 0);
    e.regler("gel.fondu", 100);
    const Son part = e.passer(des_deux(silence(9600)));
    VERIFIER(niveaux(Signal(part.g.begin() + 4900, part.g.end())).crete_db == SILENCE_DB);
    VERIFIER(niveaux(Signal(part.g.begin(), part.g.begin() + 4700)).crete_db > -40);
    const Son entree = des_deux(bruit(0.4, 9600, 3));
    VERIFIER(nul_db(entree.g, e.passer(entree, 0).g) == SILENCE_DB);
}

// La diffusion : plus de boucle qu'on reconnaît, et le volume ne bat pas pour autant. La hauteur transpose
// ce qui est tenu ; la largeur à 0 le met au centre.
ESSAI(espace_gel_diffusion_hauteur_largeur) {
    auto tenir = [](const Reglages& r, const Son& quoi) {
        EffetNu e("gel", avec({{"gel.taille", 200}, {"gel.fondu", 20}}, r));
        e.passer(quoi);
        e.regler("gel.geler", 1);
        return e.passer(des_deux(silence(288000)));
    };
    Son large = des_deux(bruit(0.3, 96000, 9));
    large.d = bruit(0.3, 96000, 10);
    const Son nappe = tenir({{"gel.diffusion", 100}}, large);
    VERIFIER(nul_db(Signal(nappe.g.begin() + 48000, nappe.g.begin() + 96000), Signal(nappe.g.begin() + 57600, nappe.g.begin() + 105600)) > -6);
    // Son niveau, par demi-secondes : il tient à 2 dB près, et vaut celui du son d'avant à 3 dB près.
    double bas = 100, haut = -100;
    for (std::size_t k = 2; k < 12; k++) {
        const double n = rms_de(nappe.g, k * 24000, 24000);
        bas = std::min(bas, n);
        haut = std::max(haut, n);
    }
    VERIFIER(haut - bas < 2);
    VERIFIER(std::fabs(0.5 * (haut + bas) - niveaux(large.g).rms_db) < 3);
    std::printf("    diffusion à 100 %% : le niveau va de %+.1f à %+.1f dB par rapport au son d'avant\n", bas - niveaux(large.g).rms_db, haut - niveaux(large.g).rms_db);

    const Son la = des_deux(sinus(440, 0.3, 48000, 96000));
    for (const auto& [demi_tons, hz] : {std::pair<double, double>{7, 659.2551}, {-12, 220}, {24, 1760}}) {
        double ou = 0;
        spectre(depuis(tenir({{"gel.hauteur", demi_tons}, {"gel.diffusion", 0}}, la).g, 48000), 48000).pic(100, 4000, &ou);
        VERIFIER(std::fabs(cents(ou, hz)) < 5);
    }
    const Son centre = tenir({{"gel.largeur", 0}, {"gel.diffusion", 50}}, large);
    VERIFIER(nul_db(centre.g, centre.d) < -250);
    const Son sombre = tenir({{"gel.coupe_haut", 1000}, {"gel.diffusion", 0}}, large), clair = tenir({{"gel.diffusion", 0}}, large);
    VERIFIER(spectre(depuis(sombre.g, 48000), 48000).pic(7000, 9000) < spectre(depuis(clair.g, 48000), 48000).pic(7000, 9000) - 30);
    VERIFIER(queues::gel(50, true) == queues::SANS_FIN && queues::gel(300, false) < 0.32);
}
