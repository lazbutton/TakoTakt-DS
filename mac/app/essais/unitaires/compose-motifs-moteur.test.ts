// Seize sections, chacune son motif sur huit bras (S831), par le vrai moteur : le morceau se joue du premier au dernier temps,
// s'enregistre, se rouvre et sonne pareil. Les huit dernières lettres jouent ce que joueraient les huit premières, à l'octet
// près ; et un motif changé ne change que sa section. Sans fenêtre et sans un son : des fichiers.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import {
  appliquer,
  BATTERIE,
  compiler,
  ecrireProjet,
  lireProjet,
  pasDe,
  rangDeFrappe,
  type Projet,
} from '../../src/modele';
import { MESURES, SECTIONS, seizeMotifs } from '../../src/modele/essais/seize_motifs';

const MAC = join(import.meta.dirname, '..', '..', '..');
const MOTEUR = process.env.ATELIER_AUTRE_MOTEUR ?? join(MAC, 'build', 'moteur', 'atelier-moteur');
const DOSSIER = join(MAC, 'build', 'essais-app', `motifs-moteur-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

const BASSE = 1;
const OCTETS_PAR_SECONDE = 48_000 * 8;
/** Une section, au tempo du morceau. */
const SECONDES = (MESURES * 240) / 240;
let rendus = 0;
/** Le morceau déroulé, en flottants, sans l'en-tête du fichier : il dit une durée, et la queue d'un morceau change la sienne. */
async function derouler(p: Projet): Promise<Buffer> {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, `${++rendus}.wav`);
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--deroule'];
    const e = execFile(MOTEUR, options, (erreur) => (erreur === null ? ok() : non(new Error(erreur.message))));
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  const o = readFileSync(ou);
  return o.subarray(o.indexOf('data') + 8);
}

it('se joue en entier ; enregistré, rouvert, il sonne pareil ; le motif de P n’est qu’à la dernière', async () => {
  const p = seizeMotifs();
  const son = await derouler(p);
  const juste = SECTIONS * SECONDES;
  expect(son.length / OCTETS_PAR_SECONDE).toBeGreaterThan(juste - 0.01);
  expect((await derouler(lireProjet(ecrireProjet(p)))).equals(son)).toBe(true);
  // Un instrument, puis un kit, perd son motif de P : rien ne change avant la seizième section, et elle change.
  for (const tranche of [BASSE, BATTERIE]) {
    const vide = Array.from({ length: 16 }, () => pasDe({}));
    const rangs = tranche === BATTERIE ? Array.from({ length: 8 }, (_, f) => rangDeFrappe(f, 15 * 16)) : [15 * 16];
    const sans = rangs.reduce((q, rang) => appliquer(q, { op: 'poser_pas', tranche, rang, pas: vide }).projet, p);
    const autre = await derouler(sans);
    const instant = son.findIndex((x, i) => x !== autre[i]) / OCTETS_PAR_SECONDE;
    expect(instant, `bras ${tranche}`).toBeGreaterThan(15 * SECONDES - 0.03);
    expect(instant, `bras ${tranche}`).toBeLessThan(juste);
  }
}, 300_000);

it('I à P jouent ce que joueraient A à H, à l’octet près : hasard, réglages des pas et fûts compris', async () => {
  const huit = (s: number): number => s % 8;
  const [deux, une] = [seizeMotifs((s) => s, huit), seizeMotifs(huit, huit)];
  expect((await derouler(deux)).equals(await derouler(une))).toBe(true);
}, 300_000);
