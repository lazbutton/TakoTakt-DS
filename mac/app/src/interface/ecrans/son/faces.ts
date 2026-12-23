// Ce que l'écran Son garde avec le projet : la face de chaque module (« ⋯ »), l'enveloppe et le LFO montrés.
import { Garde, parmi } from '../../etat/garder';

/** La face d'un module : 0, la première ; 1, la seconde ; le mélange en a une troisième. */
export const FACES = {
  osc1: new Garde('son.face.osc1', 0, parmi(2)),
  osc2: new Garde('son.face.osc2', 0, parmi(2)),
  osc3: new Garde('son.face.osc3', 0, parmi(2)),
  melange: new Garde('son.face.melange', 0, parmi(3)),
  filtres: new Garde('son.face.filtres', 0, parmi(2)),
} as const;
export const ENVELOPPE_MONTREE = new Garde('son.enveloppe', 0, parmi(3));
export const LFO_MONTRE = new Garde('son.lfo', 0, parmi(4));
