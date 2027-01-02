// TakoTakt Atelier : le synthé à voix (voir synthe.h).
#include "voix/synthe.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <iterator>
#include <numbers>
#include <utility>

#include "noyau/ports.h"

namespace atelier::voix {

namespace {

constexpr double ETOUFFE_S = 0.002;         // une voix prise pour une autre note s'éteint en 2 ms
constexpr double VELOCITE_S = 0.005;        // une voix reprise à une autre vélocité y va en 5 ms : son volume ne saute pas
constexpr double SANS_GLISSE = -1;          // « glisse_de » : la note part de sa hauteur
constexpr double D_OU_ELLE_EST = -2;        // « glisse_de » : la voix garde la hauteur où elle en est
// La glisse en exponentielle (melange.glisse_loi, celle de la DS) : « melange.glisse » vaut deux de ses
// constantes de temps, le même retard moyen sur la note que la droite ; à moins de 1/128 de demi-ton,
// elle y est (sur la console : deux 256es).
constexpr double CONSTANTES_PAR_GLISSE = 2;
constexpr double GLISSE_ARRIVEE = 1.0 / 128;

// Une source que la voix fait elle-même si personne ne s'est inscrit pour elle.
bool de_base(std::uint8_t k) { return k == reg::source::velocite || k == reg::source::note || k == reg::source::hasard; }

// Pour l'écran : une valeur par trame, la moyenne des deux côtés et des échantillons hauts.
void noter_etage(const Lot& lot, const double* gauche, const double* droite, double* etage) noexcept [[clang::nonblocking]] {
    const int f = lot.ctx->facteur;
    for (int i = 0; i < lot.n; i++) {
        double s = 0;
        for (int k = 0; k < f; k++) s += gauche[i * f + k] + droite[i * f + k];
        etage[i] = 0.5 * s * lot.ctx->inv_facteur;
    }
}

}  // namespace

Voix::Voix() : Voix(nullptr) {}

Voix::Voix(std::unique_ptr<Oscillateur> tenue)
    : tenue_(tenue != nullptr),
      p_glisse_(ports::piste(reg::id::melange_glisse)),
      p_glisse_loi_(ports::piste(reg::id::melange_glisse_loi)),
      p_molette_(ports::piste(reg::id::ampli_molette)),
      p_volume_(ports::piste(reg::id::ampli_volume)),
      p_pano_(ports::piste(reg::id::ampli_pano)),
      p_velocite_(ports::piste(reg::id::ampli_velocite)) {
    osc_ = tenue_ ? std::move(tenue) : fabrique::oscillateur();
    filtre_ = fabrique::filtre();
    for (std::uint8_t k = 0; k < SOURCES; k++)
        if (fabrique::niveau_de(k) == fabrique::Niveau::voix && !(tenue_ && k == reg::source::env_ampli)) sources_[k] = fabrique::source(k);
    bus_.assign(static_cast<std::size_t>(SOURCES) * LOT_MAX, 0.0);
    vue_.assign(static_cast<std::size_t>(ports::nb_piste()), nullptr);
    g_.assign(HAUT_MAX, 0.0);
    d_.assign(HAUT_MAX, 0.0);
    etage_.assign(2 * HAUT_MAX, 0.0);
}

void Voix::preparer(const Contexte& ctx) {
    if (osc_) osc_->preparer(ctx);
    if (filtre_) filtre_->preparer(ctx);
    for (auto& s : sources_)
        if (s) s->preparer(ctx);
    etat_ = Etat::libre;
    sonne_ = eteindre_ = attend_ = finie_ = false;
    gain_g_ = gain_d_ = 0;
    vue_de_ = nullptr;
    plan_vu_ = nullptr;
}

void Voix::prendre(int piste, int note, std::uint64_t age) noexcept [[clang::nonblocking]] {
    piste_ = piste;
    note_cible_ = note;     // la note qu'elle va jouer : une note relâchée dans le même tour la retrouve
    age_ = age;
    etat_ = Etat::jouee;
    finie_ = false;
    attend_ = false;
    vue_de_ = nullptr;      // une autre piste : d'autres réglages
}

void Voix::ramasser() noexcept [[clang::nonblocking]] {
    if (finie_) {
        etat_ = Etat::libre;
        finie_ = false;
    }
}

void Voix::attaquer(const DebutNote& note, double glisse_de) noexcept [[clang::nonblocking]] {
    note_cible_ = note.note;
    if (sonne_ && !note.reprise && !note.liee) {
        // Elle sonne encore pour une autre note : elle s'éteint d'abord, puis jouera celle-ci.
        attente_ = note;
        attente_glisse_ = glisse_de;
        attend_ = true;
        eteindre_ = true;
        return;
    }
    demarrer(note, glisse_de);
}

void Voix::demarrer(const DebutNote& note, double glisse_de) noexcept [[clang::nonblocking]] {
    etat_ = Etat::jouee;
    debut_ = note;
    note_ = note_cible_ = note.note;
    // Reprise en pleine note (Mono), elle part de la vélocité qu'on entend ; neuve, elle a la sienne tout de suite.
    velocite_de_ = velocite_entendue();
    velocite_reste_ = sonne_ && velocite_de_ != note.velocite ? 1 : 0;
    velocite_ = note.velocite;
    if (glisse_de >= 0) hauteur_courante_ = glisse_de;
    else if (glisse_de == SANS_GLISSE || !sonne_) hauteur_courante_ = note.note;
    trajet_ = std::fabs(note.note - hauteur_courante_);
    if (!sonne_) gain_g_ = gain_d_ = 0;
    sonne_ = true;
    eteindre_ = attend_ = finie_ = false;
    etouffe_ = 1;
    if (osc_) osc_->attaquer(note);
    if (filtre_) filtre_->attaquer(note);
    for (auto& s : sources_)
        if (s) s->attaquer(note);
    etats_.attaquer(note);
    longueur_.attaquer();
    // Les sources que la voix fait elle-même, les mêmes pour toute la note.
    Hasard h(note.graine);
    const double base[3][2] = {{reg::source::velocite, note.velocite},
                               {reg::source::note, std::clamp((note.note - 60) / 60.0, -1.0, 1.0)},
                               {reg::source::hasard, h.signe()}};
    for (const auto& b : base) {
        const auto k = static_cast<std::size_t>(b[0]);
        if (!sources_[k]) std::fill_n(&bus_[k * LOT_MAX], LOT_MAX, b[1]);
    }
}

void Voix::changer_note(int note) noexcept [[clang::nonblocking]] {
    note_ = note_cible_ = note;
    longueur_.attaquer();                   // la note d'un autre pas : le verrou de ce pas est pour elle
    trajet_ = std::fabs(note - hauteur_courante_);
    if (attend_) attente_.note = note;      // elle s'éteint encore pour celle d'avant : c'est celle-ci qu'elle jouera
}

void Voix::repartir() noexcept [[clang::nonblocking]] {
    sonne_ = false;                 // elle ne garde rien : une note neuve
    DebutNote note = attend_ ? attente_ : debut_;
    if (etat_ != Etat::jouee || !std::isfinite(note.velocite)) {
        etat_ = Etat::relachee;     // rendue au tour suivant, comme une note éteinte
        attend_ = false;
        finie_ = true;
        return;
    }
    note.note = note_cible_;
    note.liee = note.reprise = false;
    demarrer(note, SANS_GLISSE);
}

void Voix::liberer() noexcept [[clang::nonblocking]] {
    etat_ = Etat::libre;
    sonne_ = eteindre_ = attend_ = finie_ = false;
    gain_g_ = gain_d_ = 0;
}

void Voix::relacher() noexcept [[clang::nonblocking]] {
    if (attend_) {
        // Relâchée avant d'avoir commencé : elle ne jouera pas.
        attend_ = false;
        etat_ = Etat::relachee;
        return;
    }
    if (etat_ != Etat::jouee) return;
    etat_ = Etat::relachee;
    for (auto& s : sources_)
        if (s) s->relacher();
    if (!sources_[reg::source::env_ampli] && !tenue_) eteindre_ = true;       // sans enveloppe : elle s'éteint en 2 ms
}

void Voix::rendre(const Lot& lot, const PlanGrille* plan, const ReglagesFil* fils, double* gauche, double* droite, EtagesVoix* etages,
                  mixage::SommeDesVoix* somme) noexcept [[clang::nonblocking]] {
    if (!sonne_) {
        // Prise mais pas encore attaquée, ou relâchée avant : rien à calculer.
        if (etat_ == Etat::relachee) finie_ = true;
        return;
    }
    const int n = lot.n, facteur = lot.ctx->facteur;
    // Ses réglages : ceux de la piste, sauf ceux que la grille mène pour elle.
    const std::uint64_t numero = plan != nullptr ? plan->numero : 0;
    if (lot.r != vue_de_ || plan != plan_vu_ || numero != numero_vu_) {
        std::memcpy(vue_.data(), lot.r, vue_.size() * sizeof(const double*));
        menes_.ranger(plan != nullptr ? plan->voix : nullptr, plan != nullptr ? plan->nb_voix : 0, lot.r, n);
        for (int k = 0; k < menes_.nombre(); k++) vue_[static_cast<std::size_t>(menes_.port(k))] = menes_.place(k);
        // Sauf la longueur du son : un verrou n'est que pour la note de son pas (enveloppes/longueur.h).
        const double*& longueur = vue_[static_cast<std::size_t>(longueur_.port())];
        longueur_menee_ = std::exchange(longueur, longueur_.valeurs());
        longueur_.brancher(plan);
        vue_de_ = lot.r;
        plan_vu_ = plan;
        numero_vu_ = numero;
    }
    for (std::size_t k = 0; k < SOURCES; k++)
        src_[k] = sources_[k] || de_base(static_cast<std::uint8_t>(k)) ? &bus_[k * LOT_MAX] : lot.bus[k];

    // La hauteur : elle glisse vers la note en « melange.glisse » millisecondes, puis la molette.
    const double* glisse = lot.r[p_glisse_];
    const double* molette = lot.r[p_molette_];
    const bool expo = lot.r[p_glisse_loi_][0] >= 0.5;
    for (int i = 0; i < n; i++) {
        const double ecart = note_ - hauteur_courante_;
        if (ecart != 0 && expo && glisse[i] > 0) {
            // Comme la DS : une part de l'écart à chaque trame, de plus en plus lentement.
            if (glisse[i] != glisse_vue_) {
                glisse_vue_ = glisse[i];
                reste_glisse_ = std::exp(-CONSTANTES_PAR_GLISSE * 1000.0 / (glisse[i] * lot.ctx->frequence));
            }
            const double reste = ecart * reste_glisse_;
            hauteur_courante_ = std::fabs(reste) < GLISSE_ARRIVEE ? note_ : note_ - reste;
        } else if (ecart != 0) {
            const double pas = glisse[i] > 0 ? trajet_ * 1000.0 / (glisse[i] * lot.ctx->frequence) : 1e9;
            hauteur_courante_ = std::fabs(ecart) <= pas ? note_ : hauteur_courante_ + std::copysign(pas, ecart);
        }
        hauteur_[i] = hauteur_courante_ + (lot.flexion != nullptr ? lot.flexion[i] * molette[i] : 0);
    }

    Lot lv = lot;
    lv.r = vue_.data();
    lv.hauteur = hauteur_;
    lv.velocite = velocite_entendue();
    lv.note = note_;
    lv.bus = src_.data();

    // Les sources : les enveloppes de l'ampli et du filtre toujours, les autres si un fil s'en sert.
    const std::uint32_t voulues = (plan != nullptr ? plan->sources : 0) | 1u << reg::source::env_ampli | 1u << reg::source::env_filtre;
    if (plan != nullptr) etats_.amorcer(*plan, lot.r, menes_.tout());
    longueur_.avancer(lot, plan, fils, longueur_menee_[0]);
    for (std::size_t k = 0; k < SOURCES; k++)
        if (sources_[k] && (voulues >> k & 1) != 0) sources_[k]->rendre(lv, &bus_[k * LOT_MAX]);
    if (plan != nullptr) modulation::mener_voix(*plan, fils, src_.data(), lot, etats_, menes_.tout());

    double* g = g_.data();
    double* d = d_.data();
    if (osc_) {
        osc_->rendre(lv, g, d);
    } else {
        std::fill_n(g, lot.nh, 0.0);
        std::fill_n(d, lot.nh, 0.0);
    }
    // Un unisson de voix entières : chacune sort seule des oscillateurs, les filtres rendent leur somme.
    const VoixEntieres* entieres = osc_ ? osc_->voix_entieres() : nullptr;
    const double *melange_g = g, *melange_d = d;
    if (entieres != nullptr && !filtre_) {
        sommer_voix(lot, *entieres, g, d);
    } else if (entieres != nullptr && (etages != nullptr || somme != nullptr)) {
        // Pour l'écran : leur somme, telle qu'elle sortirait sans être filtrée.
        std::fill_n(etage_.data(), 2 * lot.nh, 0.0);
        sommer_voix(lot, *entieres, etage_.data(), etage_.data() + lot.nh);
        melange_g = etage_.data();
        melange_d = etage_.data() + lot.nh;
    }
    if (etages != nullptr) noter_etage(lot, melange_g, melange_d, etages->melange);
    if (somme != nullptr) somme->melange(melange_g, melange_d, lot.nh);
    if (filtre_) {
        if (entieres != nullptr) filtre_->rendre_voix(lv, *entieres, g, d);
        else filtre_->rendre(lv, g, d);
    }
    if (etages != nullptr) noter_etage(lot, g, d, etages->filtres);
    if (somme != nullptr) somme->filtres(g, d, lot.nh);

    // L'ampli : l'enveloppe, le volume, la vélocité, le pano. D'une trame à l'autre en ligne droite, pour
    // que rien ne fasse de marche à la fréquence haute.
    const double* env = sources_[reg::source::env_ampli] ? &bus_[reg::source::env_ampli * LOT_MAX] : nullptr;
    const double* volume = vue_[static_cast<std::size_t>(p_volume_)];
    const double* pano = vue_[static_cast<std::size_t>(p_pano_)];
    const double* velo = vue_[static_cast<std::size_t>(p_velocite_)];
    const double pas_etouffe = 1.0 / (ETOUFFE_S * lot.ctx->frequence), pas_velocite = 1.0 / (VELOCITE_S * lot.ctx->frequence);
    for (int i = 0; i < n; i++) {
        if (eteindre_) etouffe_ = std::max(0.0, etouffe_ - pas_etouffe);
        if (velocite_reste_ > 0) velocite_reste_ = std::max(0.0, velocite_reste_ - pas_velocite);
        const double force = tenue_ ? 1.0 : 1 - 0.01 * velo[i] * (1 - velocite_entendue());
        const double a = (env != nullptr ? env[i] : 1.0) * 0.01 * volume[i] * force * etouffe_;
        // Le pano à puissance constante, exact au centre : les deux côtés y sont les mêmes, au bit près.
        double cg = a, cd = a;
        if (pano[i] != 0) {
            const double angle = (0.01 * pano[i] + 1) * (std::numbers::pi / 4);
            cg = a * std::numbers::sqrt2 * std::cos(angle);
            cd = a * std::numbers::sqrt2 * std::sin(angle);
        }
        const double pg = (cg - gain_g_) * lot.ctx->inv_facteur, pd = (cd - gain_d_) * lot.ctx->inv_facteur;
        const int j0 = i * facteur;
        for (int k = 0; k < facteur; k++) {
            gain_g_ += pg;
            gain_d_ += pd;
            gauche[j0 + k] += g[j0 + k] * gain_g_;
            droite[j0 + k] += d[j0 + k] * gain_d_;
        }
        gain_g_ = cg;
        gain_d_ = cd;
        // Le même son, à la valeur que l'ampli vient d'atteindre.
        if (etages != nullptr) etages->ampli[i] = etages->filtres[i] * 0.5 * (cg + cd);
    }

    const bool eteinte = eteindre_ && etouffe_ <= 0;
    const bool env_finie = etat_ == Etat::relachee && sources_[reg::source::env_ampli] && sources_[reg::source::env_ampli]->finie();
    if (eteinte || env_finie) {
        sonne_ = false;
        gain_g_ = gain_d_ = 0;
        if (attend_) demarrer(attente_, attente_glisse_);
        else finie_ = true;
    }
}

void Reserve::preparer(const Contexte& ctx) {
    for (Voix& v : voix_) v.preparer(ctx);
    compteur_ = 0;
}

void Reserve::ramasser() noexcept [[clang::nonblocking]] {
    for (Voix& v : voix_) v.ramasser();
}

// Les 32 sont prises : celle qui laisse sa place à une note de cette piste.
Voix& Reserve::celle_qui_cede(int piste) noexcept [[clang::nonblocking]] {
    int tenues[TRANCHES] = {};
    bool a_parts = piste >= PISTE_DE_PLUS;
    for (const Voix& v : voix_) {
        tenues[v.piste()]++;
        a_parts = a_parts || v.piste() >= PISTE_DE_PLUS;
    }
    Voix* cede = nullptr;
    const auto plus_ancienne = [&cede](Voix& v) noexcept [[clang::nonblocking]] {
        if (cede == nullptr || v.age() < cede->age()) cede = &v;
    };
    for (Voix& v : voix_)
        if (v.etat() == Voix::Etat::relachee && (!a_parts || tenues[v.piste()] > PART)) plus_ancienne(v);
    if (cede != nullptr) return *cede;
    // Plus que des notes tenues : dans la piste qui en a le plus, et partout quand il n'y a pas de parts.
    const int le_plus = *std::max_element(std::begin(tenues), std::end(tenues));
    for (Voix& v : voix_)
        if (!a_parts || tenues[v.piste()] == le_plus) plus_ancienne(v);
    return *cede;
}

Voix& Reserve::prendre(int piste, int note) noexcept [[clang::nonblocking]] {
    Voix* prise = nullptr;
    for (Voix& v : voix_)
        if (v.etat() == Voix::Etat::libre) {
            prise = &v;
            break;
        }
    if (prise == nullptr) prise = &celle_qui_cede(piste);
    prise->prendre(piste, note, ++compteur_);
    return *prise;
}

int Reserve::prises(int piste) const noexcept [[clang::nonblocking]] {
    int n = 0;
    for (const Voix& v : voix_)
        if (v.etat() != Voix::Etat::libre && (piste < 0 || v.piste() == piste)) n++;
    return n;
}

void Reserve::tout_liberer() noexcept [[clang::nonblocking]] {
    for (Voix& v : voix_) v.liberer();
}

Synthe::Synthe(Reserve& reserve, int piste) : reserve_(reserve), piste_(piste), p_jeu_(ports::piste(reg::id::melange_jeu)) {}

void Synthe::preparer(const Contexte& ctx) {
    ctx_ = ctx;
    descente_ = std::make_unique<Descente>(ctx.frequence, ctx.facteur, LOT_MAX);
    g_.assign(HAUT_MAX, 0.0);
    d_.assign(HAUT_MAX, 0.0);
    nb_ordres_ = nb_tenues_ = 0;
    voix_mono_ = derniere_ = -1;
    notes_ = 0;
    queue_ = 0;
}

void Synthe::ordonner(const Ordre& o) noexcept [[clang::nonblocking]] {
    if (nb_ordres_ < ORDRES_MAX) ordres_[nb_ordres_++] = o;
}

void Synthe::evenement(const Evenement& e) noexcept [[clang::nonblocking]] {
    switch (e.sorte) {
        case Sorte::NoteJouee: jouer(e); break;
        case Sorte::NoteRelachee: lacher(e); break;
        case Sorte::Arret:
            for (int i = 0; i < VOIX; i++)
                if (reserve_.voix(i).piste() == piste_ && reserve_.voix(i).etat() == Voix::Etat::jouee)
                    ordonner({e.quand, Quoi::relacher, static_cast<std::uint8_t>(i), {}, 0});
            nb_tenues_ = 0;
            rebours_ = true;
            break;
        default: break;
    }
}

// La voix d'où glisse cette note, quand la piste joue en Poly : la plus ancienne qui tient encore une note
// d'avant cet instant (−1 : aucune). Un accord glisse voix par voix, dans l'ordre de ses notes.
int Synthe::voix_a_lier(const Evenement& e) noexcept [[clang::nonblocking]] {
    int trouvee = -1;
    for (int i = 0; i < VOIX; i++) {
        const Voix& v = reserve_.voix(i);
        if (v.piste() != piste_ || v.etat() != Voix::Etat::jouee || (prises_a_l_instant_ >> i & 1) != 0) continue;
        if (v.note() == e.note) return -1;      // la même note sonne déjà : elle repart
        if (trouvee < 0 || v.age() < reserve_.voix(trouvee).age()) trouvee = i;
    }
    return trouvee;
}

void Synthe::jouer(const Evenement& e) noexcept [[clang::nonblocking]] {
    DebutNote note;
    note.piste = piste_;
    note.note = e.note;
    note.velocite = std::clamp(e.valeur / 127.0, 0.0, 1.0);
    note.graine = graine_de(ctx_.graine, static_cast<std::uint64_t>(piste_), ++notes_);
    // La première note à l'endroit, la suivante à l'envers ; les notes d'un accord ont le même sens, une note liée garde le sien.
    if (e.glisse == 0 && (!a_joue_a_l_instant_ || e.quand != instant_du_sens_)) rebours_ = !rebours_;
    a_joue_a_l_instant_ = true;
    instant_du_sens_ = e.quand;
    note.rebours = rebours_;
    // Le jeu de la piste (Poly, Mono, Legato), tel qu'il était au dernier lot.
    const int jeu = table_ != nullptr ? static_cast<int>(table_[p_jeu_][0]) : 0;
    const double depuis = derniere_ >= 0 && reserve_.voix(derniere_).piste() == piste_ ? reserve_.voix(derniere_).note() : SANS_GLISSE;
    if (jeu == 0) {
        voix_mono_ = -1;
        if (e.quand != instant_) prises_a_l_instant_ = 0;
        instant_ = e.quand;
        if (const int liee = e.glisse != 0 ? voix_a_lier(e) : -1; liee >= 0) {
            // Elle glisse : la voix de la note d'avant va à celle-ci sans repartir. La fin de la note d'avant,
            // qui vient juste après, ne trouve plus personne.
            note.liee = true;
            derniere_ = liee;
            prises_a_l_instant_ |= 1u << liee;
            reserve_.voix(liee).viser(e.note);
            ordonner({e.quand, Quoi::changer, static_cast<std::uint8_t>(liee), note, 0});
            return;
        }
        // Poly. La même note rejouée : l'ancienne passe en relâche, la nouvelle prend une autre voix.
        for (int i = 0; i < VOIX; i++) {
            const Voix& v = reserve_.voix(i);
            if (v.piste() == piste_ && v.etat() == Voix::Etat::jouee && v.note() == e.note)
                ordonner({e.quand, Quoi::relacher, static_cast<std::uint8_t>(i), {}, 0});
        }
        Voix& v = reserve_.prendre(piste_, e.note);
        derniere_ = static_cast<int>(&v - &reserve_.voix(0));
        prises_a_l_instant_ |= 1u << derniere_;
        ordonner({e.quand, Quoi::attaquer, static_cast<std::uint8_t>(derniere_), note, depuis});
        return;
    }
    // Mono et Legato : une seule voix pour la piste, et les notes tenues se souviennent.
    for (int i = 0; i < nb_tenues_; i++)
        if (tenues_[i] == e.note) {
            std::copy(tenues_ + i + 1, tenues_ + nb_tenues_, tenues_ + i);
            nb_tenues_--;
            break;
        }
    if (nb_tenues_ == TENUES_MAX) {
        std::copy(tenues_ + 1, tenues_ + nb_tenues_, tenues_);
        nb_tenues_--;
    }
    tenues_[nb_tenues_++] = e.note;
    const bool vivante = voix_mono_ >= 0 && reserve_.voix(voix_mono_).piste() == piste_ && reserve_.voix(voix_mono_).etat() != Voix::Etat::libre;
    if (!vivante) {
        Voix& v = reserve_.prendre(piste_, e.note);
        voix_mono_ = derniere_ = static_cast<int>(&v - &reserve_.voix(0));
        ordonner({e.quand, Quoi::attaquer, static_cast<std::uint8_t>(voix_mono_), note, SANS_GLISSE});
    } else if ((jeu == 2 || e.glisse != 0) && nb_tenues_ > 1 && reserve_.voix(voix_mono_).etat() == Voix::Etat::jouee) {
        note.liee = true;
        ordonner({e.quand, Quoi::changer, static_cast<std::uint8_t>(voix_mono_), note, 0});
    } else {
        note.reprise = true;
        ordonner({e.quand, Quoi::attaquer, static_cast<std::uint8_t>(voix_mono_), note, D_OU_ELLE_EST});
    }
}

void Synthe::lacher(const Evenement& e) noexcept [[clang::nonblocking]] {
    const int jeu = table_ != nullptr ? static_cast<int>(table_[p_jeu_][0]) : 0;
    if (jeu == 0 || voix_mono_ < 0) {
        for (int i = 0; i < VOIX; i++) {
            const Voix& v = reserve_.voix(i);
            if (v.piste() == piste_ && v.etat() == Voix::Etat::jouee && v.note() == e.note)
                ordonner({e.quand, Quoi::relacher, static_cast<std::uint8_t>(i), {}, 0});
        }
        return;
    }
    const bool derniere = nb_tenues_ > 0 && tenues_[nb_tenues_ - 1] == e.note;
    for (int i = 0; i < nb_tenues_; i++)
        if (tenues_[i] == e.note) {
            std::copy(tenues_ + i + 1, tenues_ + nb_tenues_, tenues_ + i);
            nb_tenues_--;
            break;
        }
    if (!derniere) return;
    if (nb_tenues_ > 0) {
        // Une note plus ancienne est encore tenue : la voix y revient, sans repartir.
        DebutNote note;
        note.note = tenues_[nb_tenues_ - 1];
        note.liee = true;
        ordonner({e.quand, Quoi::changer, static_cast<std::uint8_t>(voix_mono_), note, 0});
    } else {
        ordonner({e.quand, Quoi::relacher, static_cast<std::uint8_t>(voix_mono_), {}, 0});
    }
}

bool Synthe::au_repos() const noexcept [[clang::nonblocking]] { return nb_ordres_ == 0 && queue_ <= 0 && reserve_.prises(piste_) == 0; }

const double* const* Synthe::sources() const noexcept [[clang::nonblocking]] {
    if (derniere_ < 0 || reserve_.voix(derniere_).piste() != piste_ || !reserve_.voix(derniere_).sonne()) return nullptr;
    return reserve_.voix(derniere_).sources();
}

const double* Synthe::hauteur() const noexcept [[clang::nonblocking]] {
    if (derniere_ < 0 || reserve_.voix(derniere_).piste() != piste_ || !reserve_.voix(derniere_).sonne()) return nullptr;
    return reserve_.voix(derniere_).hauteur();
}

void Synthe::rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] {
    if (etages_ != nullptr) *etages_ = {};
    // Les ordres dont c'est l'instant, dans l'ordre où ils sont venus.
    prises_a_l_instant_ = 0;        // un autre tour viendra
    a_joue_a_l_instant_ = false;
    int faits = 0;
    while (faits < nb_ordres_ && ordres_[faits].quand <= static_cast<std::uint32_t>(lot.debut)) {
        const Ordre& o = ordres_[faits++];
        Voix& v = reserve_.voix(o.voix);
        if (v.piste() != piste_) continue;      // prise depuis par une autre piste
        if (o.quoi == Quoi::attaquer) v.attaquer(o.note, o.glisse_de);
        else if (o.quoi == Quoi::changer) v.changer_note(o.note.note);
        else v.relacher();
    }
    if (faits > 0) {
        std::copy(ordres_ + faits, ordres_ + nb_ordres_, ordres_);
        nb_ordres_ -= faits;
    }
    std::fill_n(g_.data(), lot.nh, 0.0);
    std::fill_n(d_.data(), lot.nh, 0.0);
    bool son = false;
    mixage::SommeDesVoix* const somme = niveaux_ != nullptr ? &somme_ : nullptr;
    if (somme != nullptr) somme->vider(lot.nh);
    for (int i = 0; i < VOIX; i++) {
        Voix& v = reserve_.voix(i);
        if (v.piste() != piste_ || v.etat() == Voix::Etat::libre) continue;
        v.rendre(lot, plan_, fils_, g_.data(), d_.data(), i == derniere_ ? etages_ : nullptr, somme);
        son = true;
    }
    if (somme != nullptr) somme->mesurer(*niveaux_, lot.nh);
    // Après la dernière voix, le filtre de retour finit toute sa queue. Arrêté à son retard, il n'en avait rendu que
    // la moitié : la fin attendait dans le filtre, et sortait avec la note suivante, même muette.
    if (son) queue_ = descente_->queue() + LOT_MAX;
    else if (queue_ > 0) queue_ -= lot.n;
    else {
        std::fill_n(sortie.gauche, lot.n, 0.0);
        std::fill_n(sortie.droite, lot.n, 0.0);
        return;
    }
    descente_->passer(g_.data(), d_.data(), lot.n, sortie.gauche, sortie.droite);
}

void Synthe::taire() noexcept [[clang::nonblocking]] {
    for (int i = 0; i < VOIX; i++)
        if (Voix& v = reserve_.voix(i); v.piste() == piste_) v.liberer();
    descente_->vider();
    nb_ordres_ = nb_tenues_ = 0;
    voix_mono_ = derniere_ = -1;
    queue_ = 0;
}

void Synthe::repartir() noexcept [[clang::nonblocking]] {
    for (int i = 0; i < VOIX; i++) {
        Voix& v = reserve_.voix(i);
        if (v.piste() == piste_ && v.etat() != Voix::Etat::libre && v.sonne()) v.repartir();
    }
    descente_->vider();
}

}  // namespace atelier::voix
