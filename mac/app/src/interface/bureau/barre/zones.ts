// Les zones de la barre du haut (../barre.ts). La fenêtre les prend d'ici, dans tous les lieux ; ce qui y bouge à chaque
// image aura la sienne. Sous elle, la frise a sa place dans `P.frise` quand le lieu la demande (`frise` de ses besoins).
import { barre } from '../barre';
import type { Place, Zone } from '../page';

export const zonesDeLaBarre = (P: Place): readonly Zone[] => [{ nom: 'barre', ...P.barre, dessiner: barre }];
