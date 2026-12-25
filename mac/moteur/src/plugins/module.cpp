// TakoTakt Atelier : un paquet .vst3 chargé (voir module.h).
#include "plugins/module.h"

#include <map>
#include <utility>

#include <CoreFoundation/CoreFoundation.h>

#include "plugins/hote.h"

namespace atelier::plugins {

namespace {

std::string dire_l_erreur(CFErrorRef e) {
    if (e == nullptr) return {};
    std::string s;
    if (CFStringRef t = CFErrorCopyFailureReason(e); t != nullptr) {
        char c[256];
        if (CFStringGetCString(t, c, sizeof c, kCFStringEncodingUTF8)) s = c;
        CFRelease(t);
    }
    CFRelease(e);
    return s;
}

}  // namespace

Module* Module::prendre(const std::string& chemin, std::string& pourquoi) {
    // Jamais rendus : voir module.h.
    static auto* const tous = new std::map<std::string, std::unique_ptr<Module>>();
    if (const auto i = tous->find(chemin); i != tous->end()) return i->second.get();
    std::unique_ptr<Module> m(new Module(chemin));
    if (!m->charger(pourquoi)) return nullptr;
    return tous->emplace(chemin, std::move(m)).first->second.get();
}

bool Module::charger(std::string& pourquoi) {
    if (pourquoi = illisible(chemin_); !pourquoi.empty()) return false;
    CFURLRef url = CFURLCreateFromFileSystemRepresentation(nullptr, reinterpret_cast<const UInt8*>(chemin_.data()), static_cast<CFIndex>(chemin_.size()), true);
    CFBundleRef paquet = url != nullptr ? CFBundleCreate(nullptr, url) : nullptr;
    if (url != nullptr) CFRelease(url);
    CFErrorRef erreur = nullptr;
    if (paquet == nullptr || !CFBundleLoadExecutableAndReturnError(paquet, &erreur)) {
        const std::string dit = dire_l_erreur(erreur);
        pourquoi = dit.empty() ? "macOS could not load it" : "macOS could not load it: " + dit;
        return false;
    }
    using Entrer = bool (*)(CFBundleRef);
    using Donner = Steinberg::IPluginFactory* (*)();
    const auto entrer = reinterpret_cast<Entrer>(CFBundleGetFunctionPointerForName(paquet, CFSTR("bundleEntry")));
    const auto donner = reinterpret_cast<Donner>(CFBundleGetFunctionPointerForName(paquet, CFSTR("GetPluginFactory")));
    if (entrer == nullptr || donner == nullptr) {
        pourquoi = "It is not a VST3 plugin";
        return false;
    }
    if (!entrer(paquet)) {
        pourquoi = "It refused to start";
        return false;
    }
    fabrique_ = Steinberg::owned(donner());
    if (!fabrique_) {
        pourquoi = "It refused to start";
        return false;
    }
    if (const auto f = demander<Steinberg::IPluginFactory3>(fabrique_)) f->setHostContext(&Application::ici());
    return true;
}

std::vector<Trouve> Module::presenter() const {
    std::vector<Trouve> tous;
    Steinberg::PFactoryInfo info;
    std::string editeur;
    if (fabrique_->getFactoryInfo(&info) == Steinberg::kResultOk) editeur = borne(info.vendor, sizeof info.vendor);
    const auto f2 = demander<Steinberg::IPluginFactory2>(fabrique_);
    const auto f3 = demander<Steinberg::IPluginFactory3>(fabrique_);
    for (Steinberg::int32 i = 0; i < fabrique_->countClasses(); i++) {
        Trouve t;
        t.chemin = chemin_;
        std::string categorie;
        // Le plus récent qu'il sache dire : les noms en Unicode, sinon les genres, sinon le nom seul.
        Steinberg::PClassInfoW w;
        Steinberg::PClassInfo2 c2;
        Steinberg::PClassInfo c;
        if (f3 && f3->getClassInfoUnicode(i, &w) == Steinberg::kResultOk) {
            t = {texte_de(w.cid), utf8_de(w.name, Steinberg::PClassInfo::kNameSize), utf8_de(w.vendor, Steinberg::PClassInfo2::kVendorSize),
                 utf8_de(w.version, Steinberg::PClassInfo2::kVersionSize), borne(w.subCategories, sizeof w.subCategories), chemin_};
            categorie = borne(w.category, sizeof w.category);
        } else if (f2 && f2->getClassInfo2(i, &c2) == Steinberg::kResultOk) {
            t = {texte_de(c2.cid), borne(c2.name, sizeof c2.name), borne(c2.vendor, sizeof c2.vendor), borne(c2.version, sizeof c2.version),
                 borne(c2.subCategories, sizeof c2.subCategories), chemin_};
            categorie = borne(c2.category, sizeof c2.category);
        } else if (fabrique_->getClassInfo(i, &c) == Steinberg::kResultOk) {
            t = {texte_de(c.cid), borne(c.name, sizeof c.name), {}, {}, {}, chemin_};
            categorie = borne(c.category, sizeof c.category);
        }
        if (t.editeur.empty()) t.editeur = editeur;
        if (est_un_effet(categorie, t.genres)) tous.push_back(std::move(t));
    }
    return tous;
}

}  // namespace atelier::plugins
