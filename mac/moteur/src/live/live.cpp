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

Live::Insere::Insere(std::uint8_t geste_, std::uint8_t sorte_) : geste(geste_), sorte(sorte_), effet(fabrique::effet(sorte_)), valeurs(sorte_) {
    // Ces deux-là ont besoin de ce qui vient de passer. Pendant qu'ils le rattrapent, le Gel écoute, et les Grains n'en
    // font naître qu'un, au début : le suivant tombe alors sur la première trame du geste.
    if (sorte == module::gel) effet = std::make_unique<Souvenir>(std::move(effet), valeurs_de(sorte));
    if (sorte == module::grains)
        effet = std::make_unique<Souvenir>(std::move(effet), valeurs_de(sorte, {{id::grains_densite, 1 / RATTRAPE_GRAINS_S}, {id::grains_taille, 5}}));
    if (sorte == module::gel || sorte == module::grains) souvenir = static_cast<Souvenir*>(effet.get());
}

Live::Envoi::Envoi(std::uint8_t sorte) : effet(fabrique::effet(sorte)), valeurs(sorte) {}

Live::Live()
    : inseres_{Insere{geste::gel, module::gel},         Insere{geste::grains, module::grains},   Insere{geste::bits, module::bits},
               Insere{geste::distorsion, module::distorsion}, Insere{geste::flanger, module::flanger}, Insere{geste::filtre, module::fx_filtre},
               Insere{geste::hachoir, module::hachoir}},
      echo_(module::echo), reverbe_(module::reverbe), infini_(module::echo) {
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
            case geste::filtre: fixer(id::fx_filtre_type, 1); break;            // un passe-bas de 24 dB par octave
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
        eveille = eveille || (vises_[g] > 0 && g != geste::break_ && g != geste::roulement);
    }
    for (const Insere& x : inseres_) eveille = eveille || !x.place->vide();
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
    envoyer(echo_, vises_[geste::echo], 1.4, le, gauche, droite);      // il n'entre que d'un côté, en mono
    boucler(vises_[geste::infini], le, gauche, droite);
    envoyer(reverbe_, vises_[geste::reverbe], 1.5, le, gauche, droite);

    double crete = 0;
    for (int i = 0; i < n; i++) crete = std::max(crete, std::max(std::fabs(gauche[i]), std::fabs(droite[i])));
    calme_ = crete > INAUDIBLE ? 0 : std::min(calme_ + n, calme_au_plus_ + 1);
}

// Un effet qui prend la place du son. L'emplacement le pose et le retire, en S, au retard près (S46).
void Live::inserer(Insere& x, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const double vise = vises_[x.geste];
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
        if (pris) x.dose.poser(vise);
        double dose = vise;
        for (int i = 0; i < lot.n; i++) dose = x.dose.passer(vise, part_);
        if (pris || dose != x.vue || lot.ctx->tempo != x.tempo_vu) x.a_plat = 2;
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
    switch (x.geste) {
        case geste::filtre:
            // De tout ouvert à 110 Hz, par octaves égales ; une résonance qui se pose dès le premier quart.
            mener(id::fx_filtre_coupure, entre(18000, 110, dose));
            mener(id::fx_filtre_reso, 30 * debut(dose, 0.25));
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
            mener(id::bits_bits, 12 - 8 * dose);
            mener(id::bits_frequence, entre(24000, 2400, dose));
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

// Un écho, une réverbe : la dose est ce qui y part. Le fader redescendu, la queue finit.
void Live::envoyer(Envoi& e, double vise, double fort, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    if (e.dort && vise <= 0) return;
    const int n = lot.n;
    if (e.dort) e.calme = 0;
    double g[LOT_MAX], d[LOT_MAX];
    for (int i = 0; i < n; i++) {
        const double part = fort * depart(e.dose.passer(vise, part_));
        g[i] = part * gauche[i];
        d[i] = part * droite[i];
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
