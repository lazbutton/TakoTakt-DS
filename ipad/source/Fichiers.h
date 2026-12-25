// TakoTakt DS sur l'iPad mini : importer un son, partager un fichier (Fichiers.m).

#import <UIKit/UIKit.h>

@interface Fichiers : NSObject

/// Un son qu'iOS confie à l'app (« Ouvrir avec », AirDrop) : il s'importe, et une alerte le dit.
+ (void)ouvrir:(NSURL *)url;

/// Une alerte d'iOS par-dessus l'app (un échec, un son arrivé sans qu'on le demande).
+ (void)dire:(NSString *)titre texte:(NSString *)texte;

@end
