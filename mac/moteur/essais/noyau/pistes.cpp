// TakoTakt Atelier : les trois pistes de plus au moteur (S102). Le même son que les quatre premières, au bit près ; la
// pompe et le suiveur les entendent ; elles tombent avec les autres ; et huit pistes pleines rendent la même chose quel que
// soit le nombre de fils.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr std::array<int, 3> DE_PLUS = {8, 9, 10};

// Les choix de pompe.source et de suiveur.source : ceux d'une piste de plus viennent après les fûts.
double source_de(int tranche) { return cible_de_piste(tranche); }

}  // namespace

ESSAI(pistes_de_plus_sonnent_comme_les_autres) {
    // Tout ce qu'a une piste : ses réglages, un fil, une macro, un effet, le fader, le pano, ses envois et leurs retours.
    // Les modules d'exemple ne tirent rien au hasard : d'une piste à l'autre, le même son au bit près.
    std::uint64_t reference = 0;
    for (const int t : LES_PISTES) {
        if (!est_instrument(t)) continue;
        Etabli e({48000, 0, true, 1});
        e.regler(t, "melange.osc1", 30);
        e.regler(t, "filtre1.coupure", 900);
        e.regler(t, "macro.valeur", 60, 2);
        e.regler(t, "tranche.volume", -7);
        e.regler(t, "tranche.pano", -35);
        e.regler(t, "tranche.envoi_echo", 40);
        e.regler(t, "tranche.envoi_reverbe", 25);
        e.fil(t, 0, reg::source::macro3, "filtre1.coupure", 30);
        e.fil(t, 1, reg::source::env_mod, "osc1.fin", 8);
        VERIFIER(e.effet(t, 1, "limiteur") && e.effet(RETOUR_ECHO, 0, "fx_filtre"));
        for (const int n : {57, 61, 64}) e.note(t, n, 90);
        Son s = e.rendre(0.3);
        e.moteur().molette(static_cast<std::uint8_t>(t), reg::molette::hauteur, 0.7);
        for (const int n : {57, 64}) e.relacher(t, n);
        const Son suite = e.rendre(0.3);
        s.g.insert(s.g.end(), suite.g.begin(), suite.g.end());
        s.d.insert(s.d.end(), suite.d.begin(), suite.d.end());
        VERIFIER(niveaux(s.g).crete_db > -30);
        const std::uint64_t ici = empreinte(s);
        if (t == 0) reference = ici;
        VERIFIER(ici == reference);
    }
}

ESSAI(pistes_de_plus_se_coupent_et_s_ecoutent_seules) {
    for (const int t : DE_PLUS) {
        Etabli e({48000, 0, true, 1});
        const auto hz = [](int note) { return 440 * std::exp2((note - 69) / 12.0); };
        for (const auto& [piste, note] : {std::pair{0, 57}, std::pair{t, 69}}) {
            e.regler(piste, "melange.osc1", 30);
            e.note(piste, note, 127);
        }
        const auto on_entend = [&](bool premiere, bool elle) {
            e.rendre(0.1);
            const Signal g = e.rendre(0.3).g;
            VERIFIER((raie_db(g, 48000, hz(57)) > -40) == premiere && (raie_db(g, 48000, hz(69)) > -40) == elle);
        };
        on_entend(true, true);
        e.regler(t, "tranche.muet", 1);
        on_entend(true, false);
        e.regler(t, "tranche.solo", 1);
        on_entend(false, true);         // l'écoute seule l'emporte
        e.regler(t, "tranche.solo", 0);
        e.regler(t, "tranche.muet", 0);
        e.regler(0, "tranche.solo", 1);
        on_entend(true, false);
        e.regler(0, "tranche.solo", 0);
        // Elle n'a pas de côté DS : sa bascule ne fait rien.
        VERIFIER(e.moteur().regler(static_cast<std::uint8_t>(t), 0, reg::id::piste_cote, 0) == Atelier::Suite::pas_pour_lui);
        VERIFIER(!e.moteur().cote_ds(static_cast<std::uint8_t>(t)));
        on_entend(true, true);
    }
}

ESSAI(pistes_de_plus_la_pompe_et_le_suiveur_les_entendent) {
    for (const int t : DE_PLUS) {
        // Une note tenue sur la Basse, sous une pompe que mène la piste de plus (coupée : on ne l'entend pas) ; et dans
        // l'autre sens, elle sous la pompe que mène la Basse.
        for (const auto& [menee, meneuse] : {std::pair{1, t}, std::pair{t, 1}}) {
            Etabli e({48000, 0, true, 1});
            e.effet(menee, 0, "pompe");
            e.regler(menee, "pompe.source", source_de(meneuse), 0);
            e.regler(menee, "pompe.quantite", 100, 0);
            e.regler(meneuse, "tranche.muet", 1);
            e.note(menee, 81, 127);
            e.rendre(0.3);
            const double libre = niveaux(e.rendre(0.1).g).rms_db;
            e.note(meneuse, 60, 127);
            e.rendre(0.02);
            const double baissee = niveaux(e.rendre(0.02).g).rms_db;
            VERIFIER(libre > -10 && baissee < libre - 12);
        }
        // Le suiveur de la Basse ouvre son filtre quand joue la piste de plus.
        Etabli e({48000, 0, false, 1});
        e.regler(1, "suiveur.source", source_de(t));
        e.regler(1, "filtre1.coupure", 200);
        e.fil(1, 0, reg::source::suiveur, "filtre1.coupure", 80);
        e.regler(t, "tranche.muet", 1);
        e.note(1, 69, 127);
        e.rendre(0.5);
        const double ferme = niveaux(e.rendre(0.2).g).rms_db;
        e.note(t, 60, 127);
        e.rendre(0.2);
        VERIFIER(niveaux(e.rendre(0.2).g).rms_db > ferme + 6);
    }
}

ESSAI(pistes_de_plus_tombent_avec_les_autres) {
    // La même note sur la première piste et sur une de plus, l'une à travers un Limiteur, qui retarde : seules l'une
    // après l'autre, le même son au même instant, quel que soit celle qui retarde.
    for (const int t : DE_PLUS)
        for (const int en_retard : {0, t}) {
            Son seule[2];
            for (int k = 0; k < 2; k++) {
                Etabli e({48000, 0, true, 1});
                VERIFIER(e.effet(en_retard, 0, "limiteur"));
                for (const int p : {0, t}) e.regler(p, "melange.osc1", 20);
                e.regler(k == 0 ? 0 : t, "tranche.solo", 1);
                for (const int p : {0, t}) e.note(p, 69, 127);
                seule[k] = e.rendre(0.3);
                VERIFIER(e.moteur().retard() > 600);
            }
            VERIFIER(niveaux(seule[0].g).crete_db > -20);
            VERIFIER(nul_db(seule[0].g, seule[1].g) == SILENCE_DB && nul_db(seule[0].d, seule[1].d) == SILENCE_DB);
        }
}

ESSAI(pistes_huit_pleines_le_meme_son_a_tous_les_fils) {
    // Huit pistes pleines, huit effets dans chacune : en un fil, avec les quatre du moteur, avec un par piste. Le même
    // son au bit près, et rien de perdu. C'est aussi le chemin du fil du son à huit pistes, sous les sanitaires.
    const lien::ProjetDit projet = la_demo_poussee_a_huit();
    std::uint64_t reference = 0;
    for (const auto& [bloc, fils] : {std::pair{128, 0}, std::pair{128, 4}, std::pair{100, 7}}) {
        MorceauJoue m(projet, 48000, fils);
        m.lire();
        Son s;
        s.frequence = 48000;
        std::array<int, 3> voix{};          // au plus, d'un dixième de seconde au suivant
        for (int k = 0; k < 6; k++) {
            m.rendre(0.1, bloc, &s.g, &s.d);
            for (std::size_t i = 0; i < voix.size(); i++) voix[i] = std::max(voix[i], m.voix(DE_PLUS[i]));
        }
        s.g.resize(28000);
        s.d.resize(28000);
        VERIFIER(niveaux(s.g).crete_db > -40);
        VERIFIER(m.moteur().perdus() == 0 && m.moteur().ecartes() == 0);
        for (const int v : voix) VERIFIER(v > 0);
        if (reference == 0) reference = empreinte(s);
        VERIFIER(empreinte(s) == reference);
    }
}

// Des projets de cinq pistes, tels que l'app les dirait, écrits dans le dossier PROJETS : de quoi les rendre par deux
// moteurs et comparer leurs fichiers, octet pour octet (essais/LISEZMOI.md). Les deux côtés, des sons poussés, huit effets
// par piste, et bien plus de notes que de voix.
BANC(pistes_projets_de_cinq) {
    const char* dossier = std::getenv("PROJETS");
    if (dossier == nullptr) {
        std::printf("    PROJETS=<dossier> : où les écrire\n");
        return;
    }
    const auto ecrire = [dossier](const char* nom, const lien::ProjetDit& p) {
        const std::vector<std::uint8_t> t = p.en_trames();
        std::ofstream(std::string(dossier) + "/" + nom + ".trames", std::ios::binary).write(reinterpret_cast<const char*>(t.data()), static_cast<std::streamsize>(t.size()));
        MorceauJoue m(p, 48000, 0);
        m.lire();
        int voix = 0;
        for (int k = 0; k < 30; k++) {
            m.rendre(0.1, 128);
            voix = std::max(voix, m.voix(0) + m.voix(1) + m.voix(2) + m.voix(3));
        }
        std::printf("    %s : %zu octets, jusqu'à %d voix\n", nom, t.size(), voix);
    };
    ecrire("demo", la_demo_cote_atelier());
    ecrire("poussee", la_demo_poussee());
    lien::ProjetDit melee = la_demo_poussee();
    melee.noter(msg::Reglage{2, 0, reg::id::piste_cote, 0});
    melee.noter(msg::Reglage{4, 0, reg::id::piste_cote, 0});
    melee.noter(msg::Reglage{1, 0, reg::id::tranche_muet, 1});
    ecrire("les deux cotes", melee);
    // Quatre pistes d'accords de quatre notes à la double croche, qui durent et s'éteignent en quatre secondes.
    lien::ProjetDit dense = la_demo_cote_atelier();
    for (std::uint8_t t = 0; t < 4; t++) {
        poser_un_motif(dense, t, sequence::Sens::accord, 1, 3, t % 2, 1 + t);
        dense.noter(msg::Reglage{t, 0, reg::id::motif_octave, static_cast<double>(t - 1)});
        dense.noter(msg::Reglage{t, 0, reg::id::env_ampli_relache, 4000});
        for (std::uint16_t k = 0; k < 16; k++) dense.noter(msg::Reglage{t, k, reg::id::pas_duree, static_cast<double>(1 + 3 * t)});
    }
    ecrire("plus de notes que de voix", dense);
}
