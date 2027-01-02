// TakoTakt Atelier : le rendu hors ligne d'un projet entier, les deux côtés mêlés (voir rendre.h).
//
// C'est le moteur qui joue, sans carte, sans équipe et sans hâte : un tour après l'autre, dans ce fil. La
// console rend ses blocs dès que le séquenceur est allé assez loin, comme en jouant (ds/partition.h), et son
// son entre au même instant que celui de l'Atelier (Atelier::aligner).
#include <algorithm>
#include <array>
#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <memory>
#include <numeric>
#include <span>
#include <string>
#include <utility>
#include <vector>

#include <sys/stat.h>
#include <unistd.h>

#include "ds/console.h"
#include "ds/niveaux.h"
#include "ds/partition.h"
#include "ds/reechantillonneur.h"
#include "effets/dynamique/crete.h"
#include "lien/projet.h"
#include "mixage/intensite.h"
#include "noyau/atelier.h"
#include "outils/rendre.h"
#include "plugins/liste.h"
#include "plugins/rangement.h"
#include "sequence/conducteur.h"
#include "sequence/futs.h"

namespace atelier::outils {

namespace {

constexpr int PRELUDE_TOURS = 64;       // avant la lecture : ce qui se calcule d'avance se calcule (les fûts)
constexpr double MUET = 1.0 / (1 << 24);    // sous le dernier chiffre d'un fichier en 24 bits
// Ce qui a son fichier : tout sauf le général. Le rang d'un fichier est sa tranche, plus un.
constexpr std::array<int, TRANCHES - 1> SONS = {0, 1, 2, 3, 4, RETOUR_ECHO, RETOUR_REVERBE, 8, 9, 10};

// Le séquenceur, arrêté à une trame près : rien de la mesure d'après n'est joué.
class JusquA final : public Meneur {
public:
    explicit JusquA(sequence::Conducteur& c) : vrai_(c) {}
    void finir_a(std::uint64_t trame) { fin_ = trame; }
    void voir_les_ordres() noexcept [[clang::nonblocking]] override { vrai_.voir_les_ordres(); }
    void faire_les_ordres() noexcept [[clang::nonblocking]] override { vrai_.faire_les_ordres(); }
    std::uint32_t jouent() const noexcept [[clang::nonblocking]] override { return vrai_.jouent(); }
    std::uint32_t projet() const noexcept [[clang::nonblocking]] override { return vrai_.projet(); }
    void dire_les_pas(bool oui) noexcept [[clang::nonblocking]] override { vrai_.dire_les_pas(oui); }
    void tour(Contexte& ctx, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        const std::uint32_t premier = file.nombre;
        vrai_.tour(ctx, file);
        if (ctx.trame + TOUR <= fin_) return;
        // La fin tombe dans ce tour (ou avant : plus rien ne passe).
        const auto reste = static_cast<std::uint32_t>(fin_ > ctx.trame ? fin_ - ctx.trame : 0);
        std::uint32_t gardes = premier;
        for (std::uint32_t i = premier; i < file.nombre; i++)
            if (file.place[i].quand < reste) file.place[gardes++] = file.place[i];
        file.nombre = gardes;
        if (arrete_) return;
        Evenement arret;
        arret.sorte = Sorte::Arret;
        arret.quand = reste;
        file.ajouter(arret);
        arrete_ = true;
    }

private:
    sequence::Conducteur& vrai_;
    std::uint64_t fin_ = UINT64_MAX;
    bool arrete_ = false;
};

// La console menée, hors ligne : elle rend dès qu'elle peut, et garde ce qu'on ne lui a pas encore pris.
class ConsoleMenee {
public:
    // « pretee » : celle du programme, ou nulle : une à elle.
    ConsoleMenee(ds::ConsoleDS* pretee, const lien::ProjetLu& projet, double frequence, std::uint32_t rang, bool separee)
        : a_elle_(pretee == nullptr ? std::make_unique<ds::ConsoleDS>() : nullptr), console_(pretee == nullptr ? *a_elle_ : *pretee),
          frequence_(frequence), separee_(separee), melange_(frequence) {
        if (projet.sds.empty() || !console_.charger(projet.sds, projet.sons)) console_.charger(ds::ConsoleDS::projet_neuf());
        console_.menee(true);
        for (const auto& r : projet.reglages) r(console_);
        partition_.projet(rang);
        if (separee_)
            for (int s = 0; s < ds::PriseDS::SONS; s++) sons_.emplace_back(frequence);
    }

    // De l'instant décidé à celui où elle peut l'avoir joué : le tour du séquenceur, un bloc, et ce que le
    // rééchantillonneur demande d'avance.
    int retard_min() const { return TOUR + 2 + static_cast<int>(std::ceil((melange_.reech.marge() + ds::BLOC_DS + ds::Partition::EN_AVANCE) * frequence_ / ds::FREQUENCE_DS)); }
    // Le premier retard, à partir de celui-là, qui fait partir la lecture au bord d'un bloc de la console, comme quand elle
    // joue seule : elle prend ses notes au début de leur bloc, et calée ailleurs elle les avancerait toutes, jusqu'à une
    // milliseconde. « avant » : les trames entre son premier bloc et la lecture.
    int retard_au_bord(int retard, int avant) const {
        const double rapport = ds::FREQUENCE_DS / frequence_;
        while (std::fmod((avant + retard) * rapport, static_cast<double>(ds::BLOC_DS)) >= rapport) retard++;
        return retard;
    }
    void repartir(std::uint64_t trame, int retard) {
        retard_ = retard;
        partition_.repartir(frequence_, trame);
        partition_.connue_jusqu_a(trame + static_cast<std::uint64_t>(retard));
    }
    void entendre(Atelier& atelier) {
        PourLaDS p;
        while (atelier.vers_la_ds().tirer(p)) partition_.ajouter(p.trame + static_cast<std::uint64_t>(retard_), p.projet, p.evenement);
        partition_.connue_jusqu_a(atelier.trames() + static_cast<std::uint64_t>(retard_));
    }
    // Les n trames qui viennent. Faux : elle n'a pas pu (le séquenceur n'est pas allé assez loin).
    bool rendre(std::size_t n) {
        while (melange_.g.size() - pris_ < n) {
            if (!partition_.prete()) return false;
            partition_.jouer_bloc(console_);
            ds::NiveauxDS::Bloc bloc;
            std::array<ds::NiveauxDS::Bloc, ds::PriseDS::SONS> seuls;
            if (separee_) niveaux_.separer(seuls);
            console_.rendre(bloc.data());
            melange_.ajouter(bloc);
            if (!separee_) continue;
            ds::NiveauxDS::repartir(bloc.data(), seuls);
            for (std::size_t s = 0; s < seuls.size(); s++) sons_[s].ajouter(seuls[s]);
        }
        return true;
    }
    // Après rendre(n) : ces trames, de toute la console, ou d'une piste (0 à 4) ou de l'écho (5).
    const double* melange(int cote) const { return (cote == 0 ? melange_.g : melange_.d).data() + pris_; }
    const double* son(int s, int cote) const {
        const Voie& v = sons_[static_cast<std::size_t>(s)];
        return (cote == 0 ? v.g : v.d).data() + pris_;
    }
    void avancer(std::size_t n) {
        pris_ += n;
        if (pris_ < 1 << 16) return;
        melange_.oublier(pris_);
        for (Voie& v : sons_) v.oublier(pris_);
        pris_ = 0;
    }
    // Rien ne sonne, et ce qui a sonné est sorti du rééchantillonneur.
    bool au_repos() const { return console_.au_repos(); }

private:
    struct Voie {
        explicit Voie(double frequence) : reech(frequence), tg(reech.sorties_au_plus(ds::BLOC_DS)), td(tg.size()) {}
        void ajouter(const ds::NiveauxDS::Bloc& b) {
            const auto n = static_cast<std::ptrdiff_t>(reech.passer(b.data(), ds::BLOC_DS, tg.data(), td.data()));
            g.insert(g.end(), tg.begin(), tg.begin() + n);
            d.insert(d.end(), td.begin(), td.begin() + n);
        }
        void oublier(std::size_t n) {
            g.erase(g.begin(), g.begin() + static_cast<std::ptrdiff_t>(n));
            d.erase(d.begin(), d.begin() + static_cast<std::ptrdiff_t>(n));
        }
        ds::Reechantillonneur reech;
        std::vector<double> tg, td, g, d;
    };
    std::unique_ptr<ds::ConsoleDS> a_elle_;
    ds::ConsoleDS& console_;
    ds::NiveauxDS niveaux_;
    ds::Partition partition_;
    double frequence_;
    bool separee_;
    int retard_ = 0;
    Voie melange_;
    std::vector<Voie> sons_;
    std::size_t pris_ = 0;
};

// Un fichier qui se remplit : il saute le retard du moteur, et ne garde pas le silence de la fin.
class Fichier {
public:
    bool ouvrir(const std::string& chemin, const Rendu& quoi, std::uint64_t debut, std::uint64_t au_moins, std::string& pourquoi) {
        chemin_ = chemin;
        entier_ = quoi.format != FormatWav::flottant32;
        mesure_.preparer(quoi.frequence);
        a_sauter_ = debut;
        au_moins_ = au_moins;
        return wav_.ouvrir(chemin, quoi.frequence, quoi.format, pourquoi, quoi.format != FormatWav::flottant32);
    }
    bool ecrire(const double* g, const double* d, std::size_t n) {
        const auto saut = static_cast<std::size_t>(std::min<std::uint64_t>(n, a_sauter_));
        a_sauter_ -= saut;
        for (std::size_t i = saut; i < n; i++) {
            attente_g_.push_back(g[i]);
            attente_d_.push_back(d[i]);
            if (std::max(std::fabs(g[i]), std::fabs(d[i])) < MUET) continue;
            sonne_ = true;
            if (!vider(attente_g_.size())) return false;
        }
        // Avant la fin des mesures, un silence est du morceau : une scène où rien ne joue, une piste coupée du début
        // à la fin. Gardé ici, il prendrait des centaines de mégaoctets.
        return wav_.trames() + attente_g_.size() > au_moins_ || vider(attente_g_.size());
    }
    // Garde au moins la durée des mesures, silence compris.
    bool terminer(std::string& pourquoi, Rendus& faits, double frequence) {
        const std::uint64_t manque = au_moins_ > wav_.trames() ? au_moins_ - wav_.trames() : 0;
        if (!vider(static_cast<std::size_t>(std::min<std::uint64_t>(manque, attente_g_.size()))) || !wav_.terminer(pourquoi)) {
            if (pourquoi.empty()) pourquoi = chemin_ + " : " + std::strerror(errno);
            return false;
        }
        // Ce que la vraie crête attend encore pour dire les dernières trames.
        const std::vector<double> rien(effets::dynamique::CreteEntre::DEMI, 0.0);
        chercher_la_crete(rien.data(), rien.data(), rien.size());
        faits.fichiers.push_back(chemin_);
        faits.fichiers_mesures.push_back({chemin_, intensite_.morceau(), vraie_crete_});
        faits.secondes = std::max(faits.secondes, static_cast<double>(wav_.trames()) / frequence);
        faits.crete = std::max(faits.crete, wav_.crete());
        faits.ecretees += wav_.ecretees();
        return true;
    }
    bool sonne() const { return sonne_; }
    const std::string& chemin() const { return chemin_; }

private:
    bool vider(std::size_t n) {
        const bool bon = wav_.ecrire(attente_g_.data(), attente_d_.data(), n);
        mesurer(n);
        attente_g_.erase(attente_g_.begin(), attente_g_.begin() + static_cast<std::ptrdiff_t>(n));
        attente_d_.erase(attente_d_.begin(), attente_d_.begin() + static_cast<std::ptrdiff_t>(n));
        return bon;
    }
    // Les n premières trames qui attendaient, telles qu'elles viennent de s'écrire : en 16 et 24 bits, écrêtées.
    void mesurer(std::size_t n) {
        constexpr std::size_t A_LA_FOIS = 512;     // moins d'un dixième de seconde (MesureK::lire)
        double g[A_LA_FOIS], d[A_LA_FOIS];
        for (std::size_t fait = 0; fait < n;) {
            const std::size_t k = std::min(A_LA_FOIS, n - fait);
            for (std::size_t i = 0; i < k; i++) {
                g[i] = entier_ ? std::clamp(attente_g_[fait + i], -1.0, 1.0) : attente_g_[fait + i];
                d[i] = entier_ ? std::clamp(attente_d_[fait + i], -1.0, 1.0) : attente_d_[fait + i];
            }
            mixage::DixiemeK dixieme;
            if (mesure_.lire(g, d, static_cast<int>(k), dixieme)) intensite_.ajouter(dixieme);
            chercher_la_crete(g, d, k);
            fait += k;
        }
    }
    void chercher_la_crete(const double* g, const double* d, std::size_t n) {
        for (std::size_t i = 0; i < n; i++) {
            double cg = 0, cd = 0;
            entre_.lire(g[i], d[i], true, cg, cd);
            vraie_crete_ = std::max({vraie_crete_, cg, cd});
        }
    }
    EcritureWav wav_;
    bool entier_ = true;
    mixage::MesureK mesure_;
    mixage::Intensite intensite_;
    effets::dynamique::CreteEntre entre_;
    double vraie_crete_ = 0;
    std::string chemin_;
    std::uint64_t a_sauter_ = 0, au_moins_ = 0;
    std::vector<double> attente_g_, attente_d_;     // du silence, qui n'est peut-être pas la fin
    bool sonne_ = false;
};

// Les cibles qu'on entend : l'écoute seule l'emporte sur les coupures, celle d'un fût aussi. (Les fûts d'un kit de plus n'ont
// pas de cible : le morceau dit lui-même s'il les joue.)
std::uint32_t entendues(const sequence::Morceau& m) {
    constexpr std::uint32_t LES_FUTS = ((1u << FUTS) - 1) << CIBLE_FUT;
    const std::uint32_t jouent = sequence::TOUTES & ~static_cast<std::uint32_t>(m.muets), futs = m.seules & LES_FUTS;
    if (m.seules == 0 && !m.un_fut_seul()) return jouent;
    std::uint32_t seules = (m.seules & ~LES_FUTS) | (futs != 0 ? futs | 1u << PISTE_BATTERIE : jouent & LES_FUTS);
    for (const std::uint8_t t : LES_PISTES)
        if (t != PISTE_BATTERIE && m.est_un_kit(t) && m.futs_seuls[t] != 0) seules |= 1u << cible_de_piste(t);
    return seules;
}

// Ce fût joue-t-il dans son kit, si sa piste s'entend ? Ceux de la batterie sont des cibles.
bool fut_joue(const sequence::Morceau& m, int voie, std::uint32_t jouent) {
    const int f = sequence::fut_de(voie);
    const auto t = static_cast<std::size_t>(sequence::piste_de(voie));
    if (t == PISTE_BATTERIE) return (jouent >> (CIBLE_FUT + f) & 1) != 0;
    return ((m.futs_seuls[t] != 0 ? m.futs_seuls[t] : ~m.futs_muets[t]) >> f & 1) != 0;
}

}  // namespace

int tour_du_morceau(const sequence::Morceau& m, std::uint32_t jouent, bool tenue) {
    constexpr long MESURE = sequence::IMPULSIONS_MESURE, MESURES_MAX = 64;
    // Tenue, elle reprend sa suite à chaque cycle, et ses motifs aussi si les sections repartent.
    const int cycle = std::max<int>(m.scenes[0].cycle, 1);
    if (tenue && m.repart) return cycle;
    long accords = 0;
    // La suite de la première scène, celle où la boucle commence.
    const int suite = m.scenes[0].suite;
    for (int i = 0; i < m.nb_accords[static_cast<std::size_t>(suite)]; i++)
        accords += m.accords[static_cast<std::size_t>(sequence::rang_d_accord(suite, i))].duree * sequence::IMPULSIONS_NOIRE;
    if (tenue) accords = cycle * MESURE;
    long tous = std::lcm(std::max(accords, 1L), MESURE), plus_long = accords;
    for (const int p : LES_PISTES) {
        if ((jouent >> cible_de_piste(p) & 1) == 0) continue;
        const sequence::Motif& motif = m.motifs[static_cast<std::size_t>(p)];
        const long pas_dure = sequence::DIVISIONS[motif.division];
        const auto boucler = [&](long impulsions) {
            plus_long = std::max(plus_long, impulsions);
            if (tous <= MESURES_MAX * MESURE) tous = std::lcm(tous, impulsions);
        };
        bool joue = false;
        for (int v = 0; v < sequence::VOIES; v++) {
            if (sequence::piste_de(v) != p || !m.vit(v)) continue;
            if (sequence::est_un_fut(v) && !fut_joue(m, v, jouent)) continue;
            const auto& pas = m.pas[static_cast<std::size_t>(v)];
            // La boucle se lit depuis la première scène, celle où elle commence.
            const int longueur = m.longueur_de(v), variation = m.variation_de(p, 0);
            bool vide = true;
            for (int k = 0; k < longueur; k++) vide = vide && !pas[static_cast<std::size_t>(sequence::pas_ecrit(variation, k, m.tour_de(v)))].actif;
            if (vide) continue;
            joue = true;
            boucler(std::max(longueur, 1) * pas_dure);
        }
        // Un fill qui vient seul tourne sur ses mesures.
        if (joue && m.est_un_kit(p) && motif.relance != 0) boucler(sequence::futs::TOUS_LES[motif.relance] * MESURE);
    }
    const long impulsions = tous <= MESURES_MAX * MESURE ? tous : plus_long;
    return static_cast<int>(std::clamp((impulsions + MESURE - 1) / MESURE, 1L, MESURES_MAX));
}

namespace {
// Ce que dure le déroulé : chaque scène à son tempo, celles d'un même tempo d'un trait.
double trames_du_deroule(const sequence::Morceau& m, double f) {
    double trames = 0;
    for (int s = 0; s < m.nb_scenes;) {
        const double tempo = m.tempo_de(s);
        const int de = s;
        while (s < m.nb_scenes && m.tempo_de(s) == tempo) s++;
        trames += (m.debut_de(s) - m.debut_de(de)) * 4.0 * 60 * f / tempo;
    }
    return trames;
}
}  // namespace

bool rendre_projet(std::span<const std::uint8_t> trames, const std::string& vers, const Rendu& quoi, Rendus& faits,
                   std::string& pourquoi, const Avance& avance, ds::ConsoleDS* pretee) {
    faits = {};
    if (quoi.frequence < FREQUENCE_EXPORT_MIN || quoi.frequence > FREQUENCE_EXPORT_MAX) {
        pourquoi = "fréquence hors de 44 100 à 96 000 Hz";
        return false;
    }
    const double f = quoi.frequence;
    Atelier atelier(OptionsAtelier{f, 0, 1, true, true});
    sequence::Conducteur conducteur;
    conducteur.frequence(f);
    JusquA meneur(conducteur);
    atelier.mener(&meneur);
    lien::ProjetLu projet;
    if (!lien::relire(trames, atelier, projet)) {
        pourquoi = "le projet est illisible";
        return false;
    }
    // Les plugins, d'après la liste que tient le moteur qui nous a lancés (plugins/liste.h).
    plugins::Rangement plugins;
    {
        plugins::Liste liste;
        liste.lire(plugins::lieux_dits().garde);
        plugins::Rangement::Dire dire;
        dire.tenir = [&atelier](std::uint8_t tranche, std::uint8_t emplacement, const BoutonsTenus& b) {
            return atelier.tenir(tranche, emplacement, b) == Atelier::Suite::fait;
        };
        plugins.relire(trames, liste, dire);
        if (pourquoi = plugins.en_defaut(); !pourquoi.empty()) return false;
    }
    bool une_ds = false;
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) une_ds = une_ds || atelier.cote_ds(t);
    if (une_ds && pretee == nullptr && ds::ConsoleDS::une_la()) {
        pourquoi = "This song needs the DS side, which is playing something else";
        return false;
    }
    if (quoi.deroule) faits.mesures = projet.morceau->debut_de(projet.morceau->nb_scenes);
    else faits.mesures = quoi.mesures > 0 ? quoi.mesures : tour_du_morceau(*projet.morceau, entendues(*projet.morceau), quoi.tenue);
    const auto duree = static_cast<std::uint64_t>(std::ceil((quoi.deroule ? trames_du_deroule(*projet.morceau, f) : faits.mesures * 4.0 * 60 * f / projet.morceau->tempo_de(0)) - 1e-6));
    const std::uint32_t rang = conducteur.charger(std::move(projet.morceau));
    // Aucun fil du son ne tourne : tout se prend ici, tout de suite.
    atelier.a_l_arret();
    conducteur.a_l_arret();

    std::unique_ptr<ConsoleMenee> console;
    if (une_ds) {
        console = std::make_unique<ConsoleMenee>(pretee, projet, f, rang, quoi.pistes);
        // Un tour à vide dit les retards de l'Atelier. Elle l'attend s'il retarde plus qu'elle ; sinon, c'est lui.
        std::vector<double> vide(2 * TOUR);
        atelier.ajouter(vide.data(), TOUR);
        const Alignement& a = atelier.alignement();
        const int retard = console->retard_au_bord(std::max(console->retard_min(), a.pistes + a.retours), PRELUDE_TOURS * static_cast<int>(TOUR));
        atelier.console(retard);
        console->repartir(atelier.trames(), retard);
    }

    std::vector<double> entrelace(2 * TOUR);
    // Un tour. Faux : la console n'a pas suivi.
    auto tourner = [&] {
        std::fill(entrelace.begin(), entrelace.end(), 0.0);
        if (console) {
            if (!console->rendre(TOUR)) return false;
            for (std::size_t i = 0; i < TOUR; i++) {
                entrelace[2 * i] = console->melange(0)[i];
                entrelace[2 * i + 1] = console->melange(1)[i];
            }
        }
        atelier.ajouter(entrelace.data(), TOUR);
        if (console) console->entendre(atelier);
        else {
            PourLaDS p;
            while (atelier.vers_la_ds().tirer(p)) {}
        }
        // Ce que les écrans liraient : à vider, pour ne rien perdre d'autre.
        Releve r;
        while (atelier.relever(r)) {}
        sequence::PlaceDite place;
        while (conducteur.relever(place)) {}
        return true;
    };
    auto rate = [&pourquoi](const char* raison) {
        if (pourquoi.empty()) pourquoi = raison;
        return false;
    };
    for (int i = 0; i < PRELUDE_TOURS; i++) {
        if (!tourner()) return rate("la console DS n'a pas suivi");
        if (console) console->avancer(TOUR);
    }

    // La lecture, de la première trame à la dernière mesure.
    const std::uint64_t debut = atelier.trames(), fin = debut + duree;
    // Le déroulé s'arrête de lui-même : rien n'y touche, et le fichier est ce qu'on entend en le lisant.
    if (!quoi.deroule) meneur.finir_a(fin);
    using Quoi = sequence::Commande::Quoi;
    const auto depuis = static_cast<std::uint16_t>(std::clamp(quoi.depuis, 0, 65535));
    if (quoi.deroule) {
        conducteur.envoyer({.quoi = Quoi::lire_deroule});
    } else if (quoi.tenue) {
        conducteur.envoyer({.quoi = Quoi::tenir, .rang = 1});
        conducteur.envoyer({.quoi = Quoi::lire_section, .pas = depuis});
    } else {
        conducteur.envoyer({.quoi = Quoi::lire, .rang = depuis});
    }

    // Le premier tour dit les retards : ils ne changent plus.
    if (!tourner()) return rate("la console DS n'a pas suivi");
    const Alignement& a = atelier.alignement();
    std::vector<std::unique_ptr<Fichier>> fichiers;
    if (!quoi.pistes) {
        fichiers.push_back(std::make_unique<Fichier>());
        if (!fichiers[0]->ouvrir(vers, quoi, static_cast<std::uint64_t>(a.total()), duree, pourquoi)) return false;
    } else {
        if (mkdir(vers.c_str(), 0777) != 0 && errno != EEXIST) return rate((vers + " : " + std::strerror(errno)).c_str());
        for (const int t : SONS) {
            fichiers.push_back(std::make_unique<Fichier>());
            const std::string chemin = vers + "/" + std::to_string(t + 1) + " " + nom_de_tranche(t) + ".wav";
            if (!fichiers.back()->ouvrir(chemin, quoi, static_cast<std::uint64_t>(a.avant_general()), duree, pourquoi)) return false;
        }
    }

    const auto queue_max = static_cast<std::uint64_t>(QUEUE_MAX_S * f), fondu = static_cast<std::uint64_t>(FONDU_S * f);
    std::vector<double> g(TOUR), d(TOUR);
    // Le fondu de la fin, quand une queue durerait trop.
    auto attenuer = [&](std::uint64_t trame, double* x, double* y) {
        const std::uint64_t bout = fin + queue_max;
        for (std::size_t i = 0; i < TOUR; i++) {
            const std::uint64_t ici = trame + i;
            if (ici + fondu < bout) continue;
            const double k = ici < bout ? static_cast<double>(bout - ici) / static_cast<double>(fondu) : 0;
            x[i] *= k;
            y[i] *= k;
        }
    };
    bool bon = true;
    // Un seul silence ne suffit pas à dire que tout est fini : la console n'a peut-être pas encore joué ce qu'on
    // lui a dit, et son rééchantillonneur garde quelques millisecondes.
    const int CALME = a.total() + static_cast<int>(0.02 * f);
    for (int calme = 0; bon;) {
        const std::uint64_t trame = atelier.trames() - TOUR;       // ce tour a commencé là
        const std::uint64_t entendue = trame > static_cast<std::uint64_t>(a.total()) ? trame - static_cast<std::uint64_t>(a.total()) : 0;
        if (!quoi.pistes) {
            for (std::size_t i = 0; i < TOUR; i++) {
                g[i] = entrelace[2 * i];
                d[i] = entrelace[2 * i + 1];
            }
            attenuer(entendue, g.data(), d.data());
            bon = fichiers[0]->ecrire(g.data(), d.data(), TOUR);
        } else {
            for (std::size_t k = 0; k < SONS.size() && bon; k++) {
                const int t = SONS[k];
                std::copy_n(atelier.contribution(t, 0), TOUR, g.begin());
                std::copy_n(atelier.contribution(t, 1), TOUR, d.begin());
                // (La console se tait aussi, parfois : Atelier::entend_la_console.)
                if (console && t < ds::PriseDS::SONS && atelier.entend_la_console())
                    for (std::size_t i = 0; i < TOUR; i++) {
                        g[i] += console->son(t, 0)[i];
                        d[i] += console->son(t, 1)[i];
                    }
                attenuer(entendue, g.data(), d.data());
                bon = fichiers[k]->ecrire(g.data(), d.data(), TOUR);
            }
        }
        if (console) console->avancer(TOUR);
        calme = trame >= fin && atelier.au_repos() && (!console || console->au_repos()) ? calme + TOUR : 0;
        if (calme > CALME || entendue >= fin + queue_max) break;
        if (avance && !avance(std::min(1.0, static_cast<double>(trame - debut) / static_cast<double>(duree + duree / 20 + 1)))) return rate("le rendu est abandonné");
        if (!tourner()) return rate("la console DS n'a pas suivi");
        atelier.ramasser();
        conducteur.ramasser();
        plugins.ronde({});
    }
    if (!bon) return rate((vers + " : " + std::strerror(errno)).c_str());
    if (const std::string defaut = plugins.en_defaut(); !defaut.empty()) return rate(defaut.c_str());
    for (const auto& x : fichiers)
        if ((!quoi.pistes || x->sonne()) && !x->terminer(pourquoi, faits, f)) return false;
    if (faits.fichiers.empty()) {
        rmdir(vers.c_str());        // il ne part que s'il est vide
        return rate("aucune piste ne joue");
    }
    if (!quoi.pistes) {
        faits.intensite = faits.fichiers_mesures[0].intensite;
        faits.vraie_crete = faits.fichiers_mesures[0].vraie_crete;
    }
    return true;
}

}  // namespace atelier::outils
