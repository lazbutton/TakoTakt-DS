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

}  // namespace

using cocoa::laisser_faire;

Plugin::Plugin(Trouve lequel) : lequel_(std::move(lequel)), poignee_(*this), le_son_(lequel_.id), les_ordres_(lequel_.id) {}

std::unique_ptr<Plugin> Plugin::charger(const Trouve& lequel, double frequence, bool hors_ligne, std::string& pourquoi) {
    const temoin::Operation temoin(lequel.id);
    cocoa::preparer();
    std::unique_ptr<Plugin> p(new Plugin(lequel));
    if (!p->monter(pourquoi)) return nullptr;
    p->preparer(frequence, hors_ligne);
    laisser_faire();
    // Ce qu'il a dit de lui en s'allumant n'est pas un geste de l'utilisateur.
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
// va aux deux.
bool Plugin::ranger_les_bus(std::string& pourquoi) {
    const auto combien = [this](vst::BusDirection sens) { return std::max(0, composant_->getBusCount(vst::kAudio, sens)); };
    const int entrees = combien(vst::kInput), sorties = combien(vst::kOutput);
    if (entrees == 0 || sorties == 0) {
        pourquoi = "It is not an effect: no sound goes in, or none comes out";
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
    if (entrees_.bus[0].numChannels < 1 || sorties_.bus[0].numChannels < 1) {
        pourquoi = "It is not an effect: no sound goes in, or none comes out";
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

void Plugin::allumer() {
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
        for (int i = 0; i < composant_->getBusCount(vst::kAudio, sens); i++) composant_->activateBus(vst::kAudio, sens, i, i == 0);
        for (int i = 0; i < composant_->getBusCount(vst::kEvent, sens); i++) composant_->activateBus(vst::kEvent, sens, i, false);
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
    for (int i = 0; i < 16 && gestes_en_attente(); i++) passer(rien, 0);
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

bool Plugin::donner(std::span<const std::uint8_t> octets, std::string& pourquoi) {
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
    if (composant_->setState(&calcul) != kResultOk) {
        pourquoi = "It refused its state";
        return false;
    }
    if (controle_) {
        calcul.au_debut();
        controle_->setComponentState(&calcul);
        if (!lu.fenetre.empty()) controle_->setState(&fenetre);
    }
    laisser_faire();
    etat_donne_ = std::chrono::steady_clock::now();
    change_ = false;
    return true;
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

tresult PLUGIN_API Plugin::Poignee::performEdit(vst::ParamID id, vst::ParamValue valeur) {
    if (!std::isfinite(valeur)) return Steinberg::kInvalidArgument;
    const std::lock_guard seul(p_.un_geste_a_la_fois_);
    // Pleine : personne ne porte plus rien au plugin, et le geste d'après dira la valeur d'après.
    const bool pris = p_.gestes_.pousser({id, std::clamp(valeur, 0.0, 1.0)});
    // Après l'avoir donné : dit avant, l'app pourrait relire l'état sans lui, et ne plus jamais y revenir.
    p_.change_ = true;
    return pris ? kResultOk : Steinberg::kResultFalse;
}

tresult PLUGIN_API Plugin::Poignee::endEdit(vst::ParamID) {
    p_.change_ = true;
    return kResultOk;
}

tresult PLUGIN_API Plugin::Poignee::restartComponent(Steinberg::int32 quoi) {
    constexpr Steinberg::int32 IL_FAUT_REPARTIR = vst::kReloadComponent | vst::kIoChanged | vst::kLatencyChanged;
    if ((quoi & IL_FAUT_REPARTIR) != 0) p_.a_relancer_ = true;
    if ((quoi & (IL_FAUT_REPARTIR | vst::kParamValuesChanged)) != 0) p_.il_dit_avoir_change();
    return kResultOk;
}

tresult PLUGIN_API Plugin::Poignee::setDirty(Steinberg::TBool sale) {
    if (sale != 0) p_.il_dit_avoir_change();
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

void Plugin::passer(const Contexte& ctx, int trames) {
    vers_lui_.vider();
    for (Geste g; !vers_lui_.plein() && gestes_.tirer(g);) vers_lui_.poser(g.id, g.valeur);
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

    for (int i = 0; i < de_lui_.getParameterCount(); i++) aiguilles_.pousser({const_cast<Changements::Suite&>(de_lui_.suite(i)).getParameterId(), de_lui_.suite(i).derniere()});
}

bool Plugin::bloc(const Contexte& ctx, const double (&entree)[2][TRAMES], double (&sortie)[2][TRAMES]) noexcept [[clang::nonblocking]] {
    const auto n = static_cast<std::size_t>(TRAMES);
    const bool mono = entrees_.bus.front().numChannels == 1;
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
    const bool bon = franchir([this, &ctx] {
        if (!joue_) calcul_->setProcessing(true);
        joue_ = true;
        passer(ctx, TRAMES);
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
