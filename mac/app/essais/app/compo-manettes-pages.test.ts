// Les pages Contrôleurs de la fenêtre à deux modes (S112, feuilles/manettes/compo/). Dans la galerie : chaque page
// ouverte par { page }, en Compo et en Live, à trois tailles, sans rien qui sorte ni qui se recouvre, et sans rien qui
// grandisse dans une grande fenêtre. Dans l'app entière, devant le vrai moteur et deux faux appareils : la pastille de la
// barre, les onglets, les dessins qui suivent les appareils (ou montrent ce qu'ils prendraient), et les deux réglages
// qui ne sont plus là, restés dans la fenêtre d'aujourd'hui. Aucun port MIDI ne s'ouvre. Les vues contre leurs
// planches : compo-vues.test.ts (-t Controleurs).
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { MANETTES_PAGES } from '../../src/interface/textes/manettes-pages';
import { apc, minilab } from '../unitaires/duo';
import { ouvrirCompoDuo, type CompoDuo } from './compo-duo';
import { BUILD, s, toutFermer } from './parcours';

const T = MANETTES_PAGES;
const R = T.reglages;
const PAGES = ['duo', 'apc', 'minilab', 'bcr', 'reglages'];
const TAILLES = [
  [1180, 760],
  [1440, 900],
  [2560, 1440],
] as const;
/** La taille de la carte des planches. */
const CARTE = { largeur: 1408, hauteur: 818 };

/**
 * Ce qui sort ou se recouvre dans la feuille : un élément qu'on touche hors de la fenêtre ou caché par un autre, quoi
 * que ce soit hors de sa carte, deux textes l'un sur l'autre, un mot coupé. Les textes posés sur un dessin sont à lui :
 * ses repères et ses commandes se superposent exprès.
 */
const FAUTES = `(() => {
  const feuille = document.querySelector('[data-feuille="manettes"]');
  const dedans = (r, c) => r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1;
  const nom = (e) => (e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).trim().slice(0, 40);
  const fautes = [];
  for (const e of feuille.querySelectorAll('button, [role=radio], [role=switch], input')) {
    const r = e.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) fautes.push('dehors : ' + nom(e));
    const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!(e.contains(vu) || vu?.contains(e))) fautes.push('caché : ' + nom(e));
  }
  const carte = feuille.querySelector('[data-page]').getBoundingClientRect();
  if (!dedans(carte, { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) fautes.push('la carte sort');
  for (const e of feuille.querySelectorAll('[data-page] *')) {
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && !dedans(r, carte)) fautes.push('hors de la carte : ' + e.tagName + ' ' + nom(e));
  }
  const textes = [];
  const marche = document.createTreeWalker(feuille, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n !== null; n = marche.nextNode()) {
    const e = n.parentElement;
    if (n.textContent.trim() === '' || e.closest('[data-dessin]') !== null) continue;
    const plage = document.createRange();
    plage.selectNodeContents(n);
    for (const r of plage.getClientRects()) textes.push({ e, r, quoi: n.textContent.trim().slice(0, 30) });
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).overflow === 'hidden')
      fautes.push('coupé : ' + n.textContent.trim());
  }
  for (let i = 0; i < textes.length; i++)
    for (let j = i + 1; j < textes.length; j++) {
      const [a, b] = [textes[i], textes[j]];
      if (a.e === b.e) continue;
      const large = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const haut = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      // Deux lignes qui se suivent se touchent d'un pixel ou deux : leurs boîtes débordent leurs lettres.
      if (large > 1 && haut > 3) fautes.push('l’un sur l’autre : ' + a.quoi + ' / ' + b.quoi);
    }
  return fautes;
})()`;

const PAGE_MONTREE = `document.querySelector('[data-feuille="manettes"] [data-page]')?.dataset.page ?? null`;

describe('dans la galerie, par { page }, en Compo et en Live, à trois tailles', () => {
  const DOSSIER = join(BUILD, `compo-manettes-pages-${process.pid}`);
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  it.each(TAILLES)('à %i × %i, chaque page tient dans sa carte, sans rien l’un sur l’autre', async (l, h) => {
    await g.ouvrir('compo-ControleursDuo', l, h);
    await g.executer(POSEE);
    for (const mode of ['compo', 'live']) {
      await g.executer(`window.compo.modes.aller(${s(mode)})`);
      for (const page of PAGES) {
        await g.executer(
          `(async () => { const c = window.compo; c.lieux.fermer(); await new Promise((ok) => setTimeout(ok, 30)); c.lieux.ouvrir('manettes', { page: ${s(page)} }); await new Promise((ok) => setTimeout(ok, 120)); })()`,
        );
        expect(await g.executer(PAGE_MONTREE)).toBe(page);
        await g.photographier(join(DOSSIER, `${page}-${mode}-${l}-${h}.png`), l, h);
        expect(await g.executer(FAUTES), `${page} en ${mode} à ${l} × ${h}`).toEqual([]);
        // La carte se réduit dans une petite fenêtre, et garde sa taille dans une grande.
        const carte = (await g.executer(
          `((r) => [r.width, r.height])(document.querySelector('[data-feuille="manettes"] [data-page]').getBoundingClientRect())`,
        )) as [number, number];
        if (l >= 1440) expect(carte.map(Math.round)).toEqual([CARTE.largeur, CARTE.hauteur]);
        else expect(carte[0]).toBeLessThan(CARTE.largeur);
      }
    }
  });

  it('la page APC mini dit que CLIP STOP tenu et un pad effacent le pas et ses verrous', async () => {
    await g.ouvrir('compo-ControleursDuo', 1440, 900);
    await g.executer(POSEE);
    await g.executer(
      `(async () => { window.compo.modes.aller('compo'); window.compo.lieux.fermer(); await new Promise((ok) => setTimeout(ok, 30)); window.compo.lieux.ouvrir('manettes', { page: 'apc' }); await new Promise((ok) => setTimeout(ok, 120)); })()`,
    );
    const gestes = (await g.executer(
      `[...document.querySelectorAll('[data-feuille="manettes"] [data-geste]')].map((e) => e.innerText.replaceAll('\\n', ' '))`,
    )) as string[];
    expect(gestes).toContain('CLIP STOP + pad Effacer un pas Ses verrous partent avec.');
  });
});

// --- L'app entière --------------------------------------------------------------------------------

afterEach(toutFermer);

const PASTILLE = `document.querySelector('header [aria-label=${s(FENETRE.barre.manettes)}]')`;
const onglet = (rang: number): string =>
  `document.querySelectorAll('[role=radiogroup][aria-label=${s(T.ongletsDit)}] [role=radio]')[${rang}]`;
const groupe = (nom: string): string => `document.querySelector('[role=radiogroup][aria-label=${s(nom)}]')`;
const UTILISER_APC = `document.querySelector('[role=switch][aria-label=${s(R.utiliser(R.apc.nom))}]')`;
const APC = `document.querySelector('[data-feuille="manettes"] [data-dessin=apc]')`;
const MINILAB = `document.querySelector('[data-feuille="manettes"] [data-dessin=minilab]')`;
/** Les pads allumés du dessin de l'APC, chacun avec sa teinte. */
const DESSINES = `[...(${APC}?.querySelectorAll('.pad.allume') ?? [])]
  .map((e) => e.dataset.pad + ' ' + e.dataset.teinte).sort((a, b) => parseInt(a) - parseInt(b))`;
/** Les pads allumés du dessin du MiniLab, chacun avec sa teinte. */
const PADS_MINILAB = `[...(${MINILAB}?.querySelectorAll('[data-pad].allume') ?? [])]
  .map((e) => e.dataset.pad + ' ' + e.dataset.teinte)`;
const numeros = (dessines: readonly string[]): number[] => dessines.map((x) => parseInt(x, 10));
/** Les pads de l'APC que montrent ses lumières. */
const allumes = (d: CompoDuo): number[] => [...d.lampes().apc.keys()].filter((n) => n < 64).sort((a, b) => a - b);

async function ouvrirFeuille(d: CompoDuo): Promise<void> {
  await d.app.page(`${PASTILLE}.click()`);
  await d.attendre('les contrôleurs', `${PAGE_MONTREE} !== null`);
}
async function allerA(d: CompoDuo, page: string): Promise<void> {
  await d.app.page(`${onglet(PAGES.indexOf(page))}.click()`);
  await d.attendre(`la page ${page}`, `${PAGE_MONTREE} === ${s(page)}`);
}
/** Attend que le dessin de l'APC montre les pads que l'appareil a allumés. */
const dessinDAccord = (d: CompoDuo, quoi: string): Promise<void> =>
  d
    .jusqua(quoi, () => allumes(d).length > 0) // d'abord les lumières, puis le dessin
    .then(() => d.attendre(quoi, `JSON.stringify((${DESSINES}).map((x) => parseInt(x))) === ${s(s(allumes(d)))}`))
    .then(() => undefined);

describe('les pages dans l’app, devant le vrai moteur et deux faux appareils', () => {
  it('la pastille de la barre ouvre la feuille, et chaque onglet sa page, sans rien l’un sur l’autre', async () => {
    const d = await ouvrirCompoDuo('pages-onglets');
    await ouvrirFeuille(d);
    for (const mode of ['compo', 'live'] as const) {
      await d.mode(mode);
      for (const page of PAGES) {
        await allerA(d, page);
        await d.photo(`${page}-${mode}`);
        expect(await d.app.page(FAUTES), `${page} en ${mode}`).toEqual([]);
      }
    }
    // Terminé la ferme, et la pastille la rouvre sur la page qu'on quittait.
    await d.toucher(T.terminer);
    await d.attendre('la feuille fermée', `document.querySelector('[data-feuille]') === null`);
    await ouvrirFeuille(d);
    expect(await d.app.page(PAGE_MONTREE)).toBe('reglages');
    await d.sansReproche();
  });

  it('les dessins suivent les appareils : un pad tenu, une touche jouée, et tout se rend en débranchant', async () => {
    const d = await ouvrirCompoDuo('pages-vivant');
    await ouvrirFeuille(d);
    await allerA(d, 'duo');
    await dessinDAccord(d, 'les lumières sur le dessin');

    // Sous chaque appareil présent, son dernier message ; une touche jouée s'enfonce (la note 55 : la huitième blanche).
    await d.attendre('les deux derniers messages', `document.querySelectorAll('[data-dernier]').length === 2`);
    const touche = `${MINILAB}.querySelector('[data-touche="7"]').classList.contains('jouee')`;
    d.jouer(minilab.touche(55, 100));
    await d.attendre('la touche enfoncée', touche);
    d.jouer(minilab.touche(55, 0));
    await d.attendre('la touche relevée', `!${touche}`);
    d.jouer(minilab.molette(0, 65));
    await d.attendre(
      'la molette dite',
      `document.querySelector('[data-dernier=minilab]').innerText.includes(${s(T.dernier.molette(1))})`,
    );

    // Un pad tenu : le dessin le montre tenu, comme l'appareil.
    const tenu = `${APC}.querySelector('.pad.tenu') !== null`;
    d.jouer(apc.pad(7, 0));
    await d.attendre('le pad tenu', tenu);
    d.jouer(apc.lever(7, 0));
    await d.attendre('le pad lâché', `!(${tenu})`);

    // Sur les deux autres pages aussi.
    await allerA(d, 'apc');
    await dessinDAccord(d, 'les lumières sur le dessin de l’APC');
    d.jouer(apc.pad(6, 1));
    await d.attendre('le pad tenu, page APC', tenu);
    await allerA(d, 'minilab');
    d.jouer(minilab.touche(62, 90));
    await d.attendre('la touche, page MiniLab', `${MINILAB}.querySelector('[data-touche="14"].jouee') !== null`);

    // Tout tenu, on débranche : plus rien d'enfoncé, plus de dernier message.
    await d.brancher();
    await d.attendre('la touche rendue', `${MINILAB}.querySelector('.jouee') === null`);
    await d.attendre('aucun dernier message', `document.querySelector('[data-dernier]') === null`);
    await allerA(d, 'apc');
    await d.attendre('aucun pad tenu', `!(${tenu})`);
    await d.sansReproche();
  });

  it('sans appareil, chaque dessin montre ce qu’il prendrait, en Compo puis en Live', async () => {
    const d = await ouvrirCompoDuo('pages-absents', undefined, { qui: [] });
    await ouvrirFeuille(d);
    await allerA(d, 'duo');
    const prevus: Record<string, { apc: string[]; minilab: string[] }> = {};
    const lire = async (): Promise<{ apc: string[]; minilab: string[] }> => ({
      apc: await d.app.page<string[]>(DESSINES),
      minilab: await d.app.page<string[]>(PADS_MINILAB),
    });
    for (const mode of ['compo', 'live'] as const) {
      await d.mode(mode);
      await d.app.page('new Promise((ok) => setTimeout(ok, 200))');
      const vu = await lire();
      expect(vu.apc.length, `des pads à l’APC en ${mode}`).toBeGreaterThan(0);
      expect(vu.minilab.length, `des pads au MiniLab en ${mode}`).toBeGreaterThan(0);
      prevus[mode] = vu;
      await d.photo(`absents-${mode}`);
    }
    expect(prevus['live']?.apc, 'le Live montre les scènes, pas les pas').not.toEqual(prevus['compo']?.apc);
    expect(await d.app.page(`document.querySelector('[data-dernier]')`)).toBeNull();

    // Branchés, ils prennent ce que les dessins montraient.
    await d.brancher('apc', 'minilab');
    for (const mode of ['live', 'compo'] as const) {
      await d.mode(mode);
      await d.jusqua(`l’appareil en ${mode}`, () => s(allumes(d)) === s(numeros(prevus[mode]?.apc ?? [])));
      await dessinDAccord(d, `le dessin en ${mode}`);
      expect((await lire()).apc, `en ${mode}`).toEqual(prevus[mode]?.apc);
    }
    await d.sansReproche();
  });

  it('« Les pads suivent l’écran » et « Liés » ne sont plus ici, et restent dans la fenêtre d’aujourd’hui', async () => {
    const d = await ouvrirCompoDuo('pages-reglages');
    await ouvrirFeuille(d);
    await allerA(d, 'reglages');
    const partis = [R.padsSuivent, R.ensemble.nom];
    for (const nom of partis) expect(await d.app.page(`${groupe(nom)} === null`), nom).toBe(true);
    for (const nom of [R.clavier, R.gamme, R.reperes.nom])
      expect(await d.app.page(`${groupe(nom)} !== null`), nom).toBe(true);
    expect(await d.app.page(`document.querySelector('[data-apprendre]') !== null`)).toBe(true);
    await d.photo('reglages');

    // Ne plus se servir de l'APC l'éteint ; son dessin montre alors ce qu'elle prendrait.
    await d.jusqua('l’APC allumée', () => allumes(d).length > 0);
    await d.app.page(`${UTILISER_APC}.click()`);
    await d.jusqua('l’APC éteinte', () => d.lampes().apc.size === 0);
    await allerA(d, 'duo');
    expect((await d.app.page<string[]>(DESSINES)).length).toBeGreaterThan(0);
    await allerA(d, 'reglages');
    await d.app.page(`${UTILISER_APC}.click()`);
    await d.jusqua('l’APC rallumée', () => allumes(d).length > 0);
    await d.toucher(T.terminer);
    await d.attendre('la feuille fermée', `document.querySelector('[data-feuille]') === null`);

    // La fenêtre d'aujourd'hui : les deux réglages y sont, et ses cinq pages.
    await d.app.demander({ faire: 'menu', id: 'fenetre' });
    await d.attendre('la fenêtre d’aujourd’hui', `document.querySelector('.fenetre.modes') === null`);
    await ouvrirFeuille(d);
    await allerA(d, 'reglages');
    for (const nom of partis) expect(await d.app.page(`${groupe(nom)} !== null`), nom).toBe(true);
    await d.sansReproche();
  });
});
