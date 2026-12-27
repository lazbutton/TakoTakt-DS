// Le mixage des fûts devant le vrai moteur (mac/PLAN-BATTERIE.md, S324), en un seul essai court : « Drums » montre une
// tranche par fût dans le tiroir ; toucher une tranche choisit son fût, son fader et Glue se règlent et s'annulent, M le
// coupe ; une autre piste ramène ses tranches, revenir au kit les siennes ; la bande d'une grande fenêtre montre la même.
import { afterEach, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { FUTS_LIGNES as L } from '../../src/interface/textes/futs-lignes';
import { FUTS_MIXAGE as T } from '../../src/interface/textes/futs-mixage';
import { colleDuKit, valeurDe } from '../../src/modele';
import { GRAND, ouvrirFuts } from './futs';
import { BATTERIE, MELODIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

it('une tranche par fût, dans le tiroir et dans la bande', async () => {
  const f = await ouvrirFuts('futs-mixage');
  const projet = async () => (await f.enregistrer()).projet;
  const lu = async (id: IdReglage, rang: number): Promise<number> =>
    valeurDe(await projet(), { tranche: BATTERIE, rang, id });
  const rangee = `document.querySelector('[data-mixage=futs]')`;

  await f.tiroir('mixage');
  expect(await f.app.page(`${rangee} === null`)).toBe(true);
  await f.app.page(
    `[...document.querySelectorAll('[role=radiogroup][aria-label=${s(T.quoi)}] [role=radio]')].at(-1).click()`,
  );
  await f.attendre('huit tranches', `${rangee}?.querySelectorAll('[data-tranche-du-fut]').length === 8`);

  await f.souris('[data-tranche-du-fut="3"] .nom');
  expect(await f.fut()).toBe(3);

  const avant = await lu('fut_couleur.volume', 3);
  await f.touche('ArrowDown', {}, `[data-tranche-du-fut="3"] [aria-label=${s(L.niveau('Open'))}]`);
  expect(await lu('fut_couleur.volume', 3)).toBeLessThan(avant);
  await f.annuler();
  expect(await lu('fut_couleur.volume', 3)).toBe(avant);

  await f.touche('PageUp', {}, `[data-mixage-du-kit] [aria-label=${s(T.colle)}]`);
  expect(colleDuKit(await projet(), BATTERIE)).toBeGreaterThan(0);
  await f.annuler();
  expect(colleDuKit(await projet(), BATTERIE)).toBe(0);

  await f.app.page(`${rangee}.querySelector('[aria-label=${s(L.couper('Kick'))}]').click()`);
  expect(await lu('fut_jeu.muet', 0)).toBe(1);
  // Les huit ondes viennent du moteur, et se dessinent.
  await f.attendre(
    'les huit ondes',
    `[...document.querySelectorAll('[data-mixage=futs] canvas')].filter((c) => c.width > 0 &&
      c.getContext('2d').getImageData(0, 0, c.width, Math.floor(c.height / 3)).data.some((x) => x > 0)).length === 8`,
  );
  await f.photo('mixage-1440');

  await f.tiroir(null);
  await f.aLaTaille(...GRAND);
  await f.attendre('les fûts dans la bande', `${rangee}?.closest('[data-zone=pistes]') !== null`);
  await f.photo('mixage-2560');
  // « Tracks » rend les pistes ; une mélodie n'a pas de fûts, et le kit retrouve les siens.
  await f.app.page(`document.querySelector('[role=radiogroup][aria-label=${s(T.quoi)}] [role=radio]').click()`);
  await f.attendre('les pistes', `${rangee} === null`);
  await f.choisirLaPiste(MELODIE);
  expect(await f.app.page(`document.querySelector('[aria-label=${s(T.quoi)}]') === null`)).toBe(true);
  await f.sansReproche();
});
