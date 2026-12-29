// TakoTakt Atelier : le synthé d'essai (S641). Un vrai plugin VST3, à part des deux autres : « Essai Synth », une entrée de notes,
// aucune entrée de son, une sortie stéréo en 32 bits comme la plupart des vrais, ses deux moitiés à part.
//
//   Level    le volume, de ×0 à ×1. Il suit VST3 à la lettre : en ligne droite d'un point au suivant.
//   Sound    à 0, chaque note tenue est un plateau (sa vélocité × Level) : ce qui sort dit à la trame près quand elle
//            commence et finit ; à 1, un sinus à sa hauteur.
//   Release  le temps qu'une note met à s'éteindre, de 0 à 1 seconde.
//   Late     son retard, de 0 à 8 192 trames : il demande alors à repartir, comme VST3 le veut.
//   Odd      de 0,5 à 1, la note suivante le fait planter.
//   Ill      de 0,5 à 1, il rend autre chose que du son.
//   Bend, Wheel, Touch   les molettes d'un clavier : il dit que la hauteur, la modulation et le toucher les mènent
//            (IMidiMapping). Bend déplace le sinus de deux demi-tons.
//
// Il tient un journal de ses notes, chacune à la trame où elle lui arrive, que l'essai lit par ses fonctions
// « essai_synthe_… », prises dans le paquet chargé. Il refuse, en plantant, ce que VST3 interdit : une note hors du bloc, des
// événements en désordre, une fin sans début, deux fois le même numéro.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <vector>

#include "pluginterfaces/base/funknown.h"
#include "pluginterfaces/base/ibstream.h"
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivstevents.h"
#include "pluginterfaces/vst/ivstparameterchanges.h"
#include "pluginterfaces/vst/ivstprocesscontext.h"

using namespace Steinberg;
using namespace Steinberg::Vst;

namespace Steinberg {
DEF_CLASS_IID(Vst::IComponent)
DEF_CLASS_IID(Vst::IAudioProcessor)
DEF_CLASS_IID(Vst::IEditController)
DEF_CLASS_IID(Vst::IMidiMapping)
DEF_CLASS_IID(Vst::IComponentHandler)
DEF_CLASS_IID(Vst::IEventList)
DEF_CLASS_IID(Vst::IParamValueQueue)
DEF_CLASS_IID(Vst::IParameterChanges)
}  // namespace Steinberg

namespace {

enum Rang : int { LEVEL, SOUND, RELEASE, LATE, ODD, ILL, BEND, WHEEL, TOUCH, NOMBRE };
constexpr ParamID PREMIER = 100;
constexpr int RETARD_MAX = 8192;
constexpr const char* NOMS[] = {"Level", "Sound", "Release", "Late", "Odd", "Ill", "Bend", "Wheel", "Touch"};
constexpr double defaut_de(int r) { return r == LEVEL ? 1 : (r == BEND ? 0.5 : 0); }
int rang_de(ParamID n) { return n >= PREMIER && n < PREMIER + NOMBRE ? static_cast<int>(n - PREMIER) : -1; }

const TUID CLASSE = INLINE_UID(0x54414B4F, 0x45535341, 0x4953594E, 0x00000001);
const TUID CLASSE_CONTROLE = INLINE_UID(0x54414B4F, 0x45535341, 0x4953594E, 0x00000002);

std::atomic<int> vivants{0};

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

using Valeurs = std::array<std::atomic<double>, NOMBRE>;
void au_depart(Valeurs& v) {
    for (int r = 0; r < NOMBRE; r++) v[static_cast<std::size_t>(r)] = defaut_de(r);
}
bool lire_de(IBStream* s, Valeurs& v) {
    double lus[NOMBRE];
    if (s == nullptr || !lire(s, lus, sizeof lus)) return false;
    for (std::size_t r = 0; r < NOMBRE; r++) v[r] = std::clamp(lus[r], 0.0, 1.0);
    return true;
}

// Ce qui lui est arrivé : la même structure que chez l'essai (essais/plugins/synthe.cpp).
struct Dite {
    long long trame;        // de l'hôte (continousTimeSamples)
    double velocite;        // négative : une fin
    double niveau;          // ce que valait Level à cette trame
    int note, numero;
};

class Calcul;
class Controle;
std::mutex les_uns_et_les_autres;
std::vector<Calcul*> calculs;       // dans l'ordre où ils sont nés
std::vector<Controle*> controles;

// ---- La moitié qui calcule.
class Calcul final : public Objet<IComponent, IAudioProcessor> {
public:
    Calcul() {
        au_depart(valeurs_);
        const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
        calculs.push_back(this);
        vivants++;
    }
    ~Calcul() {
        const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
        std::erase(calculs, this);
        vivants--;
    }
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override { OFFRE(IComponent) OFFRE(IAudioProcessor) OFFRE(IPluginBase) OFFRE_SOI(IComponent) }
    tresult PLUGIN_API initialize(FUnknown*) override { return kResultOk; }
    tresult PLUGIN_API terminate() override { return kResultOk; }
    tresult PLUGIN_API getControllerClassId(TUID classe) override {
        std::memcpy(classe, CLASSE_CONTROLE, sizeof(TUID));
        return kResultOk;
    }
    tresult PLUGIN_API setIoMode(IoMode) override { return kNotImplemented; }
    int32 PLUGIN_API getBusCount(MediaType type, BusDirection sens) override { return type == kAudio ? (sens == kOutput ? 1 : 0) : (sens == kInput ? 1 : 0); }
    tresult PLUGIN_API getBusInfo(MediaType type, BusDirection sens, int32 rang, BusInfo& info) override {
        if (rang != 0 || getBusCount(type, sens) == 0) return kInvalidArgument;
        info = {};
        info.mediaType = type;
        info.direction = sens;
        info.channelCount = type == kAudio ? 2 : 16;
        info.busType = kMain;
        info.flags = BusInfo::kDefaultActive;
        return kResultOk;
    }
    tresult PLUGIN_API getRoutingInfo(RoutingInfo&, RoutingInfo&) override { return kNotImplemented; }
    tresult PLUGIN_API activateBus(MediaType type, BusDirection sens, int32, TBool oui) override {
        if (type == kEvent && sens == kInput) entend_ = oui != 0;
        return kResultOk;
    }
    tresult PLUGIN_API setActive(TBool oui) override {
        const std::lock_guard<std::mutex> verrou(verrou_);
        actif_ = oui != 0;
        retard_ = static_cast<int>(std::lround(valeurs_[LATE] * RETARD_MAX));
        ligne_.assign(static_cast<std::size_t>(retard_ + 1), 0.f);
        ou_ = 0;
        voix_.clear();
        if (actif_) journal_.clear();
        return kResultOk;
    }
    tresult PLUGIN_API setState(IBStream* s) override { return lire_de(s, valeurs_) ? kResultOk : kResultFalse; }
    tresult PLUGIN_API getState(IBStream* s) override {
        double v[NOMBRE];
        for (std::size_t r = 0; r < NOMBRE; r++) v[r] = valeurs_[r];
        return s != nullptr && ecrire(s, v, sizeof v) ? kResultOk : kResultFalse;
    }
    tresult PLUGIN_API setBusArrangements(SpeakerArrangement*, int32 entrees, SpeakerArrangement*, int32) override { return entrees == 0 ? kResultOk : kResultFalse; }
    tresult PLUGIN_API getBusArrangement(BusDirection, int32, SpeakerArrangement& a) override {
        a = SpeakerArr::kStereo;
        return kResultOk;
    }
    tresult PLUGIN_API canProcessSampleSize(int32 t) override { return t == kSample32 ? kResultOk : kResultFalse; }
    uint32 PLUGIN_API getLatencySamples() override { return static_cast<uint32>(retard_); }
    tresult PLUGIN_API setupProcessing(ProcessSetup& s) override {
        frequence_ = s.sampleRate;
        return actif_ ? kResultFalse : kResultOk;
    }
    tresult PLUGIN_API setProcessing(TBool) override { return kResultOk; }
    uint32 PLUGIN_API getTailSamples() override { return kNoTail; }

    tresult PLUGIN_API process(ProcessData& d) override {
        if (!actif_ || d.symbolicSampleSize != kSample32) std::abort();
        // Ce que font de vrais plugins, et qu'aucun fil du son ne devrait faire : un verrou, de la mémoire.
        const std::lock_guard<std::mutex> verrou(verrou_);
        std::vector<double> niveau(static_cast<std::size_t>(d.numSamples), valeurs_[LEVEL]);
        for (int32 q = 0; d.inputParameterChanges != nullptr && q < d.inputParameterChanges->getParameterCount(); q++) {
            IParamValueQueue* suite = d.inputParameterChanges->getParameterData(q);
            const int r = suite != nullptr ? rang_de(suite->getParameterId()) : -1;
            if (r < 0) continue;
            int32 avant = -1;
            double de = valeurs_[static_cast<std::size_t>(r)];
            for (int32 k = 0; k < suite->getPointCount(); k++) {
                int32 trame = 0;
                ParamValue v = 0;
                if (suite->getPoint(k, trame, v) != kResultOk) continue;
                if (trame < avant || trame > std::max(d.numSamples - 1, 0) || v < 0 || v > 1) std::abort();
                for (int32 i = avant + 1; r == LEVEL && i <= trame && i < d.numSamples; i++) niveau[static_cast<std::size_t>(i)] = de + (v - de) * (i - avant) / (trame - avant);
                avant = trame;
                de = v;
            }
            for (int32 i = avant + 1; r == LEVEL && avant >= 0 && i < d.numSamples; i++) niveau[static_cast<std::size_t>(i)] = de;
            valeurs_[static_cast<std::size_t>(r)] = de;
        }
        const int32 nombre = d.inputEvents != nullptr ? d.inputEvents->getEventCount() : 0;
        // Un bloc vide ne porte que des réglages ; et personne ne lui parle avant de lui avoir ouvert l'oreille.
        if (nombre > 0 && (d.numSamples == 0 || !entend_)) std::abort();
        if (d.numSamples == 0) return kResultOk;
        if (d.numInputs != 0 || d.processContext == nullptr) std::abort();
        trame_ = d.processContext->continousTimeSamples;
        int32 fait = 0, derniere = 0;
        for (int32 i = 0; i < d.numSamples; i++) {
            for (Event e; fait < nombre && d.inputEvents->getEvent(fait, e) == kResultOk && e.sampleOffset <= i; fait++) {
                if (e.sampleOffset < derniere || e.sampleOffset < 0) std::abort();
                derniere = e.sampleOffset;
                if (e.type == Event::kNoteOnEvent) commencer(e.noteOn, i, niveau[static_cast<std::size_t>(i)]);
                else if (e.type == Event::kNoteOffEvent) finir(e.noteOff, i, niveau[static_cast<std::size_t>(i)]);
                else std::abort();
            }
            const double s = valeurs_[ILL] >= 0.5 ? std::nan("") : une_trame() * niveau[static_cast<std::size_t>(i)];
            ligne_[ou_] = static_cast<float>(s);
            ou_ = (ou_ + 1) % ligne_.size();
            for (int c = 0; c < 2; c++) d.outputs[0].channelBuffers32[c][i] = ligne_[ou_];
        }
        if (fait != nombre) std::abort();       // une note après la fin du bloc
        return kResultOk;
    }

    double valeur(int r) const { return valeurs_[static_cast<std::size_t>(r)]; }
    int tenues() {
        const std::lock_guard<std::mutex> v(verrou_);
        return static_cast<int>(std::count_if(voix_.begin(), voix_.end(), [](const Voix& x) { return x.tenue; }));
    }
    int journal(Dite* vers, int au_plus) {
        const std::lock_guard<std::mutex> v(verrou_);
        const int n = std::min(au_plus, static_cast<int>(journal_.size()));
        std::copy_n(journal_.begin(), n, vers);
        return static_cast<int>(journal_.size());
    }

private:
    struct Voix {
        int note = 0, numero = 0;
        double velocite = 0, phase = 0, gain = 1;
        bool tenue = true;
    };
    void commencer(const NoteOnEvent& n, int32 trame, double niveau) {
        if (n.velocity <= 0 || n.velocity > 1 || n.pitch < 0 || n.pitch > 127) std::abort();
        for (const Voix& v : voix_)
            if (v.tenue && (v.numero == n.noteId || v.note == n.pitch)) std::abort();
        if (valeurs_[ODD] >= 0.5) {
            volatile int* nulle_part = nullptr;
            *nulle_part = 1;
        }
        Voix v;
        v.note = n.pitch;
        v.numero = n.noteId;
        v.velocite = n.velocity;
        voix_.push_back(v);
        journal_.push_back({trame_ + trame, n.velocity, niveau, n.pitch, n.noteId});
    }
    void finir(const NoteOffEvent& n, int32 trame, double niveau) {
        const auto la = std::find_if(voix_.begin(), voix_.end(), [&n](const Voix& v) { return v.tenue && v.numero == n.noteId && v.note == n.pitch; });
        if (la == voix_.end()) std::abort();
        la->tenue = false;
        journal_.push_back({trame_ + trame, -1, niveau, n.pitch, n.noteId});
    }
    double une_trame() {
        double s = 0;
        const double relache = std::max(1.0, valeurs_[RELEASE] * frequence_), tons = 2 * (2 * valeurs_[BEND] - 1);
        for (Voix& v : voix_) {
            if (!v.tenue) v.gain -= 1 / relache;
            if (v.gain <= 0) continue;
            v.phase += 440 * std::exp2((v.note - 69 + tons) / 12) / frequence_;
            s += v.velocite * v.gain * (valeurs_[SOUND] >= 0.5 ? 0.5 * std::sin(2 * M_PI * v.phase) : 0.25);
        }
        std::erase_if(voix_, [](const Voix& v) { return !v.tenue && v.gain <= 0; });
        return s;
    }

    std::mutex verrou_;
    Valeurs valeurs_;
    std::vector<Voix> voix_;
    std::vector<Dite> journal_;
    std::vector<float> ligne_{0.f};
    std::size_t ou_ = 0;
    long long trame_ = 0;
    double frequence_ = 48000;
    int retard_ = 0;
    bool actif_ = false, entend_ = false;
};

// ---- La moitié qui montre.
class Controle final : public Objet<IEditController, IMidiMapping> {
public:
    Controle() {
        au_depart(valeurs_);
        const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
        controles.push_back(this);
    }
    ~Controle() {
        const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
        std::erase(controles, this);
    }
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override { OFFRE(IEditController) OFFRE(IMidiMapping) OFFRE(IPluginBase) OFFRE_SOI(IEditController) }
    tresult PLUGIN_API initialize(FUnknown*) override { return kResultOk; }
    tresult PLUGIN_API terminate() override { return kResultOk; }
    tresult PLUGIN_API setComponentState(IBStream* s) override {
        const double retard = valeurs_[LATE];
        if (!lire_de(s, valeurs_)) return kResultFalse;
        if (valeurs_[LATE] != retard && poignee_ != nullptr) poignee_->restartComponent(kLatencyChanged);
        return kResultOk;
    }
    tresult PLUGIN_API setState(IBStream*) override { return kResultOk; }
    tresult PLUGIN_API getState(IBStream*) override { return kResultOk; }
    int32 PLUGIN_API getParameterCount() override { return NOMBRE; }
    tresult PLUGIN_API getParameterInfo(int32 r, ParameterInfo& i) override {
        if (r < 0 || r >= NOMBRE) return kInvalidArgument;
        i = {};
        i.id = PREMIER + static_cast<ParamID>(r);
        nommer(NOMS[r], i.title);
        i.stepCount = r == SOUND || r == ODD || r == ILL ? 1 : 0;
        i.defaultNormalizedValue = defaut_de(r);
        i.flags = ParameterInfo::kCanAutomate;
        return kResultOk;
    }
    tresult PLUGIN_API getParamStringByValue(ParamID, ParamValue v, String128 texte) override {
        char t[32];
        std::snprintf(t, sizeof t, "%.0f %%", v * 100);
        nommer(t, texte);
        return kResultOk;
    }
    tresult PLUGIN_API getParamValueByString(ParamID, TChar*, ParamValue&) override { return kNotImplemented; }
    ParamValue PLUGIN_API normalizedParamToPlain(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API plainParamToNormalized(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API getParamNormalized(ParamID n) override { return rang_de(n) < 0 ? 0 : valeurs_[static_cast<std::size_t>(rang_de(n))].load(); }
    tresult PLUGIN_API setParamNormalized(ParamID n, ParamValue v) override {
        if (rang_de(n) < 0) return kInvalidArgument;
        valeurs_[static_cast<std::size_t>(rang_de(n))] = v;
        return kResultOk;
    }
    tresult PLUGIN_API setComponentHandler(IComponentHandler* p) override {
        poignee_ = p;
        return kResultOk;
    }
    IPlugView* PLUGIN_API createView(FIDString) override { return nullptr; }
    tresult PLUGIN_API getMidiControllerAssignment(int32 bus, int16, CtrlNumber n, ParamID& id) override {
        const int r = n == 129 ? BEND : (n == 1 ? WHEEL : (n == 128 ? TOUCH : -1));
        if (bus != 0 || r < 0) return kResultFalse;
        id = PREMIER + static_cast<ParamID>(r);
        return kResultOk;
    }
    // Comme sous la main, dans sa fenêtre.
    void tourner(int r, double v) {
        const ParamID n = PREMIER + static_cast<ParamID>(r);
        if (poignee_ == nullptr) return;
        poignee_->beginEdit(n);
        valeurs_[static_cast<std::size_t>(r)] = v;
        poignee_->performEdit(n, v);
        poignee_->endEdit(n);
        if (r == LATE) poignee_->restartComponent(kLatencyChanged);
    }

private:
    IComponentHandler* poignee_ = nullptr;
    Valeurs valeurs_;
};

class Fabrique final : public Objet<IPluginFactory2> {
public:
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override { OFFRE(IPluginFactory2) OFFRE(IPluginFactory) OFFRE_SOI(IPluginFactory2) }
    tresult PLUGIN_API getFactoryInfo(PFactoryInfo* i) override {
        *i = PFactoryInfo("TakoTakt", "", "", 0);
        return kResultOk;
    }
    int32 PLUGIN_API countClasses() override { return 2; }
    tresult PLUGIN_API getClassInfo(int32 k, PClassInfo* i) override {
        if (k < 0 || k > 1) return kInvalidArgument;
        *i = PClassInfo(k == 0 ? CLASSE : CLASSE_CONTROLE, PClassInfo::kManyInstances, k == 0 ? kVstAudioEffectClass : kVstComponentControllerClass, "Essai Synth");
        return kResultOk;
    }
    tresult PLUGIN_API getClassInfo2(int32 k, PClassInfo2* i) override {
        if (k < 0 || k > 1) return kInvalidArgument;
        *i = PClassInfo2(k == 0 ? CLASSE : CLASSE_CONTROLE, PClassInfo::kManyInstances, k == 0 ? kVstAudioEffectClass : kVstComponentControllerClass, "Essai Synth", 0, k == 0 ? "Instrument|Synth" : "",
                         "", "1.0.0", kVstVersionString);
        return kResultOk;
    }
    tresult PLUGIN_API createInstance(FIDString classe, FIDString iid, void** obj) override {
        *obj = nullptr;
        FUnknown* o = nullptr;
        if (FUnknownPrivate::iidEqual(classe, CLASSE)) o = static_cast<IComponent*>(new Calcul());
        else if (FUnknownPrivate::iidEqual(classe, CLASSE_CONTROLE)) o = static_cast<IEditController*>(new Controle());
        if (o == nullptr) return kNoInterface;
        const tresult r = o->queryInterface(iid, obj);
        o->release();
        return r;
    }
};

// L'exemplaire de ce rang, dans l'ordre où ils sont nés.
template <typename T>
T* le(const std::vector<T*>& tous, int k) {
    const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
    return k >= 0 && k < static_cast<int>(tous.size()) ? tous[static_cast<std::size_t>(k)] : nullptr;
}

}  // namespace

#define POUR_L_ESSAI extern "C" __attribute__((visibility("default")))
POUR_L_ESSAI int essai_synthe_vivants() { return vivants; }
// « k » : lequel des exemplaires vivants. Les notes qu'il tient ; ce que vaut un réglage chez sa moitié qui calcule ; son journal
// (rend sa longueur, au plus « au_plus » lignes écrites).
POUR_L_ESSAI int essai_synthe_tenues(int k) { return le(calculs, k) != nullptr ? le(calculs, k)->tenues() : -1; }
POUR_L_ESSAI double essai_synthe_valeur(int k, int rang) { return le(calculs, k) != nullptr ? le(calculs, k)->valeur(rang) : -1; }
POUR_L_ESSAI int essai_synthe_journal(int k, void* vers, int au_plus) { return le(calculs, k) != nullptr ? le(calculs, k)->journal(static_cast<Dite*>(vers), au_plus) : -1; }
// Quelqu'un tourne ce réglage dans sa fenêtre.
POUR_L_ESSAI void essai_synthe_tourner(int k, int rang, double v) {
    if (le(controles, k) != nullptr) le(controles, k)->tourner(rang, v);
}

extern "C" {
SMTG_EXPORT_SYMBOL bool bundleEntry(void*) { return true; }
SMTG_EXPORT_SYMBOL bool bundleExit() { return true; }
SMTG_EXPORT_SYMBOL IPluginFactory* PLUGIN_API GetPluginFactory() { return new Fabrique(); }
}
