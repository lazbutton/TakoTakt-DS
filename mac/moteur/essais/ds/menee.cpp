// TakoTakt Atelier : la console DS menée par le séquenceur Atelier. Ce qu'elle rend est ce qu'elle rend
// seule, avec son propre séquenceur : échantillon pour échantillon.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <vector>

#include "ds/outils_ds.h"
#include "ds/partition.h"
#include "noyau/bloc.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
using ds::ConsoleDS;

namespace {

std::vector<std::uint8_t> en_sds(const projet_t& p) {
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    return {o, o + sizeof p};
}

// Les chances tranchées : tout sort, ou rien (le hasard des deux séquenceurs n'est pas le même).
projet_t sans_chances(projet_t p, bool sortent) {
    auto pas = [sortent](pas_t& s) {
        if (s.prob < 100) s.prob = sortent && s.prob > 0 ? 100 : 0;
    };
    for (piste_t& t : p.pistes)
        for (pas_t& s : t.pas) pas(s);
    for (auto& f : p.batterie.pas)
        for (pas_t& s : f) pas(s);
    return p;
}

std::vector<std::int16_t> par_elle_meme(const projet_t& p, std::size_t lue, std::size_t apres) {
    ConsoleDS c;
    c.charger(en_sds(p));
    c.lire(0);
    std::vector<std::int16_t> s = blocs(c, lue);
    c.arreter();
    const std::vector<std::int16_t> fin = blocs(c, apres);
    s.insert(s.end(), fin.begin(), fin.end());
    return s;
}

// Le tempo que la DS joue vraiment : elle coupe la durée d'une impulsion à 1/65536 de trame (seq_appliquer).
// 124 BPM y sont 124,000002 : une trame d'avance toutes les deux minutes environ.
double tempo_de_la_ds(int tempo) {
    const auto impulsion = static_cast<std::uint64_t>(ds::HORLOGE_DS) * 60 * (65536 / ds::DIVISEUR_DS) / static_cast<std::uint64_t>(tempo * PPQN);
    return static_cast<double>(ds::HORLOGE_DS) * 60 * (65536 / ds::DIVISEUR_DS) / (static_cast<double>(impulsion) * PPQN);
}

// Ce qui diffère entre deux sons, en dB par rapport au premier.
double reste_db(const std::vector<std::int16_t>& a, const std::vector<std::int16_t>& b) {
    double reste = 0, tout = 0;
    for (std::size_t i = 0; i < std::min(a.size(), b.size()); i++) {
        reste += std::pow(static_cast<double>(a[i]) - b[i], 2);
        tout += std::pow(static_cast<double>(a[i]), 2);
    }
    return reste > 0 ? 10 * std::log10(reste / tout) : -400;
}

// Le même, le séquenceur Atelier à la fréquence de la carte, par tours de 64 trames ; la console va aussi
// loin que ce qu'elle connaît.
std::vector<std::int16_t> par_l_atelier(const projet_t& p, std::size_t lue, std::size_t apres, double frequence, bool tempo_de_ds = true) {
    ConsoleDS c;
    c.charger(en_sds(p));
    c.menee(true);
    c.tempo(p.tempo);
    ds::Partition partition;
    partition.repartir(frequence, 0);
    partition.projet(7);
    essais::Atelier a(frequence);
    seq::remplir_depuis_ds(p, *a.morceau);
    if (tempo_de_ds) a.morceau->tempo = tempo_de_la_ds(p.tempo);
    a.charger();
    a.s->dire_les_pas(true);        // comme le moteur, dès qu'une piste est à la console
    a.s->lire(0);
    // Ce qui vient d'un autre projet ne se joue pas.
    Evenement intrus;
    intrus.sorte = Fait::NoteJouee;
    intrus.note = 60;
    intrus.valeur = 127;
    partition.ajouter(0, 6, intrus);
    const auto arret = static_cast<std::int64_t>(std::ceil(static_cast<double>(lue * ds::BLOC_DS) * frequence / ds::FREQUENCE_DS));
    std::vector<std::int16_t> s((lue + apres) * 2 * ds::BLOC_DS);
    std::size_t dits = 0;
    for (std::size_t b = 0; b < lue + apres;) {
        if (partition.prete()) {
            partition.jouer_bloc(c);
            c.rendre(&s[b++ * 2 * ds::BLOC_DS]);
            continue;
        }
        if (a.t < arret && a.t + TOUR > arret) {
            a.rendre(static_cast<std::uint32_t>(arret - a.t));
            a.s->arreter();
        }
        a.rendre(TOUR);
        for (; dits < a.evts.size(); dits++) {
            Evenement e = a.evts[dits].e;
            if (e.sorte == Fait::Arret) e.tranche = 255;
            partition.ajouter(static_cast<std::uint64_t>(a.evts[dits].t), 7, e);
        }
        partition.connue_jusqu_a(static_cast<std::uint64_t>(a.t));
    }
    return s;
}

}  // namespace

namespace {

void la_demo() {
    projet_t p;
    projet_defaut(&p);
    const std::size_t lue = blocs_de(17, p.tempo), apres = blocs_de(3, p.tempo);
    for (bool sortent : {false, true}) {
        const projet_t q = sans_chances(p, sortent);
        const std::vector<std::int16_t> seule = par_elle_meme(q, lue, apres);
        VERIFIER(!muet(seule));
        for (double f : {44100.0, 48000.0, 96000.0}) {
            const long ecart = premier_ecart(seule, par_l_atelier(q, lue, apres, f));
            if (ecart != -1) std::printf("    à %g Hz : la trame %ld diffère (bloc %ld)\n", f, ecart, ecart / 32);
            VERIFIER(ecart == -1);
        }
        // Au tempo nominal, celui de l'app : une frappe de temps en temps tombe une trame plus tard.
        const double reste = reste_db(seule, par_l_atelier(q, lue, apres, 48000, false));
        if (au_banc) std::printf("    la démo, 17 mesures, au tempo nominal : %.1f dB de différence\n", reste);
        VERIFIER(reste < -40);
    }
}

// « des_progressions » : la première scène joue les accords de la sienne, qui commence avec elle.
void des_projets_au_hasard(bool des_progressions = false) {
    int memes = 0, tous = 0;
    double pire = -400;
    for (std::uint32_t g = 1; g <= 24; g++) {
        projet_t p = projet_au_hasard(g);
        // Des sons différents d'une piste à l'autre, et l'arpège au hasard ramené à un sens : lui ne se compare pas.
        for (int t = 0; t < NB_PISTES; t++) p.pistes[t].patch = PREREGLAGES[(g * 7 + static_cast<std::uint32_t>(t) * 5) % static_cast<std::uint32_t>(NB_PREREGLAGES)].patch;
        if (p.pistes[PISTE_ARPEGE].mode == ARP_HASARD) p.pistes[PISTE_ARPEGE].mode = ARP_HAUT;
        if (des_progressions) {
            const int la = 1 + static_cast<int>(g) % (NB_PROGRESSIONS - 1);
            for (int i = 0; i < NB_ACCORDS; i++) projet_accords(&p, la)[i] = p.accords[NB_ACCORDS - 1 - i];
            *projet_nb_accords(&p, la) = static_cast<std::uint8_t>(1 + g % NB_ACCORDS);
            p.scenes[0].progression = static_cast<std::uint8_t>(la);
        }
        p = sans_chances(p, true);
        const std::size_t lue = blocs_de(4, p.tempo);
        const std::vector<std::int16_t> seule = par_elle_meme(p, lue, 200), menee = par_l_atelier(p, lue, 200, 48000);
        tous++;
        const long ecart = premier_ecart(seule, menee);
        memes += ecart == -1 ? 1 : 0;
        pire = std::max(pire, reste_db(seule, par_l_atelier(p, lue, 200, 48000, false)));
        if (au_banc && ecart != -1) std::printf("    projet %u (swing %d) : la trame %ld diffère\n", g, p.swing, ecart);
    }
    if (au_banc) std::printf("    %d projets sur %d au bit près ; au tempo nominal, le plus loin : %.1f dB\n", memes, tous, pire);
    VERIFIER(memes == tous);
}

}  // namespace

// Les instruments dont un LFO est calé sur le tempo : le séquenceur Atelier dit à la console où tombent les pas.
void les_lfo_cales() {
    for (int swing : {SWING_DROIT, SWING_MAX}) {
        projet_t p;
        projet_defaut(&p);
        p.swing = static_cast<std::uint8_t>(swing);
        p = sans_chances(p, true);
        for (int i = 0; i < NB_PREREGLAGES; i++) {
            if (PREREGLAGES[i].patch.p[P_LFO_TEMPO] == 0 || PREREGLAGES[i].patch.p[P_LFO_DEPART] != 0) continue;
            p.pistes[PISTE_ACCORDS].patch = PREREGLAGES[i].patch;
            const std::size_t lue = blocs_de(4, p.tempo);
            const long ecart = premier_ecart(par_elle_meme(p, lue, 200), par_l_atelier(p, lue, 200, 48000));
            if (ecart != -1) std::printf("    %s, swing %d : la trame %ld diffère\n", PREREGLAGES[i].nom, swing, ecart);
            VERIFIER(ecart == -1);
        }
    }
}

// La promesse de la fiche.
ESSAI(ds_menee_la_demo_est_la_sienne) { la_demo(); }
ESSAI(ds_menee_des_projets_au_hasard) { des_projets_au_hasard(); }
ESSAI(ds_menee_des_progressions) { des_projets_au_hasard(true); }
ESSAI(ds_menee_les_lfo_cales) { les_lfo_cales(); }
BANC(ds_menee_mesures) {
    au_banc = true;
    la_demo();
    des_projets_au_hasard();
    au_banc = false;
}
