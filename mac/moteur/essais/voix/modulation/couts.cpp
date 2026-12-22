// TakoTakt Atelier : ce que coûtent les modulations (make -C mac banc), et de quoi les entendre
// (make -C mac ecoute). La promesse de S12 : le coût de la grille pleine est noté.
#include "voix/modulation/mener.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double SECONDES = 10;

const std::uint8_t LIGNES[] = {reg::source::env_filtre, reg::source::env_mod, reg::source::lfo1,    reg::source::lfo2,    reg::source::lfo3, reg::source::suiveur,
                               reg::source::velocite,   reg::source::note,    reg::source::molette, reg::source::toucher, reg::source::hasard};
const char* const COLONNES[] = {"osc1.fin", "osc1.quantite", "melange.osc1", "osc2.fin", "osc2.quantite", "melange.osc2", "osc3.fin", "osc3.position",
                                "melange.osc3", "filtre1.coupure", "filtre1.reso", "filtre1.saturation", "filtre2.coupure", "filtre2.melange", "ampli.volume", "ampli.pano"};

double cout_source(std::uint8_t numero, const std::vector<std::pair<std::string, double>>& reglages, const Dessin* dessin = nullptr) {
    SourceSeule s(numero);
    for (const auto& [id, v] : reglages) s.regler(id, v);
    for (auto& d : s.dessins) d = dessin;
    s.attaquer();
    double bloc[LOT_MAX], garde = 0;
    const double t = calcul_s([&] {
        for (int l = 0; l < static_cast<int>(SECONDES * 48000 / LOT_MAX); l++) {
            s.lot(LOT_MAX, bloc);
            garde += bloc[0];
        }
    });
    if (garde == 1e300) std::printf("jamais\n");
    return t;
}

// 32 voix sur quatre pistes, avec tant de fils chacune, dans l'ordre des lignes de l'écran.
double cout_grille(int fils, bool tout_regle, int voix = 32) {
    Etabli e({48000, 0, false});
    for (int t = 0; t < 4; t++) {
        voix_nue(e, t);
        e.regler(t, "melange.osc1", 5);
        for (int k = 0; k < fils; k++) {
            e.fil(t, k, LIGNES[k / 16], COLONNES[k % 16], 2);
            if (!tout_regle) continue;
            const auto place = static_cast<std::uint16_t>(k);
            e.moteur().regler(static_cast<std::uint8_t>(t), place, reg::id::fil_courbe, 1);
            e.moteur().regler(static_cast<std::uint8_t>(t), place, reg::id::fil_via, 1);
            e.moteur().regler(static_cast<std::uint8_t>(t), place, reg::id::fil_maximum, 90);
            e.moteur().regler(static_cast<std::uint8_t>(t), place, reg::id::fil_lissage, 20);
        }
        for (int k = 0; k < voix / 4; k++) e.note(t, 40 + 3 * k + t, 100);
    }
    e.rendre(0.1);
    return calcul_s([&] { e.rendre(SECONDES); });
}

void ajouter(Son& a, const Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

}  // namespace

BANC(modulation_les_sources) {
    std::printf("    Une source seule, sur une voix :\n");
    dire_cout("une enveloppe qui tient", cout_source(reg::source::env_mod, {{"env_mod.maintien", 50}}), SECONDES);
    dire_cout("une enveloppe qui bouge (en boucle)", cout_source(reg::source::env_mod, {{"env_mod.boucle", 1}, {"env_mod.attaque", 100}}), SECONDES);
    dire_cout("un LFO, sinus", cout_source(reg::source::lfo1, {}), SECONDES);
    dire_cout("un LFO, carré lissé", cout_source(reg::source::lfo1, {{"lfo1.forme", 1}, {"lfo1.lissage", 10}}), SECONDES);
    dire_cout("un LFO, hasard", cout_source(reg::source::lfo1, {{"lfo1.forme", 3}}), SECONDES);
    Dessin d;
    d.nombre = 32;
    for (int i = 0; i < 32; i++) d.points[i] = {static_cast<float>(i) / 32, static_cast<float>(i % 2), 0.5f};
    dire_cout("un LFO, dessiné (32 points courbés)", cout_source(reg::source::lfo1, {{"lfo1.forme", 7}}, &d), SECONDES);
    std::printf("    Une source de piste :\n");
    dire_cout("le suiveur", cout_source(reg::source::suiveur, {}), SECONDES);
}

BANC(modulation_la_grille_pleine) {
    const double rien = cout_grille(0, false), un = cout_grille(16, false), pleine = cout_grille(176, false), tout = cout_grille(176, true);
    std::printf("    32 voix, au-dessus de ce qu'elles coûtent sans aucun fil :\n");
    dire_cout("une ligne : une source vers les seize réglages", un - rien, SECONDES);
    dire_cout("la grille pleine : 11 sources, 16 réglages, 176 fils", pleine - rien, SECONDES);
    dire_cout("la même, chaque fil avec courbe, via, borne et lissage", tout - rien, SECONDES);
    std::printf("    Par voix :\n");
    dire_cout("la grille pleine", (pleine - rien) / 32, SECONDES);
    dire_cout("un fil", (pleine - rien) / (32 * 176), SECONDES);
}

ECOUTE(modulation_enveloppes) {
    Son tout;
    for (const auto& [attaque, courbe_attaque, declin, courbe, maintien] :
         {std::array{2.0, 0.0, 600.0, 0.0, 0.0}, {2.0, 0.0, 600.0, -100.0, 0.0}, {2.0, 0.0, 600.0, 100.0, 0.0}, {400.0, -100.0, 300.0, 0.0, 40.0}, {400.0, 100.0, 300.0, 0.0, 40.0}}) {
        Etabli e;
        voix_nue(e, 0);
        e.regler(0, "osc1.onde", 0);
        e.regler(0, "melange.osc1", 50);
        e.regler(0, "env_ampli.attaque", attaque);
        e.regler(0, "env_ampli.courbe_attaque", courbe_attaque);
        e.regler(0, "env_ampli.declin", declin);
        e.regler(0, "env_ampli.courbe", courbe);
        e.regler(0, "env_ampli.maintien", maintien);
        e.regler(0, "env_ampli.relache", 400);
        for (int note : {48, 55, 60}) {
            e.note(0, note, 110);
            ajouter(tout, e.rendre(0.8));
            e.relacher(0, note);
        }
        ajouter(tout, e.rendre(0.6));
    }
    ecouter("modulations", "enveloppes, exponentielle, creusee, droite, attaque lente, attaque bombee", tout);
}

ECOUTE(modulation_wobble) {
    // La maquette : une basse dont le LFO 2, dessiné en descentes (3-3-2-3-3-2), mène la coupure.
    Etabli e;
    voix_nue(e, 1);
    e.regler(1, "osc1.onde", 0);
    e.regler(1, "melange.osc1", 60);
    e.regler(1, "filtre1.actif", 1);
    e.regler(1, "filtre1.coupure", 98);
    e.regler(1, "filtre1.reso", 40);
    e.regler(reg::tranche::morceau, "morceau.tempo", 124);
    e.regler(1, "lfo2.forme", 7);
    e.regler(1, "lfo2.synchro", 1);
    e.regler(1, "lfo2.division", 3);
    e.regler(1, "lfo2.lissage", 8);
    e.fil(1, 0, reg::source::lfo2, "filtre1.coupure", 70);
    Dessin::Point p[12];
    const double pas[7] = {0, 3, 6, 8, 11, 14, 16}, haut[6] = {1, 0.92, 0.8, 1, 0.92, 0.55};
    for (int i = 0; i < 6; i++) {
        p[2 * i] = {static_cast<float>(pas[i] / 16), static_cast<float>(haut[i]), -0.3f};
        p[2 * i + 1] = {static_cast<float>(pas[i + 1] / 16), 0, 0};
    }
    e.moteur().dessiner(1, 1, p, 12);
    e.note(1, 33, 110);
    ecouter("modulations", "wobble, LFO dessine sur la coupure", e.rendre(8));
}

ECOUTE(modulation_pompe) {
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "osc1.onde", 0);
    e.regler(0, "melange.osc1", 25);
    e.regler(0, "filtre1.actif", 1);
    e.regler(0, "filtre1.coupure", 1500);
    e.regler(0, "suiveur.relache", 300);
    e.regler(PISTE_BATTERIE, "tranche.volume", -8);
    e.fil(0, 0, reg::source::suiveur, "ampli.volume", -90);
    for (int n : {47, 54, 59, 62}) e.note(0, n, 100);
    Son tout;
    for (int k = 0; k < 12; k++) {
        if (k >= 4) e.frapper(0, 120);
        ajouter(tout, e.rendre(60.0 / 124));
    }
    ecouter("modulations", "pompe, un accord sous le kick", tout);
}

ECOUTE(modulation_vibrato) {
    Etabli e;
    voix_nue(e, 3);
    e.regler(3, "osc1.onde", 2);
    e.regler(3, "melange.osc1", 60);
    e.regler(3, "lfo1.vitesse", 5.5);
    e.regler(3, "lfo1.montee", 900);
    e.fil(3, 0, reg::source::lfo1, "osc1.fin", 0.8);
    e.moteur().regler(3, 0, reg::id::fil_sens, 1);
    Son tout;
    for (int n : {69, 72, 76, 81}) {
        e.note(3, n, 100);
        ajouter(tout, e.rendre(1.6));
        e.relacher(3, n);
    }
    ajouter(tout, e.rendre(0.5));
    ecouter("modulations", "vibrato qui monte", tout);
}
