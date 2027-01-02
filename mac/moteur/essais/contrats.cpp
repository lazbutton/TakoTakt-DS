// TakoTakt Atelier : les contrats vus du C++. Chaque vecteur de mac/contrats/vecteurs/ est relu et
// réécrit à l'identique ; le registre tient ses promesses.
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <span>
#include <string>
#include <vector>

#include <malloc/malloc.h>

#include "essai.h"
#include "mesures/banc.h"
#include "protocole_gen.h"
#include "noyau/bloc.h"
#include "registre_gen.h"
#include "vecteurs_gen.h"

using namespace atelier;

ESSAI(registre_trie_et_sans_double) {
    VERIFIER(reg::NB_REGLAGES > 400);
    for (std::size_t i = 1; i < reg::NB_REGLAGES; i++) VERIFIER(reg::REGLAGES[i - 1].code < reg::REGLAGES[i].code);
    for (const reg::Reglage& r : reg::REGLAGES) {
        VERIFIER(reg::trouver(r.code) == &r);
        VERIFIER(reg::trouver(std::string_view(r.id)) == &r);
        VERIFIER(r.min < r.max);
        VERIFIER(r.defaut >= r.min && r.defaut <= r.max);
    }
    VERIFIER(reg::trouver(std::uint16_t{0}) == nullptr);
    VERIFIER(reg::trouver(std::uint16_t{65535}) == nullptr);
    VERIFIER(reg::trouver(std::string_view("rien.du_tout")) == nullptr);
    const reg::Reglage* coupure = reg::trouver(reg::id::filtre1_coupure);
    VERIFIER(coupure != nullptr && std::strcmp(coupure->id, "filtre1.coupure") == 0);
    VERIFIER(reg::NB_EFFETS == 26);
}

ESSAI(registre_jauge_aller_et_retour) {
    // Toute la course de chaque réglage : la valeur reste dans ses bornes, et la jauge revient au même endroit.
    for (const reg::Reglage& r : reg::REGLAGES) {
        VERIFIER_PROCHE(reg::de_norme(r, 0), r.min, 1e-9);
        VERIFIER_PROCHE(reg::de_norme(r, 1), r.max, 1e-9 * (1 + std::fabs(r.max)));
        double avant = r.min;
        for (int i = 0; i <= 64; i++) {
            double t = i / 64.0;
            double v = reg::de_norme(r, t);
            VERIFIER(v >= r.min && v <= r.max);
            VERIFIER(v >= avant);
            avant = v;
            if (r.genre == reg::Genre::continu && (r.plancher == 0 || v >= r.plancher))
                VERIFIER_PROCHE(reg::vers_norme(r, v), t, 1e-9);
        }
        VERIFIER(reg::borner(r, r.max + 1e6) == r.max);
        VERIFIER(reg::borner(r, r.min - 1e6) == r.min);
        VERIFIER(reg::borner(r, std::nan("")) == r.defaut);
    }
}

ESSAI(registre_adresses) {
    const reg::Reglage& coupure = *reg::trouver(reg::id::filtre1_coupure);
    VERIFIER(reg::adresse_valide(coupure, reg::tranche::accords, 0));
    VERIFIER(!reg::adresse_valide(coupure, reg::tranche::batterie, 0));
    VERIFIER(!reg::adresse_valide(coupure, reg::tranche::accords, 1));
    VERIFIER(!reg::adresse_valide(coupure, reg::tranche::morceau, 0));
    const reg::Reglage& tempo = *reg::trouver(reg::id::morceau_tempo);
    VERIFIER(reg::adresse_valide(tempo, reg::tranche::morceau, 0));
    VERIFIER(!reg::adresse_valide(tempo, reg::tranche::accords, 0));
    const reg::Reglage& frappe = *reg::trouver(reg::id::frappe_actif);
    // 2 048 frappes : les pas A à D de chaque fût, puis, après les 512 d'avant, les pas E à H, I à L, M à P.
    VERIFIER(reg::adresse_valide(frappe, reg::tranche::batterie, 32 * 64 - 1));
    VERIFIER(!reg::adresse_valide(frappe, reg::tranche::batterie, 32 * 64));
    const reg::Reglage& gain = *reg::trouver(reg::id::saturation_gain);
    VERIFIER(reg::adresse_valide(gain, reg::tranche::general, 7));
    VERIFIER(!reg::adresse_valide(gain, reg::tranche::general, 8));
    VERIFIER(!reg::adresse_valide(gain, reg::tranche::NOMBRE, 0));
    // Après ses huit effets, une piste d'instrument a la place de son synthé en plugin (S641) : à lui seul, et à elle seule.
    const reg::Reglage& bouton = *reg::trouver(reg::id::plugin_bouton1);
    for (std::uint8_t t = 0; t < reg::tranche::NOMBRE; t++) VERIFIER(reg::adresse_valide(bouton, t, 8) == est_instrument(t) && !reg::adresse_valide(bouton, t, 9) && !reg::adresse_valide(gain, t, 8));
    // Les trois pistes de plus, après le général : tout ce qu'a un instrument, et les fûts du kit qu'elle peut être (S116) ;
    // rien du général.
    VERIFIER(reg::tranche::piste6 == 8 && reg::tranche::piste8 == 10 && reg::tranche::NOMBRE == 11);
    VERIFIER(reg::nb::pistes == 8 && reg::nb::pistes_ds == 5);
    for (const std::uint8_t t : {reg::tranche::piste6, reg::tranche::piste7, reg::tranche::piste8}) {
        for (const std::uint16_t id : {reg::id::filtre1_coupure, reg::id::motif_sens, reg::id::piste_cote, reg::id::pas_actif, reg::id::macro_valeur,
                                       reg::id::fil_quantite, reg::id::saturation_gain, reg::id::tranche_volume, reg::id::suiveur_source, reg::id::piste_sorte,
                                       reg::id::frappe_actif, reg::id::fut_modele, reg::id::fut_jeu_muet})
            VERIFIER(reg::adresse_valide(*reg::trouver(id), t, 0));
        for (const std::uint16_t id : {reg::id::general_plafond, reg::id::morceau_tempo}) VERIFIER(!reg::adresse_valide(*reg::trouver(id), t, 0));
    }
    // Un kit vit sur toute tranche de piste, et sur aucune autre ; la batterie, elle, n'est jamais un instrument.
    for (std::uint8_t t = 0; t < reg::tranche::NOMBRE; t++) {
        const bool piste = est_piste(t);
        VERIFIER(reg::adresse_valide(frappe, t, 32 * 64 - 1) == piste && !reg::adresse_valide(frappe, t, 32 * 64));
        VERIFIER(reg::adresse_valide(*reg::trouver(reg::id::fut_corps_accord), t, 7) == piste);
        VERIFIER(reg::adresse_valide(*reg::trouver(reg::id::pas_actif), t, 0) == est_instrument(t));
    }
    VERIFIER(reg::trouver(reg::id::piste_sorte)->defaut == 0);      // sans rien dire, une piste reste ce qu'elle était
    // Entre les deux, les retours et le général ne sont pas des pistes.
    for (const std::uint8_t t : {reg::tranche::echo, reg::tranche::reverbe, reg::tranche::general}) VERIFIER(!reg::adresse_valide(*reg::trouver(reg::id::motif_sens), t, 0));
}

ESSAI(vecteurs_valeurs) {
    VERIFIER(essais::NB_VECTEURS_VALEURS > 100);
    for (std::size_t i = 0; i < essais::NB_VECTEURS_VALEURS; i++) {
        const essais::VecteurValeur& x = essais::VECTEURS_VALEURS[i];
        const reg::Reglage* r = reg::trouver(std::string_view(x.id));
        VERIFIER(r != nullptr);
        if (r == nullptr) continue;
        reg::Ecrit e = reg::ecrire(*r, x.valeur);
        VERIFIER_TEXTE(std::string(x.id) + " : " + e.texte, std::string(x.id) + " : " + x.texte);
        VERIFIER_TEXTE(std::string(x.id) + " : " + e.unite, std::string(x.id) + " : " + x.unite);
        // La place d'un choix bouge quand on en ajoute un : seule son écriture est promise.
        if (r->genre == reg::Genre::choix) continue;
        VERIFIER_PROCHE(reg::vers_norme(*r, x.valeur), x.norme, 1e-9);
        VERIFIER_PROCHE(reg::de_norme(*r, x.norme), x.retour, 1e-9 * (1 + std::fabs(x.retour)));
    }
}

ESSAI(vecteurs_trames) {
    std::size_t faits = essais::verifier_trames(
        [](const char* nom, const char* quoi) { essais::echec(__FILE__, __LINE__, std::string(nom) + " : " + quoi); });
    VERIFIER(faits == essais::NB_VECTEURS_TRAMES);
    VERIFIER(faits >= 36);
}

ESSAI(protocole_trames_en_morceaux) {
    // Trois trames arrivées octet par octet, puis d'un bloc, se découpent pareil.
    std::vector<std::uint8_t> flot;
    msg::coder(msg::Ping{7}, flot);
    msg::coder(msg::Reglage{0, 0, reg::id::filtre1_coupure, 3300.0}, flot);
    msg::coder(msg::Erreur{3, "illisible"}, flot);
    for (int passe = 0; passe < 2; passe++) {
        msg::Decoupeur d;
        std::vector<msg::Message> lus;
        std::vector<std::uint8_t> corps;
        auto vider = [&] {
            while (d.suivante(corps)) {
                msg::Message m;
                std::uint16_t code = 0;
                VERIFIER(msg::decoder(corps, m, code) == msg::Lu::ok);
                lus.push_back(m);
            }
        };
        if (passe == 0) {
            for (std::uint8_t o : flot) {
                d.ajouter({&o, 1});
                vider();
            }
        } else {
            d.ajouter(flot);
            vider();
        }
        VERIFIER(!d.casse());
        VERIFIER(lus.size() == 3);
        if (lus.size() != 3) continue;
        VERIFIER(std::get<msg::Ping>(lus[0]) == msg::Ping{7});
        VERIFIER(std::get<msg::Reglage>(lus[1]).valeur == 3300.0);
        VERIFIER(std::get<msg::Erreur>(lus[2]).texte == "illisible");
    }
}

ESSAI(protocole_inconnu_et_illisible) {
    msg::Message m;
    std::uint16_t code = 0;
    // Un code inconnu se saute, et dit son code.
    std::vector<std::uint8_t> inconnu = {0xE7, 0x03, 1, 2, 3};
    VERIFIER(msg::decoder(inconnu, m, code) == msg::Lu::inconnu);
    VERIFIER(code == 999);
    VERIFIER(std::holds_alternative<std::monostate>(m));
    // Un réglage tronqué est illisible, sans rien lire au-delà.
    std::vector<std::uint8_t> trame;
    msg::coder(msg::Reglage{1, 2, 3, 4.0}, trame);
    for (std::size_t n = 0; n + 4 < trame.size(); n++) {
        std::span<const std::uint8_t> court(trame.data() + 4, n);
        VERIFIER(msg::decoder(court, m, code) == msg::Lu::illisible);
    }
    // Une liste qui annonce plus qu'elle ne porte aussi.
    std::vector<std::uint8_t> liste = {13, 0, 0, 0xFF, 0xFF};
    VERIFIER(msg::decoder(liste, m, code) == msg::Lu::illisible);
    // Une longueur impossible casse le découpeur.
    msg::Decoupeur d;
    std::vector<std::uint8_t> fou = {0xFF, 0xFF, 0xFF, 0xFF, 0, 0};
    std::vector<std::uint8_t> corps;
    d.ajouter(fou);
    VERIFIER(!d.suivante(corps));
    VERIFIER(d.casse());
}

// Un flot sans pause, où une trame est toujours en cours : ce qui est lu ne reste pas en mémoire.
ESSAI(protocole_un_flot_sans_fin_ne_s_entasse_pas) {
    std::vector<std::uint8_t> une;
    msg::coder(msg::DsProjet{{std::vector<std::uint8_t>(10007, 7)}}, une);
    msg::Decoupeur d;
    std::vector<std::uint8_t> corps;
    d.ajouter(std::span(une).first(5));
    auto en_cours = [] {
        malloc_statistics_t s{};
        malloc_zone_statistics(nullptr, &s);
        return s.size_in_use;
    };
    const std::size_t avant = en_cours();
    int lues = 0;
    for (int i = 0; i < 4000; i++) {        // quarante mégaoctets, à cheval
        std::vector<std::uint8_t> suite(une.begin() + 5, une.end());
        suite.insert(suite.end(), une.begin(), une.begin() + 5);
        d.ajouter(suite);
        while (d.suivante(corps)) lues++;
    }
    VERIFIER(lues == 4000 && !d.casse());
    // Sous AddressSanitizer, ce qui est rendu reste un temps de côté : le compte de la mémoire n'y dit rien.
    VERIFIER(banc::sous_sanitaire() || en_cours() < avant + (4u << 20));
}

// Ce qui porte [[clang::nonblocking]] ne peut rien appeler qui attende : -Wfunction-effects le refuse
// à la compilation, RealtimeSanitizer à l'exécution (make -C mac essais le lance s'il trouve LLVM).
static double comme_le_fil_du_son(std::uint16_t code, double t) noexcept [[clang::nonblocking]] {
    const reg::Reglage* r = reg::trouver(code);
    if (r == nullptr) return 0;
    return reg::vers_norme(*r, reg::borner(*r, reg::de_norme(*r, t)));
}

ESSAI(registre_sans_attente) {
    VERIFIER_PROCHE(comme_le_fil_du_son(reg::id::filtre1_coupure, 0.5), 0.5, 1e-12);
    VERIFIER_PROCHE(comme_le_fil_du_son(reg::id::tranche_volume, 0.83), 0.83, 1e-12);
    VERIFIER(comme_le_fil_du_son(65535, 0.5) == 0);
}
