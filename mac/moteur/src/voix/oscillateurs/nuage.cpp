// TakoTakt Atelier : le son que joue une voix, lu par grains (voir nuage.h).
#include "voix/oscillateurs/nuage.h"

#include <algorithm>
#include <cmath>
#include <cstring>

extern "C" {
#include "grain.h"
}

namespace atelier::voix::osc {

namespace {

constexpr int RACCORD = 2048;                           // échantillons hauts : 5 ms à 384 kHz, comme LectureSample
constexpr double FREQUENCE = static_cast<double>(HORLOGE_BUS) / TOPS_PAR_TRAME;     // celle de grain.c, 32 728,5 Hz

// Les tables du moteur de grains, avant tout fil : la console les demande aussi (synthe_init), de son côté.
const bool PRET = (grain_init(), true);

std::uint8_t octet(double v, double pour_cent = 127) noexcept [[clang::nonblocking]] {
    return static_cast<std::uint8_t>(std::lround(std::clamp(0.01 * v * pour_cent, 0.0, pour_cent)));
}
// Le cran d'une loi de « bas » à cent fois plus : celles de la taille et de la densité.
int cran(double v, double bas) noexcept [[clang::nonblocking]] {
    return static_cast<int>(std::lround(std::clamp(127 * std::log(std::max(v, bas) / bas) / std::log(100.0), 0.0, 127.0)));
}

// Le nuage tel que le lit grain.c : son bloc d'octets, et ce qu'un octet ne dirait qu'à un cran près.
void traduire(const Nuage& r, std::uint8_t* b, grain_entree_t& e) noexcept [[clang::nonblocking]] {
    std::memset(b, 0, GRAIN_OCTETS);
    b[G_LECTURE] = LECTURE_GRAINS;
    const int taille = cran(r.taille, 5);
    b[G_TAILLE] = static_cast<std::uint8_t>(taille);
    e.taille = std::log2(std::max(r.taille, 0.1) / (5 * std::pow(100.0, taille / 127.0)));
    b[G_DENSITE] = static_cast<std::uint8_t>(cran(r.densite, 1));
    // À l'envers, c'est le même nuage sur le son retourné : sa place, sa marche et le sens de ses grains.
    const double sens = r.a_l_envers ? -1 : 1, place = std::clamp(r.a_l_envers ? 100 - r.place : r.place, 0.0, 100.0);
    b[G_PLACE] = octet(place);
    e.place = 0.01 * place - b[G_PLACE] / 127.0;
    const double va = sens * std::clamp(r.vitesse, -200.0, 200.0) / 2;     // un cran : 2 %
    int crans = static_cast<int>(std::lround(va));
    if (crans == 0 && va != 0) crans = va > 0 ? 1 : -1;
    b[G_VITESSE] = static_cast<std::uint8_t>(100 + crans);
    if (crans != 0) e.allure = va / crans;
    b[G_GEL] = r.gel ? 1 : 0;
    b[G_D_PLACE] = octet(r.ecart_place);
    b[G_D_HAUTEUR] = octet(r.ecart_hauteur);
    b[G_D_PAN] = octet(r.ecart_pan);
    b[G_D_NIVEAU] = octet(r.ecart_niveau);
    b[G_FORME] = static_cast<std::uint8_t>(std::clamp(r.forme, 0, NB_FORMES_GRAIN - 1));
    b[G_FENETRE_A] = 127;
    b[G_INTERVALLE] = static_cast<std::uint8_t>(std::clamp(r.intervalle, 0, NB_INTERVALLES - 1));
    b[G_INT_PART] = octet(r.part, 100);
    b[G_ENVERS] = octet(r.a_l_envers ? 100 - r.envers : r.envers, 100);
    b[G_TEMPO] = static_cast<std::uint8_t>(std::clamp(r.tempo, 0, NB_TEMPOS - 1));
    b[G_LFO_PLACE] = b[G_LFO_TAILLE] = b[G_ENV_PLACE] = b[G_VEL_PLACE] = 64;    // la grille de l'Atelier les mène
    b[G_EPAIS] = static_cast<std::uint8_t>(std::clamp(r.couches, 0, 3));
}

}  // namespace

struct LectureNuage::Nuages {
    grain_nuage_t un[UNITES];
};

LectureNuage::LectureNuage() = default;
LectureNuage::~LectureNuage() = default;

void LectureNuage::preparer(double frequence_haute) {
    filtre_ = batterie::rangees_de_lecture();
    if (!n_) n_ = std::make_unique<Nuages>();
    std::memset(static_cast<void*>(n_.get()), 0, sizeof(Nuages));
    par_ = FREQUENCE / frequence_haute;
    trames_ = nullptr;
    raccord_ = 0;
    dernier_[0] = dernier_[1] = 0;
}

void LectureNuage::commencer(const SonDePiste& son, int note, std::uint64_t graine, bool sonnait) noexcept [[clang::nonblocking]] {
    const bool suit = sonnait && trames_ != nullptr;
    son_ = &son;
    trames_ = &son.trames_de(note);
    graine_ = static_cast<std::uint32_t>(graine ^ (graine >> 32));
    lues_ = 0;
    libre_ = 0;
    // Rien avant la note : le filtre n'y lit que du silence.
    std::fill(std::begin(g_), std::end(g_), 0.0F);
    std::fill(std::begin(d_), std::end(d_), 0.0F);
    ici_ = fin_ = filtre_.moitie;
    raccord_ = suit ? -1 : 0;
    if (!suit) dernier_[0] = dernier_[1] = 0;
}

void LectureNuage::un_bloc(const Instant& t) noexcept [[clang::nonblocking]] {
    static_assert(BLOC == 32 && TAMPON >= 256 + BLOC);
    if (fin_ + BLOC > TAMPON) {
        const int garde = std::max(static_cast<int>(ici_) - filtre_.moitie, 0);
        std::copy(g_ + garde, g_ + fin_, g_);
        std::copy(d_ + garde, d_ + fin_, d_);
        fin_ -= garde;
        ici_ -= garde;
    }
    float* const vers_g = g_ + fin_;
    float* const vers_d = d_ + fin_;
    std::fill(vers_g, vers_g + BLOC, 0.0F);
    std::fill(vers_d, vers_d + BLOC, 0.0F);

    std::uint8_t b[GRAIN_OCTETS];
    grain_entree_t e;
    std::memset(static_cast<void*>(&e), 0, sizeof e);
    e.allure = 1;
    traduire(t.nuage, b, e);

    // Ce qu'on garde du son : une fenêtre à la trame près, dont la boucle du fichier est la fin.
    const SonDePiste::Trames& z = *trames_;
    const int n = z.tete + z.boucle;
    int de = static_cast<int>(0.01 * std::clamp(t.nuage.debut, 0.0, 100.0) * n + 0.5), a = static_cast<int>(0.01 * std::clamp(t.nuage.fin, 0.0, 100.0) * n + 0.5);
    if (de > a) std::swap(de, a);
    const int mini = std::min(n, 64);
    if (a - de < mini) de = std::max(std::min(de, n - mini), 0), a = de + mini;
    e.source[0].ech = z.ech + static_cast<std::ptrdiff_t>(de) * son_->canaux;
    e.source[0].canaux = static_cast<std::uint8_t>(son_->canaux);
    e.source[0].trames = static_cast<std::uint32_t>(a - de);
    e.source[0].boucle = t.nuage.boucle && a == n && de <= z.tete ? static_cast<std::uint32_t>(z.boucle) : 0;
    e.source[0].vitesse = son_->frequence / FREQUENCE;

    // Le bloc commence un peu après l'instant : ce que le filtre a d'avance.
    grain_temps_t temps;
    temps.trames = FREQUENCE * 60 / std::max(t.tempo, 1.0) / 4;
    temps.pas = t.pas >= 0 ? t.pas + (fin_ - ici_) / temps.trames : libre_;
    libre_ += BLOC / temps.trames;
    e.temps = &temps;
    // Une boucle du Lab qui sait son tempo : sa marche suit celui du morceau.
    if (t.nuage.suivi_tempo && son_->trames_par_pas > 0) e.allure *= son_->trames_par_pas / temps.trames;
    const int unites = std::clamp(t.unites, 1, UNITES);
    e.max = GRAINS / unites;

    for (int u = 0; u < unites; u++) {
        grain_nuage_t& nuage = n_->un[u];
        const std::uint32_t graine = graine_ + 0x9E3779B9U * static_cast<std::uint32_t>(u);
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfunction-effects"   // grain.c, du C : ni mémoire demandée, ni attente (RealtimeSanitizer le vérifie)
        if (u >= lues_) {
            grain_partir(&nuage, graine);
            if (lues_ > 0) {
                // Une voix de plus en pleine note : là où en est la première.
                nuage.tete.avance[0] = n_->un[0].tete.avance[0];
            }
            cotes_[u][0] = t.gauche[u];
            cotes_[u][1] = t.droite[u];
        }
        // Gelé, grain.c tient ce qui pousse la place ; ici, ce n'est que le reste d'un cran, qui la suit.
        nuage.tete.poussee = e.place;
        e.pas[0] = t.vitesses[u] / par_;
        float g[BLOC], d[BLOC];
        if (t.muet || e.pas[0] <= 0) {
            nuage.nb = 0;
            grain_tete_muette(&nuage.tete, b, &e);
            std::fill(g, g + BLOC, 0.0F);
            std::fill(d, d + BLOC, 0.0F);
        } else {
            grain_bloc(&nuage, b, &e, g, d);
        }
#pragma clang diagnostic pop
        float cg = static_cast<float>(cotes_[u][0] / 32768), cd = static_cast<float>(cotes_[u][1] / 32768);
        const float pg = (static_cast<float>(t.gauche[u] / 32768) - cg) / BLOC, pd = (static_cast<float>(t.droite[u] / 32768) - cd) / BLOC;
        for (int i = 0; i < BLOC; i++) {
            cg += pg;
            cd += pd;
            vers_g[i] += g[i] * cg;
            vers_d[i] += d[i] * cd;
        }
        cotes_[u][0] = t.gauche[u];
        cotes_[u][1] = t.droite[u];
    }
    lues_ = unites;
    fin_ += BLOC;
}

void LectureNuage::sonder(double& gauche, double& droite) noexcept [[clang::nonblocking]] {
    const int moitie = filtre_.moitie, taps = 2 * moitie;
    const int entier = static_cast<int>(ici_);
    const double p = (ici_ - entier) * filtre_.places, pe = std::floor(p);
    const float* a = filtre_.coefficients + static_cast<std::ptrdiff_t>(pe) * taps;
    const auto part = static_cast<float>(p - pe);
    const float* x = g_ + entier - (moitie - 1);
    const float* y = d_ + entier - (moitie - 1);
    float s[8] = {}, r[8] = {};
    for (int j = 0; j < taps; j += 8)
        for (int k = 0; k < 8; k++) {
            const float w = a[j + k] + part * (a[j + k + taps] - a[j + k]);
            s[k] += x[j + k] * w;
            r[k] += y[j + k] * w;
        }
    double t[2] = {};
    for (int k = 0; k < 8; k++) {
        t[0] += static_cast<double>(s[k]);
        t[1] += static_cast<double>(r[k]);
    }
    if (raccord_ != 0) {
        if (raccord_ < 0) {
            raccord_ = RACCORD;
            for (int c = 0; c < 2; c++) saut_[c] = dernier_[c] - t[c];
        }
        const double u = static_cast<double>(raccord_--) / RACCORD, reste = u * u * (3 - 2 * u);
        for (int c = 0; c < 2; c++) t[c] += saut_[c] * reste;
    }
    gauche = dernier_[0] = t[0];
    droite = dernier_[1] = t[1];
    ici_ += par_;
}

}  // namespace atelier::voix::osc
