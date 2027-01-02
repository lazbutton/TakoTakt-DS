// Ce que l'écran dit sans rien couvrir (S832) : des accords mis à part, puis ce que l'iPhone n'en sait pas encore lire, sur la
// ligne HARMONY ; dans LIVE, les sections que REC change. Les photos : mac/build/compose-photos/dits-….
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { LUE_PAR_L_IPHONE } from '../../src/modele/ecrire';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { morceauDesSections } from './morceau-des-sections';
import { s } from './parcours';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-dits-${nom}`), join(PHOTOS, `dits-${nom}.png`));
const A = `${ICI}.atelier`;

it('un accord mis à part : le mot du geste, puis, à la même place, celui de l’iPhone s’il ne sait pas le lire ; rien ne passe sur les bras', async () => {
  const b = await ouvrirLeBureau('compose-dits', TAILLES.petite, { projet: morceauDesSections(4), lieu: 'compose' });
  await b.app.page(`(window.passages = [], window.mots = [], setInterval(() => {
    const p = ${ICI}.briques.passage, m = ${ICI}.harmony.mot;
    if (m !== null && window.mots.at(-1) !== m) window.mots.push(m);
    if (p !== null && window.passages.at(-1) !== p.ecran) window.passages.push(p.ecran);
  }, 20), ${ICI}.compose.choisir(1), null)`);
  await b.cliquer('accord 1');
  await b.cliquer('degré 4');
  await b.attendre('le mot du geste', `${ICI}.harmony.mot === 'VERSE HAS ITS OWN CHORDS NOW'`);
  await b.image();
  await photo(b, 'accord');
  await b.frapper('Escape');
  // La version 10 : l'iPhone installé la lit-il ? Sinon cela se dit, une fois tant que ce morceau est ouvert.
  const inconnu = LUE_PAR_L_IPHONE < 10;
  if (inconnu) {
    await b.attendre('celui de l’iPhone', `${ICI}.harmony.mot === 'NOT ON IPHONE YET'`);
    await b.image();
    await photo(b, 'iphone');
  }
  await b.attendre('plus rien', `${ICI}.harmony.mot === null`);
  await b.app.page(`${ICI}.compose.choisir(2)`);
  await b.cliquer('accord 1');
  await b.cliquer('degré 5');
  await b.attendre('le mot du geste', `${ICI}.harmony.mot !== null`);
  await b.attendre('plus rien', `${ICI}.harmony.mot === null`);
  const mots = await b.app.page<string[]>('window.mots');
  expect(mots.filter((m) => m === 'NOT ON IPHONE YET')).toHaveLength(inconnu ? 1 : 0);
  expect(await b.app.page('window.passages')).not.toContain('annonce-oups');
  expect(await b.plaintes()).toEqual([]);
});

it('LIVE nomme les sections que REC change, à côté de ce qui vient', async () => {
  const b = await ouvrirLeBureau('compose-dits-live', TAILLES.petite, { projet: morceauDesSections(4), lieu: 'live' });
  await b.cliquer('lecture');
  await b.attendre('la lecture', `${A}.joue`);
  await b.app.page(`(() => {
    const { atelier, enLive } = ${ICI}, avant = atelier.projet, t = atelier.places[3];
    atelier.regler({ tranche: t, rang: 2, id: 'pas.actif' }, 1);
    enLive.change.ecrit(1, t, avant);
  })()`);
  await new Promise((ok) => setTimeout(ok, 300));
  const noms = await b.app.page<number[]>(`${ICI}.enLive.change.sections`);
  expect(noms.length, s(noms)).toBeGreaterThan(0);
  await photo(b, 'live');
  await b.cliquer('défaire');
  expect(await b.app.page(`${ICI}.enLive.change.sections`)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
});
