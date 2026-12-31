// Le parcours entier d'un kit (mac/PLAN-BATTERIE.md, S340), à la vraie souris et devant le vrai moteur : d'un morceau
// vide à un fill, en passant par la carte des sons, la loupe, une boucle, les kits, Shape, le mixage et le Live. Il juge
// ce qui reste écrit à la fin, et photographie chaque étape : mac/build/essais-app/futs-parcours-<pid>/.
import { afterEach, expect, it } from 'vitest';

import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FUTS } from '../../src/interface/textes/futs';
import { FUTS_ENERGIE } from '../../src/interface/textes/futs-energie';
import { FUTS_MIXAGE } from '../../src/interface/textes/futs-mixage';
import { sonDuFut, sonsDuFut, valeurDe, type Projet } from '../../src/modele';
import type { IdReglage } from '../../src/gen/registre';
import { entreLesSons, GRAND, ouvrirFuts, PORTABLE } from './futs';
import { BATTERIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

const [KICK, HAT, CLAP, PERC] = [0, 2, 4, 6];
const KITS = sonsDuFut(0).flatMap((x) => (x.sorte === 'kit' ? [x.de] : []));

it('du morceau vide au fill, à la souris', async () => {
  const f = await ouvrirFuts('futs-parcours', PORTABLE, { projet: null });
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const tout = async (): Promise<Projet> => (await f.enregistrer()).projet;
  const pas = (fut: number, n: number): string =>
    `[data-piece=lignes] [aria-label=${s(COMPOSER.case(FUTS.nom(fut), n))}]`;
  const pad = (fut: number): Promise<void> => f.souris(`[data-fut="${fut}"] .pad-du-fut`);
  const choix = (groupe: string, nom: string): Promise<unknown> =>
    page(
      `[...document.querySelectorAll('[role=radiogroup][aria-label=${s(groupe)}] [role=radio]')].find((b) => b.innerText.trim() === ${s(nom)}).click(), undefined`,
    );
  const boite = (q: string): Promise<{ x: number; y: number; l: number; h: number }> =>
    page(
      `(({ x, y, width: l, height: h }) => ({ x, y, l, h }))(document.querySelector(${s(q)}).getBoundingClientRect())`,
    );
  const trait = async (...points: readonly (readonly [number, number])[]): Promise<void> => {
    const dire = (type: string, [x, y]: readonly [number, number], buttons: number): Promise<unknown> =>
      f.app.demander({
        faire: 'commande',
        nom: 'Input.dispatchMouseEvent',
        parametres: { type, x, y, button: 'left', buttons, clickCount: 1 },
      });
    const [de] = points;
    if (de === undefined) return;
    await dire('mousePressed', de, 1);
    for (const p of points.slice(1)) await dire('mouseMoved', p, 1);
    await dire('mouseReleased', points.at(-1) ?? de, 0);
    await f.releves(2);
  };

  // Un rythme, posé case par case ; puis il joue jusqu'à la fin du parcours.
  for (const [fut, ou] of [
    [KICK, [1, 5, 9, 13]],
    [HAT, [2, 4, 6, 8, 10, 12, 14, 16]],
    [CLAP, [5, 13]],
    [PERC, [1, 4, 7]],
  ] as const)
    for (const n of ou) await f.souris(pas(fut, n));
  await f.photo('1-rythme');
  await f.lire();
  await f.sonne(BATTERIE);

  // La carte du Kick, glissée pendant que ça joue.
  await pad(KICK);
  const c = await boite('[data-carte-du-fut]');
  const [fx, fy] = entreLesSons(KICK, c.l, c.h, [0.7, 0.6]);
  await trait(
    [c.x + 0.5 * c.l, c.y + 0.3 * c.h],
    [c.x + ((0.5 + fx) / 2) * c.l, c.y + ((0.3 + fy) / 2) * c.h],
    [c.x + fx * c.l, c.y + fy * c.h],
  );
  await f.photo('2-carte');

  // La loupe du charley : un crescendo d'un trait, parti d'une case vide, puis un roulement sur la dernière.
  await pad(HAT);
  const o = await boite('[data-aide="futs-loupe-onde"]');
  const bas = o.y + (o.h - 14) / 2 + 1;
  await trait([o.x + 8, bas - 12], [o.x + o.l / 2, bas - 30], [o.x + o.l - 6, bas - 60]);
  await f.photo('3-force');
  await f.cliquer('[data-voie="coups"]');
  await trait([o.x + (15.5 / 16) * o.l, bas - 10], [o.x + (15.5 / 16) * o.l, bas - 50]);

  // La boucle de Perc, tirée à douze pas.
  await pad(PERC);
  const [p, fin] = [await boite('[data-boucle="6"]'), await boite(pas(PERC, 13))];
  await trait([p.x + p.l / 2, p.y + p.h / 2], [fin.x + 40, p.y + p.h / 2], [fin.x - 2, p.y + p.h / 2]);
  await f.photo('4-boucle');

  // Un fût du deuxième kit, un autre du quatrième.
  await f.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await f.souris(`[data-piece="kits"] [data-case="1 ${CLAP}"]`);
  await f.souris(`[data-piece="kits"] [data-case="3 ${PERC}"]`);
  await f.photo('5-kits');
  await f.touche('Escape');

  // Energy, un fill toutes les quatre mesures, et les quatre mesures d'un coup sur un portable.
  await f.souris('[data-aide="futs-energie"] .rail, .energie .rail', [40, 0]);
  await choix(FUTS_ENERGIE.tousLesDit, '4');
  await choix(COMPO_GRILLE.voir, '4');
  await f.attendre('quatre mesures', `document.querySelectorAll('[data-ligne-du-fut="0"] .pad').length === 64`);
  await f.attendre('le fill', `document.querySelectorAll('[data-piece=lignes] [data-genre=fill]').length > 4`, 15_000);
  await f.photo('6-fill');
  await f.aLaTaille(...GRAND);
  await f.releves(20);
  await f.photo('7-fill-2560');
  await choix(COMPO_GRILLE.voir, '1');
  await choix(FUTS_MIXAGE.quoi, FUTS_MIXAGE.futs);
  await f.releves(20);
  await f.photo('8-mixage-2560');
  await f.aLaTaille(...PORTABLE);

  // Shape, puis le Live des fûts.
  await pad(KICK);
  await f.cliquer('[data-aide="futs-loupe-forme"]');
  await f.releves(20);
  await f.photo('9-shape');
  await f.touche('Escape');
  await f.mode('live');
  await f.cliquer('section[data-zone="scenes"] [data-aide="futs-live-ouvrir"]');
  await f.photo('10-live');
  await f.mode('compo');
  await f.sonne(BATTERIE);
  await f.arreter();

  // Ce qui reste écrit.
  const fait = await tout();
  const lu = (id: IdReglage, rang: number): number => valeurDe(fait, { tranche: BATTERIE, rang, id });
  const joues = (fut: number): number[] =>
    Array.from({ length: 16 }, (_, k) => k + 1).filter((k) => lu('frappe.actif', fut * 64 + k - 1) === 1);
  expect([KICK, HAT, CLAP, PERC].map(joues)).toEqual([
    [1, 5, 9, 13],
    [2, 4, 6, 8, 10, 12, 14, 16],
    [5, 13],
    [1, 4, 7],
  ]);
  const forces = joues(HAT).map((k) => lu('frappe.velocite', HAT * 64 + k - 1));
  expect(forces, 'un crescendo').toEqual([...forces].sort((a, b) => a - b));
  expect(new Set(forces).size, 'une rampe, pas deux marches').toBeGreaterThan(4);
  expect(lu('frappe.roulement', HAT * 64 + 15)).toBeGreaterThan(1);
  expect(lu('fut_jeu.longueur', PERC)).toBe(12);
  expect(sonDuFut(fait, BATTERIE, KICK).sorte).toBe('mele');
  expect(sonDuFut(fait, BATTERIE, CLAP).de).toBe(KITS[1]);
  expect(sonDuFut(fait, BATTERIE, PERC).de).toBe(KITS[3]);
  expect(lu('motif.energie', 0)).toBeGreaterThan(10);
  expect(lu('motif.relance', 0)).toBe(1);
  await f.sansReproche();
});
