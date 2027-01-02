// TakoTakt Atelier : la console DS (voir console.h).
#include "ds/console.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <numeric>
#include <utility>

extern "C" {
#include "projet.h"
#include "sequenceur.h"
#include "synthe.h"
}

#include "ds/relire.h"
#include "ds/sons_coeur.h"

namespace atelier::ds {

static_assert(HORLOGE_DS == HORLOGE_BUS && DIVISEUR_DS == TOPS_PAR_TRAME);
static_assert(BLOC_DS == BLOC && FUTS_DS == NB_FUTS && PISTES_DS == NB_PISTES + 1 && BATTERIE_DS == PISTE_BATTERIE);
static_assert(VOIX_DS == NB_VOIX_MAX && VOIX_EN_PLUS);

namespace {

std::atomic<bool> une_console{false};

constexpr int IMPULSIONS_MESURE = PPQN * 4;

// Ce que dure une impulsion à la console, en trames × 65536, coupé à l'entier comme dans seq_appliquer.
std::uint64_t impulsion_de_la_ds(double bpm) {
    return static_cast<std::uint64_t>(static_cast<double>(HORLOGE_DS) * 60 * (65536 / DIVISEUR_DS) / (bpm * PPQN));
}

int arrondi(double v, int bas, int haut) {
    if (!(v > bas)) return bas;         // un « pas un nombre » compris
    if (v >= haut) return haut;
    return static_cast<int>(std::lround(v));
}

}  // namespace

struct ConsoleDS::Etat {
    projet_t p{};
    // Les sorties des pistes telles que le projet les donne : l'écoute seule ôte le synthé des autres.
    std::array<std::uint8_t, PISTES_DS> sorties{};
    std::array<bool, PISTES_DS> seules{};
    // Les pistes coupées dont l'écoute seule a levé la coupure : elle revient avec la fin de l'écoute.
    std::array<bool, PISTES_DS> levees{};
    // Les pistes que joue le moteur Atelier, et celles dont le synthé est ôté en ce moment.
    std::array<bool, PISTES_DS> atelier{};
    std::array<bool, PISTES_DS> otees{};
    bool menee = false;
    bool lit_menee = false;       // menée, des pas lui sont dits : l'Atelier lit
    double juste = 0;               // le tempo demandé, avec ses décimales (0 : celui du projet)
    SonsDuLab sons;                 // ceux que lit le synthé : ils vivent autant que lui sur ce projet
    // Où l'on est entre deux impulsions du séquenceur : la dernière vue, et les trames rendues depuis.
    std::uint32_t impulsion = 0;
    std::uint32_t depuis = 0;
};

ConsoleDS::ConsoleDS() : e_(std::make_unique<Etat>()) {
    if (une_console.exchange(true)) {
        std::fprintf(stderr, "ConsoleDS : le cœur de la DS n'a qu'un état, une seule console par processus\n");
        std::abort();
    }
    projet_vide(&e_->p);
    remettre_a_neuf();
}

bool ConsoleDS::une_la() { return une_console.load(); }

ConsoleDS::~ConsoleDS() {
    synthe_init();                  // le cœur reste, ses samples s'en vont avec elle
    une_console.store(false);
}

// Le synthé et le séquenceur comme au démarrage, sur le projet de l'état. Un bloc se rend toujours en
// entier : moteur_rendre ne garde rien d'un son à l'autre.
void ConsoleDS::remettre_a_neuf(SonsDuLab sons) {
    projet_t& p = e_->p;
    // L'Atelier mène : la console n'attend jamais une horloge MIDI.
    p.horloge = 0;
    for (int t = 0; t < NB_PISTES; t++) e_->sorties[static_cast<std::size_t>(t)] = p.pistes[t].sortie;
    e_->sorties[BATTERIE_DS] = p.batterie.sortie;
    e_->seules = {};
    e_->levees = {};
    e_->atelier = {};
    e_->otees = {};
    e_->menee = false;
    e_->lit_menee = false;
    e_->juste = 0;
    e_->impulsion = 0;
    e_->depuis = 0;
    synthe_init();                  // il ne lit plus aucun sample : ceux d'avant peuvent partir
    e_->sons = std::move(sons);
    synthe_processeur(PROC_MAX);
    seq_init(&p);
    // Les samples du projet, comme samples.c et l'interface de la DS les donnent au synthé.
    for (int t = 0; t < NB_PISTES; t++) {
        if (const auto un = e_->sons.de(p.samples[t])) {
            const SonDuLab::Coeur& c = un->coeur();
            synthe_sample(t, &c.sample);
            // Ce que dure sa boucle à sa vitesse, pour un nuage qui suit le tempo (ui_sequence.h).
            const std::uint64_t trames = c.tempo.milli_bpm != 0
                ? static_cast<std::uint64_t>(HORLOGE_BUS) * 60000 / TOPS_PAR_TRAME * c.tempo.temps / c.tempo.milli_bpm : 0;
            synthe_grain_boucle(t, static_cast<std::uint32_t>(trames), trames != 0 ? c.tempo.temps * 4 : 0);
        }
        if (const auto deux = e_->sons.de(p.samples2[t])) synthe_sample2(t, &deux->coeur().sample);
    }
    for (int f = 0; f < NB_FUTS; f++)
        if (const auto son = e_->sons.de(p.samples_futs[f])) synthe_fut_sample(f, &son->coeur().sample);
}

bool ConsoleDS::lisible(std::span<const std::uint8_t> sds) {
    projet_t lu;
    return relire_projet(sds, lu);
}

bool ConsoleDS::charger(std::span<const std::uint8_t> sds, SonsDuLab sons) {
    projet_t lu;
    if (!relire_projet(sds, lu)) return false;
    e_->p = lu;
    remettre_a_neuf(std::move(sons));
    return true;
}

std::shared_ptr<const ConsoleDS::Etat> ConsoleDS::mettre_de_cote() const { return std::make_shared<const Etat>(*e_); }

void ConsoleDS::reprendre(const Etat& avant) {
    e_->p = avant.p;
    // Le synthé que l'écoute seule ou l'Atelier avaient ôté à une piste : remettre_a_neuf prend ces sorties pour celles du projet.
    for (int t = 0; t < NB_PISTES; t++) e_->p.pistes[t].sortie = avant.sorties[static_cast<std::size_t>(t)];
    e_->p.batterie.sortie = avant.sorties[BATTERIE_DS];
    remettre_a_neuf(avant.sons);
    e_->seules = avant.seules;
    e_->levees = avant.levees;
    e_->atelier = avant.atelier;
    menee(avant.menee);
    if (avant.juste != 0) tempo(avant.juste);
    appliquer_ecoutes();
}

void ConsoleDS::charger_demo() {
    projet_defaut(&e_->p);
    remettre_a_neuf();
}

namespace {

std::vector<std::uint8_t> en_octets(const projet_t& p) {
    std::vector<std::uint8_t> o(sizeof(projet_t));
    std::memcpy(o.data(), &p, sizeof(projet_t));
    return o;
}

}  // namespace

std::vector<std::uint8_t> ConsoleDS::projet_neuf() {
    projet_t p;
    projet_vide(&p);
    return en_octets(p);
}

std::vector<std::uint8_t> ConsoleDS::projet() const { return en_octets(e_->p); }

void ConsoleDS::lire(int mesure) {
    projet_t& p = e_->p;
    seq_lecture();
    if (mesure > 0) {
        // Plus loin que le début : la DS sait déjà le faire, quand un Mac la mène. Une position MIDI (en
        // doubles croches) puis « reprise », le temps de ces deux messages sur l'horloge externe ; le
        // séquenceur repart de là sur la sienne.
        seq_arret();
        int k = std::min(mesure, MESURE_MAX) * NB_PAS;
        const std::uint8_t position[3] = {0xF2, static_cast<std::uint8_t>(k & 127), static_cast<std::uint8_t>(k >> 7)};
        const std::uint8_t reprise = 0xFB;
        p.horloge = 1;
        seq_midi_recu(position, 3);
        seq_midi_recu(&reprise, 1);
        p.horloge = 0;
    }
    e_->impulsion = seq_impulsion();
    e_->depuis = 0;
}

void ConsoleDS::arreter() { seq_arret(); }

bool ConsoleDS::lit() const { return seq_joue(); }

bool ConsoleDS::au_repos() const { return !seq_joue() && synthe_au_repos(); }

void ConsoleDS::rendre(std::int16_t* sortie) {
    // Une scène a pu couper ou rétablir une piste écoutée seule : l'écoute seule garde la main.
    appliquer_ecoutes();
    moteur_rendre(sortie, BLOC);
    std::uint32_t t = seq_impulsion();
    if (t != e_->impulsion) {
        e_->impulsion = t;
        e_->depuis = 0;
    } else {
        e_->depuis += BLOC;
    }
}

void ConsoleDS::note(int piste, int note, int velocite) {
    if (note < 0 || note > 127) return;
    if (piste == BATTERIE_DS) {
        if (velocite > 0) frapper(fut_de_note(note), velocite);
    } else if (piste >= 0 && piste < NB_PISTES) {
        seq_note_directe(piste, note, std::clamp(velocite, 0, 127));
    }
}

void ConsoleDS::frapper(int fut, int velocite) {
    if (fut >= 0 && fut < NB_FUTS && velocite > 0) seq_frapper(fut, std::min(velocite, 127));
}

void ConsoleDS::tout_relacher() {
    seq_lacher_directes();
    synthe_relacher_tout();
}

void ConsoleDS::scene(int n) {
    const projet_t& p = e_->p;
    if (n < 0 || n >= p.nb_scenes) return;
    int mesures = 1;
    if (p.depart == DEPART_4) mesures = 4;
    else if (p.depart == DEPART_CYCLE) mesures = p.scenes[std::clamp(seq_scene_jouee(), 0, NB_SCENES - 1)].cycle;
    seq_scene(n, mesures);
}

void ConsoleDS::couper(int piste, bool muet) {
    if (piste < 0 || piste >= PISTES_DS) return;
    const projet_t& p = e_->p;
    // Ce que dit le projet, sans ce que l'écoute seule a levé.
    bool coupee = (piste == BATTERIE_DS ? p.batterie.muet != 0 : p.pistes[piste].muet != 0) != e_->levees[static_cast<std::size_t>(piste)];
    if (coupee != muet) seq_couper(piste, false);
    appliquer_ecoutes();
}

void ConsoleDS::couper_fut(int fut, bool muet) {
    if (fut < 0 || fut >= NB_FUTS) return;
    if (((e_->p.batterie.muets >> fut & 1) != 0) != muet) seq_couper(COUPURE_FUT + fut, false);
}

void ConsoleDS::appliquer_ecoutes() {
    const bool une = std::any_of(e_->seules.begin(), e_->seules.end(), [](bool s) { return s; });
    for (std::size_t t = 0; t < PISTES_DS; t++) {
        const int piste = static_cast<int>(t);
        // Comme sur la DS, l'écoute seule l'emporte sur le muet : la coupure d'une piste écoutée seule
        // est levée, et revient après.
        const bool coupee_la = t == BATTERIE_DS ? e_->p.batterie.muet != 0 : e_->p.pistes[t].muet != 0;
        const bool coupee = coupee_la != e_->levees[t];
        const bool voulue = une && e_->seules[t] ? false : coupee;
        if (voulue != coupee_la) seq_couper(piste, false);
        e_->levees[t] = coupee != voulue;
        // Une piste mise à l'écart, ou jouée par l'Atelier, joue toujours, sans le synthé : elle tire ses
        // chances comme avant.
        const bool otee = (une && !e_->seules[t]) || e_->atelier[t];
        std::uint8_t s = e_->sorties[t];
        if (otee) s = static_cast<std::uint8_t>(s & ~SORTIE_SYNTHE);
        if (t == BATTERIE_DS) e_->p.batterie.sortie = s;
        else e_->p.pistes[t].sortie = s;
        // Sans le synthé, la fin de ses notes ne lui parviendrait plus : elles sont relâchées ici. Menée,
        // elle attend l'arrêt que le moteur Atelier lui envoie pour une piste qui le rejoint : il est daté,
        // et les notes décidées avant lui se jouent encore.
        const bool muette = e_->menee ? une && !e_->seules[t] : otee;
        if (muette && !e_->otees[t]) relacher(piste);
        e_->otees[t] = muette;
    }
}

void ConsoleDS::relacher(int piste) {
    if (piste < 0 || piste >= NB_PISTES) return;
    for (int note = 0; note < 128; note++) synthe_note_off(piste, note);
}

// Menée : la piste a son synthé dans le projet, et aucune écoute seule ne l'écarte.
bool ConsoleDS::sonne(int piste) const {
    if (piste < 0 || piste >= PISTES_DS) return false;
    const auto t = static_cast<std::size_t>(piste);
    const bool une = std::any_of(e_->seules.begin(), e_->seules.end(), [](bool s) { return s; });
    return (e_->sorties[t] & SORTIE_SYNTHE) != 0 && (!une || e_->seules[t]);
}

void ConsoleDS::menee(bool oui) {
    if (oui) seq_arret();
    e_->menee = oui;
}

void ConsoleDS::jouer(const Evenement& e, int decalage) {
    const int piste = e.tranche;
    const int velocite = arrondi(e.valeur, 1, 127);
    switch (e.sorte) {
        case Sorte::NoteJouee:
            if (piste < NB_PISTES && e.note < 128 && sonne(piste)) {
                // D'où partent ses grains, si ce pas du projet le dit (Q.place, sequenceur.c).
                const int place = e.pas >= 1 && e.pas <= PAS_MAX ? e_->p.places[piste][e.pas - 1] : 0;
                if (place != 0) synthe_grain_place(piste, place - 1);
                synthe_note_on(piste, e.note, velocite);
                if (place != 0) synthe_grain_place(piste, -1);
            }
            break;
        case Sorte::NoteRelachee:
            if (piste < NB_PISTES && e.note < 128) synthe_note_off(piste, e.note);
            break;
        case Sorte::Frappe:
            if (e.rang < NB_FUTS && sonne(BATTERIE_DS)) synthe_frappe(e.rang, velocite, std::clamp(decalage, 0, 255));
            break;
        case Sorte::Arret:
            // Comme l'arrêt de la DS : les notes tenues à la main aussi.
            if (piste >= PISTES_DS) {
                tout_relacher();
                // Comme la DS à l'arrêt : sans pas pour le dire, les LFO calés vont au tempo, sans swing.
                e_->lit_menee = false;
                if (e_->menee) duree_du_pas(TICKS_PAS * 25);
            } else {
                relacher(piste);
            }
            break;
        case Sorte::Scene: coupures(static_cast<std::uint32_t>(std::max(e.valeur, 0.0))); break;
        case Sorte::Pas:
            if (e_->menee) pas_commence(static_cast<std::uint32_t>(std::max(e.valeur, 0.0)), decalage);
            break;
        case Sorte::Reglage:
        case Sorte::ReglageRendu:
        case Sorte::Imprime:
        case Sorte::Clic: break;
    }
}

void ConsoleDS::coupures(std::uint32_t jouent) {
    for (int t = 0; t < PISTES_DS; t++) couper(t, (jouent >> t & 1) == 0);
    for (int f = 0; f < FUTS_DS; f++) couper_fut(f, (jouent >> (PISTES_DS + f) & 1) == 0);
}

void ConsoleDS::ecouter_seule(int piste, bool seule) {
    if (piste < 0 || piste >= PISTES_DS) return;
    e_->seules[static_cast<std::size_t>(piste)] = seule;
    appliquer_ecoutes();
}

void ConsoleDS::cote_atelier(int piste, bool atelier) {
    if (piste < 0 || piste >= PISTES_DS) return;
    e_->atelier[static_cast<std::size_t>(piste)] = atelier;
    appliquer_ecoutes();
}

void ConsoleDS::tempo(double bpm) {
    projet_t& p = e_->p;
    e_->juste = bpm;
    p.tempo = static_cast<std::uint16_t>(arrondi(bpm, 40, 240));
    if (!e_->menee) {
        seq_appliquer();
        return;
    }
    // Menée, seul son écho suit le tempo : au dixième, comme les notes. Le calcul de seq_appliquer.
    const double juste = std::isfinite(bpm) ? std::clamp(bpm, 40.0, 240.0) : p.tempo;
    synthe_echo(static_cast<int>((impulsion_de_la_ds(juste) * TICKS_PAS) >> 16) * p.echo_temps, p.echo_retour, p.echo_niveau);
    if (!e_->lit_menee) duree_du_pas(TICKS_PAS * 25);        // en lecture, le pas suivant le dira
}

// Ce que dure le pas en cours, en vingt-cinquièmes d'impulsion : les nuages et les LFO calés y vont.
void ConsoleDS::duree_du_pas(int n) {
    const double bpm = e_->juste > 0 ? std::clamp(e_->juste, 40.0, 240.0) : e_->p.tempo;
    synthe_grain_tempo(static_cast<int>((impulsion_de_la_ds(bpm) * static_cast<std::uint64_t>(n) / 25) >> 16));
}

// Ce que fait la DS au début d'un pas (pas_commence, sequenceur.c) : les nuages et les LFO calés tombent dessus. Le swing
// fait durer un pas pair plus qu'un pas impair, et les LFO vont à la durée du pas en cours.
void ConsoleDS::pas_commence(std::uint32_t k, int trame) {
    const projet_t& p = e_->p;
    const int decal = (p.swing - SWING_DROIT) * 3;
    e_->lit_menee = true;
    duree_du_pas(TICKS_PAS * 25 + ((k & 1) != 0 ? -decal : decal));
    synthe_grain_pas(static_cast<int>(k & 15), trame);
    synthe_lfo_pas(k, trame);
}

void ConsoleDS::swing(double pour_cent) {
    e_->p.swing = static_cast<std::uint8_t>(arrondi(pour_cent, SWING_DROIT, SWING_MAX));
}

void ConsoleDS::depart(int quoi) {
    // Les 8 mesures sont à l'Atelier seul : la console, qui ne les connaît pas, attend aux 4. Menée, c'est lui qui les compte.
    if (quoi == NB_DEPARTS) quoi = DEPART_4;
    if (quoi >= 0 && quoi < NB_DEPARTS) e_->p.depart = static_cast<std::uint8_t>(quoi);
}

Place ConsoleDS::place() const {
    const projet_t& p = e_->p;
    Place r;
    r.lecture = seq_joue();
    r.tempo = p.tempo;
    // seq_impulsion : la prochaine à jouer ; celle qu'on entend est la précédente.
    if (e_->impulsion > 0) {
        double par_impulsion = FREQUENCE_DS * 60 / (p.tempo * PPQN);
        double fraction = r.lecture ? std::min(e_->depuis / par_impulsion, 0.999) : 0;
        r.pas = (e_->impulsion - 1 + fraction) / TICKS_PAS;
    }
    // Son adresse, comme chez l'Atelier : la progression, puis la place.
    r.accord = seq_progression() * NB_ACCORDS + seq_accord();
    r.scene = seq_scene_jouee();
    int attend = seq_scene_en_attente();
    r.scene_suivante = attend >= 0 && attend < NB_SCENES ? attend : -1;
    int cycle = p.scenes[std::clamp(r.scene, 0, NB_SCENES - 1)].cycle;
    std::uint32_t dans = seq_scene_impulsions();
    r.mesure_scene = static_cast<int>((dans > 0 ? dans - 1 : 0) / IMPULSIONS_MESURE) % std::max(cycle, 1);
    return r;
}

VoixPrises ConsoleDS::voix() const {
    VoixPrises v;
    int n[NB_PISTES];
    v.total = synthe_voix_par_piste(n);
    for (int t = 0; t < NB_PISTES; t++) v.pistes[static_cast<std::size_t>(t)] = n[t];
    for (int f = 0; f < NB_FUTS; f++) v.pistes[BATTERIE_DS] += synthe_frappe_en_cours(f) ? 1 : 0;
    return v;
}

int ConsoleDS::tour() const {
    const projet_t& p = e_->p;
    // La progression de la scène où l'on est : c'est d'elle que part la lecture.
    const long accords = projet_tour(&p, projet_progression(&p, p.scene)) * (NB_PAS / 4);
    long tous = std::lcm(std::max(accords, 1L), static_cast<long>(NB_PAS)), plus_long = accords;
    auto compter = [&](int longueur) {
        plus_long = std::max(plus_long, static_cast<long>(longueur));
        if (tous <= TOUR_MAX * NB_PAS) tous = std::lcm(tous, static_cast<long>(longueur));
    };
    for (int t = 0; t < NB_PISTES; t++)
        if (s_entend(t)) compter(p.pistes[t].longueur);
    if (s_entend(BATTERIE_DS)) compter(p.batterie.longueur);
    long pas = tous <= TOUR_MAX * NB_PAS ? tous : plus_long;
    return static_cast<int>(std::clamp((pas + NB_PAS - 1) / NB_PAS, 1L, static_cast<long>(TOUR_MAX)));
}

std::uint64_t ConsoleDS::bloc_de_la_mesure(int mesure) const {
    // Le compte du séquenceur (seq_appliquer) : des trames × 65536 par impulsion, coupées à l'entier.
    std::uint64_t par_impulsion =
        static_cast<std::uint64_t>(HORLOGE_DS) * 60 * (65536 / DIVISEUR_DS) / (static_cast<std::uint64_t>(e_->p.tempo) * PPQN);
    return ((static_cast<std::uint64_t>(std::max(mesure, 0)) * IMPULSIONS_MESURE * par_impulsion) >> 16) / BLOC;
}

const char* ConsoleDS::nom_piste(int piste) { return NOMS_PISTES[std::clamp(piste, 0, NB_PISTES)]; }

bool ConsoleDS::s_entend(int piste) const {
    if (piste < 0 || piste >= PISTES_DS) return false;
    const projet_t& p = e_->p;
    if (piste == BATTERIE_DS) {
        const batterie_t& b = p.batterie;
        if (b.muet != 0 || (b.sortie & SORTIE_SYNTHE) == 0) return false;
        for (int f = 0; f < NB_FUTS; f++)
            for (int i = 0; i < b.longueur; i++)
                if ((b.muets >> f & 1) == 0 && b.pas[f][i].on != 0) return true;
        return false;
    }
    const piste_t& t = p.pistes[piste];
    return t.muet == 0 && (t.sortie & SORTIE_SYNTHE) != 0 &&
           std::any_of(t.pas, t.pas + t.longueur, [](const pas_t& s) { return s.on != 0; });
}

}  // namespace atelier::ds
