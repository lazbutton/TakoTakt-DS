// Un doigt qui règle, sous les pas : le geste de SOUND (../sound/course.ts, ../sound/mener.ts), pour des réglages qui ne
// sont pas dans ses groupes. Il part de la photo prise en commençant, avance du chemin du doigt, et s'écrit sous un seul
// numéro : un seul « défaire ». Plusieurs doigts à la fois.
import type { Operation } from '../../../modele';
import { glisser, placeDe, saisir, suivante, type Prise } from '../sound/course';
import type { Montre } from '../sound/montre';

interface Mene {
  readonly numero: number;
  readonly depart: Montre;
  /** Ce qui l'écrit : gardé avec le geste, pour qu'il finisse où il a commencé. */
  readonly par: Meneur;
  prise: Prise;
  fait: number;
}
export interface Meneur {
  /** Ce réglage, tel qu'il est maintenant ; null : il n'est plus là. */
  readonly lire: (id: string) => Montre | null;
  readonly ecrire: (o: Operation, depart: Montre, numero?: number) => void;
  /** Le geste est revenu à la valeur écrite : ce qu'il faisait entendre s'en va. */
  readonly revenir?: (numero: number) => void;
}
const DOIGTS = 5;
let menes: readonly Mene[] = [];

/** Le geste « numero » a fait « traversees » largeurs de dessin depuis son départ : le premier appel saisit le réglage. */
export function mener(par: Meneur, numero: number, id: string, traversees: number): void {
  let m = menes.find((x) => x.numero === numero);
  if (m === undefined) {
    const depart = par.lire(id);
    if (depart === null || depart.vain) return;
    m = { numero, depart, par, prise: saisir(depart.place), fait: 0 };
    menes = [...menes.slice(1 - DOIGTS), m];
  }
  m.prise = glisser(m.depart, m.prise, traversees - m.fait);
  m.fait = traversees;
  const o = m.par.lire(m.depart.id)?.ecrire(placeDe(m.depart, m.prise), m.depart) ?? null;
  if (o !== null) m.par.ecrire(o, m.depart, numero);
  else m.par.revenir?.(numero);
}
/** Un toucher sur un choix déjà pris : le suivant. */
export function avancer(par: Meneur, id: string): void {
  const m = par.lire(id);
  if (m === null || m.vain || m.choix === null) return;
  const depart = { ...m, place: NaN };
  const o = m.ecrire(suivante(m, m.place), depart);
  if (o !== null) par.ecrire(o, depart);
}
