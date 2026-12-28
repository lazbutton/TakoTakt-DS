// COMPOSE › PARTS (S430), devant le vrai moteur, à 844 × 390, avec de vrais doigts : elle est sur la scène qu'on entend, à
// la mesure près, tout le long du morceau ; LOOP la tient sur sa partie ; chaque geste change la scène attendue et
// s'annule ; huit scènes tiennent, et la vue la suit. Les photos vont dans mac/build/etabli-photos/, à côté des planches
// Compose et ComposePartsIphone de mac/maquettes/etabli/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cadre, EAU, ECART } from '../../src/interface/etabli/ecrans/gue';
import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_PARTS as T } from '../../src/interface/textes/etabli-parts';
import { appliquer, auMorceau, lesPistes, reglageDeScene, valeurDe, type Projet } from '../../src/modele';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { laDemoReprise } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));
const ETAT = 'window.etabliOuvert';
const morceau = (e: EtabliOuvert): Promise<string> => e.page(`JSON.stringify(${ETAT}.atelier.projet)`);

/** La démo, avec des scènes de tant de mesures, au plus vite : une mesure dure une seconde. */
function enScenes(...cycles: readonly number[]): Projet {
  let p = laDemoReprise();
  const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): void => {
    p = appliquer(p, { op: 'regler', adresse: auMorceau(id, rang), valeur }).projet;
  };
  while (valeurDe(p, auMorceau('morceau.nb_scenes')) > 1) p = appliquer(p, { op: 'retirer_scene', rang: 1 }).projet;
  cycles.forEach((_, i) => {
    if (i > 0) p = appliquer(p, { op: 'inserer_scene', rang: i, scene: { nom: `P${i + 1}`, reglages: {} } }).projet;
  });
  cycles.forEach((mesures, i) => regler('scene.cycle', mesures, i));
  regler('morceau.tempo', 240);
  return p;
}
interface Gue {
  x: number;
  y: number;
  l: number;
  n: number;
  ici: number;
  propose: string;
}
const gue = (e: EtabliOuvert): Promise<Gue> =>
  e.attendre<Gue>(
    'le gué',
    `(() => { const d = document.querySelector('[data-parties]'); const c = d?.querySelector('canvas'); if (!c) return null;
      const r = c.getBoundingClientRect();
      return { x: r.left, y: r.top, l: r.width, n: +d.dataset.parties, ici: +d.dataset.ici, propose: d.dataset.propose }; })()`,
  );
/** Le milieu d'une pierre, à l'arrêt ; « y » : la hauteur, en points de la dalle. */
async function pierre(e: EtabliOuvert, i: number, y = EAU - 4): Promise<[number, number]> {
  const g = await gue(e);
  const k = g.l / 128;
  const premier = cadre(g.ici, g.n + (g.propose === '' ? 0 : 1));
  return [g.x + (14 + (i - premier) * ECART) * k, g.y + y * k];
}
async function tirer(e: EtabliOuvert, [x, y]: [number, number], dy: number): Promise<void> {
  const p = (d: number): { x: number; y: number }[] => [{ x, y: y + d }];
  await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(0) });
  for (let i = 1; i <= 8; i++)
    await e.commande('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p((dy * i) / 8) });
  await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function ouvrir(nom: string, ...cycles: readonly number[]): Promise<EtabliOuvert> {
  const e = await ouvrirEtabli(nom, TAILLES.iphone, { projet: enScenes(...cycles) });
  await e.section('compose');
  await e.nom(T.nom);
  await gue(e);
  return e;
}
/** Note, à chaque message du moteur, la scène qu'il joue et la pierre où elle est à l'image d'après. */
const SUIVRE = `(() => {
  window.suivi = [];
  let dite = null;
  window.atelier.moteur.recevoir((lot) => { for (const m of lot) if (m.type === 'deroule' && m.lecture === 1) dite = m; });
  const voir = () => {
    const ici = document.querySelector('[data-parties]')?.dataset.ici;
    if (dite !== null && ici !== undefined) window.suivi.push([dite.scene, +ici, dite.pas_scene]);
    requestAnimationFrame(voir);
  };
  requestAnimationFrame(voir);
})()`;

describe('COMPOSE, les parties', () => {
  it('elle suit la scène que joue le moteur, à la mesure près ; LOOP la tient, puis la rend', async () => {
    const e = await ouvrir('etabli-parts-suit', 1, 2, 1);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await e.page(SUIVRE);
    await e.nom(ETABLI.dire.lire);
    // La dernière partie tourne d'elle-même : la lecture ne s'arrête pas au bout.
    await e.attendre(
      'la dernière partie, deux fois',
      `(() => {
      const l = window.suivi.filter(([s]) => s === 2).map(([, , p]) => p);
      return l.some((p, i) => i > 0 && p < l[i - 1] - 8); })()`,
    );
    const suivi = await e.page<[number, number, number][]>('window.suivi');
    expect([...new Set(suivi.map(([s]) => s))]).toEqual([0, 1, 2]);
    // Jamais plus d'une image d'écart, et seulement au changement.
    const ecarts = suivi.filter(([scene, ici]) => scene !== ici);
    expect(ecarts.length).toBeLessThanOrEqual(2 * 3);
    for (const [, , pas] of ecarts) expect(pas).toBeLessThan(4);

    // Toucher la première : elle y retourne ; LOOP l'y tient, trois tours au moins.
    await e.doigt(...(await pierre(e, 0)));
    await e.attendre('la première partie', `${ETAT}.atelier.deroule.scene === 0`);
    await e.nom(T.boucleDit);
    await e.page('void (window.suivi = [])');
    await e.attendre(
      'trois tours',
      `(() => {
      const l = window.suivi.map(([, , p]) => p); return l.filter((p, i) => i > 0 && p < l[i - 1] - 8).length >= 3; })()`,
    );
    expect(await e.page(`window.suivi.every(([s]) => s === 0)`)).toBe(true);
    await photographier(e, 'parts-iphone-boucle');
    await e.nom(T.boucleDit);
    await e.attendre('la deuxième partie', `${ETAT}.atelier.deroule.scene === 1`);
    // Sa pierre : la lecture s'arrête.
    await e.attendre('elle est dessus', `document.querySelector('[data-parties]').dataset.ici === '1'`);
    await e.doigt(...(await pierre(e, 1)));
    await e.attendre("l'arrêt", `!${ETAT}.atelier.joue`);
  });

  it('chaque geste change la scène attendue et s’annule ; huit scènes tiennent', async () => {
    const e = await ouvrir('etabli-parts-gestes', 4, 8, 16);
    const avant = await morceau(e);
    await photographier(e, 'parts-iphone');
    await e.doigt(...(await pierre(e, 1)));
    expect((await gue(e)).ici).toBe(1);
    const cycle = (i: number): Promise<number> => e.valeur(auMorceau('scene.cycle', i));
    await e.doigt(...(await pierre(e, 1, EAU + 11)));
    expect(await cycle(1)).toBe(16);
    const ids = lesPistes(laDemoReprise()).flatMap(({ tranche }) => reglageDeScene(tranche) ?? []);
    const jouent = async (i: number): Promise<number> => {
      let n = 0;
      for (const id of ids) if ((await e.valeur(auMorceau(id, i))) !== 0) n++;
      return n;
    };
    const pistes = await jouent(1);
    expect(pistes).toBeGreaterThan(1);
    await tirer(e, await pierre(e, 1), 60);
    expect(await jouent(1)).toBeLessThan(pistes);
    await e.nom(T.copierDit);
    expect(await gue(e)).toMatchObject({ n: 4, ici: 2 });
    await e.nom(T.retirerDit);
    expect((await gue(e)).n).toBe(3);
    for (let i = 0; i < 4; i++) await e.annuler();
    expect(JSON.parse(await morceau(e))).toEqual(JSON.parse(avant));

    // La pierre en pointillé, jusqu'à huit (ou la fin que dit l'oreille, puis des copies).
    for (let n = 3; n < 8; n++) {
      const g = await gue(e);
      if (g.propose !== '') {
        // La sienne lirait : on n'y va que si elle est ailleurs. La vue suit son bond.
        if (g.ici !== g.n - 1) await e.doigt(...(await pierre(e, g.n - 1)));
        await new Promise((suite) => setTimeout(suite, 500));
        await e.doigt(...(await pierre(e, g.n)));
      } else await e.nom(T.copierDit);
      expect((await gue(e)).n).toBe(n + 1);
    }
    const g = await gue(e);
    expect([g.n, g.propose]).toEqual([8, '']);
    expect(await e.debordements()).toEqual([]);
    if (g.ici !== 7) await e.doigt(...(await pierre(e, 7)));
    expect((await gue(e)).ici).toBe(7);
    await new Promise((suite) => setTimeout(suite, 700));
    await photographier(e, 'parts-iphone-huit');
  });

  it.each(['ipad', 'mac'] as const)('la page entière, %s', async (nom) => {
    const e = await ouvrirEtabli(`etabli-parts-${nom}`, TAILLES[nom]);
    await e.section('compose');
    expect(await e.debordements()).toEqual([]);
    await photographier(e, `parts-${nom}`);
  });
});
