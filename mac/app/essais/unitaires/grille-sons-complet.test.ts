// La feuille des sons en grand, ses deux modules purs : la carte (places, cercle des voisins, noms) sur les vrais
// sons de l'app, et le point de Croiser.
import { describe, expect, it } from 'vitest';

import { entreesDe, places } from '../../src/interface/ecrans/sonotheque/catalogue';
import { voisins } from '../../src/interface/ecrans/sonotheque/carte';
import { INDEX } from '../../src/interface/ecrans/sonotheque/sources';
import {
  BORDS,
  ellipse,
  nommer,
  obstaclesDesAxes,
  placer,
  type ANommer,
  type Nom,
} from '../../src/interface/feuilles/sons-complet/carte';
import {
  abrege,
  auMillieme,
  auPoint,
  ecourte,
  MARGE,
  sousLeDoigt,
} from '../../src/interface/feuilles/sons-complet/croiser';

const entrees = entreesDe(INDEX, []);
const PLACES = places(entrees);
/** La carte de la planche, celle de la plus petite fenêtre et celle d'une grande. */
const TAILLES = [
  [634, 424],
  [520, 250],
  [1000, 620],
] as const;

describe('la carte des sons', () => {
  it('place chaque son mesuré dans son cadre, le brillant en haut', () => {
    for (const [l, h] of TAILLES) {
      for (const p of PLACES.values()) {
        const q = placer(p, l, h);
        expect(q.x).toBeGreaterThanOrEqual(BORDS.gauche);
        expect(q.x).toBeLessThanOrEqual(l - BORDS.droite);
        expect(q.y).toBeGreaterThanOrEqual(BORDS.haut);
        expect(q.y).toBeLessThanOrEqual(h - BORDS.bas);
      }
      expect(placer({ x: 0.5, y: 1 }, l, h).y).toBeLessThan(placer({ x: 0.5, y: 0 }, l, h).y);
    }
  });

  it('entoure exactement les voisins de la Sonothèque, à toutes les tailles', () => {
    let voisinsVus = 0;
    for (const [l, h] of TAILLES) {
      for (const rayon of [5, 20, 50]) {
        const { rx, ry } = ellipse(rayon, l, h);
        for (const [id, centre] of [...PLACES].filter((_, i) => i % 9 === 0)) {
          const c = placer(centre, l, h);
          const dedans = [...PLACES]
            .filter(([autre, p]) => {
              const q = placer(p, l, h);
              return autre !== id && ((q.x - c.x) / rx) ** 2 + ((q.y - c.y) / ry) ** 2 <= 1 + 1e-9;
            })
            .map(([autre]) => autre);
          const dits = voisins(PLACES, id, rayon);
          voisinsVus += dits.length;
          expect(dedans.sort()).toEqual([...dits].sort());
        }
      }
    }
    expect(voisinsVus).toBeGreaterThan(100);
  });

  const boite = (n: Nom): readonly [number, number, number, number] => {
    const large = n.texte.length * n.taille * 0.56;
    const x = n.x - (n.ancre === 'start' ? 0 : n.ancre === 'end' ? large : large / 2);
    return [x, n.y - n.taille, x + large, n.y];
  };
  type Boite = readonly [number, number, number, number];
  const seTouchent = (a: Boite, b: Boite): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const la = <X>(x: X | undefined): X => {
    if (x === undefined) throw new Error('un son manque à la carte');
    return x;
  };

  it('écrit les noms sans qu’ils se couvrent, ni les axes, ni le bord', () => {
    const [l, h] = TAILLES[0];
    let ecrits = 0;
    for (const [id] of [...PLACES].filter((_, i) => i % 7 === 0)) {
      const aDire: ANommer[] = [id, ...voisins(PLACES, id, 20).slice(0, 8)].map((autre, i) => ({
        id: autre,
        texte: la(entrees.find((e) => e.son.id === autre)).son.nom,
        point: placer(la(PLACES.get(autre)), l, h),
        choisi: i === 0,
      }));
      const dits = nommer(
        aDire,
        aDire.map((n) => n.point),
        l,
        h,
      );
      ecrits += dits.length;
      for (const [i, n] of dits.entries()) {
        const b = boite(n);
        expect(b[0]).toBeGreaterThanOrEqual(4);
        expect(b[2]).toBeLessThanOrEqual(l - 4);
        for (const autre of dits.slice(i + 1)) expect(seTouchent(b, boite(autre))).toBe(false);
        for (const axe of obstaclesDesAxes(l, h)) expect(seTouchent(b, axe)).toBe(false);
      }
    }
    expect(ecrits).toBeGreaterThan(100);
  });

  it('écrit d’abord le nom du son regardé, en haut à droite quand la place est libre', () => {
    const point = { x: 300, y: 200 };
    const [n] = nommer([{ id: 'a', texte: 'Siffleur', point, choisi: true }], [point], 634, 424);
    expect(n).toMatchObject({ x: 312, y: 192, ancre: 'start', taille: 13 });
  });
});

describe('le point de Croiser', () => {
  it('va et revient entre l’écran et le mélange', () => {
    for (const [x, y] of [
      [0, 0],
      [1, 1],
      [0.6, 0.35],
    ] as const) {
      const p = auPoint(x, y, 262, 132);
      const [a, b] = sousLeDoigt(p.x, p.y, 262, 132);
      expect(a).toBeCloseTo(x);
      expect(b).toBeCloseTo(y);
    }
    expect(auPoint(0, 0, 262, 132)).toEqual({ x: MARGE, y: MARGE });
    expect(auPoint(1, 1, 262, 132)).toEqual({ x: 262 - MARGE, y: 132 - MARGE });
  });

  it('arrive exactement au coin, aux flèches', () => {
    let y = 0.5;
    for (let k = 0; k < 10; k++) y = auMillieme(y - 0.05);
    expect(y).toBe(0);
  });

  it('raccourcit les noms des coins et des parts', () => {
    expect(abrege('Siffleur')).toBe('Siff.');
    expect(abrege('Flûte')).toBe('Flûte');
    expect(ecourte('Ocarina', 12)).toBe('Ocarina');
    expect(ecourte('Nappe des profondeurs', 12)).toBe('Nappe des p…');
  });
});
