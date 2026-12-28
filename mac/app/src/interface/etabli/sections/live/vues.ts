// VIEW : les vingt-quatre vues de l'app, à la suite. Les huit de la maquette d'abord, dans son ordre, puis les autres.
import { PIEUVRE, VUES as SANS_ELLE } from '../../../pupitre/ecrans/pages.js';

const D_ABORD = [
  'vue-danse',
  'vue-platines',
  'vue-chef',
  'vue-fanfare',
  'vue-surf',
  'vue-nage',
  'aurore',
  'ville',
] as const;
export const VUES: readonly string[] = [...new Set<string>([...D_ABORD, ...PIEUVRE.vues, ...SANS_ELLE])];
/** Celle de ce rang ; relu d'un fichier, il peut être trop grand. */
export const vueAu = (rang: number): string => VUES[rang % VUES.length] ?? D_ABORD[0];
