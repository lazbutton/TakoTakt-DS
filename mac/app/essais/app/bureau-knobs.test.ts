// KNOBS dans LIVE, sous une vraie souris et devant le vrai moteur : on étouffe tout le morceau d'un geste, on le rend d'un
// autre ; la molette, le double clic, BACK ; ce qu'on tient se lâche. Les photos : mac/build/bureau-photos/live-knobs-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { avecLesMacrosDOffice } from '../../src/modele/macros';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { laDemoReprise } from './parcours';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.app.page('new Promise((ok) => setTimeout(ok, 250))');
  copyFileSync(await b.photo(nom), join(PHOTOS, `live-knobs-${nom}.png`));
};
const A = `${ICI}.atelier`;
/** Les macros de tous, comme on les lit. */
const lues = (b: BureauOuvert): Promise<string> =>
  b.app.page(`JSON.stringify(${A}.places.map((t) => ${A}.projet.pistes[t].son.macros.map((m) => m.reglages['macro.valeur'] ?? 0)))`); // prettier-ignore
const aDefaire = (b: BureauOuvert): Promise<boolean> => b.app.page(`${A}.aAnnuler !== null`);

async function ouvrir(nom: string, taille: readonly [number, number] = TAILLES.portable): Promise<BureauOuvert> {
  const b = await ouvrirLeBureau(nom, taille, { lieu: 'compose', projet: avecLesMacrosDOffice(laDemoReprise()) });
  await b.app.page(`void ${ICI}.bureau.aller('live')`);
  await b.image();
  await b.cliquer('geste KNOBS');
  await b.image();
  return b;
}
const milieu = async (b: BureauOuvert, nom: string): Promise<[number, number]> => {
  const q = (await b.cibles()).find((x) => x.nom === nom);
  if (q === undefined) throw new Error(`pas de ${nom}`);
  return [q.x + q.l / 2, q.y + q.h / 2];
};
/** Tire cette molette de tant de points, sans la lâcher. */
async function tirer(b: BureauOuvert, nom: string, dx: number): Promise<[number, number]> {
  const [x, y] = await milieu(b, nom);
  await b.souris('mouseMoved', x, y, { button: 'none' });
  await b.souris('mousePressed', x, y);
  for (const k of [0.25, 0.5, 0.75, 1]) await b.souris('mouseMoved', x + dx * k, y);
  await b.image();
  return [x + dx, y];
}

describe('les huit molettes de tous les bras', () => {
  it('étouffent tout d’un geste, le rendent d’un autre ; le double clic, BACK ; un « défaire » chacun', async () => {
    const b = await ouvrir('knobs');
    const depart = await lues(b);
    await photo(b, 'repos');
    await b.cliquer('lecture');
    await b.souris('mouseReleased', ...(await tirer(b, 'molette CUTOFF', -260)));
    const etouffe = JSON.parse(await lues(b)) as number[][];
    expect(etouffe.filter((l) => l[0] === 0 || l[1] === 0).length).toBe(etouffe.length);
    const la = await tirer(b, 'molette CUTOFF', 153);
    await photo(b, 'tenue');
    await b.souris('mouseReleased', ...la);
    await b.app.page(`(${A}.annuler(), ${A}.annuler())`);
    expect([await lues(b), await aDefaire(b)]).toEqual([depart, false]);
    await b.souris('mouseReleased', ...(await tirer(b, 'molette DRIVE', 60)));
    expect(await lues(b)).not.toBe(depart);
    const [x, y] = await milieu(b, 'molette DRIVE');
    for (const clickCount of [1, 2])
      for (const quoi of ['mousePressed', 'mouseReleased'] as const) await b.souris(quoi, x, y, { clickCount });
    expect(await lues(b)).toBe(depart);
    await b.souris('mouseReleased', ...(await tirer(b, 'molette SPACE', 60)));
    await b.souris('mouseReleased', ...(await tirer(b, 'molette NOISE', 40)));
    await b.cliquer('BACK');
    expect(await lues(b)).toBe(depart);
    await b.sansReproche();
  });
  it('tenue, elle se lâche quoi qu’il arrive, et la souris ne reprend rien', async () => {
    const b = await ouvrir('knobs-lache');
    for (const partir of [
      `window.dispatchEvent(new Event('blur'))`,
      `${ICI}.bureau.aller('mix')`,
      `${ICI}.bureau.ouvrir('songs')`,
    ]) {
      await b.app.page(`void ${ICI}.bureau.aller('live')`);
      await b.image();
      const [x, y] = await tirer(b, 'molette CUTOFF', -40);
      await b.app.page(`void ${partir}`);
      await b.image();
      const la = await lues(b);
      await b.souris('mouseMoved', x - 90, y);
      await b.souris('mouseReleased', x - 90, y);
      expect(await lues(b), partir).toBe(la);
      await b.app.page(`${A}.annuler()`);
      expect(await aDefaire(b), partir).toBe(false);
    }
  });
  it('tient dans la plus petite fenêtre', async () => {
    const b = await ouvrir('knobs-petite', TAILLES.petite);
    await photo(b, 'petite');
    await b.sansReproche();
  });
});
