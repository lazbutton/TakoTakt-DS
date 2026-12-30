// Ce qui ouvre et ferme un filtre, d'après son type (filtre.type) : sa coupure ; ou, pour ceux qui parlent, leur voyelle
// (Formant) ou leur bouche (AOU). Une molette, un LFO, un point du dessin qui « mène la coupure » mènent celui-là.
export type Ouverture = 'coupure' | 'voyelle' | 'bouche';
export const OUVERTURES: readonly Ouverture[] = ['coupure', 'voyelle', 'bouche'];

const [FORMANT, AOU] = [6, 10];
export const ouvertureDe = (type: number): Ouverture =>
  type === FORMANT ? 'voyelle' : type === AOU ? 'bouche' : 'coupure';
