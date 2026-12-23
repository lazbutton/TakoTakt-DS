// TakoTakt Atelier : dix minutes de la démo poussée par le moteur lancé pour de vrai, à l'heure de l'horloge, en
// blocs de 128 trames (S41). « atelier-essais --banc carte_dix_minutes ». Pas un essai : il dure dix minutes, et
// ce qu'il dit dépend de ce que fait la machine.
//
//   SORTIE=muette (par défaut)   la sortie muette du moteur (--sans-son) : un fil ordinaire, à l'heure de l'horloge
//   SORTIE=blackhole             la vraie carte BlackHole, si elle est installée : Core Audio, son groupe de travail,
//                                la priorité du son. Rien ne s'entend (le général est baissé de 60 dB, au cas où
//                                quelque chose écouterait cette carte). Aucune autre carte n'est jamais ouverte.
//   MINUTES=10                   la durée
#include <algorithm>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <variant>
#include <vector>

#include "essai.h"
#include "mesures/morceau.h"
#include "moteur_lance.h"

using namespace atelier;

BANC(carte_dix_minutes) {
    const char* voulue = std::getenv("SORTIE");
    const bool blackhole = voulue != nullptr && std::string(voulue) == "blackhole";
    const double minutes = std::getenv("MINUTES") != nullptr ? std::atof(std::getenv("MINUTES")) : 10;
    essais::Moteur moteur;
    essais::App app;
    if (!moteur.lancer(essais::SECRET, false, !blackhole) || !app.connecter(moteur.chemin) || !app.saluer()) {
        essais::echec(__FILE__, __LINE__, "le moteur ne se lance pas");
        return;
    }
    // La sortie : la muette, ou BlackHole et elle seule.
    std::string id = "muette";
    if (blackhole) {
        app.envoyer(msg::SortiesLire{});
        msg::Sorties s;
        id.clear();
        if (app.guetter(s))
            for (const msg::SortieSon& c : s.liste)
                if (c.nom.find("BlackHole") != std::string::npos) id = c.id;
        if (id.empty()) {
            std::printf("    BlackHole n'est pas installé : rien n'est joué.\n");
            app.envoyer(msg::AuRevoir{});
            return;
        }
    }
    app.envoyer(msg::Sortie{id, 48000, 128});
    msg::Sorties choisie;
    if (!app.guetter(choisie) || choisie.id != id) {
        essais::echec(__FILE__, __LINE__, "la sortie voulue n'est pas celle du moteur : rien n'est joué");
        return;
    }
    std::vector<std::uint8_t> projet = banc::la_demo_poussee().en_trames();
    app.brut(projet);
    app.envoyer(msg::Reglage{GENERAL, 0, reg::id::tranche_volume, -60});
    app.envoyer(msg::Transport{1, 0});

    const auto debut = std::chrono::steady_clock::now();
    auto ecoule = [&debut] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - debut).count(); };
    double part = 0, crete = 0, somme = 0;
    int charges = 0, hors = -1, fils = 0;
    std::uint32_t decrochages = 0;
    bool autre_carte = false;
    msg::Message m;
    while (ecoule() < 60 * minutes && app.recevoir(m) == 1) {
        if (const auto* c = std::get_if<msg::Charge>(&m)) {
            part = std::max(part, static_cast<double>(c->part));
            crete = std::max(crete, static_cast<double>(c->crete));
            somme += c->part;
            charges++;
            // Chaque décrochage, à la demi-seconde où le moteur le dit, avec la charge de cette demi-seconde.
            if (c->decrochages != decrochages)
                std::printf("    à %5.1f s : %u décrochage(s) de plus (charge %.1f %%, pire bloc %.1f %%)\n", ecoule(), c->decrochages - decrochages, 100.0 * c->part,
                            100.0 * c->crete);
            decrochages = c->decrochages;
        } else if (const auto* f = std::get_if<msg::FilsDuSon>(&m)) {
            hors = f->hors_groupe;
            fils = f->fils;
        } else if (const auto* s = std::get_if<msg::Sorties>(&m)) {
            // La carte a changé sous nous : on arrête tout de suite, rien ne doit sortir ailleurs.
            if (s->id != id) {
                autre_carte = true;
                break;
            }
        } else if (const auto* e = std::get_if<msg::Erreur>(&m)) {
            std::printf("    le moteur dit : %s\n", e->texte.c_str());
        }
    }
    const double duree = ecoule();
    app.envoyer(msg::Transport{0, 0});
    app.envoyer(msg::AuRevoir{});
    moteur.attendre_fin();
    std::printf("    la démo poussée sur « %s », 48 kHz, 128 trames, %.1f minutes : %u décrochage%s\n", blackhole ? "BlackHole" : "la sortie muette", duree / 60,
                decrochages, decrochages > 1 ? "s" : "");
    std::printf("    la charge dite à l'app (le fil du son, calcul sur durée) : %.1f %% en moyenne, %.1f %% au plus sur une demi-seconde, %.1f %% au pire bloc\n",
                charges > 0 ? 100 * somme / charges : 0, 100 * part, 100 * crete);
    if (hors >= 0) std::printf("    %d fil(s) de piste sur %d hors du groupe de travail audio\n", hors, fils);
    else if (blackhole) std::printf("    les fils de piste sont entrés dans le groupe de travail audio de la carte\n");
    if (autre_carte) essais::echec(__FILE__, __LINE__, "la carte a changé en cours de route : arrêté");
    VERIFIER(duree >= 60 * minutes - 1);
}
