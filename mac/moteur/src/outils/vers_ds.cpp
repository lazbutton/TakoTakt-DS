// TakoTakt Atelier : écrire un morceau de la DS (voir vers_ds.h et mac/contrats/VERS-DS.md).
#include "outils/vers_ds.h"

#include <algorithm>
#include <array>
#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <future>
#include <memory>
#include <optional>
#include <span>
#include <string_view>
#include <system_error>
#include <utility>

#include <strings.h>

#include "batterie/batterie.h"
#include "batterie/echantillon.h"
#include "batterie/modeles.h"
#include "batterie/son_ds.h"
#include "ds/relire.h"
#include "impression/aac.h"
#include "impression/boucle.h"
#include "impression/serre.h"
#include "lien/projet.h"
#include "outils/carte.h"
#include "outils/importer_son.h"
#include "outils/json.h"
#include "outils/patch_proche.h"
#include "outils/son.h"
#include "outils/son_du_lab.h"
#include "registre_gen.h"

extern "C" {
#include "fichier_son.h"
#include "grain.h"
#include "sample.h"
#include "sequenceur.h"
}

namespace atelier::outils {

namespace {

namespace id = reg::id;

constexpr int PAS_PAR_MESURE = 16, IMPULSIONS_PAR_PAS = 6;
constexpr double CRETE = 0.9;               // d'un sample écrit : la lecture de la DS peut le dépasser un peu
constexpr double SOUS_60_DB = 1e-3;
constexpr double FUT_SECONDES_MAX = 4;
constexpr double DEBORDE_S = 0.010;         // une tranche continue sous le début de la suivante, le temps que la DS y passe
constexpr double EN_TROP_DB = 0.3;          // ce qu'il manque de volume et ne s'entend pas

// ---- Lire la demande.

double nombre(const Json& j, const char* cle, double sinon) { return j[cle].genre == Json::Genre::nombre ? j[cle].n : sinon; }
int entier(const Json& j, const char* cle, int sinon) { return static_cast<int>(std::lround(std::clamp(nombre(j, cle, sinon), -1e9, 1e9))); }
template <typename T>
void poser(T& champ, const Json& j, const char* cle, int bas, int haut) {
    champ = static_cast<T>(std::clamp(entier(j, cle, static_cast<int>(champ)), bas, haut));
}

std::vector<std::uint8_t> de_base64(const std::string& s) {
    std::vector<std::uint8_t> o;
    o.reserve(s.size() * 3 / 4);
    std::uint32_t tampon = 0;
    int bits = 0;
    for (const char c : s) {
        int v = 0;
        if (c >= 'A' && c <= 'Z') v = c - 'A';
        else if (c >= 'a' && c <= 'z') v = c - 'a' + 26;
        else if (c >= '0' && c <= '9') v = c - '0' + 52;
        else if (c == '+') v = 62;
        else if (c == '/') v = 63;
        else break;
        tampon = tampon << 6 | static_cast<std::uint32_t>(v);
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            o.push_back(static_cast<std::uint8_t>(tampon >> bits));
        }
    }
    return o;
}

// Un texte dans un champ de la DS, coupé entre deux caractères. Le même : rien ne bouge, pas même ce que la DS laisse après sa fin.
template <std::size_t N>
void copier(char (&vers)[N], const std::string& s) {
    if (std::string_view(vers, strnlen(vers, N)) == s) return;
    std::size_t n = std::min(s.size(), N - 1);
    while (n > 0 && n < s.size() && (static_cast<unsigned char>(s[n]) & 0xC0) == 0x80) n--;
    std::memset(vers, 0, N);
    std::memcpy(vers, s.data(), n);
}

double en_db(double gain) { return gain > 0 ? std::max(-90.0, 20 * std::log10(gain)) : -90; }
double d_un_db(double db) { return std::pow(10, db / 20); }

double valeur_dans(const std::vector<Valeur>& v, std::uint16_t quoi, double sinon) {
    for (const Valeur& x : v)
        if (x.id == quoi) return x.valeur;
    return sinon;
}

// De « de » à « a », la valeur où loi(valeur) tombe le plus près de « voulu » ; à égalité, celle d'avant reste.
template <typename Loi>
std::uint8_t chercher(std::uint8_t avant, int de, int a, double voulu, double pareil, const Loi& loi) {
    double moindre = std::fabs(loi(avant) - voulu);
    std::uint8_t mieux = avant;
    for (int x = de; x <= a; x++)
        if (const double e = std::fabs(loi(static_cast<std::uint8_t>(x)) - voulu); e < moindre - pareil) {
            moindre = e;
            mieux = static_cast<std::uint8_t>(x);
        }
    return mieux;
}

// ---- Les pas.

void lire_les_pas(const Json& liste, pas_t* pas, int longueur, int plus_long) {
    for (std::size_t i = 0; i < liste.liste.size() && i < static_cast<std::size_t>(longueur); i++) {
        const Json& s = liste.liste[i];
        poser(pas[i].on, s, "on", 0, 1);
        poser(pas[i].val, s, "val", 0, 127);
        poser(pas[i].vel, s, "vel", 1, 127);
        poser(pas[i].duree, s, "duree", 1, plus_long);
        poser(pas[i].prob, s, "prob", 0, 100);
    }
}

// ---- Un nuage, une table d'ondes : l'import à l'envers (importer_nuage, importer_son.cpp). Ce que le bloc disait d'autre reste.
void nuage_du_son(const Son& son, std::uint8_t* b) {
    auto v = [&](std::uint16_t cle) { return valeur_dans(son.reglages, cle, reg::trouver(cle)->defaut); };
    auto octet = [](double x, double plein) { return static_cast<std::uint8_t>(std::lround(std::clamp(x, 0.0, plein))); };
    const int lecture = static_cast<int>(v(id::nuage_lecture));
    if (lecture == LECTURE_TRAIT) {
        b[G_LECTURE] = LECTURE_TRAIT;
        return;
    }
    if (b[G_LECTURE] == LECTURE_TRAIT) grain_defaut(b);
    b[G_LECTURE] = static_cast<std::uint8_t>(lecture);
    // À l'envers (WAY), le nuage du son retourné.
    const bool retourne = lecture == LECTURE_GRAINS && v(id::sample_sens) >= 0.5;
    b[G_PLACE] = octet(1.27 * (retourne ? 100 - v(id::nuage_place) : v(id::nuage_place)), 127);
    b[G_GEL] = v(id::nuage_gel) >= 0.5 ? 1 : 0;
    // Un fil de la DS par source ; plusieurs du même genre s'ajoutent. Gelée, la place n'en suit aucun : le bloc garde les siens.
    auto poussee = [&](std::uint8_t source, std::uint16_t cible, int ou, double plein) {
        double q = 0;
        for (const FilSon& f : son.fils)
            if (f.source == source && f.cible == cible) q += valeur_dans(f.reglages, id::fil_quantite, 0);
        b[ou] = static_cast<std::uint8_t>(std::lround(std::clamp(64 + 63 * q / plein, 1.0, 127.0)));
    };
    if (b[G_GEL] == 0) {
        poussee(reg::source::lfo1, id::nuage_place, G_LFO_PLACE, 50);
        poussee(reg::source::env_filtre, id::nuage_place, G_ENV_PLACE, 100);
    }
    poussee(reg::source::velocite, id::nuage_place, G_VEL_PLACE, 100.0 * 127 / 126);
    if (lecture != LECTURE_GRAINS) return;
    b[G_TAILLE] = octet(127 * std::log(v(id::nuage_taille) / 5) / std::log(100.0), 127);
    b[G_DENSITE] = octet(127 * std::log(v(id::nuage_densite)) / std::log(100.0), 127);
    b[G_VITESSE] = octet(100 + (retourne ? -0.5 : 0.5) * v(id::nuage_vitesse), 200);
    b[G_D_PLACE] = octet(1.27 * v(id::nuage_ecart_place), 127);
    b[G_D_HAUTEUR] = octet(1.27 * v(id::nuage_ecart_hauteur), 127);
    b[G_D_PAN] = octet(1.27 * v(id::nuage_ecart_pan), 127);
    b[G_D_NIVEAU] = octet(1.27 * v(id::nuage_ecart_niveau), 127);
    b[G_FORME] = octet(v(id::nuage_forme), NB_FORMES_GRAIN - 1);
    b[G_FENETRE_DE] = octet(1.27 * v(id::sample_debut), 127);
    b[G_FENETRE_A] = octet(1.27 * v(id::sample_fin), 127);
    b[G_INTERVALLE] = octet(v(id::nuage_intervalle), NB_INTERVALLES - 1);
    b[G_INT_PART] = octet(v(id::nuage_part), 100);
    b[G_ENVERS] = octet(retourne ? 100 - v(id::nuage_envers) : v(id::nuage_envers), 100);
    b[G_TEMPO] = octet(v(id::nuage_tempo), NB_TEMPOS - 1);
    b[G_EPAIS] = octet(v(id::nuage_couches), 3);
    b[G_SUIVRE] = v(id::nuage_suivi_tempo) >= 0.5 ? 1 : 0;
    poussee(reg::source::lfo1, id::nuage_taille, G_LFO_TAILLE, 100 * 2 / std::log2(100.0));
}

// ---- Un fût : ses réglages, et son sample s'il en a un.
struct Fut {
    batterie::Valeurs reglages;
    std::shared_ptr<const batterie::Echantillon> echantillon;

    explicit Fut(const Json& x) {
        for (const auto& [nom, valeur] : x["reglages"].objet)
            if (const reg::Reglage* r = reg::trouver(std::string_view(nom)); r != nullptr && r->portee == reg::Portee::fut && valeur.genre == Json::Genre::nombre)
                reglages.push_back({r->code, reg::borner(*r, valeur.n)});
        const Json& e = x["echantillon"];
        if (e.genre != Json::Genre::objet) return;
        const std::vector<std::uint8_t> o = de_base64(e["octets"].s);
        const Json& s = e["serre"];
        const auto [f, canaux] = std::pair(nombre(e, "frequence", 48000), entier(e, "canaux", 1));
        if (s.genre != Json::Genre::objet) echantillon = batterie::echantillon_de(o.data(), o.size(), f, canaux);
        else echantillon = lien::echantillon_du(msg::FutEchantillonSerre{0, 0, "", static_cast<std::uint32_t>(f), static_cast<std::uint8_t>(canaux), static_cast<std::uint32_t>(entier(s, "trames", 0)),
                                                                   static_cast<std::uint32_t>(entier(s, "tete", 0)), {o}});
    }
    double operator[](std::uint16_t quoi) const {
        for (const batterie::Valeur& y : reglages)
            if (y.id == quoi) return y.valeur;
        return reg::trouver(quoi)->defaut;
    }
    // Sa frappe seule, telle que l'Atelier la joue, fader à 0 dB.
    Onde frapper(int fut, double secondes, int force) const {
        batterie::SonSeul r = batterie::rendre_seul(fut, reglages, secondes, force / 127.0, 48000, echantillon.get());
        Onde o;
        o.cotes[0] = std::move(r.g);
        o.cotes[1] = std::move(r.d);
        return o;
    }
};

// ---- Un son du Lab à écrire : sa source, et comment la DS la prendra. La mémoire de la DS est comptée : chacun se fait plus
// léger, d'un cran à la fois, tant que l'ensemble n'y tient pas.
struct AEcrire {
    std::string role, nom;          // « kick », « Moon Kick »
    patch_t patch{};
    Onde source;
    bool tourne = false;
    struct Part {
        int note = 60;
        double debut = 0, trames = 0;   // de la source
    };
    std::vector<Part> parts;
    double gain = 1;
    int cran = 0;                   // 0 : 32 kHz ; 1 : en mono ; 2 : à 16 kHz
    static constexpr int CRANS = 3;

    std::uint32_t poids() const {
        double trames = 0;
        for (const Part& p : parts) trames += std::ceil(p.trames * frequence_du_lab(cran < 2) / source.frequence);
        return static_cast<std::uint32_t>(trames) * (cran == 0 && !source.cotes[1].empty() ? 4 : 2);
    }
    bool alleger() {
        if (cran + 1 >= CRANS) return false;
        if (cran == 0 && source.cotes[1].empty()) cran = 1;
        cran++;
        return true;
    }
    std::vector<std::uint8_t> octets() const {
        const Onde o = cran == 0 ? source : en_mono(source);
        const double f = frequence_du_lab(cran < 2);
        std::vector<ZoneDuLab> zones;
        for (const Part& p : parts) {
            const auto n = static_cast<std::size_t>(std::ceil(p.trames * f / o.frequence));
            zones.push_back({p.note, relire(o, p.debut, n, f, tourne)});
            // Une fin nette claquerait : elle s'éteint, là où la suite a déjà pris le relais.
            const std::size_t fondu = std::min(n, static_cast<std::size_t>(0.004 * f));
            for (auto& cote : zones.back().onde.cotes)
                for (std::size_t i = 0; i < fondu && !cote.empty(); i++) cote[n - 1 - i] *= static_cast<double>(i) / static_cast<double>(fondu);
        }
        std::sort(zones.begin(), zones.end(), [](const ZoneDuLab& a, const ZoneDuLab& b) { return a.note < b.note; });
        return ecrire_son_du_lab(nom, patch, zones, cran < 2, gain);
    }
};

// Le patch qui rejoue un son tel qu'il est : ni filtre, ni enveloppe, ni vélocité.
patch_t patch_neutre() {
    patch_t q{};
    q.p[P_DEMITONS] = 24;
    q.p[P_DESACCORD] = 50;
    q.p[P_COUPURE] = 127;
    q.p[P_ENV_FILTRE] = 64;
    q.p[P_FS] = q.p[P_AS] = q.p[P_HS] = 127;
    // Elle s'éteint en 3 ms : la tranche d'après est entrée en une.
    q.p[P_AR] = q.p[P_FR] = q.p[P_HR] = 16;
    q.p[P_VOLUME] = 100;
    q.p[P_PAN] = 64;
    q.p[P_ENV_MOD] = 64;
    q.p[P_FC] = q.p[P_AC] = q.p[P_HC] = COURBE_DROITE;
    return q;
}

// ---- Une piste.

struct Bras {
    bool la = false;                // il y en a un à cette place
    double volume = 0, pano = 0;    // de sa tranche, niveau rattrapé compris
    bool console = false;           // la DS le jouait déjà : rien n'est cherché
    double ecart = 0, timbre = 0;
    bool le_meme = false;
    int reste = 0;                  // des demi-tons que la DS n'a pas pu prendre
    int sample = -1;                // son son du Lab à écrire
    std::string nomme;
};

// Un son dont on cherche le patch, et ce qu'on a trouvé.
struct Cherche {
    int t = 0, de = -1;             // sa place, et la piste de la base d'où il part
    Son son;
    Source source = Source::oscillateurs;
    PatchProche r;
    Approche a;
};

class Ecriture {
public:
    MorceauDs faire(const std::string& texte) {
        if (!lire_json(texte, j_, pourquoi_) || j_["format"].s != "takotakt-vers-ds") return refuser("demande");
        projet_vide(&vide_);
        p_ = vide_;
        if (const std::vector<std::uint8_t> base = de_base64(j_["base"].s); !base.empty()) {
            if (!ds::relire_projet(base, base_)) return refuser("base");
            a_une_base_ = true;
            p_ = base_;
        } else {
            base_ = vide_;
        }
        le_morceau();
        for (int t = 0; t < NB_PISTES; t++)
            if (!la_piste(t)) return refuser(pourquoi_);
        if (!la_batterie()) return refuser(pourquoi_);
        chercher_les_patchs();
        les_niveaux();
        l_echo();
        if (!les_samples()) return refuser(pourquoi_);
        return finir();
    }

private:
    MorceauDs refuser(const std::string& pourquoi) {
        MorceauDs m;
        Json r = Json::un_objet();
        r.mettre("refus", Json::de(pourquoi));
        m.reponse = ecrire_json(r);
        return m;
    }

    void le_morceau() {
        if (!j_["nom"].s.empty()) copier(p_.nom, j_["nom"].s);
        nom_propre(p_.nom);
        poser(p_.tempo, j_, "tempo", 40, 240);
        poser(p_.swing, j_, "swing", SWING_DROIT, SWING_MAX);
        poser(p_.tonique, j_, "tonique", 0, 11);
        poser(p_.mode, j_, "mode", 0, NB_MODES - 1);
        poser(p_.septiemes, j_, "septiemes", 0, 1);
        poser(p_.horloge, j_, "horloge", 0, 1);
        poser(p_.envoi_horloge, j_, "envoi_horloge", 0, 1);
        poser(p_.depart, j_, "depart", 0, NB_DEPARTS - 1);
        les_accords(0, j_["accords"].liste);
        const auto& progressions = j_["progressions"].liste;
        for (std::size_t g = 0; g < std::min<std::size_t>(progressions.size(), NB_PROGRESSIONS - 1); g++) les_accords(static_cast<int>(g) + 1, progressions[g].liste);
        if (const auto& scenes = j_["scenes"].liste; !scenes.empty()) {
            p_.nb_scenes = static_cast<std::uint8_t>(std::min<std::size_t>(scenes.size(), NB_SCENES));
            for (std::size_t i = 0; i < p_.nb_scenes; i++) {
                scene_t& s = p_.scenes[i];
                if (i >= base_.nb_scenes) scene_nouvelle(&s, static_cast<int>(i) + 1, JOUENT_TOUT);
                if (!scenes[i]["nom"].s.empty()) copier(s.nom, scenes[i]["nom"].s);
                nom_scene_propre(s.nom, static_cast<int>(i) + 1);
                poser(s.cycle, scenes[i], "cycle", 1, CYCLE_MAX);
                poser(s.jouent, scenes[i], "jouent", 0, 255);
                poser(s.progression, scenes[i], "progression", 0, NB_PROGRESSIONS - 1);
            }
            // Une scène de la base que l'Atelier a ôtée : ses octets sont nuls (projet_valider), et la DS n'y est plus.
            for (int i = p_.nb_scenes; i < NB_SCENES; i++) p_.scenes[i] = {};
            if (p_.scene >= p_.nb_scenes) p_.scene = 0;
        }
    }
    // La progression g, 0 (A) à 7 (H). Aucun accord : elle garde ceux de la base.
    void les_accords(int g, const std::vector<Json>& accords) {
        if (accords.empty()) return;
        accord_t* siens = projet_accords(&p_, g);
        std::uint8_t& nombre = *projet_nb_accords(&p_, g);
        // Pas encore écrite, ses octets sont nuls, et un accord dure un temps au moins (projet_valider).
        if (nombre == 0)
            for (int i = 0; i < NB_ACCORDS; i++) siens[i].duree = 1;
        nombre = static_cast<std::uint8_t>(std::min<std::size_t>(accords.size(), NB_ACCORDS));
        for (std::size_t i = 0; i < nombre; i++) {
            accord_t& a = siens[i];
            poser(a.fond, accords[i], "fond", 0, 11);
            poser(a.qualite, accords[i], "qualite", 0, NB_QUALITES - 1);
            poser(a.renv, accords[i], "renv", 0, 3);
            poser(a.voicing, accords[i], "voicing", 0, NB_VOICINGS - 1);
            poser(a.octave, accords[i], "octave", 0, 6);
            poser(a.duree, accords[i], "duree", 1, 16);
        }
    }

    // La piste « de » de la base à la place t, avec ce que l'Atelier n'en montre pas : son canal, ses pas d'après la fin, son
    // nuage ; ou une piste vide.
    void repartir(int t, int de) {
        const projet_t& d = de < 0 ? vide_ : base_;
        const int k = de < 0 ? t : de;
        p_.pistes[t] = d.pistes[k];
        if (de >= 0 && de != t)     // ce que vaut un pas, et ce que règle « mode », dépendent de la place
            for (pas_t& s : p_.pistes[t].pas) s.val = vide_.pistes[t].pas[0].val;
        if (de >= 0 && de != t) p_.pistes[t].mode = vide_.pistes[t].mode;
        std::memcpy(p_.samples[t], d.samples[k], sizeof p_.samples[t]);
        std::memcpy(p_.samples2[t], d.samples2[k], sizeof p_.samples2[t]);
        std::memcpy(p_.grains[t], d.grains[k], sizeof p_.grains[t]);
        std::memcpy(p_.places[t], d.places[k], sizeof p_.places[t]);
        p_.envers[t] = d.envers[k];
    }
    void sans_sample(int t) {
        std::memset(p_.samples[t], 0, sizeof p_.samples[t]);
        std::memset(p_.samples2[t], 0, sizeof p_.samples2[t]);
        std::memset(p_.grains[t], 0, sizeof p_.grains[t]);
        std::memset(p_.places[t], 0, sizeof p_.places[t]);
        p_.envers[t] = 0;
    }

    bool la_piste(int t) {
        // Ce dont la demande ne parle pas reste celui de la base.
        if (a_une_base_ && !j_.a("pistes")) return true;
        const auto& pistes = j_["pistes"].liste;
        static const Json RIEN;
        const Json& d = static_cast<std::size_t>(t) < pistes.size() ? pistes[static_cast<std::size_t>(t)] : RIEN;
        Bras& b = bras_[static_cast<std::size_t>(t)];
        const int de = a_une_base_ && d.a("de") ? std::clamp(entier(d, "de", 0), 0, NB_PISTES - 1) : -1;
        repartir(t, de);
        if (d.genre != Json::Genre::objet) return true;
        b.la = true;
        piste_t& pi = p_.pistes[t];
        poser(pi.canal, d, "canal", 0, 15);
        poser(pi.sortie, d, "sortie", 0, SORTIE_SYNTHE | SORTIE_MIDI);
        poser(pi.muet, d, "muet", 0, 1);
        b.volume = nombre(d, "volume", 0) + nombre(j_, "general", 0);
        b.pano = nombre(d, "pano", 0);
        if (d.a("boucle")) return la_boucle(t, d, b);
        if (d.a("tranches")) return les_tranches(t, d, b);

        poser(pi.longueur, d, "longueur", 1, PAS_MAX);
        poser(pi.octave, d, "octave", -3, 3);
        if (t == PISTE_ARPEGE) {
            poser(pi.mode, d, "sens", 0, NB_MODES_ARP - 1);
            poser(pi.etendue, d, "octaves", 1, 3);
        }
        if (t == PISTE_ACCORDS && d.a("egrenage"))
            pi.mode = chercher(pi.mode, 0, 3, nombre(d, "egrenage", 0), 0.02, [&](std::uint8_t m) { return m * 60000.0 / (p_.tempo * 24); });
        lire_les_pas(d["pas"], pi.pas, pi.longueur, 16);
        return le_son(t, de, d, b);
    }

    bool le_son(int t, int de, const Json& d, Bras& b) {
        // La console le joue : son patch et son sample sont ceux de la base, elle en sait plus que l'Atelier.
        if (d.a("console")) {
            b.console = b.le_meme = true;
            return true;
        }
        Cherche c;
        c.t = t;
        c.de = de;
        std::string faute;
        if (!lire_son(ecrire_json(d["son"]), c.son, faute, false)) return rater("son : " + faute);
        c.source = d["sample"].genre == Json::Genre::objet ? Source::sample : Source::oscillateurs;
        cherches_.push_back(std::move(c));
        return true;
    }

    // Les patchs se cherchent de front : quelques secondes chacun, pour un son que la DS n'a pas.
    void chercher_les_patchs() {
        std::vector<std::future<void>> faits;
        for (Cherche& c : cherches_)
            faits.push_back(std::async(std::launch::async, [this, &c] {
                // Un seul instrument : sur la DS, toutes les pistes jouent le son de la première.
                c.r = patch_proche(c.son, c.de < 0 ? nullptr : &base_.pistes[base_.solo ? 0 : c.de].patch, c.source);
                if (c.source == Source::oscillateurs) c.a = approcher(c.son, c.r);
                else c.a.niveau = en_db(valeur_dans(c.son.reglages, id::ampli_volume, 100) / 100);
            }));
        for (std::future<void>& f : faits) f.get();
        for (const Cherche& c : cherches_) prendre(c);
    }

    void prendre(const Cherche& c) {
        const int t = c.t;
        const Json& d = j_["pistes"].liste[static_cast<std::size_t>(t)];
        const Json& sample = d["sample"];
        const PatchProche& r = c.r;
        piste_t& pi = p_.pistes[t];
        Bras& b = bras_[static_cast<std::size_t>(t)];
        b.volume += c.a.niveau;
        b.timbre = c.a.timbre;
        b.ecart = r.ecart;
        b.le_meme = r.le_meme;
        pi.patch = r.patch;
        if (c.source == Source::sample) {
            const bool boucle = entier(sample, "boucle", 0) != 0;
            if (boucle) pi.patch.p[P_MIX] = DEPART_BOUCLE;
            else if (pi.patch.p[P_MIX] == DEPART_BOUCLE) pi.patch.p[P_MIX] = 50;
            copier(p_.samples[t], sample["nom"].s);
            poser(p_.envers[t], sample, "envers", 0, NB_ENVERS - 1);
            nuage_du_son(c.son, p_.grains[t]);
        } else {
            // Un sample que la carte avait et qui manquait à l'import : le son est encore celui d'à côté, il y reste.
            const std::string garde = c.de >= 0 && r.le_meme && d.a("nomme") ? d["nomme"].s : "";
            // (Un nuage réglé sur une piste sans sample ne s'entend pas : la DS le garde, nous aussi.)
            if (garde.empty() && p_.samples[t][0] != 0) sans_sample(t);
        }

        b.pano = std::clamp(b.pano + valeur_dans(c.son.reglages, id::ampli_pano, 0), -100.0, 100.0);

        // La hauteur que le patch n'a pas pu prendre : dans les notes d'une mélodie, par octaves ailleurs.
        int demi = r.demi_tons;
        if (demi != 0 && t == PISTE_MELODIE) {
            for (int i = 0; i < pi.longueur; i++) pi.pas[i].val = static_cast<std::uint8_t>(std::clamp(pi.pas[i].val + demi, 0, 127));
            demi = 0;
        } else if (demi != 0) {
            const int octaves = std::clamp(static_cast<int>(std::lround(demi / 12.0)), -3 - pi.octave, 3 - pi.octave);
            pi.octave = static_cast<std::int8_t>(pi.octave + octaves);
            demi -= 12 * octaves;
        }
        b.reste = demi;
    }

    // Ce que la piste rejoue d'un son du Lab : son patch, sans rien qui le change, et son envoi vers l'écho.
    void en_sample(int t, int longueur, const Json& d) {
        piste_t& pi = p_.pistes[t];
        pi.longueur = static_cast<std::uint8_t>(longueur);
        pi.octave = 0;
        pi.patch = patch_neutre();
        pi.patch.p[P_ECHO] = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(nombre(d, "envoi_echo", 0) * 1.27)), 0, 127));
        for (pas_t& x : pi.pas) x.on = 0;
        sans_sample(t);
    }
    void mettre_a_son_niveau(const Json& d, AEcrire&& s, Bras& b) {
        const double crete = crete_de(s.source);
        s.gain = crete > 0 ? CRETE / crete : 1;
        b.volume += en_db(1 / s.gain);
        b.sample = ajouter(d, "loop", std::move(s));
        b.le_meme = true;
    }

    // Une boucle attrapée (LOOP) : un kit, dont chaque fût est une tranche. Bout à bout, chacune sa note ; « pas » dit laquelle
    // part, et quand.
    bool les_tranches(int t, const Json& d, Bras& b) {
        const auto& futs = d["tranches"].liste;
        const int pas = std::clamp(entier(d, "longueur", PAS_PAR_MESURE), 1, static_cast<int>(PAS_MAX));
        if (t != PISTE_MELODIE || futs.size() > FUTS) return rater("boucle");
        AEcrire s;
        for (std::size_t k = 0; k < futs.size(); k++) {
            const Fut fut(futs[k]);
            if (fut.echantillon == nullptr) continue;
            const Onde o = fut.frapper(static_cast<int>(k), fut.echantillon->n / fut.echantillon->frequence, 127);
            s.parts.push_back({60 + static_cast<int>(k), static_cast<double>(s.source.trames()), static_cast<double>(o.trames())});
            for (std::size_t c = 0; c < 2; c++) s.source.cotes[c].insert(s.source.cotes[c].end(), o.cotes[c].begin(), o.cotes[c].end());
        }
        if (s.parts.empty()) return rater("boucle");
        if (!a_deux_cotes(s.source)) s.source = en_mono(std::move(s.source));
        en_sample(t, pas, d);
        piste_t& pi = p_.pistes[t];
        lire_les_pas(d["pas"], pi.pas, pas, 16);
        for (int i = 0; i < pas; i++) pi.pas[i].val = static_cast<std::uint8_t>(std::min(127, 60 + pi.pas[i].val));
        mettre_a_son_niveau(d, std::move(s), b);
        return true;
    }

    // Une boucle imprimée : une tranche par mesure, chacune à sa note, que la piste rejoue au premier temps. La mélodie dit
    // ses notes ; une basse les dit par degrés, et chaque mesure en prend un que les autres n'ont pas.
    bool la_boucle(int t, const Json& d, Bras& b) {
        const Json& boucle = d["boucle"];
        const int impulsions = entier(boucle, "impulsions", 0), pas = impulsions / IMPULSIONS_PAR_PAS;
        const std::vector<std::uint8_t> aac = de_base64(boucle["octets"].s);
        const auto trames = static_cast<std::size_t>(std::max(0, entier(boucle, "trames", 0))), tete = static_cast<std::size_t>(std::max(0, entier(boucle, "tete", 0)));
        if ((t != PISTE_MELODIE && t != PISTE_BASSE) || pas < 1 || pas > PAS_MAX || impulsions % IMPULSIONS_PAR_PAS != 0) return rater("boucle");
        const impression::Decode lu = impression::decoder_aac(aac, static_cast<std::size_t>(impression::SECONDES_MAX * 96000));
        if (trames == 0 || lu.son.size() / 2 < tete + trames) return rater("boucle");
        AEcrire s;
        s.source.frequence = lu.frequence;
        const double gain = d_un_db(nombre(boucle, "gain", 0));
        for (std::size_t c = 0; c < 2; c++)
            for (std::size_t i = 0; i < trames; i++) s.source.cotes[c].push_back(lu.son[2 * (tete + i) + c] * gain);
        if (!a_deux_cotes(s.source)) s.source = en_mono(std::move(s.source));
        s.tourne = true;

        en_sample(t, pas, d);
        piste_t& pi = p_.pistes[t];
        const double par_pas = static_cast<double>(trames) / pas;
        for (int de = 0; de < pas; de += PAS_PAR_MESURE) {
            const int dure = std::min(PAS_PAR_MESURE, pas - de);
            int note = 60 + static_cast<int>(s.parts.size()), val = note;
            if (t == PISTE_BASSE && !note_de_basse(de, pas, s, note, val)) return rater("basse");
            pi.pas[de] = {1, static_cast<std::uint8_t>(val), 100, static_cast<std::uint8_t>(dure), 100};
            s.parts.push_back({note, de * par_pas, dure * par_pas + DEBORDE_S * s.source.frequence});
        }
        mettre_a_son_niveau(d, std::move(s), b);
        return true;
    }

    bool note_de_basse(int de, int pas, const AEcrire& s, int& note, int& val) const {
        int tour = 0;
        for (int i = 0; i < p_.nb_accords; i++) tour += 4 * p_.accords[i].duree;
        if (tour == 0 || pas % tour != 0) return false;         // l'accord n'y serait pas le même à chaque tour
        int k = 0;
        for (int reste = de % tour; reste >= 4 * p_.accords[k].duree; k++) reste -= 4 * p_.accords[k].duree;
        for (val = 0; val < NB_CHOIX_BASSE; val++) {
            note = seq_note_basse(&p_.accords[k], val, 0);
            if (std::none_of(s.parts.begin(), s.parts.end(), [&](const AEcrire::Part& x) { return x.note == note; })) return true;
        }
        return false;
    }

    // ---- La batterie : trois fûts.
    bool la_batterie() {
        if (a_une_base_ && !j_.a("batterie")) return true;
        const Json& d = j_["batterie"];
        batterie_t& b = p_.batterie;
        const bool de = a_une_base_ && entier(d, "de", 0) != 0;
        if (!de) {
            b = vide_.batterie;
            std::memset(p_.samples_futs, 0, sizeof p_.samples_futs);
            std::memset(p_.etouffe, 0, sizeof p_.etouffe);
        }
        if (d.genre != Json::Genre::objet) return true;
        kit_la_ = true;
        poser(b.canal, d, "canal", 0, 15);
        poser(b.sortie, d, "sortie", 0, SORTIE_SYNTHE | SORTIE_MIDI);
        poser(b.muet, d, "muet", 0, 1);
        poser(b.longueur, d, "longueur", 1, PAS_MAX);
        kit_db_ = nombre(d, "volume", 0) + nombre(j_, "general", 0);
        const auto& futs = d["futs"].liste;
        for (std::size_t f = 0; f < NB_FUTS; f++) {
            const bool la = f < futs.size() && futs[f].genre == Json::Genre::objet;
            if (!la) {
                for (pas_t& s : b.pas[f]) s.on = 0;
                std::memset(p_.samples_futs[f], 0, sizeof p_.samples_futs[f]);
                p_.etouffe[f] = 0;
                continue;
            }
            const Json& x = futs[f];
            // Un autre fût à cette place : rien de celui d'avant.
            if (de && entier(x, "fut", static_cast<int>(f)) != static_cast<int>(f)) std::memcpy(b.pas[f], vide_.batterie.pas[f], sizeof b.pas[f]);
            lire_les_pas(x["pas"], b.pas[f], b.longueur, FRAPPES_MAX);
            b.muets = static_cast<std::uint8_t>(entier(x, "muet", 0) != 0 ? b.muets | 1u << f : b.muets & ~(1u << f));
            if (!le_fut(f, x)) return false;
        }
        ranger_les_groupes(futs);
        return true;
    }

    bool le_fut(std::size_t f, const Json& x) {
        batterie_t& b = p_.batterie;
        const Fut le(x);
        const int fut = std::clamp(entier(x, "fut", static_cast<int>(f)), 0, static_cast<int>(FUTS) - 1), modele = static_cast<int>(le[id::fut_modele]);
        echos_[f] = le[id::fut_couleur_echo];
        std::memset(p_.samples_futs[f], 0, sizeof p_.samples_futs[f]);
        const auto reprendre = [&] {
            b.son[f][0] = static_cast<std::uint8_t>(le[id::fut_ds_accord]);
            b.son[f][1] = static_cast<std::uint8_t>(le[id::fut_ds_declin]);
            b.son[f][2] = static_cast<std::uint8_t>(le[id::fut_ds_timbre]);
            b.son[f][3] = static_cast<std::uint8_t>(le[id::fut_ds_volume]);
            b.modele[f] = static_cast<std::uint8_t>(batterie::son_ds_de(static_cast<int>(f), modele));
        };
        const bool meme_famille = batterie::famille_de(fut) == static_cast<int>(f), de_la_ds = batterie::est_de_la_ds(modele);
        if (const Json& lab = x["lab"]; lab.genre == Json::Genre::objet) {
            // Le son du Lab que son morceau de la DS nommait, tel quel.
            if (meme_famille && de_la_ds) reprendre();
            b.son[f][3] = chercher(b.son[f][3], 0, 127, le[id::fut_couleur_volume], 1e-3, [](std::uint8_t w) { return 100.0 * w / 127; });
            copier(p_.samples_futs[f], lab["nom"].s);
            return true;
        }
        if (meme_famille && de_la_ds && le[id::fut_couches] < 0.5 && le[id::fut_echantillon_actif] < 0.5 && le[id::fut_ds_couleur] < 0.5) {
            reprendre();
            copier(p_.samples_futs[f], x["nomme"].s);           // un sample qui manquait à l'import : sa carte l'a peut-être
            return true;
        }

        // Un fût de l'Atelier : sa frappe, calculée une fois, à la force que ses pas lui donnent le plus.
        const int force = std::clamp(entier(x, "force", 100), 1, 127);
        AEcrire s;
        double crete = 0;
        std::size_t dure = 0;
        for (double secondes = 1; ; secondes = std::min(FUT_SECONDES_MAX, 2 * secondes)) {
            s.source = le.frapper(fut, secondes, force);
            crete = crete_de(s.source);
            dure = s.source.trames();
            while (dure > 0 && std::fabs(s.source.cotes[0][dure - 1]) <= crete * SOUS_60_DB && std::fabs(s.source.cotes[1][dure - 1]) <= crete * SOUS_60_DB) dure--;
            if (secondes >= FUT_SECONDES_MAX || static_cast<double>(dure) < 0.97 * static_cast<double>(s.source.trames())) break;
        }
        if (crete <= 0 || dure == 0) {
            for (pas_t& p : b.pas[f]) p.on = 0;                 // il ne sonne pas : rien à jouer
            return true;
        }
        if (!a_deux_cotes(s.source)) s.source = en_mono(std::move(s.source));
        s.patch = patch_neutre();
        s.parts = {{60, 0, static_cast<double>(dure)}};
        // S'il manquait à la DS : un son à elle, celui d'un projet neuf.
        std::memcpy(b.son[f], vide_.batterie.son[f], sizeof b.son[f]);
        b.modele[f] = vide_.batterie.modele[f];
        a_niveler_[f] = {crete, force};
        fut_sample_[f] = ajouter(x, NOMS_ROLES[f], std::move(s));
        return true;
    }

    // Les groupes d'étouffement : trois sur la DS, quatre ici.
    void ranger_les_groupes(const std::vector<Json>& futs) {
        std::array<int, NB_FUTS> g{};
        for (std::size_t f = 0; f < NB_FUTS; f++) g[f] = f < futs.size() ? std::clamp(entier(futs[f]["reglages"], "fut.groupe", 0), 0, 4) : 0;
        if (*std::max_element(g.begin(), g.end()) > ETOUFFE_MAX)
            for (int libre = 1; libre <= ETOUFFE_MAX; libre++)
                if (std::find(g.begin(), g.end(), libre) == g.end()) {
                    std::replace(g.begin(), g.end(), 4, libre);
                    break;
                }
        for (std::size_t f = 0; f < NB_FUTS; f++) p_.etouffe[f] = static_cast<std::uint8_t>(std::min(g[f], static_cast<int>(ETOUFFE_MAX)));
    }

    // ---- Les niveaux. La DS ne monte pas aussi haut que l'Atelier : quand un bras y manque de place, tous baissent d'autant.
    void les_niveaux() {
        constexpr double PLUS_BAS = 60;
        double trop = 0;
        for (std::size_t t = 0; t < NB_PISTES; t++) {
            const Bras& b = bras_[t];
            patch_t essai = p_.pistes[t].patch;
            if (b.la && !b.console) trop = std::max(trop, poser_au_mixage(essai, p_.volume, b.volume, b.pano));
        }
        const std::array<double, NB_FUTS> manque = les_futs_au_niveau();
        const double au_kit = *std::max_element(manque.begin(), manque.end());
        if (kit_la_) trop = std::max(trop, kit_db_ + au_kit - volume_du_kit(127));
        baisse_ = trop > EN_TROP_DB ? std::min(trop, PLUS_BAS) : 0;
        for (std::size_t t = 0; t < NB_PISTES; t++) {
            const Bras& b = bras_[t];
            if (b.la && !b.console) poser_au_mixage(p_.pistes[t].patch, p_.volume, b.volume - baisse_, b.pano);
        }
        un_seul_instrument();
        if (!kit_la_) return;
        p_.batterie.volume = chercher(p_.batterie.volume, 0, 127, kit_db_ + au_kit - baisse_, 1e-4, [&](std::uint8_t v) { return volume_du_kit(v); });
        // Un fût que le kit a remonté pour un autre redescend d'autant.
        if (au_kit > 0)
            for (std::size_t f = 0; f < NB_FUTS; f++) {
                const double v = p_.batterie.son[f][3] * d_un_db(-au_kit / 2);
                if (fut_sample_[f] >= 0) a_ecrire_[static_cast<std::size_t>(fut_sample_[f])].gain *= d_un_db(manque[f] - au_kit);
                else p_.batterie.son[f][3] = static_cast<std::uint8_t>(std::lround(v));
            }
        for (std::size_t f = 0; f < NB_FUTS; f++)
            p_.batterie.echo[f] = chercher(p_.batterie.echo[f], 0, 127, echos_[f], 1e-4, [&](std::uint8_t e) {
                batterie_t k = p_.batterie;
                k.echo[f] = e;
                return valeur_dans(importer_kit(k, p_.volume).futs[f], id::fut_couleur_echo, 0);
            });
    }
    double volume_du_kit(std::uint8_t v) const {
        batterie_t k = p_.batterie;
        k.volume = v;
        return valeur_dans(importer_kit(k, p_.volume).tranche, id::tranche_volume, 0);
    }
    // Le volume de chaque fût en sample, et ce qui lui manque, en dB. Sur la DS, une frappe sort au produit de sa force et du
    // carré du volume de son fût (synthe_frappe) ; à 100 de volume général, 200 / 512 (batterie/coup.cpp).
    std::array<double, NB_FUTS> les_futs_au_niveau() {
        std::array<double, NB_FUTS> manque{};
        for (std::size_t f = 0; f < NB_FUTS; f++) {
            if (fut_sample_[f] < 0) continue;
            const auto [crete, force] = a_niveler_[f];
            const auto gain = [coup = force](int v) { return ((coup * (v * v / 63)) >> 8) * 200.0 / 512 / 64; };
            int v = 1;
            while (v < 127 && CRETE * gain(v) < crete) v++;
            p_.batterie.son[f][3] = static_cast<std::uint8_t>(v);
            manque[f] = std::max(0.0, en_db(crete / (CRETE * gain(v))));
            a_ecrire_[static_cast<std::size_t>(fut_sample_[f])].gain = 1 / gain(v) * d_un_db(-manque[f]);
        }
        return manque;
    }
    // « Un seul instrument » reste tant que les quatre pistes jouent encore toutes le son de la première.
    void un_seul_instrument() {
        if (!p_.solo || !j_.a("pistes")) return;
        const patch_t& un = base_.pistes[0].patch;
        const bool tient = std::all_of(p_.pistes, p_.pistes + NB_PISTES, [&](const piste_t& t) { return std::memcmp(&t.patch, &un, sizeof un) == 0; });
        const auto& pistes = j_["pistes"].liste;
        bool a_leur_place = pistes.size() >= NB_PISTES;
        for (std::size_t t = 0; t < NB_PISTES && a_leur_place; t++) a_leur_place = pistes[t].a("de") && entier(pistes[t], "de", -1) == static_cast<int>(t);
        if (!tient || !a_leur_place) {
            p_.solo = 0;
            return;
        }
        for (std::size_t t = 0; t < NB_PISTES; t++) {
            p_.pistes[t].patch = base_.pistes[t].patch;
            std::memcpy(p_.samples[t], base_.samples[t], sizeof p_.samples[t]);
            p_.envers[t] = base_.envers[t];
        }
    }

    void l_echo() {
        const Json& e = j_["echo"];
        if (e.genre != Json::Genre::objet) return;
        const auto dit = [&](int temps, int retour, int niveau, std::uint16_t quoi) {
            const EchoAtelier x = importer_echo(temps, retour, niveau);
            return valeur_dans(quoi == id::tranche_volume ? x.tranche : x.effet, quoi, 0);
        };
        p_.echo_temps = chercher(p_.echo_temps, 1, 16, nombre(e, "temps", 3), 1e-4, [&](std::uint8_t v) { return dit(v, 0, 0, id::echo_temps_pas); });
        p_.echo_retour = chercher(p_.echo_retour, 0, 127, nombre(e, "retour", 0), 1e-4, [&](std::uint8_t v) { return dit(1, v, 0, id::echo_retour); });
        p_.echo_niveau = chercher(p_.echo_niveau, 0, 127, nombre(e, "volume", -90), 1e-4, [&](std::uint8_t v) { return dit(1, 0, v, id::tranche_volume); });
    }

    // ---- Les sons du Lab.
    static constexpr const char* NOMS_ROLES[NB_FUTS] = {"kick", "snare", "hat"};

    // Ceux que le morceau nomme et que l'app a : la DS les cherche sur sa carte sous ce nom, sans distinguer les majuscules (Aurora et
    // aurora sont le même son : l'app y veille).
    void garder(const char* nom) {
        if (nom[0] == 0 || std::any_of(sons_.begin(), sons_.end(), [&](const FichierSonDs& s) { return strcasecmp(s.nom.c_str(), nom) == 0; })) return;
        const Json& octets = j_["sons"][nom];
        if (octets.genre != Json::Genre::texte) return;
        std::vector<std::uint8_t> o = de_base64(octets.s);
        sons_.push_back({nom, impression::est_serre(o) ? impression::deplier_son(o) : std::move(o)});
        poids_ += poids_du_son_du_lab(sons_.back().octets);
    }
    int ajouter(const Json& d, const char* role, AEcrire&& s) {
        s.role = role;
        s.nom = d["nom"].s.empty() ? role : d["nom"].s;
        a_ecrire_.push_back(std::move(s));
        return static_cast<int>(a_ecrire_.size()) - 1;
    }
    bool les_samples() {
        for (const auto& nom : p_.samples) garder(nom);
        for (const auto& nom : p_.samples2) garder(nom);
        for (const auto& nom : p_.samples_futs) garder(nom);
        // La DS les tient tous ensemble en mémoire : les plus lourds s'allègent d'abord.
        const auto poids = [&] {
            std::uint32_t n = poids_;
            for (const AEcrire& s : a_ecrire_) n += s.poids();
            return n;
        };
        while (poids() > SAMPLES_OCTETS_DS) {
            AEcrire* lourd = nullptr;
            for (AEcrire& s : a_ecrire_)
                if (s.cran + 1 < AEcrire::CRANS && (lourd == nullptr || s.poids() > lourd->poids())) lourd = &s;
            if (lourd == nullptr || !lourd->alleger()) return rater("lourd");
        }
        for (std::size_t t = 0; t < NB_PISTES; t++)
            if (const int k = bras_[t].sample; k >= 0) {
                a_ecrire_[static_cast<std::size_t>(k)].patch = p_.pistes[t].patch;
                if (!ecrire(a_ecrire_[static_cast<std::size_t>(k)], p_.samples[t])) return false;
            }
        for (std::size_t f = 0; f < NB_FUTS; f++)
            if (fut_sample_[f] >= 0 && !ecrire(a_ecrire_[static_cast<std::size_t>(fut_sample_[f])], p_.samples_futs[f])) return false;
        poids_ = poids();
        return true;
    }
    // Son fichier porte le nom du morceau, son rôle, et l'empreinte de ses octets : deux envois du même son n'en font qu'un, un
    // autre son n'écrase pas celui-là.
    bool ecrire(const AEcrire& s, char (&champ)[FICHIER_MAX]) {
        std::vector<std::uint8_t> o = s.octets();
        if (o.empty()) return rater("sample");
        char morceau[FICHIER_MAX];
        projet_fichier_de(p_.nom, morceau);
        std::string court(morceau);
        court.resize(std::min<std::size_t>(court.size(), 16));
        while (!court.empty() && court.back() == '_') court.pop_back();
        char nom[FICHIER_MAX];
        std::snprintf(nom, sizeof nom, "%s_%s_%05x", court.c_str(), s.role.c_str(), static_cast<unsigned>(fson_crc(0, o.data(), static_cast<std::uint32_t>(o.size())) & 0xFFFFF));
        copier(champ, nom);
        if (std::none_of(sons_.begin(), sons_.end(), [&](const FichierSonDs& x) { return x.nom == nom; })) sons_.push_back({nom, std::move(o)});
        return true;
    }

    // ---- Le code du jeu a le dernier mot.
    MorceauDs finir() {
        projet_t avant = p_;
        if (!projet_valider(&p_)) return refuser("jeu");
        char fichier[FICHIER_MAX];
        projet_fichier_de(p_.nom, fichier);
        MorceauDs m;
        m.fichier = fichier;
        m.sds = ds::octets_du_projet(p_);
        m.sons = std::move(sons_);

        Json r = Json::un_objet(), pistes = Json::une_liste(), futs = Json::une_liste(), sons = Json::une_liste(), empreintes = Json::une_liste();
        r.mettre("fichier", Json::de(m.fichier));
        r.mettre("nom", Json::de(std::string(p_.nom)));
        for (std::size_t t = 0; t < NB_PISTES; t++) {
            const Bras& b = bras_[t];
            Json x;
            if (b.la) {
                x = Json::un_objet();
                x.mettre("ecart", Json::de(std::round(100 * b.ecart) / 100));
                x.mettre("timbre", Json::de(std::round(10 * b.timbre) / 10));
                if (b.reste != 0) x.mettre("demi_tons", Json::de(b.reste));
                if (p_.samples[t][0] != 0) x.mettre("sample", Json::de(std::string(p_.samples[t])));
                if (b.sample >= 0) x.mettre("cran", Json::de(a_ecrire_[static_cast<std::size_t>(b.sample)].cran));
            }
            pistes.ajouter(std::move(x));
        }
        for (std::size_t f = 0; f < NB_FUTS && kit_la_; f++) {
            Json x = Json::un_objet();
            if (p_.samples_futs[f][0] != 0) x.mettre("sample", Json::de(std::string(p_.samples_futs[f])));
            if (fut_sample_[f] >= 0) x.mettre("cran", Json::de(a_ecrire_[static_cast<std::size_t>(fut_sample_[f])].cran));
            futs.ajouter(std::move(x));
        }
        for (const FichierSonDs& s : m.sons) {
            sons.ajouter(Json::de(s.nom));
            // En hexadécimal : un nombre de JSON n'a ici que sept chiffres.
            char t[16];
            std::snprintf(t, sizeof t, "%08x", static_cast<unsigned>(empreinte_de(s.octets)));
            empreintes.ajouter(Json::de(std::string(t)));
        }
        r.mettre("pistes", std::move(pistes));
        r.mettre("futs", std::move(futs));
        r.mettre("sons", std::move(sons));
        r.mettre("empreintes", std::move(empreintes));
        r.mettre("poids", Json::de(poids_));
        r.mettre("baisse", Json::de(std::round(10 * baisse_) / 10));
        // Ce que le jeu a corrigé : rien, sinon ce que l'on a écrit n'était pas à sa mesure.
        // Rien n'a bougé depuis la DS : ce sont les octets de son morceau, relu.
        r.mettre("pareil", Json::de(a_une_base_ && std::memcmp(&base_, &p_, sizeof p_) == 0 ? 1 : 0));
        r.mettre("corrige", Json::de(std::memcmp(&avant, &p_, sizeof p_) == 0 ? 0 : 1));
        m.reponse = ecrire_json(r);
        return m;
    }

    bool rater(const std::string& pourquoi) {
        pourquoi_ = pourquoi;
        return false;
    }

    Json j_;
    std::string pourquoi_;
    projet_t base_{}, vide_{}, p_{};
    bool a_une_base_ = false, kit_la_ = false;
    std::array<Bras, NB_PISTES> bras_{};
    std::vector<Cherche> cherches_;
    double kit_db_ = 0, baisse_ = 0;
    std::array<double, NB_FUTS> echos_{};
    std::array<int, NB_FUTS> fut_sample_ = {-1, -1, -1};
    std::array<std::pair<double, int>, NB_FUTS> a_niveler_{};
    std::vector<AEcrire> a_ecrire_;
    std::vector<FichierSonDs> sons_;
    std::uint32_t poids_ = 0;
};

bool ecrire_fichier(const std::filesystem::path& ou, std::span<const std::uint8_t> o) {
    std::FILE* f = std::fopen(ou.c_str(), "wb");
    bool bon = f != nullptr && std::fwrite(o.data(), 1, o.size(), f) == o.size();
    if (f != nullptr) bon = std::fclose(f) == 0 && bon;
    if (!bon) std::fprintf(stderr, "atelier-moteur : %s : %s\n", ou.c_str(), std::strerror(errno));
    return bon;
}

}  // namespace

MorceauDs vers_ds(const std::string& json) { return std::make_unique<Ecriture>()->faire(json); }

bool commande_vers_ds(int argc, char** argv, int& code) {
    if (argc < 2 || std::string_view(argv[1]) != "--vers-ds") return false;
    code = 2;
    if (argc != 4) {
        std::fputs("atelier-moteur --vers-ds <x.json | -> <dossier>\n", stderr);
        return true;
    }
    code = 1;
    std::FILE* f = std::string_view(argv[2]) == "-" ? stdin : std::fopen(argv[2], "rb");
    if (f == nullptr) {
        std::fprintf(stderr, "atelier-moteur : %s : %s\n", argv[2], std::strerror(errno));
        return true;
    }
    std::string json;
    constexpr std::size_t PLUS = 1 << 26;
    char t[65536];
    for (std::size_t n = 0; json.size() < PLUS && (n = std::fread(t, 1, sizeof t, f)) > 0;) json.append(t, n);
    if (f != stdin) std::fclose(f);
    const MorceauDs m = vers_ds(json);
    std::fputs(m.reponse.c_str(), stdout);
    if (m.sds.empty()) return true;
    const std::filesystem::path dossier = argv[3];
    std::error_code faute;
    std::filesystem::create_directories(dossier / "projets", faute);
    std::filesystem::create_directories(dossier / "sons", faute);
    bool bon = ecrire_fichier(dossier / "projets" / (m.fichier + ".sds"), m.sds);
    for (const FichierSonDs& s : m.sons) bon = ecrire_fichier(dossier / "sons" / (s.nom + ".son"), s.octets) && bon;
    code = bon ? 0 : 1;
    return true;
}

}  // namespace atelier::outils
