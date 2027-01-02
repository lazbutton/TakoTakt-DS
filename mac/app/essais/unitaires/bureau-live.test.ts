// LIVE sur le Mac, sans écran (S630) : combien de mesures avant le prochain départ, et ce que dit une case après une autre.
import { describe, expect, it } from 'vitest';

import { variationsPour } from '../../src/interface/bureau/ds/choisir';
import { avantDePartir, DEPART, motifsJoues, suivante } from '../../src/interface/bureau/live/loi';
import { estEcrite } from '../../src/interface/bras/pas/ecrite';
import type { Dit } from '../../src/interface/bras/scenes/jeu.svelte';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { appliquer, auMorceau, pasDe, type Operation, type Projet } from '../../src/modele';
import { laDemoReprise } from '../app/parcours';

const MELODIE = 3;

describe('le prochain départ', () => {
  it('se compte depuis le début de la scène, celle qu’on entend comprise', () => {
    const suite = (depart: number, cycle = 3): number[] =>
      Array.from({ length: 9 }, (_, n) => avantDePartir(n, depart, cycle));
    expect(suite(DEPART.mesure)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(suite(DEPART.quatre)).toEqual([4, 3, 2, 1, 4, 3, 2, 1, 4]);
    expect(suite(DEPART.fin)).toEqual([3, 2, 1, 3, 2, 1, 3, 2, 1]);
    expect(suite(DEPART.huit)).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 8]);
  });
  it('les rangs sont ceux du registre', () => {
    const { choix } = reglage('morceau.depart');
    expect([DEPART.mesure, DEPART.quatre, DEPART.fin, DEPART.huit].map((k) => choix?.[k])).toEqual(['Bar', '4 bars', 'Cycle end', '8 bars']); // prettier-ignore
  });
});

/** Un bras de deux mesures, trois sections : A, C, et la même que la première. */
function troisSections(): Projet {
  const regler = (id: IdReglage, valeur: number, rang = 0, tranche?: number): Operation => ({
    op: 'regler',
    adresse: tranche === undefined ? auMorceau(id, rang) : { tranche, rang, id },
    valeur,
  });
  const note = (rang: number): Operation => ({ op: 'poser_pas', tranche: MELODIE, rang, pas: [pasDe({ 'pas.actif': 1 })] }); // prettier-ignore
  return [
    { op: 'vider_motif', tranche: MELODIE } satisfies Operation,
    regler('morceau.nb_scenes', 3),
    regler('motif.longueur', 32, 0, MELODIE),
    ...[0, 20, 32, 50].map(note),
    ...[1, 3, 1].flatMap((lettre, s) => [regler('scene.melodie', 1, s), regler('scene.variation_melodie', lettre, s)]),
  ].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
}
const joues = (p: Projet, s: number, dit: Dit): Projet =>
  [
    { id: 'scene.melodie' as const, valeur: dit === 'rien' ? 0 : 1 },
    ...(dit === 'rien' ? [] : [{ id: 'scene.variation_melodie' as const, valeur: dit + 1 }]),
  ].reduce((q, { id, valeur }) => appliquer(q, { op: 'regler', adresse: auMorceau(id, s), valeur }).projet, p);

describe('une case', () => {
  it('passe par les motifs qu’une section joue, jamais par leurs secondes moitiés, puis se tait', () => {
    const p = troisSections();
    expect([0, 1, 2, 3].map((v) => estEcrite(p.pistes[MELODIE]!, v))).toEqual([true, true, true, true]); // eslint-disable-line @typescript-eslint/no-non-null-assertion
    expect(motifsJoues(p, MELODIE)).toEqual([0, 2]);
    expect([suivante(p, 0, MELODIE, 0), suivante(p, 0, MELODIE, 'rien')]).toEqual([2, 0]);
    expect(suivante(p, 1, MELODIE, 2)).toBe('rien');
  });
  it('de clic en clic, on retrouve celui qu’elle seule jouait', () => {
    let p = troisSections();
    const suite: Dit[] = [2];
    for (let i = 0; i < 6; i++) {
      const dit = suivante(p, 1, MELODIE, suite.at(-1) ?? 'rien');
      p = joues(p, 1, dit);
      suite.push(dit);
    }
    expect(suite).toEqual([2, 'rien', 0, 2, 'rien', 0, 2]);
  });
  it('d’un bras que toutes les sections taisent : le sien', () => {
    const p = [0, 1, 2].reduce((q, s) => joues(q, s, 'rien'), troisSections());
    expect([motifsJoues(p, MELODIE), suivante(p, 1, MELODIE, 'rien')]).toEqual([[], 2]);
  });
  it('vers la DS aussi : les motifs, pas leurs secondes moitiés', () => {
    expect(variationsPour(troisSections(), 3, { tranche: MELODIE, imprime: false })).toEqual([0, 2]);
  });
});
