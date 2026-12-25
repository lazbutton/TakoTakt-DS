// TakoTakt DS sur l'iPad mini (iOS 9) : l'app.
//
// Une fenêtre, une vue (Coque.m), sans storyboard ni scène : ce qu'iOS 9
// connaît. La console de la DS tourne dans son fil (tako_demarrer), la sortie
// de l'iPad tire son son (Sortie.m). L'iPad se tient couché ou debout : la
// planche suit (disposition.h).

#import <UIKit/UIKit.h>

#include "../../ios/TakoTaktDS/Pont.h"
#import "Coque.h"
#include "ipad.h"

@interface Racine : UIViewController
@end

@implementation Racine

- (void)loadView
{
    self.view = [[Coque alloc] initWithFrame:[UIScreen mainScreen].bounds];
}

- (BOOL)prefersStatusBarHidden
{
    return YES;
}

- (BOOL)shouldAutorotate
{
    return YES;
}

- (UIInterfaceOrientationMask)supportedInterfaceOrientations
{
    return UIInterfaceOrientationMaskAll;
}

@end

@interface Delegue : UIResponder <UIApplicationDelegate>
@property (nonatomic, strong) UIWindow *window;
@end

@implementation Delegue

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options
{
    sortie_demarrer();
    tako_demarrer();
    self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
    self.window.backgroundColor = [UIColor blackColor];
    self.window.rootViewController = [Racine new];
    [self.window makeKeyAndVisible];
    // Un instrument : l'écran ne s'éteint pas tout seul.
    application.idleTimerDisabled = YES;
    return YES;
}

// L'app derrière (l'écran verrouillé), iOS tire le son par gros morceaux :
// l'anneau du son prend de l'avance dès qu'elle y passe.
- (void)applicationWillResignActive:(UIApplication *)application
{
    tako_avance(0.15);
}

- (void)applicationDidBecomeActive:(UIApplication *)application
{
    tako_avance(0);
}

@end

int main(int argc, char *argv[])
{
    @autoreleasepool
    {
        return UIApplicationMain(argc, argv, nil, NSStringFromClass([Delegue class]));
    }
}
