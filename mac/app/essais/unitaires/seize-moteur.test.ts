// Un morceau de seize scènes et de cent vingt-huit pas, avec un son et un tempo par scène (S730), par le vrai moteur : il se
// joue du premier au dernier temps, s'enregistre, se rouvre et sonne pareil. Sans fenêtre et sans un son : des fichiers.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { appliquer, auMorceau, compiler, ecrireProjet, lireProjet, valeurDe, type Projet } from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';

const MAC = join(import.meta.dirname, '..', '..', '..');
const DOSSIER = join(MAC, 'build', 'essais-app', `seize-moteur-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

const OCTETS_PAR_SECONDE = 48_000 * 8;
let rendus = 0;
/** Le morceau déroulé, en flottants, à 48 kHz et en stéréo. */
async function derouler(p: Projet): Promise<Buffer> {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, `${++rendus}.wav`);
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--deroule'];
    const e = execFile(join(MAC, 'build', 'moteur', 'atelier-moteur'), options, (erreur) =>
      erreur === null ? ok() : non(new Error(erreur.message)),
    );
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  return readFileSync(ou);
}
/** À l'en-tête du fichier près : quelques dizaines d'octets. */
const duree = (son: Buffer): number => son.length / OCTETS_PAR_SECONDE;

it(
  'se joue en entier, chaque scène à son tempo et à son son ; enregistré, rouvert, il sonne pareil',
  { timeout: 300_000 },
  async () => {
    // prettier-ignore
    const p = lireProjet(lireVecteur('projets/v9_seize.atelier'));
    const scenes = Array.from({ length: 16 }, (_, k) => k);
    const tempo = (k: number): number => valeurDe(p, auMorceau('scene.tempo', k));
    const longues = scenes.map((k) => (valeurDe(p, auMorceau('scene.cycle', k)) * 240) / tempo(k));
    const juste = longues.reduce((n, x) => n + x, 0);
    const son = await derouler(p);
    // La queue de l'export vient après le dernier temps.
    expect(duree(son)).toBeGreaterThan(juste - 0.01);
    expect(duree(son)).toBeLessThan(juste + 30);

    expect((await derouler(lireProjet(ecrireProjet(p)))).equals(son)).toBe(true);

    // La douzième scène ne retient plus rien : tout ce qui la précède reste, à l'octet près, et elle sonne autrement.
    const sans = [1, 4].reduce<Projet>(
      (q, tranche) =>
        Object.keys(q.morceau.scenes[11]?.sons?.[tranche] ?? {}).reduce(
          (r, cible) => appliquer(r, { op: 'retenir', scene: 11, tranche, cible, valeur: null }).projet,
          q,
        ),
      p,
    );
    const autre = await derouler(sans);
    expect(autre.length).toBe(son.length);
    const debut = longues.slice(0, 11).reduce((n, x) => n + x, 0);
    const instant = son.findIndex((x, i) => x !== autre[i]) / OCTETS_PAR_SECONDE;
    expect(instant).toBeGreaterThan(debut - 0.01);
    expect(instant).toBeLessThan(debut + 0.05);
  },
);
