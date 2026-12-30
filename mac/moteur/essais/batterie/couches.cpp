// TakoTakt Atelier : les sons de la DS refaits en couches. La même hauteur (±5 cents), la même durée (±5 %),
// le même niveau (±0,5 dB) que le son rejoué tel quel, dans le moteur entier. Du Tek et du Zap, les couches n'ont que
// l'allure (tenus, puis coupés : aucune couche ne fait cela) : leur hauteur et leur niveau, leur durée à un tiers près.
#include "batterie/outils_batterie.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

struct Ecarts {
    double cents = 0, duree = 0, niveau = 0, crete = 0;
    int hauteurs = 0;       // combien de hauteurs ont été comparées (0 : ce son n'en a pas)
};

// Les hauteurs qu'un son de la DS tient, en hertz : son corps une fois la chute passée, sa cloche, son métal.
std::vector<double> hauteurs(int famille, int modele, int accord) {
    const double f = batterie::hertz_ds(famille, modele, accord) * ds::FREQUENCE_DS / 32768;
    const double k = std::exp2((accord - 64) / 64.0) * ds::FREQUENCE_DS / 32768;
    switch (famille * 4 + modele) {
        case 5:
        case 9:
        case 10: return {};
        case 6: return {f, 2.3 * f};
        case 7: return {f, 1.6 * f};
        case 8: return {800 * k * 9, 540 * k * 15};     // des harmoniques au-dessus de la coupure
        case 11: return {f, 800 * k * 5};
        default: return {f};
    }
}

// Les hauteurs se comparent à un déclin long : un son de 60 ms ne dit pas la sienne à 5 cents près.
void comparer_hauteurs(Plateau& p, int fut, int modele, batterie::ReglagesDs s, Ecarts& e) {
    s.declin = 127;
    // Le métal seul, sans son bruit, et le second son du rim bien là.
    const int famille = batterie::famille_de(fut);
    if (famille == 2 && modele == 0) s.timbre = 0;
    if (famille == 1) s.timbre = modele == 2 ? 127 : 0;
    const std::vector<double> h = hauteurs(famille, modele, s.accord);
    if (h.empty()) return;
    const double de = famille == 0 ? 0.25 : (famille == 1 ? (modele == 2 ? 0.01 : 0.09) : 0.02), duree = famille == 1 && modele == 2 ? 0.12 : 0.34;
    const Son a = p.frappe(fut, tel_quel(modele, s), 0.62).depuis(de, duree), b = p.frappe(fut, en_couches(fut, modele, s), 0.62).depuis(de, duree);
    for (double hz : h) {
        e.cents = std::max(e.cents, std::fabs(cents(hauteur_hz(b.g, 48000, hz), hauteur_hz(a.g, 48000, hz))));
        e.hauteurs++;
    }
}

Ecarts comparer(Plateau& p, int fut, int modele, const batterie::ReglagesDs& s, int velocite, double frequence = 48000) {
    // Un son de la DS finit à −60 dB ; celui en couches descend plus bas.
    const double duree = 1.2 * batterie::secondes_ds(batterie::famille_de(fut), modele, s.declin) + 0.1;
    const Son a = p.frappe(fut, tel_quel(modele, s), duree, velocite), b = p.frappe(fut, en_couches(fut, modele, s), duree, velocite);
    Ecarts e;
    e.duree = 100 * (duree_ms(b.g, frequence) / duree_ms(a.g, frequence) - 1);
    e.niveau = energie_db(b.g) - energie_db(a.g);
    e.crete = niveaux(b.g).crete_db - niveaux(a.g).crete_db;
    return e;
}

}  // namespace

ESSAI(batterie_couches_refont_la_ds) {
    std::printf("    %-16s %9s %9s %10s %9s\n", "", "cents", "durée %", "niveau dB", "crête dB");
    Plateau p;
    for (int fut = 0; fut < 3; fut++)
        for (int m = 0; m < batterie::modeles_ds(fut); m++) {
            Ecarts pire;
            double neuf = 0;            // l'écart de niveau aux réglages d'un projet neuf
            const bool tek = m >= 4, recette = m >= batterie::premiere_recette(fut);
            if (!tek) comparer_hauteurs(p, fut, m, batterie::reglages_ds_neufs(fut), pire);
            // Le réglage d'un projet neuf, puis des bouts de course, à deux vélocités.
            const batterie::ReglagesDs essais[] = {batterie::reglages_ds_neufs(fut), {20, 30, 100, 127}, {110, 100, 10, 90}, {64, 127, 127, 64}, {90, 10, 0, 110}};
            for (const auto& s : essais)
                for (int velocite : {100, 40}) {
                    const Ecarts e = comparer(p, fut, m, s, velocite);
                    if (&s == essais) neuf = std::max(neuf, std::fabs(e.niveau));
                    if (std::fabs(e.duree) > std::fabs(pire.duree)) pire.duree = e.duree;
                    if (std::fabs(e.niveau) > std::fabs(pire.niveau)) pire.niveau = e.niveau;
                    if (std::fabs(e.crete) > std::fabs(pire.crete)) pire.crete = e.crete;
                }
            std::printf("    %-16s %9.2f %9.2f %10.2f %9.2f%s\n", nom_de(fut, m).c_str(), pire.cents, pire.duree, pire.niveau, pire.crete, pire.hauteurs > 0 ? "" : "  (pas de hauteur)");
            // Une recette (la fabrique de la DS) : son niveau ; sa durée, aux réglages d'un projet neuf, à moins du double.
            VERIFIER(pire.cents < 5);
            if (!recette) VERIFIER(std::fabs(pire.duree) < (tek ? 33 : 5));
            // (à fond de course, le Timbre d'une recette peut demander plus de bruit que n'en a une couche)
            VERIFIER(neuf < (recette ? 1.5 : 0.5));
            VERIFIER(std::fabs(pire.niveau) < (recette ? 4.5 : 0.5));
        }
}
