// TakoTakt Atelier : ce que le moteur dit sans qu'on le lui demande, et qu'il taisait (S46) : les verrous qui n'ont
// pas de place, une piste coupée quand la carte est fermée.
#include <cstddef>
#include <cstdint>
#include <memory>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/verrous.h"
#include "moteur_lance.h"
#include "protocole_gen.h"
#include "registre_gen.h"
#include "sequence/morceau.h"

using namespace atelier;
using atelier::lien::Verrous;

namespace {

constexpr std::size_t PLACE = sequence::Morceau::VERROUS;

struct Scene {
    essais::Moteur moteur;
    essais::App app;
    bool prete = false;
    Scene() { prete = moteur.lancer() && app.connecter(moteur.chemin) && app.saluer(); }
};

// « combien » verrous d'adresses différentes : sur chaque pas des quatre pistes, chaque réglage de l'instrument.
std::vector<msg::Verrou> des_verrous(std::size_t combien) {
    std::vector<msg::Verrou> v;
    for (std::size_t k = 0; k < reg::NB_REGLAGES; k++) {
        const reg::Reglage& r = reg::REGLAGES[k];
        if (!r.se_verrouille || r.portee != reg::Portee::son) continue;
        for (std::uint8_t t = 0; t < 4; t++)
            for (std::uint16_t pas = 0; pas < 64; pas++) {
                if (v.size() == combien) return v;
                msg::Verrou x;
                x.tranche = t;
                x.pas = pas;
                x.pose = 1;
                x.cible_rang = 0;
                x.cible_id = r.code;
                x.valeur = r.min;
                v.push_back(x);
            }
    }
    return v;
}

Verrous::Adresse adresse(const msg::Verrou& v) { return {v.tranche, v.pas, v.cible_rang, v.cible_id}; }

}  // namespace

ESSAI(lien_les_verrous_de_trop_attendent_une_place) {
    // Ce que dit Verrous est ce que fait le morceau : il prend tout ce qu'on lui donne, et rien ne s'y perd.
    const std::vector<msg::Verrou> tous = des_verrous(PLACE + 5);
    VERIFIER(tous.size() == PLACE + 5);
    const auto morceau = std::make_unique<sequence::Morceau>();
    Verrous v;
    auto donner = [&morceau](const Verrous::Verrou& x) {
        const auto& [t, pas, rang, id] = x.ou;
        return morceau->verrouiller(t, pas, rang, id, x.valeur);
    };
    std::size_t pris = 0;
    bool tout_tient = true;
    for (const msg::Verrou& x : tous)
        if (v.poser(adresse(x), x.valeur)) {
            pris++;
            tout_tient = tout_tient && donner({adresse(x), x.valeur});
        }
    VERIFIER(pris == PLACE && tout_tient && v.en_attente() == 5);
    // Déjà posé, il change de valeur sans prendre de place ; un de ceux qui attendent, redit, attend toujours.
    VERIFIER(v.poser(adresse(tous[0]), 1) && donner({adresse(tous[0]), 1}));
    VERIFIER(!v.poser(adresse(tous[PLACE]), 1) && v.en_attente() == 5);
    // Une place rendue : l'un d'eux la prend. Celui qu'on relâche pendant qu'il attend n'en rend aucune.
    std::optional<Verrous::Verrou> prochain;
    VERIFIER(!v.relacher(adresse(tous[PLACE + 4]), prochain) && !prochain && v.en_attente() == 4);
    for (std::size_t k = 0; k < 4; k++) {
        prochain.reset();
        VERIFIER(v.relacher(adresse(tous[k]), prochain) && prochain);
        VERIFIER(morceau->deverrouiller(tous[k].tranche, tous[k].pas, tous[k].cible_rang, tous[k].cible_id));
        VERIFIER(prochain && donner(*prochain));
    }
    prochain.reset();
    VERIFIER(v.en_attente() == 0 && v.relacher(adresse(tous[9]), prochain) && !prochain);
}

ESSAI(moteur_dit_les_verrous_de_trop) {
    Scene s;
    VERIFIER(s.prete);
    const std::vector<msg::Verrou> tous = des_verrous(PLACE + 3);
    s.app.envoyer(msg::ProjetDebut{});
    for (std::size_t k = 0; k < PLACE + 1; k++) s.app.envoyer(tous[k]);
    s.app.envoyer(msg::ProjetFin{});
    // Dans un projet entier, puis en réglant.
    msg::Erreur e;
    VERIFIER(s.app.guetter(e) && e.code == msg::erreur::verrous && e.texte.starts_with("1 "));
    s.app.envoyer(tous[PLACE + 1]);
    VERIFIER(s.app.guetter(e) && e.code == msg::erreur::verrous && e.texte.starts_with("2 "));
    // Le même, qu'on règle : il ne se redit pas. Le suivant, si : c'est le premier qu'on entend.
    for (int fois = 0; fois < 5; fois++) s.app.envoyer(tous[PLACE + 1]);
    s.app.envoyer(tous[PLACE + 2]);
    VERIFIER(s.app.guetter(e) && e.texte.starts_with("3 "));
    s.app.envoyer(msg::AuRevoir{});
    VERIFIER(s.moteur.attendre_fin() == 0);
}

ESSAI(moteur_dit_une_coupure_carte_fermee) {
    // Rien n'a joué : la carte est fermée, aucune place ne dira ce que laissent jouer les coupures.
    Scene s;
    VERIFIER(s.prete);
    s.app.envoyer(msg::ProjetDebut{});
    s.app.envoyer(msg::ProjetFin{});
    // (Un projet le dit deux fois : on attend la valeur, pas le message.)
    using Octets = std::vector<std::uint8_t>;
    msg::Jouent j;
    auto pistes = [&](const Octets& v) { return s.app.guetter(j, [&v](const msg::Jouent& x) { return x.pistes == v; }); };
    VERIFIER(pistes(Octets(5, 1)));
    s.app.envoyer(msg::Reglage{2, 0, reg::id::tranche_muet, 1});
    VERIFIER(pistes({1, 1, 0, 1, 1}));
    s.app.envoyer(msg::Reglage{reg::tranche::batterie, 1, reg::id::fut_jeu_muet, 1});
    VERIFIER(s.app.guetter(j) && j.futs == (Octets{1, 0, 1, 1, 1, 1, 1, 1}));
    s.app.envoyer(msg::Reglage{2, 0, reg::id::tranche_muet, 0});
    VERIFIER(pistes(Octets(5, 1)));
    s.app.envoyer(msg::AuRevoir{});
    VERIFIER(s.moteur.attendre_fin() == 0);
}
