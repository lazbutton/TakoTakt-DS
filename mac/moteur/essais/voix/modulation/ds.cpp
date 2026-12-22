// TakoTakt Atelier : les enveloppes et le LFO de la DS (voix/modulation/ds.h), contre son cœur. Une
// voix de la DS joue pour de vrai ; son enveloppe et son LFO se lisent dans son état, bloc par bloc.
#include "voix/modulation/ds.h"
#include "voix/modulation/outils_modulation.h"

extern "C" {
#include "synthe_interne.h"
}

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double UN = 16777216;             // 1 en Q24
// Un bloc de la DS dure 32 trames à 32 728,5 Hz.
constexpr double BLOC_S = BLOC * 1024.0 / HORLOGE_BUS;

void ds_neuve(int aa, int ad, int as, int ar) {
    synthe_init();
    synthe_param(0, P_AA, aa);
    synthe_param(0, P_AD, ad);
    synthe_param(0, P_AS, as);
    synthe_param(0, P_AR, ar);
    synthe_param(0, P_UNISSON, 0);
    synthe_param(0, P_JEU, JEU_POLY);
}

double env_ds() {
    std::int16_t sortie[2 * BLOC];
    synthe_bloc(sortie);
    for (int v = 0; v < VOIX_MAX; v++)
        if (S.voix[v].etat != VOIX_LIBRE) return S.voix[v].env_a / UN;
    return 0;
}

}  // namespace

ESSAI(modulation_les_enveloppes_de_la_ds) {
    double pire_haut = 0, pire_bas = 0, pire_fin = 0;
    for (const auto& [aa, ad, as, ar] : {std::array{40, 60, 80, 70}, {70, 90, 0, 60}, {55, 75, 64, 96}, {90, 45, 100, 110}, {60, 120, 20, 80}}) {
        ds_neuve(aa, ad, as, ar);
        const modulation::ds::Enveloppe r = modulation::ds::enveloppe(aa, ad, as, ar);
        SourceSeule s(reg::source::env_ampli);
        s.regler("env_ampli.attaque", r.attaque);
        s.regler("env_ampli.declin", r.declin);
        s.regler("env_ampli.maintien", r.maintien);
        s.regler("env_ampli.relache", r.relache);
        s.regler("env_ampli.courbe", r.courbe);
        s.regler("env_ampli.courbe_attaque", r.courbe_attaque);
        synthe_note_on(0, 60, 127);
        s.attaquer();
        // L'instant de chaque bloc tombe entre deux trames de l'Atelier.
        double instant = 0;
        std::size_t faites = 0;
        double avant = 0, ici = 0;
        auto a = [&](double t) {
            const double place = t * 48000;
            while (static_cast<double>(faites) < place) {
                avant = ici;
                s.lot(1, &ici);
                faites++;
            }
            return ici + (avant - ici) * (static_cast<double>(faites) - place);
        };
        auto comparer = [&](double ds, double atelier) {
            // Au-dessus de −40 dB, puis de −40 à −50.
            if (ds < std::pow(10.0, -2.5)) return;
            (ds > 0.01 ? pire_haut : pire_bas) = std::max(ds > 0.01 ? pire_haut : pire_bas, std::fabs(en_db(ds) - en_db(atelier)));
        };
        const int tenus = static_cast<int>((r.attaque + 0.7 * r.declin) / 1000 / BLOC_S) + 5;
        for (int b = 0; b < tenus; b++) {
            instant += BLOC_S;
            const double ds = env_ds(), atelier = a(instant);
            // L'attaque de la DS avance par bloc : elle arrive en haut un bloc plus tard au plus.
            if (instant * 1000 > r.attaque + 2 || ds < 0.98) comparer(ds, atelier);
        }
        synthe_note_off(0, 60);
        s.relacher();
        double fin_ds = 0, fin = 0;
        for (int b = 0; b < static_cast<int>(1.3 * r.relache / 1000 / BLOC_S) + 5; b++) {
            instant += BLOC_S;
            const double ds = env_ds(), atelier = a(instant);
            comparer(ds, atelier);
            if (ds > 0) fin_ds = instant;
            if (atelier > 0.0005) fin = instant;
        }
        // Quand elle est à −66 dB, la DS coupe : l'Atelier y est presque au même moment.
        pire_fin = std::max(pire_fin, std::fabs(fin / fin_ds - 1));
    }
    std::printf("    contre le cœur de la DS : à %.2f dB au-dessus de −40 dB, à %.2f dB de −40 à −50\n", pire_haut, pire_bas);
    VERIFIER(pire_haut < 0.35);
    VERIFIER(pire_bas < 1);
    VERIFIER(pire_fin < 0.05);
}

ESSAI(modulation_le_lfo_de_la_ds) {
    double pire = 0;
    for (int forme : {0, 1, 2, 4})
        for (int vitesse : {30, 64, 100}) {
            ds_neuve(40, 60, 127, 60);
            synthe_param(0, P_LFO_FORME, forme);
            synthe_param(0, P_LFO_VITESSE, vitesse);
            const modulation::ds::Lfo l = modulation::ds::lfo(forme, vitesse);
            SourceSeule s(reg::source::lfo1);
            s.regler("lfo1.forme", l.forme);
            s.regler("lfo1.phase", l.phase);
            s.regler("lfo1.vitesse", l.vitesse);
            s.attaquer();
            const Signal v = s.rendre(5);
            int loin = 0, blocs = 0;
            for (int b = 1; b * BLOC_S < 4.9; b++, blocs++) {
                std::int16_t sortie[2 * BLOC];
                synthe_bloc(sortie);
                const double ds = S.pistes[0].lfo / 32768.0, ici = v[static_cast<std::size_t>(std::llround(b * BLOC_S * 48000))];
                const double ecart = std::fabs(ds - ici);
                // Au saut d'une scie ou d'un carré, les deux ne sautent pas au même échantillon.
                if (ecart > 0.5) loin++;
                else pire = std::max(pire, ecart);
            }
            VERIFIER(loin <= 5 * 2 * l.vitesse + 2 && loin < blocs / 20);
        }
    std::printf("    le LFO contre le cœur de la DS, sur 5 s : à %.4f près (sur 2 de course)\n", pire);
    VERIFIER(pire < 0.012);
}
