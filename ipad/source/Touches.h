// TakoTakt DS sur l'iPad mini : les touches de la DS, sous les écrans (Touches.m).

#import <UIKit/UIKit.h>

#include "disposition.h"

@interface Touches : UIView

/// La planche a changé : tout se redessine à ses places.
- (void)disposer:(const disposition_t *)planche;

/// Celles qu'on tient (TAKO_… de Pont.h) : allumées.
@property (nonatomic) uint32_t tenues;

/// La teinte de ce qui est tenu, sur 15 bits comme la DS.
@property (nonatomic) uint16_t teinte;

@end
