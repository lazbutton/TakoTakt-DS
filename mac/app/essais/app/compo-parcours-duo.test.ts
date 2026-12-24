// Un morceau fait aux contrôleurs seuls, sur le 27 pouces (S114) : d'un projet neuf, l'APC mini et le MiniLab 3 (deux
// faux appareils devant le vrai moteur) écrivent une batterie et une basse, créent une piste, la jouent, la gardent, la
// mixent, la coupent en Live. Rien n'est touché à l'écran, sauf pour enregistrer. Chaque geste, un par un, et ce qu'en
// disent les lumières : compo-duo.test.ts.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { auMorceau, sorteDe, valeurDe } from '../../src/modele';
import { apc, minilab } from '../unitaires/duo';
import { avecShift, lampeADroite, lampeDeLaPlace, pad, place, tenant } from '../unitaires/duo-compo';
import { GRAND, HORS_D_ATTEINTE, lireWav } from './compo';
import { ecrit, ouvrirCompoDuo, regle_ } from './compo-duo';
import { MOTEUR } from './lancer';
import { BASSE, BATTERIE, enTrames, s, toutFermer } from './parcours';

afterEach(toutFermer);

/** La première tranche libre d'un instrument. */
const SIXIEME = 8;

it('d’un projet neuf au morceau : écrire, créer une piste, la jouer, la garder, la mixer, la couper en Live', async () => {
  const d = await ouvrirCompoDuo('parcours', GRAND, { projet: null });
  const choisie = (n: number): Promise<void> =>
    d.jusqua(`la place ${n} choisie`, () => d.lampes().apc.get(lampeDeLaPlace(n))?.[1] === 1);
  d.jouer(...tenant('STOP ALL'));
  await d.attendre('la lecture', 'window.ici?.lecture === 1');

  // La batterie : le kick sur les temps d'une moitié de mesure, une caisse.
  d.jouer(...place(5));
  await choisie(5);
  await d.tait(BATTERIE);
  for (const [r, c] of [
    [0, 0],
    [0, 4],
    [1, 4],
  ] as const)
    await d.geste(pad(r, c), `la frappe ${r}, ${c}`, ecrit(BATTERIE));
  await d.entendre(BATTERIE, true);

  // La basse : deux pas.
  d.jouer(...place(2));
  await choisie(2);
  await d.tait(BASSE);
  for (const c of [0, 3]) await d.geste(pad(5, c), `le pas ${c}`, ecrit(BASSE));
  await d.entendre(BASSE, true);

  // Une place libre : la feuille ; l'appui de la molette crée la piste montrée. On la joue, ● la garde.
  d.jouer(...place(6));
  await d.attendre('la feuille', `document.querySelector('.nouvelle-piste') !== null`);
  const sorte = await d.app.page<string>(`document.querySelector('.nouvelle-piste .montree').dataset.sorte`);
  await d.photo('nouvelle-piste');
  d.jouer(minilab.pousser(), minilab.pousser(false));
  await choisie(6);
  await d.entendre(SIXIEME, false);
  d.jouer(minilab.touche(67, 100));
  await d.attendre('elle s’entend', `window.toutes.slice(-5).some((l) => l[${SIXIEME}] > -60)`);
  d.jouer(minilab.touche(67, 0));
  await d.jusqua('de quoi garder', () => d.lampes().apc.has(lampeADroite('REC ARM')));
  await d.geste(tenant('REC ARM'), 'gardé', ecrit(SIXIEME));
  await d.entendre(SIXIEME, true);
  expect(await d.app.page(HORS_D_ATTEINTE)).toEqual([]);
  await d.photo('compo');

  // Son fader : pris au passage, il descend, puis remonte à mi-course.
  await d.geste([127, 90, 40, 0].map((v) => apc.fader(5, v)), 'son volume', regle_('tranche.volume', SIXIEME)); // prettier-ignore
  await d.entendre(SIXIEME, false);
  await d.geste([40, 70, 90].map((v) => apc.fader(5, v)), 'il remonte', regle_('tranche.volume', SIXIEME)); // prettier-ignore
  await d.entendre(SIXIEME, true);

  // Live, du MiniLab : la matrice est sur les pads, une place se coupe d'un doigt.
  d.jouer(...tenant('STOP ALL'));
  await d.attendre('l’arrêt', 'window.ici?.lecture === 0');
  d.jouer(minilab.shiftPad(4));
  await d.attendre('Live', `document.querySelector('.fenetre.modes').dataset.mode === 'live'`);
  d.jouer(apc.droite(0));
  await d.attendre('la première scène', `window.recus.some((m) => m.type === 'deroule' && m.lecture === 1)`);
  await d.entendre(SIXIEME, true);
  d.jouer(...place(6));
  await d.entendre(SIXIEME, false);
  await d.entendre(BASSE, true);
  d.jouer(...place(6));
  await d.entendre(SIXIEME, true);
  await d.photo('live');
  d.jouer(...avecShift('STOP ALL'));
  await d.attendre('l’arrêt', 'window.ici?.lecture === 0');

  // Le fichier dit le morceau, et le moteur seul en rend le son.
  const { chemin, projet } = await d.enregistrer('Duo');
  const v = (tranche: number, rang: number, id: Parameters<typeof valeurDe>[1]['id']): number =>
    valeurDe(projet, { tranche, rang, id });
  expect([0, 4, 64 + 4].map((r) => v(BATTERIE, r, 'frappe.actif'))).toEqual([1, 1, 1]);
  expect([0, 3].map((r) => v(BASSE, r, 'pas.actif'))).toEqual([1, 1]);
  expect(projet.places).toEqual([0, 1, 2, 3, BATTERIE, SIXIEME]);
  expect(sorteDe(projet, SIXIEME)).toBe(sorte);
  expect(v(SIXIEME, 0, 'tranche.volume')).toBeGreaterThan(-60);
  expect(v(SIXIEME, 0, 'tranche.muet')).toBe(0);
  expect(valeurDe(projet, auMorceau('morceau.tempo'))).toBeGreaterThan(0);
  const wav = join(d.dossier, 'duo.wav');
  const r = spawnSync(MOTEUR, ['--rendre', '-', wav, '--messages'], { input: enTrames(projet), encoding: 'utf8' });
  expect([r.status, r.stderr], s(chemin)).toEqual([0, '']);
  expect(lireWav(readFileSync(wav)).crete).toBeGreaterThan(-30);
  await d.sansReproche();
}, 180_000);
