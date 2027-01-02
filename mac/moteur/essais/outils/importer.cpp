// TakoTakt Atelier : l'import d'un projet de la DS, contre mac/contrats/IMPORT.md. Toutes les
// versions que la DS relit, les fichiers abîmés, et la preuve qu'aucun champ ne manque.
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <ios>
#include <regex>
#include <string>
#include <vector>

extern "C" {
#include "grain.h"
#include "projet.h"
#include "synthe.h"
}

#include "ds/relire.h"
#include "ds/son_d_essai.h"
#include "ds/sons.h"
#include "essai.h"
#include "outils/importer.h"
#include "outils/lecture.h"

using namespace atelier;
using namespace atelier::essais;
using outils::importer_json;

namespace {

std::vector<std::uint8_t> sds(const projet_t& p) {
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    return {o, o + sizeof p};
}

// Un projet que toutes les versions savent dire : 16 pas, une scène, les réglages « Plus » d'avant.
projet_t ancien_possible(int version) {
    projet_t p;
    projet_defaut(&p);
    std::strcpy(p.nom, version == 1 ? "Ancien projet" : "Été d’avant");
    p.swing = 58;       // 1 dans les versions 1 et 2
    p.solo = version >= 3;
    p.pistes[2].muet = 1;
    p.pistes[1].octave = -2;
    for (int t = 0; t < NB_PISTES; t++) {
        p.pistes[t].longueur = static_cast<std::uint8_t>(16 - t);
        for (int i = 16; i < PAS_MAX; i++) p.pistes[t].pas[i] = {0, static_cast<std::uint8_t>(t == PISTE_MELODIE ? 72 : 0), 100, 1, 100};
        if (version <= 2) patch_completer(&p.pistes[t].patch);
    }
    batterie_t& b = p.batterie;
    if (version < 4) batterie_vide(&b);
    b.longueur = 15;
    if (version < 4) b.longueur = NB_PAS;
    for (int f = 0; f < NB_FUTS; f++) {
        for (int i = 16; i < PAS_MAX; i++) b.pas[f][i] = {0, NOTES_FUTS[f], 100, 1, 100};
        if (version >= 4) b.echo[f] = static_cast<std::uint8_t>(10 * f);
        b.modele[f] = static_cast<std::uint8_t>(version >= 5 ? f + 1 : 0);
    }
    b.muets = version >= 5 ? 2 : 0;
    if (version < 7) {
        p.depart = 0;
        p.nb_scenes = 1;
        for (scene_t& s : p.scenes) s = {};
        scene_nouvelle(&p.scenes[0], 1, 0);
        p.scenes[0].jouent = projet_jouent(&p);
    }
    return p;
}

// Ce que la DS relit d'un projet d'avant la version 10 : ses patchs de 40 réglages, au même son.
projet_t relu_de(projet_t p, int version) {
    for (int t = 0; t < NB_PISTES && version < 10; t++) patch_depuis_v9(&p.pistes[t].patch);
    return p;
}

// La version 11 : quatre scènes, qui jouent A, H, B et B, et l'on est à la deuxième ; C est écrite et personne ne la joue, les autres ne le sont pas.
projet_t avec_progressions() {
    projet_t p;
    projet_vide(&p);
    std::strcpy(p.nom, "Progressions");
    p.nb_accords = 2;
    p.accords[1] = {7, 2, 0, 0, 3, 4};
    for (piste_t& t : p.pistes) {
        t.pas[0].on = 1;
        t.pas[0].duree = 8;
    }
    p.nb_scenes = 4;
    p.scene = 1;
    const int jouee[] = {0, 7, 1, 1}, mesures[] = {4, 3, 2, 8};
    for (int i = 0; i < p.nb_scenes; i++) {
        scene_nouvelle(&p.scenes[i], i + 1, JOUENT_TOUT);
        p.scenes[i].cycle = static_cast<std::uint8_t>(mesures[i]);
        p.scenes[i].progression = static_cast<std::uint8_t>(jouee[i]);
    }
    for (const int g : {1, 2, 7}) {
        accord_t* a = projet_accords(&p, g);
        for (int i = 0; i < NB_ACCORDS; i++) a[i] = {0, 0, 0, 0, 3, 1};
        const int n = g == 7 ? NB_ACCORDS : g + 1;
        for (int i = 0; i < n; i++)
            a[i] = {static_cast<std::uint8_t>((5 * i + g) % 12), static_cast<std::uint8_t>((i + g) % NB_QUALITES), static_cast<std::uint8_t>(i % 4),
                    static_cast<std::uint8_t>(i % NB_VOICINGS), static_cast<std::int8_t>(2 + i % 3), static_cast<std::uint8_t>(1 + (i + g) % 5)};
        *projet_nb_accords(&p, g) = static_cast<std::uint8_t>(n);
    }
    return p;
}

// Le même projet, écrit octet par octet comme l'écrivait cette version de la DS : d'après sa
// description (projet.h, projet.c), sans ses types.
std::vector<std::uint8_t> ecrire_version(const projet_t& p, int version) {
    std::vector<std::uint8_t> v7 = sds(p), o;
    if (version == PROJET_VERSION) return v7;
    if (version == 10) return ds::octets_du_projet(p);
    // Jusqu'à la version 9, des patchs de 40 réglages : 28 octets de moins par piste, à la fin de chacune.
    for (int t = NB_PISTES - 1; t >= 0; t--) {
        const auto fin = v7.begin() + static_cast<long>(offsetof(projet_t, pistes) + sizeof(piste_t) * static_cast<std::size_t>(t + 1));
        v7.erase(fin - (NB_PARAMS - 40), fin);
    }
    if (version >= 7) {
        // Celle d'aujourd'hui, sans le sampler (8), ni les samples (7).
        o.assign(v7.begin(), v7.begin() + (version == 9 ? 3520 : version == 8 ? 2864 : 2736));
    } else if (version == 6) {
        // Sans le set non plus, ni le volume et l'envoi de la batterie (nuls).
        o.assign(v7.begin(), v7.begin() + 2604);
        std::fill(o.end() - 4, o.end(), std::uint8_t{0});
    } else {
        o.assign(v7.begin(), v7.begin() + 8);
        const std::size_t entete = 8 + 24 + 16 + 16 * 6;       // le nom, les réglages, les accords
        o.insert(o.end(), v7.begin() + (version == 1 ? 8 + 24 : 8), v7.begin() + static_cast<long>(entete));
        const std::size_t apres_nom = version == 1 ? 8 : 32;
        if (version <= 2) {
            o[apres_nom + 2] = 1;       // le swing en impulsions : 58 % était 1
            o[apres_nom + 13] = 0;      // « solo » n'existait pas
        }
        auto un_pas = [&o](const pas_t& s) { o.insert(o.end(), {s.on, s.val, s.vel, s.duree, s.prob}); };
        for (const piste_t& t : p.pistes) {
            for (int i = 0; i < 16; i++) un_pas(t.pas[i]);
            o.insert(o.end(), {t.longueur, t.canal, t.sortie, static_cast<std::uint8_t>(t.octave), t.muet, t.mode, t.etendue, 0});
            o.insert(o.end(), t.patch.p, t.patch.p + (version <= 2 ? 32 : 40));
        }
        if (version >= 4) {
            const batterie_t& b = p.batterie;
            for (const auto& f : b.pas)
                for (int i = 0; i < 16; i++) un_pas(f[i]);
            o.insert(o.end(), {b.longueur, b.canal, b.sortie, b.muet});
            for (const auto& f : b.son) o.insert(o.end(), f, f + 4);
            o.insert(o.end(), {b.echo[0], b.echo[1], b.echo[2], 0});
            if (version >= 5) o.insert(o.end(), {b.modele[0], b.modele[1], b.modele[2], b.muets, 0, 0, 0, 0});
        }
    }
    o[4] = static_cast<std::uint8_t>(version);
    o[5] = 0;
    o[6] = static_cast<std::uint8_t>(o.size());
    o[7] = static_cast<std::uint8_t>(o.size() >> 8);
    return o;
}

std::string remplacer(std::string s, const std::string& a, const std::string& b) {
    std::size_t i = s.find(a);
    if (i != std::string::npos) s.replace(i, a.size(), b);
    return s;
}

std::uint32_t hasard(std::uint32_t& h) {
    h ^= h << 13;
    h ^= h >> 17;
    h ^= h << 5;
    return h;
}

// Les champs d'une structure de la DS, lus dans son en-tête : « nom » et s'il est un tableau.
std::vector<std::string> champs_de(const std::string& entete, const std::string& structure) {
    std::vector<std::uint8_t> o = octets_de(std::string(ATELIER_DS_COEUR) + "/" + entete);
    std::string t(o.begin(), o.end());
    t = std::regex_replace(t, std::regex("//[^\n]*"), "");
    std::size_t fin = t.find("} " + structure + ";");
    if (fin == std::string::npos) return {};
    std::size_t debut = t.rfind('{', fin);
    std::string corps = t.substr(debut + 1, fin - debut - 1);
    std::vector<std::string> noms;
    std::regex declaration("(\\w+)\\s+([^;]+);"), nom("(\\w+)(\\s*\\[[^\\]]*\\])*\\s*(,|$)");
    for (std::sregex_iterator i(corps.begin(), corps.end(), declaration), f; i != f; ++i) {
        std::string liste = (*i)[2];
        for (std::sregex_iterator k(liste.begin(), liste.end(), nom); k != f; ++k) noms.push_back((*k)[1]);
    }
    return noms;
}

void verifier_champs(const Json& j, const std::string& entete, const std::string& structure) {
    std::vector<std::string> attendus;
    for (const std::string& n : champs_de(entete, structure))
        if (n != "magie" && n != "taille" && n != "version" && n.rfind("reserve", 0) != 0) attendus.push_back(n);
    VERIFIER(attendus.size() >= 3);
    // Ceux du C, dans leur ordre ; ce que l'import ajoute mis à part.
    std::vector<std::string> ecrits;
    for (const std::string& n : j.noms)
        if (structure != "projet_t" || (n != "format" && n != "version" && n != "fichier" && n != "prereglages" && n != "proches" && n != "atelier" && n != "avec_sample")) ecrits.push_back(n);
    std::string a, b;
    for (const std::string& n : attendus) a += n + " ";
    for (const std::string& n : ecrits) b += n + " ";
    VERIFIER_TEXTE(structure + " : " + b, structure + " : " + a);
}

}  // namespace

ESSAI(import_aucun_champ_ne_manque) {
    // Un champ ajouté à la DS doit s'ajouter à l'import : ses en-têtes sont lus, pas recopiés ici.
    projet_t p;
    projet_defaut(&p);
    Json j = Json::lire(importer_json(sds(p), "demo.sds"));
    VERIFIER(j.genre == Json::objet);
    verifier_champs(j, "projet.h", "projet_t");
    verifier_champs(j["accords"][0], "accords.h", "accord_t");
    verifier_champs(j["pistes"][0], "projet.h", "piste_t");
    verifier_champs(j["pistes"][0]["pas"][0], "projet.h", "pas_t");
    verifier_champs(j["batterie"], "projet.h", "batterie_t");
    verifier_champs(j["scenes"][0], "projet.h", "scene_t");
    j = Json::lire(importer_json(sds(avec_progressions()), "x.sds"));
    verifier_champs(j["progressions"][0][0], "accords.h", "accord_t");
}

ESSAI(import_la_demo) {
    projet_t p;
    projet_defaut(&p);
    Json j = Json::lire(importer_json(sds(p), "demo.sds"));
    VERIFIER_TEXTE(j["format"].s, "takotakt-ds");
    VERIFIER(j["version"].n == PROJET_VERSION);
    VERIFIER_TEXTE(j["fichier"].s, "demo.sds");
    VERIFIER_TEXTE(j["nom"].s, "Démo");
    VERIFIER(j["tempo"].n == 124 && j["swing"].n == 51 && j["tonique"].n == 11);
    // Coupés à leur longueur utile.
    VERIFIER(j["accords"].taille() == 3 && j["accords"][1]["qualite"].n == 4);
    VERIFIER(j["pistes"].taille() == 4);
    VERIFIER(j["pistes"][0]["pas"].taille() == 16 && j["pistes"][3]["pas"].taille() == 64);
    VERIFIER(j["pistes"][3]["pas"][32]["val"].n == 93 && j["pistes"][0]["octave"].n == -1);
    VERIFIER(j["pistes"][1]["patch"].taille() == NB_PARAMS && j["pistes"][1]["patch"][P_COUPURE].n == 26);
    VERIFIER(j["batterie"]["pas"].taille() == 3 && j["batterie"]["pas"][2].taille() == 64);
    VERIFIER(j["batterie"]["son"].taille() == 3 && j["batterie"]["son"][0][3].n == 127);
    VERIFIER(j["batterie"]["echo"].taille() == 3 && j["batterie"]["modele"].taille() == 3);
    VERIFIER(j["scenes"].taille() == 6 && j["scenes"][1]["jouent"].n == 183);
    VERIFIER_TEXTE(j["scenes"][5]["nom"].s, "Fin");
    // Les réglages de l'Atelier qui redonnent les mêmes sons (S14 : essais/tels_quels/), et le son d'usine
    // le plus proche de chaque piste.
    VERIFIER(j["atelier"].genre == Json::objet && j["atelier"]["pistes"].taille() == 5 && j["atelier"]["retours"].taille() == 1);
    VERIFIER(j["proches"].taille() == 4 && j["proches"][1]["nom"].genre == Json::chaine && j["proches"][1]["ecart"].n > 0);
    // La démo retouche ses quatre sons ; un son d'usine laissé tel quel se reconnaît.
    VERIFIER(j["prereglages"].taille() == 4);
    for (const Json& n : j["prereglages"].valeurs) VERIFIER(n.genre == Json::rien);
    projet_vide(&p);
    j = Json::lire(importer_json(sds(p), "vide.sds"));
    VERIFIER_TEXTE(j["prereglages"][0].s, "Pad chaud");
    VERIFIER_TEXTE(j["prereglages"][3].s, "Lead carré");
    VERIFIER_TEXTE(j["proches"][3]["nom"].s, "Lead carré");
    VERIFIER(j["proches"][3]["ecart"].n == 0);
}

ESSAI(import_le_vecteur_de_la_demo) {
    // mac/contrats/vecteurs/import/ : ce que l'app relit dans ses propres essais. S'il change, c'est que
    // la démo ou l'import a changé : à refaire par les deux commandes de son LISEZMOI.
    projet_t p;
    projet_defaut(&p);
    std::vector<std::uint8_t> demo = octets_de(std::string(ATELIER_VECTEURS) + "/import/demo.sds");
    std::vector<std::uint8_t> json = octets_de(std::string(ATELIER_VECTEURS) + "/import/demo.json");
    VERIFIER(demo == ds::octets_du_projet(p));
    VERIFIER(importer_json(demo, "demo.sds") == std::string(json.begin(), json.end()));
}

ESSAI(import_le_vecteur_des_samples) {
    // Un morceau qui nomme des sons du Lab, et ce son : ce que l'app relit dans ses propres essais. Pour le refaire :
    // SAMPLES=<dossier> atelier-essais import_le_vecteur_des_samples.
    projet_t p;
    projet_vide(&p);
    std::strcpy(p.nom, "Samples");
    p.nb_accords = 1;
    for (piste_t& t : p.pistes) {
        t.pas[0].on = 1;
        t.pas[0].duree = 8;
    }
    // Un seul son, « essai », lu de trois façons : depuis sa boucle ; par grains ; transposé, un coup sur deux à l'envers.
    // La quatrième piste en nomme un qu'on n'a pas.
    std::strcpy(p.samples[PISTE_ACCORDS], "essai");
    p.pistes[PISTE_ACCORDS].patch.p[P_MIX] = DEPART_BOUCLE;
    std::strcpy(p.samples[PISTE_BASSE], "essai");
    grain_prereglage(NUAGE_ESSAIM, p.grains[PISTE_BASSE]);
    p.grains[PISTE_BASSE][G_LECTURE] = LECTURE_GRAINS;
    std::strcpy(p.samples[PISTE_ARPEGE], "absent");
    std::strcpy(p.samples[PISTE_MELODIE], "essai");
    p.pistes[PISTE_MELODIE].patch.p[P_MIX] = 0;
    p.pistes[PISTE_MELODIE].patch.p[P_DEMITONS] = 31;
    p.envers[PISTE_MELODIE] = ENVERS_ALTERNE;
    // Les sons Tek et Zap, un pas à trois frappes, et un fût qui joue le sample.
    p.batterie.modele[FUT_KICK] = 5;
    p.batterie.modele[FUT_CHARLEY] = 4;
    std::strcpy(p.samples_futs[FUT_CAISSE], "essai");
    p.etouffe[FUT_CHARLEY] = 1;
    p.batterie.pas[FUT_KICK][0].on = 1;
    p.batterie.pas[FUT_KICK][0].duree = 3;
    p.batterie.pas[FUT_CAISSE][4].on = 1;
    const std::string dossier = std::string(ATELIER_VECTEURS) + "/import/";
    const std::string json = importer_json(ds::octets_du_projet(p), "samples.sds");
    if (const char* ou = std::getenv("SAMPLES")) {
        const std::vector<std::uint8_t> son = essais::son_d_essai({.harmoniques = 4}), o = ds::octets_du_projet(p);
        std::ofstream(std::string(ou) + "/essai.son", std::ios::binary).write(reinterpret_cast<const char*>(son.data()), static_cast<std::streamsize>(son.size()));
        std::ofstream(std::string(ou) + "/samples.sds", std::ios::binary).write(reinterpret_cast<const char*>(o.data()), static_cast<std::streamsize>(o.size()));
        std::ofstream(std::string(ou) + "/samples.json", std::ios::binary) << json;
    }
    VERIFIER(octets_de(dossier + "samples.sds") == ds::octets_du_projet(p));
    const std::vector<std::uint8_t> lu = octets_de(dossier + "samples.json"), son = octets_de(dossier + "essai.son");
    VERIFIER(json == std::string(lu.begin(), lu.end()));
    VERIFIER(ds::SonDuLab::lire(son) != nullptr);
}

ESSAI(import_le_vecteur_des_progressions) {
    // Un morceau dont des scènes ont leurs accords à elles, à la version 11. Pour le refaire :
    // PROGRESSIONS=<dossier> atelier-essais import_le_vecteur_des_progressions.
    const projet_t p = avec_progressions();
    projet_t q;
    VERIFIER(ds::relire_projet(sds(p), q) && std::memcmp(&p, &q, sizeof p) == 0);
    VERIFIER(ds::octets_du_projet(p) == sds(p));
    const std::string json = importer_json(sds(p), "progressions.sds");
    if (const char* ou = std::getenv("PROGRESSIONS")) {
        const std::vector<std::uint8_t> o = sds(p);
        std::ofstream(std::string(ou) + "/progressions.sds", std::ios::binary).write(reinterpret_cast<const char*>(o.data()), static_cast<std::streamsize>(o.size()));
        std::ofstream(std::string(ou) + "/progressions.json", std::ios::binary) << json;
    }
    const std::string dossier = std::string(ATELIER_VECTEURS) + "/import/";
    const std::vector<std::uint8_t> lu = octets_de(dossier + "progressions.json");
    VERIFIER(octets_de(dossier + "progressions.sds") == sds(p));
    VERIFIER(json == std::string(lu.begin(), lu.end()));
    Json j = Json::lire(json);
    VERIFIER(j["progressions"].taille() == 7 && j["progressions"][6].taille() == 16 && j["progressions"][2].taille() == 0);
    VERIFIER(j["scene"].n == 1);
    VERIFIER(j["scenes"][1]["progression"].n == 7 && j["scenes"][0]["progression"].n == 0);
}

ESSAI(import_toutes_les_versions) {
    for (int version = 1; version <= PROJET_VERSION; version++) {
        projet_t p = version == PROJET_VERSION ? avec_progressions() : ancien_possible(version);
        std::vector<std::uint8_t> o = ecrire_version(p, version);
        const std::size_t TAILLES[PROJET_VERSION + 1] = {0, 0, 0, 656, 916, 924, 2604, 2736, 2864, 3520, 3632, sizeof(projet_t)};
        if (version >= 3) VERIFIER(o.size() == TAILLES[version]);
        // Relu, il dit la même chose que le projet d'aujourd'hui, à sa version près.
        std::string attendu = importer_json(sds(relu_de(p, version)), "x.sds"), lu = importer_json(o, "x.sds");
        VERIFIER(!lu.empty());
        VERIFIER_TEXTE(lu, remplacer(attendu, "\"version\": " + std::to_string(PROJET_VERSION), "\"version\": " + std::to_string(version)));
        // Coupé d'un seul octet, il est refusé.
        o.pop_back();
        VERIFIER(importer_json(o, "x.sds").empty());
    }
}

ESSAI(import_les_samples) {
    // Ce que nomme un projet, et ce que serait une piste qui joue le sien : ses oscillateurs s'effacent, tout le reste demeure.
    projet_t p;
    projet_vide(&p);
    std::strcpy(p.samples[PISTE_BASSE], "ma_prise");
    std::strcpy(p.samples2[PISTE_BASSE], "nappe");
    std::strcpy(p.samples_futs[FUT_CAISSE], "clac");
    p.envers[PISTE_BASSE] = ENVERS_ALTERNE;
    p.etouffe[FUT_CHARLEY] = 1;
    p.places[PISTE_BASSE][3] = 90;
    patch_t& patch = p.pistes[PISTE_BASSE].patch;
    patch.p[P_DEMITONS] = 31;
    patch.p[P_MIX] = 64;
    patch.p[P_MODE] = MODE_FM;
    patch.p[P_ENV_MOD] = 100;
    Json j = Json::lire(std::regex_replace(importer_json(sds(p), "x.sds"), std::regex("(-?[0-9]+)\\.[0-9]+"), "$1"));
    VERIFIER(j["samples"].taille() == 4 && j["samples"][0].s.empty());
    VERIFIER_TEXTE(j["samples"][1].s, "ma_prise");
    VERIFIER_TEXTE(j["samples2"][1].s, "nappe");
    VERIFIER_TEXTE(j["samples_futs"][1].s, "clac");
    VERIFIER(static_cast<int>(j["envers"][1].n) == ENVERS_ALTERNE && j["etouffe"][2].n == 1 && j["places"][1][3].n == 90);
    VERIFIER(j["avec_sample"].taille() == 4 && j["avec_sample"][0].genre == Json::rien && j["avec_sample"][1].genre == Json::objet);
    const Json &avec = j["avec_sample"][1]["son"], &sans = j["atelier"]["pistes"][1]["son"];
    VERIFIER(avec["reglages"]["osc1.demi_tons"].n == 7 && sans["reglages"]["osc2.demi_tons"].n == 7);
    // En FM, l'enveloppe menait l'indice : rien à mener dans un sample.
    VERIFIER(avec["fils"].taille() == 0 && sans["fils"].taille() == 1);
}

ESSAI(import_un_fichier_abime) {
    VERIFIER(importer_json({}, "x").empty());
    std::uint32_t h = 20261222;
    int relus = 0, refuses = 0;
    for (int k = 0; k < 6000; k++) {
        const int version = static_cast<int>(hasard(h) % PROJET_VERSION) + 1;
        std::vector<std::uint8_t> o = ecrire_version(ancien_possible(version), version);
        switch (hasard(h) % 4) {
            case 0:     // quelques octets
                for (std::uint32_t n = hasard(h) % 20; n > 0; n--) o[hasard(h) % o.size()] = static_cast<std::uint8_t>(hasard(h));
                break;
            case 1:     // tout, derrière un en-tête juste
                for (std::size_t i = 8; i < o.size(); i++) o[i] = static_cast<std::uint8_t>(hasard(h));
                break;
            case 2: o.resize(hasard(h) % (o.size() + 1)); break;        // coupé n'importe où
            default: o[4] = static_cast<std::uint8_t>(hasard(h) % 13);  // une autre version que la sienne
        }
        std::string t = importer_json(o, "x.sds");
        if (t.empty()) {
            refuses++;
            continue;
        }
        relus++;
        // Relu, il est toujours du JSON juste, et tout y est dans ses bornes.
        Json j = Json::lire(t);
        if (j.genre != Json::objet) VERIFIER(j.genre == Json::objet);
        if (j["tempo"].n < 40 || j["tempo"].n > 240 || j["accords"].taille() < 1 || j["accords"].taille() > 16 ||
            j["pistes"].taille() != 4 || j["pistes"][2]["pas"].taille() != static_cast<std::size_t>(j["pistes"][2]["longueur"].n) ||
            j["scenes"].taille() != static_cast<std::size_t>(j["nb_scenes"].n))
            VERIFIER(false);
    }
    VERIFIER(relus > 1000 && refuses > 500);
}

ESSAI(import_les_noms_en_json) {
    projet_t p;
    projet_defaut(&p);
    std::strcpy(p.nom, "L'\"été\" \\ 2");
    std::string t = importer_json(sds(p), "a\"b\n\xC3.sds");
    Json j = Json::lire(t);
    VERIFIER_TEXTE(j["nom"].s, "L'\"été\" \\ 2");
    VERIFIER_TEXTE(j["fichier"].s, "a\"b\n\xEF\xBF\xBD.sds");
    // Des octets que la DS garde mais qui ne sont pas de l'UTF-8 : une moitié de paire, un « / » trop long.
    std::memcpy(p.nom, "\xED\xA0\x80\xC0\xAF x", 8);
    VERIFIER(Json::lire(importer_json(sds(p), "x.sds")).genre == Json::objet);
}

ESSAI(import_un_son_du_lab_seul) {
    // Un .son au lieu d'un .sds : son patch, traduit comme celui d'une piste qui le joue.
    const std::vector<std::uint8_t> o = son_d_essai({.racines = {48, 60}, .canaux = 2});
    const Json j = Json::lire(importer_json(o, "essai.son"));
    VERIFIER_TEXTE(j["format"].s, "takotakt-lab");
    VERIFIER(j["sample"].n == 1 && j["grains"].n == 0 && j["table"].n == 0);
    VERIFIER(j["atelier"]["son"]["reglages"].genre == Json::objet && j["atelier"]["tranche"].genre == Json::objet);
    // Un sample se relit à sa hauteur exacte : ni l'écart de la console, ni ce que son patch dit des oscillateurs.
    VERIFIER(j["atelier"]["son"]["reglages"]["osc1.fin"].genre != Json::nombre && j["atelier"]["son"]["reglages"]["osc1.demi_tons"].genre != Json::nombre);
    // Coupé, abîmé : rien.
    VERIFIER(importer_json({o.data(), o.size() - 1}, "essai.son").empty());
    std::vector<std::uint8_t> casse = o;
    casse[70] ^= 1;
    VERIFIER(importer_json(casse, "essai.son").empty());
}

ESSAI(import_la_commande) {
    Dossier d;
    const std::string moteur = "'" + chemin_moteur() + "'";
    Dit r = commander(moteur + " --demo '" + (d / "ma démo.sds") + "' && " + moteur + " --importer '" + (d / "ma démo.sds") + "'", d);
    VERIFIER(r.code == 0 && r.erreur.empty());
    VERIFIER_TEXTE(Json::lire(r.sortie)["fichier"].s, "ma démo.sds");
    // Refusé : rien sur la sortie standard, une ligne sur la sortie d'erreur, un code différent de zéro.
    for (const char* quoi : {"/etc/hosts", "/nulle/part.sds"}) {
        r = commander(moteur + " --importer " + quoi, d);
        VERIFIER(r.code == 1 && r.sortie.empty());
        VERIFIER(std::count(r.erreur.begin(), r.erreur.end(), '\n') == 1);
    }
    VERIFIER(commander(moteur + " --importer", d).code == 2);
}
