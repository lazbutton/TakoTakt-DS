// « Shape » (S320) devant le vrai moteur : la frappe en grand, une poignée tirée puis annulée, une carte, le retour aux
// lignes. Au passage, les autres voies de la loupe se photographient (S311).
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/futs-forme --maxWorkers=1
import { afterEach, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { BATTERIE, valeurParmi } from '../../src/modele';
import { GRAND, ouvrirFuts, type Futs } from './futs';
import { s, toutFermer } from './parcours';

afterEach(toutFermer);

const image = (c: Futs): Promise<unknown> => c.app.page('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
async function trait(c: Futs, selecteur: string, dx: number, dy: number): Promise<void> {
  const [x, y] = await c.app.page<[number, number]>(
    `((r) => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector(${s(selecteur)}).getBoundingClientRect())`,
  );
  const souris = (type: string, a: number, b: number, buttons: number): Promise<unknown> =>
    c.app.demander({
      faire: 'commande',
      nom: 'Input.dispatchMouseEvent',
      parametres: { type, x: a, y: b, button: 'left', buttons, clickCount: 1 },
    });
  await souris('mousePressed', x, y, 1);
  await souris('mouseMoved', x + dx / 2, y + dy / 2, 1);
  await souris('mouseMoved', x + dx, y + dy, 1);
  await souris('mouseReleased', x + dx, y + dy, 0);
  await image(c);
}

it('tirer la longueur, l’annuler, une carte, et revenir', async () => {
  const c = await ouvrirFuts('futs-forme');
  const kick = async (nom: string, id: IdReglage): Promise<number> =>
    valeurParmi((await c.enregistrer(nom)).projet.pistes[BATTERIE]?.futs[0]?.reglages ?? {}, reglage(id));
  // Les coups d'un charley, puis la note d'un tom, à la loupe.
  for (const [f, voie] of [
    [2, 'coups'],
    [5, 'note'],
    [0, 'force'],
  ] as const) {
    // prettier-ignore
    await trait(c, `[data-fut="${f}"] .choisir, [data-fut="${f}"]`, 0, 0);
    await c.attendre(`le fût ${f}`, `document.querySelector('[data-loupe]').dataset.loupe === '${f}'`);
    await c.cliquer(`[data-voie="${voie}"]`);
    await c.app.page('new Promise((ok) => setTimeout(ok, 250))');
    if (f > 0) await c.photo(`voie-${voie}`);
  }

  await c.cliquer('[data-aide="futs-loupe-forme"]');
  await c.attendre('la forme', `document.querySelector('[data-forme="0"] [data-poignee="longueur"]') !== null`);
  await c.attendre('la longueur dite', `/ms/.test(document.querySelector('[data-poignee="longueur"]').ariaValueText)`);
  await c.releves(3);
  await c.photo('forme-1440');

  const avant = await kick('avant', 'fut_corps.declin');
  await trait(c, '[data-poignee="longueur"]', 60, 0);
  expect(await kick('tiree', 'fut_corps.declin')).toBeGreaterThan(avant * 1.1);
  await c.annuler();
  expect(await kick('annulee', 'fut_corps.declin')).toBe(avant);
  // Au clavier : la note monte d'un demi-ton.
  const note = await kick('note', 'fut_corps.accord');
  await c.touche('ArrowUp', {}, '[data-poignee="note"]');
  expect((await kick('montee', 'fut_corps.accord')) / note).toBeCloseTo(2 ** (1 / 12), 1);
  await c.app.page(`document.querySelectorAll('[data-couche="corps"] [role=radio]')[2].click()`);
  expect(await kick('carre', 'fut_corps.onde')).toBe(2);

  // Le bruit au bout à droite, près de la note : les étiquettes, telles que la page les écrit, ne se recouvrent pas.
  await trait(c, '[data-poignee="bruit"]', 420, 40);
  await c.photo('forme-bruit');
  const recouvrent = await c.app.page<string[]>(`(() => {
    const l = [...document.querySelectorAll('[data-poignee] .mot')].map((e) => ({ t: e.innerText, r: e.getBoundingClientRect() }));
    return l.flatMap((a, i) => l.slice(0, i).filter((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom).map((b) => a.t + ' / ' + b.t));
  })()`);
  expect(recouvrent).toEqual([]);

  await c.aLaTaille(...GRAND);
  await c.releves(3);
  await c.photo('forme-2560');
  await c.touche('Escape');
  await c.attendre(
    'les lignes',
    `document.querySelector('[data-forme]') === null && document.querySelector('[data-loupe]') !== null`,
  );
  await c.sansReproche();
});
