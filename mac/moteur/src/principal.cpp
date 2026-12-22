// TakoTakt Atelier : le moteur sonore.
//
//   atelier-moteur --prise <chemin> [--sans-son]
//   atelier-moteur --version
//
// L'app le lance, lui écrit un secret sur l'entrée standard (une ligne), puis garde cette entrée
// ouverte : fermée, le moteur s'arrête. Le moteur ouvre sa prise, écrit « pret » sur sa sortie, et
// attend le bonjour de l'app (mac/contrats/messages.json).
//
// Pour l'instant il ne fait que répondre : le son, la console DS et le séquenceur sont les fiches
// suivantes de mac/PLAN.md. Ce qu'il reçoit sans encore savoir le faire, il le note par « ignore ».

#include <cstdio>
#include <cstring>
#include <string>

#include <unistd.h>

#include "lien/serveur.h"
#include "noyau/version.h"
#include "registre_gen.h"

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

void recu(const msg::Message& m, std::uint16_t code, lien::Serveur& serveur) {
    auto regler = [&serveur](std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) {
        const reg::Reglage* r = reg::trouver(id);
        if (r == nullptr) serveur.envoyer(msg::Ignore{0, tranche, rang, id});
        else if (!reg::adresse_valide(*r, tranche, rang))
            serveur.envoyer(msg::Erreur{msg::erreur::adresse, std::string("hors de sa portée : ") + r->id});
    };
    if (const auto* r = std::get_if<msg::Reglage>(&m)) {
        regler(r->tranche, r->rang, r->id);
    } else if (const auto* l = std::get_if<msg::Reglages>(&m)) {
        for (const msg::Valeur& v : l->valeurs) regler(l->tranche, v.rang, v.id);
    } else {
        // Un message d'une fiche à venir, ou d'un code inconnu : noté, jamais une erreur.
        serveur.envoyer(msg::Ignore{1, 0, 0, code});
    }
}

}  // namespace

int main(int argc, char** argv) {
    std::string chemin;
    for (int i = 1; i < argc; i++) {
        if (std::strcmp(argv[i], "--version") == 0) {
            std::printf("%s\n", VERSION_MOTEUR);
            return 0;
        }
        if (std::strcmp(argv[i], "--prise") == 0 && i + 1 < argc) {
            chemin = argv[++i];
        } else if (std::strcmp(argv[i], "--sans-son") == 0) {
            // Les essais : aucune carte son n'est ouverte. Il n'y en a pas encore à ouvrir.
        } else {
            std::fprintf(stderr, "atelier-moteur : « %s » inconnu\n", argv[i]);
            return 2;
        }
    }
    if (chemin.empty()) {
        std::fprintf(stderr, "atelier-moteur --prise <chemin> [--sans-son] | --version\n");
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
    serveur.servir(STDIN_FILENO, recu);
    return 0;
}
