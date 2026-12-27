// TakoTakt Atelier : la fenêtre d'un plugin (voir fenetre.h).
// Avant tout le reste : les en-têtes d'AppKit prennent DBL_MAX sans le demander, et le clang de LLVM ne le donne plus une fois
// passé par <cmath>.
#include <cfloat>

#include "plugins/fenetre.h"

#include <algorithm>
#include <cmath>
#include <utility>

#import <AppKit/AppKit.h>

#include "plugins/cocoa.h"
#include "plugins/hote.h"

using atelier::plugins::temoin::Passage;
using Steinberg::IPlugView;
using Steinberg::kResultOk;
using Steinberg::ViewRect;

namespace {

// Une vue qui dit n'importe quoi de sa taille ne fait pas une fenêtre qu'on ne peut plus attraper.
constexpr int COTE_MIN = 40, COTE_MAX = 8000;

ViewRect rect_de(NSSize s) { return {0, 0, static_cast<Steinberg::int32>(std::lround(s.width)), static_cast<Steinberg::int32>(std::lround(s.height))}; }
NSSize taille_de(const ViewRect& r) { return NSMakeSize(std::clamp(r.getWidth(), COTE_MIN, COTE_MAX), std::clamp(r.getHeight(), COTE_MIN, COTE_MAX)); }

NSRect cadre_de(const ViewRect& r) {
    const NSSize s = taille_de(r);
    return NSMakeRect(0, 0, s.width, s.height);
}

}  // namespace

// La fenêtre. Tout ce qui y arrive passe par elle, y compris depuis une boucle du plugin : c'est donc elle qui dit au témoin
// qui travaille. Et comme le moteur n'a pas de menu, les raccourcis d'un texte (une licence à coller) sont ici.
@interface AtelierFenetre : NSWindow
@property(nonatomic) Passage* qui;
@end

@implementation AtelierFenetre
- (void)sendEvent:(NSEvent*)evenement {
    if (self.qui == nullptr) {
        [super sendEvent:evenement];
        return;
    }
    const atelier::plugins::temoin::Dedans ici(*self.qui);
    [super sendEvent:evenement];
}
- (BOOL)performKeyEquivalent:(NSEvent*)evenement {
    if ([super performKeyEquivalent:evenement]) return YES;
    const NSEventModifierFlags touches = evenement.modifierFlags & (NSEventModifierFlagCommand | NSEventModifierFlagShift | NSEventModifierFlagOption | NSEventModifierFlagControl);
    if (touches != NSEventModifierFlagCommand) return NO;
    NSString* c = evenement.charactersIgnoringModifiers;
    if ([c isEqualToString:@"w"]) {
        [self close];
        return YES;
    }
    if ([c isEqualToString:@"x"]) return [NSApp sendAction:@selector(cut:) to:nil from:self];
    if ([c isEqualToString:@"c"]) return [NSApp sendAction:@selector(copy:) to:nil from:self];
    if ([c isEqualToString:@"v"]) return [NSApp sendAction:@selector(paste:) to:nil from:self];
    if ([c isEqualToString:@"a"]) return [NSApp sendAction:@selector(selectAll:) to:nil from:self];
    return NO;
}
@end

// Ce que l'utilisateur fait à la fenêtre : la fermer, la tirer par un coin.
@interface AtelierGardien : NSObject <NSWindowDelegate>
@property(nonatomic) BOOL aFermer;
@property(nonatomic) BOOL sage;         // c'est nous, ou le plugin, qui changeons sa taille
@property(nonatomic) IPlugView* vue;    // à la Fenetre, qui l'ôte d'ici avant de la rendre
@end

@implementation AtelierGardien
- (void)windowWillClose:(NSNotification*)__unused avis {
    // Elle ne se voit déjà plus. Mais ce clic est encore sur la pile, et le plugin peut-être sous lui : sa vue lui est rendue
    // juste après (Rangement::ronde).
    self.aFermer = YES;
}
- (NSSize)windowWillResize:(NSWindow*)fenetre toSize:(NSSize)voulue {
    if (self.vue == nullptr) return voulue;
    ViewRect r = rect_de([fenetre contentRectForFrameRect:NSMakeRect(0, 0, voulue.width, voulue.height)].size);
    if (self.vue->checkSizeConstraint(&r) != kResultOk) return voulue;
    return [fenetre frameRectForContentRect:cadre_de(r)].size;
}
- (void)windowDidResize:(NSNotification*)avis {
    if (self.vue == nullptr || self.sage) return;
    ViewRect r = rect_de(((NSWindow*)avis.object).contentView.frame.size);
    self.vue->onSize(&r);
}
- (void)windowDidBecomeKey:(NSNotification*)__unused avis {
    if (self.vue != nullptr) self.vue->onFocus(true);
}
- (void)windowDidResignKey:(NSNotification*)__unused avis {
    if (self.vue != nullptr) self.vue->onFocus(false);
}
@end

namespace atelier::plugins {

struct Fenetre::Dedans final : public Prete<Steinberg::IPlugFrame> {
    AtelierFenetre* __strong fenetre = nil;
    AtelierGardien* __strong gardien = nil;
    IPtr<IPlugView> vue;
    bool attachee = false, visible = false;

    void prendre_la_taille(const ViewRect& r) {
        const NSRect avant = fenetre.frame;
        NSRect cadre = [fenetre frameRectForContentRect:cadre_de(r)];
        // Le haut ne bouge pas : la barre de titre reste sous la souris.
        cadre.origin = NSMakePoint(NSMinX(avant), NSMaxY(avant) - cadre.size.height);
        const BOOL sage = gardien.sage;
        gardien.sage = YES;
        [fenetre setFrame:cadre display:YES];
        gardien.sage = sage;
    }

    // Le plugin veut une autre taille : on la lui donne, puis VST3 veut qu'on la lui dise, avant de rendre la main.
    tresult PLUGIN_API resizeView(IPlugView*, ViewRect* r) override {
        if (r == nullptr || !vue) return Steinberg::kInvalidArgument;
        prendre_la_taille(*r);
        ViewRect a_lui = *r;
        return vue->onSize(&a_lui);
    }

    bool sur_un_ecran() const {
        const NSRect f = fenetre.frame;
        const NSRect titre = NSMakeRect(NSMinX(f), NSMaxY(f) - 28, NSWidth(f), 28);
        for (NSScreen* e in NSScreen.screens) {
            const NSRect vu = NSIntersectionRect(titre, e.visibleFrame);
            if (NSWidth(vu) >= std::min(80.0, NSWidth(f)) && NSHeight(vu) >= 14) return true;
        }
        return NSScreen.screens.count == 0;
    }

    Place place() const { return {static_cast<int>(std::lround(NSMinX(fenetre.frame))), static_cast<int>(std::lround(NSMaxY(fenetre.frame)))}; }

    void placer(const Ouverture& o) {
        if (o.place) [fenetre setFrameTopLeftPoint:NSMakePoint(o.place->gauche, o.place->haut)];
        // Un écran débranché depuis : au milieu de celui qui reste.
        if (!o.place || !sur_un_ecran()) [fenetre center];
        for (std::size_t i = 0; i < o.prises.size() && std::find(o.prises.begin(), o.prises.end(), place()) != o.prises.end(); i++) {
            const Place p = place();
            [fenetre setFrameTopLeftPoint:NSMakePoint(p.gauche + 24, p.haut - 24)];
        }
    }
};

Fenetre::Fenetre(std::unique_ptr<Dedans> d) : d_(std::move(d)) { cocoa::compter(1); }

std::unique_ptr<Fenetre> Fenetre::ouvrir(vst::IEditController& controle, const Ouverture& o, temoin::Passage& qui, std::string& pourquoi) {
    if (!cocoa::preparer()) {
        pourquoi = "There is no screen to show it on";
        return nullptr;
    }
    @autoreleasepool {
        auto d = std::make_unique<Dedans>();
        d->vue = Steinberg::owned(controle.createView(vst::ViewType::kEditor));
        if (!d->vue) {
            pourquoi = "This plugin has no window of its own";
            return nullptr;
        }
        if (d->vue->isPlatformTypeSupported(Steinberg::kPlatformTypeNSView) != kResultOk) {
            pourquoi = "Its window is not made for macOS";
            return nullptr;
        }
        ViewRect r(0, 0, 400, 300);
        d->vue->getSize(&r);
        const bool a_tirer = d->vue->canResize() == kResultOk;
        const NSWindowStyleMask style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | (a_tirer ? NSWindowStyleMaskResizable : 0);
        d->fenetre = [[AtelierFenetre alloc] initWithContentRect:cadre_de(r) styleMask:style backing:NSBackingStoreBuffered defer:YES];
        d->fenetre.releasedWhenClosed = NO;         // elle est à ARC
        d->fenetre.restorable = NO;
        d->fenetre.tabbingMode = NSWindowTabbingModeDisallowed;
        d->fenetre.animationBehavior = NSWindowAnimationBehaviorNone;
        // L'app en plein écran a son bureau à elle : la fenêtre y vient, au lieu de l'en faire sortir.
        d->fenetre.collectionBehavior = NSWindowCollectionBehaviorMoveToActiveSpace | NSWindowCollectionBehaviorFullScreenAuxiliary;
        d->fenetre.qui = &qui;
        d->gardien = [[AtelierGardien alloc] init];
        d->fenetre.delegate = d->gardien;
        d->gardien.sage = YES;
        d->vue->setFrame(d.get());
        d->attachee = d->vue->attached((__bridge void*)d->fenetre.contentView, Steinberg::kPlatformTypeNSView) == kResultOk;
        if (!d->attachee) {
            pourquoi = "It did not open its window";
            const Fenetre rendue(std::move(d));     // défait ce qui est fait
            return nullptr;
        }
        // Certains ne connaissent leur taille qu'une fois attachés, et ne la demandent pas.
        ViewRect apres = r;
        if (d->vue->getSize(&apres) == kResultOk && (apres.getWidth() != r.getWidth() || apres.getHeight() != r.getHeight())) d->prendre_la_taille(apres);
        d->gardien.vue = d->vue.get();
        d->gardien.sage = NO;
        d->visible = o.visible;
        d->placer(o);
        std::unique_ptr<Fenetre> f(new Fenetre(std::move(d)));
        f->nommer(o.titre);
        f->devant();
        return f;
    }
}

Fenetre::~Fenetre() {
    @autoreleasepool {
        d_->gardien.vue = nullptr;
        d_->fenetre.delegate = nil;
        d_->vue->setFrame(nullptr);
        if (d_->attachee) d_->vue->removed();
        d_->vue = nullptr;
        d_->fenetre.qui = nullptr;
        [d_->fenetre orderOut:nil];
        [d_->fenetre close];
        d_->fenetre = nil;
        d_->gardien = nil;
    }
    cocoa::compter(-1);
}

void Fenetre::nommer(const std::string& titre) {
    @autoreleasepool {
        NSString* t = [NSString stringWithUTF8String:titre.c_str()];
        d_->fenetre.title = t != nil ? t : @"Plugin";
    }
}

void Fenetre::devant() {
    if (!d_->visible) return;
    @autoreleasepool {
        [d_->fenetre makeKeyAndOrderFront:nil];
        // macOS peut refuser qu'une app passe devant une autre sans un clic : la fenêtre, elle, y va quand même.
        [d_->fenetre orderFrontRegardless];
        [NSApp activateIgnoringOtherApps:YES];
    }
}

bool Fenetre::a_fermer() const { return d_->gardien.aFermer; }
Place Fenetre::place() const { return d_->place(); }
void* Fenetre::cocoa() const { return (__bridge void*)d_->fenetre; }

}  // namespace atelier::plugins
