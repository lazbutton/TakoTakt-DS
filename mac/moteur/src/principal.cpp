// TakoTakt Atelier : le moteur sonore.
//
//   atelier-moteur --prise <chemin> [--sans-son]
//   atelier-moteur --version
//   atelier-moteur --rendre, --importer, --demo, --midi : sans l'app (outils/commandes.h)
//
// L'app le lance, lui écrit un secret sur l'entrée standard (une ligne), puis garde cette entrée
// ouverte : fermée, le moteur s'arrête. Le moteur ouvre sa prise, écrit « pret » sur sa sortie, et
// attend le bonjour de l'app (mac/contrats/messages.json).
//
// Ce qu'il fait de chaque message est dans lien/moteur.cpp. Avec --sans-son (tous les essais), aucune
// carte ne s'ouvre : tout avance à la même heure, et le son se perd.

#include <cstdio>
#include <cstring>
#include <string>

#include <unistd.h>

#include "lien/moteur.h"
#include "lien/serveur.h"
#include "noyau/version.h"
#include "outils/commandes.h"

using namespace atelier;

namespace {

// Le secret : la première ligne de l'entrée standard, lue octet par octet pour n'en pas prendre plus.
bool lire_secret(std::string& secret) {
    char c = 0;
    while (secret.size() < 256) {
        ssize_t n = read(STDIN_FILENO, &c, 1);
        if (n <= 0) return false;
        if (c == '\n') return secret.size() >= 16;
        secret.push_back(c);
    }
    return false;
}

}  // namespace

int main(int argc, char** argv) {
    int code = 0;
    if (outils::commande(argc, argv, code)) return code;
    std::string chemin;
    bool avec_son = true;
    for (int i = 1; i < argc; i++) {
        if (std::strcmp(argv[i], "--version") == 0) {
            std::printf("%s\n", VERSION_MOTEUR);
            return 0;
        }
        if (std::strcmp(argv[i], "--prise") == 0 && i + 1 < argc) {
            chemin = argv[++i];
        } else if (std::strcmp(argv[i], "--sans-son") == 0) {
            avec_son = false;
        } else {
            std::fprintf(stderr, "atelier-moteur : « %s » inconnu\n", argv[i]);
            return 2;
        }
    }
    if (chemin.empty()) {
        std::fprintf(stderr, "atelier-moteur --prise <chemin> [--sans-son] | --version\n%s", outils::AIDE_COMMANDES);
        return 2;
    }
    std::string secret;
    if (!lire_secret(secret)) {
        std::fprintf(stderr, "atelier-moteur : pas de secret sur l'entrée standard\n");
        return 2;
    }
    lien::installer_signaux();
    lien::Serveur serveur(chemin, secret, VERSION_MOTEUR);
    std::string pourquoi;
    if (!serveur.ouvrir(pourquoi)) {
        std::fprintf(stderr, "atelier-moteur : la prise ne s'ouvre pas : %s\n", pourquoi.c_str());
        return 1;
    }
    std::printf("pret\n");
    std::fflush(stdout);
    lien::Moteur moteur(serveur, avec_son);
    serveur.servir(
        STDIN_FILENO, [&moteur](const msg::Message& m, std::uint16_t c, lien::Serveur&) { moteur.recu(m, c); },
        [&moteur] { return moteur.ronde(); });
    return 0;
}
