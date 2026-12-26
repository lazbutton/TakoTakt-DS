// TakoTakt Atelier : les sons du Lab (.son) que nomme un projet de la DS : leur lecture, et la console qui les joue.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>

extern "C" {
#include "grain.h"
#include "projet.h"
}

#include "ds/niveaux.h"
#include "ds/outils_ds.h"
#include "ds/son_d_essai.h"
#include "ds/sons_coeur.h"

using namespace atelier;
using namespace atelier::essais;
using ds::ConsoleDS;
using ds::SonDuLab;
using ds::SonsDuLab;

namespace {

// Un projet où seule la piste Accords joue, un accord par mesure, et nomme « essai ».
projet_t un_projet() {
    projet_t p;
    projet_vide(&p);
    p.pistes[PISTE_ACCORDS].pas[0].on = 1;
    p.pistes[PISTE_ACCORDS].pas[0].duree = 12;
    std::strcpy(p.samples[PISTE_ACCORDS], "Essai");
    return p;
}
std::vector<std::uint8_t> octets_de_projet(const projet_t& p) {
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    return {o, o + sizeof p};
}
std::vector<std::int16_t> joue(const projet_t& p, const SonsDuLab& sons, std::size_t n = 1000) {
    ConsoleDS c;
    VERIFIER(c.charger(octets_de_projet(p), sons));
    c.lire(0);
    return blocs(c, n);
}

}  // namespace

ESSAI(ds_sons_un_son_du_lab_se_relit) {
    const std::vector<std::uint8_t> o = son_d_essai({.racines = {48, 60, 72}, .canaux = 2});
    const auto son = SonDuLab::lire(o);
    VERIFIER(son != nullptr);
    if (!son) return;
    const sample_t& s = son->coeur().sample;
    VERIFIER(s.nb_zones == 3 && s.canaux == 2 && s.frequence == SAMPLE_FREQ_DEMI && s.zones[1].racine == 60 && s.zones[1].boucle > 8000);
    // Coupé, abîmé d'un octet, d'une version à venir, vide, ou un patch seul : rien.
    VERIFIER(SonDuLab::lire({o.data(), o.size() - 4}) == nullptr && SonDuLab::lire({}) == nullptr);
    for (const std::size_t ou : {std::size_t{4}, std::size_t{70}, o.size() / 2, o.size() - 2}) {
        std::vector<std::uint8_t> x = o;
        x[ou] ^= 0x10;
        VERIFIER(SonDuLab::lire(x) == nullptr);
    }
    // Le nom d'un fichier de la carte : sans égard à la casse.
    SonsDuLab sons;
    sons.poser("Ma_Prise", son);
    VERIFIER(sons.de("ma_prise") == son && sons.de("une_autre") == nullptr && sons.de("") == nullptr);
    sons.poser("ma_prise", nullptr);
    VERIFIER(sons.vide());
}

ESSAI(ds_sons_la_console_joue_ceux_du_projet) {
    SonsDuLab sons;
    sons.poser("essai", SonDuLab::lire(son_d_essai({.racines = {43, 55, 67}})));
    const projet_t p = un_projet();
    projet_t sans = p;
    sans.samples[PISTE_ACCORDS][0] = 0;
    const auto avec = joue(p, sons), encore = joue(p, sons), oscillateurs = joue(sans, sons), absent = joue(p, {});
    VERIFIER(!muet(avec) && premier_ecart(avec, encore) == -1);
    VERIFIER(premier_ecart(avec, oscillateurs) != -1);
    // Celui qui manque : comme sur une DS dont la carte ne l'a pas, la piste joue ses oscillateurs.
    VERIFIER(premier_ecart(absent, oscillateurs) == -1);
}

ESSAI(ds_sons_les_niveaux_ne_changent_rien_aux_nuages) {
    // Chaque piste se recalcule seule pour ses niveaux, et tout est remis : le mélange n'en change pas d'un échantillon,
    // grains compris (un nuage par note, ou un seul pour la piste ; et l'écho granulaire).
    SonsDuLab sons;
    sons.poser("essai", SonDuLab::lire(son_d_essai({.racines = {43, 55, 67}})));
    for (const bool partage : {false, true}) {
        projet_t p = un_projet();
        grain_prereglage(NUAGE_ESSAIM, p.grains[PISTE_ACCORDS]);
        p.grains[PISTE_ACCORDS][G_LECTURE] = LECTURE_GRAINS;
        p.grains[PISTE_ACCORDS][G_NUAGE] = partage ? 1 : 0;
        p.pistes[PISTE_ACCORDS].patch.p[P_ECHO] = 80;
        p.echo_grain[EG_PART] = 100;
        p.echo_grain[EG_TAILLE] = 60;
        p.echo_retour = 90;
        p.echo_niveau = 110;
        for (int i = 0; i < 16; i += 2) p.batterie.pas[0][i].on = 1;
        const auto seul = joue(p, sons, 1500);
        ConsoleDS c;
        c.charger(octets_de_projet(p), sons);
        c.lire(0);
        ds::NiveauxDS niveaux;
        ds::Mesures m;
        std::vector<std::int16_t> mesure(seul.size());
        double accords = 0;
        for (std::size_t b = 0; b < 1500; b++) {
            c.rendre(&mesure[b * 2 * ds::BLOC_DS]);
            niveaux.mesurer(&mesure[b * 2 * ds::BLOC_DS], m);
            accords = std::max(accords, m.tranches[PISTE_ACCORDS][0].crete);
        }
        VERIFIER(accords > 0.01 && premier_ecart(seul, mesure) == -1);
    }
}
