// TakoTakt Atelier : ce que l'hôte prête à un plugin. Qui il est, des messages pour que ses deux moitiés se parlent, un
// flux d'octets pour ses états, et les réglages qui bougent pendant un bloc.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <map>
#include <span>
#include <string>
#include <variant>
#include <vector>

#include "plugins/vst3.h"

namespace atelier::plugins {

// Un objet compté, comme VST3 les veut : il part avec sa dernière référence.
template <typename Interface>
class Compte : public Interface {
public:
    virtual ~Compte() = default;
    tresult PLUGIN_API queryInterface(const Steinberg::TUID iid, void** obj) override {
        if (Steinberg::FUnknownPrivate::iidEqual(iid, Interface::iid) || Steinberg::FUnknownPrivate::iidEqual(iid, Steinberg::FUnknown::iid)) {
            addRef();
            *obj = static_cast<Interface*>(this);
            return Steinberg::kResultOk;
        }
        *obj = nullptr;
        return Steinberg::kNoInterface;
    }
    Steinberg::uint32 PLUGIN_API addRef() override { return ++references_; }
    Steinberg::uint32 PLUGIN_API release() override {
        const Steinberg::uint32 reste = --references_;
        if (reste == 0) delete this;
        return reste;
    }

private:
    std::atomic<Steinberg::uint32> references_{1};
};

// Un objet que quelqu'un d'autre tient (l'hôte lui-même, un bloc) : ses références ne comptent pas.
template <typename Interface>
class Prete : public Interface {
public:
    virtual ~Prete() = default;
    tresult PLUGIN_API queryInterface(const Steinberg::TUID iid, void** obj) override {
        const bool moi = Steinberg::FUnknownPrivate::iidEqual(iid, Interface::iid) || Steinberg::FUnknownPrivate::iidEqual(iid, Steinberg::FUnknown::iid);
        *obj = moi ? static_cast<Interface*>(this) : nullptr;
        return moi ? Steinberg::kResultOk : Steinberg::kNoInterface;
    }
    Steinberg::uint32 PLUGIN_API addRef() override { return 1; }
    Steinberg::uint32 PLUGIN_API release() override { return 1; }
};

class Attributs final : public Compte<vst::IAttributeList> {
public:
    tresult PLUGIN_API setInt(AttrID id, Steinberg::int64 v) override;
    tresult PLUGIN_API getInt(AttrID id, Steinberg::int64& v) override;
    tresult PLUGIN_API setFloat(AttrID id, double v) override;
    tresult PLUGIN_API getFloat(AttrID id, double& v) override;
    tresult PLUGIN_API setString(AttrID id, const vst::TChar* v) override;
    tresult PLUGIN_API getString(AttrID id, vst::TChar* v, Steinberg::uint32 octets) override;
    tresult PLUGIN_API setBinary(AttrID id, const void* v, Steinberg::uint32 octets) override;
    tresult PLUGIN_API getBinary(AttrID id, const void*& v, Steinberg::uint32& octets) override;

private:
    using Texte = std::vector<vst::TChar>;          // avec son zéro
    using Octets = std::vector<std::uint8_t>;
    std::map<std::string, std::variant<Steinberg::int64, double, Texte, Octets>> valeurs_;
};

class Message final : public Compte<vst::IMessage> {
public:
    Steinberg::FIDString PLUGIN_API getMessageID() override { return id_.c_str(); }
    void PLUGIN_API setMessageID(Steinberg::FIDString id) override { id_ = id != nullptr ? id : ""; }
    vst::IAttributeList* PLUGIN_API getAttributes() override { return attributs_; }

private:
    std::string id_;
    IPtr<vst::IAttributeList> attributs_ = Steinberg::owned(static_cast<vst::IAttributeList*>(new Attributs()));
};

// Qui nous sommes, et ce que nous savons faire. Une pour tout le moteur.
class Application final : public Prete<vst::IHostApplication> {
public:
    static Application& ici();
    tresult PLUGIN_API queryInterface(const Steinberg::TUID iid, void** obj) override;
    tresult PLUGIN_API getName(vst::String128 nom) override;
    tresult PLUGIN_API createInstance(Steinberg::TUID classe, Steinberg::TUID iid, void** obj) override;

private:
    class Interfaces final : public Prete<vst::IPlugInterfaceSupport> {
    public:
        tresult PLUGIN_API isPlugInterfaceSupported(const Steinberg::TUID iid) override;
    };
    Interfaces interfaces_;
};

// Un état, en mémoire. Borné : un plugin qui écrirait sans fin s'arrête là, et le flux le dit.
class Flux final : public Prete<Steinberg::IBStream> {
public:
    explicit Flux(std::size_t au_plus) : au_plus_(au_plus) {}
    explicit Flux(std::span<const std::uint8_t> octets) : octets_(octets.begin(), octets.end()), au_plus_(octets.size()) {}
    tresult PLUGIN_API read(void* vers, Steinberg::int32 n, Steinberg::int32* lus) override;
    tresult PLUGIN_API write(void* de, Steinberg::int32 n, Steinberg::int32* ecrits) override;
    tresult PLUGIN_API seek(Steinberg::int64 ou, Steinberg::int32 mode, Steinberg::int64* arrive) override;
    tresult PLUGIN_API tell(Steinberg::int64* ou) override;
    void au_debut() { place_ = 0; }
    bool deborde() const { return deborde_; }
    const std::vector<std::uint8_t>& octets() const { return octets_; }

private:
    std::vector<std::uint8_t> octets_;
    std::size_t au_plus_, place_ = 0;
    bool deborde_ = false;
};

// Les réglages qui bougent pendant un bloc, dans un sens ou dans l'autre. Toute la place est prise d'avance : ajouter une
// valeur n'alloue rien, et ce qui ne tient pas se refuse.
class Changements final : public Prete<vst::IParameterChanges> {
public:
    static constexpr int REGLAGES = 128;
    class Suite final : public Prete<vst::IParamValueQueue> {
    public:
        static constexpr int POINTS = 16;
        vst::ParamID PLUGIN_API getParameterId() override { return id_; }
        Steinberg::int32 PLUGIN_API getPointCount() override { return nombre_; }
        tresult PLUGIN_API getPoint(Steinberg::int32 rang, Steinberg::int32& trame, vst::ParamValue& valeur) override;
        tresult PLUGIN_API addPoint(Steinberg::int32 trame, vst::ParamValue valeur, Steinberg::int32& rang) override;
        double derniere() const { return nombre_ > 0 ? points_[static_cast<std::size_t>(nombre_ - 1)].valeur : 0; }

    private:
        friend class Changements;
        struct Point {
            Steinberg::int32 trame = 0;
            double valeur = 0;
        };
        vst::ParamID id_ = 0;
        int nombre_ = 0;
        std::array<Point, POINTS> points_;
    };
    Steinberg::int32 PLUGIN_API getParameterCount() override { return nombre_; }
    vst::IParamValueQueue* PLUGIN_API getParameterData(Steinberg::int32 rang) override { return rang >= 0 && rang < nombre_ ? &suites_[static_cast<std::size_t>(rang)] : nullptr; }
    vst::IParamValueQueue* PLUGIN_API addParameterData(const vst::ParamID& id, Steinberg::int32& rang) override;
    void vider() { nombre_ = 0; }
    bool plein() const { return nombre_ >= REGLAGES; }
    // Une valeur pour tout le bloc : la dernière dite l'emporte.
    void poser(vst::ParamID id, double valeur);
    // Une valeur à cette trame, après celles déjà dites de ce réglage. Un plugin qui suit VST3 y va en ligne droite.
    void ajouter(vst::ParamID id, int trame, double valeur);
    const Suite& suite(int rang) const { return suites_[static_cast<std::size_t>(rang)]; }

private:
    int nombre_ = 0;
    std::array<Suite, REGLAGES> suites_;
};

// Ce que joue un synthé pendant un bloc. Toute la place est prise d'avance (celle de Jeu : rien ne s'y refuse).
class Notes final : public Prete<vst::IEventList> {
public:
    explicit Notes(std::size_t au_plus) : notes_(au_plus) {}
    Steinberg::int32 PLUGIN_API getEventCount() override { return nombre_; }
    tresult PLUGIN_API getEvent(Steinberg::int32 rang, vst::Event& e) override {
        if (rang < 0 || rang >= nombre_) return Steinberg::kInvalidArgument;
        e = notes_[static_cast<std::size_t>(rang)];
        return Steinberg::kResultOk;
    }
    tresult PLUGIN_API addEvent(vst::Event&) override { return Steinberg::kResultFalse; }
    void vider() { nombre_ = 0; }
    void ajouter(const vst::Event& e) {
        if (nombre_ < static_cast<int>(notes_.size())) notes_[static_cast<std::size_t>(nombre_++)] = e;
    }

private:
    std::vector<vst::Event> notes_;
    int nombre_ = 0;
};

// Aucune note n'entre dans un effet, et ce qu'un plugin en dirait se perd. Une liste vide plutôt que nulle : tous ne vérifient pas.
class AucunEvenement final : public Prete<vst::IEventList> {
public:
    Steinberg::int32 PLUGIN_API getEventCount() override { return 0; }
    tresult PLUGIN_API getEvent(Steinberg::int32, vst::Event&) override { return Steinberg::kResultFalse; }
    tresult PLUGIN_API addEvent(vst::Event&) override { return Steinberg::kResultFalse; }
};

}  // namespace atelier::plugins
