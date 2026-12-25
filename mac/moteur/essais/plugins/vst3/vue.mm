// TakoTakt Atelier : la vue du plugin d'essai (voir vue.h).
// Avant tout le reste : les en-têtes d'AppKit prennent DBL_MAX sans le demander, et le clang de LLVM ne le donne plus une fois
// passé par <cmath>.
#include <cfloat>

#include "vue.h"

#include <atomic>
#include <cmath>
#include <cstdlib>

#include <unistd.h>

#import <AppKit/AppKit.h>

using namespace Steinberg;

namespace {
std::atomic<int> vivantes{0};
constexpr int LARGEUR = 240, HAUTEUR = 80, HAUTEUR_COCHEE = 120;
constexpr double PEU = 0.05, QUESTION_S = 1.5, POSEE = 0.4;
}  // namespace

extern "C" int essai_vues_vivantes() { return vivantes; }

@interface EssaiCible : NSObject
@property(nonatomic, copy) void (^quand)(void);
- (void)tourner:(id)sender;
@end
@implementation EssaiCible
- (void)tourner:(id)__unused sender {
    if (self.quand != nil) self.quand();
}
@end

namespace {

// Comme une boîte de dialogue : rien ne rend la main avant la réponse. Le mode est celui de Cocoa pour elles.
void poser_une_question(double secondes) {
    @autoreleasepool {
        NSDate* fin = [NSDate dateWithTimeIntervalSinceNow:secondes];
        while (fin.timeIntervalSinceNow > 0) [NSRunLoop.currentRunLoop runMode:NSModalPanelRunLoopMode beforeDate:fin];
    }
}

class Vue final : public IPlugView {
public:
    explicit Vue(essai::Regle& r) : r_(r) {
        r_.tenir(true);
        vivantes++;
    }
    ~Vue() {
        if (case_ != nil) std::abort();     // rendue sans avoir été détachée
        r_.tenir(false);
        vivantes--;
    }
    tresult PLUGIN_API queryInterface(const TUID iid, void** obj) override {
        const bool moi = FUnknownPrivate::iidEqual(iid, IPlugView::iid) || FUnknownPrivate::iidEqual(iid, FUnknown::iid);
        *obj = moi ? this : nullptr;
        if (moi) addRef();
        return moi ? kResultOk : kNoInterface;
    }
    uint32 PLUGIN_API addRef() override { return ++n_; }
    uint32 PLUGIN_API release() override {
        const uint32 r = --n_;
        if (r == 0) delete this;
        return r;
    }

    tresult PLUGIN_API isPlatformTypeSupported(FIDString type) override { return std::strcmp(type, kPlatformTypeNSView) == 0 ? kResultTrue : kResultFalse; }
    tresult PLUGIN_API attached(void* parent, FIDString) override {
        if (parent == nullptr || cadre_ == nullptr || case_ != nil) std::abort();
        const int folie = static_cast<int>(std::lround(r_.lire_reglage(2) * 1000));
        if (folie == 10) usleep(300000);
        if (folie == 20) return kResultFalse;
        if (folie == 25) poser_une_question(QUESTION_S);
        if (folie == 35) std::abort();
        NSView* dans = (__bridge NSView*)parent;
        cible_ = [[EssaiCible alloc] init];
        case_ = [NSButton checkboxWithTitle:@"Half" target:cible_ action:@selector(tourner:)];
        case_.frame = NSMakeRect(20, 20, 120, 24);
        [dans addSubview:case_];
        cible_.quand = ^{ cocher(case_.state == NSControlStateValueOn); };
        r_.suivre([this] { montrer(); });
        montrer();
        if (folie == 15) minuterie_ = plus_tard(^{ [case_ performClick:nil]; });
        if (folie == 30 || folie == 40)
            minuterie_ = plus_tard(^{
                r_.tourner(0, POSEE);       // l'app l'apprend de l'intérieur de la question : c'est qu'elle est posée
                poser_une_question(folie == 40 ? 3600 : QUESTION_S);
                [case_ performClick:nil];
            });
        return kResultOk;
    }
    tresult PLUGIN_API removed() override {
        if (case_ == nil) std::abort();
        [minuterie_ invalidate];
        minuterie_ = nil;
        r_.suivre({});
        cible_.quand = nil;
        [case_ removeFromSuperview];
        case_ = nil;
        cible_ = nil;
        return kResultOk;
    }
    tresult PLUGIN_API onWheel(float) override { return kResultFalse; }
    tresult PLUGIN_API onKeyDown(char16, int16, int16) override { return kResultFalse; }
    tresult PLUGIN_API onKeyUp(char16, int16, int16) override { return kResultFalse; }
    tresult PLUGIN_API getSize(ViewRect* r) override {
        *r = taille_;
        return kResultOk;
    }
    tresult PLUGIN_API onSize(ViewRect* r) override {
        taille_ = *r;
        return kResultOk;
    }
    tresult PLUGIN_API onFocus(TBool) override { return kResultOk; }
    tresult PLUGIN_API setFrame(IPlugFrame* cadre) override {
        cadre_ = cadre;
        return kResultOk;
    }
    tresult PLUGIN_API canResize() override { return kResultTrue; }
    // De 200 à 400 de large, et la hauteur qu'il a.
    tresult PLUGIN_API checkSizeConstraint(ViewRect* r) override {
        r->right = r->left + (r->getWidth() < 200 ? 200 : (r->getWidth() > 400 ? 400 : r->getWidth()));
        r->bottom = r->top + taille_.getHeight();
        return kResultTrue;
    }

private:
    static NSTimer* plus_tard(void (^quoi)(void)) {
        NSTimer* t = [NSTimer timerWithTimeInterval:PEU repeats:NO block:^(NSTimer*) { quoi(); }];
        [NSRunLoop.mainRunLoop addTimer:t forMode:NSRunLoopCommonModes];
        return t;
    }
    void cocher(bool oui) {
        r_.tourner(0, oui ? 0.25 : 0.5);
        ViewRect r(0, 0, taille_.getWidth(), oui ? HAUTEUR_COCHEE : HAUTEUR);
        if (cadre_->resizeView(this, &r) != kResultOk || taille_.getHeight() != r.getHeight()) std::abort();
    }
    void montrer() { case_.state = std::fabs(r_.lire_reglage(0) - 0.25) < 1e-6 ? NSControlStateValueOn : NSControlStateValueOff; }

    essai::Regle& r_;
    std::atomic<uint32> n_{1};
    IPlugFrame* cadre_ = nullptr;
    ViewRect taille_{0, 0, LARGEUR, HAUTEUR};
    NSButton* __strong case_ = nil;
    EssaiCible* __strong cible_ = nil;
    NSTimer* __strong minuterie_ = nil;
};

}  // namespace

namespace essai {
IPlugView* faire_la_vue(Regle& r) { return new Vue(r); }
}  // namespace essai

namespace Steinberg {
DEF_CLASS_IID(IPlugView)
}
