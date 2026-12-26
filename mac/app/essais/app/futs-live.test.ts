// Le Live des fûts devant le vrai moteur (mac/PLAN-BATTERIE.md, S323), en un seul essai court : la tête de la batterie ouvre
// huit scènes par ses huit fûts, « ‹ Tracks » et « Song » rendent l'écran de tous ; une case, l'énergie d'une scène
// s'écrivent ; l'énergie à la main, « Fill » et un roulement s'entendent, ne s'écrivent pas, et se lâchent quoi qu'il
// arrive. Des photos, à regarder : mac/build/essais-app/futs-live-<pid>/.
import { afterEach, expect, it } from 'vitest';

import { FUTS_LIVE as T } from '../../src/interface/textes/futs-live';
import { JOUER } from '../../src/interface/textes/jouer';
import { auMorceau, valeurDe } from '../../src/modele';
import type { IdReglage } from '../../src/gen/registre';
import { GRAND, ouvrirFuts } from './futs';
import { s, toutFermer } from './parcours';

afterEach(toutFermer);

const CAISSE = 1;
const CHARLEY = 2;

it('les scènes fût par fût, l’énergie, « Fill » et les roulements', async () => {
  const f = await ouvrirFuts('futs-live');
  const page = <V>(js: string): Promise<V> => f.app.page<V>(js);
  const zones = async (): Promise<string[]> => Object.keys((await f.ou()).zones);
  const lu = async (id: IdReglage, rang: number): Promise<number> =>
    valeurDe((await f.enregistrer()).projet, auMorceau(id, rang));
  /** La crête d'un fût, sur les relevés à venir. */
  const niveau = async (fut: number, sinon: 'sonne' | 'se tait'): Promise<void> => {
    await f.oublier();
    const l = `window.recus.filter((m) => m.type === 'niveaux').slice(-20).map((m) => m.futs[${fut}])`;
    await f.attendre(
      `le fût ${fut} ${sinon}`,
      sinon === 'sonne' ? `${l}.some((v) => v > -50)` : `${l}.length === 20 && ${l}.every((v) => v < -60)`,
      8000,
    );
  };

  await page(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'LIVE').click(), undefined`);
  await f.attendre('le Live', `document.querySelector('[data-zone=scenes]') !== null`);

  // À gauche : la tête de la batterie, puis une case et l'énergie d'une scène, chacune d'une annulation.
  await f.cliquer(`[data-aide="futs-scenes-ouvrir"]`);
  await f.attendre('les fûts à gauche', `document.querySelector('[data-zone="scenes-futs"]') !== null`);
  expect(await lu('scene.fut1', 0)).toBe(0);
  await page(`document.querySelector('[data-zone="scenes-futs"] [data-case="0-0"]').click(), undefined`);
  expect(await lu('scene.fut1', 0)).toBe(1);
  await f.annuler();
  expect(await lu('scene.fut1', 0)).toBe(0);
  expect(await lu('scene.energie', 0)).toBe(-14);
  await page(
    `document.querySelector('[data-aide="futs-scene-energie"] .rail').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), undefined`,
  );
  // À −14, le charley et la perc, seuls dans l'Intro et les plus légers du kit, se taisent : on la laisse à 0.
  expect(await lu('scene.energie', 0)).toBe(0);

  // À droite : « Drums ». La caisse ne joue pas dans l'Intro ; tenue, elle roule quand même, et glisser serre les coups.
  await page(
    `[...document.querySelectorAll('[aria-label=${s(T.cotesDit)}] button')].find((b) => b.innerText.trim() === 'Drums').click(), undefined`,
  );
  await f.attendre('les fûts à droite', `document.querySelector('[data-zone="live-futs"]') !== null`);
  expect((await zones()).slice(0, 2)).toEqual(['scenes-futs', 'live-futs']);
  await f.lire();
  await niveau(CHARLEY, 'sonne');
  await niveau(CAISSE, 'se tait');
  const pad = `[data-rouler="${CAISSE}"]`;
  const [x, y] = await page<[number, number]>(
    `((r) => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector(${s(pad)}).getBoundingClientRect())`,
  );
  const souris = (type: string, a: number, buttons: number): Promise<unknown> =>
    f.app.demander({
      faire: 'commande',
      nom: 'Input.dispatchMouseEvent',
      parametres: { type, x: a, y, button: 'left', buttons, clickCount: 1 },
    });
  await souris('mousePressed', x, 1);
  await niveau(CAISSE, 'sonne');
  await souris('mouseMoved', x + 80, 1);
  await f.attendre('1/32', `document.querySelector(${s(pad)}).innerText.includes('1/32')`);
  await f.photo('live-1440');
  // La fenêtre perd la main : plus rien ne roule, bien que le bouton soit encore enfoncé.
  await page(`window.dispatchEvent(new Event('blur')), undefined`);
  await niveau(CAISSE, 'se tait');
  await souris('mouseReleased', x + 80, 0);

  // « Fill », au clavier : le premier fait taire le charley ; « Song » cache le bouton, donc le lâche.
  await page(
    `document.querySelector('[data-aide="futs-live-fill"]').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })), undefined`,
  );
  await niveau(CHARLEY, 'se tait');
  await page(
    `[...document.querySelectorAll('[aria-label=${s(T.cotesDit)}] button')].find((b) => b.innerText.trim() === 'Song').click(), undefined`,
  );
  await niveau(CHARLEY, 'sonne');
  expect((await zones())[1]).toBe('live');

  // L'énergie à la main : tout en bas, le charley se tait ; rien ne s'écrit ; un double-clic la rend.
  await page(
    `[...document.querySelectorAll('[aria-label=${s(T.cotesDit)}] button')].find((b) => b.innerText.trim() === 'Drums').click(), undefined`,
  );
  const avant = JSON.stringify((await f.enregistrer()).projet.morceau);
  await f.souris('[data-aide="futs-live-energie"] .corps', [0, 300]);
  await niveau(CHARLEY, 'se tait');
  expect(JSON.stringify((await f.enregistrer()).projet.morceau)).toBe(avant);
  await page(
    `document.querySelector('[data-aide="futs-live-energie"] .corps').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), undefined`,
  );
  await niveau(CHARLEY, 'sonne');

  // Dans la plus petite fenêtre, le panneau tient ; la grande se regarde.
  await f.aLaTaille(1180, 760);
  const [bas, zone] = await page<[number, number]>(
    `[document.querySelector('[data-rouler="7"]'), document.querySelector('[data-zone="live-futs"]')].map((e) => e.getBoundingClientRect().bottom)`,
  );
  expect(bas).toBeLessThanOrEqual(zone - 8);
  await f.photo('live-1180');
  await f.aLaTaille(...GRAND);
  await f.photo('live-2560');
  await f.arreter();

  // « ‹ Tracks » et « Song » rendent l'écran de tous.
  await page(`document.querySelector('[data-aide="futs-vers-les-pistes"] button').click(), undefined`);
  await page(
    `[...document.querySelectorAll('[aria-label=${s(T.cotesDit)}] button')].find((b) => b.innerText.trim() === 'Song').click(), undefined`,
  );
  await f.attendre('les pistes', `document.querySelector('[data-zone=scenes] [aria-label=${s(JOUER.matrice.nom)}]')`);
  expect(await zones()).toEqual(['scenes', 'live', 'pistes']);
  await f.sansReproche();
});
