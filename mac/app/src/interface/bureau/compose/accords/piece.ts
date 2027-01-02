// Les accords de COMPOSE (S822) : la règle de la section, au-dessus de la grille, et la ligne HARMONY, sous le nom des sections. Ce
// qui s'ouvre sur place passe devant tout (../../accords/dessus.ts).
import { bureau } from '../../etat.svelte';
import { ecriture } from '../../compo/etat.svelte';
import { accord } from '../../harmonie/accord.svelte';
import type { Zone } from '../../page';
import { compose } from '../etat.svelte';
import type { Piece } from '../piece';
import { ouvert } from './etat.svelte';
import { laLigne } from './harmonie';
import { laRegle } from './regle';

export const piece: Piece = {
  zones(C) {
    ouvert.ranger(C);
    const ligne: Zone = { nom: 'HARMONY', ...C.harmonie, air: [0, 1, 0, 1], dessiner: (X, _l, h) => laLigne(C, X, h) };
    if (C.accords === null) return [ligne];
    return [ligne, { nom: 'la règle d’accords', ...C.accords, dessiner: (X, l, h) => laRegle(C, X, l, h) }];
  },
  touche(e) {
    if (bureau.saisie !== null || bureau.feuille !== null || e.metaKey || e.ctrlKey || e.altKey) return false;
    // Le cadre d'abord : la fenêtre s'en charge.
    if (e.key === 'Escape') return bureau.croix === null && ouvert.tonalite && ouvert.fermer();
    if (e.key !== 'Backspace' && e.key !== 'Delete') return false;
    if (compose.accord === null || ecriture.sel.length > 0) return false;
    if (!e.repeat) accord.oter();
    return true;
  },
};
