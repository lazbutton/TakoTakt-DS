// Un bras dont le son vient de l'entrée (fil H de PLAN-POSTS) : une machine branchée, qui passe par les filtres, les effets, le
// mixage et les scènes de ce bras. C'est un réglage de la piste, `piste.entree`, et non un type de plus : elle garde le sien
// et ses pas, qui ne font plus aucun son ici mais relancent encore l'enveloppe de ses filtres. Ce que le moteur en fait :
// moteur/src/voix/machine.h.
import { NOMBRES, reglageNomme, type IdReglage } from '../gen/registre';
import { filsDeMacro, remettreLaMacro } from './macros';
import { joueUneMachine } from './machines';
import { appliquer, type Operation } from './operations';
import { aUnKit, lesPistes, tranchePour } from './pistes';
import { lireCible, valeurDe, type Projet } from './projet';

/** Ce bras joue-t-il ce qui entre ? Un kit, jamais : il garde le réglage sans l'entendre. */
export const joueLEntree = (p: Projet, tranche: number): boolean =>
  p.pistes[tranche] !== undefined && !aUnKit(p, tranche) && valeurDe(p, { tranche, rang: 0, id: 'piste.entree' }) === 1;
/** Ceux qui la jouent, dans l'ordre de leurs places. */
export const brasDeLEntree = (p: Projet): readonly number[] =>
  lesPistes(p).flatMap(({ tranche }) => (joueLEntree(p, tranche) ? [tranche] : []));

/** Ceux qu'un rendu ne fait pas entendre : leur son vient du dehors, ou leurs notes y partent. */
export const brasDuDehors = (p: Projet): readonly number[] =>
  lesPistes(p).flatMap(({ tranche }) => (joueLEntree(p, tranche) || joueUneMachine(p, tranche) ? [tranche] : []));

/** Ce que le son du bras ferait à la machine : ses filtres, le niveau et le côté de sa voix. */
const surSonChemin = (id: string): boolean => {
  const module = reglageNomme(id)?.module;
  return module === 'filtre' || module === 'filtres' || id === 'ampli.volume' || id === 'ampli.pano';
};

/**
 * Ce bras joue l'entrée. Elle arrive telle qu'elle est : les filtres du son qu'il jouait s'ouvrent, et ni un LFO ni une
 * enveloppe ne les mène plus. Ses effets, ses pas et son mixage restent. Une molette qui menait un filtre (Cutoff, Reso) le mène
 * encore, comme d'office : au repos, rien ; tournée, elle ferme. Une seule opération : « défaire » rend le son d'avant, entier.
 */
export function brancherLEntree(p: Projet, tranche: number): Operation {
  const son = p.pistes[tranche]?.son;
  const regler = (id: string, valeur: number | null): Operation => ({
    op: 'regler',
    adresse: { tranche, rang: 0, id: id as IdReglage },
    valeur,
  });
  const partent = (son?.fils ?? []).flatMap((f, rang) =>
    f !== null && surSonChemin(lireCible(f.cible).id) ? [rang] : [],
  );
  const operations: Operation[] = [
    ...partent.map((rang): Operation => ({ op: 'poser_fil', tranche, rang, fil: null })),
    ...Object.keys(son?.reglages ?? {}).flatMap((id) => (surSonChemin(id) ? [regler(id, null)] : [])),
    regler('piste.entree', 1),
  ];
  let q = operations.reduce((x, o) => appliquer(x, o).projet, p);
  const molettes = Array.from({ length: NOMBRES.macros }, (_, k) => k);
  for (const k of molettes.filter(
    (m) => son !== undefined && filsDeMacro(son, m).some((rang) => partent.includes(rang)),
  )) {
    const o = remettreLaMacro(q, tranche, k);
    if (o === null) continue;
    operations.push(o);
    q = appliquer(q, o).projet;
  }
  return { op: 'ensemble', nom: 'brancher', operations };
}
/** Ses voix reviennent, ou son synthé. */
export const debrancherLEntree = (tranche: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id: 'piste.entree' },
  valeur: null,
});

/** Un bras de plus, qui joue l'entrée ; null : les huit y sont. Il arrive sans aucun son à lui, au type qui ne demande rien
 * aux accords : ses pas, si une machine les joue, sont ses propres notes. */
export function unBrasBranche(p: Projet, nom: string): Operation | null {
  const tranche = tranchePour(p, 'melodie');
  if (tranche === null) return null;
  return {
    op: 'ensemble',
    nom: 'brancher',
    operations: [
      { op: 'ajouter_piste', sorte: 'melodie', nom },
      { op: 'regler', adresse: { tranche, rang: 0, id: 'piste.entree' }, valeur: 1 },
    ],
  };
}
