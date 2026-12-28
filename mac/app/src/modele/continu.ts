// Le coupe-continu du général (general.continu) suit le côté des pistes. Un son joué par l'Atelier peut porter du
// continu, que la sortie de la console retire de son côté : il s'allume quand la première piste passe à l'Atelier et
// se coupe quand la dernière revient à la DS, dont l'export reste ainsi celui de la console à l'octet près. Entre les
// deux, il est à l'utilisateur. Décidé par lui le 22 décembre 2026 : ni le moteur ni l'import ne l'allument.
import { appliquer, type Operation } from './operations';
import { aUnSonDs, peutEtreALaDs } from './pistes';
import { valeurDe, type Projet } from './projet';

const CONTINU = { tranche: 7, rang: 0, id: 'general.continu' } as const;

/** Une piste au moins est-elle jouée par l'Atelier ? Celles que la DS n'a pas le sont toujours, un kit de plus aussi. */
export const aLAtelier = (p: Projet): boolean =>
  p.pistes.some(
    (_, tranche) => !peutEtreALaDs(p, tranche) || valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }) !== 0,
  );

/** Une piste qui arrive est à l'Atelier ; une piste qui s'en va, ou qui revient au type que joue la DS, peut être la
 * dernière à y être. */
const peutChangerDeCote = (o: Operation): boolean =>
  o.op === 'remettre' ||
  o.op === 'ajouter_piste' ||
  o.op === 'dupliquer_piste' ||
  o.op === 'retirer_piste' ||
  o.op === 'changer_sorte' ||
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
    : { op: 'ensemble', nom: o.op.endsWith('_piste') ? o.op : 'cote', operations: [o, continu] };
}

/** Un projet qui arrive avec des pistes déjà à l'Atelier (tout morceau repris de la DS depuis S217) : le coupe-continu y
 * est allumé. */
export const allumerLeContinu = (p: Projet): Projet =>
  aLAtelier(p) ? appliquer(p, { op: 'regler', adresse: CONTINU, valeur: 1 }).projet : p;

/**
 * Le même morceau, joué par la console : chaque piste dont elle a le son passe de son côté, et le coupe-continu se
 * coupe s'il n'en reste aucune à l'Atelier. C'est ce que « DS original » donne au moteur, jamais ce qu'on écrit au
 * morceau (etat/original.svelte.ts). D'un morceau tout juste repris, c'est au réglage près ce que rendait l'import
 * d'avant S217, qui laissait ses pistes à la console.
 */
export function aLaConsole(p: Projet): Projet {
  const cotes = p.pistes.flatMap((_, tranche): Operation[] =>
    aUnSonDs(p, tranche) ? [{ op: 'regler', adresse: { tranche, rang: 0, id: 'piste.cote' }, valeur: 0 }] : [],
  );
  const q = appliquer(p, { op: 'ensemble', nom: 'ds_original', operations: cotes }).projet;
  return aLAtelier(q) ? q : appliquer(q, { op: 'regler', adresse: CONTINU, valeur: 0 }).projet;
}
