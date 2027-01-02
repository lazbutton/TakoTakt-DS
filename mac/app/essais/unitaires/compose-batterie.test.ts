// Les lois de la batterie de COMPOSE (S805), sans écran ni moteur : devant chaque ligne, rien n'est coupé ; les temps sont
// numérotés ; la force d'une frappe se voit ; les zones d'un kit ne se couvrent pas. Dans l'app : essais/app/compose-batterie.
import { describe, expect, it } from 'vitest';

import { FUTS, NOMS_MODELES } from '../../src/gen/registre';
import { sonsDuFut } from '../../src/modele/futs/carte';
import {
  eclat,
  formeDe,
  MS,
  NOM,
  NOM_SEUL,
  pasParTemps,
  rayonDe,
  reperes,
  seEntendent,
  tetes,
  tetesDans,
  type Coup,
} from '../../src/interface/bureau/compo/futs/loi';
import { zonesDuKit } from '../../src/interface/bureau/compo/zones-kit';
import { coupe, court } from '../../src/interface/bureau/traits';

const RANGS = FUTS.map((_, f) => f);
const coup = (x: Partial<Coup> = {}): Coup => ({ force: 100, coups: 1, hasard: false, propose: false, ...x });

describe('devant chaque ligne', () => {
  it('aucun nom de fût ni de son d’usine n’est coupé', () => {
    const coupes: string[] = [];
    for (const f of RANGS) {
      const fut = FUTS[f]?.[0] ?? '';
      if (coupe(court(fut), NOM_SEUL - 2, 1.25) !== fut.toUpperCase()) coupes.push(fut);
      for (const nom of [...sonsDuFut(f).map((s) => s.nom), ...(NOMS_MODELES[fut as keyof typeof NOMS_MODELES] ?? [])])
        if (coupe(court(nom, 16), NOM - 2, 1.25) !== nom.toUpperCase()) coupes.push(`${fut} · ${nom}`);
    }
    expect(coupes).toEqual([]);
  });

  it('serré, l’onde part la première, puis le son ; M, S et le témoin restent', () => {
    let avant = tetes(900);
    expect([avant.son, avant.onde]).toEqual([true, true]);
    for (let large = 900; large >= 150; large--) {
      const t = tetes(large);
      expect(t.onde && !t.son).toBe(false);
      expect(t.l).toBeLessThanOrEqual(avant.l);
      expect(t.temoin - t.ms).toBe(2 * MS);
      // La zone des têtes, témoins exceptés, redonne le même partage.
      expect(tetesDans(t.temoin)).toEqual(t);
      avant = t;
    }
    expect([avant.son, avant.onde]).toEqual([false, false]);
  });
});

describe('les zones d’un kit', () => {
  it('à toutes les tailles, rien ne se couvre ni ne sort de la boîte', () => {
    for (const l of [200, 300, 424, 652, 737])
      for (const h of [174, 176, 188, 206, 260]) {
        const boite = { x: 10, y: 20, l, h };
        const zones = zonesDuKit(boite);
        const grille = zones.find((z) => z.nom === 'la grille');
        expect((grille?.x ?? 0) + (grille?.l ?? 0)).toBe(boite.x + l);
        for (const [i, a] of zones.entries()) {
          expect(a.x >= boite.x && a.y >= boite.y && a.x + a.l <= boite.x + l && a.y + a.h <= boite.y + h).toBe(true);
          // Ce qui passe par-dessus (la tête de lecture) couvre, exprès.
          for (const b of a.dessus === true ? [] : zones.slice(i + 1).filter((z) => z.dessus !== true))
            expect(
              a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h,
              `${a.nom} / ${b.nom}`,
            ).toBe(false);
        }
      }
  });

  it('dans la plus petite boîte de COMPOSE (174), huit fûts de 16 unités, ENERGY comprise ; plus haut, au large', () => {
    const ligne = (h: number): number =>
      (zonesDuKit({ x: 0, y: 0, l: 652, h }).find((z) => z.nom === 'la grille')?.h ?? 0) / 8;
    expect(ligne(174)).toBe(16);
    expect(ligne(188)).toBe(16);
    expect(ligne(206)).toBeGreaterThan(18);
    expect(ligne(187)).toBeGreaterThanOrEqual(16);
  });
});

describe('au-dessus de la grille', () => {
  it('1 2 3 4 dans chaque mesure, d’après la division et la variation montrée', () => {
    const dit = (n: number, de: number, division: number): string =>
      reperes(n, de, pasParTemps(division))
        .map((r) => `${r.k}:${r.mesure}.${r.temps}`)
        .join(' ');
    expect(dit(16, 0, 3)).toBe('0:1.1 4:1.2 8:1.3 12:1.4');
    expect(dit(16, 16, 3)).toBe('0:2.1 4:2.2 8:2.3 12:2.4');
    expect(dit(16, 0, 1)).toBe('0:1.1 2:1.2 4:1.3 6:1.4 8:2.1 10:2.2 12:2.3 14:2.4');
    // En triolets, une variation ne tombe pas sur un temps : le premier numéro est où le temps commence.
    expect(dit(12, 16, 2)).toBe('2:2.3 5:2.4 8:3.1 11:3.2');
    expect(dit(16, 0, 4)).toBe('0:1.1 8:1.2');
  });
});

describe('une frappe', () => {
  it('grosse, elle est forte ; petite, douce : cela se voit à toutes les tailles', () => {
    for (const [w, h] of [
      [25, 17],
      [21, 23],
      [40, 40],
    ] as const) {
      let avant = 0;
      for (let force = 1; force <= 127; force++) {
        const r = rayonDe(force, w, h);
        expect(r).toBeGreaterThanOrEqual(avant);
        expect(2 * r).toBeLessThan(Math.min(w, h));
        avant = r;
      }
      expect(rayonDe(127, w, h)).toBeGreaterThan(2 * rayonDe(30, w, h));
    }
  });

  it('un roulement fait un rond par frappe, sans se toucher ni sortir de sa case', () => {
    for (const w of [6, 10, 21, 40])
      for (const coups of [2, 3, 4]) {
        const f = formeDe(coup({ coups }), w, 17);
        expect(f.places).toHaveLength(coups);
        const bords = f.places.map((x) => [x - f.r, x + f.r] as const);
        expect(Math.max(...bords.map((b) => b[1]))).toBeLessThanOrEqual(w / 2 + 0.8);
        // Dans une case large de dix unités, ils sont séparés.
        if (w >= 10)
          bords.slice(1).forEach((b, i) => expect(b[0]).toBeGreaterThanOrEqual((bords[i]?.[1] ?? Infinity) - 1e-9));
      }
  });

  it('une chance est en tirets et pleine ; ce qui est proposé est creux', () => {
    expect(formeDe(coup(), 21, 23)).toMatchObject({ plein: true, tirets: false, places: [0] });
    expect(formeDe(coup({ hasard: true }), 21, 23)).toMatchObject({ plein: true, tirets: true });
    expect(formeDe(coup({ propose: true }), 21, 23)).toMatchObject({ plein: false, tirets: true });
  });
});

describe('ce qu’on entend, et le témoin', () => {
  it('un fût écouté seul l’emporte sur un fût coupé', () => {
    expect(seEntendent([false, true, false], [false, false, false])).toEqual([true, false, true]);
    expect(seEntendent([false, true, false], [false, true, false])).toEqual([false, true, false]);
  });

  it('il s’allume à la frappe, s’éteint avec elle, se rallume à la suivante', () => {
    const t = { vu: -200, sommet: -200 };
    expect(eclat(t, -200)).toBe(0);
    expect(eclat(t, -8)).toBe(1);
    const apres = eclat(t, -12);
    expect(apres).toBeGreaterThan(0);
    expect(apres).toBeLessThan(1);
    expect(eclat(t, -17)).toBe(0);
    expect(eclat(t, -10)).toBe(1);
    expect(eclat(t, -60)).toBe(0);
  });
});
