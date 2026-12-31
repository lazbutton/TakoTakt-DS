// Les calculs de TakoTakt Lab vus de l'app (S752), sans fenêtre : les deux vrais programmes font et relisent les quatre
// sons, et leurs refus ne sont que des réponses. Que les octets sont ceux du Lab : labo/essais/atelier.c.
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { cuire, nomPourLeLab } from '../../src/principal/cuire';
import { dossierDEssai } from './dossier';

const MOTEUR = join(import.meta.dirname, '../../../build/moteur/atelier-moteur');
const TRAVAIL = dossierDEssai('pas-lab');
const F = 32_728;

beforeEach(() => {
  rmSync(TRAVAIL, { recursive: true, force: true });
  mkdirSync(TRAVAIL, { recursive: true });
});

/** Une note qui s'éteint, en WAV mono 16 bits. */
function wav(trames: number): Uint8Array {
  const o = Buffer.alloc(44 + 2 * trames);
  o.write('RIFF', 0);
  o.writeUInt32LE(o.length - 8, 4);
  o.write('WAVEfmt ', 8);
  o.writeUInt32LE(16, 16);
  o.writeUInt16LE(1, 20);
  o.writeUInt16LE(1, 22);
  o.writeUInt32LE(F, 24);
  o.writeUInt32LE(2 * F, 28);
  o.writeUInt16LE(2, 32);
  o.writeUInt16LE(16, 34);
  o.write('data', 36);
  o.writeUInt32LE(2 * trames, 40);
  for (let i = 0; i < trames; i++)
    o.writeInt16LE(Math.round(20_000 * Math.sin((2 * Math.PI * 220 * i) / F) * Math.exp(-i / F)), 44 + 2 * i);
  return o;
}

describe('ce que le Lab tire d’un sample', () => {
  it('PLUCK, TALK, PAD et TAPE rendent un .son et ce que le moteur en relit', async () => {
    for (const type of ['pluck', 'talk', 'pad', 'tape'] as const) {
      const r = await cuire(type, `La ${type}`, wav(F), { moteur: MOTEUR, travail: TRAVAIL });
      if (!r.ok) throw new Error(`${type} : ${r.detail}`);
      expect(Buffer.from(r.octets.subarray(0, 4)).toString()).toBe('TSON');
      expect(r.relu).toMatchObject({ format: 'takotakt-lab', nom: `La ${type}`, sample: 1 });
    }
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('un son trop court, un fichier qui n’en est pas un, un programme absent', async () => {
    const o = { moteur: MOTEUR, travail: TRAVAIL };
    expect(await cuire('pad', 'La', wav(16), o)).toMatchObject({ ok: false, raison: 'illisible', detail: 'short' });
    expect(await cuire('pad', 'La', new Uint8Array(200), o)).toMatchObject({ ok: false, raison: 'illisible' });
    expect(await cuire('pad', 'La', wav(F), { ...o, moteur: '/nulle/part/atelier-moteur' })).toMatchObject({
      ok: false,
      raison: 'moteur',
    });
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('le nom ne sort pas de son dossier', () => {
    expect(nomPourLeLab('La pluck')).toBe(true);
    for (const nom of ['', '../La', 'a/b', 'a\\b', '.cache', 'a\nb', 'é'.repeat(50), 3])
      expect(nomPourLeLab(nom)).toBe(false);
  });
});
