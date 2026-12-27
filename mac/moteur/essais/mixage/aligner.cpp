// TakoTakt Atelier : tout ce que le séquenceur décide au même instant s'entend au même instant. Les pistes entre
// elles, avec leurs effets et leurs envois ; les deux côtés, la console DS et le moteur Atelier.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <numbers>
#include <string>
#include <vector>

#include "effets/exemple/gain.h"
#include "essai.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "mixage/ligne_retard.h"

using namespace atelier;
using namespace atelier::banc;
using atelier::essais::Regie;

namespace {

namespace id = reg::id;

// Un effet qui ne fait que retarder, de 100 trames, à la place de la Saturation.
struct RetardALaPlaceDeLaSaturation {
    fabrique::FaitEffet avant = fabrique::remplacer_effet(
        reg::code_module::saturation, +[]() -> std::unique_ptr<Effet> { return effets::gain_d_exemple(ports::effet(id::saturation_sortie), 100); });
    ~RetardALaPlaceDeLaSaturation() { fabrique::remplacer_effet(reg::code_module::saturation, avant); }
};

Signal decaler(const Signal& s, std::size_t n) {
    Signal r(s.size(), 0.0);
    std::copy(s.begin(), s.end() - static_cast<std::ptrdiff_t>(n), r.begin() + static_cast<std::ptrdiff_t>(n));
    return r;
}

double saut_d_un_sinus(double hz, double amplitude) { return en_db(2 * std::numbers::pi * hz * amplitude / 48000); }

}  // namespace

ESSAI(aligner_la_ligne_a_retard_rend_le_son_au_bit_pres) {
    mixage::LigneRetard l;
    l.preparer(2, 1000, 48000);
    const Signal g = bruit(0.5, 6400, 1), d = bruit(0.5, 6400, 2);
    // Des lots de toutes tailles, et un retard connu avant que rien n'y passe : ni fondu, ni trou.
    for (int retard : {0, 1, 63, 64, 137, 1000}) {
        l.preparer(2, 1000, 48000);
        l.viser(retard);
        Signal a = g, b = d;
        std::size_t i = 0;
        for (int k = 0; i < a.size(); k++) {
            const int n = static_cast<int>(std::min<std::size_t>(static_cast<std::size_t>(1 + (k * 7) % 64), a.size() - i));
            double* canaux[2] = {&a[i], &b[i]};
            l.passer(canaux, n);
            i += static_cast<std::size_t>(n);
        }
        VERIFIER(a == decaler(g, static_cast<std::size_t>(retard)) && b == decaler(d, static_cast<std::size_t>(retard)));
    }
    // Changé en route : du sinus, ni saut ni trou, puis le nouveau retard, exact. Deux fois de suite aussi.
    const Signal s = sinus(220, 0.5, 48000, 9600);
    l.preparer(1, 1000, 48000);
    Signal x = s;
    for (std::size_t i = 0; i < x.size(); i += 64) {
        if (i == 3200) l.viser(610);
        if (i == 3264) l.viser(33);
        double* canal[1] = {&x[i]};
        l.passer(canal, 64);
    }
    VERIFIER(saut_db(x) < saut_d_un_sinus(220, 0.5) + 6);
    VERIFIER(std::equal(x.end() - 4800, x.end(), s.end() - 4800 - 33));
}

ESSAI(aligner_une_piste_qui_retarde_n_en_decale_aucune) {
    // La même note sur deux pistes, l'une à travers un Limiteur (660 trames à 48 kHz) qui ne fait rien d'autre :
    // chacune seule rend le même son, au même instant, au bit près.
    Son seule[2];
    int retard = 0;
    for (int k = 0; k < 2; k++) {
        Etabli e({48000, 0, true, 1});
        VERIFIER(e.effet(0, 0, "limiteur"));
        for (int t : {0, 1}) e.regler(t, "melange.osc1", 20);
        e.regler(k, "tranche.solo", 1);
        e.note(0, 69, 127);
        e.note(1, 69, 127);
        seule[k] = e.rendre(0.3);
        retard = e.moteur().retard();
        VERIFIER(e.moteur().alignement().pistes == retard && retard > 600);
    }
    VERIFIER(niveaux(seule[0].g).crete_db > -20);
    VERIFIER(nul_db(seule[0].g, seule[1].g) == SILENCE_DB && nul_db(seule[0].d, seule[1].d) == SILENCE_DB);
    // Et rien ne sort avant ce retard annoncé.
    VERIFIER(niveaux(Signal(seule[1].g.begin(), seule[1].g.begin() + retard - 40)).crete_db < -100);
}

ESSAI(aligner_un_envoi_et_son_retour) {
    // Une piste part en entier vers un retour dont l'effet retarde de 100 trames : le retour et le son direct
    // s'ajoutent en phase, +6 dB au lieu d'un peigne.
    const RetardALaPlaceDeLaSaturation retard;
    for (int retour : {RETOUR_ECHO, RETOUR_REVERBE}) {
        Etabli e({48000, 0, true, 1});
        VERIFIER(e.effet(retour, 0, "saturation"));
        e.regler(0, "melange.osc1", 20);
        e.regler(0, retour == RETOUR_ECHO ? "tranche.envoi_echo" : "tranche.envoi_reverbe", 100);
        e.note(0, 81, 127);
        const Son s = e.rendre(0.4);
        VERIFIER_PROCHE(raie_db(s.depuis(0.2).g, 48000, 880), en_db(0.4), 0.001);
        VERIFIER(e.moteur().alignement().retours == 100);
    }
}

ESSAI(aligner_un_fut_et_ce_qu_il_envoie_de_lui_meme) {
    // L'envoi propre à un fût saute les effets de sa piste, pas leur retard. Il suit son volume et son muet.
    const RetardALaPlaceDeLaSaturation retard;
    int total = 0;
    auto kick = [&total](bool effet, double volume, bool muet) {
        Etabli e({48000, 0, false, 1});
        if (effet) VERIFIER(e.effet(PISTE_BATTERIE, 0, "saturation"));
        e.regler(PISTE_BATTERIE, "fut_couleur.echo", 100, 0);
        e.regler(PISTE_BATTERIE, "tranche.volume", volume);
        e.regler(PISTE_BATTERIE, "tranche.muet", muet ? 1 : 0);
        e.rendre(0.05);
        e.frapper(0, 127);
        total = e.moteur().retard();
        return e.rendre(0.3);
    };
    const Son bas = kick(false, -12, false), muet = kick(false, 0, true), sans = kick(false, 0, false);
    const int avant = total;
    const Son avec = kick(true, 0, false);
    VERIFIER(niveaux(sans.g).crete_db > -12);
    // Les voix retardent plus que la batterie : l'effet y perd d'abord cette avance.
    VERIFIER(total > avant && nul_db(sans.g, avec.g, total - avant) == SILENCE_DB);
    VERIFIER_PROCHE(niveaux(bas.g).crete_db, niveaux(sans.g).crete_db - 12, 0.01);
    VERIFIER(niveaux(muet.g).crete_db == SILENCE_DB);
}

ESSAI(aligner_un_effet_pose_en_jouant_ne_clique_pas) {
    // Un Limiteur posé sur une piste décale toutes les autres d'autant : elles y vont en fondu.
    Etabli e({48000, 0, true, 1});
    e.regler(1, "melange.osc1", 30);
    e.note(1, 57, 127);
    e.rendre(0.3);
    VERIFIER(e.effet(0, 0, "limiteur"));
    const Son pose = e.rendre(0.3);
    VERIFIER(e.moteur().alignement().pistes > 600);
    VERIFIER(e.effet(0, 0, ""));
    const Son retire = e.rendre(0.3);
    VERIFIER(e.moteur().alignement().pistes < 100);
    for (const Son* s : {&pose, &retire}) {
        VERIFIER(saut_db(s->g) < saut_d_un_sinus(220, 0.3) + 6);
        VERIFIER_PROCHE(raie_db(s->depuis(0.1).g, 48000, 220), en_db(0.3), 0.01);
    }
}

// ---- Les deux côtés.

namespace {

constexpr std::uint8_t MELODIE = 3;

// Un kick à chaque noire, le même son des deux côtés : celui de la DS, que la batterie de l'Atelier rejoue tel
// quel (batterie/son_ds.h). « cote » dit qui le joue. Une autre piste, muette et sans un pas, reste du côté DS :
// les deux côtés s'attendent.
void un_kick(Regie& r, double cote, double autre = 0) {
    r.dire(msg::ProjetDebut{});
    r.dire(msg::Reglage{PISTE_BATTERIE, 0, id::piste_cote, cote});
    r.dire(msg::Reglage{0, 0, id::piste_cote, autre});
    for (std::uint16_t i = 0; i < 16; i += 4) r.dire(msg::Reglages{PISTE_BATTERIE, {{i, id::frappe_actif, 1}, {i, id::frappe_velocite, 127}}});
    r.dire(msg::ProjetFin{});
    r.rendre(static_cast<int>(0.05 * r.sortie->ouverte.frequence / r.sortie->ouverte.bloc) + 2);
}

// Où commencent les quatre premiers coups, en trames depuis « lire » : quand le son passe le dixième de sa crête.
std::vector<double> attaques(double frequence, std::uint32_t bloc, double cote) {
    Regie r(frequence, bloc);
    un_kick(r, cote);
    r.dire(msg::Transport{1, 0});
    const std::size_t depart = r.g.size();
    r.rendre(static_cast<int>(2.1 * frequence / bloc));
    VERIFIER(!r.bloquee && r.decrochages() == 0);
    std::vector<double> v;
    const auto noire = static_cast<std::size_t>(frequence / 2);
    for (std::size_t k = 0; k < 4; k++) {
        const std::size_t de = depart + k * noire;
        double crete = 0;
        for (std::size_t i = de; i < de + noire && i < r.g.size(); i++) crete = std::max(crete, std::fabs(r.g[i]));
        VERIFIER(crete > 0.05);
        for (std::size_t i = de; i < de + noire && i + 1 < r.g.size(); i++) {
            const double a = std::fabs(r.g[i]), b = std::fabs(r.g[i + 1]);
            if (b < 0.1 * crete) continue;
            v.push_back(static_cast<double>(i - depart) + (b > a ? std::clamp((0.1 * crete - a) / (b - a), 0.0, 1.0) : 0));
            break;
        }
    }
    return v;
}

// L'écart le plus grand entre les deux côtés, frappe par frappe, en trames de la carte.
double ecart(double frequence, std::uint32_t bloc) {
    const std::vector<double> ds = attaques(frequence, bloc, 0), atelier = attaques(frequence, bloc, 1);
    VERIFIER(ds.size() == 4 && atelier.size() == 4);
    double pire = 0;
    for (std::size_t k = 0; k < std::min(ds.size(), atelier.size()); k++) pire = std::max(pire, std::fabs(ds[k] - atelier[k]));
    return pire;
}

}  // namespace

ESSAI(aligner_les_deux_cotes_frappent_ensemble) {
    // La DS prend une frappe à sa trame, une et demie de la carte à 48 kHz : on ne peut pas faire mieux.
    for (std::uint32_t bloc : {128u, 512u}) VERIFIER(ecart(48000, bloc) < 2);
    VERIFIER(ecart(44100, 441) < 2);        // un bloc qui ne tombe pas sur un tour
}

ESSAI(aligner_une_note_du_clavier_part_tout_de_suite) {
    // La console a plus de mille trames de retard au bloc de 512. Le séquenceur l'attend ; le clavier, non.
    Regie r(48000, 512, true);
    un_kick(r, 1);
    const Alignement& a = r.moteur->atelier().alignement();
    VERIFIER(a.tours > 15 && a.total() == static_cast<int>(r.moteur->console().retard()) + a.general);
    r.dire(msg::Note{MELODIE, 84, 127});
    const std::size_t ici = r.g.size();
    r.rendre(4);
    std::size_t i = ici;
    while (i < r.g.size() && std::fabs(r.g[i]) < 0.01) i++;
    // Le retard des voix, le reste d'un tour, le général : 6,3 ms au plus à 48 kHz.
    VERIFIER(i - ici < static_cast<std::size_t>(a.pistes + TOUR + a.general + 10));
    VERIFIER(i - ici >= static_cast<std::size_t>(a.pistes + a.general - 40));
}

ESSAI(aligner_sans_piste_de_la_ds_rien_n_attend) {
    Regie r(48000, 512, true);
    un_kick(r, 1, 1);
    const Alignement& a = r.moteur->atelier().alignement();
    VERIFIER(a.tours == 0 && a.reste == 0 && a.console == 0 && a.total() == a.pistes + a.general);
    r.dire(msg::Transport{1, 0});
    r.rendre(20);
    // Une piste passe du côté DS en jouant : on l'attend. Elle revient : l'attente reste jusqu'à l'arrêt, pour ne
    // pas faire sauter la musique en avant.
    r.dire(msg::Reglage{0, 0, id::piste_cote, 0});
    r.rendre(2);
    VERIFIER(a.tours > 15);
    r.dire(msg::Reglage{0, 0, id::piste_cote, 1});
    r.rendre(20);
    VERIFIER(a.tours > 15);
    r.dire(msg::Transport{0, 0});
    r.rendre(20);
    VERIFIER(a.tours == 0 && r.moteur->atelier().perdus() == 0);
}

ESSAI(aligner_changer_de_cote_en_jouant_garde_le_temps) {
    // Le bouton DS / Atelier tourné à chaque noire : les frappes restent à leur place, sans une de trop ni de moins.
    Regie r(48000, 128);
    un_kick(r, 0);
    r.dire(msg::Transport{1, 0});
    const std::size_t depart = r.g.size();
    for (int noire = 0; noire < 8; noire++) {
        // Le tour, à mi-chemin entre deux frappes.
        r.rendre(noire == 0 ? 94 : 188);
        r.dire(msg::Reglage{PISTE_BATTERIE, 0, id::piste_cote, noire % 2 == 0 ? 1.0 : 0.0});
    }
    r.rendre(60);
    std::vector<double> coups;
    const double crete = std::pow(10.0, niveaux(r.g).crete_db / 20);
    for (std::size_t i = depart; i < r.g.size(); i++) {
        if (std::fabs(r.g[i]) < 0.1 * crete) continue;
        coups.push_back(static_cast<double>(i - depart));
        i += 12000;     // le reste du coup
    }
    VERIFIER(coups.size() == 8);
    for (std::size_t k = 1; k < coups.size(); k++) VERIFIER_PROCHE(coups[k] - coups[0], 24000.0 * static_cast<double>(k), 3);
}

BANC(aligner_les_deux_cotes) {
    std::printf("    carte, bloc : la console, l'attente de l'Atelier, l'écart mesuré entre les deux côtés\n");
    for (double f : {44100.0, 48000.0, 96000.0})
        for (std::uint32_t bloc : {64u, 128u, 256u, 512u}) {
            int console = 0, attente = 0;
            {
                Regie r(f, bloc);
                un_kick(r, 1);
                console = static_cast<int>(r.moteur->console().retard());
                const Alignement& a = r.moteur->atelier().alignement();
                attente = a.tours * TOUR + a.reste;
            }
            const double e = ecart(f, bloc);
            std::printf("    %6.0f Hz, %4u : %5d trames, %5d trames, %4.2f trame (%.3f ms)\n", f, bloc, console, attente, e, 1000 * e / f);
        }
}
