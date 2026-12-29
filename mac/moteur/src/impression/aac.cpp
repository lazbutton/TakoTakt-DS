// TakoTakt Atelier : l'AAC du système (voir aac.h).
#include "impression/aac.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>

#include <AudioToolbox/AudioToolbox.h>

namespace atelier::impression {

namespace {

constexpr std::array<double, 13> FREQUENCES = {96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350};
constexpr std::size_t ENTETE = 7, TRAME = 1024, TRAME_MAX = (1 << 13) - 1;
constexpr UInt32 VOIES = 2;

class Convertisseur {
public:
    Convertisseur(const AudioStreamBasicDescription& de, const AudioStreamBasicDescription& vers) { bon_ = AudioConverterNew(&de, &vers, &c_) == noErr; }
    ~Convertisseur() {
        if (bon_) AudioConverterDispose(c_);
    }
    Convertisseur(const Convertisseur&) = delete;
    Convertisseur& operator=(const Convertisseur&) = delete;
    bool bon() const { return bon_; }
    AudioConverterRef prendre() const { return c_; }
    bool poser(AudioConverterPropertyID quoi, UInt32 v) { return AudioConverterSetProperty(c_, quoi, sizeof v, &v) == noErr; }

private:
    AudioConverterRef c_ = nullptr;
    bool bon_ = false;
};

AudioStreamBasicDescription nu(double frequence) {
    AudioStreamBasicDescription a{};
    a.mSampleRate = frequence;
    a.mFormatID = kAudioFormatLinearPCM;
    a.mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked;
    a.mBitsPerChannel = 32;
    a.mChannelsPerFrame = VOIES;
    a.mFramesPerPacket = 1;
    a.mBytesPerFrame = a.mBytesPerPacket = VOIES * sizeof(float);
    return a;
}
AudioStreamBasicDescription code(double frequence) {
    AudioStreamBasicDescription a{};
    a.mSampleRate = frequence;
    a.mFormatID = kAudioFormatMPEG4AAC;
    a.mChannelsPerFrame = VOIES;
    a.mFramesPerPacket = TRAME;
    return a;
}

struct Entree {
    const float* ici;
    std::size_t reste;
};
OSStatus donner(AudioConverterRef, UInt32* n, AudioBufferList* l, AudioStreamPacketDescription**, void* u) {
    auto* e = static_cast<Entree*>(u);
    const std::size_t k = std::min<std::size_t>(*n, e->reste);
    l->mBuffers[0].mNumberChannels = VOIES;
    l->mBuffers[0].mDataByteSize = static_cast<UInt32>(k * VOIES * sizeof(float));
    l->mBuffers[0].mData = const_cast<float*>(e->ici);
    e->ici += k * VOIES;
    e->reste -= k;
    *n = static_cast<UInt32>(k);
    return noErr;
}

// L'en-tête d'une trame ADTS : AAC-LC, deux voies, sans somme de contrôle.
void ecrire_entete(std::vector<std::uint8_t>& o, std::size_t rang, std::size_t taille) {
    const std::size_t n = taille + ENTETE;
    o.push_back(0xFF);
    o.push_back(0xF1);
    o.push_back(static_cast<std::uint8_t>(1u << 6 | rang << 2));
    o.push_back(static_cast<std::uint8_t>(VOIES << 6 | n >> 11));
    o.push_back(static_cast<std::uint8_t>(n >> 3));
    o.push_back(static_cast<std::uint8_t>((n & 7) << 5 | 0x1F));
    o.push_back(0xFC);
}

struct Trames {
    const std::uint8_t* d;
    std::vector<AudioStreamPacketDescription> p;
    std::size_t i = 0;
    AudioStreamPacketDescription dite{};
};
OSStatus rendre(AudioConverterRef, UInt32* n, AudioBufferList* l, AudioStreamPacketDescription** dites, void* u) {
    auto* t = static_cast<Trames*>(u);
    if (t->i >= t->p.size()) {
        *n = 0;
        l->mBuffers[0].mDataByteSize = 0;
        return noErr;
    }
    const AudioStreamPacketDescription& p = t->p[t->i++];
    l->mBuffers[0].mNumberChannels = VOIES;
    l->mBuffers[0].mDataByteSize = p.mDataByteSize;
    l->mBuffers[0].mData = const_cast<std::uint8_t*>(t->d + p.mStartOffset);
    t->dite = {0, 0, p.mDataByteSize};
    if (dites != nullptr) *dites = &t->dite;
    *n = 1;
    return noErr;
}

}  // namespace

std::vector<std::uint8_t> coder_aac(std::span<const float> entrelace, double frequence, int debit) {
    const auto f = std::find(FREQUENCES.begin(), FREQUENCES.end(), frequence);
    if (f == FREQUENCES.end() || entrelace.empty()) return {};
    Convertisseur c(nu(frequence), code(frequence));
    if (!c.bon()) return {};
    c.poser(kAudioConverterCodecQuality, kAudioConverterQuality_Max);
    c.poser(kAudioCodecPropertyBitRateControlMode, kAudioCodecBitRateControlMode_VariableConstrained);
    if (!c.poser(kAudioConverterEncodeBitRate, static_cast<UInt32>(debit))) return {};
    std::vector<std::uint8_t> o, b(TRAME_MAX * 8);
    std::array<AudioStreamPacketDescription, 8> p{};
    Entree e{entrelace.data(), entrelace.size() / VOIES};
    for (;;) {
        UInt32 n = p.size();
        AudioBufferList l{};
        l.mNumberBuffers = 1;
        l.mBuffers[0] = {VOIES, static_cast<UInt32>(b.size()), b.data()};
        if (AudioConverterFillComplexBuffer(c.prendre(), donner, &e, &n, &l, p.data()) != noErr) return {};
        if (n == 0) return o;
        for (UInt32 i = 0; i < n; i++) {
            const std::size_t taille = p[i].mDataByteSize;
            if (taille + ENTETE > TRAME_MAX) return {};
            ecrire_entete(o, static_cast<std::size_t>(f - FREQUENCES.begin()), taille);
            const auto* d = b.data() + p[i].mStartOffset;
            o.insert(o.end(), d, d + taille);
        }
    }
}

Decode decoder_aac(std::span<const std::uint8_t> o, std::size_t trames_max) {
    Trames t{o.data(), {}, 0, {}};
    std::size_t rang = FREQUENCES.size();
    for (std::size_t i = 0; i < o.size();) {
        if (o.size() - i < ENTETE || o[i] != 0xFF || (o[i + 1] & 0xF6) != 0xF0) return {};
        // La même forme d'un bout à l'autre : AAC-LC, deux voies, une seule trame par bloc.
        const std::size_t entete = (o[i + 1] & 1) != 0 ? ENTETE : ENTETE + 2;
        const std::size_t ici = o[i + 2] >> 2 & 15, voies = (o[i + 2] & 1u) << 2 | o[i + 3] >> 6;
        const std::size_t n = (o[i + 3] & 3u) << 11 | static_cast<std::size_t>(o[i + 4]) << 3 | o[i + 5] >> 5;
        if (o[i + 2] >> 6 != 1 || voies != VOIES || (o[i + 6] & 3) != 0 || ici >= FREQUENCES.size() || (rang < FREQUENCES.size() && ici != rang)) return {};
        if (n <= entete || n > o.size() - i) return {};
        rang = ici;
        t.p.push_back({static_cast<SInt64>(i + entete), 0, static_cast<UInt32>(n - entete)});
        i += n;
        if (t.p.size() * TRAME > trames_max + 2 * TRAME) return {};
    }
    if (t.p.empty()) return {};
    Decode r;
    r.frequence = FREQUENCES[rang];
    Convertisseur c(code(r.frequence), nu(r.frequence));
    if (!c.bon()) return {};
    // Rien de coupé : l'amorce se saute ici, à la trame près.
    c.poser(kAudioConverterPrimeMethod, kConverterPrimeMethod_None);
    r.son.reserve(t.p.size() * TRAME * VOIES);
    std::vector<float> b(4096 * VOIES);
    for (;;) {
        UInt32 n = 4096;
        AudioBufferList l{};
        l.mNumberBuffers = 1;
        l.mBuffers[0] = {VOIES, static_cast<UInt32>(b.size() * sizeof(float)), b.data()};
        if (AudioConverterFillComplexBuffer(c.prendre(), rendre, &t, &n, &l, nullptr) != noErr) return {};
        if (n == 0) return r;
        for (std::size_t i = 0; i < static_cast<std::size_t>(n) * VOIES; i++)
            if (!std::isfinite(b[i])) return {};
        r.son.insert(r.son.end(), b.begin(), b.begin() + static_cast<std::ptrdiff_t>(n) * VOIES);
    }
}

}  // namespace atelier::impression
