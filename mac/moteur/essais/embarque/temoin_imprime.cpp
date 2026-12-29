// TakoTakt Atelier : un morceau du Mac, dont les bras sont imprimés, dans le moteur embarqué. Le même programme sur le Mac et
// dans l'iOS d'un simulateur (iphone.sh --imprime) : ce qu'ils écrivent se compare (iphone/essais/comparer.py). Seul le système
// change : c'est lui qui décode l'AAC.
//
//   temoin-imprime <dossier des morceaux (iphone/essais/morceaux.mjs)> <dossier où écrire> <un .sds de la DS> [--carte]
//
// « --carte » : par la vraie sortie, mise à zéro (ATELIER_A_ZERO) ; sinon sans carte. Finit à 0 si tout ce qui se vérifie ici
// va bien.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <string>
#include <string_view>
#include <thread>
#include <variant>
#include <vector>

#include <mach/mach.h>
#include <malloc/malloc.h>
#include <poll.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <unistd.h>

#include "atelier_embarque.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;

namespace {

using Horloge = std::chrono::steady_clock;
double secondes_depuis(Horloge::time_point t) { return std::chrono::duration<double>(Horloge::now() - t).count(); }

int rates = 0;
void verifier(bool bon, const std::string& quoi) {
    std::printf("  %s : %s\n", bon ? "bon" : "ÉCHEC", quoi.c_str());
    rates += bon ? 0 : 1;
}

// Ce que compte iOS pour décider qu'une app en prend trop ; et la crête depuis le lancement.
double memoire_mo(bool crete = false) {
    task_vm_info_data_t i{};
    mach_msg_type_number_t n = TASK_VM_INFO_COUNT;
    if (task_info(mach_task_self(), TASK_VM_INFO, reinterpret_cast<task_info_t>(&i), &n) != KERN_SUCCESS) return -1;
    return static_cast<double>(crete ? i.ledger_phys_footprint_peak : static_cast<std::int64_t>(i.phys_footprint)) / 1e6;
}

// Ce qui est alloué et pas rendu, que l'allocateur en garde ou non les pages.
double alloue_mo() {
    malloc_statistics_t s{};
    malloc_zone_statistics(nullptr, &s);
    return static_cast<double>(s.size_in_use) / 1e6;
}

std::vector<std::uint8_t> octets_de(const std::string& chemin) {
    std::ifstream f(chemin, std::ios::binary);
    std::vector<std::uint8_t> o{std::istreambuf_iterator<char>(f), {}};
    verifier(!o.empty(), chemin.substr(chemin.rfind('/') + 1) + " se lit");
    return o;
}

struct App {
    int fd = -1;
    msg::Decoupeur decoupeur;
    std::vector<std::string> erreurs;
    int erreurs_d_impression = 0;
    float crete = -200;         // du général, la plus haute vue
    double pas = 0;

    void brut(const std::vector<std::uint8_t>& o) const {
        for (std::size_t i = 0; i < o.size();) {
            const ssize_t n = write(fd, o.data() + i, o.size() - i);
            if (n <= 0) return;
            i += static_cast<std::size_t>(n);
        }
    }
    template <typename M>
    void envoyer(const M& m) const {
        std::vector<std::uint8_t> o;
        msg::coder(m, o);
        brut(o);
    }
    // Lit ce que dit le moteur, tant de secondes, ou jusqu'à ce que « bon » soit content de l'un d'eux.
    template <typename F>
    bool ecouter(double secondes, F&& bon) {
        const auto debut = Horloge::now();
        std::vector<std::uint8_t> corps;
        while (secondes_depuis(debut) < secondes) {
            while (decoupeur.suivante(corps)) {
                msg::Message m;
                std::uint16_t code = 0;
                if (msg::decoder(corps, m, code) != msg::Lu::ok) continue;
                if (const auto* e = std::get_if<msg::Erreur>(&m)) {
                    erreurs.push_back(e->texte);
                    erreurs_d_impression += e->code == msg::erreur::impression;
                } else if (const auto* v = std::get_if<msg::Niveaux>(&m); v != nullptr && v->tranches.size() > 7) {
                    crete = std::max(crete, v->tranches[7].crete_g);
                } else if (const auto* p = std::get_if<msg::Position>(&m)) {
                    pas = p->pas_morceau;
                }
                if (bon(m)) return true;
            }
            pollfd f{fd, POLLIN, 0};
            if (poll(&f, 1, 20) <= 0) continue;
            std::uint8_t o[65536];
            const ssize_t n = read(fd, o, sizeof o);
            if (n <= 0) return false;
            decoupeur.ajouter({o, static_cast<std::size_t>(n)});
        }
        return false;
    }
    void ecouter(double secondes) {
        ecouter(secondes, [](const msg::Message&) { return false; });
    }
    // Tout ce qui a été dit jusqu'ici est fait.
    bool fait(double secondes = 60) {
        static std::uint32_t jeton = 0;
        envoyer(msg::Ping{++jeton});
        return ecouter(secondes, [](const msg::Message& m) {
            const auto* p = std::get_if<msg::Pong>(&m);
            return p != nullptr && p->jeton == jeton;
        });
    }
    msg::ExportFini exporter(const msg::Exporter& e) {
        envoyer(e);
        msg::ExportFini f{0, "", "sans réponse"};
        ecouter(240, [&f](const msg::Message& m) {
            const auto* x = std::get_if<msg::ExportFini>(&m);
            if (x != nullptr) f = *x;
            return x != nullptr;
        });
        return f;
    }
};

atelier_etat etat_de(const atelier_moteur* m) {
    atelier_etat e;
    e.taille = sizeof e;
    atelier_regarder(m, &e);
    return e;
}

}  // namespace

int main(int argc, char** argv) {
    setvbuf(stdout, nullptr, _IOLBF, 0);
    std::signal(SIGPIPE, SIG_IGN);
    if (argc < 4) return 2;
    const std::string de = std::string(argv[1]) + "/", vers = std::string(argv[2]) + "/", sds = argv[3];
    const bool carte = argc > 4 && std::string_view(argv[4]) == "--carte";
    mkdir(argv[2], 0755);
    int bouts[2];
    char pourquoi[256] = "";
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, bouts) != 0) return 1;
    atelier_options o = atelier_options_neuves();
    o.drapeaux = carte ? ATELIER_A_ZERO : ATELIER_SANS_CARTE;
    const double nu = memoire_mo();
    atelier_moteur* m = atelier_lancer(bouts[1], &o, pourquoi, sizeof pourquoi);
    if (m == nullptr) {
        std::printf("%s\n", pourquoi);
        return 1;
    }
    App app;
    app.fd = bouts[0];
    app.envoyer(msg::Bonjour{msg::VERSION, "", "temoin"});

    // Un petit morceau joue ; le plein s'ouvre pendant ce temps.
    app.brut(octets_de(de + "demo.trames"));
    app.envoyer(msg::Transport{1, 0});
    verifier(app.fait(), "la démo s'ouvre");
    app.ecouter(2);
    const double demo = memoire_mo();
    const std::vector<std::uint8_t> plein = octets_de(de + "plein.trames");
    // Regardé d'un autre fil, toutes les 5 ms : le rappel du son s'arrête-t-il pendant qu'on décode ?
    std::atomic<bool> ouvre{true};
    double trou = 0, haut = 0;
    const std::uint32_t avant = etat_de(m).decrochages;
    std::thread veilleur([&] {
        std::uint64_t appels = etat_de(m).appels;
        auto depuis = Horloge::now();
        while (ouvre) {
            usleep(5000);
            haut = std::max(haut, memoire_mo());
            if (const std::uint64_t a = etat_de(m).appels; a != appels) {
                appels = a;
                depuis = Horloge::now();
            }
            trou = std::max(trou, secondes_depuis(depuis));
        }
    });
    auto t = Horloge::now();
    app.brut(plein);
    const bool ouvert = app.fait();
    const double ouverture = secondes_depuis(t);
    ouvre = false;
    veilleur.join();
    verifier(ouvert && app.erreurs.empty(), "le morceau plein s'ouvre");
    const double ouvert_mo = memoire_mo();
    std::printf("ouvert en %.2f s ; pendant ce temps le son s'est tu au plus %.0f ms, %u décrochages\n", ouverture, 1000 * trou, etat_de(m).decrochages - avant);
    app.crete = -200;
    app.envoyer(msg::Transport{1, 0});
    app.ecouter(8);
    const atelier_etat e = etat_de(m);
    const double joue = memoire_mo();
    verifier(e.lecture == 1 && app.crete > -40, "il joue");
    verifier(e.decrochages == avant, "sans un décrochage");
    std::printf("il joue : crête %.1f dB, au pas %.1f\n", static_cast<double>(app.crete), app.pas);

    // CATCH : les deux dernières mesures, à ce tempo, sont peut-être plus longues que ce que garde le moteur : une.
    app.envoyer(msg::Attraper{3, 1});
    msg::Attrapee prise;
    app.ecouter(5, [&prise](const msg::Message& x) {
        const auto* p = std::get_if<msg::Attrapee>(&x);
        if (p != nullptr) prise = *p;
        return p != nullptr;
    });
    verifier(prise.jeton == 3 && prise.suite == 0, "CATCH prend une mesure des bras imprimés");
    app.ecouter(1);

    // Un autre morceau : le plein rend sa mémoire.
    app.brut(octets_de(de + "demo.trames"));
    app.fait();
    app.ecouter(2);
    const double rendu = memoire_mo();
    std::printf("mémoire, en Mo : le moteur seul %.0f ; la démo %.0f ; le plein ouvert %.0f (au plus haut %.0f pendant qu'il s'ouvrait), qui joue %.0f ; la démo revenue %.0f\n", demo - nu > 0 ? nu : 0, demo,
                ouvert_mo, haut, joue, rendu);
    // Dix fois : rien ne reste d'une fois sur l'autre. (Compté sur ce qui est alloué : l'allocateur, lui, garde des pages, plus sur
    // le Mac que sous iOS.)
    const std::vector<std::uint8_t> la_demo = octets_de(de + "demo.trames");
    double premiere = 0;
    for (int k = 0; k < 10; k++) {
        app.brut(plein);
        app.fait();
        app.brut(la_demo);
        app.fait();
        app.ecouter(0.5);
        if (k == 1) premiere = alloue_mo();
    }
    const double derniere = alloue_mo();
    std::printf("ouvert et quitté dix fois : %.1f Mo alloués après la deuxième, %.1f après la dixième ; l'app en prend %.0f\n", premiere, derniere, memoire_mo());
    verifier(derniere < premiere + 1, "rien ne s'accumule");

    // L'export, dans le même programme : le tout, puis les pistes ; et le bras dont les notes ont changé. (La démo : ce que rend
    // le moteur du Mac, à l'octet près ; iphone.sh la compare.)
    app.envoyer(msg::Transport{0, 0});
    for (const char* nom : {"demo", "imprime", "change"}) {
        app.brut(octets_de(de + nom + ".trames"));
        verifier(app.fait(), std::string(nom) + " s'ouvre");
        const msg::ExportFini f = app.exporter({vers + nom + ".wav", 0, 0, 48000, 8});
        verifier(f.ok == 1, std::string("l'export de ") + nom + " : " + f.texte);
        const msg::ExportFini p = app.exporter({vers + nom + "-pistes", 1, 0, 48000, 8});
        verifier(p.ok == 1, std::string("ses pistes : ") + p.texte);
    }
    app.brut(plein);
    app.fait();
    t = Horloge::now();
    const msg::ExportFini f = app.exporter({vers + "plein.wav", 0, 0, 48000, 4});
    std::printf("l'export de quatre mesures du plein : %.1f s ; mémoire %.0f Mo, au plus haut depuis le lancement %.0f\n", secondes_depuis(t), memoire_mo(), memoire_mo(true));
    verifier(f.ok == 1, "l'export du plein : " + f.texte);
    verifier(app.erreurs.empty(), app.erreurs.empty() ? "aucune erreur dite" : "une erreur : " + app.erreurs.front());

    // Une boucle abîmée, puis des octets qui n'en sont pas : le moteur le dit ou s'en arrange, et vit.
    for (const char* nom : {"abime", "pas-une-boucle"}) {
        app.erreurs.clear();
        app.erreurs_d_impression = 0;
        app.brut(octets_de(de + nom + ".trames"));
        app.envoyer(msg::Transport{1, 0});
        app.crete = -200;
        verifier(app.fait(), std::string(nom) + " : le moteur répond");
        app.ecouter(2);
        std::printf("  %s : %s ; crête %.1f dB\n", nom, app.erreurs.empty() ? "pas d'erreur" : app.erreurs.front().c_str(), static_cast<double>(app.crete));
        verifier(atelier_tourne(m) != 0 && app.crete > -60 && app.crete < 1, std::string(nom) + " : il joue encore, et du son");
        if (std::string_view(nom) == "pas-une-boucle") verifier(app.erreurs_d_impression == 1, "elle est refusée, et dite");
    }

    // FROM THE DS : un projet de la ROM de sa carte.
    const std::vector<std::uint8_t> projet = octets_de(sds);
    std::size_t n = 0;
    char* json = atelier_importer(projet.data(), projet.size(), "essai.sds", &n);
    std::printf("un projet de la DS en version %d\n", projet.size() > 5 ? projet[4] | projet[5] << 8 : -1);
    verifier(json != nullptr && n > 100, "il se reprend");
    if (json != nullptr) std::ofstream(vers + "ds.json", std::ios::binary).write(json, static_cast<std::streamsize>(n));
    atelier_liberer(json);

    atelier_arreter(m);
    close(bouts[0]);
    std::printf("%d échec%s\n", rates, rates > 1 ? "s" : "");
    return rates == 0 ? 0 : 1;
}
