// Les lettres, quatre par quatre (S831) : un bras d'avant garde ses deux pages, I à P viennent quand il en a besoin. Le reste :
// src/modele/seize-lettres.test.ts ; devant le vrai moteur : compose-motifs-moteur.test.ts.
import { expect, it } from 'vitest';

import { pagesDeLettres } from '../../src/interface/bras/pas/ecrite';
import { appliquer, BATTERIE, pasDe, projetNeuf, rangDeFrappe, type Operation, type Projet } from '../../src/modele';

const MELODIE = 3;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const dans = (...lettres: readonly number[]): Operation[] =>
  lettres.map((l) => ({ op: 'poser_pas', tranche: MELODIE, rang: 16 * l + 3, pas: [pasDe({ 'pas.actif': 1 })] }));
const pages = (p: Projet, jouee = 0, tranche = MELODIE): number => {
  const piste = p.pistes[tranche];
  if (piste === undefined) throw new Error('pas de piste');
  return pagesDeLettres(piste, jouee);
};

it('deux pages tant que A à H suffisent ; quatre dès qu’une des suivantes sert', () => {
  const neuf = projetNeuf('');
  expect([pages(neuf), pages(neuf, 7)]).toEqual([2, 2]);
  expect(pages(faire(neuf, ...dans(0, 1, 2, 3, 4, 5, 6)))).toBe(2);
  // Prises toutes les huit : la neuvième se montre, pour qu'on puisse y aller.
  expect(pages(faire(neuf, ...dans(0, 1, 2, 3, 4, 5, 6, 7)))).toBe(4);
  expect([pages(faire(neuf, ...dans(8))), pages(faire(neuf, ...dans(15)))]).toEqual([4, 4]);
  // Celle qu'il joue, même vide ; un kit, par ses fûts.
  expect(pages(neuf, 8)).toBe(4);
  const frappe: Operation = { op: 'poser_pas', tranche: BATTERIE, rang: rangDeFrappe(6, 200), pas: [pasDe({ 'frappe.actif': 1 })] }; // prettier-ignore
  expect([pages(neuf, 0, BATTERIE), pages(faire(neuf, frappe), 0, BATTERIE)]).toEqual([2, 4]);
});
