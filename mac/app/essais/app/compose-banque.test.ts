// La banque (S809), devant le vrai moteur et sous une vraie souris : une ligne par son, les huit mots, les étoiles et les
// derniers pris ; vingt sons écoutés pendant que la boucle tourne n'écrivent rien ; un son à soi se mesure comme ceux de
// l'app. Les photos : mac/build/compose-photos/banque-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { INDEX } from '../../src/interface/ecrans/sonotheque/sources';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, s } from './parcours';
import { ETALONS, lenteur } from './vitesse';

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
/** Une annulation rend les clés dans un autre ordre. */
const RANGE = `(_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v`;
/** Le morceau écrit, en entier : rien n'y bouge tant qu'on écoute. */
const morceau = (b: BureauOuvert): Promise<string> => b.app.page(`JSON.stringify(${A}.projet, ${RANGE})`);
const essai = (b: BureauOuvert): Promise<string | null> =>
  b.app.page(`${A}.essai === null ? null : JSON.stringify(${A}.essai.pistes[${BASSE}])`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const sonsVus = async (b: BureauOuvert): Promise<string[]> => (await noms(b)).filter((n) => /^son (?!d’)/.test(n));
const garde = <T>(b: BureauOuvert, cle: string): Promise<T> => b.app.page(`JSON.parse(localStorage.getItem(${s(cle)}) ?? 'null')`); // prettier-ignore
/** Ce qui est large comme une durée échappe aux 24 points : le bord d'une section, et un accord dans sa règle, que la bande
 * resserre. */
const DUREE = /^(bord|accord) \d+$/;
/** Dans la plus petite fenêtre, M et S de huit fûts ont la hauteur de leur ligne : une vingtaine de points (S805). */
const SERRES = /^(couper|seul) fût \d 2\d\.\d × 2\d/;
const rienDeTravers = async (b: BureauOuvert, serres = false): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  const petites = await b.petites(DUREE);
  expect(serres ? petites.filter((x) => !SERRES.test(x)) : petites).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
/** La banque en grand, une feuille : celle de l'ancienne page (View › Classic page), et de FILES. */
async function ouvrir(
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  finesse = 1,
): Promise<BureauOuvert> {
  // prettier-ignore
  const b = await ouvrirLeBureau(nom, taille, { finesse, lieu: 'compo' });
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
      const moyen = (vrai?.forme ?? [100]).reduce((n, v, k) => n + Math.abs(v - (m?.forme[k] ?? 0)), 0) / 44;
      ecarts[nom] = {
        moyen,
        duree: m?.duree,
        index: vrai?.mesures.duree,
        'écart de forme': loin,
        ms: Date.now() - debut,
      };
      // Le battement des oscillateurs ne part pas du même endroit que pour l'index : à trois tranches près, et la courbe à
      // deux unités près sur les seize de sa hauteur, une en moyenne.
      expect.soft(Math.abs((m?.duree ?? 0) - (vrai?.mesures.duree ?? 0)), nom).toBeLessThanOrEqual(24);
      expect.soft(loin, nom).toBeLessThanOrEqual(12.5);
      expect.soft(moyen, nom).toBeLessThanOrEqual(6.25);
    }
    writeFileSync(join(BUILD, '..', 'compose-banque-mesures.txt'), `${JSON.stringify(ecarts, null, 1)}\n`);
    expect(await b.app.page(`${A}.joue`)).toBe(true);
    await rienDeTravers(b);
    await photo(b, 'miens');
  });
});

/** La bande, ouverte par le nom du son, dans COMPOSE. */
async function enBande(
  nom: string,
  tranche = BASSE,
  taille: readonly [number, number] = TAILLES.portable,
  finesse = 1,
): Promise<BureauOuvert> {
  // prettier-ignore
  const b = await ouvrirLeBureau(nom, taille, { finesse, lieu: 'compose' });
  await b.app.page(`${ICI}.bureau.choisir(${tranche})`);
  await b.image();
  await b.cliquer('la banque de sons');
  return b;
}
const ouverte = (b: BureauOuvert): Promise<boolean> =>
  noms(b).then((l) => l.some((n) => n === 'les familles' || n.startsWith('kit ')));

describe('la bande, dans COMPOSE', () => {
  it('écouter vingt sons n’écrit rien, VARY et KEEP à la place des effets ; Échap rend le son d’avant', async () => {
    const b = await enBande('compose-bande-vingt');
    const tout = await morceau(b);
    expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe(null);
    await b.app.page(`${A}.faireJouer()`);
    await b.attendre('la boucle tourne', `${A}.joue`);
    await b.cliquer('les familles');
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
    const vus = await noms(b);
    expect(vus).toEqual(expect.arrayContaining(['réglage VARY', 'réglage BLEND', 'KEEP IN YOUR SOUNDS']));
    expect(vus).not.toContain('un effet de plus');
    await rienDeTravers(b);
    // Ce qu'on tape cherche, et rien ne se joue en bas.
    await b.app.page(`(window.jouees = 0, ${A}.magasin.suivreEnvois((m) => { if (m.type === 'note') window.jouees++; }), 0)`); // prettier-ignore
    for (const c of 'reese') await b.frapper(c);
    await b.image();
    expect((await sonsVus(b))[0]).toBe('son Reese');
    expect(await b.app.page('window.jouees')).toBe(0);
    await b.frapper('Escape');
    expect(await ouverte(b)).toBe(true);
    await b.frapper('Escape');
    await b.attendre('le son d’avant', `${A}.essai === null`);
    await b.image();
    expect(await ouverte(b)).toBe(false);
    expect(await morceau(b)).toBe(tout);
    expect(await noms(b)).toContain('un effet de plus');
    expect(await b.plaintes()).toEqual([]);
  });

  it('Entrée prend, une molette aussi, d’un seul « défaire » ; un autre lieu la referme ; FILES prend toute la place', async () => {
    const b = await enBande('compose-bande-prendre');
    const tout = await morceau(b);
    const son = `${A}.projet.pistes[${BASSE}].son.origine`;
    const avant = await b.app.page<string>(son);
    for (const comment of ['Enter', 'molette'] as const) {
      if (!(await ouverte(b))) await b.cliquer('la banque de sons');
      await b.cliquer((await sonsVus(b))[3] ?? '');
      await b.attendre('il s’entend', `${A}.essai !== null`);
      if (comment === 'Enter') await b.frapper('Enter');
      else {
        const huit = (await noms(b)).find((n) => n.startsWith('réglage macro.valeur@')) ?? '';
        await b.tirer(huit, 30, 0);
      }
      await b.attendre('pris', `${son} !== ${s(avant)}`);
      // Entrée referme la bande, un instant après ; une molette la laisse ouverte.
      if (comment === 'Enter') await b.attendre('refermée', `!${ICI}.compose.banque`);
      await b.image();
      expect(await b.app.page(`${A}.essai`)).toBe(null);
      await b.app.page(`(${A}.annuler(), 0)`);
      await b.image();
      expect(await morceau(b), comment).toBe(tout);
    }
    if (!(await ouverte(b))) await b.cliquer('la banque de sons');
    await b.cliquer((await sonsVus(b))[3] ?? '');
    await b.attendre('il s’entend', `${A}.essai !== null`);
    await b.app.page(`${ICI}.bureau.aller('mix')`);
    await b.attendre('rendu', `${A}.essai === null`);
    await b.app.page(`${ICI}.bureau.aller('compose')`);
    await b.image();
    expect(await ouverte(b)).toBe(false);
    await b.cliquer('la banque de sons');
    await b.cliquer('les familles');
    await b.cliquer('famille FILES');
    expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe('banque');
    await b.frapper('Escape');
    await b.image();
    expect([await b.app.page(`${ICI}.bureau.feuille`), await ouverte(b)]).toEqual([null, false]);
    expect(await morceau(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  });

  it('un son tiré sur un autre bras le lui donne, et à lui seul ; lâché ailleurs, rien ; sur un kit, rien', async () => {
    const b = await enBande('compose-bande-tirer');
    const tout = await morceau(b);
    const tirerVers = async (x: number, y: number): Promise<void> => {
      const q = await b.ou((await sonsVus(b))[2] ?? '');
      await b.souris('mousePressed', q.mx, q.my);
      for (let i = 1; i <= 6; i++) await b.souris('mouseMoved', q.mx + ((x - q.mx) * i) / 6, q.my + ((y - q.my) * i) / 6); // prettier-ignore
      await b.image();
      if (y < 300) await photo(b, 'bande-tirer');
      await b.souris('mouseReleased', x, y);
      await new Promise((ok) => setTimeout(ok, 300));
      await b.image();
    };
    await tirerVers(700, 820);
    expect(await morceau(b)).toBe(tout);
    // Les lignes des bras, où les mettent la console et la carte.
    const ligne = (i: number): Promise<number> =>
      b.app.page(`(() => { const P = ${ICI}.ecran.place, n = Math.min(${A}.places.length + 1, 8);
        const r = Math.max(Math.min(144 / n, Math.max(24, 24 / P.s)), 24 / P.s); return (P.milieu.y + 36 + (${i} + 0.5) * r) * P.s; })()`);
    await tirerVers(400, await ligne(4));
    expect(await morceau(b)).toBe(tout);
    await tirerVers(400, await ligne(3));
    const [avant, apres] = [JSON.parse(tout), JSON.parse(await morceau(b))] as { pistes: unknown[] }[];
    expect(apres?.pistes[3]).not.toEqual(avant?.pistes[3]);
    for (const t of [0, 1, 2, 4]) expect(apres?.pistes[t], String(t)).toEqual(avant?.pistes[t]);
    await b.app.page(`(${A}.annuler(), 0)`);
    expect(await morceau(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const nom of ['petite', 'portable', 'grande'] as const)
    it(`la bande à ${TAILLES[nom].join(' × ')}, un son, les familles, un kit`, async () => {
      const b = await enBande(`compose-bande-${nom}`, BASSE, TAILLES[nom], 2);
      // De quoi la fermer et l'ouvrir, jusqu'à la liste dessinée ; au pire de vingt.
      const cout = await b.app.page<number[]>(`(() => { const { ecran: e } = ${ICI}, l = [];
        const nom = () => e.cibles.findLast((q) => q.nom === 'la banque de sons');
        for (let i = 0; i < 40; i++) { const de = performance.now(); nom().faire(); e.image(); l.push(performance.now() - de); }
        return l; })()`);
      writeFileSync(join(BUILD, '..', `compose-banque-${nom}.txt`), `ouvrir ou fermer la bande : ${Math.max(...cout).toFixed(1)} ms au pire de quarante\n`); // prettier-ignore
      expect(Math.max(...cout)).toBeLessThan(50 * lenteur(await b.app.page<number[]>(ETALONS)));
      await b.cliquer((await sonsVus(b))[3] ?? '');
      await b.attendre('il s’entend', `${A}.essai !== null`);
      await photo(b, `bande-${nom}`);
      await rienDeTravers(b);
      await b.cliquer('les familles');
      await photo(b, `bande-familles-${nom}`);
      await rienDeTravers(b);
      await b.app.page(`${ICI}.bureau.choisir(4)`);
      await photo(b, `bande-kit-${nom}`);
      await rienDeTravers(b, nom === 'petite');
    });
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
