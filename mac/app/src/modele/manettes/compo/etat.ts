// Ce que les manettes retiennent : au repos, et les petits gestes qui le changent. Rien ne se modifie sur place.
import { FADER_NEUF } from '../prises';
import type { Action, Etat, EtatApc, EtatMinilab, Suite } from './types';

export const APC_NEUVE: EtatApc = {
  branche: false,
  shift: false,
  droite: [],
  garde: null,
  notes: false,
  kits: false,
  dansLeKit: null,
  octave: 0,
  faders: Array.from({ length: 9 }, () => FADER_NEUF),
  tenus: {},
};
export const MINILAB_NEUF: EtatMinilab = {
  branche: false,
  shift: false,
  molettes: Array.from({ length: 8 }, () => null),
  faders: Array.from({ length: 4 }, () => FADER_NEUF),
  tenus: [],
  energie: 0,
  programme: null,
};
/** Aucun appareil. */
export const ETAT_NEUF: Etat = { apc: APC_NEUVE, minilab: MINILAB_NEUF, geste: 0, mene: '', taps: [] };

export const RIEN: readonly Action[] = [];
export const rester = (etat: Etat): Suite => ({ etat, actions: RIEN });
export const demander = (etat: Etat, ...actions: readonly Action[]): Suite => ({ etat, actions });

/** Un appui : un geste à lui seul. */
export const neuf = (e: Etat): Etat => ({ ...e, geste: e.geste + 1, mene: '' });
/** Une commande qui continue : le même geste, tant qu'aucune autre ne s'en mêle. */
export const mener = (e: Etat, qui: string): Etat => (e.mene === qui ? e : { ...e, geste: e.geste + 1, mene: qui });

export const enApc = (e: Etat, change: Partial<EtatApc>): Etat => ({ ...e, apc: { ...e.apc, ...change } });
export const enMinilab = (e: Etat, change: Partial<EtatMinilab>): Etat => ({
  ...e,
  minilab: { ...e.minilab, ...change },
});
export const remplacer = <T>(l: readonly T[], k: number, v: T): readonly T[] => l.map((x, j) => (j === k ? v : x));
