// La batterie de COMPOSE (S805), devant le vrai moteur et sous une vraie souris : devant chaque ligne le fût, son son, son
// onde, M, S et son témoin ; les temps numérotés ; la force de chaque frappe ; et ce que coûte une image en lecture. Les
// photos : mac/build/compose-photos/. « node outils/construire.mjs » avant.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { morceauDesFuts } from '../unitaires/futs-morceau';
import { MENU } from '../../src/interface/textes/compose-aide';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const KIT = 4;
const futJeu = (b: BureauOuvert, f: number, id: IdReglage): Promise<number> => b.valeur({ tranche: KIT, rang: f, id });

async function ouvrir(nom: string, taille: readonly [number, number], finesse = 1): Promise<BureauOuvert> {
  const b = await ouvrirLeBureau(nom, taille, { projet: morceauDesFuts(), finesse });
  await b.cliquer('ligne 5');
  // Les huit ondes viennent du moteur l'une après l'autre : la dernière après l'écran.
  await new Promise((ok) => setTimeout(ok, 1500));
  await b.image();
  return b;
}
/** Le bord d'une section, sur la carte, se tire : plus étroit que 24 points à dessein (S820). */
const BORD = /^bord \d+$/;
/** Dans la plus petite fenêtre, M et S de huit fûts ont la hauteur de leur ligne : une vingtaine de points (S805). */
const SERRES = /^(couper|seul) fût \d 2\d\.\d × 2\d/;
async function sansTravers(b: BureauOuvert, petite = false): Promise<void> {
  expect(await b.hors()).toEqual([]);
  const petites = await b.petites(BORD);
  expect(petite ? petites.filter((x) => !SERRES.test(x)) : petites).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
}

describe('devant chaque ligne', () => {
  it('M, S, le clic droit et le nom : chacun se fait à la souris et se défait d’un coup', async () => {
    const b = await ouvrir('compose-futs', TAILLES.portable, 2);
    await photo(b, 'batterie-1440x900');
    await b.cliquer('couper fût 2');
    expect(await futJeu(b, 1, 'fut_jeu.muet')).toBe(1);
    await b.cliquer('défaire');
    expect(await futJeu(b, 1, 'fut_jeu.muet')).toBe(0);
    await b.cliquer('seul fût 3');
    expect(await futJeu(b, 2, 'fut_jeu.solo')).toBe(1);
    await photo(b, 'batterie-seul');
    await b.cliquer('défaire');
    expect(await futJeu(b, 2, 'fut_jeu.solo')).toBe(0);
    await b.auMenu('fûts', MENU.futMuet, { ou: [0.3, 0.5 / 8] });
    expect(await futJeu(b, 0, 'fut_jeu.muet')).toBe(1);
    await b.cliquer('défaire');
    await b.cliquer('fûts', { ou: [0.3, 3.5 / 8] });
    expect(await b.app.page(`${ICI}.futs.choisi`)).toBe(3);
    // Les témoins s'allument à la frappe : le kick joue à chaque temps, dans le Drop (l'Intro, qu'on voit d'abord, le tait).
    await b.app.page(`(${ICI}.compose.choisir(2), 0)`);
    await b.image();
    await b.cliquer('lecture');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 6`);
    await b.attendre('un niveau au kick', `(${A}.niveaux.futs[${KIT}]?.[0] ?? -200) > -30`);
    await photo(b, 'batterie-lecture');
    await b.cliquer('lecture');
    await sansTravers(b);
    await b.sansReproche();
  });
});

describe('à l’œil', () => {
  for (const [nom, taille] of [
    ['petite', TAILLES.petite],
    ['grande', TAILLES.grande],
  ] as const)
    it(`à ${taille.join(' × ')} : rien de coupé, rien dehors`, async () => {
      const b = await ouvrir(`compose-futs-${nom}`, taille);
      await photo(b, `batterie-${taille.join('x')}`);
      await sansTravers(b, nom === 'petite');
      if (nom !== 'grande') return;
      await b.cliquer('lecture');
      await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 5`);
      const cout = await b.app.page<{ image: number; zones: Record<string, number> }>(`(async () => {
        const e = ${ICI}.ecran, [n, c, avant] = [e.images, e.cout, e.releve];
        await new Promise((ok) => setTimeout(ok, 2000));
        const zones = {};
        for (const [z, [fois, ms]] of Object.entries(e.releve))
          zones[z] = +((ms - (avant[z]?.[1] ?? 0)) / Math.max(fois - (avant[z]?.[0] ?? 0), 1)).toFixed(2);
        return { image: +((e.cout - c) / (e.images - n)).toFixed(2), zones };
      })()`);
      writeFileSync(
        join(BUILD, 'compose-batterie-vitesse.txt'),
        `${JSON.stringify(cout)} ms, à 2560 × 1440, en lecture\n`,
      );
      expect(cout.image).toBeLessThan(4);
      await b.cliquer('lecture');
      expect(await b.plaintes()).toEqual([]);
    });
});
