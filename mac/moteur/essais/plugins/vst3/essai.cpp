// TakoTakt Atelier : le plugin d'essai. Un vrai plugin VST3, écrit contre les seules interfaces de Steinberg, qui se
// charge, traite, garde un état et se tient mal quand on le lui demande. C'est le seul que chargent les essais.
//
// Deux classes :
//   - « Essai Gain » : ses deux moitiés à part, en 64 bits, une entrée de côté. Trois réglages :
//       0, le gain : de ×0 à ×2 (0,5 : ×1). 1, le retard : de 0 à 8 192 trames ; il change son retard annoncé, et demande à
//       repartir. 2, la folie, par cinquièmes : sage (et au milieu de celui-là, 0,1, il dit le tempo et la place du morceau au
//       lieu du son) ; pas un nombre ; un infini ; une exception ; se fige (0,9) ou plante (1).
//     Tout en bas de « sage », il joue bien et c'est sa fenêtre qui se tient mal (vue.h).
//     Comme beaucoup de vrais plugins, il alloue, prend un verrou et change la règle des nombres dénormaux en jouant.
//   - « Essai Mono » : ses deux moitiés dans le même objet, en 32 bits, mono seulement : il ôte la moitié du son.
//
// ESSAI_PLANTE : il plante en se chargeant. ESSAI_REFUSE : il ne donne rien. ESSAI_MUET : il ne répond jamais.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <limits>
#include <mutex>
#include <stdexcept>
#include <utility>
#include <vector>

#include <unistd.h>

#include "pluginterfaces/base/funknown.h"
#include "pluginterfaces/base/ibstream.h"
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivsthostapplication.h"
#include "pluginterfaces/vst/ivstmessage.h"
#include "pluginterfaces/vst/ivstparameterchanges.h"
#include "pluginterfaces/vst/ivstprocesscontext.h"

#ifdef ESSAI_VUE
#include "vue.h"
#endif

using namespace Steinberg;
using namespace Steinberg::Vst;

namespace Steinberg {
DEF_CLASS_IID(Vst::IComponent)
DEF_CLASS_IID(Vst::IAudioProcessor)
DEF_CLASS_IID(Vst::IEditController)
DEF_CLASS_IID(Vst::IConnectionPoint)
DEF_CLASS_IID(Vst::IComponentHandler)
DEF_CLASS_IID(Vst::IParamValueQueue)
DEF_CLASS_IID(Vst::IParameterChanges)
DEF_CLASS_IID(Vst::IMessage)
DEF_CLASS_IID(Vst::IHostApplication)
}  // namespace Steinberg

namespace {

constexpr int RETARD_MAX = 8192, REGLAGES = 3;
const TUID CLASSE_GAIN = INLINE_UID(0x54414B4F, 0x45535341, 0x4947414E, 0x00000001);
const TUID CLASSE_GAIN_CONTROLE = INLINE_UID(0x54414B4F, 0x45535341, 0x4947414E, 0x00000002);
const TUID CLASSE_MONO = INLINE_UID(0x54414B4F, 0x45535341, 0x494D4F4E, 0x00000003);

template <typename... I>
class Objet : public I... {
public:
    virtual ~Objet() = default;
    uint32 PLUGIN_API addRef() override { return ++n_; }
    uint32 PLUGIN_API release() override {
        const uint32 r = --n_;
        if (r == 0) delete this;
        return r;
    }

private:
    std::atomic<uint32> n_{1};
};

#define OFFRE(Interface)                                 \
    if (FUnknownPrivate::iidEqual(iid, Interface::iid)) { \
        addRef();                                         \
        *obj = static_cast<Interface*>(this);             \
        return kResultOk;                                 \
    }
#define OFFRE_SOI(Interface)                             \
    if (FUnknownPrivate::iidEqual(iid, FUnknown::iid)) { \
        addRef();                                        \
        *obj = static_cast<FUnknown*>(static_cast<Interface*>(this)); \
        return kResultOk;                                \
    }                                                    \
    *obj = nullptr;                                      \
    return kNoInterface;

void nommer(const char* s, String128 v) {
    int i = 0;
    for (; s[i] != 0 && i < 127; i++) v[i] = static_cast<char16>(s[i]);
    v[i] = 0;
}

bool ecrire(IBStream* s, const void* v, int32 n) { return s->write(const_cast<void*>(v), n, nullptr) == kResultOk; }
bool lire(IBStream* s, void* v, int32 n) {
    int32 lus = 0;
    return s->read(v, n, &lus) == kResultOk && lus == n;
}

// ---- « Essai Gain », la moitié qui calcule.
class Gain final : public Objet<IComponent, IAudioProcessor, IConnectionPoint> {
public:
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override {
        OFFRE(IComponent) OFFRE(IAudioProcessor) OFFRE(IConnectionPoint) OFFRE(IPluginBase) OFFRE_SOI(IComponent)
    }
    tresult PLUGIN_API initialize(FUnknown* hote) override {
        void* p = nullptr;
        if (hote != nullptr && hote->queryInterface(IHostApplication::iid, &p) == kResultOk) hote_ = static_cast<IHostApplication*>(p);
        return hote_ != nullptr ? kResultOk : kResultFalse;
    }
    tresult PLUGIN_API terminate() override {
        if (hote_ != nullptr) hote_->release();
        hote_ = nullptr;
        return kResultOk;
    }
    tresult PLUGIN_API getControllerClassId(TUID classe) override {
        std::memcpy(classe, CLASSE_GAIN_CONTROLE, sizeof(TUID));
        return kResultOk;
    }
    tresult PLUGIN_API setIoMode(IoMode) override { return kNotImplemented; }
    int32 PLUGIN_API getBusCount(MediaType type, BusDirection sens) override { return type == kAudio ? (sens == kInput ? 2 : 1) : 0; }
    tresult PLUGIN_API getBusInfo(MediaType type, BusDirection sens, int32 rang, BusInfo& info) override {
        if (rang < 0 || rang >= getBusCount(type, sens)) return kInvalidArgument;
        info.mediaType = type;
        info.direction = sens;
        info.channelCount = 2;
        nommer(rang == 0 ? "Main" : "Side", info.name);
        info.busType = rang == 0 ? kMain : kAux;
        info.flags = rang == 0 ? static_cast<uint32>(BusInfo::kDefaultActive) : 0;
        return kResultOk;
    }
    tresult PLUGIN_API getRoutingInfo(RoutingInfo&, RoutingInfo&) override { return kNotImplemented; }
    tresult PLUGIN_API activateBus(MediaType, BusDirection sens, int32 rang, TBool oui) override {
        // Réglé d'abord, éteint encore ; et l'entrée de côté, où personne ne branche rien, reste coupée.
        if (reglage_.maxSamplesPerBlock == 0 || actif_ || (sens == kInput && rang == 1 && oui != 0)) std::abort();
        branche_ = branche_ || (rang == 0 && oui != 0);
        return kResultOk;
    }
    tresult PLUGIN_API setActive(TBool oui) override {
        actif_ = oui != 0;
        if (actif_ && !branche_) std::abort();
        if (actif_) {
            retard_ = static_cast<int>(std::lround(reglages_[1] * RETARD_MAX));
            for (auto& l : ligne_) l.assign(RETARD_MAX + 1, 0);
            ou_ = 0;
        }
        return kResultOk;
    }
    tresult PLUGIN_API setState(IBStream* s) override {
        double lus[REGLAGES];
        if (s == nullptr || !lire(s, lus, sizeof lus)) return kResultFalse;
        for (int i = 0; i < REGLAGES; i++) poser(i, lus[i]);
        return kResultOk;
    }
    tresult PLUGIN_API getState(IBStream* s) override {
        double v[REGLAGES];
        for (int i = 0; i < REGLAGES; i++) v[i] = reglages_[i];
        return s != nullptr && ecrire(s, v, sizeof v) ? kResultOk : kResultFalse;
    }

    tresult PLUGIN_API setBusArrangements(SpeakerArrangement* e, int32 ne, SpeakerArrangement* s, int32 ns) override {
        return ne == 2 && ns == 1 && e[0] == SpeakerArr::kStereo && s[0] == SpeakerArr::kStereo ? kResultOk : kResultFalse;
    }
    tresult PLUGIN_API getBusArrangement(BusDirection, int32, SpeakerArrangement& a) override {
        a = SpeakerArr::kStereo;
        return kResultOk;
    }
    tresult PLUGIN_API canProcessSampleSize(int32) override { return kResultOk; }
    uint32 PLUGIN_API getLatencySamples() override { return static_cast<uint32>(retard_); }
    tresult PLUGIN_API setupProcessing(ProcessSetup& s) override {
        if (actif_) std::abort();       // VST3 l'interdit
        reglage_ = s;
        return kResultOk;
    }
    tresult PLUGIN_API setProcessing(TBool oui) override {
        if (!actif_) std::abort();
        // S'arrêter oublie le passé, comme le font les plugins de JUCE.
        if (oui == 0)
            for (auto& l : ligne_) std::fill(l.begin(), l.end(), 0.0);
        return kResultOk;
    }
    uint32 PLUGIN_API getTailSamples() override { return kNoTail; }
    tresult PLUGIN_API process(ProcessData& d) override {
        if (!actif_ || d.numSamples > reglage_.maxSamplesPerBlock || d.symbolicSampleSize != kSample64) std::abort();
        // Ce qu'aucun fil du son ne devrait faire, et que font de vrais plugins.
        const std::lock_guard<std::mutex> verrou(verrou_);
        std::vector<double> brouillon(static_cast<std::size_t>(d.numSamples) + 1000);
        if (d.inputParameterChanges != nullptr)
            for (int32 i = 0; i < d.inputParameterChanges->getParameterCount(); i++) {
                IParamValueQueue* q = d.inputParameterChanges->getParameterData(i);
                int32 trame = 0;
                ParamValue v = 0;
                if (q != nullptr && q->getPointCount() > 0 && q->getPoint(q->getPointCount() - 1, trame, v) == kResultOk) poser(static_cast<int>(q->getParameterId()), v);
            }
        if (d.numSamples == 0) return kResultOk;
        if (d.numInputs != 2 || d.numOutputs != 1 || d.inputs[1].channelBuffers64[0][0] != 0) std::abort();
        const int folie = static_cast<int>(reglages_[2] * 5);
        if (folie == 3) throw std::runtime_error("essai");
        while (folie == 4 && reglages_[2] < 0.95) usleep(100000);       // figé, sans fin
        if (folie >= 4) {
            volatile int* nulle_part = nullptr;
            *nulle_part = 1;
        }
        // Au lieu du son, le tempo et la place du morceau : ce que lui dit l'hôte.
        const bool dit_ou = folie == 0 && reglages_[2] > 0.05;
        if (dit_ou && (d.processContext == nullptr || (d.processContext->state & (ProcessContext::kTempoValid | ProcessContext::kProjectTimeMusicValid | ProcessContext::kTimeSigValid)) !=
                                                          (ProcessContext::kTempoValid | ProcessContext::kProjectTimeMusicValid | ProcessContext::kTimeSigValid)))
            std::abort();
        const double gain = 2 * reglages_[0];
        double crete = 0;
        for (int32 i = 0; i < d.numSamples; i++) {
            for (int c = 0; c < 2; c++) {
                std::vector<double>& l = ligne_[c];
                l[ou_] = d.inputs[0].channelBuffers64[c][i];
                const std::size_t lu = (ou_ + l.size() - static_cast<std::size_t>(retard_)) % l.size();
                double v = gain * l[lu];
                if (folie == 1) v = std::numeric_limits<double>::quiet_NaN();
                if (folie == 2) v = std::numeric_limits<double>::infinity();
                if (dit_ou) v = c == 0 ? d.processContext->tempo / 1000 : (d.processContext->projectTimeMusic + i * d.processContext->tempo / 60 / reglage_.sampleRate) / 1000;
                crete = std::max(crete, std::fabs(v));
                d.outputs[0].channelBuffers64[c][i] = v;
            }
            ou_ = (ou_ + 1) % ligne_[0].size();
        }
        // Une aiguille, comme un vumètre.
        int32 rang = 0;
        const ParamID aiguille = REGLAGES;
        if (d.outputParameterChanges != nullptr)
            if (IParamValueQueue* q = d.outputParameterChanges->addParameterData(aiguille, rang)) q->addPoint(0, std::min(1.0, crete), rang);
#if defined(__aarch64__)
        __builtin_arm_wsr64("fpcr", 0);     // il rend le processeur autrement qu'il ne l'a pris
#endif
        return kResultOk;
    }

    tresult PLUGIN_API connect(IConnectionPoint* autre) override {
        // Le premier mot à son autre moitié, par un message de l'hôte.
        IMessage* m = nullptr;
        TUID iid;
        IMessage::iid.toTUID(iid);
        if (hote_ == nullptr || hote_->createInstance(iid, iid, reinterpret_cast<void**>(&m)) != kResultOk) return kResultFalse;
        m->setMessageID("bonjour");
        m->getAttributes()->setInt("nombre", 1234);
        m->getAttributes()->setFloat("reel", 0.25);
        m->getAttributes()->setBinary("octets", "abc", 3);
        const char16 texte[] = {'o', 'u', 'i', 0};
        m->getAttributes()->setString("texte", texte);
        const tresult r = autre->notify(m);
        m->release();
        return r;
    }
    tresult PLUGIN_API disconnect(IConnectionPoint*) override { return kResultOk; }
    tresult PLUGIN_API notify(IMessage*) override { return kResultFalse; }

private:
    void poser(int id, double v) {
        if (id >= 0 && id < REGLAGES) reglages_[id] = std::clamp(v, 0.0, 1.0);
    }
    IHostApplication* hote_ = nullptr;
    std::mutex verrou_;
    std::atomic<double> reglages_[REGLAGES] = {0.5, 0, 0};
    ProcessSetup reglage_{};
    bool actif_ = false, branche_ = false;
    int retard_ = 0;
    std::vector<double> ligne_[2] = {std::vector<double>(RETARD_MAX + 1), std::vector<double>(RETARD_MAX + 1)};
    std::size_t ou_ = 0;
};

// ---- « Essai Gain », la moitié qui montre.
class Controle final : public Objet<IEditController, IConnectionPoint>
#ifdef ESSAI_VUE
    , public essai::Regle
#endif
{
public:
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override {
        OFFRE(IEditController) OFFRE(IConnectionPoint) OFFRE(IPluginBase) OFFRE_SOI(IEditController)
    }
    tresult PLUGIN_API initialize(FUnknown*) override { return kResultOk; }
    tresult PLUGIN_API terminate() override { return kResultOk; }
    tresult PLUGIN_API setComponentState(IBStream* s) override {
        double lus[REGLAGES];
        if (s == nullptr || !lire(s, lus, sizeof lus)) return kResultFalse;
        const bool autre_retard = lus[1] != reglages_[1];
        std::copy_n(lus, REGLAGES, reglages_);
        montrer();
        if (autre_retard && poignee_ != nullptr) poignee_->restartComponent(kLatencyChanged);
        return kResultOk;
    }
    // Son état à lui : un compteur, et si le bonjour de l'autre moitié est bien arrivé.
    tresult PLUGIN_API setState(IBStream* s) override {
        int32 lus[2];
        if (s == nullptr || !lire(s, lus, sizeof lus)) return kResultFalse;
        etats_ = lus[0] + 1;
        return kResultOk;
    }
    tresult PLUGIN_API getState(IBStream* s) override {
        const int32 v[2] = {etats_, salue_ ? 1 : 0};
        return s != nullptr && ecrire(s, v, sizeof v) ? kResultOk : kResultFalse;
    }
    int32 PLUGIN_API getParameterCount() override { return REGLAGES + 1; }
    tresult PLUGIN_API getParameterInfo(int32 rang, ParameterInfo& i) override {
        constexpr const char* NOMS[] = {"Gain", "Latency", "Madness", "Meter"};
        if (rang < 0 || rang > REGLAGES) return kInvalidArgument;
        i = {};
        i.id = static_cast<ParamID>(rang);
        nommer(NOMS[rang], i.title);
        i.defaultNormalizedValue = rang == 0 ? 0.5 : 0;
        i.flags = rang == REGLAGES ? static_cast<int32>(ParameterInfo::kIsReadOnly) : static_cast<int32>(ParameterInfo::kCanAutomate);
        return kResultOk;
    }
    tresult PLUGIN_API getParamStringByValue(ParamID, ParamValue, String128) override { return kNotImplemented; }
    tresult PLUGIN_API getParamValueByString(ParamID, TChar*, ParamValue&) override { return kNotImplemented; }
    ParamValue PLUGIN_API normalizedParamToPlain(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API plainParamToNormalized(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API getParamNormalized(ParamID id) override { return id <= REGLAGES ? reglages_[id] : 0; }
    tresult PLUGIN_API setParamNormalized(ParamID id, ParamValue v) override {
        if (id > REGLAGES) return kInvalidArgument;
        const bool autre_retard = id == 1 && v != reglages_[1];
        reglages_[id] = v;
        montrer();
        if (autre_retard && poignee_ != nullptr) poignee_->restartComponent(kLatencyChanged);
        return kResultOk;
    }
    tresult PLUGIN_API setComponentHandler(IComponentHandler* p) override {
        poignee_ = p;
        return kResultOk;
    }
#ifdef ESSAI_VUE
    // Une vue tient son contrôleur : il ne part pas avant elle.
    IPlugView* PLUGIN_API createView(FIDString quoi) override { return std::strcmp(quoi, ViewType::kEditor) == 0 ? essai::faire_la_vue(*this) : nullptr; }
    double lire_reglage(int id) const override { return reglages_[id]; }
    void tourner(int id, double v) override {
        if (poignee_ == nullptr) return;
        poignee_->beginEdit(static_cast<ParamID>(id));
        setParamNormalized(static_cast<ParamID>(id), v);
        poignee_->performEdit(static_cast<ParamID>(id), v);
        poignee_->endEdit(static_cast<ParamID>(id));
    }
    void tenir(bool oui) override { oui ? addRef() : release(); }
    void suivre(std::function<void()> quand) override { suit_ = std::move(quand); }
#else
    IPlugView* PLUGIN_API createView(FIDString) override { return nullptr; }
#endif

    tresult PLUGIN_API connect(IConnectionPoint*) override { return kResultOk; }
    tresult PLUGIN_API disconnect(IConnectionPoint*) override { return kResultOk; }
    tresult PLUGIN_API notify(IMessage* m) override {
        int64 nombre = 0;
        double reel = 0;
        const void* octets = nullptr;
        uint32 combien = 0;
        TChar texte[8] = {};
        IAttributeList* a = m->getAttributes();
        salue_ = std::strcmp(m->getMessageID(), "bonjour") == 0 && a->getInt("nombre", nombre) == kResultOk && nombre == 1234 && a->getFloat("reel", reel) == kResultOk &&
                 reel == 0.25 && a->getBinary("octets", octets, combien) == kResultOk && combien == 3 && std::memcmp(octets, "abc", 3) == 0 &&
                 a->getString("texte", texte, sizeof texte) == kResultOk && texte[2] == 'i' && texte[3] == 0 && a->getInt("reel", nombre) != kResultOk;
        return kResultOk;
    }

private:
    void montrer() {
        if (suit_) suit_();
    }
    std::function<void()> suit_;            // la vue ouverte
    IComponentHandler* poignee_ = nullptr;
    double reglages_[REGLAGES + 1] = {0.5, 0, 0, 0};
    int32 etats_ = 0;
    bool salue_ = false;
};

// ---- « Essai Mono » : tout dans un objet, en 32 bits.
class Mono final : public Objet<IComponent, IAudioProcessor, IEditController> {
public:
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override {
        OFFRE(IComponent) OFFRE(IAudioProcessor) OFFRE(IEditController) OFFRE_SOI(IComponent)
    }
    tresult PLUGIN_API initialize(FUnknown*) override { return kResultOk; }
    tresult PLUGIN_API terminate() override { return kResultOk; }
    tresult PLUGIN_API getControllerClassId(TUID) override { return kNotImplemented; }
    tresult PLUGIN_API setIoMode(IoMode) override { return kNotImplemented; }
    int32 PLUGIN_API getBusCount(MediaType type, BusDirection) override { return type == kAudio ? 1 : 0; }
    tresult PLUGIN_API getBusInfo(MediaType type, BusDirection sens, int32 rang, BusInfo& info) override {
        if (type != kAudio || rang != 0) return kInvalidArgument;
        info = {};
        info.mediaType = type;
        info.direction = sens;
        info.channelCount = 1;
        info.busType = kMain;
        info.flags = BusInfo::kDefaultActive;
        return kResultOk;
    }
    tresult PLUGIN_API getRoutingInfo(RoutingInfo&, RoutingInfo&) override { return kNotImplemented; }
    tresult PLUGIN_API activateBus(MediaType, BusDirection, int32, TBool) override { return kResultOk; }
    tresult PLUGIN_API setActive(TBool) override { return kResultOk; }
    tresult PLUGIN_API setState(IBStream*) override { return kResultOk; }
    tresult PLUGIN_API getState(IBStream*) override { return kResultOk; }
    tresult PLUGIN_API setBusArrangements(SpeakerArrangement*, int32, SpeakerArrangement*, int32) override { return kResultFalse; }
    tresult PLUGIN_API getBusArrangement(BusDirection, int32, SpeakerArrangement& a) override {
        a = SpeakerArr::kMono;
        return kResultOk;
    }
    tresult PLUGIN_API canProcessSampleSize(int32 t) override { return t == kSample32 ? kResultOk : kResultFalse; }
    uint32 PLUGIN_API getLatencySamples() override { return 0; }
    tresult PLUGIN_API setupProcessing(ProcessSetup&) override { return kResultOk; }
    tresult PLUGIN_API setProcessing(TBool) override { return kNotImplemented; }
    uint32 PLUGIN_API getTailSamples() override { return kInfiniteTail; }
    tresult PLUGIN_API process(ProcessData& d) override {
        if (d.symbolicSampleSize != kSample32) std::abort();
        for (int32 i = 0; d.numOutputs > 0 && i < d.numSamples; i++) d.outputs[0].channelBuffers32[0][i] = 0.5f * d.inputs[0].channelBuffers32[0][i];
        return kResultOk;
    }
    tresult PLUGIN_API setComponentState(IBStream*) override { return kNotImplemented; }
    int32 PLUGIN_API getParameterCount() override { return 0; }
    tresult PLUGIN_API getParameterInfo(int32, ParameterInfo&) override { return kInvalidArgument; }
    tresult PLUGIN_API getParamStringByValue(ParamID, ParamValue, String128) override { return kNotImplemented; }
    tresult PLUGIN_API getParamValueByString(ParamID, TChar*, ParamValue&) override { return kNotImplemented; }
    ParamValue PLUGIN_API normalizedParamToPlain(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API plainParamToNormalized(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API getParamNormalized(ParamID) override { return 0; }
    tresult PLUGIN_API setParamNormalized(ParamID, ParamValue) override { return kInvalidArgument; }
    tresult PLUGIN_API setComponentHandler(IComponentHandler*) override { return kResultOk; }
    IPlugView* PLUGIN_API createView(FIDString) override { return nullptr; }
};

struct Classe {
    const char* id;
    const char* nom;
    const char* categorie;
    const char* genres;
    FUnknown* (*faire)();
};
const Classe CLASSES[] = {
    {CLASSE_GAIN, "Essai Gain", kVstAudioEffectClass, "Fx|Tools", +[]() -> FUnknown* { return static_cast<IComponent*>(new Gain()); }},
    {CLASSE_GAIN_CONTROLE, "Essai Gain", kVstComponentControllerClass, "", +[]() -> FUnknown* { return static_cast<IEditController*>(new Controle()); }},
    {CLASSE_MONO, "Essai Mono", kVstAudioEffectClass, "Fx", +[]() -> FUnknown* { return static_cast<IComponent*>(new Mono()); }},
    // Un synthé n'est pas un effet : la recherche le laisse.
    {CLASSE_GAIN_CONTROLE, "Essai Synth", kVstAudioEffectClass, "Instrument|Synth", nullptr},
};
constexpr int32 NB_CLASSES = 4;

class Fabrique final : public Objet<IPluginFactory3> {
public:
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override {
        OFFRE(IPluginFactory3) OFFRE(IPluginFactory2) OFFRE(IPluginFactory) OFFRE_SOI(IPluginFactory3)
    }
    tresult PLUGIN_API getFactoryInfo(PFactoryInfo* i) override {
        *i = PFactoryInfo("TakoTakt", "", "", PFactoryInfo::kUnicode);
        return kResultOk;
    }
    int32 PLUGIN_API countClasses() override { return NB_CLASSES; }
    tresult PLUGIN_API getClassInfo(int32 k, PClassInfo* i) override {
        if (k < 0 || k >= NB_CLASSES) return kInvalidArgument;
        *i = PClassInfo(CLASSES[k].id, PClassInfo::kManyInstances, CLASSES[k].categorie, CLASSES[k].nom);
        return kResultOk;
    }
    tresult PLUGIN_API getClassInfo2(int32 k, PClassInfo2* i) override {
        if (k < 0 || k >= NB_CLASSES) return kInvalidArgument;
        *i = PClassInfo2(CLASSES[k].id, PClassInfo::kManyInstances, CLASSES[k].categorie, CLASSES[k].nom, 0, CLASSES[k].genres, "", "1.2.3", kVstVersionString);
        return kResultOk;
    }
    tresult PLUGIN_API getClassInfoUnicode(int32 k, PClassInfoW* i) override {
        PClassInfo2 c;
        if (getClassInfo2(k, &c) != kResultOk) return kInvalidArgument;
        i->fromAscii(c);
        // Un accent, pour voir s'il arrive.
        if (k == 0) i->name[0] = 0x00C9;
        return kResultOk;
    }
    tresult PLUGIN_API setHostContext(FUnknown*) override { return kResultOk; }
    tresult PLUGIN_API createInstance(FIDString classe, FIDString iid, void** obj) override {
        for (const Classe& c : CLASSES)
            if (c.faire != nullptr && FUnknownPrivate::iidEqual(classe, c.id)) {
                FUnknown* o = c.faire();
                const tresult r = o->queryInterface(iid, obj);
                o->release();
                return r;
            }
        *obj = nullptr;
        return kNoInterface;
    }
};

}  // namespace

extern "C" {
SMTG_EXPORT_SYMBOL bool bundleEntry(void*) {
#ifdef ESSAI_PLANTE
    std::abort();
#endif
#ifdef ESSAI_MUET
    for (;;) sleep(1000);
#endif
    return true;
}
SMTG_EXPORT_SYMBOL bool bundleExit() { return true; }
SMTG_EXPORT_SYMBOL IPluginFactory* PLUGIN_API GetPluginFactory() {
#ifdef ESSAI_REFUSE
    return nullptr;
#else
    return new Fabrique();
#endif
}
}
