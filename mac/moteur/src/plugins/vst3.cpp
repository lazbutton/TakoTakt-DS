// TakoTakt Atelier : ce qu'il faut pour parler VST3 (voir vst3.h).
#include "plugins/vst3.h"

#include <cstring>

// Les identifiants des interfaces que l'hôte emploie. Ceux de FUnknown, d'IBStream et d'IPluginBase sont dans
// tiers/vst3/pluginterfaces/base/coreiids.cpp.
namespace Steinberg {
DEF_CLASS_IID(Vst::IComponent)
DEF_CLASS_IID(Vst::IAudioProcessor)
DEF_CLASS_IID(Vst::IEditController)
DEF_CLASS_IID(Vst::IMidiMapping)
DEF_CLASS_IID(Vst::IConnectionPoint)
DEF_CLASS_IID(Vst::IComponentHandler)
DEF_CLASS_IID(Vst::IComponentHandler2)
DEF_CLASS_IID(Vst::IParamValueQueue)
DEF_CLASS_IID(Vst::IParameterChanges)
DEF_CLASS_IID(Vst::IEventList)
DEF_CLASS_IID(Vst::IMessage)
DEF_CLASS_IID(Vst::IAttributeList)
DEF_CLASS_IID(Vst::IHostApplication)
DEF_CLASS_IID(Vst::IPlugInterfaceSupport)
DEF_CLASS_IID(IPlugView)
DEF_CLASS_IID(IPlugFrame)
}  // namespace Steinberg

namespace atelier::plugins {

std::string texte_de(const Steinberg::TUID classe) {
    constexpr char CHIFFRES[] = "0123456789ABCDEF";
    std::string s;
    for (int i = 0; i < 16; i++) {
        const auto o = static_cast<unsigned char>(classe[i]);
        s += CHIFFRES[o >> 4];
        s += CHIFFRES[o & 15];
    }
    return s;
}

bool classe_de(const std::string& texte, Steinberg::TUID classe) {
    if (texte.size() != 32) return false;
    auto chiffre = [](char c) { return c >= '0' && c <= '9' ? c - '0' : (c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1); };
    for (std::size_t i = 0; i < 16; i++) {
        const int a = chiffre(texte[2 * i]), b = chiffre(texte[2 * i + 1]);
        if (a < 0 || b < 0) return false;
        classe[i] = static_cast<char>(static_cast<unsigned char>(a * 16 + b));
    }
    return true;
}

std::string utf8_de(const Steinberg::char16* texte, int au_plus) {
    std::string s;
    auto octet = [&s](std::uint32_t v) { s += static_cast<char>(static_cast<unsigned char>(v)); };
    for (int i = 0; i < au_plus && texte[i] != 0; i++) {
        std::uint32_t c = static_cast<std::uint16_t>(texte[i]);
        if (c >= 0xD800 && c < 0xDC00 && i + 1 < au_plus && static_cast<std::uint16_t>(texte[i + 1]) >= 0xDC00 && static_cast<std::uint16_t>(texte[i + 1]) < 0xE000)
            c = 0x10000 + ((c - 0xD800) << 10) + (static_cast<std::uint16_t>(texte[++i]) - 0xDC00u);
        else if (c >= 0xD800 && c < 0xE000) c = 0xFFFD;
        if (c < 0x80) octet(c);
        else if (c < 0x800) octet(0xC0 | c >> 6), octet(0x80 | (c & 63));
        else if (c < 0x10000) octet(0xE0 | c >> 12), octet(0x80 | (c >> 6 & 63)), octet(0x80 | (c & 63));
        else octet(0xF0 | c >> 18), octet(0x80 | (c >> 12 & 63)), octet(0x80 | (c >> 6 & 63)), octet(0x80 | (c & 63));
    }
    return s;
}

void ecrire_nom(const char* nom, vst::String128 vers) {
    int i = 0;
    for (; i < 127 && nom[i] != 0; i++) vers[i] = static_cast<Steinberg::char16>(static_cast<unsigned char>(nom[i]));
    vers[i] = 0;
}

std::string borne(const Steinberg::char8* texte, std::size_t taille) { return {texte, strnlen(texte, taille)}; }

}  // namespace atelier::plugins
