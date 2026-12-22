// Ce que l'écran Pas montre d'une piste est ce qu'elle joue : les notes sont celles du code de la DS
// (pas-notes.json, écrit par lui), les accords, la période et les noms des pas sont à leur place.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  boites,
  cadrer,
  geometrie,
  instantA,
  noteA,
  placeA,
  toucher,
  voieA,
  xDe,
  yDe,
} from '../../src/interface/ecrans/pas/geometrie';
import { MESURE, Partition, periode, SENS } from '../../src/interface/ecrans/pas/partition';
import {
  importerProjet,
  pasDe,
  projetNeuf,
  repeter,
  type Pas,
  type Piste,
  type Projet,
  type Reglages,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const lu = JSON.parse(readFileSync(join(import.meta.dirname, 'pas-notes.json'), 'utf8')) as {
  cas: [...number[], number[]][];
  demo: number[][][];
};
const demo = importerProjet(DEMO, DEMO_SDS);

const pisteDe = (t: number, motif: Reglages, pas: readonly Pas[]): Piste => {
  const p = projetNeuf('').pistes[t];
  if (p === undefined) throw new Error(`piste ${t}`);
  return { ...p, motif: { ...p.motif, ...motif }, pas: [...pas, ...repeter(64 - pas.length, pasDe({}))] };
};
const partition = (p: Projet, t: number): Partition => {
  const piste = p.pistes[t];
  if (piste === undefined) throw new Error(`piste ${t}`);
  return new Partition(p.morceau, piste, t);
};

describe('les notes sont celles de la DS', () => {
  it('240 pas au hasard : accords plaqués, basse, arpèges, mélodie', () => {
    expect(lu.cas).toHaveLength(240);
    for (const cas of lu.cas) {
      const [t, fond, qualite, renv, voicing, octaveAccord, octave, octaves, sens, valeur, rang] = cas as number[];
      const accord = {
        'accord.fondamentale': fond ?? 0,
        'accord.qualite': qualite ?? 0,
        'accord.renversement': renv ?? 0,
        'accord.voicing': voicing ?? 0,
        'accord.octave': octaveAccord ?? 0,
        'accord.duree': 16,
      };
      const morceau = { ...demo.morceau, reglages: { 'morceau.nb_accords': 1 }, accords: [accord] };
      const motif = {
        'motif.octave': octave ?? 0,
        'motif.octaves': octaves ?? 1,
        'motif.longueur': 64,
        ...(t === 2 ? { 'motif.sens': sens ?? 0 } : {}),
      };
      const pas = repeter(64, pasDe({ 'pas.actif': 1, 'pas.note': valeur ?? 0, 'pas.degre': valeur ?? 0 }));
      const p = new Partition(morceau, pisteDe(t ?? 0, motif, pas), t ?? 0);
      expect(p.notes(rang ?? 0).notes, JSON.stringify(cas)).toEqual(cas.at(-1));
    }
  });

  it('la démo, pas par pas sur quatre mesures ; et pareil au tour suivant', () => {
    lu.demo.forEach((attendues, t) => {
      const p = partition(demo, t);
      for (const tour of [0, 64]) {
        const joues = new Map(p.joues(tour * 6, (tour + 64) * 6).map((x) => [x.k - tour, x.notes]));
        attendues.forEach((notes, k) => expect(joues.get(k) ?? [], `piste ${t}, pas ${k}`).toEqual(notes));
      }
    });
  });

  it('au hasard, toutes celles qui peuvent sortir ; sans accords à suivre, celle du pas', () => {
    const hasard = new Partition(demo.morceau, pisteDe(2, { 'motif.sens': SENS.hasard }, []), 2);
    expect(hasard.notes(0)).toEqual({ notes: [71, 75, 78, 82], uneSeule: true });
    const seule = pisteDe(
      2,
      { 'motif.suit': 0, 'motif.octaves': 2 },
      repeter(3, pasDe({ 'pas.actif': 1, 'pas.note': 50 })),
    );
    const p = new Partition(demo.morceau, seule, 2);
    expect([0, 1, 2].map((k) => p.notes(k).notes[0])).toEqual([50, 62, 50]);
    expect(p.hauteur).toBe('note');
  });

  it('la batterie montre ses fûts', () => {
    const p = partition(demo, 4);
    expect(p.notes(0).notes).toContain(0);
    expect(p.joue(0)).toBe(true);
  });
});

describe('le temps', () => {
  const p = partition(demo, 2);
  it('les accords sont à leur place, et la progression tourne', () => {
    expect(p.accordsEntre(0, 5 * MESURE).map((a) => [a.nom, a.debut / 24, a.fin / 24])).toEqual([
      ['Bmaj7', 0, 8],
      ['Bm7', 8, 12],
      ['D', 12, 16],
      ['Bmaj7', 16, 24],
    ]);
  });
  it('un pas porte sa mesure, son temps, sa place', () => {
    expect([0, 33, 38, 64].map((k) => p.nom(k))).toEqual(['1.1.1', '3.1.2', '3.2.3', '5.1.1']);
    const croches = new Partition(demo.morceau, pisteDe(2, { 'motif.division': 1 }, []), 2);
    expect([1, 2, 9].map((k) => croches.nom(k))).toEqual(['1.1.2', '1.2.1', '2.1.2']);
  });
  it('tout recommence au bout d’une période en mesures entières', () => {
    expect(periode(demo)).toBe(4 * MESURE);
    const trois = {
      ...demo,
      pistes: demo.pistes.with(2, { ...(demo.pistes[2] as Piste), motif: { 'motif.longueur': 12 } }),
    };
    expect(periode(trois)).toBe(12 * MESURE);
  });
  it('une note longue d’avant la fenêtre s’y voit encore', () => {
    const longue = pisteDe(3, { 'motif.longueur': 64 }, [pasDe({ 'pas.actif': 1, 'pas.duree': 20 })]);
    const q = new Partition(demo.morceau, longue, 3);
    expect(q.joues(MESURE, 2 * MESURE).map((x) => x.k)).toEqual([0]);
    expect(q.joues(2 * MESURE, 3 * MESURE)).toEqual([]);
  });
});

describe('une note visée au doigt', () => {
  it('Mélodie : la note même, transposition ôtée ; Basse : le degré le plus proche ; Arpège : rien', () => {
    const melodie = new Partition(demo.morceau, pisteDe(3, { 'motif.octave': 1, 'motif.transposition': -2 }, []), 3);
    expect(melodie.pourJouer(0, 80)).toEqual({ 'pas.note': 70 });
    expect(partition(demo, 2).pourJouer(0, 80)).toEqual({});
    const basse = partition(demo, 1);
    // Sous Bmaj7 : B, D#, F#, A#, B, F# grave.
    for (const [note, degre] of [
      [47, 0],
      [52, 1],
      [53, 2],
      [58, 3],
      [70, 4],
      [30, 5],
    ] as const) {
      expect(basse.pourJouer(0, note), `${note}`).toEqual({ 'pas.degre': degre });
    }
  });
});

describe('la géométrie de la maquette', () => {
  const g = geometrie(897.5, 515, { bas: 59, nombre: 38 }, 0, 4);
  it('la même que ecran_pas', () => {
    expect([g.x0, g.x1, g.y0, g.lh, g.y1]).toEqual([78, 883.5, 80, 7.5, 365]);
    expect(xDe(g, 38 * 6)).toBeCloseTo(78 + (805.5 / 64) * 38);
    expect(yDe(g, 96)).toBe(80);
  });
  it('l’aller et le retour : l’instant, la note, la voie, la place dans la voie', () => {
    for (const k of [0, 7, 63]) expect(Math.floor(instantA(g, xDe(g, k * 6) + 3) / 6)).toBe(k);
    for (const n of [59, 78, 96]) expect(noteA(g, yDe(g, n) + 4)).toBe(n);
    expect([300, 380, 430, 480].map((y) => voieA(g, y))).toEqual([null, 0, 1, 2]);
    expect(placeA(g, 0, 414)).toBe(0);
    expect(placeA(g, 0, 376)).toBe(1);
    expect(instantA(g, 5000)).toBeLessThan(4 * MESURE);
  });
  it('le bout d’une note s’étire, son corps se prend', () => {
    const l = boites(g, [{ k: 4, rang: 4, duree: 2, velocite: 100, notes: [70], uneSeule: false }], 6);
    const y = yDe(g, 70) + 3;
    expect(toucher(l, xDe(g, 24) + 3, y)?.bout).toBe(false);
    expect(toucher(l, xDe(g, 36) - 2, y)?.bout).toBe(true);
    expect(toucher(l, xDe(g, 36) + 4, y)).toBeNull();
  });
  it('cadre ce qu’il faut, sans bouger sous la main', () => {
    expect(cadrer(null, [62, 94], [59, 94], 43)).toEqual({ bas: 59, nombre: 38 });
    const c = { bas: 59, nombre: 38 };
    expect(cadrer(c, [60, 90], [40], 43)).toBe(c);
    // Une note qui sort : le cadre la retrouve.
    expect(cadrer(c, [60, 100], [], 43)).toEqual({ bas: 59, nombre: 43 });
    // Trop pour l'écran : les siennes d'abord ; et si elles n'y tiennent pas, leur milieu.
    expect(cadrer(null, [36, 47], [94], 43).bas).toBeLessThanOrEqual(36);
    const large = cadrer(null, [20, 100], [], 43);
    expect(large.nombre).toBe(43);
    expect(cadrer(null, [], [], 43).nombre).toBe(38);
  });
});
