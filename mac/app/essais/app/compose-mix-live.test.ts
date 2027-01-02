// MIX et LIVE plus lisibles (S810), devant le vrai moteur : onze tranches se lisent à 1180 × 760, regarder MIX n'écrit
// rien, le point rouge s'allume quand ce qui sort sature et s'éteint au clic ; LIVE dit la mesure de la scène qui joue et la
// scène qui vient. Les photos : mac/build/compose-photos/mix-… et live-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, pasDe, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { DETECTEUR, type Releve } from './bureau-mots';
import { laDemoReprise, projetFait, regle, s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 250));
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);
const sain = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites()).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
const fois = (b: BureauOuvert, zone: string): Promise<number> => b.app.page(`${ICI}.ecran.posees.get(${s(zone)}).fois`);

/** Huit bras aux noms longs, des envois et un pano partout. */
const NOMS = [
  'WARM PAD',
  'MAMMOTH BASS',
  'BREAKDOWN LEAD',
  'ARPEGGIO',
  'DRUMS',
  'GLASS BELLS',
  'A VERY LONG NAME INDEED',
  'SUBWOOFER',
];
function huit(): Projet {
  let p = laDemoReprise();
  for (const sorte of ['melodie', 'basse', 'arpege'] as const) p = appliquer(p, { op: 'ajouter_piste', sorte }).projet;
  const tranches = p.pistes.flatMap((x, t) => (x === undefined || x === null ? [] : [t])).slice(0, 8);
  const op: Operation[] = tranches.flatMap((t, i): Operation[] => [
    { op: 'nommer', cible: { quoi: 'piste', tranche: t }, nom: NOMS[i] ?? 'MORE' },
    regle(t, 'tranche.pano', i % 2 === 0 ? -30 : 100),
    regle(t, 'tranche.envoi_echo', 10 * i),
    regle(t, 'tranche.envoi_reverbe', 100 - 10 * i),
  ]);
  return op.reduce((q, o) => appliquer(q, o).projet, p);
}

describe('MIX', () => {
  for (const [nom, taille] of Object.entries({
    petite: TAILLES.petite,
    portable: TAILLES.portable,
    grande: TAILLES.grande,
  }))
    it(`${nom} : onze tranches, leurs nombres, rien d’écrit ; en jouant, les crêtes`, async () => {
      const b = await ouvrirLeBureau(`compose-mix-${nom}`, taille, { finesse: 2, projet: huit() });
      await b.cliquer('MIX');
      await b.ou('volume 1');
      const avant = await morceau(b);
      const tranches = (await b.cibles()).map((q) => q.nom).filter((n) => n.startsWith('tranche '));
      expect(tranches.length).toBe(11);
      for (const t of tranches) await b.cliquer(t);
      expect(await morceau(b)).toBe(avant);
      expect(await b.app.page(`${A}.aAnnuler === null && !${A}.modifie`)).toBe(true);
      // Des cibles plus larges : la case entière, comme le fader.
      const [pan, volume] = [await b.ou('PAN 1'), await b.ou('volume 1')];
      expect(pan.l).toBeGreaterThanOrEqual(volume.l - 1);
      await sain(b);
      await b.cliquer('lecture');
      await b.attendre('des crêtes', `(${ICI}.mix.cretes[7] ?? -200) > -48`);
      await photo(b, `mix-${nom}`);
      await sain(b);
      // Arrêtée, la plus haute reste marquée.
      const crete = await b.app.page<number>(`${ICI}.mix.cretes[7]`);
      await b.cliquer('lecture');
      await b.attendre('à l’arrêt', `!${A}.joue`);
      expect(await b.app.page<number>(`${ICI}.mix.cretes[7]`)).toBeGreaterThanOrEqual(crete);
      expect(await morceau(b)).toBe(avant);
    });

  it('le fil d’un fader vibre quand la main le règle, puis ne bouge plus', async () => {
    const b = await ouvrirLeBureau('compose-mix-corde', TAILLES.petite, { finesse: 2, projet: laDemoReprise() });
    await b.moinsDeMouvement(false);
    await b.cliquer('MIX');
    await b.ou('volume 1');
    await b.tirer('volume 1', 0, 20);
    const avant = await fois(b, 'les volumes');
    await new Promise((ok) => setTimeout(ok, 600));
    expect((await fois(b, 'les volumes')) - avant).toBeGreaterThan(12);
    await new Promise((ok) => setTimeout(ok, 2000));
    const apres = await fois(b, 'les volumes');
    await new Promise((ok) => setTimeout(ok, 600));
    expect(await fois(b, 'les volumes')).toBe(apres);
    // Au calme, rien ne vibre.
    await b.moinsDeMouvement(true);
    await b.tirer('volume 1', 0, -20);
    await new Promise((ok) => setTimeout(ok, 100));
    const calme = await fois(b, 'les volumes');
    await new Promise((ok) => setTimeout(ok, 600));
    expect(await fois(b, 'les volumes')).toBe(calme);
    expect(await b.plaintes()).toEqual([]);
  });

  it('ce qui sort sature : un point rouge, qui reste à l’arrêt et s’éteint au clic', async () => {
    const fort = projetFait(laDemoReprise(), [
      regle(0, 'tranche.volume', 6),
      regle(1, 'tranche.volume', 6),
      regle(4, 'tranche.volume', 6),
      regle(7, 'tranche.volume', 6),
      regle(7, 'general.limiteur', 0),
    ]);
    const b = await ouvrirLeBureau('compose-mix-rouge', TAILLES.petite, { finesse: 2, projet: fort });
    await b.cliquer('MIX');
    await b.ou('volume ALL');
    const avant = await morceau(b);
    expect(await b.app.page(`${ICI}.mix.sature`)).toBe(false);
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('saturation');
    await b.cliquer('lecture');
    await b.attendre('ça sature', `${ICI}.mix.sature`);
    await b.cliquer('lecture');
    await b.attendre('à l’arrêt', `!${A}.joue`);
    await photo(b, 'mix-rouge');
    await sain(b);
    await b.cliquer('saturation');
    expect(await b.app.page(`${ICI}.mix.sature`)).toBe(false);
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('saturation');
    expect(await morceau(b)).toBe(avant);
    expect(await b.plaintes()).toEqual([]);
  });
});

/** Quatre scènes de noms longs. */
function chanson(): Projet {
  const op: Operation[] = [
    { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: 240 },
    { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 4 },
  ];
  const pas = Array.from({ length: 32 }, (_, i) => pasDe(i % 4 === 0 ? { 'pas.actif': 1, 'pas.note': 48 } : {})); // prettier-ignore
  for (const tranche of [0, 1, 3]) op.push({ op: 'poser_pas', tranche, rang: 0, pas });
  op.push({ op: 'regler', adresse: { tranche: 4, rang: 0, id: 'frappe.actif' }, valeur: 1 });
  for (const [k, nom] of ['Intro', 'Verse', 'Breakdown', 'Drop'].entries()) {
    op.push({ op: 'nommer', cible: { quoi: 'scene', rang: k }, nom });
    op.push({ op: 'regler', adresse: auMorceau('scene.cycle', k), valeur: 16 });
  }
  return op.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Live'));
}

describe('LIVE', () => {
  it('huit noms longs en tête des colonnes et sous le pavé : entiers, sans se toucher', async () => {
    const b = await ouvrirLeBureau('compose-live-noms', TAILLES.petite, { finesse: 2, projet: huit() });
    await b.app.page(`${ICI}.bureau.aller('live')`);
    await b.image();
    await b.app.page(`(${DETECTEUR}, null)`);
    const r = await b.app.page<Releve>('window.releverLesMots()');
    expect([...r.mots, ...r.cadres]).toEqual([]);
    await sain(b);
    await photo(b, 'live-noms');
  });

  for (const [nom, taille] of Object.entries({
    petite: TAILLES.petite,
    portable: TAILLES.portable,
    grande: TAILLES.grande,
  }))
    it(`${nom} : la scène qui joue avance, celle qu’on lance vient en grand`, async () => {
      const b = await ouvrirLeBureau(`compose-live-${nom}`, taille, { finesse: 2, projet: chanson() });
      await b.app.page(`${ICI}.bureau.aller('live')`);
      await b.image();
      const avant = await morceau(b);
      await b.cliquer('lecture');
      // Le compte est celui du moteur : la mesure dans la scène, à partir de 1.
      await b.attendre('la deuxième mesure', `${ICI}.live.moment.mesure >= 2`);
      expect(await b.app.page(`${ICI}.live.moment.mesure === ${A}.deroule.mesure + 1 && ${ICI}.live.moment.mesures === 16`)).toBe(true); // prettier-ignore
      await photo(b, `live-${nom}`);
      // Rien n'attend sur les scènes : la zone des tirets ne se refait pas à chaque image.
      const seul = await fois(b, 'ce qui attend');
      await new Promise((ok) => setTimeout(ok, 1000));
      const calme = (await fois(b, 'ce qui attend')) - seul;
      await b.cliquer('scène 3');
      await b.attendre('elle attend', `${A}.demandee === 2`);
      const pris = await fois(b, 'ce qui attend');
      await new Promise((ok) => setTimeout(ok, 500));
      const marche = (await fois(b, 'ce qui attend')) - pris;
      expect(marche).toBeGreaterThan(15);
      expect(calme).toBeLessThan(marche);
      await photo(b, `live-${nom}-vient`);
      await sain(b);
      // Le trait avance dans la colonne des noms : les soixante-quatre cases ne se refont pas pour lui.
      const [n, c] = [await fois(b, 'les noms des scènes'), await fois(b, 'les scènes')];
      await new Promise((ok) => setTimeout(ok, 1500));
      const [noms, cases] = [(await fois(b, 'les noms des scènes')) - n, (await fois(b, 'les scènes')) - c];
      writeFileSync(
        join(BUILD, `compose-live-zones-${nom}.txt`),
        `en 1,5 s : les noms ${noms} fois, les cases ${cases} ; les tirets : ${calme} fois en 1 s sans attente, ${marche} en 0,5 s avec\n`,
      );
      expect(noms).toBeGreaterThan(10);
      expect(cases).toBeLessThan(noms / 4);
      expect(await morceau(b)).toBe(avant);
      if (nom !== 'grande') return;
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, tout = ${MESURER}(e)(() => { e.rangees = ''; }), [i, k] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        return { tout, 'en lecture': +((e.cout - k) / (e.images - i)).toFixed(2) };
      })()`);
      writeFileSync(join(BUILD, 'compose-live-vitesse.txt'), `${s(cout)} ms, à 2560 × 1440\n`);
      expect(cout['tout']).toBeLessThan(16);
    });
});
