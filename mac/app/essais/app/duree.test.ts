// La mémoire de l'export (S42) : un long morceau se rend sans qu'elle monte. Quelques minutes à chaque passage ;
// ATELIER_HEURE=1 rend l'heure entière (une demi-heure de calcul et plus, un gigaoctet de WAV, effacé après).
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

import { describe, expect, it } from 'vitest';

import type { Operation, Projet } from '../../src/modele';
import { MOTEUR } from './lancer';
import { ARPEGE, BASSE, BUILD, ECHO, enTrames, GENERAL, laDemo, projetFait, regle, REVERBE } from './parcours';

const HEURE = process.env['ATELIER_HEURE'] === '1';
/** À 124, une minute fait 31 mesures. */
const PAR_MINUTE = 31;

/** Rend ce projet, et relève la mémoire du moteur (Mo) à chaque centième. */
async function rendre(projet: Projet, mesures: number, ou: string): Promise<number[]> {
  const moteur = spawn(MOTEUR, ['--rendre', '-', ou, '--messages', '--avance', '--mesures', String(mesures)], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const fin = new Promise<number | null>((ok) => moteur.once('exit', ok));
  moteur.stdin.end(enTrames(projet));
  const memoire: number[] = [];
  const lignes = createInterface({ input: moteur.stdout });
  lignes.on('line', () => {
    // L'empreinte physique : la mémoire résidente, elle, baisse quand macOS comprime des pages, et cacherait une fuite.
    const r = spawnSync('footprint', ['-f', 'bytes', '-p', String(moteur.pid)], { encoding: 'utf8' });
    const octets = /Footprint: (\d+) B/.exec(r.stdout)?.[1];
    // Rien : il vient de finir.
    if (octets !== undefined) memoire.push(Number(octets) / 2 ** 20);
  });
  expect(await fin).toBe(0);
  return memoire;
}

const effet = (tranche: number, emplacement: number, sorte: string): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement,
  effet: { sorte, reglages: {} },
});

describe('un long morceau', () => {
  it.each([
    ['la démo, côté DS', 4, laDemo()],
    [
      'des deux côtés, avec des effets qui ont de la mémoire',
      1,
      projetFait(laDemo(), [
        regle(BASSE, 'piste.cote', 1),
        regle(ARPEGE, 'piste.cote', 1),
        regle(ARPEGE, 'tranche.envoi_echo', 40),
        regle(ARPEGE, 'tranche.envoi_reverbe', 40),
        effet(BASSE, 0, 'saturation'),
        effet(ARPEGE, 0, 'grains'),
        effet(ECHO, 0, 'echo'),
        effet(REVERBE, 0, 'reverbe'),
        effet(GENERAL, 0, 'compresseur'),
      ]),
    ],
  ])(
    '%s : la mémoire ne monte pas',
    async (nom, minutes, projet) => {
      const mesures = PAR_MINUTE * (HEURE ? 60 : minutes);
      const dossier = join(BUILD, `duree-${nom.length}-${process.pid}`);
      mkdirSync(dossier, { recursive: true });
      const ou = join(dossier, 'long.wav');
      try {
        const memoire = await rendre(projet, mesures, ou);
        expect(memoire.length).toBeGreaterThan(50);
        // Après un dixième, tout est en place ; le WAV, lui, prend 17 Mo par minute.
        const depuis = memoire.slice(Math.ceil(memoire.length / 10));
        const monte = Math.max(...depuis) - (depuis[0] ?? 0);
        console.log(
          `${nom}, ${mesures} mesures : ${depuis[0]?.toFixed(1)} Mo, puis ${monte.toFixed(1)} de plus au pire`,
        );
        expect(statSync(ou).size).toBeGreaterThan((mesures / PAR_MINUTE) * 60 * 48_000 * 6);
        expect(monte).toBeLessThan(2);
      } finally {
        rmSync(dossier, { recursive: true, force: true });
      }
    },
    HEURE ? 10_800_000 : 600_000,
  );
});
