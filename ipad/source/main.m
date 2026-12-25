// TakoTakt DS sur l'iPad mini (iOS 9) : l'app.
//
// Une fenêtre, une vue (Coque.m), sans storyboard ni scène : ce qu'iOS 9
// connaît. Deux jeux, comme l'app iPhone : TakoTakt DS et TakoTakt Lab,
// chacun avec sa console dans son fil (jeux.c) ; celui qu'on avait laissé
// repart au lancement, l'autre dès qu'on y passe (glisser l'écran du haut).
// La sortie de l'iPad tire le son du jeu en scène (Sortie.m). L'iPad se tient
// couché ou debout : la planche suit (disposition.h).
//
// Sur une app neuve, la reprise d'iCloud passe avant les consoles : elles
// créent la carte en démarrant, et la reprise ne recouvre rien (Nuage.m).

#import <UIKit/UIKit.h>

#include "../../ios/TakoTaktDS/Pont.h"
#import "Coque.h"
#import "Fichiers.h"
#import "Nuage.h"
#include "ipad.h"

const char *ipad_carte(void)
{
    static char carte[1024];
    if (!carte[0])
    {
        NSString *documents = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES).firstObject;
        strlcpy(carte, [documents stringByAppendingPathComponent:@"takotakt"].fileSystemRepresentation, sizeof(carte));
    }
    return carte;
}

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
    fichiers_demarrer();
    self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
    self.window.backgroundColor = [UIColor blackColor];
    if ([Nuage aReprendre])
    {
        __weak Delegue *moi = self;
        self.window.rootViewController = [[Reprise alloc] initAvecFin:^{
            [moi demarrerJeux];
        }];
    }
    else
        [self demarrerJeux];
    [self.window makeKeyAndVisible];
    // Un instrument : l'écran ne s'éteint pas tout seul.
    application.idleTimerDisabled = YES;
    return YES;
}

// Le jeu gardé d'un lancement à l'autre entre en scène (le premier appel lance l'app), et le dossier de
// l'app se copie dans iCloud Drive quand il change.
- (void)demarrerJeux
{
    jeux_choisir([[NSUserDefaults standardUserDefaults] integerForKey:@"jeu"] == JEU_LAB ? JEU_LAB : JEU_DS);
    self.window.rootViewController = [Racine new];
    [Nuage veiller];
}

// L'app derrière (l'écran verrouillé), iOS tire le son par gros morceaux :
// l'anneau du son prend de l'avance dès qu'elle y passe.
- (void)applicationWillResignActive:(UIApplication *)application
{
    jeux_avance(0.15);
}

- (void)applicationDidBecomeActive:(UIApplication *)application
{
    jeux_avance(0);
}

// Un son qu'iOS confie à l'app (« Ouvrir avec », AirDrop).
- (BOOL)application:(UIApplication *)application openURL:(NSURL *)url options:(NSDictionary<NSString *, id> *)options
{
    [Fichiers ouvrir:url];
    return YES;
}

@end

int main(int argc, char *argv[])
{
    @autoreleasepool
    {
        return UIApplicationMain(argc, argv, nil, NSStringFromClass([Delegue class]));
    }
}
