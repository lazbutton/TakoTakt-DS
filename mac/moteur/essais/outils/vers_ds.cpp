// TakoTakt Atelier : écrire un morceau de la DS (S643). Le patch le plus proche d'un son, puis le morceau entier.
#include <algorithm>
#include <cmath>
#include <cstdarg>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <numbers>
#include <random>
#include <span>
#include <string>
#include <vector>

#include "ds/relire.h"
#include "ds/sons.h"
#include "essai.h"
#include "outils/importer.h"
#include "outils/importer_son.h"
#include "outils/mesurer_son.h"
#include "outils/patch_proche.h"
#include "outils/son_du_lab.h"
#include "outils/sons.h"
#include "outils/vers_ds.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::outils;

namespace {

// L'essai échoue, et dit pourquoi.
#define VERIFIER_DIT(condition, dit)                                                   \
    do {                                                                               \
        if (!(condition)) ::atelier::essais::echec(__FILE__, __LINE__, dit);           \
    } while (0)

std::string texte(const char* format, ...) {
    char t[400];
    va_list v;
    va_start(v, format);
    std::vsnprintf(t, sizeof t, format, v);
    va_end(v);
    return t;
}

// Un son repris de la DS, tel que l'app le rend : sept chiffres, comme l'écrit l'import.
Son repris(const patch_t& p, Source source = Source::oscillateurs) {
    Son s = son_du_patch(p, source);
    SonAtelier a = importer_son(p.p, 100, source);
    envoyer_les_voix_entieres(a, p.p);
    for (const Valeur& v : a.tranche)
        if (v.id == reg::id::tranche_envoi_echo) s.tranche.push_back(v);
    const auto arrondir = [](std::vector<Valeur>& v) {
        for (Valeur& x : v) x.valeur = std::strtod(texte("%.7g", x.valeur).c_str(), nullptr);
    };
    arrondir(s.reglages);
    arrondir(s.tranche);
    for (FilSon& f : s.fils) arrondir(f.reglages);
    return s;
}

patch_t au_hasard(std::mt19937& h) {
    patch_t p;
    for (int i = 0; i < NB_PARAMS; i++) p.p[i] = static_cast<std::uint8_t>(h() % (PARAMS[i].max + 1u));
    return p;
}

std::string difference(const patch_t& a, const patch_t& b) {
    std::string d;
    for (int i = 0; i < NB_PARAMS; i++)
        if (a.p[i] != b.p[i]) d += texte(" %d:%d→%d", i, a.p[i], b.p[i]);
    return d;
}

}  // namespace

ESSAI(vers_ds_un_son_de_la_ds_revient_tel_quel) {
    std::mt19937 h(643);
    std::vector<patch_t> patchs;
    for (int i = 0; i < NB_PREREGLAGES; i++) patchs.push_back(PREREGLAGES[i].patch);
    for (int i = 0; i < 300; i++) patchs.push_back(au_hasard(h));
    for (const patch_t& p : patchs)
        for (const Source source : {Source::oscillateurs, Source::sample}) {
            const PatchProche r = patch_proche(repris(p, source), &p, source);
            VERIFIER_DIT(r.le_meme && std::memcmp(&r.patch, &p, sizeof p) == 0, texte("écart %.4f%s", r.ecart, difference(p, r.patch).c_str()));
        }
}

ESSAI(vers_ds_un_bouton_tourne_seul_change) {
    // On tourne un réglage de la DS dans l'Atelier ; revenu, le patch n'a changé que de lui, ou de ce qui s'entend pareil.
    std::mt19937 h(644);
    int exacts = 0, tours = 0;
    for (int i = 0; i < 40; i++) {
        const patch_t avant = PREREGLAGES[h() % static_cast<unsigned>(NB_PREREGLAGES)].patch;
        patch_t apres = avant;
        const int k = static_cast<int>(h() % NB_PARAMS);
        apres.p[k] = static_cast<std::uint8_t>(h() % (PARAMS[k].max + 1u));
        const PatchProche r = patch_proche(repris(apres), &avant);
        tours++;
        exacts += std::memcmp(&r.patch, &apres, sizeof apres) == 0;
        VERIFIER_DIT(r.ecart < 0.05, texte("réglage %d, écart %.3f, voulu%s, rendu%s", k, r.ecart, difference(avant, apres).c_str(), difference(avant, r.patch).c_str()));
    }
    std::printf("    %d patchs sur %d au réglage près ; les autres s'entendent pareil\n", exacts, tours);
}

ESSAI(vers_ds_sans_savoir_d_ou_il_vient) {
    // Le même son, sans le patch d'où il vient : on le retrouve à l'oreille près.
    double pire = 0;
    for (int i = 0; i < NB_PREREGLAGES; i += 5) {
        const PatchProche r = patch_proche(repris(PREREGLAGES[i].patch), nullptr);
        pire = std::max(pire, r.ecart);
    }
    std::printf("    écart au pire : %.3f %%\n", pire);
    VERIFIER(pire < 0.2);
}

// Ce que devient sur la DS un son d'usine de l'Atelier : un sur « UN_SUR », de chaque famille.
BANC(vers_ds_les_sons_d_usine) {
    constexpr int UN_SUR = 9;
    std::vector<SonLu> sons;
    std::string faute;
    VERIFIER_DIT(lire_les_sons(std::string(ATELIER_VECTEURS) + "/../../sons", sons, faute), faute);
    double somme = 0, timbre = 0;
    int n = 0, vus = 0;
    for (const SonLu& lu : sons) {
        const Son& s = lu.son;
        if (s.kit() || !s.ds.empty() || vus++ % UN_SUR != 0) continue;
        PatchProche r = patch_proche(s, nullptr);
        Son d = son_du_patch(r.patch);
        d.note = s.note;
        const Jouer sec{.sans_espace = true};
        const double avant = ecart_de_timbre(jouer(s, phrase(s), sec), jouer(d, phrase(s), sec));
        const Approche a = approcher(s, r);
        std::printf("    %-28s écart %5.1f %%  timbre %4.1f dB (%4.1f sans retouche)  niveau %+5.1f dB  %+d dt\n", lu.id.c_str(), r.ecart, a.timbre, avant, a.niveau, r.demi_tons);
        somme += r.ecart;
        timbre += a.timbre;
        n++;
    }
    std::printf("    %d sons : écart %.1f %%, timbre %.1f dB en moyenne\n", n, somme / n, timbre / n);
}

ESSAI(vers_ds_l_import_dit_le_second_lfo) {
    // Il l'écrivait sans son nom : ce qu'il menait ne jouait pas dans l'Atelier.
    projet_t p;
    projet_defaut(&p);
    p.pistes[0].patch.p[P_LFO2_FILTRE] = 80;
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    const std::string j = importer_json({o, sizeof p}, "x.sds");
    VERIFIER(j.find("\"source\": \"lfo2\", \"cible\": \"filtre1.coupure\"") != std::string::npos);
    VERIFIER(j.find("\"source\": \"\"") == std::string::npos);
}

ESSAI(vers_ds_relire_garde_le_son) {
    // Un sinus d'une fréquence à l'autre : le même, au niveau près ; au-dessus de la bande qui reste, rien ne se replie.
    const auto sinus = [](double hz, double f, std::size_t n) {
        Onde o;
        o.frequence = f;
        for (std::size_t i = 0; i < n; i++) o.cotes[0].push_back(std::sin(2 * std::numbers::pi * hz * static_cast<double>(i) / f));
        return o;
    };
    for (const bool pleine : {true, false}) {
        const double f = frequence_du_lab(pleine);
        for (const double hz : {100.0, 1000.0, 0.42 * f}) {
            const Onde r = relire(sinus(hz, 48000, 9600), 1000, 2000, f, false);
            double pire = 0;
            for (std::size_t i = 0; i < 2000; i++) pire = std::max(pire, std::fabs(r.cotes[0][i] - std::sin(2 * std::numbers::pi * hz * (1000 / 48000.0 + static_cast<double>(i) / f))));
            VERIFIER_DIT(pire < 0.003, texte("%.0f Hz vers %.0f : %.5f", hz, f, pire));
        }
        VERIFIER_PROCHE(crete_de(relire(sinus(0.6 * f, 48000, 9600), 1000, 2000, f, false)), 0, 0.001);
    }
}

ESSAI(vers_ds_un_son_du_lab_se_relit) {
    patch_t neutre = PREREGLAGES[0].patch;
    std::vector<ZoneDuLab> zones;
    for (const int note : {40, 43, 60}) {
        Onde o;
        o.frequence = frequence_du_lab(true);
        for (auto& cote : o.cotes) cote.assign(300, note / 100.0);
        zones.push_back({note, o});
    }
    const std::vector<std::uint8_t> fichier = ecrire_son_du_lab("Essai", neutre, zones, true, 1);
    VERIFIER(!fichier.empty());
    VERIFIER(ds::SonDuLab::lire(fichier) != nullptr);
    VERIFIER(poids_du_son_du_lab(fichier) == 3u * 300 * 4);
    VERIFIER(poids_du_son_du_lab(std::span(fichier).first(40)) == 0u);
    VERIFIER(ecrire_son_du_lab("Essai", neutre, {}, true, 1).empty());
}

ESSAI(vers_ds_les_progressions) {
    // Chaque scène a la sienne : la version 11. Une seule : la 10, que toutes les DS lisent. Rien n'est à corriger.
    const std::string scenes = "\"scenes\": [{\"nom\": \"Un\"}, {\"nom\": \"Deux\", \"progression\": 2}]";
    const MorceauDs deux = vers_ds("{\"format\": \"takotakt-vers-ds\", \"accords\": [{\"fond\": 2}], " + scenes + ", \"progressions\": [[], [{\"fond\": 9, \"duree\": 6}, {\"fond\": 5, \"duree\": 2}]]}");
    VERIFIER(deux.sds.size() == sizeof(projet_t) && deux.sds[4] == PROJET_VERSION);
    VERIFIER_DIT(deux.reponse.find("\"corrige\": 0") != std::string::npos, deux.reponse);
    projet_t p;
    VERIFIER(ds::relire_projet(deux.sds, p));
    VERIFIER(projet_progression(&p, 0) == 0 && projet_progression(&p, 1) == 2);
    VERIFIER(p.accords[0].fond == 2 && p.nb_progressions[0] == 0 && p.nb_progressions[1] == 2);
    VERIFIER(p.progressions[1][0].fond == 9 && p.progressions[1][0].duree == 6 && p.progressions[1][1].fond == 5 && p.progressions[1][1].duree == 2);

    const MorceauDs une = vers_ds("{\"format\": \"takotakt-vers-ds\", \"accords\": [{\"fond\": 2}], \"scenes\": [{\"nom\": \"Un\"}, {\"nom\": \"Deux\", \"progression\": 0}], \"progressions\": [[], []]}");
    VERIFIER(une.sds.size() == TAILLE_V10 && une.sds[4] == 10 && une.sds[5] == 0);
    projet_t q;
    VERIFIER(ds::relire_projet(une.sds, q));
    VERIFIER(ds::octets_du_projet(q) == une.sds);
}

ESSAI(vers_ds_une_demande_abimee_se_refuse) {
    // Ni plantage, ni fichier : un mot dit pourquoi. Et ce qui manque prend ce qu'a un projet vide.
    for (const char* texte : {"", "{", "[]", "{\"format\": \"autre\"}", "{\"format\": \"takotakt-vers-ds\", \"base\": \"AAAA\"}",
                              "{\"format\": \"takotakt-vers-ds\", \"pistes\": [{\"son\": 3}]}",
                              "{\"format\": \"takotakt-vers-ds\", \"pistes\": [null, null, null, {\"boucle\": {\"octets\": \"AAAA\", \"impulsions\": 96, \"trames\": 100, \"tete\": 0}}]}",
                              "{\"format\": \"takotakt-vers-ds\", \"pistes\": [{\"boucle\": {\"octets\": \"\", \"impulsions\": 1e99}}]}",
                              "{\"format\": \"takotakt-vers-ds\", \"pistes\": [null, null, null, {\"tranches\": [{}, 3]}]}"}) {
        const MorceauDs m = vers_ds(texte);
        VERIFIER_DIT(m.sds.empty() && m.sons.empty() && m.reponse.find("refus") != std::string::npos, std::string(texte) + " : " + m.reponse);
    }
    const MorceauDs vide = vers_ds("{\"format\": \"takotakt-vers-ds\", \"tempo\": 1e30, \"accords\": [{\"fond\": -4}, 7], \"scenes\": [{\"cycle\": \"x\"}], \"batterie\": {\"futs\": [{\"pas\": [{\"on\": 1}], \"force\": -8}]}}");
    VERIFIER(vide.sds.size() == TAILLE_V10);
    projet_t p;
    VERIFIER(ds::relire_projet(vide.sds, p));
    VERIFIER(p.tempo == 240);
    VERIFIER(p.nb_accords == 2);
    VERIFIER(p.batterie.pas[0][0].on == 1);
}
