// TakoTakt Atelier : un plugin VST3 qui tourne (voir plugin.h).
#include "plugins/plugin.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <utility>

#include "noyau/garde.h"
#include "plugins/cocoa.h"
#include "plugins/etat.h"
#include "plugins/fenetre.h"
#include "plugins/module.h"

#if defined(__has_feature)
#if __has_feature(realtime_sanitizer)
#include <sanitizer/rtsan_interface.h>
#define ATELIER_RTSAN
#endif
#endif

namespace atelier::plugins {

using Steinberg::kResultOk;

namespace {

constexpr double SANS_FIN_S = 3600;
constexpr double SILENCE_S = 8;             // ce qu'un effet peut se taire avant de sonner encore (Effet::silence_s)
constexpr std::chrono::milliseconds ECHO(500);      // ce qu'un plugin met au plus à dire d'un état donné qu'il l'a pris
constexpr double RIEN = -1;                 // aucune valeur : elles vont de 0 à 1
constexpr double PAREIL = 1e-6;             // un plugin garde souvent ses valeurs en simple précision
constexpr int UN_POINT = 16;                // d'une valeur qui bouge, une toutes les seize trames
// Les molettes d'un clavier, telles que VST3 les nomme (ivstmidicontrollers.h, qu'on n'embarque pas), dans l'ordre de reg::molette ;
// et où chacune se repose.
constexpr std::array<vst::CtrlNumber, 3> CONTROLES = {129, 1, 128};         // kPitchBend, kCtrlModWheel, kAfterTouch
constexpr std::array<double, 3> AU_REPOS = {0.5, 0, 0};
constexpr float FIN_DE_NOTE = 64 / 127.0f;  // la vélocité d'une fin de note, quand le clavier n'en dit rien
// Une main n'en tourne pas davantage à la fois : au-delà, c'est un réglage tout fait que le plugin vient de prendre.
constexpr std::size_t D_UNE_MAIN = 4;

constexpr std::array<const char*, 2> CE_N_EST_PAS = {"It is not an effect: no sound goes in, or none comes out",
                                                     "It is not an instrument: it takes no notes, or no sound comes out"};

double au_cran(double v, std::uint32_t crans) noexcept [[clang::nonblocking]] { return crans == 0 ? v : std::round(v * crans) / crans; }

std::function<void(Plugin&)>& le_suiveur() {
    static std::function<void(Plugin&)> f;
    return f;
}

}  // namespace

using cocoa::laisser_faire;

Plugin::Plugin(Trouve lequel, bool synthe)
    : lequel_(std::move(lequel)), poignee_(*this), le_son_(lequel_.id), les_ordres_(lequel_.id), synthe_(synthe), notes_(synthe ? Jeu::NOTES_MAX : 0) {
    for (std::atomic<double>& v : portees_) v = RIEN;
}

std::unique_ptr<Plugin> Plugin::charger(const Trouve& lequel, double frequence, bool hors_ligne, std::string& pourquoi, bool synthe) {
    const temoin::Operation temoin(lequel.id);
    cocoa::preparer();
    std::unique_ptr<Plugin> p(new Plugin(lequel, synthe));
    if (!p->monter(pourquoi)) return nullptr;
    p->preparer(frequence, hors_ligne);
    laisser_faire();
    // Ce qu'il a dit de lui en s'allumant n'est pas un geste de l'utilisateur.
    p->touches();
    if (p->demande_a_repartir()) p->relancer();
    p->etat_donne_ = std::chrono::steady_clock::now();
    p->change_ = false;
    return p;
}

bool Plugin::monter(std::string& pourquoi) {
    const temoin::Dedans ici(les_ordres_);
    pourquoi.clear();
    module_ = Module::prendre(lequel_.chemin, pourquoi);
    if (module_ == nullptr) return false;
    Steinberg::TUID classe;
    if (classe_de(lequel_.id, classe)) composant_ = module_->creer<vst::IComponent>(classe);
    if (!composant_) {
        pourquoi = "It is no longer in its file";
        return false;
    }
    if (composant_->initialize(&Application::ici()) != kResultOk) {
        composant_ = nullptr;       // il n'a pas commencé : il n'a pas à finir
        pourquoi = "It refused to start";
        return false;
    }
    calcul_ = demander<vst::IAudioProcessor>(composant_);
    if (!calcul_) {
        pourquoi = "It does not process sound";
        return false;
    }
    // Sa moitié qui montre : le même objet, ou un autre qu'il nomme. Sans elle, il joue quand même.
    controle_ = demander<vst::IEditController>(composant_);
    un_seul_ = controle_ != nullptr;
    Steinberg::TUID son_controle;
    if (!un_seul_ && composant_->getControllerClassId(son_controle) == kResultOk) {
        controle_ = module_->creer<vst::IEditController>(son_controle);
        if (controle_ && controle_->initialize(&Application::ici()) != kResultOk) controle_ = nullptr;
    }
    if (controle_) controle_->setComponentHandler(&poignee_);
    if (controle_ && !un_seul_) {
        du_composant_ = demander<vst::IConnectionPoint>(composant_);
        du_controle_ = demander<vst::IConnectionPoint>(controle_);
        if (du_composant_ && du_controle_) {
            du_composant_->connect(du_controle_);
            du_controle_->connect(du_composant_);
        }
        Flux etat(ETAT_MAX);
        if (composant_->getState(&etat) == kResultOk) {
            etat.au_debut();
            controle_->setComponentState(&etat);
        }
    }
    return ranger_les_bus(pourquoi);
}

Plugin::~Plugin() {
    // Dans l'ordre inverse. Le témoin n'en sait rien : un plugin qui plante en partant ne reviendra pas pour autant.
    const cocoa::Pendant ici;
    recoit_ = true;             // ce qu'il dirait encore de ses boutons n'est plus à personne
    fenetre_.reset();
    if (!composant_) return;
    eteindre();
    if (du_composant_ && du_controle_) {
        du_composant_->disconnect(du_controle_);
        du_controle_->disconnect(du_composant_);
    }
    du_composant_ = du_controle_ = nullptr;
    if (controle_) controle_->setComponentHandler(nullptr);
    if (controle_ && !un_seul_) controle_->terminate();
    composant_->terminate();
    laisser_faire();
}

// Une entrée et une sortie stéréo ; s'il ne veut que du mono, on fait avec : la moyenne des deux côtés entre, et ce qui sort
// va aux deux. Un synthé peut n'avoir aucune entrée de son ; s'il en a une, elle reste muette.
bool Plugin::ranger_les_bus(std::string& pourquoi) {
    const auto combien = [this](vst::BusDirection sens) { return std::max(0, composant_->getBusCount(vst::kAudio, sens)); };
    const int entrees = combien(vst::kInput), sorties = combien(vst::kOutput);
    if (synthe_ ? sorties == 0 || composant_->getBusCount(vst::kEvent, vst::kInput) <= 0 : entrees == 0 || sorties == 0) {
        pourquoi = CE_N_EST_PAS[synthe_ ? 1 : 0];
        return false;
    }
    const auto dispositions = [this](vst::BusDirection sens, int nombre) {
        std::vector<vst::SpeakerArrangement> d(static_cast<std::size_t>(nombre), vst::SpeakerArr::kStereo);
        for (int i = 1; i < nombre; i++) calcul_->getBusArrangement(sens, i, d[static_cast<std::size_t>(i)]);
        return d;
    };
    auto vers = dispositions(vst::kInput, entrees), depuis = dispositions(vst::kOutput, sorties);
    calcul_->setBusArrangements(vers.data(), entrees, depuis.data(), sorties);      // refusé : il garde les siennes, lues ci-dessous
    en_64_ = calcul_->canProcessSampleSize(vst::kSample64) == kResultOk;
    if (en_64_) {
        ranger(vst::kInput, entrees_, {entree_64_[0].data(), entree_64_[1].data()}, muet_.data());
        ranger(vst::kOutput, sorties_, {sortie_64_[0].data(), sortie_64_[1].data()}, perdu_.data());
    } else {
        ranger(vst::kInput, entrees_, {entree_32_[0].data(), entree_32_[1].data()}, muet_.data());
        ranger(vst::kOutput, sorties_, {sortie_32_[0].data(), sortie_32_[1].data()}, perdu_.data());
    }
    if ((!synthe_ && entrees_.bus[0].numChannels < 1) || sorties_.bus[0].numChannels < 1) {
        pourquoi = CE_N_EST_PAS[synthe_ ? 1 : 0];
        return false;
    }
    return true;
}

void Plugin::ranger(vst::BusDirection sens, Bus& b, void* const (&notres)[2], void* autres) {
    const int nombre = std::max(0, composant_->getBusCount(vst::kAudio, sens));
    b.bus.assign(static_cast<std::size_t>(nombre), {});
    b.canaux.assign(static_cast<std::size_t>(nombre), {});
    for (int i = 0; i < nombre; i++) {
        const auto k = static_cast<std::size_t>(i);
        vst::BusInfo info{};
        composant_->getBusInfo(vst::kAudio, sens, i, info);
        const int canaux = std::clamp(info.channelCount, 0, 64);
        for (int c = 0; c < canaux; c++) b.canaux[k].push_back(i == 0 && c < 2 ? notres[c] : autres);
        b.bus[k].numChannels = canaux;
        b.bus[k].silenceFlags = 0;
        if (en_64_) b.bus[k].channelBuffers64 = reinterpret_cast<double**>(b.canaux[k].data());
        else b.bus[k].channelBuffers32 = reinterpret_cast<float**>(b.canaux[k].data());
    }
}

void Plugin::eteindre() {
    if (joue_) calcul_->setProcessing(false);
    joue_ = false;
    if (allume_) composant_->setActive(false);
    allume_ = false;
}

// Quel réglage mène chaque molette d'un clavier : le synthé le dit, et peut en changer.
void Plugin::chercher_les_molettes() {
    const auto carte = synthe_ ? demander<vst::IMidiMapping>(controle_) : nullptr;
    for (std::size_t k = 0; k < molettes_.size(); k++) {
        Molette m;
        m.la = carte && carte->getMidiControllerAssignment(0, 0, CONTROLES[k], m.id) == kResultOk;
        m.dite = AU_REPOS[k];
        molettes_[k] = m;
    }
}

void Plugin::allumer() {
    chercher_les_molettes();
    composant_->setActive(true);
    allume_ = true;
    latence_ = static_cast<int>(std::min<Steinberg::uint32>(calcul_->getLatencySamples(), 1u << 20));
    const Steinberg::uint32 queue = calcul_->getTailSamples();
    queue_s_ = queue == vst::kInfiniteTail ? SANS_FIN_S : std::clamp(queue / frequence_, SILENCE_S, SANS_FIN_S);
}

void Plugin::preparer(double frequence, bool hors_ligne) {
    const temoin::Dedans ici(les_ordres_);
    eteindre();
    frequence_ = frequence;
    hors_ligne_ = hors_ligne;
    vst::ProcessSetup s{};
    s.processMode = hors_ligne ? vst::kOffline : vst::kRealtime;
    s.symbolicSampleSize = en_64_ ? vst::kSample64 : vst::kSample32;
    s.maxSamplesPerBlock = TRAMES;
    s.sampleRate = frequence;
    calcul_->setupProcessing(s);
    // La première entrée et la première sortie seulement ; et seulement maintenant : VST3 veut que ce soit réglé d'abord.
    for (const auto sens : {vst::kInput, vst::kOutput}) {
        const bool du_synthe = synthe_ && sens == vst::kInput;
        for (int i = 0; i < composant_->getBusCount(vst::kAudio, sens); i++) composant_->activateBus(vst::kAudio, sens, i, i == 0 && !du_synthe);
        for (int i = 0; i < composant_->getBusCount(vst::kEvent, sens); i++) composant_->activateBus(vst::kEvent, sens, i, i == 0 && du_synthe);
    }
    allumer();
}

void Plugin::relancer() {
    const temoin::Dedans ici(les_ordres_);
    eteindre();
    allumer();
}

void Plugin::prendre_les_gestes() {
    const temoin::Dedans ici(les_ordres_);
    if (!joue_) calcul_->setProcessing(true);
    joue_ = true;
    Contexte rien;
    rien.regler(frequence_);
    Menes bases;
    for (std::size_t k = 0; k < PLACES; k++) {
        bases.boutons[k] = tenues_[k].bouton;
        bases.valeurs[k][0] = tenues_[k].base;
    }
    passer(rien, 0, &bases);
    for (int i = 0; i < 16 && gestes_en_attente(); i++) passer(rien, 0, &bases);
}

bool Plugin::lire(std::vector<std::uint8_t>& vers, std::string& pourquoi) {
    const temoin::Dedans ici(les_ordres_);
    Flux calcul(ETAT_MAX), fenetre(ETAT_MAX);
    if (composant_->getState(&calcul) != kResultOk) {
        pourquoi = "It did not give its state";
        return false;
    }
    if (controle_ && controle_->getState(&fenetre) != kResultOk) fenetre = Flux(ETAT_MAX);
    if (!calcul.deborde() && !fenetre.deborde()) vers = ecrire_etat(lequel_.id, calcul.octets(), fenetre.octets());
    if (calcul.deborde() || fenetre.deborde() || vers.size() > ETAT_MAX) {
        vers.clear();
        pourquoi = "Its state is too big to be kept (over 3 MB)";
        return false;
    }
    return true;
}

bool Plugin::donner(std::span<const std::uint8_t> octets, std::string& pourquoi, bool suivent) {
    EtatLu lu;
    if (octets.size() > ETAT_MAX || !lire_etat(octets, lu)) {
        pourquoi = "This state cannot be read";
        return false;
    }
    if (lu.id != lequel_.id) {
        pourquoi = "This state belongs to another plugin";
        return false;
    }
    const temoin::Operation temoin(lequel_.id);
    const temoin::Dedans ici(les_ordres_);
    Flux calcul(lu.calcul), fenetre(lu.fenetre);
    // L'état dit aussi ce que valent les boutons tenus. Tant qu'il entre, les places redisent les leurs à chaque bloc : aucun
    // ne se calcule avec une autre valeur.
    recoit_ = true;
    insiste_ = !suivent;
    const bool pris = composant_->setState(&calcul) == kResultOk;
    if (pris && controle_) {
        calcul.au_debut();
        controle_->setComponentState(&calcul);
        if (!lu.fenetre.empty()) controle_->setState(&fenetre);
    }
    if (pris) laisser_faire();
    for (std::size_t k = 0; k < PLACES && pris; k++) {
        Tenue& t = tenues_[k];
        if (!t.bouton.tient) continue;
        if (suivent) {
            t.base = t.montree = std::clamp(lue(t.bouton.bouton), 0.0, 1.0);
            const std::lock_guard seul(un_geste_a_la_fois_);
            noter_la_touche(t.bouton.bouton, static_cast<int>(k), false);
        }
        t.a_montrer = !suivent;
        portees_[k] = RIEN;
    }
    a_redire_ = true;
    insiste_ = false;
    recoit_ = false;
    a_relire_ = false;
    if (!pris) {
        pourquoi = "It refused its state";
        return false;
    }
    etat_donne_ = std::chrono::steady_clock::now();
    change_ = false;
    return true;
}

// ---- Ses boutons.

std::optional<Bouton> Plugin::bouton(int rang) const {
    vst::ParameterInfo i{};
    if (!controle_ || controle_->getParameterInfo(rang, i) != kResultOk) return {};
    if ((i.flags & vst::ParameterInfo::kCanAutomate) == 0 || (i.flags & (vst::ParameterInfo::kIsReadOnly | vst::ParameterInfo::kIsHidden)) != 0) return {};
    Bouton b;
    b.numero = i.id;
    b.nom = utf8_de(i.title, 128);
    if (b.nom.empty()) b.nom = utf8_de(i.shortTitle, 128);
    b.unite = utf8_de(i.units, 128);
    b.defaut = std::isfinite(i.defaultNormalizedValue) ? std::clamp(i.defaultNormalizedValue, 0.0, 1.0) : 0;
    b.crans = static_cast<std::uint32_t>(std::max<Steinberg::int32>(i.stepCount, 0));
    return b;
}

std::optional<Bouton> Plugin::bouton_de(std::uint32_t numero) {
    const temoin::Dedans ici(les_ordres_);
    // VST3 ne les donne que par rang, et un plugin peut en avoir des milliers : on n'en fait le tour qu'une fois.
    if (autre_liste_.exchange(false)) rangs_.clear();
    if (rangs_.empty())
        for (int r = 0; r < nb_boutons(); r++)
            if (vst::ParameterInfo i{}; controle_->getParameterInfo(r, i) == kResultOk) rangs_.emplace(i.id, r);
    const auto r = rangs_.find(numero);
    return r != rangs_.end() ? bouton(r->second) : std::nullopt;
}

double Plugin::lue(std::uint32_t numero) const {
    const double v = controle_ ? controle_->getParamNormalized(numero) : 0;
    return std::isfinite(v) ? v : 0;
}

double Plugin::valeur(std::uint32_t numero) const {
    const int k = place_de(numero);
    return k >= 0 ? base(k) : lue(numero);
}

std::string Plugin::ecrit(std::uint32_t numero, double valeur) const {
    vst::String128 texte{};
    return controle_ && controle_->getParamStringByValue(numero, valeur, texte) == kResultOk ? utf8_de(texte, 128) : std::string();
}

// ---- Les places, au fil principal.

void Plugin::quand_on_tourne(std::function<void(Plugin&)> f) { le_suiveur() = std::move(f); }

int Plugin::place_de(std::uint32_t bouton) const {
    for (std::size_t k = 0; k < PLACES; k++)
        if (tenues_[k].bouton.tient && tenues_[k].bouton.bouton == bouton) return static_cast<int>(k);
    return -1;
}

bool Plugin::tient() const {
    return std::any_of(tenues_.begin(), tenues_.end(), [](const Tenue& t) { return t.bouton.tient; });
}

void Plugin::tenir(int place, const BoutonTenu& b, double base) {
    const std::lock_guard seul(un_geste_a_la_fois_);
    const auto k = static_cast<std::size_t>(place);
    // Celui qu'elle lâche reste à sa base. (Quand il joue, le fil du son le lui dit aussi, dans l'ordre : Menes::laches.)
    if (const Tenue& t = tenues_[k]; t.bouton.tient && (!b.tient || b.bouton != t.bouton.bouton)) gestes_.pousser({t.bouton.bouton, t.base});
    tenues_[k] = {b, base, b.tient, RIEN};
    portees_[k] = RIEN;
    a_suivre_ = static_cast<std::uint8_t>(a_suivre_ & ~(1u << k));
    // Pris pendant qu'on le tourne : l'app en était à une valeur d'avant.
    if (b.tient && std::find(en_main_.begin(), en_main_.end(), b.bouton) != en_main_.end()) noter_la_touche(b.bouton, place, true);
}

bool Plugin::en_main(std::uint32_t bouton) {
    const std::lock_guard seul(un_geste_a_la_fois_);
    return std::find(en_main_.begin(), en_main_.end(), bouton) != en_main_.end();
}

void Plugin::baser(int place, double base) {
    const std::lock_guard seul(un_geste_a_la_fois_);
    Tenue& t = tenues_[static_cast<std::size_t>(place)];
    if (!t.bouton.tient || t.base == base) return;
    t.base = base;
    t.a_montrer = true;
}

bool Plugin::bases_portees(std::uint8_t sauf) const {
    for (std::size_t k = 0; k < PLACES; k++)
        if (const Tenue& t = tenues_[k]; t.bouton.tient && (sauf >> k & 1) == 0 && portees_[k].load() != au_cran(t.base, t.bouton.crans)) return false;
    return true;
}

void Plugin::montrer_les_bases(std::uint8_t menees) {
    {
        const std::lock_guard seul(un_geste_a_la_fois_);
        menees_ = menees;
    }
    if (!controle_ || !tient()) return;
    const temoin::Dedans ici(les_ordres_);
    for (std::size_t k = 0; k < PLACES; k++) {
        Tenue& t = tenues_[k];
        const bool menee = (menees >> k & 1) != 0;
        if (!t.bouton.tient || !t.a_montrer || (!menee && portees_[k].load() != au_cran(t.base, t.bouton.crans))) continue;
        recoit_ = true;
        controle_->setParamNormalized(t.bouton.bouton, t.base);
        // Une place menée : chez certains, la base vient d'écraser ce que son fil y mettait.
        if (menee) a_redire_ = true;
        t.montree = menee ? t.base : lue(t.bouton.bouton);
        t.a_montrer = false;
        recoit_ = false;
        etat_donne_ = std::chrono::steady_clock::now();
    }
    relire_les_valeurs(menees);
}

// Il a changé de lui-même : un réglage tout fait, choisi dans sa fenêtre. Ses places le suivent, sauf celles que mène un fil ou
// un pas : ce que vaut leur bouton en ce moment n'est pas à lui, et le morceau garde leur base.
void Plugin::relire_les_valeurs(std::uint8_t menees) {
    if (!a_relire_) return;
    for (std::size_t k = 0; k < PLACES; k++)
        if (tenues_[k].bouton.tient && tenues_[k].a_montrer) return;       // la nôtre n'y est pas encore : plus tard
    a_relire_ = false;
    for (std::size_t k = 0; k < PLACES; k++) {
        Tenue& t = tenues_[k];
        if (!t.bouton.tient || (menees >> k & 1) != 0) continue;
        const double v = std::clamp(lue(t.bouton.bouton), 0.0, 1.0);
        if (std::fabs(v - t.montree) <= PAREIL) continue;
        const std::lock_guard seul(un_geste_a_la_fois_);
        t.base = t.montree = v;
        a_suivre_ = static_cast<std::uint8_t>(a_suivre_ | 1u << k);
        noter_la_touche(t.bouton.bouton, static_cast<int>(k), false);
        change_ = true;
    }
}

void Plugin::noter_la_touche(std::uint32_t bouton, int place, bool geste) {
    const auto deja = std::find_if(touches_.begin(), touches_.end(), [bouton](const Touche& t) { return t.bouton == bouton; });
    if (deja == touches_.end()) {
        // Assez pour savoir que ce n'est pas une main ; ceux que tient une place se disent toujours.
        if (place >= 0 || touches_.size() <= D_UNE_MAIN + PLACES) touches_.push_back({bouton, place, geste});
    } else {
        deja->place = place;
        deja->geste = deja->geste || geste;
    }
}

std::uint8_t Plugin::a_suivre() {
    const std::lock_guard seul(un_geste_a_la_fois_);
    return std::exchange(a_suivre_, std::uint8_t{0});
}

std::vector<Touche> Plugin::touches() {
    std::vector<Touche> t;
    {
        const std::lock_guard seul(un_geste_a_la_fois_);
        t.swap(touches_);
    }
    if (t.size() <= D_UNE_MAIN) return t;
    std::erase_if(t, [](const Touche& x) { return x.place < 0; });
    for (Touche& x : t) x.geste = false;
    return t;
}

bool Plugin::ouvrir_fenetre(const Ouverture& o, std::string& pourquoi) {
    if (!controle_) {
        pourquoi = "This plugin has no window of its own";
        return false;
    }
    const temoin::Operation temoin(lequel_.id);
    const temoin::Dedans ici(les_ordres_);
    fenetre_ = Fenetre::ouvrir(*controle_, o, les_ordres_, pourquoi);
    return fenetre_ != nullptr;
}

void Plugin::fermer_fenetre() {
    const temoin::Dedans ici(les_ordres_);
    fenetre_.reset();
    // Plus personne n'y tient rien, même s'il ne l'a pas dit.
    const std::lock_guard seul(un_geste_a_la_fois_);
    en_main_.clear();
}

void Plugin::il_dit_avoir_change() {
    if (std::chrono::steady_clock::now() - etat_donne_.load() > ECHO) change_ = true;
}

void Plugin::regler(vst::ParamID id, double valeur) {
    // Celui que règle sa fenêtre l'a déjà : ici, c'est l'hôte qui le lui dit.
    if (controle_) controle_->setParamNormalized(id, valeur);
    poignee_.performEdit(id, valeur);
}

void Plugin::montrer() {
    Geste g;
    while (aiguilles_.tirer(g))
        if (controle_) controle_->setParamNormalized(g.id, g.valeur);
    laisser_faire();
}

tresult PLUGIN_API Plugin::Poignee::queryInterface(const Steinberg::TUID iid, void** obj) {
    if (Steinberg::FUnknownPrivate::iidEqual(iid, vst::IComponentHandler2::iid)) {
        *obj = static_cast<vst::IComponentHandler2*>(this);
        return kResultOk;
    }
    return Prete::queryInterface(iid, obj);
}

tresult PLUGIN_API Plugin::Poignee::beginEdit(vst::ParamID id) {
    const std::lock_guard seul(p_.un_geste_a_la_fois_);
    if (std::find(p_.en_main_.begin(), p_.en_main_.end(), id) == p_.en_main_.end()) p_.en_main_.push_back(id);
    return kResultOk;
}

tresult PLUGIN_API Plugin::Poignee::performEdit(vst::ParamID id, vst::ParamValue valeur) {
    if (!std::isfinite(valeur)) return Steinberg::kInvalidArgument;
    const double v = std::clamp(valeur, 0.0, 1.0);
    int place = -1;
    bool pris = true;
    {
        const std::lock_guard seul(p_.un_geste_a_la_fois_);
        place = p_.place_de(id);
        if (place >= 0) {
            // Ce qu'il redit d'une valeur qu'on lui donne, ou de ce qu'un fil lui mène sans que personne tienne le bouton.
            const bool la_main = std::find(p_.en_main_.begin(), p_.en_main_.end(), id) != p_.en_main_.end();
            if (p_.recoit_ || ((p_.menees_ >> place & 1) != 0 && !la_main)) return kResultOk;
            // Un bouton tenu passe par le réglage de sa place, et par lui seul : ce qui le mène tourne autour de sa nouvelle base.
            Tenue& t = p_.tenues_[static_cast<std::size_t>(place)];
            t.base = t.montree = v;
            t.a_montrer = false;
            p_.a_suivre_ = static_cast<std::uint8_t>(p_.a_suivre_ | 1u << place);
        } else {
            // Pleine : personne ne porte plus rien au plugin, et le geste d'après dira la valeur d'après.
            pris = p_.gestes_.pousser({id, v});
        }
        if (!p_.recoit_) p_.noter_la_touche(id, place, true);
        // Après l'avoir donné : dit avant, l'app pourrait relire l'état sans lui, et ne plus jamais y revenir.
        p_.change_ = true;
    }
    if (place >= 0 && std::this_thread::get_id() == p_.fil_ && le_suiveur()) le_suiveur()(p_);
    return pris ? kResultOk : Steinberg::kResultFalse;
}

tresult PLUGIN_API Plugin::Poignee::endEdit(vst::ParamID id) {
    const std::lock_guard seul(p_.un_geste_a_la_fois_);
    std::erase(p_.en_main_, id);
    p_.change_ = true;
    return kResultOk;
}

tresult PLUGIN_API Plugin::Poignee::restartComponent(Steinberg::int32 quoi) {
    constexpr Steinberg::int32 IL_FAUT_REPARTIR = vst::kReloadComponent | vst::kIoChanged | vst::kLatencyChanged;
    if ((quoi & (IL_FAUT_REPARTIR | (p_.synthe_ ? vst::kMidiCCAssignmentChanged : 0))) != 0) p_.a_relancer_ = true;
    if ((quoi & (vst::kReloadComponent | vst::kParamTitlesChanged)) != 0) p_.autre_liste_ = true;
    if ((quoi & (vst::kReloadComponent | vst::kParamValuesChanged)) != 0 && !p_.recoit_) p_.a_relire_ = true;
    if ((quoi & (IL_FAUT_REPARTIR | vst::kParamValuesChanged)) != 0) p_.il_dit_avoir_change();
    return kResultOk;
}

tresult PLUGIN_API Plugin::Poignee::setDirty(Steinberg::TBool sale) {
    if (sale == 0) return kResultOk;
    if (!p_.recoit_) p_.a_relire_ = true;
    p_.il_dit_avoir_change();
    return kResultOk;
}

// ---- Le fil du son.

// LA BARRIÈRE. Le code d'un plugin n'est pas le nôtre : rien ne dit qu'il n'alloue pas, n'attend pas un verrou, n'écrit pas
// un journal, et beaucoup le font. Tout appel à un plugin depuis le fil du son passe par ici, et par ici seulement : ni le
// compilateur (-Wfunction-effects) ni RealtimeSanitizer n'y regardent, et partout ailleurs ils regardent toujours.
//
// Ce qu'elle garantit de l'autre côté : le processeur est rendu comme il était (un plugin peut changer la règle des nombres
// dénormaux), une exception ne passe pas, et si le plugin plante le témoin sait que c'est lui. Ce qu'elle ne garantit pas :
// le temps qu'il prend. Un plugin trop lent fait décrocher le son, comme partout.
template <typename F>
bool Plugin::franchir(const F& f) noexcept [[clang::nonblocking]] {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfunction-effects"
#ifdef ATELIER_RTSAN
    const __rtsan::ScopedDisabler dehors;
#endif
    const SansDenormaux comme_avant(false);
    const temoin::Dedans ici(le_son_);
    try {
        f();
        return true;
    } catch (...) {
        return false;
    }
#pragma clang diagnostic pop
}

// Ce que valent les boutons tenus pendant ce bloc. VST3 mène un réglage en ligne droite d'un point au suivant, à partir de sa
// valeur d'avant : ce qui bouge se dit toutes les seize trames, ce qui a sauté en un point, à la fin du bloc. Un bouton à crans
// change à sa trame, d'un coup. Ce qui n'a pas changé ne se redit pas.
//
// Un synthé, de plus : une valeur qui saute avec une note (un pas la verrouille) y est à la trame de la note.
void Plugin::porter(Menes& menes, int trames, const Jeu* jeu) {
    const int fin = std::max(trames - 1, 0);
    for (Menes::Lache& l : menes.laches) {
        if (l.la) vers_lui_.ajouter(l.bouton, fin, l.valeur);
        l.la = false;
    }
    const bool insiste = a_redire_.exchange(false) || insiste_;
    for (std::size_t k = 0; k < PLACES; k++) {
        const BoutonTenu& b = menes.boutons[k];
        Dit& dit = dits_[k];
        if (!b.tient) {
            dit = {};
            continue;
        }
        if (dit.bouton != b.bouton) dit = {false, b.bouton, 0};
        const double* v = menes.valeurs[k];
        const auto a = [&](int i) { return std::isfinite(v[i]) ? au_cran(std::clamp(v[i], 0.0, 1.0), b.crans) : dit.valeur; };
        const auto dire = [&](int trame, double valeur) {
            vers_lui_.ajouter(b.bouton, trame, valeur);
            dit = {true, b.bouton, valeur};
        };
        if (insiste) dire(0, a(0));
        if (b.crans > 0) {
            for (int i = 0; i <= fin; i++) {
                const double ici = a(i);
                if (dit.la && ici == dit.valeur) continue;
                if (dit.la && i > 0) vers_lui_.ajouter(b.bouton, i - 1, dit.valeur);
                dire(i, ici);
            }
        } else {
            bool bouge = false;
            for (int i = UN_POINT - 1; i <= fin; i += UN_POINT) bouge = bouge || v[i] != v[0];
            int dite = -1;          // la dernière trame dont il sait la valeur
            for (int n = 0; bouge && jeu != nullptr && n < jeu->nombre; n++) {
                const Jeu::Note& note = jeu->notes[static_cast<std::size_t>(n)];
                if (!note.part || note.trame <= dite) continue;
                for (int i = UN_POINT - 1; i < note.trame; i += UN_POINT)
                    if (i > dite) dire(dite = i, a(i));
                if (a(note.trame) == dit.valeur && dit.la) continue;
                if (note.trame - 1 > dite && dit.la) dire(note.trame - 1, a(note.trame - 1));
                dire(dite = note.trame, a(note.trame));
            }
            for (int i = UN_POINT - 1; bouge && i <= fin; i += UN_POINT)
                if (i > dite) dire(i, a(i));
            if (!bouge && (!dit.la || a(fin) != dit.valeur)) dire(fin, a(fin));
        }
        portees_[k].store(dit.valeur, std::memory_order_relaxed);
    }
}

void Plugin::porter_les_notes(const Contexte& ctx, const Jeu& jeu) {
    const double noires_par_trame = ctx.lecture ? ctx.tempo / (60 * frequence_) : 0;
    for (int k = 0; k < jeu.nombre; k++) {
        const Jeu::Note& n = jeu.notes[static_cast<std::size_t>(k)];
        vst::Event e{};
        e.sampleOffset = n.trame;
        e.ppqPosition = ctx.noires + n.trame * noires_par_trame;
        if (n.part) {
            e.type = vst::Event::kNoteOnEvent;
            // Une note jouée à zéro serait, pour beaucoup, une fin de note.
            e.noteOn = {0, n.note, 0, static_cast<float>(std::max(n.velocite, 1 / 127.0)), 0, n.numero};
        } else {
            e.type = vst::Event::kNoteOffEvent;
            e.noteOff = {0, n.note, FIN_DE_NOTE, n.numero, 0};
        }
        notes_.ajouter(e);
    }
}

// Les molettes d'un clavier, si le synthé dit quel réglage les suit. Celui que tient une place est à elle.
void Plugin::porter_les_molettes(const Jeu& jeu, int trames, const Menes* menes) {
    for (std::size_t k = 0; k < molettes_.size(); k++) {
        Molette& m = molettes_[k];
        if (!m.la || (menes != nullptr && menes->tenu(m.id))) continue;
        for (int i = UN_POINT - 1; i < trames; i += UN_POINT) {
            const double v = jeu.molettes[k][i];
            if (!std::isfinite(v)) continue;
            const double ici = std::clamp(k == reg::molette::hauteur ? 0.5 + 0.5 * v : v, 0.0, 1.0);
            if (ici == m.dite) continue;
            vers_lui_.ajouter(m.id, i, ici);
            m.dite = ici;
        }
    }
}

void Plugin::passer(const Contexte& ctx, int trames, Menes* menes, const Jeu* jeu) {
    vers_lui_.vider();
    notes_.vider();
    if (menes != nullptr) porter(*menes, trames, jeu);
    if (jeu != nullptr) {
        porter_les_notes(ctx, *jeu);
        porter_les_molettes(*jeu, trames, menes);
    }
    for (Geste g; !vers_lui_.plein() && gestes_.tirer(g);)
        if (menes == nullptr || !menes->tenu(g.id)) vers_lui_.poser(g.id, g.valeur);
    de_lui_.vider();

    vst::ProcessContext& c = ou_en_est_;
    c.state = vst::ProcessContext::kTempoValid | vst::ProcessContext::kTimeSigValid | vst::ProcessContext::kProjectTimeMusicValid |
              vst::ProcessContext::kBarPositionValid | vst::ProcessContext::kContTimeValid | (ctx.lecture ? vst::ProcessContext::kPlaying : 0u);
    c.sampleRate = frequence_;
    c.tempo = ctx.tempo;
    c.timeSigNumerator = c.timeSigDenominator = 4;
    c.projectTimeMusic = ctx.noires;
    c.barPositionMusic = 4 * std::floor(ctx.noires / 4);
    c.projectTimeSamples = static_cast<Steinberg::int64>(ctx.noires * 60 / ctx.tempo * frequence_);
    c.continousTimeSamples = static_cast<Steinberg::int64>(ctx.trame);

    vst::ProcessData d;
    d.processMode = hors_ligne_ ? vst::kOffline : vst::kRealtime;
    d.symbolicSampleSize = en_64_ ? vst::kSample64 : vst::kSample32;
    d.numSamples = trames;
    // Un bloc vide ne porte que des gestes : VST3 veut alors qu'on ne lui donne aucun son.
    d.numInputs = trames > 0 ? entrees_.nombre() : 0;
    d.numOutputs = trames > 0 ? sorties_.nombre() : 0;
    d.inputs = trames > 0 ? entrees_.bus.data() : nullptr;
    d.outputs = trames > 0 ? sorties_.bus.data() : nullptr;
    d.inputParameterChanges = &vers_lui_;
    d.outputParameterChanges = &de_lui_;
    d.inputEvents = &notes_;
    d.outputEvents = &notes_rendues_;
    d.processContext = &c;
    calcul_->process(d);

    // (Ce qu'il redit d'un bouton tenu ne va pas à l'autre moitié, qui n'en connaît que la base.)
    for (int i = 0; i < de_lui_.getParameterCount(); i++) {
        const vst::ParamID id = const_cast<Changements::Suite&>(de_lui_.suite(i)).getParameterId();
        if (menes == nullptr || !menes->tenu(id)) aiguilles_.pousser({id, de_lui_.suite(i).derniere()});
    }
}

bool Plugin::bloc(const Contexte& ctx, const double (&entree)[2][TRAMES], double (&sortie)[2][TRAMES], Menes* menes, const Jeu* jeu) noexcept [[clang::nonblocking]] {
    const auto n = static_cast<std::size_t>(TRAMES);
    const bool mono = !entrees_.bus.empty() && entrees_.bus.front().numChannels == 1;
    for (std::size_t i = 0; i < n; i++) {
        const double g = mono ? 0.5 * (entree[0][i] + entree[1][i]) : entree[0][i];
        if (en_64_) {
            entree_64_[0][i] = g;
            entree_64_[1][i] = entree[1][i];
        } else {
            entree_32_[0][i] = static_cast<float>(g);
            entree_32_[1][i] = static_cast<float>(entree[1][i]);
        }
    }
    // Ce qu'un plugin a écrit dans l'entrée muette, il ne le relira pas ; et ce qu'il n'écrit pas est du silence.
    muet_.fill(0);
    for (auto& s : sortie_64_) s.fill(0);
    for (auto& s : sortie_32_) s.fill(0);
    vst::AudioBusBuffers& rendu = sorties_.bus.front();
    rendu.silenceFlags = 0;
    const bool bon = franchir([this, &ctx, menes, jeu] {
        if (!joue_) calcul_->setProcessing(true);
        joue_ = true;
        passer(ctx, TRAMES, menes, jeu);
    });
    for (std::size_t c = 0; c < 2; c++) {
        const std::size_t d_ou = rendu.numChannels == 1 ? 0 : c;
        const bool muet = (rendu.silenceFlags >> d_ou & 1) != 0;
        for (std::size_t i = 0; i < n; i++) sortie[c][i] = muet ? 0 : (en_64_ ? sortie_64_[d_ou][i] : static_cast<double>(sortie_32_[d_ou][i]));
    }
    return bon && garde::est_du_son(sortie[0], TRAMES) && garde::est_du_son(sortie[1], TRAMES);
}

void Plugin::vider() noexcept [[clang::nonblocking]] {
    franchir([this] {
        // Cesser de jouer, puis reprendre : c'est par là que VST3 fait oublier son passé à un plugin sans l'éteindre.
        if (joue_) calcul_->setProcessing(false);
        calcul_->setProcessing(true);
        joue_ = true;
    });
}

}  // namespace atelier::plugins
