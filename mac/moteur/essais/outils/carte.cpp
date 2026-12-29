// TakoTakt Atelier : poser un morceau sur la carte d'une DS (S652). Une fausse carte dans un dossier : rien n'y est remplacé,
// et quoi qu'il arrive en route elle est comme avant, ou porte le morceau entier.
#include <algorithm>
#include <cerrno>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <ios>
#include <iterator>
#include <map>
#include <string>
#include <vector>

#include "ds/relire.h"
#include "ds/son_d_essai.h"
#include "essai.h"
#include "outils/carte.h"
#include "outils/lecture.h"

extern "C" {
#include "projet.h"
}

using namespace atelier;
using namespace atelier::essais;
using atelier::outils::poser_sur_la_carte;
using atelier::outils::PoserSurLaCarte;
using atelier::outils::SurLaCarte;
namespace fs = std::filesystem;

namespace {

using Octets = std::vector<std::uint8_t>;
void ecrire(const fs::path& ou, const Octets& o) {
    fs::create_directories(ou.parent_path());
    std::ofstream f(ou, std::ios::binary);
    f.write(reinterpret_cast<const char*>(o.data()), static_cast<std::streamsize>(o.size()));
}
Octets lire(const fs::path& ou) {
    std::ifstream f(ou, std::ios::binary);
    return {std::istreambuf_iterator<char>(f), {}};
}
// Tout ce que porte la carte, fichier par fichier : ce que la DS y lirait.
std::map<std::string, Octets> photo(const fs::path& carte) {
    std::map<std::string, Octets> m;
    for (const auto& e : fs::recursive_directory_iterator(carte)) m[fs::relative(e.path(), carte).string()] = e.is_regular_file() ? lire(e.path()) : Octets{};
    return m;
}

// Un morceau prêt à partir, tel que l'écrit --vers-ds : la démo, dont deux pistes et un fût jouent un son du Lab.
void preparer(const fs::path& ou, const SonDEssai& un = {}, const char* nom = "Moon") {
    projet_t p;
    projet_defaut(&p);
    std::memset(p.nom, 0, sizeof p.nom);
    std::strcpy(p.nom, nom);
    std::strcpy(p.samples[0], "aurora");
    std::strcpy(p.samples[3], "nuit");
    std::strcpy(p.samples_futs[1], "aurora");
    std::strcpy(p.samples[2], "absent");
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    ecrire(ou / "projets/moon.sds", {o, o + sizeof p});
    ecrire(ou / "sons/aurora.son", son_d_essai(un));
    ecrire(ou / "sons/nuit.son", son_d_essai({.racines = {48, 60}}));
}
projet_t projet_de(const fs::path& ou) {
    projet_t p{};
    VERIFIER(ds::relire_projet(lire(ou), p));
    return p;
}
fs::path une_carte(const Dossier& d) {
    const fs::path c = d / "carte/takotakt";
    fs::create_directories(c / "projets");
    ecrire(c / "projets/demo.sds", {1, 2, 3});
    ecrire(c / "reglages.bin", {4, 5});
    return c;
}

}  // namespace

ESSAI(carte_un_morceau_y_est_entier) {
    Dossier d;
    const fs::path c = une_carte(d), pret = d / "pret";
    preparer(pret);
    double part = -1;
    PoserSurLaCarte comment;
    comment.avance = [&part](double p) {
        VERIFIER(p >= part);
        part = p;
        return true;
    };
    const auto avant = photo(c);
    const SurLaCarte r = poser_sur_la_carte(pret, c, comment);
    VERIFIER_TEXTE(r.fichier, "moon");
    VERIFIER_TEXTE(r.refus, "");
    VERIFIER_PROCHE(part, 1, 1e-9);
    auto apres = photo(c);
    VERIFIER(apres["projets/moon.sds"] == lire(pret / "projets/moon.sds"));
    VERIFIER(apres["sons/aurora.son"] == lire(pret / "sons/aurora.son"));
    VERIFIER(apres["sons/nuit.son"] == lire(pret / "sons/nuit.son"));
    VERIFIER(apres.size() == avant.size() + 4);         // le dossier des sons, deux sons, le morceau

    // Encore une fois : un autre nom pour lui, le même son pour ses pistes.
    VERIFIER_TEXTE(poser_sur_la_carte(pret, c).fichier, "moon_2");
    VERIFIER(photo(c).size() == apres.size() + 1);
    VERIFIER(photo(c)["projets/moon.sds"] == apres["projets/moon.sds"]);
}

ESSAI(carte_un_autre_son_du_meme_nom_garde_le_sien) {
    Dossier d;
    const fs::path c = une_carte(d), pret = d / "pret";
    preparer(pret);
    // Sur la carte, un autre « Aurora » ; et le même « nuit », avec ce que seul le Lab en garde.
    const Octets autre = son_d_essai({.racines = {72}});
    ecrire(c / "sons/Aurora.son", autre);
    Octets marque;
    {
        const Octets o = lire(pret / "sons/nuit.son");
        fson_lecteur_t l;
        const auto dedans = [](void* ctx, std::uint32_t ou, void* vers, std::uint32_t n) {
            const auto& s = *static_cast<const Octets*>(ctx);
            if (ou > s.size() || n > s.size() - ou) return false;
            std::memcpy(vers, s.data() + ou, n);
            return true;
        };
        VERIFIER(fson_ouvrir(&l, dedans, const_cast<Octets*>(&o), static_cast<std::uint32_t>(o.size())) == FSON_OK);
        fson_etiquette_t e;
        fson_etiquette_regler(&e, 1, "nuits");
        std::vector<std::uint8_t> tampon(FSON_BLOC);
        VERIFIER(fson_recopier(&l, "Une nuit", &e, [](void* ctx, const void* x, std::uint32_t n) {
            const auto* b = static_cast<const std::uint8_t*>(x);
            static_cast<Octets*>(ctx)->insert(static_cast<Octets*>(ctx)->end(), b, b + n);
            return true;
        }, &marque, tampon.data(), FSON_BLOC) == FSON_OK);
        VERIFIER(marque != o);
    }
    ecrire(c / "sons/nuit.son", marque);

    VERIFIER_TEXTE(poser_sur_la_carte(pret, c).fichier, "moon");
    VERIFIER(lire(c / "sons/Aurora.son") == autre);
    VERIFIER(lire(c / "sons/nuit.son") == marque);
    VERIFIER(lire(c / "sons/aurora_2.son") == lire(pret / "sons/aurora.son"));
    const projet_t p = projet_de(c / "projets/moon.sds");
    VERIFIER_TEXTE(p.samples[0], "aurora_2");
    VERIFIER_TEXTE(p.samples_futs[1], "aurora_2");
    VERIFIER_TEXTE(p.samples[3], "nuit");
    VERIFIER_TEXTE(p.samples[2], "absent");
    // Rien d'autre n'a changé au morceau.
    projet_t q = projet_de(pret / "projets/moon.sds");
    std::memcpy(q.samples[0], p.samples[0], FICHIER_MAX);
    std::memcpy(q.samples_futs[1], p.samples_futs[1], FICHIER_MAX);
    VERIFIER(std::memcmp(&p, &q, sizeof p) == 0);
}

// Deux sons du même morceau, dont l'un prendrait le nom de l'autre en se faisant de la place : chaque piste, chaque fût joue le sien.
ESSAI(carte_deux_sons_qui_voudraient_le_meme_nom) {
    struct Cas {
        const char *un, *autre_un, *deux;
        bool porte, deja, inverse;
    };
    const Octets premier = son_d_essai({}), second = son_d_essai({.racines = {48, 60}}), autre = son_d_essai({.racines = {72}}), autre2 = son_d_essai({.racines = {74}});
    for (const Cas& cas : {Cas{"aurora", "aurora", "aurora_2", true, false, false}, Cas{"aurora", "aurora", "aurora_2", true, false, true},
                           Cas{"aurora", "aurora", "Aurora_2", true, false, false}, Cas{"aurora", "aurora", "aurora_2", true, true, false},
                           Cas{"aurora", "aurora", "aurora_2", false, false, false}, Cas{"Aurora", "aurora", "aurora_2", true, false, false}}) {
        Dossier d;
        const fs::path c = une_carte(d), pret = d / "pret";
        projet_t p;
        projet_defaut(&p);
        std::memset(p.nom, 0, sizeof p.nom);
        std::strcpy(p.nom, "Moon");
        const int a = cas.inverse ? 3 : 0, b = 3 - a;
        std::strcpy(p.samples[a], cas.un);
        std::strcpy(p.samples2[2], cas.autre_un);
        std::strcpy(p.samples_futs[1], cas.un);
        std::strcpy(p.samples[b], cas.deux);
        std::strcpy(p.samples2[0], cas.deux);
        std::strcpy(p.samples_futs[2], cas.deux);
        const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
        ecrire(pret / "projets/moon.sds", {o, o + sizeof p});
        ecrire(pret / "sons" / (std::string(cas.un) + ".son"), premier);
        if (cas.porte) ecrire(pret / "sons" / (std::string(cas.deux) + ".son"), second);
        ecrire(c / "sons/aurora.son", autre);
        if (cas.deja) ecrire(c / "sons/aurora_2.son", autre2);

        VERIFIER_TEXTE(poser_sur_la_carte(pret, c).fichier, "moon");
        const projet_t q = projet_de(c / "projets/moon.sds");
        const auto joue = [&](const char* nom) { return lire(c / "sons" / (std::string(nom) + ".son")); };
        for (const char* nom : {q.samples[a], q.samples2[2], q.samples_futs[1]}) VERIFIER(joue(nom) == premier);
        for (const char* nom : {q.samples[b], q.samples2[0], q.samples_futs[2]}) {
            // Celui qu'on n'a pas garde son nom, et rien ne s'y est mis.
            if (cas.porte) VERIFIER(joue(nom) == second);
            else VERIFIER(std::string(nom) == cas.deux && joue(nom).empty());
        }
        VERIFIER(joue("aurora") == autre);
        if (cas.deja) VERIFIER(joue("aurora_2") == autre2);
        VERIFIER(std::distance(fs::directory_iterator(c / "sons"), fs::directory_iterator{}) == 2 + cas.deja + cas.porte);
    }
}

ESSAI(carte_retiree_ou_pleine_elle_est_comme_avant) {
    Dossier d;
    const fs::path pret = d / "pret";
    preparer(pret);
    const std::size_t total = lire(pret / "sons/aurora.son").size() + lire(pret / "sons/nuit.son").size() + sizeof(projet_t);
    int essais = 0;
    for (const auto& [erreur, mot] : {std::pair{ENXIO, "partie"}, std::pair{ENOSPC, "pleine"}, std::pair{EROFS, "protegee"}, std::pair{ECANCELED, "arret"}})
        for (std::size_t n = 0; n < total; n += total / 7) {
            const fs::path c = une_carte(d);
            const auto avant = photo(c);
            PoserSurLaCarte comment;
            comment.essai_octets = n;
            comment.essai_erreur = erreur;
            const SurLaCarte r = poser_sur_la_carte(pret, c, comment);
            VERIFIER_TEXTE(r.refus, mot);
            VERIFIER_TEXTE(r.fichier, "");
            VERIFIER(photo(c) == avant);
            essais++;
            fs::remove_all(c.parent_path());
        }
    // Arrêté par celui qui regarde.
    const fs::path c = une_carte(d);
    const auto avant = photo(c);
    PoserSurLaCarte comment;
    comment.avance = [](double part) { return part < 0.6; };
    VERIFIER_TEXTE(poser_sur_la_carte(pret, c, comment).refus, "arret");
    VERIFIER(photo(c) == avant);
    std::printf("    %d coupures\n", essais);
}

ESSAI(carte_tuee_au_milieu_rien_a_moitie) {
    // L'app et le moteur tués en pleine écriture, ou la carte arrachée : il reste un fichier que la DS ne lit pas, et l'envoi d'après
    // le balaie.
    Dossier d;
    const fs::path c = une_carte(d), pret = d / "pret";
    preparer(pret);
    ecrire(c / "projets/.takotakt-123.tmp", {9, 9});
    ecrire(c / "sons/.takotakt-123.tmp", {9});
    VERIFIER_TEXTE(poser_sur_la_carte(pret, c).fichier, "moon");
    for (const auto& [nom, o] : photo(c)) VERIFIER(nom.find(".tmp") == std::string::npos);
}

ESSAI(carte_ce_qui_n_en_est_pas_une) {
    Dossier d;
    const fs::path pret = d / "pret", ailleurs = d / "ailleurs";
    preparer(pret);
    VERIFIER_TEXTE(poser_sur_la_carte(pret, d / "rien").refus, "partie");
    // Un dossier de la carte qui est un lien mènerait ailleurs sur le Mac.
    fs::create_directories(ailleurs);
    const fs::path c = d / "carte/takotakt";
    fs::create_directories(c);
    fs::create_directory_symlink(ailleurs, c / "projets");
    VERIFIER_TEXTE(poser_sur_la_carte(pret, c).refus, "partie");
    fs::remove(c / "projets");
    fs::create_directories(c / "projets");
    fs::create_directory_symlink(ailleurs, c / "sons");
    VERIFIER_TEXTE(poser_sur_la_carte(pret, c).refus, "partie");
    VERIFIER(fs::is_empty(ailleurs));
    fs::remove(c / "sons");
    // Ce qu'on porte est abîmé : rien ne part.
    Octets son = lire(pret / "sons/aurora.son");
    son[son.size() / 2] ^= 1;
    ecrire(pret / "sons/aurora.son", son);
    VERIFIER_TEXTE(poser_sur_la_carte(pret, c).refus, "moteur");
    VERIFIER_TEXTE(poser_sur_la_carte(d / "rien", c).refus, "moteur");
    VERIFIER(photo(c).size() == 1);
}
