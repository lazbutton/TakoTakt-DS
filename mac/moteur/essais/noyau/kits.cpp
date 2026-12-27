// TakoTakt Atelier : un kit sur n'importe quelle piste (S116), au moteur. Le même son que la batterie, au bit près ; ce
// qu'entendent de lui la pompe et le suiveur ; les 32 voix qu'il laisse aux instruments ; et une piste qui change de sorte
// en jouant, sans claquer ni laisser une note.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <initializer_list>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

namespace id = reg::id;
constexpr int BATTERIE = atelier::PISTE_BATTERIE;

void frapper(Etabli& e, int tranche, int fut, int velocite = 110) {
    Evenement x;
    x.sorte = Sorte::Frappe;
    x.tranche = static_cast<std::uint8_t>(tranche);
    x.rang = static_cast<std::uint16_t>(fut);
    x.valeur = velocite;
    e.rendre(0);        // le projet qui se construisait est posé
    e.moteur().jouer(x);
}

// Un kit qui se sert de tout : des sons de la DS et des couches, des envois propres à ses fûts, un groupe, des fils, une
// macro, deux effets dont un qui retarde, le fader.
void poser_un_kit(Etabli& e, int t) {
    if (t != BATTERIE) e.regler(t, "piste.sorte", 1);
    for (int f = 0; f < FUTS; f++) {
        e.regler(t, "fut.modele", f % 2 == 0 ? 4 + f / 2 : f / 2, f);
        e.regler(t, "fut_corps.accord", 60 + 25 * f, f);
        e.regler(t, "fut_bruit.niveau", 10 * f, f);
        e.regler(t, "fut_couleur.pano", f % 2 == 0 ? -40 : 40, f);
        e.regler(t, "fut_couleur.echo", 12 * f, f);
        e.regler(t, "fut_couleur.reverbe", 90 - 12 * f, f);
    }
    e.regler(t, "fut.groupe", 1, 2);
    e.regler(t, "fut.groupe", 1, 3);
    e.regler(t, "macro.valeur", 60, 2);
    e.fil(t, 0, reg::source::macro3, "fut_corps.accord", 20, 0);
    e.fil(t, 1, reg::source::velocite, "fut_couleur.saturation", 40, 1);
    e.effet(t, 0, "limiteur");
    e.effet(t, 2, "saturation");
    e.regler(t, "tranche.volume", -5);
    e.regler(t, "tranche.envoi_echo", 30);
    e.effet(RETOUR_ECHO, 0, "echo");
}

void ajouter(Son& a, const Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

Son jouer_le_kit(Etabli& e, int t) {
    Son s = e.rendre(0.05);
    for (int k = 0; k < 12; k++) {
        frapper(e, t, (k * 3) % FUTS, 60 + 5 * k);
        if (k % 3 == 0) frapper(e, t, k % 2 + 2);
        ajouter(s, e.rendre(0.06));
    }
    ajouter(s, e.rendre(0.4));
    return s;
}

Releve dernier_releve(Etabli& e) {
    Releve r, dernier;
    while (e.moteur().relever(r)) dernier = r;
    return dernier;
}

}  // namespace

ESSAI(kits_sur_toute_piste_comme_la_batterie) {
    for (const double frequence : {48000.0, 44100.0, 96000.0}) {
        std::uint64_t reference = 0;
        for (const int t : {4, 0, 1, 2, 3, 8, 9, 10}) {
            if (frequence != 48000 && t != 4 && t != 1 && t != 9) continue;
            Etabli e({frequence});
            poser_un_kit(e, t);
            const Son s = jouer_le_kit(e, t);
            VERIFIER(niveaux(s.g).crete_db > -20 && niveaux(s.d).crete_db > -20);
            if (t == BATTERIE) reference = empreinte(s);
            VERIFIER(empreinte(s) == reference);
            // Ses fûts qui sonnent se comptent à sa piste, aucun dans les 32 voix.
            frapper(e, t, 0);
            frapper(e, t, 5);
            e.rendre(0.03);
            const Releve r = dernier_releve(e);
            VERIFIER(r.voix[static_cast<std::size_t>(t)] >= 2 && r.voix_total == 0);
            const auto& futs = r.futs_des_kits[static_cast<std::size_t>(t)];
            if (t == BATTERIE) VERIFIER(r.kits == 0 && r.futs[0] > 0.01 && r.futs[5] > 0.01);
            else VERIFIER(r.kits == 1u << t && futs[0] > 0.01F && futs[5] > 0.01F && r.futs[0] == 0);
        }
    }
}

ESSAI(kits_un_de_plus_n_est_jamais_a_la_console) {
    Etabli e;
    // Une piste qui serait du côté DS n'y est plus dès qu'elle est un kit : la console ne connaît que sa batterie.
    e.regler(2, "piste.cote", 0);
    e.rendre(0.01);
    VERIFIER(e.moteur().cote_ds(2));
    e.regler(2, "piste.sorte", 1);
    e.rendre(0.01);
    VERIFIER(!e.moteur().cote_ds(2));
    PourLaDS p;
    while (e.moteur().vers_la_ds().tirer(p)) {}
    frapper(e, 2, 0);
    VERIFIER(niveaux(e.rendre(0.1).g).crete_db > -20 && !e.moteur().vers_la_ds().tirer(p));
    e.regler(2, "piste.sorte", 0);
    e.rendre(0.01);
    VERIFIER(e.moteur().cote_ds(2));
    // La batterie, elle, reste un kit et garde son côté.
    VERIFIER(e.moteur().regler(BATTERIE, 0, id::piste_sorte, 1) == Atelier::Suite::pas_pour_lui);
    e.regler(BATTERIE, "piste.cote", 0);
    e.rendre(0.01);
    VERIFIER(e.moteur().cote_ds(BATTERIE));
}

// Le Kick que nomment la pompe et le suiveur est celui de la batterie ; un autre kit s'écoute en entier, par sa piste.
ESSAI(kits_ce_que_la_pompe_et_le_suiveur_en_entendent) {
    constexpr double KICK = CIBLE_FUT;
    for (const int kit : {0, 9}) {
        const auto baisse = [kit](double source, int qui) {
            Etabli e({48000, 0, true, 1});
            e.regler(kit, "piste.sorte", 1);
            for (const int t : {kit, BATTERIE}) e.regler(t, "tranche.muet", 1);
            e.effet(1, 0, "pompe");
            e.regler(1, "pompe.source", source, 0);
            e.regler(1, "pompe.quantite", 100, 0);
            e.note(1, 81, 127);
            e.rendre(0.3);
            const double libre = niveaux(e.rendre(0.1).g).rms_db;
            frapper(e, qui, 0, 127);
            e.rendre(0.02);
            return libre - niveaux(e.rendre(0.02).g).rms_db;
        };
        VERIFIER(baisse(KICK, BATTERIE) > 12 && baisse(KICK, kit) < 0.5);
        VERIFIER(baisse(cible_de_piste(kit), kit) > 12 && baisse(cible_de_piste(kit), BATTERIE) < 0.5);
        const auto ouvre = [kit](double source, int qui) {
            Etabli e({48000, 0, false, 1});
            e.regler(kit, "piste.sorte", 1);
            for (const int t : {kit, BATTERIE}) e.regler(t, "tranche.muet", 1);
            e.regler(1, "suiveur.source", source);
            e.regler(1, "filtre1.coupure", 200);
            e.fil(1, 0, reg::source::suiveur, "filtre1.coupure", 80);
            e.note(1, 69, 127);
            e.rendre(0.5);
            const double ferme = niveaux(e.rendre(0.1).g).rms_db;
            frapper(e, qui, 0, 127);
            e.rendre(0.03);
            return niveaux(e.rendre(0.05).g).rms_db - ferme;
        };
        VERIFIER(ouvre(KICK, BATTERIE) > 6 && ouvre(KICK, kit) < 0.5);
        VERIFIER(ouvre(cible_de_piste(kit), kit) > 6);
    }
}

// Trente-deux notes tenues sur les quatre premières pistes, et des notes de plus qui en prennent aux autres : un kit qui
// joue sur une piste de plus n'en prend aucune, et ne fait pas naître de parts (Reserve::PART). Au bit près le même son.
ESSAI(kits_laissent_les_trente_deux_voix) {
    std::array<std::uint64_t, 2> empreintes{};
    for (const bool avec : {false, true}) {
        Etabli e({48000, 0, true, 1});
        for (int t = 0; t < 4; t++) e.regler(t, "melange.osc1", 10);
        e.regler(8, "piste.sorte", 1);
        e.regler(8, "tranche.muet", 1);     // on ne l'entend pas : le reste doit être le même
        Son s;
        for (int k = 0; k < 48; k++) {
            e.note(k % 16 < 13 ? 0 : 1 + k % 3, 40 + k, 100);
            if (avec) frapper(e, 8, k % FUTS);
            ajouter(s, e.rendre(0.01));
        }
        const Releve r = dernier_releve(e);
        VERIFIER(r.voix_total == VOIX && (r.voix[8] > 0) == avec);
        empreintes[avec ? 1 : 0] = empreinte(s);
    }
    VERIFIER(empreintes[0] == empreintes[1]);
}

namespace {

// Tous les réglages d'une piste, d'un coup, à d'autres valeurs : ce que fait l'app quand une piste en remplace une autre.
void tout_changer(Etabli& e, int t) {
    for (const auto& [quoi, v] : std::initializer_list<std::pair<const char*, double>>{
             {"osc1.onde", 1}, {"osc1.demi_tons", 7}, {"filtre1.type", 2}, {"filtre1.coupure", 300}, {"filtre1.reso", 80}, {"melange.osc1", 0}, {"ampli.volume", 10}, {"ampli.pano", 80}})
        e.regler(t, quoi, v);
    for (int f = 0; f < FUTS; f++) {
        e.regler(t, "fut.modele", 5, f);
        e.regler(t, "fut_corps.accord", 900, f);
        e.regler(t, "fut_couleur.volume", 5, f);
        e.regler(t, "fut_couleur.pano", 70, f);
    }
}

struct Geste {
    double cassure = SILENCE_DB, aigus = SILENCE_DB;        // au pire des essais, par rapport à la crête du son
    double crete_avant = 0;
    bool muet_apres = true;
};

// Un son grave et tenu, un sinus : le moindre angle s'y entend au-dessus. La piste change de sorte à seize endroits de
// l'onde, avec tous ses réglages.
Geste changer_en_jouant(bool vers_un_kit, double frequence) {
    Geste g;
    for (int k = 0; k < 16; k++) {
        Etabli e({frequence});
        constexpr int T = 8;
        if (!vers_un_kit) {
            // Un corps seul, qui tient cinq secondes.
            e.regler(T, "piste.sorte", 1);
            e.regler(T, "fut.modele", 4);
            e.regler(T, "fut_corps.accord", 110);
            e.regler(T, "fut_corps.chute", 0);
            e.regler(T, "fut_corps.declin", 10000);
            e.regler(T, "fut_claque.actif", 0);
            e.regler(T, "fut_bruit.actif", 0);
            e.regler(T, "fut_couleur.echo", 60);
            e.effet(RETOUR_ECHO, 0, "egaliseur");
            frapper(e, T, 0, 127);
        } else {
            e.regler(T, "osc1.onde", 3);
            e.note(T, 45, 127);
        }
        e.rendre(0.4 + k * 0.0011);
        const double crete = niveaux(e.rendre(0.05).g).crete_db;
        e.regler(T, "piste.sorte", vers_un_kit ? 1 : 0);
        tout_changer(e, T);
        const Son s = e.rendre(0.05);
        g.crete_avant = std::max(g.crete_avant, crete);
        g.cassure = std::max(g.cassure, cassure_db(s.g) - crete);
        const Son apres = e.rendre(0.3);
        g.muet_apres = g.muet_apres && niveaux(e.rendre(0.05).g).crete_db < -120 && dernier_releve(e).voix_total == 0;
        // Ce que le geste laisse au-dessus de 3,5 kHz, quarante millisecondes autour.
        Signal autour(s.g);
        autour.resize(static_cast<std::size_t>(0.04 * frequence));
        g.aigus = std::max(g.aigus, spectre(autour, frequence).pic(3500, 20000) - crete);
    }
    return g;
}

}  // namespace

ESSAI(kits_changer_de_sorte_en_jouant_ne_claque_pas) {
    for (const bool vers_un_kit : {true, false}) {
        const Geste g = changer_en_jouant(vers_un_kit, 48000);
        VERIFIER(g.crete_avant > -20);
        VERIFIER(g.cassure < -60);
        VERIFIER(g.muet_apres);
    }
}

BANC(kits_changer_de_sorte) {
    for (const double f : {48000.0, 96000.0})
        for (const bool vers_un_kit : {true, false}) {
            const Geste g = changer_en_jouant(vers_un_kit, f);
            std::printf("    %.0f kHz, %s : la plus forte cassure %.1f dB sous la crête, au-dessus de 3,5 kHz %.1f dB ; seize endroits de l'onde, au pire\n", f / 1000,
                        vers_un_kit ? "un instrument devient un kit" : "un kit redevient un instrument", g.cassure, g.aigus);
        }
}

ESSAI(kits_aucune_note_ne_reste) {
    for (const int jeu : {0, 1, 2}) {       // Poly, Mono, Legato
        Etabli e({48000});
        e.regler(1, "melange.jeu", jeu);
        e.regler(1, "env_ampli.relache", 5000);
        e.effet(1, 0, "echo");
        for (const int n : {40, 47, 52}) e.note(1, n);
        e.rendre(0.2);
        VERIFIER(dernier_releve(e).voix_total == (jeu == 0 ? 3 : 1));
        e.effet(1, 0, "echo");
        e.regler(1, "piste.sorte", 1);
        // Une frappe du même instant sonne, par-dessus la fin de l'instrument ; une note de clavier trouve le fût qui la porte.
        e.regler(1, "fut.note", 38, 1);
        frapper(e, 1, 0);
        VERIFIER(niveaux(e.rendre(0.1).g).crete_db > -20);
        VERIFIER(dernier_releve(e).voix_total == 0);
        e.note(1, 38);
        e.rendre(0.02);
        const Releve r = dernier_releve(e);
        VERIFIER(r.futs_des_kits[1][1] > 0.01F);
        e.relacher(1, 38);
        e.regler(1, "piste.sorte", 0);
        e.effet(1, 0, "limiteur");
        e.rendre(1);
        // Revenue à l'instrument : les notes qu'elle tenait n'y sont plus, ni leur queue.
        VERIFIER(niveaux(e.rendre(0.2).g).crete_db < -150);
        e.note(1, 45);
        e.rendre(0.05);
        VERIFIER(dernier_releve(e).voix_total == 1 && niveaux(e.rendre(0.1).g).crete_db > -30);
    }
}

// La sorte change à chaque tour, à toutes les pistes à la fois, sous les notes et les frappes : rien ne se perd, le
// garde-fou n'a rien à écarter, et tout finit par se taire. C'est aussi le chemin du fil du son, sous les sanitaires.
ESSAI(kits_changer_sans_arret) {
    Etabli e({48000, 4, false, 1});
    for (const int t : LES_PISTES) {
        if (!est_instrument(t)) continue;
        e.effet(t, 0, "limiteur");
        e.fil(t, 0, reg::source::lfo1, "filtre1.coupure", 40);
        e.fil(t, 1, reg::source::velocite, "fut_corps.accord", 30, 0);
        for (int f = 0; f < FUTS; f++) e.regler(t, "fut_couleur.echo", 50, f);
    }
    double crete = SILENCE_DB;
    for (int k = 0; k < 90; k++) {
        for (const int t : LES_PISTES) {
            if (!est_instrument(t)) continue;
            if ((k + t) % 3 == 0) e.moteur().regler(static_cast<std::uint8_t>(t), 0, id::piste_sorte, (k / 3) % 2);
            e.note(t, 40 + (k + t) % 24);
            frapper(e, t, (k + t) % FUTS);
            if (k % 5 == 0) e.fil(t, 1, reg::source::velocite, "fut_corps.accord", 30 + k % 7, 0);
        }
        crete = std::max(crete, niveaux(e.rendre(k % 4 == 0 ? 0.0013 : 0.006).g).crete_db);
    }
    VERIFIER(crete > -20);
    VERIFIER(e.moteur().perdus() == 0 && e.moteur().ecartes() == 0);
    for (const int t : LES_PISTES)
        if (est_instrument(t)) e.regler(t, "piste.sorte", 1);
    e.rendre(9.5);          // un effet peut se taire huit secondes avant de sonner encore (Effet::silence_s)
    VERIFIER(dernier_releve(e).voix_total == 0);
    VERIFIER(e.moteur().au_repos());
}

ESSAI(kits_huit_pistes_dont_deux_kits_le_meme_son_a_tous_les_fils) {
    const lien::ProjetDit projet = la_demo_poussee_a_huit(2);
    std::uint64_t reference = 0;
    for (const auto& [bloc, fils] : {std::pair{128, 0}, std::pair{128, 4}, std::pair{100, 7}}) {
        MorceauJoue m(projet, 48000, fils);
        m.lire();
        Son s;
        s.frequence = 48000;
        int futs = 0;
        for (int k = 0; k < 6; k++) {
            m.rendre(0.1, bloc, &s.g, &s.d);
            futs = std::max(futs, m.voix(8));
        }
        s.g.resize(28000);
        s.d.resize(28000);
        VERIFIER(niveaux(s.g).crete_db > -40 && futs > 1);
        VERIFIER(m.moteur().perdus() == 0 && m.moteur().ecartes() == 0);
        if (reference == 0) reference = empreinte(s);
        VERIFIER(empreinte(s) == reference);
    }
}
