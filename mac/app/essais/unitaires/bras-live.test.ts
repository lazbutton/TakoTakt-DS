// LIVE debout, sans écran ni moteur (S531) : ce que demande un doigt en (u, v), les valeurs que le moteur en tire, et ce
// qu'on tient, qui se rend toujours.
import { afterEach, describe, expect, it } from 'vitest';

import { demander, DOIGTS, laReverbe, leFiltre, lEcho, lesBits } from '../../src/interface/bras/live/loi';
import { estTenu, prendre, surface, TENUS, toutRendre } from '../../src/interface/bras/live/tenus.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { live } from '../../src/interface/etat/live.svelte';

const auDixieme = (x: number): number => Math.round(x * 10) / 10;

describe('le doigt sur le son', () => {
  it('ne fait rien au milieu de FILTER, et ferme de chaque côté jusqu’au bout', () => {
    expect(demander('filter', [0.5, 0.5])).toEqual({ dose: 0, x: 0, y: 0 });
    expect(leFiltre(demander('filter', [0, 0.5]))).toMatchObject({ grave: true, reso: 30 });
    expect(auDixieme(leFiltre(demander('filter', [0, 1])).hz)).toBe(110);
    expect(auDixieme(leFiltre(demander('filter', [1, 1])).hz)).toBe(4800);
    expect(leFiltre(demander('filter', [1, 1]))).toMatchObject({ grave: false, reso: 80 });
    expect(leFiltre(demander('filter', [0, 0])).reso).toBe(0);
  });
  it('ECHO passe par ses six temps, de gauche à droite', () => {
    const l = Array.from({ length: 101 }, (_, i) => lEcho(demander('echo', [i / 100, 0.5])).pas);
    expect([...new Set(l)]).toEqual([1, 2, 3, 4, 6, 8]);
    expect([0, 0.5, 1].map((v) => lEcho(demander('echo', [0.5, v])).retour)).toEqual([10, 55, 96]);
  });
  it('CRUSH et SPACE vont d’un bout à l’autre de ce que sait le moteur', () => {
    expect(lesBits(demander('crush', [0, 0.5]))).toEqual({ bits: 12, hz: 24000, part: 0 });
    expect(lesBits(demander('crush', [1, 1]))).toMatchObject({ bits: 2, part: 100 });
    expect([0, 0.5, 1].map((u) => auDixieme(laReverbe(demander('space', [u, 0.5])).duree))).toEqual([0.4, 3.2, 14]);
    expect(laReverbe(demander('space', [0.5, 0])).part).toBe(0);
  });
  it('un doigt hors de la surface reste à son bord', () => {
    for (const g of DOIGTS) expect(demander(g, [-3, 7])).toEqual(demander(g, [0, 1]));
  });
});

describe('ce qu’on tient', () => {
  afterEach(toutRendre);
  it('deux doigts sur le même : il ne se rend qu’au dernier', () => {
    const [a, b] = [prendre('break'), prendre('break')];
    a();
    a();
    expect(estTenu('break')).toBe(true);
    b();
    expect(estTenu('break')).toBe(false);
  });
  it('tout rendu, un doigt resté posé ne tient plus rien, et le suivant repart de zéro', () => {
    const vieux = TENUS.map((q) => prendre(q));
    toutRendre();
    expect(TENUS.some(estTenu)).toBe(false);
    const neuf = prendre('wash');
    vieux.forEach((f) => f());
    expect(estTenu('wash')).toBe(true);
    neuf();
    expect(estTenu('wash')).toBe(false);
  });
  it('la surface suit le premier doigt posé, et passe d’un effet à l’autre sous lui', () => {
    surface.poser([0, 0.5], 1, true);
    surface.poser([1, 0.5], 2, true);
    expect(live.doses.filtre).toBe(1);
    expect(live.doigt('filtre').x).toBe(0);
    surface.lever((n) => n === 1);
    expect(live.doses.filtre).toBe(1);
    surface.choisir('crush');
    expect([live.doses.filtre, live.doses.bits]).toEqual([0, 0]);
    surface.poser([0.6, 0.5], 1, false);
    expect(live.doses.bits).toBe(0.6);
    surface.lever(() => false);
    expect([live.doses.bits, surface.place]).toEqual([0, null]);
    surface.choisir('filter');
  });
  it('vise des bras, y renonce ; un bras qui s’en va n’est plus visé', () => {
    const [t] = atelier.places;
    if (t === undefined) throw new Error('le morceau de départ n’a aucune piste');
    surface.viser(t);
    expect(surface.vises).toEqual([t]);
    surface.viser(t);
    expect(surface.vises).toEqual([]);
  });
});
