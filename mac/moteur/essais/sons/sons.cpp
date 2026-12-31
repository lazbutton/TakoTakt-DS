// TakoTakt Atelier : la sonothèque (S30). Les essais courants relisent tous les fichiers de mac/sons et n'en
// rendent que quelques-uns ; « --banc sons_ » les rend tous. Le mode d'emploi : mac/sons/LISEZMOI.md.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <set>
#include <string>
#include <utility>
#include <vector>

#include <sys/stat.h>

#include "essai.h"
#include "mesures/banc.h"
#include "outils/lecture.h"
#include "outils/fabriquer_sons.h"
#include "outils/huit.h"
#include "outils/json.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"
#include "outils/sons.h"
#include "registre_gen.h"
#include "sons/molettes.h"

using namespace atelier;
using namespace atelier::outils;
using essais::reste_db;

namespace {

namespace id = reg::id;

// SONS_DOSSIER : un autre dossier, pour juger des sons avant de les poser dans mac/sons.
const std::string SONS = std::getenv("SONS_DOSSIER") != nullptr ? std::getenv("SONS_DOSSIER") : std::string(ATELIER_VECTEURS) + "/../../sons";

const std::vector<SonLu>& tous() {
    static const std::vector<SonLu> sons = [] {
        std::vector<SonLu> s;
        std::string pourquoi;
        if (!lire_les_sons(SONS, s, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
        return s;
    }();
    return sons;
}
const Son* nomme(const std::string& id) {
    for (const SonLu& s : tous())
        if (s.id == id) return &s.son;
    essais::echec(__FILE__, __LINE__, "pas de son « " + id + " »");
    return nullptr;
}
std::string texte_de(const std::string& chemin) {
    std::ifstream f(chemin, std::ios::binary);
    return {std::istreambuf_iterator<char>(f), {}};
}

// Ce que la fiche demande de tout son : il se rend sans saturer, sans silence, sans valeur folle, à sa place.
bool sain(const std::string& nom, const MesuresSon& m) {
    const bool bon = m.fini && m.crete < 0 && std::fabs(m.intensite - INTENSITE_VISEE) <= VISEE_INTENSITE_LU;
    if (!bon) std::printf("    %s : %.2f LUFS, crête %.2f dB%s\n", nom.c_str(), m.intensite, m.crete, m.fini ? "" : ", des valeurs folles");
    return bon;
}

struct Verdict {
    EcartSons direct;
    double intensite = 0, timbre = 0, largeur = 0;
    bool tient = false;
};
// Le son poussé contre le sien. Il a gagné quelque chose si son timbre a bougé, ou s'il s'est élargi.
Verdict juger(const Son& depart, const Son& pousse) {
    Verdict v;
    v.direct = comparer(depart, jouer_les_jeux(depart), jouer_les_jeux(pousse));
    const Stereo a = jouer(depart, phrase(depart)), b = jouer(pousse, phrase(pousse));
    v.intensite = intensite_de(b) - intensite_de(a);
    v.timbre = ecart_de_timbre(a, b);
    v.largeur = largeur_de(b) - largeur_de(a);
    const EcartSons& e = v.direct;
    v.tient = (e.hauteur == SANS_MESURE || std::fabs(e.hauteur) <= VISEE_HAUTEUR_C) && std::fabs(e.niveau()) <= VISEE_NIVEAU_DB && std::fabs(e.enveloppe()) <= VISEE_ENVELOPPE_DB &&
              std::fabs(v.intensite) <= VISEE_INTENSITE_LU;
    return v;
}
void dire(const std::string& nom, const Verdict& v) {
    char hauteur[16] = "    –";
    if (v.direct.hauteur != SANS_MESURE) std::snprintf(hauteur, sizeof hauteur, "%+5.2f", v.direct.hauteur);
    std::printf("    %-28s %s c  niveau %+5.2f dB  enveloppe %+5.2f dB  intensité %+5.2f LU  timbre %4.1f dB  côté %+5.1f %%%s\n", nom.c_str(), hauteur, v.direct.niveau(), v.direct.enveloppe(), v.intensite,
                v.timbre, v.largeur, v.tient ? "" : "   HORS DES VISÉES");
}

}  // namespace

ESSAI(sons_le_json_se_relit_et_se_reecrit) {
    Json j;
    std::string pourquoi;
    const std::string t = "{\n  \"a\": [1, -2.5, 0.0001, null],\n  \"b\": {\"é\": \"\\u00e9\\\"\", \"c\": true}\n}\n";
    VERIFIER(lire_json(t, j, pourquoi));
    VERIFIER_TEXTE(ecrire_json(j), "{\n  \"a\": [1, -2.5, 0.0001, null],\n  \"b\": {\"é\": \"é\\\"\", \"c\": true}\n}\n");
    VERIFIER_PROCHE(j["a"].liste[1].n, -2.5, 0);
    for (const char* faux : {"", "{", "{\"a\":1,}", "[01]", "{\"a\":1,\"a\":2}", "[1] 2", "\"\\ud800\"", "[1e]", "tru"}) VERIFIER(!lire_json(faux, j, pourquoi));
}

ESSAI(sons_un_fichier_abime_se_refuse) {
    const std::string bon = ecrire_son(*nomme("nappes/choeur"));
    Son s;
    std::string pourquoi;
    VERIFIER(lire_son(bon, s, pourquoi));
    const auto avec = [&](const std::string& de, const std::string& vers) {
        std::string t = bon;
        const std::size_t ou = t.find(de);
        if (ou == std::string::npos) return essais::echec(__FILE__, __LINE__, "« " + de + " » n'est pas dans le fichier"), std::string();
        return t.replace(ou, de.size(), vers);
    };
    const std::pair<std::string, std::string> fautes[] = {
        {"takotakt-son", "takotakt-atelier"}, {"\"version\": 1", "\"version\": 2"}, {"\"nappes\"", "\"nappe\""}, {"\"doux\"", "\"mou\""}, {"filtre1.reso", "filtre9.reso"},
        {"\"lfo1\", \"cible\"", "\"lfo9\", \"cible\""}, {"\"tranche.envoi_echo\": ", "\"tranche.volume\": "}, {"\"filtre1.reso\": ", "\"filtre1.reso\": 1"}, {"\"note\": 60", "\"note\": 600"}};
    for (const auto& [de, vers] : fautes) {
        Son x;
        pourquoi.clear();
        const bool lu = lire_son(avec(de, vers), x, pourquoi);
        if (lu || pourquoi.empty()) essais::echec(__FILE__, __LINE__, "« " + vers + " » passe");
    }
}

ESSAI(sons_chaque_fichier_est_complet) {
    std::set<std::string> vus;
    int ds = 0, retires = 0, pousses = 0;
    for (const SonLu& s : tous()) {
        const Son& x = s.son;
        VERIFIER_TEXTE(s.id, identifiant(x));
        VERIFIER(vus.insert(s.id).second);
        // Réécrit, il redonne ses octets : personne ne l'a retouché de travers.
        VERIFIER_TEXTE(ecrire_son(x), texte_de(SONS + "/" + s.id + ".json"));
        VERIFIER(!x.auteur.empty() && !x.description.empty());
        VERIFIER(x.macros.size() == 8);
        std::set<std::string> noms;
        for (const MacroSon& m : x.macros) {
            VERIFIER(!m.nom.empty() && noms.insert(m.nom).second);
            // Chacune mène quelque chose.
            const auto source = static_cast<std::uint8_t>(reg::source::macro1 + (&m - x.macros.data()));
            VERIFIER(std::any_of(x.fils.begin(), x.fils.end(), [&](const FilSon& f) { return f.source == source || static_cast<int>(valeur_de(f.reglages, id::fil_via)) == source - reg::source::macro1 + 1; }));
        }
        // Un fil ne vise pas un emplacement vide.
        for (const FilSon& f : x.fils)
            if (f.source != 255 && reg::trouver(f.cible)->portee == reg::Portee::effet) VERIFIER(f.cible_rang < x.effets.size() && x.effets[f.cible_rang].sorte == f.cible >> 8);
        if (!x.pousse_de.empty()) {
            VERIFIER(nomme(x.pousse_de) != nullptr);
            pousses++;
        } else if (!x.ds.empty()) (est_sur_la_ds(x.ds) ? ds : retires)++;
    }
    VERIFIER(ds == nombre_de_sons_ds());
    VERIFIER(retires == 3);
    VERIFIER(pousses == ds + retires);
}

ESSAI(sons_l_index_est_celui_des_fichiers) {
    Json j;
    std::string pourquoi;
    VERIFIER(lire_json(texte_de(SONS + "/index.json"), j, pourquoi));
    const std::vector<Json>& dits = j["sons"].liste;
    VERIFIER(dits.size() == tous().size());
    for (std::size_t i = 0; i < std::min(dits.size(), tous().size()); i++) {
        VERIFIER_TEXTE(dits[i]["id"].s, tous()[i].id);
        // Un fichier changé depuis sa mesure : relancer « atelier-moteur --mesurer-sons mac/sons ».
        VERIFIER_TEXTE(dits[i]["empreinte"].s, tous()[i].empreinte);
        VERIFIER(std::fabs(dits[i]["mesures"]["intensite"].n - INTENSITE_VISEE) <= VISEE_INTENSITE_LU);
        VERIFIER(dits[i]["mesures"]["crete"].n < 0);
        VERIFIER(dits[i]["forme"].liste.size() == 44);
    }
}

// Les sons de la DS sont ceux que l'import donne aujourd'hui. S'il échoue, l'import a changé depuis : relancer
// « atelier-moteur --sons mac/sons », puis committer mac/sons.
ESSAI(sons_ceux_de_la_ds_suivent_l_import) {
    std::string en_retard;
    for (int i = 0; i < nombre_de_sons_ds(); i++) {
        Son neuf = son_de_la_ds(i, false);
        const Son* garde = nomme(identifiant(neuf));
        if (garde == nullptr) continue;
        // Son niveau et « large » se mesurent, et ce qui garde ce niveau quand on tourne une molette : le reste se
        // compare tel quel. Quand le volume n'y suffit pas, equilibrer() raccourcit la course de la molette, tous ses fils
        // ensemble, d'un quart à la fois.
        const double volume = valeur_de(garde->reglages, id::ampli_volume);
        for (FilSon& f : neuf.fils)
            if (f.cible == id::ampli_volume) poser(f.reglages, id::fil_quantite, valeur_de(f.reglages, id::fil_quantite) * volume / valeur_de(neuf.reglages, id::ampli_volume));
        poser(neuf.reglages, id::ampli_volume, volume);
        neuf.caracteres = garde->caracteres;
        std::vector<FilSon> fils;
        std::copy_if(garde->fils.begin(), garde->fils.end(), std::back_inserter(fils), [](const FilSon& f) { return f.cible != id::ampli_volume || f.source < reg::source::macro1 || f.source > reg::source::macro8; });
        // Les nombres passent par le fichier des deux côtés : mêmes sept chiffres.
        Son relu;
        std::string pourquoi;
        VERIFIER(lire_son(ecrire_son(neuf), relu, pourquoi));
        const auto pareils = [](const std::vector<Valeur>& a, const std::vector<Valeur>& b) {
            const auto dans = [](const std::vector<Valeur>& x, const std::vector<Valeur>& y) {
                return std::all_of(x.begin(), x.end(), [&](const Valeur& v) { return std::fabs(v.valeur - valeur_de(y, v.id)) <= 2e-6 * std::fabs(v.valeur) + 1e-9; });
            };
            return dans(a, b) && dans(b, a);
        };
        bool meme = pareils(relu.reglages, garde->reglages) && pareils(relu.tranche, garde->tranche) && relu.fils.size() == fils.size() && relu.effets.size() == garde->effets.size();
        double courses[9] = {};
        for (std::size_t f = 0; meme && f < relu.fils.size(); f++) {
            FilSon& x = relu.fils[f];
            meme = x.source == fils[f].source && x.cible == fils[f].cible;
            const bool de_macro = x.source >= reg::source::macro1 && x.source <= reg::source::macro8;
            const long k = de_macro ? x.source - reg::source::macro1 + 1 : std::lround(valeur_de(x.reglages, id::fil_via));
            const double regle = valeur_de(x.reglages, id::fil_quantite), la = valeur_de(fils[f].reglages, id::fil_quantite);
            if (!meme || k < 1 || k > 8 || regle == 0) {
                meme = meme && pareils(x.reglages, fils[f].reglages);
                continue;
            }
            const double course = std::round(std::log(std::max(la / regle, 1e-3)) / std::log(0.75));
            if (courses[k] == 0) courses[k] = course + 1;
            meme = course >= 0 && course <= 8 && courses[k] == course + 1 && std::fabs(regle * std::pow(0.75, course) - la) <= 0.01;
            poser(x.reglages, id::fil_quantite, la);
            meme = meme && pareils(x.reglages, fils[f].reglages);
        }
        for (std::size_t e = 0; meme && e < relu.effets.size(); e++) meme = relu.effets[e].sorte == garde->effets[e].sorte && pareils(relu.effets[e].reglages, garde->effets[e].reglages);
        if (!meme) en_retard += (en_retard.empty() ? "" : ", ") + neuf.nom;
    }
    if (!en_retard.empty()) essais::echec(__FILE__, __LINE__, "l'import a changé depuis que ces sons sont faits (atelier-moteur --sons mac/sons les refait) : " + en_retard);
}

ESSAI(sons_les_macros_au_repos_ne_changent_rien) {
    for (const char* id : {"claviers/piano_elec", "nappes/choeur_pousse"}) {
        const Son* s = nomme(id);
        if (s == nullptr) continue;
        Son sans = *s;
        retirer_les_macros(sans);
        const Partition p = une_note(s->note, 100, 0.3, 0.3);
        VERIFIER(reste_db(jouer(*s, p), jouer(sans, p)) < -120);
        // Et chacune, à fond, s'entend.
        for (std::size_t m = 0; m < s->macros.size(); m++) {
            Son a_fond = *s;
            poser(a_fond.macros[m].reglages, reg::id::macro_valeur, 100);
            const double reste = reste_db(jouer(*s, p), jouer(a_fond, p));
            // « Space » d'un son sans réverbe mène ses envois vers les retours, qu'on n'entend pas ici.
            const bool envoi = std::any_of(s->fils.begin(), s->fils.end(), [&](const FilSon& f) { return f.source == reg::source::macro1 + m && f.cible == reg::id::tranche_envoi_reverbe; });
            if (reste < -60 && !envoi) essais::echec(__FILE__, __LINE__, std::string(id) + " : la macro « " + s->macros[m].nom + " » ne fait rien");
        }
    }
}

// Quelques sons, un par sorte : une percussion très brève, une basse, une lame. Tous : le banc. Sous un sanitaire,
// dix fois plus lent, le premier suffit : il passe par le même code.
ESSAI_DE_MESURE(sons_quelques_uns_tiennent_leurs_visees) {
    for (const char* id : {"percussions/clave", "basses/sub", "claviers/kalimba"}) {
        if (banc::sous_sanitaire() && std::strcmp(id, "percussions/clave") != 0) break;
        const Son *depart = nomme(id), *pousse = nomme(std::string(id) + "_pousse");
        if (depart == nullptr || pousse == nullptr) continue;
        VERIFIER(sain(id, mesurer(*depart)));
        VERIFIER(sain(std::string(id) + "_pousse", mesurer(*pousse)));
        const Verdict v = juger(*depart, *pousse);
        if (!v.tient) dire(id, v);
        VERIFIER(v.tient);
    }
}

// Un son écrit à la main, trop bas : la commande le ramène à sa place, dans son fichier, et rien d'autre n'y bouge.
ESSAI(sons_la_commande_nivelle_un_fichier) {
    const Son* s = nomme("percussions/clave");
    if (s == nullptr) return;
    const essais::Dossier d;
    // Moitié moins fort : son volume, et ce que les molettes y ajoutent.
    Son bas = *s;
    poser(bas.reglages, id::ampli_volume, 0.5 * valeur_de(s->reglages, id::ampli_volume));
    for (FilSon& f : bas.fils)
        if (f.cible == id::ampli_volume) poser(f.reglages, id::fil_quantite, 0.5 * valeur_de(f.reglages, id::fil_quantite));
    {
        std::ofstream f(d / "x.json", std::ios::binary);
        f << ecrire_son(bas);
    }
    const essais::Dit dit = essais::commander("'" + essais::chemin_moteur() + "' --niveler-sons '" + (d / "x.json") + "'", d);
    VERIFIER(dit.code == 0);
    Son apres;
    std::string pourquoi;
    VERIFIER(lire_son(texte_de(d / "x.json"), apres, pourquoi));
    VERIFIER_PROCHE(valeur_de(apres.reglages, id::ampli_volume), valeur_de(s->reglages, id::ampli_volume), 0.01 * valeur_de(s->reglages, id::ampli_volume));
    poser(apres.reglages, id::ampli_volume, valeur_de(s->reglages, id::ampli_volume));
    VERIFIER(apres.fils.size() == s->fils.size());
    for (std::size_t f = 0; f < std::min(apres.fils.size(), s->fils.size()); f++) {
        if (apres.fils[f].cible != id::ampli_volume) continue;
        const double voulu = valeur_de(s->fils[f].reglages, id::fil_quantite);
        VERIFIER_PROCHE(valeur_de(apres.fils[f].reglages, id::fil_quantite), voulu, 0.01 * std::fabs(voulu));
        poser(apres.fils[f].reglages, id::fil_quantite, voulu);
    }
    VERIFIER_TEXTE(ecrire_son(apres), ecrire_son(*s));
    // Un fichier qui n'est pas un son, une commande de travers : dits, et rien d'écrit.
    {
        std::ofstream f(d / "y.json", std::ios::binary);
        f << "{}";
    }
    VERIFIER(essais::commander("'" + essais::chemin_moteur() + "' --niveler-sons '" + (d / "y.json") + "'", d).code == 1);
    VERIFIER_TEXTE(texte_de(d / "y.json"), "{}");
    VERIFIER(essais::commander("'" + essais::chemin_moteur() + "' --sons", d).code == 2);
    VERIFIER(essais::commander("'" + essais::chemin_moteur() + "' --mesurer-sons '" + (d / "rien") + "'", d).code == 1);
}

// Un kit : un son qui a des fûts. Il se relit, se rend sur sa phrase et se nivelle par ses fûts.
ESSAI(sons_un_kit_se_nivelle_par_ses_futs) {
    Son kit;
    kit.nom = "Kit d'essai";
    kit.famille = "kits";
    for (int f = 0; f < 8; f++) kit.futs.push_back({{id::fut_modele, 1.0 + f % 4}, {id::fut_couleur_volume, 40}});
    Son relu;
    std::string pourquoi;
    VERIFIER(lire_son(ecrire_son(kit), relu, pourquoi));
    VERIFIER(relu.kit() && relu.futs.size() == 8);
    VERIFIER_TEXTE(ecrire_son(relu), ecrire_son(kit));
    const double avant = intensite_de(jouer(kit, phrase(kit)));
    VERIFIER(avant > -60);
    VERIFIER(std::fabs(niveler(kit)) < 0.2);
    VERIFIER_PROCHE(intensite_de(jouer(kit, phrase(kit))), INTENSITE_VISEE, 0.2);
}

// La mesure elle-même : elle voit un niveau, une hauteur, une enveloppe qui changent, de ce qu'il faut.
ESSAI(sons_la_comparaison_voit_ce_qui_change) {
    const Son* s = nomme("solos/orgue");
    if (s == nullptr) return;
    const Jeux a = jouer_les_jeux(*s);
    const EcartSons meme = comparer(*s, a, a);
    VERIFIER(meme.hauteur == 0 && meme.niveau() == 0 && meme.enveloppe() == 0);
    Son plus_haut = *s;
    for (const std::uint16_t o : {id::osc1_fin, id::osc2_fin}) poser(plus_haut.reglages, o, valeur_de(s->reglages, o) + 5);
    VERIFIER_PROCHE(comparer(*s, a, jouer_les_jeux(plus_haut)).hauteur, 5, 0.3);
    Son plus_fort = *s;
    poser(plus_fort.reglages, id::ampli_volume, valeur_de(s->reglages, id::ampli_volume) * std::pow(10, 2.0 / 20));
    const EcartSons fort = comparer(*s, a, jouer_les_jeux(plus_fort));
    VERIFIER_PROCHE(fort.niveau(), 2, 0.05);
    VERIFIER_PROCHE(fort.enveloppe(), 2, 0.2);
    VERIFIER_PROCHE(intensite_de(jouer(plus_fort, phrase(plus_fort))) - intensite_de(jouer(*s, phrase(*s))), 2, 0.05);
    Son plus_long = *s;
    poser(plus_long.reglages, id::env_ampli_relache, 4 * valeur_de(s->reglages, id::env_ampli_relache));
    VERIFIER(comparer(*s, a, jouer_les_jeux(plus_long)).enveloppe() > 3);
}

// Tous les sons du dossier : sains, et chaque version poussée contre la sienne. SONS_FILS : le nombre de fils (3) ;
// SONS_FAMILLES : seulement celles-là (« nappes,solos »), pour partager le travail.
BANC(sons_tous_tiennent_leurs_visees) {
    const char *fils = std::getenv("SONS_FILS"), *familles = std::getenv("SONS_FAMILLES");
    const auto voulu = [&](const Son& s) { return familles == nullptr || std::strstr(familles, s.famille.c_str()) != nullptr; };
    struct Travail {
        std::vector<std::size_t> rangs;
        std::vector<MesuresSon> mesures = std::vector<MesuresSon>(tous().size());
        std::vector<Verdict> verdicts = std::vector<Verdict>(tous().size());
    } t;
    for (std::size_t i = 0; i < tous().size(); i++)
        if (voulu(tous()[i].son)) t.rangs.push_back(i);
    a_plusieurs(static_cast<int>(t.rangs.size()), fils != nullptr ? std::atoi(fils) : 3, [](void* moi, int rang) {
        auto& x = *static_cast<Travail*>(moi);
        const std::size_t i = x.rangs[static_cast<std::size_t>(rang)];
        const Son& s = tous()[i].son;
        x.mesures[i] = mesurer(s);
        if (!s.pousse_de.empty()) x.verdicts[i] = juger(*nomme(s.pousse_de), s);
    }, &t);
    int hors = 0, pousses = 0, pauvres = 0;
    for (const std::size_t i : t.rangs) {
        const SonLu& s = tous()[i];
        VERIFIER(sain(s.id, t.mesures[i]));
        if (s.son.pousse_de.empty()) continue;
        const Verdict& v = t.verdicts[i];
        dire(s.id, v);
        pousses++;
        hors += v.tient ? 0 : 1;
        if (v.timbre < 1 && v.largeur < 5) pauvres++, std::printf("      à peine changé\n");
    }
    std::printf("    %zu sons ; %d poussés, %d hors des visées, %d à peine changés\n", t.rangs.size(), pousses, hors, pauvres);
    VERIFIER(hors == 0);
}

// Les huit molettes des sons de la DS et de leurs versions poussées, d'un bout à l'autre. Celles des sons neufs : les
// bancs de leur famille (s32, s33, s34). SONS_SEULS : seulement ceux-là (une part de l'identifiant : « kick,nappes/ »).
BANC(sons_tous_ont_leurs_huit_molettes) {
    const char *fils = std::getenv("SONS_FILS"), *seuls = std::getenv("SONS_SEULS");
    struct Travail {
        std::vector<const SonLu*> sons;
        std::vector<essais::HuitJugees> huit;
    } t;
    for (const SonLu& s : tous()) {
        if (s.son.ds.empty() && s.son.pousse_de.empty()) continue;
        bool voulu = seuls == nullptr;
        for (std::string reste = voulu ? "" : seuls; !reste.empty() && !voulu;) {
            const std::size_t v = reste.find(',');
            voulu = v != 0 && s.id.find(reste.substr(0, v)) != std::string::npos;
            reste = v == std::string::npos ? "" : reste.substr(v + 1);
        }
        if (voulu) t.sons.push_back(&s);
    }
    t.huit.resize(t.sons.size());
    a_plusieurs(static_cast<int>(t.sons.size()), fils != nullptr ? std::atoi(fils) : 3, [](void* moi, int i) {
        auto& x = *static_cast<Travail*>(moi);
        x.huit[static_cast<std::size_t>(i)] = essais::juger_les_huit(x.sons[static_cast<std::size_t>(i)]->son);
    }, &t);
    int defauts = 0;
    for (std::size_t i = 0; i < t.sons.size(); i++) {
        std::printf("    %s : %s\n", t.sons[i]->id.c_str(), t.sons[i]->son.description.c_str());
        defauts += essais::dire_les_huit(t.sons[i]->son, t.huit[i]);
    }
    std::printf("    %zu sons ; %d défauts de leurs molettes\n", t.sons.size(), defauts);
    VERIFIER(defauts == 0);
}

ECOUTE(sons_la_sonotheque) {
    const std::string racine = essais::dossier_ecoute() + "/sons";
    mkdir(essais::dossier_ecoute().c_str(), 0777);
    mkdir(racine.c_str(), 0777);
    for (const SonLu& s : tous()) {
        if (!s.son.pousse_de.empty()) continue;
        const auto pousse = std::find_if(tous().begin(), tous().end(), [&](const SonLu& x) { return x.son.pousse_de == s.id; });
        const std::string famille = racine + "/" + s.son.famille;
        mkdir(famille.c_str(), 0777);
        std::string pourquoi;
        // L'importé, puis le poussé, sur la même phrase.
        VERIFIER(ecrire_wav(racine + "/" + s.id + ".wav", a_ecouter(s.son, pousse != tous().end() ? &pousse->son : nullptr), pourquoi));
    }
}
