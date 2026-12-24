// Les huit teintes d'une piste, et celle qui s'en approche le mieux sur un pad de l'APC. Les valeurs sont celles de
// l'app (K d'outils/maquettes_grille_base.py et AMBRE d'outils/maquettes_compo.py, un essai compare).
import { BLANC_APC } from '../apc';
import { plusProche } from '../palette';
import type { Teinte } from './types';

export const TEINTES: Readonly<Record<Teinte, string>> = {
  rose: '#F773AD',
  bleu: '#7BA5F7',
  vert: '#4AC68C',
  violet: '#C694EF',
  cyan: '#52CED6',
  ambre: '#F5A45A',
  menthe: '#5AE7B5',
  lilas: '#AD7BFF',
};

/** Le plus proche choisit mal le cyan (il finirait blanc) et le vert (on le prendrait pour la menthe). Une teinte qui
 * déplaît à l'œil se change ici. */
const FORCEES: Readonly<Partial<Record<Teinte, number>>> = { cyan: 36, vert: 24 };

const SUR_L_APC = new Map<string, number>(
  (Object.keys(TEINTES) as Teinte[]).map((t) => [t, FORCEES[t] ?? plusProche(TEINTES[t])]),
);
/** La vélocité qui donne cette teinte à un pad ; blanc si l'app en montre une autre. */
export const teinteApc = (t: Teinte): number => SUR_L_APC.get(t) ?? BLANC_APC;
