// TakoTakt Atelier : fabriquer les sons de la DS et leur version poussée (voir fabriquer_sons.h).
#include "outils/fabriquer_sons.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <iterator>
#include <string>
#include <utility>
#include <vector>

#include "batterie/son_ds.h"
#include "outils/huit.h"
#include "registre_gen.h"

namespace atelier::outils {

namespace {

namespace id = reg::id;
namespace src = reg::source;

// ---- La fiche de chaque son d'usine : écrite à la main, c'est tout ce qu'une mesure ne dit pas. La famille
// est celle où synthe.c le range (famille() de source/ds/ui.c). « note » : là où il est à sa place.
struct Fiche {
    const char *nom, *famille;
    int note;
    const char* description;
    const char* caracteres;         // séparés par des espaces ; « large » se mesure
};
constexpr Fiche FICHES[] = {
    {"Pad chaud", "nappes", 60, "warm, round", "doux sombre"},
    {"Cordes", "nappes", 60, "clear, full", ""},
    {"Brume", "nappes", 60, "dark, wide", "sombre souffle"},
    {"Super scie", "nappes", 60, "wide, bold", "brillant"},
    {"Pad FM", "nappes", 60, "glassy, soft", "doux metal"},
    {"Chœur", "nappes", 60, "voices, wide", "doux"},
    {"Pad PWM", "nappes", 60, "vintage chorus", ""},
    {"Aube", "nappes", 60, "dark, rising", "doux sombre"},
    {"Pad octave", "nappes", 60, "octaves, slow", "doux sombre"},
    {"Pad large", "nappes", 60, "octaves, open", "doux sombre"},
    {"Pad pulsé", "nappes", 60, "beating, breathing", "doux"},
    {"Basse ronde", "basses", 36, "round, full", "doux"},
    {"Basse acide", "basses", 36, "acid, resonant", "sale"},
    {"Sub", "basses", 36, "deep, pure", "doux sombre"},
    {"Reese", "basses", 36, "dark, beating", "sombre sale"},
    {"Basse FM", "basses", 36, "metallic, nervy", "metal"},
    {"Basse sync", "basses", 36, "biting, dry", "brillant sale"},
    {"Basse boom", "basses", 36, "long, driven", "sombre sale"},
    {"Wobble", "basses", 36, "a talking filter", "sale"},
    {"Contrebasse", "basses", 36, "woody, plucked", "doux bois"},
    {"Basse tenue", "basses", 36, "held, dark", "sombre"},
    {"Sub glissé", "basses", 36, "deep, sliding", "doux sombre"},
    {"Pluck", "claviers", 60, "plucked, lively", "brillant"},
    {"Piano FM", "claviers", 60, "struck, clear", "metal"},
    {"Clavecin", "claviers", 60, "plucked, nasal", "brillant"},
    {"Marimba", "claviers", 60, "woody, short", "doux bois"},
    {"Vibraphone", "claviers", 60, "metal, trembling", "doux metal"},
    {"Stab quinte", "claviers", 60, "fifth, short", ""},
    {"Piano élec.", "claviers", 60, "warm tines", "doux"},
    {"Clavinet", "claviers", 60, "funky, snappy", "brillant sale"},
    {"Kalimba", "claviers", 72, "plucked tines", "doux metal"},
    {"Harpe", "claviers", 60, "soft, long", "doux"},
    {"Stab doux", "claviers", 60, "short, swelling", "doux"},
    {"Stab large", "claviers", 60, "short, spread", "doux"},
    {"Lead carré", "solos", 60, "hollow, singing", ""},
    {"Lead chant", "solos", 60, "legato, singing", ""},
    {"Voix", "solos", 60, "airy, sung", "doux souffle"},
    {"Sync lead", "solos", 60, "tearing", "brillant sale"},
    {"Lead FM", "solos", 60, "acid, nasal", "metal"},
    {"Cuivres", "solos", 60, "blazing, full", "brillant"},
    {"Flûte", "solos", 60, "breathy, soft", "doux souffle"},
    {"Orgue", "solos", 60, "held, round", "doux"},
    {"Accordéon", "solos", 60, "musette, lively", "brillant"},
    {"Thérémine", "solos", 72, "gliding, trembling", "doux"},
    {"Violon", "solos", 72, "bowed, vibrato", "brillant"},
    {"Clarinette", "solos", 60, "woody, hollow", "doux bois"},
    {"8 bits", "solos", 72, "video game, crisp", "brillant"},
    {"Verre", "cloches", 72, "crystal, clear", "doux"},
    {"Cloche", "cloches", 60, "clear, beating", "metal"},
    {"Cloche FM", "cloches", 60, "bronze, long", "metal"},
    {"Métal", "cloches", 60, "hard, inharmonic", "sale metal"},
    {"Gong", "cloches", 36, "deep, blooming", "sombre metal"},
    {"Bol", "cloches", 60, "slow, beating", "doux metal"},
    {"Kick", "percussions", 36, "deep, dry", "sombre"},
    {"Caisse", "percussions", 60, "noisy, snappy", "brillant souffle"},
    {"Charley", "percussions", 60, "high, short", "brillant metal"},
    {"Tom", "percussions", 48, "skin, round", "doux"},
    {"Conga", "percussions", 60, "skin, slapped", "bois"},
    {"Clave", "percussions", 84, "wood, very short", "bois"},
    {"Cloche vache", "percussions", 72, "metal, dry", "metal"},
    {"Laser", "percussions", 60, "falling, retro", "brillant"},
    {"Souffle", "bruitages", 60, "wind, resonant", "souffle"},
    {"Vagues", "bruitages", 60, "surf, slow", "doux souffle"},
    {"Robot", "bruitages", 60, "chatty, electric", "sale metal"},
    {"Oiseau", "bruitages", 84, "whistling, trilling", "brillant"},
};

const Fiche* fiche_de(const std::string& nom) {
    const auto* f = std::find_if(std::begin(FICHES), std::end(FICHES), [&](const Fiche& x) { return nom == x.nom; });
    return f == std::end(FICHES) ? nullptr : f;
}

// La DS a des instruments que l'Atelier n'a pas : ses sons « de la DS » sont ceux qui ont une fiche.
const std::vector<int>& rangs_de_la_ds() {
    static const std::vector<int> rangs = [] {
        std::vector<int> r;
        for (int i = 0; i < NB_PREREGLAGES; i++)
            if (fiche_de(PREREGLAGES[i].nom) != nullptr) r.push_back(i);
        return r;
    }();
    return rangs;
}

std::vector<std::string> mots(const char* texte) {
    std::vector<std::string> r;
    for (const char* p = texte; *p != 0;) {
        const char* fin = std::strchr(p, ' ');
        if (fin == nullptr) fin = p + std::strlen(p);
        r.emplace_back(p, fin);
        p = *fin == 0 ? fin : fin + 1;
    }
    return r;
}

enum Onde { SCIE = 0, SINUS = 3, BRUIT = 4, TABLE = 5 };
enum Mode { MIX = 0, SYNCHRO = 1, FM = 2, ANNEAU = 3 };
enum Table { VOYELLES = 0, VERRE = 1, HARMONIQUES = 3, CLOCHE = 7 };

// Ce que les règles regardent d'un son.
struct Vu {
    double de(std::uint16_t i) const { return valeur_de(s.reglages, i); }
    bool est(std::uint16_t i, int v) const { return static_cast<int>(std::lround(de(i))) == v; }
    const Son& s;
    bool fm = est(id::melange_mode, FM);
    bool bruit = est(id::osc1_onde, BRUIT) && de(id::melange_osc1) > 0;
    bool deux = de(id::melange_osc2) > 0 || !est(id::melange_mode, MIX);     // l'oscillateur 2 compte
    bool unisson = de(id::osc1_unisson) > 1;
    bool filtre_ouvert = de(id::filtre1_coupure) > 12000;
    explicit Vu(const Son& son) : s(son) {}
};

// L'emplacement de cet effet ; −1 : il n'y est pas.
int emplacement_de(const Son& s, std::uint8_t sorte) {
    for (std::size_t e = 0; e < s.effets.size(); e++)
        if (s.effets[e].sorte == sorte) return static_cast<int>(e);
    return -1;
}

// ---- Les règles de « Poussés ». Un ingrédient pose ce qu'il a à poser pour une dose de 0 à 1 ; 0 : rien.
// Les effets se rangent dans l'ordre de la chaîne, quel que soit l'ordre où on les cherche.
constexpr std::uint8_t CHAINE[] = {reg::code_module::saturation, reg::code_module::exciteur, reg::code_module::phaser, reg::code_module::chorus,
                                   reg::code_module::largeur,    reg::code_module::echo,     reg::code_module::reverbe};

std::vector<Valeur>& effet(Son& s, std::uint8_t sorte) {
    // Une chaîne écrite à la main a son propre ordre, et des effets que CHAINE ne connaît pas : celui qui y est déjà
    // est le bon. En poser un second devant décalerait tous les fils qui visent un emplacement.
    for (EffetSon& e : s.effets)
        if (e.sorte == sorte) return e.reglages;
    const auto place = [](std::uint8_t x) { return std::find(std::begin(CHAINE), std::end(CHAINE), x); };
    auto ou = s.effets.begin();
    while (ou != s.effets.end() && place(ou->sorte) < place(sorte)) ++ou;
    if (ou == s.effets.end() || ou->sorte != sorte) ou = s.effets.insert(ou, EffetSon{sorte, {}});
    return ou->reglages;
}

struct Ingredient {
    const char* nom;
    void (*mettre)(Son& s, double dose);
    bool (*convient)(const Son& s) = nullptr;       // nul : toujours
    bool espace = false;                            // la réverbe, l'écho : hors de la mesure du son direct
};

// L'unisson : deux voix, une de chaque côté. Elles ne battent pas entre elles dans un même côté, le volume ne bouge
// donc pas ; un son qui bat déjà (deux oscillateurs désaccordés) n'en veut pas.
void unisson(Son& s, double dose, double cents) {
    for (const std::uint16_t o : {id::osc1_unisson, id::osc2_unisson}) poser(s.reglages, o, 2);
    for (const std::uint16_t o : {id::osc1_ecart, id::osc2_ecart}) poser(s.reglages, o, cents * dose);
    for (const std::uint16_t o : {id::osc1_stereo, id::osc2_stereo}) poser(s.reglages, o, 100);
}
bool peut_doubler(const Son& s) {
    const Vu v(s);
    return !v.unisson && !v.bruit;
}

// Le halo : le troisième oscillateur, que la DS n'a pas, loin derrière, à plusieurs voix étalées en stéréo. Une
// octave au-dessus ; à l'unisson sous une basse, dont le filtre couperait l'octave sur les notes hautes. Une table
// qui bouge lentement lui donne de la vie.
void halo(Son& s, double dose, int onde, int table, double position, double niveau, int voix, double cents, int octave = 1) {
    // Un son que son filtre ferme garde son halo sous le filtre : même enveloppe, même souffle.
    poser(s.reglages, id::osc3_onde, onde);
    poser(s.reglages, id::osc3_table, table);
    poser(s.reglages, id::osc3_position, position);
    poser(s.reglages, id::osc3_demi_tons, 12 * octave);
    poser(s.reglages, id::osc3_fin, valeur_de(s.reglages, id::osc1_fin));       // le diapason de la console
    poser(s.reglages, id::osc3_unisson, voix);
    poser(s.reglages, id::osc3_ecart, cents);
    poser(s.reglages, id::osc3_stereo, 100);
    poser(s.reglages, id::melange_osc3, niveau * dose);
    if (onde != TABLE) return;
    poser(s.reglages, id::lfo3_vitesse, 0.13);
    s.fils.push_back({src::lfo3, id::osc3_position, 0, {{id::fil_quantite, 12}, {id::fil_sens, 1}}});
}
bool peut_porter_un_halo(const Son& s) { return !Vu(s).bruit; }

// Le second filtre, à côté du premier : une bande qui suit la note et dessine un corps que le premier n'a pas.
void corps(Son& s, double dose, int type, double coupure, double reso, double voyelle, double niveau) {
    poser(s.reglages, id::filtres_routage, 1);
    poser(s.reglages, id::filtre2_actif, 1);
    poser(s.reglages, id::filtre2_type, type);
    poser(s.reglages, id::filtre2_coupure, coupure);
    poser(s.reglages, id::filtre2_reso, reso);
    poser(s.reglages, id::filtre2_voyelle, voyelle);
    poser(s.reglages, id::filtre2_suivi, type == 6 ? 0 : 50);
    poser(s.reglages, id::filtre2_melange, niveau * dose);
}

// Une saturation à côté du son, à niveau égal : elle remplit sans écraser.
void saturation(Son& s, double dose, int genre, double gain, double graves) {
    auto& e = effet(s, reg::code_module::saturation);
    poser(e, id::saturation_genre, genre);
    poser(e, id::saturation_gain, gain);
    poser(e, id::saturation_sortie, -gain);
    poser(e, id::saturation_graves, graves);
    poser(e, id::saturation_melange, 100 * dose);
}
void exciteur(Son& s, double dose, double frequence, double quantite, int harmoniques, double graves = 0, double sous = 100) {
    auto& e = effet(s, reg::code_module::exciteur);
    poser(e, id::exciteur_frequence, frequence);
    poser(e, id::exciteur_quantite, quantite * dose);
    poser(e, id::exciteur_harmoniques, harmoniques);
    poser(e, id::exciteur_graves, graves * dose);
    poser(e, id::exciteur_sous, sous);
}
void chorus(Son& s, double dose, double vitesse, double melange) {
    auto& e = effet(s, reg::code_module::chorus);
    poser(e, id::chorus_vitesse, vitesse);
    poser(e, id::chorus_coupe_bas, 150);
    poser(e, id::chorus_melange, melange * dose);
}
void phaser(Son& s, double dose, double vitesse) {
    auto& e = effet(s, reg::code_module::phaser);
    poser(e, id::phaser_vitesse, vitesse);
    poser(e, id::phaser_melange, 50 * dose);
}
// Un côté fabriqué avec le milieu retardé : en mono, il s'annule. Sous « graves », le son reste au centre. Un son
// qui a déjà ses deux côtés garde les siens, un peu plus écartés.
void largeur(Son& s, double dose, double decalage, double cote, double graves) {
    const bool deja = valeur_de(s.reglages, id::osc1_unisson) > 1 && valeur_de(s.reglages, id::osc1_stereo) > 20;
    auto& e = effet(s, reg::code_module::largeur);
    if (!deja) poser(e, id::largeur_decalage, decalage);
    poser(e, id::largeur_largeur, deja ? 100 + 0.6 * cote * dose : cote * dose);
    poser(e, id::largeur_graves, 1);
    poser(e, id::largeur_sous, graves);
}
void reverbe(Son& s, int lieu, double duree, double amorti, double melange, double coupe_bas) {
    auto& e = effet(s, reg::code_module::reverbe);
    poser(e, id::reverbe_lieu, lieu);
    poser(e, id::reverbe_duree, duree);
    poser(e, id::reverbe_amorti, amorti);
    poser(e, id::reverbe_coupe_bas, coupe_bas);
    poser(e, id::reverbe_melange, melange);
}
void echo(Son& s, int pas, double retour, double melange) {
    auto& e = effet(s, reg::code_module::echo);
    poser(e, id::echo_temps_pas, pas);
    poser(e, id::echo_retour, retour);
    poser(e, id::echo_coupe_haut, 4000);
    poser(e, id::echo_coupe_bas, 200);
    poser(e, id::echo_efface, 40);
    poser(e, id::echo_melange, melange);
}

bool est_voix(const Son& s) { return s.nom == "Chœur"; }
// Un seul oscillateur qui sonne, ou une porteuse et son modulant : doubler n'y fait battre personne.
bool peut_doubler_seul(const Son& s) {
    const Vu v(s);
    return peut_doubler(s) && (v.fm || !v.deux);
}

enum Lieu { PIECE = 0, SALLE = 2, PLAQUE = 3, NEF = 4 };
enum Genre { LAMPE = 0, BANDE = 1 };
enum Harmoniques_ { PAIRES = 0, IMPAIRES = 1, TOUTES = 2 };
enum Type_ { BANDE_ = 3, FORMANT = 6 };

struct Regle {
    const char* famille;
    std::vector<Ingredient> ingredients;        // dans l'ordre où ils comptent : le premier prend la dose qu'il veut
};

const std::vector<Regle>& regles() {
    static const std::vector<Regle> r = {
        {"nappes",
         {{"halo", [](Son& s, double d) { halo(s, d, TABLE, est_voix(s) ? VOYELLES : HARMONIQUES, est_voix(s) ? 20 : 25, 40, 5, 11); }, peut_porter_un_halo},
          {"réverbe", [](Son& s, double d) { reverbe(s, SALLE, 2400, 55, 22 * d, 180); }, nullptr, true},
          {"largeur", [](Son& s, double d) { largeur(s, d, 14, 80, 70); }},
          {"second filtre", [](Son& s, double d) { corps(s, d, est_voix(s) ? FORMANT : BANDE_, 1400, 45, 10, 50); }},
          {"chorus", [](Son& s, double d) { chorus(s, d, 0.35, 35); }},
          {"exciteur", [](Son& s, double d) { exciteur(s, d, 3000, 35, PAIRES); }}}},
        {"basses",
         {{"exciteur", [](Son& s, double d) { exciteur(s, d, 1000, 60, TOUTES, 50, 90); }},
          {"second filtre", [](Son& s, double d) { corps(s, d, BANDE_, 700, 50, 0, 60); }},
          {"halo", [](Son& s, double d) { halo(s, d, SCIE, 0, 0, 45, 2, 9, 0); }, peut_porter_un_halo},
          {"largeur", [](Son& s, double d) { largeur(s, d, 9, 70, 110); }},
          {"saturation", [](Son& s, double d) { saturation(s, d, BANDE, 6, 100); }},
          {"réverbe", [](Son& s, double d) { reverbe(s, PIECE, 600, 45, 12 * d, 300); }, nullptr, true}}},
        {"claviers",
         {{"unisson", [](Son& s, double d) { unisson(s, d, 5); }, peut_doubler_seul},
          {"halo", [](Son& s, double d) { halo(s, d, TABLE, VERRE, 25, 30, 3, 7); }, peut_porter_un_halo},
          {"réverbe", [](Son& s, double d) { reverbe(s, PLAQUE, 1400, 50, 16 * d, 200); }, nullptr, true},
          {"largeur", [](Son& s, double d) { largeur(s, d, 11, 70, 70); }},
          {"saturation", [](Son& s, double d) { saturation(s, d, LAMPE, 4, 150); }},
          {"exciteur", [](Son& s, double d) { exciteur(s, d, 2500, 40, TOUTES); }},
          {"chorus", [](Son& s, double d) { chorus(s, d, 0.7, 25); }}}},
        {"solos",
         {{"halo", [](Son& s, double d) { halo(s, d, SCIE, 0, 0, 28, 3, 10); }, peut_porter_un_halo},
          {"écho", [](Son& s, double d) { echo(s, 3, 32, 18 * d); }, nullptr, true},
          {"second filtre", [](Son& s, double d) { corps(s, d, BANDE_, 1800, 50, 0, 50); }},
          {"largeur", [](Son& s, double d) { largeur(s, d, 12, 70, 70); }},
          {"réverbe", [](Son& s, double d) { reverbe(s, PLAQUE, 1300, 50, 12 * d, 250); }, nullptr, true},
          {"saturation", [](Son& s, double d) { saturation(s, d, LAMPE, 5, 120); }},
          {"exciteur", [](Son& s, double d) { exciteur(s, d, 3000, 35, IMPAIRES); }}}},
        {"cloches",
         {{"unisson", [](Son& s, double d) { unisson(s, d, 4); }, peut_doubler_seul},
          {"halo", [](Son& s, double d) { halo(s, d, TABLE, CLOCHE, 18, 25, 3, 6); }, peut_porter_un_halo},
          {"réverbe", [](Son& s, double d) { reverbe(s, NEF, 3400, 45, 22 * d, 200); }, nullptr, true},
          {"largeur", [](Son& s, double d) { largeur(s, d, 15, 80, 70); }},
          {"phaser", [](Son& s, double d) { phaser(s, d, 0.18); }},
          {"exciteur", [](Son& s, double d) { exciteur(s, d, 4000, 40, PAIRES); }}}},
        {"percussions",
         {{"exciteur", [](Son& s, double d) { exciteur(s, d, 2000, 60, TOUTES, 50, 80); }},
          {"saturation", [](Son& s, double d) { saturation(s, d, LAMPE, 9, 60); }},
          {"largeur", [](Son& s, double d) { largeur(s, d, 5, 65, 90); }},
          {"réverbe", [](Son& s, double d) { reverbe(s, PIECE, 450, 40, 14 * d, 250); }, nullptr, true}}},
        {"bruitages",
         {{"largeur", [](Son& s, double d) { largeur(s, d, 18, 90, 70); }},
          {"réverbe", [](Son& s, double d) { reverbe(s, NEF, 3000, 50, 24 * d, 150); }, nullptr, true},
          {"phaser", [](Son& s, double d) { phaser(s, d, 0.11); }},
          {"écho", [](Son& s, double d) { echo(s, 6, 40, 20 * d); }, nullptr, true},
          {"exciteur", [](Son& s, double d) { exciteur(s, d, 4000, 35, TOUTES); }}}},
    };
    return r;
}

// Le gain d'un son poussé : à la sortie de sa Largeur, le dernier effet avant l'espace (rien ne sature après elle).
void monter(Son& s, double gain_db) {
    auto& e = effet(s, reg::code_module::largeur);
    poser(e, id::largeur_sortie, valeur_de(e, id::largeur_sortie) + gain_db);
}

// Trois chiffres après la virgule : un fichier qu'on peut lire, et un écart que rien n'entend.
double arrondi(double v) { return std::round(v * 1000) / 1000; }

constexpr double MARGE_HAUTEUR = 1.6, MARGE_NIVEAU = 0.45, MARGE_ENVELOPPE = 0.9, MARGE_INTENSITE = 0.8;
constexpr double CRETE_VISEE = -0.5, MARGE_CRETE = -0.2;      // dB
constexpr double LARGE = 20;               // % de côté : un son « large »

// « Large » se mesure : au rang où il est dans la liste des caractères.
void qualifier(Son& s) {
    std::erase(s.caracteres, "large");
    if (largeur_de(jouer(s, phrase(s))) < LARGE) return;
    s.caracteres.emplace_back("large");
    const auto rang = [](const std::string& c) { return std::find(CARACTERES.begin(), CARACTERES.end(), c); };
    std::sort(s.caracteres.begin(), s.caracteres.end(), [&](const std::string& a, const std::string& b) { return rang(a) < rang(b); });
}

// Un fût qui rejoue un son de la DS tel quel, sans la couleur : ni son volume ni le reste de fut_couleur ne le touchent.
bool est_la_console(const std::vector<Valeur>& f) {
    return batterie::est_de_la_ds(valeur_de(f, id::fut_modele)) && valeur_de(f, id::fut_couches) == 0 && valeur_de(f, id::fut_ds_couleur) == 0;
}
// Il suit son volume, et rien d'autre : la saturation, l'écrasement, les graves et les aigus qu'il porte sont ceux de ses
// couches. On ne les entendait pas ; ils restent écrits, la couleur éteinte (elle ne saute pas le volume).
void suivre_son_volume(std::vector<Valeur>& f) {
    poser(f, id::fut_ds_couleur, 1);
    for (const std::uint16_t r : {id::fut_couleur_saturation, id::fut_couleur_ecrase, id::fut_couleur_graves, id::fut_couleur_aigus})
        if (valeur_de(f, r) != 0) poser(f, id::fut_couleur_actif, 0);
}

}  // namespace

int nombre_de_sons_ds() { return static_cast<int>(rangs_de_la_ds().size()); }

bool est_sur_la_ds(const std::string& nom) {
    return std::any_of(PREREGLAGES, PREREGLAGES + NB_PREREGLAGES, [&](const prereglage_t& p) { return nom == p.nom; });
}

std::string identifiant(const Son& s) { return s.famille + "/" + nom_de_fichier(s.nom) + (s.pousse_de.empty() ? "" : "_pousse"); }

double niveler(Son& s) {
    double crete = 0;
    const double manque_tout = INTENSITE_VISEE - intensite_de(jouer(s, phrase(s)), &crete);
    // Un son très bref a des crêtes hautes pour son intensité : il reste sous 0 dB, dans la marge de l'intensité.
    const double manque = std::max(manque_tout - MARGE_INTENSITE, std::min(manque_tout, CRETE_VISEE - crete));
    if (s.kit()) {
        // Un kit : le volume de chaque fût (il va au carré, en %). Tous montent d'autant, et s'arrêtent ensemble quand
        // le plus haut est au bout de sa course : l'équilibre du kit ne change pas. Un son de la DS tel quel ne suit
        // pas ce volume (S35) : on l'entend comme s'il était à 100.
        const auto entendu = [](const std::vector<Valeur>& f) { return est_la_console(f) ? 100.0 : valeur_de(f, id::fut_couleur_volume); };
        double haut = 0;
        for (const auto& f : s.futs) haut = std::max(haut, entendu(f));
        const double fois = std::min(std::pow(10, manque / 40), haut > 0 ? 100 / haut : 1.0);
        for (auto& f : s.futs) {
            const double volume = arrondi(entendu(f) * fois);
            if (est_la_console(f)) {
                if (volume >= 100) continue;
                suivre_son_volume(f);
            }
            poser(f, id::fut_couleur_volume, volume);
        }
        return INTENSITE_VISEE - intensite_de(jouer(s, phrase(s)));
    }
    // Une Largeur que sa molette seule fait entendre (à son repos, son mélange est à 0) ne porte pas le niveau.
    const int largeur = emplacement_de(s, reg::code_module::largeur);
    if (largeur >= 0 && valeur_de(s.effets[static_cast<std::size_t>(largeur)].reglages, id::largeur_melange) > 0) {
        monter(s, arrondi(manque));
        return INTENSITE_VISEE - intensite_de(jouer(s, phrase(s)));
    }
    const double avant = valeur_de(s.reglages, id::ampli_volume);
    const double volume = arrondi(std::min(100.0, avant * std::pow(10, manque / 20)));
    poser(s.reglages, id::ampli_volume, volume);
    // Ce qui mène le volume (un trémolo, une molette qui le rattrape) s'y ajoute : il baisse d'autant, ses bornes avec lui.
    for (FilSon& f : s.fils) {
        if (f.cible != id::ampli_volume) continue;
        poser(f.reglages, id::fil_quantite, std::clamp(valeur_de(f.reglages, id::fil_quantite) * volume / avant, -100.0, 100.0));
        // Une borne au volume du son le suit ; pas la fin d'une course que rien ne borne, à 100 comme un volume à fond.
        for (const std::uint16_t borne : {id::fil_minimum, id::fil_maximum})
            if (valeur_de(f.reglages, borne) == avant && valeur_de({}, borne) != avant) poser(f.reglages, borne, volume);
    }
    return manque - 20 * std::log10(volume / avant);
}

Son son_de_la_ds(int rang, bool mesure) {
    const prereglage_t& p = PREREGLAGES[rangs_de_la_ds()[static_cast<std::size_t>(rang)]];
    SonAtelier a = importer_son(p.patch.p);
    // Son écho est celui de la console, qui y envoie chaque voix de l'unisson entière (S46).
    envoyer_les_voix_entieres(a, p.patch.p);
    Son s;
    s.nom = s.ds = p.nom;
    s.auteur = "TakoTakt DS";
    if (const Fiche* f = fiche_de(p.nom)) {
        s.famille = f->famille;
        s.note = f->note;
        s.description = f->description;
        s.caracteres = mots(f->caracteres);
    }
    s.reglages = a.son;
    for (const Fil& f : a.fils) s.fils.push_back({f.source, f.cible, 0, {{id::fil_quantite, f.quantite}, {id::fil_sens, f.autour ? 1.0 : 0.0}, {id::fil_decalage, f.decalage}}});
    // Le volume de la tranche reste au mixage ; son envoi vers l'écho fait partie du son, comme sur la DS.
    for (const Valeur& v : a.tranche)
        if (v.id == id::tranche_envoi_echo) s.tranche.push_back(v);
        else if (v.id == id::tranche_pano) poser(s.reglages, id::ampli_pano, v.valeur);
    if (mesure) {
        niveler(s);
        qualifier(s);
    }
    poser_les_huit(s);
    if (mesure) equilibrer(s);
    return s;
}

Pousse pousser(const Son& depart) {
    // Sans ses macros, ni l'effet qu'une molette allume : elles se refont à la fin, sur ce que le son poussé a de plus.
    Son base = depart;
    retirer_les_macros(base);
    base.effets.clear();
    const Jeux jeux = jouer_les_jeux(base);
    const Stereo ph = jouer(base, phrase(base));
    const double intensite = intensite_de(ph);
    const double visee = std::clamp(intensite, INTENSITE_VISEE - VISEE_INTENSITE_LU + MARGE_INTENSITE, INTENSITE_VISEE + VISEE_INTENSITE_LU - MARGE_INTENSITE);

    Pousse r;
    const auto regle = std::find_if(regles().begin(), regles().end(), [&](const Regle& x) { return depart.famille == x.famille; });
    if (regle == regles().end()) return r.son = depart, r;
    std::vector<double> doses(regle->ingredients.size(), 0.0);
    const auto monter_avec = [&] {
        Son s = base;
        for (std::size_t i = 0; i < doses.size(); i++)
            if (doses[i] > 0) regle->ingredients[i].mettre(s, doses[i]);
        // Sans côté à fabriquer, la Largeur ne porte que le niveau : elle laisse le son tel quel.
        effet(s, reg::code_module::largeur);
        return s;
    };
    // L'écart du son direct qu'on garde : un ingrédient d'espace n'en change que le niveau, d'un nombre connu.
    EcartSons direct = EcartSons::rien();
    double part = 1;
    // Tient-il toutes les visées à la fois, à un gain près ? Si oui, il le prend.
    const auto tient = [&](Son& s, bool espace) {
        EcartSons e = espace ? direct : EcartSons::rien();
        if (espace) e.decaler(20 * std::log10(part_directe(s) / part));
        for (int j = 0; j < (espace ? 0 : NB_JEUX); j++) {
            comparer_un(base, j, jeux.sons[static_cast<std::size_t>(j)], jouer_un_jeu(s, j), e);
            if (e.hauteur != SANS_MESURE && std::fabs(e.hauteur) > MARGE_HAUTEUR) return false;
            if (e.gain_bas(MARGE_NIVEAU, MARGE_ENVELOPPE) > e.gain_haut(MARGE_NIVEAU, MARGE_ENVELOPPE)) return false;
        }
        double crete = 0;
        const double i = intensite_de(jouer(s, phrase(s)), &crete);
        const double bas = std::max(e.gain_bas(MARGE_NIVEAU, MARGE_ENVELOPPE), visee - MARGE_INTENSITE - i);
        const double haut = std::min({e.gain_haut(MARGE_NIVEAU, MARGE_ENVELOPPE), visee + MARGE_INTENSITE - i, MARGE_CRETE - crete});
        if (bas > haut) return false;
        // Au plus près de l'intensité de départ : c'est ainsi qu'on compare deux sons.
        monter(s, arrondi(std::clamp(visee - i, bas, haut)));
        direct = e;
        part = part_directe(s);
        return true;
    };
    Son garde = monter_avec();
    tient(garde, false);
    constexpr double DOSES[] = {0.17, 0.25, 0.35, 0.5, 0.7, 1.0};
    for (std::size_t i = 0; i < doses.size(); i++) {
        const Ingredient& ing = regle->ingredients[i];
        const auto essayer = [&](int d) {
            const double avant = doses[i];
            doses[i] = DOSES[d];
            Son s = monter_avec();
            if (tient(s, ing.espace)) return garde = std::move(s), true;
            doses[i] = avant;
            return false;
        };
        if ((ing.convient == nullptr || ing.convient(base)) && !essayer(5)) {
            // La plus forte qui tienne : plus de dose, plus d'écart.
            int bas = -1, haut = 5;
            while (haut - bas > 1) {
                const int milieu = (bas + haut) / 2;
                (essayer(milieu) ? bas : haut) = milieu;
            }
        }
        r.doses.push_back({ing.nom, doses[i]});
    }
    r.son = std::move(garde);
    r.son.pousse_de = identifiant(depart);
    r.son.auteur = "TakoTakt";
    qualifier(r.son);
    poser_les_huit_a_l_oreille(r.son);
    return r;
}

}  // namespace atelier::outils
