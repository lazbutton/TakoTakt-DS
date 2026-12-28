// TakoTakt Atelier : le moteur embarqué dans un vrai iOS, sans page ni app (S401). Compilé par « make -C mac moteur-ios »
// (embarque-temoin), et lancé dans un simulateur déjà démarré :
//
//   atelier-essais --banc embarque_trames          écrit les morceaux : build/temoin/demo.trames…
//   xcrun simctl spawn <identifiant> <chemin entier de embarque-temoin> <chemin entier de demo.trames> [secondes]
//
// La vraie sortie d'iOS s'ouvre et le moteur calcule tout, mais rien ne s'entend (ATELIER_A_ZERO). Le morceau joue tant de
// secondes ; aux deux tiers, un faux appel, comme l'annoncerait iOS : la lecture s'arrête, sa fin ne la rend pas, un geste la
// relance (S452). Finit à 0 si c'est bien le cas, si le son n'a manqué à aucun moment, et si la veille s'est tue.
#include <algorithm>
#include <chrono>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <string>
#include <variant>
#include <vector>

#include <AVFAudio/AVFAudio.h>
#include <poll.h>
#include <sys/socket.h>
#include <unistd.h>

#include "atelier_embarque.h"
#include "protocole_gen.h"

namespace {

using Horloge = std::chrono::steady_clock;

struct Vu {
    double pas = 0, crete_db = -200;
    float charge = 0, pire = 0;
    int positions = 0;
};

struct App {
    int fd = -1;
    atelier::msg::Decoupeur decoupeur;
    Vu vu;

    template <typename M>
    void envoyer(const M& m) {
        std::vector<std::uint8_t> o;
        atelier::msg::coder(m, o);
        brut(o);
    }
    void brut(const std::vector<std::uint8_t>& o) const {
        for (std::size_t i = 0; i < o.size();) {
            const ssize_t n = write(fd, o.data() + i, o.size() - i);
            if (n <= 0) return;
            i += static_cast<std::size_t>(n);
        }
    }
    // Lit ce que dit le moteur pendant ce temps.
    void ecouter(double secondes) {
        using namespace atelier;
        const auto fin = Horloge::now() + std::chrono::duration<double>(secondes);
        while (Horloge::now() < fin) {
            pollfd f{fd, POLLIN, 0};
            if (poll(&f, 1, 20) <= 0) continue;
            std::uint8_t o[65536];
            const ssize_t n = read(fd, o, sizeof o);
            if (n <= 0) return;
            decoupeur.ajouter({o, static_cast<std::size_t>(n)});
            std::vector<std::uint8_t> corps;
            while (decoupeur.suivante(corps)) {
                msg::Message m;
                std::uint16_t code = 0;
                if (msg::decoder(corps, m, code) != msg::Lu::ok) continue;
                if (const auto* p = std::get_if<msg::Position>(&m)) {
                    vu.pas = p->pas_morceau;
                    vu.positions++;
                } else if (const auto* c = std::get_if<msg::Charge>(&m)) {
                    vu.charge = std::max(vu.charge, c->part);
                    vu.pire = std::max(vu.pire, c->crete);
                } else if (const auto* v = std::get_if<msg::Niveaux>(&m); v != nullptr && v->tranches.size() > 7) {
                    vu.crete_db = std::max(vu.crete_db, static_cast<double>(v->tranches[7].crete_g));
                } else if (const auto* e = std::get_if<msg::Erreur>(&m)) {
                    std::printf("  le moteur dit : %s\n", e->texte.c_str());
                } else if (const auto* h = std::get_if<msg::FilsDuSon>(&m)) {
                    std::printf("  %d fils sur %d hors du groupe de travail de la sortie\n", h->hors_groupe, h->fils);
                }
            }
        }
    }
};

atelier_etat etat_de(const atelier_moteur* m) {
    atelier_etat e;
    e.taille = sizeof e;
    atelier_regarder(m, &e);
    return e;
}

int rates = 0;
void verifier(bool bon, const char* quoi) {
    std::printf("  %s : %s\n", bon ? "bon" : "ÉCHEC", quoi);
    rates += bon ? 0 : 1;
}

void appel(bool commence) {
    NSDictionary* dit = commence ? @{AVAudioSessionInterruptionTypeKey : @(AVAudioSessionInterruptionTypeBegan)}
                                 : @{
                                       AVAudioSessionInterruptionTypeKey : @(AVAudioSessionInterruptionTypeEnded),
                                       AVAudioSessionInterruptionOptionKey : @(AVAudioSessionInterruptionOptionShouldResume)
                                   };
    [NSNotificationCenter.defaultCenter postNotificationName:AVAudioSessionInterruptionNotification object:AVAudioSession.sharedInstance userInfo:dit];
}

}  // namespace

int main(int argc, char** argv) {
    setvbuf(stdout, nullptr, _IOLBF, 0);
    std::signal(SIGPIPE, SIG_IGN);          // le moteur s'arrête : on le lit à sa prise
    if (argc < 2) return 2;
    const double secondes = argc > 2 ? std::atof(argv[2]) : 60;
    std::ifstream f(argv[1], std::ios::binary);
    const std::vector<std::uint8_t> trames{std::istreambuf_iterator<char>(f), {}};
    if (trames.empty()) {
        std::printf("%s : rien à jouer\n", argv[1]);
        return 2;
    }
    int bouts[2];
    char pourquoi[256] = "";
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, bouts) != 0) return 1;
    atelier_options o = atelier_options_neuves();
    o.drapeaux = ATELIER_A_ZERO;
    atelier_moteur* m = atelier_lancer(bouts[1], &o, pourquoi, sizeof pourquoi);
    if (m == nullptr) {
        std::printf("%s\n", pourquoi);
        return 1;
    }
    App app;
    app.fd = bouts[0];
    app.envoyer(atelier::msg::Bonjour{atelier::msg::VERSION, "", "temoin"});
    app.brut(trames);
    app.envoyer(atelier::msg::Transport{1, 0});
    app.ecouter(1);
    atelier_etat e = etat_de(m);
    std::printf("la sortie : %.0f Hz, %u trames par bloc, %u jusqu'à l'oreille ; %u modules\n", e.frequence, e.bloc, e.retard, e.modules);
    verifier(e.ouverte == 1 && e.appels > 0, "la sortie d'iOS s'ouvre et appelle le moteur");

    const auto debut = Horloge::now();
    const std::uint64_t appels_au_debut = e.appels;
    app.ecouter(std::max(secondes * 2 / 3 - 1, 0.5));
    e = etat_de(m);
    verifier(e.appels > appels_au_debut && e.lecture == 1, "il joue");
    appel(true);
    app.ecouter(0.4);
    const atelier_etat coupee = etat_de(m);
    app.ecouter(0.5);
    verifier(coupee.ouverte == 0 && coupee.lecture == 0 && etat_de(m).appels == coupee.appels, "un appel arrête la lecture et ferme la sortie");
    appel(false);
    app.ecouter(0.7);
    verifier(etat_de(m).ouverte == 0 && etat_de(m).appels == coupee.appels, "l'appel fini, rien ne repart sans un geste");
    app.envoyer(atelier::msg::Transport{1, 0});
    app.ecouter(std::max(secondes / 3 - 1.6, 0.5));
    e = etat_de(m);
    verifier(e.ouverte == 1 && e.lecture == 1 && e.appels != coupee.appels, "un geste le relance");
    const double ici = std::chrono::duration<double>(Horloge::now() - debut).count();
    std::printf("%.1f s à l'horloge, %llu appels, %.1f s de son ; %d positions, le pas %.1f ; crête du général %.1f dB ; charge %.1f %%, au pire %.1f %%\n", ici,
                static_cast<unsigned long long>(e.appels), static_cast<double>(e.appels - appels_au_debut) * e.bloc / e.frequence, app.vu.positions, app.vu.pas,
                app.vu.crete_db, 100 * static_cast<double>(app.vu.charge), 100 * static_cast<double>(app.vu.pire));
    verifier(app.vu.crete_db > -40, "le moteur calcule du son");
    std::printf("%u décrochages\n", e.decrochages);
    verifier(e.decrochages == 0, "aucun décrochage");

    // Le casque change : rien n'a bougé ici, donc rien ne se rouvre. Puis le service audio d'iOS repart de rien : elle se refait.
    [NSNotificationCenter.defaultCenter postNotificationName:AVAudioSessionRouteChangeNotification object:nil];
    app.ecouter(0.3);
    [NSNotificationCenter.defaultCenter postNotificationName:AVAudioSessionMediaServicesWereResetNotification object:nil];
    app.ecouter(0.7);
    const std::uint64_t avant = etat_de(m).appels;
    app.ecouter(0.3);
    verifier(etat_de(m).appels > avant && etat_de(m).ouverte == 1, "le service audio refait, la sortie se rouvre");

    atelier_veille(m, 1);
    const atelier_etat dort = etat_de(m);
    app.ecouter(0.5);
    verifier(dort.ouverte == 0 && etat_de(m).appels == dort.appels, "en veille, plus un appel");
    atelier_veille(m, 0);
    app.ecouter(0.5);
    verifier(etat_de(m).ouverte == 1 && etat_de(m).appels > dort.appels, "au réveil, elle reprend");
    atelier_arreter(m);
    close(bouts[0]);
    std::printf("%d échec%s\n", rates, rates > 1 ? "s" : "");
    return rates == 0 ? 0 : 1;
}
