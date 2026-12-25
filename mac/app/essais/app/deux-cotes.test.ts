// La démo entière, jouée par la console DS puis par le moteur Atelier avec les sons que l'import lui a traduits : le
// même morceau, au même niveau, piste par piste et temps par temps, écho compris (S42 ; S35 n'avait comparé que des
// notes). Rendue hors ligne par le moteur, sans l'app.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { aLaConsole, importerProjet, type Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { MOTEUR } from './lancer';
import { BUILD, enTrames, laDemo, projetFait, regle } from './parcours';

const DOSSIER = join(BUILD, `deux-cotes-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

/** Un fichier par piste, en 32 bits flottants. */
function rendre(nom: string, projet: Projet): string {
  const ou = join(DOSSIER, nom);
  mkdirSync(DOSSIER, { recursive: true });
  const r = spawnSync(MOTEUR, ['--rendre', '-', ou, '--messages', '--pistes', '--format', '32'], {
    input: enTrames(projet),
    encoding: 'utf8',
  });
  expect(r.stderr).toBe('');
  return ou;
}
function lire(fichier: string): Float32Array {
  const b = readFileSync(fichier);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
/** Le niveau efficace d'un côté (0 : gauche), en dB, entre deux trames. */
function niveau(son: Float32Array, cote: number, de: number, a: number): number {
  let e = 0;
  for (let i = de; i < a; i++) e += (son[2 * i + cote] ?? 0) ** 2;
  return 10 * Math.log10(e / (a - de) + 1e-20);
}

/** Pour chaque piste : l'écart sur tout le morceau (le pire des deux côtés), et le pire d'un seul temps. */
function ecarts(projet: Projet, nom: string): Record<string, { tout: number; temps: number }> {
  const ds = rendre(`${nom}-ds`, projet);
  const atelier = rendre(
    `${nom}-atelier`,
    projetFait(
      projet,
      [0, 1, 2, 3, 4].map((t) => regle(t, 'piste.cote', 1)),
    ),
  );
  const temps = (48_000 * 60) / 124;
  const vus: Record<string, { tout: number; temps: number }> = {};
  for (const piste of ['1 Accords', '2 Basse', '3 Arpège', '4 Mélodie', '5 Batterie', '6 Écho']) {
    const [a, b] = [lire(join(ds, `${piste}.wav`)), lire(join(atelier, `${piste}.wav`))];
    const combien = Math.floor(Math.min(a.length, b.length) / 2 / temps);
    const tout: number[] = [];
    const parTemps: number[] = [];
    for (const cote of [0, 1]) {
      tout.push(Math.abs(niveau(b, cote, 0, combien * temps) - niveau(a, cote, 0, combien * temps)));
      for (let k = 0; k < combien; k++) {
        const [de, jusqua] = [Math.floor(k * temps), Math.floor((k + 1) * temps)];
        const la = niveau(a, cote, de, jusqua);
        // Une queue qui s'éteint sous −60 dB ne compte pas.
        if (la > -60) parTemps.push(Math.abs(niveau(b, cote, de, jusqua) - la));
      }
    }
    vus[piste] = { tout: Math.max(...tout), temps: Math.max(...parTemps) };
  }
  return vus;
}

describe('le même morceau des deux côtés', () => {
  it('la démo : chaque piste et l’écho au même niveau', () => {
    const vus = ecarts(laDemo(), 'demo');
    for (const [piste, e] of Object.entries(vus)) {
      expect(e.tout, piste).toBeLessThan(0.6);
      expect(e.temps, piste).toBeLessThan(2);
    }
  });

  describe('des pistes loin du centre, avec leur écho', () => {
    let vus: ReturnType<typeof ecarts> = {};
    beforeAll(() => {
      // Le panoramique et l'envoi d'un son de la DS (P_PAN et P_ECHO de source/coeur/synthe.h : 30 et 31), là où sont
      // ses quarante valeurs dans le .sds.
      const sds = Buffer.from(DEMO_SDS);
      const pistes = DEMO['pistes'] as { patch: number[] }[];
      for (const [t, pan] of [
        [2, 20],
        [3, 115],
      ] as const) {
        const ou = sds.indexOf(Buffer.from(pistes[t]?.patch ?? []));
        expect(ou).toBeGreaterThan(0);
        sds[ou + 30] = pan;
        sds[ou + 31] = 90;
      }
      mkdirSync(DOSSIER, { recursive: true });
      const fichier = join(DOSSIER, 'cotes.sds');
      writeFileSync(fichier, sds);
      const lu = execFileSync(MOTEUR, ['--importer', fichier], { encoding: 'utf8' });
      const vidage = JSON.parse(lu) as Record<string, unknown>;
      expect((vidage['pistes'] as { patch: number[] }[])[2]?.patch.slice(30, 32)).toEqual([20, 90]);
      vus = ecarts(aLaConsole(importerProjet(vidage, new Uint8Array(sds))), 'cotes');
    });

    it('elles gardent leur niveau de chaque côté', () => {
      for (const piste of ['3 Arpège', '4 Mélodie']) {
        expect(vus[piste]?.tout, piste).toBeLessThan(0.6);
        expect(vus[piste]?.temps, piste).toBeLessThan(2);
      }
    });

    // Défaut : 4 dB de moins, des deux côtés. La DS envoie à l'écho avant le panoramique, une tranche après
    // (moteur/essais/tels_quels/LISEZMOI.md le disait sans l'avoir mesuré).
    it('leur écho aussi', () => {
      expect(vus['6 Écho']?.tout).toBeLessThan(0.6);
    });
  });
});
