// TakoTakt Atelier : les sons de la DS dans le moteur Atelier, tels quels (S14). Les essais courants : les
// conversions contre le cœur de la DS, un échantillon de sons contre la console, le kit, l'écho, le champ
// « atelier » de l'import. La comparaison entière (257 sons, six jeux) est dans tableau.cpp.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

#include "batterie/outils_batterie.h"
#include "essai.h"
#include "outils/lecture.h"
#include "registre_gen.h"
#include "tels_quels/comparaison.h"

extern "C" {
#include "synthe_interne.h"
}

using namespace atelier;
using namespace atelier::tels_quels;
using atelier::essais::Json;
using atelier::outils::Fil;
using atelier::outils::SonAtelier;
namespace id = atelier::reg::id;

namespace {

// La valeur d'un réglage dans ce que rend l'import (il y est toujours, valeurs par défaut comprises).
double de(const std::vector<outils::Valeur>& v, std::uint16_t code) {
    for (const outils::Valeur& x : v)
        if (x.id == code) return x.valeur;
    essais::echec(__FILE__, __LINE__, std::string("l'import ne pose pas ") + reg::trouver(code)->id);
    return 0;
}

// La quantité d'un fil (0 s'il n'y est pas).
double fil(const SonAtelier& s, std::uint8_t source, std::uint16_t cible) {
    for (const Fil& f : s.fils)
        if (f.source == source && f.cible == cible) return f.quantite;
    return 0;
}

std::string ecrit(double v) {
    char t[24];
    if (v == SANS) return "   sans";
    std::snprintf(t, sizeof t, "%+7.2f", v);
    return t;
}

void ligne(const char* nom, const Ecarts& e) {
    std::printf("    %-14s %s c  %s dB  %s dB  %s dB (%3d %s)  en plus %s%s\n", nom, ecrit(e.hauteur).c_str(), ecrit(e.niveau).c_str(),
                ecrit(e.enveloppe).c_str(), ecrit(e.harmoniques).c_str(), e.raies, e.en_bandes ? "bandes" : "raies", ecrit(e.en_plus).c_str(),
                e.muet ? "  MUET" : (tient(e) ? "" : "  <<<"));
}

// Le son que demande l'environnement : TELS_QUELS_SON (un nom de son d'usine, « hasard:12 » ou « depouille:112 ») et
// TELS_QUELS_CHANGE (« 15=127,4=0 » : des réglages P_… posés par leur rang).
bool son_demande(patch_t& p) {
    const char* seul = std::getenv("TELS_QUELS_SON");
    if (seul == nullptr) return false;
    const std::string nom = seul;
    if (nom.rfind("hasard:", 0) == 0) p = son_au_hasard(static_cast<std::uint64_t>(std::atoll(nom.c_str() + 7)));
    else if (nom.rfind("depouille:", 0) == 0) p = son_depouille(son_au_hasard(static_cast<std::uint64_t>(std::atoll(nom.c_str() + 10))));
    else p = PREREGLAGES[prereglage_nomme(seul)].patch;
    if (const char* c = std::getenv("TELS_QUELS_CHANGE"); c != nullptr) {
        const char* q = c;
        while (*q != 0) {
            char* fin = nullptr;
            const long rang = std::strtol(q, &fin, 10);
            if (*fin != '=') break;
            const long valeur = std::strtol(fin + 1, &fin, 10);
            if (rang >= 0 && rang < NB_PARAMS) p.p[rang] = static_cast<std::uint8_t>(valeur);
            q = *fin == ',' ? fin + 1 : fin;
        }
    }
    return true;
}

Jeu jeu_demande() {
    Jeu jeu;
    if (const char* n = std::getenv("TELS_QUELS_NOTE"); n != nullptr) jeu.note = std::atoi(n);
    if (const char* v = std::getenv("TELS_QUELS_VELOCITE"); v != nullptr) jeu.velocite = std::atoi(v);
    return jeu;
}

const patch_t& usine(const char* nom) { return PREREGLAGES[prereglage_nomme(nom)].patch; }

}  // namespace

// ---- Les conversions : ce que pose l'import, contre ce que le cœur de la DS tire des mêmes réglages
// (« cuire » : ce que lit son calcul du son). Les 57 sons d'usine et 200 sons au hasard.
ESSAI(tels_quels_les_conversions_retombent_sur_le_coeur) {
    synthe_init();
    const double accord = outils::accord_de_la_console();
    VERIFIER_PROCHE(accord, -2.0883, 0.0002);
    int sons = 0;
    for (int n = 0; n < NB_PREREGLAGES + 200; n++) {
        const patch_t p = n < NB_PREREGLAGES ? PREREGLAGES[n].patch : son_au_hasard(static_cast<std::uint64_t>(n));
        synthe_patch(0, &p);
        const cuit_t& c = S.pistes[0].c;
        const SonAtelier a = outils::importer_son(p.p, 100);
        const bool fm = c.mode == MODE_FM;
        sons++;
        // Les oscillateurs : l'écart du second (au 256e de demi-ton), le mélange (sur 128), la largeur d'un carré.
        VERIFIER_PROCHE(de(a.son, id::osc2_demi_tons) * 256 + (de(a.son, id::osc2_fin) - accord) * 256 / 100, c.ecart2, 1e-6);
        VERIFIER_PROCHE(de(a.son, id::osc1_fin), accord, 1e-9);
        VERIFIER_PROCHE(de(a.son, id::melange_osc1) * 1.28, c.m1, 1e-9);
        VERIFIER_PROCHE(de(a.son, id::melange_osc2) * 1.28, c.m2, 1e-9);
        VERIFIER(de(a.son, id::melange_mode) == c.mode && de(a.son, id::melange_jeu) == c.jeu);
        for (const std::uint16_t quantite : {id::osc1_quantite, id::osc2_quantite}) {
            const std::uint16_t torsion = static_cast<std::uint16_t>(quantite - 1);
            if (de(a.son, torsion) == 0) continue;
            VERIFIER_PROCHE((0.5 - 0.45 * de(a.son, quantite) / 100) * 65536, c.largeur, 1e-6);
            VERIFIER_PROCHE(-fil(a, reg::source::lfo1, quantite) * 0.45 * 65536 / 100, c.lfo_largeur, 1e-6);
        }
        // Un carré qui s'entend a sa largeur ; en FM la porteuse n'en a pas.
        if (c.forme2 == FORME_CARRE && (p.p[P_LARGEUR] != 0 || p.p[P_LFO_LARGEUR] != 0)) VERIFIER(de(a.son, id::osc2_torsion) == 5);
        if (fm) VERIFIER(de(a.son, id::osc1_torsion) == 0 && de(a.son, id::osc1_onde) != 4 && de(a.son, id::osc2_phase) == 1);
        if (c.mode == MODE_SYNC) VERIFIER(de(a.son, id::osc2_onde) != 4);     // 4 : l'onde Bruit
        // L'unisson.
        VERIFIER(de(a.son, id::osc1_unisson) == c.unisson + 1 && de(a.son, id::osc2_unisson) == c.unisson + 1);
        VERIFIER_PROCHE(de(a.son, id::osc1_ecart) * 256 / 100, c.ecart_uni, 1e-9);
        VERIFIER_PROCHE(de(a.son, id::osc2_stereo) * 1.28, c.stereo, 1e-9);
        // La FM : l'indice et ce que l'enveloppe y ajoute (2^18 : 100 %) ; ailleurs l'enveloppe mène la hauteur.
        if (fm) {
            VERIFIER_PROCHE(de(a.son, id::melange_fm) * 2621.44, c.fm, 1e-6);
            VERIFIER_PROCHE(fil(a, reg::source::env_filtre, id::melange_fm) * 2621.44, c.env_mod, 1e-6);
            VERIFIER(fil(a, reg::source::env_filtre, id::osc2_fin) == 0);
        } else {
            VERIFIER_PROCHE(fil(a, reg::source::env_filtre, id::osc2_fin) * 48 * 2.56, c.env_mod, 1e-6);
            VERIFIER_PROCHE(fil(a, reg::source::env_filtre, id::osc1_fin) * 48 * 2.56, c.mode == MODE_SYNC ? 0 : c.env_mod, 1e-6);
        }
        // Le LFO : le vibrato (au 256e de demi-ton), le trémolo (sur 32 768).
        VERIFIER_PROCHE(fil(a, reg::source::lfo1, id::osc1_fin) * 48 * 2.56, c.lfo_hauteur, 1e-6);
        VERIFIER_PROCHE(fil(a, reg::source::lfo1, id::osc2_fin) * 48 * 2.56, c.lfo_hauteur, 1e-6);
        VERIFIER_PROCHE(fil(a, reg::source::lfo1, id::ampli_volume) * 327.68, c.tremolo, 1e-6);
        // Le volume : celui du son (sur 32 768) fois celui du projet (200 sur 512).
        const double gain = c.volume / 32768.0 * 200 / 512;
        VERIFIER_PROCHE(de(a.tranche, id::tranche_volume), gain > 0 ? std::max(-90.0, 20 * std::log10(gain)) : -90.0, 1e-9);
        // La vélocité, pour trois frappes : 32 767 − (127 − v) × P_VELOCITE × 2.
        for (int v : {1, 64, 127}) VERIFIER_PROCHE(1 - de(a.son, id::ampli_velocite) / 100 * (1 - v / 127.0), (32768 - (((127 - v) * c.vel) << 1)) / 32768.0, 1e-9);
        // Le pano (une balance, sur 128) et l'envoi vers l'écho.
        const double pano = de(a.tranche, id::tranche_pano) / 100;
        VERIFIER_PROCHE((pano > 0 ? 1 - pano : 1) * 128, c.pan_g, 1e-9);
        VERIFIER_PROCHE((pano < 0 ? 1 + pano : 1) * 128, c.pan_d, 1e-9);
        VERIFIER_PROCHE(de(a.tranche, id::tranche_envoi_echo) * 1.28, c.echo, 1e-9);
        // Le filtre : un type DS, le second éteint.
        VERIFIER(de(a.son, id::filtre1_type) == 7 + c.filtre && de(a.son, id::filtre1_actif) == 1 && de(a.son, id::filtre2_actif) == 0);
    }
    VERIFIER(sons == 257);
}

// ---- Un échantillon de sons contre la console : les quatre visées de la fiche, sur C3 et sur E1 ou C5.
// Des sons de chaque sorte (deux oscillateurs désaccordés, FM, Sync, Anneau, carrés dont le LFO mène la
// largeur, vibrato, sous-oscillateur, saturation, unisson de trois voix) qui tiennent sur les six jeux du
// tableau ; ceux qui s'écartent, et pourquoi, sont dans l'essai suivant et dans LISEZMOI.md.
ESSAI(tels_quels_un_echantillon_dans_les_visees) {
    struct Cas {
        const char* nom;
        int autre_note;
    };
    for (const Cas& cas : {Cas{"Pad chaud", 40}, Cas{"Super scie", 40}, Cas{"Pad FM", 84}, Cas{"Pad PWM", 84}, Cas{"Basse ronde", 40}, Cas{"Basse FM", 40},
                           Cas{"Basse sync", 40}, Cas{"Piano FM", 84}, Cas{"Sync lead", 84}, Cas{"Cuivres", 40}, Cas{"Flûte", 84}, Cas{"Métal", 84}}) {
        for (const Jeu& jeu : {Jeu{60, 110}, Jeu{cas.autre_note, 50}}) {
            const Ecarts e = comparer(usine(cas.nom), jeu);
            if (!tient(e)) ligne(cas.nom, e);
            VERIFIER(!e.muet && e.niveau != SANS && e.enveloppe != SANS && e.harmoniques != SANS && e.raies > 0);
            if (e.hauteur != SANS) VERIFIER(std::fabs(e.hauteur) <= VISEE_HAUTEUR);
            VERIFIER(std::fabs(e.niveau) <= VISEE_NIVEAU);
            VERIFIER(std::fabs(e.enveloppe) <= VISEE_ENVELOPPE);
            VERIFIER(std::fabs(e.harmoniques) <= VISEE_HARMONIQUES);
        }
    }
}

// ---- Un unisson de la DS : des voix entières (S35). Chacune a son sous-oscillateur, son bruit, sa
// saturation et son filtre. Avant, l'Atelier saturait leur somme devant un seul filtre, avec un seul
// sous-oscillateur au centre : Reese y sortait de 12,6 dB de sa visée d'enveloppe, Accordéon de 5, Stab quinte de 2.
ESSAI(tels_quels_un_unisson_a_ses_voix_entieres) {
    // Chacun sur le jeu où il s'écartait le plus, et sur C3.
    const std::pair<const char*, Jeu> jeux[] = {{"Reese", Jeu{60, 110}}, {"Accordéon", Jeu{84, 110}}, {"Accordéon", Jeu{60, 110}}, {"Stab quinte", Jeu{40, 50}},
                                                {"Stab quinte", Jeu{60, 110}}};
    for (const auto& [nom, jeu] : jeux) {
        const Ecarts e = comparer(usine(nom), jeu);
        ligne(nom, e);
        VERIFIER(tient(e));
    }
    // Sans les voix entières (melange.unisson « Oscillateurs »), c'est le son d'avant : la somme saturée.
    Options o;
    o.voix_entieres = false;
    VERIFIER(!tient(comparer(usine("Reese"), Jeu{60, 110}, o)));
}

// ---- Les écarts connus : ce qui ne se traduit pas tel quel sort bien des visées, et y revient dès qu'on
// l'ôte.
ESSAI(tels_quels_les_ecarts_connus_ont_leur_raison) {
    // Clave sur C5 : un clic de FM de quelques millisecondes. Dans la console du moteur, l'onde part 0,7 ms
    // après son enveloppe (ses oscillateurs fins) et le clic sonne plus fort ; sur la DS elle-même, non.
    const Jeu aigu{84, 110};
    VERIFIER(!tient(comparer(usine("Clave"), aigu)));
    Options ds;
    ds.oscillateurs_fins = false;
    VERIFIER(tient(comparer(usine("Clave"), aigu, ds)));
}

// ---- Le kit : le volume du kit et celui du projet vont au volume de la tranche ; une frappe sort alors au
// niveau de la console.
ESSAI(tels_quels_le_kit_au_niveau_de_la_console) {
    for (const auto& [volume_kit, volume_projet] : {std::pair{100, 100}, std::pair{80, 90}, std::pair{112, 60}}) {
        batterie_t kit{};
        kit.volume = static_cast<std::uint8_t>(volume_kit);
        kit.envoi = 100;
        const outils::KitAtelier k = outils::importer_kit(kit, volume_projet);
        for (int f = 0; f < NB_FUTS; f++) {
            const batterie::ReglagesDs r = batterie::reglages_ds_neufs(f);
            const std::uint8_t son[NB_SONS_FUT] = {static_cast<std::uint8_t>(r.accord), static_cast<std::uint8_t>(r.declin), static_cast<std::uint8_t>(r.timbre),
                                                   static_cast<std::uint8_t>(r.volume)};
            synthe_init();
            synthe_processeur(PROC_MAX);
            synthe_batterie(f, 0, son);
            synthe_batterie_kit(volume_kit, 100);
            synthe_volume(volume_projet);
            // Le volume général glisse vers sa valeur : le temps qu'il y arrive.
            std::int16_t bloc[2 * BLOC];
            synthe_note_on(0, 60, 1);
            for (int b = 0; b < 600; b++) synthe_bloc(bloc);
            synthe_note_off(0, 60);
            for (int b = 0; b < 400; b++) synthe_bloc(bloc);
            synthe_frappe(f, 100, 0);
            banc::Signal console;
            for (int b = 0; b < 700; b++) {
                synthe_bloc(bloc);
                for (int i = 0; i < BLOC; i++) console.push_back(bloc[2 * i] / 32768.0);
            }
            banc::Etabli e;
            banc::poser(e, f, banc::tel_quel(0, r));
            e.regler(4, "tranche.volume", de(k.tranche, id::tranche_volume));
            e.frapper(f, 100);
            const banc::Son ici = e.rendre(0.8);
            const double console_db = banc::energie_db(console) - 10 * std::log10(33513982.0 / 1024), ici_db = banc::energie_db(ici.g) - 10 * std::log10(48000.0);
            // 0,3 dB : la marge de l'essai de la batterie (le charley a de quoi au-dessus de 15 kHz). Et
            // 0,15 : la console arrondit vers le bas le gain d'une frappe après le volume du kit (une
            // unité sur 39 à 76 ici), ce que le volume d'une tranche ne fait pas.
            VERIFIER_PROCHE(ici_db, console_db, 0.45);
        }
    }
    // L'envoi d'un fût : le sien fois celui du kit, et le gain que la tranche lui retire.
    batterie_t kit{};
    kit.volume = 100;
    kit.envoi = 50;
    kit.echo[1] = 127;
    VERIFIER_PROCHE(de(outils::importer_kit(kit, 100).futs[1], id::fut_couleur_echo), 50, 0.05);
    VERIFIER(de(outils::importer_kit(kit, 100).futs[0], id::fut_couleur_echo) == 0);
    VERIFIER(de(outils::importer_kit(kit, 100).tranche, id::tranche_volume) == 0);
    VERIFIER_PROCHE(de(outils::importer_kit(kit, 50).futs[1], id::fut_couleur_echo), 25, 0.05);
    VERIFIER_PROCHE(de(outils::importer_kit(kit, 50).tranche, id::tranche_volume), 20 * std::log10(0.5), 1e-9);
}

// ---- Les couches d'un fût, écrites par l'import (S35). Le volume, la saturation et les aigus de la couleur
// (fut_couleur.*) valaient aussi pour un son rejoué tel quel : écrits pour les couches, ils changeaient le
// son de la DS, et l'import ne pouvait pas les poser. Un son tel quel ne passe plus par eux (sauf si
// fut.ds_couleur le demande) : c'est la console, exactement, et un seul bouton (fut.couches) passe aux couches.
ESSAI(tels_quels_les_couches_ne_changent_pas_le_son_tel_quel) {
    for (int f = 0; f < NB_FUTS; f++)
        for (int modele = 0; modele < 4; modele++) {
            const batterie::ReglagesDs r = batterie::reglages_ds_neufs(f);
            const banc::Son tel_quel = banc::frappe(f, banc::tel_quel(modele, r), 0.5);
            batterie::Valeurs avec = batterie::couches_de_la_ds(f, modele, r);
            for (const batterie::Valeur& v : banc::tel_quel(modele, r)) avec.push_back(v);
            const banc::Son avec_les_couches = banc::frappe(f, avec, 0.5);
            // Au bit près.
            VERIFIER(banc::empreinte(avec_les_couches) == banc::empreinte(tel_quel));
            // Avec fut.ds_couleur, la couleur vaut de nouveau pour lui : le volume des couches le baisse.
            avec.push_back({id::fut_ds_couleur, 1});
            const banc::Son colore = banc::frappe(f, avec, 0.5);
            VERIFIER(banc::empreinte(colore) != banc::empreinte(tel_quel));
            // Le Kick Rond : 82 % de volume, au carré, soit 3,4 dB de moins.
            if (f == 0 && modele == 0) VERIFIER_PROCHE(banc::energie_db(colore.g), banc::energie_db(tel_quel.g) - 3.4, 0.2);
            // Et fut.couches à 1 : les couches, au niveau du son de la DS (0,13 à 0,44 dB : les arrondis de sa vélocité).
            avec.pop_back();
            avec.push_back({id::fut_couches, 1});
            const banc::Son couches = banc::frappe(f, avec, 0.5);
            VERIFIER_PROCHE(banc::energie_db(couches.g), banc::energie_db(tel_quel.g), 0.5);
        }
}

// L'import pose ces couches pour chaque fût du kit, et son envoi.
ESSAI(tels_quels_l_import_ecrit_les_couches) {
    batterie_t kit{};
    kit.volume = 100;
    kit.envoi = 100;
    for (int f = 0; f < NB_FUTS; f++) {
        const batterie::ReglagesDs r = batterie::reglages_ds_neufs(f);
        const std::uint8_t son[NB_SONS_FUT] = {static_cast<std::uint8_t>(r.accord), static_cast<std::uint8_t>(r.declin), static_cast<std::uint8_t>(r.timbre),
                                               static_cast<std::uint8_t>(r.volume)};
        std::copy(son, son + NB_SONS_FUT, kit.son[f]);
        kit.modele[f] = static_cast<std::uint8_t>(f);      // un modèle différent par fût
    }
    const outils::KitAtelier k = outils::importer_kit(kit, 100);
    for (int f = 0; f < NB_FUTS; f++) {
        const batterie::Valeurs attendu = batterie::couches_de_la_ds(f, f, batterie::reglages_ds_neufs(f));
        VERIFIER(!attendu.empty());
        // À six chiffres, comme modeles.json : les mêmes nombres que ceux que pose le choix d'un modèle.
        for (const batterie::Valeur& v : attendu) VERIFIER_PROCHE(de(k.futs[f], v.id), v.valeur, 1e-5 * std::fabs(v.valeur) + 1e-9);
        // Ni le modèle ni fut.couches : l'app pose le premier, le second reste à 0 (le son tel quel).
        for (const outils::Valeur& v : k.futs[f]) VERIFIER(v.id != id::fut_couches && v.id != id::fut_modele && v.id != id::fut_ds_couleur);
    }
}

// ---- L'écho de la DS, d'après le registre de l'effet (l'effet lui-même : S17).
ESSAI(tels_quels_l_echo_de_la_ds) {
    const outils::EchoAtelier e = outils::importer_echo(6, 50, 40);
    VERIFIER(de(e.effet, id::echo_synchro) == 1 && de(e.effet, id::echo_temps_pas) == 6 && de(e.effet, id::echo_croise) == 1);
    VERIFIER(de(e.effet, id::echo_melange) == 100);
    // Le retour : 50 × 115 / 127 = 45, sur 128.
    VERIFIER_PROCHE(de(e.effet, id::echo_retour), 45 * 100 / 128.0, 1e-9);
    // Le passe-bas des répétitions : un pôle aux 5/8, soit −3 dB vers 5,6 kHz.
    VERIFIER_PROCHE(de(e.effet, id::echo_coupe_haut), 5579, 2);
    VERIFIER_PROCHE(de(e.tranche, id::tranche_volume), 20 * std::log10(40 / 128.0), 1e-9);
    // Hors de ses bornes, comme synthe_echo et projet_relire le bornent.
    VERIFIER(de(outils::importer_echo(40, 300, 0).effet, id::echo_temps_pas) == 16);
    VERIFIER(de(outils::importer_echo(6, 50, 0).tranche, id::tranche_volume) == -90);
}

// ---- Le son d'usine le plus proche.
ESSAI(tels_quels_le_son_d_usine_le_plus_proche) {
    for (int i = 0; i < NB_PREREGLAGES; i++) {
        const outils::Proche p = outils::prereglage_proche(PREREGLAGES[i].patch.p);
        VERIFIER(p.rang == i && p.ecart == 0);
    }
    patch_t reese = usine("Reese");
    reese.p[P_COUPURE] = static_cast<std::uint8_t>(reese.p[P_COUPURE] + 20);
    reese.p[P_FORME2] = FORME_CARRE;
    const outils::Proche p = outils::prereglage_proche(reese.p);
    VERIFIER_TEXTE(p.nom, "Reese");
    // Un choix autre (une course entière) et 20 sur 127 : (1 + 20/127) / 40.
    VERIFIER_PROCHE(p.ecart, 100 * (1 + 20 / 127.0) / 40, 1e-6);
}

// ---- Le champ « atelier » de l'import : un .atelier partiel.
ESSAI(tels_quels_le_champ_atelier) {
    projet_t p;
    projet_defaut(&p);
    const Json j = Json::lire(outils::champ_atelier(p));
    VERIFIER(j.genre == Json::objet && j["pistes"].taille() == 5 && j["retours"].taille() == 1);
    for (std::size_t t = 0; t < 4; t++) {
        const Json& piste = j["pistes"][t];
        VERIFIER(piste["son"]["reglages"]["filtre1.type"].n >= 7 && piste["son"]["reglages"]["osc1.phase"].n == 1);
        VERIFIER(piste["tranche"]["tranche.volume"].n < 0);
        // Aucune piste ne change de côté : l'import laisse la console jouer, le bouton DS / Atelier compare.
        VERIFIER(piste["reglages"].genre == Json::illisible);
        for (const Json& f : piste["son"]["fils"].valeurs) {
            VERIFIER(f["source"].s == "lfo1" || f["source"].s == "env_filtre");
            VERIFIER(reg::trouver(std::string_view(f["cible"].s)) != nullptr && f["reglages"]["fil.quantite"].n != 0);
        }
    }
    // La basse de la démo joue en Mono, avec un sous-oscillateur.
    VERIFIER(j["pistes"][1]["son"]["reglages"]["melange.jeu"].n == 1 && j["pistes"][1]["son"]["reglages"]["melange.sub"].n > 0);
    VERIFIER(j["pistes"][4]["futs"].taille() == 3);
    VERIFIER_TEXTE(j["retours"][0]["effets"][0]["sorte"].s, "echo");
    VERIFIER(j["retours"][0]["effets"][0]["reglages"]["echo.melange"].n == 100);
    // S35 : un son de la DS dit ses trois choix (des voix entières, le bruit de la console, sa glisse) ; chaque
    // fût a les couches qui le refont. Rien sur le général : un projet importé s'exporte comme la console le rend.
    for (std::size_t t = 0; t < 4; t++) {
        const Json& r = j["pistes"][t]["son"]["reglages"];
        VERIFIER(r["melange.unisson"].n == 1 && r["melange.bruit_sorte"].n == 3 && r["melange.glisse_loi"].n == 1);
    }
    VERIFIER(j["pistes"][4]["futs"][0]["reglages"]["fut_corps.accord"].n > 20);
    VERIFIER(outils::champ_atelier(p).find("general") == std::string::npos);
    // Chaque clé est un réglage du registre, dans ses bornes.
    for (std::size_t t = 0; t < 4; t++)
        for (const char* ou : {"son", "tranche"}) {
            const Json& r = std::string(ou) == "son" ? j["pistes"][t]["son"]["reglages"] : j["pistes"][t]["tranche"];
            for (std::size_t k = 0; k < r.taille(); k++) {
                const reg::Reglage* g = reg::trouver(std::string_view(r.noms[k]));
                VERIFIER(g != nullptr);
                if (g != nullptr) VERIFIER(r[k].n >= g->min && r[k].n <= g->max && r[k].n != g->defaut);
            }
        }
    // Un seul instrument : toutes les pistes jouent le son de la première.
    p.solo = 1;
    const Json seul = Json::lire(outils::champ_atelier(p));
    VERIFIER(seul["pistes"][3]["son"]["reglages"]["osc1.onde"].n == j["pistes"][0]["son"]["reglages"]["osc1.onde"].n);
    VERIFIER(seul["pistes"][3]["tranche"]["tranche.volume"].n == j["pistes"][0]["tranche"]["tranche.volume"].n);
}

// ---- Pour chercher. Un seul son (son_demande) : ses écarts ; TELS_QUELS_DETAIL : raie par raie.
BANC(tels_quels_un) {
    patch_t p;
    if (!son_demande(p)) return;
    detail = std::getenv("TELS_QUELS_DETAIL") != nullptr;
    Options o;
    // TELS_QUELS_FINS=0 : contre la console réglée comme la DS elle-même, sans ses oscillateurs fins.
    if (const char* fins = std::getenv("TELS_QUELS_FINS"); fins != nullptr) o.oscillateurs_fins = std::atoi(fins) != 0;
    ligne(std::getenv("TELS_QUELS_SON"), comparer(p, jeu_demande(), o));
    detail = false;
    if (std::getenv("TELS_QUELS_REGLAGES") != nullptr) {
        std::printf("   ");
        for (int i = 0; i < NB_PARAMS; i++) std::printf("%s%d", i % 8 == 0 ? " · " : " ", p.p[i]);
        std::printf("\n");
    }
}

// Le volume des deux côtés, tranche par tranche (TELS_QUELS_PAS, en ms), pour un son (son_demande).
BANC(tels_quels_volume) {
    patch_t p;
    if (!son_demande(p)) return;
    const char* pas_ms = std::getenv("TELS_QUELS_PAS");
    const Rendus r = rendre(p, jeu_demande());
    const banc::Signal a = r.console.mono(), b = r.atelier.mono();
    const std::size_t pas = static_cast<std::size_t>(48 * (pas_ms != nullptr ? std::atoi(pas_ms) : 20));
    for (std::size_t i = 0; i + pas <= std::min(a.size(), b.size()); i += pas) {
        double pa = 0, pb = 0;
        for (std::size_t k = i; k < i + pas; k++) pa += a[k] * a[k], pb += b[k] * b[k];
        const double n_pas = static_cast<double>(pas);
        std::printf("    %6.0f ms  %7.2f  %7.2f  %+6.2f\n", static_cast<double>(i) / 48.0, 10 * std::log10(pa / n_pas + 1e-20),
                    10 * std::log10(pb / n_pas + 1e-20), 10 * std::log10((pb + 1e-20) / (pa + 1e-20)));
    }
}

// ---- À écouter : chaque son d'usine sur C3, la console puis l'Atelier (mac/build/ecoute/tels-quels/).
// Les phases comme elles tombent : la console tire les siennes, l'Atelier aussi.
ECOUTE(tels_quels) {
    Options o;
    o.caler_les_phases = false;
    for (int i = 0; i < NB_PREREGLAGES; i++) {
        const Rendus r = rendre(PREREGLAGES[i].patch, Jeu{60, 100, 1.2, 0.8}, o);
        banc::Son s = r.console;
        s.g.insert(s.g.end(), r.atelier.g.begin(), r.atelier.g.end());
        s.d.insert(s.d.end(), r.atelier.d.begin(), r.atelier.d.end());
        char rang[8];
        std::snprintf(rang, sizeof rang, "%02d ", i + 1);
        banc::ecouter("tels-quels", std::string(rang) + PREREGLAGES[i].nom + ", DS puis Atelier", s);
    }
}
