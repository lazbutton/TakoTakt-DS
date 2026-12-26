// Le Live des fûts (mac/PLAN-BATTERIE.md, S323), devant le vrai moteur : une case, l'énergie d'une scène, la main, Fill et
// un roulement s'entendent ; ce qu'on quitte ne roule plus ; « Song » et « ‹ Tracks » rendent l'écran d'avant ; tout tient à
// 1180 × 760. Une photo du portable, une du 27 pouces, à regarder.
import { afterEach, expect, it } from 'vitest';

import { FUTS } from '../../src/interface/textes/futs';
import { FUTS_LIVE as T } from '../../src/interface/textes/futs-live';
import { auMorceau, valeurDe, type Projet } from '../../src/modele';
import { GRAND, MOYEN, ouvrirFuts, PORTABLE } from './futs';
import { auMorceauDe, BATTERIE, projetFait, s, toutFermer } from './parcours';
import { morceauDesFuts } from './futs';

afterEach(toutFermer);

const SCENES = 'section[data-zone="scenes-futs"]';
const LIVE = 'section[data-zone="live-futs"]';
const [KICK, HAT, RIDE] = [0, 2, 7];

/** Le morceau des planches, où tous les fûts jouent, comme écrits, dans la première scène ; la Ride y est coupée. */
const depart = (): Projet =>
  projetFait(morceauDesFuts(), [
    // Celle des planches est déjà allégée : −14.
    auMorceauDe('scene.energie', 0),
    ...FUTS.noms.map((_, f) => auMorceauDe(`scene.fut${(f + 1) as 1}`, 1)),
  ]);

/** Ce qui sort de sa zone, ou se coupe. */
const COUPES = `['${SCENES}', '${LIVE}'].flatMap((z) => {
  const zone = document.querySelector(z);
  const b = zone.getBoundingClientRect();
  return [...zone.querySelectorAll('button, [role=slider], span')].flatMap((e) => {
    const r = e.getBoundingClientRect();
    if (r.width === 0 || (r.right <= b.right + 0.5 && r.bottom <= b.bottom - 6 && r.left >= b.left - 0.5)) return [];
    return [z + ' : ' + (e.getAttribute('aria-label') ?? e.innerText)];
  });
})`;

it('le Live des fûts, devant le vrai moteur', async () => {
  const f = await ouvrirFuts('futs-live', PORTABLE, { projet: depart() });
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const tout = async (): Promise<Projet> => (await f.enregistrer()).projet;
  /** La plus haute crête d'un fût dans les relevés d'après maintenant. */
  const crete = async (fut: number, n = 30): Promise<number> => {
    await f.oublier();
    await f.attendre('des niveaux', `window.recus.filter((m) => m.type === 'niveaux').length >= ${n}`);
    return page(`Math.max(...window.recus.filter((m) => m.type === 'niveaux').map((m) => m.futs[${fut}]))`);
  };
  const dire = (selecteur: string, type: string, dx = 0): Promise<unknown> =>
    page(`(() => {
      const e = document.querySelector(${s(selecteur)});
      e.setPointerCapture = () => {};
      const r = e.getBoundingClientRect();
      e.dispatchEvent(new PointerEvent('${type}', { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: r.left + 9 + ${dx}, clientY: r.top + 9 }));
    })()`);

  // Entrer des deux côtés : la tête de la batterie, puis « Drums ».
  await f.mode('live');
  await f.cliquer('section[data-zone="scenes"] [data-aide="futs-live-ouvrir"]');
  await f.attendre('les scènes par fût', `document.querySelector(${s(SCENES)}) !== null`);
  await page(`[...document.querySelectorAll('[data-lequel] [role=radio]')][1].click()`);
  await f.attendre('le live des fûts', `document.querySelector(${s(LIVE)}) !== null`);

  await f.lire();
  await f.sonne(BATTERIE, 4);
  await f.photo('live-1440');

  // Une case : le Kick se tait dans la scène qui joue, d'une annulation.
  expect(await crete(KICK)).toBeGreaterThan(-60);
  await f.cliquer(`${SCENES} [data-case="0-${KICK}"]`);
  await f.attendre('le moteur l’a coupé', `window.recus.findLast((m) => m.type === 'jouent')?.futs[${KICK}] === 0`);
  await crete(KICK);
  expect(await crete(KICK)).toBeLessThan(-60);
  await f.annuler();

  // L'énergie de la scène, tout en bas : les frappes les moins lourdes se taisent. Elle s'annule.
  expect(await crete(HAT)).toBeGreaterThan(-60);
  await f.touche('Home', {}, `${SCENES} [data-energie="0"] [role=slider]`);
  expect(valeurDe(await tout(), auMorceau('scene.energie', 0))).toBe(-50);
  await crete(HAT);
  expect(await crete(HAT)).toBeLessThan(-60);
  await f.annuler();

  // La main fait pareil, sans rien écrire ; un double-clic la rend.
  const avant = await tout();
  const main = `${LIVE} [data-energie-de-la-main]`;
  await f.touche('Home', {}, main);
  await crete(HAT);
  expect(await crete(HAT)).toBeLessThan(-60);
  await page(`document.querySelector(${s(main)}).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`);
  expect(await page(`document.querySelector(${s(main)}).ariaValueNow`)).toBe('0');

  // La Ride, coupée, roule tant qu'on la tient ; glisser serre ; la fenêtre perdue la lâche.
  expect(await crete(RIDE)).toBeLessThan(-60);
  const ride = `${LIVE} [data-rouler="${RIDE}"]`;
  await dire(ride, 'pointerdown');
  await dire(ride, 'pointermove', 80);
  await f.attendre('1/32', `document.querySelector(${s(ride)}).innerText.includes('1/32')`);
  expect(await crete(RIDE)).toBeGreaterThan(-60);
  await page(`window.dispatchEvent(new Event('blur'))`);
  const rien = `document.querySelectorAll('${LIVE} [aria-pressed=true]').length === 0`;
  await f.attendre('plus rien ne roule', rien);
  // Sa queue est longue ; si elle roulait encore, elle ne s'éteindrait jamais.
  await f.attendre(
    'la Ride éteinte',
    `((l) => l.length === 15 && l.every((m) => m.futs[${RIDE}] < -60))(window.recus.filter((m) => m.type === 'niveaux').slice(-15))`,
    20_000,
  );

  // Fill tenu, puis le mode changé : lâché. Rien de tout cela n'est au projet.
  await dire(`${LIVE} [data-fill]`, 'pointerdown');
  await f.attendre('Fill tenu', `document.querySelector('${LIVE} [data-fill]').ariaPressed === 'true'`);
  await f.mode('compo');
  await f.mode('live');
  await f.attendre('Fill lâché', rien);
  expect((await tout()).pistes).toEqual(avant.pistes);
  await f.arreter();

  for (const [l, h] of [[1180, 760], PORTABLE, MOYEN, GRAND] as const) {
    await f.aLaTaille(l, h);
    await f.releves(2);
    expect(await page(COUPES), `${l} × ${h}`).toEqual([]);
    if (l === 1180) await f.photo('live-1180');
  }
  await f.photo('live-2560');

  // Et l'écran d'avant, de chaque côté.
  await page(`[...document.querySelectorAll('[data-lequel] [role=radio]')][0].click()`);
  await f.attendre('« Song »', `document.querySelector('section[data-zone="live"]') !== null`);
  await f.toucher(T.pistes);
  await f.attendre('« Tracks »', `document.querySelector('section[data-zone="scenes"]') !== null`);
  await f.sansReproche();
});
