// Les kits en huit par huit (mac/PLAN-BATTERIE.md, S313), devant le vrai moteur : une case ne prend que son fût, deux
// épingles tiennent quand on passe les huit kits, tout s'annule ; les flèches, Entrée, Échap. Une photo du portable, une
// du 27 pouces, à regarder.
import { afterEach, expect, it } from 'vitest';

import { FUTS } from '../../src/interface/textes/futs';
import { FUTS_KITS as T } from '../../src/interface/textes/futs-kits';
import { sonDuFut, sonsDuFut, type Projet } from '../../src/modele';
import { GRAND, MOYEN, ouvrirFuts, PORTABLE } from './futs';
import { BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const PIECE = '[data-piece="kits"]';
const KITS = sonsDuFut(0).flatMap((x) => (x.sorte === 'kit' ? [x.de] : []));
const [HAT, TOM] = [2, 5];
const un = (ligne: number, colonne: number): string => `${PIECE} [data-case="${ligne} ${colonne}"]`;

it('les kits en huit par huit, devant le vrai moteur', async () => {
  const f = await ouvrirFuts('futs-kits');
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const tout = async (): Promise<Projet> => (await f.enregistrer()).projet;
  const futDe = (p: Projet, i: number): unknown => p.pistes[BATTERIE]?.futs[i]?.reglages;
  const allumees = `[...document.querySelectorAll('${PIECE} .case[aria-pressed=true]')].map((b) => b.dataset.case)`;

  // Préparées d'avance : les ondes sont toutes là quand les kits s'ouvrent, dessinées avec eux.
  await f.attendre('les ondes d’avance', `window.recus.filter((m) => m.type === 'fut_onde').length >= 64`, 20_000);
  const demandees = await page<number>(`window.recus.filter((m) => m.type === 'fut_onde').length`);
  await f.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await f.attendre('les kits', `document.querySelectorAll('${PIECE} .case').length === 64`);
  const depart = await tout();
  expect(await page(allumees)).toEqual(FUTS.noms.map((_, i) => `0 ${i}`));

  // Une case : ce fût, et lui seul, d'une annulation.
  await f.cliquer(un(2, TOM));
  const laser = await tout();
  expect(sonDuFut(laser, BATTERIE, TOM)).toMatchObject({ sorte: 'kit', de: KITS[2] });
  for (const i of [0, 1, 2, 3, 4, 6, 7]) expect(futDe(laser, i)).toEqual(futDe(depart, i));
  await f.annuler();
  expect((await tout()).pistes).toEqual(depart.pistes);

  // Au clavier : d'une case à l'autre, et Entrée prend (celle du navigateur, sur un bouton).
  await f.touche('ArrowDown', {}, un(2, TOM));
  await f.attendre('la case du dessous', `document.activeElement?.dataset.case === '3 ${TOM}'`);
  expect(await page(`window.recus.filter((m) => m.type === 'fut_onde').length`)).toBeLessThan(demandees + 16);
  await f.photo('kits-1440');

  // Deux épingles tiennent quand on passe les huit kits ; huit annulations rendent le départ.
  for (const i of [HAT, TOM]) await f.toucher(T.epingler(FUTS.nom(i)));
  for (const [i, kit] of KITS.entries()) {
    await f.toucher(T.prendreLeKit(kit));
    await f.attendre(`le kit ${kit}`, `${allumees}.filter((c) => c.startsWith('${i} ')).length >= 6`);
  }
  const apres = await tout();
  for (const i of [HAT, TOM]) expect(futDe(apres, i)).toEqual(futDe(depart, i));
  expect(sonDuFut(apres, BATTERIE, 0).de).toBe(KITS.at(-1));

  // La page tient : huit lignes sans défiler, rien hors de sa place.
  for (const [l, h] of [PORTABLE, [1180, 760], MOYEN, GRAND] as const) {
    await f.aLaTaille(l, h);
    await f.releves(2);
    const deborde = await page<number[]>(
      `((e, b) => [e.scrollHeight - e.clientHeight, b.scrollWidth - b.clientWidth])(document.querySelector('${PIECE} .lignes'), document.querySelector('${PIECE}'))`,
    );
    expect(Math.max(...deborde), `${l} × ${h}`).toBeLessThanOrEqual(1);
  }
  await f.photo('kits-2560');

  await f.touche('Escape');
  await f.attendre('le rythme', `document.querySelector(${s(PIECE)}) === null`);
  await f.sansReproche();
});
