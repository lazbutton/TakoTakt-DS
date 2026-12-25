// TakoTakt Atelier : les huit molettes, les mêmes sur tous les sons (S212) : ce que disent leurs fichiers, et ce qu'en
// disent les bancs (voir molettes.h).
#include "sons/molettes.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

#include "essai.h"
#include "outils/fabriquer_sons.h"
#include "outils/huit.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"
#include "outils/sons.h"
#include "registre_gen.h"

using namespace atelier::outils;

namespace atelier::essais {

namespace {

namespace id = atelier::reg::id;

// −120 dB : ce que l'arrondi d'un effet posé, muet, laisse derrière lui.
constexpr double RIEN_AU_REPOS_DB = -120;

const std::vector<SonLu>& tous() {
    static const std::vector<SonLu> sons = [] {
        std::vector<SonLu> s;
        std::string pourquoi;
        const char* ailleurs = std::getenv("SONS_DOSSIER");
        if (!lire_les_sons(ailleurs != nullptr ? std::string(ailleurs) : std::string(ATELIER_VECTEURS) + "/../../sons", s, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
        return s;
    }();
    return sons;
}

bool la_mene(const FilSon& f, std::size_t k) {
    return f.source == atelier::reg::source::macro1 + k || std::lround(valeur_de(f.reglages, id::fil_via)) == static_cast<long>(k) + 1;
}

}  // namespace

double reste_db(const Stereo& a, const Stereo& b) {
    double reste = 0, tout = 0;
    for (std::size_t i = 0; i < std::min(a.g.size(), b.g.size()); i++) {
        reste += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]) + (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
        tout += a.g[i] * a.g[i] + a.d[i] * a.d[i];
    }
    return reste > 0 && tout > 0 ? 10 * std::log10(reste / tout) : -400;
}

HuitJugees juger_les_huit(const Son& s) {
    const AuRepos la = outils::au_repos(s);
    HuitJugees h;
    h.molettes = outils::juger_les_huit(s, la);
    Son sans = s;
    retirer_les_macros(sans);
    h.au_repos = reste_db(la.phrase, outils::au_repos(sans).phrase);
    return h;
}

int dire_les_huit(const Son& s, const HuitJugees& h) {
    int defauts = 0;
    for (std::size_t k = 0; k < h.molettes.size(); k++) {
        const Jugement& j = h.molettes[k];
        std::printf("        %-8s", les_huit(s.kit())[k]);
        for (std::size_t b = 0; b < 2; b++) {
            const Bout& c = j.bouts[b];
            if (!c.joue) continue;
            if (j.duree > 0) std::printf("  à %3zu %% : %.0f ms (au repos : %.0f)", b * 100, c.duree, j.duree);
            else std::printf("  à %3zu %% : %+5.1f LU, crête %+5.1f dB, timbre %4.1f dB, côté %+5.1f, volume %4.1f dB, reste %+4.0f dB", b * 100, c.lu, c.crete, c.timbre, c.cote, c.mouvement, c.reste);
        }
        std::printf("%s%s\n", j.fait ? "" : "  DÉFAUT : ne fait pas ce que dit son nom", j.tient ? "" : "  DÉFAUT : sort de ±3 LU, ou de 0 dB");
        defauts += (j.fait ? 0 : 1) + (j.tient ? 0 : 1);
    }
    if (h.au_repos > RIEN_AU_REPOS_DB) std::printf("        DÉFAUT : les huit au repos changent le son (%.0f dB)\n", h.au_repos), defauts++;
    return defauts;
}

// ---- Ce qui se lit sans rien jouer.

ESSAI(huit_chaque_son_les_porte_dans_l_ordre) {
    VERIFIER(tous().size() == 265);
    for (const SonLu& s : tous()) {
        const auto non = [&](const std::string& quoi) { echec(__FILE__, __LINE__, s.id + " : " + quoi); };
        if (!suit_les_huit(s.son)) {
            non("ses macros ne sont pas les huit de sa sorte, dans l'ordre");
            continue;
        }
        for (std::size_t k = 0; k < s.son.macros.size(); k++) {
            const std::string nom = s.son.macros[k].nom;
            const double repos = valeur_de(s.son.macros[k].reglages, id::macro_valeur);
            bool mene = false;
            for (const FilSon& f : s.son.fils) {
                if (!la_mene(f, k)) continue;
                mene = true;
                // Au repos, chaque fil vaut zéro : le son ne dépend pas de ses molettes.
                const double decalage = valeur_de(f.reglages, id::fil_decalage);
                if (f.source == atelier::reg::source::macro1 + k ? repos + decalage != 0 : repos != 0) non("« " + nom + " » pousse au repos");
            }
            if (!mene) non("« " + nom + " » ne mène rien");
        }
        // Les deux mots d'un son se lisent à l'écran : en anglais, sans accent ni apostrophe courbe.
        if (std::any_of(s.son.description.begin(), s.son.description.end(), [](char c) { return static_cast<unsigned char>(c) >= 128; })) non("ses mots : « " + s.son.description + " »");
    }
}

// Recâbler deux fois ne change rien : un son qui a les huit ne bouge plus.
ESSAI(huit_recabler_laisse_un_son_qui_les_a) {
    for (const SonLu& s : tous()) {
        if (!s.son.ds.empty()) continue;
        Son x = s.son;
        const Recablage r = recabler(x);
        VERIFIER(r.gardes.empty() && r.perdus.empty());
        if (ecrire_son(x) != ecrire_son(s.son)) echec(__FILE__, __LINE__, s.id + " a bougé");
    }
}

// Un son d'avant : une macro qui faisait déjà le rôle garde son fil et sa course, l'autre est perdue et se dit.
ESSAI_DE_MESURE(huit_recabler_garde_ce_qui_faisait_le_role) {
    Son s;
    s.nom = "Son d'essai";
    s.famille = "basses";
    s.note = 48;
    s.reglages = {{id::ampli_volume, 25}, {id::filtre1_coupure, 700}, {id::env_ampli_relache, 120}};
    s.macros = {{"Goudron", {}}, {"Brillance", {{id::macro_valeur, 50}}}};
    s.fils = {{atelier::reg::source::macro1, id::osc1_quantite, 0, {{id::fil_quantite, 40}}}, {atelier::reg::source::macro2, id::filtre1_coupure, 0, {{id::fil_quantite, 34}, {id::fil_decalage, -50}}}};
    const Son avant = s;
    const Recablage r = recabler(s);
    VERIFIER(suit_les_huit(s));
    VERIFIER(r.gardes.size() == 1 && r.gardes[0] == "Cutoff ← Brillance");
    VERIFIER(r.perdus.size() == 1 && r.perdus[0] == "Goudron : osc1.quantite");
    const auto la = std::find_if(s.fils.begin(), s.fils.end(), [](const FilSon& f) { return f.cible == id::filtre1_coupure; });
    VERIFIER(la != s.fils.end() && la->source == atelier::reg::source::macro1 && valeur_de(la->reglages, id::fil_quantite) == 34);
    Son nu = avant;
    retirer_les_macros(nu);
    VERIFIER(reste_db(jouer(nu, phrase(nu)), jouer(s, phrase(s))) < RIEN_AU_REPOS_DB);
    for (std::size_t k = 0; k < 8; k++) {
        const Jugement& j = r.molettes[k];
        if (!j.fait || !j.tient) echec(__FILE__, __LINE__, std::string("« ") + HUIT_D_UN_INSTRUMENT[k] + " »");
    }
}

}  // namespace atelier::essais
