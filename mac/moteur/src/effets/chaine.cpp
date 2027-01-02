// TakoTakt Atelier : la chaîne d'effets d'une tranche (voir chaine.h).
#include "effets/chaine.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <string>

#include "effets/plugin.h"
#include "mixage/fondu.h"

namespace atelier::effets {

namespace {
constexpr double SILENCE_MAX_S = 3600;
// Sous ce niveau (−140 dB), rien ne passe : un effet peut arriver d'un coup.
constexpr double SILENCE = 1e-7;
// Au-dessus (120 dB), ce n'est plus du son : le garde-fou l'ôte de la ligne.
constexpr double DEMESURE = 1e6;
}

namespace {

// Le « n » du réglage « melange » du module de cette sorte, ou −1.
int melange_de(std::uint8_t sorte) noexcept [[clang::nonblocking]] {
    for (int n = 0; n < ports::PAR_EFFET; n++) {
        const reg::Reglage* r = reg::trouver(static_cast<std::uint16_t>(sorte * 256 + n));
        if (r == nullptr) continue;
        const char* point = r->id;
        while (*point != 0 && *point != '.') point++;
        if (std::strcmp(point, ".melange") == 0) return n;
    }
    return -1;
}

}  // namespace

Emplacement::Emplacement()
    : figes_(static_cast<std::size_t>(ports::PAR_EMPLACEMENT) * LOT_MAX, 0.0),
      vue_figee_(static_cast<std::size_t>(ports::PAR_EMPLACEMENT)),
      // calloc : le système ne donne la mémoire, à zéro, que là où l'on écrit.
      ligne_g_(static_cast<double*>(std::calloc(RETARD_PLUGIN, sizeof(double)))),
      ligne_d_(static_cast<double*>(std::calloc(RETARD_PLUGIN, sizeof(double)))) {
    for (int n = 0; n < ports::PAR_EMPLACEMENT; n++) vue_figee_[static_cast<std::size_t>(n)] = &figes_[static_cast<std::size_t>(n) * LOT_MAX];
}

void Emplacement::preparer(const Contexte& ctx) {
    pas_fondu_ = 1.0 / (FONDU_S * ctx.frequence);
    fondu_ = static_cast<int>(std::ceil(FONDU_S * ctx.frequence));
    // La ligne est vide, comme ce qui a précédé : le silence.
    entree_ = 1;
    sourd_ = 0;
    for (double* ligne : {ligne_g_.get(), ligne_d_.get()}) std::fill_n(ligne, longueur_, 0.0);
    gardees_ = longueur_;
    if (attente_ != nullptr) attente_->preparer(ctx);
    if (effet_ != nullptr) {
        effet_->preparer(ctx);
        retard_ = plugin_ != nullptr ? retard_du_plugin() : std::clamp(effet_->retard(), 0, RETARD_MAX - LOT_MAX);
        rallonger(retard_);
    }
}

void Emplacement::poser(Effet* effet, std::uint8_t sorte) noexcept [[clang::nonblocking]] {
    // Un effet attendait déjà : il n'aura pas joué.
    jeter(attente_);
    attente_ = effet;
    sorte_attente_ = sorte;
    attend_ = true;
    // Rien à éteindre : ni effet, ni son de lui (il n'a pas encore joué, ou il est coupé). Le nouveau prend la
    // place tout de suite. Éteindre un effet qui n'a jamais joué lui donnerait des réglages figés tous nuls : il
    // en sortirait des « pas un nombre », que les effets d'après garderaient pour toujours. Le retard change
    // encore : il attend que ce soit fait.
    if ((effet_ == nullptr || presence_ <= 0) && retard_pose()) installer();
}

void Emplacement::installer() noexcept [[clang::nonblocking]] {
    jeter(effet_);
    effet_ = attente_;
    sorte_ = sorte_attente_;
    attente_ = nullptr;
    attend_ = false;
    actif_ = 1;
    p_melange_ = effet_ != nullptr ? melange_de(sorte_) : -1;
    plugin_ = effet_ != nullptr && sorte_ == reg::code_module::plugin ? static_cast<EffetPlugin*>(effet_) : nullptr;
    // Un changement de retard qui n'a pas commencé : on entend encore celui d'avant.
    if (glisse_ >= 1) retard_avant_ = retard_;
    retard_ = plugin_ != nullptr ? retard_du_plugin() : (effet_ != nullptr ? std::clamp(effet_->retard(), 0, RETARD_MAX - LOT_MAX) : 0);
    rallonger(retard_);
    glisse_ = retard_ == retard_avant_ ? 1 : 0;
    arriver();
    silence_vu_ = silence_s();
}

void Emplacement::tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]] {
    // Celui d'avant s'éteint encore, avec les siennes : c'est au suivant qu'on parle.
    EffetPlugin* qui = !attend_ ? plugin_ : (attente_ != nullptr && sorte_attente_ == reg::code_module::plugin ? static_cast<EffetPlugin*>(attente_) : nullptr);
    if (qui != nullptr) qui->tenir(p, avant);
}

int Emplacement::retard_du_plugin() const noexcept [[clang::nonblocking]] { return std::clamp(plugin_->retard(), 0, RETARD_PLUGIN - LOT_MAX); }

void Emplacement::rallonger(int retard) noexcept [[clang::nonblocking]] {
    if (retard + LOT_MAX <= longueur_) return;
    // Les trames qui tournaient dans la courte finissent la longue : elles y restent à la même distance de la prochaine.
    const auto courte = static_cast<std::size_t>(longueur_), ecrit = static_cast<std::size_t>(ecrit_);
    for (double* ligne : {ligne_g_.get(), ligne_d_.get()}) std::copy(ligne + ecrit, ligne + courte, ligne + RETARD_PLUGIN - courte + ecrit);
    longueur_ = RETARD_PLUGIN;
    // Rien ne sonnait dans la courte, la suite de la longue n'a jamais servi : tout est du silence, et le plugin posé dans un
    // morceau qui s'ouvre est là dès sa première note.
    const auto muette = [courte](const double* ligne) { return std::all_of(ligne, ligne + courte, [](double v) { return std::fabs(v) <= SILENCE; }); };
    if (gardees_ == static_cast<int>(courte) && muette(ligne_g_.get()) && muette(ligne_d_.get())) gardees_ = longueur_;
}

// Le plugin est arrivé, il a changé, ou son retard : l'effet repart de rien, et le son d'entrée va à son nouveau retard.
void Emplacement::suivre_le_plugin() noexcept [[clang::nonblocking]] {
    if (plugin_->a_change()) dort_ = true;
    const int r = retard_du_plugin();
    if (r == retard_ || !retard_pose()) return;
    rallonger(r);
    if (glisse_ >= 1) retard_avant_ = retard_;
    retard_ = r;
    // Sur du silence, il n'y a rien à faire glisser. Sinon, en S : l'emplacement a pu être posé, lui, sur du silence.
    const bool muet = sur_du_silence();
    droit_ = droit_ && muet;
    glisse_ = retard_ == retard_avant_ || muet ? 1 : 0;
}

// L'effet en place part de rien : il vient d'être posé, ou il était coupé.
void Emplacement::arriver() noexcept [[clang::nonblocking]] {
    if (effet_ != nullptr) effet_->vider();
    dort_ = false;
    presence_ = 0;
    droit_ = sur_du_silence();
    entree_ = droit_ ? 1 : 0;
    sourd_ = droit_ ? 0 : retard_ + fondu_;
}

// Rien n'est passé ici depuis assez longtemps pour que l'effet, vidé, soit déjà ce qu'il serait s'il avait
// toujours été là.
bool Emplacement::sur_du_silence() const noexcept [[clang::nonblocking]] {
    const int n = std::min(retard_ + fondu_, longueur_);
    if (gardees_ < n) return false;
    for (int i = 1; i <= n; i++) {
        const auto ou = static_cast<std::size_t>((ecrit_ - i) & (longueur_ - 1));
        if (std::fabs(ligne_g_[ou]) > SILENCE || std::fabs(ligne_d_[ou]) > SILENCE) return false;
    }
    return true;
}

void Emplacement::assainir() noexcept [[clang::nonblocking]] {
    if (vide()) return;
    for (double* ligne : {ligne_g_.get(), ligne_d_.get()})
        for (int i = 0; i < longueur_; i++)
            if (!(std::fabs(ligne[i]) < DEMESURE)) ligne[i] = 0;
    arriver();
}

Effet* Emplacement::retire() noexcept [[clang::nonblocking]] {
    return nb_retires_ > 0 ? retires_[--nb_retires_] : nullptr;
}

void Emplacement::traiter(const Lot& lot, int premier_port, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const int n = lot.n;
    const double* const* r = lot.r + premier_port;
    // L'effet retiré : le son d'entrée finit de revenir de son retard à zéro.
    if (effet_ == nullptr && glisse_ >= 1 && !attend_) return;
    if (plugin_ != nullptr && !attend_) suivre_le_plugin();

    // Le son d'entrée, gardé le temps du retard de l'effet.
    double sec_g[LOT_MAX], sec_d[LOT_MAX];
    const int masque = longueur_ - 1;
    // Il ne va à son nouveau retard qu'une fois la ligne remplie jusque-là.
    const bool remplie = gardees_ >= std::max(retard_, retard_avant_);
    for (int i = 0; i < n; i++) {
        ligne_g_[static_cast<std::size_t>(ecrit_)] = gauche[i];
        ligne_d_[static_cast<std::size_t>(ecrit_)] = droite[i];
        const auto ou = static_cast<std::size_t>((ecrit_ - retard_) & masque);
        sec_g[i] = ligne_g_[ou];
        sec_d[i] = ligne_d_[ou];
        if (glisse_ < 1) {
            if (remplie) glisse_ = std::min(1.0, glisse_ + pas_fondu_);
            const double part = droit_ ? glisse_ : mixage::doux(glisse_);
            const auto avant = static_cast<std::size_t>((ecrit_ - retard_avant_) & masque);
            sec_g[i] = ligne_g_[avant] + part * (sec_g[i] - ligne_g_[avant]);
            sec_d[i] = ligne_d_[avant] + part * (sec_d[i] - ligne_d_[avant]);
        }
        ecrit_ = (ecrit_ + 1) & masque;
    }
    gardees_ = std::min(gardees_ + n, longueur_);
    if (effet_ == nullptr) {
        std::memcpy(gauche, sec_g, static_cast<std::size_t>(n) * sizeof(double));
        std::memcpy(droite, sec_d, static_cast<std::size_t>(n) * sizeof(double));
        if (attend_ && retard_pose()) installer();
        return;
    }
    const double* actif = r[ports::ACTIF];
    const bool part = attend_;
    // Il s'en va sans qu'on l'entende (posé coupé, ou pas encore arrivé) : rien à éteindre, et peut-être aucun
    // réglage figé. On n'attend que le retard.
    if (part && presence_ <= 0) {
        std::memcpy(gauche, sec_g, static_cast<std::size_t>(n) * sizeof(double));
        std::memcpy(droite, sec_d, static_cast<std::size_t>(n) * sizeof(double));
        if (retard_pose()) installer();
        return;
    }
    // Un plugin qui n'est pas là, ou qu'on a écarté : comme un effet coupé.
    const bool passe = plugin_ != nullptr && plugin_->passe();
    // Tant que l'effet n'est pas encore là, sa coupure se prend telle quelle : posé coupé, il n'arrive pas.
    if (presence_ <= 0 && !part) actif_ = actif[0] >= 0.5 && !passe ? 1 : 0;
    const bool endormi = !part && ((actif[0] < 0.5 && actif[n - 1] < 0.5) || passe) && actif_ <= 0;
    if (endormi) {
        // Coupé : il ne calcule plus. Sa mémoire sera vidée quand il reviendra.
        std::memcpy(gauche, sec_g, static_cast<std::size_t>(n) * sizeof(double));
        std::memcpy(droite, sec_d, static_cast<std::size_t>(n) * sizeof(double));
        presence_ = 0;
        dort_ = true;
        if (plugin_ != nullptr) plugin_->s_endormir();
        return;
    }
    // Il revient : il part de rien, comme un effet qu'on pose.
    if (dort_ && !part) arriver();

    Lot le = lot;
    le.r = part ? vue_figee_.data() : r;
    if (!part) {
        // Ce que l'effet lira s'il doit s'éteindre au lot suivant : la dernière valeur de chaque réglage. Elles ne
        // s'étalent sur un lot entier qu'à ce moment-là (S41 : le faire à chaque lot, pour quarante réglages,
        // coûtait 4 % de la charge d'un morceau plein d'effets).
        for (int k = 0; k < ports::PAR_EMPLACEMENT; k++) derniers_[k] = r[k][n - 1];
        figes_a_jour_ = false;
    } else if (!figes_a_jour_) {
        for (int k = 0; k < ports::PAR_EMPLACEMENT; k++) std::fill_n(&figes_[static_cast<std::size_t>(k) * LOT_MAX], LOT_MAX, derniers_[k]);
        figes_a_jour_ = true;
    }
    if (entree_ < 1)
        for (int i = 0; i < n; i++) {
            entree_ = std::min(1.0, entree_ + pas_fondu_);
            gauche[i] *= mixage::doux(entree_);
            droite[i] *= mixage::doux(entree_);
        }
    effet_->traiter(le, gauche, droite);

    const double* melange = p_melange_ >= 0 ? le.r[p_melange_] : nullptr;
    for (int i = 0; i < n; i++) {
        if (part) presence_ = std::max(0.0, presence_ - pas_fondu_);
        else if (sourd_ > 0) sourd_--;
        else presence_ = std::min(1.0, presence_ + pas_fondu_);
        const double veut = part ? actif_ : (actif[i] >= 0.5 && !passe ? 1.0 : 0.0);
        actif_ = actif_ < veut ? std::min(veut, actif_ + pas_fondu_) : std::max(veut, actif_ - pas_fondu_);
        const double m = (melange != nullptr ? 0.01 * melange[i] : 1.0) * (droit_ ? presence_ : mixage::doux(presence_)) * mixage::doux(actif_);
        gauche[i] = sec_g[i] + m * (gauche[i] - sec_g[i]);
        droite[i] = sec_d[i] + m * (droite[i] - sec_d[i]);
    }
    if (presence_ >= 1) droit_ = false;     // arrivé : il partira en S
    if (part && presence_ <= 0 && retard_pose()) installer();
}

Chaine::Chaine() {
    for (int e = 0; e < EMPLACEMENTS; e++) {
        ordre_[e] = &emplacements_[e];
        a_venir_[e] = e;
    }
}

void Chaine::preparer(const Contexte& ctx) {
    pas_ = 1.0 / (FONDU_S * ctx.frequence);
    premier_ = ports::effets(0);
    for (Emplacement& e : emplacements_) e.preparer(ctx);
}

void Chaine::deplacer(int de, int vers) noexcept [[clang::nonblocking]] {
    if (de == vers || de < 0 || vers < 0 || de >= EMPLACEMENTS || vers >= EMPLACEMENTS) return;
    const int sens = de < vers ? 1 : -1;
    for (int e = de; e != vers; e += sens) std::swap(a_venir_[e], a_venir_[e + sens]);
    attend_ = true;
}

void Chaine::echanger(int de, int vers) noexcept [[clang::nonblocking]] {
    if (de < 0 || vers < 0 || de >= EMPLACEMENTS || vers >= EMPLACEMENTS) return;
    const int sens = de < vers ? 1 : -1;
    for (int e = de; e != vers; e += sens) std::swap(ordre_[e], ordre_[e + sens]);
}

bool Chaine::a_deplacer(int& de, int& vers) noexcept [[clang::nonblocking]] {
    if (!pret_) return false;
    for (int r = 0; r < EMPLACEMENTS; r++) {
        if (a_venir_[r] == r) continue;
        // Les rangs d'avant « r » sont déjà les bons : celui qu'il attend vient de plus loin, ceux d'entre les deux se poussent.
        de = a_venir_[r];
        vers = r;
        echanger(de, vers);
        for (int& a : a_venir_)
            if (a >= vers && a < de) a++;
        a_venir_[r] = r;
        return true;
    }
    attend_ = pret_ = false;
    return false;
}

void Chaine::traiter(const Lot& lot, double* gauche, double* droite, mixage::NiveauxDesEffets* niveaux) noexcept [[clang::nonblocking]] {
    // Autour d'un déplacement, le son s'efface à l'entrée de chaque effet, et pas seulement au bout : ce qu'un effet garde
    // (l'avance d'un limiteur, le retard d'un écho) sortirait plus tard avec le saut d'un endroit de la chaîne à l'autre.
    // Muette, elle le reste jusqu'à l'échange, qui se fait à la fin du tour : revenue plus tôt, il tomberait sur du son.
    double gains[LOT_MAX];
    const bool passe = attend_ || niveau_ < 1;
    if (passe) {
        for (int i = 0; i < lot.n; i++) {
            niveau_ = attend_ ? std::max(0.0, niveau_ - pas_) : std::min(1.0, niveau_ + pas_);
            gains[i] = mixage::doux(niveau_);
        }
        pret_ = attend_ && niveau_ <= 0;
    }
    auto effacer = [&]() noexcept [[clang::nonblocking]] {
        for (int i = 0; i < lot.n; i++) {
            gauche[i] *= gains[i];
            droite[i] *= gains[i];
        }
    };
    if (niveaux != nullptr) niveaux->entree.lire(gauche, droite, lot.n);
    for (int e = 0; e < EMPLACEMENTS; e++) {
        if (ordre_[e]->vide()) {
            ordre_[e]->sauter();
            if (niveaux != nullptr) niveaux->effets[e] = e > 0 ? niveaux->effets[e - 1] : niveaux->entree;
            continue;
        }
        if (passe) effacer();
        ordre_[e]->traiter(lot, premier_ + e * ports::PAR_EMPLACEMENT, gauche, droite);
        if (niveaux != nullptr) niveaux->effets[e].lire(gauche, droite, lot.n);
    }
    if (passe) effacer();
}

int Chaine::retard() const noexcept [[clang::nonblocking]] {
    int r = 0;
    for (const Emplacement& e : emplacements_) r += e.retard();
    return r;
}

double Chaine::silence_s() const noexcept [[clang::nonblocking]] {
    double s = 0;
    for (const Emplacement& e : emplacements_) s += e.silence_s();
    // Un effet qui ne finit jamais (des Grains gelés) le dit par un temps immense : une heure en tient lieu,
    // et se compte encore en trames.
    return std::min(s, SILENCE_MAX_S);
}

bool Chaine::silence_grandi() noexcept [[clang::nonblocking]] {
    bool grandi = false;
    for (Emplacement& e : emplacements_) grandi = e.silence_grandi() || grandi;
    return grandi;
}

bool Chaine::vide() const noexcept [[clang::nonblocking]] {
    for (const Emplacement& e : emplacements_)
        if (!e.vide()) return false;
    return niveau_ >= 1 && !attend_;
}

}  // namespace atelier::effets
