// TakoTakt DS sur l'iPad mini : la copie du dossier de l'app dans iCloud Drive,
// et sa reprise sur une app neuve (Nuage.m).

#import <UIKit/UIKit.h>

@interface Nuage : NSObject

/// À demander avant que les consoles ne démarrent (elles créent la carte) : y a-t-il à reprendre d'iCloud ?
+ (BOOL)aReprendre;

/// Copie ce qui a changé dans iCloud Drive, toutes les trente secondes et quand l'app passe derrière.
+ (void)veiller;

@end

/// L'écran d'une app neuve, le temps de reprendre ce qu'une autre a laissé dans iCloud ; « fin » est appelée
/// une fois, la reprise finie ou passée.
@interface Reprise : UIViewController

- (instancetype)initAvecFin:(void (^)(void))fin;

@end
