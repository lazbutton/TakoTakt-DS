// Ce qu'un doigt fait des huit cases d'une boucle : un geste, un « défaire ».
import { atelier } from '../../etat/atelier.svelte';
import { ici } from '../pas/ici.svelte';
import { choisir, laCase } from './cases';
import { echanger, lesCases, melanger, NEUVE, ouEst, ranger, tirer, vider, type Contenu, type Ou } from './loi';

const ou = (tranche: number): Ou => ouEst(atelier.projet, tranche, ici.variationDe(tranche));
function ecrire(tranche: number, la: Ou, cases: readonly Contenu[], geste?: number): void {
  const o = ranger(atelier.projet, tranche, la, cases);
  if (o !== null) atelier.faire(o, geste);
}

/** Une case vide prend la tranche de sa place, et se choisit ; pleine, elle se choisit ; choisie, elle se vide. */
export function toucher(tranche: number, j: number): void {
  const la = ou(tranche);
  const cases = lesCases(atelier.projet, tranche, la);
  const [pleine, choisie] = [cases[j]?.length !== 0, laCase(atelier.projet, tranche) === j];
  if (!pleine)
    ecrire(
      tranche,
      la,
      cases.map((c, i) => (i === j ? [{ fut: j, a: 0, pas: NEUVE }] : c)),
    );
  else if (choisie) ecrire(tranche, la, vider(cases, j));
  choisir(tranche, j, la);
}

/** Les huit cases telles qu'elles étaient quand le doigt s'est posé : les traverser ne les brouille pas. */
let depart: { readonly numero: number; readonly la: Ou; readonly cases: readonly Contenu[] } | null = null;
/** Emmène la case « de » en « vers » : les deux s'échangent. */
export function emmener(tranche: number, de: number, vers: number, numero: number): void {
  if (depart?.numero !== numero) {
    const la = ou(tranche);
    depart = { numero, la, cases: lesCases(atelier.projet, tranche, la) };
  }
  const la = Math.min(Math.max(vers, 0), depart.cases.length - 1);
  ecrire(tranche, depart.la, echanger(depart.cases, de, la), numero);
  choisir(tranche, la, depart.la);
}

export function melangerLesTranches(tranche: number): void {
  const la = ou(tranche);
  ecrire(tranche, la, melanger(lesCases(atelier.projet, tranche, la)));
  choisir(tranche, laCase(atelier.projet, tranche), la);
}
/** La case choisie joue cette tranche : un doigt sur le ruban. */
export function prendreLaTranche(tranche: number, fut: number, numero: number): void {
  const la = ou(tranche);
  ecrire(tranche, la, tirer(lesCases(atelier.projet, tranche, la), laCase(atelier.projet, tranche), fut), numero);
}
