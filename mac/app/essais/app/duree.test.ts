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

/** Rend ce projet, et relève la mémoire du moteur (Mo) : à chaque centième de la musique, puis pendant la queue. */
async function rendre(projet: Projet, mesures: number, ou: string): Promise<{ musique: number[]; queue: number[] }> {
  const moteur = spawn(MOTEUR, ['--rendre', '-', ou, '--messages', '--avance', '--mesures', String(mesures)], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const fin = new Promise<number | null>((ok) => moteur.once('exit', ok));
  moteur.stdin.end(enTrames(projet));
  const musique: number[] = [];
  const queue: number[] = [];
  const relever = (ou: number[]): void => {
    // L'empreinte physique : la mémoire résidente, elle, baisse quand macOS comprime des pages, et cacherait une fuite.
    const r = spawnSync('footprint', ['-f', 'bytes', '-p', String(moteur.pid)], { encoding: 'utf8' });
    const octets = /Footprint: (\d+) B/.exec(r.stdout)?.[1];
    // Rien : il vient de finir.
    if (octets !== undefined) ou.push(Number(octets) / 2 ** 20);
  };
  // Au 95e centième, la musique est finie et le son s'éteint : plus d'avance à la fin, on relève sans cesse.
  const lignes = createInterface({ input: moteur.stdout });
  lignes.on('line', () => {
    if (musique.length < 95) relever(musique);
  });
  const sansCesse = setInterval(() => {
    if (musique.length >= 95) relever(queue);
  }, 50);
  const code = await fin;
  clearInterval(sansCesse);
  expect(code).toBe(0);
  return { musique, queue };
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
        expect(memoire.musique).toHaveLength(95);
        // Après un dixième, tout est en place ; le WAV, lui, prend 17 Mo par minute.
        const [debut = 0, ...suite] = memoire.musique.slice(10);
        const monte = Math.max(...suite) - debut;
        const queue = Math.max(...memoire.queue, debut) - debut;
        console.log(
          `${nom}, ${mesures} mesures : ${debut.toFixed(1)} Mo, ${monte.toFixed(1)} de plus pendant la musique, ` +
            `${queue.toFixed(1)} pendant que le son s'éteint`,
        );
        expect(statSync(ou).size).toBeGreaterThan((mesures / PAR_MINUTE) * 60 * 48_000 * 6);
        expect(monte).toBeLessThan(2);
        // L'export garde le silence de la fin, au cas où un son reviendrait : 30 s au plus, quelle que soit la durée du
        // morceau (attente_g_ et attente_d_ de moteur/src/outils/rendre_projet.cpp).
        expect(queue).toBeLessThan(50);
      } finally {
        rmSync(dossier, { recursive: true, force: true });
      }
    },
    HEURE ? 10_800_000 : 600_000,
  );
});
