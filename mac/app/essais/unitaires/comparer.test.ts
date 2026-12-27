// L'outil qui compare une capture à sa maquette, et les neuf photos de référence.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';

import { comparer, comparerAMaquette, MAQUETTES, PLANCHES } from '../captures/comparer';

function image(largeur: number, hauteur: number, teinte: [number, number, number]): PNG {
  const p = new PNG({ width: largeur, height: hauteur });
  for (let i = 0; i < largeur * hauteur; i++) p.data.set([...teinte, 255], i * 4);
  return p;
}
const png = (p: PNG): Buffer => PNG.sync.write(p);

describe('comparer', () => {
  it('ne trouve aucun écart entre deux images pareilles', () => {
    const a = image(40, 30, [18, 18, 26]);
    expect(comparer(png(a), png(a))).toEqual({ largeur: 40, hauteur: 30, differents: 0, part: 0 });
  });

  it('compte les pixels qui diffèrent, et seulement dans la zone demandée', () => {
    const a = image(40, 30, [18, 18, 26]);
    const b = image(40, 30, [18, 18, 26]);
    for (let x = 0; x < 10; x++) b.data.set([247, 115, 173, 255], (5 * 40 + x) * 4);
    expect(comparer(png(a), png(b)).differents).toBe(10);
    expect(comparer(png(a), png(b)).part).toBeCloseTo(10 / 1200, 12);
    expect(comparer(png(a), png(b), { zone: { x: 0, y: 10, largeur: 40, hauteur: 20 } }).differents).toBe(0);
    expect(comparer(png(a), png(b), { zone: { x: 5, y: 0, largeur: 10, hauteur: 10 } }).differents).toBe(5);
  });

  it('refuse deux tailles différentes, ou une zone qui sort de l’image', () => {
    const a = png(image(40, 30, [0, 0, 0]));
    expect(() => comparer(a, png(image(41, 30, [0, 0, 0])))).toThrow(/tailles/);
    expect(() => comparer(a, a, { zone: { x: 30, y: 0, largeur: 20, hauteur: 10 } })).toThrow(/zone/);
  });
});

describe('les photos de référence', () => {
  it.each(PLANCHES)('%s est là, à 1440 de large', (planche) => {
    const chemin = join(MAQUETTES, `${planche}.png`);
    expect(existsSync(chemin), `${chemin} : make -C mac maquettes le refait`).toBe(true);
    const p = PNG.sync.read(readFileSync(chemin));
    expect([p.width, p.height]).toEqual([1440, planche === 'Style' ? 1672 : 900]);
    // Une maquette n'est pas une page blanche ou noire : la barre du haut, puis la fenêtre.
    expect(comparerAMaquette(chemin, planche).differents).toBe(0);
    expect(new Set(p.data.subarray(0, 1440 * 900 * 4)).size).toBeGreaterThan(50);
  });
});
