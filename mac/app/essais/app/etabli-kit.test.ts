// La batterie de l'établi (S425) devant le vrai moteur, à 844 × 390 : un fût se choisit au verre, sur la bande et par une
// note, et on le retrouve partout ; ses huit molettes changent son onde ; ENERGY change ce qu'on entend, jamais ce qui est
// écrit. Puis les trois étapes aux trois tailles : mac/build/etabli-photos/, à côté des planches Kit, KitHit et KitIphone.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { reglageNomme } from '../../src/gen/registre';
import { ETABLI } from '../../src/interface/textes/etabli';
import { HUIT_DU_FUT, type Reglages } from '../../src/modele';
import { morceauDesFuts } from '../unitaires/futs-morceau';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { BATTERIE, s } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const ETAT = 'window.etabliOuvert';
const REVERBE = 6;

const ouvrir = async (nom: string, taille: readonly [number, number]): Promise<EtabliOuvert> => {
  const e = await ouvrirEtabli(nom, taille, { projet: morceauDesFuts() });
  await e.page(`${ETAT}.atelier.choisirPiste(${BATTERIE}), ${ETAT}.etabli.aller('sound'), undefined`);
  return e;
};
const etape = async (e: EtabliOuvert, nom: string, ecrans: readonly string[]): Promise<void> => {
  await e.page(`${ETAT}.etabli.passerA(${s(nom)}), undefined`);
  await e.attendre(`l'étape ${nom}`, `document.querySelector('[data-page="kit:${nom}"]') !== null`);
  // Le lieu mesure le fil à la première image, et se range à la suivante.
  await e.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  expect(await e.ecrans()).toEqual(ecrans);
};
const fut = (e: EtabliOuvert): Promise<number> => e.page(`${ETAT}.atelier.ecran['batterie.fut'] ?? 0`);
const reglages = (e: EtabliOuvert, f: number): Promise<Reglages> =>
  e.page(`${ETAT}.atelier.projet.pistes[${BATTERIE}].futs[${f}].reglages`);
/** Touche un point de la dalle (128 × 64) d'une brique. */
async function auPoint(e: EtabliOuvert, id: string, x: number, y: number): Promise<void> {
  const b = await e.brique(id);
  await e.doigt(b.x + (b.l * x) / 128, b.y + (b.h * y) / 64);
}
/** L'onde du fût, telle que le moteur la rend avec les réglages du morceau : la demande d'etat/ondes.svelte.ts. */
let jeton = 7000;
async function onde(e: EtabliOuvert, f: number): Promise<string> {
  const valeurs = Object.entries(await reglages(e, f)).flatMap(([id, valeur]) => {
    const r = reglageNomme(id);
    return r?.portee === 'fut' && r.prefixe !== 'fut_jeu' ? [{ rang: 0, id: r.code, valeur }] : [];
  });
  const j = ++jeton;
  const m = { type: 'fut_onde_lire', jeton: j, cle: 0xfff0, fut: f, couche: 0, velocite: 100, colonnes: 128 };
  await e.page(
    `${ETAT}.magasin.envoyer(${JSON.stringify({ ...m, duree: 400, tranche: 255, reglages: valeurs })}), undefined`,
  );
  return e.attendre(
    `l'onde du fût ${f}`,
    `(() => { const o = window.recus.find((m) => m.type === 'fut_onde' && m.jeton === ${j});
      return o && [o.duree.toFixed(2), o.energie.toFixed(7), ...o.colonnes].join(' '); })()`,
  );
}

/** Le Kick frappé une fois, à l'arrêt : la plus haute crête du retour Réverbe dans les relevés qui suivent. */
async function reverbe(e: EtabliOuvert): Promise<number> {
  await e.page('window.oublier()');
  // Ce qui sonnait avant s'éteint d'abord.
  await e.attendre('le silence', `window.releves.length >= 10 && window.haut(${REVERBE}, 8) < -70`, 20_000);
  await e.page('window.oublier()');
  await e.page(`${ETAT}.atelier.jeu.frapper(${BATTERIE}, 0, 110), ${ETAT}.atelier.jeu.lever(0), undefined`);
  return e.attendre<number>('quarante relevés', `window.releves.length >= 40 && window.haut(${REVERBE}, 40)`);
}

it('un fût se choisit au verre, sur la bande et par une note ; ses huit molettes changent son onde ; ENERGY n’écrit rien', async () => {
  const e = await ouvrir('kit', TAILLES.iphone);
  await etape(e, 'kit', ['verres', 'joue']);
  // Le troisième verre : le charley.
  await auPoint(e, 'verres', 41, 42);
  expect(await fut(e)).toBe(2);
  // La bande : le cinquième rond, le Clap.
  const bande = await e.page<[number, number, number, number]>(
    `((r) => [r.x, r.y, r.width, r.height])(document.querySelector('.bande').getBoundingClientRect())`,
  );
  await e.doigt(bande[0] + (bande[2] * 4.5) / 8, bande[1] + bande[3] / 2);
  expect(await fut(e)).toBe(4);
  // Une note d'un clavier branché : le Tom.
  await e.page(
    `${ETAT}.atelier.jeu.entendre({ type: 'note_jouee', midi: 1, tranche: ${BATTERIE}, note: 5, velocite: 90, pas_morceau: 0 }, ${BATTERIE}, true), undefined`,
  );
  expect(await fut(e)).toBe(5);

  // LEVEL et PAN de ce fût-là, et de lui seul ; KIT prend son son dans un autre kit. Chacun s'annule d'un coup.
  const avant = await reglages(e, 5);
  const voisin = await reglages(e, 4);
  const b = await e.brique('verres');
  const tirer = async (x: number, crans: number): Promise<void> => {
    const [px, py] = [b.x + (b.l * x) / 128, b.y + (b.h * 12) / 64];
    const points = (dy: number): object => ({ touchPoints: [{ x: px, y: py - dy }] });
    await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', ...points(0) });
    for (let i = 1; i <= 8; i++)
      await e.commande('Input.dispatchTouchEvent', { type: 'touchMove', ...points((crans * 5 * i) / 8) });
    await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await auPoint(e, 'verres', 86, 42);
  await tirer(112, 20);
  const pano = (await reglages(e, 5))['fut_couleur.pano'];
  expect(pano).toBeGreaterThan(Number(avant['fut_couleur.pano'] ?? 0));
  await e.annuler();
  expect(await reglages(e, 5)).toEqual(avant);
  await auPoint(e, 'verres', 52, 61);
  expect(await reglages(e, 5)).not.toEqual(avant);
  await e.annuler();
  expect(await reglages(e, 5)).toEqual(avant);
  expect(await reglages(e, 4)).toEqual(voisin);

  // Un kit entier, par son nom.
  await e.page(`document.querySelector('[data-kit="kits/velours"]').click(), undefined`);
  await e.attendre('le kit Velours', `${ETAT}.atelier.projet.pistes[${BATTERIE}].son.origine === 'kits/velours'`);
  await e.annuler();
  expect(await reglages(e, 5)).toEqual(avant);

  // HIT : le même fût ; chacune des huit change son onde.
  await etape(e, 'hit', ['goutte', 'ronds']);
  await e.page(`${ETAT}.atelier.jeu.auFut(${BATTERIE}, 0), undefined`);
  const kick = await reglages(e, 0);
  const nue = await onde(e, 0);
  const sec = await reverbe(e);
  for (const [rang, id] of HUIT_DU_FUT.entries()) {
    const ecran = rang < 4 ? 'goutte' : 'ronds';
    // WIDTH n'élargit que le bruit : il en faut.
    if (id === 'fut_huit.largeur') await e.glisser('goutte', 3, 30);
    const de = id === 'fut_huit.largeur' ? await onde(e, 0) : nue;
    await e.glisser(ecran, rang % 4, 24);
    // SPACE est un envoi : l'onde d'un fût se calcule sans les retours. Elle s'entend au retour Réverbe, plus bas.
    if (id !== 'fut_huit.espace') expect(await onde(e, 0), id).not.toBe(de);
    else {
      expect(await reverbe(e)).toBeGreaterThan(sec + 12);
      expect((await reglages(e, 0))[id]).toBeGreaterThan(0);
    }
    await e.annuler();
    if (id === 'fut_huit.largeur') await e.annuler();
    expect(await reglages(e, 0), id).toEqual(kick);
  }

  // FEEL : tout à gauche, il ne reste que les frappes lourdes ; pas une frappe du morceau n'a changé.
  await etape(e, 'feel', ['parapluie', 'grille']);
  const ecrit = (): Promise<string> =>
    e.page(`JSON.stringify(${ETAT}.atelier.projet.pistes[${BATTERIE}].futs.map((f) => f.frappes))`);
  const frappes = await ecrit();
  const charley = async (): Promise<number> => {
    await e.page('window.oublier()');
    return e.attendre(
      'cent niveaux des fûts',
      `((l) => l.length > 100 && Math.max(...l.slice(20).map((m) => m.futs[2])))(window.recus.filter((m) => m.type === 'niveaux'))`,
    );
  };
  // Le Drop : tous les fûts y jouent, à l'énergie écrite.
  await e.page(`${ETAT}.atelier.lancerScene(2), undefined`);
  await e.attendre('le Drop en lecture', 'window.ici?.lecture === 1');
  expect(await charley()).toBeGreaterThan(-45);
  await e.glisser('parapluie', 0, -60);
  expect(await e.valeur({ tranche: BATTERIE, rang: 0, id: 'motif.energie' })).toBe(-50);
  expect(await charley()).toBeLessThan(-60);
  expect(await ecrit()).toBe(frappes);
  // FILL avance d'un choix par toucher.
  const relance = { tranche: BATTERIE, rang: 0, id: 'motif.relance' } as const;
  const deux = await e.valeur(relance);
  await e.toucher('parapluie', 1);
  expect(await e.valeur(relance)).toBe(deux + 1);
  await e.nom(ETABLI.dire.arreter);
  // PATTERN est la grille du kit : un toucher y écrit ou en ôte une frappe, et s'annule.
  const g = await e.page<[number, number, number, number]>(
    `((r) => [r.x, r.y, r.width, r.height])(document.querySelector('[data-pose=grille] canvas').getBoundingClientRect())`,
  );
  await e.doigt(g[0] + g[2] * 0.6, g[1] + g[3] * 0.5);
  expect(await ecrit()).not.toBe(frappes);
  await e.annuler();
  expect(await ecrit()).toBe(frappes);
});

it('les trois étapes tiennent aux trois tailles, sous le doigt', async () => {
  for (const [nom, taille] of [
    ['iphone', TAILLES.iphone],
    ['ipad', TAILLES.ipad],
    ['mac', TAILLES.mac],
  ] as const) {
    const e = await ouvrir(`kit-${nom}`, taille);
    for (const [quoi, ecrans] of [
      ['kit', ['verres', 'joue']],
      ['hit', ['goutte', 'ronds']],
      ['feel', ['parapluie', 'grille']],
    ] as const) {
      await etape(e, quoi, ecrans);
      copyFileSync(await e.photo(`${nom}-${quoi}`), join(PHOTOS, `${nom}-kit-${quoi}.png`));
      expect(await e.debordements(), `${nom} ${quoi}`).toEqual([]);
      if (nom !== 'mac') expect(await e.cibles(), `${nom} ${quoi}`).toEqual([]);
    }
  }
});
