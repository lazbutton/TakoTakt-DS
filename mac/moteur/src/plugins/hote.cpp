// TakoTakt Atelier : ce que l'hôte prête à un plugin (voir hote.h).
#include "plugins/hote.h"

#include <algorithm>
#include <cstring>

namespace atelier::plugins {

using Steinberg::kInvalidArgument;
using Steinberg::kResultFalse;
using Steinberg::kResultOk;
using Steinberg::FUnknownPrivate::iidEqual;

tresult PLUGIN_API Attributs::setInt(AttrID id, Steinberg::int64 v) {
    if (id == nullptr) return kInvalidArgument;
    valeurs_[id] = v;
    return kResultOk;
}
tresult PLUGIN_API Attributs::setFloat(AttrID id, double v) {
    if (id == nullptr) return kInvalidArgument;
    valeurs_[id] = v;
    return kResultOk;
}
tresult PLUGIN_API Attributs::setString(AttrID id, const vst::TChar* v) {
    if (id == nullptr || v == nullptr) return kInvalidArgument;
    std::size_t n = 0;
    while (v[n] != 0) n++;
    valeurs_[id] = Texte(v, v + n + 1);
    return kResultOk;
}
tresult PLUGIN_API Attributs::setBinary(AttrID id, const void* v, Steinberg::uint32 octets) {
    if (id == nullptr || (v == nullptr && octets > 0)) return kInvalidArgument;
    const auto* o = static_cast<const std::uint8_t*>(v);
    valeurs_[id] = Octets(o, o + octets);
    return kResultOk;
}

namespace {
template <typename T, typename Valeurs>
const T* chercher(const Valeurs& valeurs, const char* id) {
    if (id == nullptr) return nullptr;
    const auto i = valeurs.find(id);
    return i != valeurs.end() ? std::get_if<T>(&i->second) : nullptr;
}
}  // namespace

tresult PLUGIN_API Attributs::getInt(AttrID id, Steinberg::int64& v) {
    const auto* x = chercher<Steinberg::int64>(valeurs_, id);
    if (x == nullptr) return kResultFalse;
    v = *x;
    return kResultOk;
}
tresult PLUGIN_API Attributs::getFloat(AttrID id, double& v) {
    const auto* x = chercher<double>(valeurs_, id);
    if (x == nullptr) return kResultFalse;
    v = *x;
    return kResultOk;
}
tresult PLUGIN_API Attributs::getString(AttrID id, vst::TChar* v, Steinberg::uint32 octets) {
    const auto* x = chercher<Texte>(valeurs_, id);
    const std::size_t place = octets / sizeof(vst::TChar);
    if (x == nullptr || v == nullptr || place == 0) return kResultFalse;
    const std::size_t n = std::min(place, x->size());
    std::memcpy(v, x->data(), n * sizeof(vst::TChar));
    v[n - 1] = 0;       // coupée, elle garde son zéro
    return kResultOk;
}
tresult PLUGIN_API Attributs::getBinary(AttrID id, const void*& v, Steinberg::uint32& octets) {
    const auto* x = chercher<Octets>(valeurs_, id);
    octets = 0;
    if (x == nullptr) return kResultFalse;
    v = x->data();
    octets = static_cast<Steinberg::uint32>(x->size());
    return kResultOk;
}

Application& Application::ici() {
    static Application a;
    return a;
}

tresult PLUGIN_API Application::queryInterface(const Steinberg::TUID iid, void** obj) {
    if (iidEqual(iid, vst::IPlugInterfaceSupport::iid)) return interfaces_.queryInterface(iid, obj);
    return Prete::queryInterface(iid, obj);
}

tresult PLUGIN_API Application::getName(vst::String128 nom) {
    ecrire_nom("TakoTakt Atelier", nom);
    return kResultOk;
}

tresult PLUGIN_API Application::createInstance(Steinberg::TUID classe, Steinberg::TUID iid, void** obj) {
    *obj = nullptr;
    if (iidEqual(classe, vst::IMessage::iid) && iidEqual(iid, vst::IMessage::iid)) *obj = static_cast<vst::IMessage*>(new Message());
    else if (iidEqual(classe, vst::IAttributeList::iid) && iidEqual(iid, vst::IAttributeList::iid)) *obj = static_cast<vst::IAttributeList*>(new Attributs());
    return *obj != nullptr ? kResultOk : kResultFalse;
}

// Les interfaces d'un plugin que cet hôte emploie vraiment.
tresult PLUGIN_API Application::Interfaces::isPlugInterfaceSupported(const Steinberg::TUID iid) {
    for (const Steinberg::FUID& f : {vst::IComponent::iid, vst::IAudioProcessor::iid, vst::IEditController::iid, vst::IConnectionPoint::iid, Steinberg::IPlugView::iid,
                                      vst::IMidiMapping::iid})
        if (iidEqual(iid, f)) return kResultOk;
    return kResultFalse;
}

tresult PLUGIN_API Flux::read(void* vers, Steinberg::int32 n, Steinberg::int32* lus) {
    if (vers == nullptr || n < 0) return kInvalidArgument;
    const std::size_t reste = octets_.size() - std::min(place_, octets_.size()), pris = std::min(reste, static_cast<std::size_t>(n));
    if (pris > 0) std::memcpy(vers, octets_.data() + place_, pris);
    place_ += pris;
    if (lus != nullptr) *lus = static_cast<Steinberg::int32>(pris);
    return kResultOk;
}

tresult PLUGIN_API Flux::write(void* de, Steinberg::int32 n, Steinberg::int32* ecrits) {
    if (ecrits != nullptr) *ecrits = 0;
    if (n < 0 || (de == nullptr && n > 0)) return kInvalidArgument;
    const auto combien = static_cast<std::size_t>(n);
    if (combien > au_plus_ || place_ > au_plus_ - combien) {
        deborde_ = true;
        return Steinberg::kOutOfMemory;
    }
    if (octets_.size() < place_ + combien) octets_.resize(place_ + combien);
    if (combien > 0) std::memcpy(octets_.data() + place_, de, combien);
    place_ += combien;
    if (ecrits != nullptr) *ecrits = n;
    return kResultOk;
}

tresult PLUGIN_API Flux::seek(Steinberg::int64 ou, Steinberg::int32 mode, Steinberg::int64* arrive) {
    const Steinberg::int64 base = mode == kIBSeekCur ? static_cast<Steinberg::int64>(place_) : (mode == kIBSeekEnd ? static_cast<Steinberg::int64>(octets_.size()) : 0);
    // Au-delà de la fin : à la fin. Rien n'oblige un plugin à écrire là où il a sauté.
    const auto fin = static_cast<Steinberg::int64>(octets_.size());
    if (ou > fin || ou < -fin) ou = ou > 0 ? fin : -fin;
    place_ = static_cast<std::size_t>(std::clamp<Steinberg::int64>(base + ou, 0, fin));
    if (arrive != nullptr) *arrive = static_cast<Steinberg::int64>(place_);
    return kResultOk;
}

tresult PLUGIN_API Flux::tell(Steinberg::int64* ou) {
    if (ou == nullptr) return kInvalidArgument;
    *ou = static_cast<Steinberg::int64>(place_);
    return kResultOk;
}

tresult PLUGIN_API Changements::Suite::getPoint(Steinberg::int32 rang, Steinberg::int32& trame, vst::ParamValue& valeur) {
    if (rang < 0 || rang >= nombre_) return kInvalidArgument;
    trame = points_[static_cast<std::size_t>(rang)].trame;
    valeur = points_[static_cast<std::size_t>(rang)].valeur;
    return kResultOk;
}

tresult PLUGIN_API Changements::Suite::addPoint(Steinberg::int32 trame, vst::ParamValue valeur, Steinberg::int32& rang) {
    // Pleine : la dernière place prend la dernière valeur. C'est là que le réglage finit le bloc.
    if (nombre_ < POINTS) nombre_++;
    rang = nombre_ - 1;
    points_[static_cast<std::size_t>(rang)] = {trame, valeur};
    return kResultOk;
}

vst::IParamValueQueue* PLUGIN_API Changements::addParameterData(const vst::ParamID& id, Steinberg::int32& rang) {
    for (int i = 0; i < nombre_; i++)
        if (suites_[static_cast<std::size_t>(i)].id_ == id) {
            rang = i;
            return &suites_[static_cast<std::size_t>(i)];
        }
    if (plein()) return nullptr;
    rang = nombre_++;
    Suite& s = suites_[static_cast<std::size_t>(rang)];
    s.id_ = id;
    s.nombre_ = 0;
    return &s;
}

void Changements::ajouter(vst::ParamID id, int trame, double valeur) {
    Steinberg::int32 rang = 0;
    if (addParameterData(id, rang) != nullptr) suites_[static_cast<std::size_t>(rang)].addPoint(trame, valeur, rang);
}

void Changements::poser(vst::ParamID id, double valeur) {
    Steinberg::int32 rang = 0;
    if (addParameterData(id, rang) == nullptr) return;
    Suite& s = suites_[static_cast<std::size_t>(rang)];
    s.nombre_ = 1;
    s.points_[0] = {0, valeur};
}

}  // namespace atelier::plugins
