// Changer une piste de type, avec le vrai moteur (S512) : à qui l'on dit un morceau puis ce qui l'en sépare d'un autre, il
// rend, à l'octet près, ce que rend celui qui reçoit cet autre en entier. Sans fenêtre et sans un son : des fichiers.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';

import {
  appliquer,
  BATTERIE,
  compiler,
  compilerOperation,
  trancheEnSorte,
  type Operation,
  type Projet,
  type Sorte,
} from '../../src/modele';
import { sonDUsine } from '../../src/modele/essais/sons';
import { morceauDesFuts } from './futs-morceau';

const MAC = join(import.meta.dirname, '..', '..', '..');
const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');
const DOSSIER = join(MAC, 'build', 'essais-app', `sortes-moteur-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

type Messages = ReturnType<typeof compiler>;
let rendus = 0;
async function rendre(messages: Messages): Promise<Buffer> {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, `${++rendus}.wav`);
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', '1'];
    const e = execFile(MOTEUR, options, (erreur) => (erreur === null ? ok() : non(new Error(erreur.message))));
    e.stdin?.end(Buffer.concat(messages.map((m) => coder(m))));
  });
  return readFileSync(ou);
}
const devenir = (tranche: number, sorte: Sorte, son?: string): Operation => ({
  op: 'changer_sorte',
  tranche,
  sorte,
  ...(son === undefined ? {} : { son: { id: son, fichier: sonDUsine(son) } }),
});

describe('le vrai moteur, à qui l’on dit les différences', () => {
  const p = morceauDesFuts();
  const T = trancheEnSorte(p, BATTERIE, 'basse') ?? -1;
  const basse = p.places.find((t) => t !== BATTERIE) ?? -1;
  const cas: readonly (readonly [string, Projet, Operation])[] = [
    ['la batterie devient une basse, à une autre tranche', p, devenir(BATTERIE, 'basse', 'basses/reese')],
    ['elle redevient la batterie', appliquer(p, devenir(BATTERIE, 'basse', 'basses/reese')).projet, devenir(T, 'batterie')], // prettier-ignore
    ['un instrument devient un kit de plus', p, devenir(basse, 'batterie', 'kits/neon')],
    ['puis une mélodie', appliquer(p, devenir(basse, 'batterie', 'kits/neon')).projet, devenir(basse, 'melodie')],
  ];
  it.each(cas)('%s', { timeout: 60_000 }, async (_, avant, o) => {
    const { projet, messages } = compilerOperation(avant, o);
    const entier = compiler(avant);
    const fin = entier.at(-1);
    if (fin?.type !== 'projet_fin') throw new Error('un projet finit par projet_fin');
    expect(messages.length).toBeGreaterThan(0);
    const [parLesDifferences, enEntier] = await Promise.all([
      rendre([...entier.slice(0, -1), ...messages, fin]),
      rendre(compiler(projet)),
    ]);
    expect(parLesDifferences.equals(enEntier)).toBe(true);
    // Ce n'est pas un silence, ni le morceau d'avant (une fois suffit : un rendu prend des secondes).
    expect(enEntier.subarray(100).some((x) => x !== 0)).toBe(true);
    if (avant === p && o.op === 'changer_sorte' && o.tranche === BATTERIE)
      expect((await rendre(entier)).equals(enEntier)).toBe(false);
  });
});
