// TakoTakt Atelier : l'onde d'une frappe d'un fût, pour l'œil (voir ondes.h).
#include "batterie/ondes.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <iterator>
#include <mutex>
#include <thread>
#include <utility>
#include <vector>

#include <fcntl.h>
#include <pthread.h>
#include <unistd.h>

#include "batterie/batterie.h"
#include "batterie/modeles.h"
#include "batterie/son_ds.h"
#include "registre_gen.h"

namespace atelier::batterie {

namespace {

namespace id = reg::id;

constexpr double FREQUENCE = 48000;
constexpr double PLUS_BAS_DE_60 = 0.001;
// Assez pour ne rien perdre : au-delà, l'app est morte ou folle, et les plus vieilles s'en vont.
constexpr std::size_t FILE_MAX = 4096;

class Lus {
public:
    explicit Lus(const std::vector<msg::Valeur>& valeurs) {
        for (const msg::Valeur& v : valeurs)
            if (const reg::Reglage* r = reg::trouver(v.id); r != nullptr && std::isfinite(v.valeur)) poser(v.id, reg::borner(*r, v.valeur));
    }
    void poser(std::uint16_t quoi, double valeur) {
        for (Valeur& x : v_)
            if (x.id == quoi) {
                x.valeur = valeur;
                return;
            }
        v_.push_back({quoi, valeur});
    }
    double lire(std::uint16_t quoi) const {
        for (const Valeur& x : v_)
            if (x.id == quoi) return x.valeur;
        return reg::trouver(quoi)->defaut;
    }
    bool oui(std::uint16_t quoi) const { return lire(quoi) >= 0.5; }
    const Valeurs& tous() const { return v_; }

private:
    Valeurs v_;
};

// Ce que ces réglages disent de la durée du son ; ce qui l'allonge encore (une saturation) se voit au rendu.
double secondes_prevues(int fut, const Lus& r, bool tel_quel, const Echantillon* echantillon) {
    // Les huit molettes ne font rien à un son de la DS joué tel quel.
    if (tel_quel) return secondes_ds(famille_de(fut), son_ds_de(famille_de(fut), static_cast<int>(r.lire(id::fut_modele))), static_cast<int>(r.lire(id::fut_ds_declin))) + 0.05;
    const double huit = r.lire(id::fut_huit_declin);
    double ms = 5;
    if (r.oui(id::fut_echantillon_actif)) {
        if (echantillon != nullptr) ms = std::max(ms, 1000 * echantillon->n / echantillon->frequence * std::exp2(-r.lire(id::fut_huit_accord) / 12));
    } else if (r.oui(id::fut_corps_actif)) ms = std::max(ms, r.lire(id::fut_corps_declin) * std::max(1.0, r.lire(id::fut_corps_second_declin) / 100) * huit);
    if (r.oui(id::fut_claque_actif)) ms = std::max(ms, r.lire(id::fut_claque_retard) + r.lire(id::fut_claque_duree) * std::sqrt(huit));
    if (r.oui(id::fut_bruit_actif))
        ms = std::max(ms, r.lire(id::fut_bruit_attaque) + r.lire(id::fut_bruit_declin) * huit + (r.lire(id::fut_bruit_eclats) - 1) * r.lire(id::fut_bruit_ecart));
    return ms / 1000 * 1.1 + 0.02;
}

double crete_de(const SonSeul& s) {
    double c = 0;
    for (std::size_t i = 0; i < s.g.size(); i++) c = std::max({c, std::fabs(s.g[i]), std::fabs(s.d[i])});
    return c;
}

// La dernière trame au-dessus de −60 dB sous la crête, et une de plus.
std::size_t trames_entendues(const SonSeul& s, double crete) {
    std::size_t n = s.g.size();
    const double bas = crete * PLUS_BAS_DE_60;
    while (n > 0 && std::fabs(s.g[n - 1]) <= bas && std::fabs(s.d[n - 1]) <= bas) n--;
    return n;
}

}  // namespace

msg::FutOnde onde_du_fut(const msg::FutOndeLire& demande, const Echantillon* echantillon) {
    msg::FutOnde o;
    o.jeton = demande.jeton;
    o.cle = demande.cle;
    const int colonnes = std::clamp<int>(demande.colonnes, 1, COLONNES_MAX);
    const double voulue = std::isfinite(demande.duree) ? std::clamp(static_cast<double>(demande.duree) / 1000, 0.0, ONDE_MAX_S) : 0;
    if (demande.fut >= FUTS || demande.velocite == 0) {
        o.couverte = static_cast<float>(voulue * 1000);
        o.colonnes.octets.assign(static_cast<std::size_t>(2 * colonnes), 0);
        return o;
    }
    const int fut = demande.fut;
    Lus r(demande.reglages);
    const auto modele = static_cast<int>(r.lire(id::fut_modele));
    const bool tel_quel = est_de_la_ds(modele) && !r.oui(id::fut_couches) && !r.oui(id::fut_echantillon_actif);

    // Une couche seule : les autres éteintes, la couleur et tout ce qui suit gardés. Un son de la DS tel quel n'en a pas :
    // il est tout entier son corps.
    const int couche = demande.couche;
    const bool muette = tel_quel && couche >= 2;
    if (couche != 0 && !tel_quel) {
        if (couche != 1) {
            r.poser(id::fut_corps_actif, 0);
            r.poser(id::fut_echantillon_actif, 0);
        }
        if (couche != 2) r.poser(id::fut_claque_actif, 0);
        if (couche != 3) r.poser(id::fut_bruit_actif, 0);
    }

    SonSeul s;
    double crete = 0;
    std::size_t entendues = 0;
    if (!muette) {
        // La prévision suffit presque toujours ; un son qui dure encore à sa fin se refait plus long.
        for (double secondes = std::min(secondes_prevues(fut, r, tel_quel, echantillon), ONDE_MAX_S);; secondes = std::min(2 * secondes, ONDE_MAX_S)) {
            s = rendre_seul(fut, r.tous(), secondes, std::min<int>(demande.velocite, 127) / 127.0, FREQUENCE, echantillon);
            crete = crete_de(s);
            entendues = trames_entendues(s, crete);
            if (secondes >= ONDE_MAX_S || static_cast<double>(entendues) < 0.97 * static_cast<double>(s.g.size())) break;
        }
    }
    double somme = 0;
    for (std::size_t i = 0; i < s.g.size(); i++) somme += 0.5 * (s.g[i] * s.g[i] + s.d[i] * s.d[i]);

    // Au moins une trame par colonne, et jamais une durée nulle.
    const double couverte = voulue > 0 ? voulue : std::max(static_cast<double>(entendues), static_cast<double>(colonnes)) / FREQUENCE;
    o.couverte = static_cast<float>(couverte * 1000);
    o.duree = static_cast<float>(static_cast<double>(entendues) * 1000 / FREQUENCE);
    o.crete = static_cast<float>(crete);
    o.energie = static_cast<float>(somme / FREQUENCE);
    if (muette || couche >= 2) o.hauteur = 0;
    else if (tel_quel) o.hauteur = famille_de(fut) == 2 ? 0 : static_cast<float>(hertz_ds(famille_de(fut), modele, static_cast<int>(r.lire(id::fut_ds_accord))));
    else if (r.oui(id::fut_corps_actif) && r.lire(id::fut_corps_niveau) > 0 && !r.oui(id::fut_echantillon_actif)) o.hauteur = static_cast<float>(r.lire(id::fut_corps_accord) * std::exp2(r.lire(id::fut_huit_accord) / 12));

    o.colonnes.octets.reserve(static_cast<std::size_t>(2 * colonnes));
    const double pas = couverte * FREQUENCE / colonnes, echelle = crete > 0 ? 127 / crete : 0;
    const std::size_t n = s.g.size();
    for (int c = 0; c < colonnes; c++) {
        const auto de = static_cast<std::size_t>(c * pas), a = std::max(static_cast<std::size_t>((c + 1) * pas), de + 1);
        double bas = 0, haut = 0;
        if (de < n) {
            bas = std::min(s.g[de], s.d[de]);
            haut = std::max(s.g[de], s.d[de]);
        }
        for (std::size_t i = de; i < std::min(a, n); i++) {
            bas = std::min({bas, s.g[i], s.d[i]});
            haut = std::max({haut, s.g[i], s.d[i]});
        }
        for (const double v : {bas, haut}) o.colonnes.octets.push_back(static_cast<std::uint8_t>(static_cast<std::int8_t>(std::lround(std::clamp(v * echelle, -127.0, 127.0)))));
    }
    return o;
}

// ---- Le fil.

Ondes::~Ondes() {
    {
        const std::lock_guard garde(verrou_);
        fini_ = true;
    }
    a_faire_.notify_one();
    if (fil_.joinable()) fil_.join();
    for (const int fd : tuyau_)
        if (fd >= 0) close(fd);
}

void Ondes::demander(msg::FutOndeLire demande, std::shared_ptr<const Echantillon> echantillon) {
    if (!fil_.joinable()) {
        if (pipe(tuyau_) == 0)
            for (const int fd : tuyau_) {
                fcntl(fd, F_SETFL, O_NONBLOCK);
                fcntl(fd, F_SETFD, FD_CLOEXEC);
            }
        else tuyau_[0] = tuyau_[1] = -1;
        fil_ = std::thread([this] { tourner(); });
    }
    {
        const std::lock_guard garde(verrou_);
        const auto meme = std::find_if(attendent_.begin(), attendent_.end(), [&](const Demande& d) { return d.quoi.cle == demande.cle; });
        if (meme != attendent_.end()) {
            *meme = {std::move(demande), std::move(echantillon)};
            remplacees_++;
        } else {
            if (attendent_.size() >= FILE_MAX) attendent_.pop_front();
            attendent_.push_back({std::move(demande), std::move(echantillon)});
        }
    }
    a_faire_.notify_one();
}

std::vector<msg::FutOnde> Ondes::prendre() {
    // Le tuyau d'abord : une onde rangée après réveillera de nouveau.
    char jete[64];
    if (tuyau_[0] >= 0)
        while (read(tuyau_[0], jete, sizeof jete) > 0) {}
    const std::lock_guard garde(verrou_);
    return std::exchange(pretes_, {});
}

std::size_t Ondes::calculees() const {
    const std::lock_guard garde(verrou_);
    return calculees_;
}
std::size_t Ondes::remplacees() const {
    const std::lock_guard garde(verrou_);
    return remplacees_;
}

void Ondes::tourner() {
    pthread_setname_np("ondes des futs");
    // Sous le fil des ordres et loin sous celui du son : rien de ce qui s'entend ne l'attend.
    pthread_set_qos_class_self_np(QOS_CLASS_UTILITY, 0);
    std::unique_lock l(verrou_);
    for (;;) {
        a_faire_.wait(l, [this] { return fini_ || !attendent_.empty(); });
        if (fini_) return;
        const Demande d = std::move(attendent_.front());
        attendent_.pop_front();
        l.unlock();
        msg::FutOnde o = onde_du_fut(d.quoi, d.echantillon.get());
        l.lock();
        calculees_++;
        pretes_.push_back(std::move(o));
        const char un = 1;
        // Le tuyau plein, on est déjà réveillé.
        if (tuyau_[1] >= 0) [[maybe_unused]] const ssize_t n = write(tuyau_[1], &un, 1);
    }
}

}  // namespace atelier::batterie
