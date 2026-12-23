// Le coupe-continu du général (general.continu) suit le côté des pistes. Un son joué par l'Atelier peut porter du
// continu, que la sortie de la console retire de son côté : il s'allume quand la première piste passe à l'Atelier et
// se coupe quand la dernière revient à la DS, dont l'export reste ainsi celui de la console à l'octet près. Entre les
// deux, il est à l'utilisateur. Décidé par lui le 22 décembre 2026 : ni le moteur ni l'import ne l'allument.
import { appliquer, type Operation } from './operations';
import { valeurDe, type Projet } from './projet';

const CONTINU = { tranche: 7, rang: 0, id: 'general.continu' } as const;

/** Une piste au moins est-elle jouée par l'Atelier ? */
export const aLAtelier = (p: Projet): boolean =>
  p.pistes.some((_, tranche) => valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }) !== 0);

const peutChangerDeCote = (o: Operation): boolean =>
  o.op === 'remettre' ||
  (o.op === 'regler' && o.adresse.id === 'piste.cote') ||
  (o.op === 'ensemble' && o.operations.some(peutChangerDeCote));

/** Cette opération, et avec elle le coupe-continu si elle fait passer la première piste à l'Atelier, ou revenir la
 * dernière à la DS : une seule annulation défait les deux. */
export function avecLeContinu(p: Projet, o: Operation): Operation {
  if (!peutChangerDeCote(o)) return o;
  const apres = aLAtelier(appliquer(p, o).projet);
  if (apres === aLAtelier(p)) return o;
  const continu: Operation = { op: 'regler', adresse: CONTINU, valeur: apres ? 1 : 0 };
  return o.op === 'ensemble'
    ? { ...o, operations: [...o.operations, continu] }
    : { op: 'ensemble', nom: 'cote', operations: [o, continu] };
}

/** Un projet qui arrive avec des pistes déjà à l'Atelier (un import aux sons poussés) : le coupe-continu y est allumé. */
export const allumerLeContinu = (p: Projet): Projet =>
  aLAtelier(p) ? appliquer(p, { op: 'regler', adresse: CONTINU, valeur: 1 }).projet : p;
