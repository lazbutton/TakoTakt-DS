// Une prise, sans écran (ecrans/prise/loi.ts) : le niveau ne bouge pas, une boucle de CATCH se recolle, le fichier se relit.
import { describe, expect, it } from 'vitest';

import { ceQuIlDit, mesuresDe } from '../../src/interface/bras/fichiers/loi';
import type { Sons } from '../../src/interface/ecrans/batterie/sample';
import { cretes, deLaBoucle, enWav, ENTIERE, garderDe, secondesDe, tempsGardes, tirer } from '../../src/interface/ecrans/prise/loi'; // prettier-ignore
import { versBase64, type Boucle } from '../../src/modele';

const F = 48_000;
const sinus = (n: number, g = 0.5, hz = 441): Float32Array => Float32Array.from({ length: n }, (_, i) => g * Math.sin((2 * Math.PI * hz * i) / F)); // prettier-ignore
const pire = (a: Float32Array, b: Float32Array): number => a.reduce((m, x, i) => Math.max(m, Math.abs(x - (b[i] ?? 0))), 0); // prettier-ignore
/** Les entiers de 24 bits d'un WAV, à partir de là. */
function relire(o: Uint8Array, debut: number, canaux: number): Float32Array[] {
  const n = Math.floor((o.length - debut) / 3 / canaux);
  return Array.from({ length: canaux }, (_, c) =>
    Float32Array.from({ length: n }, (__, i) => {
      const k = debut + 3 * (i * canaux + c);
      return (((o[k] ?? 0) | ((o[k + 1] ?? 0) << 8) | ((o[k + 2] ?? 0) << 24 >> 8)) / 8_388_608); // prettier-ignore
    }),
  );
}

describe('une prise', () => {
  it('une boucle de CATCH se recolle au son d’origine, à son vrai niveau', () => {
    // Ce qu'écrit le moteur (lien/boucle.cpp) : huit tranches, qui débordent d'une milliseconde, et se croisent en S.
    const [part, couture] = [3000, 48];
    const voies = [sinus(8 * part + couture, 0.31), sinus(8 * part + couture, 0.2, 97)];
    const gain = 0.98 / 0.31;
    const doux = (x: number): number => x * x * (3 - 2 * x);
    const tranches = Array.from({ length: 8 }, (_, t) => {
      const n = part + couture;
      const o = new DataView(new ArrayBuffer(4 * n));
      for (let i = 0; i < n; i++) {
        const k = i < couture ? doux((i + 1) / couture) : n - i <= couture ? 1 - doux(1 - (n - i - 1) / couture) : 1;
        voies.forEach((v, c) => o.setInt16(2 * (2 * i + c), Math.round((v[t * part + i] ?? 0) * gain * k * 32_768), true)); // prettier-ignore
      }
      return versBase64(new Uint8Array(o.buffer));
    });
    const b: Boucle = { mesures: 2, mesure: 0, tempo: 120, frequence: F, canaux: 2, gain: -20 * Math.log10(gain * 0.7), tranches }; // prettier-ignore
    const s = deLaBoucle(b);
    expect(s.voies.map((v) => v.length)).toEqual([8 * part, 8 * part]);
    // Le tout début n'a pas de tranche d'avant pour se croiser.
    for (const [c, v] of s.voies.entries())
      expect(pire(v.subarray(couture), (voies[c] ?? v).subarray(couture, 8 * part))).toBeLessThan(0.00005);
  });

  it('le fichier rend le même son, au niveau où il est entré, et dit ses temps', () => {
    const s: Sons = { frequence: F, voies: [sinus(2 * F, 0.01), sinus(2 * F, 0.02)] };
    const o = enWav(s, 4, 120);
    expect(ceQuIlDit('Take', o)).toEqual({ tempo: null, temps: 4 });
    expect(mesuresDe(2, 90, ceQuIlDit('Take', o))).toMatchObject({ mesures: 1, fois: 1 });
    const lus = relire(o, 76, 2);
    for (const c of [0, 1]) expect(pire(lus[c] ?? new Float32Array(), s.voies[c] ?? new Float32Array())).toBeLessThan(1e-7); // prettier-ignore
    expect(Math.max(...cretes(s, 20))).toBeCloseTo(0.02, 4);
    // Sans temps, un WAV tout simple ; impair, il finit sur un octet pair.
    const seul = enWav({ frequence: F, voies: [sinus(101)] });
    expect(seul.length).toBe(44 + 304);
    expect(ceQuIlDit('Take', seul).temps).toBeNull();
  });

  it('plus forte que la pleine échelle, elle s’écrit en flottants', () => {
    const o = enWav({ frequence: F, voies: [sinus(500, 1.6)] });
    const v = new DataView(o.buffer);
    expect([v.getUint16(20, true), v.getUint16(34, true)]).toEqual([3, 32]);
    expect(Math.max(...Array.from({ length: 500 }, (_, i) => v.getFloat32(44 + 4 * i, true)))).toBeGreaterThan(1.59);
  });

  it('on la taille : entière elle ne bouge pas ; coupée, les bouts sont doux et le reste intact', () => {
    const s: Sons = { frequence: F, voies: [sinus(F)] };
    expect(garderDe(s, ENTIERE)).toBe(s);
    const b = tirer(s, tirer(s, ENTIERE, 'de', 0.26, 4), 'a', 0.74, 4);
    expect(b).toEqual({ de: 0.25, a: 0.75 });
    expect([secondesDe(s, b), tempsGardes(2, b), tempsGardes(2, { de: 0.3, a: 1 }), tempsGardes(0, b)]).toEqual([0.5, 4, null, null]); // prettier-ignore
    const [v = new Float32Array()] = garderDe(s, b).voies;
    expect([v.length, v[0], Math.abs(v.at(-1) ?? 1)]).toEqual([F / 2, 0, 0]);
    expect(pire(v.subarray(48, -48), (s.voies[0] ?? v).subarray(F / 4 + 48))).toBe(0);
    // Un bout ne passe pas l'autre.
    expect(tirer(s, b, 'de', 0.9).de).toBeCloseTo(0.7);
    expect(tirer(s, b, 'a', 0).a).toBeCloseTo(0.3);
  });
});
