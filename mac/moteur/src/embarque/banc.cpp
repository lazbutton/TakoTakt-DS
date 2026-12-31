// TakoTakt Atelier : le banc du moteur embarqué (voir banc.h).
#include "embarque/banc.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cstdarg>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <exception>
#include <functional>
#include <memory>
#include <mutex>
#include <span>
#include <string>
#include <thread>
#include <utility>
#include <variant>
#include <vector>

#include <TargetConditionals.h>

#include "embarque/donnees.h"
#include "embarque/export_ici.h"
#include "embarque/fil.h"
#include "embarque/morceaux.h"
#include "embarque/un_seul.h"
#include "lien/moteur.h"
#include "lien/serveur.h"
#include "materiel/ancre.h"
#include "materiel/chrono.h"
#include "materiel/midi.h"
#include "materiel/sortie.h"
#include "noyau/version.h"

using namespace atelier;

namespace {

using Horloge = std::chrono::steady_clock;

constexpr double MINUTE = 60;
constexpr double ESSAI_DES_FILS = 1.0 / 3;      // d'une minute, chacun
constexpr double MISE_EN_ROUTE_S = 1.5;         // les premières notes, avant de compter
// Le plan (mac/PLAN-IPHONE.md, « Tes décisions ») : huit fois si un morceau plein tient sous cette part du temps d'un bloc.
constexpr double VISEE = 0.70;
constexpr int FILS_ESSAYES[] = {2, 3, 4};

struct Mesure {
    bool faite = false;
    materiel::Chrono::Bilan blocs;
    std::uint32_t trous = 0;
    int chaleur = -1;
    materiel::Ouverte sortie;
    int fils_hors_du_groupe = 0;
    std::string rate;                           // ce que le moteur a dit de travers
    bool tient() const { return faite && trous == 0; }
};

struct Ligne {
    const char* morceau;
    int facteur;
    Mesure m;
};

std::string ecrire(const char* forme, ...) __attribute__((format(printf, 1, 2)));
std::string ecrire(const char* forme, ...) {
    char t[256];
    va_list a;
    va_start(a, forme);
    std::vsnprintf(t, sizeof t, forme, a);
    va_end(a);
    return t;
}

const char* mot_de(int chaleur) {
    constexpr const char* MOTS[] = {"cool", "warm", "hot", "HOT"};
    return chaleur < 0 || chaleur > 3 ? "" : MOTS[chaleur];
}

morceaux::Sources du_programme() {
    morceaux::Sources s;
    const auto trouver = [](const std::string& nom) -> std::span<const std::uint8_t> {
        for (const embarque::Donnee& d : embarque::DONNEES)
            if (nom == d.nom) return d.octets;
        return {};
    };
    const auto demo = trouver("demo.sds");
    s.demo.assign(demo.begin(), demo.end());
    const auto lab = trouver("essai.son");
    s.lab.assign(lab.begin(), lab.end());
    s.son = [trouver](const std::string& nom) {
        const auto o = trouver(nom);
        return std::string(o.begin(), o.end());
    };
    return s;
}

}  // namespace

struct atelier_banc {
    std::unique_ptr<embarque::Fil> fil;
    std::uint32_t drapeaux = 0;
    double secondes = MINUTE;
    std::string appareil, fichier;
    int (*chaleur)(void) = nullptr;

    std::atomic<bool> arrete{false}, mesure{true};
    std::atomic<double> fait{0}, tout{1};       // en secondes de son

    mutable std::mutex verrou;
    std::string texte;

    // Au fil du banc.
    std::string quand;
    std::array<Mesure, std::size(FILS_ESSAYES)> fils_essayes;
    std::atomic<int> fils{0};                   // ceux qu'il retient
    std::vector<Ligne> lignes;
    std::string panne;

    void mesurer();
    Mesure jouer(const lien::ProjetDit& projet, int facteur, int combien_de_fils, double duree, bool des_gestes = false);
    int meilleurs_fils() const;
    std::string verdict() const;
    void publier();
};

// Un moteur neuf, un morceau, la vraie sortie : ce que ferait l'app, sans page.
Mesure atelier_banc::jouer(const lien::ProjetDit& projet, int facteur, int combien_de_fils, double duree, bool des_gestes) {
    Mesure m;
    const bool avec_son = (drapeaux & ATELIER_SANS_CARTE) == 0;
    lien::Serveur personne("", "", VERSION_MOTEUR);
    personne.temoin = [&m](const std::vector<std::uint8_t>& trame) {
        msg::Message lu;
        std::uint16_t code = 0;
        if (msg::decoder(std::span(trame).subspan(4), lu, code) != msg::Lu::ok) return;
        if (const auto* e = std::get_if<msg::Erreur>(&lu)) m.rate = e->texte;
        else if (const auto* f = std::get_if<msg::FilsDuSon>(&lu)) m.fils_hors_du_groupe = f->hors_groupe;
    };
    lien::OptionsMoteur o;
    o.avec_son = avec_son;
    o.a_zero = (drapeaux & ATELIER_A_ZERO) != 0;
    o.plugins = false;
    o.facteur = facteur;
    o.fils = combien_de_fils;
    materiel::Chrono chrono;
    lien::Moteur moteur(personne, o, materiel::creer_sortie(avec_son), materiel::creer_midi(false), std::make_unique<embarque::ExportIci>());
    moteur.console().rappel().chronometrer(&chrono);
    {
        msg::Decoupeur decoupeur;
        decoupeur.ajouter(projet.en_trames());
        std::vector<std::uint8_t> corps;
        while (decoupeur.suivante(corps)) {
            msg::Message lu;
            std::uint16_t code = 0;
            if (msg::decoder(corps, lu, code) == msg::Lu::ok) moteur.recu(lu, code);
        }
    }
    if (des_gestes)
        for (const msg::Message& g : morceaux::les_gestes()) moteur.recu(g, 0);
    moteur.recu(msg::Transport{1, 0}, 0);
    if (moteur.ouverte() == nullptr) return m;
    const auto tourner = [&](double s) {
        const auto debut = Horloge::now(), fin = debut + std::chrono::duration_cast<Horloge::duration>(std::chrono::duration<double>(s));
        const double avant = fait;
        for (auto ici = debut; ici < fin && !arrete; ici = Horloge::now()) {
            const int delai = moteur.ronde();
            std::this_thread::sleep_for(std::chrono::milliseconds(delai < 0 ? 30 : std::clamp(delai, 1, 30)));
            fait = avant + std::chrono::duration<double>(ici - debut).count();
        }
        fait = avant + s;
    };
    tourner(MISE_EN_ROUTE_S);
    const std::uint32_t trous = moteur.console().rappel().decrochages();
    m.sortie = moteur.ouverte() != nullptr ? *moteur.ouverte() : materiel::Ouverte{};
    if (m.sortie.frequence <= 0) return m;
    chrono.commencer(1 / (m.sortie.frequence * materiel::secondes_par_top()));
    tourner(duree);
    m.blocs = chrono.bilan();
    m.trous = moteur.console().rappel().decrochages() - trous;
    if (chaleur != nullptr) m.chaleur = chaleur();
    m.faite = !arrete && m.blocs.appels > 0;
    // Le rappel ne doit plus le connaître quand il part, un instant avant le moteur.
    moteur.fermer();
    moteur.console().rappel().chronometrer(nullptr);
    return m;
}

// Ceux qui laissent le moins de trous, puis le moins de blocs trop longs, puis la moindre charge ; à deux centièmes près, les
// moins nombreux : un fil de plus chauffe pour rien.
int atelier_banc::meilleurs_fils() const {
    std::size_t mieux = 0;
    for (std::size_t k = 1; k < fils_essayes.size(); k++) {
        const Mesure &a = fils_essayes[mieux], &b = fils_essayes[k];
        if (!b.faite) continue;
        const std::uint64_t trop_a = a.trous + a.blocs.trop_longs, trop_b = b.trous + b.blocs.trop_longs;
        if (!a.faite || trop_b < trop_a || (trop_b == trop_a && b.blocs.centieme < a.blocs.centieme - 0.02)) mieux = k;
    }
    return FILS_ESSAYES[mieux];
}

std::string atelier_banc::verdict() const {
    const auto plein = [this](int facteur) -> const Mesure* {
        for (const Ligne& l : lignes)
            if (l.facteur == facteur && std::strcmp(l.morceau, "Full") == 0 && l.m.faite) return &l.m;
        return nullptr;
    };
    const Mesure *a_huit = plein(8), *a_quatre = plein(4);
    if (a_huit == nullptr || a_quatre == nullptr) return {};
    if (a_huit->tient() && a_huit->blocs.centieme < VISEE)
        return "8x FITS. A full song stays under 70%\nwithout a gap: keep 8x, the Mac's sound.\n";
    if (a_quatre->tient() && a_quatre->blocs.centieme < VISEE)
        return "4x FITS, 8x DOES NOT. A full song needs\n4x here: a little less clean when it is\nheavily distorted, the same otherwise.\n";
    if (a_quatre->tient())
        return "4x JUST FITS. A full song plays without\na gap, but goes over 70%: no room to\nspare.\n";
    return "A FULL SONG DOES NOT FIT, even at 4x.\nSmaller songs may: see the lines below.\n";
}

void atelier_banc::publier() {
    std::string t = "ATELIER BENCH\n";
    if (!appareil.empty()) t += appareil + "\n";
    t += quand + "\n";
    if (const std::string v = verdict(); !v.empty()) t += "\n" + v;
#if TARGET_OS_SIMULATOR || TARGET_OS_OSX
    t += "\nTHIS IS A MAC: these numbers say nothing\nof an iPhone.\n";
#endif
    const Mesure* une = nullptr;
    for (const Mesure& m : fils_essayes)
        if (une == nullptr && m.faite) une = &m;
    t += "\nHow much of the time it has does the\nengine take to make the sound? Over 100%,\nit breaks up. GAPS: how often it did.\n";
    if (lignes.empty() && une == nullptr) t += "\nMeasuring…\n";
    const char* TETE = "            usual 99/100  worst  gaps\n";
    const auto nombres = [](const Mesure& m) {
        return ecrire("%6.0f%% %5.0f%% %5.0f%% %5u", 100 * m.blocs.part, 100 * m.blocs.centieme, 100 * m.blocs.pire, m.trous);
    };
    if (!lignes.empty()) {
        t += ecrire("\nFive songs, %.0f s each\n", secondes);
        t += TETE;
        for (const Ligne& l : lignes) t += ecrire("%-7s%dx ", l.morceau, l.facteur) + nombres(l.m) + " " + mot_de(l.m.chaleur) + "\n";
        t += "\nDemo: five tracks. Pushed: five tracks,\neight effects each. Full: eight tracks,\neight effects each. Live: Full, and ten\nlive effects held on some of its tracks,\nthe most it can be asked. Grains: Full,\nwith two pads reading a sample as grains.\n8x, 4x: how finely the voices are\ncomputed.\n";
    }
    if (une != nullptr) {
        t += "\nFull song, 8x: how many helper threads\n";
        t += TETE;
        for (std::size_t k = 0; k < fils_essayes.size(); k++)
            if (const Mesure& m = fils_essayes[k]; m.faite) t += ecrire("%d threads ", FILS_ESSAYES[k]) + nombres(m) + (fils == FILS_ESSAYES[k] ? " kept" : "") + "\n";
        if (une->fils_hors_du_groupe > 0) t += ecrire("%d threads outside the audio workgroup\n", une->fils_hors_du_groupe);
        t += ecrire("\nOutput: %.0f Hz, %u frames (%.1f ms)\n", une->sortie.frequence, une->sortie.bloc, 1000 * une->sortie.bloc / une->sortie.frequence);
    }
    if (!panne.empty()) t += "\n" + panne + "\n";
    if (!fichier.empty()) {
        // À côté, puis à la place : un banc tué ne laisse pas la moitié d'un texte.
        const std::string neuf = fichier + ".part";
        std::FILE* f = std::fopen(neuf.c_str(), "wb");
        const bool bon = f != nullptr && std::fwrite(t.data(), 1, t.size(), f) == t.size();
        if (f != nullptr) std::fclose(f);
        if (!bon || std::rename(neuf.c_str(), fichier.c_str()) != 0) std::remove(neuf.c_str());
    }
    const std::lock_guard l(verrou);
    texte = std::move(t);
}

void atelier_banc::mesurer() {
    char date[64];
    const std::time_t ici = std::time(nullptr);
    std::tm local{};
    localtime_r(&ici, &local);
    std::strftime(date, sizeof date, "%Y-%m-%d %H:%M", &local);
    quand = date;
    publier();
    try {
        const morceaux::Sources d_ici = du_programme();
        const lien::ProjetDit plein = morceaux::la_demo_poussee_a_huit(d_ici);
        // Le dernier est ce qu'on peut lui demander de pire (S513) : les pistes pleines, et dix gestes qui en visent chacun trois.
        // (Une boucle à la place d'une piste l'allégerait : elle n'a pas de voix à calculer.)
        struct AJouer {
            const char* nom;
            lien::ProjetDit projet;
            bool des_gestes;
        };
        const AJouer morceaux_[] = {{"Demo", morceaux::la_demo(d_ici), false}, {"Pushed", morceaux::la_demo_poussee(d_ici), false}, {"Full", plein, false}, {"Live", plein, true}, {"Grains", morceaux::la_demo_a_grains(d_ici), false}};
        const double essai = secondes * ESSAI_DES_FILS;
        tout = std::size(FILS_ESSAYES) * (essai + MISE_EN_ROUTE_S) + 2 * std::size(morceaux_) * (secondes + MISE_EN_ROUTE_S);
        const auto rater = [this](const Mesure& m) {
            if (m.faite || arrete) return m.faite;
            panne = "It stopped: " + (m.rate.empty() ? std::string("the sound output did not open") : m.rate);
            return false;
        };
        for (std::size_t k = 0; k < fils_essayes.size() && !arrete && panne.empty(); k++) {
            fils_essayes[k] = jouer(plein, 8, FILS_ESSAYES[k], essai);
            if (rater(fils_essayes[k])) fils = meilleurs_fils();
            publier();
        }
        for (const auto& [nom, projet, des_gestes] : morceaux_)
            for (const int facteur : {8, 4}) {
                if (arrete || !panne.empty()) break;
                const Mesure m = jouer(projet, facteur, fils, secondes, des_gestes);
                if (rater(m)) lignes.push_back({nom, facteur, m});
                publier();
            }
    } catch (const std::exception& e) {
        panne = std::string("It stopped: ") + e.what();
        publier();
    }
    mesure = false;
}

extern "C" {

atelier_banc* atelier_banc_lancer(const atelier_banc_options* options, char* pourquoi, size_t place) {
    const auto rater = [&](const char* non) -> atelier_banc* {
        if (pourquoi != nullptr && place > 0) std::snprintf(pourquoi, place, "%s", non);
        return nullptr;
    };
    if (!embarque::UnSeul::prendre()) return rater(embarque::DEJA_UN);
    atelier_banc_options o{};
    if (options != nullptr) std::memcpy(&o, options, std::min<std::size_t>(options->taille, sizeof o));
    auto b = std::make_unique<atelier_banc>();
    b->drapeaux = o.drapeaux;
    if (o.secondes > 0) b->secondes = std::max(static_cast<double>(o.secondes), 0.5);
    if (o.appareil != nullptr) b->appareil = o.appareil;
    if (o.fichier != nullptr) b->fichier = o.fichier;
    b->chaleur = o.chaleur;
    b->fil = embarque::Fil::lancer("atelier.banc", QOS_CLASS_USER_INITIATED, [moi = b.get()] { moi->mesurer(); });
    if (b->fil != nullptr) return b.release();
    embarque::UnSeul::rendre();
    return rater("The system has no thread left for the bench");
}

int atelier_banc_regarder(const atelier_banc* b, float* part, float* reste) {
    if (b == nullptr) return 0;
    const double tout = b->tout, fait = std::min(b->fait.load(), tout);
    if (part != nullptr) *part = static_cast<float>(b->mesure ? fait / tout : 1);
    if (reste != nullptr) *reste = static_cast<float>(b->mesure ? tout - fait : 0);
    return b->mesure ? 1 : 0;
}

uint32_t atelier_banc_fils(const atelier_banc* b) { return b != nullptr && !b->mesure ? static_cast<std::uint32_t>(b->fils.load()) : 0; }

char* atelier_banc_texte(const atelier_banc* b) {
    if (b == nullptr) return nullptr;
    const std::lock_guard l(b->verrou);
    return strdup(b->texte.c_str());
}

void atelier_banc_arreter(atelier_banc* b) {
    if (b == nullptr) return;
    b->arrete = true;
    b->fil.reset();
    delete b;
    embarque::UnSeul::rendre();
}

}
