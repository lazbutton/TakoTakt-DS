// TakoTakt Atelier : la boucle de Cocoa dans le fil principal du moteur (voir cocoa.h).
// Avant tout le reste : les en-têtes d'AppKit prennent DBL_MAX sans le demander, et le clang de LLVM ne le donne plus une fois
// passé par <cmath>.
#include <cfloat>

#include "plugins/cocoa.h"

#include <algorithm>
#include <cerrno>
#include <chrono>
#include <csignal>
#include <cstddef>
#include <cstdio>
#include <utility>

#include <fcntl.h>
#include <pthread.h>
#include <sys/event.h>
#include <unistd.h>

#import <AppKit/AppKit.h>

// Ce que le compilateur écrit pour @autoreleasepool, quand l'accolade ouvrante et la fermante sont dans deux fonctions.
extern "C" void* objc_autoreleasePoolPush(void);
extern "C" void objc_autoreleasePoolPop(void*);

@interface AtelierDelegue : NSObject <NSApplicationDelegate>
@end
@implementation AtelierDelegue
// La session du Mac se ferme. Le moteur finit comme sur un signal, et c'est sa fin qui répond : dire non retiendrait tout.
- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication*)__unused app {
    kill(getpid(), SIGTERM);
    return NSTerminateLater;
}
- (BOOL)applicationSupportsSecureRestorableState:(NSApplication*)__unused app {
    return YES;
}
@end

namespace atelier::plugins::cocoa {

namespace {

using std::chrono::steady_clock;

constexpr short REVEIL = 0x5454;                        // notre événement à nous : « va voir la prise »
constexpr double RAPPEL_S = 0.25;                       // retenue, la boucle repasse au moins aussi souvent
constexpr std::chrono::seconds APRES_LA_DERNIERE(1);

struct Etat {
    bool essayee = false, prete = false;
    Service service;
    int ouvertes = 0;
    steady_clock::time_point derniere_fermee{};

    // Où en est la pile.
    bool attend = false;                // dans attendre()
    int evenements = 0;                 // un événement est en train d'être traité
    int profondeur = 0;                 // les boucles qui tournent l'une dans l'autre
    bool occupe = false;                // un Pendant vit
    bool sert = false;                  // entretemps() tourne, à cet étage
    int services = 0;                   // et à tous les étages

    // Une file du noyau pour tous les descripteurs, et un seul objet de Core Foundation qui la regarde.
    int file = -1;
    std::vector<pollfd> armes;
    CFFileDescriptorRef veilleur = nullptr;
    CFRunLoopTimerRef rappel = nullptr;
    // Pour toute la vie du programme.
    AtelierDelegue* __strong delegue = nil;
    id<NSObject> __strong eveille = nil;
};
Etat& l_etat() {
    // Jamais détruit : Cocoa peut encore y venir quand le programme finit.
    static auto* const e = new Etat();
    return *e;
}

void armer(std::span<const pollfd> f, int delai_ms) {
    Etat& e = l_etat();
    if (!e.prete) return;
    const auto dire = [&e](int fd, std::int16_t filtre, std::uint16_t quoi) {
        struct kevent k;
        EV_SET(&k, static_cast<uintptr_t>(fd), filtre, quoi, 0, 0, nullptr);
        kevent(e.file, &k, 1, nullptr, 0, nullptr);     // retirer ce qui est déjà fermé échoue, et c'est bien ainsi
    };
    for (const pollfd& a : e.armes) {
        const auto encore = [&a, f](short quoi) {
            return std::any_of(f.begin(), f.end(), [&a, quoi](const pollfd& x) { return x.fd == a.fd && (x.events & quoi) != 0; });
        };
        if ((a.events & POLLIN) != 0 && !encore(POLLIN)) dire(a.fd, EVFILT_READ, EV_DELETE);
        if ((a.events & POLLOUT) != 0 && !encore(POLLOUT)) dire(a.fd, EVFILT_WRITE, EV_DELETE);
    }
    e.armes.clear();
    for (const pollfd& x : f) {
        if (x.fd < 0) continue;
        // À chaque fois, même s'il y était : un descripteur fermé puis rouvert porte souvent le même numéro.
        if ((x.events & POLLIN) != 0) dire(x.fd, EVFILT_READ, EV_ADD);
        if ((x.events & POLLOUT) != 0) dire(x.fd, EVFILT_WRITE, EV_ADD);
        e.armes.push_back(x);
    }
    CFFileDescriptorEnableCallBacks(e.veilleur, kCFFileDescriptorReadCallBack);
    const double dans = delai_ms < 0 ? RAPPEL_S : std::min(RAPPEL_S, delai_ms / 1000.0);
    CFRunLoopTimerSetNextFireDate(e.rappel, CFAbsoluteTimeGetCurrent() + dans);
}

void armer_le_service(int delai_ms) {
    Etat& e = l_etat();
    if (e.prete && e.service.descripteurs) armer(e.service.descripteurs(e.occupe), delai_ms);
}

void reveiller() {
    [NSApp postEvent:[NSEvent otherEventWithType:NSEventTypeApplicationDefined
                                        location:NSZeroPoint
                                   modifierFlags:0
                                       timestamp:0
                                    windowNumber:0
                                         context:nil
                                         subtype:REVEIL
                                           data1:0
                                           data2:0]
             atStart:YES];
}

// Quelque chose est arrivé sur un descripteur, ou l'heure du rappel est venue. Si c'est attendre() qui attend, il suffit de lui
// faire rendre la main ; sinon une boucle tourne au-dessus de lui, et c'est d'ici qu'il faut servir.
void arrive(bool un_descripteur) {
    Etat& e = l_etat();
    // La file garde un descripteur « prêt » tant qu'on ne l'a pas relue, même vidé depuis.
    struct kevent lus[8];
    const timespec rien{0, 0};
    if (un_descripteur) kevent(e.file, nullptr, 0, lus, 8, &rien);
    if (e.sert || !e.service.entretemps) return;
    if (!e.occupe && e.evenements == 0 && e.profondeur < 2) {
        if (e.attend && un_descripteur) reveiller();
        return;
    }
    e.sert = true;
    e.services++;
    const int delai = e.service.entretemps(e.occupe);
    e.services--;
    e.sert = false;
    armer_le_service(delai);
}

void traiter(NSEvent* evenement) {
    Etat& e = l_etat();
    e.evenements++;
    // Ce que lève un plugin s'arrête ici, comme dans toute app : le moteur, lui, n'a rien fait.
    @try {
        [NSApp sendEvent:evenement];
        [NSApp updateWindows];
    } @catch (NSException* x) {
        std::fprintf(stderr, "atelier-moteur : une fenêtre de plugin a levé %s : %s\n", x.name.UTF8String, x.reason.UTF8String);
    } @catch (...) {
        std::fprintf(stderr, "atelier-moteur : une fenêtre de plugin a levé une exception\n");
    }
    e.evenements--;
}

}  // namespace

bool preparer() {
    Etat& e = l_etat();
    if (e.essayee) return e.prete;
    if (pthread_main_np() == 0) return false;
    e.essayee = true;
    @autoreleasepool {
        // Sans session d'écran (une machine qu'on mène de loin), Cocoa n'a rien à quoi parler.
        CFDictionaryRef session = CGSessionCopyCurrentDictionary();
        if (session == nullptr) return false;
        CFRelease(session);
        // Rien ne se rouvre tout seul au lancement suivant, et rien ne s'écrit pour cela : c'est l'app qui demande.
        [NSUserDefaults.standardUserDefaults registerDefaults:@{@"ApplePersistenceIgnoreState" : @YES, @"NSQuitAlwaysKeepsWindows" : @NO}];
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
        e.delegue = [[AtelierDelegue alloc] init];
        NSApp.delegate = e.delegue;
        [NSApp finishLaunching];
        // macOS endort une app dont aucune fenêtre ne se voit : celle-ci joue. (Le Mac, lui, peut s'endormir.)
        e.eveille = [NSProcessInfo.processInfo beginActivityWithOptions:NSActivityUserInitiatedAllowingIdleSystemSleep reason:@"The sound engine plays"];

        e.file = kqueue();
        fcntl(e.file, F_SETFD, FD_CLOEXEC);
        e.veilleur = CFFileDescriptorCreate(nullptr, e.file, true, [](CFFileDescriptorRef, CFOptionFlags, void*) { arrive(true); }, nullptr);
        if (e.veilleur == nullptr) return false;
        CFRunLoopSourceRef source = CFFileDescriptorCreateRunLoopSource(nullptr, e.veilleur, 0);
        CFRunLoopAddSource(CFRunLoopGetMain(), source, kCFRunLoopCommonModes);
        CFRelease(source);
        e.rappel = CFRunLoopTimerCreateWithHandler(nullptr, CFAbsoluteTimeGetCurrent() + RAPPEL_S, RAPPEL_S, 0, 0, ^(CFRunLoopTimerRef) { arrive(false); });
        CFRunLoopAddTimer(CFRunLoopGetMain(), e.rappel, kCFRunLoopCommonModes);
        // Les boucles l'une dans l'autre : un plugin peut en lancer une d'une minuterie, sans aucun événement.
        CFRunLoopObserverRef etages = CFRunLoopObserverCreateWithHandler(nullptr, kCFRunLoopEntry | kCFRunLoopExit, true, 0, ^(CFRunLoopObserverRef, CFRunLoopActivity quoi) {
            l_etat().profondeur += quoi == kCFRunLoopEntry ? 1 : -1;
        });
        CFRunLoopAddObserver(CFRunLoopGetMain(), etages, kCFRunLoopCommonModes);
        CFRelease(etages);
    }
    e.prete = true;
    if (e.occupe) armer_le_service(-1);
    return true;
}

void servir(Service s) { l_etat().service = std::move(s); }

void compter(int de_plus) {
    Etat& e = l_etat();
    e.ouvertes += de_plus;
    if (de_plus < 0) e.derniere_fermee = steady_clock::now();
}

bool demandee() {
    const Etat& e = l_etat();
    if (!e.prete) return false;
    if (e.ouvertes > 0 || steady_clock::now() - e.derniere_fermee < APRES_LA_DERNIERE) return true;
    @autoreleasepool {
        for (NSWindow* f in NSApp.windows)
            if (f.visible) return true;
    }
    return false;
}

bool retenue() { return l_etat().services > 0; }

int attendre(std::span<pollfd> f, int delai_ms) {
    Etat& e = l_etat();
    const auto regarder = [f] {
        const int n = poll(f.data(), static_cast<nfds_t>(f.size()), 0);
        return n < 0 && errno == EINTR ? 0 : n;
    };
    @autoreleasepool {
        // Quelque chose attend déjà : on passe quand même par les fenêtres, qu'une app bavarde ne doit pas figer.
        const double delai = regarder() != 0 ? 0 : delai_ms / 1000.0;
        e.profondeur = 0;
        e.attend = true;
        armer(f, delai_ms);
        NSEvent* evenement = [NSApp nextEventMatchingMask:NSEventMaskAny
                                                untilDate:delai < 0 ? NSDate.distantFuture : [NSDate dateWithTimeIntervalSinceNow:delai]
                                                   inMode:NSDefaultRunLoopMode
                                                  dequeue:YES];
        if (evenement != nil && !(evenement.type == NSEventTypeApplicationDefined && evenement.subtype == REVEIL)) traiter(evenement);
        e.attend = false;
        CFFileDescriptorDisableCallBacks(e.veilleur, kCFFileDescriptorReadCallBack);
    }
    // De nouveau : une boucle au-dessus de celle-ci a pu lire ce qui attendait.
    return regarder();
}

void laisser_faire() {
    // Un plugin fait déjà tourner la boucle, plus bas : elle s'en charge.
    if (retenue()) return;
    for (int i = 0; i < 32 && CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0, true) == kCFRunLoopRunHandledSource; i++) {}
}

Pendant::Pendant() : bassin_(objc_autoreleasePoolPush()) {
    Etat& e = l_etat();
    occupe_avant_ = std::exchange(e.occupe, true);
    sert_avant_ = std::exchange(e.sert, false);
    armer_le_service(-1);
}

Pendant::~Pendant() {
    Etat& e = l_etat();
    e.occupe = occupe_avant_;
    e.sert = sert_avant_;
    if (e.prete && !e.occupe) CFFileDescriptorDisableCallBacks(e.veilleur, kCFFileDescriptorReadCallBack);
    objc_autoreleasePoolPop(bassin_);
}

}  // namespace atelier::plugins::cocoa
