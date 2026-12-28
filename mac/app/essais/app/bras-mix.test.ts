// MIX debout, devant le vrai moteur (S532) : huit doigts sur huit tranches les tiennent toutes, sans rien écrire avant de se
// lever, puis un « défaire » chacune ; couper et écouter seul pendant qu'on en tient ; des gestes au hasard. Les photos :
// mac/build/bras-photos/mix-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, BATTERIE, lesPistes, type Projet, type Sorte } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';
import { BASSE, laDemoReprise } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `mix-${nom}.png`));
};
function aHuit(): Projet {
  let p = laDemoReprise();
  for (const sorte of ['melodie', 'basse', 'arpege'] as Sorte[])
    p = appliquer(p, { op: 'ajouter_piste', sorte }).projet;
  return p;
}
const aDeux = (): Projet =>
  lesPistes(laDemoReprise())
    .map((x) => x.tranche)
    .filter((t) => t !== BASSE && t !== BATTERIE)
    .reduce((p, tranche) => appliquer(p, { op: 'retirer_piste', tranche }).projet, laDemoReprise());

async function ouvrir(nom: string, projet: Projet, iphone: IPhone = IPHONES.pro): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, { projet });
  await b.page(`${ETAT}.bras.aller('mix')`);
  await b.image();
  return b;
}
const volumes = (b: BrasOuverts, ou: 'projet' | 'essai' = 'projet'): Promise<number[]> =>
  b.page(`${ETAT}.atelier.places.map((t) => ${ETAT}.atelier.${ou}.pistes[t].tranche['tranche.volume'] ?? 0)`);
/** Les crêtes d'une tranche, telles que le moteur les dit, pendant quelques relevés. */
async function crete(b: BrasOuverts, tranche: number): Promise<number> {
  await b.page('void (window.C = [])');
  await b.attendre('des niveaux', 'window.C.length > 40', 20_000);
  return b.page(`Math.max(...window.C.slice(10).map((l) => l[${tranche}]))`);
}

describe('le mixage, debout', () => {
  it('huit doigts sur huit tranches les tiennent toutes ; levés, un « défaire » chacune', async () => {
    const b = await ouvrir('mix-huit', aHuit());
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await b.page(`(() => { window.C = []; window.atelier.moteur.recevoir((lot) => { for (const m of lot)
      if (m.type === 'niveaux') window.C.push(m.tranches.map((t) => Math.max(t.crete_g, t.crete_d))); }); })()`);
    const [avant, siens] = [await morceau(b), await volumes(b)];
    expect(siens.length).toBe(8);
    await b.page(`${ETAT}.atelier.lire()`);
    const haut = await crete(b, BASSE);
    // Posés n'importe où, ils ne font rien sauter : rien ne s'écrit, rien ne s'essaie.
    const doigts = (quoi: string): Promise<unknown> =>
      b.page(`(() => { const e = ${ETAT}.ecran; const q = (i) => e.cibles.find((c) => c.nom === 'volume ' + (i + 1));
        for (let i = 0; i < 8; i++) { const c = q(i), x = c.x + c.l / 2, y0 = c.y + 60; ${quoi} } })()`);
    await doigts('e.doigts.poser(i, x, y0);');
    expect(await b.page(`${ETAT}.ecran.doigts.nombre`)).toBe(8);
    expect([await morceau(b), await b.page(`${ETAT}.atelier.essai`)]).toEqual([avant, null]);
    // Tous ensemble, l'un après l'autre, vingt fois : on l'entend, rien n'est écrit.
    for (let k = 1; k <= 20; k++) await doigts(`e.doigts.bouger(i, x, y0 + ${k} * (i % 2 ? 1.5 : 2));`);
    await b.image();
    const essai = await volumes(b, 'essai');
    expect(essai.every((v, i) => v < (siens[i] ?? 0) - 3)).toBe(true);
    expect(await morceau(b)).toBe(avant);
    const bas = await crete(b, BASSE);
    const [de, a] = [siens[1] ?? 0, essai[1] ?? 0];
    expect(Math.abs(bas - haut - (a - de))).toBeLessThan(3);
    await photographier(b, 'huit-doigts');
    // L'un d'eux se lève : les autres tiennent toujours, au même endroit.
    await b.page(`${ETAT}.ecran.doigts.lever(0)`);
    expect((await volumes(b))[0]).toBe(essai[0]);
    expect((await volumes(b)).slice(1)).toEqual(siens.slice(1));
    expect(await volumes(b, 'essai')).toEqual(essai);
    await doigts('if (i > 0) e.doigts.lever(i);');
    await b.image();
    expect(await volumes(b)).toEqual(essai);
    expect(await b.page(`${ETAT}.atelier.essai`)).toBeNull();
    // Un « défaire » par doigt, le dernier levé d'abord.
    for (let i = 7; i >= 0; i--) {
      await b.toucher('défaire');
      expect(await volumes(b)).toEqual(essai.map((v, k) => (k < i ? v : siens[k])));
    }
    expect(await morceau(b)).toBe(avant);
    writeFileSync(join(PHOTOS, 'mix-tenu.txt'), `la Basse descendue de ${(de - a).toFixed(1)} dB s'entend ${(haut - bas).toFixed(1)} dB plus bas, le doigt encore posé\n`); // prettier-ignore
  });

  it('couper et écouter seul, un « défaire » chacun, sans lâcher le volume qu’on tient', async () => {
    const b = await ouvrir('mix-couper', laDemoReprise());
    const avant = await morceau(b);
    for (const nom of ['couper 2', 'seul 2']) {
      await b.toucher(nom);
      expect(await morceau(b)).not.toBe(avant);
      await b.toucher('défaire');
      expect(await morceau(b)).toBe(avant);
    }
    const [q, m] = [await b.ou('volume 1'), await b.ou('couper 2')];
    await b.doigts('touchStart', [[q.mx, q.my, 1]]);
    await b.doigts('touchMove', [[q.mx, q.my + 60, 1]]);
    await b.image();
    const tenu = await volumes(b, 'essai');
    expect(tenu[0]).toBeLessThan(-3);
    await b.page(`(() => { const e = ${ETAT}.ecran, p = e.place; const [x, y] = [${m.mx} / p.s - p.x0, ${m.my} / p.s - p.y0];
      e.doigts.poser(9, x, y); e.doigts.lever(9); })()`);
    expect(await volumes(b, 'essai')).toEqual(tenu);
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'tranche.muet' })).toBe(1);
    await b.doigts('touchEnd', []);
    await b.image();
    expect((await volumes(b))[0]).toBe(tenu[0]);
    await b.toucher('défaire');
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
    // Un toucher choisit le bras et n'écrit rien ; la pieuvre du haut aussi.
    await b.toucher('volume 3');
    expect(await b.page(`${ETAT}.bras.place`)).toBe(3);
    await b.toucher('dessin');
    expect(await morceau(b)).toBe(avant);
    // Tenu, puis la page quittée : il s'écrit là où il est.
    await b.doigts('touchStart', [[q.mx, q.my, 1]]);
    await b.doigts('touchMove', [[q.mx, q.my + 40, 1]]);
    await b.image();
    await b.page(`${ETAT}.bras.passerEn('compo')`);
    await b.attendre('écrit', `${ETAT}.atelier.essai === null && ${ETAT}.atelier.aAnnuler !== null`);
    expect((await volumes(b))[0]).toBeLessThan(-1);
    await b.doigts('touchEnd', []);
  });

  for (const [nom, iphone] of [
    ['pro', IPHONES.pro],
    ['petit', IPHONES.petit],
  ] as const)
    it(`quatre mille gestes au hasard, ${nom}`, { timeout: 120_000 }, async () => {
      const b = await ouvrir(`mix-hasard-${nom}`, aHuit(), iphone);
      const bilan = await auHasard(b, 'mix', BASSE, 4000);
      expect(bilan.erreurs).toEqual([]);
      expect(b.journal()).not.toMatch(/Erreur|TypeError/);
      expect([await b.hors(), await b.petites()]).toEqual([[], []]);
      // Rien n'est resté en l'air : ce qu'on entend est ce qui est écrit.
      expect(await b.page(`${ETAT}.atelier.essai`)).toBeNull();
      writeFileSync(join(PHOTOS, `mix-cout-${nom}.txt`), `${bilan.ms.toFixed(2)} ms\n`);
    });

  it('les photos, à deux et à huit pistes', async () => {
    const b = await ouvrir('mix-photos', aHuit());
    await b.toucher('couper 5');
    await b.toucher('volume 2');
    await b.page(`${ETAT}.atelier.regler({ tranche: ${BASSE}, rang: 0, id: 'tranche.volume' }, -90)`);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 6`);
    await photographier(b, 'huit');
    const deux = await ouvrir('mix-photos-deux', aDeux());
    await deux.toucher('seul 1');
    expect((await deux.cibles()).filter((q) => q.nom.startsWith('volume')).length).toBe(2);
    await photographier(deux, 'deux');
    const petit = await ouvrir('mix-photos-petit', aHuit(), IPHONES.petit);
    await photographier(petit, 'petit');
    expect([await petit.hors(), await petit.petites()]).toEqual([[], []]);
  });
});
