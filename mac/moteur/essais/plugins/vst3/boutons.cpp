// TakoTakt Atelier : le plugin d'essai à boutons (S640). Un vrai plugin VST3, à part du premier (essai.cpp) pour que celui-ci garde
// son état et son paquet : « Essai Buttons », trois mille boutons, une entrée et une sortie stéréo en 64 bits, ses deux moitiés à
// part. Leurs numéros ne sont pas leurs rangs (numero_du_rang), comme ceux de beaucoup de vrais plugins.
//
//   Level   le volume, de ×0 à ×1. Il suit VST3 à la lettre : en ligne droite d'un point au suivant.
//   Mode    cinq positions. Il ne fait rien au son ; le plugin compte celles par où il est passé.
//   Drive   le volume aussi, mais à la manière des plugins qui ne regardent que la dernière valeur d'un bloc.
//   Odd     de 0,5 à 1, il plante en jouant.
//   Tell    allumé, il rend au lieu du son ce que vaut Level, trame par trame.
//   Partial les suivants, sans effet. Un sur cent est caché, un sur cent ne fait que se montrer.
//
// Ce que font aussi de vrais plugins : il alloue et prend un verrou en jouant ; il redit au dehors ce qu'on lui mène
// (outputParameterChanges) ; bavard (essai_boutons_bavard), il le redit comme si une main le tournait ; et si on le lui demande
// avant de le charger (essai_boutons_partage), ses deux moitiés n'ont qu'une seule mémoire, comme celles de JUCE : ce que la
// fenêtre montre et ce que le son emploie sont la même valeur.
//
// L'essai le touche par ses fonctions « essai_boutons_… », prises dans le paquet chargé : il n'a pas de fenêtre.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <mutex>
#include <set>
#include <vector>

#include "pluginterfaces/base/funknown.h"
#include "pluginterfaces/base/ibstream.h"
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivstparameterchanges.h"

using namespace Steinberg;
using namespace Steinberg::Vst;

namespace Steinberg {
DEF_CLASS_IID(Vst::IComponent)
DEF_CLASS_IID(Vst::IAudioProcessor)
DEF_CLASS_IID(Vst::IEditController)
DEF_CLASS_IID(Vst::IComponentHandler)
DEF_CLASS_IID(Vst::IParamValueQueue)
DEF_CLASS_IID(Vst::IParameterChanges)
}  // namespace Steinberg

namespace {

constexpr int NOMBRE = 3000;
enum Rang : int { LEVEL, MODE, DRIVE, ODD, TELL };
constexpr ParamID numero_du_rang(int r) { return 0x40000000u + static_cast<ParamID>(r) * 7919u; }
int rang_de(ParamID n) {
    const ParamID ecart = n - 0x40000000u;
    return ecart % 7919u == 0 && ecart / 7919u < NOMBRE ? static_cast<int>(ecart / 7919u) : -1;
}
constexpr double defaut_de(int r) { return r == LEVEL || r == DRIVE ? 1 : 0; }

const TUID CLASSE = INLINE_UID(0x54414B4F, 0x45535341, 0x49424F55, 0x00000001);
const TUID CLASSE_CONTROLE = INLINE_UID(0x54414B4F, 0x45535341, 0x49424F55, 0x00000002);

// Ce que l'essai règle et relit, pour tous les exemplaires.
std::atomic<bool> bavard{false}, sans_le_mode{false}, partage{false};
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

struct Valeurs {
    std::array<std::atomic<double>, NOMBRE> v;
    Valeurs() {
        for (int r = 0; r < NOMBRE; r++) (*this)[r] = defaut_de(r);
    }
    std::atomic<double>& operator[](int r) { return v[static_cast<std::size_t>(r)]; }
    bool lire_de(IBStream* s) {
        std::vector<double> lus(NOMBRE);
        if (s == nullptr || !lire(s, lus.data(), static_cast<int32>(lus.size() * sizeof(double)))) return false;
        for (int r = 0; r < NOMBRE; r++) (*this)[r] = std::clamp(lus[static_cast<std::size_t>(r)], 0.0, 1.0);
        return true;
    }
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
    int32 PLUGIN_API getBusCount(MediaType type, BusDirection) override { return type == kAudio ? 1 : 0; }
    tresult PLUGIN_API getBusInfo(MediaType type, BusDirection sens, int32 rang, BusInfo& info) override {
        if (type != kAudio || rang != 0) return kInvalidArgument;
        info = {};
        info.mediaType = type;
        info.direction = sens;
        info.channelCount = 2;
        info.busType = kMain;
        info.flags = BusInfo::kDefaultActive;
        return kResultOk;
    }
    tresult PLUGIN_API getRoutingInfo(RoutingInfo&, RoutingInfo&) override { return kNotImplemented; }
    tresult PLUGIN_API activateBus(MediaType, BusDirection, int32, TBool) override { return kResultOk; }
    tresult PLUGIN_API setActive(TBool oui) override {
        actif_ = oui != 0;
        return kResultOk;
    }
    tresult PLUGIN_API setState(IBStream* s) override {
        return valeurs_->lire_de(s) ? kResultOk : kResultFalse;
    }
    tresult PLUGIN_API getState(IBStream* s) override {
        std::vector<double> v(NOMBRE);
        for (int r = 0; r < NOMBRE; r++) v[static_cast<std::size_t>(r)] = (*valeurs_)[r];
        return s != nullptr && ecrire(s, v.data(), static_cast<int32>(v.size() * sizeof(double))) ? kResultOk : kResultFalse;
    }
    tresult PLUGIN_API setBusArrangements(SpeakerArrangement*, int32, SpeakerArrangement*, int32) override { return kResultOk; }
    tresult PLUGIN_API getBusArrangement(BusDirection, int32, SpeakerArrangement& a) override {
        a = SpeakerArr::kStereo;
        return kResultOk;
    }
    tresult PLUGIN_API canProcessSampleSize(int32) override { return kResultOk; }
    uint32 PLUGIN_API getLatencySamples() override { return 0; }
    tresult PLUGIN_API setupProcessing(ProcessSetup&) override { return actif_ ? kResultFalse : kResultOk; }
    tresult PLUGIN_API setProcessing(TBool) override { return kResultOk; }
    uint32 PLUGIN_API getTailSamples() override { return kNoTail; }

    tresult PLUGIN_API process(ProcessData& d) override {
        if (!actif_ || d.symbolicSampleSize != kSample64) std::abort();
        Valeurs& valeurs = *valeurs_;
        // Ce qu'aucun fil du son ne devrait faire, et que font de vrais plugins : la barrière de l'hôte est là pour cela.
        const std::lock_guard<std::mutex> verrou(verrou_);
        std::vector<double> niveau(static_cast<std::size_t>(d.numSamples), valeurs[LEVEL]);
        const int32 menes = d.inputParameterChanges != nullptr ? d.inputParameterChanges->getParameterCount() : 0;
        for (int32 q = 0; q < menes; q++) {
            IParamValueQueue* suite = d.inputParameterChanges->getParameterData(q);
            const int r = suite != nullptr ? rang_de(suite->getParameterId()) : -1;
            if (r < 0) {
                inconnus_++;
                continue;
            }
            int32 avant = -1;
            double de = valeurs[r];
            for (int32 k = 0; k < suite->getPointCount(); k++) {
                int32 trame = 0;
                ParamValue v = 0;
                if (suite->getPoint(k, trame, v) != kResultOk) continue;
                // Rangés, dans le bloc, et de 0 à 1 : VST3 le veut.
                if (trame < avant || trame > std::max(d.numSamples - 1, 0) || v < 0 || v > 1) std::abort();
                points_++;
                if (r == LEVEL)
                    for (int32 i = avant + 1; i <= trame && i < d.numSamples; i++) niveau[static_cast<std::size_t>(i)] = de + (v - de) * (i - avant) / (trame - avant);
                if (r == MODE) {
                    const std::lock_guard<std::mutex> autre(ou_);
                    passe_par_.insert(static_cast<int>(std::lround(v * 4)));
                    if (std::fabs(v * 4 - std::round(v * 4)) > 1e-9) std::abort();      // entre deux crans
                }
                avant = trame;
                de = v;
            }
            for (int32 i = avant + 1; r == LEVEL && avant >= 0 && i < d.numSamples; i++) niveau[static_cast<std::size_t>(i)] = de;
            valeurs[r] = de;
            // Il le redit au dehors, comme s'il l'avait décidé.
            int32 rang = 0;
            if (d.outputParameterChanges != nullptr)
                if (IParamValueQueue* s = d.outputParameterChanges->addParameterData(numero_du_rang(r), rang)) s->addPoint(0, de, rang);
        }
        blocs_++;
        if (d.numSamples == 0) return kResultOk;
        if (valeurs[ODD] >= 0.5) {
            volatile int* nulle_part = nullptr;
            *nulle_part = 1;
        }
        const bool dit = valeurs[TELL] >= 0.5;
        const double drive = valeurs[DRIVE];
        for (int32 i = 0; i < d.numSamples; i++)
            for (int c = 0; c < 2; c++) {
                const double v = niveau[static_cast<std::size_t>(i)];
                d.outputs[0].channelBuffers64[c][i] = dit ? v : v * drive * d.inputs[0].channelBuffers64[c][i];
            }
        return kResultOk;
    }

    double valeur(int r) const { return (*valeurs_)[r]; }
    const std::shared_ptr<Valeurs>& valeurs() const { return valeurs_; }
    int points() const { return points_; }
    int inconnus() const { return inconnus_; }
    int modes() {
        const std::lock_guard<std::mutex> v(ou_);
        int m = 0;
        for (const int p : passe_par_) m |= 1 << p;
        passe_par_.clear();
        return m;
    }

private:
    std::mutex verrou_, ou_;
    std::shared_ptr<Valeurs> valeurs_ = std::make_shared<Valeurs>();
    std::atomic<int> points_{0}, blocs_{0}, inconnus_{0};
    std::set<int> passe_par_;
    bool actif_ = false;
};

// ---- La moitié qui montre.
class Controle final : public Objet<IEditController> {
public:
    Controle() {
        const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
        // L'hôte vient de faire l'autre moitié.
        if (partage && !calculs.empty()) valeurs_ = calculs.back()->valeurs();
        controles.push_back(this);
    }
    ~Controle() {
        const std::lock_guard<std::mutex> v(les_uns_et_les_autres);
        std::erase(controles, this);
    }
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override { OFFRE(IEditController) OFFRE(IPluginBase) OFFRE_SOI(IEditController) }
    tresult PLUGIN_API initialize(FUnknown*) override { return kResultOk; }
    tresult PLUGIN_API terminate() override { return kResultOk; }
    tresult PLUGIN_API setComponentState(IBStream* s) override {
        return valeurs_->lire_de(s) ? kResultOk : kResultFalse;
    }
    tresult PLUGIN_API setState(IBStream*) override { return kResultOk; }
    tresult PLUGIN_API getState(IBStream* s) override {
        // Certains y gardent aussi ce que montrent leurs boutons : rien de ce qu'un fil mène ne doit s'y voir.
        const double v[2] = {(*valeurs_)[LEVEL], (*valeurs_)[MODE]};
        return s != nullptr && ecrire(s, v, sizeof v) ? kResultOk : kResultFalse;
    }
    int32 PLUGIN_API getParameterCount() override { return NOMBRE; }
    tresult PLUGIN_API getParameterInfo(int32 r, ParameterInfo& i) override {
        if (r < 0 || r >= NOMBRE) return kInvalidArgument;
        constexpr const char* NOMS[] = {"Level", "Mode", "Drive", "Odd", "Tell"};
        i = {};
        i.id = numero_du_rang(r);
        // D'une version à l'autre, un plugin perd un bouton : il n'est plus à personne.
        if (r == MODE && sans_le_mode) i.id = 7;
        char nom[32];
        std::snprintf(nom, sizeof nom, "Partial %d", r - TELL);
        nommer(r <= TELL ? NOMS[r] : nom, i.title);
        if (r == LEVEL) nommer("dB", i.units);
        i.stepCount = r == MODE ? 4 : (r == ODD || r == TELL ? 1 : 0);
        i.defaultNormalizedValue = defaut_de(r);
        i.flags = ParameterInfo::kCanAutomate;
        if (r % 100 == 50) i.flags = ParameterInfo::kIsReadOnly | ParameterInfo::kIsHidden;
        if (r % 100 == 51) i.flags = ParameterInfo::kIsReadOnly;
        return kResultOk;
    }
    tresult PLUGIN_API getParamStringByValue(ParamID n, ParamValue v, String128 texte) override {
        constexpr const char* MODES[] = {"Tape", "Tube", "Fold", "Bits", "Clip"};
        const int r = rang_de(n);
        char t[32];
        if (r < 0) return kInvalidArgument;
        if (r == MODE) std::snprintf(t, sizeof t, "%s", MODES[std::lround(std::clamp(v, 0.0, 1.0) * 4)]);
        else if (r == LEVEL && v <= 0) std::snprintf(t, sizeof t, "-inf");
        else if (r == LEVEL) std::snprintf(t, sizeof t, "%.1f", 20 * std::log10(v));
        else std::snprintf(t, sizeof t, "%.0f %%", v * 100);
        nommer(t, texte);
        return kResultOk;
    }
    tresult PLUGIN_API getParamValueByString(ParamID, TChar*, ParamValue&) override { return kNotImplemented; }
    ParamValue PLUGIN_API normalizedParamToPlain(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API plainParamToNormalized(ParamID, ParamValue v) override { return v; }
    ParamValue PLUGIN_API getParamNormalized(ParamID n) override {
        const int r = rang_de(n);
        return r < 0 ? 0 : (*valeurs_)[r].load();
    }
    tresult PLUGIN_API setParamNormalized(ParamID n, ParamValue v) override {
        const int r = rang_de(n);
        if (r < 0) return kInvalidArgument;
        // Il garde ses valeurs en simple précision, comme les plugins de JUCE.
        (*valeurs_)[r] = static_cast<double>(static_cast<float>(v));
        if (bavard && poignee_ != nullptr) poignee_->performEdit(n, v);
        return kResultOk;
    }
    tresult PLUGIN_API setComponentHandler(IComponentHandler* p) override {
        poignee_ = p;
        return kResultOk;
    }
    IPlugView* PLUGIN_API createView(FIDString) override { return nullptr; }

    // Comme sous la main, dans sa fenêtre : il commence, bouge, finit.
    void tourner(int r, double v, int quand) {
        const ParamID n = numero_du_rang(r);
        if (poignee_ == nullptr) return;
        if ((quand & 1) != 0) poignee_->beginEdit(n);
        (*valeurs_)[r] = v;
        poignee_->performEdit(n, v);
        if ((quand & 2) != 0) poignee_->endEdit(n);
    }
    // Quelqu'un redit une valeur sans que personne y ait touché.
    void redire(int r, double v) {
        if (poignee_ != nullptr) poignee_->performEdit(numero_du_rang(r), v);
    }
    // Un réglage tout fait : cinq cents boutons d'un coup, puis un mot pour dire de tout relire.
    void tout_fait(double niveau, double mode) {
        (*valeurs_)[LEVEL] = niveau;
        (*valeurs_)[MODE] = mode;
        for (int r = 100; r < 600; r++) (*valeurs_)[r] = 0.25;
        if (poignee_ == nullptr) return;
        // Ceux que personne ne tient se disent comme des gestes : beaucoup de plugins le font.
        for (int r = 100; r < 600; r++) poignee_->performEdit(numero_du_rang(r), 0.25);
        poignee_->restartComponent(kParamValuesChanged);
    }

private:
    IComponentHandler* poignee_ = nullptr;
    std::shared_ptr<Valeurs> valeurs_ = std::make_shared<Valeurs>();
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
        *i = PClassInfo(k == 0 ? CLASSE : CLASSE_CONTROLE, PClassInfo::kManyInstances, k == 0 ? kVstAudioEffectClass : kVstComponentControllerClass, "Essai Buttons");
        return kResultOk;
    }
    tresult PLUGIN_API getClassInfo2(int32 k, PClassInfo2* i) override {
        if (k < 0 || k > 1) return kInvalidArgument;
        *i = PClassInfo2(k == 0 ? CLASSE : CLASSE_CONTROLE, PClassInfo::kManyInstances, k == 0 ? kVstAudioEffectClass : kVstComponentControllerClass, "Essai Buttons", 0, k == 0 ? "Fx" : "",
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
POUR_L_ESSAI int essai_boutons_vivants() { return vivants; }
POUR_L_ESSAI void essai_boutons_bavard(int oui) { bavard = oui != 0; }
POUR_L_ESSAI void essai_boutons_partage(int oui) { partage = oui != 0; }
POUR_L_ESSAI void essai_boutons_sans_le_mode(int oui) { sans_le_mode = oui != 0; }
POUR_L_ESSAI unsigned essai_boutons_numero(int rang) { return numero_du_rang(rang); }
// « k » : lequel des exemplaires vivants. Ce que vaut un bouton chez sa moitié qui calcule, puis chez celle qui montre.
POUR_L_ESSAI double essai_boutons_calcule(int k, int rang) { return le(calculs, k) != nullptr ? le(calculs, k)->valeur(rang) : -1; }
POUR_L_ESSAI double essai_boutons_montre(int k, int rang) { return le(controles, k) != nullptr ? le(controles, k)->getParamNormalized(numero_du_rang(rang)) : -1; }
POUR_L_ESSAI int essai_boutons_points(int k) { return le(calculs, k) != nullptr ? le(calculs, k)->points() : -1; }
POUR_L_ESSAI int essai_boutons_inconnus(int k) { return le(calculs, k) != nullptr ? le(calculs, k)->inconnus() : -1; }
// Les positions de « Mode » par où il est passé depuis la dernière fois, un bit chacune.
POUR_L_ESSAI int essai_boutons_modes(int k) { return le(calculs, k) != nullptr ? le(calculs, k)->modes() : -1; }
POUR_L_ESSAI void essai_boutons_tourner(int k, int rang, double v, int quand) {
    if (Controle* c = le(controles, k)) c->tourner(rang, v, quand);
}
POUR_L_ESSAI void essai_boutons_redire(int k, int rang, double v) {
    if (Controle* c = le(controles, k)) c->redire(rang, v);
}
POUR_L_ESSAI void essai_boutons_tout_fait(int k, double niveau, double mode) {
    if (Controle* c = le(controles, k)) c->tout_fait(niveau, mode);
}

extern "C" {
SMTG_EXPORT_SYMBOL bool bundleEntry(void*) { return true; }
SMTG_EXPORT_SYMBOL bool bundleExit() { return true; }
SMTG_EXPORT_SYMBOL IPluginFactory* PLUGIN_API GetPluginFactory() { return new Fabrique(); }
}
