// Une boucle attrapée, avec le vrai moteur (S511) : le morceau qui la porte s'enregistre, se rouvre, et rend le même fichier,
// à l'octet près ; et le moteur à qui l'on n'en dit que les différences aussi. Sans fenêtre et sans un son.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import {
  attraper,
  compiler,
  compilerOperation,
  ecrireProjet,
  lireProjet,
  projetNeuf,
  versBase64,
  type Boucle,
} from '../../src/modele';

const MAC = join(import.meta.dirname, '..', '..', '..');
const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');
const DOSSIER = join(MAC, 'build', 'essais-app', `boucle-moteur-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

let rendus = 0;
async function rendre(messages: ReturnType<typeof compiler>): Promise<Buffer> {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, `${++rendus}.wav`);
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', '2'];
    const e = execFile(MOTEUR, options, (erreur) => (erreur === null ? ok() : non(new Error(erreur.message))));
    e.stdin?.end(Buffer.concat(messages.map((m) => coder(m))));
  });
  return readFileSync(ou);
}

/** Huit sinus d'une noire, à 120. */
function sinus(): Boucle {
  const tranches = Array.from({ length: 8 }, (_, k) => {
    const o = new DataView(new ArrayBuffer(4 * 24_048));
    for (let i = 0; i < 24_048; i++)
      for (const c of [0, 1]) o.setInt16(4 * i + 2 * c, Math.round(12_000 * Math.sin((i * (k + 3 + c)) / 40)), true);
    return versBase64(new Uint8Array(o.buffer));
  });
  return { mesures: 2, tempo: 120, frequence: 48_000, canaux: 2, gain: 3.5, tranches };
}

it('un morceau qui porte une boucle se rouvre et sonne pareil, à l’octet', { timeout: 60_000 }, async () => {
  const p = projetNeuf('');
  const { projet, messages } = compilerOperation(p, attraper(p, sinus()));
  const entier = compiler(p);
  const fin = entier.at(-1);
  if (fin?.type !== 'projet_fin') throw new Error('un projet finit par projet_fin');
  const [direct, relu, parLesDifferences] = await Promise.all([
    rendre(compiler(projet)),
    rendre(compiler(lireProjet(ecrireProjet(projet)))),
    rendre([...entier.slice(0, -1), ...messages, fin]),
  ]);
  expect(relu.equals(direct)).toBe(true);
  expect(parLesDifferences.equals(direct)).toBe(true);
  expect(direct.subarray(100).some((x) => x !== 0)).toBe(true);
});
