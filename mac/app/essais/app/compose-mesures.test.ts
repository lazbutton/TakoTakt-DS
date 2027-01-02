// Ce que le moteur mesure en plus (S812), devant le vrai moteur : le point de l'enveloppe court pendant la note, la charge de
// chaque bras s'ouvre d'un clic, l'intensité d'un fichier se lit après l'export et s'en va quand le morceau change ; et rien ne
// se demande quand personne ne regarde. Les photos : mac/build/compose-photos/mesures-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, laDemoReprise, projetFait, regle } from './parcours';

const PHOTOS = join(BUILD, '..', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const BASSE = 1;
const MORCEAU = projetFait(
  laDemoReprise(),
  (
    [
      ['env_ampli.attaque', 60],
      ['env_ampli.declin', 300],
      ['env_ampli.maintien', 50],
      ['env_ampli.relache', 200],
    ] as const
  ).map(([id, v]) => regle(BASSE, id as IdReglage, v)),
);
async function photo(b: BureauOuvert, nom: string): Promise<void> {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await b.image();
  copyFileSync(await b.photo(`mesures-${nom}`), join(PHOTOS, `mesures-${nom}.png`));
}
/** Ce que l'app demande au moteur : la tranche dont on mesure tout, et la charge. */
const demande = (b: BureauOuvert): Promise<[number, number]> =>
  b.app.page(`[${A}.regards.mesures, ${A}.regards.charge]`);

it('l’enveloppe court, la charge s’ouvre, et rien ne se demande pour personne', async () => {
  // SOUND, de l'ancienne page : ses étapes sont celles de « tout le son » dans COMPOSE, et personne d'autre n'y regarde.
  const b = await ouvrirLeBureau('compose-mesures', TAILLES.portable, { lieu: 'compo', projet: MORCEAU, finesse: 2 });
  await b.app.page(`(${ICI}.bureau.choisir(${BASSE}), 0)`);
  expect(await demande(b)).toEqual([255, 0]);
  await b.cliquer('SOUND');
  await b.cliquer('étape env');
  await b.attendre('on la regarde', `${A}.regards.mesures === ${BASSE}`);
  await b.cliquer('lecture');
  // Tous les temps d'une note finissent par se voir, chacun à sa place.
  await b.app.page(`(() => {
    window.vus = new Set();
    window.places = [];
    const regarder = () => {
      const e = ${A}.regards.enveloppes(${BASSE});
      if (e !== null) { window.vus.add(e.segments[0]); window.places.push(e.places[0]); }
      if (window.vus.size < 99) requestAnimationFrame(regarder);
    };
    regarder();
  })()`);
  await b.attendre('l’attaque, le déclin, la relâche', `[2, 4, 6].every((s) => window.vus.has(s))`);
  const places = await b.app.page<number[]>('window.places');
  expect(Math.min(...places)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...places)).toBeLessThanOrEqual(1);
  await b.attendre('en plein déclin', `${A}.regards.enveloppes(${BASSE})?.segments[0] === 4`);
  await photo(b, 'enveloppe');

  // Le niveau entre deux étapes : la basse par sa voix, le kit à l'entrée de ses effets.
  const KIT = 4;
  const fort = (tranche: number, etape: number): string => `(${A}.regards.niveaux(${tranche})?.etapes[${etape}]?.crete_g ?? -200) > -40`; // prettier-ignore
  await b.attendre('la basse à chaque étage', `${fort(BASSE, 1)} && ${fort(BASSE, 2)} && ${fort(BASSE, 3)}`);
  await b.app.page(`(${ICI}.bureau.choisir(${KIT}), 0)`);
  await b.attendre('le kit avant ses effets', fort(KIT, 3));
  expect(await b.app.page(`${A}.regards.niveaux(${KIT}).etapes[1].crete_g`)).toBe(-200);
  await photo(b, 'niveaux-du-kit');

  // La charge de chaque bras : rien tant qu'on n'a pas cliqué.
  expect((await demande(b))[1]).toBe(0);
  await b.cliquer('charge');
  await b.attendre('elle arrive', `(${A}.regards.chargeDesTranches?.length ?? 0) === 11`);
  const parts = await b.app.page<number[]>(`${A}.regards.chargeDesTranches`);
  expect(parts.every((p) => p >= 0 && p < 3)).toBe(true);
  expect(Math.max(...parts)).toBeGreaterThan(0);
  await photo(b, 'charge');
  await b.cliquer('charge');
  await b.app.page(`${ICI}.bureau.aller('live')`);
  await b.attendre('plus personne ne regarde', `${A}.regards.mesures === 255 && ${A}.regards.charge === 0`);
  expect(await b.plaintes()).toEqual([]);
});

it('l’intensité d’un export se lit sur le fichier, tant que le morceau n’a pas changé', async () => {
  const b = await ouvrirLeBureau('compose-mesures-export', TAILLES.portable, { projet: MORCEAU, finesse: 2 });
  const SORTIE = 'window.sortieDuBureau';
  await b.app.page(`${ICI}.bureau.ouvrir('export')`);
  await b.app.page(`${SORTIE}.ouvrir()`);
  await b.attendre('où l’écrire', `${SORTIE}.prete`);
  expect(await b.app.page(`${SORTIE}.mesure`)).toBeNull();
  await b.image();
  await b.cliquer('exporter');
  await b.attendre('écrit', `${SORTIE}.faite`, 120_000);
  const lufs = await b.app.page<number>(`${SORTIE}.mesure.lufs`);
  expect(lufs).toBeGreaterThan(-40);
  expect(lufs).toBeLessThan(0);
  await photo(b, 'export');
  await b.app.page(`${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'tranche.volume' }, -20)`);
  await b.image();
  expect(await b.app.page(`${SORTIE}.mesure`)).toBeNull();
  await b.app.page(`${A}.annuler()`);
  expect(await b.plaintes()).toEqual([]);
});
