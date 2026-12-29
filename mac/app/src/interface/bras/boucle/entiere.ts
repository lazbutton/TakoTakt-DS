// SOUND d'une boucle : elle n'a pas de son à choisir dans une liste. CATCH en prend une autre, SHUFFLE la mélange, et quatre
// réglages valent pour toutes ses tranches ; ses effets sont ceux de tout bras (FX).
import { valeurDe } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { BOUCLE as T } from '../../textes/bras-boucle';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import type { Contexte, DessinDuHaut } from '../page';
import { surLaDalle } from '../pas/doigt';
import { avancer, mener, type Meneur } from '../pas/mener';
import { dessinerLesCases } from '../pas/panneau';
import { enHaut } from '../sound/haut';
import type { Montre } from '../sound/montre';
import { BLANC, CLAIR, FAIBLE, lib, mot } from '../traits';
import { laCapture } from './boucle';
import { casesDeToute, leRuban } from './cases';
import { melangerLesTranches } from './gestes';

const toutes = (): readonly Montre[] => casesDeToute(atelier.projet, atelier.piste);
const meneur: Meneur = {
  lire: (id) => toutes().find((m) => m.id === id) ?? null,
  ecrire: (o, _, numero) => atelier.faire(o, numero),
};
const choisie = (): Montre | null => toutes().find((m) => m.id === bras.croix) ?? null;

export function leNomDeLaBoucle(X: Contexte, y: number, h: number): void {
  const m = y + h / 2;
  mot(X.E, 124, m - 5, T.mesures, { n: BLANC, a: 'c' });
}
export function laBoucleEntiere(X: Contexte, y: number, h: number): void {
  const [r, m] = [h / 2, y + h / 4];
  laCapture(X, 4, y, 124, r);
  mot(X.E, 190, m - 9, T.melanger, { a: 'c', n: CLAIR });
  lib(X.E, 190, m + 5, T.tranches, { a: 'c', n: FAIBLE, z: 1.1 });
  const tranche = atelier.piste;
  X.cible(128, y, 124, r, { nom: T.melanger, faire: () => melangerLesTranches(tranche) });
  dessinerLesCases(X, y + r, r, toutes(), meneur);
}
/** Le ruban entier, sans rien de coupé, tant qu'on n'a rien choisi. */
export function dessinDeLaBoucle(): DessinDuHaut {
  const m = choisie();
  if (m !== null) return enHaut(m.dessin);
  const d = enHaut(leRuban(atelier.piste, -1, 0));
  const tranche = atelier.piste;
  return {
    ...d,
    etat: (p, direct) => ({
      ...d.etat(p, direct),
      v: [0, 100, valeurDe(p, { tranche, rang: 0, id: 'fut_echantillon.sens' }), 100],
    }),
  };
}
export const doigtDeLaBoucle = (): Actes =>
  surLaDalle(() => {
    const m = choisie();
    if (m === null) return null;
    return {
      glisser: (traversees, numero) => mener(meneur, numero, m.id, traversees),
      toucher: () => avancer(meneur, m.id),
    };
  });
