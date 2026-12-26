// Le fût qu'on regarde. Il se garde d'un onglet à l'autre, et avec le projet : on revient sur celui qu'on réglait.
import { NOMBRES } from '../../../gen/registre';
import { Garde, parmi } from '../../etat/garder';

const garde = new Garde('batterie.fut', 0, parmi(NOMBRES.futs));

const gardeEpingles = new Garde('futs.epingles', 0, parmi(1 << NOMBRES.futs));

/** Les fûts qui restent quand le kit change, un bit chacun, gardés avec le projet. */
export const epingles = {
  get bits(): number {
    return gardeEpingles.v;
  },
  set bits(v: number) {
    gardeEpingles.v = v;
  },
  /** Leurs rangs. */
  lire: (): number[] =>
    Array.from({ length: NOMBRES.futs }, (_, f) => f).filter((f) => ((gardeEpingles.v >> f) & 1) === 1),
};

export const choix = {
  get fut(): number {
    return garde.v;
  },
  set fut(f: number) {
    garde.v = f;
  },
};
