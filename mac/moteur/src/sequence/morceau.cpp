// TakoTakt Atelier : ce que joue le séquenceur (voir morceau.h).
#include "sequence/morceau.h"

#include <algorithm>

namespace atelier::sequence {

namespace {

namespace id = reg::id;

static_assert(DIVISIONS.size() == 5 && FUTS * PAS == 2048);

// La cible d'un réglage scene.* ; −1 : ce n'en est pas un. Ils se suivent dans l'ordre des cibles.
constexpr int cible_de_scene(std::uint16_t i) noexcept [[clang::nonblocking]] {
    static_assert(id::scene_fut1 - id::scene_accords == CIBLE_FUT && id::scene_piste6 - id::scene_accords == CIBLE_DE_PLUS);
    static_assert(id::scene_piste8 - id::scene_accords == CIBLES - 1);
    return i >= id::scene_accords && i <= id::scene_piste8 ? i - id::scene_accords : -1;
}

// La piste dont un réglage scene.variation_* dit la variation ; −1 : ce n'en est pas un. Ils se suivent dans l'ordre des
// pistes.
constexpr int piste_de_variation(std::uint16_t i) noexcept [[clang::nonblocking]] {
    static_assert(id::scene_variation_piste8 - id::scene_variation_accords == PISTES - 1 && id::scene_variation_piste6 - id::scene_variation_accords == PISTES_DE_LA_DS);
    return i >= id::scene_variation_accords && i <= id::scene_variation_piste8 ? LES_PISTES[static_cast<std::size_t>(i - id::scene_variation_accords)] : -1;
}

// La suite dont un réglage morceau.nb_accords… dit combien elle a d'accords ; −1 : ce n'en est pas un. Celles d'après A se
// suivent, loin de la sienne.
constexpr int suite_du_nombre(std::uint16_t i) noexcept [[clang::nonblocking]] {
    static_assert(id::morceau_nb_accords_p - id::morceau_nb_accords_b == SUITES - 2);
    if (i == id::morceau_nb_accords) return 0;
    return i >= id::morceau_nb_accords_b && i <= id::morceau_nb_accords_p ? i - id::morceau_nb_accords_b + 1 : -1;
}

constexpr void poser_bit(std::uint16_t& masque, int bit, bool oui) noexcept [[clang::nonblocking]] {
    const auto b = static_cast<std::uint16_t>(1u << bit);
    masque = static_cast<std::uint16_t>(oui ? masque | b : masque & ~b);
}

// Une valeur déjà dans ses bornes, et arrondie si elle est entière (reg::borner).
constexpr std::uint8_t octet(double v) noexcept [[clang::nonblocking]] { return static_cast<std::uint8_t>(v); }

}  // namespace

Morceau::Morceau() noexcept {
    for (std::size_t i = 0; i < VERROUS; i++)
        verrous_[i].suivant = i + 1 < VERROUS ? static_cast<std::uint16_t>(i + 1) : AUCUN_VERROU;
    // Les valeurs par défaut du registre, à chaque adresse où elles vont. Ce qui n'est pas à nous passe.
    for (const reg::Reglage& r : reg::REGLAGES) {
        auto partout = [&](std::uint8_t t) {
            for (std::uint16_t rang = 0; reg::adresse_valide(r, t, rang) && regler(t, rang, r.code, r.defaut); rang++) {}
        };
        for (const std::uint8_t t : LES_PISTES) partout(t);
        partout(reg::tranche::morceau);
    }
}

bool Morceau::deplacer_scene(int de, int vers) noexcept [[clang::nonblocking]] {
    const auto n = static_cast<int>(scenes.size());
    if (de < 0 || vers < 0 || de >= n || vers >= n) return false;
    const Scene s = scenes[static_cast<std::size_t>(de)];
    for (int i = de; i != vers; i += de < vers ? 1 : -1) scenes[static_cast<std::size_t>(i)] = scenes[static_cast<std::size_t>(de < vers ? i + 1 : i - 1)];
    scenes[static_cast<std::size_t>(vers)] = s;
    return true;
}

bool Morceau::un_fut_seul() const noexcept [[clang::nonblocking]] {
    for (const std::uint8_t t : LES_PISTES)
        if (t != BATTERIE && futs_seuls[t] != 0 && est_un_kit(t)) return true;
    return false;
}

bool Morceau::s_entend(int voie, std::uint16_t jouent, std::uint16_t ecoutees) const noexcept [[clang::nonblocking]] {
    const int t = piste_de(voie);
    if (est_un_fut(voie)) {
        const int f = fut_de(voie);
        const int seuls = t == BATTERIE ? ecoutees >> CIBLE_FUT & 0xFF : futs_seuls[static_cast<std::size_t>(t)];
        if (seuls != 0) return (seuls >> f & 1) != 0;
        const bool coupe = t == BATTERIE ? (jouent >> (CIBLE_FUT + f) & 1) == 0 : (futs_muets[static_cast<std::size_t>(t)] >> f & 1) != 0;
        if (coupe) return false;
    }
    return ((ecoutees != 0 || un_fut_seul() ? ecoutees : jouent) >> cible_de_piste(t) & 1) != 0;
}

int Morceau::debut_de(int scene) const noexcept [[clang::nonblocking]] {
    int mesures = 0;
    for (std::size_t i = 0; i < scenes.size() && static_cast<int>(i) < scene; i++) mesures += std::max<int>(scenes[i].cycle, 1);
    return mesures;
}

bool Morceau::situer(std::uint8_t tranche, std::uint16_t pas_, int& voie, int& i) noexcept [[clang::nonblocking]] {
    if (est_instrument(tranche) && pas_ < PAS) {
        voie = voie_de(tranche);
        i = pas_;
        return true;
    }
    const int rang = pas_ - numero_de_la_frappe(tranche, 0);
    if (!est_piste(tranche) || rang >= FUTS * PAS) return false;
    voie = voie_du_fut(tranche, fut_du_rang(rang));
    i = pas_du_rang(rang);
    return true;
}

bool Morceau::regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t i, double valeur) noexcept [[clang::nonblocking]] {
    const reg::Reglage* r = reg::trouver(i);
    if (r == nullptr || !reg::adresse_valide(*r, tranche, rang)) return false;
    const double v = reg::borner(*r, valeur);
    if (const int cible = cible_de_scene(i); cible >= 0) {
        poser_bit(scenes[rang].jouent, cible, v != 0);
        return true;
    }
    if (const int piste = piste_de_variation(i); piste >= 0) {
        scenes[rang].variations[static_cast<std::size_t>(piste)] = octet(v);
        return true;
    }
    if (const int suite = suite_du_nombre(i); suite >= 0) {
        nb_accords[static_cast<std::size_t>(suite)] = octet(v);
        return true;
    }
    switch (i) {
        case id::morceau_tempo: tempo = v; return true;
        case id::morceau_swing: swing = v; return true;
        case id::morceau_depart: depart = octet(v); return true;
        case id::morceau_horloge: externe = v != 0; return true;
        case id::morceau_envoi_horloge: envoi_horloge = v != 0; return true;
        case id::morceau_nb_scenes: nb_scenes = octet(v); return true;
        case id::morceau_repart: repart = v != 0; return true;
        case id::accord_fondamentale: accords[rang].fondamentale = octet(v); return true;
        case id::accord_qualite: accords[rang].qualite = octet(v); return true;
        case id::accord_renversement: accords[rang].renversement = octet(v); return true;
        case id::accord_voicing: accords[rang].voicing = octet(v); return true;
        case id::accord_octave: accords[rang].octave = static_cast<std::int8_t>(v); return true;
        case id::accord_duree: accords[rang].duree = octet(v); return true;
        case id::scene_cycle: scenes[rang].cycle = octet(v); return true;
        case id::scene_energie: scenes[rang].energie = v; return true;
        case id::scene_tempo: scenes[rang].tempo = v; return true;
        case id::scene_suite: scenes[rang].suite = octet(v); return true;
        case id::fut_jeu_longueur: boucles[tranche][rang] = octet(v); return true;
        case id::fut_jeu_decalage: retards[tranche][rang] = v; return true;
        case id::fut_huit_accord:
            // À la batterie, qui en fait le son : ici, on ne fait que le savoir.
            accords_des_futs[tranche][rang] = v;
            return false;
        case id::fut_jeu_muet:
        case id::fut_jeu_solo:
            if (tranche == BATTERIE) {
                poser_bit(i == id::fut_jeu_muet ? muets : seules, CIBLE_FUT + rang, v != 0);
            } else {
                std::uint8_t& futs = (i == id::fut_jeu_muet ? futs_muets : futs_seuls)[tranche];
                futs = static_cast<std::uint8_t>(v != 0 ? futs | 1u << rang : futs & ~(1u << rang));
            }
            return true;
        case id::piste_sorte:
            // La batterie est un kit quoi qu'il dise.
            if (tranche != BATTERIE) poser_bit(kits, tranche, v != 0);
            return true;
        case id::piste_imprime:
            poser_bit(imprimees, tranche, v != 0);
            return true;
        case id::piste_machine: poser_bit(machines, tranche, v != 0); return true;
        case id::piste_entree: poser_bit(branchees, tranche, v != 0); return true;
        case id::piste_canal: canaux[tranche] = octet(v - 1); return true;
        case id::piste_cc1:
        case id::piste_cc2:
        case id::piste_cc3:
        case id::piste_cc4:
        case id::piste_cc5:
        case id::piste_cc6:
        case id::piste_cc7:
        case id::piste_cc8: controles[tranche][static_cast<std::size_t>(i - id::piste_cc1)] = octet(v); return true;
        case id::tranche_muet:
        case id::tranche_solo:
            // Celles des retours et du général ne regardent que le mixage.
            if (!est_piste(tranche)) return false;
            poser_bit(i == id::tranche_muet ? muets : seules, cible_de_piste(tranche), v != 0);
            return true;
        default: break;
    }
    if (r->portee == reg::Portee::piste) {
        Motif& m = motifs[tranche];
        switch (i) {
            case id::motif_sens: m.sens = static_cast<Sens>(v); return true;
            case id::motif_octaves: m.octaves = octet(v); return true;
            case id::motif_longueur: m.longueur = octet(v); return true;
            case id::motif_division: m.division = octet(v); return true;
            case id::motif_suit: m.suit = v != 0; return true;
            case id::motif_humain: m.humain = v; return true;
            case id::motif_swing: m.swing = v; return true;
            case id::motif_transposition: m.transposition = static_cast<std::int8_t>(v); return true;
            case id::motif_egrenage: m.egrenage = v; return true;
            case id::motif_octave: m.octave = static_cast<std::int8_t>(v); return true;
            case id::motif_energie: m.energie = v; return true;
            case id::motif_relance: m.relance = octet(v); return true;
            case id::motif_depart: m.depart = octet(v); return true;
            default: return false;
        }
    }
    int voie = 0, k = 0;
    if (r->portee != reg::Portee::pas && r->portee != reg::Portee::frappe) return false;
    if (!situer(tranche, r->portee == reg::Portee::frappe ? numero_de_la_frappe(tranche, rang) : rang, voie, k)) return false;
    Pas& p = pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(k)];
    switch (i) {
        case id::pas_actif:
        case id::frappe_actif: p.actif = v != 0; return true;
        case id::pas_velocite:
        case id::frappe_velocite: p.velocite = octet(v); return true;
        case id::pas_chance:
        case id::frappe_chance: p.chance = v; return true;
        case id::pas_roulement:
        case id::frappe_roulement: p.roulement = octet(v); return true;
        case id::pas_elan:
        case id::frappe_elan: p.elan = v; return true;
        case id::pas_decalage:
        case id::frappe_decalage: p.decalage = v; return true;
        case id::pas_condition:
        case id::frappe_condition: p.condition = octet(v); return true;
        case id::pas_note: p.note = octet(v); return true;
        case id::pas_duree: p.duree = octet(v); return true;
        case id::pas_part: p.part = v; return true;
        case id::pas_glisse: p.glisse = v != 0; return true;
        case id::pas_degre: p.degre = octet(v); return true;
        default: return false;
    }
}

bool Morceau::ajouter(std::uint16_t& premier, std::uint16_t rang, std::uint16_t i, double valeur) noexcept [[clang::nonblocking]] {
    std::uint16_t* lien = &premier;
    for (; *lien != AUCUN_VERROU; lien = &verrous_[*lien].suivant) {
        Verrou& x = verrous_[*lien];
        if (x.id == i && x.rang == rang) {
            x.valeur = valeur;
            return true;
        }
    }
    if (libre_ == AUCUN_VERROU) return false;
    const std::uint16_t neuf = libre_;
    libre_ = verrous_[neuf].suivant;
    verrous_[neuf] = {valeur, rang, i, AUCUN_VERROU};
    *lien = neuf;
    return true;
}

bool Morceau::retirer(std::uint16_t& premier, std::uint16_t rang, std::uint16_t i) noexcept [[clang::nonblocking]] {
    for (std::uint16_t* lien = &premier; *lien != AUCUN_VERROU; lien = &verrous_[*lien].suivant) {
        const std::uint16_t ici = *lien;
        if (verrous_[ici].id != i || verrous_[ici].rang != rang) continue;
        *lien = verrous_[ici].suivant;
        verrous_[ici].suivant = libre_;
        libre_ = ici;
        return true;
    }
    return false;
}

bool Morceau::verrouiller(std::uint8_t tranche, std::uint16_t pas_, std::uint16_t rang, std::uint16_t i,
                          double valeur) noexcept [[clang::nonblocking]] {
    const reg::Reglage* r = reg::trouver(i);
    int voie = 0, k = 0;
    if (r == nullptr || !r->se_verrouille || !reg::adresse_valide(*r, tranche, rang) || !situer(tranche, pas_, voie, k) || !a_lui(*r, est_un_fut(voie)))
        return false;
    return ajouter(pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(k)].verrous, rang, i, reg::borner(*r, valeur));
}

bool Morceau::deverrouiller(std::uint8_t tranche, std::uint16_t pas_, std::uint16_t rang,
                            std::uint16_t i) noexcept [[clang::nonblocking]] {
    int voie = 0, k = 0;
    return situer(tranche, pas_, voie, k) && retirer(pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(k)].verrous, rang, i);
}

bool Morceau::retenir(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t i, double valeur) noexcept [[clang::nonblocking]] {
    const reg::Reglage* r = reg::trouver(i);
    if (r == nullptr || !r->se_verrouille || !est_piste(tranche) || !reg::adresse_valide(*r, tranche, rang)) return false;
    // Ce qu'il en est de l'instrument et du kit d'une même piste se voit en jouant : elle change de sorte, la scène non.
    if (scene < 0 || scene >= static_cast<int>(scenes.size()) || (tranche == BATTERIE && !a_lui(*r, true))) return false;
    return ajouter(scenes[static_cast<std::size_t>(scene)].sons[tranche], rang, i, reg::borner(*r, valeur));
}

bool Morceau::oublier(int scene, std::uint8_t tranche, std::uint16_t rang, std::uint16_t i) noexcept [[clang::nonblocking]] {
    return scene >= 0 && scene < static_cast<int>(scenes.size()) && est_piste(tranche) && retirer(scenes[static_cast<std::size_t>(scene)].sons[tranche], rang, i);
}

}  // namespace atelier::sequence
