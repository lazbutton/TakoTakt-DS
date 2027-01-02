// TakoTakt Atelier : le morceau du séquenceur. Ses valeurs sont celles du registre, chaque réglage y a
// sa place, et l'import d'un projet de la DS dit les mêmes réglages que l'app.
#include <regex>
#include <set>
#include <string_view>
#include <tuple>

#include "essai.h"
#include "outils/lecture.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

ESSAI(sequence_chaque_reglage_du_morceau_a_sa_place) {
    // Ceux que le séquenceur n'a pas à connaître : ils ne changent rien à ce qui se joue.
    const std::set<std::string_view> ailleurs = {"morceau.tonique", "morceau.mode",          // l'éditeur d'accords
                                                 "morceau.septiemes"};
    auto m = std::make_unique<seq::Morceau>();
    int pris = 0;
    for (const reg::Reglage& r : reg::REGLAGES) {
        const std::string_view id = r.id;
        const std::string_view module = id.substr(0, id.find('.'));
        const bool a_nous = module == "morceau" || module == "accord" || module == "scene" || module == "motif" || module == "pas" ||
                            module == "frappe" || module == "fut_jeu" || id == "tranche.muet" || id == "tranche.solo" || id == "piste.sorte" || id == "piste.imprime" ||
                            id == "piste.machine" || id == "piste.canal" || id == "piste.entree" || id.substr(0, 8) == "piste.cc";     // où partent ses notes, par où revient son son
        const int tranche = r.portee == reg::Portee::pas || r.portee == reg::Portee::piste || r.portee == reg::Portee::tranche ? 2
                            : (r.portee == reg::Portee::frappe || r.portee == reg::Portee::fut ? 4 : 255);
        const bool attendu = a_nous && !r.retire && !ailleurs.contains(id);
        if (regler(*m, tranche, 0, r.code, r.max) != attendu) echec(__FILE__, __LINE__, std::string(id) + (attendu ? " n'a pas de place" : " ne devrait pas en avoir"));
        pris += attendu ? 1 : 0;
    }
    VERIFIER(pris > 50);
    // Hors de sa portée, ou inconnu : rien.
    VERIFIER(!regler(*m, 4, 0, reg::id::pas_actif, 1));
    VERIFIER(!regler(*m, 0, seq::PAS, reg::id::pas_actif, 1));
    VERIFIER(!regler(*m, 6, 0, reg::id::tranche_muet, 1));
    VERIFIER(!regler(*m, 0, 0, 65535, 1));
    // Dans ses bornes, et arrondi s'il est entier.
    regler(*m, 255, 0, reg::id::morceau_tempo, 1e9);
    VERIFIER(m->tempo == 240);
    regler(*m, 255, 0, reg::id::morceau_tempo, 124.3);
    VERIFIER(m->tempo == 124.3);
    regler(*m, 0, 63, reg::id::pas_note, 60.6);
    VERIFIER(m->pas[0][63].note == 61);
    regler(*m, 4, 2 * 64 + 5, reg::id::frappe_velocite, 77);
    VERIFIER(m->pas[seq::BATTERIE + 2][5].velocite == 77);
    // Un kit de plus a ses frappes à lui, au même rang ; ni la batterie, ni l'instrument de sa piste n'en savent rien.
    VERIFIER(regler(*m, 9, 2 * 64 + 5, reg::id::frappe_velocite, 78) && !regler(*m, 9, 2048, reg::id::frappe_velocite, 78));
    VERIFIER(m->pas[static_cast<std::size_t>(seq::voie_du_fut(9, 2))][5].velocite == 78 && m->pas[seq::BATTERIE + 2][5].velocite == 77);
    VERIFIER(regler(*m, 9, 5, reg::id::frappe_velocite, 79) && m->pas[static_cast<std::size_t>(seq::voie_de(9))][5].velocite == 100);
    regler(*m, 4, 0, reg::id::piste_sorte, 0);
    VERIFIER(m->est_un_kit(4) && !m->est_un_kit(9) && regler(*m, 9, 0, reg::id::piste_sorte, 1) && m->est_un_kit(9));
}

// S802 : seize suites de seize accords, chacune son nombre ; celle d'A garde ses adresses.
ESSAI(sequence_les_suites_d_accords) {
    constexpr std::uint8_t M = reg::tranche::morceau;
    const auto m = std::make_unique<seq::Morceau>();
    for (int suite = 0; suite < seq::SUITES; suite++) {
        const auto i = static_cast<std::uint16_t>(suite == 0 ? reg::id::morceau_nb_accords : reg::id::morceau_nb_accords_b + suite - 1);
        VERIFIER(regler(*m, M, 0, i, 1 + suite));
        for (int k = 0; k < seq::ACCORDS; k++) {
            const auto rang = static_cast<std::uint16_t>(seq::rang_d_accord(suite, k));
            VERIFIER(regler(*m, M, rang, reg::id::accord_fondamentale, (suite + k) % 12) && regler(*m, M, rang, reg::id::accord_duree, 1 + (suite * 3 + k) % 16));
        }
    }
    for (std::size_t suite = 0; suite < seq::SUITES; suite++) {
        VERIFIER(m->nb_accords[suite] == 1 + suite);
        for (std::size_t k = 0; k < seq::ACCORDS; k++) {
            const seq::Accord& a = m->accords[suite * 16 + k];
            VERIFIER(a.fondamentale == (suite + k) % 12 && a.duree == 1 + (suite * 3 + k) % 16);
        }
    }
    VERIFIER(!regler(*m, M, 256, reg::id::accord_fondamentale, 1));
    VERIFIER(regler(*m, M, 15, reg::id::scene_suite, 15) && m->scenes[15].suite == 15 && m->scenes[14].suite == 0);
    VERIFIER(!regler(*m, M, 16, reg::id::scene_suite, 1));
    VERIFIER(regler(*m, M, 0, reg::id::morceau_repart, 1) && m->repart);
    // La suite d'une scène la suit.
    VERIFIER(m->deplacer_scene(15, 0) && m->scenes[0].suite == 15 && m->scenes[15].suite == 0);
}

ESSAI(sequence_un_morceau_neuf_a_les_valeurs_du_registre) {
    const auto m = std::make_unique<seq::Morceau>();
    auto defaut = [](std::uint16_t id) { return reg::trouver(id)->defaut; };
    VERIFIER(m->tempo == defaut(reg::id::morceau_tempo) && m->swing == defaut(reg::id::morceau_swing));
    for (const std::uint8_t n : m->nb_accords) VERIFIER(n == defaut(reg::id::morceau_nb_accords));
    VERIFIER(!m->repart && m->nb_scenes == defaut(reg::id::morceau_nb_scenes));
    for (const seq::Accord& a : m->accords) VERIFIER(a.duree == defaut(reg::id::accord_duree));
    for (const seq::Scene& s : m->scenes) VERIFIER(s.cycle == defaut(reg::id::scene_cycle) && s.jouent == seq::TOUTES && s.suite == 0);
    for (const std::size_t t : LES_PISTES) {
        const seq::Motif& o = m->motifs[t];
        VERIFIER(o.longueur == defaut(reg::id::motif_longueur) && o.division == defaut(reg::id::motif_division) && o.octaves == 1 && o.suit);
    }
    for (std::size_t v = 0; v < seq::VOIES; v++)
        for (const seq::Pas& p : m->pas[v]) {
            VERIFIER(!p.actif && p.velocite == defaut(reg::id::pas_velocite) && p.chance == 100 && p.roulement == 1 && p.verrous == seq::AUCUN_VERROU);
            if (!seq::est_un_fut(static_cast<int>(v))) VERIFIER(p.note == defaut(reg::id::pas_note) && p.duree == defaut(reg::id::pas_duree));
        }
    VERIFIER(m->muets == 0 && m->seules == 0);
}

namespace {

int entier(const Json& j, const char* champ) { return static_cast<int>(j[champ].n); }

void lire_pas(const Json& j, pas_t* pas) {
    for (std::size_t i = 0; i < j.taille(); i++)
        pas[i] = {static_cast<std::uint8_t>(entier(j[i], "on")), static_cast<std::uint8_t>(entier(j[i], "val")), static_cast<std::uint8_t>(entier(j[i], "vel")),
                  static_cast<std::uint8_t>(entier(j[i], "duree")), static_cast<std::uint8_t>(entier(j[i], "prob"))};
}

// Un projet de la DS d'après son vidage (contrats/IMPORT.md) : ce que le séquenceur en lit.
projet_t projet_du_vidage(const Json& j) {
    projet_t p;
    projet_vide(&p);
    auto o = [](int v) { return static_cast<std::uint8_t>(v); };
    p.tempo = static_cast<std::uint16_t>(entier(j, "tempo"));
    p.swing = o(entier(j, "swing"));
    p.nb_accords = o(entier(j, "nb_accords"));
    p.nb_scenes = o(entier(j, "nb_scenes"));
    p.depart = o(entier(j, "depart"));
    p.horloge = o(entier(j, "horloge"));
    p.envoi_horloge = o(entier(j, "envoi_horloge"));
    for (std::size_t i = 0; i < j["accords"].taille(); i++) {
        const Json& a = j["accords"][i];
        p.accords[i] = {o(entier(a, "fond")), o(entier(a, "qualite")), o(entier(a, "renv")), o(entier(a, "voicing")),
                        static_cast<std::int8_t>(entier(a, "octave")), o(entier(a, "duree"))};
    }
    for (std::size_t i = 0; i < j["scenes"].taille(); i++) {
        p.scenes[i].cycle = o(entier(j["scenes"][i], "cycle"));
        p.scenes[i].jouent = o(entier(j["scenes"][i], "jouent"));
    }
    for (std::size_t t = 0; t < NB_PISTES; t++) {
        const Json& s = j["pistes"][t];
        piste_t& pi = p.pistes[t];
        lire_pas(s["pas"], pi.pas);
        pi.longueur = o(entier(s, "longueur"));
        pi.octave = static_cast<std::int8_t>(entier(s, "octave"));
        pi.muet = o(entier(s, "muet"));
        pi.mode = o(entier(s, "mode"));
        pi.etendue = o(entier(s, "etendue"));
    }
    const Json& b = j["batterie"];
    for (std::size_t f = 0; f < NB_FUTS; f++) lire_pas(b["pas"][f], p.batterie.pas[f]);
    p.batterie.longueur = o(entier(b, "longueur"));
    p.batterie.muet = o(entier(b, "muet"));
    p.batterie.muets = o(entier(b, "muets"));
    return p;
}

using Adresse = std::tuple<int, int, std::uint16_t>;

}  // namespace

// contrats/vecteurs/projets/v1_importe.atelier est ce que l'app fait de import_a_la_main.json. Le même
// projet, rempli ici, dit les mêmes réglages : ceux du fichier, et la valeur par défaut pour les autres.
ESSAI(sequence_l_import_est_celui_de_l_app) {
    const std::string dossier = std::string(ATELIER_VECTEURS) + "/projets/";
    // Le lecteur de lecture.h ne prend que des entiers : un nombre à virgule (l'égrenage) passe en texte.
    auto json = [&dossier](const char* nom) {
        const std::vector<std::uint8_t> o = octets_de(dossier + nom);
        return Json::lire(std::regex_replace(std::string(o.begin(), o.end()), std::regex("(: |\\[|, )(-?[0-9]+\\.[0-9]+)"), "$1\"$2\""));
    };
    auto nombre = [](const Json& j) { return j.genre == Json::chaine ? std::atof(j.s.c_str()) : j.n; };
    const Json vidage = json("import_a_la_main.json"), fichier = json("v1_importe.atelier");
    VERIFIER(vidage.genre == Json::objet && fichier.genre == Json::objet);
    if (vidage.genre != Json::objet || fichier.genre != Json::objet) return;

    auto m = std::make_unique<seq::Morceau>();
    std::map<Adresse, double> app;
    auto prendre = [&](int tranche, std::size_t rang, const Json& reglages) {
        for (std::size_t i = 0; i < reglages.noms.size(); i++) {
            const reg::Reglage* r = reg::trouver(std::string_view(reglages.noms[i]));
            if (r != nullptr && regler(*m, tranche, static_cast<int>(rang), r->code, nombre(reglages.valeurs[i])))
                app[{tranche, static_cast<int>(rang), r->code}] = nombre(reglages.valeurs[i]);
        }
    };
    const Json& morceau = fichier["morceau"];
    prendre(255, 0, morceau["reglages"]);
    for (std::size_t i = 0; i < morceau["accords"].taille(); i++) prendre(255, i, morceau["accords"][i]);
    for (std::size_t i = 0; i < morceau["scenes"].taille(); i++) prendre(255, i, morceau["scenes"][i]["reglages"]);
    for (std::size_t t = 0; t < fichier["pistes"].taille(); t++) {
        const Json& p = fichier["pistes"][t];
        prendre(static_cast<int>(t), 0, p["motif"]);
        prendre(static_cast<int>(t), 0, p["tranche"]);
        for (std::size_t i = 0; i < p["pas"].taille(); i++) prendre(static_cast<int>(t), i, p["pas"][i]);
        for (std::size_t f = 0; f < p["futs"].taille(); f++) {
            prendre(static_cast<int>(t), f, p["futs"][f]["reglages"]);
            for (std::size_t i = 0; i < p["futs"][f]["frappes"].taille(); i++) prendre(static_cast<int>(t), f * 64 + i, p["futs"][f]["frappes"][i]);
        }
    }
    VERIFIER(app.size() > 40);

    std::map<Adresse, double> ici;
    seq::dire_projet_ds(projet_du_vidage(vidage), [&ici](std::uint8_t t, std::uint16_t rang, std::uint16_t id, double v) { ici[{t, rang, id}] = v; });
    for (const auto& [ou, v] : ici) {
        const auto& [t, rang, id] = ou;
        const double attendu = app.contains(ou) ? app[ou] : reg::trouver(id)->defaut;
        if (std::fabs(v - attendu) > 1e-9)
            echec(__FILE__, __LINE__, std::string(reg::trouver(id)->id) + " en " + std::to_string(t) + "/" + std::to_string(rang) + " : " +
                                          std::to_string(v) + ", l'app dit " + std::to_string(attendu));
    }
    for (const auto& [ou, v] : app)
        if (!ici.contains(ou)) echec(__FILE__, __LINE__, std::string("l'app dit aussi ") + reg::trouver(std::get<2>(ou))->id);
}

ESSAI(sequence_les_verrous_d_un_morceau) {
    auto m = std::make_unique<seq::Morceau>();
    const std::uint16_t coupure = reg::id::filtre1_coupure;
    auto compter = [&m](int voie, int i) {
        int n = 0;
        for (std::uint16_t v = m->pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(i)].verrous; v != seq::AUCUN_VERROU; v = m->verrou(v).suivant) n++;
        return n;
    };
    // Ne se verrouille pas ; pas de cette tranche ; pas un pas.
    VERIFIER(!m->verrouiller(1, 0, 0, reg::id::melange_jeu, 1));
    VERIFIER(!m->verrouiller(4, 0, 0, coupure, 500));
    VERIFIER(!m->verrouiller(1, seq::PAS, 0, coupure, 500));
    VERIFIER(!m->verrouiller(5, 0, 0, coupure, 500));
    // Posé, changé (dans ses bornes), relâché.
    VERIFIER(m->verrouiller(1, 3, 0, coupure, 500) && m->verrouiller(1, 3, 0, coupure, 1e9) && compter(1, 3) == 1);
    VERIFIER(m->verrou(m->pas[1][3].verrous).valeur == 20000);
    VERIFIER(m->deverrouiller(1, 3, 0, coupure) && !m->deverrouiller(1, 3, 0, coupure) && compter(1, 3) == 0);
    // Toute la place, puis plus rien ; ce qui est rendu resservira.
    std::vector<std::uint16_t> verrouillables;
    for (const reg::Reglage& r : reg::REGLAGES)
        if (r.se_verrouille && r.portee == reg::Portee::effet) verrouillables.push_back(r.code);
    std::size_t poses = 0;
    bool place = true;
    for (int i = 0; i < seq::PAS && place; i++)
        for (std::uint16_t e = 0; e < 8 && place; e++)
            for (std::uint16_t id : verrouillables) {
                place = m->verrouiller(1, static_cast<std::uint16_t>(i), e, id, 0);
                if (!place) break;
                poses++;
            }
    VERIFIER(poses == seq::Morceau::VERROUS);
    VERIFIER(!m->verrouiller(2, 0, 0, coupure, 500));
    VERIFIER(m->deverrouiller(1, 0, 0, verrouillables[0]) && m->verrouiller(2, 0, 0, coupure, 500));
}
