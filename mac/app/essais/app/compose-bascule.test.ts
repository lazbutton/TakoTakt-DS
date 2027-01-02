// La bascule (S832) : COMPOSE est l'écran où l'on compose, et l'app s'ouvre dessus. L'écran entier, aux six tailles, sur un
// morceau à cinq sections. Les photos : mac/build/compose-photos/bascule-….
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { morceauDesSections } from './morceau-des-sections';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-bascule-${nom}`), join(PHOTOS, `bascule-${nom}.png`));
/** Celles du tour (bureau-tour) : la maquette, et l'écran de l'utilisateur. */
const SIX = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1300]] as const; // prettier-ignore

const A = `${ICI}.atelier`;
const C = `${ICI}.compose`;
const choisir = (i: number): string => `${ICI}.bureau.choisir(${A}.places[${i}])`;

describe('l’écran entier', () => {
  it('se photographie aux six tailles, à l’arrêt et en lecture', { timeout: 300_000 }, async () => {
    const b = await ouvrirLeBureau('compose-bascule-photos', TAILLES.portable, {
      projet: morceauDesSections(5, 6),
      lieu: 'compose',
    });
    const etat = async (nom: string, faire: string, tailles: readonly (readonly [number, number])[]): Promise<void> => {
      await b.app.page(`(() => { ${faire}; })()`);
      for (const t of tailles) {
        await b.aLaTaille(t);
        await new Promise((ok) => setTimeout(ok, 450));
        await photo(b, `${nom}-${t[0]}`);
      }
    };
    const deux = [SIX[0], SIX[2]];
    await etat('arret', `${C}.choisir(1); ${choisir(1)}`, SIX);
    await etat('accord', `${C}.accord = 0`, deux);
    await etat('kit', `${C}.accord = null; ${choisir(4)}`, deux);
    await etat('accords', choisir(0), deux);
    await etat('banque', `${choisir(1)}; ${C}.banque = true`, deux);
    await etat('son', `${C}.banque = false; ${ICI}.son.ouvrir()`, deux);
    await etat('mix', `${ICI}.son.refermer(); ${ICI}.bureau.aller('mix')`, deux);
    await etat('live', `${ICI}.bureau.aller('live')`, deux);
    await b.app.page(`${ICI}.bureau.aller('compose'), true`);
    await b.aLaTaille(TAILLES.portable);
    await b.cliquer('lecture');
    await b.attendre('la lecture', `${A}.joue`);
    await etat('joue', '', deux);
    expect(await b.plaintes()).toEqual([]);
  });
});
