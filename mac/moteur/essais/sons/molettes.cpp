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
#include "mesures/banc.h"
#include "noyau/bloc.h"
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
    Son toutes = s;
    for (MacroSon& m : toutes.macros) poser(m.reglages, id::macro_valeur, 100);
    h.toutes_lu = intensite_de(jouer(toutes, phrase(s)), &h.toutes_crete) - la.lu;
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
    // Ce n'est plus le même son, mais il ne se tait pas et ne sature pas la piste.
    const bool vit = h.toutes_lu > -12 && h.toutes_crete < 6;
    std::printf("        les huit à fond : %+.1f LU, crête %+.1f dB%s\n", h.toutes_lu, h.toutes_crete, vit ? "" : "  DÉFAUT");
    defauts += vit ? 0 : 1;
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

// Ce qui garde son niveau au son quand on tourne une molette retire du volume, et s'additionne : les huit ensemble ne le
// font jamais taire. Il lui reste un quart de son volume ; à un fût, dont le volume va au carré, la moitié.
ESSAI(huit_ensemble_ne_font_pas_taire_un_son) {
    for (const SonLu& s : tous()) {
        const auto compter = [&](std::uint16_t cible, std::size_t ou, double volume, double au_plus) {
            double tout = 0;
            for (std::size_t k = 0; k < 8; k++) {
                double pire = 0;
                for (const double vers : {0.0, 100.0}) {
                    double somme = 0;
                    for (const FilSon& f : s.son.fils) {
                        if (f.source != atelier::reg::source::macro1 + k || f.cible != cible || f.cible_rang != ou) continue;
                        const double x = 0.01 * valeur_de(f.reglages, id::fil_quantite) * (vers + valeur_de(f.reglages, id::fil_decalage));
                        const double bas = std::min(0.0, valeur_de(f.reglages, id::fil_minimum) - volume), haut = std::max(0.0, valeur_de(f.reglages, id::fil_maximum) - volume);
                        somme += std::clamp(x, bas, haut);
                    }
                    pire = std::max(pire, -somme);
                }
                tout += pire;
            }
            if (tout > (au_plus + 0.001) * volume) echec(__FILE__, __LINE__, s.id + " : ses molettes ensemble retirent " + std::to_string(100 * tout / volume) + " % de son volume");
        };
        if (!s.son.kit()) compter(id::ampli_volume, 0, valeur_de(s.son.reglages, id::ampli_volume), 0.75);
        for (std::size_t f = 0; f < s.son.futs.size(); f++) compter(id::fut_couleur_volume, f, valeur_de(s.son.futs[f], id::fut_couleur_volume), 0.5);
    }
}

// Recâbler deux fois ne change rien : un son qui a les huit ne bouge plus.
ESSAI(huit_recabler_laisse_un_son_qui_les_a) {
    for (const SonLu& s : tous()) {
        // Un son qui ne les a pas se dit plus haut : ici, il se recâblerait pour de bon, en une dizaine de secondes.
        if (!s.son.ds.empty() || !suit_les_huit(s.son)) continue;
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

// Decay d'un kit mène trois réglages d'un fût (S212 les ouvre aux fils) : le déclin du corps, celui du bruit, la durée de la
// claque. La queue de la frappe, jusqu'à −60 dB, à 0, 50 et 100 % ; la frappe d'après ; la molette tournée pendant une
// frappe ; et sans fil, ou au repos, le son d'avant.
ESSAI_DE_MESURE(huit_decay_mene_le_declin_des_futs) {
    constexpr int KIT = atelier::PISTE_BATTERIE;
    constexpr const char *CORPS = "fut_corps", *BRUIT = "fut_bruit", *CLAQUE = "fut_claque";
    const struct {
        const char *couche, *reglage;
        double ms, quantite;
    } menes[] = {{CORPS, "fut_corps.declin", 200, 30.1}, {BRUIT, "fut_bruit.declin", 200, 30.1}, {CLAQUE, "fut_claque.duree", 60, 44.6}};
    for (const auto& m : menes) {
        const auto preparer = [&](banc::Etabli& e, double macro, bool fil) {
            e.regler(KIT, "fut.couches", 1);
            for (const char* c : {CORPS, BRUIT, CLAQUE}) e.regler(KIT, std::string(c) + ".niveau", std::string(c) == m.couche ? 100 : 0);
            e.regler(KIT, "fut_corps.accord", 2000);
            e.regler(KIT, "fut_corps.chute", 0);
            e.regler(KIT, "fut_bruit.coupure", 6000);
            e.regler(KIT, "fut_claque.hauteur", 6000);
            e.regler(KIT, m.reglage, m.ms);
            if (!fil) return;
            e.fil(KIT, 0, atelier::reg::source::macro1, m.reglage, m.quantite);
            e.regler(KIT, "fil.decalage", -50);
            e.regler(KIT, "macro.valeur", macro);
        };
        const auto queue_ms = [](const banc::Son& s) { return banc::instant_ms(s.g, 48000, 0.001, true); };
        double durees[3] = {};
        for (int k = 0; k < 3; k++) {
            banc::Etabli e;
            preparer(e, 50.0 * k, true);
            e.frapper(0);
            durees[k] = queue_ms(e.rendre(1.2));
        }
        // La même frappe, le réglage écrit dans le fût, sans aucun fil : elle ne doit rien au fil quand il est au repos.
        banc::Etabli sans, repos;
        preparer(sans, 50, false);
        preparer(repos, 50, true);
        sans.frapper(0);
        repos.frapper(0);
        const double au_repos = banc::nul_db(sans.rendre(0.5).g, repos.rendre(0.5).g);
        // La frappe d'après : la molette tournée entre deux.
        banc::Etabli deux;
        preparer(deux, 50, true);
        deux.frapper(0);
        const double avant = queue_ms(deux.rendre(1));
        deux.regler(KIT, "macro.valeur", 0);
        deux.rendre(0.05);
        deux.frapper(0);
        const double apres = queue_ms(deux.rendre(1));
        // Pendant une frappe longue, d'un bout à l'autre : pas plus de cassure que la même qu'on laisse finir.
        const auto cassure = [&](bool tourne) {
            banc::Etabli e;
            preparer(e, 50, true);
            e.regler(KIT, "fut_corps.accord", 110);
            e.regler(KIT, m.reglage, 400);
            e.frapper(0);
            banc::Signal s = e.rendre(0.03).g;
            for (const double vers : {100.0, 0.0, 100.0, 50.0}) {
                if (tourne) e.regler(KIT, "macro.valeur", vers);
                const banc::Son x = e.rendre(0.03);
                s.insert(s.end(), x.g.begin(), x.g.end());
            }
            return banc::cassure_db(s);
        };
        const double laisse = cassure(false), tourne = cassure(true);
        std::printf("    %-16s  0 %% : %.0f ms, 50 %% : %.0f, 100 %% : %.0f ; la frappe d'après : %.0f puis %.0f ; au repos %.0f dB ; cassure %+.1f dB en tournant\n", m.reglage, durees[0], durees[1], durees[2], avant, apres, au_repos,
                    tourne - laisse);
        VERIFIER_PROCHE(durees[0] / durees[1], 0.25, 0.04);
        VERIFIER_PROCHE(durees[2] / durees[1], 4, 0.4);
        VERIFIER_PROCHE(avant, durees[1], 0.1 * durees[1]);
        VERIFIER_PROCHE(apres, durees[0], 0.1 * durees[1]);
        VERIFIER(au_repos < -200);
        VERIFIER(tourne < laisse + 1);
    }
}

// Un kit de la DS, tel que l'import le pose : les sons de la console, sans couches. Aucun fichier de mac/sons n'en est un.
BANC(huit_un_kit_de_la_ds_tel_quel) {
    int defauts = 0;
    for (int modele = 0; modele < 4; modele++) {
        Son kit;
        kit.nom = "Kit de la DS";
        kit.famille = "kits";
        // Un peu sous le volume de la console : à 100, ses crêtes touchent déjà 0 dB avant qu'on tourne rien.
        for (int f = 0; f < 8; f++) kit.futs.push_back({{id::fut_modele, static_cast<double>(modele)}, {id::fut_ds_volume, 70}});
        poser_les_huit(kit);
        VERIFIER(suit_les_huit(kit));
        VERIFIER(kit.effets.size() == 3);
        std::printf("    les sons « DS %d »\n", modele + 1);
        defauts += dire_les_huit(kit, juger_les_huit(kit));
    }
    VERIFIER(defauts == 0);
}

}  // namespace atelier::essais
