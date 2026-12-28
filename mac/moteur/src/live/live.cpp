// TakoTakt Atelier : les effets du live (voir live.h). Ce que fait chaque dose est dans regler() ; le mode d'emploi et les
// mesures : LISEZMOI.md.
#include "live/live.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <initializer_list>
#include <memory>
#include <utility>

#include "effets/espace/queues.h"
#include "mixage/fondu.h"
#include "registre_gen.h"

namespace atelier::live {

namespace {

namespace id = reg::id;
namespace geste = reg::geste;
namespace module = reg::code_module;

constexpr double DOSE_S = 0.030;            // une dose arrive à 99 % en ce temps, sans angle
constexpr double INAUDIBLE = 1e-7;          // −140 dB
constexpr double SILENCE_S = 2.5;           // plus long que tout ce qui sépare deux répétitions, à 40 BPM
constexpr double FORT_ECHO = 1.4;           // il n'entre que d'un côté, en mono
constexpr double FORT_REVERBE = 1.5;
constexpr double RATTRAPE_GRAINS_S = 0.8;   // ce que l'écart des Grains va chercher au plus loin

// Le rang d'un réglage dans son module.
constexpr int rang(std::uint16_t code) noexcept { return ports::effet(code); }

// D'une valeur à l'autre par rapports égaux, comme l'oreille compte les fréquences et les durées.
double entre(double a, double b, double x) noexcept [[clang::nonblocking]] { return a * std::pow(b / a, x); }
// De 0 à 1 pendant le début de la course, puis plein : l'effet est là en entier dès cette dose.
double debut(double dose, double bout) noexcept [[clang::nonblocking]] { return mixage::doux(std::min(1.0, dose / bout)); }
// De 0 à 1 dans la seconde moitié : ce que la pression ajoute à un pad tenu.
double presse(double dose) noexcept [[clang::nonblocking]] { return std::max(0.0, 2 * dose - 1); }
// La loi d'un départ : fine en bas du fader, entière en haut.
double depart(double dose) noexcept [[clang::nonblocking]] { return dose * (0.35 + 0.65 * dose); }

Valeurs valeurs_de(std::uint8_t sorte, std::initializer_list<std::pair<std::uint16_t, double>> fixes = {}) {
    Valeurs v(sorte);
    for (const auto& [code, x] : fixes) v.fixer(rang(code), x);
    return v;
}

}  // namespace

Live::Insere::Insere(std::uint8_t geste_, std::uint8_t sorte_, int cote_) : geste(geste_), sorte(sorte_), cote(cote_), effet(fabrique::effet(sorte_)), valeurs(sorte_) {
    // Ces deux-là ont besoin de ce qui vient de passer. Pendant qu'ils le rattrapent, le Gel écoute, et les Grains n'en
    // font naître qu'un, au début : le suivant tombe alors sur la première trame du geste.
    if (sorte == module::gel) effet = std::make_unique<Souvenir>(std::move(effet), valeurs_de(sorte));
    if (sorte == module::grains)
        effet = std::make_unique<Souvenir>(std::move(effet), valeurs_de(sorte, {{id::grains_densite, 1 / RATTRAPE_GRAINS_S}, {id::grains_taille, 5}}));
    if (sorte == module::gel || sorte == module::grains) souvenir = static_cast<Souvenir*>(effet.get());
}

Live::Envoi::Envoi(std::uint8_t sorte) : effet(fabrique::effet(sorte)), valeurs(sorte) {}

Live::Live(bool pistes)
    : inseres_{Insere{geste::gel, module::gel},         Insere{geste::grains, module::grains},   Insere{geste::bits, module::bits},
               Insere{geste::distorsion, module::distorsion}, Insere{geste::flanger, module::flanger}, Insere{geste::filtre, module::fx_filtre, -1},
               Insere{geste::filtre, module::fx_filtre, 1}, Insere{geste::hachoir, module::hachoir}},
      echo_(module::echo), reverbe_(module::reverbe), infini_(module::echo), pistes_(pistes) {
    // Ce qu'aucune dose ne change.
    for (Insere& x : inseres_) {
        auto fixer = [&x](std::uint16_t code, double v) { x.valeurs.fixer(rang(code), v); };
        switch (x.geste) {
            case geste::gel: fixer(id::gel_geler, 1); break;
            case geste::grains:
                fixer(id::grains_sens, 2);              // au hasard
                x.souvenir->remonter(RATTRAPE_GRAINS_S);
                break;
            case geste::bits: fixer(id::bits_lissage, 25); break;
            case geste::distorsion: fixer(id::distorsion_genre, 1); break;      // dure
            case geste::flanger:
                fixer(id::flanger_synchro, 1);
                fixer(id::flanger_division, 3);         // une mesure
                fixer(id::flanger_retard, 0.2);
                fixer(id::flanger_stereo, 30);
                break;
            case geste::filtre: fixer(id::fx_filtre_type, x.cote > 0 ? 2 : 1); break;       // un passe-haut ; un passe-bas de 24 dB par octave
            case geste::hachoir:
                fixer(id::hachoir_synchro, 1);
                fixer(id::hachoir_motif, 1);
                fixer(id::hachoir_lissage, 3);
                break;
            default: break;
        }
    }
    // L'écho pointé, d'un côté à l'autre ; ses graves restent au son direct.
    echo_.valeurs = valeurs_de(module::echo, {{id::echo_temps_pas, 3}, {id::echo_retour, 55}, {id::echo_coupe_haut, 6000}, {id::echo_coupe_bas, 180}});
    reverbe_.valeurs = valeurs_de(module::reverbe, {{id::reverbe_lieu, 2}, {id::reverbe_duree, 3200}, {id::reverbe_taille, 70}, {id::reverbe_avance, 20},
                                                    {id::reverbe_amorti, 40}, {id::reverbe_coupe_bas, 220}});
    // Rien ne filtre sa boucle : à 100 % de retour, elle rend ce qu'elle a au bit près.
    infini_.valeurs = valeurs_de(module::echo, {{id::echo_temps_pas, 3}});
}

void Live::preparer(const Contexte& ctx) {
    frequence_ = ctx.frequence;
    part_ = modulation::Lisseur::part(DOSE_S * frequence_);
    pas_ouverte_ = 1 / (effets::FONDU_S * frequence_);
    calme_au_plus_ = static_cast<int>(SILENCE_S * frequence_);
    for (Insere& x : inseres_) {
        x.place = std::make_unique<effets::Emplacement>();
        x.place->preparer(ctx);
        x.effet->preparer(ctx);
        x.tenu = false;
        x.vue = -1;
    }
    for (Envoi* e : {&echo_, &reverbe_, &infini_}) {
        e->effet->preparer(ctx);
        e->dose.poser(0);
        e->dort = true;
        e->calme = 0;
    }
    for (auto& etage : entrees_)
        for (double& e : etage) e = 0;
    std::fill(std::begin(en_route_), std::end(en_route_), false);
    prises_ = 0;
    graves_.preparer(frequence_, effets::couleur::Coupe::Sens::bas, 20);
    graves_.vider();
    ouverte_ = reste_ = 0;
    retour_.poser(0);
    direct_.poser(1);
    infini_tenu_ = false;
    calme_ = 0;
    eveille_ = false;
}

void Live::assainir() noexcept [[clang::nonblocking]] {
    for (Insere& x : inseres_) {
        if (x.souvenir != nullptr) x.souvenir->assainir();
        x.place->assainir();
    }
    for (Envoi* e : {&echo_, &reverbe_, &infini_})
        if (!e->dort) e->effet->vider();
    graves_.vider();
    ouverte_ = reste_ = 0;
}

void Live::tour(int retard) noexcept [[clang::nonblocking]] {
    retard_ = retard;
    bool eveille = !echo_.dort || !reverbe_.dort || !infini_.dort;
    for (std::size_t g = 0; g < GESTES; g++) {
        vises_[g] = voulues_[g].load(std::memory_order_relaxed);
        for (std::size_t a = 0; a < AXES; a++) axes_[g][a] = inclines_[g][a].load(std::memory_order_relaxed);
        eveille = eveille || (vises_[g] > 0 && g != geste::break_ && g != geste::roulement);
    }
    for (const Insere& x : inseres_) eveille = eveille || !x.place->vide();
    if (pistes_) eveille = situer_les_pistes() || eveille;
    if (eveille && !eveille_) calme_ = 0;
    eveille_ = eveille;
}

void Live::traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const int n = lot.n;
    if (!eveille_) {
        for (Insere& x : inseres_)
            if (x.souvenir != nullptr) x.souvenir->entendre(gauche, droite, n);
        return;
    }
    // La place du morceau, telle qu'on l'entend ici : ce qui est calé tombe avec le son, pas avec la décision.
    Contexte c = *lot.ctx;
    const double par_trame = c.tempo / (60 * c.frequence);
    c.noires -= retard_ * par_trame;
    Lot le = lot;
    le.ctx = &c;
    le.hauteur = nullptr;
    for (Insere& x : inseres_) {
        if (x.souvenir != nullptr) x.souvenir->entendre(gauche, droite, n);
        inserer(x, le, gauche, droite);
        c.noires -= x.place->retard() * par_trame;      // le suivant l'entend d'autant plus tard
    }
    envoyer(echo_, geste::echo, FORT_ECHO, le, gauche, droite);
    boucler(vises_[geste::infini], le, gauche, droite);
    envoyer(reverbe_, geste::reverbe, FORT_REVERBE, le, gauche, droite);

    double crete = 0;
    for (int i = 0; i < n; i++) crete = std::max(crete, std::max(std::fabs(gauche[i]), std::fabs(droite[i])));
    juger_du_calme(crete, n);
}

void Live::juger_du_calme(double crete, int n) noexcept [[clang::nonblocking]] {
    calme_ = crete > INAUDIBLE ? 0 : std::min(calme_ + n, calme_au_plus_ + 1);
}

// ---- Les pistes visées (S513).
//
// Chaque étage du geste prend ses pistes et les rend mêlées : ce qu'il en a fait est un seul son, que l'étage suivant prend
// tout entier s'il vise l'une d'elles. Une piste entre dans un étage, et en sort, en 5 ms : ce qui n'y est pas encore passe à
// côté, et la somme des deux est la piste. Un étage qui s'endort rend d'abord ses pistes, de la même façon. Deux gestes qui
// n'en visent pas les mêmes se prennent et se rendent donc sans claquer.
//
// Le retard d'un effet (2,4 ms au plus pour un) ne s'attend pas : les pistes visées le prennent seules, le temps du geste ;
// les faire attendre aux autres les ferait bouger, elles qu'on n'a pas touchées.

bool Live::vit(int etage) const noexcept [[clang::nonblocking]] {
    if (etage < INSERES) {
        const Insere& x = inseres_[static_cast<std::size_t>(etage)];
        return visee(x) > 0 || !x.place->vide();
    }
    const Envoi& e = etage == INSERES ? echo_ : (etage == INSERES + 1 ? infini_ : reverbe_);
    return vises_[geste_de(etage)] > 0 || !e.dort;
}

// Vrai : une piste au moins passe par ici, ou y est encore.
bool Live::situer_les_pistes() noexcept [[clang::nonblocking]] {
    for (std::size_t g = 0; g < GESTES; g++) {
        const std::uint8_t neuves = voulus_[g].load(std::memory_order_relaxed);
        if (neuves == pris_[g]) continue;
        pris_[g] = neuves;
        for (Insere& x : inseres_)
            if (x.geste == g && x.souvenir != nullptr) x.souvenir->oublier();
    }
    prises_ = 0;
    bool une = false;
    for (int s = 0; s < ETAGES; s++) {
        cibles_[s] = vit(s) ? pris_[geste_de(s)] : 0;
        std::uint8_t la = cibles_[s];
        for (int p = 0; p < PISTES; p++)
            if (entrees_[s][p] > 0) la = static_cast<std::uint8_t>(la | 1u << p);
        en_route_[s] = la != 0 || vit(s);
        prises_ = static_cast<std::uint8_t>(prises_ | la);
        une = une || en_route_[s];
    }
    return une;
}

// Le Gel et les Grains de ces pistes : ce qui vient de passer, tel quel.
void Live::ecouter_les_pistes(const Cotes* pistes, int n) noexcept [[clang::nonblocking]] {
    for (Insere& x : inseres_) {
        if (x.souvenir == nullptr || pris_[x.geste] == 0) continue;
        double g[LOT_MAX] = {}, d[LOT_MAX] = {};
        for (int p = 0; p < PISTES; p++) {
            if ((pris_[x.geste] >> p & 1) == 0) continue;
            for (int i = 0; i < n; i++) {
                g[i] += pistes[p].gauche[i];
                d[i] += pistes[p].droite[i];
            }
        }
        x.souvenir->entendre(g, d, n);
    }
}

void Live::traiter_les_pistes(const Lot& lot, const Cotes* pistes, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const int n = lot.n;
    ecouter_les_pistes(pistes, n);
    if (!eveille_) return;
    // Un son qui passe d'étage en étage : une piste, ou ce qu'un étage a fait de plusieurs ; la part de chacune, au début et
    // à la fin de ce lot ; et le retard qu'il a pris.
    struct Son {
        double g[LOT_MAX] = {}, d[LOT_MAX] = {};
        double avant[PISTES] = {}, apres[PISTES] = {};
        int retard = 0;
        bool la = true;
    };
    Son sons[PISTES + ETAGES];
    int nb = 0;
    for (int p = 0; p < PISTES; p++) {
        if ((prises_ >> p & 1) == 0) continue;
        Son& s = sons[nb++];
        std::copy_n(pistes[p].gauche, n, s.g);
        std::copy_n(pistes[p].droite, n, s.d);
        s.avant[p] = s.apres[p] = 1;
    }
    Contexte c = *lot.ctx;
    const double par_trame = c.tempo / (60 * c.frequence), ici = c.noires - retard_ * par_trame;
    Lot le = lot;
    le.ctx = &c;
    le.hauteur = nullptr;
    const double pas = n * pas_ouverte_;
    for (int e = 0; e < ETAGES; e++) {
        if (!en_route_[e]) continue;
        double de[PISTES], a[PISTES];
        for (int p = 0; p < PISTES; p++) {
            de[p] = mixage::doux(entrees_[e][p]);
            entrees_[e][p] = effets::couleur::glisser(entrees_[e][p], (cibles_[e] >> p & 1) != 0 ? 1 : 0, pas);
            a[p] = mixage::doux(entrees_[e][p]);
        }
        Son bus;
        for (int k = 0; k < nb; k++) {
            Son& s = sons[k];
            if (!s.la) continue;
            double w0 = 0, w1 = 0;
            for (int p = 0; p < PISTES; p++) {
                w0 = std::max(w0, std::min(s.avant[p], de[p]));
                w1 = std::max(w1, std::min(s.apres[p], a[p]));
            }
            if (w0 <= 0 && w1 <= 0) continue;
            for (int p = 0; p < PISTES; p++) {
                bus.avant[p] = std::max(bus.avant[p], std::min(s.avant[p], de[p]));
                bus.apres[p] = std::max(bus.apres[p], std::min(s.apres[p], a[p]));
            }
            bus.retard = std::max(bus.retard, s.retard);
            const bool entier = w0 >= 1 && w1 >= 1;
            for (int i = 0; i < n; i++) {
                const double w = entier ? 1 : w0 + (w1 - w0) * (i + 1) / n, g = w * s.g[i], d = w * s.d[i];
                bus.g[i] += g;
                bus.d[i] += d;
                s.g[i] -= g;
                s.d[i] -= d;
            }
            s.la = !entier;
        }
        c.noires = ici - bus.retard * par_trame;
        if (e < INSERES) {
            Insere& x = inseres_[static_cast<std::size_t>(e)];
            inserer(x, le, bus.g, bus.d);
            bus.retard += x.place->retard();
        } else if (e == INSERES) {
            envoyer(echo_, geste::echo, FORT_ECHO, le, bus.g, bus.d);
        } else if (e == INSERES + 1) {
            boucler(vises_[geste::infini], le, bus.g, bus.d);
        } else {
            envoyer(reverbe_, geste::reverbe, FORT_REVERBE, le, bus.g, bus.d);
        }
        sons[nb++] = bus;
    }
    double crete = 0;
    for (int k = 0; k < nb; k++) {
        if (!sons[k].la) continue;
        for (int i = 0; i < n; i++) {
            gauche[i] += sons[k].g[i];
            droite[i] += sons[k].d[i];
            crete = std::max(crete, std::max(std::fabs(sons[k].g[i]), std::fabs(sons[k].d[i])));
        }
    }
    juger_du_calme(crete, n);
}

// Un effet qui prend la place du son. L'emplacement le pose et le retire, en S, au retard près (S46).
void Live::inserer(Insere& x, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const double vise = visee(x);
    const bool pris = vise > 0 && !x.tenu;
    if ((vise > 0) != x.tenu) {
        x.tenu = vise > 0;
        if (x.place->vide()) x.place->sauter();
        // Il est à nous, posé ou non : ce que l'emplacement rend n'est pas à libérer.
        x.place->poser(x.tenu ? x.effet.get() : nullptr, x.tenu ? x.sorte : 0);
        while (x.place->retire() != nullptr) {}
    }
    if (x.place->vide()) return;
    if (x.tenu) {
        // Repris, il arrive de lui-même en fondu : ses réglages sont tout de suite ceux de la dose.
        if (pris) {
            x.dose.poser(vise);
            x.doigt.poser(axes_[x.geste]);
        }
        double dose = vise;
        bool bouge = false;
        for (int i = 0; i < lot.n; i++) {
            dose = x.dose.passer(vise, part_);
            bouge = x.doigt.suivre(axes_[x.geste], part_) || bouge;
        }
        if (pris || bouge || dose != x.vue || lot.ctx->tempo != x.tempo_vu) x.a_plat = 2;
        x.vue = dose;
        x.tempo_vu = lot.ctx->tempo;
        if (x.a_plat > 0) {
            x.a_plat--;
            regler(x, dose, lot.ctx->tempo, lot.n, pris);
        }
    }
    Lot le = lot;
    le.r = x.valeurs.vue();
    x.place->traiter(le, 0, gauche, droite);
    while (x.place->retire() != nullptr) {}
}

// Ce que fait chaque dose. Un pad tenu sans qu'on appuie vaut 0,5 : l'effet y est entier, la pression va plus loin.
void Live::regler(Insere& x, double dose, double tempo, int n, bool saut) noexcept [[clang::nonblocking]] {
    auto mener = [&x, n, saut](std::uint16_t code, double v) noexcept [[clang::nonblocking]] { x.valeurs.mener(rang(code), v, n, saut); };
    const double y = x.doigt.v[1];
    switch (x.geste) {
        case geste::filtre:
            // De tout ouvert à 110 Hz, par octaves égales ; de l'autre côté, jusqu'à 4,8 kHz. Une résonance qui se pose dès le
            // premier quart ; en hauteur, de rien à 80 %.
            mener(id::fx_filtre_coupure, x.cote > 0 ? entre(20, 4800, dose) : entre(18000, 110, dose));
            mener(id::fx_filtre_reso, (30 + (y > 0 ? 50 : 30) * y) * debut(dose, 0.25));
            break;
        case geste::distorsion:
            // Ce qu'elle gagne en force se rend à la sortie : un morceau à −14 dB en ressort de 2 à 3 dB plus fort, pas de 10.
            mener(id::distorsion_gain, 36 * dose);
            mener(id::distorsion_sortie, -11 * (1 - (1 - dose) * (1 - dose) * (1 - dose)));
            mener(id::distorsion_melange, 100 * debut(dose, 0.2));
            break;
        case geste::gel: {
            // La boucle dure une double croche : le son figé bat avec le morceau. Appuyé, elle se dissout en nappe.
            const double taille = std::clamp(15000 / std::max(tempo, 1.0), 60.0, 250.0);
            mener(id::gel_taille, taille);
            mener(id::gel_fondu, 0.8 * taille);
            mener(id::gel_diffusion, 30 + 65 * presse(dose));
            mener(id::gel_melange, 100 * debut(dose, 0.5));
            // Avant le geste : ce que la boucle et la nappe vont lire, deux fois la taille chacune.
            x.souvenir->remonter(0.0045 * taille);
            break;
        }
        case geste::hachoir:
            x.valeurs.fixer(rang(id::hachoir_division), x.a_fond.suivre(dose) ? 8 : 7);       // 1/32, 1/16
            mener(id::hachoir_profondeur, 100 * debut(dose, 0.5));
            break;
        case geste::bits:
            // En travers, deux octaves de plus ou de moins ; en hauteur, quatre bits de moins ou de plus.
            mener(id::bits_bits, std::clamp(12 - 8 * dose - 4 * y, 2.0, 16.0));
            mener(id::bits_frequence, std::clamp(entre(24000, 2400, dose) * std::exp2(-2 * x.doigt.v[0]), 600.0, 48000.0));
            mener(id::bits_melange, 100 * debut(dose, 0.3));
            break;
        case geste::flanger:
            // Quatre millisecondes au plus : le premier creux du peigne ne descend pas sous 120 Hz, le kick garde son poids.
            mener(id::flanger_profondeur, 2.5 + 1.5 * dose);
            mener(id::flanger_retour, 45 + 43 * dose);
            mener(id::flanger_melange, 50 * debut(dose, 0.4));
            break;
        case geste::grains:
            mener(id::grains_taille, 120 - 70 * dose);
            mener(id::grains_densite, 12 + 28 * dose);
            mener(id::grains_ecart, 20 + 60 * dose);
            mener(id::grains_melange, 100 * debut(dose, 0.4));
            break;
        default: break;
    }
}

// Il dort une fois que rien n'y entre et que plus rien n'en sort. Ce qui reste dans ses lignes est sous −140 dB.
void Live::compter_le_calme(Envoi& e, bool nourri, const double* g, const double* d, int n) noexcept [[clang::nonblocking]] {
    double crete = nourri ? 1 : 0;
    for (int i = 0; i < n; i++) crete = std::max(crete, std::max(std::fabs(g[i]), std::fabs(d[i])));
    e.calme = crete > INAUDIBLE ? 0 : e.calme + n;
    e.dort = e.calme > calme_au_plus_;
}

// Ce que le doigt change à un écho, à une réverbe.
void Live::regler(Envoi& e, std::uint8_t g, int n) noexcept [[clang::nonblocking]] {
    const double x = e.doigt.v[0], y = e.doigt.v[1];
    if (g == geste::echo) {
        // Le temps, par crans : de une à huit doubles croches, trois au milieu. Il y glisse, comme une bande. Puis les
        // répétitions : d'une seule qui s'entende à presque toutes.
        constexpr double PLUS_LONG[] = {3, 4, 6, 8};
        const double en_travers = axes_[g][0];
        e.valeurs.fixer(rang(id::echo_temps_pas), en_travers <= 0 ? std::round(3 + 2 * en_travers) : PLUS_LONG[static_cast<int>(std::lround(3 * en_travers))]);
        e.valeurs.mener(rang(id::echo_retour), 55 + (y > 0 ? 41 : 45) * y, n, false);
    } else {
        // La durée : d'une pièce à presque sans fin.
        e.valeurs.mener(rang(id::reverbe_duree), x > 0 ? entre(3200, 14000, x) : entre(3200, 400, -x), n, false);
    }
}

// Un écho, une réverbe : la dose est ce qui y part. Le fader redescendu, la queue finit.
void Live::envoyer(Envoi& e, std::uint8_t geste, double fort, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const double vise = vises_[geste];
    if (e.dort && vise <= 0) return;
    const int n = lot.n;
    if (e.dort) {
        e.calme = 0;
        e.doigt.poser(axes_[geste]);
        e.a_plat = 2;
    }
    double g[LOT_MAX], d[LOT_MAX];
    bool bouge = false;
    for (int i = 0; i < n; i++) {
        bouge = e.doigt.suivre(axes_[geste], part_) || bouge;
        // La quantité est la hauteur de la Réverbe : de rien au double de ce que dit la dose.
        const double part = fort * (geste == reg::geste::reverbe ? 1 + e.doigt.v[1] : 1) * depart(e.dose.passer(vise, part_));
        g[i] = part * gauche[i];
        d[i] = part * droite[i];
    }
    if (bouge) e.a_plat = 2;
    if (e.a_plat > 0) {
        e.a_plat--;
        regler(e, geste, n);
    }
    Lot le = lot;
    le.r = e.valeurs.vue();
    e.effet->traiter(le, g, d);
    compter_le_calme(e, vise > 0 || e.dose.b > 0, g, d, n);
    for (int i = 0; i < n; i++) {
        gauche[i] += g[i];
        droite[i] += d[i];
    }
}

// Infini : pendant la durée d'un tour (trois doubles croches), le son entre dans la boucle ; puis elle se ferme et tourne à
// 100 % de retour, par-dessus le morceau. Appuyé, le son direct s'efface : à fond, elle reste seule. Rendu, elle meurt en
// quelques tours.
void Live::boucler(double vise, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    Envoi& e = infini_;
    const bool tenu = vise > 0;
    if (e.dort && !tenu) return;
    const int n = lot.n;
    if (tenu && !infini_tenu_) {
        reste_ = effets::espace::queues::echo_trames(true, 0, 3, lot.ctx->tempo, frequence_);
        if (e.dort) retour_.poser(100);
    }
    if (!tenu) reste_ = 0;
    infini_tenu_ = tenu;
    double g[LOT_MAX], d[LOT_MAX], retour = 0;
    constexpr double SOUS_HZ = 120;             // les graves restent au kick et à la basse
    double hz[LOT_MAX];
    std::fill_n(hz, LOT_MAX, SOUS_HZ);
    std::memcpy(g, gauche, static_cast<std::size_t>(n) * sizeof(double));
    std::memcpy(d, droite, static_cast<std::size_t>(n) * sizeof(double));
    graves_.traiter(hz, g, d, n);
    const double direct_vise = tenu ? 1 - mixage::doux(presse(vise)) : 1;
    for (int i = 0; i < n; i++) {
        ouverte_ = effets::couleur::glisser(ouverte_, reste_ > 0 ? 1 : 0, pas_ouverte_);
        reste_ = std::max(0.0, reste_ - 1);
        const double part = mixage::doux(ouverte_);
        g[i] *= part;
        d[i] *= part;
        retour = retour_.passer(tenu ? 100 : 45, part_);
    }
    e.valeurs.mener(rang(id::echo_retour), retour, n, false);
    Lot le = lot;
    le.r = e.valeurs.vue();
    e.effet->traiter(le, g, d);
    compter_le_calme(e, tenu || ouverte_ > 0 || direct_.b != 1, g, d, n);
    for (int i = 0; i < n; i++) {
        const double direct = direct_.passer(direct_vise, part_);
        gauche[i] = direct * gauche[i] + g[i];
        droite[i] = direct * droite[i] + d[i];
    }
}

}  // namespace atelier::live
