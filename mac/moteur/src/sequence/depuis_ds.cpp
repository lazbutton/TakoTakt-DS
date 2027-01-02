// TakoTakt Atelier : le morceau d'un projet de la DS (voir depuis_ds.h).
#include "sequence/depuis_ds.h"

namespace atelier::sequence {

namespace {

namespace id = reg::id;

// L'octave 3 de la DS est celle de C3 = 60, le 0 de l'Atelier.
constexpr int OCTAVE_DS = 3;

static_assert(BATTERIE == PISTE_BATTERIE && IMPULSIONS_NOIRE == PPQN && PAS_PAR_MOITIE == PAS_MAX && ACCORDS == NB_ACCORDS && SUITES >= NB_PROGRESSIONS);
static_assert(static_cast<int>(Sens::monte) == ARP_HAUT && static_cast<int>(Sens::descend) == ARP_BAS &&
              static_cast<int>(Sens::aller_retour) == ARP_HAUT_BAS && static_cast<int>(Sens::hasard) == ARP_HASARD);

}  // namespace

void dire_projet_ds(const projet_t& p,
                    const std::function<void(std::uint8_t, std::uint16_t, std::uint16_t, double)>& dire) {
    constexpr std::uint8_t morceau = reg::tranche::morceau;
    dire(morceau, 0, id::morceau_tempo, p.tempo);
    dire(morceau, 0, id::morceau_swing, p.swing);
    dire(morceau, 0, id::morceau_nb_accords, p.nb_accords);
    dire(morceau, 0, id::morceau_nb_scenes, p.nb_scenes);
    dire(morceau, 0, id::morceau_horloge, p.horloge);
    dire(morceau, 0, id::morceau_envoi_horloge, p.envoi_horloge);
    dire(morceau, 0, id::morceau_depart, p.depart);
    // Ses progressions sont les huit premières suites ; celle qui n'est pas écrite ne se dit pas.
    for (int g = 0; g < NB_PROGRESSIONS; g++) {
        const int n = *projet_nb_accords(&p, g);
        if (g > 0 && n > 0) dire(morceau, 0, static_cast<std::uint16_t>(id::morceau_nb_accords_b + g - 1), n);
        for (int k = 0; k < n; k++) {
            const accord_t& a = projet_accords(&p, g)[k];
            const auto i = static_cast<std::uint16_t>(rang_d_accord(g, k));
            dire(morceau, i, id::accord_fondamentale, a.fond);
            dire(morceau, i, id::accord_qualite, a.qualite);
            dire(morceau, i, id::accord_renversement, a.renv);
            dire(morceau, i, id::accord_voicing, a.voicing);
            dire(morceau, i, id::accord_octave, a.octave - OCTAVE_DS);
            dire(morceau, i, id::accord_duree, a.duree);
        }
    }
    for (std::uint16_t i = 0; i < p.nb_scenes; i++) {
        const scene_t& s = p.scenes[i];
        dire(morceau, i, id::scene_cycle, s.cycle);
        if (const int g = projet_progression(&p, i); g != 0) dire(morceau, i, id::scene_suite, g);
        // Les huit bits de la DS : les quatre pistes, la batterie, ses trois fûts.
        for (int b = 0; b < CIBLE_FUT + NB_FUTS; b++)
            dire(morceau, i, static_cast<std::uint16_t>(id::scene_accords + b), s.jouent >> b & 1);
    }

    for (std::uint8_t t = 0; t < NB_PISTES; t++) {
        const piste_t& pi = p.pistes[t];
        // Ce que joue chaque piste : le tableau de PROJET.md.
        dire(t, 0, id::motif_suit, t == PISTE_MELODIE ? 0 : 1);
        dire(t, 0, id::motif_sens,
             t == PISTE_ACCORDS ? static_cast<double>(Sens::accord)
                                : (t == PISTE_ARPEGE ? pi.mode : static_cast<double>(Sens::joue)));
        dire(t, 0, id::motif_longueur, pi.longueur);
        dire(t, 0, id::motif_octave, pi.octave);
        if (t == PISTE_ACCORDS) dire(t, 0, id::motif_egrenage, pi.mode * 60000.0 / (p.tempo * PPQN));
        if (t == PISTE_ARPEGE) dire(t, 0, id::motif_octaves, pi.etendue);
        dire(t, 0, id::tranche_muet, pi.muet);
        for (std::uint16_t i = 0; i < pi.longueur; i++) {
            const pas_t& s = pi.pas[i];
            dire(t, i, id::pas_actif, s.on);
            dire(t, i, id::pas_velocite, s.vel);
            dire(t, i, id::pas_duree, s.duree);
            dire(t, i, id::pas_chance, s.prob);
            if (t == PISTE_MELODIE) dire(t, i, id::pas_note, s.val);
            if (t == PISTE_BASSE) dire(t, i, id::pas_degre, s.val);
        }
    }

    const batterie_t& b = p.batterie;
    dire(BATTERIE, 0, id::motif_longueur, b.longueur);
    dire(BATTERIE, 0, id::tranche_muet, b.muet);
    for (std::uint16_t f = 0; f < NB_FUTS; f++) {
        dire(BATTERIE, f, id::fut_jeu_muet, b.muets >> f & 1);
        for (std::uint16_t i = 0; i < b.longueur; i++) {
            const pas_t& s = b.pas[f][i];
            const auto rang = static_cast<std::uint16_t>(rang_de_la_frappe(f, i));
            dire(BATTERIE, rang, id::frappe_actif, s.on);
            dire(BATTERIE, rang, id::frappe_velocite, s.vel);
            dire(BATTERIE, rang, id::frappe_chance, s.prob);
            // Un pas de batterie compte ses frappes là où une piste compte sa durée (pas_t.duree, FRAPPES_MAX).
            dire(BATTERIE, rang, id::frappe_roulement, s.duree);
        }
    }
}

void remplir_depuis_ds(const projet_t& p, Morceau& m) {
    dire_projet_ds(p, [&m](std::uint8_t tranche, std::uint16_t rang, std::uint16_t i, double v) { m.regler(tranche, rang, i, v); });
}

}  // namespace atelier::sequence
