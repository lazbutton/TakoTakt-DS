// KNOBS debout, devant le vrai moteur : huit bras, un doigt ; on étouffe tout le morceau d'un geste, on le rend d'un autre, et
// BACK. Deux doigts sur deux molettes, la page quittée le doigt posé. Les photos : mac/build/bras-photos/knobs-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, type Projet, type Sorte } from '../../src/modele';
import { avecLesMacrosDOffice } from '../../src/modele/macros';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { morceau } from './bras-hasard';
import { ecouter } from './bras-sinus';
import { laDemoReprise } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `knobs-${nom}.png`));
};
const GENERAL = 7;
function aHuit(): Projet {
  let p = laDemoReprise();
  for (const sorte of ['melodie', 'basse', 'arpege'] as Sorte[])
    p = appliquer(p, { op: 'ajouter_piste', sorte }).projet;
  // Comme un morceau qu'on ouvre : chaque bras a déjà ses huit molettes.
  return avecLesMacrosDOffice(p);
}
async function ouvrir(nom: string, iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, { projet: aHuit() });
  await b.page(`${ETAT}.bras.aller('touch')`);
  await b.image();
  await b.toucher('geste KNOBS');
  await b.image();
  return b;
}
/** La moyenne de ce qui sort, en dB, sur deux mesures. */
async function sort(b: BrasOuverts): Promise<number> {
  await b.page('void (window.C = [])');
  await b.attendre('des niveaux', 'window.C.length > 120', 20_000);
  return b.page(`(() => { const l = window.C.slice(20).map((x) => 10 ** (x[${GENERAL}] / 20)); return 20 * Math.log10(l.reduce((a, v) => a + v, 0) / l.length); })()`); // prettier-ignore
}

describe('les huit molettes de tous les bras', () => {
  it('étouffent tout d’un geste, le rendent d’un autre ; un « défaire » chacun ; et BACK', async () => {
    const b = await ouvrir('knobs-huit');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    const depart = await morceau(b);
    await photographier(b, 'repos');
    await ecouter(b);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 4`);
    const avant = await sort(b);
    const q = await b.ou('molette CUTOFF');
    await b.doigts('touchStart', [[q.mx, q.my, 1]]);
    for (const d of [20, 60, 110, 170]) await b.doigts('touchMove', [[q.mx, q.my + d, 1]]);
    // Tenu : on l'entend, rien n'est écrit.
    expect(await morceau(b)).toBe(depart);
    const etouffe = await sort(b);
    await photographier(b, 'tenue');
    await b.doigts('touchEnd', []);
    expect(await morceau(b)).not.toBe(depart);
    await b.doigts('touchStart', [[q.mx, q.my, 1]]);
    for (const d of [20, 60, 110, 170]) await b.doigts('touchMove', [[q.mx, q.my - d, 1]]);
    await b.doigts('touchEnd', []);
    const rendu = await sort(b);
    writeFileSync(join(PHOTOS, 'knobs-son.txt'), `${JSON.stringify({ avant, etouffe, rendu })}\n`);
    // Le grave du kick passe sous TONE : mesuré, 4,8 dB de moins en tout, et à 0,3 dB près au retour.
    expect(etouffe).toBeLessThan(avant - 3);
    expect(Math.abs(rendu - avant)).toBeLessThan(1);
    await b.page(`(${ETAT}.atelier.annuler(), ${ETAT}.atelier.annuler())`);
    expect(await morceau(b)).toBe(depart);
    expect(await b.page(`${ETAT}.atelier.aAnnuler`)).toBeNull();
    // Deux doigts, deux molettes ; puis BACK.
    const r = await b.ou('molette DRIVE');
    await b.doigts('touchStart', [[q.mx, q.my, 1], [r.mx, r.my, 2]]); // prettier-ignore
    for (const k of [20, 50, 80]) await b.doigts('touchMove', [[q.mx, q.my + k, 1], [r.mx, r.my - k, 2]]); // prettier-ignore
    await photographier(b, 'deux-doigts');
    await b.doigts('touchEnd', []);
    expect(await morceau(b)).not.toBe(depart);
    await b.toucher('BACK');
    await photographier(b, 'back');
    expect(await b.page(`${ETAT}.ecran.cibles.some((c) => c.nom === 'BACK')`)).toBe(false);
    await b.page(`(() => { const a = ${ETAT}.atelier; while (a.aAnnuler !== null) a.annuler(); })()`);
    expect(await morceau(b)).toBe(depart);
  });
  it('la page quittée, le mode changé, le doigt posé : rien ne reste tenu, et il ne reprend rien', async () => {
    const b = await ouvrir('knobs-lache');
    for (const partir of [`bras.aller('mix')`, `bras.aller('steps')`]) {
      await b.page(`${ETAT}.bras.aller('touch')`);
      await b.image();
      const q = await b.ou('molette CUTOFF');
      await b.doigts('touchStart', [[q.mx, q.my, 1]]);
      await b.doigts('touchMove', [[q.mx, q.my + 40, 1]]);
      await b.page(`${ETAT}.${partir}`);
      await b.image();
      expect(await b.page(`${ETAT}.atelier.essai`), partir).toBeNull();
      const la = await morceau(b);
      await b.doigts('touchMove', [[q.mx, q.my + 120, 1]]);
      await b.doigts('touchEnd', []);
      expect(await morceau(b), partir).toBe(la);
      await b.page(`${ETAT}.atelier.annuler()`);
      expect(await b.page(`${ETAT}.atelier.aAnnuler`), partir).toBeNull();
    }
  });
  it('tient sur le plus petit iPhone', async () => {
    const b = await ouvrir('knobs-petit', IPHONES.petit);
    await photographier(b, 'petit');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
  });
});
