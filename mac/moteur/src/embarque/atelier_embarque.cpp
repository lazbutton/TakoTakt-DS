// TakoTakt Atelier : le moteur embarqué (voir atelier_embarque.h). Ce que fait principal.cpp pour le programme du Mac, dans
// des fils à lui : le serveur sur la prise de l'app, et le moteur derrière.
#include "embarque/atelier_embarque.h"

#include <algorithm>
#include <atomic>
#include <cerrno>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <mutex>
#include <span>
#include <string>
#include <utility>

#include <fcntl.h>
#include <sys/socket.h>
#include <unistd.h>

#include "embarque/export_ici.h"
#include "embarque/fil.h"
#include "embarque/un_seul.h"
#include "lien/moteur.h"
#include "lien/serveur.h"
#include "materiel/entree_poussee.h"
#include "materiel/midi.h"
#include "materiel/sortie.h"
#include "noyau/modules.h"
#include "noyau/version.h"
#include "outils/importer.h"

using namespace atelier;

struct atelier_moteur {
    std::unique_ptr<embarque::Fil> fil;
    int prise = -1;
    atelier_options options{};
    // Le fil des ordres y tient lieu d'entrée standard : un octet le réveille, sa fermeture l'arrête.
    int vie[2] = {-1, -1};
    std::atomic<bool> tourne{true};
    std::atomic<materiel::EntreePoussee*> micro{nullptr};       // au moteur qui tourne, le temps qu'il tourne

    mutable std::mutex verrou;
    std::condition_variable fait;
    int veille = ATELIER_REVEIL;                    // ce qu'on lui demande
    std::optional<bool> a_lire;                     // et de lire ou d'arrêter, tant que ce n'est pas fait
    std::uint32_t demandes = 0, faites = 0;         // et combien de fois, faites ou non
    atelier_etat etat{};

    ~atelier_moteur() {
        for (const int bout : vie)
            if (bout >= 0) close(bout);
    }
    void tourner();
    int une_ronde(lien::Moteur& moteur);
    void noter(lien::Moteur& moteur);
    void dire_la_lecture(bool joue) const {
        if (options.lecture != nullptr) options.lecture(options.pour, joue ? 1 : 0);
    }
};

namespace {

atelier_moteur* rater(char* ou, std::size_t place, const std::string& pourquoi) {
    if (ou != nullptr && place > 0) std::snprintf(ou, place, "%s", pourquoi.c_str());
    return nullptr;
}

// Ce que l'app connaissait de la structure en se compilant ; le reste, à zéro.
template <typename S>
S pris(const S* de) {
    S s{};
    if (de != nullptr) std::memcpy(&s, de, std::min<std::size_t>(de->taille, sizeof s));
    return s;
}

}  // namespace

int atelier_moteur::une_ronde(lien::Moteur& moteur) {
    std::unique_lock l(verrou);
    const std::uint32_t celle_la = demandes;
    const int dort = veille;
    const std::optional<bool> lire = std::exchange(a_lire, std::nullopt);
    l.unlock();
    if (celle_la != faites) {
        moteur.derriere(dort == ATELIER_DERRIERE);
        if (dort != ATELIER_DERRIERE) moteur.veiller(dort != ATELIER_REVEIL);
    }
    if (lire) moteur.transport(*lire);
    const int delai = moteur.ronde();
    l.lock();
    const std::uint32_t avant = etat.lecture;
    noter(moteur);
    const std::uint32_t apres = etat.lecture;
    faites = celle_la;
    fait.notify_all();
    l.unlock();
    if (apres != avant) dire_la_lecture(apres != 0);
    return delai;
}

// Où il en est, pour atelier_regarder ; le verrou est tenu.
void atelier_moteur::noter(lien::Moteur& moteur) {
    const materiel::Ouverte* o = moteur.ouverte();
    const materiel::Rappel& r = moteur.console().rappel();
    etat.dort = moteur.dort() ? 1 : 0;
    etat.ouverte = o != nullptr ? 1 : 0;
    etat.frequence = o != nullptr ? o->frequence : 0;
    etat.bloc = o != nullptr ? o->bloc : 0;
    etat.retard = o != nullptr ? o->retard + static_cast<std::uint32_t>(moteur.atelier().retard()) : 0;
    etat.facteur = static_cast<std::uint32_t>(moteur.atelier().contexte().facteur);
    etat.fils = static_cast<std::uint32_t>(moteur.atelier().equipe().fils());
    etat.lecture = moteur.lit() ? 1 : 0;
    etat.appels = r.appels();
    etat.decrochages = r.decrochages();
}

void atelier_moteur::tourner() {
    // Une exception qui sortirait d'ici fermerait l'app. Le moteur seul s'arrête, sa prise se ferme, et l'app en relance un.
    try {
        const bool avec_son = (options.drapeaux & ATELIER_SANS_CARTE) == 0;
        lien::Serveur serveur(prise, VERSION_MOTEUR);
        lien::OptionsMoteur o;
        o.avec_son = avec_son;
        o.a_zero = (options.drapeaux & ATELIER_A_ZERO) != 0;
        o.plugins = false;
        o.facteur = static_cast<int>(std::min(options.facteur, 8u));
        o.fils = static_cast<int>(std::min(options.fils, 8u));
        lien::Moteur moteur(serveur, o, materiel::creer_sortie(avec_son), materiel::creer_midi(avec_son), std::make_unique<embarque::ExportIci>());
        if (options.micro != nullptr) {
            auto e = std::make_unique<materiel::EntreePoussee>([this](bool oui) { return options.micro(options.pour, oui ? 1 : 0) != 0; });
            micro.store(e.get(), std::memory_order_release);
            moteur.entree(std::move(e));
        }
        serveur.servir(
            vie[0], [&moteur](const msg::Message& m, std::uint16_t code, lien::Serveur&) { moteur.recu(m, code); },
            [this, &moteur] { return une_ronde(moteur); });
    } catch (const std::exception& e) {
        std::fprintf(stderr, "atelier : %s\n", e.what());
    }
    std::unique_lock l(verrou);
    tourne = false;
    etat.ouverte = 0;
    const bool jouait = std::exchange(etat.lecture, 0) != 0;
    fait.notify_all();
    l.unlock();
    // Parti en jouant : plus rien ne se lit.
    if (jouait) dire_la_lecture(false);
}

extern "C" {

atelier_moteur* atelier_lancer(int prise, const atelier_options* options, char* pourquoi, size_t place) {
    int sorte = 0;
    socklen_t taille = sizeof sorte;
    if (getsockopt(prise, SOL_SOCKET, SO_TYPE, &sorte, &taille) != 0 || sorte != SOCK_STREAM) return rater(pourquoi, place, "This is not one end of a stream socket pair");
    if (!embarque::UnSeul::prendre()) return rater(pourquoi, place, embarque::DEJA_UN);
    auto m = std::make_unique<atelier_moteur>();
    m->prise = prise;
    m->options = pris(options);
    m->etat.modules = static_cast<std::uint32_t>(fabrique::inscrits());
    std::string non;
    if (pipe(m->vie) != 0) {
        m->vie[0] = m->vie[1] = -1;
        non = std::strerror(errno);
    } else {
        // Un programme que l'app lancerait (sur un Mac) tiendrait sinon le moteur en vie.
        for (const int bout : m->vie) fcntl(bout, F_SETFD, FD_CLOEXEC);
        m->fil = embarque::Fil::lancer("atelier.ordres", QOS_CLASS_USER_INITIATED, [moi = m.get()] { moi->tourner(); });
        if (m->fil == nullptr) non = "The system has no thread left for the engine";
    }
    if (non.empty()) return m.release();
    embarque::UnSeul::rendre();
    return rater(pourquoi, place, non);
}

void atelier_arreter(atelier_moteur* m) {
    if (m == nullptr) return;
    close(m->vie[1]);
    m->vie[1] = -1;
    m->fil.reset();
    delete m;
    embarque::UnSeul::rendre();
}

int atelier_tourne(const atelier_moteur* m) { return m != nullptr && m->tourne ? 1 : 0; }

void atelier_veille(atelier_moteur* m, int dort) {
    if (m == nullptr) return;
    std::unique_lock l(m->verrou);
    m->veille = dort;
    const std::uint32_t celle_la = ++m->demandes;
    const char c = 1;
    if (write(m->vie[1], &c, 1) != 1) return;
    m->fait.wait(l, [&] { return !m->tourne || static_cast<std::int32_t>(m->faites - celle_la) >= 0; });
}

void atelier_lecture(atelier_moteur* m, int lire) {
    if (m == nullptr) return;
    const std::lock_guard l(m->verrou);
    m->a_lire = lire != 0;
    const char c = 1;
    // Un tuyau plein le réveille déjà ; fermé, il n'y a plus personne.
    if (write(m->vie[1], &c, 1) != 1) return;
}

void atelier_entree(atelier_moteur* m, const float* const* trames, uint32_t n, uint32_t canaux, double frequence, uint64_t heure) {
    if (m == nullptr) return;
    if (materiel::EntreePoussee* e = m->micro.load(std::memory_order_acquire)) e->donner(trames, n, canaux, frequence, heure);
}

void atelier_regarder(const atelier_moteur* m, atelier_etat* etat) {
    if (m == nullptr || etat == nullptr) return;
    const std::uint32_t taille = etat->taille;
    const std::lock_guard l(m->verrou);
    std::memcpy(etat, &m->etat, std::min<std::size_t>(taille, sizeof *etat));
    etat->taille = taille;
}

char* atelier_importer(const uint8_t* sds, size_t octets, const char* fichier, size_t* longueur) {
    if (longueur != nullptr) *longueur = 0;
    if (sds == nullptr) return nullptr;
    const std::string json = outils::importer_json({sds, octets}, fichier != nullptr ? fichier : "");
    auto* rendu = json.empty() ? nullptr : static_cast<char*>(std::malloc(json.size() + 1));
    if (rendu == nullptr) return nullptr;
    std::memcpy(rendu, json.c_str(), json.size() + 1);
    if (longueur != nullptr) *longueur = json.size();
    return rendu;
}

void atelier_liberer(void* rendu) { std::free(rendu); }

const char* atelier_version(void) { return VERSION_MOTEUR; }

}
