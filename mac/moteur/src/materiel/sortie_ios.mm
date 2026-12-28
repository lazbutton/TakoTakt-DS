// TakoTakt Atelier : la sortie d'un iPhone (voir sortie_ios.h).
#include "materiel/sortie_ios.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include <AVFAudio/AVFAudio.h>
#include <AudioToolbox/AudioToolbox.h>
#include <os/workgroup.h>

#include "materiel/session.h"
#include "materiel/tampons.h"

namespace atelier::materiel {

namespace {

// Ce qu'on demande quand l'app ne demande rien. Cinq millisecondes : sous un doigt, un bloc plus long se sent.
constexpr double FREQUENCE = 48000;
constexpr std::uint32_t BLOC = 256;
// L'écran verrouillé, iOS peut demander jusque-là d'un coup, quoi qu'on ait voulu ; l'unité refuserait de jouer si elle ne s'y
// attendait pas.
constexpr UInt32 BLOC_MAX = 4096;
// Fermée depuis ce temps, elle rend le son aux autres apps. Pas tout de suite : elle se ferme aussi pour se rouvrir.
constexpr std::int64_t RENDRE_NS = 500 * NSEC_PER_MSEC;
// La session est au programme : une sortie ne la rend pas si une autre du même programme s'est ouverte entre-temps (session.h).
SessionPartagee la_session;

std::string texte(NSString* s) { return s != nil ? std::string(s.UTF8String) : std::string(); }

std::string dire(NSError* e) { return e != nil ? texte(e.localizedDescription) : std::string("no reason given"); }

AVAudioSessionPortDescription* la_sortie() { return AVAudioSession.sharedInstance.currentRoute.outputs.firstObject; }

std::uint32_t trames(double secondes, double frequence) { return static_cast<std::uint32_t>(std::max(0L, std::lround(secondes * frequence))); }

}  // namespace

struct SortieIos::Dedans {
    // Entre les fils qui l'ouvrent, la ferment, et ceux des annonces.
    std::mutex verrou;
    AudioUnit unite = nullptr;
    os_workgroup_t groupe = nullptr;
    bool demarree = false;
    std::atomic<bool> suspendue{false}, a_regarder{false}, a_refaire{false}, liste{false};

    // Au fil du son.
    std::atomic<Rappel*> rappel{nullptr};
    SuiteDesAppels suite;
    std::atomic<std::uint32_t> plus_grand{0};       // le plus long appel vu

    std::vector<id> guets;

    static OSStatus rendre(void* moi, AudioUnitRenderActionFlags*, const AudioTimeStamp* heure, UInt32, UInt32 n, AudioBufferList* tampons) noexcept
        [[clang::nonblocking]] {
        auto* d = static_cast<Dedans*>(moi);
        Rappel* r = d->rappel.load(std::memory_order_acquire);
        if (r == nullptr || tampons == nullptr) return noErr;
        if (n > d->plus_grand.load(std::memory_order_relaxed)) d->plus_grand.store(n, std::memory_order_relaxed);
        if ((heure->mFlags & kAudioTimeStampSampleTimeValid) != 0 && d->suite.saute(heure->mSampleTime, n)) r->compter_decrochage();
        remplir_tampons(tampons, {1, 2}, *r);
        return noErr;
    }

    // Le système prend le son pour lui. S'il nous laisse encore un appel ou deux, il s'éteint sans claquer.
    void suspendre() {
        const std::lock_guard l(verrou);
        if (!demarree || suspendue) return;
        Rappel* r = rappel.load();
        r->couper(true);
        for (int i = 0; i < 10 && !r->eteint(); i++) std::this_thread::sleep_for(std::chrono::milliseconds(2));
        AudioOutputUnitStop(unite);
        suspendue = true;
    }
    void reprendre() {
        const std::lock_guard l(verrou);
        if (!demarree || !suspendue) return;
        if (![AVAudioSession.sharedInstance setActive:YES error:nil]) return;       // pas encore à nous : on redemandera
        suite.repartir();
        rappel.load()->couper(false);
        if (AudioOutputUnitStart(unite) != noErr) return;
        suspendue = false;
        a_regarder = true;          // le casque a pu changer entre-temps
    }
};

SortieIos::SortieIos() : d_(std::make_shared<Dedans>()) {}

SortieIos::~SortieIos() {
    fermer();
    for (const id& g : d_->guets) [NSNotificationCenter.defaultCenter removeObserver:g];
}

std::vector<Description> SortieIos::lister() {
    @autoreleasepool {
        AVAudioSessionPortDescription* p = la_sortie();
        if (p == nil) return {};
        return {{texte(p.UID), texte(p.portName), {44100, 48000}}};
    }
}

Ouverte SortieIos::prevue(const Choix& choix) {
    @autoreleasepool {
        AVAudioSession* s = AVAudioSession.sharedInstance;
        const double f = choix.frequence > 0 ? choix.frequence : (s.sampleRate > 0 ? s.sampleRate : FREQUENCE);
        return {texte(la_sortie().UID), f, choix.bloc > 0 ? choix.bloc : BLOC, 0};
    }
}

bool SortieIos::ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) {
    fermer();
    @autoreleasepool {
        const std::lock_guard l(d_->verrou);
        la_session.annoncer();
        AVAudioSession* s = AVAudioSession.sharedInstance;
        NSError* e = nil;
        // « Playback » : le son sort même quand le téléphone est sur silencieux, et l'app joue encore quand elle est derrière.
        if (![s setCategory:AVAudioSessionCategoryPlayback error:&e]) {
            pourquoi = "The phone does not let the app play: " + dire(e);
            return false;
        }
        // Des souhaits : l'appareil en fait ce qu'il peut, et c'est ce qu'il donne qui compte.
        const double voulue = choix.frequence > 0 ? choix.frequence : FREQUENCE;
        [s setPreferredSampleRate:voulue error:nil];
        [s setPreferredIOBufferDuration:(choix.bloc > 0 ? choix.bloc : BLOC) / voulue error:nil];
        if (![s setActive:YES error:&e]) {
            pourquoi = "Another app is using the sound: " + dire(e);
            return false;
        }
        const double f = s.sampleRate;
        const std::uint32_t bloc = std::clamp(std::max(trames(s.IOBufferDuration, f), d_->plus_grand.load()), 16u, static_cast<std::uint32_t>(BLOC_MAX));
        if (f < 8000) {
            pourquoi = "The sound output does not tell its sample rate";
            return false;
        }

        AudioComponentDescription quoi{};
        quoi.componentType = kAudioUnitType_Output;
        quoi.componentSubType = kAudioUnitSubType_RemoteIO;
        quoi.componentManufacturer = kAudioUnitManufacturer_Apple;
        AudioComponent c = AudioComponentFindNext(nullptr, &quoi);
        OSStatus rate = c != nullptr ? AudioComponentInstanceNew(c, &d_->unite) : static_cast<OSStatus>(kAudioUnitErr_NoConnection);
        auto poser = [&](AudioUnitPropertyID id, AudioUnitScope portee, const auto& v) {
            if (rate == noErr) rate = AudioUnitSetProperty(d_->unite, id, portee, 0, &v, sizeof v);
        };
        AudioStreamBasicDescription forme{};
        forme.mSampleRate = f;
        forme.mFormatID = kAudioFormatLinearPCM;
        forme.mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked | kAudioFormatFlagIsNonInterleaved;
        forme.mBitsPerChannel = 32;
        forme.mChannelsPerFrame = 2;
        forme.mFramesPerPacket = 1;
        forme.mBytesPerFrame = forme.mBytesPerPacket = 4;
        // L'entrée de l'unité (son bus 1, le micro) reste comme elle vient : fermée.
        poser(kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, forme);
        poser(kAudioUnitProperty_MaximumFramesPerSlice, kAudioUnitScope_Global, BLOC_MAX);
        poser(kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, AURenderCallbackStruct{&Dedans::rendre, d_.get()});
        if (rate == noErr) rate = AudioUnitInitialize(d_->unite);
        if (rate != noErr) {
            pourquoi = "The sound output does not open (Core Audio, error " + std::to_string(rate) + ")";
            if (d_->unite != nullptr) AudioComponentInstanceDispose(d_->unite);
            d_->unite = nullptr;
            return false;
        }
        // Le groupe de travail de son fil : ceux qui calculent pour elle y entreront.
        void* g = nullptr;
        UInt32 taille = sizeof g;
        if (AudioUnitGetProperty(d_->unite, kAudioOutputUnitProperty_OSWorkgroup, kAudioUnitScope_Global, 0, static_cast<void*>(&g), &taille) == noErr)
            d_->groupe = (__bridge_transfer os_workgroup_t)g;

        ouverte_ = {texte(la_sortie().UID), f, bloc, bloc + trames(s.outputLatency, f)};
        d_->a_regarder = d_->a_refaire = d_->suspendue = false;
        la_session.ouverte();
        ouverte = ouverte_;
        return true;
    }
}

bool SortieIos::demarrer(Rappel& rappel, std::string& pourquoi) {
    if (d_->guets.empty()) guetter();
    OSStatus e = noErr;
    {
        const std::lock_guard l(d_->verrou);
        d_->suite.repartir();
        d_->rappel = &rappel;
        e = AudioOutputUnitStart(d_->unite);
        d_->demarree = e == noErr;
    }
    if (e == noErr) return true;
    pourquoi = "The sound output does not start (Core Audio, error " + std::to_string(e) + ")";
    fermer();
    return false;
}

void SortieIos::fermer() {
    const std::lock_guard l(d_->verrou);
    if (d_->unite == nullptr) return;
    // Au retour, son fil n'appelle plus.
    AudioOutputUnitStop(d_->unite);
    AudioUnitUninitialize(d_->unite);
    AudioComponentInstanceDispose(d_->unite);
    d_->unite = nullptr;
    d_->demarree = false;
    d_->suspendue = false;
    d_->rappel = nullptr;
    d_->groupe = nullptr;
    // La musique d'une autre app, qu'on avait fait taire, peut reprendre ; sauf si une sortie du programme, celle-ci ou une
    // autre, s'ouvre d'ici là : lui rendre la session sous les pieds lui couperait le son.
    const std::uint64_t celle_la = la_session.fermee();
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, RENDRE_NS), dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
      la_session.rendre(celle_la, [] {
          [AVAudioSession.sharedInstance setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
      });
    });
}

void* SortieIos::groupe() { return (__bridge void*)d_->groupe; }

bool SortieIos::suspendue() const { return d_->suspendue; }

void SortieIos::reprendre() { d_->reprendre(); }

Sortie::Change SortieIos::changement() {
    @autoreleasepool {
        if (d_->a_refaire.exchange(false)) return Change::a_rouvrir;
        // Suspendue, elle n'est pas à nous : ce qu'elle dit d'elle ne vaut rien.
        if (d_->suspendue) return Change::rien;
        // Un appel bien plus long que promis (l'écran verrouillé) : la console n'a pas assez d'avance pour lui.
        const bool plus_long = d_->plus_grand > ouverte_.bloc + ouverte_.bloc / 2;
        if (d_->a_regarder.exchange(false)) {
            AVAudioSession* s = AVAudioSession.sharedInstance;
            const std::uint32_t bloc = trames(s.IOBufferDuration, ouverte_.frequence);
            const auto ecart = std::abs(static_cast<long>(trames(s.outputLatency, ouverte_.frequence) + ouverte_.bloc) - static_cast<long>(ouverte_.retard));
            // Moins de deux millisecondes de plus ou de moins jusqu'à l'oreille ne se voient pas.
            if (std::fabs(s.sampleRate - ouverte_.frequence) > 0.5 || bloc > ouverte_.bloc || static_cast<double>(ecart) > 0.002 * ouverte_.frequence) return Change::a_rouvrir;
        }
        if (plus_long) return Change::a_rouvrir;
        return d_->liste.exchange(false) ? Change::liste : Change::rien;
    }
}

// Les annonces du système. Elles gardent ce qu'elles partagent avec la sortie, pas la sortie.
void SortieIos::guetter() {
    NSNotificationCenter* centre = NSNotificationCenter.defaultCenter;
    const std::shared_ptr<Dedans> d = d_;
    auto quand = [&](NSNotificationName quoi, void (^faire)(NSNotification*)) {
        d_->guets.push_back([centre addObserverForName:quoi object:nil queue:nil usingBlock:faire]);
    };
    quand(AVAudioSessionInterruptionNotification, ^(NSNotification* n) {
      const NSUInteger sorte = [n.userInfo[AVAudioSessionInterruptionTypeKey] unsignedIntegerValue];
      const NSUInteger conseil = [n.userInfo[AVAudioSessionInterruptionOptionKey] unsignedIntegerValue];
      if (sorte == AVAudioSessionInterruptionTypeBegan) d->suspendre();
      else if ((conseil & AVAudioSessionInterruptionOptionShouldResume) != 0) d->reprendre();
    });
    quand(AVAudioSessionRouteChangeNotification, ^(NSNotification*) {
      d->plus_grand = 0;
      d->a_regarder = true;
      d->liste = true;
    });
    quand(AVAudioSessionMediaServicesWereResetNotification, ^(NSNotification*) { d->a_refaire = true; });
    // L'app revient devant : ce que le système n'a pas dit de reprendre est redemandé. Par son nom, sans se lier à UIKit.
    quand(@"UIApplicationDidBecomeActiveNotification", ^(NSNotification*) { d->reprendre(); });
}

}  // namespace atelier::materiel
