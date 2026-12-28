// L'iPhone dans la main (S450), devant le vrai moteur. Aux cinq tailles de téléphone de la maquette, huit pistes : chaque
// section tient sans défiler, et chaque page s'atteint en deux touchers par le plan. À 844 × 390 : un nom se tape au
// clavier du téléphone, et la vibration se coupe. Les photos : mac/build/etabli-photos/iphone-main-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_IPHONE as I } from '../../src/interface/textes/etabli-iphone';
import { ETABLI_SONG as T } from '../../src/interface/textes/etabli-song';
import { appliquer, type Projet, type Sorte } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { laDemoReprise, s } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const ETAT = 'window.etabliOuvert';
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

/** Les téléphones de la maquette, l'iPhone de l'essai mis à part : un 14 Pro dans ses marges, un mini, un SE, un Pro Max. */
const TELEPHONES = [TAILLES.iphone, [734, 372], [712, 354], [667, 375], [932, 430]] as const;

/** Le morceau le plus large que la colonne des pistes ait à tenir : huit. */
function huitPistes(): Projet {
  let p = laDemoReprise();
  for (const sorte of ['melodie', 'arpege', 'accords'] satisfies Sorte[]) {
    p = appliquer(p, { op: 'ajouter_piste', sorte }).projet;
  }
  return p;
}

const choix = (e: EtabliOuvert): Promise<string | null> => e.page(`${ETAT}.etabli.choix`);
/** Ouvre le plan (le premier toucher) et touche cette page (le second). */
async function parLePlan(e: EtabliOuvert, page: string): Promise<void> {
  await e.nom(ETABLI.dire.plan);
  const [x, y] = await e.attendre<[number, number]>(
    `la page « ${page} » du plan`,
    `(() => { const b = document.querySelector('[data-mene=${s(page)}]'); if (!b) return null;
      const r = b.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`,
  );
  await e.doigt(x, y);
}

describe('l’iPhone dans la main', () => {
  for (const taille of TELEPHONES) {
    const nom = `${taille[0]}x${taille[1]}`;
    it(`à ${nom} : sans défiler, chaque page en deux touchers`, async () => {
      const e = await ouvrirEtabli(`main-${nom}`, taille, { projet: huitPistes(), doigt: true });
      const fautes: string[] = [];
      for (const section of ['song', 'compose', 'sound', 'mix', 'live'] as const) {
        await e.section(section);
        fautes.push(...(await e.debordements()).map((d) => `${section} : ${d}`));
        await photographier(e, `iphone-main-${nom}-${section}`);
      }
      await e.nom(ETABLI.dire.plan);
      await e.attendre('le plan', `document.querySelector('[data-mene]') !== null`);
      const pages = await e.page<string[]>(`[...document.querySelectorAll('[data-mene]')].map((b) => b.dataset.mene)`);
      fautes.push(...(await e.debordements()).map((d) => `plan : ${d}`));
      await photographier(e, `iphone-main-${nom}-plan`);
      await e.nom(ETABLI.dire.plan);
      for (const page of pages) {
        if (!page.includes('.')) continue;
        await parLePlan(e, page);
        const [section, ...reste] = page.split('.');
        expect(await choix(e), page).toBeNull();
        expect(await e.page(`${ETAT}.etabli.section`), page).toBe(section);
        fautes.push(...(await e.debordements()).map((d) => `${page} : ${d}`));
        // Ce qu'on a demandé est à l'écran : son nom est allumé, ou son dessin y est.
        const la = await e.page<string[]>(
          `[...document.querySelectorAll('.etabli-page [role=tab][aria-selected=true], .etabli-page [data-pose]')]
             .map((x) => x.getAttribute('aria-label') ?? x.dataset.pose)`,
        );
        if (la.length === 0) fautes.push(`${page} : rien à l’écran (${reste.join('.')})`);
      }
      expect(fautes).toEqual([]);
    });
  }

  it('un nom se tape au clavier, la vibration se coupe', async () => {
    const e = await ouvrirEtabli('main-clavier', TAILLES.iphone);
    await e.section('song');
    await e.nom(T.nom);
    await e.nom(I.dire.taper);
    await e.attendre('le champ, pris en main', `document.activeElement?.tagName === 'INPUT'`);
    await photographier(e, 'iphone-main-clavier');
    expect(await e.cibles()).toEqual([]);
    expect(await e.debordements()).toEqual([]);
    // Ce que le champ a sélectionné est remplacé ; Entrée l'écrit.
    await e.commande('Input.insertText', { text: 'Night bus' });
    await e.commande('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await e.attendre('le morceau renommé', `${ETAT}.atelier.titre === 'Night bus'`);
    await e.attendre('le champ rendu', `document.querySelector('input') === null`);
    // CANCEL ne change rien, et ne ferme pas le morceau.
    await e.nom(I.dire.taper);
    await e.commande('Input.insertText', { text: 'No' });
    await e.nom(I.annuler);
    await e.attendre('le champ rendu', `document.querySelector('input') === null`);
    expect(await e.page(`${ETAT}.atelier.titre`)).toBe('Night bus');

    // La vibration : SCREEN, à la place de CLOCK ; elle part allumée, se coupe, et s'en souvient.
    await e.nom(T.ecran);
    await e.nom(I.dire.vibrer);
    expect(await e.page(`localStorage.getItem('etabli.vibration')`)).toBe('non');
    await photographier(e, 'iphone-main-vibration');
    expect(await e.cibles()).toEqual([]);
    expect(await e.debordements()).toEqual([]);
    await e.nom(I.dire.vibrer);
    expect(await e.page(`localStorage.getItem('etabli.vibration')`)).toBe('oui');
  });
});
