// TakoTakt Atelier : les tables d'ondes et le bruit des oscillateurs.
//   - la banque d'usine : ses noms sont ceux du registre, chaque onde est à la crête 1, sans composante
//     continue, et chaque étage n'a que ses harmoniques ;
//   - la visée de la fiche : un balayage de table ne clique pas ;
//   - le bruit : blanc au niveau de celui de la DS, rose à 3 dB par octave, en bande autour de sa fréquence.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>

#include "essai.h"
#include "voix/oscillateurs/outils_osc.h"
#include "voix/oscillateurs/tables.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;
using atelier::voix::osc::Banque;

namespace {

// L'amplitude de l'harmonique « rang » du cycle gardé à cet étage (sans la lecture).
double harmonique_gardee(const Banque& b, int table, int cadre, int etage, int rang) {
    const float* x = b.cycle(table, cadre, etage);
    const int n = Banque::longueur(etage);
    double c = 0, s = 0;
    for (int i = 0; i < n; i++) {
        c += x[i] * std::cos(2 * PI * rang * i / n);
        s += x[i] * std::sin(2 * PI * rang * i / n);
    }
    return 2 * std::hypot(c, s) / n;
}

// La puissance d'un signal entre deux fréquences (la somme des cases de son spectre).
double puissance(const Signal& s, double frequence, double de_hz, double a_hz) {
    const Spectre sp = spectre(s, frequence);
    double p = 0;
    for (std::size_t c = static_cast<std::size_t>(de_hz / sp.pas); c < sp.db.size() && static_cast<double>(c) * sp.pas < a_hz; c++) p += std::pow(10.0, sp.db[c] / 10);
    return p;
}

Signal bruit_tenu(int sorte, double hz = 1000, const char* niveau = "melange.bruit") {
    Seul s;
    s.regler("melange.osc1", 0);
    s.regler(niveau, 100);
    s.regler("melange.bruit_sorte", sorte);
    s.regler("melange.bruit_frequence", hz);
    if (std::string(niveau) != "melange.bruit") s.regler("osc2.onde", BRUIT);
    s.note(60);
    return tenu(s, 5).g;
}

// La plus forte cassure d'un balayage de la position, et celle du même son sans y toucher.
struct Balayage {
    double geste_db = SILENCE_DB, repos_db = SILENCE_DB;
};
Balayage balayer(int table, double periode_s) {
    Balayage b;
    for (double position : {0.0, 20.0, 40.0, 60.0, 80.0, 100.0}) {
        Seul s;
        s.regler("osc1.onde", TABLE);
        s.regler("osc1.table", table);
        s.regler("osc1.position", position);
        s.note(45);
        b.repos_db = std::max(b.repos_db, cassure_db(tenu(s, 0.3).g));
    }
    Seul s;
    s.regler("osc1.onde", TABLE);
    s.regler("osc1.table", table);
    s.note(45);
    s.rendre(0.25);
    // Un triangle : de 0 à 100 % et retour, sans s'arrêter.
    b.geste_db = cassure_db(s.rendre(1.0, [&](double t) { s.regler("osc1.position", 100 * (1 - std::fabs(2 * std::fmod(t / periode_s, 1.0) - 1))); }).g);
    return b;
}

}  // namespace

ESSAI(osc_la_banque_d_usine_est_celle_du_registre) {
    const Banque& b = Banque::usine();
    const reg::Reglage* r = reg::trouver("osc1.table");
    VERIFIER(r != nullptr && b.tables() == static_cast<int>(r->nb_choix));
    for (const char* id : {"osc2.table", "osc3.table"}) VERIFIER(reg::trouver(id)->nb_choix == r->nb_choix);
    VERIFIER(b.cadres() == 32);
    for (int t = 0; t < b.tables(); t++) {
        for (int c = 0; c < b.cadres(); c += 5) {
            // La crête à 1 (à ce que la compensation de la lecture ajoute près), pas de composante continue.
            const float* x = b.cycle(t, c, 0);
            double crete = 0, somme = 0;
            for (int i = 0; i < Banque::longueur(0); i++) {
                crete = std::max(crete, std::fabs(static_cast<double>(x[i])));
                somme += x[i];
            }
            VERIFIER(crete > 0.98 && crete < 1.2);
            VERIFIER(std::fabs(somme / Banque::longueur(0)) < 1e-6);
            // Un étage n'a que ses harmoniques, et les mêmes que les autres (à la compensation près).
            for (int e : {3, 6, 9}) {
                const int n = Banque::harmoniques(e);
                VERIFIER(harmonique_gardee(b, t, c, e, n + 1) < 1e-6);
                const double x_e = PI * n / Banque::longueur(e), x_0 = PI * n / Banque::longueur(0);
                const double lu_e = harmonique_gardee(b, t, c, e, n) * std::pow(std::sin(x_e) / x_e, 6);
                const double lu_0 = harmonique_gardee(b, t, c, 0, n) * std::pow(std::sin(x_0) / x_0, 6);
                VERIFIER_PROCHE(lu_e, lu_0, 1e-5);
            }
        }
    }
    // Lue, la table « Formes » est bien ce qu'elle dit : un sinus au début, un carré à la fin (ses
    // harmoniques impaires en 1 / rang, jusqu'à 20 kHz : la lecture est plate).
    Seul s;
    s.regler("osc1.onde", TABLE);
    s.regler("osc1.table", 2);
    s.note(48);
    const Signal sinus = tenu(s, 2).g;
    VERIFIER_PROCHE(raie_db(sinus, 48000, hz_de(48)), 0, 0.001);
    VERIFIER(distorsion_db(sinus, 48000, hz_de(48)) < -130);
    s.regler("osc1.position", 100);
    s.note(48);
    const Signal carre = tenu(s, 2).g;
    for (int h = 3; h * hz_de(48) < 20000; h += 14)
        VERIFIER_PROCHE(harmonique_db(carre, 48000, hz_de(48), h) - harmonique_db(carre, 48000, hz_de(48), 1), en_db(1.0 / h), 0.01);
}

ESSAI(osc_un_balayage_de_table_ne_clique_pas) {
    // La position balayée d'un bout à l'autre en 50 ms, puis en 5 ms (bien plus vite que le lissage du
    // moteur ne le permet) : pas plus de cassure que l'onde la plus anguleuse de la table n'en a
    // d'elle-même (à 3 dB près).
    for (int table = 0; table < Banque::usine().tables(); table++) {
        for (double periode : {0.1, 0.01}) {
            const Balayage b = balayer(table, periode);
            VERIFIER(b.geste_db < b.repos_db + 3);
        }
    }
    // Une note qui glisse à travers trois étages de table : pas de cassure non plus.
    Seul s;
    s.regler("osc1.onde", TABLE);
    s.regler("osc1.table", 6);
    s.regler("osc1.position", 60);
    // La même onde, plus grave, a plus d'harmoniques et casse davantage : la référence est la plus anguleuse des
    // deux bouts du chemin.
    s.note(20);
    const double en_bas = cassure_db(tenu(s, 0.3).g);
    s.note(50);
    const double repos = std::max(en_bas, cassure_db(tenu(s, 0.3).g));
    const Son glisse = s.rendre(1.0, [&](double t) { s.hauteur(50 - 30 * t); });
    VERIFIER(cassure_db(glisse.g) < repos + 3);
}

ESSAI(osc_le_bruit_blanc_rose_et_en_bande) {
    // Blanc : à 100 %, la densité du bruit de la DS (des valeurs de −1 à 1 à 32 728,5 Hz), comparée à celle
    // d'un bruit de −1 à 1 à 48 kHz : 24 000 / 16 364,25 fois plus, soit 1,66 dB.
    const Signal reference = bruit(1.0, 5 * 48000, 3);
    const double repere = puissance(reference, 48000, 1000, 10000);
    const Signal blanc = bruit_tenu(0);
    VERIFIER_PROCHE(10 * std::log10(puissance(blanc, 48000, 1000, 10000) / repere), 1.66, 0.25);
    // Plat : le haut (10 à 19 kHz) comme le bas (0,2 à 1 kHz), à densité égale.
    VERIFIER_PROCHE(10 * std::log10(puissance(blanc, 48000, 10000, 19000) / 9000 / (puissance(blanc, 48000, 200, 1000) / 800)), 0, 0.5);
    // Un oscillateur dont l'onde est « Bruit » : le même.
    VERIFIER_PROCHE(10 * std::log10(puissance(bruit_tenu(0, 1000, "melange.osc2"), 48000, 1000, 10000) / repere), 1.66, 0.25);
    // Rose : la même puissance par octave, et de 20 Hz à 20 kHz celle du blanc.
    const Signal rose = bruit_tenu(1);
    const double octave = puissance(rose, 48000, 1000, 2000);
    for (double f : {125.0, 500.0, 4000.0, 8000.0}) VERIFIER_PROCHE(10 * std::log10(puissance(rose, 48000, f, 2 * f) / octave), 0, 1.0);
    VERIFIER_PROCHE(10 * std::log10(puissance(rose, 48000, 20, 20000) / puissance(blanc, 48000, 20, 20000)), 0, 0.7);
    // En bande : la puissance du bruit de la DS en entier (un tiers : −4,8 dB), autour de sa fréquence.
    for (double f : {300.0, 2000.0, 9000.0}) {
        const Signal bande = bruit_tenu(2, f);
        VERIFIER_PROCHE(niveaux(bande).rms_db, en_db(std::sqrt(1.0 / 3)), 0.7);
        VERIFIER(puissance(bande, 48000, f / 1.5, f * 1.5) > 0.6 * puissance(bande, 48000, 0, 24000));
    }
    // Le même bruit pour la même note.
    VERIFIER(nul_db(bruit_tenu(1), bruit_tenu(1)) == SILENCE_DB);
}

BANC(oscillateurs_balayage) {
    std::printf("    Le balayage d'une table : la plus forte cassure (dB), la table tenue puis balayée d'un bout à l'autre.\n");
    const reg::Reglage* r = reg::trouver("osc1.table");
    double pire = -400;
    for (int table = 0; table < Banque::usine().tables(); table++) {
        const Balayage lent = balayer(table, 1.0), vif = balayer(table, 0.1), brusque = balayer(table, 0.01);
        std::printf("      %-12s tenue %6.1f | en 500 ms %6.1f | en 50 ms %6.1f | en 5 ms %6.1f\n", r->choix[table], lent.repos_db, lent.geste_db, vif.geste_db, brusque.geste_db);
        pire = std::max({pire, lent.geste_db - lent.repos_db, vif.geste_db - vif.repos_db, brusque.geste_db - brusque.repos_db});
    }
    std::printf("      le plus grand écart entre un balayage et la table tenue : %+.1f dB\n", pire);
}
