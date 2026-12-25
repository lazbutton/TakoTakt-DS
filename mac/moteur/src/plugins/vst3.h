// TakoTakt Atelier : les interfaces VST3 (tiers/vst3/) telles que les prend src/plugins/, et ce qu'il faut pour en
// parler : un identifiant de classe et son texte, une chaîne UTF-16 et son UTF-8. Aucun autre dossier ne l'inclut.
#pragma once

#include <cstdint>
#include <string>

#include "pluginterfaces/base/funknown.h"
#include "pluginterfaces/base/ibstream.h"
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/base/smartpointer.h"
#include "pluginterfaces/gui/iplugview.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivstevents.h"
#include "pluginterfaces/vst/ivsthostapplication.h"
#include "pluginterfaces/vst/ivstmessage.h"
#include "pluginterfaces/vst/ivstparameterchanges.h"
#include "pluginterfaces/vst/ivstpluginterfacesupport.h"
#include "pluginterfaces/vst/ivstprocesscontext.h"

namespace atelier::plugins {

namespace vst = Steinberg::Vst;
using Steinberg::IPtr;
using Steinberg::tresult;

// Les seize octets d'une classe, en 32 chiffres hexadécimaux majuscules : ce qu'écrivent les autres hôtes, les
// .vstpreset et les moduleinfo.json.
std::string texte_de(const Steinberg::TUID classe);
bool classe_de(const std::string& texte, Steinberg::TUID classe);

std::string utf8_de(const Steinberg::char16* texte, int au_plus);
// Un nom ASCII, dans une chaîne de 128 caractères.
void ecrire_nom(const char* nom, vst::String128 vers);
// Les huit bits d'un champ de taille fixe, qui n'a pas toujours son zéro à la fin.
std::string borne(const Steinberg::char8* texte, std::size_t taille);

// Cette interface d'un objet, ou nul.
template <typename I>
IPtr<I> demander(Steinberg::FUnknown* objet) {
    void* p = nullptr;
    if (objet == nullptr || objet->queryInterface(I::iid, &p) != Steinberg::kResultOk) return nullptr;
    return Steinberg::owned(static_cast<I*>(p));
}

}  // namespace atelier::plugins
