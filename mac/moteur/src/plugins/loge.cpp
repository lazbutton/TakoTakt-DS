// TakoTakt Atelier : la loge d'un plugin (voir loge.h).
#include "plugins/loge.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <thread>
#include <utility>

#include "plugins/plugin.h"
#include "plugins/temoin.h"

namespace atelier::plugins {

namespace {

// Le fondu d'un emplacement fait 5 ms (effets/chaine.h), et le fil du son peut n'y venir qu'au bloc suivant de la carte. S'il
// n'y vient plus (la carte est fermée, rien ne sonne sur cette tranche), on ne l'attend pas davantage.
constexpr std::chrono::milliseconds SANS_NOUVELLES(100);
// Un bloc prend une milliseconde, et une grande carte en demande quarante d'un coup : au-delà, plus rien ne passe ici.
constexpr std::chrono::milliseconds SOMMEIL(50);
// À la troisième faute, il ne revient plus.
constexpr int FAUTES_MAX = 3;
// Un bloc prend une milliseconde. Le Mac qui se réveille au milieu de l'un d'eux compte des heures, mais pas des rondes.
constexpr std::chrono::seconds FIGE(4);
constexpr int RONDES_FIGEES = 40;

thread_local std::vector<std::weak_ptr<Loge>> neuves;

}  // namespace

Loge::Loge() = default;
Loge::~Loge() = default;

std::shared_ptr<Loge> Loge::neuve() {
    auto l = std::make_shared<Loge>();
    // Celles que personne n'est venu prendre (un essai, un effet refusé) ne s'entassent pas.
    std::erase_if(neuves, [](const std::weak_ptr<Loge>& w) { return w.expired(); });
    neuves.push_back(l);
    return l;
}

std::vector<std::shared_ptr<Loge>> Loge::prendre_les_neuves() {
    std::vector<std::shared_ptr<Loge>> la;
    for (const std::weak_ptr<Loge>& w : neuves)
        if (auto l = w.lock()) la.push_back(std::move(l));
    neuves.clear();
    return la;
}

Loge::Fermee::Fermee(Loge& l) : l_(l) {
    for (int personne = PERSONNE; !l_.porte_.compare_exchange_weak(personne, LES_ORDRES, std::memory_order_acquire); personne = PERSONNE)
        std::this_thread::sleep_for(std::chrono::microseconds(50));
}

void Loge::s_effacer() {
    if (!ouverte_.exchange(false)) return;
    using std::chrono::steady_clock;
    std::uint32_t vus = blocs_.load();
    for (auto depuis = steady_clock::now(); !endormie_ && steady_clock::now() - depuis < SANS_NOUVELLES;) {
        std::this_thread::sleep_for(std::chrono::microseconds(500));
        if (const std::uint32_t ici = blocs_.load(); ici != vus) {
            vus = ici;
            depuis = steady_clock::now();
        }
    }
}

void Loge::ranger() {
    const bool la = plugin_ != nullptr;
    retard_ = la ? TRAMES + plugin_->latence() : 0;
    silence_s_ = la ? plugin_->queue_s() : 0;
    malade_ = false;
    vague_++;
}

void Loge::preparer(const Contexte& ctx) {
    const bool pareil = frequence_ == ctx.frequence && hors_ligne_ == ctx.hors_ligne;
    frequence_ = ctx.frequence;
    hors_ligne_ = ctx.hors_ligne;
    if (plugin_ == nullptr || pareil) return;
    ouverte_ = false;           // rien ne joue : c'est la carte qui change de fréquence
    {
        const Fermee f(*this);
        plugin_->preparer(frequence_, hors_ligne_);
        ranger();
    }
    rouvrir();
}

void Loge::installer(std::unique_ptr<Plugin> p) {
    s_effacer();
    {
        const Fermee f(*this);
        std::swap(plugin_, p);
        ecarte_ = false;
        fautes_ = 0;
        ranger();
    }
    rouvrir();
    // Celui d'avant finit ici, la porte ouverte : son départ peut être long.
    p.reset();
}

void Loge::porter_les_gestes() {
    if (plugin_ == nullptr || !plugin_->gestes_en_attente()) return;
    // Quand il joue, le fil du son les porte à son bloc suivant, et le finit. Lui fermer la porte ferait manquer ce bloc.
    using std::chrono::steady_clock;
    for (const auto depuis = steady_clock::now(); (plugin_->gestes_en_attente() || porte_.load() == LE_SON) && steady_clock::now() - depuis < SANS_NOUVELLES;)
        std::this_thread::sleep_for(std::chrono::microseconds(200));
    if (!plugin_->gestes_en_attente()) return;
    // Rien ne joue : personne d'autre ne les portera.
    const Fermee f(*this);
    plugin_->prendre_les_gestes();
}

bool Loge::dort() {
    const auto ici = std::chrono::steady_clock::now();
    if (const std::uint32_t blocs = blocs_.load(); blocs != blocs_comptes_) {
        blocs_comptes_ = blocs;
        dernier_bloc_ = ici;
    }
    return ici - dernier_bloc_ > SOMMEIL;
}

void Loge::porter_les_places(std::uint8_t menees) {
    if (plugin_ == nullptr || plugin_->bases_portees(menees) || !dort()) return;
    const Fermee f(*this);
    plugin_->prendre_les_gestes();
}

void Loge::accorder(std::uint8_t menees) {
    if (plugin_ == nullptr || !plugin_->tient()) return;
    using std::chrono::steady_clock;
    for (const auto depuis = steady_clock::now(); !plugin_->bases_portees(menees) && !dort() && steady_clock::now() - depuis < SANS_NOUVELLES;)
        std::this_thread::sleep_for(std::chrono::microseconds(200));
    porter_les_places(0);
    plugin_->montrer_les_bases(menees);
}

void Loge::veiller(bool tourne) {
    if (tourne || porte_.load() != LE_SON) {
        rondes_figees_ = 0;
        return;
    }
    if (rondes_figees_++ == 0) fige_depuis_ = std::chrono::steady_clock::now();
    if (rondes_figees_ < RONDES_FIGEES || std::chrono::steady_clock::now() - fige_depuis_ < FIGE) return;
    temoin::designer(plugin_->lequel().id);
    std::fprintf(stderr, "atelier-moteur : le fil du son est figé dans un plugin (%s) ; le moteur s'arrête, pour repartir sans lui\n", plugin_->lequel().nom.c_str());
    std::abort();
}

bool Loge::ronde() {
    if (plugin_ == nullptr) return false;
    const int avant = retard();
    const std::uint32_t blocs = blocs_.load();
    const bool tourne = blocs != blocs_vus_;
    veiller(tourne);
    dort();                     // l'heure du dernier bloc se note ici, à chaque ronde
    plugin_->montrer();
    bool neuf = false;
    const bool malade = malade_ && !ecarte_;
    if (malade) neuf = ecarte_ = ++fautes_ >= FAUTES_MAX;
    if (plugin_->demande_a_repartir() || (malade && !ecarte_)) {
        s_effacer();
        {
            const Fermee f(*this);
            plugin_->relancer();
            ranger();
        }
        rouvrir();
    } else if (!tourne && plugin_->gestes_en_attente()) {
        const Fermee f(*this);
        plugin_->prendre_les_gestes();
    }
    blocs_vus_ = blocs;
    return neuf || retard() != avant;
}

bool Loge::bloc(const Contexte& ctx, const double (&entree)[2][TRAMES], double (&sortie)[2][TRAMES], Menes& menes, const Jeu* jeu) noexcept [[clang::nonblocking]] {
    bool bon = false, la = false;
    if (!malade_.load(std::memory_order_relaxed) && entrer()) {
        if (plugin_ != nullptr) {
            la = true;
            bon = plugin_->bloc(ctx, entree, sortie, taites_.load(std::memory_order_acquire) ? nullptr : &menes, jeu);
            if (!bon) {
                // Rien de lui ne sort, et le son d'entrée prend sa place dès la trame suivante.
                malade_.store(true, std::memory_order_relaxed);
                ouverte_.store(false, std::memory_order_release);
            }
        }
        sortir();
    }
    if (!bon) std::memset(&sortie, 0, sizeof sortie);
    endormie_.store(false, std::memory_order_relaxed);
    blocs_.fetch_add(1, std::memory_order_relaxed);
    return la;
}

void Loge::vider() noexcept [[clang::nonblocking]] {
    if (!entrer()) return;
    if (plugin_ != nullptr) plugin_->vider();
    sortir();
}

}  // namespace atelier::plugins
