// L'accord et la tonalité ouverts sur place dans COMPOSE (../compose/accords/ouvert.ts). Ici parce que ce qui passe devant tout se trouve à
// bureau/<nom>/dessus.ts, dans l'ordre des noms : avant « aide », dont la bulle et le menu passent devant eux.
import { zonesOuvertes } from '../compose/accords/ouvert';
import type { Panneau } from '../page';

export const dessus: Panneau = { zones: zonesOuvertes };
