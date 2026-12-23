// TakoTakt Atelier : ce que l'app dit des contrôleurs, hors de leurs pages (S71). Les pages Contrôleurs ont les leurs :
// textes/manettes-pages.ts (S72). Les mots des repères sont dans composer.ts, jouer.ts et fenetre.ts.
import type { NomAppareil } from '../../modele/manettes/types';

/** Comme on les nomme dans une phrase ; dans la barre, leurs noms courts sont dans fenetre.ts. */
const NOMS: Readonly<Record<NomAppareil, string>> = { apc: 'APC mini', minilab: 'MiniLab 3' };

export const MANETTES = {
  noms: NOMS,
  annonces: {
    arrive: (a: NomAppareil) => `${NOMS[a]} : branché`,
    parti: (a: NomAppareil) => `${NOMS[a]} : débranché`,
    /** Le MiniLab est dans un programme où l'app ne connaît ni sa molette, ni Shift. */
    programme: 'MiniLab 3 : Shift et le pad 3, jusqu’au programme DAW',
  },
} as const;
