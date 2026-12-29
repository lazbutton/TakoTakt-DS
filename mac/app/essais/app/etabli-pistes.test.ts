// Les pistes, le plan et les annonces de l'établi (S414), devant le vrai moteur, à 844 × 390 : le « + » ouvre la feuille,
// une piste s'ajoute, une autre se double, une s'ôte, ⌘Z trois fois rend le morceau d'avant et son son ; à huit pistes
// rien ne défile ; le plan mène à chacune de ses pages en un toucher. Les photos vont dans mac/build/etabli-photos/,
// à côté des planches Tracks…, Eight… et Plan… de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETABLI } from '../../src/interface/textes/etabli';
import { ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { ARPEGE, BASSE, s } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
/** Un silence, en décibels : sous cette crête, la tranche ne s'entend pas. */
const SILENCE = -80;

const places = (e: EtabliOuvert): Promise<number[]> => e.page(`[...${ETAT}.atelier.places]`);
const morceau = (e: EtabliOuvert): Promise<string> => e.page(`JSON.stringify(${ETAT}.atelier.projet)`);
const choix = (e: EtabliOuvert): Promise<string | null> => e.page(`${ETAT}.etabli.choix`);
/** La plus haute crête de la tranche sur une centaine de relevés, plus d'un tour de motif. */
async function niveau(e: EtabliOuvert, tranche: number): Promise<number> {
  await e.page('window.oublier()');
  return e.attendre<number>('cent relevés du moteur', `window.releves.length >= 100 && window.haut(${tranche}, 100)`);
}
/** Ouvre la feuille des pistes et touche ce qui porte ce sélecteur. */
async function dansLaFeuille(e: EtabliOuvert, selecteur: string): Promise<void> {
  if ((await choix(e)) !== 'pistes') await e.nom(ETABLI.dire.plus);
  const [x, y] = await e.attendre<[number, number]>(
    selecteur,
    `(() => { const b = document.querySelector(${s(selecteur)}); if (!b) return null;
      const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`,
  );
  await e.doigt(x, y);
}
/** Ce dessin passe sur un grand écran de la page. */
const annoncee = (e: EtabliOuvert, dessin: string): Promise<unknown> =>
  e.attendre(
    `l’annonce « ${dessin} »`,
    `(() => { const p = ${ETAT}.briques.passage;
      return p?.ecran === ${s(dessin)} && ${ETAT}.briques.posees.some((b) => b.id === p.sur && b.ou === 'etabli'); })()`,
  );

describe('les pistes, le plan et les annonces', () => {
  it('ajouter, doubler, retirer, puis ⌘Z trois fois : le morceau d’avant, au moteur aussi', async () => {
    const e = await ouvrirEtabli('pistes', TAILLES.iphone);
    const avant = await morceau(e);
    expect(await places(e)).toHaveLength(5);
    await e.nom(ETABLI.dire.lire);
    await e.attendre('la lecture', 'window.ici?.lecture === 1');
    expect(await niveau(e, BASSE)).toBeGreaterThan(SILENCE);

    await e.nom(ETABLI.dire.plus);
    await e.attendre('la feuille', `document.querySelector('[data-feuille="pistes"] [data-instrument]') !== null`);
    expect(await e.page(`document.querySelectorAll('[data-instrument]').length`)).toBe(8);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'iphone-pistes');

    // Une piste de plus : Strings, à son dessin. Elle est choisie, la feuille se referme, et elle l'annonce.
    await dansLaFeuille(e, '[data-instrument="cordes"]');
    await e.attendre('six pistes', `${ETAT}.atelier.places.length === 6`);
    expect(await choix(e)).toBeNull();
    await annoncee(e, 'annonce-pousse');
    await photographier(e, 'iphone-annonce');

    // L'Arpège, doublé : son double s'entend sur sa tranche.
    await e.piste(3);
    await dansLaFeuille(e, '[data-acte="dupliquer"]');
    await e.attendre('sept pistes', `${ETAT}.atelier.places.length === 7`);
    const double = await e.page<number>(`${ETAT}.atelier.piste`);
    expect(double).not.toBe(ARPEGE);
    expect(await niveau(e, double)).toBeGreaterThan(SILENCE);

    // La Basse, ôtée : elle se tait ; la feuille reste ouverte.
    await e.piste(2);
    await dansLaFeuille(e, '[data-acte="retirer"]');
    await e.attendre('six pistes', `${ETAT}.atelier.places.length === 6`);
    expect(await choix(e)).toBe('pistes');
    await e.nom(ETABLI.fermer);
    await e.page('window.oublier()');
    await e.attendre('la Basse tue', `window.releves.length >= 100 && window.haut(${BASSE}, 40) < ${SILENCE}`);

    await e.annuler();
    await e.annuler();
    await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));
    expect(await niveau(e, BASSE)).toBeGreaterThan(SILENCE);
    expect(await niveau(e, double)).toBeLessThan(SILENCE);
  });

  it('à huit pistes rien ne défile, et une de plus annonce le plateau', async () => {
    const e = await ouvrirEtabli('pistes-huit', TAILLES.iphone);
    for (const [instrument, n] of [
      ['cordes', 6],
      ['voix', 7],
      ['samples', 8],
    ] as const) {
      await dansLaFeuille(e, `[data-instrument="${instrument}"]`);
      await e.attendre(`${n} pistes`, `${ETAT}.atelier.places.length === ${n}`);
    }
    // Le morceau a sa piste un instant avant l'écran : on mesure ce qu'on voit, deux images plus tard.
    await e.attendre('les huit à l’écran', `document.querySelectorAll('.pistes .vignette').length === 8`);
    await e.page(`new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(null))))`);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'iphone-huit');

    await e.nom(ETABLI.dire.plus);
    expect(await e.page(`document.querySelectorAll('[data-instrument][data-plein="true"]').length`)).toBe(8);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, 'iphone-pistes-pleines');
    await dansLaFeuille(e, '[data-instrument="melodie"]');
    await e.attendre('la feuille refermée', `${ETAT}.etabli.choix === null`);
    expect(await places(e)).toHaveLength(8);
    await annoncee(e, 'annonce-plateau');
  });

  it('une annonce ne couvre pas l’écran qu’on est en train de régler', async () => {
    const e = await ouvrirEtabli('pistes-annonce', TAILLES.iphone);
    // SOUND s'ouvre sur PICK : l'iris est à TONE.
    await e.nom(ETAPES_DU_SON.tone);
    const iris = await e.brique('iris');
    const ou = (): Promise<string | null> => e.page(`${ETAT}.briques.ouPasser('iris')`);
    expect(await ou()).toBe('iris');
    const doigt = [{ x: iris.x + iris.l / 8, y: iris.y + iris.h * 0.8 }];
    await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: doigt });
    expect(await ou()).not.toBe('iris');
    await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(await ou()).toBe('iris');
  });

  it('le plan mène à chacune de ses pages en un toucher', async () => {
    const e = await ouvrirEtabli('pistes-plan', TAILLES.iphone);
    await e.nom(ETABLI.dire.plan);
    await e.attendre('le plan', `document.querySelector('[data-feuille="plan"] [data-mene]') !== null`);
    const pages = await e.page<string[]>(`[...document.querySelectorAll('[data-mene]')].map((b) => b.dataset.mene)`);
    expect(pages).toEqual(expect.arrayContaining(['song', 'compose', 'sound', 'mix', 'live']));
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'iphone-plan');
    for (const page of pages) {
      if ((await choix(e)) !== 'plan') await e.nom(ETABLI.dire.plan);
      await dansLePlan(e, page);
      expect(await choix(e), page).toBeNull();
      expect(await e.page(`${ETAT}.etabli.section`), page).toBe(page.split('.')[0]);
    }
  });

  it('sur le Mac, la feuille, huit pistes et le plan', async () => {
    const e = await ouvrirEtabli('pistes-mac', TAILLES.mac);
    await e.nom(ETABLI.dire.plus);
    await e.attendre('la feuille', `document.querySelector('[data-instrument]') !== null`);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, 'mac-pistes');
    await e.nom(ETABLI.dire.plan);
    await e.attendre('le plan', `document.querySelector('[data-mene]') !== null`);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, 'mac-plan');
  });
});

async function dansLePlan(e: EtabliOuvert, page: string): Promise<void> {
  const [x, y] = await e.attendre<[number, number]>(
    `la page « ${page} » du plan`,
    `(() => { const b = document.querySelector('[data-mene=${s(page)}]'); if (!b) return null;
      const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`,
  );
  await e.doigt(x, y);
}
