// L'écran d'un kit devant le vrai moteur (mac/PLAN-BATTERIE.md, S300 et S310), en un seul essai court : ses huit lignes
// prennent la place de la grille quand la piste choisie est un kit, et la rendent ; toucher un fût, une touche du Mac le
// choisissent ; une frappe se pose, s'entend, s'annule ; la boucle d'un fût se tire sans rien changer à ce qu'on entend ; le
// niveau se règle. Deux photos, à regarder : mac/build/essais-app/parcours-futs-lignes-<pid>/.
import { afterEach, expect, it } from 'vitest';

import { COMPOSER } from '../../src/interface/textes/composer';
import { FUTS_LIGNES as T } from '../../src/interface/textes/futs-lignes';
import { valeurDe } from '../../src/modele';
import type { IdReglage } from '../../src/gen/registre';
import { GRAND, ouvrirFuts } from './futs';
import { BATTERIE, MELODIE, s, toutFermer } from './parcours';

afterEach(toutFermer);

it('huit lignes : choisir, poser, boucler, régler, et revenir à une mélodie', async () => {
  const f = await ouvrirFuts('futs-lignes');
  const pad = (fut: string, pas: number): string => `[data-piece=lignes] [aria-label=${s(COMPOSER.case(fut, pas))}]`;
  const lu = async (id: IdReglage, rang: number): Promise<number> =>
    valeurDe((await f.enregistrer()).projet, { tranche: BATTERIE, rang, id });

  // Le kit a sa zone, une mélodie la sienne.
  expect(Object.keys((await f.ou()).zones)[0]).toBe('futs');
  await f.choisirLaPiste(MELODIE);
  expect(Object.keys((await f.ou()).zones).slice(0, 2)).toEqual(['grille', 'son']);
  await f.choisirLaPiste(BATTERIE);

  // Un fût se choisit d'un clic sur son pad ; à l'arrêt, il s'entend.
  await f.oublier();
  await f.souris('[data-fut="1"] .pad-du-fut');
  expect(await f.fut()).toBe(1);
  await f.attendre('la caisse', `window.releves.some((r) => r.c[${BATTERIE}] > -60)`);

  // Une frappe se pose où l'on clique, et son fût devient celui qu'on règle ; ⌘Z la retire.
  await f.souris(pad('Clap', 3));
  expect(await f.fut()).toBe(4);
  expect(await lu('frappe.actif', 4 * 64 + 2)).toBe(1);
  await f.annuler();
  expect(await lu('frappe.actif', 4 * 64 + 2)).toBe(0);

  // La boucle de Perc, tirée d'un temps : seize pas, et les quatre gagnés redisent les quatre premiers.
  const unPas = await f.app.page<number>(
    `((a, b) => b.x - a.x)(...[${s(pad('Kick', 13))}, ${s(pad('Kick', 14))}].map((q) => document.querySelector(q).getBoundingClientRect()))`,
  );
  await f.souris('[data-boucle="6"]', [4 * unPas - 4, 0]);
  expect(await lu('fut_jeu.longueur', 6)).toBe(16);
  expect(await lu('frappe.actif', 6 * 64 + 14)).toBe(1);
  await f.annuler();
  expect(await lu('fut_jeu.longueur', 6)).toBe(12);

  // Le niveau, au clavier ; en lecture, la colonne qui joue se montre et les niveaux bougent.
  const avant = await lu('fut_couleur.volume', 0);
  await f.touche('ArrowLeft', {}, `[data-niveau="0"] [aria-label=${s(T.niveau('Kick'))}]`);
  expect(await lu('fut_couleur.volume', 0)).toBeLessThan(avant);
  await f.lire();
  await f.sonne(BATTERIE);
  await f.attendre('la colonne qui joue', `document.querySelector('[data-piece=lignes] .lecture') !== null`);
  await f.attendre(
    'le niveau du kick',
    `/scaleX\\(0?\\.[1-9]|scaleX\\(1\\)/.test(document.querySelector('[data-niveau="0"] .joue span').style.transform)`,
  );
  await f.photo('futs-1440');
  await f.aLaTaille(...GRAND);
  await f.photo('futs-2560');
  await f.arreter();
  await f.sansReproche();
});
