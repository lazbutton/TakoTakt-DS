// TakoTakt Atelier : ce que le séquenceur ajoute à celui de la DS (roulement, élan, décalage, glissé,
// verrous, divisions, tempo au dixième), les scènes, et ce qui doit rester vrai de tout morceau.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <set>
#include <string>
#include <tuple>
#include <vector>

#include "essai.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int ACCORDS = 0, ARPEGE = 2, MELODIE = 3;
constexpr std::int64_t PAS_120 = 6000;      // une double croche à 120 BPM et 48 kHz

// La Mélodie, comme dans un projet de l'app : elle joue la note de ses pas.
void melodie(seq::Morceau& m, int tranche = MELODIE) {
    regler(m, tranche, 0, id::motif_sens, 5);
    regler(m, tranche, 0, id::motif_suit, 0);
}
void pas(seq::Morceau& m, int i, int note = 60, int tranche = MELODIE) {
    regler(m, tranche, i, id::pas_actif, 1);
    regler(m, tranche, i, id::pas_note, note);
}

// Ce qui s'est passé, en clair : « 6000 +60 100 » une note, « 12000 −60 » sa fin, « 0 x2 100 » une
// frappe, « =…@… » un verrou, « ~… » rendu, « S1 » une scène, « . » l'arrêt.
std::string dire(const std::vector<Evt>& v, std::int64_t depuis = 0, bool scenes = false) {
    std::string s;
    char c[96];
    for (const Evt& x : v) {
        const auto t = static_cast<long long>(x.t - depuis);
        const Evenement& e = x.e;
        switch (e.sorte) {
            case Fait::NoteJouee: std::snprintf(c, sizeof c, "%lld +%d %g", t, e.note, e.valeur); break;
            case Fait::NoteRelachee: std::snprintf(c, sizeof c, "%lld -%d", t, e.note); break;
            case Fait::Frappe: std::snprintf(c, sizeof c, "%lld x%d %g", t, e.rang, e.valeur); break;
            case Fait::Reglage: std::snprintf(c, sizeof c, "%lld %s@%d=%g", t, reg::trouver(e.id)->id, e.rang, e.valeur); break;
            case Fait::ReglageRendu: std::snprintf(c, sizeof c, "%lld ~%s@%d", t, reg::trouver(e.id)->id, e.rang); break;
            case Fait::Scene:
                if (!scenes) continue;
                std::snprintf(c, sizeof c, "%lld S%d", t, e.rang);
                break;
            case Fait::Arret: std::snprintf(c, sizeof c, "%lld .", t); break;
            case Fait::Imprime: std::snprintf(c, sizeof c, "%lld #%d@%g", t, e.rang, e.valeur); break;
            case Fait::Clic: std::snprintf(c, sizeof c, "%lld t%d", t, e.rang); break;
            case Fait::Pas: std::snprintf(c, sizeof c, "%lld p%g", t, e.valeur); break;
        }
        s += (s.empty() ? "" : ", ") + std::string(c);
    }
    return s;
}

std::string jouer(Atelier& a, std::int64_t jusqua, std::uint32_t bloc = 512) {
    a.charger();
    a.s->lire(0);
    a.jusqua(jusqua, bloc);
    return dire(a.evts);
}

}  // namespace

ESSAI(sequence_le_roulement_et_l_elan) {
    Atelier a;
    melodie(*a.morceau);
    pas(*a.morceau, 0);
    regler(*a.morceau, MELODIE, 0, id::pas_roulement, 3);
    // Trois frappes dans le pas, la dernière jusqu'à la fin de la note.
    VERIFIER_TEXTE(jouer(a, 9000), "0 +60 100, 2000 -60, 2000 +60 100, 4000 -60, 4000 +60 100, 6000 -60");
    Atelier b;
    melodie(*b.morceau);
    pas(*b.morceau, 0);
    regler(*b.morceau, MELODIE, 0, id::pas_roulement, 3);
    regler(*b.morceau, MELODIE, 0, id::pas_duree, 2);
    regler(*b.morceau, MELODIE, 0, id::pas_elan, 20);       // la maquette : 60, 80, 100
    VERIFIER_TEXTE(jouer(b, 13000), "0 +60 60, 2000 -60, 2000 +60 80, 4000 -60, 4000 +60 100, 12000 -60");
    // En descendant ; et jamais moins de 1.
    Atelier c;
    const int caisse = 64;
    regler(*c.morceau, 4, caisse, id::frappe_actif, 1);
    regler(*c.morceau, 4, caisse, id::frappe_roulement, 4);
    regler(*c.morceau, 4, caisse, id::frappe_elan, -40);
    VERIFIER_TEXTE(jouer(c, 9000), "0 x1 100, 1500 x1 60, 3000 x1 20, 4500 x1 1");
    // Sous le swing, le roulement tient dans son pas : le deuxième, à 75 %, ne dure que la moitié.
    Atelier d;
    regler(*d.morceau, 255, 0, id::morceau_swing, 75);
    regler(*d.morceau, 4, 1, id::frappe_actif, 1);
    regler(*d.morceau, 4, 1, id::frappe_roulement, 2);
    VERIFIER_TEXTE(jouer(d, 13000), "9000 x0 100, 10500 x0 100");
}

ESSAI(sequence_le_decalage) {
    // 10 ms plus tôt, 10 ms plus tard : la note entière bouge, sa durée reste.
    Atelier a;
    melodie(*a.morceau);
    for (int i : {0, 1, 2}) pas(*a.morceau, i, 60 + i);
    regler(*a.morceau, MELODIE, 0, id::pas_decalage, -10);      // rien n'est plus tôt que le départ
    regler(*a.morceau, MELODIE, 1, id::pas_decalage, -10);
    regler(*a.morceau, MELODIE, 2, id::pas_decalage, 10);
    VERIFIER_TEXTE(jouer(a, 20000), "0 +60 100, 5520 -60, 5520 +61 100, 11520 -61, 12480 +62 100, 18480 -62");
    // Des pas de 31 ms (1/32 à 240), le deuxième tiré de 50 ms : il part avant le premier.
    for (std::uint32_t bloc : {1u, 32u, 4096u}) {
        Atelier b;
        regler(*b.morceau, 255, 0, id::morceau_tempo, 240);
        regler(*b.morceau, 4, 0, id::motif_division, 4);
        for (int i : {8, 9}) regler(*b.morceau, 4, i, id::frappe_actif, 1);
        regler(*b.morceau, 4, 9, id::frappe_decalage, -50);
        regler(*b.morceau, 4, 9, id::frappe_velocite, 50);
        VERIFIER_TEXTE(jouer(b, 20000, bloc), "11100 x0 50, 12000 x0 100");
    }
    // Avant la mesure où une scène le coupe, un pas de cette mesure se tait déjà.
    Atelier c;
    for (int i : {0, 8}) regler(*c.morceau, 4, i, id::frappe_actif, 1);
    regler(*c.morceau, 4, 0, id::frappe_decalage, -20);
    regler(*c.morceau, 255, 0, id::morceau_nb_scenes, 2);
    regler(*c.morceau, 255, 1, id::scene_batterie, 0);
    c.charger();
    c.s->lire(0);
    c.jusqua(48000, 512);
    c.s->lancer_scene(1);
    c.jusqua(200000, 512);
    VERIFIER_TEXTE(dire(c.evts), "0 x0 100, 48000 x0 100");
}

ESSAI(sequence_le_tempo_au_dixieme_ne_derive_pas) {
    // 124,3 BPM à 44,1 kHz : après mille mesures, chaque pas est à sa place, à l'échantillon.
    Atelier a(44100);
    regler(*a.morceau, 255, 0, id::morceau_tempo, 124.3);
    regler(*a.morceau, 4, 0, id::frappe_actif, 1);
    regler(*a.morceau, 4, 0, id::motif_longueur, 1);
    a.charger();
    a.s->lire(0);
    a.jusqua(static_cast<std::int64_t>(44100 * 60 / 124.3 * 4 * 1000), 4096);
    const std::vector<Evt>& v = a.evts;
    std::int64_t k = 0;
    double pire = 0;
    for (const Evt& e : v)
        if (e.e.sorte == Fait::Frappe) pire = std::max(pire, std::fabs(static_cast<double>(e.t) - static_cast<double>(k++) * 44100 * 60 / 124.3 / 4));
    VERIFIER(k == 16000);
    VERIFIER(pire < 1.001);
    if (au_banc)
        std::printf("    16 000 pas à 124,3 BPM : au plus %.3f échantillon d'écart\n", pire);
    // Et ce n'est ni 124, ni 125 : au bout de mille mesures, la DS serait à plus d'une mesure de là.
    VERIFIER(std::fabs(static_cast<double>(v.back().t) - 15999 * 44100.0 * 60 / 124 / 4) > 44100 * 4);
    VERIFIER_PROCHE(a.s->place().pas, 16000, 0.01);
    VERIFIER(a.s->place().tempo == 124.3);
}
SEQUENCE_AU_BANC(sequence_le_tempo_au_dixieme_ne_derive_pas)

ESSAI(sequence_changer_de_tempo_en_lecture) {
    // Au milieu d'une note : ce qui reste, sa fin comprise, suit le nouveau tempo.
    Atelier a;
    melodie(*a.morceau);
    pas(*a.morceau, 0);
    pas(*a.morceau, 2, 64);
    regler(*a.morceau, MELODIE, 0, id::pas_duree, 2);
    regler(*a.morceau, MELODIE, 2, id::pas_decalage, 5);
    a.charger();
    a.s->lire(0);
    a.jusqua(6000, 512);
    regler(a, 255, 0, id::morceau_tempo, 60);       // un pas passé, puis des pas deux fois plus longs
    VERIFIER_PROCHE(a.s->place().pas, 1, 1e-9);
    a.jusqua(40000, 512);
    VERIFIER_TEXTE(dire(a.evts), "0 +60 100, 18000 -60, 18240 +64 100, 30240 -64");
}

ESSAI(sequence_les_divisions_et_le_swing) {
    auto departs = [](int division, double swing_morceau, double swing_motif, std::int64_t jusqua) {
        Atelier a;
        regler(*a.morceau, 255, 0, id::morceau_swing, swing_morceau);
        regler(*a.morceau, 4, 0, id::motif_swing, swing_motif);
        regler(*a.morceau, 4, 0, id::motif_division, division);
        regler(*a.morceau, 4, 0, id::motif_longueur, 1);
        regler(*a.morceau, 4, 0, id::frappe_actif, 1);
        jouer(a, jusqua);
        std::string s;
        for (const Evt& e : a.evts)
            if (e.e.sorte == Fait::Frappe) s += (s.empty() ? "" : " ") + std::to_string(e.t);
        return s;
    };
    // Une noire vaut 24 000 échantillons.
    VERIFIER_TEXTE(departs(0, 50, 50, 50000), "0 24000 48000");
    VERIFIER_TEXTE(departs(1, 50, 50, 30000), "0 12000 24000");
    VERIFIER_TEXTE(departs(2, 50, 50, 30000), "0 8000 16000 24000");
    VERIFIER_TEXTE(departs(3, 50, 50, 20000), "0 6000 12000 18000");
    VERIFIER_TEXTE(departs(4, 50, 50, 10000), "0 3000 6000 9000");
    // Le swing du morceau déplace les doubles croches : les croches restent, les triples suivent.
    VERIFIER_TEXTE(departs(3, 60, 50, 20000), "0 7200 12000 19200");
    VERIFIER_TEXTE(departs(1, 60, 50, 30000), "0 12000 24000");
    VERIFIER_TEXTE(departs(4, 60, 50, 13000), "0 3600 7200 9600 12000");
    // Celui du motif le remplace, pour les paires de ses pas ; les triolets restent droits.
    VERIFIER_TEXTE(departs(3, 60, 75, 20000), "0 9000 12000");
    VERIFIER_TEXTE(departs(1, 60, 66, 40000), "0 15840 24000 39840");
    VERIFIER_TEXTE(departs(2, 60, 66, 30000), "0 8000 16000 24000");
}

ESSAI(sequence_ce_que_joue_un_motif) {
    // Un accord de Do, puis ce que chaque sens en fait. L'octave 0 est celle de C3 = 60.
    auto notes = [](int sens, int suit, int octaves, int octave, int transposition) {
        Atelier a;
        seq::Morceau& m = *a.morceau;
        regler(m, ARPEGE, 0, id::motif_sens, sens);
        regler(m, ARPEGE, 0, id::motif_suit, suit);
        regler(m, ARPEGE, 0, id::motif_octaves, octaves);
        regler(m, ARPEGE, 0, id::motif_octave, octave);
        regler(m, ARPEGE, 0, id::motif_transposition, transposition);
        for (int i = 0; i < 6; i++) {
            pas(m, i, 50, ARPEGE);
            regler(m, ARPEGE, i, id::pas_degre, i);
        }
        jouer(a, 6 * PAS_120);
        std::string s;
        for (const Evt& e : a.evts)
            if (e.e.sorte == Fait::NoteJouee) s += (s.empty() ? "" : " ") + std::to_string(e.e.note);
        return s;
    };
    VERIFIER_TEXTE(notes(0, 1, 2, 0, 0), "60 64 67 72 76 79");
    VERIFIER_TEXTE(notes(1, 1, 1, 0, 0), "67 64 60 67 64 60");
    VERIFIER_TEXTE(notes(2, 1, 1, 1, 2), "74 78 81 78 74 78");
    VERIFIER_TEXTE(notes(0, 1, 4, -1, 0), "48 52 55 60 64 67");
    VERIFIER_TEXTE(notes(4, 1, 1, 0, 0).substr(0, 17), "60 64 67 60 64 67");
    // Joué : le degré dans l'accord (R 3 5 7 8 5b), ou la note du pas.
    VERIFIER_TEXTE(notes(5, 1, 1, 0, 1), "37 41 44 49 49 32");
    VERIFIER_TEXTE(notes(5, 0, 1, 1, 0), "62 62 62 62 62 62");
    // Sans accords à suivre, la note du pas tient lieu d'accord.
    VERIFIER_TEXTE(notes(0, 0, 3, 0, 0), "50 62 74 50 62 74");
    VERIFIER_TEXTE(notes(4, 0, 1, 0, 0), "50 50 50 50 50 50");
}

ESSAI(sequence_l_egrenage_en_millisecondes) {
    // 5 ms entre les notes, et toutes finissent ensemble, au pas.
    Atelier a;
    regler(*a.morceau, ACCORDS, 0, id::motif_sens, 4);
    regler(*a.morceau, ACCORDS, 0, id::motif_egrenage, 5);
    regler(*a.morceau, ACCORDS, 0, id::pas_actif, 1);
    VERIFIER_TEXTE(jouer(a, 7000), "0 +60 100, 240 +64 100, 480 +67 100, 6000 -60, 6000 -64, 6000 -67");
    // Plus long que la note : une impulsion au moins, et rien ne reste tenu.
    Atelier b;
    regler(*b.morceau, ACCORDS, 0, id::motif_sens, 4);
    regler(*b.morceau, ACCORDS, 0, id::motif_egrenage, 130);
    regler(*b.morceau, ACCORDS, 0, id::pas_actif, 1);
    VERIFIER_TEXTE(jouer(b, 20000), "0 +60 100, 6000 -60, 6240 +64 100, 7240 -64, 12480 +67 100, 13480 -67");
    // Un nombre entier d'impulsions (125 ms : six), comme en dit l'import : comme la DS. La deuxième
    // note n'a plus de durée, la troisième en aurait une négative : chacune en prend une d'une
    // impulsion (avant sa correction, la DS tenait la troisième jusqu'à ce qu'on la rejoue). La fin
    // passe avant le départ.
    Atelier c;
    regler(*c.morceau, ACCORDS, 0, id::motif_sens, 4);
    regler(*c.morceau, ACCORDS, 0, id::motif_egrenage, 125);
    regler(*c.morceau, ACCORDS, 0, id::pas_actif, 1);
    VERIFIER_TEXTE(jouer(c, 109000), "0 +60 100, 6000 -60, 6000 +64 100, 7000 -64, 12000 +67 100, 13000 -67, "
                                     "96000 +60 100, 102000 -60, 102000 +64 100, 103000 -64, 108000 +67 100");
}

ESSAI(sequence_la_note_qui_glisse) {
    // La note d'avant tient jusqu'à celle qui glisse d'elle, et finit juste après son départ.
    Atelier a;
    melodie(*a.morceau);
    for (int i : {0, 1, 2}) pas(*a.morceau, i, 60 + 2 * i);
    regler(*a.morceau, MELODIE, 1, id::pas_glisse, 1);
    VERIFIER_TEXTE(jouer(a, 19000), "0 +60 100, 6000 +62 100, 6000 -60, 12000 -62, 12000 +64 100, 18000 -64");
    // Elle l'attend aussi quand elle vient plus tard ; la même note se prolonge sans repartir.
    Atelier b;
    melodie(*b.morceau);
    pas(*b.morceau, 0, 60);
    pas(*b.morceau, 1, 62);
    pas(*b.morceau, 2, 62);
    for (int i : {1, 2}) regler(*b.morceau, MELODIE, i, id::pas_glisse, 1);
    regler(*b.morceau, MELODIE, 1, id::pas_decalage, 10);
    VERIFIER_TEXTE(jouer(b, 19000), "0 +60 100, 6480 +62 100, 6480 -60, 18000 -62");
    // Une note plus longue que son pas : elle finit au glissé.
    Atelier c;
    melodie(*c.morceau);
    pas(*c.morceau, 0, 60);
    regler(*c.morceau, MELODIE, 0, id::pas_duree, 8);
    pas(*c.morceau, 2, 62);
    regler(*c.morceau, MELODIE, 2, id::pas_glisse, 1);
    VERIFIER_TEXTE(jouer(c, 19000), "0 +60 100, 12000 +62 100, 12000 -60, 18000 -62");
    // Le glissé qui ne sort pas (sa chance) ne retient rien.
    Atelier d;
    melodie(*d.morceau);
    pas(*d.morceau, 0, 60);
    pas(*d.morceau, 1, 62);
    regler(*d.morceau, MELODIE, 1, id::pas_glisse, 1);
    regler(*d.morceau, MELODIE, 1, id::pas_chance, 0);
    VERIFIER_TEXTE(jouer(d, 19000), "0 +60 100, 6000 -60");
}

// Ce qui part lié à la note d'avant le dit : une note par note de l'accord, et seulement s'il y a de quoi
// glisser. L'instant exact se retrouve dans « fraction ».
ESSAI(sequence_une_note_dit_qu_elle_glisse) {
    Atelier a;
    regler(*a.morceau, 255, 0, id::morceau_tempo, 124);
    regler(*a.morceau, 0, 0, id::motif_sens, static_cast<double>(seq::Sens::accord));
    for (int i : {0, 1, 2}) regler(*a.morceau, 0, i, id::pas_actif, 1);
    for (int i : {0, 2}) regler(*a.morceau, 0, i, id::pas_glisse, 1);
    // Deux accords d'un temps, le second à la double croche 4 : ici, le même accord trois fois. On change
    // la note par la transposition du second pas, en jouant.
    a.charger();
    a.s->lire(0);
    const double pas = 48000 * 60 / 124.0 / 4;
    a.jusqua(static_cast<std::int64_t>(2 * pas) - 100, 64);
    regler(a, 0, 0, id::motif_transposition, 2);
    a.jusqua(static_cast<std::int64_t>(3 * pas), 64);
    int liees = 0, simples = 0;
    double pire = 0;
    for (const Evt& e : a.evts) {
        if (e.e.sorte != Fait::NoteJouee) continue;
        (e.e.glisse != 0 ? liees : simples)++;
        // La première n'a rien d'où glisser ; celles du troisième pas, si.
        VERIFIER((e.e.glisse != 0) == (e.t > static_cast<std::int64_t>(1.5 * pas)));
        const double exact = static_cast<double>(e.t) - e.e.fraction;
        pire = std::max(pire, std::fabs(exact - std::round(exact / pas) * pas));
    }
    VERIFIER(simples == 6 && liees == 3);
    VERIFIER(pire < 1e-6);
}

ESSAI(sequence_les_verrous) {
    const std::uint16_t coupure = id::filtre1_coupure, reso = id::filtre1_reso, gain = id::saturation_gain;
    Atelier a;
    seq::Morceau& m = *a.morceau;
    melodie(m);
    for (int i : {0, 1, 3}) pas(m, i);
    VERIFIER(m.verrouiller(MELODIE, 0, 0, coupure, 500) && m.verrouiller(MELODIE, 0, 2, gain, 12));
    VERIFIER(m.verrouiller(MELODIE, 1, 0, coupure, 500) && m.verrouiller(MELODIE, 1, 0, reso, 40));
    VERIFIER(m.verrouiller(MELODIE, 5, 0, reso, 60));       // un pas sans note
    // Avant la note, au même instant. Le verrou tient jusqu'au prochain pas de la piste qui fait quelque
    // chose ; repris à la même valeur, il ne se redit pas ; rien ne change au pas 2, vide.
    VERIFIER_TEXTE(jouer(a, 40000),
                   "0 filtre1.coupure@0=500, 0 saturation.gain@2=12, 0 +60 100, 6000 -60, 6000 ~saturation.gain@2, 6000 filtre1.reso@0=40, "
                   "6000 +60 100, 12000 -60, 18000 ~filtre1.coupure@0, 18000 ~filtre1.reso@0, 18000 +60 100, 24000 -60, 30000 filtre1.reso@0=60");
    // L'arrêt rend tout.
    a.evts.clear();
    a.s->arreter();
    a.rendre(512);
    VERIFIER_TEXTE(dire(a.evts, 40000), "0 ~filtre1.reso@0, 0 .");
    // Changé, puis relâché pendant qu'il tient : il vaut au tour suivant, et se rend tout de suite.
    a.evts.clear();
    a.s->lire(0);
    a.t = 0;
    a.jusqua(100, 100);
    VERIFIER(a.s->verrouiller(MELODIE, 0, 0, coupure, 900));
    VERIFIER(a.s->deverrouiller(MELODIE, 0, 2, gain));
    a.jusqua(200, 100);
    VERIFIER_TEXTE(dire(a.evts), "0 filtre1.coupure@0=500, 0 saturation.gain@2=12, 0 +60 100, 100 ~saturation.gain@2");

    // Une chance qui ne sort pas, une piste coupée : leurs verrous non plus.
    Atelier b;
    melodie(*b.morceau);
    pas(*b.morceau, 0);
    regler(*b.morceau, MELODIE, 0, id::pas_chance, 0);
    b.morceau->verrouiller(MELODIE, 0, 0, coupure, 500);
    pas(*b.morceau, 0, 60, ARPEGE);
    b.morceau->verrouiller(ARPEGE, 0, 0, coupure, 500);
    regler(*b.morceau, ARPEGE, 0, id::tranche_muet, 1);
    VERIFIER_TEXTE(jouer(b, 40000), "");

    // La batterie : un fût garde les verrous de son propre son jusqu'à sa frappe suivante ; ce que tous les
    // fûts partagent n'est à lui que le temps de son pas.
    Atelier c;
    for (int k : {0, 4, 64 + 2}) regler(*c.morceau, 4, k, id::frappe_actif, 1);
    VERIFIER(c.morceau->verrouiller(4, 0, 0, id::fut_corps_accord, 30) && c.morceau->verrouiller(4, 0, 0, gain, 20));
    VERIFIER_TEXTE(jouer(c, 30000),
                   "0 fut_corps.accord@0=30, 0 saturation.gain@0=20, 0 x0 100, 6000 ~saturation.gain@0, 12000 x1 100, "
                   "24000 ~fut_corps.accord@0, 24000 x0 100");
}

// « Pour tout réglage qui se verrouille » : chacun, à chaque piste et chaque rang où il vit.
ESSAI(sequence_tout_ce_qui_se_verrouille) {
    int combien = 0;
    for (int tranche : {MELODIE, seq::BATTERIE}) {
        Atelier a;
        melodie(*a.morceau);
        const bool batterie = tranche == seq::BATTERIE;
        for (int i : {0, 1}) regler(*a.morceau, tranche, i, batterie ? id::frappe_actif : id::pas_actif, 1);
        std::set<std::tuple<int, int, double>> attendus;
        for (const reg::Reglage& r : reg::REGLAGES)
            for (std::uint16_t rang = 0; rang < 8 && r.se_verrouille && reg::adresse_valide(r, static_cast<std::uint8_t>(tranche), rang); rang++) {
                if (r.portee == reg::Portee::effet && rang != r.code % 8) continue;
                if (!seq::Morceau::a_lui(r, batterie)) {
                    VERIFIER(!a.morceau->verrouiller(static_cast<std::uint8_t>(tranche), 0, rang, r.code, r.max));     // celui d'un fût, pour un pas
                    continue;
                }
                const double v = reg::borner(r, r.min + (r.max - r.min) / 3);
                VERIFIER(a.morceau->verrouiller(static_cast<std::uint8_t>(tranche), 0, rang, r.code, v));
                attendus.insert({r.code, rang, v});
                combien++;
            }
        a.place.resize(8192);
        jouer(a, 7000);
        std::set<std::tuple<int, int, double>> poses, rendus;
        for (const Evt& e : a.evts) {
            if (e.e.sorte == Fait::Reglage && e.t == 0 && e.e.tranche == tranche) poses.insert({e.e.id, e.e.rang, e.e.valeur});
            if (e.e.sorte == Fait::ReglageRendu && e.t == PAS_120) rendus.insert({e.e.id, e.e.rang, 0});
        }
        VERIFIER(poses == attendus && rendus.size() == attendus.size() && a.s->oublies() == 0);
    }
    if (au_banc)
        std::printf("    %d réglages verrouillés et rendus\n", combien);
    VERIFIER(combien > 200);
}
SEQUENCE_AU_BANC(sequence_tout_ce_qui_se_verrouille)

ESSAI(sequence_les_scenes) {
    // Une frappe par mesure (96 000 échantillons) ; quatre scènes, la deuxième sans batterie.
    auto preparer = [](Atelier& a, int depart) {
        seq::Morceau& m = *a.morceau;
        regler(m, 4, 0, id::frappe_actif, 1);
        regler(m, 255, 0, id::morceau_nb_scenes, 3);
        regler(m, 255, 0, id::morceau_depart, depart);
        regler(m, 255, 0, id::scene_cycle, 3);
        regler(m, 255, 1, id::scene_cycle, 2);
        regler(m, 255, 1, id::scene_batterie, 0);
        a.charger();
        a.s->lire(0);
    };
    constexpr std::int64_t MESURE = 96000;
    auto lancer = [&](int depart, std::int64_t quand, std::uint32_t bloc) {
        Atelier a;
        preparer(a, depart);
        a.jusqua(quand, bloc);
        a.s->lancer_scene(1);
        VERIFIER(a.s->place().scene == 0 && a.s->place().scene_suivante == 1);
        a.jusqua(9 * MESURE, bloc);
        std::string s;
        for (const Evt& e : a.evts)
            if (e.e.sorte == Fait::Scene) s += (s.empty() ? "" : " ") + std::string("S") + std::to_string(e.e.rang) + "/" + std::to_string(e.t / MESURE);
        VERIFIER(a.s->place().scene == 1 && a.s->place().scene_suivante == -1);
        // La batterie se tait dès le premier temps de la scène, compris.
        const auto frappes = std::count_if(a.evts.begin(), a.evts.end(), [](const Evt& e) { return e.e.sorte == Fait::Frappe; });
        return s + ", " + std::to_string(frappes);
    };
    VERIFIER_TEXTE(lancer(0, MESURE / 2, 512), "S0/0 S1/1, 1");            // la mesure suivante
    VERIFIER_TEXTE(lancer(0, 2 * MESURE, 512), "S0/0 S1/2, 2");            // demandée juste avant : celle-ci
    VERIFIER_TEXTE(lancer(1, MESURE / 2, 512), "S0/0 S1/4, 4");            // aux quatre mesures
    VERIFIER_TEXTE(lancer(3, MESURE / 2, 512), "S0/0 S1/8, 8");            // aux huit, plus long que son cycle
    VERIFIER_TEXTE(lancer(2, MESURE / 2, 512), "S0/0 S1/3, 3");            // à la fin du cycle (3)
    VERIFIER_TEXTE(lancer(2, 3 * MESURE + 10, 4096), "S0/0 S1/6, 6");
    // Redemandée, elle s'annule ; une autre la remplace ; celle qui n'existe pas ne fait rien.
    Atelier a;
    preparer(a, 0);
    a.jusqua(1000, 512);
    a.s->lancer_scene(1);
    a.s->lancer_scene(1);
    VERIFIER(a.s->place().scene_suivante == -1);
    a.s->lancer_scene(1);
    a.s->lancer_scene(2);
    a.s->lancer_scene(3);
    VERIFIER(a.s->place().scene_suivante == 2);
    a.jusqua(MESURE * 5 / 2, 512);
    VERIFIER(a.s->place().scene == 2 && a.s->place().mesure_scene == 1);
    // À l'arrêt, celle qui attend ne part pas ; une autre part tout de suite. Le départ la garde.
    a.s->lancer_scene(0);
    a.s->arreter();
    VERIFIER(a.s->place().scene == 2 && a.s->place().scene_suivante == -1 && !a.s->place().lecture);
    a.s->lancer_scene(1);
    a.evts.clear();
    a.rendre(64);
    a.s->lire(2);
    VERIFIER(a.s->place().pas == 32);
    a.rendre(64);
    VERIFIER_TEXTE(dire(a.evts, a.t - 128, true), "0 ., 0 S1, 64 S1");
    VERIFIER((a.s->jouent() >> seq::BATTERIE & 1) == 0);
    // Une piste rétablie à la main dans une scène qui la coupe joue.
    regler(a, 4, 0, id::tranche_muet, 0);
    VERIFIER((a.s->jouent() >> seq::BATTERIE & 1) == 1);
}

ESSAI(sequence_couper_et_ecouter_seule) {
    // Toutes les voies à chaque temps ; ce qui se tait et ce qui joue.
    auto qui = [](auto&& regle) {
        Atelier a;
        for (int t = 0; t < 4; t++) {
            melodie(*a.morceau, t);
            pas(*a.morceau, 0, 60, t);
        }
        for (int f = 0; f < seq::FUTS; f++) regler(*a.morceau, 4, f * 64, id::frappe_actif, 1);
        a.charger();
        regle(a);
        a.s->lire(0);
        a.rendre(100);
        std::string s;
        for (const Evt& e : a.evts) {
            if (e.e.sorte == Fait::NoteJouee) s += std::to_string(e.e.tranche);
            if (e.e.sorte == Fait::Frappe) s += static_cast<char>('a' + e.e.rang);
        }
        return s;
    };
    VERIFIER_TEXTE(qui([](Atelier&) {}), "0123abcdefgh");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 1, 0, id::tranche_muet, 1); regler(a, 4, 7, id::fut_jeu_muet, 1); }), "023abcdefg");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 4, 0, id::tranche_muet, 1); }), "0123");
    // L'écoute seule l'emporte sur la coupure, comme sur la DS ; à plusieurs, chacune s'entend.
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 1, 0, id::tranche_muet, 1); regler(a, 1, 0, id::tranche_solo, 1); regler(a, 3, 0, id::tranche_solo, 1); }), "13");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 4, 0, id::tranche_solo, 1); regler(a, 4, 2, id::fut_jeu_muet, 1); }), "abdefgh");
    VERIFIER_TEXTE(qui([](Atelier& a) { a.s->ecouter_seule(CIBLE_FUT + 3, true); regler(a, 4, 3, id::fut_jeu_muet, 1); }), "d");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 2, 0, id::tranche_solo, 1); regler(a, 2, 0, id::tranche_solo, 0); }), "0123abcdefgh");
    // Un fût de même : il l'emporte sur son muet, sur celui de la batterie, et sur l'écoute seule de la batterie.
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 4, 3, id::fut_jeu_solo, 1); regler(a, 4, 3, id::fut_jeu_muet, 1); regler(a, 4, 0, id::tranche_muet, 1); }), "d");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 4, 0, id::fut_jeu_solo, 1); regler(a, 4, 7, id::fut_jeu_solo, 1); regler(a, 4, 0, id::tranche_solo, 1); }), "ah");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 1, 0, id::tranche_solo, 1); regler(a, 4, 0, id::fut_jeu_solo, 1); }), "1a");
    VERIFIER_TEXTE(qui([](Atelier& a) { regler(a, 4, 0, id::fut_jeu_solo, 1); regler(a, 4, 0, id::fut_jeu_solo, 0); }), "0123abcdefgh");
    // À la mesure, à l'arrêt : tout de suite.
    VERIFIER_TEXTE(qui([](Atelier& a) { a.s->basculer_a_la_mesure(0); a.s->basculer_a_la_mesure(99); }), "123abcdefgh");
}

// « Changer un pas pendant la lecture s'entend au tour suivant » : sans rejouer, ni perdre une note.
ESSAI(sequence_changer_un_pas_en_lecture) {
    Atelier a;
    melodie(*a.morceau);
    regler(*a.morceau, MELODIE, 0, id::motif_longueur, 4);
    for (int i : {0, 1}) pas(*a.morceau, i, 60 + i);
    a.charger();
    a.s->lire(0);
    a.jusqua(8000, 512);
    regler(a, MELODIE, 1, id::pas_note, 72);        // il sonne : sa fin reste la sienne
    regler(a, MELODIE, 0, id::pas_actif, 0);        // passé : au tour suivant
    regler(a, MELODIE, 2, id::pas_actif, 1);        // à venir : dans ce tour
    a.jusqua(40000, 512);
    VERIFIER_TEXTE(dire(a.evts), "0 +60 100, 6000 -60, 6000 +61 100, 12000 -61, 12000 +60 100, 18000 -60, 30000 +72 100, 36000 -72, 36000 +60 100");
    // Le pas d'un motif change de durée : la grille repart de la place où l'on est.
    Atelier b;
    regler(*b.morceau, 4, 0, id::frappe_actif, 1);
    regler(*b.morceau, 4, 0, id::motif_longueur, 1);
    b.charger();
    b.s->lire(0);
    b.jusqua(13000, 512);
    regler(b, 4, 0, id::motif_division, 1);
    b.jusqua(37000, 512);
    regler(b, 4, 0, id::motif_division, 4);
    b.jusqua(43000, 512);
    VERIFIER_TEXTE(dire(b.evts), "0 x0 100, 6000 x0 100, 12000 x0 100, 24000 x0 100, 36000 x0 100, 39000 x0 100, 42000 x0 100");
}
