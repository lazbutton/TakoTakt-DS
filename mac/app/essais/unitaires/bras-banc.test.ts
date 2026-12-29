// Le banc de l'app (S541), sans app : son morceau est plein, et ce qu'il dit tient sur l'écran le plus étroit.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PISTES, morceauPlein } from '../../src/interface/bras/banc/morceau';
import { effetDe, PLACES } from '../../src/interface/etabli/pieces/chaine/loi';
import {
  PHASES,
  texte,
  verdict,
  type DuTelephone,
  type Mesure,
  type Releves,
} from '../../src/interface/textes/bras-banc';
import { aUnKit, lireFichierSon } from '../../src/modele';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const plein = morceauPlein(
  new Map(PISTES.map(({ son }) => [son, lireFichierSon(readFileSync(join(SONS, `${son}.json`), 'utf8'))])),
);

const M: Mesure = { secondes: 90, part: 0.51, pire: 0.63, trous: 0, images: 5400, manquees: 12, attente: 33.4, cout: 1.26, rate: '' }; // prettier-ignore
const phases = (m: Partial<Mesure> = {}): DuTelephone[] =>
  PHASES.map((phase) => ({ phase, mesure: { ...M, ...m }, memoire: 212.4, chaleur: 1 }));
const R: Releves = { appareil: 'iPhone15,2, iOS 27.4', quand: '2026-12-29 14:02', simulateur: false, phases: phases(), batterie: [0.82, 0.8], branche: false, quittee: false, minutes: 6.4 }; // prettier-ignore

describe('le banc de l’app', () => {
  it('son morceau est plein : huit pistes, huit effets chacune, toutes jouent', () => {
    expect(plein.places.length).toBe(8);
    for (const t of plein.places) {
      const effets = Array.from({ length: PLACES }, (_, k) => effetDe(plein, t, k)?.sorte);
      expect([t, effets.includes(undefined), new Set(effets).size]).toEqual([t, false, PLACES]);
      const piste = plein.pistes[t];
      const joues = aUnKit(plein, t)
        ? (piste?.futs.flatMap((f) => f.frappes.filter((x) => x.reglages['frappe.actif'] === 1)) ?? [])
        : (piste?.pas.filter((x) => x.reglages['pas.actif'] === 1) ?? []);
      expect(joues.length).toBeGreaterThanOrEqual(16);
    }
    expect(plein.retours.every((r) => (r.effets[0] ?? null) !== null)).toBe(true);
  });
  it('son texte tient en quarante-deux signes, dit tout, et commence par une ligne simple', () => {
    const longs = (r: Releves): string[] => texte(r).split('\n').filter((l) => l.length > 42 && l !== verdict(r.phases)); // prettier-ignore
    expect(longs(R)).toEqual([]);
    expect(longs({ ...R, simulateur: true, branche: true, quittee: true, batterie: [null, null], phases: phases({ trous: 1234, pire: 12.3, attente: 1234, cout: 123.4 }) })).toEqual([]); // prettier-ignore
    for (const x of ['51%', '63%', '33ms', '1.3', '212MB', 'warm', '82% to 80%']) expect(texte(R)).toContain(x);
    expect(texte({ ...R, branche: true })).toContain('CHARGER');
    expect(texte({ ...R, quittee: true })).toContain('START OVER');
  });
  it('la ligne simple : la page tombée, un trou, des images perdues, une phase qui n’a pas eu lieu, ou tout va', () => {
    const [un, ...suite] = phases();
    expect(verdict(phases())).toMatch(/^It holds: no gap/);
    expect(verdict(phases({ trous: 1 }))).toBe('The sound broke up 4 times.');
    expect(verdict(phases({ manquees: 200 }))).toMatch(/stutters/);
    expect(verdict(phases({ rate: 'no loop (stop)' }))).toMatch(/did not run/);
    expect(verdict([{ ...(un as DuTelephone), mesure: null }, ...suite])).toMatch(/page stopped/);
  });
});
