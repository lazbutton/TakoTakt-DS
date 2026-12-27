// La loupe d'un kit (S311) devant le vrai moteur : l'onde qu'on voit vient de lui ; un trait règle les frappes qu'il
// traverse et n'en crée aucune ; une annulation par geste.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/futs-loupe --maxWorkers=1
import { afterEach, expect, it } from 'vitest';

import { BATTERIE, valeurParmi, type Pas } from '../../src/modele';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { FUTS_LOUPE as T } from '../../src/interface/textes/futs-loupe';
import { GRAND, ouvrirFuts, type Futs } from './futs';
import { s, toutFermer } from './parcours';

afterEach(toutFermer);

const SURFACE = '[data-aide="futs-loupe-onde"]';
const QUEUE = '[data-aide="futs-loupe-queue"]';
const v = (p: Pas | undefined, id: IdReglage): number => valeurParmi(p?.reglages ?? {}, reglage(id));

interface Boite {
  x: number;
  y: number;
  l: number;
  h: number;
}
const boite = (c: Futs, selecteur: string): Promise<Boite> =>
  c.app.page(
    `(({ x, y, width: l, height: h }) => ({ x, y, l, h }))(document.querySelector(${s(selecteur)}).getBoundingClientRect())`,
  );
/** Un trait de la souris, d'un point au suivant. */
async function trait(c: Futs, points: readonly (readonly [number, number])[]): Promise<void> {
  const souris = (type: string, [x, y]: readonly [number, number], buttons: number): Promise<unknown> =>
    c.app.demander({
      faire: 'commande',
      nom: 'Input.dispatchMouseEvent',
      parametres: { type, x, y, button: 'left', buttons, clickCount: 1 },
    });
  const [de] = points;
  if (de === undefined) return;
  await souris('mousePressed', de, 1);
  for (const p of points.slice(1)) await souris('mouseMoved', p, 1);
  await souris('mouseReleased', points.at(-1) ?? de, 0);
  await image(c);
}
const image = (c: Futs): Promise<unknown> => c.app.page('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
/** Combien de points de la toile ont la teinte pleine du fût, sous le nombre et hors des barres. */
const ENCRE = `(() => {
  const t = document.querySelector('${SURFACE} canvas');
  const c = getComputedStyle(t).color.match(/\\d+/g).map(Number);
  const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (c.every((v, k) => Math.abs(d[i + k] - v) < 12)) n++;
  return n;
})()`;

it('tirer, balayer, tenir, annuler ; et l’onde du vrai moteur', async () => {
  const c = await ouvrirFuts('futs-loupe');
  await c.attendre('la loupe', `document.querySelector(${s(SURFACE)}) !== null`);
  const frappes = async (nom: string, f = 0): Promise<readonly Pas[]> =>
    (await c.enregistrer(nom)).projet.pistes[BATTERIE]?.futs[f]?.frappes ?? [];
  const actives = (l: readonly Pas[]): number[] => l.flatMap((p, i) => (v(p, 'frappe.actif') === 1 ? [i] : []));

  // L'onde arrive du moteur, et se dessine sans qu'on touche à rien.
  await c.attendre('l’onde', `${ENCRE} > 2000`);
  await c.attendre('la poignée', `document.querySelector(${s(QUEUE)}) !== null`);
  await c.photo('loupe-1440');

  const avant = await frappes('avant');
  const kicks = actives(avant);
  const b = await boite(c, SURFACE);
  const bas = b.y + (b.h - 14) / 2 + 1;
  // Balayer toute la mesure à mi-force : les kicks changent ensemble, rien ne se pose.
  await trait(c, [[b.x + 8, bas - 40], [b.x + b.l / 2, bas - 28], [b.x + b.l - 6, bas - 28]]); // prettier-ignore
  const balaye = await frappes('balaye');
  expect(actives(balaye)).toEqual(kicks);
  const forces = kicks.filter((i) => i < 16).map((i) => v(balaye[i], 'frappe.velocite'));
  // La main descend jusqu'au milieu, puis reste : les forces aussi.
  expect(forces.every((x) => x > 60 && x < 125) && forces.at(-1) === forces.at(-2), forces.join(' ')).toBe(true);
  // Une annulation pour tout le trait.
  await c.annuler();
  expect(await frappes('annule')).toEqual(avant);

  // Un clic dans le vide en pose une ; tirée jusqu'à rien, elle s'en va.
  const pas = b.l / 16;
  const vide = b.x + 1.5 * pas;
  await trait(c, [[vide, bas - 30]]);
  expect(actives(await frappes('pose'))).toEqual([...kicks, 1].sort((x, y) => x - y));
  await trait(c, [[vide, bas - 30], [vide, bas - 10], [vide, bas]]); // prettier-ignore
  expect(actives(await frappes('retire'))).toEqual(kicks);

  const avantDeCote = await frappes('avant-de-cote');
  // Parti de côté d'une case vide, on balaie : rien ne se crée, et rien n'est à annuler. Vers le haut, la frappe reste.
  await trait(c, [[vide, bas - 30], [vide + 12, bas - 30], [vide + 1.2 * pas, bas - 30]]); // prettier-ignore
  expect(await frappes('de-cote')).toEqual(avantDeCote);
  await trait(c, [[vide, bas - 20], [vide, bas - 32], [vide, bas - 44]]); // prettier-ignore
  expect(actives(await frappes('vers-le-haut'))).toContain(1);
  await c.annuler();
  // Un trait rapide, deux points seulement : un crescendo, pas des marches.
  await trait(c, [[b.x + 4, bas - 12], [b.x + b.l - 4, bas - 52]]); // prettier-ignore
  const monte = (await frappes('crescendo')).filter((p, i) => i < 16 && v(p, 'frappe.actif') === 1);
  const montee = monte.map((p) => v(p, 'frappe.velocite'));
  expect(montee.length).toBeGreaterThanOrEqual(4);
  expect(
    montee.every((x, i) => i === 0 || x > (montee[i - 1] ?? 0) + 8),
    montee.join(' '),
  ).toBe(true);
  await c.annuler();

  // Un clic sur une frappe la tient ; au clavier, sa valeur change et se dit.
  await trait(c, [[b.x + 0.4 * pas, bas - 30]]);
  const dit = `document.querySelector(${s(SURFACE)}).getAttribute('aria-valuetext')`;
  await c.attendre('la frappe tenue', `${dit} === ${s(T.frappe('1.1.1', String(v(avant[0], 'frappe.velocite'))))}`);
  await c.touche('ArrowDown', {}, SURFACE);
  expect(v((await frappes('clavier'))[0], 'frappe.velocite')).toBe(v(avant[0], 'frappe.velocite') - 5);

  // La poignée mène Decay.
  const q = await boite(c, QUEUE);
  await trait(c, [[q.x + 12, q.y + 17], [q.x - 20, q.y + 17]]); // prettier-ignore
  const { projet } = await c.enregistrer('decay');
  expect(valeurParmi(projet.pistes[BATTERIE]?.futs[0]?.reglages ?? {}, reglage('fut_huit.declin'))).toBeLessThan(1);

  await c.aLaTaille(...GRAND);
  await image(c);
  await c.photo('loupe-2560');
  await c.sansReproche();
});
