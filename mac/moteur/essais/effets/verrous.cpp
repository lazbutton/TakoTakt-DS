// TakoTakt Atelier : un pas qui verrouille le réglage d'un effet, en pleine note (S35).
//
// Un verrou saute dans la table des réglages d'une voix : la note qui part avec lui doit l'avoir dès son
// premier échantillon. Un effet, lui, traite un son qui dure : multiplié d'un coup par une autre valeur, il
// claque. Le fader s'en gardait (S19), les effets de mouvement aussi (S16) ; ici, le mélange de l'emplacement
// et chaque réglage continu de chaque effet, dans le moteur entier, sous un vrai verrou.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "noyau/evenement.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Verrouille un réglage de l'emplacement 0 de la piste 0 au tour 150, au quart d'un tour, et le rend au tour 300.
struct Verrou : Meneur {
    std::uint16_t id = 0;
    double valeur = 0;
    int tours = 0;
    void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        if (++tours != 150 && tours != 300) return;
        Evenement e;
        e.sorte = tours == 150 ? Sorte::Reglage : Sorte::ReglageRendu;
        e.quand = 17;
        e.tranche = 0;
        e.rang = 0;
        e.id = id;
        e.valeur = valeur;
        file.ajouter(e);
    }
};

// Un sinus grave tenu sur la piste 0, à travers « module » ; « verrou » (s'il y en a un) verrouille un réglage
// en pleine note. Rend 0,6 s : le verrou tombe à 0,2 s, il est rendu à 0,4 s. « pose » : un réglage de l'effet
// posé d'emblée, pour entendre ce qu'il fait une fois là.
Son a_travers(const std::string& module, Verrou* verrou, const reg::Reglage* pose = nullptr, double valeur = 0) {
    Etabli e({48000, 0, false, 1});
    e.regler(0, "osc1.onde", 3);
    e.regler(0, "filtre1.actif", 0);
    e.effet(0, 0, module);
    if (pose != nullptr) e.regler(0, pose->id, valeur, 0);
    e.note(0, 45, 127);
    e.rendre(0.3);
    if (verrou != nullptr) e.moteur().mener(verrou);
    return e.rendre(0.6);
}

// La cassure d'un son, sous sa crête.
double clic(const Son& s) { return std::max(cassure_db(s.g), cassure_db(s.d)) - std::max(niveaux(s.g).crete_db, niveaux(s.d).crete_db); }

struct Mesure {
    std::string id;
    double valeur = 0, clic = SILENCE_DB, reference = SILENCE_DB;
    bool claque() const { return clic >= std::max(-30.0, reference + 6); }
};

// Les réglages qui multiplient le son : le mélange de l'emplacement, un gain, un niveau de sortie.
bool multiplie(const std::string& id) { return id.ends_with(".melange") || id.ends_with(".gain") || id.ends_with(".sortie"); }

// Chaque réglage continu de chaque effet (son mélange compris), verrouillé au bout de sa course le plus loin
// de sa valeur par défaut. « tous » : sinon, ceux qui multiplient le son seulement. « un_sur » : un sur tant.
std::vector<Mesure> mesurer_les_verrous(bool tous, int un_sur) {
    std::vector<Mesure> mesures;
    std::string module;
    double reference = SILENCE_DB;
    int compte = 0;
    for (std::size_t k = 0; k < reg::NB_REGLAGES; k++) {
        const reg::Reglage& r = reg::REGLAGES[k];
        if (r.portee != reg::Portee::effet || (r.code >> 8) == reg::code_module::emplacement || r.genre != reg::Genre::continu || r.retire) continue;
        const std::string id = r.id;
        if (!tous && !multiplie(id)) continue;
        if (compte++ % un_sur != 0) continue;
        const std::string le_module = id.substr(0, id.find('.'));
        if (le_module != module) {
            module = le_module;
            reference = clic(a_travers(module, nullptr));
        }
        Verrou v;
        v.id = r.code;
        v.valeur = r.max - r.defaut >= r.defaut - r.min ? r.max : r.min;
        // Ce que le son casse de lui-même : sans le verrou, et le réglage tenu à cette valeur (une distorsion à
        // fond fait un carré, un anneau à 5 kHz un son aigu : ils cassent sans que rien ne claque).
        const double tenu = clic(a_travers(module, nullptr, &r, v.valeur));
        mesures.push_back({id, v.valeur, clic(a_travers(module, &v)), std::max(reference, tenu)});
    }
    return mesures;
}

}  // namespace

ESSAI(effets_un_verrou_ne_claque_pas) {
    // Ceux qui multiplient le son : c'étaient eux qui claquaient (43 sur 179 avant S35, le mélange de tous
    // les effets en tête). Tous, un par un : BANC(effets_verrous), vingt secondes. Sous un sanitaire, un sur
    // six : le chemin est le même pour tous.
    const std::vector<Mesure> mesures = mesurer_les_verrous(false, sous_sanitaire() ? 6 : 1);
    int claquent = 0;
    double pire = SILENCE_DB;
    std::string lequel;
    for (const Mesure& m : mesures) {
        if (m.claque()) {
            claquent++;
            std::printf("    %-28s verrouillé à %g : cassure %.0f dB sous la crête (sans verrou, ou tenu là : %.0f)\n", m.id.c_str(), m.valeur, m.clic, m.reference);
        }
        if (m.clic - std::max(-30.0, m.reference + 6) > pire) pire = m.clic - std::max(-30.0, m.reference + 6), lequel = m.id;
    }
    std::printf("    %zu réglages verrouillés, %d claquent ; le plus près de la borne : %s (%.0f dB en dessous)\n", mesures.size(), claquent, lequel.c_str(), -pire);
    VERIFIER(claquent == 0);
}

// Le mélange d'un emplacement, de 100 % à 0 puis retour : le son traité s'efface et revient sans marche, et
// chaque niveau tenu est le bon.
ESSAI(effets_le_melange_verrouille_arrive_et_revient) {
    Verrou v;
    v.id = reg::id::saturation_melange;
    v.valeur = 0;
    Etabli e({48000, 0, false, 1});
    e.regler(0, "osc1.onde", 3);
    e.regler(0, "filtre1.actif", 0);
    e.effet(0, 0, "saturation");
    e.regler(0, "saturation.gain", 24, 0);
    e.regler(0, "saturation.melange", 100, 0);
    e.note(0, 45, 127);
    e.rendre(0.3);
    const Son avant = e.rendre(0.1);
    e.moteur().mener(&v);
    const Son s = e.rendre(0.6);
    // Verrouillé à 0 % : le son d'entrée, un sinus sans harmonique ; rendu : le son saturé d'avant.
    const Signal tenu(s.g.begin() + 12000, s.g.begin() + 18000), rendu(s.g.end() - 4800, s.g.end());
    VERIFIER(distorsion_db(tenu, 48000, 110) < -100);
    VERIFIER_PROCHE(niveaux(rendu).rms_db, niveaux(avant.g).rms_db, 0.01);
    VERIFIER(distorsion_db(rendu, 48000, 110) > -30);
    // Aucune marche : le plus grand saut reste celui du son lui-même.
    VERIFIER(saut_db(s.g) < saut_db(avant.g) + 3);
}

// Pour chercher : tout, réglage par réglage.
BANC(effets_verrous) {
    for (const Mesure& m : mesurer_les_verrous(true, 1))
        std::printf("    %-28s à %-8g cassure %6.0f dB  (sans verrou, ou tenu là %6.0f)%s\n", m.id.c_str(), m.valeur, m.clic, m.reference, m.claque() ? "  CLAQUE" : "");
}
