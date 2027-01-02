// TakoTakt Atelier : l'import d'un projet de la DS (voir importer.h).
//
// Un vidage fidèle de projet_t : les mêmes noms, dans le même ordre, sans rien interpréter. Un champ
// ajouté à projet_t s'ajoute ici ; un essai lit les en-têtes de la DS et le réclame.
#include "outils/importer.h"

#include <cstdio>
#include <cstring>

#include "ds/relire.h"
#include "outils/importer_son.h"

extern "C" {
#include "fichier_son.h"
#include "grain.h"
#include "projet.h"
#include "synthe.h"
}

namespace atelier::outils {

namespace {

// La longueur d'un caractère UTF-8 juste à cette place, 0 s'il ne l'est pas (coupé, trop long pour
// ce qu'il dit, moitié de paire, au-delà d'Unicode).
std::size_t caractere_utf8(const unsigned char* s, std::size_t reste) {
    unsigned c = s[0];
    if (c < 0x80) return 1;
    std::size_t n = c >= 0xF0 ? 4 : (c >= 0xE0 ? 3 : 2);
    if (c < 0xC2 || c > 0xF4 || n > reste) return 0;
    unsigned v = c & (0xFFu >> (n + 1));
    for (std::size_t i = 1; i < n; i++) {
        if ((s[i] & 0xC0) != 0x80) return 0;
        v = v << 6 | (s[i] & 0x3Fu);
    }
    if ((n == 3 && v < 0x800) || (n == 4 && v < 0x10000) || v > 0x10FFFF || (v >= 0xD800 && v <= 0xDFFF)) return 0;
    return n;
}

class Json {
public:
    std::string texte;

    void ouvrir(char c) {
        separer();
        texte += c;
        premier_ = true;
    }
    void fermer(char c) {
        texte += c;
        premier_ = false;
    }
    void nom(const char* n) {
        chaine(n);
        texte += ": ";
        premier_ = true;
    }
    void nombre(int v) {
        separer();
        texte += std::to_string(v);
    }
    void rien() {
        separer();
        texte += "null";
    }
    // Un morceau de JSON déjà écrit.
    void brut(const std::string& json) {
        separer();
        texte += json;
    }
    void chaine(const std::string& s) {
        separer();
        texte += '"';
        const auto* o = reinterpret_cast<const unsigned char*>(s.data());
        for (std::size_t i = 0; i < s.size();) {
            std::size_t n = caractere_utf8(o + i, s.size() - i);
            if (n == 0) {
                texte += "\xEF\xBF\xBD";        // un octet abîmé : le caractère de remplacement
                i++;
                continue;
            }
            if (n == 1 && (o[i] == '"' || o[i] == '\\')) {
                texte += '\\';
                texte += s[i];
            } else if (n == 1 && o[i] < 0x20) {
                char e[8];
                std::snprintf(e, sizeof e, "\\u%04x", o[i]);
                texte += e;
            } else {
                texte.append(s, i, n);
            }
            i += n;
        }
        texte += '"';
    }
    void champ(const char* n, int v) {
        nom(n);
        nombre(v);
    }
    void champ(const char* n, const char* v) {
        nom(n);
        chaine(v);
    }
    template <typename T>
    void champ_liste(const char* n, const T* v, int combien) {
        nom(n);
        liste(v, combien);
    }
    template <typename T>
    void liste(const T* v, int combien) {
        ouvrir('[');
        for (int i = 0; i < combien; i++) nombre(v[i]);
        fermer(']');
    }
    void a_la_ligne() {
        if (!premier_) texte += ',';
        texte += '\n';
        premier_ = true;
    }

private:
    void separer() {
        if (!premier_) texte += ", ";
        premier_ = false;
    }
    bool premier_ = true;
};

void pas(Json& j, const pas_t* s, int combien) {
    j.ouvrir('[');
    for (int i = 0; i < combien; i++) {
        j.ouvrir('{');
        j.champ("on", s[i].on);
        j.champ("val", s[i].val);
        j.champ("vel", s[i].vel);
        j.champ("duree", s[i].duree);
        j.champ("prob", s[i].prob);
        j.fermer('}');
    }
    j.fermer(']');
}

void accords(Json& j, const accord_t* l, int combien) {
    j.ouvrir('[');
    for (int i = 0; i < combien; i++) {
        const accord_t& a = l[i];
        j.a_la_ligne();
        j.ouvrir('{');
        j.champ("fond", a.fond);
        j.champ("qualite", a.qualite);
        j.champ("renv", a.renv);
        j.champ("voicing", a.voicing);
        j.champ("octave", a.octave);
        j.champ("duree", a.duree);
        j.fermer('}');
    }
    j.fermer(']');
}

// Des noms de fichiers, un par piste ou par fût ; "" : aucun.
template <std::size_t N>
void noms(Json& j, const char* champ, const char (&liste)[N][FICHIER_MAX]) {
    j.nom(champ);
    j.ouvrir('[');
    for (const auto& n : liste) j.chaine(n);
    j.fermer(']');
}

// Le son d'usine qui est exactement ce patch, ou rien.
const char* prereglage_de(const patch_t& p) {
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (std::memcmp(&PREREGLAGES[i].patch, &p, sizeof p) == 0) return PREREGLAGES[i].nom;
    return nullptr;
}

bool lire_octets(void* ctx, std::uint32_t position, void* octets, std::uint32_t n) {
    const auto& o = *static_cast<const std::span<const std::uint8_t>*>(ctx);
    if (position > o.size() || n > o.size() - position) return false;
    std::memcpy(octets, o.data() + position, n);
    return true;
}

// Un son du Lab : son patch et ce que l'Atelier doit savoir du reste. Ses échantillons, l'app les a déjà.
std::string un_son_du_lab(std::span<const std::uint8_t> octets) {
    fson_lecteur_t l;
    patch_t patch;
    if (octets.size() > FSON_OCTETS_MAX || fson_ouvrir(&l, lire_octets, &octets, static_cast<std::uint32_t>(octets.size())) != FSON_OK ||
        fson_lire_patch(&l, &patch) != FSON_OK)
        return {};
    const bool sample = l.entete.forme == FSON_SAMPLE;
    // Le Lab joue une prise sans regarder ce qu'il reste des oscillateurs dans son patch : au neutre (synthe.h, synthe_sample).
    if (sample) patch.p[P_DEMITONS] = 24, patch.p[P_DESACCORD] = 50, patch.p[P_MIX] = 0;
    Json j;
    j.ouvrir('{');
    j.champ("format", "takotakt-lab");
    j.champ("nom", l.entete.nom);
    j.champ("sample", sample ? 1 : 0);
    std::uint8_t nuage[GRAIN_OCTETS] = {};
    if (!l.grain || fson_lire_grain(&l, nuage) != FSON_OK) nuage[G_LECTURE] = LECTURE_TRAIT;
    // Sans ses cycles, une table d'ondes se joue d'un trait, comme sur la DS.
    if (nuage[G_LECTURE] == LECTURE_TABLE && l.table.cycle == 0) nuage[G_LECTURE] = LECTURE_TRAIT;
    j.champ("grains", nuage[G_LECTURE] == LECTURE_GRAINS ? 1 : 0);
    j.champ("table", l.table.cycle != 0 ? 1 : 0);
    j.nom("atelier");
    j.brut(champ_d_un_son(patch, sample ? Source::sample : Source::oscillateurs, nuage));
    j.fermer('}');
    return j.texte + "\n";
}

}  // namespace

std::string importer_json(std::span<const std::uint8_t> sds, const std::string& fichier) {
    if (sds.size() >= 4 && std::memcmp(sds.data(), "TSON", 4) == 0) return un_son_du_lab(sds);
    projet_t p;
    if (!ds::relire_projet(sds, p)) return {};
    Json j;
    j.ouvrir('{');
    j.a_la_ligne();
    j.champ("format", "takotakt-ds");
    // Celle du fichier : une fois relu, projet_t porte toujours la dernière.
    j.champ("version", sds[4] | sds[5] << 8);
    j.champ("fichier", fichier.c_str());
    j.a_la_ligne();
    j.champ("nom", p.nom);
    j.champ("tempo", p.tempo);
    j.champ("swing", p.swing);
    j.champ("tonique", p.tonique);
    j.champ("mode", p.mode);
    j.champ("nb_accords", p.nb_accords);
    j.champ("horloge", p.horloge);
    j.champ("envoi_horloge", p.envoi_horloge);
    j.champ("echo_temps", p.echo_temps);
    j.champ("echo_retour", p.echo_retour);
    j.champ("echo_niveau", p.echo_niveau);
    j.champ("volume", p.volume);
    j.champ("septiemes", p.septiemes);
    j.champ("solo", p.solo);
    j.a_la_ligne();
    j.nom("accords");
    accords(j, p.accords, p.nb_accords);
    j.a_la_ligne();
    j.nom("pistes");
    j.ouvrir('[');
    for (const piste_t& t : p.pistes) {
        j.a_la_ligne();
        j.ouvrir('{');
        j.nom("pas");
        pas(j, t.pas, t.longueur);
        j.a_la_ligne();
        j.champ("longueur", t.longueur);
        j.champ("canal", t.canal);
        j.champ("sortie", t.sortie);
        j.champ("octave", t.octave);
        j.champ("muet", t.muet);
        j.champ("mode", t.mode);
        j.champ("etendue", t.etendue);
        j.champ_liste("patch", t.patch.p, NB_PARAMS);
        j.fermer('}');
    }
    j.fermer(']');
    j.a_la_ligne();
    const batterie_t& b = p.batterie;
    j.nom("batterie");
    j.ouvrir('{');
    j.nom("pas");
    j.ouvrir('[');
    for (const auto& fut : b.pas) {
        j.a_la_ligne();
        pas(j, fut, b.longueur);
    }
    j.fermer(']');
    j.a_la_ligne();
    j.champ("longueur", b.longueur);
    j.champ("canal", b.canal);
    j.champ("sortie", b.sortie);
    j.champ("muet", b.muet);
    j.nom("son");
    j.ouvrir('[');
    for (const auto& fut : b.son) j.liste(fut, NB_SONS_FUT);
    j.fermer(']');
    j.champ_liste("echo", b.echo, NB_FUTS);
    j.champ_liste("modele", b.modele, NB_FUTS);
    j.champ("muets", b.muets);
    j.champ("volume", b.volume);
    j.champ("envoi", b.envoi);
    j.fermer('}');
    j.a_la_ligne();
    j.champ("nb_scenes", p.nb_scenes);
    j.champ("depart", p.depart);
    j.nom("scenes");
    j.ouvrir('[');
    for (int i = 0; i < p.nb_scenes; i++) {
        const scene_t& s = p.scenes[i];
        j.a_la_ligne();
        j.ouvrir('{');
        j.champ("nom", s.nom);
        j.champ("cycle", s.cycle);
        j.champ("jouent", s.jouent);
        j.champ("progression", s.progression);
        j.fermer('}');
    }
    j.fermer(']');
    // Les samples du Lab que nomme le projet (version 8), puis le sampler (version 9).
    j.a_la_ligne();
    noms(j, "samples", p.samples);
    j.a_la_ligne();
    j.nom("grains");
    j.ouvrir('[');
    for (const auto& nuage : p.grains) j.liste(nuage, GRAIN_OCTETS);
    j.fermer(']');
    j.a_la_ligne();
    j.nom("places");
    j.ouvrir('[');
    for (int t = 0; t < NB_PISTES; t++) j.liste(p.places[t], p.pistes[t].longueur);
    j.fermer(']');
    j.a_la_ligne();
    noms(j, "samples2", p.samples2);
    j.champ_liste("envers", p.envers, NB_PISTES);
    noms(j, "samples_futs", p.samples_futs);
    j.champ_liste("etouffe", p.etouffe, NB_FUTS);
    j.champ_liste("echo_grain", p.echo_grain, ECHO_GRAIN_OCTETS);
    // Les progressions B à H (version 11) ; une liste vide : elle n'est pas écrite.
    j.a_la_ligne();
    j.nom("progressions");
    j.ouvrir('[');
    for (int g = 1; g < NB_PROGRESSIONS; g++) accords(j, projet_accords(&p, g), *projet_nb_accords(&p, g));
    j.fermer(']');
    j.champ_liste("nb_progressions", p.nb_progressions, NB_PROGRESSIONS - 1);
    j.champ("scene", p.scene);
    j.a_la_ligne();
    j.nom("prereglages");
    j.ouvrir('[');
    for (const piste_t& t : p.pistes) {
        const char* n = prereglage_de(t.patch);
        if (n == nullptr) j.rien();
        else j.chaine(n);
    }
    j.fermer(']');
    // Le son d'usine le plus proche de chaque piste, et ce qui l'en sépare (0 : c'est lui).
    j.a_la_ligne();
    j.nom("proches");
    j.ouvrir('[');
    for (const piste_t& t : p.pistes) {
        const Proche proche = prereglage_proche(t.patch.p);
        char ecart[32];
        std::snprintf(ecart, sizeof ecart, "%.2f", proche.ecart);
        j.ouvrir('{');
        j.champ("nom", proche.nom);
        j.nom("ecart");
        j.brut(ecart);
        j.fermer('}');
    }
    j.fermer(']');
    // Les réglages de l'Atelier qui redonnent les mêmes sons : un .atelier partiel (importer_son).
    j.a_la_ligne();
    j.nom("atelier");
    j.brut(champ_atelier(p));
    // Les mêmes, pour une piste qui joue le sample qu'elle nomme : l'app choisit, selon que le fichier du Lab est là ou non.
    j.a_la_ligne();
    j.nom("avec_sample");
    j.brut(champ_avec_sample(p));
    j.texte += "\n}\n";
    return j.texte;
}

}  // namespace atelier::outils
