// Le fût qu'on regarde. Il se garde d'un onglet à l'autre, et avec le projet : on revient sur celui qu'on réglait.
import { NOMBRES } from '../../../gen/registre';
import { Garde, parmi } from '../../etat/garder';

const garde = new Garde('batterie.fut', 0, parmi(NOMBRES.futs));

export const choix = {
  get fut(): number {
    return garde.v;
  },
  set fut(f: number) {
    garde.v = f;
  },
};
