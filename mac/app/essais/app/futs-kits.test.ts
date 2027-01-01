// Les kits en huit par huit (mac/PLAN-BATTERIE.md, S313), devant le vrai moteur : une case ne prend que son fût, deux
// épingles tiennent quand on passe tous les kits, tout s'annule ; les flèches, Entrée, Échap. Une photo du portable, une
// du 27 pouces, à regarder.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { formeDuSon } from '../../src/interface/modes/zones/futs/petite';
import { FUTS } from '../../src/interface/textes/futs';
import { FUTS_KITS as T } from '../../src/interface/textes/futs-kits';
import { sonDuFut, sonsDuFut, type Projet } from '../../src/modele';
import { GRAND, MOYEN, ouvrirFuts, PORTABLE } from './futs';
import { note, wav } from '../unitaires/futs-sons';
import { BATTERIE, BUILD, s, toutFermer } from './parcours';

afterEach(toutFermer);

const PIECE = '[data-piece="kits"]';
const KITS = sonsDuFut(0).flatMap((x) => (x.sorte === 'kit' ? [x.de] : []));
const [HAT, TOM, PERC] = [2, 5, 6];
/** Les cases de tous les kits, et la ligne du premier qu'on garde : elle vient après ceux d'usine. */
const [CASES, MIEN] = [8 * KITS.length, KITS.length];
/** Deux kits peuvent avoir le même fût, à son volume près : une seule onde. */
const ONDES = new Set(
  FUTS.noms.flatMap((_, f) =>
    sonsDuFut(f).flatMap((x) => (x.sorte === 'kit' ? [`${f} ${JSON.stringify(formeDuSon(x.reglages))}`] : [])),
  ),
).size;
const un = (ligne: number, colonne: number): string => `${PIECE} [data-case="${ligne} ${colonne}"]`;

it('les kits en huit par huit, devant le vrai moteur', async () => {
  const f = await ouvrirFuts('futs-kits');
  const page = <V>(code: string): Promise<V> => f.app.page<V>(code);
  const tout = async (): Promise<Projet> => (await f.enregistrer()).projet;
  const futDe = (p: Projet, i: number): unknown => p.pistes[BATTERIE]?.futs[i]?.reglages;
  const allumees = `[...document.querySelectorAll('${PIECE} .case[aria-pressed=true]')].map((b) => b.dataset.case)`;

  // Préparées d'avance : une fois la préparation finie (plus rien n'arrive), les kits s'ouvrent avec leurs ondes.
  const recues = `window.recus.filter((m) => m.type === 'fut_onde').length`;
  await page(`window.stable = { n: -1, depuis: 0 }`);
  await f.attendre(
    'la fin de la préparation',
    `((n) => { if (n !== window.stable.n) window.stable = { n, depuis: performance.now() }; return n >= ${ONDES} && performance.now() - window.stable.depuis > 1000; })(${recues})`,
    30_000,
  );
  const avant = await page<number>(recues);
  const ouverture = await page<number>('performance.now()');
  await f.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  // Une onde s'écarte de sa ligne du milieu.
  await f.attendre(
    'les ondes dessinées',
    `((l) => l.length === ${CASES} && l.every((c) => { const h = Math.floor(c.height / 4); return c.getContext('2d').getImageData(0, h, c.width, 1).data.some((v) => v > 0); }))([...document.querySelectorAll('${PIECE} .case canvas')])`,
  );
  const duree = (await page<number>('performance.now()')) - ouverture;
  writeFileSync(
    join(BUILD, 'futs-kits.txt'),
    `${avant} ondes avant, ${await page<number>(recues)} après, ${Math.round(duree)} ms\n`,
  );
  expect(await page<number>(recues)).toBe(avant);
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
  await f.photo('kits-1440');

  // Deux épingles tiennent quand on passe tous les kits ; autant d'annulations rendent le départ.
  for (const i of [HAT, TOM]) await f.toucher(T.epingler(FUTS.nom(i)));
  for (const [i, kit] of KITS.entries()) {
    await f.toucher(T.prendreLeKit(kit));
    await f.attendre(`le kit ${kit}`, `${allumees}.filter((c) => c.startsWith('${i} ')).length >= 6`);
  }
  const apres = await tout();
  for (const i of [HAT, TOM]) expect(futDe(apres, i)).toEqual(futDe(depart, i));
  expect(sonDuFut(apres, BATTERIE, 0).de).toBe(KITS.at(-1));

  // La page tient : les lignes défilent, rien ne dépasse à droite.
  for (const [l, h] of [PORTABLE, [1180, 760], MOYEN, GRAND] as const) {
    await f.aLaTaille(l, h);
    // Le temps de s'y disposer. Pas des relevés du moteur : au repos, il ne redit pas des niveaux qui n'ont pas changé.
    await page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
    const deborde = await page<number[]>(
      `((e, b) => [e.scrollWidth - e.clientWidth, b.scrollWidth - b.clientWidth])(document.querySelector('${PIECE} .lignes'), document.querySelector('${PIECE}'))`,
    );
    expect(Math.max(...deborde), `${l} × ${h}`).toBeLessThanOrEqual(1);
  }
  await f.photo('kits-2560');

  for (const i of [HAT, TOM]) await f.toucher(T.epingler(FUTS.nom(i)));
  await f.touche('Escape');
  await f.attendre('le rythme', `document.querySelector(${s(PIECE)}) === null`);

  // Un kit gardé, dont la Perc joue un fichier du Mac : sa ligne, sous « My sounds ».
  await f.aLaTaille(...PORTABLE);
  const chemin = join(f.dossier, 'perc_maison.wav');
  writeFileSync(chemin, wav([note(0.3, { hz: 420 }).map((x, i) => x * Math.exp(-i / 3000))]));
  const [x, y] = await page<[number, number]>(
    `((r) => [r.x + 300, r.y + r.height / 2])(document.querySelector('[data-fut="${PERC}"]').getBoundingClientRect())`,
  );
  const data = { items: [], files: [chemin], dragOperationsMask: 1 };
  for (const type of ['dragEnter', 'dragOver', 'drop'])
    await f.app.demander({ faire: 'commande', nom: 'Input.dispatchDragEvent', parametres: { type, x, y, data } });
  await f.attendre('le sample', `document.querySelector('[data-fut="${PERC}"]').innerText.includes('perc_maison')`);
  const sample = async (): Promise<string | undefined> =>
    (await tout()).pistes[BATTERIE]?.futs[PERC]?.echantillon?.octets;
  const octets = await sample();
  expect(octets).toBeDefined();
  await page(`[...document.querySelectorAll('section[data-zone="fut"] .tete [role=radio]')][1].click()`);
  await f.cliquer('section[data-zone="fut"] [data-aide="son-keep"]');
  await f.cliquer('[data-piece="tete"] [data-aide="futs-nom-du-kit"]');
  await f.attendre('sa ligne', `document.querySelector('${un(MIEN, PERC)}')?.innerText.includes('perc_maison')`);
  await page(`document.querySelector('${un(MIEN, PERC)}').scrollIntoView()`);
  // Son onde se lit dans ses octets : forte au début, éteinte à la fin.
  await f.attendre(
    'l’onde du sample',
    `((c) => { const h = Math.floor(c.height / 4); const l = c.getContext('2d').getImageData(0, h, c.width, 1).data; const la = (de, a) => l.slice(4 * Math.floor(de * c.width), 4 * Math.floor(a * c.width)).some((v) => v > 0); return la(0, 0.2) && !la(0.8, 1); })(document.querySelector('${un(MIEN, PERC)} canvas'))`,
  );
  await f.photo('kits-miens-1440');

  // En entier, puis ce seul fût : le sample vient avec lui, et avec lui seul.
  await f.toucher(T.prendreLeKit('Forge'));
  await f.attendre('Forge', `${allumees}.filter((c) => c.startsWith('1 ')).length === 8`);
  expect(await sample()).toBeUndefined();
  const forge = await tout();
  await f.cliquer(un(MIEN, -1));
  await f.attendre('mon kit', `${allumees}.filter((c) => c.startsWith('${MIEN} ')).length === 8`);
  expect(await sample()).toBe(octets);
  await f.annuler();
  await f.cliquer(un(MIEN, PERC));
  const pris = await tout();
  expect(pris.pistes[BATTERIE]?.futs[PERC]?.echantillon?.octets).toBe(octets);
  expect(sonDuFut(pris, BATTERIE, PERC).nom).toBe('perc_maison');
  for (const i of [0, 1, 2, 3, 4, 5, 7]) expect(futDe(pris, i)).toEqual(futDe(forge, i));
  expect(await page(allumees)).toContain(`${MIEN} ${PERC}`);
  await f.annuler();
  expect((await tout()).pistes).toEqual(forge.pistes);
  await f.sansReproche();
});
