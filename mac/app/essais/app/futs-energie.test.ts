// Energy et Fill devant le vrai moteur (mac/PLAN-BATTERIE.md, S321), en un seul essai court : la réglette tait des frappes
// ou en ajoute, à l'écran comme à l'oreille, sans rien écrire ; « Write it » les écrit, d'une annulation ; « Fill » se tient
// et se lâche quoi qu'il arrive ; un fill qui vient seul se montre dès le début de sa mesure. Que l'écran et le moteur
// disent la même chose frappe par frappe se juge sans l'app, sur les vecteurs (unitaires/futs-jeu.test.ts). Deux photos, à
// regarder : mac/build/essais-app/parcours-futs-energie-<pid>/.
import { afterEach, expect, it } from 'vitest';

import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { FUTS_ENERGIE as T } from '../../src/interface/textes/futs-energie';
import { valeurDe } from '../../src/modele';
import type { IdReglage } from '../../src/gen/registre';
import { GRAND, ouvrirFuts } from './futs';
import { BATTERIE, toutFermer } from './parcours';

afterEach(toutFermer);

it('Energy allège et charge, « Write it » écrit, « Fill » se tient', async () => {
  const f = await ouvrirFuts('futs-energie');
  const lu = async (id: IdReglage): Promise<number> =>
    valeurDe((await f.enregistrer()).projet, { tranche: BATTERIE, rang: 0, id });
  const compte = (genre: string, ligne = ''): Promise<number> =>
    f.app.page<number>(`document.querySelectorAll('${ligne} [data-piece=lignes] [data-genre=${genre}]').length`);
  /** Ce que montrent les lignes : par case, si elle joue et en combien de coups. */
  const montre = (): Promise<string> =>
    f.app.page<string>(
      `[...document.querySelectorAll('[data-piece=lignes] [data-genre]')].map((e) => ['vide', 'retire'].includes(e.dataset.genre) ? '-' : String(e.querySelectorAll('i').length || 1)).join('')`,
    );
  const rail = '[data-aide="futs-energie"] .rail';

  // Tout à gauche : il ne reste que les frappes les plus lourdes, et le charley ne s'entend plus. Rien ne s'écrit.
  const ecrites = (await compte('ecrit')) + (await compte('retire'));
  await f.souris(rail, [-70, 0]);
  expect(await lu('motif.energie')).toBe(-50);
  expect(await compte('retire')).toBeGreaterThan(10);
  await f.lire();
  await f.sonne(BATTERIE);
  await f.oublier();
  await f.attendre('deux secondes de niveaux', `window.recus.filter((m) => m.type === 'niveaux').length > 60`);
  const cretes = await f.app.page<number[]>(
    `[0, 2].map((k) => Math.max(...window.recus.filter((m) => m.type === 'niveaux').slice(20).map((m) => m.futs[k])))`,
  );
  expect(cretes[0]).toBeGreaterThan(-40);
  expect(cretes[1]).toBeLessThan(-60);
  await f.arreter();

  // Tout à droite : des fantômes et des roulements ; « Write it » les écrit, et les lignes montrent la même chose.
  await f.souris(rail, [140, 0]);
  expect(await lu('motif.energie')).toBe(50);
  expect(await compte('ajoute')).toBeGreaterThan(5);
  await f.photo('energie-1440');
  const avant = await montre();
  await f.cliquer('[data-aide="futs-ecrire"]');
  expect(await lu('motif.energie')).toBe(0);
  expect(await montre()).toBe(avant);
  expect(await compte('ajoute')).toBe(0);
  await f.annuler();
  expect(await lu('motif.energie')).toBe(50);
  // Un double-clic la ramène au milieu.
  await f.app.page(
    `document.querySelector('${rail}').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), undefined`,
  );
  expect(await lu('motif.energie')).toBe(0);
  expect((await compte('ecrit')) + (await compte('retire'))).toBe(ecrites);

  // « Fill » tenu au clavier, puis perdu : la fenêtre n'a plus la main.
  const bouton = '[data-aide="futs-fill"]';
  const appuyer = (type: string): Promise<unknown> =>
    f.app.page(
      `document.querySelector('${bouton}').dispatchEvent(new KeyboardEvent('${type}', { key: 'Enter', bubbles: true })), undefined`,
    );
  await appuyer('keydown');
  await f.attendre('le fill se montre', `document.querySelectorAll('[data-genre=fill]').length > 8`);
  await f.app.page(`window.dispatchEvent(new Event('blur')), undefined`);
  await f.attendre('lâché', `document.querySelectorAll('[data-genre=fill]').length === 0`);

  // Toutes les quatre mesures, il vient seul : il se montre dans la quatrième, qui joue.
  await f.app.page(
    `[...document.querySelectorAll('[aria-label="${T.tousLesDit}"] button')].find((b) => b.innerText.trim() === '4').click(), undefined`,
  );
  expect(await lu('motif.relance')).toBe(1);
  await f.aLaTaille(...GRAND);
  await f.app.page(
    `[...document.querySelectorAll('[aria-label="${COMPO_GRILLE.voir}"] button')].at(-1).click(), undefined`,
  );
  await f.lire();
  await f.attendre('le fill qui vient', `document.querySelectorAll('[data-genre=fill]').length > 8`, 15_000);
  await f.photo('fill-2560');
  await f.arreter();
  await f.attendre('plus de fill', `document.querySelectorAll('[data-genre=fill]').length === 0`);
  await f.sansReproche();
});
