import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD } from './parcours';

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await new Promise((ok) => setTimeout(ok, 250));
  await b.image();
  copyFileSync(await b.photo(`sound-${nom}`), join(PHOTOS, `sound-${nom}.png`));
};
afterEach(toutFermer);

describe('voir', () => {
  it.each(['petite', 'portable', 'grande'] as const)('à %s', async (t) => {
    const b = await ouvrirLeBureau(`sound-${t}`, TAILLES[t], { finesse: 1 });
    await b.app.page(`(${ICI}.bureau.choisir(1), ${ICI}.bureau.aller('sound'))`);
    await b.image();
    await b.cliquer('étape filtre');
    await photo(b, `${t}-filtre`);
    await b.cliquer('un effet de plus');
    await photo(b, `${t}-choix`);
    await b.cliquer('prendre distorsion');
    await photo(b, `${t}-effet`);
    for (const e of ['osc', 'env', 'lfo'] as const) {
      await b.cliquer(`étape ${e}`);
      if (t !== 'grande') await photo(b, `${t}-${e}`);
    }
    await b.app.page(`(${ICI}.bureau.choisir(4), 0)`);
    await photo(b, `${t}-fut`);
    await b.cliquer('étape kit');
    await photo(b, `${t}-kit`);
    await b.app.page(`(${ICI}.bureau.choisir(1), ${ICI}.bureau.aller('compo'))`);
    await photo(b, `${t}-compo`);
    expect(await b.hors()).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});
