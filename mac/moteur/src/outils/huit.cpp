// TakoTakt Atelier : les huit molettes, les mêmes sur tous les sons (voir huit.h).
#include "outils/huit.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <initializer_list>
#include <iterator>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "batterie/son_ds.h"
#include "registre_gen.h"

namespace atelier::outils {

namespace {

namespace id = reg::id;
namespace src = reg::source;
namespace mod = reg::code_module;

enum Onde { CARRE = 1, SINUS = 3, BRUIT = 4 };
enum Mode { MIX = 0 };
enum TypeFiltre { BAS_12 = 0, BAS_24 = 1, HAUT = 2, FORMANT = 6, DS_BAS = 7, DS_HAUT = 9, AOU = 10 };

// Au-dessus, ajouter à une dose ne s'entend plus assez : la molette la retire, ou prend un autre chemin.
constexpr double DEJA_HAUT = 60;
// Un passe-bas ouvert jusque-là ne peut que se fermer : la molette part à fond.
constexpr double GRAND_OUVERT = 12000;
// Ce que l'oreille n'entend pas saturer dans le filtre : ce qui y est déjà écrêté, un carré qu'un filtre arrondit ensuite.
constexpr double DEJA_SATURE = 40, FILTRE_QUI_ARRONDIT = 5000;
// Un sinus n'a rien où un filtre ouvert jusque-là résonne.
constexpr double AU_DESSUS_D_UN_SINUS = 3000;
// Le bruit d'un son : au-dessus, la molette va des deux côtés.
constexpr double DEJA_DU_BRUIT = 30;

constexpr double AU_MILIEU = 50, A_ZERO = 0, A_FOND = 100;

struct Osc {
    std::uint16_t actif, onde, fin, unisson, ecart, stereo, niveau;
};
constexpr Osc OSC[3] = {{id::osc1_actif, id::osc1_onde, id::osc1_fin, id::osc1_unisson, id::osc1_ecart, id::osc1_stereo, id::melange_osc1},
                        {id::osc2_actif, id::osc2_onde, id::osc2_fin, id::osc2_unisson, id::osc2_ecart, id::osc2_stereo, id::melange_osc2},
                        {id::osc3_actif, id::osc3_onde, id::osc3_fin, id::osc3_unisson, id::osc3_ecart, id::osc3_stereo, id::melange_osc3}};
struct Filtre {
    std::uint16_t actif, type, coupure, reso, saturation, voyelle, bouche, melange;
};
constexpr Filtre FILTRES[2] = {{id::filtre1_actif, id::filtre1_type, id::filtre1_coupure, id::filtre1_reso, id::filtre1_saturation, id::filtre1_voyelle, id::filtre1_bouche, id::filtre1_melange},
                               {id::filtre2_actif, id::filtre2_type, id::filtre2_coupure, id::filtre2_reso, id::filtre2_saturation, id::filtre2_voyelle, id::filtre2_bouche, id::filtre2_melange}};
struct Lfo {
    std::uint8_t source;
    std::uint16_t vitesse;
    std::size_t dessin;
};
// Le premier dont rien ne se sert, dans cet ordre : les sons de la DS ont leur LFO dans le premier.
constexpr Lfo LFOS[4] = {{src::lfo2, id::lfo2_vitesse, 1}, {src::lfo3, id::lfo3_vitesse, 2}, {src::lfo4, id::lfo4_vitesse, 3}, {src::lfo1, id::lfo1_vitesse, 0}};

bool de_macro(const FilSon& f) { return f.source >= src::macro1 && f.source <= src::macro8; }
int via_de(const FilSon& f) { return static_cast<int>(std::lround(valeur_de(f.reglages, id::fil_via))); }
// La macro (de 0 à 7) qui mène ce fil, en source ou en « via » ; −1 : aucune.
int macro_du_fil(const FilSon& f) {
    if (de_macro(f)) return f.source - src::macro1;
    const int via = via_de(f);
    return via >= 1 && via <= 8 ? via - 1 : -1;
}
double quantite_de(const FilSon& f) { return valeur_de(f.reglages, id::fil_quantite); }
double arrondi(double v) { return std::round(v * 1000) / 1000; }

// Ce que la règle regarde d'un son, une fois ses macros ôtées : la règle ne dépend pas de ce qui y est déjà.
struct Vu {
    Son s;
    bool osc[3] = {}, filtre[2] = {};

    explicit Vu(const Son& son) : s(son) {
        retirer_les_macros(s);
        for (int o = 0; o < 3; o++) osc[o] = est(OSC[o].actif, 1) && (de(OSC[o].niveau) > 0 || vise(OSC[o].niveau) || (!est(id::melange_mode, MIX) && o < 2));
        for (int f = 0; f < 2; f++) filtre[f] = est(FILTRES[f].actif, 1) && (de(FILTRES[f].melange) > 0 || vise(FILTRES[f].melange));
    }
    double de(std::uint16_t i) const { return valeur_de(s.reglages, i); }
    bool est(std::uint16_t i, int v) const { return static_cast<int>(std::lround(de(i))) == v; }
    bool vise(std::uint16_t i) const {
        return std::any_of(s.fils.begin(), s.fils.end(), [&](const FilSon& f) { return f.source != src::aucune && f.cible == i; });
    }
    // Une voyelle lui tient lieu de coupure (Formant, AOU).
    bool parle(int f) const { return est(FILTRES[f].type, FORMANT) || est(FILTRES[f].type, AOU); }
    // Le filtre qui a une coupure ; −1 : aucun ne joue.
    int coupe() const {
        for (int f = 0; f < 2; f++)
            if (filtre[f] && !parle(f)) return f;
        return -1;
    }
    int un_filtre() const { return coupe() >= 0 ? coupe() : filtre[0] ? 0 : filtre[1] ? 1 : -1; }
    bool passe_bas(int f) const { return est(FILTRES[f].type, BAS_12) || est(FILTRES[f].type, BAS_24) || est(FILTRES[f].type, DS_BAS); }
    bool ouvert(int f) const { return passe_bas(f) && de(FILTRES[f].coupure) >= GRAND_OUVERT; }
    bool en_bruit(int o) const { return osc[o] && est(OSC[o].onde, BRUIT) && de(OSC[o].niveau) > 0; }
    double bruit() const {
        double b = de(id::melange_bruit);
        for (int o = 0; o < 3; o++) b += en_bruit(o) ? de(OSC[o].niveau) : 0;
        return b;
    }
    // Sa part de carré, dans ce qui a une hauteur.
    bool surtout_carre() const {
        double carre = 0, ton = de(id::melange_sub);
        for (int o = 0; o < 3; o++) {
            if (!osc[o] || est(OSC[o].onde, BRUIT)) continue;
            ton += de(OSC[o].niveau);
            if (est(OSC[o].onde, CARRE)) carre += de(OSC[o].niveau);
        }
        return carre > 0 && carre >= 0.5 * ton;
    }
    // Rien d'autre que du bruit : pas de note à faire trembler, ni à laisser quand le bruit s'en va.
    bool tout_bruit() const {
        double ton = de(id::melange_sub);
        for (int o = 0; o < 3; o++) ton += osc[o] && !est(OSC[o].onde, BRUIT) ? de(OSC[o].niveau) : 0;
        return bruit() > 0 && ton < 0.1 * bruit();
    }
};

bool agit(const EffetSon& e) { return e.sorte != 0 && valeur_de(e.reglages, id::emplacement_actif) != 0; }
// L'emplacement du premier effet allumé de cette sorte ; −1 : aucun.
int effet_pose(const Son& s, std::uint8_t sorte) {
    for (std::size_t e = 0; e < s.effets.size(); e++)
        if (s.effets[e].sorte == sorte && agit(s.effets[e])) return static_cast<int>(e);
    return -1;
}
double de_l_effet(const Son& s, int e, std::uint16_t i) { return valeur_de(s.effets[static_cast<std::size_t>(e)].reglages, i); }

// Le réglage « mélange » d'un effet de la règle : à 0, sa sortie est son entrée, au bit près.
std::uint16_t melange_de(std::uint8_t sorte) {
    switch (sorte) {
        case mod::saturation: return id::saturation_melange;
        case mod::vibrato: return id::vibrato_melange;
        case mod::tremolo: return id::tremolo_melange;
        case mod::largeur: return id::largeur_melange;
        case mod::egaliseur: return id::egaliseur_melange;
        case mod::bits: return id::bits_melange;
        default: return id::porte_melange;
    }
}
// Un effet de la règle, muet au repos : celui qui y est déjà, posé par une autre molette ; sinon un de plus, au bout de la
// chaîne ; −1 : elle est pleine.
int effet_de_la_regle(Son& s, std::uint8_t sorte, std::initializer_list<Valeur> reglages) {
    const std::uint16_t melange = melange_de(sorte);
    for (std::size_t e = 0; e < s.effets.size(); e++)
        if (s.effets[e].sorte == sorte && agit(s.effets[e]) && valeur_de(s.effets[e].reglages, melange) == 0) return static_cast<int>(e);
    if (s.effets.size() >= static_cast<std::size_t>(reg::nb::emplacements)) return -1;
    EffetSon e{sorte, {}};
    for (const Valeur& v : reglages) poser(e.reglages, v.id, v.valeur);
    poser(e.reglages, melange, 0);
    s.effets.push_back(std::move(e));
    return static_cast<int>(s.effets.size()) - 1;
}

// Le son fabrique-t-il deux côtés, avant cet emplacement ? D'après ses réglages : rien ne se mesure ici.
bool a_deux_cotes(const Vu& v, int jusque) {
    for (int o = 0; o < 3; o++)
        if (v.osc[o] && v.de(OSC[o].unisson) > 1 && v.de(OSC[o].stereo) > 20 && v.de(OSC[o].ecart) > 0) return true;
    if (v.de(id::ampli_pano) != 0 || v.vise(id::ampli_pano)) return true;
    for (const auto& f : v.s.futs)
        if (valeur_de(f, id::fut_couleur_pano) != 0 || valeur_de(f, id::fut_bruit_stereo) > 0) return true;
    for (int e = 0; e < std::min(jusque, static_cast<int>(v.s.effets.size())); e++) {
        const EffetSon& x = v.s.effets[static_cast<std::size_t>(e)];
        if (!agit(x)) continue;
        const auto r = [&](std::uint16_t i) { return valeur_de(x.reglages, i); };
        switch (x.sorte) {
            case mod::chorus: if (r(id::chorus_melange) > 0 && r(id::chorus_stereo) > 0) return true; break;
            case mod::flanger: if (r(id::flanger_melange) > 0 && r(id::flanger_stereo) > 0) return true; break;
            case mod::phaser: if (r(id::phaser_melange) > 0 && r(id::phaser_stereo) > 0) return true; break;
            case mod::rotatif: if (r(id::rotatif_melange) > 0 && r(id::rotatif_ecart) > 0) return true; break;
            case mod::tremolo: if (r(id::tremolo_profondeur) > 0 && r(id::tremolo_stereo) > 0) return true; break;
            case mod::hachoir: if (r(id::hachoir_profondeur) > 0 && r(id::hachoir_stereo) > 0) return true; break;
            case mod::vibrato: if (r(id::vibrato_profondeur) > 0 && r(id::vibrato_stereo) > 0) return true; break;
            case mod::grains: if (r(id::grains_melange) > 0) return true; break;
            case mod::largeur: if (r(id::largeur_decalage) > 0 && r(id::largeur_largeur) > 0) return true; break;
            // Une pièce loin derrière ne fait pas deux côtés : la molette n'aurait presque rien à écarter.
            case mod::reverbe: if (r(id::reverbe_melange) >= 15) return true; break;
            case mod::echo: if (r(id::echo_melange) >= 15) return true; break;
            default: break;
        }
    }
    return false;
}

// ---- Une molette qu'on pose : ses fils, son repos.
struct Pose {
    Son& s;
    std::size_t rang;
    double repos;

    Pose(Son& son, std::size_t molette, double au_repos) : s(son), rang(molette), repos(au_repos) {
        s.macros[rang].reglages.clear();
        poser(s.macros[rang].reglages, id::macro_valeur, repos);
    }
    const Pose& vers(std::uint16_t cible, double quantite, int ou = 0) const {
        FilSon f{static_cast<std::uint8_t>(src::macro1 + rang), cible, static_cast<std::uint16_t>(ou), {{id::fil_quantite, quantite}}};
        if (repos != 0) f.reglages.push_back({id::fil_decalage, -repos});
        s.fils.push_back(std::move(f));
        return *this;
    }
    // Autour du milieu, d'un côté comme de l'autre : deux fils, dont chacun ne prend qu'un côté. Une borne juste sous 100 %
    // l'y tient ; « bas » : où est le réglage au repos, en part de sa course.
    const Pose& des_deux_cotes(std::uint16_t cible, double quantite, int ou, double bas, int courbe) const {
        for (const double q : {quantite, -quantite}) {
            FilSon f{static_cast<std::uint8_t>(src::macro1 + rang), cible, static_cast<std::uint16_t>(ou), {{id::fil_quantite, q}, {id::fil_sens, 1}, {id::fil_maximum, 99.9}}};
            if (bas != 0) f.reglages.push_back({id::fil_minimum, bas});
            if (courbe != 0) f.reglages.push_back({id::fil_courbe, static_cast<double>(courbe)});
            s.fils.push_back(std::move(f));
        }
        return *this;
    }
    // Elle dose ce que mène un LFO : le fil passe « via » elle.
    const Pose& du_lfo(std::uint8_t lfo, std::uint16_t cible, double quantite) const {
        s.fils.push_back({lfo, cible, 0, {{id::fil_quantite, quantite}, {id::fil_sens, 1}, {id::fil_via, static_cast<double>(rang) + 1}}});
        return *this;
    }
};

// Une dose de plus ; ou, si elle est déjà haute, de moins.
bool dose(Son& s, std::size_t k, std::uint16_t cible, double la, double quantite, int ou) {
    if (la > DEJA_HAUT) Pose(s, k, A_FOND).vers(cible, arrondi(la), ou);
    else Pose(s, k, A_ZERO).vers(cible, quantite, ou);
    return true;
}

// ---- La règle. Pour chaque molette, ses chemins, du premier choisi au dernier ; faux : ce chemin ne convient pas.
// Poser la règle prend le premier qui convient ; recâbler, le premier qui s'entend. Le tableau, que suit aussi macros.ts :
// app/src/modele/LISEZMOI.md.
using Chemin = bool (*)(const Vu& v, Son& s, std::size_t k);

// Cutoff.
bool la_coupure(const Vu& v, Son& s, std::size_t k) {
    const int f = v.coupe();
    if (f < 0) return false;
    if (v.ouvert(f)) Pose(s, k, A_FOND).vers(FILTRES[f].coupure, 60);
    else Pose(s, k, AU_MILIEU).vers(FILTRES[f].coupure, 50);
    return true;
}
// Un Formant ou un AOU seul : sa voyelle est sa coupure.
bool la_voyelle(const Vu& v, Son& s, std::size_t k) {
    const int f = v.un_filtre();
    if (f < 0 || v.coupe() >= 0) return false;
    Pose(s, k, AU_MILIEU).vers(v.est(FILTRES[f].type, AOU) ? FILTRES[f].bouche : FILTRES[f].voyelle, 60);
    return true;
}
// Aucun filtre : le premier s'allume, muet, et la molette le fait entendre en le fermant.
bool un_filtre_de_plus(const Vu& v, Son& s, std::size_t k) {
    if (v.un_filtre() >= 0) return false;
    poser(s.reglages, id::filtre1_actif, 1);
    poser(s.reglages, id::filtre1_type, BAS_12);
    poser(s.reglages, id::filtre1_coupure, 20000);
    poser(s.reglages, id::filtre1_melange, 0);
    Pose(s, k, A_FOND).vers(id::filtre1_melange, -100).vers(id::filtre1_coupure, 60);
    return true;
}

// Pour l'outil seul, quand la course de la règle ne s'entend pas : toute celle du filtre.
bool la_coupure_a_fond(const Vu& v, Son& s, std::size_t k) {
    const int f = v.coupe();
    if (f < 0) return false;
    Pose(s, k, AU_MILIEU).vers(FILTRES[f].coupure, 100);
    return true;
}

// Reso. Grand ouvert, un filtre résonne là où il n'y a rien : il descend de trois octaves en même temps, de quatre s'il
// filtre un sinus. Un sinus veut qu'il descende dès qu'il est à moitié ouvert.
double descente(const Vu& v, int f) {
    if (f != v.coupe() || !v.passe_bas(f)) return 0;
    const bool sinus = v.est(id::osc1_onde, SINUS);
    if (v.ouvert(f)) return sinus ? -40 : -30;
    return sinus && v.de(FILTRES[f].coupure) >= AU_DESSUS_D_UN_SINUS ? -25 : 0;
}
bool la_resonance(const Vu& v, Son& s, std::size_t k) {
    const int f = v.un_filtre();
    if (f < 0) return false;
    const double vers_le_bas = descente(v, f);
    if (vers_le_bas == 0) return dose(s, k, FILTRES[f].reso, v.de(FILTRES[f].reso), 60, 0);
    Pose(s, k, A_ZERO).vers(FILTRES[f].reso, 60).vers(FILTRES[f].coupure, vers_le_bas);
    return true;
}
// Pour l'outil seul : la résonance tombe au-dessus de ce que joue le son. Elle descend le chercher.
bool la_resonance_qui_descend(const Vu& v, Son& s, std::size_t k) {
    const int f = v.coupe();
    if (f < 0) return false;
    Pose(s, k, A_ZERO).vers(FILTRES[f].reso, 60).vers(FILTRES[f].coupure, -30);
    return true;
}
bool la_resonance_d_un_filtre_de_plus(const Vu& v, Son& s, std::size_t k) {
    if (v.un_filtre() >= 0) return false;
    Pose(s, k, A_ZERO).vers(id::filtre1_melange, 100).vers(id::filtre1_reso, 60).vers(id::filtre1_coupure, -40);
    return true;
}

// Drive : la Saturation posée, sinon la Distorsion, sinon celle du filtre, sinon une Saturation de plus.
bool par_l_effet(Son& s, std::size_t k, std::uint8_t sorte, std::uint16_t melange, std::uint16_t gain, double part) {
    const int e = effet_pose(s, sorte);
    if (e < 0) return false;
    if (de_l_effet(s, e, melange) > DEJA_HAUT) Pose(s, k, A_ZERO).vers(gain, 1.5 * part, e);
    else Pose(s, k, A_ZERO).vers(melange, 60, e).vers(gain, part, e);
    return true;
}
bool la_saturation(const Vu&, Son& s, std::size_t k) { return par_l_effet(s, k, mod::saturation, id::saturation_melange, id::saturation_gain, 30); }
bool la_distorsion(const Vu&, Son& s, std::size_t k) { return par_l_effet(s, k, mod::distorsion, id::distorsion_melange, id::distorsion_gain, 20); }
bool celle_du_filtre(const Vu& v, Son& s, std::size_t k) {
    const int f = v.un_filtre();
    // Un bruit écrêté reste un bruit, un carré reste un carré : c'est après le filtre que la saturation leur fait un timbre.
    if (f < 0 || v.bruit() > DEJA_DU_BRUIT || v.de(FILTRES[f].saturation) > DEJA_SATURE || (v.surtout_carre() && v.de(FILTRES[f].coupure) < FILTRE_QUI_ARRONDIT)) return false;
    Pose(s, k, A_ZERO).vers(FILTRES[f].saturation, 70);
    return true;
}
bool une_saturation_de_plus(const Vu&, Son& s, std::size_t k) {
    const int e = effet_de_la_regle(s, mod::saturation, {{id::saturation_gain, 24}, {id::saturation_sortie, -20}});
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::saturation_melange, 100, e);
    return true;
}

// Noise. Tout en bruit, la molette part à fond : baissée, une note prend la place du bruit.
bool le_bruit(const Vu& v, Son& s, std::size_t k) {
    if (v.tout_bruit()) {
        const Pose p(s, k, A_FOND);
        if (v.de(id::melange_bruit) > 0) p.vers(id::melange_bruit, arrondi(v.de(id::melange_bruit)));
        for (int o = 0; o < 3; o++)
            if (v.en_bruit(o)) p.vers(OSC[o].niveau, arrondi(v.de(OSC[o].niveau)));
        if (!v.est(id::osc3_actif, 1) || v.osc[2]) return p.vers(id::melange_sub, -100), true;
        poser(s.reglages, id::osc3_onde, CARRE);
        // Un passe-haut ne laisserait rien d'une note grave.
        const int f = v.coupe();
        if (f >= 0 && (v.est(FILTRES[f].type, HAUT) || v.est(FILTRES[f].type, DS_HAUT))) poser(s.reglages, id::osc3_demi_tons, 24);
        return p.vers(id::melange_osc3, -100), true;
    }
    if (v.bruit() <= DEJA_DU_BRUIT) return Pose(s, k, A_ZERO).vers(id::melange_bruit, 45), true;
    const Pose p(s, k, AU_MILIEU);
    if (v.de(id::melange_bruit) > 0) p.vers(id::melange_bruit, 100);
    for (int o = 0; o < 3; o++)
        if (v.en_bruit(o)) p.vers(OSC[o].niveau, 100);
    return true;
}

// Sous un filtre très fermé, il en faut bien plus pour l'entendre. La règle n'en sait rien : l'outil l'essaie quand il
// n'a pas entendu le premier.
bool le_bruit_a_fond(const Vu& v, Son& s, std::size_t k) {
    if (v.bruit() > DEJA_DU_BRUIT) return false;
    Pose(s, k, A_ZERO).vers(id::melange_bruit, 100);
    return true;
}

// Vibrato : la hauteur, à 5,5 Hz, un demi-ton au plus. Un bruit n'a pas de hauteur : la coupure de son filtre.
const Lfo* lfo_libre(const Vu& v) {
    for (const Lfo& l : LFOS) {
        const auto sien = [&](std::uint16_t i) { return (i >> 8) == (l.vitesse >> 8); };
        const bool regle = std::any_of(v.s.reglages.begin(), v.s.reglages.end(), [&](const Valeur& x) { return sien(x.id) && x.id != l.vitesse; });
        const bool pris = std::any_of(v.s.fils.begin(), v.s.fils.end(), [&](const FilSon& f) { return f.source == l.source || (f.source != src::aucune && sien(f.cible)); });
        if (!regle && !pris && v.s.dessins[l.dessin].empty()) return &l;
    }
    return nullptr;
}
bool le_vibrato_pose(const Vu&, Son& s, std::size_t k) {
    const int e = effet_pose(s, mod::vibrato);
    return e >= 0 && de_l_effet(s, e, id::vibrato_melange) > 0 && dose(s, k, id::vibrato_profondeur, 0.5 * de_l_effet(s, e, id::vibrato_profondeur), 40, e);
}
bool le_vibrato(const Vu& v, Son& s, std::size_t k) {
    const Lfo* l = lfo_libre(v);
    if (l == nullptr) return false;
    if (v.tout_bruit()) {
        const int f = v.coupe();
        if (f < 0) return false;
        poser(s.reglages, l->vitesse, 5.5);
        Pose(s, k, A_ZERO).du_lfo(l->source, FILTRES[f].coupure, 8);
        return true;
    }
    // Aucun oscillateur ne joue : pas de hauteur à mener par là.
    if (!v.osc[0] && !v.osc[1] && !v.osc[2]) return false;
    poser(s.reglages, l->vitesse, 5.5);
    const Pose p(s, k, A_ZERO);
    for (int o = 0; o < 3; o++)
        if (v.osc[o]) p.du_lfo(l->source, OSC[o].fin, 1);
    return true;
}
bool un_vibrato_de_plus(const Vu& v, Son& s, std::size_t k) {
    if (v.tout_bruit()) return false;
    const int e = effet_de_la_regle(s, mod::vibrato, {{id::vibrato_vitesse, 5.5}});
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::vibrato_melange, 100, e).vers(id::vibrato_profondeur, 20, e);
    return true;
}
bool un_tremolo_de_plus(const Vu&, Son& s, std::size_t k) {
    const int e = effet_de_la_regle(s, mod::tremolo, {{id::tremolo_vitesse, 5.5}, {id::tremolo_profondeur, 60}});
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::tremolo_melange, 100, e);
    return true;
}

// Decay : de ×0,25 à ×4. Un Résonateur sonne après la voix : sa durée la suit, sinon c'est lui qu'on entend finir.
bool la_longueur(const Vu&, Son& s, std::size_t k) {
    const Pose p(s, k, AU_MILIEU);
    p.vers(id::ampli_longueur, 100);
    const int e = effet_pose(s, mod::resonateur);
    if (e >= 0) p.vers(id::resonateur_duree, 36.5, e);
    return true;
}

// Pour l'outil seul : une boucle, une relâche de quelques millisecondes ne s'allongent pas. La pièce du son dure alors
// avec lui, de ×0,25 à ×4 elle aussi.
bool la_longueur_et_la_piece(const Vu& v, Son& s, std::size_t k) {
    const int e = effet_pose(s, mod::reverbe);
    if (e < 0 || de_l_effet(s, e, id::reverbe_melange) <= 0 || !la_longueur(v, s, k)) return false;
    Pose(s, k, AU_MILIEU).vers(id::reverbe_duree, 48.6, e);
    return true;
}

// Width : la Largeur posée ; sinon celle de la tranche, si le son a deux côtés ; sinon une Largeur de plus.
bool la_largeur(const Vu& v, Son& s, std::size_t k) {
    const int e = effet_pose(s, mod::largeur);
    if (e < 0) return false;
    if (de_l_effet(s, e, id::largeur_melange) <= 0) return Pose(s, k, A_ZERO).vers(id::largeur_melange, 100, e), true;
    if (a_deux_cotes(v, e + 1)) {
        Pose(s, k, AU_MILIEU).vers(id::largeur_largeur, 60, e);
        return true;
    }
    // Un son en mono, dont la Largeur ne porte que le niveau : elle lui fabrique un côté, muet au repos.
    auto& r = s.effets[static_cast<std::size_t>(e)].reglages;
    poser(r, id::largeur_decalage, 12);
    poser(r, id::largeur_largeur, 0);
    Pose(s, k, A_ZERO).vers(id::largeur_largeur, 60, e);
    return true;
}
bool celle_de_la_tranche(const Vu& v, Son& s, std::size_t k) {
    if (!a_deux_cotes(v, reg::nb::emplacements)) return false;
    Pose(s, k, AU_MILIEU).vers(id::tranche_largeur, 80);
    return true;
}
bool une_largeur_de_plus(const Vu&, Son& s, std::size_t k) {
    const int e = effet_de_la_regle(s, mod::largeur, {{id::largeur_decalage, 12}, {id::largeur_largeur, 80}, {id::largeur_graves, 1}, {id::largeur_sous, 80}});
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::largeur_melange, 100, e);
    return true;
}
bool le_pano(const Vu&, Son& s, std::size_t k) {
    Pose(s, k, AU_MILIEU).vers(id::tranche_pano, 80);
    return true;
}

// Space : la Réverbe et l'Écho du son ; sinon ses envois.
bool la_reverbe_et_l_echo(const Vu&, Son& s, std::size_t k) {
    const int r = effet_pose(s, mod::reverbe), e = effet_pose(s, mod::echo);
    const double la = r < 0 ? 0 : de_l_effet(s, r, id::reverbe_melange), ici = e < 0 ? 0 : de_l_effet(s, e, id::echo_melange);
    if (r >= 0 && e >= 0 && la <= DEJA_HAUT && ici <= DEJA_HAUT) {
        Pose(s, k, A_ZERO).vers(id::reverbe_melange, 40, r).vers(id::echo_melange, 30, e);
        return true;
    }
    if (r >= 0) return dose(s, k, id::reverbe_melange, la, 50, r);
    return e >= 0 && dose(s, k, id::echo_melange, ici, 40, e);
}
bool les_envois(const Vu&, Son& s, std::size_t k) {
    Pose(s, k, A_ZERO).vers(id::tranche_envoi_reverbe, 60).vers(id::tranche_envoi_echo, 30);
    return true;
}

// ---- Un kit : ses fûts en couches. Un fût de la DS tel quel ne prend de sa couleur que le pano et les envois.
bool en_couches(const std::vector<Valeur>& f) { return !batterie::est_de_la_ds(valeur_de(f, id::fut_modele)) || valeur_de(f, id::fut_couches) != 0; }
bool joue(const std::vector<Valeur>& f, std::uint16_t actif, std::uint16_t niveau) { return en_couches(f) && valeur_de(f, actif) != 0 && valeur_de(f, niveau) > 0; }
template <class Faire>
bool pour_chaque_fut(Son& s, std::size_t k, double repos, Faire faire) {
    const Pose p(s, k, repos);
    const std::size_t avant = s.fils.size();
    for (std::size_t f = 0; f < s.futs.size(); f++) faire(p, s.futs[f], static_cast<int>(f));
    return s.fils.size() > avant;
}

enum BruitDeFut { METAL = 2 };
bool l_accord(const Vu&, Son& s, std::size_t k) {
    return pour_chaque_fut(s, k, AU_MILIEU, [](const Pose& p, const std::vector<Valeur>& f, int ou) {
        if (joue(f, id::fut_corps_actif, id::fut_corps_niveau)) p.vers(id::fut_corps_accord, 12, ou);
        if (joue(f, id::fut_bruit_actif, id::fut_bruit_niveau) && std::lround(valeur_de(f, id::fut_bruit_sorte)) == METAL) p.vers(id::fut_bruit_accord, 20, ou);
    });
}
bool la_clarte(const Vu&, Son& s, std::size_t k) {
    return pour_chaque_fut(s, k, AU_MILIEU, [](const Pose& p, const std::vector<Valeur>& f, int ou) {
        if (joue(f, id::fut_bruit_actif, id::fut_bruit_niveau)) p.vers(id::fut_bruit_coupure, 22, ou);
    });
}
bool la_saturation_des_futs(const Vu&, Son& s, std::size_t k) {
    return pour_chaque_fut(s, k, A_ZERO, [](const Pose& p, const std::vector<Valeur>& f, int ou) {
        if (en_couches(f) && valeur_de(f, id::fut_couleur_actif) != 0) p.vers(id::fut_couleur_saturation, 50, ou);
    });
}
bool le_bruit_des_futs(const Vu&, Son& s, std::size_t k) {
    return pour_chaque_fut(s, k, A_ZERO, [](const Pose& p, const std::vector<Valeur>& f, int ou) {
        if (en_couches(f) && valeur_de(f, id::fut_bruit_actif) != 0) p.vers(id::fut_bruit_niveau, 16, ou);
    });
}
bool la_claque(const Vu&, Son& s, std::size_t k) {
    return pour_chaque_fut(s, k, A_ZERO, [](const Pose& p, const std::vector<Valeur>& f, int ou) {
        if (en_couches(f) && valeur_de(f, id::fut_claque_actif) != 0) p.vers(id::fut_claque_niveau, 55, ou);
    });
}
// Le déclin de chaque couche, de ×0,25 à ×4, comme un instrument : la course d'un temps, sur sa jauge, est 100 % × ln 16 / ln(max / plancher).
bool le_declin_des_futs(const Vu&, Son& s, std::size_t k) {
    return pour_chaque_fut(s, k, AU_MILIEU, [](const Pose& p, const std::vector<Valeur>& f, int ou) {
        const auto couche = [&](std::uint16_t actif, std::uint16_t niveau, std::uint16_t duree, double quantite) {
            if (joue(f, actif, niveau)) p.vers(duree, quantite, ou);
        };
        couche(id::fut_corps_actif, id::fut_corps_niveau, id::fut_corps_declin, 30.1);
        couche(id::fut_bruit_actif, id::fut_bruit_niveau, id::fut_bruit_declin, 30.1);
        couche(id::fut_claque_actif, id::fut_claque_niveau, id::fut_claque_duree, 44.6);
    });
}

// Un kit dont aucun fût n'est en couches : la console rejoue ses sons tels quels. Trois effets leur donnent le reste, chacun
// pour plusieurs molettes, muets tant qu'aucune n'est tournée.
enum CourbeDeFil { DROITE = 0, LOG = 2 };
int l_egaliseur(Son& s) { return effet_de_la_regle(s, mod::egaliseur, {{id::egaliseur_bande2_frequence, 120}, {id::egaliseur_bande3_frequence, 3500}}); }
// Le corps des fûts, plus grave ou plus aigu : une bosse qui se déplace. Le son de la DS lui-même ne se mène pas.
bool le_corps_du_kit(const Vu&, Son& s, std::size_t k) {
    const int e = l_egaliseur(s);
    if (e < 0) return false;
    Pose(s, k, AU_MILIEU).des_deux_cotes(id::egaliseur_melange, 100, e, 0, LOG).des_deux_cotes(id::egaliseur_bande2_gain, 30, e, 50, DROITE).vers(id::egaliseur_bande2_frequence, 35, e);
    return true;
}
// Les aigus contre les graves.
bool la_pente_du_kit(const Vu&, Son& s, std::size_t k) {
    const int e = l_egaliseur(s);
    if (e < 0) return false;
    Pose(s, k, AU_MILIEU).des_deux_cotes(id::egaliseur_melange, 100, e, 0, LOG).vers(id::egaliseur_bande1_gain, -40, e).vers(id::egaliseur_bande4_gain, 60, e);
    return true;
}
// Le claquant de la frappe.
bool la_presence_du_kit(const Vu&, Son& s, std::size_t k) {
    const int e = l_egaliseur(s);
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::egaliseur_melange, 100, e).vers(id::egaliseur_bande3_gain, 20, e);
    return true;
}
int les_bits(Son& s) { return effet_de_la_regle(s, mod::bits, {{id::bits_sortie, -20}}); }
// Un convertisseur qu'on pousse : il écrête.
bool la_poussee_du_kit(const Vu&, Son& s, std::size_t k) {
    const int e = les_bits(s);
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::bits_melange, 100, e).vers(id::bits_gain, 100, e);
    return true;
}
// Le même, à qui il manque des bits.
bool le_grain_du_kit(const Vu&, Son& s, std::size_t k) {
    const int e = les_bits(s);
    if (e < 0) return false;
    Pose(s, k, A_ZERO).vers(id::bits_melange, 60, e).vers(id::bits_bits, -65, e).vers(id::bits_frequence, -20, e).vers(id::bits_gain, 95, e);
    return true;
}
// Elle part à fond : baissée, la porte coupe la queue des frappes.
bool la_porte_du_kit(const Vu&, Son& s, std::size_t k) {
    const int e = effet_de_la_regle(s, mod::porte, {{id::porte_seuil, -26}, {id::porte_attaque, 0.1}, {id::porte_tient, 10}, {id::porte_relache, 20}});
    if (e < 0) return false;
    Pose(s, k, A_FOND).vers(id::porte_melange, -100, e);
    return true;
}
// Les fûts s'écartent, sauf le kick : de combien, chacun, de la gauche (−) à la droite.
bool les_futs_ecartes(const Vu&, Son& s, std::size_t k) {
    constexpr double ECARTS[] = {0, -30, 40, 40, -35, -25, 30, -45};
    const Pose p(s, k, A_ZERO);
    for (int f = 0; f < static_cast<int>(std::size(ECARTS)); f++)
        if (ECARTS[f] != 0) p.vers(id::fut_couleur_pano, ECARTS[f], f);
    return true;
}

const std::vector<Chemin>& chemins(bool kit, std::size_t k) {
    static const std::vector<Chemin> instrument[8] = {{la_coupure, la_voyelle, un_filtre_de_plus, la_coupure_a_fond},
                                                      {la_resonance, la_resonance_d_un_filtre_de_plus, la_resonance_qui_descend},
                                                      {la_saturation, la_distorsion, celle_du_filtre, une_saturation_de_plus},
                                                      {le_bruit, le_bruit_a_fond},
                                                      {le_vibrato_pose, le_vibrato, un_vibrato_de_plus, un_tremolo_de_plus},
                                                      {la_longueur, la_longueur_et_la_piece},
                                                      {la_largeur, celle_de_la_tranche, une_largeur_de_plus, le_pano},
                                                      {la_reverbe_et_l_echo, les_envois}};
    static const std::vector<Chemin> d_un_kit[8] = {{l_accord, le_corps_du_kit},
                                                    {la_clarte, la_pente_du_kit},
                                                    {la_saturation_des_futs, la_poussee_du_kit},
                                                    {le_bruit_des_futs, le_grain_du_kit},
                                                    {la_claque, la_presence_du_kit},
                                                    {le_declin_des_futs, la_porte_du_kit},
                                                    {la_largeur, celle_de_la_tranche, les_futs_ecartes},
                                                    instrument[7]};
    return kit ? d_un_kit[k] : instrument[k];
}

// Les fils de cette molette, et la molette avec eux.
void vider_la_molette(Son& s, std::size_t k) {
    std::erase_if(s.fils, [&](const FilSon& f) { return macro_du_fil(f) == static_cast<int>(k); });
    s.macros[k].reglages.clear();
}
void nommer_les_huit(Son& s) {
    s.macros.clear();
    for (const char* nom : les_huit(s.kit())) s.macros.push_back({nom, {}});
}

// ---- Le niveau.

bool est_le_rattrapage(const FilSon& f, std::size_t k) { return f.source == src::macro1 + k && (f.cible == id::ampli_volume || f.cible == id::fut_couleur_volume); }

Son tournee(const Son& s, std::size_t k, double vers) {
    Son t = s;
    poser(t.macros[k].reglages, id::macro_valeur, vers);
    return t;
}
double repos_de(const Son& s, std::size_t k) { return valeur_de(s.macros[k].reglages, id::macro_valeur); }

// Les fils vers le volume qui, au bout « vers », montent le son de « de_db ». Bornés au volume du son : ils ne valent que
// de ce côté-là du repos. Un kit : le volume de chacun de ses fûts en couches, qui va au carré.
std::vector<FilSon> rattrapages(const Son& s, std::size_t k, double vers, double de_db) {
    std::vector<FilSon> fils;
    const double repos = repos_de(s, k);
    const auto ajouter = [&](std::uint16_t cible, std::size_t ou, double volume, double par) {
        const double la = std::clamp(volume * std::pow(10, de_db / par), 0.0, 100.0);
        // D'un seul côté du repos, un fil ne mène que la moitié de la course du volume.
        const double quantite = std::clamp(arrondi((la - volume) / (0.01 * (vers - repos))), -100.0, 100.0);
        // Un volume déjà au bout de sa course n'a rien à ajouter.
        if (quantite == 0) return;
        FilSon f{static_cast<std::uint8_t>(src::macro1 + k), cible, static_cast<std::uint16_t>(ou), {{id::fil_quantite, quantite}}};
        if (repos != 0) f.reglages.push_back({id::fil_decalage, -repos});
        if (repos != 0 && repos != 100) f.reglages.push_back({la > volume ? id::fil_minimum : id::fil_maximum, volume});
        fils.push_back(std::move(f));
    };
    if (!s.kit()) ajouter(id::ampli_volume, 0, valeur_de(s.reglages, id::ampli_volume), 20);
    for (std::size_t f = 0; f < s.futs.size(); f++)
        if (en_couches(s.futs[f])) ajouter(id::fut_couleur_volume, f, valeur_de(s.futs[f], id::fut_couleur_volume), 40);
    return fils;
}

constexpr double MARGE_CRETE = -0.3;
// En deçà, l'écart reste : le rattraper ne s'entendrait pas.
constexpr double A_RATTRAPER_LU = 1;
// Plus fort, le son en garde un peu : ce que chaque molette retire du volume s'additionne quand on en tourne plusieurs.
constexpr double PLUS_FORT_LU = 2;
// Ce que les huit peuvent retirer ensemble, en part du volume : au-delà, le son se tairait. Il en reste au moins −12 dB
// (le volume d'un fût va au carré).
constexpr double BUDGET = 0.75, BUDGET_D_UN_FUT = 0.5;

// Ce que cette molette retire de ce volume (celui du son, ou du fût « ou »), en part de lui, au pire de ses deux bouts.
double retire(const Son& s, std::size_t k, std::uint16_t cible, std::size_t ou, double volume) {
    double pire = 0;
    for (const double vers : {0.0, 100.0}) {
        double somme = 0;
        for (const FilSon& f : s.fils) {
            if (f.source != src::macro1 + k || f.cible != cible || f.cible_rang != ou) continue;
            const double apport = 0.01 * quantite_de(f) * (vers + valeur_de(f.reglages, id::fil_decalage));
            // Ses bornes ne valent que par rapport au volume du son.
            somme += apport > 0 ? std::min(apport, std::max(0.0, valeur_de(f.reglages, id::fil_maximum) - volume)) : std::max(apport, std::min(0.0, valeur_de(f.reglages, id::fil_minimum) - volume));
        }
        pire = std::max(pire, -somme);
    }
    return volume > 0 ? pire / volume : 0;
}
// Ce que chacune des huit retire ; un kit : au fût qui y perd le plus. Et le tout, en part du budget : sous 1, il tient.
struct Retraits {
    std::array<double, 8> de{};
    double tout = 0;
};
Retraits les_retraits(const Son& s) {
    Retraits r;
    const auto compter = [&](std::uint16_t cible, std::size_t ou, double volume, double budget) {
        std::array<double, 8> de{};
        double tout = 0;
        for (std::size_t k = 0; k < de.size(); k++) tout += de[k] = retire(s, k, cible, ou, volume);
        if (tout / budget >= r.tout) r = {de, tout / budget};
    };
    if (!s.kit()) compter(id::ampli_volume, 0, valeur_de(s.reglages, id::ampli_volume), BUDGET);
    for (std::size_t f = 0; f < s.futs.size(); f++) compter(id::fut_couleur_volume, f, valeur_de(s.futs[f], id::fut_couleur_volume), BUDGET_D_UN_FUT);
    return r;
}

void raccourcir(Son& s, std::size_t k, double fois) {
    for (FilSon& f : s.fils)
        if (macro_du_fil(f) == static_cast<int>(k) && !est_le_rattrapage(f, k)) poser(f.reglages, id::fil_quantite, arrondi(quantite_de(f) * fois));
}

// ---- Les mesures.

double en_db(double puissance) { return puissance > 0 ? 10 * std::log10(puissance) : -400; }

std::vector<double> volumes(const Stereo& s, std::size_t trames) {
    std::vector<double> v;
    for (std::size_t de = 0; de + trames <= s.g.size(); de += trames) {
        double p = 0;
        for (std::size_t i = de; i < de + trames; i++) p += s.g[i] * s.g[i] + s.d[i] * s.d[i];
        v.push_back(p);
    }
    return v;
}

Bout comparer_deux_phrases(const Stereo& a, const Stereo& b) {
    Bout c;
    c.joue = true;
    c.lu = intensite_de(b, &c.crete) - intensite_de(a);
    c.timbre = ecart_de_timbre(a, b);
    c.cote = largeur_de(b) - largeur_de(a);
    const std::vector<double> x = volumes(a, 2400), y = volumes(b, 2400);
    double sx = 0, sy = 0, somme = 0, reste = 0, tout = 0;
    for (std::size_t i = 0; i < x.size(); i++) sx += x[i], sy += y[i];
    int combien = 0;
    for (std::size_t i = 0; i < x.size(); i++) {
        // À moins de 40 dB du tout : ce qui s'entend encore.
        if (sx <= 0 || sy <= 0 || std::max(x[i] / sx, y[i] / sy) < 1e-4) continue;
        somme += std::fabs(en_db(std::max(y[i] / sy, 1e-6)) - en_db(std::max(x[i] / sx, 1e-6)));
        combien++;
    }
    c.mouvement = combien > 0 ? somme / combien : 0;
    for (std::size_t i = 0; i < a.g.size(); i++) {
        reste += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]) + (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
        tout += a.g[i] * a.g[i] + a.d[i] * a.d[i];
    }
    c.reste = en_db(tout > 0 ? reste / tout : 0);
    return c;
}

constexpr double TENUE_MS = 500;

// Combien de temps dure une note lâchée au bout d'une demi-seconde : jusqu'à 40 dB sous son plus fort, sans sa pièce ni
// son écho, qui durent autant quoi qu'on fasse (sauf si la molette mène sa pièce : « piece »). Pas plus bas : on y lirait ce que laissent un résonateur, une saturation. Un kit : ses fûts, chacun frappé seul, bout à bout.
double duree_d_une_note(const Son& s, bool piece) {
    constexpr std::size_t F = 96;       // 2 ms
    Jouer direct;
    direct.sans_espace = !piece;
    const auto une = [&](const Partition& p) {
        const std::vector<double> e = volumes(jouer(s, p, direct), F);
        const double fort = e.empty() ? 0 : *std::max_element(e.begin(), e.end());
        if (fort <= 0) return 0.0;
        const auto fin = std::find_if(e.rbegin(), e.rend(), [&](double x) { return x >= 1e-4 * fort; });
        return 1000.0 * static_cast<double>(F * static_cast<std::size_t>(e.rend() - fin)) / FREQUENCE_MESURE;
    };
    if (!s.kit()) return une(une_note(s.note, 100, 0.001 * TENUE_MS, 4));
    double tout = 0;
    for (std::size_t f = 0; f < s.futs.size(); f++) tout += une({{{0, static_cast<int>(f), 110}}, 2.5});
    return tout;
}

// La phrase, moins sa dernière seconde et demie : du silence, que l'intensité ne compte pas.
Partition la_phrase(const Son& s) {
    Partition p = phrase(s);
    p.duree -= 1.5;
    return p;
}

// Ce que dit le nom d'une molette, et ce qu'elle doit changer. Le volume seul ne compte pour aucune : ce n'est pas un volume.
bool fait_ce_que_dit(const std::string& nom, const Bout& c) {
    if (nom == "Width") return std::fabs(c.cote) >= 2;
    return c.timbre >= 0.5 || c.mouvement >= 0.5 || (nom == "Vibrato" && c.reste > -9) || (nom == "Space" && std::fabs(c.cote) >= 2);
}
bool tient_son_niveau(const Bout& c) { return std::fabs(c.lu) <= VISEE_MOLETTE_LU && c.crete < 0; }

bool mene_un_envoi(const Son& s, std::size_t k) {
    return std::any_of(s.fils.begin(), s.fils.end(), [&](const FilSon& f) {
        return macro_du_fil(f) == static_cast<int>(k) && (f.cible == id::tranche_envoi_reverbe || f.cible == id::tranche_envoi_echo || f.cible == id::fut_couleur_echo || f.cible == id::fut_couleur_reverbe);
    });
}

}  // namespace

const std::array<const char*, 8>& les_huit(bool kit) { return kit ? HUIT_D_UN_KIT : HUIT_D_UN_INSTRUMENT; }

bool suit_les_huit(const Son& s) {
    const auto& huit = les_huit(s.kit());
    return s.macros.size() == huit.size() && std::equal(huit.begin(), huit.end(), s.macros.begin(), [](const char* nom, const MacroSon& m) { return m.nom == nom; });
}

void retirer_les_macros(Son& s) {
    s.macros.clear();
    std::erase_if(s.fils, [](const FilSon& f) { return macro_du_fil(f) >= 0; });
}

void poser_les_huit(Son& s) {
    retirer_les_macros(s);
    const Vu v(s);
    nommer_les_huit(s);
    for (std::size_t k = 0; k < s.macros.size(); k++)
        for (const Chemin chemin : chemins(s.kit(), k))
            if (chemin(v, s, k)) break;
}

AuRepos au_repos(const Son& s, bool retours) {
    Jouer comment;
    comment.retours = retours;
    AuRepos r;
    r.phrase = jouer(s, la_phrase(s), comment);
    r.lu = intensite_de(r.phrase);
    return r;
}

Jugement equilibrer(Son& s, std::size_t k, const AuRepos& la) {
    const std::string nom = les_huit(s.kit())[k];
    if (nom == "Decay" || mene_un_envoi(s, k)) return juger_la_molette(s, k, la);
    std::erase_if(s.fils, [&](const FilSon& f) { return est_le_rattrapage(f, k); });
    const Partition ph = la_phrase(s);
    const double repos = repos_de(s, k);
    Jugement j;
    // Le volume a un bout, et un kit de la DS tel quel n'en a pas : la course se raccourcit alors.
    constexpr int ESSAIS = 7, TOURS = 4;
    for (int essai = 0; essai < ESSAIS; essai++) {
        std::vector<FilSon> poses;
        j = {};
        for (std::size_t b = 0; b < 2; b++) {
            const double vers = 100.0 * static_cast<double>(b);
            if (vers == repos) continue;
            Bout& c = j.bouts[b];
            double de_db = 0;
            for (int tour = 0;; tour++) {
                Son t = tournee(s, k, vers);
                for (FilSon& f : rattrapages(s, k, vers, de_db)) t.fils.push_back(std::move(f));
                const Stereo x = jouer(t, ph);
                c.lu = intensite_de(x, &c.crete) - la.lu;
                const double trop = std::max(0.0, c.crete - MARGE_CRETE);
                // Plus faible, il revient à sa place ; plus fort, il en garde PLUS_FORT_LU.
                const double ecart = c.lu > 0 ? std::max(0.0, c.lu - PLUS_FORT_LU) : c.lu;
                if (tour + 1 == TOURS || (std::fabs(ecart) <= (tour == 0 && c.lu < 0 ? A_RATTRAPER_LU : 0.3) && trop <= 0)) {
                    c = comparer_deux_phrases(la.phrase, x);
                    break;
                }
                // La crête d'abord, tant que l'intensité reste dans ses bornes.
                de_db -= trop > 0 ? std::max(ecart, std::min(trop, c.lu + VISEE_MOLETTE_LU - 0.5)) : ecart;
            }
            for (FilSon& f : rattrapages(s, k, vers, de_db)) poses.push_back(std::move(f));
            j.fait = j.fait || fait_ce_que_dit(nom, c);
            j.tient = j.tient && tient_son_niveau(c);
        }
        if (j.tient || essai + 1 == ESSAIS) {
            for (FilSon& f : poses) s.fils.push_back(std::move(f));
            break;
        }
        raccourcir(s, k, 0.75);
    }
    return j;
}
namespace {

// Les huit ensemble : tant qu'elles retirent trop, celle qui retire le plus prend une course plus courte, si elle s'entend
// encore. Rien n'y suffit : un autre chemin de la règle, s'il en retire moins (« v » : le son nu ; sans lui, la règle reste
// telle quelle). Sinon tous les retraits baissent d'autant, et le juge dira celle qui sort de ses bornes.
void tenir_le_budget(const Vu* v, Son& s, const AuRepos& la, std::array<Jugement, 8>& j) {
    std::array<bool, 8> au_bout{};
    for (Retraits r = les_retraits(s); r.tout > 1; r = les_retraits(s)) {
        std::size_t k = 8;
        for (std::size_t i = 0; i < 8; i++)
            if (!au_bout[i] && r.de[i] > 0 && (k == 8 || r.de[i] > r.de[k])) k = i;
        if (k == 8) {
            bool autre = false;
            for (std::size_t i = 0; v != nullptr && i < 8 && !autre; i++) {
                if (r.de[i] <= 0) continue;
                for (const Chemin chemin : chemins(s.kit(), i)) {
                    Son t = s;
                    vider_la_molette(t, i);
                    if (!chemin(*v, t, i)) continue;
                    const Jugement x = equilibrer(t, i, la);
                    if (!x.fait || !x.tient || les_retraits(t).tout > 1) continue;
                    s = std::move(t), j[i] = x, autre = true;
                    break;
                }
            }
            if (autre) return;
            for (FilSon& f : s.fils)
                for (std::size_t i = 0; i < 8; i++)
                    if (est_le_rattrapage(f, i) && r.de[i] > 0) poser(f.reglages, id::fil_quantite, arrondi(quantite_de(f) / r.tout));
            for (std::size_t i = 0; i < 8; i++)
                if (r.de[i] > 0) j[i] = juger_la_molette(s, i, la);
            return;
        }
        Son t = s;
        raccourcir(t, k, 0.75);
        const Jugement x = equilibrer(t, k, la);
        if (x.fait && x.tient && les_retraits(t).tout < r.tout) s = std::move(t), j[k] = x;
        else au_bout[k] = true;
    }
}

// Toutes à fond, elles s'ajoutent aussi : un filtre qui s'ouvre, une résonance, une saturation. Quand la crête passe
// loin au-dessus de 0 dB, celle qui y compte le plus prend une course plus courte.
constexpr double CRETE_A_FOND = 5.5;
void tenir_a_fond(Son& s, const AuRepos& la, std::array<Jugement, 8>& j) {
    const Partition ph = phrase(s);
    std::array<bool, 8> au_bout{};
    for (int tour = 0; tour < 20; tour++) {
        const auto crete = [&](std::size_t sans) {
            Son x = s;
            for (std::size_t k = 0; k < 8; k++)
                if (k != sans) poser(x.macros[k].reglages, id::macro_valeur, 100);
            double c = 0;
            intensite_de(jouer(x, ph), &c);
            return c;
        };
        if (crete(8) < CRETE_A_FOND) return;
        std::size_t k = 8;
        double mieux = 1e9;
        for (std::size_t i = 0; i < 8; i++) {
            const double c = au_bout[i] || repos_de(s, i) == 100 ? 1e9 : crete(i);
            if (c < mieux) mieux = c, k = i;
        }
        if (k == 8) return;
        Son t = s;
        raccourcir(t, k, 0.75);
        const Jugement x = equilibrer(t, k, la);
        if (x.fait && x.tient && les_retraits(t).tout <= 1) s = std::move(t), j[k] = x;
        else au_bout[k] = true;
    }
}

// La règle, pour une molette : le premier chemin qui s'entend ; sinon le premier qui convient (Decay : celui qui allonge le
// plus), et le banc le dira.
Jugement le_chemin_qui_s_entend(const Vu& v, Son& s, std::size_t k, const AuRepos& la) {
    std::optional<Son> choisi;
    Jugement dit;
    for (const Chemin chemin : chemins(s.kit(), k)) {
        Son t = s;
        vider_la_molette(t, k);
        if (!chemin(v, t, k)) continue;
        const Jugement j = equilibrer(t, k, la);
        const bool bon = j.fait && j.tient;
        const auto course = [](const Jugement& x) { return x.bouts[1].duree - x.bouts[0].duree; };
        if (!bon && choisi.has_value() && course(j) <= course(dit)) continue;
        choisi = std::move(t);
        dit = j;
        if (bon) break;
    }
    if (choisi.has_value()) s = std::move(*choisi);
    return dit;
}

}  // namespace

void equilibrer(Son& s) {
    const AuRepos la = au_repos(s);
    std::array<Jugement, 8> j;
    for (std::size_t k = 0; k < s.macros.size(); k++) j[k] = equilibrer(s, k, la);
    tenir_le_budget(nullptr, s, la, j);
    tenir_a_fond(s, la, j);
}

void poser_les_huit_a_l_oreille(Son& s) {
    retirer_les_macros(s);
    const Vu v(s);
    const AuRepos la = au_repos(s);
    nommer_les_huit(s);
    std::array<Jugement, 8> j;
    for (std::size_t k = 0; k < s.macros.size(); k++) j[k] = le_chemin_qui_s_entend(v, s, k, la);
    tenir_le_budget(&v, s, la, j);
    tenir_a_fond(s, la, j);
}

Jugement juger_la_molette(const Son& s, std::size_t k, const AuRepos& au_repos_seul) {
    const std::string nom = les_huit(s.kit())[k];
    Jugement j;
    const double repos = repos_de(s, k);
    if (nom == "Decay") {
        const bool piece = std::any_of(s.fils.begin(), s.fils.end(), [&](const FilSon& f) { return macro_du_fil(f) == static_cast<int>(k) && f.cible == id::reverbe_duree; });
        j.duree = duree_d_une_note(s, piece);
        double court = j.duree, longue = j.duree;
        for (int b = 0; b < 2; b++) {
            if (repos == 100.0 * b) continue;
            Bout& bout = j.bouts[static_cast<std::size_t>(b)];
            bout.joue = true;
            bout.duree = duree_d_une_note(tournee(s, k, 100.0 * b), piece);
            court = std::min(court, bout.duree);
            longue = std::max(longue, bout.duree);
        }
        // Un son qui tient jusqu'au bout de la note ne s'allonge qu'une fois lâché : c'est sa queue qui compte.
        const double queue_courte = std::max(2.0, court - TENUE_MS), queue_longue = longue - TENUE_MS;
        j.fait = longue >= 1.3 * court || (!s.kit() && queue_longue >= 1.5 * queue_courte && queue_longue - queue_courte >= 8);
        return j;
    }
    // Un envoi ne s'entend que si son retour a son effet : ceux d'un morceau neuf (S210).
    Jouer comment;
    comment.retours = mene_un_envoi(s, k);
    const Partition ph = la_phrase(s);
    const AuRepos avec_retours = comment.retours ? au_repos(s, true) : AuRepos{};
    const Stereo& la = comment.retours ? avec_retours.phrase : au_repos_seul.phrase;
    for (int b = 0; b < 2; b++) {
        if (repos == 100.0 * b) continue;
        const Bout c = j.bouts[static_cast<std::size_t>(b)] = comparer_deux_phrases(la, jouer(tournee(s, k, 100.0 * b), ph, comment));
        j.fait = j.fait || fait_ce_que_dit(nom, c);
        // Un envoi s'ajoute au son : c'est le retour qui en dit le niveau.
        j.tient = j.tient && (comment.retours || tient_son_niveau(c));
    }
    return j;
}

std::array<Jugement, 8> juger_les_huit(const Son& s, const AuRepos& la) {
    std::array<Jugement, 8> j;
    for (std::size_t k = 0; k < j.size(); k++) j[k] = juger_la_molette(s, k, la);
    return j;
}

// ---- Recâbler un son écrit à la main.

namespace {

struct Ancienne {
    std::string nom;
    std::vector<Valeur> reglages;
    std::vector<FilSon> fils;
};

bool parmi(std::uint16_t i, std::initializer_list<std::uint16_t> l) { return std::find(l.begin(), l.end(), i) != l.end(); }

// Ce fil d'une macro d'avant fait-il ce que dit cette molette, dans le même sens ?
bool fait_ce_role(const Vu& v, const Ancienne& a, const FilSon& f, const std::string& role) {
    const double q = quantite_de(f), repos = valeur_de(a.reglages, id::macro_valeur);
    if (role == "Vibrato") {
        const auto l = std::find_if(std::begin(LFOS), std::end(LFOS), [&](const Lfo& x) { return x.source == f.source; });
        return l != std::end(LFOS) && parmi(f.cible, {id::osc1_fin, id::osc2_fin, id::osc3_fin}) && q >= 0.3 && q <= 2.5 && v.de(l->vitesse) >= 3 && v.de(l->vitesse) <= 9;
    }
    if (!de_macro(f) || q <= 0) return false;
    if (role == "Cutoff") {
        for (int k = 0; k < 2; k++)
            if (f.cible == FILTRES[k].coupure) return repos == AU_MILIEU && v.filtre[k] && !v.parle(k);
        return false;
    }
    if (role == "Reso") return (f.cible == id::filtre1_reso && v.filtre[0]) || (f.cible == id::filtre2_reso && v.filtre[1]);
    if (role == "Drive")
        return parmi(f.cible, {id::saturation_melange, id::saturation_gain, id::saturation_biais, id::distorsion_melange, id::distorsion_gain, id::filtre1_saturation, id::filtre2_saturation, id::fut_couleur_saturation});
    if (role == "Noise") return parmi(f.cible, {id::melange_bruit, id::fut_bruit_niveau});
    if (role == "Width") return f.cible == id::largeur_largeur;
    if (role == "Space") return parmi(f.cible, {id::reverbe_melange, id::echo_melange});
    if (role == "Tune") return parmi(f.cible, {id::fut_corps_accord, id::fut_bruit_accord}) && repos == AU_MILIEU;
    if (role == "Tone") return f.cible == id::fut_bruit_coupure && repos == AU_MILIEU;
    if (role == "Snap") return f.cible == id::fut_claque_niveau;
    return false;
}
// Ce qui l'accompagne et va dans le même sens : le bruit prend la place des oscillateurs, la claque celle du corps.
bool accompagne(const FilSon& f, const std::string& role) {
    const double q = quantite_de(f);
    if (role == "Noise") return de_macro(f) && q < 0 && parmi(f.cible, {id::melange_osc1, id::melange_osc2, id::melange_osc3});
    if (role == "Snap") return de_macro(f) && q < 0 && f.cible == id::fut_corps_niveau;
    return false;
}
bool est_un_volume(const FilSon& f) { return de_macro(f) && (f.cible == id::ampli_volume || f.cible == id::fut_couleur_volume); }

std::string dire(const FilSon& f) {
    const reg::Reglage* r = reg::trouver(f.cible);
    std::string t = r != nullptr ? r->id : "?";
    if (!de_macro(f)) {
        static constexpr std::pair<std::uint8_t, const char*> NOMS[] = {{src::lfo1, "LFO 1"}, {src::lfo2, "LFO 2"}, {src::lfo3, "LFO 3"}, {src::lfo4, "LFO 4"}, {src::env_ampli, "env. ampli"}, {src::env_filtre, "env. filtre"}, {src::env_mod, "env. mod"}};
        const auto* n = std::find_if(std::begin(NOMS), std::end(NOMS), [&](const auto& x) { return x.first == f.source; });
        t = std::string(n != std::end(NOMS) ? n->second : "source") + " → " + t;
    }
    return t;
}

}  // namespace

Recablage recabler(Son& s) {
    Recablage r;
    if (suit_les_huit(s)) return r;
    std::vector<Ancienne> avant;
    for (std::size_t k = 0; k < s.macros.size(); k++) {
        avant.push_back({s.macros[k].nom, s.macros[k].reglages, {}});
        for (const FilSon& f : s.fils)
            if (macro_du_fil(f) == static_cast<int>(k)) avant.back().fils.push_back(f);
    }
    retirer_les_macros(s);
    const Vu tel_quel(s);

    // Ce qui reste, molette par molette : la macro qui ne faisait que cela d'abord, puis celle dont la course est la plus grande.
    struct Reste {
        const Ancienne* d_ou = nullptr;
        std::vector<FilSon> fils;
        bool pure = false;
    };
    std::array<Reste, 8> restes;
    std::vector<const FilSon*> pris;
    const auto& huit = les_huit(s.kit());
    for (std::size_t k = 0; k < huit.size(); k++) {
        double mieux = 0;
        for (const Ancienne& a : avant) {
            Reste x{&a, {}, true};
            double course = 0;
            for (const FilSon& f : a.fils) {
                if (est_un_volume(f)) continue;
                const bool oui = fait_ce_role(tel_quel, a, f, huit[k]);
                if (oui) course = std::max(course, std::fabs(quantite_de(f)));
                if (oui || accompagne(f, huit[k])) x.fils.push_back(f);
                else x.pure = false;
            }
            const double note = course <= 0 ? 0 : course + (x.pure ? 1000 : 0) + (a.nom == "Brillance" || a.nom == "Vibrato" ? 100 : 0);
            if (note > mieux) mieux = note, restes[k] = std::move(x);
        }
        // L'écho d'un son qui avait sa molette à lui rejoint sa pièce.
        if (std::string(huit[k]) == "Space" && restes[k].d_ou != nullptr) {
            const auto a_deja = [&](std::uint16_t i) { return std::any_of(restes[k].fils.begin(), restes[k].fils.end(), [&](const FilSon& f) { return f.cible == i; }); };
            for (const Ancienne& a : avant)
                for (const FilSon& f : a.fils)
                    if (&a != restes[k].d_ou && fait_ce_role(tel_quel, a, f, "Space") && !a_deja(f.cible) && valeur_de(a.reglages, id::macro_valeur) == valeur_de(restes[k].d_ou->reglages, id::macro_valeur))
                        restes[k].fils.push_back(f), restes[k].pure = false;
        }
        // Le volume qui la rattrapait reste avec elle, si elle est entière.
        if (restes[k].pure && restes[k].d_ou != nullptr)
            for (const FilSon& f : restes[k].d_ou->fils)
                if (est_un_volume(f)) restes[k].fils.push_back(f);
    }

    // Un LFO que seules des macros menaient, et qui ne sert plus, redevient neuf : la règle peut le prendre.
    for (const Lfo& l : LFOS) {
        const auto s_en_sert = [&](const FilSon& f) { return f.source == l.source; };
        const bool encore = std::any_of(s.fils.begin(), s.fils.end(), s_en_sert) || std::any_of(restes.begin(), restes.end(), [&](const Reste& x) { return std::any_of(x.fils.begin(), x.fils.end(), s_en_sert); });
        const bool servait = std::any_of(avant.begin(), avant.end(), [&](const Ancienne& a) { return std::any_of(a.fils.begin(), a.fils.end(), s_en_sert); });
        if (encore || !servait) continue;
        std::erase_if(s.reglages, [&](const Valeur& v) { return (v.id >> 8) == (l.vitesse >> 8); });
        s.dessins[l.dessin].clear();
    }

    const AuRepos la = au_repos(s);
    // Ce que la règle voit : le son nu, et les LFO que gardent ses molettes.
    Vu v(s);
    for (const Reste& x : restes)
        for (const FilSon& f : x.fils)
            if (!de_macro(f)) v.s.fils.push_back(f);
    nommer_les_huit(s);
    for (std::size_t k = 0; k < huit.size(); k++) {
        bool garde = restes[k].d_ou != nullptr;
        if (garde) {
            s.macros[k].reglages = restes[k].d_ou->reglages;
            for (FilSon f : restes[k].fils) {
                if (de_macro(f)) f.source = static_cast<std::uint8_t>(src::macro1 + k);
                else poser(f.reglages, id::fil_via, static_cast<double>(k) + 1);
                s.fils.push_back(std::move(f));
            }
            // Entière, elle garde le volume qui la rattrapait, tant qu'il suffit.
            r.molettes[k] = restes[k].pure ? juger_la_molette(s, k, la) : equilibrer(s, k, la);
            if (!r.molettes[k].tient) r.molettes[k] = equilibrer(s, k, la);
            garde = r.molettes[k].fait && r.molettes[k].tient;
        }
        if (garde) {
            r.gardes.push_back(std::string(huit[k]) + " ← " + restes[k].d_ou->nom);
            continue;
        }
        restes[k] = {};
        r.molettes[k] = le_chemin_qui_s_entend(v, s, k, la);
    }

    tenir_le_budget(&v, s, la, r.molettes);
    tenir_a_fond(s, la, r.molettes);

    // Ce qu'une macro faisait et qu'aucune molette ne mène plus, quelle qu'en soit la course.
    for (const Ancienne& a : avant) {
        std::string quoi;
        for (const FilSon& f : a.fils) {
            if (est_un_volume(f) && a.fils.size() > 1) continue;
            const bool reste = std::any_of(s.fils.begin(), s.fils.end(), [&](const FilSon& g) {
                return macro_du_fil(g) >= 0 && g.cible == f.cible && g.cible_rang == f.cible_rang && de_macro(g) == de_macro(f) && (quantite_de(g) > 0) == (quantite_de(f) > 0);
            });
            if (!reste && quoi.find(dire(f)) == std::string::npos) quoi += (quoi.empty() ? "" : ", ") + dire(f);
        }
        if (!quoi.empty()) r.perdus.push_back(a.nom + " : " + quoi);
    }
    return r;
}

}  // namespace atelier::outils
