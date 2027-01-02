// La banque (S809), devant le vrai moteur et sous une vraie souris : une ligne par son, les huit mots, les étoiles et les
// derniers pris ; vingt sons écoutés pendant que la boucle tourne n'écrivent rien ; un son à soi se mesure comme ceux de
// l'app. Les photos : mac/build/compose-photos/banque-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { INDEX } from '../../src/interface/ecrans/sonotheque/sources';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, s } from './parcours';

const PHOTOS = join(BUILD, '..', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await new Promise((ok) => setTimeout(ok, 200));
  await b.image();
  copyFileSync(await b.photo(`compose-banque-${nom}`), join(PHOTOS, `banque-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const BASSE = 1;
/** Le morceau écrit, en entier : rien n'y bouge tant qu'on écoute. */
const morceau = (b: BureauOuvert): Promise<string> => b.app.page(`JSON.stringify(${A}.projet)`);
const essai = (b: BureauOuvert): Promise<string | null> =>
  b.app.page(`${A}.essai === null ? null : JSON.stringify(${A}.essai.pistes[${BASSE}])`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const sonsVus = async (b: BureauOuvert): Promise<string[]> => (await noms(b)).filter((n) => /^son (?!d’)/.test(n));
const garde = <T>(b: BureauOuvert, cle: string): Promise<T> => b.app.page(`JSON.parse(localStorage.getItem(${s(cle)}) ?? 'null')`); // prettier-ignore
const rienDeTravers = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites()).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
async function ouvrir(
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  finesse = 1,
): Promise<BureauOuvert> {
  // prettier-ignore
  const b = await ouvrirLeBureau(nom, taille, { finesse });
  await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);
  await b.image();
  await b.cliquer('la banque de sons');
  return b;
}

describe('la liste', () => {
  it('vingt sons écoutés pendant que la boucle tourne n’écrivent rien ; fermer rend le son d’avant', async () => {
    const b = await ouvrir('compose-banque-vingt');
    const tout = await morceau(b);
    await b.app.page(`${A}.faireJouer()`);
    await b.attendre('la boucle tourne', `${A}.joue`);
    await b.cliquer('famille ALL');
    const entendus = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const avant = await essai(b);
      await b.frapper('ArrowDown');
      await b.attendre('le suivant s’entend', `${A}.essai !== null && JSON.stringify(${A}.essai.pistes[${BASSE}]) !== ${s(avant)}`); // prettier-ignore
      entendus.add((await essai(b)) ?? '');
      expect(await morceau(b)).toBe(tout);
    }
    expect(entendus.size).toBe(20);
    expect(await b.app.page(`${A}.joue`)).toBe(true);
    await b.cliquer('BACK');
    await b.attendre('le son d’avant', `${A}.essai === null`);
    expect(await morceau(b)).toBe(tout);
    expect(await noms(b)).not.toContain('défaire');
    expect(await garde(b, 'banque.recents')).toBe(null);
    expect(await b.plaintes()).toEqual([]);
  });

  it('les mots restreignent, l’étoile range dans FAVORITES, prendre dans RECENT ; rien n’en va au morceau', async () => {
    const b = await ouvrir('compose-banque-mots');
    const tout = await morceau(b);
    await b.cliquer('famille ALL');
    await b.cliquer('mot DARK');
    await b.cliquer('mot WIDE');
    const vus = await sonsVus(b);
    expect(vus.length).toBeGreaterThan(0);
    const ceux = INDEX.filter((x) => x.caracteres.includes('sombre') && x.caracteres.includes('large')).map((x) => `son ${x.nom}`); // prettier-ignore
    for (const n of vus) expect(ceux).toContain(n);
    await photo(b, 'mots');
    await rienDeTravers(b);
    // Échap efface les mots, et la banque reste.
    await b.frapper('Escape');
    await b.image();
    expect((await sonsVus(b)).length).toBeGreaterThan(vus.length);
    const [, , un = '', deux = ''] = await sonsVus(b);
    for (const n of [un, deux]) await b.cliquer(`étoile de ${n.slice(4)}`);
    await b.cliquer(`étoile de ${deux.slice(4)}`);
    await b.cliquer('famille FAVORITES');
    expect(await sonsVus(b)).toEqual([un]);
    expect(await morceau(b)).toBe(tout);
    await b.cliquer('famille RECENT');
    expect(await sonsVus(b)).toEqual([]);
    await b.cliquer('famille ALL');
    await b.cliquer(deux, { fois: 2 });
    await b.attendre('pris', `${ICI}.bureau.feuille === null`);
    await b.cliquer('la banque de sons');
    await b.cliquer('famille RECENT');
    expect(await sonsVus(b)).toEqual([deux]);
    expect(await garde<string[]>(b, 'banque.favoris')).toHaveLength(1);
    await rienDeTravers(b);
  });

  it('un son gardé se mesure sans arrêter la musique, comme ceux de l’app', async () => {
    const b = await ouvrir('compose-banque-mesurer');
    await b.app.page(`${A}.faireJouer()`);
    await b.attendre('la boucle tourne', `${A}.joue`);
    const ecarts: Record<string, unknown> = {};
    for (const [i, nom] of (await sonsVus(b)).slice(0, 3).entries()) {
      await b.cliquer('famille BASSES');
      await b.cliquer(nom);
      await b.attendre('il s’entend', `${A}.essai !== null`);
      await b.cliquer('KEEP IN YOUR SOUNDS');
      await b.attendre('le champ', `document.activeElement?.tagName === 'INPUT'`);
      for (const c of `mine${'abc'[i] ?? ''}`) await b.frapper(c);
      await b.frapper('Enter');
      const debut = Date.now();
      await b.attendre('mesuré', `Object.keys(JSON.parse(localStorage.getItem('banque.mesures') ?? '{}')).length === ${i + 1}`); // prettier-ignore
      const m = (await garde<Record<string, { duree: number; forme: number[] }>>(b, 'banque.mesures'))[`miens/mine${'abc'[i] ?? ''}`]; // prettier-ignore
      const vrai = INDEX.find((x) => x.nom === nom.slice(4) && x.famille === 'basses' && x.pousseDe === '');
      const loin = Math.max(...(vrai?.forme ?? []).map((v, k) => Math.abs(v - (m?.forme[k] ?? 0))));
      ecarts[nom] = { duree: m?.duree, index: vrai?.mesures.duree, 'écart de forme': loin, ms: Date.now() - debut };
      // Une note du séquenceur, sans le hasard d'un départ : à deux tranches près, et à 6 % de son plus fort.
      expect.soft(Math.abs((m?.duree ?? 0) - (vrai?.mesures.duree ?? 0)), nom).toBeLessThanOrEqual(24);
      expect.soft(loin, nom).toBeLessThanOrEqual(6);
    }
    console.log(s(ecarts));
    expect(await b.app.page(`${A}.joue`)).toBe(true);
    await rienDeTravers(b);
    await photo(b, 'miens');
  });
});

describe('à l’œil', () => {
  for (const nom of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[nom].join(' × ')}`, async () => {
      const b = await ouvrir(`compose-banque-${nom}`, TAILLES[nom], 2);
      const l = await sonsVus(b);
      for (const n of [l[2], l[5]]) await b.cliquer(`étoile de ${(n ?? '').slice(4)}`);
      await b.cliquer(l[4] ?? '');
      await b.attendre('il s’entend', `${A}.essai !== null`);
      await photo(b, `liste-${nom}`);
      await rienDeTravers(b);
    });
});
