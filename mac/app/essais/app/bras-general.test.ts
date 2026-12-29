// Le général debout, devant le vrai moteur : la feuille MASTER de MIX. Ce qu'on règle s'entend et ne fait qu'un « défaire » ;
// rien ne part trop fort sous un doigt ; les retours, leur chaîne, un écho qu'on a perdu ; des gestes au hasard ; les photos
// (mac/build/bras-photos/general-…).
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { appliquer } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';
import { plein } from './bras-tailles';
import { BASSE, laDemoReprise } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `general-${nom}.png`));
};
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore
const [ECHO, REVERBE, GENERAL] = [5, 6, 7];
const a = (tranche: number, id: IdReglage, rang = 0) => ({ tranche, rang, id });

async function ouvrir(nom: string, projet = laDemoReprise(), iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, { projet });
  await b.page(`${ETAT}.bras.aller('mix')`);
  await b.image();
  await b.toucher('MASTER');
  await b.page(`(() => { window.C = []; window.atelier.moteur.recevoir((lot) => { for (const m of lot)
    if (m.type === 'niveaux') window.C.push(m.tranches.map((t) => Math.max(t.crete_g, t.crete_d))); }); })()`);
  return b;
}
/** La plus haute crête d'une tranche, telle que le moteur la dit, pendant deux mesures. */
async function crete(b: BrasOuverts, tranche: number): Promise<number> {
  // Ce qu'on vient de changer a pris : un quart de seconde de relevés, qu'on ne compte pas.
  await b.page('void (window.C = [])');
  await b.attendre('des niveaux', 'window.C.length > 250', 30_000);
  return b.page(`Math.max(...window.C.slice(30).map((l) => l[${tranche}]))`);
}

describe('le général, debout', () => {
  it('VOLUME se prend où il est, s’arrête à 0 dB, et ne fait qu’un « défaire » ; CEILING tient ce qui sort', async () => {
    const b = await ouvrir('general-volume');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    const avant = await morceau(b);
    await b.page(`${ETAT}.atelier.lire()`);
    const haut = await crete(b, GENERAL);
    const volume = a(GENERAL, 'tranche.volume');
    // Un doigt posé ne bouge rien ; glissé à gauche, il baisse.
    await b.toucher('réglage niveau general');
    expect(await b.valeur(volume)).toBe(0);
    await b.glisser('réglage niveau general', -45);
    const bas = await b.valeur(volume);
    expect(bas).toBeLessThan(-6);
    expect(await crete(b, GENERAL)).toBeLessThan(haut - 4);
    // Jeté tout à droite, il s'arrête à 0 dB. Repris de là, il peut monter : c'est un second geste, exprès.
    await b.glisser('réglage niveau general', 160);
    expect(await b.valeur(volume)).toBe(0);
    await b.glisser('réglage niveau general', 160);
    expect(await b.valeur(volume)).toBeGreaterThan(0);
    // Sur le dessin, le même.
    await b.glisser('dessin', -180);
    expect(await b.valeur(volume)).toBeLessThan(0);
    for (let i = 0; i < 4; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);

    await b.glisser('réglage plafond', -160);
    expect(await b.valeur(a(GENERAL, 'general.plafond'))).toBe(-12);
    expect(await crete(b, GENERAL)).toBeLessThanOrEqual(-11.9);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
    expect(plaintes(b)).toEqual([]);
  });

  it('un effet sur le général s’entend ; il se règle, s’éteint, s’ôte, un « défaire » chacun', async () => {
    const b = await ouvrir('general-effet');
    const avant = await morceau(b);
    await b.page(`${ETAT}.atelier.lire()`);
    const haut = await crete(b, GENERAL);
    await b.toucher('choisir un effet');
    await b.toucher('prendre fx_filtre');
    await b.toucher('fini');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('general');
    const coupure = (await b.cibles()).find((q) => q.nom.startsWith('réglage fx_filtre.coupure'))?.nom ?? '';
    await b.glisser(coupure, -160);
    expect(await b.valeur(a(GENERAL, 'fx_filtre.coupure'))).toBeLessThan(40);
    expect(await crete(b, GENERAL)).toBeLessThan(haut - 10);
    // Tenu, il s'éteint : le son revient.
    await b.tenir('effet 1');
    expect(await b.valeur(a(GENERAL, 'emplacement.actif'))).toBe(0);
    expect(await crete(b, GENERAL)).toBeGreaterThan(haut - 6);
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
    expect(plaintes(b)).toEqual([]);
  });

  it('ECHO : ses répétitions durent ; son niveau, MUTE et SOLO ; à deux doigts, un « défaire » chacun', async () => {
    const b = await ouvrir('general-echo');
    await b.toucher('sortie echo');
    const avant = await morceau(b);
    /** Combien de relevés l'écho sonne encore, la lecture arrêtée. */
    const queue = async (): Promise<number> => {
      await b.page(`${ETAT}.atelier.lire()`);
      await b.page('void (window.C = [])');
      await b.attendre('deux mesures', 'window.C.length > 200', 30_000);
      await b.page(`(() => { ${ETAT}.atelier.arreter(); window.C = []; })()`);
      await b.attendre('la suite', 'window.C.length > 40', 30_000);
      await b.attendre('l’écho se tait', `window.C.slice(-20).every((l) => l[${ECHO}] < -60)`, 60_000);
      return b.page(`window.C.findLastIndex((l) => l[${ECHO}] >= -60)`);
    };
    const retour = (await b.cibles()).find((q) => q.nom.startsWith('réglage echo.retour'))?.nom ?? '';
    await b.glisser(retour, -160);
    const courte = await queue();
    await b.glisser(retour, 70);
    expect(await b.valeur(a(ECHO, 'echo.retour'))).toBeGreaterThan(40);
    expect(await queue()).toBeGreaterThan(2 * courte + 20);
    for (let i = 0; i < 2; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);

    await b.page(`${ETAT}.atelier.lire()`);
    await b.toucher('MUTE');
    expect(await b.valeur(a(ECHO, 'tranche.muet'))).toBe(1);
    await b.toucher('MUTE');
    // Écouté seul, il fait taire le son direct des pistes, qui l'alimentent toujours : la règle du Mac.
    const sec = await crete(b, GENERAL);
    await b.toucher('SOLO');
    expect(await b.valeur(a(ECHO, 'tranche.solo'))).toBe(1);
    expect(await crete(b, GENERAL)).toBeLessThan(sec - 3);
    expect(await crete(b, ECHO)).toBeGreaterThan(-60);
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);

    const [n, t] = [await b.ou('réglage niveau echo'), await b.ou(retour)];
    const doigts = (k: number) => [[n.mx - 5 * k, n.my, 1] as const, [t.mx + 4 * k, t.my, 2] as const];
    await b.doigts('touchStart', doigts(0));
    for (let k = 1; k <= 8; k++) await b.doigts('touchMove', doigts(k));
    expect(await morceau(b)).toBe(avant);
    await b.doigts('touchEnd', []);
    await b.image();
    expect(await morceau(b)).not.toBe(avant);
    await b.toucher('défaire');
    expect(await morceau(b)).not.toBe(avant);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
    expect(plaintes(b)).toEqual([]);
  });

  it('un morceau sans écho se le voit offrir, d’un toucher', async () => {
    const sans = appliquer(laDemoReprise(), { op: 'poser_effet', tranche: REVERBE, emplacement: 0, effet: null });
    const b = await ouvrir('general-sans', sans.projet);
    await b.toucher('sortie reverbe');
    await photo(b, 'sans-reverbe');
    await b.toucher('choisir un effet');
    expect(await b.page(`${ETAT}.atelier.projet.retours[1].effets[0]?.sorte`)).toBe('reverbe');
    expect((await b.cibles()).some((q) => q.nom.startsWith('réglage reverbe.'))).toBe(true);
    await b.toucher('défaire');
    expect(await b.page(`${ETAT}.atelier.projet.retours[1].effets[0]`)).toBe(null);
    expect(plaintes(b)).toEqual([]);
  });

  for (const [nom, iphone] of [
    ['petit', IPHONES.petit],
    ['grand', IPHONES.grand],
  ] as const)
    it(`quatre mille gestes au hasard, ${nom} ; les photos`, { timeout: 120_000 }, async () => {
      const b = await ouvrir(`general-hasard-${nom}`, plein(), iphone);
      await photo(b, `master-${nom}`);
      await b.toucher('sortie echo');
      await photo(b, `echo-${nom}`);
      await b.page(`${ETAT}.bras.fermer()`);
      const bilan = await auHasard(b, 'mix', BASSE, 4000, 7, 'general');
      expect(bilan.erreurs).toEqual([]);
      // Rien n'est resté en l'air, et la feuille tient encore.
      expect(await b.page(`${ETAT}.atelier.essai`)).toBeNull();
      expect([await b.hors(), await b.petites()]).toEqual([[], []]);
      expect(plaintes(b)).toEqual([]);
    });
});
