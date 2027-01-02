// Les accords par section sur l'iPhone et l'iPad, devant le vrai moteur (S830) : un morceau à quatre suites, tel que le Mac
// l'écrit, se joue, se lit, se change et revient ; OWN CHORDS ; la feuille d'une scène et ses six cases ; rien de coupé aux six
// tailles d'iPhone ; des gestes au hasard, en jouant. Les photos : mac/build/compose-photos/iphone-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CHORDS as T } from '../../src/interface/textes/bras-chords';
import { SCENES } from '../../src/interface/textes/bras-scenes';
import {
  appliquer,
  auMorceau,
  detacher,
  ecrireProjet,
  lireProjet,
  rangDAccord,
  suiteDeLaScene,
  type Operation,
  type Projet,
} from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, plaintes, toutFermerLesCoques, type BrasOuverts } from './bras';
import { auHasard, morceau } from './bras-hasard';
import { plein, poserLeJuge, TAILLES, type Releve } from './bras-tailles';
import { ouvrirEtabli, TAILLES as IPADS } from './etabli';
import { BASSE, laDemoReprise } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const garder = (d: string, nom: string): void => copyFileSync(d, join(PHOTOS, `iphone-${nom}.png`));

const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const NOMS = ['Verse', 'Chorus', 'Drop', 'Outro'] as const;
/** La démo en quatre longues sections, au tempo vif : une mesure y dure une seconde. */
const DAVANT: Projet = faire(
  laDemoReprise(),
  regler('morceau.nb_scenes', NOMS.length),
  regler('morceau.tempo', 240),
  ...NOMS.flatMap((nom, rang): Operation[] => [
    { op: 'nommer', cible: { quoi: 'scene', rang }, nom },
    regler('scene.cycle', 32, rang),
  ]),
);
/** Chacune les siens, comme le Mac l'écrit : le premier accord dit la section. */
const QUATRE: Projet = [1, 2, 3].reduce(
  (p, s) => faire(p, detacher(p, s), regler('accord.fondamentale', 2 + s, rangDAccord(s, 0))),
  DAVANT,
);
const accords = (b: BrasOuverts): Promise<string[]> =>
  b.page(`[0, 1, 2, 3].map((s) => JSON.stringify(${ETAT}.atelier.projet.morceau.accords.slice(16 * s, 16 * s + 16)))`);
/** Joue cette section, et attend de l'entendre. */
async function entendre(b: BrasOuverts, scene: number): Promise<void> {
  await b.page(`${ETAT}.bras.aller('scenes')`);
  await b.image();
  await b.toucher(`scène ${scene + 1}`);
  if (!(await b.page<boolean>(`${ETAT}.atelier.joue`))) await b.page(`${ETAT}.atelier.basculerLecture()`);
  await b.attendre(
    `la section ${scene}`,
    `(({ position: p }) => p?.lecture === 1 && p.scene === ${scene})(${ETAT}.magasin)`,
  );
  await b.page(`${ETAT}.bras.aller('chords')`);
  await b.image();
}
/** Ce qui est écrit à l'écran, et ce qu'on y a relevé de travers. */
async function juger(b: BrasOuverts, ou: string): Promise<string[]> {
  return b.page(`(async () => { await window.juger(${JSON.stringify(ou)}); return window.mots; })()`);
}

describe('un morceau du Mac, à quatre suites', () => {
  it('se lit, se change et revient, section par section, en jouant', { timeout: 120_000 }, async () => {
    const b = await ouvrirLesBras('compose-iphone-quatre', IPHONES.pro, { projet: QUATRE });
    await poserLeJuge(b, IPHONES.pro.bas);
    const neuf = await morceau(b);
    for (const [s, nom] of NOMS.entries()) {
      await entendre(b, s);
      const mots = await juger(b, nom);
      expect(mots).toContain(nom.toUpperCase());
      expect(mots).toContain(T.seule);
      // Le moteur joue un accord de cette suite-là.
      expect(await b.page(`${ETAT}.magasin.position.accord >> 4`)).toBe(s);
      const avant = await accords(b);
      await b.toucher('accord 2');
      await b.toucher('couleur SUS');
      const apres = await accords(b);
      expect(apres.map((x, i) => x !== avant[i])).toEqual([0, 1, 2, 3].map((i) => i === s));
      await b.toucher('un accord de plus');
      expect((await accords(b)).map((x, i) => x !== avant[i])).toEqual([0, 1, 2, 3].map((i) => i === s));
      await b.toucher('défaire');
      await b.toucher('défaire');
      expect(await morceau(b)).toBe(neuf);
    }
    garder(await b.photo('quatre'), 'section-a-elle');
    expect(plaintes(b)).toEqual([]);
  });

  it('OWN CHORDS met la section à part ; les autres ne changent plus avec elle ; un seul « défaire »', async () => {
    const b = await ouvrirLesBras('compose-iphone-apart', IPHONES.pro, { projet: DAVANT });
    await poserLeJuge(b, IPHONES.pro.bas);
    const neuf = await morceau(b);
    await entendre(b, 1);
    expect((await juger(b, 'partagée')).join(' ')).toMatch(/CHORUS.*ALSO IN/);
    garder(await b.photo('partagee'), 'section-partagee');
    await b.toucher(T.lesSiens);
    const p = await b.page<Projet>(`${ETAT}.atelier.projet`);
    expect([0, 1, 2, 3].map((k) => suiteDeLaScene(p, k))).toEqual([0, 1, 0, 0]);
    expect(await juger(b, 'à part')).toContain(T.seule);
    expect((await b.cibles()).some((q) => q.nom === T.lesSiens)).toBe(false);
    await b.attendre('ses accords joués', `${ETAT}.magasin.position.accord >> 4 === 1`);
    const avant = await accords(b);
    await b.toucher('accord 1');
    await b.toucher('couleur SUS');
    expect((await accords(b)).map((x, i) => x !== avant[i])).toEqual([false, true, false, false]);
    await b.toucher('défaire');
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(await b.page('window.releve.fautes')).toEqual([]);
    expect(plaintes(b)).toEqual([]);
  });

  it('dans la feuille d’une scène, CHORDS la mène d’une suite à l’autre', async () => {
    const b = await ouvrirLesBras('compose-iphone-feuille', IPHONES.pro, { projet: DAVANT });
    const neuf = await morceau(b);
    const suite = (): Promise<number> => b.valeur(auMorceau('scene.suite', 2));
    await b.page(`${ETAT}.bras.aller('scenes')`);
    await b.image();
    await b.tenir('scène 3');
    await b.toucher('réglage scene.suite');
    expect(await suite()).toBe(0);
    await b.glisser('réglage scene.suite', 60);
    expect(await suite()).toBe(1);
    garder(await b.photo('feuille'), 'scene');
    await b.glisser('réglage scene.suite', -60);
    expect(await suite()).toBe(0);
    await b.toucher('défaire');
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('les six tailles d’iPhone', () => {
  it.each(Object.entries(TAILLES))(
    '%s : rien de coupé, rien l’un sur l’autre',
    { timeout: 120_000 },
    async (nom, t) => {
      // Huit bras, huit scènes, des noms longs ; la deuxième scène partage, la troisième est à part.
      let p = faire(plein(), ...[0, 3, 4].map((rang): Operation => ({ op: 'nommer', cible: { quoi: 'scene', rang }, nom: `Long section ${rang}` }))); // prettier-ignore
      p = faire(p, detacher(p, 2));
      const b = await ouvrirLesBras(`compose-iphone-${nom}`, t, { projet: p });
      await poserLeJuge(b, t.bas);
      for (const scene of [1, 2]) {
        await entendre(b, scene);
        const mots = await juger(b, `CHORDS, scène ${scene + 1}`);
        expect(mots.some((m) => m === (scene === 1 ? T.lesSiens : T.seule))).toBe(true);
        if (scene === 1) garder(await b.photo('chords'), `chords-${nom}`);
      }
      for (let k = 0; k < 13; k++) await b.page(`window.taper('un accord de plus')`);
      await juger(b, 'CHORDS, seize accords');
      await b.page(`${ETAT}.bras.aller('scenes')`);
      await b.image();
      await b.page(`${ETAT}.ecran.cibles.find((q) => q.nom === 'scène 2').long()`);
      await b.image();
      const mots = await juger(b, 'la feuille d’une scène');
      // Les six noms y sont en entier.
      for (const m of Object.values(SCENES.cases)) expect(mots).toContain(m);
      await b.page(`window.taper('réglage scene.suite')`);
      await juger(b, 'la feuille, CHORDS choisi');
      garder(await b.photo('scene'), `scene-${nom}`);
      const { fautes, petites } = await b.page<Releve>('window.releve');
      expect(fautes).toEqual([]);
      // Sous 44 points, seulement les noires du piano, comme partout (bras-tailles.test.ts).
      expect(petites.filter((q) => !(/^touche .*#/.test(q.nom) && q.l >= 33 && q.h >= 44))).toEqual([]);
      expect(plaintes(b)).toEqual([]);
    },
  );
});

it('des gestes au hasard, en jouant, sur CHORDS et sur la feuille d’une scène', { timeout: 120_000 }, async () => {
  const b = await ouvrirLesBras('compose-iphone-hasard', IPHONES.petit, { projet: DAVANT });
  for (const [onglet, feuille] of [
    ['chords', null],
    ['scenes', 'scene'],
  ] as const) {
    await b.page(`${ETAT}.bras.aller('${onglet}')`);
    if (feuille !== null) await b.page(`${ETAT}.bras.ouvrir('${feuille}')`);
    await b.image();
    expect([onglet, (await auHasard(b, onglet, BASSE, 2000, 11, feuille)).erreurs]).toEqual([onglet, []]);
  }
  expect(b.journal()).not.toMatch(/bras, |TypeError/);
  // Ce qu'ils ont laissé se relit tel quel.
  const p = await b.page<Projet>(`${ETAT}.atelier.projet`);
  const fichier = ecrireProjet(p);
  expect(ecrireProjet(lireProjet(fichier))).toBe(fichier);
});

it('sur l’iPad, l’arc dit la section, et un toucher lui donne les siens', async () => {
  const e = await ouvrirEtabli('compose-iphone-ipad', IPADS.ipad, { projet: DAVANT });
  await e.section('compose');
  const lu = (quoi: string): Promise<string> => e.page(`document.querySelector('.arc')?.dataset.${quoi} ?? ''`);
  expect(await lu('section')).toBe('VERSE 3');
  garder(await e.photo('ipad'), 'ipad-partagee');
  const avant = await e.page<string>(`JSON.stringify(window.etabliOuvert.atelier.projet.morceau.accords.slice(0, 16))`);
  const q = await e.page<{ x: number; y: number }>(`(() => { const r = document.querySelector('.arc canvas').getBoundingClientRect();
    return { x: r.left + (20 * r.width) / 128, y: r.top + (39 * r.width) / 128 }; })()`); // prettier-ignore
  for (const type of ['touchStart', 'touchEnd'])
    await e.commande('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ ...q, id: 1 }] : [] });
  await e.attendre('à part', `document.querySelector('.arc')?.dataset.section === 'VERSE 0'`);
  garder(await e.photo('ipad'), 'ipad-a-elle');
  const p = await e.page<Projet>(`window.etabliOuvert.atelier.projet`);
  expect([0, 1, 2, 3].map((k) => suiteDeLaScene(p, k))).toEqual([1, 0, 0, 0]);
  expect(JSON.stringify(p.morceau.accords.slice(0, 16))).toBe(avant);
  expect(JSON.stringify(p.morceau.accords.slice(16, 32))).toBe(avant);
});
